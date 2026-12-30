/**
 * ONE QUESTION ON YOUR OWN SHEET, and two words of the page. The words are W3's (Walls 20679 C 1 and C 2, 20680 A and C),
 * marked by W4 (20684) and AG (20686); the place of OVERRIDE FIRST is W3's (20695 B). The words are the same for
 * both seats; each seat has its own switch. Code asks once and changes no grade and no vote.
 */
import { RESULT_STATEMENT_AGAIN, decisionStatementsEnabled } from './decision_statements.ts';

type Env = Record<string, string | undefined>;

export const OWN_SHEET_SWITCH = { DEFENDER: 'OWN_SHEET_QUESTIONS_DEFENDER_ENABLED', CHALLENGER: 'OWN_SHEET_QUESTIONS_CHALLENGER_ENABLED' } as const;
type Seat = keyof typeof OWN_SHEET_SWITCH;
/** Whether the judges are asked about their own sheet on a link of this seat. */
export function ownSheetQuestionsOn(seat: Seat | null | undefined, env?: Env): boolean {
  const e = env ?? ((globalThis as { process?: { env?: Env } }).process?.env || {});
  return !!seat && /^(?:1|true|yes|on)$/i.test(String(e[OWN_SHEET_SWITCH[seat]] ?? '').trim());
}
/** For the two words of the page that speak of no seat: the end of Commitment 15, and a charge that its judge corrected. */
export const ownSheetQuestionsEnabled = (): boolean => ownSheetQuestionsOn('DEFENDER') || ownSheetQuestionsOn('CHALLENGER');

const HEAD = 'ONE QUESTION ON YOUR OWN SHEET.';
export const isOwnSheetQuestion = (line: string | null | undefined): boolean => String(line || '').startsWith(HEAD);
const bare = (s: string): string => s.trim().replace(/^["\u201C]+|["\u201D]+$/g, '');
const quoted = (lines: string[]): string => lines.map(l => `"${bare(l)}"`).join(' and ');
const again = (): string => (decisionStatementsEnabled() ? ` ${RESULT_STATEMENT_AGAIN}` : '');

/**
 * The ground of an open press is about the answer only where it says that the answer leaves the press unmet. A ground on
 * rows that conflict with a step of the link stands beside MEETS without fault, and is not asked about.
 */
export const openGroundIsOnTheAnswer = (reason: unknown): boolean =>
  /\bunmet\b|\bunanswered\b|\bnot (?:met|answered)\b|\b(?:does|do|did) not (?:meet|answer)\b|\b(?:misses|missed) the press\b/i.test(String(reason ?? ''));

/** Wording 1: every answer at the verse is graded MEETS, and the ground of the open press says that the answer leaves something unmet. */
export function meetsBesideOpenLine(q: { collision: string; verse: string; checks: Array<{ id: string; line: string }>; reason: string }): string {
  const one = q.checks.length === 1;
  return (
    `${HEAD} At ${q.verse} you graded every answer MEETS: ${quoted(q.checks.map(c => c.line))}. Your reason for leaving the press open says the answer leaves something unmet: ${quoted([q.reason])}. Both lines are yours and they do not stand together. Say which you hold, with your four layers for it, and give the grade that follows. Either answer is open to you; the grade stands as you now give it.` +
    ` Give collision ${q.collision} in \`collisions\` and answer check${one ? '' : 's'} ${q.checks.map(c => c.id).join(', ')} in \`answer_checks\`, each whole, in its form.${again()}`
  );
}

/** Wording 2, the end of Commitment 15. */
export const OVERRIDE_FIRST =
  'You write the OVERRIDE first, on this sheet, with its ground shown. The approvers read it after you have written it. No approval exists before you write, and none is needed for you to write it.';
export const withOverrideFirst = (commitment15: string): string => (ownSheetQuestionsEnabled() ? `${commitment15} ${OVERRIDE_FIRST}` : commitment15);

/** Wording 3: a NO in THE ACKNOWLEDGMENT beside AGREE. */
export const noBesideAgreeLine = (link: string, answers: string[], ground: string): string =>
  `${HEAD} On LINK ${link} you answered NO: ${quoted(answers)}. You then wrote AGREE, and by AGREE the link is conceded. The ground of the page for this entry is: ${quoted([ground])}. Both answers are yours and they do not stand together. Say which you hold, with your four layers for it. If you hold AGREE, name what you concede on; where it is the fact the page marks as not stated, say so. If you hold OVERRIDE, write it first, on this sheet, with its ground shown; the approvers read it after. Either answer is open to you; your vote stands as you now give it.`;

/** Wording 5: a charge whose item the judge corrected is printed as past, and "the fault still stands" is not printed of it. */
export const correctedItLine = (charge: string): string =>
  `CORRECTED IT. The charge as it stood before the correction: "${bare(charge).replace(/ and the fault still stands(?=\.|$)/i, '')}".`;
