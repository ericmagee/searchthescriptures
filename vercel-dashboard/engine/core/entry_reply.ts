/** What a side replied to an entry on its own line, found in its later rounds (Walls 19203 D 1, 19212 C). */
type Env = Record<string, string | undefined>;

const isOn = (name: string): boolean =>
  /^(?:1|true|yes|on)$/i.test(String(((globalThis as { process?: { env?: Env } }).process?.env || {})[name] ?? '').trim());
export const answerNotLaidAgainEnabled = (): boolean => isOn('ANSWER_NOT_LAID_AGAIN_ENABLED');

const ANSWERS_IT = /\b(?:ANSWERED|LAYERS\s+SHOWN|NOT\s+CIRCULAR|CURED|withdraw[ns]?|withdrew|narrow(?:s|ed)?)\b/i;
/** The debaters' own form: the line that quotes the entry, or the line that leads to it, begins with "Entry". */
const ENTRY_FORM = /^[\s>#*_-]*Entry\b/i;
const NEXT_PART = /^\s*(?:#{1,6}\s|-{3,}\s*$|\**Entry\b)/i;

/**
 * The reply in one round, whole: from the line that quotes the entry to the next part; or nothing. The quote may run over
 * up to four lines. It is a reply where its line begins with "Entry" or where a label stands within the four lines; two
 * lower layers alone make none, for a line simply laid again has them too (Wall 19282, 7).
 */
export function replyIn(text: string, quote: string, norm: (s: string) => string): string {
  const q = norm(quote);
  if (!q) return '';
  const lines = text.split(/\r?\n/);
  const upTo = (a: number, b: number): string => norm(lines.slice(a, b + 1).join('\n'));
  for (let i = 0; i < lines.length; i++) {
    const over = [0, 1, 2, 3].find(w => i + w < lines.length && upTo(i, i + w).includes(q) && (w === 0 || !upTo(i + 1, i + w).includes(q)));
    if (over === undefined) continue;
    let lead = i - 1;
    while (lead >= 0 && !lines[lead].trim()) lead--;
    const led = lead >= 0 && ENTRY_FORM.test(lines[lead]) && /:[\s*_]*$/.test(lines[lead]);
    const next = lines.findIndex((l, n) => n > i + over && NEXT_PART.test(l));
    const end = next < 0 ? lines.length : next;
    if (!led && !ENTRY_FORM.test(lines[i]) && !ANSWERS_IT.test(lines.slice(i, Math.min(i + over + 4, end)).join('\n'))) continue;
    return lines.slice(led ? lead : i, end).join('\n').trim();
  }
  return '';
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

export const refusedAnswerKeptEnabled = (): boolean => isOn('REFUSED_ANSWER_KEPT_ENABLED');

/** What a side wrote to an entry where neither reader took it, with the reason of each; `words` is null where no reply was found (Walls 19222 D, 19223 B). */
export interface AnswerRefused {
  round: string;
  words: string | null;
  admin: { reason: string; layers?: unknown };
  backup: { reason: string; layers?: unknown };
}
interface Reading { why?: string; response?: string; response_quote?: string | null; layers?: unknown }

/** A sentence with its closing point, also behind a closing mark. */
const ended = (s: string): string => (/[.!?]["'\u2019\u201d)\]]*$/.test(s) ? s : `${s}.`);

/** The record of a reply that neither reader took. The code finds the words; where it finds none, those a reader gave as the reply; a line laid again is no reply (Wall 19231 A 1). */
export function answerRefused(round: string, quotes: string[], text: string, admin: Reading, backup: Reading, had?: AnswerRefused): AnswerRefused {
  const given = [admin.response_quote, backup.response_quote].map(s => String(s ?? '').trim()).find(Boolean);
  const words = replyToEntry(quotes, text.replace(/\r\n/g, '\n')) || given || null;
  if (!words && had?.words) return had;
  const of = (r: Reading): AnswerRefused['admin'] => ({
    reason: [ended(String(r.why ?? '').trim() || 'NO REASON GIVEN'), ...(r.response === 'ANSWERED' ? ['The layers it names were not found in an earlier round.'] : [])].join(' '),
    ...(r.layers ? { layers: r.layers } : {}),
  });
  return { round, words, admin: of(admin), backup: of(backup) };
}

/** The line under the entry, for the judges, the report and the two approvers. It never says ANSWERED of its own. */
export function answerRefusedLine(r: AnswerRefused): string {
  if (!r.words) return 'NO REPLY FOUND TO THIS LINE.';
  const flat = (s: string): string => s.replace(/\s+/g, ' ').trim();
  return `ITS SIDE REPLIED IN [${r.round}]: "${flat(r.words)}". NOT TAKEN BY THE DASHBOARD ADMIN: ${flat(r.admin.reason)} NOT TAKEN BY THE BACKUP: ${flat(r.backup.reason)}`;
}
