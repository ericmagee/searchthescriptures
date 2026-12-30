/**
 * ROWS OF A BREAK, and THE TEST SHOWN on a link struck as circular (words: Wall 20325 A to D with 20327 A; the check of
 * the statement: Wall 20325 E and 20332 A 2). Both sides alike. They work with the words on undecided presses, under the
 * same setting, `UNDECIDED_PRESSES_FINAL_ENABLED`. While it is off, every page and check is as before. No grade is changed here.
 */
import { withBrokenLinkRows } from './broken_link.ts';
import { circularDraft3Enabled } from './circular_draft3.ts';
import { decisionStatementsEnabled } from './decision_statements.ts';
import { undecidedPressesFinalEnabled } from './undecided_switch.ts';

export const breakWordsEnabled = (): boolean => undecidedPressesFinalEnabled();
/** Draft 3 of the circular rule has no TEST, so nothing asks for it there. */
const testHolds = (): boolean => breakWordsEnabled() && !circularDraft3Enabled();
/** The TEST stands in `statement`, so it is asked for only where a sheet has that field. */
export const testShownEnabled = (): boolean => testHolds() && decisionStatementsEnabled();

const rowsOfABreak = (field: string, asked: string): string =>
  withBrokenLinkRows(`ROWS OF A BREAK (both sides alike): a break rests on the pressed verse and on each verse in \`layers.l3\`. For each of them, read what the side that holds the link answered on it, in any round, and did not withdraw. An answer says how the verse agrees with the link, or why it does not speak against it; a verse only quoted is not yet answered. For each verse so answered, \`${field}\` gives its reference, quotes the deciding words of that answer with their round tag, names the lower layer they cannot agree with, and says from the words of that layer why they cannot. A verse whose answer is not shown to fail carries nothing for the break. The break stands only where the verses that are left, read together, contradict or exclude the link; else it is no break, and ${asked}`);

/** The end of the judges' broken bar. */
export const rowsOfABreakForJudges = (): string =>
  breakWordsEnabled() ? ` ${rowsOfABreak('why_not_fit', 'the collision is graded again by Commitment 7.')}` : '';
/** A line of its own for the Central Enforcer, whose page never holds the judges' bar. */
export const rowsOfABreakForEnforcer = (): string[] =>
  breakWordsEnabled() ? [`   - ${rowsOfABreak('reason', 'the item is graded again.')}`] : [];
/** After `why_not_fit` where the sheet is sent back. */
export const meetsRowsOfABreak = (): string => (breakWordsEnabled() ? ', which meets ROWS OF A BREAK,' : ',');
/** In the reply forms of Reconsideration. */
export const byRowsOfABreak = (): string => (breakWordsEnabled() ? ', by ROWS OF A BREAK' : '');
/** In the reply form of the finding of Final Oversight. */
export const findingFormByRows = (form: string): string =>
  breakWordsEnabled() ? form.replace('"why_not_fit":"<on a corrected break, else null>"', '"why_not_fit":"<on a corrected break, by ROWS OF A BREAK, else null>"') : form;
export const vetoUnmetAnswer = (): string =>
  breakWordsEnabled()
    ? ' VETO a break whose `why_not_fit` leaves unmet an answer that side gave, and did not withdraw, to the pressed verse or to a verse in `layers.l3` of the break.'
    : '';

/** The weakest point of the first request. */
export const testShownInStatement = (): string =>
  testHolds()
    ? ' `l4` names by reference the quoted rows that are left when that answer is set aside, and says why, read together, they do not support the step.'
    : '';
/** The grade: three pages hold this rule, and only the judges have the field `statement`. */
export const testShownInGrade = (): string =>
  testShownEnabled()
    ? " On a judge's sheet the entry also carries `statement`, which shows the TEST: it quotes that side's own answer to the topic, sets it aside, names the rows quoted in the blocks of this link that are left, and says why those rows, read together, do not support the [L4]. Where they still support it, the step is not circular. Where the ground is quoted from another link of that side, `statement` also quotes the words of this link that rest it on that link. The Central Enforcer and Final Oversight show the same in `reason`. The grade of one link is no ground against another."
    : '';
const LINK_GIVES_A_REASON = 'so has a link that gives a `reason`.';
export const circularGivesBoth = (rule: string): string =>
  testShownEnabled() ? rule.replace(LINK_GIVES_A_REASON, 'so has a link that gives a `reason`; a link struck as circular gives both.') : rule;
/** The form of the judges' sheet, on the struck link. */
export const withTestField = (form: string): string =>
  testShownEnabled()
    ? form.replace(
        /("l4":"[^"]*"\})(,"status":"UNFOOTED_L4","reason")/g,
        (_, layers: string, rest: string) => `${layers},"statement":"<on a link struck as circular: the TEST, shown>"${rest}`,
      )
    : form;

/** Whether a `reason` begins with CIRCULAR. Marks before the word do not count. */
export const reasonIsCircular = (reason: unknown): boolean =>
  testShownEnabled() && typeof reason === 'string' && /^[\s"'\u201c\u2018`*_([]*CIRCULAR\b/i.test(reason);
/** A link struck as circular: its `reason` is not its statement. */
export const struckAsCircular = (status: unknown, reason: unknown): boolean =>
  /^UNFOOTED_L4\b/i.test(String(status ?? '').trim()) && reasonIsCircular(reason);
