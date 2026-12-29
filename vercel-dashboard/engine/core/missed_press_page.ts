/**
 * Where the words on a missed press stand on a page. The words that fail a link are each seat's own, in that seat's own file;
 * this file holds the places alone, and the three lines that fail no link. With no seat on, every page stays byte for byte.
 */
import { CHALLENGER_MISSED_PRESS_WORDS, challengerMissedPressWordsOn, challengerOpenCaseReturns } from './missed_press_words_challenger.ts';
import { DEFENDER_MISSED_PRESS_WORDS, defenderMissedPressWordsOn, defenderOpenCaseReturns } from './missed_press_words_defender.ts';
import type { CanonicalChecklist, LedgerSide } from './verdict_ledger.ts';

export interface MissedPressWords {
  /** At the end of case (b), in the judge's own voice and in the voice of a rule. */
  caseB_I: string;
  caseB_you: string;
  commitment5: string;
  commitment7: string;
  finalGrade: string;
  namesCase: string;
}
export interface OpenPress { id: string; side: LedgerSide | null; link: string; reason: string }
export interface PressChecked { id: string; side: LedgerSide; link: string; verse: string; grade: string }
export interface OpenCaseReturn { id: string; checks: string[]; line: string }

/** The seats whose words are on, the Defender first. */
function seatsOn(): MissedPressWords[] {
  return [
    ...(defenderMissedPressWordsOn() ? [DEFENDER_MISSED_PRESS_WORDS] : []),
    ...(challengerMissedPressWordsOn() ? [CHALLENGER_MISSED_PRESS_WORDS] : []),
  ];
}
export const missedPressWordsOn = (): boolean => seatsOn().length > 0;
/** Whether the words of this side are on. Where the side is not known they are not, so that one seat's words reach no press of the other. */
export const missedPressWordsOnFor = (side: LedgerSide | null): boolean =>
  side === 'DEFENDER' ? defenderMissedPressWordsOn() : side === 'CHALLENGER' && challengerMissedPressWordsOn();

const COUNTS_OLD = 'ANSWER CHECK counts are recorded for visibility only and do not mechanically decide a point.';
const COUNTS_OLD_TALLY = 'ANSWER CHECK counts are shown for visibility only and do not mechanically decide the tally.';
export const COUNTS_NEW = 'ANSWER CHECK counts do not decide a collision point.';
export const MISSES_FORM_LINE =
  'Give "MISSES" only where you quote the words of the pressed verse, quote the words of the answer, or of its withdrawal, verbatim, and show across all four layers where they part or what of the press the answer leaves unmet.';
export const MISSES_LAYERS_LINE = 'A MISSES shows in its layers what the answer leaves unmet; it need not show that rows exclude the link.';
const CASE_B_END = 'misses the press, and no rows exclude the link.';
const COMMITMENT_5_ANCHOR = 'it is a failure to respond that the record shows.';
const COMMITMENT_13_ANCHOR = 'are not grounds, for either side alike.';
// A "MISSES" has its own rule on its layers, in the line above; the rule that rows exclude the link is for the other adverse grades.
const ADVERSE_OLD = 'FORCED, MISSES, FAILS, UNEXHIBITED, or an adverse RESULT or KEYSTONE) must prove textual exclusion';
const ADVERSE_NEW = 'FORCED, FAILS, UNEXHIBITED, or an adverse RESULT or KEYSTONE) must prove textual exclusion';
const FOOTING_LAYERS_ANCHOR = 'and `layers` lay that ground whole, with the link from each lower layer.';

function swapOnce(text: string, from: string, to: string, page: string): string {
  const parts = text.split(from);
  if (parts.length !== 2) throw new Error(`Missed press words, ${page}: "${from.slice(0, 50)}" stands ${parts.length - 1} times, not once.`);
  return parts.join(to);
}
const after = (text: string, anchor: string, add: string[], page: string): string => swapOnce(text, anchor, [anchor, ...add].join(' '), page);

/** The judges' agreement, in each of its copies: Commitments 5, 7 and 13. */
export function missedPressAgreement(text: string, page: string): string {
  const seats = seatsOn();
  if (seats.length === 0) return text;
  let out = after(text, CASE_B_END, [...seats.map(s => s.caseB_I), ...seats.map(s => s.namesCase)], page);
  out = after(out, COMMITMENT_5_ANCHOR, seats.map(s => s.commitment5), page);
  out = swapOnce(out, ADVERSE_OLD, ADVERSE_NEW, page);
  out = after(out, COMMITMENT_13_ANCHOR, [MISSES_LAYERS_LINE], page);
  // The older copies of the agreement never held the sentence on the counts.
  return out.includes(COUNTS_OLD) ? swapOnce(out, COUNTS_OLD, [COUNTS_NEW, ...seats.map(s => s.commitment7)].join(' '), page) : out;
}

export function missedPressJudgeBase(text: string): string {
  const seats = seatsOn();
  return seats.length === 0 ? text : swapOnce(text, COUNTS_OLD_TALLY, [COUNTS_NEW, ...seats.map(s => s.commitment7)].join(' '), 'PANEL_JUDGE_SYS_BASE');
}

/** The rule on footing and breaks, read by the judges, the Central Enforcer and Final Oversight. */
export function missedPressFooting(text: string): string {
  const seats = seatsOn();
  if (seats.length === 0) return text;
  const out = after(text, CASE_B_END, seats.map(s => s.caseB_you), 'footing rule');
  return after(out, FOOTING_LAYERS_ANCHOR, seats.map(s => s.namesCase), 'footing rule');
}

/** At the end of the rule on answer checks; the form line is for the pages that grade, not for Final Oversight. */
export function missedPressGradeWords(line: string, withForm: boolean): string {
  const seats = seatsOn();
  return seats.length === 0 ? line : [line, ...seats.map(s => s.finalGrade), ...(withForm ? [MISSES_FORM_LINE] : [])].join(' ');
}

/** Final Oversight may veto an "UNANSWERED" that does not stand, now that it fails a link (Wall 20915 D). */
export const missedPressVetoLine = (line: string): string =>
  missedPressWordsOn() ? line.replace('("CONCEDED", "UNFOOTED_L4", "MISSES", ', '("CONCEDED", "UNFOOTED_L4", "MISSES", "UNANSWERED", ') : line;

/** The page of Final Oversight must hold that word while a seat's words are on: a page that lost its place stops the run. */
export function missedPressVetoShown(page: string): string {
  if (missedPressWordsOn() && !page.includes('"MISSES", "UNANSWERED", ')) throw new Error('Missed press words, Final Oversight: the line on "VETO" does not name "UNANSWERED".');
  return page;
}

export const missedPressFindingLine = (line: string): string => [line, ...seatsOn().map(s => s.namesCase)].join(' ');

const up = (v: unknown): string => String(v ?? '').trim().toUpperCase();

/** The one return on a press left undecided, each seat by its own rule. No grade is changed here. */
export function openCaseReturns(
  collisions: ReadonlyArray<{ id: string; side: LedgerSide | null; reason: unknown; grade: unknown }>,
  grades: ReadonlyMap<string, string>,
  checklist: Pick<CanonicalChecklist, 'collisions' | 'pressed_verses'> | null | undefined,
): OpenCaseReturn[] {
  if (!missedPressWordsOn()) return [];
  const open: OpenPress[] = collisions
    .filter(c => up(c.grade) === 'UNDERDETERMINED')
    .map(c => {
      const row = checklist?.collisions?.find(x => up(x.id) === up(c.id));
      return { id: up(c.id), side: c.side, link: up(c.side === 'DEFENDER' ? row?.def_link : c.side === 'CHALLENGER' ? row?.chal_link : ''), reason: String(c.reason ?? '') };
    });
  const checks: PressChecked[] = (checklist?.pressed_verses || []).map(p => ({
    id: up(p.id), side: p.side, link: up(p.target_link), verse: p.verse, grade: up(grades.get(up(p.id))),
  }));
  return [
    ...(defenderMissedPressWordsOn() ? defenderOpenCaseReturns(open, checks) : []),
    ...(challengerMissedPressWordsOn() ? challengerOpenCaseReturns(open, checks) : []),
  ];
}
