/**
 * A judge that is asked in parts (Wall 18565 R6, marked YES by every seat) is sent a long list of its open items a few
 * at a time, in one conversation, with the same words as before. Every other judge gets the list whole, in one request.
 */
import { judgeSheetInPartsEnabled, sheetInPartsForModel } from '../core/sheet_parts.ts';
import { toCallCostEntry, toFailedCallCostEntry } from './transports.ts';
import type { CallCostEntry, LlmCallRequest, LlmTransport } from './types.ts';

/**
 * Measured on the two test debates of 12-24 and 12-25: Terra 6.1 stops at about 5,000 tokens of answer whatever is
 * asked, one answer with its four layers takes about 400, and of 34 violations sent at once it answered 4.
 */
export const ITEMS_PER_REQUEST = 8;
/** The model measured so; every other judge is asked for its answers as before. */
const ANSWERS_IN_PARTS = 'gpt-6.1-terra';
const PART_TIME_MS = 90_000;

type Turn = { role: string; content: string };

/** The items in groups; those of one line stay together. */
export function inParts<T>(items: T[], model: string, keyOf: (item: T) => string): T[][] {
  if (items.length <= ITEMS_PER_REQUEST || !judgeSheetInPartsEnabled() || !model.toLowerCase().includes(ANSWERS_IN_PARTS) || !sheetInPartsForModel(model)) return [items];
  const parts: T[][] = [];
  for (const item of items) {
    const last = parts[parts.length - 1];
    const sameLine = last && keyOf(last[last.length - 1]) === keyOf(item);
    if (last && (last.length < ITEMS_PER_REQUEST || sameLine)) last.push(item);
    else parts.push([item]);
  }
  return parts;
}

/** The replies as one: the lists of each, one after the other. One reply stays as it was given. */
export function joinReplies(texts: string[], parse: (text: string) => Record<string, unknown> | null): string {
  if (texts.length < 2) return texts[0] ?? '';
  const out: Record<string, unknown> = {};
  for (const text of texts) {
    for (const [k, v] of Object.entries(parse(text) || {})) {
      out[k] = Array.isArray(v) && Array.isArray(out[k]) ? [...(out[k] as unknown[]), ...v] : (out[k] ?? v);
    }
  }
  // One entry for each place of the statement, the last one given, as in a single reply.
  if (Array.isArray(out.statement)) {
    const place = (e: { side?: unknown; point?: unknown } | null) => `${e?.side}|${e?.point}`;
    out.statement = [...new Map(out.statement.map(e => [place(e), e])).values()];
  }
  return JSON.stringify(out);
}

/**
 * Asks part by part. A part that fails is asked once more; if it fails again, or no time is left, the rest is not asked:
 * `error` says why, `answered` holds the items of the parts that came back, and nothing is charged for the others.
 * With one part the call is made as before and its error is thrown.
 */
export async function callInParts<T>(p: {
  llm: LlmTransport;
  req: Omit<LlmCallRequest, 'messages'>;
  base: Turn[];
  parts: T[][];
  promptOf: (items: T[]) => string;
  parse: (text: string) => Record<string, unknown> | null;
  costs: CallCostEntry[];
}): Promise<{ text: string; turns: Turn[]; answered: T[]; error: string | null }> {
  const { req, costs, parts } = p;
  const turns: Turn[] = [];
  const texts: string[] = [];
  const answered: T[] = [];
  const done = (error: string | null) => ({ text: joinReplies(texts, p.parse), turns, answered, error });
  for (const [i, items] of parts.entries()) {
    const ask: Turn = { role: 'user', content: p.promptOf(items) };
    const stage = parts.length > 1 ? `${req.stage}_PART${i + 1}` : req.stage;
    for (let attempt = 1; ; attempt++) {
      if (parts.length > 1 && i > 0 && req.stepDeadlineMs && Date.now() > req.stepDeadlineMs - PART_TIME_MS) {
        return done('no time was left in the step');
      }
      const at = Date.now();
      try {
        const res = await p.llm.call({ ...req, stage, messages: [...p.base, ...turns, ask] } as LlmCallRequest);
        costs.push(toCallCostEntry(stage, req.seat, req.model, res));
        const text = String(res.text || '');
        if (parts.length > 1 && !p.parse(text) && attempt === 1) continue;
        if (text.trim()) {
          turns.push(ask, { role: 'assistant', content: text });
          texts.push(text);
        }
        answered.push(...items);
        break;
      } catch (err) {
        if (parts.length === 1) throw err;
        const why = err instanceof Error ? err.message : String(err);
        costs.push(toFailedCallCostEntry(stage, req.seat, req.model, Date.now() - at, why));
        if (attempt === 2) return done(why);
      }
    }
  }
  return done(null);
}
