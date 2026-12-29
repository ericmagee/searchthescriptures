/** Where the words on the ground of a "MISSES" stand on a page: each seat's own text, from its own file, with one reply form. With no seat on, every page stays byte for byte. */
import { CHALLENGER_MISS_GROUND_WORDS, challengerMissGroundOn } from './miss_ground_challenger.ts';
import { DEFENDER_MISS_GROUND_WORDS, defenderMissGroundOn } from './miss_ground_defender.ts';
import { MISS_GROUND_FORM } from './miss_ground_field.ts';
import type { GroundNotShown } from './miss_ground_defender.ts';

const FORM_LINE = `Every "MISSES" on such a link holds also: \`${MISS_GROUND_FORM}\`.`;

/** The lines to add under the rule on answer checks; the form is for the pages that grade, not for Final Oversight. */
export function missGroundLines(indent: string, withForm: boolean): string[] {
  const words = [...(defenderMissGroundOn() ? [DEFENDER_MISS_GROUND_WORDS] : []), ...(challengerMissGroundOn() ? [CHALLENGER_MISS_GROUND_WORDS] : [])];
  return words.length === 0 ? [] : [...words, ...(withForm ? [FORM_LINE] : [])].map(w => `${indent}${w}`);
}

/** The mark of such a "MISSES" on the sheet, naming the condition that it does not meet. */
export function missGroundMark(id: string, notShown: readonly GroundNotShown[] | undefined): string {
  const g = notShown?.find(x => x.id.trim().toUpperCase() === id.trim().toUpperCase());
  return !g ? '' : g.not_on_link ? ' [NOT ON THIS LINK: it fails no link]' : ' [GROUND NOT SHOWN: it fails no link]';
}

/** How many such misses stand on a sheet, by seat, so that a rule that never acts is seen. */
export function missGroundCounts(notShown: readonly GroundNotShown[] | undefined): string[] {
  if (!notShown?.length) return [];
  const seats = ['DEFENDER', 'CHALLENGER'].filter(side => notShown.some(g => g.side === side));
  const n = (side: string, off: boolean): number => notShown.filter(g => g.side === side && Boolean(g.not_on_link) === off).length;
  return [`- MISSES that fail no link: ${seats.map(side => `${side} ground not shown ${n(side, false)}, not on this link ${n(side, true)}`).join('; ')}`];
}
