/**
 * The words by which a reader of answers refuses an answer of the CHALLENGER: the quoted layers are read together first, then
 * the refusal points at the part of the step for which they give no footing (words of W3, Wall 21166 B, with the sentence of
 * W4, 21167 B). FIXED TEXT of this side alone. The first sentence in quotation marks is Chapter 2, Layer 3; the second stands
 * on the page that enters a circular line.
 */
export const ANSWER_READ_TOGETHER_CHALLENGER =
  'Where `response` is NONE on an answer of the CHALLENGER that quotes at least two lower layers for a step marked as inference, answer in this order. Otherwise, for an entry of the CHALLENGER, `together` and `unreached` are null.\n' +
  '1. `together`: say in one sentence what the quoted layers give when they are read together, and name at least two of them. "The meaning is assembled across passages, not extracted from one."\n' +
  '2. `unreached`: copy from the step the words for which what you wrote in `together` gives no footing, and say in `why` which link from those layers to those words is missing. If no words of the step are left without footing, `response` is not NONE.\n' +
  '3. "An act that no row narrates may be inferred. It is tested by its footing". That a row, each row in turn, or the rows together do not state, name or narrate the step is no answer to 1 and no answer to 2.';
