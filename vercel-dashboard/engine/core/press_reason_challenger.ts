/**
 * THE CHALLENGER'S OWN WORDS on the reason of a press graded "STANDS" on a Challenger link (words: Wall 21702; the operator's yes to build and test
 * them: card, 12:16 CST 12-30, Wall 21707). The Defender has its own words in its own file.
 */
import { missGroundSwitchOn } from './miss_ground_field.ts';

export const CHALLENGER_PRESS_REASON_SWITCH = 'PRESS_REASON_CHALLENGER_ENABLED';
export const challengerPressReasonOn = (env?: Record<string, string | undefined>): boolean => missGroundSwitchOn(CHALLENGER_PRESS_REASON_SWITCH, env);

export const CHALLENGER_PRESS_REASON_WORDS = {
  /** In the REASON RULE, after the undecided collisions. */
  rule: 'every collision on a Challenger link graded `STANDS`',
  /** After the sentence on the verses that `reason` names. */
  says: 'On a collision on a Challenger link graded "STANDS", `reason` names the meaning of the pressed verse that `layers` show and the words of the link that agree with it, and says how. That the side answered is not the ground by itself.',
};

export const challengerPressReasonLine = (id: string, lacks: string): string =>
  `COLLISION ${id} on a Challenger link is graded "STANDS", and ${lacks}. ${CHALLENGER_PRESS_REASON_WORDS.says} Give this collision once more, whole, with its \`reason\`, or grade it again, with its layers. This return asks for no particular grade.`;
