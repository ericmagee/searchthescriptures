/** What the reason of an "UNFOOTED_L4" shows of its ground, read in the form that each seat's own words ask for. Nothing here changes a grade. */
import { givenFactLack, givenFactNeither } from './given_fact.ts';
import type { LedgerLinkEntry, LedgerSide } from './verdict_ledger.ts';

export interface FootingNotShown { id: string; side: LedgerSide; lacks: string; /** The reason is of ground (c), a fact taken as given. */ given_fact?: true; /** The reason holds the form of no ground, on a seat that knows ground (c). */ neither?: true }

const TWO_LISTS = /^\W*SHOWN\s*:\s*([^;]*);\s*NOT SHOWN\s*:/i;

/**
 * The layers 1 to 3 that a list names, in every form of writing them: "[L1], [L3]", "Layers 1 and 3", "L1, 3", "Layers 1 to 3". A number
 * counts only after L or Layer, or in one row with such a number, so that a chapter, a verse or the number of a book is no layer.
 */
const LAYER_ROW = /\bL(?:AYERS?)?\s*\[?[1-3]\b\]?(?:(?:\s|,|&|\/|\+|-|\u2013|\band\b|\bto\b|\bthrough\b)+\[?(?:L(?:AYERS?)?\s*)?\[?[1-3]\b(?!\s*:|\s+[1-3]?\s*(?:Sam|Ki|Chr|Cor|Thes|Tim|Pet|Joh|Esd|Mac))\]?)*/gi;
const RANGE = /([1-3])\]?\s*(?:-|\u2013|\bto\b|\bthrough\b)\s*\[?(?:L(?:AYERS?)?\s*)?([1-3])/gi;
export function layersNamed(list: string): string[] {
  const n = new Set<number>();
  for (const [row] of list.matchAll(LAYER_ROW)) {
    for (const [d] of row.matchAll(/[1-3]/g)) n.add(Number(d));
    for (const [, from, to] of row.matchAll(RANGE)) for (let i = Number(from); i <= Number(to); i++) n.add(i);
  }
  return [...n].sort().map(i => `L${i}`);
}

/** What the reason lacks, or null where the grade is not of ground (a) or shows it. A circular step is ground (b): its reason names itself so. */
export function footingLack(l: Pick<LedgerLinkEntry, 'status' | 'reason' | 'not_entered_no_layers'>): string | null {
  if (l.status !== 'UNFOOTED_L4' || l.not_entered_no_layers) return null;
  const reason = String(l.reason ?? '').replace(/[*_`]/g, '').trim();
  const lists = TWO_LISTS.exec(reason);
  if (!lists) return /\bcircular\b/i.test(reason) ? null : '`reason` does not begin with the two lists, SHOWN and NOT SHOWN';
  const shown = layersNamed(lists[1]);
  return shown.length < 2 ? null : `\`reason\` names ${shown.join(' and ')} under SHOWN, so the link is footed by that rule`;
}

export const footingsNotShown = (links: readonly LedgerLinkEntry[] | null | undefined, side: LedgerSide): FootingNotShown[] =>
  (links || []).flatMap((l): FootingNotShown[] => {
    if (l?.side !== side) return [];
    const given = l.status === 'UNFOOTED_L4' && !l.not_entered_no_layers ? givenFactLack(side, l.reason) : null;
    if (given !== null) return given ? [{ id: l.id.trim().toUpperCase(), side, lacks: given, given_fact: true as const }] : [];
    const lacks = footingLack(l);
    return lacks ? [{ id: l.id.trim().toUpperCase(), side, lacks, ...(givenFactNeither(side, l.reason) ? { neither: true as const } : {}) }] : [];
  });
