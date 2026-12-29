/**
 * THE CHALLENGER'S OWN WORDS for a missed press (ruling 372; Walls 20905 C, 20907, 20912, 20915). They stand on the pages of the
 * judges, the Central Enforcer and Final Oversight only while the Challenger's own count stands. The Defender has its own
 * words in its own file: nothing here speaks of a Defender link.
 */
import { undecidedPressesFinalEnabled } from './undecided_switch.ts';
import { missedPressFailsChallengerLinkEnabled } from './missed_press_challenger.ts';
import type { MissedPressWords, OpenCaseReturn, OpenPress, PressChecked } from './missed_press_page.ts';

export const CHALLENGER_MISSED_PRESS_WORDS_SWITCH = 'MISSED_PRESS_WORDS_CHALLENGER_ENABLED';

type EnvMap = Record<string, string | undefined>;
export function challengerMissedPressWordsOn(env?: EnvMap): boolean {
  const e = env ?? ((globalThis as { process?: { env?: EnvMap } }).process?.env || {});
  return (
    /^(?:1|true|yes|on)$/i.test(String(e[CHALLENGER_MISSED_PRESS_WORDS_SWITCH] ?? '').trim()) &&
    missedPressFailsChallengerLinkEnabled(e) &&
    undecidedPressesFinalEnabled(e)
  );
}

export const CHALLENGER_MISSED_PRESS_WORDS: MissedPressWords = {
  caseB_I: "Where the link is the Challenger's, the answer check of the verse that I name as left unmet is then MISSES, and the Challenger link fails by Commitment 5, though no rows break it.",
  caseB_you: "Where the link is the Challenger's, the answer check of the verse that you name as left unmet is then \"MISSES\", and the Challenger link fails by Commitment 5, though no rows break it.",
  commitment5: 'A press of the Defender whose answer by the Challenger misses it fails that Challenger link in the same way, and the premise is UNEXHIBITED. A Challenger link fails once, whatever the number of verses missed on it.',
  commitment7: 'A missed press on a Challenger link fails that link by Commitment 5.',
  finalGrade: 'A final "MISSES" or "UNANSWERED" on a press that the Defender laid on a Challenger link fails that Challenger link, once.',
  namesCase: 'On a Challenger link the ground names its case: it begins with "OPEN: (a)" or "OPEN: (b)".',
};

const caseNamed = (reason: string): string => /^\s*OPEN\s*:\s*\(([ab])\)/i.exec(reason)?.[1]?.toLowerCase() ?? '';

/** A press left undecided on a Challenger link: case (b) with no "MISSES" or "UNANSWERED" on that link, or a ground that names no case. */
export function challengerOpenCaseReturns(open: readonly OpenPress[], checks: readonly PressChecked[]): OpenCaseReturn[] {
  const out: OpenCaseReturn[] = [];
  for (const p of open) {
    if (p.side !== 'CHALLENGER' || !p.link || !/^\s*OPEN\s*:/i.test(p.reason)) continue;
    const named = caseNamed(p.reason);
    if (named === 'a') continue;
    const own = checks.filter(c => c.side === 'CHALLENGER' && c.link === p.link);
    // Under (b) a "MISSES" that stands on the link is the case; a ground that names no case is asked for it all the same, since that "MISSES" may be vetoed.
    if (named && own.some(c => c.grade === 'MISSES' || c.grade === 'UNANSWERED')) continue;
    const verses = own.map(c => `${c.id} ${c.verse}`.trim()).join(', ');
    out.push({
      id: p.id,
      checks: own.map(c => c.id),
      line: named === 'b' && own.length === 0
        ? `COLLISION ${p.id}, on a Challenger link: \`reason\` says "OPEN: (b)", and no answer check stands on that link. Grade the collision again by Commitment 7, or name case (a), with its layers. This return asks for no particular grade.`
        : named === 'b'
        ? `COLLISION ${p.id}, on a Challenger link: \`reason\` says "OPEN: (b)", and no answer check on that link is graded "MISSES" or "UNANSWERED". Grade again the collision by Commitment 7, or the answer check of the verse that you name as left unmet (${verses}), each with its layers. This return asks for no particular grade.`
        : `COLLISION ${p.id}, on a Challenger link: \`reason\` names no case. Begin it with "OPEN: (a)" or "OPEN: (b)", or grade the collision again by Commitment 7${verses ? `. Under (b), give also the answer check of the verse that you name as left unmet (${verses}), each with its layers` : ', with its layers'}. This return asks for no particular grade.`,
    });
  }
  return out;
}
