/**
 * THE CHALLENGER'S OWN WORDS for a grant of the Challenger that the statement of its keystone leaves without footing (operator, card of 22:58 CST 12-30:
 * "Yes, as written"; order Walls 22012 and 22015, 3). Word for word from aar/w1/prompts/judges_grant_without_footing_exact_words.md.
 * The Defender has its own words in its own file: nothing here is read for a Defender keystone. No code sets or changes a grade.
 */
import { missGroundSwitchOn } from './miss_ground_field.ts';
import type { GrantAsked } from './grant_footing.ts';

export const challengerGrantFootingSet = (env?: Record<string, string | undefined>): boolean => missGroundSwitchOn('GRANT_FOOTING_CHALLENGER_ENABLED', env);

/** In the rule on a "MISSES", before its sentence on an answer that takes up the words. */
export const CHALLENGER_GRANT_FOOTING_WORDS =
  'A GRANT OF THE CHALLENGER WITHOUT FOOTING. This binds before the next sentence. Where a verse is pressed on the Challenger keystone, and a line of the statement of that keystone reads NO FOOTING or NONE on a printed grant of the Challenger that is on the point of that verse, the answer check at that verse is not graded "MEETS". The Challenger holds its keystone and the thing it grants together, and that the two stand together is the inference of its answer; the sentence on an answer that lays a verse and draws no inference does not cover it. Grade it "MISSES" by ground (c): `answer_words` quotes the grant alone, in its own words; `not_shown` begins with its G number and names the lower layers that are not shown for how the keystone agrees with it. Where words of the Challenger did show it and were given up otherwise than as a CURE, and no chain was laid in their place, the ground is (b). After a CURE the grant is weighed by (c) on the words that still stand. "A Layer 4 step exists only when it stands on at least two of the lower layers, shown, with the link from each to the inference." The layers that count are rows the Challenger laid and kept, read together, that bear on that very step. Rows that show only that such a thing can be, where no kept row names in this case that by which the grant and the keystone meet, do not bear on it. Rows from other passages ([L3]) count when read together with kept rows of this case. To set the keystone and the grant side by side shows nothing. To say that the Defender\'s step is not shown shows nothing of the Challenger\'s own. No one verse is asked to state the step, and an inferred act stands where its lower layers are shown. A line by which the Challenger takes words back, as a withdrawal or a CURE, is no grant; what that block says it keeps is one. By Commitment 5 the link fails once.';

/** In the keystone statement, under the grants of the Challenger. */
export const CHALLENGER_GRANT_ENTRY_WORDS =
  'Each printed grant has its own entry, by its G number. For a grant that is not on the point of the debate, `words` reads NOT ON THE POINT, and `footing` gives the four layers of that decision: `l1`, the exact KJV words of the verse that the grant speaks of; `l2`, what those words mean; `l3`, the verses read with it; `l4`, why the grant does not bear on the point of the debate. A layer that the round does not lay reads NOT LAID.';

/** The one return on a grant that reads NO FOOTING or NONE. */
export const challengerGrantFootingLine = (g: GrantAsked): string =>
  `The statement of ${g.keystone} reads ${g.reads} on ${g.id}. The words of that grant stand in ${g.round}, in this block, with the layers laid there: ${g.blocks}. Words that only set the two side by side do not show how they agree. For each layer of these blocks, give it as footing of how the keystone agrees with the grant, or say what it does not show of that step. Then give once more, whole, the entry of ${g.id} and the answer check of the pressed verse that is on its point, with its ground where it is "MISSES", or write that no pressed verse is on its point. This return asks for no particular grade.`;

/** The end of the return for a grant that was left out. */
export const CHALLENGER_GRANT_LEFT_OUT_WORDS =
  'Where the entry you now give reads NO FOOTING or NONE, give the answer check on its point with it.';
