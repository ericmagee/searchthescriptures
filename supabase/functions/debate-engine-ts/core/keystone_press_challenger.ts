/**
 * THE CHALLENGER'S OWN WORDS for a press on its keystone graded "STANDS" where the keystone statement reads NO FOOTING or NONE at the same verse
 * (words: Wall 21933; Walls 21923 D, 21924 B). The Defender has its own words in its own file: nothing here is read for a Defender link.
 */
import { missGroundSwitchOn } from './miss_ground_field.ts';

export const challengerKeystonePressOn = (env?: Record<string, string | undefined>): boolean => missGroundSwitchOn('KEYSTONE_PRESS_CHALLENGER_ENABLED', env);
/** The same question at the end of the judge's answers (`keystone_press_late.ts`, Wall 21949 A). */
export const challengerKeystonePressLateOn = (env?: Record<string, string | undefined>): boolean => missGroundSwitchOn('KEYSTONE_PRESS_LATE_CHALLENGER_ENABLED', env);

export const challengerKeystonePressLine = (keystone: string, press: string, said: string, held: string): string =>
  `KEYSTONE ${keystone} of the Challenger: ${said}, and COLLISION ${press}, a press on this keystone that holds ${held}, is graded "STANDS". "Words that only set the two side by side do not show how they agree." On a collision graded "STANDS": "The ground is that fit, shown in the layers; a "MEETS" is not the ground by itself." Give both entries once more, whole, or grade them again, with their layers. A "STANDS" gives in \`reason\` the words of the keystone that agree with the meaning of the pressed verses, read together, and how; an "UNDERDETERMINED" begins \`reason\` with OPEN: and names its case, (a) or (b); a "CHALLENGER_LINK_BROKEN" carries \`quoted_answer\`, \`why_not_fit\` and \`rows_answered\`, by ROWS OF A BREAK. This return asks for no particular grade.`;
