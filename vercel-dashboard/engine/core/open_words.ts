/**
 * The words that an "UNDERDETERMINED" leaves open (W1, Wall 21326; W3, Wall 21321 B; AG, Wall 21325). They stand in `layers.open_words`, since
 * `reason` is short. Code looks them up in the rounds of the right side: six words in a row. Each seat has its own rule and words in its own file;
 * nothing here changes a grade.
 */
import type { LedgerSide } from './verdict_ledger.ts';

type Rounds = Record<string, string | null | undefined>;
/** An undecided press as a judge or the Central Enforcer gave it. */
export interface UndecidedPress { id: string; side: LedgerSide | null; reason: string; open_words: string }
export interface OpenWordsReturn { id: string; line: string }

const RUN = 6;
// Matthew 1:20, 1 Corinthians 5:7-8, Luke 1: a reference is one word, and none of the words that count.
const REFERENCE = /\b(?:[1-4]\s+)?[A-Z][a-z]+(?:\s+of\s+Solomon)?\.?\s+\d+(?::\d+(?:\s*[-\u2013,]\s*\d+(?![\d:]))*)?/g;
const JOINS = new Set(['ref', 'and', 'or', 'with', 'to', 'in', 'at', 'see', 'the', 'l1', 'l2', 'l3', 'l4']);

const wordsOf = (s: unknown): string[] =>
  String(s ?? '')
    .replace(/[*_`]+/g, '')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(REFERENCE, ' ref ')
    .toLowerCase()
    .replace(/[^a-z0-9']+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean);

/** Whether six words in a row of `given` stand in a row in one of `texts`; a run that is references and the words that join them does not count. */
export function sixWordsStand(given: unknown, texts: readonly (string | null | undefined)[]): boolean {
  const words = wordsOf(given);
  const said = texts.map(t => ` ${wordsOf(t).join(' ')} `);
  for (let i = 0; i + RUN <= words.length; i++) {
    const run = words.slice(i, i + RUN);
    if (run.filter(w => !JOINS.has(w)).length < 3) continue;
    if (said.some(t => t.includes(` ${run.join(' ')} `))) return true;
  }
  return false;
}

/** All that a side said, round by round. */
export const roundsOfSide = (rounds: Rounds, side: LedgerSide): string[] =>
  [1, 2, 3, 4].map(n => String(rounds[`${side === 'DEFENDER' ? 'CR' : 'DR'}${n}`] ?? ''));

/** The case that a ground names, or none. */
export const caseOfGround = (reason: string): '' | 'a' | 'b' => (/^\s*OPEN\s*:\s*\(([ab])\)/i.exec(reason)?.[1]?.toLowerCase() ?? '') as '' | 'a' | 'b';

/** `open_words` of an entry as it was given. */
export function openWordsOf(layers: unknown): string {
  const w = layers && typeof layers === 'object' && !Array.isArray(layers) ? (layers as Record<string, unknown>).open_words : '';
  return typeof w === 'string' ? w.trim() : '';
}
