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
  /** The stage of each of them. */
  lostIn: string[];
  /** Whether the end of the step took a call. */
  cut: boolean;
  /** Resolves when no call is out any more. */
  over: () => Promise<void>;
}

export function watchCalls(transports: OrchestratorTransports, stepDeadlineMs?: number): WatchedCalls {
  const out = new Set<Promise<unknown>>();
  const over = async (): Promise<void> => {
    while (out.size > 0) {
      await Promise.allSettled(out);
      // What waited for a call may send the next one at once.
      await new Promise(done => setTimeout(done, 0));
    }
  };
  const w: WatchedCalls = { transports, paid: [], lost: 0, lostIn: [], cut: false, over };
  const losing = (stage: string): void => {
    w.lost++;
    w.lostIn.push(stage);
  };
  if (!transports?.llm) return w;
  const send = async (req: LlmCallRequest): Promise<LlmCallResponse> => {
    const t0 = Date.now();
    const ends = Math.min(req.stepDeadlineMs ?? Infinity, stepDeadlineMs ?? Infinity);
    try {
      const res = await transports.llm.call(Number.isFinite(ends) ? { ...req, stepDeadlineMs: ends } : req);
      w.paid.push(toCallCostEntry(req.stage, req.seat, req.model, res));
      if (/^(?:length|max_tokens)$/i.test(String(res.finish_reason ?? res.normalized_finish_reason ?? ''))) losing(req.stage);
      return res;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      losing(req.stage);
      if (/step_deadline_exceeded/.test(msg) || Date.now() >= ends) w.cut = true;
      w.paid.push(toFailedCallCostEntry(req.stage, req.seat, req.model, Date.now() - t0, msg));
      throw err;
    }
  };
  const call = (req: LlmCallRequest): Promise<LlmCallResponse> => {
    const sent = send(req);
    out.add(sent);
    const ended = (): boolean => out.delete(sent);
    sent.then(ended, ended);
    return sent;
  };
  w.transports = { ...transports, llm: { call } };
  return w;
}

/** The same work; where it throws, its calls that are still out are waited for, so that each leaves its cost row (Wall 19471). */
export const toItsEnd = <T>(work: Promise<T>, calls: WatchedCalls): Promise<T> =>
  work.catch(async err => {
    await calls.over();
    throw err;
  });

/** The cost rows that a step had paid for when it threw. */
export const paidBefore = (err: unknown): CallCostEntry[] => (err as { paid?: CallCostEntry[] } | null)?.paid ?? [];

/** The same error, with the cost rows of the calls made until then. */
export function withPaid(err: unknown, paid: CallCostEntry[]): Error {
  const e = err instanceof Error ? err : new Error(String(err));
  return Object.assign(e, { paid: [...paidBefore(e), ...paid] });
}

/**
 * Two pieces of work at one time. Where one throws, the other is waited for, and the cost rows of both go with the error.
 * `paidByFirst` gives the rows of `first` that its own error does not carry; `ended` is its result, where it has one.
 */
export async function sideBySide<A, B>(
  first: Promise<A>,
  second: Promise<B>,
  paidByFirst: (ended?: A) => CallCostEntry[],
  paidBySecond: () => CallCostEntry[],
): Promise<[A, B]> {
  const [a, b] = await Promise.allSettled([first, second]);
  if (a.status === 'rejected') throw withPaid(a.reason, [...paidByFirst(), ...paidBySecond()]);
  if (b.status === 'rejected') throw withPaid(b.reason, [...paidByFirst(a.value), ...paidBySecond()]);
  return [a.value, b.value];
}
