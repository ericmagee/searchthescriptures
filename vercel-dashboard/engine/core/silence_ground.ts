/**
 * A decision whose only ground is that no verse states the point goes back to the judge once, for either side
 * (Wall 18906 B 6; YES of W1 at 18909 C 1 and of W4 at 18911 D 2). The words sent are the page's own sentence.
 * No grade is changed by code, and after the one send-back the sheet stands as given.
 */
import { needsNoLayers } from './answer_check_condition.ts';
import type { LedgerDefect, VerdictLedger } from './verdict_ledger.ts';

export function silenceNotAGroundEnabled(env?: Record<string, string | undefined>): boolean {
  const e = env ?? ((globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env || {});
  return /^(?:1|true|yes|on)$/i.test(String(e.SILENCE_NOT_A_GROUND_ENABLED ?? '').trim());
}

/** Commitment 3 of the judges' page (`POSTURE_PART2`), unchanged. */
export const SILENCE_IS_NO_GROUND =
  '"no verse states it", "the text nowhere narrates it" and "no witness\'s own words state it" are never a ground, for either side.';

const ROW = '(?:rows?|verses?|texts?|lines?|passages?|scriptures?|records?|accounts?|witness(?:es)?|patterns?)';
const TELL = '(?:stat|narrat|say|tell|mention)';
const IS_SILENT = '(?:is|are|was|were|remains?|stays?) (?:(?:(?!hardly|scarcely)\\w+ly|still|altogether|quite) )?silent';
/** A word between the row and its silence that neither denies the silence nor gives it to another. */
const BETWEEN = `(?!(?:not|never|nowhere|cannot|neither|nor|hardly|scarcely|that|who|${TELL}(?:e|es|s)?)\\b)\\w+`;
const SILENT = new RegExp(
  [
    `\\bno (?:\\w+ ){0,3}?${ROW}(?:'s own words)?(?: \\w+){0,3}? ${TELL}(?:e|es|s|ing)?\\b`,
    `\\b${ROW}\\b(?: \\w+){0,4}? (?:${TELL}(?:e|es|s)? no|(?:do|does|did) not (?:\\w+ly )?${TELL}e?|(?:never|nowhere) ${TELL}(?:e|es|s)?)\\b(?! nothing\\b)`,
    '\\b(?:not|never|nowhere) (?:\\w+ly )?(?:stated|narrated|told|mentioned)\\b',
    '\\b(?:is|are|was|were|be|remains?|left|leaves?) (?:\\w+ ){0,4}?unstated\\b',
    // "says nothing", "is silent" (Wall 19674 A), where a row is what says nothing (Wall 19700 A 2).
    `\\b${ROW}\\b(?: ${BETWEEN}){0,4}? (?:${TELL}(?:e|es|s)? nothing(?! (?:less|short|but|other|false|wrong|contrary|more than)\\b))\\b`,
    `\\b${ROW}\\b(?: ${BETWEEN}){0,4}? ${IS_SILENT}\\b`,
  ].join('|'),
  'i',
);
const VERSE = /\b\d+:\d+\b/;
/** Words that only give the grade again. */
const GRADE_AGAIN =
  /\b(?:so|thus|therefore|hence|and|it|this|the|a|is|are|was|link|answer|step|premise|charge|conceded?|misses|missed|fails?|failed|broken|stands?|meets|open|underdetermined|unfooted|spared|narrowed|l4|as|graded?)\b|[\W_]+/gi;

const clausesOf = (text: string): string[] =>
  text.split(/[;:]\s*|\.(?:\s+|$)|,\s+(?=(?:so|thus|therefore|hence|and|but|while|yet|because|since)\b)/i).filter(c => c.replace(GRADE_AGAIN, '') !== '');

/** A verse named only to say that it does not state the point is silence too: "Matthew 1:18 does not narrate his begetting." (Wall 19602 A 2) */
const ONE_VERSE = '(?:\\b[1-3] )?\\b[A-Z][a-z]+(?: of [A-Z][a-z]+)? \\d+:\\d+(?:[-\\u2013]\\d+)?(?:,? (?:and |or |nor )?(?:\\d+:\\d+(?:[-\\u2013]\\d+)?|\\d+(?![\\d:]| [A-Z])))*';
const VERSE_IS_SILENT = new RegExp(`${ONE_VERSE}(?:(?:,? (?:and|or|nor) |, )${ONE_VERSE})*(?= (?:(?:do|does|did) not (?:\\w+ly )?${TELL}|(?:never|nowhere) ${TELL}|(?:\\w+ly )?${TELL}(?:e|es|s)? (?:no|nothing)\\b|${IS_SILENT}\\b))`, 'g');

/** Whether the words given for a decision say nothing but that no verse states the point. */
export function onlyGroundIsSilence(words: Array<string | undefined>): boolean {
  const clauses = words.flatMap(w => clausesOf(String(w || '').replace(VERSE_IS_SILENT, 'the verse')));
  return clauses.length > 0 && clauses.every(c => SILENT.test(c) && !VERSE.test(c));
}

export function decisionsGroundedOnSilence(ledger: VerdictLedger): LedgerDefect[] {
  const id = (x: unknown): string => String(x ?? '').trim().toUpperCase();
  // A link conceded by count has the count for its ground, which the judge answered elsewhere on the sheet.
  const conceded = new Set((ledger.concede_answers || []).filter(a => a.answer === 'AGREE').map(a => id(a.id)));
  const decisions = [
    ...(ledger.links || []).filter(l => !(l.status === 'CONCEDED' && conceded.has(id(l.id)))).map(l => ({ id: l.id, words: [l.reason, l.layers?.l4] })),
    ...(ledger.answer_checks || []).filter(a => a.grade !== 'UNANSWERED').map(a => ({ id: a.id, words: [a.layers?.l4, ...(needsNoLayers('answer_check', a.grade) ? [a.layers?.statement] : [])] })),
    ...(ledger.collisions || []).map(c => ({ id: c.id, words: [c.reason, c.why_not_fit, c.layers?.l4] })),
  ];
  return decisions
    .filter(d => onlyGroundIsSilence(d.words))
    .map(d => ({ item_id: d.id, code: 'SILENCE_IS_THE_ONLY_GROUND' as const, reason: SILENCE_IS_NO_GROUND }));
}
