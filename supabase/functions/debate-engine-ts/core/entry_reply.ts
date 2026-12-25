/** What a side replied to an entry on its own line, found in its later rounds (Walls 19203 D 1, 19212 C). */
type Env = Record<string, string | undefined>;

const isOn = (name: string): boolean =>
  /^(?:1|true|yes|on)$/i.test(String(((globalThis as { process?: { env?: Env } }).process?.env || {})[name] ?? '').trim());
export const answerNotLaidAgainEnabled = (): boolean => isOn('ANSWER_NOT_LAID_AGAIN_ENABLED');

const ANSWERS_IT = /\b(?:ANSWERED|CURED|withdraw[ns]?|withdrew|narrow(?:s|ed)?)\b/i;
const NEXT_PART = /^\s*(?:#{1,6}\s|-{3,}\s*$|\**Entry\b)/i;

/** The reply in one round, whole: from the line that quotes the entry to the next part; or nothing. */
export function replyIn(text: string, quote: string, norm: (s: string) => string): string {
  const q = norm(quote);
  const lines = text.split(/\r?\n/);
  const from = q ? lines.findIndex((l, i) => norm(l).includes(q) && ANSWERS_IT.test(lines.slice(i, i + 4).join('\n'))) : -1;
  if (from < 0) return '';
  const next = lines.findIndex((l, i) => i > from && NEXT_PART.test(l));
  return lines.slice(from, next < 0 ? undefined : next).join('\n').trim();
}

/** Letters and figures only: tags, marks and brackets fall away. */
const plain = (s: string): string =>
  s.replace(/\[(?:[CD]R[1-4]|L[1-4])\]/gi, ' ').toLowerCase().replace(/['\u2018\u2019`]/g, '').replace(/[^a-z0-9\u0370-\u03ff\u0590-\u05ff]+/g, ' ').trim();

/** The reply to an entry in a round, by its first quotation or by another place where the line was laid. */
export const replyToEntry = (quotes: string[], text: string): string => quotes.map(q => replyIn(text, q, plain)).find(Boolean) || '';

/**
 * Whether the words that a reader names as the line laid again stand in the reply to that same entry and nowhere else in
 * the round, where the reply quotes at least two lower layers. They answer the entry; they do not lay the line again.
 */
export function standsInItsReply(laidQuote: string | null | undefined, quotes: string[], text: string): boolean {
  if (!answerNotLaidAgainEnabled()) return false;
  const round = text.replace(/\r\n/g, '\n');
  const reply = replyToEntry(quotes, round);
  const layers = new Set([...reply.matchAll(/^\s*[-*\s]*\[L([1-3])\][^\n]*["\u201c][^"\u201d\n]{3,}/gim)].map(m => m[1]));
  const said = String(laidQuote ?? '').split(/\.\s?\.\s?\.|\u2026/).map(plain).filter(Boolean);
  if (layers.size < 2 || said.length === 0) return false;
  const [inside, outside] = [plain(reply), plain(round.replace(reply, '\n'))].map(t => ` ${t} `);
  return said.every(w => inside.includes(` ${w} `)) && !said.every(w => outside.includes(` ${w} `));
}
