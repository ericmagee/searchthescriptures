/**
 * Undecided Presses, Final Text (WALL-20020 B-C, WALL-20021 A-B, WALL-19998 Text 7, WALL-20030 B).
 * One switch: `UNDECIDED_PRESSES_FINAL_ENABLED` (OFF where nothing sets it; WORKING_BUILDS sets it when a version is deployed).
 * When OFF, every prompt and validator path stays byte-for-byte identical to the page without them.
 * When ON, refuses to run alongside `JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED`,
 * `JUDGES_NEW_SIGNED_WORDS_ENABLED`, or `BREAK_RULE_SIGNED_WORDS_ENABLED`.
 * No code changes any grade.
 */
import { meetsBesideOpenLine, openGroundIsOnTheAnswer, ownSheetQuestionsOn } from './own_sheet_questions.ts';
import { POSTURE_PART2 as INTAKE_POSTURE_PART2, POSTURE_PROMPT as INTAKE_POSTURE_PROMPT } from '../prompts/intake_prompts.ts';
import { undecidedPressesFinalEnabled } from './undecided_switch.ts';
import { withBrokenLinkAgreement } from './broken_link.ts';
import { breakRowsOn, givenGroundKept, MISS_GROUND_FORM, missGroundOf, type MissGround } from './miss_ground_field.ts';
import { missGroundReturns, missOffItsLink } from './miss_ground_returns.ts';
import {
  missedPressAgreement,
  missedPressFindingLine,
  missedPressFooting,
  missedPressJudgeBase,
  missedPressVetoLine,
  missedPressWordsOnFor,
  openCaseReturns,
} from './missed_press_page.ts';
import { openWordsField, openWordsReturns } from './open_words_page.ts';
import { caseOfGround } from './open_words.ts';
import { challengerMissedPressWordsOn } from './missed_press_words_challenger.ts';
import { defenderMissedPressWordsOn } from './missed_press_words_defender.ts';
import { standsShownAgreement, standsShownFooting } from './stands_shown.ts';
import { withStepWords } from './withdrawn_step.ts';
import { hasValidDecisionLayers, layersNotGiven } from './readers_layers_rule.ts';
import type {
  CanonicalChecklist,
  LedgerCollisionEntry,
  LedgerDefect,
  LedgerSide,
  VerdictLedger,
} from './verdict_ledger.ts';

export {
  assertUndecidedPressesCompatible,
  UNDECIDED_PRESSES_INCOMPATIBLE_SWITCHES,
  UNDECIDED_PRESSES_SWITCH,
  undecidedPressesFinalEnabled,
} from './undecided_switch.ts';

/**
 * Strict exact-once replacement: throws if the old anchor is not found or matches more than once
 * (WALL-20041 B check 1).
 */
export function swapExact(text: string, oldStr: string, newStr: string, label: string): string {
  const parts = text.split(oldStr);
  if (parts.length !== 2) {
    throw new Error(
      `UNDECIDED_PRESSES_FINAL anchor error for ${label}: expected exactly 1 match, found ${parts.length - 1}.`,
    );
  }
  return `${parts[0]}${newStr}${parts[1]}`;
}

/** Strict exact-once insertion right after an anchor sentence. */
export function insertAfterExact(text: string, anchor: string, insertion: string, label: string): string {
  return swapExact(text, anchor, `${anchor}${insertion}`, label);
}

// ============================================================================
// Exact verbatim texts (WALL-20020 B, WALL-20021 A, WALL-19998 Text 7, WALL-20030 B)
// ============================================================================

export const TEXT_1_OLD = 'a link that agrees with all of them stands.';
export const TEXT_1_NEW =
  "a link that agrees with the meaning of every verse pressed there STANDS, also where the other side's link agrees with it: such a press has shown no fault in the link.";

export const TEXT_2_OLD =
  "A collision is UNDERDETERMINED only when, after that weighing, both links agree with every pressed verse's meaning, and I then quote the words of the verse each link agrees with.";
export const TEXT_2_NEW =
  'A collision is UNDERDETERMINED only in two cases: (a) rows laid there, read together, conflict with a step of the link that I name, and after that weighing I cannot rule whether they exclude the link; (b) the answer of the side that holds the link, read whole across its later rounds and without what it withdrew, misses the press, and no rows exclude the link. I lay that ground in its layers. Another reading that leaves the link agreeing with the meaning of every pressed verse is neither case. The method is precept upon precept, line upon line (Isaiah 28:10): where the inference of the link stands on at least two of the lower layers, shown, with the link from each to the inference, it is neither case to ask for more than those layers, for that is to ask for one verse that states the link; under (a) I show how the rows laid there, read together, conflict with the step I name, and under (b) I name the part of the press left unmet by the kept answer. A press with no answer is ruled by Commitment 5.';

export const TEXT_3_PANEL_OLD = 'A break that leaves a laid step unmet is UNDERDETERMINED at most.';
export const TEXT_3_PANEL_NEW =
  'A break that leaves a laid step unmet is no break, and the collision is graded again by Commitment 7.';

export const TEXT_3_RECON_OLD = 'A step left unmet makes the collision UNDERDETERMINED at most.';
export const TEXT_3_RECON_NEW =
  'A step left unmet is no break, and the collision is graded again by Commitment 7.';

export const TEXT_4_OLD = ' (when both readings remain open on the quoted text, grade "UNDERDETERMINED").';
export const TEXT_4_NEW =
  '. Where they do not, weigh each step of the answer laid there. Where the link agrees with the meaning of the pressed verses, read together, the link "STANDS" at that point, also where the other side\'s link agrees with them. The ground is that fit, shown in the layers; a "MEETS" is not the ground by itself. "STANDS" says that this press has shown no fault in the link; it does not say that the link is proved. Grade "UNDERDETERMINED" only in two cases. (a) Rows laid there, read together, conflict with a step of the link that you name, and you cannot rule whether they exclude the link. (b) The answer of the side that holds the link, read whole across its later rounds and without what it withdrew, misses the press, and no rows exclude the link. Another reading that leaves the link agreeing with the meaning of every pressed verse is neither case. A press with no answer is ruled by Commitment 5. Then `reason` begins with OPEN: and names that step, or the part of the press left unmet, and `layers` lay that ground whole, with the link from each lower layer. A Layer 4 step exists only when it stands on at least two of the lower layers, shown, with the link from each to the inference. The method is precept upon precept, line upon line (Isaiah 28:10): one verse alone is no such ground, and that no verse states the link is no such ground either. Where the inference of the link stands on at least two of the lower layers, shown, with the link from each to the inference, the only ground for "UNDERDETERMINED" is case (a), from the rows laid there, read together (the answering side\'s laid rows included), or case (b), from a part of the press that the kept answer leaves unmet (after setting aside anything withdrawn): to ask for more than those layers is to ask for one verse that states the link. For case (a), `layers` show the conflicting words of the laid rows; for case (b), `layers` show the part of the press left unmet. Where the inference so stands, no rows exclude the link, the press was answered, and neither (a) nor (b) holds, the link "STANDS" at that point.';

export const TEXT_5A_PANEL_OLD =
  '-- OPEN: <what the record leaves open> with at least 6 words in a row from each side, and the verse words that leave the point open.';
export const TEXT_5A_PANEL_NEW =
  '-- OPEN: <the step of the link that the rows conflict with, or the part of the press left unmet> with at least 6 words in a row of it, and the verse words that bear on it.';

export const TEXT_5A_INTAKE_OLD =
  'for UNDERDETERMINED, at least 6 words in a row from each side, and the verse words that leave the point open.';
export const TEXT_5A_INTAKE_NEW =
  'for UNDERDETERMINED, at least 6 words in a row of the step of the link that the rows conflict with, or of the part of the press left unmet, and the verse words that bear on it.';

export const TEXT_5B_OLD =
  '"<the KJV words both readings rest on>" -- OPEN: <what the record leaves open> (quoting at least 6 words from each side)';
export const TEXT_5B_NEW =
  '"<the KJV words that bear on the open step or press>" -- OPEN: <the step of the link that the rows conflict with, or the part of the press left unmet> (quoting at least 6 words in a row of it)';

export const TEXT_5C_OLD =
  'Grade UNDERDETERMINED only when the witnesses and the answers, read together, still leave the point open; an answer that names a witness without showing a fit does not leave the point open (md_notes_rulings 419).';
export const TEXT_5C_NEW =
  'Grade UNDERDETERMINED only in the two cases of Commitment 7; an answer that names a witness without showing a fit does not meet the press, and does not save the link from a break that the rows show (md_notes_rulings 419).';

export const TEXT_6A_OLD =
  "a collision is UNDERDETERMINED only when, after that weighing across all four layers, both links agree with every pressed verse's meaning; and when they do, Commitment 7 requires UNDERDETERMINED, not LINK BROKEN.";
export const TEXT_6A_NEW =
  "a link that agrees with the meaning of every pressed verse STANDS there, also where the other side's link agrees with it, and a collision is UNDERDETERMINED only in the two cases of Commitment 7.";

export const TEXT_6B_1_OLD = 'DISAGREE with RIGHT: UNDERDETERMINED when a LINK BROKEN or FORCED grade';
export const TEXT_6B_1_NEW =
  'DISAGREE with RIGHT: STANDS or RIGHT: UNDERDETERMINED, whichever Commitment 7 gives, when a LINK BROKEN or FORCED grade';

export const TEXT_6B_2_OLD =
  "or strictly when, after weighing each verse's own layers across all four layers, BOTH links agree with every pressed verse's meaning (Commitment 7);";
export const TEXT_6B_2_NEW = 'or when the link agrees with the meaning of every pressed verse, read together;';

export const TEXT_6C_OLD = '-- OPEN: <what the record leaves open> (quoting at least 6 words from each side)';
export const TEXT_6C_NEW =
  '-- OPEN: <the step of the link that the rows conflict with, or the part of the press left unmet> (quoting at least 6 words in a row of it)';

export const TEXT_6D_OLD =
  '(never write "does not establish", "leaves room", "without showing", "do not break", "both readings remain possible", or "none follows")';
export const TEXT_6D_NEW =
  '(never write "no verse states it", "the text nowhere narrates it" or "none follows"; and on a line that breaks a link never "does not establish", "leaves room", "without showing", "do not break" or "both readings remain possible")';

export const TEXT_7_INSERT =
  'An answer that only repeats the pressed words, or says that both stand or hold together, grades "MISSES" where it leaves unanswered the point or operative half of the verse that the press rests on, or where the step its link needs there was withdrawn and no chain for that step was laid in its place. A step is shown by the chain of verses laid for it, read together with their layers; no one verse is asked to state it.';

export const TEXT_7_JUDGE_ANCHOR = 'grade "MISSES" -- never "MEETS".';
export const TEXT_7_ENFORCER_ANCHOR = 'is a misreading and NEVER a failed link.';

export const TEXT_8_JUDGE_OLD = 'is "UNDERDETERMINED", not a break';
export const TEXT_8_ENFORCER_OLD = 'is `UNDERDETERMINED`, not a break';
export const TEXT_8_NEW = 'is not a break';

export const TEXT_9_PLAIN_ANCHOR =
  '"why_not_fit":"...","layers":{"l1":"Book Ch:V \\"exact KJV\\"","l2":"...","l3":"...","l4":"..."}}]';
export const TEXT_9_PLAIN_ADD =
  ',{"id":"P3","def_link":"D2","chal_link":null,"verse":"Book Ch:V","grade":"STANDS","reason":"...","layers":{"l1":"Book Ch:V \\"exact KJV\\"","l2":"...","l3":"...","l4":"..."}}]';

export const TEXT_9_LAYERS_ANCHOR =
  '"quoted_answer":"verbatim substring from answer block","why_not_fit":"..."}]';
export const TEXT_9_LAYERS_ADD =
  ',{"id":"P3","def_link":"D2","chal_link":null,"verse":"Book Ch:V","layers":{"l1":"Book Ch:V \\"exact KJV\\"","l2":"... or NOT LAID","l3":"...","links":{"l1":"...","l2":"...","l3":"..."},"l4":"..."},"grade":"STANDS","reason":"..."}]';

export const TEXT_11_OLD = 'what in that layer leaves the link open';
export const TEXT_11_NEW = 'what in that layer the step conflicts with, or what of the press the answer leaves unmet';

export const TEXT_12A_OLD =
  'OVERSIGHT APPROVE [L4] uses barred "both-readings" or restatement prose that fails to prove the override grade; prove the override grade directly from [L1]-[L3]';
export const TEXT_12A_NEW =
  'OVERSIGHT APPROVE [L4] on a link-breaking override uses barred "both-readings" or restatement prose that fails to prove the break; prove the break directly from [L1]-[L3]';

export const TEXT_12B_OLD =
  'On OVERSIGHT APPROVE, [L4] also may not use "does not exclude/force/settle", "leaves open", or "both readings".';
export const TEXT_12B_NEW =
  'On OVERSIGHT APPROVE of a link-breaking override, [L4] also may not use "does not exclude/force/settle", "leaves open", or "both readings".';

export const TEXT_12C_OLD_PREFIX =
  'Where your OVERSIGHT APPROVE [L4] used barred "both-readings" or restatement prose (e.g., "does not exclude/force/settle", "leaves open", "both readings") that fails to reach the override grade, either prove the override grade directly from [L1]-[L3]';
export const TEXT_12C_NEW_PREFIX =
  'Where your OVERSIGHT APPROVE [L4] on a link-breaking override used barred "both-readings" or restatement prose (e.g., "does not exclude/force/settle", "leaves open", "both readings") that fails to prove the break, either prove the break directly from [L1]-[L3]';

// ============================================================================
// Prompt transformers (byte-identical when switch is OFF; strict throw on missing anchor when ON)
// ============================================================================

/** A veto on an undecided press goes to its judge (Wall 20487 item 2). Words of AG, Wall 20504, three sentences. */
export const TEXT_13_OLD =
  'Keep "VETO" for an ungrounded adverse grade ("CONCEDED", "UNFOOTED_L4", "MISSES", or "*_LINK_BROKEN").';
export const TEXT_13_NEW =
  'Keep "VETO" for an ungrounded adverse or undecided grade ("CONCEDED", "UNFOOTED_L4", "MISSES", "UNDERDETERMINED", or "*_LINK_BROKEN").';
export const TEXT_14_FINDING_LINE =
  'On a collision, grade by Commitment 7 ("STANDS", "UNDERDETERMINED", "DEFENDER_LINK_BROKEN", or "CHALLENGER_LINK_BROKEN"); keep `pressed_verse`, `quoted_answer`, and `why_not_fit` null unless your grade is a break, and where you give "UNDERDETERMINED", begin `words` with OPEN: naming the conflicting step of the link or the part of the press left unmet.';

export function applyUndecidedToOversightVetoLine(line: string): string {
  return undecidedPressesFinalEnabled() ? missedPressVetoLine(line.replace(TEXT_13_OLD, TEXT_13_NEW)) : line;
}
/** The line for a finding on a press; none where the findings hold no press. */
export function undecidedFindingLines(findings: ReadonlyArray<{ kind: string }>): string[] {
  return undecidedPressesFinalEnabled() && findings.some(f => f.kind === 'collision') ? [missedPressFindingLine(TEXT_14_FINDING_LINE)] : [];
}

export function applyUndecidedToPanelPostureText(text: string, label: string): string {
  if (!undecidedPressesFinalEnabled()) return text;
  let out = swapExact(text, TEXT_1_OLD, TEXT_1_NEW, `${label}:Text1`);
  out = swapExact(out, TEXT_2_OLD, TEXT_2_NEW, `${label}:Text2`);
  out = swapExact(out, TEXT_3_PANEL_OLD, TEXT_3_PANEL_NEW, `${label}:Text3`);
  out = swapExact(out, TEXT_5A_PANEL_OLD, TEXT_5A_PANEL_NEW, `${label}:Text5a`);
  return standsShownAgreement(withBrokenLinkAgreement(missedPressAgreement(out, label)));
}

export function applyUndecidedToIntakePostureText(text: string, label: string): string {
  if (!undecidedPressesFinalEnabled()) return text;
  let out = swapExact(text, TEXT_1_OLD, TEXT_1_NEW, `${label}:Text1`);
  out = swapExact(out, TEXT_2_OLD, TEXT_2_NEW, `${label}:Text2`);
  out = swapExact(out, TEXT_5A_INTAKE_OLD, TEXT_5A_INTAKE_NEW, `${label}:Text5a-intake`);
  return standsShownAgreement(withBrokenLinkAgreement(missedPressAgreement(out, label)));
}

export function getEffectiveIntakePosturePart2(): string {
  return applyUndecidedToIntakePostureText(withStepWords(INTAKE_POSTURE_PART2, 'the older signed text', 1, 2), 'intake_prompts.POSTURE_PART2');
}

export function getEffectiveIntakePosturePrompt(): string {
  return applyUndecidedToIntakePostureText(withStepWords(INTAKE_POSTURE_PROMPT, 'the older signed page', 1, 2), 'intake_prompts.POSTURE_PROMPT');
}

export function applyUndecidedToPanelJudgeSysBase(text: string): string {
  if (!undecidedPressesFinalEnabled()) return text;
  let out = swapExact(text, TEXT_3_PANEL_OLD, TEXT_3_PANEL_NEW, 'PANEL_JUDGE_SYS_BASE:Text3');
  out = swapExact(out, TEXT_5B_OLD, TEXT_5B_NEW, 'PANEL_JUDGE_SYS_BASE:Text5b');
  out = swapExact(out, TEXT_5C_OLD, TEXT_5C_NEW, 'PANEL_JUDGE_SYS_BASE:Text5c');
  return missedPressJudgeBase(out);
}

export function applyUndecidedToReconShownWords(text: string): string {
  if (!undecidedPressesFinalEnabled()) return text;
  return swapExact(text, TEXT_3_RECON_OLD, TEXT_3_RECON_NEW, 'recon_shown.RECON_SHOWN_WORDS:Text3');
}

export function applyUndecidedToFootingRule(text: string): string {
  if (!undecidedPressesFinalEnabled()) return text;
  return standsShownFooting(missedPressFooting(swapExact(text, TEXT_4_OLD, TEXT_4_NEW, 'WAVE_BJ_L4_FOOTING_AND_EXCLUSION_RULE:Text4')));
}

export function applyUndecidedToJudgeEnforcerRules(text: string): string {
  if (!undecidedPressesFinalEnabled()) return text;
  let out = swapExact(text, TEXT_6A_OLD, TEXT_6A_NEW, 'JUDGE_ENFORCER_RULES:Text6a');
  out = swapExact(out, TEXT_6B_1_OLD, TEXT_6B_1_NEW, 'JUDGE_ENFORCER_RULES:Text6b-1');
  out = swapExact(out, TEXT_6B_2_OLD, TEXT_6B_2_NEW, 'JUDGE_ENFORCER_RULES:Text6b-2');
  out = swapExact(out, TEXT_6C_OLD, TEXT_6C_NEW, 'JUDGE_ENFORCER_RULES:Text6c');
  out = swapExact(out, TEXT_6D_OLD, TEXT_6D_NEW, 'JUDGE_ENFORCER_RULES:Text6d');
  return out;
}

export function applyUndecidedToJudgeHalfAnswerRule(text: string): string {
  if (!undecidedPressesFinalEnabled()) return text;
  return insertAfterExact(text, TEXT_7_JUDGE_ANCHOR, ` ${TEXT_7_INSERT}`, 'judge_HALF_ANSWER_RULE:Text7');
}

export function applyUndecidedToEnforcerHalfAnswerRule(text: string): string {
  if (!undecidedPressesFinalEnabled()) return text;
  return insertAfterExact(text, TEXT_7_ENFORCER_ANCHOR, ` ${TEXT_7_INSERT}`, 'central_enforcer_HALF_ANSWER_RULE:Text7');
}

export function applyUndecidedToTextualBreaksOnly(text: string, tick: '"' | '`'): string {
  if (!undecidedPressesFinalEnabled()) return text;
  return swapExact(
    text,
    tick === '"' ? TEXT_8_JUDGE_OLD : TEXT_8_ENFORCER_OLD,
    TEXT_8_NEW,
    tick === '"' ? 'judge_TEXTUAL_BREAKS_ONLY:Text8' : 'central_enforcer_TEXTUAL_BREAKS_ONLY:Text8',
  );
}

export function applyUndecidedToLedgerJsonFields(text: string, withLayers: boolean): string {
  if (!undecidedPressesFinalEnabled()) return text;
  if (withLayers) {
    return swapExact(
      text,
      TEXT_9_LAYERS_ANCHOR,
      `${TEXT_9_LAYERS_ANCHOR.slice(0, -1)}${TEXT_9_LAYERS_ADD}`,
      'WAVE_BJ_LEDGER_JSON_FIELDS_WITH_LAYERS:Text9',
    );
  }
  return swapExact(
    text,
    TEXT_9_PLAIN_ANCHOR,
    `${TEXT_9_PLAIN_ANCHOR.slice(0, -1)}${TEXT_9_PLAIN_ADD}`,
    'WAVE_BJ_LEDGER_JSON_FIELDS:Text9',
  );
}

export function applyUndecidedToTempLayerPrompt(text: string): string {
  if (!undecidedPressesFinalEnabled()) return text;
  return swapExact(text, TEXT_11_OLD, TEXT_11_NEW, 'buildTempLayerStatementPrompt:Text11');
}

export function applyUndecidedToOversightUserPrompt(text: string): string {
  if (!undecidedPressesFinalEnabled()) return text;
  return swapExact(text, TEXT_12B_OLD, TEXT_12B_NEW, 'runErgoOversightGate.userPrompt:Text12b');
}

export function applyUndecidedToOversightRetryPrompt(text: string): string {
  if (!undecidedPressesFinalEnabled()) return text;
  if (!text.includes(TEXT_12C_OLD_PREFIX)) return text;
  return swapExact(text, TEXT_12C_OLD_PREFIX, TEXT_12C_NEW_PREFIX, 'runErgoOversightGate.retryUserPrompt:Text12c');
}

// ============================================================================
// Text 10 (WALL-19998 Text 7 (a) and (b)): the return, ONCE, for that press alone,
// judge and Central Enforcer. NO CODE CHANGES A GRADE.
// ============================================================================

export function formatText10CaseA(collisionId: string, verse: string): string {
  return `COLLISION ${collisionId}: you graded the answer at ${verse} "MEETS" and left the collision "UNDERDETERMINED", and no ground against the link is laid. Grade this collision again by Commitment 7, the same grade or another, with its layers. This return asks for no particular grade.`;
}

export function formatText10CaseB(collisionId: string): string {
  return `COLLISION ${collisionId}: \`reason\` says what is left open, and its \`layers\` are not whole. Lay them, or grade again by Commitment 7. This return asks for no particular grade.`;
}

const normRef = (v: unknown): string =>
  String(v || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');

/**
 * Checks whether a collision's `reason` begins with `OPEN:` followed by non-empty ground text.
 */
export function hasOpenGroundInReason(reason: unknown, side: LedgerSide | null = null): boolean {
  const s = String(reason || '').trim();
  const m = s.match(/^OPEN\s*:\s*(.+)$/is);
  // Where a ground names its case, the name alone is no ground.
  const ground = missedPressWordsOnFor(side) ? m?.[1].replace(/^\([ab]\)\s*/i, '') : m?.[1];
  return Boolean(ground && ground.trim().length >= 3);
}

/**
 * Checks whether a collision's `layers` (and `links` when required) are whole.
 * Does not judge scriptural truth or alter any grade.
 */
export function hasWholeCollisionLayers(
  layers: unknown,
  requireLinks: boolean,
): boolean {
  if (requireLinks) return hasValidDecisionLayers(layers, false);
  if (!layers || typeof layers !== 'object' || Array.isArray(layers)) return false;
  if (layersNotGiven(layers).length > 0) return false;
  const l = layers as Record<string, unknown>;
  const nonEmpty = (v: unknown) =>
    typeof v === 'string' && v.trim().length > 0 && !/^(?:none|n\/a|not laid|\.\.\.)$/i.test(v.trim());
  const lowerCount = (['l1', 'l2', 'l3'] as const).filter(k => nonEmpty(l[k])).length;
  return lowerCount >= 2 && nonEmpty(l.l4);
}

export function collisionSideForCheck(
  col: { id?: string; def_link?: string | null; chal_link?: string | null; target_side?: LedgerSide | null },
  checklist?: CanonicalChecklist | null,
): LedgerSide | null {
  if (col.target_side === 'DEFENDER' || col.target_side === 'CHALLENGER') return col.target_side;
  if (col.def_link && !col.chal_link) return 'DEFENDER';
  if (col.chal_link && !col.def_link) return 'CHALLENGER';
  const id = String(col.id || '').trim().toUpperCase();
  const cl = checklist?.collisions?.find(c => String(c.id || '').trim().toUpperCase() === id) as
    | (NonNullable<CanonicalChecklist['collisions']>[number] & { target_side?: LedgerSide | null })
    | undefined;
  if (cl?.target_side === 'DEFENDER' || cl?.target_side === 'CHALLENGER') return cl.target_side;
  if (cl?.def_link && !cl?.chal_link) return 'DEFENDER';
  if (cl?.chal_link && !cl?.def_link) return 'CHALLENGER';
  return null;
}

export function collisionVersesForCheck(
  col: { id?: string; verse?: string | null; pressed_verse?: string | null; verses?: string[] | null },
  checklist?: CanonicalChecklist | null,
): string[] {
  const id = String(col.id || '').trim().toUpperCase();
  const cl = checklist?.collisions?.find(c => String(c.id || '').trim().toUpperCase() === id) as
    | (NonNullable<CanonicalChecklist['collisions']>[number] & { verses?: string[] | null })
    | undefined;
  const raw: string[] = [];
  if (Array.isArray(cl?.verses)) {
    for (const v of cl.verses) {
      if (String(v || '').trim()) raw.push(String(v).trim());
    }
  }
  if (Array.isArray(col.verses)) {
    for (const v of col.verses) {
      if (String(v || '').trim()) raw.push(String(v).trim());
    }
  }
  for (const fallback of [cl?.verse, col.verse, col.pressed_verse]) {
    if (String(fallback || '').trim()) raw.push(String(fallback).trim());
  }
  const seen = new Set<string>();
  const out: string[] = [];
  for (const v of raw) {
    const k = normRef(v);
    if (!k || seen.has(k)) continue;
    seen.add(k);
    out.push(v);
  }
  return out;
}

function recordGradeMap(map: Map<string, Set<string>>, key: string, grade: string): void {
  let set = map.get(key);
  if (!set) {
    set = new Set<string>();
    map.set(key, set);
  }
  set.add(grade);
}

/**
 * Returns true ONLY when every pressed verse attached to a collision is graded `MEETS`
 * (zero `MISSES`, `UNANSWERED`, `UNREADABLE`, or missing expected pressed-verse grades).
 */
function allCollisionAnswersMeet(
  verses: string[],
  side: LedgerSide | null,
  gradesBySideVerse: Map<string, Set<string>>,
  gradesByVerse: Map<string, Set<string>>,
  expectedBySideVerse: Set<string>,
): boolean {
  if (verses.length === 0) return false;
  let meetsCount = 0;
  for (const v of verses) {
    const vNorm = normRef(v);
    if (!vNorm) continue;
    const grades = side ? gradesBySideVerse.get(`${side}|${vNorm}`) : gradesByVerse.get(vNorm);
    if (grades && grades.size > 0) {
      for (const g of grades) {
        if (g !== 'MEETS') return false;
      }
      meetsCount++;
    } else if (side && expectedBySideVerse.has(`${side}|${vNorm}`)) {
      return false;
    }
  }
  return meetsCount > 0;
}

export interface UndecidedReturnItem {
  id: string;
  verse: string;
  caseKind: 'a' | 'b';
  line: string;
  /** The answer checks that this return also asks for. */
  checks?: string[];
}

/** Under (b) the "MISSES" on the link is the case, on any of its verses, so a "MEETS" at this one stands beside it without fault. */
const caseBHasItsRule = (side: LedgerSide | null): boolean => (side === 'DEFENDER' ? defenderMissedPressWordsOn() : side === 'CHALLENGER' && challengerMissedPressWordsOn());

/**
 * Judge Text 10 check (WALL-19998 Text 7 (a)-(b)):
 * Finds any UNDERDETERMINED collision that qualifies for the ONE targeted return:
 *   (a) all answers at the collision's pressed verse(s) are graded `MEETS` and collision `<id>`
 *       is `UNDERDETERMINED` with no `OPEN:` ground;
 *   (b) collision `<id>` is `UNDERDETERMINED`, `reason` begins with `OPEN:`, and `layers` (or `links` when required) are not whole.
 * Returns `LedgerDefect[]` with code `UNDECIDED_PRESSES_RETURN`. Never mutates any grade.
 */
export function findUndecidedPressesJudgeDefects(
  ledger: VerdictLedger,
  checklist: CanonicalChecklist | null | undefined,
  requireLinks: boolean,
  rounds?: Record<string, string | null | undefined> | null,
): LedgerDefect[] {
  if (!undecidedPressesFinalEnabled()) return [];
  const gradesBySideVerse = new Map<string, Set<string>>();
  const gradesByVerse = new Map<string, Set<string>>();
  const expectedBySideVerse = new Set<string>();
  for (const pv of checklist?.pressed_verses || []) {
    const vNorm = normRef(pv.verse);
    if (vNorm && pv.side) expectedBySideVerse.add(`${pv.side}|${vNorm}`);
  }
  for (const ac of ledger.answer_checks || []) {
    const grade = String(ac.grade || '').trim().toUpperCase();
    const v = normRef(ac.verse);
    if (!v || !grade) continue;
    recordGradeMap(gradesByVerse, v, grade);
    if (ac.side) recordGradeMap(gradesBySideVerse, `${ac.side}|${v}`, grade);
  }

  const out: LedgerDefect[] = [];
  const ownQuestions: LedgerDefect[] = [];
  for (const c of ledger.collisions || []) {
    if (String(c.grade || '').trim().toUpperCase() !== 'UNDERDETERMINED') continue;
    const id = String(c.id || '').trim().toUpperCase();
    if (!id) continue;
    const verses = collisionVersesForCheck(c, checklist);
    const verseLabel = verses.join(', ');
    const side = collisionSideForCheck(c, checklist);
    const answerMeets = allCollisionAnswersMeet(
      verses,
      side,
      gradesBySideVerse,
      gradesByVerse,
      expectedBySideVerse,
    );
    const hasOpen = hasOpenGroundInReason(c.reason, side);
    const wholeLayers = hasWholeCollisionLayers(c.layers, requireLinks);

    if (hasOpen) {
      if (!wholeLayers) {
        const line = formatText10CaseB(id);
        out.push({
          item_id: id,
          code: 'UNDECIDED_PRESSES_RETURN',
          reason: line,
          send_line: line,
        });
      } else if (answerMeets && ownSheetQuestionsOn(side) && !(caseOfGround(String(c.reason)) === 'b' && caseBHasItsRule(side)) && openGroundIsOnTheAnswer(c.reason)) {
        const at = new Set(verses.map(normRef));
        const checks = (ledger.answer_checks || [])
          .filter(ac => at.has(normRef(ac.verse)) && (!side || ac.side === side))
          .map(ac => ({ id: String(ac.id || '').trim().toUpperCase(), line: String(ac.layers?.statement || ac.quoted_answer || ac.layers?.l4 || 'MEETS') }));
        const line = meetsBesideOpenLine({ collision: id, verse: verseLabel || id, checks, reason: String(c.reason || '') });
        ownQuestions.push({ item_id: id, code: 'UNDECIDED_PRESSES_RETURN', reason: line, send_line: line });
      }
    } else if (answerMeets) {
      const line = formatText10CaseA(id, verseLabel || id);
      out.push({
        item_id: id,
        code: 'UNDECIDED_PRESSES_RETURN',
        reason: line,
        send_line: line,
      });
    }
  }
  // One return for one press: a ground that is not whole is asked for before its case is.
  // A check that is not entered fails no link, so it is no case (b) either.
  const byId = new Map((ledger.answer_checks || []).filter(a => !a.not_entered_no_layers && !missOffItsLink(a)).map(a => [String(a.id || '').trim().toUpperCase(), String(a.grade || '')]));
  const cases = openCaseReturns(
    (ledger.collisions || []).map(c => ({ id: c.id, grade: c.grade, reason: c.reason, side: collisionSideForCheck(c, checklist) })),
    byId,
    checklist,
  );
  for (const c of cases) {
    if (!out.some(d => d.item_id === c.id)) out.push({ item_id: c.id, code: 'OPEN_CASE_RETURN', reason: c.line, send_line: c.line });
  }
  // Where the return on the case asks already, it stands alone.
  for (const q of ownQuestions) if (!out.some(d => d.item_id === q.item_id)) out.push(q);
  // The words left open are asked for in the same return: beside what is asked of that press already, or alone.
  for (const w of openWordsReturns((ledger.collisions || []).map(c => ({ ...c, side: collisionSideForCheck(c, checklist) })), rounds)) {
    const asked = out.find(d => d.item_id === w.id);
    if (asked) asked.reason = asked.send_line = `${asked.send_line} ${w.line}`;
    else out.push({ item_id: w.id, code: 'OPEN_WORDS_RETURN', reason: w.line, send_line: w.line });
  }
  return out;
}

export function isUndecidedPressesReturnDefect(d: LedgerDefect): boolean {
  return d.code === 'UNDECIDED_PRESSES_RETURN' || d.code === 'BREAK_NOT_SHOWN_RETURN' || d.code === 'FOOTING_NOT_SHOWN_RETURN' || isOpenCaseReturnDefect(d);
}
/** A break not shown is asked for once too, but a later change that itself brings such a break in is refused, so it is not named here. The return on the case of an open press, or on the words it leaves open (core/open_words_page.ts), or on the ground of a "MISSES" (core/missed_press_page.ts, core/miss_ground_returns.ts), or on the grounds a link that "STANDS" passes (core/stands_grounds.ts). */
export function isOpenCaseReturnDefect(d: LedgerDefect): boolean {
  return d.code === 'OPEN_CASE_RETURN' || d.code === 'OPEN_WORDS_RETURN' || d.code === 'MISS_GROUND_RETURN' || d.code === 'STANDS_GROUNDS_RETURN' || d.code === 'STANDS_REASON_RETURN' || d.code === 'GRANT_FOOTING_RETURN';
}

/**
 * Central Enforcer Text 10 check (WALL-19998 Text 7 (a)-(b)):
 * Inspects raw Central Enforcer `items[]` for UNDERDETERMINED collisions qualifying for the ONE return.
 */
export function findUndecidedPressesEnforcerReturns(
  rawItems: unknown,
  checklist: CanonicalChecklist | null | undefined,
  requireLinks: boolean,
  rounds?: Record<string, string | null | undefined> | null,
): UndecidedReturnItem[] {
  if (!undecidedPressesFinalEnabled() || !Array.isArray(rawItems)) return [];
  const pvById = new Map<string, { side: LedgerSide; verse: string }>();
  const expectedBySideVerse = new Set<string>();
  for (const pv of checklist?.pressed_verses || []) {
    pvById.set(String(pv.id || '').trim().toUpperCase(), { side: pv.side, verse: pv.verse });
    const vNorm = normRef(pv.verse);
    if (vNorm && pv.side) expectedBySideVerse.add(`${pv.side}|${vNorm}`);
  }
  const gradesBySideVerse = new Map<string, Set<string>>();
  const gradesByVerse = new Map<string, Set<string>>();
  for (const raw of rawItems) {
    if (!raw || typeof raw !== 'object') continue;
    const o = raw as Record<string, unknown>;
    const id = String(o.id || '').trim().toUpperCase();
    const kind = String(o.kind || '').trim().toLowerCase();
    const grade = String(o.grade || '').trim().toUpperCase();
    if ((kind === 'answer_check' || /^V\d+$/i.test(id)) && grade) {
      const pv = pvById.get(id);
      const verse = String(pv?.verse || o.verse || '').trim();
      const vNorm = normRef(verse);
      const rawSide = String(pv?.side || o.side || '').trim().toUpperCase();
      const side: LedgerSide | null = rawSide === 'DEFENDER' || rawSide === 'CHALLENGER' ? rawSide : null;
      if (vNorm) {
        recordGradeMap(gradesByVerse, vNorm, grade);
        if (side) recordGradeMap(gradesBySideVerse, `${side}|${vNorm}`, grade);
      }
    }
  }

  const out: UndecidedReturnItem[] = [];
  for (const raw of rawItems) {
    if (!raw || typeof raw !== 'object') continue;
    const o = raw as Record<string, unknown>;
    const id = String(o.id || '').trim().toUpperCase();
    const kind = String(o.kind || '').trim().toLowerCase();
    const grade = String(o.grade || '').trim().toUpperCase();
    if (!(kind === 'collision' || /^P\d+$/i.test(id)) || grade !== 'UNDERDETERMINED') continue;
    const verses = collisionVersesForCheck(
      {
        id,
        verse: typeof o.verse === 'string' ? o.verse : null,
        pressed_verse: typeof o.pressed_verse === 'string' ? o.pressed_verse : null,
        verses: Array.isArray(o.verses) ? (o.verses as string[]) : null,
      },
      checklist,
    );
    const verseLabel = verses.join(', ');
    const side = collisionSideForCheck({ id }, checklist);
    const answerMeets = allCollisionAnswersMeet(
      verses,
      side,
      gradesBySideVerse,
      gradesByVerse,
      expectedBySideVerse,
    );
    const reasonText = String(o.reason || o.statement || '').trim();
    const hasOpen = hasOpenGroundInReason(reasonText, side);
    const wholeLayers = hasWholeCollisionLayers(o.layers, requireLinks);

    if (hasOpen) {
      if (!wholeLayers) {
        out.push({ id, verse: verseLabel || id, caseKind: 'b', line: formatText10CaseB(id) });
      }
    } else if (answerMeets) {
      out.push({ id, verse: verseLabel || id, caseKind: 'a', line: formatText10CaseA(id, verseLabel || id) });
    }
  }
  const rows = rawItems.filter((x): x is Record<string, unknown> => Boolean(x) && typeof x === 'object');
  const idOf = (o: Record<string, unknown>): string => String(o.id || '').trim().toUpperCase();
  const offLink = (o: Record<string, unknown>): boolean =>
    missOffItsLink({ side: pvById.get(idOf(o))?.side ?? null, grade: String(o.grade || '').trim().toUpperCase(), layers: { miss_ground: missGroundOf(o) } });
  const cases = openCaseReturns(
    rows.filter(o => /^P\d+$/.test(idOf(o))).map(o => ({ id: idOf(o), grade: o.grade, reason: o.reason || o.statement, side: collisionSideForCheck({ id: idOf(o) }, checklist) })),
    new Map(rows.filter(o => /^V\d+$/.test(idOf(o)) && !o.not_entered_no_layers && !offLink(o)).map(o => [idOf(o), String(o.grade || '')])),
    checklist,
  );
  for (const c of cases) {
    if (!out.some(x => x.id === c.id)) out.push({ id: c.id, verse: c.id, caseKind: 'b', line: c.line, checks: c.checks });
  }
  const presses = rows.filter(o => /^P\d+$/.test(idOf(o))).map(o => ({ id: idOf(o), grade: o.grade, reason: o.reason || o.statement, layers: o.layers, side: collisionSideForCheck({ id: idOf(o) }, checklist) }));
  for (const w of openWordsReturns(presses, rounds)) {
    const asked = out.find(x => x.id === w.id);
    if (asked) asked.line = `${asked.line} ${w.line}`;
    else out.push({ id: w.id, verse: w.id, caseKind: 'b', line: w.line });
  }
  const given = rows.flatMap(o => {
    const pv = pvById.get(idOf(o));
    const miss_ground = missGroundOf(o);
    return pv && !o.not_entered_no_layers ? [{ id: idOf(o), side: pv.side, verse: pv.verse, grade: String(o.grade || '').trim().toUpperCase() as 'MISSES', layers: miss_ground ? { miss_ground } : {} }] : [];
  });
  for (const m of rounds ? missGroundReturns(given, checklist, rounds, (a, b) => normRef(a) === normRef(b)) : []) {
    out.push({ id: m.id, verse: m.verse, caseKind: 'b', line: m.line });
  }
  return out;
}

/** The same return where a "MISSES" without its ground is among the items asked for. */
function buildReturnWithMisses(presses: UndecidedReturnItem[], misses: UndecidedReturnItem[], layersShape: string, pressLayers: string): string {
  const again = [...new Set(presses.flatMap(x => x.checks || []))].filter(id => !misses.some(m => m.id === id));
  const check = `{"id":"${misses[0].id}","kind":"answer_check","grade":"MEETS|MISSES|UNANSWERED",${MISS_GROUND_FORM},"layers":${layersShape},"reason":"..."}`;
  return [
    [...presses, ...misses].map(x => x.line).join('\n'),
    '',
    `Return STRICT JSON holding ONLY these item(s) (${[...presses, ...misses].map(x => x.id).join(', ')})${again.length > 0 ? ` and the answer check(s) among ${again.join(', ')} that you grade again` : ''} and nothing else:`,
    `{"items":[${presses.length > 0 ? `{"id":"${presses[0].id}","kind":"collision","grade":"...","layers":${pressLayers},"reason":"..."},` : ''}${check}]}`,
    'Your other items stay as given. Do not repeat them or change them.',
  ].join('\n');
}

/**
 * Builds the Central Enforcer targeted ONE-TIME Text 10 return prompt asking ONLY for the flagged
 * collision press(es). Never names a target grade.
 */
export function buildCentralEnforcerUndecidedReturnPrompt(
  items: UndecidedReturnItem[],
  requireLinks: boolean,
): string {
  const layersShape = requireLinks
    ? '{"l1":"...","l2":"... or NOT LAID","l3":"...","links":{"l1":"...","l2":"...","l3":"..."},"l4":"..."}'
    : '{"l1":"...","l2":"... or NOT LAID","l3":"...","l4":"..."}';
  const pressLayers = layersShape.replace('{', () => `{${openWordsField()}`);
  const presses = items.filter(x => !/^V\d+$/.test(x.id));
  const misses = items.filter(x => /^V\d+$/.test(x.id));
  if (misses.length > 0) return buildReturnWithMisses(presses, misses, layersShape, pressLayers);
  const ids = items.map(x => x.id).join(', ');
  const checks = [...new Set(items.flatMap(x => x.checks || []))];
  return [
    items.map(x => x.line).join('\n'),
    '',
    `Return STRICT JSON holding ONLY these collision item(s) (${ids})${checks.length > 0 ? ` and the answer check(s) among ${checks.join(', ')} that you grade again` : ''} and nothing else:`,
    `{"items":[{"id":"${items[0]?.id || 'P1'}","kind":"collision","grade":"...","layers":${pressLayers},"reason":"..."}${
      checks.length > 0 ? `,{"id":"${checks[0]}","kind":"answer_check","grade":"MEETS|MISSES|UNANSWERED","layers":${layersShape},"reason":"..."}` : ''
    }]}`,
    'Your other items stay as given. Do not repeat them or change them.',
  ].join('\n');
}

const VALID_CHECK_GRADES = new Set<string>(['MEETS', 'MISSES', 'UNANSWERED']);
const VALID_COLLISION_GRADES = new Set<string>([
  'STANDS',
  'UNDERDETERMINED',
  'DEFENDER_LINK_BROKEN',
  'CHALLENGER_LINK_BROKEN',
]);

/**
 * Merges a Central Enforcer Text 10 return reply onto `rawItems` for ONLY the asked collision IDs.
 * Accepts ONLY the four valid collision grades of the form (`STANDS`, `UNDERDETERMINED`,
 * `DEFENDER_LINK_BROKEN`, `CHALLENGER_LINK_BROKEN`); any other word leaves the item untouched.
 * Never alters any untouched item and never overwrites a grade if the reply is missing or unreadable.
 */
export function mergeCentralEnforcerUndecidedReturn(
  rawItems: unknown[],
  replyObj: Record<string, unknown> | null,
  askedIds: string[],
): { items: unknown[]; updatedIds: string[] } {
  if (!replyObj || !Array.isArray(replyObj.items) || askedIds.length === 0) {
    return { items: rawItems, updatedIds: [] };
  }
  const wanted = new Set(askedIds.map(s => s.trim().toUpperCase()));
  const byId = new Map<string, Record<string, unknown>>();
  for (const r of replyObj.items) {
    if (!r || typeof r !== 'object') continue;
    const o = r as Record<string, unknown>;
    const id = String(o.id || '').trim().toUpperCase();
    const grade = String(o.grade || '').trim().toUpperCase();
    const isCheck = /^V\d+$/.test(id);
    if (!id || !wanted.has(id) || !(isCheck ? VALID_CHECK_GRADES : VALID_COLLISION_GRADES).has(grade)) continue;
    byId.set(id, { ...o, id, kind: isCheck ? 'answer_check' : 'collision', grade });
  }
  if (byId.size === 0) return { items: rawItems, updatedIds: [] };
  const updatedIds: string[] = [];
  const merged = rawItems.map(raw => {
    if (!raw || typeof raw !== 'object') return raw;
    const o = raw as Record<string, unknown>;
    const id = String(o.id || '').trim().toUpperCase();
    const rep = byId.get(id);
    if (!rep) return raw;
    updatedIds.push(id);
    // The ground of a "MISSES", and the rows of a break, belong to the grade they were given with: they stay where the return keeps that grade, and not beside another.
    const { miss_ground: _ground, rows_answered: _rows, ...kept } = o;
    const first = String(o.grade || '').trim().toUpperCase();
    if (rep.kind !== 'answer_check' && !breakRowsOn(first) && !breakRowsOn(rep.grade)) return { ...o, ...rep };
    if (first !== rep.grade) return { ...kept, ...rep };
    return { ...kept, ...rep, ...givenGroundKept(o, rep) };
  });
  return { items: merged, updatedIds };
}

/**
 * Helper to determine whether an Oversight item is a link-breaking override
 * (WALL-20020 A Point 5 / C + WALL-20030 B).
 */
export function isLinkBreakingOversightOverride(item: {
  rule?: string;
  right?: string;
  why?: string;
}): boolean {
  const right = String(item.right || '').trim().toUpperCase();
  if (right) {
    return /\b(?:BROKEN|FORCED|CONCEDED|UNFOOTED|MISSES|FAILS)\b/.test(right);
  }
  const why = String(item.why || '');
  const rm = why.match(/\bRIGHT\s*:\s*([A-Z0-9_\s-]{3,40})/i);
  if (rm) {
    return /\b(?:BROKEN|FORCED|CONCEDED|UNFOOTED|MISSES|FAILS)\b/i.test(rm[1]);
  }
  return true;
}

/**
 * Helper to determine whether an Enforcer line is a non-breaking (`STANDS` or `UNDERDETERMINED`)
 * line for the split barred-L4 list (`WALL-20020 A Point 4 / C`).
 */
export function isNonBreakingEnforcerLine(
  rule: string,
  why: string,
  opts?: { right?: string | null; flaggedLine?: string | null; verdict?: string | null },
): boolean {
  const right = String(opts?.right || '').trim().toUpperCase();
  if (right === 'STANDS' || right === 'UNDERDETERMINED') return true;
  if (/\b(?:BROKEN|FORCED)\b/.test(right)) return false;
  const rm = String(why || '').match(/\bRIGHT\s*:\s*(STANDS|UNDERDETERMINED)\b/i);
  if (rm) return true;
  const r = String(rule || '').trim().toUpperCase();
  if (r === 'E-COL' && String(opts?.verdict || '').toUpperCase() === 'AGREE') {
    const fl = String(opts?.flaggedLine || '');
    if (/\b(?:STANDS|UNDERDETERMINED)\b/i.test(fl) && !/\b(?:BROKEN|FORCED)\b/i.test(fl)) {
      return true;
    }
  }
  return false;
}

export type UndecidedPressesCollisionRef = Pick<LedgerCollisionEntry, 'id' | 'grade' | 'verse' | 'reason' | 'layers'>;
