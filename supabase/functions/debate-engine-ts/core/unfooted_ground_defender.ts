/** THE DEFENDER'S OWN PART of the first page: its rule on ground (a), its rule on ground (c), each whole from its own file, and the sentence on `unfooted_ground` (words: W3, Wall 21758 A 3). */
import { DEFENDER_FOOTING_LINK_WORDS, defenderFootingLinkOn } from './footing_link_defender.ts';
import { DEFENDER_GIVEN_FACT_WORDS, defenderGivenFactOn } from './given_fact_defender.ts';
import { missGroundSwitchOn } from './miss_ground_field.ts';

/** With one of its two rules off, this seat has no part on the page: the sentence speaks of both. */
export const defenderUnfootedGroundOn = (env?: Record<string, string | undefined>): boolean =>
  missGroundSwitchOn('UNFOOTED_GROUND_DEFENDER_ENABLED', env) && defenderFootingLinkOn(env) && defenderGivenFactOn(env);

export const DEFENDER_UNFOOTED_GROUND_WORDS =
  'On a Defender link, with UNFOOTED, `unfooted_ground` holds what these two rules ask of `reason`, in the form of the ground the link fails on. Where neither form can be filled, `fault` does not read UNFOOTED.';
export const defenderUnfootedGroundRule = (): string => `${DEFENDER_FOOTING_LINK_WORDS.grade} ${DEFENDER_GIVEN_FACT_WORDS.grade} ${DEFENDER_UNFOOTED_GROUND_WORDS}`;
