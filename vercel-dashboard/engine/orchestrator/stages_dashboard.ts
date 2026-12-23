import {
  applyP5ResponseUpdates,
  attachDashboardDisplayMetadata,
  buildAdminSendBackUserPrompt,
  buildBackupAuditUserPrompt,
  buildDashboardSignOffRetryMessage,
  buildKeystoneVsGrantsEntries,
  buildUserPromptP4Keystone,
  buildUserPromptP5Response,
  buildUserPromptStep1,
  computePhase2ConcedeCounts,
  dedupServedLexiconSheet,
  diffMissedClass1Candidates,
  extractDashboardJsonObject,
  extractDashboardSignOffFromReply,
  hasApprovedPartAPrompts,
  isOpenCloseState,
  matchDualReaderEntries,
  mergeDashboardSignOffRetry,
  mergeStep2Decisions,
  normalizeOverlapText,
  parseP4KeystoneReply,
  parseP5ResponseReply,
  PHASE2_D5_READER_FAIL_TEMPLATE,
  recordDashboardSignOff,
  resolveBadTestimonyDashboardConfig,
  resolveBadTestimonyPrompts,
  ROUND_ORDER,
  sliceRoundsUpTo,
  validateCardsDeterministic,
  validateDashboardSignOffCoverage,
  verifyBackupFlagEvidence,
  type BadTestimonyAttemptRecord,
  type BadTestimonyBackupAuditFlag,
  type BadTestimonyCallRecord,
  type BadTestimonyDashboardState,
  type BadTestimonyMissedClass1Decision,
  type BadTestimonyRoundKey,
  type BadTestimonySendBackDecision,
  type BadTestimonySignOffRole,
  type BadTestimonySignOffScope,
  type BadTestimonyValidationResult,
  type Phase2KeystoneConcedeDecision,
  type Phase2LedgerEntry,
  type Phase2PendingStepState,
} from '../core/bad_testimony_dashboard.ts';
import type { ProviderFamily } from '../schemas/provider_adapter.ts';
import { runEarlyAssumeCheckForPhase2 } from './stages_rounds.ts';
import type {
  CallCostEntry,
  DebateCheckpoint,
  LlmCallRequest,
  LlmCallResponse,
  OrchestratorTransports,
  StageId,
} from './types.ts';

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
  return s === 'length' || s === 'max_tokens';
}

interface DashboardModelCallSpec {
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
  requiredArrayKey: 'entries' | 'flags' | 'decisions' | 'items';
}

/**
 * Frozen Rev 3.2 Section 4.4 call runner:
 * - Zero custom reasoning/effort fields (`engine_manual 04.0`).
 * - Max 1 retry (2 total attempts) on HTTP/transport error, timeout,
 *   `finish_reason === 'length'`, empty content, or invalid JSON / missing required array.
 * - Saves BOTH `attempts[]`; on 2nd fail marks `attempt_status: 'NO_RESULT'`
 *   and `parsed_count: null` (NEVER counted as `raised_count: 0`).
 */
async function callDashboardModelWithRetry(
  cp: DebateCheckpoint,
  transports: OrchestratorTransports,
  spec: DashboardModelCallSpec,
  addedCosts: CallCostEntry[],
): Promise<{ record: BadTestimonyCallRecord; parsedObj: Record<string, unknown> | null }> {
  const attempts: BadTestimonyAttemptRecord[] = [];
  let parsedObj: Record<string, unknown> | null = null;
  let lastError: string | null = null;

  for (let attemptNum = 1; attemptNum <= 2; attemptNum++) {
    const t0 = Date.now();
    const extraBody: Record<string, unknown> = {
      response_format: { type: 'json_object' },
    };
    if (spec.stream) {
      extraBody.stream = true;
      extraBody.stream_options = { include_usage: true };
    }
    const req: LlmCallRequest = {
      stage: attemptNum === 1 ? spec.stage : `${spec.stage}_RETRY`,
      seat: spec.seat,
      fam: spec.fam,
      model: spec.model,
      max_tokens: spec.maxTokens,
      ...(spec.temperature !== null && spec.fam !== 'openai' ? { temperature: spec.temperature } : {}),
      timeout_ms: spec.timeoutMs,
      cache_key: `${cp.run_token}:btd:${spec.role.toLowerCase()}:${attemptNum}`,
      conv_id: `${cp.run_token}:btd:${spec.role.toLowerCase()}`,
      extra_body: extraBody,
      messages: [
        { role: 'system', content: spec.systemPrompt },
        { role: 'user', content: spec.userPrompt },
      ],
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
        lastError = `Truncated output (finish_reason=${String(fr)})`;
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

      parsedObj = obj;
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
          parsed_count: (obj[spec.requiredArrayKey] as unknown[]).length,
          error: null,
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

function parseBackupAuditFlags(
  obj: Record<string, unknown> | null,
  rounds: Record<string, string | undefined>,
  dedupLexText: string,
): BadTestimonyBackupAuditFlag[] {
  const rawFlags = Array.isArray(obj?.flags) ? obj.flags : [];
  const out: BadTestimonyBackupAuditFlag[] = [];
  for (const item of rawFlags) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const idx = Number(rec.step1_idx);
    const ft = String(rec.flag_type || '').toUpperCase().trim();
    if (!Number.isInteger(idx)) continue;
    if (ft !== 'FLAG_FALSE_POSITIVE' && ft !== 'FLAG_CLASS_OR_CURE') continue;
    const evidenceQuote = String(rec.evidence_quote || '').trim();
    const verified = verifyBackupFlagEvidence(evidenceQuote, rounds, dedupLexText);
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
    });
  }
  return out;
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
    decisions.push({
      step1_idx: idx,
      action: act,
      rationale: String(rec.rationale || '').trim(),
      updated_entry:
        rec.updated_entry && typeof rec.updated_entry === 'object' && !Array.isArray(rec.updated_entry)
          ? (rec.updated_entry as Record<string, unknown>)
          : null,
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
    missedClass1Decisions.push({
      flag_id: flagId,
      action: act,
      rationale: String(rec.rationale || '').trim(),
      accepted_entry:
        rec.accepted_entry && typeof rec.accepted_entry === 'object' && !Array.isArray(rec.accepted_entry)
          ? (rec.accepted_entry as Record<string, unknown>)
          : null,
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
  },
): Promise<BadTestimonyDashboardState | null> {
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
  );
  const cov = validateDashboardSignOffCoverage(state, firstRecord, scope);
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
    const merged = mergeDashboardSignOffRetry(firstRecord, retryRec, state, scope);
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
): Promise<DebateCheckpoint> {
  const cfg = resolveBadTestimonyDashboardConfig(cp.request?.bad_testimony_dashboard);
  if (!cfg.enabled) {
    return {
      ...cp,
      stage_cursor: 'PANEL_BUILD',
    };
  }

  const { prompts, promptsStatus } = resolveBadTestimonyPrompts(cfg);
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
      ? buildKeystoneVsGrantsEntries(roundsRec, cp.canonical_checklist)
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
    return stagePhase2ReadingsStep1(cp, transports, 4, notStatedLines);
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
  const lex = dedupServedLexiconSheet(cp.l2_sheets || {});
  const step1UserPrompt = buildUserPromptStep1(cp);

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
    ),
  ]);

  const backupStep1Validation: BadTestimonyValidationResult | null =
    backupStep1Res.record.attempt_status === 'OK' && backupStep1Res.parsedObj
      ? validateCardsDeterministic(
          backupStep1Res.parsedObj.entries as unknown[],
          roundsRec,
          lex.map,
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
    lex.map,
  );
  const missedClass1Candidates = backupStep1Validation
    ? diffMissedClass1Candidates(adminStep1Validation.kept, backupStep1Validation.kept)
    : [];

  // Sub-phase checkpoint split (`#5221` / Vercel Pro 800s safety): persist Step 1 results
  // immediately and hand off to dedicated `BAD_TESTIMONY_DASHBOARD_STEP2` step so Step 1
  // (Admin 720s + Backup 480s) and Step 2 (Backup Audit 480s + Admin Send-Back 720s) never
  // stack in a single 800s Fluid Compute invocation.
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
): Promise<DebateCheckpoint> {
  const prev = cp.bad_testimony_dashboard;
  if (prev?.enabled && prev.phase2_pending_step?.after_round === 4 && transports?.llm) {
    return stagePhase2ReadingsStep2(cp, transports, 4);
  }
  if (!prev || !prev.enabled || prev.status !== 'STEP1_COMPLETE' || !prev.admin_step1_validation) {
    return {
      ...cp,
      stage_cursor: 'PANEL_BUILD',
    };
  }

  const cfg = prev.config || resolveBadTestimonyDashboardConfig(cp.request?.bad_testimony_dashboard);
  const { prompts } = resolveBadTestimonyPrompts(cfg);
  const roundsRec = (cp.rounds || {}) as Record<string, string | undefined>;
  const lex = dedupServedLexiconSheet(cp.l2_sheets || {});
  const addedCosts: CallCostEntry[] = [];
  const warnings = [...(prev.warnings || [])];
  const adminStep1Validation = prev.admin_step1_validation;
  const missedClass1Candidates = prev.missed_class1_candidates || [];
  const adminOpenEntries = adminStep1Validation.kept.filter(e => isOpenCloseState(e.status_at_close));

  // Step 2a: Conditional Backup Audit Pass (fires ONLY if Admin Step 1 has >= 1 validated OPEN entry and slot populated).
  let backupAuditStep2: BadTestimonyCallRecord | null = null;
  let backupAuditFlags: BadTestimonyBackupAuditFlag[] = [];
  if (adminOpenEntries.length >= 1 && prompts.backupAuditSystemPrompt.trim() && transports?.llm) {
    const auditUserPrompt = buildBackupAuditUserPrompt(cp, adminOpenEntries);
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
    const sendBackUserPrompt = buildAdminSendBackUserPrompt(
      cp,
      adminStep1Validation.kept,
      adminStep1Validation.diagnostics,
      verifiedBackupFlags,
      missedClass1Candidates,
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
    );
    adminSendBackStep2 = sbRes.record;
    if (sbRes.record.attempt_status === 'OK' && sbRes.parsedObj) {
      const parsed = parseSendBackDecisions(sbRes.parsedObj);
      adminSendBackDecisions = parsed.decisions;
      adminSendBackMissedC1Decisions = parsed.missedClass1Decisions;
      const candidateStep2List = mergeStep2Decisions(
        adminStep1Validation.kept,
        adminSendBackDecisions,
        adminSendBackMissedC1Decisions,
      );
      adminStep2Validation = validateCardsDeterministic(candidateStep2List, roundsRec, lex.map);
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

  const state: BadTestimonyDashboardState = {
    ...prev,
    status: 'COMPLETED',
    backup_audit_step2: backupAuditStep2,
    backup_audit_flags: backupAuditFlags,
    admin_sendback_step2: adminSendBackStep2,
    admin_sendback_decisions: adminSendBackDecisions,
    admin_sendback_missed_class1_decisions: adminSendBackMissedC1Decisions,
    admin_step2_validation: adminStep2Validation,
    final_entries: finalEntries,
    warnings,
    completed_at: new Date().toISOString(),
  };

  return {
    ...cp,
    bad_testimony_dashboard: state,
    call_costs: [...cp.call_costs, ...addedCosts],
    stage_cursor: 'PANEL_BUILD',
  };
}

function phase2NextStages(afterRound: 2 | 3 | 4): { step2: StageId; done: StageId } {
  if (afterRound === 2) return { step2: 'PHASE2_READINGS_R2_STEP2', done: 'ROUND_D3' };
  if (afterRound === 3) return { step2: 'PHASE2_READINGS_R3_STEP2', done: 'ROUND_D4' };
  return { step2: 'BAD_TESTIMONY_DASHBOARD_STEP2', done: 'PANEL_BUILD' };
}

/**
 * Draft 11 Slice (a) Checkpointed Step 1 (`PHASE2_READINGS_R2_STEP1` / `PHASE2_READINGS_R3_STEP1`
 * / `BAD_TESTIMONY_DASHBOARD` when `readingsEnabled=true`):
 * - For R2/R3 (unless `factsMarkedNotStatedOverride` is explicitly passed): runs early `ASSUME_CHECK`
 *   (short ASSUMES-only for R2; full R3 stored in `cp.assume_check` for $0 reuse after R4).
 * - For R3/R4: runs `P5` (GLM + Luna in parallel) over eligible entered entries ONLY (never
 *   `ENTRY_MISMATCH` rows), capped strictly to `<= afterRound`.
 * - Runs `P1` (GLM + Luna in parallel) capped strictly to `<= afterRound` with `D4` header.
 * - Persists `phase2_pending_step` and hands off to Step 2 so no Vercel Pro 800s step stacks
 *   `MID_DEBATE_GRANTS` or `P2`/`P3`/`P4` with `P1`/`P5`.
 */
export async function stagePhase2ReadingsStep1(
  cp: DebateCheckpoint,
  transports: OrchestratorTransports,
  afterRound: 2 | 3 | 4,
  factsMarkedNotStatedOverride?: string[],
): Promise<DebateCheckpoint> {
  const { step2: step2Stage, done: doneStage } = phase2NextStages(afterRound);
  const cfg = resolveBadTestimonyDashboardConfig(cp.request?.bad_testimony_dashboard);
  if (!cfg.enabled || !cfg.readingsEnabled || !transports?.llm) {
    return {
      ...cp,
      stage_cursor: doneStage,
    };
  }

  const { prompts, promptsStatus } = resolveBadTestimonyPrompts(cfg);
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
  const lex = dedupServedLexiconSheet(cp.l2_sheets || {});
  const addedCosts: CallCostEntry[] = [];
  const prevDash = cp.bad_testimony_dashboard;
  const warnings = [...(prevDash?.warnings || [])];
  const readingNotes = [...(prevDash?.phase2_reading_notes || [])];
  let ledger: Phase2LedgerEntry[] = [...(prevDash?.phase2_ledger || [])];

  const partASlotsPopulated = hasApprovedPartAPrompts(cfg);
  const keystoneGrantsEntries =
    cfg.partAEnabled && partASlotsPopulated
      ? buildKeystoneVsGrantsEntries(cappedRounds, cp.canonical_checklist)
      : prevDash?.keystone_grants_entries || [];

  const failNotice = PHASE2_D5_READER_FAIL_TEMPLATE.replace('<n>', String(afterRound));

  // Eligible P5 targets: ONLY entered entries (never never-entered ENTRY_MISMATCH DISPUTED rows!)
  const p5Targets = ledger.filter(
    e =>
      e.entered_after_round < afterRound &&
      (e.status === 'OPEN' ||
        e.status === 'WITHDRAWN' ||
        e.status === 'NARROWED' ||
        (e.status === 'DISPUTED' && e.dispute_kind === 'ANSWER_DISPUTED')),
  );

  // Run early ASSUME_CHECK (R2/R3 when not overridden) in parallel with P5 (R3/R4) to minimize wall time
  let workingCp = cp;
  let factsMarkedNotStated: string[] = factsMarkedNotStatedOverride || [];

  const runEarlyAcxTask = async (): Promise<{ cp: DebateCheckpoint; notStatedLines: string[] } | null> => {
    if (factsMarkedNotStatedOverride !== undefined || afterRound === 4) return null;
    return runEarlyAssumeCheckForPhase2(cp, transports, afterRound);
  };

  const runP5Task = async (): Promise<void> => {
    if (!((afterRound === 3 || afterRound === 4) && p5Targets.length > 0 && String(prompts.responseP5Prompt || '').trim())) {
      return;
    }
    const p5UserPrompt = buildUserPromptP5Response(p5Targets, afterRound, cappedRounds);
    const [glmP5, lunaP5] = await Promise.all([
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
        },
        addedCosts,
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
        },
        addedCosts,
      ),
    ]);

    if (glmP5.record.attempt_status === 'OK' && lunaP5.record.attempt_status === 'OK') {
      ledger = applyP5ResponseUpdates(
        ledger,
        parseP5ResponseReply(glmP5.parsedObj),
        parseP5ResponseReply(lunaP5.parsedObj),
        afterRound,
        cappedRounds,
      );
    } else {
      if (!readingNotes.includes(failNotice)) readingNotes.push(failNotice);
      warnings.push(`P5 after Round ${afterRound} incomplete (GLM=${glmP5.record.attempt_status}, Luna=${lunaP5.record.attempt_status}).`);
    }
  };

  const [earlyAcxRes] = await Promise.all([runEarlyAcxTask(), runP5Task()]);
  if (earlyAcxRes) {
    workingCp = earlyAcxRes.cp;
    factsMarkedNotStated = earlyAcxRes.notStatedLines;
  }

  // Step B: Run P1 dual readings in parallel (GLM + Luna) strictly capped to `<= afterRound`
  const p1UserPrompt = buildUserPromptStep1(cappedCp, {
    maxRound: afterRound,
    factsMarkedNotStated,
  });
  const [glmP1, lunaP1] = await Promise.all([
    callDashboardModelWithRetry(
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
        systemPrompt: prompts.step1SystemPrompt,
        userPrompt: p1UserPrompt,
        requiredArrayKey: 'entries',
      },
      addedCosts,
    ),
    callDashboardModelWithRetry(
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
        systemPrompt: prompts.step1SystemPrompt,
        userPrompt: p1UserPrompt,
        requiredArrayKey: 'entries',
      },
      addedCosts,
    ),
  ]);

  if (
    glmP1.record.attempt_status !== 'OK' ||
    !glmP1.parsedObj ||
    lunaP1.record.attempt_status !== 'OK' ||
    !lunaP1.parsedObj
  ) {
    // D5: reader failed after 1 retry -> emit NOT COMPLETE notice, enter/count nothing from this reading,
    // preserve earlier ledger entries, and skip Step 2 cleanly.
    if (!readingNotes.includes(failNotice)) readingNotes.push(failNotice);
    warnings.push(
      `P1 after Round ${afterRound} incomplete (GLM=${glmP1.record.attempt_status}, Luna=${lunaP1.record.attempt_status}); earlier ledger entries preserved.`,
    );
    const { entered_conceded_links } = computePhase2ConcedeCounts(ledger, [], {
      concedeByCountEnabled: cfg.concedeByCountEnabled,
      rounds: cappedRounds,
    });
    const failedState: BadTestimonyDashboardState = {
      enabled: true,
      zero_verdict_authority: true,
      prompts_status: promptsStatus,
      status: afterRound === 4 ? 'COMPLETED' : 'PART_A_ONLY',
      config: cfg,
      keystone_grants_entries: keystoneGrantsEntries,
      admin_step1: glmP1.record,
      backup_step1: lunaP1.record,
      admin_step1_validation: prevDash?.admin_step1_validation ?? null,
      backup_step1_validation: prevDash?.backup_step1_validation ?? null,
      missed_class1_candidates: prevDash?.missed_class1_candidates ?? [],
      step2_skipped_reason: failNotice,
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
      phase2_entered_conceded: afterRound === 4 ? entered_conceded_links : prevDash?.phase2_entered_conceded ?? [],
      phase2_reading_notes: readingNotes,
      phase2_pending_step: null,
      completed_at: afterRound === 4 ? new Date().toISOString() : null,
    };
    return {
      ...workingCp,
      bad_testimony_dashboard: failedState,
      call_costs: [...workingCp.call_costs, ...addedCosts],
      stage_cursor: doneStage,
    };
  }

  const adminStep1Validation = validateCardsDeterministic(
    glmP1.parsedObj.entries as unknown[],
    cappedRounds,
    lex.map,
    { enforceClass1DisputedGround: true },
  );
  const backupStep1Validation = validateCardsDeterministic(
    lunaP1.parsedObj.entries as unknown[],
    cappedRounds,
    lex.map,
    { enforceClass1DisputedGround: true },
  );
  const missedClass1 = diffMissedClass1Candidates(adminStep1Validation.kept, backupStep1Validation.kept);

  const pendingStep: Phase2PendingStepState = {
    after_round: afterRound,
    p1_admin_validation: adminStep1Validation,
    p1_backup_validation: backupStep1Validation,
    missed_class1_candidates: missedClass1,
    ...(factsMarkedNotStated.length > 0 ? { facts_marked_not_stated: factsMarkedNotStated } : {}),
  };

  const step1State: BadTestimonyDashboardState = {
    enabled: true,
    zero_verdict_authority: true,
    prompts_status: promptsStatus,
    status: 'STEP1_COMPLETE',
    config: cfg,
    keystone_grants_entries: keystoneGrantsEntries,
    admin_step1: glmP1.record,
    backup_step1: lunaP1.record,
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
 * - Runs `P2` (Luna backup check, capped `<= afterRound`), `P3` (GLM send-back, capped `<= afterRound`),
 *   `matchDualReaderEntries`, `P4` (after Round 4 only, DEFENDER + CHALLENGER in parallel with strict
 *   own-side full normalized verification), and `computePhase2ConcedeCounts`.
 */
export async function stagePhase2ReadingsStep2(
  cp: DebateCheckpoint,
  transports: OrchestratorTransports,
  afterRound: 2 | 3 | 4,
): Promise<DebateCheckpoint> {
  const { done: doneStage } = phase2NextStages(afterRound);
  const prevDash = cp.bad_testimony_dashboard;
  const pending = prevDash?.phase2_pending_step;
  if (!prevDash || !prevDash.enabled || !pending || pending.after_round !== afterRound || !transports?.llm) {
    return {
      ...cp,
      stage_cursor: doneStage,
    };
  }

  const cfg = prevDash.config || resolveBadTestimonyDashboardConfig(cp.request?.bad_testimony_dashboard);
  const { prompts, promptsStatus } = resolveBadTestimonyPrompts(cfg);
  const fullRoundsRec = (cp.rounds || {}) as Record<string, string | undefined>;
  const cappedRounds = sliceRoundsUpTo(fullRoundsRec, afterRound);
  const cappedCp: DebateCheckpoint = {
    ...cp,
    rounds: cappedRounds as DebateCheckpoint['rounds'],
  };
  const lex = dedupServedLexiconSheet(cp.l2_sheets || {});
  const addedCosts: CallCostEntry[] = [];
  const warnings = [...(prevDash.warnings || [])];
  const readingNotes = [...(prevDash.phase2_reading_notes || [])];
  let ledger: Phase2LedgerEntry[] = [...(prevDash.phase2_ledger || [])];
  const keystoneGrantsEntries = prevDash.keystone_grants_entries || [];
  const failNotice = PHASE2_D5_READER_FAIL_TEMPLATE.replace('<n>', String(afterRound));

  const adminStep1Validation = pending.p1_admin_validation;
  const backupStep1Validation = pending.p1_backup_validation;
  const missedClass1 = pending.missed_class1_candidates || [];
  const adminOpen = adminStep1Validation.kept.filter(e => isOpenCloseState(e.status_at_close));

  // Step C: Luna P2 backup check + GLM P3 send-back (max 1 pass), strictly capped to `<= afterRound`
  let backupAuditStep2: BadTestimonyCallRecord | null = prevDash.backup_audit_step2 ?? null;
  let backupAuditFlags: BadTestimonyBackupAuditFlag[] = [];
  if (adminOpen.length >= 1 && prompts.backupAuditSystemPrompt.trim()) {
    const p2UserPrompt = buildBackupAuditUserPrompt(cappedCp, adminOpen, { maxRound: afterRound });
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
      },
      addedCosts,
    );
    backupAuditStep2 = p2Res.record;
    if (p2Res.record.attempt_status === 'OK' && p2Res.parsedObj) {
      backupAuditFlags = parseBackupAuditFlags(p2Res.parsedObj, cappedRounds, lex.text);
    }
  }

  let adminSendBackStep2: BadTestimonyCallRecord | null = prevDash.admin_sendback_step2 ?? null;
  let adminSendBackDecisions: BadTestimonySendBackDecision[] = [];
  let adminSendBackMissedC1Decisions: BadTestimonyMissedClass1Decision[] = [];
  let adminStep2Validation: BadTestimonyValidationResult | null = null;

  const verifiedFlags = backupAuditFlags.filter(f => f.evidence_verified);
  if (
    cfg.maxSendBackPasses >= 1 &&
    prompts.adminSendBackSystemPrompt.trim() &&
    (verifiedFlags.length >= 1 || missedClass1.length >= 1 || adminStep1Validation.diagnostics.length >= 1)
  ) {
    const p3UserPrompt = buildAdminSendBackUserPrompt(
      cappedCp,
      adminStep1Validation.kept,
      adminStep1Validation.diagnostics,
      verifiedFlags,
      missedClass1,
      { maxRound: afterRound },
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
      },
      addedCosts,
    );
    adminSendBackStep2 = p3Res.record;
    if (p3Res.record.attempt_status === 'OK' && p3Res.parsedObj) {
      const parsed = parseSendBackDecisions(p3Res.parsedObj);
      adminSendBackDecisions = parsed.decisions;
      adminSendBackMissedC1Decisions = parsed.missedClass1Decisions;
      const merged = mergeStep2Decisions(
        adminStep1Validation.kept,
        adminSendBackDecisions,
        adminSendBackMissedC1Decisions,
      );
      adminStep2Validation = validateCardsDeterministic(merged, cappedRounds, lex.map, {
        enforceClass1DisputedGround: true,
      });
    }
  }

  const glmStanding = adminStep2Validation ? adminStep2Validation.kept : adminStep1Validation.kept;
  ledger = matchDualReaderEntries(
    glmStanding,
    backupStep1Validation.kept,
    ledger,
    afterRound,
    cappedRounds,
    cp.canonical_checklist,
  );

  // Step D: After Round 4, run P4 keystone self-contradiction check (GLM + Luna independently,
  // both sides in parallel, strict own-side full normalized verification!).
  const keystoneDecisions: Phase2KeystoneConcedeDecision[] = [];
  if (afterRound === 4 && String(prompts.keystoneP4Prompt || '').trim() && keystoneGrantsEntries.length > 0) {
    await Promise.all(
      keystoneGrantsEntries.map(async ke => {
        const candidateLines = [
          ...ke.grants,
          ...ke.later_restated_keystone_lines.map(r => ({ num: r.num, round: r.round, quote: r.line })),
        ];
        if (candidateLines.length === 0) return;
        const p4UserPrompt = buildUserPromptP4Keystone(ke.side, ke, cappedRounds);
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
              systemPrompt: String(prompts.keystoneP4Prompt || ''),
              userPrompt: p4UserPrompt,
              requiredArrayKey: 'items',
            },
            addedCosts,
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
              systemPrompt: String(prompts.keystoneP4Prompt || ''),
              userPrompt: p4UserPrompt,
              requiredArrayKey: 'items',
            },
            addedCosts,
          ),
        ]);

        if (glmP4.record.attempt_status === 'OK' && lunaP4.record.attempt_status === 'OK') {
          const gItems = parseP4KeystoneReply(glmP4.parsedObj);
          const lByNum = new Map(parseP4KeystoneReply(lunaP4.parsedObj).map(x => [x.num, x]));
          const yesNums: number[] = [];
          const ownKeys: BadTestimonyRoundKey[] =
            ke.side === 'DEFENDER' ? ['CR1', 'CR2', 'CR3', 'CR4'] : ['DR1', 'DR2', 'DR3', 'DR4'];
          const ownSideTextNorm = normalizeOverlapText(
            ownKeys.map(k => String(cappedRounds[k] || '')).filter(Boolean).join('\n'),
          );
          const normKs = normalizeOverlapText(ke.keystone_line);
          const ksVerified = Boolean(normKs && ownSideTextNorm.includes(normKs));
          for (const gi of gItems) {
            const li = lByNum.get(gi.num);
            if (gi.answer === 'YES' && li?.answer === 'YES') {
              const normLine = normalizeOverlapText(gi.line);
              if (normLine && ownSideTextNorm.includes(normLine)) {
                yesNums.push(gi.num);
              }
            }
          }
          if (yesNums.length > 0) {
            keystoneDecisions.push({
              side: ke.side,
              keystone_id: ke.keystone_id,
              line_nums: yesNums,
              glm_yes: true,
              luna_yes: true,
              line_verified_in_rounds: true,
              keystone_verified_in_rounds: ksVerified,
            });
          }
        } else {
          if (!readingNotes.includes(failNotice)) readingNotes.push(failNotice);
        }
      }),
    );
  }

  // Step E: Compute chronological counts & ENTERED CONCEDED links
  const { entered_conceded_links } = computePhase2ConcedeCounts(ledger, keystoneDecisions, {
    concedeByCountEnabled: cfg.concedeByCountEnabled,
    rounds: cappedRounds,
  });

  const updatedState: BadTestimonyDashboardState = {
    ...prevDash,
    enabled: true,
    zero_verdict_authority: true,
    prompts_status: promptsStatus,
    status: afterRound === 4 ? 'COMPLETED' : 'PART_A_ONLY',
    config: cfg,
    keystone_grants_entries: keystoneGrantsEntries,
    admin_step1_validation: adminStep1Validation,
    backup_step1_validation: backupStep1Validation,
    missed_class1_candidates: missedClass1,
    backup_audit_step2: backupAuditStep2,
    backup_audit_flags: backupAuditFlags,
    admin_sendback_step2: adminSendBackStep2,
    admin_sendback_decisions: adminSendBackDecisions,
    admin_sendback_missed_class1_decisions: adminSendBackMissedC1Decisions,
    admin_step2_validation: adminStep2Validation,
    warnings,
    phase2_ledger: ledger,
    phase2_entered_conceded: afterRound === 4 ? entered_conceded_links : prevDash.phase2_entered_conceded ?? [],
    phase2_reading_notes: readingNotes,
    phase2_pending_step: null,
    completed_at: afterRound === 4 ? new Date().toISOString() : null,
  };

  return {
    ...cp,
    bad_testimony_dashboard: updatedState,
    call_costs: [...cp.call_costs, ...addedCosts],
    stage_cursor: doneStage,
  };
}

/**
 * Convenience composition running both checkpointed steps (`stagePhase2ReadingsStep1` ->
 * `stagePhase2ReadingsStep2`) sequentially while preserving the caller's `stage_cursor`.
 */
export async function runPhase2DualReadingsAfterRound(
  cp: DebateCheckpoint,
  transports: OrchestratorTransports,
  afterRound: 2 | 3 | 4,
  factsMarkedNotStated?: string[],
): Promise<DebateCheckpoint> {
  const originalCursor = cp.stage_cursor;
  const afterStep1 = await stagePhase2ReadingsStep1(cp, transports, afterRound, factsMarkedNotStated);
  if (afterStep1.bad_testimony_dashboard?.phase2_pending_step?.after_round === afterRound) {
    const afterStep2 = await stagePhase2ReadingsStep2(afterStep1, transports, afterRound);
    return { ...afterStep2, stage_cursor: originalCursor };
  }
  return { ...afterStep1, stage_cursor: originalCursor };
}
