/**
 * The ground of a refusal of an answer of the CHALLENGER, one word of five, and the one return for the ground NOT STATED (words of
 * W3, Wall 21220 B, with the edits of W1, 21217 A, and W4, 21218 B). FIXED TEXT of this side alone. The live page's own last
 * sentence, that the response may be kept or changed, ends the return (Wall 21221, 1).
 */
export const ANSWER_GROUND_CHALLENGER =
  '`ground`: where `response` is NONE on an answer of the Challenger for a step marked as inference, write one of LINK MISSING, LAYER AGAINST, NOT SHOWN, OWN ANSWER, NOT STATED. Write LINK MISSING only where `why` names a premise, other than the step itself, that the step needs and no quoted layer gives. Where nothing is missing but a row that states the step, write NOT STATED, also where another ground stands beside it. NOT STATED means that your refusal rests on this: that a row, each row in turn, or the rows together do not state, name or narrate the step. Otherwise `ground` is null.';
/** `(number)` is the number of the entry. */
export const ANSWER_GROUND_RETURN_CHALLENGER =
  'Your refusal of the Challenger\'s answer on entry (number) rests on the ground NOT STATED. The page says: "An act that no row narrates may be inferred. It is tested by its footing". That a row, each row in turn, or the rows together do not state, name or narrate the step is no answer. Read the layers the Challenger quoted together once more and answer the entry again. If a premise other than the step itself is missing, name it in `why`. If none is missing, `response` is not NONE.';
