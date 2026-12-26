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
    ? `${line.replace('(emit only ID/link/verse/status or grade)', '(emit only ID/link/verse/status or grade, and `link_words` on a collision)')} ${LINK_WORDS_RULE}`
    : line;
/** Final Oversight reads the field with the others of a break. */
export const readsLinkWords = (line: string): string => (judgesNewSignedWordsEnabled() ? line.replace('`why_not_fit`, and the answering', '`why_not_fit`, `link_words`, and the answering') : line);
export const linkWordsRuleLine = (start = ''): string[] => (judgesNewSignedWordsEnabled() ? [`${start}${LINK_WORDS_RULE}`] : []);

/** The field as a reply gives it; a blank, "null", "none", "n/a" or a dash is an absence. */
export function linkWordsOf(raw: unknown): { link_words?: string } {
  const said = typeof raw === 'string' && judgesNewSignedWordsEnabled() ? raw.trim() : '';
  return /^["'\s]*(?:null|undefined|none|n\/?a|[-\u2013\u2014.\s]*)["'\s.]*$/i.test(said) ? {} : { link_words: said };
}

const id = (x: unknown): string => String(x ?? '').trim().toUpperCase();
const words = (s: string): string => s.toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(/[^a-z0-9']+/g, ' ').trim();

/** The link that a collision presses: of a break, the broken one. */
function pressedLink(c: Pick<LedgerCollisionEntry, 'id' | 'grade' | 'target_side' | 'def_link' | 'chal_link'>, checklist: CanonicalChecklist | null | undefined): string {
  const listed = checklist?.collisions?.find(x => id(x.id) === id(c.id));
  const side: LedgerSide =
    c.grade === 'DEFENDER_LINK_BROKEN' ? 'DEFENDER' : c.grade === 'CHALLENGER_LINK_BROKEN' ? 'CHALLENGER' : (listed?.target_side ?? c.target_side ?? (c.def_link || listed?.def_link ? 'DEFENDER' : 'CHALLENGER'));
  return id(side === 'DEFENDER' ? c.def_link || listed?.def_link : c.chal_link || listed?.chal_link);
}

/** What is wrong with the field, or null: it is missing, or its words stand nowhere in the pressed link. */
export function linkWordsFault(
  c: Pick<LedgerCollisionEntry, 'id' | 'grade' | 'target_side' | 'def_link' | 'chal_link' | 'link_words'>,
  checklist: CanonicalChecklist | null | undefined,
  rounds: Record<string, string | null | undefined>,
): string | null {
  const { link_words: said } = linkWordsOf(c.link_words);
  if (!said) return '`link_words` is missing.';
  const link = pressedLink(c, checklist);
  const claim = [...(checklist?.defender_links || []), ...(checklist?.challenger_links || [])].find(l => id(l.id) === link)?.claim || '';
  const laid = [claim, ...(checklist && link ? linkBlocks(rounds, checklist, link).map(b => b.text) : [])].map(words).filter(Boolean);
  if (laid.length === 0) return null; // the record shows no words of this link: there is nothing to compare with
  const quotes = [...said.matchAll(/["\u201C]([^"\u201C\u201D]+)["\u201D]/g)].map(m => m[1]);
  // The name of the link is none of its words.
  const parts = (quotes.length > 0 ? quotes : [said])
    .flatMap(q => q.split(/\[?\.\.\.\]?|\u2026/))
    .map(q => words(q.replace(/^\s*(?:LINK\s+)?(?:[DC]\d+|CK)\s*[:.)\u2013\u2014-]+/i, '')))
    .filter(Boolean);
  const stands = (p: string): boolean => !/^(?:link )?(?:[dc]\d+|ck)$/.test(p) && laid.some(t => ` ${t} `.includes(` ${p} `));
  return parts.length > 0 && parts.every(stands) ? null : '`link_words` does not stand in the pressed link.';
}

export function collisionsWithoutLinkWords(
  collisions: LedgerCollisionEntry[],
  checklist: CanonicalChecklist | null | undefined,
  rounds: Record<string, string | null | undefined>,
): LedgerDefect[] {
  if (!judgesNewSignedWordsEnabled()) return [];
  return (collisions || []).flatMap(c => {
    const fault = c.grade === 'UNREADABLE' ? null : linkWordsFault(c, checklist, rounds);
    if (!fault) return [];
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
export function takeEnforcerLinkWords(items: unknown[], reply: Record<string, unknown> | null, asked: string[]): unknown[] {
  const wanted = new Set(asked.map(id));
  const given = Array.isArray(reply?.items) ? (reply.items as Array<Record<string, unknown> | null>) : [];
  return items.map(x => {
    const it = x as Record<string, unknown> | null;
    if (!wanted.has(id(it?.id))) return x;
    const said = given.filter(g => id(g?.id) === id(it?.id)).map(g => linkWordsOf(g?.link_words).link_words).find(Boolean);
    return said ? { ...it, link_words: said } : x;
  });
}

/** The mark on a collision whose words are still missing after the one return. It stands in the transcript; no model reads it. */
export const linkWordsMissingLines = (collisions: LedgerCollisionEntry[] | null | undefined): string[] =>
  (collisions || []).filter(c => c.link_words_missing).map(c => `- Collision ${c.id} (${c.verse}): ${c.link_words_missing}`);
