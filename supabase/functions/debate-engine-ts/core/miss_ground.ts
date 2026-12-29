/**
 * The ground of a "MISSES", as a judge gives it, and the tools that look its quotes up in the rounds (Wall 20939). Each seat has
 * its own rule and its own words in its own file; nothing here decides a grade or fails a link.
 */
import { extractAllCanonicalKjvRefs, extractLaidRowsAtVerse } from './panel_pipeline.ts';
import type { LedgerSide } from './verdict_ledger.ts';

export type { MissGround } from './miss_ground_field.ts';
type Rounds = Record<string, string | null | undefined>;

const plain = (s: unknown): string =>
  String(s ?? '')
    .replace(/[*_`[\]]+/g, '')
    .replace(/[\u2018\u2019]/g, "'")
    .toLowerCase()
    .replace(/[^a-z0-9']+/g, ' ')
    .trim();

/** Whether quoted words stand in a text; a quote cut by "..." is looked up piece by piece. One word alone is no quote. */
export function wordsStandIn(words: unknown, text: unknown): boolean {
  const pieces = String(words ?? '').split(/\.\s?\.\s?\.|\u2026/).map(plain).filter(Boolean);
  if (pieces.join(' ').split(' ').length < 2) return false;
  const t = ` ${plain(text)} `;
  return pieces.every(p => t.includes(` ${p} `));
}

const letterOf = (side: LedgerSide): string => (side === 'DEFENDER' ? 'CR' : 'DR');
const LATER = [2, 3, 4];

/** What a side says after its opening: Rounds 2, 3 and 4 with the close. */
export const laterRounds = (rounds: Rounds, side: LedgerSide): Array<{ round: number; text: string }> =>
  LATER.map(round => ({ round, text: String(rounds[`${letterOf(side)}${round}`] ?? '') })).filter(r => r.text.trim());

/** All that a side wrote, its opening included: a link that is answered or withdrawn may be quoted from there. */
export const wholeSide = (rounds: Rounds, side: LedgerSide): string =>
  [1, ...LATER].map(n => String(rounds[`${letterOf(side)}${n}`] ?? '')).join('\n');

const HEAD = /^\s*(?:#{1,6}\s|[*_\-\u2022]*\s*ANSWER\s*:|[*_\-\u2022]*\s*LINK\s+\d+\b)/i;
const refKeys = (s: string): string[] => extractAllCanonicalKjvRefs(s).map(r => `${r.book} ${r.chapter}:${r.verse}`.toLowerCase());

/** The first sentence of an answer to one of `verses` in which the words stand. A line that only repeats the press ("MEANS [DR2]: ...") is passed over. */
export function sentenceThatHolds(words: string, rounds: Rounds, side: LedgerSide, verses: readonly string[]): { round: number; sentence: string } | null {
  const wanted = new Set(verses.flatMap(refKeys));
  for (const { round, text } of laterRounds(rounds, side)) {
    let inBlock = false;
    for (const line of text.split(/\r?\n/)) {
      if (HEAD.test(line)) inBlock = refKeys(line).some(k => wanted.has(k));
      if (!inBlock || HEAD.test(line) || /^[\s#*_\-\u2022>`]*MEANS\b/i.test(line)) continue;
      if (!wordsStandIn(words, line)) continue;
      const sentence = line.split(/(?<=[.!?]["\u201D)]?)\s+/).find(s => wordsStandIn(words, s)) || line;
      return { round, sentence: sentence.trim() };
    }
  }
  return null;
}

/** The verses a side laid in its answers to this verse and that no entry of `rows_answered` names. */
export function rowsNotNamed(named: readonly string[] | undefined, rounds: Rounds, side: LedgerSide, verse: string): string[] {
  const later: Rounds = Object.fromEntries(LATER.map(n => [`${letterOf(side)}${n}`, rounds[`${letterOf(side)}${n}`]]));
  const said = new Set((named || []).flatMap(refKeys));
  return extractLaidRowsAtVerse(later as Record<string, string | null | undefined>, side, verse).laid.filter(r => !refKeys(r).every(k => said.has(k)));
}
