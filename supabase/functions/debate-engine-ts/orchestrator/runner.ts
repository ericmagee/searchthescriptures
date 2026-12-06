import {
  DEFAULT_REV45_FLAGS,
  stageAcceptPosture,
  stageGuardOrRegradeLoad,
  stageInitSeats,
  stagePreChecks,
  stageResolveSeats,
} from './stages_intake.ts';
import {
  stageAlternatePass1,
  stageAlternatePass2,
  stageEnforcers,
  stageFactualAppeal,
  stageJudgeContradiction,
  stagePanelBuild,
  stagePanelCuring,
  stagePanelJudging,
  stageQrRound,
  stageScorePanel,
  stageSendbackRereadGate,
} from './stages_panel.ts';
import { runFailureSalvage, stageEarlySave, stagePersistAndDrive } from './stages_persist.ts';
import {
  stageGrounding,
  stagePrePanelEnforcers,
  stageRoundsD1C4,
  stageSynthesis,
} from './stages_rounds.ts';
import {
  ORCHESTRATOR_SCHEMA_VERSION,
  type DebateCheckpoint,
  type DebateRequestInput,
  type OrchestratorTransports,
  type StageId,
} from './types.ts';

const POST_ROUND_STAGES = new Set<StageId>([
  'ROUNDS_D1_C4',
  'SYNTHESIS',
  'GROUNDING',
  'PRE_PANEL_ENFORCERS',
  'EARLY_SAVE',
  'PANEL_BUILD',
  'QR_ROUND',
  'PANEL_JUDGING',
  'PANEL_CURING',
  'ENFORCERS',
  'SENDBACK_REREAD_GATE',
  'ALTERNATE_PASS_1',
  'ALTERNATE_PASS_2',
  'JUDGE_CONTRADICTION',
  'FACTUAL_APPEAL',
  'SCORE_PANEL',
  'PERSIST_AND_DRIVE',
]);

/**
 * Creates a fresh JSON-serializable `DebateCheckpoint` at `INIT_SEATS`.
 */
export function createInitialCheckpoint(request: DebateRequestInput): DebateCheckpoint {
  const tok =
    request.run_token ||
    `ODV1-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  return {
    schema_version: ORCHESTRATOR_SCHEMA_VERSION,
    run_token: tok,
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
    posture_accepted: {},
    seats: null,
    arsenal: null,
    rounds: {},
    round_records: [],
    verse_sheets: {},
    synthesis: null,
    grounding_summary: null,
    close_enforcer: null,
    assume_check: null,
    panel_prompts: [],
    qr_result: null,
    panel_judgments: [],
    panel_substitution: null,
    alt1_judgments: [],
    alt2_judgments: [],
    enforcer_log: [],
    sendback_summary: null,
    contradiction_checked: false,
    factual_appeal_results: [],
    score_result: null,
    call_costs: [],
    debate_id: null,
    save_failed: false,
    drive_file_id: null,
    drive_file_name: null,
    salvage_written: false,
    done: false,
    error: null,
  };
}

/**
 * Advances the debate state machine by exactly ONE stage and optionally persists
 * the updated `DebateCheckpoint` via `transports.checkpoints`.
 * Works identically in long-lived worker loops and resumable Edge Function invocations.
 */
export async function stepDebate(
  cp: DebateCheckpoint,
  transports: OrchestratorTransports,
): Promise<DebateCheckpoint> {
  if (cp.done || cp.stage_cursor === 'DONE' || cp.stage_cursor === 'FAILED') {
    return cp;
  }
  const current = cp.stage_cursor;
  let next: DebateCheckpoint;

  try {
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
      case 'ROUNDS_D1_C4':
        next = await stageRoundsD1C4(cp, transports);
        break;
      case 'SYNTHESIS':
        next = await stageSynthesis(cp, transports);
        break;
      case 'GROUNDING':
        next = stageGrounding(cp);
        break;
      case 'PRE_PANEL_ENFORCERS':
        next = await stagePrePanelEnforcers(cp, transports);
        break;
      case 'EARLY_SAVE':
        next = await stageEarlySave(cp, transports);
        break;
      case 'PANEL_BUILD':
        next = stagePanelBuild(cp);
        break;
      case 'QR_ROUND':
        next = stageQrRound(cp);
        break;
      case 'PANEL_JUDGING':
        next = await stagePanelJudging(cp, transports);
        break;
      case 'PANEL_CURING':
        next = await stagePanelCuring(cp, transports);
        break;
      case 'ENFORCERS':
        next = stageEnforcers(cp);
        break;
      case 'SENDBACK_REREAD_GATE':
        next = stageSendbackRereadGate(cp);
        break;
      case 'ALTERNATE_PASS_1':
        next = await stageAlternatePass1(cp, transports);
        break;
      case 'ALTERNATE_PASS_2':
        next = await stageAlternatePass2(cp, transports);
        break;
      case 'JUDGE_CONTRADICTION':
        next = stageJudgeContradiction(cp);
        break;
      case 'FACTUAL_APPEAL':
        next = await stageFactualAppeal(cp, transports);
        break;
      case 'SCORE_PANEL':
        next = stageScorePanel(cp);
        break;
      case 'PERSIST_AND_DRIVE':
        next = await stagePersistAndDrive(cp, transports);
        break;
      default:
        throw new Error(`Unsupported stage_cursor: ${String(current)}`);
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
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

  const stamped: DebateCheckpoint = {
    ...next,
    completed_stages: [...cp.completed_stages, current],
  };
  if (transports.checkpoints) {
    await transports.checkpoints.save(stamped.run_token, stamped);
  }
  return stamped;
}

/**
 * Runs a debate checkpoint to completion (`DONE` or `FAILED`), bounded by `maxSteps`
 * to prevent infinite loops.
 */
export async function runDebateToCompletion(
  initial: DebateCheckpoint,
  transports: OrchestratorTransports,
  maxSteps = 40,
): Promise<DebateCheckpoint> {
  let cp = initial;
  for (let i = 0; i < maxSteps && !cp.done; i++) {
    cp = await stepDebate(cp, transports);
  }
  return cp;
}
