/**
 * A statement for every decision (his words, 12-25, 16:27, 16:32 and 16:56 CST; words settled at Walls 19207 B, 19208 B
 * and C, 19209). The model that decides writes, beside its layers, how the words and rows in them lead to the decision.
 * No second model approves it (his ruling, 17:19 CST 12-25, Wall 19213). Code checks only that the field is there and
 * holds more than one word. In code the statement travels inside the layers of its decision.
 */
import { withTestField } from './break_words.ts';
import { withOpenWords } from './open_words_page.ts';
import { type EndsOn, withBreakRows, withMissGround } from './miss_ground_field.ts';

type Env = Record<string, string | undefined>;

export function decisionStatementsEnabled(env?: Env): boolean {
  const e = env ?? ((globalThis as { process?: { env?: Env } }).process?.env || {});
  return /^(?:1|true|yes|on)$/i.test(String(e.DECISION_STATEMENTS_ENABLED ?? '').trim());
}

export const JUDGE_STATEMENT_RULE =
  'A STATEMENT FOR EVERY DECISION. Each entry of `links`, `answer_checks`, `concede_answers` and `statement_answers` holds `statement`, after its `layers`: how the words and rows in those layers lead to this decision. It rests on them and on nothing else. The grade said again is not a statement. A collision has its `reason`, which is its statement; so has a link that gives a `reason`.';
export const RESULT_STATEMENT_RULE =
  '`result_statement`: for each side, by the grades you gave: which of its links stand and which do not, its keystone first, and the rows and words, from the layers you gave, that decided it. It changes no grade.';
export const READER_STATEMENT_RULE =
  '`statement`, after `layers`: how the words and rows in those layers lead to this decision. It rests on them and on nothing else. The answer said again is not a statement.';
export const RESULT_STATEMENT_AGAIN = 'If you change any grade in this reply, give `result_statement` once more in it.';

export const STATEMENT_FORM = '"statement":"..."';
export const RESULT_STATEMENT_FORM = '"result_statement":"..."';

/** The words of a statement, or nothing where the field is blank or holds one word. */
export function statementText(v: unknown): string | undefined {
  const s = typeof v === 'string' ? v.trim() : '';
  return /\s/.test(s) ? s : undefined;
}

/** The statement of one entry: beside its layers, or inside them where the model put it there. */
export function statementOf(item: unknown): string | undefined {
  if (!item || typeof item !== 'object' || Array.isArray(item)) return undefined;
  const it = item as Record<string, unknown>;
  const ly = it.layers && typeof it.layers === 'object' && !Array.isArray(it.layers) ? (it.layers as Record<string, unknown>) : null;
  return statementText(it.statement) ?? statementText(ly?.statement);
}

/** The layers of one entry with its statement in them. Unchanged while the switch is off or no statement is given. `on`: for an entry that may hold the ground of its grade, or the rows of its break. */
export function withStatementOf<T extends { statement?: string }>(layers: T | undefined, item: unknown, on: EndsOn = {}): T | undefined {
  const statement = decisionStatementsEnabled() ? statementOf(item) : undefined;
  return withOpenWords(withBreakRows(withMissGround(statement ? ({ ...(layers || {}), statement } as T) : layers, item, on), item, on.grade), item, on.grade);
}

/** The layers of a reply in Reconsideration with the ground of its grade, or the rows of its break, read by `on`; the "statement" goes with them where the reply keeps one. */
export const layersOfReply = <T extends { statement?: string }>(layers: T | undefined, reply: unknown, on: EndsOn, keepsStatement: boolean): T | undefined =>
  keepsStatement ? withStatementOf(layers, reply, on) : withOpenWords(withBreakRows(withMissGround(layers, reply, on), reply, on.grade), reply, on.grade);

/** `result_statement` as given: one text, or one text for each side. */
export function resultStatementOf(obj: unknown): string | undefined {
  if (!decisionStatementsEnabled() || !obj || typeof obj !== 'object') return undefined;
  const v = (obj as Record<string, unknown>).result_statement;
  if (v && typeof v === 'object') {
    const parts = Object.entries(v as Record<string, unknown>).filter(([, x]) => typeof x === 'string' && x.trim());
    return statementText(parts.map(([k, x]) => (Array.isArray(v) ? String(x).trim() : `${k}: ${String(x).trim()}`)).join(' '));
  }
  return statementText(v);
}

/** Whether a statement of the result speaks of both sides, by name or by their links. */
export const namesBothSides = (statement: string | undefined): boolean =>
  /\bDEFENDER\b|\bD\d+\b/i.test(statement || '') && /\bCHALLENGER\b|\bC(?:\d+|K)\b/i.test(statement || '');

/** A reply form with `statement` after the layers of every entry that needs one. A link with a `reason` and a collision need none. */
export function withStatementFields(form: string): string {
  return withTestField(form.replace(
    /("l4":"[^"]*"\})(,"(?:status|grade)":"(?:STANDS|MEETS|MISSES)")(?!,"reason")/g,
    (_, layers: string, grade: string) => `${layers},${STATEMENT_FORM}${grade}`,
  ));
}
