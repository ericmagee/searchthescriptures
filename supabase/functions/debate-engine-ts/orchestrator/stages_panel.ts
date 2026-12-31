import { standsGroundsLeft } from '../core/stands_grounds.ts';
import { pressReasonLeft } from '../core/press_reason.ts';
import { keystonePressLeft } from '../core/keystone_press.ts';
import { lateKeystonePressDefects, waitsForLateKeystonePress } from '../core/keystone_press_late.ts';
import { approvedActsOf, withDeclaredActs } from '../core/declared_act.ts';
import { frozenKeystoneEnabled, nullKeystones } from '../core/frozen_keystone.ts';
import { missedPressFailsChallengerLinkEnabled, pressesOnChallengerLinks } from '../core/missed_press_challenger.ts';
import { missedPressFailsDefenderLinkEnabled, pressesOnDefenderLinks } from '../core/missed_press_defender.ts';
import { challengerBreakShownOn } from '../core/break_shown_challenger.ts';
import { defenderBreakShownOn } from '../core/break_shown_defender.ts';
import { challengerFootingLinkOn } from '../core/footing_link_challenger.ts';
import { defenderFootingLinkOn } from '../core/footing_link_defender.ts';
import { defenderMissGroundOn } from '../core/miss_ground_defender.ts';
import { breakRowsOn, groundKept, missGroundReadFor, withMissGround, type MissGround } from '../core/miss_ground_field.ts';
import { findingRuleLines, findingSides, withFindingFields } from '../core/finding_rules.ts';
import { withOpenWords } from '../core/open_words_page.ts';
import { challengerMissGroundOn } from '../core/miss_ground_challenger.ts';
import { isRowsNotWeighedDefect, rowsLaidBlock, weighFirstRowsEnabled } from '../core/weigh_first_rows.ts';
import {
  auditStatementsOnlyInSendBack,
  buildAuditAccount,
  type AuditReaderSaid,
  type AuditReaderTag,
} from '../core/audit_account.ts';
import { displayModelName } from '../core/model_display_names.ts';
import { answerCheckConditionEnabled, checkConditionLines, checkStatementIs, needsNoLayers, QUOTE_NOT_FOUND, quoteStandsInRounds } from '../core/answer_check_condition.ts';
import { answerBesideAnotherGrade, answerBesideGradeLine, approvedKey, concedeRepairsEnabled, linkIdOf } from '../core/concede_repairs.ts';
import { reasonIsCircular } from '../core/break_words.ts';
import { decisionStatementsEnabled, layersOfReply, namesBothSides, RESULT_STATEMENT_FORM, resultStatementOf, statementOf, statementText, withStatementOf } from '../core/decision_statements.ts';
import { mendedLine, readWholeSheet, unreadableSheetReason } from '../core/sheet_mend.ts';
import {
  applyReadersLayersRule,
  blankLayersLine,
  buildLayersSendBackPrompt,
  coerceLinksToObject,
  ENFORCER_L2_SPEC_LINE,
  layersLeftBlank,
  leftOutLayersConsequenceEnabled,
  listDecisionsWithoutLayers,
  mergeLayersSendBackReply,
  readersLayersRuleEnabled,
  enforcerLinksForm,
  enforcerLinksRetryClause,
  hasValidDecisionLayers,
} from '../core/readers_layers_rule.ts';
import {
  buildLastWordsSendBackPrompt,
  checkLastWords,
  enforcerLinkGrade,
  lastWordsCheckEnabled,
  lastWordsNoneChecked,
  mergeLastWordsReply,
  type LastWordsTable,
} from '../core/last_words.ts';
import { NO_GROUND_QUOTED } from '../core/circular_ground.ts';
import { noSentenceNote, parseReconShown, reconPrints, reconShownFaults, type ReconShown } from '../core/recon_shown.ts';
import { WITHDRAWN_ANSWER_MARKS, withdrawnAnswerItems } from '../core/withdrawn_answer.ts';
import { formatKeystoneLines, keystoneFaults, keystoneLines, keystoneStatementEnabled } from '../core/keystone_statement.ts';
import { CHAPTER2_LAYER4_RULE_VERBATIM } from '../core/prompt_rules.ts';
import {
  appendDashboardBlockToUserMessages,
  appendDashboardPartAToUserMessages,
  appendDashboardPartBToUserMessages,
  applyBackupReaderSystemAdditions,
  buildCheckpointKjvAndLexiconMaps,
  buildStatementPageMeta,
  buildUserPromptP6Audit,
  checkJudgeCodeViolations,
  takenBackWordsQuoteRecord,
  collectPageNumberedItems,
  computeJudgeAckDisagreementsForOversight,
  dedupP6AgainstCodeViolations,
  extractDashboardJsonObject,
  mendTrailingClosingBrackets,
  extractTakenBackQuoteFromStatementAnswer,
  findStatementVsGradePartings,
  formatAcknowledgmentTranscriptSection,
  formatDashboardPartABlock,
  formatDashboardPartBBlock,
  formatJudgeRecordS7,
  getRequiredDashboardSignOffIds,
  hasApprovedPartAPrompts,
  injectReaderPostureMessages,
  isPhase2JudgesActive,
  isPhase2TwoCallActive,
  matchDualP6Violations,
  type P6MatchFate,
  parseP6AuditReply,
  PHASE2_A4_SEND_BACK_TAIL,
  phase2P6AuditPrompt,
  PHASE2_V3_STEP2_CODE_VIOLATION,
  recordAdminReaderPostureFallbackWarning,
  recordBackupReaderPostureFallbackWarning,
  recordDashboardSignOff,
  resolveBadTestimonyDashboardConfig,
  resolveBadTestimonyPrompts,
  toPlainEnglishV3Fault,
  classRulesOfCounts,
  validateConcedeAnswersVsAcknowledgment,
  validateDashboardSignOffCoverage,
  validateJudgeAcknowledgment,
  type AcknowledgmentDefect,
  type BadTestimonyDashboardState,
  type Phase2LayerConsequenceRecord,
  type Phase2OversightViolationReview,
  type Phase2P6ReaderAuditRecord,
  type Phase2P6SeatAuditRecord,
  type Phase2ViolationStatement,
  type ConcedeAnswerDefect,
} from '../core/bad_testimony_dashboard.ts';
import { CURE_CALL_TIMEOUT_MS, DIRECT_CALL_TIMEOUT_MS } from '../core/contracts.ts';
import {
  evaluateDashboardSignOffInitial,
  evaluateDashboardSignOffWithOptionalRetry,
  runDashboardSignOffRetryForSeat,
} from './stages_dashboard.ts';
import {
  buildCureCacheKey,
  extractLineL4Spans,
  filterCurePromptItems,
  hasKsuCompanionInRound,
  isSoftCureQuestion,
  JUDGE_L4_MAX_CHARS,
  JUDGE_L4_MAX_CHARS_RULE,
  L3_MAX_VERSES_RULE,
  L4_MAX_CHARS_RULE,
  unwrapJudgeTextForDisplay,
  type CureRuleItemLike,
  type KsuSentenceUnit,
} from '../core/cure.ts';
import {
  parseEs2Replies,
  parseFourLayerWhy,
  parseRereadReplyMap,
  type EnforcerItemMeta,
  type RereadParsedVerdict,
} from '../core/enforcer_parse.ts';
import {
  applyFactualAppealResponse,
  buildFactualAppealPrompt,
  detectDeterministicContradictionClaims,
  verifyFactualAppealClaims,
  type FactualAppealClaim,
  type JudgeFactualAppealResult,
} from '../core/factual_appeal.ts';
import type { BnsFactSpec, GateItemSpec } from '../core/gate.ts';
import {
  buildGrantsLists,
  buildL2WordCheckBlock,
  buildPanelPreCheckBlock,
  buildPressedWitnessLedger,
  buildServedLabelsCitationHeader,
} from '../core/panel_artifacts.ts';
import {
  buildExitInterviewPrompt,
  buildExitInterviewRetryPrompt,
  EXIT_INTERVIEW_KEEP_STRONGS,
  EXIT_INTERVIEW_VERSE_REFS,
  extractStoredVerseWordLines,
  findVerseQuotedRounds,
  formatFallbackVerseWordLines,
  NO_INTERVIEW_VERSES_UNREADABLE_NOTICE,
  parseAndValidateExitInterviewReply,
  selectExitInterviewJudges,
  verseRefKey,
  verseRefLabel,
  type DebateExitInterviewSummary,
  type ExitInterviewVerseBlock,
  type JudgeExitInterviewRecord,
} from '../core/exit_interview.ts';
import {
  BARRED_L4_PHRASES_TEXT,
  getEffectiveBarredL4PhrasesText,
  L4_BAR_RESTATEMENT_RES,
  type CloseConConfirmedMeta,
  type DeterministicCureAuditOptions,
  type PressedWitnessMeta,
} from '../core/panel_cure_audit.ts';
import {
  applyUndecidedToOversightRetryPrompt,
  applyUndecidedToOversightUserPrompt,
  applyUndecidedToTempLayerPrompt,
  buildCentralEnforcerUndecidedReturnPrompt,
  collisionSideForCheck,
  collisionVersesForCheck,
  findUndecidedPressesEnforcerReturns,
  isLinkBreakingOversightOverride,
  isOpenCaseReturnDefect,
  isUndecidedPressesReturnDefect,
  mergeCentralEnforcerUndecidedReturn,
  undecidedPressesFinalEnabled,
  undecidedFindingLines,
} from '../core/undecided_presses.ts';
import { isChangedCheckReturn, pressesOfChangedChecks } from '../core/changed_checks.ts';
import {
  applyAuxiliaryNarrowingCap,
  buildRuling176SeatTrail,
  checkEnforcerFourLayerSubstance,
  checkEnforcerLine,
  deriveStandingForErt386,
  e4lCanonDbBook,
  ert386,
  extractAllCanonicalKjvRefs,
  extractAuxiliaryNarrowingCapForSeat,
  extractFourLayerVerseRefs,
  extractJudgeEnforcerItems,
  extractLaidVersesForAnswerCheckAndComputeOmitted,
  extractLaidVersesForLinkAndComputeOmitted,
  findDefenderKeystoneCountedPremise,
  hasDualSelfSupportedStanding,
  judgesWeighFirstOverrideEnabled,
  overrideTwoApproversEnabled,
  RULING_127_STRIPPED_ENFORCER_RULES,
  runAlternateMerge,
  runCureEvaluate,
  runEnforcerAudit,
  runLateGateEvaluate,
  runPanelPayloadsForSeat,
  runRereadAndGate,
  runSendBackBuild,
  syncPostSendBackJudgmentLines,
} from '../core/panel_pipeline.ts';
export {
  extractLaidVersesForAnswerCheckAndComputeOmitted,
  extractLaidVersesForLinkAndComputeOmitted,
} from '../core/panel_pipeline.ts';
import {
  buildJudgeContradictionRequests,
  buildQrAskRequests,
  buildQrFinalQuestions,
  buildQrFollowUpFinalQuestions,
  buildQrFollowUpRequests,
  buildQrQaItems,
  buildQrRecordPayload,
  checkQrAskReplies,
  mergeQuestionRound,
  qrAppendToJudgeUserText,
  recordJudgeContradictionResults,
  type JudgeContradictionReplyInput,
} from '../core/qr_and_contradiction.ts';
import { REV49_ASK517_STANDING_RULE } from '../core/prompt_rules.ts';
import { routeBatchRestItem } from '../core/r398.ts';
import { parseSendBackReply, sweepDuplicateGroundMarkersInText, type SendBackItemSpec } from '../core/sendback.ts';
import { md5Hex } from '../core/text_utils.ts';
import {
  joinSheetParts,
  judgeSheetInPartsEnabled,
  sheetInPartsForModel,
  startSheetParts,
  takeSheetPartReply,
  ungradedOfPart,
  type SheetPartsState,
} from '../core/sheet_parts.ts';
import {
  LAST_PART_START_MS,
  added,
  auditsSideBySideEnabled,
  centralEnforcerReadsEarlyEnabled,
  changesOf,
  judgeGoesOnWithPartsEnabled,
  withChanges,
} from '../core/side_by_side.ts';
import {
  applyUnfinishedSheetReply,
  buildUnfinishedSheetNotCountedLine,
  dropConflictingDuplicateGrades,
  isSeatNotCounted,
  unfinishedSheetNotCountedEnabled,
  pressCheckMarksEnabled,
  applyJudgeLayersSendBackReply,
  applyJudgeOversightAnswers,
  changedCheckReturnsEnabled,
  applyJudgesLeftOutLayersConsequence,
  applyReconsiderationAndOversight,
  clearStaleGradeWordsOnChange,
  concedesThatStand,
  enforcerItemKind,
  enforcerItemsWithoutGrade,
  repliedGradesEntered,
  withPlainItemIds,
  takeEnforcerGrades,
  applyTempLayerStatementReply,
  completeExactKjvExcerptsInLedger,
  countNotEnteredNoLayers,
  withResultStatementAfter,
  countSubstantiveLowerLayers,
  hasFourValidLayers,
  deriveSeatOutcome,
  checklistWithNullKeystones,
  diffLedgerAgainstReference,
  extractDeclaredNarrowedLinkIds,
  expandVerseRangesInText,
  extractCanonicalChecklist,
  extractWholeLedgerReconFallback,
  filterCentralEnforcerReference,
  findJudgeDecisionsMissingLayers,
  findTempLayerStatementTargets,
  findUngradedChecklistItems,
  BLOCKING_JUDGE_LAYER_DEFECT_CODES,
  decisionIsGrounded,
  reasonAsStatement,
  whyOfBreak,
  hasValidLayerLinks,
  isSubstantiveLayerValue,
  isWeighFirstFormDefect,
  pressStandsAsCast,
  judgesLeftOutLayersConsequenceEnabled,
  mergeLedgerPreservingEarlierValidGrades,
  mergeStatementEntries,
  normalizeWaveBjGradeByKind,
  parseAcknowledgmentArray,
  parseCall1AckAndStatementJson,
  parseConcedeAnswersArray,
  parseJudgeLayersSendBackReply,
  parseJudgeLedgerJson,
  oversightAnswersOfReturn,
  parseJudgeOversightAnswersJson,
  parseJudgeViolationAnswersJson,
  parseLayersRecord,
  parseLedgerDetailLine,
  parseMeaningsField,
  parseRowsAnsweredField,
  parseSameAsFields,
  parseStatementAnswersArray,
  parseStatementOnlyJson,
  parseTempLayerStatementReply,
  renderLedgerMarkdown,
  resolveJudgesLayersRuleConfig,
  resolveTempLayerStatementsConfig,
  resolveValidatedReconAcceptGrade,
  stampUnresolvedWeighFirstLacks,
  collisionsAtVerse,
  validateWeighFirstCollision,
  stripLeadingPsalmTitle,
  stripStatementOptionalVerseBrackets,
  TEMP_LAYER_STATEMENT_L4_MAX_CHARS,
  pressesByLink,
  validateJudgeLedger,
  validateJudgeStatement,
  type CanonicalChecklist,
  type DeriveSeatOptions,
  type EnforcerReferenceItem,
  type EnforcerReferenceTable,
  type JudgeAcknowledgmentItem,
  type JudgeConcedeAnswer,
  type JudgeLayersSendBackReport,
  type JudgeOversightAnswer,
  type JudgeStatementEntry,
  type KjvCheckOutcome,
  type LedgerDefect,
  type LedgerSide,
  type OversightFinalDecision,
  type OversightPendingFinding,
  type ReconsiderationReply,
  type StatementDefect,
  type TempLayerStatementSeatReport,
  type TempLayerStatementTarget,
  type VerdictLedger,
} from '../core/verdict_ledger.ts';
import { runEs2Adjudicate, runResendBuild, type EnforcerBuildBatch } from '../handlers/enforcer_resend.ts';
import { collectPanelEmptyRetries, planPanelEmptyRetries } from '../handlers/panel_empty_retry.ts';
import { runParseJudgment } from '../handlers/parse_judgment.ts';
import { checkRereadValidity, isFirstReadingRestated } from '../handlers/reread.ts';
import { runScorePanel } from '../handlers/score_panel.ts';
import { extractAcxItems } from '../handlers/sendback_extract.ts';
import {
  buildAgreementReminderTail,
  buildCentralEnforcerMessages,
  buildEnforcerFollowupMessages,
  buildEnforcerSystemPrefix,
  buildFinalOversightMessages,
  buildGateUserPrompt,
  buildJudgeEnforcerMessages,
  buildJudgeLayersSendBackPrompt,
  buildJudgesInspectionBlock,
  buildNeutralPanelJudgeMessages,
  buildPanelCureUserPrompt,
  buildPhase2Call1SendBackPrompt,
  buildPhase2Call2SendBackPrompt,
  buildPhase2ReviewerSendBackPrompt,
  formatPhase2ConcedeDefectLine,
  buildPhase2JudgeCall1Messages,
  buildPhase2JudgeCall2UserPrompt,
  buildPhase2OversightFindingPrompt,
  buildPhase2ViolationSendBackPrompt,
  buildReconsiderationUserPrompt,
  buildRereadMessages,
  buildSendBackUserPrompt,
  buildStatementRetryUserPrompt,
  buildSheetPartUserPrompt,
  buildUnfinishedSheetUserPrompt,
  buildVerdictLedgerJudgeMessages,
  formatPhase2Call1AckDefectLine,
  formatPhase2Call1StmtDefectLine,
  getPhase2CommitmentsText,
  type Phase2CommitmentFlags,
  JUDGES_NOTICE,
  JUDGES_INSPECTION,
  VERBATIM_LINKS_RULE_LINE,
  buildVerdictLedgerRetryUserPrompt,
  buildApprovedGroundPrompt,
  buildApprovedGroundLayersPrompt,
  buildResultStatementAgainPrompt,
  injectEnforcerFourLayerCoreIntoMessages,
  injectEnforcerPostureTurns,
  JUDGE_ENFORCER_OPERATOR_MANTRA,
} from '../prompts/panel_prompts.ts';
import { acceptPostureForSeat, BACKUP_ENFORCER_ROSTER, ensureEnforcerPostureSigned } from './stages_intake.ts';
import { callInParts, inParts } from './parts_call.ts';
import { storedAnswerNums } from '../core/record_repairs.ts';
import {
  anOverrideWaits,
  callSendBack,
  checkOverrides,
  overridesNotReached,
  overridesSentBack,
  overridesUnanswered,
  approvedGroundsOf,
  approvedGroundWaits,
  overrideChecksWait,
  groundsToShow,
  settleWaitingOverrides,
  withFacts,
} from './override_check.ts';
import { toCallCostEntry, toFailedCallCostEntry } from './transports.ts';
import { OVERRIDE_GROUND_NOT_CHECKED_LABEL } from '../core/override_ground_checker.ts';
import { sideBySide, toItsEnd, watchCalls, withPaid } from './watched_calls.ts';
import type {
  ActiveAlternatePassState,
  CallCostEntry,
  DebateCheckpoint,
  EnforcerLogEntry,
  EnforcersPartialState,
  JudgeSeatOutcome,
  LlmCallRequest,
  LlmCallResponse,
  ModelSeatConfig,
  OrchestratorTransports,
  PendingLateGateSeat,
  PendingPanelSub,
  PendingSendbackSeatResult,
  PostureExchange,
  VerseRef,
  UnfinishedSheetReport,
} from './types.ts';

// WALL-17400 #4(a) agreed output floor (`49152` vs `32768`; Sol/Terra/Spark keep stored `64000`;
// output limit ONLY, zero reasoning/effort fields touched per `engine_manual 04.0`).
export const DEFAULT_PANEL_MAX_TOKENS = 49152;
/** Bounded per-judge HTTP timeout (9 min, used where posture may run in the same 720s step, e.g. PANEL_RESERVE_SUB). */
export const PANEL_CALL_TIMEOUT_MS = Math.min(DIRECT_CALL_TIMEOUT_MS, 540_000);
/** Wave K (`v0.20.0`): bounded per-judge HTTP timeout (11 min, capped under 720s stepDeadlineMs) for already-postured primary judges in PANEL_JUDGING; Wave L (`v0.21.0`) also uses it for ALT_JUDGE (posture accepted in a prior step). */
export const PANEL_PRIMARY_CALL_TIMEOUT_MS = Math.min(DIRECT_CALL_TIMEOUT_MS, 660_000);
/** Bounded cure HTTP timeout (capped under CURE_CALL_TIMEOUT_MS / Vercel 800s Fluid Compute SIGKILL). */
export const PANEL_CURE_TIMEOUT_MS = Math.min(CURE_CALL_TIMEOUT_MS, 540_000);
/** Bounded lazy-posture HTTP timeout (3 min) so posture + judge <= 720s < 800s. */
export const LAZY_POSTURE_TIMEOUT_MS = 180_000;
/** Wave J v2 (`WALL-14903 F1`): hard per-step budget (720s) leaving 80s below Vercel's 800s Fluid Compute ceiling. */
export const PANEL_RESERVE_SUB_STEP_BUDGET_MS = 720_000;
/** Wave BD (`v0.66.0`): per-step checkpoint yield budget (240s = 4m) inside `ENFORCERS` / `ALT_ENFORCE` so slow multi-batch primary + oversight phases chain cleanly well under Vercel's 800s ceiling. */
export const ENFORCERS_STEP_BUDGET_MS = 240_000;
/** Suppress empty-reply second LLM call when Call #1 already consumed >= 5 min (prevents stacking inside 800s). */
export const EMPTY_RETRY_ELAPSED_CAP_MS = 300_000;
/** Total additional alternate pass cap matching Main Rev 49 `Second Alternate?` (`__CAP = 3`). */
export const MAX_ALTERNATE_PASSES = 3;

function logSlotProgress(
  stage: string,
  seat: string,
  phase: string,
  ms: number,
  ok: boolean,
  detail?: string,
): void {
  const extra = detail ? ` detail=${detail}` : '';
  console.log(`[debate-engine-ts] stage=${stage} seat=${seat} phase=${phase} ms=${ms} ok=${ok}${extra}`);
}

type ErrorWithPartialCosts = Error & { partial_costs?: CallCostEntry[]; nonRetryable?: boolean };

function attachPartialCosts(err: unknown, costs: CallCostEntry[]): Error {
  const base = err instanceof Error ? err : new Error(String(err));
  if (!costs.length) return base;
  const existing = Array.isArray((base as ErrorWithPartialCosts).partial_costs)
    ? (base as ErrorWithPartialCosts).partial_costs!
    : [];
  const merged = existing.length ? [...existing, ...costs.filter(c => !existing.includes(c))] : [...costs];
  try {
    (base as ErrorWithPartialCosts).partial_costs = merged;
    return base;
  } catch {
    const wrapped = new Error(base.message) as ErrorWithPartialCosts;
    wrapped.partial_costs = merged;
    if ((base as ErrorWithPartialCosts).nonRetryable === true) {
      wrapped.nonRetryable = true;
    }
    return wrapped;
  }
}

function collectPartialCosts(err: unknown, target: CallCostEntry[]): void {
  if (!err || typeof err !== 'object') return;
  const list = (err as { partial_costs?: unknown }).partial_costs;
  if (!Array.isArray(list)) return;
  for (const c of list) {
    if (c && typeof c === 'object') target.push(c as CallCostEntry);
  }
}

function buildAltProviderErrorOutcome(
  seatCfg: Pick<ModelSeatConfig, 'seat' | 'fam' | 'api_model'>,
  role: JudgeSeatOutcome['role'],
  code: string,
  errMessage: string,
  conversationMessages: Array<{ role: string; content: string }>,
  existingOutcome?: JudgeSeatOutcome | null,
): JudgeSeatOutcome {
  const detail = String(errMessage || 'provider/transport error').replace(/\s+/g, ' ').trim().slice(0, 300);
  const reason = `${code}: ${detail}`;
  const failedStage = code.replace(/_PROVIDER_ERROR$/i, '') || code;
  const auditMark = `[AUDIT v61: ${code} -- SEAT: ${seatCfg.seat}; STAGE: ${failedStage}; REASON: ${detail} ; END]`;
  if (existingOutcome) {
    // Wave B (`WALL-14658 (a)`): post-parse provider failures stamp explicit `failed_stage`
    // without falsely overwriting `parse_failed` to true when the judgment already parsed cleanly!
    return {
      ...existingOutcome,
      drv_uncured: Math.max(1, Number(existingOutcome.drv_uncured || 0)),
      removed: true,
      parse_failed: Boolean(existingOutcome.parse_failed),
      failed_stage: failedStage,
      removed_reason: reason,
      audit_marks: [...(existingOutcome.audit_marks || []), auditMark],
    };
  }
  return {
    seat: seatCfg.seat,
    pool_seat: seatCfg.seat,
    fam: seatCfg.fam,
    api_model: seatCfg.api_model,
    role,
    raw_text: '',
    verdict_tag: 'PROVIDER_TIMEOUT',
    framework_verdict: 'PROVIDER_TIMEOUT',
    defense_standing: 'UNKNOWN',
    challenge_standing: 'UNKNOWN',
    conceded_links: 0,
    challenger_conceded_links: 0,
    engine_result_word: null,
    finish_reason: 'error',
    drv_items: [],
    drv_uncured: 1,
    cure_skipped_trial_only: false,
    cure_llm_called: false,
    fum_called: false,
    removed: true,
    parse_failed: true,
    failed_stage: failedStage,
    removed_reason: reason,
    audit_marks: [auditMark],
    verdict_raw_before_cure: '',
    conversation_messages: conversationMessages,
  };
}

function toCurePromptItemSpec(it: CureRuleItemLike) {
  const rule = String(it.rule || 'K-B');
  const lineStr = it.line ? String(it.line).trim() : '';
  const whyStr = it.why ? String(it.why).trim() : '';
  // DEF-AM2-7(a): `buildPanelCureUserPrompt` already prints `FLAGGED LINE: "${x.line}"` for
  // `K-L4LEN`, so do NOT duplicate `-- ${lineStr}` onto `why`.
  const renderedWhy = whyStr || null;
  return {
    rule,
    link: it.link ? String(it.link) : null,
    line: lineStr || null,
    why: renderedWhy,
    premise: typeof it.premise === 'number' ? it.premise : null,
    four_layer_ok: it.four_layer_ok === true,
  };
}

export function seatMaxTokens(seatCfg?: Pick<ModelSeatConfig, 'max_tokens'> | null): number {
  const n = Number(seatCfg?.max_tokens || 0);
  return Math.max(n > 0 ? n : 0, DEFAULT_PANEL_MAX_TOKENS);
}

function findSeatConfig(cp: DebateCheckpoint, seat: string): ModelSeatConfig | null {
  if (cp.seats) {
    const pool = [
      ...cp.seats.judges,
      ...(cp.seats.reserve ? [cp.seats.reserve] : []),
      ...cp.seats.alternates,
      ...(cp.seats.enforcer ? [cp.seats.enforcer] : []),
      ...(cp.seats.enforcer2 ? [cp.seats.enforcer2] : []),
    ];
    const hit = pool.find(m => m.seat === seat);
    if (hit) return hit;
  }
  return Array.isArray(cp.model_catalog) ? cp.model_catalog.find(m => m.seat === seat) || null : null;
}

function unwrapPostureExchange(
  pe: PostureExchange | Array<{ role: string; content: string }> | undefined | null,
): Array<{ role: string; content: string }> {
  if (!pe) return [];
  if (Array.isArray(pe)) return pe;
  if (typeof pe === 'object' && Array.isArray(pe.exchange)) return pe.exchange;
  return [];
}

/**
 * Builds KJV multi-verse grammatical sentence units (`mlsUnit` port from `Shared Library` `LIB[2277]`)
 * by walking backward up to 3 verses while prior verse ends in `[:;,]` and forward up to 3 verses
 * while current verse does not terminate in `[.?!]`, enabling LIVE `K-SU` (`P0-8`).
 */
/**
 * Exact Rev 49 `mlsUnit` (`Shared Library` `LIB[2277]`) port for LIVE `K-SU` (`P0-8`):
 * - Strips 1611 KJV margin notes `[...]`, folds quotes/punctuation, indexes verse rows from either
 *   `Record<string, VerseRow[]>` OR multi-line `"Book C:V: text"` string sheets
 * - Walks backward (while prior verse ends in `[:;,]` or lacks terminal `[.?!]`) and forward
 *   (while current verse does not terminate in `[.?!]`) across contiguous chapter verses
 * - Also captures explicit verse ranges (`Book C:v1-v2`) cited in `rounds` when present in verse sheets
 * - Supports both 1-arg `(verseSheets)` and 2-arg `(rounds, verseSheets)` call shapes cleanly.
 */
function mlsNoMargin(text: string): string {
  return String(text || '')
    .replace(/\[[^\]]*\]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function mlsEnd(text: string): string {
  return mlsNoMargin(text)
    .replace(/["'\u201d\u2019)\s]+$/g, '')
    .trim();
}

function parseVerseSheetRows(
  verseSheets: Record<string, unknown> | null | undefined,
): Map<string, { b: string; c: number; v: number; text: string }> {
  const index = new Map<string, { b: string; c: number; v: number; text: string }>();
  const addRow = (book: string, c: number, v: number, text: string) => {
    const b = e4lCanonDbBook(book) || String(book || '').trim().replace(/^Psalm\b/i, 'Psalms');
    if (!b || !Number.isInteger(c) || !Number.isInteger(v) || !String(text || '').trim()) return;
    const key = `${b}|${c}|${v}`;
    if (!index.has(key)) index.set(key, { b, c, v, text: String(text) });
  };
  for (const val of Object.values(verseSheets || {})) {
    if (Array.isArray(val)) {
      for (const r of val) {
        if (!r || typeof r !== 'object') continue;
        const rec = r as { book?: string; chapter?: number; verse?: number; text?: string };
        addRow(String(rec.book || ''), Number(rec.chapter), Number(rec.verse), String(rec.text || ''));
      }
    } else if (typeof val === 'string') {
      for (const ln of val.split(/\r?\n/)) {
        const m = ln.trim().match(/^(.+?)\s+(\d{1,3}):(\d{1,3})\s*(?::|--|\u2014|\u2013|-)?\s+([\s\S]+)$/);
        if (m && e4lCanonDbBook(m[1])) addRow(m[1], Number(m[2]), Number(m[3]), m[4]);
      }
    }
  }
  return index;
}

export function buildSentenceUnitsFromVerseSheets(
  arg1: DebateCheckpoint['verse_sheets'] | DebateCheckpoint['rounds'] | Record<string, unknown> | null | undefined,
  arg2?: DebateCheckpoint['verse_sheets'] | Record<string, unknown> | null | undefined,
): KsuSentenceUnit[] {
  const hasTwo = arg2 !== undefined;
  const rounds = hasTwo ? (arg1 as Record<string, string | null | undefined> | null | undefined) : null;
  const verseSheets = (hasTwo ? arg2 : arg1) as Record<string, unknown> | null | undefined;

  const index = parseVerseSheetRows(verseSheets);
  const seen = new Set<string>();
  const units: KsuSentenceUnit[] = [];
  const pushUnit = (b: string, c: number, v1: number, v2: number, a: number, z: number) => {
    const uKey = `${b}|${c}|${v1}|${v2}|${a}|${z}`;
    if (seen.has(uKey)) return;
    seen.add(uKey);
    units.push({ b, c, v1, v2, a, z });
  };

  const allRoundText = rounds ? Object.values(rounds).filter(Boolean).join('\n') : '';
  const hasRoundFilter = allRoundText.trim().length > 0;
  const verseTextMap: Record<string, string> | null = hasRoundFilter ? {} : null;
  if (verseTextMap) {
    for (const r of index.values()) verseTextMap[`${r.b}|${r.c}|${r.v}`] = r.text;
  }
  // Wave P (`BUG-TS13-9`): when debate rounds are provided, never emit a K-SU sentence unit
  // demanding a companion verse (e.g. Matthew 1:22) that was never cited or quoted in ANY round.
  const isVerseInDebateRounds = (b: string, c: number, v: number): boolean => {
    if (!hasRoundFilter) return true;
    const probe: KsuSentenceUnit = { b, c, v1: -1, v2: -1, a: v, z: v };
    return hasKsuCompanionInRound(allRoundText, probe, verseTextMap);
  };

  // Exact mlsUnit punctuation walk across chapter verses (max span 6 verses).
  // Wave P v3 (`N4`): when `hasRoundFilter` is true, stop BOTH backward and forward walks before
  // any out-of-record verse (not edge-only post-trim) so no out-of-record edge OR interior verse
  // of a 3+ verse sentence can ever enter an emitted K-SU unit.
  for (const row of index.values()) {
    if (hasRoundFilter && !isVerseInDebateRounds(row.b, row.c, row.v)) continue;
    let a = row.v;
    let back = 0;
    while (back < 5) {
      const prev = index.get(`${row.b}|${row.c}|${a - 1}`);
      if (!prev) break;
      if (hasRoundFilter && !isVerseInDebateRounds(row.b, row.c, a - 1)) break;
      const end = mlsEnd(prev.text);
      if (/[.?!]$/.test(end)) break;
      if (!/[:;,]$/.test(end) && !/[A-Za-z0-9]$/.test(end)) break;
      a--;
      back++;
    }
    let z = row.v;
    let fwd = 0;
    while (fwd < 5) {
      const cur = index.get(`${row.b}|${row.c}|${z}`);
      if (!cur) break;
      const end = mlsEnd(cur.text);
      if (/[.?!]$/.test(end)) break;
      if (!index.has(`${row.b}|${row.c}|${z + 1}`)) break;
      if (hasRoundFilter && !isVerseInDebateRounds(row.b, row.c, z + 1)) break;
      z++;
      fwd++;
    }
    if (a < row.v || z > row.v) {
      pushUnit(row.b, row.c, row.v, row.v, a, z);
    }
  }

  // Also expand explicit verse ranges (`Book C:v1-v2`) cited in rounds when contiguous verses exist in index.
  // Wave P v3 (`N4`): when `hasRoundFilter` is true, require every verse in `[v1..v2]` to exist in
  // `index` AND be in debate rounds so an unquoted interior verse is never demanded.
  if (rounds) {
    const rangeRe = /\b((?:[1-3]\s+)?[A-Z][a-z]+(?:\s+(?:of\s+)?[A-Z][a-z]+)?)\s+(\d{1,3}):(\d{1,3})\s*[-\u2013]\s*(\d{1,3})\b/g;
    for (const m of allRoundText.matchAll(rangeRe)) {
      const b = m[1].trim().replace(/^Psalm\b/i, 'Psalms');
      const c = Number(m[2]);
      const v1 = Number(m[3]);
      const v2 = Number(m[4]);
      if (v2 > v1 && v2 - v1 <= 12) {
        if (hasRoundFilter) {
          let allInRecord = true;
          for (let v = v1; v <= v2; v++) {
            if (!index.has(`${b}|${c}|${v}`) || !isVerseInDebateRounds(b, c, v)) {
              allInRecord = false;
              break;
            }
          }
          if (allInRecord) pushUnit(b, c, v1, v2, v1, v2);
        } else {
          let hasAny = false;
          for (let v = v1; v <= v2; v++) {
            if (index.has(`${b}|${c}|${v}`)) {
              hasAny = true;
              break;
            }
          }
          if (hasAny) pushUnit(b, c, v1, v2, v1, v2);
        }
      }
    }
  }

  // Fallback: when multi-verse contiguous block exists in verseSheets with no mid-verse punctuation break,
  // still emit contiguous chapter span if rounds referenced that chapter (filtering out-of-record verses
  // when `hasRoundFilter` is active so unquoted edge/interior verses never slip in).
  if (units.length === 0 && index.size >= 2) {
    const byChap = new Map<string, number[]>();
    for (const r of index.values()) {
      if (hasRoundFilter && !isVerseInDebateRounds(r.b, r.c, r.v)) continue;
      const ck = `${r.b}|${r.c}`;
      const arr = byChap.get(ck) || [];
      arr.push(r.v);
      byChap.set(ck, arr);
    }
    for (const [ck, vs] of byChap.entries()) {
      vs.sort((x, y) => x - y);
      if (vs.length >= 2 && vs[vs.length - 1] - vs[0] === vs.length - 1) {
        const [b, cStr] = ck.split('|');
        pushUnit(b, Number(cStr), vs[0], vs[vs.length - 1], vs[0], vs[vs.length - 1]);
      }
    }
  }

  return units;
}

/**
 * Resolves the ASK 608 enforcer failover chain (`primary -> enforcer2 -> remaining BACKUP_ENFORCER_ROSTER`),
 * using the unified 7-seat roster `['sol62','ergo','spark','qwen4max','minimax4','neon','grok']`,
 * excluding any debater model or family (unless both debaters are Anthropic) AND skipping any seat
 * currently seated as a primary/active panel judge (Wave R v0.27.1; operator 05:54/06:00/08:17 CST; WALL-15230 Option 1).
 */
export function resolveEnforcerFailoverChain(cp: DebateCheckpoint): ModelSeatConfig[] {
  const out: ModelSeatConfig[] = [];
  const seen = new Set<string>();
  const normModel = (model: string): string =>
    String(model || '')
      .trim()
      .toLowerCase()
      .replace(/^[a-z0-9._-]+\//, '')
      .replace(/\./g, '-');
  const seatedJudgeSeats = new Set<string>([
    ...((cp.seats?.judges || []).map(j => j.seat)),
    ...((cp.panel_judgments || []).filter(j => !j.removed).map(j => j.seat)),
  ]);
  const add = (m: ModelSeatConfig | null | undefined) => {
    if (!m || !m.api_model || seen.has(m.seat)) return;
    if (seatedJudgeSeats.has(m.seat)) return;
    seen.add(m.seat);
    out.push(m);
  };
  add(cp.seats?.enforcer);
  add(cp.seats?.enforcer2);
  const defModel = cp.seats?.defender?.api_model || '';
  const chalModel = cp.seats?.challenger?.api_model || '';
  const defNorm = normModel(defModel);
  const chalNorm = normModel(chalModel);
  const defFam = String(cp.seats?.defender?.family || cp.seats?.defender?.fam || '').toLowerCase();
  const chalFam = String(cp.seats?.challenger?.family || cp.seats?.challenger?.fam || '').toLowerCase();
  const bothAnthropic = defFam === 'anthropic' && chalFam === 'anthropic';
  for (const seatName of BACKUP_ENFORCER_ROSTER) {
    if (seatedJudgeSeats.has(seatName)) continue;
    const cand = (cp.model_catalog || []).find(m => m.seat === seatName && m.active !== false && Boolean(m.api_model));
    if (!cand) continue;
    if (cand.max_tokens !== undefined && Number(cand.max_tokens) <= 0) continue;
    const candNorm = normModel(cand.api_model);
    if (
      cand.api_model === defModel ||
      cand.api_model === chalModel ||
      (candNorm && (candNorm === defNorm || candNorm === chalNorm))
    ) {
      continue;
    }
    const cFam = String(cand.family || cand.fam || '').toLowerCase();
    if (!bothAnthropic && (cFam === defFam || cFam === chalFam)) continue;
    add(cand);
  }
  return out;
}

export async function callEnforcerWithFailover(
  cp: DebateCheckpoint,
  transports: OrchestratorTransports,
  stage: string,
  cacheSuffix: string,
  messages: Array<{ role: string; content: string }>,
  opts?: { temperature?: number; timeoutMs?: number },
): Promise<{
  res: LlmCallResponse;
  seat: ModelSeatConfig;
  failoverUsed: boolean;
  costs: CallCostEntry[];
}> {
  const chain = resolveEnforcerFailoverChain(cp);
  if (chain.length === 0) {
    throw new Error(`${stage}: no active enforcer seat configured`);
  }
  const costs: CallCostEntry[] = [];
  let lastErr: unknown = null;
  for (let i = 0; i < chain.length; i++) {
    const enf = chain[i];
    const seatedMessages = injectEnforcerPostureTurns(messages, cp.enforcer_posture_exchanges?.[enf.seat]);
    const routed = routeBatchRestItem({
      fam: enf.fam,
      model: enf.api_model,
      run_token: cp.run_token,
      cache_suffix: `${cacheSuffix}:${enf.seat}`,
      body: { model: enf.api_model, messages: seatedMessages },
    });
    try {
      const req: LlmCallRequest = {
        stage: i === 0 ? stage : `${stage}_FAILOVER_${i}`,
        seat: enf.seat,
        fam: enf.fam,
        model: enf.api_model,
        max_tokens: seatMaxTokens(enf),
        ...(opts?.temperature !== undefined ? { temperature: opts.temperature } : {}),
        timeout_ms: opts?.timeoutMs ?? PANEL_CALL_TIMEOUT_MS,
        cache_key: routed.cache_key,
        conv_id: routed.cache_key,
        messages: seatedMessages,
      };
      const res = await transports.llm.call(req);
      costs.push(toCallCostEntry(req.stage, enf.seat, enf.api_model, res));
      if (String(res.text || '').trim()) {
        return { res, seat: enf, failoverUsed: i > 0, costs };
      }
      // Wave BG (`BUG-TS55-5`): when Primary Enforcer returns stop/end_turn with 0 visible chars
      // after spending reasoning tokens, retry once on Primary before failing over to Backup.
      const fin = String(res.normalized_finish_reason || res.finish_reason || '').toLowerCase();
      const reasoningToks = Number(res.thoughts_tokens ?? res.call_cost?.reasoning_tokens ?? 0);
      if (i === 0 && (fin === 'stop' || fin === 'end_turn') && reasoningToks > 0) {
        logSlotProgress(
          stage,
          enf.seat,
          'enforcer_empty_retry',
          0,
          true,
          `reasoning_tokens=${reasoningToks} empty_visible=true`,
        );
        const retryReq: LlmCallRequest = {
          ...req,
          stage: `${stage}_EMPTY_RETRY`,
        };
        const retryRes = await transports.llm.call(retryReq);
        costs.push(toCallCostEntry(retryReq.stage, enf.seat, enf.api_model, retryRes));
        if (String(retryRes.text || '').trim()) {
          return { res: retryRes, seat: enf, failoverUsed: false, costs };
        }
      }
      lastErr = new Error(`empty reply from enforcer ${enf.seat}`);
    } catch (err) {
      lastErr = err;
      logSlotProgress(
        stage,
        enf.seat,
        'enforcer_failover',
        0,
        false,
        String(err instanceof Error ? err.message : err).slice(0, 120),
      );
    }
  }
  const finalErr = lastErr instanceof Error ? lastErr : new Error(String(lastErr || `${stage}: all enforcers failed`));
  throw attachPartialCosts(finalErr, costs);
}

function buildAuditOptsForCheckpoint(cp: DebateCheckpoint): Omit<DeterministicCureAuditOptions, 'rounds'> {
  const kjvMap = new Map<string, string>();
  for (const rows of Object.values(cp.verse_sheets || {})) {
    for (const r of rows || []) {
      if (r && r.book && r.text) {
        const b = e4lCanonDbBook(String(r.book)) || String(r.book).trim().replace(/^Psalm\b/i, 'Psalms');
        kjvMap.set(`${b} ${r.chapter}:${r.verse}`.toLowerCase(), String(r.text));
      }
    }
  }
  const ledger = buildPressedWitnessLedger(cp.rounds, {
    pressChecks: cp.assume_check?.press_checks || cp.enforcer_state?.press_checks || [],
  });
  const pressedWitnesses: PressedWitnessMeta[] = ledger.entries
    .filter(e => e.status !== 'OVER CAP')
    .map(e => ({
      side: e.side,
      premise: e.premise,
      ref: e.ref,
      status: e.status as 'PROVEN' | 'PROVEN BY REFERENCE' | 'UNPROVEN',
      refRound: e.proven_in || undefined,
      means: e.means || undefined,
    }));
  const closeConfirmed: CloseConConfirmedMeta[] = [
    ...(Array.isArray(cp.close_enforcer?.confirmed)
      ? (cp.close_enforcer!.confirmed as CloseConConfirmedMeta[])
      : []),
    ...(Array.isArray(cp.judge_contradiction_confirmed)
      ? (cp.judge_contradiction_confirmed as unknown as CloseConConfirmedMeta[])
      : []),
  ];
  const sentenceUnits = buildSentenceUnitsFromVerseSheets(cp.rounds, cp.verse_sheets);
  return {
    kjvMap: kjvMap.size > 0 ? kjvMap : null,
    closeEnforcerConfirmed: closeConfirmed,
    pressedWitnesses: pressedWitnesses.length > 0 ? pressedWitnesses : null,
    sentenceUnits: sentenceUnits.length > 0 ? sentenceUnits : null,
    askedCitationCheck: true,
  };
}

export const ENFORCER_KJV_HYDRATE_TIMEOUT_MS = 20_000;

/**
 * Wave L v4/v5 (`WALL-15016 V2` + `WALL-15021 N1`): before fail-closed `E-4L` validation
 * (`runEnforcerAudit` / `E-REREAD`), extract any canonical 1611 KJVA `Book Ch:V` cited inside
 * `[L1]`/`[L3]` of an Enforcer reply that is absent from `kjvMap`, fetch those rows live via
 * `transports.db.readVersesByRefs` (bounded by a 20s timeout so a stalled DB read never hangs
 * the panel step), and store them under exact lowercase canonical keys (including
 * `"sirach (ecclesiasticus) ch:v"`). Any DB error or timeout fails closed (HELD).
 */
export async function populateMissingEnforcerKjvMap(
  baseKjvMap: Map<string, string> | Record<string, string> | null | undefined,
  replyText: string,
  transports?: OrchestratorTransports,
  timeoutMs: number = ENFORCER_KJV_HYDRATE_TIMEOUT_MS,
): Promise<Map<string, string>> {
  const kjvMap =
    baseKjvMap instanceof Map
      ? baseKjvMap
      : new Map<string, string>(
          baseKjvMap && typeof baseKjvMap === 'object'
            ? Object.entries(baseKjvMap).map(([k, v]) => [k.toLowerCase(), String(v)])
            : [],
        );
  if (!replyText || !transports?.db?.readVersesByRefs) return kjvMap;
  const refs = extractFourLayerVerseRefs(replyText);
  const missing: VerseRef[] = [];
  const seenMissing = new Set<string>();
  for (const r of refs) {
    if (kjvMap.has(r.key) || seenMissing.has(r.key)) continue;
    seenMissing.add(r.key);
    missing.push({ book: r.book, chapter: r.chapter, verse: r.verse });
  }
  if (!missing.length) return kjvMap;
  let timer: ReturnType<typeof setTimeout> | null = null;
  try {
    const fetchPromise = Promise.resolve().then(() => transports.db.readVersesByRefs!(missing));
    fetchPromise.catch(() => {});
    const rows = await Promise.race([
      fetchPromise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(
          () => reject(new Error(`enforcer kjv hydrate timeout after ${timeoutMs}ms`)),
          Math.max(1, timeoutMs),
        );
      }),
    ]);
    for (const row of rows || []) {
      if (!row || !row.book || !row.text) continue;
      const canonBook = e4lCanonDbBook(String(row.book)) || String(row.book).trim().replace(/^Psalm\b/i, 'Psalms');
      kjvMap.set(`${canonBook} ${row.chapter}:${row.verse}`.toLowerCase(), String(row.text));
    }
  } catch {
    // Fail closed (WALL-15016 V2 / WALL-15021 N1): unreadable or timed-out verses stay absent from kjvMap and HOLD.
  } finally {
    if (timer !== null) clearTimeout(timer);
  }
  return kjvMap;
}

export const JUDGES_WHOLE_VERSE_KJV_HEADER =
  'WHOLE KJV VERSES NAMED IN THE ROUNDS AND THE CHECKLIST (1611 KJV): quote each verse whole in `l1` and `l3` from here, and bring in no verse from outside memory. This list adds no argument to either side:';

export function collectJudgeCitedKjvTexts(
  cp: DebateCheckpoint,
  checklist?: CanonicalChecklist | null,
): string[] {
  const texts: string[] = [];
  const rounds = cp.rounds || {};
  for (const k of ['CR1', 'DR1', 'CR2', 'DR2', 'CR3', 'DR3', 'CR4', 'DR4'] as const) {
    const t = rounds[k];
    if (typeof t === 'string' && t.trim()) texts.push(t);
  }
  const cl = checklist || cp.canonical_checklist || extractCanonicalChecklist(cp.rounds);
  if (cl) {
    for (const l of cl.links || []) {
      if (l.claim) texts.push(l.claim);
      if (Array.isArray(l.verses)) texts.push(l.verses.join(' '));
    }
    for (const ac of cl.answer_checks || []) {
      if (ac.verse) texts.push(ac.verse);
      if (ac.press_text) texts.push(ac.press_text);
    }
    for (const col of cl.collisions || []) {
      if (col.pressed_verse) texts.push(col.pressed_verse);
      if (col.collision_text) texts.push(col.collision_text);
    }
  }
  return texts;
}

export function collectJudgeCitedKjvRefs(
  cp: DebateCheckpoint,
  checklist?: CanonicalChecklist | null,
): Array<{ book: string; chapter: number; verse: number; key: string }> {
  const out: Array<{ book: string; chapter: number; verse: number; key: string }> = [];
  const seen = new Set<string>();
  for (const txt of collectJudgeCitedKjvTexts(cp, checklist)) {
    for (const r of extractAllCanonicalKjvRefs(expandVerseRangesInText(txt))) {
      if (seen.has(r.key)) continue;
      seen.add(r.key);
      out.push({ book: r.book, chapter: r.chapter, verse: r.verse, key: r.key });
    }
  }
  return out;
}

export function formatJudgesWholeVerseKjvBlock(
  refs: Array<{ book: string; chapter: number; verse: number; key: string }>,
  kjvMap: Map<string, string>,
): string {
  const lines: string[] = [];
  for (const r of refs) {
    const txt = kjvMap.get(r.key);
    if (!txt || !txt.trim()) continue;
    lines.push(`- ${r.book} ${r.chapter}:${r.verse}: "${txt.trim()}"`);
  }
  if (lines.length === 0) return '';
  return [JUDGES_WHOLE_VERSE_KJV_HEADER, ...lines].join('\n');
}

function upsertJudgesWholeVerseBlockInMessages(
  messages: Array<{ role: string; content: string }>,
  wholeVerseBlock: string,
): Array<{ role: string; content: string }> {
  if (!wholeVerseBlock.trim() || messages.length === 0) return messages;
  let lastUserIdx = -1;
  for (let i = messages.length - 1; i >= 0; i--) {
    if (messages[i].role === 'user') {
      lastUserIdx = i;
      break;
    }
  }
  if (lastUserIdx < 0) return messages;
  return messages.map((m, i) => {
    if (i !== lastUserIdx) return m;
    const hdrIdx = m.content.indexOf(JUDGES_WHOLE_VERSE_KJV_HEADER);
    const base = hdrIdx >= 0 ? m.content.slice(0, hdrIdx).trimEnd() : m.content;
    return { ...m, content: `${base}\n\n${wholeVerseBlock}` };
  });
}

export async function hydrateJudgesWholeVerseKjvMap(
  cp: DebateCheckpoint,
  checklist?: CanonicalChecklist | null,
  transports?: OrchestratorTransports,
): Promise<{ kjvMap: Map<string, string>; block: string; engineFaults: string[] }> {
  const texts = collectJudgeCitedKjvTexts(cp, checklist);
  const refs = collectJudgeCitedKjvRefs(cp, checklist);
  const hydrated = await hydrateWaveBjKjvMap(cp, [], transports, texts);
  const block = formatJudgesWholeVerseKjvBlock(refs, hydrated.kjvMap);
  return { kjvMap: hydrated.kjvMap, block, engineFaults: hydrated.engineFaults };
}

function buildSeatJudgeMessages(
  cp: DebateCheckpoint,
  seat: string,
  overrideExchange?: PostureExchange | Array<{ role: string; content: string }> | null,
  hydratedKjvMap?: Map<string, string>,
): Array<{ role: string; content: string }> {
  // Rulings 382/383: Judges receive ONLY the neutral Rev 49/50 rulebook, transcript, and
  // neutral computed artifacts (served label IDs only -- ZERO sight/conclusion/DG body text,
  // and ZERO post-debate synthesis per live n8n Panel Build).
  const pe = overrideExchange !== undefined ? overrideExchange : cp.posture_exchanges?.[seat];
  const postureExchange = unwrapPostureExchange(pe);
  const qrQaText = cp.qr_result?.qa_text || (cp.qr_result?.ran && cp.qr_result.summary !== 'QR completed' ? cp.qr_result.summary : null);
  const seatCfg = findSeatConfig(cp, seat);
  const jflBlock =
    seatCfg?.jfl_block ||
    (seatCfg?.jfl_note ? `[[JUDGE FAULT LEDGER]]\n${seatCfg.jfl_note}\n[[END JUDGE FAULT LEDGER]]` : null);

  const defServed =
    cp.request?.defender?.profile === 'oracle' ? cp.arsenal_raw?.served_labels || [] : [];
  const chalServed =
    cp.request?.challenger?.profile === 'oracle' ? cp.arsenal_raw?.served_labels || [] : [];
  const servedLabelsHeader =
    defServed.length > 0 || chalServed.length > 0
      ? buildServedLabelsCitationHeader(defServed, chalServed)
      : null;

  const hasRounds = Boolean(
    cp.rounds.CR1 || cp.rounds.DR1 || cp.rounds.DR2 || cp.rounds.CR3,
  );
  const pressedWitnessLedger = hasRounds
    ? buildPressedWitnessLedger(cp.rounds, {
        pressChecks: cp.assume_check?.press_checks || cp.enforcer_state?.press_checks || [],
        readPremiseNum: pressCheckMarksEnabled(),
      }).text
    : null;
  const grantsListsBlock = hasRounds ? buildGrantsLists(cp.rounds).text : null;
  const rawPreCheck = hasRounds
    ? buildPanelPreCheckBlock({
        closeEnforcer: cp.close_enforcer,
        assumeCheck: cp.assume_check,
        defenderNewVersesAudit: cp.grounding_summary?.defender_new_verses_audit || null,
        rounds: cp.rounds,
      })
    : null;
  const preCheckBlock = rawPreCheck;
  const citeObj = cp.grounding_full?.citation_check as { citation_block?: string } | undefined;
  const citationCheckBlock =
    citeObj && typeof citeObj.citation_block === 'string' && citeObj.citation_block.trim()
      ? citeObj.citation_block
      : null;

  // P0-11 FIX: ALWAYS compute buildL2WordCheckBlock (`L2 WORD CHECK` + `GLOSS CHECK`) and NEVER
  // let `cp.l2chk_block` or `l2FromGround.l2chk_block` shadow it! Combine cleanly when both exist.
  const l2FromGround = cp.grounding_full?.l2 as
    | {
        l2chk_block?: string;
        tags?: Array<{ side?: string; round?: string; status?: string; why?: string; words?: Array<{ w?: string }> }>;
        counts?: Array<{ side?: string; round?: string; said?: string; num?: string | number | null; status?: string }>;
        gloss?: Array<{ side?: string; round?: string; num?: string; word?: string; status?: string; quote?: string; missing?: string; added?: string; entry?: string }>;
      }
    | undefined;
  let l2WordCheckInput = l2FromGround && Array.isArray(l2FromGround.tags) ? l2FromGround : null;
  if (!l2WordCheckInput && cp.l2_sheets && Object.keys(cp.l2_sheets).length > 0) {
    const synthTags: NonNullable<typeof l2FromGround>['tags'] = [];
    const synthGloss: NonNullable<typeof l2FromGround>['gloss'] = [];
    for (const [rk, rawSheet] of Object.entries(cp.l2_sheets)) {
      const side = /^C/i.test(rk) ? 'CHALLENGER' : 'DEFENDER';
      for (const ln of String(rawSheet || '').split(/\r?\n/)) {
        const m = ln.match(/\b([GH]\d{2,5})\s+([A-Za-z'\u2019-]+)(?:\s*\(([^)]+)\))?/);
        if (!m) continue;
        synthTags.push({ side, round: rk, status: 'COUNTED', words: [{ w: `${m[1]} ${m[2]}` }] });
        if (m[3]) {
          synthGloss.push({ side, round: rk, num: m[1], word: m[2], status: 'WHOLE', quote: m[3].trim(), entry: m[3].trim() });
        }
      }
    }
    if (synthTags.length > 0) {
      l2WordCheckInput = { tags: synthTags, gloss: synthGloss };
    }
  }
  const computedL2WordCheck = l2WordCheckInput ? `L2 WORD CHECK\n${buildL2WordCheckBlock(l2WordCheckInput)}` : null;
  const legacyL2Chk =
    (typeof cp.l2chk_block === 'string' && cp.l2chk_block.trim()) ||
    (typeof l2FromGround?.l2chk_block === 'string' && l2FromGround.l2chk_block.trim()) ||
    null;
  const l2chkBlock =
    computedL2WordCheck && legacyL2Chk && !computedL2WordCheck.includes(legacyL2Chk)
      ? `${computedL2WordCheck}\n\n${legacyL2Chk}`
      : computedL2WordCheck || legacyL2Chk || buildL2WordCheckBlock(null);

  const rulebook: 'live' | 'draft' = cp.request.rulebook === 'draft' ? 'draft' : 'live';
  const checklist = cp.canonical_checklist || extractCanonicalChecklist(cp.rounds);

  const dashCfg = resolveBadTestimonyDashboardConfig(cp.request?.bad_testimony_dashboard);
  const partAActive = Boolean(
    cp.bad_testimony_dashboard?.enabled &&
      cp.bad_testimony_dashboard?.config?.partAEnabled &&
      hasApprovedPartAPrompts(cp.bad_testimony_dashboard.config),
  );
  const statementActive = dashCfg.statementEnabled === true;
  const judgesLayersCfg = resolveJudgesLayersRuleConfig(cp.request?.judges_layers_rule);
  const judgesLayersActive = judgesLayersCfg.enabled;
  const judgesLayersConseqOn = judgesLayersCfg.consequence_enabled;
  const judgeInput = {
    topic: cp.request.topic,
    rounds: cp.rounds,
    postureExchange,
    jflBlock: jflBlock,
    servedLabelsHeader,
    citationCheckBlock,
    l2WordCheckBlock: l2chkBlock,
    pressedWitnessLedger,
    grantsListsBlock,
    preCheckBlock,
    qrQaText,
    rulebook,
    closeEnforcer: cp.close_enforcer,
    statementEnabled: statementActive,
    partAEnabled: partAActive,
    ...(judgesLayersActive ? { judgesLayersRuleEnabled: true } : {}),
    ...(judgesLayersConseqOn ? { judgesLeftOutLayersConsequenceEnabled: true } : {}),
  };

  // Draft 11 Slice (b): when two-call switches are ON (`acknowledgmentEnabled || statementHeldAgainstGradesEnabled`),
  // Call 1 sends ONLY THE ACKNOWLEDGMENT + THE STATEMENT (sealed before any grade) with THE POSITIONS page and N1/N5.
  const { kjvMap: judgeKjvMap, lexiconMap: judgeLexMap } = buildCheckpointKjvAndLexiconMaps(cp);
  const wholeVerseBlock = judgesLayersActive
    ? formatJudgesWholeVerseKjvBlock(
        collectJudgeCitedKjvRefs(cp, checklist),
        hydratedKjvMap ?? buildAuditOptsForCheckpoint(cp).kjvMap ?? new Map<string, string>(),
      )
    : '';
  if (isPhase2TwoCallActive(dashCfg)) {
    const positionsPageBlock = formatDashboardPartABlock(
      cp.bad_testimony_dashboard,
      'judge',
      judgeKjvMap,
      judgeLexMap,
    );
    const call1Msgs = buildPhase2JudgeCall1Messages(
      judgeInput,
      checklist,
      {
        ...dashCfg,
        ...(judgesLayersConseqOn ? { judgesLeftOutLayersConsequenceEnabled: true } : {}),
      },
      positionsPageBlock,
    );
    return wholeVerseBlock ? upsertJudgesWholeVerseBlockInMessages(call1Msgs, wholeVerseBlock) : call1Msgs;
  }

  // Wave BJ (`v0.73.0`): live debates use the clean atomic Verdict Ledger prompt
  // carrying all neutral record reports and verbatim Ruling 171 anti-drift mantras.
  // Bad Testimony Dashboard Part A (code-only Positions page: quotations only) and Step 2
  // Phase I Statement (`S1..S4`) / Positions (`C`) wording are strictly gated off by default
  // (`statementActive=false, partAActive=false` -> 0-byte diff vs `a9630ae4b`).
  const baseJudgeMsgs = buildVerdictLedgerJudgeMessages(judgeInput, checklist);
  const withPage = appendDashboardPartAToUserMessages(
    baseJudgeMsgs,
    cp.bad_testimony_dashboard,
    'judge',
    judgeKjvMap,
    judgeLexMap,
  );
  const last = withPage.length - 1;
  // W1 #24(b): gate N5 strictly on violationStatementsEnabled && statementHeldAgainstGradesEnabled.
  const n5OneCall = Boolean(dashCfg.violationStatementsEnabled && dashCfg.statementHeldAgainstGradesEnabled);
  const inspText = buildJudgesInspectionBlock(n5OneCall);
  const oneCallMsgs = withPage.map((m, i) =>
    i === last ? { ...m, content: `${m.content}\n\n${JUDGES_NOTICE}\n\n${inspText}` } : m,
  );
  return wholeVerseBlock ? upsertJudgesWholeVerseBlockInMessages(oneCallMsgs, wholeVerseBlock) : oneCallMsgs;
}

// ============================================================================
// WAVE BJ (`v0.73.0`) LINEAR 4-PHASE HELPERS
// ============================================================================

function extractBalancedJsonObjectsInArray(raw: string, arrayStartIdx: number): Record<string, unknown>[] {
  const out: Record<string, unknown>[] = [];
  let inStr = false;
  let esc = false;
  let depth = 0;
  let objStart = -1;
  for (let i = arrayStartIdx; i < raw.length; i++) {
    const ch = raw[i];
    if (inStr) {
      if (esc) {
        esc = false;
      } else if (ch === '\\') {
        esc = true;
      } else if (ch === '"') {
        inStr = false;
      }
      continue;
    }
    if (ch === '"') {
      inStr = true;
      continue;
    }
    if (ch === '{') {
      if (depth === 0) objStart = i;
      depth++;
    } else if (ch === '}') {
      if (depth > 0) {
        depth--;
        if (depth === 0 && objStart >= 0) {
          const chunk = raw.slice(objStart, i + 1);
          try {
            const parsed = JSON.parse(chunk);
            if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
              out.push(parsed as Record<string, unknown>);
            }
          } catch {
            // ignore unparseable individual element
          }
          objStart = -1;
        }
      }
    } else if (ch === ']' && depth === 0) {
      break;
    }
  }
  return out;
}

export interface WaveBjJsonParseResult {
  obj: Record<string, unknown> | null;
  /** True when outer JSON failed and only the `"decisions"` array was salvaged (dropping sibling top-level keys). */
  decisions_only_fallback: boolean;
  /** Extra trailing closing brackets stripped (e.g. `"}"`), or null when none were stripped. */
  trimmed_trailing_brackets: string | null;
}

function trimExtraTrailingClosingBrackets(
  candidate: string,
  trailingAfterSlice: string,
): { trimmed: string; stripped: string } | null {
  if (!candidate.startsWith('{')) return null;
  if (!/^[}\]\s]*$/.test(trailingAfterSlice)) return null;
  const stack: Array<'}' | ']'> = [];
  let inStr = false;
  let esc = false;
  let closeIdx = -1;
  for (let i = 0; i < candidate.length; i++) {
    const ch = candidate[i];
    if (inStr) {
      if (esc) {
        esc = false;
      } else if (ch === '\\') {
        esc = true;
      } else if (ch === '"') {
        inStr = false;
      }
      continue;
    }
    if (ch === '"') {
      inStr = true;
      continue;
    }
    if (ch === '{') {
      stack.push('}');
    } else if (ch === '[') {
      stack.push(']');
    } else if (ch === '}' || ch === ']') {
      if (stack.length === 0 || stack.pop() !== ch) return null;
      if (stack.length === 0) {
        closeIdx = i;
        break;
      }
    }
  }
  if (inStr || closeIdx < 0 || closeIdx >= candidate.length - 1) return null;
  const rest = candidate.slice(closeIdx + 1);
  if (!/^[}\]\s]+$/.test(rest)) return null;
  const stripped = (rest + trailingAfterSlice).replace(/\s/g, '');
  if (!stripped) return null;
  return { trimmed: candidate.slice(0, closeIdx + 1), stripped };
}

export function parseWaveBjJsonObjectDetailed(raw: string): WaveBjJsonParseResult {
  const empty: WaveBjJsonParseResult = {
    obj: null,
    decisions_only_fallback: false,
    trimmed_trailing_brackets: null,
  };
  const cleaned = String(raw || '')
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .replace(/^\s*```(?:json)?\s*/i, '')
    .replace(/\s*```\s*$/i, '')
    .trim();
  const s = cleaned.indexOf('{');
  const e = cleaned.lastIndexOf('}');
  if (s < 0 || e <= s) return empty;
  const slice = cleaned.slice(s, e + 1);
  const trailingAfterSlice = cleaned.slice(e + 1);
  const parseObj = (text: string): Record<string, unknown> | null => {
    try {
      const parsed = JSON.parse(text);
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
        ? (parsed as Record<string, unknown>)
        : null;
    } catch {
      return null;
    }
  };
  const direct = parseObj(slice);
  if (direct) return { obj: direct, decisions_only_fallback: false, trimmed_trailing_brackets: null };

  // BUG-TS86-6 (WALL-20494 C 1 / WALL-20502 C): when extra trailing closing bracket(s) `}`/`]`
  // end an otherwise valid JSON object (e.g. `...}]}}`), trim ONLY those extra trailing closing
  // brackets so the whole reply (acknowledgments, concede_answers, violation_reviews, decisions)
  // parses intact instead of falling through to decisions-only salvage.
  const trimmedDirect = trimExtraTrailingClosingBrackets(slice, trailingAfterSlice);
  if (trimmedDirect) {
    const parsedTrimmed = parseObj(trimmedDirect.trimmed);
    if (parsedTrimmed) {
      return {
        obj: parsedTrimmed,
        decisions_only_fallback: false,
        trimmed_trailing_brackets: trimmedDirect.stripped,
      };
    }
  }

  // Hotfix 13 (`BUG-TS72-1` / `A1`): narrow brace-repair for missing closing `}` on `"layers":{...}`
  // before sibling keys (e.g. `,"reason":` as emitted by Meta Muse Ember 1.1 on Run 72 row 100994)
  // plus harmless trailing commas, with per-decision salvage fallback if outer JSON still fails.
  const repaired = slice
    .replace(
      /("l[1-4]"\s*:\s*"(?:\\.|[^"\\])*")\s*,\s*("(?:reason|verdict|why_not_fit|quoted_answer|pressed_verse|grade|action)"\s*:)/gi,
      '$1},$2',
    )
    .replace(/,(\s*[}\]])/g, '$1');
  const parsedRepaired = parseObj(repaired);
  if (parsedRepaired) {
    return { obj: parsedRepaired, decisions_only_fallback: false, trimmed_trailing_brackets: null };
  }

  const trimmedRepaired = trimExtraTrailingClosingBrackets(repaired, trailingAfterSlice);
  if (trimmedRepaired) {
    const parsedTrimmedRepaired = parseObj(trimmedRepaired.trimmed);
    if (parsedTrimmedRepaired) {
      return {
        obj: parsedTrimmedRepaired,
        decisions_only_fallback: false,
        trimmed_trailing_brackets: trimmedRepaired.stripped,
      };
    }
  }

  const decMatch = repaired.match(/"decisions"\s*:\s*\[/i);
  if (decMatch && decMatch.index !== undefined) {
    const salvaged = extractBalancedJsonObjectsInArray(
      repaired,
      decMatch.index + decMatch[0].length,
    ).filter(o => typeof o.seat === 'string' && typeof o.item_id === 'string');
    if (salvaged.length > 0) {
      return {
        obj: { decisions: salvaged },
        decisions_only_fallback: true,
        trimmed_trailing_brackets: null,
      };
    }
  }
  return empty;
}

export function parseWaveBjJsonObject(raw: string): Record<string, unknown> | null {
  return parseWaveBjJsonObjectDetailed(raw).obj;
}

function cutEnforcerLogPrompt(
  full: string | null | undefined,
  limit = 4000,
): { prompt_sent: string; prompt_sent_full_md5?: string } {
  const raw = String(full || '');
  const cut = raw.slice(0, limit);
  return raw.length > cut.length ? { prompt_sent: cut, prompt_sent_full_md5: md5Hex(raw) } : { prompt_sent: cut };
}

/** The reply of a model as the log keeps it: whole, so that no reason or layer in it is cut (BUG-TS86-7, Wall 20611 item 7). */
function wholeLogReply(full: string | null | undefined): { full_reply: string } {
  return { full_reply: String(full || '') };
}

function formatWaveBjPromptForLog(
  msgs: Array<{ role: string; content: string }>,
): { prompt_sent: string; prompt_sent_full_md5?: string } {
  const parts: string[] = [];
  for (const m of msgs || []) {
    const role = String(m.role || '').trim().toUpperCase() || 'MSG';
    let content = String(m.content || '');
    const trIdx = content.indexOf('\nDEBATE TRANSCRIPT:');
    if (trIdx >= 0) {
      content = `${content.slice(0, trIdx)}\nDEBATE TRANSCRIPT: [omitted from log; stored in debate_rounds]`;
    }
    parts.push(`[${role}]\n${content}`);
  }
  return cutEnforcerLogPrompt(parts.join('\n\n'), 60_000);
}

/** The sentence of a decision whose `reason` is its statement, in whichever of the two fields it stands (Wall 19282, 2). */
function reasonGiven(o: Record<string, unknown>): string | undefined {
  const reason = o.reason ? String(o.reason).trim() : undefined;
  return decisionStatementsEnabled() ? statementText(reason) ?? statementOf(o) ?? reason : reason;
}

function extractOversightDecisionsFromObj(obj: Record<string, unknown> | null): OversightFinalDecision[] {
  const rawDecs = Array.isArray(obj?.decisions) ? obj.decisions : [];
  return rawDecs
    .filter(x => x && typeof x === 'object')
    .map(x => {
      const o = x as Record<string, unknown>;
      const parsedLayers = parseLayersRecord(o.layers);
      const rawVerdict = String(o.verdict || '').trim().toUpperCase().replace(/[\s-]+/g, '_');
      const verdict: OversightFinalDecision['verdict'] =
        rawVerdict === 'VETO'
          ? 'VETO'
          : rawVerdict === 'ENFORCE_CONCEDED'
            ? 'ENFORCE_CONCEDED'
            : 'APPROVE';
      return {
        seat: String(o.seat || '').trim(),
        item_id: String(o.item_id || '').trim(),
        verdict,
        layers: parsedLayers,
        reason: reasonGiven(o),
      };
    })
    .filter(x => Boolean(x.seat) && Boolean(x.item_id));
}

function isLegacyMockJudgeReply(rawText: string): boolean {
  const obj = parseWaveBjJsonObject(rawText);
  if (obj) {
    const hasLedgerKeys = Array.isArray(obj.links) || Array.isArray(obj.collisions) || Array.isArray(obj.answer_checks);
    const hasLegacyKeys = typeof obj.verdict_tag === 'string' || typeof obj.reasoning === 'string';
    return !hasLedgerKeys && hasLegacyKeys;
  }
  const txt = String(rawText || '');
  return /\bRESULT:\s*(?:DEFENDER WINS|CHALLENGER WINS|UNDERDETERMINED)\b/i.test(txt) &&
    /\bDEFENSE STANDING:/i.test(txt);
}

function collectWaveBjCfoSides(cp: DebateCheckpoint): string[] {
  const confirmed = collectConfirmedCloseForErt(cp);
  return [
    ...new Set(
      confirmed
        .map(x => String(x?.side || '').trim().toUpperCase())
        .filter(s => s === 'DEFENDER' || s === 'CHALLENGER'),
    ),
  ];
}

/**
 * B-9a (`S1`): extracts non-load-bearing withdrawn/narrowed lines per side from the dashboard
 * ledger so `validateJudgeStatement` enforces Draft 11 S1's withdrawn-line bar at runtime.
 */
function buildWithdrawnOnlyLinesBySide(
  cp: DebateCheckpoint,
): { DEFENDER: string[]; CHALLENGER: string[] } {
  const out = { DEFENDER: [] as string[], CHALLENGER: [] as string[] };
  for (const e of cp.bad_testimony_dashboard?.phase2_ledger || []) {
    if (e.status === 'WITHDRAWN' || e.status === 'NARROWED') {
      if (e.quote && !out[e.side].includes(e.quote)) out[e.side].push(e.quote);
    }
  }
  return out;
}

/**
 * B-9b (`A5`, `S7`, `V5`): renders a judge's ledger markdown with Phase II `THE ACKNOWLEDGMENT`
 * (`SAME REASON` / `DID NOT ACKNOWLEDGE`), `OVERSIGHT ANSWERS (V5)`, and `THE JUDGE'S RECORD` (`S7`)
 * whenever Phase II switches are ON (leaving switch-OFF rendering 100% byte-identical).
 */
/**
 * Counts removed panel seats that qualify for alternate replacement.
 * `WALL-17748` / `WALL-17653 #2(f)`: a seat left out for missing layers
 * (`not_counted_missing_layers === true`), or for an unfinished sheet, is NEVER replaced by an alternate;
 * the remaining 2 seats decide (or NO VERDICT if they differ / fewer than 2 remain).
 */
function countRemovedSeatsNeedingAlternate(outcomes: JudgeSeatOutcome[]): number {
  return (outcomes || []).filter(j => j && j.removed === true && !isSeatNotCounted(j)).length;
}

function renderSeatLedgerWithPhase2Extras(
  cp: DebateCheckpoint,
  seat: string,
  ledger: VerdictLedger,
  derived: ReturnType<typeof deriveSeatOutcome>,
  judgeRecordBlock?: string,
  oversightAnswers?: JudgeOversightAnswer[],
  call1SendbackPass?: number,
  tempLayerStatements?: TempLayerStatementSeatReport | null,
  layersSendBack?: JudgeLayersSendBackReport | null,
  conseqExtras?: {
    notCountedMissingLayersLine?: string | null;
    unfinishedSheetReplyNote?: string | null;
  },
): string {
  const dashCfg = resolveBadTestimonyDashboardConfig(cp.request?.bad_testimony_dashboard);
  const existingOutcome =
    (cp.panel_judgments || []).find(o => o.seat === seat) ||
    [...(cp.alt1_judgments || []), ...(cp.alt2_judgments || []), ...(cp.alt3_judgments || [])].find(
      o => o.seat === seat,
    );
  const resolvedTempStmts =
    tempLayerStatements !== undefined ? tempLayerStatements : (existingOutcome?.temp_layer_statements ?? null);
  const resolvedLayersSb =
    layersSendBack !== undefined ? layersSendBack : (existingOutcome?.layers_sendback ?? null);
  const resolvedNotCountedLine =
    conseqExtras?.notCountedMissingLayersLine !== undefined
      ? conseqExtras.notCountedMissingLayersLine
      : (existingOutcome?.not_counted_missing_layers_line ??
        existingOutcome?.not_counted_unfinished_sheet_line ??
        null);
  const resolvedReplyNote =
    conseqExtras?.unfinishedSheetReplyNote ??
    (existingOutcome ?? cp.active_alt_pass?.outcomes?.find(o => o.seat === seat))?.unfinished_sheet?.reply_note ??
    null;
  if (!isPhase2JudgesActive(dashCfg)) {
    return resolvedTempStmts || resolvedLayersSb || resolvedNotCountedLine || resolvedReplyNote
      ? renderLedgerMarkdown(seat, ledger, derived, {
          ...(resolvedTempStmts ? { tempLayerStatements: resolvedTempStmts } : {}),
          ...(resolvedLayersSb ? { layersSendBack: resolvedLayersSb } : {}),
          ...(resolvedNotCountedLine ? { notCountedMissingLayersLine: resolvedNotCountedLine } : {}),
          ...(resolvedReplyNote ? { unfinishedSheetReplyNote: resolvedReplyNote } : {}),
        })
      : renderLedgerMarkdown(seat, ledger, derived);
  }
  const ackEntries =
    cp.bad_testimony_dashboard?.phase2_judge_acknowledgments?.[seat] ||
    ledger.dashboard_acknowledgment ||
    [];
  const missingNums = cp.bad_testimony_dashboard?.phase2_judge_ack_missing?.[seat] || [];
  const resolvedPass = call1SendbackPass !== undefined ? call1SendbackPass : existingOutcome?.phase2_call1_sendback_pass;
  const missingHeading: 'DID NOT ACKNOWLEDGE' | 'NOT REACHED' =
    resolvedPass === 0 ? 'NOT REACHED' : 'DID NOT ACKNOWLEDGE';
  const ackBlock =
    dashCfg.acknowledgmentEnabled && (ackEntries.length > 0 || missingNums.length > 0)
      ? formatAcknowledgmentTranscriptSection(seat, ackEntries, missingNums, missingHeading)
      : undefined;
  return renderLedgerMarkdown(seat, ledger, derived, {
    ...(ackBlock ? { acknowledgmentBlock: ackBlock } : {}),
    ...(judgeRecordBlock ? { judgeRecordBlock } : {}),
    ...(oversightAnswers && oversightAnswers.length > 0 ? { oversightAnswers } : {}),
    ...(resolvedTempStmts ? { tempLayerStatements: resolvedTempStmts } : {}),
    ...(resolvedLayersSb ? { layersSendBack: resolvedLayersSb } : {}),
    ...(resolvedNotCountedLine ? { notCountedMissingLayersLine: resolvedNotCountedLine } : {}),
    ...(resolvedReplyNote ? { unfinishedSheetReplyNote: resolvedReplyNote } : {}),
  });
}

export interface HydratedWaveBjKjv {
  kjvMap: Map<string, string>;
  hydrateFailed: boolean;
  hydrateAttempted: boolean;
  engineFaults: string[];
}

/**
 * Wave BJ Hotfix 1 (`v0.73.1`, `WALL-16031 3c`): extracts all 80-book 1611 KJV + Apocrypha
 * `{ book, chapter, verse }` refs directly from broken collisions' `pressed_verse` and `layers.l1`
 * (expanding ranges `v1-v2`, zero `[L1]` tag dependency) and hydrates any missing rows from
 * `transports.db.readVersesByRefs` (bounded `20s`), keeping DB/network faults strictly separate
 * from judge `KJV_MISMATCH` faults.
 */
export async function hydrateWaveBjKjvMap(
  cp: DebateCheckpoint,
  ledgers: Array<VerdictLedger | null | undefined>,
  transports?: OrchestratorTransports,
  extraTexts?: string[],
): Promise<HydratedWaveBjKjv> {
  const baseMap = buildAuditOptsForCheckpoint(cp).kjvMap;
  const kjvMap = new Map<string, string>();
  if (baseMap instanceof Map) {
    for (const [k, v] of baseMap.entries()) {
      kjvMap.set(String(k).trim().toLowerCase(), String(v || ''));
    }
  }
  const missingRefs: VerseRef[] = [];
  const seenMissing = new Set<string>();
  const dashCfgForHydrate = resolveBadTestimonyDashboardConfig(cp.request?.bad_testimony_dashboard);
  const hydratePhase2Extra = isPhase2JudgesActive(dashCfgForHydrate);
  const hydrateJudgesLayers = resolveJudgesLayersRuleConfig(cp.request?.judges_layers_rule).enabled;
  const hydrateWeighFirst = judgesWeighFirstOverrideEnabled();
  const addTextRefs = (txt: string | undefined) => {
    if (!txt) return;
    for (const r of extractAllCanonicalKjvRefs(expandVerseRangesInText(txt))) {
      if (kjvMap.has(r.key) || seenMissing.has(r.key)) continue;
      seenMissing.add(r.key);
      missingRefs.push({ book: r.book, chapter: r.chapter, verse: r.verse });
    }
  };
  for (const extra of extraTexts || []) {
    addTextRefs(extra);
  }
  if (hydrateWeighFirst && cp.canonical_checklist) {
    for (const pv of cp.canonical_checklist.pressed_verses || []) {
      addTextRefs(pv.verse);
      for (const r of pv.defender_laid_rows || []) addTextRefs(r);
      for (const r of pv.challenger_laid_rows || []) addTextRefs(r);
    }
    for (const col of cp.canonical_checklist.collisions || []) {
      addTextRefs(col.verse);
      for (const v of col.verses || []) addTextRefs(v);
      for (const r of col.defender_laid_rows || []) addTextRefs(r);
      for (const r of col.challenger_laid_rows || []) addTextRefs(r);
    }
  }
  for (const ldg of ledgers) {
    if (!ldg) continue;
    if (Array.isArray(ldg.collisions)) {
      for (const c of ldg.collisions) {
        if (
          c.grade === 'DEFENDER_LINK_BROKEN' ||
          c.grade === 'CHALLENGER_LINK_BROKEN' ||
          (hydratePhase2Extra && c.grade === 'STANDS')
        ) {
          addTextRefs(c.pressed_verse || c.verse || '');
          addTextRefs(c.layers?.l1 || '');
          if (hydratePhase2Extra && c.grade === 'STANDS') {
            addTextRefs(c.layers?.l3 || '');
            addTextRefs(c.reason || '');
          }
        }
      }
    }
    if (hydratePhase2Extra) {
      for (const l of ldg.links || []) {
        if (l.status === 'STANDS') {
          addTextRefs(l.layers?.l1 || '');
          addTextRefs(l.layers?.l3 || '');
          addTextRefs(l.reason || '');
        }
      }
      for (const a of ldg.dashboard_acknowledgment || []) {
        addTextRefs(a.layers?.l1 || '');
      }
      for (const ca of ldg.concede_answers || []) {
        addTextRefs(ca.layers?.l1 || '');
      }
      for (const sa of ldg.statement_answers || []) {
        addTextRefs(sa.layers?.l1 || '');
      }
    }
    // S-f(1): hydrate KJV rows for statement `l1` refs too so exact KJV checks run on `l1`.
    if (Array.isArray(ldg.statement)) {
      for (const st of ldg.statement) {
        addTextRefs(st?.layers?.l1 || '');
      }
    }
    if (hydrateJudgesLayers) {
      for (const l of ldg.links || []) addTextRefs(l?.layers?.l1 || '');
      for (const ac of ldg.answer_checks || []) addTextRefs(ac?.layers?.l1 || '');
      for (const col of ldg.collisions || []) addTextRefs(col?.layers?.l1 || '');
    }
    if (weighFirstRowsEnabled()) for (const col of ldg.collisions || []) for (const w of col.weighed || []) addTextRefs(w.row);
    if (hydrateWeighFirst) {
      for (const ac of ldg.answer_checks || []) {
        addTextRefs(ac.verse || '');
        for (const ra of ac.rows_answered || []) {
          for (const r of ra.rows || []) addTextRefs(r);
        }
      }
      for (const col of ldg.collisions || []) {
        addTextRefs(col.pressed_verse || col.verse || '');
        for (const ra of col.rows_answered || []) {
          for (const r of ra.rows || []) addTextRefs(r);
        }
      }
    }
  }

  let hydrateFailed = false;
  let hydrateAttempted = false;
  const engineFaults: string[] = [];

  if (missingRefs.length > 0 && transports?.db && typeof transports.db.readVersesByRefs === 'function') {
    hydrateAttempted = true;
    let timer: ReturnType<typeof setTimeout> | null = null;
    try {
      const rows = await Promise.race([
        transports.db.readVersesByRefs(missingRefs),
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => reject(new Error('KJV hydrate timeout (20s)')), 20_000);
        }),
      ]);
      for (const row of rows || []) {
        if (!row || !row.book) continue;
        const dbBook = e4lCanonDbBook(row.book) || String(row.book).trim();
        const key = `${dbBook.toLowerCase()} ${row.chapter}:${row.verse}`;
        if (row.text) kjvMap.set(key, String(row.text));
      }
    } catch (err) {
      hydrateFailed = true;
      const msg = err instanceof Error ? err.message : String(err);
      engineFaults.push(`[AUDIT: KJV_HYDRATE_ENGINE_FAULT -- ${msg.slice(0, 200)}]`);
    } finally {
      if (timer !== null) clearTimeout(timer);
    }
  } else if (missingRefs.length > 0) {
    hydrateFailed = true;
    engineFaults.push(
      `[AUDIT: KJV_HYDRATE_ENGINE_FAULT -- readVersesByRefs unavailable for ${missingRefs.length} ref(s)]`,
    );
  }

  return { kjvMap, hydrateFailed, hydrateAttempted, engineFaults };
}

export function buildWaveBjKjvCheckFn(
  cp: DebateCheckpoint,
  hydrated?: HydratedWaveBjKjv,
): ((verseRef: string, quotedText: string, wholeVerse?: boolean) => KjvCheckOutcome) | undefined {
  const kjvMapLower = new Map<string, string>();
  if (hydrated?.kjvMap) {
    for (const [k, v] of hydrated.kjvMap.entries()) {
      kjvMapLower.set(String(k).trim().toLowerCase(), String(v || ''));
    }
  } else {
    const base = buildAuditOptsForCheckpoint(cp).kjvMap;
    if (base instanceof Map) {
      for (const [k, v] of base.entries()) {
        kjvMapLower.set(String(k).trim().toLowerCase(), String(v || ''));
      }
    }
  }
  if (kjvMapLower.size === 0 && !hydrated?.hydrateAttempted && !hydrated?.hydrateFailed) {
    return undefined;
  }

  const normKjv = (s: string) =>
    String(s || '')
      .replace(/[\[\]]/g, '')
      .replace(/[\u2018\u2019]/g, "'")
      .replace(/[\u201C\u201D]/g, '"')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, ' ')
      .trim();

  return (verseRef: string, quotedText: string, wholeVerse = false): KjvCheckOutcome => {
    // Expand 80-book canonical refs (including multi-verse ranges like Matthew 1:24-25)
    const refs = extractAllCanonicalKjvRefs(verseRef);
    if (refs.length === 0) {
      return 'ENGINE_FAULT';
    }
    const verseTexts: string[] = [];
    for (const r of refs) {
      const kjv = kjvMapLower.get(r.key);
      if (!kjv) {
        return hydrated?.hydrateFailed ? 'ENGINE_FAULT' : 'MISMATCH';
      }
      verseTexts.push(kjv);
    }
    const joinedKjv = verseTexts.join(' ');
    const kjvNorm = normKjv(joinedKjv);

    // Check ONLY the first primary quote (avoiding false fails if a gloss quote follows in [L1])
    const raw = String(quotedText || '').trim();
    const firstQuoteM = raw.match(/["\u201C]([^"\u201D]+)["\u201D]/);
    const primarySeg = firstQuoteM
      ? firstQuoteM[1].trim()
      : raw.replace(
          /^(?:\[L\d\]\s*)?(?:[1-3]\s+)?[A-Za-z][A-Za-z\s()]*\.?\s+\d+:\d+(?:-\d+)?\s*(?:--|[\u2014\u2013:-])?\s*/i,
          '',
        );

    if (wholeVerse) {
      // Q3 + U1 (`WALL-16776` T2 / `WALL-16778` Q3 / `WALL-16789` / `WALL-16791` / `WALL-16793` / `WALL-16794`):
      // statement `l1` requires the WHOLE exact KJV verse; optional leading Psalm verse-1 title and
      // optional trailing margin notes (after any of the 7 stop marks `. ? ! : ; , )`, or trailing colon
      // note when no stop precedes it) are accepted either included or omitted; in-body supplied words
      // (`[is]`, `[their leaves: so]`, `[any: he is]`) remain strictly required; dots inside an optional
      // margin note (e.g. Hebrews 12:15) are never treated as an omission.
      const isPsalm1Ref = (r: { book: string; verse: number }): boolean =>
        /^psalms?$/i.test(r.book) && r.verse === 1;
      const anyPsalm1 = refs.some(isPsalm1Ref);
      const segStripped = stripStatementOptionalVerseBrackets(primarySeg, anyPsalm1);
      if (/(?:\.{2,}|\u2026)/.test(segStripped)) return 'MISMATCH';
      const segStrippedNorm = normKjv(segStripped);
      const quotedRawNorm = normKjv(primarySeg);
      if (!segStrippedNorm || !quotedRawNorm) return 'MISMATCH';

      const kjvNoTrailNorm = normKjv(
        verseTexts.map(t => stripStatementOptionalVerseBrackets(t, false)).join(' '),
      );
      const kjvNoTitleNorm = anyPsalm1
        ? normKjv(verseTexts.map((t, i) => stripLeadingPsalmTitle(t, isPsalm1Ref(refs[i]))).join(' '))
        : kjvNorm;
      const kjvStrippedNorm = normKjv(
        verseTexts.map((t, i) => stripStatementOptionalVerseBrackets(t, isPsalm1Ref(refs[i]))).join(' '),
      );
      const ownNotes = verseTexts.flatMap(
        t => t.trim().slice(stripStatementOptionalVerseBrackets(t, false).length).match(/\[[^\]\n]+\]/g) || [],
      );
      const quotedNoOwnNotesNorm = normKjv(
        ownNotes.reduce((s, n) => s.split(n).join(' '), primarySeg),
      );
      if (
        quotedRawNorm === kjvNorm ||
        quotedRawNorm === kjvNoTrailNorm ||
        quotedRawNorm === kjvNoTitleNorm ||
        quotedRawNorm === kjvStrippedNorm ||
        quotedNoOwnNotesNorm === kjvNoTrailNorm ||
        quotedNoOwnNotesNorm === kjvStrippedNorm
      ) {
        return 'OK';
      }
      return 'MISMATCH';
    }

    const chunks = primarySeg.split(/\.{2,}|\u2026/).map(normKjv).filter(Boolean);
    for (const ch of chunks) {
      if (!kjvNorm.includes(ch)) return 'MISMATCH';
    }
    return 'OK';
  };
}

function buildWaveBjDeriveSeatOptions(
  cp: DebateCheckpoint,
  ledger?: VerdictLedger | null,
): DeriveSeatOptions {
  const nulls = nullKeystones(cp);
  const cfo_sides = collectWaveBjCfoSides(cp);
  const checklist = cp.canonical_checklist || (cp.rounds ? extractCanonicalChecklist(cp.rounds) : null);
  const defenderPresses = missedPressFailsDefenderLinkEnabled()
    ? { defender_presses_on_links: pressesOnDefenderLinks(checklist) }
    : {};
  const challengerPresses = missedPressFailsChallengerLinkEnabled()
    ? { challenger_presses_on_links: pressesOnChallengerLinks(checklist) }
    : {};
  const grounds = {
    ...(defenderMissGroundOn() ? { defender_miss_ground_rounds: cp.rounds || {} } : {}),
    ...(challengerMissGroundOn() ? { challenger_miss_ground_rounds: cp.rounds || {} } : {}),
    ...(defenderBreakShownOn() ? { defender_break_rounds: cp.rounds || {}, defender_break_presses: pressesOnDefenderLinks(checklist) } : {}),
    ...(challengerBreakShownOn() ? { challenger_break_rounds: cp.rounds || {}, challenger_break_presses: pressesOnChallengerLinks(checklist) } : {}),
    ...(defenderFootingLinkOn() || challengerFootingLinkOn() ? { footing_links_shown: true } : {}),
  };
  const topic = { ...(nulls.length > 0 ? { null_keystones: nulls } : {}), ...defenderPresses, ...challengerPresses, ...grounds };
  const cfg = cp.bad_testimony_dashboard?.config || resolveBadTestimonyDashboardConfig(cp.request?.bad_testimony_dashboard);
  if (!cfg.concedeByCountEnabled && !cfg.order7KeystoneConcedeEnabled) {
    return { cfo_sides, ...topic };
  }
  const entered = cp.bad_testimony_dashboard?.phase2_entered_conceded || [];
  if (entered.length === 0 && !frozenKeystoneEnabled()) {
    return { cfo_sides, ...topic };
  }
  const links = [...(checklist?.defender_links || []), ...(checklist?.challenger_links || [])];
  const keystone_ids = links.filter(l => l.is_keystone).map(l => l.id);
  // A declared keystone is the keystone also on a sheet that does not mark it, and where nothing is conceded.
  if (entered.length === 0) return { cfo_sides, ...topic, keystone_ids };
  return {
    cfo_sides,
    ...topic,
    entered_conceded_links: withFacts(entered, cp.bad_testimony_dashboard),
    concede_answers: ledger?.concede_answers || [],
    keystone_ids,
  };
}

function buildWaveBjSeatOutcome(
  cp: DebateCheckpoint,
  seatCfg: ModelSeatConfig,
  role: JudgeSeatOutcome['role'],
  ledger: VerdictLedger,
  thread: Array<{ role: string; content: string }>,
  finishReason?: string | null,
  stmtMeta?: {
    judge_statement?: JudgeStatementEntry[] | null;
    statement_defects?: StatementDefect[] | null;
    statement_retry_used?: boolean;
    statement_retry_raw_text?: string | null;
  },
): JudgeSeatOutcome {
  const finalStatement =
    stmtMeta && stmtMeta.judge_statement !== undefined
      ? stmtMeta.judge_statement
      : (ledger.statement ?? null);
  const ledgerWithStmt: VerdictLedger =
    finalStatement !== null && finalStatement.length > 0
      ? { ...ledger, statement: finalStatement }
      : ledger;
  const derived = deriveSeatOutcome(ledgerWithStmt, buildWaveBjDeriveSeatOptions(cp, ledgerWithStmt));
  const rendered = renderLedgerMarkdown(seatCfg.seat, ledgerWithStmt, derived);
  return {
    seat: seatCfg.seat,
    fam: seatCfg.fam,
    api_model: seatCfg.api_model,
    role,
    raw_text: rendered,
    verdict_tag: derived.verdict_tag,
    framework_verdict: derived.verdict_tag,
    defense_standing: derived.defense_standing,
    challenge_standing: derived.challenge_standing,
    conceded_links: derived.conceded_links,
    challenger_conceded_links: derived.challenger_conceded_links,
    engine_result_word: derived.result_word,
    finish_reason: finishReason || null,
    drv_items: [],
    drv_uncured: 0,
    cure_skipped_trial_only: true,
    cure_llm_called: false,
    fum_called: false,
    removed: false,
    verdict_ledger: ledgerWithStmt,
    derived_outcome: derived,
    step2_pending_defects: null,
    conversation_messages: thread,
    ...(finalStatement !== null ? { judge_statement: finalStatement } : {}),
    ...(stmtMeta?.statement_defects ? { statement_defects: stmtMeta.statement_defects } : {}),
    ...(stmtMeta?.statement_retry_used ? { statement_retry_used: true } : {}),
    ...(stmtMeta?.statement_retry_raw_text ? { statement_retry_raw_text: stmtMeta.statement_retry_raw_text } : {}),
  };
}

function mendedLog(
  cp: DebateCheckpoint,
  seatCfg: ModelSeatConfig,
  role: JudgeSeatOutcome['role'],
  marks: Parameters<typeof mendedLine>[0],
  asGiven: string,
  at: string,
): EnforcerLogEntry {
  return {
    run_token: cp.run_token,
    seat: seatCfg.seat,
    seat_role: role === 'panel' || role === 'reserve' ? 'panel' : 'alternate',
    judge_model: seatCfg.api_model,
    kind: 'enforcer_check',
    rule: 'STEP2-VALIDATE',
    item: 'CLOSING_MARK_MENDED',
    cure_status: 'RECORD-ONLY',
    cure_reason: mendedLine(marks),
    ...wholeLogReply(asGiven),
    at,
  };
}

/**
 * Wave BJ Hotfix 1 (`v0.73.1`): Pass-1 parse & mechanical Step-2 validation ONLY (`0` retry LLM calls!).
 * Clean pass -> derives & renders; recoverable Step-2/JSON defect -> checkpoints `step2_pending_defects`
 * for a fresh `720s` retry step (`PANEL_CURING` / `ALT_CURE`); pure non-JSON refusal fails closed immediately.
 */
export async function parseAndValidateWaveBjPass1(
  cp: DebateCheckpoint,
  seatCfg: ModelSeatConfig,
  role: JudgeSeatOutcome['role'],
  rawReply: string,
  baseMsgs: Array<{ role: string; content: string }>,
  transports: OrchestratorTransports,
  stageLabel: string,
  finishReason?: string | null,
  costs: CallCostEntry[] = [],
  stepDeadlineMs?: number,
): Promise<
  | { mode: 'legacy' }
  | { mode: 'wave_bj'; ok: true; outcome: JudgeSeatOutcome; logs: EnforcerLogEntry[] }
  | { mode: 'wave_bj'; ok: false; outcome: JudgeSeatOutcome; reason: string; logs: EnforcerLogEntry[] }
> {
  // A reply in prose answers no entered concede, so where one is entered it is read as a sheet that could not be read.
  if (isLegacyMockJudgeReply(rawReply) && !(cp.bad_testimony_dashboard?.phase2_entered_conceded || []).length) {
    return { mode: 'legacy' };
  }
  const t0 = Date.now();
  // A sheet that falls for a wrong closing mark alone is read mended; what follows, the judge's own thread too, holds that text.
  const mend = isTruncatedFinishReason(finishReason)
    ? { text: rawReply, marks: [] }
    : readWholeSheet(rawReply, cp.canonical_checklist || extractCanonicalChecklist(cp.rounds), { noDefaultGradeOnInvalid: true });
  const rawText = mend.text;
  const asGiven = mend.marks.length > 0 ? { raw_reply_as_given: rawReply } : {};
  const thread: Array<{ role: string; content: string }> = [
    ...baseMsgs,
    { role: 'assistant', content: rawText },
  ];
  const logs: EnforcerLogEntry[] = [];
  const nowIso = new Date().toISOString();

  if (mend.marks.length > 0) logs.push(mendedLog(cp, seatCfg, role, mend.marks, rawReply, nowIso));

  // WALL-17400 #4(d) + WALL-17395 #1(a)-(b): cut-reply guard. A truncated Pass-1 reply
  // (`length`/`max_tokens`/`max_output_tokens`/`incomplete`) is refused as a PENDING DEFECT
  // (`PENDING_STEP2`, NOT `ok: false`) so the whole sheet is asked once more in its own later step
  // without removing the judge immediately or spending the remaining time of the current step.
  if (isTruncatedFinishReason(finishReason)) {
    const frNorm = String(finishReason || '').trim();
    const truncReason = `Truncated judge reply (finish_reason=${frNorm})`;
    const truncDefect: LedgerDefect = {
      item_id: 'LEDGER',
      code: 'MISSING_FOUR_PARTS',
      reason: truncReason,
    };
    logSlotProgress(stageLabel, seatCfg.seat, 'step2', Date.now() - t0, false, `retry_pending=TRUNCATED(${frNorm})`);
    logs.push({
      run_token: cp.run_token,
      seat: seatCfg.seat,
      seat_role: role === 'panel' || role === 'reserve' ? 'panel' : 'alternate',
      judge_model: seatCfg.api_model,
      kind: 'enforcer_check',
      rule: 'STEP2-VALIDATE',
      item: `TRUNCATED:${frNorm}`,
      cure_status: 'RETRY_PENDING',
      cure_reason: `Pass 1 ${truncReason}; queued for dedicated fresh-step whole-sheet retry`,
      ...wholeLogReply(rawText),
      at: nowIso,
    });
    const sealedCall1Stmt = cp.bad_testimony_dashboard?.phase2_sealed_statements?.[seatCfg.seat] ?? null;
    return {
      mode: 'wave_bj',
      ok: true,
      logs,
      outcome: {
        seat: seatCfg.seat,
        fam: seatCfg.fam,
        api_model: seatCfg.api_model,
        role,
        raw_text: rawText,
        verdict_tag: 'PENDING_STEP2',
        framework_verdict: 'PENDING_STEP2',
        defense_standing: 'PENDING_STEP2',
        challenge_standing: 'PENDING_STEP2',
        conceded_links: 0,
        challenger_conceded_links: 0,
        finish_reason: frNorm,
        drv_items: [],
        drv_uncured: 1,
        cure_skipped_trial_only: false,
        cure_llm_called: false,
        fum_called: false,
        removed: false,
        verdict_ledger: null,
        derived_outcome: null,
        step2_pending_defects: [truncDefect],
        conversation_messages: thread,
        ...(sealedCall1Stmt !== null ? { judge_statement: sealedCall1Stmt } : {}),
      },
    };
  }

  const checklist = cp.canonical_checklist || extractCanonicalChecklist(cp.rounds);
  const dashCfg = resolveBadTestimonyDashboardConfig(cp.request?.bad_testimony_dashboard);
  const phase2Active = isPhase2JudgesActive(dashCfg);
  const unfinishedSheetOn = unfinishedSheetNotCountedEnabled();
  const parsedLedger = parseJudgeLedgerJson(rawText, checklist, {
    noDefaultGradeOnInvalid: dashCfg.violationStatementsEnabled || unfinishedSheetOn,
  });
  const rawLedger = parsedLedger && unfinishedSheetOn ? dropConflictingDuplicateGrades(parsedLedger) : parsedLedger;
  const statementEnabled = dashCfg.statementEnabled;
  // W4 polish: when `statementEnabled=false`, ignore and strip any unrequested `"statement"` so switch-OFF stays 100% untouched.
  const ledger: VerdictLedger | null = rawLedger
    ? statementEnabled || dashCfg.statementHeldAgainstGradesEnabled
      ? rawLedger
      : (() => {
          const { statement: _ignoredStmt, ...rest } = rawLedger;
          return rest;
        })()
    : null;
  const pass1Statement =
    statementEnabled || dashCfg.statementHeldAgainstGradesEnabled
      ? (cp.bad_testimony_dashboard?.phase2_sealed_statements?.[seatCfg.seat] ??
        ledger?.statement ??
        parseStatementOnlyJson(rawText))
      : null;

  // Pure non-JSON refusal/garbage fails closed immediately (no bogus retry on plain refusal)
  if (!ledger && !rawText.includes('{')) {
    const reason = 'Wave BJ fail-closed: judge reply was not VerdictLedger JSON';
    logSlotProgress(stageLabel, seatCfg.seat, 'step2', Date.now() - t0, false, 'non_json_refusal');
    logs.push({
      run_token: cp.run_token,
      seat: seatCfg.seat,
      seat_role: role === 'panel' || role === 'reserve' ? 'panel' : 'alternate',
      judge_model: seatCfg.api_model,
      kind: 'enforcer_check',
      rule: 'STEP2-VALIDATE',
      item: 'NON_JSON',
      cure_status: 'DISQUALIFIED',
      cure_reason: reason,
      ...wholeLogReply(rawText),
      at: nowIso,
    });
    return {
      mode: 'wave_bj',
      ok: false,
      reason,
      logs,
      outcome: {
        seat: seatCfg.seat,
        fam: seatCfg.fam,
        api_model: seatCfg.api_model,
        role,
        raw_text: rawText,
        verdict_tag: 'UNPARSED',
        framework_verdict: 'UNPARSED',
        defense_standing: 'UNPARSED',
        challenge_standing: 'UNPARSED',
        conceded_links: 0,
        challenger_conceded_links: 0,
        drv_items: [],
        drv_uncured: 1,
        cure_skipped_trial_only: false,
        cure_llm_called: false,
        fum_called: false,
        removed: true,
        parse_failed: true,
        removed_reason: reason,
        step2_pending_defects: null,
        conversation_messages: thread,
      },
    };
  }

  const hydrated = await hydrateWaveBjKjvMap(cp, [ledger], transports);
  const kjvCheckFn = buildWaveBjKjvCheckFn(cp, hydrated);
  const validation = ledger
    ? validateJudgeLedger(ledger, cp.rounds, kjvCheckFn, checklist, {
        checkStandsKjv: phase2Active,
        requireAllChecklistItems: true,
        kjvTextByRef: hydrated.kjvMap,
      })
    : {
        valid: false,
        defects: [{ item_id: 'LEDGER', code: 'MISSING_FOUR_PARTS' as const, reason: unreadableSheetReason(rawText, 'Malformed VerdictLedger JSON') }],
        engine_faults: [] as string[],
      };

  // Draft 11 B3 / Part Three #16: verify concede_answers against THE ACKNOWLEDGMENT when enabled.
  if (
    dashCfg.concedeByCountEnabled &&
    ledger &&
    (cp.bad_testimony_dashboard?.phase2_entered_conceded?.length || 0) > 0
  ) {
    const judgeAck =
      cp.bad_testimony_dashboard?.phase2_judge_acknowledgments?.[seatCfg.seat] ||
      ledger.dashboard_acknowledgment ||
      [];
    const concedeVal = concedeAnswersCheck(cp, 
      ledger.concede_answers,
      judgeAck,
      cp.bad_testimony_dashboard?.phase2_entered_conceded || [],
      cp.bad_testimony_dashboard?.phase2_ledger,
      cp.bad_testimony_dashboard,
      'judge',
      true,
    );
    const parted = answerBesideAnotherGrade(ledger.concede_answers, id => ledger.links.find(l => l.id.trim().toUpperCase() === id)?.status, cp.bad_testimony_dashboard?.phase2_entered_conceded || [])
      .map((d): ConcedeAnswerDefect => ({ ...d, code: 'ANSWER_BESIDE_ANOTHER_GRADE' }));
    const overrides = await checkOverrides({
      cp,
      dash: cp.bad_testimony_dashboard,
      answers: ledger.concede_answers,
      role: 'judge',
      model: seatCfg.api_model,
      stage: stageLabel,
      transports,
      costs,
      stepDeadlineMs,
    });
    if (overrides.answers.length > 0) ledger.concede_answers = overrides.answers;
    const concedeDefects = [...concedeVal.defects, ...parted, ...overrides.defects];
    if (concedeDefects.length > 0) {
      validation.valid = false;
      for (const cd of concedeDefects) {
        validation.defects.push({
          item_id: cd.link_id,
          code: cd.code === 'OVERRIDE_GROUND_NOT_SHOWN' ? cd.code : 'MISSING_FOUR_PARTS',
          phase2_part: 'B3',
          reason: cd.reason,
          send_line: formatPhase2ConcedeDefectLine(cd),
        });
      }
    }
  }

  // M-3 + Rev 2 #3 & #4: validate Call 2 `statement_answers` presence/layers AND compare the
  // sealed statement against Call 2 grades FIRST under A4 (so A4 runs before V1/V2 in P6),
  // using approved rule wording and internal `phase2_part` routing (ZERO bracket engine tags!).
  if (dashCfg.statementHeldAgainstGradesEnabled && isPhase2TwoCallActive(dashCfg) && ledger) {
    const sealedStmt =
      cp.bad_testimony_dashboard?.phase2_sealed_statements?.[seatCfg.seat] ||
      ledger.statement ||
      [];
    if (sealedStmt.length > 0) {
      const saList = ledger.statement_answers || [];
      for (const pt of sealedStmt) {
        const match = saList.find(sa => sa.side === pt.side && sa.point === pt.point);
        if (!match) {
          validation.valid = false;
          validation.defects.push({
            item_id: `${pt.side}_${pt.point}`,
            code: 'MISSING_FOUR_PARTS',
            phase2_part: 'S4',
            reason: `${pt.side} ${pt.point} (${pt.id || 'link'}): THE ANSWER TO MY OWN STATEMENT (statement_answers) One entry for each of your four points: \`side\`, \`point\`, \`id\`, \`grade\`, the grade you gave the link the point bears on, and \`layers\`.`,
          });
          continue;
        }
        const ly = match.layers;
        const lowerCount =
          (ly?.l1?.trim() ? 1 : 0) +
          (ly?.l2?.trim() && ly.l2.trim().toUpperCase() !== 'NOT LAID' ? 1 : 0) +
          (ly?.l3?.trim() ? 1 : 0);
        if (!match.id || !match.grade || !ly?.l1?.trim() || !ly?.l4?.trim() || lowerCount < 2 || layersLeftBlank(ly).length > 0 || ly.l4.trim().length > JUDGE_L4_MAX_CHARS) {
          validation.valid = false;
          validation.defects.push({
            item_id: `${pt.side}_${pt.point}`,
            code: 'MISSING_FOUR_PARTS',
            phase2_part: 'S4',
            reason: `${pt.side} ${pt.point} (${pt.id || 'link'}): THE ANSWER TO MY OWN STATEMENT requires the link number, the grade, and Layers 1 to 4 with at least two lower layers and Layer 4 at most ${JUDGE_L4_MAX_CHARS} characters.`,
          });
        }
      }
      // Rev 2 Item 3 (S5 & Part Three #19): check sealed statement vs Call 2 grades in Pass 1 A4 FIRST.
      const partings = findStatementVsGradePartings(
        sealedStmt,
        ledger,
        cp.rounds,
        dashCfg.concedeByCountEnabled ? cp.bad_testimony_dashboard?.phase2_entered_conceded || [] : [],
      );
      if (partings.length > 0) {
        validation.valid = false;
        for (const p of partings) {
          validation.defects.push(p);
        }
      }
    }
  }

  const keystoneDefects = keystoneStatementDefects(cp, ledger);
  if (keystoneDefects.length > 0) {
    validation.valid = false;
    validation.defects.push(...keystoneDefects);
  } else {
    logs.push(...keystoneStatementLogs(cp, ledger, seatCfg, role, nowIso));
  }

  const pass1StmtVal =
    (statementEnabled || dashCfg.statementHeldAgainstGradesEnabled) && validation.valid && ledger
      ? validateJudgeStatement(pass1Statement, cp.rounds, kjvCheckFn, {
          phase2S1Enabled: dashCfg.statementHeldAgainstGradesEnabled,
          checklist,
          listedPageItemsBySide: buildStatementPageMeta(cp.bad_testimony_dashboard),
          withdrawnOnlyLinesBySide: buildWithdrawnOnlyLinesBySide(cp),
        })
      : null;

  const allFaults = [
    ...hydrated.engineFaults,
    ...(validation.engine_faults || []),
    ...(pass1StmtVal?.engine_faults || []),
  ];
  for (const ef of allFaults) {
    logs.push({
      run_token: cp.run_token,
      seat: seatCfg.seat,
      seat_role: role === 'panel' || role === 'reserve' ? 'panel' : 'alternate',
      judge_model: seatCfg.api_model,
      kind: 'enforcer_check',
      rule: 'KJV-ENGINE-FAULT',
      item: 'ENGINE_FAULT',
      cure_status: 'RECORD-ONLY',
      cure_reason: ef,
      at: nowIso,
    });
  }

  if (validation.valid && ledger) {
    logSlotProgress(stageLabel, seatCfg.seat, 'step2', Date.now() - t0, true, 'pass');
    logs.push({
      run_token: cp.run_token,
      seat: seatCfg.seat,
      seat_role: role === 'panel' || role === 'reserve' ? 'panel' : 'alternate',
      judge_model: seatCfg.api_model,
      kind: 'enforcer_check',
      rule: 'STEP2-VALIDATE',
      item: 'PASS1',
      cure_status: 'PASS',
      cure_reason: `Pass 1 VerdictLedger validated cleanly (${ledger.links.length} links, ${ledger.answer_checks.length} checks, ${ledger.collisions.length} collisions)`,
      at: nowIso,
    });
    const stmtMeta = statementEnabled
      ? {
          judge_statement: pass1Statement ?? null,
          statement_defects: pass1StmtVal ? pass1StmtVal.defects : [],
        }
      : undefined;
    return {
      mode: 'wave_bj',
      ok: true,
      logs,
      outcome: { ...buildWaveBjSeatOutcome(cp, seatCfg, role, ledger, thread, finishReason, stmtMeta), ...asGiven },
    };
  }

  const defectSummary = validation.defects.map(d => `${d.item_id}[${d.code}]`).join(', ');
  logSlotProgress(stageLabel, seatCfg.seat, 'step2', Date.now() - t0, false, `retry_pending=${defectSummary.slice(0, 120)}`);
  logs.push({
    run_token: cp.run_token,
    seat: seatCfg.seat,
    seat_role: role === 'panel' || role === 'reserve' ? 'panel' : 'alternate',
    judge_model: seatCfg.api_model,
    kind: 'enforcer_check',
    rule: 'STEP2-VALIDATE',
    item: defectSummary.slice(0, 200),
    cure_status: 'RETRY_PENDING',
    cure_reason: `Pass 1 failed Step 2; queued for dedicated fresh-step retry: ${validation.defects.map(d => `${d.item_id}:${d.reason}`).join(' ; ')}`,
    ...wholeLogReply(rawText),
    at: nowIso,
  });

  // Checkpoint Pass-1 outcome cleanly for dedicated fresh-step Step-2 retry (ZERO stacked LLM calls!)
  return {
    mode: 'wave_bj',
    ok: true,
    logs,
    outcome: {
      seat: seatCfg.seat,
      fam: seatCfg.fam,
      api_model: seatCfg.api_model,
      role,
      raw_text: rawText,
      verdict_tag: 'PENDING_STEP2',
      framework_verdict: 'PENDING_STEP2',
      defense_standing: 'PENDING_STEP2',
      challenge_standing: 'PENDING_STEP2',
      conceded_links: 0,
      challenger_conceded_links: 0,
      finish_reason: finishReason || null,
      drv_items: [],
      drv_uncured: validation.defects.length,
      cure_skipped_trial_only: false,
      cure_llm_called: false,
      fum_called: false,
      removed: false,
      verdict_ledger: ledger,
      derived_outcome: null,
      step2_pending_defects: validation.defects,
      conversation_messages: thread,
      ...asGiven,
      ...(pass1Statement !== null ? { judge_statement: pass1Statement } : {}),
    },
  };
}

/** The check of the answers to a concede; a class rule that it sends back prints the approved acts of this debate. */
function concedeAnswersCheck(cp: DebateCheckpoint, ...given: Parameters<typeof validateConcedeAnswersVsAcknowledgment>): ReturnType<typeof validateConcedeAnswersVsAcknowledgment> {
  const chk = validateConcedeAnswersVsAcknowledgment(...given);
  return { ...chk, defects: chk.defects.map(d => (d.class_rules ? { ...d, class_rules: withDeclaredActs(d.class_rules, approvedActsOf(cp)) } : d)) };
}

/** The rule that an OVERRIDE of a count copies from, for the judges' second call. */
function classRulesFor(cp: DebateCheckpoint): { classRules?: string } {
  if (!overrideTwoApproversEnabled()) return {};
  const d = cp.bad_testimony_dashboard;
  const classRules = classRulesOfCounts(d?.phase2_entered_conceded, d?.phase2_ledger);
  return classRules ? { classRules: withDeclaredActs(classRules, approvedActsOf(cp)) } : {};
}
/** The keystone statement for the judges' sheet; nothing while its switch is off. */
function keystoneBlockOf(cp: DebateCheckpoint): { keystoneBlock?: string } {
  if (!keystoneStatementEnabled()) return {};
  const lines = keystoneLines(cp.rounds, cp.canonical_checklist || extractCanonicalChecklist(cp.rounds));
  return lines.length > 0 ? { keystoneBlock: formatKeystoneLines(lines) } : {};
}

function rowsLaidOf(cp: DebateCheckpoint): { rowsLaid?: string } {
  if (!weighFirstRowsEnabled()) return {};
  const rowsLaid = rowsLaidBlock(cp.rounds, cp.canonical_checklist || extractCanonicalChecklist(cp.rounds), buildAuditOptsForCheckpoint(cp).kjvMap);
  return rowsLaid ? { rowsLaid } : {};
}

/** The faults of the keystone statement, for the one return. They never take a judge's vote. */
function keystoneStatementDefects(cp: DebateCheckpoint, ledger: VerdictLedger | null): LedgerDefect[] {
  if (!keystoneStatementEnabled() || !ledger) return [];
  const lines = keystoneLines(cp.rounds, cp.canonical_checklist || extractCanonicalChecklist(cp.rounds));
  return keystoneFaults(ledger.links, lines, cp.rounds).map(f => ({
    item_id: f.id,
    code: 'MISSING_FOUR_PARTS' as const,
    phase2_part: 'KEYSTONE_STATEMENT' as const,
    reason: `keystone_lines, ${f.line}: ${f.reason}`,
  }));
}

/** One log line for each keystone: what is still missing, and each NO GRANT, NO FOOTING and NONE the judge wrote. */
function keystoneStatementLogs(
  cp: DebateCheckpoint,
  ledger: VerdictLedger | null,
  seatCfg: ModelSeatConfig,
  role: JudgeSeatOutcome['role'],
  at: string,
): EnforcerLogEntry[] {
  if (!keystoneStatementEnabled() || !ledger) return [];
  const faults = keystoneStatementDefects(cp, ledger);
  return ledger.links.filter(l => l.is_keystone).map(l => {
    const open = faults.filter(f => f.item_id === l.id).map(f => f.reason);
    const said = (l.keystone_lines || []).map(e => {
      const word = /^NO GRANT\b/i.test(e.line) || /^["'\s]*NONE\b/i.test(e.words) ? 'NONE' : e.footing ? 'SHOWN' : 'NO FOOTING';
      return /^NO GRANT\b/i.test(e.line) ? 'NO GRANT' : `${e.line}: ${word}`;
    });
    return {
      run_token: cp.run_token,
      seat: seatCfg.seat,
      seat_role: role === 'panel' || role === 'reserve' ? 'panel' : 'alternate',
      judge_model: seatCfg.api_model,
      kind: 'enforcer_check',
      rule: 'E-KEYSTONE-STATEMENT',
      item: l.id,
      cure_status: open.length > 0 ? 'NOT_WHOLE' : 'WHOLE',
      cure_reason: `${l.status} | ${said.join(' ; ') || 'no list given'}${open.length > 0 ? ` | ${open.join(' ; ')}` : ''}`,
      at,
    };
  });
}

/** Sheet in parts: own switch, and only with the unfinished sheet switch ON and in two-call mode. */
function newSheetParts(
  cp: DebateCheckpoint,
  model: string,
  base: SheetPartsState['base'] = null,
): SheetPartsState | null {
  const dashCfg = resolveBadTestimonyDashboardConfig(cp.request?.bad_testimony_dashboard);
  if (!judgeSheetInPartsEnabled() || !sheetInPartsForModel(model)) return null;
  if (!unfinishedSheetNotCountedEnabled() || !isPhase2TwoCallActive(dashCfg)) return null;
  const checklist = cp.canonical_checklist || extractCanonicalChecklist(cp.rounds);
  return startSheetParts(checklist, judgesWeighFirstOverrideEnabled(), base);
}

/**
 * Sheet in parts: ONE call for one judge. It gives back the state for the next step, or the outcome once every part
 * is whole (joined and checked once, as one reply is) or once a part stays unfinished after its one further ask, or
 * the reason of a failed judge after two calls without a reply.
 */
async function runSheetPartsStep(
  cp: DebateCheckpoint,
  j: JudgeSeatOutcome,
  seatCfg: ModelSeatConfig,
  transports: OrchestratorTransports,
  state: SheetPartsState,
  opts: { stage: string; convKey: string; call2Prompt: string; stepDeadlineMs: number },
): Promise<{
  state: SheetPartsState;
  outcome: JudgeSeatOutcome | null;
  failed: string | null;
  costs: CallCostEntry[];
  logs: EnforcerLogEntry[];
}> {
  const dashCfg = resolveBadTestimonyDashboardConfig(cp.request?.bad_testimony_dashboard);
  const phase2Active = isPhase2JudgesActive(dashCfg);
  const n5Active = dashCfg.violationStatementsEnabled && dashCfg.statementHeldAgainstGradesEnabled;
  const checklist = cp.canonical_checklist || extractCanonicalChecklist(cp.rounds);
  const costs: CallCostEntry[] = [];
  const logs: EnforcerLogEntry[] = [];
  const part = state.parts[state.index];
  const label = `PART ${state.index + 1} OF ${state.parts.length}`;
  const lastPart = state.index === state.parts.length - 1;

  // Weigh first ON: a ruling and its grade that differ are sent back before a later part leans on them.
  const rulingDefects = async (st: SheetPartsState): Promise<LedgerDefect[]> => {
    const ledger = parseJudgeLedgerJson(joinSheetParts(st, checklist), checklist, { noDefaultGradeOnInvalid: true });
    if (!ledger) return [];
    const hydrated = await hydrateWaveBjKjvMap(cp, [ledger], transports);
    const inPart = new Set(part.items.map(i => i.id));
    return ledger.collisions
      .filter(c => inPart.has(c.id.trim().toUpperCase()))
      .flatMap(c => validateWeighFirstCollision(c, cp.rounds, checklist, hydrated.kjvMap));
  };

  const defects = state.ask === 'RULINGS' ? await rulingDefects(state) : [];
  const asked =
    state.ask === 'PART'
      ? part.items
      : state.ask === 'SHORT'
        ? ungradedOfPart(state)
        : part.items.filter(i => state.rulings_asked_ids.includes(i.id));
  const words =
    state.ask === 'PART'
      ? buildSheetPartUserPrompt(state, checklist)
      : state.ask === 'SHORT'
        ? buildUnfinishedSheetUserPrompt(asked, phase2Active, n5Active, lastPart)
        : buildVerdictLedgerRetryUserPrompt(defects, phase2Active, { n5Active, onlyItemsAtFault: true, resultStatement: lastPart });
  const prompt = state.index === 0 && state.ask === 'PART' ? `${opts.call2Prompt}\n\n${words}` : words;
  const base = state.base ?? j.conversation_messages ?? [];
  const msgs = [...base, ...state.tail, { role: 'user', content: prompt }];
  const callStage =
    `${opts.stage}_PART${state.index + 1}` +
    (state.ask === 'PART' ? '' : `_${state.ask}`) +
    (state.call_failed ? '_RETRY' : '');

  let rawReply = '';
  let callError: string | null = null;
  const t0 = Date.now();
  try {
    const res = await transports.llm.call({
      stage: callStage,
      seat: seatCfg.seat,
      fam: seatCfg.fam,
      model: seatCfg.api_model,
      max_tokens: seatMaxTokens(seatCfg),
      timeout_ms: PANEL_PRIMARY_CALL_TIMEOUT_MS,
      stepDeadlineMs: opts.stepDeadlineMs,
      cache_key: opts.convKey,
      conv_id: opts.convKey,
      messages: msgs,
    });
    costs.push(toCallCostEntry(callStage, seatCfg.seat, seatCfg.api_model, res));
    rawReply = String(res.text || '');
    if (!rawReply.trim()) callError = 'empty reply';
  } catch (err) {
    callError = err instanceof Error ? err.message : String(err);
    costs.push(toFailedCallCostEntry(callStage, seatCfg.seat, seatCfg.api_model, Date.now() - t0, callError));
  }

  const pushLog = (cure_status: string, cure_reason: string): void => {
    logs.push({
      run_token: cp.run_token,
      seat: seatCfg.seat,
      seat_role: j.role === 'panel' || j.role === 'reserve' ? 'panel' : 'alternate',
      judge_model: seatCfg.api_model,
      kind: 'sendback',
      rule: 'SHEET-IN-PARTS',
      item: `${label}${state.ask === 'PART' ? '' : ` ${state.ask}`}: ${asked.map(a => a.id).join(',')}`.slice(0, 200),
      cure_status,
      cure_reason,
      ...cutEnforcerLogPrompt(words),
      ...(callError ? { reply_error: callError } : wholeLogReply(rawReply)),
      at: new Date().toISOString(),
    });
  };
  const goOn = (st: SheetPartsState) => ({ state: st, outcome: null, failed: null, costs, logs });

  let next: SheetPartsState;
  if (callError !== null) {
    if (state.ask !== 'RULINGS') {
      if (!state.call_failed) {
        pushLog('NO_REPLY_ASK_AGAIN', `The call gave no reply and is made once more in a further step: ${callError}`);
        return goOn({ ...state, call_failed: true });
      }
      const failed = `NOT COMPLETE: ${label} of the sheet failed twice (${callError.slice(0, 180)})`;
      pushLog('NOT_COMPLETE', failed);
      return { ...goOn(state), failed };
    }
    // As with the live send-back for these faults: without a reply the grades stand as cast.
    next = { ...state };
  } else {
    next = takeSheetPartReply(state, rawReply, asked, checklist, cp.rounds);
    next.tail = [...state.tail, { role: 'user', content: prompt }, { role: 'assistant', content: rawReply }];
  }

  const missing = ungradedOfPart(next);
  pushLog(
    missing.length === 0 ? 'FILLED' : state.ask === 'PART' ? 'ASK_AGAIN' : 'NOT_COUNTED_UNFINISHED_SHEET',
    `asked=${asked.length}, still_missing=${missing.map(m => m.id).join(',') || 'none'}` +
      (next.notes.length > state.notes.length ? ` | ${next.notes.slice(state.notes.length).join(' | ')}` : ''),
  );
  const thread = [...base, ...next.tail];
  const sealedStmt = cp.bad_testimony_dashboard?.phase2_sealed_statements?.[j.seat] ?? j.judge_statement ?? null;
  const joined = joinSheetParts(next, checklist);
  const withChanges = (ledger: VerdictLedger): VerdictLedger =>
    next.changes.length > 0 ? { ...ledger, sheet_part_changes: next.changes } : ledger;

  if (missing.length > 0) {
    if (state.ask === 'PART') return goOn({ ...next, ask: 'SHORT' });
    // Asked once more and still unfinished: no further part is asked; the sheet is printed and not counted.
    const ledger = parseJudgeLedgerJson(joined, checklist, { noDefaultGradeOnInvalid: true })!;
    const stillIds = missing.map(m => m.id);
    return {
      ...goOn(next),
      outcome: {
        ...buildWaveBjSeatOutcome(cp, seatCfg, j.role, withChanges(ledger), thread, 'stop', { judge_statement: sealedStmt }),
        sheet_given_in_parts: true,
        unfinished_sheet: {
          status: 'ASKED_IN_PARTS',
          asked_ids: asked.map(a => a.id),
          filled_ids: asked.map(a => a.id).filter(id => !stillIds.includes(id)),
          still_missing_ids: stillIds,
          reply_note: next.notes.length > 0 ? next.notes.join(' | ') : null,
          raw_reply: rawReply,
        },
      },
    };
  }

  if (part.kind === 'collisions' && next.collisions_first && state.ask !== 'RULINGS') {
    const differ = await rulingDefects(next);
    if (differ.length > 0) {
      const ids = [...new Set(differ.map(d => String(d.item_id).trim().toUpperCase()))];
      return goOn({ ...next, ask: 'RULINGS', rulings_asked_ids: ids });
    }
  }
  if (next.index + 1 < next.parts.length) {
    // The ids already sent back stay on the state, so that no ruling is sent back twice.
    return goOn({ ...next, index: next.index + 1, ask: 'PART' });
  }

  const evaluated = await parseAndValidateWaveBjPass1(cp, seatCfg, j.role, joined, thread, transports, opts.stage, 'stop', costs, opts.stepDeadlineMs);
  if (evaluated.mode !== 'wave_bj') return { ...goOn(next), failed: 'the joined sheet could not be read' };
  logs.push(...evaluated.logs);
  if (!evaluated.ok) return { ...goOn(next), failed: evaluated.reason };
  let outcome: JudgeSeatOutcome = { ...evaluated.outcome, conversation_messages: thread, sheet_given_in_parts: true };
  if (outcome.verdict_ledger) {
    const ledger = withChanges(outcome.verdict_ledger);
    const pending = outcome.step2_pending_defects || [];
    const isAsked = (d: LedgerDefect) =>
      isWeighFirstFormDefect(d) &&
      d.code !== 'OVERRIDE_GROUND_NOT_SHOWN' &&
      next.rulings_asked_ids.includes(String(d.item_id).trim().toUpperCase());
    const alreadyAsked = pending.filter(isAsked);
    if (alreadyAsked.length > 0) stampUnresolvedWeighFirstLacks(ledger, alreadyAsked);
    // A grade and a ruling at one verse that differ stand in two parts: the fault names both, and either may be corrected.
    const nameBoth = (d: LedgerDefect): LedgerDefect => {
      const ac = d.code === 'WEIGH_FIRST_RULING_GRADE_DIFFER' ? ledger.answer_checks.find(a => a.id === d.item_id) : null;
      const cols = ac
        ? collisionsAtVerse(ac.verse, ledger.collisions, checklist).filter(c => (c.meanings || []).some(m => m.side === ac.side))
        : [];
      return cols.length > 0 ? { ...d, reason: `${d.reason}; ${cols.map(c => `Collision ${c.id} (${c.verse})`).join('; ')}` } : d;
    };
    const left = pending.filter(d => !isAsked(d)).map(nameBoth);
    outcome =
      left.length > 0
        ? { ...outcome, verdict_ledger: ledger, step2_pending_defects: left, drv_uncured: left.length }
        : {
            ...outcome,
            ...buildWaveBjSeatOutcome(cp, seatCfg, j.role, ledger, thread, 'stop', {
              judge_statement: outcome.judge_statement ?? sealedStmt,
              statement_defects: outcome.statement_defects,
            }),
          };
  }
  return { ...goOn(next), outcome };
}

/** The fields that Call 1 left on the seat, carried onto the outcome of its sheet as the one-reply path carries them. */
function carryCall1Fields(
  j: JudgeSeatOutcome,
  outcome: JudgeSeatOutcome,
  sealedStmt: JudgeStatementEntry[],
): JudgeSeatOutcome {
  return {
    ...outcome,
    judge_statement: sealedStmt.length > 0 ? sealedStmt : outcome.judge_statement,
    phase2_call1_ack: j.phase2_call1_ack,
    phase2_call1_ack_missing: j.phase2_call1_ack_missing,
    ...(j.phase2_call1_ack_defects !== undefined ? { phase2_call1_ack_defects: j.phase2_call1_ack_defects } : {}),
    phase2_call1_sendback_pass: j.phase2_call1_sendback_pass,
    ...(j.phase2_violations ? { phase2_violations: j.phase2_violations } : {}),
    ...(outcome.verdict_ledger
      ? {
          verdict_ledger: {
            ...outcome.verdict_ledger,
            ...(j.phase2_call1_ack && j.phase2_call1_ack.length > 0 ? { dashboard_acknowledgment: j.phase2_call1_ack } : {}),
            ...(sealedStmt.length > 0 ? { statement: sealedStmt } : {}),
          },
        }
      : {}),
  };
}

/** The replies of a judge that lost its seat, whole and as given, kept with the debate (Wall 18698 B 3, 18700 A). */
function withRemovedReplies(cp: DebateCheckpoint, stage: string, removed: Array<JudgeSeatOutcome | null>): Pick<DebateCheckpoint, 'removed_judge_replies'> {
  const more = removed
    .filter((j): j is JudgeSeatOutcome => Boolean(j?.removed && (j.raw_text || j.step2_retry_raw_text)))
    .map(j => ({
      seat: j.seat,
      model: j.api_model,
      stage,
      reason: j.removed_reason || '',
      first_reply: j.raw_reply_as_given || j.raw_text || '',
      last_reply: j.retry_reply_as_given || j.step2_retry_raw_text || null,
      at: new Date().toISOString(),
    }));
  return more.length > 0 ? { removed_judge_replies: [...(cp.removed_judge_replies || []), ...more] } : {};
}

/**
 * Wave BJ Hotfix 1 (`v0.73.1`): executes 1 bounded Step-2 retry in its OWN fresh `720s` step
 * for any seat with `step2_pending_defects`, preserving `step2_retry_raw_text`, `call_costs`, and `enforcer_log`.
 */
export async function runWaveBjStep2RetryInFreshStep(
  cp: DebateCheckpoint,
  outcomes: JudgeSeatOutcome[],
  transports: OrchestratorTransports,
  stageLabel: string,
  sharedStepDeadlineMs?: number,
): Promise<{
  updatedOutcomes: JudgeSeatOutcome[];
  costs: CallCostEntry[];
  logs: EnforcerLogEntry[];
  ranRetryCount: number;
  disqualifiedSlots: Array<{ slot_idx: number; seat: string; reason: string }>;
}> {
  const checklist = cp.canonical_checklist || extractCanonicalChecklist(cp.rounds);
  const stepDeadlineMs = sharedStepDeadlineMs ?? Date.now() + PANEL_RESERVE_SUB_STEP_BUDGET_MS;
  const costs: CallCostEntry[] = [];
  const logs: EnforcerLogEntry[] = [];
  const disqualifiedSlots: Array<{ slot_idx: number; seat: string; reason: string }> = [];
  const unfinishedSheetOn = unfinishedSheetNotCountedEnabled();
  let ranRetryCount = 0;

  const updatedOutcomes = await Promise.all(
    outcomes.map(async (j, idx) => {
      if (j.removed || !Array.isArray(j.step2_pending_defects) || j.step2_pending_defects.length === 0) {
        return j;
      }
      ranRetryCount++;
      const seatCfg = findSeatConfig(cp, j.seat) || {
        seat: j.seat,
        fam: j.fam,
        api_model: j.api_model,
      };
      const dashCfg = resolveBadTestimonyDashboardConfig(cp.request?.bad_testimony_dashboard);
      const phase2Active = isPhase2JudgesActive(dashCfg);
      const baseThread = Array.isArray(j.conversation_messages) ? [...j.conversation_messages] : [];
      const n5Active = dashCfg.violationStatementsEnabled && dashCfg.statementHeldAgainstGradesEnabled;
      const isB3Defect = (d: LedgerDefect): boolean =>
        d.phase2_part === 'B3' || d.reason.startsWith('[CONCEDE_ANSWER:');
      const isS4Defect = (d: LedgerDefect): boolean =>
        d.phase2_part === 'S4' || d.reason.startsWith('[STATEMENT_ANSWER:');
      const hasConcedeDefects = j.step2_pending_defects.some(isB3Defect);
      const hasStatementDefects = j.step2_pending_defects.some(isS4Defect);
      const onlyPhase2AnswerDefects =
        isPhase2TwoCallActive(dashCfg) &&
        j.step2_pending_defects.length > 0 &&
        j.step2_pending_defects.every(d => isB3Defect(d) || isS4Defect(d));
      const besideKeystoneStatement = j.step2_pending_defects.filter(d => d.phase2_part !== 'KEYSTONE_STATEMENT');
      const onlyKeystoneStatement = besideKeystoneStatement.length === 0;
      // A return on a press alone asks for that press alone.
      const besideUndecidedReturn = j.step2_pending_defects.filter(d => !isUndecidedPressesReturnDefect(d) && !isRowsNotWeighedDefect(d));
      const onlyUndecidedReturn = besideUndecidedReturn.length === 0;
      const retryPrompt = onlyPhase2AnswerDefects
        ? buildPhase2Call2SendBackPrompt(
            j.step2_pending_defects.map(d => d.send_line || d.reason.replace(/^\[[^\]]+\]\s*/, '').trim()),
            n5Active,
            dashCfg,
          )
        : buildVerdictLedgerRetryUserPrompt(j.step2_pending_defects, phase2Active, {
            includeConcedeAnswers: hasConcedeDefects || (!j.sheet_given_in_parts && !onlyUndecidedReturn && dashCfg.concedeByCountEnabled),
            includeStatementAnswers:
              hasStatementDefects || (!j.sheet_given_in_parts && !onlyUndecidedReturn && dashCfg.statementHeldAgainstGradesEnabled),
            n5Active,
            ...(j.sheet_given_in_parts || onlyKeystoneStatement || onlyUndecidedReturn ? { onlyItemsAtFault: true } : {}),
            ...(onlyUndecidedReturn ? { resultStatement: false } : {}),
          });
      const retryMsgs = [...baseThread, { role: 'user', content: retryPrompt }];
      const overridesBack = overridesSentBack(j.step2_pending_defects);
      const rT0 = Date.now();
      let retryRaw = '';
      let retryFinishReason: string | null = null;
      let retryTruncatedReason: string | null = null;
      let retryCallFailed = false;
      let retryAsGivenKept: { raw_reply_as_given?: string; retry_reply_as_given?: string } = j.raw_reply_as_given ? { raw_reply_as_given: j.raw_reply_as_given } : {};
      let ledger: VerdictLedger | null = null;
      let defects: LedgerDefect[] = [];
      let engineFaults: string[] = [];

      try {
        const step2ConvKey = `${cp.run_token}:${j.second_judging_used ? 'judge2' : 'judge'}:${seatCfg.seat}`;
        const retryRes = await callSendBack(transports.llm, {
          stage: `${stageLabel}_STEP2_RETRY`,
          seat: seatCfg.seat,
          fam: seatCfg.fam,
          model: seatCfg.api_model,
          max_tokens: seatMaxTokens(seatCfg),
          timeout_ms: PANEL_CALL_TIMEOUT_MS,
          stepDeadlineMs,
          cache_key: step2ConvKey,
          conv_id: step2ConvKey,
          messages: retryMsgs,
        }, costs, overridesBack, text => parseConcedeAnswersArray(extractDashboardJsonObject(text)?.concede_answers) || []);
        costs.push(toCallCostEntry(`${stageLabel}_STEP2_RETRY`, seatCfg.seat, seatCfg.api_model, retryRes));
        retryRaw = retryRes.text;
        retryFinishReason = retryRes.finish_reason ?? null;
        if (isTruncatedFinishReason(retryFinishReason)) {
          const frNorm = String(retryFinishReason || '').trim();
          retryTruncatedReason = `Truncated judge reply on Step 2 retry (finish_reason=${frNorm})`;
          ledger = null;
          defects = [{ item_id: 'LEDGER', code: 'MISSING_FOUR_PARTS', reason: retryTruncatedReason }];
        } else {
        const retryAsGiven = retryRaw;
        const mend = readWholeSheet(retryRaw, checklist, {
          noDefaultGradeOnInvalid: dashCfg.violationStatementsEnabled || unfinishedSheetOn,
        });
        let parsedRetry = mend.ledger;
        if (mend.marks.length > 0) {
          retryRaw = mend.text;
          retryAsGivenKept = { ...retryAsGivenKept, retry_reply_as_given: retryAsGiven };
          logs.push(mendedLog(cp, seatCfg, j.role, mend.marks, retryAsGiven, new Date().toISOString()));
        }
        // B-6c & B-7a (Draft 11 V3 / Part Three #21): ALWAYS merge partial/full retry replies onto the
        // judge's prior readable ledger per-item so (a) partial Call-2 A4 replies NEVER wipe answer_checks,
        // collisions, or untouched links, and (b) any UNREADABLE/omitted item leaves the judge's earlier
        // valid grade intact!
        if (j.verdict_ledger) {
          const partialObj = extractDashboardJsonObject(retryRaw);
          if (partialObj && !parsedRetry) {
            const hasPartialLedgerArr =
              Array.isArray(partialObj.links) ||
              Array.isArray(partialObj.answer_checks) ||
              Array.isArray(partialObj.collisions);
            const partialConcede = Array.isArray(partialObj.concede_answers)
              ? parseConcedeAnswersArray(partialObj.concede_answers)
              : undefined;
            const partialStmtAns = Array.isArray(partialObj.statement_answers)
              ? parseStatementAnswersArray(partialObj.statement_answers)
              : undefined;
            if (hasPartialLedgerArr || partialConcede || partialStmtAns) {
              const parsedPartialBase = hasPartialLedgerArr
                ? parseJudgeLedgerJson(
                    JSON.stringify({
                      links: Array.isArray(partialObj.links) ? partialObj.links : [],
                      answer_checks: Array.isArray(partialObj.answer_checks) ? partialObj.answer_checks : [],
                      collisions: Array.isArray(partialObj.collisions) ? partialObj.collisions : [],
                    }),
                    checklist,
                    { noDefaultGradeOnInvalid: dashCfg.violationStatementsEnabled || unfinishedSheetOn },
                  )
                : null;
              parsedRetry = {
                links: parsedPartialBase?.links || [],
                answer_checks: parsedPartialBase?.answer_checks || [],
                collisions: parsedPartialBase?.collisions || [],
                ...(parsedPartialBase?.parse_defects ? { parse_defects: parsedPartialBase.parse_defects } : {}),
                ...(partialConcede ? { concede_answers: partialConcede } : {}),
                ...(partialStmtAns ? { statement_answers: partialStmtAns } : {}),
                ...(resultStatementOf(partialObj) ? { result_statement: resultStatementOf(partialObj) } : {}),
              };
            }
          }
          if (parsedRetry && (j.sheet_given_in_parts || onlyUndecidedReturn)) {
            // Only the items at fault were asked for: an item that no fault names keeps its grade.
            const named = new Set(
              j.step2_pending_defects!
                .flatMap(d => `${d.item_id} ${d.reason} ${d.send_line || ''}`.toUpperCase().match(/\b(?:[DC](?:\d+|K)|[VP]\d+)\b/g) || []),
            );
            const isNamed = (x: { id: string }) => named.has(x.id.trim().toUpperCase());
            parsedRetry = {
              ...parsedRetry,
              links: parsedRetry.links.filter(isNamed),
              answer_checks: parsedRetry.answer_checks.filter(isNamed),
              collisions: parsedRetry.collisions.filter(isNamed),
            };
          }
          if (parsedRetry) {
            if (unfinishedSheetOn) parsedRetry = dropConflictingDuplicateGrades(parsedRetry);
            parsedRetry = mergeLedgerPreservingEarlierValidGrades(j.verdict_ledger, parsedRetry);
          }
        }
        ledger = parsedRetry;
        const hydrated = await hydrateWaveBjKjvMap(cp, [ledger], transports);
        const kjvCheckFn = buildWaveBjKjvCheckFn(cp, hydrated);
        const val = ledger
          ? validateJudgeLedger(ledger, cp.rounds, kjvCheckFn, checklist, {
              checkStandsKjv: phase2Active,
              requireAllChecklistItems: true,
              kjvTextByRef: hydrated.kjvMap,
            })
          : {
              valid: false,
              defects: [{ item_id: 'LEDGER', code: 'MISSING_FOUR_PARTS' as const, reason: unreadableSheetReason(retryRaw, 'Malformed VerdictLedger JSON on Step 2 retry') }],
              engine_faults: [] as string[],
            };
        defects = [...val.defects];
        if (
          dashCfg.concedeByCountEnabled &&
          ledger &&
          (cp.bad_testimony_dashboard?.phase2_entered_conceded?.length || 0) > 0
        ) {
          const judgeAck =
            cp.bad_testimony_dashboard?.phase2_judge_acknowledgments?.[seatCfg.seat] ||
            ledger.dashboard_acknowledgment ||
            [];
          const concedeVal = concedeAnswersCheck(cp, 
            ledger.concede_answers,
            judgeAck,
            cp.bad_testimony_dashboard?.phase2_entered_conceded || [],
            cp.bad_testimony_dashboard?.phase2_ledger,
            cp.bad_testimony_dashboard,
            'judge',
          );
          const overrides = await checkOverrides({
            cp,
            dash: cp.bad_testimony_dashboard,
            answers: overridesUnanswered(ledger.concede_answers, overridesBack, 'the reply gives no answer for this link'),
            before: j.verdict_ledger?.concede_answers,
            role: 'judge',
            model: seatCfg.api_model,
            stage: `${stageLabel}_STEP2_RETRY`,
            transports,
            costs,
            stepDeadlineMs,
          });
          if (overrides.answers.length > 0) ledger.concede_answers = overrides.answers;
          for (const cd of [...concedeVal.defects, ...overrides.defects]) {
            defects.push({
              item_id: cd.link_id,
              code: cd.code === 'OVERRIDE_GROUND_NOT_SHOWN' ? cd.code : 'MISSING_FOUR_PARTS',
              phase2_part: 'B3',
              reason: cd.reason,
              send_line: formatPhase2ConcedeDefectLine(cd),
            });
          }
        }
        // DEFECT-SLICE-B-1a (M-3): validate Call 2 `statement_answers` presence & layers on Step-2 retry too.
        if (dashCfg.statementHeldAgainstGradesEnabled && isPhase2TwoCallActive(dashCfg) && ledger) {
          const sealedStmt =
            cp.bad_testimony_dashboard?.phase2_sealed_statements?.[seatCfg.seat] ||
            j.judge_statement ||
            ledger.statement ||
            [];
          if (sealedStmt.length > 0) {
            const saList = ledger.statement_answers || [];
            for (const pt of sealedStmt) {
              const match = saList.find(sa => sa.side === pt.side && sa.point === pt.point);
              if (!match) {
                defects.push({
                  item_id: `${pt.side}_${pt.point}`,
                  code: 'MISSING_FOUR_PARTS',
                  phase2_part: 'S4',
                  reason: `${pt.side} ${pt.point} (${pt.id || 'link'}): THE ANSWER TO MY OWN STATEMENT (statement_answers) One entry for each of your four points: \`side\`, \`point\`, \`id\`, \`grade\`, the grade you gave the link the point bears on, and \`layers\`.`,
                });
                continue;
              }
              const ly = match.layers;
              const lowerCount =
                (ly?.l1?.trim() ? 1 : 0) +
                (ly?.l2?.trim() && ly.l2.trim().toUpperCase() !== 'NOT LAID' ? 1 : 0) +
                (ly?.l3?.trim() ? 1 : 0);
              if (!match.id || !match.grade || !ly?.l1?.trim() || !ly?.l4?.trim() || lowerCount < 2 || layersLeftBlank(ly).length > 0 || ly.l4.trim().length > JUDGE_L4_MAX_CHARS) {
                defects.push({
                  item_id: `${pt.side}_${pt.point}`,
                  code: 'MISSING_FOUR_PARTS',
                  phase2_part: 'S4',
                  reason: `${pt.side} ${pt.point} (${pt.id || 'link'}): THE ANSWER TO MY OWN STATEMENT requires the link number, the grade, and Layers 1 to 4 with at least two lower layers and Layer 4 at most ${JUDGE_L4_MAX_CHARS} characters.`,
                });
              }
            }
          }
        }
        engineFaults = [...hydrated.engineFaults, ...(val.engine_faults || [])];
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        costs.push(toFailedCallCostEntry(`${stageLabel}_STEP2_RETRY`, seatCfg.seat, seatCfg.api_model, Date.now() - rT0, msg));
        retryCallFailed = true;
        defects = [{ item_id: 'LEDGER', code: 'MISSING_FOUR_PARTS', reason: `Step 2 retry transport error: ${msg}` }];
      }

      const nowIso = new Date().toISOString();
      for (const ef of engineFaults) {
        logs.push({
          run_token: cp.run_token,
          seat: seatCfg.seat,
          seat_role: j.role === 'panel' || j.role === 'reserve' ? 'panel' : 'alternate',
          judge_model: seatCfg.api_model,
          kind: 'enforcer_check',
          rule: 'KJV-ENGINE-FAULT',
          item: 'ENGINE_FAULT',
          cure_status: 'RECORD-ONLY',
          cure_reason: ef,
          at: nowIso,
        });
      }

      const finalThread = retryRaw ? [...retryMsgs, { role: 'assistant', content: retryRaw }] : retryMsgs;
      const preservePhase2OutcomeFields = (built: JudgeSeatOutcome): JudgeSeatOutcome => {
        const preservedAck =
          j.phase2_call1_ack ??
          cp.bad_testimony_dashboard?.phase2_judge_acknowledgments?.[seatCfg.seat] ??
          built.verdict_ledger?.dashboard_acknowledgment;
        const out: JudgeSeatOutcome = {
          ...built,
          ...(preservedAck !== undefined ? { phase2_call1_ack: preservedAck } : {}),
          ...(j.phase2_call1_ack_missing !== undefined
            ? { phase2_call1_ack_missing: j.phase2_call1_ack_missing }
            : {}),
          ...(j.phase2_call1_ack_defects !== undefined
            ? { phase2_call1_ack_defects: j.phase2_call1_ack_defects }
            : {}),
          ...(j.phase2_call1_sendback_pass !== undefined
            ? { phase2_call1_sendback_pass: j.phase2_call1_sendback_pass }
            : {}),
          ...(j.phase2_violations !== undefined ? { phase2_violations: j.phase2_violations } : {}),
        };
        if (out.verdict_ledger && preservedAck && preservedAck.length > 0 && !out.verdict_ledger.dashboard_acknowledgment) {
          out.verdict_ledger = { ...out.verdict_ledger, dashboard_acknowledgment: preservedAck };
        }
        return out;
      };
      // The keystone statement is asked for once more and never takes a vote: a return that spoils the sheet is not taken.
      if (onlyKeystoneStatement && j.verdict_ledger && (!ledger || defects.length > 0)) {
        ledger = j.verdict_ledger;
        defects = [];
      } else if (
        besideKeystoneStatement.length < j.step2_pending_defects.length &&
        besideKeystoneStatement.every(isWeighFirstFormDefect) &&
        defects.some(d => !isWeighFirstFormDefect(d))
      ) {
        ledger = null;
      }
      if (besideKeystoneStatement.length < j.step2_pending_defects.length) {
        logs.push(...keystoneStatementLogs(cp, ledger || j.verdict_ledger || null, seatCfg, j.role, nowIso));
      }
      const nonWeighFirstDefects = defects.filter(d => !isWeighFirstFormDefect(d) && !isUndecidedPressesReturnDefect(d));
      const weighFirstDefects = defects.filter(d => isWeighFirstFormDefect(d));
      const undecidedReturnDefects = defects.filter(d => isUndecidedPressesReturnDefect(d));
      if (ledger && nonWeighFirstDefects.length === 0) {
        if (weighFirstDefects.length > 0) {
          stampUnresolvedWeighFirstLacks(ledger, weighFirstDefects);
          logs.push({
            run_token: cp.run_token,
            seat: seatCfg.seat,
            seat_role: j.role === 'panel' || j.role === 'reserve' ? 'panel' : 'alternate',
            judge_model: seatCfg.api_model,
            kind: 'enforcer_check',
            rule: 'STEP2-VALIDATE',
            item: weighFirstDefects.map(d => `${d.item_id}:${d.code}`).join(',').slice(0, 200),
            cure_status: 'RECORD-ONLY',
            cure_reason: `After 1 send-back, grade stands as cast with Weigh First form lack(s) on: ${weighFirstDefects.map(d => `${d.item_id}(${d.code})`).join(', ')}${standsGroundsLeft(defects)}${pressReasonLeft(defects)}${keystonePressLeft(defects)}`,
            ...cutEnforcerLogPrompt(retryPrompt),
            ...wholeLogReply(retryRaw),
            at: nowIso,
          });
        } else if (undecidedReturnDefects.length > 0) {
          logs.push({
            run_token: cp.run_token,
            seat: seatCfg.seat,
            seat_role: j.role === 'panel' || j.role === 'reserve' ? 'panel' : 'alternate',
            judge_model: seatCfg.api_model,
            kind: 'enforcer_check',
            rule: 'STEP2-VALIDATE',
            item: undecidedReturnDefects.map(d => `${d.item_id}:${d.code}`).join(',').slice(0, 200),
            cure_status: 'RECORD-ONLY',
            cure_reason: `After 1 undecided-presses return, grade stands as cast on: ${undecidedReturnDefects.map(d => d.item_id).join(', ')}${standsGroundsLeft(defects)}${pressReasonLeft(defects)}${keystonePressLeft(defects)}`,
            ...cutEnforcerLogPrompt(retryPrompt),
            ...wholeLogReply(retryRaw),
            at: nowIso,
          });
        } else {
          logSlotProgress(stageLabel, seatCfg.seat, 'step2_retry', Date.now() - rT0, true, 'pass');
          logs.push({
            run_token: cp.run_token,
            seat: seatCfg.seat,
            seat_role: j.role === 'panel' || j.role === 'reserve' ? 'panel' : 'alternate',
            judge_model: seatCfg.api_model,
            kind: 'enforcer_check',
            rule: 'STEP2-VALIDATE',
            item: 'RETRY',
            cure_status: 'PASS',
            cure_reason: `Step 2 retry passed cleanly in ${Date.now() - rT0}ms`,
            ...cutEnforcerLogPrompt(retryPrompt),
            ...wholeLogReply(retryRaw),
            at: nowIso,
          });
        }
        // DEFECT-SLICE-B-1b: preserve Pass 1 / Call 1 statement when either statementEnabled OR
        // statementHeldAgainstGradesEnabled is ON, and ALWAYS preserve Call 1 ack/violation metadata.
        const stmtEnabled = dashCfg.statementEnabled || dashCfg.statementHeldAgainstGradesEnabled;
        const ledgerWithAck: VerdictLedger =
          j.phase2_call1_ack && j.phase2_call1_ack.length > 0 && !ledger.dashboard_acknowledgment
            ? { ...ledger, dashboard_acknowledgment: j.phase2_call1_ack }
            : ledger;
        if (!stmtEnabled) {
          const { statement: _ignoredStmt, ...ledgerNoStmt } = ledgerWithAck;
          const built = buildWaveBjSeatOutcome(
            cp,
            seatCfg,
            j.role,
            ledgerNoStmt,
            finalThread,
            retryFinishReason || j.finish_reason,
          );
          return preservePhase2OutcomeFields({ ...built, step2_retry_raw_text: retryRaw, ...retryAsGivenKept });
        }
        const priorStmt =
          cp.bad_testimony_dashboard?.phase2_sealed_statements?.[seatCfg.seat] ??
          j.judge_statement ??
          j.verdict_ledger?.statement ??
          null;
        const retryStmt = ledgerWithAck.statement ?? null;
        const hydratedStmt = await hydrateWaveBjKjvMap(
          cp,
          [{ links: [], answer_checks: [], collisions: [], statement: [...(priorStmt || []), ...(retryStmt || [])] }],
          transports,
        );
        const stmtKjvCheckFn = buildWaveBjKjvCheckFn(cp, hydratedStmt);
        const stmtValOpts = {
          phase2S1Enabled: dashCfg.statementHeldAgainstGradesEnabled,
          checklist,
          listedPageItemsBySide: buildStatementPageMeta(cp.bad_testimony_dashboard),
          withdrawnOnlyLinesBySide: buildWithdrawnOnlyLinesBySide(cp),
        };
        let preservedStmt: JudgeStatementEntry[] | null = null;
        if (priorStmt && priorStmt.length > 0) {
          const priorVal = validateJudgeStatement(priorStmt, cp.rounds, stmtKjvCheckFn, stmtValOpts);
          if (priorVal.valid || !retryStmt || retryStmt.length === 0) {
            preservedStmt = priorStmt;
          } else {
            preservedStmt = mergeStatementEntries(
              priorStmt,
              retryStmt,
              priorVal.defects.map(d => d.slot),
            );
          }
        } else if (retryStmt && retryStmt.length > 0) {
          preservedStmt = retryStmt;
        }
        const finalStmtVal = validateJudgeStatement(preservedStmt, cp.rounds, stmtKjvCheckFn, stmtValOpts);
        const stmtFaults = [...hydratedStmt.engineFaults, ...(finalStmtVal.engine_faults || [])];
        for (const ef of stmtFaults) {
          logs.push({
            run_token: cp.run_token,
            seat: seatCfg.seat,
            seat_role: j.role === 'panel' || j.role === 'reserve' ? 'panel' : 'alternate',
            judge_model: seatCfg.api_model,
            kind: 'enforcer_check',
            rule: 'KJV-ENGINE-FAULT',
            item: 'ENGINE_FAULT',
            cure_status: 'RECORD-ONLY',
            cure_reason: ef,
            at: nowIso,
          });
        }
        const stmtMeta = {
          judge_statement: preservedStmt,
          statement_defects: finalStmtVal.defects,
          statement_retry_used: j.statement_retry_used,
          statement_retry_raw_text: j.statement_retry_raw_text,
        };
        const built = buildWaveBjSeatOutcome(
          cp,
          seatCfg,
          j.role,
          ledgerWithAck,
          finalThread,
          retryFinishReason || j.finish_reason,
          stmtMeta,
        );
        return preservePhase2OutcomeFields({ ...built, step2_retry_raw_text: retryRaw, ...retryAsGivenKept });
      }

      // Draft 11 V3 / Part Three #21: when `violationStatementsEnabled=true` and the judge's sheet
      // CAN still be read (either from retry or Pass 1), DO NOT disqualify the judge! Keep its readable
      // vote as cast (any unreadable/omitted item carries no vote) and record unresolved Step-2 defects
      // for the judge's record (`V3_STEP2_CODE_VIOLATION`). Disqualify ONLY when no sheet can be read.
      const priorWeighFirstDefects = (j.step2_pending_defects || []).filter(d => isWeighFirstFormDefect(d));
      const effectiveWeighFirstDefects = ledger ? weighFirstDefects : priorWeighFirstDefects;
      const onlyPendingWeighFirst =
        besideKeystoneStatement.length > 0 && besideKeystoneStatement.every(d => isWeighFirstFormDefect(d));
      const mergedLedger =
        dashCfg.violationStatementsEnabled || unfinishedSheetOn
          ? mergeLedgerPreservingEarlierValidGrades(j.verdict_ledger, ledger)
          : null;
      // An unfinished sheet is kept whatever the setting, so that its ungraded items are asked for in the next step.
      const readableLedger =
        dashCfg.violationStatementsEnabled ||
        (unfinishedSheetOn && findUngradedChecklistItems(mergedLedger, checklist).length > 0)
          ? mergedLedger
          : null;
      const noAnswer = retryCallFailed ? defects[0].reason : retryTruncatedReason || 'the reply could not be read';
      if (readableLedger) {
        stampUnresolvedWeighFirstLacks(readableLedger, effectiveWeighFirstDefects);
        if (!ledger && readableLedger.concede_answers) {
          readableLedger.concede_answers = overridesUnanswered(readableLedger.concede_answers, overridesBack, noAnswer);
        }
        const reason = retryTruncatedReason
          ? `STEP2_UNRESOLVED_RECORDED: ${retryTruncatedReason}`
          : `STEP2_UNRESOLVED_RECORDED: ${defects.map(d => `${d.item_id}[${d.code}]`).join(', ')}`;
        logSlotProgress(stageLabel, seatCfg.seat, 'step2_retry', Date.now() - rT0, false, `v3_kept=${defects.length}`);
        logs.push({
          run_token: cp.run_token,
          seat: seatCfg.seat,
          seat_role: j.role === 'panel' || j.role === 'reserve' ? 'panel' : 'alternate',
          judge_model: seatCfg.api_model,
          kind: 'enforcer_check',
          rule: 'STEP2-VALIDATE',
          item: defects.map(d => `${d.item_id}:${d.code}`).join(',').slice(0, 200),
          cure_status: 'RECORD-ONLY',
          cure_reason: `V3 readable sheet preserved (NOT disqualified; vote stands as cast): ${reason}`,
          ...cutEnforcerLogPrompt(retryPrompt),
          ...wholeLogReply(retryRaw || j.raw_text),
          at: nowIso,
        });
        const preservedStmt =
          cp.bad_testimony_dashboard?.phase2_sealed_statements?.[j.seat] ??
          j.judge_statement ??
          readableLedger.statement ??
          null;
        const built = buildWaveBjSeatOutcome(
          cp,
          seatCfg,
          j.role,
          readableLedger,
          finalThread,
          j.finish_reason,
          preservedStmt ? { judge_statement: preservedStmt } : undefined,
        );
        return preservePhase2OutcomeFields({
          ...built,
          step2_retry_raw_text: retryRaw || null,
          // A retry that never reached the judge is logged above, and nothing is charged for it.
          // Draft 7 form lacks are printed on the ledger (ROWS NOT ANSWERED / RULING AND GRADE DIFFER), not as V3 faults.
          phase2_unresolved_step2_defects: retryCallFailed ? [] : nonWeighFirstDefects,
          drv_uncured: nonWeighFirstDefects.length,
        });
      }

      if (!ledger && j.verdict_ledger && onlyUndecidedReturn) {
        const preservedLedger: VerdictLedger = {
          ...j.verdict_ledger,
          answer_checks: (j.verdict_ledger.answer_checks || []).map(a => ({ ...a })),
          collisions: (j.verdict_ledger.collisions || []).map(c => ({ ...c })),
        };
        const rowsNotWeighed = (j.step2_pending_defects || []).filter(isRowsNotWeighedDefect);
        if (rowsNotWeighed.length > 0) stampUnresolvedWeighFirstLacks(preservedLedger, rowsNotWeighed);
        logSlotProgress(stageLabel, seatCfg.seat, 'step2_retry', Date.now() - rT0, false, 'undecided_return_kept');
        logs.push({
          run_token: cp.run_token,
          seat: seatCfg.seat,
          seat_role: j.role === 'panel' || j.role === 'reserve' ? 'panel' : 'alternate',
          judge_model: seatCfg.api_model,
          kind: 'enforcer_check',
          rule: 'STEP2-VALIDATE',
          item: (j.step2_pending_defects || []).map(d => `${d.item_id}:${d.code}`).join(',').slice(0, 200),
          cure_status: 'RECORD-ONLY',
          cure_reason: `After 1 undecided-presses return (reply unavailable/unparseable), grade stands as cast on: ${(j.step2_pending_defects || []).map(d => d.item_id).join(', ')}${standsGroundsLeft(j.step2_pending_defects)}${pressReasonLeft(j.step2_pending_defects)}${keystonePressLeft(j.step2_pending_defects)}`,
          ...cutEnforcerLogPrompt(retryPrompt),
          ...wholeLogReply(retryRaw || j.raw_text),
          at: nowIso,
        });
        const preservedStmt =
          cp.bad_testimony_dashboard?.phase2_sealed_statements?.[j.seat] ??
          j.judge_statement ??
          preservedLedger.statement ??
          null;
        const built = buildWaveBjSeatOutcome(
          cp,
          seatCfg as ModelSeatConfig,
          j.role,
          preservedLedger,
          finalThread,
          j.finish_reason,
          preservedStmt ? { judge_statement: preservedStmt } : undefined,
        );
        return preservePhase2OutcomeFields({ ...built, step2_retry_raw_text: retryRaw || null, ...retryAsGivenKept });
      }

      // Draft 7 s3.5-3.6: when Call 1's ONLY pending defects were Weigh First form defects and the one
      // send-back fails (transport error or unparseable reply), keep Call 1's verdict_ledger as cast,
      // stamp ROWS NOT ANSWERED / RULING AND GRADE DIFFER, log RECORD-ONLY, and NEVER disqualify or alter the vote.
      if (!ledger && j.verdict_ledger && onlyPendingWeighFirst) {
        const preservedLedger: VerdictLedger = {
          ...j.verdict_ledger,
          answer_checks: (j.verdict_ledger.answer_checks || []).map(a => ({ ...a })),
          collisions: (j.verdict_ledger.collisions || []).map(c => ({ ...c })),
          ...(j.verdict_ledger.concede_answers
            ? { concede_answers: overridesUnanswered(j.verdict_ledger.concede_answers, overridesBack, noAnswer) }
            : {}),
        };
        stampUnresolvedWeighFirstLacks(preservedLedger, priorWeighFirstDefects);
        logSlotProgress(stageLabel, seatCfg.seat, 'step2_retry', Date.now() - rT0, false, 'weigh_first_lacks');
        logs.push({
          run_token: cp.run_token,
          seat: seatCfg.seat,
          seat_role: j.role === 'panel' || j.role === 'reserve' ? 'panel' : 'alternate',
          judge_model: seatCfg.api_model,
          kind: 'enforcer_check',
          rule: 'STEP2-VALIDATE',
          item: priorWeighFirstDefects.map(d => `${d.item_id}:${d.code}`).join(',').slice(0, 200),
          cure_status: 'RECORD-ONLY',
          cure_reason: `After 1 send-back (retry unavailable/unparseable), grade stands as cast with Weigh First form lack(s) on: ${priorWeighFirstDefects.map(d => `${d.item_id}(${d.code})`).join(', ')}${standsGroundsLeft(j.step2_pending_defects)}${pressReasonLeft(j.step2_pending_defects)}${keystonePressLeft(j.step2_pending_defects)}`,
          ...cutEnforcerLogPrompt(retryPrompt),
          ...wholeLogReply(retryRaw || j.raw_text),
          at: nowIso,
        });
        const preservedStmt =
          cp.bad_testimony_dashboard?.phase2_sealed_statements?.[j.seat] ??
          j.judge_statement ??
          preservedLedger.statement ??
          null;
        const built = buildWaveBjSeatOutcome(
          cp,
          seatCfg,
          j.role,
          preservedLedger,
          finalThread,
          j.finish_reason,
          preservedStmt ? { judge_statement: preservedStmt } : undefined,
        );
        return preservePhase2OutcomeFields({
          ...built,
          step2_retry_raw_text: retryRaw || null,
        });
      }

      const reason = retryTruncatedReason
        ? `STEP2_VALIDATION_FAILED: ${retryTruncatedReason}`
        : `STEP2_VALIDATION_FAILED: ${defects.map(d => `${d.item_id}[${d.code}]`).join(', ')}`;
      const logItem = retryTruncatedReason
        ? `TRUNCATED:${String(retryFinishReason || '').trim()}`
        : defects.map(d => `${d.item_id}:${d.code}`).join(',').slice(0, 200);
      logSlotProgress(stageLabel, seatCfg.seat, 'step2_retry', Date.now() - rT0, false, reason.slice(0, 120));
      logs.push({
        run_token: cp.run_token,
        seat: seatCfg.seat,
        seat_role: j.role === 'panel' || j.role === 'reserve' ? 'panel' : 'alternate',
        judge_model: seatCfg.api_model,
        kind: 'enforcer_check',
        rule: 'STEP2-VALIDATE',
        item: logItem,
        cure_status: 'DISQUALIFIED',
        cure_reason: reason,
        ...cutEnforcerLogPrompt(retryPrompt),
        ...wholeLogReply(retryRaw || j.raw_text),
        at: nowIso,
      });
      disqualifiedSlots.push({ slot_idx: idx, seat: j.seat, reason });
      return {
        ...j,
        raw_text: j.raw_text,
        step2_retry_raw_text: retryRaw || null,
        ...retryAsGivenKept,
        finish_reason: retryFinishReason || j.finish_reason || null,
        verdict_tag: 'UNPARSED',
        framework_verdict: 'UNPARSED',
        defense_standing: 'UNPARSED',
        challenge_standing: 'UNPARSED',
        drv_uncured: defects.length || 1,
        removed: true,
        parse_failed: true,
        removed_reason: reason,
        step2_pending_defects: null,
        conversation_messages: finalThread,
      };
    }),
  );

  return { updatedOutcomes, costs, logs, ranRetryCount, disqualifiedSlots };
}

/**
 * Step 2 (`WALL-16719` Requirement 2 + `WALL-16732` S5): dedicated non-disqualifying
 * statement-only retry path. Fires `S5` ONCE per active judge whose `statement` is missing
 * or faulty, parsing ONLY `{"statement":[...]}` via `parseStatementOnlyJson` (NEVER routing
 * through `parseJudgeLedgerJson` or `validateJudgeLedger`). If `S5` still fails or returns
 * malformed output, records passive `statement_defects` (`RECORD-ONLY`) and NEVER disqualifies
 * the judge or alters any grade.
 */
export async function runWaveBjStatementRetryForOutcomes(
  cp: DebateCheckpoint,
  outcomes: JudgeSeatOutcome[],
  transports: OrchestratorTransports,
  stageLabel: string,
  sharedStepDeadlineMs?: number,
): Promise<{
  updatedOutcomes: JudgeSeatOutcome[];
  costs: CallCostEntry[];
  logs: EnforcerLogEntry[];
  ranCount: number;
}> {
  const cfg = resolveBadTestimonyDashboardConfig(cp.request?.bad_testimony_dashboard);
  if (!cfg.statementEnabled) {
    return { updatedOutcomes: outcomes, costs: [], logs: [], ranCount: 0 };
  }
  const stepDeadlineMs = sharedStepDeadlineMs ?? Date.now() + PANEL_RESERVE_SUB_STEP_BUDGET_MS;
  const costs: CallCostEntry[] = [];
  const logs: EnforcerLogEntry[] = [];
  let ranCount = 0;

  // S-f(1): hydrate KJV map once for all initial statements so `l1` KJV verification runs live.
  const preHydrated = await hydrateWaveBjKjvMap(
    cp,
    outcomes
      .filter(j => !j.removed)
      .map(j => ({
        links: [],
        answer_checks: [],
        collisions: [],
        statement: j.judge_statement ?? j.verdict_ledger?.statement ?? [],
      })),
    transports,
  );
  const preKjvCheckFn = buildWaveBjKjvCheckFn(cp, preHydrated);

  const updatedOutcomes = await Promise.all(
    outcomes.map(async j => {
      if (j.removed || j.statement_retry_used || !j.verdict_ledger) {
        return j;
      }
      const seatCfg = findSeatConfig(cp, j.seat) || {
        seat: j.seat,
        fam: j.fam,
        api_model: j.api_model,
      };
      const priorStmt = j.judge_statement ?? j.verdict_ledger.statement ?? null;
      const stmtChecklist = cp.canonical_checklist || extractCanonicalChecklist(cp.rounds);
      const preVal = validateJudgeStatement(priorStmt, cp.rounds, preKjvCheckFn, {
        phase2S1Enabled: cfg.statementHeldAgainstGradesEnabled,
        checklist: stmtChecklist,
        listedPageItemsBySide: buildStatementPageMeta(cp.bad_testimony_dashboard),
        withdrawnOnlyLinesBySide: buildWithdrawnOnlyLinesBySide(cp),
      });
      const preFaults = [...preHydrated.engineFaults, ...(preVal.engine_faults || [])];
      if (preFaults.length > 0) {
        const preFaultAt = new Date().toISOString();
        for (const ef of preFaults) {
          logs.push({
            run_token: cp.run_token,
            seat: seatCfg.seat,
            seat_role: j.role === 'panel' || j.role === 'reserve' ? 'panel' : 'alternate',
            judge_model: seatCfg.api_model,
            kind: 'enforcer_check',
            rule: 'KJV-ENGINE-FAULT',
            item: 'ENGINE_FAULT',
            cure_status: 'RECORD-ONLY',
            cure_reason: ef,
            at: preFaultAt,
          });
        }
      }
      if (preVal.valid) {
        const updatedLedger: VerdictLedger = { ...j.verdict_ledger, statement: preVal.entries };
        const derived = j.derived_outcome || deriveSeatOutcome(updatedLedger, buildWaveBjDeriveSeatOptions(cp, updatedLedger));
        return {
          ...j,
          raw_text: renderLedgerMarkdown(j.seat, updatedLedger, derived),
          judge_statement: preVal.entries,
          statement_defects: [],
          verdict_ledger: updatedLedger,
        };
      }

      ranCount++;
      const baseThread = Array.isArray(j.conversation_messages) ? [...j.conversation_messages] : [];
      const targetSlots = preVal.defects.map(d => d.slot);
      const stmtPrompt = buildStatementRetryUserPrompt(preVal.defects, isPhase2JudgesActive(cfg));
      const retryMsgs = [...baseThread, { role: 'user', content: stmtPrompt }];
      const rT0 = Date.now();
      let retryRaw = '';
      let finalStmt: JudgeStatementEntry[] = priorStmt ? [...priorStmt] : [];
      let finalDefects: StatementDefect[] = preVal.defects;
      let postFaults: string[] = [];

      const callStage = stageLabel.endsWith('_STATEMENT_RETRY')
        ? stageLabel
        : `${stageLabel}_STATEMENT_RETRY`;
      try {
        const retryRes = await transports.llm.call({
          stage: callStage,
          seat: seatCfg.seat,
          fam: seatCfg.fam,
          model: seatCfg.api_model,
          max_tokens: seatMaxTokens(seatCfg),
          timeout_ms: PANEL_CALL_TIMEOUT_MS,
          stepDeadlineMs,
          cache_key: `${cp.run_token}:judge:${seatCfg.seat}`,
          conv_id: `${cp.run_token}:judge:${seatCfg.seat}`,
          messages: retryMsgs,
        });
        costs.push(toCallCostEntry(callStage, seatCfg.seat, seatCfg.api_model, retryRes));
        retryRaw = retryRes.text;
        const parsed = parseStatementOnlyJson(retryRaw);
        if (parsed === null) {
          finalDefects = [
            {
              slot: 'STATEMENT',
              code: 'MALFORMED_STATEMENT_JSON',
              reason: 'Statement-only retry (S5) returned malformed JSON or missing "statement" array.',
            },
          ];
        } else {
          // S-c: replace ONLY the faulty slots listed in `targetSlots` (never clobber already-valid slots).
          finalStmt = mergeStatementEntries(priorStmt, parsed, targetSlots);
          const postHydrated = await hydrateWaveBjKjvMap(
            cp,
            [{ links: [], answer_checks: [], collisions: [], statement: finalStmt }],
            transports,
          );
          const postKjvCheckFn = buildWaveBjKjvCheckFn(cp, postHydrated);
          const postVal = validateJudgeStatement(finalStmt, cp.rounds, postKjvCheckFn, {
            phase2S1Enabled: cfg.statementHeldAgainstGradesEnabled,
            checklist: stmtChecklist,
            listedPageItemsBySide: buildStatementPageMeta(cp.bad_testimony_dashboard),
            withdrawnOnlyLinesBySide: buildWithdrawnOnlyLinesBySide(cp),
          });
          finalDefects = postVal.defects;
          postFaults = [...postHydrated.engineFaults, ...(postVal.engine_faults || [])];
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        costs.push(
          toFailedCallCostEntry(callStage, seatCfg.seat, seatCfg.api_model, Date.now() - rT0, msg),
        );
        finalDefects = [
          {
            slot: 'STATEMENT',
            code: 'MALFORMED_STATEMENT_JSON',
            reason: `Statement-only retry (S5) transport error: ${msg}`,
          },
        ];
      }

      const nowIso = new Date().toISOString();
      for (const ef of postFaults) {
        logs.push({
          run_token: cp.run_token,
          seat: seatCfg.seat,
          seat_role: j.role === 'panel' || j.role === 'reserve' ? 'panel' : 'alternate',
          judge_model: seatCfg.api_model,
          kind: 'enforcer_check',
          rule: 'KJV-ENGINE-FAULT',
          item: 'ENGINE_FAULT',
          cure_status: 'RECORD-ONLY',
          cure_reason: ef,
          at: nowIso,
        });
      }
      const passed = finalDefects.length === 0;
      logSlotProgress(
        stageLabel,
        seatCfg.seat,
        'statement_retry',
        Date.now() - rT0,
        passed,
        passed ? 'pass' : `passive_defects=${finalDefects.length}`,
      );
      logs.push({
        run_token: cp.run_token,
        seat: seatCfg.seat,
        seat_role: j.role === 'panel' || j.role === 'reserve' ? 'panel' : 'alternate',
        judge_model: seatCfg.api_model,
        kind: 'enforcer_check',
        rule: 'PHASE1-STATEMENT',
        item: passed ? 'S5_RETRY' : finalDefects.map(d => `${d.slot}:${d.code}`).join(',').slice(0, 200),
        cure_status: passed ? 'PASS' : 'RECORD-ONLY',
        cure_reason: passed
          ? `Statement-only S5 retry passed cleanly in ${Date.now() - rT0}ms (0 grades altered)`
          : `Passive statement defect recorded after 1 S5 retry (judge NOT disqualified, 0 grades altered): ${finalDefects.map(d => `${d.slot}[${d.code}]`).join(', ')}`,
        ...cutEnforcerLogPrompt(stmtPrompt),
        ...wholeLogReply(retryRaw),
        at: nowIso,
      });

      // W4 polish: on failed/empty S5 call, roll back the unanswered retry user turn so we NEVER leave two consecutive user messages!
      const finalThread =
        retryRaw && retryRaw.trim() ? [...retryMsgs, { role: 'assistant', content: retryRaw }] : baseThread;
      const updatedLedger: VerdictLedger = {
        ...j.verdict_ledger,
        ...(finalStmt.length > 0 ? { statement: finalStmt } : {}),
      };
      const derived = j.derived_outcome || deriveSeatOutcome(updatedLedger, buildWaveBjDeriveSeatOptions(cp, updatedLedger));
      // CRITICAL (`WALL-16719` Requirement 2 + `S-e`): NEVER set `removed: true` and NEVER alter any grade;
      // re-render `raw_text` so the stored judgment carries the whole updated `THE STATEMENT`.
      return {
        ...j,
        raw_text: renderLedgerMarkdown(j.seat, updatedLedger, derived),
        judge_statement: finalStmt,
        statement_defects: finalDefects,
        statement_retry_used: true,
        statement_retry_raw_text: retryRaw || null,
        verdict_ledger: updatedLedger,
        conversation_messages: finalThread,
      };
    }),
  );

  return { updatedOutcomes, costs, logs, ranCount };
}

/**
 * Extracts the judge's authoritative latest verdict reply text for deterministic Part A
 * Dashboard sign-off evaluation (`0` LLM calls). Prefers the latest assistant turn in
 * `conversation_messages` (covering Pass 1, Reserve seating, and Step-2 retry), falling back
 * to `step2_retry_raw_text`, `raw_text`, or serialized `verdict_ledger`.
 */
function getJudgeSignOffReplyText(j: JudgeSeatOutcome): string {
  if (Array.isArray(j.conversation_messages) && j.conversation_messages.length > 0) {
    for (let i = j.conversation_messages.length - 1; i >= 0; i--) {
      const msg = j.conversation_messages[i];
      if (msg && msg.role === 'assistant' && typeof msg.content === 'string' && msg.content.trim().length > 0) {
        return msg.content;
      }
    }
    const last = j.conversation_messages[j.conversation_messages.length - 1];
    if (last && typeof last.content === 'string' && last.content.trim().length > 0) {
      return last.content;
    }
  }
  if (typeof j.step2_retry_raw_text === 'string' && j.step2_retry_raw_text.trim().length > 0) {
    return j.step2_retry_raw_text;
  }
  if (typeof j.raw_text === 'string' && j.raw_text.trim().length > 0) {
    return j.raw_text;
  }
  return j.verdict_ledger ? JSON.stringify(j.verdict_ledger) : '';
}

/**
 * Returns true ONLY when the dedicated parallel `PANEL_DASHBOARD_SIGNOFF_RETRY` stage should run:
 * - Dashboard enabled, `enforceSignOffRetry=true`, `maxSignOffRetries >= 1`,
 * - Operator-approved `signOffRetryPrompt` slot is non-empty (`Ruling 77`), and
 * - At least one active panel judge has an incomplete `PART_A` sign-off with `!retry_used`.
 */
function needsDashboardSignOffRetryStage(
  cp: DebateCheckpoint,
  outcomes: JudgeSeatOutcome[],
): boolean {
  const dash = cp.bad_testimony_dashboard;
  if (!dash || !dash.enabled) return false;
  const cfg = dash.config || resolveBadTestimonyDashboardConfig(cp.request?.bad_testimony_dashboard);
  if (!cfg.enforceSignOffRetry || cfg.maxSignOffRetries < 1) return false;
  const { prompts } = resolveBadTestimonyPrompts(cfg);
  if (!prompts.signOffRetryPrompt.trim()) return false;
  const required = getRequiredDashboardSignOffIds(dash, 'PART_A');
  if (required.length === 0) return false;
  return outcomes.some(j => {
    if (j.removed) return false;
    const rec = (dash.sign_offs || []).find(
      r => r.seat === j.seat && r.stage === 'PANEL_JUDGING',
    );
    if (!rec || rec.retry_used) return false;
    return !validateDashboardSignOffCoverage(dash, rec, 'PART_A').complete;
  });
}

/**
 * Step 2 Rev 3 (`WALL-16761`/`16762` S-d): dedicated `PANEL_STATEMENT_RETRY` stage running in its
 * OWN step right after `PANEL_CURING` and before `PANEL_DASHBOARD_SIGNOFF_RETRY` / `JUDGE_CONTRADICTION` / `ENFORCERS`.
 * Clean no-op pass-through when `statementEnabled=false`. Never disqualifies a judge or alters grades.
 */
export function buildTempLayerStatementPrompt(
  targets: TempLayerStatementTarget[],
  n5Active = false,
): string {
  const targetLines = targets
    .map(t => `${t.id} (${t.link_label} ${t.verse}): ${t.first_grade}`)
    .join('\n');
  const body =
    `ERROR: NO STATEMENT. You graded each line below without layers:\n` +
    `${targetLines}\n` +
    `Write one statement for each line. On these lines this replaces the COMPACTNESS RULE. This is more about comprehension than word counting.\n` +
    '`quoted_answer`: the answer given to the verse by the side it was pressed against, whole, with its round tag, or NONE.\n' +
    '`layers`:\n' +
    '`l1`, the pressed verse, whole;\n' +
    '`l2`, the Hebrew or Greek of that verse as laid in the record, or NOT LAID;\n' +
    '`l3`, the supporting verses laid in the record on that verse, those the other side pressed it with included;\n' +
    '`links`, for each lower layer shown, one sentence: for MEETS, how the quoted answer agrees with that layer; for UNDERDETERMINED, what in that layer leaves the link open;\n' +
    `\`l4\`, your decision. ${CHAPTER2_LAYER4_RULE_VERBATIM} L4 field length MAX is ${TEMP_LAYER_STATEMENT_L4_MAX_CHARS} char.\n` +
    'Your signed Commitment 8 governs: "An answer asserting an unfooted factual claim not given by the quoted rows read together grades MISSES (name the fact)." and "A labeled [L4] inference is tested by whether its stated lower layers support it, not rejected as an unstated fact."\n' +
    '`grade`: the grade is yours. Keep it or change it. A changed grade carries every field its own rule orders. A collision or link grade of yours that rests on a changed line may be changed in the same reply.\n\n' +
    'RETURN STRICT JSON AND NOTHING ELSE (no markdown fences, no prose before or after):\n' +
    `{"statements":[{"id":"<id>","quoted_answer":"<whole answer with [ROUND] tag, or NONE>","layers":{"l1":"<pressed verse, whole>","l2":"<Hebrew/Greek as laid, or NOT LAID>","l3":"<supporting verses laid in the record>","links":{"l1":"<one sentence>","l2":"<one sentence if l2 laid>","l3":"<one sentence if l3 laid>"},"l4":"<decision, <=${TEMP_LAYER_STATEMENT_L4_MAX_CHARS} char>"},"grade":"<MEETS|MISSES|FAILS|UNANSWERED or UNDERDETERMINED|STANDS|DEFENDER_LINK_BROKEN|CHALLENGER_LINK_BROKEN>","pressed_verse":"<required if collision changed to BROKEN>","why_not_fit":"<required if collision changed to BROKEN>","reason":"<optional>"}],"coupled_changes":{"collisions":[{"id":"<id>","grade":"<grade>","pressed_verse":"<if BROKEN>","quoted_answer":"<if BROKEN>","why_not_fit":"<if BROKEN>","reason":"<one sentence>","layers":{"l1":"","l2":"","l3":"","l4":""}}],"links":[{"id":"<id>","status":"<STANDS|NARROWED_SPARED|CONCEDED|UNFOOTED_L4>","reason":"<one sentence>","layers":{"l1":"","l2":"","l3":"","l4":""}}]}}\nIn coupled_changes, collisions and links are [] where you change no tied grade.`;
  return `${JUDGES_NOTICE}\n\n${buildJudgesInspectionBlock(n5Active)}\n\n${applyUndecidedToTempLayerPrompt(body)}`;
}

/** The judge's statement of its result is asked for once more with the layers that are missing; blank again, it is printed so. */
const resultStatementMissing = (ledger: VerdictLedger): boolean => decisionStatementsEnabled() && !ledger.result_statement;

function needsPanelLayersSendBackStage(
  cp: DebateCheckpoint,
  outcomes: JudgeSeatOutcome[],
): boolean {
  const cfg = resolveJudgesLayersRuleConfig(cp.request?.judges_layers_rule);
  if (!cfg.enabled || !isWaveBjLedgerPanel(outcomes, cp)) return false;
  const localKjvCheck = buildWaveBjKjvCheckFn(cp);
  return outcomes.some(
    j =>
      !j.removed &&
      !j.layers_sendback &&
      Boolean(j.verdict_ledger) &&
      (resultStatementMissing(j.verdict_ledger!) || findJudgeDecisionsMissingLayers(j.verdict_ledger!, {
        rounds: cp.rounds,
        kjvCheckFn: localKjvCheck,
      }).length > 0),
  );
}

function needsTempLayerStatementsStage(
  cp: DebateCheckpoint,
  outcomes: JudgeSeatOutcome[],
): boolean {
  const cfg = resolveTempLayerStatementsConfig(cp.request?.temp_layer_statements);
  if (!cfg.enabled || !isWaveBjLedgerPanel(outcomes, cp)) return false;
  return outcomes.some(
    j =>
      !j.removed &&
      !j.temp_layer_statements &&
      Boolean(j.verdict_ledger) &&
      findTempLayerStatementTargets(j.verdict_ledger!, cfg.targetVerses).length > 0,
  );
}

function nextStageBeforeEnforcers(
  cp: DebateCheckpoint,
  outcomes: JudgeSeatOutcome[],
): StageId {
  if (needsPanelLayersSendBackStage(cp, outcomes)) {
    return 'PANEL_LAYERS_SENDBACK';
  }
  if (needsTempLayerStatementsStage(cp, outcomes)) {
    return 'PANEL_TEMP_LAYER_STATEMENTS';
  }
  return cp.contradiction_checked ? 'ENFORCERS' : 'JUDGE_CONTRADICTION';
}

/**
 * Dedicated checkpointed parallel `PANEL_LAYERS_SENDBACK` stage (`WALL-17360 #5(b)` / `WALL-17364 #2(c)` /
 * `layers_rule_w1_d4.md`):
 * - Runs in its OWN resumable step with a fresh `PANEL_RESERVE_SUB_STEP_BUDGET_MS` ceiling so a slow
 *   350-540s first reply NEVER collides with the send-back inside the 720s Vercel Fluid Compute limit.
 * - Fires AT MOST ONCE per active panel judge when >=1 decision in `links[]`, `answer_checks[]`, or
 *   `collisions[]` is missing required `layers` (`l1..l4`, >=2 lower layers, `l4 <= 240`, no `NO VERSE`)
 *   or missing `layers.links` sentences.
 * - STRICTLY VOTE-PRESERVING: merges ONLY `layers` for the exact missing IDs; NEVER alters, flips, or
 *   overrides any judge grade/vote (`status`, `grade`, `verdict_tag`, `derived_outcome`), and NEVER evicts
 *   the judge. Remaining missing decisions after 1 send-back stay as the judge's vote and are recorded
 *   as violations in `layers_sendback.violations`.
 * - Clean `0`-call pass-through when `JUDGES_LAYERS_RULE_ENABLED=false` (default OFF).
 */
export async function runWaveBjLayersSendBackForOutcomes(
  cp: DebateCheckpoint,
  outcomes: JudgeSeatOutcome[],
  transports: OrchestratorTransports,
  stageLabel: string,
  stepDeadlineMs: number,
  opts?: { isSecondJudging?: boolean; consequenceEnabled?: boolean },
): Promise<{
  updatedOutcomes: JudgeSeatOutcome[];
  costs: CallCostEntry[];
  logs: EnforcerLogEntry[];
  ranCount: number;
}> {
  const dashCfg = resolveBadTestimonyDashboardConfig(cp.request?.bad_testimony_dashboard);
  const n5Active = dashCfg.violationStatementsEnabled && dashCfg.statementHeldAgainstGradesEnabled;
  const layersCfg = resolveJudgesLayersRuleConfig(cp.request?.judges_layers_rule);
  const conseqOn = opts?.consequenceEnabled ?? layersCfg.consequence_enabled;
  const isSecondJudging = opts?.isSecondJudging === true;
  const addedCosts: CallCostEntry[] = [];
  const addedLogs: EnforcerLogEntry[] = [];
  let ranCount = 0;

  const updatedOutcomes = await Promise.all(
    outcomes.map(async j => {
      if (j.removed || j.layers_sendback || !j.verdict_ledger) return j;

      const judgeCitedTexts = collectJudgeCitedKjvTexts(cp, cp.canonical_checklist);
      const judgeCitedRefs = collectJudgeCitedKjvRefs(cp, cp.canonical_checklist);
      const preHydrated = await hydrateWaveBjKjvMap(cp, [j.verdict_ledger], transports, judgeCitedTexts);
      const preKjvCheck = buildWaveBjKjvCheckFn(cp, preHydrated);
      const preEngineFaults: string[] = [...preHydrated.engineFaults];
      const missingItems = findJudgeDecisionsMissingLayers(j.verdict_ledger, {
        rounds: cp.rounds,
        checklist: cp.canonical_checklist,
        kjvCheckFn: preKjvCheck,
        engineFaults: preEngineFaults,
        consequenceEnabled: conseqOn,
        includeConcedeAnswers: conseqOn,
      });
      const resultMissing = resultStatementMissing(j.verdict_ledger);
      if (missingItems.length === 0 && !resultMissing) {
        if (conseqOn) {
          const completedLedger = completeExactKjvExcerptsInLedger(
            j.verdict_ledger,
            preHydrated.kjvMap,
            preKjvCheck,
          );
          if (completedLedger !== j.verdict_ledger) {
            const derivedClean =
              j.derived_outcome ||
              deriveSeatOutcome(completedLedger, buildWaveBjDeriveSeatOptions(cp, completedLedger));
            const renderedClean = renderSeatLedgerWithPhase2Extras(
              cp,
              j.seat,
              completedLedger,
              derivedClean,
              j.phase2_judge_record ?? undefined,
              undefined,
              j.phase2_call1_sendback_pass,
              j.temp_layer_statements ?? null,
              j.layers_sendback ?? null,
              {
                notCountedMissingLayersLine: j.not_counted_missing_layers_line ?? null,
              },
            );
            return {
              ...j,
              raw_text: renderedClean,
              verdict_ledger: completedLedger,
            };
          }
        }
        return j;
      }
      ranCount++;

      const seatCfg = findSeatConfig(cp, j.seat) || {
        seat: j.seat,
        fam: j.fam,
        api_model: j.api_model,
      };
      const baseThread = Array.isArray(j.conversation_messages) ? [...j.conversation_messages] : [];
      const wholeVerseBlock = formatJudgesWholeVerseKjvBlock(judgeCitedRefs, preHydrated.kjvMap);
      const prompt = buildJudgeLayersSendBackPrompt(missingItems, n5Active, wholeVerseBlock, {
        consequenceEnabled: conseqOn,
        isSecondJudging,
        resultStatementMissing: resultMissing,
      });
      const msgs = [...baseThread, { role: 'user', content: prompt }];
      const cacheKeyBase = isSecondJudging ? `${cp.run_token}:judge2:${j.seat}` : `${cp.run_token}:judge:${j.seat}`;
      let rawReply = '';
      let callError: string | null = null;
      let threadAfter = baseThread;

      const maxAttempts = conseqOn ? 2 : 1;
      for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        const attemptStage = attempt === 1 ? stageLabel : `${stageLabel}_RETRY`;
        const t0 = Date.now();
        callError = null;
        try {
          const res = await transports.llm.call({
            stage: attemptStage,
            seat: j.seat,
            fam: j.fam,
            model: j.api_model,
            max_tokens: seatMaxTokens(seatCfg),
            timeout_ms: PANEL_CALL_TIMEOUT_MS,
            stepDeadlineMs,
            cache_key: cacheKeyBase,
            conv_id: cacheKeyBase,
            messages: msgs,
          });
          addedCosts.push(toCallCostEntry(attemptStage, j.seat, j.api_model, res));
          rawReply = String(res.text || '');
          if (rawReply.trim()) {
            threadAfter = [...msgs, { role: 'assistant', content: rawReply }];
            break;
          }
          callError = 'empty layers send-back reply';
        } catch (err) {
          callError = err instanceof Error ? err.message : String(err);
          addedCosts.push(
            toFailedCallCostEntry(attemptStage, j.seat, j.api_model, Date.now() - t0, callError),
          );
        }
      }

      // WALL-17653 #2(e) + WALL-17751 #1 + WALL-17755 #5: when consequence switch is ON and both
      // send-back attempts fail, mark as NOT COMPLETE with its reason and NO result word (HELD/BROKEN),
      // treated as a failed judge rather than left-out layers. Only for layers that are missing: a quote that was not found
      // or an [L4] that is too long leaves the judge and its sheet (Wall 19282, 4), and a ruling that lacks only its
      // statement is not entered, as where the judge answers without it (Wall 19312, 2).
      const blocks = missingItems.some(m => m.codes.some(c => c !== 'MISSING_STATEMENT' && BLOCKING_JUDGE_LAYER_DEFECT_CODES.has(c)));
      if (conseqOn && callError && blocks) {
        const heldReason = `NOT COMPLETE: layers send-back failed twice (${callError.slice(0, 180)})`;
        addedLogs.push({
          run_token: cp.run_token,
          seat: j.seat,
          seat_role: j.role === 'panel' || j.role === 'reserve' ? 'panel' : 'alternate',
          judge_model: j.api_model,
          kind: 'sendback',
          rule: 'JUDGES-LAYERS-SENDBACK',
          item: missingItems.map(m => m.id).join(',').slice(0, 200),
          cure_status: 'NOT_COMPLETE',
          cure_reason: heldReason,
          ...cutEnforcerLogPrompt(prompt),
          reply_error: callError,
          at: new Date().toISOString(),
        });
        return {
          ...j,
          removed: true,
          layers_sendback_held: true,
          not_counted_missing_layers: false,
          not_counted_missing_layers_line: null,
          framework_verdict: 'UNKNOWN',
          verdict_tag: 'UNKNOWN',
          engine_result_word: null,
          derived_outcome: null,
          raw_text: heldReason,
          first_judging_sheet: j.first_judging_sheet || String(j.raw_text || ''),
          failed_stage: stageLabel,
          removed_reason: heldReason,
        };
      }

      // Hydrate KJV rows for any newly supplied l1 verses before re-checking completeness.
      const parsedMap = callError ? new Map() : parseJudgeLayersSendBackReply(rawReply, j.verdict_ledger);
      const probeLinks: VerdictLedger['links'] = [...(j.verdict_ledger.links || [])];
      for (const [idKey, ly] of parsedMap.entries()) {
        if (ly?.l1) {
          probeLinks.push({ id: idKey, side: 'DEFENDER', status: 'STANDS', layers: ly });
        }
      }
      const postHydratedRaw = await hydrateWaveBjKjvMap(
        cp,
        [
          {
            links: probeLinks,
            answer_checks: j.verdict_ledger.answer_checks || [],
            collisions: j.verdict_ledger.collisions || [],
            ...(Array.isArray(j.verdict_ledger.concede_answers)
              ? { concede_answers: j.verdict_ledger.concede_answers }
              : {}),
          },
        ],
        transports,
      );
      const mergedKjvMap = new Map<string, string>(preHydrated.kjvMap);
      for (const [k, v] of postHydratedRaw.kjvMap.entries()) mergedKjvMap.set(k, v);
      const postHydrated: HydratedWaveBjKjv = {
        kjvMap: mergedKjvMap,
        hydrateFailed: preHydrated.hydrateFailed || postHydratedRaw.hydrateFailed,
        hydrateAttempted: preHydrated.hydrateAttempted || postHydratedRaw.hydrateAttempted,
        engineFaults: [...postHydratedRaw.engineFaults],
      };
      const postKjvCheck = buildWaveBjKjvCheckFn(cp, postHydrated);
      const postEngineFaults: string[] = [...postHydrated.engineFaults];

      const applied = applyJudgeLayersSendBackReply({
        seat: j.seat,
        ledger: j.verdict_ledger,
        missingItems,
        rawReply,
        rounds: cp.rounds,
        checklist: cp.canonical_checklist,
        kjvCheckFn: postKjvCheck,
        engineFaults: postEngineFaults,
        error: callError,
        consequenceEnabled: conseqOn,
        includeConcedeAnswers: conseqOn,
      });

      for (const ef of [...preEngineFaults, ...postEngineFaults]) {
        addedLogs.push({
          run_token: cp.run_token,
          seat: j.seat,
          seat_role: j.role === 'panel' || j.role === 'reserve' ? 'panel' : 'alternate',
          judge_model: j.api_model,
          kind: 'enforcer_check',
          rule: 'KJV-ENGINE-FAULT',
          item: 'ENGINE_FAULT',
          cure_status: 'RECORD-ONLY',
          cure_reason: ef,
          at: new Date().toISOString(),
        });
      }

      if (conseqOn) {
        const conseq = applyJudgesLeftOutLayersConsequence({
          ledger: applied.ledger,
          deriveOpts: buildWaveBjDeriveSeatOptions(cp, applied.ledger),
          rounds: cp.rounds,
          checklist: cp.canonical_checklist,
          kjvMap: postHydrated.kjvMap,
          kjvCheckFn: postKjvCheck,
          engineFaults: postEngineFaults,
        });
        const rendered = renderSeatLedgerWithPhase2Extras(
          cp,
          j.seat,
          conseq.ledger,
          conseq.derived,
          j.phase2_judge_record ?? undefined,
          undefined,
          j.phase2_call1_sendback_pass,
          j.temp_layer_statements ?? null,
          applied.report,
          {
            notCountedMissingLayersLine: conseq.notCountedLine,
          },
        );
        addedLogs.push({
          run_token: cp.run_token,
          seat: j.seat,
          seat_role: j.role === 'panel' || j.role === 'reserve' ? 'panel' : 'alternate',
          judge_model: j.api_model,
          kind: 'sendback',
          rule: 'JUDGES-LAYERS-SENDBACK',
          item: applied.report.target_ids.join(',').slice(0, 200),
          cure_status: conseq.notEnteredItems.length > 0 ? 'NOT_ENTERED_NO_LAYERS' : callError ? 'ERROR' : 'FILLED',
          cure_reason:
            `targets=${applied.report.target_ids.length}, filled=${applied.report.filled_ids.length}, not_entered=${conseq.notEnteredItems.length}` +
            (resultMissing ? `, result_statement=${applied.ledger.result_statement ? 'given' : 'NOT GIVEN'}` : '') +
            (callError ? `, error=${callError.slice(0, 200)}` : '') +
            (conseq.notCountedLine ? ` | ${conseq.notCountedLine}` : ''),
          ...cutEnforcerLogPrompt(prompt),
          ...wholeLogReply(rawReply),
          at: new Date().toISOString(),
        });
        return {
          ...j,
          raw_text: rendered,
          verdict_ledger: conseq.ledger,
          derived_outcome: conseq.derived,
          verdict_tag: conseq.derived.verdict_tag,
          framework_verdict: conseq.derived.verdict_tag,
          defense_standing: conseq.derived.defense_standing,
          challenge_standing: conseq.derived.challenge_standing,
          conceded_links: conseq.derived.conceded_links,
          challenger_conceded_links: conseq.derived.challenger_conceded_links,
          engine_result_word: conseq.derived.result_word,
          layers_sendback: applied.report,
          not_counted_missing_layers_line: conseq.notCountedLine,
          conversation_messages: threadAfter,
        };
      }

      // HARD RULE (`WALL-17360 #5(b)`): when consequence switch is OFF, keep the judge's exact derived vote/standings 100% unchanged.
      const derived =
        j.derived_outcome || deriveSeatOutcome(applied.ledger, buildWaveBjDeriveSeatOptions(cp, applied.ledger));
      const rendered = renderSeatLedgerWithPhase2Extras(
        cp,
        j.seat,
        applied.ledger,
        derived,
        j.phase2_judge_record ?? undefined,
        undefined,
        j.phase2_call1_sendback_pass,
        j.temp_layer_statements ?? null,
        applied.report,
      );

      addedLogs.push({
        run_token: cp.run_token,
        seat: j.seat,
        seat_role: j.role === 'panel' || j.role === 'reserve' ? 'panel' : 'alternate',
        judge_model: j.api_model,
        kind: 'sendback',
        rule: 'JUDGES-LAYERS-SENDBACK',
        item: applied.report.target_ids.join(',').slice(0, 200),
        cure_status: callError
          ? 'ERROR'
          : applied.report.violations.length === 0
            ? 'FILLED'
            : 'VIOLATION_RECORDED',
        cure_reason:
          `targets=${applied.report.target_ids.length}, filled=${applied.report.filled_ids.length}, still_missing=${applied.report.still_missing_ids.length}` +
          (callError ? `, error=${callError.slice(0, 200)}` : ''),
        ...cutEnforcerLogPrompt(prompt),
        ...wholeLogReply(rawReply),
        at: new Date().toISOString(),
      });

      return {
        ...j,
        raw_text: rendered,
        verdict_ledger: applied.ledger,
        layers_sendback: applied.report,
        conversation_messages: threadAfter,
      };
    }),
  );

  return { updatedOutcomes, costs: addedCosts, logs: addedLogs, ranCount };
}

/**
 * Whole-debate clean-conversation second judging (`WALL-17653 #2(c)-(f)`, gated behind
 * `JUDGES_LEFT_OUT_LAYERS_CONSEQUENCE_ENABLED=true`): runs ONCE per seat that still has
 * >=1 unlayered ruling (`NOT ENTERED: NO LAYERS`) after its first layers send-back.
 * - Starts from a brand-new conversation (zero first-sheet content shown; distinct cache/conv key).
 * - Retries any failed/timed-out/unreadable LLM call ONCE; two failures -> NOT COMPLETE (no result word).
 * - Runs its own 1 layers send-back (second-judging wording, retry-once on failure).
 * - If 0 unlayered rulings remain -> second judging stands; first sheet stored strictly in dedicated
 *   `first_judging_sheet` field (NEVER inside `raw_text` / `verdict_raw`).
 * - If >=1 unlayered rulings STILL remain -> seat result is NOT COUNTED (`removed: true`,
 *   `not_counted_missing_layers: true`) with `"NOT COUNTED: <n> RULINGS WITHOUT LAYERS: ..."`.
 */
export async function runSecondJudgingForUnlayeredOutcomes(
  cp: DebateCheckpoint,
  outcomes: JudgeSeatOutcome[],
  transports: OrchestratorTransports,
  stagePrefix: string,
  stepDeadlineMs: number,
): Promise<{
  updatedOutcomes: JudgeSeatOutcome[];
  updatedDashboard: BadTestimonyDashboardState | undefined;
  costs: CallCostEntry[];
  logs: EnforcerLogEntry[];
  ranCount: number;
}> {
  const dashCfg = resolveBadTestimonyDashboardConfig(cp.request?.bad_testimony_dashboard);
  const twoCall = isPhase2TwoCallActive(dashCfg);
  const addedCosts: CallCostEntry[] = [];
  const addedLogs: EnforcerLogEntry[] = [];
  let ranCount = 0;

  const seatsNeedingSecond = outcomes.filter(
    j =>
      !j.removed &&
      !j.layers_sendback_held &&
      !j.second_judging_used &&
      countNotEnteredNoLayers(j.verdict_ledger) > 0,
  );
  if (seatsNeedingSecond.length === 0 && !hasPendingSecondJudgingTail(outcomes)) {
    return { updatedOutcomes: outcomes, updatedDashboard: cp.bad_testimony_dashboard, costs: [], logs: [], ranCount: 0 };
  }

  const hydratedJudgeKjv = await hydrateJudgesWholeVerseKjvMap(cp, cp.canonical_checklist, transports);
  const updatedSealedStmts: Record<string, JudgeStatementEntry[]> = {
    ...(cp.bad_testimony_dashboard?.phase2_sealed_statements || {}),
  };
  const updatedJudgeAcks: Record<string, JudgeAcknowledgmentItem[]> = {
    ...(cp.bad_testimony_dashboard?.phase2_judge_acknowledgments || {}),
  };
  let dashboardMutated = false;

  const cpForSecondBuild: DebateCheckpoint = {
    ...cp,
    request: {
      ...cp.request,
      judges_layers_rule: {
        ...(cp.request?.judges_layers_rule || {}),
        enabled: true,
        consequence_enabled: true,
      },
    },
  };

  // The layers send-back and the result of a second judging, once its sheet is whole.
  const finishSecondJudging = async (
    seatCp: DebateCheckpoint,
    j: JudgeSeatOutcome,
    firstSheet: string,
  ): Promise<JudgeSeatOutcome> => {
    // Attach first sheet in dedicated field (NEVER inside raw_text per WALL-17748 F4).
    const secondPrepared: JudgeSeatOutcome = {
      ...j,
      ...(j.second_judging_tail_pending ? { second_judging_tail_pending: false } : {}),
      layers_sendback: null,
      second_judging_used: true,
      first_judging_sheet: firstSheet,
    };
    const secondLayersRes = await runWaveBjLayersSendBackForOutcomes(
      seatCp,
      [secondPrepared],
      transports,
      `${stagePrefix}_SECOND_LAYERS_SENDBACK`,
      stepDeadlineMs,
      { isSecondJudging: true, consequenceEnabled: true },
    );
    for (const c of secondLayersRes.costs) addedCosts.push(c);
    for (const l of secondLayersRes.logs) addedLogs.push(l);
    let afterSecond = secondLayersRes.updatedOutcomes[0];

    if (afterSecond.layers_sendback_held) {
      return {
        ...afterSecond,
        second_judging_used: true,
        first_judging_sheet: firstSheet,
      };
    }

    const stillUnentered = countNotEnteredNoLayers(afterSecond.verdict_ledger);
    const derivedFinal =
      afterSecond.derived_outcome ||
      deriveSeatOutcome(afterSecond.verdict_ledger!, buildWaveBjDeriveSeatOptions(seatCp, afterSecond.verdict_ledger!));
    if (stillUnentered === 0) {
      const renderedStanding = renderSeatLedgerWithPhase2Extras(
        seatCp,
        afterSecond.seat,
        afterSecond.verdict_ledger!,
        derivedFinal,
        afterSecond.phase2_judge_record ?? undefined,
        undefined,
        afterSecond.phase2_call1_sendback_pass,
        afterSecond.temp_layer_statements ?? null,
        afterSecond.layers_sendback ?? null,
        {
          notCountedMissingLayersLine: null,
        },
      );
      addedLogs.push({
        run_token: cp.run_token,
        seat: j.seat,
        seat_role: j.role === 'panel' || j.role === 'reserve' ? 'panel' : 'alternate',
        judge_model: j.api_model,
        kind: 'sendback',
        rule: 'JUDGES-SECOND-JUDGING',
        item: 'COMPLETE',
        cure_status: 'SECOND_JUDGING_STANDS',
        cure_reason: 'Second judging completed with 0 unlayered rulings; first sheet preserved in dedicated field as NOT COUNTED.',
        at: new Date().toISOString(),
      });
      return {
        ...afterSecond,
        raw_text: renderedStanding,
        second_judging_used: true,
        first_judging_sheet: firstSheet,
        not_counted_missing_layers: false,
        not_counted_missing_layers_line: null,
      };
    }

    // >=1 rulings STILL without layers after second judging + send-back -> seat result NOT COUNTED.
    const notCountedLine =
      afterSecond.not_counted_missing_layers_line ||
      `NOT COUNTED: ${stillUnentered} RULINGS WITHOUT LAYERS`;
    const renderedNotCounted = renderSeatLedgerWithPhase2Extras(
      seatCp,
      afterSecond.seat,
      afterSecond.verdict_ledger!,
      derivedFinal,
      afterSecond.phase2_judge_record ?? undefined,
      undefined,
      afterSecond.phase2_call1_sendback_pass,
      afterSecond.temp_layer_statements ?? null,
      afterSecond.layers_sendback ?? null,
      {
        notCountedMissingLayersLine: notCountedLine,
      },
    );
    addedLogs.push({
      run_token: cp.run_token,
      seat: j.seat,
      seat_role: j.role === 'panel' || j.role === 'reserve' ? 'panel' : 'alternate',
      judge_model: j.api_model,
      kind: 'sendback',
      rule: 'JUDGES-SECOND-JUDGING',
      item: 'NOT_COUNTED',
      cure_status: 'NOT_COUNTED_MISSING_LAYERS',
      cure_reason: notCountedLine,
      at: new Date().toISOString(),
    });
    return {
      ...afterSecond,
      raw_text: renderedNotCounted,
      removed: true,
      not_counted_missing_layers: true,
      not_counted_missing_layers_line: notCountedLine,
      removed_reason: notCountedLine,
      second_judging_used: true,
      first_judging_sheet: firstSheet,
    };
  };

  const updatedOutcomes = await Promise.all(
    outcomes.map(async j => {
      if (!j.removed && j.second_judging_tail_pending === true) {
        ranCount++;
        return finishSecondJudging(cpForSecondBuild, j, String(j.first_judging_sheet || ''));
      }
      if (
        j.removed ||
        j.layers_sendback_held ||
        j.second_judging_used ||
        countNotEnteredNoLayers(j.verdict_ledger) === 0
      ) {
        return j;
      }
      ranCount++;
      const firstSheet = String(j.raw_text || '');
      const seatCfg = findSeatConfig(cp, j.seat) || {
        seat: j.seat,
        fam: j.fam,
        api_model: j.api_model,
      };
      const existingPe = cp.posture_exchanges?.[j.seat];
      const freshMsgs = buildSeatJudgeMessages(cpForSecondBuild, j.seat, existingPe, hydratedJudgeKjv?.kjvMap);
      const cacheKey2 = `${cp.run_token}:judge2:${j.seat}`;

      const callWithSingleRetry = async (
        callStage: string,
        msgsToSend: Array<{ role: string; content: string }>,
      ): Promise<{ ok: true; text: string; finishReason: string | null } | { ok: false; error: string }> => {
        let lastErr = '';
        for (let attempt = 1; attempt <= 2; attempt++) {
          const st = attempt === 1 ? callStage : `${callStage}_RETRY`;
          const t0 = Date.now();
          try {
            const r = await transports.llm.call({
              stage: st,
              seat: j.seat,
              fam: j.fam,
              model: j.api_model,
              max_tokens: seatMaxTokens(seatCfg),
              timeout_ms: PANEL_PRIMARY_CALL_TIMEOUT_MS,
              stepDeadlineMs,
              cache_key: cacheKey2,
              conv_id: cacheKey2,
              messages: msgsToSend,
            });
            addedCosts.push(toCallCostEntry(st, j.seat, j.api_model, r));
            const txt = String(r.text || '');
            if (txt.trim() && !isTruncatedFinishReason(r.finish_reason)) {
              return { ok: true, text: txt, finishReason: r.finish_reason ?? null };
            }
            lastErr = !txt.trim()
              ? 'empty second-judging reply'
              : `truncated second-judging reply (${String(r.finish_reason || 'length')})`;
          } catch (err) {
            lastErr = err instanceof Error ? err.message : String(err);
            addedCosts.push(toFailedCallCostEntry(st, j.seat, j.api_model, Date.now() - t0, lastErr));
          }
        }
        return { ok: false, error: lastErr || 'second judging call failed twice' };
      };

      let gradeReplyText = '';
      let gradeFinishReason: string | null = null;
      let threadBeforeGrade = freshMsgs;
      let seatCp: DebateCheckpoint = cpForSecondBuild;
      let secondCall1Stmt: JudgeStatementEntry[] | null = null;
      let secondCall1Ack: JudgeAcknowledgmentItem[] | null = null;
      let partsOutcome: JudgeSeatOutcome | null = null;

      const seatCpWithCall1 = (stmt: JudgeStatementEntry[], ack: JudgeAcknowledgmentItem[]): DebateCheckpoint =>
        cpForSecondBuild.bad_testimony_dashboard
          ? {
              ...cpForSecondBuild,
              bad_testimony_dashboard: {
                ...cpForSecondBuild.bad_testimony_dashboard,
                phase2_sealed_statements: {
                  ...(cpForSecondBuild.bad_testimony_dashboard.phase2_sealed_statements || {}),
                  [j.seat]: stmt,
                },
                phase2_judge_acknowledgments: {
                  ...(cpForSecondBuild.bad_testimony_dashboard.phase2_judge_acknowledgments || {}),
                  [j.seat]: ack,
                },
              },
            }
          : cpForSecondBuild;
      const secondCall2Prompt = (stmt: JudgeStatementEntry[], sheetInParts = false): string =>
        buildPhase2JudgeCall2UserPrompt(stmt, {
          ...dashCfg,
          sheetInParts,
          judgesLayersRuleEnabled: true,
          judgesLeftOutLayersConsequenceEnabled: true,
          ...keystoneBlockOf(cp),
          ...rowsLaidOf(cp),
          ...classRulesFor(cp),
        });

      if (j.second_sheet_parts) {
        const { state, statement, acknowledgment } = j.second_sheet_parts;
        secondCall1Stmt = statement;
        secondCall1Ack = acknowledgment;
        seatCp = seatCpWithCall1(statement, acknowledgment);
        const step = await runSheetPartsStep(seatCp, j, seatCfg, transports, state, {
          stage: `${stagePrefix}_SECOND_CALL2`,
          convKey: cacheKey2,
          call2Prompt: secondCall2Prompt(statement, true),
          stepDeadlineMs,
        });
        addedCosts.push(...step.costs);
        addedLogs.push(...step.logs);
        if (step.failed) {
          const heldReason = `NOT COMPLETE: second judging failed (${step.failed.slice(0, 180)})`;
          return {
            ...j,
            second_sheet_parts: null,
            removed: true,
            layers_sendback_held: true,
            not_counted_missing_layers: false,
            not_counted_missing_layers_line: null,
            framework_verdict: 'UNKNOWN',
            verdict_tag: 'UNKNOWN',
            engine_result_word: null,
            derived_outcome: null,
            raw_text: heldReason,
            second_judging_used: true,
            first_judging_sheet: firstSheet,
            failed_stage: `${stagePrefix}_SECOND_CALL2`,
            removed_reason: heldReason,
          };
        }
        if (!step.outcome) return { ...j, second_sheet_parts: { state: step.state, statement, acknowledgment } };
        partsOutcome = step.outcome;
      } else if (twoCall) {
        const c1 = await callWithSingleRetry(`${stagePrefix}_SECOND_CALL1`, freshMsgs);
        if (!c1.ok) {
          const heldReason = `NOT COMPLETE: second judging Call 1 failed twice (${c1.error.slice(0, 180)})`;
          addedLogs.push({
            run_token: cp.run_token,
            seat: j.seat,
            seat_role: j.role === 'panel' || j.role === 'reserve' ? 'panel' : 'alternate',
            judge_model: j.api_model,
            kind: 'sendback',
            rule: 'JUDGES-SECOND-JUDGING',
            item: 'CALL1',
            cure_status: 'NOT_COMPLETE',
            cure_reason: heldReason,
            reply_error: c1.error,
            at: new Date().toISOString(),
          });
          return {
            ...j,
            removed: true,
            layers_sendback_held: true,
            not_counted_missing_layers: false,
            not_counted_missing_layers_line: null,
            framework_verdict: 'UNKNOWN',
            verdict_tag: 'UNKNOWN',
            engine_result_word: null,
            derived_outcome: null,
            raw_text: heldReason,
            second_judging_used: true,
            first_judging_sheet: firstSheet,
            failed_stage: `${stagePrefix}_SECOND_CALL1`,
            removed_reason: heldReason,
          };
        }
        const parsedC1 = parseCall1AckAndStatementJson(c1.text);
        const sealedStmt = parsedC1?.statement || [];
        const parsedAck = parsedC1?.dashboard_acknowledgment || [];
        secondCall1Stmt = sealedStmt;
        secondCall1Ack = parsedAck;
        seatCp = seatCpWithCall1(sealedStmt, parsedAck);
        const secondParts = newSheetParts(seatCp, j.api_model, [...freshMsgs, { role: 'assistant', content: c1.text }]);
        if (secondParts) {
          // The parts are asked for in further steps; until they are joined, the first sheet stays as it is.
          return { ...j, second_sheet_parts: { state: secondParts, statement: sealedStmt, acknowledgment: parsedAck } };
        }
        const call2Prompt = secondCall2Prompt(sealedStmt);
        threadBeforeGrade = [...freshMsgs, { role: 'assistant', content: c1.text }, { role: 'user', content: call2Prompt }];
        const c2 = await callWithSingleRetry(`${stagePrefix}_SECOND_CALL2`, threadBeforeGrade);
        if (!c2.ok) {
          const heldReason = `NOT COMPLETE: second judging Call 2 failed twice (${c2.error.slice(0, 180)})`;
          addedLogs.push({
            run_token: cp.run_token,
            seat: j.seat,
            seat_role: j.role === 'panel' || j.role === 'reserve' ? 'panel' : 'alternate',
            judge_model: j.api_model,
            kind: 'sendback',
            rule: 'JUDGES-SECOND-JUDGING',
            item: 'CALL2',
            cure_status: 'NOT_COMPLETE',
            cure_reason: heldReason,
            reply_error: c2.error,
            at: new Date().toISOString(),
          });
          return {
            ...j,
            removed: true,
            layers_sendback_held: true,
            not_counted_missing_layers: false,
            not_counted_missing_layers_line: null,
            framework_verdict: 'UNKNOWN',
            verdict_tag: 'UNKNOWN',
            engine_result_word: null,
            derived_outcome: null,
            raw_text: heldReason,
            second_judging_used: true,
            first_judging_sheet: firstSheet,
            failed_stage: `${stagePrefix}_SECOND_CALL2`,
            removed_reason: heldReason,
          };
        }
        gradeReplyText = c2.text;
        gradeFinishReason = c2.finishReason;
      } else {
        const cOne = await callWithSingleRetry(`${stagePrefix}_SECOND_JUDGING`, freshMsgs);
        if (!cOne.ok) {
          const heldReason = `NOT COMPLETE: second judging call failed twice (${cOne.error.slice(0, 180)})`;
          addedLogs.push({
            run_token: cp.run_token,
            seat: j.seat,
            seat_role: j.role === 'panel' || j.role === 'reserve' ? 'panel' : 'alternate',
            judge_model: j.api_model,
            kind: 'sendback',
            rule: 'JUDGES-SECOND-JUDGING',
            item: 'ONE_CALL',
            cure_status: 'NOT_COMPLETE',
            cure_reason: heldReason,
            reply_error: cOne.error,
            at: new Date().toISOString(),
          });
          return {
            ...j,
            removed: true,
            layers_sendback_held: true,
            not_counted_missing_layers: false,
            not_counted_missing_layers_line: null,
            framework_verdict: 'UNKNOWN',
            verdict_tag: 'UNKNOWN',
            engine_result_word: null,
            derived_outcome: null,
            raw_text: heldReason,
            second_judging_used: true,
            first_judging_sheet: firstSheet,
            failed_stage: `${stagePrefix}_SECOND_JUDGING`,
            removed_reason: heldReason,
          };
        }
        gradeReplyText = cOne.text;
        gradeFinishReason = cOne.finishReason;
      }

      const eval2 = partsOutcome
        ? null
        : await parseAndValidateWaveBjPass1(
            seatCp,
            seatCfg,
            j.role,
            gradeReplyText,
            threadBeforeGrade,
            transports,
            `${stagePrefix}_SECOND`,
            gradeFinishReason,
            addedCosts,
            stepDeadlineMs,
          );
      for (const l of eval2?.logs ?? []) addedLogs.push(l);
      let secondOutcome: JudgeSeatOutcome | null =
        partsOutcome ?? (eval2?.mode === 'wave_bj' && eval2.ok ? eval2.outcome : null);
      let parseFailDetail =
        !secondOutcome && eval2?.mode === 'wave_bj' && !eval2.ok ? String(eval2.reason || 'unreadable VerdictLedger') : '';

      // WALL-17748 F3 + WALL-17751 #1 + WALL-17755 #5: when 2nd judging reply is unreadable,
      // retry ONCE; if still unreadable, mark NOT COMPLETE with its own reason and NO result word
      // (HELD/BROKEN), treated as a failed judge rather than left-out layers.
      if (!secondOutcome) {
        const retryStage = `${stagePrefix}_SECOND_PARSE_RETRY`;
        const rt0 = Date.now();
        try {
          const retryRes = await transports.llm.call({
            stage: retryStage,
            seat: j.seat,
            fam: j.fam,
            model: j.api_model,
            max_tokens: seatMaxTokens(seatCfg),
            timeout_ms: PANEL_PRIMARY_CALL_TIMEOUT_MS,
            stepDeadlineMs,
            cache_key: cacheKey2,
            conv_id: cacheKey2,
            messages: threadBeforeGrade,
          });
          addedCosts.push(toCallCostEntry(retryStage, j.seat, j.api_model, retryRes));
          const retryTxt = String(retryRes.text || '');
          if (retryTxt.trim() && !isTruncatedFinishReason(retryRes.finish_reason)) {
            const evalRetry = await parseAndValidateWaveBjPass1(
              seatCp,
              seatCfg,
              j.role,
              retryTxt,
              threadBeforeGrade,
              transports,
              retryStage,
              retryRes.finish_reason ?? null,
              addedCosts,
              stepDeadlineMs,
            );
            for (const l of evalRetry.logs) addedLogs.push(l);
            if (evalRetry.mode === 'wave_bj' && evalRetry.ok) {
              secondOutcome = evalRetry.outcome;
            } else if (evalRetry.mode === 'wave_bj' && !evalRetry.ok) {
              parseFailDetail = String(evalRetry.reason || parseFailDetail || 'unreadable VerdictLedger');
            }
          } else {
            parseFailDetail = !retryTxt.trim()
              ? 'empty second-judging retry reply'
              : `truncated second-judging retry reply (${String(retryRes.finish_reason || 'length')})`;
          }
        } catch (err) {
          const errMsg = err instanceof Error ? err.message : String(err);
          addedCosts.push(toFailedCallCostEntry(retryStage, j.seat, j.api_model, Date.now() - rt0, errMsg));
          parseFailDetail = errMsg;
        }
      }

      if (!secondOutcome) {
        const notCompleteReason = `NOT COMPLETE: second judging reply unreadable after retry (${(parseFailDetail || 'no readable VerdictLedger').slice(0, 180)})`;
        addedLogs.push({
          run_token: cp.run_token,
          seat: j.seat,
          seat_role: j.role === 'panel' || j.role === 'reserve' ? 'panel' : 'alternate',
          judge_model: j.api_model,
          kind: 'sendback',
          rule: 'JUDGES-SECOND-JUDGING',
          item: 'UNREADABLE_REPLY',
          cure_status: 'NOT_COMPLETE',
          cure_reason: notCompleteReason,
          reply_error: parseFailDetail || 'unreadable VerdictLedger',
          at: new Date().toISOString(),
        });
        return {
          ...j,
          removed: true,
          parse_failed: true,
          layers_sendback_held: true,
          not_counted_missing_layers: false,
          not_counted_missing_layers_line: null,
          framework_verdict: 'UNKNOWN',
          verdict_tag: 'UNKNOWN',
          engine_result_word: null,
          derived_outcome: null,
          raw_text: notCompleteReason,
          second_judging_used: true,
          first_judging_sheet: firstSheet,
          failed_stage: `${stagePrefix}_SECOND_PARSE_RETRY`,
          removed_reason: notCompleteReason,
        };
      }

      if (twoCall && secondCall1Stmt !== null && secondCall1Ack !== null) {
        updatedSealedStmts[j.seat] = secondCall1Stmt;
        updatedJudgeAcks[j.seat] = secondCall1Ack;
        dashboardMutated = true;
        secondOutcome = {
          ...secondOutcome,
          second_judging_used: true,
          judge_statement: secondCall1Stmt,
          verdict_ledger: secondOutcome.verdict_ledger
            ? {
                ...secondOutcome.verdict_ledger,
                statement: secondCall1Stmt,
                dashboard_acknowledgment: secondCall1Ack,
              }
            : secondOutcome.verdict_ledger,
        };
      } else {
        secondOutcome = {
          ...secondOutcome,
          second_judging_used: true,
        };
      }

      if (Array.isArray(secondOutcome.step2_pending_defects) && secondOutcome.step2_pending_defects.length > 0) {
        const s2Retry = await runWaveBjStep2RetryInFreshStep(
          seatCp,
          [secondOutcome],
          transports,
          `${stagePrefix}_SECOND`,
          stepDeadlineMs,
        );
        for (const c of s2Retry.costs) addedCosts.push(c);
        for (const l of s2Retry.logs) addedLogs.push(l);
        secondOutcome = s2Retry.updatedOutcomes[0];
        if (!secondOutcome || secondOutcome.removed || !secondOutcome.verdict_ledger) {
          const detail = String(secondOutcome?.removed_reason || 'Step 2 retry failed').slice(0, 180);
          const notCompleteReason = `NOT COMPLETE: second judging failed Step 2 retry (${detail})`;
          addedLogs.push({
            run_token: cp.run_token,
            seat: j.seat,
            seat_role: j.role === 'panel' || j.role === 'reserve' ? 'panel' : 'alternate',
            judge_model: j.api_model,
            kind: 'sendback',
            rule: 'JUDGES-SECOND-JUDGING',
            item: 'STEP2_RETRY',
            cure_status: 'NOT_COMPLETE',
            cure_reason: notCompleteReason,
            reply_error: detail,
            at: new Date().toISOString(),
          });
          return {
            ...(secondOutcome || j),
            removed: true,
            layers_sendback_held: true,
            not_counted_missing_layers: false,
            not_counted_missing_layers_line: null,
            framework_verdict: 'UNKNOWN',
            verdict_tag: 'UNKNOWN',
            engine_result_word: null,
            derived_outcome: null,
            raw_text: notCompleteReason,
            second_judging_used: true,
            first_judging_sheet: firstSheet,
            failed_stage: `${stagePrefix}_SECOND_STEP2_RETRY`,
            removed_reason: notCompleteReason,
          };
        }
      }

      // Unfinished sheet (`WALL-18227`): the second sheet's ungraded items are asked for in a step of their own;
      // its layers send-back runs after that, when this step is entered again.
      if (needsUnfinishedSheetAsk(seatCp, secondOutcome)) {
        return {
          ...secondOutcome,
          second_judging_used: true,
          second_judging_tail_pending: true,
          first_judging_sheet: firstSheet,
        };
      }

      return finishSecondJudging(seatCp, { ...secondOutcome, second_judging_used: true }, firstSheet);
    }),
  );

  const updatedDashboard: BadTestimonyDashboardState | undefined =
    dashboardMutated && cp.bad_testimony_dashboard
      ? {
          ...cp.bad_testimony_dashboard,
          phase2_sealed_statements: updatedSealedStmts,
          phase2_judge_acknowledgments: updatedJudgeAcks,
        }
      : cp.bad_testimony_dashboard;

  return { updatedOutcomes, updatedDashboard, costs: addedCosts, logs: addedLogs, ranCount };
}

/** A seat with a readable sheet that still has items of the shared checklist without a grade, not yet asked. */
function needsUnfinishedSheetAsk(cp: DebateCheckpoint, j: JudgeSeatOutcome): boolean {
  if (!unfinishedSheetNotCountedEnabled()) return false;
  if (j.removed || !j.verdict_ledger || j.unfinished_sheet?.status === 'DONE') return false;
  if (Array.isArray(j.step2_pending_defects) && j.step2_pending_defects.length > 0) return false;
  const checklist = cp.canonical_checklist || extractCanonicalChecklist(cp.rounds);
  return findUngradedChecklistItems(j.verdict_ledger, checklist).length > 0;
}

function hasPendingSecondJudgingTail(outcomes: JudgeSeatOutcome[]): boolean {
  return (outcomes || []).some(
    j => !j.removed && (j.second_judging_tail_pending === true || Boolean(j.second_sheet_parts)),
  );
}

/**
 * Unfinished sheet (`WALL-18227`, draft 3 section 2): asks each judge whose sheet still has ungraded items
 * ONE further time, for those items only. An item still without a grade makes the sheet NOT COUNTED. A call
 * with no reply is left for one further step (`RETRY_CALL`); a second such failure is a failed judge.
 */
export async function runUnfinishedSheetAskForOutcomes(
  cp: DebateCheckpoint,
  outcomes: JudgeSeatOutcome[],
  transports: OrchestratorTransports,
  stageLabel: string,
  stepDeadlineMs: number,
): Promise<{
  updatedOutcomes: JudgeSeatOutcome[];
  costs: CallCostEntry[];
  logs: EnforcerLogEntry[];
}> {
  const dashCfg = resolveBadTestimonyDashboardConfig(cp.request?.bad_testimony_dashboard);
  const phase2Active = isPhase2JudgesActive(dashCfg);
  const n5Active = dashCfg.violationStatementsEnabled && dashCfg.statementHeldAgainstGradesEnabled;
  const checklist = cp.canonical_checklist || extractCanonicalChecklist(cp.rounds);
  const costs: CallCostEntry[] = [];
  const logs: EnforcerLogEntry[] = [];

  const updatedOutcomes = await Promise.all(
    outcomes.map(async (j): Promise<JudgeSeatOutcome> => {
      if (!j.verdict_ledger || !needsUnfinishedSheetAsk(cp, j)) return j;
      const asked = findUngradedChecklistItems(j.verdict_ledger, checklist);
      const askedIds = asked.map(a => a.id);
      // A sheet given in parts had its one further ask with the part: no call is made here.
      const askedInParts = j.unfinished_sheet?.status === 'ASKED_IN_PARTS';
      const isRetry = j.unfinished_sheet?.status === 'RETRY_CALL';
      const callStage = isRetry ? `${stageLabel}_RETRY` : stageLabel;
      const seatCfg = findSeatConfig(cp, j.seat) || null;
      const prompt = buildUnfinishedSheetUserPrompt(asked, phase2Active, n5Active);
      const baseThread = Array.isArray(j.conversation_messages) ? [...j.conversation_messages] : [];
      const msgs = [...baseThread, { role: 'user', content: prompt }];
      const convKey = `${cp.run_token}:${j.second_judging_used ? 'judge2' : 'judge'}:${j.seat}`;
      const t0 = Date.now();
      let rawReply = '';
      let callError: string | null = null;
      if (!askedInParts) try {
        const res = await transports.llm.call({
          stage: callStage,
          seat: j.seat,
          fam: j.fam,
          model: j.api_model,
          max_tokens: seatMaxTokens(seatCfg),
          timeout_ms: PANEL_CALL_TIMEOUT_MS,
          stepDeadlineMs,
          cache_key: convKey,
          conv_id: convKey,
          messages: msgs,
        });
        costs.push(toCallCostEntry(callStage, j.seat, j.api_model, res));
        rawReply = String(res.text || '');
        if (!rawReply.trim()) callError = 'empty reply';
      } catch (err) {
        callError = err instanceof Error ? err.message : String(err);
        costs.push(toFailedCallCostEntry(callStage, j.seat, j.api_model, Date.now() - t0, callError));
      }

      const pushLog = (
        cure_status: string,
        cure_reason: string,
        extra: Partial<EnforcerLogEntry> = wholeLogReply(rawReply),
      ): void => {
        logs.push({
          run_token: cp.run_token,
          seat: j.seat,
          seat_role: j.role === 'panel' || j.role === 'reserve' ? 'panel' : 'alternate',
          judge_model: j.api_model,
          kind: 'sendback',
          rule: 'UNFINISHED-SHEET',
          item: askedIds.join(',').slice(0, 200),
          cure_status,
          cure_reason,
          ...(askedInParts ? {} : cutEnforcerLogPrompt(prompt)),
          ...extra,
          at: new Date().toISOString(),
        });
      };

      if (callError !== null) {
        const report: UnfinishedSheetReport = {
          status: isRetry ? 'DONE' : 'RETRY_CALL',
          asked_ids: askedIds,
          filled_ids: [],
          still_missing_ids: askedIds,
          call_error: callError,
        };
        if (!isRetry) {
          pushLog('NO_REPLY_ASK_AGAIN', `The call gave no reply and is made once more in a further step: ${callError}`, {
            reply_error: callError,
          });
          return { ...j, unfinished_sheet: report };
        }
        const failedReason = `NOT COMPLETE: unfinished sheet call failed twice (${callError.slice(0, 180)})`;
        pushLog('NOT_COMPLETE', failedReason, { reply_error: callError });
        return {
          ...j,
          removed: true,
          framework_verdict: 'UNKNOWN',
          verdict_tag: 'UNKNOWN',
          engine_result_word: null,
          derived_outcome: null,
          raw_text: failedReason,
          first_judging_sheet: j.first_judging_sheet || String(j.raw_text || ''),
          failed_stage: callStage,
          removed_reason: failedReason,
          unfinished_sheet: report,
          second_judging_tail_pending: false,
        };
      }

      const applied = askedInParts
        ? { ledger: j.verdict_ledger, filled: [], still_missing: asked, reply_note: j.unfinished_sheet?.reply_note ?? null }
        : applyUnfinishedSheetReply({ ledger: j.verdict_ledger, checklist, asked, rawReply });
      const ledger = applied.ledger;
      const missing = applied.still_missing;
      const notCountedLine = missing.length > 0 ? buildUnfinishedSheetNotCountedLine(missing) : null;
      const report: UnfinishedSheetReport = {
        status: 'DONE',
        asked_ids: askedIds,
        filled_ids: applied.filled.map(f => f.id),
        still_missing_ids: missing.map(m => m.id),
        reply_note: applied.reply_note,
        raw_reply: rawReply,
        ...(askedInParts
          ? {
              asked_ids: j.unfinished_sheet!.asked_ids,
              filled_ids: j.unfinished_sheet!.filled_ids,
              raw_reply: j.unfinished_sheet!.raw_reply,
            }
          : {}),
      };

      // Faults of form are not missing items. A whole sheet is checked again and its faults are handled as today.
      const answerDefects = (j.phase2_unresolved_step2_defects || []).filter(
        d => d.phase2_part === 'B3' || d.phase2_part === 'S4',
      );
      let unresolved = j.phase2_unresolved_step2_defects;
      let formFaultReason: string | null = null;
      if (!notCountedLine) {
        const hydrated = await hydrateWaveBjKjvMap(cp, [ledger], transports);
        const val = validateJudgeLedger(ledger, cp.rounds, buildWaveBjKjvCheckFn(cp, hydrated), checklist, {
          checkStandsKjv: phase2Active,
          requireAllChecklistItems: true,
          kjvTextByRef: hydrated.kjvMap,
        });
        for (const ef of [...hydrated.engineFaults, ...(val.engine_faults || [])]) {
          logs.push({
            run_token: cp.run_token,
            seat: j.seat,
            seat_role: j.role === 'panel' || j.role === 'reserve' ? 'panel' : 'alternate',
            judge_model: j.api_model,
            kind: 'enforcer_check',
            rule: 'KJV-ENGINE-FAULT',
            item: 'ENGINE_FAULT',
            cure_status: 'RECORD-ONLY',
            cure_reason: ef,
            at: new Date().toISOString(),
          });
        }
        const weighFirst = val.defects.filter(d => isWeighFirstFormDefect(d));
        if (weighFirst.length > 0) stampUnresolvedWeighFirstLacks(ledger, weighFirst);
        const formDefects = val.defects.filter(d => !isWeighFirstFormDefect(d) && !isUndecidedPressesReturnDefect(d));
        if (dashCfg.violationStatementsEnabled) {
          const charged = new Set([
            ...askedIds,
            ...(j.phase2_unresolved_step2_defects || []).map(d => String(d.item_id).trim().toUpperCase()),
          ]);
          unresolved = [
            ...answerDefects,
            ...formDefects.filter(d => charged.has(String(d.item_id).trim().toUpperCase())),
          ];
        } else {
          unresolved = [...answerDefects, ...formDefects];
          if (unresolved.length > 0) {
            formFaultReason = `STEP2_VALIDATION_FAILED: ${unresolved.map(d => `${d.item_id}[${d.code}]`).join(', ')}`;
          }
        }
      }

      const derived = deriveSeatOutcome(ledger, buildWaveBjDeriveSeatOptions(cp, ledger));
      const rendered = renderSeatLedgerWithPhase2Extras(
        cp,
        j.seat,
        ledger,
        derived,
        j.phase2_judge_record ?? undefined,
        undefined,
        j.phase2_call1_sendback_pass,
        j.temp_layer_statements ?? null,
        j.layers_sendback ?? null,
        {
          notCountedMissingLayersLine: notCountedLine,
          unfinishedSheetReplyNote: applied.reply_note,
        },
      );
      pushLog(
        notCountedLine ? 'NOT_COUNTED_UNFINISHED_SHEET' : formFaultReason ? 'DISQUALIFIED' : 'FILLED',
        `asked=${asked.length}, filled=${applied.filled.length}, still_missing=${missing.length}` +
          (notCountedLine || formFaultReason ? ` | ${notCountedLine || formFaultReason}` : ''),
      );
      return {
        ...j,
        raw_text: rendered,
        verdict_ledger: ledger,
        derived_outcome: derived,
        verdict_tag: derived.verdict_tag,
        framework_verdict: derived.verdict_tag,
        defense_standing: derived.defense_standing,
        challenge_standing: derived.challenge_standing,
        conceded_links: derived.conceded_links,
        challenger_conceded_links: derived.challenger_conceded_links,
        engine_result_word: derived.result_word,
        drv_uncured: (unresolved || []).length,
        phase2_unresolved_step2_defects: unresolved,
        conversation_messages: askedInParts ? baseThread : [...msgs, { role: 'assistant', content: rawReply }],
        unfinished_sheet: report,
        ...(notCountedLine
          ? {
              removed: true,
              not_counted_unfinished_sheet: true,
              not_counted_unfinished_sheet_line: notCountedLine,
              verdict_tag: 'UNPARSED',
              framework_verdict: 'UNPARSED',
              defense_standing: 'UNPARSED',
              challenge_standing: 'UNPARSED',
              engine_result_word: null,
              removed_reason: notCountedLine,
              second_judging_tail_pending: false,
            }
          : formFaultReason
            ? {
                removed: true,
                parse_failed: true,
                verdict_tag: 'UNPARSED',
                framework_verdict: 'UNPARSED',
                defense_standing: 'UNPARSED',
                challenge_standing: 'UNPARSED',
                engine_result_word: null,
                removed_reason: formFaultReason,
                second_judging_tail_pending: false,
              }
            : {}),
      };
    }),
  );
  return { updatedOutcomes, costs, logs };
}

/**
 * `PANEL_UNFINISHED_SHEET` (`UNFINISHED_SHEET_NOT_COUNTED_ENABLED`, default OFF): its own step, directly after
 * the present send-back and before the statement, layers and enforcer steps.
 */
export async function stagePanelUnfinishedSheet(
  cp: DebateCheckpoint,
  transports: OrchestratorTransports,
): Promise<DebateCheckpoint> {
  const res = await runUnfinishedSheetAskForOutcomes(
    cp,
    cp.panel_judgments,
    transports,
    'PANEL_UNFINISHED_SHEET',
    Date.now() + PANEL_RESERVE_SUB_STEP_BUDGET_MS,
  );
  return {
    ...cp,
    panel_judgments: res.updatedOutcomes,
    call_costs: [...cp.call_costs, ...res.costs],
    enforcer_log: [...cp.enforcer_log, ...res.logs],
    stage_cursor: res.updatedOutcomes.some(j => needsUnfinishedSheetAsk(cp, j))
      ? 'PANEL_UNFINISHED_SHEET'
      : res.updatedOutcomes.some(j => j.second_judging_used === true || Boolean(j.second_sheet_parts))
        ? 'PANEL_LAYERS_SECOND_JUDGING'
        : 'PANEL_CURING',
  };
}

/** An answer to a concede given again: its layers, and its statement, as in the first reply (Wall 19282, 8); the statement of an OVERRIDE too, by the repair of Wall 19520 A 1. */
const concedeAnswerIsWhole = (ca: JudgeConcedeAnswer): boolean =>
  hasValidDecisionLayers(ca.layers, true) && !(decisionStatementsEnabled() && (ca.answer === 'AGREE' || concedeRepairsEnabled()) && !statementOf(ca));

const dashN5Active = (cp: DebateCheckpoint): boolean => {
  const cfg = resolveBadTestimonyDashboardConfig(cp.request?.bad_testimony_dashboard);
  return cfg.violationStatementsEnabled && cfg.statementHeldAgainstGradesEnabled;
};

/**
 * Each judge who holds a concede is shown, once, the grounds that both approvers found shown against it, and answers
 * again (Wall 19359 B 2, 19363 A 2, 19376 B 1). An answer that is not whole leaves the first as it was.
 */
async function showApprovedGrounds(cp: DebateCheckpoint, transports: OrchestratorTransports): Promise<DebateCheckpoint> {
  const dash = cp.bad_testimony_dashboard;
  const approved = approvedGroundsOf(cp);
  const costs: CallCostEntry[] = [];
  const logs: EnforcerLogEntry[] = [];
  const stepDeadlineMs = Date.now() + PANEL_RESERVE_SUB_STEP_BUDGET_MS;
  const checklist = cp.canonical_checklist || extractCanonicalChecklist(cp.rounds);
  const stage = 'PANEL_APPROVED_GROUND';
  const idUp = (s: unknown): string => linkIdOf({ id: s });
  const each = <T extends JudgeSeatOutcome>(list: T[] | undefined): Promise<T[]> => Promise.all(
    (list || []).map(async (j): Promise<T> => {
      const grounds = groundsToShow(j, approved, dash);
      if (grounds.length === 0) return j;
      const seen: T = { ...j, approved_grounds_shown: [...(j.approved_grounds_shown || []), ...grounds.map(approvedKey)] };
      const links = [...new Set(grounds.map(g => g.link_id))];
      const prompt = buildApprovedGroundPrompt(grounds, dashN5Active(cp));
      const messages = [...(j.conversation_messages || []), { role: 'user', content: prompt }];
      const log = (cure_status: string, cure_reason: string, reply = ''): void => {
        logs.push({
          run_token: cp.run_token, seat: j.seat, seat_role: j.role === 'panel' || j.role === 'reserve' ? 'panel' : 'alternate', judge_model: j.api_model,
          kind: 'sendback', rule: 'E-APPROVED-GROUND', item: links.join(','), cure_status, cure_reason,
          ...cutEnforcerLogPrompt(prompt), ...wholeLogReply(reply), at: new Date().toISOString(),
        });
      };
      const convKey = `${cp.run_token}:${j.second_judging_used ? 'judge2' : 'judge'}:${j.seat}`;
      const ask = async (at: string, thread: JudgeSeatOutcome['conversation_messages']): Promise<string> => {
        const t0 = Date.now();
        try {
          const res = await transports.llm.call({
            stage: at, seat: j.seat, fam: j.fam, model: j.api_model, max_tokens: seatMaxTokens(findSeatConfig(cp, j.seat) || null),
            timeout_ms: 420_000, stepDeadlineMs, cache_key: convKey, conv_id: convKey, messages: thread as LlmCallRequest['messages'],
          });
          costs.push(toCallCostEntry(at, j.seat, j.api_model, res));
          return res.text;
        } catch (err) {
          costs.push(toFailedCallCostEntry(at, j.seat, j.api_model, Date.now() - t0, err instanceof Error ? err.message : String(err)));
          throw err;
        }
      };
      let text: string;
      try {
        text = await ask(stage, messages);
      } catch (err) {
        log('ERROR', `No answer came, the first answer stands: ${err instanceof Error ? err.message : String(err)}`);
        return seen;
      }
      const before = j.verdict_ledger!;
      let obj = extractDashboardJsonObject(text);
      let thread = [...messages, { role: 'assistant', content: text }];
      const l4Fits = (l: { l4?: string } | null | undefined): boolean => String(l?.l4 || '').trim().length <= JUDGE_L4_MAX_CHARS;
      const answersIn = (o: Record<string, unknown> | null): JudgeConcedeAnswer[] =>
        (parseConcedeAnswersArray(o?.concede_answers) || []).filter(ca => links.includes(idUp(ca.id)));
      /** An OVERRIDE is whole with each of its items: one that lacks its layers does not take the place of the first answer (Wall 19528, BUG-CR-2 b). */
      const itemsWhole = (ca: JudgeConcedeAnswer): boolean =>
        ca.answer !== 'OVERRIDE' || ((ca.counts || []).length > 0 && ca.counts!.every(it => hasValidDecisionLayers(it.layers, true) && l4Fits(it.layers)));
      const wholeIn = (o: Record<string, unknown> | null): JudgeConcedeAnswer[] => answersIn(o).filter(ca => concedeAnswerIsWhole(ca) && l4Fits(ca.layers) && itemsWhole(ca));
      const gradeIn = (o: Record<string, unknown> | null, id: string): Record<string, unknown> | undefined =>
        (Array.isArray(o?.links) ? (o!.links as Array<Record<string, unknown> | null>) : []).find(l => linkIdOf(l) === id) || undefined;
      const readGrade = (l: Record<string, unknown> | undefined): string | undefined => {
        if (!l) return undefined;
        const read = parseJudgeLedgerJson(JSON.stringify({ links: [l], answer_checks: [], collisions: [] }), checklist, { noDefaultGradeOnInvalid: true })?.links.find(x => idUp(x.id) === linkIdOf(l))?.status;
        return read === 'UNREADABLE' ? undefined : read;
      };
      const saysWhy = (l: Record<string, unknown>): boolean => !decisionStatementsEnabled() || Boolean(statementOf(l) || reasonAsStatement(l.status ?? l.grade, l.reason));
      /** What the new grade of a link lacks: a grade that can be read, its layers and links, and its statement (Wall 19520 A 2 and 3). */
      const gradeLacks = (l: Record<string, unknown> | undefined, id: string): string[] => {
        if (!l) return [`LINK ${id}: the grade of the link is missing.`];
        const ly = parseLayersRecord(l.layers);
        return [
          ...(readGrade(l) ? [] : [`LINK ${id}: the grade of the link cannot be read.`]),
          ...(hasValidDecisionLayers(ly, true) && saysWhy(l) ? [] : [`LINK ${id}: the grade of the link is missing required \`layers\`, \`links\` or \`statement\`.`]),
          ...(l4Fits(ly) ? [] : [`LINK ${id}: the \`l4\` of the grade is longer than ${JUDGE_L4_MAX_CHARS} characters.`]),
        ];
      };
      const lacksOf = (o: Record<string, unknown> | null, id: string): string[] => {
        const ca = answersIn(o).find(x => idUp(x.id) === id);
        if (!ca) return [`LINK ${id}: no answer, AGREE or OVERRIDE, was read.`];
        const grade = gradeIn(o, id);
        return [
          ...(l4Fits(ca.layers) ? [] : [`LINK ${id}: the \`l4\` of the answer is longer than ${JUDGE_L4_MAX_CHARS} characters.`]),
          ...(concedeAnswerIsWhole(ca) ? [] : [`LINK ${id}: the answer ${ca.answer} is missing required \`layers\`, \`links\` or \`statement\`.`]),
          ...(ca.answer !== 'OVERRIDE' ? [] : [
            ...((ca.counts || []).length > 0 ? [] : [`LINK ${id}: the OVERRIDE has no item in \`counts\` for a line that it lifts.`]),
            ...(ca.counts || []).filter(it => !hasValidDecisionLayers(it.layers, true)).map(it => `LINK ${id}: the item of line ${it.num} is missing required \`layers\` or \`links\`.`),
            ...(ca.counts || []).filter(it => !l4Fits(it.layers)).map(it => `LINK ${id}: the \`l4\` of the item of line ${it.num} is longer than ${JUDGE_L4_MAX_CHARS} characters.`),
            ...gradeLacks(grade, id),
            ...(readGrade(grade) === 'CONCEDED' ? [answerBesideGradeLine(id, 'OVERRIDE', 'CONCEDED')] : []),
          ]),
        ];
      };
      const lacking = links.filter(id => lacksOf(obj, id).length > 0);
      if (lacking.length > 0) {
        const back = buildApprovedGroundLayersPrompt(lacking.flatMap(id => lacksOf(obj, id)), dashN5Active(cp));
        const asked = [...thread, { role: 'user', content: back }];
        try {
          const again = await ask(`${stage}_LAYERS`, asked);
          const obj2 = extractDashboardJsonObject(again);
          // Each part of the second reply that is whole takes its place; what it lacks stays as the first reply gave it.
          const newer = wholeIn(obj2).filter(ca => lacking.includes(idUp(ca.id)));
          const has = (id: string): boolean => newer.some(ca => idUp(ca.id) === id);
          const regraded = lacking.flatMap(id => [gradeIn(obj2, id)]).filter((l): l is Record<string, unknown> => l !== undefined && gradeLacks(l, linkIdOf(l)).length === 0);
          obj = {
            ...(obj || {}),
            concede_answers: [...answersIn(obj).filter(ca => !has(idUp(ca.id))), ...newer],
            links: [...links.flatMap(id => (regraded.some(l => linkIdOf(l) === id) ? [] : gradeIn(obj, id) || [])), ...regraded],
            result_statement: resultStatementOf(obj2) || resultStatementOf(obj),
          };
          thread = [...asked, { role: 'assistant', content: again }];
          text = `${text}\n\n${again}`;
        } catch {
          // Its cost row says that no answer came. What the first reply gave whole is entered.
        }
      }
      const whole = wholeIn(obj);
      if (whole.length === 0) {
        log('NO_ANSWER', 'The answer lacks its layers or its statement, or none came; the first answer stands.', text);
        return { ...seen, conversation_messages: thread };
      }
      const first = before.concede_answers || [];
      const byId = new Map(whole.map(ca => [idUp(ca.id), { ...ca, id: idUp(ca.id) }]));
      const checked = await checkOverrides({
        cp, dash, answers: [...first.map(ca => byId.get(idUp(ca.id)) || ca), ...[...byId.values()].filter(ca => !first.some(x => idUp(x.id) === ca.id))],
        before: first, approved, role: 'judge', model: j.api_model, stage, transports, costs, stepDeadlineMs, waited: true,
      });
      // With an OVERRIDE that lifts the concede the judge grades the link; without a whole grade the first answer stands.
      const entered = withFacts(dash?.phase2_entered_conceded || [], dash);
      const lifted = [...byId.keys()].filter(id => !concedesThatStand(entered, checked.answers).has(id));
      const asGiven = Array.isArray(obj?.links) ? (obj!.links as Array<Record<string, unknown> | null>).filter(l => lifted.includes(linkIdOf(l))).map(l => ({ ...l, id: linkIdOf(l) })) : [];
      const graded = asGiven.length > 0
        ? parseJudgeLedgerJson(JSON.stringify({ links: asGiven, answer_checks: [], collisions: [] }), checklist, { noDefaultGradeOnInvalid: true })
        : null;
      const merged = mergeLedgerPreservingEarlierValidGrades(before, graded ? { links: graded.links, answer_checks: [], collisions: [] } : null)!;
      const hydrated = await hydrateWaveBjKjvMap(cp, [merged], transports);
      const faults = validateJudgeLedger(merged, cp.rounds, buildWaveBjKjvCheckFn(cp, hydrated), checklist, { checkStandsKjv: true, kjvTextByRef: hydrated.kjvMap }).defects;
      const notGraded = lifted.filter(id => {
        const l = graded?.links.find(x => idUp(x.id) === id);
        return !l || l.status === 'UNREADABLE' || gradeLacks(gradeIn(obj, id), id).length > 0 || faults.some(d => idUp(d.item_id) === id && !isOpenCaseReturnDefect(d));
      });
      const taken = (id: string): boolean => lifted.includes(id) && !notGraded.includes(id);
      const answers = checked.answers.map(ca => (notGraded.includes(idUp(ca.id)) ? first.find(x => idUp(x.id) === idUp(ca.id)) || ca : ca))
        .filter(ca => !notGraded.includes(idUp(ca.id)) || first.some(x => idUp(x.id) === idUp(ca.id)));
      const after: VerdictLedger = { ...before, links: before.links.map(l => (taken(idUp(l.id)) ? merged.links.find(x => idUp(x.id) === idUp(l.id))! : l)), concede_answers: answers };
      const ledger = withResultStatementAfter(before, after, resultStatementOf(obj));
      const came = (id: string): string =>
        `${id}: ${!byId.has(id) ? 'no answer, the first stands' : byId.get(id)!.answer === 'AGREE' ? 'AGREE' : notGraded.includes(id) ? 'OVERRIDE without a whole grade of the link, the first answer stands' : taken(id) ? (ledger.links.find(l => idUp(l.id) === id)?.status === 'CONCEDED' ? 'OVERRIDE, and the link is graded CONCEDED' : `OVERRIDE, the concede is lifted, grade ${ledger.links.find(l => idUp(l.id) === id)?.status}`) : 'OVERRIDE, the concede stands'}`;
      log('ANSWERED', links.map(came).join(' ; '), text);
      const derived = deriveSeatOutcome(ledger, buildWaveBjDeriveSeatOptions(cp, ledger));
      return {
        ...seen,
        verdict_ledger: ledger,
        derived_outcome: derived,
        raw_text: renderSeatLedgerWithPhase2Extras(cp, j.seat, ledger, derived, j.phase2_judge_record ?? undefined, undefined, j.phase2_call1_sendback_pass, j.temp_layer_statements ?? null, j.layers_sendback ?? null),
        verdict_tag: derived.verdict_tag,
        framework_verdict: derived.verdict_tag,
        defense_standing: derived.defense_standing,
        challenge_standing: derived.challenge_standing,
        conceded_links: derived.conceded_links,
        challenger_conceded_links: derived.challenger_conceded_links,
        engine_result_word: derived.result_word,
        conversation_messages: thread,
      };
    }),
  );
  const [panel_judgments, alt1, alt2, alt3] = await Promise.all([each(cp.panel_judgments), each(cp.alt1_judgments), each(cp.alt2_judgments), each(cp.alt3_judgments)]);
  return {
    ...cp,
    panel_judgments,
    ...(cp.alt1_judgments ? { alt1_judgments: alt1 } : {}),
    ...(cp.alt2_judgments ? { alt2_judgments: alt2 } : {}),
    ...(cp.alt3_judgments ? { alt3_judgments: alt3 } : {}),
    call_costs: [...cp.call_costs, ...costs],
    enforcer_log: [...cp.enforcer_log, ...logs],
    stage_cursor: cp.override_check_resume || cp.stage_cursor,
    override_check_resume: undefined,
  };
}

/**
 * `PANEL_OVERRIDE_CHECK`: the override checks and send-backs for which their own step had no time. The runner puts it
 * between two steps, and `override_check_resume` holds the step that then follows.
 */
export async function stagePanelOverrideCheck(cp: DebateCheckpoint, transports: OrchestratorTransports): Promise<DebateCheckpoint> {
  if (!overrideChecksWait(cp) && approvedGroundWaits({ ...cp, stage_cursor: cp.override_check_resume || cp.stage_cursor })) return showApprovedGrounds(cp, transports);
  const dashCfg = resolveBadTestimonyDashboardConfig(cp.request?.bad_testimony_dashboard);
  const phase2Active = isPhase2JudgesActive(dashCfg);
  const n5Active = dashCfg.violationStatementsEnabled && dashCfg.statementHeldAgainstGradesEnabled;
  const costs: CallCostEntry[] = [];
  const dash = cp.bad_testimony_dashboard;
  const base = { cp, dash, transports, costs, stepDeadlineMs: Date.now() + PANEL_RESERVE_SUB_STEP_BUDGET_MS };
  const readAnswers = (text: string): JudgeConcedeAnswer[] =>
    (parseConcedeAnswersArray(parseWaveBjJsonObject(text)?.concede_answers) || []).filter(
      ca => !(readersLayersRuleEnabled() && leftOutLayersConsequenceEnabled()) || concedeAnswerIsWhole(ca),
    );

  const judgesOf = <T extends JudgeSeatOutcome>(list: T[]): Promise<T[]> => Promise.all(
    list.map(async (j): Promise<T> => {
      if (j.removed || !j.verdict_ledger || !anOverrideWaits(j.verdict_ledger.concede_answers)) return j;
      const pending = j.step2_pending_defects || [];
      const toLedgerDefect = (d: ConcedeAnswerDefect): LedgerDefect => ({
        item_id: d.link_id,
        code: 'OVERRIDE_GROUND_NOT_SHOWN',
        phase2_part: 'B3',
        reason: d.reason,
        send_line: formatPhase2ConcedeDefectLine(d),
      });
      const convKey = `${cp.run_token}:${j.second_judging_used ? 'judge2' : 'judge'}:${j.seat}`;
      const res = await settleWaitingOverrides(
        base,
        {
          answers: j.verdict_ledger.concede_answers!,
          role: 'judge',
          seat: j.seat,
          fam: j.fam,
          model: j.api_model,
          max_tokens: seatMaxTokens(findSeatConfig(cp, j.seat) || null),
          conv_id: convKey,
          thread: j.conversation_messages || [],
          promptOf: defects =>
            buildVerdictLedgerRetryUserPrompt(defects.map(toLedgerDefect), phase2Active, { n5Active, onlyItemsAtFault: true, resultStatement: false, includeConcedeAnswers: true }),
          readAnswers,
        },
        // The seat's own send-back is still to come: the override goes with it.
        pending.length === 0,
      );
      const ledger: VerdictLedger = { ...j.verdict_ledger, concede_answers: res.answers };
      if (pending.length > 0) {
        return { ...j, verdict_ledger: ledger, step2_pending_defects: [...pending, ...res.defects.map(toLedgerDefect)] };
      }
      const derived = deriveSeatOutcome(ledger, buildWaveBjDeriveSeatOptions(cp, ledger));
      return {
        ...j,
        verdict_ledger: ledger,
        derived_outcome: derived,
        raw_text: renderSeatLedgerWithPhase2Extras(
          cp,
          j.seat,
          ledger,
          derived,
          j.phase2_judge_record ?? undefined,
          undefined,
          j.phase2_call1_sendback_pass,
          j.temp_layer_statements ?? null,
          j.layers_sendback ?? null,
        ),
        verdict_tag: derived.verdict_tag,
        framework_verdict: derived.verdict_tag,
        defense_standing: derived.defense_standing,
        challenge_standing: derived.challenge_standing,
        conceded_links: derived.conceded_links,
        challenger_conceded_links: derived.challenger_conceded_links,
        engine_result_word: derived.result_word,
        conversation_messages: res.thread,
      };
    }),
  );

  const enforcer = async (role: 'central_enforcer' | 'final_oversight', seat: ModelSeatConfig | null | undefined, answers: JudgeConcedeAnswer[] | undefined) => {
    const thread = dash?.override_threads?.[role];
    if (!answers || !anOverrideWaits(answers)) return answers;
    const name = role === 'central_enforcer' ? 'central_enforcer' : 'oversight_final';
    // Without a seat or its thread nothing can be sent back: a check that waits is still made, and then nothing waits, or
    // this step would come again after every other one (Wall 19282, 1).
    const reached = Boolean(seat && thread);
    const res = await settleWaitingOverrides(
      base,
      {
        answers,
        role,
        seat: seat?.seat || name,
        fam: seat?.fam || 'openai',
        model: seat?.api_model || '',
        max_tokens: seatMaxTokens(seat || null),
        conv_id: `${cp.run_token}:${name}:${seat?.seat || name}`,
        thread: thread || [],
        promptOf: defects =>
          buildPhase2ReviewerSendBackPrompt(defects.map(d => formatPhase2ConcedeDefectLine(d, role)), '{"concede_answers":[...]}'),
        readAnswers,
      },
      reached,
    );
    return reached ? res.answers : overridesUnanswered(res.answers, overridesSentBack(res.defects), 'the seat could not be reached again');
  };
  const alt = cp.active_alt_pass;
  const [panel_judgments, altNow, alt1, alt2, alt3, central, oversight] = await Promise.all([
    judgesOf(cp.panel_judgments),
    judgesOf(alt?.outcomes || []),
    judgesOf(cp.alt1_judgments || []),
    judgesOf(cp.alt2_judgments || []),
    judgesOf(cp.alt3_judgments || []),
    enforcer('central_enforcer', resolveEnforcerFailoverChain(cp)[0] || cp.seats?.enforcer || cp.seats?.enforcer2, dash?.phase2_central_concede_answers),
    enforcer('final_oversight', cp.seats?.enforcer2 || cp.seats?.enforcer, dash?.phase2_oversight_concede_answers),
  ]);
  return {
    ...cp,
    panel_judgments,
    ...(alt?.outcomes ? { active_alt_pass: { ...alt, outcomes: altNow } } : {}),
    ...(cp.alt1_judgments ? { alt1_judgments: alt1 } : {}),
    ...(cp.alt2_judgments ? { alt2_judgments: alt2 } : {}),
    ...(cp.alt3_judgments ? { alt3_judgments: alt3 } : {}),
    ...(dash
      ? {
          bad_testimony_dashboard: {
            ...dash,
            ...(central ? { phase2_central_concede_answers: central } : {}),
            ...(oversight ? { phase2_oversight_concede_answers: oversight } : {}),
            override_threads: undefined,
          },
        }
      : {}),
    call_costs: [...cp.call_costs, ...costs],
    stage_cursor: cp.override_check_resume || cp.stage_cursor,
    override_check_resume: undefined,
  };
}

function resolveNextAfterPanelLayers(cp: DebateCheckpoint, outcomes: JudgeSeatOutcome[]): StageId {
  return needsTempLayerStatementsStage(cp, outcomes)
    ? 'PANEL_TEMP_LAYER_STATEMENTS'
    : cp.contradiction_checked
      ? 'ENFORCERS'
      : 'JUDGE_CONTRADICTION';
}

function hasAnySeatNeedingSecondJudging(outcomes: JudgeSeatOutcome[]): boolean {
  return (outcomes || []).some(
    j =>
      !j.removed &&
      !j.layers_sendback_held &&
      !j.second_judging_used &&
      countNotEnteredNoLayers(j.verdict_ledger) > 0,
  );
}

export async function stagePanelLayersSendBack(
  cp: DebateCheckpoint,
  transports: OrchestratorTransports,
): Promise<DebateCheckpoint> {
  const layersCfg = resolveJudgesLayersRuleConfig(cp.request?.judges_layers_rule);
  if (!layersCfg.enabled || !isWaveBjLedgerPanel(cp.panel_judgments, cp)) {
    return {
      ...cp,
      stage_cursor: resolveNextAfterPanelLayers(cp, cp.panel_judgments),
    };
  }

  const deadlineMs = Date.now() + PANEL_RESERVE_SUB_STEP_BUDGET_MS;
  const res = await runWaveBjLayersSendBackForOutcomes(
    cp,
    cp.panel_judgments,
    transports,
    'PANEL_LAYERS_SENDBACK',
    deadlineMs,
    { consequenceEnabled: layersCfg.consequence_enabled },
  );

  const finalOutcomes = res.updatedOutcomes;
  const needsSecond = layersCfg.consequence_enabled && hasAnySeatNeedingSecondJudging(finalOutcomes);
  return {
    ...cp,
    panel_judgments: finalOutcomes,
    call_costs: [...cp.call_costs, ...res.costs],
    enforcer_log: [...cp.enforcer_log, ...res.logs],
    // WALL-17748 S2: run 2nd judging in its OWN dedicated step (`PANEL_LAYERS_SECOND_JUDGING`)
    // with a fresh 720s budget (0 extra steps when switch OFF or 0 unlayered rulings remain).
    stage_cursor: needsSecond
      ? 'PANEL_LAYERS_SECOND_JUDGING'
      : resolveNextAfterPanelLayers(cp, finalOutcomes),
  };
}

/**
 * Dedicated checkpointed `PANEL_LAYERS_SECOND_JUDGING` stage (`WALL-17748 S2`):
 * Gives whole-debate 2nd judging (Call 1 + Call 2 / One-Call + Step 2 retry + 2nd layers send-back)
 * its OWN fresh 720s step budget instead of sharing the `PANEL_LAYERS_SENDBACK` step.
 */
export async function stagePanelLayersSecondJudging(
  cp: DebateCheckpoint,
  transports: OrchestratorTransports,
): Promise<DebateCheckpoint> {
  const layersCfg = resolveJudgesLayersRuleConfig(cp.request?.judges_layers_rule);
  if (
    !layersCfg.enabled ||
    !layersCfg.consequence_enabled ||
    !isWaveBjLedgerPanel(cp.panel_judgments, cp) ||
    (!hasAnySeatNeedingSecondJudging(cp.panel_judgments) && !hasPendingSecondJudgingTail(cp.panel_judgments))
  ) {
    return {
      ...cp,
      stage_cursor: resolveNextAfterPanelLayers(cp, cp.panel_judgments),
    };
  }

  const deadlineMs = Date.now() + PANEL_RESERVE_SUB_STEP_BUDGET_MS;
  const secondRes = await runSecondJudgingForUnlayeredOutcomes(
    cp,
    cp.panel_judgments,
    transports,
    'PANEL_LAYERS',
    deadlineMs,
  );
  return {
    ...cp,
    panel_judgments: secondRes.updatedOutcomes,
    bad_testimony_dashboard: secondRes.updatedDashboard,
    call_costs: [...cp.call_costs, ...secondRes.costs],
    enforcer_log: [...cp.enforcer_log, ...secondRes.logs],
    stage_cursor: secondRes.updatedOutcomes.some(j => needsUnfinishedSheetAsk(cp, j))
      ? 'PANEL_UNFINISHED_SHEET'
      : secondRes.updatedOutcomes.some(j => !j.removed && j.second_sheet_parts)
        ? 'PANEL_LAYERS_SECOND_JUDGING'
        : resolveNextAfterPanelLayers(cp, secondRes.updatedOutcomes),
  };
}

export async function stagePanelStatementRetry(
  cp: DebateCheckpoint,
  transports: OrchestratorTransports,
): Promise<DebateCheckpoint> {
  const afterRetryStage = needsDashboardSignOffRetryStage(cp, cp.panel_judgments)
    ? 'PANEL_DASHBOARD_SIGNOFF_RETRY'
    : nextStageBeforeEnforcers(cp, cp.panel_judgments);
  const cfg = resolveBadTestimonyDashboardConfig(cp.request?.bad_testimony_dashboard);
  if (!cfg.statementEnabled || !isWaveBjLedgerPanel(cp.panel_judgments, cp)) {
    return {
      ...cp,
      stage_cursor: afterRetryStage,
    };
  }
  const stmtStepDeadlineMs = Date.now() + PANEL_RESERVE_SUB_STEP_BUDGET_MS;
  const stmtRetry = await runWaveBjStatementRetryForOutcomes(
    cp,
    cp.panel_judgments,
    transports,
    'PANEL_STATEMENT_RETRY',
    stmtStepDeadlineMs,
  );
  return {
    ...cp,
    panel_judgments: stmtRetry.updatedOutcomes,
    call_costs: [...cp.call_costs, ...stmtRetry.costs],
    enforcer_log: [...cp.enforcer_log, ...stmtRetry.logs],
    stage_cursor: needsDashboardSignOffRetryStage(cp, stmtRetry.updatedOutcomes)
      ? 'PANEL_DASHBOARD_SIGNOFF_RETRY'
      : nextStageBeforeEnforcers(cp, stmtRetry.updatedOutcomes),
  };
}

/**
 * Dedicated checkpointed parallel `PANEL_DASHBOARD_SIGNOFF_RETRY` stage (`#5221` / Vercel 800s safety):
 * Runs 1-shot Dashboard acknowledgment retries across all incomplete active panel judges IN PARALLEL
 * inside a fresh step budget. Clean `0`-call no-op pass-through when `enforceSignOffRetry=false` or
 * the retry prompt slot is empty (`Ruling 77`).
 */
export async function stagePanelDashboardSignOffRetry(
  cp: DebateCheckpoint,
  transports: OrchestratorTransports,
): Promise<DebateCheckpoint> {
  const nextStage = nextStageBeforeEnforcers(cp, cp.panel_judgments);
  const dash = cp.bad_testimony_dashboard;
  if (!dash || !dash.enabled || !needsDashboardSignOffRetryStage(cp, cp.panel_judgments)) {
    return {
      ...cp,
      stage_cursor: nextStage,
    };
  }
  const stepDeadlineMs = Date.now() + PANEL_RESERVE_SUB_STEP_BUDGET_MS;
  const active = cp.panel_judgments.filter(j => !j.removed);
  const results = await Promise.all(
    active.map(async j => {
      const seatCfg = findSeatConfig(cp, j.seat);
      const baseMsgs =
        Array.isArray(j.conversation_messages) && j.conversation_messages.length >= 2
          ? j.conversation_messages.slice(0, -1)
          : [];
      const firstReply =
        Array.isArray(j.conversation_messages) && j.conversation_messages.length > 0
          ? j.conversation_messages[j.conversation_messages.length - 1].content
          : j.raw_text;
      return runDashboardSignOffRetryForSeat(cp, dash, transports, {
        seat: j.seat,
        role: 'blind_judge',
        fam: j.fam,
        model: j.api_model,
        stage: 'PANEL_JUDGING',
        baseMessages: baseMsgs,
        firstReplyText: firstReply,
        maxTokens: seatMaxTokens(seatCfg),
        timeoutMs: PANEL_CALL_TIMEOUT_MS,
        stepDeadlineMs,
        scope: 'PART_A',
      });
    }),
  );

  let updatedDashboard: BadTestimonyDashboardState = dash;
  const addedCosts: CallCostEntry[] = [];
  for (const res of results) {
    if (!res) continue;
    addedCosts.push(...res.costs);
    updatedDashboard = recordDashboardSignOff(updatedDashboard, res.record);
  }
  return {
    ...cp,
    bad_testimony_dashboard: updatedDashboard,
    call_costs: [...cp.call_costs, ...addedCosts],
    stage_cursor: nextStage,
  };
}

/**
 * Dedicated checkpointed parallel `PANEL_TEMP_LAYER_STATEMENTS` stage (Draft 4, git 668d4806e + WALL-17171):
 * - Runs ONCE per active panel judge with >=1 Place 1 (`MEETS` on target verses) or Place 2
 *   (`UNDERDETERMINED` collision on target verses or reason naming them) line lacking layers.
 * - Fires AFTER initial grades & statement/sign-off/V2 retries AND BEFORE `JUDGE_CONTRADICTION` / `ENFORCERS`.
 * - Isolated per judge seat (never shown to another judge or debater); zero vote override; zero judge eviction.
 */
export async function stagePanelTempLayerStatements(
  cp: DebateCheckpoint,
  transports: OrchestratorTransports,
): Promise<DebateCheckpoint> {
  const nextStage: StageId = cp.contradiction_checked ? 'ENFORCERS' : 'JUDGE_CONTRADICTION';
  const tempCfg = resolveTempLayerStatementsConfig(cp.request?.temp_layer_statements);
  if (!tempCfg.enabled || !isWaveBjLedgerPanel(cp.panel_judgments, cp)) {
    return {
      ...cp,
      stage_cursor: nextStage,
    };
  }

  const dashCfg = resolveBadTestimonyDashboardConfig(cp.request?.bad_testimony_dashboard);
  const phase2Active = isPhase2JudgesActive(dashCfg);
  const n5Active = dashCfg.violationStatementsEnabled && dashCfg.statementHeldAgainstGradesEnabled;
  const checklist = cp.canonical_checklist || extractCanonicalChecklist(cp.rounds);
  const stepDeadlineMs = Date.now() + PANEL_RESERVE_SUB_STEP_BUDGET_MS;
  const addedCosts: CallCostEntry[] = [];
  const addedLogs: EnforcerLogEntry[] = [];

  const updatedOutcomes = await Promise.all(
    cp.panel_judgments.map(async j => {
      if (j.removed || j.temp_layer_statements || !j.verdict_ledger) return j;
      const targets = findTempLayerStatementTargets(j.verdict_ledger, tempCfg.targetVerses);
      if (targets.length === 0) return j;

      const seatCfg = findSeatConfig(cp, j.seat) || {
        seat: j.seat,
        fam: j.fam,
        api_model: j.api_model,
      };
      const baseThread = Array.isArray(j.conversation_messages) ? [...j.conversation_messages] : [];
      const prompt = buildTempLayerStatementPrompt(targets, n5Active);
      const msgs = [...baseThread, { role: 'user', content: prompt }];
      const t0 = Date.now();
      let rawReply = '';
      let callError: string | null = null;
      let threadAfter = baseThread;

      try {
        const res = await transports.llm.call({
          stage: 'PANEL_TEMP_LAYER_STATEMENTS',
          seat: j.seat,
          fam: j.fam,
          model: j.api_model,
          max_tokens: seatMaxTokens(seatCfg),
          timeout_ms: PANEL_CALL_TIMEOUT_MS,
          stepDeadlineMs,
          cache_key: `${cp.run_token}:judge:${j.seat}`,
          conv_id: `${cp.run_token}:judge:${j.seat}`,
          messages: msgs,
        });
        addedCosts.push(toCallCostEntry('PANEL_TEMP_LAYER_STATEMENTS', j.seat, j.api_model, res));
        rawReply = String(res.text || '');
        if (rawReply.trim()) {
          threadAfter = [...msgs, { role: 'assistant', content: rawReply }];
        }
      } catch (err) {
        callError = err instanceof Error ? err.message : String(err);
        addedCosts.push(
          toFailedCallCostEntry('PANEL_TEMP_LAYER_STATEMENTS', j.seat, j.api_model, Date.now() - t0, callError),
        );
      }

      const parsedProbe = callError ? null : parseTempLayerStatementReply(rawReply);
      const probeCollisions: VerdictLedger['collisions'] = [...(j.verdict_ledger.collisions || [])];
      const probeLinks: VerdictLedger['links'] = [...(j.verdict_ledger.links || [])];
      if (parsedProbe) {
        for (const st of parsedProbe.statements) {
          if (st.layers) {
            const stIdUp = st.id.trim().toUpperCase();
            const matchedTarget = targets.find(t => t.id.trim().toUpperCase() === stIdUp);
            probeCollisions.push({
              id: st.id,
              def_link: null,
              chal_link: null,
              verse: st.pressed_verse || matchedTarget?.verse || '',
              pressed_verse: st.pressed_verse || matchedTarget?.verse || '',
              grade: 'DEFENDER_LINK_BROKEN',
              layers: st.layers,
            });
          }
        }
        for (const cc of parsedProbe.coupled_collisions) {
          if (cc.layers) {
            probeCollisions.push({
              id: cc.id,
              def_link: null,
              chal_link: null,
              verse: cc.pressed_verse || '',
              pressed_verse: cc.pressed_verse || '',
              grade: 'DEFENDER_LINK_BROKEN',
              layers: cc.layers,
            });
          }
        }
        for (const cl of parsedProbe.coupled_links) {
          if (cl.layers) {
            probeLinks.push({
              id: cl.id,
              side: 'DEFENDER',
              status: 'STANDS',
              layers: cl.layers,
            });
          }
        }
      }
      const hydrated = await hydrateWaveBjKjvMap(
        cp,
        [{ links: probeLinks, answer_checks: [], collisions: probeCollisions }],
        transports,
      );
      const kjvCheckFn = buildWaveBjKjvCheckFn(cp, hydrated);

      const applied = applyTempLayerStatementReply({
        seat: j.seat,
        ledger: j.verdict_ledger,
        targets,
        targetVerses: tempCfg.targetVerses,
        rawReply,
        rounds: cp.rounds,
        kjvCheckFn,
        checklist,
        valOpts: {
          checkStandsKjv: phase2Active,
          requireAllChecklistItems: true,
          kjvTextByRef: hydrated.kjvMap,
        },
        error: callError,
      });

      const derived = applied.changedAnyGrade
        ? deriveSeatOutcome(applied.ledger, buildWaveBjDeriveSeatOptions(cp, applied.ledger))
        : j.derived_outcome || deriveSeatOutcome(applied.ledger, buildWaveBjDeriveSeatOptions(cp, applied.ledger));
      const rendered = renderSeatLedgerWithPhase2Extras(
        cp,
        j.seat,
        applied.ledger,
        derived,
        j.phase2_judge_record ?? undefined,
        undefined,
        j.phase2_call1_sendback_pass,
        applied.report,
      );

      const changedCount = applied.report.entries.filter(e => e.grade_changed).length;
      const coupledAppliedCount = applied.report.coupled_changes.filter(c => c.applied).length;
      const flaggedCount = applied.report.entries.filter(e => e.flags.length > 0).length;
      addedLogs.push({
        run_token: cp.run_token,
        seat: j.seat,
        seat_role: j.role === 'panel' || j.role === 'reserve' ? 'panel' : 'alternate',
        judge_model: j.api_model,
        kind: 'sendback',
        rule: 'TEMP-LAYER-STATEMENT',
        item: targets.map(t => t.id).join(',').slice(0, 200),
        cure_status: applied.report.no_statement_given
          ? 'NO_STATEMENT_GIVEN'
          : changedCount > 0 || coupledAppliedCount > 0
            ? 'CHANGED'
            : 'KEPT',
        cure_reason:
          `targets=${targets.length}, changed=${changedCount}, coupled_applied=${coupledAppliedCount}, flagged=${flaggedCount}` +
          (callError ? `, error=${callError.slice(0, 200)}` : ''),
        ...cutEnforcerLogPrompt(prompt),
        ...wholeLogReply(rawReply),
        at: new Date().toISOString(),
      });

      return {
        ...j,
        raw_text: rendered,
        verdict_ledger: applied.ledger,
        derived_outcome: derived,
        verdict_tag: derived.verdict_tag,
        framework_verdict: derived.verdict_tag,
        defense_standing: derived.defense_standing,
        challenge_standing: derived.challenge_standing,
        conceded_links: derived.conceded_links,
        challenger_conceded_links: derived.challenger_conceded_links,
        engine_result_word: derived.result_word,
        temp_layer_statements: applied.report,
        conversation_messages: threadAfter,
      };
    }),
  );

  return {
    ...cp,
    panel_judgments: updatedOutcomes,
    call_costs: [...cp.call_costs, ...addedCosts],
    enforcer_log: [...cp.enforcer_log, ...addedLogs],
    stage_cursor: nextStage,
  };
}

function isWaveBjLedgerPanel(outcomes: JudgeSeatOutcome[], cp?: DebateCheckpoint): boolean {
  if (
    outcomes.some(
      j =>
        !j.removed &&
        (Boolean(j.verdict_ledger) ||
          Boolean(j.step2_pending_defects?.length) ||
          j.verdict_tag === 'PENDING_CALL2'),
    )
  ) {
    return true;
  }
  return Boolean(
    cp?.canonical_checklist &&
      outcomes.length > 0 &&
      !outcomes.some(j => !j.removed && !j.verdict_ledger && !j.step2_pending_defects?.length && j.framework_verdict && j.framework_verdict !== 'PENDING_STEP2' && j.framework_verdict !== 'UNPARSED'),
  );
}

/** What the Central Enforcer is asked: the rounds, the checklist and the page. No judge is named in it. */
function centralEnforcerThread(
  cp: DebateCheckpoint,
  enfSeat: ModelSeatConfig,
  checklist: CanonicalChecklist,
  warnings: string[],
  postureExchange?: PostureExchange | null,
): { msgs: Array<{ role: string; content: string }>; dashboard: BadTestimonyDashboardState | null } {
  let dashboard: BadTestimonyDashboardState | null = cp.bad_testimony_dashboard ?? null;
  const dashCfg = resolveBadTestimonyDashboardConfig(cp.request?.bad_testimony_dashboard);
  const hasRounds = Boolean(cp.rounds?.CR1 || cp.rounds?.DR1 || cp.rounds?.CR4 || cp.rounds?.DR4);
  const grantsListsBlock = hasRounds ? buildGrantsLists(cp.rounds).text : null;
  const baseMsgs = buildCentralEnforcerMessages(
    cp.rounds,
    checklist,
    grantsListsBlock,
    isPhase2JudgesActive(dashCfg)
      ? { noticeEnabled: true, concedeByCountEnabled: dashCfg.concedeByCountEnabled }
      : undefined,
    warnings,
  );
  if (warnings.length > 0 && dashboard) {
    dashboard = { ...dashboard, warnings: [...(dashboard.warnings || []), ...warnings] };
  }
  const activeExchange =
    postureExchange !== undefined ? postureExchange : cp.enforcer_posture_exchanges?.[enfSeat.seat];
  const postureMsgs = injectEnforcerPostureTurns(baseMsgs, activeExchange);
  // N9 & Draft 11 A1/A2/B3: Central Enforcer stays blind to judges (no acknowledgment; keeps live B question).
  const { kjvMap, lexiconMap } = buildCheckpointKjvAndLexiconMaps(cp);
  return { msgs: appendDashboardPartAToUserMessages(postureMsgs, dashboard, 'central_enforcer', kjvMap, lexiconMap), dashboard };
}

const centralEnforcerPrompt = (cp: DebateCheckpoint, seat: ModelSeatConfig): string =>
  md5Hex(JSON.stringify(centralEnforcerThread(cp, seat, cp.canonical_checklist || extractCanonicalChecklist(cp.rounds), []).msgs));

const CENTRAL_ENFORCER_COST_RE = /^WAVE_BJ_CENTRAL_ENFORCER/;
/** What the log says where a send-back had no time, was lost, or came back unreadable. */
const EARLY_READING_POOR_RE = /out_of_step_time|CALL_FAILED|NOT_REACHED|unparseable/;

/**
 * The reading of the Central Enforcer beside the first step of the judges' sheets. Only the first seat reads early. The
 * cost rows are kept at once; the rest is held apart until its own step. A reading that failed, that lost a call or was
 * cut by the clock, or whose answer holds no item, is thrown away whole and is made there. A lost call of the check of an
 * override counts only where the override was left without an answer: where the second reader answered, or where the
 * check waits for its own later step, nothing is lost (Wall 19344 A 3).
 */
const OVERRIDE_CHECK_STAGE_RE = /_OVERRIDE_CHECK/;
async function readCentralEnforcerEarly(
  cp: DebateCheckpoint,
  transports: OrchestratorTransports,
  stepDeadlineMs: number,
): Promise<Pick<DebateCheckpoint, 'call_costs' | 'early_central_enforcer'> | null> {
  const seat = resolveEnforcerFailoverChain(cp)[0];
  if (
    !centralEnforcerReadsEarlyEnabled() ||
    cp.early_central_enforcer !== undefined ||
    !transports?.llm ||
    !seat ||
    seat.seat !== cp.seats?.enforcer?.seat ||
    cp.bad_testimony_dashboard?.phase2_pending_step
  ) {
    return null;
  }
  const prompt = centralEnforcerPrompt(cp, seat);
  const calls = watchCalls(transports, stepDeadlineMs);
  const read = await toItsEnd(runWaveBjCentralEnforcer(cp, calls.transports, stepDeadlineMs), calls).catch(() => null);
  const failed =
    !read ||
    calls.lostIn.some(stage => !OVERRIDE_CHECK_STAGE_RE.test(stage)) ||
    (read.bad_testimony_dashboard?.phase2_central_concede_answers || []).some(ca => !ca.override_waits && ca.override_ground_status === OVERRIDE_GROUND_NOT_CHECKED_LABEL) ||
    !read.central_enforcer_ref?.items.length ||
    Boolean(read.bad_testimony_dashboard?.phase2_central_sendback_not_reached) ||
    added(cp.enforcer_log, read.enforcer_log).some(l => l.cure_status === 'ERROR' || EARLY_READING_POOR_RE.test(String(l.cure_reason || '')));
  return {
    call_costs: read ? added(cp.call_costs, read.call_costs) : calls.paid,
    early_central_enforcer: {
      seat: seat.seat,
      prompt,
      changes: failed ? null : changesOf(cp, read, ['call_costs', 'enforcer_seats_used']),
    },
  };
}

/** The early reading added at its own place, if the same seat would now be asked the same; else null. */
function centralEnforcerReadBefore(cp: DebateCheckpoint): DebateCheckpoint | null {
  const { early_central_enforcer: early, ...rest } = cp;
  const seat = resolveEnforcerFailoverChain(cp)[0];
  if (!early?.changes || seat?.seat !== early.seat) return null;
  if (centralEnforcerPrompt(cp, seat) !== early.prompt) return null;
  const own = (c: CallCostEntry): boolean => CENTRAL_ENFORCER_COST_RE.test(String(c.stage || ''));
  return {
    ...withChanges(rest, early.changes),
    enforcer_seats_used: mergeEnforcerSeatsUsed(cp.enforcer_seats_used, [...cp.call_costs.filter(c => !own(c)), ...cp.call_costs.filter(own)]),
  };
}

async function runWaveBjCentralEnforcer(
  cp: DebateCheckpoint,
  transports?: OrchestratorTransports,
  stepDeadlineMs: number = Date.now() + PANEL_RESERVE_SUB_STEP_BUDGET_MS,
): Promise<DebateCheckpoint> {
  const checklist: CanonicalChecklist = cp.canonical_checklist || extractCanonicalChecklist(cp.rounds);
  const enfChain = resolveEnforcerFailoverChain(cp);
  const enfSeat = enfChain[0] || cp.seats?.enforcer || cp.seats?.enforcer2 || null;
  const newCosts = [...cp.call_costs];
  const newLogs = [...cp.enforcer_log];
  let refTable: EnforcerReferenceTable = { items: [] };
  let updatedDashboard: BadTestimonyDashboardState | null = cp.bad_testimony_dashboard ?? null;
  let updatedEnforcerPostures = cp.enforcer_posture_exchanges;
  const ceAnchorWarnings: string[] = [];
  let lastWords: LastWordsTable | null = lastWordsCheckEnabled() ? lastWordsNoneChecked(checklist) : null;

  if (transports && enfSeat) {
    const dashCfg = resolveBadTestimonyDashboardConfig(cp.request?.bad_testimony_dashboard);
    const postureCheck = await ensureEnforcerPostureSigned(
      cp,
      enfSeat,
      transports,
      PANEL_CALL_TIMEOUT_MS,
      stepDeadlineMs,
    );
    if (postureCheck.signedNow && postureCheck.exchange) {
      newCosts.push(...postureCheck.costs);
      newLogs.push(...postureCheck.logs);
      updatedEnforcerPostures = {
        ...(cp.enforcer_posture_exchanges || {}),
        [enfSeat.seat]: postureCheck.exchange,
      };
    }
    const thread = centralEnforcerThread(cp, enfSeat, checklist, ceAnchorWarnings, postureCheck.exchange);
    const msgs = thread.msgs;
    updatedDashboard = thread.dashboard;
    const centralPromptForLog = formatWaveBjPromptForLog(msgs);
    const t0 = Date.now();
    try {
      const res = await transports.llm.call({
        stage: 'WAVE_BJ_CENTRAL_ENFORCER',
        seat: enfSeat.seat,
        fam: enfSeat.fam,
        model: enfSeat.api_model,
        max_tokens: seatMaxTokens(enfSeat),
        timeout_ms: PANEL_CALL_TIMEOUT_MS,
        stepDeadlineMs,
        cache_key: `${cp.run_token}:central_enforcer:${enfSeat.seat}`,
        conv_id: `${cp.run_token}:central_enforcer:${enfSeat.seat}`,
        messages: msgs,
      });
      newCosts.push(toCallCostEntry('WAVE_BJ_CENTRAL_ENFORCER', enfSeat.seat, enfSeat.api_model, res));
      if (updatedDashboard?.enabled) {
        updatedDashboard = await evaluateDashboardSignOffWithOptionalRetry(
          cp,
          updatedDashboard,
          transports,
          {
            seat: enfSeat.seat,
            role: 'central_enforcer',
            fam: enfSeat.fam,
            model: enfSeat.api_model,
            stage: 'WAVE_BJ_CENTRAL_ENFORCER',
            baseMessages: msgs,
            firstReplyText: res.text,
            maxTokens: seatMaxTokens(enfSeat),
            timeoutMs: PANEL_CALL_TIMEOUT_MS,
            stepDeadlineMs,
            addedCosts: newCosts,
            scope: 'PART_A',
          },
        );
      }
      const obj = withPlainItemIds(parseWaveBjJsonObject(res.text));
      if (dashCfg.concedeByCountEnabled && updatedDashboard) {
        const enteredConceded = updatedDashboard.phase2_entered_conceded || [];
        let centralConcede = Array.isArray(obj?.concede_answers)
          ? parseConcedeAnswersArray(obj.concede_answers)
          : [];
        let ceConcedeMissing: string[] = [];
        let ceSendbackReached = true;
        if (enteredConceded.length > 0) {
          let ceChk = concedeAnswersCheck(cp, 
            centralConcede,
            null,
            enteredConceded,
            updatedDashboard.phase2_ledger,
            updatedDashboard,
            'central_enforcer',
          );
          const ceOverrides = (answers: JudgeConcedeAnswer[] | undefined, before?: JudgeConcedeAnswer[]) =>
            checkOverrides({
              cp,
              dash: updatedDashboard,
              answers,
              before,
              role: 'central_enforcer',
              model: enfSeat.api_model,
              stage: `WAVE_BJ_CENTRAL_ENFORCER${before ? '_SENDBACK' : ''}`,
              transports,
              costs: newCosts,
              stepDeadlineMs,
            });
          const ceFirst = await ceOverrides(centralConcede);
          centralConcede = ceFirst.answers;
          if (ceFirst.defects.length > 0) ceChk = { valid: false, defects: [...ceChk.defects, ...ceFirst.defects] };
          const ceParted = answerBesideAnotherGrade(centralConcede, id => enforcerLinkGrade(obj?.items, id), enteredConceded)
            .map((d): ConcedeAnswerDefect => ({ ...d, code: 'ANSWER_BESIDE_ANOTHER_GRADE' }));
          if (ceParted.length > 0) ceChk = { valid: false, defects: [...ceChk.defects, ...ceParted] };
          const ceBack = overridesSentBack(ceFirst.defects);
          let ceNoAnswer = 'no time was left in the step';
          // Draft 11 B1 (A4 / B3): validate Central Enforcer concede answers and send back ONCE in
          // its own JSON form if any required ENTERED CONCEDED link is missing or defective.
          // Until a send-back arrives, a missing answer is recorded as NOT REACHED, never dropped.
          if (!ceChk.valid) {
            ceSendbackReached = false;
            ceConcedeMissing = ceChk.defects
              .filter(d => d.code === 'MISSING_CONCEDE_ANSWER')
              .map(d => d.link_id);
          }
          if (!ceChk.valid && (!stepDeadlineMs || Date.now() < stepDeadlineMs - 15_000)) {
            const sbT0 = Date.now();
            const sbLines = ceChk.defects.map(
              d => formatPhase2ConcedeDefectLine(d, 'central_enforcer'),
            );
            const sbUserPrompt = buildPhase2ReviewerSendBackPrompt(
              sbLines,
              '{"concede_answers":[...],"items":[...]}',
            );
            try {
              const sbRes = await callSendBack(transports.llm, {
                stage: 'WAVE_BJ_CENTRAL_ENFORCER_CONCEDE_SENDBACK',
                seat: enfSeat.seat,
                fam: enfSeat.fam,
                model: enfSeat.api_model,
                max_tokens: seatMaxTokens(enfSeat),
                timeout_ms: PANEL_CALL_TIMEOUT_MS,
                stepDeadlineMs,
                cache_key: `${cp.run_token}:central_enforcer_sb:${enfSeat.seat}`,
                conv_id: `${cp.run_token}:central_enforcer:${enfSeat.seat}`,
                messages: [
                  ...msgs,
                  { role: 'assistant', content: res.text },
                  { role: 'user', content: sbUserPrompt },
                ],
              }, newCosts, ceBack, text => parseConcedeAnswersArray(parseWaveBjJsonObject(text)?.concede_answers) || []);
              newCosts.push(
                toCallCostEntry('WAVE_BJ_CENTRAL_ENFORCER_CONCEDE_SENDBACK', enfSeat.seat, enfSeat.api_model, sbRes),
              );
              ceSendbackReached = true;
              const sbObj = withPlainItemIds(parseWaveBjJsonObject(sbRes.text));
              if (obj && ceParted.length > 0 && Array.isArray(obj.items)) {
                obj.items = takeGradeWithLayers(obj.items, sbObj, ceParted.map(d => d.link_id));
              }
              const sbParsed = Array.isArray(sbObj?.concede_answers)
                ? parseConcedeAnswersArray(sbObj.concede_answers)
                : [];
              if (sbParsed.length > 0) {
                const normCid = (s: string) => s.trim().replace(/^LINK\s+/i, '').trim().toUpperCase();
                const byId = new Map(centralConcede.map(x => [normCid(x.id), x]));
                for (const it of sbParsed) byId.set(normCid(it.id), { ...it, id: normCid(it.id) });
                centralConcede = Array.from(byId.values());
                // Sync raw obj.concede_answers with post-CONCEDE_SENDBACK entries before layers check.
                if (obj && Array.isArray(sbObj?.concede_answers)) {
                  const rawMap = new Map<string, Record<string, unknown>>();
                  if (Array.isArray(obj.concede_answers)) {
                    for (const rawItem of obj.concede_answers) {
                      if (rawItem && typeof rawItem === 'object' && !Array.isArray(rawItem)) {
                        const r = rawItem as Record<string, unknown>;
                        const cid = normCid(String(r.id || r.link_id || ''));
                        if (cid) rawMap.set(cid, r);
                      }
                    }
                  }
                  for (const rawItem of sbObj.concede_answers) {
                    if (rawItem && typeof rawItem === 'object' && !Array.isArray(rawItem)) {
                      const r = rawItem as Record<string, unknown>;
                      const cid = normCid(String(r.id || r.link_id || ''));
                      if (cid) rawMap.set(cid, r);
                    }
                  }
                  obj.concede_answers = Array.from(rawMap.values());
                }
              }
              centralConcede = overridesUnanswered(centralConcede, ceBack, 'the reply gives no answer for this link')!;
              centralConcede = (await ceOverrides(centralConcede, ceFirst.answers)).answers;
              ceChk = concedeAnswersCheck(cp, 
                centralConcede,
                null,
                enteredConceded,
                updatedDashboard.phase2_ledger,
                updatedDashboard,
                'central_enforcer',
              );
              ceConcedeMissing = ceChk.defects
                .filter(d => d.code === 'MISSING_CONCEDE_ANSWER')
                .map(d => d.link_id);
            } catch (sbErr) {
              const sbMsg = sbErr instanceof Error ? sbErr.message : String(sbErr);
              ceNoAnswer = sbMsg;
              newCosts.push(
                toFailedCallCostEntry(
                  'WAVE_BJ_CENTRAL_ENFORCER_CONCEDE_SENDBACK',
                  enfSeat.seat,
                  enfSeat.api_model,
                  Date.now() - sbT0,
                  sbMsg,
                ),
              );
            }
          }
          if (!ceSendbackReached) centralConcede = overridesNotReached(centralConcede, ceFirst.defects, ceNoAnswer);
        }
        if (centralConcede.length > 0 || ceConcedeMissing.length > 0) {
          updatedDashboard = {
            ...updatedDashboard,
            ...(centralConcede.length > 0 ? { phase2_central_concede_answers: centralConcede } : {}),
            ...(anOverrideWaits(centralConcede)
              ? { override_threads: { ...updatedDashboard.override_threads, central_enforcer: [...msgs, { role: 'assistant', content: res.text }] } }
              : {}),
            ...(ceConcedeMissing.length > 0 ? { phase2_central_concede_missing: ceConcedeMissing } : {}),
            ...(ceConcedeMissing.length > 0 && !ceSendbackReached ? { phase2_central_sendback_not_reached: true } : {}),
          };
        }
      }
      const filterNotes: string[] = [];
      const lastWordsTurns: Array<{ role: string; content: string }> = [];
      if (lastWords && obj) {
        const lwFaults = checkLastWords(obj.last_words, checklist, cp.rounds, id => enforcerLinkGrade(obj.items, id)).faults;
        let lwReply: Record<string, unknown> | null = null;
        if (lwFaults.length > 0) {
          filterNotes.push(`last_words_faults=[${lwFaults.map(f => f.id).join(',')}]`);
          if (stepDeadlineMs && Date.now() >= stepDeadlineMs - 30_000) {
            filterNotes.push('last_words_sendback=NOT_SENT(out_of_step_time)');
          } else {
            const lwPrompt = buildLastWordsSendBackPrompt(lwFaults);
            const lwT0 = Date.now();
            try {
              const lwRes = await transports.llm.call({
                stage: 'WAVE_BJ_CENTRAL_ENFORCER_LAST_WORDS_SENDBACK',
                seat: enfSeat.seat,
                fam: enfSeat.fam,
                model: enfSeat.api_model,
                max_tokens: seatMaxTokens(enfSeat),
                timeout_ms: PANEL_CALL_TIMEOUT_MS,
                stepDeadlineMs,
                cache_key: `${cp.run_token}:central_enforcer_last_words_sb:${enfSeat.seat}`,
                conv_id: `${cp.run_token}:central_enforcer:${enfSeat.seat}`,
                messages: [...msgs, { role: 'assistant', content: res.text }, { role: 'user', content: lwPrompt }],
              });
              newCosts.push(
                toCallCostEntry('WAVE_BJ_CENTRAL_ENFORCER_LAST_WORDS_SENDBACK', enfSeat.seat, enfSeat.api_model, lwRes),
              );
              const lwFr = lwRes.finish_reason ?? lwRes.normalized_finish_reason ?? null;
              const lwTruncated = lwFr === 'length' || lwFr === 'max_tokens' || lwFr === 'MAX_TOKENS';
              lwReply = lwTruncated ? null : withPlainItemIds(parseWaveBjJsonObject(lwRes.text));
              if (lwReply) {
                lastWordsTurns.push({ role: 'user', content: lwPrompt }, { role: 'assistant', content: lwRes.text });
              } else {
                filterNotes.push(`last_words_sendback=${lwTruncated ? `truncated:${String(lwFr)}` : 'unparseable'}`);
              }
            } catch (lwErr) {
              const lwMsg = lwErr instanceof Error ? lwErr.message : String(lwErr);
              newCosts.push(
                toFailedCallCostEntry(
                  'WAVE_BJ_CENTRAL_ENFORCER_LAST_WORDS_SENDBACK',
                  enfSeat.seat,
                  enfSeat.api_model,
                  Date.now() - lwT0,
                  lwMsg,
                ),
              );
              filterNotes.push('last_words_sendback=CALL_FAILED');
            }
          }
        }
        const lwMerged = mergeLastWordsReply(
          { last_words: obj.last_words, items: obj.items },
          lwReply,
          lwFaults,
          checklist,
          cp.rounds,
        );
        lastWords = lwMerged.table;
        obj.items = lwMerged.items;
        if (lwMerged.grade_changes.length > 0) {
          filterNotes.push(`last_words_grade_given_again=[${lwMerged.grade_changes.join(',')}]`);
        }
        if (lastWords.not_checked.length > 0) {
          filterNotes.push(`last_words_not_checked=[${lastWords.not_checked.join(',')}]`);
        }
      }
      let ceLayersMissingAfter: string[] = [];
      let ceLayersSendBackFailed = false;
      if (readersLayersRuleEnabled() && obj) {
        const ceLayersOpts = { disallowNoVerseKeys: ['items', 'concede_answers'] };
        let ceLayersObj: Record<string, unknown> = {
          items: obj.items,
          concede_answers: obj.concede_answers,
        };
        ceLayersMissingAfter = listDecisionsWithoutLayers(ceLayersObj, ceLayersOpts);
        const noGrade = enforcerItemsWithoutGrade(obj.items);
        if (leftOutLayersConsequenceEnabled() && (ceLayersMissingAfter.length > 0 || noGrade.length > 0)) {
          const outOfTime = Boolean(stepDeadlineMs && Date.now() >= stepDeadlineMs - 30_000);
          if (outOfTime) {
            ceLayersSendBackFailed = true;
            filterNotes.push(`layers_sendback=HELD_SEND_BACK_CALL_FAILED(out_of_step_time)`);
          } else {
            const lsbT0 = Date.now();
            try {
              const lsbRes = await transports.llm.call({
                stage: 'WAVE_BJ_CENTRAL_ENFORCER_LAYERS_SENDBACK',
                seat: enfSeat.seat,
                fam: enfSeat.fam,
                model: enfSeat.api_model,
                max_tokens: seatMaxTokens(enfSeat),
                timeout_ms: PANEL_CALL_TIMEOUT_MS,
                stepDeadlineMs,
                cache_key: `${cp.run_token}:central_enforcer_layers_sb:${enfSeat.seat}`,
                conv_id: `${cp.run_token}:central_enforcer:${enfSeat.seat}`,
                messages: [
                  ...msgs,
                  { role: 'assistant', content: res.text },
                  ...lastWordsTurns,
                  { role: 'user', content: [
                    ...(ceLayersMissingAfter.length > 0
                      ? [buildLayersSendBackPrompt(ceLayersMissingAfter, ceLayersObj, noGrade.length > 0) + blankLayersLine(ceLayersObj, ceLayersMissingAfter)]
                      : []),
                    ...(noGrade.length > 0
                      ? [`${noGrade.map(x => x.line).join('\n')}\nGive \`grade\` for each: {"items":[{"id":"${noGrade[0].id}","grade":"..."}]}`]
                      : []),
                  ].join('\n\n') },
                ],
              });
              newCosts.push(
                toCallCostEntry('WAVE_BJ_CENTRAL_ENFORCER_LAYERS_SENDBACK', enfSeat.seat, enfSeat.api_model, lsbRes),
              );
              const lsbFr = lsbRes.finish_reason ?? lsbRes.normalized_finish_reason ?? null;
              const lsbTruncated = lsbFr === 'length' || lsbFr === 'max_tokens' || lsbFr === 'MAX_TOKENS';
              const lsbObj = lsbTruncated ? null : withPlainItemIds(parseWaveBjJsonObject(lsbRes.text));
              if (!lsbObj) {
                ceLayersSendBackFailed = true;
                filterNotes.push(
                  `layers_sendback=HELD_SEND_BACK_CALL_FAILED(${lsbTruncated ? `truncated:${String(lsbFr)}` : 'unparseable'})`,
                );
              } else {
                if (noGrade.length > 0) {
                  obj.items = takeEnforcerGrades(obj.items as unknown[], lsbObj, noGrade.map(x => x.id));
                  ceLayersObj = { ...ceLayersObj, items: obj.items };
                }
                const merged = mergeLayersSendBackReply(ceLayersObj, lsbObj, ceLayersMissingAfter, ceLayersOpts);
                ceLayersObj = merged.mergedObj;
                ceLayersMissingAfter = merged.stillMissingIds;
                if (merged.filledIds.length > 0) {
                  obj.items = ceLayersObj.items;
                  obj.concede_answers = ceLayersObj.concede_answers;
                  filterNotes.push(`layers_sendback_filled=[${merged.filledIds.join(',')}]`);
                  // Refresh stored concede_answers layers ONLY without changing any answer/lines.
                  if (
                    updatedDashboard &&
                    Array.isArray(updatedDashboard.phase2_central_concede_answers) &&
                    Array.isArray(obj.concede_answers)
                  ) {
                    const updatedConById = new Map<string, ReturnType<typeof parseLayersRecord>>();
                    for (const rawC of obj.concede_answers) {
                      if (!rawC || typeof rawC !== 'object') continue;
                      const rc = rawC as Record<string, unknown>;
                      const cid = String(rc.id || rc.link_id || '').trim().replace(/^LINK\s+/i, '').trim().toUpperCase();
                      const pl = withStatementOf(parseLayersRecord(rc.layers), rc);
                      if (cid && pl) updatedConById.set(cid, pl);
                    }
                    updatedDashboard = {
                      ...updatedDashboard,
                      phase2_central_concede_answers: updatedDashboard.phase2_central_concede_answers.map(ca => {
                        const cid = String(ca.id || '').trim().replace(/^LINK\s+/i, '').trim().toUpperCase();
                        const pl = updatedConById.get(cid);
                        return pl ? { ...ca, layers: pl } : ca;
                      }),
                    };
                  }
                }
              }
            } catch (lsbErr) {
              const lsbMsg = lsbErr instanceof Error ? lsbErr.message : String(lsbErr);
              newCosts.push(
                toFailedCallCostEntry(
                  'WAVE_BJ_CENTRAL_ENFORCER_LAYERS_SENDBACK',
                  enfSeat.seat,
                  enfSeat.api_model,
                  Date.now() - lsbT0,
                  lsbMsg,
                ),
              );
              ceLayersSendBackFailed = true;
              filterNotes.push(`layers_sendback=HELD_SEND_BACK_CALL_FAILED(error)`);
            }
          }
        }
      }
      let ceNotEnteredLabels: string[] = [];
      const ceDroppedRecords: Phase2LayerConsequenceRecord[] = [];
      const ceHeldRecords: Phase2LayerConsequenceRecord[] = [];
      if (readersLayersRuleEnabled() && leftOutLayersConsequenceEnabled() && obj && ceLayersMissingAfter.length > 0) {
        const missingItemIdxs = new Set<number>();
        const missingConcedeIdxs = new Set<number>();
        for (const mid of ceLayersMissingAfter) {
          const im = mid.match(/^items\[(\d+)\]$/i);
          if (im) missingItemIdxs.add(Number(im[1]));
          const cm = mid.match(/^concede_answers\[(\d+)\]$/i);
          if (cm) missingConcedeIdxs.add(Number(cm[1]));
        }
        if (ceLayersSendBackFailed) {
          // WALL-17702 A.1(b): on a failed layers send-back, REMOVE held charges and held concede
          // answers from acting (never sent to E-RECON/judges, never entered in concede answers),
          // and print them apart as `HELD: SEND-BACK CALL FAILED` (`NOT COMPLETE`).
          if (missingItemIdxs.size > 0 && Array.isArray(obj.items)) {
            const keptItems: unknown[] = [];
            obj.items.forEach((rawIt, idx) => {
              if (missingItemIdxs.has(idx)) {
                const it = rawIt && typeof rawIt === 'object' ? (rawIt as Record<string, unknown>) : {};
                const itemId = String(it.id || `items[${idx}]`).trim();
                const side = /^C/i.test(itemId) ? 'CHALLENGER' : /^D/i.test(itemId) ? 'DEFENDER' : 'BOTH';
                ceHeldRecords.push({
                  phase: 'CENTRAL_ENFORCER',
                  reader: 'CENTRAL_ENFORCER',
                  id: `items[${idx}]`,
                  side,
                  quote: `${itemId} (${String(it.kind || 'item')} -> ${String(it.grade || '')})`,
                  mark: 'HELD: SEND-BACK CALL FAILED',
                  reason: 'Central Enforcer layers send-back failed; decision held and not entered (NOT COMPLETE).',
                });
                return;
              }
              keptItems.push(rawIt);
            });
            obj.items = keptItems;
          }
          if (missingConcedeIdxs.size > 0 && Array.isArray(obj.concede_answers)) {
            const heldConcedeIds = new Set<string>();
            const keptConcedes: unknown[] = [];
            obj.concede_answers.forEach((rawC, idx) => {
              if (missingConcedeIdxs.has(idx)) {
                const rc = rawC && typeof rawC === 'object' ? (rawC as Record<string, unknown>) : {};
                const rawCid = String(rc.id || rc.link_id || `concede_answers[${idx}]`).trim();
                const normCid = rawCid.replace(/^LINK\s+/i, '').trim().toUpperCase();
                const side = /^C/i.test(normCid) ? 'CHALLENGER' : /^D/i.test(normCid) ? 'DEFENDER' : 'BOTH';
                if (normCid) heldConcedeIds.add(normCid);
                ceHeldRecords.push({
                  phase: 'CENTRAL_ENFORCER',
                  reader: 'CENTRAL_ENFORCER',
                  id: `concede_answers[${idx}]`,
                  side,
                  quote: `${normCid || rawCid} (concede_answer=${String(rc.answer || '')})`,
                  mark: 'HELD: SEND-BACK CALL FAILED',
                  reason: 'Central Enforcer layers send-back failed; concede answer held and not entered (NOT COMPLETE).',
                });
                return;
              }
              keptConcedes.push(rawC);
            });
            obj.concede_answers = keptConcedes;
            if (
              updatedDashboard &&
              Array.isArray(updatedDashboard.phase2_central_concede_answers) &&
              heldConcedeIds.size > 0
            ) {
              updatedDashboard = {
                ...updatedDashboard,
                phase2_central_concede_answers: updatedDashboard.phase2_central_concede_answers.filter(ca => {
                  const cid = String(ca.id || '').trim().replace(/^LINK\s+/i, '').trim().toUpperCase();
                  return !heldConcedeIds.has(cid);
                }),
              };
            }
          }
        } else {
          // Row 10 (`WALL-17639 #5`, `WALL-17642 #4`): after 1 send-back, any Central Enforcer decision
          // still without valid layers is NOT ENTERED (never sent to E-RECON / judges, never entered in concede answers).
          if (missingItemIdxs.size > 0 && Array.isArray(obj.items)) {
            const keptItems: unknown[] = [];
            obj.items.forEach((rawIt, idx) => {
              if (missingItemIdxs.has(idx)) {
                const it = rawIt && typeof rawIt === 'object' ? (rawIt as Record<string, unknown>) : {};
                const itemId = String(it.id || `items[${idx}]`).trim();
                const grade = String(it.grade || '').trim().toUpperCase();
                const kind = String(it.kind || 'item').trim().toLowerCase();
                const side = /^C/i.test(itemId) ? 'CHALLENGER' : /^D/i.test(itemId) ? 'DEFENDER' : 'BOTH';
                ceNotEnteredLabels.push(`${itemId}(${kind}=${grade})`);
                ceDroppedRecords.push({
                  phase: 'CENTRAL_ENFORCER',
                  reader: 'CENTRAL_ENFORCER',
                  id: `items[${idx}]`,
                  side,
                  quote: `${itemId} (${kind} -> ${grade})`,
                  mark: 'NOT ENTERED: NO LAYERS',
                  reason: 'Central Enforcer decision lacked valid layers after send-back; not entered (not sent to judges).',
                });
                return;
              }
              keptItems.push(rawIt);
            });
            obj.items = keptItems;
          }
          if (missingConcedeIdxs.size > 0 && Array.isArray(obj.concede_answers)) {
            const droppedConcedeIds = new Set<string>();
            const keptConcedes: unknown[] = [];
            obj.concede_answers.forEach((rawC, idx) => {
              if (missingConcedeIdxs.has(idx)) {
                const rc = rawC && typeof rawC === 'object' ? (rawC as Record<string, unknown>) : {};
                const rawCid = String(rc.id || rc.link_id || `concede_answers[${idx}]`).trim();
                const normCid = rawCid.replace(/^LINK\s+/i, '').trim().toUpperCase();
                const ans = String(rc.answer || '').trim().toUpperCase();
                const side = /^C/i.test(normCid) ? 'CHALLENGER' : /^D/i.test(normCid) ? 'DEFENDER' : 'BOTH';
                if (normCid) droppedConcedeIds.add(normCid);
                ceNotEnteredLabels.push(`concede:${normCid || idx}(${ans})`);
                ceDroppedRecords.push({
                  phase: 'CENTRAL_ENFORCER',
                  reader: 'CENTRAL_ENFORCER',
                  id: `concede_answers[${idx}]`,
                  side,
                  quote: `${normCid || rawCid} (concede_answer=${ans})`,
                  mark: 'NOT ENTERED: NO LAYERS',
                  reason: 'Central Enforcer concede answer lacked valid layers after send-back; not entered.',
                });
                return;
              }
              keptConcedes.push(rawC);
            });
            obj.concede_answers = keptConcedes;
            if (
              updatedDashboard &&
              Array.isArray(updatedDashboard.phase2_central_concede_answers) &&
              droppedConcedeIds.size > 0
            ) {
              const filteredCentralConcede = updatedDashboard.phase2_central_concede_answers.filter(ca => {
                const cid = String(ca.id || '').trim().replace(/^LINK\s+/i, '').trim().toUpperCase();
                return !droppedConcedeIds.has(cid);
              });
              updatedDashboard = {
                ...updatedDashboard,
                phase2_central_concede_answers: filteredCentralConcede,
              };
            }
          }
          if (ceNotEnteredLabels.length > 0) {
            filterNotes.push(`not_entered_no_layers=[${ceNotEnteredLabels.join(',')}]`);
          }
        }
      }
      // Text 10 (WALL-19998 Text 7 (a)-(b)): ONE targeted return on Central Enforcer for
      // UNDERDETERMINED collision press(es) alone when UNDECIDED_PRESSES_FINAL_ENABLED is ON.
      // No code changes any grade; untouched items stay as given.
      if (undecidedPressesFinalEnabled() && obj && Array.isArray(obj.items)) {
        const ceRequireLinks = readersLayersRuleEnabled() || leftOutLayersConsequenceEnabled();
        const ceUndReturns = findUndecidedPressesEnforcerReturns(
          obj.items,
          checklist,
          ceRequireLinks,
          cp.rounds,
        );
        if (ceUndReturns.length > 0) {
          filterNotes.push(
            `undecided_presses_return=[${ceUndReturns.map(x => `${x.id}(${x.caseKind})`).join(',')}]`,
          );
          if (stepDeadlineMs && Date.now() >= stepDeadlineMs - 30_000) {
            filterNotes.push('undecided_presses_return=NOT_SENT(out_of_step_time)');
          } else {
            const upPrompt = buildCentralEnforcerUndecidedReturnPrompt(
              ceUndReturns,
              ceRequireLinks,
            );
            const upT0 = Date.now();
            try {
              const upRes = await transports.llm.call({
                stage: 'WAVE_BJ_CENTRAL_ENFORCER_UNDECIDED_RETURN',
                seat: enfSeat.seat,
                fam: enfSeat.fam,
                model: enfSeat.api_model,
                max_tokens: seatMaxTokens(enfSeat),
                timeout_ms: PANEL_CALL_TIMEOUT_MS,
                stepDeadlineMs,
                cache_key: `${cp.run_token}:central_enforcer_undecided_ret:${enfSeat.seat}`,
                conv_id: `${cp.run_token}:central_enforcer:${enfSeat.seat}`,
                messages: [
                  ...msgs,
                  { role: 'assistant', content: res.text },
                  ...lastWordsTurns,
                  { role: 'user', content: upPrompt },
                ],
              });
              newCosts.push(
                toCallCostEntry(
                  'WAVE_BJ_CENTRAL_ENFORCER_UNDECIDED_RETURN',
                  enfSeat.seat,
                  enfSeat.api_model,
                  upRes,
                ),
              );
              const upFr = upRes.finish_reason ?? upRes.normalized_finish_reason ?? null;
              const upTrunc = upFr === 'length' || upFr === 'max_tokens' || upFr === 'MAX_TOKENS';
              const upObj = upTrunc ? null : withPlainItemIds(parseWaveBjJsonObject(upRes.text));
              if (!upObj) {
                filterNotes.push(
                  `undecided_presses_return=${upTrunc ? `truncated:${String(upFr)}` : 'unparseable'}`,
                );
              } else {
                const mergedUp = mergeCentralEnforcerUndecidedReturn(
                  obj.items as unknown[],
                  upObj,
                  ceUndReturns.flatMap(x => [x.id, ...(x.checks || [])]),
                );
                obj.items = mergedUp.items;
                if (mergedUp.updatedIds.length > 0) {
                  filterNotes.push(`undecided_presses_return_updated=[${mergedUp.updatedIds.join(',')}]`);
                }
              }
            } catch (upErr) {
              const upMsg = upErr instanceof Error ? upErr.message : String(upErr);
              newCosts.push(
                toFailedCallCostEntry(
                  'WAVE_BJ_CENTRAL_ENFORCER_UNDECIDED_RETURN',
                  enfSeat.seat,
                  enfSeat.api_model,
                  Date.now() - upT0,
                  upMsg,
                ),
              );
              filterNotes.push('undecided_presses_return=CALL_FAILED');
            }
          }
        }
      }
      const rawItems = Array.isArray(obj?.items) ? obj.items : [];
      const mappedRaw: EnforcerReferenceItem[] = rawItems
        .filter(x => x && typeof x === 'object')
        .map(x => {
          const o = x as Record<string, unknown>;
          const parsedLayers = parseLayersRecord(o.layers);
          const press = checklist.pressed_verses?.find(p => p.id === String(o.id || '').trim().toUpperCase());
          const open_words = withOpenWords<{ open_words?: string }>({}, o, o.grade)?.open_words;
          const ground = press ? withMissGround<{ miss_ground?: MissGround }>(undefined, o, { side: press.side, grade: String(o.grade || '') })?.miss_ground : undefined;
          return {
            id: String(o.id || '').trim(),
            kind: enforcerItemKind(String(o.id || '').trim(), o.kind),
            grade: String(o.grade || '').trim().toUpperCase(),
            layers: parsedLayers
              ? {
                  l1: parsedLayers.l1 || '',
                  l2: parsedLayers.l2 || '',
                  l3: parsedLayers.l3 || '',
                  ...(parsedLayers.links !== undefined ? { links: parsedLayers.links } : {}),
                  l4: parsedLayers.l4 || '',
                  ...(ground ? { miss_ground: ground } : {}),
                  ...(open_words ? { open_words } : {}),
                }
              : { l1: '', l2: '', l3: '', l4: '' },
            reason: reasonGiven(o) || statementOf(o) || '',
          };
        })
        .filter(x => Boolean(x.id) && Boolean(x.grade));
      const ungraded = enforcerItemsWithoutGrade(obj?.items);
      if (ungraded.length > 0) filterNotes.push(`grade_not_readable=[${ungraded.map(x => x.id).join(',')}]`);
      const filteredRef = filterCentralEnforcerReference(mappedRaw, checklist);
      refTable = { items: filteredRef.items };
      if (filteredRef.droppedInvalidEnums.length > 0) {
        filterNotes.push(`dropped_invalid_enums=[${filteredRef.droppedInvalidEnums.join(',')}]`);
      }
      if (filteredRef.droppedContradictions.length > 0) {
        filterNotes.push(`dropped_contradictions=[${filteredRef.droppedContradictions.join(',')}]`);
      }
      if (readersLayersRuleEnabled() && obj) {
        if (ceLayersSendBackFailed && ceLayersMissingAfter.length > 0) {
          filterNotes.push(`decisions_without_layers=[${ceLayersMissingAfter.join(',')}]`);
          const warnMsg = `LAYERS RULE (Central Enforcer): HELD: SEND-BACK CALL FAILED (NOT COMPLETE) on ${ceLayersMissingAfter.join(', ')}; held and not entered.`;
          ceAnchorWarnings.push(warnMsg);
          if (updatedDashboard) {
            updatedDashboard = {
              ...updatedDashboard,
              warnings: [...(updatedDashboard.warnings || []), warnMsg],
              ...(ceHeldRecords.length > 0
                ? { held_layer_decisions: [...(updatedDashboard.held_layer_decisions || []), ...ceHeldRecords] }
                : {}),
            };
          }
        } else if (ceLayersMissingAfter.length > 0) {
          filterNotes.push(`decisions_without_layers=[${ceLayersMissingAfter.join(',')}]`);
          const warnMsg =
            leftOutLayersConsequenceEnabled() && ceNotEnteredLabels.length > 0
              ? `LAYERS RULE (Central Enforcer): NOT ENTERED: NO LAYERS on ${ceNotEnteredLabels.join(', ')}.`
              : `LAYERS RULE VIOLATION (Central Enforcer): no layers on ${ceLayersMissingAfter.join(', ')}.`;
          if (leftOutLayersConsequenceEnabled()) ceAnchorWarnings.push(warnMsg);
          if (updatedDashboard) {
            updatedDashboard = {
              ...updatedDashboard,
              warnings: [...(updatedDashboard.warnings || []), warnMsg],
              ...(ceDroppedRecords.length > 0
                ? { dropped_layer_decisions: [...(updatedDashboard.dropped_layer_decisions || []), ...ceDroppedRecords] }
                : {}),
            };
          }
        }
      }
      newLogs.push({
        run_token: cp.run_token,
        seat: enfSeat.seat,
        seat_role: 'enforcer',
        judge_model: enfSeat.api_model,
        kind: 'enforcer_check',
        rule: 'E-CENTRAL-REF',
        item: 'CENTRAL-CHECKLIST',
        cure_status: 'RECORDED',
        cure_reason:
          `1x blind Central Enforcer graded ${refTable.items.length} canonical items in ${Date.now() - t0}ms` +
          (filterNotes.length ? `; ${filterNotes.join('; ')}` : ''),
        ...centralPromptForLog,
        full_reply: res.text,
        at: new Date().toISOString(),
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      newCosts.push(toFailedCallCostEntry('WAVE_BJ_CENTRAL_ENFORCER', enfSeat.seat, enfSeat.api_model, Date.now() - t0, msg));
      newLogs.push({
        run_token: cp.run_token,
        seat: enfSeat.seat,
        seat_role: 'enforcer',
        judge_model: enfSeat.api_model,
        kind: 'enforcer_check',
        rule: 'E-CENTRAL-REF',
        item: 'CENTRAL-CHECKLIST',
        cure_status: 'ERROR',
        cure_reason: `Central Enforcer error (fail-open to blind ledgers): ${msg.slice(0, 240)}`,
        ...centralPromptForLog,
        reply_error: msg,
        at: new Date().toISOString(),
      });
    }
  }

  const mergedCeWarnings = [...(cp.warnings || []), ...ceAnchorWarnings];
  return {
    ...cp,
    canonical_checklist: checklist,
    central_enforcer_ref: lastWords ? { ...refTable, last_words: lastWords } : refTable,
    ...(updatedDashboard !== (cp.bad_testimony_dashboard ?? null)
      ? { bad_testimony_dashboard: updatedDashboard }
      : {}),
    ...(updatedEnforcerPostures !== cp.enforcer_posture_exchanges
      ? { enforcer_posture_exchanges: updatedEnforcerPostures }
      : {}),
    ...(mergedCeWarnings.length > 0 ? { warnings: mergedCeWarnings } : {}),
    wave_bj_phase: null,
    wave_bj_recon_replies: undefined,
    wave_bj_blind_majority_disagreed: undefined,
    call_costs: newCosts,
    enforcer_log: newLogs,
    enforcer_seats_used: mergeEnforcerSeatsUsed(cp.enforcer_seats_used, newCosts),
    enforcers_partial: null,
    stage_cursor: 'SENDBACK_REREAD_GATE',
  };
}

/** The grade that a send-back gives again, with the layers and the reason given for it: all of the new entry, or none of it. */
export function takeGradeWithLayers(items: unknown[], reply: Record<string, unknown> | null, asked: string[]): unknown[] {
  const id = (x: unknown): string => String((x as Record<string, unknown> | null)?.id || '').trim().toUpperCase();
  // The return names the link as "LINK D2", and so may the reply; its answer beside the grade is read so too.
  const given = (Array.isArray(reply?.items) ? (reply!.items as unknown[]) : []).map(g => {
    const x = g as Record<string, unknown> | null;
    return x && typeof x === 'object' ? { ...x, id: linkIdOf(x) } : g;
  });
  const graded = takeEnforcerGrades(items, { items: given }, asked);
  return graded.map((x, i) => {
    const again = given.filter(g => id(g) === id(x));
    // A grade that cannot be read leaves the entry as it was, its layers too.
    if (x === items[i] || again.length !== 1) return items[i];
    const g = again[0] as Record<string, unknown>;
    if (!hasValidDecisionLayers(parseLayersRecord(g.layers), true)) return items[i];
    if (decisionStatementsEnabled() && !statementOf(g) && !statementText(g.reason)) return items[i];
    const { layers: _layers, statement: _statement, reason: _reason, ...rest } = items[i] as Record<string, unknown>;
    return { ...rest, ...g, id: rest.id, kind: (x as Record<string, unknown>).kind, grade: (x as Record<string, unknown>).grade };
  });
}

const WAVE_BJ_BREAK_COLLISION_GRADES = new Set(['DEFENDER_LINK_BROKEN', 'CHALLENGER_LINK_BROKEN']);

/**
 * Links entered conceded whose concede stands on this judge's sheet: a new grade cannot change the count, so no other
 * grade is put to the judge (Wall 18991 A, 18992). An OVERRIDE whose check still waits settles nothing yet.
 */
function settledConcedes(cp: DebateCheckpoint, ledger: VerdictLedger): Set<string> {
  const opts = buildWaveBjDeriveSeatOptions(cp, ledger);
  const out = concedesThatStand(opts.entered_conceded_links, opts.concede_answers);
  for (const ca of opts.concede_answers || []) if (ca.override_waits) out.delete(String(ca.id).trim().toUpperCase());
  return out;
}

/** The side and the link that a press is against, from the judge's sheet or, where that leaves it open, from the checklist. */
function pressedLink(col: VerdictLedger['collisions'][number], checklist?: CanonicalChecklist | null): { side: LedgerSide; link: string } | null {
  const side = collisionSideForCheck(col, checklist);
  if (!side) return null;
  const listed = checklist?.collisions?.find(c => String(c.id || '').trim().toUpperCase() === col.id.trim().toUpperCase());
  const link = side === 'DEFENDER' ? col.def_link || listed?.def_link : col.chal_link || listed?.chal_link;
  return { side, link: String(link || '').trim().toUpperCase() };
}

const refKey = (v: unknown): string => String(v || '').trim().toLowerCase().replace(/\s+/g, ' ');

/**
 * Wave BJ Hotfix 5 (`v0.73.5`, Item 1) + Hotfix 16 (`v0.73.16`, symmetric, zero-corpus):
 * Filters `E-CENTRAL-REF` diffs before Reconsideration (`E-RECON`) so:
 *  - a `DEFENDER_LINK_BROKEN` or `CHALLENGER_LINK_BROKEN` collision grade is NOT pushed when `0`
 *    seated blind judges broke that collision (`blindBreakCount === 0`); and
 *  - an `answer_check` `MISSES` grade is NOT pushed when `0` seated blind judges graded that `V`
 *    item adverse (`MISSES` or `UNANSWERED`, i.e. unanimous blind `MEETS`).
 * Keeps `E-RECON` active for `>=1`-blind breaks/`MISSES`, `UNANSWERED`, `NARROWED_SPARED`,
 * `CONCEDED`, `UNFOOTED_L4`, and de-escalations (`MISSES -> MEETS`, `*_LINK_BROKEN -> UNDERDETERMINED`).
 * STANDS on a link that its side headed NARROWED TO is not asked for either: the sheet check refuses it
 * (UNREPORTED_NARROWING), so a judge would accept what the engine then drops (Wall 20457 A).
 * Two more returns of a press are not sent, for either side (Wall 20478, 20480):
 *  - STANDS to UNDERDETERMINED, where the misses that the Enforcer found on the answers to that press are all kept back
 *    above: the judge would get the grade without its ground;
 *  - any grade of a press on a link whose concede stands: it cannot change the count.
 * A break that the Enforcer calls UNDERDETERMINED on such a kept back ground is still returned, without the ground: its
 * reason, its [L4] and the links to that [L4] are not printed (Wall 20820 C 2, 20829 D 1).
 */
export function filterWaveBjReconDiffs(
  seated: JudgeSeatOutcome[],
  ref: EnforcerReferenceTable,
  cp?: DebateCheckpoint,
): {
  diffsBySeat: Map<string, ReturnType<typeof diffLedgerAgainstReference>>;
  disagreeCountById: Map<string, number>;
  blockedZeroBlindBreaks: Array<{ item_id: string; enforcer_grade: string; press?: boolean; unprinted?: boolean }>;
} {
  const blindBreakCountByKey = new Map<string, number>();
  const blindAdverseAnswerCountById = new Map<string, number>();
  for (const j of seated) {
    for (const c of j.verdict_ledger?.collisions || []) {
      const g = String(c.grade || '').trim().toUpperCase();
      if (WAVE_BJ_BREAK_COLLISION_GRADES.has(g)) {
        const bk = `${c.id.trim().toUpperCase()}|${g}`;
        blindBreakCountByKey.set(bk, (blindBreakCountByKey.get(bk) || 0) + 1);
      }
    }
    for (const a of j.verdict_ledger?.answer_checks || []) {
      const g = String(a.grade || '').trim().toUpperCase();
      if (g === 'MISSES' || g === 'UNANSWERED') {
        const ak = a.id.trim().toUpperCase();
        blindAdverseAnswerCountById.set(ak, (blindAdverseAnswerCountById.get(ak) || 0) + 1);
      }
    }
  }

  const disagreeCountById = new Map<string, number>();
  const diffsBySeat = new Map<string, ReturnType<typeof diffLedgerAgainstReference>>();
  const blockedSeen = new Set<string>();
  const blockedZeroBlindBreaks: Array<{ item_id: string; enforcer_grade: string; press?: boolean; unprinted?: boolean }> = [];
  const headedNarrowed = new Set<string>(
    cp?.rounds
      ? [...extractDeclaredNarrowedLinkIds(cp.rounds, 'DEFENDER'), ...extractDeclaredNarrowedLinkIds(cp.rounds, 'CHALLENGER')]
      : [],
  );

  const checklist = cp?.canonical_checklist;
  const enforcerMisses = (ref.items || []).flatMap(i => {
    const grade = String(i.grade || '').trim().toUpperCase();
    if (i.kind !== 'answer_check' || (grade !== 'MISSES' && grade !== 'UNANSWERED')) return [];
    const id = i.id.trim().toUpperCase();
    const v = (checklist?.pressed_verses || []).find(x => String(x.id || '').trim().toUpperCase() === id);
    if (!v) return [];
    return [{ side: v.side, verse: refKey(v.verse), keptBack: grade === 'MISSES' && (blindAdverseAnswerCountById.get(id) || 0) === 0 }];
  });
  /** The misses that an undecided grade of the Enforcer rests on at this press are all kept back. */
  const groundKeptBack = (d: ReturnType<typeof diffLedgerAgainstReference>[number], ledger: VerdictLedger): boolean => {
    const col = ledger.collisions.find(c => c.id.trim().toUpperCase() === d.item_id.trim().toUpperCase());
    const side = col ? pressedLink(col, checklist)?.side : null;
    if (!col || !side || d.enforcer_grade !== 'UNDERDETERMINED') return false;
    const verses = new Set(collisionVersesForCheck(col, checklist).map(refKey));
    const misses = enforcerMisses.filter(m => m.side === side && verses.has(m.verse));
    return misses.length > 0 && misses.every(m => m.keptBack);
  };
  const keepBackPress = (d: ReturnType<typeof diffLedgerAgainstReference>[number], ledger: VerdictLedger, settled: Set<string>): boolean => {
    const id = d.item_id.trim().toUpperCase();
    const col = ledger.collisions.find(c => c.id.trim().toUpperCase() === id);
    const pressed = col ? pressedLink(col, checklist) : null;
    if (!col || !pressed) return false;
    const { link } = pressed;
    if (link && settled.has(link)) return true;
    return d.judge_grade === 'STANDS' && groundKeptBack(d, ledger);
  };

  for (const j of seated) {
    const rawDiffs = diffLedgerAgainstReference(j.verdict_ledger!, ref);
    const settled = cp ? settledConcedes(cp, j.verdict_ledger!) : new Set<string>();
    const filteredDiffs = rawDiffs.filter(d => {
      if (d.kind === 'link' && settled.has(d.item_id.trim().toUpperCase()) && d.enforcer_grade !== 'CONCEDED') return false;
      if (d.kind === 'link' && d.enforcer_grade === 'STANDS' && headedNarrowed.has(d.item_id.trim().toUpperCase())) {
        const bk = `${d.item_id.trim().toUpperCase()}|STANDS`;
        if (!blockedSeen.has(bk)) {
          blockedSeen.add(bk);
          blockedZeroBlindBreaks.push({ item_id: d.item_id, enforcer_grade: 'STANDS' });
        }
        return false;
      }
      if (d.kind === 'collision' && keepBackPress(d, j.verdict_ledger!, settled)) {
        const bk = `${d.item_id.trim().toUpperCase()}|${d.enforcer_grade}`;
        if (!blockedSeen.has(bk)) {
          blockedSeen.add(bk);
          blockedZeroBlindBreaks.push({ item_id: d.item_id, enforcer_grade: d.enforcer_grade, press: true });
        }
        return false;
      }
      if (d.kind === 'collision') {
        const eg = String(d.enforcer_grade || '').trim().toUpperCase();
        if (WAVE_BJ_BREAK_COLLISION_GRADES.has(eg)) {
          const bk = `${d.item_id.trim().toUpperCase()}|${eg}`;
          if ((blindBreakCountByKey.get(bk) || 0) === 0) {
            if (!blockedSeen.has(bk)) {
              blockedSeen.add(bk);
              blockedZeroBlindBreaks.push({ item_id: d.item_id, enforcer_grade: eg });
            }
            return false;
          }
        }
      }
      if (d.kind === 'answer_check') {
        const eg = String(d.enforcer_grade || '').trim().toUpperCase();
        if (eg === 'MISSES') {
          const ak = d.item_id.trim().toUpperCase();
          if ((blindAdverseAnswerCountById.get(ak) || 0) === 0) {
            const bk = `${ak}|${eg}`;
            if (!blockedSeen.has(bk)) {
              blockedSeen.add(bk);
              blockedZeroBlindBreaks.push({ item_id: d.item_id, enforcer_grade: eg });
            }
            return false;
          }
        }
      }
      return true;
    }).map(d => {
      if (d.kind !== 'collision' || !groundKeptBack(d, j.verdict_ledger!)) return d;
      const bk = `${d.item_id.trim().toUpperCase()}|UNPRINTED`;
      if (!blockedSeen.has(bk)) {
        blockedSeen.add(bk);
        blockedZeroBlindBreaks.push({ item_id: d.item_id, enforcer_grade: d.enforcer_grade, unprinted: true });
      }
      return { ...d, ground_kept_back: true };
    });
    diffsBySeat.set(j.seat, filteredDiffs);
    for (const d of filteredDiffs) {
      const key = d.item_id.toUpperCase();
      disagreeCountById.set(key, (disagreeCountById.get(key) || 0) + 1);
    }
  }

  return { diffsBySeat, disagreeCountById, blockedZeroBlindBreaks };
}

/** The breaks that a judge's reconsideration replies give, in the form whose verses are fetched from the KJV table. */
function reconBreakCollisions(
  ledger: VerdictLedger | null | undefined,
  replies: ReconsiderationReply[],
  refById: Map<string, EnforcerReferenceItem>,
): VerdictLedger['collisions'] {
  return replies.flatMap(r => {
    const grade = resolveValidatedReconAcceptGrade(r, refById.get(r.item_id.toUpperCase()));
    if (grade !== 'DEFENDER_LINK_BROKEN' && grade !== 'CHALLENGER_LINK_BROKEN') return [];
    const base = ledger?.collisions.find(c => c.id.toUpperCase() === r.item_id.toUpperCase());
    return [
      {
        id: r.item_id,
        def_link: base?.def_link ?? null,
        chal_link: base?.chal_link ?? null,
        verse: base?.verse || '',
        grade,
        pressed_verse: r.pressed_verse || base?.pressed_verse,
        layers: r.layers,
      },
    ];
  });
}

/**
 * Wave BJ Hotfix 1 (`v0.73.1`): Phase 3 ONLY (`E-RECON`, 1 bounded LLM phase per step with `stepDeadlineMs`).
 */
export async function runWaveBjReconPhaseForOutcomes(
  cp: DebateCheckpoint,
  outcomes: JudgeSeatOutcome[],
  transports?: OrchestratorTransports,
  sharedStepDeadlineMs?: number,
): Promise<{
  outcomesWithThreads: JudgeSeatOutcome[];
  repliesBySeat: Record<string, ReconsiderationReply[]>;
  blindMajorityDisagreed: string[];
  costs: CallCostEntry[];
  logs: EnforcerLogEntry[];
  itemsSent: number;
  madeLlmCalls: boolean;
}> {
  const ref: EnforcerReferenceTable = cp.central_enforcer_ref || { items: [] };
  const stepDeadlineMs = sharedStepDeadlineMs ?? Date.now() + PANEL_RESERVE_SUB_STEP_BUDGET_MS;
  const addedCosts: CallCostEntry[] = [];
  const addedLogs: EnforcerLogEntry[] = [];
  const seated = outcomes.filter(j => !j.removed && j.verdict_ledger);

  const { diffsBySeat, disagreeCountById, blockedZeroBlindBreaks } = filterWaveBjReconDiffs(seated, ref, cp);
  for (const blk of blockedZeroBlindBreaks) {
    const kindLabel = blk.enforcer_grade === 'MISSES' ? 'answer_check MISSES' : 'collision break';
    addedLogs.push({
      run_token: cp.run_token,
      seat: cp.seats?.enforcer?.seat || 'enforcer',
      seat_role: 'enforcer',
      judge_model: cp.seats?.enforcer?.api_model || null,
      kind: 'enforcer_check',
      rule: 'E-RECON-GUARD',
      item: blk.item_id,
      cure_status: 'RECORD-ONLY',
      cure_reason: blk.unprinted
        ? `Returned without its reason, [L4] and links: E-CENTRAL-REF ${blk.item_id}=${blk.enforcer_grade}; the misses it rests on are kept back`
        : blk.press
        ? `Not returned: E-CENTRAL-REF ${blk.item_id}=${blk.enforcer_grade}; its link stands conceded, or the misses it rests on are kept back`
        : blk.enforcer_grade === 'STANDS'
        ? `Not returned: E-CENTRAL-REF ${blk.item_id}=STANDS; its own side headed ${blk.item_id} NARROWED TO, and the sheet check refuses STANDS for such a link`
        : `Blocked 0/${seated.length}-blind E-CENTRAL-REF ${kindLabel} (${blk.item_id}=${blk.enforcer_grade}) from pushing into E-RECON`,
      at: new Date().toISOString(),
    });
  }
  const blindMajorityDisagreed = [...disagreeCountById.entries()]
    .filter(([, cnt]) => cnt >= 2)
    .map(([id]) => id);

  const repliesBySeat: Record<string, ReconsiderationReply[]> = {};
  const threadsBySeat = new Map<string, Array<{ role: string; content: string }>>();
  const resultAfterRecon = new Map<string, { text: string; older: boolean }>();
  const reconRepliesRaw: Array<{
    seat: string;
    fam: ModelSeatConfig['fam'];
    model: string;
    msgs: Array<{ role: string; content: string }>;
    text: string;
    maxTokens: number;
  }> = [];
  const partBBlock = formatDashboardPartBBlock(cp.bad_testimony_dashboard);
  const withdrawnItems = withdrawnAnswerItems(cp.rounds, cp.canonical_checklist);
  let totalItemsSent = 0;
  let madeLlmCalls = false;

  await Promise.all(
    seated.map(async j => {
      const diffs = diffsBySeat.get(j.seat) || [];
      const withdrawn = withdrawnItems.flatMap(item => {
        const grade = j.verdict_ledger!.collisions.find(c => c.id.trim().toUpperCase() === item.item_id.toUpperCase())?.grade;
        const sent = diffs.some(d => d.item_id.trim().toUpperCase() === item.item_id.toUpperCase());
        if (!grade || (grade as string) === 'UNREADABLE' || sent) return [];
        // A mark on which the Enforcer differs is asked for above, as its own item.
        const own_marks = Object.fromEntries(
          item.presses.flatMap(p => {
            const same = (id: string): boolean => id.trim().toUpperCase() === p.id.toUpperCase();
            const mark = j.verdict_ledger!.answer_checks.find(a => same(a.id))?.grade;
            return mark && mark !== 'UNREADABLE' && !diffs.some(d => same(d.item_id)) ? [[p.id, mark]] : [];
          }),
        );
        return [{ ...item, judge_grade: grade as string, own_marks }];
      });
      const dualAlarm = Boolean(j.derived_outcome?.dual_self_supported_alarm);
      const baseThread = Array.isArray(j.conversation_messages) ? [...j.conversation_messages] : [];
      threadsBySeat.set(j.seat, baseThread);
      if (!transports || (diffs.length === 0 && withdrawn.length === 0 && !dualAlarm && !partBBlock)) {
        repliesBySeat[j.seat] = [];
        return;
      }
      madeLlmCalls = true;
      totalItemsSent += diffs.length + withdrawn.length + (dualAlarm ? 1 : 0);
      const seatCfg = findSeatConfig(cp, j.seat) || {
        seat: j.seat,
        fam: j.fam,
        api_model: j.api_model,
      };
      const phase2Notice = isPhase2JudgesActive(
        resolveBadTestimonyDashboardConfig(cp.request?.bad_testimony_dashboard),
      );
      const prints = reconPrints(cp.rounds, cp.canonical_checklist, diffs, j.verdict_ledger!.links.filter(l => l.ground_check === NO_GROUND_QUOTED).map(l => l.id));
      const userPrompt = buildReconsiderationUserPrompt(diffs, dualAlarm, phase2Notice, undefined, {
        defense: j.derived_outcome?.defense_standing || j.defense_standing,
        challenge: j.derived_outcome?.challenge_standing || j.challenge_standing,
      }, ref.last_words, withdrawn, prints);
      const msgs = appendDashboardPartBToUserMessages(
        [...baseThread, { role: 'user', content: userPrompt }],
        cp.bad_testimony_dashboard,
      );
      const reconConvKey = `${cp.run_token}:${j.second_judging_used ? 'judge2' : 'judge'}:${j.seat}`;
      const t0 = Date.now();
      try {
        const res = await transports.llm.call({
          stage: 'WAVE_BJ_RECONSIDERATION',
          seat: j.seat,
          fam: j.fam,
          model: j.api_model,
          max_tokens: seatMaxTokens(seatCfg),
          timeout_ms: PANEL_CALL_TIMEOUT_MS,
          stepDeadlineMs,
          cache_key: reconConvKey,
          conv_id: reconConvKey,
          messages: msgs,
        });
        addedCosts.push(toCallCostEntry('WAVE_BJ_RECONSIDERATION', j.seat, j.api_model, res));
        threadsBySeat.set(j.seat, [...msgs, { role: 'assistant', content: res.text }]);
        reconRepliesRaw.push({
          seat: j.seat,
          fam: j.fam,
          model: j.api_model,
          msgs,
          text: res.text,
          maxTokens: seatMaxTokens(seatCfg),
        });
        const obj = parseWaveBjJsonObject(res.text);
        const diffById = new Map(diffs.map(d => [d.item_id.trim().toUpperCase(), d]));
        // The items that are the judge's own to grade: the collision, and its marks on the answers pressed there.
        const ownItems = new Map<string, { kind: 'collision' | 'answer_check'; grade: string }>([
          ...withdrawn.map(w => [w.item_id.toUpperCase(), { kind: 'collision' as const, grade: w.judge_grade }] as const),
          ...withdrawn.flatMap(w =>
            Object.entries(w.own_marks).map(([id, grade]) => [id.toUpperCase(), { kind: 'answer_check' as const, grade }] as const),
          ),
        ]);
        // WALL-19991 C 4 / WALL-19997 D / WALL-19999 C 4 (0 vs 0 Alarm clapper):
        // Keep alarm-eligible own items strictly separate from withdrawn ownItems so untouched items
        // are never flagged MISSING_ITEM or logged under E-WITHDRAWN-ANSWER.
        const alarmOwnItems = new Map<string, { kind: EnforcerReferenceItem['kind']; grade: string }>();
        if (dualAlarm && j.verdict_ledger) {
          for (const l of j.verdict_ledger.links || []) {
            const idUp = l.id.trim().toUpperCase();
            if (idUp && !diffById.has(idUp) && !ownItems.has(idUp)) {
              alarmOwnItems.set(idUp, { kind: 'link', grade: l.status });
            }
          }
          for (const a of j.verdict_ledger.answer_checks || []) {
            const idUp = a.id.trim().toUpperCase();
            if (idUp && !diffById.has(idUp) && !ownItems.has(idUp)) {
              alarmOwnItems.set(idUp, { kind: 'answer_check', grade: a.grade });
            }
          }
          for (const c of j.verdict_ledger.collisions || []) {
            const idUp = c.id.trim().toUpperCase();
            if (idUp && !diffById.has(idUp) && !ownItems.has(idUp)) {
              alarmOwnItems.set(idUp, { kind: 'collision', grade: c.grade });
            }
          }
        }
        let usedWholeLedgerFallback = false;
        let resultGiven = resultStatementOf(obj);
        let parsedReplies: ReconsiderationReply[] = [];
        const toReply = (o: Record<string, unknown>): ReconsiderationReply => {
          const itemId = String(o.item_id || '').trim();
          const idUp = itemId.toUpperCase();
          const diffMatch = diffById.get(idUp);
          const own = ownItems.get(idUp);
          const alarmOwn = !diffMatch && !own ? alarmOwnItems.get(idUp) : undefined;
          const rawNg = o.new_grade ? String(o.new_grade).trim() : own?.grade || '';
          const normNg = rawNg
            ? (diffMatch ? normalizeWaveBjGradeByKind(diffMatch.kind, rawNg) : null) ||
              (own ? normalizeWaveBjGradeByKind(own.kind, rawNg) : null) ||
              (alarmOwn ? normalizeWaveBjGradeByKind(alarmOwn.kind, rawNg) : null) ||
              rawNg.replace(/\s*\([^)]*\)\s*$/, '').trim().toUpperCase().replace(/\s+/g, '_')
            : undefined;
          const rawAction = String(o.action || '').trim().toUpperCase();
          const alarmOrigNorm = alarmOwn
            ? normalizeWaveBjGradeByKind(alarmOwn.kind, alarmOwn.grade) || alarmOwn.grade
            : undefined;
          const alarmChanged = Boolean(alarmOwn && rawAction !== 'HOLD' && normNg && normNg !== alarmOrigNorm);
          const parsedMeanings = parseMeaningsField(o.meanings);
          const parsedRowsAns = parseRowsAnsweredField(o.rows_answered);
          // What the ground of a grade is read by: the side of the press, by the checklist, and the grade the judge ends on.
          const graded = {
            side: cp.canonical_checklist?.pressed_verses?.find(p => p.id.trim().toUpperCase() === idUp)?.side,
            grade: diffMatch && !own && rawAction !== 'ACCEPT' ? diffMatch.judge_grade : alarmOwn && !alarmChanged ? alarmOrigNorm : normNg || diffMatch?.enforcer_grade,
          };
          return {
            item_id: itemId,
            action: own || alarmChanged || rawAction === 'ACCEPT' ? 'ACCEPT' : 'HOLD',
            ...(own ? { own_grade: own.kind } : alarmChanged && alarmOwn ? { own_grade: alarmOwn.kind } : {}),
            ...(normNg ? { new_grade: normNg } : {}),
            ...(typeof o.pressed_verse === 'string' && o.pressed_verse.trim() ? { pressed_verse: o.pressed_verse.trim() } : {}),
            ...(typeof o.quoted_answer === 'string' && o.quoted_answer.trim() ? { quoted_answer: o.quoted_answer.trim() } : {}),
            ...(typeof o.why_not_fit === 'string' && o.why_not_fit.trim() ? { why_not_fit: o.why_not_fit.trim() } : {}),
            ...(parsedMeanings ? { meanings: parsedMeanings } : {}),
            ...(typeof o.both_agree === 'string' && o.both_agree.trim() ? { both_agree: o.both_agree.trim() } : {}),
            ...(parsedRowsAns ? { rows_answered: parsedRowsAns } : {}),
            ...(typeof o.missed_half === 'string' && o.missed_half.trim() ? { missed_half: o.missed_half.trim() } : {}),
            ...parseSameAsFields(o),
            ...(prints.length > 0 && Array.isArray(o.shown) ? { shown: parseReconShown(o.shown) } : {}),
            // A link struck as circular keeps the TEST beside its `reason` (Wall 20325 C).
            layers: layersOfReply(parseLayersRecord(o.layers), o, graded, reasonIsCircular(reasonGiven(o))),
            reason: reasonGiven(o),
          };
        };
        const repliesOf = (list: unknown[]): ReconsiderationReply[] =>
          list
            .filter(x => x && typeof x === 'object')
            .map(x => toReply(x as Record<string, unknown>))
            .filter(x => Boolean(x.item_id));
        if (Array.isArray(obj?.replies)) {
          parsedReplies = repliesOf(obj.replies);
        } else if (obj && Array.isArray(obj.links) && Array.isArray(obj.answer_checks) && Array.isArray(obj.collisions)) {
          // Hotfix 2 (`v0.73.2`, `B3`) + 0 vs 0 Alarm clapper: diff-restricted whole-ledger fallback
          // (plus grounded grade changes on alarm-eligible items when `dualAlarm` is active).
          usedWholeLedgerFallback = true;
          parsedReplies = extractWholeLedgerReconFallback(
            obj,
            diffs,
            cp.canonical_checklist,
            dualAlarm ? j.verdict_ledger : null,
          );
        }
        // The quotes for the grade a judge ends on (Wall 19052): what is missing is asked for in the one return.
        const notShown = (): LedgerDefect[] =>
          prints.flatMap(p => {
            const r = parsedReplies.find(x => x.item_id.trim().toUpperCase() === p.item_id.trim().toUpperCase());
            const reasons = r ? reconShownFaults(p, r.action === 'ACCEPT' ? p.enforcer_grade : p.judge_grade, r.shown || [], cp.rounds) : [];
            if (reasons.length > 0 && !needsNoLayers(p.kind, r!.action === 'ACCEPT' ? p.enforcer_grade : p.judge_grade) && !hasValidLayerLinks(r!.layers, true)) reasons.push('`links` are missing in `layers`');
            return reasons.length > 0 ? [{ item_id: p.item_id, code: 'MISSING_FOUR_PARTS' as const, reason: reasons.join('; ') }] : [];
          });
        // Every reply brings its sentence (Wall 19282, 5); one that ends on MEETS also its quote (Wall 19217 C 1, C 3, C 4). What is missing is asked for once.
        const finalKind = (r: ReconsiderationReply) => r.own_grade ?? diffById.get(r.item_id.trim().toUpperCase())?.kind;
        const finalGrade = (r: ReconsiderationReply): string | undefined => {
          const d = diffById.get(r.item_id.trim().toUpperCase());
          return r.own_grade ? r.new_grade : r.action === 'HOLD' ? d?.judge_grade : r.new_grade || d?.enforcer_grade;
        };
        const reconConseqOn = resolveJudgesLayersRuleConfig(cp.request?.judges_layers_rule).consequence_enabled;
        const linksAreMissing = (r: ReconsiderationReply): boolean =>
          Boolean(r.layers) && countSubstantiveLowerLayers(r.layers!) >= 2 && isSubstantiveLayerValue(r.layers!.l4, false) && !hasValidLayerLinks(r.layers, true);
        /** The sentence of a reply; null where it has none and one is asked for. */
        const saidIn = (r: ReconsiderationReply): string | null | undefined =>
          decisionStatementsEnabled() ? reasonAsStatement(finalGrade(r), r.reason) ?? whyOfBreak(finalGrade(r), r.why_not_fit) ?? statementText(r.layers?.statement) ?? null : undefined;
        const sentenceFaults = (): LedgerDefect[] =>
          parsedReplies.flatMap(r => {
            if (!decisionStatementsEnabled()) return [];
            const kind = finalKind(r);
            const isMeets = needsNoLayers(kind, finalGrade(r));
            const id = r.item_id.trim().toUpperCase();
            const side = j.verdict_ledger!.answer_checks.find(a => a.id.trim().toUpperCase() === id)?.side;
            const said = isMeets ? statementText(r.reason) : saidIn(r);
            if (said && (!isMeets || quoteStandsInRounds(said, side, cp.rounds))) return [];
            if (!said && r.own_grade) return []; // named by the check of own grades
            return [{ item_id: r.item_id, code: 'MISSING_FOUR_PARTS' as const, reason: said ? `\`statement\` quotes no words that stand in the rounds of the ${side}` : `missing \`${kind === 'collision' ? 'reason' : 'statement'}\`${!isMeets && reconConseqOn && linksAreMissing(r) ? '; `links` are missing in `layers`' : ''}` }];
          });
        const shownFaultsAtFirst = new Set(notShown().map(d => d.item_id.trim().toUpperCase()));
        // WALL-17705 #4: when consequence switch is ON, send back ONCE for missing `links` on E-RECON replies
        // whose lower layers + l4 are already present, before refusal.
        const returnedForLinks = new Set<string>();
        if (reconConseqOn && parsedReplies.length > 0 && Date.now() < stepDeadlineMs - 15_000) {
          const repliesMissingOnlyLinks = parsedReplies.filter(
            r =>
              r.layers &&
              !needsNoLayers(finalKind(r), finalGrade(r)) &&
              !shownFaultsAtFirst.has(r.item_id.trim().toUpperCase()) &&
              saidIn(r) !== null && // asked for below, with its links
              linksAreMissing(r),
          );
          if (repliesMissingOnlyLinks.length > 0) {
            const targetIds = repliesMissingOnlyLinks.map(r => r.item_id);
            targetIds.forEach(id => returnedForLinks.add(id.trim().toUpperCase()));
            const linksPrompt = [
              ...(phase2Notice ? [JUDGES_NOTICE, ''] : []),
              `The following reconsideration item(s) are missing required \`links\`: ${targetIds.join(', ')}.`,
              VERBATIM_LINKS_RULE_LINE,
              'Return ONLY `links` for those exact item_id(s) without changing any grade or action.',
              'RETURN STRICT JSON AND NOTHING ELSE:',
              '{"replies":[{"item_id":"P1","links":{"l1":"...","l2":"...","l3":"..."}}]}',
            ].join('\n');
            const currentThread = threadsBySeat.get(j.seat) || [...msgs, { role: 'assistant', content: res.text }];
            const linksMsgs = [...currentThread, { role: 'user', content: linksPrompt }];
            const lT0 = Date.now();
            try {
              const linksRes = await transports.llm.call({
                stage: 'WAVE_BJ_RECONSIDERATION_LINKS_SENDBACK',
                seat: j.seat,
                fam: j.fam,
                model: j.api_model,
                max_tokens: seatMaxTokens(seatCfg),
                timeout_ms: PANEL_CALL_TIMEOUT_MS,
                stepDeadlineMs,
                cache_key: reconConvKey,
                conv_id: reconConvKey,
                messages: linksMsgs,
              });
              addedCosts.push(toCallCostEntry('WAVE_BJ_RECONSIDERATION_LINKS_SENDBACK', j.seat, j.api_model, linksRes));
              threadsBySeat.set(j.seat, [...linksMsgs, { role: 'assistant', content: linksRes.text }]);
              const linksObj = parseWaveBjJsonObject(linksRes.text);
              const rawLinksList = Array.isArray(linksObj?.replies)
                ? linksObj.replies
                : Array.isArray(linksObj?.items)
                  ? linksObj.items
                  : [];
              const linksById = new Map<string, Record<string, string>>();
              for (const rawItem of rawLinksList) {
                if (!rawItem || typeof rawItem !== 'object') continue;
                const rec = rawItem as Record<string, unknown>;
                const idKey = String(rec.item_id || rec.id || '').trim().toUpperCase();
                if (!idKey) continue;
                const nestedLayers = parseLayersRecord(rec.layers);
                const candidateLinks = coerceLinksToObject(nestedLayers?.links ?? rec.links);
                if (candidateLinks) linksById.set(idKey, candidateLinks);
              }
              parsedReplies = parsedReplies.map(r => {
                const patch = linksById.get(r.item_id.trim().toUpperCase());
                return patch && r.layers ? { ...r, layers: { ...r.layers, links: patch } } : r;
              });
              addedLogs.push({
                run_token: cp.run_token,
                seat: j.seat,
                seat_role: j.role === 'panel' || j.role === 'reserve' ? 'panel' : 'alternate',
                judge_model: j.api_model,
                kind: 'sendback',
                rule: 'E-RECON-LINKS-SENDBACK',
                item: targetIds.join(',').slice(0, 200),
                cure_status: linksById.size > 0 ? 'FILLED' : 'NO_LINKS_RETURNED',
                cure_reason: `Sent 1-shot links send-back for ${targetIds.length} item(s); filled=${linksById.size}`,
                ...cutEnforcerLogPrompt(linksPrompt),
                ...wholeLogReply(String(linksRes.text || '')),
                at: new Date().toISOString(),
              });
            } catch (linksErr) {
              const lMsg = linksErr instanceof Error ? linksErr.message : String(linksErr);
              addedCosts.push(
                toFailedCallCostEntry(
                  'WAVE_BJ_RECONSIDERATION_LINKS_SENDBACK',
                  j.seat,
                  j.api_model,
                  Date.now() - lT0,
                  lMsg,
                ),
              );
            }
          }
        }
        // An own grade that cannot be entered goes back once, with the reason; the judge learns which of its grades was refused (Wall 19016 B 1).
        const refusedOwn = async (): Promise<LedgerDefect[]> => {
          const hasAlarmOwn =
            dualAlarm &&
            parsedReplies.some(r => Boolean(r.own_grade) && alarmOwnItems.has(r.item_id.trim().toUpperCase()));
          if (withdrawn.length === 0 && !hasAlarmOwn) return [];
          const breaks = reconBreakCollisions(j.verdict_ledger, parsedReplies, new Map());
          const hydrated = await hydrateWaveBjKjvMap(cp, [{ links: [], answer_checks: [], collisions: breaks }], transports);
          const left = withdrawn
            .filter(w => !parsedReplies.some(r => r.item_id.toUpperCase() === w.item_id.toUpperCase()))
            .map(w => ({
              item_id: w.item_id,
              code: 'MISSING_ITEM' as const,
              reason: `Collision ${w.item_id} (${j.verdict_ledger!.collisions.find(c => c.id.trim().toUpperCase() === w.item_id.toUpperCase())?.verse || ''}) from the shared checklist was omitted (no grade given).`,
            }));
          const tried = applyReconsiderationAndOversight(j.verdict_ledger!, j.seat, ref, parsedReplies, [], undefined, {
            rounds: cp.rounds,
            checklist: cp.canonical_checklist,
            kjvCheckFn: buildWaveBjKjvCheckFn(cp, hydrated),
            kjvTextByRef: hydrated.kjvMap,
          }, { oversightFindingsToJudgeOnly: true, null_keystones: nullKeystones(cp) });
          return [...left, ...(tried.refused_own || [])];
        };
        let ownRefused = await refusedOwn();
        const faults = ownRefused.filter(d => !returnedForLinks.has(d.item_id.toUpperCase()));
        // A break refused for the judge's own mark on its verse goes back with that mark: either of the two may be changed.
        const firstVerse = (s: string): string => extractAllCanonicalKjvRefs(s)[0]?.key || '';
        const marksBesideWithdrawn = withdrawn.flatMap((w): LedgerDefect[] => {
          const at = (id: string): boolean => faults.some(d => d.item_id.toUpperCase() === id.toUpperCase());
          if (!faults.some(d => d.code === 'INTERNAL_CONTRADICTION' && d.item_id.toUpperCase() === w.item_id.toUpperCase())) return [];
          const verse = firstVerse(parsedReplies.find(r => r.item_id.toUpperCase() === w.item_id.toUpperCase())?.pressed_verse || '');
          return w.presses
            .filter(p => w.own_marks[p.id] && firstVerse(p.verse) === verse && !at(p.id))
            .map(p => ({ item_id: p.id, code: 'INTERNAL_CONTRADICTION', reason: WITHDRAWN_ANSWER_MARKS }));
        });
        const marksBesideIds = new Set(marksBesideWithdrawn.map(d => d.item_id.toUpperCase()));
        const marksBesideAlarm: LedgerDefect[] = [];
        if (dualAlarm && j.verdict_ledger) {
          for (const f of faults) {
            if (f.code !== 'INTERNAL_CONTRADICTION') continue;
            const cIdUp = f.item_id.toUpperCase();
            if (!alarmOwnItems.has(cIdUp)) continue;
            const r = parsedReplies.find(x => x.item_id.trim().toUpperCase() === cIdUp);
            const verse = firstVerse(r?.pressed_verse || '');
            if (!verse) continue;
            const sideTarget =
              r?.new_grade === 'DEFENDER_LINK_BROKEN'
                ? 'DEFENDER'
                : r?.new_grade === 'CHALLENGER_LINK_BROKEN'
                  ? 'CHALLENGER'
                  : null;
            for (const a of j.verdict_ledger.answer_checks || []) {
              const aIdUp = a.id.trim().toUpperCase();
              if (!alarmOwnItems.has(aIdUp)) continue;
              if (sideTarget && a.side !== sideTarget) continue;
              if (firstVerse(a.verse) !== verse) continue;
              if (faults.some(d => d.item_id.toUpperCase() === aIdUp) || marksBesideIds.has(aIdUp)) continue;
              marksBesideIds.add(aIdUp);
              marksBesideAlarm.push({ item_id: a.id, code: 'INTERNAL_CONTRADICTION', reason: WITHDRAWN_ANSWER_MARKS });
            }
          }
        }
        const marksBeside = [...marksBesideWithdrawn, ...marksBesideAlarm];
        const notShownNow = notShown();
        const toReturn = [...faults, ...marksBeside, ...notShownNow, ...sentenceFaults()];
        // The grades that the kept statement speaks of; where one of them ends otherwise, the statement is an older one (Wall 19387 D 2).
        const gradesNow = (): string => parsedReplies.map(r => `${r.item_id.trim().toUpperCase()} ${finalGrade(r) ?? r.action}`).sort().join('|');
        let stated = gradesNow();
        if (toReturn.length > 0 && Date.now() < stepDeadlineMs - 15_000) {
          const returnedShownIds = new Set(notShownNow.map(d => d.item_id.trim().toUpperCase()));
          const returnedShownPrints = prints.filter(p => returnedShownIds.has(p.item_id.trim().toUpperCase()));
          const returnPrompt = buildVerdictLedgerRetryUserPrompt(toReturn, phase2Notice, {
            onlyItemsAtFault: true,
            ...(returnedShownPrints.length > 0 ? { reconShownPrints: returnedShownPrints } : {}),
          });
          const returnMsgs = [...(threadsBySeat.get(j.seat) || []), { role: 'user', content: returnPrompt }];
          const returnStage = 'WAVE_BJ_RECONSIDERATION_OWN_SENDBACK';
          const rT0 = Date.now();
          try {
            const again = await transports.llm.call({
              stage: returnStage,
              seat: j.seat,
              fam: j.fam,
              model: j.api_model,
              max_tokens: seatMaxTokens(seatCfg),
              timeout_ms: PANEL_CALL_TIMEOUT_MS,
              stepDeadlineMs,
              cache_key: reconConvKey,
              conv_id: reconConvKey,
              messages: returnMsgs,
            });
            addedCosts.push(toCallCostEntry(returnStage, j.seat, j.api_model, again));
            threadsBySeat.set(j.seat, [...returnMsgs, { role: 'assistant', content: again.text }]);
            const o = parseWaveBjJsonObject(again.text);
            // This reply answers only what was sent back: its statement takes the place of the first where it speaks of both sides (Wall 19382 B).
            const resultNow = resultStatementOf(o);
            const takesPlace = Boolean(resultNow && (!resultGiven || namesBothSides(resultNow)));
            if (takesPlace) resultGiven = resultNow;
            const firstLayers = new Map<string, ReconsiderationReply['layers']>();
            const given = repliesOf(
              [o?.links, o?.answer_checks, o?.collisions, o?.replies]
                .flatMap(list => (Array.isArray(list) ? list : []))
                .map(x => {
                  if (!x || typeof x !== 'object') return x;
                  const item_id = x.item_id ?? x.id;
                  // A blank, "null", "none" or "-" is an absence (Walls 19418 B 1, 19430 AG-6).
                  const filled = (v: unknown): boolean => (typeof v === 'string' ? !/^\s*(?:null|undefined|none|n\/a|[-\u2013\u2014]*)\s*$/i.test(v) : v !== undefined && v !== null);
                  const new_grade = [x.new_grade, x.grade, x.status].find(filled);
                  const idUp = String(item_id || '').trim().toUpperCase();
                  const sent = diffById.get(idUp);
                  // A sentence given in the return, in either field, takes the place of the first (Wall 19282, 3).
                  const kind = (sent ?? ownItems.get(idUp) ?? alarmOwnItems.get(idUp))?.kind;
                  const isCheck = kind === 'answer_check';
                  const said = isCheck ? statementOf(x) ?? statementText(x.reason) : statementText(x.reason) ?? statementOf(x);
                  // The return asks for what was missing: the rest of the first reply stands, for an own item too (Wall 19340 C).
                  const before = parsedReplies.find(r => r.item_id.trim().toUpperCase() === idUp);
                  // The TEST asked for on a link struck as circular stands beside its `reason`, and does not take its place.
                  const testAlone = kind === 'link' && !statementText(x.reason) && reasonIsCircular(before?.reason);
                  const saidNow = decisionStatementsEnabled() && said && !testAlone ? { reason: said } : {};
                  const given = Object.fromEntries(Object.entries(x).filter(([, v]) => filled(v)));
                  const norm = (g: unknown): string => (g && kind ? String(normalizeWaveBjGradeByKind(kind, String(g)) ?? '') : '');
                  // A grade that is not the judge's own is an ACCEPT of it, a third grade too (Wall 19437 C).
                  // On a 0 vs 0 alarm send-back, ledger-shaped items (`answer_checks`/`collisions`/`links` with no `action` field)
                  // that change an alarm-eligible item's grade are also ACCEPT (never dropped as HOLD).
                  const alarmItem = !sent && !ownItems.has(idUp) ? alarmOwnItems.get(idUp) : undefined;
                  const taken = Boolean(
                    (sent && norm(new_grade) && norm(new_grade) !== norm(sent.judge_grade)) ||
                      (alarmItem && norm(new_grade) && norm(new_grade) !== norm(alarmItem.grade)),
                  );
                  const again = before && norm(new_grade) === norm(finalGrade(before));
                  const action = filled(x.action) ? x.action : (new_grade && !again ? (taken ? 'ACCEPT' : 'HOLD') : before?.action);
                  // ACCEPT without a grade, after an ACCEPT, stays on the grade of the first reply (Wall 19430 AG-1).
                  const grade = new_grade ?? (before?.action === 'ACCEPT' && (before.own_grade || toReply({ item_id, action }).action === 'ACCEPT') ? before.new_grade : undefined);
                  // With another grade than the first reply ends on, nothing of its argument is carried over (Wall 19391 A). The action is read as the reader of a reply reads it: ACCEPT, else HOLD (Wall 19418 B 2).
                  // An item of the 0 vs 0 review whose ground is read ends, when it is held, on the grade that the sheet has (Wall 21009).
                  const heldOn = breakRowsOn(alarmItem?.grade) || (alarmItem?.grade === 'MISSES' && missGroundReadFor(cp.canonical_checklist?.pressed_verses?.find(p => p.id.trim().toUpperCase() === idUp)?.side)) ? alarmItem?.grade : undefined;
                  const endOf = (r: ReconsiderationReply): string | undefined => (r.action === 'HOLD' && heldOn ? heldOn : finalGrade(r));
                  const ends = sent || heldOn ? endOf(toReply({ item_id, action, new_grade: grade })) : grade;
                  const first = before && norm(ends) === norm(endOf(before)) ? before : undefined;
                  const layers = given.layers && typeof given.layers === 'object' && !Array.isArray(given.layers) ? { ...first?.layers, ...given.layers } : first?.layers;
                  const mergeReconShown = (
                    prev: ReconShown[] | undefined,
                    nextRaw: unknown,
                  ): ReconShown[] | undefined => {
                    if (!Array.isArray(nextRaw)) return prev;
                    const nextShown = parseReconShown(nextRaw);
                    if (nextShown.length === 0) return prev;
                    if (kind !== 'link' || !prev?.length) return nextShown;
                    const hasNextLayer = (re: RegExp): boolean => nextShown.some(s => re.test(s.layer || ''));
                    const hasCircularNext = hasNextLayer(/CIRCULAR/i);
                    const keepFromPrev = prev.filter(s => {
                      const tag = s.layer || '';
                      if (/CIRCULAR/i.test(tag)) return false;
                      if (/\bL1\b/i.test(tag)) return !hasCircularNext && !hasNextLayer(/\bL1\b/i);
                      if (/\bL2\b/i.test(tag)) return !hasCircularNext && !hasNextLayer(/\bL2\b/i);
                      if (/\bL3\b/i.test(tag)) return !hasCircularNext && !hasNextLayer(/\bL3\b/i);
                      if (/OWN/i.test(tag)) return !hasNextLayer(/OWN/i);
                      return false;
                    });
                    return [...keepFromPrev, ...nextShown];
                  };
                  const shown = mergeReconShown(first?.shown, given.shown);
                  if (first) firstLayers.set(idUp, first.layers);
                  return {
                    ...first,
                    ...given,
                    ...(shown !== undefined ? { shown } : {}),
                    layers,
                    item_id,
                    new_grade: grade ?? first?.new_grade,
                    action,
                    ...saidNow,
                  };
                }),
            )
              .filter(r => toReturn.some(d => d.item_id.toUpperCase() === r.item_id.toUpperCase()))
              .map(r => ({ ...r, layers: groundKept(firstLayers.get(r.item_id.trim().toUpperCase()), r.layers, r) }));
            const givenIds = new Set(given.map(r => r.item_id.toUpperCase()));
            parsedReplies = [...parsedReplies.filter(r => !givenIds.has(r.item_id.toUpperCase())), ...given];
            if (takesPlace) stated = gradesNow();
            ownRefused = await refusedOwn();
            addedLogs.push({
              run_token: cp.run_token,
              seat: j.seat,
              seat_role: j.role === 'panel' || j.role === 'reserve' ? 'panel' : 'alternate',
              judge_model: j.api_model,
              kind: 'sendback',
              rule: shownFaultsAtFirst.size > 0 ? 'E-RECON-SHOWN-SENDBACK' : withdrawn.length > 0 ? 'E-WITHDRAWN-ANSWER-SENDBACK' : 'E-ALARM-OWN-GRADE-SENDBACK',
              item: [...new Set(toReturn.map(d => d.item_id))].join(',').slice(0, 200),
              cure_status: ownRefused.length === 0 && notShown().length === 0 && sentenceFaults().length === 0 ? 'FILLED' : 'NOT_ENTERED',
              cure_reason: toReturn.map(d => `${d.item_id}[${d.code}]: ${d.reason}`).join(' ; '),
              ...cutEnforcerLogPrompt(returnPrompt),
              ...wholeLogReply(String(again.text || '')),
              at: new Date().toISOString(),
            });
          } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            addedCosts.push(toFailedCallCostEntry(returnStage, j.seat, j.api_model, Date.now() - rT0, msg));
          }
        }
        // After the one return the first grade stands where a quote is still missing.
        const stillNotShown = new Map(notShown().map(d => [d.item_id.trim().toUpperCase(), d.reason]));
        for (const p of prints) {
          const id = p.item_id.trim().toUpperCase();
          const r = parsedReplies.find(x => x.item_id.trim().toUpperCase() === id);
          if (!r) continue;
          const missing = stillNotShown.get(id);
          const note = noSentenceNote(p, r.shown || []);
          addedLogs.push({
            run_token: cp.run_token,
            seat: j.seat,
            seat_role: j.role === 'panel' || j.role === 'reserve' ? 'panel' : 'alternate',
            judge_model: j.api_model,
            kind: 'enforcer_check',
            rule: 'E-RECON-SHOWN',
            item: p.item_id,
            cure_status: missing ? 'FIRST_GRADE_STANDS' : note ? 'NO_SENTENCE' : 'SHOWN',
            cure_reason: `${p.judge_grade} -> ${missing || r.action === 'HOLD' ? p.judge_grade : finalGrade(r)}${shownFaultsAtFirst.has(id) ? ' | sent back once' : ''}${missing ? ` | ${missing}` : ''}${note ? ` | ${note}` : ''}`,
            at: new Date().toISOString(),
          });
          if (missing && r.action === 'ACCEPT') {
            const own = [...j.verdict_ledger!.links, ...j.verdict_ledger!.answer_checks, ...j.verdict_ledger!.collisions].find(x => x.id.trim().toUpperCase() === id);
            parsedReplies = parsedReplies.map(x => (x === r ? { item_id: r.item_id, action: 'HOLD', ...(own?.layers ? { layers: own.layers } : {}) } : x));
          }
        }
        repliesBySeat[j.seat] = parsedReplies;
        if (resultGiven && concedeRepairsEnabled() && gradesNow() !== stated && Date.now() < stepDeadlineMs - 15_000) {
          const stand = parsedReplies.map(r => `${r.item_id.trim().toUpperCase()} ${finalGrade(r) ?? 'as given'}`);
          const againPrompt = buildResultStatementAgainPrompt(stand, dashN5Active(cp));
          const againMsgs = [...(threadsBySeat.get(j.seat) || []), { role: 'user', content: againPrompt }];
          const againStage = 'WAVE_BJ_RECONSIDERATION_RESULT_AGAIN';
          const aT0 = Date.now();
          try {
            const again = await transports.llm.call({
              stage: againStage, seat: j.seat, fam: j.fam, model: j.api_model, max_tokens: seatMaxTokens(findSeatConfig(cp, j.seat) || null), timeout_ms: PANEL_CALL_TIMEOUT_MS,
              stepDeadlineMs, cache_key: reconConvKey, conv_id: reconConvKey, messages: againMsgs,
            });
            addedCosts.push(toCallCostEntry(againStage, j.seat, j.api_model, again));
            threadsBySeat.set(j.seat, [...againMsgs, { role: 'assistant', content: again.text }]);
            const anew = resultStatementOf(parseWaveBjJsonObject(again.text));
            if (anew && namesBothSides(anew)) {
              resultGiven = anew;
              stated = gradesNow();
            }
          } catch (err) {
            addedCosts.push(toFailedCallCostEntry(againStage, j.seat, j.api_model, Date.now() - aT0, err instanceof Error ? err.message : String(err)));
          }
        }
        if (resultGiven) resultAfterRecon.set(j.seat, { text: resultGiven, older: gradesNow() !== stated });
        const repliedIdSet = new Set(parsedReplies.map(r => r.item_id.trim().toUpperCase()));
        const askedIds = [...diffs, ...withdrawn].map(d => d.item_id);
        const missingIds = askedIds.filter(id => !repliedIdSet.has(id.trim().toUpperCase()));
        const validEmptyAlarmReply =
          dualAlarm && askedIds.length === 0 && Boolean(obj && Array.isArray(obj.replies));
        const reconStatus =
          parsedReplies.length === 0 && (askedIds.length > 0 || (dualAlarm && !validEmptyAlarmReply))
            ? 'UNPARSEABLE'
            : missingIds.length > 0
              ? 'PARTIAL_REPLY'
              : 'REPLIED';
        const reconNote =
          `Parsed ${parsedReplies.length}/${askedIds.length} structured reconsideration replies` +
          (usedWholeLedgerFallback ? ' (B3 whole-ledger diff-restricted fallback)' : '') +
          (missingIds.length > 0 ? `; missing=[${missingIds.join(',')}]` : '');
        const sentReconUserContent = msgs[msgs.length - 1]?.content || userPrompt;
        const loggedReconPrompt =
          sentReconUserContent.length <= 4000
            ? sentReconUserContent
            : partBBlock && !sentReconUserContent.slice(0, 4000).includes(partBBlock.slice(0, 40))
              ? `${sentReconUserContent.slice(0, Math.max(0, 4000 - Math.min(partBBlock.length, 2400) - 16))}\n...\n${partBBlock.slice(0, 2400)}`
              : sentReconUserContent.slice(0, 4000);
        const reconPromptFullMd5 =
          sentReconUserContent.length > loggedReconPrompt.length ? md5Hex(sentReconUserContent) : null;
        for (const [id, own] of ownItems) {
          const r = parsedReplies.find(x => x.item_id.trim().toUpperCase() === id);
          if (!r && own.kind === 'answer_check') continue; // a mark not given again stands as it was
          const fault = ownRefused.filter(d => d.item_id.toUpperCase() === id).map(d => d.reason).join(' ; ');
          const given = fault ? null : resolveValidatedReconAcceptGrade(r, undefined);
          addedLogs.push({
            run_token: cp.run_token,
            seat: j.seat,
            seat_role: j.role === 'panel' || j.role === 'reserve' ? 'panel' : 'alternate',
            judge_model: j.api_model,
            kind: 'sendback',
            rule: 'E-WITHDRAWN-ANSWER',
            item: id,
            cure_status: given ? (given === own.grade ? 'SAME_GRADE' : 'NEW_GRADE') : r ? 'REFUSED' : 'MISSING',
            cure_reason: given ? `${own.grade} -> ${given}` : `The sheet is unchanged (${own.grade}): ${fault || 'no reply'}`,
            at: new Date().toISOString(),
          });
        }
        for (const [id, alarmOwn] of alarmOwnItems) {
          const r = parsedReplies.find(x => x.item_id.trim().toUpperCase() === id && Boolean(x.own_grade));
          if (!r) continue;
          const fault = ownRefused.filter(d => d.item_id.toUpperCase() === id).map(d => d.reason).join(' ; ');
          const given = fault ? null : resolveValidatedReconAcceptGrade(r, undefined);
          addedLogs.push({
            run_token: cp.run_token,
            seat: j.seat,
            seat_role: j.role === 'panel' || j.role === 'reserve' ? 'panel' : 'alternate',
            judge_model: j.api_model,
            kind: 'sendback',
            rule: 'E-ALARM-OWN-GRADE',
            item: id,
            cure_status: given ? (given === alarmOwn.grade ? 'SAME_GRADE' : 'NEW_GRADE') : 'REFUSED',
            cure_reason: given ? `${alarmOwn.grade} -> ${given}` : `The sheet is unchanged (${alarmOwn.grade}): ${fault || 'refused'}`,
            at: new Date().toISOString(),
          });
        }
        const reconItemLabel =
          askedIds.join(',') ||
          (dualAlarm ? 'RULING-176-ALARM' : 'BAD-TESTIMONY-PART-B');
        addedLogs.push({
          run_token: cp.run_token,
          seat: j.seat,
          seat_role: j.role === 'panel' || j.role === 'reserve' ? 'panel' : 'alternate',
          judge_model: j.api_model,
          kind: 'sendback',
          rule: 'E-RECON',
          item: reconItemLabel,
          cure_status: reconStatus,
          cure_reason: reconNote,
          prompt_sent: loggedReconPrompt,
          ...(reconPromptFullMd5 ? { prompt_sent_full_md5: reconPromptFullMd5 } : {}),
          full_reply: res.text,
          at: new Date().toISOString(),
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        addedCosts.push(toFailedCallCostEntry('WAVE_BJ_RECONSIDERATION', j.seat, j.api_model, Date.now() - t0, msg));
        repliesBySeat[j.seat] = [];
        addedLogs.push({
          run_token: cp.run_token,
          seat: j.seat,
          seat_role: j.role === 'panel' || j.role === 'reserve' ? 'panel' : 'alternate',
          judge_model: j.api_model,
          kind: 'sendback',
          rule: 'E-RECON',
          item:
            [...diffs, ...withdrawn].map(d => d.item_id).join(',') ||
            (dualAlarm ? 'RULING-176-ALARM' : 'BAD-TESTIMONY-PART-B'),
          cure_status: 'ERROR',
          cure_reason: `Reconsideration error (prior grades stand): ${msg.slice(0, 240)}`,
          reply_error: msg,
          at: new Date().toISOString(),
        });
      }
    }),
  );

  const outcomesWithThreads = outcomes.map(j =>
    threadsBySeat.has(j.seat)
      ? {
          ...j,
          conversation_messages: threadsBySeat.get(j.seat),
          ...(resultAfterRecon.has(j.seat) ? { recon_result_statement: resultAfterRecon.get(j.seat)!.text, ...(resultAfterRecon.get(j.seat)!.older ? { recon_result_statement_older: true } : {}) } : {}),
        }
      : j,
  );

  let updatedDashboard: BadTestimonyDashboardState | null = cp.bad_testimony_dashboard ?? null;
  // BUG-TS77-1a (`WALL-16823` D): emit NO `WAVE_BJ_RECONSIDERATION` sign-off row when Part B is OFF
  // or 0 Part B items are required (stops bogus `SIGNED_OFF (0/0)` rows masking Pass 1 `PASSED_OVER`).
  const hasRequiredPartBItems = Boolean(
    updatedDashboard?.enabled &&
      updatedDashboard.config?.partBEnabled &&
      getRequiredDashboardSignOffIds(updatedDashboard, 'PART_B').length > 0,
  );
  if (hasRequiredPartBItems && reconRepliesRaw.length > 0) {
    for (const rr of reconRepliesRaw) {
      updatedDashboard = await evaluateDashboardSignOffWithOptionalRetry(
        cp,
        updatedDashboard,
        transports,
        {
          seat: rr.seat,
          role: 'blind_judge',
          fam: rr.fam,
          model: rr.model,
          stage: 'WAVE_BJ_RECONSIDERATION',
          baseMessages: rr.msgs,
          firstReplyText: rr.text,
          maxTokens: rr.maxTokens,
          timeoutMs: PANEL_CALL_TIMEOUT_MS,
          stepDeadlineMs,
          addedCosts,
          scope: 'PART_B',
        },
      );
    }
  }

  return {
    outcomesWithThreads,
    repliesBySeat,
    blindMajorityDisagreed,
    costs: addedCosts,
    logs: addedLogs,
    itemsSent: totalItemsSent,
    madeLlmCalls,
    badTestimonyDashboard: updatedDashboard,
  };
}

/**
 * Wave BJ Hotfix 1 (`v0.73.1`): Phase 4 ONLY (`E-OVERSIGHT-FINAL`, 1 bounded LLM phase per step with `stepDeadlineMs`)
 * + deterministic `applyReconsiderationAndOversight` -> `deriveSeatOutcome` -> `renderLedgerMarkdown`.
 */
async function runWaveBjOversightPhaseForOutcomes(
  cp: DebateCheckpoint,
  outcomes: JudgeSeatOutcome[],
  repliesBySeat: Record<string, ReconsiderationReply[]>,
  blindMajorityDisagreed: string[],
  transports?: OrchestratorTransports,
): Promise<{
  updatedOutcomes: JudgeSeatOutcome[];
  costs: CallCostEntry[];
  logs: EnforcerLogEntry[];
  badTestimonyDashboard?: BadTestimonyDashboardState | null;
  pendingOversightFindingsBySeat?: Record<string, OversightPendingFinding[]>;
  enforcerPostureExchanges?: Record<string, PostureExchange>;
  anchorWarnings?: string[];
}> {
  const ref: EnforcerReferenceTable = cp.central_enforcer_ref || { items: [] };
  const stepDeadlineMs = Date.now() + PANEL_RESERVE_SUB_STEP_BUDGET_MS;
  const blindMajorityDisagreedIds = new Set<string>(blindMajorityDisagreed.map(x => x.toUpperCase()));
  const addedCosts: CallCostEntry[] = [];
  const addedLogs: EnforcerLogEntry[] = [];
  const seated = outcomes.filter(j => !j.removed && j.verdict_ledger);

  const itemsToReview: Array<{
    seat: string;
    item_id: string;
    kind: string;
    side?: 'DEFENDER' | 'CHALLENGER';
    is_keystone?: boolean;
    final_grade: string;
    blind_majority_disagreed: boolean;
    def_link?: string | null;
    chal_link?: string | null;
    verse?: string;
    pressed_verse?: string;
    quoted_answer?: string;
    why_not_fit?: string;
    laid_verses?: string[];
    omitted_laid_verses?: string[];
    recon_status?: 'OMITTED' | 'REPLIED' | 'BLIND';
    quote_check?: string;
    reason?: string;
    layers?: { l1?: string; l2?: string; l3?: string; l4?: string };
  }> = [];
  const dualAlarmSeats: string[] = [];
  const refById = new Map((ref.items || []).map(i => [i.id.toUpperCase(), i]));
  const { diffsBySeat: filteredReconDiffsBySeat } = filterWaveBjReconDiffs(seated, ref, cp);

  for (const j of seated) {
    const replies = repliesBySeat[j.seat] || [];
    const replyById = new Map(replies.map(r => [r.item_id.toUpperCase(), r]));
    const sentDiffIds = new Set(
      (filteredReconDiffsBySeat.get(j.seat) || []).map(d => d.item_id.trim().toUpperCase()),
    );
    const reconStatusOf = (idUpper: string): 'OMITTED' | 'REPLIED' | 'BLIND' =>
      replyById.has(idUpper) ? 'REPLIED' : sentDiffIds.has(idUpper) ? 'OMITTED' : 'BLIND';
    if (j.derived_outcome?.dual_self_supported_alarm) dualAlarmSeats.push(j.seat);
    const defLinksForSeat = j.verdict_ledger!.links.filter(x => x.side === 'DEFENDER');
    let defKeystoneId = defLinksForSeat.find(x => x.is_keystone === true)?.id?.trim().toUpperCase() || '';
    // The last link that is left is not the keystone of a side whose keystone is NULL.
    if (!defKeystoneId && defLinksForSeat.length > 0 && !nullKeystones(cp).some(k => k.side === 'DEFENDER')) {
      let maxNum = -1;
      for (const dl of defLinksForSeat) {
        const m = dl.id.match(/(\d+)/);
        const n = m ? Number(m[1]) : 0;
        if (n >= maxNum) {
          maxNum = n;
          defKeystoneId = dl.id.trim().toUpperCase();
        }
      }
    }
    for (const l of j.verdict_ledger!.links) {
      const idUpper = l.id.toUpperCase();
      const r = replyById.get(idUpper);
      const acceptedGrade = resolveValidatedReconAcceptGrade(r, refById.get(idUpper));
      const effectiveGrade = acceptedGrade ?? l.status;
      const useReplyMeta = Boolean(acceptedGrade) || r?.action === 'HOLD';
      const isKeystone =
        l.is_keystone === true ||
        idUpper === 'CK' ||
        (l.side === 'DEFENDER' && defKeystoneId !== '' && idUpper === defKeystoneId);
      if (
        effectiveGrade === 'CONCEDED' ||
        effectiveGrade === 'UNFOOTED_L4' ||
        effectiveGrade === 'NARROWED_SPARED' ||
        isKeystone ||
        r?.action === 'HOLD' ||
        (Boolean(acceptedGrade) && blindMajorityDisagreedIds.has(idUpper))
      ) {
        itemsToReview.push({
          seat: j.seat,
          item_id: l.id,
          kind: 'link',
          side: l.side,
          ...(isKeystone ? { is_keystone: true } : {}),
          final_grade: effectiveGrade,
          blind_majority_disagreed: blindMajorityDisagreedIds.has(idUpper),
          recon_status: reconStatusOf(idUpper),
          reason: (useReplyMeta ? r?.reason : undefined) || l.reason,
          layers: (useReplyMeta ? r?.layers : undefined) || l.layers,
        });
      }
    }
    for (const a of j.verdict_ledger!.answer_checks) {
      const idUpper = a.id.toUpperCase();
      const r = replyById.get(idUpper);
      const acceptedGrade = resolveValidatedReconAcceptGrade(r, refById.get(idUpper));
      const effectiveGrade = acceptedGrade ?? a.grade;
      const useReplyMeta = Boolean(acceptedGrade) || r?.action === 'HOLD';
      // Wave BJ Hotfix 16 (`BUG-TS75-2` / W4 Bug 3 + `#4997` Companion Note 1):
      // route `r?.action === 'HOLD'` replies (e.g. `HOLD -> MEETS`) to Oversight so held
      // reconsideration decisions are never silently omitted, AND populate `laid_verses` /
      // `omitted_laid_verses` on `answer_check` `MISSES` items symmetrically with collisions.
      // A MEETS holds its sentence and no layers; one whose quote is not found is read here too (Wall 19220, mark 5).
      const sentence = needsNoLayers('answer_check', effectiveGrade)
        ? (useReplyMeta ? statementText(r?.reason) : undefined) ?? statementText(a.layers?.statement)
        : undefined;
      const quoteMissing = Boolean(sentence) && !quoteStandsInRounds(sentence, a.side, cp.rounds);
      if (
        effectiveGrade === 'MISSES' ||
        effectiveGrade === 'UNANSWERED' ||
        r?.action === 'HOLD' ||
        (Boolean(acceptedGrade) && blindMajorityDisagreedIds.has(idUpper)) ||
        quoteMissing
      ) {
        const effQuoted = (useReplyMeta ? r?.quoted_answer : undefined) || a.quoted_answer;
        const effReason = (useReplyMeta ? r?.reason : undefined) || sentence || a.quoted_answer;
        const effLayers = (useReplyMeta ? r?.layers : undefined) || a.layers;
        let laidVerses: string[] | undefined;
        let omittedLaidVerses: string[] | undefined;
        if (effectiveGrade === 'MISSES') {
          const rationaleCombined = [
            a.verse,
            effQuoted,
            effReason,
            effLayers?.l1,
            effLayers?.l2,
            effLayers?.l3,
            effLayers?.l4,
          ]
            .filter(Boolean)
            .join('\n');
          const extracted = extractLaidVersesForAnswerCheckAndComputeOmitted(
            cp.rounds,
            a.side,
            a.verse,
            rationaleCombined,
          );
          if (extracted.laid_verses.length > 0) {
            laidVerses = extracted.laid_verses;
            omittedLaidVerses = extracted.omitted_laid_verses;
          }
        }
        itemsToReview.push({
          seat: j.seat,
          item_id: a.id,
          kind: 'answer_check',
          side: a.side,
          final_grade: effectiveGrade,
          blind_majority_disagreed: blindMajorityDisagreedIds.has(idUpper),
          verse: a.verse,
          quoted_answer: effQuoted,
          ...(laidVerses ? { laid_verses: laidVerses, omitted_laid_verses: omittedLaidVerses } : {}),
          recon_status: reconStatusOf(idUpper),
          reason: effReason,
          ...(quoteMissing ? { quote_check: QUOTE_NOT_FOUND } : {}),
          layers: effLayers,
        });
      }
    }
    const settled = settledConcedes(cp, j.verdict_ledger!);
    for (const c of j.verdict_ledger!.collisions) {
      const idUpper = c.id.toUpperCase();
      const r = replyById.get(idUpper);
      const acceptedGrade = resolveValidatedReconAcceptGrade(r, refById.get(idUpper));
      const effectiveGrade = acceptedGrade ?? c.grade;
      const useReplyMeta = Boolean(acceptedGrade) || r?.action === 'HOLD';
      // A press that the judge turned undecided here is read by Final Oversight, however many judges were sent the change
      // (Wall 20820 C 1): one open press keeps a link from being sustained. Where its link stands conceded it counts nothing.
      const movedToUndecided =
        acceptedGrade === 'UNDERDETERMINED' && c.grade !== 'UNDERDETERMINED' && !settled.has(pressedLink(c, cp.canonical_checklist)?.link || '');
      if (
        effectiveGrade === 'DEFENDER_LINK_BROKEN' ||
        effectiveGrade === 'CHALLENGER_LINK_BROKEN' ||
        r?.action === 'HOLD' ||
        (Boolean(acceptedGrade) && blindMajorityDisagreedIds.has(idUpper)) ||
        movedToUndecided
      ) {
        const effPressed = (acceptedGrade ? r?.pressed_verse : undefined) || c.pressed_verse;
        const effQuoted = (acceptedGrade ? r?.quoted_answer : undefined) || c.quoted_answer;
        const effWhyNotFit = (acceptedGrade ? r?.why_not_fit || r?.reason : undefined) || c.why_not_fit;
        // The ground of an undecided press stands in `reason`; a break has its own words in `why_not_fit`.
        const effReason = (useReplyMeta ? r?.why_not_fit || r?.reason : undefined) || c.why_not_fit || c.reason;
        const effLayers = (useReplyMeta ? r?.layers : undefined) || c.layers;
        let laidVerses: string[] | undefined;
        let omittedLaidVerses: string[] | undefined;
        if (effectiveGrade === 'DEFENDER_LINK_BROKEN' || effectiveGrade === 'CHALLENGER_LINK_BROKEN') {
          const targetSide = effectiveGrade === 'DEFENDER_LINK_BROKEN' ? 'DEFENDER' : 'CHALLENGER';
          const targetLink = targetSide === 'DEFENDER' ? c.def_link : c.chal_link;
          const rationaleCombined = [
            effPressed,
            effQuoted,
            effWhyNotFit,
            effReason,
            effLayers?.l1,
            effLayers?.l2,
            effLayers?.l3,
            effLayers?.l4,
          ]
            .filter(Boolean)
            .join('\n');
          const extracted = extractLaidVersesForLinkAndComputeOmitted(
            cp.rounds,
            targetSide,
            targetLink,
            rationaleCombined,
          );
          if (extracted.laid_verses.length > 0) {
            laidVerses = extracted.laid_verses;
            omittedLaidVerses = extracted.omitted_laid_verses;
          }
        }
        itemsToReview.push({
          seat: j.seat,
          item_id: c.id,
          kind: 'collision',
          final_grade: effectiveGrade,
          blind_majority_disagreed: blindMajorityDisagreedIds.has(idUpper),
          def_link: c.def_link,
          chal_link: c.chal_link,
          verse: c.verse,
          pressed_verse: effPressed,
          quoted_answer: effQuoted,
          why_not_fit: effWhyNotFit,
          ...(laidVerses ? { laid_verses: laidVerses, omitted_laid_verses: omittedLaidVerses } : {}),
          recon_status: reconStatusOf(idUpper),
          reason: effReason,
          layers: effLayers,
        });
      }
    }
  }

  let oversightDecisions: OversightFinalDecision[] = [];
  let updatedDashboard: BadTestimonyDashboardState | null = cp.bad_testimony_dashboard ?? null;
  const dashCfg = resolveBadTestimonyDashboardConfig(cp.request?.bad_testimony_dashboard);
  const phase2Active = isPhase2JudgesActive(dashCfg);
  const judgeAcksBySeat = updatedDashboard?.phase2_judge_acknowledgments || {};
  const judgeConcedeAnswersBySeat: Record<string, JudgeConcedeAnswer[]> = {};
  for (const j of seated) {
    if (j.verdict_ledger?.concede_answers && j.verdict_ledger.concede_answers.length > 0) {
      judgeConcedeAnswersBySeat[j.seat] = j.verdict_ledger.concede_answers;
    }
  }
  const differingAckNums =
    phase2Active && dashCfg.acknowledgmentEnabled
      ? computeJudgeAckDisagreementsForOversight(
          judgeAcksBySeat,
          seated.map(j => j.seat),
          updatedDashboard,
        )
      : [];
  // Draft 11 V4: ONLY reading-based (`source === 'P6_DUAL_READER'`) violations are put to Final Oversight
  // (NEVER code-proved violations!).
  const readingViolationsToReview: Phase2ViolationStatement[] =
    phase2Active && dashCfg.violationStatementsEnabled
      ? seated.flatMap(j =>
          (updatedDashboard?.phase2_judge_violations?.[j.seat] || j.phase2_violations || []).filter(
            v => v.source === 'P6_DUAL_READER',
          ),
        )
      : [];
  const oversightSeat = cp.seats?.enforcer2 || cp.seats?.enforcer || null;
  const shouldCallOversight = Boolean(
    transports &&
      oversightSeat &&
      (itemsToReview.length > 0 ||
        dualAlarmSeats.length > 0 ||
        differingAckNums.length > 0 ||
        readingViolationsToReview.length > 0 ||
        (phase2Active &&
          dashCfg.concedeByCountEnabled &&
          (updatedDashboard?.phase2_entered_conceded?.length || 0) > 0)),
  );
  const ovAnchorWarnings: string[] = [];
  let updatedEnforcerPostures = cp.enforcer_posture_exchanges;
  if (shouldCallOversight && transports && oversightSeat) {
    const hasRounds = Boolean(cp.rounds?.CR1 || cp.rounds?.DR1 || cp.rounds?.CR4 || cp.rounds?.DR4);
    const grantsListsBlock = hasRounds ? buildGrantsLists(cp.rounds).text : null;
    const baseOvMsgs = buildFinalOversightMessages(
      cp.rounds,
      itemsToReview,
      dualAlarmSeats,
      grantsListsBlock,
      phase2Active
        ? {
            noticeEnabled: true,
            acknowledgmentEnabled: dashCfg.acknowledgmentEnabled,
            concedeByCountEnabled: dashCfg.concedeByCountEnabled,
            violationStatementsEnabled: dashCfg.violationStatementsEnabled,
            differingAckNums,
            judgeAcksBySeat,
            judgeConcedeAnswersBySeat,
            readingViolationsToReview,
          }
        : undefined,
      ovAnchorWarnings,
      ref.last_words,
    );
    if (ovAnchorWarnings.length > 0 && updatedDashboard) {
      updatedDashboard = {
        ...updatedDashboard,
        warnings: [...(updatedDashboard.warnings || []), ...ovAnchorWarnings],
      };
    }
    const postureCheck = await ensureEnforcerPostureSigned(
      cp,
      oversightSeat,
      transports,
      PANEL_CALL_TIMEOUT_MS,
      stepDeadlineMs,
    );
    if (postureCheck.signedNow && postureCheck.exchange) {
      addedCosts.push(...postureCheck.costs);
      addedLogs.push(...postureCheck.logs);
      updatedEnforcerPostures = {
        ...(cp.enforcer_posture_exchanges || {}),
        [oversightSeat.seat]: postureCheck.exchange,
      };
    }
    const postureOvMsgs = injectEnforcerPostureTurns(baseOvMsgs, postureCheck.exchange);
    const { kjvMap: ovKjvMap, lexiconMap: ovLexMap } = buildCheckpointKjvAndLexiconMaps(cp);
    const ovMsgs = phase2Active
      ? appendDashboardPartBToUserMessages(
          appendDashboardPartAToUserMessages(postureOvMsgs, updatedDashboard, 'final_oversight', ovKjvMap, ovLexMap),
          updatedDashboard,
        )
      : appendDashboardBlockToUserMessages(postureOvMsgs, updatedDashboard, ovKjvMap, ovLexMap);
    const ovPromptForLog = formatWaveBjPromptForLog(ovMsgs);
    const t0 = Date.now();
    try {
      const res = await transports.llm.call({
        stage: 'WAVE_BJ_OVERSIGHT_FINAL',
        seat: oversightSeat.seat,
        fam: oversightSeat.fam,
        model: oversightSeat.api_model,
        max_tokens: seatMaxTokens(oversightSeat),
        timeout_ms: PANEL_CALL_TIMEOUT_MS,
        stepDeadlineMs,
        cache_key: `${cp.run_token}:oversight_final:${oversightSeat.seat}`,
        conv_id: `${cp.run_token}:oversight_final:${oversightSeat.seat}`,
        messages: ovMsgs,
      });
      addedCosts.push(toCallCostEntry('WAVE_BJ_OVERSIGHT_FINAL', oversightSeat.seat, oversightSeat.api_model, res));
      let finalReplyText = res.text;
      let recoveredViaRetry = false;
      let parsedOvDetail = parseWaveBjJsonObjectDetailed(res.text);
      oversightDecisions = extractOversightDecisionsFromObj(parsedOvDetail.obj);

      // Hotfix 13 (`BUG-TS72-1` / `A1`): 1-shot format retry when brace-repair still yields 0 decisions
      // on a non-empty reply with adverse items to review.
      if (
        itemsToReview.length > 0 &&
        oversightDecisions.length === 0 &&
        String(res.text || '').trim().length > 0 &&
        (!stepDeadlineMs || Date.now() < stepDeadlineMs - 15_000)
      ) {
        const retryT0 = Date.now();
        const fmtRetryPrompt =
          'FORMAT RETRY ONLY: Your previous reply could not be parsed as strict JSON matching ' +
          '{"decisions":[{"seat":"...","item_id":"...","verdict":"APPROVE|VETO|ENFORCE_CONCEDED","layers":{"l1":"...","l2":"...","l3":"...","l4":"..."},"reason":"..."}]}. ' +
          'Close every "layers":{...} object with "}" before ,"reason":. Re-emit your exact same decisions as one strict valid JSON object and nothing else.';
        try {
          const retryRes = await transports.llm.call({
            stage: 'WAVE_BJ_OVERSIGHT_FINAL_FORMAT_RETRY',
            seat: oversightSeat.seat,
            fam: oversightSeat.fam,
            model: oversightSeat.api_model,
            max_tokens: seatMaxTokens(oversightSeat),
            timeout_ms: PANEL_CALL_TIMEOUT_MS,
            stepDeadlineMs,
            cache_key: `${cp.run_token}:oversight_final_fmt_retry:${oversightSeat.seat}`,
            conv_id: `${cp.run_token}:oversight_final:${oversightSeat.seat}`,
            messages: [
              ...ovMsgs,
              { role: 'assistant', content: res.text },
              { role: 'user', content: fmtRetryPrompt },
            ],
          });
          addedCosts.push(
            toCallCostEntry('WAVE_BJ_OVERSIGHT_FINAL_FORMAT_RETRY', oversightSeat.seat, oversightSeat.api_model, retryRes),
          );
          const retryDetail = parseWaveBjJsonObjectDetailed(retryRes.text);
          const retryDecs = extractOversightDecisionsFromObj(retryDetail.obj);
          if (retryDecs.length > 0) {
            oversightDecisions = retryDecs;
            finalReplyText = retryRes.text;
            parsedOvDetail = retryDetail;
            recoveredViaRetry = true;
          }
        } catch (retryErr) {
          const retryMsg = retryErr instanceof Error ? retryErr.message : String(retryErr);
          addedCosts.push(
            toFailedCallCostEntry(
              'WAVE_BJ_OVERSIGHT_FINAL_FORMAT_RETRY',
              oversightSeat.seat,
              oversightSeat.api_model,
              Date.now() - retryT0,
              retryMsg,
            ),
          );
        }
      }

      const parsedOvObj = parsedOvDetail.obj;
      const ovParseNotes: string[] = [];
      if (parsedOvDetail.trimmed_trailing_brackets) {
        ovParseNotes.push(`trailing_brackets_trimmed=${JSON.stringify(parsedOvDetail.trimmed_trailing_brackets)}`);
      }
      if (parsedOvDetail.decisions_only_fallback) {
        ovParseNotes.push(
          'parse_fallback=DECISIONS_ONLY (outer JSON unparseable; sibling keys dropped: dashboard_acknowledgment, concede_answers, violation_reviews)',
        );
      }
      let ovLayersMissingAfter: string[] = [];
      let ovLayersSendBackFailed = false;
      let ovLayersSendBackNote = '';
      if (readersLayersRuleEnabled() && parsedOvObj) {
        // An APPROVE of a check graded MEETS needs its sentence alone: the grade is that of the item reviewed.
        if (Array.isArray(parsedOvObj.decisions)) {
          const idOfItem = (seat: unknown, id: unknown): string => `${String(seat || '').trim()}::${String(id || '').trim().toUpperCase()}`;
          const checks = new Map(itemsToReview.filter(i => i.kind === 'answer_check').map(i => [idOfItem(i.seat, i.item_id), i.final_grade]));
          parsedOvObj.decisions = parsedOvObj.decisions.map(d =>
            d && typeof d === 'object' && !Array.isArray(d) ? { ...d, final_grade: checks.get(idOfItem(d.seat, d.item_id)) } : d,
          );
        }
        let ovLayersObj: Record<string, unknown> = {
          decisions: parsedOvObj.decisions,
          violation_reviews: parsedOvObj.violation_reviews,
          ...(Array.isArray(parsedOvObj.concede_answers)
            ? { concede_answers: parsedOvObj.concede_answers }
            : {}),
        };
        ovLayersMissingAfter = listDecisionsWithoutLayers(ovLayersObj);
        if (leftOutLayersConsequenceEnabled() && ovLayersMissingAfter.length > 0) {
          const outOfTime = Boolean(stepDeadlineMs && Date.now() >= stepDeadlineMs - 30_000);
          if (outOfTime) {
            ovLayersSendBackFailed = true;
            ovLayersSendBackNote = '; layers_sendback=HELD_SEND_BACK_CALL_FAILED(out_of_step_time)';
          } else {
            const ovLsbT0 = Date.now();
            try {
              const ovLsbRes = await transports.llm.call({
                stage: 'WAVE_BJ_OVERSIGHT_FINAL_LAYERS_SENDBACK',
                seat: oversightSeat.seat,
                fam: oversightSeat.fam,
                model: oversightSeat.api_model,
                max_tokens: seatMaxTokens(oversightSeat),
                timeout_ms: PANEL_CALL_TIMEOUT_MS,
                stepDeadlineMs,
                cache_key: `${cp.run_token}:oversight_final_layers_sb:${oversightSeat.seat}`,
                conv_id: `${cp.run_token}:oversight_final:${oversightSeat.seat}`,
                messages: [
                  ...ovMsgs,
                  { role: 'assistant', content: finalReplyText },
                  { role: 'user', content: buildLayersSendBackPrompt(ovLayersMissingAfter, ovLayersObj) + blankLayersLine(ovLayersObj, ovLayersMissingAfter) },
                ],
              });
              addedCosts.push(
                toCallCostEntry(
                  'WAVE_BJ_OVERSIGHT_FINAL_LAYERS_SENDBACK',
                  oversightSeat.seat,
                  oversightSeat.api_model,
                  ovLsbRes,
                ),
              );
              const lsbFr = ovLsbRes.finish_reason ?? ovLsbRes.normalized_finish_reason ?? null;
              const lsbTruncated = lsbFr === 'length' || lsbFr === 'max_tokens' || lsbFr === 'MAX_TOKENS';
              const ovLsbDetail = lsbTruncated ? null : parseWaveBjJsonObjectDetailed(ovLsbRes.text);
              const ovLsbObj = ovLsbDetail?.obj ?? null;
              if (ovLsbDetail?.trimmed_trailing_brackets) {
                ovParseNotes.push(`layers_sendback_trailing_brackets_trimmed=${JSON.stringify(ovLsbDetail.trimmed_trailing_brackets)}`);
              }
              if (ovLsbDetail?.decisions_only_fallback) {
                ovParseNotes.push('layers_sendback_parse_fallback=DECISIONS_ONLY');
              }
              if (!ovLsbObj) {
                ovLayersSendBackFailed = true;
                ovLayersSendBackNote = `; layers_sendback=HELD_SEND_BACK_CALL_FAILED(${lsbTruncated ? `truncated:${String(lsbFr)}` : 'unparseable'})`;
              } else {
                const merged = mergeLayersSendBackReply(ovLayersObj, ovLsbObj, ovLayersMissingAfter);
                ovLayersObj = merged.mergedObj;
                ovLayersMissingAfter = merged.stillMissingIds;
                if (merged.filledIds.length > 0) {
                  parsedOvObj.decisions = ovLayersObj.decisions;
                  parsedOvObj.violation_reviews = ovLayersObj.violation_reviews;
                  if (Array.isArray(ovLayersObj.concede_answers)) {
                    parsedOvObj.concede_answers = ovLayersObj.concede_answers;
                  }
                  ovLayersSendBackNote = `; layers_sendback_filled=[${merged.filledIds.join(',')}]`;
                  // Update ONLY `layers`, and the sentence that was asked for, on `oversightDecisions`; NEVER change a verdict.
                  if (Array.isArray(parsedOvObj.decisions)) {
                    const layersByKey = new Map<string, ReturnType<typeof parseLayersRecord>>();
                    const reasonByKey = new Map<string, string>();
                    for (const rawD of parsedOvObj.decisions) {
                      if (!rawD || typeof rawD !== 'object') continue;
                      const rd = rawD as Record<string, unknown>;
                      const dKey = `${String(rd.seat || '').trim()}::${String(rd.item_id || '').trim()}`;
                      const pl = parseLayersRecord(rd.layers);
                      if (dKey !== '::' && pl) layersByKey.set(dKey, pl);
                      const said = reasonGiven(rd);
                      if (dKey !== '::' && said) reasonByKey.set(dKey, said);
                    }
                    oversightDecisions = oversightDecisions.map(dec => ({ ...dec, reason: reasonByKey.get(`${dec.seat}::${dec.item_id}`) ?? dec.reason }));
                    oversightDecisions = oversightDecisions.map(dec => {
                      const pl = layersByKey.get(`${dec.seat}::${dec.item_id}`);
                      return pl
                        ? {
                            ...dec,
                            layers: {
                              l1: pl.l1 || '',
                              l2: pl.l2 || '',
                              l3: pl.l3 || '',
                              ...(pl.links !== undefined ? { links: pl.links } : {}),
                              l4: pl.l4 || '',
                            },
                          }
                        : dec;
                    });
                  }
                }
              }
            } catch (ovLsbErr) {
              const ovLsbMsg = ovLsbErr instanceof Error ? ovLsbErr.message : String(ovLsbErr);
              addedCosts.push(
                toFailedCallCostEntry(
                  'WAVE_BJ_OVERSIGHT_FINAL_LAYERS_SENDBACK',
                  oversightSeat.seat,
                  oversightSeat.api_model,
                  Date.now() - ovLsbT0,
                  ovLsbMsg,
                ),
              );
              ovLayersSendBackFailed = true;
              ovLayersSendBackNote = '; layers_sendback=HELD_SEND_BACK_CALL_FAILED(error)';
            }
          }
        }
      }
      const ovNotReviewedLabels: string[] = [];
      const ovDroppedRecords: Phase2LayerConsequenceRecord[] = [];
      const ovHeldRecords: Phase2LayerConsequenceRecord[] = [];
      const ovDroppedViolIdxs = new Set<number>();
      const ovDroppedOrHeldConcedeIds = new Set<string>();
      if (readersLayersRuleEnabled() && leftOutLayersConsequenceEnabled() && parsedOvObj && ovLayersMissingAfter.length > 0) {
        const missingDecIdxs = new Set<number>();
        const missingViolIdxs = new Set<number>();
        const missingConcedeIdxs = new Set<number>();
        for (const mid of ovLayersMissingAfter) {
          const dm = mid.match(/^decisions\[(\d+)\]$/i);
          if (dm) missingDecIdxs.add(Number(dm[1]));
          const vm = mid.match(/^violation_reviews\[(\d+)\]$/i);
          if (vm) missingViolIdxs.add(Number(vm[1]));
          const cm = mid.match(/^concede_answers\[(\d+)\]$/i);
          if (cm) missingConcedeIdxs.add(Number(cm[1]));
        }
        if (ovLayersSendBackFailed) {
          // WALL-17702 A.1(c): on a failed layers send-back, REMOVE held decisions, violation_reviews,
          // and concede_answers so NONE of them act; print them apart as `HELD: SEND-BACK CALL FAILED`
          // (`NOT COMPLETE`, `NOT REVIEWED`).
          if (missingDecIdxs.size > 0 && Array.isArray(parsedOvObj.decisions)) {
            const keptDecs: unknown[] = [];
            parsedOvObj.decisions.forEach((rawD, idx) => {
              if (missingDecIdxs.has(idx)) {
                const rd = rawD && typeof rawD === 'object' ? (rawD as Record<string, unknown>) : {};
                const dSeat = String(rd.seat || '').trim();
                const itemId = String(rd.item_id || '').trim();
                const verdict = String(rd.verdict || '').trim().toUpperCase();
                const side = /^C/i.test(itemId) ? 'CHALLENGER' : /^D/i.test(itemId) ? 'DEFENDER' : 'BOTH';
                ovNotReviewedLabels.push(`${dSeat}:${itemId}(${verdict})`);
                ovHeldRecords.push({
                  phase: 'FINAL_OVERSIGHT',
                  reader: 'FINAL_OVERSIGHT',
                  id: `decisions[${idx}]`,
                  side,
                  quote: `${dSeat}:${itemId} (${verdict})`,
                  mark: 'HELD: SEND-BACK CALL FAILED',
                  reason: 'Final Oversight layers send-back failed; NOT COMPLETE, NOT REVIEWED (item stays as before).',
                });
                return;
              }
              keptDecs.push(rawD);
            });
            parsedOvObj.decisions = keptDecs;
            oversightDecisions = extractOversightDecisionsFromObj(parsedOvObj);
          }
          if (missingViolIdxs.size > 0 && Array.isArray(parsedOvObj.violation_reviews)) {
            parsedOvObj.violation_reviews.forEach((rawV, idx) => {
              if (!missingViolIdxs.has(idx)) return;
              ovDroppedViolIdxs.add(idx);
              const rv = rawV && typeof rawV === 'object' ? (rawV as Record<string, unknown>) : {};
              const vSeat = String(rv.seat || '').trim();
              const vNum = String(rv.num ?? '').trim();
              const vVerdict = String(rv.verdict || '').trim().toUpperCase();
              ovNotReviewedLabels.push(`violation:${vSeat}#${vNum}(${vVerdict})`);
              ovHeldRecords.push({
                phase: 'FINAL_OVERSIGHT',
                reader: 'FINAL_OVERSIGHT',
                id: `violation_reviews[${idx}]`,
                side: 'BOTH',
                quote: `${vSeat}#${vNum} (${vVerdict})`,
                mark: 'HELD: SEND-BACK CALL FAILED',
                reason: 'Final Oversight violation review layers send-back failed; NOT COMPLETE, NOT REVIEWED.',
              });
            });
          }
          if (missingConcedeIdxs.size > 0 && Array.isArray(parsedOvObj.concede_answers)) {
            const keptCon: unknown[] = [];
            parsedOvObj.concede_answers.forEach((rawC, idx) => {
              if (missingConcedeIdxs.has(idx)) {
                const rc = rawC && typeof rawC === 'object' ? (rawC as Record<string, unknown>) : {};
                const cid = String(rc.id || rc.link_id || `concede_answers[${idx}]`).trim();
                const normCidHeld = cid.replace(/^LINK\s+/i, '').trim().toUpperCase();
                if (normCidHeld) ovDroppedOrHeldConcedeIds.add(normCidHeld);
                const ans = String(rc.answer || '').trim().toUpperCase();
                const side = /^C/i.test(cid) ? 'CHALLENGER' : /^D/i.test(cid) ? 'DEFENDER' : 'BOTH';
                ovNotReviewedLabels.push(`concede:${cid}(${ans})`);
                ovHeldRecords.push({
                  phase: 'FINAL_OVERSIGHT',
                  reader: 'FINAL_OVERSIGHT',
                  id: `concede_answers[${idx}]`,
                  side,
                  quote: `${cid} (concede_answer=${ans})`,
                  mark: 'HELD: SEND-BACK CALL FAILED',
                  reason: 'Final Oversight concede answer layers send-back failed; NOT COMPLETE, NOT REVIEWED.',
                });
                return;
              }
              keptCon.push(rawC);
            });
            parsedOvObj.concede_answers = keptCon;
          }
          if (ovNotReviewedLabels.length > 0) {
            ovLayersSendBackNote += `; NOT REVIEWED (HELD: SEND-BACK CALL FAILED)=[${ovNotReviewedLabels.join(',')}]`;
          }
        } else {
          // Row 11 (`WALL-17639 #5`, `WALL-17642 #4`, `WALL-17646 #3`, `WALL-17647 #3`):
          // After 1 send-back, any Final Oversight decision, concede answer, or violation review
          // still without valid layers is NOT ENTERED (NOT REVIEWED): VETO vetoes nothing,
          // ENFORCE_CONCEDED concedes nothing, APPROVE approves nothing, and the item stays as before.
          if (missingDecIdxs.size > 0 && Array.isArray(parsedOvObj.decisions)) {
            const keptDecs: unknown[] = [];
            parsedOvObj.decisions.forEach((rawD, idx) => {
              if (missingDecIdxs.has(idx)) {
                const rd = rawD && typeof rawD === 'object' ? (rawD as Record<string, unknown>) : {};
                const dSeat = String(rd.seat || '').trim();
                const itemId = String(rd.item_id || '').trim();
                const verdict = String(rd.verdict || '').trim().toUpperCase();
                const side = /^C/i.test(itemId) ? 'CHALLENGER' : /^D/i.test(itemId) ? 'DEFENDER' : 'BOTH';
                ovNotReviewedLabels.push(`${dSeat}:${itemId}(${verdict})`);
                ovDroppedRecords.push({
                  phase: 'FINAL_OVERSIGHT',
                  reader: 'FINAL_OVERSIGHT',
                  id: `decisions[${idx}]`,
                  side,
                  quote: `${dSeat}:${itemId} (${verdict})`,
                  mark: 'NOT ENTERED: NO LAYERS',
                  reason: 'Final Oversight decision lacked valid layers after send-back; NOT REVIEWED (item stays as before).',
                });
                return;
              }
              keptDecs.push(rawD);
            });
            parsedOvObj.decisions = keptDecs;
            oversightDecisions = extractOversightDecisionsFromObj(parsedOvObj);
          }
          if (missingViolIdxs.size > 0 && Array.isArray(parsedOvObj.violation_reviews)) {
            parsedOvObj.violation_reviews.forEach((rawV, idx) => {
              if (!missingViolIdxs.has(idx)) return;
              ovDroppedViolIdxs.add(idx);
              const rv = rawV && typeof rawV === 'object' ? (rawV as Record<string, unknown>) : {};
              const vSeat = String(rv.seat || '').trim();
              const vNum = String(rv.num ?? '').trim();
              const vVerdict = String(rv.verdict || '').trim().toUpperCase();
              ovNotReviewedLabels.push(`violation:${vSeat}#${vNum}(${vVerdict})`);
              ovDroppedRecords.push({
                phase: 'FINAL_OVERSIGHT',
                reader: 'FINAL_OVERSIGHT',
                id: `violation_reviews[${idx}]`,
                side: 'BOTH',
                quote: `${vSeat}#${vNum} (${vVerdict})`,
                mark: 'NOT ENTERED: NO LAYERS',
                reason: 'Final Oversight violation review lacked valid layers after send-back; NOT REVIEWED.',
              });
            });
          }
          if (missingConcedeIdxs.size > 0 && Array.isArray(parsedOvObj.concede_answers)) {
            const keptCon: unknown[] = [];
            parsedOvObj.concede_answers.forEach((rawC, idx) => {
              if (missingConcedeIdxs.has(idx)) {
                const rc = rawC && typeof rawC === 'object' ? (rawC as Record<string, unknown>) : {};
                const cid = String(rc.id || rc.link_id || `concede_answers[${idx}]`).trim();
                const normCidDrop = cid.replace(/^LINK\s+/i, '').trim().toUpperCase();
                if (normCidDrop) ovDroppedOrHeldConcedeIds.add(normCidDrop);
                const ans = String(rc.answer || '').trim().toUpperCase();
                const side = /^C/i.test(cid) ? 'CHALLENGER' : /^D/i.test(cid) ? 'DEFENDER' : 'BOTH';
                ovNotReviewedLabels.push(`concede:${cid}(${ans})`);
                ovDroppedRecords.push({
                  phase: 'FINAL_OVERSIGHT',
                  reader: 'FINAL_OVERSIGHT',
                  id: `concede_answers[${idx}]`,
                  side,
                  quote: `${cid} (concede_answer=${ans})`,
                  mark: 'NOT ENTERED: NO LAYERS',
                  reason: 'Final Oversight concede answer lacked valid layers after send-back; NOT REVIEWED.',
                });
                return;
              }
              keptCon.push(rawC);
            });
            parsedOvObj.concede_answers = keptCon;
          }
          if (ovNotReviewedLabels.length > 0) {
            ovLayersSendBackNote += `; NOT REVIEWED (NOT ENTERED: NO LAYERS)=[${ovNotReviewedLabels.join(',')}]`;
          }
        }
      }
      if (phase2Active) {
        const nextDash: BadTestimonyDashboardState = updatedDashboard
          ? { ...updatedDashboard }
          : {
              enabled: true,
              zero_verdict_authority: true,
              prompts_status: 'PART_A_APPROVED_PART_B_PENDING',
              config: dashCfg,
              status: 'PART_A_ONLY',
              keystone_grants_entries: [],
              admin_step1: null,
              backup_step1: null,
              admin_step1_validation: null,
              backup_step1_validation: null,
              missed_class1_candidates: [],
              step2_skipped_reason: null,
              backup_audit_step2: null,
              backup_audit_flags: [],
              admin_sendback_step2: null,
              admin_sendback_decisions: [],
              admin_sendback_missed_class1_decisions: [],
              admin_step2_validation: null,
              warnings: [],
              final_entries: [],
              sign_offs: [],
              completed_at: null,
            };
        let dashMutated = false;
        let ovAck: JudgeAcknowledgmentItem[] =
          dashCfg.acknowledgmentEnabled && Array.isArray(parsedOvObj?.dashboard_acknowledgment)
            ? parseAcknowledgmentArray(parsedOvObj.dashboard_acknowledgment)
            : [];
        let ovConcede: JudgeConcedeAnswer[] =
          dashCfg.concedeByCountEnabled && Array.isArray(parsedOvObj?.concede_answers)
            ? parseConcedeAnswersArray(parsedOvObj.concede_answers)
            : [];
        let ovAckMissing: number[] = [];
        let ovConcedeMissing: string[] = [];
        let ovSendbackReached = true;

        // Draft 11 B1 (A4 / A5 / B3): validate Final Oversight's acknowledgment (on differingAckNums)
        // and concede answers (on enteredConceded), sending back ONCE in Final Oversight's own JSON
        // form if any required item is missing or defective (F4 failed-call guarded).
        const ovEnteredConceded = (nextDash.phase2_entered_conceded || []).filter(
          ec => !ovDroppedOrHeldConcedeIds.has(String(ec.id || '').trim().replace(/^LINK\s+/i, '').trim().toUpperCase()),
        );
        const needOvAckCheck = dashCfg.acknowledgmentEnabled && differingAckNums.length > 0;
        const needOvConcedeCheck = dashCfg.concedeByCountEnabled && ovEnteredConceded.length > 0;
        if (needOvAckCheck || needOvConcedeCheck) {
          let ovAckChk = needOvAckCheck
            ? validateJudgeAcknowledgment(ovAck, nextDash, undefined, differingAckNums, cp.rounds, 'final_oversight')
            : { valid: true, defects: [] as AcknowledgmentDefect[], missing_nums: [] as number[], same_reason_nums: [] as number[] };
          let ovConcedeChk = needOvConcedeCheck
            ? concedeAnswersCheck(cp, 
                ovConcede,
                ovAck,
                ovEnteredConceded,
                nextDash.phase2_ledger,
                nextDash,
                'final_oversight',
              )
            : { valid: true, defects: [] };
          const ovOverrides = (answers: JudgeConcedeAnswer[] | undefined, before?: JudgeConcedeAnswer[]) =>
            checkOverrides({
              cp,
              dash: nextDash,
              answers,
              before,
              role: 'final_oversight',
              model: oversightSeat.api_model,
              stage: `WAVE_BJ_OVERSIGHT_FINAL${before ? '_SENDBACK' : ''}`,
              transports,
              costs: addedCosts,
              stepDeadlineMs,
            });
          const ovFirst = await ovOverrides(ovConcede);
          ovConcede = ovFirst.answers;
          if (ovFirst.defects.length > 0) ovConcedeChk = { valid: false, defects: [...ovConcedeChk.defects, ...ovFirst.defects] };
          const ovBack = overridesSentBack(ovFirst.defects);
          let ovNoAnswer = 'no time was left in the step';

          if (!ovAckChk.valid || !ovConcedeChk.valid) {
            ovSendbackReached = false;
            ovAckMissing = ovAckChk.missing_nums;
            ovConcedeMissing = ovConcedeChk.defects
              .filter(d => d.code === 'MISSING_CONCEDE_ANSWER')
              .map(d => d.link_id);
          }
          if (
            (!ovAckChk.valid || !ovConcedeChk.valid) &&
            (!stepDeadlineMs || Date.now() < stepDeadlineMs - 15_000)
          ) {
            const ovSbT0 = Date.now();
            const sbItems: string[] = [];
            for (const d of ovAckChk.defects) {
              sbItems.push(formatPhase2Call1AckDefectLine(d, 'final_oversight'));
            }
            for (const d of ovConcedeChk.defects) {
              sbItems.push(formatPhase2ConcedeDefectLine(d, 'final_oversight'));
            }
            const ovSbPrompt = buildPhase2ReviewerSendBackPrompt(
              sbItems,
              '{"dashboard_acknowledgment":[...],"concede_answers":[...],"decisions":[...]}',
            );
            try {
              const ovSbRes = await callSendBack(transports.llm, {
                stage: 'WAVE_BJ_OVERSIGHT_FINAL_PHASE2_SENDBACK',
                seat: oversightSeat.seat,
                fam: oversightSeat.fam,
                model: oversightSeat.api_model,
                max_tokens: seatMaxTokens(oversightSeat),
                timeout_ms: PANEL_CALL_TIMEOUT_MS,
                stepDeadlineMs,
                cache_key: `${cp.run_token}:oversight_final_p2_sb:${oversightSeat.seat}`,
                conv_id: `${cp.run_token}:oversight_final:${oversightSeat.seat}`,
                messages: [
                  ...ovMsgs,
                  { role: 'assistant', content: finalReplyText },
                  { role: 'user', content: ovSbPrompt },
                ],
              }, addedCosts, ovBack, text => (parseConcedeAnswersArray(parseWaveBjJsonObject(text)?.concede_answers) || []).filter(
                ca => !(readersLayersRuleEnabled() && leftOutLayersConsequenceEnabled()) || concedeAnswerIsWhole(ca),
              ));
              addedCosts.push(
                toCallCostEntry(
                  'WAVE_BJ_OVERSIGHT_FINAL_PHASE2_SENDBACK',
                  oversightSeat.seat,
                  oversightSeat.api_model,
                  ovSbRes,
                ),
              );
              ovSendbackReached = true;
              const ovSbDetail = parseWaveBjJsonObjectDetailed(ovSbRes.text);
              const ovSbObj = ovSbDetail.obj;
              if (ovSbDetail.trimmed_trailing_brackets) {
                ovParseNotes.push(`phase2_sendback_trailing_brackets_trimmed=${JSON.stringify(ovSbDetail.trimmed_trailing_brackets)}`);
              }
              if (ovSbDetail.decisions_only_fallback) {
                ovParseNotes.push('phase2_sendback_parse_fallback=DECISIONS_ONLY');
              }
              if (Array.isArray(ovSbObj?.dashboard_acknowledgment)) {
                const sbAck = parseAcknowledgmentArray(ovSbObj.dashboard_acknowledgment);
                const byNum = new Map(ovAck.map(x => [x.num, x]));
                for (const it of sbAck) byNum.set(it.num, it);
                ovAck = Array.from(byNum.values()).sort((a, b) => a.num - b.num);
              }
              if (Array.isArray(ovSbObj?.concede_answers)) {
                const sbCon = parseConcedeAnswersArray(ovSbObj.concede_answers);
                const normCid = (s: string) => s.trim().replace(/^LINK\s+/i, '').trim().toUpperCase();
                const enforceLayersOnSbCon = readersLayersRuleEnabled() && leftOutLayersConsequenceEnabled();
                const byId = new Map(ovConcede.map(x => [normCid(x.id), x]));
                for (const it of sbCon) {
                  const k = normCid(it.id);
                  if (ovDroppedOrHeldConcedeIds.has(k)) continue;
                  if (enforceLayersOnSbCon && !concedeAnswerIsWhole(it)) continue;
                  byId.set(k, { ...it, id: k });
                }
                ovConcede = Array.from(byId.values());
              }
              ovConcede = overridesUnanswered(ovConcede, ovBack, 'the reply gives no answer for this link')!;
              ovConcede = (await ovOverrides(ovConcede, ovFirst.answers)).answers;
              ovAckChk = needOvAckCheck
                ? validateJudgeAcknowledgment(ovAck, nextDash, undefined, differingAckNums, cp.rounds, 'final_oversight')
                : ovAckChk;
              ovConcedeChk = needOvConcedeCheck
                ? concedeAnswersCheck(cp, 
                    ovConcede,
                    ovAck,
                    ovEnteredConceded,
                    nextDash.phase2_ledger,
                    nextDash,
                    'final_oversight',
                  )
                : ovConcedeChk;
              ovAckMissing = ovAckChk.missing_nums;
              ovConcedeMissing = ovConcedeChk.defects
                .filter(d => d.code === 'MISSING_CONCEDE_ANSWER')
                .map(d => d.link_id);
            } catch (ovSbErr) {
              const ovSbMsg = ovSbErr instanceof Error ? ovSbErr.message : String(ovSbErr);
              ovNoAnswer = ovSbMsg;
              addedCosts.push(
                toFailedCallCostEntry(
                  'WAVE_BJ_OVERSIGHT_FINAL_PHASE2_SENDBACK',
                  oversightSeat.seat,
                  oversightSeat.api_model,
                  Date.now() - ovSbT0,
                  ovSbMsg,
                ),
              );
            }
          }
          if (!ovSendbackReached) ovConcede = overridesNotReached(ovConcede, ovFirst.defects, ovNoAnswer);
        }

        if ((ovAckMissing.length > 0 || ovConcedeMissing.length > 0) && !ovSendbackReached) {
          nextDash.phase2_oversight_sendback_not_reached = true;
        }
        if (dashCfg.acknowledgmentEnabled && (ovAck.length > 0 || ovAckMissing.length > 0)) {
          nextDash.phase2_oversight_ack = ovAck;
          if (ovAckMissing.length > 0) nextDash.phase2_oversight_ack_missing = ovAckMissing;
          dashMutated = true;
        }
        // B-8a: parse and store Final Oversight `concede_answers` when requested under B3.
        if (dashCfg.concedeByCountEnabled && (ovConcede.length > 0 || ovConcedeMissing.length > 0)) {
          nextDash.phase2_oversight_concede_answers = ovConcede;
          if (anOverrideWaits(ovConcede)) {
            nextDash.override_threads = { ...nextDash.override_threads, final_oversight: [...ovMsgs, { role: 'assistant', content: finalReplyText }] };
          }
          if (ovConcedeMissing.length > 0) nextDash.phase2_oversight_concede_missing = ovConcedeMissing;
          dashMutated = true;
        }
        if (dashCfg.violationStatementsEnabled && parsedOvObj && Array.isArray(parsedOvObj.violation_reviews)) {
          // B-8b: require explicit `'UPHELD'` or `'NOT UPHELD'` -- NEVER coerce blank/malformed strings to `'UPHELD'`.
          const reviews: Phase2OversightViolationReview[] = [];
          for (let vi = 0; vi < parsedOvObj.violation_reviews.length; vi++) {
            if (ovDroppedViolIdxs.has(vi)) continue;
            const x = parsedOvObj.violation_reviews[vi];
            if (!x || typeof x !== 'object' || Array.isArray(x)) continue;
            const r = x as Record<string, unknown>;
            const rawV = String(r.verdict || '').trim().toUpperCase().replace(/_/g, ' ');
            if (rawV !== 'UPHELD' && rawV !== 'NOT UPHELD') continue;
            const seat = String(r.seat || '').trim();
            const num = Number(r.num);
            if (!seat || !Number.isInteger(num) || num <= 0) continue;
            const revLayers = parseLayersRecord(r.layers);
            reviews.push({
              seat,
              num,
              verdict: rawV,
              reason: reasonGiven(r) ?? '',
              ...(revLayers ? { layers: revLayers } : {}),
            });
          }
          nextDash.phase2_oversight_violation_reviews = reviews;
          // Apply V4 verdicts ONLY to reading-based (`P6_DUAL_READER`) violations; code-proved NEVER touched.
          const violMap: Record<string, Phase2ViolationStatement[]> = {
            ...(nextDash.phase2_judge_violations || {}),
          };
          for (const rev of reviews) {
            const seatList = violMap[rev.seat];
            if (!Array.isArray(seatList)) continue;
            violMap[rev.seat] = seatList.map(v =>
              v.num === rev.num && v.source === 'P6_DUAL_READER'
                ? {
                    ...v,
                    oversight_verdict: rev.verdict,
                    oversight_reason: rev.reason,
                    ...(rev.layers ? { oversight_layers: rev.layers } : {}),
                  }
                : v,
            );
          }
          nextDash.phase2_judge_violations = violMap;
          dashMutated = true;
        }
        if (readersLayersRuleEnabled() && parsedOvObj) {
          if (ovLayersSendBackFailed && ovLayersMissingAfter.length > 0) {
            nextDash.warnings = [
              ...(nextDash.warnings || []),
              `LAYERS RULE (Final Oversight): HELD: SEND-BACK CALL FAILED (NOT COMPLETE, NOT REVIEWED) on ${ovLayersMissingAfter.join(', ')}; held and not entered.`,
            ];
            if (ovHeldRecords.length > 0) {
              nextDash.held_layer_decisions = [...(nextDash.held_layer_decisions || []), ...ovHeldRecords];
            }
            dashMutated = true;
          } else if (ovLayersMissingAfter.length > 0) {
            nextDash.warnings = [
              ...(nextDash.warnings || []),
              leftOutLayersConsequenceEnabled() && ovNotReviewedLabels.length > 0
                ? `LAYERS RULE (Final Oversight): NOT REVIEWED (NOT ENTERED: NO LAYERS) on ${ovNotReviewedLabels.join(', ')}.`
                : `LAYERS RULE VIOLATION (Final Oversight): no layers on ${ovLayersMissingAfter.join(', ')}.`,
            ];
            if (ovDroppedRecords.length > 0) {
              nextDash.dropped_layer_decisions = [...(nextDash.dropped_layer_decisions || []), ...ovDroppedRecords];
            }
            dashMutated = true;
          }
        }
        if (parsedOvDetail.decisions_only_fallback) {
          nextDash.warnings = [
            ...(nextDash.warnings || []),
            'FINAL OVERSIGHT PARSE FALLBACK: decisions-only salvage used (outer JSON unparseable; dashboard_acknowledgment, concede_answers, and violation_reviews were dropped).',
          ];
          dashMutated = true;
        }
        if (dashMutated) updatedDashboard = nextDash;
      }

      const vetoList = oversightDecisions
        .filter(d => d.verdict === 'VETO')
        .map(d => `${d.seat}:${d.item_id}`);
      const enforceList = oversightDecisions
        .filter(d => d.verdict === 'ENFORCE_CONCEDED')
        .map(d => `${d.seat}:${d.item_id}`);
      const isParseFail =
        itemsToReview.length > 0 &&
        oversightDecisions.length === 0 &&
        ovNotReviewedLabels.length === 0 &&
        String(finalReplyText || '').trim().length > 0;
      addedLogs.push({
        run_token: cp.run_token,
        seat: oversightSeat.seat,
        seat_role: 'enforcer2',
        judge_model: oversightSeat.api_model,
        kind: 'enforcer_check',
        rule: 'E-OVERSIGHT-FINAL',
        item: `${itemsToReview.length}_ITEMS`,
        cure_status: isParseFail ? 'PARSE_FAIL' : 'RECORDED',
        cure_reason: isParseFail
          ? `Final-Item Oversight JSON parse failure (0 decisions parsed across ${itemsToReview.length} adverse items; B2.5 safeguard holds)`
          : `Final-Item Oversight emitted ${oversightDecisions.length} decisions across ${itemsToReview.length} review items` +
            (recoveredViaRetry ? ' [recovered via 1-shot format retry]' : '') +
            (vetoList.length > 0 ? `; VETOS=[${vetoList.join(',')}]` : '; VETOS=[]') +
            (enforceList.length > 0 ? `; ENFORCE_CONCEDED=[${enforceList.join(',')}]` : '') +
            ovLayersSendBackNote +
            (ovLayersMissingAfter.length > 0
              ? `; decisions_without_layers=[${ovLayersMissingAfter.join(',')}]`
              : '') +
            (ovParseNotes.length > 0 ? `; ${ovParseNotes.join('; ')}` : ''),
        ...ovPromptForLog,
        full_reply: finalReplyText,
        at: new Date().toISOString(),
      });
      if (updatedDashboard?.enabled) {
        updatedDashboard = await evaluateDashboardSignOffWithOptionalRetry(
          cp,
          updatedDashboard,
          transports,
          {
            seat: oversightSeat.seat,
            role: 'final_oversight',
            fam: oversightSeat.fam,
            model: oversightSeat.api_model,
            stage: 'WAVE_BJ_OVERSIGHT_FINAL',
            baseMessages: ovMsgs,
            firstReplyText: finalReplyText,
            maxTokens: seatMaxTokens(oversightSeat),
            timeoutMs: PANEL_CALL_TIMEOUT_MS,
            stepDeadlineMs,
            addedCosts,
            scope: 'BOTH',
            storedNums: storedAnswerNums(updatedDashboard.phase2_oversight_ack),
            askedNums: phase2Active && dashCfg.acknowledgmentEnabled ? differingAckNums : null,
          },
        );
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      addedCosts.push(toFailedCallCostEntry('WAVE_BJ_OVERSIGHT_FINAL', oversightSeat.seat, oversightSeat.api_model, Date.now() - t0, msg));
      addedLogs.push({
        run_token: cp.run_token,
        seat: oversightSeat.seat,
        seat_role: 'enforcer2',
        judge_model: oversightSeat.api_model,
        kind: 'enforcer_check',
        rule: 'E-OVERSIGHT-FINAL',
        item: `${itemsToReview.length}_ITEMS`,
        cure_status: 'ERROR',
        cure_reason: `Final-Item Oversight error (B2.5 safeguard holds): ${msg.slice(0, 240)}`,
        ...ovPromptForLog,
        reply_error: msg,
        at: new Date().toISOString(),
      });
    }
  }

  // Hotfix 2 (`v0.73.2`): hydrate 80-book KJV across seated ledgers + tentative E-RECON collision breaks
  // so per-item post-E-RECON `validateJudgeLedger` enforces exact KJV, `[L1] == pressed_verse`,
  // verbatim `quoted_answer`, and zero `NARROWED_BROKEN_CONTRADICTION` before committing any ACCEPT.
  const hydrateLedgers: VerdictLedger[] = [];
  for (const j of seated) {
    if (j.verdict_ledger) hydrateLedgers.push(j.verdict_ledger);
    const reconBreakCols = reconBreakCollisions(j.verdict_ledger, repliesBySeat[j.seat] || [], refById);
    if (reconBreakCols.length > 0) {
      hydrateLedgers.push({ links: [], answer_checks: [], collisions: reconBreakCols });
    }
  }
  const hydratedKjv = await hydrateWaveBjKjvMap(cp, hydrateLedgers, transports);
  const kjvCheckFn = buildWaveBjKjvCheckFn(cp, hydratedKjv);

  const pendingOversightFindingsBySeat: Record<string, OversightPendingFinding[]> = {};
  const judgeRecordsMap: Record<string, string> = {
    ...(updatedDashboard?.phase2_judge_records || {}),
  };

  const updatedOutcomes = outcomes.map(j => {
    if (j.removed || !j.verdict_ledger) return j;
    const applied = applyReconsiderationAndOversight(
      j.verdict_ledger,
      j.seat,
      ref,
      repliesBySeat[j.seat] || [],
      oversightDecisions,
      blindMajorityDisagreedIds,
      {
        rounds: cp.rounds,
        checklist: cp.canonical_checklist,
        kjvCheckFn,
        kjvTextByRef: hydratedKjv.kjvMap,
      },
      {
        oversightFindingsToJudgeOnly: dashCfg.violationStatementsEnabled,
        null_keystones: nullKeystones(cp),
      },
    );
    applied.ledger = withResultStatementAfter(j.verdict_ledger, applied.ledger, j.recon_result_statement, j.recon_result_statement_older || !repliedGradesEntered(j.verdict_ledger, applied.ledger, repliesBySeat[j.seat] || [], ref));
    if (
      dashCfg.violationStatementsEnabled &&
      applied.pending_oversight_findings &&
      applied.pending_oversight_findings.length > 0
    ) {
      pendingOversightFindingsBySeat[j.seat] = applied.pending_oversight_findings;
    }
    for (const v of dashCfg.violationStatementsEnabled ? applied.vetoes_without_finding || [] : []) {
      addedLogs.push({
        run_token: cp.run_token,
        seat: j.seat,
        seat_role: j.role === 'panel' || j.role === 'reserve' ? 'panel' : 'alternate',
        judge_model: j.api_model,
        kind: 'enforcer_check',
        rule: 'OVERSIGHT-VETO-NO-FINDING',
        item: v.item_id,
        cure_status: 'NOT_SENT',
        cure_reason: `VETO of ${v.item_id}${v.grade ? ` (${v.grade})` : ''} is no finding: ${v.why}. Its reason: ${v.reason || 'none given'}`,
        at: new Date().toISOString(),
      });
    }
    if (applied.refused_reasons && applied.refused_reasons.length > 0) {
      addedLogs.push({
        run_token: cp.run_token,
        seat: j.seat,
        seat_role: j.role === 'panel' || j.role === 'reserve' ? 'panel' : 'alternate',
        judge_model: j.api_model,
        kind: 'enforcer_check',
        rule: 'E-RECON-VALIDATE',
        item: `${applied.refused_reasons.length}_REFUSED`,
        cure_status: 'REFUSED',
        cure_reason: `Refused ${applied.refused_reasons.length} E-RECON ACCEPT item(s) (prior valid grade stands): ${applied.refused_reasons.join('; ')}`,
        at: new Date().toISOString(),
      });
    }
    const derived = deriveSeatOutcome(applied.ledger, buildWaveBjDeriveSeatOptions(cp, applied.ledger));
    const seatViols = updatedDashboard?.phase2_judge_violations?.[j.seat] || j.phase2_violations || [];
    // DEFECT-SLICE-B-2: extract taken-back quotes via `extractTakenBackQuoteFromStatementAnswer`
    // and render `j.raw_text` through `renderSeatLedgerWithPhase2Extras` so A5 + S7 are ALWAYS
    // present even when `hasPendingV5 === false` (skipping `stagePanelOversightAnswers`).
    const takenBackItems = (applied.ledger.statement_answers || [])
      .map(sa => {
        const q = extractTakenBackQuoteFromStatementAnswer(sa, cp.rounds);
        return q ? { point: `${sa.side} ${sa.point}`, missed_words: q } : null;
      })
      .filter((x): x is { point: string; missed_words: string } => x !== null);
    const seatP6NotChecked =
      (updatedDashboard ?? cp.bad_testimony_dashboard)?.phase2_p6_audit_records?.[j.seat]?.complete === false;
    const seatRecord =
      phase2Active && !(pendingOversightFindingsBySeat[j.seat]?.length > 0)
        ? formatJudgeRecordS7(j.seat, seatViols, takenBackItems, { p6NotChecked: seatP6NotChecked })
        : j.phase2_judge_record ?? null;
    const rendered = renderSeatLedgerWithPhase2Extras(
      cp,
      j.seat,
      applied.ledger,
      derived,
      seatRecord ?? undefined,
      undefined,
      j.phase2_call1_sendback_pass,
    );
    if (seatRecord) judgeRecordsMap[j.seat] = seatRecord;
    return {
      ...j,
      raw_text: rendered,
      verdict_tag: derived.verdict_tag,
      framework_verdict: derived.verdict_tag,
      defense_standing: derived.defense_standing,
      challenge_standing: derived.challenge_standing,
      conceded_links: derived.conceded_links,
      challenger_conceded_links: derived.challenger_conceded_links,
      engine_result_word: derived.result_word,
      verdict_ledger: applied.ledger,
      derived_outcome: derived,
      drv_uncured: 0,
      ...(phase2Active ? { phase2_violations: seatViols, phase2_judge_record: seatRecord } : {}),
    };
  });

  const hasPendingV5 = Object.keys(pendingOversightFindingsBySeat).length > 0;
  if (phase2Active && updatedDashboard && (hasPendingV5 || Object.keys(judgeRecordsMap).length > 0)) {
    updatedDashboard = {
      ...updatedDashboard,
      phase2_judge_records: judgeRecordsMap,
      ...(hasPendingV5 ? { phase2_oversight_pending_findings: pendingOversightFindingsBySeat } : {}),
    };
  }

  return {
    updatedOutcomes,
    costs: addedCosts,
    logs: addedLogs,
    badTestimonyDashboard: updatedDashboard,
    anchorWarnings: ovAnchorWarnings,
    ...(updatedEnforcerPostures !== cp.enforcer_posture_exchanges
      ? { enforcerPostureExchanges: updatedEnforcerPostures }
      : {}),
    ...(hasPendingV5 ? { pendingOversightFindingsBySeat } : {}),
  };
}

/**
 * Wave BJ Hotfix 1 (`v0.73.1`): single-LLM-phase checkpointed runner for `SENDBACK_REREAD_GATE`:
 * - Step 1 (`wave_bj_phase !== 'RECON_DONE'`): runs Phase 3 `E-RECON` -> if LLM calls ran, checkpoints & yields `SENDBACK_REREAD_GATE` (`wave_bj_phase: 'RECON_DONE'`).
 * - Step 2 (`wave_bj_phase === 'RECON_DONE'` or 0 recon calls): runs Phase 4 `E-OVERSIGHT-FINAL` -> applies & advances to `SCORE_PANEL` (or `ALTERNATE_PASS_1`).
 */
async function runWaveBjReconsiderationAndOversight(
  cp: DebateCheckpoint,
  transports?: OrchestratorTransports,
): Promise<DebateCheckpoint> {
  if (cp.wave_bj_phase !== 'RECON_DONE') {
    const recon = await runWaveBjReconPhaseForOutcomes(cp, cp.panel_judgments, transports);
    const mergedCosts = [...cp.call_costs, ...recon.costs];
    const mergedLogs = [...cp.enforcer_log, ...recon.logs];
    const cpAfterRecon: DebateCheckpoint =
      recon.badTestimonyDashboard !== (cp.bad_testimony_dashboard ?? null)
        ? { ...cp, bad_testimony_dashboard: recon.badTestimonyDashboard }
        : cp;
    if (recon.madeLlmCalls) {
      return {
        ...cpAfterRecon,
        panel_judgments: recon.outcomesWithThreads,
        call_costs: mergedCosts,
        enforcer_log: mergedLogs,
        enforcer_seats_used: mergeEnforcerSeatsUsed(cp.enforcer_seats_used, mergedCosts),
        sendback_summary: {
          assume_injected: false,
          assume_silence_exempt: true,
          items_sent: recon.itemsSent,
        },
        wave_bj_phase: 'RECON_DONE',
        wave_bj_recon_replies: recon.repliesBySeat,
        wave_bj_blind_majority_disagreed: recon.blindMajorityDisagreed,
        stage_cursor: 'SENDBACK_REREAD_GATE',
      };
    }
    // Zero E-RECON LLM calls needed -> proceed straight into Phase 4 Oversight in this step!
    const ov = await runWaveBjOversightPhaseForOutcomes(
      cpAfterRecon,
      recon.outcomesWithThreads,
      recon.repliesBySeat,
      recon.blindMajorityDisagreed,
      transports,
    );
    const allCosts = [...mergedCosts, ...ov.costs];
    const removedCount = countRemovedSeatsNeedingAlternate(ov.updatedOutcomes);
    const hasPendingV5 = Boolean(
      ov.pendingOversightFindingsBySeat && Object.keys(ov.pendingOversightFindingsBySeat).length > 0,
    );
    const mergedOvWarnings1 = [...(cpAfterRecon.warnings || []), ...(ov.anchorWarnings || [])];
    return withLateKeystonePress({
      ...cpAfterRecon,
      ...(ov.badTestimonyDashboard !== (cpAfterRecon.bad_testimony_dashboard ?? null)
        ? { bad_testimony_dashboard: ov.badTestimonyDashboard }
        : {}),
      ...(ov.enforcerPostureExchanges
        ? { enforcer_posture_exchanges: ov.enforcerPostureExchanges }
        : {}),
      ...(mergedOvWarnings1.length > 0 ? { warnings: mergedOvWarnings1 } : {}),
      panel_judgments: ov.updatedOutcomes,
      call_costs: allCosts,
      enforcer_log: [...mergedLogs, ...ov.logs],
      enforcer_seats_used: mergeEnforcerSeatsUsed(cp.enforcer_seats_used, allCosts),
      sendback_summary: {
        assume_injected: false,
        assume_silence_exempt: true,
        items_sent: recon.itemsSent,
      },
      wave_bj_phase: null,
      wave_bj_recon_replies: undefined,
      wave_bj_blind_majority_disagreed: undefined,
      pending_sendback_results: null,
      stage_cursor: hasPendingV5
        ? 'PANEL_OVERSIGHT_ANSWERS'
        : removedCount > 0
          ? 'ALTERNATE_PASS_1'
          : postAlternatesNextStage(cp),
    });
  }

  const ov = await runWaveBjOversightPhaseForOutcomes(
    cp,
    cp.panel_judgments,
    cp.wave_bj_recon_replies || {},
    cp.wave_bj_blind_majority_disagreed || [],
    transports,
  );
  const allCosts = [...cp.call_costs, ...ov.costs];
  const removedCount = countRemovedSeatsNeedingAlternate(ov.updatedOutcomes);
  const hasPendingV5 = Boolean(
    ov.pendingOversightFindingsBySeat && Object.keys(ov.pendingOversightFindingsBySeat).length > 0,
  );
  const mergedOvWarnings2 = [...(cp.warnings || []), ...(ov.anchorWarnings || [])];
  return withLateKeystonePress({
    ...cp,
    ...(ov.badTestimonyDashboard !== (cp.bad_testimony_dashboard ?? null)
      ? { bad_testimony_dashboard: ov.badTestimonyDashboard }
      : {}),
    ...(ov.enforcerPostureExchanges
      ? { enforcer_posture_exchanges: ov.enforcerPostureExchanges }
      : {}),
    ...(mergedOvWarnings2.length > 0 ? { warnings: mergedOvWarnings2 } : {}),
    panel_judgments: ov.updatedOutcomes,
    call_costs: allCosts,
    enforcer_log: [...cp.enforcer_log, ...ov.logs],
    enforcer_seats_used: mergeEnforcerSeatsUsed(cp.enforcer_seats_used, allCosts),
    wave_bj_phase: null,
    wave_bj_recon_replies: undefined,
    wave_bj_blind_majority_disagreed: undefined,
    pending_sendback_results: null,
    stage_cursor: hasPendingV5
      ? 'PANEL_OVERSIGHT_ANSWERS'
      : removedCount > 0
        ? 'ALTERNATE_PASS_1'
        : postAlternatesNextStage(cp),
  });
}

/**
 * The last question to a judge, on its finished sheet (Wall 21949 A, `core/keystone_press_late.ts`): where a press on a keystone without footing
 * came to "STANDS" after the second call, the stage of the answers runs once more for it. Otherwise the checkpoint is returned as it is.
 */
function withLateKeystonePress(cp: DebateCheckpoint): DebateCheckpoint {
  if (cp.stage_cursor === 'PANEL_OVERSIGHT_ANSWERS') return cp;
  const panel_judgments = cp.panel_judgments.map(j => {
    if (j.removed || !j.verdict_ledger || j.step2_pending_defects?.length) return j;
    const due = lateKeystonePressDefects(j.seat, j.verdict_ledger.links, pressesByLink(j.verdict_ledger, cp.canonical_checklist), cp.enforcer_log);
    return due.length > 0 ? { ...j, step2_pending_defects: due } : j;
  });
  return panel_judgments.some(waitsForLateKeystonePress) ? { ...cp, panel_judgments, stage_cursor: 'PANEL_OVERSIGHT_ANSWERS' } : cp;
}

/** Asks it with the page and the reading of the second call. The reply changes the sheet alone; where none can be read, the sheet stands. */
async function stageLateKeystonePress(cp: DebateCheckpoint, transports: OrchestratorTransports): Promise<DebateCheckpoint> {
  const waiting = cp.panel_judgments.filter(waitsForLateKeystonePress);
  const asked = await runWaveBjStep2RetryInFreshStep(cp, waiting, transports, 'PANEL_OVERSIGHT_ANSWERS');
  const logs: EnforcerLogEntry[] = [];
  const panel_judgments = cp.panel_judgments.map(j => {
    const i = waiting.indexOf(j);
    if (i < 0) return j;
    const after = asked.updatedOutcomes[i];
    const ledger = !after.removed && after.verdict_ledger ? after.verdict_ledger : j.verdict_ledger!;
    const gradeIn = (l: VerdictLedger, id: string): string => l.collisions.find(c => c.id.trim().toUpperCase() === id)?.grade ?? '';
    logs.push({
      run_token: cp.run_token,
      seat: j.seat,
      seat_role: j.role === 'panel' || j.role === 'reserve' ? 'panel' : 'alternate',
      judge_model: j.api_model,
      kind: 'sendback',
      rule: 'KEYSTONE-PRESS-LATE',
      item: j.step2_pending_defects!.map(d => d.item_id).join(','),
      cure_status: after.removed || !after.step2_retry_raw_text ? 'NO_REPLY' : 'REPLIED',
      cure_reason: j.step2_pending_defects!.map(d => `${d.item_id}: ${gradeIn(j.verdict_ledger!, d.item_id)} -> ${gradeIn(ledger, d.item_id)}`).join('; '),
      at: new Date().toISOString(),
    });
    const derived = deriveSeatOutcome(ledger, buildWaveBjDeriveSeatOptions(cp, ledger));
    return {
      ...j,
      step2_pending_defects: null,
      raw_text: renderSeatLedgerWithPhase2Extras(
        cp,
        j.seat,
        ledger,
        derived,
        cp.bad_testimony_dashboard?.phase2_judge_records?.[j.seat] ?? j.phase2_judge_record ?? undefined,
        cp.bad_testimony_dashboard?.phase2_oversight_answers?.[j.seat],
        j.phase2_call1_sendback_pass,
      ),
      verdict_tag: derived.verdict_tag,
      framework_verdict: derived.verdict_tag,
      defense_standing: derived.defense_standing,
      challenge_standing: derived.challenge_standing,
      conceded_links: derived.conceded_links,
      challenger_conceded_links: derived.challenger_conceded_links,
      engine_result_word: derived.result_word,
      verdict_ledger: ledger,
      derived_outcome: derived,
      conversation_messages: after.conversation_messages ?? j.conversation_messages,
    };
  });
  return {
    ...cp,
    panel_judgments,
    call_costs: [...cp.call_costs, ...asked.costs],
    enforcer_log: [...cp.enforcer_log, ...asked.logs, ...logs],
    stage_cursor: countRemovedSeatsNeedingAlternate(panel_judgments) > 0 ? 'ALTERNATE_PASS_1' : postAlternatesNextStage(cp),
  };
}

/**
 * Draft 11 V5 / Part Three #21 dedicated checkpointed stage (`PANEL_OVERSIGHT_ANSWERS`):
 * Sends Final Oversight's qualified `VETO` / `ENFORCE_CONCEDED` findings ONCE to the judge that
 * wrote the grade, applies ALL valid `CORRECTED` answers together via `applyJudgeOversightAnswers`
 * (bypassing the Central Enforcer equality test `:2722`), runs max-1 form retry on invalid form
 * items, records unanswered findings under Commitment 9, builds `S7` `THE JUDGE'S RECORD`, and
 * advances to `SCORE_PANEL` (or `ALTERNATE_PASS_1`).
 */
export async function stagePanelOversightAnswers(
  cp: DebateCheckpoint,
  transports: OrchestratorTransports,
): Promise<DebateCheckpoint> {
  if (cp.panel_judgments.some(waitsForLateKeystonePress)) return stageLateKeystonePress(cp, transports);
  const dashCfg = resolveBadTestimonyDashboardConfig(cp.request?.bad_testimony_dashboard);
  const pendingMap = cp.bad_testimony_dashboard?.phase2_oversight_pending_findings || {};
  const removedCountBase = countRemovedSeatsNeedingAlternate(cp.panel_judgments);
  const fallbackNext = removedCountBase > 0 ? 'ALTERNATE_PASS_1' : postAlternatesNextStage(cp);
  if (!dashCfg.violationStatementsEnabled || Object.keys(pendingMap).length === 0) {
    return { ...cp, stage_cursor: fallbackNext };
  }

  const stepDeadlineMs = Date.now() + PANEL_RESERVE_SUB_STEP_BUDGET_MS;
  const phase2Active = isPhase2JudgesActive(dashCfg);
  const addedCosts: CallCostEntry[] = [];
  const addedLogs: EnforcerLogEntry[] = [];
  const violMap: Record<string, Phase2ViolationStatement[]> = {
    ...(cp.bad_testimony_dashboard?.phase2_judge_violations || {}),
  };
  const recordMap: Record<string, string> = {
    ...(cp.bad_testimony_dashboard?.phase2_judge_records || {}),
  };
  const answersMap: Record<string, JudgeOversightAnswer[]> = {
    ...(cp.bad_testimony_dashboard?.phase2_oversight_answers || {}),
  };
  // The second time in this stage: the presses that rest on a check their judge changed the first time.
  const checkReturn = Object.values(pendingMap).some(isChangedCheckReturn);
  const returnsMap: Record<string, OversightPendingFinding[]> = {};

  const updatedOutcomes = await Promise.all(
    cp.panel_judgments.map(async j => {
      if (j.removed || !j.verdict_ledger) return j;
      const findings = pendingMap[j.seat] || [];
      const existingViols = [...(violMap[j.seat] || j.phase2_violations || [])];
      if (checkReturn && findings.length === 0) return j;
      if (findings.length === 0) {
        const takenBack = (j.verdict_ledger.statement_answers || [])
          .map(sa => ({
            point: `${sa.side} ${sa.point}`,
            missed_words: extractTakenBackQuoteFromStatementAnswer(sa, cp.rounds) || '',
          }))
          .filter(t => Boolean(t.missed_words));
        const seatP6NotChecked =
          cp.bad_testimony_dashboard?.phase2_p6_audit_records?.[j.seat]?.complete === false;
        const rec = formatJudgeRecordS7(j.seat, existingViols, takenBack, { p6NotChecked: seatP6NotChecked });
        recordMap[j.seat] = rec;
        const derivedNoFind =
          j.derived_outcome || deriveSeatOutcome(j.verdict_ledger, buildWaveBjDeriveSeatOptions(cp, j.verdict_ledger));
        const renderedNoFind = renderSeatLedgerWithPhase2Extras(
          cp,
          j.seat,
          j.verdict_ledger,
          derivedNoFind,
          rec,
          undefined,
          j.phase2_call1_sendback_pass,
        );
        return { ...j, raw_text: renderedNoFind, phase2_violations: existingViols, phase2_judge_record: rec };
      }

      const seatCfg = findSeatConfig(cp, j.seat) || {
        seat: j.seat,
        fam: j.fam,
        api_model: j.api_model,
      };
      const n5Active = dashCfg.violationStatementsEnabled && dashCfg.statementHeldAgainstGradesEnabled;
      const baseThread = Array.isArray(j.conversation_messages) ? [...j.conversation_messages] : [];
      const sides = findingSides(findings, j.verdict_ledger, cp.canonical_checklist);
      const prompt = buildPhase2OversightFindingPrompt(findings, n5Active, sides);
      const msgs = [...baseThread, { role: 'user', content: prompt }];
      const t0 = Date.now();
      let parsedAnswers: JudgeOversightAnswer[] = [];
      let threadAfter = msgs;
      let rawReply = '';
      let initialCallFailed = false;
      let initialCallErrMsg = '';
      let resultGiven: string | undefined;

      try {
        const res = await transports.llm.call({
          stage: 'PANEL_OVERSIGHT_ANSWERS',
          seat: j.seat,
          fam: j.fam,
          model: j.api_model,
          max_tokens: seatMaxTokens(seatCfg),
          timeout_ms: PANEL_CALL_TIMEOUT_MS,
          stepDeadlineMs,
          cache_key: `${cp.run_token}:judge:${j.seat}`,
          conv_id: `${cp.run_token}:judge:${j.seat}`,
          messages: msgs,
        });
        addedCosts.push(toCallCostEntry('PANEL_OVERSIGHT_ANSWERS', j.seat, j.api_model, res));
        rawReply = res.text;
        threadAfter = [...msgs, { role: 'assistant', content: rawReply }];
        parsedAnswers = parseJudgeOversightAnswersJson(rawReply, cp.canonical_checklist) || [];
        resultGiven = resultStatementOf(parseWaveBjJsonObject(rawReply));
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        initialCallFailed = true;
        initialCallErrMsg = msg;
        addedCosts.push(toFailedCallCostEntry('PANEL_OVERSIGHT_ANSWERS', j.seat, j.api_model, Date.now() - t0, msg));
      }

      // Rev 2 Item 5(c): NEVER record a transport/LLM error as DID NOT ANSWER or emit a Commitment 9 silence violation!
      if (initialCallFailed) {
        addedLogs.push({
          run_token: cp.run_token,
          seat: j.seat,
          seat_role: j.role === 'panel' || j.role === 'reserve' ? 'panel' : 'alternate',
          judge_model: j.api_model,
          kind: 'sendback',
          rule: 'PHASE2-V5-OVERSIGHT-ANSWERS',
          item: 'TRANSPORT_ERROR',
          cure_status: 'TRANSPORT_ERROR',
          cure_reason: `V5 transport/LLM failure (NOT charged as judge silence): ${initialCallErrMsg.slice(0, 300)}`,
          at: new Date().toISOString(),
        });
        return j;
      }

      // B-8c: hydrate BOTH `pressed_verse`/`layers` AND `words` (for #22 STANDS KJV checks).
      const hydrateCandidateForAnswers = async (
        ansList: JudgeOversightAnswer[],
      ) => {
        const pseudoCols = ansList
          .filter(a => a.answer === 'CORRECTED')
          .map(a => ({
            id: a.item_id,
            def_link: null,
            chal_link: null,
            verse: a.pressed_verse || '',
            grade: 'STANDS' as const,
            pressed_verse: a.pressed_verse || a.layers?.l1 || '',
            reason: a.words || '',
            layers: a.layers || undefined,
          }));
        const hydrated = await hydrateWaveBjKjvMap(
          cp,
          [j.verdict_ledger!, ...(pseudoCols.length > 0 ? [{ links: [], answer_checks: [], collisions: pseudoCols }] : [])],
          transports,
        );
        return { kjvCheckFn: buildWaveBjKjvCheckFn(cp, hydrated), kjvMap: hydrated.kjvMap };
      };

      let kjvCtx = await hydrateCandidateForAnswers(parsedAnswers);
      let applied = applyJudgeOversightAnswers(
        j.verdict_ledger,
        findings,
        parsedAnswers,
        { rounds: cp.rounds, checklist: cp.canonical_checklist, kjvCheckFn: kjvCtx.kjvCheckFn, kjvTextByRef: kjvCtx.kjvMap },
        { checkStandsKjv: phase2Active, requireAllChecklistItems: true },
      );

      // Max-1 form retry on form-invalid V5 answers (Draft 11 V5 / Part Three #21 + B-8c N2 notice + Rev 2 #17 A4 tail).
      let formRetryFailed = false;
      let formRetrySkippedBudget = false;
      if (applied.form_invalid_items.length > 0) {
        if (Date.now() < stepDeadlineMs - 15_000) {
          const retryLines = applied.form_invalid_items.map(fi => `${fi.item_id}: ${fi.reason}`).join('\n');
          const ovRetryConseqOn = judgesLeftOutLayersConsequenceEnabled();
          const ovRetryLayersJson = ovRetryConseqOn
            ? '"layers":{"l1":"...","l2":"...","l3":"...","links":{"l1":"...","l2":"...","l3":"..."},"l4":"..."}'
            : '"layers":{"l1":"...","l2":"...","l3":"...","l4":"..."}';
          const retryPrompt =
            `${JUDGES_NOTICE}\n\n${buildJudgesInspectionBlock(n5Active)}\n\n` +
            `${retryLines}\n\n` +
            (ovRetryConseqOn ? `${VERBATIM_LINKS_RULE_LINE}\n\n` : '') +
            (findings.some(f => f.kind === 'answer_check')
              ? checkConditionLines(checkStatementIs('words')).map(l => `${l}\n\n`).join('')
              : '') +
            [...undecidedFindingLines(findings), ...findingRuleLines(sides)].map(l => `${l}\n\n`).join('') +
            `${PHASE2_A4_SEND_BACK_TAIL}\n` +
            withFindingFields(`{"oversight_answers":[{"item_id":"...","answer":"KEPT|CORRECTED","grade":"...","words":"...","pressed_verse":"<on a corrected break, else null>","quoted_answer":"<on a corrected break or MISSES, else null>","why_not_fit":"<on a corrected break, else null>",${ovRetryLayersJson}}]${decisionStatementsEnabled() ? `,${RESULT_STATEMENT_FORM}` : ''}}`, sides);
          const retryMsgs = [...threadAfter, { role: 'user', content: retryPrompt }];
          const rT0 = Date.now();
          try {
            const retryRes = await transports.llm.call({
              stage: 'PANEL_OVERSIGHT_ANSWERS_FORM_RETRY',
              seat: j.seat,
              fam: j.fam,
              model: j.api_model,
              max_tokens: seatMaxTokens(seatCfg),
              timeout_ms: PANEL_CALL_TIMEOUT_MS,
              stepDeadlineMs,
              cache_key: `${cp.run_token}:judge:${j.seat}`,
              conv_id: `${cp.run_token}:judge:${j.seat}`,
              messages: retryMsgs,
            });
            addedCosts.push(toCallCostEntry('PANEL_OVERSIGHT_ANSWERS_FORM_RETRY', j.seat, j.api_model, retryRes));
            threadAfter = [...retryMsgs, { role: 'assistant', content: retryRes.text }];
            const retryParsed = oversightAnswersOfReturn(retryRes.text, parsedAnswers, cp.canonical_checklist);
            resultGiven = resultStatementOf(parseWaveBjJsonObject(retryRes.text)) ?? resultGiven;
            if (retryParsed.length > 0) {
              const mergedById = new Map(parsedAnswers.map(a => [a.item_id.toUpperCase(), a]));
              for (const ra of retryParsed) mergedById.set(ra.item_id.toUpperCase(), ra);
              parsedAnswers = Array.from(mergedById.values());
              kjvCtx = await hydrateCandidateForAnswers(parsedAnswers);
              applied = applyJudgeOversightAnswers(
                j.verdict_ledger,
                findings,
                parsedAnswers,
                { rounds: cp.rounds, checklist: cp.canonical_checklist, kjvCheckFn: kjvCtx.kjvCheckFn, kjvTextByRef: kjvCtx.kjvMap },
                { checkStandsKjv: phase2Active, requireAllChecklistItems: true },
              );
            }
          } catch (retryErr) {
            formRetryFailed = true;
            const retryMsg = retryErr instanceof Error ? retryErr.message : String(retryErr);
            addedCosts.push(
              toFailedCallCostEntry('PANEL_OVERSIGHT_ANSWERS_FORM_RETRY', j.seat, j.api_model, Date.now() - rT0, retryMsg),
            );
          }
        } else {
          formRetrySkippedBudget = true;
        }
      }

      applied.ledger = withResultStatementAfter(j.verdict_ledger, applied.ledger, resultGiven);

      // Item 4 (`WALL-17806 #4` / `17807 #1` / `17809 #5` / `17813` / `17816 #1`) + W4 R2 (`WALL-17823 #1`):
      // - `SHEET_CHECK` refusals are NEVER charged; annotate them so `NOT APPLIED: <reason>` prints beside the vote.
      // - Every refused `CORRECTED` answer (whether `SHEET_CHECK` or `LEFT_OUT`, served or not) ALSO prints
      //   `[NOT APPLIED: <reason>]` beside its `-> <grade>` so an unapplied grade never reads as applied.
      // - `LEFT_OUT` own-form omissions (NO LAYERS, NO WORDS, INVALID GRADE, etc.) remaining after a served send-back
      //   are charged as unanswered findings with their own reason printed; the judge's vote stands.
      // - If the send-back call failed OR was skipped with <15s remaining (never served), charge NO violation.
      const refusedById = new Map<string, { kind: 'LEFT_OUT' | 'SHEET_CHECK'; reason: string }>();
      for (const fi of applied.form_invalid_items) {
        refusedById.set(fi.item_id.toUpperCase(), { kind: fi.kind, reason: fi.reason });
      }
      const displayAnswers: JudgeOversightAnswer[] = parsedAnswers.map(a => {
        const ref = refusedById.get(a.item_id.toUpperCase());
        if (ref && (ref.kind === 'SHEET_CHECK' || a.answer === 'CORRECTED')) {
          return { ...a, not_applied: true, not_applied_reason: ref.reason };
        }
        return a;
      });
      const answersShown = checkReturn ? [...(answersMap[j.seat] || []), ...displayAnswers] : displayAnswers;
      answersMap[j.seat] = answersShown;
      if (!checkReturn && changedCheckReturnsEnabled()) {
        const answeredIds = new Set(findings.map(f => f.item_id.trim().toUpperCase()));
        const back = pressesOfChangedChecks(j.seat, j.verdict_ledger, applied.ledger, cp.canonical_checklist, answeredIds);
        if (back.length > 0) returnsMap[j.seat] = back;
      }

      const formInvalidIdSet = new Set(applied.form_invalid_items.map(fi => fi.item_id.toUpperCase()));
      const retryNotServed = formRetryFailed || formRetrySkippedBudget;
      const baseUnanswered = retryNotServed
        ? applied.unanswered_findings.filter(uf => !formInvalidIdSet.has(uf.item_id.toUpperCase()))
        : applied.unanswered_findings;
      const findingById = new Map(findings.map(f => [f.item_id.toUpperCase(), f]));
      const leftOutAsUnanswered: OversightPendingFinding[] = retryNotServed
        ? []
        : applied.form_invalid_items
            .filter(fi => fi.kind === 'LEFT_OUT')
            .map(fi => {
              const f = findingById.get(fi.item_id.toUpperCase());
              return f ? { ...f, unanswered_reason: fi.code || fi.reason } : null;
            })
            .filter((x): x is OversightPendingFinding => x !== null);
      const chargeableUnanswered = [...baseUnanswered, ...leftOutAsUnanswered];
      const newUnansweredViols =
        chargeableUnanswered.length > 0
          ? checkJudgeCodeViolations({
              seat: j.seat,
              ledger: applied.ledger,
              unansweredOversightFindings: chargeableUnanswered,
              startNum: existingViols.length + 1,
            })
          : [];
      const finalViols = [...existingViols, ...newUnansweredViols];
      violMap[j.seat] = finalViols;

      const derived = deriveSeatOutcome(applied.ledger, buildWaveBjDeriveSeatOptions(cp, applied.ledger));
      const takenBack = (applied.ledger.statement_answers || [])
        .map(sa => ({
          point: `${sa.side} ${sa.point}`,
          missed_words: extractTakenBackQuoteFromStatementAnswer(sa, cp.rounds) || '',
        }))
        .filter(t => Boolean(t.missed_words));
      const seatP6NotChecked =
        cp.bad_testimony_dashboard?.phase2_p6_audit_records?.[j.seat]?.complete === false;
      const seatRecord = formatJudgeRecordS7(j.seat, finalViols, takenBack, { p6NotChecked: seatP6NotChecked });
      const rendered = renderSeatLedgerWithPhase2Extras(
        cp,
        j.seat,
        applied.ledger,
        derived,
        seatRecord,
        answersShown,
        j.phase2_call1_sendback_pass,
      );
      recordMap[j.seat] = seatRecord;

      addedLogs.push({
        run_token: cp.run_token,
        seat: j.seat,
        seat_role: j.role === 'panel' || j.role === 'reserve' ? 'panel' : 'alternate',
        judge_model: j.api_model,
        kind: 'sendback',
        rule: checkReturn ? 'CHANGED-CHECK-RETURN' : 'V5-OVERSIGHT-ANSWERS',
        item: findings.map(f => f.item_id).join(','),
        cure_status: applied.unanswered_findings.length > 0 ? 'PARTIAL_REPLY' : 'REPLIED',
        cure_reason:
          `V5 answers: corrected=[${applied.corrected_ids.join(',')}], kept=[${applied.kept_ids.join(',')}], ` +
          `form_invalid=${applied.form_invalid_items.length}, unanswered=${applied.unanswered_findings.length}`,
        ...cutEnforcerLogPrompt(prompt),
        ...wholeLogReply(rawReply),
        at: new Date().toISOString(),
      });

      return {
        ...j,
        raw_text: rendered,
        verdict_tag: derived.verdict_tag,
        framework_verdict: derived.verdict_tag,
        defense_standing: derived.defense_standing,
        challenge_standing: derived.challenge_standing,
        conceded_links: derived.conceded_links,
        challenger_conceded_links: derived.challenger_conceded_links,
        engine_result_word: derived.result_word,
        verdict_ledger: applied.ledger,
        derived_outcome: derived,
        conversation_messages: threadAfter,
        phase2_violations: finalViols,
        phase2_judge_record: seatRecord,
      };
    }),
  );

  const updatedDashboard: BadTestimonyDashboardState | null = cp.bad_testimony_dashboard
    ? {
        ...cp.bad_testimony_dashboard,
        phase2_judge_violations: violMap,
        phase2_judge_records: recordMap,
        phase2_oversight_pending_findings: returnsMap,
        phase2_oversight_answers: answersMap,
      }
    : null;
  const removedCount = countRemovedSeatsNeedingAlternate(updatedOutcomes);
  return withLateKeystonePress({
    ...cp,
    ...(updatedDashboard ? { bad_testimony_dashboard: updatedDashboard } : {}),
    panel_judgments: updatedOutcomes,
    call_costs: [...cp.call_costs, ...addedCosts],
    enforcer_log: [...cp.enforcer_log, ...addedLogs],
    stage_cursor: Object.keys(returnsMap).length > 0 ? 'PANEL_OVERSIGHT_ANSWERS' : removedCount > 0 ? 'ALTERNATE_PASS_1' : postAlternatesNextStage(cp),
  });
}

const STEP_DEADLINE_EXCEEDED_RE = /step_deadline_exceeded/i;

async function ensureLazyPostureAccepted(
  cp: DebateCheckpoint,
  seatCfg: ModelSeatConfig,
  transports: OrchestratorTransports,
  timeoutMs = LAZY_POSTURE_TIMEOUT_MS,
  stepDeadlineMs?: number,
): Promise<{
  exchange: PostureExchange | null;
  costs: CallCostEntry[];
  error?: string;
  deadlineExceeded?: boolean;
}> {
  const existing = cp.posture_exchanges?.[seatCfg.seat];
  if (existing && Array.isArray(existing.exchange) && existing.exchange.length > 0) {
    return { exchange: existing, costs: [] };
  }
  if (!cp.flags.lazy_accept) {
    return { exchange: null, costs: [] };
  }
  // When lazy_accept is true, only invoke on-demand accept if the seat has not been accepted yet
  if (cp.posture_accepted?.[seatCfg.seat] === true) {
    return { exchange: null, costs: [] };
  }
  try {
    const res = await acceptPostureForSeat(cp, seatCfg, transports, timeoutMs, stepDeadlineMs);
    const faultErr =
      !res.exchange.placed && res.exchange.faults?.length
        ? res.exchange.faults.join('; ').slice(0, 240)
        : undefined;
    const deadlineExceeded = Boolean(faultErr && STEP_DEADLINE_EXCEEDED_RE.test(faultErr));
    if (deadlineExceeded) {
      return { exchange: null, costs: res.costs, error: faultErr, deadlineExceeded: true };
    }
    return { exchange: res.exchange, costs: res.costs, ...(faultErr ? { error: faultErr } : {}) };
  } catch (err) {
    // Wave E (`BUG-TS6-2`): preserve provider/timeout error instead of silent catch
    const msg = err instanceof Error ? err.message : String(err);
    const deadlineExceeded = STEP_DEADLINE_EXCEEDED_RE.test(msg);
    return {
      exchange: null,
      costs: [],
      error: msg.slice(0, 240),
      ...(deadlineExceeded ? { deadlineExceeded: true } : {}),
    };
  }
}

const VALID_VERDICT_TAGS = new Set(['HELD', 'PARTIAL', 'BROKEN']);
const VALID_STANDINGS = new Set([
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
const VALID_CHALLENGE_STANDINGS = new Set([
  'SELF-SUPPORTED',
  'UNBROKEN',
  'KEYSTONE HELD',
  'KEYSTONE NOT CHALLENGED',
  'KEYSTONE BROKEN',
  'KEYSTONE NULL',
  'ONE LINK FAILED',
  'PROP-DEPENDENT',
  'COLLAPSED',
  'UNPROVEN',
]);

function repairJudgeJsonReasoning(raw: string): string {
  const s = String(raw || '')
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```\s*$/, '')
    .trim();
  const i = s.indexOf('{');
  const j = s.lastIndexOf('}');
  const body = i >= 0 && j > i ? s.slice(i, j + 1) : s;
  return body.replace(/"reasoning"\s*:\s*"([\s\S]*)"\s*\}$/, (_, inner: string) => {
    const fixed = inner.replace(/(?<!\\)\r?\n/g, '\\n');
    return `"reasoning":"${fixed}"}`;
  });
}

export const TRUNCATED_FINISH_REASON_RE = /^(?:length|max_tokens|max_output_tokens|incomplete)$/i;

export function isTruncatedFinishReason(finishReason?: string | null): boolean {
  return TRUNCATED_FINISH_REASON_RE.test(String(finishReason || '').trim());
}

/**
 * Exact Rev 49 `Panel Check` (`L8-34`) fail-closed judge parser (`P0-16`) + Wave AJ `W-AJ-1`:
 * - Fails closed BEFORE `JSON.parse` / `runParseJudgment` whenever `finish_reason` indicates
 *   provider truncation (`length` | `max_tokens` | `max_output_tokens` | `incomplete`), returning
 *   `framework_verdict = 'TRUNCATED'`, `verdict_tag = 'TRUNCATED'`, `removed = true`, `parse_failed = true`.
 * - Parses JSON envelope (with `repairReasoning` newline fix) validating closed token sets
 *   (`verdict_tag` in HELD|PARTIAL|BROKEN, standings in SELF-SUPPORTED|PROP-DEPENDENT|COLLAPSED,
 *   conceded counts as non-negative integers).
 * - Falls back to structured plain-text `runParseJudgment` ONLY when a real `verdict_tag` in
 *   `HELD|PARTIAL|BROKEN` was parsed from structured judge lines.
 * - NEVER silently defaults unparseable/garbage prose to `'HELD'` or `'SELF-SUPPORTED'`; marks
 *   fail-closed `framework_verdict = 'UNPARSEABLE'`, `verdict_tag = 'UNPARSEABLE'`, `removed = true`.
 */
export function parseJudgeSeatResponse(
  seatCfg: ModelSeatConfig,
  role: JudgeSeatOutcome['role'],
  rawText: string,
  conversationMessages: Array<{ role: string; content: string }>,
  finishReason?: string | null,
): JudgeSeatOutcome & { verdict_tag: string; parse_failed?: boolean } {
  if (isTruncatedFinishReason(finishReason)) {
    const frNorm = String(finishReason || '').trim();
    const truncReason = `finish_reason=${frNorm} (truncated judge output)`;
    return {
      seat: seatCfg.seat,
      pool_seat: seatCfg.seat,
      fam: seatCfg.fam,
      api_model: seatCfg.api_model,
      role,
      raw_text: rawText,
      verdict_tag: 'TRUNCATED',
      framework_verdict: 'TRUNCATED',
      defense_standing: 'UNKNOWN',
      challenge_standing: 'UNKNOWN',
      conceded_links: 0,
      challenger_conceded_links: 0,
      engine_result_word: null,
      finish_reason: frNorm,
      drv_items: [],
      drv_uncured: 1,
      cure_skipped_trial_only: false,
      cure_llm_called: false,
      fum_called: false,
      removed: true,
      removed_reason: `FAIL-CLOSED (Truncated): ${truncReason}`,
      parse_failed: true,
      audit_marks: [`[AUDIT v61: PANEL CHECK FAIL-CLOSED -- ${truncReason} ; END]`],
      verdict_raw_before_cure: rawText,
      conversation_messages: [...conversationMessages, { role: 'assistant', content: rawText }],
    };
  }
  if (String(rawText || '').length === 0 && String(finishReason || '').trim().toLowerCase() === 'error') {
    const timeoutReason = 'provider timeout (empty reply with finish_reason=error)';
    return {
      seat: seatCfg.seat,
      pool_seat: seatCfg.seat,
      fam: seatCfg.fam,
      api_model: seatCfg.api_model,
      role,
      raw_text: rawText,
      verdict_tag: 'PROVIDER_TIMEOUT',
      framework_verdict: 'PROVIDER_TIMEOUT',
      defense_standing: 'UNKNOWN',
      challenge_standing: 'UNKNOWN',
      conceded_links: 0,
      challenger_conceded_links: 0,
      engine_result_word: null,
      finish_reason: 'error',
      drv_items: [],
      drv_uncured: 1,
      cure_skipped_trial_only: false,
      cure_llm_called: false,
      fum_called: false,
      removed: true,
      removed_reason: `FAIL-CLOSED (Panel Check): ${timeoutReason}`,
      parse_failed: true,
      audit_marks: [`[AUDIT v61: PANEL CHECK FAIL-CLOSED -- ${timeoutReason} ; END]`],
      verdict_raw_before_cure: rawText,
      conversation_messages: [...conversationMessages, { role: 'assistant', content: rawText }],
    };
  }
  let verdictTag: string | null = null;
  let defStanding: string | null = null;
  let chalStanding: string | null = null;
  let defConceded: number | null = null;
  let chalConceded: number | null = null;
  let engineWord: string | null = null;
  let drvItems: CureRuleItemLike[] = [];
  let parseFailReason: string | null = null;

  let jsonParsed = false;
  try {
    const parsedJson = JSON.parse(repairJudgeJsonReasoning(rawText)) as Record<string, unknown>;
    if (parsedJson && typeof parsedJson === 'object' && !Array.isArray(parsedJson)) {
      jsonParsed = true;
      const vt = typeof parsedJson.verdict_tag === 'string' ? parsedJson.verdict_tag.trim().toUpperCase() : '';
      const ds = typeof parsedJson.defense_standing === 'string' ? parsedJson.defense_standing.trim().toUpperCase() : '';
      const cs = typeof parsedJson.challenge_standing === 'string' ? parsedJson.challenge_standing.trim().toUpperCase() : '';
      const missingJsonFields: string[] = [];
      if (VALID_VERDICT_TAGS.has(vt)) verdictTag = vt;
      else parseFailReason = `invalid JSON verdict_tag "${vt || '(missing)'}"`;
      if (VALID_STANDINGS.has(ds)) defStanding = ds;
      else missingJsonFields.push(`defense_standing="${ds || '(missing)'}"`);
      if (VALID_CHALLENGE_STANDINGS.has(cs)) chalStanding = cs;
      else missingJsonFields.push(`challenge_standing="${cs || '(missing)'}"`);
      if (Number.isInteger(parsedJson.conceded_links) && Number(parsedJson.conceded_links) >= 0) {
        defConceded = Number(parsedJson.conceded_links);
      } else {
        missingJsonFields.push(`conceded_links=${JSON.stringify(parsedJson.conceded_links)}`);
      }
      if (
        Number.isInteger(parsedJson.challenger_conceded_links) &&
        Number(parsedJson.challenger_conceded_links) >= 0
      ) {
        chalConceded = Number(parsedJson.challenger_conceded_links);
      } else {
        missingJsonFields.push(`challenger_conceded_links=${JSON.stringify(parsedJson.challenger_conceded_links)}`);
      }
      if (missingJsonFields.length > 0 && !parseFailReason) {
        parseFailReason = `missing/invalid required JSON schema field(s): ${missingJsonFields.join(', ')}`;
      }
      if (Array.isArray(parsedJson.drv_items)) {
        drvItems = parsedJson.drv_items as CureRuleItemLike[];
      }
    }
  } catch {
    jsonParsed = false;
  }

  if (!jsonParsed) {
    const parsed = runParseJudgment({ seat: seatCfg.seat, raw_payload: rawText });
    const s = parsed.summary;
    const vt = String(s.verdict_tag || '').trim().toUpperCase();
    const ds = String(s.defense_standing || '').trim().toUpperCase();
    const cs = String(s.challenge_standing || '').trim().toUpperCase();
    if (VALID_VERDICT_TAGS.has(vt)) {
      verdictTag = vt;
      defStanding = VALID_STANDINGS.has(ds) ? ds : 'UNKNOWN';
      chalStanding = VALID_CHALLENGE_STANDINGS.has(cs) ? cs : 'UNKNOWN';
      defConceded = Number.isInteger(s.conceded_links) ? Number(s.conceded_links) : 0;
      chalConceded = Number.isInteger(s.challenger_conceded_links) ? Number(s.challenger_conceded_links) : 0;
      engineWord = s.engine_result_word || null;
    } else {
      parseFailReason = `unparseable judge reply (no valid HELD|PARTIAL|BROKEN verdict_tag found)`;
    }
  }

  const failed = !verdictTag || !VALID_VERDICT_TAGS.has(verdictTag) || Boolean(parseFailReason);
  const finalVerdict = failed ? 'UNPARSEABLE' : verdictTag!;

  return {
    seat: seatCfg.seat,
    pool_seat: seatCfg.seat,
    fam: seatCfg.fam,
    api_model: seatCfg.api_model,
    role,
    raw_text: rawText,
    verdict_tag: finalVerdict,
    framework_verdict: finalVerdict,
    defense_standing: defStanding || 'UNKNOWN',
    challenge_standing: chalStanding || 'UNKNOWN',
    conceded_links: defConceded ?? 0,
    challenger_conceded_links: chalConceded ?? 0,
    engine_result_word: engineWord,
    finish_reason: finishReason ?? null,
    drv_items: drvItems,
    drv_uncured: failed ? 1 : 0,
    cure_skipped_trial_only: false,
    cure_llm_called: false,
    fum_called: false,
    removed: failed,
    removed_reason: failed ? `FAIL-CLOSED (Panel Check): ${parseFailReason || 'unparseable verdict'}` : null,
    parse_failed: failed,
    audit_marks: failed ? [`[AUDIT v61: PANEL CHECK FAIL-CLOSED -- ${parseFailReason || 'unparseable verdict'} ; END]`] : [],
    verdict_raw_before_cure: rawText,
    first_read_standing: {
      framework_verdict: finalVerdict,
      defense_standing: defStanding || 'UNKNOWN',
      challenge_standing: chalStanding || 'UNKNOWN',
      conceded_links: defConceded ?? 0,
      challenger_conceded_links: chalConceded ?? 0,
    },
    conversation_messages: [...conversationMessages, { role: 'assistant', content: rawText }],
  };
}

/**
 * Exact Rev 49 `ert386` (`LIB[1286]`) + `cpdSync` (`LIB[1536, 1556]`), Wave B `v0.14.0` (`BUG-TS4-4`):
 * - Derives exact live n8n `rd386` `WORD:` (`DEFENDER WINS` | `CHALLENGER WINS` | `UNDERDETERMINED`)
 *   including Clauses A (`HELD`), B (`BROKEN` + `ASK 517 S5` + `__cecU586`), C (`ASK 586 J1` `KEYSTONE STANDS`),
 *   and D (`KB-0030` tie rule).
 * - Formats `[AUDIT v61: ENGINE RESULT -- SEAT: ...; WORD: ...; ...; END]` matching live Postgres
 *   `derive_debate_outcome` AND APPENDS it directly onto `outcome.raw_text` (`verdict_raw`) idempotently.
 * - Derives `[AUDIT v50: COUNTED PREMISES DERIVED (pkgCPD) ...]` when conceded counts changed.
 * Runs identically on Panel and Alternate passes (`P1-3`) and sweeps all seated judgments in `SCORE_PANEL`.
 */
export function applyErt386AndCpdSync(
  outcome: JudgeSeatOutcome,
  preCounts?: { conceded_links?: number; challenger_conceded_links?: number } | null,
  confirmedClose?: Array<{ side?: string; link?: number | string }> | null,
): JudgeSeatOutcome {
  if (outcome.removed || !outcome.raw_text) {
    return outcome.verdict_tag === outcome.framework_verdict
      ? outcome
      : { ...outcome, verdict_tag: outcome.framework_verdict };
  }
  const marks = [...(outcome.audit_marks || [])].filter(
    m => !m.includes('AUDIT v61: ENGINE RESULT') && !m.includes('AUDIT v63: AUXILIARY NARROWING CAP'),
  );
  // Wave BG (`BUG-TS54-2`): unwrap structured-JSON judge payloads into readable prose BEFORE
  // sweeping duplicate `GROUND:` markers and BEFORE `ert386` appends `[AUDIT v61: ...; END]` so
  // Postgres `debate_judgments.verdict_raw` and `debate_results.independent_verdict_raw` store clean prose.
  const unwrappedRaw = unwrapJudgeTextForDisplay(String(outcome.raw_text || ''));
  // Wave Q (`BUG-TS14-1`): sweep untouched pass-1 / K-SU collision lines so 0 duplicate `GROUND:`
  // markers ever survive into `debate_judgments`.
  const rawSwept = sweepDuplicateGroundMarkersInText(unwrappedRaw);
  // Strip any prior `[AUDIT v63: AUXILIARY NARROWING CAP ...]` lines before recomputing for idempotency.
  const rawBase = rawSwept
    .split('\n')
    .filter(l => !l.includes('AUDIT v63: AUXILIARY NARROWING CAP'))
    .join('\n');
  // Wave AY (`Ruling 140`): deterministic 2-free-then-1-for-1 auxiliary narrowing cap (`max(0, spared - 2)`),
  // symmetric across Defender & Challenger, updating effective counts & standings before `ert386`.
  const { outcome: cappedOutcome, cap } = applyAuxiliaryNarrowingCap({
    ...outcome,
    raw_text: rawBase,
  });
  for (const t of cap.audit_tags) {
    if (!marks.includes(t)) marks.push(t);
  }
  // Wave B v2 (`WALL-14689`/`WALL-14690` `(a)`): derive standing from counts + L_eff before ert386
  // so soft E-GCA(b) stale standing (e.g. row 1354 sol) never corrupts rd386 or saved standings.
  const derivedDefStanding =
    deriveStandingForErt386(rawBase, 'DEFENDER', cappedOutcome.defense_standing, cappedOutcome.conceded_links) ||
    cappedOutcome.defense_standing;
  const derivedChalStanding =
    deriveStandingForErt386(
      rawBase,
      'CHALLENGER',
      cappedOutcome.challenge_standing,
      cappedOutcome.challenger_conceded_links,
    ) || cappedOutcome.challenge_standing;
  const ert = ert386(
    rawBase,
    outcome.seat,
    {
      verdict_tag: outcome.framework_verdict,
      defense_standing: derivedDefStanding,
      challenge_standing: derivedChalStanding,
      conceded_links: cappedOutcome.conceded_links,
      challenger_conceded_links: cappedOutcome.challenger_conceded_links,
    },
    confirmedClose || null,
    { skipIfIdentical: true },
  );
  marks.push(ert.tag);
  if (ert.v62Tag && !marks.includes(ert.v62Tag)) {
    marks.push(ert.v62Tag);
  }
  const finalRaw =
    cap.audit_tags.length > 0
      ? `${ert.updatedRaw.trimEnd()}\n${cap.audit_tags.join('\n')}`
      : ert.updatedRaw;
  if (preCounts) {
    for (const [side, preN, curN] of [
      ['DEFENDER', preCounts.conceded_links, cappedOutcome.conceded_links],
      ['CHALLENGER', preCounts.challenger_conceded_links, cappedOutcome.challenger_conceded_links],
    ] as const) {
      if (preN != null && Number.isInteger(curN) && preN !== curN) {
        const cpdTag = `[AUDIT v50: COUNTED PREMISES DERIVED (pkgCPD) -- SEAT: ${outcome.seat}; SIDE: ${side}; COUNT: ${preN} to ${curN}; record-only, it removes no seat ; END]`;
        if (!marks.some(m => m.includes(`SIDE: ${side}; COUNT: ${preN} to ${curN}`))) {
          marks.push(cpdTag);
        }
      }
    }
  }
  return {
    ...cappedOutcome,
    verdict_tag: outcome.framework_verdict,
    conceded_links: cappedOutcome.conceded_links,
    challenger_conceded_links: cappedOutcome.challenger_conceded_links,
    conceded_split: `${cappedOutcome.conceded_links}v${cappedOutcome.challenger_conceded_links}`,
    defense_standing: derivedDefStanding,
    challenge_standing: derivedChalStanding,
    raw_text: finalRaw,
    engine_result_word: ert.word || outcome.engine_result_word || null,
    audit_marks: marks,
  };
}

function buildNarrowingCapAuditLogs(
  runToken: string,
  outcomes: JudgeSeatOutcome[],
  seatRole: 'panel' | 'alternate',
  existingLogs: EnforcerLogEntry[],
): EnforcerLogEntry[] {
  const seen = new Set<string>();
  for (const lg of existingLogs || []) {
    if (lg.rule === 'E-NARROW' && lg.seat && lg.item) {
      seen.add(`${lg.seat}|${String(lg.item).toUpperCase()}`);
    }
  }
  const out: EnforcerLogEntry[] = [];
  const nowIso = new Date().toISOString();
  for (const j of outcomes || []) {
    if (!j || j.removed || !j.raw_text) continue;
    const cap = extractAuxiliaryNarrowingCapForSeat(j.raw_text, j);
    for (const sideRes of [cap.defender, cap.challenger]) {
      if (sideRes.excess <= 0 && sideRes.spared_narrowed_premises.length === 0) continue;
      const key = `${j.seat}|${sideRes.side}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({
        run_token: runToken,
        seat: j.seat,
        seat_role: seatRole,
        judge_model: j.api_model,
        kind: 'enforcer_check',
        rule: 'E-NARROW',
        item: sideRes.side,
        flagged_line: sideRes.audit_tag || `${sideRes.side} SPARED_NARROWED=[${sideRes.spared_narrowed_premises.join(',')}]`,
        cure_status: 'RECORD-ONLY',
        cure_reason:
          sideRes.excess > 0
            ? `Ruling 140 Auxiliary Narrowing Cap applied: base_c=${sideRes.base_c}, spared_narrowed=[${sideRes.spared_narrowed_premises.join(',')}], free=2, excess=+${sideRes.excess}, eff_c=${sideRes.effective_c} (${sideRes.old_standing || 'UNKNOWN'} -> ${sideRes.new_standing || 'UNKNOWN'})`
            : `Ruling 140 Auxiliary Narrowing Cap within free allowance (${sideRes.spared_narrowed_premises.length}/2): base_c=${sideRes.base_c}, spared_narrowed=[${sideRes.spared_narrowed_premises.join(',')}], excess=+0`,
        at: nowIso,
      });
    }
  }
  return out;
}

function collectConfirmedCloseForErt(cp: DebateCheckpoint): Array<{ side?: string; link?: number | string }> {
  return [
    ...((cp.close_enforcer?.confirmed || []) as Array<{ side?: string; link?: number | string }>),
    ...((cp.judge_contradiction_confirmed || []) as Array<{ side?: string; link?: number | string }>),
  ];
}

const ENFORCER_COST_STAGE_RE =
  /(?:ENFORCER|REREAD|CLOSE_ENFORCER|JUDGE_CONTRADICTION|ASSUME_CHECK|KS3_ENFORCER|_GROUND\b|OVERSIGHT)/i;

/**
 * Wave S (`BUG-TS16-6` / Claude `WALL-15279 B4`): persists every executed primary, Copy 2,
 * or failover Enforcer seat into `checkpoint.enforcer_seats_used` cleanly and idempotently.
 */
export function mergeEnforcerSeatsUsed(
  existing: string[] | undefined,
  costs?: CallCostEntry[],
  extraSeats?: Array<string | null | undefined>,
): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  const add = (s: string | null | undefined) => {
    const t = String(s || '').trim();
    if (t && !seen.has(t)) {
      seen.add(t);
      out.push(t);
    }
  };
  for (const s of existing || []) add(s);
  for (const s of extraSeats || []) add(s);
  for (const c of costs || []) {
    if (c && c.seat && !c.failed_try && ENFORCER_COST_STAGE_RE.test(String(c.stage || ''))) {
      add(String(c.seat));
    }
  }
  return out;
}

/**
 * ASK 608: collects the primary Enforcer plus ANY seat that dynamically executed as a
 * backup/failover Enforcer during this run (`enforcer_seats_used` + enforcer-stage `call_costs`),
 * so no enforcer seat can ever be seated as a panel/alternate judge in the same run.
 */
export function collectEnforcerSeatsUsed(cp: DebateCheckpoint): Set<string> {
  const used = new Set<string>();
  if (cp.seats?.enforcer?.seat) used.add(cp.seats.enforcer.seat);
  if (cp.seats?.enforcer2?.seat) used.add(cp.seats.enforcer2.seat);
  for (const s of cp.enforcer_seats_used || []) {
    if (s) used.add(s);
  }
  for (const c of cp.call_costs || []) {
    if (c && c.seat && !c.failed_try && ENFORCER_COST_STAGE_RE.test(String(c.stage || ''))) {
      used.add(String(c.seat));
    }
  }
  return used;
}

/**
 * Wave A (`#2003` item 2): builds the ordered list of available alternate judge candidates.
 * Prepends unused `cp.seats.reserve` (e.g., `ergo`) BEFORE `cp.seats.alternates` whenever
 * `PANEL_RESERVE_SUB` did not consume it, while strictly enforcing:
 * - Already-used seats (`panel_judgments`, `alt1..3_judgments`, `defender`, `challenger`) excluded;
 * - `ASK 608` exclusions: primary Enforcer + any dynamically promoted backup Enforcer excluded;
 * - Debater models and families excluded (matching `stages_intake.ts` rules);
 * - Posture-refused seats (`postureAccepted[seat] === false`) excluded.
 */
/**
 * Wave AG (`#3237` / `#3239` Item 5): Single Targeted Mechanical-Feedback Retry helpers.
 * Strictly mechanical validator error ONLY (ZERO substantive argument/verdict steering),
 * max 1 retry per seat per stage, ONLY for failed item IDs (preserving all passing items),
 * appended to the same warm `thread` + `cacheKey`, skipped if step elapsed `>= 480_000ms`.
 */
export const FORMAT_RETRY_MAX_ELAPSED_MS = 480_000;

export function isMechanicalValidatorRejection(reason: string, rule?: string): boolean {
  const r = String(reason || '');
  const rl = String(rule || '').toUpperCase();
  if (!r.trim()) return false;
  if (/\b(?:no\s+answer|silent|omitted|not\s+answered|pkgBNS|BNS)\b|\bKEEP\s+rejected\b|\brouted\s+to\s+Gate\b/i.test(r)) return false;
  if (rl === 'E-HOLD-UNA' || rl === 'E-OOR' || rl === 'E-LAY') return true;
  return /\b(?:E-4L|E-LAY|pkgEB7|pkgUNA|vp1Oor2024|E-OOR|lacks\s+complete\s+FORCED|FORCED\s+line\s+failed\s+K-F\s+test|did\s+not\s+clear\s+the\s+self-contradiction|LAYERS|four-layer|L4\s+field\s+length\s+MAX\s+is\s+(?:130|240)\s+char|exceeds\s+(?:100|130|240|\d+)-character\s+maximum|(?:100|130|240|\d+)-character\s+maximum|exceeds\s+6-verse\s+maximum|6-verse\s+maximum)\b|\[L3\]\s+MAX\s+6\s+verses/i.test(
    r,
  );
}

/**
 * Wave AZ (`BUG-R48-3` / `DEF-WAZ-1`): downgrade matching `K-RECHK` `(routed to Gate)` rows in
 * any log array (`preGate.logs`, fresh `postGate.logs`, or fresh `finalNoGate.logs`) when their
 * `E-RECHK` Gate candidate was vetoed/dropped at `PANEL_GATE_GROUND`.
 */
export function applyVetoedRechkLogDowngrade(
  logs: EnforcerLogEntry[],
  vetoedRechkKeys: ReadonlyArray<string>,
): number {
  if (!vetoedRechkKeys.length || !logs.length) return 0;
  let updated = 0;
  for (const rawKey of vetoedRechkKeys) {
    const keyParts = String(rawKey || '').split('|');
    const rechkRule = keyParts[1] || '';
    const rechkId = keyParts.slice(2).join('|').trim();
    for (const lr of logs) {
      if (lr.kind !== 'send_back' || lr.rule !== 'K-RECHK') continue;
      const curReason = String(lr.cure_reason || '');
      if (curReason.startsWith('GATE CANDIDATE HELD/VETOED (E-ERGO-OVERSIGHT):')) continue;
      const matchesRow = rechkId
        ? String(lr.item || '').trim() === rechkId &&
          (!rechkRule || curReason.includes(`K-RECHK (${rechkRule}`))
        : Boolean(rechkRule && curReason.includes(`K-RECHK (${rechkRule}`));
      if (matchesRow) {
        lr.cure_reason = `GATE CANDIDATE HELD/VETOED (E-ERGO-OVERSIGHT): ${curReason.replace(/\s*\(routed to Gate\)/gi, '')}`;
        updated++;
      }
    }
  }
  return updated;
}

/**
 * Wave AY (`BUG-R47-2`): shared JSON/fenced-JSON `.reasoning` unwrapper used by BOTH
 * `overlayItemReplyLines` and `overlayGradeLockedFormatRetry` so JSON-wrapped Send-Back/Gate
 * replies (raw `{ "reasoning": ... }` or markdown-fenced ```json ... ```) are always unwrapped
 * before extracting `SENDBACK:` / `GATE:` blocks.
 */
export function unwrapReplyReasoning(raw: string): string {
  const s = String(raw || '').trim();
  if (!s) return '';
  let candidate = s;
  const fenceM = candidate.match(/^```(?:json)?\s*\r?\n([\s\S]*?)\r?\n```\s*$/i);
  if (fenceM && fenceM[1]) {
    candidate = fenceM[1].trim();
  }
  if (candidate.startsWith('{')) {
    try {
      const obj = JSON.parse(candidate) as { reasoning?: unknown };
      if (typeof obj?.reasoning === 'string' && obj.reasoning.trim()) return obj.reasoning;
    } catch {
      // plain text fallback
    }
  }
  return s;
}

function extractPrefixedReplyBlocks(
  text: string,
  prefix: 'SENDBACK' | 'GATE',
): { lines: string[]; blocks: Map<string, string>; spanByStart: Map<number, { id: string; endIdx: number }> } {
  const idPrefix = prefix === 'SENDBACK' ? 'S' : 'G';
  const lineRe = new RegExp(
    `^\\s*(?:[*_\`\\-\\u2022>]*\\s*|\\d+[.)]\\s+)?(?:${prefix}\\s*:?\\s*)?(?:ITEM\\s*)?#?\\s*(${idPrefix}\\d+)(?:\\s*\\([^)\\n]{1,40}\\))?\\s*(?::|\\||--|\\u2014|\\u2013)`,
    'i',
  );
  const emptyChangeHdrRe = /(?:CHANGED?(?:\s+TO)?|DIFFERENT\s+POINT)\s*:?\s*(?:\|{1,2}\s*)?$/i;
  const lines = String(text || '').split(/\r?\n/);
  const blocks = new Map<string, string>();
  const spanByStart = new Map<number, { id: string; endIdx: number }>();
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(lineRe);
    if (!m) continue;
    const id = m[1].toUpperCase();
    const trimmed = lines[i].trim();
    let block = trimmed;
    let endIdx = i;
    if (emptyChangeHdrRe.test(trimmed)) {
      let nextIdx = i + 1;
      if (nextIdx < lines.length && !lines[nextIdx].trim()) nextIdx++;
      if (nextIdx < lines.length && lines[nextIdx].trim() && !lineRe.test(lines[nextIdx])) {
        block = `${trimmed}\n${lines[nextIdx].trim()}`;
        endIdx = nextIdx;
      }
    }
    blocks.set(id, block);
    spanByStart.set(i, { id, endIdx });
    i = endIdx;
  }
  return { lines, blocks, spanByStart };
}

export function overlayItemReplyLines(
  originalReply: string,
  retryReply: string,
  prefix: 'SENDBACK' | 'GATE',
  allowedIds: ReadonlySet<string>,
): string {
  const retryParsed = extractPrefixedReplyBlocks(unwrapReplyReasoning(retryReply), prefix);
  const updates = new Map<string, string>();
  for (const [id, block] of retryParsed.blocks.entries()) {
    if (!allowedIds.has(id)) continue;
    updates.set(id, block);
  }
  if (updates.size === 0) return originalReply;

  const origParsed = extractPrefixedReplyBlocks(unwrapReplyReasoning(originalReply), prefix);
  const replaced = new Set<string>();
  const merged: string[] = [];
  for (let i = 0; i < origParsed.lines.length; i++) {
    const sp = origParsed.spanByStart.get(i);
    if (sp) {
      const rep = updates.get(sp.id);
      if (rep) {
        replaced.add(sp.id);
        merged.push(rep);
        i = sp.endIdx;
        continue;
      }
    }
    merged.push(origParsed.lines[i]);
  }
  for (const [id, rep] of updates.entries()) {
    if (!replaced.has(id)) merged.push(rep);
  }
  return merged.join('\n');
}

/**
 * Wave AL (`W-AL-4` / `B7` / `R6`): extracts the judge's locked decision (`KEEP` | `CHANGE`)
 * and substantive grade token from a single `SENDBACK:` or `GATE:` reply line (or multi-line
 * `CHANGE TO:\n<line>` block) so format-cap retries NEVER silently flip a judge's substantive grade.
 */
export function extractGradeLockSignature(replyLine: string): {
  decision: 'KEEP' | 'CHANGE' | 'DIFFERENT_POINT' | null;
  grade: string | null;
} {
  const s = String(replyLine || '').replace(/[*_`]+/g, '').trim();
  const decM = s.match(/(?:\|\||\||:|--|\u2014|\u2013)\s*(KEEP|CHANGE(?:\s+TO)?|DIFFERENT\s+POINT)\b/i);
  const decision = decM
    ? /^KEEP$/i.test(decM[1])
      ? 'KEEP'
      : /^DIFFERENT\s+POINT$/i.test(decM[1])
        ? 'DIFFERENT_POINT'
        : 'CHANGE'
    : null;
  if (decision === 'KEEP') {
    return { decision: 'KEEP', grade: 'KEEP' };
  }
  if (decision === 'DIFFERENT_POINT') {
    return { decision: 'DIFFERENT_POINT', grade: 'DIFFERENT_POINT' };
  }
  const parts = s.split(/\|\|/);
  const changeBody = (
    parts.length >= 2
      ? /^\s*CHANGE(?:\s+TO)?\s*:?\s*$/i.test(parts[1]) && parts.length >= 3
        ? parts[2]
        : parts[1]
      : s
  ).trim();
  const gradePatterns: Array<[RegExp, string]> = [
    [/\bDEFENDER\s+LINK\s+BROKEN\b/i, 'DEFENDER LINK BROKEN'],
    [/\bCHALLENGER\s+LINK\s+BROKEN\b/i, 'CHALLENGER LINK BROKEN'],
    [/\bDEFENDER\s+WINS\b/i, 'DEFENDER WINS'],
    [/\bCHALLENGER\s+WINS\b/i, 'CHALLENGER WINS'],
    [/\bKEYSTONE\s+NOT\s+CHALLENGED\b/i, 'KEYSTONE NOT CHALLENGED'],
    [/\bKEYSTONE\s+BROKEN\b/i, 'KEYSTONE BROKEN'],
    [/\bKEYSTONE\s+NULL\b/i, 'KEYSTONE NULL'],
    [/\bKEYSTONE\s+HELD\b/i, 'KEYSTONE HELD'],
    [/\bONE\s+LINK\s+FAILED\b/i, 'ONE LINK FAILED'],
    [/\bUNBROKEN\b/i, 'UNBROKEN'],
    [/\bUNDERDETERMINED\b/i, 'UNDERDETERMINED'],
    [/\bWITHDRAWN\b/i, 'WITHDRAWN'],
    [/\bSTANDS\b/i, 'STANDS'],
    [/\bMEETS\b/i, 'MEETS'],
    [/\bMISSES\b/i, 'MISSES'],
    [/\bFAILS\b/i, 'FAILS'],
    [/(?<!\b(?:not|KEYSTONE)\s+)\bBROKEN\b/i, 'BROKEN'],
    [/(?<!\bKEYSTONE\s+)\bHELD\b/i, 'HELD'],
    [/\bPARTIAL\b/i, 'PARTIAL'],
  ];
  for (const [rx, label] of gradePatterns) {
    if (rx.test(changeBody)) return { decision, grade: label };
  }
  return { decision, grade: null };
}

/**
 * Wave AL (`W-AL-4` / `B7` / `R6`) + Wave AM (`DEF-AM-4`): overlays format-trim retry lines
 * (including multi-line `CHANGE TO:\n<line>` blocks) onto `originalReply` while enforcing
 * grade-lock on every cap-only retry item -- rejecting any retry line that flips `KEEP`/`CHANGE`
 * or flips the judge's grade (`MEETS`/`MISSES`/`BROKEN`/`STANDS`/`UNDERDETERMINED`).
 */
export function overlayGradeLockedFormatRetry(
  originalReply: string,
  retryReply: string,
  prefix: 'SENDBACK' | 'GATE',
  allowedIds: ReadonlySet<string>,
  gradeLockedIds: ReadonlySet<string>,
): { merged: string; rejectedGradeFlips: Array<{ id: string; orig: string; got: string }> } {
  const unwrappedOrig = unwrapReplyReasoning(originalReply);
  const unwrappedRetry = unwrapReplyReasoning(retryReply);
  const origById = extractPrefixedReplyBlocks(unwrappedOrig, prefix).blocks;
  const retryById = extractPrefixedReplyBlocks(unwrappedRetry, prefix).blocks;

  const rejectedGradeFlips: Array<{ id: string; orig: string; got: string }> = [];
  const acceptedIds = new Set<string>();
  for (const [id, retryBlock] of retryById.entries()) {
    if (!allowedIds.has(id)) continue;
    if (gradeLockedIds.has(id)) {
      const origBlock = origById.get(id) || '';
      const origSig = extractGradeLockSignature(origBlock);
      const retrySig = extractGradeLockSignature(retryBlock);
      const decFlipped = origSig.decision !== null && retrySig.decision !== origSig.decision;
      const gradeFlipped = origSig.grade !== null && retrySig.grade !== origSig.grade;
      if (decFlipped || gradeFlipped) {
        rejectedGradeFlips.push({
          id,
          orig: `${origSig.decision || '?'}/${origSig.grade || '?'}`,
          got: `${retrySig.decision || '?'}/${retrySig.grade || '?'}`,
        });
        continue;
      }
    }
    acceptedIds.add(id);
  }

  const merged =
    acceptedIds.size > 0
      ? overlayItemReplyLines(originalReply, retryReply, prefix, acceptedIds)
      : originalReply;
  return { merged, rejectedGradeFlips };
}

export function isMechanicalCapOnlyRejection(reason: string): boolean {
  const r = String(reason || '');
  if (!r.trim()) return false;
  return /\b(?:L4\s+field\s+length\s+MAX\s+is\s+(?:130|240)\s+char|exceeds\s+(?:100|130|240|\d+)-character\s+maximum|(?:100|130|240|\d+)-character\s+maximum|exceeds\s+6-verse\s+maximum|6-verse\s+maximum)\b|\[L3\]\s+MAX\s+6\s+verses/i.test(
    r,
  );
}

export function buildMechanicalFormatRetryPrompt(
  prefix: 'SENDBACK' | 'GATE',
  failedItems: Array<{ id: string; reason: string; keepCapOnly?: boolean }>,
): string {
  const lines = failedItems.map(f =>
    f.keepCapOnly
      ? `- ${f.id} (KEEP format cap trim ONLY): ${f.reason}`
      : `- ${f.id}: ${f.reason}`,
  );
  const hasKeepCapOnly = failedItems.some(f => f.keepCapOnly === true);
  const hasUndOpen = failedItems.some(f => /\b(?:pkgUNA|UNDERDETERMINED|OPEN:)\b/i.test(f.reason));
  const keepCapClause = hasKeepCapOnly
    ? ` For any item marked (KEEP format cap trim ONLY), KEEP your exact substantive grade (${prefix}: <id> || KEEP || ...) unchanged and trim ONLY the mechanical cap (${L3_MAX_VERSES_RULE} ${JUDGE_L4_MAX_CHARS_RULE}) -- do not change a grade over a length or verse-count cap.`
    : '';
  const undOpenClause = hasUndOpen
    ? undecidedPressesFinalEnabled()
      ? ' For any UNDERDETERMINED item, include [L1] and -- OPEN: <the step of the link that the rows conflict with, or the part of the press left unmet> with at least 6 quoted words in a row of it.'
      : ' For any UNDERDETERMINED item, include [L1] and -- OPEN: <what the record leaves open> with at least 6 quoted words from each side.'
    : '';
  return (
    `MECHANICAL FORMAT RETRY (${prefix}): Fix these violations. Do not change a grade over a length or verse-count cap. ` +
    `Keep your own substantive verdict and position unchanged; fix ONLY the validator error reported verbatim below and resend ONLY those ${prefix}: <id> line(s) in exact ${prefix}: <id> || KEEP | CHANGE TO: <line> || <reason> format (all other passing items are already preserved).${keepCapClause}${undOpenClause}\n` +
    `Suspend all outside training knowledge; cite ONLY 1611 KJV verses and exact words placed in the debate record.\n\n` +
    lines.join('\n')
  );
}

export function buildAvailableAlternateCandidates(
  cp: DebateCheckpoint,
  postureAccepted: Record<string, boolean>,
): ModelSeatConfig[] {
  if (!cp.seats) return [];
  const alt3List = cp.alt3_judgments || [];
  // Wave AG (`#3223` Item 6): include `cp.enforcer_state.alt_tried` seats (e.g. failed/timed-out
  // `PANEL_RESERVE_SUB` candidates) so they are NEVER retried in Alternate Pass 1..3.
  const altTriedSeats = (cp.enforcer_state?.alt_tried || [])
    .map(x => String((x as { seat?: string })?.seat || '').trim())
    .filter(Boolean);
  const usedSeats = new Set<string>([
    ...cp.panel_judgments.map(j => j.seat),
    ...cp.alt1_judgments.map(j => j.seat),
    ...cp.alt2_judgments.map(j => j.seat),
    ...alt3List.map(j => j.seat),
    ...altTriedSeats,
    cp.seats.defender.seat,
    cp.seats.challenger.seat,
    ...collectEnforcerSeatsUsed(cp),
  ]);
  const debaterModels = new Set<string>(
    [cp.seats.defender.api_model, cp.seats.challenger.api_model].filter(Boolean),
  );
  const modelFamOf = (m: ModelSeatConfig) => {
    const f = String(m.family || m.fam || '').toLowerCase();
    return f === 'openrouter' ? '' : f;
  };
  const defFam = modelFamOf(cp.seats.defender);
  const chalFam = modelFamOf(cp.seats.challenger);
  const bothAnthropic = defFam === 'anthropic' && chalFam === 'anthropic';
  const debaterFams = new Set<string>([defFam, chalFam].filter(Boolean));

  const raw: ModelSeatConfig[] = [
    ...(cp.seats.reserve ? [cp.seats.reserve] : []),
    ...cp.seats.alternates,
  ];
  const seen = new Set<string>();
  const out: ModelSeatConfig[] = [];
  for (const m of raw) {
    if (!m || !m.seat || seen.has(m.seat)) continue;
    seen.add(m.seat);
    if (usedSeats.has(m.seat)) continue;
    if (postureAccepted[m.seat] === false) continue;
    if (m.active === false || m.can_judge === false) continue;
    if (m.api_model && debaterModels.has(m.api_model)) continue;
    const mFam = modelFamOf(m);
    if (!bothAnthropic && mFam && debaterFams.has(mFam)) continue;
    out.push(m);
  }
  return out;
}

function canStartEarlyAlternate(cp: DebateCheckpoint): boolean {
  const flags = cp.flags as unknown as Record<string, unknown>;
  const enabled = flags.early_alternate === true || flags.enable_early_alternate === true;
  return (
    enabled &&
    Boolean(cp.seats && Array.isArray(cp.seats.alternates) && cp.seats.alternates.length > 0) &&
    !cp.early_alternate &&
    !cp.flags.regrade_dry
  );
}

function resolveEffectivePanelPrompts(cp: DebateCheckpoint): DebateCheckpoint['panel_prompts'] {
  if (Array.isArray(cp.panel_prompts) && cp.panel_prompts.length > 0) {
    return cp.panel_prompts;
  }
  const single = (cp as unknown as { panel_prompt?: { sys?: string; usr?: string } | null }).panel_prompt;
  if (single && cp.seats?.judges?.length) {
    return cp.seats.judges.map(j => ({
      seat: j.seat,
      fam: j.fam,
      api_model: j.api_model,
      messages: [
        { role: 'system', content: String(single.sys || '') },
        { role: 'user', content: String(single.usr || '') },
      ],
    }));
  }
  return [];
}

async function callJudgeWithEmptyRetry(
  transports: OrchestratorTransports,
  stage: string,
  seatCfg: ModelSeatConfig,
  cacheKey: string,
  messages: Array<{ role: string; content: string }>,
  opts: {
    timeoutMs?: number;
    emptyRetryElapsedCapMs?: number;
    runToken?: string;
    stepStartMs?: number;
    stepDeadlineMs?: number;
  } = {},
): Promise<{
  res: LlmCallResponse;
  retried: boolean;
  elapsedMs: number;
  costs: CallCostEntry[];
}> {
  const maxTok = seatMaxTokens(seatCfg);
  const timeoutMs = opts.timeoutMs ?? PANEL_CALL_TIMEOUT_MS;
  const elapsedCapMs = opts.emptyRetryElapsedCapMs ?? EMPTY_RETRY_ELAPSED_CAP_MS;
  const t0 = Date.now();
  const budgetStartMs = opts.stepStartMs ?? t0;
  const stepDeadlineMs = opts.stepDeadlineMs;
  let attempt1: LlmCallResponse;
  try {
    attempt1 = await transports.llm.call({
      stage,
      seat: seatCfg.seat,
      fam: seatCfg.fam,
      model: seatCfg.api_model,
      max_tokens: maxTok,
      timeout_ms: timeoutMs,
      ...(stepDeadlineMs !== undefined ? { stepDeadlineMs } : {}),
      cache_key: cacheKey,
      conv_id: cacheKey,
      messages,
    });
  } catch (attempt1Err) {
    // Wave AN (`BUG-R34-5`): log timed-out / provider-errored judge attempts into `call_costs`
    // so `s30` accounting records every attempted judge call with elapsed_ms and error metadata.
    const errMsg = attempt1Err instanceof Error ? attempt1Err.message : String(attempt1Err);
    throw attachPartialCosts(attempt1Err, [
      toFailedCallCostEntry(stage, seatCfg.seat, seatCfg.api_model, Date.now() - t0, errMsg),
    ]);
  }
  // P0-19: ALWAYS preserve Attempt 1 billed tokens even if Attempt 2 runs!
  const costs: CallCostEntry[] = [toCallCostEntry(stage, seatCfg.seat, seatCfg.api_model, attempt1)];

  let res = attempt1;
  let retried = false;
  const stepElapsed = Math.max(0, Date.now() - budgetStartMs);

  // Wire handlers/panel_empty_retry.ts (`planPanelEmptyRetries` + `collectPanelEmptyRetries`)
  const synthEnvelope: Record<string, unknown> =
    attempt1.raw && typeof attempt1.raw === 'object'
      ? attempt1.raw
      : {
          choices: [
            {
              message: { content: attempt1.text },
              finish_reason: attempt1.finish_reason || 'stop',
            },
          ],
        };
  const retryPlan = planPanelEmptyRetries({
    run_token: opts.runToken || cacheKey.split(':')[0] || 'local',
    panel_build_judges: [{ seat: seatCfg.seat, fam: seatCfg.fam, api_model: seatCfg.api_model, body: { model: seatCfg.api_model, messages } }],
    panel_judges_prep: [{ ppj_slot: 1, ppj_provider: seatCfg.fam, seat: seatCfg.seat, api_model: seatCfg.api_model }],
    panel_judges_collect: [{ ppj_slot: 1, ppj_provider: seatCfg.fam, response: synthEnvelope }],
  });

  const hasEmptyRetryDeadlineRoom =
    stepDeadlineMs === undefined || stepDeadlineMs - Date.now() > 15_000;
  if (
    retryPlan.retry_needed &&
    !String(attempt1.text || '').trim() &&
    stepElapsed < elapsedCapMs &&
    hasEmptyRetryDeadlineRoom
  ) {
    retried = true;
    const emptyRetryTimeoutMs = Math.min(timeoutMs, Math.max(60_000, 740_000 - stepElapsed));
    const retryT0 = Date.now();
    let attempt2: LlmCallResponse;
    try {
      attempt2 = await transports.llm.call({
        stage: `${stage}_EMPTY_RETRY`,
        seat: seatCfg.seat,
        fam: seatCfg.fam,
        model: seatCfg.api_model,
        max_tokens: maxTok,
        timeout_ms: emptyRetryTimeoutMs,
        ...(stepDeadlineMs !== undefined ? { stepDeadlineMs } : {}),
        cache_key: cacheKey,
        conv_id: cacheKey,
        messages,
      });
    } catch (retryErr) {
      const retryErrMsg = retryErr instanceof Error ? retryErr.message : String(retryErr);
      costs.push(
        toFailedCallCostEntry(`${stage}_EMPTY_RETRY`, seatCfg.seat, seatCfg.api_model, Date.now() - retryT0, retryErrMsg),
      );
      throw attachPartialCosts(retryErr, costs);
    }
    costs.push(toCallCostEntry(`${stage}_EMPTY_RETRY`, seatCfg.seat, seatCfg.api_model, attempt2));
    const retryEnvelope: Record<string, unknown> =
      attempt2.raw && typeof attempt2.raw === 'object'
        ? attempt2.raw
        : {
            choices: [
              {
                message: { content: attempt2.text },
                finish_reason: attempt2.finish_reason || 'stop',
              },
            ],
          };
    collectPanelEmptyRetries({
      panel_judges_collect: [{ ppj_slot: 1, ppj_provider: seatCfg.fam, response: synthEnvelope }],
      retry_prep: retryPlan.retries,
      retry_responses: [retryEnvelope],
    });
    res = attempt2;
  }
  return { res, retried, elapsedMs: Date.now() - t0, costs };
}

function buildCureLogRows(
  runToken: string,
  outcome: JudgeSeatOutcome,
  seatRole: 'panel' | 'alternate',
  curePromptSent: string | null,
  cureReplyText: string | null,
): EnforcerLogEntry[] {
  const nowIso = new Date().toISOString();
  return (outcome.drv_items || []).map((it, idx) => {
    const isHeld = String(it.status || '').toUpperCase() === 'HELD';
    const isTrialSkipped = !isHeld && (Boolean(it.trial_skipped) || it.live === false);
    const isSoftQuestion = isSoftCureQuestion(it);
    const status = isHeld
      ? 'HELD'
      : isTrialSkipped
        ? 'RECORD-ONLY'
        : it.status === 'CURED'
          ? 'CURED'
          : isSoftQuestion
            ? 'RECORD-ONLY'
            : 'UNCURED';
    return {
      run_token: runToken,
      seat: outcome.seat,
      seat_role: seatRole,
      judge_model: outcome.api_model,
      kind: 'cure',
      rule: String(it.rule || 'K-B'),
      item: String(it.link || it.pair || (it.premise != null ? `Premise ${it.premise}` : `ITEM_${idx + 1}`)),
      flagged_line: it.line ? String(it.line) : null,
      prompt_sent: idx === 0 ? curePromptSent : null,
      full_reply: idx === 0 ? cureReplyText : null,
      response_line: it.response_line ? String(it.response_line) : null,
      cure_status: status,
      cure_reason:
        isSoftQuestion && it.status !== 'CURED'
          ? `${String(it.why || '1-time ruling question')} (Wave B SOFT 1-time question: recorded, non-evicting)`
          : String(it.why || (status === 'CURED' ? 'CURED' : status === 'RECORD-ONLY' ? 'TRIAL rule (skipped under Trim A)' : 'UNCURED')),
      at: nowIso,
    };
  });
}

/**
 * Wave AC v3.2 (`WALL-15516 C1`): route code-found Cure and FUM `drv_items` through the exact same
 * cached Enforcer four-layer grounding (`groundSendBackCandidatesWithEnforcer`) as all other
 * code-made send-backs. ONLY items with `four_layer_ok === true` are sent to the judge; declined,
 * errored, or ungrounded items are marked `live: false, silent: false, status: 'HELD'` record-only
 * so they are never sent and never cause false `drv_uncured` counts or evictions.
 */
/**
 * Wave AK (`W-AK-1a`, `BUG-R32-1a`): deterministic length lint `K-L4LEN` (`>130c` `[L4]`)
 * bypasses substantive `sol62`/`ergo` grounding and goes directly to the judge cure prompt
 * (which trims ONLY `[L4]` to `<= 130c` while `runCureEvaluate` dynamically validates the cured
 * line via `checkEnforcerFourLayerSubstance` under `F3`).
 */
export function isDeterministicLengthCureRule(rule: unknown): boolean {
  const r = String(rule || '').trim().toUpperCase();
  return r === 'K-L4LEN' || r === 'K-AC-MISS';
}

/**
 * Wave AK (`W-AK-4`, `BUG-R32-4`) + Wave AK v2 (`WALL-15667 R3`):
 * Exempts ONLY pure mechanical arithmetic/tally rules (`K-G6`, `K-G7`, `K-G8`, `K-CNT`, `E-TALLY`,
 * and `E-RECHK` explicitly carrying pure arithmetic/tally sub-rules or integer/sum count mismatches)
 * from substantive `E-ERGO-OVERSIGHT` veto. Substantive `E-RECHK` concession-eligibility overrides
 * (e.g., whether a narrowed or unexhibited premise counts as a concession, even when `c=` appears in
 * the note) MUST STILL flow through `E-ERGO-OVERSIGHT`.
 */
export function isDeterministicTallyRule(rule: unknown, detectorNote?: unknown): boolean {
  const r = String(rule || '').trim().toUpperCase();
  // Wave AO (`BUG-R35-3`, closing `BUG-R34-6` residual on Run 35 `qwen4max 88213..88215`):
  // include direct `K-TALLY` alongside `K-G6`/`K-G7`/`K-G8`/`K-CNT`/`E-TALLY`.
  // Wave AS (`BUG-R39-3` + Rev 3 `WALL-15820 N2`): ONLY pure mechanical `vp1Oor2024` string/round-tag
  // checks on `E-OOR` (wrong round tag `[CR3]`/`[DR3]` or non-verbatim quote) bypass doctrinal Oversight.
  // Never exempt substantive `E-APPLY` or concession-eligibility overrides that merely mention
  // "Link Examination" in prose.
  if (r === 'K-G6' || r === 'K-G7' || r === 'K-G8' || r === 'K-CNT' || r === 'K-TALLY' || r === 'K-AC-MISS' || r === 'E-TALLY') return true;
  if (r === 'E-OOR') {
    const note = String(detectorNote || '');
    if (
      /\b(?:load[\s-]*bearing|narrow(?:ed|ing)|concession\s+eligibility|substantive)\b/i.test(note)
    ) {
      return false;
    }
    if (
      /\b(?:vp1Oor2024\b|quoted\s+sentence\s+not\s+found\s+verbatim\b|names\s+\[(?:CR3|DR3)\]|Link\s+Examination\s*\(\s*\[(?:CR3|DR3)\]\s*\))/i.test(
        note,
      )
    ) {
      return true;
    }
  }
  if (r === 'E-RECHK') {
    const note = String(detectorNote || '');
    if (
      /\b(?:what\s+counts\s+as\s+a?\s*concession|concession\s+eligibility|narrow(?:ed|ing)|load[\s-]*bearing|unexhibited\s+under|K-N\b|K-C\b|K-S\b|K-SU\b|K-F\b|K-CON\b|K-SC\b)/i.test(
        note,
      )
    ) {
      return false;
    }
    // Wave AN (`BUG-R34-6`): remove broken trailing `\b` after `\)` so `K-RECHK (K-G7)` matches
    // cleanly before whitespace/punctuation and bypasses `E-ERGO-OVERSIGHT`.
    if (
      /\bK-RECHK\s*\(\s*(?:K-G6|K-G7|K-G8|K-CNT|K-TALLY|E-TALLY)\s*\)|\b(?:RULE\s+(?:K-G6|K-G7|K-G8|K-CNT|K-TALLY|E-TALLY)|(?:stated|integer)\s+count\s+vs\.?\s+itemized|sum\s+arithmetic|tally\s+mismatch|count\s+mismatch|standing\s+vs\.?\s+count\s+tally)\b/i.test(
        note,
      )
    ) {
      return true;
    }
  }
  return false;
}

/**
 * Wave BI (`v0.72.0`, `BUG-TS57-3` / Part B3): strictly checks whether an Oversight item is an
 * `E-LAY` missing-layer format check (never matching `E-DSS` Dual Self-Supported Alarms that
 * also carry `RIGHT: RE-EVALUATE`).
 */
export function isElayOversightItem(item: { rule?: unknown; right?: unknown }): boolean {
  return String(item.rule || '').trim().toUpperCase() === 'E-LAY';
}

/**
 * Wave BI (`v0.72.0`, `BUG-TS57-3` + `DEF-WBI-1`): detects a direct mechanical Late-Gate `E-GATE B7`
 * self-contradiction (e.g. TS57 `Terra 1537` where an `ANSWER CHECK` line was rewritten to
 * `MEETS` / `"premise N is spared"` or a zero-miss tally `M/M MEETS` while `CONCEDED LINKS` /
 * `Premise N` still counts that premise `UNEXHIBITED`). Inspects `paired_lines` and `detector_note`
 * separately from `flagged_line` so ordinary `"Premises 1, 2, 3, 5, 6 are spared"` text on
 * `flagged_line` alone NEVER falsely triggers an override.
 */
export function isMechanicalEGateB7Contradiction(cand: {
  rule?: unknown;
  flagged_line?: unknown;
  paired_lines?: unknown;
  detector_note?: unknown;
}): boolean {
  const r = String(cand.rule || '').trim().toUpperCase();
  if (r !== 'E-GATE B7') return false;
  const flaggedText = String(cand.flagged_line || '');
  const pairedArr = Array.isArray(cand.paired_lines) ? cand.paired_lines.map(x => String(x || '')) : [];
  const pairedText = pairedArr.join('\n');
  const noteText = String(cand.detector_note || '');

  const zeroMissTallyRe = /\b([1-9]\d*)\s*\/\s*\1\s+MEETS\b|\b0\s+MISSES\s*,\s*0\s+FAILS\b/i;
  const hasAnswerCheckMeets = (s: string): boolean =>
    /\bANSWER\s+CHECK\b[^\n]*\bMEETS\b/i.test(s) || zeroMissTallyRe.test(s);
  const hasUnexhibitedOrCounted = (s: string): boolean =>
    /\bUNEXHIBITED\b/i.test(s) ||
    /\bCONCEDED\s+LINKS\s*:\s*[1-9]\d*/i.test(s) ||
    /\bc\s*=\s*[1-9]\d*/i.test(s);

  // Extract any explicitly counted/unexhibited premise number(s) on `flaggedText` (or `pairedText`)
  const extractUnxPremises = (s: string): number[] => {
    const out: number[] = [];
    for (const m of s.matchAll(/\bPremise\s+(\d+)\b(?:\s*\([^)]*\))?\s*(?::|--|\u2014|\u2013|\bis\b)?\s*UNEXHIBITED\b/gi)) {
      out.push(Number(m[1]));
    }
    return out;
  };
  const samePremiseSparedIn = (source: string, premNums: number[]): boolean =>
    premNums.some(n => new RegExp(`\\bpremise\\s+${n}\\s+(?:is\\s+|was\\s+)?spared\\b`, 'i').test(source));

  // Case 1: `flagged_line` holds counted/UNEXHIBITED premise(s), and `paired_lines` holds the
  // contradicting `ANSWER CHECK ... MEETS`, dynamic `M/M MEETS` / `0 MISSES, 0 FAILS` tally, or
  // explicit same-premise-spared clause.
  if (hasUnexhibitedOrCounted(flaggedText) && pairedText.trim()) {
    const flaggedUnx = extractUnxPremises(flaggedText);
    if (hasAnswerCheckMeets(pairedText) || samePremiseSparedIn(pairedText, flaggedUnx)) {
      return true;
    }
  }
  // Case 2: symmetric orientation (`flagged_line` holds `ANSWER CHECK ... MEETS` / zero-miss tally
  // and `paired_lines` holds `UNEXHIBITED` / `CONCEDED LINKS: >=1`).
  if (hasAnswerCheckMeets(flaggedText) && hasUnexhibitedOrCounted(pairedText)) {
    return true;
  }
  // Case 3: `detector_note` itself explicitly names BOTH sides of the mechanical contradiction
  // (an `ANSWER CHECK ... MEETS` / zero-miss tally / same-premise-spared finding contradicting
  // `UNEXHIBITED` / `CONCEDED LINKS`).
  if (noteText.trim()) {
    const allUnx = extractUnxPremises(`${flaggedText}\n${pairedText}\n${noteText}`);
    const noteHasMeets = hasAnswerCheckMeets(noteText) || samePremiseSparedIn(noteText, allUnx);
    const noteHasUnx = hasUnexhibitedOrCounted(noteText) || hasUnexhibitedOrCounted(flaggedText);
    const noteHasContrast = /\b(?:contradict|disagrees?|mismatch|while|yet|vs\.?)\b/i.test(noteText);
    if (noteHasMeets && noteHasUnx && noteHasContrast) {
      return true;
    }
  }
  return false;
}

async function groundCureItemsForSeat(
  cp: DebateCheckpoint,
  outcome: JudgeSeatOutcome,
  isTarget: (it: JudgeSeatOutcome['drv_items'][number], idx: number) => boolean,
  transports: OrchestratorTransports,
  seatRole: 'panel' | 'alternate',
  stageLabel: string,
  preGrounded?: {
    groundedById: Map<string, { four_layer_ok: boolean; right: string; why: string }>;
    vetoedById: Map<string, string>;
  },
): Promise<{
  outcomeWithGrounded: JudgeSeatOutcome;
  groundedItems: Array<JudgeSeatOutcome['drv_items'][number] & { four_layer_ok: true }>;
  heldCount: number;
  logs: EnforcerLogEntry[];
  costs: CallCostEntry[];
}> {
  const targetIdxSet = new Set<number>();
  const candidates: SendBackGroundCandidate[] = [];
  const candIdByIdx = new Map<number, string>();
  let seq = 0;
  for (let idx = 0; idx < outcome.drv_items.length; idx++) {
    const it = outcome.drv_items[idx];
    if (!isTarget(it, idx)) continue;
    targetIdxSet.add(idx);
    if ((it as { four_layer_ok?: boolean }).four_layer_ok === true) continue;
    if (isDeterministicLengthCureRule(it.rule)) continue;
    seq++;
    const cid = `CURE|${outcome.seat}|${seq}|${String(it.rule || 'K-B')}`;
    candIdByIdx.set(idx, cid);
    candidates.push({
      id: cid,
      seat: outcome.seat,
      rule: String(it.rule || 'K-B'),
      flagged_line: String(it.line || it.link || ''),
      detector_note: String(it.why || `${it.rule || 'K-B'} ${it.link || ''}`),
    });
  }

  let groundLogs: EnforcerLogEntry[] = [];
  let groundCosts: CallCostEntry[] = [];
  let groundedById = new Map<string, { four_layer_ok: boolean; right: string; why: string }>();
  let vetoedById = new Map<string, string>();
  if (candidates.length > 0) {
    if (preGrounded) {
      groundedById = preGrounded.groundedById;
      vetoedById = preGrounded.vetoedById;
    } else {
      const grd = await groundSendBackCandidatesWithEnforcer(
        cp,
        candidates,
        transports,
        seatRole,
        `${stageLabel}_GROUND`,
      );
      groundLogs = grd.logs;
      groundCosts = grd.costs;
      groundedById = grd.groundedById;
      vetoedById = grd.vetoedById;
    }
  }

  const groundedItems: Array<JudgeSeatOutcome['drv_items'][number] & { four_layer_ok: true }> = [];
  let heldCount = 0;
  const updatedDrvItems = outcome.drv_items.map((it, idx) => {
    if (!targetIdxSet.has(idx)) return it;
    if (isDeterministicLengthCureRule(it.rule)) {
      // Wave AK (`W-AK-1a`): deterministic `K-L4LEN` length lint reaches the judge cure prompt directly;
      // `runCureEvaluate` still dynamically validates the cured reply via `checkEnforcerFourLayerSubstance` (`F3`).
      groundedItems.push({ ...it, four_layer_ok: true as const });
      return it;
    }
    if ((it as { four_layer_ok?: boolean }).four_layer_ok === true) {
      const enfWhy = (it as { enforcer_why?: string }).enforcer_why;
      const curWhy = String(it.why || '').trim();
      const keptWhy = enfWhy && !curWhy.includes(enfWhy) ? (curWhy ? `${curWhy} | ${enfWhy}` : enfWhy) : curWhy;
      const kept = { ...it, why: keptWhy, four_layer_ok: true as const };
      groundedItems.push(kept);
      return kept;
    }
    const cid = candIdByIdx.get(idx);
    const vetoReason = cid ? vetoedById.get(cid) : undefined;
    if (vetoReason) {
      heldCount++;
      const baseWhy = String(it.why || '').trim();
      return {
        ...it,
        live: false,
        silent: false,
        status: 'HELD' as unknown as JudgeSeatOutcome['drv_items'][number]['status'],
        four_layer_ok: false,
        why: `ENFORCER VETOED (E-ERGO-OVERSIGHT): ${vetoReason}${baseWhy ? ` | ${baseWhy}` : ''}`,
      };
    }
    const hit = cid ? groundedById.get(cid) : undefined;
    if (hit && hit.four_layer_ok === true) {
      const baseWhy = String(it.why || '').trim();
      const enfTag = `ENFORCER (${hit.right ? `right: ${hit.right}` : 'four-layer proof'}): ${hit.why}`;
      const enriched = {
        ...it,
        why: baseWhy ? `${baseWhy} | ${enfTag}` : enfTag,
        enforcer_why: enfTag,
        four_layer_ok: true as const,
      };
      groundedItems.push(enriched);
      return enriched;
    }
    heldCount++;
    const baseWhy = String(it.why || '').trim();
    return {
      ...it,
      live: false,
      silent: false,
      status: 'HELD' as unknown as JudgeSeatOutcome['drv_items'][number]['status'],
      four_layer_ok: false,
      why: `ENFORCER HELD (E-4L cure/fum candidate not grounded): ${baseWhy}`,
    };
  });

  return {
    outcomeWithGrounded: {
      ...outcome,
      drv_items: updatedDrvItems,
    },
    groundedItems,
    heldCount,
    logs: groundLogs,
    costs: groundCosts,
  };
}

async function cureSingleSeat(
  cp: DebateCheckpoint,
  outcome: JudgeSeatOutcome,
  transports: OrchestratorTransports,
  stageLabel: string,
  seatRole: 'panel' | 'alternate' = 'panel',
  preGrounded?: {
    groundedById: Map<string, { four_layer_ok: boolean; right: string; why: string }>;
    vetoedById: Map<string, string>;
  },
): Promise<{
  outcome: JudgeSeatOutcome;
  costs: CallCostEntry[];
  logs: EnforcerLogEntry[];
}> {
  const sentenceUnits = buildSentenceUnitsFromVerseSheets(cp.rounds, cp.verse_sheets);
  const baseCureKjv = buildAuditOptsForCheckpoint(cp).kjvMap;
  const baseCureKjvMap = baseCureKjv instanceof Map ? baseCureKjv : new Map<string, string>();
  const filtered = filterCurePromptItems(outcome.drv_items, cp.flags.cure_trial_resend);
  if (filtered.skipLlm) {
    const evaluated = runCureEvaluate(outcome, null, cp.flags, cp.rounds, { sentenceUnits, kjvMap: baseCureKjvMap });
    return {
      outcome: evaluated.outcome,
      costs: [],
      logs: buildCureLogRows(cp.run_token, evaluated.outcome, seatRole, null, null),
    };
  }

  // Wave AC v3.2 (`WALL-15516 C1`): ground Cure `drv_items` via Enforcer before sending to judge
  const liveCopySet = new Set(filtered.liveItems);
  const cureGround = await groundCureItemsForSeat(
    cp,
    outcome,
    (_it, idx) => liveCopySet.has(filtered.allItems[idx]),
    transports,
    seatRole,
    stageLabel,
    preGrounded,
  );
  const costs: CallCostEntry[] = [...cureGround.costs];
  const extraGroundLogs: EnforcerLogEntry[] = [...cureGround.logs];
  if (cureGround.groundedItems.length === 0) {
    const evaluated = runCureEvaluate(cureGround.outcomeWithGrounded, null, cp.flags, cp.rounds, {
      sentenceUnits,
      kjvMap: baseCureKjvMap,
    });
    return {
      outcome: evaluated.outcome,
      costs,
      logs: [...extraGroundLogs, ...buildCureLogRows(cp.run_token, evaluated.outcome, seatRole, null, null)],
    };
  }

  const postureLines = cp.posture_exchanges?.[outcome.seat]?.lines || null;
  const cureUserPrompt = buildPanelCureUserPrompt(
    cureGround.groundedItems.map(toCurePromptItemSpec),
    postureLines,
  );
  const baseThread =
    outcome.conversation_messages && outcome.conversation_messages.length > 0
      ? outcome.conversation_messages
      : [
          {
            role: 'system',
            content:
              JUDGE_ENFORCER_OPERATOR_MANTRA +
              '\n\n' +
              'Address each flagged live debate-rule defect below. EXPLICIT TRAINING-KNOWLEDGE BAN: Suspend all outside training knowledge, pre-trained theological defaults, creeds, and commentaries; decide strictly from the 1611 KJV verses and layer proofs placed in the debate record.',
          },
          { role: 'assistant', content: outcome.raw_text },
        ];
  const cureMessages = [...baseThread, { role: 'user', content: cureUserPrompt }];
  const cacheKey = buildCureCacheKey(cp.run_token, outcome.pool_seat || outcome.seat, null, 'judge');
  const maxTok = seatMaxTokens(findSeatConfig(cp, outcome.seat));

  const cureT0 = Date.now();
  let res: LlmCallResponse;
  try {
    res = await transports.llm.call({
      stage: stageLabel,
      seat: outcome.seat,
      fam: outcome.fam,
      model: outcome.api_model,
      max_tokens: maxTok,
      timeout_ms: PANEL_CURE_TIMEOUT_MS,
      cache_key: cacheKey,
      conv_id: cacheKey,
      messages: cureMessages,
    });
  } catch (err) {
    // Wave AN v2 (`AN-5` / `BUG-R34-5`): log primary Cure 1 provider/timeout failures into
    // `call_costs` and preserve all partial grounding/sibling costs cleanly.
    const beforeLen = costs.length;
    collectPartialCosts(err, costs);
    const errStr = err instanceof Error ? err.message : String(err);
    if (costs.length === beforeLen) {
      costs.push(toFailedCallCostEntry(stageLabel, outcome.seat, outcome.api_model, Date.now() - cureT0, errStr));
    }
    logSlotProgress(stageLabel, outcome.seat, 'provider_error', Date.now() - cureT0, false, errStr.slice(0, 180));
    const failedOutcome = buildAltProviderErrorOutcome(
      { seat: outcome.seat, fam: outcome.fam, api_model: outcome.api_model },
      outcome.role,
      'PANEL_CURE_PROVIDER_ERROR',
      errStr,
      outcome.conversation_messages || [],
      outcome,
    );
    return {
      outcome: failedOutcome,
      costs,
      logs: [...extraGroundLogs, ...buildCureLogRows(cp.run_token, failedOutcome, seatRole, cureUserPrompt, null)],
    };
  }
  logSlotProgress(stageLabel, outcome.seat, 'cure', Date.now() - cureT0, true);
  costs.push(toCallCostEntry(stageLabel, outcome.seat, outcome.api_model, res));

  const cureKjvMap = await populateMissingEnforcerKjvMap(baseCureKjvMap, res.text, transports);
  let evaluated = runCureEvaluate(cureGround.outcomeWithGrounded, res.text, cp.flags, cp.rounds, {
    sentenceUnits,
    kjvMap: cureKjvMap,
  });
  let thread = [...cureMessages, { role: 'assistant', content: res.text }];
  let lastReply = res.text;

  // Focused FUM follow-up if HARD live items remain uncured after Cure 1
  // (Wave B WALL-14653 W1(a): exclude soft 1-time cure questions such as K-G6 from FUM re-ask;
  //  Wave AC v3.2 WALL-15516 C1: enforce four_layer_ok === true via groundCureItemsForSeat!)
  if (evaluated.fum_needed) {
    const uncuredLive = evaluated.outcome.drv_items.filter(
      it => it.live !== false && it.status === 'UNCURED' && !isSoftCureQuestion(it),
    );
    if (uncuredLive.length > 0) {
      const fumGround = await groundCureItemsForSeat(
        cp,
        evaluated.outcome,
        it => it.live !== false && it.status === 'UNCURED' && !isSoftCureQuestion(it),
        transports,
        seatRole,
        `${stageLabel}_FUM`,
      );
      for (const c of fumGround.costs) costs.push(c);
      for (const l of fumGround.logs) extraGroundLogs.push(l);
      if (fumGround.groundedItems.length === 0) {
        evaluated = runCureEvaluate(fumGround.outcomeWithGrounded, null, cp.flags, cp.rounds, {
          sentenceUnits,
          kjvMap: cureKjvMap,
        });
      } else {
        const e4lFeedbackLines = fumGround.groundedItems
          .filter(it => (it as { e4l_rejected?: boolean }).e4l_rejected === true && it.why)
          .map(it => `- ${String(it.rule || 'K-B')} (${String(it.link || 'item')}): ${String(it.why)}`);
        const mechBlock =
          e4lFeedbackLines.length > 0
            ? `VALIDATOR ERRORS IN PREVIOUS CURE REPLY: Fix these violations. Do not change a grade over a length or verse-count cap.\n${e4lFeedbackLines.join('\n')}\n\n`
            : '';
        const fumPrompt =
          'FOLLOW-UP (FUM): The items below remained uncured in your cure reply. Provide a direct CURED answer on every item.\n' +
          'Reply in plain text (NOT JSON), one line per item, beginning with the exact rule label and link (for example: K-L4LEN ([L4] line #1): ... or K-B (D1 vs C2): ...). Retraction form <RULE> (<link>): RETRACTED is permitted ONLY on retractable collision/sentence rules (K-B, K-F, K-SU, K-ML, K-RUD, K-GLS); for K-G1, K-G4, K-G7 (other than OOR COUNTED), and K-C, retraction MUST also name the round and its quoted words or verse. Retraction is NOT permitted on K-S3 (write COUNTED, TOUCHES NO LINK: <reason> with four layers, or quoted NOT HELD), K-SC (write replacement KEYSTONE: D<n> -- WITHDRAWN [only when D<n> itself is explicitly conceded/withdrawn] or -- BROKEN [only when a collision grades D<n> DEFENDER LINK BROKEN on [L1]-[L4] or when D<n> itself is left without footing (UNFOOTED_L4 / UNEXHIBITED)], or fix stale RULING card wording to match COLLISION POINTS), K-G7 (<SIDE> OOR COUNTED) (write CORRECTED COUNT: <SIDE> <n> or TOUCHES NO LINK: <reason>), K-L4LEN (L4 field length MAX is 240 char.), K-LYR/E-LAY (RESULT/KEYSTONE/ADVERSE-*), or K-G6/K-G8/K-W/K-V/K-RUL.\n\n' +
          mechBlock +
          buildPanelCureUserPrompt(
            fumGround.groundedItems.map(toCurePromptItemSpec),
            postureLines,
          );
        const fumMessages = [...thread, { role: 'user', content: fumPrompt }];
        const fumT0 = Date.now();
        let fumRes: LlmCallResponse;
        try {
          fumRes = await transports.llm.call({
            stage: `${stageLabel}_FUM`,
            seat: outcome.seat,
            fam: outcome.fam,
            model: outcome.api_model,
            max_tokens: maxTok,
            timeout_ms: PANEL_CURE_TIMEOUT_MS,
            cache_key: cacheKey,
            conv_id: cacheKey,
            messages: fumMessages,
          });
        } catch (err) {
          // Wave AN v2 (`AN-5` / `BUG-R34-5`): log primary FUM provider/timeout failures into
          // `call_costs` and preserve Cure 1 + grounding partial costs cleanly.
          const beforeLen = costs.length;
          collectPartialCosts(err, costs);
          const errStr = err instanceof Error ? err.message : String(err);
          if (costs.length === beforeLen) {
            costs.push(
              toFailedCallCostEntry(`${stageLabel}_FUM`, outcome.seat, outcome.api_model, Date.now() - fumT0, errStr),
            );
          }
          logSlotProgress(
            `${stageLabel}_FUM`,
            outcome.seat,
            'provider_error',
            Date.now() - fumT0,
            false,
            errStr.slice(0, 180),
          );
          const failedOutcome = buildAltProviderErrorOutcome(
            { seat: outcome.seat, fam: outcome.fam, api_model: outcome.api_model },
            outcome.role,
            'PANEL_FUM_PROVIDER_ERROR',
            errStr,
            thread,
            evaluated.outcome,
          );
          return {
            outcome: failedOutcome,
            costs,
            logs: [...extraGroundLogs, ...buildCureLogRows(cp.run_token, failedOutcome, seatRole, cureUserPrompt, lastReply)],
          };
        }
        logSlotProgress(stageLabel, outcome.seat, 'fum', Date.now() - fumT0, true);
        costs.push(toCallCostEntry(`${stageLabel}_FUM`, outcome.seat, outcome.api_model, fumRes));
        const fumKjvMap = await populateMissingEnforcerKjvMap(cureKjvMap, fumRes.text, transports);
        const fumEval = runCureEvaluate(fumGround.outcomeWithGrounded, fumRes.text, cp.flags, cp.rounds, {
          sentenceUnits,
          kjvMap: fumKjvMap,
        });
        thread = [...fumMessages, { role: 'assistant', content: fumRes.text }];
        lastReply = fumRes.text;
        evaluated = {
          ...fumEval,
          outcome: {
            ...fumEval.outcome,
            fum_called: true,
          },
        };
      }
    }
  }

  return {
    outcome: {
      ...evaluated.outcome,
      conversation_messages: thread,
    },
    costs,
    logs: [...extraGroundLogs, ...buildCureLogRows(cp.run_token, evaluated.outcome, seatRole, cureUserPrompt, lastReply)],
  };
}

/**
 * Stage 11 (`PANEL_BUILD`): builds strictly neutral Rev 50 judge prompts for all 3 panel seats
 * (unwrapping PostureExchange cleanly and preserving __agrTail).
 */
export function stagePanelBuild(cp: DebateCheckpoint): DebateCheckpoint {
  if (!cp.seats) throw new Error('PANEL_BUILD: seats not resolved');
  const checklist = checklistWithNullKeystones(cp.canonical_checklist || extractCanonicalChecklist(cp.rounds), nullKeystones(cp));
  const unlinkedLogs: EnforcerLogEntry[] = [];
  const unlinkedNotes: string[] = [];
  if (Array.isArray(checklist.skipped_unlinked) && checklist.skipped_unlinked.length > 0) {
    const nowIso = new Date().toISOString();
    for (const note of checklist.skipped_unlinked) {
      unlinkedLogs.push({
        run_token: cp.run_token,
        seat: 'engine',
        seat_role: 'panel',
        judge_model: 'deterministic',
        kind: 'enforcer_check',
        rule: 'CHECKLIST_UNNAMED_TARGET',
        item: note.slice(0, 120),
        cure_status: 'RECORD-ONLY',
        cure_reason: note,
        at: nowIso,
      });
      unlinkedNotes.push(note);
    }
  }
  if (Array.isArray(checklist.fallback_target_notes) && checklist.fallback_target_notes.length > 0) {
    const nowIso = new Date().toISOString();
    for (const note of checklist.fallback_target_notes) {
      unlinkedLogs.push({
        run_token: cp.run_token,
        seat: 'engine',
        seat_role: 'panel',
        judge_model: 'deterministic',
        kind: 'enforcer_check',
        rule: 'CHECKLIST_FALLBACK_TARGET',
        item: note.slice(0, 120),
        cure_status: 'RECORD-ONLY',
        cure_reason: note,
        at: nowIso,
      });
      unlinkedNotes.push(note);
    }
  }
  const updatedEnfState =
    unlinkedNotes.length > 0
      ? {
          ...(cp.enforcer_state || {
            cec_log: [],
            jcc_log: [],
            acx_log: [],
            press_checks: [],
            m524_vq: [],
            sb_items: [],
            alt_tried: [],
            drv_removed: [],
            review_notes: [],
          }),
          review_notes: [...(cp.enforcer_state?.review_notes || []), ...unlinkedNotes],
        }
      : cp.enforcer_state;
  const cpWithChecklist: DebateCheckpoint = {
    ...cp,
    canonical_checklist: checklist,
    ...(unlinkedLogs.length > 0 ? { enforcer_log: [...cp.enforcer_log, ...unlinkedLogs] } : {}),
    ...(updatedEnfState !== cp.enforcer_state ? { enforcer_state: updatedEnfState } : {}),
  };
  const panelPrompts = cp.seats.judges.map(j => ({
    seat: j.seat,
    fam: j.fam,
    api_model: j.api_model,
    messages: buildSeatJudgeMessages(cpWithChecklist, j.seat),
  }));
  const promptsSent = panelPrompts.map(p => ({
    seat: p.seat,
    stage: 'PANEL_BUILD',
    text: p.messages.map(m => `[${m.role.toUpperCase()}]\n${m.content}`).join('\n\n'),
  }));
  const firstMsgs = panelPrompts[0]?.messages || [];
  const sysMsg = firstMsgs.find(m => m.role === 'system')?.content || '';
  const usrMsg = [...firstMsgs].reverse().find(m => m.role === 'user')?.content || '';
  const basePanelBuild = {
    ...cpWithChecklist,
    panel_prompts: panelPrompts,
    ...(firstMsgs.length > 0 ? { panel_prompt: { sys: sysMsg, usr: usrMsg } } : {}),
    panel_meta: {
      ...(cp.panel_meta || {
        prompts_sent: [],
        panel_effective: [],
        panel_expected: [],
        pass_count: 0,
        alt_needed: false,
        panel_failed: null,
        derived_outcome: null,
      }),
      prompts_sent: promptsSent,
      panel_expected: cp.seats.judges.map(j => j.seat),
    },
  };
  if (cp.flags.enable_qr) {
    return { ...basePanelBuild, stage_cursor: 'QR_ROUND' } as DebateCheckpoint;
  }
  return { ...basePanelBuild, stage_cursor: 'PANEL_JUDGING' } as DebateCheckpoint;
}

/**
 * Stage 12 (`QR_ROUND`): full Question Round implementation ported from Main Rev 49
 * (`QR Ask Build` -> `QR Check` -> `QR Retry Ask` -> `QR Final` -> `QR Answer D/C` ->
 * `QR Follow` -> `QR Merge` -> `odv1_record_question_round`). Strictly fail-open:
 * any error logs and skips QR without halting the debate.
 */
export async function stageQrRound(
  cp: DebateCheckpoint,
  transports?: OrchestratorTransports,
): Promise<DebateCheckpoint> {
  const effectivePrompts = resolveEffectivePanelPrompts(cp);
  if (!cp.flags.enable_qr || !transports || !cp.seats || effectivePrompts.length === 0) {
    return {
      ...cp,
      qr_result: { ran: false, summary: 'QR skipped' },
      stage_cursor: 'PANEL_JUDGING',
    };
  }
  const newCosts = [...cp.call_costs];
  try {
    const askReqs = buildQrAskRequests(
      effectivePrompts.map(p => ({
        seat: p.seat,
        messages: p.messages as Array<{ role: 'system' | 'user' | 'assistant'; content: string }>,
      })),
    );
    const askReplies = await Promise.all(
      askReqs.map(async (req, idx) => {
        const p = effectivePrompts[idx];
        const seatCfg = findSeatConfig(cp, p.seat);
        try {
          const r = await transports.llm.call({
            stage: 'QR_ASK',
            seat: p.seat,
            fam: p.fam,
            model: p.api_model,
            max_tokens: Math.min(seatMaxTokens(seatCfg), 4096),
            timeout_ms: PANEL_CALL_TIMEOUT_MS,
            cache_key: `${cp.run_token}:judge:${p.seat}`,
            conv_id: `${cp.run_token}:judge:${p.seat}`,
            messages: req.messages,
          });
          newCosts.push(toCallCostEntry('QR_ASK', p.seat, p.api_model, r));
          return r.text;
        } catch {
          return null;
        }
      }),
    );

    const checked = checkQrAskReplies(askReqs, askReplies, cp.rounds);
    const retryReplies = await Promise.all(
      checked.map(async (c, idx) => {
        if (!c.retry_messages) return null;
        const p = effectivePrompts[idx];
        const seatCfg = findSeatConfig(cp, p.seat);
        try {
          const r = await transports.llm.call({
            stage: 'QR_RETRY_ASK',
            seat: p.seat,
            fam: p.fam,
            model: p.api_model,
            max_tokens: Math.min(seatMaxTokens(seatCfg), 4096),
            timeout_ms: PANEL_CALL_TIMEOUT_MS,
            cache_key: `${cp.run_token}:judge:${p.seat}`,
            conv_id: `${cp.run_token}:judge:${p.seat}`,
            messages: c.retry_messages,
          });
          newCosts.push(toCallCostEntry('QR_RETRY_ASK', p.seat, p.api_model, r));
          return r.text;
        } catch {
          return null;
        }
      }),
    );

    const finals = buildQrFinalQuestions(checked, retryReplies, cp.rounds);
    if (finals.items.length === 0) {
      const merged = mergeQuestionRound({
        run_token: cp.run_token,
        firstPassQa: [],
        record: finals.record,
        skipReason: finals.qr_skip || 'no valid questions',
      });
      const skipRecordPayload = buildQrRecordPayload({
        run_token: cp.run_token,
        regrade: cp.flags.regrade,
        dry: cp.flags.regrade_dry,
        qr_follow: false,
        merged,
      });
      if (transports.db.recordQuestionRound && !cp.flags.regrade_dry) {
        try {
          await transports.db.recordQuestionRound(skipRecordPayload as unknown as Record<string, unknown>);
        } catch (dbErr) {
          logSlotProgress('QR_ROUND', 'db', 'record_warn', 0, false, String(dbErr).slice(0, 120));
        }
      }
      return {
        ...cp,
        call_costs: newCosts,
        qr_result: {
          ran: false,
          summary: merged.qr_skip || 'QR skipped (0 questions)',
          record_payload: skipRecordPayload as unknown as Record<string, unknown>,
        },
        stage_cursor: 'PANEL_JUDGING',
      };
    }

    // P0-S3-5: pass full `q.messages` built by `buildQrFinalQuestions` (`YOUR ROUNDS IN THIS DEBATE`
    // + quoted passage(s) + question), matching live Main Rev 49 `QR Final`!
    const answerList = await Promise.all(
      finals.items.map(async q => {
        const debSeat = q.side === 'defender' ? cp.seats!.defender : cp.seats!.challenger;
        try {
          const r = await transports.llm.call({
            stage: q.side === 'defender' ? 'QR_ANSWER_D' : 'QR_ANSWER_C',
            seat: debSeat.seat,
            fam: debSeat.fam,
            model: debSeat.api_model,
            max_tokens: Math.min(seatMaxTokens(debSeat), 4096),
            timeout_ms: PANEL_CALL_TIMEOUT_MS,
            messages: q.messages,
          });
          newCosts.push(
            toCallCostEntry(
              q.side === 'defender' ? 'QR_ANSWER_D' : 'QR_ANSWER_C',
              debSeat.seat,
              debSeat.api_model,
              r,
            ),
          );
          return { text: r.text, finish: r.finish_reason || null, route: debSeat.fam, error: null };
        } catch (err) {
          return {
            text: null,
            finish: null,
            route: debSeat.fam,
            error: err instanceof Error ? err.message : String(err),
          };
        }
      }),
    );

    const firstPassQa = buildQrQaItems(finals.items, answerList, cp.rounds, 0);

    // P0-S3-5: Optional follow-up pass (`QR Follow`) strictly gated on `cp.flags.qr_follow === true`
    // (matching live Main Rev 49 `Init Seats` + `QR Follow Build`), using `effectivePrompts`, full `q.messages`, and `f.quote`.
    const qrFollowEnabled = (cp.flags as unknown as Record<string, unknown>).qr_follow === true;
    let followUpQa: ReturnType<typeof buildQrQaItems> = [];
    let followRecord: ReturnType<typeof buildQrFollowUpFinalQuestions>['record'] = [];
    if (qrFollowEnabled) {
      const followAsks = buildQrFollowUpRequests(
        effectivePrompts.map(p => ({
          seat: p.seat,
          messages: p.messages as Array<{ role: 'system' | 'user' | 'assistant'; content: string }>,
        })),
        firstPassQa,
      );
      const followReplies = await Promise.all(
        followAsks.map(async (req, idx) => {
          const p = effectivePrompts[idx];
          const seatCfg = findSeatConfig(cp, p.seat);
          try {
            const r = await transports.llm.call({
              stage: 'QR_FOLLOW_ASK',
              seat: p.seat,
              fam: p.fam,
              model: p.api_model,
              max_tokens: Math.min(seatMaxTokens(seatCfg), 2048),
              timeout_ms: PANEL_CALL_TIMEOUT_MS,
              cache_key: `${cp.run_token}:judge:${p.seat}`,
              conv_id: `${cp.run_token}:judge:${p.seat}`,
              messages: req.messages,
            });
            newCosts.push(toCallCostEntry('QR_FOLLOW_ASK', p.seat, p.api_model, r));
            return r.text;
          } catch {
            return null;
          }
        }),
      );
      const followFinals = buildQrFollowUpFinalQuestions(followAsks, followReplies, firstPassQa, cp.rounds);
      followRecord = followFinals.record;
      if (followFinals.items.length > 0) {
        const followAnswers = await Promise.all(
          followFinals.items.map(async q => {
            const debSeat = q.side === 'defender' ? cp.seats!.defender : cp.seats!.challenger;
            try {
              const r = await transports.llm.call({
                stage: q.side === 'defender' ? 'QR_FOLLOW_D' : 'QR_FOLLOW_C',
                seat: debSeat.seat,
                fam: debSeat.fam,
                model: debSeat.api_model,
                max_tokens: Math.min(seatMaxTokens(debSeat), 4096),
                timeout_ms: PANEL_CALL_TIMEOUT_MS,
                messages: q.messages,
              });
              newCosts.push(
                toCallCostEntry(
                  q.side === 'defender' ? 'QR_FOLLOW_D' : 'QR_FOLLOW_C',
                  debSeat.seat,
                  debSeat.api_model,
                  r,
                ),
              );
              return { text: r.text, finish: r.finish_reason || null, route: debSeat.fam, error: null };
            } catch (err) {
              return {
                text: null,
                finish: null,
                route: debSeat.fam,
                error: err instanceof Error ? err.message : String(err),
              };
            }
          }),
        );
        followUpQa = buildQrQaItems(
          followFinals.items.map(f => ({
            judge: f.judge,
            side: f.side,
            form: 'FOLLOW-UP',
            round: f.round || '',
            quote: f.quote || '',
            earlier_round: null,
            earlier_quote: null,
            question: f.question,
            of: f.of,
          })),
          followAnswers,
          cp.rounds,
          firstPassQa.length,
        );
      }
    }

    const merged = mergeQuestionRound({
      run_token: cp.run_token,
      firstPassQa,
      followUpQa,
      record: [...finals.record, ...followRecord],
    });
    const recordPayload = buildQrRecordPayload({
      run_token: cp.run_token,
      regrade: cp.flags.regrade,
      dry: cp.flags.regrade_dry,
      qr_follow: qrFollowEnabled,
      merged,
    });
    if (transports.db.recordQuestionRound && !cp.flags.regrade_dry) {
      try {
        await transports.db.recordQuestionRound(recordPayload as unknown as Record<string, unknown>);
      } catch (dbErr) {
        logSlotProgress('QR_ROUND', 'db', 'record_warn', 0, false, String(dbErr).slice(0, 120));
      }
    }

    const nextCp: DebateCheckpoint = {
      ...cp,
      call_costs: newCosts,
      qr_result: {
        ran: merged.qr_ok,
        summary: merged.qr_ok ? `QR completed (${merged.qa.length} Q&A)` : merged.qr_skip || 'QR skipped',
        qa_text: merged.qa_text || undefined,
        agree_pairs: merged.qa as unknown as Array<Record<string, unknown>>,
        record_payload: recordPayload as unknown as Record<string, unknown>,
      },
      stage_cursor: 'PANEL_JUDGING',
    };
    // Append === QUESTION ROUND === directly to every judge user message via qrAppendToJudgeUserText
    if (merged.qr_ok && merged.qa_text) {
      nextCp.panel_prompts = effectivePrompts.map(p => ({
        ...p,
        messages: p.messages.map((m, idx) =>
          idx === p.messages.length - 1 && m.role === 'user'
            ? { ...m, content: qrAppendToJudgeUserText(m.content, merged.qa_text!) }
            : m,
        ),
      }));
    }
    return nextCp;
  } catch (err) {
    // Fail-open invariant: QR error skips QR cleanly without stopping debate
    logSlotProgress('QR_ROUND', 'all', 'fail_open', 0, false, String(err instanceof Error ? err.message : err).slice(0, 120));
    return {
      ...cp,
      call_costs: newCosts,
      qr_result: { ran: false, summary: `QR skipped on error: ${String(err instanceof Error ? err.message : err).slice(0, 120)}` },
      stage_cursor: 'PANEL_JUDGING',
    };
  }
}

function extractEarlyAltReplyText(reply: unknown): { text: string; finishReason: string | null } {
  if (typeof reply === 'string') return { text: reply, finishReason: null };
  if (reply && typeof reply === 'object') {
    const rec = reply as Record<string, unknown>;
    if (Array.isArray(rec.choices) && rec.choices.length > 0) {
      const c0 = rec.choices[0] as Record<string, unknown>;
      const msg = (c0?.message as Record<string, unknown> | undefined) || {};
      const content = typeof msg.content === 'string' ? msg.content : '';
      const fr = typeof c0?.finish_reason === 'string' ? c0.finish_reason : null;
      return { text: content, finishReason: fr };
    }
    if (Array.isArray(rec.candidates) && rec.candidates.length > 0) {
      const c0 = rec.candidates[0] as Record<string, unknown>;
      const parts = ((c0?.content as Record<string, unknown> | undefined)?.parts as Array<Record<string, unknown>> | undefined) || [];
      const content = parts.map(p => (typeof p?.text === 'string' ? p.text : '')).join('');
      const fr = typeof c0?.finishReason === 'string' ? c0.finishReason : null;
      return { text: content, finishReason: fr };
    }
    if (Array.isArray(rec.content)) {
      const content = (rec.content as Array<Record<string, unknown>>)
        .filter(b => b && b.type === 'text' && typeof b.text === 'string')
        .map(b => b.text as string)
        .join('');
      const fr = typeof rec.stop_reason === 'string' ? rec.stop_reason : null;
      return { text: content, finishReason: fr };
    }
  }
  return { text: '', finishReason: null };
}

/**
 * Optional speculative Early Alternate stage (`SX4ZWtgHNs96uBOo` Rev 42 + Main Rev 49 `Early Alternate Build` parity):
 * fires AFTER `PANEL_CURING` when a removed panel seat is known (or standalone if called before judging),
 * reads live Postgres `get_early_alternate` (`alt_seat`, `seat_for`, `payload_sha`, `reply` JSON envelope),
 * or runs the #1 eligible alternate seat speculatively and persists the full normalized JSON envelope via
 * `record_early_alternate` so `ALTERNATE_PASS_1` verifies `seat_for` + `payload_sha` before reuse.
 * Strictly fail-open.
 */
export async function stageEarlyAlternate(
  cp: DebateCheckpoint,
  transports?: OrchestratorTransports,
): Promise<DebateCheckpoint> {
  const nextCursor = cp.panel_judgments.length > 0 ? 'ENFORCERS' : 'PANEL_JUDGING';
  if (!transports || !cp.seats) {
    return { ...cp, stage_cursor: nextCursor };
  }
  const newCosts = [...cp.call_costs];
  const updatedPostureExchanges = { ...(cp.posture_exchanges || {}) };
  const updatedPostureAccepted = { ...(cp.posture_accepted || {}) };
  const eaStepStartMs = Date.now();
  const eaStepDeadlineMs = eaStepStartMs + PANEL_RESERVE_SUB_STEP_BUDGET_MS;
  try {
    // W1 N3: EARLY_ALTERNATE runs before PANEL_RESERVE_SUB, so never pull cp.seats.reserve here;
    // unused reserve fold-back runs strictly post-panel inside buildAvailableAlternateCandidates.
    const cand = cp.seats.alternates[0] || null;
    const removedSeat = cp.panel_judgments.find(j => j.removed)?.seat || cp.seats.judges[0]?.seat || 'panel';
    const hasExplicitRemoval = cp.panel_judgments.some(j => j.removed);
    let pe: PostureExchange | null = cand ? updatedPostureExchanges[cand.seat] || null : null;
    if (cand && cp.flags.lazy_accept && !pe && updatedPostureAccepted[cand.seat] !== true) {
      const lazy = await ensureLazyPostureAccepted(
        cp,
        cand,
        transports,
        LAZY_POSTURE_TIMEOUT_MS,
        eaStepDeadlineMs,
      );
      for (const c of lazy.costs) newCosts.push(c);
      if (lazy.exchange) {
        pe = lazy.exchange;
        updatedPostureExchanges[cand.seat] = lazy.exchange;
        updatedPostureAccepted[cand.seat] = lazy.exchange.placed;
      } else {
        updatedPostureAccepted[cand.seat] = false;
      }
      if (!lazy.exchange?.placed) {
        return {
          ...cp,
          posture_exchanges: updatedPostureExchanges,
          posture_accepted: updatedPostureAccepted,
          call_costs: newCosts,
          stage_cursor: nextCursor,
        };
      }
    }
    const judgesLayersOnEarly = resolveJudgesLayersRuleConfig(cp.request?.judges_layers_rule).enabled;
    const hydratedEarlyKjv =
      cand && judgesLayersOnEarly
        ? await hydrateJudgesWholeVerseKjvMap(cp, cp.canonical_checklist, transports)
        : null;
    const msgs = cand ? buildSeatJudgeMessages(cp, cand.seat, pe, hydratedEarlyKjv?.kjvMap) : null;
    const payloadSha = msgs ? md5Hex(JSON.stringify(msgs)) : null;

    if (transports.db.getEarlyAlternate) {
      const existing = await transports.db.getEarlyAlternate(cp.run_token);
      if (existing && typeof existing === 'object' && !existing.error) {
        const altSeat =
          typeof existing.alt_seat === 'string' && existing.alt_seat.trim()
            ? existing.alt_seat.trim()
            : typeof existing.seat === 'string' && existing.seat.trim()
              ? existing.seat.trim()
              : null;
        const fromEnvelope = existing.reply != null ? extractEarlyAltReplyText(existing.reply) : { text: '', finishReason: null };
        const rawText =
          fromEnvelope.text.trim() ||
          (typeof existing.raw_text === 'string' ? existing.raw_text : '');
        const finishReason =
          fromEnvelope.finishReason ||
          (typeof existing.finish_reason === 'string' ? existing.finish_reason : null);
        // P1-S3-5: reject stale cached rows whose payload_sha or seat_for no longer matches!
        const shaMismatch =
          Boolean(payloadSha) &&
          typeof existing.payload_sha === 'string' &&
          existing.payload_sha.trim().length > 0 &&
          existing.payload_sha.trim() !== payloadSha;
        const seatMismatch =
          hasExplicitRemoval &&
          typeof existing.seat_for === 'string' &&
          existing.seat_for.trim().length > 0 &&
          existing.seat_for.trim() !== removedSeat;
        if (altSeat && rawText.trim() && !shaMismatch && !seatMismatch) {
          const seatCfg = findSeatConfig(cp, altSeat);
          const eaCached = {
            seat: altSeat,
            fam: seatCfg?.fam || 'openrouter',
            api_model: String(existing.api_model || seatCfg?.api_model || ''),
            raw_text: rawText,
            finish_reason: finishReason,
            recorded_at: new Date().toISOString(),
            used: false,
            ...(typeof existing.seat_for === 'string' ? { seat_for: existing.seat_for } : {}),
            ...(typeof existing.payload_sha === 'string' ? { payload_sha: existing.payload_sha } : {}),
          };
          return {
            ...cp,
            posture_exchanges: updatedPostureExchanges,
            posture_accepted: updatedPostureAccepted,
            early_alternate: eaCached as DebateCheckpoint['early_alternate'],
            call_costs: newCosts,
            stage_cursor: nextCursor,
          };
        }
      }
    }
    if (!cand || !msgs || !payloadSha) {
      return { ...cp, stage_cursor: nextCursor };
    }
    const eaT0 = Date.now();
    const { res, costs } = await callJudgeWithEmptyRetry(
      transports,
      'EARLY_ALTERNATE',
      cand,
      `${cp.run_token}:judge:${cand.seat}`,
      msgs,
      {
        timeoutMs: PANEL_CALL_TIMEOUT_MS,
        runToken: cp.run_token,
        stepStartMs: eaStepStartMs,
        stepDeadlineMs: eaStepDeadlineMs,
      },
    );
    const eaMs = Math.max(1, Date.now() - eaT0);
    for (const c of costs) newCosts.push(c);
    if (String(res.text || '').trim()) {
      const replyEnvelope =
        res.raw && typeof res.raw === 'object'
          ? res.raw
          : {
              model: cand.api_model,
              choices: [
                {
                  message: { role: 'assistant', content: res.text },
                  finish_reason: res.finish_reason || 'stop',
                },
              ],
              usage: {
                prompt_tokens: res.prompt_tokens || 0,
                completion_tokens: res.completion_tokens || 0,
                ...(res.cached_tokens ? { prompt_tokens_details: { cached_tokens: res.cached_tokens } } : {}),
              },
            };
      const eaRecord = {
        seat: cand.seat,
        fam: cand.fam,
        api_model: cand.api_model,
        raw_text: res.text,
        finish_reason: res.finish_reason ?? null,
        conversation_messages: [...msgs, { role: 'assistant', content: res.text }],
        recorded_at: new Date().toISOString(),
        used: false,
        seat_for: removedSeat,
        payload_sha: payloadSha,
      };
      if (transports.db.recordEarlyAlternate && !cp.flags.regrade_dry) {
        await transports.db.recordEarlyAlternate({
          p_run_token: cp.run_token,
          p_seat_for: removedSeat,
          p_alt_seat: cand.seat,
          p_api_model: cand.api_model,
          p_payload_sha: payloadSha,
          p_reply: replyEnvelope,
          p_error: null,
          p_ms: eaMs,
        });
      }
      return {
        ...cp,
        posture_exchanges: updatedPostureExchanges,
        posture_accepted: updatedPostureAccepted,
        early_alternate: eaRecord as DebateCheckpoint['early_alternate'],
        call_costs: newCosts,
        stage_cursor: nextCursor,
      };
    }
  } catch (err) {
    collectPartialCosts(err, newCosts);
    logSlotProgress('EARLY_ALTERNATE', 'all', 'fail_open', 0, false, String(err instanceof Error ? err.message : err).slice(0, 120));
  }
  return {
    ...cp,
    posture_exchanges: updatedPostureExchanges,
    posture_accepted: updatedPostureAccepted,
    call_costs: newCosts,
    stage_cursor: nextCursor,
  };
}

/**
 * Stage 13 (`PANEL_JUDGING`): dispatches ONLY the 3 panel judge calls CONCURRENTLY via `Promise.all`,
 * with bounded `PANEL_CALL_TIMEOUT_MS` (540s), on-demand lazy posture acceptance (180s),
 * elapsed-bounded empty-reply retry (<300s), and per-slot timing logs.
 * If exactly 1 slot fails, persists the 2 succeeded judges immediately and yields `PANEL_RESERVE_SUB`
 * so Reserve/Alternate substitution never stacks sequentially inside the same 800s invocation.
 */
export async function stagePanelJudging(
  cp: DebateCheckpoint,
  transports: OrchestratorTransports,
): Promise<DebateCheckpoint> {
  if (!cp.seats) throw new Error('PANEL_JUDGING: seats not resolved');
  const effectivePrompts = resolveEffectivePanelPrompts(cp);
  const stageT0 = Date.now();
  const stageDeadlineMs = stageT0 + PANEL_RESERVE_SUB_STEP_BUDGET_MS;
  logSlotProgress('PANEL_JUDGING', 'all', 'start', 0, true, `slots=${effectivePrompts.length}`);
  const newCosts = [...cp.call_costs];
  const newLogs = [...cp.enforcer_log];
  const updatedPostureExchanges = { ...(cp.posture_exchanges || {}) };
  const updatedPostureAccepted = { ...(cp.posture_accepted || {}) };

  const judgesLayersOnJudging = resolveJudgesLayersRuleConfig(cp.request?.judges_layers_rule).enabled;
  const hydratedJudgeKjv = judgesLayersOnJudging
    ? await hydrateJudgesWholeVerseKjvMap(cp, cp.canonical_checklist, transports)
    : null;

  const slotResults = await Promise.all(
    effectivePrompts.map(async (p, idx) => {
      const seatCfg = cp.seats!.judges[idx];
      const slotT0 = Date.now();
      logSlotProgress('PANEL_JUDGING', p.seat, 'start', 0, true);
      try {
        let msgs = hydratedJudgeKjv?.block
          ? upsertJudgesWholeVerseBlockInMessages(p.messages, hydratedJudgeKjv.block)
          : p.messages;
        let ranLazyPosture = false;
        if (cp.flags.lazy_accept) {
          const existingPe = updatedPostureExchanges[seatCfg.seat];
          if (existingPe) {
            if (!existingPe.placed) {
              throw new Error(`Lazy posture rejected for ${seatCfg.seat} (${existingPe.status})`);
            }
            msgs = buildSeatJudgeMessages(cp, seatCfg.seat, existingPe, hydratedJudgeKjv?.kjvMap);
          } else if (updatedPostureAccepted[seatCfg.seat] !== true) {
            ranLazyPosture = true;
            const pT0 = Date.now();
            const lazy = await ensureLazyPostureAccepted(
              cp,
              seatCfg,
              transports,
              LAZY_POSTURE_TIMEOUT_MS,
              stageDeadlineMs,
            );
            for (const c of lazy.costs) newCosts.push(c);
            if (lazy.exchange) {
              updatedPostureExchanges[seatCfg.seat] = lazy.exchange;
              updatedPostureAccepted[seatCfg.seat] = lazy.exchange.placed;
            } else {
              updatedPostureAccepted[seatCfg.seat] = false;
            }
            const placed = Boolean(lazy.exchange && lazy.exchange.placed);
            logSlotProgress('PANEL_JUDGING', p.seat, 'posture', Date.now() - pT0, placed, lazy.error || lazy.exchange?.status || 'ERROR');
            if (!placed) {
              throw new Error(
                `Lazy posture rejected for ${seatCfg.seat} (${lazy.error || lazy.exchange?.status || 'ERROR'})`,
              );
            }
            msgs = buildSeatJudgeMessages(cp, seatCfg.seat, lazy.exchange, hydratedJudgeKjv?.kjvMap);
          }
        }
        const jT0 = Date.now();
        const { res, retried, costs: callCosts } = await callJudgeWithEmptyRetry(
          transports,
          'PANEL_JUDGING',
          seatCfg,
          `${cp.run_token}:judge:${p.seat}`,
          msgs,
          {
            timeoutMs: ranLazyPosture ? PANEL_CALL_TIMEOUT_MS : PANEL_PRIMARY_CALL_TIMEOUT_MS,
            runToken: cp.run_token,
            stepStartMs: slotT0,
            stepDeadlineMs: stageDeadlineMs,
          },
        );
        logSlotProgress('PANEL_JUDGING', p.seat, 'judge', Date.now() - jT0, true, retried ? 'retried=true' : undefined);
        for (const c of callCosts) newCosts.push(c);

        // Draft 11 Slice (b): Call 1 branch (THE ACKNOWLEDGMENT + THE STATEMENT sealed before Call 2 grades).
        const dashCfgCall1 = resolveBadTestimonyDashboardConfig(cp.request?.bad_testimony_dashboard);
        if (isPhase2TwoCallActive(dashCfgCall1)) {
          const parsedC1 = parseCall1AckAndStatementJson(res.text);
          const threadC1 = [...msgs, { role: 'assistant', content: res.text }];
          const hydratedC1 = await hydrateWaveBjKjvMap(
            cp,
            [
              {
                links: [],
                answer_checks: [],
                collisions: [],
                ...(parsedC1?.dashboard_acknowledgment
                  ? { dashboard_acknowledgment: parsedC1.dashboard_acknowledgment }
                  : {}),
                ...(parsedC1?.statement ? { statement: parsedC1.statement } : {}),
              },
            ],
            transports,
          );
          const kjvCheckC1 = buildWaveBjKjvCheckFn(cp, hydratedC1);
          // B-3 & M-5: pass kjvCheckC1 AND cp.rounds into validateJudgeAcknowledgment & log ENGINE_FAULTs.
          const ackVal = dashCfgCall1.acknowledgmentEnabled
            ? validateJudgeAcknowledgment(
                parsedC1?.dashboard_acknowledgment || [],
                cp.bad_testimony_dashboard,
                kjvCheckC1,
                undefined,
                cp.rounds,
              )
            : {
                valid: true,
                missing_nums: [] as number[],
                defects: [] as Array<{ num: number; code: string; reason: string }>,
                engine_faults: [] as string[],
              };
          // B-9a + Rev 2 #10: wire withdrawnOnlyLinesBySide AND checklist into validateJudgeStatement.
          const stmtChecklistC1 = cp.canonical_checklist || extractCanonicalChecklist(cp.rounds);
          const stmtVal =
            dashCfgCall1.statementHeldAgainstGradesEnabled || dashCfgCall1.statementEnabled
              ? validateJudgeStatement(parsedC1?.statement || null, cp.rounds, kjvCheckC1, {
                  phase2S1Enabled: dashCfgCall1.statementHeldAgainstGradesEnabled,
                  checklist: stmtChecklistC1,
                  listedPageItemsBySide: buildStatementPageMeta(cp.bad_testimony_dashboard),
                  withdrawnOnlyLinesBySide: buildWithdrawnOnlyLinesBySide(cp),
                })
              : { valid: true, entries: [], defects: [] as StatementDefect[], engine_faults: [] as string[] };
          for (const ef of [...hydratedC1.engineFaults, ...(ackVal.engine_faults || []), ...(stmtVal.engine_faults || [])]) {
            newLogs.push({
              run_token: cp.run_token,
              seat: seatCfg.seat,
              seat_role: 'panel',
              judge_model: seatCfg.api_model,
              kind: 'enforcer_check',
              rule: 'KJV-ENGINE-FAULT',
              item: 'ENGINE_FAULT',
              cure_status: 'RECORD-ONLY',
              cure_reason: ef,
              at: new Date().toISOString(),
            });
          }
          const pendingFaults: string[] = [];
          if (!parsedC1) {
            if (dashCfgCall1.acknowledgmentEnabled) {
              pendingFaults.push('THE ACKNOWLEDGMENT: It has one entry for each numbered line of THE POSITIONS on both sides, other than the two keystone lines.');
            }
            if (dashCfgCall1.statementHeldAgainstGradesEnabled || dashCfgCall1.statementEnabled) {
              pendingFaults.push('THE STATEMENT: For each side, name its strongest point and its weakest point in this debate.');
            }
          } else {
            for (const ad of ackVal.defects) pendingFaults.push(formatPhase2Call1AckDefectLine(ad));
            for (const sd of stmtVal.defects) pendingFaults.push(formatPhase2Call1StmtDefectLine(sd));
          }
          const c1Outcome: JudgeSeatOutcome = {
            seat: seatCfg.seat,
            fam: seatCfg.fam,
            api_model: seatCfg.api_model,
            role: 'panel',
            raw_text: res.text,
            verdict_tag: 'PENDING_CALL2',
            framework_verdict: 'PENDING_CALL2',
            defense_standing: 'PENDING_CALL2',
            challenge_standing: 'PENDING_CALL2',
            conceded_links: 0,
            challenger_conceded_links: 0,
            finish_reason: res.finish_reason || null,
            drv_items: [],
            drv_uncured: pendingFaults.length,
            cure_skipped_trial_only: true,
            cure_llm_called: false,
            fum_called: false,
            removed: false,
            verdict_ledger: null,
            derived_outcome: null,
            conversation_messages: threadC1,
            judge_statement: parsedC1?.statement || [],
            statement_defects: stmtVal.defects,
            phase2_call1_ack: parsedC1?.dashboard_acknowledgment || [],
            phase2_call1_ack_missing: ackVal.missing_nums,
            phase2_call1_ack_defects: ackVal.defects,
            phase2_call1_sendback_pass: 0,
            phase2_call1_pending_faults: pendingFaults,
          };
          return { ok: true as const, idx, outcome: c1Outcome };
        }

        const bjEval = await parseAndValidateWaveBjPass1(
          cp,
          seatCfg,
          'panel',
          res.text,
          msgs,
          transports,
          'PANEL_JUDGING',
          res.finish_reason,
          newCosts,
          stageDeadlineMs,
        );
        if (bjEval.mode === 'wave_bj') {
          for (const l of bjEval.logs) newLogs.push(l);
          if (!bjEval.ok) {
            return {
              ok: false as const,
              parseFailed: true as const,
              idx,
              seat: p.seat,
              reason: bjEval.reason,
              outcome: bjEval.outcome,
            };
          }
          return { ok: true as const, idx, outcome: bjEval.outcome };
        }
        const parsed = parseJudgeSeatResponse(
          seatCfg,
          'panel',
          res.text,
          msgs,
          res.finish_reason,
        );
        if (parsed.parse_failed) {
          return {
            ok: false as const,
            parseFailed: true as const,
            idx,
            seat: p.seat,
            reason: parsed.removed_reason || 'unparseable judge verdict',
            outcome: parsed,
          };
        }
        const audited = runPanelPayloadsForSeat(parsed, cp.rounds, buildAuditOptsForCheckpoint(cp));
        return { ok: true as const, idx, outcome: audited.outcome };
      } catch (err) {
        collectPartialCosts(err, newCosts);
        const reason = err instanceof Error ? err.message : String(err);
        logSlotProgress('PANEL_JUDGING', p.seat, 'fail', Date.now() - slotT0, false, reason.slice(0, 120));
        return {
          ok: false as const,
          parseFailed: false as const,
          idx,
          seat: p.seat,
          reason,
        };
      }
    }),
  );

  const slotOutcomes: Array<JudgeSeatOutcome | null> = slotResults.map(r => (r.ok ? r.outcome : null));
  const succeededOutcomes = slotOutcomes.filter((x): x is JudgeSeatOutcome => x !== null);
  const failedSlots = slotResults.filter(r => !r.ok);

  let updatedDashboard: BadTestimonyDashboardState | null = cp.bad_testimony_dashboard ?? null;
  if (updatedDashboard?.enabled && succeededOutcomes.length > 0) {
    for (const j of succeededOutcomes) {
      // Purely deterministic initial sign-off evaluation (`0` LLM calls inside `PANEL_JUDGING`);
      // when `enforceSignOffRetry=true`, retries run in parallel in `PANEL_DASHBOARD_SIGNOFF_RETRY`.
      updatedDashboard = evaluateDashboardSignOffInitial(updatedDashboard, {
        seat: j.seat,
        role: 'blind_judge',
        model: j.api_model,
        stage: 'PANEL_JUDGING',
        firstReplyText: getJudgeSignOffReplyText(j),
        storedNums: storedAnswerNums(j.phase2_call1_ack),
        scope: 'PART_A',
      });
    }
  }
  const dashPatch =
    updatedDashboard !== (cp.bad_testimony_dashboard ?? null)
      ? { bad_testimony_dashboard: updatedDashboard }
      : {};

  if (failedSlots.length > 0) {
    const enforcerSeatsUsed = collectEnforcerSeatsUsed(cp);
    const alreadyInPanel = new Set<string>(cp.seats.judges.map(j => j.seat));
    const rawBench: ModelSeatConfig[] = [
      ...(cp.seats.reserve ? [cp.seats.reserve] : []),
      ...(cp.seats.alternates || []),
    ];
    const hasBenchCandidate = rawBench.some(
      c => c && c.seat && !alreadyInPanel.has(c.seat) && !enforcerSeatsUsed.has(c.seat) && updatedPostureAccepted[c.seat] !== false,
    );
    const failedParseOutcomes = failedSlots
      .map(r => ('outcome' in r && r.outcome ? r.outcome : null))
      .filter((x): x is JudgeSeatOutcome => x !== null);

    if (hasBenchCandidate) {
      const [firstFailed, ...restFailed] = failedSlots;
      const pendingSub: PendingPanelSub = {
        failed_slot_idx: firstFailed.idx,
        failed_seat: firstFailed.seat,
        failed_reason: firstFailed.reason,
        succeeded_outcomes: succeededOutcomes,
        slot_outcomes: slotOutcomes,
        remaining_failed_slots: restFailed.map(f => ({
          slot_idx: f.idx,
          seat: f.seat,
          reason: f.reason,
        })),
        tried_seats: [],
        rejected_subs: [],
      };
      logSlotProgress(
        'PANEL_JUDGING',
        firstFailed.seat,
        'yield_reserve',
        Date.now() - stageT0,
        true,
        `slot=${firstFailed.idx} saved=${succeededOutcomes.length} queued=${failedSlots.length}`,
      );
      return {
        ...cp,
        ...dashPatch,
        posture_exchanges: updatedPostureExchanges,
        posture_accepted: updatedPostureAccepted,
        panel_judgments: succeededOutcomes.length > 0 ? succeededOutcomes : failedParseOutcomes,
        pending_panel_sub: pendingSub,
        call_costs: newCosts,
        enforcer_log: newLogs,
        stage_cursor: 'PANEL_RESERVE_SUB',
      };
    }

    // Bench already empty with <3 clean seats: fail cleanly preserving ALL telemetry (WALL-16036 F2: never proceed with <3 judges)
    const failSummary = `PANEL_JUDGING: ${failedSlots.length} panel slot(s) failed (${failedSlots.map(f => f.seat).join(',')}) and no bench candidate is available`;
    const baseMeta = {
      ...(cp.panel_meta || {
        prompts_sent: [],
        panel_effective: [],
        panel_expected: [],
        pass_count: 0,
        alt_needed: false,
        panel_failed: null,
        derived_outcome: null,
      }),
      panel_failed: failSummary,
    };
    const preservedOutcomes = slotResults
      .map(r => (r.ok ? r.outcome : 'outcome' in r && r.outcome ? r.outcome : null))
      .filter((x): x is JudgeSeatOutcome => x !== null);
    logSlotProgress('PANEL_JUDGING', 'all', 'fail', Date.now() - stageT0, false, `failed=${failedSlots.length} no_bench`);
    return {
      ...cp,
      ...dashPatch,
      posture_exchanges: updatedPostureExchanges,
      posture_accepted: updatedPostureAccepted,
      panel_judgments: preservedOutcomes,
      pending_panel_sub: null,
      call_costs: newCosts,
      enforcer_log: newLogs,
      panel_meta: { ...baseMeta, alt_needed: true },
      error: failSummary,
      done: true,
      stage_cursor: 'FAILED',
    };
  }

  logSlotProgress('PANEL_JUDGING', 'all', 'done', Date.now() - stageT0, true, `seated=${succeededOutcomes.length}`);
  const dashCfgAfterC1 = resolveBadTestimonyDashboardConfig(cp.request?.bad_testimony_dashboard);
  if (isPhase2TwoCallActive(dashCfgAfterC1)) {
    const anyC1Faults = succeededOutcomes.some(j => (j.phase2_call1_pending_faults?.length || 0) > 0);
    const ackBySeat: Record<string, JudgeAcknowledgmentItem[]> = {
      ...(updatedDashboard?.phase2_judge_acknowledgments || {}),
    };
    const missingBySeat: Record<string, number[]> = {
      ...(updatedDashboard?.phase2_judge_ack_missing || {}),
    };
    const sealedBySeat: Record<string, JudgeStatementEntry[]> = {
      ...(updatedDashboard?.phase2_sealed_statements || {}),
    };
    for (const j of succeededOutcomes) {
      ackBySeat[j.seat] = j.phase2_call1_ack || [];
      missingBySeat[j.seat] = j.phase2_call1_ack_missing || [];
      if (!anyC1Faults && j.judge_statement && j.judge_statement.length > 0) {
        sealedBySeat[j.seat] = j.judge_statement;
      }
    }
    const nextDash: BadTestimonyDashboardState = updatedDashboard
      ? {
          ...updatedDashboard,
          phase2_judge_acknowledgments: ackBySeat,
          phase2_judge_ack_missing: missingBySeat,
          phase2_sealed_statements: sealedBySeat,
        }
      : {
          enabled: true,
          config: dashCfgAfterC1,
          status: 'OK',
          warnings: [],
          calls: [],
          final_entries: [],
          sign_offs: [],
          phase2_judge_acknowledgments: ackBySeat,
          phase2_judge_ack_missing: missingBySeat,
          phase2_sealed_statements: sealedBySeat,
        };
    return {
      ...cp,
      bad_testimony_dashboard: nextDash,
      posture_exchanges: updatedPostureExchanges,
      posture_accepted: updatedPostureAccepted,
      panel_judgments: succeededOutcomes,
      pending_panel_sub: null,
      phase2_call1_pass: anyC1Faults ? 1 : null,
      call_costs: newCosts,
      enforcer_log: newLogs,
      stage_cursor: anyC1Faults ? 'PANEL_CALL1_SENDBACK' : 'PANEL_JUDGING_CALL2',
    };
  }

  return {
    ...cp,
    ...dashPatch,
    posture_exchanges: updatedPostureExchanges,
    posture_accepted: updatedPostureAccepted,
    panel_judgments: succeededOutcomes,
    pending_panel_sub: null,
    call_costs: newCosts,
    enforcer_log: newLogs,
    stage_cursor: isWaveBjLedgerPanel(succeededOutcomes, cp) ? 'PANEL_CURING' : 'JUDGE_CONTRADICTION',
  };
}

/**
 * Draft 11 Slice (b): dedicated checkpointed Call 1 send-back stage (`PANEL_CALL1_SENDBACK`).
 * - Pass 1 (`A4`): sends `buildPhase2Call1SendBackPrompt` in parallel to judges with Call 1 faults.
 * - Pass 2 (`V2`, max-2 cap): when `violationStatementsEnabled=true` and faults remain after Pass 1,
 *   sends `buildPhase2ViolationSendBackPrompt(..., 1)` with code-proved Commitment 9 `V1` statements.
 * - After Pass 2 (or clean Pass 1), seals `phase2_sealed_statements`, records any still-missing
 *   acknowledgment numbers (`A5` `DID NOT ACKNOWLEDGE`), and advances to `PANEL_JUDGING_CALL2`.
 */
/**
 * Rev 2 Items 5(a) & 5(b): builds truthful Call 1 Pass 2 (V2) code-proved violations for ALL
 * remaining acknowledgment defects (not just missing numbers!) and statement defects:
 * - Uses V1_FIXED_NO_ANSWER ("gave none") ONLY when the judge actually omitted the entry.
 * - Uses PHASE2_V3_STEP2_CODE_VIOLATION ("was sent back once for <fault> and the fault still stands")
 *   whenever the judge DID write an entry whose fault still stands.
 */
function buildCall1Pass2CodeViolations(
  j: JudgeSeatOutcome,
  cp: DebateCheckpoint,
): Phase2ViolationStatement[] {
  const COMMITMENT_9_TEXT =
    "When an enforcer sends a line of mine back with its reason, I answer every item it sends: I keep my line or change it, and I quote the debate's own words that decide it.";
  const dashCfg = resolveBadTestimonyDashboardConfig(cp.request?.bad_testimony_dashboard);
  const ackDefects: AcknowledgmentDefect[] =
    j.phase2_call1_ack_defects && j.phase2_call1_ack_defects.length > 0
      ? j.phase2_call1_ack_defects
      : dashCfg.acknowledgmentEnabled
        ? validateJudgeAcknowledgment(
            j.phase2_call1_ack || [],
            cp.bad_testimony_dashboard,
            undefined,
            undefined,
            cp.rounds,
          ).defects
        : [];
  const missingNums = Array.from(
    new Set([
      ...(j.phase2_call1_ack_missing || []),
      ...ackDefects.filter(d => d.code === 'MISSING_ACK_NUM').map(d => d.num),
    ]),
  ).sort((a, b) => a - b);

  const viols: Phase2ViolationStatement[] = checkJudgeCodeViolations({
    seat: j.seat,
    ledger: { links: [], answer_checks: [], collisions: [] },
    missingAckNums: missingNums,
  });

  const ackByNum = new Map((j.phase2_call1_ack || []).map(a => [a.num, a]));
  for (const ad of ackDefects) {
    if (ad.code === 'MISSING_ACK_NUM') continue;
    const entry = ackByNum.get(ad.num);
    const plainFault = toPlainEnglishV3Fault(ad.code, ad.reason);
    const why = PHASE2_V3_STEP2_CODE_VIOLATION
      .replace('<id>', () => `line ${ad.num}`)
      .replace('<the fault, in plain words>', () => plainFault);
    viols.push({
      num: viols.length + 1,
      seat: j.seat,
      source: 'CODE',
      kind: `call1_ack_${ad.code.toLowerCase()}`,
      commitment: 9,
      commitment_sentence: COMMITMENT_9_TEXT,
      own_words: entry
        ? `Line ${ad.num}: against=${entry.against}${entry.reason ? ` reason="${entry.reason}"` : ''}${entry.line ? ` line="${entry.line}"` : ''}`
        : `(no acknowledgment entry for line ${ad.num})`,
      what_it_did: why,
      why_breaks_rule: why,
      layers: entry?.layers || null,
      item_id: `LINE_${ad.num}`,
      judge_action: 'DID NOT ANSWER',
    });
  }

  const stmtBySlot = new Map((j.judge_statement || []).map(s => [`${s.side}:${s.point}`, s]));
  for (const sd of j.statement_defects || []) {
    const isActuallyMissing =
      sd.code === 'MISSING_STATEMENT' ||
      sd.code === 'MISSING_SLOT' ||
      sd.code === 'MALFORMED_STATEMENT_JSON' ||
      !stmtBySlot.has(sd.slot);
    const existingEntry = stmtBySlot.get(sd.slot);
    const slotLabel = sd.side && sd.point ? `${sd.side} ${sd.point}` : sd.slot.replace(':', ' ');
    const plainFault = toPlainEnglishV3Fault(sd.code, sd.reason);
    const why = isActuallyMissing
      ? `The judge was asked for an answer on ${slotLabel}. It was sent back once and gave none.`
      : PHASE2_V3_STEP2_CODE_VIOLATION
          .replace('<id>', () => slotLabel)
          .replace('<the fault, in plain words>', () => plainFault);
    viols.push({
      num: viols.length + 1,
      seat: j.seat,
      source: 'CODE',
      kind: `call1_stmt_${sd.code.toLowerCase()}`,
      commitment: 9,
      commitment_sentence: COMMITMENT_9_TEXT,
      own_words: existingEntry
        ? `${slotLabel}: [${existingEntry.round}] "${existingEntry.line}"`
        : `(no statement entry for ${slotLabel})`,
      what_it_did: isActuallyMissing
        ? `left ${slotLabel} unanswered`
        : why,
      why_breaks_rule: why,
      layers: existingEntry?.layers || null,
      item_id: sd.slot,
      judge_action: 'DID NOT ANSWER',
    });
  }

  return viols.map((v, idx) => ({ ...v, num: idx + 1 }));
}

export async function stagePanelCall1SendBack(
  cp: DebateCheckpoint,
  transports: OrchestratorTransports,
): Promise<DebateCheckpoint> {
  const dashCfg = resolveBadTestimonyDashboardConfig(cp.request?.bad_testimony_dashboard);
  if (!isPhase2TwoCallActive(dashCfg)) {
    return { ...cp, phase2_call1_pass: null, stage_cursor: 'PANEL_JUDGING_CALL2' };
  }
  const passNum: 1 | 2 = cp.phase2_call1_pass === 2 ? 2 : 1;
  const stepDeadlineMs = Date.now() + PANEL_RESERVE_SUB_STEP_BUDGET_MS;
  const addedCosts: CallCostEntry[] = [];
  const addedLogs: EnforcerLogEntry[] = [];

  const n5Active = dashCfg.violationStatementsEnabled && dashCfg.statementHeldAgainstGradesEnabled;
  const violMapC1: Record<string, Phase2ViolationStatement[]> = {
    ...(cp.bad_testimony_dashboard?.phase2_judge_violations || {}),
  };

  const updatedOutcomes = await Promise.all(
    cp.panel_judgments.map(async j => {
      if (
        j.removed ||
        j.verdict_tag !== 'PENDING_CALL2' ||
        !(j.phase2_call1_pending_faults && j.phase2_call1_pending_faults.length > 0)
      ) {
        return j;
      }
      const seatCfg = findSeatConfig(cp, j.seat) || {
        seat: j.seat,
        fam: j.fam,
        api_model: j.api_model,
      };
      const baseThread = Array.isArray(j.conversation_messages) ? [...j.conversation_messages] : [];
      let prompt = '';
      let pass2IssuedViols: Phase2ViolationStatement[] = [];
      // A judge whose first send-back call failed never saw it: it gets that first send-back now.
      const seatPass: 1 | 2 = passNum === 2 && (j.phase2_call1_sendback_pass || 0) < 1 ? 1 : passNum;
      if (seatPass === 2 && !dashCfg.violationStatementsEnabled) return j;
      if (seatPass === 1) {
        prompt = buildPhase2Call1SendBackPrompt(j.phase2_call1_pending_faults, n5Active, dashCfg);
      } else {
        pass2IssuedViols = buildCall1Pass2CodeViolations(j, cp);
        // Rev 2 Item 5(a): NEVER send an empty V2 prompt when 0 violations exist!
        if (pass2IssuedViols.length === 0) {
          return {
            ...j,
            phase2_call1_sendback_pass: 2,
            phase2_call1_pending_faults: [],
          };
        }
        prompt = buildPhase2ViolationSendBackPrompt(pass2IssuedViols, 1, n5Active, dashCfg);
      }
      const t0 = Date.now();
      let replyText = '';
      let callFailed = false;
      let callErrMsg = '';
      let threadAfter = baseThread;
      let answeredViols: Phase2ViolationStatement[] = [];
      let mergedAck: JudgeAcknowledgmentItem[] = [...(j.phase2_call1_ack || [])];
      let mergedStmt: JudgeStatementEntry[] = [...(j.judge_statement || [])];

      try {
        const stageName = seatPass === 1 ? 'PANEL_CALL1_SENDBACK_A4' : 'PANEL_CALL1_SENDBACK_V2';
        const call = {
          llm: transports.llm,
          req: {
            stage: stageName,
            seat: j.seat,
            fam: j.fam,
            model: j.api_model,
            max_tokens: seatMaxTokens(seatCfg),
            timeout_ms: PANEL_CALL_TIMEOUT_MS,
            stepDeadlineMs,
            cache_key: `${cp.run_token}:judge:${j.seat}`,
            conv_id: `${cp.run_token}:judge:${j.seat}`,
          },
          base: baseThread,
          parse: parseWaveBjJsonObject,
          costs: addedCosts,
        };
        let got: Awaited<ReturnType<typeof callInParts>>;
        if (seatPass === 1) {
          got = await callInParts({
            ...call,
            parts: inParts(j.phase2_call1_pending_faults, j.api_model, f => f.split(':')[0]),
            promptOf: faults => buildPhase2Call1SendBackPrompt(faults, n5Active, dashCfg),
          });
        } else {
          const inTurn = await callInParts({
            ...call,
            parts: inParts(pass2IssuedViols, j.api_model, v => String(v.num)),
            promptOf: viols => buildPhase2ViolationSendBackPrompt(viols, 1, n5Active, dashCfg),
          });
          got = inTurn;
          // A violation whose part did not come back stays open; it is not charged as silence.
          answeredViols = inTurn.answered;
        }
        replyText = got.text;
        threadAfter = [...baseThread, ...got.turns];
        if (got.error) {
          callFailed = true;
          callErrMsg = got.error;
        }
        const parsed = parseCall1AckAndStatementJson(replyText);
        if (parsed) {
          if (parsed.dashboard_acknowledgment.length > 0) {
            const byNum = new Map(mergedAck.map(a => [a.num, a]));
            for (const a of parsed.dashboard_acknowledgment) byNum.set(a.num, a);
            mergedAck = Array.from(byNum.values()).sort((a, b) => a.num - b.num);
          }
          if (parsed.statement.length > 0) {
            const faultySlots = (j.statement_defects || []).map(d => d.slot);
            mergedStmt =
              mergedStmt.length > 0 && faultySlots.length > 0
                ? mergeStatementEntries(mergedStmt, parsed.statement, faultySlots)
                : parsed.statement;
          }
        }
      } catch (err) {
        callFailed = true;
        callErrMsg = err instanceof Error ? err.message : String(err);
        addedCosts.push(
          toFailedCallCostEntry(
            seatPass === 1 ? 'PANEL_CALL1_SENDBACK_A4' : 'PANEL_CALL1_SENDBACK_V2',
            j.seat,
            j.api_model,
            Date.now() - t0,
            callErrMsg,
          ),
        );
      }

      const hydrated = await hydrateWaveBjKjvMap(
        cp,
        [
          {
            links: [],
            answer_checks: [],
            collisions: [],
            dashboard_acknowledgment: mergedAck,
            statement: mergedStmt,
          },
        ],
        transports,
      );
      const kjvCheck = buildWaveBjKjvCheckFn(cp, hydrated);
      // B-3 & M-5: pass kjvCheck AND cp.rounds into validateJudgeAcknowledgment & log ENGINE_FAULTs.
      const ackVal = dashCfg.acknowledgmentEnabled
        ? validateJudgeAcknowledgment(mergedAck, cp.bad_testimony_dashboard, kjvCheck, undefined, cp.rounds)
        : {
            valid: true,
            missing_nums: [] as number[],
            defects: [] as AcknowledgmentDefect[],
            engine_faults: [] as string[],
          };
      // B-9a + Rev 2 #10: wire withdrawnOnlyLinesBySide AND checklist into validateJudgeStatement.
      const stmtChecklist = cp.canonical_checklist || extractCanonicalChecklist(cp.rounds);
      const stmtVal =
        dashCfg.statementHeldAgainstGradesEnabled || dashCfg.statementEnabled
          ? validateJudgeStatement(mergedStmt, cp.rounds, kjvCheck, {
              phase2S1Enabled: dashCfg.statementHeldAgainstGradesEnabled,
              checklist: stmtChecklist,
              listedPageItemsBySide: buildStatementPageMeta(cp.bad_testimony_dashboard),
              withdrawnOnlyLinesBySide: buildWithdrawnOnlyLinesBySide(cp),
            })
          : { valid: true, entries: [], defects: [] as StatementDefect[], engine_faults: [] as string[] };
      for (const ef of [...hydrated.engineFaults, ...(ackVal.engine_faults || []), ...(stmtVal.engine_faults || [])]) {
        addedLogs.push({
          run_token: cp.run_token,
          seat: j.seat,
          seat_role: 'panel',
          judge_model: j.api_model,
          kind: 'enforcer_check',
          rule: 'KJV-ENGINE-FAULT',
          item: 'ENGINE_FAULT',
          cure_status: 'RECORD-ONLY',
          cure_reason: ef,
          at: new Date().toISOString(),
        });
      }
      const remainingFaults: string[] = [
        ...ackVal.defects.map(ad => formatPhase2Call1AckDefectLine(ad)),
        ...stmtVal.defects.map(sd => formatPhase2Call1StmtDefectLine(sd)),
      ];

      // B-6b + Rev 2 Item 5(c): persist Call 1 Pass 2 (V2) `violation_answers` & V1 violations into
      // `phase2_judge_violations` ONLY when the LLM call did NOT fail with a transport error!
      let persistedCall1Viols: Phase2ViolationStatement[] | undefined = j.phase2_violations;
      if (seatPass === 2 && answeredViols.length > 0) {
        const parsedC1V2 = parseJudgeViolationAnswersJson(
          replyText,
          cp.canonical_checklist,
          dashCfg.violationStatementsEnabled,
        );
        const ansByNum = new Map((parsedC1V2?.violation_answers || []).map(a => [a.num, a]));
        const stillAckDefectNums = new Set(ackVal.defects.map(d => d.num));
        const stillFaultySlots = new Set(stmtVal.defects.map(d => d.slot));
        const resolvedViols: Phase2ViolationStatement[] = answeredViols.map(v => {
          const a = ansByNum.get(v.num);
          const itemResolved =
            v.item_id?.startsWith('LINE_')
              ? !stillAckDefectNums.has(Number(v.item_id.replace('LINE_', '')))
              : v.item_id
                ? !stillFaultySlots.has(v.item_id)
                : remainingFaults.length === 0;
          if (!a) {
            return { ...v, call1_settled: true, judge_action: itemResolved ? 'CORRECTED IT' : 'DID NOT ANSWER' };
          }
          if (a.answer === 'CORRECTED') {
            return {
              ...v,
              call1_settled: true,
              judge_action: itemResolved ? 'CORRECTED IT' : a.words.trim() ? 'ANSWERED' : 'DID NOT ANSWER',
              judge_answer_words: a.words || undefined,
            };
          }
          if (a.answer === 'TAKEN BACK') {
            return {
              ...v,
              call1_settled: true,
              judge_action: takenBackWordsQuoteRecord(a.words, cp.rounds)
                ? 'TOOK BACK ITS POINT'
                : a.words.trim() ? 'ANSWERED' : 'DID NOT ANSWER',
              judge_answer_words: a.words || undefined,
            };
          }
          return {
            ...v,
            call1_settled: true,
            judge_action: a.words.trim() ? 'ANSWERED' : 'DID NOT ANSWER',
            judge_answer_words: a.words.trim() || undefined,
          };
        });
        const priorViols = violMapC1[j.seat] || [];
        persistedCall1Viols = [...priorViols, ...resolvedViols].map((v, idx) => ({ ...v, num: idx + 1 }));
        violMapC1[j.seat] = persistedCall1Viols;
      }

      addedLogs.push({
        run_token: cp.run_token,
        seat: j.seat,
        seat_role: 'panel',
        judge_model: j.api_model,
        kind: 'sendback',
        rule: seatPass === 1 ? 'PHASE2-CALL1-A4' : 'PHASE2-CALL1-V2',
        item: callFailed ? 'TRANSPORT_ERROR' : remainingFaults.length === 0 ? 'PASS' : `${remainingFaults.length}_REMAINING`,
        cure_status: callFailed ? 'TRANSPORT_ERROR' : remainingFaults.length === 0 ? 'PASS' : 'RECORD-ONLY',
        cure_reason: callFailed
          ? `Call 1 pass ${seatPass} transport/LLM error (NOT charged as judge silence): ${callErrMsg.slice(0, 300)}`
          : remainingFaults.length === 0
            ? `Call 1 pass ${seatPass} send-back resolved all faults`
            : `Call 1 pass ${seatPass} left ${remainingFaults.length} fault(s): ${remainingFaults.join(' ; ')}`,
        ...cutEnforcerLogPrompt(prompt),
        ...wholeLogReply(replyText),
        at: new Date().toISOString(),
      });
      const finalThread = threadAfter;
      return {
        ...j,
        conversation_messages: finalThread,
        judge_statement: mergedStmt,
        statement_defects: stmtVal.defects,
        phase2_call1_ack: mergedAck,
        phase2_call1_ack_missing: ackVal.missing_nums,
        phase2_call1_ack_defects: ackVal.defects,
        phase2_call1_sendback_pass: callFailed ? j.phase2_call1_sendback_pass || 0 : seatPass,
        phase2_call1_pending_faults: remainingFaults,
        ...(persistedCall1Viols ? { phase2_violations: persistedCall1Viols } : {}),
      };
    }),
  );

  const stillFaulty = updatedOutcomes.some(j => (j.phase2_call1_pending_faults?.length || 0) > 0);
  const firstSendBackFailed = updatedOutcomes.some(
    j =>
      !j.removed &&
      j.verdict_tag === 'PENDING_CALL2' &&
      (j.phase2_call1_pending_faults?.length || 0) > 0 &&
      (j.phase2_call1_sendback_pass || 0) < 1,
  );
  const needPass2 = passNum === 1 && stillFaulty && (dashCfg.violationStatementsEnabled || firstSendBackFailed);

  const ackBySeat: Record<string, JudgeAcknowledgmentItem[]> = {
    ...(cp.bad_testimony_dashboard?.phase2_judge_acknowledgments || {}),
  };
  const missingBySeat: Record<string, number[]> = {
    ...(cp.bad_testimony_dashboard?.phase2_judge_ack_missing || {}),
  };
  const sealedBySeat: Record<string, JudgeStatementEntry[]> = {
    ...(cp.bad_testimony_dashboard?.phase2_sealed_statements || {}),
  };
  for (const j of updatedOutcomes) {
    ackBySeat[j.seat] = j.phase2_call1_ack || [];
    missingBySeat[j.seat] = j.phase2_call1_ack_missing || [];
    if (!needPass2 && j.judge_statement && j.judge_statement.length > 0) {
      sealedBySeat[j.seat] = j.judge_statement;
    }
  }
  const updatedDash: BadTestimonyDashboardState | null = cp.bad_testimony_dashboard
    ? {
        ...cp.bad_testimony_dashboard,
        phase2_judge_acknowledgments: ackBySeat,
        phase2_judge_ack_missing: missingBySeat,
        phase2_sealed_statements: sealedBySeat,
        phase2_judge_violations: violMapC1,
      }
    : null;

  return {
    ...cp,
    ...(updatedDash ? { bad_testimony_dashboard: updatedDash } : {}),
    panel_judgments: updatedOutcomes,
    phase2_call1_pass: needPass2 ? 2 : null,
    call_costs: [...cp.call_costs, ...addedCosts],
    enforcer_log: [...cp.enforcer_log, ...addedLogs],
    stage_cursor: needPass2 ? 'PANEL_CALL1_SENDBACK' : 'PANEL_JUDGING_CALL2',
  };
}

/**
 * The parts of one judge, one after the other in one step, while there is room for a further one. A part begun beside the
 * clock that the clock cut is asked for in the next step as if for the first time, so that its two attempts stay whole;
 * one that failed for another reason has used its first attempt.
 */
async function runOwnSheetParts(
  ...[cp, j, seatCfg, transports, first, opts]: Parameters<typeof runSheetPartsStep>
): ReturnType<typeof runSheetPartsStep> {
  const lastStartMs = opts.stepDeadlineMs - PANEL_RESERVE_SUB_STEP_BUDGET_MS + LAST_PART_START_MS;
  let got = await runSheetPartsStep(cp, j, seatCfg, transports, first, opts);
  while (judgeGoesOnWithPartsEnabled() && !got.outcome && !got.failed && !got.state.call_failed && Date.now() < lastStartMs) {
    const calls = watchCalls(transports, opts.stepDeadlineMs);
    const next = await runSheetPartsStep(cp, j, seatCfg, calls.transports, got.state, opts);
    const isCut = calls.cut && (next.state.call_failed || calls.lostIn.some(stage => /_RULINGS$/.test(stage)));
    got = { ...(isCut ? got : next), costs: [...got.costs, ...next.costs], logs: [...got.logs, ...next.logs] };
    if (isCut || next.state.call_failed) break;
  }
  return got;
}

/**
 * Draft 11 Slice (b): dedicated checkpointed Call 2 stage (`PANEL_JUDGING_CALL2`).
 * Serves each judge's sealed Call 1 statement back via verbatim `PHASE2_S3_SEALED_ECHO`,
 * asks for Call 2 grades (`links`, `answer_checks`, `collisions`, `concede_answers`,
 * `statement_answers`) on its warm Call 1 thread, validates Pass 1 via `parseAndValidateWaveBjPass1`,
 * and advances to `PANEL_CURING`.
 */
export async function stagePanelJudgingCall2(
  cp: DebateCheckpoint,
  transports: OrchestratorTransports,
): Promise<DebateCheckpoint> {
  if (!isPhase2TwoCallActive(resolveBadTestimonyDashboardConfig(cp.request?.bad_testimony_dashboard))) {
    return { ...cp, stage_cursor: 'PANEL_CURING' };
  }
  const stepDeadlineMs = Date.now() + PANEL_RESERVE_SUB_STEP_BUDGET_MS;
  let paidEarly: CallCostEntry[] = [];
  const own = watchCalls(transports);
  const [next, early] = await sideBySide(
    toItsEnd(judgesGiveSheets(cp, own.transports, stepDeadlineMs), own),
    readCentralEnforcerEarly(cp, transports, stepDeadlineMs).then(r => ((paidEarly = r?.call_costs ?? []), r)),
    () => own.paid,
    () => paidEarly,
  );
  return early ? { ...next, ...early, call_costs: [...next.call_costs, ...early.call_costs] } : next;
}

async function judgesGiveSheets(
  cp: DebateCheckpoint,
  transports: OrchestratorTransports,
  stageDeadlineMs: number,
): Promise<DebateCheckpoint> {
  const dashCfg = resolveBadTestimonyDashboardConfig(cp.request?.bad_testimony_dashboard);
  const stageT0 = Date.now();
  const newCosts = [...cp.call_costs];
  const newLogs = [...cp.enforcer_log];

  const failedCall2Slots: Array<{ idx: number; seat: string; reason: string }> = [];
  const partsGiven: Array<Awaited<ReturnType<typeof runOwnSheetParts>>> = [];

  const updatedOutcomes = await Promise.all(
    cp.panel_judgments.map(async (j, idx) => {
      // DEFECT-SLICE-B-4b: skip removed judges AND judges already past Call 2 (e.g. when
      // re-entering PANEL_JUDGING_CALL2 after a reserve substitute completes Call 1).
      if (j.removed || j.verdict_tag !== 'PENDING_CALL2') return j;
      const seatCfg = findSeatConfig(cp, j.seat) || {
        seat: j.seat,
        fam: j.fam,
        api_model: j.api_model,
      };
      const sealedStmt =
        cp.bad_testimony_dashboard?.phase2_sealed_statements?.[j.seat] ?? j.judge_statement ?? [];
      const judgesLayersCfgC2 = resolveJudgesLayersRuleConfig(cp.request?.judges_layers_rule);
      const sheetParts = j.sheet_parts ?? newSheetParts(cp, seatCfg.api_model || j.api_model);
      const call2Prompt = buildPhase2JudgeCall2UserPrompt(sealedStmt, {
        ...dashCfg,
        sheetInParts: Boolean(sheetParts),
        ...(judgesLayersCfgC2.enabled ? { judgesLayersRuleEnabled: true } : {}),
        ...(judgesLayersCfgC2.consequence_enabled ? { judgesLeftOutLayersConsequenceEnabled: true } : {}),
        ...keystoneBlockOf(cp),
        ...rowsLaidOf(cp),
        ...classRulesFor(cp),
      });
      if (sheetParts) {
        const step = await runOwnSheetParts(cp, j, seatCfg, transports, sheetParts, {
          stage: 'PANEL_JUDGING_CALL2',
          convKey: `${cp.run_token}:judge:${j.seat}`,
          call2Prompt,
          stepDeadlineMs: stageDeadlineMs,
        });
        partsGiven[idx] = step;
        if (step.failed) {
          failedCall2Slots.push({ idx, seat: j.seat, reason: step.failed });
          return {
            ...j,
            sheet_parts: null,
            removed: true,
            parse_failed: true,
            failed_stage: 'PANEL_JUDGING_CALL2',
            removed_reason: step.failed,
          };
        }
        return step.outcome ? carryCall1Fields(j, step.outcome, sealedStmt) : { ...j, sheet_parts: step.state };
      }
      const baseThread = Array.isArray(j.conversation_messages) ? [...j.conversation_messages] : [];
      const msgs = [...baseThread, { role: 'user', content: call2Prompt }];
      const slotT0 = Date.now();
      try {
        const { res, costs: callCosts } = await callJudgeWithEmptyRetry(
          transports,
          'PANEL_JUDGING_CALL2',
          seatCfg,
          `${cp.run_token}:judge:${j.seat}`,
          msgs,
          {
            timeoutMs: PANEL_PRIMARY_CALL_TIMEOUT_MS,
            runToken: cp.run_token,
            stepStartMs: slotT0,
            stepDeadlineMs: stageDeadlineMs,
          },
        );
        for (const c of callCosts) newCosts.push(c);
        let bjEval = await parseAndValidateWaveBjPass1(
          cp,
          seatCfg,
          j.role,
          res.text,
          msgs,
          transports,
          'PANEL_JUDGING_CALL2',
          res.finish_reason,
          newCosts,
          stageDeadlineMs,
        );
        // W1 #24(a) (Draft 11 V3(1)): allow 1 retry on an unreadable Call 2 reply before removing the judge.
        if (bjEval.mode === 'wave_bj' && !bjEval.ok && Date.now() < stageDeadlineMs - 15_000) {
          for (const l of bjEval.logs) newLogs.push(l);
          const n5ActiveC2 = Boolean(dashCfg.violationStatementsEnabled && dashCfg.statementHeldAgainstGradesEnabled);
          const retryPromptC2 = `${JUDGES_NOTICE}\n\n${buildJudgesInspectionBlock(n5ActiveC2)}\n\n${PHASE2_A4_SEND_BACK_TAIL}\n${call2Prompt}`;
          const retryMsgsC2 = [...msgs, { role: 'assistant', content: res.text }, { role: 'user', content: retryPromptC2 }];
          try {
            const { res: retryRes, costs: retryCosts } = await callJudgeWithEmptyRetry(
              transports,
              'PANEL_JUDGING_CALL2_UNREADABLE_RETRY',
              seatCfg,
              `${cp.run_token}:judge:${j.seat}`,
              retryMsgsC2,
              {
                timeoutMs: PANEL_CALL_TIMEOUT_MS,
                runToken: cp.run_token,
                stepStartMs: slotT0,
                stepDeadlineMs: stageDeadlineMs,
              },
            );
            for (const c of retryCosts) newCosts.push(c);
            bjEval = await parseAndValidateWaveBjPass1(
              cp,
              seatCfg,
              j.role,
              retryRes.text,
              retryMsgsC2,
              transports,
              'PANEL_JUDGING_CALL2_UNREADABLE_RETRY',
              retryRes.finish_reason,
              newCosts,
              stageDeadlineMs,
            );
          } catch (retryErr) {
            collectPartialCosts(retryErr, newCosts);
          }
        }
        if (bjEval.mode === 'wave_bj') {
          for (const l of bjEval.logs) newLogs.push(l);
          // DEFECT-SLICE-B-4a: handle !bjEval.ok explicitly instead of reading bjEval.outcome blindly.
          if (!bjEval.ok) {
            failedCall2Slots.push({ idx, seat: j.seat, reason: bjEval.reason });
            return {
              ...j,
              removed: true,
              parse_failed: true,
              failed_stage: 'PANEL_JUDGING_CALL2',
              removed_reason: bjEval.reason,
            };
          }
          const mergedOutcome: JudgeSeatOutcome = {
            ...bjEval.outcome,
            judge_statement: sealedStmt.length > 0 ? sealedStmt : bjEval.outcome.judge_statement,
            phase2_call1_ack: j.phase2_call1_ack,
            phase2_call1_ack_missing: j.phase2_call1_ack_missing,
            ...(j.phase2_call1_ack_defects !== undefined
              ? { phase2_call1_ack_defects: j.phase2_call1_ack_defects }
              : {}),
            phase2_call1_sendback_pass: j.phase2_call1_sendback_pass,
            ...(j.phase2_violations ? { phase2_violations: j.phase2_violations } : {}),
          };
          if (mergedOutcome.verdict_ledger) {
            mergedOutcome.verdict_ledger = {
              ...mergedOutcome.verdict_ledger,
              ...(j.phase2_call1_ack && j.phase2_call1_ack.length > 0
                ? { dashboard_acknowledgment: j.phase2_call1_ack }
                : {}),
              ...(sealedStmt.length > 0 ? { statement: sealedStmt } : {}),
            };
          }
          return mergedOutcome;
        }
        return j;
      } catch (err) {
        collectPartialCosts(err, newCosts);
        const reason = err instanceof Error ? err.message : String(err);
        failedCall2Slots.push({ idx, seat: j.seat, reason });
        return {
          ...j,
          removed: true,
          parse_failed: true,
          failed_stage: 'PANEL_JUDGING_CALL2',
          removed_reason: reason,
        };
      }
    }),
  );
  // In the order of the panel, whoever ended first.
  for (const step of partsGiven.filter(Boolean)) {
    newCosts.push(...step.costs);
    newLogs.push(...step.logs);
  }

  // DEFECT-SLICE-B-4a: if any judge failed Call 2 (crash or unparseable JSON), trigger
  // PANEL_RESERVE_SUB when bench candidates remain (or FAILED when bench is exhausted with <3 seats).
  if (failedCall2Slots.length > 0) {
    failedCall2Slots.sort((a, b) => a.idx - b.idx);
    const failedIdxSet = new Set(failedCall2Slots.map(f => f.idx));
    const slotOutcomes: Array<JudgeSeatOutcome | null> = updatedOutcomes.map((o, i) =>
      failedIdxSet.has(i) || o.removed ? null : o,
    );
    const succeededOutcomes = slotOutcomes.filter((x): x is JudgeSeatOutcome => x !== null);
    const alreadyInPanel = new Set<string>([
      ...updatedOutcomes.map(o => o.seat),
      ...(cp.seats.judges || []).map(s => s.seat),
    ]);
    const enforcerSeatsUsed = new Set<string>(cp.enforcer_seats_used || []);
    const rawBench: ModelSeatConfig[] = [
      ...(cp.seats.reserve ? [cp.seats.reserve] : []),
      ...(cp.seats.alternates || []),
    ];
    const hasBenchCandidate = rawBench.some(
      c =>
        c &&
        c.seat &&
        !alreadyInPanel.has(c.seat) &&
        !enforcerSeatsUsed.has(c.seat) &&
        cp.posture_accepted?.[c.seat] !== false,
    );

    if (hasBenchCandidate) {
      const [firstFailed, ...restFailed] = failedCall2Slots;
      const pendingSub: PendingPanelSub = {
        failed_slot_idx: firstFailed.idx,
        failed_seat: firstFailed.seat,
        failed_reason: firstFailed.reason,
        succeeded_outcomes: succeededOutcomes,
        slot_outcomes: slotOutcomes,
        remaining_failed_slots: restFailed.map(f => ({
          slot_idx: f.idx,
          seat: f.seat,
          reason: f.reason,
        })),
        tried_seats: [],
        rejected_subs: [],
      };
      logSlotProgress(
        'PANEL_JUDGING_CALL2',
        firstFailed.seat,
        'yield_reserve',
        Date.now() - stageT0,
        true,
        `slot=${firstFailed.idx} saved=${succeededOutcomes.length} queued=${failedCall2Slots.length}`,
      );
      return {
        ...cp,
        panel_judgments: updatedOutcomes,
        pending_panel_sub: pendingSub,
        call_costs: newCosts,
        enforcer_log: newLogs,
        stage_cursor: 'PANEL_RESERVE_SUB',
      };
    }

    const failSummary = `PANEL_JUDGING_CALL2: ${failedCall2Slots.length} panel slot(s) failed (${failedCall2Slots.map(f => f.seat).join(',')}) and no bench candidate is available`;
    const baseMeta = {
      ...(cp.panel_meta || {
        prompts_sent: [],
        panel_effective: [],
        panel_expected: [],
        pass_count: 0,
        alt_needed: false,
        panel_failed: null,
        derived_outcome: null,
      }),
      panel_failed: failSummary,
    };
    logSlotProgress(
      'PANEL_JUDGING_CALL2',
      'all',
      'fail',
      Date.now() - stageT0,
      false,
      `failed=${failedCall2Slots.length} no_bench`,
    );
    return {
      ...cp,
      panel_judgments: updatedOutcomes,
      pending_panel_sub: null,
      call_costs: newCosts,
      enforcer_log: newLogs,
      panel_meta: { ...baseMeta, alt_needed: true },
      error: failSummary,
      done: true,
      stage_cursor: 'FAILED',
    };
  }

  return {
    ...cp,
    panel_judgments: updatedOutcomes,
    call_costs: newCosts,
    enforcer_log: newLogs,
    stage_cursor: updatedOutcomes.some(o => !o.removed && o.sheet_parts) ? 'PANEL_JUDGING_CALL2' : 'PANEL_CURING',
  };
}

/**
 * Draft 11 Slice (b): dedicated checkpointed `PANEL_P6_AUDIT` stage (`P6` + deterministic `V1`).
 * - Always runs deterministic `checkJudgeCodeViolations` (`0` LLM calls) so code-proved violations
 *   stand even when GLM/Luna fail or split.
 * - When `violationStatementsEnabled && statementHeldAgainstGradesEnabled`, runs `P6` dual-reader
 *   audit IN PARALLEL across `seated judges x [GLM, Luna]` with FULL rounds (`#23`), admitting a
 *   reading-based violation ONLY when BOTH GLM and Luna agree AND code verifies the commitment
 *   sentence and judge quote (`matchDualP6Violations`).
 * - Routes to `PANEL_V2_VIOLATION_REPLY` when any seated judge has >=1 violation, else advances.
 */
export async function stagePanelP6Audit(
  cp: DebateCheckpoint,
  transports: OrchestratorTransports,
): Promise<DebateCheckpoint> {
  const dashCfg = resolveBadTestimonyDashboardConfig(cp.request?.bad_testimony_dashboard);
  const readersAsked = dashCfg.violationStatementsEnabled && dashCfg.statementHeldAgainstGradesEnabled && Boolean(transports?.llm);
  const base = cp.bad_testimony_dashboard;
  const audited = base?.phase2_p6_audited_seats || [];
  const waiting = cp.panel_judgments.filter(j => !j.removed && j.verdict_ledger && !audited.includes(j.seat)).map(j => j.seat);
  if (!auditsSideBySideEnabled() || !readersAsked || !base || waiting.length < 2) return auditNextSeat(cp, transports);
  // Each audit starts from the same record and gives back its own parts; they are added in the order of the panel.
  const calls = waiting.map(() => watchCalls(transports));
  const alone = await Promise.allSettled(
    waiting.map((seat, i) => {
      const done = [...audited, ...waiting.filter(s => s !== seat)];
      return toItsEnd(auditNextSeat({ ...cp, bad_testimony_dashboard: { ...base, phase2_p6_audited_seats: done } }, calls[i].transports), calls[i]);
    }),
  );
  // An audit that threw runs again in a step of its own, as when they ran one by one; the finished ones are kept.
  const threw = alone.find(a => a.status === 'rejected');
  if (threw && alone.every(a => a.status === 'rejected')) throw withPaid(threw.reason, calls.flatMap(c => c.paid));
  let out = cp;
  waiting.forEach((seat, i) => {
    const audit = alone[i];
    if (audit.status === 'rejected') {
      out = { ...out, call_costs: [...out.call_costs, ...calls[i].paid] };
      return;
    }
    const ended = audit.value;
    const [had, mine] = [out.bad_testimony_dashboard!, ended.bad_testimony_dashboard!];
    out = {
      ...out,
      bad_testimony_dashboard: {
        ...had,
        // A line each audit writes in the same words (a reader without a signed posture) stands once, as when they ran one by one.
        warnings: [...(had.warnings || []), ...added(base.warnings, mine.warnings).filter(w => base.warnings?.includes(w) || !had.warnings?.includes(w))],
        phase2_reading_notes: [...(had.phase2_reading_notes || []), ...added(base.phase2_reading_notes, mine.phase2_reading_notes)],
        phase2_judge_violations: { ...had.phase2_judge_violations, [seat]: mine.phase2_judge_violations![seat] },
        phase2_p6_audited_seats: [...(had.phase2_p6_audited_seats || []), seat],
        phase2_p6_audit_records: { ...had.phase2_p6_audit_records, [seat]: mine.phase2_p6_audit_records![seat] },
      },
      panel_judgments: out.panel_judgments.map((j, n) => (j.seat === seat ? ended.panel_judgments[n] : j)),
      call_costs: [...out.call_costs, ...added(cp.call_costs, ended.call_costs)],
      enforcer_log: [...out.enforcer_log, ...added(cp.enforcer_log, ended.enforcer_log)],
    };
  });
  if (threw) return { ...out, stage_cursor: 'PANEL_P6_AUDIT' };
  const toAnswer = out.panel_judgments.some(j => !j.removed && (j.phase2_violations || []).some(v => v.call1_settled !== true));
  return { ...out, stage_cursor: toAnswer ? 'PANEL_V2_VIOLATION_REPLY' : nextStageBeforeEnforcers(out, out.panel_judgments) };
}

/** One judge: the next one not yet audited. */
async function auditNextSeat(
  cp: DebateCheckpoint,
  transports: OrchestratorTransports,
): Promise<DebateCheckpoint> {
  const dashCfg = resolveBadTestimonyDashboardConfig(cp.request?.bad_testimony_dashboard);
  const afterP6Next = nextStageBeforeEnforcers(cp, cp.panel_judgments);
  if (!dashCfg.violationStatementsEnabled && !dashCfg.statementHeldAgainstGradesEnabled) {
    return { ...cp, stage_cursor: afterP6Next };
  }

  const stepDeadlineMs = Date.now() + PANEL_RESERVE_SUB_STEP_BUDGET_MS;
  const seated = cp.panel_judgments.filter(j => !j.removed && j.verdict_ledger);
  const addedCosts: CallCostEntry[] = [];
  const addedLogs: EnforcerLogEntry[] = [];
  const violMap: Record<string, Phase2ViolationStatement[]> = {
    ...(cp.bad_testimony_dashboard?.phase2_judge_violations || {}),
  };
  // M-1: include A6 commitment sentences when concedeByCountEnabled / acknowledgmentEnabled are ON.
  const commitmentsText = getPhase2CommitmentsText(
    dashCfg.statementHeldAgainstGradesEnabled,
    dashCfg.concedeByCountEnabled,
    dashCfg.acknowledgmentEnabled,
  );
  const { kjvMap: p6KjvMap, lexiconMap: p6LexMap } = buildCheckpointKjvAndLexiconMaps(cp);
  const positionsPageText = formatDashboardPartABlock(
    cp.bad_testimony_dashboard,
    'judge',
    p6KjvMap,
    p6LexMap,
  );
  const warnings = [...(cp.bad_testimony_dashboard?.warnings || [])];
  const readingNotes = [...(cp.bad_testimony_dashboard?.phase2_reading_notes || [])];
  const alreadyAudited = new Set<string>(cp.bad_testimony_dashboard?.phase2_p6_audited_seats || []);
  const p6AuditRecords: Record<string, Phase2P6SeatAuditRecord> = {
    ...(cp.bad_testimony_dashboard?.phase2_p6_audit_records || {}),
  };
  const willCallLlmP6 = Boolean(
    dashCfg.violationStatementsEnabled && dashCfg.statementHeldAgainstGradesEnabled && transports?.llm,
  );
  // B-5c: checkpoint ONE judge per step when LLM P6 dual-reader calls are active (max 2 calls:
  // 1 GLM + 1 Luna in parallel per step, guaranteeing <= 322s well inside Vercel Pro 800s ceiling!).
  const nextTargetSeat = willCallLlmP6
    ? seated.find(j => !alreadyAudited.has(j.seat))?.seat ?? null
    : null;

  const updatedOutcomes = await Promise.all(
    cp.panel_judgments.map(async j => {
      if (j.removed || !j.verdict_ledger) return j;
      if (willCallLlmP6 && (!nextTargetSeat || j.seat !== nextTargetSeat)) return j;
      const sealedStmt =
        cp.bad_testimony_dashboard?.phase2_sealed_statements?.[j.seat] ||
        j.judge_statement ||
        j.verdict_ledger.statement ||
        [];
      const missingAckNums =
        j.phase2_call1_sendback_pass === 0 ? [] : j.phase2_call1_ack_missing ||
        cp.bad_testimony_dashboard?.phase2_judge_ack_missing?.[j.seat] ||
        [];
      const enteredConceded = cp.bad_testimony_dashboard?.phase2_entered_conceded || [];
      const judgeAck =
        cp.bad_testimony_dashboard?.phase2_judge_acknowledgments?.[j.seat] ||
        j.phase2_call1_ack ||
        j.verdict_ledger.dashboard_acknowledgment ||
        [];
      const concedeVal =
        dashCfg.concedeByCountEnabled && enteredConceded.length > 0
          ? concedeAnswersCheck(cp, 
              j.verdict_ledger.concede_answers,
              judgeAck,
              enteredConceded,
              cp.bad_testimony_dashboard?.phase2_ledger,
              cp.bad_testimony_dashboard,
              'judge',
            )
          : { valid: true, defects: [] };

      // DEFECT-SLICE-B-3: preserve ALL Call 1 Pass 2 (V2) violations (both `unanswered_ack_line`
      // AND `call1_stmt_*`), mark them `call1_settled: true`, and exclude already-settled ack line
      // numbers from `checkJudgeCodeViolations` so Call 1 answers are never duplicated or wiped!
      const priorCall1Viols = (violMap[j.seat] || j.phase2_violations || [])
        .filter(v => v.call1_settled === true || v.kind.startsWith('call1_stmt_'))
        .map(v => ({ ...v, call1_settled: true }));
      const settledAckNums = new Set<number>(
        priorCall1Viols
          .filter(v => v.kind === 'unanswered_ack_line' && v.item_id?.startsWith('LINE_'))
          .map(v => Number(v.item_id!.replace('LINE_', '')))
          .filter(n => Number.isFinite(n)),
      );
      const unsettledMissingAckNums = missingAckNums.filter(n => !settledAckNums.has(n));
      const codeViols = [
        ...priorCall1Viols,
        ...checkJudgeCodeViolations({
          seat: j.seat,
          ledger: j.verdict_ledger,
          sealedStatement: sealedStmt,
          missingAckNums: unsettledMissingAckNums,
          enteredConcededLinks: enteredConceded,
          unresolvedStep2Defects: j.phase2_unresolved_step2_defects || [],
          concedeConflictDefects: concedeVal.defects,
          rounds: cp.rounds,
          startNum: priorCall1Viols.length + 1,
        }),
      ];

      let p6Viols: Phase2ViolationStatement[] = [];
      let p6Complete = true;
      let p6StatusDetail = 'skipped';
      if (willCallLlmP6 && seated.length > 0) {
        const userPrompt = buildUserPromptP6Audit({
          seat: j.seat,
          commitmentsText,
          sealedStatement: sealedStmt,
          ledger: j.verdict_ledger,
          positionsPageText,
          rounds: cp.rounds,
        });
        const runP6Reader = async (
          readerTag: 'GLM' | 'LUNA',
          model: string,
          fam: ModelSeatConfig['fam'],
        ): Promise<{ parsed: ReturnType<typeof parseP6AuditReply>; audit: Phase2P6ReaderAuditRecord; droppedNoLayers: boolean; said: Pick<AuditReaderSaid, 'obj' | 'noLayers' | 'late'> }> => {
          const rT0 = Date.now();
          const stageName = `PANEL_P6_AUDIT_${readerTag}`;
          const baseP6Messages: Array<{ role: string; content: string }> = [
            {
              role: 'system',
              content: applyBackupReaderSystemAdditions(
                applyReadersLayersRule(phase2P6AuditPrompt(), 'P6', undefined, warnings),
              ),
            },
            { role: 'user', content: userPrompt },
          ];
          const readerExchange =
            readerTag === 'LUNA'
              ? cp.reader_posture_exchanges?.btd_backup
              : cp.reader_posture_exchanges?.btd_admin;
          const p6Messages = injectReaderPostureMessages(baseP6Messages, readerExchange, warnings);
          if (readerTag === 'LUNA') {
            recordBackupReaderPostureFallbackWarning(
              readerExchange,
              dashCfg.backupModel,
              warnings,
            );
          } else {
            recordAdminReaderPostureFallbackWarning(
              readerExchange,
              dashCfg.adminModel,
              warnings,
            );
          }
          try {
            const res = await transports.llm.call({
              stage: stageName,
              seat: `p6_${readerTag.toLowerCase()}_${j.seat}`,
              fam,
              model,
              max_tokens: 64000,
              timeout_ms: PANEL_CALL_TIMEOUT_MS,
              stepDeadlineMs,
              ...(fam === 'zai' ? { stream: true } : {}),
              messages: p6Messages,
            });
            const elapsedMs = Date.now() - rT0;
            addedCosts.push(toCallCostEntry(stageName, `p6_${readerTag.toLowerCase()}_${j.seat}`, model, res));
            let rawText = String(res.text || '');
            let fr = res.finish_reason ?? res.normalized_finish_reason ?? null;
            let truncated = fr === 'length' || fr === 'max_tokens' || fr === 'MAX_TOKENS';
            let p6Obj = truncated ? null : extractDashboardJsonObject(rawText);
            const mendedFirst = !truncated ? mendTrailingClosingBrackets(rawText) : null;
            if (mendedFirst) {
              if (!p6Obj) p6Obj = mendedFirst.obj;
              warnings.push(`p6_closing_brackets_mended (${stageName}, ${j.seat}): ${mendedFirst.oldTail} -> ${mendedFirst.newTail}`);
            }
            if (!truncated && (!p6Obj || !parseP6AuditReply(p6Obj))) {
              const retryOutOfTime = Boolean(stepDeadlineMs && Date.now() >= stepDeadlineMs - 30_000);
              if (!retryOutOfTime) {
                const retryT0 = Date.now();
                try {
                  const retryRes = await transports.llm.call({
                    stage: `${stageName}_JSON_RETRY`,
                    seat: `p6_${readerTag.toLowerCase()}_${j.seat}`,
                    fam,
                    model,
                    max_tokens: 64000,
                    timeout_ms: PANEL_CALL_TIMEOUT_MS,
                    stepDeadlineMs,
                    ...(fam === 'zai' ? { stream: true } : {}),
                    messages: [
                      ...p6Messages,
                      { role: 'assistant', content: rawText },
                      {
                        role: 'user',
                        content: 'Return valid JSON only: the previous reply did not parse.',
                      },
                    ],
                  });
                  addedCosts.push(
                    toCallCostEntry(`${stageName}_JSON_RETRY`, `p6_${readerTag.toLowerCase()}_${j.seat}`, model, retryRes),
                  );
                  const retryRaw = String(retryRes.text || '');
                  const retryFr = retryRes.finish_reason ?? retryRes.normalized_finish_reason ?? null;
                  const retryTrunc = retryFr === 'length' || retryFr === 'max_tokens' || retryFr === 'MAX_TOKENS';
                  const retryMended = !retryTrunc ? mendTrailingClosingBrackets(retryRaw) : null;
                  const retryObj = retryTrunc ? null : (extractDashboardJsonObject(retryRaw) ?? retryMended?.obj ?? null);
                  if (retryMended) {
                    warnings.push(`p6_closing_brackets_mended (${stageName}_JSON_RETRY, ${j.seat}): ${retryMended.oldTail} -> ${retryMended.newTail}`);
                  }
                  if (retryObj && parseP6AuditReply(retryObj)) {
                    rawText = retryRaw;
                    fr = retryFr;
                    truncated = retryTrunc;
                    p6Obj = retryObj;
                  }
                } catch (retryErr) {
                  const retryMsg = retryErr instanceof Error ? retryErr.message : String(retryErr);
                  addedCosts.push(
                    toFailedCallCostEntry(
                      `${stageName}_JSON_RETRY`,
                      `p6_${readerTag.toLowerCase()}_${j.seat}`,
                      model,
                      Date.now() - retryT0,
                      retryMsg,
                    ),
                  );
                }
              }
            }
            let droppedNoLayers = false;
            const said: Pick<AuditReaderSaid, 'obj' | 'noLayers' | 'late'> = { obj: p6Obj, noLayers: [], late: [] };
            if (p6Obj && readersLayersRuleEnabled()) {
              let noLayers = listDecisionsWithoutLayers(p6Obj);
              if (leftOutLayersConsequenceEnabled() && noLayers.length > 0) {
                let p6SendBackFailed = false;
                const outOfTime = Boolean(stepDeadlineMs && Date.now() >= stepDeadlineMs - 30_000);
                if (outOfTime) {
                  p6SendBackFailed = true;
                } else {
                  const sbT0 = Date.now();
                  try {
                    const sbRes = await transports.llm.call({
                      stage: `${stageName}_LAYERS_SENDBACK`,
                      seat: `p6_${readerTag.toLowerCase()}_${j.seat}`,
                      fam,
                      model,
                      max_tokens: 64000,
                      timeout_ms: PANEL_CALL_TIMEOUT_MS,
                      stepDeadlineMs,
                      ...(fam === 'zai' ? { stream: true } : {}),
                      messages: [
                        ...p6Messages,
                        { role: 'assistant', content: rawText },
                        { role: 'user', content: buildLayersSendBackPrompt(noLayers) + blankLayersLine(p6Obj, noLayers) },
                      ],
                    });
                    addedCosts.push(
                      toCallCostEntry(`${stageName}_LAYERS_SENDBACK`, `p6_${readerTag.toLowerCase()}_${j.seat}`, model, sbRes),
                    );
                    const sbFr = sbRes.finish_reason ?? sbRes.normalized_finish_reason ?? null;
                    const sbTrunc = sbFr === 'length' || sbFr === 'max_tokens' || sbFr === 'MAX_TOKENS';
                    const sbObj = sbTrunc ? null : extractDashboardJsonObject(String(sbRes.text || ''));
                    if (!sbObj) {
                      p6SendBackFailed = true;
                    } else {
                      const merged = mergeLayersSendBackReply(p6Obj, sbObj, noLayers);
                      said.late = auditStatementsOnlyInSendBack(p6Obj, sbObj);
                      p6Obj = merged.mergedObj;
                      said.obj = p6Obj;
                      noLayers = merged.stillMissingIds;
                    }
                  } catch (sbErr) {
                    const sbMsg = sbErr instanceof Error ? sbErr.message : String(sbErr);
                    addedCosts.push(
                      toFailedCallCostEntry(
                        `${stageName}_LAYERS_SENDBACK`,
                        `p6_${readerTag.toLowerCase()}_${j.seat}`,
                        model,
                        Date.now() - sbT0,
                        sbMsg,
                      ),
                    );
                    p6SendBackFailed = true;
                  }
                }
                if (noLayers.length > 0) {
                  droppedNoLayers = true;
                  said.noLayers = noLayers;
                  const missingSet = new Set(noLayers);
                  const sanitized: Record<string, unknown> = { ...p6Obj };
                  if (Array.isArray(sanitized.items)) {
                    sanitized.items = sanitized.items.filter((_, idx) => !missingSet.has(`items[${idx}]`));
                  }
                  if (Array.isArray(sanitized.violations)) {
                    sanitized.violations = sanitized.violations.filter((_, idx) => !missingSet.has(`violations[${idx}]`));
                  }
                  for (const fk of ['unequal', 'outside', 'taken_as_given'] as const) {
                    if (missingSet.has(fk)) sanitized[fk] = 'NO';
                  }
                  p6Obj = sanitized;
                  if (p6SendBackFailed) {
                    warnings.push(
                      `LAYERS RULE (${stageName}, ${j.seat}): HELD: SEND-BACK CALL FAILED on ${noLayers.join(', ')}.`,
                    );
                    readingNotes.push(`P6 AUDIT (${j.seat}, ${readerTag}): NOT COMPLETE.`);
                  } else {
                    warnings.push(
                      `LAYERS RULE VIOLATION (${stageName}, ${j.seat}): NOT ENTERED: NO LAYERS on ${noLayers.join(', ')}.`,
                    );
                    readingNotes.push(`P6 AUDIT (${j.seat}, ${readerTag}): NOT COMPLETE.`);
                  }
                }
              } else if (noLayers.length > 0) {
                warnings.push(`LAYERS RULE VIOLATION (${stageName}, ${j.seat}): no layers on ${noLayers.join(', ')}.`);
              }
            }
            const parsed = p6Obj ? parseP6AuditReply(p6Obj) : null;
            const parsedOk = Boolean(parsed && !truncated);
            if (!parsedOk) {
              const reason = truncated
                ? `truncated (finish_reason=${String(fr)})`
                : p6Obj && (!Array.isArray(p6Obj.items) || p6Obj.items.length === 0)
                  ? `missing or empty items list in P6 JSON (finish_reason=${String(fr ?? 'none')})`
                  : `unparseable JSON (finish_reason=${String(fr ?? 'none')})`;
              warnings.push(`P6 ${readerTag} audit incomplete for ${j.seat}: ${reason}`);
              readingNotes.push(`P6 AUDIT (${j.seat}, ${readerTag}): NOT COMPLETE (${reason}).`);
            }
            return {
              parsed: parsedOk ? parsed : null,
              droppedNoLayers,
              said,
              audit: {
                model,
                finish_reason: fr,
                parsed_ok: parsedOk,
                truncated,
                raw_text: rawText,
                error: parsedOk
                  ? null
                  : truncated
                    ? `Truncated output (finish_reason=${String(fr)})`
                    : p6Obj && (!Array.isArray(p6Obj.items) || p6Obj.items.length === 0)
                      ? 'Missing or empty items list in P6 JSON'
                      : 'Unparseable P6 JSON',
                elapsed_ms: elapsedMs,
              },
            };
          } catch (err) {
            const elapsedMs = Date.now() - rT0;
            const msg = err instanceof Error ? err.message : String(err);
            addedCosts.push(
              toFailedCallCostEntry(stageName, `p6_${readerTag.toLowerCase()}_${j.seat}`, model, elapsedMs, msg),
            );
            warnings.push(`P6 ${readerTag} audit failed for ${j.seat}: ${msg.slice(0, 160)}`);
            readingNotes.push(`P6 AUDIT (${j.seat}, ${readerTag}): NOT COMPLETE (error: ${msg.slice(0, 160)}).`);
            return {
              parsed: null,
              droppedNoLayers: false,
              said: { obj: null, noLayers: [], late: [] },
              audit: {
                model,
                finish_reason: 'error',
                parsed_ok: false,
                truncated: false,
                raw_text: '',
                error: msg.slice(0, 300),
                elapsed_ms: elapsedMs,
              },
            };
          }
        };

        const [glmRes, lunaRes] = await Promise.all([
          runP6Reader('GLM', dashCfg.adminModel, dashCfg.adminFam),
          runP6Reader('LUNA', dashCfg.backupModel, dashCfg.backupFam),
        ]);
        // WALL-17702 A.4: when either P6 reader had findings dropped/held for missing layers,
        // mark p6Complete=false so the page prints NOT CHECKED instead of VIOLATIONS: 0
        // (while keeping code-proved violations in mergedViols).
        p6Complete =
          glmRes.audit.parsed_ok &&
          lunaRes.audit.parsed_ok &&
          !glmRes.droppedNoLayers &&
          !lunaRes.droppedNoLayers;
        p6AuditRecords[j.seat] = {
          glm: glmRes.audit,
          luna: lunaRes.audit,
          complete: p6Complete,
        };
        const glmTag = !glmRes.audit.parsed_ok
          ? glmRes.audit.truncated
            ? 'TRUNCATED'
            : 'FAILED'
          : glmRes.droppedNoLayers
            ? 'NO_LAYERS_INCOMPLETE'
            : 'OK';
        const lunaTag = !lunaRes.audit.parsed_ok
          ? lunaRes.audit.truncated
            ? 'TRUNCATED'
            : 'FAILED'
          : lunaRes.droppedNoLayers
            ? 'NO_LAYERS_INCOMPLETE'
            : 'OK';
        p6StatusDetail = `GLM=${glmTag}, LUNA=${lunaTag}`;
        const judgeReplyCorpus = [
          JSON.stringify(sealedStmt),
          JSON.stringify(j.verdict_ledger),
          j.raw_text || '',
          j.step2_retry_raw_text || '',
        ].join('\n');
        const pageItems = collectPageNumberedItems(cp.bad_testimony_dashboard).all_items;
        const fates: P6MatchFate[] = [];
        const secondFates: P6MatchFate[] = [];
        const rawP6Viols = matchDualP6Violations({
          seat: j.seat,
          glm: glmRes.parsed,
          luna: lunaRes.parsed,
          commitmentsText,
          judgeReplyText: judgeReplyCorpus,
          sealedStatement: sealedStmt,
          pageItems,
          startNum: codeViols.length + 1,
          fates,
          secondFates,
        });
        // B-5c (Draft 11 L336): deduplicate P6 reading violations against code-proved violations.
        p6Viols = dedupP6AgainstCodeViolations(rawP6Viols, codeViols);
        // Issue 9 (Wall 20397): what became of each violation that either reader named.
        const saidBy = (reader: AuditReaderTag, res: typeof glmRes): AuditReaderSaid => ({
          reader,
          name: displayModelName(res.audit.model),
          taken: res.parsed,
          lost: res.audit.truncated ? 'it was cut off at its limit' : res.audit.error,
          ...res.said,
        });
        p6AuditRecords[j.seat].account = buildAuditAccount({
          glm: saidBy('GLM', glmRes),
          luna: saidBy('LUNA', lunaRes),
          fates,
          secondFates,
          codeViolations: codeViols,
          sentP6: p6Viols,
          sealedStatement: sealedStmt,
          pageItems,
        });
      }

      alreadyAudited.add(j.seat);
      const mergedViols = [...codeViols, ...p6Viols].map((v, idx) => ({ ...v, num: idx + 1 }));
      violMap[j.seat] = mergedViols;
      addedLogs.push({
        run_token: cp.run_token,
        seat: j.seat,
        seat_role: 'panel',
        judge_model: j.api_model,
        kind: 'enforcer_check',
        rule: 'P6-VIOLATION-AUDIT',
        item: p6Complete ? `${mergedViols.length}_VIOLATIONS` : 'P6_NOT_CHECKED',
        cure_status: !p6Complete ? 'NOT_CHECKED' : mergedViols.length === 0 ? 'PASS' : 'RECORDED',
        cure_reason: !p6Complete
          ? `P6 NOT CHECKED (${p6StatusDetail}); Code-proved=${codeViols.length}, P6 dual-reader=${p6Viols.length}`
          : `Code-proved=${codeViols.length}, P6 dual-reader=${p6Viols.length}`,
        at: new Date().toISOString(),
      });
      return { ...j, phase2_violations: mergedViols };
    }),
  );

  const hasRemainingP6Seats = willCallLlmP6 && seated.some(j => !alreadyAudited.has(j.seat));
  // DEFECT-SLICE-B-3: route to PANEL_V2_VIOLATION_REPLY ONLY for unsettled Call 2 violations
  // (never re-send Call 1 Pass 2 violations a 3rd time!).
  const anyViolations =
    !hasRemainingP6Seats &&
    dashCfg.violationStatementsEnabled &&
    updatedOutcomes.some(
      j => !j.removed && (j.phase2_violations || []).some(v => v.call1_settled !== true),
    );
  const updatedDash: BadTestimonyDashboardState | null = cp.bad_testimony_dashboard
    ? {
        ...cp.bad_testimony_dashboard,
        warnings,
        phase2_reading_notes: readingNotes,
        phase2_judge_violations: violMap,
        phase2_p6_audited_seats: Array.from(alreadyAudited),
        ...(Object.keys(p6AuditRecords).length > 0 ? { phase2_p6_audit_records: p6AuditRecords } : {}),
      }
    : null;

  return {
    ...cp,
    ...(updatedDash ? { bad_testimony_dashboard: updatedDash } : {}),
    panel_judgments: updatedOutcomes,
    call_costs: [...cp.call_costs, ...addedCosts],
    enforcer_log: [...cp.enforcer_log, ...addedLogs],
    stage_cursor: hasRemainingP6Seats
      ? 'PANEL_P6_AUDIT'
      : anyViolations
        ? 'PANEL_V2_VIOLATION_REPLY'
        : afterP6Next,
  };
}

/**
 * Draft 11 Slice (b): dedicated checkpointed `PANEL_V2_VIOLATION_REPLY` stage (`V2` - 2nd & final
 * send-back for Call 2). Sends each judge's `V1` statements of violation once, parses answers and
 * any valid grade corrections (leaving earlier grades intact if a correction is unreadable/invalid),
 * updates `judge_action` on every violation, re-derives seat outcome, and advances cleanly.
 */
/**
 * Rev 2 Items 5(c) & 6(a)(b)(c): shared V2 reply application helper for BOTH panel and alternate judges.
 * - (c) Filters incoming updates strictly to items charged by `activeCall2Viols` (NEVER mutates uncharged items!).
 * - (a) Validates EACH charged item update incrementally against `validateJudgeLedger` (accepts valid sibling
 *       fixes individually into `workingLedger` while rejecting only broken items!).
 * - (b) Marks `CORRECTED IT` ONLY on each violation whose own charged item/slot actually landed!
 */
async function applyV2ViolationReplyToSeat(
  cp: DebateCheckpoint,
  j: JudgeSeatOutcome,
  activeCall2Viols: Phase2ViolationStatement[],
  settledCall1Viols: Phase2ViolationStatement[],
  rawReply: string,
  threadAfter: Array<{ role: string; content: string }>,
  transports: OrchestratorTransports,
  costs: CallCostEntry[],
  stepDeadlineMs?: number,
): Promise<{
  updatedLedger: VerdictLedger;
  updatedViols: Phase2ViolationStatement[];
  parsedAnsCount: number;
  derived: ReturnType<typeof deriveSeatOutcome>;
  rendered: string;
}> {
  const dashCfg = resolveBadTestimonyDashboardConfig(cp.request?.bad_testimony_dashboard);
  const phase2Active = isPhase2JudgesActive(dashCfg);
  const sealedStmt =
    cp.bad_testimony_dashboard?.phase2_sealed_statements?.[j.seat] ||
    j.judge_statement ||
    j.verdict_ledger?.statement ||
    [];

  const parsedV2 = parseJudgeViolationAnswersJson(
    rawReply,
    cp.canonical_checklist,
    dashCfg.violationStatementsEnabled,
  );
  const parsedAns = parsedV2?.violation_answers || [];
  const ansByNum = new Map(parsedAns.map(a => [a.num, a]));

  const normLinkTargetId = (s: string): string =>
    String(s || '')
      .trim()
      .toUpperCase()
      .replace(/^LINK\s+/i, '')
      .trim();

  const chargedTargetsForViolation = (v: Phase2ViolationStatement): { ids: Set<string>; stmtSlots: Set<string> } => {
    const ids = new Set<string>();
    const stmtSlots = new Set<string>();
    const rawId = String(v.item_id || '').trim().toUpperCase();
    if (rawId) {
      if (rawId.includes('_VS_')) {
        for (const part of rawId.split('_VS_')) {
          const pTrim = part.trim();
          const pNorm = normLinkTargetId(pTrim);
          if (pTrim) ids.add(pTrim);
          if (pNorm) ids.add(pNorm);
        }
        stmtSlots.add('DEFENDER|WEAKEST');
        stmtSlots.add('CHALLENGER|WEAKEST');
      } else {
        const slotM = rawId.match(/^(DEFENDER|CHALLENGER)[_:\s]+(STRONGEST|WEAKEST)$/);
        if (slotM) {
          stmtSlots.add(`${slotM[1]}|${slotM[2]}`);
          const matchedPt = sealedStmt.find(s => s.side === slotM[1] && s.point === slotM[2]);
          if (matchedPt?.id) {
            const mNorm = normLinkTargetId(matchedPt.id);
            ids.add(matchedPt.id.trim().toUpperCase());
            if (mNorm) ids.add(mNorm);
          }
        } else {
          const normId = normLinkTargetId(rawId);
          ids.add(rawId);
          if (normId) ids.add(normId);
          for (const st of sealedStmt) {
            if (
              normLinkTargetId(st.id || '') === normId ||
              normLinkTargetId(st.against || '') === normId
            ) {
              stmtSlots.add(`${st.side}|${st.point}`);
            }
          }
        }
      }
    }
    if (v.kind === 'unequal' || v.kind === 'one_fault_two_measures') {
      for (const st of sealedStmt) {
        if (st.point === 'WEAKEST') {
          stmtSlots.add(`${st.side}|WEAKEST`);
          if (st.id) {
            const sNorm = normLinkTargetId(st.id);
            ids.add(st.id.trim().toUpperCase());
            if (sNorm) ids.add(sNorm);
          }
        }
      }
    }
    return { ids, stmtSlots };
  };

  const allChargedIds = new Set<string>();
  const allChargedStmtSlots = new Set<string>();
  for (const v of activeCall2Viols) {
    const t = chargedTargetsForViolation(v);
    for (const id of t.ids) allChargedIds.add(id);
    for (const sk of t.stmtSlots) allChargedStmtSlots.add(sk);
  }

  const cloneLedger = (src: VerdictLedger): VerdictLedger => ({
    ...src,
    links: src.links.map(l => ({ ...l })),
    answer_checks: src.answer_checks.map(a => ({
      ...a,
      ...(a.rows_answered ? { rows_answered: a.rows_answered.map(r => ({ ...r, rows: [...r.rows] })) } : {}),
      ...(a.weigh_first_lacks ? { weigh_first_lacks: [...a.weigh_first_lacks] } : {}),
    })),
    collisions: src.collisions.map(c => ({
      ...c,
      ...(c.meanings ? { meanings: c.meanings.map(m => ({ ...m, ...(m.laid ? { laid: [...m.laid] } : {}) })) } : {}),
      ...(c.rows_answered ? { rows_answered: c.rows_answered.map(r => ({ ...r, rows: [...r.rows] })) } : {}),
      ...(c.weigh_first_lacks ? { weigh_first_lacks: [...c.weigh_first_lacks] } : {}),
    })),
    ...(src.concede_answers ? { concede_answers: src.concede_answers.map(ca => ({ ...ca })) } : {}),
    ...(src.statement_answers ? { statement_answers: src.statement_answers.map(sa => ({ ...sa })) } : {}),
  });

  let workingLedger: VerdictLedger = cloneLedger(j.verdict_ledger!);
  const landedIds = new Set<string>();
  const landedStmtSlots = new Set<string>();
  let remainingStep2Keys: string[] = [];

  // Filter incoming updates strictly to charged items (Item 6c)
  const chargedLinks = (parsedV2?.links || []).filter(item => {
    const idUp = normLinkTargetId(item.id);
    return Boolean(idUp && item.status !== 'UNREADABLE' && allChargedIds.has(idUp));
  });
  const chargedAnsChecks = (parsedV2?.answer_checks || []).filter(item => {
    const idUp = normLinkTargetId(item.id);
    return Boolean(idUp && item.grade !== 'UNREADABLE' && allChargedIds.has(idUp));
  });
  const chargedCollisions = (parsedV2?.collisions || []).filter(item => {
    const idUp = normLinkTargetId(item.id);
    return Boolean(idUp && item.grade !== 'UNREADABLE' && allChargedIds.has(idUp));
  });
  const { answers: chargedConcedes } = await checkOverrides({
    cp,
    dash: cp.bad_testimony_dashboard,
    answers: (parsedV2?.concede_answers || []).filter(ca => {
      const idUp = normLinkTargetId(ca?.id);
      return Boolean(idUp && allChargedIds.has(idUp));
    }),
    before: j.verdict_ledger?.concede_answers,
    role: 'judge',
    model: j.api_model,
    stage: 'PANEL_V2_VIOLATION_REPLY',
    transports,
    costs,
    stepDeadlineMs,
  });
  const chargedStmtAns = (parsedV2?.statement_answers || []).filter(sa => {
    const sk = `${sa.side}|${sa.point}`;
    const idUp = normLinkTargetId(sa.id || '');
    return allChargedStmtSlots.has(sk) || (Boolean(idUp) && allChargedIds.has(idUp));
  });

  const hasAnyCandidate =
    chargedLinks.length > 0 ||
    chargedAnsChecks.length > 0 ||
    chargedCollisions.length > 0 ||
    chargedConcedes.length > 0 ||
    chargedStmtAns.length > 0;

  if (hasAnyCandidate) {
    const hydrationProbe: VerdictLedger = {
      links: [...workingLedger.links, ...chargedLinks],
      answer_checks: [...workingLedger.answer_checks, ...chargedAnsChecks],
      collisions: [...workingLedger.collisions, ...chargedCollisions],
      concede_answers: [...(workingLedger.concede_answers || []), ...chargedConcedes],
      statement_answers: [...(workingLedger.statement_answers || []), ...chargedStmtAns],
    };
    const hydrated = await hydrateWaveBjKjvMap(cp, [hydrationProbe], transports);
    const kjvCheck = buildWaveBjKjvCheckFn(cp, hydrated);
    const valOpts = {
      checkStandsKjv: phase2Active,
      requireAllChecklistItems: true,
      kjvTextByRef: hydrated.kjvMap,
    };

    const tryAcceptUpdate = (
      mutator: (cand: VerdictLedger) => boolean,
      onAccepted: () => void,
      extraValidCheck?: (cand: VerdictLedger) => boolean,
    ): void => {
      const baseVal = validateJudgeLedger(workingLedger, cp.rounds, kjvCheck, cp.canonical_checklist, valOpts);
      const baseKeys = new Set(baseVal.defects.map(d => `${d.item_id.toUpperCase()}|${d.code}`));
      const trial = cloneLedger(workingLedger);
      const changed = mutator(trial);
      if (!changed) return;
      const trialVal = validateJudgeLedger(trial, cp.rounds, kjvCheck, cp.canonical_checklist, valOpts);
      const newDefects = trialVal.defects.filter(
        d => !isWeighFirstFormDefect(d) && !pressStandsAsCast(d, workingLedger, trial) && !baseKeys.has(`${d.item_id.toUpperCase()}|${d.code}`),
      );
      if (newDefects.length === 0 && (!extraValidCheck || extraValidCheck(trial))) {
        stampUnresolvedWeighFirstLacks(trial, trialVal.defects);
        workingLedger = trial;
        onAccepted();
      }
    };

    for (const item of chargedLinks) {
      const idUp = normLinkTargetId(item.id);
      tryAcceptUpdate(
        cand => {
          const target = cand.links.find(l => normLinkTargetId(l.id) === idUp);
          if (!target) return false;
          const changed =
            target.status !== item.status ||
            (Boolean(item.reason) && item.reason !== target.reason) ||
            (Boolean(item.same_as) && item.same_as !== target.same_as) ||
            (Boolean(item.same_as_ck_quote) && item.same_as_ck_quote !== target.same_as_ck_quote) ||
            (Boolean(item.same_as_link_quote) && item.same_as_link_quote !== target.same_as_link_quote) ||
            (Boolean(item.layers) && JSON.stringify(item.layers) !== JSON.stringify(target.layers));
          if (!changed) return false;
          clearStaleGradeWordsOnChange('link', target as unknown as Record<string, unknown>, target.status, item.status);
          target.status = item.status;
          if (item.reason) target.reason = item.reason;
          if (item.same_as) target.same_as = item.same_as;
          if (item.same_as_ck_quote) target.same_as_ck_quote = item.same_as_ck_quote;
          if (item.same_as_link_quote) target.same_as_link_quote = item.same_as_link_quote;
          if (item.layers) target.layers = item.layers;
          return true;
        },
        () => landedIds.add(idUp),
      );
    }

    for (const item of chargedAnsChecks) {
      const idUp = normLinkTargetId(item.id);
      tryAcceptUpdate(
        cand => {
          const target = cand.answer_checks.find(a => normLinkTargetId(a.id) === idUp);
          if (!target) return false;
          const changed =
            target.grade !== item.grade ||
            (item.quoted_answer !== undefined && item.quoted_answer !== target.quoted_answer) ||
            (item.rows_answered !== undefined && JSON.stringify(item.rows_answered) !== JSON.stringify(target.rows_answered)) ||
            (item.missed_half !== undefined && item.missed_half !== target.missed_half) ||
            (Boolean(item.layers) && JSON.stringify(item.layers) !== JSON.stringify(target.layers));
          if (!changed) return false;
          if (answerCheckConditionEnabled() && target.grade !== item.grade && !(needsNoLayers('answer_check', item.grade) ? decisionIsGrounded('answer_check', item.grade, item.layers) : hasFourValidLayers(item.layers))) return false; // a statement left out here is asked for in the layers send-back that follows
          const same = target.grade === item.grade;
          clearStaleGradeWordsOnChange('answer_check', target as unknown as Record<string, unknown>, target.grade, item.grade);
          target.grade = item.grade;
          if (item.quoted_answer !== undefined) target.quoted_answer = item.quoted_answer;
          if (item.grade === 'MISSES') {
            if (item.rows_answered && item.rows_answered.length > 0) {
              target.rows_answered = item.rows_answered.map(e => ({ ...e, rows: [...e.rows] }));
            } else {
              delete target.rows_answered;
            }
            if (item.missed_half && item.missed_half.trim()) target.missed_half = item.missed_half.trim();
            else delete target.missed_half;
            delete target.weigh_first_lacks;
          } else {
            delete target.rows_answered;
            delete target.missed_half;
            delete target.weigh_first_lacks;
          }
          const joined = same ? groundKept(target.layers, item.layers, item) : item.layers; // rows may be given with no layers beside them
          if (joined) target.layers = joined;
          return true;
        },
        () => landedIds.add(idUp),
      );
    }

    for (const item of chargedCollisions) {
      const idUp = normLinkTargetId(item.id);
      tryAcceptUpdate(
        cand => {
          const target = cand.collisions.find(c => normLinkTargetId(c.id) === idUp);
          if (!target) return false;
          const changed =
            target.grade !== item.grade ||
            (Boolean(item.pressed_verse) && item.pressed_verse !== target.pressed_verse) ||
            (item.quoted_answer !== undefined && item.quoted_answer !== target.quoted_answer) ||
            (Boolean(item.why_not_fit) && item.why_not_fit !== target.why_not_fit) ||
            (item.meanings !== undefined && JSON.stringify(item.meanings) !== JSON.stringify(target.meanings)) ||
            (item.both_agree !== undefined && item.both_agree !== target.both_agree) ||
            (item.rows_answered !== undefined && JSON.stringify(item.rows_answered) !== JSON.stringify(target.rows_answered)) ||
            (Boolean(item.reason) && item.reason !== target.reason) ||
            (Boolean(item.layers) && JSON.stringify(item.layers) !== JSON.stringify(target.layers));
          if (!changed) return false;
          const same = target.grade === item.grade;
          clearStaleGradeWordsOnChange('collision', target as unknown as Record<string, unknown>, target.grade, item.grade);
          target.grade = item.grade;
          if (item.meanings && item.meanings.length > 0) {
            target.meanings = item.meanings.map(m => ({ ...m, ...(m.laid ? { laid: [...m.laid] } : {}) }));
          }
          if (item.both_agree && item.both_agree.trim()) target.both_agree = item.both_agree.trim();
          else if (item.meanings && item.meanings.length > 0) delete target.both_agree;
          if (item.rows_answered && item.rows_answered.length > 0) {
            target.rows_answered = item.rows_answered.map(e => ({ ...e, rows: [...e.rows] }));
          } else if (item.grade !== 'DEFENDER_LINK_BROKEN' && item.grade !== 'CHALLENGER_LINK_BROKEN') {
            delete target.rows_answered;
          }
          delete target.weigh_first_lacks;
          if (item.grade === 'DEFENDER_LINK_BROKEN' || item.grade === 'CHALLENGER_LINK_BROKEN') {
            if (item.pressed_verse) target.pressed_verse = item.pressed_verse;
            if (item.quoted_answer !== undefined) target.quoted_answer = item.quoted_answer;
            if (item.why_not_fit) target.why_not_fit = item.why_not_fit;
          } else {
            delete target.pressed_verse;
            delete target.quoted_answer;
            delete target.why_not_fit;
          }
          if (item.reason) target.reason = item.reason;
          const joined = same ? groundKept(target.layers, item.layers, item) : item.layers;
          if (joined) target.layers = joined;
          return true;
        },
        () => landedIds.add(idUp),
      );
    }

    for (const ca of chargedConcedes) {
      const idUp = normLinkTargetId(ca.id);
      tryAcceptUpdate(
        cand => {
          const merged = new Map((cand.concede_answers || []).map(x => [normLinkTargetId(x.id), x]));
          if (JSON.stringify(merged.get(idUp)) === JSON.stringify(ca)) return false;
          merged.set(idUp, { ...ca, id: merged.get(idUp)?.id ?? idUp });
          cand.concede_answers = Array.from(merged.values());
          return true;
        },
        () => landedIds.add(idUp),
        cand => {
          const ly = ca.layers;
          const lc =
            (ly?.l1?.trim() ? 1 : 0) +
            (ly?.l2?.trim() && ly.l2.trim().toUpperCase() !== 'NOT LAID' ? 1 : 0) +
            (ly?.l3?.trim() ? 1 : 0);
          if (!ly?.l1?.trim() || !ly?.l4?.trim() || lc < 2 || layersLeftBlank(ly).length > 0 || ly.l4.trim().length > JUDGE_L4_MAX_CHARS) return false;
          if (dashCfg.concedeByCountEnabled && (cp.bad_testimony_dashboard?.phase2_entered_conceded?.length || 0) > 0) {
            const judgeAck =
              cp.bad_testimony_dashboard?.phase2_judge_acknowledgments?.[j.seat] ||
              j.phase2_call1_ack ||
              cand.dashboard_acknowledgment ||
              [];
            const cv = concedeAnswersCheck(cp, 
              cand.concede_answers,
              judgeAck,
              cp.bad_testimony_dashboard?.phase2_entered_conceded || [],
              cp.bad_testimony_dashboard?.phase2_ledger,
              cp.bad_testimony_dashboard,
              'judge',
            );
            if (cv.defects.some(d => normLinkTargetId(d.link_id) === idUp)) return false;
          }
          return true;
        },
      );
    }

    for (const sa of chargedStmtAns) {
      const sk = `${sa.side}|${sa.point}`;
      const idUp = normLinkTargetId(sa.id || '');
      tryAcceptUpdate(
        cand => {
          const merged = new Map((cand.statement_answers || []).map(x => [`${x.side}|${x.point}`, x]));
          if (JSON.stringify(merged.get(sk)) === JSON.stringify(sa)) return false;
          merged.set(sk, sa);
          cand.statement_answers = Array.from(merged.values());
          return true;
        },
        () => {
          landedStmtSlots.add(sk);
          if (idUp) landedIds.add(idUp);
        },
        () => {
          const ly = sa.layers;
          const lc =
            (ly?.l1?.trim() ? 1 : 0) +
            (ly?.l2?.trim() && ly.l2.trim().toUpperCase() !== 'NOT LAID' ? 1 : 0) +
            (ly?.l3?.trim() ? 1 : 0);
          return Boolean(sa.id && sa.grade && ly?.l1?.trim() && ly?.l4?.trim() && lc >= 2 && ly.l4.trim().length <= JUDGE_L4_MAX_CHARS);
        },
      );
    }
    remainingStep2Keys = validateJudgeLedger(
      workingLedger,
      cp.rounds,
      kjvCheck,
      cp.canonical_checklist,
      valOpts,
    ).defects.map(d => `step2_${d.code.toLowerCase()}|${d.item_id.toUpperCase()}`);
  }

  // A violation is corrected or taken back only where the same check no longer finds it.
  const recheckKey = (v: Phase2ViolationStatement): string => `${v.kind}|${String(v.item_id || '').toUpperCase()}`;
  const stillStanding = new Set([
    ...remainingStep2Keys,
    ...checkJudgeCodeViolations({
      seat: j.seat,
      ledger: workingLedger,
      sealedStatement: sealedStmt,
      enteredConcededLinks: dashCfg.concedeByCountEnabled
        ? cp.bad_testimony_dashboard?.phase2_entered_conceded || []
        : [],
      rounds: cp.rounds,
    }).map(recheckKey),
  ]);
  workingLedger = withResultStatementAfter(j.verdict_ledger!, workingLedger, resultStatementOf(parseWaveBjJsonObject(rawReply)));

  // Item 6(b): set CORRECTED IT ONLY when THIS violation's charged item/slot actually landed!
  const updatedCall2Viols: Phase2ViolationStatement[] = activeCall2Viols.map(v => {
    const a = ansByNum.get(v.num);
    const targets = chargedTargetsForViolation(v);
    const thisViolCorrected =
      !stillStanding.has(recheckKey(v)) &&
      (Array.from(targets.ids).some(id => landedIds.has(id)) ||
        Array.from(targets.stmtSlots).some(sk => landedStmtSlots.has(sk)));
    if (!a) {
      // The judge changed its sheet and left the answer list empty: the change itself is the answer.
      return { ...v, judge_action: thisViolCorrected ? 'CORRECTED IT' : 'DID NOT ANSWER' };
    }
    if (a.answer === 'CORRECTED') {
      return {
        ...v,
        judge_action: thisViolCorrected ? 'CORRECTED IT' : a.words.trim() ? 'ANSWERED' : 'DID NOT ANSWER',
        judge_answer_words: a.words || undefined,
      };
    }
    if (a.answer === 'TAKEN BACK') {
      return {
        ...v,
        judge_action: takenBackWordsQuoteRecord(a.words, cp.rounds) ||
          (landedStmtSlots.size > 0 && v.kind === 'statement_fault_grade_mismatch' && !stillStanding.has(recheckKey(v)))
          ? 'TOOK BACK ITS POINT'
          : a.words.trim() ? 'ANSWERED' : 'DID NOT ANSWER',
        judge_answer_words: a.words || undefined,
      };
    }
    if (a.words.trim()) {
      return {
        ...v,
        judge_action: 'ANSWERED',
        judge_answer_words: a.words.trim(),
      };
    }
    return { ...v, judge_action: 'DID NOT ANSWER' };
  });

  const updatedViols: Phase2ViolationStatement[] = [...settledCall1Viols, ...updatedCall2Viols];
  const derived = deriveSeatOutcome(workingLedger, buildWaveBjDeriveSeatOptions(cp, workingLedger));
  const rendered = renderSeatLedgerWithPhase2Extras(
    cp,
    j.seat,
    workingLedger,
    derived,
    undefined,
    undefined,
    j.phase2_call1_sendback_pass,
  );
  void threadAfter;
  return {
    updatedLedger: workingLedger,
    updatedViols,
    parsedAnsCount: parsedAns.length,
    derived,
    rendered,
  };
}

export async function stagePanelV2ViolationReply(
  cp: DebateCheckpoint,
  transports: OrchestratorTransports,
): Promise<DebateCheckpoint> {
  const dashCfg = resolveBadTestimonyDashboardConfig(cp.request?.bad_testimony_dashboard);
  const nextStage = nextStageBeforeEnforcers(cp, cp.panel_judgments);
  if (!dashCfg.violationStatementsEnabled) {
    return { ...cp, stage_cursor: nextStage };
  }

  const stepDeadlineMs = Date.now() + PANEL_RESERVE_SUB_STEP_BUDGET_MS;
  const addedCosts: CallCostEntry[] = [];
  const addedLogs: EnforcerLogEntry[] = [];
  const violMap: Record<string, Phase2ViolationStatement[]> = {
    ...(cp.bad_testimony_dashboard?.phase2_judge_violations || {}),
  };

  const updatedOutcomes = await Promise.all(
    cp.panel_judgments.map(async j => {
      if (j.removed || !j.verdict_ledger) return j;
      const viols = violMap[j.seat] || j.phase2_violations || [];
      // DEFECT-SLICE-B-3: never re-send already-settled Call 1 Pass 2 violations in Call 2 V2!
      const settledCall1Viols = viols.filter(v => v.call1_settled === true);
      const activeCall2Viols = viols.filter(v => v.call1_settled !== true);
      if (activeCall2Viols.length === 0) return j;

      const seatCfg = findSeatConfig(cp, j.seat) || {
        seat: j.seat,
        fam: j.fam,
        api_model: j.api_model,
      };
      const n5Active = dashCfg.violationStatementsEnabled && dashCfg.statementHeldAgainstGradesEnabled;
      const baseThread = Array.isArray(j.conversation_messages) ? [...j.conversation_messages] : [];
      const prompt = buildPhase2ViolationSendBackPrompt(activeCall2Viols, 2, n5Active, dashCfg);
      const t0 = Date.now();
      let rawReply = '';
      let threadAfter = baseThread;
      let callFailed = false;
      let notReached: Phase2ViolationStatement[] = [];
      let callErrMsg = '';

      try {
        const got = await callInParts({
          llm: transports.llm,
          req: {
            stage: 'PANEL_V2_VIOLATION_REPLY',
            seat: j.seat,
            fam: j.fam,
            model: j.api_model,
            max_tokens: seatMaxTokens(seatCfg),
            timeout_ms: PANEL_CALL_TIMEOUT_MS,
            stepDeadlineMs,
            cache_key: `${cp.run_token}:judge:${j.seat}`,
            conv_id: `${cp.run_token}:judge:${j.seat}`,
          },
          base: baseThread,
          parts: inParts(activeCall2Viols, j.api_model, v => String(v.num)),
          promptOf: viols => buildPhase2ViolationSendBackPrompt(viols, 2, n5Active, dashCfg),
          parse: parseWaveBjJsonObject,
          costs: addedCosts,
        });
        rawReply = got.text;
        threadAfter = [...baseThread, ...got.turns];
        // The violations of a part that did not come back were never seen by the judge: they are not charged as silence.
        notReached = activeCall2Viols.filter(v => got.error && !got.answered.includes(v));
        if (got.error && got.answered.length === 0) {
          callFailed = true;
          callErrMsg = got.error;
        }
      } catch (err) {
        callFailed = true;
        callErrMsg = err instanceof Error ? err.message : String(err);
        addedCosts.push(toFailedCallCostEntry('PANEL_V2_VIOLATION_REPLY', j.seat, j.api_model, Date.now() - t0, callErrMsg));
      }

      // Rev 2 Item 5(c): NEVER record a transport/LLM error as `DID NOT ANSWER`!
      if (callFailed) {
        const markedViols: Phase2ViolationStatement[] = [
          ...settledCall1Viols,
          ...activeCall2Viols.map(v => ({ ...v, judge_action: 'NOT REACHED (TRANSPORT ERROR)' as const })),
        ];
        violMap[j.seat] = markedViols;
        addedLogs.push({
          run_token: cp.run_token,
          seat: j.seat,
          seat_role: 'panel',
          judge_model: j.api_model,
          kind: 'sendback',
          rule: 'V2-VIOLATION-REPLY',
          item: 'TRANSPORT_ERROR',
          cure_status: 'TRANSPORT_ERROR',
          cure_reason: `V2 transport/LLM error (NOT charged as judge silence): ${callErrMsg.slice(0, 300)}`,
          ...cutEnforcerLogPrompt(prompt),
          at: new Date().toISOString(),
        });
        return { ...j, phase2_violations: markedViols };
      }

      const appliedV2 = await applyV2ViolationReplyToSeat(
        cp,
        j,
        activeCall2Viols.filter(v => !notReached.includes(v)),
        [...settledCall1Viols, ...notReached.map(v => ({ ...v, judge_action: 'NOT REACHED (TRANSPORT ERROR)' as const }))],
        rawReply,
        threadAfter,
        transports,
        addedCosts,
        stepDeadlineMs,
      );
      violMap[j.seat] = appliedV2.updatedViols;

      const sentCall2Count = Math.max(0, activeCall2Viols.length - notReached.length);
      addedLogs.push({
        run_token: cp.run_token,
        seat: j.seat,
        seat_role: 'panel',
        judge_model: j.api_model,
        kind: 'sendback',
        rule: 'V2-VIOLATION-REPLY',
        item: `${sentCall2Count}_VIOLATIONS`,
        cure_status: appliedV2.parsedAnsCount > 0 ? 'REPLIED' : 'NO_ANSWER',
        cure_reason:
          `V2 reply parsed ${appliedV2.parsedAnsCount}/${sentCall2Count} answers` +
          (notReached.length > 0 ? ` (${notReached.length} not reached)` : '') +
          (settledCall1Viols.length > 0 ? ` (${settledCall1Viols.length} prior Call-1 settled)` : '') +
          `; corrected=${appliedV2.updatedViols.filter(v => v.judge_action === 'CORRECTED IT').length}, ` +
          `taken_back=${appliedV2.updatedViols.filter(v => v.judge_action === 'TOOK BACK ITS POINT').length}`,
        ...cutEnforcerLogPrompt(prompt),
        ...wholeLogReply(rawReply),
        at: new Date().toISOString(),
      });

      return {
        ...j,
        raw_text: appliedV2.rendered,
        verdict_tag: appliedV2.derived.verdict_tag,
        framework_verdict: appliedV2.derived.verdict_tag,
        defense_standing: appliedV2.derived.defense_standing,
        challenge_standing: appliedV2.derived.challenge_standing,
        conceded_links: appliedV2.derived.conceded_links,
        challenger_conceded_links: appliedV2.derived.challenger_conceded_links,
        engine_result_word: appliedV2.derived.result_word,
        verdict_ledger: appliedV2.updatedLedger,
        derived_outcome: appliedV2.derived,
        conversation_messages: threadAfter,
        phase2_violations: appliedV2.updatedViols,
      };
    }),
  );

  const updatedDash: BadTestimonyDashboardState | null = cp.bad_testimony_dashboard
    ? { ...cp.bad_testimony_dashboard, phase2_judge_violations: violMap }
    : null;
  return {
    ...cp,
    ...(updatedDash ? { bad_testimony_dashboard: updatedDash } : {}),
    panel_judgments: updatedOutcomes,
    call_costs: [...cp.call_costs, ...addedCosts],
    enforcer_log: [...cp.enforcer_log, ...addedLogs],
    stage_cursor: nextStageBeforeEnforcers(cp, updatedOutcomes),
  };
}

/**
 * Stage 13b (`PANEL_RESERVE_SUB`): dedicated checkpointed Reserve/Alternate substitution stage.
 * Handles 1, 2, OR 3 failed panel slots one substitute candidate per `/api/debate/step` invocation
 * (Wave BJ Hotfix 1 `v0.73.1`), using fixed slot-indexed `slot_outcomes` (zero `splice` corruption),
 * monotonic `tried_seats` exclusion (both failed AND seated substitutes), and full telemetry preservation
 * when the bench exhausts.
 */
export async function stagePanelReserveSub(
  cp: DebateCheckpoint,
  transports: OrchestratorTransports,
): Promise<DebateCheckpoint> {
  if (!cp.seats) throw new Error('PANEL_RESERVE_SUB: seats not resolved');
  const pending = cp.pending_panel_sub;
  if (!pending) {
    throw new Error('PANEL_RESERVE_SUB: missing pending_panel_sub');
  }

  const stageT0 = Date.now();
  const stepDeadlineMs = stageT0 + PANEL_RESERVE_SUB_STEP_BUDGET_MS;
  logSlotProgress(
    'PANEL_RESERVE_SUB',
    pending.failed_seat,
    'start',
    0,
    true,
    `slot=${pending.failed_slot_idx}`,
  );
  const newCosts = [...cp.call_costs];
  const newLogs = [...cp.enforcer_log];
  const updatedPostureExchanges = { ...(cp.posture_exchanges || {}) };
  const updatedPostureAccepted = { ...(cp.posture_accepted || {}) };

  const panelSize = Math.max(cp.seats.judges.length, pending.failed_slot_idx + 1);
  const slotOutcomes: Array<JudgeSeatOutcome | null> =
    Array.isArray(pending.slot_outcomes) && pending.slot_outcomes.length >= panelSize
      ? [...pending.slot_outcomes]
      : (() => {
          const arr: Array<JudgeSeatOutcome | null> = Array.from({ length: panelSize }, () => null);
          const remainingIdxs = new Set<number>([
            pending.failed_slot_idx,
            ...(pending.remaining_failed_slots || []).map(r => r.slot_idx),
          ]);
          let srcIdx = 0;
          for (let i = 0; i < panelSize; i++) {
            if (remainingIdxs.has(i)) continue;
            if (srcIdx < pending.succeeded_outcomes.length) {
              arr[i] = pending.succeeded_outcomes[srcIdx++];
            }
          }
          return arr;
        })();

  const alreadyInPanel = new Set<string>(cp.seats.judges.map(j => j.seat));
  for (const o of slotOutcomes) {
    if (o?.seat) alreadyInPanel.add(o.seat);
  }
  for (const o of pending.succeeded_outcomes || []) {
    if (o?.seat) alreadyInPanel.add(o.seat);
  }
  for (const o of cp.panel_judgments || []) {
    if (o?.seat) alreadyInPanel.add(o.seat);
  }
  if (pending.failed_seat) alreadyInPanel.add(pending.failed_seat);
  for (const rf of pending.remaining_failed_slots || []) {
    if (rf.seat) alreadyInPanel.add(rf.seat);
  }

  const enforcerSeatsUsed = collectEnforcerSeatsUsed(cp);
  const rawCandidates: ModelSeatConfig[] = [
    ...(cp.seats.reserve ? [cp.seats.reserve] : []),
    ...(cp.seats.alternates || []),
  ];
  const seenCandSeats = new Set<string>();
  const subCandidates: ModelSeatConfig[] = [];
  for (const c of rawCandidates) {
    if (!c || !c.seat || seenCandSeats.has(c.seat)) continue;
    seenCandSeats.add(c.seat);
    if (alreadyInPanel.has(c.seat)) continue;
    if (enforcerSeatsUsed.has(c.seat)) continue;
    subCandidates.push(c);
  }

  const triedSeats = new Set<string>(pending.tried_seats || []);
  const rejectedSubs: string[] = [...(pending.rejected_subs || [])];
  const reserveSkipNotes: string[] = [];

  const appendSkipNotes = (excludeSeated?: string): DebateCheckpoint['enforcer_state'] => {
    const prevState = cp.enforcer_state || {
      cec_log: [],
      jcc_log: [],
      acx_log: [],
      press_checks: [],
      m524_vq: [],
      sb_items: [],
      alt_tried: [],
      drv_removed: [],
      review_notes: [],
    };
    const existingAltTried = prevState.alt_tried || [];
    const seenAlt = new Set<string>(
      existingAltTried.map(x => String((x as { seat?: string })?.seat || '').trim()).filter(Boolean),
    );
    const reasonBySeat = new Map<string, string>();
    for (const entry of rejectedSubs) {
      const idx = entry.indexOf(':');
      if (idx > 0) reasonBySeat.set(entry.slice(0, idx), entry.slice(idx + 1));
    }
    const addedAltTried: Array<Record<string, unknown>> = [];
    const nowIso = new Date().toISOString();
    for (const s of triedSeats) {
      if (!s || s === excludeSeated || seenAlt.has(s)) continue;
      seenAlt.add(s);
      addedAltTried.push({
        seat: s,
        stage: 'PANEL_RESERVE_SUB',
        reason: reasonBySeat.get(s) || 'RESERVE_SUB_FAILED',
        at: nowIso,
      });
    }
    if (reserveSkipNotes.length === 0 && addedAltTried.length === 0) return cp.enforcer_state;
    return {
      ...prevState,
      alt_tried: [...existingAltTried, ...addedAltTried],
      review_notes: [...(prevState.review_notes || []), ...reserveSkipNotes],
    };
  };

  const finishWhenBenchExhausted = (
    detailReason: string,
    overrides?: Partial<DebateCheckpoint>,
    excludeSeated?: string,
  ): DebateCheckpoint => {
    const cleanSeats = slotOutcomes.filter((x): x is JudgeSeatOutcome => x !== null && !x.removed);
    const baseMeta = {
      ...((overrides?.panel_meta || cp.panel_meta) || {
        prompts_sent: [],
        panel_effective: [],
        panel_expected: [],
        pass_count: 0,
        alt_needed: false,
        panel_failed: null,
        derived_outcome: null,
      }),
      panel_failed: detailReason,
    };
    // WALL-16036 F2: never proceed to a verdict with <3 panel seats when bench is exhausted;
    // fail cleanly preserving ALL panel_judgments, call_costs, enforcer_log, and salvage telemetry.
    logSlotProgress(
      'PANEL_RESERVE_SUB',
      pending.failed_seat,
      'fail',
      Date.now() - stageT0,
      false,
      `bench_exhausted seated=${cleanSeats.length}`,
    );
    return {
      ...cp,
      ...overrides,
      posture_exchanges: updatedPostureExchanges,
      posture_accepted: updatedPostureAccepted,
      enforcer_state: appendSkipNotes(excludeSeated),
      panel_judgments: cleanSeats,
      pending_panel_sub: null,
      call_costs: newCosts,
      enforcer_log: newLogs,
      panel_meta: { ...baseMeta, alt_needed: true },
      error: detailReason,
      done: true,
      stage_cursor: 'FAILED',
    };
  };

  if (subCandidates.length === 0) {
    return finishWhenBenchExhausted(
      `PANEL_RESERVE_SUB: slot ${pending.failed_slot_idx} (${pending.failed_seat}) failed and no reserve seat is available`,
    );
  }

  // Skip previously tried seats and zero-cost prior posture refusals to select AT MOST ONE
  // untried substitute candidate for this `/api/debate/step` invocation.
  let targetCand: ModelSeatConfig | null = null;
  for (const cand of subCandidates) {
    if (triedSeats.has(cand.seat)) continue;
    if (updatedPostureAccepted[cand.seat] === false) {
      triedSeats.add(cand.seat);
      rejectedSubs.push(`${cand.seat}:REFUSED_PREV`);
      reserveSkipNotes.push(`[AUDIT: RESERVE SUB SKIP -- seat=${cand.seat}; reason=REFUSED_PREV]`);
      continue;
    }
    targetCand = cand;
    break;
  }

  if (!targetCand) {
    return finishWhenBenchExhausted(
      `PANEL_RESERVE_SUB: slot ${pending.failed_slot_idx} (${pending.failed_seat}) failed and no substitute produced a valid judgment (${rejectedSubs.join(', ')})`,
    );
  }

  const yieldOrExhaust = (rejectedReason: string, auditReason: string): DebateCheckpoint => {
    // CRITICAL infinite-loop guard: ALWAYS record the failed candidate in `triedSeats` even when
    // posture succeeded (`updatedPostureAccepted[seat] === true`) before judge timeout or parse fail.
    triedSeats.add(targetCand!.seat);
    rejectedSubs.push(`${targetCand!.seat}:${rejectedReason}`);
    reserveSkipNotes.push(
      `[AUDIT: RESERVE SUB SKIP -- seat=${targetCand!.seat}; reason=${auditReason}]`,
    );

    // Pre-mark any trailing prior-refused seats so we never chain an empty no-op step.
    for (const rem of subCandidates) {
      if (triedSeats.has(rem.seat)) continue;
      if (updatedPostureAccepted[rem.seat] === false) {
        triedSeats.add(rem.seat);
        rejectedSubs.push(`${rem.seat}:REFUSED_PREV`);
        reserveSkipNotes.push(`[AUDIT: RESERVE SUB SKIP -- seat=${rem.seat}; reason=REFUSED_PREV]`);
      }
    }

    const hasUntriedRemaining = subCandidates.some(
      c => !triedSeats.has(c.seat) && updatedPostureAccepted[c.seat] !== false,
    );
    if (!hasUntriedRemaining) {
      return finishWhenBenchExhausted(
        `PANEL_RESERVE_SUB: slot ${pending.failed_slot_idx} (${pending.failed_seat}) failed and no substitute produced a valid judgment (${rejectedSubs.join(', ')})`,
      );
    }

    logSlotProgress(
      'PANEL_RESERVE_SUB',
      targetCand!.seat,
      'yield_next',
      Date.now() - stageT0,
      false,
      `tried=${triedSeats.size}/${subCandidates.length} reason=${rejectedReason.slice(0, 80)}`,
    );
    return {
      ...cp,
      posture_exchanges: updatedPostureExchanges,
      posture_accepted: updatedPostureAccepted,
      enforcer_state: appendSkipNotes(),
      pending_panel_sub: {
        ...pending,
        slot_outcomes: slotOutcomes,
        tried_seats: Array.from(triedSeats),
        rejected_subs: rejectedSubs,
      },
      call_costs: newCosts,
      enforcer_log: newLogs,
      stage_cursor: 'PANEL_RESERVE_SUB',
    };
  };

  let candPe: PostureExchange | null = updatedPostureExchanges[targetCand.seat] || null;
  let lazyErr: string | undefined;
  if (cp.flags.lazy_accept) {
    if (!candPe && updatedPostureAccepted[targetCand.seat] !== true) {
      const pT0 = Date.now();
      const lazy = await ensureLazyPostureAccepted(
        cp,
        targetCand,
        transports,
        LAZY_POSTURE_TIMEOUT_MS,
        stepDeadlineMs,
      );
      lazyErr = lazy.error;
      for (const c of lazy.costs) newCosts.push(c);
      if (lazy.exchange) {
        candPe = lazy.exchange;
        updatedPostureExchanges[targetCand.seat] = lazy.exchange;
        updatedPostureAccepted[targetCand.seat] = lazy.exchange.placed;
      } else {
        updatedPostureAccepted[targetCand.seat] = false;
      }
      logSlotProgress(
        'PANEL_RESERVE_SUB',
        targetCand.seat,
        'posture',
        Date.now() - pT0,
        Boolean(lazy.exchange?.placed),
        lazy.error || lazy.exchange?.status || 'ERROR',
      );
    }
    if (updatedPostureAccepted[targetCand.seat] !== true && (!candPe || !candPe.placed)) {
      const faultDetail =
        lazyErr || (candPe?.faults?.length ? candPe.faults.join('; ').slice(0, 240) : '');
      const rejectedLabel = lazyErr || candPe?.status || 'ERROR';
      const auditReason = faultDetail
        ? `${candPe?.status || 'POSTURE_ERROR'}: ${faultDetail}`
        : `POSTURE_REJECTED: ${candPe?.status || 'NOT_PLACED'}`;
      return yieldOrExhaust(rejectedLabel, auditReason);
    }
  }

  const judgesLayersOnReserve = resolveJudgesLayersRuleConfig(cp.request?.judges_layers_rule).enabled;
  const hydratedReserveKjv = judgesLayersOnReserve
    ? await hydrateJudgesWholeVerseKjvMap(cp, cp.canonical_checklist, transports)
    : null;
  const reserveMsgs = buildSeatJudgeMessages(cp, targetCand.seat, candPe, hydratedReserveKjv?.kjvMap);
  const jT0 = Date.now();
  let res: LlmCallResponse;
  let retried = false;
  try {
    const called = await callJudgeWithEmptyRetry(
      transports,
      'RESERVE_JUDGING',
      targetCand,
      `${cp.run_token}:judge:${targetCand.seat}`,
      reserveMsgs,
      {
        timeoutMs: PANEL_PRIMARY_CALL_TIMEOUT_MS,
        runToken: cp.run_token,
        stepStartMs: stageT0,
        stepDeadlineMs,
      },
    );
    res = called.res;
    retried = called.retried;
    for (const c of called.costs) newCosts.push(c);
    logSlotProgress(
      'PANEL_RESERVE_SUB',
      targetCand.seat,
      'judge',
      Date.now() - jT0,
      true,
      retried ? 'retried=true' : undefined,
    );
  } catch (callErr) {
    collectPartialCosts(callErr, newCosts);
    const errMsg = callErr instanceof Error ? callErr.message : String(callErr);
    logSlotProgress('PANEL_RESERVE_SUB', targetCand.seat, 'judge_fail', Date.now() - jT0, false, errMsg.slice(0, 120));
    return yieldOrExhaust(`CALL_ERR(${errMsg.slice(0, 60)})`, `CALL_ERR: ${errMsg.slice(0, 240)}`);
  }

  const dashCfgReserve = resolveBadTestimonyDashboardConfig(cp.request?.bad_testimony_dashboard);
  // B-1: A fresh reserve judge under Two-Call mode ALWAYS receives Call 1 (from `buildSeatJudgeMessages`),
  // whether the failure happened in Call 1 or Call 2, and therefore must ALWAYS parse Call 1 JSON and
  // enter Call 1 send-back / Call 2!
  const isTwoCallReserveSub = isPhase2TwoCallActive(dashCfgReserve);

  let finalSubOutcome: JudgeSeatOutcome;
  if (isTwoCallReserveSub) {
    // B-1: under Two-Call mode, Call 1 reserve substitution parses Call 1 JSON
    // (`dashboard_acknowledgment` + `statement`) instead of Wave BJ Pass-1 ledger JSON!
    const parsedC1 = parseCall1AckAndStatementJson(res.text);
    if (!parsedC1 && !res.text.includes('{')) {
      const pfReason = 'Phase II Call 1 reserve reply was not JSON';
      logSlotProgress('PANEL_RESERVE_SUB', targetCand.seat, 'parse_failed', 0, false, pfReason);
      return yieldOrExhaust('PARSE_FAILED', `PARSE_FAILED: ${pfReason}`);
    }
    const threadC1 = [...reserveMsgs, { role: 'assistant', content: res.text }];
    const hydratedC1 = await hydrateWaveBjKjvMap(
      cp,
      [
        {
          links: [],
          answer_checks: [],
          collisions: [],
          ...(parsedC1?.dashboard_acknowledgment
            ? { dashboard_acknowledgment: parsedC1.dashboard_acknowledgment }
            : {}),
          ...(parsedC1?.statement ? { statement: parsedC1.statement } : {}),
        },
      ],
      transports,
    );
    const kjvCheckC1 = buildWaveBjKjvCheckFn(cp, hydratedC1);
    const ackVal = dashCfgReserve.acknowledgmentEnabled
      ? validateJudgeAcknowledgment(
          parsedC1?.dashboard_acknowledgment || [],
          cp.bad_testimony_dashboard,
          kjvCheckC1,
          undefined,
          cp.rounds,
        )
      : {
          valid: true,
          missing_nums: [] as number[],
          defects: [] as Array<{ num: number; code: string; reason: string }>,
          engine_faults: [] as string[],
        };
    const stmtChecklistRes = cp.canonical_checklist || extractCanonicalChecklist(cp.rounds);
    const stmtVal =
      dashCfgReserve.statementHeldAgainstGradesEnabled || dashCfgReserve.statementEnabled
        ? validateJudgeStatement(parsedC1?.statement || null, cp.rounds, kjvCheckC1, {
            phase2S1Enabled: dashCfgReserve.statementHeldAgainstGradesEnabled,
            checklist: stmtChecklistRes,
            listedPageItemsBySide: buildStatementPageMeta(cp.bad_testimony_dashboard),
            withdrawnOnlyLinesBySide: buildWithdrawnOnlyLinesBySide(cp),
          })
        : { valid: true, entries: [], defects: [] as StatementDefect[], engine_faults: [] as string[] };
    const pendingFaults: string[] = [];
    if (!parsedC1) {
      if (dashCfgReserve.acknowledgmentEnabled) {
        pendingFaults.push('THE ACKNOWLEDGMENT: It has one entry for each numbered line of THE POSITIONS on both sides, other than the two keystone lines.');
      }
      if (dashCfgReserve.statementHeldAgainstGradesEnabled || dashCfgReserve.statementEnabled) {
        pendingFaults.push('THE STATEMENT: For each side, name its strongest point and its weakest point in this debate.');
      }
    } else {
      for (const ad of ackVal.defects) pendingFaults.push(formatPhase2Call1AckDefectLine(ad));
      for (const sd of stmtVal.defects) pendingFaults.push(formatPhase2Call1StmtDefectLine(sd));
    }
    finalSubOutcome = {
      seat: targetCand.seat,
      fam: targetCand.fam,
      api_model: targetCand.api_model,
      role: 'reserve',
      raw_text: res.text,
      verdict_tag: 'PENDING_CALL2',
      framework_verdict: 'PENDING_CALL2',
      defense_standing: 'PENDING_CALL2',
      challenge_standing: 'PENDING_CALL2',
      conceded_links: 0,
      challenger_conceded_links: 0,
      finish_reason: res.finish_reason || null,
      drv_items: [],
      drv_uncured: pendingFaults.length,
      cure_skipped_trial_only: true,
      cure_llm_called: false,
      fum_called: false,
      removed: false,
      verdict_ledger: null,
      derived_outcome: null,
      conversation_messages: threadC1,
      judge_statement: parsedC1?.statement || [],
      statement_defects: stmtVal.defects,
      phase2_call1_ack: parsedC1?.dashboard_acknowledgment || [],
      phase2_call1_ack_missing: ackVal.missing_nums,
      phase2_call1_ack_defects: ackVal.defects,
      phase2_call1_sendback_pass: 0,
      phase2_call1_pending_faults: pendingFaults,
    };
  } else {
    const bjSubEval = await parseAndValidateWaveBjPass1(
      cp,
      targetCand,
      'reserve',
      res.text,
      reserveMsgs,
      transports,
      'PANEL_RESERVE_SUB',
      res.finish_reason,
      newCosts,
      stepDeadlineMs,
    );
    if (bjSubEval.mode === 'wave_bj') {
      for (const l of bjSubEval.logs) newLogs.push(l);
      if (!bjSubEval.ok) {
        logSlotProgress('PANEL_RESERVE_SUB', targetCand.seat, 'parse_failed', 0, false, bjSubEval.reason);
        return yieldOrExhaust('PARSE_FAILED', `PARSE_FAILED: ${bjSubEval.reason.slice(0, 240)}`);
      }
      finalSubOutcome = bjSubEval.outcome;
    } else {
      const parsed = parseJudgeSeatResponse(
        targetCand,
        'reserve',
        res.text,
        reserveMsgs,
        res.finish_reason,
      );
      if (parsed.parse_failed) {
        const pfReason = parsed.removed_reason || 'unparseable judge verdict';
        logSlotProgress(
          'PANEL_RESERVE_SUB',
          targetCand.seat,
          'parse_failed',
          0,
          false,
          pfReason,
        );
        return yieldOrExhaust('PARSE_FAILED', `PARSE_FAILED: ${pfReason.slice(0, 240)}`);
      }
      finalSubOutcome = runPanelPayloadsForSeat(parsed, cp.rounds, buildAuditOptsForCheckpoint(cp)).outcome;
    }
  }

  const subRecord = {
    slot: pending.failed_slot_idx,
    failed_seat: pending.failed_seat,
    substitute: targetCand.seat,
    reason: pending.failed_reason,
    at: new Date().toISOString(),
    retried,
  };

  // Monotonically record failed seat + seated substitute in triedSeats & place in fixed slot_outcomes index (never splice!)
  triedSeats.add(pending.failed_seat);
  triedSeats.add(targetCand.seat);
  slotOutcomes[pending.failed_slot_idx] = finalSubOutcome;
  const cleanNow = slotOutcomes.filter((x): x is JudgeSeatOutcome => x !== null);
  logSlotProgress('PANEL_RESERVE_SUB', targetCand.seat, 'done', Date.now() - stageT0, true, `seated=${cleanNow.length}`);

  // DEFECT-PART2-1 (`#5249`): deterministically record Part A Dashboard sign-off (`0` LLM calls)
  // for the newly seated reserve judge (and any already-seated active judge lacking a record)
  // so reserve-seated judges participate identically in passive `PASSED_OVER` and `PANEL_DASHBOARD_SIGNOFF_RETRY`.
  let updatedDashboard: BadTestimonyDashboardState | null = cp.bad_testimony_dashboard ?? null;
  if (updatedDashboard?.enabled) {
    const existingSeats = new Set(
      (updatedDashboard.sign_offs || [])
        .filter(r => r.stage === 'PANEL_JUDGING')
        .map(r => r.seat),
    );
    for (const j of cleanNow) {
      if (j.removed) continue;
      if (j.seat !== targetCand.seat && existingSeats.has(j.seat)) continue;
      updatedDashboard = evaluateDashboardSignOffInitial(updatedDashboard, {
        seat: j.seat,
        role: 'blind_judge',
        model: j.api_model,
        stage: 'PANEL_JUDGING',
        firstReplyText: getJudgeSignOffReplyText(j),
        storedNums: storedAnswerNums(j.phase2_call1_ack),
        scope: 'PART_A',
      });
    }
  }
  const reserveDashPatch =
    updatedDashboard !== (cp.bad_testimony_dashboard ?? null)
      ? { bad_testimony_dashboard: updatedDashboard }
      : {};

  // Hotfix 2 (`v0.73.2`): replace failed_seat in `syncedSeats.judges` and `panel_expected` so checkpoint
  // roster never retains stale timed-out seats and seated Reserve is never re-picked as an Enforcer!
  const syncedJudges = Array.isArray(cp.seats?.judges) ? [...cp.seats!.judges] : [];
  if (pending.failed_slot_idx >= 0 && pending.failed_slot_idx < syncedJudges.length) {
    syncedJudges[pending.failed_slot_idx] = targetCand;
  } else {
    const fIdx = syncedJudges.findIndex(j => j.seat === pending.failed_seat);
    if (fIdx >= 0) syncedJudges[fIdx] = targetCand;
    else syncedJudges.push(targetCand);
  }
  const syncedSeats = cp.seats
    ? {
        ...cp.seats,
        judges: syncedJudges,
        reserve: cp.seats.reserve?.seat === targetCand.seat ? null : cp.seats.reserve,
        alternates: (cp.seats.alternates || []).filter(a => a.seat !== targetCand.seat),
      }
    : cp.seats;
  const subPromptEntry = {
    seat: targetCand.seat,
    fam: targetCand.fam,
    api_model: targetCand.api_model,
    messages: reserveMsgs,
  };
  const existingPanelPrompts = Array.isArray(cp.panel_prompts) ? [...cp.panel_prompts] : [];
  const failedPromptIdx = existingPanelPrompts.findIndex(p => p.seat === pending.failed_seat);
  if (failedPromptIdx >= 0) {
    existingPanelPrompts[failedPromptIdx] = subPromptEntry;
  } else {
    existingPanelPrompts.push(subPromptEntry);
  }
  const subPromptSentText = reserveMsgs.map(m => `[${m.role.toUpperCase()}]\n${m.content}`).join('\n\n');
  const prevPromptsSent = Array.isArray(cp.panel_meta?.prompts_sent) ? cp.panel_meta!.prompts_sent : [];
  const syncedPromptsSent = [
    ...prevPromptsSent.filter(p => p.seat !== pending.failed_seat && p.seat !== targetCand.seat),
    {
      seat: targetCand.seat,
      stage: 'RESERVE_JUDGING',
      text: subPromptSentText,
    },
  ];
  const prevExpected = Array.isArray(cp.panel_meta?.panel_expected) ? [...cp.panel_meta!.panel_expected] : [];
  const syncedPanelExpected = prevExpected.length
    ? Array.from(new Set(prevExpected.map(s => (s === pending.failed_seat ? targetCand.seat : s))))
    : syncedJudges.map(j => j.seat);
  const syncedPanelMeta = {
    ...(cp.panel_meta || {
      prompts_sent: [],
      panel_effective: [],
      panel_expected: [],
      pass_count: 0,
      alt_needed: false,
      panel_failed: null,
      derived_outcome: null,
    }),
    panel_expected: syncedPanelExpected,
    prompts_sent: syncedPromptsSent,
  };

  const remainingQueue = [...(pending.remaining_failed_slots || [])];
  if (remainingQueue.length > 0) {
    const nextFailed = remainingQueue.shift()!;
    const hasMoreBench = subCandidates.some(
      c => c.seat !== targetCand!.seat && !triedSeats.has(c.seat) && updatedPostureAccepted[c.seat] !== false,
    );
    if (hasMoreBench) {
      return {
        ...cp,
        ...reserveDashPatch,
        seats: syncedSeats,
        panel_prompts: existingPanelPrompts,
        panel_meta: syncedPanelMeta,
        posture_exchanges: updatedPostureExchanges,
        posture_accepted: updatedPostureAccepted,
        enforcer_state: appendSkipNotes(targetCand.seat),
        panel_judgments: cleanNow,
        panel_substitution: subRecord,
        pending_panel_sub: {
          failed_slot_idx: nextFailed.slot_idx,
          failed_seat: nextFailed.seat,
          failed_reason: nextFailed.reason,
          succeeded_outcomes: cleanNow,
          slot_outcomes: slotOutcomes,
          remaining_failed_slots: remainingQueue,
          tried_seats: Array.from(triedSeats),
          rejected_subs: rejectedSubs,
        },
        call_costs: newCosts,
        enforcer_log: newLogs,
        stage_cursor: 'PANEL_RESERVE_SUB',
      };
    }
    return finishWhenBenchExhausted(
      `PANEL_RESERVE_SUB: bench exhausted with remaining failed slot ${nextFailed.slot_idx} (${nextFailed.seat})`,
      {
        ...reserveDashPatch,
        seats: syncedSeats,
        panel_prompts: existingPanelPrompts,
        panel_meta: syncedPanelMeta,
        panel_substitution: subRecord,
      },
      targetCand.seat,
    );
  }

  // B-1: when all Call 1 reserve substitutions finish under Two-Call mode, persist Call 1 acks/statements
  // and route cleanly to PANEL_CALL1_SENDBACK or PANEL_JUDGING_CALL2 (NEVER PANEL_CURING!).
  if (isTwoCallReserveSub) {
    const anyC1Faults = cleanNow.some(
      j => j.verdict_tag === 'PENDING_CALL2' && (j.phase2_call1_pending_faults?.length || 0) > 0,
    );
    const ackBySeat: Record<string, JudgeAcknowledgmentItem[]> = {
      ...(updatedDashboard?.phase2_judge_acknowledgments || {}),
    };
    const missingBySeat: Record<string, number[]> = {
      ...(updatedDashboard?.phase2_judge_ack_missing || {}),
    };
    const sealedBySeat: Record<string, JudgeStatementEntry[]> = {
      ...(updatedDashboard?.phase2_sealed_statements || {}),
    };
    for (const j of cleanNow) {
      if (j.phase2_call1_ack !== undefined || !ackBySeat[j.seat]) {
        ackBySeat[j.seat] = j.phase2_call1_ack || [];
      }
      if (j.phase2_call1_ack_missing !== undefined || !missingBySeat[j.seat]) {
        missingBySeat[j.seat] = j.phase2_call1_ack_missing || [];
      }
      if ((!anyC1Faults || j.verdict_tag !== 'PENDING_CALL2') && j.judge_statement && j.judge_statement.length > 0) {
        sealedBySeat[j.seat] = j.judge_statement;
      }
    }
    const nextDash: BadTestimonyDashboardState = updatedDashboard
      ? {
          ...updatedDashboard,
          phase2_judge_acknowledgments: ackBySeat,
          phase2_judge_ack_missing: missingBySeat,
          phase2_sealed_statements: sealedBySeat,
        }
      : {
          enabled: true,
          config: dashCfgReserve,
          status: 'OK',
          warnings: [],
          calls: [],
          final_entries: [],
          sign_offs: [],
          phase2_judge_acknowledgments: ackBySeat,
          phase2_judge_ack_missing: missingBySeat,
          phase2_sealed_statements: sealedBySeat,
        };
    return {
      ...cp,
      bad_testimony_dashboard: nextDash,
      seats: syncedSeats,
      panel_prompts: existingPanelPrompts,
      panel_meta: syncedPanelMeta,
      posture_exchanges: updatedPostureExchanges,
      posture_accepted: updatedPostureAccepted,
      enforcer_state: appendSkipNotes(targetCand.seat),
      panel_judgments: cleanNow,
      panel_substitution: subRecord,
      pending_panel_sub: null,
      phase2_call1_pass: anyC1Faults ? 1 : null,
      call_costs: newCosts,
      enforcer_log: newLogs,
      stage_cursor: anyC1Faults ? 'PANEL_CALL1_SENDBACK' : 'PANEL_JUDGING_CALL2',
    };
  }

  return {
    ...cp,
    ...reserveDashPatch,
    seats: syncedSeats,
    panel_prompts: existingPanelPrompts,
    panel_meta: syncedPanelMeta,
    posture_exchanges: updatedPostureExchanges,
    posture_accepted: updatedPostureAccepted,
    enforcer_state: appendSkipNotes(targetCand.seat),
    panel_judgments: cleanNow,
    panel_substitution: subRecord,
    pending_panel_sub: null,
    call_costs: newCosts,
    enforcer_log: newLogs,
    stage_cursor: isWaveBjLedgerPanel(cleanNow, cp) ? 'PANEL_CURING' : 'JUDGE_CONTRADICTION',
  };
}

/**
 * Stage 14 (`PANEL_CURING`): dispatches all 3 panel cure checks CONCURRENTLY via `Promise.all`,
 * honoring Rev 45 v2 Trim A, BB-7417 exact rule set, per-item cure parsing, FUM follow-up,
 * and REV50-5a/5b/5c sync.
 * Under Wave BJ Hotfix 1 (`v0.73.1`), runs the decoupled fresh-step Step-2 retry (`720s`)
 * for any seat with `step2_pending_defects`, routing any disqualified seat back to `PANEL_RESERVE_SUB`
 * when bench candidates remain.
 */
export async function stagePanelCuring(
  cp: DebateCheckpoint,
  transports: OrchestratorTransports,
): Promise<DebateCheckpoint> {
  if (isWaveBjLedgerPanel(cp.panel_judgments, cp)) {
    const step2 = await runWaveBjStep2RetryInFreshStep(cp, cp.panel_judgments, transports, 'PANEL_CURING');
    const mergedCosts = [...cp.call_costs, ...step2.costs];
    const mergedLogs = [...cp.enforcer_log, ...step2.logs];

    // DEFECT-PART2-2 (`#5249`): refresh deterministic Part A Dashboard sign-off (`0` LLM calls)
    // for every active seat whose reply/ledger was replaced by Step-2 retry before deciding whether
    // `PANEL_DASHBOARD_SIGNOFF_RETRY` is needed.
    let updatedDashboard: BadTestimonyDashboardState | null = cp.bad_testimony_dashboard ?? null;
    if (updatedDashboard?.enabled && step2.ranRetryCount > 0) {
      const retriedSeats = new Set(step2.costs.map(c => c.seat));
      for (const j of step2.updatedOutcomes) {
        if (j.removed || !retriedSeats.has(j.seat)) continue;
        updatedDashboard = evaluateDashboardSignOffInitial(updatedDashboard, {
          seat: j.seat,
          role: 'blind_judge',
          model: j.api_model,
          stage: 'PANEL_JUDGING',
          firstReplyText: getJudgeSignOffReplyText(j),
          storedNums: storedAnswerNums(j.phase2_call1_ack),
          scope: 'PART_A',
        });
      }
    }
    const curingDashPatch =
      updatedDashboard !== (cp.bad_testimony_dashboard ?? null)
        ? { bad_testimony_dashboard: updatedDashboard }
        : {};
    const cpWithDash: DebateCheckpoint =
      updatedDashboard !== (cp.bad_testimony_dashboard ?? null)
        ? { ...cp, bad_testimony_dashboard: updatedDashboard }
        : cp;

    if (step2.disqualifiedSlots.length > 0 && cp.seats) {
      const slotOutcomes: Array<JudgeSeatOutcome | null> = step2.updatedOutcomes.map(j =>
        j.removed ? null : j,
      );
      const cleanSeats = slotOutcomes.filter((x): x is JudgeSeatOutcome => x !== null);
      const excluded = new Set<string>([
        ...cp.seats.judges.map(j => j.seat),
        ...step2.updatedOutcomes.map(j => j.seat),
        ...collectEnforcerSeatsUsed(cp),
      ]);
      const priorTried = new Set<string>(
        (cp.enforcer_state?.alt_tried || [])
          .map(x => String((x as { seat?: string })?.seat || '').trim())
          .filter(Boolean),
      );
      for (const d of step2.disqualifiedSlots) priorTried.add(d.seat);
      const rawBench: ModelSeatConfig[] = [
        ...(cp.seats.reserve ? [cp.seats.reserve] : []),
        ...(cp.seats.alternates || []),
      ];
      const hasBench = rawBench.some(
        c =>
          c &&
          c.seat &&
          !excluded.has(c.seat) &&
          !priorTried.has(c.seat) &&
          cp.posture_accepted?.[c.seat] !== false,
      );
      if (hasBench) {
        const [firstDisq, ...restDisq] = step2.disqualifiedSlots;
        return {
          ...cp,
          ...curingDashPatch,
          ...withRemovedReplies(cp, 'PANEL_CURING', step2.updatedOutcomes),
          panel_judgments: cleanSeats,
          call_costs: mergedCosts,
          enforcer_log: mergedLogs,
          pending_panel_sub: {
            failed_slot_idx: firstDisq.slot_idx,
            failed_seat: firstDisq.seat,
            failed_reason: firstDisq.reason,
            succeeded_outcomes: cleanSeats,
            slot_outcomes: slotOutcomes,
            remaining_failed_slots: restDisq,
            tried_seats: Array.from(priorTried),
            rejected_subs: step2.disqualifiedSlots.map(d => `${d.seat}:STEP2_FAILED`),
          },
          stage_cursor: 'PANEL_RESERVE_SUB',
        };
      }
      // WALL-16036 F2: bench exhausted with <3 clean seats -> always terminate cleanly as FAILED preserving ALL telemetry
      const failMsg = `PANEL_CURING: Step-2 retry disqualified ${step2.disqualifiedSlots.map(d => d.seat).join(',')} and bench exhausted (${cleanSeats.length} clean seats)`;
      const baseMeta = {
        ...(cp.panel_meta || {
          prompts_sent: [],
          panel_effective: [],
          panel_expected: [],
          pass_count: 0,
          alt_needed: false,
          panel_failed: null,
          derived_outcome: null,
        }),
        panel_failed: failMsg,
      };
      return {
        ...cp,
        ...curingDashPatch,
        panel_judgments: step2.updatedOutcomes,
        call_costs: mergedCosts,
        enforcer_log: mergedLogs,
        pending_panel_sub: null,
        panel_meta: { ...baseMeta, alt_needed: true },
        error: failMsg,
        done: true,
        stage_cursor: 'FAILED',
      };
    }
    if (step2.updatedOutcomes.some(j => needsUnfinishedSheetAsk(cp, j))) {
      return {
        ...cp,
        ...curingDashPatch,
        panel_judgments: step2.updatedOutcomes,
        call_costs: mergedCosts,
        enforcer_log: mergedLogs,
        stage_cursor: 'PANEL_UNFINISHED_SHEET',
      };
    }
    const dashCfgCuring = resolveBadTestimonyDashboardConfig(cp.request?.bad_testimony_dashboard);
    // Draft 11 Slice (b): after Step-2 retry, route to dedicated `PANEL_P6_AUDIT` step
    // when `violationStatementsEnabled` or `statementHeldAgainstGradesEnabled` is ON.
    if (dashCfgCuring.violationStatementsEnabled || dashCfgCuring.statementHeldAgainstGradesEnabled) {
      return {
        ...cp,
        ...curingDashPatch,
        panel_judgments: step2.updatedOutcomes,
        call_costs: mergedCosts,
        enforcer_log: mergedLogs,
        stage_cursor: 'PANEL_P6_AUDIT',
      };
    }
    // Step 2 Rev 3 (`S-d`): when `statementEnabled=true` and any active judge still needs statement
    // validation/retry, hand off to dedicated `PANEL_STATEMENT_RETRY` step (never stacking a second
    // 720s retry window inside `PANEL_CURING`!). When OFF, advance directly as before.
    const stmtEnabled = dashCfgCuring.statementEnabled;
    const needsStmtStage =
      stmtEnabled &&
      step2.updatedOutcomes.some(
        j =>
          !j.removed &&
          !j.statement_retry_used &&
          Boolean(j.verdict_ledger) &&
          (j.statement_defects === undefined || j.statement_defects === null || j.statement_defects.length > 0),
      );
    // WALL-16036 F4: Step-2 retry runs BEFORE JUDGE_CONTRADICTION, never in place of it!
    const needsSignOffRetry = needsDashboardSignOffRetryStage(cpWithDash, step2.updatedOutcomes);
    return {
      ...cp,
      ...curingDashPatch,
      panel_judgments: step2.updatedOutcomes,
      call_costs: mergedCosts,
      enforcer_log: mergedLogs,
      stage_cursor: needsStmtStage
        ? 'PANEL_STATEMENT_RETRY'
        : needsSignOffRetry
          ? 'PANEL_DASHBOARD_SIGNOFF_RETRY'
          : nextStageBeforeEnforcers(cpWithDash, step2.updatedOutcomes),
    };
  }
  const stageT0 = Date.now();
  logSlotProgress('PANEL_CURING', 'all', 'start', 0, true, `judges=${cp.panel_judgments.length}`);
  const newCosts = [...cp.call_costs];
  const newLogs = [...cp.enforcer_log];
  // Wave AK (`W-AK-5`, `BUG-R32-5`): batch `PANEL_CURING_GROUND` across ALL seated judges into
  // a single `sol62` + single `ergo` call BEFORE dispatching per-seat judge cure calls in parallel
  // (eliminating redundant calls and parallel cold-cache misses).
  const batchCandidates: SendBackGroundCandidate[] = [];
  for (const j of cp.panel_judgments) {
    const flt = filterCurePromptItems(j.drv_items, cp.flags.cure_trial_resend);
    if (flt.skipLlm) continue;
    const liveCopySet = new Set(flt.liveItems);
    let seq = 0;
    for (let idx = 0; idx < j.drv_items.length; idx++) {
      const it = j.drv_items[idx];
      if (!liveCopySet.has(flt.allItems[idx])) continue;
      if ((it as { four_layer_ok?: boolean }).four_layer_ok === true) continue;
      if (isDeterministicLengthCureRule(it.rule)) continue;
      seq++;
      batchCandidates.push({
        id: `CURE|${j.seat}|${seq}|${String(it.rule || 'K-B')}`,
        seat: j.seat,
        rule: String(it.rule || 'K-B'),
        flagged_line: String(it.line || it.link || ''),
        detector_note: String(it.why || `${it.rule || 'K-B'} ${it.link || ''}`),
      });
    }
  }
  let preGrounded:
    | {
        groundedById: Map<string, { four_layer_ok: boolean; right: string; why: string }>;
        vetoedById: Map<string, string>;
      }
    | undefined;
  if (batchCandidates.length > 0) {
    const batchGrd = await groundSendBackCandidatesWithEnforcer(
      cp,
      batchCandidates,
      transports,
      'panel',
      'PANEL_CURING_GROUND',
    );
    for (const c of batchGrd.costs) newCosts.push(c);
    for (const l of batchGrd.logs) newLogs.push(l);
    preGrounded = {
      groundedById: batchGrd.groundedById,
      vetoedById: batchGrd.vetoedById,
    };
  }
  const curedResults = await Promise.all(
    cp.panel_judgments.map(j => cureSingleSeat(cp, j, transports, 'PANEL_CURING', 'panel', preGrounded)),
  );

  const updated: JudgeSeatOutcome[] = [];
  for (const r of curedResults) {
    updated.push(r.outcome);
    for (const c of r.costs) newCosts.push(c);
    for (const l of r.logs) newLogs.push(l);
  }
  logSlotProgress('PANEL_CURING', 'all', 'done', Date.now() - stageT0, true);

  // P1-S3-5: align Early Alternate firing timing with live Main Rev 49 (`Panel Cure Check -> Early Alternate Build`)
  // when at least one panel seat is removed after curing!
  if (canStartEarlyAlternate(cp) && updated.some(j => j.removed)) {
    return {
      ...cp,
      panel_judgments: updated,
      enforcer_log: newLogs,
      call_costs: newCosts,
      enforcer_seats_used: mergeEnforcerSeatsUsed(cp.enforcer_seats_used, newCosts),
      stage_cursor: 'EARLY_ALTERNATE',
    };
  }
  return {
    ...cp,
    panel_judgments: updated,
    enforcer_log: newLogs,
    call_costs: newCosts,
    enforcer_seats_used: mergeEnforcerSeatsUsed(cp.enforcer_seats_used, newCosts),
    stage_cursor: 'ENFORCERS',
  };
}

export interface SendBackGroundCandidate {
  id: string;
  seat: string;
  rule: string;
  flagged_line: string;
  paired_lines?: string[];
  detector_note: string;
}

export interface SendBackGroundResult {
  groundedById: Map<string, { four_layer_ok: boolean; right: string; why: string }>;
  vetoedById: Map<string, string>;
  logs: EnforcerLogEntry[];
  costs: CallCostEntry[];
}

export interface ErgoOversightItem {
  id: string;
  seat: string;
  rule: string;
  flagged_line: string;
  right: string;
  why: string;
}

export interface ErgoOversightResult {
  approvedIds: Set<string>;
  vetoedById: Map<string, string>;
  logs: EnforcerLogEntry[];
  costs: CallCostEntry[];
  oversightSeat: string | null;
}

/**
 * Wave AJ (`W-AJ-6`): resolves the Second-Enforcer Oversight seat (`cp.seats.enforcer2`,
 * Amazon Ergo 1.0 in live roster), ensuring it is distinct from any seated active judge AND
 * distinct from `primarySeatUsed` (if primary failed over onto `enforcer2`, selects the next
 * distinct seat in `resolveEnforcerFailoverChain`). Returns `null` when `enforcer2` is not
 * configured (clean legacy fallback).
 */
/**
 * Wave BF (`BUG-TS54-1`): returns the ordered list of distinct Oversight Enforcer candidates,
 * starting with `cp.seats.enforcer2` (if distinct from active judges and `primarySeatUsed`)
 * followed by all remaining distinct seats in `resolveEnforcerFailoverChain(cp)` so Oversight
 * fails over cleanly on HTTP 429/5xx instead of immediately failing closed on a single seat.
 * Returns `[]` when `enforcer2` is not configured (preserving legacy skipped behavior).
 */
export function resolveOversightEnforcerChain(
  cp: DebateCheckpoint,
  primarySeatUsed?: string | null,
): ModelSeatConfig[] {
  const enf2 = cp.seats?.enforcer2 || null;
  if (!enf2 || !enf2.api_model) return [];
  const seatedJudgeSeats = new Set<string>([
    ...((cp.seats?.judges || []).map(j => j.seat)),
    ...((cp.panel_judgments || []).filter(j => !j.removed).map(j => j.seat)),
  ]);
  const primaryNorm = String(primarySeatUsed || cp.seats?.enforcer?.seat || '').trim();
  const out: ModelSeatConfig[] = [];
  const seen = new Set<string>();
  const add = (s: ModelSeatConfig | null | undefined): void => {
    if (!s || !s.api_model || seen.has(s.seat)) return;
    if (s.seat === primaryNorm || seatedJudgeSeats.has(s.seat)) return;
    seen.add(s.seat);
    out.push(s);
  };
  add(enf2);
  for (const s of resolveEnforcerFailoverChain(cp)) {
    add(s);
  }
  return out;
}

export function resolveOversightEnforcerSeat(
  cp: DebateCheckpoint,
  primarySeatUsed?: string | null,
): ModelSeatConfig | null {
  return resolveOversightEnforcerChain(cp, primarySeatUsed)[0] || null;
}

/**
 * Wave AJ (`W-AJ-6`): parses single-line `OVERSIGHT: <id> -- APPROVE|VETO -- <four-layer why>`
 * replies (also tolerating `ENFORCER:` prefix if echoed by the oversight model).
 */
export function parseErgoOversightReplies(
  text: string,
  expectedIds: readonly string[],
): Map<string, { decision: 'APPROVE' | 'VETO'; why: string; raw_line: string }> {
  const allowed = new Set(expectedIds.map(id => id.toUpperCase()));
  const out = new Map<string, { decision: 'APPROVE' | 'VETO'; why: string; raw_line: string }>();
  const lineRe =
    /^\s*(?:[*_`>\-\u2022]+\s*)*(?:OVERSIGHT|ENFORCER)\s*:\s*(O\d+(?:\.\d+)?)\s*(?:--|\u2014|\u2013|\||:)\s*(APPROVE|VETO)\b(?:\s*(?:--|\u2014|\u2013|\||:)\s*(.*))?$/i;
  for (const rawLine of String(text || '').split(/\r?\n/)) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;
    const m = trimmed.match(lineRe);
    if (!m) continue;
    const idKey = m[1].toUpperCase();
    if (!allowed.has(idKey)) continue;
    const decision = m[2].toUpperCase() as 'APPROVE' | 'VETO';
    const why = String(m[3] || '').trim();
    out.set(idKey, { decision, why, raw_line: trimmed });
  }
  return out;
}

/**
 * Wave AJ (`W-AJ-6` -- Amazon Ergo 1.0 Second-Enforcer Oversight Gate `E-ERGO-OVERSIGHT`):
 * Reviews EVERY Primary Enforcer `DISAGREE` override & send-back in a single batched warm-cache
 * call to `enforcer2` (`ergo`) using strictly neutral `buildEnforcerSystemPrefix(cp.rounds)`
 * (ZERO corpus, ZERO Sight, ZERO drift-guard strings -- Rulings 382/383).
 *
 * Checks:
 *  1. Primary Enforcer's `[L4]` inference follows logically from `[L1]-[L3]` + DEBATE ROUNDS;
 *  2. Zero imported outside theological harmonization, training defaults, or self-contradiction;
 *  3. Primary Enforcer's own `[L3]` <= 6 verses and `[L4]` <= 130 characters.
 *
 * Real live gate:
 *  - `VETO` (validated via `checkEnforcerFourLayerSubstance`, with at most 1 warm-cache mechanical
 *    format retry `E-ERGO-OVERSIGHT-RETRY` if Ergo's own reply fails `E-4L`/`>130c`): caller MUST
 *    BLOCK / STRIP the primary override BEFORE any cure/send-back prompt reaches the judge.
 *  - `APPROVE`: primary override proceeds to the judge.
 */
const ERGO_APPROVE_BOTH_READINGS_RE =
  /\b(?:does\s+not\s+(?:by\s+itself\s+|itself\s+)?(?:exclude|force|settle)|leaves\s+(?:(?:the\s+\w+|it|this|that|both(?:\s+\w+)?)\s+)?open\b|both\s+readings)\b/i;

/**
 * Wave AL (`W-AL-4` / `B2` / `WALL-15664`): detects Ergo `OVERSIGHT APPROVE` `[L4]` lines written
 * in "both-readings" boilerplate form that fail to prove the override grade. Triggers
 * `E-ERGO-OVERSIGHT-RETRY` and fails closed to `VETO`/`HELD` if still uncured.
 */
export function detectErgoApproveBothReadingsBoilerplate(
  why: string,
  isLinkBreaking = true,
): {
  matched: boolean;
  reason: string;
} {
  const undecidedOn = undecidedPressesFinalEnabled();
  if (undecidedOn && !isLinkBreaking) {
    return { matched: false, reason: '' };
  }
  const spans = extractLineL4Spans(why);
  const parsed = parseFourLayerWhy(why);
  const l4Candidates = [
    ...spans.map(s => s.measured),
    ...(parsed.l4 ? [parsed.l4] : []),
  ].filter(Boolean);
  for (const l4 of l4Candidates) {
    if (ERGO_APPROVE_BOTH_READINGS_RE.test(l4) || L4_BAR_RESTATEMENT_RES.some(re => re.test(l4))) {
      return {
        matched: true,
        reason: undecidedOn
          ? `OVERSIGHT APPROVE [L4] on a link-breaking override uses barred "both-readings" or restatement prose that fails to prove the break; prove the break directly from [L1]-[L3] (${L4_MAX_CHARS_RULE}) or VETO the override`
          : `OVERSIGHT APPROVE [L4] uses barred "both-readings" or restatement prose that fails to prove the override grade; prove the override grade directly from [L1]-[L3] (${L4_MAX_CHARS_RULE}) or VETO the override`,
      };
    }
  }
  return { matched: false, reason: '' };
}

export async function runErgoOversightGate(
  cp: DebateCheckpoint,
  items: ErgoOversightItem[],
  transports: OrchestratorTransports | undefined,
  seatRole: 'panel' | 'alternate',
  stageLabel: string,
  opts?: {
    primarySeatUsed?: string | null;
    kjvMap?: Map<string, string> | null;
    /** The conceded ground check: this enforcer's lines carry the links as the first enforcer's do. */
    withLinks?: boolean;
  },
): Promise<ErgoOversightResult> {
  // Wave AJ v3 (`F2`): FAIL CLOSED by default -- `approvedIds` starts EMPTY.
  // A Primary Enforcer override reaches the judge ONLY on an explicit Ergo `APPROVE`
  // whose own four layers pass `checkEnforcerFourLayerSubstance` (`chk.ok === true`).
  const checkLine = opts?.withLinks ? checkEnforcerLine : checkEnforcerFourLayerSubstance;
  const approvedIds = new Set<string>();
  const vetoedById = new Map<string, string>();
  const logs: EnforcerLogEntry[] = [];
  const costs: CallCostEntry[] = [];
  if (items.length === 0) {
    return { approvedIds, vetoedById, logs, costs, oversightSeat: null };
  }

  const nowIso = new Date().toISOString();
  const oversightChain = resolveOversightEnforcerChain(cp, opts?.primarySeatUsed);
  if (!transports || oversightChain.length === 0) {
    const skipWhy = `OVERSIGHT_FAIL_CLOSED_SKIPPED (${stageLabel}): ${oversightChain.length === 0 ? 'enforcer2 not configured' : 'no transport'} (held=${items.length}/${items.length}; judge original line stands)`;
    for (const it of items) {
      vetoedById.set(it.id, skipWhy);
      logs.push({
        run_token: cp.run_token,
        seat: it.seat,
        seat_role: seatRole,
        kind: 'enforcer_check',
        rule: 'E-ERGO-OVERSIGHT',
        item: it.id,
        flagged_line: it.flagged_line,
        cure_status: 'HELD',
        cure_reason: skipWhy,
        at: nowIso,
      });
    }
    return { approvedIds, vetoedById, logs, costs, oversightSeat: null };
  }

  const roundsText = Object.values(cp.rounds || {}).filter(Boolean).join('\n\n');
  const promptRows = items.map((it, idx) => ({
    promptId: `O${idx + 1}.1`,
    item: it,
  }));
  const expectedIds = promptRows.map(r => r.promptId);

  // Wave BI (`BUG-TS57-3` / Part B3): restrict `isElayItem` strictly to `E-LAY` so `E-DSS`
  // Dual Self-Supported Alarms (which also carry `RIGHT: RE-EVALUATE`) are NEVER misclassified
  // as missing-layer format checks.
  const isElayItem = (item: ErgoOversightItem): boolean => isElayOversightItem(item);
  // Wave BI (`BUG-TS57-3` / Part B4): identify mechanical self-contradiction / gate rules
  // (`E-GATE`, `E-GATE B7`, `E-RECHK`, `K-V`) so Oversight checks strictly whether the flagged
  // lines contradict each other (or violate the mechanical rule) without re-litigating scripture.
  const isMechanicalContradictionItem = (item: ErgoOversightItem): boolean => {
    const r = String(item.rule || '').trim().toUpperCase();
    return r === 'E-GATE' || r === 'E-GATE B7' || r === 'E-GATE B' || r === 'E-RECHK' || r === 'K-V';
  };

  const itemsText = promptRows
    .map(({ promptId, item }) => {
      const rightClause = item.right ? ` -- RIGHT: ${item.right}` : '';
      const ruleTag = isElayItem(item)
        ? `${item.rule} RE-EVALUATE`
        : isMechanicalContradictionItem(item)
          ? `${item.rule} MECHANICAL CONTRADICTION`
          : item.rule;
      return (
        `ITEM ${promptId.split('.')[0]} (${ruleTag}; seat ${item.seat}):\n` +
        `REPLY LINE DUE FOR THIS ITEM: ${promptId}\n` +
        `FLAGGED JUDGE LINE: ${item.flagged_line}\n` +
        `PRIMARY ENFORCER OVERRIDE: DISAGREE${rightClause} -- ${item.why}`
      );
    })
    .join('\n\n');

  // Wave AJ v4 (`R2`, `WALL-15645`) + Wave BG (`Q1` / `BUG-TS55-1`, Ruling 174):
  // Combines exact verbatim `Follow the Precepts` Vol 1 Ch. 2 sentences (`kb_book_chapters id=3`)
  // and `WALL-15642 item 1` scope sentence with the explicit `E-LAY RE-EVALUATE` branch so
  // Oversight checks ONLY whether the flagged line lacks/carries the named layer on `E-LAY` items
  // instead of applying substantive scriptural-override Checks 1-3 (fixing TS55 `38/38` `E-LAY` vetoes).
  const userPrompt = applyUndecidedToOversightUserPrompt(
    'SECOND-ENFORCER OVERSIGHT GATE (E-ERGO-OVERSIGHT): A Primary Enforcer issued DISAGREE override(s) below. ' +
      'Audit EACH Primary Enforcer override strictly against the DEBATE ROUNDS record above (suspend all outside training knowledge, creeds, commentaries, and external sources). ' +
      `Layers 1 to 3 are there only to justify Layer 4. Layer 4 does not justify Layer 1. [L3] holds at most 6 supporting KJV verses (6 verses MAX); [L4] Inference: ${CHAPTER2_LAYER4_RULE_VERBATIM} L4 field length MAX is 130 char. ` +
      'A scope or a reading that the record does not state is not an inference. ' +
      `${getEffectiveBarredL4PhrasesText()} On OVERSIGHT APPROVE, [L4] also may not use "does not exclude/force/settle", "leaves open", or "both readings". Nor does a rule-only, count-only, or commitment-only [L4] (citing a rule, Commitment number, or premise/tally count without textual [L1]-[L3] exclusion or support). This binds every non-E-LAY override, send-back, APPROVAL, and VETO alike.\n` +
      'An E-LAY RE-EVALUATE item claims only that the flagged judge line lacks a layer. APPROVE it when the flagged line, as quoted, lacks the layer it names; VETO it only when the flagged line does carry that layer. Do not judge the merits of the judge\'s grade on an E-LAY item.\n' +
      'A MECHANICAL CONTRADICTION item (E-GATE, E-GATE B7, E-RECHK, K-V) flags a direct internal contradiction or mechanical rule defect between the judge\'s own lines (for example, an ANSWER CHECK line saying MEETS / "spared" while CONCEDED LINKS still counts that premise UNEXHIBITED, or a bare VOID without quoting beyond-quote words). APPROVE it whenever the flagged lines contradict each other or violate the mechanical rule checked; VETO it ONLY when the flagged lines do NOT contradict each other. NEVER veto a mechanical self-contradiction by re-litigating outside scriptural merits.\n' +
      'Otherwise, for all remaining substantive items -- For EACH non-E-LAY item, verify ALL THREE checks:\n' +
      `1. Does the Primary Enforcer [L4] step meet this rule strictly from the DEBATE ROUNDS record without importing any unstated scope or reading: "${CHAPTER2_LAYER4_RULE_VERBATIM}"?\n` +
      '2. Does the Primary Enforcer override weigh the collective witness honestly (Isaiah 28:10) with zero outside training defaults or self-contradiction?\n' +
      '3. Do the Primary Enforcer layers satisfy at most 6 supporting [L3] verses (6 verses MAX) and L4 field length MAX is 130 char.?\n\n' +
      'Reply with ONE line per REPLY LINE DUE in exact form:\n' +
      '- If the Primary Enforcer override passes (for an E-LAY RE-EVALUATE item: the flagged line lacks the named layer; for a non-E-LAY item: passes all three checks): OVERSIGHT: <id> -- APPROVE -- [L1] <one Book Ch:V> "<exact KJV words>" | [L2] <Hebrew/Greek word (Strong\'s) and gloss when a word is at issue> | [L3] <distinct supporting Book Ch:V, at most 6 verses MAX> "<exact KJV words>" | [L4] <L4 field length MAX is 130 char.; for E-LAY, cite the record verses from [L1]/[L3] and confirm the flagged line lacks the named layer; for non-E-LAY, state what [L1]-[L3] establish from the record.>\n' +
      '- If the Primary Enforcer override fails (for an E-LAY RE-EVALUATE item: the flagged line already carries the named layer; for a non-E-LAY item: fails ANY check): OVERSIGHT: <id> -- VETO -- [L1] <one Book Ch:V> "<exact KJV words>" | [L2] <Hebrew/Greek word (Strong\'s) and gloss when a word is at issue> | [L3] <distinct supporting Book Ch:V, at most 6 verses MAX> "<exact KJV words>" | [L4] <L4 field length MAX is 130 char.; for E-LAY, cite the record verses from [L1]/[L3] and confirm the flagged line already carries the named layer; for non-E-LAY, state from [L1]-[L3] why the primary override fails.>' +
      `${opts?.withLinks ? enforcerLinksForm() : ''}\n\n` +
      itemsText,
  );

  const p2CommitFlags: Phase2CommitmentFlags | undefined = (() => {
    const btdCfg = resolveBadTestimonyDashboardConfig(cp.request?.bad_testimony_dashboard);
    if (!btdCfg.enabled) return undefined;
    if (!btdCfg.statementHeldAgainstGradesEnabled && !btdCfg.concedeByCountEnabled && !btdCfg.acknowledgmentEnabled) {
      return undefined;
    }
    return {
      statementHeldAgainstGradesEnabled: btdCfg.statementHeldAgainstGradesEnabled,
      concedeByCountEnabled: btdCfg.concedeByCountEnabled,
      acknowledgmentEnabled: btdCfg.acknowledgmentEnabled,
    };
  })();
  const baseMessages = [
    { role: 'system', content: buildEnforcerSystemPrefix(cp.rounds, p2CommitFlags) },
    { role: 'user', content: userPrompt },
  ];

  const ovStage = `${stageLabel}_OVERSIGHT`;
  let oversightSeat: ModelSeatConfig | null = null;
  let messages = baseMessages;
  let routed = routeBatchRestItem({
    fam: oversightChain[0].fam,
    model: oversightChain[0].api_model,
    run_token: cp.run_token,
    cache_suffix: `ergo_oversight:${oversightChain[0].seat}`,
    body: { model: oversightChain[0].api_model, messages: baseMessages },
  });
  let replyText = '';
  let lastErrMsg = '';
  let lastTriedSeat: ModelSeatConfig = oversightChain[0];
  const failedSeats: string[] = [];

  for (let ovIdx = 0; ovIdx < oversightChain.length; ovIdx++) {
    const candSeat = oversightChain[ovIdx];
    lastTriedSeat = candSeat;
    const candMessages = injectEnforcerPostureTurns(
      baseMessages,
      cp.enforcer_posture_exchanges?.[candSeat.seat],
    );
    const candRouted = routeBatchRestItem({
      fam: candSeat.fam,
      model: candSeat.api_model,
      run_token: cp.run_token,
      cache_suffix: `ergo_oversight:${candSeat.seat}`,
      body: { model: candSeat.api_model, messages: candMessages },
    });
    const ovT0 = Date.now();
    try {
      const res = await transports.llm.call({
        stage: ovStage,
        seat: candSeat.seat,
        fam: candSeat.fam,
        model: candSeat.api_model,
        max_tokens: seatMaxTokens(candSeat),
        temperature: 0,
        timeout_ms: PANEL_CALL_TIMEOUT_MS,
        cache_key: candRouted.cache_key,
        conv_id: candRouted.cache_key,
        messages: candMessages,
      });
      costs.push(toCallCostEntry(ovStage, candSeat.seat, candSeat.api_model, res));
      oversightSeat = candSeat;
      messages = candMessages;
      routed = candRouted;
      replyText = String(res.text || '');
      logSlotProgress(ovStage, candSeat.seat, 'ergo_oversight', Date.now() - ovT0, true, `items=${items.length}`);
      break;
    } catch (err) {
      const beforeCostsLen = costs.length;
      collectPartialCosts(err, costs);
      const errMsg = err instanceof Error ? err.message : String(err);
      lastErrMsg = errMsg;
      if (costs.length === beforeCostsLen) {
        costs.push(toFailedCallCostEntry(ovStage, candSeat.seat, candSeat.api_model, Date.now() - ovT0, errMsg));
      }
      failedSeats.push(candSeat.seat);
      logSlotProgress(ovStage, candSeat.seat, 'ergo_oversight_err', Date.now() - ovT0, false, errMsg.slice(0, 120));
      if (ovIdx + 1 < oversightChain.length) {
        const nextSeat = oversightChain[ovIdx + 1];
        logs.push({
          run_token: cp.run_token,
          seat: items[0].seat,
          seat_role: seatRole,
          kind: 'enforcer_check',
          rule: 'E-ERGO-OVERSIGHT-FAILOVER',
          item: `${candSeat.seat}->${nextSeat.seat}`,
          reply_error: errMsg.slice(0, 500),
          cure_status: 'RECORD-ONLY',
          cure_reason: `OVERSIGHT FAILOVER (${stageLabel}): ${candSeat.seat} failed (${errMsg.slice(0, 140)}); failing over to ${nextSeat.seat}`,
          at: nowIso,
        });
      }
    }
  }

  if (!oversightSeat) {
    const fbWhy = `OVERSIGHT_FAIL_CLOSED_FALLBACK (${stageLabel}, seat=${lastTriedSeat.seat}${failedSeats.length > 1 ? `, tried=${failedSeats.join('->')}` : ''}): transport error (${lastErrMsg.slice(0, 160)}); override held (judge original line stands)`;
    for (const it of items) {
      vetoedById.set(it.id, fbWhy);
      logs.push({
        run_token: cp.run_token,
        seat: it.seat,
        seat_role: seatRole,
        kind: 'enforcer_check',
        rule: 'E-ERGO-OVERSIGHT',
        item: it.id,
        flagged_line: it.flagged_line,
        reply_error: lastErrMsg.slice(0, 500),
        cure_status: 'HELD',
        cure_reason: fbWhy,
        at: nowIso,
      });
    }
    return { approvedIds, vetoedById, logs, costs, oversightSeat: lastTriedSeat.seat };
  }

  const baseKjv =
    opts?.kjvMap instanceof Map
      ? opts.kjvMap
      : buildAuditOptsForCheckpoint(cp).kjvMap instanceof Map
        ? (buildAuditOptsForCheckpoint(cp).kjvMap as Map<string, string>)
        : new Map<string, string>();
  let ovKjvMap = await populateMissingEnforcerKjvMap(baseKjv, replyText, transports);

  const parsedMap = parseErgoOversightReplies(replyText, expectedIds);
  const checks = new Map<string, ReturnType<typeof checkEnforcerLine>>();
  const retryTargets: Array<{ promptId: string; item: ErgoOversightItem; reason: string }> = [];

  for (const { promptId, item } of promptRows) {
    const key = promptId.toUpperCase();
    const hit = parsedMap.get(key);
    if (!hit) {
      retryTargets.push({ promptId, item, reason: 'missing OVERSIGHT reply line for this ID' });
      continue;
    }
    let chk = checkLine(
      hit.why,
      'E-ERGO-OVERSIGHT',
      roundsText,
      ovKjvMap,
      { verdict: hit.decision === 'VETO' ? 'DISAGREE' : 'AGREE', flaggedLine: item.flagged_line, right: item.right },
    );
    if (chk.ok && hit.decision === 'APPROVE') {
      const bp = detectErgoApproveBothReadingsBoilerplate(hit.why, isLinkBreakingOversightOverride(item));
      if (bp.matched) {
        chk = { ...chk, ok: false, missing: [...chk.missing, bp.reason], reason: bp.reason };
      }
    }
    checks.set(key, chk);
    if (!chk.ok) {
      retryTargets.push({ promptId, item, reason: chk.reason });
    }
  }

  // At most 1 single batched warm-cache mechanical format retry if Ergo's own reply failed E-4L / >130c,
  // used "both-readings" boilerplate on APPROVE (`B2`), or omitted an ID.
  if (retryTargets.length > 0) {
    const hasBoilerplateTarget = retryTargets.some(r => /both-readings/i.test(r.reason));
    const retryLines = retryTargets.map(r => `- ${r.promptId} (${r.item.rule}): ${r.reason}`).join('\n');
    const retryUserPrompt = applyUndecidedToOversightRetryPrompt(
      'MECHANICAL OVERSIGHT FORMAT RETRY (E-ERGO-OVERSIGHT-RETRY): Fix these violations. Do not change a grade over a length or verse-count cap. ' +
        `Layers 1 to 3 are there only to justify Layer 4. Layer 4 does not justify Layer 1. [L3] holds at most 6 supporting KJV verses (6 verses MAX); [L4] Inference: ${CHAPTER2_LAYER4_RULE_VERBATIM} L4 field length MAX is 130 char. ${getEffectiveBarredL4PhrasesText()} Nor does a rule-only, count-only, or commitment-only [L4] (citing a rule, Commitment number, or premise/tally count without textual [L1]-[L3] exclusion or support). This binds every override, send-back, APPROVAL, and VETO alike. ` +
        (hasBoilerplateTarget
          ? `Where your OVERSIGHT APPROVE [L4] used barred "both-readings" or restatement prose (e.g., "does not exclude/force/settle", "leaves open", "both readings") that fails to reach the override grade, either prove the override grade directly from [L1]-[L3] (${L4_MAX_CHARS_RULE}) OR switch your decision to VETO. `
          : 'Keep your own APPROVE/VETO decision unchanged; ') +
        `Fix ONLY the validator error(s) listed below ([L1] one KJV verse quoted verbatim | [L2] Hebrew/Greek & Strong's when at issue | ${L3_MAX_VERSES_RULE}${opts?.withLinks ? enforcerLinksRetryClause() : ''} | ${L4_MAX_CHARS_RULE}) and reply with ONE OVERSIGHT: <id> -- APPROVE|VETO -- ... line per listed ID:\n\n` +
        retryLines,
    );
    const retryMsgs = [
      ...messages,
      { role: 'assistant', content: replyText },
      { role: 'user', content: retryUserPrompt },
    ];
    const retryStage = `${ovStage}_RETRY`;
    const retryT0 = Date.now();
    try {
      const retryRes = await transports.llm.call({
        stage: retryStage,
        seat: oversightSeat.seat,
        fam: oversightSeat.fam,
        model: oversightSeat.api_model,
        max_tokens: seatMaxTokens(oversightSeat),
        temperature: 0,
        timeout_ms: PANEL_CALL_TIMEOUT_MS,
        cache_key: routed.cache_key,
        conv_id: routed.cache_key,
        messages: retryMsgs,
      });
      costs.push(toCallCostEntry(retryStage, oversightSeat.seat, oversightSeat.api_model, retryRes));
      const retryText = String(retryRes.text || '');
      let recovered = 0;
      if (retryText.trim()) {
        ovKjvMap = await populateMissingEnforcerKjvMap(ovKjvMap, retryText, transports);
        const retryParsed = parseErgoOversightReplies(
          retryText,
          retryTargets.map(r => r.promptId),
        );
        for (const t of retryTargets) {
          const key = t.promptId.toUpperCase();
          const rh = retryParsed.get(key);
          if (!rh) continue;
          let rChk = checkLine(
            rh.why,
            'E-ERGO-OVERSIGHT',
            roundsText,
            ovKjvMap,
            { verdict: rh.decision === 'VETO' ? 'DISAGREE' : 'AGREE', flaggedLine: t.item.flagged_line, right: t.item.right },
          );
          if (rChk.ok && rh.decision === 'APPROVE') {
            const rBp = detectErgoApproveBothReadingsBoilerplate(rh.why, isLinkBreakingOversightOverride(t.item));
            if (rBp.matched) {
              rChk = { ...rChk, ok: false, missing: [...rChk.missing, rBp.reason], reason: rBp.reason };
            }
          }
          const linksOnly = checks.get(key)?.linksOnly;
          if (rChk.ok && !(linksOnly && rh.decision !== parsedMap.get(key)?.decision)) {
            parsedMap.set(key, rh);
            checks.set(key, rChk);
            recovered++;
          }
        }
      }
      logs.push({
        run_token: cp.run_token,
        seat: retryTargets[0].item.seat,
        seat_role: seatRole,
        kind: 'enforcer_check',
        rule: 'E-ERGO-OVERSIGHT-RETRY',
        item: retryTargets.map(t => t.promptId).join(','),
        prompt_sent: retryUserPrompt,
        full_reply: retryText,
        cure_status: 'RECORD-ONLY',
        cure_reason: `ERGO OVERSIGHT FORMAT RETRY (${stageLabel}, seat=${oversightSeat.seat}): attempted=${retryTargets.length} recovered=${recovered}`,
        at: nowIso,
      });
    } catch (err) {
      const retryBeforeCosts = costs.length;
      collectPartialCosts(err, costs);
      if (costs.length === retryBeforeCosts) {
        const retryErrMsg = err instanceof Error ? err.message : String(err);
        costs.push(
          toFailedCallCostEntry(retryStage, oversightSeat.seat, oversightSeat.api_model, Date.now() - retryT0, retryErrMsg),
        );
      }
    }
  }

  let vetoedCount = 0;
  let approvedCount = 0;
  let heldCount = 0;
  for (const { promptId, item } of promptRows) {
    const key = promptId.toUpperCase();
    const hit = parsedMap.get(key);
    const chk = checks.get(key);
    if (hit && hit.decision === 'APPROVE' && chk?.ok) {
      approvedCount++;
      approvedIds.add(item.id);
      logs.push({
        run_token: cp.run_token,
        seat: item.seat,
        seat_role: seatRole,
        kind: 'enforcer_check',
        rule: 'E-ERGO-OVERSIGHT',
        item: item.id,
        flagged_line: item.flagged_line,
        response_line: hit.raw_line,
        cure_status: 'APPROVE',
        cure_reason: `ERGO OVERSIGHT APPROVE (${stageLabel}, seat=${oversightSeat.seat}, rule=${item.rule}): ${hit.why}`,
        at: nowIso,
      });
    } else if (hit && hit.decision === 'VETO' && chk?.ok) {
      vetoedCount++;
      vetoedById.set(item.id, hit.why);
      logs.push({
        run_token: cp.run_token,
        seat: item.seat,
        seat_role: seatRole,
        kind: 'enforcer_check',
        rule: 'E-ERGO-OVERSIGHT',
        item: item.id,
        flagged_line: item.flagged_line,
        response_line: hit.raw_line,
        cure_status: 'VETO',
        cure_reason: `ERGO OVERSIGHT VETO (${stageLabel}, seat=${oversightSeat.seat}, rule=${item.rule}): ${hit.why}`,
        at: nowIso,
      });
    } else if (hit && hit.decision === 'VETO' && !chk?.ok) {
      heldCount++;
      const holdWhy = `OVERSIGHT_FAIL_CLOSED_VETO_FORMAT_FAIL (${stageLabel}, seat=${oversightSeat.seat}, rule=${item.rule}; E-4L failed: ${chk?.reason || 'ungrounded'}; override held, judge original line stands): ${hit.why}`;
      vetoedById.set(item.id, holdWhy);
      logs.push({
        run_token: cp.run_token,
        seat: item.seat,
        seat_role: seatRole,
        kind: 'enforcer_check',
        rule: 'E-ERGO-OVERSIGHT',
        item: item.id,
        flagged_line: item.flagged_line,
        response_line: hit.raw_line,
        cure_status: 'HELD',
        cure_reason: holdWhy,
        at: nowIso,
      });
    } else if (hit && hit.decision === 'APPROVE' && !chk?.ok) {
      heldCount++;
      const holdWhy = `OVERSIGHT_FAIL_CLOSED_APPROVE_FORMAT_FAIL (${stageLabel}, seat=${oversightSeat.seat}, rule=${item.rule}; E-4L failed: ${chk?.reason || 'ungrounded'}; override held, judge original line stands): ${hit.why}`;
      vetoedById.set(item.id, holdWhy);
      logs.push({
        run_token: cp.run_token,
        seat: item.seat,
        seat_role: seatRole,
        kind: 'enforcer_check',
        rule: 'E-ERGO-OVERSIGHT',
        item: item.id,
        flagged_line: item.flagged_line,
        response_line: hit.raw_line,
        cure_status: 'HELD',
        cure_reason: holdWhy,
        at: nowIso,
      });
    } else {
      heldCount++;
      const omitWhy = `OVERSIGHT_FAIL_CLOSED_OMITTED (${stageLabel}, seat=${oversightSeat.seat}, rule=${item.rule}): no reply for ${promptId}; override held (judge original line stands)`;
      vetoedById.set(item.id, omitWhy);
      logs.push({
        run_token: cp.run_token,
        seat: item.seat,
        seat_role: seatRole,
        kind: 'enforcer_check',
        rule: 'E-ERGO-OVERSIGHT',
        item: item.id,
        flagged_line: item.flagged_line,
        response_line: null,
        cure_status: 'HELD',
        cure_reason: omitWhy,
        at: nowIso,
      });
    }
  }

  logs.push({
    run_token: cp.run_token,
    seat: items[0].seat,
    seat_role: seatRole,
    kind: 'enforcer_check',
    rule: 'E-ERGO-OVERSIGHT',
    item: `${stageLabel}_SUMMARY`,
    prompt_sent: userPrompt,
    full_reply: replyText,
    cure_status: 'RECORD-ONLY',
    cure_reason: `ERGO OVERSIGHT SUMMARY (${stageLabel}, seat=${oversightSeat.seat}): reviewed=${items.length} approved=${approvedCount} vetoed=${vetoedCount} held=${heldCount}`,
    at: nowIso,
  });

  return { approvedIds, vetoedById, logs, costs, oversightSeat: oversightSeat.seat };
}

/**
 * Wave AU (`Ruling 127` backdoor closure): identifies `E-LAY` (`ADVERSE-PREM`) candidates targeting
 * `CONCEDED LINKS` / `CHALLENGER CONCEDED LINKS` and blocks `PANEL_CODE_SB_GROUND` from emitting
 * or applying `RIGHT: SPARED` / `RIGHT: COUNTED` / `RIGHT: DOES NOT FOLLOW` premise re-grades.
 */
export function isElayAdversePremCandidate(
  rule: string,
  flaggedLine: string,
  detectorNote = '',
): boolean {
  if (String(rule || '').trim().toUpperCase() !== 'E-LAY') return false;
  const cleanLine = String(flaggedLine || '').replace(/[*_`]+/g, '').trim();
  return (
    /^(?:(?:DEFENDER|CHALLENGER)\s+)?CONCEDED\s+LINKS\s*:/i.test(cleanLine) ||
    /\bADVERSE-PREM\b/i.test(String(detectorNote || ''))
  );
}

export function isBlockedPremiseRegradeRight(right?: string | null): boolean {
  return /^(?:SPARED|COUNTED|DOES\s+NOT\s+FOLLOW)$/i.test(String(right || '').trim());
}

/**
 * Wave AV (`BUG-R42-3`, closing `Ruling 127` guard gap on `E-LAY RESULT` & `E-LAY KEYSTONE`):
 * identifies `E-LAY` candidates targeting `RESULT:` or `KEYSTONE:` lines so Primary Enforcer
 * grounding checks four-layer presence ONLY and cannot smuggle `RIGHT: DOES NOT FOLLOW` or
 * opposite-direction verdict/keystone flips through `E-LAY` (rows `92207`, `92215`).
 */
export function isElayResultOrKeystoneCandidate(
  rule: string,
  flaggedLine: string,
  detectorNote = '',
): boolean {
  if (String(rule || '').trim().toUpperCase() !== 'E-LAY') return false;
  const cleanLine = String(flaggedLine || '').replace(/[*_`]+/g, '').trim();
  const note = String(detectorNote || '');
  return (
    /^(?:RESULT|(?:(?:DEFENDER|CHALLENGER)\s+)?KEYSTONE)\s*:/i.test(cleanLine) ||
    /\b(?:LAYERS\s+(?:RESULT|KEYSTONE)|an?\s+(?:adverse\s+)?(?:RESULT|KEYSTONE)\s+line)\b/i.test(note)
  );
}

export function isBlockedElayRegradeRight(
  rule: string,
  flaggedLine: string,
  right?: string | null,
  detectorNote = '',
): boolean {
  const normRight = String(right || '').replace(/[*_`]+/g, '').replace(/\s+/g, ' ').trim().toUpperCase();
  if (!normRight) return false;
  if (isElayAdversePremCandidate(rule, flaggedLine, detectorNote)) {
    return isBlockedPremiseRegradeRight(normRight);
  }
  if (!isElayResultOrKeystoneCandidate(rule, flaggedLine, detectorNote)) {
    return false;
  }
  if (isBlockedPremiseRegradeRight(normRight)) return true;
  const cleanLine = String(flaggedLine || '').replace(/[*_`]+/g, '').trim();
  if (/^RESULT\s*:/i.test(cleanLine)) {
    const curM = cleanLine.match(/^RESULT\s*:\s*(?:\([^)]*\)\s*)?(DEFENDER\s+WINS|CHALLENGER\s+WINS|UNDERDETERMINED|HELD|BROKEN|PARTIAL)\b/i);
    const curGrade = curM ? curM[1].replace(/\s+/g, ' ').toUpperCase() : '';
    const rightVerdictM = normRight.match(/^(DEFENDER\s+WINS|CHALLENGER\s+WINS|UNDERDETERMINED|HELD|BROKEN|PARTIAL)$/);
    if (rightVerdictM && (!curGrade || rightVerdictM[1] !== curGrade)) return true;
  } else if (/^(?:(?:DEFENDER|CHALLENGER)\s+)?KEYSTONE\s*:/i.test(cleanLine)) {
    const curM = cleanLine.match(/^(?:(?:DEFENDER|CHALLENGER)\s+)?KEYSTONE\s*:?\s*(?:D\d+|C\d+|CK)\b\s*(?:\([^)]*\)\s*)?(?:--|\u2014|\u2013|-|:)?\s*(STANDS|BROKEN|WITHDRAWN|CONCEDED|(?:DEFENDER|CHALLENGER)\s+LINK\s+BROKEN|PARTIAL)\b/i);
    const curGrade = curM ? curM[1].replace(/\s+/g, ' ').toUpperCase() : '';
    const rightKeyM = normRight.match(/^(STANDS|BROKEN|WITHDRAWN|CONCEDED|(?:DEFENDER|CHALLENGER)\s+LINK\s+BROKEN|PARTIAL)$/);
    if (rightKeyM && (!curGrade || rightKeyM[1] !== curGrade)) return true;
  }
  return false;
}

/**
 * Wave BA (`BUG-R49-3`): suppresses zero-delta same-grade `E-LAY DISAGREE` replies where
 * the Enforcer's `RIGHT: <grade>` equals the grade already present on the flagged line
 * (`KEYSTONE: D6 -- STANDS` with `RIGHT: STANDS`, `RESULT:` with matching verdict, or
 * `ANSWER CHECK: ... -- MISSES -- ...` with `RIGHT: MISSES`). Held cleanly before Oversight.
 */
export function isZeroDeltaSameGradeElayDisagree(
  rule: string,
  flaggedLine: string,
  right?: string | null,
): boolean {
  if (String(rule || '').trim().toUpperCase() !== 'E-LAY') return false;
  const normRight = String(right || '').replace(/[*_`]+/g, '').replace(/\s+/g, ' ').trim().toUpperCase();
  if (!normRight) return false;
  const cleanLine = String(flaggedLine || '').replace(/[*_`]+/g, '').trim();
  let curGrade = '';
  if (/^(?:(?:DEFENDER|CHALLENGER)\s+)?KEYSTONE\s*:/i.test(cleanLine)) {
    const m = cleanLine.match(
      /^(?:(?:DEFENDER|CHALLENGER)\s+)?KEYSTONE\s*:?\s*(?:D\d+|C\d+|CK)\b\s*(?:\([^)]*\)\s*)?(?:--|\u2014|\u2013|-|:)?\s*(STANDS|BROKEN|WITHDRAWN|CONCEDED|(?:DEFENDER|CHALLENGER)\s+LINK\s+BROKEN|PARTIAL)\b/i,
    );
    curGrade = m ? m[1].replace(/\s+/g, ' ').toUpperCase() : '';
  } else if (/^RESULT\s*:/i.test(cleanLine)) {
    const m = cleanLine.match(
      /^RESULT\s*:\s*(?:\([^)]*\)\s*)?(DEFENDER\s+WINS|CHALLENGER\s+WINS|UNDERDETERMINED|HELD|BROKEN|PARTIAL)\b/i,
    );
    curGrade = m ? m[1].replace(/\s+/g, ' ').toUpperCase() : '';
  } else if (/^ANSWER\s+CHECK\s*:/i.test(cleanLine)) {
    // Wave BA (`DEF-WBA-2`): strip quoted MEANS/ANSWER spans and capture the FIRST grade slot
    // after the `[CR/DR#]` tag so prose tails mentioning `-- MEETS` never overwrite the grade.
    const unquoted = cleanLine
      .replace(/"[^"\n]*"/g, '""')
      .replace(/\u201c[^\u201d\n]*\u201d/g, '""');
    const roundTagM = unquoted.match(/\[[CD]R[1-4][^\]]*\]/i);
    const afterRound = roundTagM && roundTagM.index !== undefined
      ? unquoted.slice(roundTagM.index + roundTagM[0].length)
      : unquoted;
    const gradeM = afterRound.match(/(?:--|\u2014|\u2013)\s*(MEETS|MISSES|FAILS)\b(?!\s*:)/i);
    curGrade = gradeM ? gradeM[1].toUpperCase() : '';
  }
  return Boolean(curGrade && normRight === curGrade);
}

/**
 * Wave BA (`WALL-15903 A2`, `Ruling 150`): prevents `pkgES2` from silently holding a first-sample
 * `E-ANS DISAGREE` that already passed `[L1]-[L3]` four-layer grounding (`four_layer_ok === true`).
 * Footed rows pass through as `cure_status: 'DISAGREE'` straight into `livePrimaryDisagrees` ->
 * Oversight (`runErgoOversightGate`); unfooted rows (`four_layer_ok !== true`) remain held by `pkgES2`.
 */
export function resolveEs2PassThroughHolds(
  jeRows: EnforcerLogEntry[],
  disagreements: Array<{ seat: string; id: string; rule: string; four_layer_ok?: boolean }>,
): { heldKeys: Set<string>; passedThroughKeys: Set<string> } {
  const heldKeys = new Set<string>();
  const passedThroughKeys = new Set<string>();
  const footedEansKeys = new Set<string>(
    (disagreements || [])
      .filter(d => d.rule === 'E-ANS' && d.four_layer_ok === true)
      .map(d => `${d.seat}|${d.id}`),
  );
  for (const r of jeRows || []) {
    if (r.rule !== 'E-ANS') continue;
    const cr = String(r.cure_reason || '');
    if (!/^(?:DISAGREE\s*--\s*)?ENFORCER HELD \(pkgES2/i.test(cr)) continue;
    const key = `${r.seat}|${r.item}`;
    if (footedEansKeys.has(key)) {
      r.cure_status = 'DISAGREE';
      r.cure_reason = cr.replace(
        /^(?:DISAGREE\s*--\s*)?ENFORCER HELD \(pkgES2[^)]*\)/i,
        'pkgES2 pass-through: first-sample DISAGREE footed on [L1]-[L3]; routed to Oversight',
      );
      passedThroughKeys.add(key);
    } else {
      heldKeys.add(key);
    }
  }
  return { heldKeys, passedThroughKeys };
}

/**
 * Shared cached Enforcer grounding helper (`WALL-15510/15514`, `#3080` architecture):
 * Routes code-detected Send-Back candidates (`pkgUNA`, `E-OOR`, `E-CHAIN`, `E-LAY`, `E-R398`, `E-ASSUME`)
 * AND Gate/Late-Gate candidates (`E-SCK`, `K-G7`, `K-CNT`, `E-GATE B7`, `E-RECHK`, `E-LAY`, `NOT APPLIED`)
 * through the warm cached `buildEnforcerSystemPrefix(cp.rounds)` (`cacheSuffix: 'judge_enforcer'`).
 *
 * Fail-closed guarantee: ONLY candidates where the Enforcer replies `DISAGREE` AND
 * `checkEnforcerFourLayerSubstance(...)` passes (`ok === true`) receive `four_layer_ok: true` with
 * the Enforcer's genuine four-layer justification; every declined, omitted, errored, transport-missing,
 * or non-substantive candidate stays `four_layer_ok: false`, is NOT SENT, and is logged `HELD`.
 */
export async function groundSendBackCandidatesWithEnforcer(
  cp: DebateCheckpoint,
  candidates: SendBackGroundCandidate[],
  transports: OrchestratorTransports | undefined,
  seatRole: 'panel' | 'alternate',
  stageLabel: string,
): Promise<SendBackGroundResult> {
  const groundedById = new Map<string, { four_layer_ok: boolean; right: string; why: string }>();
  const vetoedById = new Map<string, string>();
  const logs: EnforcerLogEntry[] = [];
  const costs: CallCostEntry[] = [];
  if (candidates.length === 0) {
    return { groundedById, vetoedById, logs, costs };
  }

  const nowIso = new Date().toISOString();
  const enfChain = resolveEnforcerFailoverChain(cp);
  const primaryEnf = enfChain[0] || cp.seats?.enforcer || null;
  const roundsText = Object.values(cp.rounds || {}).filter(Boolean).join('\n\n');

  if (!transports || !primaryEnf) {
    for (const c of candidates) {
      logs.push({
        run_token: cp.run_token,
        seat: c.seat,
        seat_role: seatRole,
        kind: 'enforcer_check',
        rule: c.rule,
        item: c.id,
        flagged_line: c.flagged_line,
        cure_status: 'HELD',
        cure_reason: `ENFORCER HELD (E-4L code/gate candidate not grounded: no enforcer transport or seat): ${c.detector_note}`,
        at: nowIso,
      });
    }
    return { groundedById, vetoedById, logs, costs };
  }

  // Assign canonical RX_ENF-parseable prompt IDs (`S1.1..Sn.1`) mapped 1:1 back to `c.id`.
  const promptRows = candidates.map((c, idx) => ({
    promptId: `S${idx + 1}.1`,
    cand: c,
  }));
  const itemsText = promptRows
    .map(({ promptId, cand }) => {
      const paired =
        cand.paired_lines && cand.paired_lines.length > 0
          ? `\nPAIRED LINES:\n${cand.paired_lines.map(l => `- ${l}`).join('\n')}`
          : '';
      return (
        `ITEM ${promptId.split('.')[0]} (${cand.rule}; seat ${cand.seat}):\n` +
        `REPLY LINE DUE FOR THIS ITEM: ${promptId}\n` +
        `FLAGGED JUDGE LINE: ${cand.flagged_line}${paired}\n` +
        `DETECTOR OBSERVATION: ${cand.detector_note}`
      );
    })
    .join('\n\n');

  const userPrompt =
    'CODE/GATE CANDIDATE FOUR-LAYER GROUNDING: A deterministic detector flagged each judge line below as a candidate for send-back. ' +
    'No send-back or Gate item may be sent to a judge without four-layer proof grounded in the exact words and verses at issue in THAT flagged line from the DEBATE ROUNDS record above. ' +
    `Layers 1 to 3 are there only to justify Layer 4. Layer 4 does not justify Layer 1. [L3] holds at most 6 supporting KJV verses (6 verses MAX); [L4] Inference: ${CHAPTER2_LAYER4_RULE_VERBATIM} L4 field length MAX is 130 char. ` +
    'A scope or a reading that the record does not state is not an inference. ' +
    `${getEffectiveBarredL4PhrasesText()} ([L4]: never restating the evidentiary bar.)\n` +
    'For EACH REPLY LINE DUE below, read the flagged line (and any paired lines) against the DEBATE ROUNDS record and reply with ONE line in exact ENFORCER form:\n' +
    '- To send this line back (four layers from the record back sending it back): ENFORCER: <id> -- DISAGREE -- RIGHT: <grade> -- [L1] <one Book Ch:V> "<exact KJV words>" | [L2] <Hebrew/Greek word (Strong\'s) and gloss when a word is at issue> | [L3] <distinct supporting Book Ch:V, at most 6 verses MAX> "<exact KJV words>" | [L4] <inference; L4 field length MAX is 130 char.>\n' +
    '- Allowed RIGHT: tokens: for E-LAY missing-layer items, use RIGHT: RE-EVALUATE (never DOES NOT FOLLOW, SPARED, COUNTED, or a grade flip); for mechanical self-contradiction items (E-GATE, E-GATE B7, E-RECHK, K-V), use RIGHT: DOES NOT FOLLOW or RIGHT: RE-EVALUATE (or RIGHT: NOT VOID on K-V); for AGREE (not sending back), use RIGHT: FOLLOWS.\n' +
    '- Not to send this line back (four layers from the record do NOT back sending it back): ENFORCER: <id> -- AGREE -- RIGHT: FOLLOWS -- [L1] <one Book Ch:V> "<exact KJV words>" | [L2] <Hebrew/Greek word (Strong\'s) and gloss when a word is at issue> | [L3] <distinct supporting Book Ch:V, at most 6 verses MAX> "<exact KJV words>" | [L4] <inference; L4 field length MAX is 130 char.>\n\n' +
    itemsText;

  const p2CommitFlags: Phase2CommitmentFlags | undefined = (() => {
    const btdCfg = resolveBadTestimonyDashboardConfig(cp.request?.bad_testimony_dashboard);
    if (!btdCfg.enabled) return undefined;
    if (!btdCfg.statementHeldAgainstGradesEnabled && !btdCfg.concedeByCountEnabled && !btdCfg.acknowledgmentEnabled) {
      return undefined;
    }
    return {
      statementHeldAgainstGradesEnabled: btdCfg.statementHeldAgainstGradesEnabled,
      concedeByCountEnabled: btdCfg.concedeByCountEnabled,
      acknowledgmentEnabled: btdCfg.acknowledgmentEnabled,
    };
  })();
  const messages = [
    { role: 'system', content: buildEnforcerSystemPrefix(cp.rounds, p2CommitFlags) },
    { role: 'user', content: userPrompt },
  ];

  let replyText = '';
  let primarySeatUsed: string = primaryEnf.seat;
  try {
    const called = await callEnforcerWithFailover(
      cp,
      transports,
      stageLabel,
      'judge_enforcer',
      messages,
      { temperature: 0 },
    );
    for (const cost of called.costs) costs.push(cost);
    replyText = called.res.text;
    primarySeatUsed = called.seat.seat;
  } catch (err) {
    collectPartialCosts(err, costs);
    const errMsg = err instanceof Error ? err.message : String(err);
    for (const c of candidates) {
      logs.push({
        run_token: cp.run_token,
        seat: c.seat,
        seat_role: seatRole,
        kind: 'enforcer_check',
        rule: c.rule,
        item: c.id,
        flagged_line: c.flagged_line,
        reply_error: errMsg.slice(0, 500),
        cure_status: 'HELD',
        cure_reason: `ENFORCER HELD (E-4L code/gate candidate grounding error: ${errMsg.slice(0, 180)}): ${c.detector_note}`,
        at: nowIso,
      });
    }
    return { groundedById, vetoedById, logs, costs };
  }

  const baseAuditKjv = buildAuditOptsForCheckpoint(cp).kjvMap;
  const baseKjvMap = baseAuditKjv instanceof Map ? baseAuditKjv : new Map<string, string>();
  const hydratedKjvMap = await populateMissingEnforcerKjvMap(baseKjvMap, replyText, transports);

  const metas: EnforcerItemMeta[] = promptRows.map(({ promptId, cand }) => ({
    id: promptId,
    seat: cand.seat,
    rule: cand.rule,
    flagged_line: cand.flagged_line,
  }));
  const parsed = parseEs2Replies(
    [{ ids: metas }],
    [{ choices: [{ message: { content: replyText } }] }],
  );

  // Wave AI (`WALL-15609` F1): evaluate first-pass DISAGREE lines and run AT MOST 1 single
  // batched warm-cache mechanical format retry for ONLY items failing four-layer/cap validation.
  const firstChecks = new Map<string, ReturnType<typeof checkEnforcerFourLayerSubstance>>();
  const retryFailed: Array<{ promptId: string; cand: SendBackGroundCandidate; reason: string }> = [];
  for (const { promptId, cand } of promptRows) {
    const hit = parsed.v2[promptId.toUpperCase()];
    if (!hit || hit.v !== 'DISAGREE') continue;
    if (
      isBlockedElayRegradeRight(cand.rule, cand.flagged_line, hit.right, cand.detector_note) ||
      isZeroDeltaSameGradeElayDisagree(cand.rule, cand.flagged_line, hit.right)
    ) {
      continue;
    }
    const chk = checkEnforcerFourLayerSubstance(
      hit.why,
      cand.rule,
      roundsText,
      hydratedKjvMap,
      { verdict: 'DISAGREE', flaggedLine: cand.flagged_line },
    );
    firstChecks.set(promptId.toUpperCase(), chk);
    if (!chk.ok) {
      retryFailed.push({ promptId, cand, reason: chk.reason });
    }
  }

  let effectiveKjvMap = hydratedKjvMap;
  const effectiveV2: Record<string, { v: string; right: string; why: string }> = { ...parsed.v2 };
  if (retryFailed.length > 0) {
    const retryLines = retryFailed.map(f => `- ${f.promptId} (${f.cand.rule}): ${f.reason}`).join('\n');
    const retryUserPrompt =
      'MECHANICAL ENFORCER FORMAT RETRY (WALL-15609 F1): Fix these violations. Do not change a grade over a length or verse-count cap. ' +
      `Keep your own substantive ruling unchanged; fix ONLY the validator error(s) listed below ([L1] one KJV verse quoted verbatim | [L2] Hebrew/Greek & Strong's when at issue | ${L3_MAX_VERSES_RULE} | ${L4_MAX_CHARS_RULE}) and reply with ONE ENFORCER: <id> line per listed ID:\n\n` +
      retryLines;
    try {
      const retryCalled = await callEnforcerWithFailover(
        cp,
        transports,
        `${stageLabel}_FORMAT_RETRY`,
        'judge_enforcer',
        [
          ...messages,
          { role: 'assistant', content: replyText },
          { role: 'user', content: retryUserPrompt },
        ],
        { temperature: 0 },
      );
      for (const cost of retryCalled.costs) costs.push(cost);
      const retryText = String(retryCalled.res.text || '');
      if (retryText.trim()) {
        effectiveKjvMap = await populateMissingEnforcerKjvMap(hydratedKjvMap, retryText, transports);
        const retryMetas: EnforcerItemMeta[] = retryFailed.map(({ promptId, cand }) => ({
          id: promptId,
          seat: cand.seat,
          rule: cand.rule,
          flagged_line: cand.flagged_line,
        }));
        const retryParsed = parseEs2Replies(
          [{ ids: retryMetas }],
          [{ choices: [{ message: { content: retryText } }] }],
        );
        let recovered = 0;
        for (const f of retryFailed) {
          const key = f.promptId.toUpperCase();
          const rh = retryParsed.v2[key];
          if (!rh || rh.v !== 'DISAGREE') continue;
          const rChk = checkEnforcerFourLayerSubstance(
            rh.why,
            f.cand.rule,
            roundsText,
            effectiveKjvMap,
            { verdict: 'DISAGREE', flaggedLine: f.cand.flagged_line },
          );
          if (rChk.ok) {
            effectiveV2[key] = rh;
            firstChecks.set(key, rChk);
            recovered++;
          }
        }
        logs.push({
          run_token: cp.run_token,
          seat: retryFailed[0].cand.seat,
          seat_role: seatRole,
          kind: 'enforcer_check',
          rule: 'E-ENF-GROUND-RETRY',
          item: retryFailed.map(f => f.promptId).join(','),
          prompt_sent: retryUserPrompt,
          full_reply: retryText,
          cure_status: 'RECORD-ONLY',
          cure_reason: `ENFORCER FORMAT RETRY (${stageLabel}): attempted=${retryFailed.length} recovered=${recovered}`,
          at: nowIso,
        });
      }
    } catch (err) {
      collectPartialCosts(err, costs);
    }
  }

  for (const { promptId, cand } of promptRows) {
    const key = promptId.toUpperCase();
    const hit = effectiveV2[key];
    if (!hit || hit.v !== 'DISAGREE') {
      logs.push({
        run_token: cp.run_token,
        seat: cand.seat,
        seat_role: seatRole,
        kind: 'enforcer_check',
        rule: cand.rule,
        item: cand.id,
        flagged_line: cand.flagged_line,
        response_line: hit ? `${promptId} -- ${hit.v}${hit.right ? ` -- RIGHT: ${hit.right}` : ''} -- ${hit.why}` : null,
        cure_status: 'HELD',
        cure_reason: `ENFORCER HELD (E-4L code/gate candidate declined/omitted: ${hit ? hit.v : 'NO REPLY'}): ${cand.detector_note}`,
        at: nowIso,
      });
      continue;
    }
    if (isBlockedElayRegradeRight(cand.rule, cand.flagged_line, hit.right, cand.detector_note)) {
      const kindTag = isElayAdversePremCandidate(cand.rule, cand.flagged_line, cand.detector_note)
        ? 'E-LAY ADVERSE-PREM enforces missing [L1]-[L4] layers on UNEXHIBITED lines only'
        : 'E-LAY RESULT/KEYSTONE enforces [L1]-[L4] layer presence only';
      logs.push({
        run_token: cp.run_token,
        seat: cand.seat,
        seat_role: seatRole,
        kind: 'enforcer_check',
        rule: cand.rule,
        item: cand.id,
        flagged_line: cand.flagged_line,
        response_line: `${promptId} -- DISAGREE -- RIGHT: ${hit.right} -- ${hit.why}`,
        cure_status: 'HELD',
        cure_reason: `ENFORCER HELD (Ruling 127: ${kindTag} and cannot re-grade RIGHT: ${hit.right}): ${hit.why}`,
        at: nowIso,
      });
      continue;
    }
    if (isZeroDeltaSameGradeElayDisagree(cand.rule, cand.flagged_line, hit.right)) {
      logs.push({
        run_token: cp.run_token,
        seat: cand.seat,
        seat_role: seatRole,
        kind: 'enforcer_check',
        rule: cand.rule,
        item: cand.id,
        flagged_line: cand.flagged_line,
        response_line: `${promptId} -- DISAGREE -- RIGHT: ${hit.right} -- ${hit.why}`,
        cure_status: 'HELD',
        cure_reason: `ENFORCER HELD (BUG-R49-3 zero-delta same-grade E-LAY DISAGREE: RIGHT: ${hit.right} matches flagged line): ${hit.why}`,
        at: nowIso,
      });
      continue;
    }
    const chk =
      firstChecks.get(key) ||
      checkEnforcerFourLayerSubstance(
        hit.why,
        cand.rule,
        roundsText,
        effectiveKjvMap,
        { verdict: 'DISAGREE', flaggedLine: cand.flagged_line },
      );
    if (!chk.ok) {
      logs.push({
        run_token: cp.run_token,
        seat: cand.seat,
        seat_role: seatRole,
        kind: 'enforcer_check',
        rule: cand.rule,
        item: cand.id,
        flagged_line: cand.flagged_line,
        response_line: `${promptId} -- DISAGREE${hit.right ? ` -- RIGHT: ${hit.right}` : ''} -- ${hit.why}`,
        cure_status: 'HELD',
        cure_reason: `ENFORCER HELD (E-4L code/gate candidate failed four-layer check): ${chk.reason} -- ${hit.why}`,
        at: nowIso,
      });
      continue;
    }
    groundedById.set(cand.id, {
      four_layer_ok: true,
      right: hit.right || '',
      why: hit.why,
    });
    logs.push({
      run_token: cp.run_token,
      seat: cand.seat,
      seat_role: seatRole,
      kind: 'enforcer_check',
      rule: cand.rule,
      item: cand.id,
      flagged_line: cand.flagged_line,
      response_line: `${promptId} -- DISAGREE${hit.right ? ` -- RIGHT: ${hit.right}` : ''} -- ${hit.why}`,
      cure_status: 'DISAGREE',
      cure_reason: `ENFORCER DISAGREE (E-4L grounded${hit.right ? `, right: ${hit.right}` : ''}): ${hit.why}`,
      at: nowIso,
    });
  }

  // Wave AJ (`W-AJ-6`): Second-Enforcer Oversight Gate (`E-ERGO-OVERSIGHT`) reviews EVERY
  // substantive Primary Enforcer `DISAGREE` before returning; any Ergo `VETO` strips the item so it
  // NEVER reaches the judge cure/send-back/gate prompt.
  // Wave AK (`W-AK-4`, `BUG-R32-4`, `WALL-15667 R3`): pure mechanical arithmetic/tally rules
  // (`K-G6`/`K-G7`/`K-G8`/`K-CNT`/`E-TALLY` & pure arithmetic `E-RECHK` count mismatches) bypass
  // substantive `E-ERGO-OVERSIGHT` veto, while substantive concession `E-RECHK` overrides still flow to Ergo.
  if (groundedById.size > 0) {
    const candById = new Map(candidates.map(c => [c.id, c]));
    const ovItems: ErgoOversightItem[] = [];
    for (const [id, g] of groundedById.entries()) {
      const c = candById.get(id);
      if (!c) continue;
      if (isDeterministicTallyRule(c.rule, c.detector_note)) continue;
      ovItems.push({
        id,
        seat: c.seat,
        rule: c.rule,
        flagged_line: c.flagged_line,
        right: g.right,
        why: g.why,
      });
    }
    if (ovItems.length > 0) {
      const ovRes = await runErgoOversightGate(cp, ovItems, transports, seatRole, stageLabel, {
        primarySeatUsed,
        kjvMap: effectiveKjvMap,
      });
      for (const l of ovRes.logs) logs.push(l);
      for (const c of ovRes.costs) costs.push(c);
      for (const [vid, vReason] of ovRes.vetoedById.entries()) {
        const candForVeto = candById.get(vid);
        // Wave BI (`BUG-TS57-3`): never allow Oversight to veto a mechanical Late-Gate `E-GATE B7`
        // self-contradiction when the flagged/paired lines show a direct mechanical contradiction
        // (e.g. `ANSWER CHECK` `MEETS` / `"spared"` vs. `CONCEDED LINKS` / `UNEXHIBITED`, TS57 Terra 1537).
        if (candForVeto && isMechanicalEGateB7Contradiction(candForVeto)) {
          logs.push({
            run_token: cp.run_token,
            seat: candForVeto.seat,
            seat_role: seatRole,
            kind: 'enforcer_check',
            rule: candForVeto.rule,
            item: vid,
            flagged_line: candForVeto.flagged_line,
            cure_status: 'DISAGREE',
            cure_reason: `OVERSIGHT VETO OVERRIDDEN (Wave BI mechanical E-GATE B7 self-contradiction preserved for Late Gate reconciliation): ${vReason}`,
            at: nowIso,
          });
          continue;
        }
        groundedById.delete(vid);
        vetoedById.set(vid, vReason);
        // Wave AJ v2 (`DEF-WAJ-3`): downgrade vetoed primary `DISAGREE` log row to `HELD`
        // (matching `ks3Logs` & `jeRows`) so Postgres never records an overturned override as active `DISAGREE`.
        for (const lr of logs) {
          if (lr.kind === 'enforcer_check' && lr.item === vid && lr.cure_status === 'DISAGREE') {
            lr.cure_status = 'HELD';
            lr.cure_reason = `ENFORCER VETOED (E-ERGO-OVERSIGHT): ${vReason} -- ${String(lr.cure_reason || '')}`;
          }
        }
      }
    }
  }

  return { groundedById, vetoedById, logs, costs };
}

/**
 * Wave AQ (`RULE E-PREM` per-premise split): collision-safe Send-Back grouping.
 * After Primary Enforcer and Oversight grade each individual premise independently, group all
 * surviving `E-PREM` `DISAGREE`s sharing the same `(seat, physical CONCEDED LINKS target_line)`
 * into ONE Send-Back item targeting that physical line and naming ONLY the challenged premise(s),
 * guaranteeing `sbApply` edits the physical `CONCEDED LINKS:` line ONCE with zero collisions.
 */
export function groupEPremDisagreementsForSendBack(
  disagreements: ReturnType<typeof runEnforcerAudit>['disagreements'],
  heldByEs2: Set<string> = new Set<string>(),
): Array<Record<string, unknown>> {
  const out: Array<Record<string, unknown>> = [];
  const ePremGroups = new Map<
    string,
    {
      outIdx: number;
      seat: string;
      physicalLine: string;
      items: ReturnType<typeof runEnforcerAudit>['disagreements'];
    }
  >();

  for (const d of disagreements) {
    if (d.rule === 'E-ANS' && heldByEs2.has(`${d.seat}|${d.id}`)) continue;
    if (d.rule === 'E-PREM') {
      const physicalLine = String(d.target_line || d.flagged_line || '').trim();
      const normKey = `${d.seat}|${physicalLine.replace(/[*_`]+/g, '').replace(/\s+/g, ' ').trim().toLowerCase()}`;
      const existing = ePremGroups.get(normKey);
      if (existing) {
        existing.items.push(d);
      } else {
        const outIdx = out.length;
        out.push({});
        ePremGroups.set(normKey, { outIdx, seat: d.seat, physicalLine, items: [d] });
      }
      continue;
    }
    out.push({
      seat: d.seat,
      rule: d.rule,
      line: d.flagged_line,
      why: d.right && !/^\(right:/i.test(String(d.reason || '').trim()) ? `(right: ${d.right}) ${d.reason}` : d.reason,
      enforcer_id: d.id,
      four_layer_ok: d.four_layer_ok === true,
      ...(d.judge_grade ? { judge_grade: d.judge_grade } : {}),
      ...(d.right ? { enforcer_right: d.right } : {}),
      ...(d.und ? { und: d.und } : {}),
      ...(d.lay ? { lay: d.lay } : {}),
    });
  }

  for (const grp of ePremGroups.values()) {
    const sorted = [...grp.items].sort((a, b) => (a.premise_num ?? 999) - (b.premise_num ?? 999));
    const side = /^\s*[*_`]*\s*CHALLENGER\b/i.test(grp.physicalLine) ? 'CHALLENGER' : 'DEFENDER';
    if (sorted.length === 1) {
      const d = sorted[0];
      const hasPrem = typeof d.premise_num === 'number';
      // W4 `N5`: avoid doubling `(right: X)` + `(RIGHT: X)` and preserve `und`/`lay` cleanly
      const whyStr = hasPrem
        ? `${d.right ? `(right: ${d.right}) ` : ''}Challenged premise ONLY: Premise ${d.premise_num} -- ${d.reason}. Keep all unchallenged premises unchanged.`
        : d.right && !/^\(right:/i.test(String(d.reason || '').trim())
          ? `(right: ${d.right}) ${d.reason}`
          : d.reason;
      out[grp.outIdx] = {
        seat: grp.seat,
        rule: 'E-PREM',
        line: grp.physicalLine,
        ...(hasPrem ? { item: `${side} PREMISE ${d.premise_num}`, premise_nums: [d.premise_num] } : {}),
        why: whyStr,
        enforcer_id: d.id,
        four_layer_ok: d.four_layer_ok === true,
        ...(d.judge_grade ? { judge_grade: d.judge_grade } : {}),
        ...(d.right ? { enforcer_right: d.right } : {}),
        ...(d.und ? { und: d.und } : {}),
        ...(d.lay ? { lay: d.lay } : {}),
      };
    } else {
      const nums = sorted
        .map(d => d.premise_num)
        .filter((n): n is number => typeof n === 'number');
      const uniqueRights = [...new Set(sorted.map(d => String(d.right || '').trim().toUpperCase()).filter(Boolean))];
      const combinedRight =
        uniqueRights.length === 1
          ? uniqueRights[0]
          : sorted.map(d => `Premise ${d.premise_num ?? '?'}: ${d.right || '?'}`).join('; ');
      const detailParts = sorted.map(
        d => `Premise ${d.premise_num ?? '?'}${d.right ? ` (right: ${d.right})` : ''} -- ${d.reason}`,
      );
      const firstUnd = sorted.find(d => d.und)?.und;
      const firstLay = sorted.find(d => d.lay)?.lay;
      out[grp.outIdx] = {
        seat: grp.seat,
        rule: 'E-PREM',
        line: grp.physicalLine,
        item: nums.length > 0 ? `${side} PREMISES ${nums.join(',')}` : `${side} CONCEDED LINKS`,
        ...(nums.length > 0 ? { premise_nums: nums } : {}),
        why: `Challenged premises ONLY (${sorted.length}): ${detailParts.join(' ; ')}. Keep all unchallenged premises unchanged and update the integer count to match.`,
        enforcer_id: sorted.map(d => d.id).join('+'),
        four_layer_ok: sorted.every(d => d.four_layer_ok === true),
        ...(combinedRight ? { enforcer_right: combinedRight } : {}),
        ...(firstUnd ? { und: firstUnd } : {}),
        ...(firstLay ? { lay: firstLay } : {}),
      };
    }
  }

  return out;
}

/**
 * Wave AR (`BUG-R38-1`) + Wave AS (`WALL-15804` / Run 39 `sol` symmetric contradiction guard):
 * Before queueing Stage-1 send-backs (covering BOTH primary panel AND alternate/reserve panel paths),
 * suppresses conflicting Stage-1 `E-KEY` overrides (logging `RECORD-ONLY`) in BOTH directions:
 * (1) `BUG-R38-1`: suppresses `E-KEY RIGHT: STANDS` whenever that seat already counts the Defender
 *     Keystone `D<n>`'s own premise in `CONCEDED LINKS` (send-back tests `E-PREM` only);
 * (2) Wave AS symmetric guard (Run 39 `sol`): suppresses `E-KEY RIGHT: BROKEN|WITHDRAWN` whenever
 *     the SAME Stage-1 batch contains an `E-PREM` disagreement on that SAME seat pushing `RIGHT: SPARED`
 *     on the Keystone `D<n>`'s premise (preventing contradictory `E-PREM SPARED` + `E-KEY BROKEN`
 *     send-backs on the same seat in the same batch).
 */
export function suppressStage1ConflictingEKeyStands(
  disagreements: ReturnType<typeof runEnforcerAudit>['disagreements'],
  jeRows: EnforcerLogEntry[],
  seatOutcomes: JudgeSeatOutcome[],
  rounds: DebateRoundsMap | null | undefined,
  meta?: { run_token?: string; seat_role?: 'panel' | 'alternate' },
): {
  disagreements: ReturnType<typeof runEnforcerAudit>['disagreements'];
  jeRows: EnforcerLogEntry[];
  suppressed: Array<{ seat: string; id: string; keyNum: number; mappedPrem: number | null; reason: string }>;
} {
  const seatMap = new Map<string, JudgeSeatOutcome>();
  for (const j of seatOutcomes || []) {
    if (j && j.seat) seatMap.set(j.seat, j);
  }
  const suppressedByKey = new Map<
    string,
    { seat: string; id: string; keyNum: number; mappedPrem: number | null; reason: string; flagged_line: string }
  >();
  const kept: ReturnType<typeof runEnforcerAudit>['disagreements'] = [];

  // Index same-batch `E-PREM RIGHT: SPARED` disagreements per seat so we detect `E-PREM SPARED`
  // + `E-KEY BROKEN|WITHDRAWN` contradictions on the Keystone premise.
  const sameBatchSparedEPremBySeat = new Map<
    string,
    Array<{ id: string; flagged_line: string; reason: string }>
  >();
  for (const d of disagreements || []) {
    const isEPrem = String(d.rule || '').trim().toUpperCase() === 'E-PREM';
    const rUp = String(d.right || '').trim().toUpperCase();
    const isSpared =
      rUp === 'SPARED' || (!rUp && /\bRIGHT\s*:\s*SPARED\b/i.test(String(d.reason || '')));
    if (isEPrem && isSpared && d.seat) {
      const arr = sameBatchSparedEPremBySeat.get(d.seat) || [];
      arr.push({ id: d.id, flagged_line: String(d.flagged_line || ''), reason: String(d.reason || '') });
      sameBatchSparedEPremBySeat.set(d.seat, arr);
    }
  }

  for (const d of disagreements || []) {
    const isEKey = String(d.rule || '').trim().toUpperCase() === 'E-KEY';
    const rightUp = String(d.right || '').trim().toUpperCase();
    const proposesStands =
      rightUp === 'STANDS' ||
      (!rightUp && /\bRIGHT\s*:\s*STANDS\b/i.test(String(d.reason || '')));
    const proposesBrokenOrWithdrawn =
      rightUp === 'BROKEN' ||
      rightUp === 'WITHDRAWN' ||
      (!rightUp && /\bRIGHT\s*:\s*(?:BROKEN|WITHDRAWN)\b/i.test(String(d.reason || '')));
    if (isEKey && (proposesStands || proposesBrokenOrWithdrawn)) {
      const outcome = seatMap.get(d.seat);
      if (outcome) {
        const hit = findDefenderKeystoneCountedPremise(outcome.raw_text, rounds, {
          fallbackKeystoneLine: d.flagged_line,
        });
        if (proposesStands && hit.counted && hit.keyNum !== null) {
          const premNote = hit.mappedPrem !== null ? ` (Premise ${hit.mappedPrem})` : '';
          const guardNote =
            `RECORD-ONLY (BUG-R38-1 Stage-1 E-KEY flip-flop guard): suppressed E-KEY RIGHT: STANDS because seat ${d.seat} ` +
            `already counts Keystone D${hit.keyNum}${premNote} in CONCEDED LINKS; send-back tests E-PREM only`;
          suppressedByKey.set(`${d.seat}|${d.id}`, {
            seat: d.seat,
            id: d.id,
            keyNum: hit.keyNum,
            mappedPrem: hit.mappedPrem,
            reason: guardNote,
            flagged_line: d.flagged_line,
          });
          continue;
        }
        if (proposesBrokenOrWithdrawn) {
          const keyNumResolved =
            hit.keyNum ??
            (() => {
              const km = String(d.flagged_line || '').match(/\bKEYSTONE\s*:\s*D(\d+)\b/i);
              return km ? Number(km[1]) : null;
            })();
          const sparedList = sameBatchSparedEPremBySeat.get(d.seat) || [];
          const matchingSpared =
            keyNumResolved !== null && sparedList.length > 0
              ? sparedList.find(sp => {
                  const hay = `${sp.flagged_line} ${sp.reason}`;
                  if (hit.mappedPrem !== null && new RegExp(`\\bPremise\\s+${hit.mappedPrem}\\b`, 'i').test(hay)) {
                    return true;
                  }
                  if (new RegExp(`\\b(?:LINK\\s+${keyNumResolved}|D${keyNumResolved})\\b`, 'i').test(hay)) {
                    return true;
                  }
                  return new RegExp(`\\bPremise\\s+${keyNumResolved}\\b`, 'i').test(hay);
                })
              : undefined;
          if (matchingSpared && keyNumResolved !== null) {
            const premNote = hit.mappedPrem !== null ? ` (Premise ${hit.mappedPrem})` : '';
            const guardNote =
              `RECORD-ONLY (Wave AS same-batch E-PREM SPARED + E-KEY ${rightUp || 'BROKEN'} contradiction guard): ` +
              `suppressed E-KEY RIGHT: ${rightUp || 'BROKEN'} on seat ${d.seat} because same-batch E-PREM (${matchingSpared.id}) ` +
              `pushes RIGHT: SPARED on Keystone D${keyNumResolved}${premNote}; send-back tests E-PREM only`;
            suppressedByKey.set(`${d.seat}|${d.id}`, {
              seat: d.seat,
              id: d.id,
              keyNum: keyNumResolved,
              mappedPrem: hit.mappedPrem,
              reason: guardNote,
              flagged_line: d.flagged_line,
            });
            continue;
          }
        }
      }
    }
    kept.push(d);
  }

  if (suppressedByKey.size === 0) {
    return { disagreements: kept, jeRows, suppressed: [] };
  }

  const matchedKeys = new Set<string>();
  const updatedRows = (jeRows || []).map(r => {
    const rk = `${r.seat}|${r.item}`;
    const sup = suppressedByKey.get(rk);
    if (sup && String(r.rule || '').toUpperCase() === 'E-KEY' && r.cure_status === 'DISAGREE') {
      matchedKeys.add(rk);
      return {
        ...r,
        cure_status: 'RECORD-ONLY',
        cure_reason: `${sup.reason} -- ${String(r.cure_reason || '').trim()}`.trim(),
      };
    }
    return r;
  });

  const nowIso = new Date().toISOString();
  for (const [rk, sup] of suppressedByKey.entries()) {
    if (matchedKeys.has(rk)) continue;
    const outcome = seatMap.get(sup.seat);
    updatedRows.push({
      run_token: meta?.run_token || '',
      seat: sup.seat,
      seat_role: meta?.seat_role || 'panel',
      judge_model: outcome?.api_model || '',
      kind: 'enforcer',
      rule: 'E-KEY',
      item: sup.id,
      flagged_line: sup.flagged_line,
      response_line: null,
      cure_status: 'RECORD-ONLY',
      cure_reason: sup.reason,
      at: nowIso,
    });
  }

  return {
    disagreements: kept,
    jeRows: updatedRows,
    suppressed: [...suppressedByKey.values()].map(({ seat, id, keyNum, mappedPrem, reason }) => ({
      seat,
      id,
      keyNum,
      mappedPrem,
      reason,
    })),
  };
}

/**
 * Shared Stage 15 / Alternate Enforcer runner (`NEW-TS2-3` + `NEW-TS2-5`):
 * 1. Runs K-S3 Cure Follow-Up Enforcer (honoring Rev 45 v2 Trim D-d1).
 * 2. Runs the 2-message cached Judge Enforcer (`buildJudgeEnforcerMessages`, shared
 *    `${run_token}:judge_enforcer:${enf.seat}` cache key) over extracted `E-ANS`/`E-COL`/
 *    `E-PREM`/`E-HOLD`/`E-KEY`/`E-RES` items for all active seats in `seatOutcomes`.
 * 3. Populates `sb_items` on each seat from enforcer `DISAGREE` rows and tags every
 *    logged row with `seat_role: seatRole` (`panel` or `alternate`).
 */
const ENF_PHASE_ORDER: Record<EnforcersPartialState['phase'], number> = {
  ks3_done: 1,
  primer_done: 2,
  batches_done: 3,
  retries_done: 4,
  format_retry_done: 5,
  primary_done: 6,
  oversight_done: 7,
};

/**
 * Wave BH (`BUG-TS56-3`): deterministic cross-judge Primary Enforcer `E-ANS` split detector.
 * Checks whether the Primary Enforcer graded the exact same `(side, round, verse)` `MEETS`
 * on one seated judge and `MISSES`/`FAILS` on another in the same run, emitting a clear
 * `[AUDIT: ENFORCER E-ANS SPLIT ...]` review note and `RECORD-ONLY` `enforcer_log` row.
 */
export function detectCrossJudgeEAnsSplits(
  jeItems: Array<{ id: string; seat: string; rule: string; line: string; grade?: string }>,
  jeRows: EnforcerLogEntry[],
  runToken: string,
  seatRole: 'panel' | 'alternate' = 'panel',
): { logs: EnforcerLogEntry[]; notes: string[] } {
  const itemByKey = new Map<string, { id: string; seat: string; rule: string; line: string; grade?: string }>();
  for (const it of jeItems || []) {
    if (String(it.rule || '').toUpperCase() !== 'E-ANS') continue;
    itemByKey.set(`${it.seat}|${it.id}`, it);
  }
  const byVerse = new Map<
    string,
    { side: string; round: string; verse: string; meetsSeats: Set<string>; missesSeats: Set<string> }
  >();
  for (const row of jeRows || []) {
    if (row.kind !== 'enforcer_check' || String(row.rule || '').toUpperCase() !== 'E-ANS') continue;
    const status = String(row.cure_status || '').trim().toUpperCase();
    if (status !== 'AGREE' && status !== 'DISAGREE') continue;
    const item = itemByKey.get(`${row.seat}|${row.item}`);
    const lineText = String(item?.line || row.flagged_line || '').replace(/[*_`]+/g, '').trim();
    const m = lineText.match(
      /^ANSWER\s+CHECK\s*:\s*([^-\u2014\u2013]+?)\s*(?:--|\u2014|\u2013)\s*\[((?:CR|DR)[1-4])\b/i,
    );
    if (!m) continue;
    const verse = m[1].replace(/\s+/g, ' ').trim();
    const round = m[2].toUpperCase();
    const side = round.startsWith('CR') ? 'DEFENDER' : 'CHALLENGER';
    let effectiveGrade: 'MEETS' | 'MISSES' | null = null;
    if (status === 'AGREE') {
      const origG = String(
        item?.grade ||
          (lineText.match(/(?:--|\u2014|\u2013)\s*(MEETS|MISSES|FAILS)\b/i)?.[1] || ''),
      )
        .trim()
        .toUpperCase();
      if (origG === 'MEETS') effectiveGrade = 'MEETS';
      else if (origG === 'MISSES' || origG === 'FAILS') effectiveGrade = 'MISSES';
    } else {
      const rightM = String(row.cure_reason || '').match(/\bRIGHT\s*:\s*(MEETS|MISSES|FAILS)\b/i);
      const rg = rightM ? rightM[1].toUpperCase() : '';
      if (rg === 'MEETS') effectiveGrade = 'MEETS';
      else if (rg === 'MISSES' || rg === 'FAILS') effectiveGrade = 'MISSES';
    }
    if (!effectiveGrade) continue;
    const key = `${side}|${round}|${verse.toLowerCase()}`;
    let bucket = byVerse.get(key);
    if (!bucket) {
      bucket = { side, round, verse, meetsSeats: new Set<string>(), missesSeats: new Set<string>() };
      byVerse.set(key, bucket);
    }
    if (effectiveGrade === 'MEETS') bucket.meetsSeats.add(row.seat);
    else bucket.missesSeats.add(row.seat);
  }
  const logs: EnforcerLogEntry[] = [];
  const notes: string[] = [];
  const nowIso = new Date().toISOString();
  for (const b of byVerse.values()) {
    if (b.meetsSeats.size === 0 || b.missesSeats.size === 0) continue;
    const meetsList = [...b.meetsSeats].sort().join(', ');
    const missesList = [...b.missesSeats].sort().join(', ');
    const note = `[AUDIT: ENFORCER E-ANS SPLIT -- ${b.side} [${b.round}] ${b.verse}: Primary Enforcer graded MEETS on (${meetsList}) vs MISSES/FAILS on (${missesList})]`;
    notes.push(note);
    logs.push({
      run_token: runToken,
      seat: 'panel',
      seat_role: seatRole,
      judge_model: null,
      kind: 'enforcer_check',
      rule: 'E-ANS-SPLIT',
      item: `${b.side}|${b.round}|${b.verse}`,
      flagged_line: `${b.side} [${b.round}] ${b.verse}`,
      cure_status: 'RECORD-ONLY',
      cure_reason: note,
      at: nowIso,
    });
  }
  return { logs, notes };
}

async function runJudgeEnforcerForSeats(
  cp: DebateCheckpoint,
  seatOutcomes: JudgeSeatOutcome[],
  transports: OrchestratorTransports | undefined,
  seatRole: 'panel' | 'alternate',
  stagePrefix: string,
  partial?: EnforcersPartialState | null,
): Promise<{
  outcomes: JudgeSeatOutcome[];
  logs: EnforcerLogEntry[];
  costs: CallCostEntry[];
  reviewNotes: string[];
  partial: EnforcersPartialState | null;
}> {
  const stepT0 = Date.now();
  const shouldYield = (): boolean => Date.now() - stepT0 >= ENFORCERS_STEP_BUDGET_MS;
  const resume = partial && partial.stage_prefix === stagePrefix ? partial : null;
  const resumeRank = resume ? ENF_PHASE_ORDER[resume.phase] : 0;
  const newCosts: CallCostEntry[] = [];
  const newLogs: EnforcerLogEntry[] = [];
  const newReviewNotes: string[] = [];
  const enfChain = resolveEnforcerFailoverChain(cp);
  const enf = enfChain[0] || cp.seats?.enforcer || null;
  const activeSeats = seatOutcomes.filter(j => !j.removed);
  const roundsText = Object.values(cp.rounds || {}).filter(Boolean).join('\n\n');
  const enfStage = stagePrefix === 'PANEL' ? 'JUDGE_ENFORCER' : `${stagePrefix}_ENFORCER`;
  const yieldPartial = (nextPartial: EnforcersPartialState) => {
    logSlotProgress(
      enfStage,
      enf?.seat || 'enforcer',
      'enforcer_yield',
      Date.now() - stepT0,
      true,
      `phase=${nextPartial.phase}`,
    );
    return {
      outcomes: seatOutcomes,
      logs: newLogs,
      costs: newCosts,
      reviewNotes: newReviewNotes,
      partial: nextPartial,
    };
  };

  const baseAuditKjv = buildAuditOptsForCheckpoint(cp).kjvMap;
  let auditKjvMap: Map<string, string> =
    baseAuditKjv instanceof Map ? baseAuditKjv : new Map<string, string>();

  // 1. K-S3 Cure Follow-Up Enforcer (Trim D-d1) with ASK 608 failover (skipped on resume >= ks3_done)
  // Wave R (`BUG-TS15-10`): drop cure items whose ONLY text is empty cure-status metadata
  // (`"answered: touches no declared link or listed premise, with reason"`, Run 15 `78763..78770`,
  // `78849`) and feed real flagged sentence + judge cure reply (`line` / `response_line`) instead.
  if (resumeRank < 1) {
    const CURE_META_ONLY_RE =
      /^(?:answered\s*:\s*)?(?:touches\s+no\s+declared\s+link\s+or\s+listed\s+premise,\s*with\s+reason|the\s+close\s+concession\s+is\s+counted|answered\s+NOT\s+HELD\b[^"]{0,40})$/i;
    const ks3Entries = activeSeats.flatMap(j =>
      j.drv_items
        .filter(it => it.rule === 'K-S3' && it.live !== false)
        .map(it => {
          const flagged = String(it.line || '').trim();
          const resp = String((it as { response_line?: unknown }).response_line || '').trim();
          const safeFlag = flagged && !CURE_META_ONLY_RE.test(flagged) ? flagged : '';
          const safeResp = resp && !CURE_META_ONLY_RE.test(resp) ? resp : '';
          return { seat: j.seat, item: it, safeFlag, safeResp };
        })
        .filter(e => Boolean(e.safeFlag || e.safeResp)),
    );
    const ks3Expected = ks3Entries.map((e, idx) => ({
      id: `K${idx + 1}.1`,
      seat: e.seat,
      rule: 'K-S3',
      line: e.safeFlag || e.safeResp,
    }));
    let ks3Reply: string | null = null;
    let ks3PrimarySeatUsed: string | null = enf?.seat || null;
    const ks3Stage = stagePrefix === 'PANEL' ? 'ENFORCERS' : `${stagePrefix}_KS3_ENFORCER`;
    let ks3MsgsSent: Array<{ role: string; content: string }> | null = null;
    if (ks3Entries.length > 0 && transports && enf) {
      const itemsText = ks3Entries
        .map((e, idx) => {
          const parts: string[] = [];
          if (e.safeFlag) parts.push(`FLAGGED: ${e.safeFlag}`);
          if (e.safeResp) parts.push(`JUDGE ANSWER: ${e.safeResp}`);
          return `ITEM K${idx + 1}.1 (K-S3; seat ${e.seat}):\n${parts.join('\n')}`;
        })
        .join('\n\n');
      const p2CommitFlags: Phase2CommitmentFlags | undefined = (() => {
        const btdCfg = resolveBadTestimonyDashboardConfig(cp.request?.bad_testimony_dashboard);
        if (!btdCfg.enabled) return undefined;
        if (!btdCfg.statementHeldAgainstGradesEnabled && !btdCfg.concedeByCountEnabled && !btdCfg.acknowledgmentEnabled) {
          return undefined;
        }
        return {
          statementHeldAgainstGradesEnabled: btdCfg.statementHeldAgainstGradesEnabled,
          concedeByCountEnabled: btdCfg.concedeByCountEnabled,
          acknowledgmentEnabled: btdCfg.acknowledgmentEnabled,
        };
      })();
      const msgs = buildEnforcerFollowupMessages(itemsText, p2CommitFlags);
      ks3MsgsSent = msgs;
      let called: Awaited<ReturnType<typeof callEnforcerWithFailover>>;
      try {
        called = await callEnforcerWithFailover(cp, transports, ks3Stage, 'enforcer', msgs);
      } catch (err) {
        collectPartialCosts(err, newCosts);
        throw attachPartialCosts(err, newCosts);
      }
      ks3Reply = called.res.text;
      ks3PrimarySeatUsed = called.seat.seat;
      for (const c of called.costs) newCosts.push(c);
    }
    let ks3KjvMap = ks3Reply
      ? await populateMissingEnforcerKjvMap(auditKjvMap, ks3Reply, transports)
      : auditKjvMap;
    // P1-S3-3: pass skipDeterministicScans:true on ks3Audit so scanPkgUnaLines does NOT run twice!
    const ks3Audit = runEnforcerAudit(activeSeats, ks3Expected, ks3Reply, cp.run_token, seatRole, roundsText, {
      skipDeterministicScans: true,
      kjvMap: ks3KjvMap,
    });
    let ks3Logs = [...ks3Audit.logs];
    let ks3Disagreements = [...ks3Audit.disagreements];

    // Wave AJ (`W-AJ-8`): WALL-15609 F1 single batched warm-cache mechanical format retry for K-S3
    // rows HELD on `E-4L` / `>130c` / `>6` verses.
    const ks3ExpectedById = new Map(ks3Expected.map(e => [e.id, e]));
    const ks3HeldTargets = ks3Logs.filter(
      r => r.item && ks3ExpectedById.has(r.item) && r.cure_status === 'HELD' && /^ENFORCER HELD \(E-4L\b/i.test(String(r.cure_reason || '')),
    );
    if (ks3HeldTargets.length > 0 && transports && enf && ks3MsgsSent && ks3Reply) {
      const retryExpected = ks3HeldTargets.map(r => ks3ExpectedById.get(r.item!)!).filter(Boolean);
      const retryPrompt =
        `MECHANICAL ENFORCER FORMAT RETRY (WALL-15609 F1 / K-S3): Fix these violations. Do not change a grade over a length or verse-count cap. Fix ONLY the four-layer/cap error(s) listed below ([L1] one KJV verse quoted verbatim | [L2] Hebrew/Greek & Strong's when at issue | ${L3_MAX_VERSES_RULE} | ${L4_MAX_CHARS_RULE}) while keeping your AGREE/DISAGREE ruling unchanged:\n\n` +
        ks3HeldTargets.map(r => `- ${r.item} (${r.rule}): ${String(r.cure_reason || '')}`).join('\n');
      try {
        const ks3RetryCall = await callEnforcerWithFailover(
          cp,
          transports,
          `${ks3Stage}_FORMAT_RETRY`,
          'enforcer',
          [...ks3MsgsSent, { role: 'assistant', content: ks3Reply }, { role: 'user', content: retryPrompt }],
          { temperature: 0 },
        );
        for (const c of ks3RetryCall.costs) newCosts.push(c);
        const ks3RetryText = String(ks3RetryCall.res.text || '');
        let ks3Recovered = 0;
        if (ks3RetryText.trim()) {
          ks3KjvMap = await populateMissingEnforcerKjvMap(ks3KjvMap, ks3RetryText, transports);
          const ks3RetryAudit = runEnforcerAudit(activeSeats, retryExpected, ks3RetryText, cp.run_token, seatRole, roundsText, {
            skipDeterministicScans: true,
            kjvMap: ks3KjvMap,
          });
          const recByItem = new Map<string, EnforcerLogEntry>();
          for (const lr of ks3RetryAudit.logs) {
            if (lr.item && lr.cure_status !== 'HELD' && lr.cure_status !== 'UNACKNOWLEDGED') {
              recByItem.set(lr.item, lr);
            }
          }
          if (recByItem.size > 0) {
            ks3Logs = ks3Logs.map(r => (r.item && recByItem.has(r.item) && r.cure_status === 'HELD' ? recByItem.get(r.item)! : r));
            ks3Recovered = recByItem.size;
          }
          const seenKs3D = new Set(ks3Disagreements.map(d => `${d.seat}|${d.id}`));
          for (const d of ks3RetryAudit.disagreements) {
            const dk = `${d.seat}|${d.id}`;
            if (!seenKs3D.has(dk)) {
              seenKs3D.add(dk);
              ks3Disagreements.push(d);
            }
          }
        }
        ks3Logs.push({
          run_token: cp.run_token,
          seat: retryExpected[0]?.seat || 'enforcer',
          seat_role: seatRole,
          kind: 'enforcer_check',
          rule: 'E-KS3-FORMAT-RETRY',
          item: retryExpected.map(e => e.id).join(',').slice(0, 200),
          prompt_sent: retryPrompt,
          full_reply: ks3RetryText,
          cure_status: 'RECORD-ONLY',
          cure_reason: `ENFORCER FORMAT RETRY (${ks3Stage}): attempted=${ks3HeldTargets.length} recovered=${ks3Recovered}`,
          at: new Date().toISOString(),
        });
      } catch (err) {
        collectPartialCosts(err, newCosts);
      }
    }

    // Wave AJ (`W-AJ-6`/`W-AJ-8`, Wave AJ v4 `R1`): ALWAYS route live K-S3 follow-up `DISAGREE`s
    // through `runErgoOversightGate` (even when `transports` is null/absent so it executes its own
    // fail-closed `OVERSIGHT_FAIL_CLOSED_SKIPPED` hold) so Ergo oversees 100% of Primary Enforcer overrides.
    const ks3LiveDisagrees = ks3Disagreements.filter(d => d.four_layer_ok === true);
    if (ks3LiveDisagrees.length > 0) {
      const ks3OvRes = await runErgoOversightGate(
        cp,
        ks3LiveDisagrees.map(d => ({
          id: `${d.seat}|${d.id}`,
          seat: d.seat,
          rule: d.rule,
          flagged_line: d.flagged_line,
          right: d.right || '',
          why: d.reason,
        })),
        transports,
        seatRole,
        ks3Stage,
        { primarySeatUsed: ks3PrimarySeatUsed, kjvMap: ks3KjvMap },
      );
      for (const c of ks3OvRes.costs) newCosts.push(c);
      if (ks3OvRes.vetoedById.size > 0) {
        ks3Disagreements = ks3Disagreements.filter(d => !ks3OvRes.vetoedById.has(`${d.seat}|${d.id}`));
        ks3Logs = ks3Logs.map(r => {
          const vReason = ks3OvRes.vetoedById.get(`${r.seat}|${r.item}`);
          if (vReason && r.cure_status === 'DISAGREE') {
            return {
              ...r,
              cure_status: 'HELD',
              cure_reason: `ENFORCER VETOED (E-ERGO-OVERSIGHT): ${vReason}`,
            };
          }
          return r;
        });
      }
      for (const l of ks3OvRes.logs) ks3Logs.push(l);
    }
    for (const l of ks3Logs) newLogs.push(l);
  }

  // 2. Core Substantive Judge Enforcer (batch primer #0 + parallel rest + split retry + pkgES2 resend + ASK 608 failover)
  //    + ALWAYS run deterministic Send-Back scans (`E-LAY`/`E-OOR`/`E-CHAIN`/`E-HOLD-UNA`/`E-REVCLOSE`) even when `jeItems.length === 0` (P1-S3-3)!
  const jeItems = extractJudgeEnforcerItems(activeSeats).filter(
    it => !RULING_127_STRIPPED_ENFORCER_RULES.has(it.rule),
  );
  if (resumeRank < 1 && jeItems.length > 0 && transports && enf && shouldYield()) {
    return yieldPartial({ stage_prefix: stagePrefix, phase: 'ks3_done' });
  }
  const closeConfirmedList = [
    ...(Array.isArray(cp.close_enforcer?.confirmed) ? (cp.close_enforcer!.confirmed as Array<{ side?: string; link?: number | string; why?: string }>) : []),
    ...(Array.isArray(cp.judge_contradiction_confirmed) ? (cp.judge_contradiction_confirmed as Array<{ side?: string; link?: number | string; why?: string }>) : []),
  ];
  const seatSbMap = new Map<string, Array<Record<string, unknown>>>();

  const appendDisagreementsToSeatMap = (
    disagreements: ReturnType<typeof runEnforcerAudit>['disagreements'],
    heldByEs2: Set<string>,
  ) => {
    const grouped = groupEPremDisagreementsForSendBack(disagreements, heldByEs2);
    for (const item of grouped) {
      const seat = String(item.seat || '');
      const list = seatSbMap.get(seat) || [];
      const { seat: _omitSeat, ...sbFields } = item;
      list.push({
        sid: `S${list.length + 1}`,
        ...sbFields,
      });
      seatSbMap.set(seat, list);
    }
  };

  if (resumeRank >= 7 && resume?.seat_sb_map) {
    for (const [seat, list] of Object.entries(resume.seat_sb_map)) {
      seatSbMap.set(seat, Array.isArray(list) ? list : []);
    }
  } else if (jeItems.length > 0 && transports && enf) {
    const CALL_CHARS = 40_000;
    const collectBatchPointsAtIssue = (items: typeof jeItems): string => {
      const seenPai = new Set<string>();
      const paiLines: string[] = [];
      for (const it of items) {
        for (const ln of it.at_issue_lines || []) {
          const t = String(ln || '').trim();
          if (t && !seenPai.has(t)) {
            seenPai.add(t);
            paiLines.push(t);
          }
        }
      }
      return paiLines.join('\n');
    };

    // Partition items into <= CALL_CHARS batches (Batch 0 = Cache Primer, Batches 1..N = Parallel Rest)
    const itemBatches: Array<typeof jeItems> = [[]];
    let curChars = 0;
    for (const it of jeItems) {
      const sz = it.line.length + 80;
      if (curChars + sz > CALL_CHARS && itemBatches[itemBatches.length - 1].length > 0) {
        itemBatches.push([]);
        curChars = 0;
      }
      itemBatches[itemBatches.length - 1].push(it);
      curChars += sz;
    }

    const builtBatches: EnforcerBuildBatch[] = itemBatches.map(batch => {
      const itemsText = batch
        .map(it => `ITEM ${it.id.split('.')[0]} (${it.rule}; seat ${it.seat}):\nREPLY LINE DUE FOR THIS ITEM: ${it.id}\n${it.line}`)
        .join('\n\n');
      const pointsAtIssue = collectBatchPointsAtIssue(batch);
      const btdCfgJe = resolveBadTestimonyDashboardConfig(cp.request?.bad_testimony_dashboard);
      const jeP2Flags: Phase2CommitmentFlags | undefined =
        btdCfgJe.enabled &&
        (btdCfgJe.statementHeldAgainstGradesEnabled || btdCfgJe.concedeByCountEnabled || btdCfgJe.acknowledgmentEnabled)
          ? {
              statementHeldAgainstGradesEnabled: btdCfgJe.statementHeldAgainstGradesEnabled,
              concedeByCountEnabled: btdCfgJe.concedeByCountEnabled,
              acknowledgmentEnabled: btdCfgJe.acknowledgmentEnabled,
            }
          : undefined;
      const msgs = buildJudgeEnforcerMessages(cp.rounds, itemsText, pointsAtIssue, jeP2Flags);
      return {
        ids: batch.map(it => ({
          id: it.id,
          seat: it.seat,
          rule: it.rule,
          grade: it.grade,
          flagged_line: it.line,
          item: it.id,
        })),
        body: {
          model: enf.api_model,
          max_tokens: seatMaxTokens(enf),
          messages: msgs,
        },
        model: enf.api_model,
        run_token: cp.run_token,
      };
    });

    let primaryEnfSeatUsed: string = resume?.primary_seat_used || enf.seat;
    const callBatch = async (b: EnforcerBuildBatch, batchIdx: number) => {
      const msgs = b.body?.messages || [];
      const bT0 = Date.now();
      let called: Awaited<ReturnType<typeof callEnforcerWithFailover>>;
      try {
        called = await callEnforcerWithFailover(
          cp,
          transports,
          batchIdx === 0 ? enfStage : `${enfStage}_BATCH_${batchIdx + 1}`,
          'judge_enforcer',
          msgs,
        );
      } catch (err) {
        collectPartialCosts(err, newCosts);
        throw attachPartialCosts(err, newCosts);
      }
      if (batchIdx === 0) primaryEnfSeatUsed = called.seat.seat;
      logSlotProgress(enfStage, called.seat.seat, batchIdx === 0 ? 'enforcer_primer' : 'enforcer_rest', Date.now() - bT0, true, `items=${b.ids?.length || 0}`);
      for (const c of called.costs) newCosts.push(c);
      return called.res;
    };

    // Primer batch #0 warms shared rounds prefix cache; rest batches run in parallel.
    // Wave BD (`v0.66.0`): yield between primer, rest batches, retries, format retry, ES2, and oversight
    // whenever elapsed >= `ENFORCERS_STEP_BUDGET_MS` (240s) so no step approaches Vercel's 800s ceiling.
    const batchResponses: Array<{ text: string; finish_reason: string | null }> = resume?.batch_responses
      ? resume.batch_responses.map(r => ({ text: String(r.text || ''), finish_reason: r.finish_reason ?? null }))
      : [];
    if (resumeRank < 2 && builtBatches.length > 0) {
      const r0 = await callBatch(builtBatches[0], 0);
      batchResponses.push({ text: r0.text, finish_reason: r0.finish_reason ?? null });
      if (builtBatches.length > 1 && shouldYield()) {
        return yieldPartial({
          stage_prefix: stagePrefix,
          phase: 'primer_done',
          primary_seat_used: primaryEnfSeatUsed,
          batch_responses: batchResponses,
        });
      }
    }
    if (resumeRank < 3) {
      if (builtBatches.length > 1) {
        const rest = await Promise.all(builtBatches.slice(1).map((b, i) => callBatch(b, i + 1)));
        for (const r of rest) {
          batchResponses.push({ text: r.text, finish_reason: r.finish_reason ?? null });
        }
      }
      if (shouldYield()) {
        return yieldPartial({
          stage_prefix: stagePrefix,
          phase: 'batches_done',
          primary_seat_used: primaryEnfSeatUsed,
          batch_responses: batchResponses,
        });
      }
    }

    let jeRows: EnforcerLogEntry[] = [];
    let jeDisagreements: ReturnType<typeof runEnforcerAudit>['disagreements'] = [];
    let retryBuiltBatches: EnforcerBuildBatch[] = [];
    let retryEnvelopes: Array<{ choices: Array<{ message: { content: string }; finish_reason: string }> }> = [];

    if (resumeRank < 4) {
      const combinedReply = batchResponses.map(r => r.text).filter(Boolean).join('\n');
      auditKjvMap = await populateMissingEnforcerKjvMap(auditKjvMap, combinedReply, transports);
      const jeAudit = runEnforcerAudit(activeSeats, jeItems, combinedReply, cp.run_token, seatRole, roundsText, {
        rounds: cp.rounds,
        kjvMap: auditKjvMap,
        closeConfirmed: closeConfirmedList,
        skipKs3Followup: true,
      });
      jeRows = jeAudit.logs.filter(l => l.item !== 'ENFORCER_FOLLOWUP');
      jeDisagreements = [...jeAudit.disagreements];

      // P0-14, P1-3 & P1-S3-3: REAL chunk splitting (<= 12 items per chunk) on missing-ID retry;
      // skip deterministic seat scans on retry chunks (no duplicate E-HOLD-UNA/K-S3!) AND merge
      // retry batches/responses into pkgES2 `runResendBuild`!
      if (jeAudit.missing_ids.length > 0) {
        const missingSet = new Set(jeAudit.missing_ids);
        const missingItems = [
          ...jeItems.filter(it => missingSet.has(it.id) && it.rule !== 'E-KEY'),
          ...jeItems.filter(it => missingSet.has(it.id) && it.rule === 'E-KEY'),
        ];
        if (missingItems.length > 0) {
          const RETRY_CHUNK_MAX = 12;
          const retryChunks: typeof missingItems[] = [];
          for (let ci = 0; ci < missingItems.length; ci += RETRY_CHUNK_MAX) {
            retryChunks.push(missingItems.slice(ci, ci + RETRY_CHUNK_MAX));
          }
          await Promise.all(
            retryChunks.map(async (chunk, chunkIdx) => {
              const retryText = chunk
                .map(it => `ITEM ${it.id.split('.')[0]} (${it.rule}; seat ${it.seat}):\nREPLY LINE DUE FOR THIS ITEM: ${it.id}\n${it.line}`)
                .join('\n\n');
              const retryPointsAtIssue = collectBatchPointsAtIssue(chunk);
              const btdCfgRetry = resolveBadTestimonyDashboardConfig(cp.request?.bad_testimony_dashboard);
              const retryP2Flags: Phase2CommitmentFlags | undefined =
                btdCfgRetry.enabled &&
                (btdCfgRetry.statementHeldAgainstGradesEnabled || btdCfgRetry.concedeByCountEnabled || btdCfgRetry.acknowledgmentEnabled)
                  ? {
                      statementHeldAgainstGradesEnabled: btdCfgRetry.statementHeldAgainstGradesEnabled,
                      concedeByCountEnabled: btdCfgRetry.concedeByCountEnabled,
                      acknowledgmentEnabled: btdCfgRetry.acknowledgmentEnabled,
                    }
                  : undefined;
              const retryMsgs = buildJudgeEnforcerMessages(cp.rounds, retryText, retryPointsAtIssue, retryP2Flags);
              const stageTag = retryChunks.length > 1 ? `${enfStage}_RETRY_${chunkIdx + 1}` : `${enfStage}_RETRY`;
              try {
                const rCall = await callEnforcerWithFailover(cp, transports, stageTag, 'judge_enforcer', retryMsgs);
                for (const c of rCall.costs) newCosts.push(c);
                retryBuiltBatches.push({
                  ids: chunk.map(it => ({
                    id: it.id,
                    seat: it.seat,
                    rule: it.rule,
                    grade: it.grade,
                    flagged_line: it.line,
                    item: it.id,
                  })),
                  body: {
                    model: rCall.seat.api_model,
                    max_tokens: seatMaxTokens(rCall.seat),
                    messages: retryMsgs,
                  },
                  model: rCall.seat.api_model,
                  run_token: cp.run_token,
                });
                retryEnvelopes.push({
                  choices: [{ message: { content: rCall.res.text }, finish_reason: rCall.res.finish_reason || 'stop' }],
                });
                auditKjvMap = await populateMissingEnforcerKjvMap(auditKjvMap, rCall.res.text, transports);
                const rAudit = runEnforcerAudit(activeSeats, chunk, rCall.res.text, cp.run_token, seatRole, roundsText, {
                  kjvMap: auditKjvMap,
                  skipDeterministicScans: true,
                  skipKs3Followup: true,
                });
                jeRows = [...jeRows, ...rAudit.logs.filter(l => l.item !== 'ENFORCER_FOLLOWUP')];
                for (const d of rAudit.disagreements) jeDisagreements.push(d);
                // Wave AA (`OP-ENF-ACK`): log any flag ID STILL omitted, answered NO ANSWER, or given a blank/under-grounded
                // statement after 1 bounded retry as `cure_status: 'UNACKNOWLEDGED'`.
                if (rAudit.missing_ids.length > 0) {
                  const stillMiss = new Set(rAudit.missing_ids);
                  const nowIsoAck = new Date().toISOString();
                  for (const it of chunk) {
                    if (!stillMiss.has(it.id)) continue;
                    jeRows.push({
                      run_token: cp.run_token,
                      seat: it.seat,
                      seat_role: seatRole,
                      kind: 'enforcer_check',
                      rule: it.rule,
                      item: it.id,
                      flagged_line: it.line || null,
                      response_line: null,
                      cure_status: 'UNACKNOWLEDGED',
                      cure_reason: `UNACKNOWLEDGED (OP-ENF-ACK): ${it.id} omitted, answered NO ANSWER, or lacked grounded statement after 1 bounded retry`,
                      at: nowIsoAck,
                    });
                  }
                }
              } catch (retryErr) {
                logSlotProgress(enfStage, enf.seat, 'retry_fail', 0, false, String(retryErr).slice(0, 120));
              }
            }),
          );
        }
      }
      if (shouldYield()) {
        return yieldPartial({
          stage_prefix: stagePrefix,
          phase: 'retries_done',
          primary_seat_used: primaryEnfSeatUsed,
          batch_responses: batchResponses,
          je_rows: jeRows,
          disagreements: jeDisagreements as unknown as Array<Record<string, unknown>>,
          retry_built_batches: retryBuiltBatches as unknown as Array<Record<string, unknown>>,
          retry_envelopes: retryEnvelopes,
        });
      }
    } else if (resumeRank < 6) {
      jeRows = [...(resume?.je_rows || [])];
      jeDisagreements = [...((resume?.disagreements || []) as unknown as ReturnType<typeof runEnforcerAudit>['disagreements'])];
      retryBuiltBatches = [...((resume?.retry_built_batches || []) as unknown as EnforcerBuildBatch[])];
      retryEnvelopes = [...(resume?.retry_envelopes || [])];
    }

    // Wave AJ (`W-AJ-4b`): single batched warm-cache mechanical format retry (`E-ENF-FORMAT-RETRY`)
    // for any Primary Enforcer `E-ANS`/`E-RES`/`E-COL`/`E-PREM`/`E-KEY`/`E-HOLD` row HELD solely on
    // `E-4L` / `>130c` `[L4]` / `>6` `[L3]` validation (fixes Run 31's 8 unretried 131-135c holds).
    if (resumeRank < 5) {
      const jeItemById = new Map(jeItems.map(it => [it.id, it]));
      const latestRowByItem = new Map<string, EnforcerLogEntry>();
      for (const r of jeRows) {
        if (r.item && jeItemById.has(r.item)) {
          latestRowByItem.set(r.item, r);
        }
      }
      const e4lHeldTargets: Array<{ item: (typeof jeItems)[number]; row: EnforcerLogEntry }> = [];
      for (const [itemId, row] of latestRowByItem.entries()) {
        if (
          row.cure_status === 'HELD' &&
          /^ENFORCER HELD \(E-4L\b/i.test(String(row.cure_reason || ''))
        ) {
          const it = jeItemById.get(itemId);
          if (it) e4lHeldTargets.push({ item: it, row });
        }
      }
      if (e4lHeldTargets.length > 0) {
        const fmtItems = e4lHeldTargets.map(t => t.item);
        const fmtErrorList = e4lHeldTargets
          .map(t => {
            const prevResp = t.row.response_line ? `\nPREVIOUS REPLY: ${t.row.response_line}` : '';
            return (
              `ITEM ${t.item.id.split('.')[0]} (${t.item.rule}; seat ${t.item.seat}):\n` +
              `REPLY LINE DUE FOR THIS ITEM: ${t.item.id}\n` +
              `FLAGGED JUDGE LINE: ${t.item.line}${prevResp}\n` +
              `VALIDATOR ERROR: ${String(t.row.cure_reason || '')}`
            );
          })
          .join('\n\n');
        const fmtPointsAtIssue = collectBatchPointsAtIssue(fmtItems);
        const fmtRetryUser =
          'MECHANICAL ENFORCER FORMAT RETRY (E-ENF-FORMAT-RETRY): Fix these violations. Do not change a grade over a length or verse-count cap. ' +
          `Keep your own substantive ruling unchanged; fix ONLY the validator error(s) listed below ([L1] one KJV verse quoted verbatim | [L2] Hebrew/Greek & Strong's when at issue | ${L3_MAX_VERSES_RULE} | ${L4_MAX_CHARS_RULE}) and reply with ONE ENFORCER: <id> line per listed ID:\n\n` +
          (fmtPointsAtIssue ? `POINTS AT ISSUE:\n${fmtPointsAtIssue}\n\n` : '') +
          fmtErrorList;
        const btdCfgFmt = resolveBadTestimonyDashboardConfig(cp.request?.bad_testimony_dashboard);
        const fmtP2Flags: Phase2CommitmentFlags | undefined =
          btdCfgFmt.enabled &&
          (btdCfgFmt.statementHeldAgainstGradesEnabled || btdCfgFmt.concedeByCountEnabled || btdCfgFmt.acknowledgmentEnabled)
            ? {
                statementHeldAgainstGradesEnabled: btdCfgFmt.statementHeldAgainstGradesEnabled,
                concedeByCountEnabled: btdCfgFmt.concedeByCountEnabled,
                acknowledgmentEnabled: btdCfgFmt.acknowledgmentEnabled,
              }
            : undefined;
        const fmtRetryMsgs = [
          { role: 'system', content: buildEnforcerSystemPrefix(cp.rounds, fmtP2Flags) },
          { role: 'user', content: fmtRetryUser },
        ];
        try {
          const fmtCall = await callEnforcerWithFailover(
            cp,
            transports,
            `${enfStage}_FORMAT_RETRY`,
            'judge_enforcer',
            fmtRetryMsgs,
            { temperature: 0 },
          );
          for (const c of fmtCall.costs) newCosts.push(c);
          const fmtReplyText = String(fmtCall.res.text || '');
          let fmtRecovered = 0;
          const retry1HeldByItem = new Map<string, EnforcerLogEntry>();
          const recoveredItemIds = new Set<string>();
          if (fmtReplyText.trim()) {
            retryBuiltBatches.push({
              ids: fmtItems.map(it => ({
                id: it.id,
                seat: it.seat,
                rule: it.rule,
                grade: it.grade,
                flagged_line: it.line,
                item: it.id,
              })),
              body: {
                model: fmtCall.seat.api_model,
                max_tokens: seatMaxTokens(fmtCall.seat),
                messages: fmtRetryMsgs,
              },
              model: fmtCall.seat.api_model,
              run_token: cp.run_token,
            });
            retryEnvelopes.push({
              choices: [{ message: { content: fmtReplyText }, finish_reason: fmtCall.res.finish_reason || 'stop' }],
            });
            auditKjvMap = await populateMissingEnforcerKjvMap(auditKjvMap, fmtReplyText, transports);
            const fmtAudit = runEnforcerAudit(activeSeats, fmtItems, fmtReplyText, cp.run_token, seatRole, roundsText, {
              kjvMap: auditKjvMap,
              skipDeterministicScans: true,
              skipKs3Followup: true,
            });
            const recoveredRowsByItem = new Map<string, EnforcerLogEntry>();
            for (const fr of fmtAudit.logs) {
              if (!fr.item || fr.item === 'ENFORCER_FOLLOWUP') continue;
              if (fr.cure_status !== 'HELD' && fr.cure_status !== 'UNACKNOWLEDGED') {
                recoveredRowsByItem.set(fr.item, fr);
                recoveredItemIds.add(fr.item);
              } else if (fr.cure_status === 'HELD') {
                retry1HeldByItem.set(fr.item, fr);
              }
            }
            if (recoveredRowsByItem.size > 0) {
              jeRows = jeRows.map(r => {
                if (
                  r.item &&
                  recoveredRowsByItem.has(r.item) &&
                  r.cure_status === 'HELD' &&
                  /^ENFORCER HELD \(E-4L\b/i.test(String(r.cure_reason || ''))
                ) {
                  return recoveredRowsByItem.get(r.item)!;
                }
                return r;
              });
              fmtRecovered = recoveredRowsByItem.size;
            }
            const existingDisagreeKeys = new Set(jeDisagreements.map(d => `${d.seat}|${d.id}`));
            for (const d of fmtAudit.disagreements) {
              const dk = `${d.seat}|${d.id}`;
              if (!existingDisagreeKeys.has(dk)) {
                existingDisagreeKeys.add(dk);
                jeDisagreements.push(d);
              }
            }
          }
          jeRows.push({
            run_token: cp.run_token,
            seat: e4lHeldTargets[0].item.seat,
            seat_role: seatRole,
            kind: 'enforcer_check',
            rule: 'E-ENF-FORMAT-RETRY',
            item: e4lHeldTargets.map(t => t.item.id).join(',').slice(0, 200),
            prompt_sent: fmtRetryUser,
            full_reply: fmtReplyText,
            cure_status: 'RECORD-ONLY',
            cure_reason: `ENFORCER FORMAT RETRY (${enfStage}): attempted=${e4lHeldTargets.length} recovered=${fmtRecovered}`,
            at: new Date().toISOString(),
          });

          // Wave BE (`WALL-15934` Item S2 / Ruling 165): bounded 1-shot targeted tighten retry
          // (`E-ENF-FORMAT-RETRY-2`) for any `[L4] > 130c` item that still survived retry 1 HELD
          // (respects `shouldYield()` step budget; 0 extra calls when retry 1 recovered all items).
          const isL4LenHold = (reason: unknown): boolean =>
            /\[L4\]\s+is\s+\d+\s+chars|L4\s+field\s+length\s+MAX\s+is\s+(?:130|240)/i.test(String(reason || ''));
          const survivingL4Targets = e4lHeldTargets
            .filter(t => {
              if (recoveredItemIds.has(t.item.id)) return false;
              const latest = retry1HeldByItem.get(t.item.id) || t.row;
              return (
                latest.cure_status === 'HELD' &&
                /^ENFORCER HELD \(E-4L\b/i.test(String(latest.cure_reason || '')) &&
                (isL4LenHold(t.row.cure_reason) || isL4LenHold(latest.cure_reason))
              );
            })
            .map(t => ({
              item: t.item,
              row: retry1HeldByItem.get(t.item.id) || t.row,
            }));

          if (survivingL4Targets.length > 0 && !shouldYield()) {
            const fmt2Items = survivingL4Targets.map(t => t.item);
            const fmt2ErrorList = survivingL4Targets
              .map(t => {
                const prevResp = t.row.response_line ? `\nPREVIOUS REPLY: ${t.row.response_line}` : '';
                return (
                  `ITEM ${t.item.id.split('.')[0]} (${t.item.rule}; seat ${t.item.seat}):\n` +
                  `REPLY LINE DUE FOR THIS ITEM: ${t.item.id}\n` +
                  `FLAGGED JUDGE LINE: ${t.item.line}${prevResp}\n` +
                  `VALIDATOR ERROR: ${String(t.row.cure_reason || '')}`
                );
              })
              .join('\n\n');
            const fmt2User =
              'TARGETED [L4] TIGHTEN RETRY (E-ENF-FORMAT-RETRY-2): Your previous retry still failed deterministic validation below. ' +
              `Keep your substantive ruling, [L1], [L2], and [L3] unchanged; ${L4_MAX_CHARS_RULE} Fix any listed OPEN/quote violation (use single quotes inside double quotes), replying with ONE ENFORCER: <id> line per listed ID:\n\n` +
              fmt2ErrorList;
            const fmt2Msgs = [
              { role: 'system', content: buildEnforcerSystemPrefix(cp.rounds, fmtP2Flags) },
              { role: 'user', content: fmt2User },
            ];
            try {
              const fmt2Call = await callEnforcerWithFailover(
                cp,
                transports,
                `${enfStage}_FORMAT_RETRY_2`,
                'judge_enforcer',
                fmt2Msgs,
                { temperature: 0 },
              );
              for (const c of fmt2Call.costs) newCosts.push(c);
              const fmt2ReplyText = String(fmt2Call.res.text || '');
              let fmt2Recovered = 0;
              if (fmt2ReplyText.trim()) {
                retryBuiltBatches.push({
                  ids: fmt2Items.map(it => ({
                    id: it.id,
                    seat: it.seat,
                    rule: it.rule,
                    grade: it.grade,
                    flagged_line: it.line,
                    item: it.id,
                  })),
                  body: {
                    model: fmt2Call.seat.api_model,
                    max_tokens: seatMaxTokens(fmt2Call.seat),
                    messages: fmt2Msgs,
                  },
                  model: fmt2Call.seat.api_model,
                  run_token: cp.run_token,
                });
                retryEnvelopes.push({
                  choices: [{ message: { content: fmt2ReplyText }, finish_reason: fmt2Call.res.finish_reason || 'stop' }],
                });
                auditKjvMap = await populateMissingEnforcerKjvMap(auditKjvMap, fmt2ReplyText, transports);
                const fmt2Audit = runEnforcerAudit(activeSeats, fmt2Items, fmt2ReplyText, cp.run_token, seatRole, roundsText, {
                  kjvMap: auditKjvMap,
                  skipDeterministicScans: true,
                  skipKs3Followup: true,
                });
                const recovered2ByItem = new Map<string, EnforcerLogEntry>();
                for (const fr of fmt2Audit.logs) {
                  if (!fr.item || fr.item === 'ENFORCER_FOLLOWUP') continue;
                  if (fr.cure_status !== 'HELD' && fr.cure_status !== 'UNACKNOWLEDGED') {
                    recovered2ByItem.set(fr.item, fr);
                  }
                }
                if (recovered2ByItem.size > 0) {
                  jeRows = jeRows.map(r => {
                    if (
                      r.item &&
                      recovered2ByItem.has(r.item) &&
                      r.cure_status === 'HELD' &&
                      /^ENFORCER HELD \(E-4L\b/i.test(String(r.cure_reason || ''))
                    ) {
                      return recovered2ByItem.get(r.item)!;
                    }
                    return r;
                  });
                  fmt2Recovered = recovered2ByItem.size;
                }
                const existingDisagreeKeys2 = new Set(jeDisagreements.map(d => `${d.seat}|${d.id}`));
                for (const d of fmt2Audit.disagreements) {
                  const dk = `${d.seat}|${d.id}`;
                  if (!existingDisagreeKeys2.has(dk)) {
                    existingDisagreeKeys2.add(dk);
                    jeDisagreements.push(d);
                  }
                }
              }
              jeRows.push({
                run_token: cp.run_token,
                seat: survivingL4Targets[0].item.seat,
                seat_role: seatRole,
                kind: 'enforcer_check',
                rule: 'E-ENF-FORMAT-RETRY-2',
                item: survivingL4Targets.map(t => t.item.id).join(',').slice(0, 200),
                prompt_sent: fmt2User,
                full_reply: fmt2ReplyText,
                cure_status: 'RECORD-ONLY',
                cure_reason: `ENFORCER FORMAT RETRY 2 (${enfStage}): attempted=${survivingL4Targets.length} recovered=${fmt2Recovered}`,
                at: new Date().toISOString(),
              });
            } catch (fmt2Err) {
              logSlotProgress(enfStage, enf.seat, 'format_retry_2_fail', 0, false, String(fmt2Err).slice(0, 120));
            }
          }
        } catch (fmtErr) {
          logSlotProgress(enfStage, enf.seat, 'format_retry_fail', 0, false, String(fmtErr).slice(0, 120));
        }
      }
      if (shouldYield()) {
        return yieldPartial({
          stage_prefix: stagePrefix,
          phase: 'format_retry_done',
          primary_seat_used: primaryEnfSeatUsed,
          batch_responses: batchResponses,
          je_rows: jeRows,
          disagreements: jeDisagreements as unknown as Array<Record<string, unknown>>,
          retry_built_batches: retryBuiltBatches as unknown as Array<Record<string, unknown>>,
          retry_envelopes: retryEnvelopes,
        });
      }
    }

    let finalDisagreements: ReturnType<typeof runEnforcerAudit>['disagreements'] = [];
    const heldByEs2 = new Set<string>();

    if (resumeRank < 6) {
      // Package B 1C second-sample resend (`pkgES2`: `runResendBuild` + `runEs2Adjudicate`) over initial + retry batches!
      const enfEnvelopes = batchResponses.map(r => ({
        choices: [{ message: { content: r.text }, finish_reason: r.finish_reason || 'stop' }],
      }));
      const resendPlan = runResendBuild({
        scope: seatRole === 'panel' ? 'panel' : 'alternate',
        enforcer_build: [...builtBatches, ...retryBuiltBatches],
        enforcer_call_executed: true,
        enforcer_responses: [...enfEnvelopes, ...retryEnvelopes],
      });
      const s2Tasks = resendPlan.filter(
        (x): x is Extract<(typeof resendPlan)[number], { ers_s2: true }> =>
          x.ers_resend === true && 'ers_s2' in x && x.ers_s2 === true,
      );
      if (s2Tasks.length > 0) {
        const s2Envelopes = await Promise.all(
          s2Tasks.map(async (task, ti) => {
            try {
              const s2Call = await callEnforcerWithFailover(
                cp,
                transports,
                `${enfStage}_ES2_${ti + 1}`,
                'judge_enforcer',
                task.body.messages,
                { temperature: 0 },
              );
              for (const c of s2Call.costs) newCosts.push(c);
              return { choices: [{ message: { content: s2Call.res.text }, finish_reason: s2Call.res.finish_reason || 'stop' }] };
            } catch {
              return { choices: [{ message: { content: '' }, finish_reason: 'error' }] };
            }
          }),
        );
        const adj = runEs2Adjudicate({
          scope: seatRole === 'panel' ? 'panel' : 'alternate',
          s2_build: s2Tasks,
          s2_responses: s2Envelopes,
          rows: jeRows as unknown as Array<Record<string, unknown>>,
        });
        jeRows = adj.rows as unknown as EnforcerLogEntry[];
        const es2Pass = resolveEs2PassThroughHolds(jeRows, jeDisagreements);
        for (const k of es2Pass.heldKeys) heldByEs2.add(k);
      }

      // Wave AR (`BUG-R38-1`): suppress Stage-1 `E-KEY RIGHT: STANDS` overrides (logging RECORD-ONLY)
      // whenever that seat already counts the Defender Keystone's own premise in CONCEDED LINKS,
      // BEFORE Oversight and Send-Back queueing (covers BOTH primary panel and alternate paths).
      const eKeyGuard = suppressStage1ConflictingEKeyStands(
        jeDisagreements,
        jeRows,
        seatOutcomes,
        cp.rounds,
        { run_token: cp.run_token, seat_role: seatRole },
      );
      finalDisagreements = eKeyGuard.disagreements;
      jeRows = eKeyGuard.jeRows;

      const pendingLiveDisagrees = finalDisagreements.filter(
        d =>
          d.four_layer_ok === true &&
          !(d.rule === 'E-ANS' && heldByEs2.has(`${d.seat}|${d.id}`)) &&
          !isDeterministicTallyRule(d.rule),
      );
      if (pendingLiveDisagrees.length > 0 && shouldYield()) {
        return yieldPartial({
          stage_prefix: stagePrefix,
          phase: 'primary_done',
          primary_seat_used: primaryEnfSeatUsed,
          je_rows: jeRows,
          disagreements: finalDisagreements as unknown as Array<Record<string, unknown>>,
          held_by_es2: [...heldByEs2],
        });
      }
    } else {
      jeRows = [...(resume?.je_rows || [])];
      finalDisagreements = [...((resume?.disagreements || []) as unknown as ReturnType<typeof runEnforcerAudit>['disagreements'])];
      for (const k of resume?.held_by_es2 || []) heldByEs2.add(k);
      const resumeCiteText = finalDisagreements
        .map(d => `${d.flagged_line || ''} ${d.right || ''} ${d.reason || ''}`)
        .join('\n');
      if (resumeCiteText.trim()) {
        auditKjvMap = await populateMissingEnforcerKjvMap(auditKjvMap, resumeCiteText, transports);
      }
    }

    // Wave AJ (`W-AJ-6`): Second-Enforcer Oversight Gate (`E-ERGO-OVERSIGHT`) over ALL surviving
    // live Primary Enforcer `DISAGREE`s (`E-HOLD`/`E-RES`/`E-KEY`/`E-PREM`/`E-COL`/`E-ANS`/`E-TALLY`)
    // BEFORE `appendDisagreementsToSeatMap`. Any Ergo `VETO` strips the disagreement so it NEVER
    // reaches the judge send-back prompt! (Code-made candidates with `four_layer_ok !== true` go
    // through `groundSendBackCandidatesWithEnforcer` below, which runs its own Oversight Gate.)
    const livePrimaryDisagrees = finalDisagreements.filter(
      d =>
        d.four_layer_ok === true &&
        !(d.rule === 'E-ANS' && heldByEs2.has(`${d.seat}|${d.id}`)) &&
        !isDeterministicTallyRule(d.rule),
    );
    if (livePrimaryDisagrees.length > 0) {
      const ovItems: ErgoOversightItem[] = livePrimaryDisagrees.map(d => ({
        id: `${d.seat}|${d.id}`,
        seat: d.seat,
        rule: d.rule,
        flagged_line: d.flagged_line,
        right: d.right || '',
        why: d.reason,
      }));
      const ovRes = await runErgoOversightGate(cp, ovItems, transports, seatRole, enfStage, {
        primarySeatUsed: primaryEnfSeatUsed,
        kjvMap: auditKjvMap,
      });
      for (const c of ovRes.costs) newCosts.push(c);
      if (ovRes.vetoedById.size > 0) {
        finalDisagreements = finalDisagreements.filter(d => !ovRes.vetoedById.has(`${d.seat}|${d.id}`));
        jeRows = jeRows.map(r => {
          const rk = `${r.seat}|${r.item}`;
          const vReason = ovRes.vetoedById.get(rk);
          if (vReason && r.cure_status === 'DISAGREE') {
            return {
              ...r,
              cure_status: 'HELD',
              cure_reason: `ENFORCER VETOED (E-ERGO-OVERSIGHT): ${vReason}`,
            };
          }
          return r;
        });
      }
      for (const l of ovRes.logs) jeRows.push(l);
    }

    for (const l of jeRows) newLogs.push(l);
    // Wave BH (`BUG-TS56-3`): deterministically detect cross-judge Primary Enforcer `E-ANS` splits
    // (same `(side, round, verse)` graded `MEETS` on one judge and `MISSES`/`FAILS` on another).
    const splitAudit = detectCrossJudgeEAnsSplits(jeItems, jeRows, cp.run_token, seatRole);
    for (const sl of splitAudit.logs) newLogs.push(sl);
    for (const sn of splitAudit.notes) newReviewNotes.push(sn);
    appendDisagreementsToSeatMap(finalDisagreements, heldByEs2);
  } else if (activeSeats.length > 0) {
    // P1-S3-3: even when `jeItems.length === 0` (or offline without LLM transports), ALWAYS run
    // deterministic Send-Back scans (`E-LAY`, `E-OOR`, `E-CHAIN`, `E-HOLD-UNA`, `E-REVCLOSE`)!
    const detOnly = runEnforcerAudit(activeSeats, [], null, cp.run_token, seatRole, roundsText, {
      rounds: cp.rounds,
      kjvMap: auditKjvMap,
      closeConfirmed: closeConfirmedList,
      skipKs3Followup: true,
    });
    for (const l of detOnly.logs) newLogs.push(l);
    appendDisagreementsToSeatMap(detOnly.disagreements, new Set<string>());
  }

  // P0-S3-4 + Wave AC v3 (`WALL-15510/15514` D1): merge per-seat sb_items, route EVERY ungrounded
  // code-made candidate (`four_layer_ok !== true`: `pkgUNA`, `E-OOR`, `E-CHAIN`, `E-LAY`, `E-R398`)
  // through `groundSendBackCandidatesWithEnforcer`, and enforce fail-closed `four_layer_ok === true`!
  const mergedPerSeat = new Map<string, Array<Record<string, unknown>>>();
  const codeGroundCandidates: SendBackGroundCandidate[] = [];
  for (const j of seatOutcomes) {
    const added = seatSbMap.get(j.seat) || [];
    const rawCombined = [...(j.sb_items || []), ...added];
    if (rawCombined.length === 0) continue;
    const deduped: Array<Record<string, unknown>> = [];
    const seen = new Set<string>();
    for (const item of rawCombined) {
      const normLn = String(item.line || '').replace(/[*_`]+/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
      const k = `${String(item.rule || '').toUpperCase()}|${normLn}`;
      if (normLn && seen.has(k)) continue;
      if (normLn) seen.add(k);
      const candKey = `${j.seat}|${deduped.length + 1}|${String(item.rule || 'E-HOLD')}`;
      const withKey = { ...item, __ground_id: candKey };
      deduped.push(withKey);
      if (item.four_layer_ok !== true) {
        codeGroundCandidates.push({
          id: candKey,
          seat: j.seat,
          rule: String(item.rule || 'E-HOLD'),
          flagged_line: String(item.line || ''),
          detector_note: String(item.why || item.rule || 'code-detected violation'),
        });
      }
    }
    mergedPerSeat.set(j.seat, deduped);
  }

  if (resumeRank < 7 && codeGroundCandidates.length > 0 && shouldYield()) {
    return yieldPartial({
      stage_prefix: stagePrefix,
      phase: 'oversight_done',
      seat_sb_map: Object.fromEntries(seatSbMap.entries()),
    });
  }

  let groundedCodeMap = new Map<string, { four_layer_ok: boolean; right: string; why: string }>();
  if (codeGroundCandidates.length > 0) {
    const gRes = await groundSendBackCandidatesWithEnforcer(
      cp,
      codeGroundCandidates,
      transports,
      seatRole,
      `${stagePrefix}_CODE_SB_GROUND`,
    );
    groundedCodeMap = gRes.groundedById;
    for (const l of gRes.logs) newLogs.push(l);
    for (const c of gRes.costs) newCosts.push(c);
  }

  const updated = seatOutcomes.map(j => {
    const deduped = mergedPerSeat.get(j.seat);
    if (!deduped || deduped.length === 0) return j;
    const verified: Array<Record<string, unknown>> = [];
    for (const item of deduped) {
      const gid = String(item.__ground_id || '');
      const rest = { ...item };
      delete rest.__ground_id;
      if (rest.four_layer_ok === true) {
        verified.push({ ...rest, sid: `S${verified.length + 1}` });
        continue;
      }
      const g = groundedCodeMap.get(gid);
      if (
        g &&
        g.four_layer_ok === true &&
        !isBlockedElayRegradeRight(String(rest.rule || ''), String(rest.line || ''), g.right, String(rest.why || ''))
      ) {
        // Wave AV (`BUG-R42-2`): preserve original detector reason (e.g., missing `"D6 vs C<m>"` collision
        // label on `E-LAY KEYSTONE`) alongside Enforcer four-layer grounding so the judge is never blindfolded.
        const origDetectorWhy = String(rest.why || '').trim();
        const enforcerGroundWhy = g.right ? `(right: ${g.right}) ${g.why}` : g.why;
        const whyGrounded =
          origDetectorWhy && !enforcerGroundWhy.includes(origDetectorWhy)
            ? `${origDetectorWhy} | ENFORCER GROUNDING: ${enforcerGroundWhy}`
            : enforcerGroundWhy;
        verified.push({
          ...rest,
          sid: `S${verified.length + 1}`,
          why: whyGrounded,
          ...(g.right ? { enforcer_right: g.right } : {}),
          four_layer_ok: true,
        });
      }
      // Fail-closed: ungrounded candidates (`four_layer_ok !== true`) are NOT added to `sb_items`.
    }
    return {
      ...j,
      sb_items: verified,
    };
  });

  return { outcomes: updated, logs: newLogs, costs: newCosts, reviewNotes: newReviewNotes, partial: null };
}

/**
 * Stage 15 (`ENFORCERS`):
 * 1. Runs K-S3 Cure Follow-Up Enforcer (honoring Rev 45 v2 Trim D-d1).
 * 2. Runs real 2-message cached Judge Enforcer (`JUDGE_ENFORCER`, `buildJudgeEnforcerMessages`)
 *    over extracted `E-ANS`/`E-COL`/`E-PREM`/`E-HOLD`/`E-KEY`/`E-RES` items from seated judgments.
 * 3. Populates `outcome.sb_items` on each judge seat from enforcer `DISAGREE` rows so
 *    `stageSendbackRereadGate` executes live Send-Back -> Reread -> Gate!
 * 4. Wave BD (`v0.66.0`): checkpoints mid-stage via `cp.enforcers_partial` whenever elapsed
 *    exceeds `ENFORCERS_STEP_BUDGET_MS` (240s), yielding back to `stage_cursor: 'ENFORCERS'`
 *    for automatic chained continuation under Vercel's 800s ceiling.
 */
export async function stageEnforcers(
  cp: DebateCheckpoint,
  transports?: OrchestratorTransports,
): Promise<DebateCheckpoint> {
  if (isWaveBjLedgerPanel(cp.panel_judgments, cp)) {
    return centralEnforcerReadBefore(cp) ?? (await runWaveBjCentralEnforcer({ ...cp, early_central_enforcer: undefined }, transports));
  }
  // Delegates to runJudgeEnforcerForSeats (primary -> enforcer2 failover chain).
  const enfRes = await runJudgeEnforcerForSeats(
    cp,
    cp.panel_judgments,
    transports,
    'panel',
    'PANEL',
    cp.enforcers_partial || null,
  );
  const mergedEnfStateNotes = [
    ...(cp.enforcer_state?.review_notes || []),
    ...(enfRes.reviewNotes || []),
  ];
  const mergedEnfStatePatch =
    enfRes.reviewNotes.length > 0
      ? {
          enforcer_state: {
            ...(cp.enforcer_state || {
              cec_log: [],
              jcc_log: [],
              acx_log: [],
              press_checks: [],
              m524_vq: [],
              sb_items: [],
              alt_tried: [],
              drv_removed: [],
              review_notes: [],
            }),
            review_notes: mergedEnfStateNotes,
          },
        }
      : {};
  if (enfRes.partial) {
    return {
      ...cp,
      enforcer_log: [...cp.enforcer_log, ...enfRes.logs],
      call_costs: [...cp.call_costs, ...enfRes.costs],
      enforcer_seats_used: mergeEnforcerSeatsUsed(cp.enforcer_seats_used, enfRes.costs),
      ...mergedEnfStatePatch,
      enforcers_partial: enfRes.partial,
      stage_cursor: 'ENFORCERS',
    };
  }
  return {
    ...cp,
    panel_judgments: enfRes.outcomes,
    enforcer_log: [...cp.enforcer_log, ...enfRes.logs],
    call_costs: [...cp.call_costs, ...enfRes.costs],
    enforcer_seats_used: mergeEnforcerSeatsUsed(cp.enforcer_seats_used, enfRes.costs),
    ...mergedEnfStatePatch,
    enforcers_partial: null,
    stage_cursor: 'SENDBACK_REREAD_GATE',
  };
}

function postAlternatesNextStage(cp: DebateCheckpoint): 'FACTUAL_APPEAL' | 'SCORE_PANEL' {
  return cp.flags.enableFactualAppeal ? 'FACTUAL_APPEAL' : 'SCORE_PANEL';
}

function toBnsFacts(cp: DebateCheckpoint): BnsFactSpec[] {
  const raw = cp.assume_check?.both_not_stated || [];
  return raw.map(x => ({
    side: x.side,
    n: x.premise_num,
    fact: x.fact,
  }));
}

async function runSeatSendBackOnly(
  cp: DebateCheckpoint,
  outcome: JudgeSeatOutcome,
  transports: OrchestratorTransports | undefined,
  stagePrefix: string,
  seatRole: 'panel' | 'alternate' = 'panel',
): Promise<{
  pending: PendingSendbackSeatResult | null;
  costs: CallCostEntry[];
  logs: EnforcerLogEntry[];
  itemsSent: number;
}> {
  const seatRawSb: SendBackItemSpec[] = Array.isArray(outcome.sb_items)
    ? (outcome.sb_items as unknown as SendBackItemSpec[])
    : [];
  const acxEnv = cp.assume_check
    ? {
        m524: true,
        facts: (cp.assume_check.both_not_stated || []).map(x => ({
          side: x.side,
          n: x.premise_num,
          fact: x.fact,
          both_not_stated: true,
        })),
      }
    : null;

  // Wave AC v3 (`WALL-15510/15514` D1): extract any `E-ASSUME` candidates (`extractAcxItems`) and
  // collect any remaining ungrounded `seatRawSb` candidates (`four_layer_ok !== true`), route ALL of
  // them through `groundSendBackCandidatesWithEnforcer`, and pass ONLY verified `four_layer_ok === true`
  // items to `runSendBackBuild` and `buildSendBackUserPrompt` (fail-closed).
  const acxCandidates = cp.flags.assume_enforce && acxEnv
    ? extractAcxItems(acxEnv, outcome.raw_text || '', { assume_enforce: true }).map((it, idx) => ({
        sid: `ACX${idx + 1}`,
        rule: it.rule || 'E-ASSUME',
        line: it.line,
        why: it.why,
        four_layer_ok: false,
      }))
    : [];

  const combinedInput: SendBackItemSpec[] = [...seatRawSb, ...acxCandidates];
  const ungroundedCandidates: SendBackGroundCandidate[] = [];
  const keyedInput = combinedInput.map((it, idx) => {
    const gid = `${outcome.seat}|SB${idx + 1}|${String(it.rule || 'E-ANS')}`;
    if (it.four_layer_ok !== true) {
      ungroundedCandidates.push({
        id: gid,
        seat: outcome.seat,
        rule: String(it.rule || 'E-ANS'),
        flagged_line: String(it.line || ''),
        detector_note: String(it.why || it.rule || 'ungrounded send-back candidate'),
      });
    }
    return { gid, it };
  });

  const costs: CallCostEntry[] = [];
  const logs: EnforcerLogEntry[] = [];
  let groundedById = new Map<string, { four_layer_ok: boolean; right: string; why: string }>();
  if (ungroundedCandidates.length > 0) {
    const gRes = await groundSendBackCandidatesWithEnforcer(
      cp,
      ungroundedCandidates,
      transports,
      seatRole,
      `${stagePrefix}_SENDBACK_GROUND`,
    );
    groundedById = gRes.groundedById;
    for (const l of gRes.logs) logs.push(l);
    for (const c of gRes.costs) costs.push(c);
  }

  const verifiedItems: SendBackItemSpec[] = [];
  for (const { gid, it } of keyedInput) {
    if (it.four_layer_ok === true) {
      verifiedItems.push(it);
      continue;
    }
    const g = groundedById.get(gid);
    if (g && g.four_layer_ok === true) {
      verifiedItems.push({
        ...it,
        why: g.right ? `(right: ${g.right}) ${g.why}` : g.why,
        four_layer_ok: true,
      });
    }
  }

  const sbBuilt = runSendBackBuild(verifiedItems, cp.flags, true, {
    acxEnvelope: null,
    verdictRaw: outcome.raw_text,
  });

  if (sbBuilt.items.length === 0 || !transports) {
    return { pending: null, costs, logs, itemsSent: 0 };
  }

  const baseThread = outcome.conversation_messages || [];
  const tail = buildAgreementReminderTail(baseThread);
  const sbPrompt = buildSendBackUserPrompt(
    sbBuilt.items.map(it => ({
      sid: it.sid,
      rule: String(it.rule || 'E-ANS'),
      flagged_line: it.line || null,
      reason: String(it.why || it.rule || 'E-ANS'),
      four_layer_ok: it.four_layer_ok === true,
    })),
    tail,
  );
  if (!sbPrompt.trim()) {
    return { pending: null, costs, logs, itemsSent: 0 };
  }
  const sbMessages = [...baseThread, { role: 'user', content: sbPrompt }];
  const cacheKey = buildCureCacheKey(cp.run_token, outcome.pool_seat || outcome.seat, null, 'judge');
  const maxTok = seatMaxTokens(findSeatConfig(cp, outcome.seat));

  const sbT0 = Date.now();
  const sbRes = await transports.llm.call({
    stage: `${stagePrefix}_SENDBACK`,
    seat: outcome.seat,
    fam: outcome.fam,
    model: outcome.api_model,
    max_tokens: maxTok,
    timeout_ms: PANEL_CALL_TIMEOUT_MS,
    cache_key: cacheKey,
    conv_id: cacheKey,
    messages: sbMessages,
  });
  logSlotProgress(
    `${stagePrefix}_SENDBACK`,
    outcome.seat,
    'sendback',
    Date.now() - sbT0,
    true,
    `items=${sbBuilt.items.length} finish=${sbRes.finish_reason || 'unknown'}`,
  );
  costs.push(toCallCostEntry(`${stagePrefix}_SENDBACK`, outcome.seat, outcome.api_model, sbRes));

  return {
    pending: {
      seat: outcome.seat,
      sb_items: sbBuilt.items,
      sb_reply: sbRes.text,
      sb_messages: sbMessages,
      tail,
      sb_finish_reason: sbRes.finish_reason ?? sbRes.normalized_finish_reason ?? null,
      sb_output_tokens: sbRes.completion_tokens ?? sbRes.call_cost?.o ?? null,
    },
    costs,
    logs,
    itemsSent: sbBuilt.items.length,
  };
}

async function runSeatRereadAndGateFromPending(
  cp: DebateCheckpoint,
  outcome: JudgeSeatOutcome,
  pending: PendingSendbackSeatResult,
  transports: OrchestratorTransports | undefined,
  seatRole: 'panel' | 'alternate',
  stagePrefix: string,
): Promise<{
  outcome: JudgeSeatOutcome;
  logs: EnforcerLogEntry[];
  costs: CallCostEntry[];
  lateGateItems: GateItemSpec[];
}> {
  const stageStartMs = Date.now();
  const bnsFacts = toBnsFacts(cp);
  const costs: CallCostEntry[] = [];
  const extraLogs: EnforcerLogEntry[] = [];
  const cacheKey = buildCureCacheKey(cp.run_token, outcome.pool_seat || outcome.seat, null, 'judge');
  const maxTok = seatMaxTokens(findSeatConfig(cp, outcome.seat));

  // Second-Reading (Reread) Enforcer call on replaced CHANGE TO lines (`P1-S3-2` live `Reread Build` parity):
  // 1) Strictly gated on `cp.flags.reread_enabled === true` (default `false` matching live Rev 49 `Init Seats` REV13 Option 1).
  // 2) Filtered strictly to LLM-enforcer items (`/^\(right\s*:/i` or `enforcer_right`, excluding deterministic rules
  //    `E-LAY`/`E-OOR`/`E-CHAIN`/`E-R398`/`E-ASSUME`/`E-B7`/`E-KSC`/`E-SCK`/`E-REVCLOSE`/`E-L2G`/`E-GRT`) AND
  //    excluding `RETRACTED:` replacements (`pkgRRT`).
  // 3) Includes original `ITEM` block + judge's `POINTS AT ISSUE` entries (`pkgREC`).
  const rereadEnabled = (cp.flags as unknown as Record<string, unknown>).reread_enabled === true;
  const parsedSb = parseSendBackReply(pending.sb_reply, pending.sb_items);
  const DET_NO_REREAD_RULES = new Set([
    'E-LAY',
    'E-OOR',
    'E-CHAIN',
    'E-R398',
    'E-ASSUME',
    'E-B7',
    'E-KSC',
    'E-SCK',
    'E-REVCLOSE',
    'E-L2G',
    'E-GRT',
    'E-DSS',
    'K-DSS',
  ]);
  const changedItems = rereadEnabled
    ? pending.sb_items.filter(it => {
        const ans = parsedSb[it.sid];
        if (!ans || ans.ans !== 'CHANGE' || !ans.to || !ans.to.trim()) return false;
        const ruleUp = String(it.rule || '').toUpperCase();
        if (DET_NO_REREAD_RULES.has(ruleUp)) return false;
        const rec = it as unknown as { enforcer_id?: string; enforcer_right?: string; lay?: unknown; und?: unknown };
        if (rec.lay) return false;
        if (/^(?:UNA|OOR|CHN|LAY)\d+/i.test(String(rec.enforcer_id || ''))) return false;
        const hasRightReason =
          /^\(right\s*:/i.test(String(it.why || '').trim()) ||
          /\(right\s*:/i.test(String(it.why || '')) ||
          Boolean(rec.enforcer_right);
        if (!hasRightReason) return false;
        // pkgRRT: exclude RETRACTED: lines (a retraction carries no grade to read again)
        if (/^RETRACTED\s*:/i.test(String(ans.to).replace(/[\\*_`]+/g, '').trim())) return false;
        return true;
      })
    : [];
  const extraGateItems: Array<Omit<GateItemSpec, 'gid'>> = [];
  const enfChain = resolveEnforcerFailoverChain(cp);
  const enf = enfChain[0] || cp.seats?.enforcer || null;
  // Wave M (`WALL-15067 P4` / `B2`): record exact `finish_reason` telemetry in `debate_enforcer_log`
  // whenever a judge answers fewer send-back items than sent (e.g. `qwen4max` `1/23` answered on Run 11)
  // or whenever `sb_finish_reason` indicates truncation (`length`/`max_tokens`).
  const answeredSbCount = pending.sb_items.filter(it => Boolean(parsedSb[it.sid])).length;
  const sbFin = pending.sb_finish_reason ? String(pending.sb_finish_reason) : null;
  const isTruncFin = isTruncatedFinishReason(sbFin);
  if (
    pending.sb_items.length > 0 &&
    (answeredSbCount < pending.sb_items.length || isTruncFin) &&
    sbFin
  ) {
    extraLogs.push({
      run_token: cp.run_token,
      seat: outcome.seat,
      seat_role: seatRole,
      judge_model: outcome.api_model,
      kind: 'send_back',
      rule: 'E-SB-FIN',
      item: 'SENDBACK',
      flagged_line: null,
      cure_status: 'RECORD-ONLY',
      cure_reason: `send-back reply answered ${answeredSbCount}/${pending.sb_items.length} items (finish_reason=${sbFin}${pending.sb_output_tokens != null ? `, output_tokens=${pending.sb_output_tokens}` : ''}, reply_chars=${String(pending.sb_reply || '').length})`,
      at: new Date().toISOString(),
    });
  }
  if (changedItems.length > 0 && enf && transports) {
    // Extract judge's POINTS AT ISSUE entries (`pkgREC`, ASK 515) for matching pairs/points
    const pointsAtIssueLines: string[] = [];
    {
      let inPai = false;
      for (const rawLn of String(outcome.raw_text || '').split('\n')) {
        const cl = rawLn.replace(/[*_`]+/g, '').trim();
        if (/^(?:#{1,6}\s*)?POINTS\s+AT\s+ISSUE\b/i.test(cl)) {
          inPai = true;
          continue;
        }
        if (inPai) {
          if (/^(?:#{1,6}\s*)?(?:COLLISION\s+POINTS|WHOLE\s+POSITIONS|ANSWER\s+CHECK|CONCEDED\s+LINKS|KEYSTONE|RESULT)\b/i.test(cl)) {
            break;
          }
          if (cl && /^(?:P\d+\b|[-\u2022]\s*P\d+\b|\bAT\s+ISSUE\s*:)/i.test(cl)) {
            pointsAtIssueLines.push(cl);
          }
        }
      }
    }

    const stagedRr = changedItems.map(it => {
      const rec = it as unknown as { enforcer_id?: string };
      const rawEnfId = String(rec.enforcer_id || '').trim().toUpperCase();
      const rrId = /^[A-Z]+\d+\.\d+$/.test(rawEnfId) ? rawEnfId : `${it.sid.toUpperCase()}.1`;
      return {
        it,
        rrId,
        to: String(parsedSb[it.sid]?.to || ''),
      };
    });

    const matchedPai: string[] = [];
    for (const x of stagedRr) {
      const pairM = `${x.it.line || ''} ${x.to}`.match(/\b(D\d+)\s+vs\.?\s+(C\d+)\b/i);
      const ptM = `${x.it.line || ''} ${x.to}`.match(/\bPOINT\s*:\s*(P\d+)\b/i);
      for (const pl of pointsAtIssueLines) {
        const hit =
          (ptM && new RegExp(`\\b${ptM[1]}\\b`, 'i').test(pl)) ||
          (pairM && new RegExp(`\\b${pairM[1]}\\b`, 'i').test(pl) && new RegExp(`\\b${pairM[2]}\\b`, 'i').test(pl));
        if (hit) {
          const entry = `- for ${x.rrId} (${pairM ? `${pairM[1].toUpperCase()} vs ${pairM[2].toUpperCase()}` : x.it.sid}): ${pl}`;
          if (!matchedPai.includes(entry)) matchedPai.push(entry);
        }
      }
    }
    const paiHeader =
      matchedPai.length > 0
        ? `THE JUDGES' OWN POINTS AT ISSUE ENTRIES FOR THE PAIRS IN THIS CALL (pkgREC, ASK 515):\n${matchedPai.join('\n')}\n\n`
        : '';

    const rrBlock =
      paiHeader +
      stagedRr
        .map(
          x =>
            `ITEM ${x.rrId.split('.')[0]} (${x.it.rule}; seat ${outcome.seat}):\n` +
            `REPLY LINE DUE: ${x.rrId}\n` +
            `ORIGINAL FLAGGED LINE: ${String(x.it.line || '')}\n` +
            `THE FIRST READING: ${String(x.it.why || '')}\n` +
            `THE REPLACED LINE: ${x.to}`,
        )
        .join('\n\n');
    const btdCfgRr = resolveBadTestimonyDashboardConfig(cp.request?.bad_testimony_dashboard);
    const rrP2Flags: Phase2CommitmentFlags | undefined =
      btdCfgRr.enabled &&
      (btdCfgRr.statementHeldAgainstGradesEnabled || btdCfgRr.concedeByCountEnabled || btdCfgRr.acknowledgmentEnabled)
        ? {
            statementHeldAgainstGradesEnabled: btdCfgRr.statementHeldAgainstGradesEnabled,
            concedeByCountEnabled: btdCfgRr.concedeByCountEnabled,
            acknowledgmentEnabled: btdCfgRr.acknowledgmentEnabled,
          }
        : undefined;
    const rrMsgs = buildRereadMessages(cp.rounds, rrBlock, rrP2Flags);
    const rrT0 = Date.now();
    let rrCalled: Awaited<ReturnType<typeof callEnforcerWithFailover>>;
    try {
      rrCalled = await callEnforcerWithFailover(
        cp,
        transports,
        `${stagePrefix}_REREAD`,
        'judge_enforcer',
        rrMsgs,
      );
    } catch (err) {
      collectPartialCosts(err, costs);
      throw attachPartialCosts(err, costs);
    }
    const rrRes = rrCalled.res;
    logSlotProgress(`${stagePrefix}_REREAD`, rrCalled.seat.seat, 'reread', Date.now() - rrT0, true, `for=${outcome.seat}`);
    for (const c of rrCalled.costs) costs.push(c);

    // Parse per-item E-REREAD replies via parseRereadReplyMap + fallback parseEs2Replies.
    // Wave AA (`OP-ENF-ACK`): if any REPLY LINE DUE is omitted, answered NO ANSWER, or lacks a grounded
    // statement (>= 12 chars & >= 3 words), run 1 bounded targeted retry for ONLY those unacknowledged IDs
    // and log any still-unacknowledged ID with `cure_status: 'UNACKNOWLEDGED'`.
    const isGroundedRrWhy = (why: string | null | undefined): boolean => {
      const w = String(why || '').trim();
      return w.length >= 6 && !/^(?:ok|yes|no|none|n\/a|skip|skipped|blank|no\s+answer|-+)$/i.test(w);
    };
    const parseRrCombined = (txt: string, items: typeof stagedRr) => {
      const rMap = parseRereadReplyMap(txt);
      const eMap = parseEs2Replies(
        [
          {
            ids: items.map(
              x =>
                ({
                  id: x.rrId,
                  seat: outcome.seat,
                  rule: x.it.rule,
                }) as EnforcerItemMeta,
            ),
          },
        ],
        [{ choices: [{ message: { content: txt } }] }],
      );
      const out = new Map<string, RereadParsedVerdict>();
      for (const x of items) {
        const fromRr = rMap[x.rrId] || null;
        const fromEs2 = eMap.v2[x.rrId] || null;
        const v: RereadParsedVerdict | null =
          fromRr ||
          (fromEs2
            ? {
                v: fromEs2.v,
                right: fromEs2.right,
                why: fromEs2.why,
                line: `ENFORCER: ${x.rrId} -- ${fromEs2.v}${fromEs2.right ? ` -- RIGHT: ${fromEs2.right}` : ''} -- ${fromEs2.why}`,
              }
            : null);
        if (v) out.set(x.rrId, v);
      }
      return out;
    };
    const rrVerdicts = parseRrCombined(rrRes.text, stagedRr);
    const unackRr = stagedRr.filter(x => {
      const v = rrVerdicts.get(x.rrId);
      return !v || v.v === 'NO ANSWER' || !isGroundedRrWhy(v.why);
    });
    let rrFullReply = rrRes.text;
    if (unackRr.length > 0) {
      const retryRrBlock =
        paiHeader +
        `MANDATORY ACKNOWLEDGMENT RETRY (OP-ENF-ACK): You omitted, wrote NO ANSWER, or gave an ungrounded statement for the following REPLY LINE DUE id(s). Explicitly accept (AGREE) or reject (DISAGREE) EVERY listed id with a grounded statement.\n\n` +
        unackRr
          .map(
            x =>
              `ITEM ${x.rrId.split('.')[0]} (${x.it.rule}; seat ${outcome.seat}):\n` +
              `REPLY LINE DUE: ${x.rrId}\n` +
              `ORIGINAL FLAGGED LINE: ${String(x.it.line || '')}\n` +
              `THE FIRST READING: ${String(x.it.why || '')}\n` +
              `THE REPLACED LINE: ${x.to}`,
          )
          .join('\n\n');
      try {
        const rrRetryCall = await callEnforcerWithFailover(
          cp,
          transports,
          `${stagePrefix}_REREAD_RETRY`,
          'judge_enforcer',
          buildRereadMessages(cp.rounds, retryRrBlock, rrP2Flags),
        );
        for (const c of rrRetryCall.costs) costs.push(c);
        rrFullReply = `${rrRes.text}\n\n[REREAD RETRY]\n${rrRetryCall.res.text}`;
        const retryMap = parseRrCombined(rrRetryCall.res.text, unackRr);
        for (const [k, v] of retryMap.entries()) {
          if (v.v !== 'NO ANSWER' && isGroundedRrWhy(v.why)) {
            rrVerdicts.set(k, v);
          }
        }
      } catch (rrRetryErr) {
        logSlotProgress(`${stagePrefix}_REREAD`, rrCalled.seat.seat, 'reread_retry_fail', 0, false, String(rrRetryErr).slice(0, 120));
      }
    }
    const nowIso = new Date().toISOString();
    const rrRoundsText = Object.values(cp.rounds || {}).filter(Boolean).join('\n\n');
    const rrKjvMap = await populateMissingEnforcerKjvMap(
      buildAuditOptsForCheckpoint(cp).kjvMap instanceof Map
        ? (buildAuditOptsForCheckpoint(cp).kjvMap as Map<string, string>)
        : new Map<string, string>(),
      rrFullReply,
      transports,
    );

    stagedRr.forEach((x, idx) => {
      const v: RereadParsedVerdict | null = rrVerdicts.get(x.rrId) || null;
      const isUnack = !v || v.v === 'NO ANSWER' || !isGroundedRrWhy(v.why);
      const st = v ? v.v : 'NO VERDICT';
      const validity = checkRereadValidity(
        {
          reason: x.it.why,
          rule: x.it.rule,
          to: x.to,
          from: x.it.line,
          item: (x.it as { item?: string }).item || x.it.sid,
        },
        v,
        st,
      );
      const isDecidingRule = x.it.rule === 'E-RES' || x.it.rule === 'E-KEY';
      const isRestated = isFirstReadingRestated({
        reason: x.it.why,
        to: x.to,
        rule: x.it.rule,
      });
      // Wave AC v3 (`WALL-15510/15511/15514`): BOTH `DISAGREE` and `AGREE` in E-REREAD must
      // pass substantive four-layer proof validated against the quoted record and hydrated kjvMap.
      const rrFourLayer =
        !isUnack && (st === 'DISAGREE' || st === 'AGREE') && v
          ? checkEnforcerFourLayerSubstance(v.why, 'E-REREAD', rrRoundsText, rrKjvMap, {
              verdict: st,
              flaggedLine: x.to,
            })
          : null;
      const rrE4lHeld = Boolean(rrFourLayer && !rrFourLayer.ok);
      const isDluActionable = !isUnack && st === 'DISAGREE' && isDecidingRule && !isRestated && !validity && !rrE4lHeld;

      extraLogs.push({
        run_token: cp.run_token,
        seat: outcome.seat,
        seat_role: seatRole,
        judge_model: outcome.api_model,
        kind: 'send_back',
        rule: 'E-REREAD',
        item: `${x.it.sid} ${String(x.it.rule || 'E-ANS')}`,
        flagged_line: x.to,
        response_line: v ? v.line : null,
        full_reply: idx === 0 ? rrFullReply : null,
        cure_status: isUnack
          ? 'UNACKNOWLEDGED'
          : rrE4lHeld
            ? 'HELD'
            : st === 'AGREE'
              ? 'CURED'
              : isDluActionable
                ? 'UNCURED'
                : 'RECORD-ONLY',
        cure_reason: isUnack
          ? `UNACKNOWLEDGED (OP-ENF-ACK): SECOND READING (${x.rrId}) omitted, answered NO ANSWER, or lacked grounded statement after 1 bounded retry`
          : (rrE4lHeld && rrFourLayer ? `${rrFourLayer.reason} -- ` : '') +
            `SECOND READING (${x.rrId}; ` +
            (isDluActionable
              ? 'DECIDING LINE pkgDLU routed to Gate'
              : validity
                ? `RECORD-ONLY NOT COUNTED (${validity})`
                : isDecidingRule && isRestated
                  ? 'RECORD-ONLY NOT COUNTED (C2: first reading restated)'
                  : 'RECORD-ONLY') +
            `): ENFORCER ${st}` +
            (v?.right ? ` (RIGHT: ${v.right})` : '') +
            (v?.why ? ` -- ${v.why}` : ''),
        at: nowIso,
      });

      if (isDluActionable) {
        extraGateItems.push({
          kind: 'REREAD DISAGREE',
          src: 'E-REREAD',
          key: `E-REREAD|${x.it.sid}|${String(x.it.rule || '')}`,
          lines: [x.to],
          live: true,
          soft: true,
          eviction_tier: 'SOFT',
          four_layer_ok: true,
          why:
            `Second reading (E-REREAD ${x.rrId}, pkgDLU) disagreed with your replaced deciding line` +
            (v?.right ? ` (RIGHT: ${v.right})` : '') +
            (v?.why ? `: ${v.why}` : '. Revise the deciding line to match your graded collisions.'),
        });
      }
    });

    // Wave AJ (`W-AJ-6`/`W-AJ-8`, Wave AJ v4 `R1`): ALWAYS route live `E-REREAD` `DISAGREE`s
    // through `runErgoOversightGate` (even when `transports` is null/absent so it executes its own
    // fail-closed `OVERSIGHT_FAIL_CLOSED_SKIPPED` hold) BEFORE they reach the Gate prompt!
    if (extraGateItems.length > 0) {
      const rrOvRes = await runErgoOversightGate(
        cp,
        extraGateItems.map(g => ({
          id: g.key,
          seat: outcome.seat,
          rule: g.src,
          flagged_line: g.lines?.[0] || '',
          right: '',
          why: g.why,
        })),
        transports,
        seatRole,
        `${stagePrefix}_REREAD`,
        { primarySeatUsed: enf?.seat || null, kjvMap: rrKjvMap },
      );
      for (const c of rrOvRes.costs) costs.push(c);
      for (const l of rrOvRes.logs) extraLogs.push(l);
      if (rrOvRes.vetoedById.size > 0) {
        for (let ei = extraGateItems.length - 1; ei >= 0; ei--) {
          const gKey = extraGateItems[ei].key;
          if (rrOvRes.vetoedById.has(gKey)) {
            const vReason = rrOvRes.vetoedById.get(gKey) || 'vetoed by Ergo oversight';
            extraGateItems.splice(ei, 1);
            // Wave AJ v2 (`DEF-WAJ-3`): downgrade vetoed `E-REREAD` log row from `UNCURED` to `RECORD-ONLY`
            // so `dedupeEnforcerLogRows` / `openEnf` NEVER persists a false `UNCURED` defect after Gate is skipped.
            const keyParts = gKey.split('|');
            const expectedItem = `${keyParts[1] || ''} ${keyParts[2] || 'E-ANS'}`;
            for (const lr of extraLogs) {
              if (
                lr.rule === 'E-REREAD' &&
                lr.item === expectedItem &&
                lr.cure_status === 'UNCURED'
              ) {
                lr.cure_status = 'RECORD-ONLY';
                lr.cure_reason = `ENFORCER VETOED (E-ERGO-OVERSIGHT): ${vReason} -- ${String(lr.cure_reason || '')}`;
              }
            }
          }
        }
      }
    }
  }

  // First pass: apply Send-Back (hydrating kjvMap on Send-Back reply for adverse CHANGE TO check)
  // and discover any live Gate candidate items (b7Diff + E-SCK + K-G7 + K-CNT + E-RECHK + E-REREAD pkgDLU).
  const baseAuditKjv = buildAuditOptsForCheckpoint(cp).kjvMap;
  let effectiveSbReply = pending.sb_reply;
  let sbKjvMap = await populateMissingEnforcerKjvMap(
    baseAuditKjv instanceof Map ? baseAuditKjv : new Map<string, string>(),
    effectiveSbReply,
    transports,
  );
  let preGate = runRereadAndGate(
    outcome,
    pending.sb_items,
    effectiveSbReply,
    null,
    bnsFacts,
    cp.run_token,
    seatRole,
    { rounds: cp.rounds, kjvMap: sbKjvMap, extraGateItems },
  );
  let thread = [...pending.sb_messages, { role: 'assistant', content: effectiveSbReply }];

  // Wave AM (`1C`): compute early whether the judge is already disqualified prior to Gate
  // (no reconcilable `K-C` item) so we skip wasted `SENDBACK_FORMAT_RETRY`, Gate Enforcer
  // grounding, and Gate LLM calls on already-evicted seats.
  const hasReconcilableKc =
    outcome.removed === true &&
    (outcome.drv_items || []).some(
      it => it && it.status !== 'CURED' && String(it.rule || '').toUpperCase() === 'K-C',
    );
  const alreadyDisqualifiedBeforeGate = outcome.removed === true && !hasReconcilableKc;

  // Wave AG (`#3237` / `#3239` Item 5) + Wave AL (`W-AL-4` / `B7`) + Wave AM (`1B`): Single bounded
  // `SENDBACK_FORMAT_RETRY` for answered Send-Back items (including `KEEP` replies failing ONLY
  // on mechanical format caps `>6` `[L3]` verses or `>130c` `[L4]`) AND `WRITTEN, NOT READ` /
  // omitted Send-Back items BEFORE Gate can flip a grade or evict.
  if (
    transports &&
    !alreadyDisqualifiedBeforeGate &&
    Date.now() - stageStartMs < FORMAT_RETRY_MAX_ELAPSED_MS
  ) {
    const answeredMap = parseSendBackReply(effectiveSbReply, pending.sb_items);
    const zeroParsedSb = pending.sb_items.length > 0 && Object.keys(answeredMap).length === 0;
    const failedSbMech: Array<{ id: string; reason: string; keepCapOnly?: boolean }> = [];
    const softNoAnswerCandidates: Array<{ id: string; reason: string }> = [];
    const seenSbId = new Set<string>();
    const seenSoftSbId = new Set<string>();
    for (const lg of preGate.logs) {
      if (lg.kind !== 'send_back') continue;
      const sidM = String(lg.item || '').trim().toUpperCase().match(/^(S\d+)\b/);
      const sid = sidM ? sidM[1] : '';
      if (!sid) continue;
      const parsedAns = answeredMap[sid] || answeredMap[String(lg.item || '').trim()];
      const reasonStr = String(lg.cure_reason || '');
      // Wave AY (`BUG-R47-1`): capture unanswered Wave B SOFT `SEND-BACK NO ANSWER` items
      // (excluding `'exempt/record-only'` informational notices) so they piggyback whenever a
      // format retry fires OR when the judge emitted `0/N` parseable `SENDBACK:` lines (`zeroParsedSb`).
      if (
        lg.cure_status === 'RECORD-ONLY' &&
        !parsedAns &&
        /^SEND-BACK\s+NO\s+ANSWER\s*\(\s*Wave B SOFT\b/i.test(reasonStr) &&
        !/exempt\/record-only/i.test(reasonStr)
      ) {
        if (!seenSoftSbId.has(sid)) {
          seenSoftSbId.add(sid);
          softNoAnswerCandidates.push({ id: sid, reason: reasonStr });
        }
        continue;
      }
      if (lg.cure_status !== 'UNCURED' && lg.cure_status !== 'NOT APPLIED') {
        continue;
      }
      if (seenSbId.has(sid)) continue;
      // Wave AM (`1B`): include `WRITTEN, NOT READ` and omitted/silent Send-Back items in the
      // single bounded `E-SENDBACK-RETRY` alongside mechanical validator rejections (never pkgBNS).
      const isUnparsedOrSilent =
        !parsedAns && /^SEND-BACK\s+(?:WRITTEN,\s*NOT\s+READ|SILENT)\b/i.test(reasonStr);
      if (!parsedAns && !isUnparsedOrSilent) continue;
      if (parsedAns && !isMechanicalValidatorRejection(reasonStr, lg.rule)) continue;
      seenSbId.add(sid);
      const keepCapOnly = Boolean(
        parsedAns && parsedAns.ans === 'KEEP' && isMechanicalCapOnlyRejection(reasonStr),
      );
      failedSbMech.push({ id: sid, reason: reasonStr, keepCapOnly });
    }
    if (failedSbMech.length > 0 || zeroParsedSb) {
      for (const softCand of softNoAnswerCandidates) {
        if (!seenSbId.has(softCand.id)) {
          seenSbId.add(softCand.id);
          failedSbMech.push({ id: softCand.id, reason: softCand.reason });
        }
      }
    }
    if (failedSbMech.length > 0) {
      const retryPrompt = buildMechanicalFormatRetryPrompt('SENDBACK', failedSbMech);
      const retryMessages = [...thread, { role: 'user', content: retryPrompt }];
      const rT0 = Date.now();
      try {
        const retryRes = await transports.llm.call({
          stage: `${stagePrefix}_SENDBACK_FORMAT_RETRY`,
          seat: outcome.seat,
          fam: outcome.fam,
          model: outcome.api_model,
          max_tokens: maxTok,
          timeout_ms: PANEL_CALL_TIMEOUT_MS,
          cache_key: cacheKey,
          conv_id: cacheKey,
          messages: retryMessages,
        });
        logSlotProgress(
          `${stagePrefix}_SENDBACK_FORMAT_RETRY`,
          outcome.seat,
          'sb_format_retry',
          Date.now() - rT0,
          true,
          `items=${failedSbMech.map(x => x.id).join(',')}`,
        );
        costs.push(toCallCostEntry(`${stagePrefix}_SENDBACK_FORMAT_RETRY`, outcome.seat, outcome.api_model, retryRes));
        thread = [...retryMessages, { role: 'assistant', content: retryRes.text }];
        const gradeLockedIds = new Set(
          failedSbMech
            .filter(x => x.keepCapOnly || isMechanicalCapOnlyRejection(x.reason))
            .map(x => x.id),
        );
        const lockedOverlay = overlayGradeLockedFormatRetry(
          effectiveSbReply,
          retryRes.text,
          'SENDBACK',
          new Set(failedSbMech.map(x => x.id)),
          gradeLockedIds,
        );
        effectiveSbReply = lockedOverlay.merged;
        sbKjvMap = await populateMissingEnforcerKjvMap(sbKjvMap, retryRes.text, transports);
        preGate = runRereadAndGate(
          outcome,
          pending.sb_items,
          effectiveSbReply,
          null,
          bnsFacts,
          cp.run_token,
          seatRole,
          { rounds: cp.rounds, kjvMap: sbKjvMap, extraGateItems },
        );
        const retryIds = failedSbMech.map(x => x.id);
        const remainingIds = retryIds.filter(id =>
          preGate.logs.some(
            lg =>
              lg.kind === 'send_back' &&
              lg.cure_status === 'UNCURED' &&
              String(lg.item || '').trim().toUpperCase() === id,
          ),
        );
        const flipNote = lockedOverlay.rejectedGradeFlips.length
          ? `; grade_flip_rejected=${lockedOverlay.rejectedGradeFlips.map(f => `${f.id}(${f.orig}->${f.got})`).join(',')}`
          : '';
        extraLogs.push({
          run_token: cp.run_token,
          seat: outcome.seat,
          seat_role: seatRole,
          judge_model: outcome.api_model,
          kind: 'send_back',
          rule: 'E-SENDBACK-RETRY',
          item: retryIds.join(','),
          prompt_sent: retryPrompt,
          full_reply: retryRes.text || null,
          cure_status: 'RECORD-ONLY',
          cure_reason: `${stagePrefix}_SENDBACK_FORMAT_RETRY retried ${retryIds.length} item(s) (${retryIds.join(',')}); recovered=${retryIds.length - remainingIds.length}, still_uncured=${remainingIds.length}${flipNote}`,
          at: new Date().toISOString(),
        });
      } catch (sbRetryErr) {
        logSlotProgress(
          `${stagePrefix}_SENDBACK_FORMAT_RETRY`,
          outcome.seat,
          'sb_format_retry_fail',
          Date.now() - rT0,
          false,
          String(sbRetryErr).slice(0, 120),
        );
        extraLogs.push({
          run_token: cp.run_token,
          seat: outcome.seat,
          seat_role: seatRole,
          judge_model: outcome.api_model,
          kind: 'send_back',
          rule: 'E-SENDBACK-RETRY',
          item: failedSbMech.map(x => x.id).join(','),
          prompt_sent: retryPrompt,
          full_reply: null,
          reply_error: String(sbRetryErr).slice(0, 300),
          cure_status: 'RECORD-ONLY',
          cure_reason: `${stagePrefix}_SENDBACK_FORMAT_RETRY failed: ${String(sbRetryErr).slice(0, 200)}`,
          at: new Date().toISOString(),
        });
      }
    }
  }

  // Wave D (`WALL-14742 B5`): persist send-back prompt_sent + full_reply on the first send_back
  // row (and E-GATE prompt_sent + full_reply on the first E-GATE row) for post-run auditability.
  const sbPromptSent =
    [...pending.sb_messages].reverse().find(m => m.role === 'user')?.content || null;
  const attachSendBackAndGatePayloads = (
    rows: EnforcerLogEntry[],
    gatePromptSent?: string | null,
    gateFullReply?: string | null,
  ): EnforcerLogEntry[] => {
    const out = rows.map(r => ({ ...r }));
    if (sbPromptSent || effectiveSbReply) {
      // Wave X (`BUG-TS20-8`) + Wave AG (`DEF-WAG-6`): ALWAYS persist a canonical `E-SENDBACK item=REPLY`
      // row with the final merged `effectiveSbReply` (including any `SENDBACK_FORMAT_RETRY` overlay).
      const existingReplyRow = out.find(
        r => r.kind === 'send_back' && r.rule === 'E-SENDBACK' && r.item === 'REPLY',
      );
      if (existingReplyRow) {
        if (!existingReplyRow.prompt_sent) existingReplyRow.prompt_sent = sbPromptSent;
        if (!existingReplyRow.full_reply) existingReplyRow.full_reply = effectiveSbReply || null;
      } else {
        out.unshift({
          run_token: cp.run_token,
          seat: outcome.seat,
          seat_role: seatRole,
          judge_model: outcome.api_model,
          kind: 'send_back',
          rule: 'E-SENDBACK',
          item: 'REPLY',
          prompt_sent: sbPromptSent,
          full_reply: effectiveSbReply || null,
          cure_status: 'CURED',
          cure_reason: 'SEND-BACK PROMPT AND REPLY RECORDED (B5)',
          at: new Date().toISOString(),
        });
      }
    }
    if (gatePromptSent || gateFullReply) {
      const gateRow = out.find(r => r.rule === 'E-GATE');
      if (gateRow) {
        if (!gateRow.prompt_sent) gateRow.prompt_sent = gatePromptSent || null;
        if (!gateRow.full_reply) gateRow.full_reply = gateFullReply || null;
      }
    }
    return out;
  };

  // Wave AC v3 (`WALL-15514` Item 2, `#3080` Insertion 2): ground ALL ungrounded Gate candidates
  // (including `E-SCK`, `K-G7`, `K-CNT`, `E-GATE B7`, `E-RECHK`, `E-LAY`, `NOT APPLIED`) through
  // `groundSendBackCandidatesWithEnforcer`, and send/evaluate ONLY `four_layer_ok === true` items!
  const groundedGateItems: GateItemSpec[] = [];
  const vetoedRechkKeys: string[] = [];
  if (!alreadyDisqualifiedBeforeGate && preGate.gate_items.length > 0) {
    const ungroundedGateCands: SendBackGroundCandidate[] = [];
    for (const g of preGate.gate_items) {
      if (g.four_layer_ok === true) continue;
      ungroundedGateCands.push({
        id: g.gid,
        seat: outcome.seat,
        rule: g.src || 'E-GATE',
        flagged_line: (g.lines && g.lines[0]) ? g.lines[0] : (g.why || g.kind),
        paired_lines: g.lines && g.lines.length > 1 ? g.lines.slice(1) : undefined,
        detector_note: `${g.kind}: ${g.why || g.kind}`,
      });
    }
    let gateGroundMap = new Map<string, { four_layer_ok: boolean; right: string; why: string }>();
    if (ungroundedGateCands.length > 0) {
      const gRes = await groundSendBackCandidatesWithEnforcer(
        cp,
        ungroundedGateCands,
        transports,
        seatRole,
        `${stagePrefix}_GATE_GROUND`,
      );
      gateGroundMap = gRes.groundedById;
      for (const l of gRes.logs) extraLogs.push(l);
      for (const c of gRes.costs) costs.push(c);
    }
    for (const g of preGate.gate_items) {
      if (g.four_layer_ok === true) {
        groundedGateItems.push({
          ...g,
          gid: `G${groundedGateItems.length + 1}`,
          four_layer_ok: true,
        });
        continue;
      }
      const gr = gateGroundMap.get(g.gid);
      const gateFlagLine = (g.lines && g.lines[0]) ? g.lines[0] : (g.why || g.kind);
      if (
        gr &&
        gr.four_layer_ok === true &&
        !isBlockedElayRegradeRight(String(g.src || 'E-GATE'), gateFlagLine, gr.right, `${g.kind}: ${g.why || g.kind}`)
      ) {
        // Wave AV (`BUG-R42-2`): preserve original Gate detector reason alongside Enforcer grounding
        // so the judge always sees exact missing requirements (e.g., collision label) at Gate.
        const origGateWhy = String(g.why || '').trim();
        const enforcerGateWhy = gr.right ? `(right: ${gr.right}) ${gr.why}` : gr.why;
        const combinedGateWhy =
          origGateWhy && !enforcerGateWhy.includes(origGateWhy)
            ? `${origGateWhy} | ENFORCER GROUNDING: ${enforcerGateWhy}`
            : enforcerGateWhy;
        groundedGateItems.push({
          ...g,
          gid: `G${groundedGateItems.length + 1}`,
          why: combinedGateWhy,
          four_layer_ok: true,
        });
      } else if (g.kind === 'NOT APPLIED') {
        // Wave AS (`BUG-R39-3` / `WALL-15805` item 5): when a `NOT APPLIED` Gate candidate (such as
        // `E-APPLY S9` for `E-OOR`) is dropped/vetoed at Gate grounding/oversight, downgrade its
        // matching `preGate.logs` `send_back UNCURED` row to `RECORD-ONLY` so a seated judge with
        // `gateUncured = 0` never retains a dangling `send_back | E-OOR | UNCURED` defect row.
        const sidM = `${String(g.src || '')} ${String(g.key || '')}`.match(/\b(S\d+)\b/i);
        const sidKey = sidM ? sidM[1].toUpperCase() : '';
        if (sidKey) {
          for (const lr of preGate.logs) {
            if (
              lr.kind === 'send_back' &&
              String(lr.item || '').trim().toUpperCase() === sidKey &&
              (lr.cure_status === 'UNCURED' || lr.cure_status === 'NOT APPLIED')
            ) {
              lr.cure_status = 'RECORD-ONLY';
              lr.cure_reason = `GATE CANDIDATE HELD/VETOED (E-ERGO-OVERSIGHT): ${String(lr.cure_reason || '')}`;
            }
          }
        }
      } else if (g.src === 'E-RECHK') {
        // Wave AZ (`BUG-R48-3` / `DEF-WAZ-1`): record vetoed/dropped `E-RECHK` Gate candidates so
        // `preGate.logs`, fresh `postGate.logs`, and fresh `finalNoGate.logs` all downgrade their
        // `K-RECHK` `(routed to Gate)` rows and `postGateTotalRechk` never re-queues them.
        const vKey = String(g.key || '').trim();
        if (vKey && !vetoedRechkKeys.includes(vKey)) vetoedRechkKeys.push(vKey);
      }
      // Fail-closed: ungrounded Gate items are NOT sent and NOT evaluated as `no answer`.
    }
    if (vetoedRechkKeys.length > 0) {
      applyVetoedRechkLogDowngrade(preGate.logs, vetoedRechkKeys);
    }
  }

  if (groundedGateItems.length > 0 && transports) {
    const gatePrompt = buildGateUserPrompt(
      groundedGateItems.map(g => ({
        gid: g.gid,
        kind: g.kind,
        src: g.src,
        why: g.why || g.kind,
        lines: g.lines,
        four_layer_ok: g.four_layer_ok === true,
      })),
      true,
      false,
      pending.tail,
    );
    if (gatePrompt.trim()) {
      const gateMessages = [...thread, { role: 'user', content: gatePrompt }];
      const gT0 = Date.now();
      let gateRes: LlmCallResponse;
      try {
        gateRes = await transports.llm.call({
          stage: `${stagePrefix}_GATE`,
          seat: outcome.seat,
          fam: outcome.fam,
          model: outcome.api_model,
          max_tokens: maxTok,
          timeout_ms: PANEL_CALL_TIMEOUT_MS,
          cache_key: cacheKey,
          conv_id: cacheKey,
          messages: gateMessages,
        });
      } catch (err) {
        throw attachPartialCosts(err, costs);
      }
      logSlotProgress(
        `${stagePrefix}_GATE`,
        outcome.seat,
        'gate',
        Date.now() - gT0,
        true,
        `items=${groundedGateItems.length} finish=${gateRes.finish_reason || 'unknown'}`,
      );
      costs.push(toCallCostEntry(`${stagePrefix}_GATE`, outcome.seat, outcome.api_model, gateRes));
      let effectiveGateReply = gateRes.text;
      thread = [...gateMessages, { role: 'assistant', content: effectiveGateReply }];
      let gateKjvMap = await populateMissingEnforcerKjvMap(sbKjvMap, effectiveGateReply, transports);
      let postGate = runRereadAndGate(
        outcome,
        pending.sb_items,
        effectiveSbReply,
        effectiveGateReply,
        bnsFacts,
        cp.run_token,
        seatRole,
        {
          rounds: cp.rounds,
          kjvMap: gateKjvMap,
          extraGateItems,
          groundedGateItems,
          vetoedPrimaryGateKeys: vetoedRechkKeys,
        },
      );

      // Wave AG (`#3237` / `#3239` Item 5): Single bounded `GATE_FORMAT_RETRY` for answered Gate
      // items failing deterministic mechanical checks (`E-4L`, `pkgEB7`, `E-OOR`, `LAYERS`, `FORCED`).
      if (postGate.gate_uncured_count > 0 && Date.now() - stageStartMs < FORMAT_RETRY_MAX_ELAPSED_MS) {
        const failedGateMech: Array<{ id: string; reason: string }> = [];
        const seenGid = new Set<string>();
        for (const lg of postGate.logs) {
          if ((lg.rule !== 'E-GATE' && lg.rule !== 'E-SCK') || lg.cure_status !== 'UNCURED') continue;
          const gid = String(lg.item || '').trim().toUpperCase();
          if (!/^G\d+$/.test(gid) || seenGid.has(gid)) continue;
          if (!isMechanicalValidatorRejection(String(lg.cure_reason || ''), lg.rule)) continue;
          seenGid.add(gid);
          failedGateMech.push({ id: gid, reason: String(lg.cure_reason || '') });
        }
        if (failedGateMech.length > 0) {
          const retryPrompt = buildMechanicalFormatRetryPrompt('GATE', failedGateMech);
          const retryMessages = [...thread, { role: 'user', content: retryPrompt }];
          const rT0 = Date.now();
          try {
            const retryRes = await transports.llm.call({
              stage: `${stagePrefix}_GATE_FORMAT_RETRY`,
              seat: outcome.seat,
              fam: outcome.fam,
              model: outcome.api_model,
              max_tokens: maxTok,
              timeout_ms: PANEL_CALL_TIMEOUT_MS,
              cache_key: cacheKey,
              conv_id: cacheKey,
              messages: retryMessages,
            });
            logSlotProgress(
              `${stagePrefix}_GATE_FORMAT_RETRY`,
              outcome.seat,
              'gate_format_retry',
              Date.now() - rT0,
              true,
              `items=${failedGateMech.map(x => x.id).join(',')}`,
            );
            costs.push(toCallCostEntry(`${stagePrefix}_GATE_FORMAT_RETRY`, outcome.seat, outcome.api_model, retryRes));
            thread = [...retryMessages, { role: 'assistant', content: retryRes.text }];
            effectiveGateReply = overlayItemReplyLines(
              effectiveGateReply,
              retryRes.text,
              'GATE',
              new Set(failedGateMech.map(x => x.id)),
            );
            gateKjvMap = await populateMissingEnforcerKjvMap(gateKjvMap, retryRes.text, transports);
            postGate = runRereadAndGate(
              outcome,
              pending.sb_items,
              effectiveSbReply,
              effectiveGateReply,
              bnsFacts,
              cp.run_token,
              seatRole,
              {
                rounds: cp.rounds,
                kjvMap: gateKjvMap,
                extraGateItems,
                groundedGateItems,
                vetoedPrimaryGateKeys: vetoedRechkKeys,
              },
            );
            const gRetryIds = failedGateMech.map(x => x.id);
            const gRemainingIds = gRetryIds.filter(id =>
              postGate.logs.some(
                lg =>
                  (lg.rule === 'E-GATE' || lg.rule === 'E-SCK') &&
                  lg.cure_status === 'UNCURED' &&
                  String(lg.item || '').trim().toUpperCase() === id,
              ),
            );
            extraLogs.push({
              run_token: cp.run_token,
              seat: outcome.seat,
              seat_role: seatRole,
              judge_model: outcome.api_model,
              kind: 'send_back',
              rule: 'E-GATE-RETRY',
              item: gRetryIds.join(','),
              prompt_sent: retryPrompt,
              full_reply: retryRes.text || null,
              cure_status: 'RECORD-ONLY',
              cure_reason: `${stagePrefix}_GATE_FORMAT_RETRY retried ${gRetryIds.length} item(s) (${gRetryIds.join(',')}); recovered=${gRetryIds.length - gRemainingIds.length}, still_uncured=${gRemainingIds.length}`,
              at: new Date().toISOString(),
            });
          } catch (gRetryErr) {
            logSlotProgress(
              `${stagePrefix}_GATE_FORMAT_RETRY`,
              outcome.seat,
              'gate_format_retry_fail',
              Date.now() - rT0,
              false,
              String(gRetryErr).slice(0, 120),
            );
            extraLogs.push({
              run_token: cp.run_token,
              seat: outcome.seat,
              seat_role: seatRole,
              judge_model: outcome.api_model,
              kind: 'send_back',
              rule: 'E-GATE-RETRY',
              item: failedGateMech.map(x => x.id).join(','),
              prompt_sent: retryPrompt,
              full_reply: null,
              reply_error: String(gRetryErr).slice(0, 300),
              cure_status: 'RECORD-ONLY',
              cure_reason: `${stagePrefix}_GATE_FORMAT_RETRY failed: ${String(gRetryErr).slice(0, 200)}`,
              at: new Date().toISOString(),
            });
          }
        }
      }

      // Blocking #4 (NEW-TS1-5 / NEW-TS1-6): downgrade intermediate E-REREAD pkgDLU rows routed to Gate
      // to 'RECORD-ONLY' once E-GATE cures that seat, keeping 'UNCURED' if Gate fails to cure.
      const seatCuredAtGate =
        postGate.gate_cured_count > 0 && postGate.gate_uncured_count === 0;
      const finalizedExtraLogs = seatCuredAtGate
        ? extraLogs.map(row =>
            row.rule === 'E-REREAD' && row.cure_status === 'UNCURED'
              ? {
                  ...row,
                  cure_status: 'RECORD-ONLY',
                  cure_reason: `${row.cure_reason} (superseded: cured at E-GATE)`,
                }
              : row,
          )
        : extraLogs;
      if (vetoedRechkKeys.length > 0) {
        applyVetoedRechkLogDowngrade(postGate.logs, vetoedRechkKeys);
      }
      const confirmedClose = collectConfirmedCloseForErt(cp);
      return {
        outcome: applyErt386AndCpdSync(
          { ...postGate.outcome, conversation_messages: thread },
          { conceded_links: outcome.conceded_links, challenger_conceded_links: outcome.challenger_conceded_links },
          confirmedClose,
        ),
        logs: attachSendBackAndGatePayloads(
          [...finalizedExtraLogs, ...postGate.logs],
          gatePrompt,
          effectiveGateReply,
        ),
        costs,
        lateGateItems: postGate.late_gate_items,
      };
    }
  }

  const finalNoGate =
    !alreadyDisqualifiedBeforeGate && preGate.gate_items.length > 0 && groundedGateItems.length === 0
      ? runRereadAndGate(
          outcome,
          pending.sb_items,
          effectiveSbReply,
          null,
          bnsFacts,
          cp.run_token,
          seatRole,
          {
            rounds: cp.rounds,
            kjvMap: sbKjvMap,
            extraGateItems,
            groundedGateItems: [],
            vetoedPrimaryGateKeys: vetoedRechkKeys,
          },
        )
      : preGate;
  if (vetoedRechkKeys.length > 0) {
    applyVetoedRechkLogDowngrade(finalNoGate.logs, vetoedRechkKeys);
  }

  return {
    outcome: applyErt386AndCpdSync(
      { ...finalNoGate.outcome, conversation_messages: thread },
      { conceded_links: outcome.conceded_links, challenger_conceded_links: outcome.challenger_conceded_links },
      collectConfirmedCloseForErt(cp),
    ),
    logs: attachSendBackAndGatePayloads([...extraLogs, ...finalNoGate.logs]),
    costs,
    lateGateItems: finalNoGate.late_gate_items,
  };
}

async function runSeatLateGate(
  cp: DebateCheckpoint,
  outcome: JudgeSeatOutcome,
  lateItems: GateItemSpec[],
  tail: string,
  transports: OrchestratorTransports | undefined,
  seatRole: 'panel' | 'alternate',
  stagePrefix: string,
): Promise<{
  outcome: JudgeSeatOutcome;
  logs: EnforcerLogEntry[];
  costs: CallCostEntry[];
}> {
  if (!lateItems.length) {
    return { outcome, logs: [], costs: [] };
  }
  // Wave AM (`1C`): skip running/paying for Late Gate if the judge is already disqualified by
  // more uncured items than the deferred Late Gate parent items could ever clear.
  const deferredParentCount = (Array.isArray(outcome.gate_items) ? outcome.gate_items : []).filter(
    g => Boolean(g) && g.deferred_to_late_gate === true,
  ).length;
  if (outcome.removed === true && outcome.drv_uncured > deferredParentCount) {
    return { outcome, logs: [], costs: [] };
  }
  const stageStartMs = Date.now();
  const groundLogs: EnforcerLogEntry[] = [];
  const groundCosts: CallCostEntry[] = [];

  // Wave AC v3 (`WALL-15514` Item 2, `#3080` Insertion 2): ground ALL ungrounded Late-Gate items
  // (`E-GATE B7`, `E-SCK`/`SCK624`, etc.) via `groundSendBackCandidatesWithEnforcer` (fail-closed).
  const ungroundedLate: SendBackGroundCandidate[] = [];
  for (const g of lateItems) {
    if (g.four_layer_ok === true) continue;
    ungroundedLate.push({
      id: g.gid,
      seat: outcome.seat,
      rule: g.src || 'E-LATE-GATE',
      flagged_line: (g.lines && g.lines[0]) ? g.lines[0] : (g.why || g.kind),
      paired_lines: g.lines && g.lines.length > 1 ? g.lines.slice(1) : undefined,
      detector_note: `${g.kind}: ${g.why || g.kind}`,
    });
  }
  let lateGroundMap = new Map<string, { four_layer_ok: boolean; right: string; why: string }>();
  if (ungroundedLate.length > 0) {
    const gRes = await groundSendBackCandidatesWithEnforcer(
      cp,
      ungroundedLate,
      transports,
      seatRole,
      `${stagePrefix}_LATE_GATE_GROUND`,
    );
    lateGroundMap = gRes.groundedById;
    for (const l of gRes.logs) groundLogs.push(l);
    for (const c of gRes.costs) groundCosts.push(c);
  }

  const groundedLateItems: GateItemSpec[] = [];
  for (const g of lateItems) {
    if (g.four_layer_ok === true) {
      groundedLateItems.push({ ...g, gid: `G${groundedLateItems.length + 1}`, four_layer_ok: true });
      continue;
    }
    const gr = lateGroundMap.get(g.gid);
    if (gr && gr.four_layer_ok === true) {
      groundedLateItems.push({
        ...g,
        gid: `G${groundedLateItems.length + 1}`,
        why: gr.right ? `(right: ${gr.right}) ${gr.why}` : gr.why,
        four_layer_ok: true,
      });
    }
  }

  if (!groundedLateItems.length || !transports) {
    return { outcome, logs: groundLogs, costs: groundCosts };
  }

  const bnsFacts = toBnsFacts(cp);
  const cacheKey = buildCureCacheKey(cp.run_token, outcome.pool_seat || outcome.seat, null, 'judge');
  const maxTok = seatMaxTokens(findSeatConfig(cp, outcome.seat));
  const latePrompt = buildGateUserPrompt(
    groundedLateItems.map(g => ({
      gid: g.gid,
      kind: g.kind,
      src: g.src,
      why: g.why || g.kind,
      lines: g.lines,
      four_layer_ok: g.four_layer_ok === true,
    })),
    true,
    true,
    tail,
  );
  if (!latePrompt.trim()) {
    return { outcome, logs: groundLogs, costs: groundCosts };
  }
  const baseThread = outcome.conversation_messages || [];
  const lateMessages = [...baseThread, { role: 'user', content: latePrompt }];
  const lgT0 = Date.now();
  const lgRes = await transports.llm.call({
    stage: `${stagePrefix}_LATE_GATE`,
    seat: outcome.seat,
    fam: outcome.fam,
    model: outcome.api_model,
    max_tokens: maxTok,
    timeout_ms: PANEL_CALL_TIMEOUT_MS,
    cache_key: cacheKey,
    conv_id: cacheKey,
    messages: lateMessages,
  });
  logSlotProgress(`${stagePrefix}_LATE_GATE`, outcome.seat, 'late_gate', Date.now() - lgT0, true, `items=${groundedLateItems.length}`);
  const costs = [...groundCosts, toCallCostEntry(`${stagePrefix}_LATE_GATE`, outcome.seat, outcome.api_model, lgRes)];
  const baseKjv = buildAuditOptsForCheckpoint(cp).kjvMap;
  let effectiveLateReply = lgRes.text;
  let lateThread = [...lateMessages, { role: 'assistant', content: effectiveLateReply }];
  let kjvMap = await populateMissingEnforcerKjvMap(
    baseKjv instanceof Map ? baseKjv : new Map<string, string>(),
    effectiveLateReply,
    transports,
  );
  let evalRes = runLateGateEvaluate(
    outcome,
    groundedLateItems,
    effectiveLateReply,
    bnsFacts,
    cp.run_token,
    seatRole,
    cp.rounds,
    kjvMap,
  );
  if (evalRes.gate_uncured_count > 0 && Date.now() - stageStartMs < FORMAT_RETRY_MAX_ELAPSED_MS) {
    const failedLateMech: Array<{ id: string; reason: string }> = [];
    const seenLGid = new Set<string>();
    for (const lg of evalRes.logs) {
      if ((lg.rule !== 'E-LATE-GATE' && lg.rule !== 'E-GATE' && lg.rule !== 'E-SCK') || lg.cure_status !== 'UNCURED') continue;
      const gid = String(lg.item || '').trim().toUpperCase();
      if (!/^G\d+$/.test(gid) || seenLGid.has(gid)) continue;
      if (!isMechanicalValidatorRejection(String(lg.cure_reason || ''), lg.rule)) continue;
      seenLGid.add(gid);
      failedLateMech.push({ id: gid, reason: String(lg.cure_reason || '') });
    }
    if (failedLateMech.length > 0) {
      const retryPrompt = buildMechanicalFormatRetryPrompt('GATE', failedLateMech);
      const retryMessages = [...lateThread, { role: 'user', content: retryPrompt }];
      const rT0 = Date.now();
      try {
        const retryRes = await transports.llm.call({
          stage: `${stagePrefix}_LATE_GATE_FORMAT_RETRY`,
          seat: outcome.seat,
          fam: outcome.fam,
          model: outcome.api_model,
          max_tokens: maxTok,
          timeout_ms: PANEL_CALL_TIMEOUT_MS,
          cache_key: cacheKey,
          conv_id: cacheKey,
          messages: retryMessages,
        });
        logSlotProgress(
          `${stagePrefix}_LATE_GATE_FORMAT_RETRY`,
          outcome.seat,
          'late_gate_format_retry',
          Date.now() - rT0,
          true,
          `items=${failedLateMech.map(x => x.id).join(',')}`,
        );
        costs.push(toCallCostEntry(`${stagePrefix}_LATE_GATE_FORMAT_RETRY`, outcome.seat, outcome.api_model, retryRes));
        lateThread = [...retryMessages, { role: 'assistant', content: retryRes.text }];
        effectiveLateReply = overlayItemReplyLines(
          effectiveLateReply,
          retryRes.text,
          'GATE',
          new Set(failedLateMech.map(x => x.id)),
        );
        kjvMap = await populateMissingEnforcerKjvMap(kjvMap, retryRes.text, transports);
        evalRes = runLateGateEvaluate(
          outcome,
          groundedLateItems,
          effectiveLateReply,
          bnsFacts,
          cp.run_token,
          seatRole,
          cp.rounds,
          kjvMap,
        );
        const lgRetryIds = failedLateMech.map(x => x.id);
        const lgRemainingIds = lgRetryIds.filter(id =>
          evalRes.logs.some(
            lg =>
              (lg.rule === 'E-LATE-GATE' || lg.rule === 'E-GATE' || lg.rule === 'E-SCK') &&
              lg.cure_status === 'UNCURED' &&
              String(lg.item || '').trim().toUpperCase() === id,
          ),
        );
        groundLogs.push({
          run_token: cp.run_token,
          seat: outcome.seat,
          seat_role: seatRole,
          judge_model: outcome.api_model,
          kind: 'send_back',
          rule: 'E-LATE-GATE-RETRY',
          item: lgRetryIds.join(','),
          prompt_sent: retryPrompt,
          full_reply: retryRes.text || null,
          cure_status: 'RECORD-ONLY',
          cure_reason: `${stagePrefix}_LATE_GATE_FORMAT_RETRY retried ${lgRetryIds.length} item(s) (${lgRetryIds.join(',')}); recovered=${lgRetryIds.length - lgRemainingIds.length}, still_uncured=${lgRemainingIds.length}`,
          at: new Date().toISOString(),
        });
      } catch (lgRetryErr) {
        logSlotProgress(
          `${stagePrefix}_LATE_GATE_FORMAT_RETRY`,
          outcome.seat,
          'late_gate_format_retry_fail',
          Date.now() - rT0,
          false,
          String(lgRetryErr).slice(0, 120),
        );
        groundLogs.push({
          run_token: cp.run_token,
          seat: outcome.seat,
          seat_role: seatRole,
          judge_model: outcome.api_model,
          kind: 'send_back',
          rule: 'E-LATE-GATE-RETRY',
          item: failedLateMech.map(x => x.id).join(','),
          prompt_sent: retryPrompt,
          full_reply: null,
          reply_error: String(lgRetryErr).slice(0, 300),
          cure_status: 'RECORD-ONLY',
          cure_reason: `${stagePrefix}_LATE_GATE_FORMAT_RETRY failed: ${String(lgRetryErr).slice(0, 200)}`,
          at: new Date().toISOString(),
        });
      }
    }
  }
  return {
    outcome: {
      ...evalRes.outcome,
      conversation_messages: lateThread,
    },
    logs: [...groundLogs, ...evalRes.logs],
    costs,
  };
}

async function runSeatSendBackAndGate(
  cp: DebateCheckpoint,
  outcome: JudgeSeatOutcome,
  transports: OrchestratorTransports | undefined,
  seatRole: 'panel' | 'alternate',
  stagePrefix: string,
): Promise<{
  outcome: JudgeSeatOutcome;
  logs: EnforcerLogEntry[];
  costs: CallCostEntry[];
  itemsSent: number;
}> {
  const sb = await runSeatSendBackOnly(cp, outcome, transports, stagePrefix, seatRole);
  if (!sb.pending) {
    return { outcome, logs: sb.logs, costs: sb.costs, itemsSent: sb.itemsSent };
  }
  const rg = await runSeatRereadAndGateFromPending(
    cp,
    outcome,
    sb.pending,
    transports,
    seatRole,
    stagePrefix,
  );
  if (rg.lateGateItems.length > 0 && transports) {
    const lg = await runSeatLateGate(
      cp,
      rg.outcome,
      rg.lateGateItems,
      sb.pending.tail,
      transports,
      seatRole,
      stagePrefix,
    );
    return {
      outcome: lg.outcome,
      logs: [...sb.logs, ...rg.logs, ...lg.logs],
      costs: [...sb.costs, ...rg.costs, ...lg.costs],
      itemsSent: sb.itemsSent,
    };
  }
  return {
    outcome: rg.outcome,
    logs: [...sb.logs, ...rg.logs],
    costs: [...sb.costs, ...rg.costs],
    itemsSent: sb.itemsSent,
  };
}

/**
 * Stage 16a (`SENDBACK_REREAD_GATE` / `SENDBACK_ONLY`): enforces Rev 45 v2 Trim D-d2 (`E-ASSUME` toggle),
 * runs ONLY the per-seat Send-Back LLM calls concurrently via `Promise.all`.
 * When any judge received a send-back, persists `pending_sendback_results` and yields `REREAD_AND_GATE`
 * so a slow judge never stacks Send-Back + Reread + Gate sequentially inside one 800s invocation.
 * When no judge received a send-back, advances straight to `ALTERNATE_PASS_1` (if any removed) or post-alternates.
 */
export async function stageSendbackRereadGate(
  cp: DebateCheckpoint,
  transports?: OrchestratorTransports,
): Promise<DebateCheckpoint> {
  if (isWaveBjLedgerPanel(cp.panel_judgments, cp)) {
    return await runWaveBjReconsiderationAndOversight(cp, transports);
  }
  const stageT0 = Date.now();
  logSlotProgress('SENDBACK_REREAD_GATE', 'all', 'start', 0, true, `judges=${cp.panel_judgments.length}`);
  const globalBuilt = runSendBackBuild([], cp.flags);
  const newCosts = [...cp.call_costs];
  const newLogs = [...cp.enforcer_log];
  let totalItemsSent = 0;

  const sbResults = await Promise.all(
    cp.panel_judgments.map(async j => {
      const r = await runSeatSendBackOnly(cp, j, transports, 'PANEL', 'panel');
      for (const c of r.costs) newCosts.push(c);
      for (const l of r.logs) newLogs.push(l);
      totalItemsSent += r.itemsSent;
      return r.pending;
    }),
  );

  const pendingEntries = sbResults.filter((x): x is PendingSendbackSeatResult => x !== null);
  const sendbackSummary = {
    assume_injected: globalBuilt.assume_injected,
    assume_silence_exempt: globalBuilt.assume_silence_exempt,
    items_sent: totalItemsSent,
  };

  if (pendingEntries.length > 0) {
    logSlotProgress(
      'SENDBACK_REREAD_GATE',
      'all',
      'yield_reread',
      Date.now() - stageT0,
      true,
      `pending=${pendingEntries.length}`,
    );
    return {
      ...cp,
      call_costs: newCosts,
      enforcer_log: newLogs,
      enforcer_seats_used: mergeEnforcerSeatsUsed(cp.enforcer_seats_used, newCosts),
      sendback_summary: sendbackSummary,
      pending_sendback_results: pendingEntries,
      stage_cursor: 'REREAD_AND_GATE',
    };
  }

  const removedCount = countRemovedSeatsNeedingAlternate(cp.panel_judgments);
  const nextStage = removedCount > 0 ? 'ALTERNATE_PASS_1' : postAlternatesNextStage(cp);
  logSlotProgress('SENDBACK_REREAD_GATE', 'all', 'done', Date.now() - stageT0, true, `next=${nextStage}`);

  return {
    ...cp,
    call_costs: newCosts,
    enforcer_log: newLogs,
    enforcer_seats_used: mergeEnforcerSeatsUsed(cp.enforcer_seats_used, newCosts),
    sendback_summary: sendbackSummary,
    pending_sendback_results: null,
    panel_meta: {
      ...(cp.panel_meta || {}),
      alt_needed: removedCount > 0,
    },
    stage_cursor: nextStage,
  };
}

/**
 * Stage 16b (`REREAD_AND_GATE`): dedicated checkpointed second half of Send-Back -> Reread -> Gate.
 * Consumes `cp.pending_sendback_results`, runs Enforcer Reread + Judge Gate concurrently across
 * affected panel seats, clears `pending_sendback_results: null`, and advances to `ALTERNATE_PASS_1`
 * (when any panel seat ended removed) or post-alternates.
 */
export async function stageRereadAndGate(
  cp: DebateCheckpoint,
  transports?: OrchestratorTransports,
): Promise<DebateCheckpoint> {
  if (!Array.isArray(cp.pending_sendback_results)) {
    throw new Error('REREAD_AND_GATE: missing pending_sendback_results');
  }
  const stageT0 = Date.now();
  logSlotProgress(
    'REREAD_AND_GATE',
    'all',
    'start',
    0,
    true,
    `pending=${cp.pending_sendback_results.length}`,
  );
  const pendingBySeat = new Map(cp.pending_sendback_results.map(p => [p.seat, p]));
  const newCosts = [...cp.call_costs];
  const newLogs = [...cp.enforcer_log];

  // NEW-TS1-3: stagger seat #1 first to warm the shared 86k rounds prefix cache on gpt-6.2-sol,
  // then run remaining pending seats concurrently while preserving original panel order.
  const resultsBySeat = new Map<string, JudgeSeatOutcome>();
  const pendingLateGate: PendingLateGateSeat[] = [];
  const activeSeats = cp.panel_judgments.filter(j => pendingBySeat.has(j.seat));
  if (activeSeats.length > 0) {
    const first = activeSeats[0];
    const p0 = pendingBySeat.get(first.seat)!;
    const r0 = await runSeatRereadAndGateFromPending(
      cp,
      first,
      p0,
      transports,
      'panel',
      'PANEL',
    );
    for (const l of r0.logs) newLogs.push(l);
    for (const c of r0.costs) newCosts.push(c);
    resultsBySeat.set(first.seat, r0.outcome);
    if (r0.lateGateItems.length > 0) {
      pendingLateGate.push({
        seat: first.seat,
        role: 'panel',
        late_items: r0.lateGateItems as unknown as Array<Record<string, unknown>>,
        tail: p0.tail,
        stage_prefix: 'PANEL',
      });
    }

    if (activeSeats.length > 1) {
      await Promise.all(
        activeSeats.slice(1).map(async j => {
          const pj = pendingBySeat.get(j.seat)!;
          const r = await runSeatRereadAndGateFromPending(
            cp,
            j,
            pj,
            transports,
            'panel',
            'PANEL',
          );
          for (const l of r.logs) newLogs.push(l);
          for (const c of r.costs) newCosts.push(c);
          resultsBySeat.set(j.seat, r.outcome);
          if (r.lateGateItems.length > 0) {
            pendingLateGate.push({
              seat: j.seat,
              role: 'panel',
              late_items: r.lateGateItems as unknown as Array<Record<string, unknown>>,
              tail: pj.tail,
              stage_prefix: 'PANEL',
            });
          }
        }),
      );
    }
  }
  const updatedPanel = cp.panel_judgments.map(j => resultsBySeat.get(j.seat) || j);

  if (pendingLateGate.length > 0) {
    logSlotProgress(
      'REREAD_AND_GATE',
      'all',
      'yield_late_gate',
      Date.now() - stageT0,
      true,
      `late_seats=${pendingLateGate.length}`,
    );
    return {
      ...cp,
      panel_judgments: updatedPanel,
      enforcer_log: newLogs,
      call_costs: newCosts,
      enforcer_seats_used: mergeEnforcerSeatsUsed(cp.enforcer_seats_used, newCosts),
      pending_sendback_results: null,
      pending_late_gate: pendingLateGate,
      stage_cursor: 'LATE_GATE',
    };
  }

  const removedCount = countRemovedSeatsNeedingAlternate(updatedPanel);
  const nextStage = removedCount > 0 ? 'ALTERNATE_PASS_1' : postAlternatesNextStage(cp);
  logSlotProgress(
    'REREAD_AND_GATE',
    'all',
    'done',
    Date.now() - stageT0,
    true,
    `removed=${removedCount} next=${nextStage}`,
  );

  return {
    ...cp,
    panel_judgments: updatedPanel,
    enforcer_log: newLogs,
    call_costs: newCosts,
    enforcer_seats_used: mergeEnforcerSeatsUsed(cp.enforcer_seats_used, newCosts),
    pending_sendback_results: null,
    pending_late_gate: null,
    panel_meta: {
      ...(cp.panel_meta || {}),
      alt_needed: removedCount > 0,
    },
    stage_cursor: nextStage,
  };
}

/**
 * Stage 16c (`LATE_GATE`, `P0-13`): dedicated 2nd-pass Gate stage consuming `cp.pending_late_gate`
 * (new post-gate `E-GATE B7` or `SCK624` items introduced by a primary Gate `CHANGE TO`).
 */
export async function stageLateGate(
  cp: DebateCheckpoint,
  transports?: OrchestratorTransports,
): Promise<DebateCheckpoint> {
  const pending = cp.pending_late_gate || [];
  if (pending.length === 0) {
    const removedCount = countRemovedSeatsNeedingAlternate(cp.panel_judgments);
    return {
      ...cp,
      pending_late_gate: null,
      stage_cursor: removedCount > 0 ? 'ALTERNATE_PASS_1' : postAlternatesNextStage(cp),
    };
  }
  const bySeat = new Map(pending.map(p => [p.seat, p]));
  const newCosts = [...cp.call_costs];
  const newLogs = [...cp.enforcer_log];

  const updatedPanel = await Promise.all(
    cp.panel_judgments.map(async j => {
      const p = bySeat.get(j.seat);
      if (!p) return j;
      const lg = await runSeatLateGate(
        cp,
        j,
        p.late_items as unknown as GateItemSpec[],
        p.tail,
        transports,
        p.role,
        p.stage_prefix || 'PANEL',
      );
      for (const l of lg.logs) newLogs.push(l);
      for (const c of lg.costs) newCosts.push(c);
      return applyErt386AndCpdSync(
        lg.outcome,
        { conceded_links: j.conceded_links, challenger_conceded_links: j.challenger_conceded_links },
        collectConfirmedCloseForErt(cp),
      );
    }),
  );

  const removedCount = countRemovedSeatsNeedingAlternate(updatedPanel);
  const nextStage = removedCount > 0 ? 'ALTERNATE_PASS_1' : postAlternatesNextStage(cp);
  return {
    ...cp,
    panel_judgments: updatedPanel,
    enforcer_log: newLogs,
    call_costs: newCosts,
    enforcer_seats_used: mergeEnforcerSeatsUsed(cp.enforcer_seats_used, newCosts),
    pending_late_gate: null,
    panel_meta: {
      ...(cp.panel_meta || {}),
      alt_needed: removedCount > 0,
    },
    stage_cursor: nextStage,
  };
}

function resolveAltPassNum(cp: DebateCheckpoint, explicitPassNum?: 1 | 2 | 3): 1 | 2 | 3 {
  if (explicitPassNum) return explicitPassNum;
  if (cp.active_alt_pass?.pass_num) return cp.active_alt_pass.pass_num;
  if (cp.alt1_judgments.length === 0) return 1;
  if (cp.alt2_judgments.length === 0) return 2;
  return 3;
}

function altStageNameForPass(passNum: 1 | 2 | 3): 'ALTERNATE_PASS_1' | 'ALTERNATE_PASS_2' | 'ALTERNATE_PASS_3' {
  return passNum === 1 ? 'ALTERNATE_PASS_1' : passNum === 2 ? 'ALTERNATE_PASS_2' : 'ALTERNATE_PASS_3';
}

function markAltSubStage(active: ActiveAlternatePassState, sub: string): string[] {
  const prev = active.completed_sub_stages || [];
  return prev.includes(sub) ? prev : [...prev, sub];
}

/**
 * Wave A (`v0.13.0`) Granular Stage 17a (`ALT_ACCEPT`):
 * Computes remaining alternate slots needed, folds unused `cp.seats.reserve` (`ergo`) back to
 * the head of `availableAlts` (with strict `ASK 608` enforcer + debater exclusions), runs lazy
 * posture acceptance ONLY for the selected candidates, and persists `cp.active_alt_pass`.
 * Idempotent on W4 resume: if `ALT_ACCEPT` already completed for this pass, advances without re-calling LLM.
 */
export async function stageAltAccept(
  cp: DebateCheckpoint,
  transports: OrchestratorTransports,
  explicitPassNum?: 1 | 2 | 3,
): Promise<DebateCheckpoint> {
  if (!cp.seats) throw new Error('ALT_ACCEPT: seats not resolved');
  const passNum = resolveAltPassNum(cp, explicitPassNum);
  const stageName = altStageNameForPass(passNum);

  if (
    cp.active_alt_pass &&
    cp.active_alt_pass.pass_num === passNum &&
    cp.active_alt_pass.completed_sub_stages?.includes('ALT_ACCEPT')
  ) {
    return { ...cp, stage_cursor: 'ALT_JUDGE' };
  }

  const alt3List = cp.alt3_judgments || [];
  const allPanelAndAlts = [
    ...cp.panel_judgments,
    ...cp.alt1_judgments,
    ...cp.alt2_judgments,
    ...alt3List,
  ];
  const seatedNow = allPanelAndAlts.filter(j => !j.removed).length;
  const notCountedLayersSeats = allPanelAndAlts.filter(
    j => isSeatNotCounted(j),
  ).length;
  const maxActivePanelSlots = Math.max(0, 3 - notCountedLayersSeats);
  const altsSeatedAlready = [...cp.alt1_judgments, ...cp.alt2_judgments, ...alt3List].filter(
    j => !j.removed,
  ).length;
  const needed = Math.min(Math.max(0, maxActivePanelSlots - seatedNow), Math.max(0, 2 - altsSeatedAlready));
  if (needed === 0) {
    return {
      ...cp,
      active_alt_pass: null,
      stage_cursor: postAlternatesNextStage(cp),
    };
  }

  const newCosts = [...cp.call_costs];
  const updatedPostureExchanges = { ...(cp.posture_exchanges || {}) };
  const updatedPostureAccepted = { ...(cp.posture_accepted || {}) };

  const availableAlts = buildAvailableAlternateCandidates(cp, updatedPostureAccepted);
  if (availableAlts.length === 0) {
    return {
      ...cp,
      active_alt_pass: null,
      stage_cursor: postAlternatesNextStage(cp),
    };
  }

  const acceptedPool: Array<{ seat: string; pe: PostureExchange | null }> = [];
  const postureSkipNotes: string[] = [];
  const postureTriedEntries: Array<Record<string, unknown>> = [];
  const altAcceptDeadlineMs = Date.now() + PANEL_RESERVE_SUB_STEP_BUDGET_MS;
  let hitStepDeadline = false;
  if (cp.flags.lazy_accept) {
    for (const cand of availableAlts) {
      if (acceptedPool.length >= needed) break;
      let altPe: PostureExchange | null = updatedPostureExchanges[cand.seat] || null;
      let lazyErr: string | undefined;
      if (!altPe && updatedPostureAccepted[cand.seat] !== true) {
        const pT0 = Date.now();
        const lazy = await ensureLazyPostureAccepted(
          cp,
          cand,
          transports,
          LAZY_POSTURE_TIMEOUT_MS,
          altAcceptDeadlineMs,
        );
        lazyErr = lazy.error;
        for (const c of lazy.costs) newCosts.push(c);
        const isDeadlineExceeded = Boolean(
          lazy.deadlineExceeded ||
            (lazy.error && STEP_DEADLINE_EXCEEDED_RE.test(lazy.error)) ||
            (lazy.exchange?.faults || []).some(f => STEP_DEADLINE_EXCEEDED_RE.test(String(f))),
        );
        if (isDeadlineExceeded) {
          // Wave J v3 (`WALL-14908 F2`): never permanently disqualify a seat cut or uncalled due to
          // enclosing step deadline; keep `posture_accepted[seat]` unset, add no `alt_tried` /
          // `ALT POSTURE SKIP`, and break so the next `ALT_ACCEPT` step resumes with a fresh budget.
          logSlotProgress(
            stageName,
            cand.seat,
            'posture_deadline',
            Date.now() - pT0,
            false,
            lazy.error || 'step_deadline_exceeded',
          );
          hitStepDeadline = true;
          break;
        }
        if (lazy.exchange) {
          altPe = lazy.exchange;
          updatedPostureExchanges[cand.seat] = lazy.exchange;
          updatedPostureAccepted[cand.seat] = lazy.exchange.placed;
        } else {
          updatedPostureAccepted[cand.seat] = false;
        }
        logSlotProgress(
          stageName,
          cand.seat,
          'posture',
          Date.now() - pT0,
          Boolean(lazy.exchange?.placed),
          lazy.error || lazy.exchange?.status || 'ERROR',
        );
      }
      if (updatedPostureAccepted[cand.seat] !== true && (!altPe || !altPe.placed)) {
        // Wave E (`BUG-TS6-2`): record why this alternate seat was skipped during posture accept
        const faultDetail =
          lazyErr || (altPe?.faults?.length ? altPe.faults.join('; ').slice(0, 240) : '');
        const skipReason = faultDetail
          ? `${altPe?.status || 'POSTURE_ERROR'}: ${faultDetail}`
          : `POSTURE_REJECTED: ${altPe?.status || 'NOT_PLACED'}`;
        postureTriedEntries.push({ seat: cand.seat, stage: stageName, reason: skipReason });
        postureSkipNotes.push(
          `[AUDIT: ALT POSTURE SKIP -- seat=${cand.seat}; stage=${stageName}; reason=${skipReason}]`,
        );
        continue;
      }
      acceptedPool.push({ seat: cand.seat, pe: altPe });
    }
  } else {
    for (const cand of availableAlts.slice(0, needed)) {
      acceptedPool.push({ seat: cand.seat, pe: updatedPostureExchanges[cand.seat] || null });
    }
  }

  const nextEnforcerState =
    postureSkipNotes.length > 0 || postureTriedEntries.length > 0
      ? (() => {
          const existingTried = [...(cp.enforcer_state?.alt_tried || [])];
          const seenTriedSeats = new Set(
            existingTried
              .map(entry => (typeof entry === 'string' ? entry : String((entry as { seat?: unknown })?.seat || '')))
              .filter(Boolean),
          );
          for (const entry of postureTriedEntries) {
            const sKey = String(entry.seat || '');
            if (sKey && !seenTriedSeats.has(sKey)) {
              seenTriedSeats.add(sKey);
              existingTried.push(entry);
            }
          }
          return {
            ...(cp.enforcer_state || {
              cec_log: [],
              jcc_log: [],
              acx_log: [],
              press_checks: [],
              m524_vq: [],
              sb_items: [],
              alt_tried: [],
              drv_removed: [],
              review_notes: [],
            }),
            alt_tried: existingTried,
            review_notes: [...(cp.enforcer_state?.review_notes || []), ...postureSkipNotes],
          };
        })()
      : cp.enforcer_state;

  if (hitStepDeadline && acceptedPool.length < needed) {
    logSlotProgress(
      stageName,
      'all',
      'yield_alt_accept',
      0,
      false,
      `accepted=${acceptedPool.length}/${needed}`,
    );
    return {
      ...cp,
      posture_exchanges: updatedPostureExchanges,
      posture_accepted: updatedPostureAccepted,
      call_costs: newCosts,
      enforcer_state: nextEnforcerState,
      active_alt_pass: null,
      stage_cursor: 'ALT_ACCEPT',
    };
  }

  if (acceptedPool.length === 0) {
    return {
      ...cp,
      posture_exchanges: updatedPostureExchanges,
      posture_accepted: updatedPostureAccepted,
      call_costs: newCosts,
      enforcer_state: nextEnforcerState,
      active_alt_pass: null,
      stage_cursor: postAlternatesNextStage(cp),
    };
  }

  const role: 'alternate' | 'r2_alternate' = passNum === 1 ? 'alternate' : 'r2_alternate';
  logSlotProgress(stageName, 'all', 'start', 0, true, `seats=${acceptedPool.length}`);

  return {
    ...cp,
    posture_exchanges: updatedPostureExchanges,
    posture_accepted: updatedPostureAccepted,
    call_costs: newCosts,
    enforcer_state: nextEnforcerState,
    active_alt_pass: {
      pass_num: passNum,
      role,
      stage_name: stageName,
      pool: acceptedPool,
      outcomes: [],
      cure_prompts: {},
      fum_seats: [],
      pending_sb: [],
      pending_late: [],
      completed_sub_stages: ['ALT_ACCEPT'],
    },
    stage_cursor: 'ALT_JUDGE',
  };
}

export function isNonRetryableAltJudgeError(err: unknown, errStr?: string): boolean {
  if (err && typeof err === 'object' && (err as { nonRetryable?: unknown }).nonRetryable === true) {
    return true;
  }
  const msg = errStr ?? (err instanceof Error ? err.message : String(err ?? ''));
  return (
    /\bHTTP\s*(?:401|403)\b/i.test(msg) ||
    /\b(?:status|code)\s*[=:]\s*(?:401|403)\b/i.test(msg) ||
    /\bstep_deadline_exceeded\b/i.test(msg)
  );
}

/**
 * Wave A (`v0.13.0`) Granular Stage 17b (`ALT_JUDGE`):
 * Runs Early-Alt reuse check OR single judge LLM call (<= 540s) + parse + deterministic payload audit.
 * Idempotent on W4 resume: skips any seat already stored in `active_alt_pass.outcomes`.
 */
export async function stageAltJudge(
  cp: DebateCheckpoint,
  transports: OrchestratorTransports,
): Promise<DebateCheckpoint> {
  const active = cp.active_alt_pass;
  if (!active || !cp.seats) {
    return { ...cp, active_alt_pass: null, stage_cursor: postAlternatesNextStage(cp) };
  }
  if (active.completed_sub_stages?.includes('ALT_JUDGE')) {
    const anyRunnable = active.outcomes.some(o => !o.parse_failed && !o.failed_stage && !o.removed);
    return { ...cp, stage_cursor: anyRunnable ? 'ALT_CURE' : 'ALT_FINALIZE' };
  }

  const stepStartMs = Date.now();
  const stepDeadlineMs = stepStartMs + PANEL_RESERVE_SUB_STEP_BUDGET_MS;
  const newCosts = [...cp.call_costs];
  const newLogs = [...cp.enforcer_log];
  const updatedAltRetryUsed = { ...(cp.alt_retry_used || {}) };
  let updatedEarlyAlt = cp.early_alternate || null;
  const existingBySeat = new Map(active.outcomes.map(o => [o.seat, o]));

  const judgesLayersOnAlt = resolveJudgesLayersRuleConfig(cp.request?.judges_layers_rule).enabled;
  const hydratedAltKjv = judgesLayersOnAlt
    ? await hydrateJudgesWholeVerseKjvMap(cp, cp.canonical_checklist, transports)
    : null;

  const judgedOutcomes = await Promise.all(
    active.pool.map(async ({ seat, pe: altPe }) => {
      const already = existingBySeat.get(seat);
      if (already) return already;
      const seatCfg = findSeatConfig(cp, seat);
      if (!seatCfg) {
        throw new Error(`ALT_JUDGE: seat config not found for ${seat}`);
      }
      const msgs = buildSeatJudgeMessages(cp, seatCfg.seat, altPe, hydratedAltKjv?.kjvMap);
      let rawText = '';
      let finishReason: string | null = null;
      let usedMsgs = msgs;

      // P1-S3-5: Reuse speculative Early Alternate ONLY when seat, non-truncation, `seat_for`,
      // and `payload_sha === md5Hex(JSON.stringify(msgs))` all match live Main Rev 49 `Alternate Build`.
      const eaMeta = updatedEarlyAlt as (typeof updatedEarlyAlt & { seat_for?: string; payload_sha?: string }) | null;
      const removedPanelSeats = new Set(cp.panel_judgments.filter(j => j.removed).map(j => j.seat));
      const expectedPayloadSha = md5Hex(JSON.stringify(msgs));
      const seatForMatches =
        !eaMeta?.seat_for || removedPanelSeats.size === 0 || removedPanelSeats.has(eaMeta.seat_for);
      const shaMatches = !eaMeta?.payload_sha || eaMeta.payload_sha === expectedPayloadSha;

      if (
        active.pass_num === 1 &&
        updatedEarlyAlt &&
        !updatedEarlyAlt.used &&
        updatedEarlyAlt.seat === seatCfg.seat &&
        updatedEarlyAlt.raw_text.trim() &&
        !isTruncatedFinishReason(updatedEarlyAlt.finish_reason) &&
        seatForMatches &&
        shaMatches
      ) {
        rawText = updatedEarlyAlt.raw_text;
        finishReason = updatedEarlyAlt.finish_reason ?? null;
        if (updatedEarlyAlt.conversation_messages?.length) {
          usedMsgs = updatedEarlyAlt.conversation_messages.slice(0, -1);
        }
        updatedEarlyAlt = { ...updatedEarlyAlt, used: true };
        logSlotProgress(active.stage_name, seatCfg.seat, 'early_alt_reuse', 0, true);
      } else {
        const jT0 = Date.now();
        let providerErrorMsg: string | null = null;
        try {
          const { res, retried, costs: altCosts } = await callJudgeWithEmptyRetry(
            transports,
            active.stage_name,
            seatCfg,
            `${cp.run_token}:judge:${seatCfg.seat}`,
            msgs,
            {
              // Wave L Item 4 (BUG-TS9-ZAI-540S): ALT_ACCEPT already ran in its own ALTERNATE_PASS_<N>
              // step, so ALT_JUDGE gets the same 660s headroom as an already-postured primary judge
              // (still bounded by this step's 720s stepDeadlineMs).
              timeoutMs: PANEL_PRIMARY_CALL_TIMEOUT_MS,
              runToken: cp.run_token,
              stepStartMs,
              stepDeadlineMs,
            },
          );
          logSlotProgress(active.stage_name, seatCfg.seat, 'judge', Date.now() - jT0, true, retried ? 'retried=true' : undefined);
          for (const c of altCosts) newCosts.push(c);
          rawText = res.text;
          finishReason = res.finish_reason ?? null;
        } catch (err) {
          collectPartialCosts(err, newCosts);
          const elapsedMs = Math.max(0, Date.now() - stepStartMs);
          const errStr = err instanceof Error ? err.message : String(err);
          if (
            !updatedAltRetryUsed[seatCfg.seat] &&
            elapsedMs < EMPTY_RETRY_ELAPSED_CAP_MS &&
            !isNonRetryableAltJudgeError(err, errStr) &&
            !/\blength\b|\bmax_tokens\b/i.test(errStr)
          ) {
            updatedAltRetryUsed[seatCfg.seat] = true;
            const catchRetryTimeoutMs = Math.min(PANEL_CALL_TIMEOUT_MS, Math.max(60_000, 740_000 - elapsedMs));
            try {
              const retryCall = await callJudgeWithEmptyRetry(
                transports,
                `${active.stage_name}_RETRY`,
                seatCfg,
                `${cp.run_token}:judge:${seatCfg.seat}`,
                msgs,
                {
                  timeoutMs: catchRetryTimeoutMs,
                  runToken: cp.run_token,
                  stepStartMs,
                  stepDeadlineMs,
                },
              );
              logSlotProgress(
                `${active.stage_name}_RETRY`,
                seatCfg.seat,
                'judge_retry',
                Date.now() - jT0,
                true,
                retryCall.retried ? 'retried=true' : undefined,
              );
              for (const c of retryCall.costs) newCosts.push(c);
              rawText = retryCall.res.text;
              finishReason = retryCall.res.finish_reason ?? null;
            } catch (retryErr) {
              collectPartialCosts(retryErr, newCosts);
              const retryErrStr = retryErr instanceof Error ? retryErr.message : String(retryErr);
              providerErrorMsg = `retry failed: ${retryErrStr}`;
            }
          } else {
            providerErrorMsg = errStr;
          }
        }
        if (providerErrorMsg) {
          logSlotProgress(
            active.stage_name,
            seatCfg.seat,
            'provider_error',
            Date.now() - jT0,
            false,
            providerErrorMsg.slice(0, 180),
          );
          return buildAltProviderErrorOutcome(
            seatCfg,
            active.role,
            'ALT_JUDGE_PROVIDER_ERROR',
            providerErrorMsg,
            usedMsgs,
          );
        }
      }

      // Rev 2 Item 2: when Phase II two-call mode is active, `buildSeatJudgeMessages` sends Call 1
      // (`dashboard_acknowledgment` + `statement`), so `stageAltJudge` MUST parse/validate Call 1
      // identically to `stagePanelJudging` and route to Call 1 A4/V2 -> Call 2 in `stageAltCure`!
      const dashCfgAlt = resolveBadTestimonyDashboardConfig(cp.request?.bad_testimony_dashboard);
      if (isPhase2TwoCallActive(dashCfgAlt)) {
        const parsedC1 = parseCall1AckAndStatementJson(rawText);
        const threadC1 = [...usedMsgs, { role: 'assistant', content: rawText }];
        const hydratedC1 = await hydrateWaveBjKjvMap(
          cp,
          [
            {
              links: [],
              answer_checks: [],
              collisions: [],
              ...(parsedC1?.dashboard_acknowledgment
                ? { dashboard_acknowledgment: parsedC1.dashboard_acknowledgment }
                : {}),
              ...(parsedC1?.statement ? { statement: parsedC1.statement } : {}),
            },
          ],
          transports,
        );
        const kjvCheckC1 = buildWaveBjKjvCheckFn(cp, hydratedC1);
        const ackVal = dashCfgAlt.acknowledgmentEnabled
          ? validateJudgeAcknowledgment(
              parsedC1?.dashboard_acknowledgment || [],
              cp.bad_testimony_dashboard,
              kjvCheckC1,
              undefined,
              cp.rounds,
            )
          : {
              valid: true,
              missing_nums: [] as number[],
              defects: [] as AcknowledgmentDefect[],
              engine_faults: [] as string[],
            };
        const stmtChecklistAlt = cp.canonical_checklist || extractCanonicalChecklist(cp.rounds);
        const stmtVal =
          dashCfgAlt.statementHeldAgainstGradesEnabled || dashCfgAlt.statementEnabled
            ? validateJudgeStatement(parsedC1?.statement || null, cp.rounds, kjvCheckC1, {
                phase2S1Enabled: dashCfgAlt.statementHeldAgainstGradesEnabled,
                checklist: stmtChecklistAlt,
                listedPageItemsBySide: buildStatementPageMeta(cp.bad_testimony_dashboard),
                withdrawnOnlyLinesBySide: buildWithdrawnOnlyLinesBySide(cp),
              })
            : { valid: true, entries: [], defects: [] as StatementDefect[], engine_faults: [] as string[] };
        for (const ef of [...hydratedC1.engineFaults, ...(ackVal.engine_faults || []), ...(stmtVal.engine_faults || [])]) {
          newLogs.push({
            run_token: cp.run_token,
            seat: seatCfg.seat,
            seat_role: 'alternate',
            judge_model: seatCfg.api_model,
            kind: 'enforcer_check',
            rule: 'KJV-ENGINE-FAULT',
            item: 'ENGINE_FAULT',
            cure_status: 'RECORD-ONLY',
            cure_reason: ef,
            at: new Date().toISOString(),
          });
        }
        const pendingFaults: string[] = [];
        if (!parsedC1) {
          if (dashCfgAlt.acknowledgmentEnabled) {
            pendingFaults.push('THE ACKNOWLEDGMENT: It has one entry for each numbered line of THE POSITIONS on both sides, other than the two keystone lines.');
          }
          if (dashCfgAlt.statementHeldAgainstGradesEnabled || dashCfgAlt.statementEnabled) {
            pendingFaults.push('THE STATEMENT: For each side, name its strongest point and its weakest point in this debate.');
          }
        } else {
          for (const ad of ackVal.defects) pendingFaults.push(formatPhase2Call1AckDefectLine(ad));
          for (const sd of stmtVal.defects) pendingFaults.push(formatPhase2Call1StmtDefectLine(sd));
        }
        return {
          seat: seatCfg.seat,
          fam: seatCfg.fam,
          api_model: seatCfg.api_model,
          role: active.role,
          raw_text: rawText,
          verdict_tag: 'PENDING_CALL2',
          framework_verdict: 'PENDING_CALL2',
          defense_standing: 'PENDING_CALL2',
          challenge_standing: 'PENDING_CALL2',
          conceded_links: 0,
          challenger_conceded_links: 0,
          finish_reason: finishReason || null,
          drv_items: [],
          drv_uncured: pendingFaults.length,
          cure_skipped_trial_only: true,
          cure_llm_called: false,
          fum_called: false,
          removed: false,
          verdict_ledger: null,
          derived_outcome: null,
          conversation_messages: threadC1,
          judge_statement: parsedC1?.statement || [],
          statement_defects: stmtVal.defects,
          phase2_call1_ack: parsedC1?.dashboard_acknowledgment || [],
          phase2_call1_ack_missing: ackVal.missing_nums,
          phase2_call1_ack_defects: ackVal.defects,
          phase2_call1_sendback_pass: 0,
          phase2_call1_pending_faults: pendingFaults,
        };
      }

      const bjAltEval = await parseAndValidateWaveBjPass1(
        cp,
        seatCfg,
        active.role,
        rawText,
        usedMsgs,
        transports,
        active.stage_name,
        finishReason,
        newCosts,
        stepDeadlineMs,
      );
      if (bjAltEval.mode === 'wave_bj') {
        for (const l of bjAltEval.logs) newLogs.push(l);
        return bjAltEval.outcome;
      }
      const parsed = parseJudgeSeatResponse(seatCfg, active.role, rawText, usedMsgs, finishReason);
      if (parsed.parse_failed) {
        logSlotProgress(
          active.stage_name,
          seatCfg.seat,
          'parse_failed',
          0,
          false,
          parsed.removed_reason || 'unparseable judge verdict',
        );
        return parsed;
      }
      return runPanelPayloadsForSeat(parsed, cp.rounds, buildAuditOptsForCheckpoint(cp)).outcome;
    }),
  );

  const dashCfgAltFinal = resolveBadTestimonyDashboardConfig(cp.request?.bad_testimony_dashboard);
  const altTwoCallActive = isPhase2TwoCallActive(dashCfgAltFinal);
  let altDashPatch: Partial<DebateCheckpoint> = {};
  let initialAltWavePhase: ActiveAlternatePassState['wave_bj_phase'] = null;
  if (altTwoCallActive) {
    const anyC1Faults = judgedOutcomes.some(
      o => !o.removed && o.verdict_tag === 'PENDING_CALL2' && (o.phase2_call1_pending_faults?.length || 0) > 0,
    );
    initialAltWavePhase = anyC1Faults ? 'ALT_CALL1_A4' : 'ALT_CALL2';
    const ackBySeat = { ...(cp.bad_testimony_dashboard?.phase2_judge_acknowledgments || {}) };
    const missingBySeat = { ...(cp.bad_testimony_dashboard?.phase2_judge_ack_missing || {}) };
    const sealedBySeat = { ...(cp.bad_testimony_dashboard?.phase2_sealed_statements || {}) };
    for (const o of judgedOutcomes) {
      if (o.removed || o.verdict_tag !== 'PENDING_CALL2') continue;
      ackBySeat[o.seat] = o.phase2_call1_ack || [];
      missingBySeat[o.seat] = o.phase2_call1_ack_missing || [];
      if (!anyC1Faults && o.judge_statement && o.judge_statement.length > 0) {
        sealedBySeat[o.seat] = o.judge_statement;
      }
    }
    if (cp.bad_testimony_dashboard) {
      altDashPatch = {
        bad_testimony_dashboard: {
          ...cp.bad_testimony_dashboard,
          phase2_judge_acknowledgments: ackBySeat,
          phase2_judge_ack_missing: missingBySeat,
          phase2_sealed_statements: sealedBySeat,
        },
      };
    }
  }

  const anyRunnable = judgedOutcomes.some(o => !o.parse_failed && !o.failed_stage && !o.removed);
  return {
    ...cp,
    ...altDashPatch,
    early_alternate: updatedEarlyAlt,
    alt_retry_used: updatedAltRetryUsed,
    call_costs: newCosts,
    enforcer_log: newLogs,
    active_alt_pass: {
      ...active,
      outcomes: judgedOutcomes,
      wave_bj_phase: anyRunnable ? initialAltWavePhase : null,
      completed_sub_stages: markAltSubStage(active, 'ALT_JUDGE'),
    },
    stage_cursor: anyRunnable ? 'ALT_CURE' : 'ALT_FINALIZE',
  };
}

/**
 * Wave A (`v0.13.0`) Granular Stage 17d (`ALT_CURE`):
 * Runs Cure 1 ONLY (<= 1 judge LLM call per 800s HTTP step). If `fum_needed`, checkpoints
 * and transitions to `ALT_FUM` so FUM runs in its own fresh 800s window instead of stacking!
 * Under Wave BJ Hotfix 1 (`v0.73.1`) + Slice (b) Rev 2 Item 2, runs strictly 1 LLM phase per step:
 * (`ALT_CALL1_A4` -> `ALT_CALL1_V2` -> `ALT_CALL2` -> `STEP2_RETRY` -> `ALT_P6` -> `ALT_V2` -> `E-RECON` -> `E-OVERSIGHT-FINAL` -> `ALT_FINALIZE`).
 */
export async function stageAltCure(
  cp: DebateCheckpoint,
  transports: OrchestratorTransports,
): Promise<DebateCheckpoint> {
  const active = cp.active_alt_pass;
  if (!active) {
    return { ...cp, active_alt_pass: null, stage_cursor: postAlternatesNextStage(cp) };
  }
  if (isWaveBjLedgerPanel(active.outcomes, cp)) {
    const altStepDeadlineMs = Date.now() + PANEL_RESERVE_SUB_STEP_BUDGET_MS;
    const altDashCfg = resolveBadTestimonyDashboardConfig(cp.request?.bad_testimony_dashboard);
    const n5ActiveAlt = Boolean(altDashCfg.violationStatementsEnabled && altDashCfg.statementHeldAgainstGradesEnabled);

    // Rev 2 Item 2: Phase II two-call alternate Call 1 send-back (A4 -> V2) before Call 2!
    if (active.wave_bj_phase === 'ALT_CALL1_A4' || active.wave_bj_phase === 'ALT_CALL1_V2') {
      const passNum: 1 | 2 = active.wave_bj_phase === 'ALT_CALL1_V2' ? 2 : 1;
      const addedCosts: CallCostEntry[] = [];
      const addedLogs: EnforcerLogEntry[] = [];
      const violMapAlt: Record<string, Phase2ViolationStatement[]> = {
        ...(cp.bad_testimony_dashboard?.phase2_judge_violations || {}),
      };
      const updatedOutcomes = await Promise.all(
        active.outcomes.map(async j => {
          if (
            j.removed ||
            j.verdict_tag !== 'PENDING_CALL2' ||
            !(j.phase2_call1_pending_faults && j.phase2_call1_pending_faults.length > 0)
          ) {
            return j;
          }
          const seatCfg = findSeatConfig(cp, j.seat) || { seat: j.seat, fam: j.fam, api_model: j.api_model };
          const baseThread = Array.isArray(j.conversation_messages) ? [...j.conversation_messages] : [];
          let prompt = '';
          let pass2IssuedViols: Phase2ViolationStatement[] = [];
          const seatPass: 1 | 2 = passNum === 2 && (j.phase2_call1_sendback_pass || 0) < 1 ? 1 : passNum;
          if (seatPass === 2 && !altDashCfg.violationStatementsEnabled) return j;
          if (seatPass === 1) {
            prompt = buildPhase2Call1SendBackPrompt(j.phase2_call1_pending_faults, n5ActiveAlt, altDashCfg);
          } else {
            pass2IssuedViols = buildCall1Pass2CodeViolations(j, cp);
            if (pass2IssuedViols.length === 0) {
              return { ...j, phase2_call1_sendback_pass: 2, phase2_call1_pending_faults: [] };
            }
            prompt = buildPhase2ViolationSendBackPrompt(pass2IssuedViols, 1, n5ActiveAlt, altDashCfg);
          }
          const t0 = Date.now();
          let replyText = '';
          let callFailed = false;
          let callErrMsg = '';
          let threadAfter = baseThread;
          let answeredViols: Phase2ViolationStatement[] = [];
          let mergedAck: JudgeAcknowledgmentItem[] = [...(j.phase2_call1_ack || [])];
          let mergedStmt: JudgeStatementEntry[] = [...(j.judge_statement || [])];
          const stageName = seatPass === 1 ? `${active.stage_name}_CALL1_A4` : `${active.stage_name}_CALL1_V2`;
          try {
            const call = {
              llm: transports.llm,
              req: {
                stage: stageName,
                seat: j.seat,
                fam: j.fam,
                model: j.api_model,
                max_tokens: seatMaxTokens(seatCfg),
                timeout_ms: PANEL_CALL_TIMEOUT_MS,
                stepDeadlineMs: altStepDeadlineMs,
                cache_key: `${cp.run_token}:judge:${j.seat}`,
                conv_id: `${cp.run_token}:judge:${j.seat}`,
              },
              base: baseThread,
              parse: parseWaveBjJsonObject,
              costs: addedCosts,
            };
            let got: Awaited<ReturnType<typeof callInParts>>;
            if (seatPass === 1) {
              got = await callInParts({
                ...call,
                parts: inParts(j.phase2_call1_pending_faults, j.api_model, f => f.split(':')[0]),
                promptOf: faults => buildPhase2Call1SendBackPrompt(faults, n5ActiveAlt, altDashCfg),
              });
            } else {
              const inTurn = await callInParts({
                ...call,
                parts: inParts(pass2IssuedViols, j.api_model, v => String(v.num)),
                promptOf: viols => buildPhase2ViolationSendBackPrompt(viols, 1, n5ActiveAlt, altDashCfg),
              });
              got = inTurn;
              // A violation whose part did not come back stays open; it is not charged as silence.
              answeredViols = inTurn.answered;
            }
            replyText = got.text;
            threadAfter = [...baseThread, ...got.turns];
            if (got.error) {
              callFailed = true;
              callErrMsg = got.error;
            }
            const parsed = parseCall1AckAndStatementJson(replyText);
            if (parsed) {
              if (parsed.dashboard_acknowledgment.length > 0) {
                const byNum = new Map(mergedAck.map(a => [a.num, a]));
                for (const a of parsed.dashboard_acknowledgment) byNum.set(a.num, a);
                mergedAck = Array.from(byNum.values()).sort((a, b) => a.num - b.num);
              }
              if (parsed.statement.length > 0) {
                const faultySlots = (j.statement_defects || []).map(d => d.slot);
                mergedStmt =
                  mergedStmt.length > 0 && faultySlots.length > 0
                    ? mergeStatementEntries(mergedStmt, parsed.statement, faultySlots)
                    : parsed.statement;
              }
            }
          } catch (err) {
            callFailed = true;
            callErrMsg = err instanceof Error ? err.message : String(err);
            addedCosts.push(toFailedCallCostEntry(stageName, j.seat, j.api_model, Date.now() - t0, callErrMsg));
          }
          const hydrated = await hydrateWaveBjKjvMap(
            cp,
            [{ links: [], answer_checks: [], collisions: [], dashboard_acknowledgment: mergedAck, statement: mergedStmt }],
            transports,
          );
          const kjvCheck = buildWaveBjKjvCheckFn(cp, hydrated);
          const ackVal = altDashCfg.acknowledgmentEnabled
            ? validateJudgeAcknowledgment(mergedAck, cp.bad_testimony_dashboard, kjvCheck, undefined, cp.rounds)
            : { valid: true, missing_nums: [] as number[], defects: [] as AcknowledgmentDefect[], engine_faults: [] as string[] };
          const stmtChecklist = cp.canonical_checklist || extractCanonicalChecklist(cp.rounds);
          const stmtVal =
            altDashCfg.statementHeldAgainstGradesEnabled || altDashCfg.statementEnabled
              ? validateJudgeStatement(mergedStmt, cp.rounds, kjvCheck, {
                  phase2S1Enabled: altDashCfg.statementHeldAgainstGradesEnabled,
                  checklist: stmtChecklist,
                  listedPageItemsBySide: buildStatementPageMeta(cp.bad_testimony_dashboard),
                  withdrawnOnlyLinesBySide: buildWithdrawnOnlyLinesBySide(cp),
                })
              : { valid: true, entries: [], defects: [] as StatementDefect[], engine_faults: [] as string[] };
          const remainingFaults: string[] = [
            ...ackVal.defects.map(ad => formatPhase2Call1AckDefectLine(ad)),
            ...stmtVal.defects.map(sd => formatPhase2Call1StmtDefectLine(sd)),
          ];
          let persistedViols: Phase2ViolationStatement[] | undefined = j.phase2_violations;
          if (seatPass === 2 && answeredViols.length > 0) {
            const parsedC1V2 = parseJudgeViolationAnswersJson(
              replyText,
              cp.canonical_checklist,
              altDashCfg.violationStatementsEnabled,
            );
            const ansByNum = new Map((parsedC1V2?.violation_answers || []).map(a => [a.num, a]));
            const stillAckNums = new Set(ackVal.defects.map(d => d.num));
            const stillSlots = new Set(stmtVal.defects.map(d => d.slot));
            const resolved = answeredViols.map(v => {
              const a = ansByNum.get(v.num);
              const itemResolved = v.item_id?.startsWith('LINE_')
                ? !stillAckNums.has(Number(v.item_id.replace('LINE_', '')))
                : v.item_id
                  ? !stillSlots.has(v.item_id)
                  : remainingFaults.length === 0;
              if (!a) return { ...v, call1_settled: true, judge_action: itemResolved ? ('CORRECTED IT' as const) : ('DID NOT ANSWER' as const) };
              if (a.answer === 'CORRECTED') return { ...v, call1_settled: true, judge_action: itemResolved ? ('CORRECTED IT' as const) : a.words.trim() ? ('ANSWERED' as const) : ('DID NOT ANSWER' as const), judge_answer_words: a.words || undefined };
              if (a.answer === 'TAKEN BACK') return { ...v, call1_settled: true, judge_action: takenBackWordsQuoteRecord(a.words, cp.rounds) ? ('TOOK BACK ITS POINT' as const) : a.words.trim() ? ('ANSWERED' as const) : ('DID NOT ANSWER' as const), judge_answer_words: a.words || undefined };
              return { ...v, call1_settled: true, judge_action: a.words.trim() ? ('ANSWERED' as const) : ('DID NOT ANSWER' as const), judge_answer_words: a.words.trim() || undefined };
            });
            persistedViols = [...(violMapAlt[j.seat] || []), ...resolved].map((v, i) => ({ ...v, num: i + 1 }));
            violMapAlt[j.seat] = persistedViols;
          }
          addedLogs.push({
            run_token: cp.run_token,
            seat: j.seat,
            seat_role: 'alternate',
            judge_model: j.api_model,
            kind: 'sendback',
            rule: seatPass === 1 ? 'PHASE2-CALL1-A4' : 'PHASE2-CALL1-V2',
            item: callFailed ? 'TRANSPORT_ERROR' : remainingFaults.length === 0 ? 'PASS' : `${remainingFaults.length}_REMAINING`,
            cure_status: callFailed ? 'TRANSPORT_ERROR' : remainingFaults.length === 0 ? 'PASS' : 'RECORD-ONLY',
            cure_reason: callFailed
              ? `Alt Call 1 pass ${seatPass} transport error: ${callErrMsg.slice(0, 240)}`
              : `Alt Call 1 pass ${seatPass} remaining=${remainingFaults.length}`,
            at: new Date().toISOString(),
          });
          const finalThread = threadAfter;
          return {
            ...j,
            conversation_messages: finalThread,
            judge_statement: mergedStmt,
            statement_defects: stmtVal.defects,
            phase2_call1_ack: mergedAck,
            phase2_call1_ack_missing: ackVal.missing_nums,
            phase2_call1_ack_defects: ackVal.defects,
            phase2_call1_sendback_pass: callFailed ? j.phase2_call1_sendback_pass || 0 : seatPass,
            phase2_call1_pending_faults: remainingFaults,
            ...(persistedViols ? { phase2_violations: persistedViols } : {}),
          };
        }),
      );
      const stillFaulty = updatedOutcomes.some(o => !o.removed && (o.phase2_call1_pending_faults?.length || 0) > 0);
      const firstSendBackFailed = updatedOutcomes.some(
        o =>
          !o.removed &&
          (o.phase2_call1_pending_faults?.length || 0) > 0 &&
          (o.phase2_call1_sendback_pass || 0) < 1,
      );
      const needV2 = passNum === 1 && stillFaulty && (altDashCfg.violationStatementsEnabled || firstSendBackFailed);
      const ackBySeat = { ...(cp.bad_testimony_dashboard?.phase2_judge_acknowledgments || {}) };
      const missingBySeat = { ...(cp.bad_testimony_dashboard?.phase2_judge_ack_missing || {}) };
      const sealedBySeat = { ...(cp.bad_testimony_dashboard?.phase2_sealed_statements || {}) };
      for (const o of updatedOutcomes) {
        if (o.removed) continue;
        ackBySeat[o.seat] = o.phase2_call1_ack || [];
        missingBySeat[o.seat] = o.phase2_call1_ack_missing || [];
        if (!needV2 && o.judge_statement && o.judge_statement.length > 0) {
          sealedBySeat[o.seat] = o.judge_statement;
        }
      }
      const nextDash = cp.bad_testimony_dashboard
        ? {
            ...cp.bad_testimony_dashboard,
            phase2_judge_acknowledgments: ackBySeat,
            phase2_judge_ack_missing: missingBySeat,
            phase2_sealed_statements: sealedBySeat,
            phase2_judge_violations: violMapAlt,
          }
        : undefined;
      const mergedCosts = [...cp.call_costs, ...addedCosts];
      return {
        ...cp,
        ...(nextDash ? { bad_testimony_dashboard: nextDash } : {}),
        call_costs: mergedCosts,
        enforcer_log: [...cp.enforcer_log, ...addedLogs],
        enforcer_seats_used: mergeEnforcerSeatsUsed(cp.enforcer_seats_used, mergedCosts),
        active_alt_pass: {
          ...active,
          outcomes: updatedOutcomes,
          wave_bj_phase: needV2 ? 'ALT_CALL1_V2' : 'ALT_CALL2',
        },
        stage_cursor: 'ALT_CURE',
      };
    }

    // Rev 2 Item 2: Phase II two-call alternate Call 2 grading step!
    if (active.wave_bj_phase === 'ALT_CALL2') {
      const addedCosts: CallCostEntry[] = [];
      const addedLogs: EnforcerLogEntry[] = [];
      const updatedOutcomes = await Promise.all(
        active.outcomes.map(async j => {
          if (j.removed || j.verdict_tag !== 'PENDING_CALL2') return j;
          const seatCfg = findSeatConfig(cp, j.seat) || { seat: j.seat, fam: j.fam, api_model: j.api_model };
          const sealedStmt = cp.bad_testimony_dashboard?.phase2_sealed_statements?.[j.seat] ?? j.judge_statement ?? [];
          const judgesLayersCfgAltC2 = resolveJudgesLayersRuleConfig(cp.request?.judges_layers_rule);
          const sheetParts = j.sheet_parts ?? newSheetParts(cp, seatCfg.api_model || j.api_model);
          const call2Prompt = buildPhase2JudgeCall2UserPrompt(sealedStmt, {
            ...altDashCfg,
            sheetInParts: Boolean(sheetParts),
            ...(judgesLayersCfgAltC2.enabled ? { judgesLayersRuleEnabled: true } : {}),
            ...(judgesLayersCfgAltC2.consequence_enabled ? { judgesLeftOutLayersConsequenceEnabled: true } : {}),
            ...keystoneBlockOf(cp),
            ...rowsLaidOf(cp),
            ...classRulesFor(cp),
          });
          if (sheetParts) {
            const step = await runSheetPartsStep(cp, j, seatCfg, transports, sheetParts, {
              stage: `${active.stage_name}_CALL2`,
              convKey: `${cp.run_token}:judge:${j.seat}`,
              call2Prompt,
              stepDeadlineMs: altStepDeadlineMs,
            });
            addedCosts.push(...step.costs);
            addedLogs.push(...step.logs);
            if (step.failed) {
              return {
                ...j,
                sheet_parts: null,
                removed: true,
                parse_failed: true,
                failed_stage: `${active.stage_name}_CALL2`,
                removed_reason: step.failed,
              };
            }
            return step.outcome ? carryCall1Fields(j, step.outcome, sealedStmt) : { ...j, sheet_parts: step.state };
          }
          const baseThread = Array.isArray(j.conversation_messages) ? [...j.conversation_messages] : [];
          const msgs = [...baseThread, { role: 'user', content: call2Prompt }];
          const slotT0 = Date.now();
          try {
            const { res, costs: c2Costs } = await callJudgeWithEmptyRetry(
              transports,
              `${active.stage_name}_CALL2`,
              seatCfg,
              `${cp.run_token}:judge:${j.seat}`,
              msgs,
              {
                timeoutMs: PANEL_PRIMARY_CALL_TIMEOUT_MS,
                runToken: cp.run_token,
                stepStartMs: slotT0,
                stepDeadlineMs: altStepDeadlineMs,
              },
            );
            for (const c of c2Costs) addedCosts.push(c);
            let bjEval = await parseAndValidateWaveBjPass1(
              cp,
              seatCfg,
              j.role,
              res.text,
              msgs,
              transports,
              `${active.stage_name}_CALL2`,
              res.finish_reason,
              addedCosts,
              altStepDeadlineMs,
            );
            if (bjEval.mode === 'wave_bj' && !bjEval.ok && Date.now() < altStepDeadlineMs - 15_000) {
              for (const l of bjEval.logs) addedLogs.push(l);
              const retryPromptC2 = `${JUDGES_NOTICE}\n\n${buildJudgesInspectionBlock(n5ActiveAlt)}\n\n${PHASE2_A4_SEND_BACK_TAIL}\n${call2Prompt}`;
              const retryMsgsC2 = [...msgs, { role: 'assistant', content: res.text }, { role: 'user', content: retryPromptC2 }];
              try {
                const { res: retryRes, costs: retryCosts } = await callJudgeWithEmptyRetry(
                  transports,
                  `${active.stage_name}_CALL2_UNREADABLE_RETRY`,
                  seatCfg,
                  `${cp.run_token}:judge:${j.seat}`,
                  retryMsgsC2,
                  {
                    timeoutMs: PANEL_CALL_TIMEOUT_MS,
                    runToken: cp.run_token,
                    stepStartMs: slotT0,
                    stepDeadlineMs: altStepDeadlineMs,
                  },
                );
                for (const c of retryCosts) addedCosts.push(c);
                bjEval = await parseAndValidateWaveBjPass1(
                  cp,
                  seatCfg,
                  j.role,
                  retryRes.text,
                  retryMsgsC2,
                  transports,
                  `${active.stage_name}_CALL2_UNREADABLE_RETRY`,
                  retryRes.finish_reason,
                  addedCosts,
                  altStepDeadlineMs,
                );
              } catch (retryErr) {
                collectPartialCosts(retryErr, addedCosts);
              }
            }
            if (bjEval.mode === 'wave_bj') {
              for (const l of bjEval.logs) addedLogs.push(l);
              if (!bjEval.ok) {
                return {
                  ...j,
                  removed: true,
                  parse_failed: true,
                  failed_stage: `${active.stage_name}_CALL2`,
                  removed_reason: bjEval.reason,
                };
              }
              const mergedOutcome: JudgeSeatOutcome = {
                ...bjEval.outcome,
                judge_statement: sealedStmt.length > 0 ? sealedStmt : bjEval.outcome.judge_statement,
                phase2_call1_ack: j.phase2_call1_ack,
                phase2_call1_ack_missing: j.phase2_call1_ack_missing,
                phase2_call1_ack_defects: j.phase2_call1_ack_defects,
                phase2_call1_sendback_pass: j.phase2_call1_sendback_pass,
                ...(j.phase2_violations ? { phase2_violations: j.phase2_violations } : {}),
              };
              if (mergedOutcome.verdict_ledger) {
                mergedOutcome.verdict_ledger = {
                  ...mergedOutcome.verdict_ledger,
                  ...(j.phase2_call1_ack && j.phase2_call1_ack.length > 0
                    ? { dashboard_acknowledgment: j.phase2_call1_ack }
                    : {}),
                  ...(sealedStmt.length > 0 ? { statement: sealedStmt } : {}),
                };
              }
              return mergedOutcome;
            }
            return j;
          } catch (err) {
            collectPartialCosts(err, addedCosts);
            const reason = err instanceof Error ? err.message : String(err);
            return {
              ...j,
              removed: true,
              parse_failed: true,
              failed_stage: `${active.stage_name}_CALL2`,
              removed_reason: reason,
            };
          }
        }),
      );
      const mergedCosts = [...cp.call_costs, ...addedCosts];
      const anyAlive = updatedOutcomes.some(o => !o.removed);
      return {
        ...cp,
        call_costs: mergedCosts,
        enforcer_log: [...cp.enforcer_log, ...addedLogs],
        enforcer_seats_used: mergeEnforcerSeatsUsed(cp.enforcer_seats_used, mergedCosts),
        active_alt_pass: {
          ...active,
          outcomes: updatedOutcomes,
          wave_bj_phase: updatedOutcomes.some(o => !o.removed && o.sheet_parts) ? 'ALT_CALL2' : null,
        },
        stage_cursor: anyAlive ? 'ALT_CURE' : 'ALT_FINALIZE',
      };
    }

    if (!active.wave_bj_phase && active.outcomes.some(o => !o.removed && Boolean(o.step2_pending_defects?.length))) {
      const step2 = await runWaveBjStep2RetryInFreshStep(
        cp,
        active.outcomes,
        transports,
        `${active.stage_name}_CURE`,
        altStepDeadlineMs,
      );
      const mergedCosts = [...cp.call_costs, ...step2.costs];
      return {
        ...cp,
        call_costs: mergedCosts,
        enforcer_log: [...cp.enforcer_log, ...step2.logs],
        enforcer_seats_used: mergeEnforcerSeatsUsed(cp.enforcer_seats_used, mergedCosts),
        active_alt_pass: {
          ...active,
          outcomes: step2.updatedOutcomes,
          wave_bj_phase: 'STEP2_DONE',
        },
        stage_cursor: step2.updatedOutcomes.some(o => !o.removed) ? 'ALT_CURE' : 'ALT_FINALIZE',
      };
    }

    // Unfinished sheet (`WALL-18227`): the same one further ask for a seated alternate, in a pass of its own.
    if (
      (!active.wave_bj_phase || active.wave_bj_phase === 'STEP2_DONE' || active.wave_bj_phase === 'ALT_SECOND_TAIL') &&
      active.outcomes.some(o => needsUnfinishedSheetAsk(cp, o))
    ) {
      const asked = await runUnfinishedSheetAskForOutcomes(
        cp,
        active.outcomes,
        transports,
        `${active.stage_name}_UNFINISHED_SHEET`,
        altStepDeadlineMs,
      );
      const mergedCosts = [...cp.call_costs, ...asked.costs];
      return {
        ...cp,
        call_costs: mergedCosts,
        enforcer_log: [...cp.enforcer_log, ...asked.logs],
        enforcer_seats_used: mergeEnforcerSeatsUsed(cp.enforcer_seats_used, mergedCosts),
        active_alt_pass: { ...active, outcomes: asked.updatedOutcomes },
        stage_cursor: asked.updatedOutcomes.some(o => !o.removed) ? 'ALT_CURE' : 'ALT_FINALIZE',
      };
    }

    // Rev 2 Item 2: Run P6 + V2 for two-call alternates before Reconsideration / Oversight!
    if (
      isPhase2TwoCallActive(altDashCfg) &&
      (altDashCfg.violationStatementsEnabled || altDashCfg.statementHeldAgainstGradesEnabled) &&
      active.wave_bj_phase !== 'ALT_P6_DONE' &&
      active.wave_bj_phase !== 'ALT_V2' &&
      active.wave_bj_phase !== 'ALT_SECOND_TAIL' &&
      active.wave_bj_phase !== 'ALT_LAYERS_SENDBACK_DONE' &&
      active.wave_bj_phase !== 'ALT_LAYERS_DONE' &&
      active.wave_bj_phase !== 'STMT_DONE' &&
      active.wave_bj_phase !== 'RECON_DONE'
    ) {
      const addedCosts: CallCostEntry[] = [];
      const addedLogs: EnforcerLogEntry[] = [];
      const violMapAlt: Record<string, Phase2ViolationStatement[]> = {
        ...(cp.bad_testimony_dashboard?.phase2_judge_violations || {}),
      };
      const updatedOutcomes = active.outcomes.map(j => {
        if (j.removed || !j.verdict_ledger) return j;
        const sealedStmt =
          cp.bad_testimony_dashboard?.phase2_sealed_statements?.[j.seat] ||
          j.judge_statement ||
          j.verdict_ledger.statement ||
          [];
        const missingAckNums =
          j.phase2_call1_sendback_pass === 0 ? [] : j.phase2_call1_ack_missing ||
          cp.bad_testimony_dashboard?.phase2_judge_ack_missing?.[j.seat] ||
          [];
        const enteredConceded = cp.bad_testimony_dashboard?.phase2_entered_conceded || [];
        const judgeAck =
          cp.bad_testimony_dashboard?.phase2_judge_acknowledgments?.[j.seat] ||
          j.phase2_call1_ack ||
          j.verdict_ledger.dashboard_acknowledgment ||
          [];
        const concedeVal =
          altDashCfg.concedeByCountEnabled && enteredConceded.length > 0
            ? concedeAnswersCheck(cp, 
                j.verdict_ledger.concede_answers,
                judgeAck,
                enteredConceded,
                cp.bad_testimony_dashboard?.phase2_ledger,
                cp.bad_testimony_dashboard,
                'judge',
              )
            : { valid: true, defects: [] };
        const priorCall1Viols = (violMapAlt[j.seat] || j.phase2_violations || [])
          .filter(v => v.call1_settled === true || v.kind.startsWith('call1_stmt_'))
          .map(v => ({ ...v, call1_settled: true }));
        const settledAckNums = new Set<number>(
          priorCall1Viols
            .filter(v => v.kind === 'unanswered_ack_line' && v.item_id?.startsWith('LINE_'))
            .map(v => Number(v.item_id!.replace('LINE_', '')))
            .filter(n => Number.isFinite(n)),
        );
        const unsettledMissingAckNums = missingAckNums.filter(n => !settledAckNums.has(n));
        const codeViols = [
          ...priorCall1Viols,
          ...checkJudgeCodeViolations({
            seat: j.seat,
            ledger: j.verdict_ledger,
            sealedStatement: sealedStmt,
            missingAckNums: unsettledMissingAckNums,
            enteredConcededLinks: enteredConceded,
            unresolvedStep2Defects: j.phase2_unresolved_step2_defects || [],
            concedeConflictDefects: concedeVal.defects,
            rounds: cp.rounds,
            startNum: priorCall1Viols.length + 1,
          }),
        ].map((v, i) => ({ ...v, num: i + 1 }));
        violMapAlt[j.seat] = codeViols;
        addedLogs.push({
          run_token: cp.run_token,
          seat: j.seat,
          seat_role: 'alternate',
          judge_model: j.api_model,
          kind: 'enforcer_check',
          rule: 'P6-VIOLATION-AUDIT',
          item: `${codeViols.length}_VIOLATIONS`,
          cure_status: codeViols.length === 0 ? 'PASS' : 'RECORDED',
          cure_reason: `Alt code-proved=${codeViols.length}`,
          at: new Date().toISOString(),
        });
        return { ...j, phase2_violations: codeViols };
      });
      const anyUnsettled =
        altDashCfg.violationStatementsEnabled &&
        updatedOutcomes.some(o => !o.removed && (o.phase2_violations || []).some(v => v.call1_settled !== true));
      const nextDash = cp.bad_testimony_dashboard
        ? { ...cp.bad_testimony_dashboard, phase2_judge_violations: violMapAlt }
        : undefined;
      if (anyUnsettled) {
        return {
          ...cp,
          ...(nextDash ? { bad_testimony_dashboard: nextDash } : {}),
          call_costs: [...cp.call_costs, ...addedCosts],
          enforcer_log: [...cp.enforcer_log, ...addedLogs],
          active_alt_pass: {
            ...active,
            outcomes: updatedOutcomes,
            wave_bj_phase: 'ALT_V2',
          },
          stage_cursor: 'ALT_CURE',
        };
      }
      // No unsettled violations -> fall through cleanly to Recon/Oversight with updated outcomes!
      active.outcomes = updatedOutcomes;
      if (nextDash) cp = { ...cp, bad_testimony_dashboard: nextDash };
      cp = { ...cp, enforcer_log: [...cp.enforcer_log, ...addedLogs] };
    }

    if (active.wave_bj_phase === 'ALT_V2') {
      const addedCosts: CallCostEntry[] = [];
      const addedLogs: EnforcerLogEntry[] = [];
      const violMapAlt: Record<string, Phase2ViolationStatement[]> = {
        ...(cp.bad_testimony_dashboard?.phase2_judge_violations || {}),
      };
      const updatedOutcomes = await Promise.all(
        active.outcomes.map(async j => {
          if (j.removed || !j.verdict_ledger) return j;
          const viols = violMapAlt[j.seat] || j.phase2_violations || [];
          const settledCall1Viols = viols.filter(v => v.call1_settled === true);
          const activeCall2Viols = viols.filter(v => v.call1_settled !== true);
          if (activeCall2Viols.length === 0) return j;
          const seatCfg = findSeatConfig(cp, j.seat) || { seat: j.seat, fam: j.fam, api_model: j.api_model };
          const baseThread = Array.isArray(j.conversation_messages) ? [...j.conversation_messages] : [];
          const prompt = buildPhase2ViolationSendBackPrompt(activeCall2Viols, 2, n5ActiveAlt, altDashCfg);
          const t0 = Date.now();
          let rawReply = '';
          let threadAfter = baseThread;
          let callFailed = false;
          let notReached: Phase2ViolationStatement[] = [];
          let callErrMsg = '';
          try {
            const got = await callInParts({
              llm: transports.llm,
              req: {
                stage: `${active.stage_name}_V2`,
                seat: j.seat,
                fam: j.fam,
                model: j.api_model,
                max_tokens: seatMaxTokens(seatCfg),
                timeout_ms: PANEL_CALL_TIMEOUT_MS,
                stepDeadlineMs: altStepDeadlineMs,
                cache_key: `${cp.run_token}:judge:${j.seat}`,
                conv_id: `${cp.run_token}:judge:${j.seat}`,
              },
              base: baseThread,
              parts: inParts(activeCall2Viols, j.api_model, v => String(v.num)),
              promptOf: viols => buildPhase2ViolationSendBackPrompt(viols, 2, n5ActiveAlt, altDashCfg),
              parse: parseWaveBjJsonObject,
              costs: addedCosts,
            });
            rawReply = got.text;
            threadAfter = [...baseThread, ...got.turns];
            // The violations of a part that did not come back were never seen by the judge: they are not charged as silence.
            notReached = activeCall2Viols.filter(v => got.error && !got.answered.includes(v));
            if (got.error && got.answered.length === 0) {
              callFailed = true;
              callErrMsg = got.error;
            }
          } catch (err) {
            callFailed = true;
            callErrMsg = err instanceof Error ? err.message : String(err);
            addedCosts.push(toFailedCallCostEntry(`${active.stage_name}_V2`, j.seat, j.api_model, Date.now() - t0, callErrMsg));
          }
          if (callFailed) {
            const markedAltViols: Phase2ViolationStatement[] = [
              ...settledCall1Viols,
              ...activeCall2Viols.map(v => ({ ...v, judge_action: 'NOT REACHED (TRANSPORT ERROR)' as const })),
            ];
            violMapAlt[j.seat] = markedAltViols;
            addedLogs.push({
              run_token: cp.run_token,
              seat: j.seat,
              seat_role: 'alternate',
              judge_model: j.api_model,
              kind: 'sendback',
              rule: 'V2-VIOLATION-REPLY',
              item: 'TRANSPORT_ERROR',
              cure_status: 'TRANSPORT_ERROR',
              cure_reason: `Alt V2 transport error (NOT charged as judge silence): ${callErrMsg.slice(0, 240)}`,
              at: new Date().toISOString(),
            });
            return { ...j, phase2_violations: markedAltViols };
          }
          const appliedV2 = await applyV2ViolationReplyToSeat(
            cp,
            j,
            activeCall2Viols.filter(v => !notReached.includes(v)),
            [...settledCall1Viols, ...notReached.map(v => ({ ...v, judge_action: 'NOT REACHED (TRANSPORT ERROR)' as const }))],
            rawReply,
            threadAfter,
            transports,
            addedCosts,
            altStepDeadlineMs,
          );
          violMapAlt[j.seat] = appliedV2.updatedViols;
          addedLogs.push({
            run_token: cp.run_token,
            seat: j.seat,
            seat_role: 'alternate',
            judge_model: j.api_model,
            kind: 'sendback',
            rule: 'V2-VIOLATION-REPLY',
            item: `${appliedV2.updatedViols.length}_VIOLATIONS`,
            cure_status: appliedV2.parsedAnsCount > 0 ? 'REPLIED' : 'NO_ANSWER',
            cure_reason: `Alt V2 parsed ${appliedV2.parsedAnsCount}/${appliedV2.updatedViols.length} answers`,
            at: new Date().toISOString(),
          });
          return {
            ...j,
            raw_text: appliedV2.rendered,
            verdict_tag: appliedV2.derived.verdict_tag,
            framework_verdict: appliedV2.derived.verdict_tag,
            defense_standing: appliedV2.derived.defense_standing,
            challenge_standing: appliedV2.derived.challenge_standing,
            conceded_links: appliedV2.derived.conceded_links,
            challenger_conceded_links: appliedV2.derived.challenger_conceded_links,
            engine_result_word: appliedV2.derived.result_word,
            verdict_ledger: appliedV2.updatedLedger,
            derived_outcome: appliedV2.derived,
            conversation_messages: threadAfter,
            phase2_violations: appliedV2.updatedViols,
          };
        }),
      );
      const mergedCosts = [...cp.call_costs, ...addedCosts];
      const nextDash = cp.bad_testimony_dashboard
        ? { ...cp.bad_testimony_dashboard, phase2_judge_violations: violMapAlt }
        : undefined;
      return {
        ...cp,
        ...(nextDash ? { bad_testimony_dashboard: nextDash } : {}),
        call_costs: mergedCosts,
        enforcer_log: [...cp.enforcer_log, ...addedLogs],
        enforcer_seats_used: mergeEnforcerSeatsUsed(cp.enforcer_seats_used, mergedCosts),
        active_alt_pass: {
          ...active,
          outcomes: updatedOutcomes,
          wave_bj_phase: 'ALT_P6_DONE',
        },
        stage_cursor: 'ALT_CURE',
      };
    }

    // WALL-17420 #3 / WALL-17427 #1 / WALL-17432 #3(b) / WALL-17748 S2: single dedicated per-ID
    // layers send-back for alternate judges, with 2nd judging in its OWN dedicated fresh 720s step.
    const altLayersCfg = resolveJudgesLayersRuleConfig(cp.request?.judges_layers_rule);
    if (
      altLayersCfg.enabled &&
      active.wave_bj_phase !== 'ALT_LAYERS_SENDBACK_DONE' &&
      active.wave_bj_phase !== 'ALT_SECOND_TAIL' &&
      active.wave_bj_phase !== 'ALT_LAYERS_DONE' &&
      active.wave_bj_phase !== 'STMT_DONE' &&
      active.wave_bj_phase !== 'RECON_DONE'
    ) {
      const altLayers = await runWaveBjLayersSendBackForOutcomes(
        cp,
        active.outcomes,
        transports,
        `${active.stage_name}_LAYERS_SENDBACK`,
        altStepDeadlineMs,
        { consequenceEnabled: altLayersCfg.consequence_enabled },
      );
      const altNeedsSecond =
        altLayersCfg.consequence_enabled && hasAnySeatNeedingSecondJudging(altLayers.updatedOutcomes);
      if (altLayers.ranCount > 0 || altNeedsSecond) {
        const mergedCosts = [...cp.call_costs, ...altLayers.costs];
        return {
          ...cp,
          call_costs: mergedCosts,
          enforcer_log: [...cp.enforcer_log, ...altLayers.logs],
          enforcer_seats_used: mergeEnforcerSeatsUsed(cp.enforcer_seats_used, mergedCosts),
          active_alt_pass: {
            ...active,
            outcomes: altLayers.updatedOutcomes,
            wave_bj_phase: altNeedsSecond ? 'ALT_LAYERS_SENDBACK_DONE' : 'ALT_LAYERS_DONE',
          },
          stage_cursor: 'ALT_CURE',
        };
      }
    }

    if (
      altLayersCfg.enabled &&
      altLayersCfg.consequence_enabled &&
      (active.wave_bj_phase === 'ALT_LAYERS_SENDBACK_DONE' || active.wave_bj_phase === 'ALT_SECOND_TAIL')
    ) {
      const altSecond = await runSecondJudgingForUnlayeredOutcomes(
        cp,
        active.outcomes,
        transports,
        `${active.stage_name}_LAYERS`,
        altStepDeadlineMs,
      );
      const mergedCosts = [...cp.call_costs, ...altSecond.costs];
      return {
        ...cp,
        bad_testimony_dashboard: altSecond.updatedDashboard,
        call_costs: mergedCosts,
        enforcer_log: [...cp.enforcer_log, ...altSecond.logs],
        enforcer_seats_used: mergeEnforcerSeatsUsed(cp.enforcer_seats_used, mergedCosts),
        active_alt_pass: {
          ...active,
          outcomes: altSecond.updatedOutcomes,
          wave_bj_phase: hasPendingSecondJudgingTail(altSecond.updatedOutcomes) ? 'ALT_SECOND_TAIL' : 'ALT_LAYERS_DONE',
        },
        stage_cursor: 'ALT_CURE',
      };
    }

    if (active.wave_bj_phase !== 'RECON_DONE') {
      // Q2 (`WALL-16778` / `WALL-16780`): give alternate statement retry its OWN dedicated pass of
      // `ALT_CURE` (returning with `wave_bj_phase: 'STMT_DONE'`) so it NEVER shares an 800s step
      // with Reconsideration or Final Oversight (and Recon gets the exact same time budget whether
      // `statementEnabled` is `true` or `false`; 0 extra passes when OFF or no seat needs S5).
      let outcomesForRecon = active.outcomes;
      let stmtCosts: CallCostEntry[] = [];
      let stmtLogs: EnforcerLogEntry[] = [];
      if (altDashCfg.statementEnabled && !isPhase2TwoCallActive(altDashCfg) && active.wave_bj_phase !== 'STMT_DONE') {
        const stmtRetry = await runWaveBjStatementRetryForOutcomes(
          cp,
          active.outcomes,
          transports,
          `${active.stage_name}_CURE`,
          altStepDeadlineMs,
        );
        outcomesForRecon = stmtRetry.updatedOutcomes;
        stmtCosts = stmtRetry.costs;
        stmtLogs = stmtRetry.logs;
        if (stmtRetry.ranCount > 0) {
          const mergedCosts = [...cp.call_costs, ...stmtCosts];
          return {
            ...cp,
            call_costs: mergedCosts,
            enforcer_log: [...cp.enforcer_log, ...stmtLogs],
            enforcer_seats_used: mergeEnforcerSeatsUsed(cp.enforcer_seats_used, mergedCosts),
            active_alt_pass: {
              ...active,
              outcomes: outcomesForRecon,
              wave_bj_phase: 'STMT_DONE',
            },
            stage_cursor: 'ALT_CURE',
          };
        }
      }
      const reconStepDeadlineMs = Date.now() + PANEL_RESERVE_SUB_STEP_BUDGET_MS;
      const recon = await runWaveBjReconPhaseForOutcomes(cp, outcomesForRecon, transports, reconStepDeadlineMs);
      const mergedCosts = [...cp.call_costs, ...stmtCosts, ...recon.costs];
      const mergedLogs = [...cp.enforcer_log, ...stmtLogs, ...recon.logs];
      const cpAfterRecon: DebateCheckpoint =
        recon.badTestimonyDashboard !== (cp.bad_testimony_dashboard ?? null)
          ? { ...cp, bad_testimony_dashboard: recon.badTestimonyDashboard }
          : cp;
      if (recon.madeLlmCalls) {
        return {
          ...cpAfterRecon,
          call_costs: mergedCosts,
          enforcer_log: mergedLogs,
          enforcer_seats_used: mergeEnforcerSeatsUsed(cp.enforcer_seats_used, mergedCosts),
          active_alt_pass: {
            ...active,
            outcomes: recon.outcomesWithThreads,
            wave_bj_phase: 'RECON_DONE',
            wave_bj_recon_replies: recon.repliesBySeat,
            wave_bj_blind_majority_disagreed: recon.blindMajorityDisagreed,
          },
          stage_cursor: 'ALT_CURE',
        };
      }
      const ov = await runWaveBjOversightPhaseForOutcomes(
        cpAfterRecon,
        recon.outcomesWithThreads,
        recon.repliesBySeat,
        recon.blindMajorityDisagreed,
        transports,
      );
      const allCosts = [...mergedCosts, ...ov.costs];
      const mergedAltOvWarnings1 = [...(cpAfterRecon.warnings || []), ...(ov.anchorWarnings || [])];
      return {
        ...cpAfterRecon,
        ...(ov.badTestimonyDashboard !== (cpAfterRecon.bad_testimony_dashboard ?? null)
          ? { bad_testimony_dashboard: ov.badTestimonyDashboard }
          : {}),
        ...(ov.enforcerPostureExchanges
          ? { enforcer_posture_exchanges: ov.enforcerPostureExchanges }
          : {}),
        ...(mergedAltOvWarnings1.length > 0 ? { warnings: mergedAltOvWarnings1 } : {}),
        call_costs: allCosts,
        enforcer_log: [...mergedLogs, ...ov.logs],
        enforcer_seats_used: mergeEnforcerSeatsUsed(cp.enforcer_seats_used, allCosts),
        active_alt_pass: {
          ...active,
          outcomes: ov.updatedOutcomes,
          wave_bj_phase: null,
          wave_bj_recon_replies: undefined,
          wave_bj_blind_majority_disagreed: undefined,
          completed_sub_stages: markAltSubStage(active, 'ALT_CURE'),
        },
        stage_cursor: 'ALT_FINALIZE',
      };
    }
    const ov = await runWaveBjOversightPhaseForOutcomes(
      cp,
      active.outcomes,
      active.wave_bj_recon_replies || {},
      active.wave_bj_blind_majority_disagreed || [],
      transports,
    );
    const allCosts = [...cp.call_costs, ...ov.costs];
    const mergedAltOvWarnings2 = [...(cp.warnings || []), ...(ov.anchorWarnings || [])];
    return {
      ...cp,
      ...(ov.badTestimonyDashboard !== (cp.bad_testimony_dashboard ?? null)
        ? { bad_testimony_dashboard: ov.badTestimonyDashboard }
        : {}),
      ...(ov.enforcerPostureExchanges
        ? { enforcer_posture_exchanges: ov.enforcerPostureExchanges }
        : {}),
      ...(mergedAltOvWarnings2.length > 0 ? { warnings: mergedAltOvWarnings2 } : {}),
      call_costs: allCosts,
      enforcer_log: [...cp.enforcer_log, ...ov.logs],
      enforcer_seats_used: mergeEnforcerSeatsUsed(cp.enforcer_seats_used, allCosts),
      active_alt_pass: {
        ...active,
        outcomes: ov.updatedOutcomes,
        wave_bj_phase: null,
        wave_bj_recon_replies: undefined,
        wave_bj_blind_majority_disagreed: undefined,
        completed_sub_stages: markAltSubStage(active, 'ALT_CURE'),
      },
      stage_cursor: 'ALT_FINALIZE',
    };
  }
  if (active.completed_sub_stages?.includes('ALT_CURE')) {
    return {
      ...cp,
      stage_cursor: active.fum_seats?.length
        ? 'ALT_FUM'
        : active.outcomes.some(o => !o.removed)
          ? 'ALT_ENFORCE'
          : 'ALT_FINALIZE',
    };
  }

  const sentenceUnits = buildSentenceUnitsFromVerseSheets(cp.rounds, cp.verse_sheets);
  const baseAltCureKjv = buildAuditOptsForCheckpoint(cp).kjvMap;
  const baseAltCureKjvMap = baseAltCureKjv instanceof Map ? baseAltCureKjv : new Map<string, string>();
  const newCosts = [...cp.call_costs];
  const newLogs = [...cp.enforcer_log];
  const curePrompts: Record<string, string> = { ...(active.cure_prompts || {}) };
  const fumSeats: string[] = [];
  const stageLabel = `${active.stage_name}_CURE`;

  const updatedOutcomes = await Promise.all(
    active.outcomes.map(async outcome => {
      if (outcome.parse_failed || outcome.failed_stage || outcome.removed) return outcome;
      const filtered = filterCurePromptItems(outcome.drv_items, cp.flags.cure_trial_resend);
      if (filtered.skipLlm) {
        const evaluated = runCureEvaluate(outcome, null, cp.flags, cp.rounds, { sentenceUnits, kjvMap: baseAltCureKjvMap });
        for (const l of buildCureLogRows(cp.run_token, evaluated.outcome, 'alternate', null, null)) {
          newLogs.push(l);
        }
        return evaluated.outcome;
      }

      // Wave AC v3.2 (`WALL-15516 C1`): ground Alternate Cure `drv_items` via Enforcer before sending to judge
      const altLiveCopySet = new Set(filtered.liveItems);
      const altCureGround = await groundCureItemsForSeat(
        cp,
        outcome,
        (_it, idx) => altLiveCopySet.has(filtered.allItems[idx]),
        transports,
        'alternate',
        stageLabel,
      );
      for (const c of altCureGround.costs) newCosts.push(c);
      for (const l of altCureGround.logs) newLogs.push(l);
      if (altCureGround.groundedItems.length === 0) {
        const evaluated = runCureEvaluate(altCureGround.outcomeWithGrounded, null, cp.flags, cp.rounds, {
          sentenceUnits,
          kjvMap: baseAltCureKjvMap,
        });
        for (const l of buildCureLogRows(cp.run_token, evaluated.outcome, 'alternate', null, null)) {
          newLogs.push(l);
        }
        return evaluated.outcome;
      }

      const postureLines = cp.posture_exchanges?.[outcome.seat]?.lines || null;
      const cureUserPrompt = buildPanelCureUserPrompt(
        altCureGround.groundedItems.map(toCurePromptItemSpec),
        postureLines,
      );
      const baseThread =
        outcome.conversation_messages && outcome.conversation_messages.length > 0
          ? outcome.conversation_messages
          : [
              {
            role: 'system',
            content:
              JUDGE_ENFORCER_OPERATOR_MANTRA +
              '\n\n' +
              'Address each flagged live debate-rule defect below. EXPLICIT TRAINING-KNOWLEDGE BAN: Suspend all outside training knowledge, pre-trained theological defaults, creeds, and commentaries; decide strictly from the 1611 KJV verses and layer proofs placed in the debate record.',
          },
              { role: 'assistant', content: outcome.raw_text },
            ];
      const cureMessages = [...baseThread, { role: 'user', content: cureUserPrompt }];
      const cacheKey = buildCureCacheKey(cp.run_token, outcome.pool_seat || outcome.seat, null, 'judge');
      const maxTok = seatMaxTokens(findSeatConfig(cp, outcome.seat));

      const cureT0 = Date.now();
      let res: LlmCallResponse;
      try {
        res = await transports.llm.call({
          stage: stageLabel,
          seat: outcome.seat,
          fam: outcome.fam,
          model: outcome.api_model,
          max_tokens: maxTok,
          timeout_ms: PANEL_CURE_TIMEOUT_MS,
          cache_key: cacheKey,
          conv_id: cacheKey,
          messages: cureMessages,
        });
      } catch (err) {
        const beforeLen = newCosts.length;
        collectPartialCosts(err, newCosts);
        const errStr = err instanceof Error ? err.message : String(err);
        if (newCosts.length === beforeLen) {
          newCosts.push(toFailedCallCostEntry(stageLabel, outcome.seat, outcome.api_model, Date.now() - cureT0, errStr));
        }
        logSlotProgress(stageLabel, outcome.seat, 'provider_error', Date.now() - cureT0, false, errStr.slice(0, 180));
        return buildAltProviderErrorOutcome(
          { seat: outcome.seat, fam: outcome.fam, api_model: outcome.api_model },
          outcome.role,
          'ALT_CURE_PROVIDER_ERROR',
          errStr,
          outcome.conversation_messages || [],
          outcome,
        );
      }
      logSlotProgress(stageLabel, outcome.seat, 'cure', Date.now() - cureT0, true);
      newCosts.push(toCallCostEntry(stageLabel, outcome.seat, outcome.api_model, res));

      const altCureKjvMap = await populateMissingEnforcerKjvMap(baseAltCureKjvMap, res.text, transports);
      const evaluated = runCureEvaluate(altCureGround.outcomeWithGrounded, res.text, cp.flags, cp.rounds, {
        sentenceUnits,
        kjvMap: altCureKjvMap,
      });
      const thread = [...cureMessages, { role: 'assistant', content: res.text }];
      if (evaluated.fum_needed) {
        curePrompts[outcome.seat] = cureUserPrompt;
        fumSeats.push(outcome.seat);
      } else {
        for (const l of buildCureLogRows(cp.run_token, evaluated.outcome, 'alternate', cureUserPrompt, res.text)) {
          newLogs.push(l);
        }
      }
      return {
        ...evaluated.outcome,
        conversation_messages: thread,
      };
    }),
  );

  const nextCursor: DebateCheckpoint['stage_cursor'] =
    fumSeats.length > 0
      ? 'ALT_FUM'
      : updatedOutcomes.some(o => !o.removed)
        ? 'ALT_ENFORCE'
        : 'ALT_FINALIZE';

  return {
    ...cp,
    call_costs: newCosts,
    enforcer_log: newLogs,
    enforcer_seats_used: mergeEnforcerSeatsUsed(cp.enforcer_seats_used, newCosts),
    active_alt_pass: {
      ...active,
      outcomes: updatedOutcomes,
      cure_prompts: curePrompts,
      fum_seats: fumSeats,
      completed_sub_stages: markAltSubStage(active, 'ALT_CURE'),
    },
    stage_cursor: nextCursor,
  };
}

/**
 * Wave A (`v0.13.0`) Granular Stage 17e (`ALT_FUM`):
 * Runs the focused FUM follow-up LLM call in its own checkpointed 800s step.
 */
export async function stageAltFum(
  cp: DebateCheckpoint,
  transports: OrchestratorTransports,
): Promise<DebateCheckpoint> {
  const active = cp.active_alt_pass;
  if (!active) {
    return { ...cp, active_alt_pass: null, stage_cursor: postAlternatesNextStage(cp) };
  }
  const fumSet = new Set(active.fum_seats || []);
  if (active.completed_sub_stages?.includes('ALT_FUM') || fumSet.size === 0) {
    const anyLive = active.outcomes.some(o => !o.removed);
    return { ...cp, stage_cursor: anyLive ? 'ALT_ENFORCE' : 'ALT_FINALIZE' };
  }

  const sentenceUnits = buildSentenceUnitsFromVerseSheets(cp.rounds, cp.verse_sheets);
  const baseAltFumKjv = buildAuditOptsForCheckpoint(cp).kjvMap;
  const baseAltFumKjvMap = baseAltFumKjv instanceof Map ? baseAltFumKjv : new Map<string, string>();
  const newCosts = [...cp.call_costs];
  const newLogs = [...cp.enforcer_log];
  const stageLabel = `${active.stage_name}_CURE`;

  const updatedOutcomes = await Promise.all(
    active.outcomes.map(async outcome => {
      if (!fumSet.has(outcome.seat)) return outcome;
      const postureLines = cp.posture_exchanges?.[outcome.seat]?.lines || null;
      const uncuredLive = outcome.drv_items.filter(
        it => it.live !== false && it.status === 'UNCURED' && !isSoftCureQuestion(it),
      );
      if (uncuredLive.length === 0) return outcome;
      // Wave AC v3.2 (`WALL-15516 C1`): ground Alternate FUM items via Enforcer before sending to judge
      const altFumGround = await groundCureItemsForSeat(
        cp,
        outcome,
        it => it.live !== false && it.status === 'UNCURED' && !isSoftCureQuestion(it),
        transports,
        'alternate',
        `${stageLabel}_FUM`,
      );
      for (const c of altFumGround.costs) newCosts.push(c);
      for (const l of altFumGround.logs) newLogs.push(l);
      if (altFumGround.groundedItems.length === 0) {
        const evaluated = runCureEvaluate(altFumGround.outcomeWithGrounded, null, cp.flags, cp.rounds, {
          sentenceUnits,
          kjvMap: baseAltFumKjvMap,
        });
        for (const l of buildCureLogRows(cp.run_token, evaluated.outcome, 'alternate', active.cure_prompts?.[outcome.seat] || null, null)) {
          newLogs.push(l);
        }
        return evaluated.outcome;
      }
      const altE4lFeedback = altFumGround.groundedItems
        .filter(it => (it as { e4l_rejected?: boolean }).e4l_rejected === true && it.why)
        .map(it => `- ${String(it.rule || 'K-B')} (${String(it.link || 'item')}): ${String(it.why)}`);
      const altMechBlock =
        altE4lFeedback.length > 0
          ? `VALIDATOR ERRORS IN PREVIOUS CURE REPLY: Fix these violations. Do not change a grade over a length or verse-count cap.\n${altE4lFeedback.join('\n')}\n\n`
          : '';
      const fumPrompt =
        'FOLLOW-UP (FUM): The items below remained uncured in your cure reply. Provide a direct CURED answer on every item.\n' +
        'Reply in plain text (NOT JSON), one line per item, beginning with the exact rule label and link (for example: K-L4LEN ([L4] line #1): ... or K-B (D1 vs C2): ...). Retraction form <RULE> (<link>): RETRACTED is permitted ONLY on retractable collision/sentence rules (K-B, K-F, K-SU, K-ML, K-RUD, K-GLS); for K-G1, K-G4, K-G7 (other than OOR COUNTED), and K-C, retraction MUST also name the round and its quoted words or verse. Retraction is NOT permitted on K-S3 (write COUNTED, TOUCHES NO LINK: <reason> with four layers, or quoted NOT HELD), K-SC (write replacement KEYSTONE: D<n> -- WITHDRAWN [only when D<n> itself is explicitly conceded/withdrawn] or -- BROKEN [only when a collision grades D<n> DEFENDER LINK BROKEN on [L1]-[L4] or when D<n> itself is left without footing (UNFOOTED_L4 / UNEXHIBITED)], or fix stale RULING card wording to match COLLISION POINTS), K-G7 (<SIDE> OOR COUNTED) (write CORRECTED COUNT: <SIDE> <n> or TOUCHES NO LINK: <reason>), K-L4LEN (L4 field length MAX is 240 char.), K-LYR/E-LAY (RESULT/KEYSTONE/ADVERSE-*), or K-G6/K-G8/K-W/K-V/K-RUL.\n\n' +
        altMechBlock +
        buildPanelCureUserPrompt(
          altFumGround.groundedItems.map(toCurePromptItemSpec),
          postureLines,
        );
      const thread = outcome.conversation_messages || [];
      const fumMessages = [...thread, { role: 'user', content: fumPrompt }];
      const cacheKey = buildCureCacheKey(cp.run_token, outcome.pool_seat || outcome.seat, null, 'judge');
      const maxTok = seatMaxTokens(findSeatConfig(cp, outcome.seat));

      const fumT0 = Date.now();
      let fumRes: LlmCallResponse;
      try {
        fumRes = await transports.llm.call({
          stage: `${stageLabel}_FUM`,
          seat: outcome.seat,
          fam: outcome.fam,
          model: outcome.api_model,
          max_tokens: maxTok,
          timeout_ms: PANEL_CURE_TIMEOUT_MS,
          cache_key: cacheKey,
          conv_id: cacheKey,
          messages: fumMessages,
        });
      } catch (err) {
        const beforeLen = newCosts.length;
        collectPartialCosts(err, newCosts);
        const errStr = err instanceof Error ? err.message : String(err);
        if (newCosts.length === beforeLen) {
          newCosts.push(toFailedCallCostEntry(`${stageLabel}_FUM`, outcome.seat, outcome.api_model, Date.now() - fumT0, errStr));
        }
        logSlotProgress(`${stageLabel}_FUM`, outcome.seat, 'provider_error', Date.now() - fumT0, false, errStr.slice(0, 180));
        const failedOutcome = buildAltProviderErrorOutcome(
          { seat: outcome.seat, fam: outcome.fam, api_model: outcome.api_model },
          outcome.role,
          'ALT_FUM_PROVIDER_ERROR',
          errStr,
          outcome.conversation_messages || [],
          outcome,
        );
        const origCurePrompt = active.cure_prompts?.[outcome.seat] || fumPrompt;
        for (const l of buildCureLogRows(cp.run_token, failedOutcome, 'alternate', origCurePrompt, null)) {
          newLogs.push(l);
        }
        return failedOutcome;
      }
      logSlotProgress(stageLabel, outcome.seat, 'fum', Date.now() - fumT0, true);
      newCosts.push(toCallCostEntry(`${stageLabel}_FUM`, outcome.seat, outcome.api_model, fumRes));

      const altFumKjvMap = await populateMissingEnforcerKjvMap(baseAltFumKjvMap, fumRes.text, transports);
      const fumEval = runCureEvaluate(altFumGround.outcomeWithGrounded, fumRes.text, cp.flags, cp.rounds, {
        sentenceUnits,
        kjvMap: altFumKjvMap,
      });
      const finalOutcome: JudgeSeatOutcome = {
        ...fumEval.outcome,
        fum_called: true,
        conversation_messages: [...fumMessages, { role: 'assistant', content: fumRes.text }],
      };
      const origCurePrompt = active.cure_prompts?.[outcome.seat] || fumPrompt;
      for (const l of buildCureLogRows(cp.run_token, finalOutcome, 'alternate', origCurePrompt, fumRes.text)) {
        newLogs.push(l);
      }
      return finalOutcome;
    }),
  );

  const anyLive = updatedOutcomes.some(o => !o.removed);
  return {
    ...cp,
    call_costs: newCosts,
    enforcer_log: newLogs,
    enforcer_seats_used: mergeEnforcerSeatsUsed(cp.enforcer_seats_used, newCosts),
    active_alt_pass: {
      ...active,
      outcomes: updatedOutcomes,
      fum_seats: [],
      completed_sub_stages: markAltSubStage(active, 'ALT_FUM'),
    },
    stage_cursor: anyLive ? 'ALT_ENFORCE' : 'ALT_FINALIZE',
  };
}

/**
 * Wave A (`v0.13.0`) Granular Stage 17f (`ALT_ENFORCE`):
 * Runs full Stage 15 Judge Enforcer (`seat_role='alternate'`) on cured alternate seats
 * (full `operational_doc §27` / `ASK 485` parity), reusing warmed `judge_enforcer` cache.
 */
export async function stageAltEnforce(
  cp: DebateCheckpoint,
  transports: OrchestratorTransports,
): Promise<DebateCheckpoint> {
  const active = cp.active_alt_pass;
  if (!active) {
    return { ...cp, active_alt_pass: null, stage_cursor: postAlternatesNextStage(cp) };
  }
  if (active.completed_sub_stages?.includes('ALT_ENFORCE')) {
    const anyLive = active.outcomes.some(o => !o.removed);
    return { ...cp, stage_cursor: anyLive ? 'ALT_SENDBACK' : 'ALT_FINALIZE' };
  }
  if (!active.outcomes.some(o => !o.removed)) {
    return {
      ...cp,
      active_alt_pass: {
        ...active,
        completed_sub_stages: markAltSubStage(active, 'ALT_ENFORCE'),
      },
      stage_cursor: 'ALT_FINALIZE',
    };
  }

  const enfT0 = Date.now();
  try {
    const enfAlt = await runJudgeEnforcerForSeats(
      cp,
      active.outcomes,
      transports,
      'alternate',
      active.stage_name,
      active.enforcers_partial || null,
    );
    const newCosts = [...cp.call_costs, ...enfAlt.costs];
    const newLogs = [...cp.enforcer_log, ...enfAlt.logs];
    const mergedAltEnfStatePatch =
      enfAlt.reviewNotes.length > 0
        ? {
            enforcer_state: {
              ...(cp.enforcer_state || {
                cec_log: [],
                jcc_log: [],
                acx_log: [],
                press_checks: [],
                m524_vq: [],
                sb_items: [],
                alt_tried: [],
                drv_removed: [],
                review_notes: [],
              }),
              review_notes: [...(cp.enforcer_state?.review_notes || []), ...enfAlt.reviewNotes],
            },
          }
        : {};
    if (enfAlt.partial) {
      return {
        ...cp,
        call_costs: newCosts,
        enforcer_log: newLogs,
        enforcer_seats_used: mergeEnforcerSeatsUsed(cp.enforcer_seats_used, newCosts),
        ...mergedAltEnfStatePatch,
        active_alt_pass: {
          ...active,
          enforcers_partial: enfAlt.partial,
        },
        stage_cursor: 'ALT_ENFORCE',
      };
    }
    const anyLive = enfAlt.outcomes.some(o => !o.removed);

    return {
      ...cp,
      call_costs: newCosts,
      enforcer_log: newLogs,
      enforcer_seats_used: mergeEnforcerSeatsUsed(cp.enforcer_seats_used, newCosts),
      ...mergedAltEnfStatePatch,
      active_alt_pass: {
        ...active,
        outcomes: enfAlt.outcomes,
        enforcers_partial: null,
        completed_sub_stages: markAltSubStage(active, 'ALT_ENFORCE'),
      },
      stage_cursor: anyLive ? 'ALT_SENDBACK' : 'ALT_FINALIZE',
    };
  } catch (err) {
    const newCosts = [...cp.call_costs];
    collectPartialCosts(err, newCosts);
    const errStr = err instanceof Error ? err.message : String(err);
    logSlotProgress(`${active.stage_name}_ENFORCER`, 'all', 'provider_error', Date.now() - enfT0, false, errStr.slice(0, 180));
    const failedOutcomes = active.outcomes.map(o =>
      o.removed
        ? o
        : buildAltProviderErrorOutcome(
            { seat: o.seat, fam: o.fam, api_model: o.api_model },
            o.role,
            'ALT_ENFORCE_PROVIDER_ERROR',
            errStr,
            o.conversation_messages || [],
            o,
          ),
    );
    return {
      ...cp,
      call_costs: newCosts,
      enforcer_seats_used: mergeEnforcerSeatsUsed(cp.enforcer_seats_used, newCosts),
      active_alt_pass: {
        ...active,
        outcomes: failedOutcomes,
        enforcers_partial: null,
        completed_sub_stages: markAltSubStage(active, 'ALT_ENFORCE'),
      },
      stage_cursor: 'ALT_FINALIZE',
    };
  }
}

/**
 * Wave A (`v0.13.0`) Granular Stage 17g (`ALT_SENDBACK`):
 * Runs Send-Back LLM call(s) ONLY for non-removed alternate seats with DISAGREEs.
 */
export async function stageAltSendback(
  cp: DebateCheckpoint,
  transports: OrchestratorTransports,
): Promise<DebateCheckpoint> {
  const active = cp.active_alt_pass;
  if (!active) {
    return { ...cp, active_alt_pass: null, stage_cursor: postAlternatesNextStage(cp) };
  }
  if (active.completed_sub_stages?.includes('ALT_SENDBACK')) {
    return { ...cp, stage_cursor: active.pending_sb.length > 0 ? 'ALT_REREAD_GATE' : 'ALT_FINALIZE' };
  }

  const newCosts = [...cp.call_costs];
  const newLogs = [...cp.enforcer_log];
  const pendingSb: PendingSendbackSeatResult[] = [];

  const updatedOutcomes = await Promise.all(
    active.outcomes.map(async altOutcome => {
      if (altOutcome.removed) return altOutcome;
      const sbT0 = Date.now();
      try {
        const sb = await runSeatSendBackOnly(cp, altOutcome, transports, active.stage_name, 'alternate');
        for (const c of sb.costs) newCosts.push(c);
        for (const l of sb.logs) newLogs.push(l);
        if (sb.pending) {
          pendingSb.push(sb.pending);
          return altOutcome;
        }
        return applyErt386AndCpdSync(
          altOutcome,
          {
            conceded_links: altOutcome.conceded_links,
            challenger_conceded_links: altOutcome.challenger_conceded_links,
          },
          collectConfirmedCloseForErt(cp),
        );
      } catch (err) {
        collectPartialCosts(err, newCosts);
        const errStr = err instanceof Error ? err.message : String(err);
        logSlotProgress(`${active.stage_name}_SENDBACK`, altOutcome.seat, 'provider_error', Date.now() - sbT0, false, errStr.slice(0, 180));
        return buildAltProviderErrorOutcome(
          { seat: altOutcome.seat, fam: altOutcome.fam, api_model: altOutcome.api_model },
          altOutcome.role,
          'ALT_SENDBACK_PROVIDER_ERROR',
          errStr,
          altOutcome.conversation_messages || [],
          altOutcome,
        );
      }
    }),
  );

  return {
    ...cp,
    call_costs: newCosts,
    enforcer_log: newLogs,
    enforcer_seats_used: mergeEnforcerSeatsUsed(cp.enforcer_seats_used, newCosts),
    active_alt_pass: {
      ...active,
      outcomes: updatedOutcomes,
      pending_sb: pendingSb,
      completed_sub_stages: markAltSubStage(active, 'ALT_SENDBACK'),
    },
    stage_cursor: pendingSb.length > 0 ? 'ALT_REREAD_GATE' : 'ALT_FINALIZE',
  };
}

/**
 * Wave A (`v0.13.0`) Granular Stage 17h (`ALT_REREAD_GATE`):
 * Runs Enforcer Reread + Primary Gate on pending alternate Send-Back replies,
 * routing any post-Gate `B7` items to `ALT_LATE_GATE`.
 */
export async function stageAltRereadGate(
  cp: DebateCheckpoint,
  transports: OrchestratorTransports,
): Promise<DebateCheckpoint> {
  const active = cp.active_alt_pass;
  if (!active) {
    return { ...cp, active_alt_pass: null, stage_cursor: postAlternatesNextStage(cp) };
  }
  if (active.completed_sub_stages?.includes('ALT_REREAD_GATE')) {
    return { ...cp, stage_cursor: active.pending_late.length > 0 ? 'ALT_LATE_GATE' : 'ALT_FINALIZE' };
  }
  if (!active.pending_sb.length) {
    return {
      ...cp,
      active_alt_pass: {
        ...active,
        completed_sub_stages: markAltSubStage(active, 'ALT_REREAD_GATE'),
      },
      stage_cursor: 'ALT_FINALIZE',
    };
  }

  const newCosts = [...cp.call_costs];
  const newLogs = [...cp.enforcer_log];
  const pendingBySeat = new Map(active.pending_sb.map(p => [p.seat, p]));
  const pendingLate: PendingLateGateSeat[] = [];

  const updatedOutcomes = await Promise.all(
    active.outcomes.map(async altOutcome => {
      const pending = pendingBySeat.get(altOutcome.seat);
      if (!pending || altOutcome.removed) return altOutcome;
      const rgT0 = Date.now();
      try {
        const rg = await runSeatRereadAndGateFromPending(
          cp,
          altOutcome,
          pending,
          transports,
          'alternate',
          active.stage_name,
        );
        for (const c of rg.costs) newCosts.push(c);
        for (const l of rg.logs) newLogs.push(l);
        if (rg.lateGateItems.length > 0) {
          pendingLate.push({
            seat: altOutcome.seat,
            role: 'alternate',
            stage_prefix: active.stage_name,
            tail: pending.tail,
            late_items: rg.lateGateItems as unknown as Array<Record<string, unknown>>,
          });
        }
        return applyErt386AndCpdSync(
          rg.outcome,
          {
            conceded_links: altOutcome.conceded_links,
            challenger_conceded_links: altOutcome.challenger_conceded_links,
          },
          collectConfirmedCloseForErt(cp),
        );
      } catch (err) {
        collectPartialCosts(err, newCosts);
        const errStr = err instanceof Error ? err.message : String(err);
        logSlotProgress(`${active.stage_name}_GATE`, altOutcome.seat, 'provider_error', Date.now() - rgT0, false, errStr.slice(0, 180));
        return buildAltProviderErrorOutcome(
          { seat: altOutcome.seat, fam: altOutcome.fam, api_model: altOutcome.api_model },
          altOutcome.role,
          'ALT_REREAD_GATE_PROVIDER_ERROR',
          errStr,
          altOutcome.conversation_messages || [],
          altOutcome,
        );
      }
    }),
  );

  return {
    ...cp,
    call_costs: newCosts,
    enforcer_log: newLogs,
    enforcer_seats_used: mergeEnforcerSeatsUsed(cp.enforcer_seats_used, newCosts),
    active_alt_pass: {
      ...active,
      outcomes: updatedOutcomes,
      pending_sb: [],
      pending_late: pendingLate,
      completed_sub_stages: markAltSubStage(active, 'ALT_REREAD_GATE'),
    },
    stage_cursor: pendingLate.length > 0 ? 'ALT_LATE_GATE' : 'ALT_FINALIZE',
  };
}

/**
 * Wave A (`v0.13.0`) Granular Stage 17i (`ALT_LATE_GATE`):
 * Runs conditional Late Gate for alternate seats with post-Gate `B7` items.
 */
export async function stageAltLateGate(
  cp: DebateCheckpoint,
  transports: OrchestratorTransports,
): Promise<DebateCheckpoint> {
  const active = cp.active_alt_pass;
  if (!active) {
    return { ...cp, active_alt_pass: null, stage_cursor: postAlternatesNextStage(cp) };
  }
  if (active.completed_sub_stages?.includes('ALT_LATE_GATE') || !active.pending_late.length) {
    return {
      ...cp,
      active_alt_pass: {
        ...active,
        pending_late: [],
        completed_sub_stages: markAltSubStage(active, 'ALT_LATE_GATE'),
      },
      stage_cursor: 'ALT_FINALIZE',
    };
  }

  const newCosts = [...cp.call_costs];
  const newLogs = [...cp.enforcer_log];
  const lateBySeat = new Map(active.pending_late.map(p => [p.seat, p]));

  const updatedOutcomes = await Promise.all(
    active.outcomes.map(async altOutcome => {
      const pending = lateBySeat.get(altOutcome.seat);
      if (!pending || altOutcome.parse_failed || altOutcome.failed_stage) return altOutcome;
      const lgT0 = Date.now();
      try {
        const lg = await runSeatLateGate(
          cp,
          altOutcome,
          pending.late_items as unknown as GateItemSpec[],
          pending.tail,
          transports,
          'alternate',
          active.stage_name,
        );
        for (const c of lg.costs) newCosts.push(c);
        for (const l of lg.logs) newLogs.push(l);
        return applyErt386AndCpdSync(
          lg.outcome,
          {
            conceded_links: altOutcome.conceded_links,
            challenger_conceded_links: altOutcome.challenger_conceded_links,
          },
          collectConfirmedCloseForErt(cp),
        );
      } catch (err) {
        collectPartialCosts(err, newCosts);
        const errStr = err instanceof Error ? err.message : String(err);
        logSlotProgress(`${active.stage_name}_LATE_GATE`, altOutcome.seat, 'provider_error', Date.now() - lgT0, false, errStr.slice(0, 180));
        return buildAltProviderErrorOutcome(
          { seat: altOutcome.seat, fam: altOutcome.fam, api_model: altOutcome.api_model },
          altOutcome.role,
          'ALT_LATE_GATE_PROVIDER_ERROR',
          errStr,
          altOutcome.conversation_messages || [],
          altOutcome,
        );
      }
    }),
  );

  return {
    ...cp,
    call_costs: newCosts,
    enforcer_log: newLogs,
    enforcer_seats_used: mergeEnforcerSeatsUsed(cp.enforcer_seats_used, newCosts),
    active_alt_pass: {
      ...active,
      outcomes: updatedOutcomes,
      pending_late: [],
      completed_sub_stages: markAltSubStage(active, 'ALT_LATE_GATE'),
    },
    stage_cursor: 'ALT_FINALIZE',
  };
}

/**
 * Wave A (`v0.13.0`) Granular Stage 17j (`ALT_FINALIZE`, deterministic, 0 LLM calls):
 * Commits `active_alt_pass.outcomes` into `alt1/2/3_judgments` (idempotent by seat),
 * clears `active_alt_pass`, increments `pass_count`, and advances to next pass or post-alternates.
 */
export function stageAltFinalize(cp: DebateCheckpoint): DebateCheckpoint {
  const active = cp.active_alt_pass;
  if (!active) {
    return { ...cp, stage_cursor: postAlternatesNextStage(cp) };
  }
  const passNum = active.pass_num;
  const alt3List = cp.alt3_judgments || [];
  const mergeUnique = (prev: JudgeSeatOutcome[], add: JudgeSeatOutcome[]) => {
    const seen = new Set(prev.map(x => x.seat));
    return [...prev, ...add.filter(x => !seen.has(x.seat))];
  };
  const nextAlt1 = passNum === 1 ? mergeUnique(cp.alt1_judgments, active.outcomes) : cp.alt1_judgments;
  const nextAlt2 = passNum === 2 ? mergeUnique(cp.alt2_judgments, active.outcomes) : cp.alt2_judgments;
  const nextAlt3 = passNum === 3 ? mergeUnique(alt3List, active.outcomes) : alt3List;
  const allAfter = [...cp.panel_judgments, ...nextAlt1, ...nextAlt2, ...nextAlt3];
  const totalSeatedAfter = allAfter.filter(j => !j.removed).length;
  const notCountedLayersAfter = allAfter.filter(
    j => isSeatNotCounted(j),
  ).length;
  const maxActivePanelSlotsAfter = Math.max(0, 3 - notCountedLayersAfter);
  const altsSeatedAfter = [...nextAlt1, ...nextAlt2, ...nextAlt3].filter(j => !j.removed).length;
  const nextPassCursor =
    passNum === 1 ? 'ALTERNATE_PASS_2' : passNum === 2 ? 'ALTERNATE_PASS_3' : postAlternatesNextStage(cp);

  logSlotProgress(active.stage_name, 'all', 'done', 0, true, `completed=${active.outcomes.length}`);

  return {
    ...cp,
    alt1_judgments: nextAlt1,
    alt2_judgments: nextAlt2,
    alt3_judgments: nextAlt3,
    active_alt_pass: null,
    panel_meta: {
      ...(cp.panel_meta || {
        prompts_sent: [],
        panel_effective: [],
        panel_expected: [],
        pass_count: 0,
        alt_needed: false,
        panel_failed: null,
        derived_outcome: null,
      }),
      pass_count: (cp.panel_meta?.pass_count || 0) + 1,
    },
    stage_cursor:
      passNum < MAX_ALTERNATE_PASSES && totalSeatedAfter < maxActivePanelSlotsAfter && altsSeatedAfter < 2
        ? nextPassCursor
        : postAlternatesNextStage(cp),
  };
}

/**
 * Compatibility helper for direct unit-test callers of `stageAlternatePass1/2/3`:
 * runs the exact same granular `ALT_ACCEPT -> ... -> ALT_FINALIZE` pipeline to pass completion.
 * Note: `runner.ts` (`stepDebate()`) invokes each `ALT_*` sub-stage as its own checkpointed HTTP step.
 */
async function runAlternatePass(
  cp: DebateCheckpoint,
  transports: OrchestratorTransports,
  passNum: 1 | 2 | 3,
): Promise<DebateCheckpoint> {
  let cur = await stageAltAccept(cp, transports, passNum);
  for (let guard = 0; guard < 12 && cur.active_alt_pass != null; guard++) {
    switch (cur.stage_cursor) {
      case 'ALT_JUDGE':
        cur = await stageAltJudge(cur, transports);
        break;
      case 'ALT_CURE':
        cur = await stageAltCure(cur, transports);
        break;
      case 'ALT_FUM':
        cur = await stageAltFum(cur, transports);
        break;
      case 'ALT_ENFORCE':
        cur = await stageAltEnforce(cur, transports);
        break;
      case 'ALT_SENDBACK':
        cur = await stageAltSendback(cur, transports);
        break;
      case 'ALT_REREAD_GATE':
        cur = await stageAltRereadGate(cur, transports);
        break;
      case 'ALT_LATE_GATE':
        cur = await stageAltLateGate(cur, transports);
        break;
      case 'ALT_FINALIZE':
        cur = stageAltFinalize(cur);
        break;
      default:
        return cur;
    }
  }
  return cur;
}

/**
 * Stage 17 (`ALTERNATE_PASS_1`): unified Pass 1 Alternate cascade (full Lazy Accept / Early Alt Reuse -> Judge -> Cure -> Enforcer -> Send-Back -> Reread -> Gate -> Late Gate).
 */
export async function stageAlternatePass1(
  cp: DebateCheckpoint,
  transports: OrchestratorTransports,
): Promise<DebateCheckpoint> {
  return await runAlternatePass(cp, transports, 1);
}

/**
 * Stage 18 (`ALTERNATE_PASS_2`): unified Pass 2 (R2) Alternate cascade.
 */
export async function stageAlternatePass2(
  cp: DebateCheckpoint,
  transports: OrchestratorTransports,
): Promise<DebateCheckpoint> {
  return await runAlternatePass(cp, transports, 2);
}

/**
 * Stage 18b (`ALTERNATE_PASS_3`): unified Pass 3 Alternate cascade (`__CAP = 3`, Main Rev 49 `Second Alternate?`).
 */
export async function stageAlternatePass3(
  cp: DebateCheckpoint,
  transports: OrchestratorTransports,
): Promise<DebateCheckpoint> {
  return await runAlternatePass(cp, transports, 3);
}

/**
 * Stage 13c (`JUDGE_CONTRADICTION`): runs IMMEDIATELY AFTER `PANEL_JUDGING`/`PANEL_RESERVE_SUB`
 * and BEFORE `PANEL_CURING` & `ENFORCERS` (exact Main Rev 49 ordering!).
 * Extracts judge-reported `CONTRADICTION -- ...` + `QR Merge` `AGREE` pairs, verifies with 2-copy
 * dual-reader consensus (`enforcer` + `enforcer2` or temp `0.6`), feeds confirmed contradictions
 * into `cp.judge_contradiction_confirmed` + re-audits panel judgments for `K-CON`/`pkgKG7`,
 * then advances to `PANEL_CURING`.
 */
export async function stageJudgeContradiction(
  cp: DebateCheckpoint,
  transports?: OrchestratorTransports,
): Promise<DebateCheckpoint> {
  const newCosts = [...cp.call_costs];
  const newLogs = [...cp.enforcer_log];
  const enfChain = resolveEnforcerFailoverChain(cp);
  const primaryEnf = enfChain[0] || cp.seats?.enforcer || null;
  const secondEnf = enfChain[1] || cp.seats?.enforcer2 || null;

  const build = buildJudgeContradictionRequests({
    run_token: cp.run_token,
    rounds: cp.rounds,
    enforcer: primaryEnf ? { api_model: primaryEnf.api_model, fam: primaryEnf.fam, max_tokens: seatMaxTokens(primaryEnf) } : null,
    enforcer2: secondEnf ? { api_model: secondEnf.api_model, fam: secondEnf.fam, max_tokens: seatMaxTokens(secondEnf) } : null,
    panelJudgments: cp.panel_judgments.map(j => ({ seat: j.seat, verdict_raw: j.raw_text })),
    qrQa: (cp.qr_result?.agree_pairs as unknown as Parameters<typeof buildJudgeContradictionRequests>[0]['qrQa']) || undefined,
    preCloseEnforcerRows: (cp.close_enforcer?.rows as unknown as Parameters<typeof buildJudgeContradictionRequests>[0]['preCloseEnforcerRows']) || undefined,
  });

  const waveBjStep2Done =
    isWaveBjLedgerPanel(cp.panel_judgments, cp) &&
    !cp.panel_judgments.some(j => !j.removed && Boolean(j.step2_pending_defects?.length));
  const nextAfterJcc = waveBjStep2Done ? ('ENFORCERS' as const) : ('PANEL_CURING' as const);

  if (build.cec_skip || !transports || build.copies.length === 0) {
    return {
      ...cp,
      contradiction_checked: true,
      stage_cursor: nextAfterJcc,
    };
  }

  const JCC_FOUR_LAYER_APPENDIX =
    '\n\nFOUR-LAYER REASONING REQUIREMENT: Every CONFIRMED or NOT A CONTRADICTION line must carry all four layers in its trailing reason (drawn ONLY from the quoted debate record): ' +
    `[L1] one KJV verse quoted word for word with Book Ch:V | [L2] Hebrew/Greek word (Strong's) and gloss when a word is at issue | [L3] distinct supporting Book Ch:V quoted word for word (at most 6 verses MAX) | [L4] Inference: ${CHAPTER2_LAYER4_RULE_VERBATIM} Layers 1 to 3 are there only to justify Layer 4. Layer 4 does not justify Layer 1. L4 field length MAX is 130 char. ` +
    `${getEffectiveBarredL4PhrasesText()} ([L4]: never restating the evidentiary bar.)`;
  const buildJccCopyMessages = (copySpec: (typeof build.copies)[number], targetSeat: ModelSeatConfig) => {
    const withAppendix = copySpec.messages.map((m, idx) =>
      idx === copySpec.messages.length - 1 && m.role === 'user'
        ? { ...m, content: `${m.content}${JCC_FOUR_LAYER_APPENDIX}${enforcerLinksForm()}` }
        : m,
    );
    return injectEnforcerPostureTurns(
      injectEnforcerFourLayerCoreIntoMessages(withAppendix),
      cp.enforcer_posture_exchanges?.[targetSeat.seat],
    );
  };
  const replies: JudgeContradictionReplyInput[] = await Promise.all(
    build.copies.map(async copySpec => {
      const targetSeat = copySpec.copy === 2 && secondEnf ? secondEnf : primaryEnf!;
      const cacheKey =
        copySpec.copy === 2
          ? `${cp.run_token}:close_enforcer_c2:${targetSeat.seat}`
          : `${cp.run_token}:close_enforcer:${targetSeat.seat}`;
      const copyMsgs = buildJccCopyMessages(copySpec, targetSeat);
      try {
        const res = await transports.llm.call({
          stage: `JUDGE_CONTRADICTION_COPY_${copySpec.copy}`,
          seat: targetSeat.seat,
          fam: targetSeat.fam,
          model: targetSeat.api_model,
          max_tokens: copySpec.max_tokens,
          temperature: copySpec.temperature,
          timeout_ms: PANEL_CALL_TIMEOUT_MS,
          cache_key: cacheKey,
          conv_id: cacheKey,
          messages: copyMsgs,
        });
        newCosts.push(toCallCostEntry(`JUDGE_CONTRADICTION_COPY_${copySpec.copy}`, targetSeat.seat, targetSeat.api_model, res));
        return { copy: copySpec.copy, model: targetSeat.api_model, text: res.text, error: null };
      } catch (err) {
        return {
          copy: copySpec.copy,
          model: targetSeat.api_model,
          text: null,
          error: err instanceof Error ? err.message : String(err),
        };
      }
    }),
  );

  // Wave AA (`OP-ENF-ACK`) + Wave AJ (`W-AJ-8`, `WALL-15609 F1`): check each copy for omitted /
  // ungrounded candidate IDs AND four-layer/cap failures (`checkEnforcerFourLayerSubstance`);
  // run 1 bounded targeted warm-cache retry per copy preserving `JCC_FOUR_LAYER_APPENDIX` + posture turns!
  const jccPreRoundsText = Object.values(cp.rounds || {}).filter(Boolean).join('\n\n');
  const baseJccPreKjv = buildAuditOptsForCheckpoint(cp).kjvMap;
  const preJccKjvMap = await populateMissingEnforcerKjvMap(
    baseJccPreKjv instanceof Map ? baseJccPreKjv : new Map<string, string>(),
    replies.map(r => r.text || '').join('\n'),
    transports,
  );
  const findJccRetryReasons = (txt: string | null): Array<{ id: string; reason: string; verdict?: string }> => {
    if (txt == null) return [];
    const parsedById = new Map<string, { verdict: string; why: string; line: string }>();
    const rx =
      /^[\s>*_-]*CLOSE-CONTRADICTION\s*:\s*\**\s*(X\d+|J\d+|NEW\s*\d*)\s*\**\s*--\s*(DEFENDER|CHALLENGER)\s*--\s*LINK\s*(\d+)\s*--\s*(CONFIRMED|NOT A CONTRADICTION)\s*--\s*EARLIER\s*\[?\s*([CD]R\d)\s*\]?\s*["\u201c](.*?)["\u201d]\s*--\s*CLOSING\s*\[?\s*([CD]R\d)\s*\]?\s*["\u201c](.*?)["\u201d]\s*(?:--\s*(.*?))?[\s*_]*$/i;
    for (const ln of txt.split('\n')) {
      const m = ln.trim().match(rx);
      if (!m) continue;
      const cid = m[1].replace(/\s+/g, '').toUpperCase();
      const why = String(m[9] || '').trim();
      parsedById.set(cid, { verdict: m[4].toUpperCase(), why, line: ln.trim() });
    }
    const out: Array<{ id: string; reason: string; verdict?: string }> = [];
    for (const c of build.cands) {
      const cid = c.id.toUpperCase();
      const hit = parsedById.get(cid);
      if (!hit || hit.why.length < 6 || /^(?:ok|yes|no|none|n\/a|skip|skipped|blank|no\s+answer|-+)$/i.test(hit.why)) {
        out.push({ id: cid, reason: 'omitted or blank statement' });
        continue;
      }
      const chk = checkEnforcerLine(hit.why, 'E-CLOSECON', jccPreRoundsText, preJccKjvMap, {
        verdict: hit.verdict,
        flaggedLine: `${c.earlier_q} || ${c.closing_q}`,
      });
      if (!chk.ok) {
        out.push({ id: cid, reason: chk.reason, ...(chk.linksOnly ? { verdict: hit.verdict } : {}) });
      }
    }
    return out;
  };

  const finalReplies: JudgeContradictionReplyInput[] = await Promise.all(
    replies.map(async rep => {
      if (rep.error || rep.text == null) return rep;
      const retryItems = findJccRetryReasons(rep.text);
      if (retryItems.length === 0) return rep;
      const copySpec = build.copies.find(c => c.copy === rep.copy);
      if (!copySpec) return rep;
      const targetSeat = rep.copy === 2 && secondEnf ? secondEnf : primaryEnf!;
      const cacheKey =
        rep.copy === 2
          ? `${cp.run_token}:close_enforcer_c2:${targetSeat.seat}`
          : `${cp.run_token}:close_enforcer:${targetSeat.seat}`;
      const baseCopyMsgs = buildJccCopyMessages(copySpec, targetSeat);
      const retryMsgs = [
        ...baseCopyMsgs,
        { role: 'assistant' as const, content: rep.text },
        {
          role: 'user' as const,
          content:
            `MANDATORY ACKNOWLEDGMENT / MECHANICAL FORMAT RETRY (OP-ENF-ACK / WALL-15609 F1): Fix these violations. Do not change a grade over a length or verse-count cap. Fix ONLY the missing or four-layer/cap error(s) below while keeping your substantive CONFIRMED / NOT A CONTRADICTION ruling unchanged. ` +
            `Answer EVERY listed candidate ID in exact CLOSE-CONTRADICTION four-layer form ([L1] one KJV verse quoted verbatim | ${readersLayersRuleEnabled() ? ENFORCER_L2_SPEC_LINE : "[L2] Hebrew/Greek & Strong's when at issue"} | ${L3_MAX_VERSES_RULE}${enforcerLinksRetryClause()} | ${L4_MAX_CHARS_RULE}; never NO ANSWER):\n\n` +
            retryItems.map(it => `- ${it.id}: ${it.reason}`).join('\n'),
        },
      ];
      try {
        const retryRes = await transports.llm.call({
          stage: `JUDGE_CONTRADICTION_COPY_${rep.copy}_RETRY`,
          seat: targetSeat.seat,
          fam: targetSeat.fam,
          model: targetSeat.api_model,
          max_tokens: copySpec.max_tokens,
          temperature: copySpec.temperature,
          timeout_ms: PANEL_CALL_TIMEOUT_MS,
          cache_key: cacheKey,
          conv_id: cacheKey,
          messages: retryMsgs,
        });
        newCosts.push(
          toCallCostEntry(`JUDGE_CONTRADICTION_COPY_${rep.copy}_RETRY`, targetSeat.seat, targetSeat.api_model, retryRes),
        );
        // Replace superseded CLOSE-CONTRADICTION lines for any candidate ID re-answered in retryRes
        // so retried IDs NEVER emit duplicate `enforcer_log` rows (`CLN-WAC3-1` / `WALL-15609 F1`).
        const retryLineIdRx = /^[\s>*_-]*CLOSE-CONTRADICTION\s*:\s*\**\s*(X\d+|J\d+|NEW\s*\d*)\s*\**\s*--/i;
        const retriedIds = new Set<string>();
        // Where only a link was missing, a second reply that changes the verdict is not taken.
        const retryText = String(retryRes.text || '')
          .split('\n')
          .filter(rl => {
            const rm = rl.trim().match(retryLineIdRx);
            if (!rm) return true;
            const id = rm[1].replace(/\s+/g, '').toUpperCase();
            const first = retryItems.find(it => it.id === id)?.verdict;
            if (first && !new RegExp(`--\\s*LINK\\s*\\d+\\s*--\\s*${first}\\s*--`, 'i').test(rl)) return false;
            retriedIds.add(id);
            return true;
          })
          .join('\n');
        const keptOrigLines = String(rep.text || '')
          .split('\n')
          .filter(ln => {
            const om = ln.trim().match(retryLineIdRx);
            return !om || !retriedIds.has(om[1].replace(/\s+/g, '').toUpperCase());
          });
        return { ...rep, text: `${keptOrigLines.join('\n')}\n${retryText}`.trim() };
      } catch {
        return rep;
      }
    }),
  );

  const rec = recordJudgeContradictionResults(build, cp.rounds, finalReplies);
  // Wave AC v3.1 (`CLN-WAC3-1`, `WALL-15510/15514`): mirror `stagePrePanelCloseChal`'s
  // `applyCloseFourLayerGate` so BOTH `CONFIRMED` and non-deterministic `NOT A CONTRADICTION`
  // JCC rows are gated cleanly with `cure_status: 'HELD'` (zero un-held duplicate rows).
  const jccRoundsText = Object.values(cp.rounds || {}).filter(Boolean).join('\n\n');
  const baseJccKjv = buildAuditOptsForCheckpoint(cp).kjvMap;
  const jccReplyBlob = finalReplies.map(r => r.text || '').join('\n');
  const jccKjvMap = await populateMissingEnforcerKjvMap(
    baseJccKjv instanceof Map ? baseJccKjv : new Map<string, string>(),
    jccReplyBlob,
    transports,
  );
  const DET_JCC_REJ_RE = /\((?:ovsGov:|Check [ABC]:|__occ:|BUG-TS9-ECLOSECON-GAP:|already stated in )/i;
  const verifiedJccConfirmed: Array<Record<string, unknown>> = [];
  const heldJccByItem = new Map<string, string>();
  for (const c of rec.cec.confirmed) {
    const chk = checkEnforcerLine(
      String(c.why || ''),
      'E-CLOSECON',
      jccRoundsText,
      jccKjvMap,
      { verdict: 'CONFIRMED', flaggedLine: `${c.earlier_q || ''} | ${c.closing_q || ''}` },
    );
    if (chk.ok) {
      verifiedJccConfirmed.push(c as unknown as Record<string, unknown>);
    } else {
      const heldWhy = `ENFORCER HELD (E-4L JCC): ${chk.reason} -- ${String(c.why || '')}`;
      heldJccByItem.set(`${String(c.side || '').toUpperCase()}|${String(c.id || '').toUpperCase()}|${String(c.link || '')}`, heldWhy);
      heldJccByItem.set(`${String(c.id || '').toUpperCase()}`, heldWhy);
    }
  }
  const matchedHeldKeys = new Set<string>();
  for (const row of rec.cec_log) {
    const rawReason = String(row.cure_reason || '');
    const itemStr = String(row.item || 'JCC');
    const itemIdM = itemStr.match(/\b(J\d+|X\d+|NEW\d+)\b/i);
    const heldFromConf =
      (itemIdM && heldJccByItem.get(itemIdM[1].toUpperCase())) ||
      [...heldJccByItem.entries()].find(([k]) => k.includes('|') && itemStr.toUpperCase().includes(k.split('|')[1]))?.[1] ||
      null;
    let finalStatus: string | null = row.cure_status || null;
    let finalReason = rawReason;
    if (heldFromConf) {
      finalStatus = 'HELD';
      finalReason = heldFromConf;
      if (itemIdM) matchedHeldKeys.add(itemIdM[1].toUpperCase());
    } else {
      const isNotCon = /\bNOT\s+A\s+CONTRADICTION\b/i.test(rawReason) || /\bNOT\s+A\s+CONTRADICTION\b/i.test(String(row.response_line || ''));
      const isConf = /\bCONFIRMED\b/i.test(rawReason) || /\bCONFIRMED\b/i.test(String(row.response_line || ''));
      if (isNotCon && !DET_JCC_REJ_RE.test(rawReason)) {
        const chk = checkEnforcerLine(
          rawReason,
          'E-CLOSECON',
          jccRoundsText,
          jccKjvMap,
          { verdict: 'NOT A CONTRADICTION', flaggedLine: String(row.flagged_line || '') },
        );
        if (!chk.ok) {
          finalStatus = 'HELD';
          finalReason = `ENFORCER HELD (E-4L JCC): ${chk.reason} -- ${rawReason}`;
        }
      } else if (isConf) {
        const chk = checkEnforcerLine(
          rawReason,
          'E-CLOSECON',
          jccRoundsText,
          jccKjvMap,
          { verdict: 'CONFIRMED', flaggedLine: String(row.flagged_line || '') },
        );
        if (!chk.ok) {
          finalStatus = 'HELD';
          finalReason = `ENFORCER HELD (E-4L JCC): ${chk.reason} -- ${rawReason}`;
        }
      }
    }
    newLogs.push({
      run_token: cp.run_token,
      seat: String(row.seat || 'panel'),
      seat_role: 'panel',
      judge_model: row.judge_model || null,
      kind: 'enforcer_check',
      rule: String(row.rule || 'E-CLOSECON'),
      item: itemStr,
      flagged_line: row.flagged_line || null,
      prompt_sent: row.prompt_sent || null,
      ...(row.prompt_sent_full_md5 ? { prompt_sent_full_md5: row.prompt_sent_full_md5 } : {}),
      full_reply: row.full_reply || null,
      ...(row.full_reply_full_md5 ? { full_reply_full_md5: row.full_reply_full_md5 } : {}),
      response_line: row.response_line || null,
      reply_error: row.reply_error || null,
      cure_status: finalStatus,
      cure_reason: finalReason,
      at: row.at || new Date().toISOString(),
    });
  }
  for (const c of rec.cec.confirmed) {
    const idKey = String(c.id || '').toUpperCase();
    const heldWhy = heldJccByItem.get(idKey);
    if (heldWhy && !matchedHeldKeys.has(idKey)) {
      newLogs.push({
        run_token: cp.run_token,
        seat: 'panel',
        seat_role: 'panel',
        judge_model: primaryEnf?.api_model || null,
        kind: 'enforcer_check',
        rule: 'E-CLOSECON',
        item: `${c.side} ${c.id} LINK ${c.link}`,
        flagged_line: `${c.earlier_q || ''} / ${c.closing_q || ''}`,
        cure_status: 'HELD',
        cure_reason: heldWhy,
        at: new Date().toISOString(),
      });
    }
  }

  const confirmedList = [
    ...(cp.judge_contradiction_confirmed || []),
    ...verifiedJccConfirmed,
  ];

  // If new closing contradictions were confirmed, re-run legacy panel payload audit (Wave BJ ledgers advance straight to ENFORCERS)
  const nextCpBase: DebateCheckpoint = {
    ...cp,
    judge_contradiction_confirmed: confirmedList,
    contradiction_checked: true,
    enforcer_log: newLogs,
    call_costs: newCosts,
    enforcer_seats_used: mergeEnforcerSeatsUsed(cp.enforcer_seats_used, newCosts),
    stage_cursor: nextAfterJcc,
  };
  if (verifiedJccConfirmed.length > 0 && !waveBjStep2Done) {
    const auditOpts = buildAuditOptsForCheckpoint(nextCpBase);
    nextCpBase.panel_judgments = nextCpBase.panel_judgments.map(j =>
      runPanelPayloadsForSeat(j, nextCpBase.rounds, auditOpts).outcome,
    );
  }
  return nextCpBase;
}

/**
 * Stage 19b (`FACTUAL_APPEAL`): Bounded Symmetric Factual Appeal (`v0.8.4`).
 */
export async function stageFactualAppeal(
  cp: DebateCheckpoint,
  transports: OrchestratorTransports,
): Promise<DebateCheckpoint> {
  if (!cp.flags.enableFactualAppeal) {
    return {
      ...cp,
      stage_cursor: 'SCORE_PANEL',
    };
  }

  const explicitMap = cp.request.factual_appeal_claims || {};
  const autoDetect = cp.request.auto_detect_factual_appeals !== false;
  const newCosts = [...cp.call_costs];
  const appealResults: JudgeFactualAppealResult[] = [];

  async function processList(list: JudgeSeatOutcome[]): Promise<JudgeSeatOutcome[]> {
    return await Promise.all(
      list.map(async outcome => {
        if (outcome.removed) return outcome;

        const seatClaims: FactualAppealClaim[] = [
          ...(explicitMap['*'] || []),
          ...(explicitMap[outcome.seat] || []),
        ];
        if (autoDetect) {
          const autoClaims = detectDeterministicContradictionClaims(outcome);
          for (const ac of autoClaims) {
            const dup = seatClaims.some(
              c => c.error_class === ac.error_class && c.judge_excerpt === ac.judge_excerpt,
            );
            if (!dup) seatClaims.push(ac);
          }
        }

        const preFilter = verifyFactualAppealClaims(outcome, cp.rounds, seatClaims);
        if (!preFilter.should_call_judge) {
          const snap = {
            framework_verdict: outcome.framework_verdict,
            defense_standing: outcome.defense_standing,
            challenge_standing: outcome.challenge_standing,
            conceded_links: outcome.conceded_links,
            challenger_conceded_links: outcome.challenger_conceded_links,
          };
          appealResults.push({
            seat: outcome.seat,
            pre_filter: preFilter,
            llm_called: false,
            rulings: [],
            upheld_count: 0,
            changed_verdict: false,
            before: snap,
            after: snap,
          });
          return outcome;
        }

        const promptMessages = buildFactualAppealPrompt(cp.request.topic, preFilter);
        const cacheKey = `${cp.run_token}:appeal:${outcome.seat}`;
        const res = await transports.llm.call({
          stage: 'FACTUAL_APPEAL',
          seat: outcome.seat,
          fam: outcome.fam,
          model: outcome.api_model,
          max_tokens: seatMaxTokens(findSeatConfig(cp, outcome.seat)),
          cache_key: cacheKey,
          conv_id: cacheKey,
          messages: promptMessages,
        });
        newCosts.push(toCallCostEntry('FACTUAL_APPEAL', outcome.seat, outcome.api_model, res));
        const baseAppealKjv = buildAuditOptsForCheckpoint(cp).kjvMap;
        const appealKjvMap = await populateMissingEnforcerKjvMap(
          baseAppealKjv instanceof Map ? baseAppealKjv : new Map<string, string>(),
          res.text,
          transports,
        );
        const appealRoundsText = Object.values(cp.rounds || {}).filter(Boolean).join('\n\n');
        const applied = applyFactualAppealResponse(outcome, preFilter, res.text, proofText =>
          checkEnforcerFourLayerSubstance(proofText, 'E-GATE', appealRoundsText, appealKjvMap, {
            verdict: 'CHANGE',
          }),
        );
        appealResults.push(applied.result);
        return applied.updated;
      }),
    );
  }

  const [panelUpdated, alt1Updated, alt2Updated, alt3Updated] = await Promise.all([
    processList(cp.panel_judgments),
    processList(cp.alt1_judgments),
    processList(cp.alt2_judgments),
    processList(cp.alt3_judgments || []),
  ]);

  return {
    ...cp,
    panel_judgments: panelUpdated,
    alt1_judgments: alt1Updated,
    alt2_judgments: alt2Updated,
    alt3_judgments: alt3Updated,
    factual_appeal_results: appealResults,
    call_costs: newCosts,
    stage_cursor: 'SCORE_PANEL',
  };
}

/**
 * Stage 20 (`SCORE_PANEL`): runs `runAlternateMerge` (conceded_split + enforcer_log >=2000c dedup +
 * panel_effective / drv_removed across Panel + Alt 1..3) and scores all seated judgments via `runScorePanel`.
 */
export function stageScorePanel(cp: DebateCheckpoint): DebateCheckpoint {
  // Wave B (`BUG-TS4-4`): idempotent final `ert386` sweep across ALL non-removed judgments
  // (covering 0-sendback seats, post-Gate, and post-Late-Gate seats identically) so every
  // stored `verdict_raw` carries `[AUDIT v61: ENGINE RESULT ... WORD: ...; END]`.
  const confirmedClose = collectConfirmedCloseForErt(cp);
  const sweepErt = (list: JudgeSeatOutcome[]): JudgeSeatOutcome[] =>
    (list || []).map(j => {
      if (j.removed) return j;
      if (j.derived_outcome || parseLedgerDetailLine(j.raw_text)) {
        return j;
      }
      // Wave AS (`WALL-15804`): retired count-only Commitment 15 keystone rewrite sweep;
      // keep idempotent final `ert386` + CPD sync cleanly across all non-removed seats.
      return applyErt386AndCpdSync(j, null, confirmedClose);
    });
  const panelSwept = sweepErt(cp.panel_judgments);
  const alt1Swept = sweepErt(cp.alt1_judgments);
  const alt2Swept = sweepErt(cp.alt2_judgments);
  const alt3Swept = sweepErt(cp.alt3_judgments || []);
  const existingLogs = cp.enforcer_log || [];
  const narrowingLogs = [
    ...buildNarrowingCapAuditLogs(cp.run_token, panelSwept, 'panel', existingLogs),
    ...buildNarrowingCapAuditLogs(
      cp.run_token,
      [...alt1Swept, ...alt2Swept, ...alt3Swept],
      'alternate',
      existingLogs,
    ),
  ];
  const merged = runAlternateMerge(
    panelSwept,
    alt1Swept,
    alt2Swept,
    [...existingLogs, ...narrowingLogs],
    alt3Swept,
  );
  const allJudgments = [
    ...panelSwept,
    ...alt1Swept,
    ...alt2Swept,
    ...alt3Swept,
  ];
  const cfoSides = [
    ...new Set(
      confirmedClose
        .map(x => String(x?.side || '').trim().toUpperCase())
        .filter(s => s === 'DEFENDER' || s === 'CHALLENGER'),
    ),
  ];
  const score = runScorePanel({
    run_token: cp.run_token,
    expected_panel_size: panelSwept.length || 3,
    cfo_sides: cfoSides,
    citation_check: cp.grounding_full?.citation_check || null,
    judgments: allJudgments.map(j => ({
      seat: j.seat,
      framework_verdict: j.framework_verdict,
      defense_standing: j.defense_standing,
      challenge_standing: j.challenge_standing,
      conceded_links: j.conceded_links,
      challenger_conceded_links: j.challenger_conceded_links,
      engine_result_word: j.engine_result_word,
      raw_text: j.raw_text,
      removed: j.removed,
      ...(j.not_counted_missing_layers === true ? { not_counted_missing_layers: true } : {}),
      ...(j.not_counted_unfinished_sheet === true ? { not_counted_unfinished_sheet: true } : {}),
    })),
  });
  const standingRuleNote = REV49_ASK517_STANDING_RULE;
  // Wave BH (`BUG-TS56-2` / `Ruling 176` / `Ruling 179`): post-recompute Dual-SELF-SUPPORTED (0 vs 0)
  // ringed alarm reusing `hasDualSelfSupportedStanding` AFTER Send-Back/Gate/pkgRCD (store verdict
  // normally, never discard). Emits deterministic `K-DSS` `RECORD-ONLY` log rows per affected seat
  // and appends `[AUDIT: RULING 176 ALARM ...]` into `enforcer_state.review_notes`.
  const postDssLogs: EnforcerLogEntry[] = [];
  const postDssNotes: string[] = [];
  const dualSeats = merged.seated.filter(j =>
    hasDualSelfSupportedStanding(j.raw_text, j.defense_standing, j.challenge_standing),
  );
  const majStand = merged.seated.length >= 2 ? Math.floor(merged.seated.length / 2) + 1 : 2;
  const defSelfCnt = merged.seated.filter(j => {
    const ds = String(j.defense_standing || '').trim().toUpperCase();
    return ds === 'SELF-SUPPORTED' || ds === 'UNBROKEN' || ds === 'UNPROVEN';
  }).length;
  const chalSelfCnt = merged.seated.filter(j => {
    const cs = String(j.challenge_standing || '').trim().toUpperCase();
    return cs === 'SELF-SUPPORTED' || cs === 'UNBROKEN' || cs === 'UNPROVEN';
  }).length;
  const panelAggDual =
    merged.seated.length >= 2 && defSelfCnt >= majStand && chalSelfCnt >= majStand;
  const nowIsoDss = new Date().toISOString();
  const seatTrails: string[] = [];
  for (const j of dualSeats) {
    const trail = buildRuling176SeatTrail(j, merged.deduped_enforcer_log);
    seatTrails.push(trail);
    const alreadyLogged = merged.deduped_enforcer_log.some(
      l =>
        l.seat === j.seat &&
        String(l.rule || '').toUpperCase() === 'K-DSS' &&
        String(l.item || '') === 'RULING-176-POST-RECOMPUTE',
    );
    if (!alreadyLogged) {
      const defSt = String(j.defense_standing || '').trim().toUpperCase() || 'NOT STORED';
      const chalSt = String(j.challenge_standing || '').trim().toUpperCase() || 'NOT STORED';
      postDssLogs.push({
        run_token: cp.run_token,
        seat: j.seat,
        seat_role: j.role === 'panel' || j.role === 'reserve' ? 'panel' : 'alternate',
        judge_model: j.api_model,
        kind: 'enforcer_check',
        rule: 'K-DSS',
        item: 'RULING-176-POST-RECOMPUTE',
        flagged_line: `DEFENSE STANDING: ${defSt} (${j.conceded_links}) | CHALLENGE STANDING: ${chalSt} (${j.challenger_conceded_links})`,
        cure_status: 'RECORD-ONLY',
        cure_reason: `RULING 176 ALARM (post-recompute): 0 vs 0 (DEFENSE ${defSt} / CHALLENGE ${chalSt}) -- ${trail}`,
        at: nowIsoDss,
      });
    }
  }
  if (dualSeats.length > 0 || panelAggDual) {
    const seatNames = (dualSeats.length > 0 ? dualSeats : merged.seated).map(j => j.seat).join(', ');
    const trailSummary =
      seatTrails.length > 0
        ? seatTrails.join(' ; ')
        : merged.seated.map(j => buildRuling176SeatTrail(j, merged.deduped_enforcer_log)).join(' ; ');
    const alarmNote = `[AUDIT: RULING 176 ALARM -- 0 vs 0 (0 FAILED vs 0 FAILED) on ${seatNames}; ${trailSummary}]`;
    const prevNotes = cp.enforcer_state?.review_notes || [];
    if (!prevNotes.some(n => n.startsWith('[AUDIT: RULING 176 ALARM --'))) {
      postDssNotes.push(alarmNote);
    }
  }
  return {
    ...cp,
    panel_judgments: panelSwept,
    alt1_judgments: alt1Swept,
    alt2_judgments: alt2Swept,
    alt3_judgments: alt3Swept,
    enforcer_seats_used: mergeEnforcerSeatsUsed(cp.enforcer_seats_used, cp.call_costs),
    enforcer_log: [...merged.deduped_enforcer_log, ...postDssLogs],
    enforcer_state: {
      ...(cp.enforcer_state || {
        cec_log: [],
        jcc_log: [],
        acx_log: [],
        press_checks: [],
        m524_vq: [],
        sb_items: [],
        alt_tried: [],
        drv_removed: [],
        review_notes: [],
      }),
      drv_removed: merged.drv_removed_payload,
      review_notes: [
        ...(cp.enforcer_state?.review_notes || []),
        ...(merged.seated.some(
          j =>
            (j.conceded_links === 0 &&
              j.defense_standing !== 'SELF-SUPPORTED' &&
              j.defense_standing !== 'UNBROKEN' &&
              j.defense_standing !== 'UNPROVEN') ||
            (j.challenger_conceded_links === 0 &&
              j.challenge_standing !== 'SELF-SUPPORTED' &&
              j.challenge_standing !== 'UNBROKEN' &&
              j.challenge_standing !== 'UNPROVEN'),
        )
          ? [`ASK 517 standing rule check: ${standingRuleNote}`]
          : []),
        ...postDssNotes,
      ],
    },
    panel_meta: {
      ...(cp.panel_meta || {}),
      panel_effective: merged.panel_effective,
    },
    score_result: score,
    stage_cursor: 'PANEL_EXIT_INTERVIEW',
  };
}

/**
 * Commit 7 (`exit_interview_w1_d3.md` git `a58c6ab09` + W4 `WALL-17520 #4`):
 * Post-verdict Exit Interview running after final votes/violations are stored (`SCORE_PANEL`)
 * and before report persistence (`PERSIST_AND_DRIVE`).
 * - On by default (no switch).
 * - Never alters any vote, grade, standing, count, or result.
 * - Never throws or blocks report persistence on model/provider failure.
 */
export async function stagePanelExitInterview(
  cp: DebateCheckpoint,
  transports: OrchestratorTransports,
): Promise<DebateCheckpoint> {
  const nowIso = new Date().toISOString();
  const stageWarnings: string[] = [];
  const withStageWarnings = (
    baseCp: DebateCheckpoint,
    extraWarnings: string[],
  ): DebateCheckpoint => {
    if (extraWarnings.length === 0) return baseCp;
    return {
      ...baseCp,
      warnings: [...(baseCp.warnings || []), ...extraWarnings],
      ...(baseCp.bad_testimony_dashboard
        ? {
            bad_testimony_dashboard: {
              ...baseCp.bad_testimony_dashboard,
              warnings: [...(baseCp.bad_testimony_dashboard.warnings || []), ...extraWarnings],
            },
          }
        : {}),
    };
  };

  try {
    const merged = runAlternateMerge(
      cp.panel_judgments || [],
      cp.alt1_judgments || [],
      cp.alt2_judgments || [],
      cp.enforcer_log || [],
      cp.alt3_judgments || [],
    );

    const selection = selectExitInterviewJudges({
      topic: cp.request.topic,
      defenderProfile: cp.request.defender.profile,
      challengerProfile: cp.request.challenger.profile,
      rounds: (cp.rounds || {}) as Record<string, string | undefined>,
      seatedOutcomes: merged.seated,
    });

    if (!selection.shouldRun || !transports?.llm) {
      const summary: DebateExitInterviewSummary = {
        status: selection.summaryStatus,
        notice: selection.notice,
        target_side: selection.targetSide,
        ...(selection.positionReadReason ? { position_read_reason: selection.positionReadReason } : {}),
        asked_seats: [],
        at: nowIso,
      };
      return {
        ...cp,
        exit_interview: summary,
        stage_cursor: 'PERSIST_AND_DRIVE',
      };
    }

    // 1. Hydrate the 6 verses live from `kjv_verses` (NEVER hardcoded into runtime code).
    // F-4 (`WALL-17572`): if ANY of the 6 verses cannot be read, ask NO judge, print
    // `NO INTERVIEW: THE VERSES COULD NOT BE READ`, and store a warning.
    const kjvMap = new Map<string, string>();
    for (const sheetRows of Object.values(cp.verse_sheets || {})) {
      if (!Array.isArray(sheetRows)) continue;
      for (const row of sheetRows) {
        if (row && row.book && row.chapter != null && row.verse != null && row.text) {
          const k = `${String(row.book).trim()} ${row.chapter}:${row.verse}`.toLowerCase();
          if (!kjvMap.has(k)) kjvMap.set(k, String(row.text).trim());
        }
      }
    }
    if (transports.db?.readVersesByRefs) {
      try {
        const liveRows = await transports.db.readVersesByRefs([...EXIT_INTERVIEW_VERSE_REFS]);
        for (const row of liveRows || []) {
          if (row && row.book && row.chapter != null && row.verse != null && row.text) {
            const k = `${String(row.book).trim()} ${row.chapter}:${row.verse}`.toLowerCase();
            kjvMap.set(k, String(row.text).trim());
          }
        }
      } catch (vErr) {
        const vMsg = vErr instanceof Error ? vErr.message : String(vErr);
        stageWarnings.push(`EXIT INTERVIEW VERSE READ FAILED: ${vMsg.slice(0, 200)}`);
      }
    }
    const missingKjvRefs = EXIT_INTERVIEW_VERSE_REFS.filter(
      ref => !String(kjvMap.get(verseRefKey(ref)) || '').trim(),
    );
    if (missingKjvRefs.length > 0) {
      stageWarnings.push(
        `EXIT INTERVIEW SKIPPED (F-4): could not read KJV text for ${missingKjvRefs.map(verseRefLabel).join(', ')}.`,
      );
      const summary: DebateExitInterviewSummary = {
        status: 'NO_INTERVIEW_VERSES_UNREADABLE',
        notice: NO_INTERVIEW_VERSES_UNREADABLE_NOTICE,
        target_side: selection.targetSide,
        ...(selection.positionReadReason ? { position_read_reason: selection.positionReadReason } : {}),
        asked_seats: [],
        warnings: stageWarnings,
        at: nowIso,
      };
      return {
        ...withStageWarnings(cp, stageWarnings),
        exit_interview: summary,
        stage_cursor: 'PERSIST_AND_DRIVE',
      };
    }

    // 2. F-1 + W3 `WALL-17569 #2` (Draft 4 Section 3): ALWAYS print `{words}` from the word
    //    table (`original_words` + `lexicon_words`, G1537 kept). Fall back to the stored sheet
    //    ONLY when the word-table read fails, with a stored warning naming the verse.
    const wordsByKey = new Map<string, string[]>();
    let owRows: Array<Record<string, unknown>> = [];
    let lxRows: Array<Record<string, unknown>> = [];
    let wordTableError: string | null = null;
    if (transports.db?.readOriginalWords) {
      try {
        owRows = (await transports.db.readOriginalWords([...EXIT_INTERVIEW_VERSE_REFS])) || [];
        const strongsSet = new Set<string>(EXIT_INTERVIEW_KEEP_STRONGS);
        for (const w of owRows) {
          const sn = String(w?.strongs_number || '').trim().toUpperCase().replace(/^([GH])0+(\d+)$/, '$1$2');
          if (/^[GH]\d{1,5}$/.test(sn)) strongsSet.add(sn);
        }
        if (strongsSet.size > 0 && transports.db.readLexiconWords) {
          lxRows = (await transports.db.readLexiconWords([...strongsSet])) || [];
        }
      } catch (wErr) {
        wordTableError = wErr instanceof Error ? wErr.message : String(wErr);
      }
    } else {
      wordTableError = 'readOriginalWords transport unavailable';
    }

    for (const ref of EXIT_INTERVIEW_VERSE_REFS) {
      const k = verseRefKey(ref);
      const fromTable = wordTableError
        ? []
        : formatFallbackVerseWordLines(ref, owRows, lxRows, EXIT_INTERVIEW_KEEP_STRONGS);
      if (fromTable.length > 0) {
        wordsByKey.set(k, fromTable);
      } else {
        const storedLines = extractStoredVerseWordLines(ref, cp.l2_sheets);
        wordsByKey.set(k, storedLines);
        stageWarnings.push(
          `EXIT INTERVIEW WORD TABLE FALLBACK (${verseRefLabel(ref)}): ${
            wordTableError ? wordTableError.slice(0, 160) : 'word table returned 0 rows'
          }; ${storedLines.length > 0 ? 'used stored sheet' : 'no stored sheet rows available'}.`,
        );
      }
    }

    const roundsRec = (cp.rounds || {}) as Record<string, string | undefined>;
    const verseBlocks: ExitInterviewVerseBlock[] = EXIT_INTERVIEW_VERSE_REFS.map(ref => {
      const k = verseRefKey(ref);
      const kjvText = String(kjvMap.get(k) || '').trim();
      const wordLines = wordsByKey.get(k) || [];
      const wordsText =
        wordLines.length > 0 ? wordLines.join('\n') : `${verseRefLabel(ref)} -- (no Hebrew/Greek rows loaded)`;
      const roundsText = findVerseQuotedRounds(ref, roundsRec);
      return {
        ref,
        refLabel: verseRefLabel(ref),
        kjvText,
        wordsText,
        roundsText,
      };
    });
    const allowedVerseKjvMap = new Map<string, string>(
      verseBlocks.map(v => [verseRefKey(v.ref), v.kjvText]),
    );

    const stepDeadlineMs = Date.now() + 700_000;
    const addedCosts: CallCostEntry[] = [];
    const resultsBySeat = new Map<
      string,
      { record: JudgeExitInterviewRecord; threadAfter: Array<{ role: string; content: string }> }
    >();

    await Promise.all(
      selection.targets.map(async ({ outcome: j, voteSide }) => {
        const prompt = buildExitInterviewPrompt({ voteSide, verses: verseBlocks });
        const baseThread: Array<{ role: string; content: string }> =
          Array.isArray(j.conversation_messages) && j.conversation_messages.length > 0
            ? [...j.conversation_messages]
            : // The thread was not kept: the judge's own first messages, its system message with them (L9-5, Wall 19767 D).
              [...buildSeatJudgeMessages(cp, j.seat), { role: 'assistant', content: String(j.raw_text || '') }];
        const firstMessages: Array<{ role: string; content: string }> = [
          ...baseThread,
          { role: 'user', content: prompt },
        ];
        const seatCfg = findSeatConfig(cp, j.seat);
        const maxTokens = seatMaxTokens(seatCfg);
        const timeoutMs = PANEL_PRIMARY_CALL_TIMEOUT_MS;
        const judgeCacheKey = `${cp.run_token}:judge:${j.seat}`;

        const t0 = Date.now();
        let firstRaw = '';
        let retryRaw: string | null = null;
        let finishReason: string | null = null;
        let promptTok = 0;
        let compTok = 0;
        let retried = false;
        let threadAfter = firstMessages;
        let finalRecord: JudgeExitInterviewRecord;

        const t1 = Date.now();
        try {
          const res1 = await transports.llm.call({
            stage: 'PANEL_EXIT_INTERVIEW',
            seat: j.seat,
            fam: j.fam,
            model: j.api_model,
            max_tokens: maxTokens,
            timeout_ms: timeoutMs,
            stepDeadlineMs: stepDeadlineMs - 5_000,
            cache_key: judgeCacheKey,
            conv_id: judgeCacheKey,
            messages: firstMessages,
          });
          addedCosts.push(toCallCostEntry('PANEL_EXIT_INTERVIEW', j.seat, j.api_model, res1));
          firstRaw = String(res1.text || '');
          finishReason = res1.finish_reason ?? res1.normalized_finish_reason ?? null;
          promptTok += Number(res1.prompt_tokens || 0);
          compTok += Number(res1.completion_tokens || 0);
          threadAfter = [...firstMessages, { role: 'assistant', content: firstRaw }];

          let val = parseAndValidateExitInterviewReply(firstRaw, finishReason, allowedVerseKjvMap);

          // Retry ONCE if cut, unparseable, or missing required layers/questions (Section 2.3 & 3a).
          if (!val.ok && stepDeadlineMs - Date.now() >= 25_000) {
            retried = true;
            const retryPrompt = buildExitInterviewRetryPrompt(val.defects);
            const retryMessages: Array<{ role: string; content: string }> = [
              ...threadAfter,
              { role: 'user', content: retryPrompt },
            ];
            const t2 = Date.now();
            try {
              const res2 = await transports.llm.call({
                stage: 'PANEL_EXIT_INTERVIEW_RETRY',
                seat: j.seat,
                fam: j.fam,
                model: j.api_model,
                max_tokens: maxTokens,
                timeout_ms: timeoutMs,
                stepDeadlineMs: stepDeadlineMs - 5_000,
                cache_key: judgeCacheKey,
                conv_id: judgeCacheKey,
                messages: retryMessages,
              });
              addedCosts.push(toCallCostEntry('PANEL_EXIT_INTERVIEW_RETRY', j.seat, j.api_model, res2));
              retryRaw = String(res2.text || '');
              const fr2 = res2.finish_reason ?? res2.normalized_finish_reason ?? null;
              finishReason = fr2;
              promptTok += Number(res2.prompt_tokens || 0);
              compTok += Number(res2.completion_tokens || 0);
              threadAfter = [...retryMessages, { role: 'assistant', content: retryRaw }];

              const val2 = parseAndValidateExitInterviewReply(retryRaw, fr2, allowedVerseKjvMap);
              if (val2.ok || val2.answers.length >= val.answers.length) {
                val = val2;
              }
            } catch (retryErr) {
              const rMsg = retryErr instanceof Error ? retryErr.message : String(retryErr);
              addedCosts.push(
                toFailedCallCostEntry('PANEL_EXIT_INTERVIEW_RETRY', j.seat, j.api_model, Date.now() - t2, rMsg),
              );
              val = {
                ...val,
                reason: `${val.reason || 'incomplete'}; retry failed: ${rMsg.slice(0, 200)}`,
              };
            }
          }

          finalRecord = {
            seat: j.seat,
            api_model: j.api_model,
            vote_side: voteSide,
            status: val.status,
            reason: val.reason,
            prompt_sent: prompt,
            raw_reply: firstRaw,
            ...(retryRaw !== null ? { retry_raw_reply: retryRaw } : {}),
            answers: val.answers,
            finish_reason: finishReason,
            prompt_tokens: promptTok,
            completion_tokens: compTok,
            elapsed_ms: Date.now() - t0,
            retried,
            at: new Date().toISOString(),
          };
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          addedCosts.push(toFailedCallCostEntry('PANEL_EXIT_INTERVIEW', j.seat, j.api_model, Date.now() - t1, msg));
          finalRecord = {
            seat: j.seat,
            api_model: j.api_model,
            vote_side: voteSide,
            status: 'NO_ANSWER',
            reason: `Provider error: ${msg.slice(0, 300)}`,
            prompt_sent: prompt,
            raw_reply: '',
            answers: [],
            finish_reason: null,
            prompt_tokens: 0,
            completion_tokens: 0,
            elapsed_ms: Date.now() - t0,
            retried: false,
            at: new Date().toISOString(),
          };
        }

        resultsBySeat.set(j.seat, { record: finalRecord, threadAfter });
      }),
    );

    const attachInterview = (list: JudgeSeatOutcome[]): JudgeSeatOutcome[] =>
      (list || []).map(j => {
        if (j.removed) return j;
        const hit = resultsBySeat.get(j.seat);
        if (!hit) return j;
        return {
          ...j,
          exit_interview: hit.record,
          conversation_messages: hit.threadAfter,
        };
      });

    const summary: DebateExitInterviewSummary = {
      status: 'COMPLETED',
      notice: selection.notice,
      target_side: selection.targetSide,
      ...(selection.positionReadReason ? { position_read_reason: selection.positionReadReason } : {}),
      asked_seats: selection.targets.map(t => t.outcome.seat),
      ...(stageWarnings.length > 0 ? { warnings: stageWarnings } : {}),
      at: new Date().toISOString(),
    };

    return {
      ...withStageWarnings(cp, stageWarnings),
      panel_judgments: attachInterview(cp.panel_judgments || []),
      alt1_judgments: attachInterview(cp.alt1_judgments || []),
      alt2_judgments: attachInterview(cp.alt2_judgments || []),
      alt3_judgments: attachInterview(cp.alt3_judgments || []),
      call_costs: [...cp.call_costs, ...addedCosts],
      exit_interview: summary,
      stage_cursor: 'PERSIST_AND_DRIVE',
    };
  } catch (stageErr) {
    // F-2 (`WALL-17572`): a fault anywhere in exit interview NEVER stops the report or fails a finished debate.
    const msg = stageErr instanceof Error ? stageErr.message : String(stageErr);
    const errWarn = `EXIT INTERVIEW STAGE ERROR (F-2): ${msg.slice(0, 240)}`;
    const allWarnings = [...stageWarnings, errWarn];
    const summary: DebateExitInterviewSummary = {
      status: 'FAILED',
      notice: `NO INTERVIEW: EXIT INTERVIEW ERROR (${msg.slice(0, 200)})`,
      target_side: null,
      asked_seats: [],
      warnings: allWarnings,
      at: nowIso,
    };
    return {
      ...withStageWarnings(cp, allWarnings),
      exit_interview: summary,
      stage_cursor: 'PERSIST_AND_DRIVE',
    };
  }
}
