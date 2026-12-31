/**
 * THE CHALLENGER'S OWN WORDS on where a pressed Challenger link STANDS (words: Wall 22107, whole in aar/w1/prompts/judges_when_a_pressed_link_stands_exact_words.md; order Wall 22107): only where the Challenger showed
 * how the step pressed agrees with the verse. The Defender has its own words in its own file: nothing here is read for a Defender link.
 * No code sets or changes a grade.
 */
import { missGroundSwitchOn } from './miss_ground_field.ts';

export const CHALLENGER_STANDS_SHOWN_SWITCH = 'STANDS_SHOWN_CHALLENGER_ENABLED';
export const challengerStandsShownSet = (env?: Record<string, string | undefined>): boolean => missGroundSwitchOn(CHALLENGER_STANDS_SHOWN_SWITCH, env);

/** After the ground of a "MISSES", on each page that holds it. */
export const CHALLENGER_STANDS_SHOWN_WORDS =
  'WHERE A PRESSED CHALLENGER LINK STANDS. This binds before the rule on collisions, and before the sentence on an answer that lays a verse and draws no inference. A Challenger link "STANDS" at a pressed verse only where the Challenger showed how the link agrees with that verse. Name the step of the link that the press speaks to, and quote words of the Challenger, laid and still held, that show how that step agrees with the meaning pressed; a bare claim that the link agrees, and words taken back, show nothing. `layers` lay it from the rows the Challenger laid for that step, with the link from each to it. A fit that you find and the Challenger did not show is no ground. "A Layer 4 step exists only when it stands on at least two of the lower layers, shown, with the link from each to the inference." The layers that count bear on that very step: rows that bear on another step, or that show only that such a thing can be, do not. Rows from other passages ([L3]) count when read together with kept rows of this case. Where the step is what the laid rows themselves say, and nothing is inferred, those rows, read together, show it. Where it is so shown in the answers the Challenger still holds, the answer check is "MEETS", also when the showing is disputed, and the dispute is weighed at the collision, by the rows laid for it and against it, read together. Where it is not so shown, the answer check at that verse is "MISSES" by the ground that fits, (a), (b) or (c); under (c) `answer_words` quotes the words by which the Challenger met the press, and `not_shown` names the step and the lower layers that are not shown for it. Where no row laid there breaks the link, the collision on that link at that verse is then "UNDERDETERMINED", and its `reason` begins with "OPEN: (b)"; this is no break. The link fails once by Commitment 5. This rules every answer check on a Challenger link, beside the rule on A GRANT OF THE CHALLENGER WITHOUT FOOTING, also at a verse with no collision of its own; a collision with no answer check is ruled by Commitment 7. No one verse is asked to state the step. A step that the Defender granted in its own words needs no layers of the Challenger. A press that speaks to no step of the link, or that does not show its own meaning with its layers (Commitment 5), fails nothing, and the link "STANDS" there.';

/** Final Oversight alone. */
export const CHALLENGER_STANDS_SHOWN_OVERSIGHT =
  'A "MISSES" that names the step and rightly says what the Challenger did not show for it is grounded; rows laid for another step are no ground for a VETO of it.';

/** Lines of the Challenger's own pages that name the older measure: each stands once and is replaced whole. */
export const CHALLENGER_STANDS_SHOWN_LINES = {
  ground: [
    ['An answer that lays a verse and draws no inference does not fall by (c).', 'An answer that lays a verse and draws no inference does not fall by (c), except under WHERE A PRESSED CHALLENGER LINK STANDS.'],
    ['is graded "MEETS", though you find it weak: whether the link agrees with the verse is decided at its COLLISION.', 'is graded "MEETS", also where what it showed is disputed: that is weighed at its COLLISION.'],
  ],
  reason: [
    ['`reason` names the meaning of the pressed verse that `layers` show and the words of the link that agree with it, and says how.', '`reason` names the step of the link that the press speaks to and quotes words of the Challenger, with their round tag, that show how it agrees with the meaning pressed. The 160 characters do not count those words.'],
  ],
  break: [
    ['"MEETS" says that the answer took up the press, not that the link agrees with the verse', '"MEETS" says that the answer showed how the step pressed agrees with the verse, not that this showing prevails at the collision'],
  ],
} as const;

/** What the reason of a "STANDS" lacks, in the one return on it (Commitment 13 asks for the six words). */
export const CHALLENGER_STANDS_WITHOUT_WORDS = '`reason` holds no 6 words in a row that stand in the rounds of the Challenger';

/** In the return on a "STANDS": the check that a changed press rests on may come with it (Walls 22121, 22122). `ids`: the answer checks of that press. */
export const challengerStandsCheckToo = (ids: readonly string[]): string =>
  `Where you now find that the step is not shown, give the answer check at ${ids.length > 1 ? 'each such verse' : 'that verse'} again with it (${ids.join(', ')}), whole.`;
