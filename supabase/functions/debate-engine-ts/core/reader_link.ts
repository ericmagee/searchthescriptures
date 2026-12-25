/**
 * The reader names the link of a charged line (Wall 18682 F, 18686 E; words: W1, Wall 18687 B). After Round 3 it is shown
 * the declared links of both sides as the judges grade them, and chooses the one whose own step the line is, or NONE.
 * Before that, code took the first block of Round 3 that repeats the words, also where the step belongs to another link.
 */
import { extractCanonicalChecklist } from './verdict_ledger.ts';
import type { CanonicalChecklist } from './verdict_ledger.ts';

export const readerNamesLinkEnabled = (
  env: Record<string, string | undefined> = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env || {},
): boolean => /^(?:1|true|yes|on)$/i.test(String(env.READER_NAMES_LINK_ENABLED ?? '').trim());

export const READER_LINK_WORDS =
  '`link`: the number, from the list DECLARED LINKS, of the link whose own step this line is. A step repeated under another link still belongs to the link that declares it. Where it is the step of none of them, NONE.';
const FIELD = '"link":"<the number, or NONE>"';

type Rounds = Record<string, string | null | undefined>;

/** The list and the words, before the rounds. Nothing before Round 3, whose text gives the numbers that the judges use. */
export function declaredLinksBlock(rounds: Rounds | null | undefined, afterRound: number | undefined): string[] {
  if (!readerNamesLinkEnabled() || !rounds || (afterRound ?? 4) < 3 || !String(rounds.DR3 || '').trim()) return [];
  const list = extractCanonicalChecklist(rounds);
  return [
    'DECLARED LINKS',
    ...[...list.defender_links, ...list.challenger_links].map(l => `${l.id}: ${String(l.claim).replace(/\s+/g, ' ').trim().replace(/^[DC]\d{1,2}:\s*/, '')}`),
    READER_LINK_WORDS,
    '',
  ];
}

export function withLinkField(prompt: string, after: string): string {
  if (!prompt || !readerNamesLinkEnabled()) return prompt;
  const parts = prompt.split(after);
  if (parts.length === 2) return `${parts[0]}${after},${FIELD}${parts[1]}`;
  console.warn(`[debate-engine-ts] READER LINK: a place was not found once (${parts.length - 1}): ${after.slice(0, 60)}`);
  return prompt;
}

/** After Round 2 there is no list yet, so the field is not asked for. */
export const linkFieldFor = (prompt: string, afterRound: number): string => (afterRound < 3 ? prompt.replace(`,${FIELD}`, '') : prompt);

/** The answer as given: a link id, NONE, or null where the reader gave none that can be read. */
export function linkSaid(raw: unknown): string | null {
  if (!readerNamesLinkEnabled()) return null;
  const s = String(raw ?? '').trim().toUpperCase().replace(/^LINK\s+/, '');
  return s === 'NONE' || /^(?:[DC]\d{1,2}|CK)$/.test(s) ? s : null;
}

/**
 * The link of a line. One that stands under its own heading keeps that link, for a number and for NONE (Wall 18694 B 1).
 * The Challenger's lines of Rounds 1 and 2 have no heading with the judges' numbers: there the word of the reader decides, NONE too.
 */
export function linkOf(side: string, round: string, said: string | null | undefined, found: string | null, list: CanonicalChecklist, rounds: Rounds): string | null {
  if (!readerNamesLinkEnabled() || !said || !String(rounds.DR3 || '').trim()) return found;
  if (found && !(side === 'CHALLENGER' && /^DR[12]$/.test(round))) return found;
  if (said === 'NONE') return null;
  const own = side === 'DEFENDER' ? list.defender_links : list.challenger_links;
  return own.some(l => String(l.id).trim().toUpperCase() === said) ? said : found;
}

/** Two readers on one line: the same link, or the one of them that names a link; where they differ, null, and code finds it as before. */
export const linkOfTwo = (a: string | null | undefined, b: string | null | undefined): string | null =>
  a && b ? (a === b ? a : null) : a || b || null;
