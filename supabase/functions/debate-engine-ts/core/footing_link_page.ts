/** Where the words on the link from a layer to the inference stand, the one return on it, and its mark on the sheet: each seat by its own file. With no seat on, there is none. */
import { CHALLENGER_FOOTING_LINK_WORDS, challengerFootingLinkOn, challengerFootingNotShownLine, challengerFootingsNotShown } from './footing_link_challenger.ts';
import { DEFENDER_FOOTING_LINK_WORDS, defenderFootingLinkOn, defenderFootingNotShownLine, defenderFootingsNotShown } from './footing_link_defender.ts';
import { givenFactLines, givenFactReturnLine, neitherGroundReturnLine } from './given_fact.ts';
import { challengerInferredActReturns } from './inferred_act_challenger.ts';
import { defenderInferredActReturns } from './inferred_act_defender.ts';
import type { FootingNotShown } from './footing_shown.ts';
import type { LedgerLinkEntry, LedgerSide } from './verdict_ledger.ts';

const seatsOn = () => [
  ...(defenderFootingLinkOn() ? [{ side: 'DEFENDER' as LedgerSide, words: DEFENDER_FOOTING_LINK_WORDS, notShown: defenderFootingsNotShown, line: defenderFootingNotShownLine }] : []),
  ...(challengerFootingLinkOn() ? [{ side: 'CHALLENGER' as LedgerSide, words: CHALLENGER_FOOTING_LINK_WORDS, notShown: challengerFootingsNotShown, line: challengerFootingNotShownLine }] : []),
];
/** `sides`: the seats a page speaks of, where it does not speak of both. */
/** `whole`: a page that does not hold the rule on "UNFOOTED_L4" itself, so ground (c) is given there in full. */
export const footingLinkLines = (indent: string, reader: 'grade' | 'oversight', sides?: readonly LedgerSide[], whole = Boolean(sides)): string[] => [
  ...seatsOn().filter(s => !sides || sides.includes(s.side)).map(s => `${indent}${s.words[reader]}`),
  ...(reader === 'grade' ? givenFactLines(indent, whole, sides) : []),
];

type Links = readonly LedgerLinkEntry[] | null | undefined;
export const footingsNotShownNow = (links: Links): FootingNotShown[] => seatsOn().flatMap(s => s.notShown(links));
/** A ground (c) on an inferred act has its own return, which goes alone for that link. */
export const footingLinkReturns = (links: Links): Array<{ id: string; line: string }> => {
  const acts = [...defenderInferredActReturns(links), ...challengerInferredActReturns(links)];
  return [...acts, ...seatsOn().flatMap(s => s.notShown(links).filter(f => !acts.some(a => a.id === f.id)).map(f => ({ id: f.id, line: f.given_fact ? givenFactReturnLine(s.side, f.id, f.lacks) : f.neither ? neitherGroundReturnLine(s.side, f.id) : s.line(f) })))];
};

export const footingNotShownMark = (id: string, notShown: readonly FootingNotShown[] | undefined): string =>
  notShown?.some(f => f.id === id.trim().toUpperCase()) ? ' [FOOTING FAULT NOT SHOWN: it fails no link]' : '';
/** How many such grades stand on a sheet, by seat, so that a rule that never acts is seen. */
export function footingNotShownCounts(notShown: readonly FootingNotShown[] | undefined): string[] {
  const seats = ['DEFENDER', 'CHALLENGER'].filter(side => notShown?.some(f => f.side === side));
  return seats.length === 0 ? [] : [`- LINKS graded UNFOOTED_L4 that fail no link, ground not shown: ${seats.map(side => `${side} ${notShown!.filter(f => f.side === side).length}`).join('; ')}`];
}
