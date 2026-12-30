/**
 * Where the reason of a press graded "STANDS" is asked for (Walls 21686 B, 21698 B, 21702): the REASON RULE of the judges, and one return for a
 * reason that is empty or one word. Each seat has its own words and its own setting; with both off the page is as before. After the one
 * return the grade stands as cast. Nothing here changes a grade.
 */
import { CHALLENGER_PRESS_REASON_WORDS, challengerPressReasonLine, challengerPressReasonOn } from './press_reason_challenger.ts';
import { DEFENDER_PRESS_REASON_WORDS, defenderPressReasonLine, defenderPressReasonOn } from './press_reason_defender.ts';
import { statementText } from './decision_statements.ts';

const seatsOn = () => [
  ...(defenderPressReasonOn() ? [{ side: 'DEFENDER', words: DEFENDER_PRESS_REASON_WORDS, line: defenderPressReasonLine }] : []),
  ...(challengerPressReasonOn() ? [{ side: 'CHALLENGER', words: CHALLENGER_PRESS_REASON_WORDS, line: challengerPressReasonLine }] : []),
];

/** One place of a page grows; a page that does not hold it once is an error, never a page with half a rule. */
function after(text: string, place: string, words: string): string {
  if (text.split(place).length !== 2) throw new Error(`PRESS_REASON: the page does not hold once: ${place.slice(0, 80)}`);
  return text.replace(place, () => place + words);
}
const RULE_AT = 'REASON RULE: every `UNDERDETERMINED` collision';
const SAYS_AT = 'On a collision, `reason` names the pressed verse and the answering verse by book, chapter and verse.';

export function withPressReason(page: string): string {
  const on = seatsOn();
  if (on.length === 0) return page;
  return after(after(page, RULE_AT, on.map(s => `, ${s.words.rule}`).join('')), SAYS_AT, on.map(s => ` ${s.words.says}`).join(''));
}

type Press = { id?: unknown; grade?: unknown; reason?: unknown; side?: unknown };
export const pressReasonReturns = (presses: readonly Press[]): Array<{ id: string; line: string }> => {
  const on = seatsOn();
  return presses.flatMap(p => {
    const seat = on.find(s => s.side === p.side);
    if (!seat || String(p.grade ?? '').trim().toUpperCase() !== 'STANDS' || statementText(p.reason)) return [];
    const id = String(p.id ?? '').trim().toUpperCase();
    return id ? [{ id, line: seat.line(id, String(p.reason ?? '').trim() ? '`reason` holds one word' : '`reason` is empty') }] : [];
  });
};

/** For the log after the one return: the presses that "STANDS" and still give no reason. Empty where there is none. */
export const pressReasonLeft = (defects: ReadonlyArray<{ item_id: string; code: string }> | null | undefined): string => {
  const ids = (defects || []).filter(d => d.code === 'STANDS_REASON_RETURN').map(d => d.item_id);
  return ids.length > 0 ? `; no reason given for "STANDS" on: ${ids.join(', ')}` : '';
};
