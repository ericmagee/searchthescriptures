/**
 * Where the words on a pressed link that STANDS are printed, and which reason of a "STANDS" is asked for once (Walls 22097, 22101, 22102). Each seat
 * has its own words and its own setting. What names no seat changes only where both are on. With both off every page is as before. No code sets a grade.
 */
import { missGroundReadFor } from './miss_ground_field.ts';
import {
  CHALLENGER_STANDS_SHOWN_LINES, CHALLENGER_STANDS_SHOWN_OVERSIGHT, CHALLENGER_STANDS_SHOWN_WORDS, CHALLENGER_STANDS_WITHOUT_WORDS, challengerStandsShownSet,
} from './stands_shown_challenger.ts';
import {
  DEFENDER_STANDS_SHOWN_LINES, DEFENDER_STANDS_SHOWN_OVERSIGHT, DEFENDER_STANDS_SHOWN_WORDS, DEFENDER_STANDS_WITHOUT_WORDS, defenderStandsShownSet,
} from './stands_shown_defender.ts';

type Side = 'DEFENDER' | 'CHALLENGER';
type Rounds = Record<string, string | null | undefined>;
const OF = {
  DEFENDER: { words: DEFENDER_STANDS_SHOWN_WORDS, oversight: DEFENDER_STANDS_SHOWN_OVERSIGHT, lines: DEFENDER_STANDS_SHOWN_LINES, noWords: DEFENDER_STANDS_WITHOUT_WORDS, set: defenderStandsShownSet, round: 'CR' },
  CHALLENGER: { words: CHALLENGER_STANDS_SHOWN_WORDS, oversight: CHALLENGER_STANDS_SHOWN_OVERSIGHT, lines: CHALLENGER_STANDS_SHOWN_LINES, noWords: CHALLENGER_STANDS_WITHOUT_WORDS, set: challengerStandsShownSet, round: 'DR' },
} as const;

/** The words lead to the ground of a "MISSES", so they stand only where that ground is on the page. */
export const standsShownOn = (side: Side): boolean => OF[side].set() && missGroundReadFor(side);
const bothOn = (): boolean => standsShownOn('DEFENDER') && standsShownOn('CHALLENGER');

/** A page that does not hold a line once is an error, never a page with two measures. */
function put(text: string, from: string, to: string): string {
  if (text.split(from).length !== 2) throw new Error(`STANDS_SHOWN: the page does not hold once: ${from.slice(0, 80)}`);
  return text.replace(from, () => to);
}
const putAll = (text: string, lines: ReadonlyArray<readonly [string, string]>): string => lines.reduce((t, [from, to]) => put(t, from, to), text);

/** The seat's own lines: in the ground of a "MISSES", in the reason of a "STANDS", in its text on a break by meaning. */
export const withStandsShownLines = (side: Side, place: keyof (typeof OF)[Side]['lines'], text: string): string =>
  standsShownOn(side) ? putAll(text, OF[side].lines[place]) : text;
/** Under the ground of a "MISSES". */
export const standsShownWords = (side: Side, oversight: boolean): string[] =>
  standsShownOn(side) ? [OF[side].words, ...(oversight ? [OF[side].oversight] : [])] : [];

const NEITHER: readonly [string, string] = [
  'Another reading that leaves the link agreeing with the meaning of every pressed verse is neither case.',
  'Where the side showed that its link agrees with the meaning of every pressed verse, another reading is neither case.',
];
/** Commitment 7 of the judges' agreement, in each of its copies. */
const AGREEMENT: ReadonlyArray<readonly [string, string]> = [
  [
    "a link that agrees with the meaning of every verse pressed there STANDS, also where the other side's link agrees with it: such a press has shown no fault in the link.",
    "a link STANDS there where the side that holds it showed how it agrees with the meaning of every verse pressed there, also where the other side's link agrees with it.",
  ],
  NEITHER,
  ['where the inference of the link stands on at least two of the lower layers', 'where the step of the link that the press speaks to stands on at least two of the lower layers'],
];
/** The rule on footing and breaks, read by the judges, the Central Enforcer and Final Oversight. */
const FOOTING: ReadonlyArray<readonly [string, string]> = [
  [
    'Where the link agrees with the meaning of the pressed verses, read together, the link "STANDS" at that point, also where the other side\'s link agrees with them. The ground is that fit, shown in the layers;',
    'Where the side that holds the link showed how it agrees with the meaning of the pressed verses, read together, the link "STANDS" at that point, also where the other side\'s link agrees with them. The ground is that showing, laid in the layers;',
  ],
  [
    '"STANDS" says that this press has shown no fault in the link; it does not say that the link is proved.',
    '"STANDS" says that the side showed how its link agrees with the verse pressed there; it does not say that the link is proved.',
  ],
  NEITHER,
  ['Where the inference of the link stands on at least two of the lower layers', 'Where the step of the link that the press speaks to stands on at least two of the lower layers'],
  ['Where the inference so stands,', 'Where that step so stands,'],
];
export const standsShownAgreement = (text: string): string => (bothOn() ? putAll(text, AGREEMENT) : text);
export const standsShownFooting = (text: string): string => (bothOn() ? putAll(text, FOOTING) : text);

const plain = (s: unknown): string[] =>
  String(s ?? '').replace(/[*_`[\]]+/g, '').replace(/[\u2018\u2019]/g, "'").toLowerCase().replace(/[^a-z0-9']+/g, ' ').trim().split(' ').filter(Boolean);
/** Whether six words in a row of `reason` stand in a round of the side that holds the link. */
export function holdsWordsOfSide(reason: unknown, rounds: Rounds, side: Side): boolean {
  const said = plain(reason);
  const own = [1, 2, 3, 4].map(n => ` ${plain(rounds[`${OF[side].round}${n}`]).join(' ')} `);
  return said.some((_, i) => i + 6 <= said.length && own.some(r => r.includes(` ${said.slice(i, i + 6).join(' ')} `)));
}
/** What the reason of a "STANDS" lacks, or nothing. Without the rounds nothing is asked. */
export const standsWithoutWords = (reason: unknown, rounds: Rounds | undefined, side: unknown): string =>
  (side === 'DEFENDER' || side === 'CHALLENGER') && standsShownOn(side) && rounds && [1, 2, 3, 4].some(n => rounds[`${OF[side].round}${n}`]) && !holdsWordsOfSide(reason, rounds, side) ? OF[side].noWords : '';
/** Whether a return asked for those words, and not for a reason that was missing. */
export const isWithoutWords = (line: unknown): boolean => Object.values(OF).some(s => String(line ?? '').includes(s.noWords));
