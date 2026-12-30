/**
 * WHEN A CHALLENGER LINK IS BROKEN: the words of the judges' page of the win of 12-18 (df4fd6123), with the grade word of this seat (Walls 21639 to
 * 21643, 21648; "Grade a collision" for "Grade a link": Walls 21809 A, 21810). They take the place of the line of 12-20. The Defender has its own words in its own file.
 */
import { challengerBreakShownOn } from './break_shown_challenger.ts';
import { missGroundSwitchOn } from './miss_ground_field.ts';

export const CHALLENGER_BROKEN_LINK_SWITCH = 'BROKEN_LINK_WORDS_CHALLENGER_ENABLED';
/** They go only with this seat's text on a break by meaning, which says what "textual exclusion" is (Wall 21648 C 4). */
export const challengerBrokenLinkOn = (env?: Record<string, string | undefined>): boolean => missGroundSwitchOn(CHALLENGER_BROKEN_LINK_SWITCH, env) && challengerBreakShownOn(env);

export const CHALLENGER_BROKEN_LINK_WORDS = {
  grade:
    'Grade a collision "CHALLENGER_LINK_BROKEN" when the link cannot agree with the meaning of the [L1]/[L2]/[L3] witnesses the other side exhibited against it, read together and shown with their layers (Commitment 3), and the broken side shows no fit, whether or not it answered them.',
  veto:
    'VETO any "CHALLENGER_LINK_BROKEN" that rests on this, that a single verse does not state the link or its contrary, and not on a meaning of a pressed witness, shown with its layers, that the link cannot agree with.',
};
