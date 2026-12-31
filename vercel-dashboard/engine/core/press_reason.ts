/**
 * Where the reason of a press graded "STANDS" is asked for (Walls 21686 B, 21698 B, 21702): the REASON RULE of the judges, and one return for a
 * reason that is empty or one word, or that holds no words of the side whose link it is (`stands_shown.ts`, Wall 22097 D 1). Each seat has its own words and its own setting; with both off the page is as before. After the one
 * return the grade stands as cast. Nothing here changes a grade.
 */
import { CHALLENGER_PRESS_REASON_WORDS, challengerPressReasonLine, challengerPressReasonOn } from './press_reason_challenger.ts';
import { DEFENDER_PRESS_REASON_WORDS, defenderPressReasonLine, defenderPressReasonOn } from './press_reason_defender.ts';
import { statementText } from './decision_statements.ts';
import { isWithoutWords, standsWithoutWords, withCheckToo, withStandsShownLines } from './stands_shown.ts';

const seatsOn = () => [
  ...(defenderPressReasonOn() ? [{ side: 'DEFENDER' as const, words: DEFENDER_PRESS_REASON_WORDS, line: defenderPressReasonLine }] : []),
  ...(challengerPressReasonOn() ? [{ side: 'CHALLENGER' as const, words: CHALLENGER_PRESS_REASON_WORDS, line: challengerPressReasonLine }] : []),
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
  return after(after(page, RULE_AT, on.map(s => `, ${s.words.rule}`).join('')), SAYS_AT, on.map(s => ` ${withStandsShownLines(s.side, 'reason', s.words.says)}`).join(''));
}

type Press = { id?: unknown; grade?: unknown; reason?: unknown; side?: unknown; checks?: string[] };
export const pressReasonReturns = (presses: readonly Press[], rounds?: Record<string, string | null | undefined>): Array<{ id: string; line: string; also?: string[] }> => {
  const on = seatsOn();
  return presses.flatMap(p => {
    const seat = on.find(s => s.side === p.side);
    if (!seat || String(p.grade ?? '').trim().toUpperCase() !== 'STANDS') return [];
    const lacks = !String(p.reason ?? '').trim() ? '`reason` is empty' : !statementText(p.reason) ? '`reason` holds one word' : standsWithoutWords(p.reason, rounds, seat.side);
    if (!lacks) return [];
    const id = String(p.id ?? '').trim().toUpperCase();
    return id ? [{ id, line: withCheckToo(seat.side, withStandsShownLines(seat.side, 'reason', seat.line(id, lacks)), p.checks), also: p.checks }] : [];
  });
};

/** For the log after the one return: the presses that "STANDS" and still lack what was asked. Empty where there is none. */
export const pressReasonLeft = (defects: ReadonlyArray<{ item_id: string; code: string; reason?: string }> | null | undefined): string => {
  const left = (defects || []).filter(d => d.code === 'STANDS_REASON_RETURN');
  const on = (says: string, noWords: boolean): string => {
    const ids = left.filter(d => isWithoutWords(d.reason) === noWords).map(d => d.item_id);
    return ids.length > 0 ? `; ${says} for "STANDS" on: ${ids.join(', ')}` : '';
  };
  return on('no reason given', false) + on('no words of the side given', true);
};
