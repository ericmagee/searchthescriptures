/**
 * One cost row for every model call that failed, for every provider (W1, Walls 19807 D, 19817 C 4; traps of AG, Wall 19816 D).
 * The transport tells each failed try to `onFailedTry`; the runner gives each step its own list, so nothing crosses from one
 * step to the next. At the end of the step, also when it fails or is stopped, each try that has no row yet gets one. Where the
 * provider sent its usage with the failure, the usual pricing applies; where it did not, no figure is guessed.
 */
import { extractCallCostEntry, toCallCostEntry, toFailedCallCostEntry } from './transports.ts';
import type { CallCostEntry, DebateCheckpoint, FailedTry, LlmCallRequest, OrchestratorTransports } from './types.ts';

/** Refused by the engine itself: nothing was sent to the provider. */
const NOT_SENT = /step_deadline_exceeded before attempt|No live endpoint configured/i;

interface StepTry {
  req: LlmCallRequest;
  error: string;
  elapsed_ms: number;
  json?: Record<string, unknown>;
  /** Asked again after it by the transport; the caller never saw it. */
  retried: boolean;
}

export interface StepCalls {
  failed: StepTry[];
  answered: CallCostEntry[];
}

export function withStepCalls(transports: OrchestratorTransports): { transports: OrchestratorTransports; calls: StepCalls } {
  const calls: StepCalls = { failed: [], answered: [] };
  const llm = transports.llm;
  if (!llm) return { transports, calls };
  const call = async (req: LlmCallRequest) => {
    const tries: FailedTry[] = [];
    const keep = (list: FailedTry[]) => {
      for (const t of list) calls.failed.push({ req, error: t.error, elapsed_ms: t.elapsed_ms, json: t.json, retried: t.retried === true });
    };
    const t0 = Date.now();
    try {
      const res = await llm.call({ ...req, onFailedTry: t => tries.push(t) });
      // A try that was not asked again and yet did not end the call stands in the answer's own usage (the parts of a long answer).
      keep(tries.filter(t => t.retried));
      calls.answered.push(toCallCostEntry(req.stage, req.seat, req.model, res ?? {}));
      return res;
    } catch (err) {
      const error = err instanceof Error ? err.message : String(err);
      if (!tries.some(t => !t.retried) && !NOT_SENT.test(error)) tries.push({ error, elapsed_ms: Date.now() - t0 });
      keep(tries);
      throw err;
    }
  };
  return { transports: { ...transports, llm: Object.assign(Object.create(Object.getPrototypeOf(llm)), llm, { call }) }, calls };
}

const keyOf = (c: CallCostEntry): string => `${c.n || c.stage}|${c.seat}|${c.m || c.model}`;
const isFailed = (c: CallCostEntry): boolean => c.priced === false;

function rowOf(t: StepTry): CallCostEntry {
  const bare = toFailedCallCostEntry(t.req.stage, t.req.seat, t.req.model, t.elapsed_ms, t.retried ? `asked again after: ${t.error}` : t.error);
  const read = t.json ? extractCallCostEntry(t.req.fam, t.req, t.json) : null;
  const hasUsage = Boolean(
    read &&
      ((read.i || 0) + (read.o || 0) + (read.cr || 0) + (read.w5 || 0) + (read.w1 || 0) + (read.reasoning_tokens || 0) > 0 ||
        (typeof read.cost_usd === 'number' && read.cost_usd > 0) ||
        (typeof read.b === 'number' && read.b > 0)),
  );
  if (!read || !hasUsage) return bare;
  return { ...read, elapsed_ms: bare.elapsed_ms, finish_reason: bare.finish_reason, error: bare.error };
}

/**
 * The cost rows of `after`, with a row for each failed try of the step that has none. `before` are the rows at the start of
 * the step. A step that threw also lost the rows of the calls that were answered in it: `threw` puts them back.
 */
export function withFailedTryRows(before: CallCostEntry[] | undefined, after: CallCostEntry[] | undefined, calls: StepCalls, threw = false): CallCostEntry[] {
  const rows = [...(after || [])];
  if (threw && calls.answered.length > 0) {
    // Guard against a stage mutating cp.call_costs in place before throwing (or paidBefore(err) carrying
    // stage-formatted answered rows alongside withStepCalls): match counts by stage|seat|model (keyOf).
    const beforeAns = new Map<string, number>();
    for (const r of before || []) if (!isFailed(r)) beforeAns.set(keyOf(r), (beforeAns.get(keyOf(r)) ?? 0) + 1);
    const addedAns = new Map<string, number>();
    for (const r of rows) {
      if (isFailed(r)) continue;
      const k = keyOf(r);
      const bCount = beforeAns.get(k) ?? 0;
      if (bCount > 0) beforeAns.set(k, bCount - 1);
      else addedAns.set(k, (addedAns.get(k) ?? 0) + 1);
    }
    for (const a of calls.answered) {
      const k = keyOf(a);
      const present = addedAns.get(k) ?? 0;
      if (present > 0) addedAns.set(k, present - 1);
      else rows.push(a);
    }
  }
  if (calls.failed.length === 0) return rows;
  // Only the rows of this step can stand for its tries. They are told apart by what they hold, since a stage may copy them.
  const old = new Map<string, number>();
  for (const r of before || []) if (isFailed(r)) old.set(JSON.stringify(r), (old.get(JSON.stringify(r)) ?? 0) + 1);
  const isOld = (r: CallCostEntry): boolean => {
    const n = old.get(JSON.stringify(r)) ?? 0;
    if (n > 0) old.set(JSON.stringify(r), n - 1);
    return n > 0;
  };
  const open = rows.map((r, i) => ({ r, i })).filter(x => isFailed(x.r) && !isOld(x.r));
  const take = (test: (r: CallCostEntry) => boolean): number => {
    const at = open.findIndex(x => test(x.r));
    return at < 0 ? -1 : open.splice(at, 1)[0].i;
  };
  const ends = calls.failed.filter(t => !t.retried);
  const left: StepTry[] = [];
  const fill = (t: StepTry, i: number) => {
    const row = rowOf(t);
    // The row the stage wrote stays; only the usage that the provider sent is put into it.
    if (row.priced !== false) rows[i] = { ...row, stage: rows[i].stage, seat: rows[i].seat, n: rows[i].n || row.n };
  };
  for (const t of ends) {
    const i = take(r => keyOf(r) === keyOf(rowOf(t)));
    if (i < 0) left.push(t);
    else fill(t, i);
  }
  for (const t of left) {
    // A stage may name its row in its own way: the same model and the same words of the provider.
    const words = t.error.replace(/\s+/g, ' ').trim().slice(0, 60);
    const i = take(r => (r.m || r.model) === t.req.model && words.length > 0 && String(r.error || '').includes(words));
    if (i < 0) rows.push({ ...rowOf(t), failed_try: true });
    else fill(t, i);
  }
  for (const t of calls.failed) if (t.retried) rows.push({ ...rowOf(t), failed_try: true });
  return rows;
}

export const withRowsOf = (before: DebateCheckpoint, after: DebateCheckpoint, calls: StepCalls, threw = false): DebateCheckpoint =>
  calls.failed.length > 0 || (threw && calls.answered.length > 0)
    ? { ...after, call_costs: withFailedTryRows(before.call_costs, after.call_costs, calls, threw) }
    : after;
