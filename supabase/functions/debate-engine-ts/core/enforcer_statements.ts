/**
 * The statement of the closing enforcer and of the forfeit check, in a place of its own at the end of the line
 * (his words, 12-25, 16:27 and 16:56 CST; Walls 19767 C, L8-5, and 19768 B 2). The words are those of
 * READER_STATEMENT_RULE and of the form of the links.
 */
import { decisionStatementsEnabled, READER_STATEMENT_RULE, statementText } from './decision_statements.ts';

type Env = Record<string, string | undefined>;

export function enforcerLineStatementsEnabled(env?: Env): boolean {
  const e = env ?? ((globalThis as { process?: { env?: Env } }).process?.env || {});
  return /^(?:1|true|yes|on)$/i.test(String(e.ENFORCER_LINE_STATEMENTS_ENABLED ?? '').trim()) && decisionStatementsEnabled(env);
}

const WORDS = READER_STATEMENT_RULE.slice(READER_STATEMENT_RULE.indexOf(': ') + 2);
const FIRST = WORDS.slice(0, WORDS.indexOf('. '));
const when = (text: string): string => (enforcerLineStatementsEnabled() ? text : '');

/** The place in the form of the line, after [L4]. */
export const enforcerStatementPlace = (): string => when(` | [STATEMENT] <${FIRST}>`);
/** The rule that stands with the form. */
export const enforcerStatementRule = (): string =>
  when(`\n[STATEMENT], after [L4]: ${WORDS} A line that lacks it is sent back once. After that, a line without it is not entered.`);
/** The clause of the return, inside its list of places. */
export const enforcerStatementRetryClause = (): string => when(` | [STATEMENT] ${FIRST}`);

const MARK = '(?:\\*\\*|__|`)*';
const PLACE = new RegExp(`\\|?\\s*${MARK}\\[\\s*STATEMENT\\s*\\]${MARK}\\s*:?\\s*((?:(?!\\|\\s*${MARK}\\[\\s*(?:L\\s*[1-4]|LINKS)\\s*\\])[\\s\\S])*)`, 'i');

/** The line without its statement, so that the layers are read as before. */
export const withoutStatement = (line: string): string => (enforcerLineStatementsEnabled() ? line.replace(PLACE, ' ').trimEnd() : line);

/** What a line lacks: nothing, or its statement. One word, or a row of dashes, is none. */
export const statementLacking = (line: string): string =>
  when(/\p{L}/u.test(statementText(PLACE.exec(line)?.[1]) ?? '') ? '' : 'the statement is absent');
