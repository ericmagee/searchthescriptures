/**
 * `link_words` at every collision (Walls 19526 C 2, 19530 D, 19532 C): the words of the pressed link on which the first
 * question of Commitment 7 is answered. It belongs to the judges' new signed words and stands under their switch.
 * Missing words, or words that are not the link's, go back once. No grade is refused or changed for them.
 */
import { linkBlocks } from './recon_shown.ts';
import { judgesNewSignedWordsEnabled } from './signed_words.ts';
import type { CanonicalChecklist, LedgerCollisionEntry, LedgerDefect, LedgerSide } from './verdict_ledger.ts';

export const LINK_WORDS_RULE =
  "Every collision, whatever its grade, carries `link_words`: the link's words that agree with the verse, or that the verse denies; where the verse speaks of neither, the link's words that show of whom or of what the link speaks. They are copied from the pressed link.";

const FORM = '"link_words":"..."';
/** Where a form shows a collision, the field stands in it, before the layers and the grade. */
export const withLinkWordsInForms = (form: string): string =>
  judgesNewSignedWordsEnabled()
    ? form
        .replace(/("def_link":"[^"]*","chal_link":(?:null|"[^"]*"),"verse":"[^"]*",)/g, at => `${at}${FORM},`)
        .replace(/("kind":"collision",)/g, at => `${at}${FORM},`)
    : form;
/** In a form that serves every kind of item, the field says where it is owed. */
export const linkWordsField = (owed: string): string => (judgesNewSignedWordsEnabled() ? `"link_words":"words copied from the pressed link (required on ${owed})",` : '');
export const withLinkWordsRule = (line: string): string =>
  judgesNewSignedWordsEnabled()
    ? `${line.replace('(emit only ID/link/verse/status or grade)', '(emit only ID/link/verse/status or grade, `link_words` and `two_questions` on a collision, and `still_rests_on` on a kept link that has a collision)')} ${LINK_WORDS_RULE}`
    : line;
/** Final Oversight reads the field with the others of a break. */
export const readsLinkWords = (line: string): string => (judgesNewSignedWordsEnabled() ? line.replace('`why_not_fit`, and the answering', '`why_not_fit`, `link_words`, and the answering') : line);
/** `owed` says where the field is required, on a page that does not ask for every collision whole (Wall 19727, P2-5 b). */
export const linkWordsRuleLine = (start = '', owed = ''): string[] => (judgesNewSignedWordsEnabled() ? [`${start}${LINK_WORDS_RULE}${owed && ` (${owed})`}`] : []);

/** The field as a reply gives it; a blank, "null", "none", "n/a" or a dash is an absence. */
export function linkWordsOf(raw: unknown): { link_words?: string } {
  const said = typeof raw === 'string' && judgesNewSignedWordsEnabled() ? raw.trim() : '';
  return /^["'\s]*(?:null|undefined|none|n\/?a|[-\u2013\u2014.\s]*)["'\s.]*$/i.test(said) ? {} : { link_words: said };
}

const id = (x: unknown): string => String(x ?? '').trim().toUpperCase();
const words = (s: string): string => s.toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(/[^a-z0-9']+/g, ' ').trim();

/** The words that stand beside a grade: those given with it, or those of the sheet while the grade is the same or was not readable. Words chosen for another grade are not kept (Wall 19554, point 4). */
export function wordsBesideGrade(was: { grade?: string; link_words?: string } | null | undefined, grade: string | null | undefined, given: string | null | undefined): string | undefined {
  return given || (id(was?.grade) === id(grade) || id(was?.grade) === 'UNREADABLE' ? was?.link_words : undefined) || undefined;
}
export function setLinkWords(c: { link_words?: string }, words: string | undefined): void {
  if (words) c.link_words = words;
  else delete c.link_words;
}

/** The link that a collision presses: of a break, the broken one. The list says which links are pressed, not the reply; a side without a link there has the other's. */
function pressedLink(c: Pick<LedgerCollisionEntry, 'id' | 'grade' | 'target_side' | 'def_link' | 'chal_link'>, checklist: CanonicalChecklist | null | undefined): string {
  const listed = checklist?.collisions?.find(x => id(x.id) === id(c.id));
  const side: LedgerSide =
    c.grade === 'DEFENDER_LINK_BROKEN' ? 'DEFENDER' : c.grade === 'CHALLENGER_LINK_BROKEN' ? 'CHALLENGER' : (listed?.target_side ?? c.target_side ?? (c.def_link || listed?.def_link ? 'DEFENDER' : 'CHALLENGER'));
  const links = listed?.def_link || listed?.chal_link ? listed : c;
  return id(side === 'DEFENDER' ? links.def_link || links.chal_link : links.chal_link || links.def_link);
}

const QUOTED = /["\u201C]([^"\u201C\u201D]+)["\u201D]/g;
const NAME = '(?:link\\s+(?:[dc]?\\d+|ck)|[dc]\\d+|ck)(?:\\s*\\(?(?:the\\s+)?keystone\\)?)?';
const NAME_BEFORE = new RegExp(`^[\\s#*]*${NAME}[\\s*]*[:.)\\u2013\\u2014-]+`, 'i');
const NAME_ALONE = new RegExp(`^${NAME}$`, 'i');

type Ruled = Pick<LedgerCollisionEntry, 'id' | 'grade' | 'target_side' | 'def_link' | 'chal_link' | 'link_words'>;
type Rounds = Record<string, string | null | undefined>;
/**
 * The field against the pressed link. The whole of it is looked for first, since a link can hold quotation marks of its
 * own; where it does not stand there, the words inside its quotation marks alone are checked and kept, and what stands
 * around them is neither (Walls 19563 point 2, 19564 B 3).
 */
export function readLinkWords(c: Ruled, checklist: CanonicalChecklist | null | undefined, rounds: Rounds): { fault: string } | { link_words: string } {
  const { link_words: said } = linkWordsOf(c.link_words);
  if (!said) return { fault: '`link_words` is missing.' };
  const link = pressedLink(c, checklist);
  const claim = [...(checklist?.defender_links || []), ...(checklist?.challenger_links || [])].find(l => id(l.id) === link)?.claim || '';
  const laid = [claim, ...(checklist && link ? linkBlocks(rounds, checklist, link).map(b => b.text) : [])].map(words).filter(Boolean);
  if (laid.length === 0) return { link_words: said }; // the record shows no words of this link: there is nothing to compare with
  // The name of the link is none of its words.
  const parts = (s: string): string[] => s.split(/\[?\.\.\.\]?|\u2026/).map(q => words(q.replace(NAME_BEFORE, ''))).filter(Boolean);
  const stand = (list: string[]): boolean => list.length > 0 && list.every(p => !NAME_ALONE.test(p) && laid.some(t => ` ${t} `.includes(` ${p} `)));
  if (stand(parts(said))) return { link_words: said };
  const quotes = [...said.matchAll(QUOTED)].map(m => m[1].trim());
  return stand(quotes.flatMap(parts)) ? { link_words: quotes.map(q => `"${q}"`).join(' ... ') } : { fault: '`link_words` does not stand in the pressed link.' };
}
/** What is wrong with the field, or null: it is missing, or its words stand nowhere in the pressed link. */
export function linkWordsFault(c: Ruled, checklist: CanonicalChecklist | null | undefined, rounds: Rounds): string | null {
  const read = readLinkWords(c, checklist, rounds);
  return 'fault' in read ? read.fault : null;
}
/** The words for a reader: none, where they are missing or are not the link's. */
export function soundLinkWords(c: Ruled, checklist: CanonicalChecklist | null | undefined, rounds: Rounds): { link_words?: string } {
  const read = readLinkWords(c, checklist, rounds);
  return 'fault' in read ? {} : read;
}

/** What each collision of a sheet still lacks; of a field that is good, the sheet keeps what was checked and no more. */
export function collisionsWithoutLinkWords(
  collisions: LedgerCollisionEntry[],
  checklist: CanonicalChecklist | null | undefined,
  rounds: Record<string, string | null | undefined>,
): LedgerDefect[] {
  if (!judgesNewSignedWordsEnabled()) return [];
  return (collisions || []).flatMap(c => {
    if (c.grade === 'UNREADABLE') return [];
    const read = readLinkWords(c, checklist, rounds);
    if (!('fault' in read)) {
      c.link_words = read.link_words;
      return [];
    }
    const { fault } = read;
    const line = `COLLISION ${c.id} (${c.verse}): ${fault}`;
    return [{ item_id: c.id, code: 'LINK_WORDS_MISSING' as const, reason: line, send_line: line, parts_missing: fault }];
  });
}

/** The Central Enforcer's collisions that need the field, each with its line; and the taking of it from the one return, and of nothing else. */
export function enforcerItemsWithoutLinkWords(items: unknown, checklist: CanonicalChecklist | null | undefined, rounds: Record<string, string | null | undefined>): Array<{ id: string; line: string }> {
  if (!judgesNewSignedWordsEnabled()) return [];
  const listed = new Set((checklist?.collisions || []).map(c => id(c.id)));
  return (Array.isArray(items) ? items : []).flatMap(x => {
    const own = listed.has(id(x?.id)) ? checklist!.collisions.find(c => id(c.id) === id(x.id))! : null;
    const fault = own ? linkWordsFault({ ...own, grade: id(x.grade) as LedgerCollisionEntry['grade'], link_words: x.link_words }, checklist, rounds) : null;
    return fault ? [{ id: String(x.id).trim(), line: `COLLISION ${String(x.id).trim()} (${own!.verse}): ${fault}` }] : [];
  });
}
/** A collision named as our own line names it, "COLLISION P1" or "P1:", is P1. */
export const collisionName = (x: unknown): string => (judgesNewSignedWordsEnabled() ? String(x ?? '').trim().replace(/^COLLISION\s+/i, '').replace(/[\s:]+$/, '') : String(x ?? '').trim());
/** The words that a return gives for one item, under its name or as our own line names it: "COLLISION P1", "P1:". */
export function linkWordsGiven(items: unknown, item: unknown): string | undefined {
  const name = (g: Record<string, unknown> | null): string => id(collisionName(g?.id || g?.item_id));
  return (Array.isArray(items) ? (items as Array<Record<string, unknown> | null>) : []).filter(g => name(g) === id(item)).map(g => linkWordsOf(g?.link_words).link_words).find(Boolean);
}
/** The request for the words of the items of a return. */
export const askLinkWords = (lines: string[], list: string, key: string, first: string): string =>
  `${lines.join('\n')}\n${LINK_WORDS_RULE}\nGive \`link_words\` for each: {"${list}":[{"${key}":"${first}","link_words":"..."}]}`;
export function takeEnforcerLinkWords(items: unknown[], reply: Record<string, unknown> | null, asked: string[]): unknown[] {
  const wanted = new Set(asked.map(id));
  const given = Array.isArray(reply?.items) ? (reply.items as Array<Record<string, unknown> | null>) : [];
  return items.map(x => {
    const it = x as Record<string, unknown> | null;
    if (!wanted.has(id(it?.id))) return x;
    const said = linkWordsGiven(given, it?.id);
    return said ? { ...it, link_words: said } : x;
  });
}

/** The mark on a collision whose words are still missing after the one return. It stands in the transcript; no model reads it. */
export const linkWordsMissingLines = (collisions: LedgerCollisionEntry[] | null | undefined): string[] =>
  (collisions || []).filter(c => c.link_words_missing).map(c => `- Collision ${c.id} (${c.verse}): ${c.link_words_missing}`);
