/**
 * A side's own grant on which the statement of its keystone reads NO FOOTING or NONE (words and settings of each seat: `grant_footing_defender.ts`,
 * `grant_footing_challenger.ts`). Here: which seats are on, where their words go on a page, and which lines of a side are its grants.
 */
import { challengerMissGroundOn } from './miss_ground_challenger.ts';
import { defenderMissGroundOn } from './miss_ground_defender.ts';
import { wordsStandIn } from './miss_ground.ts';
import { missGroundSwitchOn } from './miss_ground_field.ts';
import { buildGrantsLists } from './panel_artifacts.ts';
import { CHALLENGER_GRANT_ENTRY_WORDS, CHALLENGER_GRANT_FOOTING_WORDS, CHALLENGER_GRANT_LEFT_OUT_WORDS, challengerGrantFootingLine, challengerGrantFootingSet } from './grant_footing_challenger.ts';
import { DEFENDER_GRANT_ENTRY_WORDS, DEFENDER_GRANT_FOOTING_WORDS, DEFENDER_GRANT_LEFT_OUT_WORDS, defenderGrantFootingLine, defenderGrantFootingSet } from './grant_footing_defender.ts';
import type { LedgerSide } from './verdict_ledger.ts';

type Rounds = Record<string, string | null | undefined>;
export interface SideGrant { id: string; round: string; sentence: string }
/** What the return on one grant names. `blocks`: the blocks as they are printed in it. */
export interface GrantAsked { keystone: string; reads: string; id: string; round: string; blocks: string }

/** The words lead to ground (c) and to a line of the keystone statement, so they stand only where both are on the page. */
export const grantFootingOn = (side: LedgerSide): boolean =>
  missGroundSwitchOn('KEYSTONE_STATEMENT_ENABLED') &&
  (side === 'DEFENDER' ? defenderGrantFootingSet() && defenderMissGroundOn() : challengerGrantFootingSet() && challengerMissGroundOn());
export const anyGrantFootingOn = (): boolean => grantFootingOn('DEFENDER') || grantFootingOn('CHALLENGER');

const OF = {
  DEFENDER: { rule: DEFENDER_GRANT_FOOTING_WORDS, entry: DEFENDER_GRANT_ENTRY_WORDS, leftOut: DEFENDER_GRANT_LEFT_OUT_WORDS, line: defenderGrantFootingLine },
  CHALLENGER: { rule: CHALLENGER_GRANT_FOOTING_WORDS, entry: CHALLENGER_GRANT_ENTRY_WORDS, leftOut: CHALLENGER_GRANT_LEFT_OUT_WORDS, line: challengerGrantFootingLine },
} as const;
export const grantFootingWords = (side: LedgerSide) => OF[side];

const NEXT = 'An answer that takes up the words, and to which none of the three grounds applies, is graded "MEETS"';
/** The rule on a "MISSES" of one seat, with its paragraph on a grant before the sentence that it binds before. */
export function withGrantFooting(rule: string, side: LedgerSide): string {
  if (!grantFootingOn(side)) return rule;
  if (rule.split(NEXT).length !== 2) throw new Error(`GRANT_FOOTING: the rule of the ${side} does not hold once: ${NEXT}`);
  return rule.replace(NEXT, () => `${OF[side].rule} ${NEXT}`);
}

// A line that takes words back is no grant; one that grants in the same sentence stays.
const TAKES_BACK = /\b(?:I|we)\s+(?:(?:also|hereby|explicitly|freely|now)\s+)?(?:withdraw|drop|take\s+back)\b|^\W*(?:Limb\s+dropped|CURED)\b/i;
const GRANTS = /\b(?:I|we)\s+(?:(?:also|still|hereby|explicitly|freely)\s+)?(?:grant|concede|affirm|agree|accept)\b/i;
export const takesBack = (s: string): boolean => TAKES_BACK.test(s) && !GRANTS.test(s);

const KEEPS = /\b(?:I|we)\s+(?:still\s+|also\s+)?(?:keep|retain)\b|\bmy\s+grants?\s+(?:still\s+)?(?:stays?|stands?|remains?)\b|\b(?:I|we)\s+still\s+(?:affirm|grant|hold)\b/i;
const STAYS = /\b(?:remains?|stays?|still\s+stands?)\b/i;
/** A link, a keystone or "it" that is kept is no grant. */
const NO_GRANT = /\b[DC](?:\d+|K)\b|\bLINK\b|\bkeystone\b|\b(?:keep|retain)\s+(?:it|them|this|that)\b(?!\s+[a-z])/i;
const SENTENCES = /(?<=[.!?]["\u201D)]?)\s+/;
const clean = (s: string): string => s.replace(/[*_`]+/g, '').replace(/^[\s>\-\u2022]+/, '').trim();

/** A line in which this side takes its own words back: a line that quotes a round of the other side is that side's. */
export const lineTakesBack = (line: string, side: LedgerSide): boolean =>
  !(side === 'DEFENDER' ? /\bDR[1-4]\b/i : /\bCR[1-4]\b/i).test(line) && clean(line).split(SENTENCES).some(takesBack);

/** What a block that takes words back says it keeps: in the line that takes back also "... remains ...", below it, up to the next heading, only the side's open words. A line that quotes a round of the other side is that side's. */
export function keptByBlocks(text: string, side: LedgerSide): string[] {
  const out: string[] = [];
  const other = side === 'DEFENDER' ? /\bDR[1-4]\b/i : /\bCR[1-4]\b/i;
  for (const section of text.split(/\n(?=\s*#{1,6}\s)/)) {
    let inBlock = false;
    for (const line of section.split(/\r?\n/).map(clean)) {
      const own = !other.test(line) && !/^\[L[1-3]\]/i.test(line) && !/^[A-Z ]*\b(?:CHANGED|EARLIER)\b.*\|/.test(line);
      const sentences = own ? line.split(SENTENCES) : [];
      const here = sentences.some(takesBack);
      if (here) inBlock = true;
      if (!inBlock) continue;
      for (const s of sentences) if (!takesBack(s) && (KEEPS.test(s) || (here && STAYS.test(s))) && !NO_GRANT.test(s)) out.push(s.slice(0, 360));
    }
  }
  return out;
}

/** The grants of a side for its keystone statement: the printed list without the lines that take back, under the same numbers, then what those blocks keep, under new ones. */
export function grantsWithoutTakenBack(all: readonly SideGrant[], rounds: Rounds, side: LedgerSide): SideGrant[] {
  const out = all.filter(g => !takesBack(g.sentence));
  const same = (s: string): string => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const seen = out.map(g => same(g.sentence));
  let n = Math.max(0, ...all.map(g => Number(g.id.slice(1)) || 0));
  for (const round of ['1', '2', '3', '4'].map(x => `${side === 'DEFENDER' ? 'CR' : 'DR'}${x}`)) {
    for (const sentence of keptByBlocks(String(rounds[round] ?? ''), side)) {
      if (seen.some(s => s.includes(same(sentence)))) continue;
      seen.push(same(sentence));
      out.push({ id: `G${++n}`, round, sentence });
    }
  }
  return out;
}

/** Whether `answer_words` quote words of that side: a G number or a round before the quote is no part of it, and a grant stands as it is printed too. */
export function answerWordsStand(words: unknown, own: string, rounds: Rounds, side: LedgerSide): boolean {
  if (wordsStandIn(words, own, side)) return true;
  if (!grantFootingOn(side)) return false;
  const bare = String(words ?? '').replace(/^(?:[\s(["'\u201C]*(?:G\d+|[CD]R[1-4])\b[\s\]):,;.\-\u2013\u2014]*)+/i, '');
  if (wordsStandIn(bare, own, side)) return true;
  const g = buildGrantsLists(rounds);
  return (side === 'DEFENDER' ? g.defenderGrants : g.challengerGrants).some(x => wordsStandIn(bare, x.sentence, side));
}

export const notOnThePoint = (words: string): boolean => /^["'\s]*NOT\s+ON\s+THE\s+POINT\b/i.test(words);
/** The number of the grant that an entry of the statement is on. */
export const grantOfLine = (line: string): string => /^\W*(G\d+)\b/i.exec(line)?.[1].toUpperCase() ?? '';
