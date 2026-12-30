/**
 * WEIGH FIRST ON A CHALLENGER LINK: the words of W3's draft 3 (Wall 20679 B, with the rows of a break by Wall 21422), whole, with the seat named. The Defender has its own words
 * in its own file: nothing here is read for a Defender link.
 */
import { weighFirstSwitchOn } from './weigh_first_rows.ts';

export const CHALLENGER_WEIGH_FIRST_SWITCH = 'WEIGH_FIRST_ROWS_CHALLENGER_ENABLED';
export const challengerWeighFirstOn = (env?: Record<string, string | undefined>): boolean => weighFirstSwitchOn(CHALLENGER_WEIGH_FIRST_SWITCH, env);

export const CHALLENGER_WEIGH_FIRST =
  'WEIGH FIRST, ON A CHALLENGER LINK: at each collision (`collisions[]`) on a Challenger link, before `layers` and `grade`, write `weighed`. For each pressed verse in the collision, and for each side that laid rows at that verse in its newest answer, give at least one entry: the side, the pressed verse, the round, the row (Book Ch:V) and the words of that row. A row of the newest answer is quoted verbatim from the words printed above under ROWS LAID AT <verse>, NEWEST ANSWER, <SIDE>:. A row that side laid at that verse in an earlier round may be entered with the tag of that round, quoted verbatim from that round. Apart from the pressed verse itself and, on a break, the rows given in that break\'s own `layers`, `reason` and `why_not_fit` name no row that is not in `weighed`. One entry for each side and pressed verse is the least, not the most. `layers` are not limited by `weighed`. A collision that lacks an entry for a pressed verse where a side laid rows in its newest answer, or that names a row outside `weighed`, is sent back once. What is still lacking after that is recorded on the sheet, and the grade stands as given.';
