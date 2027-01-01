/**
 * The last dashboard reading beside the steps between the last close and the panel (list Wall 19248 A 5, guards 19262 B
 * and 19263). The reading of the four rounds needs nothing that those steps write, and they need nothing of it.
 */
import { resolveBadTestimonyDashboardConfig } from '../core/bad_testimony_dashboard.ts';
import { added, changesOf, lastReadingAfterCloseEnabled, withChanges } from '../core/side_by_side.ts';
import { rowsFromRoundsAlone } from '../core/two_part_fact.ts';
import { withdrawnStepEnabled } from '../core/withdrawn_step.ts';
import type { DebateCheckpoint, OrchestratorTransports, StageId } from './types.ts';
import { sideBySide, toItsEnd, watchCalls, withPaid } from './watched_calls.ts';

export type StageRun = (cp: DebateCheckpoint, transports: OrchestratorTransports, stepDeadlineMs?: number) => Promise<DebateCheckpoint>;
type Runs = Partial<Record<StageId, StageRun>>;
type Times = NonNullable<DebateCheckpoint['stage_times']>;
/** One step that both chains share: its begin, what has ended in it, and whether anything stops it. */
interface Step {
  startMs: number;
  times: Times;
  stopped: () => Promise<boolean>;
  failed: boolean;
}

/** No further stage of either chain starts later than this after the start of the step; the longest stored one took 263 s. */
export const LAST_STAGE_START_MS = 300_000;
/** The time of both chains, counted from the start of the step. Every call of either ends with it. */
const STEP_BUDGET_MS = 700_000;
const READING: StageId = 'BAD_TESTIMONY_DASHBOARD';
/** The reading of the steps taken back has a step of its own: behind the reading of Round 4 it ran out of time (Wall 21580). */
const beginsAStep = (cp: DebateCheckpoint): boolean =>
  cp.stage_cursor === 'BAD_TESTIMONY_DASHBOARD_STEP2' &&
  (withdrawnStepEnabled() ||
    Boolean(cp.bad_testimony_dashboard?.order7_beside?.order7Sort.quoted_rows_missing_sides?.length) ||
    rowsFromRoundsAlone(cp.bad_testimony_dashboard?.order7_beside?.order7Sort.facts || [])) &&
  cp.bad_testimony_dashboard?.phase2_pending_step?.after_round === 4;

/**
 * Only with the assumption check of Round 3 kept, and on no regrade: else the reading waits for that check, as before.
 * A reading once begun is brought to its end, also where the switch is turned off meanwhile.
 */
export function lastReadingRunsBeside(cp: DebateCheckpoint, checks: Runs): boolean {
  const cfg = resolveBadTestimonyDashboardConfig(cp.request?.bad_testimony_dashboard);
  return (
    Boolean(checks[cp.stage_cursor]) &&
    (Boolean(cp.early_last_reading) || (lastReadingAfterCloseEnabled() && cp.stage_cursor === 'SYNTHESIS')) &&
    cfg.enabled && cfg.readingsEnabled &&
    Boolean(cp.assume_check && !cp.assume_check.skipped) &&
    !cp.flags.regrade
  );
}

/**
 * One chain, stage after stage, while there is room and the debate is not stopped. A later stage that throws, or that
 * the end of the step cut short, is left for the next step, where it has the whole time; its paid calls keep their rows.
 */
async function runChain(from: DebateCheckpoint, stages: Runs, transports: OrchestratorTransports, step: Step, firstThrows: boolean): Promise<DebateCheckpoint> {
  let cp = from;
  for (let n = 0; stages[cp.stage_cursor]; n++) {
    if (n > 0 && (step.failed || beginsAStep(cp) || Date.now() - step.startMs >= LAST_STAGE_START_MS || (await step.stopped()))) break;
    const [stage, t0] = [cp.stage_cursor, Date.now()];
    const deadlineMs = step.startMs + STEP_BUDGET_MS;
    const calls = watchCalls(transports, deadlineMs);
    const left = (): DebateCheckpoint => ({ ...cp, call_costs: [...cp.call_costs, ...calls.paid] });
    try {
      const next = await toItsEnd(stages[stage]!(cp, calls.transports, deadlineMs), calls);
      if (n > 0 && calls.cut) return left();
      cp = next;
    } catch (err) {
      if (n > 0 || !firstThrows) return left();
      step.failed = true;
      throw withPaid(err, calls.paid);
    }
    step.times[stage] = { started_at: new Date(t0).toISOString(), finished_at: new Date().toISOString(), elapsed_ms: Date.now() - t0 };
  }
  return cp;
}

/**
 * Both chains from the last close on. The cost rows of the reading are kept at once; the rest of it is held apart
 * until the other steps have ended, and is then added as if it had begun there. What it has not finished by then goes on
 * at its own place. A forfeit throws it away. `stopped` says whether the operator has stopped the debate.
 */
export async function stageAfterCloses(
  cp: DebateCheckpoint,
  transports: OrchestratorTransports,
  checks: Runs,
  reading: Runs,
  stopped: () => Promise<boolean> = async () => false,
): Promise<DebateCheckpoint> {
  const step: Step = { startMs: Date.now(), times: {}, stopped, failed: false };
  const { early_last_reading: held, ...base } = cp;
  const begun = { ...withChanges(base, held?.changes || {}), stage_cursor: held?.cursor || READING } as DebateCheckpoint;
  let read = begun;
  const [ended] = await sideBySide(
    runChain(base, checks, transports, step, true),
    runChain(begun, reading, transports, step, false).then(r => (read = r)),
    done => added(base.call_costs, done?.call_costs),
    () => added(begun.call_costs, read.call_costs),
  );
  const both: DebateCheckpoint = {
    ...ended,
    call_costs: [...ended.call_costs, ...added(begun.call_costs, read.call_costs)],
    stage_times: { ...ended.stage_times, ...step.times },
    completed_stages: [...(ended.completed_stages || []), ...(Object.keys(step.times) as StageId[])],
  };
  const changes = changesOf(base, read, ['call_costs', 'stage_cursor']);
  if (checks[ended.stage_cursor]) return { ...both, early_last_reading: { cursor: read.stage_cursor, changes } };
  return ended.stage_cursor === READING ? { ...withChanges(both, changes), stage_cursor: read.stage_cursor } : both;
}
