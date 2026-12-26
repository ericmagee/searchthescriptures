/**
 * The last dashboard reading beside the steps between the last close and the panel (list Wall 19248 A 5, guards 19262 B
 * and 19263). The reading of the four rounds needs nothing that those steps write, and they need nothing of it.
 */
import { resolveBadTestimonyDashboardConfig } from '../core/bad_testimony_dashboard.ts';
import { added, changesOf, lastReadingAfterCloseEnabled, withChanges } from '../core/side_by_side.ts';
import type { DebateCheckpoint, StageId } from './types.ts';

export type StageRun = (cp: DebateCheckpoint, stepDeadlineMs?: number) => Promise<DebateCheckpoint>;
type Times = NonNullable<DebateCheckpoint['stage_times']>;
type Runs = Partial<Record<StageId, StageRun>>;

/** No further stage of either chain starts later than this after the start of the step; the longest stored one took 263 s. */
export const LAST_STAGE_START_MS = 300_000;
/** The time of a dashboard step, counted from the start of the step both chains run in. */
const READING_BUDGET_MS = 700_000;
const READING: StageId = 'BAD_TESTIMONY_DASHBOARD';

/** Only with the assumption check of Round 3 kept, and on no regrade: else the reading waits for that check, as before. */
export function lastReadingRunsBeside(cp: DebateCheckpoint, checks: Runs): boolean {
  const cfg = resolveBadTestimonyDashboardConfig(cp.request?.bad_testimony_dashboard);
  return (
    lastReadingAfterCloseEnabled() &&
    Boolean(checks[cp.stage_cursor]) &&
    (cp.stage_cursor === 'SYNTHESIS' || Boolean(cp.early_last_reading)) &&
    cfg.enabled && cfg.readingsEnabled &&
    Boolean(cp.assume_check && !cp.assume_check.skipped) &&
    !cp.flags.regrade
  );
}

/** One chain, stage after stage, while there is room. A later stage that throws is left for the next step. */
async function runChain(from: DebateCheckpoint, stages: Runs, startMs: number, times: Times, firstThrows: boolean): Promise<DebateCheckpoint> {
  let cp = from;
  for (let n = 0; stages[cp.stage_cursor] && (n === 0 || Date.now() - startMs < LAST_STAGE_START_MS); n++) {
    const [stage, t0] = [cp.stage_cursor, Date.now()];
    try {
      cp = await stages[stage]!(cp, startMs + READING_BUDGET_MS);
    } catch (err) {
      if (n === 0 && firstThrows) throw err;
      return cp;
    }
    times[stage] = { started_at: new Date(t0).toISOString(), finished_at: new Date().toISOString(), elapsed_ms: Date.now() - t0 };
  }
  return cp;
}

/**
 * Both chains from the last close on. The cost rows of the reading are kept at once; the rest of it is held apart
 * until the other steps have ended, and is then added as if it had begun there. What it has not finished by then goes on
 * at its own place. A forfeit throws it away.
 */
export async function stageAfterCloses(cp: DebateCheckpoint, checks: Runs, reading: Runs): Promise<DebateCheckpoint> {
  const startMs = Date.now();
  const times: Times = {};
  const { early_last_reading: held, ...base } = cp;
  const begun = { ...withChanges(base, held?.changes || {}), stage_cursor: held?.cursor || READING } as DebateCheckpoint;
  const [ended, read] = await Promise.all([
    runChain(base, checks, startMs, times, true),
    runChain(begun, reading, startMs, times, false),
  ]);
  const both: DebateCheckpoint = {
    ...ended,
    call_costs: [...ended.call_costs, ...added(begun.call_costs, read.call_costs)],
    stage_times: { ...ended.stage_times, ...times },
  };
  const changes = changesOf(base, read, ['call_costs', 'stage_cursor']);
  if (checks[ended.stage_cursor]) return { ...both, early_last_reading: { cursor: read.stage_cursor, changes } };
  return ended.stage_cursor === READING ? { ...withChanges(both, changes), stage_cursor: read.stage_cursor } : both;
}
