/**
 * THE DEFENDER'S OWN RULE on the words of an "UNDERDETERMINED" on a Defender link. Under (a) they are the Defender's, for the step is
 * of its link; under (b) they are the Challenger's, for the press is its. The Challenger has its own rule in its own file: nothing here
 * is read for a Challenger link.
 */
import { missGroundSwitchOn } from './miss_ground_field.ts';
import { defenderMissedPressWordsOn } from './missed_press_words_defender.ts';
import { caseOfGround, roundsOfSide, sixWordsStand, type OpenWordsReturn, type UndecidedPress } from './open_words.ts';

export const DEFENDER_OPEN_WORDS_SWITCH = 'OPEN_WORDS_DEFENDER_ENABLED';
/** The rule names the cases (a) and (b), so it needs the words that name them. */
export const defenderOpenWordsOn = (env?: Record<string, string | undefined>): boolean =>
  missGroundSwitchOn(DEFENDER_OPEN_WORDS_SWITCH, env) && defenderMissedPressWordsOn(env);

export const DEFENDER_OPEN_WORDS =
  'WORDS OF AN "UNDERDETERMINED" ON A DEFENDER LINK, given inside `layers` as `"open_words":"..."`: at least 6 words in a row, copied from the rounds. Under (a), words of the step of the Defender link that the rows conflict with, from the rounds of the Defender. Under (b), words of the part of the press left unmet, from the rounds of the side that pressed. Verse references are not such words.';

const lineOf = (id: string, named: '' | 'a' | 'b'): string => {
  const [from, what] =
    named === 'a'
      ? ['the rounds of the Defender', 'the step of the Defender link that the rows conflict with']
      : named === 'b'
        ? ['the rounds of the side that pressed', 'the part of the press left unmet']
        : ['the rounds', 'the step of the Defender link under (a), or of the part of the press under (b)'];
  return `COLLISION ${id}, on a Defender link, is graded "UNDERDETERMINED", and it quotes no 6 words in a row from ${from}. Give in \`layers.open_words\` at least 6 words in a row of ${what}, or grade the collision again by Commitment 7, with its layers. This return asks for no particular grade.`;
};

/** Each undecided press on a Defender link that quotes no words of what it leaves open. */
export function defenderOpenWordsReturns(open: readonly UndecidedPress[], rounds: Record<string, string | null | undefined>): OpenWordsReturn[] {
  const own = roundsOfSide(rounds, 'DEFENDER'), press = roundsOfSide(rounds, 'CHALLENGER');
  return open.flatMap(p => {
    if (p.side !== 'DEFENDER') return [];
    const named = caseOfGround(p.reason);
    const said = named === 'a' ? own : named === 'b' ? press : [...own, ...press];
    return sixWordsStand(p.open_words, said) || sixWordsStand(p.reason, said) ? [] : [{ id: p.id, line: lineOf(p.id, named) }];
  });
}
