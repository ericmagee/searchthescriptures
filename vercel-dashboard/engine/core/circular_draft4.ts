/**
 * The circular entry rule, draft 4 (settled words: W1, git b1239d5e9; marks of W4, Wall 19749 A, and AG, Wall 19755 A).
 * It is draft 3 with these places changed, and nothing else: the measure is the fact, each stated in a row laid, one row
 * or more. Both sides alike. Off unless CIRCULAR_RULE_DRAFT4_ENABLED is set; it needs the switches of draft 3.
 */
type Edit = readonly [from: string, to: string];

const TWO_LAYERS = 'with at least two of the lower layers, shown, with the link from each to the inference';
const REASON_BY_LINK = "names a link whose declared line is not that side's answer, and rows laid state the reason of that link";

/** Sections 1 to 3: the question and its two answers. The paragraphs of draft 3 are named by their first words. */
export const D4_QUESTION: Edit = [
  "are the words of the reason a row, or are they that side's answer?",
  "do rows laid state the reason, or is it that side's answer?",
];
export const D4_ROWS_LAID =
  'ROWS LAID STATE IT. The verses and lexicon lines laid in the record, one or more, state the reason, each fact in it in one row or another; or the words say those rows again in short and add no fact to them; or the words name those rows and say what they mean, what a word of them carries in context, or the order of events that they state. The step is then not circular. It is tested by its footing. No single row has to state the reason or the step, and the step is not circular because the other side reads a row in another way.';
export const D4_SIDES_ANSWER =
  "THAT SIDE'S ANSWER. There is a fact in the reason that no row laid states, and, set beside the topic, that fact is its yes or its no itself, in those words or in others, and not a fact from which it would follow. The step is then circular. Single words taken from several rows do not state a fact. A row or a link named beside such words does not change this.";

/** Section 4, and the limit that the live rule names beside "never the whole line". */
export const D4_LAST: readonly Edit[] = [
  ['or the reason is a row, there is no CLASS 1 entry.', 'or rows laid state the reason, there is no CLASS 1 entry.'],
  ['never the whole line. ', 'never the whole line (leaving the charged step outside it, at least 30 characters remaining). '],
];

/** Section 5. */
export const D4_CHECK_D: Edit = [
  "where the reason that the side gives for the step is a row: quote that reason and name the row; or names a link whose declared line is not that side's answer and whose own reason is a row; or names a link for the rows laid under it: quote those rows.",
  `where rows laid state the reason that the side gives for the step: quote that reason and name the rows; or where the reason ${REASON_BY_LINK}; or names a link for the rows laid under it: quote those rows.`,
];

/** Section 6. */
export const D4_GROUND: Edit = ['or the reason is a row, the step is not circular', 'or rows laid state the reason, the step is not circular'];

/** Sections 7 and 10. */
export const D4_FAULT: Edit = [
  "is that side's answer to the topic, and not a row;",
  "is that side's answer to the topic, and no rows laid state it;",
];

/** Section 8. */
export const D4_APPROVER: Edit = [
  "CLASS 1: SHOWN where, by that rule, the reason that the side gives for the step is a row, or names a link whose declared line is not that side's answer and whose own reason is a row, or no reason is given in words; quote the reason, where one is given, and the rows that it names.",
  `CLASS 1: SHOWN where, by that rule, rows laid state the reason that the side gives for the step; or the reason names a link for the rows laid under it; or ${REASON_BY_LINK}; or no reason is given in words; or the charged ground states only the conclusion and not its reason. Quote the reason, where one is given, and the rows that state it.`,
];

/** Section 9. */
export const D4_ANSWERED = `for a circular line, instead, it quotes, from its own rounds before the entry, the reason that it gave for the step, or, where that reason names a link, the reason of that link, and the rows laid that state it, ${TWO_LAYERS}`;
export const D4_CURED = `for a circular line, instead, it now gives, in place of its answer, a reason that rows laid state, ${TWO_LAYERS}`;
export const D4_CARRIES = 'how each of the two layers carries the line, and, for a circular line, also which rows laid state the reason quoted;';

/** Section 11. */
export const D4_OPEN_QUOTE = `quote from your rounds before the entry the reason that you gave for the step, or, where that reason names a link, the reason of that link, and the rows laid that state it, ${TWO_LAYERS}:`;
export const D4_OPEN_SHOW = `now give, in place of your answer, a reason that rows laid state, ${TWO_LAYERS}:`;

/** Section 12. */
export const D4_RECON: Edit = [
  'Where that reason is a row, or no reason is given in words, the link is not UNFOOTED_L4 on this ground.',
  `Where rows laid state that reason; or it names a link for the rows laid under it; or ${REASON_BY_LINK}; or no reason is given in words; or the words given as the reason state only what the step reaches and not its reason, the link is not UNFOOTED_L4 on this ground.`,
];

/** Section 13: the name of the key on an entry card, as the model sees it. The stored card keeps the first name. */
const OLD_KEY = 'presupposes_final_answer';
const NEW_KEY = 'reason_is_that_sides_answer';
export const keyNameDraft4 = (text: string): string => text.split(OLD_KEY).join(NEW_KEY);
/** A reply is read under either name. */
export const answerKeyOf = (footing: Record<string, unknown> | undefined): unknown => footing?.[NEW_KEY] ?? footing?.[OLD_KEY];
