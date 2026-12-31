/**
 * Where the words on a pressed link that STANDS are printed, and which reason of a "STANDS" is asked for once (Walls 22097, 22101, 22102). Each seat
 * has its own words and its own setting. What names no seat changes only where both are on. With both off every page is as before. No code sets a grade.
 */
import { missGroundReadFor } from './miss_ground_field.ts';
import type { CanonicalChecklist } from './verdict_ledger.ts';
import {
  CHALLENGER_STANDS_SHOWN_LINES, CHALLENGER_STANDS_SHOWN_OVERSIGHT, CHALLENGER_STANDS_SHOWN_WORDS, CHALLENGER_STANDS_WITHOUT_WORDS, challengerStandsCheckToo, challengerStandsShownSet,
} from './stands_shown_challenger.ts';
import {
  DEFENDER_STANDS_SHOWN_LINES, DEFENDER_STANDS_SHOWN_OVERSIGHT, DEFENDER_STANDS_SHOWN_WORDS, DEFENDER_STANDS_WITHOUT_WORDS, defenderStandsCheckToo, defenderStandsShownSet,
} from './stands_shown_defender.ts';

type Side = 'DEFENDER' | 'CHALLENGER';
type Rounds = Record<string, string | null | undefined>;
const OF = {
  DEFENDER: { words: DEFENDER_STANDS_SHOWN_WORDS, oversight: DEFENDER_STANDS_SHOWN_OVERSIGHT, lines: DEFENDER_STANDS_SHOWN_LINES, noWords: DEFENDER_STANDS_WITHOUT_WORDS, checkToo: defenderStandsCheckToo, set: defenderStandsShownSet, round: 'CR' },
  CHALLENGER: { words: CHALLENGER_STANDS_SHOWN_WORDS, oversight: CHALLENGER_STANDS_SHOWN_OVERSIGHT, lines: CHALLENGER_STANDS_SHOWN_LINES, noWords: CHALLENGER_STANDS_WITHOUT_WORDS, checkToo: challengerStandsCheckToo, set: challengerStandsShownSet, round: 'DR' },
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

const up = (s: unknown): string => String(s ?? '').trim().toUpperCase();
/** The answer checks of one press: that side, that link, a verse of the press. Nothing while the seat is off. */
export function checksOfPress(checklist: Pick<CanonicalChecklist, 'collisions' | 'pressed_verses'> | null | undefined, id: unknown, side: Side | null, sameVerse: (a: string, b: string) => boolean): string[] {
  return side && standsShownOn(side) ? checksAtPress(checklist, id, side, sameVerse) : [];
}
function checksAtPress(checklist: Pick<CanonicalChecklist, 'collisions' | 'pressed_verses'> | null | undefined, id: unknown, side: Side, sameVerse: (a: string, b: string) => boolean): string[] {
  const c = checklist?.collisions?.find(x => up(x.id) === up(id));
  if (!c) return [];
  const link = up(side === 'DEFENDER' ? c.def_link : c.chal_link);
  return (checklist?.pressed_verses || [])
    .filter(v => v.side === side && up(v.target_link) === link && [c.verse, ...(c.verses || [])].some(w => sameVerse(w, v.verse)))
    .map(v => up(v.id));
}
const VETO_WITH_CHECK = { DEFENDER: 'STANDS_VETO_WITH_CHECK_DEFENDER_ENABLED', CHALLENGER: 'STANDS_VETO_WITH_CHECK_CHALLENGER_ENABLED' } as const;
/** The seat's setting: a veto of a "STANDS" goes to the judge where an answer check of that link at a verse of that press is vetoed too (Wall 22201, 3). */
export const standsVetoGoesWithCheck = (
  checklist: Pick<CanonicalChecklist, 'collisions' | 'pressed_verses'> | null | undefined, id: unknown, side: Side | null, vetoedChecks: readonly string[], sameVerse: (a: string, b: string) => boolean,
): boolean => {
  if (!side || (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.[VETO_WITH_CHECK[side]] !== 'true') return false;
  const vetoed = new Set(vetoedChecks.map(up));
  return checksAtPress(checklist, id, side, sameVerse).some(v => vetoed.has(v));
};
const NO_GRADE_WANTED = 'This return asks for no particular grade.';
/** The return line of a "STANDS" names the checks that a changed press rests on, so that a reply on them is taken. */
export const withCheckToo = (side: Side, line: string, ids: readonly string[] | undefined): string =>
  standsShownOn(side) && ids && ids.length > 0
    ? put(line, NO_GRADE_WANTED, `${OF[side].checkToo(ids)} ${NO_GRADE_WANTED}`)
    : line;
/** The order that the other grades stay, in a return for the items at fault alone: it leaves open the checks that such a line names. */
export const otherGradesStay = (defects: ReadonlyArray<{ code: string; also_ids?: string[] }>): string =>
  defects.some(d => d.code === 'STANDS_REASON_RETURN' && (d.also_ids || []).length > 0)
    ? 'Your other grades stay as given, except any answer check named above.'
    : 'Your other grades stay as given.';
