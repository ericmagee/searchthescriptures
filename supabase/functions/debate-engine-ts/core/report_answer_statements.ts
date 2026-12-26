/**
 * The statement of a judge, and of Final Oversight, on the YES or NO of each CHARGE and BAD TESTIMONY line of the report
 * (his words, 12-25, 16:27 CST; Walls 19766 D 1, 19768 B 1, 19776 C). In code it travels inside the layers of its entry.
 * The words are those of READER_STATEMENT_RULE and of the rule of THE ACKNOWLEDGMENT.
 */
import type { JudgeAcknowledgmentItem } from './verdict_ledger.ts';
import { decisionStatementsEnabled, READER_STATEMENT_RULE, statementOf, withStatementOf } from './decision_statements.ts';

type Env = Record<string, string | undefined>;

export function reportAnswerStatementsEnabled(env?: Env): boolean {
  const e = env ?? ((globalThis as { process?: { env?: Env } }).process?.env || {});
  return /^(?:1|true|yes|on)$/i.test(String(e.REPORT_ANSWER_STATEMENTS_ENABLED ?? '').trim()) && decisionStatementsEnabled(env);
}

/** The sentence of the page, and of the return. */
export const reportAnswerStatementRule = (): string => `An entry for a CHARGE or a BAD TESTIMONY line also gives ${READER_STATEMENT_RULE}`;

/** The rule of THE ACKNOWLEDGMENT with the sentence after all it says of the layers of these lines. */
export function withReportAnswerStatement(rule: string): string {
  return reportAnswerStatementsEnabled() ? rule.replace('Every other entry gives ', m => `${reportAnswerStatementRule()} ${m}`) : rule;
}

const NEEDS = new Set(['CHARGE', 'OTHER_CHARGE', 'BAD_TESTIMONY']);
export const needsReportStatement = (kind: string | undefined): boolean => reportAnswerStatementsEnabled() && NEEDS.has(String(kind));

/** A row of dashes is no statement. */
export const lacksReportStatement = (e: JudgeAcknowledgmentItem): boolean => !/\p{L}/u.test(statementOf(e) ?? '');

/** The layers of one entry as read, with its statement in them. A return may give the statement alone. */
export function layersWithReportStatement(layers: JudgeAcknowledgmentItem['layers'], item: Record<string, unknown>): JudgeAcknowledgmentItem['layers'] {
  return reportAnswerStatementsEnabled() && (layers || !item.reason) ? withStatementOf(layers, item) : layers;
}

/** The entries after a return: one entry for each number. Where the answer is the same, a part that the return leaves out stays as first given. */
export function mergeReportAnswers(first: JudgeAcknowledgmentItem[], back: JudgeAcknowledgmentItem[]): JudgeAcknowledgmentItem[] {
  const byNum = new Map(first.map(a => [a.num, a]));
  for (const b of back) {
    const a = byNum.get(b.num);
    byNum.set(b.num, a && a.against === b.against && reportAnswerStatementsEnabled() ? joined(a, b) : b);
  }
  return [...byNum.values()].sort((x, y) => x.num - y.num);
}

function joined(a: JudgeAcknowledgmentItem, b: JudgeAcknowledgmentItem): JudgeAcknowledgmentItem {
  if (!a.layers || !b.layers) return { ...a, ...b };
  const { given_twice: twice, ...kept } = a.layers;
  const still = [...(twice || []).filter(k => !(k in b.layers!)), ...(b.layers.given_twice || [])];
  return { ...a, ...b, layers: { ...kept, ...b.layers, ...(still.length > 0 ? { given_twice: still } : {}) } };
}
