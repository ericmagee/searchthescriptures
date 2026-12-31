/** Where the words on a break by meaning stand, the one return on it, and its mark on the sheet: each seat by its own file. With no seat on, there is none. */
import { CHALLENGER_BREAK_WORDS, challengerBreakNotShownLine, challengerBreakShownOn, challengerBreaksNotShown } from './break_shown_challenger.ts';
import { DEFENDER_BREAK_WORDS, defenderBreakNotShownLine, defenderBreakShownOn, defenderBreaksNotShown } from './break_shown_defender.ts';
import { withBrokenLinkSeatText } from './broken_link.ts';
import type { BreakNotShown } from './break_shown.ts';
import { BREAK_ROWS_FORM } from './miss_ground_field.ts';
import { withStandsShownLines } from './stands_shown.ts';
import type { LedgerSide, PressOnLink, VerdictLedger } from './verdict_ledger.ts';

type Rounds = Record<string, string | null | undefined>;
const seatsOn = () => [
  ...(defenderBreakShownOn() ? [{ side: 'DEFENDER' as LedgerSide, words: DEFENDER_BREAK_WORDS, notShown: defenderBreaksNotShown, line: defenderBreakNotShownLine }] : []),
  ...(challengerBreakShownOn() ? [{ side: 'CHALLENGER' as LedgerSide, words: CHALLENGER_BREAK_WORDS, notShown: challengerBreaksNotShown, line: challengerBreakNotShownLine }] : []),
];
export const breakShownOnFor = (side: LedgerSide): boolean => seatsOn().some(s => s.side === side);

/** The lines to add under FOOTING NON-CONTRADICTION; the form is for the judges, who give `rows_answered`. */
export function breakShownLines(indent: string, reader: 'judge' | 'enforcer' | 'oversight', sides?: readonly LedgerSide[]): string[] {
  const seats = seatsOn().filter(s => !sides || sides.includes(s.side));
  return seats.length === 0 ? [] : [...seats.map(s => withBrokenLinkSeatText(s.side as 'DEFENDER' | 'CHALLENGER', reader === 'oversight' ? s.words[reader] : withStandsShownLines(s.side, 'break', s.words[reader]))), ...(reader === 'judge' ? [`A break of such a link at an answered verse holds also: \`${BREAK_ROWS_FORM}\`.`] : [])].map(w => `${indent}${w}`);
}

/** The same field inside a reply form that names each field, or nothing. */
export const breakRowsFields = (sides?: readonly LedgerSide[]): string => (seatsOn().some(s => !sides || sides.includes(s.side)) ? `${BREAK_ROWS_FORM},` : '');

export const breakShownReturns = (ledger: VerdictLedger, rounds: Rounds, noGround?: readonly string[], presses?: readonly PressOnLink[]): Array<{ id: string; line: string }> =>
  seatsOn().flatMap(s => s.notShown(ledger, rounds, noGround, presses).map(b => ({ id: b.id, line: s.line(b) })));

export const breakNotShownMark = (id: string, notShown: readonly BreakNotShown[] | undefined): string =>
  notShown?.some(b => b.id.trim().toUpperCase() === id.trim().toUpperCase()) ? ' [BREAK NOT SHOWN: it fails no link]' : '';

/** How many such breaks stand on a sheet, by seat, so that a rule that never acts is seen. */
export function breakNotShownCounts(notShown: readonly BreakNotShown[] | undefined): string[] {
  const seats = ['DEFENDER', 'CHALLENGER'].filter(side => notShown?.some(b => b.side === side));
  return seats.length === 0 ? [] : [`- BREAKS that fail no link, not shown: ${seats.map(side => `${side} ${notShown!.filter(b => b.side === side).length}`).join('; ')}`];
}
