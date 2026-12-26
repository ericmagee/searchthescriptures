/** What a side replied to an entry on its own line, found in its later rounds (Walls 19203 D 1, 19212 C). */
type Env = Record<string, string | undefined>;

const isOn = (name: string): boolean =>
  /^(?:1|true|yes|on)$/i.test(String(((globalThis as { process?: { env?: Env } }).process?.env || {})[name] ?? '').trim());
export const answerNotLaidAgainEnabled = (): boolean => isOn('ANSWER_NOT_LAID_AGAIN_ENABLED');

/** The words by which a side takes its own words back, after "I" (Walls 19591 C 3, 19596 E). "I do not rely on" takes back nothing. */
export const TAKES_BACK_VERB = '(?:withdraw|retract|(?:can\\s+)?no\\s+longer\\s+rely\\s+(?:up)?on)';
/** A sentence without the mark of its list. A line set after ">" may be another's words and keeps its mark. */
export const withoutListMark = (s: string): string => s.trim().replace(/^(?:(?:[-\u2022\u2013]|\d+[.)])\s+)+/, '');
const ANSWERS_IT = new RegExp(`\\b(?:ANSWERED|LAYERS\\s+SHOWN|NOT\\s+CIRCULAR|CURED|withdraw[ns]?|withdrew|I\\s+(?:(?:also|now|therefore)\\s+)?${TAKES_BACK_VERB}|narrow(?:s|ed)?)\\b`, 'i');
/** The debaters' own form: the line that quotes the entry, or the line that leads to it, begins with "Entry" and names it. */
const ENTRY_FORM = /^[\s>#*_-]*Entry[\s*_]*(?:[#:\d]|[(\[][\s*_]*[CD]R[\s-]?[1-4]\b|No\.?\s*\d|on\b)/i;
const NEXT_PART = /^\s*(?:#{1,6}\s|-{3,}\s*$)/;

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
    const next = lines.findIndex((l, n) => n > i + over && (NEXT_PART.test(l) || ENTRY_FORM.test(l)));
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
  const layers = new Set([...reply.matchAll(/^\s*[-*>\s]*\[L([1-3])\][^\n]*["\u201c][^"\u201d\n]{3,}/gim)].map(m => m[1]));
  const said = String(laidQuote ?? '').split(/\.\s?\.\s?\.|\u2026/).map(plain).filter(Boolean);
  if (layers.size < 2 || said.length === 0) return false;
  const [inside, outside] = [plain(reply), plain(round.replace(reply, '\n'))].map(t => ` ${t} `);
  return said.every(w => inside.includes(` ${w} `)) && !said.every(w => outside.includes(` ${w} `));
}

export const refusedAnswerKeptEnabled = (): boolean => isOn('REFUSED_ANSWER_KEPT_ENABLED');

/** What a side wrote to an entry where the readers did not both take it, with the reason of each; `words` is null where no reply was found (Walls 19222 D, 19223 B). `taken`: as what that reader took it (Wall 19282, 6). */
export interface AnswerRefused {
  round: string;
  words: string | null;
  /** The later round of which the readers speak, where the words stand in an earlier one (Wall 19329 C 3). */
  read_in?: string;
  admin: { reason: string; layers?: unknown; taken?: string; no_layer_named?: true };
  backup: { reason: string; layers?: unknown; taken?: string; no_layer_named?: true };
}
interface Reading { why?: string; response?: string; response_quote?: string | null; layers?: unknown; no_layer_named?: boolean }

/** A sentence with its closing point, also behind a closing mark. */
const ended = (s: string): string => (/[.!?]["'\u2019\u201d)\]]*$/.test(s) ? s : `${s}.`);

const TAKES_IT = new Set(['WITHDRAWN', 'NARROWED', 'LAYERS SHOWN']);
/** Words that a reader gives as the reply, where they stand in that round; "NONE" and words of an earlier round are none. */
const saidInRound = (words: string | null | undefined, round: string): string => {
  const said = String(words ?? '').trim();
  const parts = said.split(/\.\s?\.\s?\.|\u2026/).map(plain).filter(Boolean);
  const none = /^\W*(?:none(?: stated| given)?|no reply|null|n\/?a|not laid|omitted)\W*$/i.test(said);
  return !none && parts.length > 0 && parts.every(w => ` ${plain(round)} `.includes(` ${w} `)) ? said : '';
};

const LAID = /\[L[1-3]\]/;
/** A mention that takes nothing back and quotes nothing but the entry's own words. */
function isBareMention(words: string, quotes: string[]): boolean {
  if (LAID.test(words) || /withdr[ae]w|retract|no\s+longer\s+rely|narrow/i.test(words)) return false;
  const entry = quotes.map(q => plain(q).split(' ').filter(Boolean).join('[^a-z0-9]+')).filter(Boolean);
  const rest = entry.reduce((t, q) => t.replace(new RegExp(`["\u201c]?${q}[.,;:]?["\u201d]?`, 'gi'), ' '), words);
  return [...rest.matchAll(/["\u201c]([^"\u201d\n]{3,})/g)].every(m => quotes.some(q => ` ${plain(q)} `.includes(` ${plain(m[1])} `)));
}

/** The record of a reply that the readers did not both take. The code finds the words; where it finds none, those a reader gave as the reply; a line laid again is no reply (Wall 19231 A 1). */
export function answerRefused(round: string, quotes: string[], text: string, admin: Reading, backup: Reading, had?: AnswerRefused): AnswerRefused {
  const given = [admin.response_quote, backup.response_quote].map(s => saidInRound(s, text)).find(Boolean);
  const words = replyToEntry(quotes, text.replace(/\r\n/g, '\n')) || given || null;
  const of = (r: Reading): AnswerRefused['admin'] => ({
    reason: [ended(String(r.why ?? '').trim() || 'NO REASON GIVEN'), ...(r.response === 'ANSWERED' ? ['The layers it names were not found in an earlier round.'] : [])].join(' '),
    ...(r.layers ? { layers: r.layers } : {}),
    ...(TAKES_IT.has(r.response ?? '') ? { taken: r.response } : {}),
    ...(r.no_layer_named ? { no_layer_named: true as const } : {}),
  });
  const now = { round, words, admin: of(admin), backup: of(backup) };
  // A bare mention of the entry does not take the place of the reply that quoted layers (Walls 19684, 19700 A 1).
  if (words && !(had?.words && (had.admin.no_layer_named || had.backup.no_layer_named) && LAID.test(had.words) && isBareMention(words, quotes))) return now;
  if (!had?.words) return now;
  // No words found in this round: those of the round before stay, with what a reader takes them for now.
  // So they do where the refusal of that reply named no layer, and is read again now.
  return now.admin.taken || now.backup.taken || had.admin.no_layer_named || had.backup.no_layer_named ? { ...now, round: had.round, words: had.words, read_in: round } : had;
}

/** The line under the entry, for the judges, the report and the two approvers. It never says ANSWERED of its own. */
export function answerRefusedLine(r: AnswerRefused): string {
  if (!r.words && !r.admin.taken && !r.backup.taken) return 'NO REPLY FOUND TO THIS LINE.';
  const flat = (s: string): string => s.replace(/\s+/g, ' ').trim();
  const by = (who: string, x: AnswerRefused['admin']): string => `${x.taken ? `TAKEN BY THE ${who} AS ${x.taken}` : `NOT TAKEN BY THE ${who}${x.no_layer_named ? ', NO LAYER NAMED' : ''}`}: ${flat(x.reason)}`;
  return `${r.words ? `ITS SIDE REPLIED IN [${r.round}]: "${flat(r.words)}". ${r.read_in ? `ON [${r.read_in}]: ` : ''}` : ''}${by('DASHBOARD ADMIN', r.admin)} ${by('BACKUP', r.backup)}`;
}

/** The line, where the entry still counts: open, or withdrawn or narrowed before this reply (Wall 19274 M7); or where it is disputed because no refusal names the layer that fails (Wall 19612 B 1). */
export const refusedLineOf = (e: { status: string; count: number; answer_refused?: AnswerRefused }): string | undefined =>
  e.answer_refused && (e.status === 'OPEN' || (e.status === 'DISPUTED' && (e.answer_refused.admin.no_layer_named || e.answer_refused.backup.no_layer_named)) || (e.count > 0 && (e.status === 'WITHDRAWN' || e.status === 'NARROWED'))) ? answerRefusedLine(e.answer_refused) : undefined;
