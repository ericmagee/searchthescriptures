/**
 * The facts of each entry that counts or concedes against a side, printed on that side's own page in Rounds 3 and 4 (no
 * entry is made before Round 2 is read) and before its appeal (plan of the appeal, 3.3; the operator's card of 06:11 CST
 * 12-26; Walls 19671 A, 19675). Everything is read from the record; nothing is judged here. Both sides alike.
 */
import { computePhase2ConcedeCounts, countedLinesOf, extractEnclosingBlock, formatBadTestimonyClassPlain } from './bad_testimony_dashboard.ts';
import type { BadTestimonyDashboardState, BadTestimonySide, Phase2LedgerEntry } from './bad_testimony_dashboard.ts';
import { readersOfReply, replyToEntry } from './entry_reply.ts';
import { withdrawalsOf } from './record_repairs.ts';

type Rounds = Record<string, string | null | undefined>;

export const entryFactsEnabled = (): boolean =>
  /^(?:1|true|yes|on)$/i.test(String((globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.DEBATERS_ENTRY_FACTS_ENABLED ?? '').trim());

const flat = (s: unknown): string => String(s ?? '').replace(/\s+/g, ' ').trim();
const said = (round: string, words: unknown): string => `[${round}] "${flat(words)}"`;
const tagged = (round: string, words: unknown): string => (/^\[(?:CR|DR)[1-4]\]/.test(flat(words)) ? flat(words) : said(round, words));

/** The lines that made the count, each with its round: the first line, then the last ones, as the count itself takes them. */
export function countedSightings(e: Phase2LedgerEntry): Array<{ round: string; quote: string }> {
  const all = e.laid_sightings?.length ? e.laid_sightings : e.laid_quotes.map((quote, i) => ({ round: e.laid_in_rounds[i] || e.round, quote }));
  if (all.length === 0) return [{ round: e.round, quote: e.quote }];
  return all.length <= e.count ? all : all.filter((_, i) => i === 0 || i > all.length - e.count);
}

function factsOf(e: Phase2LedgerEntry, rounds: Rounds, conceded: string[]): string[] {
  const own = Object.keys(rounds).filter(r => r.startsWith(e.side === 'DEFENDER' ? 'CR' : 'DR')).sort();
  const lines = own.flatMap(round => String(rounds[round] || '').split(/\r?\n/).filter(l => l.trim()).map((quote, num) => ({ num, round, quote })));
  const block = extractEnclosingBlock(String(rounds[e.round] || ''), e.quote).trim();
  const refused = e.answer_refused;
  // The record holds the answer that a reader found; where none did, the code looks in the rounds after the entry was shown.
  const found = own.filter(r => Number(r[2]) > e.entered_after_round).map(round => ({ round, words: replyToEntry([e.quote, ...e.laid_quotes], String(rounds[round] || '').replace(/\r\n/g, '\n')) })).filter(x => x.words).pop();
  const answer = refused?.words ? said(refused.round, refused.words) : e.response_quote && e.response_round ? tagged(e.response_round, e.response_quote) : found ? said(found.round, found.words) : 'NONE FOUND';
  const reason = e.class === 'CLASS 1' ? flat(e.card?.l4_footing?.disputed_ground_used) : '';
  const withdrew = withdrawalsOf({ round: e.round, line: e.quote }, lines).map(w => said(w.round, w.quote));
  return [
    `ENTRY ${e.num} | ${formatBadTestimonyClassPlain(e.class)} | ${flat(e.link_id) ? `LINK ${flat(e.link_id).replace(/^LINK\s+/i, '')}` : 'NO LINK'} | counts ${e.count} | entered after Round ${e.entered_after_round}`,
    `THE LINE CHARGED: ${said(e.round, e.quote)}`,
    ...(block && flat(block) !== flat(e.quote) ? [`ITS BLOCK AS IT STOOD IN [${e.round}]:`, block] : []),
    ...(reason && !/^NONE/i.test(reason) ? [`THE REASON OF THE STEP, AS THE ADMIN COPIED IT: ${reason}`] : []),
    `WHAT MADE THE COUNT: ${countedSightings(e).map((s, i) => `(${i + 1}) ${said(s.round, s.quote)}`).join(' ')}`,
    `YOUR ANSWER: ${answer}`,
    ...(refused && (refused.words || refused.admin.taken || refused.backup.taken) ? [readersOfReply(refused)] : []),
    ...(withdrew.length > 0 ? [`YOU WITHDREW: ${withdrew.join(' ')}`] : []),
    ...(conceded.length > 0 ? [`THIS ENTRY CONCEDES ${conceded.map(id => `LINK ${id}`).join(', ')}.`] : []),
  ];
}

/** The print of one side; empty where nothing counts or concedes. */
export function entryFactsBlock(state: BadTestimonyDashboardState | null | undefined, side: BadTestimonySide, rounds: Rounds): string {
  if (!entryFactsEnabled() || !state) return '';
  const ledger = state.phase2_ledger || [];
  const counted = countedLinesOf(ledger, side);
  const keystone = state.order7_keystone?.[side];
  const entered = (state.phase2_entered_conceded || []).find(c => c.side === side && (c.page_line_nums?.length ?? 0) > 0);
  const grants = [...(keystone?.joined_lines || []), ...(keystone?.own_words_lines || [])].filter(g => entered?.page_line_nums?.includes(g.line_num));
  if (counted.length === 0 && grants.length === 0) return '';
  const { counts_by_side, entered_conceded_links } = computePhase2ConcedeCounts(ledger, [], { concedeByCountEnabled: true, rounds });
  const conceded = entered_conceded_links.filter(c => c.side === side);
  return [
    'THE RECORD OF YOUR ENTRIES. Every entry that counts or concedes against your side, read from the record. Copy from this print.',
    ...counted.flatMap(e => ['', ...factsOf(e, rounds, conceded.filter(c => c.line_nums?.includes(e.num)).map(c => c.id))]),
    ...(grants.length > 0
      ? ['', `KEYSTONE CONCEDE | LINK ${entered!.id} | entered after Round 4`, 'YOUR LINES ON WHICH IT RESTS:', ...grants.map(g => `(line ${g.line_num}) ${said(g.round, g.line)}`)]
      : []),
    '',
    `YOUR COUNT: ${counts_by_side[side]}.${conceded.length > 0 ? ` Conceded by count: ${conceded.map(c => `LINK ${c.id}`).join(', ')}.` : ''}`,
  ].join('\n');
}
