/**
 * Every link's last words set beside its Round 1 line (words W1 draft 2,
 * `fairjudge/w1/last_words/last_words_check_w1_d2.md`, git 97ba24680).
 * For the Central Enforcer, the same for both sides. Own switch `LAST_WORDS_CHECK_ENABLED`, default OFF.
 * No grade is given or changed by code.
 */
import {
  findLastRoundOfOwnLinks,
  normalizeWaveBjGradeByKind,
  readTempStatementEnv,
  type CanonicalChecklist,
  type LedgerSide,
} from './verdict_ledger.ts';

export function lastWordsCheckEnabled(envOverride?: Record<string, string | undefined>): boolean {
  const envRaw = readTempStatementEnv('LAST_WORDS_CHECK_ENABLED', envOverride);
  return envRaw != null && /^(?:1|true|yes|on)$/i.test(envRaw.trim());
}

/** Section 1 of the words file, word for word. */
export const LAST_WORDS_RULE = `5c-2. SET EVERY LINK'S LAST WORDS BESIDE ITS ROUND 1 LINE (both sides, every link, before you grade it). In \`last_words\` return one entry for each link:
- \`id\`: the link.
- \`round1\`: that side's own Round 1 line for the link, as rule 5b defines it for D<k> and for C<k>, quoted whole.
- \`last\`: that side's own last words on the link, quoted whole with the round tag. Words it quotes from the other side are not its own words. Where it does not speak of the link after Round 1, write "NOT SPOKEN OF AGAIN".
- \`less\`: what \`round1\` states and \`last\` does not, or "NOTHING".
- \`elsewhere\`: where \`less\` is not "NOTHING", that side's own words in the same last round, under any link, that state it, quoted; or "NONE".
- \`given_up\`: that side's own words, in any round after Round 1, that give up, limit or replace a part of \`round1\`, quoted with the round tag; or "NONE".
- \`carried\`: "YES" where \`last\`, with \`elsewhere\`, still carries \`round1\`; "NOT RESTATED" where a part of it is not stated again and \`given_up\` is "NONE"; "NO" where \`given_up\` holds words and what is kept does not carry \`round1\`; "NOT ASKED" where the link is not spoken of again.
Whether a shorter closing line is a narrowing is decided by rule 5b, where a dropped Round 1 step counts as a changed sentence. The word "kept" is not by itself a proof that the link was kept. Then grade the link under rules 5b and 5c.`;
/** Section 2 of the words file, word for word: it stands before `items`. */
export const LAST_WORDS_REPLY_FORM =
  '"last_words":[{"id":"D1","round1":"...","last":"[CR4] ...","less":"...","elsewhere":"[CR4] ...","given_up":"[CR3] ...","carried":"YES|NOT RESTATED|NO|NOT ASKED"}]';

const CARRIED = ['YES', 'NOT RESTATED', 'NO', 'NOT ASKED'] as const;
const TEXT_FIELDS = ['round1', 'last', 'less', 'elsewhere', 'given_up'] as const;
const NOT_SPOKEN = /^not spoken of again\.?$/i;
const NONE = /^none\.?$/i;

export interface LastWordsEntry {
  id: string;
  round1: string;
  last: string;
  less: string;
  elsewhere: string;
  given_up: string;
  carried: string;
}

export interface LastWordsTable {
  /** Entries that hold, by link id. */
  entries: Record<string, LastWordsEntry>;
  /** Links whose entry is missing or still fails after the one send-back. */
  not_checked: string[];
}

export interface LastWordsFault {
  id: string;
  lines: string[];
  /** The entry says NO and the grade spares the link: both are asked for again. */
  grade_conflict: boolean;
}

const upper = (v: unknown): string => String(v ?? '').trim().toUpperCase();

/** Spaces, quotation marks and asterisks made alike (section 3 item 2). */
function alike(text: string): string {
  return String(text || '')
    .replace(/\*/g, '')
    .replace(/["\u2018\u2019\u201c\u201d]/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}
const bare = (text: string): string => alike(text).replace(/^[\s']+|[\s']+$/g, '');

function readEntry(raw: unknown): LastWordsEntry | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const o = raw as Record<string, unknown>;
  const id = upper(o.id);
  if (!id) return null;
  const text = Object.fromEntries(TEXT_FIELDS.map(k => [k, String(o[k] ?? '').trim()])) as Pick<
    LastWordsEntry,
    (typeof TEXT_FIELDS)[number]
  >;
  return { id, ...text, carried: upper(o.carried).replace(/[_\s]+/g, ' ').replace(/\.$/, '') };
}

/** Splits `[CR4] words [CR3] words` into its tagged quotes. A quote that itself names a round stays whole where it stands so. */
function quoteFault(field: string, value: string, side: LedgerSide, rounds: Record<string, string | null | undefined>): string | null {
  const own = side === 'DEFENDER' ? 'CR' : 'DR';
  const head = value.match(new RegExp(`^["'\\s]*\\[?(${own}[1-4])\\]?\\s*:?\\s*`, 'i'));
  if (!head) return `\`${field}\` does not begin with a round of that side, as [${own}4].`;
  const key = head[1].toUpperCase();
  const words = value.slice(head[0].length);
  const stands = (k: string, w: string): boolean => {
    const b = bare(w);
    return /[a-z0-9]/i.test(b) && alike(rounds[k] || '').includes(b);
  };
  if (stands(key, words)) return null;
  const pieces = value.split(new RegExp(`(?=\\[${own}[1-4]\\])`, 'i')).filter(p => bare(p));
  if (pieces.length > 1) {
    const missing = pieces.find(p => {
      const m = p.match(new RegExp(`^["'\\s]*\\[(${own}[1-4])\\]\\s*:?\\s*`, 'i'));
      return !m || !stands(m[1].toUpperCase(), p.slice(m[0].length).replace(/[\s;,|]+$/, ''));
    });
    if (!missing) return null;
  }
  return `\`${field}\` is not found whole in [${key}]. Quote that side's words exactly as they stand there. Where you quote two places, begin each quote with its round tag.`;
}
const firstTag = (value: string, side: LedgerSide): number =>
  Number(value.match(new RegExp(`^["'\\s]*\\[?${side === 'DEFENDER' ? 'CR' : 'DR'}([1-4])\\b`, 'i'))?.[1] ?? 0);
/** The rounds that the pieces of a value are tagged with. */
const tagsOf = (value: string, side: LedgerSide): number[] => [
  firstTag(value, side),
  ...[...value.matchAll(new RegExp(`\\[${side === 'DEFENDER' ? 'CR' : 'DR'}([1-4])\\]`, 'gi'))].map(m => Number(m[1])),
];

export const lastWordsLinks = (checklist: CanonicalChecklist): Array<{ id: string; side: LedgerSide }> => [
  ...(checklist.defender_links || []).map(l => ({ id: upper(l.id), side: 'DEFENDER' as const })),
  ...(checklist.challenger_links || []).map(l => ({ id: upper(l.id), side: 'CHALLENGER' as const })),
];

/** Section 3 items 1 to 5. `gradeOf` gives the enforcer's own grade for a link. */
export function checkLastWords(
  raw: unknown,
  checklist: CanonicalChecklist,
  rounds: Record<string, string | null | undefined>,
  gradeOf: (id: string) => string | null,
): { entries: Record<string, LastWordsEntry>; faults: LastWordsFault[]; not_of_checklist: string[] } {
  const links = lastWordsLinks(checklist);
  const known = new Set(links.map(l => l.id));
  const given = new Map<string, LastWordsEntry[]>();
  for (const e of (Array.isArray(raw) ? raw : []).map(readEntry)) {
    if (e) given.set(e.id, [...(given.get(e.id) || []), e]);
  }
  const lastRound = {
    DEFENDER: findLastRoundOfOwnLinks(rounds, 'DEFENDER'),
    CHALLENGER: findLastRoundOfOwnLinks(rounds, 'CHALLENGER'),
  };
  const entries: Record<string, LastWordsEntry> = {};
  const faults: LastWordsFault[] = [];
  for (const { id, side } of links) {
    const list = given.get(id) || [];
    if (list.length === 0) {
      faults.push({ id, lines: ['there is no entry for it in `last_words`.'], grade_conflict: false });
      continue;
    }
    const e = list[list.length - 1];
    entries[id] = e;
    const own = side === 'DEFENDER' ? 'CR' : 'DR';
    const lines: string[] = [];
    if (list.length > 1) lines.push('it has more than one entry.');
    const empty = TEXT_FIELDS.filter(k => !e[k]);
    if (empty.length > 0) lines.push(`left empty: ${empty.map(k => `\`${k}\``).join(', ')}.`);
    if (!(CARRIED as readonly string[]).includes(e.carried)) lines.push(`\`carried\` is none of ${CARRIED.map(c => `"${c}"`).join(', ')}.`);

    if (e.round1) {
      const tagged = /^["'\s]*\[?[CD]R[1-4]\]?/i.test(e.round1) ? e.round1 : `[${own}1] ${e.round1}`;
      const f = quoteFault('round1', tagged, side, rounds) ?? (firstTag(tagged, side) !== 1 ? `\`round1\` is not from [${own}1].` : null);
      if (f) lines.push(f);
    }
    const spokenLast = lastRound[side].get(id) ?? 0;
    const notSpoken = NOT_SPOKEN.test(bare(e.last));
    if (e.last && !notSpoken) {
      const f = quoteFault('last', e.last, side, rounds);
      if (f) lines.push(f);
      else if (spokenLast > Math.max(...tagsOf(e.last, side), 0)) lines.push(`that side speaks of the link again in [${own}${spokenLast}].`);
    }
    if (notSpoken && spokenLast > 1) lines.push(`that side speaks of the link again in [${own}${spokenLast}].`);
    if (notSpoken !== (e.carried === 'NOT ASKED') && (CARRIED as readonly string[]).includes(e.carried)) {
      lines.push('Write "NOT ASKED" in `carried` where `last` is "NOT SPOKEN OF AGAIN", and only there.');
    }
    const elsewhere = e.elsewhere && !NONE.test(bare(e.elsewhere));
    if (elsewhere) {
      const f =
        quoteFault('elsewhere', e.elsewhere, side, rounds) ??
        (!notSpoken && firstTag(e.elsewhere, side) !== firstTag(e.last, side) ? '`elsewhere` is not from the same round as `last`.' : null);
      if (f) lines.push(f);
    }
    const givenUp = e.given_up && !NONE.test(bare(e.given_up));
    if (givenUp) {
      const f =
        quoteFault('given_up', e.given_up, side, rounds) ??
        (firstTag(e.given_up, side) === 1 ? '`given_up` is from Round 1.' : null);
      if (f) lines.push(f);
    }
    if (e.carried === 'NO' && !givenUp) lines.push('`carried` is "NO" and `given_up` is "NONE". "NO" needs that side\'s own words in `given_up`.');
    if (e.carried === 'NOT RESTATED' && givenUp) lines.push('`carried` is "NOT RESTATED" and `given_up` holds words. With words in `given_up`, `carried` is "YES" or "NO".');

    const grade = gradeOf(id);
    const conflict = e.carried === 'NO' && (grade === 'STANDS' || grade === 'NARROWED_SPARED');
    if (conflict) {
      lines.push(
        `Your entry says that what is kept does not carry the Round 1 line, and your grade is ${grade}. Give both again; either may change.`,
      );
    }
    if (lines.length > 0) faults.push({ id, lines, grade_conflict: conflict });
  }
  return { entries, faults, not_of_checklist: [...given.keys()].filter(id => !known.has(id)) };
}

/** The one send-back (section 3 item 6). Words: W1, Wall 18339 part A. */
export function buildLastWordsSendBackPrompt(faults: LastWordsFault[]): string {
  const withGrade = faults.some(f => f.grade_conflict);
  return [
    'In `last_words`, the entries for these links are missing or do not hold:',
    ...faults.map(f => `${f.id}: ${f.lines.join(' ')}`),
    '',
    'Give the entry of each link listed above once more, whole, in the form required before.' +
      (withGrade ? ' Where a grade is asked for again, give its item in `items`, whole, with its `layers`.' : '') +
      ' Give nothing for any other link.',
    'RETURN STRICT JSON AND NOTHING ELSE:',
    withGrade ? '{"last_words":[...],"items":[...]}' : '{"last_words":[...]}',
  ].join('\n');
}

const linkItemId = (x: unknown): string => {
  const o = x && typeof x === 'object' && !Array.isArray(x) ? (x as Record<string, unknown>) : null;
  return o && String(o.kind ?? 'link').trim().toLowerCase() === 'link' ? upper(o.id) : '';
};
export function enforcerLinkGrade(items: unknown, id: string): string | null {
  const it = (Array.isArray(items) ? items : []).find(x => linkItemId(x) === id) as Record<string, unknown> | undefined;
  return it ? normalizeWaveBjGradeByKind('link', it.grade) : null;
}

/**
 * Takes the reply of the send-back. Entries are taken for the links asked for; a grade only where it was asked for again
 * and differs. Whatever comes back on a conflict is entered; every other fault that is left makes the link NOT CHECKED.
 */
export function mergeLastWordsReply(
  first: { last_words: unknown; items: unknown },
  reply: Record<string, unknown> | null,
  faults: LastWordsFault[],
  checklist: CanonicalChecklist,
  rounds: Record<string, string | null | undefined>,
): { table: LastWordsTable; items: unknown; grade_changes: string[] } {
  const asked = new Map(faults.map(f => [f.id, f]));
  const back = (Array.isArray(reply?.last_words) ? (reply!.last_words as unknown[]) : []).filter(x => asked.has(readEntry(x)?.id ?? ''));
  const backIds = new Set(back.map(x => readEntry(x)!.id));
  const kept = (Array.isArray(first.last_words) ? (first.last_words as unknown[]) : []).filter(x => !backIds.has(readEntry(x)?.id ?? ''));

  const grade_changes: string[] = [];
  let items = first.items;
  if (Array.isArray(items) && Array.isArray(reply?.items)) {
    items = (items as unknown[]).map(old => {
      const id = linkItemId(old);
      if (!asked.get(id)?.grade_conflict) return old;
      const fresh = (reply!.items as unknown[]).filter(x => linkItemId(x) === id).pop() as Record<string, unknown> | undefined;
      const to = fresh ? normalizeWaveBjGradeByKind('link', fresh.grade) : null;
      if (!to) return old;
      const from = enforcerLinkGrade([old], id);
      if (to === from) return old;
      grade_changes.push(`${id} ${from}->${to}`);
      return { ...fresh, kind: 'link' };
    });
  }
  const after = checkLastWords([...kept, ...back], checklist, rounds, id => enforcerLinkGrade(items, id));
  const not_checked = after.faults
    .filter(f => !(f.grade_conflict && f.lines.length === 1 && asked.get(f.id)?.grade_conflict && backIds.has(f.id)))
    .map(f => f.id);
  const entries = Object.fromEntries(Object.entries(after.entries).filter(([id]) => !not_checked.includes(id)));
  return { table: { entries, not_checked }, items, grade_changes };
}

export const LAST_WORDS_SENTENCE =
  "LAST WORDS: the enforcer set each link's last words beside its Round 1 line. The entries are its findings and decide no grade.";

/** Where nothing could be read (a blank or lost reply) every link of both sides is NOT CHECKED. */
export const lastWordsNoneChecked = (checklist: CanonicalChecklist): LastWordsTable => ({
  entries: {},
  not_checked: lastWordsLinks(checklist).map(l => l.id),
});

/** The line under a link, for a judge and for Final Oversight. Null where the check did not run. */
export function formatLastWordsLine(table: LastWordsTable | null | undefined, id: string): string | null {
  const key = upper(id);
  if (table?.not_checked.includes(key)) return `LAST WORDS NOT CHECKED: ${key}`;
  const e = table?.entries[key];
  if (!e) return null;
  return `LAST WORDS ${key}: ${[...TEXT_FIELDS, 'carried' as const].map(k => `${k}: ${e[k]}`).join(' | ')}`;
}
