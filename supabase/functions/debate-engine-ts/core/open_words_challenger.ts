/**
 * THE CHALLENGER'S OWN RULE on the words of an "UNDERDETERMINED" on a Challenger link. Under (a) they are the Challenger's, for the step is
 * of its link; under (b) they are the Defender's, for the press is its. The Defender has its own rule in its own file: nothing here
 * is read for a Defender link.
 */
import { missGroundSwitchOn } from './miss_ground_field.ts';
import { challengerMissedPressWordsOn } from './missed_press_words_challenger.ts';
import { caseOfGround, roundsOfSide, sixWordsStand, type OpenWordsReturn, type UndecidedPress } from './open_words.ts';

export const CHALLENGER_OPEN_WORDS_SWITCH = 'OPEN_WORDS_CHALLENGER_ENABLED';
/** The rule names the cases (a) and (b), so it needs the words that name them. */
export const challengerOpenWordsOn = (env?: Record<string, string | undefined>): boolean =>
  missGroundSwitchOn(CHALLENGER_OPEN_WORDS_SWITCH, env) && challengerMissedPressWordsOn(env);

export const CHALLENGER_OPEN_WORDS =
  'WORDS OF AN "UNDERDETERMINED" ON A CHALLENGER LINK, given inside `layers` as `"open_words":"..."`: at least 6 words in a row, copied from the rounds. Under (a), words of the step of the Challenger link that the rows conflict with, from the rounds of the Challenger. Under (b), words of the part of the press left unmet, from the rounds of the side that pressed. Verse references are not such words.';

const lineOf = (id: string, named: '' | 'a' | 'b'): string => {
  const [from, what] =
    named === 'a'
      ? ['the rounds of the Challenger', 'the step of the Challenger link that the rows conflict with']
      : named === 'b'
        ? ['the rounds of the side that pressed', 'the part of the press left unmet']
        : ['the rounds', 'the step of the Challenger link under (a), or of the part of the press under (b)'];
  return `COLLISION ${id}, on a Challenger link, is graded "UNDERDETERMINED", and it quotes no 6 words in a row from ${from}. Give in \`layers.open_words\` at least 6 words in a row of ${what}, or grade the collision again by Commitment 7, with its layers. This return asks for no particular grade.`;
};

/** Each undecided press on a Challenger link that quotes no words of what it leaves open. */
export function challengerOpenWordsReturns(open: readonly UndecidedPress[], rounds: Record<string, string | null | undefined>): OpenWordsReturn[] {
  const own = roundsOfSide(rounds, 'CHALLENGER'), press = roundsOfSide(rounds, 'DEFENDER');
  return open.flatMap(p => {
    if (p.side !== 'CHALLENGER') return [];
    const named = caseOfGround(p.reason);
    const said = named === 'a' ? own : named === 'b' ? press : [...own, ...press];
    return sixWordsStand(p.open_words, said) || sixWordsStand(p.reason, said) ? [] : [{ id: p.id, line: lineOf(p.id, named) }];
  });
}
