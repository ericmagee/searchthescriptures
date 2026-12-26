/**
 * Repairs of the answer to a concede: Wall 19376 B 1, B 3 and B 4, 19359 B 2 and C, 19361 B, 19363 A 2 and A 3, 19364.
 * Both sides alike. No vote is changed by anyone but the judge that gave it. One switch, off where it is not set.
 */
import { decisionStatementsEnabled } from './decision_statements.ts';

type Env = Record<string, string | undefined>;

export function concedeRepairsEnabled(env?: Env): boolean {
  const e = env ?? ((globalThis as { process?: { env?: Env } }).process?.env || {});
  return /^(?:1|true|yes|on)$/i.test(String(e.CONCEDE_REPAIRS_ENABLED ?? '').trim());
}

const AGREE_WITH_NO = 'An AGREE may be given although THE ACKNOWLEDGMENT answered NO on that line, and it does not change the acknowledgment.';
/** W4, Wall 19363 A 3; W1, 19364 A 3. */
export const AGREE_AFTER_A_REFUSAL =
  'After an OVERRIDE of yours was refused, an AGREE may be given although THE ACKNOWLEDGMENT answered NO on that line, and it does not change the acknowledgment.';
/** The rule of the OVERRIDE as a judge or an enforcer reads it. */
export const overrideRuleNow = (text: string): string => (concedeRepairsEnabled() ? text.split(AGREE_WITH_NO).join(AGREE_AFTER_A_REFUSAL) : text);

/** The live rule of the page, two sentences of PHASE2_B3_CONCEDE_ANSWERS_RULE. */
export const GRADE_FOLLOWS_ANSWER = 'On AGREE the link is graded CONCEDED. On OVERRIDE you grade the link by the rules above.';

/** The link that a reply names: "D2", "LINK D2" or, as our own line prints it, "LINK D2:"; under `id` or `link_id` (Walls 19545 B, 19551). */
const up = (s: unknown): string => String(s ?? '').trim().replace(/^LINK\s+/i, '').replace(/[\s:]+$/, '').toUpperCase();
export const linkIdOf = (x: { id?: unknown; link_id?: unknown } | null | undefined): string => up(x?.id || x?.link_id);
/** The same for the readers that stand in the live engine too: with the switch off they read as today. */
export const linkIdNow = (x: { id?: unknown; link_id?: unknown }, today: string): string => (concedeRepairsEnabled() ? linkIdOf(x) || today : today);

/** The answer and the grade do not go together: AGREE beside another grade than CONCEDED, or OVERRIDE beside CONCEDED (W4, Wall 19520 A 4). */
export const answerBesideGradeLine = (id: string, answer: 'AGREE' | 'OVERRIDE', grade: string): string =>
  `LINK ${id}: your answer to the concede is ${answer}, and your grade of the link is ${grade}. ${GRADE_FOLLOWS_ANSWER} Give both once more, the answer and the grade, each with its layers${decisionStatementsEnabled() ? ' and its statement' : ''}.`;

/**
 * An answer that does not go with the grade beside it goes back once: AGREE beside a grade that is not CONCEDED (19376
 * B 3), or OVERRIDE beside CONCEDED (W1, Wall 19530 A 2). Given so again it is entered so: a side can have conceded the
 * link in its own words too, apart from the lines that the judge lifts. The words around the rule are the builder's.
 */
export function answerBesideAnotherGrade(
  answers: Array<{ id: string; answer: string }> | null | undefined,
  gradeOf: (id: string) => unknown,
  entered: Array<{ id: string }>,
): Array<{ link_id: string; reason: string; send_line: string }> {
  if (!concedeRepairsEnabled()) return [];
  const on = new Set(entered.map(e => up(e.id)));
  return (answers || []).flatMap(a => {
    const id = up(a.id);
    const grade = up(gradeOf(id));
    const answer = a.answer;
    if ((answer !== 'AGREE' && answer !== 'OVERRIDE') || !on.has(id) || !grade || grade === 'UNREADABLE' || (grade === 'CONCEDED') === (answer === 'AGREE')) return [];
    return [{ link_id: id, reason: `LINK ${id}: the answer to the concede is ${answer} and the grade is ${grade}.`, send_line: answerBesideGradeLine(id, answer, grade) }];
  });
}

/** NO in THE ACKNOWLEDGMENT with AGREE (19363 A 3): the two choices are W3's, Wall 19359 C. */
export const agreeWithNoLine = (id: string, nums: number[]): string =>
  `LINK ${id}: THE ACKNOWLEDGMENT answers NO on line${nums.length > 1 ? 's' : ''} ${nums.join(', ')}, and your answer to the concede is AGREE. Give your answer once more: OVERRIDE with the ground and its layers, or AGREE with the reason the entry is right, each with its layers${decisionStatementsEnabled() ? ' and its statement' : ''}.`;

/** The form of a ground, for the comparison of two of them: the same line, fact, ground and rows, with the same link from each, in the same words. */
export interface GroundLike {
  fact?: string | string[];
  ground?: string;
  shown?: Array<{ row: string; words: string; link?: string }>;
}
const flat = (s: unknown): string => String(s ?? '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
/** The facts of an item: a word such as "null" in their place is none. */
export const factsOf = (fact: unknown): string[] => [fact ?? []].flat().map(f => String(f ?? '').trim()).filter(f => !/^(?:|null|none|n a)$/.test(flat(f)));
export function sameGround(a: GroundLike, b: GroundLike): boolean {
  const key = (g: GroundLike): string =>
    JSON.stringify([factsOf(g.fact).map(flat).sort(), flat(g.ground), [...new Set((g.shown || []).map(s => `${flat(s.row)}|${flat(s.words)}|${flat(s.link)}`))].sort()]);
  return Boolean(flat(a.ground)) && key(a) === key(b);
}

/** One line of a link whose OVERRIDE both approvers found shown, for the page of a judge who holds the concede. It names no judge. */
export interface ApprovedGround {
  link_id: string;
  num: number;
  kind: string;
  /** The line, whole, with its round tags. */
  line: string;
  item: Omit<GroundLike, 'shown'> & {
    line: string;
    shown?: Array<{ row: string; words: string; link: string }>;
    layers?: { l1?: string; l2?: string; l3?: string; l4?: string; links?: unknown };
    checks?: unknown[];
  };
}
export const approvedKey = (g: Pick<ApprovedGround, 'link_id' | 'num' | 'kind'>): string => `${g.link_id}|${g.kind}|${g.num}`;
