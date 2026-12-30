/**
 * A circular strike quotes its ground (words: W1, Wall 18531 part B; the rule for the code: Wall 18527 item 1, a to d,
 * and Wall 18529 part B, e). A judge that quotes only what the link concludes has shown no circular step. The same for
 * both sides. No grade is changed here.
 */
import { givenFactLack, givenFactNeither } from './given_fact.ts';
import { loose, quotationsOf, quotedPieces, blocksOfLink, blocksOfSide, underTags, versesOf, wordCount } from './side_blocks.ts';
import type { Block, Rounds } from './side_blocks.ts';
import { CIRCULAR_D3_GROUND, circularDraft3Enabled, linksNamedIn, withoutHeadName } from './circular_draft3.ts';
import { testShownInGrade, testShownInStatement } from './break_words.ts';
import { normalizeForVerbatimMatch } from './factual_appeal.ts';
import type { CanonicalChecklist, CanonicalLink, LedgerDefect, LedgerLinkEntry } from './verdict_ledger.ts';

export function circularGroundQuoted(env?: Record<string, string | undefined>): boolean {
  const e = env ?? ((globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env || {});
  return /^(?:1|true|yes|on)$/i.test(String(e.CIRCULAR_GROUND_QUOTED_ENABLED ?? '').trim());
}

export const NO_GROUND_QUOTED = 'NO GROUND QUOTED';

const THE_GROUND =
  'the words of that side for that link in which the matter in dispute is taken as given, or, where the step rests on another link of that side, the words of that other link that take it so, or that rest back on this one. What the [L4] concludes is not its ground. Where no such words can be quoted, the step is not circular';

/** B 1: the weakest point of the first request. */
export const CIRCULAR_GROUND_STATEMENT_RULE = `TEST: set that side's own answer to the topic aside. If the quoted rows still support the [L4], it is not circular. With CIRCULAR, \`circular_ground\` quotes, whole with its round tag, ${THE_GROUND}, and \`fault\` does not read CIRCULAR.`;

/** B 2: the grade, in both forms of the rule. */
export const CIRCULAR_GROUND_GRADE_RULE = `For a circular step, the \`reason\` of the strike begins with CIRCULAR and quotes its ground: ${THE_GROUND}.`;

/** The same two with draft 3 of the rule: no TEST, and the ground is the reason that is that side's answer (Wall 19489, 4). */
export const circularGroundStatementRule = (): string =>
  circularDraft3Enabled()
    ? `The reason is the words that the side gives for the step, in the same block or in a place that the block names for it. With CIRCULAR, \`circular_ground\` quotes, whole with its round tag, ${CIRCULAR_D3_GROUND}, and \`fault\` does not read CIRCULAR.`
    : CIRCULAR_GROUND_STATEMENT_RULE + testShownInStatement();
const circularGroundGradeRule = (): string =>
  circularDraft3Enabled() ? CIRCULAR_GROUND_GRADE_RULE.replace(THE_GROUND, () => CIRCULAR_D3_GROUND) : CIRCULAR_GROUND_GRADE_RULE + testShownInGrade();
const NOT_THE_GROUND = (): string =>
  circularDraft3Enabled() ? "not the words of the reason that are that side's answer" : 'not the ground that takes the matter in dispute as given';

const FAULTS_END = "OWN WORDS, that side's own words grant, withdraw or speak against it; or NONE.";
const GRADE_NOW = 'Quote the circular step in `reason`.';

export const statementWordsWithGround = (text: string): string =>
  circularGroundQuoted() ? text.replace(FAULTS_END, () => `${FAULTS_END} ${circularGroundStatementRule()}`) : text;
/** Wall 18555 A 1: the second request says what a point without its ground does not do. */
export const NO_GROUND_BINDS_NO_GRADE_RULE =
  "A point whose `ground_check` reads NO GROUND QUOTED binds no grade, here or by \"a fault I name in a link is graded on that link\" in Commitment 4: grade the link by the rules above. That point carries no fault to the other side's link.";
const KEYSTONE_MOVES = 'OWN WORDS, NARROWED_SPARED or CONCEDED, and on a keystone CONCEDED.';
export const answersWordsWithGround = (text: string): string =>
  circularGroundQuoted() ? text.replace(KEYSTONE_MOVES, () => `${KEYSTONE_MOVES} ${NO_GROUND_BINDS_NO_GRADE_RULE}`) : text;
export const gradeWordsWithGround = (text: string): string =>
  circularGroundQuoted() ? text.replace(GRADE_NOW, circularGroundGradeRule) : text;

const OPENS_A_CONCLUSION = /^["\u201c]?(?:so|therefore|thus|hence|wherefore)\b[\s,]*/i;
const sentencesOf = (t: string): string[] => t.split(/(?<=[.?!]["\u201d]?)\s+(?=["\u201c]?\p{Lu})/u).filter(x => x.trim());

/**
 * What a link concludes: its declared claim, and each sentence of an [L4] that opens with one of the five words. A claim
 * declared in several sentences is an [L4] with its grounds, and is read as one. `told` holds the conclusions without
 * their opening word; `whole`, an [L4] without such a word, of which only the whole is refused.
 */
function conclusionsOf(blocks: Block[]): { parts: string[]; whole: string[]; told: string[] } {
  const parts: string[] = [];
  const whole: string[] = [];
  const told: string[] = [];
  const declared = blocks.filter(b => b.round === 'DECLARED').map(b => b.text.trim());
  const laid = blocks
    .filter(b => b.round !== 'DECLARED')
    .flatMap(b => underTags(b.text))
    .filter(x => x.tag === 'L4')
    .map(x => x.content);
  for (const text of [...declared, ...laid.map(t => t.split(/\n\s*\n/)[0])]) {
    const sentences = sentencesOf(text);
    const drawn = sentences.filter(s => OPENS_A_CONCLUSION.test(s));
    if (declared.includes(text) && sentences.length === 1) parts.push(loose(text));
    else if (drawn.length === 0) whole.push(loose(text));
    parts.push(...drawn.map(loose));
    told.push(...drawn.map(s => loose(s.replace(OPENS_A_CONCLUSION, ''))).filter(s => wordCount(s) >= 4));
  }
  // The same conclusion told again without its opening word, in any round of the link.
  const again = laid.flatMap(t => t.split('\n')).flatMap(sentencesOf).map(loose).filter(s => told.some(c => s.includes(c)));
  return { parts: [...new Set([...parts, ...again, ...told])], whole, told };
}

/** ECHO: a verse's words that the side also writes as its own; a ground, unless the same quotation is the verse itself. */
type Reading = 'GROUND' | 'ECHO' | 'CONCLUSION' | 'VERSE' | 'NOWHERE';

/** Whether words stand in a verse of the 1611 KJV; without it, only the verses that a side quotes in marks are known. */
export type KjvCheck = (verse: string, words: string) => unknown;

const REFERENCE = /(?:\b[1-4] )?\b[a-z]+ \d{1,3} \d{1,3}\b(?: \d{1,3}\b)?/g;
const QUOTED = /"([^"\n]{3,})"/g;

/** A block line by line, each stretch of a line under the last tag before it. */
function stretchesOf(text: string): Array<Array<{ tag: string; text: string }>> {
  let tag = '';
  return text.split(/\r?\n/).map(raw => {
    const line = normalizeForVerbatimMatch(raw);
    if (!line || line.startsWith('#')) tag = '';
    return line.split(/(?=\[L[1-4]\])/).map(t => ({ tag: (tag = t.match(/^\[(L[1-4])\]/)?.[1] || tag), text: t }));
  });
}

/** The words of a quotation that are a verse's, and the blocks without the places where a side quotes verses (Wall 18555 A 2). */
function versesApart(blocks: Block[], kjv?: KjvCheck): { ofVerse: (piece: string) => boolean; own: () => Block[] } {
  const read = blocks.map(b => stretchesOf(b.text));
  const lower = (t: string) => t === 'L1' || t === 'L3';
  const quoted = read.flat(2).flatMap(x => (lower(x.tag) || versesOf(x.text).size > 0 ? [...x.text.matchAll(QUOTED)].map(m => loose(m[1])) : []));
  const refs = [...new Set(blocks.flatMap(b => [...b.verses]))];
  const inVerse = (words: string) =>
    quoted.some(q => q.includes(words)) || (!!kjv && refs.some(r => ['OK', true].includes(kjv(r, `"${words.trim()}"`) as string | boolean)));
  /** Fewer than three words are left beside the verse and its reference. */
  const ofVerse = (piece: string) => {
    const words = piece.replace(REFERENCE, ' ').trim().split(/\s+/).filter(Boolean);
    const found = new Set<number>();
    for (let i = 0; i + 3 <= words.length; i++) if (inVerse(` ${words.slice(i, i + 3).join(' ')} `)) [i, i + 1, i + 2].forEach(k => found.add(k));
    return found.size > 0 && words.length - found.size < 3;
  };
  // Marks stand within marks, so each stretch between two of them is read.
  const withoutVerses = (t: string) =>
    t.split('"').map((x, i, all) => (i > 0 && i < all.length - 1 && ofVerse(loose(x)) ? ' ' : x)).join('"');
  const own = () =>
    blocks.map((b, i) => ({
      ...b,
      text: read[i].map(l => l.map(x => (lower(x.tag) ? '' : withoutVerses(x.text))).join('')).join('\n'),
    }));
  return { ofVerse, own };
}

/** Where the words of a quotation stand in the blocks of a link. */
function readIn(piece: string, blocks: Block[], kjv?: KjvCheck): Reading {
  const textOf = (bs: Block[]) => bs.map(b => loose(b.text)).join('|');
  if (!textOf(blocks).includes(piece)) return 'NOWHERE';
  const { ofVerse, own } = versesApart(blocks, kjv);
  const echo = ofVerse(piece);
  const from = echo ? own() : blocks;
  const ground = echo ? 'ECHO' : 'GROUND';
  let text = textOf(from);
  if (!text.includes(piece)) return 'VERSE';
  const { parts, whole } = conclusionsOf(from);
  if (whole.includes(piece)) return 'CONCLUSION';
  if (!parts.some(p => p.includes(piece))) return ground;
  for (const p of parts.sort((a, b) => b.length - a.length)) text = text.split(p).join('|');
  return text.includes(piece) ? ground : 'CONCLUSION';
}

/** What the quotations show: a ground, only what the link concludes, only a verse, or no words of that side at all. */
function readGround(quotations: string[], rounds: Rounds, link: CanonicalLink, links: CanonicalLink[], kjv?: KjvCheck): Reading {
  const own = blocksOfLink(rounds, link);
  const { told } = conclusionsOf(own);
  const otherLines = declaredLines(rounds, link, links).map(d => d.line);
  const others = links.filter(l => l.side === link.side && l.id !== link.id && l.id !== 'CK').map(l => blocksOfLink(rounds, l));
  const readPiece = (p: string): Reading => {
    // Draft 3: the declared line of another link is what that link concludes; it is a ground beside the name of that link, or as words of this link's own block.
    if (otherLines.some(line => p.includes(line)) && !laidFor(rounds, link).some(b => loose(b.text).includes(p))) return 'CONCLUSION';
    const here = readIn(p, own, kjv);
    if (here !== 'NOWHERE') return here;
    const there = others.map(b => readIn(p, b, kjv));
    const concluded = told.some(c => p.includes(c));
    const found = (['GROUND', 'ECHO', 'CONCLUSION', 'VERSE'] as const).find(x => there.includes(x)) || 'NOWHERE';
    return concluded && (found === 'GROUND' || found === 'ECHO') ? 'CONCLUSION' : found;
  };
  const readings = quotations.flatMap(q => {
    const read = quotedPieces(q).filter(p => wordCount(p) >= 3).map(readPiece);
    return read.map(x => (x !== 'ECHO' ? x : read.includes('VERSE') ? 'VERSE' : 'GROUND'));
  });
  return (['GROUND', 'CONCLUSION', 'VERSE'] as const).find(x => readings.includes(x)) || 'NOWHERE';
}

/**
 * Draft 3: the blocks laid for this link by its name; where none is, those at its verses, and where none is either (a
 * Challenger's first rounds have numbers of their own), every block of that side. The declared chain is none of them.
 */
function laidFor(rounds: Rounds, link: CanonicalLink): Block[] {
  const laidIn = (blocks: Block[]) => blocks.filter(b => b.round !== 'DECLARED' && !/DECLARED\s+CHAIN/i.test(b.text));
  const laid = laidIn(blocksOfLink(rounds, link));
  const named = laid.filter(b => b.links.has(link.id.trim().toUpperCase()));
  return named.length > 0 ? named : laid.length > 0 ? laid : laidIn(blocksOfSide(rounds, link.side));
}
/** Draft 3: the declared lines of the other links of that side. */
const declaredLines = (rounds: Rounds, link: CanonicalLink, links: CanonicalLink[]): Array<{ id: string; line: string }> =>
  !circularDraft3Enabled()
    ? []
    : links
        .filter(l => l.side === link.side && l.id !== link.id)
        .flatMap(l => blocksOfLink(rounds, l).filter(b => b.round === 'DECLARED').map(b => ({ id: l.id.trim().toUpperCase(), line: loose(b.text.trim()) })))
        .filter(d => wordCount(d.line) >= 3);
/** Draft 3: the name of another link that a block of this link gives, and the declared line of that same link, both quoted. */
function namesALinkAndItsLine(text: string, rounds: Rounds, link: CanonicalLink, links: CanonicalLink[]): boolean {
  if (!circularDraft3Enabled()) return false;
  const said = loose(text);
  const inBlocks = linksNamedIn(laidFor(rounds, link).map(b => (/^\s*#/.test(b.text) ? b.text.replace(/^[^\n]*\n?/, '') : withoutHeadName(b.text))).join('\n'), link.side);
  return declaredLines(rounds, link, links).some(
    ({ id, line }) => said.includes(line) && inBlocks.includes(id) && linksNamedIn(said.split(line).join(' | '), link.side).includes(id),
  );
}

const linksOf = (c: CanonicalChecklist | null | undefined): CanonicalLink[] => [...(c?.defender_links || []), ...(c?.challenger_links || [])];
const findLink = (links: CanonicalLink[], id: string | undefined): CanonicalLink | undefined =>
  links.find(l => l.id.trim().toUpperCase() === String(id || '').trim().toUpperCase());

/** Whether the ground of a signed CIRCULAR point is quoted. A link that no checklist holds is another check's to name. */
export function statementGroundQuoted(
  point: { id?: string; circular_ground?: string },
  rounds: Rounds,
  checklist: CanonicalChecklist | null | undefined,
  kjv?: KjvCheck,
): boolean {
  const links = linksOf(checklist);
  const link = findLink(links, point.id);
  if (!link) return true;
  const given = String(point.circular_ground || '').replace(/^\s*\[?(?:CR|DR)[1-4]\]?\s*:?\s*/i, '');
  const whole = given.replace(/^["\u201c]|["\u201d]$/g, '').replace(/["\u201c\u201d]/g, ' ');
  return namesALinkAndItsLine(given, rounds, link, links) || readGround([whole, ...quotationsOf(given)], rounds, link, links, kjv) === 'GROUND';
}

/** What the `reason` of an UNFOOTED_L4 leaves unshown of a circular step, or null. */
export function circularReasonLack(reason: string, rounds: Rounds, link: CanonicalLink, links: CanonicalLink[], kjv?: KjvCheck): string | null {
  if (namesALinkAndItsLine(reason, rounds, link, links)) return null;
  const read = readGround(quotationsOf(reason), rounds, link, links, kjv);
  if (read === 'GROUND') return null;
  if (read === 'VERSE') {
    return `the \`reason\` says that a step is circular and quotes only a verse, ${NOT_THE_GROUND()}`;
  }
  return read === 'NOWHERE'
    ? `the \`reason\` says that a step is circular and quotes no words of a block of the ${link.side} for this link or the link it rests on`
    : `the \`reason\` says that a step is circular and quotes only the conclusion of the link, ${NOT_THE_GROUND()}`;
}

/** "The step is not circular" names no circular step. */
const NOT_CIRCULAR = /(?:(?:\b(?:not|nor|neither|never|cannot)|n['\u2019]t)\s+(?:because\s+)?(?:(?:a|an|any|be|in|itself|it|is|the|this|that|step|link)\s+)*|\b(?:no|without)\s+(?:(?:a|an|any|be|being)\s+)*)circular\w*/gi;

export function validateCircularGrounds(
  entries: LedgerLinkEntry[],
  rounds: Rounds,
  checklist: CanonicalChecklist | null | undefined,
  kjv?: KjvCheck,
): LedgerDefect[] {
  const links = linksOf(checklist);
  return entries.flatMap(e => {
    const link = findLink(links, e.id);
    if (!link || e.status !== 'UNFOOTED_L4') return [];
    const reason = e.reason || '';
    // A fact taken as given is ground (c); its own form is asked for in `footing_shown.ts`, and so is that of a reason in no form (Wall 21678).
    if (givenFactLack(link.side, reason) !== null || givenFactNeither(link.side, reason)) return [];
    const lack = /\bcircular/i.test(reason.replace(NOT_CIRCULAR, ' '))
      ? circularReasonLack(reason, rounds, link, links, kjv)
      : /\bL(?:ayer\s*)?[1-3]\b|\blayers?\b/i.test(reason)
        ? null
        : 'the `reason` for UNFOOTED_L4 names neither a lower layer that is missing or does not support the [L4], nor a circular step';
    return lack ? [{ item_id: e.id, code: 'CIRCULAR_GROUND_NOT_QUOTED' as const, reason: `${e.id}: ${lack}` }] : [];
  });
}

/** A CIRCULAR point whose ground is not quoted binds no grade, neither its own link's nor the other side's (Wall 18531 D). */
export const bindsNoGrade = <T extends { ground_check?: string; fault?: unknown; same_test?: unknown }>(point: T): T =>
  point.ground_check === NO_GROUND_QUOTED ? { ...point, fault: undefined, same_test: undefined } : point;
