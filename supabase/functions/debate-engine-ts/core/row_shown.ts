/**
 * The checks of the first page take what that page asks for (Walls 21836, 21837). It asks for the rows quoted, so a row stands shown by its own
 * words, three or more in quotation marks, that stand in a verse of the record, as well as by its address. It asks that a weakest point be one of the
 * listed lines or give their numbers, so a point whose ASSUMES is a listed fact, that fact and no other, is that line. No grade is read here:
 * a grade still needs the address, and its return says so. Each seat by its own setting.
 */
import { challengerNoAddressLine, challengerRowShownOn } from './row_shown_challenger.ts';
import { defenderNoAddressLine, defenderRowShownOn } from './row_shown_defender.ts';

export const NO_ROW_QUOTED = '`reason` quotes no row after ROWS GIVE';
export const rowShownOn = (side: unknown): boolean => (side === 'DEFENDER' ? defenderRowShownOn() : side === 'CHALLENGER' && challengerRowShownOn());
export const noAddressLine = (side: unknown, id: string): string => (side === 'DEFENDER' ? defenderNoAddressLine(id) : challengerNoAddressLine(id));

const plain = (s: string): string => s.toLowerCase().replace(/[\u2018\u2019']/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const after = (ground: unknown, from: RegExp, to: RegExp): string => String(ground ?? '').replace(/[*_`]/g, '').split(from)[1]?.split(to)[0] ?? '';
type Kjv = (ref: string, quote: string) => boolean | 'OK' | 'MISMATCH' | 'ENGINE_FAULT';
/** Whether words stand in a verse of the record: in the book of verses, or in the words that the rounds quote beside its address (`laid`). */
export function standsInRecordVerse(words: string, refs: ReadonlySet<string>, laid: (ref: string) => string | null, kjv?: Kjv): boolean {
  const inBook = (ref: string): boolean => ([true, 'OK'] as unknown[]).includes(kjv?.(ref, `"${words}"`));
  return [...refs].some(ref => inBook(ref) || ` ${plain(laid(ref) ?? '')} `.includes(` ${plain(words)} `));
}
/** Without `inRecord` there is nothing to read the words in, and the address is asked for as before. */
export function rowQuotedFromRecord(side: unknown, ground: unknown, inRecord?: (words: string) => boolean): boolean {
  if (!rowShownOn(side) || !inRecord) return false;
  return [...after(ground, /\bROWS\s+GIVE\s*:/i, /$^/).matchAll(/["\u201C]([^"\u201C\u201D]+)["\u201D]/g)].some(([, q]) => plain(q).split(' ').length >= 3 && inRecord(q));
}

/** The words of a fact in their order, the endings of a verb aside ("carries", "carried"). */
const factOf = (s: string): string => plain(s.replace(/^\s*\d+\.\s*/, '')).replace(/^that /, '').split(' ').map(w => w.replace(/(?:ies|ied|y)$/, 'i').replace(/(?<=..)(?:es|ed|s|d|e)$/, '')).join(' ');
export function namesListedFact(side: unknown, point: { fault?: unknown; unfooted_ground?: unknown }, facts: readonly string[]): boolean {
  if (!rowShownOn(side) || point.fault !== 'UNFOOTED') return false;
  const said = factOf(after(point.unfooted_ground, /\bASSUMES\s*:/i, /\bROWS\s+GIVE\s*:/i));
  return said.split(' ').length >= 3 && facts.some(f => factOf(f) === said);
}
