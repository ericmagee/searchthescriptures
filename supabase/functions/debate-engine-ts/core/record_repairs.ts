/**
 * Three small repairs of the record after the first debate of 12-24 (Wall 18565 R5 and R7, 18573 R10), both sides alike.
 */
import type { EnteredConcededLinkRef } from './verdict_ledger.ts';
import { TAKES_BACK_VERB, withoutListMark } from './entry_reply.ts';

const on = (name: string): boolean =>
  /^(?:1|true|yes|on)$/i.test(
    String((globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.[name] ?? '').trim(),
  );

const WITHDRAWS = new RegExp(`^(?:(?:and|so|therefore),?\\s+)?I\\s+(?:also\\s+|now\\s+|therefore\\s+)?${TAKES_BACK_VERB}\\b(.*)$`, 'is');

/** R7: a link that is entered conceded and graded CONCEDED bears the grade the page calls for, whatever fault the judge named in it. */
export function enteredConcedeStands(
  linkId: string,
  status: string | null | undefined,
  entered: EnteredConcededLinkRef[] | null | undefined,
): boolean {
  if (!on('ENTERED_CONCEDE_SETTLES_FAULT_ENABLED') || status !== 'CONCEDED') return false;
  const id = linkId.trim().toUpperCase();
  return (entered || []).some(e => e.id.trim().toUpperCase() === id);
}

const plain = (s: string): string => s.toLowerCase().replace(/[^a-z0-9\s]+/g, ' ').replace(/\s+/g, ' ').trim();
const roundNo = (tag: string): number => Number(tag.replace(/\D/g, '')) || 0;

/**
 * The quotes that stand after "I withdraw" in the sentence it opens. None is given where that sentence or the next one
 * holds "nothing", "not", "never" or "refuse" outside a quote (Wall 18616 B): a doubtful line is left out, never charged.
 */
function withdrawnQuotes(text: string): string[] {
  const quotes: string[] = [];
  const masked = text.replace(/["\u201C]([^"\u201C\u201D]+)["\u201D]/g, (_m, q: string) => {
    quotes.push(q);
    return `\u0001${quotes.length - 1}\u0002${/[.?!]\s*$/.test(q) ? '.' : ''}`;
  });
  const sentences = masked.replace(/\*+/g, '').split(/(?<=[.?!])\s+(?=[A-Z[\u0001])|\n+/).map(withoutListMark).filter(Boolean);
  const refused = (x: string | undefined): boolean => /\b(?:nothing|not|never|refuse[ds]?|cannot|none)\b|n['\u2019]t\b/i.test(x || '');
  return sentences.flatMap((x, i) => {
    const w = x.match(WITHDRAWS);
    if (!w || refused(x) || refused(sentences[i + 1])) return [];
    return [...w[1].matchAll(/\u0001(\d+)\u0002/g)].map(m => quotes[Number(m[1])]);
  });
}

/**
 * R5, information only: the latest line of a side, in a later round, that withdraws and quotes five words or more of the
 * line its keystone was entered on. The entry stands on its own line; this one concedes nothing.
 */
export function latestWithdrawalOf<G extends { num: number; round: string; quote: string }>(
  line: { round: string; line: string },
  ownLines: G[] | null | undefined,
): G | null {
  return on('KEYSTONE_LATEST_WITHDRAWAL_ENABLED') ? withdrawalsOf(line, ownLines)[0] || null : null;
}

/** All of them, the latest first. */
export function withdrawalsOf<G extends { num: number; round: string; quote: string }>(line: { round: string; line: string }, ownLines: G[] | null | undefined): G[] {
  const entered = ` ${plain(line.line)} `;
  const hits = (ownLines || []).filter(
    g =>
      roundNo(g.round) > roundNo(line.round) &&
      withdrawnQuotes(g.quote).some(m => {
        const q = plain(m);
        return q.split(' ').length >= 5 && entered.includes(` ${q} `);
      }),
  );
  return hits.sort((a, b) => roundNo(b.round) - roundNo(a.round) || b.num - a.num);
}

export const withdrawalLine = (g: { num: number; round: string; quote: string }): string =>
  `FOR INFORMATION, line ${g.num}: that side later wrote of these words. [${g.round}] "${g.quote}"`;

/** R10: the numbers a judge answered in its first request. The sign-off record read only the judge's last reply. */
export function storedAnswerNums(acks: Array<{ num: number }> | null | undefined): number[] {
  return on('SIGNOFF_READS_STORED_ANSWERS_ENABLED') ? (acks || []).map(a => a.num).filter(n => Number.isFinite(n)) : [];
}

interface SignOffLike {
  required_entry_ids: string[];
  missing_entry_ids: string[];
  passed_over_lines: string[];
  status: string;
  reviewed: boolean;
  note: string;
}

/**
 * R10 at Final Oversight: it is asked only for the numbers on which the judges parted. A charge it was not asked for is
 * written as NOT ASKED, never as passed over. A charge it was asked for and left out is still passed over.
 */
export function withoutChargesNotAsked<R extends SignOffLike>(record: R, askedNums: number[] | null | undefined): R {
  if (!askedNums || !on('SIGNOFF_READS_STORED_ANSWERS_ENABLED')) return record;
  const numOf = (x: string): number => Number(x.match(/^(?:Line|CHARGE) (\d+)\b/i)?.[1] ?? NaN);
  const asked = (x: string): boolean => Number.isNaN(numOf(x)) || askedNums.includes(numOf(x));
  const notAsked = record.missing_entry_ids.filter(x => !asked(x));
  const missing = record.missing_entry_ids.filter(asked);
  const lines = record.passed_over_lines.filter(asked);
  if (notAsked.length === 0) return { ...record, passed_over_lines: lines };
  const required = record.required_entry_ids.filter(x => !notAsked.includes(x));
  const note = `NOT ASKED: ${notAsked.join(', ')} (the judges gave one answer, so the question was not put)`;
  return missing.length > 0
    ? { ...record, required_entry_ids: required, missing_entry_ids: missing, passed_over_lines: lines, note: `PASSED OVER: missing=[${missing.join(',')}]. ${note}` }
    : { ...record, required_entry_ids: required, missing_entry_ids: missing, passed_over_lines: lines, reviewed: required.length > 0, status: record.status === 'NOT_TESTED' ? record.status : required.length > 0 ? 'SIGNED_OFF' : 'DELIVERED', note };
}

/** A link entered by count whose side also conceded it in its own words: its AGREE and its OVERRIDE answer for both. */
export function concededByBoth(ec: EnteredConcededLinkRef): boolean {
  return on('CONCEDE_BY_BOTH_KEEPS_OWN_WORDS_ENABLED') && ec.source === 'COUNT' && (ec.page_line_nums?.length ?? 0) > 0;
}
