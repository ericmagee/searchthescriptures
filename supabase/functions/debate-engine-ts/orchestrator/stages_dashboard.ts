import { approvedActsOf, withDeclaredActsIn } from '../core/declared_act.ts';
import { QUOTED_ROWS_UNAVAILABLE_WHY, refsQuotedBy, refsQuotedInRounds, round3SortRowsOnFor, rowsFromRoundsAlone, standsIn, versesWithoutMarks, takeSplits, twoPartFactOnFor, type QuotedRows } from '../core/two_part_fact.ts';
import {
  WHOLE_ROUNDS_SYSTEM,
  changesToSendBack,
  joinKeystoneChanges,
  numberWholeRoundLines,
  parseKeystoneChanges,
  sendBackPage,
  wholeRoundsPage,
  withMendedChanges,
} from '../core/keystone_rounds_whole.ts';
import type { KeystoneChange, WholeRoundsJoin } from '../core/keystone_rounds_whole.ts';
import { decisionStatementsEnabled, READER_STATEMENT_RULE, statementOf } from '../core/decision_statements.ts';
import { applyDefenderClearedByBothReaders, isDefenderClearedByBoth } from '../core/cleared_by_both_defender.ts';
import { applyChallengerClearedByBothReaders, isChallengerClearedByBoth } from '../core/cleared_by_both_challenger.ts';
import { frozenKeystoneEnabled, readerWordsFrozen } from '../core/frozen_keystone_words.ts';
import { nullKeystones } from '../core/frozen_keystone.ts';
import { concedesOfNullKeystonesOut } from '../core/verdict_ledger.ts';
import { noChangeWithStep, STEP_REPORT, withdrawnStepEnabled } from '../core/withdrawn_step.ts';
import { readStepsTakenBack } from './withdrawn_step.ts';
import { withoutChargesNotAsked } from '../core/record_repairs.ts';
import { circularChecksEnabled } from '../core/circular_checks.ts';
import { linkFieldFor } from '../core/reader_link.ts';
import { refusalSendBackText, refusedAnswerNamesLayerEnabled, withItemsGivenAgain, withoutForm, type RefusalSentBack } from '../core/refused_answer.ts';
import {
  applyBackupReaderSystemAdditions,
  applyClass2LinkQuestionDecisionsToLedger,
  applyP1EntriesLayersConsequence,
  applyP2FlagsLayersConsequence,
  applyP3DecisionsLayersConsequence,
  applyP5ResponseUpdates,
  refusalFormOf,
  refusalsWithoutForm,
  attachDashboardDisplayMetadata,
  buildAdminSendBackUserPrompt,
  buildBackupAuditUserPrompt,
  buildClass2LinkQuestionUserPrompt,
  buildCheckpointKjvAndLexiconMaps,
  buildDashboardLexiconSheet,
  buildDashboardSignOffRetryMessage,
  buildKeystoneVsGrantsEntries,
  keystonesToRead,
  withNullSides,
  buildStudentBadTestimonyReportJson,
  buildUserPromptOrder7Keystone,
  buildUserPromptOrder7Sort,
  buildUserPromptP4Keystone,
  buildUserPromptP5Response,
  buildUserPromptStep1,
  buildWordFormLinesFromOriginalWords,
  compareWordFormLines,
  circularStepDraft5Enabled,
  checkClass2LinkQuestionItem,
  getClass2LinkQuestionSystemPrompt,
  class2LinkQuestionEnabled,
  class2AnswerCoversStep,
  lastClass2LinkQuestionDecisions,
  classifyOrder7SortItemLayers,
  computePhase2ConcedeCounts,
  diffMissedClass1Candidates,
  entriesOverlapSameLine,
  evaluateOrder7KeystoneJoin,
  keystoneOwnWordsConcedeEnabled,
  evaluateOrder7SortAgreement,
  extractDashboardJsonObject,
  extractDashboardSignOffFromReply,
  extractEnclosingBlock,
  extractUnnumberedL2Candidates,
  extractWordFormTargets,
  formatDeterministicRefusalNote,
  extractOrder7KeystoneRefs,
  order7RowsOfKeystone,
  versesOfOrder7Entry,
  lastPartANumber,
  getEffectiveOrder7KeystoneSystemPrompt,
  getEffectiveOrder7SortSystemPrompt,
  hasApprovedPartAPrompts,
  hasValidOrder7Layers,
  type Order7FourLayers,
  injectReaderPostureMessages,
  isOpenCloseState,
  matchDualReaderEntries,
  matchUnnumberedL2Candidates,
  mergeDashboardSignOffRetry,
  mergeHeldLinkQuestions,
  mergeStep2Decisions,
  normalizeOverlapText,
  normText,
  ORDER7_KEYSTONE_ROW_NOT_FOUND,
  ORDER7_LINKS_RULE_LINE,
  ORDER7_V2_KEYSTONE_SYSTEM_PROMPT,
  ORDER7_V2_SORT_SYSTEM_PROMPT,
  p4ReplyNamesPageLine,
  parseClass2LinkQuestionReply,
  parseOrder7KeystoneReply,
  parseOrder7SortReply,
  parseP4KeystoneReply,
  parseP5ResponseReply,
  refuseUnfoundedAccepts,
  parsePhase2LinkSteps,
  PHASE2_ADMIN_STANDS_ENABLED,
  PHASE2_D5_READER_FAIL_P5_KEPT_TEMPLATE,
  PART_A_KEYSTONE_NOT_FOUND_LABEL,
  PHASE2_D5_READER_FAIL_TEMPLATE,
  getEffectiveReaderPosturePrompt,
  READER_POSTURE_ACCEPT_LINE,
  recordAdminReaderPostureFallbackWarning,
  recordBackupReaderPostureFallbackWarning,
  recordDashboardSignOff,
  resolveBadTestimonyDashboardConfig,
  resolveBadTestimonyPrompts,
  resolveEffectiveCanonicalChecklist,
  ROUND_ORDER,
  sliceRoundsUpTo,
  validateCardsDeterministic,
  validateDashboardSignOffCoverage,
  verifyBackupFlagEvidence,
  type BadTestimonyAttemptRecord,
  type BadTestimonyBackupAuditFlag,
  type BadTestimonyCallRecord,
  type BadTestimonyDashboardConfig,
  type BadTestimonyDashboardState,
  type BadTestimonyHeldLinkQuestion,
  type BadTestimonyKeystoneGrantsEntry,
  type BadTestimonyMissedClass1Decision,
  type BadTestimonyRoundKey,
  type BadTestimonySendBackDecision,
  type BadTestimonySide,
  type BadTestimonySignOffRole,
  type BadTestimonySignOffScope,
  type BadTestimonyValidationResult,
  type Class2LinkQuestionDecision,
  type DashboardLexiconSheetResult,
  type Order7FactSortRecord,
  type Order7KeystoneSideState,
  type Order7ReadBeside,
  type Order7PostureSignState,
  type Order7SortItem,
  type Order7SortState,
  type Phase2KeystoneConcedeDecision,
  type Phase2LayerConsequenceRecord,
  type Phase2LedgerEntry,
  type Phase2LinkStepItem,
  type Phase2PendingStepState,
  type Phase2RoundReadingRecord,
  type UnnumberedL2AddedWord,
  withLinesAskedOffPage,
  type WordFormTargetPair,
} from '../core/bad_testimony_dashboard.ts';
import {
  applyReadersLayersRule,
  blankLayersLine,
  buildLayersSendBackPrompt,
  hasValidDecisionLayers,
  leftOutLayersConsequenceEnabled,
  listDecisionsWithoutLayers,
  mergeLayersSendBackReply,
  placeForReaderKey,
  readersLayersRuleEnabled,
} from '../core/readers_layers_rule.ts';
import { parseLayersRecord } from '../core/verdict_ledger.ts';
import type { ProviderFamily } from '../schemas/provider_adapter.ts';
import { runEarlyAssumeCheckForPhase2, stageMidDebateGrants } from './stages_rounds.ts';
import { added, grantsBesideReadingsEnabled, joined, keystoneBesideReadingsEnabled } from '../core/side_by_side.ts';
import { sideBySide, toItsEnd, watchCalls } from './watched_calls.ts';
import type {
  CallCostEntry,
  DebateCheckpoint,
  LlmCallRequest,
  LlmCallResponse,
  OrchestratorTransports,
  StageId,
  VerseRef,
} from './types.ts';

const ROUND_KEY_SORT_INDEX: Record<string, number> = Object.fromEntries(
  ROUND_ORDER.map(([rk], i) => [rk, i]),
);

function attachUnnumberedAddedToCp(
  cp: DebateCheckpoint,
  added: UnnumberedL2AddedWord[],
  wordFormLines?: string[],
): DebateCheckpoint {
  const hasWf = Array.isArray(wordFormLines) && wordFormLines.length > 0;
  if (!added.length && !hasWf) return cp;
  const baseDash = cp.bad_testimony_dashboard;
  const patch: Record<string, unknown> = {
    ...(added.length > 0 ? { unnumbered_l2_added: added } : {}),
    ...(hasWf ? { word_form_lines: wordFormLines } : {}),
  };
  return {
    ...cp,
    bad_testimony_dashboard: baseDash
      ? ({ ...baseDash, ...patch } as BadTestimonyDashboardState)
      : (patch as unknown as BadTestimonyDashboardState),
  };
}

/**
 * Shared async resolver feeding all 4 dashboard stage callers (WALL-17431..17442, Circular Step D5 s3A):
 * Scans unnumbered [L2] lines up to `maxRound`, fetches `original_words`, `kjv_word_map`, and
 * `lexicon_words` for those lines' cited verses, matches ONLY the word named by spelling or KJV
 * word (narrow form (c), no whole-verse fallback), merges with prior `unnumbered_l2_added`, and
 * builds the enlarged dashboard sheet via `buildDashboardLexiconSheet`.
 * When `CIRCULAR_STEP_DRAFT5_ENABLED` is ON, also extracts word-form targets across BOTH sides
 * symmetrically, decodes `original_words.morph` via `formatWordFormLine`, and appends outside
 * the 40,000-char cap.
 */
export async function resolveDashboardLexiconSheet(
  cp: DebateCheckpoint,
  transports?: OrchestratorTransports,
  maxRound?: 2 | 3 | 4,
): Promise<{
  lex: DashboardLexiconSheetResult;
  unnumberedAdded: UnnumberedL2AddedWord[];
  wordFormLines: string[];
  cpWithAdded: DebateCheckpoint;
}> {
  const baseLex = buildDashboardLexiconSheet(cp);
  const servedMap = baseLex.servedMap;
  const priorAdded = baseLex.addedEntries;
  const d5On = circularStepDraft5Enabled();
  const priorWordForms = d5On && Array.isArray(cp.bad_testimony_dashboard?.word_form_lines)
    ? cp.bad_testimony_dashboard!.word_form_lines!.map(s => String(s || '').trim()).filter(Boolean)
    : [];
  const roundsRec = (cp.rounds || {}) as Record<string, string | undefined>;
  const candidates = extractUnnumberedL2Candidates(roundsRec, maxRound);
  const wfTargets = d5On ? extractWordFormTargets(roundsRec, maxRound) : { refs: [], pairs: [] };

  let freshAdded: UnnumberedL2AddedWord[] = [];
  let freshWordForms: string[] = [];
  if ((candidates.length > 0 || wfTargets.refs.length > 0) && transports?.db) {
    const uniqueRefs: VerseRef[] = [];
    const seenRef = new Set<string>();
    const pushRef = (r: { book: string; chapter: number; verse: number; key: string } | null | undefined) => {
      if (!r || seenRef.has(r.key)) return;
      seenRef.add(r.key);
      uniqueRefs.push({ book: r.book, chapter: r.chapter, verse: r.verse });
    };
    for (const c of candidates) {
      pushRef(c.l1_ref);
      for (const r of c.block_refs) pushRef(r);
    }
    for (const r of wfTargets.refs) pushRef(r);

    if (uniqueRefs.length > 0) {
      const [owRows, kmRows] = await Promise.all([
        transports.db.readOriginalWords ? transports.db.readOriginalWords(uniqueRefs).catch(() => []) : Promise.resolve([]),
        candidates.length > 0 && transports.db.readKjvWordMap
          ? transports.db.readKjvWordMap(uniqueRefs).catch(() => [])
          : Promise.resolve([]),
      ]);
      if (candidates.length > 0) {
        const strongsSet = new Set<string>();
        for (const row of owRows) {
          const sn = String(row?.strongs_number || '').trim().toUpperCase().replace(/^([GH])0+(\d+)$/, '$1$2');
          if (/^[GH]\d{1,5}$/.test(sn)) strongsSet.add(sn);
        }
        for (const row of kmRows) {
          const rawSn = String(row?.strongs_number || '').trim();
          for (const part of rawSn.split('+')) {
            const sn = part.trim().toUpperCase().replace(/^([GH])0+(\d+)$/, '$1$2');
            if (/^[GH]\d{1,5}$/.test(sn)) strongsSet.add(sn);
          }
        }
        const lxRows =
          strongsSet.size > 0 && transports.db.readLexiconWords
            ? await transports.db.readLexiconWords([...strongsSet]).catch(() => [])
            : [];
        freshAdded = matchUnnumberedL2Candidates(candidates, servedMap, owRows, kmRows, lxRows);
      }
      if (d5On && owRows.length > 0) {
        const allPairs: WordFormTargetPair[] = [...wfTargets.pairs];
        const pairKeys = new Set(allPairs.map(p => `${p.ref.key}|${p.strongs_number}`));
        for (const item of freshAdded) {
          for (const c of candidates) {
            if (c.round !== item.round || c.side !== item.side) continue;
            for (const r of [c.l1_ref, ...c.block_refs]) {
              if (!r) continue;
              const pk = `${r.key}|${item.strongs_number}`;
              if (!pairKeys.has(pk)) {
                pairKeys.add(pk);
                allPairs.push({ ref: r, strongs_number: item.strongs_number });
              }
            }
          }
        }
        freshWordForms = buildWordFormLinesFromOriginalWords(allPairs, owRows);
      }
    }
  }

  const mergedByKey = new Map<string, UnnumberedL2AddedWord>();
  for (const item of [...priorAdded, ...freshAdded]) {
    if (servedMap.has(item.strongs_number)) continue;
    const key = `${item.round}|${item.side}|${item.strongs_number}`;
    if (!mergedByKey.has(key)) mergedByKey.set(key, item);
  }
  const unnumberedAdded = [...mergedByKey.values()].sort((a, b) => {
    const ra = ROUND_KEY_SORT_INDEX[a.round] ?? 99;
    const rb = ROUND_KEY_SORT_INDEX[b.round] ?? 99;
    if (ra !== rb) return ra - rb;
    if (a.strongs_number[0] !== b.strongs_number[0]) return a.strongs_number.localeCompare(b.strongs_number);
    return Number(a.strongs_number.slice(1)) - Number(b.strongs_number.slice(1));
  });

  const wfMergedSet = new Set<string>();
  const wordFormLines: string[] = [];
  if (d5On) {
    for (const wf of [...priorWordForms, ...freshWordForms]) {
      const clean = String(wf || '').trim();
      if (clean && !wfMergedSet.has(clean)) {
        wfMergedSet.add(clean);
        wordFormLines.push(clean);
      }
    }
    wordFormLines.sort(compareWordFormLines);
  }

  const cpWithAdded = attachUnnumberedAddedToCp(cp, unnumberedAdded, wordFormLines);
  const lex = buildDashboardLexiconSheet(cpWithAdded);
  return { lex, unnumberedAdded, wordFormLines, cpWithAdded };
}

function toDashboardCallCostEntry(
  stage: string,
  seat: string,
  model: string,
  res: LlmCallResponse,
): CallCostEntry {
  if (res.call_cost) {
    return {
      ...res.call_cost,
      stage,
      seat,
      model: res.call_cost.model || model,
      n: stage,
      k: seat,
    };
  }
  return {
    stage,
    seat,
    model,
    prompt_tokens: Number(res.prompt_tokens || 0),
    completion_tokens: Number(res.completion_tokens || 0),
    cost_usd: res.cost_usd ?? null,
    n: stage,
    k: seat,
    m: model,
    i: Number(res.prompt_tokens || 0),
    o: Number(res.completion_tokens || 0),
    cr: Number(res.cache_read_tokens || 0),
    w5: Number(res.cache_write_5m_tokens || 0),
    w1: Number(res.cache_write_1h_tokens || 0),
    b: res.billed_cost_usd ?? null,
    usd: res.cost_usd ?? null,
    finish_reason: res.finish_reason ?? null,
    response_id: res.response_id ?? null,
  };
}

function toDashboardFailedCallCostEntry(
  stage: string,
  seat: string,
  model: string,
  elapsedMs: number,
  errorMsg: string,
): CallCostEntry {
  return {
    stage,
    seat,
    model,
    prompt_tokens: 0,
    completion_tokens: 0,
    cost_usd: null,
    n: stage,
    k: seat,
    m: model,
    i: 0,
    o: 0,
    cr: 0,
    w5: 0,
    w1: 0,
    b: null,
    usd: null,
    priced: false,
    elapsed_ms: elapsedMs,
    error: errorMsg.slice(0, 500),
  };
}

function extractHttpStatus(err: unknown): number | null {
  if (err && typeof err === 'object') {
    const rec = err as Record<string, unknown>;
    for (const k of ['status', 'statusCode', 'httpStatus']) {
      const v = rec[k];
      if (typeof v === 'number' && Number.isFinite(v)) return v;
    }
  }
  const msg = err instanceof Error ? err.message : String(err);
  const m = msg.match(/\bHTTP\s+(\d{3})\b/i);
  return m ? Number(m[1]) : null;
}

function isTruncatedFinishReason(fr: string | null | undefined): boolean {
  const s = String(fr || '').trim().toLowerCase();
  return s === 'length' || s === 'max_tokens' || s === 'max_output_tokens' || s === 'incomplete';
}

/**
 * WALL-17414..17418 agreed blank-tail closing-brace repair:
 * Eligible ONLY on the 6 single-list steps (P1, P2, P4, P5, Order 7 Sort, Order 7 Keystone).
 * P3 (`ADMIN_SENDBACK_STEP2` / `decisions` + `missed_class1_decisions`) and P6 (outside this runner)
 * are strictly excluded.
 */
export const BLANK_TAIL_MIN_CHARS = 1000;
/** A reader's streamed answer that writes this many blanks in a row is stopped (Wall 21580 B 3). No good stored reply holds 250. */
export const READER_BLANK_RUN_LIMIT = 4000;
export const BLANK_TAIL_REPAIR_NOTE = 'closing brace added by code';

const BLANK_TAIL_REPAIR_ELIGIBLE_ROLES: ReadonlySet<BadTestimonyCallRecord['role']> = new Set([
  'ADMIN_STEP1',
  'BACKUP_STEP1',
  'BACKUP_AUDIT_STEP2',
  'ORDER7_SORT',
  'ORDER7_KEYSTONE',
]);

const BLANK_TAIL_REPAIR_ELIGIBLE_KEYS: ReadonlySet<string> = new Set([
  'entries',
  'flags',
  'items',
]);

export function isBlankTailRepairEligible(
  role: BadTestimonyCallRecord['role'],
  requiredArrayKey: DashboardModelCallSpec['requiredArrayKey'],
): boolean {
  return BLANK_TAIL_REPAIR_ELIGIBLE_ROLES.has(role) && BLANK_TAIL_REPAIR_ELIGIBLE_KEYS.has(requiredArrayKey);
}

export function tryRepairBlankTailClosingBrace(
  rawText: string,
  requiredArrayKey: string,
  allowRepair: boolean,
):
  | { repaired: true; obj: Record<string, unknown>; repairedText: string; trailingBlanks: number }
  | { repaired: false } {
  if (!allowRepair) return { repaired: false };
  if (!BLANK_TAIL_REPAIR_ELIGIBLE_KEYS.has(requiredArrayKey)) return { repaired: false };
  const text = String(rawText || '');
  const trimmed = text.trimEnd();
  const trailingBlanks = text.length - trimmed.length;
  if (trailingBlanks < BLANK_TAIL_MIN_CHARS) return { repaired: false };
  if (!trimmed.endsWith(']')) return { repaired: false };
  const candidate = `${trimmed}}`;
  let parsed: unknown;
  try {
    parsed = JSON.parse(candidate);
  } catch {
    const extracted = extractDashboardJsonObject(candidate);
    if (!extracted) return { repaired: false };
    parsed = extracted;
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { repaired: false };
  }
  const obj = parsed as Record<string, unknown>;
  const keys = Object.keys(obj);
  if (keys.length !== 1 || keys[0] !== requiredArrayKey || !Array.isArray(obj[requiredArrayKey])) {
    return { repaired: false };
  }
  return { repaired: true, obj, repairedText: candidate, trailingBlanks };
}

export interface DashboardModelCallSpec {
  role: BadTestimonyCallRecord['role'];
  stage: string;
  seat: string;
  model: string;
  fam: ProviderFamily;
  maxTokens: number;
  temperature: number | null;
  timeoutMs: number;
  stream: boolean;
  systemPrompt: string;
  userPrompt: string;
  requiredArrayKey: 'entries' | 'flags' | 'decisions' | 'items' | 'changes';
  /** Item E (WALL-17092 #3): optional per-invocation attempt cap (default 2) and prior attempt count offset (default 0). */
  maxAttempts?: number;
  attemptOffset?: number;
  /** The most time the first of two attempts may take, so that a second, fresh one still fits in the step. */
  firstAttemptMs?: number;
  postureTurns?: { prompt: string; reply: string; accepted: boolean };
  /** Commit 10: step1_idx values whose target entry is CLASS 1 (NO VERSE disallowed in P2/P3). */
  class1Step1Idxs?: Set<number>;
  /** Commit 10: ledger entry num values whose target entry is CLASS 1 (NO VERSE disallowed in P5). */
  class1Nums?: Set<number>;
  /** The refusals of an answer that name no layer that fails; they go back with the missing layers, once (Wall 19604 A). */
  refusals?: (obj: Record<string, unknown>) => RefusalSentBack[];
}

/** Item 6 (`WALL-16899` / `WALL-16901`): hard per-step budget inside Vercel Pro 800s ceiling (100s safety cushion). */
export const PHASE2_STEP_BUDGET_MS = 700_000;

export function computeBoundedAttemptTimeoutMs(
  specTimeoutMs: number,
  stepDeadlineMs: number,
  nowMs: number = Date.now(),
): { timeoutMs: number; remainingMs: number } {
  const remainingMs = stepDeadlineMs - nowMs - 10_000;
  const timeoutMs = Math.min(specTimeoutMs, Math.max(15_000, remainingMs));
  return { timeoutMs, remainingMs };
}

/**
 * Frozen Rev 3.2 Section 4.4 call runner:
 * - Zero custom reasoning/effort fields (`engine_manual 04.0`).
 * - Max 1 retry (2 total attempts) on HTTP/transport error, timeout,
 *   `finish_reason === 'length'`, empty content, or invalid JSON / missing required array.
 * - Item 6: clamps every attempt's `timeout_ms` to `stepDeadlineMs` and skips attempt 2 when
 *   `< 30_000ms` remain in the step budget so no step can overrun Vercel Pro's 800s ceiling.
 * - Saves BOTH `attempts[]`; on 2nd fail marks `attempt_status: 'NO_RESULT'`
 *   and `parsed_count: null` (NEVER counted as `raised_count: 0`).
 */
/** Elements of the send-back's lists that are not objects: a decision broken up into loose words, names or values. */
export function looseListElements(obj: Record<string, unknown>): { loose: number; whole: number } {
  let loose = 0;
  let whole = 0;
  for (const key of ['decisions', 'missed_class1_decisions']) {
    const list = Array.isArray(obj[key]) ? (obj[key] as unknown[]) : [];
    for (const item of list) {
      if (item && typeof item === 'object' && !Array.isArray(item)) whole++;
      else loose++;
    }
  }
  return { loose, whole };
}

export async function callDashboardModelWithRetry(
  cp: DebateCheckpoint,
  transports: OrchestratorTransports,
  spec: DashboardModelCallSpec,
  addedCosts: CallCostEntry[],
  stepDeadlineMs?: number,
  warningsOut?: string[],
): Promise<{ record: BadTestimonyCallRecord; parsedObj: Record<string, unknown> | null }> {
  const attempts: BadTestimonyAttemptRecord[] = [];
  let parsedObj: Record<string, unknown> | null = null;
  let lastError: string | null = null;
  const effectiveDeadlineMs = stepDeadlineMs ?? Date.now() + PHASE2_STEP_BUDGET_MS;
  const maxAttempts = Math.max(1, spec.maxAttempts ?? 2);
  const attemptOffset = Math.max(0, spec.attemptOffset ?? 0);
  // Wall 18887 D 2, 18888 D 5: a send-back reply with loose list elements is asked once more. The best such reply is
  // held, so that a second broken one does not undo the whole reading: its whole decisions are taken, and for an entry
  // left without a decision the flag of the second reader stands.
  let looseReply: { whole: number; loose: number; attemptIdx: number; take: () => ReturnType<typeof runLayersSendBackOnceIfNeeded> } | null = null;

  const runLayersSendBackOnceIfNeeded = async (
    baseObj: Record<string, unknown>,
    baseRawText: string,
    baseMessages: LlmCallRequest['messages'],
    cacheStem: string,
    layersPlace: ReturnType<typeof placeForReaderKey>,
  ): Promise<{
    finalObj: Record<string, unknown>;
    decisionsWithoutLayers?: string[];
    layersSendBackFailed?: boolean;
    refusalsHeld?: number[];
  }> => {
    // A refused answer whose refusal names no layer goes back with the missing layers, in the same one return.
    const refused = spec.refusals?.(baseObj) ?? [];
    const layersOn = Boolean(layersPlace) && readersLayersRuleEnabled();
    if (!layersOn && refused.length === 0) {
      return { finalObj: baseObj };
    }
    const layersCheckOpts =
      spec.class1Step1Idxs || spec.class1Nums
        ? {
            ...(spec.class1Step1Idxs ? { class1Step1Idxs: spec.class1Step1Idxs } : {}),
            ...(spec.class1Nums ? { class1Nums: spec.class1Nums } : {}),
          }
        : undefined;
    const missing = layersOn ? listDecisionsWithoutLayers(baseObj, layersCheckOpts) : [];
    const refusedNums = refused.map(r => r.num);
    const sendLayers = leftOutLayersConsequenceEnabled() && missing.length > 0;
    if (!sendLayers && refused.length === 0) {
      return { finalObj: baseObj, decisionsWithoutLayers: missing };
    }
    const failed = {
      finalObj: baseObj,
      ...(layersOn ? { decisionsWithoutLayers: missing } : {}),
      ...(sendLayers ? { layersSendBackFailed: true } : {}),
      ...(refused.length > 0 ? { refusalsHeld: refusedNums } : {}),
    };
    // An item given again whole brings its layers with it.
    const baseItems = Array.isArray(baseObj.items) ? (baseObj.items as Array<{ num?: unknown } | null>) : [];
    const layersAlone = sendLayers
      ? missing.filter(id => {
          const at = id.match(/^items\[(\d+)\]$/);
          return !at || !refusedNums.includes(Number(baseItems[Number(at[1])]?.num));
        })
      : [];
    const sendText = [
      ...(layersAlone.length > 0 ? [buildLayersSendBackPrompt(layersAlone, baseObj, refused.length > 0) + blankLayersLine(baseObj, layersAlone)] : []),
      ...(refused.length > 0 ? [refusalSendBackText(refused)] : []),
    ].join('\n');
    const named = [...(sendLayers ? missing : []), ...refusedNums.map(n => `entry ${n}`)].join(', ');
    // A failed call for a refusal is made once more; after that the entry stays as it was (Wall 19626 B).
    const tries = refused.length > 0 ? 2 : 1;
    for (let sbTry = 1; sbTry <= tries; sbTry++) {
      const sbRemainingMs = effectiveDeadlineMs - Date.now();
      if (sbRemainingMs < 30_000) {
        warningsOut?.push(
          `LAYERS SEND-BACK SKIPPED (OUT OF STEP TIME, ${Math.max(0, sbRemainingMs)}ms left) for ${spec.stage} [${named}]; HELD: SEND-BACK CALL FAILED.`,
        );
        return failed;
      }
      const sbT0 = Date.now();
      const sbReq: LlmCallRequest = {
        stage: `${spec.stage}_LAYERS_SENDBACK${sbTry > 1 ? '_RETRY' : ''}`,
        seat: spec.seat,
        fam: spec.fam,
        model: spec.model,
        max_tokens: spec.maxTokens,
        ...(spec.temperature !== null && spec.fam !== 'openai' ? { temperature: spec.temperature } : {}),
        timeout_ms: Math.min(spec.timeoutMs, Math.max(15_000, sbRemainingMs - 5_000)),
        blank_run_limit: READER_BLANK_RUN_LIMIT,
        stepDeadlineMs: effectiveDeadlineMs - 5_000,
        cache_key: `${cacheStem}:layers_sb:${sbTry}`,
        conv_id: cacheStem,
        extra_body: {
          response_format: { type: 'json_object' },
          ...(spec.stream ? { stream: true, stream_options: { include_usage: true } } : {}),
        },
        messages: [
          ...baseMessages,
          { role: 'assistant', content: baseRawText },
          { role: 'user', content: sendText },
        ],
      };
      try {
        const sbRes = await transports.llm.call(sbReq);
        addedCosts.push(toDashboardCallCostEntry(sbReq.stage, spec.seat, spec.model, sbRes));
        const sbRaw = String(sbRes.text || '');
        const sbFr = sbRes.finish_reason ?? sbRes.normalized_finish_reason ?? null;
        if (isTruncatedFinishReason(sbFr) || !sbRaw.trim()) {
          warningsOut?.push(
            `LAYERS SEND-BACK FAILED (${sbReq.stage}): ${isTruncatedFinishReason(sbFr) ? `truncated finish_reason=${String(sbFr)}` : 'empty reply'}; HELD: SEND-BACK CALL FAILED.`,
          );
          continue;
        }
        const sbObj = extractDashboardJsonObject(sbRaw);
        if (!sbObj) {
          warningsOut?.push(`LAYERS SEND-BACK FAILED (${sbReq.stage}): unparseable JSON; HELD: SEND-BACK CALL FAILED.`);
          continue;
        }
        const givenAgain =
          refused.length > 0
            ? withItemsGivenAgain(baseObj, sbObj, refusedNums, (l, num) => hasValidDecisionLayers(l, !spec.class1Nums?.has(num)))
            : baseObj;
        if (!layersOn) return { finalObj: givenAgain };
        if (!sendLayers) return { finalObj: givenAgain, decisionsWithoutLayers: listDecisionsWithoutLayers(givenAgain, layersCheckOpts) };
        const merged = mergeLayersSendBackReply(givenAgain, sbObj, layersAlone, layersCheckOpts);
        return {
          finalObj: merged.mergedObj,
          decisionsWithoutLayers: merged.stillMissingIds,
          layersSendBackFailed: false,
        };
      } catch (sbErr) {
        const sbMsg = sbErr instanceof Error ? sbErr.message : String(sbErr);
        addedCosts.push(toDashboardFailedCallCostEntry(sbReq.stage, spec.seat, spec.model, Date.now() - sbT0, sbMsg));
        warningsOut?.push(`LAYERS SEND-BACK FAILED (${sbReq.stage}): ${sbMsg}; HELD: SEND-BACK CALL FAILED.`);
      }
    }
    return failed;
  };

  for (let localAttempt = 1; localAttempt <= maxAttempts; localAttempt++) {
    const attemptNum = attemptOffset + localAttempt;
    const t0 = Date.now();
    const { timeoutMs: boundedTimeoutMs, remainingMs } = computeBoundedAttemptTimeoutMs(
      localAttempt === 1 && maxAttempts > 1 ? Math.min(spec.timeoutMs, spec.firstAttemptMs ?? Infinity) : spec.timeoutMs,
      effectiveDeadlineMs,
      t0,
    );
    if (localAttempt > 1 && remainingMs < 30_000) {
      lastError = `Skipped retry attempt ${attemptNum}: insufficient step budget remaining (${Math.max(0, remainingMs)}ms)`;
      break;
    }
    const extraBody: Record<string, unknown> = {
      response_format: { type: 'json_object' },
    };
    if (spec.stream) {
      extraBody.stream = true;
      extraBody.stream_options = { include_usage: true };
    }
    const layersPlace = spec.postureTurns ? null : placeForReaderKey(spec.requiredArrayKey, spec.systemPrompt);
    const readerSystemPrompt = layersPlace
      ? applyReadersLayersRule(spec.systemPrompt, layersPlace, undefined, warningsOut)
      : spec.systemPrompt;
    const messages: LlmCallRequest['messages'] = spec.postureTurns
      ? spec.postureTurns.accepted
        ? [
            { role: 'system', content: spec.systemPrompt },
            { role: 'user', content: spec.postureTurns.prompt },
            { role: 'assistant', content: spec.postureTurns.reply },
            { role: 'user', content: spec.userPrompt },
          ]
        : [
            { role: 'system', content: `${spec.postureTurns.prompt}\n\n${spec.systemPrompt}` },
            { role: 'user', content: spec.userPrompt },
          ]
      : spec.seat === 'btd_backup'
        ? injectReaderPostureMessages(
            [
              { role: 'system', content: applyBackupReaderSystemAdditions(readerSystemPrompt) },
              { role: 'user', content: spec.userPrompt },
            ],
            cp.reader_posture_exchanges?.btd_backup,
            warningsOut,
          )
        : spec.seat === 'btd_admin'
          ? injectReaderPostureMessages(
              [
                { role: 'system', content: applyBackupReaderSystemAdditions(readerSystemPrompt) },
                { role: 'user', content: spec.userPrompt },
              ],
              cp.reader_posture_exchanges?.btd_admin,
              warningsOut,
            )
          : [
              { role: 'system', content: spec.systemPrompt },
              { role: 'user', content: spec.userPrompt },
            ];
    const cacheStem = spec.postureTurns
      ? `${cp.run_token}:btd:${spec.seat}:${spec.role.toLowerCase()}`
      : `${cp.run_token}:btd:${spec.role.toLowerCase()}`;
    const req: LlmCallRequest = {
      stage: attemptNum === 1 ? spec.stage : `${spec.stage}_RETRY`,
      seat: spec.seat,
      fam: spec.fam,
      model: spec.model,
      max_tokens: spec.maxTokens,
      ...(spec.temperature !== null && spec.fam !== 'openai' ? { temperature: spec.temperature } : {}),
      timeout_ms: boundedTimeoutMs,
      blank_run_limit: READER_BLANK_RUN_LIMIT,
      // Below 60 s the transport sets no deadline of its own, so the step's deadline goes with every call.
      stepDeadlineMs: effectiveDeadlineMs - 5_000,
      cache_key: `${cacheStem}:${attemptNum}`,
      conv_id: cacheStem,
      extra_body: extraBody,
      messages,
    };

    try {
      const res = await transports.llm.call(req);
      const elapsedMs = Date.now() - t0;
      addedCosts.push(toDashboardCallCostEntry(req.stage, spec.seat, spec.model, res));

      const rawText = String(res.text || '');
      const fr = res.finish_reason ?? res.normalized_finish_reason ?? null;
      const promptTok = Number(res.prompt_tokens || 0);
      const compTok = Number(res.completion_tokens || 0);

      if (isTruncatedFinishReason(fr)) {
        const allowRepair =
          isBlankTailRepairEligible(spec.role, spec.requiredArrayKey) &&
          !(layersPlace === 'P2' && readersLayersRuleEnabled());
        const repaired = tryRepairBlankTailClosingBrace(rawText, spec.requiredArrayKey, allowRepair);
        if (repaired.repaired) {
          const sbRes = await runLayersSendBackOnceIfNeeded(
            repaired.obj,
            repaired.repairedText,
            messages,
            cacheStem,
            layersPlace,
          );
          parsedObj = sbRes.finalObj;
          const repairWarn = `${req.stage} (${spec.seat}, ${spec.model}): ${BLANK_TAIL_REPAIR_NOTE} (finish_reason=${String(fr)}, trailing_blanks=${repaired.trailingBlanks})`;
          warningsOut?.push(repairWarn);
          console.log(
            `[debate-engine-ts] stage=${req.stage} seat=${spec.seat} repair="${BLANK_TAIL_REPAIR_NOTE}" finish_reason=${String(fr)} trailing_blanks=${repaired.trailingBlanks}`,
          );
          attempts.push({
            attempt_num: attemptNum,
            status: 'OK',
            error: null,
            http_status: 200,
            finish_reason: fr,
            raw_text: repaired.repairedText,
            elapsed_ms: elapsedMs,
            prompt_tokens: promptTok,
            completion_tokens: compTok,
            repair_note: BLANK_TAIL_REPAIR_NOTE,
          });
          return {
            record: {
              role: spec.role,
              model: spec.model,
              fam: spec.fam,
              attempt_status: 'OK',
              attempts,
              parsed_count: (sbRes.finalObj[spec.requiredArrayKey] as unknown[]).length,
              error: null,
              repair_note: BLANK_TAIL_REPAIR_NOTE,
              ...(sbRes.decisionsWithoutLayers !== undefined
                ? { decisions_without_layers: sbRes.decisionsWithoutLayers }
                : {}),
              ...(sbRes.layersSendBackFailed ? { layers_sendback_failed: true } : {}),
              ...(sbRes.refusalsHeld ? { refusals_held: sbRes.refusalsHeld } : {}),
            },
            parsedObj,
          };
        }
        // Stopped in a run of blanks: its whole length is named, and the blanks are not kept.
        const stoppedAt = res.stopped_in_blanks_at;
        lastError = `Truncated output (finish_reason=${String(fr)}${stoppedAt !== undefined ? `, stopped in a run of blanks after ${stoppedAt} characters` : ''})`;
        attempts.push({
          attempt_num: attemptNum,
          status: 'FAILED',
          error: lastError,
          http_status: 200,
          finish_reason: fr,
          raw_text: stoppedAt !== undefined ? rawText.trimEnd() : rawText,
          elapsed_ms: elapsedMs,
          prompt_tokens: promptTok,
          completion_tokens: compTok,
        });
        continue;
      }

      if (!rawText.trim()) {
        lastError = 'Empty response content';
        attempts.push({
          attempt_num: attemptNum,
          status: 'FAILED',
          error: lastError,
          http_status: 200,
          finish_reason: fr,
          raw_text: rawText,
          elapsed_ms: elapsedMs,
          prompt_tokens: promptTok,
          completion_tokens: compTok,
        });
        continue;
      }

      const obj = extractDashboardJsonObject(rawText);
      // The keystone readers write {"changes":"NONE"} where no sentence changes the declared one.
      if (obj && spec.requiredArrayKey === 'changes' && /^\s*none\.?\s*$/i.test(String(obj.changes ?? ''))) obj.changes = [];
      if (!obj || !Array.isArray(obj[spec.requiredArrayKey])) {
        lastError = `Invalid JSON or missing top-level "${spec.requiredArrayKey}" array`;
        attempts.push({
          attempt_num: attemptNum,
          status: 'FAILED',
          error: lastError,
          http_status: 200,
          finish_reason: fr,
          raw_text: rawText,
          elapsed_ms: elapsedMs,
          prompt_tokens: promptTok,
          completion_tokens: compTok,
        });
        continue;
      }

      const elements = spec.requiredArrayKey === 'decisions' ? looseListElements(obj) : { loose: 0, whole: 0 };
      if (elements.loose > 0) {
        lastError = `${elements.loose} element(s) of the decisions list are not objects`;
        attempts.push({
          attempt_num: attemptNum,
          status: 'FAILED',
          error: lastError,
          http_status: 200,
          finish_reason: fr,
          raw_text: rawText,
          elapsed_ms: elapsedMs,
          prompt_tokens: promptTok,
          completion_tokens: compTok,
        });
        if (!looseReply || elements.whole >= looseReply.whole) {
          looseReply = {
            ...elements,
            attemptIdx: attempts.length - 1,
            take: () => runLayersSendBackOnceIfNeeded(obj, rawText, messages, cacheStem, layersPlace),
          };
        }
        continue;
      }

      const sbRes = await runLayersSendBackOnceIfNeeded(obj, rawText, messages, cacheStem, layersPlace);
      parsedObj = sbRes.finalObj;
      attempts.push({
        attempt_num: attemptNum,
        status: 'OK',
        error: null,
        http_status: 200,
        finish_reason: fr,
        raw_text: rawText,
        elapsed_ms: elapsedMs,
        prompt_tokens: promptTok,
        completion_tokens: compTok,
      });
      return {
        record: {
          role: spec.role,
          model: spec.model,
          fam: spec.fam,
          attempt_status: 'OK',
          attempts,
          parsed_count: (sbRes.finalObj[spec.requiredArrayKey] as unknown[]).length,
          error: null,
          ...(sbRes.decisionsWithoutLayers !== undefined
            ? { decisions_without_layers: sbRes.decisionsWithoutLayers }
            : {}),
          ...(sbRes.layersSendBackFailed ? { layers_sendback_failed: true } : {}),
          ...(sbRes.refusalsHeld ? { refusals_held: sbRes.refusalsHeld } : {}),
        },
        parsedObj,
      };
    } catch (err) {
      const elapsedMs = Date.now() - t0;
      const msg = err instanceof Error ? err.message : String(err);
      lastError = msg;
      addedCosts.push(toDashboardFailedCallCostEntry(req.stage, spec.seat, spec.model, elapsedMs, msg));
      attempts.push({
        attempt_num: attemptNum,
        status: 'FAILED',
        error: msg,
        http_status: extractHttpStatus(err),
        finish_reason: null,
        raw_text: '',
        elapsed_ms: elapsedMs,
        prompt_tokens: 0,
        completion_tokens: 0,
      });
    }
  }

  if (looseReply) {
    const held = looseReply;
    const sbRes = await held.take();
    const note = `${held.loose} loose element(s) of the decisions list not read; ${held.whole} whole decision(s) taken`;
    warningsOut?.push(`${spec.stage} (${spec.seat}, ${spec.model}): ${note}; an entry without a decision keeps the flag of the second reader.`);
    attempts[held.attemptIdx] = { ...attempts[held.attemptIdx], status: 'OK', repair_note: note };
    return {
      record: {
        role: spec.role,
        model: spec.model,
        fam: spec.fam,
        attempt_status: 'OK',
        attempts,
        parsed_count: held.whole,
        error: null,
        repair_note: note,
        ...(sbRes.decisionsWithoutLayers !== undefined ? { decisions_without_layers: sbRes.decisionsWithoutLayers } : {}),
        ...(sbRes.layersSendBackFailed ? { layers_sendback_failed: true } : {}),
        ...(sbRes.refusalsHeld ? { refusals_held: sbRes.refusalsHeld } : {}),
      },
      parsedObj: sbRes.finalObj,
    };
  }

  return {
    record: {
      role: spec.role,
      model: spec.model,
      fam: spec.fam,
      attempt_status: 'NO_RESULT',
      attempts,
      parsed_count: null,
      error: lastError,
    },
    parsedObj: null,
  };
}

/**
 * Item H (WALL-17128 #5 / WALL-17130 #6): inspect a numbered P4 or P5 reader reply against
 * `expectedNums`; if any requested numbers are omitted, send ONE bounded retry (`maxAttempts: 1`)
 * for only the missing numbers and merge newly answered items without overwriting earlier answers.
 */
async function completeNumberedReaderReply<T extends { num: number }>(params: {
  cp: DebateCheckpoint;
  transports: OrchestratorTransports;
  expectedNums: number[];
  initialParsedObj: Record<string, unknown> | null;
  parseReply: (obj: Record<string, unknown> | null) => T[];
  buildMissingUserPrompt: (missingNums: number[]) => string;
  retrySpec: Omit<DashboardModelCallSpec, 'userPrompt' | 'maxAttempts' | 'attemptOffset'>;
  addedCosts: CallCostEntry[];
  stepDeadlineMs: number;
  warningsOut?: string[];
}): Promise<{ byNum: Map<number, T>; stillMissing: number[]; retryLayersSendBackFailed: boolean; retryRefusalsHeld?: number[] }> {
  const expectedSet = new Set(params.expectedNums);
  const byNum = new Map<number, T>();
  for (const item of params.parseReply(params.initialParsedObj)) {
    if (expectedSet.has(item.num) && !byNum.has(item.num)) {
      byNum.set(item.num, item);
    }
  }
  const missingNums = params.expectedNums.filter(n => !byNum.has(n));
  if (missingNums.length === 0) {
    return { byNum, stillMissing: [], retryLayersSendBackFailed: false };
  }
  const retryRes = await callDashboardModelWithRetry(
    params.cp,
    params.transports,
    {
      ...params.retrySpec,
      userPrompt: params.buildMissingUserPrompt(missingNums),
      maxAttempts: 1,
    },
    params.addedCosts,
    params.stepDeadlineMs,
    params.warningsOut,
  );
  if (retryRes.record.attempt_status === 'OK' && retryRes.parsedObj) {
    for (const item of params.parseReply(retryRes.parsedObj)) {
      if (expectedSet.has(item.num) && !byNum.has(item.num)) {
        byNum.set(item.num, item);
      }
    }
  }
  const stillMissing = params.expectedNums.filter(n => !byNum.has(n));
  return {
    byNum,
    stillMissing,
    retryLayersSendBackFailed: Boolean(retryRes.record.layers_sendback_failed),
    ...(retryRes.record.refusals_held ? { retryRefusalsHeld: retryRes.record.refusals_held } : {}),
  };
}

export function parseBackupAuditFlagsWithMeta(
  obj: Record<string, unknown> | null,
  rounds: Record<string, string | undefined>,
  dedupLexText: string,
  validStep1Idxs?: Set<number>,
): { flags: BadTestimonyBackupAuditFlag[]; droppedCount: number; hadUnreadableFlags: boolean } {
  const hasArray = Array.isArray(obj?.flags);
  const rawFlags = hasArray ? (obj!.flags as unknown[]) : [];
  const out: BadTestimonyBackupAuditFlag[] = [];
  let droppedCount = 0;
  for (const item of rawFlags) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      droppedCount++;
      continue;
    }
    const rec = item as Record<string, unknown>;
    const rawIdx = rec.step1_idx;
    const hasNumericIdx =
      typeof rawIdx === 'number' || (typeof rawIdx === 'string' && rawIdx.trim() !== '');
    const idx = hasNumericIdx ? Number(rawIdx) : NaN;
    const ft = String(rec.flag_type || '').toUpperCase().trim();
    if (!Number.isInteger(idx) || idx < 0) {
      droppedCount++;
      continue;
    }
    if (validStep1Idxs && !validStep1Idxs.has(idx)) {
      droppedCount++;
      continue;
    }
    if (ft !== 'FLAG_FALSE_POSITIVE' && ft !== 'FLAG_CLASS_OR_CURE') {
      droppedCount++;
      continue;
    }
    const evidenceQuote = String(rec.evidence_quote || '').trim();
    const verified = verifyBackupFlagEvidence(evidenceQuote, rounds, dedupLexText);
    const parsedFlagLayers = parseLayersRecord(rec.layers);
    const parsedFlagStmt = statementOf(rec);
    out.push({
      step1_idx: idx,
      flag_type: ft,
      reason_code: String(rec.reason_code || 'UNSPECIFIED').toUpperCase().trim(),
      evidence_quote: evidenceQuote,
      suggested_curing_quote:
        rec.suggested_curing_quote != null && String(rec.suggested_curing_quote).trim()
          ? String(rec.suggested_curing_quote).trim()
          : null,
      explanation: String(rec.explanation || '').trim(),
      evidence_verified: verified,
      ...(parsedFlagLayers ? { layers: parsedFlagLayers } : {}),
      ...(parsedFlagStmt ? { statement: parsedFlagStmt } : {}),
    });
  }
  return {
    flags: out,
    droppedCount,
    hadUnreadableFlags: !hasArray || droppedCount > 0,
  };
}

function parseBackupAuditFlags(
  obj: Record<string, unknown> | null,
  rounds: Record<string, string | undefined>,
  dedupLexText: string,
): BadTestimonyBackupAuditFlag[] {
  return parseBackupAuditFlagsWithMeta(obj, rounds, dedupLexText).flags;
}

function parseSendBackDecisions(obj: Record<string, unknown> | null): {
  decisions: BadTestimonySendBackDecision[];
  missedClass1Decisions: BadTestimonyMissedClass1Decision[];
} {
  const rawDecs = Array.isArray(obj?.decisions) ? obj.decisions : [];
  const decisions: BadTestimonySendBackDecision[] = [];
  for (const item of rawDecs) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const idx = Number(rec.step1_idx);
    const act = String(rec.action || '').toUpperCase().trim();
    if (!Number.isInteger(idx)) continue;
    if (act !== 'KEEP' && act !== 'REVISE' && act !== 'WITHDRAW') continue;
    const parsedDecLayers = parseLayersRecord(rec.layers);
    const parsedDecStmt = statementOf(rec);
    decisions.push({
      step1_idx: idx,
      action: act,
      rationale: String(rec.rationale || '').trim(),
      updated_entry:
        rec.updated_entry && typeof rec.updated_entry === 'object' && !Array.isArray(rec.updated_entry)
          ? (rec.updated_entry as Record<string, unknown>)
          : null,
      ...(parsedDecLayers ? { layers: parsedDecLayers } : {}),
      ...(parsedDecStmt ? { statement: parsedDecStmt } : {}),
    });
  }

  const rawMc = Array.isArray(obj?.missed_class1_decisions) ? obj.missed_class1_decisions : [];
  const missedClass1Decisions: BadTestimonyMissedClass1Decision[] = [];
  for (const item of rawMc) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const flagId = String(rec.flag_id || '').trim();
    const act = String(rec.action || '').toUpperCase().trim();
    if (!flagId) continue;
    if (act !== 'ACCEPT' && act !== 'REJECT') continue;
    const parsedMcLayers = parseLayersRecord(rec.layers);
    missedClass1Decisions.push({
      flag_id: flagId,
      action: act,
      rationale: String(rec.rationale || '').trim(),
      accepted_entry:
        rec.accepted_entry && typeof rec.accepted_entry === 'object' && !Array.isArray(rec.accepted_entry)
          ? (rec.accepted_entry as Record<string, unknown>)
          : null,
      ...(parsedMcLayers ? { layers: parsedMcLayers } : {}),
      ...(circularChecksEnabled() && typeof rec.changed_because === 'string' ? { changed_because: rec.changed_because.trim() } : {}),
    });
  }

  return { decisions, missedClass1Decisions };
}

/**
 * Deterministic initial sign-off evaluation (`0` LLM calls).
 * Used in `PANEL_JUDGING` so sequential retry LLM calls never stack onto `PANEL_JUDGING`'s 800s budget;
 * retries run in parallel in dedicated `PANEL_DASHBOARD_SIGNOFF_RETRY` when enabled.
 */
export function evaluateDashboardSignOffInitial(
  state: BadTestimonyDashboardState | null | undefined,
  params: {
    seat: string;
    role: BadTestimonySignOffRole;
    model: string;
    stage: string;
    firstReplyText: string;
    scope?: BadTestimonySignOffScope;
    /** Numbers answered in an earlier request of the same judge. */
    storedNums?: number[];
  },
): BadTestimonyDashboardState | null {
  if (!state || !state.enabled) return state ?? null;
  const scope: BadTestimonySignOffScope = params.scope || 'BOTH';
  const firstRecord = extractDashboardSignOffFromReply(
    params.firstReplyText,
    params.seat,
    params.role,
    params.model,
    params.stage,
    state,
    false,
    scope,
    params.storedNums,
  );
  return recordDashboardSignOff(state, firstRecord);
}

/**
 * Parallel-safe 1-shot sign-off retry runner for a single seat (called via `Promise.all` inside
 * dedicated `PANEL_DASHBOARD_SIGNOFF_RETRY` step so Vercel 800s caps are never stacked).
 * Fails closed (`0` LLM calls) when `enforceSignOffRetry=false` or retry prompt slot is empty (`Ruling 77`).
 */
export async function runDashboardSignOffRetryForSeat(
  cp: DebateCheckpoint,
  state: BadTestimonyDashboardState,
  transports: OrchestratorTransports | undefined,
  params: {
    seat: string;
    role: BadTestimonySignOffRole;
    fam: ProviderFamily;
    model: string;
    stage: string;
    baseMessages: Array<{ role: string; content: string }>;
    firstReplyText: string;
    maxTokens: number;
    timeoutMs: number;
    stepDeadlineMs?: number;
    scope?: BadTestimonySignOffScope;
  },
): Promise<{ record: ReturnType<typeof extractDashboardSignOffFromReply>; costs: CallCostEntry[] } | null> {
  if (!state.enabled || !state.config.enforceSignOffRetry || state.config.maxSignOffRetries < 1 || !transports?.llm) {
    return null;
  }
  const { prompts } = resolveBadTestimonyPrompts(state.config);
  if (!prompts.signOffRetryPrompt.trim()) {
    return null;
  }
  const scope: BadTestimonySignOffScope = params.scope || 'BOTH';
  const existing = (state.sign_offs || []).find(
    r => r.seat === params.seat && r.stage === params.stage,
  );
  const firstRecord =
    existing ||
    extractDashboardSignOffFromReply(
      params.firstReplyText,
      params.seat,
      params.role,
      params.model,
      params.stage,
      state,
      false,
      scope,
    );
  if (firstRecord.retry_used) return null;
  const cov = validateDashboardSignOffCoverage(state, firstRecord, scope);
  if (cov.complete) return null;

  const costs: CallCostEntry[] = [];
  const retryStage = `${params.stage}_DASHBOARD_SIGNOFF_RETRY`;
  const retryPrompt = buildDashboardSignOffRetryMessage(cov.missing_entry_ids, state);
  const retryMsgs: Array<{ role: string; content: string }> = [
    ...params.baseMessages,
    { role: 'assistant', content: params.firstReplyText },
    { role: 'user', content: retryPrompt },
  ];
  const t0 = Date.now();
  try {
    const retryRes = await transports.llm.call({
      stage: retryStage,
      seat: params.seat,
      fam: params.fam,
      model: params.model,
      max_tokens: params.maxTokens,
      timeout_ms: params.timeoutMs,
      ...(params.stepDeadlineMs ? { stepDeadlineMs: params.stepDeadlineMs } : {}),
      cache_key: `${cp.run_token}:btd_signoff:${params.seat}:${params.stage}`,
      conv_id: `${cp.run_token}:btd_signoff:${params.seat}`,
      messages: retryMsgs,
    });
    costs.push(toDashboardCallCostEntry(retryStage, params.seat, params.model, retryRes));
    const retryRec = extractDashboardSignOffFromReply(
      retryRes.text,
      params.seat,
      params.role,
      params.model,
      params.stage,
      state,
      true,
      scope,
    );
    const merged = mergeDashboardSignOffRetry(firstRecord, retryRec, state, scope);
    return { record: merged, costs };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    costs.push(
      toDashboardFailedCallCostEntry(retryStage, params.seat, params.model, Date.now() - t0, msg),
    );
    return {
      record: {
        ...firstRecord,
        retry_used: true,
        status: 'UNANSWERED',
        note: `UNANSWERED after retry error (${msg.slice(0, 160)}): missing=[${cov.missing_entry_ids.join(',')}]`,
      },
      costs,
    };
  }
}

/**
 * In-code sign-off & passive `PASSED OVER` evaluator (`WALL-16695` #4 + `WALL-16698` #6):
 * - Always records passive `PASSED OVER` + sign-off coverage when `state.enabled === true` (`0` LLM calls in Phase I).
 * - When `state.config.enforceSignOffRetry === true` (Phase II) and required entries are missing,
 *   fires at most 1 retry ask (`*_DASHBOARD_SIGNOFF_RETRY`), merges replies, and marks any still-missing
 *   entries `UNANSWERED` (`WALL-16512` #5 / `16514`). Zero standalone verdict authority.
 */
export async function evaluateDashboardSignOffWithOptionalRetry(
  cp: DebateCheckpoint,
  state: BadTestimonyDashboardState | null | undefined,
  transports: OrchestratorTransports | undefined,
  params: {
    seat: string;
    role: BadTestimonySignOffRole;
    fam: ProviderFamily;
    model: string;
    stage: string;
    baseMessages: Array<{ role: string; content: string }>;
    firstReplyText: string;
    maxTokens: number;
    timeoutMs: number;
    stepDeadlineMs?: number;
    addedCosts: CallCostEntry[];
    scope?: BadTestimonySignOffScope;
    /** Numbers this seat answered in its acknowledgment. */
    storedNums?: number[];
    /** The only numbers this seat was asked for, where it was not asked for all. */
    askedNums?: number[] | null;
  },
): Promise<BadTestimonyDashboardState | null> {
  if (!state || !state.enabled) return state ?? null;
  const scope: BadTestimonySignOffScope = params.scope || 'BOTH';
  const firstRecord = withoutChargesNotAsked(
    extractDashboardSignOffFromReply(
      params.firstReplyText,
      params.seat,
      params.role,
      params.model,
      params.stage,
      state,
      false,
      scope,
      params.storedNums,
    ),
    params.askedNums,
  );
  const covAll = validateDashboardSignOffCoverage(state, firstRecord, scope);
  const notAsked = covAll.missing_entry_ids.filter(id => !firstRecord.required_entry_ids.includes(id));
  const covMissing = covAll.missing_entry_ids.filter(id => !notAsked.includes(id));
  const cov = { ...covAll, complete: covMissing.length === 0, missing_entry_ids: covMissing };
  const allowRetry =
    state.config.enforceSignOffRetry &&
    state.config.maxSignOffRetries >= 1 &&
    !cov.complete &&
    Boolean(transports?.llm);

  if (!allowRetry || !transports?.llm) {
    return recordDashboardSignOff(state, firstRecord);
  }

  const retryStage = `${params.stage}_DASHBOARD_SIGNOFF_RETRY`;
  const retryPrompt = buildDashboardSignOffRetryMessage(cov.missing_entry_ids, state);
  const retryMsgs: Array<{ role: string; content: string }> = [
    ...params.baseMessages,
    { role: 'assistant', content: params.firstReplyText },
    { role: 'user', content: retryPrompt },
  ];
  const t0 = Date.now();
  try {
    const retryRes = await transports.llm.call({
      stage: retryStage,
      seat: params.seat,
      fam: params.fam,
      model: params.model,
      max_tokens: params.maxTokens,
      timeout_ms: params.timeoutMs,
      ...(params.stepDeadlineMs ? { stepDeadlineMs: params.stepDeadlineMs } : {}),
      cache_key: `${cp.run_token}:btd_signoff:${params.seat}:${params.stage}`,
      conv_id: `${cp.run_token}:btd_signoff:${params.seat}`,
      messages: retryMsgs,
    });
    params.addedCosts.push(toDashboardCallCostEntry(retryStage, params.seat, params.model, retryRes));
    const retryRec = extractDashboardSignOffFromReply(
      retryRes.text,
      params.seat,
      params.role,
      params.model,
      params.stage,
      state,
      true,
      scope,
    );
    const merged = withoutChargesNotAsked(mergeDashboardSignOffRetry(firstRecord, retryRec, state, scope), params.askedNums);
    return recordDashboardSignOff(state, merged);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    params.addedCosts.push(
      toDashboardFailedCallCostEntry(retryStage, params.seat, params.model, Date.now() - t0, msg),
    );
    return recordDashboardSignOff(state, {
      ...firstRecord,
      retry_used: true,
      status: 'UNANSWERED',
      note: `UNANSWERED after retry error (${msg.slice(0, 160)}): missing=[${cov.missing_entry_ids.join(',')}]`,
    });
  }
}

/**
 * Dedicated stage (`BAD_TESTIMONY_DASHBOARD`):
 * - Clean no-op when `config.enabled === false` (`0` LLM calls, advances to `PANEL_BUILD`).
 * - Part A (code-only Positions page: keystone + numbered grants + later restated keystones +
 *   opponent contradiction charges) runs deterministically with `0` LLM calls and can stand alone
 *   (`partAEnabled: true, partBEnabled: false`).
 * - Part B (Admin + Backup 4-class Testimony) runs only when `partBEnabled === true` AND the
 *   operator-approved prompt slot is populated (`prompts.step1SystemPrompt.trim().length > 0`).
 * - Stores complete audit state in `cp.bad_testimony_dashboard` with ZERO standalone verdict authority.
 */
export async function stageBadTestimonyDashboard(
  cp: DebateCheckpoint,
  transports?: OrchestratorTransports,
  stepDeadlineMs?: number,
): Promise<DebateCheckpoint> {
  const cfg = resolveBadTestimonyDashboardConfig(cp.request?.bad_testimony_dashboard);
  if (!cfg.enabled) {
    return {
      ...cp,
      stage_cursor: 'PANEL_BUILD',
    };
  }

  const { prompts: fixedPrompts, promptsStatus } = resolveBadTestimonyPrompts(cfg);
  const prompts = withDeclaredActsIn(fixedPrompts, approvedActsOf(cp));
  const roundsRec = (cp.rounds || {}) as Record<string, string | undefined>;
  const hasAnyRound = ROUND_ORDER.some(([k]) => Boolean(String(roundsRec[k] || '').trim()));
  if (!hasAnyRound) {
    const skippedState: BadTestimonyDashboardState = {
      enabled: true,
      zero_verdict_authority: true,
      prompts_status: promptsStatus,
      status: 'SKIPPED_NO_ROUNDS',
      config: cfg,
      keystone_grants_entries: [],
      admin_step1: null,
      backup_step1: null,
      admin_step1_validation: null,
      backup_step1_validation: null,
      missed_class1_candidates: [],
      step2_skipped_reason: 'No debate rounds present in checkpoint.',
      backup_audit_step2: null,
      backup_audit_flags: [],
      admin_sendback_step2: null,
      admin_sendback_decisions: [],
      admin_sendback_missed_class1_decisions: [],
      admin_step2_validation: null,
      final_entries: [],
      warnings: ['Dashboard skipped: no debate rounds present.'],
      sign_offs: [],
      completed_at: new Date().toISOString(),
    };
    return {
      ...cp,
      bad_testimony_dashboard: skippedState,
      stage_cursor: 'PANEL_BUILD',
    };
  }

  // Part A: pure deterministic code-only Positions page (0 LLM calls).
  // F10 / item f: stops completely when Part A wording slots are empty, just as Part B does.
  const partASlotsPopulated = hasApprovedPartAPrompts(cfg);
  const keystoneGrantsEntries =
    cfg.partAEnabled && partASlotsPopulated
      ? withNullSides(nullKeystones(cp), buildKeystoneVsGrantsEntries(roundsRec, cp.canonical_checklist))
      : [];

  // Draft 11 Slice (a) (`readingsEnabled=true`): run Step 1 (P5 + P1) in this step and hand off
  // Step 2 (P2 + P3 + P4) to `BAD_TESTIMONY_DASHBOARD_STEP2` so every step stays well under Vercel 800s.
  if (cfg.readingsEnabled && transports?.llm) {
    const notStatedLines = (cp.assume_check?.both_not_stated || [])
      .map(x => {
        const side = String((x as { side?: string }).side || '').toUpperCase();
        const fact = String((x as { fact?: string }).fact || '').trim();
        return fact ? `${side ? `${side}: ` : ''}${fact}` : '';
      })
      .filter(Boolean);
    return stageLastReadingStep1(cp, transports, notStatedLines, stepDeadlineMs);
  }

  if (!cfg.partBEnabled) {
    if (cfg.partAEnabled && !partASlotsPopulated) {
      const reason =
        'Part A skipped: DASHBOARD_JUDGE_HEADER_SLOT / DASHBOARD_KEYSTONE_QUESTION_SLOT are empty pending operator approval (Ruling 77 / F10).';
      const skippedPartAState: BadTestimonyDashboardState = {
        enabled: true,
        zero_verdict_authority: true,
        prompts_status: promptsStatus,
        status: 'SKIPPED_UNAPPROVED_PROMPT_SLOT',
        config: cfg,
        keystone_grants_entries: [],
        admin_step1: null,
        backup_step1: null,
        admin_step1_validation: null,
        backup_step1_validation: null,
        missed_class1_candidates: [],
        step2_skipped_reason: reason,
        backup_audit_step2: null,
        backup_audit_flags: [],
        admin_sendback_step2: null,
        admin_sendback_decisions: [],
        admin_sendback_missed_class1_decisions: [],
        admin_step2_validation: null,
        final_entries: [],
        warnings: [reason],
        sign_offs: [],
        completed_at: new Date().toISOString(),
      };
      return {
        ...cp,
        bad_testimony_dashboard: skippedPartAState,
        stage_cursor: 'PANEL_BUILD',
      };
    }
    const partAOnlyState: BadTestimonyDashboardState = {
      enabled: true,
      zero_verdict_authority: true,
      prompts_status: promptsStatus,
      status: 'PART_A_ONLY',
      config: cfg,
      keystone_grants_entries: keystoneGrantsEntries,
      admin_step1: null,
      backup_step1: null,
      admin_step1_validation: null,
      backup_step1_validation: null,
      missed_class1_candidates: [],
      step2_skipped_reason: 'Part B disabled (Part A standalone mode).',
      backup_audit_step2: null,
      backup_audit_flags: [],
      admin_sendback_step2: null,
      admin_sendback_decisions: [],
      admin_sendback_missed_class1_decisions: [],
      admin_step2_validation: null,
      final_entries: [],
      warnings: [],
      sign_offs: [],
      completed_at: new Date().toISOString(),
    };
    if (cfg.order7KeystoneConcedeEnabled && keystonesToRead(keystoneGrantsEntries).length > 0 && transports?.llm) {
      const addedCosts: CallCostEntry[] = [];
      const warnings: string[] = [];
      const readingNotes: string[] = [];
      const o7 = await runOrder7AfterRound4({
        cp,
        transports,
        cfg,
        prevDash: cp.bad_testimony_dashboard,
        keystoneGrantsEntries,
        rounds: roundsRec,
        addedCosts,
        warnings,
        readingNotes,
        entryReadingRun: false,
      });
      const { entered_conceded_links } = computePhase2ConcedeCounts([], o7.keystoneDecisions, {
        concedeByCountEnabled: cfg.concedeByCountEnabled,
        order7KeystoneConcedeEnabled: true,
        rounds: roundsRec,
      });
      const standaloneOrder7State: BadTestimonyDashboardState = {
        ...partAOnlyState,
        status: 'COMPLETED',
        warnings,
        phase2_ledger: [],
        phase2_entered_conceded: concedesOfNullKeystonesOut(entered_conceded_links, nullKeystones(cp)),
        phase2_reading_notes: readingNotes,
        order7_posture: o7.order7Posture,
        order7_sort: o7.order7Sort,
        order7_keystone: o7.order7Keystone,
      };
      return {
        ...cp,
        bad_testimony_dashboard: standaloneOrder7State,
        call_costs: [...cp.call_costs, ...addedCosts],
        stage_cursor: 'PANEL_BUILD',
      };
    }
    return {
      ...cp,
      bad_testimony_dashboard: partAOnlyState,
      stage_cursor: 'PANEL_BUILD',
    };
  }

  // Fail closed on unapproved empty prompt slots (W3 / Ruling 77) or absent LLM transport.
  if (!prompts.step1SystemPrompt.trim() || !transports?.llm) {
    const reason = !prompts.step1SystemPrompt.trim()
      ? 'Part B skipped: DASHBOARD_ADMIN_STEP1_PROMPT_SLOT is empty pending operator approval (Ruling 77).'
      : 'Part B skipped: LLM transport unavailable.';
    const unapprovedState: BadTestimonyDashboardState = {
      enabled: true,
      zero_verdict_authority: true,
      prompts_status: promptsStatus,
      status: 'SKIPPED_UNAPPROVED_PROMPT_SLOT',
      config: cfg,
      keystone_grants_entries: keystoneGrantsEntries,
      admin_step1: null,
      backup_step1: null,
      admin_step1_validation: null,
      backup_step1_validation: null,
      missed_class1_candidates: [],
      step2_skipped_reason: reason,
      backup_audit_step2: null,
      backup_audit_flags: [],
      admin_sendback_step2: null,
      admin_sendback_decisions: [],
      admin_sendback_missed_class1_decisions: [],
      admin_step2_validation: null,
      final_entries: [],
      warnings: [reason],
      sign_offs: [],
      completed_at: new Date().toISOString(),
    };
    return {
      ...cp,
      bad_testimony_dashboard: unapprovedState,
      stage_cursor: 'PANEL_BUILD',
    };
  }

  const addedCosts: CallCostEntry[] = [];
  const warnings: string[] = [];
  recordAdminReaderPostureFallbackWarning(
    cp.reader_posture_exchanges?.btd_admin,
    cfg.adminModel,
    warnings,
  );
  recordBackupReaderPostureFallbackWarning(
    cp.reader_posture_exchanges?.btd_backup,
    cfg.backupModel,
    warnings,
  );
  const { lex, unnumberedAdded, wordFormLines, cpWithAdded } = await resolveDashboardLexiconSheet(cp, transports);
  const step1UserPrompt = buildUserPromptStep1(cpWithAdded);

  // Step 1: Blind independent Admin + Backup passes in parallel.
  const [adminStep1Res, backupStep1Res] = await Promise.all([
    callDashboardModelWithRetry(
      cp,
      transports,
      {
        role: 'ADMIN_STEP1',
        stage: 'BAD_TESTIMONY_DASHBOARD_ADMIN_STEP1',
        seat: 'btd_admin',
        model: cfg.adminModel,
        fam: cfg.adminFam,
        maxTokens: cfg.adminMaxTokens,
        temperature: cfg.adminTemperature,
        timeoutMs: cfg.adminTimeoutMs,
        stream: cfg.adminFam === 'zai',
        systemPrompt: prompts.step1SystemPrompt,
        userPrompt: step1UserPrompt,
        requiredArrayKey: 'entries',
      },
      addedCosts,
      undefined,
      warnings,
    ),
    callDashboardModelWithRetry(
      cp,
      transports,
      {
        role: 'BACKUP_STEP1',
        stage: 'BAD_TESTIMONY_DASHBOARD_BACKUP_STEP1',
        seat: 'btd_backup',
        model: cfg.backupModel,
        fam: cfg.backupFam,
        maxTokens: cfg.backupMaxCompletionTokens,
        temperature: null,
        timeoutMs: cfg.backupTimeoutMs,
        stream: false,
        systemPrompt: prompts.step1SystemPrompt,
        userPrompt: step1UserPrompt,
        requiredArrayKey: 'entries',
      },
      addedCosts,
      undefined,
      warnings,
    ),
  ]);

  const backupStep1Validation: BadTestimonyValidationResult | null =
    backupStep1Res.record.attempt_status === 'OK' && backupStep1Res.parsedObj
      ? validateCardsDeterministic(
          backupStep1Res.parsedObj.entries as unknown[],
          roundsRec,
          lex.servedMap,
          { addedSheetMap: lex.addedMap },
        )
      : null;

  if (backupStep1Res.record.attempt_status === 'NO_RESULT') {
    warnings.push(
      `Backup Step 1 (${cfg.backupModel}) ended NO_RESULT after ${backupStep1Res.record.attempts.length} attempts: ${backupStep1Res.record.error || 'unknown error'}`,
    );
  }

  // Section 4.4 + N5 rule: if Admin Step 1 ends NO_RESULT, NEVER count as raised_count=0 and SKIP Step 2.
  // - If Backup Step 1 succeeded (`backupStep1Validation !== null`), show Backup's validated list
  //   marked `BACKUP_ONLY` ("backup only", N5).
  // - If BOTH Admin and Backup fail, mark status `NOT_MADE` (never blank per WALL-16698 #3).
  if (adminStep1Res.record.attempt_status === 'NO_RESULT' || !adminStep1Res.parsedObj) {
    warnings.push(
      `Admin Step 1 (${cfg.adminModel}) ended NO_RESULT after ${adminStep1Res.record.attempts.length} attempts: ${adminStep1Res.record.error || 'unknown error'}`,
    );
    const hasBackupList = Boolean(
      backupStep1Res.record.attempt_status === 'OK' && backupStep1Validation !== null,
    );
    const backupOnlyEntries =
      hasBackupList && backupStep1Validation
        ? attachDashboardDisplayMetadata(backupStep1Validation.kept, false, [], [], [])
        : [];
    if (hasBackupList) {
      warnings.push(
        `Admin Step 1 failed; showing Backup Step 1 (${cfg.backupModel}) validated entries marked "backup only" (N5).`,
      );
    }
    const backupOnlyHeldLinkQuestions = mergeHeldLinkQuestions(
      undefined,
      (backupStep1Validation?.held_link_questions || []).map(h => ({ ...h, reader: 'LUNA' as const })),
    );
    const fallbackState: BadTestimonyDashboardState = {
      enabled: true,
      zero_verdict_authority: true,
      prompts_status: promptsStatus,
      status: hasBackupList ? 'BACKUP_ONLY' : 'NOT_MADE',
      config: cfg,
      keystone_grants_entries: keystoneGrantsEntries,
      admin_step1: adminStep1Res.record,
      backup_step1: backupStep1Res.record,
      admin_step1_validation: null,
      backup_step1_validation: backupStep1Validation,
      missed_class1_candidates: [],
      step2_skipped_reason: hasBackupList
        ? 'Admin Step 1 ended NO_RESULT (Section 4.4); showing Backup Step 1 list marked "backup only" and skipping Step 2.'
        : 'Admin Step 1 and Backup Step 1 both ended NO_RESULT (Section 4.4); Part B marked NOT MADE.',
      backup_audit_step2: null,
      backup_audit_flags: [],
      admin_sendback_step2: null,
      admin_sendback_decisions: [],
      admin_sendback_missed_class1_decisions: [],
      admin_step2_validation: null,
      final_entries: backupOnlyEntries,
      warnings,
      sign_offs: [],
      ...(backupOnlyHeldLinkQuestions.length > 0 ? { class2_held_link_questions: backupOnlyHeldLinkQuestions } : {}),
      ...(unnumberedAdded.length > 0 ? { unnumbered_l2_added: unnumberedAdded } : {}),
      ...(wordFormLines.length > 0 ? { word_form_lines: wordFormLines } : {}),
      completed_at: new Date().toISOString(),
    };
    return {
      ...cp,
      bad_testimony_dashboard: fallbackState,
      call_costs: [...cp.call_costs, ...addedCosts],
      stage_cursor: 'PANEL_BUILD',
    };
  }

  const adminStep1Validation = validateCardsDeterministic(
    adminStep1Res.parsedObj.entries as unknown[],
    roundsRec,
    lex.servedMap,
    { addedSheetMap: lex.addedMap },
  );
  const missedClass1Candidates = backupStep1Validation
    ? diffMissedClass1Candidates(adminStep1Validation.kept, backupStep1Validation.kept)
    : [];

  // Sub-phase checkpoint split (`#5221` / Vercel Pro 800s safety): persist Step 1 results
  // immediately and hand off to dedicated `BAD_TESTIMONY_DASHBOARD_STEP2` step so Step 1
  // (Admin 720s + Backup 480s) and Step 2 (Backup Audit 480s + Admin Send-Back 720s) never
  // stack in a single 800s Fluid Compute invocation.
  const step1HeldLinkQuestions = mergeHeldLinkQuestions(undefined, [
    ...adminStep1Validation.held_link_questions.map(h => ({ ...h, reader: 'GLM' as const })),
    ...(backupStep1Validation?.held_link_questions || []).map(h => ({ ...h, reader: 'LUNA' as const })),
  ]);
  const adminStep1LinkSteps: Phase2LinkStepItem[] = circularStepDraft5Enabled()
    ? parsePhase2LinkSteps(adminStep1Res.parsedObj.link_steps, adminStep1Validation.kept).items
    : [];
  const backupStep1LinkSteps: Phase2LinkStepItem[] =
    circularStepDraft5Enabled() && backupStep1Res.parsedObj
      ? parsePhase2LinkSteps(backupStep1Res.parsedObj.link_steps, backupStep1Validation?.kept).items
      : [];
  const step1State: BadTestimonyDashboardState = {
    enabled: true,
    zero_verdict_authority: true,
    prompts_status: promptsStatus,
    status: 'STEP1_COMPLETE',
    config: cfg,
    keystone_grants_entries: keystoneGrantsEntries,
    admin_step1: adminStep1Res.record,
    backup_step1: backupStep1Res.record,
    admin_step1_validation: adminStep1Validation,
    backup_step1_validation: backupStep1Validation,
    missed_class1_candidates: missedClass1Candidates,
    step2_skipped_reason: null,
    backup_audit_step2: null,
    backup_audit_flags: [],
    admin_sendback_step2: null,
    admin_sendback_decisions: [],
    admin_sendback_missed_class1_decisions: [],
    admin_step2_validation: null,
    final_entries: [],
    warnings,
    sign_offs: [],
    ...(step1HeldLinkQuestions.length > 0 ? { class2_held_link_questions: step1HeldLinkQuestions } : {}),
    ...(cp.bad_testimony_dashboard?.class2_link_question_call
      ? { class2_link_question_call: cp.bad_testimony_dashboard.class2_link_question_call }
      : {}),
    ...(cp.bad_testimony_dashboard?.class2_link_question_decisions?.length
      ? { class2_link_question_decisions: cp.bad_testimony_dashboard.class2_link_question_decisions }
      : {}),
    ...(unnumberedAdded.length > 0 ? { unnumbered_l2_added: unnumberedAdded } : {}),
    ...(wordFormLines.length > 0 ? { word_form_lines: wordFormLines } : {}),
    ...(adminStep1LinkSteps.length > 0 ? { admin_step1_link_steps: adminStep1LinkSteps } : {}),
    ...(backupStep1LinkSteps.length > 0 ? { backup_step1_link_steps: backupStep1LinkSteps } : {}),
    completed_at: null,
  };

  return {
    ...cp,
    bad_testimony_dashboard: step1State,
    call_costs: [...cp.call_costs, ...addedCosts],
    stage_cursor: 'BAD_TESTIMONY_DASHBOARD_STEP2',
  };
}

/**
 * Dedicated Step 2 checkpointed sub-phase (`BAD_TESTIMONY_DASHBOARD_STEP2`):
 * Runs conditional Backup Audit Pass (Step 2a) + conditional Admin Send-Back Pass (Step 2b, max 1 pass),
 * attaches display metadata, marks `status: 'COMPLETED'`, and advances to `PANEL_BUILD`.
 * Clean `0`-call no-op pass-through to `PANEL_BUILD` when Step 1 is not `STEP1_COMPLETE`.
 */
export async function stageBadTestimonyDashboardStep2(
  cp: DebateCheckpoint,
  transports?: OrchestratorTransports,
  stepDeadlineMs?: number,
): Promise<DebateCheckpoint> {
  const prev = cp.bad_testimony_dashboard;
  if (prev?.enabled && prev.phase2_pending_step?.after_round === 4 && transports?.llm) {
    return stagePhase2ReadingsStep2(cp, transports, 4, stepDeadlineMs);
  }
  if (!prev || !prev.enabled || prev.status !== 'STEP1_COMPLETE' || !prev.admin_step1_validation) {
    return {
      ...cp,
      stage_cursor: 'PANEL_BUILD',
    };
  }

  const cfg = prev.config || resolveBadTestimonyDashboardConfig(cp.request?.bad_testimony_dashboard);
  const { prompts: fixedPrompts } = resolveBadTestimonyPrompts(cfg);
  const prompts = withDeclaredActsIn(fixedPrompts, approvedActsOf(cp));
  const roundsRec = (cp.rounds || {}) as Record<string, string | undefined>;
  const { lex, unnumberedAdded, wordFormLines, cpWithAdded } =
    prev.unnumbered_l2_added !== undefined && (!circularStepDraft5Enabled() || prev.word_form_lines !== undefined)
      ? {
          lex: buildDashboardLexiconSheet(cp),
          unnumberedAdded: prev.unnumbered_l2_added,
          wordFormLines: prev.word_form_lines || [],
          cpWithAdded: cp,
        }
      : await resolveDashboardLexiconSheet(cp, transports);
  const addedCosts: CallCostEntry[] = [];
  const warnings = [...(prev.warnings || [])];
  const adminStep1Validation = prev.admin_step1_validation;
  const missedClass1Candidates = prev.missed_class1_candidates || [];
  const adminOpenEntries = adminStep1Validation.kept.filter(e => isOpenCloseState(e.status_at_close));

  // Step 2a: Conditional Backup Audit Pass (fires ONLY if Admin Step 1 has >= 1 validated OPEN entry and slot populated).
  let backupAuditStep2: BadTestimonyCallRecord | null = null;
  let backupAuditFlags: BadTestimonyBackupAuditFlag[] = [];
  if (adminOpenEntries.length >= 1 && prompts.backupAuditSystemPrompt.trim() && transports?.llm) {
    recordBackupReaderPostureFallbackWarning(
      cp.reader_posture_exchanges?.btd_backup,
      cfg.backupModel,
      warnings,
    );
    const auditUserPrompt = buildBackupAuditUserPrompt(cpWithAdded, adminOpenEntries);
    const auditRes = await callDashboardModelWithRetry(
      cp,
      transports,
      {
        role: 'BACKUP_AUDIT_STEP2',
        stage: 'BAD_TESTIMONY_DASHBOARD_BACKUP_AUDIT',
        seat: 'btd_backup',
        model: cfg.backupModel,
        fam: cfg.backupFam,
        maxTokens: cfg.backupMaxCompletionTokens,
        temperature: null,
        timeoutMs: cfg.backupTimeoutMs,
        stream: false,
        systemPrompt: prompts.backupAuditSystemPrompt,
        userPrompt: auditUserPrompt,
        requiredArrayKey: 'flags',
      },
      addedCosts,
      undefined,
      warnings,
    );
    backupAuditStep2 = auditRes.record;
    if (auditRes.record.attempt_status === 'OK' && auditRes.parsedObj) {
      backupAuditFlags = parseBackupAuditFlags(auditRes.parsedObj, roundsRec, lex.text);
      const unverifiedCount = backupAuditFlags.filter(f => !f.evidence_verified).length;
      if (unverifiedCount > 0) {
        warnings.push(`Backup Audit emitted ${unverifiedCount} flag(s) whose evidence_quote was not found verbatim in rounds or lexicon sheet.`);
      }
    } else if (auditRes.record.attempt_status === 'NO_RESULT') {
      warnings.push(
        `Backup Audit Step 2 (${cfg.backupModel}) ended NO_RESULT after ${auditRes.record.attempts.length} attempts: ${auditRes.record.error || 'unknown error'}`,
      );
    }
  }

  const verifiedBackupFlags = backupAuditFlags.filter(f => f.evidence_verified);
  const shouldRunSendBack =
    Boolean(transports?.llm) &&
    cfg.maxSendBackPasses >= 1 &&
    Boolean(prompts.adminSendBackSystemPrompt.trim()) &&
    (verifiedBackupFlags.length >= 1 ||
      missedClass1Candidates.length >= 1 ||
      adminStep1Validation.diagnostics.length >= 1);

  // Step 2b: Conditional Admin Pass 2 Self-Correction Send-Back (HARD MAX 1 PASS).
  let adminSendBackStep2: BadTestimonyCallRecord | null = null;
  let adminSendBackDecisions: BadTestimonySendBackDecision[] = [];
  let adminSendBackMissedC1Decisions: BadTestimonyMissedClass1Decision[] = [];
  let adminStep2Validation: BadTestimonyValidationResult | null = null;

  if (shouldRunSendBack && transports?.llm) {
    recordAdminReaderPostureFallbackWarning(
      cp.reader_posture_exchanges?.btd_admin,
      cfg.adminModel,
      warnings,
    );
    const sendBackUserPrompt = buildAdminSendBackUserPrompt(
      cpWithAdded,
      adminStep1Validation.kept,
      adminStep1Validation.diagnostics,
      verifiedBackupFlags,
      missedClass1Candidates,
      { ownLinkSteps: prev.admin_step1_link_steps },
    );
    const sbRes = await callDashboardModelWithRetry(
      cp,
      transports,
      {
        role: 'ADMIN_SENDBACK_STEP2',
        stage: 'BAD_TESTIMONY_DASHBOARD_ADMIN_SENDBACK',
        seat: 'btd_admin',
        model: cfg.adminModel,
        fam: cfg.adminFam,
        maxTokens: cfg.adminMaxTokens,
        temperature: cfg.adminTemperature,
        timeoutMs: cfg.adminTimeoutMs,
        stream: cfg.adminFam === 'zai',
        systemPrompt: prompts.adminSendBackSystemPrompt,
        userPrompt: sendBackUserPrompt,
        requiredArrayKey: 'decisions',
      },
      addedCosts,
      undefined,
      warnings,
    );
    adminSendBackStep2 = sbRes.record;
    if (sbRes.record.attempt_status === 'OK' && sbRes.parsedObj) {
      const parsed = parseSendBackDecisions(sbRes.parsedObj);
      adminSendBackDecisions = parsed.decisions;
      adminSendBackMissedC1Decisions = refuseUnfoundedAccepts(parsed.missedClass1Decisions, prev.admin_step1_link_steps, roundsRec);
      const candidateStep2List = mergeStep2Decisions(
        adminStep1Validation.kept,
        adminSendBackDecisions,
        adminSendBackMissedC1Decisions,
      );
      adminStep2Validation = validateCardsDeterministic(candidateStep2List, roundsRec, lex.servedMap, {
        addedSheetMap: lex.addedMap,
      });
    } else if (sbRes.record.attempt_status === 'NO_RESULT') {
      warnings.push(
        `Admin Send-Back Step 2 (${cfg.adminModel}) ended NO_RESULT after ${sbRes.record.attempts.length} attempts; retaining Step 1 validated entries.`,
      );
    }
  }

  const baseFinalEntries = adminStep2Validation ? adminStep2Validation.kept : adminStep1Validation.kept;
  const backupAuditRan = Boolean(backupAuditStep2 && backupAuditStep2.attempt_status === 'OK');
  const finalEntries = attachDashboardDisplayMetadata(
    baseFinalEntries,
    backupAuditRan,
    verifiedBackupFlags,
    adminSendBackDecisions,
    adminSendBackMissedC1Decisions,
  );

  for (const diag of (adminStep2Validation || adminStep1Validation).diagnostics) {
    warnings.push(`[${diag.code}] step1_idx=${diag.step1_idx}: ${JSON.stringify(diag.detail)}`);
  }

  const mergedLegacyStep2Held = mergeHeldLinkQuestions(
    prev.class2_held_link_questions,
    (adminStep2Validation?.held_link_questions || []).map(h => ({ ...h, reader: 'ADMIN_STEP2' as const })),
  );
  const state: BadTestimonyDashboardState = {
    ...prev,
    status: 'COMPLETED',
    backup_audit_step2: backupAuditStep2,
    backup_audit_flags: backupAuditFlags,
    admin_sendback_step2: adminSendBackStep2,
    admin_sendback_decisions: adminSendBackDecisions,
    ...(mergedLegacyStep2Held.length > 0 ? { class2_held_link_questions: mergedLegacyStep2Held } : {}),
    admin_sendback_missed_class1_decisions: adminSendBackMissedC1Decisions,
    admin_step2_validation: adminStep2Validation,
    final_entries: finalEntries,
    warnings,
    ...(unnumberedAdded.length > 0 ? { unnumbered_l2_added: unnumberedAdded } : {}),
    ...(wordFormLines.length > 0 ? { word_form_lines: wordFormLines } : {}),
    completed_at: new Date().toISOString(),
  };

  return {
    ...cp,
    bad_testimony_dashboard: state,
    call_costs: [...cp.call_costs, ...addedCosts],
    stage_cursor: 'PANEL_BUILD',
  };
}

function phase2NextStages(afterRound: 2 | 3 | 4): { step1: StageId; step2: StageId; done: StageId } {
  if (afterRound === 2) {
    return { step1: 'PHASE2_READINGS_R2_STEP1', step2: 'PHASE2_READINGS_R2_STEP2', done: 'ROUND_D3' };
  }
  if (afterRound === 3) {
    return { step1: 'PHASE2_READINGS_R3_STEP1', step2: 'PHASE2_READINGS_R3_STEP2', done: 'ROUND_D4' };
  }
  return { step1: 'BAD_TESTIMONY_DASHBOARD', step2: 'BAD_TESTIMONY_DASHBOARD_STEP2', done: 'PANEL_BUILD' };
}

function mergePhase2RoundReading(
  prevMap: Partial<Record<'R2' | 'R3' | 'R4', Phase2RoundReadingRecord>> | undefined,
  afterRound: 2 | 3 | 4,
  patch: Partial<Omit<Phase2RoundReadingRecord, 'after_round'>>,
): Partial<Record<'R2' | 'R3' | 'R4', Phase2RoundReadingRecord>> {
  const key = `R${afterRound}` as 'R2' | 'R3' | 'R4';
  const existing = prevMap?.[key];
  return {
    ...(prevMap || {}),
    [key]: {
      ...(existing || { after_round: afterRound }),
      ...patch,
      after_round: afterRound,
    },
  };
}

/**
 * Draft 11 Slice (a) Checkpointed Step 1 (`PHASE2_READINGS_R2_STEP1` / `PHASE2_READINGS_R3_STEP1`
 * / `BAD_TESTIMONY_DASHBOARD` when `readingsEnabled=true`):
 * - Item 4: computes `effectiveChecklist = resolveEffectiveCanonicalChecklist(cappedRounds, cp.canonical_checklist)`.
 * - Item 6: clamps all attempts to `stepDeadlineMs` (`PHASE2_STEP_BUDGET_MS`) and checkpoints between
 *   `P5` (+ early `ASSUME_CHECK`) and `P1` when `p5Targets.length > 0` so no step stacks `P5` + `P1`.
 * - Item 7 & 18: atomic all-or-nothing reading rollback (`pre_reading_ledger`); if `P5` or `P1` fails
 *   at `afterRound === 4`, still routes to Step 2 with `skip_p2_p3_match: true, step2_sub_phase: 'P4'`
 *   so `P4` runs cleanly.
 * - Item 16: passes `lex.text` into `applyP5ResponseUpdates` so CLASS 3 entries can be cured by the
 *   SERVED LEXICON SHEET.
 */
export async function runClass2LinkQuestionCall(params: {
  cp: DebateCheckpoint;
  transports: OrchestratorTransports;
  cfg: BadTestimonyDashboardConfig;
  afterRound: 2 | 3 | 4;
  adminHeldItems: BadTestimonyHeldLinkQuestion[];
  existingLedger: Phase2LedgerEntry[];
  cappedRounds: Record<string, string | undefined>;
  effectiveChecklist: ReturnType<typeof resolveEffectiveCanonicalChecklist>;
  lex: DashboardLexiconSheetResult;
  addedCosts: CallCostEntry[];
  stepDeadlineMs: number;
  warnings: string[];
}): Promise<{
  ledger: Phase2LedgerEntry[];
  callRecord: BadTestimonyCallRecord | null;
  decisions: Class2LinkQuestionDecision[];
}> {
  if (!class2LinkQuestionEnabled() || !params.transports?.llm) {
    return { ledger: params.existingLedger, callRecord: null, decisions: [] };
  }
  // §0 / #6238: only open admin-raised held entries not already entered in ledger.
  const dedupHeld: BadTestimonyHeldLinkQuestion[] = [];
  // WALL-18271 C 3: a step answered LEADS is not asked again while its words are unchanged; a HELD step may be.
  const clearedSteps = lastClass2LinkQuestionDecisions(
    params.cp.bad_testimony_dashboard?.class2_link_question_decisions,
  ).filter(d => d.outcome === 'CLEARED_LEADS');
  for (const h of params.adminHeldItems || []) {
    if (!isOpenCloseState(h.entry.status_at_close)) continue;
    if (dedupHeld.some(x => class2AnswerCoversStep(x.entry, h.entry))) continue;
    if (clearedSteps.some(d => class2AnswerCoversStep(d, h.entry))) continue;
    const alreadyEntered = params.existingLedger.some(
      ex =>
        ex.side === h.entry.side &&
        ex.dispute_kind !== 'ENTRY_MISMATCH' &&
        !((isDefenderClearedByBoth(ex) || isChallengerClearedByBoth(ex)) && ex.class !== h.entry.class) &&
        entriesOverlapSameLine(h.entry.quote, [ex.quote, ...ex.laid_quotes]),
    );
    if (alreadyEntered) continue;
    // WALL-18284 B 7: in one round the longer quotation is the one asked.
    for (let i = dedupHeld.length - 1; i >= 0; i--) {
      if (class2AnswerCoversStep(h.entry, dedupHeld[i].entry)) dedupHeld.splice(i, 1);
    }
    dedupHeld.push(h);
  }
  if (dedupHeld.length === 0) {
    return { ledger: params.existingLedger, callRecord: null, decisions: [] };
  }

  // WALL-18120 N2 / WALL-18121 #1: where a step's block is not found, hold immediately
  // (`block_not_found`, counts 0) without calling the model or entering on NO LINK SHOWN.
  const itemsWithBlock: BadTestimonyHeldLinkQuestion[] = [];
  const missingBlockDecisions: Class2LinkQuestionDecision[] = [];
  for (const h of dedupHeld) {
    const blockText =
      String(h.enclosing_block || '').trim() ||
      extractEnclosingBlock(String(params.cappedRounds[h.entry.round] || ''), h.entry.quote).trim();
    if (!blockText) {
      missingBlockDecisions.push({
        num: missingBlockDecisions.length + 1,
        after_round: params.afterRound,
        side: h.entry.side,
        round: h.entry.round,
        quote: h.entry.quote,
        answer: null,
        unlinked: null,
        layers: null,
        outcome: 'HELD',
        counts: 0,
        sendback_used: false,
        reason_held: 'block_not_found',
      });
      continue;
    }
    itemsWithBlock.push(h);
  }
  if (itemsWithBlock.length === 0) {
    return { ledger: params.existingLedger, callRecord: null, decisions: missingBlockDecisions };
  }

  recordBackupReaderPostureFallbackWarning(
    params.cp.reader_posture_exchanges?.btd_backup,
    params.cfg.backupModel,
    params.warnings,
  );

  const { userPrompt, itemContexts } = buildClass2LinkQuestionUserPrompt({
    topic: params.cp.request.topic,
    items: itemsWithBlock,
    rounds: params.cappedRounds,
    checklist: params.effectiveChecklist,
    servedMap: params.lex.servedMap,
    addedMap: params.lex.addedMap,
  });

  const stageName = `BAD_TESTIMONY_LINK_Q_R${params.afterRound}_LUNA`;
  const callRes = await callDashboardModelWithRetry(
    params.cp,
    params.transports,
    {
      role: 'BACKUP_LINK_QUESTION',
      stage: stageName,
      seat: 'btd_backup',
      model: params.cfg.backupModel,
      fam: params.cfg.backupFam,
      maxTokens: params.cfg.backupMaxCompletionTokens,
      temperature: null,
      timeoutMs: params.cfg.backupTimeoutMs,
      stream: false,
      systemPrompt: getClass2LinkQuestionSystemPrompt(),
      userPrompt,
      requiredArrayKey: 'items',
      maxAttempts: 1,
    },
    params.addedCosts,
    params.stepDeadlineMs,
    params.warnings,
  );

  if (callRes.record.attempt_status !== 'OK' || !callRes.parsedObj) {
    const heldDecisions: Class2LinkQuestionDecision[] = itemContexts.map(ctx => ({
      num: ctx.num,
      after_round: params.afterRound,
      side: ctx.held.entry.side,
      round: ctx.held.entry.round,
      quote: ctx.held.entry.quote,
      answer: null,
      unlinked: null,
      layers: null,
      outcome: 'HELD',
      counts: 0,
      sendback_used: false,
      reason_held: 'no_reply',
    }));
    return {
      ledger: params.existingLedger,
      callRecord: callRes.record,
      decisions: [...missingBlockDecisions, ...heldDecisions],
    };
  }

  const parsedMap = parseClass2LinkQuestionReply(callRes.parsedObj);
  const initialMissing = itemContexts.filter(
    ctx => !checkClass2LinkQuestionItem(parsedMap.get(ctx.num), ctx.held.entry.quote, ctx.blockAndNamedLinksText).valid,
  );

  let sendbackAttempted = false;
  if (initialMissing.length > 0 && params.stepDeadlineMs - Date.now() >= 30_000) {
    sendbackAttempted = true;
    const initialRawText = callRes.record.attempts[callRes.record.attempts.length - 1]?.raw_text || '';
    const initialMessages = injectReaderPostureMessages(
      [
        { role: 'system', content: applyBackupReaderSystemAdditions(getClass2LinkQuestionSystemPrompt()) },
        { role: 'user', content: userPrompt },
      ],
      params.cp.reader_posture_exchanges?.btd_backup,
      params.warnings,
    );
    const sbPrompt =
      buildLayersSendBackPrompt(initialMissing.map(c => `step ${c.num}`)) +
      blankLayersLine(
        Object.fromEntries(initialMissing.map(c => [`step ${c.num}`, parsedMap.get(c.num)?.raw_layers])),
        initialMissing.map(c => `step ${c.num}`),
      );
    const sbStage = `${stageName}_SENDBACK`;
    const sbCacheStem = `${params.cp.run_token}:btd:backup_link_question`;
    const t0 = Date.now();
    try {
      const sbRes = await params.transports.llm.call({
        stage: sbStage,
        seat: 'btd_backup',
        fam: params.cfg.backupFam,
        model: params.cfg.backupModel,
        max_tokens: params.cfg.backupMaxCompletionTokens,
        timeout_ms: Math.min(params.cfg.backupTimeoutMs, Math.max(20_000, params.stepDeadlineMs - Date.now() - 5_000)),
        stepDeadlineMs: params.stepDeadlineMs - 5_000,
        cache_key: `${sbCacheStem}:sb1`,
        conv_id: sbCacheStem,
        extra_body: { response_format: { type: 'json_object' } },
        messages: [
          ...initialMessages,
          { role: 'assistant', content: initialRawText },
          { role: 'user', content: sbPrompt },
        ],
      });
      params.addedCosts.push(toDashboardCallCostEntry(sbStage, 'btd_backup', params.cfg.backupModel, sbRes));
      const sbObj = extractDashboardJsonObject(String(sbRes.text || ''));
      const sbParsed = parseClass2LinkQuestionReply(sbObj);
      const sbRawItems = Array.isArray(sbObj?.items) ? (sbObj!.items as unknown[]) : [];
      const sbMissingNums = new Set(initialMissing.map(c => c.num));
      for (const num of sbMissingNums) {
        const sbItem = sbParsed.get(num);
        const prevItem = parsedMap.get(num);
        if (sbItem) {
          parsedMap.set(num, {
            num,
            answer: sbItem.answer ?? prevItem?.answer ?? null,
            unlinked: sbItem.unlinked ?? prevItem?.unlinked ?? null,
            raw_layers: sbItem.raw_layers ?? prevItem?.raw_layers ?? null,
            layers: sbItem.layers ?? prevItem?.layers ?? null,
          });
        } else if (prevItem && sbRawItems.length === 0 && sbObj && typeof sbObj === 'object') {
          // Support keyed reply form (`{ "step 1": { layers: ... } }` or `{ "1": { ... } }`)
          const keyed = (sbObj[`step ${num}`] ?? sbObj[String(num)]) as Record<string, unknown> | undefined;
          if (keyed && typeof keyed === 'object' && !Array.isArray(keyed)) {
            const rawL = (keyed.layers && typeof keyed.layers === 'object' ? keyed.layers : keyed) as Record<string, unknown>;
            const parsedL = parseLayersRecord(rawL);
            const unl = typeof keyed.unlinked === 'string' && keyed.unlinked.trim() ? keyed.unlinked.trim() : prevItem.unlinked;
            if (parsedL) {
              parsedMap.set(num, { ...prevItem, unlinked: unl, raw_layers: rawL, layers: parsedL });
            }
          }
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      params.addedCosts.push(toDashboardFailedCallCostEntry(sbStage, 'btd_backup', params.cfg.backupModel, Date.now() - t0, msg));
      params.warnings.push(`${sbStage} failed: ${msg}`);
    }
  }

  const decisions: Class2LinkQuestionDecision[] = [];
  const confirmed: Array<{ held: BadTestimonyHeldLinkQuestion; decision: Class2LinkQuestionDecision }> = [];
  const missingSet = new Set(initialMissing.map(c => c.num));

  for (const ctx of itemContexts) {
    const item = parsedMap.get(ctx.num);
    const chk = checkClass2LinkQuestionItem(item, ctx.held.entry.quote, ctx.blockAndNamedLinksText);
    const usedSb = sendbackAttempted && missingSet.has(ctx.num);
    if (!chk.valid || !item || !item.answer) {
      decisions.push({
        num: ctx.num,
        after_round: params.afterRound,
        side: ctx.held.entry.side,
        round: ctx.held.entry.round,
        quote: ctx.held.entry.quote,
        answer: item?.answer ?? null,
        unlinked: item?.unlinked ?? null,
        layers: item?.layers ?? null,
        outcome: 'HELD',
        counts: 0,
        sendback_used: usedSb,
        reason_held: chk.reason || 'invalid',
      });
      continue;
    }
    if (item.answer === 'LEADS') {
      decisions.push({
        num: ctx.num,
        after_round: params.afterRound,
        side: ctx.held.entry.side,
        round: ctx.held.entry.round,
        quote: ctx.held.entry.quote,
        answer: 'LEADS',
        unlinked: null,
        layers: item.layers,
        outcome: 'CLEARED_LEADS',
        counts: 0,
        sendback_used: usedSb,
      });
      continue;
    }
    const dec: Class2LinkQuestionDecision = {
      num: ctx.num,
      after_round: params.afterRound,
      side: ctx.held.entry.side,
      round: ctx.held.entry.round,
      quote: ctx.held.entry.quote,
      answer: 'NO LINK SHOWN',
      unlinked: item.unlinked,
      layers: item.layers,
      outcome: 'CONFIRMED_NO_LINK_SHOWN',
      counts: params.afterRound === 4 ? 0 : 1,
      sendback_used: usedSb,
    };
    decisions.push(dec);
    confirmed.push({ held: ctx.held, decision: dec });
  }

  const nextLedger = applyClass2LinkQuestionDecisionsToLedger({
    existingLedger: params.existingLedger,
    confirmed,
    afterRound: params.afterRound,
    rounds: params.cappedRounds,
    checklist: params.effectiveChecklist,
  });

  return {
    ledger: nextLedger,
    callRecord: callRes.record,
    decisions: [...missingBlockDecisions, ...decisions],
  };
}

/** The entries of earlier rounds whose answer is read before the first reading of this round. */
const p5TargetsOf = (ledger: Phase2LedgerEntry[], afterRound: 2 | 3 | 4): Phase2LedgerEntry[] =>
  ledger.filter(
    e =>
      e.entered_after_round < afterRound &&
      (e.status === 'OPEN' ||
        e.status === 'WITHDRAWN' ||
        e.status === 'NARROWED' ||
        (e.status === 'DISPUTED' && e.dispute_kind === 'ANSWER_DISPUTED')),
  );

/**
 * The first step of the last reading, with the Round 4 keystone readings beside its long part (Walls 20543 and 20554):
 * these read the rounds, the assumption check of Round 3 and the signing and sort kept from it, and nothing that the
 * readings of Round 4 write. The result is held and enters at its own place, after those readings. Where it threw, or
 * the end of the step cut a call, it is thrown away and read at its own place, as before; its paid calls keep their rows.
 */
export async function stageLastReadingStep1(
  cp: DebateCheckpoint,
  transports: OrchestratorTransports,
  notStatedLines: string[],
  stepDeadlineMs: number = Date.now() + PHASE2_STEP_BUDGET_MS,
): Promise<DebateCheckpoint> {
  const dash = cp.bad_testimony_dashboard;
  const cfg = resolveBadTestimonyDashboardConfig(cp.request?.bad_testimony_dashboard);
  const holding = (done: DebateCheckpoint, held: Order7ReadBeside | null | undefined): DebateCheckpoint =>
    held && done.bad_testimony_dashboard?.phase2_pending_step
      ? { ...done, bad_testimony_dashboard: { ...done.bad_testimony_dashboard, order7_beside: held } }
      : done;
  const pending = dash?.phase2_pending_step?.after_round === 4 ? dash.phase2_pending_step : null;
  const readsAnswersFirst = !pending?.step1_p5_done && p5TargetsOf(dash?.phase2_ledger || [], 4).length > 0;
  const rounds = sliceRoundsUpTo((cp.rounds || {}) as Record<string, string | undefined>, 4);
  const entries =
    keystoneBesideReadingsEnabled() && !dash?.order7_beside && !readsAnswersFirst && !cp.flags?.regrade &&
    cp.assume_check && !cp.assume_check.skipped &&
    cfg.enabled && cfg.readingsEnabled && cfg.order7KeystoneConcedeEnabled && cfg.partAEnabled && hasApprovedPartAPrompts(cfg)
      ? withNullSides(nullKeystones(cp), buildKeystoneVsGrantsEntries(rounds, resolveEffectiveCanonicalChecklist(rounds, cp.canonical_checklist)))
      : [];
  if (keystonesToRead(entries).length === 0) {
    return holding(await stagePhase2ReadingsStep1(cp, transports, 4, notStatedLines, stepDeadlineMs), dash?.order7_beside);
  }
  const own = watchCalls(transports, stepDeadlineMs);
  const calls = watchCalls(transports, stepDeadlineMs);
  const [warnings, notes, costs]: [string[], string[], CallCostEntry[]] = [[], [], []];
  const [done, o7] = await sideBySide(
    toItsEnd(stagePhase2ReadingsStep1(cp, own.transports, 4, notStatedLines, stepDeadlineMs), own),
    toItsEnd(
      runOrder7AfterRound4({
        cp: { ...cp, rounds: rounds as DebateCheckpoint['rounds'] },
        transports: calls.transports,
        cfg,
        prevDash: dash,
        keystoneGrantsEntries: entries,
        rounds,
        addedCosts: costs,
        warnings,
        readingNotes: notes,
        entryReadingRun: false,
        stepDeadlineMs,
      }),
      calls,
    ).catch(() => null),
    () => own.paid,
    () => calls.paid,
  );
  const paid = { ...done, call_costs: [...done.call_costs, ...(o7 ? costs : calls.paid)] };
  return holding(paid, o7 && !calls.cut ? { ...o7, warnings, notes } : null);
}

export async function stagePhase2ReadingsStep1(
  cp: DebateCheckpoint,
  transports: OrchestratorTransports,
  afterRound: 2 | 3 | 4,
  factsMarkedNotStatedOverride?: string[],
  stepDeadlineMs: number = Date.now() + PHASE2_STEP_BUDGET_MS,
): Promise<DebateCheckpoint> {
  const { step1: step1Stage, step2: step2Stage, done: doneStage } = phase2NextStages(afterRound);
  const cfg = resolveBadTestimonyDashboardConfig(cp.request?.bad_testimony_dashboard);
  if (!cfg.enabled || !cfg.readingsEnabled || !transports?.llm) {
    return {
      ...cp,
      stage_cursor: doneStage,
    };
  }

  const { prompts: fixedPrompts, promptsStatus } = resolveBadTestimonyPrompts(cfg);
  const prompts = withDeclaredActsIn(fixedPrompts, approvedActsOf(cp));
  if (!prompts.step1SystemPrompt.trim()) {
    return {
      ...cp,
      stage_cursor: doneStage,
    };
  }

  const fullRoundsRec = (cp.rounds || {}) as Record<string, string | undefined>;
  const cappedRounds = sliceRoundsUpTo(fullRoundsRec, afterRound);
  const cappedCp: DebateCheckpoint = {
    ...cp,
    rounds: cappedRounds as DebateCheckpoint['rounds'],
  };
  const effectiveChecklist = resolveEffectiveCanonicalChecklist(cappedRounds, cp.canonical_checklist);
  const { lex, unnumberedAdded, wordFormLines, cpWithAdded: cappedCpWithAdded } = await resolveDashboardLexiconSheet(
    cappedCp,
    transports,
    afterRound,
  );
  const addedCosts: CallCostEntry[] = [];
  const prevDash = cp.bad_testimony_dashboard;
  const prevPending =
    prevDash?.phase2_pending_step && prevDash.phase2_pending_step.after_round === afterRound
      ? prevDash.phase2_pending_step
      : null;
  const warnings = [...(prevDash?.warnings || [])];
  recordAdminReaderPostureFallbackWarning(
    cp.reader_posture_exchanges?.btd_admin,
    cfg.adminModel,
    warnings,
  );
  recordBackupReaderPostureFallbackWarning(
    cp.reader_posture_exchanges?.btd_backup,
    cfg.backupModel,
    warnings,
  );
  const readingNotes = [...(prevDash?.phase2_reading_notes || [])];
  const droppedLayerDecisions: Phase2LayerConsequenceRecord[] = [
    ...(prevDash?.dropped_layer_decisions || []),
  ];
  const heldLayerDecisions: Phase2LayerConsequenceRecord[] = [
    ...(prevDash?.held_layer_decisions || []),
  ];
  const preReadingLedger: Phase2LedgerEntry[] = prevPending?.pre_reading_ledger
    ? prevPending.pre_reading_ledger
    : [...(prevDash?.phase2_ledger || [])];
  let postP5Ledger: Phase2LedgerEntry[] | undefined = prevPending?.post_p5_ledger;
  let ledger: Phase2LedgerEntry[] = [...(prevDash?.phase2_ledger || [])];

  const partASlotsPopulated = hasApprovedPartAPrompts(cfg);
  const keystoneGrantsEntries =
    cfg.partAEnabled && partASlotsPopulated
      ? withNullSides(nullKeystones(cp), buildKeystoneVsGrantsEntries(cappedRounds, effectiveChecklist))
      : prevDash?.keystone_grants_entries || [];

  const failNotice = PHASE2_D5_READER_FAIL_TEMPLATE.replace('<n>', String(afterRound));
  const failNoticeP5Kept = PHASE2_D5_READER_FAIL_P5_KEPT_TEMPLATE.replace('<n>', String(afterRound));

  const buildAtomicFailCheckpoint = (
    wCp: DebateCheckpoint,
    reasonWarning: string,
    adminStep1Rec: BadTestimonyCallRecord | null,
    backupStep1Rec: BadTestimonyCallRecord | null,
    roundReadingPatch?: Partial<Omit<Phase2RoundReadingRecord, 'after_round'>>,
  ): DebateCheckpoint => {
    const p5Finished = Array.isArray(postP5Ledger);
    const rollbackLedger = postP5Ledger ?? preReadingLedger;
    const activeFailNotice = p5Finished ? failNoticeP5Kept : failNotice;
    if (!readingNotes.includes(activeFailNotice)) readingNotes.push(activeFailNotice);
    warnings.push(reasonWarning);
    const { entered_conceded_links } = computePhase2ConcedeCounts(rollbackLedger, [], {
      concedeByCountEnabled: cfg.concedeByCountEnabled,
      rounds: cappedRounds,
    });
    const runP4InStep2 =
      afterRound === 4 &&
      keystonesToRead(keystoneGrantsEntries).length > 0 &&
      (cfg.order7KeystoneConcedeEnabled || Boolean(String(prompts.keystoneP4Prompt || '').trim()));
    const mergedRoundReadings = roundReadingPatch
      ? mergePhase2RoundReading(prevDash?.phase2_readings_by_round, afterRound, {
          ...roundReadingPatch,
          status: 'INCOMPLETE',
        })
      : prevDash?.phase2_readings_by_round;
    const failedState: BadTestimonyDashboardState = {
      enabled: true,
      zero_verdict_authority: true,
      prompts_status: promptsStatus,
      status: runP4InStep2 ? 'STEP1_COMPLETE' : afterRound === 4 ? 'COMPLETED' : 'PART_A_ONLY',
      config: cfg,
      keystone_grants_entries: keystoneGrantsEntries,
      admin_step1: adminStep1Rec ?? prevDash?.admin_step1 ?? null,
      backup_step1: backupStep1Rec ?? prevDash?.backup_step1 ?? null,
      admin_step1_validation: prevDash?.admin_step1_validation ?? null,
      backup_step1_validation: prevDash?.backup_step1_validation ?? null,
      missed_class1_candidates: prevDash?.missed_class1_candidates ?? [],
      step2_skipped_reason: activeFailNotice,
      backup_audit_step2: prevDash?.backup_audit_step2 ?? null,
      backup_audit_flags: prevDash?.backup_audit_flags ?? [],
      admin_sendback_step2: prevDash?.admin_sendback_step2 ?? null,
      admin_sendback_decisions: prevDash?.admin_sendback_decisions ?? [],
      admin_sendback_missed_class1_decisions: prevDash?.admin_sendback_missed_class1_decisions ?? [],
      admin_step2_validation: prevDash?.admin_step2_validation ?? null,
      final_entries: prevDash?.final_entries ?? [],
      warnings,
      sign_offs: prevDash?.sign_offs ?? [],
      phase2_ledger: rollbackLedger,
      phase2_entered_conceded: afterRound === 4 ? concedesOfNullKeystonesOut(entered_conceded_links, nullKeystones(cp)) : prevDash?.phase2_entered_conceded ?? [],
      phase2_reading_notes: readingNotes,
      phase2_refusal_notes: prevDash?.phase2_refusal_notes ?? [],
      ...(droppedLayerDecisions.length > 0 ? { dropped_layer_decisions: droppedLayerDecisions } : {}),
      ...(heldLayerDecisions.length > 0 ? { held_layer_decisions: heldLayerDecisions } : {}),
      ...(prevDash?.class2_held_link_questions?.length
        ? { class2_held_link_questions: prevDash.class2_held_link_questions }
        : {}),
      ...(prevDash?.class2_link_question_call
        ? { class2_link_question_call: prevDash.class2_link_question_call }
        : {}),
      ...(prevDash?.class2_link_question_decisions?.length
        ? { class2_link_question_decisions: prevDash.class2_link_question_decisions }
        : {}),
      ...(mergedRoundReadings ? { phase2_readings_by_round: mergedRoundReadings } : {}),
      ...(unnumberedAdded.length > 0 ? { unnumbered_l2_added: unnumberedAdded } : {}),
      ...(wordFormLines.length > 0 ? { word_form_lines: wordFormLines } : {}),
      ...(prevDash?.backup_objected_lines?.length
        ? { backup_objected_lines: prevDash.backup_objected_lines }
        : {}),
      ...(prevDash?.order7_posture !== undefined ? { order7_posture: prevDash.order7_posture } : {}),
      ...(prevDash?.order7_sort !== undefined ? { order7_sort: prevDash.order7_sort } : {}),
      ...(prevDash?.order7_keystone !== undefined ? { order7_keystone: prevDash.order7_keystone } : {}),
      ...(factsMarkedNotStated.length > 0
        ? { facts_marked_not_stated: factsMarkedNotStated }
        : prevDash?.facts_marked_not_stated
          ? { facts_marked_not_stated: prevDash.facts_marked_not_stated }
          : {}),
      phase2_pending_step: runP4InStep2
        ? {
            after_round: 4,
            p1_admin_validation: null,
            p1_backup_validation: null,
            missed_class1_candidates: [],
            pre_reading_ledger: rollbackLedger,
            ...(postP5Ledger ? { post_p5_ledger: postP5Ledger } : {}),
            skip_p2_p3_match: true,
            step2_sub_phase: 'P4',
            ...(factsMarkedNotStated.length > 0 ? { facts_marked_not_stated: factsMarkedNotStated } : {}),
          }
        : null,
      completed_at: !runP4InStep2 && afterRound === 4 ? new Date().toISOString() : null,
    };
    return {
      ...wCp,
      bad_testimony_dashboard: failedState,
      call_costs: [...wCp.call_costs, ...addedCosts],
      stage_cursor: runP4InStep2 ? step2Stage : doneStage,
    };
  };

  // Eligible P5 targets: ONLY entered entries (never never-entered ENTRY_MISMATCH DISPUTED rows!)
  const p5Targets = p5TargetsOf(ledger, afterRound);

  let workingCp = cp;
  let factsMarkedNotStated: string[] =
    factsMarkedNotStatedOverride !== undefined
      ? factsMarkedNotStatedOverride
      : prevPending?.facts_marked_not_stated !== undefined
        ? prevPending.facts_marked_not_stated
        : afterRound === 4 && cp.assume_check && !cp.assume_check.skipped
          ? (cp.assume_check.both_not_stated || []).map(f => `${f.side}: ${f.fact}`)
          : [];

  // Ends this step and returns to Step 1 for P1 in a step of its own (after P5, or after the early check).
  const yieldToP1Step = (
    roundReadingPatch?: Partial<Omit<Phase2RoundReadingRecord, 'after_round'>>,
  ): DebateCheckpoint => {
    const afterP5Pending: Phase2PendingStepState = {
      after_round: afterRound,
      p1_admin_validation: null,
      p1_backup_validation: null,
      missed_class1_candidates: [],
      step1_p5_done: true,
      pre_reading_ledger: preReadingLedger,
      ...(postP5Ledger ? { post_p5_ledger: postP5Ledger } : {}),
      ...(factsMarkedNotStated.length > 0 ? { facts_marked_not_stated: factsMarkedNotStated } : {}),
    };
    const mergedRoundReadings = roundReadingPatch
      ? mergePhase2RoundReading(prevDash?.phase2_readings_by_round, afterRound, {
          ...roundReadingPatch,
          status: 'IN_PROGRESS',
        })
      : prevDash?.phase2_readings_by_round;
    const afterP5State: BadTestimonyDashboardState = {
      enabled: true,
      zero_verdict_authority: true,
      prompts_status: promptsStatus,
      status: prevDash?.status || 'PART_A_ONLY',
      config: cfg,
      keystone_grants_entries: keystoneGrantsEntries,
      admin_step1: prevDash?.admin_step1 ?? null,
      backup_step1: prevDash?.backup_step1 ?? null,
      admin_step1_validation: prevDash?.admin_step1_validation ?? null,
      backup_step1_validation: prevDash?.backup_step1_validation ?? null,
      missed_class1_candidates: prevDash?.missed_class1_candidates ?? [],
      step2_skipped_reason: null,
      backup_audit_step2: prevDash?.backup_audit_step2 ?? null,
      backup_audit_flags: prevDash?.backup_audit_flags ?? [],
      admin_sendback_step2: prevDash?.admin_sendback_step2 ?? null,
      admin_sendback_decisions: prevDash?.admin_sendback_decisions ?? [],
      admin_sendback_missed_class1_decisions: prevDash?.admin_sendback_missed_class1_decisions ?? [],
      admin_step2_validation: prevDash?.admin_step2_validation ?? null,
      final_entries: prevDash?.final_entries ?? [],
      warnings,
      sign_offs: prevDash?.sign_offs ?? [],
      phase2_ledger: ledger,
      phase2_entered_conceded: prevDash?.phase2_entered_conceded ?? [],
      phase2_reading_notes: readingNotes,
      phase2_refusal_notes: prevDash?.phase2_refusal_notes ?? [],
      ...(droppedLayerDecisions.length > 0 ? { dropped_layer_decisions: droppedLayerDecisions } : {}),
      ...(heldLayerDecisions.length > 0 ? { held_layer_decisions: heldLayerDecisions } : {}),
      ...(prevDash?.class2_held_link_questions?.length
        ? { class2_held_link_questions: prevDash.class2_held_link_questions }
        : {}),
      ...(prevDash?.class2_link_question_call
        ? { class2_link_question_call: prevDash.class2_link_question_call }
        : {}),
      ...(prevDash?.class2_link_question_decisions?.length
        ? { class2_link_question_decisions: prevDash.class2_link_question_decisions }
        : {}),
      ...(mergedRoundReadings ? { phase2_readings_by_round: mergedRoundReadings } : {}),
      ...(unnumberedAdded.length > 0 ? { unnumbered_l2_added: unnumberedAdded } : {}),
      ...(wordFormLines.length > 0 ? { word_form_lines: wordFormLines } : {}),
      ...(prevDash?.backup_objected_lines?.length
        ? { backup_objected_lines: prevDash.backup_objected_lines }
        : {}),
      ...(prevDash?.order7_posture !== undefined ? { order7_posture: prevDash.order7_posture } : {}),
      ...(prevDash?.order7_sort !== undefined ? { order7_sort: prevDash.order7_sort } : {}),
      ...(prevDash?.order7_keystone !== undefined ? { order7_keystone: prevDash.order7_keystone } : {}),
      ...(factsMarkedNotStated.length > 0
        ? { facts_marked_not_stated: factsMarkedNotStated }
        : prevDash?.facts_marked_not_stated
          ? { facts_marked_not_stated: prevDash.facts_marked_not_stated }
          : {}),
      phase2_pending_step: afterP5Pending,
      completed_at: null,
    };
    return {
      ...workingCp,
      bad_testimony_dashboard: afterP5State,
      call_costs: [...workingCp.call_costs, ...addedCosts],
      stage_cursor: step1Stage,
    };
  };

  const needsP5SubPhase =
    (afterRound === 3 || afterRound === 4) &&
    p5Targets.length > 0 &&
    Boolean(String(prompts.responseP5Prompt || '').trim()) &&
    !prevPending?.step1_p5_done;

  // Step 1a: If P5 is needed, run P5 (+ early R3 ASSUME_CHECK in parallel) in its own bounded step
  // so P5 + P1 never stack inside a single Vercel 800s invocation (Item 6), and abort atomically if P5 fails (Item 18).
  if (needsP5SubPhase) {
    const p5Class1Nums = new Set(p5Targets.filter(e => e.class === 'CLASS 1').map(e => e.num));
    const p5UserPrompt = buildUserPromptP5Response(p5Targets, afterRound as 3 | 4, cappedRounds, lex.text);
    const refusalsOfP5 = (obj: Record<string, unknown>) => refusalsWithoutForm(obj, p5Targets, afterRound as 3 | 4, cappedRounds);
    const runEarlyAcxInStep1a = async () => {
      if (factsMarkedNotStatedOverride !== undefined || afterRound !== 3) return null;
      return runEarlyAssumeCheckForPhase2(cp, transports, 3, stepDeadlineMs);
    };
    const [earlyAcxRes, glmP5, lunaP5] = await Promise.all([
      runEarlyAcxInStep1a(),
      callDashboardModelWithRetry(
        cappedCp,
        transports,
        {
          role: 'ADMIN_STEP1',
          stage: `BAD_TESTIMONY_P5_R${afterRound}_GLM`,
          seat: 'btd_admin',
          model: cfg.adminModel,
          fam: cfg.adminFam,
          maxTokens: cfg.adminMaxTokens,
          temperature: cfg.adminTemperature,
          timeoutMs: cfg.adminTimeoutMs,
          stream: cfg.adminFam === 'zai',
          systemPrompt: String(prompts.responseP5Prompt || ''),
          userPrompt: p5UserPrompt,
          requiredArrayKey: 'items',
          class1Nums: p5Class1Nums,
          refusals: refusalsOfP5,
        },
        addedCosts,
        stepDeadlineMs,
        warnings,
      ),
      callDashboardModelWithRetry(
        cappedCp,
        transports,
        {
          role: 'BACKUP_STEP1',
          stage: `BAD_TESTIMONY_P5_R${afterRound}_LUNA`,
          seat: 'btd_backup',
          model: cfg.backupModel,
          fam: cfg.backupFam,
          maxTokens: cfg.backupMaxCompletionTokens,
          temperature: null,
          timeoutMs: cfg.backupTimeoutMs,
          stream: false,
          systemPrompt: String(prompts.responseP5Prompt || ''),
          userPrompt: p5UserPrompt,
          requiredArrayKey: 'items',
          class1Nums: p5Class1Nums,
          refusals: refusalsOfP5,
        },
        addedCosts,
        stepDeadlineMs,
        warnings,
      ),
    ]);
    if (earlyAcxRes) {
      workingCp = earlyAcxRes.cp;
      factsMarkedNotStated = earlyAcxRes.notStatedLines;
      if (earlyAcxRes.warning) warnings.push(earlyAcxRes.warning);
    }

    if (
      glmP5.record.attempt_status !== 'OK' ||
      !glmP5.parsedObj ||
      lunaP5.record.attempt_status !== 'OK' ||
      !lunaP5.parsedObj
    ) {
      return buildAtomicFailCheckpoint(
        workingCp,
        `P5 after Round ${afterRound} incomplete (GLM=${glmP5.record.attempt_status}, Luna=${lunaP5.record.attempt_status}); whole reading rolled back, earlier ledger preserved.`,
        glmP5.record,
        lunaP5.record,
        { p5_admin: glmP5.record, p5_backup: lunaP5.record },
      );
    }

    const expectedP5Nums = [...new Set(p5Targets.map(e => e.num))].sort((a, b) => a - b);
    const buildMissingP5Prompt = (missingNums: number[]): string => {
      const missingSet = new Set(missingNums);
      return buildUserPromptP5Response(
        p5Targets.filter(e => missingSet.has(e.num)),
        afterRound as 3 | 4,
        cappedRounds,
        lex.text,
      );
    };
    const [glmP5Completed, lunaP5Completed] = await Promise.all([
      completeNumberedReaderReply({
        cp: cappedCp,
        transports,
        expectedNums: expectedP5Nums,
        initialParsedObj: glmP5.parsedObj,
        parseReply: parseP5ResponseReply,
        buildMissingUserPrompt: buildMissingP5Prompt,
        retrySpec: {
          role: 'ADMIN_STEP1',
          stage: `BAD_TESTIMONY_P5_R${afterRound}_GLM_MISSING`,
          seat: 'btd_admin',
          model: cfg.adminModel,
          fam: cfg.adminFam,
          maxTokens: cfg.adminMaxTokens,
          temperature: cfg.adminTemperature,
          timeoutMs: cfg.adminTimeoutMs,
          stream: cfg.adminFam === 'zai',
          systemPrompt: String(prompts.responseP5Prompt || ''),
          requiredArrayKey: 'items',
          class1Nums: p5Class1Nums,
          refusals: refusalsOfP5,
        },
        addedCosts,
        stepDeadlineMs,
        warningsOut: warnings,
      }),
      completeNumberedReaderReply({
        cp: cappedCp,
        transports,
        expectedNums: expectedP5Nums,
        initialParsedObj: lunaP5.parsedObj,
        parseReply: parseP5ResponseReply,
        buildMissingUserPrompt: buildMissingP5Prompt,
        retrySpec: {
          role: 'BACKUP_STEP1',
          stage: `BAD_TESTIMONY_P5_R${afterRound}_LUNA_MISSING`,
          seat: 'btd_backup',
          model: cfg.backupModel,
          fam: cfg.backupFam,
          maxTokens: cfg.backupMaxCompletionTokens,
          temperature: null,
          timeoutMs: cfg.backupTimeoutMs,
          stream: false,
          systemPrompt: String(prompts.responseP5Prompt || ''),
          requiredArrayKey: 'items',
          class1Nums: p5Class1Nums,
          refusals: refusalsOfP5,
        },
        addedCosts,
        stepDeadlineMs,
        warningsOut: warnings,
      }),
    ]);

    const unreadP5Nums = expectedP5Nums.filter(
      n => !glmP5Completed.byNum.has(n) || !lunaP5Completed.byNum.has(n),
    );
    if (unreadP5Nums.length > 0) {
      const readCount = expectedP5Nums.length - unreadP5Nums.length;
      const p5NotReadNote = `RESPONSE CHECK AFTER ROUND ${afterRound}: ${readCount} of ${expectedP5Nums.length} earlier entry number(s) read; entry number(s) ${unreadP5Nums.join(', ')} not read after retry.`;
      if (!readingNotes.includes(p5NotReadNote)) readingNotes.push(p5NotReadNote);
      warnings.push(
        `P5 after Round ${afterRound}: ${readCount}/${expectedP5Nums.length} earlier entries read by both readers after retry; not read=[${unreadP5Nums.join(', ')}] (GLM missing=[${glmP5Completed.stillMissing.join(', ')}], Luna missing=[${lunaP5Completed.stillMissing.join(', ')}]).`,
      );
    }

    const p5LayersConseqOn = readersLayersRuleEnabled() && leftOutLayersConsequenceEnabled();
    const ledgerByNum = new Map(ledger.map(e => [e.num, e]));
    let p5HadLayerDropOrHold = false;
    // WALL-17702 A.6: track initial P5 item numbers separately from retry item numbers so a
    // failed retry layers send-back marks ONLY that retry's missing items as HELD (never
    // mislabeling items from the initial call).
    const filterP5ByLayers = (
      items: ReturnType<typeof parseP5ResponseReply>,
      reader: 'GLM' | 'LUNA',
      initialNums: Set<number>,
      initialSendBackFailed: boolean,
      retrySendBackFailed: boolean,
      refusalsHeld: number[],
    ) => {
      if (!p5LayersConseqOn && !refusedAnswerNamesLayerEnabled()) return items;
      const kept: typeof items = [];
      for (let idx = 0; idx < items.length; idx++) {
        const it = items[idx];
        const target = ledgerByNum.get(it.num);
        const noVerseAllowed = target?.class !== 'CLASS 1';
        const layersWhole = !p5LayersConseqOn || hasValidDecisionLayers(it.layers, noVerseAllowed);
        const heldForForm = refusalsHeld.includes(it.num);
        const form = layersWhole && !heldForForm && target ? refusalFormOf(it, target, afterRound as 3 | 4, cappedRounds) : 'NOT NEEDED';
        const noLayerNamed = withoutForm(form);
        if (layersWhole && !heldForForm) kept.push(it);
        if (layersWhole && !heldForForm && !noLayerNamed) continue;
        if (!noLayerNamed) p5HadLayerDropOrHold = true;
        const itemSendBackFailed = heldForForm || (initialNums.has(it.num) ? initialSendBackFailed : retrySendBackFailed) && !noLayerNamed;
        const rec: Phase2LayerConsequenceRecord = {
          after_round: afterRound,
          phase: 'P5_RESPONSE',
          reader,
          id: `items[${idx}]`,
          side: target?.side || 'SIDE NOT READABLE',
          round: target?.round || null,
          class: target?.class || null,
          quote: target?.quote || `entry #${it.num}`,
          action: it.response,
          mark: itemSendBackFailed
            ? 'HELD: SEND-BACK CALL FAILED'
            : noLayerNamed
            ? 'NOT TAKEN: NO LAYER NAMED'
            : it.response === 'WITHDRAWN'
              ? 'WITHDRAWAL IGNORED: NO LAYERS'
              : 'NOT ENTERED: NO LAYERS',
          reason: itemSendBackFailed
            ? heldForForm
              ? 'The return of a refusal that names no layer failed or ran out of step time; the entry stays as it was.'
              : 'P5 layers send-back failed or ran out of step time; response update held.'
            : form === 'NOT READ TOGETHER'
              ? 'After the one return the refusal of the answer still lacks `together` or `unreached` in its form.'
            : noLayerNamed
              ? 'After the one return the refusal of the answer still names no layer that fails.'
            : 'P5 response update lacked valid layers after send-back; changes nothing.',
        };
        if (itemSendBackFailed) heldLayerDecisions.push(rec);
        else droppedLayerDecisions.push(rec);
      }
      return kept;
    };

    const glmInitialP5Nums = new Set(parseP5ResponseReply(glmP5.parsedObj).map(x => x.num));
    const lunaInitialP5Nums = new Set(parseP5ResponseReply(lunaP5.parsedObj).map(x => x.num));

    ledger = applyP5ResponseUpdates(
      ledger,
      filterP5ByLayers(
        [...glmP5Completed.byNum.values()],
        'GLM',
        glmInitialP5Nums,
        Boolean(glmP5.record.layers_sendback_failed),
        Boolean(glmP5Completed.retryLayersSendBackFailed),
        [...(glmP5.record.refusals_held || []), ...(glmP5Completed.retryRefusalsHeld || [])],
      ),
      filterP5ByLayers(
        [...lunaP5Completed.byNum.values()],
        'LUNA',
        lunaInitialP5Nums,
        Boolean(lunaP5.record.layers_sendback_failed),
        Boolean(lunaP5Completed.retryLayersSendBackFailed),
        [...(lunaP5.record.refusals_held || []), ...(lunaP5Completed.retryRefusalsHeld || [])],
      ),
      afterRound as 3 | 4,
      cappedRounds,
      lex.text,
    );
    if (p5HadLayerDropOrHold && !readingNotes.includes(failNotice)) {
      readingNotes.push(failNotice);
    }
    postP5Ledger = ledger;

    return yieldToP1Step({ p5_admin: glmP5.record, p5_backup: lunaP5.record });
  }

  // Run early ASSUME_CHECK (R2, or R3 when P5 had 0 targets and didn't already run it in Step 1a)
  if (factsMarkedNotStatedOverride === undefined && (afterRound === 2 || afterRound === 3) && !prevPending?.step1_p5_done) {
    const earlyAcxRes = await runEarlyAssumeCheckForPhase2(workingCp, transports, afterRound, stepDeadlineMs);
    workingCp = earlyAcxRes.cp;
    factsMarkedNotStated = earlyAcxRes.notStatedLines;
    if (earlyAcxRes.warning) warnings.push(earlyAcxRes.warning);
    return yieldToP1Step();
  }

  // Step 1b: Run P1 dual readings in parallel (GLM + Luna) strictly capped to `<= afterRound`.
  // Item E (WALL-17092 #3 / WALL-17094): each invocation runs at most 1 attempt per unfinished reader;
  // if a reader fails attempt 1, persist any finished reader and yield back to step1Stage so attempt 2
  // gets a fresh 700s Vercel invocation and the finished reader is never re-called or re-paid.
  const mergeP1AttemptRecords = (
    prevRec: BadTestimonyCallRecord | null | undefined,
    curRec: BadTestimonyCallRecord,
  ): BadTestimonyCallRecord => {
    if (!prevRec || !Array.isArray(prevRec.attempts) || prevRec.attempts.length === 0) {
      return curRec;
    }
    return {
      ...curRec,
      attempts: [...prevRec.attempts, ...curRec.attempts],
    };
  };

  const prevAdminRec = prevPending?.p1_admin_record ?? null;
  const prevBackupRec = prevPending?.p1_backup_record ?? null;
  const prevAdminVal = prevPending?.p1_admin_validation ?? null;
  const prevBackupVal = prevPending?.p1_backup_validation ?? null;
  const prevAdminDone = prevPending?.p1_admin_attempts_done ?? (prevAdminRec?.attempts?.length || 0);
  const prevBackupDone = prevPending?.p1_backup_attempts_done ?? (prevBackupRec?.attempts?.length || 0);
  const adminAlreadyOk = prevAdminRec?.attempt_status === 'OK' && prevAdminVal !== null;
  const backupAlreadyOk = prevBackupRec?.attempt_status === 'OK' && prevBackupVal !== null;

  const p1UserPrompt = buildUserPromptStep1(cappedCpWithAdded, {
    maxRound: afterRound,
    factsMarkedNotStated,
    ledger,
  });
  const [glmP1Call, lunaP1Call] = await Promise.all([
    adminAlreadyOk
      ? Promise.resolve(null)
      : callDashboardModelWithRetry(
          cappedCp,
          transports,
          {
            role: 'ADMIN_STEP1',
            stage: `BAD_TESTIMONY_P1_R${afterRound}_GLM`,
            seat: 'btd_admin',
            model: cfg.adminModel,
            fam: cfg.adminFam,
            maxTokens: cfg.adminMaxTokens,
            temperature: cfg.adminTemperature,
            timeoutMs: cfg.adminTimeoutMs,
            stream: cfg.adminFam === 'zai',
            systemPrompt: linkFieldFor(prompts.step1SystemPrompt, afterRound),
            userPrompt: p1UserPrompt,
            requiredArrayKey: 'entries',
            maxAttempts: 1,
            attemptOffset: prevAdminDone,
          },
          addedCosts,
          stepDeadlineMs,
          warnings,
        ),
    backupAlreadyOk
      ? Promise.resolve(null)
      : callDashboardModelWithRetry(
          cappedCp,
          transports,
          {
            role: 'BACKUP_STEP1',
            stage: `BAD_TESTIMONY_P1_R${afterRound}_LUNA`,
            seat: 'btd_backup',
            model: cfg.backupModel,
            fam: cfg.backupFam,
            maxTokens: cfg.backupMaxCompletionTokens,
            temperature: null,
            timeoutMs: cfg.backupTimeoutMs,
            stream: false,
            systemPrompt: linkFieldFor(prompts.step1SystemPrompt, afterRound),
            userPrompt: p1UserPrompt,
            requiredArrayKey: 'entries',
            maxAttempts: 1,
            attemptOffset: prevBackupDone,
          },
          addedCosts,
          stepDeadlineMs,
          warnings,
        ),
  ]);

  const glmRecord: BadTestimonyCallRecord = adminAlreadyOk
    ? prevAdminRec!
    : mergeP1AttemptRecords(prevAdminRec, glmP1Call!.record);
  const lunaRecord: BadTestimonyCallRecord = backupAlreadyOk
    ? prevBackupRec!
    : mergeP1AttemptRecords(prevBackupRec, lunaP1Call!.record);
  const adminAttemptsDone = adminAlreadyOk ? prevAdminDone : prevAdminDone + 1;
  const backupAttemptsDone = backupAlreadyOk ? prevBackupDone : prevBackupDone + 1;

  const layersConseqOn = readersLayersRuleEnabled() && leftOutLayersConsequenceEnabled();
  let p1HadLayerDropOrHold = false;

  let adminStep1Validation: BadTestimonyValidationResult | null = prevAdminVal;
  if (!adminAlreadyOk && glmP1Call && glmP1Call.record.attempt_status === 'OK' && glmP1Call.parsedObj) {
    let rawAdminEntries = glmP1Call.parsedObj.entries as unknown[];
    if (layersConseqOn) {
      const p1AdminConseq = applyP1EntriesLayersConsequence(rawAdminEntries, {
        afterRound,
        reader: 'GLM',
        sendBackFailed: Boolean(glmRecord.layers_sendback_failed),
      });
      rawAdminEntries = p1AdminConseq.keptRawEntries;
      if (p1AdminConseq.records.length > 0) {
        p1HadLayerDropOrHold = true;
        if (glmRecord.layers_sendback_failed) heldLayerDecisions.push(...p1AdminConseq.records);
        else droppedLayerDecisions.push(...p1AdminConseq.records);
      }
    }
    adminStep1Validation = validateCardsDeterministic(
      rawAdminEntries,
      cappedRounds,
      lex.servedMap,
      { enforceClass1DisputedGround: true, declaredActs: approvedActsOf(cp), addedSheetMap: lex.addedMap },
    );
    // W4 WALL-17063 F1: ignore any model-supplied step1_idx/orig_step1_idx in raw P1 JSON so
    // orig_step1_idx always matches the canonical Step 1 index shown to the backup in P2.
    for (const e of adminStep1Validation.kept) {
      e.orig_step1_idx = e.step1_idx;
    }
  }

  let backupStep1Validation: BadTestimonyValidationResult | null = prevBackupVal;
  if (!backupAlreadyOk && lunaP1Call && lunaP1Call.record.attempt_status === 'OK' && lunaP1Call.parsedObj) {
    let rawBackupEntries = lunaP1Call.parsedObj.entries as unknown[];
    if (layersConseqOn) {
      const p1BackupConseq = applyP1EntriesLayersConsequence(rawBackupEntries, {
        afterRound,
        reader: 'LUNA',
        sendBackFailed: Boolean(lunaRecord.layers_sendback_failed),
      });
      rawBackupEntries = p1BackupConseq.keptRawEntries;
      if (p1BackupConseq.records.length > 0) {
        p1HadLayerDropOrHold = true;
        if (lunaRecord.layers_sendback_failed) heldLayerDecisions.push(...p1BackupConseq.records);
        else droppedLayerDecisions.push(...p1BackupConseq.records);
      }
    }
    backupStep1Validation = validateCardsDeterministic(
      rawBackupEntries,
      cappedRounds,
      lex.servedMap,
      { enforceClass1DisputedGround: true, declaredActs: approvedActsOf(cp), addedSheetMap: lex.addedMap },
    );
  }
  const p1NotCompleteNotice = Array.isArray(postP5Ledger) ? failNoticeP5Kept : failNotice;
  if (p1HadLayerDropOrHold && !readingNotes.includes(p1NotCompleteNotice)) {
    readingNotes.push(p1NotCompleteNotice);
  }

  const adminOk = glmRecord.attempt_status === 'OK' && adminStep1Validation !== null;
  const backupOk = lunaRecord.attempt_status === 'OK' && backupStep1Validation !== null;

  const roundKeyForLinkSteps: 'R2' | 'R3' | 'R4' = afterRound === 2 ? 'R2' : afterRound === 3 ? 'R3' : 'R4';
  const prevRoundRecForLinkSteps = prevDash?.phase2_readings_by_round?.[roundKeyForLinkSteps];
  const p1AdminLinkSteps: Phase2LinkStepItem[] = circularStepDraft5Enabled()
    ? adminAlreadyOk
      ? prevRoundRecForLinkSteps?.p1_admin_link_steps || []
      : glmP1Call?.parsedObj
        ? parsePhase2LinkSteps(glmP1Call.parsedObj.link_steps, adminStep1Validation?.kept).items
        : []
    : [];
  const p1BackupLinkSteps: Phase2LinkStepItem[] = circularStepDraft5Enabled()
    ? backupAlreadyOk
      ? prevRoundRecForLinkSteps?.p1_backup_link_steps || []
      : lunaP1Call?.parsedObj
        ? parsePhase2LinkSteps(lunaP1Call.parsedObj.link_steps, backupStep1Validation?.kept).items
        : []
    : [];

  if (!adminOk || !backupOk) {
    const adminExhausted = !adminOk && adminAttemptsDone >= 2;
    const backupExhausted = !backupOk && backupAttemptsDone >= 2;
    if (adminExhausted || backupExhausted) {
      return buildAtomicFailCheckpoint(
        workingCp,
        `P1 after Round ${afterRound} incomplete (GLM=${glmRecord.attempt_status}, Luna=${lunaRecord.attempt_status}); ${
          postP5Ledger ? 'P5 updates kept, no new lines entered.' : 'whole reading rolled back, earlier ledger preserved.'
        }`,
        glmRecord,
        lunaRecord,
        {
          p1_admin: glmRecord,
          p1_backup: lunaRecord,
          p1_admin_validation: adminStep1Validation,
          p1_backup_validation: backupStep1Validation,
          ...(p1AdminLinkSteps.length > 0 ? { p1_admin_link_steps: p1AdminLinkSteps } : {}),
          ...(p1BackupLinkSteps.length > 0 ? { p1_backup_link_steps: p1BackupLinkSteps } : {}),
        },
      );
    }
    const retryRoundReadings = mergePhase2RoundReading(prevDash?.phase2_readings_by_round, afterRound, {
      p1_admin: glmRecord,
      p1_backup: lunaRecord,
      p1_admin_validation: adminStep1Validation,
      p1_backup_validation: backupStep1Validation,
      ...(p1AdminLinkSteps.length > 0 ? { p1_admin_link_steps: p1AdminLinkSteps } : {}),
      ...(p1BackupLinkSteps.length > 0 ? { p1_backup_link_steps: p1BackupLinkSteps } : {}),
      status: 'IN_PROGRESS',
    });
    const retryPending: Phase2PendingStepState = {
      after_round: afterRound,
      p1_admin_validation: adminStep1Validation,
      p1_backup_validation: backupStep1Validation,
      p1_admin_record: glmRecord,
      p1_backup_record: lunaRecord,
      p1_admin_attempts_done: adminAttemptsDone,
      p1_backup_attempts_done: backupAttemptsDone,
      missed_class1_candidates: [],
      step1_p5_done: true,
      pre_reading_ledger: preReadingLedger,
      ...(postP5Ledger ? { post_p5_ledger: postP5Ledger } : {}),
      ...(factsMarkedNotStated.length > 0 ? { facts_marked_not_stated: factsMarkedNotStated } : {}),
    };
    const retryState: BadTestimonyDashboardState = {
      enabled: true,
      zero_verdict_authority: true,
      prompts_status: promptsStatus,
      status: prevDash?.status || 'PART_A_ONLY',
      config: cfg,
      keystone_grants_entries: keystoneGrantsEntries,
      admin_step1: glmRecord,
      backup_step1: lunaRecord,
      admin_step1_validation: adminStep1Validation,
      backup_step1_validation: backupStep1Validation,
      missed_class1_candidates: prevDash?.missed_class1_candidates ?? [],
      step2_skipped_reason: null,
      backup_audit_step2: prevDash?.backup_audit_step2 ?? null,
      backup_audit_flags: prevDash?.backup_audit_flags ?? [],
      admin_sendback_step2: prevDash?.admin_sendback_step2 ?? null,
      admin_sendback_decisions: prevDash?.admin_sendback_decisions ?? [],
      admin_sendback_missed_class1_decisions: prevDash?.admin_sendback_missed_class1_decisions ?? [],
      admin_step2_validation: prevDash?.admin_step2_validation ?? null,
      final_entries: prevDash?.final_entries ?? [],
      warnings,
      sign_offs: prevDash?.sign_offs ?? [],
      phase2_ledger: ledger,
      phase2_entered_conceded: prevDash?.phase2_entered_conceded ?? [],
      phase2_reading_notes: readingNotes,
      phase2_refusal_notes: prevDash?.phase2_refusal_notes ?? [],
      phase2_readings_by_round: retryRoundReadings,
      ...(droppedLayerDecisions.length > 0 ? { dropped_layer_decisions: droppedLayerDecisions } : {}),
      ...(heldLayerDecisions.length > 0 ? { held_layer_decisions: heldLayerDecisions } : {}),
      ...(prevDash?.class2_held_link_questions?.length
        ? { class2_held_link_questions: prevDash.class2_held_link_questions }
        : {}),
      ...(prevDash?.class2_link_question_call
        ? { class2_link_question_call: prevDash.class2_link_question_call }
        : {}),
      ...(prevDash?.class2_link_question_decisions?.length
        ? { class2_link_question_decisions: prevDash.class2_link_question_decisions }
        : {}),
      ...(unnumberedAdded.length > 0 ? { unnumbered_l2_added: unnumberedAdded } : {}),
      ...(wordFormLines.length > 0 ? { word_form_lines: wordFormLines } : {}),
      ...(prevDash?.backup_objected_lines?.length
        ? { backup_objected_lines: prevDash.backup_objected_lines }
        : {}),
      ...(prevDash?.order7_posture !== undefined ? { order7_posture: prevDash.order7_posture } : {}),
      ...(prevDash?.order7_sort !== undefined ? { order7_sort: prevDash.order7_sort } : {}),
      ...(prevDash?.order7_keystone !== undefined ? { order7_keystone: prevDash.order7_keystone } : {}),
      ...(factsMarkedNotStated.length > 0
        ? { facts_marked_not_stated: factsMarkedNotStated }
        : prevDash?.facts_marked_not_stated
          ? { facts_marked_not_stated: prevDash.facts_marked_not_stated }
          : {}),
      phase2_pending_step: retryPending,
      completed_at: null,
    };
    return {
      ...workingCp,
      bad_testimony_dashboard: retryState,
      call_costs: [...workingCp.call_costs, ...addedCosts],
      stage_cursor: step1Stage,
    };
  }

  const p1RefusalNotes: string[] = [];
  for (const note of [
    formatDeterministicRefusalNote(afterRound, 'P1 admin', adminStep1Validation),
    formatDeterministicRefusalNote(afterRound, 'P1 backup', backupStep1Validation),
  ]) {
    if (note && !p1RefusalNotes.includes(note)) p1RefusalNotes.push(note);
  }
  const missedClass1 = diffMissedClass1Candidates(adminStep1Validation!.kept, backupStep1Validation!.kept);

  const pendingStep: Phase2PendingStepState = {
    after_round: afterRound,
    p1_admin_validation: adminStep1Validation,
    p1_backup_validation: backupStep1Validation,
    missed_class1_candidates: missedClass1,
    pre_reading_ledger: preReadingLedger,
    ...(postP5Ledger ? { post_p5_ledger: postP5Ledger } : {}),
    step2_sub_phase: 'P2',
    ...(p1RefusalNotes.length > 0 ? { p1_refusal_notes: p1RefusalNotes } : {}),
    ...(factsMarkedNotStated.length > 0 ? { facts_marked_not_stated: factsMarkedNotStated } : {}),
  };

  const step1RoundReadings = mergePhase2RoundReading(prevDash?.phase2_readings_by_round, afterRound, {
    p1_admin: glmRecord,
    p1_backup: lunaRecord,
    p1_admin_validation: adminStep1Validation,
    p1_backup_validation: backupStep1Validation,
    ...(p1AdminLinkSteps.length > 0 ? { p1_admin_link_steps: p1AdminLinkSteps } : {}),
    ...(p1BackupLinkSteps.length > 0 ? { p1_backup_link_steps: p1BackupLinkSteps } : {}),
    missed_class1_candidates: missedClass1,
    status: 'IN_PROGRESS',
  });

  const step1HeldLinkQuestions: BadTestimonyHeldLinkQuestion[] = mergeHeldLinkQuestions(
    prevDash?.class2_held_link_questions,
    [
      ...(adminStep1Validation?.held_link_questions || []).map(h => ({
        ...h,
        after_round: afterRound,
        reader: 'GLM' as const,
      })),
      ...(backupStep1Validation?.held_link_questions || []).map(h => ({
        ...h,
        after_round: afterRound,
        reader: 'LUNA' as const,
      })),
    ],
  );

  const step1State: BadTestimonyDashboardState = {
    enabled: true,
    zero_verdict_authority: true,
    prompts_status: promptsStatus,
    status: 'STEP1_COMPLETE',
    config: cfg,
    keystone_grants_entries: keystoneGrantsEntries,
    admin_step1: glmRecord,
    backup_step1: lunaRecord,
    admin_step1_validation: adminStep1Validation,
    backup_step1_validation: backupStep1Validation,
    missed_class1_candidates: missedClass1,
    step2_skipped_reason: null,
    backup_audit_step2: prevDash?.backup_audit_step2 ?? null,
    backup_audit_flags: prevDash?.backup_audit_flags ?? [],
    admin_sendback_step2: prevDash?.admin_sendback_step2 ?? null,
    admin_sendback_decisions: prevDash?.admin_sendback_decisions ?? [],
    admin_sendback_missed_class1_decisions: prevDash?.admin_sendback_missed_class1_decisions ?? [],
    admin_step2_validation: prevDash?.admin_step2_validation ?? null,
    final_entries: prevDash?.final_entries ?? [],
    warnings,
    sign_offs: prevDash?.sign_offs ?? [],
    phase2_ledger: ledger,
    phase2_entered_conceded: prevDash?.phase2_entered_conceded ?? [],
    phase2_reading_notes: readingNotes,
    phase2_refusal_notes: prevDash?.phase2_refusal_notes ?? [],
    phase2_readings_by_round: step1RoundReadings,
    ...(droppedLayerDecisions.length > 0 ? { dropped_layer_decisions: droppedLayerDecisions } : {}),
    ...(heldLayerDecisions.length > 0 ? { held_layer_decisions: heldLayerDecisions } : {}),
    ...(step1HeldLinkQuestions.length > 0 ? { class2_held_link_questions: step1HeldLinkQuestions } : {}),
    ...(cp.bad_testimony_dashboard?.class2_link_question_call
      ? { class2_link_question_call: cp.bad_testimony_dashboard.class2_link_question_call }
      : {}),
    ...(cp.bad_testimony_dashboard?.class2_link_question_decisions?.length
      ? { class2_link_question_decisions: cp.bad_testimony_dashboard.class2_link_question_decisions }
      : {}),
    ...(unnumberedAdded.length > 0 ? { unnumbered_l2_added: unnumberedAdded } : {}),
    ...(wordFormLines.length > 0 ? { word_form_lines: wordFormLines } : {}),
    ...(p1AdminLinkSteps.length > 0 ? { admin_step1_link_steps: p1AdminLinkSteps } : {}),
    ...(p1BackupLinkSteps.length > 0 ? { backup_step1_link_steps: p1BackupLinkSteps } : {}),
    ...(prevDash?.backup_objected_lines?.length
      ? { backup_objected_lines: prevDash.backup_objected_lines }
      : {}),
    ...(prevDash?.order7_posture !== undefined ? { order7_posture: prevDash.order7_posture } : {}),
    ...(prevDash?.order7_sort !== undefined ? { order7_sort: prevDash.order7_sort } : {}),
    ...(prevDash?.order7_keystone !== undefined ? { order7_keystone: prevDash.order7_keystone } : {}),
    ...(factsMarkedNotStated.length > 0
      ? { facts_marked_not_stated: factsMarkedNotStated }
      : prevDash?.facts_marked_not_stated
        ? { facts_marked_not_stated: prevDash.facts_marked_not_stated }
        : {}),
    phase2_pending_step: pendingStep,
    completed_at: null,
  };

  return {
    ...workingCp,
    bad_testimony_dashboard: step1State,
    call_costs: [...workingCp.call_costs, ...addedCosts],
    stage_cursor: step2Stage,
  };
}

/**
 * Draft 11 Slice (a) Checkpointed Step 2 (`PHASE2_READINGS_R2_STEP2` / `PHASE2_READINGS_R3_STEP2`
 * / `BAD_TESTIMONY_DASHBOARD_STEP2` for R4):
 * - Item 4: uses `resolveEffectiveCanonicalChecklist(cappedRounds, cp.canonical_checklist)`.
 * - Item 5: if `P2` (when invoked) or `P3` (when invoked) fails (`!== 'OK' || !parsedObj`), emits
 *   `NOT COMPLETE`, rolls back `phase2_ledger` to `pre_reading_ledger` (nothing entered/counted from
 *   this reading), and at R4 still proceeds to `P4`.
 * - Item 6: checkpoint-splits `P2` -> `P3` -> `P4` across separate bounded steps (each strictly
 *   clamped to `stepDeadlineMs`, worst-case `<= 600s` inside Vercel Pro's 800s ceiling).
 * - Item 14: includes `other_side_called_grants` in `P4` `candidateLines` and prompt.
 */
/**
 * The grants of Round 2 or 3 with the first step of the dashboard readings of that round beside them: neither reads
 * what the other writes. A forfeit found by the grants ends the debate, and the reading is thrown away; its paid calls
 * keep their cost rows. A reading that throws keeps only those and runs in the next step, as before.
 */
export async function stageGrantsBesideReadings(
  cp: DebateCheckpoint,
  transports: OrchestratorTransports,
  phase: 'R2' | 'R3',
): Promise<DebateCheckpoint> {
  const cfg = resolveBadTestimonyDashboardConfig(cp.request?.bad_testimony_dashboard);
  if (!grantsBesideReadingsEnabled() || !cfg.enabled || !cfg.readingsEnabled) return stageMidDebateGrants(cp, transports, phase);
  const afterRound = phase === 'R2' ? 2 : 3;
  const base: DebateCheckpoint = { ...cp, stage_cursor: phase2NextStages(afterRound).step1 };
  const own = watchCalls(transports);
  const calls = watchCalls(transports);
  const t0 = Date.now();
  let readMs = 0;
  const [grants, reading] = await sideBySide(
    toItsEnd(stageMidDebateGrants(cp, own.transports, phase), own),
    toItsEnd(stagePhase2ReadingsStep1(base, calls.transports, afterRound), calls)
      .catch(() => null)
      .finally(() => (readMs = Date.now() - t0)),
    () => own.paid,
    () => calls.paid,
  );
  if (!reading) return { ...grants, call_costs: [...grants.call_costs, ...calls.paid] };
  if (grants.mid_debate_forfeit) {
    return { ...grants, call_costs: [...grants.call_costs, ...added(cp.call_costs, reading.call_costs)] };
  }
  const both = joined(base, grants, reading);
  const time = { started_at: new Date(t0).toISOString(), finished_at: new Date(t0 + readMs).toISOString(), elapsed_ms: readMs };
  return {
    ...both,
    stage_times: { ...both.stage_times, [base.stage_cursor]: time },
    completed_stages: [...(both.completed_stages || []), base.stage_cursor],
  };
}

export async function stagePhase2ReadingsStep2(
  cp: DebateCheckpoint,
  transports: OrchestratorTransports,
  afterRound: 2 | 3 | 4,
  stepDeadlineMs: number = Date.now() + PHASE2_STEP_BUDGET_MS,
): Promise<DebateCheckpoint> {
  const { step2: step2Stage, done: doneStage } = phase2NextStages(afterRound);
  const prevDash = cp.bad_testimony_dashboard;
  const pending = prevDash?.phase2_pending_step;
  if (!prevDash || !prevDash.enabled || !pending || pending.after_round !== afterRound || !transports?.llm) {
    return {
      ...cp,
      stage_cursor: doneStage,
    };
  }

  const cfg = prevDash.config || resolveBadTestimonyDashboardConfig(cp.request?.bad_testimony_dashboard);
  const { prompts: fixedPrompts, promptsStatus } = resolveBadTestimonyPrompts(cfg);
  const prompts = withDeclaredActsIn(fixedPrompts, approvedActsOf(cp));
  const fullRoundsRec = (cp.rounds || {}) as Record<string, string | undefined>;
  const cappedRounds = sliceRoundsUpTo(fullRoundsRec, afterRound);
  const cappedCp: DebateCheckpoint = {
    ...cp,
    rounds: cappedRounds as DebateCheckpoint['rounds'],
  };
  const effectiveChecklist = resolveEffectiveCanonicalChecklist(cappedRounds, cp.canonical_checklist);
  const { lex, unnumberedAdded, wordFormLines, cpWithAdded: cappedCpWithAdded } =
    prevDash.unnumbered_l2_added !== undefined && (!circularStepDraft5Enabled() || prevDash.word_form_lines !== undefined)
      ? {
          lex: buildDashboardLexiconSheet(cappedCp),
          unnumberedAdded: prevDash.unnumbered_l2_added,
          wordFormLines: prevDash.word_form_lines || [],
          cpWithAdded: cappedCp,
        }
      : await resolveDashboardLexiconSheet(cappedCp, transports, afterRound);
  const addedCosts: CallCostEntry[] = [];
  const warnings = [...(prevDash.warnings || [])];
  const readingNotes = [...(prevDash.phase2_reading_notes || [])];
  const refusalNotes = [...(prevDash.phase2_refusal_notes || [])];
  const droppedLayerDecisions: Phase2LayerConsequenceRecord[] = [
    ...(prevDash.dropped_layer_decisions || []),
  ];
  const heldLayerDecisions: Phase2LayerConsequenceRecord[] = [
    ...(prevDash.held_layer_decisions || []),
  ];
  const layersConseqOn = readersLayersRuleEnabled() && leftOutLayersConsequenceEnabled();
  const commitRefusalNotes = (extraNotes: Array<string | null | undefined>): void => {
    for (const note of [...(pending.p1_refusal_notes || []), ...extraNotes]) {
      if (note && !refusalNotes.includes(note)) refusalNotes.push(note);
    }
  };
  const preReadingLedger: Phase2LedgerEntry[] = pending.pre_reading_ledger
    ? pending.pre_reading_ledger
    : [...(prevDash.phase2_ledger || [])];
  const postP5Ledger: Phase2LedgerEntry[] | undefined = pending.post_p5_ledger;
  const p5Finished = Array.isArray(postP5Ledger);
  const rollbackLedger: Phase2LedgerEntry[] = postP5Ledger ?? preReadingLedger;
  let ledger: Phase2LedgerEntry[] = [...(prevDash.phase2_ledger || [])];
  const keystoneGrantsEntries = prevDash.keystone_grants_entries || [];
  const failNotice = PHASE2_D5_READER_FAIL_TEMPLATE.replace('<n>', String(afterRound));
  const failNoticeP5Kept = PHASE2_D5_READER_FAIL_P5_KEPT_TEMPLATE.replace('<n>', String(afterRound));
  const activeFailNotice = p5Finished ? failNoticeP5Kept : failNotice;

  const subPhase: 'P2' | 'P3' | 'P4' = pending.skip_p2_p3_match
    ? 'P4'
    : pending.step2_sub_phase || 'P2';

  const hasP4Work =
    afterRound === 4 &&
    keystonesToRead(keystoneGrantsEntries).length > 0 &&
    (cfg.order7KeystoneConcedeEnabled || Boolean(String(prompts.keystoneP4Prompt || '').trim()));

  const persistedFactsNotStated: string[] | undefined =
    pending.facts_marked_not_stated !== undefined
      ? pending.facts_marked_not_stated
      : afterRound === 4 && cp.assume_check && !cp.assume_check.skipped
        ? (cp.assume_check.both_not_stated || [])
            .map(x => {
              const side = String((x as { side?: string }).side || '').toUpperCase();
              const fact = String((x as { fact?: string }).fact || '').trim();
              return fact ? `${side ? `${side}: ` : ''}${fact}` : '';
            })
            .filter(Boolean)
        : prevDash.facts_marked_not_stated;

  const finalizeStep2 = async (
    finalLedger: Phase2LedgerEntry[],
    keystoneDecisions: Phase2KeystoneConcedeDecision[],
    overrides?: Partial<BadTestimonyDashboardState>,
  ): Promise<DebateCheckpoint> => {
    let r3Order7Overrides: Partial<BadTestimonyDashboardState> = {};
    if (
      afterRound === 3 &&
      cfg.order7KeystoneConcedeEnabled &&
      cp.assume_check &&
      !cp.assume_check.skipped &&
      (cp.assume_check.both_not_stated || []).length > 0 &&
      !overrides?.order7_sort
    ) {
      const o7SortRes = await runOrder7PostureAndSort({
        cp: cappedCp,
        transports,
        cfg,
        prevDash,
        addedCosts,
        warnings,
        stepDeadlineMs,
        beforeQuotationCheck: true,
      });
      r3Order7Overrides = {
        order7_posture: o7SortRes.order7Posture,
        order7_sort: o7SortRes.order7Sort,
      };
    }
    const { entered_conceded_links } = computePhase2ConcedeCounts(finalLedger, keystoneDecisions, {
      concedeByCountEnabled: cfg.concedeByCountEnabled,
      order7KeystoneConcedeEnabled: cfg.order7KeystoneConcedeEnabled,
      rounds: cappedRounds,
      steps_taken_back: overrides?.steps_taken_back,
    });
    const updatedState: BadTestimonyDashboardState = {
      ...prevDash,
      enabled: true,
      zero_verdict_authority: true,
      prompts_status: promptsStatus,
      status: afterRound === 4 ? 'COMPLETED' : 'PART_A_ONLY',
      config: cfg,
      keystone_grants_entries: keystoneGrantsEntries,
      warnings,
      phase2_ledger: finalLedger,
      phase2_entered_conceded: afterRound === 4 ? concedesOfNullKeystonesOut(entered_conceded_links, nullKeystones(cp)) : prevDash.phase2_entered_conceded ?? [],
      phase2_reading_notes: readingNotes,
      phase2_refusal_notes: refusalNotes,
      ...(droppedLayerDecisions.length > 0 ? { dropped_layer_decisions: droppedLayerDecisions } : {}),
      ...(heldLayerDecisions.length > 0 ? { held_layer_decisions: heldLayerDecisions } : {}),
      ...(prevDash?.class2_held_link_questions?.length
        ? { class2_held_link_questions: prevDash.class2_held_link_questions }
        : {}),
      ...(prevDash?.class2_link_question_call
        ? { class2_link_question_call: prevDash.class2_link_question_call }
        : {}),
      ...(prevDash?.class2_link_question_decisions?.length
        ? { class2_link_question_decisions: prevDash.class2_link_question_decisions }
        : {}),
      ...(unnumberedAdded.length > 0 ? { unnumbered_l2_added: unnumberedAdded } : {}),
      ...(wordFormLines.length > 0 ? { word_form_lines: wordFormLines } : {}),
      ...(persistedFactsNotStated !== undefined ? { facts_marked_not_stated: persistedFactsNotStated } : {}),
      phase2_pending_step: null,
      completed_at: afterRound === 4 ? new Date().toISOString() : null,
      ...r3Order7Overrides,
      ...overrides,
    };
    if (cfg.studentViewEnabled) {
      const { kjvMap: srKjvMap, lexiconMap: srLexMap } = buildCheckpointKjvAndLexiconMaps(cappedCpWithAdded);
      updatedState.student_report = buildStudentBadTestimonyReportJson(
        updatedState,
        [],
        cappedRounds,
        srKjvMap,
        srLexMap,
      );
    }
    return {
      ...cp,
      bad_testimony_dashboard: updatedState,
      call_costs: [...cp.call_costs, ...addedCosts],
      stage_cursor: doneStage,
    };
  };

  const yieldToSubPhase = (
    nextPending: Phase2PendingStepState,
    currentLedger: Phase2LedgerEntry[],
    overrides?: Partial<BadTestimonyDashboardState>,
  ): DebateCheckpoint => {
    const updatedState: BadTestimonyDashboardState = {
      ...prevDash,
      enabled: true,
      zero_verdict_authority: true,
      prompts_status: promptsStatus,
      status: 'STEP1_COMPLETE',
      config: cfg,
      keystone_grants_entries: keystoneGrantsEntries,
      warnings,
      phase2_ledger: currentLedger,
      phase2_reading_notes: readingNotes,
      phase2_refusal_notes: refusalNotes,
      ...(droppedLayerDecisions.length > 0 ? { dropped_layer_decisions: droppedLayerDecisions } : {}),
      ...(heldLayerDecisions.length > 0 ? { held_layer_decisions: heldLayerDecisions } : {}),
      ...(prevDash?.class2_held_link_questions?.length
        ? { class2_held_link_questions: prevDash.class2_held_link_questions }
        : {}),
      ...(prevDash?.class2_link_question_call
        ? { class2_link_question_call: prevDash.class2_link_question_call }
        : {}),
      ...(prevDash?.class2_link_question_decisions?.length
        ? { class2_link_question_decisions: prevDash.class2_link_question_decisions }
        : {}),
      ...(unnumberedAdded.length > 0 ? { unnumbered_l2_added: unnumberedAdded } : {}),
      ...(wordFormLines.length > 0 ? { word_form_lines: wordFormLines } : {}),
      ...(persistedFactsNotStated !== undefined ? { facts_marked_not_stated: persistedFactsNotStated } : {}),
      phase2_pending_step: nextPending,
      completed_at: null,
      ...overrides,
    };
    return {
      ...cp,
      bad_testimony_dashboard: updatedState,
      call_costs: [...cp.call_costs, ...addedCosts],
      stage_cursor: step2Stage,
    };
  };

  const abortOnReaderFailure = async (
    reasonWarning: string,
    overrides?: Partial<BadTestimonyDashboardState>,
  ): Promise<DebateCheckpoint> => {
    if (!readingNotes.includes(activeFailNotice)) readingNotes.push(activeFailNotice);
    warnings.push(reasonWarning);
    if (hasP4Work) {
      return yieldToSubPhase(
        {
          ...pending,
          pre_reading_ledger: rollbackLedger,
          skip_p2_p3_match: true,
          step2_sub_phase: 'P4',
        },
        rollbackLedger,
        { step2_skipped_reason: activeFailNotice, ...overrides },
      );
    }
    return finalizeStep2(rollbackLedger, [], { step2_skipped_reason: activeFailNotice, ...overrides });
  };

  // Sub-phase P2: Luna backup check (in its own bounded step), yielding to P3 if send-back is needed.
  if (subPhase === 'P2') {
    const adminStep1Validation = pending.p1_admin_validation;
    const backupStep1Validation = pending.p1_backup_validation;
    if (!adminStep1Validation || !backupStep1Validation) {
      return hasP4Work
        ? yieldToSubPhase({ ...pending, skip_p2_p3_match: true, step2_sub_phase: 'P4' }, ledger)
        : finalizeStep2(ledger, []);
    }
    const missedClass1 = pending.missed_class1_candidates || [];
    const adminOpen = adminStep1Validation.kept.filter(e => isOpenCloseState(e.status_at_close));
    const shownStep1Idxs = new Set(adminOpen.map(e => e.step1_idx));
    let backupAuditStep2: BadTestimonyCallRecord | null = prevDash.backup_audit_step2 ?? null;
    let p2ThisRoundRecord: BadTestimonyCallRecord | null = null;
    let backupAuditFlags: BadTestimonyBackupAuditFlag[] = [];
    let p2OkThisRound = false;
    const backupObjectedLines: Array<{ side: BadTestimonySide; quote: string }> = [
      ...(prevDash.backup_objected_lines || []),
    ];

    if (adminOpen.length >= 1 && prompts.backupAuditSystemPrompt.trim()) {
      recordBackupReaderPostureFallbackWarning(
        cp.reader_posture_exchanges?.btd_backup,
        cfg.backupModel,
        warnings,
      );
      const p2UserPrompt = buildBackupAuditUserPrompt(cappedCpWithAdded, adminOpen, { maxRound: afterRound });
      const p2Res = await callDashboardModelWithRetry(
        cappedCp,
        transports,
        {
          role: 'BACKUP_AUDIT_STEP2',
          stage: `BAD_TESTIMONY_P2_R${afterRound}_LUNA`,
          seat: 'btd_backup',
          model: cfg.backupModel,
          fam: cfg.backupFam,
          maxTokens: cfg.backupMaxCompletionTokens,
          temperature: null,
          timeoutMs: cfg.backupTimeoutMs,
          stream: false,
          systemPrompt: prompts.backupAuditSystemPrompt,
          userPrompt: p2UserPrompt,
          requiredArrayKey: 'flags',
          class1Step1Idxs: new Set(adminOpen.filter(e => e.class === 'CLASS 1').map(e => e.step1_idx)),
        },
        addedCosts,
        stepDeadlineMs,
        warnings,
      );
      backupAuditStep2 = p2Res.record;
      p2ThisRoundRecord = p2Res.record;
      if (p2Res.record.attempt_status !== 'OK' || !p2Res.parsedObj) {
        return abortOnReaderFailure(
          `P2 after Round ${afterRound} incomplete (Luna=${p2Res.record.attempt_status}); ${
            p5Finished ? 'P5 updates kept, no new lines entered.' : 'whole reading rolled back, earlier ledger preserved.'
          }`,
          {
            backup_audit_step2: backupAuditStep2,
            backup_audit_flags: [],
            phase2_readings_by_round: mergePhase2RoundReading(prevDash.phase2_readings_by_round, afterRound, {
              p2_backup_audit: p2ThisRoundRecord,
              p2_backup_flags: [],
              status: 'INCOMPLETE',
            }),
          },
        );
      }
      const parsedP2Flags = parseBackupAuditFlagsWithMeta(
        p2Res.parsedObj,
        cappedRounds,
        lex.text,
        shownStep1Idxs,
      );
      backupAuditFlags = parsedP2Flags.flags;
      const p2HeldTargetIdxs = new Set<number>();
      if (layersConseqOn && backupAuditFlags.length > 0) {
        const p2Conseq = applyP2FlagsLayersConsequence(backupAuditFlags, adminOpen, {
          afterRound,
          sendBackFailed: Boolean(p2ThisRoundRecord?.layers_sendback_failed),
        });
        backupAuditFlags = p2Conseq.keptFlags;
        for (const hIdx of p2Conseq.heldTargetStep1Idxs) p2HeldTargetIdxs.add(hIdx);
        if (p2Conseq.records.length > 0) {
          if (p2ThisRoundRecord?.layers_sendback_failed) {
            heldLayerDecisions.push(...p2Conseq.records);
            if (!readingNotes.includes(activeFailNotice)) readingNotes.push(activeFailNotice);
          } else {
            droppedLayerDecisions.push(...p2Conseq.records);
          }
        }
      }
      // WALL-17488 B2: record every shown CLASS 3 line carrying a readable P2 flag RIGHT HERE in P2,
      // regardless of what happens afterward (withdrawn, sibling unreadable flag, or kept).
      if (PHASE2_ADMIN_STANDS_ENABLED) {
        const readableFlaggedIdxs = new Set(backupAuditFlags.map(f => f.step1_idx));
        for (const shown of adminOpen) {
          if (shown.class !== 'CLASS 3') continue;
          if (!readableFlaggedIdxs.has(shown.step1_idx)) continue;
          if (!backupObjectedLines.some(w => w.side === shown.side && entriesOverlapSameLine(shown.quote, [w.quote]))) {
            backupObjectedLines.push({ side: shown.side, quote: shown.quote });
          }
        }
      }
      // W4 WALL-17049 #3 / W1 WALL-17051 #2(3): if any P2 flag had an unreadable number,
      // out-of-range step1_idx, or invalid type and was dropped, warn and allow no admin-only
      // entry of this reading to enter by no-objection.
      p2OkThisRound = !parsedP2Flags.hadUnreadableFlags;
      if (parsedP2Flags.hadUnreadableFlags) {
        warnings.push(
          `P2 after Round ${afterRound} dropped ${parsedP2Flags.droppedCount} unreadable/out-of-range flag(s); admin-only no-objection promotion disabled for this reading.`,
        );
      }
      if (p2HeldTargetIdxs.size > 0) {
        for (const hIdx of p2HeldTargetIdxs) shownStep1Idxs.delete(hIdx);
      }
    }

    const verifiedFlags = backupAuditFlags.filter(f => f.evidence_verified);
    const willRunP3 =
      cfg.maxSendBackPasses >= 1 &&
      Boolean(prompts.adminSendBackSystemPrompt.trim()) &&
      (verifiedFlags.length >= 1 || missedClass1.length >= 1 || adminStep1Validation.diagnostics.length >= 1);

    if (willRunP3) {
      return yieldToSubPhase(
        {
          ...pending,
          pre_reading_ledger: preReadingLedger,
          step2_sub_phase: 'P3',
          p2_record: p2OkThisRound ? backupAuditStep2 : null,
          p2_flags: backupAuditFlags,
        },
        ledger,
        {
          backup_audit_step2: backupAuditStep2,
          backup_audit_flags: backupAuditFlags,
          phase2_readings_by_round: mergePhase2RoundReading(prevDash.phase2_readings_by_round, afterRound, {
            p2_backup_audit: p2ThisRoundRecord,
            p2_backup_flags: backupAuditFlags,
            status: 'IN_PROGRESS',
          }),
          ...(backupObjectedLines.length > 0 ? { backup_objected_lines: backupObjectedLines } : {}),
        },
      );
    }

    const p2HeldIdxsFinal = new Set(
      heldLayerDecisions
        .filter(h => h.after_round === afterRound && h.phase === 'P2_BACKUP' && typeof h.step1_idx === 'number')
        .map(h => h.step1_idx as number),
    );
    ledger = matchDualReaderEntries(
      adminStep1Validation.kept
        .filter(e => !p2HeldIdxsFinal.has(e.step1_idx))
        .map(e => ({ ...e, orig_step1_idx: e.step1_idx })),
      backupStep1Validation.kept,
      ledger,
      afterRound,
      cappedRounds,
      effectiveChecklist,
      {
        ok: p2OkThisRound,
        shownStep1Idxs,
        flaggedStep1Idxs: new Set(backupAuditFlags.map(f => f.step1_idx)),
      },
      backupObjectedLines,
    );
    const noLayersObjRecordsP2 = droppedLayerDecisions.filter(
      d => d.after_round === afterRound && d.mark === 'STANDS: OBJECTION HAD NO LAYERS',
    );
    if (noLayersObjRecordsP2.length > 0) {
      ledger = ledger.map(ex =>
        ex.status !== 'DISPUTED' &&
        !isDefenderClearedByBoth(ex) &&
        !isChallengerClearedByBoth(ex) &&
        noLayersObjRecordsP2.some(d => d.side === ex.side && entriesOverlapSameLine(d.quote, [ex.quote, ...ex.laid_quotes]))
          ? { ...ex, stood_no_layers_objection: true }
          : ex,
      );
    }
    commitRefusalNotes([]);

    const linkQResP2 = await runClass2LinkQuestionCall({
      cp: cappedCp,
      transports,
      cfg,
      afterRound,
      adminHeldItems: adminStep1Validation.held_link_questions,
      existingLedger: ledger,
      cappedRounds,
      effectiveChecklist,
      lex,
      addedCosts,
      stepDeadlineMs,
      warnings,
    });
    ledger = linkQResP2.ledger;
    const allLinkQDecisionsP2 = [
      ...(prevDash.class2_link_question_decisions || []),
      ...linkQResP2.decisions,
    ];

    const p2DoneRoundReadings = mergePhase2RoundReading(prevDash.phase2_readings_by_round, afterRound, {
      p2_backup_audit: p2ThisRoundRecord,
      p2_backup_flags: backupAuditFlags,
      ...(linkQResP2.callRecord ? { class2_link_question_call: linkQResP2.callRecord } : {}),
      ...(linkQResP2.decisions.length > 0 ? { class2_link_question_decisions: linkQResP2.decisions } : {}),
      status: 'COMPLETED',
    });

    if (hasP4Work) {
      return yieldToSubPhase(
        {
          ...pending,
          pre_reading_ledger: preReadingLedger,
          skip_p2_p3_match: true,
          step2_sub_phase: 'P4',
          p2_record: backupAuditStep2,
          p2_flags: backupAuditFlags,
        },
        ledger,
        {
          backup_audit_step2: backupAuditStep2,
          backup_audit_flags: backupAuditFlags,
          admin_step1_validation: adminStep1Validation,
          backup_step1_validation: backupStep1Validation,
          missed_class1_candidates: missedClass1,
          phase2_readings_by_round: p2DoneRoundReadings,
          ...(linkQResP2.callRecord ? { class2_link_question_call: linkQResP2.callRecord } : {}),
          ...(allLinkQDecisionsP2.length > 0 ? { class2_link_question_decisions: allLinkQDecisionsP2 } : {}),
          ...(backupObjectedLines.length > 0 ? { backup_objected_lines: backupObjectedLines } : {}),
        },
      );
    }

    return finalizeStep2(ledger, [], {
      backup_audit_step2: backupAuditStep2,
      backup_audit_flags: backupAuditFlags,
      admin_step1_validation: adminStep1Validation,
      backup_step1_validation: backupStep1Validation,
      missed_class1_candidates: missedClass1,
      phase2_readings_by_round: p2DoneRoundReadings,
      ...(linkQResP2.callRecord ? { class2_link_question_call: linkQResP2.callRecord } : {}),
      ...(allLinkQDecisionsP2.length > 0 ? { class2_link_question_decisions: allLinkQDecisionsP2 } : {}),
      ...(backupObjectedLines.length > 0 ? { backup_objected_lines: backupObjectedLines } : {}),
    });
  }

  // Sub-phase P3: GLM send-back (in its own bounded step), followed by dual-reader matching.
  if (subPhase === 'P3') {
    const adminStep1Validation = pending.p1_admin_validation;
    const backupStep1Validation = pending.p1_backup_validation;
    if (!adminStep1Validation || !backupStep1Validation) {
      return hasP4Work
        ? yieldToSubPhase({ ...pending, skip_p2_p3_match: true, step2_sub_phase: 'P4' }, ledger)
        : finalizeStep2(ledger, []);
    }
    const missedClass1 = pending.missed_class1_candidates || [];
    const backupAuditStep2 = pending.p2_record ?? prevDash.backup_audit_step2 ?? null;
    const backupAuditFlags = pending.p2_flags ?? prevDash.backup_audit_flags ?? [];
    const verifiedFlags = backupAuditFlags.filter(f => f.evidence_verified);

    const ownLinkSteps = prevDash.phase2_readings_by_round?.[`R${afterRound}`]?.p1_admin_link_steps;
    const p3UserPrompt = buildAdminSendBackUserPrompt(
      cappedCpWithAdded,
      adminStep1Validation.kept,
      adminStep1Validation.diagnostics,
      verifiedFlags,
      missedClass1,
      { maxRound: afterRound, ownLinkSteps },
    );
    recordAdminReaderPostureFallbackWarning(
      cp.reader_posture_exchanges?.btd_admin,
      cfg.adminModel,
      warnings,
    );
    const p3Res = await callDashboardModelWithRetry(
      cappedCp,
      transports,
      {
        role: 'ADMIN_SENDBACK_STEP2',
        stage: `BAD_TESTIMONY_P3_R${afterRound}_GLM`,
        seat: 'btd_admin',
        model: cfg.adminModel,
        fam: cfg.adminFam,
        maxTokens: cfg.adminMaxTokens,
        temperature: cfg.adminTemperature,
        timeoutMs: cfg.adminTimeoutMs,
        stream: cfg.adminFam === 'zai',
        systemPrompt: prompts.adminSendBackSystemPrompt,
        userPrompt: p3UserPrompt,
        requiredArrayKey: 'decisions',
        class1Step1Idxs: new Set(adminStep1Validation.kept.filter(e => e.class === 'CLASS 1').map(e => e.step1_idx)),
      },
      addedCosts,
      stepDeadlineMs,
      warnings,
    );
    const adminSendBackStep2 = p3Res.record;
    if (p3Res.record.attempt_status !== 'OK' || !p3Res.parsedObj) {
      return abortOnReaderFailure(
        `P3 after Round ${afterRound} incomplete (GLM=${p3Res.record.attempt_status}); ${
          p5Finished ? 'P5 updates kept, no new lines entered.' : 'whole reading rolled back, earlier ledger preserved.'
        }`,
        {
          backup_audit_step2: backupAuditStep2,
          backup_audit_flags: backupAuditFlags,
          admin_sendback_step2: adminSendBackStep2,
          phase2_readings_by_round: mergePhase2RoundReading(prevDash.phase2_readings_by_round, afterRound, {
            p3_admin_sendback: adminSendBackStep2,
            status: 'INCOMPLETE',
          }),
        },
      );
    }

    const parsed = parseSendBackDecisions(p3Res.parsedObj);
    let adminSendBackDecisions = parsed.decisions;
    let adminSendBackMissedC1Decisions = refuseUnfoundedAccepts(parsed.missedClass1Decisions, ownLinkSteps, cappedRounds);
    if (layersConseqOn) {
      const p3Conseq = applyP3DecisionsLayersConsequence(
        adminSendBackDecisions,
        adminSendBackMissedC1Decisions,
        adminStep1Validation.kept,
        {
          afterRound,
          sendBackFailed: Boolean(adminSendBackStep2.layers_sendback_failed),
        },
      );
      adminSendBackDecisions = p3Conseq.keptDecisions;
      adminSendBackMissedC1Decisions = p3Conseq.keptMissedClass1Decisions;
      if (p3Conseq.records.length > 0) {
        if (adminSendBackStep2.layers_sendback_failed) {
          heldLayerDecisions.push(...p3Conseq.records);
        } else {
          droppedLayerDecisions.push(...p3Conseq.records);
        }
        if (!readingNotes.includes(activeFailNotice)) readingNotes.push(activeFailNotice);
      }
    }
    const merged = mergeStep2Decisions(
      adminStep1Validation.kept,
      adminSendBackDecisions,
      adminSendBackMissedC1Decisions,
    );
    const adminStep2Validation = validateCardsDeterministic(merged, cappedRounds, lex.servedMap, {
      enforceClass1DisputedGround: true, declaredActs: approvedActsOf(cp),
      addedSheetMap: lex.addedMap,
    });
    commitRefusalNotes([formatDeterministicRefusalNote(afterRound, 'P3 admin', adminStep2Validation)]);

    const adminOpenStep1 = adminStep1Validation.kept.filter(e => isOpenCloseState(e.status_at_close));
    const adminOpenByIdx = new Map(adminOpenStep1.map(e => [e.step1_idx, e]));
    const shownStep1Idxs = new Set<number>();
    for (const e of adminStep2Validation.kept) {
      const origIdx = typeof e.orig_step1_idx === 'number' ? e.orig_step1_idx : null;
      if (origIdx === null) continue;
      const shown = adminOpenByIdx.get(origIdx);
      if (!shown) continue;
      // W4 WALL-17049 #4: an entry changed in P3 to another line, side, or class was not the one
      // the backup was shown (layers-only edits keep eligibility).
      if (
        shown.side === e.side &&
        shown.class === e.class &&
        shown.round === e.round &&
        normText(shown.quote) === normText(e.quote)
      ) {
        shownStep1Idxs.add(origIdx);
      }
    }
    const p2OkThisRound = pending.p2_record?.attempt_status === 'OK';
    const p2FlagsThisRound = p2OkThisRound ? (pending.p2_flags ?? []) : [];

    const p2HeldIdxsP3 = new Set(
      heldLayerDecisions
        .filter(h => h.after_round === afterRound && h.phase === 'P2_BACKUP' && typeof h.step1_idx === 'number')
        .map(h => h.step1_idx as number),
    );
    for (const hIdx of p2HeldIdxsP3) shownStep1Idxs.delete(hIdx);

    // WALL-20828 D / WALL-20829 C / WALL-20830 B / WALL-20838 #1 / WALL-20840 / WALL-20860 B / WALL-20889 A:
    // Clear ALREADY-ENTERED Defender and Challenger lines FIRST (before matchDualReaderEntries) so that if both
    // readers clear an existing entry in one class (P2 FLAG_FALSE_POSITIVE + P3 WITHDRAW, each with statement
    // and valid layers) and hold a charge in another class on the same line in this same reading, the cleared
    // entry becomes CLEARED_BY_BOTH_DASHBOARD_ADMINS (counts 0) first and matchDualReaderEntries enters the
    // other-class charge cleanly. Never touches cured entries.
    const p2ThisRoundOkForClear =
      p2OkThisRound ||
      prevDash.phase2_readings_by_round?.[`R${afterRound}`]?.p2_backup_audit?.attempt_status === 'OK';
    const p2FlagsSameReadingForClear =
      p2ThisRoundOkForClear && Array.isArray(pending.p2_flags) ? pending.p2_flags : [];
    if (p2FlagsSameReadingForClear.length > 0 && adminSendBackDecisions.length > 0) {
      const defClearedRes = applyDefenderClearedByBothReaders({
        ledger,
        adminStep1Kept: adminStep1Validation.kept,
        adminStep2Kept: adminStep2Validation.kept,
        p2Flags: p2FlagsSameReadingForClear,
        p3Decisions: adminSendBackDecisions,
        afterRound,
      });
      const chalClearedRes = applyChallengerClearedByBothReaders({
        ledger: defClearedRes.ledger,
        adminStep1Kept: adminStep1Validation.kept,
        adminStep2Kept: adminStep2Validation.kept,
        p2Flags: p2FlagsSameReadingForClear,
        p3Decisions: adminSendBackDecisions,
        afterRound,
      });
      ledger = chalClearedRes.ledger;
    }

    ledger = matchDualReaderEntries(
      adminStep2Validation.kept.filter(
        e => !(typeof e.orig_step1_idx === 'number' && p2HeldIdxsP3.has(e.orig_step1_idx)),
      ),
      backupStep1Validation.kept,
      ledger,
      afterRound,
      cappedRounds,
      effectiveChecklist,
      {
        ok: p2OkThisRound,
        shownStep1Idxs,
        flaggedStep1Idxs: new Set(p2FlagsThisRound.map(f => f.step1_idx)),
      },
      prevDash.backup_objected_lines,
      adminStep1Validation.kept.filter(e => !p2HeldIdxsP3.has(e.step1_idx)),
    );
    const noLayersObjRecordsP3 = droppedLayerDecisions.filter(
      d => d.after_round === afterRound && d.mark === 'STANDS: OBJECTION HAD NO LAYERS',
    );
    if (noLayersObjRecordsP3.length > 0) {
      ledger = ledger.map(ex =>
        ex.status !== 'DISPUTED' &&
        !isDefenderClearedByBoth(ex) &&
        !isChallengerClearedByBoth(ex) &&
        noLayersObjRecordsP3.some(d => d.side === ex.side && entriesOverlapSameLine(d.quote, [ex.quote, ...ex.laid_quotes]))
          ? { ...ex, stood_no_layers_objection: true }
          : ex,
      );
    }

    const linkQResP3 = await runClass2LinkQuestionCall({
      cp: cappedCp,
      transports,
      cfg,
      afterRound,
      adminHeldItems: [
        ...adminStep1Validation.held_link_questions,
        ...adminStep2Validation.held_link_questions,
      ],
      existingLedger: ledger,
      cappedRounds,
      effectiveChecklist,
      lex,
      addedCosts,
      stepDeadlineMs,
      warnings,
    });
    ledger = linkQResP3.ledger;
    const allLinkQDecisionsP3 = [
      ...(prevDash.class2_link_question_decisions || []),
      ...linkQResP3.decisions,
    ];

    const p3HeldLinkQuestions = mergeHeldLinkQuestions(
      prevDash.class2_held_link_questions,
      adminStep2Validation.held_link_questions.map(h => ({
        ...h,
        after_round: afterRound,
        reader: 'ADMIN_STEP2' as const,
      })),
    );
    const p3Overrides: Partial<BadTestimonyDashboardState> = {
      admin_step1_validation: adminStep1Validation,
      backup_step1_validation: backupStep1Validation,
      missed_class1_candidates: missedClass1,
      backup_audit_step2: backupAuditStep2,
      backup_audit_flags: backupAuditFlags,
      admin_sendback_step2: adminSendBackStep2,
      admin_sendback_decisions: adminSendBackDecisions,
      admin_sendback_missed_class1_decisions: adminSendBackMissedC1Decisions,
      admin_step2_validation: adminStep2Validation,
      ...(p3HeldLinkQuestions.length > 0 ? { class2_held_link_questions: p3HeldLinkQuestions } : {}),
      ...(linkQResP3.callRecord ? { class2_link_question_call: linkQResP3.callRecord } : {}),
      ...(allLinkQDecisionsP3.length > 0 ? { class2_link_question_decisions: allLinkQDecisionsP3 } : {}),
      phase2_readings_by_round: mergePhase2RoundReading(prevDash.phase2_readings_by_round, afterRound, {
        p3_admin_sendback: adminSendBackStep2,
        p3_admin_decisions: adminSendBackDecisions,
        p3_admin_missed_class1_decisions: adminSendBackMissedC1Decisions,
        p3_admin_validation: adminStep2Validation,
        ...(linkQResP3.callRecord ? { class2_link_question_call: linkQResP3.callRecord } : {}),
        ...(linkQResP3.decisions.length > 0 ? { class2_link_question_decisions: linkQResP3.decisions } : {}),
        status: 'COMPLETED',
      }),
      ...(prevDash.backup_objected_lines?.length ? { backup_objected_lines: prevDash.backup_objected_lines } : {}),
    };

    if (hasP4Work) {
      return yieldToSubPhase(
        {
          ...pending,
          pre_reading_ledger: preReadingLedger,
          skip_p2_p3_match: true,
          step2_sub_phase: 'P4',
        },
        ledger,
        p3Overrides,
      );
    }

    return finalizeStep2(ledger, [], p3Overrides);
  }

  // Sub-phase P4 (after Round 4 only): runs in its own bounded step, including `other_side_called_grants` (Item 14).
  const keystoneDecisions: Phase2KeystoneConcedeDecision[] = [];
  let order7Overrides: Partial<BadTestimonyDashboardState> = {};
  if (hasP4Work && cfg.order7KeystoneConcedeEnabled) {
    const held = prevDash.order7_beside;
    const heldNeedsQuotedCheck = Boolean(
      held &&
        (rowsFromRoundsAlone(held.order7Sort.facts) ||
          (cappedCp.grounding_full &&
            (held.order7Sort.quoted_rows_missing_sides?.some(s => twoPartFactOnFor(s)) ||
              held.order7Sort.facts.some(
                f =>
                  twoPartFactOnFor(f.side) &&
                  (f.terra_c?.split_refused?.why === QUOTED_ROWS_UNAVAILABLE_WHY ||
                    f.terra_d?.split_refused?.why === QUOTED_ROWS_UNAVAILABLE_WHY),
              )))),
    );
    const [o7, stepsTakenBack] = await Promise.all([
      held
        ? heldNeedsQuotedCheck
          ? recheckHeldOrder7WithGrounding(held, {
              cp: cappedCp,
              transports,
              cfg,
              prevDash,
              keystoneGrantsEntries,
              rounds: cappedRounds,
              addedCosts,
              warnings,
              readingNotes,
              entryReadingRun: true,
              stepDeadlineMs,
            })
          : held
        : runOrder7AfterRound4({
            cp: cappedCp,
            transports,
            cfg,
            prevDash,
            keystoneGrantsEntries,
            rounds: cappedRounds,
            addedCosts,
            warnings,
            readingNotes,
            entryReadingRun: true,
            stepDeadlineMs,
          }),
      withdrawnStepEnabled()
        ? readStepsTakenBack({
            cp: cappedCp,
            transports,
            cfg,
            ledger,
            keystoneGrantsEntries,
            checklist: effectiveChecklist,
            rounds: cappedRounds,
            addedCosts,
            warnings,
            stepDeadlineMs,
          })
        : undefined,
    ]);
    if (held && !heldNeedsQuotedCheck) {
      warnings.push(...held.warnings.filter(w => !warnings.includes(w)));
      const entered = entriesOfRound4Entered(readingNotes);
      for (const n of held.notes.map(n => (entered ? n + ENTRIES_WERE_ENTERED : n))) if (!readingNotes.includes(n)) readingNotes.push(n);
    }
    keystoneDecisions.push(...o7.keystoneDecisions);
    for (const s of Object.values(stepsTakenBack || {})) if (s.status === 'INCOMPLETE') readingNotes.push(STEP_REPORT.lost.replace('<side>', s.side));
    order7Overrides = {
      ...(held ? { order7_beside: undefined } : {}),
      order7_posture: o7.order7Posture,
      order7_sort: o7.order7Sort,
      order7_keystone: o7.order7Keystone,
      ...(stepsTakenBack ? { steps_taken_back: stepsTakenBack } : {}),
    };
  } else if (hasP4Work) {
    recordAdminReaderPostureFallbackWarning(
      cp.reader_posture_exchanges?.btd_admin,
      cfg.adminModel,
      warnings,
    );
    recordBackupReaderPostureFallbackWarning(
      cp.reader_posture_exchanges?.btd_backup,
      cfg.backupModel,
      warnings,
    );
    const p4SideResults = await Promise.all(
      keystonesToRead(keystoneGrantsEntries).map(withLinesAskedOffPage).map(async ke => {
        const sideWarnings: string[] = [];
        const sideReadingNotes: string[] = [];
        let sideDecision: Phase2KeystoneConcedeDecision | null = null;
        let sideFailed = false;
        const candidateLines = [
          ...ke.grants,
          ...ke.other_side_called_grants,
          ...ke.later_restated_keystone_lines.map(r => ({ num: r.num, round: r.round, quote: r.line })),
        ].sort((a, b) => a.num - b.num);
        if (candidateLines.length === 0) {
          return { side: ke.side, sideDecision, sideReadingNotes, sideWarnings, sideFailed };
        }
        const expectedP4Nums = [...new Set(candidateLines.map(c => c.num))].sort((a, b) => a - b);
        const otherKe = keystonesToRead(keystoneGrantsEntries).find(o => o.side !== ke.side) || null;
        const p4UserPrompt = buildUserPromptP4Keystone(ke.side, ke, cappedRounds, otherKe);
        const [glmP4, lunaP4] = await Promise.all([
          callDashboardModelWithRetry(
            cappedCp,
            transports,
            {
              role: 'ADMIN_STEP1',
              stage: `BAD_TESTIMONY_P4_${ke.side}_GLM`,
              seat: 'btd_admin',
              model: cfg.adminModel,
              fam: cfg.adminFam,
              maxTokens: cfg.adminMaxTokens,
              temperature: cfg.adminTemperature,
              timeoutMs: cfg.adminTimeoutMs,
              stream: cfg.adminFam === 'zai',
              systemPrompt: noChangeWithStep(readerWordsFrozen(String(prompts.keystoneP4Prompt || ''))),
              userPrompt: p4UserPrompt,
              requiredArrayKey: 'items',
            },
            addedCosts,
            stepDeadlineMs,
            sideWarnings,
          ),
          callDashboardModelWithRetry(
            cappedCp,
            transports,
            {
              role: 'BACKUP_STEP1',
              stage: `BAD_TESTIMONY_P4_${ke.side}_LUNA`,
              seat: 'btd_backup',
              model: cfg.backupModel,
              fam: cfg.backupFam,
              maxTokens: cfg.backupMaxCompletionTokens,
              temperature: null,
              timeoutMs: cfg.backupTimeoutMs,
              stream: false,
              systemPrompt: noChangeWithStep(readerWordsFrozen(String(prompts.keystoneP4Prompt || ''))),
              userPrompt: p4UserPrompt,
              requiredArrayKey: 'items',
            },
            addedCosts,
            stepDeadlineMs,
            sideWarnings,
          ),
        ]);

        if (glmP4.record.attempt_status === 'OK' && lunaP4.record.attempt_status === 'OK') {
          const buildMissingP4Prompt = (missingNums: number[]): string => {
            const missingSet = new Set(missingNums);
            const filteredKe = {
              ...ke,
              grants: ke.grants.filter(g => missingSet.has(g.num)),
              other_side_called_grants: ke.other_side_called_grants.filter(g => missingSet.has(g.num)),
              later_restated_keystone_lines: ke.later_restated_keystone_lines.filter(r => missingSet.has(r.num)),
            };
            return buildUserPromptP4Keystone(ke.side, filteredKe, cappedRounds, otherKe);
          };
          const [glmP4Completed, lunaP4Completed] = await Promise.all([
            completeNumberedReaderReply({
              cp: cappedCp,
              transports,
              expectedNums: expectedP4Nums,
              initialParsedObj: glmP4.parsedObj,
              parseReply: parseP4KeystoneReply,
              buildMissingUserPrompt: buildMissingP4Prompt,
              retrySpec: {
                role: 'ADMIN_STEP1',
                stage: `BAD_TESTIMONY_P4_${ke.side}_GLM_MISSING`,
                seat: 'btd_admin',
                model: cfg.adminModel,
                fam: cfg.adminFam,
                maxTokens: cfg.adminMaxTokens,
                temperature: cfg.adminTemperature,
                timeoutMs: cfg.adminTimeoutMs,
                stream: cfg.adminFam === 'zai',
                systemPrompt: noChangeWithStep(readerWordsFrozen(String(prompts.keystoneP4Prompt || ''))),
                requiredArrayKey: 'items',
              },
              addedCosts,
              stepDeadlineMs,
              warningsOut: sideWarnings,
            }),
            completeNumberedReaderReply({
              cp: cappedCp,
              transports,
              expectedNums: expectedP4Nums,
              initialParsedObj: lunaP4.parsedObj,
              parseReply: parseP4KeystoneReply,
              buildMissingUserPrompt: buildMissingP4Prompt,
              retrySpec: {
                role: 'BACKUP_STEP1',
                stage: `BAD_TESTIMONY_P4_${ke.side}_LUNA_MISSING`,
                seat: 'btd_backup',
                model: cfg.backupModel,
                fam: cfg.backupFam,
                maxTokens: cfg.backupMaxCompletionTokens,
                temperature: null,
                timeoutMs: cfg.backupTimeoutMs,
                stream: false,
                systemPrompt: noChangeWithStep(readerWordsFrozen(String(prompts.keystoneP4Prompt || ''))),
                requiredArrayKey: 'items',
              },
              addedCosts,
              stepDeadlineMs,
              warningsOut: sideWarnings,
            }),
          ]);

          const unreadP4Nums = expectedP4Nums.filter(
            n => !glmP4Completed.byNum.has(n) || !lunaP4Completed.byNum.has(n),
          );
          if (unreadP4Nums.length > 0) {
            const readCount = expectedP4Nums.length - unreadP4Nums.length;
            sideReadingNotes.push(
              `KEYSTONE CHECK AFTER ROUND ${afterRound} (${ke.side}): ${readCount} of ${expectedP4Nums.length} numbered line(s) read; line(s) ${unreadP4Nums.join(', ')} not read after retry.`,
            );
            sideWarnings.push(
              `P4 after Round ${afterRound} (${ke.side}): ${readCount}/${expectedP4Nums.length} numbered lines read by both readers after retry; not read=[${unreadP4Nums.join(', ')}] (GLM missing=[${glmP4Completed.stillMissing.join(', ')}], Luna missing=[${lunaP4Completed.stillMissing.join(', ')}]).`,
            );
          }

          const yesNums: number[] = [];
          const ownKeys: BadTestimonyRoundKey[] =
            ke.side === 'DEFENDER' ? ['CR1', 'CR2', 'CR3', 'CR4'] : ['DR1', 'DR2', 'DR3', 'DR4'];
          const ownSideTextNorm = normalizeOverlapText(
            ownKeys.map(k => String(cappedRounds[k] || '')).filter(Boolean).join('\n'),
          );
          const normKs = normalizeOverlapText(ke.keystone_line);
          const ksVerified = Boolean(normKs && ownSideTextNorm.includes(normKs));
          for (const num of expectedP4Nums) {
            const gi = glmP4Completed.byNum.get(num);
            const li = lunaP4Completed.byNum.get(num);
            if (!gi || !li) continue;
            if (gi.answer === 'YES' && li.answer === 'YES') {
              // The page's own line is looked up in the rounds, by its number: a reader copies it
              // back with the page's round tag and quotation marks, which no round holds.
              const pageLine = candidateLines.find(c => c.num === num)?.quote || '';
              const normLine = normalizeOverlapText(pageLine);
              const named =
                p4ReplyNamesPageLine(gi.line, pageLine) && p4ReplyNamesPageLine(li.line, pageLine);
              if (named && normLine && ownSideTextNorm.includes(normLine)) {
                yesNums.push(num);
              } else {
                sideWarnings.push(
                  `P4 after Round ${afterRound} (${ke.side}, line ${num}): both readers answered YES, not entered: ${
                    named ? 'the line was not found in the rounds of its side' : 'a reader copied back a different line'
                  }.`,
                );
              }
            }
          }
          if (yesNums.length > 0) {
            sideDecision = {
              side: ke.side,
              keystone_id: ke.keystone_id,
              line_nums: yesNums,
              glm_yes: true,
              luna_yes: true,
              line_verified_in_rounds: true,
              keystone_verified_in_rounds: ksVerified,
            };
          }
        } else {
          sideFailed = true;
          sideWarnings.push(
            `P4 after Round ${afterRound} incomplete for ${ke.side} (GLM=${glmP4.record.attempt_status}: ${
              glmP4.record.error || 'no error'
            }; Luna=${lunaP4.record.attempt_status}: ${lunaP4.record.error || 'no error'}).`,
          );
        }
        return { side: ke.side, sideDecision, sideReadingNotes, sideWarnings, sideFailed };
      }),
    );

    const roundNotCompletePrefix = `READING AFTER ROUND ${afterRound}: NOT COMPLETE.`;
    const entryReadingFailed = readingNotes.some(n => n.startsWith(roundNotCompletePrefix));
    for (const r of p4SideResults) {
      if (r.sideDecision) keystoneDecisions.push(r.sideDecision);
      if (r.sideFailed) {
        const p4FailNotice = entryReadingFailed
          ? `KEYSTONE CHECK AFTER ROUND ${afterRound} (${r.side}): NOT COMPLETE. Nothing is conceded from it.`
          : `KEYSTONE CHECK AFTER ROUND ${afterRound} (${r.side}): NOT COMPLETE. Nothing is conceded from it. The entries of that reading were entered, and their headings and counts include them.`;
        if (!readingNotes.includes(p4FailNotice)) {
          readingNotes.push(p4FailNotice);
        }
      }
      for (const note of r.sideReadingNotes) {
        if (!readingNotes.includes(note)) readingNotes.push(note);
      }
      warnings.push(...r.sideWarnings);
    }
  }

  return finalizeStep2(ledger, keystoneDecisions, order7Overrides);
}

// ============================================================================
// Order 7: Dedicated Dual terra-C / terra-D Posture, Sort, and Keystone Join
// (WALL-17293..17303)
// ============================================================================

async function signSingleOrder7ReaderOnce(params: {
  cp: DebateCheckpoint;
  transports: OrchestratorTransports;
  cfg: BadTestimonyDashboardConfig;
  seat: 'terra-C' | 'terra-D';
  addedCosts: CallCostEntry[];
  stepDeadlineMs: number;
  warnings?: string[];
}): Promise<{ accepted: boolean; reply: string }> {
  const { cp, transports, cfg, seat, addedCosts, stepDeadlineMs, warnings } = params;
  const stage = seat === 'terra-C' ? 'ACCEPT_READER_POSTURE_ORDER7_TERRA_C' : 'ACCEPT_READER_POSTURE_ORDER7_TERRA_D';
  const { timeoutMs } = computeBoundedAttemptTimeoutMs(120_000, stepDeadlineMs, Date.now());
  const t0 = Date.now();
  try {
    const res = await transports.llm.call({
      stage,
      seat,
      fam: cfg.order7Fam,
      model: cfg.order7Model,
      max_tokens: 4096,
      timeout_ms: timeoutMs,
      stepDeadlineMs: stepDeadlineMs - 5_000,
      cache_key: `${cp.run_token}:order7:sign:${seat}`,
      conv_id: `${cp.run_token}:order7:sign:${seat}`,
      messages: [{ role: 'user', content: getEffectiveReaderPosturePrompt(undefined, warnings) }],
    });
    addedCosts.push(toDashboardCallCostEntry(stage, seat, cfg.order7Model, res));
    const reply = String(res.text || '').trim();
    return {
      accepted: reply.includes(READER_POSTURE_ACCEPT_LINE),
      reply,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    addedCosts.push(toDashboardFailedCallCostEntry(stage, seat, cfg.order7Model, Date.now() - t0, msg));
    return { accepted: false, reply: '' };
  }
}

/** A lost or unaccepted signing is asked once more, when the step still has time for it. */
async function signSingleOrder7Reader(
  params: Parameters<typeof signSingleOrder7ReaderOnce>[0],
): Promise<{ accepted: boolean; reply: string }> {
  const first = await signSingleOrder7ReaderOnce(params);
  if (first.accepted || params.stepDeadlineMs - Date.now() < 30_000) return first;
  const second = await signSingleOrder7ReaderOnce(params);
  return second.accepted || !first.reply ? second : first;
}

export async function ensureOrder7PostureSigned(params: {
  cp: DebateCheckpoint;
  transports: OrchestratorTransports;
  cfg: BadTestimonyDashboardConfig;
  prevDash?: BadTestimonyDashboardState | null;
  addedCosts: CallCostEntry[];
  stepDeadlineMs?: number;
  warnings?: string[];
}): Promise<Order7PostureSignState> {
  const stored = params.prevDash?.order7_posture;
  if (stored?.terra_c_accepted && stored?.terra_d_accepted) {
    return stored;
  }
  const effectiveDeadlineMs = params.stepDeadlineMs ?? Date.now() + PHASE2_STEP_BUDGET_MS;
  const [cSign, dSign] = await Promise.all([
    stored?.terra_c_accepted ? { accepted: true, reply: stored.terra_c_reply } : signSingleOrder7Reader({
      cp: params.cp,
      transports: params.transports,
      cfg: params.cfg,
      seat: 'terra-C',
      addedCosts: params.addedCosts,
      stepDeadlineMs: effectiveDeadlineMs,
      warnings: params.warnings,
    }),
    stored?.terra_d_accepted ? { accepted: true, reply: stored.terra_d_reply } : signSingleOrder7Reader({
      cp: params.cp,
      transports: params.transports,
      cfg: params.cfg,
      seat: 'terra-D',
      addedCosts: params.addedCosts,
      stepDeadlineMs: effectiveDeadlineMs,
      warnings: params.warnings,
    }),
  ]);
  return {
    terra_c_accepted: cSign.accepted,
    terra_c_reply: cSign.reply,
    terra_d_accepted: dSign.accepted,
    terra_d_reply: dSign.reply,
  };
}

/** The verses that each side quoted, whole from the King James text, for the sides whose setting for a fact of two parts is on. */
async function quotedRowsForSort(
  cp: DebateCheckpoint,
  transports: OrchestratorTransports,
  sides: BadTestimonySide[],
  warnings: string[],
  beforeQuotationCheck = false,
): Promise<QuotedRows> {
  const out: QuotedRows = {};
  await Promise.all(
    sides.filter(side => twoPartFactOnFor(side)).map(async side => {
      out[side] = null;
      const checked = extractOrder7KeystoneRefs(refsQuotedBy(cp.grounding_full?.items, side).join('; '));
      const seen = new Set(checked.map(r => r.key));
      const rounds = cp.rounds as unknown as Record<string, string>;
      const marked = extractOrder7KeystoneRefs(refsQuotedInRounds(rounds, side).join('; ')).filter(r => !seen.has(r.key));
      marked.forEach(r => seen.add(r.key));
      const bare = versesWithoutMarks(rounds, side).flatMap(b => extractOrder7KeystoneRefs(b.ref).filter(r => !seen.has(r.key)).map(r => ({ ...r, words: b.words })));
      const refs = [...checked, ...marked, ...bare.filter((r, i) => bare.findIndex(x => x.key === r.key) === i)];
      const fromRoundsAlone = beforeQuotationCheck && round3SortRowsOnFor(side);
      const read = (!cp.grounding_full && !fromRoundsAlone) || !transports.db?.readVersesByRefs
        ? { ok: false as const, error: 'no check of the quotations, or no King James text' }
        : refs.length === 0
          ? { ok: true as const, rows: [] }
          : await readOrder7VersesWithOneRetry(transports.db.readVersesByRefs, refs.map(r => ({ book: r.book, chapter: r.chapter, verse: r.verse })));
      const text = new Map((read.ok ? read.rows : []).map(r => [`${String(r.book).trim()} ${r.chapter}:${r.verse}`.toLowerCase(), String(r.text || '').trim()]));
      const missing = checked.filter(r => !text.get(r.key) && !text.get(r.ref.toLowerCase()));
      if (!read.ok || missing.length > 0) {
        warnings.push(`Order 7 SORT (${side}): the rows that side quoted could not be laid (${read.ok ? `no text for ${missing.map(r => r.ref).join(', ')}` : read.error.slice(0, 200)}). A split fact of that side reads OTHER.`);
        return;
      }
      out[side] = refs
        .map(r => ({ ref: r.ref, key: r.key, text: text.get(r.key) || text.get(r.ref.toLowerCase()) || '' }))
        .filter(r => r.text && (seen.has(r.key) || bare.some(b => b.key === r.key && standsIn(b.words, r.text))))
        .map(({ ref, text: verse }) => ({ ref, text: verse }));
    }),
  );
  return out;
}

export async function runOrder7PostureAndSort(params: {
  cp: DebateCheckpoint;
  transports: OrchestratorTransports;
  cfg: BadTestimonyDashboardConfig;
  prevDash?: BadTestimonyDashboardState | null;
  addedCosts: CallCostEntry[];
  warnings: string[];
  stepDeadlineMs?: number;
  /** The sort after Round 3: the check of the quotations comes later in the debate. */
  beforeQuotationCheck?: boolean;
}): Promise<{ order7Posture: Order7PostureSignState | null; order7Sort: Order7SortState }> {
  const { cp, transports, cfg, prevDash, addedCosts, warnings } = params;
  const effectiveDeadlineMs = params.stepDeadlineMs ?? Date.now() + PHASE2_STEP_BUDGET_MS;
  const topic = String(cp.request?.topic || '').trim();
  // The sort serves the question on the keystone alone: no fact of a side whose keystone is NULL is sorted (Wall 20833 A 2).
  const nullSides = nullKeystones(cp).map(k => k.side);
  const rawFacts: Array<{ side: BadTestimonySide; fact: string; reason?: string | null }> =
    cp.assume_check && !cp.assume_check.skipped
      ? (cp.assume_check.both_not_stated || [])
          .map(x => {
            const rawSide = String((x as { side?: string }).side || '').trim().toUpperCase();
            const side: BadTestimonySide | null =
              rawSide === 'DEFENDER' ? 'DEFENDER' : rawSide === 'CHALLENGER' ? 'CHALLENGER' : null;
            const fact = String((x as { fact?: string }).fact || '').trim();
            const reason = String((x as { reason?: string | null }).reason || '').trim() || null;
            return side && fact && !nullSides.includes(side) ? { side, fact, reason } : null;
          })
          .filter((x): x is { side: BadTestimonySide; fact: string; reason: string | null } => x !== null)
      : [];

  const quoted = await quotedRowsForSort(cp, transports, [...new Set(rawFacts.map(f => f.side))], warnings, params.beforeQuotationCheck);
  const missingQuotedSides = (['DEFENDER', 'CHALLENGER'] as const).filter(s => quoted[s] === null);
  const tagMissingQuoted = (sort: Order7SortState): Order7SortState => {
    if (missingQuotedSides.length > 0) return { ...sort, quoted_rows_missing_sides: missingQuotedSides };
    if (!sort.quoted_rows_missing_sides) return sort;
    const { quoted_rows_missing_sides: _drop, ...rest } = sort;
    return rest;
  };
  const { userPrompt, factsHash, orderedFacts } = buildUserPromptOrder7Sort(topic, rawFacts, quoted);
  if (orderedFacts.length === 0) {
    return {
      order7Posture: prevDash?.order7_posture ?? null,
      order7Sort: evaluateOrder7SortAgreement({
        topic,
        factsHash,
        orderedFacts: [],
        terraCStatus: 'SKIPPED',
        terraDStatus: 'SKIPPED',
        terraCItems: [],
        terraDItems: [],
      }),
    };
  }
  const enforceOrder7Layers = cfg.order7LayersEnforcementEnabled === true;
  if (
    prevDash?.order7_sort &&
    prevDash.order7_sort.facts_hash === factsHash &&
    prevDash.order7_sort.status === 'COMPLETED' &&
    (!enforceOrder7Layers ||
      (prevDash.order7_sort.layers_enforced === true &&
        prevDash.order7_sort.facts.every(f => {
          const allowNoRow = !String(f.rows_laid || '').trim();
          const cOk =
            !f.terra_c ||
            f.terra_c.sort !== 'LINE' ||
            f.terra_c.not_entered_no_layers === true ||
            f.terra_c.no_row_laid === true ||
            hasValidOrder7Layers(f.terra_c.layers, { allowNoRow });
          const dOk =
            !f.terra_d ||
            f.terra_d.sort !== 'LINE' ||
            f.terra_d.not_entered_no_layers === true ||
            f.terra_d.no_row_laid === true ||
            hasValidOrder7Layers(f.terra_d.layers, { allowNoRow });
          return cOk && dOk;
        })))
  ) {
    const prevSort = prevDash.order7_sort;
    const hasRefusedSplitNowReady = prevSort.facts.some(
      f =>
        Array.isArray(quoted[f.side]) &&
        (f.terra_c?.split_refused?.why === QUOTED_ROWS_UNAVAILABLE_WHY ||
          f.terra_d?.split_refused?.why === QUOTED_ROWS_UNAVAILABLE_WHY),
    );
    if (!hasRefusedSplitNowReady) {
      return {
        order7Posture: prevDash.order7_posture ?? null,
        order7Sort: tagMissingQuoted(prevSort),
      };
    }
    // The page held every row already (factsHash unchanged); re-rule stored reader answers in code where layers hold.
    const restoreItems = (key: 'terra_c' | 'terra_d'): Order7SortItem[] =>
      prevSort.facts
        .map(f => {
          const it = f[key];
          if (!it) return null;
          if (Array.isArray(quoted[f.side]) && it.split_refused?.why === QUOTED_ROWS_UNAVAILABLE_WHY) {
            const { split_refused: _drop, ...rest } = it;
            return { ...rest, sort: it.split_refused.sort };
          }
          return it;
        })
        .filter((x): x is Order7SortItem => x !== null);
    const reRuleWarnings: string[] = [];
    const reC = takeSplits(topic, restoreItems('terra_c'), orderedFacts, quoted, 'terra-C', reRuleWarnings);
    const reD = takeSplits(topic, restoreItems('terra_d'), orderedFacts, quoted, 'terra-D', reRuleWarnings);
    const factByNum = new Map(orderedFacts.map(f => [f.num, f]));
    const needsLayerSendBack = (items: Order7SortItem[]): boolean =>
      enforceOrder7Layers &&
      items.some(it => {
        const f = factByNum.get(it.num);
        const hasRowLaid = Boolean(String(f?.rows_laid || '').trim());
        return it.sort === 'LINE' && classifyOrder7SortItemLayers(it, hasRowLaid) === 'NOT_ENTERED_NO_LAYERS';
      });
    if (!needsLayerSendBack(reC) && !needsLayerSendBack(reD)) {
      warnings.push(...reRuleWarnings);
      const reSort = evaluateOrder7SortAgreement({
        topic,
        factsHash,
        orderedFacts,
        terraCStatus: 'OK',
        terraDStatus: 'OK',
        terraCItems: reC,
        terraDItems: reD,
        enforceLayers: enforceOrder7Layers,
        warningsOut: warnings,
      });
      return {
        order7Posture: prevDash.order7_posture ?? null,
        order7Sort: tagMissingQuoted(reSort),
      };
    }
  }

  const order7Posture = await ensureOrder7PostureSigned({
    cp,
    transports,
    cfg,
    prevDash,
    addedCosts,
    stepDeadlineMs: effectiveDeadlineMs,
    warnings,
  });

  const sortSysPrompt = getEffectiveOrder7SortSystemPrompt(enforceOrder7Layers);

  const [cRes, dRes] = await Promise.all([
    callDashboardModelWithRetry(
      cp,
      transports,
      {
        role: 'ORDER7_SORT',
        stage: 'ORDER7_SORT_TERRA_C',
        seat: 'terra-C',
        model: cfg.order7Model,
        fam: cfg.order7Fam,
        maxTokens: cfg.order7MaxCompletionTokens,
        temperature: null,
        timeoutMs: cfg.order7TimeoutMs,
        stream: false,
        systemPrompt: sortSysPrompt,
        userPrompt,
        requiredArrayKey: 'items',
        postureTurns: {
          prompt: getEffectiveReaderPosturePrompt(undefined, warnings),
          reply: order7Posture.terra_c_reply,
          accepted: order7Posture.terra_c_accepted,
        },
      },
      addedCosts,
      effectiveDeadlineMs,
      warnings,
    ),
    callDashboardModelWithRetry(
      cp,
      transports,
      {
        role: 'ORDER7_SORT',
        stage: 'ORDER7_SORT_TERRA_D',
        seat: 'terra-D',
        model: cfg.order7Model,
        fam: cfg.order7Fam,
        maxTokens: cfg.order7MaxCompletionTokens,
        temperature: null,
        timeoutMs: cfg.order7TimeoutMs,
        stream: false,
        systemPrompt: sortSysPrompt,
        userPrompt,
        requiredArrayKey: 'items',
        postureTurns: {
          prompt: getEffectiveReaderPosturePrompt(undefined, warnings),
          reply: order7Posture.terra_d_reply,
          accepted: order7Posture.terra_d_accepted,
        },
      },
      addedCosts,
      effectiveDeadlineMs,
      warnings,
    ),
  ]);

  let terraCItems = cRes.record.attempt_status === 'OK' ? takeSplits(topic, parseOrder7SortReply(cRes.parsedObj), orderedFacts, quoted, 'terra-C', warnings) : [];
  let terraDItems = dRes.record.attempt_status === 'OK' ? takeSplits(topic, parseOrder7SortReply(dRes.parsedObj), orderedFacts, quoted, 'terra-D', warnings) : [];

  // WALL-17686 A.1 / WALL-17701 Item 2: 1-shot send-back on ORDER7_SORT items lacking valid layers;
  // failed send-back call -> HELD (status='INCOMPLETE', held_sendback_error=true, enters nothing).
  if (enforceOrder7Layers && cRes.record.attempt_status === 'OK' && dRes.record.attempt_status === 'OK') {
    const factByNum = new Map(orderedFacts.map(f => [f.num, f]));
    const sendBackSortReader = async (
      seatLabel: 'terra-C' | 'terra-D',
      stageName: string,
      items: ReturnType<typeof parseOrder7SortReply>,
      postureReply: string,
      postureAccepted: boolean,
    ): Promise<{ ok: true; items: ReturnType<typeof parseOrder7SortReply> } | { ok: false; error: string }> => {
      const missingNums = items
        .filter(it => {
          const f = factByNum.get(it.num);
          const hasRowLaid = Boolean(String(f?.rows_laid || '').trim());
          return it.sort === 'LINE' && classifyOrder7SortItemLayers(it, hasRowLaid) === 'NOT_ENTERED_NO_LAYERS';
        })
        .map(it => it.num);
      if (missingNums.length === 0) return { ok: true, items };
      const sbPrompt = [
        decisionStatementsEnabled()
          ? `The following numbered fact(s) are missing required \`layers\`, \`links\`, \`statement\` or \`note\`: ${missingNums.join(', ')}.`
          : `The following numbered fact(s) are missing required \`layers\`, \`links\`, or \`note\`: ${missingNums.join(', ')}.`,
        ORDER7_LINKS_RULE_LINE,
        ...(decisionStatementsEnabled() ? [READER_STATEMENT_RULE] : []),
        'Where no row is laid and fewer than two lower layers are shown, `l4` reads NOT LAID and `note` holds the reason, with no links.',
        `Return complete \`layers\` (\`l1\`, \`l2\`, \`l3\`, \`links\`, \`l4\`)${decisionStatementsEnabled() ? ', `statement`' : ''} and \`note\` for those exact fact number(s) without changing your sort.`,
        '',
        userPrompt,
      ].join('\n');
      const sbRes = await callDashboardModelWithRetry(
        cp,
        transports,
        {
          role: 'ORDER7_SORT',
          stage: stageName,
          seat: seatLabel,
          model: cfg.order7Model,
          fam: cfg.order7Fam,
          maxTokens: cfg.order7MaxCompletionTokens,
          temperature: null,
          timeoutMs: cfg.order7TimeoutMs,
          stream: false,
          systemPrompt: sortSysPrompt,
          userPrompt: sbPrompt,
          requiredArrayKey: 'items',
          postureTurns: {
            prompt: getEffectiveReaderPosturePrompt(undefined, warnings),
            reply: postureReply,
            accepted: postureAccepted,
          },
        },
        addedCosts,
        effectiveDeadlineMs,
        warnings,
      );
      if (sbRes.record.attempt_status !== 'OK') {
        return { ok: false, error: sbRes.record.error || 'send-back failed' };
      }
      const patched = parseOrder7SortReply(sbRes.parsedObj);
      const patchByNum = new Map(patched.map(p => [p.num, p]));
      const missingNumSet = new Set(missingNums);
      const merged = items.map(it => {
        if (!missingNumSet.has(it.num)) return it;
        const p = patchByNum.get(it.num);
        return p
          ? { ...it, layers: order7LayersAfterSendBack(it.layers, p.layers), ...(p.note !== undefined ? { note: p.note } : {}) }
          : it;
      });
      return { ok: true, items: merged };
    };

    const [cSb, dSb] = await Promise.all([
      sendBackSortReader(
        'terra-C',
        'ORDER7_SORT_TERRA_C_LAYERS_SENDBACK',
        terraCItems,
        order7Posture.terra_c_reply,
        order7Posture.terra_c_accepted,
      ),
      sendBackSortReader(
        'terra-D',
        'ORDER7_SORT_TERRA_D_LAYERS_SENDBACK',
        terraDItems,
        order7Posture.terra_d_reply,
        order7Posture.terra_d_accepted,
      ),
    ]);
    if (!cSb.ok || !dSb.ok) {
      warnings.push(
        `HELD: Order 7 SORT layers send-back failed (terra-C=${cSb.ok ? 'ok' : cSb.error}; terra-D=${dSb.ok ? 'ok' : dSb.error}). Nothing entered.`,
      );
      const heldSort: Order7SortState = {
        facts_hash: factsHash,
        topic,
        status: 'INCOMPLETE',
        terra_c_status: cSb.ok ? 'OK' : 'NO_RESULT',
        terra_d_status: dSb.ok ? 'OK' : 'NO_RESULT',
        facts: [],
        agreed_line_facts_by_side: { DEFENDER: [], CHALLENGER: [] },
        held_sendback_error: true,
      };
      return { order7Posture, order7Sort: tagMissingQuoted(heldSort) };
    }
    terraCItems = cSb.items;
    terraDItems = dSb.items;
  }

  const order7Sort = evaluateOrder7SortAgreement({
    topic,
    factsHash,
    orderedFacts,
    terraCStatus: cRes.record.attempt_status,
    terraDStatus: dRes.record.attempt_status,
    terraCItems,
    terraDItems,
    enforceLayers: enforceOrder7Layers,
    warningsOut: warnings,
  });
  if (order7Sort.status === 'INCOMPLETE') {
    warnings.push(
      `Order 7 dual SORT incomplete (terra-C=${cRes.record.attempt_status}: ${cRes.record.error || 'ok'}; terra-D=${dRes.record.attempt_status}: ${dRes.record.error || 'ok'}).`,
    );
  }
  return { order7Posture, order7Sort: tagMissingQuoted(order7Sort) };
}

/** The layers of a send-back reply; one that gives only the statement leaves the layers given before as they are. */
function order7LayersAfterSendBack(before: Order7FourLayers, given: Order7FourLayers): Order7FourLayers {
  if (!decisionStatementsEnabled() || hasValidOrder7Layers(given, { allowNoRow: false }) || !hasValidOrder7Layers(before, { allowNoRow: false })) {
    return given;
  }
  return given.statement ? { ...before, statement: given.statement } : before;
}

/** WALL-17348 F5: query kjv_verses with 1 retry on failure so a transient DB error never prints NOT FOUND. */
async function readOrder7VersesWithOneRetry(
  readVersesByRefs: NonNullable<OrchestratorTransports['db']['readVersesByRefs']>,
  refs: Array<{ book: string; chapter: number; verse: number }>,
): Promise<
  | { ok: true; rows: Array<{ book: string; chapter: number; verse: number; text: string }> }
  | { ok: false; error: string }
> {
  let lastErr = 'unknown error';
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const rows = (await readVersesByRefs(refs)) || [];
      return { ok: true, rows };
    } catch (err) {
      lastErr = err instanceof Error ? err.message : String(err);
    }
  }
  return { ok: false, error: lastErr };
}

const ENTRIES_WERE_ENTERED = ' The entries of that reading were entered, and their headings and counts include them.';
const entriesOfRound4Entered = (notes: string[]): boolean => !notes.some(n => n.startsWith('READING AFTER ROUND 4: NOT COMPLETE.'));

// WALL-17334 #2 / WALL-17337 #5 / WALL-17338 #3 + WALL-17348 F5: resolve whole KJV [L1] verse(s)
// cited by either reader on every joined line with 1 retry; if lookup fails again, omit the added
// [L1] line rather than printing a false "NOT FOUND IN THE KING JAMES TEXT".
async function setVersesOfEnteredLines(
  enteredLines: NonNullable<Order7KeystoneSideState['joined_lines' | 'own_words_lines']>[number][],
  kjvMap: Map<string, string>,
  side: BadTestimonySide,
  transports: OrchestratorTransports,
  warnings: string[],
): Promise<void> {
  if (enteredLines.length === 0) return;
  const missingL1Refs: Array<{ book: string; chapter: number; verse: number; key: string }> = [];
  const seenMissing = new Set<string>();
  for (const jl of enteredLines) {
    for (const src of versesOfOrder7Entry(jl)) {
      for (const r of extractOrder7KeystoneRefs(src)) {
        if (!kjvMap.has(r.key) && !seenMissing.has(r.key)) {
          seenMissing.add(r.key);
          missingL1Refs.push({ book: r.book, chapter: r.chapter, verse: r.verse, key: r.key });
        }
      }
    }
  }
  const failedL1Keys = new Set<string>();
  if (missingL1Refs.length > 0 && transports.db?.readVersesByRefs) {
    const lookupRes = await readOrder7VersesWithOneRetry(
      transports.db.readVersesByRefs,
      missingL1Refs.map(r => ({ book: r.book, chapter: r.chapter, verse: r.verse })),
    );
    if (lookupRes.ok) {
      for (const row of lookupRes.rows) {
        if (row && row.book && row.chapter != null && row.verse != null && row.text) {
          const key = `${String(row.book).trim()} ${row.chapter}:${row.verse}`.toLowerCase();
          kjvMap.set(key, String(row.text).trim());
        }
      }
    } else {
      warnings.push(
        `Order 7 kjv_verses [L1] lookup failed after retry for ${side}: ${lookupRes.error.slice(0, 200)}`,
      );
      for (const r of missingL1Refs) failedL1Keys.add(r.key);
    }
  }
  for (const jl of enteredLines) {
    const seenL1 = new Set<string>();
    const l1Entries: Array<{ ref: string; text: string }> = [];
    const l1FailedKeys: string[] = [];
    for (const src of versesOfOrder7Entry(jl)) {
      for (const r of extractOrder7KeystoneRefs(src)) {
        if (seenL1.has(r.key)) continue;
        seenL1.add(r.key);
        const found = kjvMap.get(r.key) || kjvMap.get(r.ref.toLowerCase());
        if (found) {
          l1Entries.push({ ref: r.ref, text: found });
        } else if (failedL1Keys.has(r.key)) {
          l1FailedKeys.push(r.key);
        } else {
          l1Entries.push({ ref: r.ref, text: ORDER7_KEYSTONE_ROW_NOT_FOUND });
        }
      }
    }
    if (l1Entries.length > 0) {
      jl.l1_kjv_verses = l1Entries;
    }
    if (l1FailedKeys.length > 0) {
      jl.l1_kjv_lookup_failed_keys = l1FailedKeys;
    }
  }
}

interface Order7AfterRound4Params {
  cp: DebateCheckpoint;
  transports: OrchestratorTransports;
  cfg: BadTestimonyDashboardConfig;
  prevDash?: BadTestimonyDashboardState | null;
  keystoneGrantsEntries: BadTestimonyKeystoneGrantsEntry[];
  rounds: Record<string, string | undefined>;
  addedCosts: CallCostEntry[];
  warnings: string[];
  readingNotes: string[];
  entryReadingRun: boolean;
  stepDeadlineMs?: number;
  onlySides?: ReadonlySet<BadTestimonySide>;
  precomputedSort?: { order7Posture: Order7PostureSignState | null; order7Sort: Order7SortState };
}
interface Order7AfterRound4 {
  order7Posture: Order7PostureSignState | null;
  order7Sort: Order7SortState;
  order7Keystone: Partial<Record<BadTestimonySide, Order7KeystoneSideState>>;
  keystoneDecisions: Phase2KeystoneConcedeDecision[];
  wholeRounds?: Partial<Record<BadTestimonySide, WholeRoundsJoin>>;
}

/** One side's later rounds, whole, to the two keystone readers (core/keystone_rounds_whole.ts). Null: not complete. */
async function readLaterRoundsWhole(
  p: Order7AfterRound4Params,
  ke: BadTestimonyKeystoneGrantsEntry,
  page: string,
  posture: Order7PostureSignState,
  stepDeadlineMs: number,
): Promise<WholeRoundsJoin | null> {
  const { cfg, warnings } = p;
  const ask = async (seat: 'terra-C' | 'terra-D'): Promise<KeystoneChange[] | null> => {
    const mine = seat === 'terra-C' ? 'terra_c' : 'terra_d';
    const call = (userPrompt: string, suffix = '') =>
      callDashboardModelWithRetry(
        p.cp,
        p.transports,
        {
          role: 'ORDER7_KEYSTONE',
          stage: `KEYSTONE_ROUNDS_WHOLE_${ke.side}_${mine.toUpperCase()}${suffix}`,
          seat,
          model: cfg.order7Model,
          fam: cfg.order7Fam,
          maxTokens: cfg.order7MaxCompletionTokens,
          temperature: null,
          timeoutMs: cfg.order7TimeoutMs,
          stream: false,
          systemPrompt: WHOLE_ROUNDS_SYSTEM,
          userPrompt,
          requiredArrayKey: 'changes',
          postureTurns: {
            prompt: getEffectiveReaderPosturePrompt(undefined, warnings),
            reply: posture[`${mine}_reply`],
            accepted: posture[`${mine}_accepted`],
          },
        },
        p.addedCosts,
        stepDeadlineMs,
        warnings,
      );
    const first = await call(page);
    if (first.record.attempt_status !== 'OK') return null;
    const list = parseKeystoneChanges(first.parsedObj);
    const bad = changesToSendBack(list, ke.side, p.rounds);
    if (bad.length === 0) return list;
    const again = await call(sendBackPage(bad, page), '_LAYERS_SENDBACK');
    return again.record.attempt_status === 'OK' ? withMendedChanges(list, bad, again.parsedObj) : null;
  };
  const [c, d] = await Promise.all([ask('terra-C'), ask('terra-D')]);
  return c && d ? joinKeystoneChanges(ke.side, ke.keystone_id, p.rounds, c, d) : null;
}

/**
 * The keystone readers after Round 4. With the frozen keystone the two readers get, beside the numbered lines, the
 * later rounds of each side whole; what both name there enters with the lines, whatever became of the other reading.
 */
export async function runOrder7AfterRound4(all: Order7AfterRound4Params): Promise<Order7AfterRound4> {
  const params = { ...all, keystoneGrantsEntries: keystonesToRead(all.keystoneGrantsEntries) };
  const { cp, cfg, rounds, warnings, readingNotes } = params;
  const pages = frozenKeystoneEnabled() && cfg.order7KeystoneConcedeEnabled
    ? params.keystoneGrantsEntries
        // A debate begun before the setting was never told of the rule.
        .filter(ke => cp.keystone_lines?.some(r => r.round_key === (ke.side === 'DEFENDER' ? 'D1' : 'C1')))
        .map(ke => ({ ke, page: wholeRoundsPage(ke.side, rounds) }))
        .filter(x => x.page)
    : [];
  if (pages.length === 0) return await readOrder7LinesAfterRound4(params);

  const stepDeadlineMs = params.stepDeadlineMs ?? Date.now() + PHASE2_STEP_BUDGET_MS;
  const order7Posture = await ensureOrder7PostureSigned({ ...params, stepDeadlineMs });
  const prevDash = { ...(params.prevDash || {}), order7_posture: order7Posture } as BadTestimonyDashboardState;
  const [out, joins] = await Promise.all([
    readOrder7LinesAfterRound4({ ...params, prevDash, stepDeadlineMs }),
    Promise.all(pages.map(({ ke, page }) => readLaterRoundsWhole(params, ke, page, order7Posture, stepDeadlineMs))),
  ]);
  let last = lastPartANumber(all.keystoneGrantsEntries);
  const wholeRounds: Partial<Record<BadTestimonySide, WholeRoundsJoin>> = {};
  for (const [i, { ke }] of pages.entries()) {
    const join = joins[i];
    if (!join) {
      readingNotes.push(`KEYSTONE CHECK OF THE ROUNDS WHOLE (${ke.side}): NOT COMPLETE. Nothing is conceded from it.`);
      continue;
    }
    warnings.push(...join.warnings);
    const all = withLinesAskedOffPage(ke);
    last = numberWholeRoundLines(
      join,
      [...all.grants, ...all.other_side_called_grants, ...all.later_restated_keystone_lines.map(r => ({ num: r.num, round: r.round, quote: r.line }))],
      last,
    );
    if (join.entered.length > 0) {
      await setVersesOfEnteredLines(
        join.entered,
        new Map([...buildCheckpointKjvAndLexiconMaps(cp).kjvMap].map(([k, v]) => [k.toLowerCase(), v])),
        ke.side,
        params.transports,
        warnings,
      );
    }
    wholeRounds[ke.side] = join;
    withWholeRounds(out, ke, join);
  }
  if (Object.keys(wholeRounds).length > 0) out.wholeRounds = wholeRounds;
  return out;
}

/**
 * Re-rules a held Order 7 reading at STEP2 when it was made before the check of the quotations (`cp.grounding_full`)
 * and that check is present now (Mend G, Wall 21936 C). Re-asks the sort readers once if laying quoted rows changes
 * their page, or re-rules refused splits in code if the page is unchanged; re-runs KEYSTONE only for sides whose
 * agreed LINE facts changed (or where the held sort was incomplete), keeping unchanged sides and whole-rounds joins.
 */
async function recheckHeldOrder7WithGrounding(
  held: Order7ReadBeside,
  params: Order7AfterRound4Params,
): Promise<Order7AfterRound4> {
  const recheckWarnings: string[] = [];
  const { order7Posture, order7Sort } = await runOrder7PostureAndSort({
    cp: params.cp,
    transports: params.transports,
    cfg: params.cfg,
    prevDash: {
      ...(params.prevDash || {}),
      order7_posture: held.order7Posture,
      order7_sort: held.order7Sort,
    } as BadTestimonyDashboardState,
    addedCosts: params.addedCosts,
    warnings: recheckWarnings,
    stepDeadlineMs: params.stepDeadlineMs,
  });

  const activeEntries = keystonesToRead(params.keystoneGrantsEntries);
  const entered = params.entryReadingRun && entriesOfRound4Entered(params.readingNotes);
  const addNote = (n: string): void => {
    if (!params.readingNotes.includes(n)) params.readingNotes.push(n);
  };

  if (order7Sort.status === 'INCOMPLETE' && held.order7Sort.status === 'COMPLETED') {
    for (const w of [
      ...held.warnings,
      'Order 7 SORT: second reading with the rows quoted was not complete; the held reading stands without weighing the rows quoted.',
    ]) {
      if (!params.warnings.includes(w)) params.warnings.push(w);
    }
    for (const n of held.notes.map(n => (entered ? n + ENTRIES_WERE_ENTERED : n))) addNote(n);
    return {
      order7Posture: held.order7Posture,
      order7Sort: held.order7Sort,
      order7Keystone: held.order7Keystone,
      keystoneDecisions: held.keystoneDecisions,
    };
  }

  const heldDirectLineByKey = new Map<string, Order7FactSortRecord>();
  if (held.order7Sort.status === 'COMPLETED') {
    for (const hf of held.order7Sort.facts) {
      // A split taken on the verses of the rounds alone follows the second look; any other LINE stays.
      if (hf.agreed_line && !hf.terra_c?.split_refused && !hf.terra_d?.split_refused && !hf.terra_c?.split && !hf.terra_d?.split) {
        heldDirectLineByKey.set(`${hf.side}\0${hf.fact}`, hf);
      }
    }
  }
  const restoredFactNums = new Set<string>();
  const mergedSort: Order7SortState =
    order7Sort.status === 'COMPLETED' && heldDirectLineByKey.size > 0
      ? (() => {
          const facts = order7Sort.facts.map(f => {
            const hf = heldDirectLineByKey.get(`${f.side}\0${f.fact}`);
            if (!hf) return f;
            restoredFactNums.add(`${f.side}\0${f.num}`);
            return { ...f, terra_c: hf.terra_c, terra_d: hf.terra_d, agreed_line: true };
          });
          const agreed_line_facts_by_side: Record<BadTestimonySide, string[]> = { DEFENDER: [], CHALLENGER: [] };
          for (const f of facts) {
            if (f.agreed_line) agreed_line_facts_by_side[f.side].push(f.fact);
          }
          return { ...order7Sort, facts, agreed_line_facts_by_side };
        })()
      : order7Sort;
  const sidesWithHeldDirectLine = new Set([...heldDirectLineByKey.values()].map(hf => hf.side));

  const sameFacts = (a: string[] = [], b: string[] = []): boolean =>
    a.length === b.length && a.every((x, i) => x === b[i]);
  const changedSides =
    mergedSort.status === 'INCOMPLETE'
      ? new Set(activeEntries.map(ke => ke.side))
      : new Set(
          activeEntries
            .filter(
              ke =>
                held.order7Sort.status !== 'COMPLETED' ||
                !sameFacts(held.order7Sort.agreed_line_facts_by_side[ke.side], mergedSort.agreed_line_facts_by_side[ke.side]),
            )
            .map(ke => ke.side),
        );

  const stillMissing = new Set(mergedSort.quoted_rows_missing_sides || []);
  const keptHeldWarnings = held.warnings.filter(w => {
    const sortMatch = /^Order 7 SORT \((DEFENDER|CHALLENGER)[,)]/.exec(w);
    if (sortMatch) {
      const side = sortMatch[1] as BadTestimonySide;
      if (!stillMissing.has(side) && w.includes(QUOTED_ROWS_UNAVAILABLE_WHY)) return false;
      return true;
    }
    const ksMatch = /^(?:HELD:\s*)?Order 7 KEYSTONE \((DEFENDER|CHALLENGER)\)/.exec(w);
    if (ksMatch && changedSides.has(ksMatch[1] as BadTestimonySide)) return false;
    return true;
  });
  const keptRecheckWarnings = recheckWarnings.filter(w => {
    const factMatch = /^Order 7 SORT \((DEFENDER|CHALLENGER), fact (\d+),/.exec(w);
    return !factMatch || !restoredFactNums.has(`${factMatch[1]}\0${factMatch[2]}`);
  });
  for (const w of [...keptHeldWarnings, ...keptRecheckWarnings]) {
    if (!params.warnings.includes(w)) params.warnings.push(w);
  }

  if (mergedSort.status === 'INCOMPLETE') {
    for (const n of held.notes) {
      if (n.startsWith('KEYSTONE CHECK OF THE ROUNDS WHOLE')) addNote(n);
    }
    const out: Order7AfterRound4 = { order7Posture, order7Sort: mergedSort, order7Keystone: {}, keystoneDecisions: [] };
    for (const ke of activeEntries) {
      addNote(`KEYSTONE CHECK AFTER ROUND 4 (${ke.side}): NOT COMPLETE. Nothing is conceded from it.${entered ? ENTRIES_WERE_ENTERED : ''}`);
      if (held.wholeRounds?.[ke.side]) withWholeRounds(out, ke, held.wholeRounds[ke.side]!);
    }
    return out;
  }

  if (changedSides.size === 0) {
    for (const n of held.notes.map(n => (entered ? n + ENTRIES_WERE_ENTERED : n))) addNote(n);
    return {
      order7Posture,
      order7Sort: mergedSort,
      order7Keystone: held.order7Keystone,
      keystoneDecisions: held.keystoneDecisions,
    };
  }

  for (const n of held.notes) {
    const m = /^KEYSTONE CHECK AFTER ROUND 4 \((DEFENDER|CHALLENGER)\):/.exec(n);
    if (m && changedSides.has(m[1] as BadTestimonySide)) continue;
    addNote(m && entered ? n + ENTRIES_WERE_ENTERED : n);
  }

  const fresh = await readOrder7LinesAfterRound4({
    ...params,
    keystoneGrantsEntries: activeEntries,
    onlySides: changedSides,
    precomputedSort: { order7Posture, order7Sort: mergedSort },
  });

  const out: Order7AfterRound4 = {
    order7Posture: fresh.order7Posture,
    order7Sort: mergedSort,
    order7Keystone: { ...held.order7Keystone },
    keystoneDecisions: held.keystoneDecisions.filter(d => !changedSides.has(d.side)),
  };
  for (const ke of activeEntries) {
    if (!changedSides.has(ke.side)) continue;
    const heldKs = held.order7Keystone[ke.side];
    const freshKs = fresh.order7Keystone[ke.side];
    const heldSideDecisions = held.keystoneDecisions.filter(d => d.side === ke.side);
    const freshSideDecisions = fresh.keystoneDecisions.filter(d => d.side === ke.side);
    if (sidesWithHeldDirectLine.has(ke.side) && heldKs?.status === 'COMPLETED' && freshKs?.status !== 'COMPLETED') {
      out.order7Keystone[ke.side] = heldKs;
      out.keystoneDecisions.push(...heldSideDecisions);
      const notCompletePrefix = `KEYSTONE CHECK AFTER ROUND 4 (${ke.side}): NOT COMPLETE.`;
      for (let i = params.readingNotes.length - 1; i >= 0; i--) {
        if (params.readingNotes[i].startsWith(notCompletePrefix)) params.readingNotes.splice(i, 1);
      }
      for (const n of held.notes) {
        if (n.startsWith(`KEYSTONE CHECK AFTER ROUND 4 (${ke.side}):`)) addNote(entered ? n + ENTRIES_WERE_ENTERED : n);
      }
      continue;
    }
    if (freshKs) {
      if (sidesWithHeldDirectLine.has(ke.side) && heldKs?.status === 'COMPLETED') {
        const freshNums = new Set(freshKs.joined_lines.map(l => l.line_num));
        const keptHeldJoined = heldKs.joined_lines.filter(l => !freshNums.has(l.line_num));
        out.order7Keystone[ke.side] =
          keptHeldJoined.length > 0
            ? { ...freshKs, joined_lines: [...freshKs.joined_lines, ...keptHeldJoined].sort((a, b) => a.line_num - b.line_num) }
            : freshKs;
      } else {
        out.order7Keystone[ke.side] = freshKs;
      }
    } else {
      delete out.order7Keystone[ke.side];
    }
    if (sidesWithHeldDirectLine.has(ke.side) && heldSideDecisions.length > 0) {
      const mergedSideDecisions = freshSideDecisions.map(d => ({ ...d, line_nums: [...d.line_nums] }));
      for (const hd of heldSideDecisions) {
        const hit = mergedSideDecisions.find(d => d.keystone_id === hd.keystone_id);
        if (hit) hit.line_nums = [...new Set([...hit.line_nums, ...hd.line_nums])].sort((a, b) => a - b);
        else mergedSideDecisions.push({ ...hd, line_nums: [...hd.line_nums] });
      }
      out.keystoneDecisions.push(...mergedSideDecisions);
    } else {
      out.keystoneDecisions.push(...freshSideDecisions);
    }
    if (held.wholeRounds?.[ke.side]) withWholeRounds(out, ke, held.wholeRounds[ke.side]!);
  }
  return out;
}

/** What the reading of the whole rounds found, beside the numbered lines of that side. A line stands once. */
function withWholeRounds(out: Order7AfterRound4, ke: BadTestimonyKeystoneGrantsEntry, join: WholeRoundsJoin): void {
  const was = out.order7Keystone[ke.side];
  const enteredBefore = new Set([...(was?.joined_lines || []), ...(was?.own_words_lines || [])].map(l => l.line_num));
  const entered = join.entered.filter(l => !enteredBefore.has(l.line_num));
  const now = new Set([...enteredBefore, ...entered.map(l => l.line_num)]);
  const open = <T extends { line_num: number }>(before: T[] | undefined, more: T[]): T[] =>
    [...(before || []), ...more.filter(m => !(before || []).some(b => b.line_num === m.line_num))].filter(l => !now.has(l.line_num));
  const disputed = open(was?.disputed_lines, join.disputed);
  const notEntered = open(was?.not_entered_no_layers_lines, join.notEntered);
  if (entered.length + join.disputed.length + join.notEntered.length === 0) return;
  out.order7Keystone[ke.side] = {
    ...(was || { side: ke.side, keystone_id: ke.keystone_id, line_facts: [], terra_c_status: 'SKIPPED', terra_d_status: 'SKIPPED', joined_lines: [] }),
    status: 'COMPLETED',
    // The declared line is read from Round 1 of that side itself.
    keystone_verified: true,
    disputed_lines: disputed,
    ...(notEntered.length > 0 ? { not_entered_no_layers_lines: notEntered } : { not_entered_no_layers_lines: undefined }),
    own_words_lines: [...(was?.own_words_lines || []), ...entered],
  };
  if (entered.length === 0) return;
  const decision = out.keystoneDecisions.find(d => d.side === ke.side && d.keystone_id === ke.keystone_id);
  if (decision) decision.line_nums = [...new Set([...decision.line_nums, ...entered.map(l => l.line_num)])].sort((a, b) => a - b);
  else
    out.keystoneDecisions.push({
      side: ke.side,
      keystone_id: ke.keystone_id,
      line_nums: entered.map(l => l.line_num),
      glm_yes: true,
      luna_yes: true,
      line_verified_in_rounds: true,
      keystone_verified_in_rounds: true,
    });
}

async function readOrder7LinesAfterRound4(params: Order7AfterRound4Params): Promise<Order7AfterRound4> {
  const {
    cp,
    transports,
    cfg,
    prevDash,
    keystoneGrantsEntries,
    rounds,
    addedCosts,
    warnings,
    readingNotes,
  } = params;
  const effectiveDeadlineMs = params.stepDeadlineMs ?? Date.now() + PHASE2_STEP_BUDGET_MS;
  const entriesEntered =
    params.entryReadingRun && entriesOfRound4Entered(readingNotes);
  const pushKeystoneNotComplete = (side: BadTestimonySide): void => {
    const note = `KEYSTONE CHECK AFTER ROUND 4 (${side}): NOT COMPLETE. Nothing is conceded from it.${entriesEntered ? ENTRIES_WERE_ENTERED : ''}`;
    if (!readingNotes.includes(note)) readingNotes.push(note);
  };

  const { order7Posture: initialPosture, order7Sort } =
    params.precomputedSort ??
    (await runOrder7PostureAndSort({
      cp,
      transports,
      cfg,
      prevDash,
      addedCosts,
      warnings,
      stepDeadlineMs: effectiveDeadlineMs,
      // Only the reading beside the closing check; one that stands at its own place waits for that check, as before.
      beforeQuotationCheck: !params.entryReadingRun && !cp.grounding_full,
    }));

  const order7Keystone: Partial<Record<BadTestimonySide, Order7KeystoneSideState>> = {};
  const keystoneDecisions: Phase2KeystoneConcedeDecision[] = [];

  const targetEntries = params.onlySides
    ? keystoneGrantsEntries.filter(ke => params.onlySides!.has(ke.side))
    : keystoneGrantsEntries;

  if (order7Sort.status === 'INCOMPLETE') {
    // WALL-17299 #2(b) + WALL-17354 F7: Lost reading on SORT enters nothing and prints live M1 keystone-not-complete notice per side.
    for (const ke of targetEntries) pushKeystoneNotComplete(ke.side);
    return { order7Posture: initialPosture, order7Sort, order7Keystone, keystoneDecisions };
  }

  let order7Posture = initialPosture;
  // Every side is asked whether its own words speak against its keystone, also where no unstated fact was found.
  const askOwnWords =
    cfg.order7KeystoneConcedeEnabled &&
    cfg.order7LayersEnforcementEnabled === true &&
    keystoneOwnWordsConcedeEnabled();
  const sidesToAsk = targetEntries.filter(
    ke => askOwnWords || (order7Sort.agreed_line_facts_by_side[ke.side] || []).length > 0,
  );
  if (sidesToAsk.length > 0 && !(order7Posture?.terra_c_accepted && order7Posture?.terra_d_accepted)) {
    order7Posture = await ensureOrder7PostureSigned({
      cp,
      transports,
      cfg,
      prevDash: order7Posture
        ? ({ ...(prevDash || {}), order7_posture: order7Posture } as BadTestimonyDashboardState)
        : prevDash,
      addedCosts,
      stepDeadlineMs: effectiveDeadlineMs,
      warnings,
    });
  }

  await Promise.all(
    targetEntries.map(withLinesAskedOffPage).map(async ke => {
      const sideLineFacts = order7Sort.agreed_line_facts_by_side[ke.side] || [];
      if (sideLineFacts.length === 0 && !askOwnWords) {
        // WALL-17293 4(d): side with 0 dual-agreed LINE facts is NEVER asked KEYSTONE (Oracle guard).
        order7Keystone[ke.side] = {
          side: ke.side,
          keystone_id: ke.keystone_id,
          line_facts: [],
          status: 'SKIPPED_NO_LINE_FACTS',
          terra_c_status: 'SKIPPED',
          terra_d_status: 'SKIPPED',
          joined_lines: [],
          disputed_lines: [],
        };
        return;
      }
      const candidateLines = [
        ...ke.grants,
        ...ke.other_side_called_grants,
        ...ke.later_restated_keystone_lines.map(r => ({ num: r.num, round: r.round, quote: r.line })),
      ].sort((a, b) => a.num - b.num);
      if (candidateLines.length === 0) {
        order7Keystone[ke.side] = {
          side: ke.side,
          keystone_id: ke.keystone_id,
          line_facts: [...sideLineFacts],
          status: 'SKIPPED_NO_LINES',
          terra_c_status: 'SKIPPED',
          terra_d_status: 'SKIPPED',
          joined_lines: [],
          disputed_lines: [],
        };
        return;
      }

      const otherKe = keystoneGrantsEntries.find(o => o.side !== ke.side) || null;
      const otherRefs =
        otherKe && otherKe.keystone_line !== PART_A_KEYSTONE_NOT_FOUND_LABEL
          ? extractOrder7KeystoneRefs(otherKe.keystone_line)
          : [];
      const otherKjvMap = new Map<string, string>();
      const cpKjv = buildCheckpointKjvAndLexiconMaps(cp).kjvMap;
      for (const [k, v] of cpKjv.entries()) {
        otherKjvMap.set(k.toLowerCase(), v);
      }
      if (otherRefs.length > 0 && transports.db?.readVersesByRefs) {
        const lookupRes = await readOrder7VersesWithOneRetry(
          transports.db.readVersesByRefs,
          otherRefs.map(r => ({ book: r.book, chapter: r.chapter, verse: r.verse })),
        );
        if (lookupRes.ok) {
          for (const row of lookupRes.rows) {
            if (row && row.book && row.chapter != null && row.verse != null && row.text) {
              const key = `${String(row.book).trim()} ${row.chapter}:${row.verse}`.toLowerCase();
              otherKjvMap.set(key, String(row.text).trim());
            }
          }
        } else {
          warnings.push(
            `Order 7 kjv_verses lookup failed after retry for ${ke.side} other-keystone rows: ${lookupRes.error.slice(0, 200)}`,
          );
          const hasMissingOtherRef = otherRefs.some(
            r => !otherKjvMap.has(r.key) && !otherKjvMap.has(r.ref.toLowerCase()),
          );
          if (hasMissingOtherRef) {
            order7Keystone[ke.side] = {
              side: ke.side,
              keystone_id: ke.keystone_id,
              line_facts: [...sideLineFacts],
              status: 'INCOMPLETE',
              terra_c_status: 'SKIPPED',
              terra_d_status: 'SKIPPED',
              joined_lines: [],
              disputed_lines: [],
            };
            pushKeystoneNotComplete(ke.side);
            return;
          }
        }
      }
      const userPrompt = buildUserPromptOrder7Keystone(
        ke.side,
        ke,
        rounds,
        otherKe,
        sideLineFacts,
        otherKjvMap,
      );
      const posture = order7Posture!;
      const enforceOrder7Layers = cfg.order7LayersEnforcementEnabled === true;
      const ksSysPrompt = getEffectiveOrder7KeystoneSystemPrompt(enforceOrder7Layers, askOwnWords);

      const [cRes, dRes] = await Promise.all([
        callDashboardModelWithRetry(
          cp,
          transports,
          {
            role: 'ORDER7_KEYSTONE',
            stage: `ORDER7_KEYSTONE_${ke.side}_TERRA_C`,
            seat: 'terra-C',
            model: cfg.order7Model,
            fam: cfg.order7Fam,
            maxTokens: cfg.order7MaxCompletionTokens,
            temperature: null,
            timeoutMs: cfg.order7TimeoutMs,
            stream: false,
            systemPrompt: ksSysPrompt,
            userPrompt,
            requiredArrayKey: 'items',
            postureTurns: {
              prompt: getEffectiveReaderPosturePrompt(undefined, warnings),
              reply: posture.terra_c_reply,
              accepted: posture.terra_c_accepted,
            },
          },
          addedCosts,
          effectiveDeadlineMs,
          warnings,
        ),
        callDashboardModelWithRetry(
          cp,
          transports,
          {
            role: 'ORDER7_KEYSTONE',
            stage: `ORDER7_KEYSTONE_${ke.side}_TERRA_D`,
            seat: 'terra-D',
            model: cfg.order7Model,
            fam: cfg.order7Fam,
            maxTokens: cfg.order7MaxCompletionTokens,
            temperature: null,
            timeoutMs: cfg.order7TimeoutMs,
            stream: false,
            systemPrompt: ksSysPrompt,
            userPrompt,
            requiredArrayKey: 'items',
            postureTurns: {
              prompt: getEffectiveReaderPosturePrompt(undefined, warnings),
              reply: posture.terra_d_reply,
              accepted: posture.terra_d_accepted,
            },
          },
          addedCosts,
          effectiveDeadlineMs,
          warnings,
        ),
      ]);

      let terraCItems =
        cRes.record.attempt_status === 'OK' ? parseOrder7KeystoneReply(cRes.parsedObj) : [];
      let terraDItems =
        dRes.record.attempt_status === 'OK' ? parseOrder7KeystoneReply(dRes.parsedObj) : [];

      // WALL-17348 F3: retry missing numbered lines once via completeNumberedReaderReply before judging completeness.
      if (cRes.record.attempt_status === 'OK' && dRes.record.attempt_status === 'OK') {
        const expectedOrder7Nums = [...new Set(candidateLines.map(c => c.num))].sort((a, b) => a - b);
        const buildMissingOrder7Prompt = (missingNums: number[]): string => {
          const missingSet = new Set(missingNums);
          const filteredKe = {
            ...ke,
            grants: ke.grants.filter(g => missingSet.has(g.num)),
            other_side_called_grants: ke.other_side_called_grants.filter(g => missingSet.has(g.num)),
            later_restated_keystone_lines: ke.later_restated_keystone_lines.filter(r =>
              missingSet.has(r.num),
            ),
          };
          return buildUserPromptOrder7Keystone(
            ke.side,
            filteredKe,
            rounds,
            otherKe,
            sideLineFacts,
            otherKjvMap,
          );
        };
        const [cCompleted, dCompleted] = await Promise.all([
          completeNumberedReaderReply({
            cp,
            transports,
            expectedNums: expectedOrder7Nums,
            initialParsedObj: cRes.parsedObj,
            parseReply: parseOrder7KeystoneReply,
            buildMissingUserPrompt: buildMissingOrder7Prompt,
            retrySpec: {
              role: 'ORDER7_KEYSTONE',
              stage: `ORDER7_KEYSTONE_${ke.side}_TERRA_C_MISSING`,
              seat: 'terra-C',
              model: cfg.order7Model,
              fam: cfg.order7Fam,
              maxTokens: cfg.order7MaxCompletionTokens,
              temperature: null,
              timeoutMs: cfg.order7TimeoutMs,
              stream: false,
              systemPrompt: ksSysPrompt,
              requiredArrayKey: 'items',
              postureTurns: {
                prompt: getEffectiveReaderPosturePrompt(undefined, warnings),
                reply: posture.terra_c_reply,
                accepted: posture.terra_c_accepted,
              },
            },
            addedCosts,
            stepDeadlineMs: effectiveDeadlineMs,
            warningsOut: warnings,
          }),
          completeNumberedReaderReply({
            cp,
            transports,
            expectedNums: expectedOrder7Nums,
            initialParsedObj: dRes.parsedObj,
            parseReply: parseOrder7KeystoneReply,
            buildMissingUserPrompt: buildMissingOrder7Prompt,
            retrySpec: {
              role: 'ORDER7_KEYSTONE',
              stage: `ORDER7_KEYSTONE_${ke.side}_TERRA_D_MISSING`,
              seat: 'terra-D',
              model: cfg.order7Model,
              fam: cfg.order7Fam,
              maxTokens: cfg.order7MaxCompletionTokens,
              temperature: null,
              timeoutMs: cfg.order7TimeoutMs,
              stream: false,
              systemPrompt: ksSysPrompt,
              requiredArrayKey: 'items',
              postureTurns: {
                prompt: getEffectiveReaderPosturePrompt(undefined, warnings),
                reply: posture.terra_d_reply,
                accepted: posture.terra_d_accepted,
              },
            },
            addedCosts,
            stepDeadlineMs: effectiveDeadlineMs,
            warningsOut: warnings,
          }),
        ]);
        terraCItems = [...cCompleted.byNum.values()];
        terraDItems = [...dCompleted.byNum.values()];
      }

      // WALL-17686 A.1 / WALL-17701 Item 2: 1-shot send-back on ORDER7_KEYSTONE join items missing valid
      // 4-layers/`links` or empty `line`; failed send-back -> HELD (INCOMPLETE, enters nothing).
      if (enforceOrder7Layers && cRes.record.attempt_status === 'OK' && dRes.record.attempt_status === 'OK') {
        const sendBackKsReader = async (
          seatLabel: 'terra-C' | 'terra-D',
          stageName: string,
          items: ReturnType<typeof parseOrder7KeystoneReply>,
          postureReply: string,
          postureAccepted: boolean,
        ): Promise<{ ok: true; items: ReturnType<typeof parseOrder7KeystoneReply> } | { ok: false; error: string }> => {
          const badNums = items
            .filter(
              it =>
                ((it.grants === 'YES' && it.fact !== null) || (askOwnWords && it.answer === 'YES')) &&
                (!String(it.line || '').trim() || !hasValidOrder7Layers(it.layers, { allowNoRow: false })),
            )
            .map(it => it.num);
          if (badNums.length === 0) return { ok: true, items };
          const sbPrompt = [
            `The following numbered line(s) are missing required \`line\`, \`layers\`, or \`links\`: ${badNums.join(', ')}.`,
            ORDER7_LINKS_RULE_LINE,
            'Return complete `line` and `layers` (`l1`, `l2`, `l3`, `links`, `l4`) for those exact line number(s) without changing your answers.',
            '',
            userPrompt,
          ].join('\n');
          const sbRes = await callDashboardModelWithRetry(
            cp,
            transports,
            {
              role: 'ORDER7_KEYSTONE',
              stage: stageName,
              seat: seatLabel,
              model: cfg.order7Model,
              fam: cfg.order7Fam,
              maxTokens: cfg.order7MaxCompletionTokens,
              temperature: null,
              timeoutMs: cfg.order7TimeoutMs,
              stream: false,
              systemPrompt: ksSysPrompt,
              userPrompt: sbPrompt,
              requiredArrayKey: 'items',
              postureTurns: {
                prompt: getEffectiveReaderPosturePrompt(undefined, warnings),
                reply: postureReply,
                accepted: postureAccepted,
              },
            },
            addedCosts,
            effectiveDeadlineMs,
            warnings,
          );
          if (sbRes.record.attempt_status !== 'OK') {
            return { ok: false, error: sbRes.record.error || 'send-back failed' };
          }
          const patched = parseOrder7KeystoneReply(sbRes.parsedObj);
          const patchByNum = new Map(patched.map(p => [p.num, p]));
          const badNumSet = new Set(badNums);
          const merged = items.map(it => {
            if (!badNumSet.has(it.num)) return it;
            const p = patchByNum.get(it.num);
            if (!p) return it;
            return {
              ...it,
              line: String(p.line || '').trim() || it.line,
              layers: p.layers,
            };
          });
          return { ok: true, items: merged };
        };

        const [cKsSb, dKsSb] = await Promise.all([
          sendBackKsReader(
            'terra-C',
            `ORDER7_KEYSTONE_${ke.side}_TERRA_C_LAYERS_SENDBACK`,
            terraCItems,
            posture.terra_c_reply,
            posture.terra_c_accepted,
          ),
          sendBackKsReader(
            'terra-D',
            `ORDER7_KEYSTONE_${ke.side}_TERRA_D_LAYERS_SENDBACK`,
            terraDItems,
            posture.terra_d_reply,
            posture.terra_d_accepted,
          ),
        ]);
        if (!cKsSb.ok || !dKsSb.ok) {
          warnings.push(
            `HELD: Order 7 KEYSTONE (${ke.side}) layers send-back failed (terra-C=${cKsSb.ok ? 'ok' : cKsSb.error}; terra-D=${dKsSb.ok ? 'ok' : dKsSb.error}). Nothing entered.`,
          );
          order7Keystone[ke.side] = {
            side: ke.side,
            keystone_id: ke.keystone_id,
            line_facts: [...sideLineFacts],
            status: 'INCOMPLETE',
            terra_c_status: cKsSb.ok ? 'OK' : 'NO_RESULT',
            terra_d_status: dKsSb.ok ? 'OK' : 'NO_RESULT',
            joined_lines: [],
            disputed_lines: [],
            held_sendback_error: true,
          };
          pushKeystoneNotComplete(ke.side);
          return;
        }
        terraCItems = cKsSb.items;
        terraDItems = dKsSb.items;
      }

      const evaluated = evaluateOrder7KeystoneJoin({
        side: ke.side,
        keystoneEntry: ke,
        candidateLines,
        lineFacts: sideLineFacts,
        rounds,
        terraCStatus: cRes.record.attempt_status,
        terraDStatus: dRes.record.attempt_status,
        terraCItems,
        terraDItems,
        otherKeystoneRefs: otherKe ? order7RowsOfKeystone(otherKe, rounds) : [],
        enforceLayers: enforceOrder7Layers,
        ownWords: askOwnWords,
      });

      await setVersesOfEnteredLines(
        [...evaluated.sideState.joined_lines, ...(evaluated.sideState.own_words_lines || [])],
        otherKjvMap,
        ke.side,
        transports,
        warnings,
      );

      order7Keystone[ke.side] = evaluated.sideState;
      warnings.push(...evaluated.warnings);
      if (evaluated.sideState.status === 'INCOMPLETE') {
        pushKeystoneNotComplete(ke.side);
        warnings.push(
          `Order 7 KEYSTONE after Round 4 incomplete for ${ke.side} (terra-C=${cRes.record.attempt_status}: ${
            cRes.record.error || 'ok'
          }; terra-D=${dRes.record.attempt_status}: ${dRes.record.error || 'ok'}).`,
        );
      } else if (evaluated.decision) {
        keystoneDecisions.push(evaluated.decision);
      }
    }),
  );

  return { order7Posture, order7Sort, order7Keystone, keystoneDecisions };
}

/**
 * Convenience composition running all checkpointed sub-phases (`stagePhase2ReadingsStep1` ->
 * `stagePhase2ReadingsStep2` P2/P3/P4) sequentially while preserving the caller's `stage_cursor`.
 */
export async function runPhase2DualReadingsAfterRound(
  cp: DebateCheckpoint,
  transports: OrchestratorTransports,
  afterRound: 2 | 3 | 4,
  factsMarkedNotStated?: string[],
): Promise<DebateCheckpoint> {
  const originalCursor = cp.stage_cursor;
  const { step1: step1Stage, step2: step2Stage } = phase2NextStages(afterRound);
  let cur = await stagePhase2ReadingsStep1(cp, transports, afterRound, factsMarkedNotStated);
  let guard = 0;
  while (cur.bad_testimony_dashboard?.phase2_pending_step?.after_round === afterRound && guard < 8) {
    guard++;
    if (cur.stage_cursor === step1Stage) {
      cur = await stagePhase2ReadingsStep1(cur, transports, afterRound, factsMarkedNotStated);
    } else if (cur.stage_cursor === step2Stage) {
      cur = await stagePhase2ReadingsStep2(cur, transports, afterRound);
    } else {
      break;
    }
  }
  return { ...cur, stage_cursor: originalCursor };
}
