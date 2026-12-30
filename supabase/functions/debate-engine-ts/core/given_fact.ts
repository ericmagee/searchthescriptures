/**
 * Where ground (c) of "UNFOOTED_L4" stands (Walls 21614, 21617, 21624 to 21626): the rule of the judges, of the Central Enforcer and of Final
 * Oversight, Reconsideration, the return of a finding, the weak point of the statement, and what a `reason` of that ground shows.
 * Each seat has its own words and its own setting. With both off, every page and every count is as before.
 */
import { CHALLENGER_GIVEN_FACT_WORDS, challengerGivenFactLine, challengerGivenFactOn, challengerNeitherGroundLine } from './given_fact_challenger.ts';
import { DEFENDER_GIVEN_FACT_WORDS, defenderGivenFactLine, defenderGivenFactOn, defenderNeitherGroundLine } from './given_fact_defender.ts';
import { CHALLENGER_INFERRED_ACT_VETO, challengerInferredActOn } from './inferred_act_challenger.ts';
import { DEFENDER_INFERRED_ACT_VETO, defenderInferredActOn } from './inferred_act_defender.ts';
import { noAddressLine, NO_ROW_QUOTED, rowShownOn } from './row_shown.ts';

type Side = 'DEFENDER' | 'CHALLENGER';
export const givenFactOnFor = (side: unknown): boolean => (side === 'DEFENDER' ? defenderGivenFactOn() : side === 'CHALLENGER' && challengerGivenFactOn());
const seatsOn = (sides?: readonly Side[]) => [
  ...(defenderGivenFactOn() ? [{ side: 'DEFENDER' as Side, words: DEFENDER_GIVEN_FACT_WORDS }] : []),
  ...(challengerGivenFactOn() ? [{ side: 'CHALLENGER' as Side, words: CHALLENGER_GIVEN_FACT_WORDS }] : []),
].filter(s => !sides || sides.includes(s.side));

/** One place of a page changes; a page that does not hold it once is an error, never a page with half a rule. */
function put(text: string, from: string, to: string): string {
  if (text.split(from).length !== 2) throw new Error(`GIVEN_FACT: the page does not hold once: ${from.slice(0, 80)}`);
  return text.replace(from, () => to);
}

const ONE_OF_TWO = 'ONLY when one of two footing failures stands on the record';
const BY_A_AND_B = 'is an [L4] and is tested by (a) and (b) only.';
/** The rule on "UNFOOTED_L4" of the judges, the Central Enforcer and Final Oversight. */
export function withGivenFactGround(rule: string): string {
  const on = seatsOn();
  if (on.length === 0) return rule;
  return put(put(rule, ONE_OF_TWO, ONE_OF_TWO.replace('two', 'three')), BY_A_AND_B, `${BY_A_AND_B} ${on.map(s => s.words.grade).join(' ')}`);
}

/** Beside the words on the lists of ground (a). `whole`: a page that does not hold the rule above. */
export const givenFactLines = (indent: string, whole: boolean, sides?: readonly Side[]): string[] =>
  seatsOn(sides).map(s => `${indent}${whole ? `A THIRD GROUND OF "UNFOOTED_L4", ${s.words.grade} ` : ''}${s.words.form}`);

const VETO_PLACES: Array<[string, string]> = [
  [' or has circular footing under (b); VETO', ', has circular footing under (b), or takes a fact as given under (c); VETO'],
  [' or circular footing under (b); VETO', ', in circular footing under (b), or in a fact taken as given under (c); VETO'],
  [' and no circular step under (b) is quoted,', ', no circular step under (b) is quoted and no fact taken as given under (c) is named,'],
];
/** What Final Oversight approves and vetoes. */
export function withGivenFactVeto(words: string): string {
  if (seatsOn().length === 0) return words;
  const at = VETO_PLACES.filter(([from]) => words.includes(from));
  if (at.length !== 2) throw new Error('GIVEN_FACT: the page of Final Oversight does not hold its two places on "UNFOOTED_L4"');
  const acts = [
    ...(defenderGivenFactOn() && defenderInferredActOn() ? [DEFENDER_INFERRED_ACT_VETO] : []),
    ...(challengerGivenFactOn() && challengerInferredActOn() ? [CHALLENGER_INFERRED_ACT_VETO] : []),
  ];
  return [at.reduce((text, [from, to]) => put(text, from, to), words), ...acts].join(' ');
}

const RECON_AT = '\nCONCEDED, or a change away from it:';
export function withGivenFactRecon(words: string): string {
  const on = seatsOn();
  return on.length === 0 ? words : put(words, RECON_AT, `${on.map(s => ` ${s.words.recon}`).join('')}${RECON_AT}`);
}
export const withGivenFactForm = (form: string): string => (seatsOn().length === 0 ? form : form.replace('|CIRCULAR STEP|', '|CIRCULAR STEP|GIVEN FACT|').replace('|NO LINK"}', '|NO LINK|NO ROW"}'));

const FAULT = 'UNFOOTED, it shows fewer than two lower layers;';
/** The weak point of a judge's own statement. */
export function withGivenFactFault(words: string): string {
  const on = seatsOn();
  return on.length === 0 ? words : put(words, FAULT, `${FAULT.slice(0, -1)}${on.map(s => `, ${s.words.fault}`).join('')};`);
}

/** This sentence names no seat: it stands once (Wall 21655 A). */
export const SUCH_UNFOOTED_ONLY = 'Such an [L4] is named UNFOOTED only where it shows fewer than two lower layers.';
const SAME_TEST_AT = 'and `why`, from the words of the two lines.';
const SAME_MEASURE_AT = '`l4` quotes the words of the record that set the two apart.';
const apart = (words: string, at: string): string => {
  const on = seatsOn();
  return on.length === 0 ? words : put(words, at, `${at} ${on.map(s => s.words.apart).join(' ')} ${SUCH_UNFOOTED_ONLY}`);
};
/** A fact taken as given and an [L4] drawn from its rows without one are two faults: on the page of the statement, and in the rule on the answer to it. */
export const withGivenFactSameTest = (words: string): string => apart(words, SAME_TEST_AT);
export const withGivenFactSameMeasure = (words: string): string => apart(words, SAME_MEASURE_AT);

const AUDIT_NAMED = 'fewer than two lower layers, a changed step,';
const AUDIT_VOID = '`void_ground`: is its only ground that no quoted row states an inference?';
/** The reader who judges a judge's words knows the ground, so that a grade on it is no violation (Wall 21625 B 3). */
export function withGivenFactAudit(words: string): string {
  const on = seatsOn();
  if (on.length === 0) return words;
  const named = put(words, AUDIT_NAMED, 'fewer than two lower layers, a fact taken as given under ground (c), a changed step,');
  return put(put(named, AUDIT_VOID, `${AUDIT_VOID} Ground (c) is not that ground.`), '\nWEAKEST: ', `\n${on.map(s => `GROUND ${s.words.grade}\n`).join('')}WEAKEST: `);
}

const FORM = /^\W*STEP\s*:([\s\S]*?)\bASSUMES\s*:([\s\S]*?)\bROWS\s+GIVE\s*:([\s\S]*)$/i;
const EMPTY = /^[\W_]*(?:none|n\/?a|nothing)?[\W_]*$/i;
/** What a `reason` of ground (c) leaves unshown: '' where it is whole, null where the reason is of another ground. */
export function givenFactLack(side: unknown, reason: unknown): string | null {
  if (!givenFactOnFor(side)) return null;
  const said = String(reason ?? '').replace(/[*_`]/g, '').trim();
  if (/^\W*SHOWN\s*:/i.test(said)) return null;
  if (!/^\W*(?:\(c\)\W*)?STEP\s*:/i.test(said) && !/\bASSUMES\s*:/i.test(said)) return null;
  const m = FORM.exec(said.replace(/^\W*\(c\)\W*/i, ''));
  if (!m) return '`reason` does not hold STEP, ASSUMES and ROWS GIVE in that order';
  if (EMPTY.test(m[1])) return '`reason` names no step after STEP';
  if (EMPTY.test(m[2])) return '`reason` names no fact after ASSUMES';
  return /\b\d+:\d+/.test(m[3]) ? '' : NO_ROW_QUOTED;
}
/**
 * A `reason` in plain words: neither the lists of ground (a) nor the form of ground (c), and not a circular step, ground (b). It is asked for
 * in the form of the ground it fails on, whichever that is (Walls 21670, 21671).
 */
export const givenFactNeither = (side: unknown, reason: unknown): boolean =>
  givenFactOnFor(side) && givenFactLack(side, reason) === null && !/^\W*SHOWN\s*:/i.test(String(reason ?? '').replace(/[*_`]/g, '').trim()) && !/\bcircular\b/i.test(String(reason ?? ''));
/** The page of the report on what fails a link. */
export const givenFactReport = (): string => {
  const on = seatsOn().map(s => `the ${s.side === 'DEFENDER' ? 'Defender' : 'Challenger'}`);
  return on.length === 0 ? '' : ` A link of ${on.join(' or ')} is graded UNFOOTED_L4 as well when it takes as given a fact about a person, house, time or act that the rows laid, joined line upon line, do not give.`;
};
/**
 * A link failed on ground (c) and a link of the other side are not sent back as a pair, whatever the fault of that other link, for SAME MEASURE
 * could then lift the first (Walls 21624 B 3, 21646, 21647, 21670). The pair waits as well while the reason of the failed link is out for its
 * form. The other link still answers for its own weakest point: it is sent back by itself where its grade is not the one its fault calls for.
 */
type Weak = [fault: unknown, link: { side?: unknown; status?: unknown; reason?: unknown; not_entered_no_layers?: unknown } | undefined];
export function givenFactApart([, def]: Weak, [, chal]: Weak): boolean {
  const onC = (l: Weak[1], side: Side): boolean =>
    l?.status === 'UNFOOTED_L4' && !l.not_entered_no_layers && (givenFactLack(side, l.reason) !== null || givenFactNeither(side, l.reason));
  return onC(def, 'DEFENDER') !== onC(chal, 'CHALLENGER');
}
export const givenFactReturnLine = (side: Side, id: string, lacks: string): string => (lacks === NO_ROW_QUOTED && rowShownOn(side) ? noAddressLine(side, id) : side === 'DEFENDER' ? defenderGivenFactLine(id, lacks) : challengerGivenFactLine(id, lacks));
export const neitherGroundReturnLine = (side: Side, id: string): string => (side === 'DEFENDER' ? defenderNeitherGroundLine(id) : challengerNeitherGroundLine(id));
