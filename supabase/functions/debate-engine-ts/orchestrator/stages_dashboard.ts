import {
  attachDashboardDisplayMetadata,
  buildAdminSendBackUserPrompt,
  buildBackupAuditUserPrompt,
  buildDashboardSignOffRetryMessage,
  buildKeystoneVsGrantsEntries,
  buildUserPromptStep1,
  dedupServedLexiconSheet,
  diffMissedClass1Candidates,
  extractDashboardJsonObject,
  extractDashboardSignOffFromReply,
  hasApprovedPartAPrompts,
  isOpenCloseState,
  mergeDashboardSignOffRetry,
  mergeStep2Decisions,
  recordDashboardSignOff,
  resolveBadTestimonyDashboardConfig,
  resolveBadTestimonyPrompts,
  ROUND_ORDER,
  validateCardsDeterministic,
  validateDashboardSignOffCoverage,
  verifyBackupFlagEvidence,
  type BadTestimonyAttemptRecord,
  type BadTestimonyBackupAuditFlag,
  type BadTestimonyCallRecord,
  type BadTestimonyDashboardState,
  type BadTestimonyMissedClass1Decision,
  type BadTestimonySendBackDecision,
  type BadTestimonySignOffRole,
  type BadTestimonySignOffScope,
  type BadTestimonyValidationResult,
} from '../core/bad_testimony_dashboard.ts';
import type { ProviderFamily } from '../schemas/provider_adapter.ts';
import type {
  CallCostEntry,
  DebateCheckpoint,
  LlmCallRequest,
  LlmCallResponse,
  OrchestratorTransports,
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
  requiredArrayKey: 'entries' | 'flags' | 'decisions';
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
  const adminOpenEntries = adminStep1Validation.kept.filter(e => isOpenCloseState(e.status_at_close));

  // Step 2a: Conditional Backup Audit Pass (fires ONLY if Admin Step 1 has >= 1 validated OPEN entry and slot populated).
  let backupAuditStep2: BadTestimonyCallRecord | null = null;
  let backupAuditFlags: BadTestimonyBackupAuditFlag[] = [];
  if (adminOpenEntries.length >= 1 && prompts.backupAuditSystemPrompt.trim()) {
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

  if (shouldRunSendBack) {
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
    enabled: true,
    zero_verdict_authority: true,
    prompts_status: promptsStatus,
    status: 'COMPLETED',
    config: cfg,
    keystone_grants_entries: keystoneGrantsEntries,
    admin_step1: adminStep1Res.record,
    backup_step1: backupStep1Res.record,
    admin_step1_validation: adminStep1Validation,
    backup_step1_validation: backupStep1Validation,
    missed_class1_candidates: missedClass1Candidates,
    step2_skipped_reason: null,
    backup_audit_step2: backupAuditStep2,
    backup_audit_flags: backupAuditFlags,
    admin_sendback_step2: adminSendBackStep2,
    admin_sendback_decisions: adminSendBackDecisions,
    admin_sendback_missed_class1_decisions: adminSendBackMissedC1Decisions,
    admin_step2_validation: adminStep2Validation,
    final_entries: finalEntries,
    warnings,
    sign_offs: [],
    completed_at: new Date().toISOString(),
  };

  return {
    ...cp,
    bad_testimony_dashboard: state,
    call_costs: [...cp.call_costs, ...addedCosts],
    stage_cursor: 'PANEL_BUILD',
  };
}
