/**
 * Calls of a piece of work that runs beside another (Wall 19300, 19301 B): every call ends with the step, every paid call
 * leaves a cost row, also where the work throws or its result is thrown away, and a call that was lost or cut is known.
 */
import { toCallCostEntry, toFailedCallCostEntry } from './transports.ts';
import type { CallCostEntry, LlmCallRequest, LlmCallResponse, OrchestratorTransports } from './types.ts';

export interface WatchedCalls {
  transports: OrchestratorTransports;
  /** One cost row for each call made. */
  paid: CallCostEntry[];
  /** Calls that threw, and replies cut short at their limit of tokens. */
  lost: number;
  /** Whether the end of the step took a call. */
  cut: boolean;
}

export function watchCalls(transports: OrchestratorTransports, stepDeadlineMs?: number): WatchedCalls {
  const w: WatchedCalls = { transports, paid: [], lost: 0, cut: false };
  if (!transports?.llm) return w;
  const call = async (req: LlmCallRequest): Promise<LlmCallResponse> => {
    const t0 = Date.now();
    const ends = Math.min(req.stepDeadlineMs ?? Infinity, stepDeadlineMs ?? Infinity);
    try {
      const res = await transports.llm.call(Number.isFinite(ends) ? { ...req, stepDeadlineMs: ends } : req);
      w.paid.push(toCallCostEntry(req.stage, req.seat, req.model, res));
      if (/^(?:length|max_tokens)$/i.test(String(res.finish_reason ?? res.normalized_finish_reason ?? ''))) w.lost++;
      return res;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      w.lost++;
      if (/step_deadline_exceeded/.test(msg) || Date.now() >= ends) w.cut = true;
      w.paid.push(toFailedCallCostEntry(req.stage, req.seat, req.model, Date.now() - t0, msg));
      throw err;
    }
  };
  w.transports = { ...transports, llm: { call } };
  return w;
}

/** The cost rows that a step had paid for when it threw. */
export const paidBefore = (err: unknown): CallCostEntry[] => (err as { paid?: CallCostEntry[] } | null)?.paid ?? [];

/** The same error, with the cost rows of the calls made until then. */
export function withPaid(err: unknown, paid: CallCostEntry[]): Error {
  const e = err instanceof Error ? err : new Error(String(err));
  return Object.assign(e, { paid: [...paidBefore(e), ...paid] });
}

/** Two pieces of work at one time. Where `first` throws, `second` is waited for and its cost rows go with the error. */
export async function sideBySide<A, B>(first: Promise<A>, second: Promise<B>, paidBySecond: () => CallCostEntry[]): Promise<[A, B]> {
  const [a, b] = await Promise.allSettled([first, second]);
  if (a.status === 'rejected') throw withPaid(a.reason, paidBySecond());
  if (b.status === 'rejected') throw b.reason;
  return [a.value, b.value];
}
