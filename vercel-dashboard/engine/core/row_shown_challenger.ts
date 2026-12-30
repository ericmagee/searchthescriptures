/** THE CHALLENGER'S OWN PART of what counts as a row shown and as a listed fact named (order: Wall 21837). Nothing here is read for a Defender link or point. */
import { missGroundSwitchOn } from './miss_ground_field.ts';

export const challengerRowShownOn = (env?: Record<string, string | undefined>): boolean => missGroundSwitchOn('ROW_SHOWN_CHALLENGER_ENABLED', env);
/** The return of a grade on ground (c) that names no row by chapter and verse: it says what is missing. */
export const challengerNoAddressLine = (id: string): string =>
  `LINK ${id} of the Challenger is graded "UNFOOTED_L4" on ground (c), and after ROWS GIVE \`reason\` names no row with chapter and verse. Give this link once more, whole, in the form STEP, ASSUMES, ROWS GIVE, each row with chapter and verse, or grade it again, with its layers. This return asks for no particular grade.`;
