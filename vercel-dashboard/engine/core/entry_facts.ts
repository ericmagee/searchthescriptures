/**
 * The facts of each entry that counts or concedes against a side, printed on that side's own page in Rounds 3 and 4 (no
 * entry is made before Round 2 is read) and before its appeal (plan of the appeal, 3.3; the operator's card of 06:11 CST
 * 12-26; Walls 19671 A, 19675). Everything is read from the record; nothing is judged here. Both sides alike.
 */
import { computePhase2ConcedeCounts, countedLinesOf, extractEnclosingBlock, formatBadTestimonyClassPlain, formatEntryLayersFromCard } from './bad_testimony_dashboard.ts';
import type { BadTestimonyDashboardState, BadTestimonySide, Phase2LedgerEntry } from './bad_testimony_dashboard.ts';
import { oneStepCountsOnceEnabled } from './circular_checks.ts';
import { plain, readersOfReply, replyToEntry } from './entry_reply.ts';
import { wordsWithdrawn } from './withdrawn_answer.ts';

type Rounds = Record<string, string | null | undefined>;

export const entryFactsEnabled = (): boolean =>
  /^(?:1|true|yes|on)$/i.test(String((globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.DEBATERS_ENTRY_FACTS_ENABLED ?? '').trim());

const flat = (s: unknown): string => String(s ?? '').replace(/\s+/g, ' ').trim();
const said = (round: string, words: unknown): string => `[${round}] "${flat(words)}"`;
const tagged = (round: string, words: unknown): string => (flat(words).startsWith(`[${round}]`) ? flat(words) : said(round, words));
const STATE: Record<string, string> = { OPEN: 'open', WITHDRAWN: 'withdrawn', NARROWED: 'narrowed', LAYERS_SHOWN: 'layers added' };

/** Where the count takes its line k from: the first line, then the last ones, where one step is counted once; else the first ones. */
export const placeOfCount = (length: number, count: number, k: number): number => (oneStepCountsOnceEnabled() && k > 0 && length > count ? length - count + k : k);

/** The lines that made the count, each with its round, as the count itself takes them. */
export function countedSightings(e: Phase2LedgerEntry): Array<{ round: string; quote: string }> {
  const all = e.laid_sightings?.length ? e.laid_sightings : e.laid_quotes.map((quote, i) => ({ round: e.laid_in_rounds[i] || e.round, quote }));
  if (all.length === 0) return [{ round: e.round, quote: e.quote }];
  return all.length <= e.count ? all : Array.from({ length: e.count }, (_, k) => all[placeOfCount(all.length, e.count, k)]);
}

/** Where a side took the line, or a later laying of it, back in its own words after it laid it: the paragraph, with its round, and the list below it where the line stands there. */
function withdrawalsOfEntry(e: Phase2LedgerEntry, own: string[], rounds: Rounds): Array<{ round: string; words: string }> {
  const lines = [{ round: e.round as string, words: e.quote }, ...e.laid_quotes.map((words, i) => ({ round: e.laid_in_rounds[i] || e.round, words }))];
  return own.flatMap(round => {
    const paras = String(rounds[round] || '').replace(/\r\n/g, '\n').split(/\n\s*\n/);
    return paras.flatMap((p, i) => {
      // "Entry 1:" before the withdrawal, or before the line that it takes back, is the head of the reply.
      const bare = p.replace(/^[\s>*_#-]*Entry\b[^":\u201c\n]{0,60}:[\s*_]*/gim, '');
      const took = (next = ''): boolean => wordsWithdrawn(bare, next).some(q => lines.some(l => l.round[2] < round[2] && ` ${plain(l.words)} `.includes(` ${plain(q)} `)));
      const list = wordsWithdrawn(bare, paras[i + 1]).length > wordsWithdrawn(bare).length ? `\n${paras[i + 1]}` : '';
      return took(paras[i + 1]) ? [{ round, words: `${p}${list}`.replace(/^[ \t]*>[ \t]?/gm, '') }] : [];
    });
  });
}

type Texts = Map<string, string>;
export interface FactsOptions {
  /** For its own side (YOUR), or for one who hears its appeal (ITS). */
  whose?: 'YOUR' | 'ITS';
  /** The round that the side is about to write; none before an appeal. */
  page?: 3 | 4;
  kjv?: Texts;
  lexicon?: Texts;
}

/** The facts of one entry (words of W1: the four texts of the appeal, draft 2, Text 1). */
export function factsOfEntry(e: Phase2LedgerEntry, rounds: Rounds, conceded: string[], { whose = 'YOUR', page, kjv, lexicon }: FactsOptions = {}): string[] {
  const own = Object.keys(rounds).filter(r => (e.side === 'DEFENDER' ? /^CR[1-4]$/ : /^DR[1-4]$/).test(r)).sort();
  const block = extractEnclosingBlock(String(rounds[e.round] || ''), e.quote).trim();
  const refused = e.answer_refused;
  // The record holds the answer that a reader found; where none did, the code looks in the rounds after the entry was shown.
  const found = own.filter(r => Number(r[2]) > e.entered_after_round).map(round => ({ round, words: replyToEntry([e.quote, ...e.laid_quotes], String(rounds[round] || '').replace(/\r\n/g, '\n')) })).filter(x => x.words).pop();
  const read = refused?.words ? said(refused.round, refused.words) : e.response_quote && e.response_round ? tagged(e.response_round, e.response_quote) : '';
  // A reader that took words which the code did not find has read that round too (AG, Wall 19758 A 3).
  const wasRead = Boolean(refused && (refused.words || refused.admin.taken || refused.backup.taken));
  const readIn = wasRead ? refused!.round : read ? e.response_round! : '';
  // A reply that is newer than the one the admins read stands behind it.
  const newer = readIn && found && found.round[2] > readIn[2] ? said(found.round, found.words) : '';
  const withdrew = withdrawalsOfEntry(e, own, rounds);
  // A withdrawal written after the entry was shown is the side's answer to it (W4, Wall 19757 A 3).
  const after = withdrew.filter(w => Number(w.round[2]) > e.entered_after_round);
  const tookBack = !read && !found && after.length > 0;
  const answer = read || (tookBack ? after.map(w => said(w.round, w.words)).join(' ') : found && !newer ? said(found.round, found.words) : page === e.entered_after_round + 1 ? 'NONE YET. This round is your turn to answer it.' : e.entered_after_round >= 4 ? 'NONE. The entry was made after the last round.' : 'NONE FOUND');
  const reason = e.class === 'CLASS 1' ? flat(e.card?.l4_footing?.disputed_ground_used) : '';
  // The open entries of the page, just above, print these layers for an entry that is open.
  const why = page && e.status === 'OPEN' ? null : formatEntryLayersFromCard(e.card, kjv, lexicon);
  const alsoWithdrew = tookBack ? withdrew.filter(w => !after.includes(w)) : withdrew;
  return [
    `ENTRY ${e.num} | ${formatBadTestimonyClassPlain(e.class)} | ${flat(e.link_id) ? `LINK ${flat(e.link_id).replace(/^LINK\s+/i, '')}` : 'NO LINK'} | counts ${e.count}${STATE[e.status] ? ` | ${STATE[e.status]}` : ''} | entered after Round ${e.entered_after_round}`,
    `THE LINE CHARGED: ${said(e.round, e.quote)}`,
    ...(why ? [`WHY IT IS ENTERED: [L1] ${flat(why.l1)} [L2] ${flat(why.l2)} [L3] ${flat(why.l3)} [L4] ${flat(why.l4)}`] : []),
    ...(block && flat(block) !== flat(e.quote) ? [`ITS BLOCK AS IT STOOD IN [${e.round}]:`, block] : []),
    ...(reason && !/^NONE/i.test(reason) ? [`THE REASON OF THE STEP, AS THE DASHBOARD ADMIN COPIED IT: ${reason}`] : []),
    `WHAT MADE THE COUNT: ${countedSightings(e).map((s, i) => `(${i + 1}) ${said(s.round, s.quote)}`).join(' ')}`,
    `${whose} ANSWER: ${answer}`,
    ...(refused && wasRead ? [readersOfReply(refused)] : []),
    ...(newer ? [`${whose} ANSWER: ${newer}`] : []),
    ...(alsoWithdrew.length > 0 ? [`${whose === 'YOUR' ? 'YOU' : 'IT'} WITHDREW: ${alsoWithdrew.map(w => said(w.round, w.words)).join(' ')}`] : []),
    ...(conceded.length > 0 ? [`THIS ENTRY CONCEDES ${conceded.map(id => `LINK ${id}`).join(', ')}.`] : []),
  ];
}

/** The concede of a side's keystone by its own lines, with those of its lines that were entered. */
export function keystoneConcedeOf(state: BadTestimonyDashboardState, side: BadTestimonySide): { id: string; lines: Array<{ line_num: number; round: string; line: string }> } | null {
  const keystone = state.order7_keystone?.[side];
  const entered = (state.phase2_entered_conceded || []).find(c => c.side === side && (c.page_line_nums?.length ?? 0) > 0);
  const lines = [...(keystone?.joined_lines || []), ...(keystone?.own_words_lines || [])].filter(g => entered?.page_line_nums?.includes(g.line_num));
  return entered && lines.length > 0 ? { id: entered.id, lines } : null;
}

/** The print of one side; empty where nothing counts or concedes. The caller asks for the switch. */
export function entryFactsBlock(state: BadTestimonyDashboardState | null | undefined, side: BadTestimonySide, rounds: Rounds, o: Omit<FactsOptions, 'whose'> = {}): string {
  if (!state) return '';
  const ledger = state.phase2_ledger || [];
  const counted = countedLinesOf(ledger, side);
  const keystone = keystoneConcedeOf(state, side);
  if (counted.length === 0 && !keystone) return '';
  const { counts_by_side, entered_conceded_links } = computePhase2ConcedeCounts(ledger, [], { concedeByCountEnabled: state.config?.concedeByCountEnabled ?? true, rounds });
  const conceded = entered_conceded_links.filter(c => c.side === side);
  return [
    'THE RECORD OF YOUR ENTRIES. Every entry that counts or concedes against your side, read from the record. Where you quote from it, quote the words with their round tag.',
    ...counted.flatMap(e => ['', ...factsOfEntry(e, rounds, conceded.filter(c => c.line_nums?.includes(e.num)).map(c => c.id), o)]),
    ...(keystone
      ? ['', `KEYSTONE CONCEDE | LINK ${keystone.id} | entered after Round 4`, 'YOUR LINES ON WHICH IT RESTS:', ...keystone.lines.map(g => `(line ${g.line_num}) ${said(g.round, g.line)}`)]
      : []),
    '',
    `YOUR COUNT: ${counts_by_side[side]}.${conceded.length > 0 ? ` Conceded by count: ${conceded.map(c => `LINK ${c.id}`).join(', ')}.` : ''}`,
  ].join('\n');
}
