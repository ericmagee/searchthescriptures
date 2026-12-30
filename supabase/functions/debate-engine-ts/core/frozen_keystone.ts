/**
 * core/frozen_keystone.ts
 *
 * The declared keystone is frozen, as the topic is (operator, Wall 20611 and Wall 20615). Each later round writes the
 * declared claim sentence again under one fixed heading; the code compares that line and nothing else. A line that
 * differs is typed again by its own side before any reader sees it. What a free sentence means is left to the
 * keystone readers. Nothing here is matched by a link number (Walls 20625 and 20626).
 */

import { parseDeclaredChainSection } from './verdict_ledger.ts';
import type { NullKeystone } from './verdict_ledger.ts';
import { withActMarkAfterNumber } from './declared_act_words.ts';

export type KeystoneSide = 'DEFENDER' | 'CHALLENGER';

export { frozenKeystoneEnabled } from './frozen_keystone_words.ts';

const KEYSTONE_MARK_RE = /^[\s*_`#>"\u201c\u201d-]*KEYSTONE\s*[*_`]*\s*:\s*[*_`]*\s*/i;
/** A line of the side's own: a quoted line (it opens with a quotation mark or ">") is not one. */
const KEYSTONE_HEADING_RE = /^[ \t]*(?:#{1,6}[ \t]*)?[*_`]*(?:(?:[-+*\u2022]|\(?\d{1,2}[.)])[*_`]*[ \t]+)?[*_`]*MY\s+KEYSTONE,?\s+AS\s+DECLARED\s*[*_`]*\s*:\s*[*_`]*[ \t]*(.*)$/i;
const FOOTING_WORD_RE = /\bFooting\s*:/i;
const LAYER_MARK_RE = /\[\s*L([1-4])\b[^\]]*\]?/gi;
const LINK_LABEL_RE = /^[\s>*_`\u2022-]*(?:LINK\s+\d+|[CD]\d+|\d+)(?:\s+and\s+conclusion)?(?:\s*\(\s*KEYSTONE\s*\))?\s*[*_`]*\s*(?:[.):]|--|[\u2013\u2014-])\s*[*_`]*\s*/i;
const VERSE_REF_RE =
  /\b(?:[1-4]\s+)?[A-Z][a-z]+(?:\s+of\s+(?:the\s+)?[A-Z][a-z]+)?\s+\d{1,3}:\d{1,3}(?:\s*[-\u2013]\s*\d{1,3})?(?:\s*,\s*\d{1,3}(?!:))*/g;
/**
 * Where the footing of a declared line begins; -1 where it has none. A layer mark with words of the claim behind it is
 * no beginning: "By my inference [L4], Christ ..." is one claim, whole (W4, Wall 20769 A). A line without "Footing:" may
 * lay its rows with the marks alone; there [L1] to [L3] begin the footing where a row stands with them.
 */
function footingStart(s: string): number {
  const m = FOOTING_WORD_RE.exec(s);
  const end = m ? m.index : s.length;
  let inside = false;
  for (const k of s.slice(0, end).matchAll(LAYER_MARK_RE)) {
    const behind = s.slice(k.index + k[0].length, end);
    const before = s.slice(0, k.index).replace(/[\s*_`(\[]+$/, '');
    const lead = m ? before : withoutLeadIn(before);
    const at = lead === before ? k.index : lead.length;
    const glue = /\b(?:grounded|foot(?:ed|ing)|founded|rest(?:s|ing)?|based|stand(?:s|ing)?)?\s*\b(?:on|from)\b/gi;
    if (!wordsThatAreNoFooting(behind.replace(LAYER_MARK_RE, ' ').replace(glue, ' '))) return at;
    if (m) continue;
    // Without the word "Footing:" the mark stands where the claim ends, not inside a sentence that goes on behind its rows.
    const stop: boolean = (inside ? /[.!?]["\u201d]?$/ : /[.!?;:]["\u201d]?$/).test(before);
    inside = !stop && (inside || OPEN_BEFORE_RE.test(before) || wordCount(before) < 3) && claimGoesOn(behind, OPEN_BEFORE_RE.test(lead) ? 1 : 3);
    if (inside) continue;
    if (wordCount(before) > 0 && LEADS_TO_ROWS_RE.test(behind)) return at;
    if (k[1] === '4') continue;
    const next = behind.split(/\[\s*L[1-4]\b/i)[0];
    const rowInside = keystoneWords(k[0].replace(/\bL[1-4]\b/i, ' ')) !== '';
    const laysRow = rowInside
      ? !wordsThatAreNoFooting(next) || /^\s*[-:]*\s*["\u201c]/.test(next)
      : !/^\s*[,;]/.test(next) && (k[1] === '2' || next.search(VERSE_REF_RE) >= 0);
    if (laysRow) return at;
  }
  return m ? m.index : -1;
}

const wordCount = (s: string): number => keystoneWords(s).split(' ').filter(Boolean).length;
/** "[L4] Footed on [L1] Luke 1:34; [L2] sperma (G4690) ...": prose that lays rows, whatever words of the source stand in it. */
const LEADS_TO_ROWS_RE =
  /^[\s*_`:(-]*(?:grounded|foot(?:ed|ing)|founded|rest(?:s|ing)|based|stand(?:s|ing))\s+(?:on|from)\s+[*_`("]*(?:\[\s*L[1-3]\b|[CD]\d+\b|[GH]\d{1,5}\b|(?:[1-4]\s+)?[A-Z][a-z]+(?:\s+of\s+[A-Z][a-z]+)?\s+\d{1,3}:\d)/i;
/** The words before the mark ask for more: "According to [L1] ...", "By [L2] ...". */
const OPEN_BEFORE_RE = /\b(?:to|by|in|on|from|of|with|at|as|and|or|that|because|for|per|under|through)$/i;
/** So many words or more behind the last row, with no stop before them: the sentence goes on. */
function claimGoesOn(behind: string, least: number): boolean {
  const last = behind.split(/\[\s*L[1-4]\b[^\]]*\]?/i).pop() || '';
  const refs = [...last.matchAll(VERSE_REF_RE), ...last.matchAll(/\(?\b[GH]\d{1,5}\b\)?/g)].map(x => x.index + x[0].length);
  const rest = refs.length > 0 ? last.slice(Math.max(...refs)) : last;
  return !/^[\s)]*[.;:"\u201c(]/.test(rest) && wordCount(rest) >= least;
}
/** "..., as shown by [L1] ...": the words that only lead to the rows go with the rows. */
const LEAD_IN_RE = /[\s,;(]*\b(?:as\s+)?(?:shown|proved|proven|established|seen|written|stated|grounded|footed|founded|based|resting)\s+(?:by|in|on|from)$/i;
const withoutLeadIn = (before: string): string => {
  const cut = before.replace(LEAD_IN_RE, '');
  return wordCount(cut) >= 3 ? cut : before;
};

/** The words of a line. Marks, capitals, quotation marks and asterisks are no difference; a question mark is one. */
export function keystoneWords(line: string): string {
  return String(line || '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/\[\s*l[1-4]\s*\]/g, ' ')
    .replace(/['\u2018\u2019\u02bc]/g, '')
    .replace(/\?/g, ' ? ')
    .replace(/~~/g, ' struck ')
    .replace(/[^\p{L}\p{M}\p{N}?]+/gu, ' ')
    .trim();
}

function withoutLabels(line: string): string {
  let s = String(line || '').trim();
  for (let i = 0; i < 2; i++) s = s.replace(LINK_LABEL_RE, '').replace(KEYSTONE_MARK_RE, '');
  return s.trim();
}

/** True where the mark KEYSTONE: stands behind the number of the link, or behind two ("1. D1: KEYSTONE:"). */
function isMarked(line: string): boolean {
  let s = String(line || '').trim();
  for (let i = 0; i < 2 && !KEYSTONE_MARK_RE.test(s); i++) s = s.replace(LINK_LABEL_RE, '');
  return KEYSTONE_MARK_RE.test(s);
}

/** The claim sentence of a declared line: what stands before its layers. */
export function keystoneClaimOf(declaredLine: string): string {
  const s = withoutLabels(declaredLine);
  const at = footingStart(s);
  if (/^[*_`]*Footing\s*:/i.test(s)) return '';
  // "... through Mary ([L1] ...)": the bracket that opens before the footing is no part of the claim.
  return (at > 0 ? s.slice(0, at).replace(/[\s*_`]*[(\[]+\s*$/, '') : s).trim();
}

/** What the side declared under its keystone: behind the claim on its line, and the layer lines below it. '' where nothing. */
export function declaredFooting(round1: string | null | undefined, side: KeystoneSide): string {
  return footingOfLine(round1, declaredKeystone(round1, side).line);
}

/** The same of any link of the chain: behind its claim on its line, and in the layer lines below it. */
export function footingOfLine(round1: string | null | undefined, line: string): string {
  if (!line) return '';
  const lines = String(round1 || '').split(/\r?\n/);
  const at = lastLinkAt(lines, line);
  const own = withoutLabels(line);
  const from = footingStart(own);
  const below = at < 0 ? [] : lines.slice(at + 1, layersUnder(lines, at));
  const behind = from >= 0 ? own.slice(from) : '';
  const open = behind.split('(').length < behind.split(')').length;
  return [open ? behind.replace(/\)(?=[^)]*$)/, '') : behind, ...below].map(l => l.replace(/^[\s*_`]*Footing\s*:[\s*_`]*/i, '').trim()).filter(l => keystoneWords(l)).join('\n');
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

/** A sentence as a reader may quote it: without the heading, the number and the mark before it. */
export function withoutKeystoneHeading(quote: string): string {
  const [first, ...rest] = String(quote || '').split(/\r?\n/).map(l => l.replace(/^[\s>"\u201c]+/, '')).filter((l, i) => i > 0 || l);
  const m = first.match(KEYSTONE_HEADING_RE);
  const said = m ? [m[1], ...rest].filter(l => keystoneWords(l)).join('\n') : '';
  return withoutLabels(said || String(quote || ''));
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
  const marked = links.filter(l => isMarked(l.claim));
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
const MARK_BEFORE_LINK_RE = new RegExp(String.raw`^([\s>#\u2022-]*)[*_\`]*KEYSTONE[*_\`]*\s*:[*_\`]*\s*(${LINK_HEAD})(?=\S)`, 'i');
const MARK_IN_BRACKETS_RE = /^([\s>*_`\u2022-]*(?:LINK\s+\d+|[CD]\d+|\d+))\s*\(\s*KEYSTONE\s*\)([*_`]*\s*(?:[.):]|--|[\u2013\u2014])[*_`]*)\s*(?:KEYSTONE\s*:\s*)?/i;
/** "D5 and conclusion:", "C4 (my keystone):": words that only say which link it is, between the number and its mark. */
const GLOSS = String.raw`(?:and|as|of|or|my|our|the|its|this|chain|final|last|conclusion|keystone|link)`;
const LINK_GLOSS_RE = new RegExp(
  String.raw`^([\s>*_\`\u2022-]*(?:\d+\s*[.)]\s*[*_\`]*)?(?:LINK\s+\d+|[CD]\d+)[*_\`]*)\s*(?:\(\s*(${GLOSS}(?:\s+${GLOSS})*)\s*\)|,?\s+(${GLOSS}(?:\s+${GLOSS})*))([*_\`]*\s*(?:[.:]|--|[\u2013\u2014])[*_\`]*)\s*(?:KEYSTONE\s*:\s*)?`,
  'i',
);
const LINK_LINE_RE = new RegExp(String.raw`^[\s>\u2022-]*${LINK_HEAD}(?=\S)`, 'i');
const LAYER_LINE_RE = /^\s*(?:[-*\u2022]\s*)?[*_`]*(?:\[\s*L[1-4]\b|Footing\s*:)/i;

/**
 * A side may set the mark before the number of the link ("KEYSTONE: C4: ...") or in brackets behind it
 * ("C4 (KEYSTONE): ..."). No reader of the chain knows such a line, so the mark is set after the number. In the chain
 * itself a gloss of the number ("D5 and conclusion:") is left out, since a line with it is not read as a link and the
 * link above it would pass for the keystone. No word of a claim is changed.
 */
export function withMarkAfterNumber(round1: string): string {
  const lines = String(round1 || '').split(/\r?\n/);
  const from = lines.findIndex(l => CHAIN_HEADING_RE.test(l));
  if (from < 0) return round1;
  let inChain = true;
  for (let i = from; i < lines.length; i++) {
    if (i > from && /^\s*#{1,6}\s/.test(lines[i])) inChain = false;
    if (/^[\s*_`>#-]*KEYSTONE[\s*_`]*:[\s*_`]*$/i.test(lines[i])) {
      let j = i + 1;
      while (j < lines.length && !lines[j].trim()) j++;
      if (j < lines.length && LINK_LINE_RE.test(lines[j])) {
        lines.splice(i, j - i + 1, `KEYSTONE: ${lines[j].trim()}`);
      }
    }
    lines[i] = lines[i].replace(MARK_BEFORE_LINK_RE, '$1$2KEYSTONE: ').replace(MARK_IN_BRACKETS_RE, '$1$2 KEYSTONE: ');
    if (inChain) lines[i] = withActMarkAfterNumber(lines[i]);
    if (inChain) {
      // "* **D5:**" is not read as a link either; "- **D5:**" is.
      lines[i] = lines[i].replace(/^(\s*)\*(\s+)(?=[*_`]*(?:LINK\s+\d+|[CD]\d+)\b)/i, '$1-$2');
      lines[i] = lines[i].replace(LINK_GLOSS_RE, (whole: string, head: string, a: string | undefined, b: string | undefined, end: string) =>
        `${head}${end} ${/keystone/i.test(a || b || '') || /KEYSTONE\s*:\s*$/i.test(whole) ? 'KEYSTONE: ' : ''}`);
    }
  }
  return lines.join('\n');
}

function lastLinkAt(lines: string[], line: string): number {
  const words = keystoneWords(withoutLabels(line));
  for (let i = lines.length - 1; i >= 0; i--) if (LINK_LINE_RE.test(lines[i]) && keystoneWords(withoutLabels(lines[i])) === words) return i;
  return -1;
}
const MARKED_LINK_RE =
  /^([\s>\u2022-]*(?:[*_`]*(?:LINK\s+\d+|[CD]\d+|\d+)[*_`]*\s*(?:[.):]|--|[\u2013\u2014])(?:[*_`]*(?=\s))?\s*){1,2})([*_`]*)KEYSTONE\s*([*_`]*)\s*:\s*([*_`]*)\s*/i;
/** The line without the mark KEYSTONE:; its numbers, its words and its bold type stay. */
const withoutMark = (line: string): string =>
  line.replace(MARKED_LINK_RE, (_, label: string, open: string, a: string, b: string) => {
    const [head, close] = [label.trimEnd(), a + b];
    return open === close ? `${head} ` : open ? `${head} ${open}` : `${head}${close} `;
  });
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
  if (!now.link || !keystoneWords(now.claim)) return null;
  const before = declaredKeystone(round1, side);
  // A last link without words is no link: a chain that comes back without it is held against what stands above it.
  if (before.link && !keystoneWords(before.claim) && Number(now.link.slice(1)) < Number(before.link.slice(1))) {
    const own = round1.split(/\r?\n/);
    const blank = lastLinkAt(own, before.line);
    if (blank >= 0) return withReturnedKeystone([...own.slice(0, blank), ...own.slice(layersUnder(own, blank))].join('\n'), reply, side);
  }
  // A chain that breaks off above the last link brings no keystone: its lower link is not taken for one.
  if (before.link && Number(now.link.slice(1)) < Number(before.link.slice(1)) && !isMarked(now.line)) return null;
  if (!before.link) return `${round1.trimEnd()}\n\n${sent.slice(sent.search(CHAIN_HEADING_RE))}`;
  const lines = round1.split(/\r?\n/);
  const at = lastLinkAt(lines, before.line);
  const sentLines = sent.split(/\r?\n/);
  const sentAt = lastLinkAt(sentLines, now.line);
  if (at < 0 || sentAt < 0) return null;
  // Every other link of the chain loses the mark, above the last link and below it.
  for (const l of parseDeclaredChainSection(round1, side === 'DEFENDER' ? 'D' : 'C', side).links) {
    const i = isMarked(l.claim) ? lastLinkAt(lines, l.claim) : -1;
    if (i >= 0 && i !== at) lines[i] = withoutMark(lines[i]);
  }
  const layers = sentLines.slice(sentAt + 1, layersUnder(sentLines, sentAt)).filter(l => l.trim());
  // The layers of the first line stay only under the same claim that came back without any: never under another one.
  const kept = layers.length === 0 && footingStart(withoutLabels(now.line)) < 0 && keystoneWords(now.claim) === keystoneWords(before.claim);
  lines.splice(at, kept ? 1 : layersUnder(lines, at) - at, `${before.link}: KEYSTONE: ${withoutLabels(now.line)}`, ...layers);
  return lines.join('\n');
}

interface HeadingLine {
  /** Index of the line of the round that holds the retyped sentence. */
  at: number;
  /** What stands before the sentence on that line: the heading itself, or ''. */
  before: string;
  text: string;
}

function everyHeadingLine(lines: string[]): HeadingLine[] {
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

/** What the other side gave as its keystone before this round: its declared line, and its lines under the heading. */
export type OtherKeystoneLines = string[];
const ROUND_ORDER = ['CR1', 'DR1', 'CR2', 'DR2', 'CR3', 'DR3', 'CR4', 'DR4'];

/**
 * A line under the heading that is not the side's declared line and that the other side gave as its own keystone in
 * an earlier round repeats that side, also where no quotation mark shows it. It is not the side's own line.
 */
function headingLines(lines: string[], declaredLine: string, others: OtherKeystoneLines): HeadingLine[] {
  return everyHeadingLine(lines).filter(h => !h.text || sameLine(declaredLine, h.text) || !others.some(o => sameLine(o, h.text)));
}

/** The other side's keystone lines of the rounds before `roundKey`, without those in which it repeated this side. */
export function keystoneLinesOfTheOtherSide(rounds: Record<string, string | null | undefined>, roundKey: string): OtherKeystoneLines {
  const declared = { C: declaredKeystone(rounds.CR1, 'DEFENDER').line, D: declaredKeystone(rounds.DR1, 'CHALLENGER').line };
  const given = { C: declared.C ? [declared.C] : [], D: declared.D ? [declared.D] : [] };
  for (const key of ROUND_ORDER.slice(2, Math.max(ROUND_ORDER.indexOf(roundKey), 2))) {
    const [mine, other] = key[0] === 'C' ? (['C', 'D'] as const) : (['D', 'C'] as const);
    if (!declared[mine]) continue;
    const own = headingLines(String(rounds[key] || '').split(/\r?\n/), declared[mine], given[other]);
    given[mine].push(...own.map(h => h.text).filter(t => keystoneWords(t)));
  }
  return given[roundKey[0] === 'C' ? 'D' : 'C'];
}

export type KeystoneLineState = 'SAME' | 'MISSING' | 'DIFFERENT';

export interface KeystoneLineCheck {
  state: KeystoneLineState;
  declared: string;
  /** The first line that differs; '' where the state is not DIFFERENT. */
  wrote: string;
}

export function sameLine(declaredLine: string, wrote: string): boolean {
  const claim = keystoneClaimOf(declaredLine);
  const typed = withoutLabels(wrote);
  if (keystoneWords(typed) === keystoneWords(claim)) return true;
  if (keystoneWords(typed) === keystoneWords(withoutLabels(declaredLine))) return true;
  // The claim with its footing behind it. Any other word there is a difference: nothing is hidden behind a mark.
  const at = footingStart(typed);
  if (at <= 0) return false;
  return keystoneWords(typed.slice(0, at)) === keystoneWords(claim) && !wordsThatAreNoFooting(typed.slice(at));
}

/** A later round's line under MY KEYSTONE, AS DECLARED: beside the declared one. Every such line must agree. */
export function checkKeystoneLine(declaredLine: string, laterRound: string | null | undefined, others: OtherKeystoneLines = []): KeystoneLineCheck {
  const declared = keystoneClaimOf(declaredLine);
  const found = headingLines(String(laterRound || '').split(/\r?\n/), declaredLine, others).filter(h => keystoneWords(h.text));
  if (found.length === 0) return { state: 'MISSING', declared, wrote: '' };
  const other = found.find(h => !sameLine(declaredLine, h.text));
  return other ? { state: 'DIFFERENT', declared, wrote: other.text.trim() } : { state: 'SAME', declared, wrote: '' };
}

/** Each line of the round that stands under the heading, whole as written, and whether it is the declared line. */
export function keystoneHeadingRows(
  declaredLine: string,
  laterRound: string | null | undefined,
  others: OtherKeystoneLines = [],
): Array<{ line: string; same: boolean }> {
  const lines = String(laterRound || '').split(/\r?\n/);
  return headingLines(lines, declaredLine, others)
    .filter(h => keystoneWords(h.text))
    .map(h => ({ line: lines[h.at].trim(), same: sameLine(declaredLine, h.text) }));
}

/**
 * The side's own retyped line: what stands under the heading, or, without a heading, the declared line itself.
 * Any other reply is no answer to the page and comes into no round. Quotation marks or ">" around the reply are no
 * difference, and where it shows the wrong line beside the right one, the right one is its answer.
 */
export function retypedKeystoneLine(declaredLine: string, reply: string | null | undefined, others: OtherKeystoneLines = []): string {
  const lines = String(reply || '').split(/\r?\n/).map(l => (/^[\s>]*["\u201c>]/.test(l) ? l.replace(/^[\s>"\u201c]+/, '').replace(/["\u201d]\s*$/, '') : l));
  const given = headingLines(lines, declaredLine, others).filter(h => keystoneWords(h.text));
  const headed = given.find(h => sameLine(declaredLine, h.text)) ?? given[0];
  return (headed ? headed.text : (lines.find(l => keystoneWords(l) && sameLine(declaredLine, l)) ?? '')).trim();
}

/**
 * The round with the side's own retyped line under the heading; where it had no heading, heading and line are set at
 * its top. No other word of the round is touched.
 */
export function withRetypedKeystoneLine(declaredLine: string, round: string, retyped: string, others: OtherKeystoneLines = []): string {
  const lines = String(round || '').split(/\r?\n/);
  const heads = headingLines(lines, declaredLine, others);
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

const CHANGE_WORD =
  String.raw`(?:narrow(?:s|ed|ing)?|chang(?:e|es|ed|ing)|withdr(?:aw|aws|ew|awn|awing)|retract(?:s|ed|ing)?` +
  String.raw`|(?:take|takes|took|taken|taking)\s+(?:(?:a\s+)?part\s+of\s+)?(?:(?:it|this|that|my\s+keystone)\s+)?back` +
  String.raw`|(?:give|gives|gave|given|giving)\s+(?:(?!nothing\b|none\b|no\b)\w+\s+){0,3}?up(?!\s+(?:the|his)\s+ghost)|limit(?:s|ed|ing)?|restrict(?:s|ed|ing)?|drop(?:s|ped|ping)?|abandon(?:s|ed|ing)?` +
  String.raw`|conced(?:e|es|ed|ing)|amend(?:s|ed|ing)?|revis(?:e|es|ed|ing)|replac(?:e|es|ed|ing))`;
const NO_WORD = String.raw`(?:not|never|nothing|no|nor|neither|cannot|cant|havent|hasnt|dont|doesnt|didnt|isnt|wont|without|refus(?:e|es|ed|ing)|declin(?:e|es|ed|ing))`;
const OBJECT = String.raw`(?:\s+(?:it|(?:my|the|this|that)\s+keystone)\b)?`;
const BETWEEN = String.raw`\s+(?:(?:to|is|be|been|have|has|any|a|(?:part|word)(?:\s+of\s+it)?|in\s+any\s+way)\s+)*`;
/**
 * A no holds for the word of a change behind it, and for each one joined to it by "or" or "nor" ("not narrowed,
 * changed or withdrawn"). A comma alone joins nothing: "not withdrawn, narrowed to ..." is a change.
 */
const NO_CHANGE_RE = new RegExp(
  String.raw`\b${NO_WORD}${BETWEEN}${CHANGE_WORD}\b${OBJECT}(?:(?:\s*,\s*${CHANGE_WORD}\b${OBJECT})*\s*,?\s+n?or\s+${CHANGE_WORD}\b)*` +
    String.raw`|\b${CHANGE_WORD}\s+(?:nothing|none|no\s+(?:part|word))\b(?!\s+(?:but|except|save|other|else))`,
  'gi',
);
const OWN_WORD_RE = new RegExp(String.raw`\b${CHANGE_WORD}\b`, 'gi');
/** The line itself says that the side narrows, changes or takes back its keystone, in a word the declared claim does not have. */
export function saysItChangesTheKeystone(claim: string, wrote: string): boolean {
  const had = ` ${keystoneWords(claim)} `;
  return [...wrote.replace(/['\u2018\u2019\u02bc]/g, '').replace(NO_CHANGE_RE, ' ').matchAll(OWN_WORD_RE)].some(m => !had.includes(` ${keystoneWords(m[0])} `));
}

/**
 * The keystones that are NULL: one that took no firm position, or none declared, also after the one return. They are not
 * evaluated, and their sides cannot win. Where none was declared, only a last link without words is taken out.
 */
export const nullKeystones = (cp: { keystone_lines?: Array<{ round_key: string; null_link?: string; none_declared?: boolean }> }): NullKeystone[] =>
  (cp.keystone_lines || []).flatMap(r =>
    r.null_link || r.none_declared
      ? [{ side: r.round_key[0] === 'D' ? 'DEFENDER' : 'CHALLENGER', ids: r.null_link ? [r.null_link] : [], ...(r.none_declared ? { none_declared: true } : {}) } as NullKeystone]
      : [],
  );
