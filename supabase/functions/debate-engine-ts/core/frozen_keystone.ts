/**
 * core/frozen_keystone.ts
 *
 * The declared keystone is frozen, as the topic is (operator, Wall 20611 and Wall 20615). Each later round writes the
 * declared claim sentence again under one fixed heading; the code compares that line and nothing else. A line that
 * differs is typed again by its own side before any reader sees it. What a free sentence means is left to the
 * keystone readers. Nothing here is matched by a link number (Walls 20625 and 20626).
 */

import { parseDeclaredChainSection } from './verdict_ledger.ts';

export type KeystoneSide = 'DEFENDER' | 'CHALLENGER';

export { frozenKeystoneEnabled } from './frozen_keystone_words.ts';

const KEYSTONE_MARK_RE = /^[\s*_`#>"\u201c\u201d-]*KEYSTONE\s*[*_`]*\s*:\s*[*_`]*\s*/i;
/** A line of the side's own: a quoted line (it opens with a quotation mark or ">") is not one. */
const KEYSTONE_HEADING_RE = /^[ \t]*(?:#{1,6}[ \t]*)?[*_`]*MY\s+KEYSTONE,?\s+AS\s+DECLARED\s*[*_`]*\s*:\s*[*_`]*[ \t]*(.*)$/i;
const FOOTING_START_RE = /\[\s*L[1-4]\b|\bFooting\s*:/i;
const LINK_LABEL_RE = /^[\s*_`]*(?:LINK\s+\d+|[CD]\d+|\d+)(?:\s+and\s+conclusion)?\s*[*_`]*\s*(?:[.):]|--|[\u2013\u2014-])\s*[*_`]*\s*/i;
const VERSE_REF_RE =
  /\b(?:[1-4]\s+)?[A-Z][a-z]+(?:\s+(?:of\s+)?[A-Z][a-z]+)*\s+\d{1,3}:\d{1,3}(?:\s*[-\u2013]\s*\d{1,3})?(?:\s*,\s*\d{1,3}(?!:))*/g;

/** The words of a line. Marks, capitals, quotation marks and asterisks are no difference; a question mark is one. */
export function keystoneWords(line: string): string {
  return String(line || '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/['\u2018\u2019\u02bc]/g, '')
    .replace(/\?/g, ' ? ')
    .replace(/[^\p{L}\p{M}\p{N}?]+/gu, ' ')
    .trim();
}

function withoutLabels(line: string): string {
  let s = String(line || '').trim();
  for (let i = 0; i < 2; i++) s = s.replace(LINK_LABEL_RE, '').replace(KEYSTONE_MARK_RE, '');
  return s.trim();
}

/** The claim sentence of a declared line: what stands before its layers. */
export function keystoneClaimOf(declaredLine: string): string {
  const s = withoutLabels(declaredLine);
  const at = s.search(FOOTING_START_RE);
  return (at > 0 ? s.slice(0, at) : s).trim();
}

/** What stands behind the claim once layer marks, verse references and Strong's numbers are taken out. */
function wordsThatAreNoFooting(rest: string): string {
  return keystoneWords(
    rest
      .replace(/\bL[1-4]\b/gi, ' ')
      .replace(/\bFooting\s*:/gi, ' ')
      .replace(VERSE_REF_RE, ' ')
      .replace(/\b[GH]\d{1,5}\b/g, ' ')
      .replace(/\b(?:with|and)\b/gi, ' '),
  );
}

export type DeclaredKeystoneFault = 'NO_CHAIN' | 'NOT_MARKED' | 'MARKED_ELSEWHERE' | 'MORE_THAN_ONE_SENTENCE';

export interface DeclaredKeystone {
  /** The claim sentence of the last declared link; '' where round 1 declared no chain. */
  claim: string;
  /** The last declared line whole. */
  line: string;
  link: string | null;
  /** What sends round 1 back once: the mark stands on the last link and on no other, and the claim is one sentence. */
  faults: DeclaredKeystoneFault[];
}

/** A stop inside a quotation, in "1 Cor. 15:3" or in "v. 32" ends no sentence. */
function sentencesIn(claim: string): number {
  const bare = claim
    .replace(/["\u201c]([^"\u201c\u201d]*)["\u201d]/g, (_, q: string) => (/[.!?]\s*$/.test(q) ? ' Quoted. ' : ' Quoted '))
    .replace(VERSE_REF_RE, ' ')
    .replace(/[*_`)\]]+/g, '');
  return bare.split(/(?<!\b(?:St|v|vv|ch|cf))[.!?]\s+(?=[("\[]*\p{Lu})/u).filter(x => keystoneWords(x)).length;
}

/** The last link of the chain is the keystone and carries the mark KEYSTONE: alone (Wall 20627 B 1). */
export function declaredKeystone(round1: string | null | undefined, side: KeystoneSide): DeclaredKeystone {
  const links = parseDeclaredChainSection(String(round1 || ''), side === 'DEFENDER' ? 'D' : 'C', side).links;
  // The link of the highest number, not the last one written: a chain set out of order has one last link.
  const last = links.reduce<(typeof links)[number] | null>((a, l) => (a && a.num > l.num ? a : l), null);
  if (!last) return { claim: '', line: '', link: null, faults: ['NO_CHAIN'] };
  const marked = links.filter(l => KEYSTONE_MARK_RE.test(l.claim.replace(LINK_LABEL_RE, '')));
  const claim = keystoneClaimOf(last.claim);
  const faults: DeclaredKeystoneFault[] = [];
  if (marked.length === 0) faults.push('NOT_MARKED');
  else if (marked.some(l => l !== last)) faults.push('MARKED_ELSEWHERE');
  // "Yes, ..." and "No, ..." are not sentences of their own.
  if (sentencesIn(claim.replace(/^(yes|no)\.\s+/i, '')) > 1) faults.push('MORE_THAN_ONE_SENTENCE');
  return { claim, line: last.claim, link: last.id, faults };
}

const CHAIN_HEADING_RE = /DECLARED(?:\s+\w+)?\s+CHAIN\b/i;
const LINK_HEAD = String.raw`[*_\`]*(?:LINK\s+\d+|[CD]\d+|\d+)[*_\`]*\s*(?:[.):]|--|[\u2013\u2014])[*_\`]*\s*`;
const MARK_BEFORE_LINK_RE = new RegExp(String.raw`^([\s>#-]*)[*_\`]*KEYSTONE[*_\`]*\s*:[*_\`]*\s*(${LINK_HEAD})(?=\S)`, 'i');
const LINK_LINE_RE = new RegExp(String.raw`^[\s>-]*${LINK_HEAD}(?=\S)`, 'i');
const LAYER_LINE_RE = /^\s*(?:[-*\u2022]\s*)?[*_`]*(?:\[\s*L[1-4]\b|Footing\s*:)/i;

/**
 * A side may set the mark before the number of the link ("KEYSTONE: C4: ..."). No reader of the chain knows such a
 * line as a link, so the mark is set after the number. No word is changed.
 */
export function withMarkAfterNumber(round1: string): string {
  const lines = String(round1 || '').split(/\r?\n/);
  const from = lines.findIndex(l => CHAIN_HEADING_RE.test(l));
  if (from < 0) return round1;
  for (let i = from; i < lines.length; i++) {
    if (/^[\s*_`>#-]*KEYSTONE[\s*_`]*:[\s*_`]*$/i.test(lines[i])) {
      let j = i + 1;
      while (j < lines.length && !lines[j].trim()) j++;
      if (j < lines.length && LINK_LINE_RE.test(lines[j])) {
        lines.splice(i, j - i + 1, `KEYSTONE: ${lines[j].trim()}`);
      }
    }
    lines[i] = lines[i].replace(MARK_BEFORE_LINK_RE, '$1$2KEYSTONE: ');
  }
  return lines.join('\n');
}

function lastLinkAt(lines: string[], line: string): number {
  const words = keystoneWords(withoutLabels(line));
  for (let i = lines.length - 1; i >= 0; i--) if (LINK_LINE_RE.test(lines[i]) && keystoneWords(withoutLabels(lines[i])) === words) return i;
  return -1;
}
function layersUnder(lines: string[], at: number): number {
  let end = at + 1;
  for (let i = at + 1; i < lines.length && (LAYER_LINE_RE.test(lines[i]) || !lines[i].trim()); i++) if (lines[i].trim()) end = i + 1;
  return end;
}

/**
 * Round 1 with the last link of the returned DECLARED CHAIN in the place of its own, with the layers under it, and
 * the mark on it alone. Every other link keeps its first wording. Null where the reply holds no chain.
 */
export function withReturnedKeystone(round1: string, reply: string | null | undefined, side: KeystoneSide): string | null {
  let sent = withMarkAfterNumber(String(reply || ''));
  if (!CHAIN_HEADING_RE.test(sent)) sent = `DECLARED CHAIN\n${sent}`;
  const now = declaredKeystone(sent, side);
  if (!now.link) return null;
  const before = declaredKeystone(round1, side);
  if (!before.link) return `${round1.trimEnd()}\n\n${sent.slice(sent.search(CHAIN_HEADING_RE))}`;
  const lines = round1.split(/\r?\n/);
  const at = lastLinkAt(lines, before.line);
  const sentLines = sent.split(/\r?\n/);
  const sentAt = lastLinkAt(sentLines, now.line);
  if (at < 0 || sentAt < 0) return null;
  const from = lines.findIndex(l => CHAIN_HEADING_RE.test(l));
  for (let i = Math.max(from, 0); i < at; i++) {
    if (LINK_LINE_RE.test(lines[i])) lines[i] = lines[i].replace(new RegExp(`^([\\s>-]*${LINK_HEAD})[*_\`]*KEYSTONE[*_\`]*\\s*:[*_\`]*\\s*`, 'i'), '$1');
  }
  const layers = sentLines.slice(sentAt + 1, layersUnder(sentLines, sentAt)).filter(l => l.trim());
  lines.splice(at, layers.length > 0 ? layersUnder(lines, at) - at : 1, `${before.link}: KEYSTONE: ${withoutLabels(now.line)}`, ...layers);
  return lines.join('\n');
}

interface HeadingLine {
  /** Index of the line of the round that holds the retyped sentence. */
  at: number;
  /** What stands before the sentence on that line: the heading itself, or ''. */
  before: string;
  text: string;
}

function headingLines(lines: string[]): HeadingLine[] {
  const out: HeadingLine[] = [];
  lines.forEach((l, i) => {
    const m = l.match(KEYSTONE_HEADING_RE);
    if (!m) return;
    if (keystoneWords(m[1])) {
      out.push({ at: i, before: l.slice(0, l.length - m[1].length), text: m[1] });
      return;
    }
    let j = i + 1;
    while (j < lines.length && !keystoneWords(lines[j])) j++;
    const next = lines[j] ?? '';
    out.push(/^\s*#{1,6}\s/.test(next) ? { at: i, before: l, text: '' } : { at: Math.min(j, lines.length), before: '', text: next });
  });
  return out;
}

export type KeystoneLineState = 'SAME' | 'MISSING' | 'DIFFERENT';

export interface KeystoneLineCheck {
  state: KeystoneLineState;
  declared: string;
  /** The first line that differs; '' where the state is not DIFFERENT. */
  wrote: string;
}

function sameLine(declaredLine: string, wrote: string): boolean {
  const claim = keystoneClaimOf(declaredLine);
  const typed = withoutLabels(wrote);
  if (keystoneWords(typed) === keystoneWords(claim)) return true;
  if (keystoneWords(typed) === keystoneWords(withoutLabels(declaredLine))) return true;
  // The claim with its footing behind it. Any other word there is a difference: nothing is hidden behind a mark.
  const at = typed.search(FOOTING_START_RE);
  if (at <= 0) return false;
  return keystoneWords(typed.slice(0, at)) === keystoneWords(claim) && !wordsThatAreNoFooting(typed.slice(at));
}

/** A later round's line under MY KEYSTONE, AS DECLARED: beside the declared one. Every such line must agree. */
export function checkKeystoneLine(declaredLine: string, laterRound: string | null | undefined): KeystoneLineCheck {
  const declared = keystoneClaimOf(declaredLine);
  const found = headingLines(String(laterRound || '').split(/\r?\n/)).filter(h => keystoneWords(h.text));
  if (found.length === 0) return { state: 'MISSING', declared, wrote: '' };
  const other = found.find(h => !sameLine(declaredLine, h.text));
  return other ? { state: 'DIFFERENT', declared, wrote: other.text.trim() } : { state: 'SAME', declared, wrote: '' };
}

/** Each line of the round that stands under the heading, whole as written, and whether it is the declared line. */
export function keystoneHeadingRows(declaredLine: string, laterRound: string | null | undefined): Array<{ line: string; same: boolean }> {
  const lines = String(laterRound || '').split(/\r?\n/);
  return headingLines(lines)
    .filter(h => keystoneWords(h.text))
    .map(h => ({ line: lines[h.at].trim(), same: sameLine(declaredLine, h.text) }));
}

/** The side's own retyped line. The reply may repeat the heading; its first line with words is the answer. */
export function retypedKeystoneLine(reply: string | null | undefined): string {
  const lines = String(reply || '').split(/\r?\n/);
  const headed = headingLines(lines).find(h => keystoneWords(h.text));
  return (headed ? headed.text : (lines.find(l => keystoneWords(l)) ?? '')).trim();
}

/**
 * The round with the side's own retyped line under the heading; where it had no heading, heading and line are set at
 * its top. No other word of the round is touched.
 */
export function withRetypedKeystoneLine(declaredLine: string, round: string, retyped: string): string {
  const lines = String(round || '').split(/\r?\n/);
  const heads = headingLines(lines);
  if (heads.length === 0) return `MY KEYSTONE, AS DECLARED: ${retyped}\n\n${round}`;
  for (const h of heads) {
    if (h.text && sameLine(declaredLine, h.text)) continue;
    lines[h.at] = h.before && !h.text ? `${h.before.trimEnd()} ${retyped}` : `${h.before}${retyped}`;
  }
  return lines.join('\n');
}

/** The mark that stands under a heading the side did not write, also when it was asked for it. */
export const HEADING_MISSING = 'HEADING MISSING';
export const withHeadingSetByTheEngine = (claim: string, round: string): string =>
  `MY KEYSTONE, AS DECLARED: ${claim}\n${HEADING_MISSING}\n\n${round}`;

const OWN_WORD_RE =
  /(?<!\b(?:not|never|nothing|no|nor)\s+(?:is\s+|have\s+|been\s+)?)\b(?:narrow(?:s|ed|ing)?|chang(?:e|es|ed|ing)|withdr(?:aw|aws|ew|awn|awing)|(?:take|takes|took|taken|taking)\s+(?:it\s+)?back|conced(?:e|es|ed|ing)|amend(?:s|ed|ing)?|revis(?:e|es|ed|ing)|replac(?:e|es|ed|ing))\b/gi;
/** The line itself says that the side narrows, changes or takes back its keystone, in a word the declared claim does not have. */
export function saysItChangesTheKeystone(claim: string, wrote: string): boolean {
  const had = new Set(keystoneWords(claim).split(' '));
  return [...wrote.matchAll(OWN_WORD_RE)].some(m => !had.has(m[0].toLowerCase().split(/\s/)[0]));
}
