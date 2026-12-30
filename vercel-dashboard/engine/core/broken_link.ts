/**
 * Where the words on a broken link stand (Walls 21640 D, 21648, 21649): the rule on the links, the judges' agreement, ROWS OF A BREAK, the rule
 * on textual breaks, the veto of Final Oversight, and each seat's text on a break by meaning. Each seat has its own words and its own setting.
 * What names no seat changes only where both are on. With both off, every page is as before. No grade is changed here.
 */
import { CHALLENGER_BROKEN_LINK_WORDS, challengerBrokenLinkOn } from './broken_link_challenger.ts';
import { DEFENDER_BROKEN_LINK_WORDS, defenderBrokenLinkOn } from './broken_link_defender.ts';

type Side = 'DEFENDER' | 'CHALLENGER';
const seats = () => [
  { side: 'DEFENDER' as Side, words: DEFENDER_BROKEN_LINK_WORDS, on: defenderBrokenLinkOn() },
  { side: 'CHALLENGER' as Side, words: CHALLENGER_BROKEN_LINK_WORDS, on: challengerBrokenLinkOn() },
];
export const brokenLinkOnFor = (side: Side): boolean => seats().some(s => s.side === side && s.on);
const anyOn = (): boolean => seats().some(s => s.on);
const bothOn = (): boolean => seats().every(s => s.on);

/** One place of a page changes; a page that does not hold it once is an error, never a page with half a rule. */
function put(text: string, from: string, to: string): string {
  if (text.split(from).length !== 2) throw new Error(`BROKEN_LINK_WORDS: the page does not hold once: ${from.slice(0, 80)}`);
  return text.replace(from, () => to);
}

const BOTH_GRADES = '"DEFENDER_LINK_BROKEN" or "CHALLENGER_LINK_BROKEN"';
const ONLY_WHEN =
  ' ONLY when the pressed 1611 KJV witnesses read together actually contradict or exclude the link -- never merely because a verse does not state the link or leaves an inferred act unstated';
/** The second sentence of the winning page names no seat: it stands once. */
export const NEVER_A_GROUND =
  "That a single verse does not state a link or its contrary is never a ground for STANDS or UNDERDETERMINED, for either side. Scripture does not contradict itself: if a link cannot agree with the meaning of a pressed witness, as the debaters show that meaning with its layers, the link fails; the verse stands, and the link is the error. You weigh only the meaning the debaters show and add none of your own. The wording of one verse alone never decides a link, and no side may demand that one verse state the point";

const CASE_A = 'cannot rule whether they exclude the link';
const CASE_A_NEW = 'cannot rule whether the link can agree with their meaning';
const CASE_B = 'misses the press, and no rows exclude the link.';
const CASE_B_NEW = 'misses the press, and no row laid there has a meaning that the link cannot agree with.';
/** The rule on a "MISSES" stands only where the words on a missed press are on (core/missed_press_page.ts; W4 in Wall 21650, 3). */
const MISSES_OLD = 'it need not show that rows exclude the link.';
const MISSES_NEW = 'it need not show a row whose meaning the link cannot agree with.';
const twoCases = (text: string): string => put(put(text, CASE_A, CASE_A_NEW), CASE_B, CASE_B_NEW);

/** The rule read by the judges, the Central Enforcer and Final Oversight. A seat that is off keeps the line of 12-20 for its own grade word. */
export function withBrokenLinkRule(rule: string): string {
  if (!anyOn()) return rule;
  const on = seats().filter(s => s.on).map(s => s.words.grade).join(' ');
  const off = seats().filter(s => !s.on).map(s => `. Grade "${s.side}_LINK_BROKEN"${ONLY_WHEN}`).join('');
  const out = put(rule, `Grade ${BOTH_GRADES}${ONLY_WHEN}`, `${on} ${NEVER_A_GROUND}${off}`);
  if (!bothOn()) return out;
  return twoCases(put(put(out, 'Where they do not, weigh each step', 'Where the link is not so broken, weigh each step'), 'no rows exclude the link, the press was answered', 'no row laid there has a meaning that the link cannot agree with, the press was answered'));
}

/** Commitment 7 in the judges' agreement, where the judge speaks as I. */
export const withBrokenLinkAgreement = (text: string): string => {
  if (!bothOn()) return text;
  const out = twoCases(text);
  return out.includes(MISSES_OLD) ? put(out, MISSES_OLD, MISSES_NEW) : out;
};

export const withBrokenLinkRows = (text: string): string =>
  bothOn() ? put(text, 'The break stands only where the verses that are left, read together, contradict or exclude the link', 'The break stands only where the link cannot agree with the meaning of the verses that are left, read together') : text;

export const withBrokenLinkTextual = (text: string): string =>
  bothOn()
    ? put(text, 'mere non-statement without proved textual contradiction or exclusion is not a break', 'if a link cannot agree with the meaning of a pressed witness, as the debaters show that meaning with its layers, the link fails; the wording of one verse alone never decides a link')
    : text;

const MERE = ' that relies on mere non-statement rather than proved textual exclusion.';
export function withBrokenLinkVeto(words: string): string {
  if (!anyOn()) return words;
  return put(words, `VETO any ${BOTH_GRADES}${MERE}`, seats().map(s => (s.on ? s.words.veto : `VETO any "${s.side}_LINK_BROKEN"${MERE}`)).join(' '));
}

/** The seat's own text on a break by meaning no longer explains words that its page does not hold. */
export const withBrokenLinkSeatText = (side: Side, text: string): string =>
  brokenLinkOnFor(side) && text.includes('"contradict or exclude the link" and ') ? put(text, '"contradict or exclude the link" and "textual exclusion" mean what', '"textual exclusion" means what') : text;
