/**
 * The ground of a "MISSES", as a judge gives it, and the tools that look its quotes up in the rounds (Wall 20939). Each seat has
 * its own rule and its own words in its own file; nothing here decides a grade or fails a link.
 */
import { extractAllCanonicalKjvRefs, extractLaidRowsAtVerse } from './panel_pipeline.ts';
import { declaredKeystone } from './frozen_keystone.ts';
import { parseDeclaredChainSection, type LedgerSide } from './verdict_ledger.ts';

import { plainWords, type MissGround } from './miss_ground_field.ts';
export type { MissGround };
type Rounds = Record<string, string | null | undefined>;

const plain = (s: unknown, side?: LedgerSide): string => plainWords(s, side).join(' ');

/** A round label such as [CR1] before a quotation is no part of the quoted words (WALL-22521, his yes 2027-01-01 22:09 CST). */
const ROUND_LABEL = /^[\s"'\u201C\u2018*_`]*\[\s*[CD]R[1-4]\s*\][\s:,]*/i;

/** Whether quoted words stand in a text; a quote cut by "..." is looked up piece by piece, in its order. One word alone is no quote and no piece. */
export function wordsStandIn(words: unknown, text: unknown, side?: LedgerSide): boolean {
  const pieces = String(words ?? '').split(/\.\s?\.\s?\.|\u2026/).map(p => plain(p.replace(ROUND_LABEL, ''), side)).filter(Boolean);
  if (pieces.length === 0 || pieces.some(p => !p.includes(' '))) return false;
  const t = ` ${plain(text, side)} `;
  let from = 0;
  return pieces.every(p => {
    const at = t.indexOf(` ${p} `, from);
    from = at + p.length + 1;
    return at >= 0;
  });
}

const letterOf = (side: LedgerSide): string => (side === 'DEFENDER' ? 'CR' : 'DR');
const LATER = [2, 3, 4];

/** What a side says after its opening: Rounds 2, 3 and 4 with the close. */
export const laterRounds = (rounds: Rounds, side: LedgerSide): Array<{ round: number; text: string }> =>
  LATER.map(round => ({ round, text: String(rounds[`${letterOf(side)}${round}`] ?? '') })).filter(r => r.text.trim());

/** All that a side wrote, its opening included: a link that is answered or withdrawn may be quoted from there. */
export const wholeSide = (rounds: Rounds, side: LedgerSide): string =>
  [1, ...LATER].map(n => String(rounds[`${letterOf(side)}${n}`] ?? '')).join('\n');

// The heads that open an answer in the engine's own reading of the rounds (`sideAnsweredPressedVerse`), and the heads that end one.
const ANSWER_HEAD = /^[\s#*_\-\u2022>]*(?:\d+[.)]\s*)?[*_]*(?:ANSWER\s*:|Answers?\s+to\s)/i;
const MD_HEAD = /^\s*(#{1,6})\s/;
const LINK_HEAD = /^[\s*_\-\u2022>]*LINK\s+\d+\b/i;
const L1_LINE = /^[\s*_\-\u2022>]*\[L1\]/i;
const refKeys = (s: string): string[] => extractAllCanonicalKjvRefs(s).map(r => `${r.book} ${r.chapter}:${r.verse}`.toLowerCase());

/**
 * The sentences of the answers to `verses` in which the words stand, with the line each stands in. A line that only repeats the press
 * ("MEANS [DR2]: ...") is passed over. A heading below the head of the answer that names no verse ("### Layer 1") stays in the answer.
 */
export function sentencesThatHold(words: string, rounds: Rounds, side: LedgerSide, verses: readonly string[]): Array<{ round: number; sentence: string; line: string }> {
  const wanted = new Set(verses.flatMap(refKeys));
  const named = (line: string): boolean => refKeys(line).some(k => wanted.has(k));
  const out: Array<{ round: number; sentence: string; line: string }> = [];
  for (const { round, text } of laterRounds(rounds, side)) {
    let inBlock = false;
    let depth = 0;
    let byRow = false; // the block was opened by a row [L1] alone
    for (const line of text.split(/\r?\n/)) {
      const marks = MD_HEAD.exec(line)?.[1].length ?? 0;
      const answers = ANSWER_HEAD.test(line);
      if (answers || LINK_HEAD.test(line) || (marks > 0 && (marks <= depth || refKeys(line).length > 0 || !inBlock))) {
        inBlock = named(line);
        depth = marks || 2;
        byRow = false;
        if (!answers) continue;
      } else if (marks > 0) continue;
      // In Rounds 3 and 4 a row [L1] on the pressed verse is an answer to it, also with no head above it; the next row [L1] on another verse ends it.
      else if ((!inBlock || byRow) && round > 2 && L1_LINE.test(line)) byRow = inBlock = named(line);
      // An item of a list that names the verse at its own [L1] answers it on that line alone.
      const item = !inBlock && round > 2 && /\[L1\]/i.test(line) && named(line.split(/\[L[2-4]\]/i)[0]);
      if (!(inBlock || item) || /^[\s#*_\-\u2022>`]*MEANS\b/i.test(line) || !wordsStandIn(words, line, side)) continue;
      const sentence = line.split(/(?<=[.!?]["\u201D)]?)\s+/).find(s => wordsStandIn(words, s, side)) || line;
      out.push({ round, sentence: sentence.trim(), line });
    }
  }
  return out;
}

/**
 * One link of a side as that side wrote it: its line in the declared chain with the layers under it, and each later line that begins with
 * its own number ("D3: ..."). A keystone that stands beside the chain (DK, CK) is found by its own mark. `text` is empty where no such line is found; the caller then looks through the whole side.
 */
export function linkOfItsSide(rounds: Rounds, side: LedgerSide, link: string | undefined): { claim: string; text: string } {
  const id = String(link ?? '').trim(), own = side === 'DEFENDER' ? 'D' : 'C';
  if (/^[DC]K$/i.test(id)) {
    const claim = declaredKeystone(rounds[`${letterOf(side)}1`], side).line;
    const its = new RegExp(String.raw`^[\s>#*_\`\-\u2022]*${own}K\b`, 'i');
    return { claim, text: [claim, ...wholeSide(rounds, side).split(/\r?\n/).filter(l => its.test(l))].filter(Boolean).join('\n') };
  }
  const num = Number(/^[DC](\d+)$/i.exec(id)?.[1] ?? 0);
  if (!num) return { claim: '', text: '' };
  const claim = parseDeclaredChainSection(String(rounds[`${letterOf(side)}1`] ?? ''), own, side).links.find(l => l.num === num)?.claim ?? '';
  const lines: string[] = claim ? [claim] : [];
  for (const n of [1, ...LATER]) {
    let inLink = false;
    for (const line of String(rounds[`${letterOf(side)}${n}`] ?? '').split(/\r?\n/)) {
      const head = /^[\s>#*_`\-\u2022]*(LINK\s+|[DC])(\d+)\b/i.exec(line);
      // In a later round "LINK 1" may be a press on the other side; the letter with the number is always the side's own link.
      if (head) inLink = Number(head[2]) === num && (head[1].length === 1 ? head[1].toUpperCase() === own : n === 1);
      else if (MD_HEAD.test(line) || ANSWER_HEAD.test(line)) inLink = false;
      if (inLink) lines.push(line);
    }
  }
  return { claim, text: lines.join('\n') };
}

/** The verses a side laid in its answers to this verse and that no entry of `rows_answered` names. */
export function rowsNotNamed(named: readonly string[] | undefined, rounds: Rounds, side: LedgerSide, verse: string): string[] {
  const later: Rounds = Object.fromEntries(LATER.map(n => [`${letterOf(side)}${n}`, rounds[`${letterOf(side)}${n}`]]));
  const said = new Set((named || []).flatMap(refKeys));
  return extractLaidRowsAtVerse(later as Record<string, string | null | undefined>, side, verse).laid.filter(r => !refKeys(r).every(k => said.has(k)));
}
