/**
 * THE CHALLENGER'S OWN GROUND (c) of "UNFOOTED_L4": a Challenger link that takes a fact as given which its rows do not give (words of Walls 21617, 3,
 * and 21629; the clause of the judges' page of the win of 12-18, df4fd6123). The Defender has its own words in its own file: nothing here
 * is read for a Defender link.
 */
import { missGroundSwitchOn } from './miss_ground_field.ts';

export const CHALLENGER_GIVEN_FACT_SWITCH = 'GIVEN_FACT_CHALLENGER_ENABLED';
export const challengerGivenFactOn = (env?: Record<string, string | undefined>): boolean => missGroundSwitchOn(CHALLENGER_GIVEN_FACT_SWITCH, env);

export const CHALLENGER_GIVEN_FACT_WORDS = {
  /** The judges, the Central Enforcer and Final Oversight. */
  grade:
    '(c) A CHALLENGER LINK THAT TAKES A FACT AS GIVEN: whatever label the challenger gave it, the link ASSUMES as given a fact about a person, house, time or act (for example, that a named person is of a named house), and the rows laid, one or several joined line upon line, do not give that fact. An [L4] that can be drawn only if such a fact is true ASSUMES it, also where the challenger writes that it infers. A fact that the defender has granted in its own words is not ASSUMED. A fact that the challenger itself draws in an [L4], with at least two lower layers shown for it, is not ASSUMED where a row among them speaks of that same matter of that same person: that [L4] is tested by (a) and (b). Where the rows shown speak of that matter only of another person, as a row that gives the house of one person laid for the house of another, the fact stays ASSUMED. What the challenger INFERS from its rows is its [L4]: it is tested by whether its stated lower layers support it, and never as a missing row (Isaiah 28:10); an inferred act, such as a begetting or a knowing, is never an ASSUMES. A reading of what a quoted verse means, what a word carries in context, or the order of events stated in a passage is a reading of the rows, not an ASSUMES; it is tested by its footing. A fact about a person that no row laid names, offered as the meaning of a verse, is still an ASSUMES. Write `reason` in this form: STEP: <the step> -- ASSUMES: <the given fact the step takes for granted, not what it infers> -- ROWS GIVE: <what the rows laid do give, quoted>. The 160 characters for `reason` do not count these quotes.',
  /** The form of (c) stands in place of the lists of ground (a). */
  form: 'On ground (c) of a Challenger link `reason` holds that form in place of the two lists of ground (a).',
  recon:
    'On ground (c) of a Challenger link, in place of the lower layers: quote the words of that side in which the link takes the fact as given, as the layer GIVEN FACT, and as its `link` the words laid that give that fact (a row, the grant of the Defender, or the [L4] of that side that draws it), or NO ROW.',
  fault: 'or, on a Challenger link, it takes a fact as given under ground (c) of "UNFOOTED_L4" (an inferred act, such as a begetting or a knowing, is never an ASSUMES)',
  /** After the list of faults and the rule on NONE: what (c) spares and what it does not, the two sentences of `grade` (Walls 21721, 21722, 21724). */
  spares:
    'On ground (c) of a Challenger link: A reading of what a quoted verse means, what a word carries in context, or the order of events stated in a passage is a reading of the rows, not an ASSUMES; it is tested by its footing. A fact about a person that no row laid names, offered as the meaning of a verse, is still an ASSUMES.',
  /** Beside `same_test` in the statement, and beside SAME MEASURE in the answer to it (Walls 21653, 2 and 21655 A). */
  apart:
    'A Challenger link that takes a fact as given under ground (c), and a Defender link whose [L4] is drawn from its rows without such a fact, an inferred act such as a begetting or a knowing included, do not rest on the same fault, though UNFOOTED is named for both: `same_test` reads NO, and each link is graded on its own ground.',
};

export const challengerGivenFactLine = (id: string, lacks: string): string =>
  `LINK ${id} of the Challenger is graded "UNFOOTED_L4" on ground (c), and ${lacks}. Give this link once more, whole, in the form STEP, ASSUMES, ROWS GIVE, or grade it again, with its layers. This return asks for no particular grade.`;
/** The return of a reason in neither form (words: Wall 21670, order 21671). */
export const challengerNeitherGroundLine = (id: string): string =>
  `LINK ${id} of the Challenger is graded "UNFOOTED_L4", and \`reason\` holds neither the two lists of ground (a), SHOWN and NOT SHOWN, nor the form of ground (c), STEP, ASSUMES, ROWS GIVE. Give this link once more, whole, in the form of the ground it fails on, or grade it again, with its layers. This return asks for no particular grade.`;
