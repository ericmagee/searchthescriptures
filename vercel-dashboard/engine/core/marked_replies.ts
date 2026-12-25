/**
 * Replies that stand in a served sight between BEGIN ORACLE DEBATE and END ORACLE DEBATE (Walls 18949 and 18950 B).
 * They reach the Oracle alone; its name and the marks belong on its own page and in no round. Code reads; it judges nothing.
 */
import { plainLine, versesOf } from './side_blocks.ts';

/** The last sentence of the identity line (Wall 18940 B), sent with a round in which the Oracle names itself. */
export const ORACLE_NAME_LINE = 'Never write your name or a BEGIN or END line in a round.';

const MARK_LINE = /^#*\s*(?:BEGIN|END)\s+(?:ORACLE\s+DEBATE|ASK\s+REPLY)\s*(?::\s*(?:[1-4]\s+)?[A-Za-z][A-Za-z ()]*\d+:\d+(?:[-\u2013,]\s*\d+)*)?\s*\.?$/i;
/** Its name on the page is written with a capital; the "oracle" of the KJV (2 Samuel 16:23) is not. */
const ORACLE_NAME = /\b(?:Oracle|ORACLE)\b|\b(?:debate|ask)\s+oracle\b|\boracle\s+debate\b|\bASK\s+REPLY\b/;

/** The round without the lines that hold nothing but a mark. */
export function withoutMarkLines(round: string): string {
  const out: string[] = [];
  let taken = false;
  for (const line of round.split('\n')) {
    if (MARK_LINE.test(plainLine(line.replace(/^[\s>-]+/, '')))) taken = true;
    // One blank line stays where a mark stood between two.
    else if (!(taken && !line.trim() && !out[out.length - 1]?.trim())) {
      out.push(line);
      taken = false;
    }
  }
  return out.join('\n');
}

export const namesTheOracle = (round: string): boolean => ORACLE_NAME.test(round);

/** The Strong's numbers in the marked replies on a verse that the debate has cited, in the order they stand. */
export function numbersOfMarkedReplies(served: string, rounds: string[]): string[] {
  const out = new Set<string>();
  const cited = versesOf(rounds.join('\n'));
  for (const [, head, body] of served.matchAll(/BEGIN\s+ORACLE\s+DEBATE\b([^\n]*)\n([\s\S]*?)END\s+ORACLE\s+DEBATE\b/g)) {
    const named = versesOf(plainLine(head));
    const verses = named.size > 0 ? named : versesOf(plainLine(body.split('\n').find(l => /\[L1\]/.test(l)) || ''));
    if (![...verses].some(v => cited.has(v))) continue;
    for (const m of body.matchAll(/\b([GH])0*(\d{1,4})\b/g)) out.add(m[1] + m[2]);
  }
  return [...out];
}
