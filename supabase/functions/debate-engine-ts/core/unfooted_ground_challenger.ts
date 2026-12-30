/** THE CHALLENGER'S OWN PART of the first page: its rule on ground (a), its rule on ground (c), each whole from its own file, and the sentence on `unfooted_ground` (words: W3, Wall 21758 A 3). */
import { CHALLENGER_FOOTING_LINK_WORDS, challengerFootingLinkOn } from './footing_link_challenger.ts';
import { CHALLENGER_GIVEN_FACT_WORDS, challengerGivenFactOn } from './given_fact_challenger.ts';
import { missGroundSwitchOn } from './miss_ground_field.ts';

/** With one of its two rules off, this seat has no part on the page: the sentence speaks of both. */
export const challengerUnfootedGroundOn = (env?: Record<string, string | undefined>): boolean =>
  missGroundSwitchOn('UNFOOTED_GROUND_CHALLENGER_ENABLED', env) && challengerFootingLinkOn(env) && challengerGivenFactOn(env);

export const CHALLENGER_UNFOOTED_GROUND_WORDS =
  'On a Challenger link, with UNFOOTED, `unfooted_ground` holds what these two rules ask of `reason`, in the form of the ground the link fails on. Where neither form can be filled, `fault` does not read UNFOOTED.';
export const challengerUnfootedGroundRule = (): string => `${CHALLENGER_FOOTING_LINK_WORDS.grade} ${CHALLENGER_GIVEN_FACT_WORDS.grade} ${CHALLENGER_UNFOOTED_GROUND_WORDS}`;
