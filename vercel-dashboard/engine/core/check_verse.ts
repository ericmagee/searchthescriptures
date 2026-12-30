/**
 * AN ANSWER CHECK STANDS FOR THE VERSE IT NAMES (BUG-TS87-4, Wall 21505). A check that names a verse other than that of its id
 * is not taken for that id: where the named verse is asked, it goes there; where it is not, the check is left out and the id
 * stays without a grade, so that the judge is asked for it. The answers of each seat have their own setting.
 */
import { CHALLENGER_CHECK_VERSE_SWITCH } from './check_verse_challenger.ts';
import { DEFENDER_CHECK_VERSE_SWITCH } from './check_verse_defender.ts';
import { missGroundSwitchOn } from './miss_ground_field.ts';

export const checkVerseOnFor = (side: unknown): boolean =>
  side === 'DEFENDER' ? missGroundSwitchOn(DEFENDER_CHECK_VERSE_SWITCH) : side === 'CHALLENGER' && missGroundSwitchOn(CHALLENGER_CHECK_VERSE_SWITCH);
