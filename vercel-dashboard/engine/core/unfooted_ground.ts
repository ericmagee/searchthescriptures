/**
 * The page that seals a fault holds the same rule as the page that grades it (design of W3, Wall 21758; W4, Wall 21761 A). A weakest point that
 * names UNFOOTED shows its ground in `unfooted_ground`, in the form that the seat's own two rules ask of `reason`. What is not shown is asked
 * for once; then the point has the mark that CIRCULAR has, NO GROUND QUOTED, and binds no grade. No grade is changed here. Each seat has
 * its own words and its own setting.
 */
import { circularGroundQuoted } from './circular_ground.ts';
import { footingLack } from './footing_shown.ts';
import { givenFactLack } from './given_fact.ts';
import { namesInferredAct } from './inferred_act.ts';
import { NO_ROW_QUOTED, rowQuotedFromRecord } from './row_shown.ts';
import { challengerUnfootedGroundOn, challengerUnfootedGroundRule } from './unfooted_ground_challenger.ts';
import { defenderUnfootedGroundOn, defenderUnfootedGroundRule } from './unfooted_ground_defender.ts';

/** The mark and its sentence on the page of the grades are those of a circular ground, so without them there is no field. */
export const unfootedGroundOn = (side: unknown): boolean =>
  circularGroundQuoted() && (side === 'DEFENDER' ? defenderUnfootedGroundOn() : side === 'CHALLENGER' && challengerUnfootedGroundOn());
export const unfootedGroundRule = (side: unknown): string => (!unfootedGroundOn(side) ? '' : side === 'DEFENDER' ? defenderUnfootedGroundRule() : challengerUnfootedGroundRule());

const AFTER = 'resting on at least two of the lower layers shown. Where the page lists a CHARGE, a BAD TESTIMONY line';
/** The page of the first call: both rules of each seat, whole, and the sentence that ties the field to them. */
export function withUnfootedGroundRules(text: string): string {
  const rules = ['DEFENDER', 'CHALLENGER'].map(unfootedGroundRule).filter(Boolean);
  if (rules.length === 0) return text;
  if (text.split(AFTER).length !== 2) throw new Error('UNFOOTED_GROUND: the page of the statement does not hold its place once');
  return text.replace(AFTER, () => AFTER.replace('shown. ', `shown. ${rules.join(' ')} `));
}
export const unfootedGroundForm = (): string => (unfootedGroundOn('DEFENDER') || unfootedGroundOn('CHALLENGER') ? '"unfooted_ground":"SHOWN: ...; NOT SHOWN: ...|STEP: ... -- ASSUMES: ... -- ROWS GIVE: ...|null",' : '');

const OF_A_LINE = /\b(?:house|line|lineage|seed|tribe|family|stock|descends?|descent|descended)\b/i;
/** `asked`: the ground is not shown whole. `unshown`: nor does the point bind a grade. */
export function unfootedGroundRead(side: unknown, given: unknown, inRecord?: (words: string) => boolean): { asked: boolean; unshown: boolean } {
  const said = String(given ?? '').replace(/[*_`]/g, '').trim();
  const read = givenFactLack(side, said);
  const lack = read === NO_ROW_QUOTED && rowQuotedFromRecord(side, said, inRecord) ? '' : read;
  if (lack === null) {
    const shown = /^\W*(?:\(a\)\W*)?SHOWN\s*:/i.test(said) && footingLack({ status: 'UNFOOTED_L4', reason: said.replace(/^\W*\(a\)\W*/i, '') }) === null;
    return { asked: !shown, unshown: !shown };
  }
  const assumes = /\bASSUMES\s*:([\s\S]*?)(?:\bROWS\s+GIVE\s*:|$)/i.exec(said)?.[1] || '';
  const act = namesInferredAct(assumes);
  return { asked: lack !== '' || act, unshown: lack !== '' || (act && !OF_A_LINE.test(assumes)) };
}
