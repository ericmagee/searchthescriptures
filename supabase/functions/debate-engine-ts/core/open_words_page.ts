/** Where the words on `open_words` stand on a page, and the return on them: each seat by its own file. With no seat on, there is none. */
import { DEFENDER_OPEN_WORDS, defenderOpenWordsOn, defenderOpenWordsReturns } from './open_words_defender.ts';
import { CHALLENGER_OPEN_WORDS, challengerOpenWordsOn, challengerOpenWordsReturns } from './open_words_challenger.ts';
import { openWordsOf, type OpenWordsReturn, type UndecidedPress } from './open_words.ts';
import type { LedgerSide } from './verdict_ledger.ts';

const seatsOn = () => [
  ...(defenderOpenWordsOn() ? [{ side: 'DEFENDER' as LedgerSide, words: DEFENDER_OPEN_WORDS, returns: defenderOpenWordsReturns }] : []),
  ...(challengerOpenWordsOn() ? [{ side: 'CHALLENGER' as LedgerSide, words: CHALLENGER_OPEN_WORDS, returns: challengerOpenWordsReturns }] : []),
];
export const openWordsOn = (): boolean => seatsOn().length > 0;
/** For the pages that grade: the judges and the Central Enforcer. */
export const openWordsLines = (indent: string): string[] => seatsOn().map(s => `${indent}${s.words}`);
/** The same field inside `layers` of a return form, or nothing. */
export const openWordsField = (): string => (openWordsOn() ? '"open_words":"... on UNDERDETERMINED",' : '');

export function openWordsReturns(
  collisions: ReadonlyArray<{ id: unknown; side: LedgerSide | null; grade: unknown; reason?: unknown; layers?: unknown }>,
  rounds: Record<string, string | null | undefined> | null | undefined,
): OpenWordsReturn[] {
  if (!rounds || !openWordsOn()) return [];
  const up = (v: unknown): string => String(v ?? '').trim().toUpperCase();
  const open: UndecidedPress[] = collisions
    .filter(c => up(c.grade) === 'UNDERDETERMINED' && up(c.id))
    .map(c => ({ id: up(c.id), side: c.side, reason: String(c.reason ?? ''), open_words: openWordsOf(c.layers) }));
  return seatsOn().flatMap(s => s.returns(open, rounds));
}

/** The field goes with the layers of its item, on an "UNDERDETERMINED" alone, while a seat reads it. */
export function withOpenWords<T>(layers: T | undefined, item: unknown, grade: unknown): T | undefined {
  if (!openWordsOn() || !/^\s*UNDERDETERMINED\b/i.test(String(grade ?? ''))) return layers;
  const open_words = openWordsOf((item as { layers?: unknown } | null | undefined)?.layers);
  return open_words ? ({ ...(layers || {}), open_words } as T) : layers;
}
/** The form of a reply with the field in the layers of its undecided collision, so that it is seen at the first asking (AG, Wall 21371 B 1). */
export function withOpenWordsInForm(form: string): string {
  if (!openWordsOn()) return form;
  return form.replace(/\{"id":"P1",[^\n]*?(?=\{"id":|\]|$)/gm, item =>
    item.includes('UNDERDETERMINED') ? item.replace('"layers":{', () => `"layers":{${openWordsField()}`) : item);
}
export const openWordsText = (layers: { open_words?: string } | null | undefined): string => (layers?.open_words ? `WORDS LEFT OPEN: "${layers.open_words}"` : '');
