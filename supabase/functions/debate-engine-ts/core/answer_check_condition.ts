/**
 * ANSWER CHECKS, A CONDITION (his ruling, 12-25, 17:25 CST, Wall 19217; the words Wall 19217 A with 19220, marks 3 and 4).
 * A check graded MEETS holds one sentence that quotes the answer, and no layers. Every other decision keeps its layers.
 * One rule for both sides. A quote that is not found is asked for once more; after that the grade stands and says so.
 */
import { circularGivesBoth, testShownEnabled } from './break_words.ts';
import { decisionStatementsEnabled, JUDGE_STATEMENT_RULE, STATEMENT_FORM, statementText } from './decision_statements.ts';

type Env = Record<string, string | undefined>;
type Rounds = Record<string, string | null | undefined>;

export function answerCheckConditionEnabled(env?: Env): boolean {
  const e = env ?? ((globalThis as { process?: { env?: Env } }).process?.env || {});
  return decisionStatementsEnabled(e) && /^(?:1|true|yes|on)$/i.test(String(e.ANSWER_CHECK_CONDITION_ENABLED ?? '').trim());
}

export const ANSWER_CHECK_CONDITION =
  'ANSWER CHECKS, A CONDITION. A check graded MISSES or UNANSWERED holds its four `layers` and its `statement`. A check graded MEETS holds `statement` alone: one sentence that quotes the words of the answer which meet the press, and says how they meet it. It needs no `layers`. Every other decision keeps its `layers`.';
/** Words of the builder: the order of the fields, and the field that is the statement in a form that has no `statement`. */
export const CHECK_FIELD_ORDER = 'In a check `statement` stands first, then `layers` where the condition asks them, then `grade`.';
export const checkStatementIs = (field: string): string => `On a check, \`${field}\` is the \`statement\`.`;
/** Words of W4 (Wall 19231 A 5), on the Reconsideration page where it asks `shown`. */
export const CHECK_SHOWN_TOO = '`shown` is given for every item, a MEETS too.';
export const QUOTE_NOT_FOUND = 'QUOTE NOT FOUND';
/** Words of the builder, for Final Oversight. */
export const QUOTE_NOT_FOUND_LINE =
  "`quote_check`: QUOTE NOT FOUND stands beside a MEETS where the words quoted for it do not stand in that side's four rounds. Read that side's answer at the verse: APPROVE where it meets the press, VETO where it does not.";

/** Words of W4 (Wall 19282, 2), after the condition on the page of Final Oversight. */
export const OVERSIGHT_OWN_DECISION =
  'Your own decision: an APPROVE of a check graded MEETS holds `reason` alone. Every VETO holds its four `layers` and its `reason`.';

/** The judges' rule on statements, with the place of the statement in a check as the condition has it (L3-F3 i, Walls 19733, 19744 C). */
export const judgeStatementRule = (): string => circularGivesBoth(
  answerCheckConditionEnabled()
    ? JUDGE_STATEMENT_RULE.replace(
        'Each entry of `links`, `answer_checks`, `concede_answers` and `statement_answers` holds `statement`, after its `layers`:',
        'Each entry of `links`, `concede_answers` and `statement_answers` holds `statement`, after its `layers`, and each entry of `answer_checks` holds it first:',
      )
    : JUDGE_STATEMENT_RULE,
);

/** After "with its `layers`", where a page asks for entries again: the statement, and the check that holds it alone (Walls 19733, 19744 C). */
export const statementToo = (checks = false): string =>
  (decisionStatementsEnabled() ? ` and its \`statement\` (or \`reason\` where required${testShownEnabled() ? '; both on a link struck as circular' : ''})` : '') +
  (checks && answerCheckConditionEnabled() ? ', a check graded MEETS with its `statement` alone' : '');
export const MEETS_EXCEPTED = ' (a check graded MEETS excepted)';

/** The condition as a line of a page, or no line while its switch is off. */
export const checkConditionLines = (...more: string[]): string[] =>
  answerCheckConditionEnabled() ? [[ANSWER_CHECK_CONDITION, ...more].join(' ')] : [];

const gradeOf = (v: unknown): string => String(v ?? '').trim().replace(/\s*\([^)]*\)\s*$/, '').toUpperCase();

/** Whether a decision is an answer check graded MEETS, which holds a sentence and no layers. */
export const needsNoLayers = (kind: unknown, grade: unknown): boolean =>
  answerCheckConditionEnabled() && kind === 'answer_check' && gradeOf(grade) === 'MEETS';

/** A reply form with the fields of each check in their order: `statement`, `layers` where they are asked for, `grade`. */
export function withCheckCondition(form: string): string {
  if (!answerCheckConditionEnabled()) return form;
  return form.replace(
    /("layers":\{(?:[^{}]|\{[^{}]*\})*\}),"statement":"\.\.\.",("grade":"(MEETS|MISSES)")/g,
    (_, layers: string, grade: string, word: string) => `${STATEMENT_FORM},${word === 'MEETS' ? '' : `${layers},`}${grade}`,
  );
}

/** Letters and figures only: round and layer tags, brackets, quotation marks and points fall away. */
const plain = (s: string): string =>
  s.replace(/\[(?:[CD]R[1-4]|L[1-4])\]/gi, ' ').toLowerCase().replace(/['\u2018\u2019`]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

/** The quotes of a sentence. A quote within a quote is also read as one with the words around it. */
function quotesOf(sentence: string): string[] {
  const t = sentence.replace(/[\u201C\u201D\u201E\u00AB\u00BB]/g, '"').replace(/[\u2018\u2019]/g, "'");
  const marks = [...t.matchAll(/"/g)].map(m => m.index!);
  return [
    ...[...t.matchAll(/"([^"]+)"/g)].map(m => m[1]),
    ...(marks.length > 2 ? [t.slice(marks[0], marks[marks.length - 1])] : []),
    ...[...t.matchAll(/(?:^|[\s(:])'(.+?)'(?=[\s.,;:)!?]|$)/g)].map(m => m[1]),
  ];
}

/** Whether the sentence quotes three words or more in a row of that side's four rounds; an omission parts a quote. */
export function quoteStandsInRounds(sentence: unknown, side: unknown, rounds: Rounds | null | undefined): boolean {
  const p = String(side ?? '').toUpperCase() === 'CHALLENGER' ? 'DR' : 'CR';
  const said = [1, 2, 3, 4].map(n => ` ${plain(String(rounds?.[`${p}${n}`] ?? ''))} `);
  if (said.every(t => !t.trim())) return true;
  const holds = (pieces: string[]): boolean => {
    const words = pieces.map(plain).filter(Boolean);
    return words.join(' ').split(' ').length >= 3 && words.every(w => said.some(t => t.includes(` ${w} `)));
  };
  return quotesOf(String(sentence ?? '')).some(q => {
    const pieces = q.split(/\[?\s*\.\s?\.\s?\.\s*\]?|\u2026/);
    return holds(pieces) || holds(pieces.flatMap(x => x.split(/\[[^\]]*\]/)));
  });
}

interface CheckLike {
  side?: unknown;
  grade?: unknown;
  layers?: { statement?: string };
  quote_not_found?: boolean;
}

/** Marks each MEETS whose quote stands nowhere in that side's rounds, and takes the mark from every other check. */
export function markQuotesNotFound(checks: CheckLike[] | undefined, rounds: Rounds | null | undefined): void {
  if (!answerCheckConditionEnabled()) return;
  for (const c of checks || []) {
    const said = statementText(c.layers?.statement);
    if (needsNoLayers('answer_check', c.grade) && said && !quoteStandsInRounds(said, c.side, rounds)) Object.assign(c, { quote_not_found: true });
    else delete c.quote_not_found;
  }
}
