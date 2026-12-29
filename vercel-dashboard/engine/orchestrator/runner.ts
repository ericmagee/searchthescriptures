import { checkFixedTexts } from '../core/prompt_lock.ts';
import { checkPagesBeforeTheFirstCall } from './stages_rounds.ts';
import { added } from '../core/side_by_side.ts';
import { lastReadingRunsBeside, stageAfterCloses } from './after_closes.ts';
import type { StageRun } from './after_closes.ts';
import {
  stageBadTestimonyDashboard,
  stageBadTestimonyDashboardStep2,
  stageGrantsBesideReadings,
  stagePhase2ReadingsStep1,
  stagePhase2ReadingsStep2,
} from './stages_dashboard.ts';
import { withRowsOf, withStepCalls } from './failed_tries.ts';
import { withFourLayers } from './four_layers_request.ts';
import {
  DEFAULT_REV45_FLAGS,
  stageAcceptPosture,
  stageGuardOrRegradeLoad,
  stageInitSeats,
  stagePreChecks,
  stageResolveSeats,
} from './stages_intake.ts';
import {
  stageAltAccept,
  stageAltCure,
  stageAltEnforce,
  stageAltFinalize,
  stageAltFum,
  stageAltJudge,
  stageAltLateGate,
  stageAltRereadGate,
  stageAltSendback,
  stageEarlyAlternate,
  stageEnforcers,
  stageFactualAppeal,
  stageJudgeContradiction,
  stageLateGate,
  stagePanelBuild,
  stagePanelCall1SendBack,
  stagePanelCuring,
  stagePanelDashboardSignOffRetry,
  stagePanelExitInterview,
  stagePanelJudging,
  stagePanelJudgingCall2,
  stagePanelLayersSecondJudging,
  stagePanelLayersSendBack,
  stagePanelOverrideCheck,
  stagePanelUnfinishedSheet,
  stagePanelOversightAnswers,
  stagePanelP6Audit,
  stagePanelReserveSub,
  stagePanelStatementRetry,
  stagePanelTempLayerStatements,
  stagePanelV2ViolationReply,
  stageQrRound,
  stageRereadAndGate,
  stageScorePanel,
  stageSendbackRereadGate,
} from './stages_panel.ts';
import {
  resolveStageErrorEngine,
  runFailureSalvage,
  stageEarlySave,
  stagePersistAndDrive,
} from './stages_persist.ts';
export { resolveStageErrorEngine };
import {
  stageGrounding,
  stagePrePanelAssumeAndSyn,
  stagePrePanelCloseChal,
  stagePrePanelCloseDef,
  stageSingleRound,
  stageSingleRoundRetry,
  stageSynthesis,
} from './stages_rounds.ts';
import { afterRoundKeystoneLine, stageKeystoneLine } from './stages_keystone_line.ts';
import { approvedGroundWaits, overrideChecksWait } from './override_check.ts';
import {
  ORCHESTRATOR_SCHEMA_VERSION,
  type DebateCheckpoint,
  type DebateRequestInput,
  type OrchestratorTransports,
  type RoundKey,
  type StageId,
} from './types.ts';

const POST_ROUND_STAGES = new Set<StageId>([
  'ROUNDS_D1_C4',
  'ROUND_D1',
  'ROUND_D1B',
  'ROUND_C1',
  'ROUND_C1B',
  'ROUND_D2',
  'ROUND_D2B',
  'ROUND_C2',
  'ROUND_C2B',
  'MID_DEBATE_GRANTS_R2',
  'PHASE2_READINGS_R2_STEP1',
  'PHASE2_READINGS_R2_STEP2',
  'ROUND_D3',
  'ROUND_D3B',
  'ROUND_C3',
  'ROUND_C3B',
  'MID_DEBATE_GRANTS_R3',
  'PHASE2_READINGS_R3_STEP1',
  'PHASE2_READINGS_R3_STEP2',
  'ROUND_D4',
  'ROUND_D4B',
  'ROUND_C4',
  'ROUND_C4B',
  'KEYSTONE_LINE',
  'SYNTHESIS',
  'GROUNDING',
  'PRE_PANEL_ENFORCERS',
  'PRE_PANEL_ASSUME_AND_SYN',
  'PRE_PANEL_CLOSE_DEF',
  'PRE_PANEL_CLOSE_CHAL',
  'EARLY_SAVE',
  'BAD_TESTIMONY_DASHBOARD',
  'BAD_TESTIMONY_DASHBOARD_STEP2',
  'PANEL_BUILD',
  'QR_ROUND',
  'EARLY_ALTERNATE',
  'PANEL_JUDGING',
  'PANEL_CALL1_SENDBACK',
  'PANEL_JUDGING_CALL2',
  'PANEL_RESERVE_SUB',
  'JUDGE_CONTRADICTION',
  'PANEL_CURING',
  'PANEL_P6_AUDIT',
  'PANEL_V2_VIOLATION_REPLY',
  'PANEL_STATEMENT_RETRY',
  'PANEL_DASHBOARD_SIGNOFF_RETRY',
  'PANEL_UNFINISHED_SHEET',
  'PANEL_OVERRIDE_CHECK',
  'PANEL_LAYERS_SENDBACK',
  'PANEL_LAYERS_SECOND_JUDGING',
  'PANEL_TEMP_LAYER_STATEMENTS',
  'ENFORCERS',
  'SENDBACK_REREAD_GATE',
  'PANEL_OVERSIGHT_ANSWERS',
  'SENDBACK_ONLY',
  'REREAD_AND_GATE',
  'LATE_GATE',
  'ALTERNATE_PASS_1',
  'ALTERNATE_PASS_2',
  'ALTERNATE_PASS_3',
  'ALT_ACCEPT',
  'ALT_JUDGE',
  'ALT_CURE',
  'ALT_FUM',
  'ALT_ENFORCE',
  'ALT_SENDBACK',
  'ALT_REREAD_GATE',
  'ALT_LATE_GATE',
  'ALT_FINALIZE',
  'FACTUAL_APPEAL',
  'SCORE_PANEL',
  'PANEL_EXIT_INTERVIEW',
  'PERSIST_AND_DRIVE',
]);

const GRANULAR_ROUND_MAP: Partial<Record<StageId, RoundKey>> = {
  ROUNDS_D1_C4: 'D1',
  ROUND_D1: 'D1',
  ROUND_C1: 'C1',
  ROUND_D2: 'D2',
  ROUND_C2: 'C2',
  ROUND_D3: 'D3',
  ROUND_C3: 'C3',
  ROUND_D4: 'D4',
  ROUND_C4: 'C4',
};

const GRANULAR_ROUND_RETRY_MAP: Partial<Record<StageId, RoundKey>> = {
  ROUND_D1B: 'D1',
  ROUND_C1B: 'C1',
  ROUND_D2B: 'D2',
  ROUND_C2B: 'C2',
  ROUND_D3B: 'D3',
  ROUND_C3B: 'C3',
  ROUND_D4B: 'D4',
  ROUND_C4B: 'C4',
};

type FlexibleStageFn = (
  cp: DebateCheckpoint,
  transports: OrchestratorTransports,
) => DebateCheckpoint | Promise<DebateCheckpoint>;

async function runStageCompat(
  fn: unknown,
  cp: DebateCheckpoint,
  transports: OrchestratorTransports,
): Promise<DebateCheckpoint> {
  return await (fn as FlexibleStageFn)(cp, transports);
}

/** The steps between the last close and the last dashboard reading, and that reading. */
const CHECKS_AFTER_CLOSES: Partial<Record<StageId, StageRun>> = {
  SYNTHESIS: (cp, t) => stageSynthesis(cp, t),
  GROUNDING: (cp, t) => runStageCompat(stageGrounding, cp, t),
  PRE_PANEL_ASSUME_AND_SYN: (cp, t) => stagePrePanelAssumeAndSyn(cp, t),
  PRE_PANEL_CLOSE_DEF: (cp, t) => stagePrePanelCloseDef(cp, t),
  PRE_PANEL_CLOSE_CHAL: (cp, t) => stagePrePanelCloseChal(cp, t),
  EARLY_SAVE: (cp, t) => stageEarlySave(cp, t),
};
const LAST_READING: Partial<Record<StageId, StageRun>> = {
  BAD_TESTIMONY_DASHBOARD: (cp, t, deadline) => stageBadTestimonyDashboard(cp, t, deadline),
  BAD_TESTIMONY_DASHBOARD_STEP2: (cp, t, deadline) => stageBadTestimonyDashboardStep2(cp, t, deadline),
};

/**
 * Creates a fresh JSON-serializable `DebateCheckpoint` at `INIT_SEATS`.
 */
export function createInitialCheckpoint(request: DebateRequestInput): DebateCheckpoint {
  const nowIso = new Date().toISOString();
  const tok =
    request.run_token ||
    `ODV1-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  return {
    schema_version: ORCHESTRATOR_SCHEMA_VERSION,
    run_token: tok,
    created_at: nowIso,
    stage_cursor: 'INIT_SEATS',
    completed_stages: [],
    request,
    flags: {
      ...DEFAULT_REV45_FLAGS,
      ...(request.flags || {}),
      regrade: Boolean(request.regrade_run_token || request.flags?.regrade),
      regrade_dry: Boolean(request.regrade_dry || request.flags?.regrade_dry),
    },
    topic_gate_ok: false,
    model_catalog: [],
    judge_order: [],
    judge_order_panel: [],
    judge_order_alternate: [],
    posture_accepted: {},
    posture_exchanges: {},
    seats: null,
    arsenal: null,
    arsenal_raw: null,
    conversation_history: { defender: [], challenger: [] },
    rounds: {},
    round_records: [],
    pending_round_retry: null,
    verse_sheets: {},
    l2_sheets: {},
    mid_debate_grants: null,
    synthesis: null,
    grounding_summary: null,
    grounding_full: null,
    close_enforcer: null,
    close_enforcer_partial: null,
    enforcers_partial: null,
    assume_check: null,
    enforcer_state: {
      cec_log: [],
      jcc_log: [],
      acx_log: [],
      press_checks: [],
      m524_vq: [],
      sb_items: [],
      alt_tried: [],
      drv_removed: [],
      review_notes: [],
    },
    panel_prompts: [],
    bad_testimony_dashboard: null,
    panel_meta: {
      prompts_sent: [],
      panel_effective: [],
      panel_expected: [],
      pass_count: 0,
      alt_needed: false,
      panel_failed: null,
      derived_outcome: null,
    },
    l2chk_block: null,
    qr_result: null,
    early_alternate: null,
    judge_contradiction_confirmed: [],
    panel_judgments: [],
    pending_panel_sub: null,
    pending_sendback_results: null,
    pending_late_gate: null,
    panel_substitution: null,
    alt1_judgments: [],
    alt2_judgments: [],
    alt3_judgments: [],
    active_alt_pass: null,
    alt_retry_used: {},
    enforcer_seats_used: [],
    enforcer_log: [],
    sendback_summary: null,
    contradiction_checked: false,
    factual_appeal_results: [],
    score_result: null,
    call_costs: [],
    debate_id: null,
    save_failed: false,
    drive_config: { folder_id: '1r2expT2tdtkutuc0hmCdqrA8r2g3n-AO', enabled: true },
    drive_file_id: null,
    drive_file_name: null,
    mid_debate_forfeit: null,
    salvage_written: false,
    done: false,
    error: null,
  };
}

/**
 * Advances the debate state machine by exactly ONE stage and optionally persists
 * the updated `DebateCheckpoint` via `transports.checkpoints`.
 * Granular `ROUND_D1..ROUND_C4` stages ensure every Edge Function step executes cleanly
 * within Supabase wall-clock limits while keeping legacy `ROUNDS_D1_C4` accepted as alias to `ROUND_D1`.
 */
async function isRunCancelled(
  cp: DebateCheckpoint,
  transports: OrchestratorTransports,
): Promise<boolean> {
  if (cp.cancelled === true) return true;
  if (typeof transports.checkpoints?.isCancelled === 'function') {
    try {
      return await transports.checkpoints.isCancelled(cp.run_token);
    } catch {
      return false;
    }
  }
  return false;
}

export async function stepDebate(
  cp: DebateCheckpoint,
  plainTransports: OrchestratorTransports,
): Promise<DebateCheckpoint> {
  const { transports: told, calls } = withStepCalls(plainTransports);
  const transports = withFourLayers(told);
  if (cp.done || cp.cancelled || cp.stage_cursor === 'DONE' || cp.stage_cursor === 'FAILED') {
    return cp;
  }
  if (await isRunCancelled(cp, transports)) {
    return {
      ...cp,
      done: true,
      cancelled: true,
      error: cp.error || 'cancelled by operator',
    };
  }
  const current = cp.stage_cursor;
  const stageStartMs = Date.now();
  const stageStartedAt = new Date(stageStartMs).toISOString();
  // Snapshot call_costs before the stage runs so in-place cp.call_costs mutations inside a stage
  // never alias `before` with `after` in withRowsOf (DEF-FCCR-1).
  const beforeCp: DebateCheckpoint = { ...cp, call_costs: [...(cp.call_costs || [])] };
  let next: DebateCheckpoint;

  try {
    const roundKey = GRANULAR_ROUND_MAP[current];
    const retryKey = GRANULAR_ROUND_RETRY_MAP[current];
    // The debaters' prompts are held by their sums: before the first call, and before every step that calls a debater.
    if (roundKey || retryKey || current === 'INIT_SEATS' || current === 'ACCEPT_POSTURE' || current === 'KEYSTONE_LINE') {
      cp = { ...cp, prompt_lock: await checkFixedTexts(cp.prompt_lock) };
      if (current === 'INIT_SEATS') await checkPagesBeforeTheFirstCall(cp);
    }
    if (roundKey) {
      next = afterRoundKeystoneLine(await stageSingleRound(cp, transports, roundKey), roundKey);
    } else if (retryKey) {
      next = afterRoundKeystoneLine(await stageSingleRoundRetry(cp, transports, retryKey), retryKey);
    } else if (lastReadingRunsBeside(cp, CHECKS_AFTER_CLOSES)) {
      next = await stageAfterCloses(cp, transports, CHECKS_AFTER_CLOSES, LAST_READING, () => isRunCancelled(cp, transports));
    } else {
      switch (current) {
        case 'INIT_SEATS':
          next = stageInitSeats(cp);
          break;
        case 'PRE_CHECKS':
          next = await stagePreChecks(cp, transports);
          break;
        case 'ACCEPT_POSTURE':
          next = await stageAcceptPosture(cp, transports);
          break;
        case 'RESOLVE_SEATS':
          next = stageResolveSeats(cp);
          break;
        case 'GUARD_OR_REGRADE_LOAD':
          next = await stageGuardOrRegradeLoad(cp, transports);
          break;
        case 'KEYSTONE_LINE':
          next = await stageKeystoneLine(cp, transports);
          break;
        case 'MID_DEBATE_GRANTS_R2':
          next = await stageGrantsBesideReadings(cp, transports, 'R2');
          break;
        case 'PHASE2_READINGS_R2_STEP1':
          next = await stagePhase2ReadingsStep1(cp, transports, 2);
          break;
        case 'PHASE2_READINGS_R2_STEP2':
          next = await stagePhase2ReadingsStep2(cp, transports, 2);
          break;
        case 'MID_DEBATE_GRANTS_R3':
          next = await stageGrantsBesideReadings(cp, transports, 'R3');
          break;
        case 'PHASE2_READINGS_R3_STEP1':
          next = await stagePhase2ReadingsStep1(cp, transports, 3);
          break;
        case 'PHASE2_READINGS_R3_STEP2':
          next = await stagePhase2ReadingsStep2(cp, transports, 3);
          break;
        case 'SYNTHESIS':
          next = await stageSynthesis(cp, transports);
          break;
        case 'GROUNDING':
          next = await runStageCompat(stageGrounding, cp, transports);
          break;
        case 'PRE_PANEL_ENFORCERS':
        case 'PRE_PANEL_ASSUME_AND_SYN':
          next = await stagePrePanelAssumeAndSyn(cp, transports);
          break;
        case 'PRE_PANEL_CLOSE_DEF':
          next = await stagePrePanelCloseDef(cp, transports);
          break;
        case 'PRE_PANEL_CLOSE_CHAL':
          next = await stagePrePanelCloseChal(cp, transports);
          break;
        case 'EARLY_SAVE':
          next = await stageEarlySave(cp, transports);
          break;
        case 'BAD_TESTIMONY_DASHBOARD':
          next = await stageBadTestimonyDashboard(cp, transports);
          break;
        case 'BAD_TESTIMONY_DASHBOARD_STEP2':
          next = await stageBadTestimonyDashboardStep2(cp, transports);
          break;
        case 'PANEL_BUILD':
          next = await runStageCompat(stagePanelBuild, cp, transports);
          break;
        case 'QR_ROUND':
          next = await runStageCompat(stageQrRound, cp, transports);
          break;
        case 'EARLY_ALTERNATE':
          next = await runStageCompat(stageEarlyAlternate, cp, transports);
          break;
        case 'PANEL_JUDGING':
          next = await stagePanelJudging(cp, transports);
          break;
        case 'PANEL_CALL1_SENDBACK':
          next = await stagePanelCall1SendBack(cp, transports);
          break;
        case 'PANEL_JUDGING_CALL2':
          next = await stagePanelJudgingCall2(cp, transports);
          break;
        case 'PANEL_RESERVE_SUB':
          next = await stagePanelReserveSub(cp, transports);
          break;
        case 'JUDGE_CONTRADICTION':
          next = await runStageCompat(stageJudgeContradiction, cp, transports);
          break;
        case 'PANEL_CURING':
          next = await stagePanelCuring(cp, transports);
          break;
        case 'PANEL_P6_AUDIT':
          next = await stagePanelP6Audit(cp, transports);
          break;
        case 'PANEL_V2_VIOLATION_REPLY':
          next = await stagePanelV2ViolationReply(cp, transports);
          break;
        case 'PANEL_STATEMENT_RETRY':
          next = await stagePanelStatementRetry(cp, transports);
          break;
        case 'PANEL_DASHBOARD_SIGNOFF_RETRY':
          next = await stagePanelDashboardSignOffRetry(cp, transports);
          break;
        case 'PANEL_OVERRIDE_CHECK':
          next = await stagePanelOverrideCheck(cp, transports);
          break;
        case 'PANEL_UNFINISHED_SHEET':
          next = await stagePanelUnfinishedSheet(cp, transports);
          break;
        case 'PANEL_LAYERS_SENDBACK':
          next = await stagePanelLayersSendBack(cp, transports);
          break;
        case 'PANEL_LAYERS_SECOND_JUDGING':
          next = await stagePanelLayersSecondJudging(cp, transports);
          break;
        case 'PANEL_TEMP_LAYER_STATEMENTS':
          next = await stagePanelTempLayerStatements(cp, transports);
          break;
        case 'ENFORCERS':
          next = await runStageCompat(stageEnforcers, cp, transports);
          break;
        case 'SENDBACK_REREAD_GATE':
        case 'SENDBACK_ONLY':
          next = await runStageCompat(stageSendbackRereadGate, cp, transports);
          break;
        case 'PANEL_OVERSIGHT_ANSWERS':
          next = await stagePanelOversightAnswers(cp, transports);
          break;
        case 'REREAD_AND_GATE':
          next = await runStageCompat(stageRereadAndGate, cp, transports);
          break;
        case 'LATE_GATE':
          next = await runStageCompat(stageLateGate, cp, transports);
          break;
        case 'ALTERNATE_PASS_1':
          next = await stageAltAccept(cp, transports, 1);
          break;
        case 'ALTERNATE_PASS_2':
          next = await stageAltAccept(cp, transports, 2);
          break;
        case 'ALTERNATE_PASS_3':
          next = await stageAltAccept(cp, transports, 3);
          break;
        case 'ALT_ACCEPT':
          next = await stageAltAccept(cp, transports);
          break;
        case 'ALT_JUDGE':
          next = await stageAltJudge(cp, transports);
          break;
        case 'ALT_CURE':
          next = await stageAltCure(cp, transports);
          break;
        case 'ALT_FUM':
          next = await stageAltFum(cp, transports);
          break;
        case 'ALT_ENFORCE':
          next = await stageAltEnforce(cp, transports);
          break;
        case 'ALT_SENDBACK':
          next = await stageAltSendback(cp, transports);
          break;
        case 'ALT_REREAD_GATE':
          next = await stageAltRereadGate(cp, transports);
          break;
        case 'ALT_LATE_GATE':
          next = await stageAltLateGate(cp, transports);
          break;
        case 'ALT_FINALIZE':
          next = stageAltFinalize(cp);
          break;
        case 'FACTUAL_APPEAL':
          next = await stageFactualAppeal(cp, transports);
          break;
        case 'SCORE_PANEL':
          next = await runStageCompat(stageScorePanel, cp, transports);
          break;
        case 'PANEL_EXIT_INTERVIEW':
          next = await stagePanelExitInterview(cp, transports);
          break;
        case 'PERSIST_AND_DRIVE':
          next = await stagePersistAndDrive(cp, transports);
          break;
        default:
          throw new Error(`Unsupported stage_cursor: ${String(current)}`);
      }
    }
    next = withRowsOf(beforeCp, next, calls);
  } catch (err) {
    cp = withRowsOf(beforeCp, cp, calls, true);
    if (await isRunCancelled(cp, transports)) {
      return {
        ...cp,
        done: true,
        cancelled: true,
        error: cp.error || 'cancelled by operator',
      };
    }
    const msg = err instanceof Error ? err.message : String(err);
    if (transports.db.recordDebateError && !cp.flags.regrade_dry) {
      try {
        await transports.db.recordDebateError({
          workflow_id: 'debate-engine-ts',
          execution_id: cp.run_token,
          engine: resolveStageErrorEngine(cp, String(current)),
          node_name: String(current),
          error_message: msg,
          error_detail: err instanceof Error && err.stack ? err.stack.slice(0, 4000) : null,
        });
      } catch (logErr) {
        console.error('[debate-engine-ts] recordDebateError failed:', logErr);
      }
    }
    if (POST_ROUND_STAGES.has(current)) {
      const salvaged = await runFailureSalvage(cp, msg, transports);
      if (transports.checkpoints) {
        await transports.checkpoints.save(salvaged.run_token, salvaged);
      }
      return salvaged;
    }
    const failed: DebateCheckpoint = {
      ...cp,
      stage_cursor: 'FAILED',
      done: true,
      error: msg,
    };
    if (transports.checkpoints) {
      await transports.checkpoints.save(failed.run_token, failed);
    }
    return failed;
  }

  const stageEndMs = Date.now();
  const timingEntry = {
    started_at: stageStartedAt,
    finished_at: new Date(stageEndMs).toISOString(),
    elapsed_ms: Math.max(0, stageEndMs - stageStartMs),
  };
  // Wave E (`BUG-TS6-6`): preserve per-pass `ALT_JUDGE_PASS_<N>` timing keys alongside `ALT_JUDGE`
  // so failed alternate judge passes (e.g. Pass 1 `ergo`, Pass 2 `glm`) are not overwritten by Pass 3.
  const altPassNum =
    current === 'ALT_JUDGE'
      ? (cp.active_alt_pass?.pass_num ?? next.active_alt_pass?.pass_num ?? null)
      : null;
  const altPassTiming =
    altPassNum && Number.isFinite(altPassNum) && altPassNum > 0
      ? { [`ALT_JUDGE_PASS_${altPassNum}`]: timingEntry }
      : {};
  // Wave J (`v0.19.1`): preserve per-attempt `PANEL_RESERVE_SUB_TRY_<N>` timing keys across
  // checkpointed single-candidate reserve/alternate substitution steps.
  const reserveSubTryNum =
    current === 'PANEL_RESERVE_SUB'
      ? Math.max(
          cp.completed_stages.filter(s => s === 'PANEL_RESERVE_SUB').length,
          Object.keys(cp.stage_times || {}).filter(k => /^PANEL_RESERVE_SUB_TRY_\d+$/.test(k)).length,
        ) + 1
      : null;
  const reserveSubTiming =
    reserveSubTryNum && reserveSubTryNum > 0
      ? { [`PANEL_RESERVE_SUB_TRY_${reserveSubTryNum}`]: timingEntry }
      : {};
  // Wave J v3 (`WALL-14908 F2`): preserve per-attempt `ALT_ACCEPT_TRY_<N>` timing keys whenever
  // `stageAltAccept` yields back to `ALT_ACCEPT` on `step_deadline_exceeded`.
  const isAltAcceptSplitStep =
    current === 'ALT_ACCEPT' ||
    ((current === 'ALTERNATE_PASS_1' || current === 'ALTERNATE_PASS_2' || current === 'ALTERNATE_PASS_3') &&
      next.stage_cursor === 'ALT_ACCEPT');
  const altAcceptTryNum = isAltAcceptSplitStep
    ? Object.keys(cp.stage_times || {}).filter(k => /^ALT_ACCEPT_TRY_\d+$/.test(k)).length + 1
    : null;
  const altAcceptTiming =
    altAcceptTryNum && altAcceptTryNum > 0
      ? { [`ALT_ACCEPT_TRY_${altAcceptTryNum}`]: timingEntry }
      : {};
  // Wave BD (`v0.66.0`): preserve per-step `ENFORCERS_STEP_<N>` / `ALT_ENFORCE_STEP_<N>` timing keys
  // whenever `stageEnforcers` or `stageAltEnforce` checkpoints & yields under Vercel's 800s ceiling.
  const isEnfSplitStep =
    (current === 'ENFORCERS' && (Boolean(cp.enforcers_partial) || next.stage_cursor === 'ENFORCERS')) ||
    (current === 'ALT_ENFORCE' && (Boolean(cp.active_alt_pass?.enforcers_partial) || next.stage_cursor === 'ALT_ENFORCE'));
  const enfStepPrefix = current === 'ALT_ENFORCE' ? 'ALT_ENFORCE_STEP_' : 'ENFORCERS_STEP_';
  const enfStepNum = isEnfSplitStep
    ? Object.keys(cp.stage_times || {}).filter(k => k.startsWith(enfStepPrefix)).length + 1
    : null;
  const enfStepTiming =
    enfStepNum && enfStepNum > 0
      ? { [`${enfStepPrefix}${enfStepNum}`]: timingEntry }
      : {};
  // Wave BJ Hotfix 2 (`v0.73.2`): preserve `SENDBACK_REREAD_GATE_STEP_1` (E-RECON) and
  // `SENDBACK_REREAD_GATE_STEP_2` (E-OVERSIGHT-FINAL) so Step 2 never overwrites Step 1 timing.
  const isSrgSplitStep =
    current === 'SENDBACK_REREAD_GATE' &&
    (cp.wave_bj_phase === 'RECON_DONE' || next.stage_cursor === 'SENDBACK_REREAD_GATE');
  const srgStepNum = isSrgSplitStep
    ? Object.keys(cp.stage_times || {}).filter(k => k.startsWith('SENDBACK_REREAD_GATE_STEP_')).length + 1
    : null;
  const srgStepTiming =
    srgStepNum && srgStepNum > 0
      ? { [`SENDBACK_REREAD_GATE_STEP_${srgStepNum}`]: timingEntry }
      : {};
  // NEW-R84-4: preserve per-step timing AND accumulate total duration on any multi-step stage
  // (e.g. PANEL_P6_AUDIT per seat, PHASE2_READINGS_STEP1/2, PANEL_STEP2_RETRY) instead of overwriting.
  const prevStageTiming = cp.stage_times?.[current];
  // Where the step ran more than one stage, its own first stage has given its time already.
  const given = next.stage_times?.[current];
  const ownTiming = given && given !== prevStageTiming ? given : timingEntry;
  const mergedCurrentTiming = prevStageTiming
    ? {
        started_at: prevStageTiming.started_at,
        finished_at: ownTiming.finished_at,
        elapsed_ms: (prevStageTiming.elapsed_ms || 0) + ownTiming.elapsed_ms,
      }
    : ownTiming;
  const multiStepTiming: Record<string, { started_at: string; finished_at: string; elapsed_ms: number }> = {};
  if (!enfStepNum && !srgStepNum && (prevStageTiming || next.stage_cursor === current)) {
    const stepPrefix = `${current}_STEP_`;
    const existingSteps = Object.keys(cp.stage_times || {}).filter(k => k.startsWith(stepPrefix)).length;
    if (prevStageTiming && existingSteps === 0) {
      multiStepTiming[`${stepPrefix}1`] = prevStageTiming;
      multiStepTiming[`${stepPrefix}2`] = ownTiming;
    } else {
      multiStepTiming[`${stepPrefix}${existingSteps + 1}`] = ownTiming;
    }
  }
  const stamped: DebateCheckpoint = {
    ...next,
    completed_stages: [...cp.completed_stages, current, ...added(cp.completed_stages, next.completed_stages).filter(s => s !== current)],
    stage_times: {
      ...(cp.stage_times || {}),
      ...(next.stage_times || {}),
      [current]: mergedCurrentTiming,
      ...multiStepTiming,
      ...altPassTiming,
      ...reserveSubTiming,
      ...altAcceptTiming,
      ...enfStepTiming,
      ...srgStepTiming,
    },
    ...(!next.done && next.stage_cursor !== 'FAILED' && ((current !== 'PANEL_OVERRIDE_CHECK' && overrideChecksWait(next)) || approvedGroundWaits(next))
      ? { override_check_resume: next.stage_cursor, stage_cursor: 'PANEL_OVERRIDE_CHECK' as const }
      : {}),
  };
  if (next.cancelled || (await isRunCancelled(cp, transports))) {
    return {
      ...cp,
      call_costs: next.call_costs,
      done: true,
      cancelled: true,
      error: next.error || cp.error || 'cancelled by operator',
    };
  }
  if (
    stamped.stage_cursor === 'FAILED' &&
    !stamped.salvage_written &&
    POST_ROUND_STAGES.has(current)
  ) {
    const failMsg =
      stamped.error ||
      stamped.panel_meta?.panel_failed ||
      `${String(current)}: stage returned FAILED`;
    if (transports.db.recordDebateError && !stamped.flags.regrade_dry) {
      try {
        await transports.db.recordDebateError({
          workflow_id: 'debate-engine-ts',
          execution_id: stamped.run_token,
          engine: resolveStageErrorEngine(stamped, String(current)),
          node_name: String(current),
          error_message: failMsg,
          error_detail: null,
        });
      } catch (logErr) {
        console.error('[debate-engine-ts] recordDebateError failed:', logErr);
      }
    }
    const salvaged = await runFailureSalvage(stamped, failMsg, transports);
    if (transports.checkpoints) {
      await transports.checkpoints.save(salvaged.run_token, salvaged);
    }
    return salvaged;
  }
  if (transports.checkpoints) {
    await transports.checkpoints.save(stamped.run_token, stamped);
  }
  return stamped;
}

/**
 * Runs a debate checkpoint to completion (`DONE` or `FAILED`), bounded by `maxSteps`
 * to prevent infinite loops. Default `maxSteps = 50` covers granular `ROUND_D1..ROUND_C4`
 * plus full panel, curing, enforcers, send-back, alternates, appeal, and persistence.
 */
export async function runDebateToCompletion(
  initial: DebateCheckpoint,
  transports: OrchestratorTransports,
  maxSteps = 90,
): Promise<DebateCheckpoint> {
  let cp = initial;
  for (let i = 0; i < maxSteps && !cp.done; i++) {
    cp = await stepDebate(cp, transports);
  }
  return cp;
}
