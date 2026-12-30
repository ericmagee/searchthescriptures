/** The blocks in which a side lays its layers, and what stands in them. Code reads; it judges nothing. */
import { normalizeForVerbatimMatch } from './factual_appeal.ts';
import { extractNormalizedVerseRefs } from './panel_artifacts.ts';
import { challengerPremiseMapForRounds, hasDeclaredChallengerChain, ownLinkId } from './verdict_ledger.ts';
import type { CanonicalLink, LedgerSide } from './verdict_ledger.ts';
import { withoutActMark } from './declared_act_words.ts';

export type Rounds = Record<string, string | null | undefined>;
export type Block = { round: string; links: Set<string>; verses: Set<string>; text: string };

export const roundsOf = (side: LedgerSide): string[] => ['1', '2', '3', '4'].map(n => `${side === 'DEFENDER' ? 'CR' : 'DR'}${n}`);
export const plainLine = (l: string): string => l.replace(/[*_`]+/g, '').trim();
export const versesOf = (t: string): Set<string> => new Set(extractNormalizedVerseRefs(t).flatMap(r => r.keys).filter(k => /\d:\d+$/.test(k)));
/** Lists in which a side sets out the other side's words. */
export const OPPONENTS_WORDS = /^(?:GAPS\s+LEFT\s+OPEN|OPPONENT['\u2019]?S\s+(?:GRANTS|CONTRADICTIONS)|(?:DEFENDER|CHALLENGER)\b.*\b(?:GRANTS|AUDIT)\b)/i;

/**
 * The links of its own that a line names. Explicit `C<n>` / `CK` named in words stays the chain link;
 * when the Challenger declared a Round 1 chain, `LINK <n>` in Rounds 3 and 4 carries through premise `n`
 * (`[premise m]` first) to the link that premise aims at by the collision map (WALL-20101 B).
 */
export function ownLinksNamed(
  text: string,
  side: LedgerSide,
  round: string,
  isHeading = false,
  chalDeclaredInDr1 = false,
  chalPremMap?: ReadonlyMap<number, string> | null,
): string[] {
  const line = withoutActMark(text);
  const p = side === 'DEFENDER' ? 'D' : 'C';
  const linkRound = Number(round[2]) >= 3;
  if (side === 'CHALLENGER' && !chalDeclaredInDr1 && !linkRound) return [];
  const out = [...line.matchAll(new RegExp(`\\b${p}(\\d{1,2}|K)\\b`, 'g'))].map(m => `${p}${m[1]}`);
  const range = line.match(new RegExp(`\\b${p}(\\d{1,2})\\s*(?:to|through|-|\\u2013)\\s*${p}(\\d{1,2})\\b`));
  if (range) for (let k = Number(range[1]); k <= Math.min(Number(range[2]), 12); k++) out.push(`${p}${k}`);
  const allowBareLink = linkRound || (side === 'DEFENDER' && isHeading);
  if (allowBareLink) {
    for (const m of line.matchAll(/\bLINK\s+(\d{1,2})((?:\s*(?:\[[^\]\n]*\]|\([^)\n]*\)))*)/gi)) {
      const id = ownLinkId(side, Number(m[1]), m[2], {
        chalDeclaredInDr1,
        premiseToLink: chalPremMap,
        roundKey: round,
      });
      if (id) out.push(id);
    }
  }
  return out;
}

/** The blocks of a side: a heading or an ANSWER line opens one, and a paragraph that names a link belongs to it too. */
export function blocksOfSide(rounds: Rounds, side: LedgerSide): Block[] {
  const chalDeclared = side === 'CHALLENGER' && hasDeclaredChallengerChain(rounds);
  const chalPremMap = chalDeclared ? challengerPremiseMapForRounds(rounds) : null;
  const out: Block[] = [];
  for (const round of roundsOf(side)) {
    const open: Array<{ level: number; links: string[]; skip: boolean }> = [];
    let block: Block = { round, links: new Set(), verses: new Set(), text: '' };
    const close = (links: string[]) => {
      if (block.text.trim()) out.push(block);
      block = { round, links: new Set(links), verses: new Set(), text: '' };
    };
    for (const raw of String(rounds[round] || '').split(/\r?\n/)) {
      const line = plainLine(raw);
      const h = raw.match(/^\s*(#{1,6})\s+/);
      if (h || OPPONENTS_WORDS.test(line)) {
        const level = h ? h[1].length : 6;
        while (open.length > 0 && open[open.length - 1].level >= level) open.pop();
        const head = line.replace(/^#+\s*/, '');
        const above = open[open.length - 1];
        const named = ownLinksNamed(head, side, round, true, chalDeclared, chalPremMap);
        open.push({ level, links: named.length > 0 ? named : above?.links || [], skip: OPPONENTS_WORDS.test(head) || !!above?.skip });
        close(open[open.length - 1].links);
      } else if (/^(?:[-\u2022]\s*)?ANSWER\s*:/i.test(line)) {
        const named = ownLinksNamed(line, side, round, false, chalDeclared, chalPremMap);
        close(named.length > 0 ? named : open[open.length - 1]?.links || []);
      } else if (!line && block.links.size === 0 && (!/\[L[1-3]\]/.test(block.text) || /\[L4\]/.test(block.text))) {
        // The layers of one claim may stand in paragraphs of their own: they stay together until its [L4].
        close([]);
        continue;
      } else if (block.links.size === 0) {
        const named = ownLinksNamed(line, side, round, false, chalDeclared, chalPremMap);
        if (named.length > 0) for (const id of named) block.links.add(id);
      }
      if (!open[open.length - 1]?.skip) block.text += `${raw}\n`;
    }
    close([]);
  }
  for (const b of out) b.verses = versesOf(plainLine(b.text));
  return out;
}

/**
 * The blocks of a side for one of its links: those that name it; in the first two rounds, where a link seldom has a
 * heading, also the blocks at a verse that the declared link or a block of its own names; and the round that its
 * PROVEN IN names, at the verse beside it.
 */
export function blocksOfLink(rounds: Rounds, link: CanonicalLink): Block[] {
  const all = blocksOfSide(rounds, link.side);
  const id = link.id.trim().toUpperCase();
  if (id === 'CK') return all;
  const own = all.filter(b => b.links.has(id));
  const verses = versesOf(link.claim);
  for (const b of own) for (const v of b.verses) verses.add(v);
  const proven = new Set<string>();
  for (const b of own) {
    for (const m of b.text.matchAll(/PROVEN\s+IN\s*\[?\s*((?:CR|DR)[1-4])/gi)) proven.add(m[1].toUpperCase());
  }
  const near = (b: Block) => (Number(b.round[2]) <= 2 || proven.has(b.round)) && [...b.verses].some(v => verses.has(v));
  return [{ round: 'DECLARED', links: new Set([id]), verses, text: link.claim }, ...all.filter(b => b.links.has(id) || near(b))];
}

export const loose = (t: string): string =>
  ` ${normalizeForVerbatimMatch(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `;

/** The pieces of a quotation: what stands in quotation marks, or the whole without its tag and reference. */
export function quotedPieces(words: string): string[] {
  const t = normalizeForVerbatimMatch(words);
  const quoted = [...t.matchAll(/"([^"]{3,})"/g)].map(m => m[1]);
  const whole = t.replace(/^\s*\[?L[123]\]?\s*:?\s*/i, '').replace(/^(?:[1-4]\s+)?[A-Z][A-Za-z ]+\d+:\d+(?:[-,\u2013]\d+)*\s*[:,]?\s*/, '');
  return (quoted.length > 0 ? quoted : [whole])
    .flatMap(p => p.split(/\.{3,}|\u2026|\[[^\]]*\]/))
    .map(loose)
    .filter(p => p.trim().length > 1);
}

/** What stands under each [L..] tag of a text, up to the next tag or heading, with the words before the tag on its line. */
export function underTags(text: string): Array<{ tag: string; before: string; content: string }> {
  const plainText = text.split('\n').map(plainLine).join('\n');
  const tags = [...plainText.matchAll(/\[(L[1-4])\]/g)];
  return tags.map((m, i) => ({
    tag: m[1],
    before: plainText.slice(plainText.lastIndexOf('\n', m.index) + 1, m.index),
    content: plainText.slice(m.index! + 4, tags[i + 1]?.index).split(/\n(?=#{1,6}\s)/)[0].replace(/^[\s:.,;|-]+|[\s;|]+$/g, ''),
  }));
}
export const layerText = (blocks: Array<Pick<Block, 'text'>>, tag: string): string =>
  blocks.flatMap(b => underTags(b.text)).filter(x => x.tag === tag).map(x => x.content).join('\n');

export const wordCount = (t: string): number => t.trim().split(/\s+/).filter(Boolean).length;

/** Whether words stand in a text, a quotation by at least three words running. */
export function quotationStandsIn(words: string, text: string): boolean {
  const pieces = quotedPieces(words);
  const hay = loose(text);
  return pieces.some(p => wordCount(p) >= 3) && pieces.every(p => hay.includes(p));
}

export const quotationsOf = (t: string): string[] => [...normalizeForVerbatimMatch(t).matchAll(/"([^"]{3,})"/g)].map(m => m[1]);
