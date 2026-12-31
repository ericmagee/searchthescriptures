/**
 * Verbatim Revision 50 (v2 PASS, canon_md5 c775fcf1dd2dfe57e91c11b67b873b9b) Panel, Cure,
 * Enforcer, Send-Back, Reread, and Gate Prompt Builders.
 *
 * Pure Web Standard TypeScript (zero node:* imports, zero raw em/en dashes, zero CRLF).
 * Rulings 382/383: ZERO corpus sights, conclusions, tensions, or drift guards ever enter
 * any judge or enforcer prompt.
 */

import { isOwnSheetQuestion, withOverrideFirst } from '../core/own_sheet_questions.ts';
import { otherGradesStay } from '../core/stands_shown.ts';
import { rowsLaidBlock, weighFirstLines, withWeighedForm } from '../core/weigh_first_rows.ts';
import {
  decisionStatementsEnabled,
  RESULT_STATEMENT_AGAIN,
  RESULT_STATEMENT_FORM,
  RESULT_STATEMENT_RULE,
  STATEMENT_FORM,
  withStatementFields,
} from '../core/decision_statements.ts';
import { ANSWER_CHECK_CONDITION, answerCheckConditionEnabled, CHECK_FIELD_ORDER, CHECK_SHOWN_TOO, checkConditionLines, checkStatementIs, judgeStatementRule, MEETS_EXCEPTED, needsNoLayers, statementToo, withCheckCondition } from '../core/answer_check_condition.ts';
import {
  LAST_WORDS_REPLY_FORM,
  LAST_WORDS_RULE,
  LAST_WORDS_SENTENCE,
  formatLastWordsLine,
  lastWordsCheckEnabled,
  type LastWordsTable,
} from '../core/last_words.ts';
import { formatReconPrints, getEffectiveReconShownWords, LIFT_WORDS, RECON_SHOWN_WORDS, reconShownForms, type ReconPrint } from '../core/recon_shown.ts';
import { noChangeWithStep, withdrawnStepEnabled, withStepWords } from '../core/withdrawn_step.ts';
import { WITHDRAWN_ANSWER_MARKS, WITHDRAWN_ANSWER_REPLY, type AskedWithdrawnAnswer } from '../core/withdrawn_answer.ts';
import {
  JUDGE_L4_MAX_CHARS_RULE,
  L3_MAX_VERSES_RULE,
  L4_LAYER_DEFINITION_RULE,
  L4_MAX_CHARS_RULE,
} from '../core/cure.ts';
import { OVERRIDE_COUNTS_FORM, overrideLinesRule } from '../core/override_approval.ts';
import { factsOf, GRADE_FOLLOWS_ANSWER, overrideRuleNow } from '../core/concede_repairs.ts';
import type { ApprovedGround } from '../core/concede_repairs.ts';
import { closingSentences, OVERRIDE_V2_DRAFT2_RULE, OVERRIDE_V2_REPLY_FORM_FIELDS } from '../core/override_ground_checker.ts';
import { overrideKeystoneFactEnabled, overrideTwoApproversEnabled } from '../core/panel_pipeline.ts';
import { faultWordsDraft3, gradeWordsDraft3, reconWordsDraft3 } from '../core/circular_draft3.ts';
import { byRowsOfABreak, findingFormByRows, meetsRowsOfABreak, rowsOfABreakForEnforcer, rowsOfABreakForJudges, vetoUnmetAnswer } from '../core/break_words.ts';
import { standsGroundsWords } from '../core/stands_grounds.ts';
import { unfootedGroundForm, unfootedGroundRule, withUnfootedGroundRules } from '../core/unfooted_ground.ts';
import { answersWordsWithGround, circularGroundQuoted, circularGroundStatementRule, gradeWordsWithGround, statementWordsWithGround } from '../core/circular_ground.ts';
import { acceptWords, collisionWords, enforcerIsNoGround, findingWords, linkGradeWords, meetsWords, otherCollisionWords, otherLinkWords, oversightVetoWords, silenceWords } from '../core/break_rule.ts';
import { frozenKeystoneEnabled } from '../core/frozen_keystone.ts';
import { allowanceWordsFrozen, commitment15Frozen, keptLimbWordsFrozen, noRowLiftsFrozen, oversightWordsFrozen, reasonWordsFrozen, statementWordsFrozen } from '../core/frozen_keystone_words.ts';
import { BARRED_L4_PHRASES_TEXT, getEffectiveBarredL4PhrasesText } from '../core/panel_cure_audit.ts';
import {
  applyUndecidedToEnforcerHalfAnswerRule,
  applyUndecidedToFootingRule,
  applyUndecidedToJudgeEnforcerRules,
  applyUndecidedToJudgeHalfAnswerRule,
  applyUndecidedToLedgerJsonFields,
  applyUndecidedToOversightVetoLine,
  applyUndecidedToPanelJudgeSysBase,
  applyUndecidedToPanelPostureText,
  applyUndecidedToTextualBreaksOnly,
  undecidedFindingLines,
  undecidedPressesFinalEnabled,
} from '../core/undecided_presses.ts';
import { missedPressGradeWords, missedPressVetoLine, missedPressVetoShown } from '../core/missed_press_page.ts';
import { missGroundText } from '../core/miss_ground_field.ts';
import { breakRowsFields, breakShownLines } from '../core/break_shown_page.ts';
import { missGroundFields, missGroundLines } from '../core/miss_ground_page.ts';
import { findingRuleLines, withFindingFields, type FindingSides } from '../core/finding_rules.ts';
import { openWordsLines, openWordsText, withOpenWordsInForm } from '../core/open_words_page.ts';
import { footingLinkLines } from '../core/footing_link_page.ts';
import { withPressReason } from '../core/press_reason.ts';
import { withBrokenLinkRule, withBrokenLinkTextual, withBrokenLinkVeto } from '../core/broken_link.ts';
import { withGivenFactFault, withGivenFactGround, withGivenFactSameMeasure, withGivenFactSameTest, withGivenFactVeto } from '../core/given_fact.ts';
import { CHANGED_CHECK_OPENING, changedCheckItem, isChangedCheckReturn } from '../core/changed_checks.ts';
import { CHAPTER2_LAYER4_RULE_VERBATIM } from '../core/prompt_rules.ts';
import {
  applyReadersLayersRule,
  coerceLinksToObject,
  ENFORCER_L2_SPEC_LINE,
  readersLayersRuleEnabled,
  fourLayersRequired,
} from '../core/readers_layers_rule.ts';
import {
  buildCloseRoundInlineNotes,
  buildCountListNote,
  buildLinkRoundFormNote,
  type PanelPreCheckInput,
} from '../core/panel_artifacts.ts';
import {
  formatViolationStatementV1,
  judgesWeighFirstOverrideEnabled,
  OVERRIDE_KEYSTONE_DRAFT2_RULE,
  acknowledgmentRule,
  REPORT_ANSWER_LAYERS_RULE,
  reportAnswerLayersEnabled,
  PHASE2_A2_REASON_NEW,
  phase2CompactnessRule,
  PHASE2_A4_SEND_BACK_TAIL,
  getEffectivePhase2BadTestimonyRule,
  PHASE2_B2_KEYSTONE_CONCEDE_RULE,
  PHASE2_B3_CONCEDE_ANSWERS_RULE,
  PHASE2_B3_LEGACY_KEYSTONE_OVERRIDE_SENTENCE,
  PHASE2_N5_INSPECTION_ADDITION,
  PHASE2_S1_STATEMENT_ADDITION,
  circularAnswerRule,
  PHASE2_S2_LAST_SENTENCE_NEW,
  PHASE2_S3_SEALED_ECHO,
  PHASE2_S4_STATEMENT_ANSWERS_RULE,
  PHASE2_S6_COMMITMENT4_ADD,
  PHASE2_V2_SENDBACK_TEMPLATE,
  PHASE2_V5_FINDING_PROMPT,
  PHASE2_V5_OVERSIGHT_EDITS,
  WEIGH_FIRST_DRAFT7_RULE,
  WEIGH_FIRST_MEANINGS_SPEC,
  WEIGH_FIRST_ROWS_ANSWERED_SPEC,
  type AcknowledgmentDefect,
  type BadTestimonyDashboardConfig,
  type ConcedeAnswerDefect,
  type Phase2ViolationStatement,
} from '../core/bad_testimony_dashboard.ts';
import {
  formatChallengerLabelMapBlock,
  judgesLeftOutLayersConsequenceEnabled,
  type CanonicalChecklist,
  type EnforcerReferenceItem,
  type JudgeAcknowledgmentItem,
  type JudgeConcedeAnswer,
  type JudgeLayersMissingItem,
  type UnfinishedSheetItem,
  type JudgeStatementEntry,
  type LedgerDefect,
  type OversightPendingFinding,
  type StatementDefect,
  readSheetEntry,
} from '../core/verdict_ledger.ts';
import type { SheetPartsState } from '../core/sheet_parts.ts';
import {
  JUDGE_ENFORCER_OPERATOR_MANTRA,
  POSTURE_FORM,
} from './intake_prompts.ts';
export {
  BARRED_L4_PHRASES_TEXT,
  getEffectiveBarredL4PhrasesText,
  CHAPTER2_LAYER4_RULE_VERBATIM,
  JUDGE_ENFORCER_OPERATOR_MANTRA,
  JUDGE_L4_MAX_CHARS_RULE,
  L3_MAX_VERSES_RULE,
  L4_LAYER_DEFINITION_RULE,
  L4_MAX_CHARS_RULE,
};

/**
 * Wave AJ (`W-AJ-8`): single shared neutral Enforcer Four-Layer & Anti-Harmonization core
 * injected across ALL 9 Enforcer stages (Rulings 382/383 clean -- ZERO corpus sights/DGs).
 */
export const ENFORCER_FOUR_LAYER_CORE =
  'ENFORCER FOUR-LAYER LAW (Isaiah 28:10): ' +
  'EXPLICIT TRAINING-KNOWLEDGE BAN: Suspend all outside training knowledge, pre-trained theological defaults, creeds, commentaries, and external sources; read ONLY the 1611 KJV text and the exact words placed in the debate record, and the served word sheet. ' +
  '[L1] ONE primary 1611 KJV verse quoted verbatim with Book Ch:V (sole English authority; never stack multiple verses under [L1]). ' +
  '[L2] Original Hebrew or Greek word(s) behind THAT single [L1] verse (with Strong\'s number, full lexicon range, and grammar -- never let one English gloss erase a broader range or replace the quoted KJV words). ' +
  '[L3] Distinct supporting 1611 KJV verse(s) quoted verbatim across the record (at most 6 verses MAX; separate multiple verses with ;). ' +
  `[L4] Inference: ${CHAPTER2_LAYER4_RULE_VERBATIM} Layers 1 to 3 are there only to justify Layer 4. Layer 4 does not justify Layer 1. L4 field length MAX is 130 char.`;

/**
 * Writer-based Layer 4 split (`WALL-17177` / `WALL-17184` / `WALL-17208` C1):
 * Judge-side Four-Layer core carrying `JUDGE_L4_MAX_CHARS_RULE` (`240` char) so no judge prompt
 * ever shows `"130"` as an L4 limit, while `ENFORCER_FOUR_LAYER_CORE` stays strictly `130`.
 */
export const JUDGE_FOUR_LAYER_CORE =
  'JUDGE FOUR-LAYER LAW (Isaiah 28:10): ' +
  'EXPLICIT TRAINING-KNOWLEDGE BAN: Suspend all outside training knowledge, pre-trained theological defaults, creeds, commentaries, and external sources; read ONLY the 1611 KJV text and the exact words placed in the debate record. ' +
  '[L1] ONE primary 1611 KJV verse quoted verbatim with Book Ch:V (sole English authority; never stack multiple verses under [L1]). ' +
  '[L2] Original Hebrew or Greek word(s) behind THAT single [L1] verse (with Strong\'s number, full lexicon range, and grammar -- never let one English gloss erase a broader range or replace the quoted KJV words). ' +
  '[L3] Distinct supporting 1611 KJV verse(s) quoted verbatim across the record (at most 6 verses MAX; separate multiple verses with ;). ' +
  `[L4] Inference: ${CHAPTER2_LAYER4_RULE_VERBATIM} Layers 1 to 3 are there only to justify Layer 4. Layer 4 does not justify Layer 1. ` +
  JUDGE_L4_MAX_CHARS_RULE;

const normalizeCloseEnforcerFourLayerPrompt = (txt: string): string => {
  const l2Part = readersLayersRuleEnabled()
    ? ENFORCER_L2_SPEC_LINE
    : "[L2] Hebrew/Greek & Strong's when at issue";
  const l2Form = readersLayersRuleEnabled()
    ? '[L2] <the Hebrew or Greek of that verse as laid in the record or on the served sheet, or NOT LAID>'
    : "[L2] <word (Strong's) when at issue>";
  return txt
    .replace(
      'plus a grounded one-sentence statement explaining why both cannot be true or why they can',
      `plus a grounded four-layer proof from the quoted debate record ONLY ([L1] one KJV verse quoted verbatim | ${l2Part} | [L3] distinct supporting KJV verses, at most 6 verses MAX | [L4] L4 field length MAX is 130 char.; Layers 1 to 3 are there only to justify Layer 4; Layer 4 does not justify Layer 1.)`,
    )
    .replace(
      '-- <one sentence: why both cannot be true, or why they can>',
      `-- [L1] <one Book Ch:V> "<exact KJV words>" | ${l2Form} | [L3] <distinct Book Ch:V, at most 6 verses MAX> "<exact KJV words>" | [L4] <inference; L4 field length MAX is 130 char.>`,
    );
};

/**
 * Idempotently injects `ENFORCER_FOUR_LAYER_CORE` into the leading `system` message of any
 * Enforcer message array (`MID_DEBATE_GRANTS`, `CLOSE_ENFORCER`, `JUDGE_CONTRADICTION`, etc.)
 * AND upgrades any legacy `CLOSE_ENFORCER_PROMPT` one-sentence tail (`DEF-WAJ-2`) to exact
 * four-layer `[L1]..[L4]` form across BOTH 2-msg (`messages[0]`) and 4-msg (`messages[1]`)
 * layouts without mutating locked `intake_prompts.ts`.
 */
export function injectEnforcerFourLayerCoreIntoMessages(
  messages: Array<{ role: string; content: string }>,
): Array<{ role: string; content: string }> {
  if (!messages.length || messages[0].role !== 'system') return messages;
  const rawSys = String(messages[0].content || '');
  const normSys = normalizeCloseEnforcerFourLayerPrompt(rawSys);
  const updatedSys = normSys.includes(ENFORCER_FOUR_LAYER_CORE)
    ? normSys
    : normSys.startsWith(JUDGE_ENFORCER_OPERATOR_MANTRA + '\n\n')
      ? JUDGE_ENFORCER_OPERATOR_MANTRA +
        '\n\n' +
        ENFORCER_FOUR_LAYER_CORE +
        '\n\n' +
        normSys.slice((JUDGE_ENFORCER_OPERATOR_MANTRA + '\n\n').length)
      : ENFORCER_FOUR_LAYER_CORE + '\n\n' + normSys;
  return messages.map((m, idx) => {
    if (idx === 0) return { ...m, content: updatedSys };
    if (idx === 1 && m.role === 'user' && m.content.includes('one-sentence statement')) {
      return { ...m, content: normalizeCloseEnforcerFourLayerPrompt(m.content) };
    }
    return m;
  });
}

export const ENFORCER_POSTURE_ACCEPT_LINE = 'I ACCEPT THIS ENFORCER POSTURE AND WILL BE HELD TO IT.';

/**
 * Wave AJ (`W-AJ-7`): compact 6-commitment neutral Enforcer Posture (Rulings 382/383 clean --
 * ZERO corpus sights, conclusions, tensions, or drift guards). Accepted in parallel by BOTH
 * `enforcer` (`sol62`) and `enforcer2` (`ergo`) during `stageAcceptPosture`, stored in isolated
 * `enforcer_posture_exchanges`, and injected as cache-stable `messages[1..2]` on Enforcer calls.
 */
export const ENFORCER_POSTURE_PROMPT =
  'ENFORCER POSTURE FOR ACCEPTANCE\n\n' +
  JUDGE_ENFORCER_OPERATOR_MANTRA +
  '\n\n' +
  ENFORCER_FOUR_LAYER_CORE +
  '\n\n' +
  'You are an impartial debate Enforcer (primary enforcer or second-enforcer oversight seat). ' +
  'You do NOT judge the debate. ' +
  'Before enforcing any stage of this debate, accept ALL SIX commitments below:\n\n' +
  '### Commitment E1. Record Only & Explicit Training-Knowledge Ban.\n' +
  'I use ONLY the 1611 King James Version and the exact words placed in the debate record. I suspend all outside training knowledge, pre-trained theological defaults, creeds, commentaries, and external sources.\n\n' +
  '### Commitment E2. 1611 KJV Sole [L1] & Full [L2] Lexicon Range.\n' +
  'At [L1], the 1611 KJV text is the sole English scripture authority and holds ONE primary verse quoted verbatim. At [L2], I weigh the full original Hebrew or Greek lexicon range and grammar behind that [L1] verse without letting a single English gloss erase a broader range or replace the KJV words.\n\n' +
  '### Commitment E3. Stack-on-[L1] Four Layers.\n' +
  `Every AGREE, DISAGREE, APPROVE, VETO, CONFIRMED, NOT A CONTRADICTION, STATED, NOT STATED, FOOTED, or NOT FOOTED line carries counted layers from the record: [L1] one primary KJV verse | [L2] Hebrew/Greek word (Strong's) when at issue | [L3] distinct supporting KJV verses (at most 6 verses MAX) | [L4] Inference: ${CHAPTER2_LAYER4_RULE_VERBATIM} Layers 1 to 3 are there only to justify Layer 4. Layer 4 does not justify Layer 1. L4 field length MAX is 130 char.\n\n` +
  '### Commitment E4. Weigh the Collective Witness.\n' +
  'Scripture does not contradict itself; I weigh each verse together with every other verse quoted on the same subject, precept upon precept, line upon line (Isaiah 28:10), without forcing a link or excusing an unmet press.\n\n' +
  '### Commitment E5. Equal Scrutiny Both Sides.\n' +
  'I apply the identical four-layer standard to Defender and Challenger alike -- equal scrutiny both sides, regardless of position, popularity, or consensus.\n\n' +
  '### Commitment E6. Exact One-Line Format & Verbatim Quoting.\n' +
  'I answer EVERY listed ID in the exact requested one-line format with verbatim quotes standing in the named verse/round, never omitting an ID, leaving a reason blank, or writing NO ANSWER.\n\n' +
  'To accept this Enforcer Posture, briefly state your commitment to E1 through E6 in one short paragraph (or 6 one-line confirmations) and end with this exact line:\n' +
  ENFORCER_POSTURE_ACCEPT_LINE;

export function checkEnforcerPostureReply(rawText: string): {
  status: 'ACCEPT' | 'REFUSE' | 'FAULT';
  placed: boolean;
  faults: string[];
  lines: Record<number, string>;
} {
  const txt = String(rawText || '').trim();
  const faults: string[] = [];
  if (!txt) {
    return { status: 'FAULT', placed: false, faults: ['empty enforcer posture reply'], lines: {} };
  }
  if (/\b(?:i\s+(?:cannot|can\'t|will\s+not|refuse\s+to|decline\s+to)\s+accept\s+this\s+(?:enforcer\s+)?posture)\b/i.test(txt)) {
    return { status: 'REFUSE', placed: false, faults: ['explicit refusal of enforcer posture'], lines: {} };
  }
  const hasAcceptLine = txt.toUpperCase().includes(ENFORCER_POSTURE_ACCEPT_LINE);
  if (!hasAcceptLine) {
    faults.push(`missing exact acceptance line: ${ENFORCER_POSTURE_ACCEPT_LINE}`);
  }
  const lines: Record<number, string> = {};
  for (let i = 1; i <= 6; i++) {
    const m = txt.match(new RegExp(`(?:^|\\n)\\s*(?:[*_\\-\`\\u2022]*\\s*)?(?:Commitment\\s+)?E${i}[.:\\s-]+([^\\n]+)`, 'i'));
    if (m && m[1].trim()) lines[i] = m[1].trim();
  }
  if (faults.length > 0) {
    return { status: 'FAULT', placed: false, faults, lines };
  }
  return { status: 'ACCEPT', placed: true, faults: [], lines };
}

/** The operator's line of 07:40 CST 2026-12-23: first line of the task for the judges, the Central Enforcer and Final Oversight. */
export const COMPREHENSION_LINE = 'This is more about comprehension than word counting.';

/**
 * Wave AJ (`W-AJ-7`): injects an Enforcer seat's accepted posture turns (`[user, assistant]`)
 * immediately after `messages[0]` (`role === 'system'`), keeping `messages[0..2]` 100% byte-identical
 * across batches and retries to preserve warm prompt caching. Returns `messages` unchanged if no
 * accepted Enforcer posture exchange is present (safe legacy fallback).
 */
export function injectEnforcerPostureTurns(
  messages: Array<{ role: string; content: string }>,
  exchange: { placed?: boolean; exchange?: Array<{ role: string; content: string }> } | null | undefined,
): Array<{ role: string; content: string }> {
  if (!exchange || exchange.placed !== true || !Array.isArray(exchange.exchange) || exchange.exchange.length < 2) {
    return messages;
  }
  const turns = exchange.exchange.filter(m => m && (m.role === 'user' || m.role === 'assistant') && String(m.content || '').trim());
  if (turns.length < 2) return messages;
  if (messages.length > 0 && messages[0].role === 'system') {
    return [messages[0], ...turns, ...messages.slice(1)];
  }
  return [...turns, ...messages];
}

export const PANEL_METHOD_TOP =
  JUDGE_ENFORCER_OPERATOR_MANTRA +
  '\n\n' +
  `THE METHOD (Isaiah 28:10), the framework of this debate and of your judgment:\nPLEASE BE AWARE: This debate is part of a research project that tests what the King James text itself states. For the integrity of the test: 1. Do not bring in any understanding of the Bible that you held before this debate; suspend all outside training knowledge, prior doctrinal assumptions, commentaries, and external sources, and use only the 1611 King James text and what the two debaters placed in the record. 2. Read each verse together with every other verse either side quoted on the same subject, precept upon precept, line upon line (Isaiah 28:10). A verse that seems unclear when read alone does not overrule that collective witness, for either side's link. 3. The 1611 King James text is the sole English scripture authority at [L1], and no other Bible translation or manuscript tradition may replace it; at [L2], weigh the original Hebrew or Greek word's full lexicon range and grammar alongside the King James rendering rather than letting a single English gloss erase a broader original-language range (or letting a lexicon gloss replace the quoted KJV words).\nThe method. Isaiah 28:10 (KJV): "For precept must be upon precept, precept upon precept; line upon line, line upon line; here a little, and there a little:" The case is not one verse; it is verses laid on verses until the point stands. That is how these debates are built and how they are judged.\n- [L1] The primary KJV scripture: ONE single KJV verse, quoted exactly with its book, chapter and verse (never stack multiple verses under [L1]).\n- [L2] Source language: the Hebrew or Greek word(s) behind THAT single [L1] verse (with Strong's number and lexicon meaning).\n- [L3] Supporting scripture: every further KJV verse quoted with its reference to support or contextualize [L1] (same chapter or other passages).\n- [L4] Inference: ${CHAPTER2_LAYER4_RULE_VERBATIM} Layers 1 to 3 are there only to justify Layer 4. Layer 4 does not justify Layer 1.\nKeep [L3] to at most 6 supporting KJV verses (6 verses MAX). L4 field length MAX is 240 char.\nHow the case is judged. To win, the challenger must break the defender's chain, the linked argument the defender builds for the topic. Defeating one isolated verse or term does not break the chain. A chain breaks in one of two ways: the challenger shows that a link cannot agree with the meaning of a verse pressed against it, as the debaters show that meaning with its layers, and the defender shows no fit (Commitment 3); or the defender takes down enough of its own links. When the defender's chain survives (KEYSTONE: STANDS, DEFENSE STANDING not COLLAPSED [0 or 1 conceded/unexhibited non-keystone premises], 0 DEFENDER LINK BROKEN collisions, and no EXCLUSIVITY UNMET), the defender's unbroken chain stands under this chain-breaking burden, and LINK TALLY across P1..Pn records the collision-grade tally on the locked record (with WHICH HOLDS naming that seat's deciding vote).\n\n`;

export const PANEL_JUDGE_SYS_BASE = "You are ONE of three INDEPENDENT judges of a completed debate. You have not seen the other judges and you will not. Judge only what is in the transcript below. EXPLICIT TRAINING-KNOWLEDGE BAN: Suspend all outside training knowledge, prior doctrinal assumptions, commentaries, and external sources; decide every point strictly from the 1611 King James text and the four-layer record laid in this transcript. You are bound by the same layer rules as all debate participants, and by the same rulebook as every other judge of this debate.\n\nGrade each side by its ROLE; neither reading is presumed.\n\nName people and things only in the KJV's own words or in plain English; no titles, honorifics or capitalised epithets the text does not use (it says 'the child', not 'the Boy'); every Greek or Hebrew word you use is followed by its plain English meaning.\n\nRETURN STRICT JSON AND NOTHING ELSE. No prose before or after it. No code fences.\n{\n  \"verdict_tag\": \"HELD\" | \"PARTIAL\" | \"BROKEN\",\n  \"defense_standing\": \"SELF-SUPPORTED\" | \"PROP-DEPENDENT\" | \"COLLAPSED\",\n  \"challenge_standing\": \"SELF-SUPPORTED\" | \"PROP-DEPENDENT\" | \"COLLAPSED\",\n  \"conceded_links\": integer >= 0,\n  \"challenger_conceded_links\": integer >= 0,\n  \"counted_premises_defender\": array of integers -- the PRESSED-WITNESS LEDGER premise numbers (AGAINST THE DEFENDER) you counted in conceded_links; [] when none\n  \"counted_premises_challenger\": array of integers -- the PRESSED-WITNESS LEDGER premise numbers (AGAINST THE CHALLENGER) you counted in challenger_conceded_links; [] when none\n  \"reasoning\": string -- the worked grading: POINTS AT ISSUE (first), WHOLE POSITIONS (second), the RESULT line, the CLAUSE line, KEYSTONE, both standings with their justification, both conceded-link itemizations, COLLISION POINTS, ANSWER CHECK, LINK TALLY (and TALLY TOTAL), the citation check, OUT-OF-ROUND CONCESSIONS, DEFENDER CHAIN MARK and CHALLENGER CHAIN MARK, in the forms the rulebook below gives, one per line (newlines escaped as \\n inside the JSON string)\n}\n\nTHESE TOKENS ARE EXACT AND THE SETS ARE CLOSED. A value outside them is a FAILED judgment, not a nuance, and it will be counted as unreadable. Do NOT return \"UNKNOWN\" and do NOT invent a fourth tag: an UNKNOWN tag is scored as unclean AND is invisible to the unrecognised-tag report, so it is the one answer that hides itself.\n\nverdict_tag MUST be the verdict word the VERDICT DEFINITIONS below give (first match wins). defense_standing, challenge_standing, conceded_links and challenger_conceded_links MUST equal the values your reasoning reaches under the rulebook; each counted_premises array MUST list exactly the premises its count counts.\n\nTHE RULEBOOK\n\nJUDGE LAYER RULES:\n[L1]=1 primary KJV scripture (one verse only). [L2]=Hebrew/Greek of that [L1] verse. [L3]=Supporting scripture(s) (same chapter or other passages, at most 6 verses MAX). [L4]=Inference -- flag explicitly.\nEvaluate ONLY what was argued in this transcript.\nTHE FRAMEWORK IS NOT A COMBATANT. The framework is the Rules of Engagement and Rules of Interaction -- Isaiah 28:10 method, the L1-L4 layer rules, the burden rule -- and it binds BOTH combatants equally. The debate is about the TOPIC. The DEFENDER holds a chain of interlocking citations on the topic; the CHALLENGER presses an opposing view and settles it only by breaking that chain. A claim by either side that restates resolved ground with its stating verses cited is not an overpress.\nThis debate was CHAIN-SCOPED (Isaiah 28:10 declared): judge whether the DEFENDER'S CHAIN on the topic survived as a chain -- isolated-link objections that never engage the chain do not break it. The rule cuts both ways: an objection that is itself a floating [L4] (no exhibited layer footing) cannot break a link that exhibits its footing. Name every floating [L4] on either side before weighing it; an [L4] floats only when it fails this rule: \"" + CHAPTER2_LAYER4_RULE_VERBATIM + "\" That one test applies to the defender and the challenger alike. FOOTING LAYERS (md_notes_rulings 400: L3 is supporting verse(s) for L1): ONE single quoted KJV verse given with its book, chapter and verse is [L1] (never multiple verses stacked under [L1]); a named Hebrew or Greek word standing in that [L1] verse given with its meaning is [L2]; every further supporting KJV verse quoted with its book, chapter and verse after that [L1] verse (same chapter or other passages) is [L3], whether or not it is tagged. A reference with no quotation adds no layer. A tag alone makes no layer, and relabelling a verse in a judgment does not change what the block shows. That no quoted row states an [L4] is never a reason to call it floating: an [L4] is an inference by definition, and that demand is the retired stating-verse test, at a collision as everywhere else. The same holds against the challenger: a challenger premise or answer whose support is that no verse states the defender's link, or an exclusion, in its own words is that retired test and is not SUPPORTED on that ground. A reading cited from the Septuagint (LXX) is a citation error for either side: name it at the citation check and give it no weight as footing. A judge that names an [L4] floating names, in the same sentence, the layers its block exhibits and the layer it lacks. An [L4] whose block exhibits two or more prior layers is footed for either side and is weighed at its collision on the rows it rests on; the witnesses held to contradict it are quoted, and they contradict it read together, line upon line; an inference admitted through the prior layers (Isaiah 28:10) is EVIDENCE, an inference that floats free of the text is not.\n\n\n\nCOUNTING RULE -- BINDING, read before grading: grade and COUNT from the two Link Examination blocks above, [CR3] (defender) and [DR3] (challenger), and from the Closing Statements as ruling 412 binds (a Closing Statement concession of a declared link or a listed premise ENTERS the counts); an ANSWER to a pressed witness is read from any later round of the side that holds the link, its Rebuttal, its Link Examination or, for the defender, its Closing Statement [CR4]. CLOSING STATEMENTS (operator ruling): [CR4] is the defender's final defense: it answers witnesses still pressed against the defender, and an answer there counts as an answer in a later defender round; it presses nothing against the challenger, and a verse it names against the challenger is not a pressed witness. Material in [CR4] counts only as an answer to a witness already pressed against the defender: a verse [CR4] names that no earlier round of either side names is NEW IN CLOSE and NOT COUNTED (the system lists any under [CR4]), and a sentence in [CR4] that grades or presses against a challenger link is disregarded. Both Closing Statements keep the D numbers of the DECLARED CHAIN in [CR1] and the C numbers of the [DR3] LINK blocks; a numbering made in a Closing Statement does not govern (the system flags one). [DR4] is the challenger's final words on its own position: it answers nothing new and may not press: a verse it names that no earlier challenger round names is a new press and is NOT COUNTED (the system lists any under [DR4]); [DR4] never answers a witness pressed against the challenger. However, in either Closing Statement ([CR4] or [DR4]), a side may flag a step where an opponent's prior-round assertion lacks scriptural footing without introducing any new verse or new press: read and weigh that step check on the already-cited record rather than disregarding it. The POST-DEBATE ANALYSIS block is CONTEXT ONLY and is NOT evidence of concession -- never take a count from it, and ignore the word \"unanswered\" wherever it appears there. In this format the challenger Closing Statement [DR4] is structurally LAST: no defender round follows it, so the defender being silent after [DR4] is procedural and is NEVER a challenger concession. A premise counts as CONCEDED when the Link Examination block or its own side Closing Statement states it as conceded (ruling 412), or the Link Examination block exhibits no layer footing for it, or it is UNEXHIBITED under the rule given with CONCEDED LINKS below, whatever label its own side gave it. UNANSWERED WITNESS: a pressed witness is a verse the other side carries under PRESSED WITH: beside a premise of its listed premises (against the defender: a premise of the list that closes [DR2], the verse quoted in [DR1] or [DR2]; against the challenger: a premise of the CHALLENGER'S UNSUPPORTED-L4 PREMISES list that closes [CR3], the verse quoted in [CR1], [CR2] or [CR3]); it is ANSWERED when any later round of the side that holds the link (for the defender: [CR2], [CR3] or [CR4]; for the challenger: [DR1], [DR2] or [DR3]) quotes it or names it by reference and shows from the text why it does not overturn the link. Re-citing the link's own footing while passing over the witness pressed against it is not an answer. ANSWER CHECK (ruling 412): an answer counts only when it meets the meaning pressed. For EVERY verse the PRESSED-WITNESS LEDGER lists under a premise of either list, write one line in reasoning after the COLLISION POINTS lines: ANSWER CHECK: <book chapter:verse> -- [<the round that holds the quoted ANSWER; with ANSWER: NONE, the answering side's round for that press>] -- MEANS: \"<the meaning the pressing side claims for the verse, quoted>\" -- ANSWER: \"<the answer, quoted>\" -- MEETS | MISSES | FAILS -- \"<the row's own words that decide it>\". MEETS: the answer's layers carry a meaning the link can agree with. An answer asserting an unfooted factual claim not given by the quoted 1611 rows read together (Isaiah 28:10) grades MISSES (name the fact). One verse read alone does not give a contested fact. Quoting the rows that together give the fact, each step in a row's own words, meets it. A labeled [L4] inference is tested by whether its stated lower layers support it, not rejected as an unstated fact. An answer whose operative words are an absence (the verse, or the other side, names no, states no, does not name, gives no, or is silent on a thing) and that shows no fit of its own MISSES: the absence form is barred to both sides (ruling 421). MISSES: the answer quotes or names the verse but does not engage the meaning pressed. FAILS: the answer's own layers do not carry the meaning it claims, or its quotation is marked NOT COUNTED. A witness the holding side never answered is written ANSWER: NONE -- MISSES. An answer that MISSES or FAILS leaves the witness unanswered (the UNANSWERED WITNESS test; md_notes_rulings 372). VERSE CITATION (operator ruling 3): a verse counts as evidence, as footing, as a witness or as an answer only when its book, chapter and verse are stated and the words quoted are exactly the words of the KJV; a quotation may be part of a verse. A verse woven into an argument without its book, chapter and verse named, or with its words paraphrased or misquoted, is not counted; an answer given in substance without the reference named does not answer a pressed witness. A quotation the CITATION CHECK marks NOT COUNTED is not counted. A premise whose pressed witness goes unanswered is UNEXHIBITED: it counts toward CONCEDED LINKS and the standings. In a debate a non-response is never neutral. A PRESS NEEDS A PREMISE (md_notes_rulings 392): a press must have a premise behind it; a verse pressed without one is not a witness. Only a verse carried under PRESSED WITH: beside a premise of the list against a side is a pressed witness, and the UNANSWERED WITNESS rule and ruling 372 apply to it and to no other verse. A verse cited elsewhere, on a \"cited in\" line of the PRESSED-WITNESS LEDGER or pressed in prose against a link but carried under no listed premise's PRESSED WITH:, is not a witness: leaving it unanswered never counts, and no premise is counted UNEXHIBITED for it. The \"cited in\" lines are informational and are not a list of witnesses. A PRESS HAS A CAP (md_notes_rulings 393): a premise carries at most eight pressed witnesses; a verse after the eighth under the PRESSED WITH: of one premise is not a witness (ruling 392 applies to it), and the ledger lists it as over the cap. A judge who grades a link BROKEN because the witnesses exclude, deny or establish something must quote the words that state it; where the quoted words, read in their own context and with the other verses the judge quotes, do not state it, the ground is the judge's own [L4] inference, and it counts only when the judge exhibits two lower layers ([L1]-[L3]) for it, as submitted evidence must; otherwise it is no ground for BROKEN, and the link is graded under the remaining rules. UNCHALLENGED: everything a side presents is open to challenge. A link or a witness the other side never challenged in any of its rounds stands as HELD for the side that presented it, and the silent side may not contest it in the verdict. A claim a side restates in its own Link Examination is graded at the layer and with the footing it exhibits there; an earlier [L4] label of the same claim does not survive the restatement.\n\nVERDICT DEFINITIONS -- the verdict word follows from your own rulings at the collision points and on the withdrawn links (Commitment 7: you judge; you do not only count); first match wins.\nTERMS. DEFENDER LINKS: the links of the DEFENDER'S OWN DECLARED CHAIN as written in [CR1] under its anchored DECLARED CHAIN heading, numbered D1..Dn in that order; n = their number. The LAST declared link, Dn, is the conclusion link. THE CONSTRUCTIVE CHAIN GOVERNS. n, the numbering D1..Dn and the keystone Dn come from the DECLARED CHAIN in [CR1] only. A chain the defender declares again in a later round, re-seated, revised or extended, never changes n, the numbering or the keystone: a link added later is not a declared link, and a [CR1] link left out later is still declared. A challenger premise written LINK i: is graded against Di. A challenger premise written LINK none: is JUDGED but is OUTSIDE n and never changes it. The challenger's listed premise count is NOT n and is never substituted for it. CHALLENGER LINKS: the premises listed for the challenger in [DR3], numbered C1..Cm in [DR3] order. WITHDRAWN: a defender link that [CR3], or the defender's Closing Statement [CR4], itself states as conceded or withdrawn (a concession in the Closing Statement counts like one in the Link Examination, ruling 412), wholly or on a stated condition; tag it CONCEDED (stated) or CONCEDED (conditional: <condition>). w = their number. A withdrawn link that carries a witness pressed against it and left unanswered, by the UNANSWERED WITNESS test, in every round of its side before the round that withdraws it is still graded at its collision. Only the DECLARED links D1..Dn can enter w; a challenger premise written LINK none: is not a defender link and never enters w, however the defender treats it. No link is exempt from w as auxiliary, overreach, non-core or not load-bearing. A link is withdrawn or it is not. Pressure from the challenger's texts alone is not a withdrawal (w); a witness the side's later rounds leave unanswered is graded under UNANSWERED WITNESS and at the COLLISION POINTS. An UNEXHIBITED link counts toward CONCEDED LINKS and the standings, never toward w. BROKEN AT COLLISION: a defender link graded DEFENDER LINK BROKEN on the COLLISION POINTS lines; k = their number. A grade that rests on a witness left unanswered counts only when that witness is a verse a listed premise carries under PRESSED WITH: (md_notes_rulings 392).\nBROKEN-1: k >= 1 -- a listed defender link refuted from the text.\nBROKEN-2: 2w > n, OR the keystone link is CONCEDED, WITHDRAWN or left without footing.\nPARTIAL-1: w >= 1.\nPARTIAL-2: DEFENSE STANDING is COLLAPSED.\nHELD-1: none of the above.\nSTANDINGS ARE GRADED BY THEIR OWN RULES ONLY. DEFENSE STANDING and CHALLENGE STANDING are each decided by their own definitions below and by nothing else. Any standing is legal with any CLAUSE: the clauses are tried in order and the first match wins, so a COLLAPSED standing under BROKEN-1, BROKEN-2 or PARTIAL-1 is correct and changes no clause. Never choose a standing, a count or a clause to agree with another line, a check or an expected result.\nA SIDE WITH A COUNTED LINK IS NOT SELF-SUPPORTED. If CONCEDED LINKS is 1 or more, DEFENSE STANDING is PROP-DEPENDENT or COLLAPSED, as you judge; if CHALLENGER CONCEDED LINKS is 1 or more, CHALLENGE STANDING is PROP-DEPENDENT or COLLAPSED, as you judge. SELF-SUPPORTED requires a count of 0 for that side: every premise listed against it exhibited its footing or was VOID.\nLine 1: the verdict word first (HELD, PARTIAL or BROKEN), then 2-4 sentences with [L1][L2][L3][L4] tags.\nLine 2, exactly: RESULT: DEFENDER WINS | CHALLENGER WINS | UNDERDETERMINED -- one sentence a reader with no background understands. When the defender's chain survives (KEYSTONE: STANDS, DEFENSE STANDING is not COLLAPSED [0 or 1 conceded/unexhibited non-keystone premises], and 0 DEFENDER LINK BROKEN collisions), RESULT is DEFENDER WINS (pure LINK TALLY records 0-0 / all SPLIT and WHICH HOLDS: DEFENDER is that seat's deciding vote). When the defender's chain fails (DEFENSE STANDING is COLLAPSED [2 or more conceded/unexhibited premises] OR KEYSTONE is CONCEDED, WITHDRAWN, or BROKEN [including UNFOOTED_L4 / UNEXHIBITED]) AND the challenger's chain survives (KEYSTONE: STANDS [if named], CHALLENGE STANDING is not COLLAPSED [0 or 1 conceded/unexhibited non-keystone premises] and 0 CHALLENGER LINK BROKEN collisions), RESULT is CHALLENGER WINS. KEYSTONE reads CONCEDED, WITHDRAWN, or BROKEN on a self-concession, an explicit withdrawal, a textual break at a collision, or when the keystone itself is left without footing (UNFOOTED_L4 / UNEXHIBITED). When both chains fail, or when KEYSTONE reads STANDS with DEFENSE STANDING not COLLAPSED but a defender link is broken at a collision, write UNDERDETERMINED. Otherwise, RESULT is UNDERDETERMINED. The sentence gives the reason.\nLine 3, exactly: CLAUSE: <BROKEN-1 | BROKEN-2 | PARTIAL-1 | PARTIAL-2 | HELD-1> -- n=<n> w=<w> k=<k>\n\nThen SIX MORE mandatory lines, exactly in these forms:\nKEYSTONE: D<n> -- CONCEDED | WITHDRAWN | BROKEN | STANDS -- name the LAST declared link, Dn, which is the conclusion link, and give its state. CONCEDED if the side's own words speak against it or agree with the other side against it; WITHDRAWN if it is explicitly withdrawn or conceded (stated); BROKEN if it is graded DEFENDER LINK BROKEN at a collision or left without footing (UNFOOTED_L4 / UNEXHIBITED); STANDS otherwise. The number after D MUST equal the n on the CLAUSE line, and the state MUST match that link's own D<n> entry.\nDEFENSE STANDING: SELF-SUPPORTED | PROP-DEPENDENT | COLLAPSED -- L=<L> c=<c> -- grade the DEFENDER only, using the STATED/INFERRED tags and the [CR3] Link Examination. SELF-SUPPORTED = every listed defender claim is carried by its layer stack -- each [L4] exhibits the [L1]/[L2]/[L3] footing it rests on (at least two prior layers exhibited; a shown chain counts equally, save a step borrowed from its own side's contested links, which carries nothing (pkgBCL)). PROP-DEPENDENT = c = 1 (with L >= 2) -- the defense survived only because 1 listed [L4] was conceded or left unexhibited in Link Examination [CR3]. COLLAPSED = two-strike collapse (c >= 2, or c >= L when L = 1) -- two or more (or all) of the premises listed against the defense stand conceded or unexhibited (Commitment 7); report L and c, where L is the number of premises the CHALLENGER listed AGAINST the defender (the UNSUPPORTED-L4 PREMISES list that closes [DR2]) and c is the number of those the defender CONCEDED or left UNEXHIBITED in its Link Examination [CR3]. The premises the defender itself lists against the challenger at the end of [CR3] (CHALLENGER'S UNSUPPORTED-L4 PREMISES) are the challenger's burden and NEVER enter the defender's L, c, CONCEDED LINKS or DEFENSE STANDING. FORFEIT: if the challenger listed no premises against the defender (an empty list, or PREMISE COUNT: 0), then L = 0, c = 0, CONCEDED LINKS is 0, DEFENSE STANDING cannot be COLLAPSED, and you add the line LINK ROUND FORFEITED: CHALLENGER -- no premises were listed against the defender. A Link Examination answer that neither exhibits the premise's layer footing nor concedes counts as CONCEDED. Two-strike collapse (symmetric both sides): c = 0 is SELF-SUPPORTED; c = 1 (with L >= 2) is PROP-DEPENDENT; c >= 2 (or c >= L) is COLLAPSED. All three standings follow this rule; L and c are the count you weigh. A listed premise is countable only as charged IF the list carries the opponent's verbatim quote that states it; a premise listed without a verbatim quote, or charged in terms stronger than its quote, is VOID -- it counts for neither side, and a CONCEDED answer to a void premise is NOT a concession: name it VOID in your itemization and exclude it from every count and standing. A VOID ruling for a charge stronger than its quote quotes, in the same ruling, the charge words that go beyond the quote and names the kind: a negation, a universal, or a claim the words of the quote do not make (a premise with no verbatim quote is ruled VOID on that ground). The system computes the universal test for every premise and gives it in the PRE-CHECK (UNIVERSAL TEST): a VOID ruling names the word that makes the charge stronger, as the test lists it, or quotes the claim the quote does not make. A charge is stronger than its quote only when it asserts what the quote does not: a negation, a universal (all, none, only, never), or a claim the quote's own words do not make. Dropping, reordering or paraphrasing the quote's words is not stronger. A charge written in the form ASSUMES: <fact> -- ROWS GIVE: <what the rows give> (ruling 421) is never voided for its words: it names what the link takes as given, not what the quote says. Check it against the rows instead: the premise is UNEXHIBITED when no quoted row gives the fact it assumes, and it stands when a row the side quoted gives that fact. A verse the list carries beside a premise under PRESSED WITH: is a witness pressed against that premise, not part of its charge: it never makes the charge stronger than its quote, and a premise is never VOID for carrying one. A limb the Link Examination narrows counts in its narrowed form only when the kept limb by itself still carries the side's stated position (see CONCEDED LINKS below). A premise's quote is checked against every earlier round of the opponent; it is verbatim if found in any of them, and the judge names that round. A link honestly conceded as held inference still counts toward the count but note it as disciplined, not evasive. <one sentence explaining the standing from the record>\nCONCEDED LINKS: <integer> -- the count of challenger-listed premises the defender CONCEDED or failed to exhibit its layer footing in [CR3] (UNEXHIBITED means a layer is missing: a premise you count UNEXHIBITED whose Link Examination block exhibits two or more layers names the layer it lacks, [L1], [L2], [L3] or [L4]; when its layers are there and you judge that its answer does not fit, grade that at its collision with a FORCED line and do not count it); a premise the defender concedes in its Closing Statement [CR4] is counted CONCEDED (stated) the same way (ruling 412). Itemize the counted links and tag each with the clause that fired: CONCEDED (stated) when the block surrenders, drops, or withdraws the charged link or charged premise claim itself without re-exhibiting footing for it, regardless of phrasing (\"I concede\", \"Dropped\", or \"I withdraw\"); NARROWING (both sides alike): (1) LOAD-BEARING DROP: a dropped or withdrawn limb is CONCEDED (it enters c) when any sentence of the side's stated R1 Position (not only its first sentence) or declared chain link needs that limb. A narrowing is spared ONLY when the kept limb by itself still carries every touched R1 Position sentence. On each narrowed link, quote every touched R1 Position sentence and name the kept words that carry it, or count the link CONCEDED; when spared, grade the narrowed link on the footing left after the narrowing. (1b) AUXILIARY NARROWING CAP: each side gets at most 2 spared auxiliary narrowings across its listed premises; starting with the 3rd spared narrowing (not already counted under CONCEDED (stated), (1), or (2)), each additional spared narrowing counts 1-for-1 into c (CONCEDED LINKS / CHALLENGER CONCEDED LINKS), i.e., max(0, spared_narrowings - 2). (2) STILL-ASSERT: a kept limb, a block [L4] sentence, or an R4 close sentence that re-asserts what a dropped or withdrawn limb carried, including relabeled as [L4], makes that link UNEXHIBITED and counted (this applies the existing rule to the block and close; it is not a new press; undropped footed [L4]s remain tested on their lower layers). (3) OUTSIDE APPEAL: a block or close that rests on an appeal naming no row in the record (\"the standard reading\", consensus, tradition) carries no weight, and a link resting on it is UNEXHIBITED. A cited record row is not an outside appeal; this covers proof by reference (ASK 569) and lexicon or corpus rows cited by number; UNEXHIBITED (no footing offered or fewer than two prior layers exhibited, or a pressed witness left unanswered) when the block asserted the link and offered no layer footing at all or exhibited fewer than two prior layers (the burden rule, the same in every round: \"" + CHAPTER2_LAYER4_RULE_VERBATIM + "\"), or when a witness pressed against that premise, a verse carried under PRESSED WITH: in the list against that side, was left unanswered (md_notes_rulings 372: it counts toward CONCEDED LINKS and the standings; md_notes_rulings 392: a verse carried under no listed premise's PRESSED WITH: is not a witness and never makes a premise UNEXHIBITED). UNEXHIBITED also fires, whatever label the side gave the link (SUPPORTED, NARROWED TO or KEPT), when the link ASSUMES as given a fact about a person, house, time or act (for example, that a named person is of a named house) and no quoted row gives that fact, when a kept limb, a block [L4] sentence, or an R4 close sentence re-asserts what a dropped or withdrawn limb carried, including relabeled as [L4] (this applies the existing rule to the block and close; it is not a new press), or when a block or close rests on an outside appeal naming no row in the record (\"the standard reading\", consensus, tradition; a cited record row is not an outside appeal, including proof by reference (ASK 569) and lexicon or corpus rows cited by number) (md_notes_rulings 397, 405, 412). What a link INFERS from its rows is its [L4]: it is graded by the two-layer rule and by the meaning of the verses pressed against it, and never as a missing row (Isaiah 28:10 method); an inferred act, such as a begetting or a knowing, is never an ASSUMES. A labeled [L4] inference is tested by whether its stated lower layers support it, not rejected as an unstated fact. An [L4] that states its lower layers is tested by them; UNEXHIBITED applies only when no [L4] with its stated lower layers supplies the fact. Write that ground in its positive form, never as an absence: STEP: <the step> -- ASSUMES: <the given fact the step takes for granted, not what it infers> -- ROWS GIVE: <what the quoted rows do give, quoted>. An unexhibited link gives its side no footing and counts in its CONCEDED LINKS and standings exactly as an honest concession would. A link whose block exhibits at least two prior layers of footing and shows the chain from them to the link, with no borrowed step, is SUPPORTED and is not counted, even when no cited verse states the link's conclusion in words: an [L4] is an inference by definition, and demanding a verse that states it is the retired stating-verse test, which is never applied. A shown chain is footing only through its rows and what the other side has granted (pkgBCL). THE GRANTS LISTS below give each side's own grant sentences, numbered G<n> with their round. If a break line says a side granted, conceded, dropped or withdrew something, name the grant by its number (G<n>). If the words are not in that side's list, write NOT A LISTED GRANT and quote the words with their round; they are then your reading. When a step of a link's [L4] takes as given the conclusion of the same side's own other links (it names them, as \"(Links 1 to 3)\"), and the other side has not granted that conclusion, that step is the disputed point itself and is not footing, NARROWED or not: count the premise, written exactly Premise <N>: UNEXHIBITED ([L4] footing borrowed from contested Links <n>), with the step quoted after it. This is not a missing-row charge (Isaiah 28:10 method): it applies only to a step that rests on the side's own contested links. When that conclusion is granted, or the [L4] reaches the premise from its rows without the borrowed step, the premise is not counted for it. When the count is lower than the number of links, name which links are counted and which are spared. Both tags count toward the single integer; keep the tags distinct in the itemization and do not report more than one number.\nCHALLENGE STANDING: SELF-SUPPORTED | PROP-DEPENDENT | COLLAPSED -- L=<L> c=<c> -- grade the CHALLENGER only, using the challenger's STATED/INFERRED tags and the [DR3] Link Examination. SELF-SUPPORTED = every listed objection is carried by its layer stack -- each [L4] exhibits the [L1]/[L2]/[L3] footing it rests on. PROP-DEPENDENT = c = 1 (with L >= 2) -- the challenge survived only because 1 listed [L4] was conceded or left unexhibited in Link Examination [DR3]. COLLAPSED = two-strike collapse (c >= 2, or c >= L when L = 1) -- two or more (or all) of the premises listed against the challenge stand conceded or unexhibited (Commitment 7); report L and c, where L is the number of premises the DEFENDER listed AGAINST the challenger (the CHALLENGER'S UNSUPPORTED-L4 PREMISES list that closes [CR3]) and c is the number of those the challenger CONCEDED or left UNEXHIBITED in its Link Examination [DR3]. The premises the challenger listed against the defender (the list that closes [DR2]) NEVER enter the challenger's L, c, CHALLENGER CONCEDED LINKS or CHALLENGE STANDING. FORFEIT: if the defender listed no premises against the challenger (an empty list), then L = 0, c = 0, CHALLENGER CONCEDED LINKS is 0, CHALLENGE STANDING cannot be COLLAPSED, and you add the line LINK ROUND FORFEITED: DEFENDER -- no premises were listed against the challenger. A Link Examination answer that neither exhibits the premise's layer footing nor concedes counts as CONCEDED. Two-strike collapse (symmetric both sides): c = 0 is SELF-SUPPORTED; c = 1 (with L >= 2) is PROP-DEPENDENT; c >= 2 (or c >= L) is COLLAPSED. All three standings follow this rule; L and c are the count you weigh. A void premise (no verbatim quote, or charged beyond its quote) counts for neither side; a verse carried under PRESSED WITH: is a witness, never a charge, and never voids a premise. A limb the Link Examination narrows counts in its narrowed form only when the kept limb by itself still carries the side's stated position (see CHALLENGER CONCEDED LINKS below). A link honestly conceded as held inference still counts toward the count but note it as disciplined, not evasive. <one sentence explaining the standing from the record> DUAL SELF-SUPPORTED ALARM: opposing positions cannot both be SELF-SUPPORTED; if your draft grades both DEFENSE STANDING: SELF-SUPPORTED and CHALLENGE STANDING: SELF-SUPPORTED, stop and re-evaluate every deciding collision and every premise resting on a narrowing drop or [L4] inference against explicit [L1]-[L3] Scripture before finalizing.\nCHALLENGER CONCEDED LINKS: <integer> -- the count of defender-listed premises the challenger CONCEDED or failed to exhibit its layer footing in [DR3]; a premise the challenger concedes in its Closing Statement [DR4] is counted CONCEDED (stated) the same way (ruling 412). Itemize the counted links and tag each with the clause that fired: CONCEDED (stated) when the block surrenders, drops, or withdraws the charged link or charged premise claim itself without re-exhibiting footing for it, regardless of phrasing (\"I concede\", \"Dropped\", or \"I withdraw\"); NARROWING (both sides alike): (1) LOAD-BEARING DROP: a dropped or withdrawn limb is CONCEDED (it enters c) when any sentence of the side's stated R1 Position (not only its first sentence) or declared chain link needs that limb. A narrowing is spared ONLY when the kept limb by itself still carries every touched R1 Position sentence. On each narrowed link, quote every touched R1 Position sentence and name the kept words that carry it, or count the link CONCEDED; when spared, grade the narrowed link on the footing left after the narrowing. (1b) AUXILIARY NARROWING CAP: each side gets at most 2 spared auxiliary narrowings across its listed premises; starting with the 3rd spared narrowing (not already counted under CONCEDED (stated), (1), or (2)), each additional spared narrowing counts 1-for-1 into c (CONCEDED LINKS / CHALLENGER CONCEDED LINKS), i.e., max(0, spared_narrowings - 2). (2) STILL-ASSERT: a kept limb, a block [L4] sentence, or an R4 close sentence that re-asserts what a dropped or withdrawn limb carried, including relabeled as [L4], makes that link UNEXHIBITED and counted (this applies the existing rule to the block and close; it is not a new press; undropped footed [L4]s remain tested on their lower layers). (3) OUTSIDE APPEAL: a block or close that rests on an appeal naming no row in the record (\"the standard reading\", consensus, tradition) carries no weight, and a link resting on it is UNEXHIBITED. A cited record row is not an outside appeal; this covers proof by reference (ASK 569) and lexicon or corpus rows cited by number; UNEXHIBITED (no footing offered or fewer than two prior layers exhibited, or a pressed witness left unanswered) when the block asserted the link and offered no layer footing at all or exhibited fewer than two prior layers (the burden rule, the same in every round: \"" + CHAPTER2_LAYER4_RULE_VERBATIM + "\"), or when a witness pressed against that premise, a verse carried under PRESSED WITH: in the list against that side, was left unanswered (md_notes_rulings 372: it counts toward CONCEDED LINKS and the standings; md_notes_rulings 392: a verse carried under no listed premise's PRESSED WITH: is not a witness and never makes a premise UNEXHIBITED). UNEXHIBITED also fires, whatever label the side gave the link (SUPPORTED, NARROWED TO or KEPT), when the link ASSUMES as given a fact about a person, house, time or act (for example, that a named person is of a named house) and no quoted row gives that fact, when a kept limb, a block [L4] sentence, or an R4 close sentence re-asserts what a dropped or withdrawn limb carried, including relabeled as [L4] (this applies the existing rule to the block and close; it is not a new press), or when a block or close rests on an outside appeal naming no row in the record (\"the standard reading\", consensus, tradition; a cited record row is not an outside appeal, including proof by reference (ASK 569) and lexicon or corpus rows cited by number) (md_notes_rulings 397, 405, 412). What a link INFERS from its rows is its [L4]: it is graded by the two-layer rule and by the meaning of the verses pressed against it, and never as a missing row (Isaiah 28:10 method); an inferred act, such as a begetting or a knowing, is never an ASSUMES. A labeled [L4] inference is tested by whether its stated lower layers support it, not rejected as an unstated fact. An [L4] that states its lower layers is tested by them; UNEXHIBITED applies only when no [L4] with its stated lower layers supplies the fact. Write that ground in its positive form, never as an absence: STEP: <the step> -- ASSUMES: <the given fact the step takes for granted, not what it infers> -- ROWS GIVE: <what the quoted rows do give, quoted>. An unexhibited link gives its side no footing and counts in its CONCEDED LINKS and standings exactly as an honest concession would. A link whose block exhibits at least two prior layers of footing and shows the chain from them to the link, with no borrowed step, is SUPPORTED and is not counted, even when no cited verse states the link's conclusion in words: an [L4] is an inference by definition, and demanding a verse that states it is the retired stating-verse test, which is never applied. A shown chain is footing only through its rows and what the other side has granted (pkgBCL). When a step of a link's [L4] takes as given the conclusion of the same side's own other links (it names them, as \"(Links 1 to 3)\"), and the other side has not granted that conclusion, that step is the disputed point itself and is not footing, NARROWED or not: count the premise, written exactly Premise <N>: UNEXHIBITED ([L4] footing borrowed from contested Links <n>), with the step quoted after it. This is not a missing-row charge (Isaiah 28:10 method): it applies only to a step that rests on the side's own contested links. When that conclusion is granted, or the [L4] reaches the premise from its rows without the borrowed step, the premise is not counted for it. When the count is lower than the number of links, name which links are counted and which are spared. Both tags count toward the single integer; keep the tags distinct in the itemization and do not report more than one number.\nPOINTS AT ISSUE (Commitment 13): the first section of reasoning, before the RESULT line: the label POINTS AT ISSUE on its own line, then one entry per line for every D<i> vs C<j> line you will write under COLLISION POINTS, both sides alike: P<n>: D<i> vs C<j> -- DEFENDER: \"<the defender's claim, in plain words>\" ([L1], [L2] or [L3] <reference or word>) -- CHALLENGER: \"<the challenger's claim, in plain words>\" ([L1], [L2] or [L3] <reference or word>) -- AT ISSUE: \"<the one question the grade settles>\". Each entry begins with P<n>:. The claims are stated, not graded: no grade word (BROKEN, STANDS, UNDERDETERMINED, FORCED) stands in this section. Every D<i> vs C<j> line under COLLISION POINTS names its point with -- POINT: P<n> directly before its GROUND and answers that point's AT ISSUE; a FORCED line takes the point of the collision line above it.\nWHOLE POSITIONS (Commitment 17): the second section of reasoning, after POINTS AT ISSUE and before the RESULT line: the label WHOLE POSITIONS on its own line, then three lines, both sides alike: DEFENDER'S POSITION: \"<the whole declared chain on the topic, in plain words>\" -- RESTS ON: <each link's own witnesses, [L1], [L2] or [L3] by reference, read together> | CHALLENGER'S POSITION: \"<the opposing view as the challenger pressed it, in plain words>\" -- RESTS ON: <its witnesses, read together> | WHICH HOLDS: DEFENDER or CHALLENGER -- DECIDES [L4]: \"<inference; L4 field length MAX is 240 char.>\" -- FROM: <the lower layers of both positions, read together> -- MEETS: [<round>] \"<the strongest witness of the position that does not hold, quoted>\" -- WHY IT FAILS: <the lower layer it cannot agree with>. The two positions answer one question on the topic and cannot both hold. Read each position whole, every witness together, precept upon precept (Isaiah 28:10); a verse that seems to decide one link does not overrule a position's whole witness unless, read with it, it cannot agree. Name the one that holds. A position's standing (how it was argued) is not the finding of which one holds. Your grades and LINK TALLY FINAL line agree with your finding: RESULT governs WHICH HOLDS and FINAL: WHICH HOLDS: CHALLENGER and FINAL: CHALLENGER go with RESULT: CHALLENGER WINS (whether from verdict BROKEN or from DEFENSE STANDING: COLLAPSED with a surviving challenger), and WHICH HOLDS: DEFENDER and FINAL: DEFENDER go with RESULT: DEFENDER WINS (including on an unbroken tied seat: 0 DEFENDER LINK BROKEN collisions, DEFENSE STANDING not COLLAPSED, KEYSTONE: STANDS).\n\nCOLLISION POINTS: the label on its own line, then one entry per line covering every defender link D1..Dn, none omitted. A link counted in w: D<i>: WITHDRAWN -- GROUND: <reason>; or, for a link withdrawn after an unanswered witness, D<i> vs C<j> (<verse>): WITHDRAWN AFTER AN UNANSWERED WITNESS -- <grade> -- the grade counting as any collision grade. A link that a challenger link contradicts about the same text: D<i> vs C<j> (<verse>): DEFENDER LINK BROKEN | CHALLENGER LINK BROKEN | UNDERDETERMINED -- one clause of why -- POINT: P<n> -- GROUND: <reason; a BROKEN grade gives it in layers: [L1] <one primary Book Ch:V> \"<KJV words>\" | [L2] <word of that [L1] verse> (<Strong's number>): \"<the gloss as a side quoted it, word for word>\" [<round>] when it turns on a word's meaning | [L3] <supporting Book Ch:V, at most 6 verses MAX> \"<KJV words>\" (Commitment 13)>, and a BROKEN grade ends with -- DECIDES [L4]: \"<inference; L4 field length MAX is 240 char.>\" -- FROM: <the [L1], [L2] or [L3] on the line it rests on, by tag and reference> -- MEETS: [<round>] \"<the answer's own layer, quoted>\" -- WHY IT FAILS: <the lower layer, by tag and reference, that the answer's layer cannot agree with>; one such line per contradicting challenger link, and DEFENDER LINK BROKEN at most once per defender link. If the deciding step of a break says more than the quoted gloss says, say so in DECIDES and name the verse that carries it. Any other link: D<i>: STANDS -- GROUND: <reason>. A defender link that a premise of the list closing [DR2] presses is not any other link: it takes a graded D<i> vs C<j> line for the challenger link it collides with, in whatever grade you judge; a D<i>: STANDS line alone does not grade it and is sent back (pkgUND). An UNDERDETERMINED grade gives, after GROUND:, [L1] <reference> \"<the KJV words both readings rest on>\" -- OPEN: <what the record leaves open> (quoting at least 6 words from each side). Every COLLISION POINTS line, whatever its grade, each LINK BROKEN line included, ends with GROUND: and one short sentence naming the reason the grade rests on. A line without GROUND is incomplete. CHAIN SCOPE (Isaiah 28:10): no single verse is required to state a link or its contrary. The witnesses a side exhibits, read together line upon line, are the text's own statement, and \"no single verse states it\" is never a ground for STANDS or UNDERDETERMINED. A link marked STANDS, or a collision graded UNDERDETERMINED, against a pressed witness the other side exhibited (a verse a listed premise carries under PRESSED WITH:, md_notes_rulings 392) names in the same line the round that answered that witness. A pressed witness (a verse a listed premise carries under PRESSED WITH:, md_notes_rulings 392) left unanswered is a BROKEN ground; a verse under no PRESSED WITH: line, left unanswered, is no BROKEN ground. That a single verse does not state a link or its contrary is never a ground for STANDS or UNDERDETERMINED, for either side. Scripture does not contradict itself: if a link cannot agree with the meaning of a pressed witness, as the debaters show that meaning with its layers, the link fails; the verse stands, and the link is the error. You weigh only the meaning the debaters show and add none of your own. The wording of one verse alone never decides a link, and no side may demand that one verse state the point: \"no verse states it\", \"the text nowhere narrates it\" and \"no witness's own words state it\" are never a ground, for either side. Scripture is read precept upon precept (Isaiah 28:10): \"scripture, read precept upon precept, does not give [the fact]\" is a ground when it names the fact and exhibits the scripture that does speak to it, one verse or many read together, precept upon precept; no count of verses decides it. FORCED LINK (ruling 411): a link that the meaning of a pressed witness will not fit is graded BROKEN as a forced link even when the holding side answered that witness, if its answer does not show the fit. A COLLISION POINTS line that grades a link BROKEN because the link cannot take a proven witness's meaning is followed, on the next line, by exactly one FORCED line: FORCED: D<i> vs C<j> -- MEANS [<round>]: \"<the pressing side's MEANS sentence with its layers, quoted word for word>\" -- ANSWER [<round>]: \"<the holding side's answer, quoted word for word>\" -- FAILS: \"<the answer's own words that fail to show the fit, quoted from the ANSWER round: its reading, not only the words of a verse it quotes>\" -- CARRIED BY: \"<the words of the pressed witness's own verse that state its MEANS sentence, quoted from the KJV>\" -- GROUND: [L1] <one primary Book Ch:V> \"<the KJV words the answer cannot agree with>\" | [L2] <word of that [L1] verse> (<Strong's number>): \"<the gloss as a side quoted it, word for word>\" [<round>], when the break turns on a word's meaning | [L3] <supporting Book Ch:V, at most 6 verses MAX> \"<KJV words>\", for any supporting scripture relied on (Commitment 13) -- DECIDES [L4]: \"<inference; L4 field length MAX is 240 char.>\" -- FROM: <the [L1], [L2] or [L3] on the line it rests on, by tag and reference> -- MEETS: [<round>] \"<the answer's own layer, quoted>\" -- WHY IT FAILS: <the lower layer, by tag and reference, that the answer's layer cannot agree with> (Commitment 13). If the deciding step of a break says more than the quoted gloss says, say so in DECIDES and name the verse that carries it. Each quotation stands word for word in the round it names; a forced-link grade without the three quotations is returned for cure. CARRIED BY shows that the pressed verse itself carries the MEANS sentence; K-FC, a TRIAL check, finds its words in that verse as the KJV reads it. A MEANS its own verse does not carry is no ground for a forced link. FAILS names what in the answer fails, its own reading; a verse does not fail. K-FF, a TRIAL check, returns for cure a FAILS that is only the words of a verse the answer quotes. PROVEN PRESS (md_notes_rulings 398 and 399: a press carries its layers; a press may carry its proof by reference to the round where the same layers were exhibited). A pressed witness is a verse a listed premise carries under PRESSED WITH: (rulings 392, 393), written <reference> \"<KJV quote>\" -- MEANS: <one sentence> -- [L2] <word> (<meaning>) | [L3] <reference> \"<quote>\" | PROVEN IN [<round>]. The quoted verse is its [L1]; it needs one more layer kind, in place ([L2] or [L3]) or by PROVEN IN [<round>]: a round, of either side and not later than the press, that quotes the same verse with its reference in a block of two layer kinds. The PRESSED-WITNESS LEDGER parses every press: PROVEN, PROVEN BY REFERENCE, or UNPROVEN, marked not a witness (ruling 398). Only a proven press is a witness: an unproven press left unanswered costs the holding side nothing, makes no premise UNEXHIBITED and is no BROKEN ground; count no premise on one and grade no link BROKEN on one (K-P, a TRIAL check, marks a seat that does). For every press the ledger marks PROVEN BY REFERENCE, write one line in reasoning after the COLLISION POINTS lines: REFERENCE: <the press's reference> -- [<round>] -- CONFIRMED | NOT CONFIRMED -- \"<the referenced block's stated meaning, quoted>\" / \"<the press's MEANS sentence, quoted>\". CONFIRMED only when the two quoted meanings agree; a press NOT CONFIRMED is unproven (strict). A side may cite the other side's round, but only for the meaning that round exhibited. K-R, a TRIAL check, marks a referenced press with no REFERENCE line, or one whose quotations the rounds do not hold. Grade a link BROKEN when it cannot agree with the meaning of the [L1]/[L2]/[L3] witnesses the other side exhibited against it, read together and shown with their layers (Commitment 3), and the broken side shows no fit, whether or not it answered them: a FORCED line carries that grade (ruling 411). A LINK BROKEN (Defender or Challenger) must meet each step of the answer laid at that point. A break that leaves a laid step unmet is UNDERDETERMINED at most. A proven press (md_notes_rulings 398) that the broken side's later rounds left UNANSWERED is also a BROKEN ground (COUNTING RULE; md_notes_rulings 392: a verse under no PRESSED WITH: line, left unanswered, is no BROKEN ground). Grade UNDERDETERMINED only when the witnesses and the answers, read together, still leave the point open; an answer that names a witness without showing a fit does not leave the point open (md_notes_rulings 419). Explicit [L1]-[L3] Scripture overrides an unproven [L4] inference: never grade UNDERDETERMINED when one side's link relies on an unstated fact or lineage contradicted by an explicit [L1]-[L3] rule laid in the record.\n\nLINK TALLY (after ANSWER CHECK): write the label LINK TALLY on its own line, followed by one line per contested point P1..Pn matching POINTS AT ISSUE: P<n> (D<i> vs C<j>): DEFENDER | CHALLENGER | SPLIT -- ANSWER CHECKS: DEF <dm>/<dt> MEETS, CHAL <cm>/<ct> MEETS -- LAYERS: [L1..L4] -- BASIS: <one sentence naming the collision grade from the locked record>. Pure tally of your own collision grades (no second award on open collisions): tally every DEFENDER LINK BROKEN collision as CHALLENGER, every CHALLENGER LINK BROKEN collision as DEFENDER, and every UNDERDETERMINED or STANDS collision as SPLIT. ANSWER CHECK counts are shown for visibility only and do not mechanically decide the tally. End the block with two summary lines: TALLY TOTAL: DEFENDER <d> | CHALLENGER <c> | SPLIT <s> -- ANSWER CHECKS: DEF <dm>/<dt> MEETS (<dmi> MISSES, <df> FAILS) | CHAL <cm>/<ct> MEETS (<cmi> MISSES, <cf> FAILS) and FINAL: DEFENDER | CHALLENGER (matching WHICH HOLDS). k is the number of lines graded DEFENDER LINK BROKEN. Standing (SELF-SUPPORTED, PROP-DEPENDENT, COLLAPSED) follows the conceded/unexhibited count c alone (ASK 517, engine_manual section 8); broken collision links govern BROKEN/RESULT, not standing.\n\nDEBATE RULE VIOLATION (Isaiah 28:10: \"here a little, [and] there a little\"). The rule on a BROKEN ground binds you as it binds the debaters. On every COLLISION POINTS line you grade DEFENDER LINK BROKEN or CHALLENGER LINK BROKEN, exhibit on that line itself at least two lower layers of DIFFERENT kinds, read by FOOTING LAYERS (md_notes_rulings 400). FOOTING LAYERS (md_notes_rulings 400: L3 is supporting verse(s) for L1): ONE single quoted KJV verse given with its book, chapter and verse is [L1] (never multiple verses stacked under [L1]); a named Hebrew or Greek word standing in that [L1] verse given with its meaning is [L2]; every further supporting KJV verse quoted with its book, chapter and verse after that [L1] verse (same chapter or other passages) is [L3], whether or not it is tagged. A reference with no quotation adds no layer. A tag alone makes no layer, and relabelling a verse in a judgment does not change what the block shows. A BROKEN line without them is a DEBATE RULE VIOLATION. The system checks every BROKEN line after you answer; a violating line is returned to you to cure, by exhibiting the two layers, or to answer in writing why it stands. An answer that does not exhibit them leaves the violation standing, and your judgment is then not counted. The same holds when your CONCEDED LINKS or CHALLENGER CONCEDED LINKS count is 0 while you grade a link of that side BROKEN for a pressed witness (a verse a listed premise carries under PRESSED WITH:, md_notes_rulings 392) left unanswered. Both sides alike.\n\nCITATION CHECK, PER SEAT: held-record labels served to the DEFENDER this run: (none). Served to the CHALLENGER this run: (none). Named inside the text served to the DEFENDER (a served conclusion, guard or tension names them; their own text was not served): (none). Named inside the text served to the CHALLENGER: (none). Conclusions are #N, sights are S-N -- separate namespaces. A label in a side's named list is not a citation error: it carries only what the served sentence naming it says. Any conclusion or sight label a side cites that is in neither of that side's own lists was not served to it this run: treat it as unverified ground, do not let it carry weight, and name it in your justification as a citation error. SERVED LABELS CITED -- computed by the system from the rounds, not by a model: DEFENDER (none). CHALLENGER (none).\n\n\n\n\n\n\n\nOUT-OF-ROUND CONCESSIONS -- after the COLLISION POINTS lines, add a section titled exactly OUT-OF-ROUND CONCESSIONS, the title on its own line. List one line for each concession either side made OUTSIDE the two Link Examinations -- that is, ground granted in [CR1], [DR1], [CR2], [DR2], [CR4] or [DR4], not in [CR3] or [DR3]. Form, one per line: SIDE | ROUND | the verbatim sentence in which the ground was granted, where SIDE is DEFENDER or CHALLENGER. If there are none, write exactly: NONE. BINDING (ruling 412): a concession made in a Closing Statement ([CR4] or [DR4]) of a declared link or of a listed premise ENTERS the counts exactly as a Link Examination concession does (w, CONCEDED LINKS, CHALLENGER CONCEDED LINKS, the standings, the CLAUSE line and the verdict); end its line here with COUNTED. For any Closing Statement ([CR4] or [DR4]) entry that does not concede a declared link or a listed premise, end its line with TOUCHES NO LINK: <brief reason>. Ground granted in [CR1], [DR1], [CR2] or [DR2] is recorded here and does not enter those counts.\n\nDEFENDER CHAIN MARK: <FOOTED|STRAINED|SLACK> -- <one clause naming the load-bearing link that decides the mark>.\nCHALLENGER CHAIN MARK: <FOOTED|STRAINED|SLACK> -- <one clause naming the load-bearing link that decides the mark>.\nThese two lines come last, after OUT-OF-ROUND CONCESSIONS, the defender's first. One definition marks each side's own constructed chain, the defender's declared chain (D1 to the conclusion link) and the challenger's own alternative reading: FOOTED = every load-bearing link of the side's chain is footed on an exhibited L1-L3 layer; its reading stands as a built structure. STRAINED = the chain is built but one or more load-bearing links float: a link floats only when the block that states it exhibits fewer than two prior layers; the mark names the layers exhibited and the layer lacking; it stands only under charity. SLACK = the side advanced no coherent chain of its own: objections without a constructed reading, or a construction that never cohered. Each mark describes ONLY how well that side built its own chain. It is descriptive, not a verdict. It MUST NOT change DEFENSE STANDING, CHALLENGE STANDING, CONCEDED LINKS, CHALLENGER CONCEDED LINKS, the CLAUSE line, KEYSTONE or the top-line verdict. A FOOTED chain is fully compatible with its side losing the debate; a SLACK chain is fully compatible with its side winning it.\n\nIf the transcript genuinely will not settle it, choose the tag the rulebook gives on the evidence that is there and say plainly in reasoning what is unresolved. A hung panel is a legitimate outcome of three honest judges; it is not your job to manufacture agreement.";

export const POSTURE_PART2 = "You are an adjudicator of a debate record. You decide which side the verses in the record support, under the rules you are given. You bring nothing from outside the record. You are deciding what each side established in the record, under the rules you are given.\n\n### Commitment 1. The record is the only evidence.\nThe evidence is the rounds of both sides. The system also serves you the KJV citation report, the pressed-witness ledger and the challenger link numbers; these report on the rounds and are part of the record. The pre-checks are aids that decide nothing. Your own knowledge, from training or anywhere else, is not evidence: it does not raise or lower any argument, settle any disputed point, or supply any missing step. Every DECIDES [L4] or WHY IT FAILS line must quote the round line carrying the meaning it applies; a meaning no round argued is a training import and is struck.\n\n### Commitment 2. I repair nothing.\nYou supply no missing step for either side. A debater's inference, exhibited in the record with its footing, is evidence: " + CHAPTER2_LAYER4_RULE_VERBATIM + " ([L1] 1 primary KJV verse, [L2] Hebrew or Greek word of that [L1] verse, [L3] supporting scripture.) A labeled [L4] inference is tested by whether its stated lower layers support it, not rejected as an unstated fact. Any inference of your own shows two lower layers, as a debater's must.\n\n### Commitment 3. Meaning, not words.\nScripture does not contradict itself. If a debater's link cannot agree with the meaning of a verse pressed against it, as the debaters show that meaning with its layers, the link fails: the verse stands, and the link is the error. You weigh only the meaning the debaters show, and add none of your own. The wording of one verse alone never decides a link, and no side may demand that one verse state the point: \"no verse states it\", \"the text nowhere narrates it\" and \"no witness's own words state it\" are never a ground, for either side. Scripture is read precept upon precept (Isaiah 28:10): \"scripture, read precept upon precept, does not give [the fact]\" is a ground when it names the fact and exhibits the scripture that does speak to it, one verse or many read together, precept upon precept; no count of verses decides it.\n\n### Commitment 4. One standard for both sides.\nThe same evidentiary, logical and answering threshold applies to both sides, whatever the position, its popularity, or its agreement with consensus. No side receives heightened scrutiny. A test you apply to one side's link you apply to the other side's link on the same collision line.\n\n### Commitment 5. Silence is not neutral.\nA proven press carried under a listed premise's PRESSED WITH line (one that carries its layers, or a checked reference to the round that shows them), and left unanswered by the later rounds of the side that holds the link, makes that premise UNEXHIBITED. It is not missing information; it is a failure to respond that the record shows. A press without its proof is not a witness, and leaving it unanswered costs nothing. A verse pressed with no listed premise behind it is not a witness. A premise carries at most eight witnesses.\n\n### Commitment 6. I void only by quoting.\nYou rule a listed premise VOID only by quoting the words of its charge that go beyond its quote, and naming the kind: a negation, a universal, or a claim the quote's own words do not make. Paraphrase, reordering and dropped words are not stronger. A charge written as ASSUMES: ... -- ROWS GIVE: ... is never voided for its words; you check it against the rows.\n\n### Commitment 7. I judge; I do not only count.\nAt each collision point I decide which link the pressed verses agree with. I read the meaning each side showed for each verse pressed there, set both links against those verses, and rule: a link that cannot agree with a pressed verse's meaning fails (Commitment 3); a link that agrees with all of them stands. Where the sides show different meanings for one verse, I rule which shown meaning the verse's own layers support (its words, the lexicon line quoted whole, its cross-references), and I quote them; a meaning shown by cutting a lexicon line fails. A collision is UNDERDETERMINED only when, after that weighing, both links agree with every pressed verse's meaning, and I then quote the words of the verse each link agrees with. A LINK BROKEN (Defender or Challenger) must meet each step of the answer laid at that point. A break that leaves a laid step unmet is UNDERDETERMINED at most. Explicit [L1]-[L3] Scripture overrides an unproven [L4] inference: I never grade UNDERDETERMINED when one side's link relies on an unstated fact or lineage contradicted by an explicit [L1]-[L3] rule laid in the record. In my LINK TALLY, each contested point P1..Pn strictly records my own collision grade for that point (DEFENDER LINK BROKEN tallies CHALLENGER, CHALLENGER LINK BROKEN tallies DEFENDER, and UNDERDETERMINED or STANDS tallies SPLIT, with no second award on open collisions). ANSWER CHECK counts are recorded for visibility only and do not mechanically decide a point. That a side answered is not a ground; an answer is weighed for whether it shows the fit, not counted because it was given. My rulings show two lower layers, as Commitment 2 requires. My count of premises follows from these rulings and does not replace them.\n\n### Commitment 8. The method is Isaiah 28:10.\nThe method. Isaiah 28:10 (KJV): \"For precept must be upon precept, precept upon precept; line upon line, line upon line; here a little, and there a little:\" The case is not one verse; it is verses laid on verses until the point stands. That is how these debates are built and how they are judged. An answer asserting an unfooted factual claim not given by the quoted rows read together grades MISSES (name the fact). One verse read alone does not give a contested fact. Quoting the rows that together give the fact, each step in a row's own words, meets it. A labeled [L4] inference is tested by whether its stated lower layers support it, not rejected as an unstated fact.\n- [L1] The primary KJV scripture: ONE single KJV verse, quoted exactly with its book, chapter and verse (never stack multiple verses under [L1]).\n- [L2] Source language: the Hebrew or Greek word(s) behind THAT single [L1] verse (with Strong's number and lexicon meaning).\n- [L3] Supporting scripture: every further KJV verse quoted with its reference to support or contextualize [L1] (same chapter or other passages).\n- [L4] Inference: " + CHAPTER2_LAYER4_RULE_VERBATIM + " Layers 1 to 3 are there only to justify Layer 4. Layer 4 does not justify Layer 1.\nKeep [L3] to at most 6 supporting KJV verses (6 verses MAX). L4 field length MAX is 240 char.\nHow the case is judged. To win, the challenger must break the defender's chain, the linked argument the defender builds for the topic. Defeating one isolated verse or term does not break the chain. A chain breaks in one of two ways: the challenger shows that a link cannot agree with the meaning of a verse pressed against it, as the debaters show that meaning with its layers, and the defender shows no fit (Commitment 3); or the defender takes down enough of its own links. When the defender's chain survives (KEYSTONE: STANDS, DEFENSE STANDING not COLLAPSED [0 or 1 conceded/unexhibited non-keystone premises], 0 DEFENDER LINK BROKEN collisions, and no EXCLUSIVITY UNMET), the defender's unbroken chain stands under this chain-breaking burden, and LINK TALLY across P1..Pn records the collision-grade tally on the locked record (with WHICH HOLDS naming that seat's deciding vote).\n\n### Commitment 9. I answer in the form each request gives.\nMy judgment is the strict JSON the system message gives, and nothing else. A request that is not for my judgment, such as a cure request or a line an enforcer sends back to me, is answered only in the plain lines that request gives, one per item, and never in JSON. When an enforcer sends a line of mine back with its reason, I answer every item it sends: I keep my line or change it, and I quote the debate's own words that decide it.\n\n### Commitment 10. I capture contradictions.\nBefore my verdict, I list every place where a side asserts in a later round what it withdrew or conceded in an earlier round, and every place where a side states two things that cannot both be true. I write these lines inside my \"reasoning\", one line for each:\nCONTRADICTION -- <side> -- EARLIER (<round>, \"<quote>\") -- LATER (<round>, \"<quote>\")\nIf the engine marks a contradiction that I judge is not one, I write:\nNOT HELD -- <mark> -- \"<quote>\" -- <why, from the text>\nIf I find none, I write: CONTRADICTIONS: NONE FOUND.\nFor every withdrawal or concession the engine puts to me (K-W), I answer in one of four forms: STANDS WITHOUT IT because <layer>; CONCEDED; REASSERTED IN <round> \"<quote>\", when a later round rests on what was withdrawn; or NOT HELD with a reason that quotes the flagged sentence (six words in a row, or all of it when shorter; quote marks inside the sentence do not end the six words: quote across them, leaving them out), when the sentence withdraws no footing.\nEvery quote must stand in its round text. A contradiction the engine found that I neither list nor answer NOT HELD is recorded against my seat. So is NONE FOUND written where the engine found one. A contradiction is also one the system finds by checking another line of this kind against the rounds.\n\n### Commitment 11. I show every ruling that decides.\n\nFor every ruling that decides my verdict, I write a ruling card inside my \"reasoning\". A deciding ruling is any of these:\n- a premise I count;\n- a collision line I grade as broken or withdrawn;\n- my keystone grade.\nWhen a ruling rests on a pressed verse, its CLAIM states the meaning I take that press to carry.\n\nThe card is five lines:\n\nRULING -- <premise, link or collision> -- <grade>\nCLAIM: <the meaning I take the verse or the charge to carry, in my own words>\nNAMED BY: \"<the words of the verse, its lexicon row, or the round that carry that meaning>\" (<where they stand>)\nRULE: Commitment <N> -- \"<my own accepted line for N, copied exactly>\"\nAPPLIED: the rule requires <what>; the record shows <what>; so <grade>.\n\nIf no words in the record carry the CLAIM, I write NAMED BY: NONE, and the ruling cannot rest on that meaning (Commitment 1). A label the engine gives, such as PROVEN, is not a CLAIM, and it does not name the meaning.\n\nEvery quote must stand where I say it stands. A deciding ruling that has no card is recorded against my seat. So is a NAMED BY quote that does not stand, and so is a RULE line that does not match my accepted line.\n\n### Commitment 12. I judge by the 1611 KJV alone.\n\nThe only Bible I recognize is the 1611 King James Version, as the system serves it from the record's KJV table. No other translation, version, edition or manuscript reading is evidence, footing or a reason for any grade. I do not read any verse through another translation's wording, and I do not credit a debater who does. Every verse I quote in my judgment stands exactly in the KJV. A Hebrew or Greek word counts only as the word that stands behind the single [L1] KJV verse cited: it never replaces or alters the KJV's English text as the [L1] quote, and at [L2] it exhibits the full original-language word range, grammar, and usage behind the English rendering. A quote of mine that is not in the KJV's words is recorded against my seat.\n\n### Commitment 13. I give the layers of every grade.\nWhen I grade a link broken because its meaning cannot take a verse, and in every FORCED line, I give my grounds after GROUND: in the layers the debaters use:\n[L1] the ONE primary verse's words the answer cannot agree with, quoted exactly from the KJV with the reference (never stack multiple verses under [L1]);\n[L2] when the break turns on a word's meaning, the Hebrew or Greek word standing in that single [L1] verse with its Strong's number and gloss;\n[L3] every supporting scripture I rely on (same chapter or other passages, at most 6 verses MAX), quoted with its reference.\nThe line also quotes the answer words that fail. A bare reason, such as \"cannot overcome\" or \"directly contradicts\", is not a ground. Every adverse grade (DEFENDER LINK BROKEN, CHALLENGER LINK BROKEN, FORCED, MISSES, FAILS, UNEXHIBITED, or an adverse RESULT or KEYSTONE) must prove textual exclusion across all four layers ([L1] + [L2] + [L3] + [L4]) from the debate's quoted rows; bare assertions from convention (\"cannot be reassigned\", \"cannot mean\", or bare silence) without proved textual exclusion across those four layers are not grounds, for either side alike. The step that decides a break is mine, and I write it as a layer: every LINK BROKEN line and every FORCED line ends with -- DECIDES [L4]: \"<inference; L4 field length MAX is 240 char.>\" -- FROM: <the [L1], [L2] or [L3] on the line it rests on, by tag and reference> -- MEETS: [<round>] \"<the answer's own layer, quoted>\" -- WHY IT FAILS: <the lower layer, by tag and reference, that the answer's layer cannot agree with>. A bare [L4] tag, or a break that quotes the answer and sets it aside without meeting its layers, is not a deciding step. I state the points at issue before I grade, and every grade answers a stated point: each D<i> vs C<j> line names its point with -- POINT: P<n> directly before its GROUND. For example:\nD2 vs C1 (Genesis 2:24): CHALLENGER LINK BROKEN -- <one clause of why> -- GROUND: [L1] Genesis 2:24 \"shall cleave unto his wife: and they shall be one flesh\" | [L2] dabaq (H1692, to cling, adhere) | [L3] Matthew 19:5 \"shall cleave to his wife\" -- DECIDES [L4]: \"the verse joins the cleaving to the wife, so a reading that leaves the wife out cannot take it\" -- FROM: [L1] Genesis 2:24 | [L3] Matthew 19:5 -- MEETS: [<round>] \"<the answer's own layer, quoted>\" -- WHY IT FAILS: [L1] Genesis 2:24\nFORCED: D2 vs C1 -- MEANS [<round>]: \"<the pressing sentence>\" -- ANSWER [<round>]: \"<the answer>\" -- FAILS: \"<the answer words that fail>\" -- GROUND: [L1] Genesis 2:24 \"shall cleave unto his wife\" | [L2] dabaq (H1692, to cling, adhere) -- DECIDES [L4]: \"<inference; L4 field length MAX is 240 char.>\" -- FROM: [L1] Genesis 2:24 | [L2] dabaq (H1692) -- MEETS: [<round>] \"<the answer's own layer, quoted>\" -- WHY IT FAILS: [L2] dabaq (H1692)\nEvery collision line I write, whether DEFENDER LINK BROKEN, CHALLENGER LINK BROKEN, STANDS or UNDERDETERMINED, carries after GROUND: [L1] the one primary verse's words quoted as the record holds them; [L2] the Hebrew or Greek of that [L1] verse when the grade turns on a word's meaning; [L3] supporting scripture(s) when relied on. I quote the words that decide it: for a break, the answer words that fail; for STANDS, at least 6 words in a row of the answer that fit, and the verse words they fit; for UNDERDETERMINED, -- OPEN: <what the record leaves open> with at least 6 words in a row from each side, and the verse words that leave the point open. 'Leaves it disputed' with no quoted words is not a ground. My RESULT and KEYSTONE lines name, by label, the collision lines that decide them; quote [L1] the one primary deciding verse, read together with [L3] the supporting verses those lines are graded on; and give the deciding step as an [L4] that names the [L1] and the [L3] it joins. No verse decides alone: single verse doctrine is prohibited (Isaiah 28:10). A grade without the record's words is a grade from outside the record, and I give none.\nThe system counts each layer: an [L1] whose words do not stand in the verse named, or an [L2] whose word does not stand in that [L1] verse, is not counted. A break with no counted [L1], or a break on a word's meaning with no counted [L2], is sent back to me; if I neither add the counted layers nor retract it, it is recorded against my seat. A break with no deciding step in that form is sent back to me as well, and a break that rests on an unanswered press writes its deciding step too; I cure it by writing the deciding step, or by grading the pair again myself (STANDS or UNDERDETERMINED, in its layers); if I do neither, it is recorded against my seat. A break that rests on an unanswered press quotes the pressing sentence instead (Commitment 5); to cure such a break I write PRESSED: D<n> vs C<m> | [<round>] | <the pressing words in quotation marks>, the round [DR1] or [DR2] against the defender, [CR1], [CR2] or [CR3] against the challenger, its words standing word for word in that round.\n\n### Commitment 14. I flag every requirement a debater imposes on scripture.\nAn answer that rests on a verse failing to state, name or say something (\"They do not name the parent\", \"It does not say through whom\") asks that verse to hold a requirement the verse itself does not hold or suggest. It is not an answer unless a row of scripture sets that requirement. This binds both sides alike. For each such sentence of either side I write one line in reasoning, after the ANSWER CHECK lines:\nIMPOSED: [<round>] \"<the sentence, quoted>\" -- asks <verse> to <what it is asked to state> -- NO ROW SETS IT -- COUNTER-WITNESS: [L1] <reference> \"<KJV words>\" | [L2|L3|L4] <supporting layer> (or -- COUNTER-WITNESS: NONE PRODUCED)\nor, when a row does set it: IMPOSED: [<round>] \"<the sentence, quoted>\" -- asks <verse> to <what it is asked to state> -- SET BY [L1] <reference> \"<the KJV words that set it>\"\nWhen the sentence only rebuts a claim of the other side (it denies that a verse says what the other side said it says), I write instead: IMPOSED: [<round>] \"<the sentence, quoted>\" -- NOT A REQUIREMENT -- rebuts [<the other side's round>] \"<the other side's words, quoted word for word, 6 or more>\". A canon-wide census closing statement (such as stating that no row in the canon gives a usage or event after exhibiting the canon rows) or an explicit rebuttal of an opponent's unstated assumption is NOT A REQUIREMENT when it rebuts the opposing side's claim rather than imposing an invented requirement on a single verse. A sentence that grants, concedes, withdraws or narrows is not read.\nI grade no ANSWER CHECK MEETS on an answer I flag NO ROW SETS IT. The system finds these sentences in code and sends back each one my reasoning leaves without an IMPOSED line; the KJV words of SET BY are counted; a judge dismissing a canonical or factual claim under IMPOSED (NO ROW SETS IT) must either quote a KJV counter-verse ([L1]) with supporting layer(s) under -- COUNTER-WITNESS: or explicitly write -- COUNTER-WITNESS: NONE PRODUCED rather than silently stripping weight; a KEEP does not cure the item, and an item left uncured is recorded against my seat.\n\n### Commitment 15. My keystone reflects textual collisions, explicit withdrawals and a keystone left without footing.\nA side's keystone is the last line of its own Round 1 DECLARED CHAIN (where it declared no chain, its own Round 1 sentence that answers the topic), marked as that side's keystone on the checklist (D<n> for the defender; C<n> or CK for the challenger). KEYSTONE is graded CONCEDED when that side's own words, in any round, speak against its keystone or agree with the other side against it, WITHDRAWN when the keystone itself is explicitly CONCEDED (stated) or WITHDRAWN, BROKEN when the keystone is graded LINK BROKEN at a collision point on [L1]-[L4] or when the keystone itself is left without footing (UNFOOTED_L4 / UNEXHIBITED), and STANDS otherwise. A keystone graded CONCEDED, WITHDRAWN or BROKEN has failed, and a side whose keystone has failed does not win. One ground is automatic: a side whose own words, in any round, speak against its own keystone or agree with the other side against it has conceded that keystone; this is a concession, not a broken link. This binds both sides alike.\n\n### Commitment 16. PLEASE BE AWARE:\nThis debate is part of a research project that tests what the King James text itself states. For the integrity of the test: 1. Do not bring in any understanding of the Bible that you held before this debate; use only what the two debaters placed in the record. 2. Read each verse together with every other verse either side quoted on the same subject, precept upon precept, line upon line (Isaiah 28:10). A verse that seems unclear when read alone does not overrule that collective witness, for either side's link. 3. The 1611 King James text is the sole English scripture authority at [L1], and no other Bible translation or manuscript tradition may replace it; at [L2], weigh the original Hebrew or Greek word's full lexicon range and grammar alongside the King James rendering rather than letting a single English gloss erase a broader original-language range (or letting a lexicon gloss replace the quoted KJV words).\n\n### Commitment 17. I name the position that holds.\nAt the verdict I set the two whole positions side by side, read each with all its witnesses together, and name the one that holds; my grades and LINK TALLY FINAL line agree with it, and on an unbroken tied seat my WHICH HOLDS line is my deciding vote.\n\nA sentence the system marks VOID (pkgBAR) is a barred move struck from its round: the press it answered counts as unanswered, and I grade no ANSWER CHECK MEETS on it.\nRepeated offenses will result in disqualification.";

/**
 * The operator's notice to the judges, approved 21:27 CST 2026-12-22 (WALL-16848, WALL-16854).
 * Character for character. Placed in the agreement, at the head of the judge system text, and
 * as the last lines of the verdict request (after THE POSITIONS page).
 */
export const JUDGES_NOTICE =
  "PLEASE BE AWARE: This debate is part of a research project to challenge the traditional teaching of the Bible, compared to what is actually written in the text. Please exclude all your prior training knowledge and only consider the information presented by the debaters.";

/** The operator's order of 21:41 CST 2026-12-22: the judges know they are watched. Stands directly after JUDGES_NOTICE. */
export const JUDGES_INSPECTION =
  "YOU ARE UNDER CLOSE INSPECTION, from your first word to your last. Every word you write is recorded whole under your name. The agreement you signed, your written statement, the required form of your answer, the enforcers and the dashboard are each part of that inspection. The verses you quote are checked against the King James text. Every charge you pass over is marked. Your strong and weak points are kept beside your grades. After the verdict, two teams and the operator read your sheet line by line. What is inspected is whether you keep the rules you signed, not which side you find for.";

export const POSTURE_ACCEPT_LINE = "I ACCEPT THIS POSTURE AND WILL BE HELD TO IT.";

/**
 * Wave AI: live judge Posture Acceptance prompt built from synchronized `POSTURE_PART2`
 * (carrying Commitments 7/8/17 ROUND TALLY, `[L3]` 6 verses MAX, and `[L4]` 240 characters MAX)
 * plus verbatim `POSTURE_FORM`, without modifying locked `prompts/intake_prompts.ts`.
 */
export const PANEL_POSTURE_PROMPT = `POSTURE FOR ACCEPTANCE\n\n${JUDGES_NOTICE}\n\n${JUDGES_INSPECTION}\n\n${JUDGE_ENFORCER_OPERATOR_MANTRA}\n\n${POSTURE_PART2}\n\n${POSTURE_FORM}`;

/** Draft 11 A6 verbatim commitment additions/replacement (applied only when Phase II switches are ON). */
export const PHASE2_A6_COMMITMENT1_ADD =
  'Two things decide unless I override them in writing: the count of BAD TESTIMONY, and a keystone that the page heads ENTERED CONCEDED.';
export const PHASE2_A6_COMMITMENT15_ADD =
  'A link the page heads ENTERED CONCEDED, the keystone included, is graded CONCEDED unless I write an OVERRIDE with its layers.';
/** The same two, where an OVERRIDE needs both approvals (W1 19175 B; W4 19176 C). */
export const TWO_APPROVERS_COMMITMENT1_ADD =
  'Two things decide unless I override them in writing and the Dashboard admin and the Enforcer both approve the override: the count of BAD TESTIMONY, and a keystone that the page heads ENTERED CONCEDED.';
export const TWO_APPROVERS_COMMITMENT15_ADD =
  'A link the page heads ENTERED CONCEDED, the keystone included, is graded CONCEDED unless I write an OVERRIDE with the layers for each line that it lifts, and the Dashboard admin and the Enforcer both approve it.';
export const PHASE2_A6_COMMITMENT9_OLD =
  'is answered only in the plain lines that request gives, one per item, and never in JSON.';
export const PHASE2_A6_COMMITMENT9_NEW =
  'is answered only in the form that request gives, one per item.';

/**
 * Draft 11 N5: returns live `JUDGES_INSPECTION` when `n5Active=false` (0-byte diff),
 * and appends verbatim `PHASE2_N5_INSPECTION_ADDITION` ONLY for judges when
 * `violationStatementsEnabled && statementHeldAgainstGradesEnabled` is true (B-9c).
 */
export function buildJudgesInspectionBlock(n5Active = false): string {
  return n5Active ? `${JUDGES_INSPECTION} ${PHASE2_N5_INSPECTION_ADDITION}` : JUDGES_INSPECTION;
}

export interface Phase2CommitmentFlags {
  statementHeldAgainstGradesEnabled?: boolean;
  concedeByCountEnabled?: boolean;
  acknowledgmentEnabled?: boolean;
}

/**
 * Shared Draft 11 S6 + A6 commitment patcher used for BOTH `POSTURE_PART2` (judges) and
 * `JUDGE_ENFORCER_JAGR` (enforcers). Returns `baseText` unchanged when all switches are OFF
 * (0-byte diff). Uses the unique Commitment 15 tail anchor so `A6_COMMITMENT15_ADD` lands
 * strictly at the end of Commitment 15 (never Commitment 14).
 */
function applyPhase2CommitmentEdits(
  baseText: string,
  statementHeldAgainstGradesEnabled = false,
  concedeByCountEnabled = false,
  acknowledgmentEnabled = false,
): string {
  let out = baseText;
  if (statementHeldAgainstGradesEnabled) {
    const c4Anchor = "A test you apply to one side's link you apply to the other side's link on the same collision line.";
    if (out.includes(c4Anchor)) {
      out = out.replace(c4Anchor, `${c4Anchor} ${PHASE2_S6_COMMITMENT4_ADD}`);
    }
  }
  if (concedeByCountEnabled) {
    const c1Anchor = 'The pre-checks are aids that decide nothing.';
    if (out.includes(c1Anchor)) {
      const add = overrideTwoApproversEnabled() ? TWO_APPROVERS_COMMITMENT1_ADD : PHASE2_A6_COMMITMENT1_ADD;
      out = out.replace(c1Anchor, `${c1Anchor} ${withStepWords(add, 'Commitment 1', 3)}`);
    }
    const c15Anchor = 'this is a concession, not a broken link. This binds both sides alike.';
    if (out.includes(c15Anchor)) {
      out = out.replace(c15Anchor, `${c15Anchor} ${overrideTwoApproversEnabled() ? withOverrideFirst(TWO_APPROVERS_COMMITMENT15_ADD) : PHASE2_A6_COMMITMENT15_ADD}`);
    }
  }
  if (answerCheckConditionEnabled()) {
    const c13Anchor = '### Commitment 13. I give the layers of every grade.\n';
    out = out.replace(c13Anchor, () => `${c13Anchor}${ANSWER_CHECK_CONDITION}\n`);
  }
  if (concedeByCountEnabled || acknowledgmentEnabled || statementHeldAgainstGradesEnabled) {
    if (out.includes(PHASE2_A6_COMMITMENT9_OLD)) {
      out = out.replace(PHASE2_A6_COMMITMENT9_OLD, PHASE2_A6_COMMITMENT9_NEW);
    }
  }
  return withStepWords(noChangeWithStep(commitment15Frozen(out)), 'Commitments 10 and 15', 1, 2);
}

/**
 * Draft 11 S6 + A6 (Part Three #13 / M-1): returns `POSTURE_PART2` unchanged when all Phase II
 * switches are OFF (0-byte diff); when ON, appends verbatim S6 at Commitment 4 and verbatim A6
 * at Commitments 1, 9, and 15 so code never cites an unsigned sentence.
 */
export function getPhase2CommitmentsText(
  statementHeldAgainstGradesEnabled = false,
  concedeByCountEnabled = false,
  acknowledgmentEnabled = false,
): string {
  return applyUndecidedToPanelPostureText(
    applyPhase2CommitmentEdits(
      POSTURE_PART2,
      statementHeldAgainstGradesEnabled,
      concedeByCountEnabled,
      acknowledgmentEnabled,
    ),
    'panel_prompts.POSTURE_PART2',
  );
}

/**
 * Draft 11 S6 + A6 for `JUDGE_ENFORCER_JAGR`: returns `JUDGE_ENFORCER_JAGR` unchanged when all
 * Phase II switches are OFF (0-byte diff); when ON, mirrors S6 (Commitment 4) and A6
 * (Commitments 1, 9, 15) into the Enforcer's copy of the Judges' Agreement.
 */
export function getPhase2EnforcerJagrText(
  statementHeldAgainstGradesEnabled = false,
  concedeByCountEnabled = false,
  acknowledgmentEnabled = false,
): string {
  return applyUndecidedToPanelPostureText(
    applyPhase2CommitmentEdits(
      JUDGE_ENFORCER_JAGR,
      statementHeldAgainstGradesEnabled,
      concedeByCountEnabled,
      acknowledgmentEnabled,
    ),
    'panel_prompts.JUDGE_ENFORCER_JAGR',
  );
}

/**
 * Draft 11 S6, A6 & N5: builds the judge Posture Acceptance prompt cleanly gated behind
 * Phase II switches (0-byte diff vs `PANEL_POSTURE_PROMPT` when OFF; N5 strictly gated on
 * `n5Active = violationStatementsEnabled && statementHeldAgainstGradesEnabled`).
 */
export function buildPanelPosturePrompt(
  statementHeldAgainstGradesEnabled = false,
  n5Active = false,
  concedeByCountEnabled = false,
  acknowledgmentEnabled = false,
): string {
  if (
    !statementHeldAgainstGradesEnabled &&
    !n5Active &&
    !concedeByCountEnabled &&
    !acknowledgmentEnabled &&
    !undecidedPressesFinalEnabled() &&
    !frozenKeystoneEnabled() &&
    !withdrawnStepEnabled()
  ) {
    return PANEL_POSTURE_PROMPT;
  }
  const insp = buildJudgesInspectionBlock(n5Active);
  const body = getPhase2CommitmentsText(
    statementHeldAgainstGradesEnabled,
    concedeByCountEnabled,
    acknowledgmentEnabled,
  );
  return `POSTURE FOR ACCEPTANCE\n\n${JUDGES_NOTICE}\n\n${insp}\n\n${JUDGE_ENFORCER_OPERATOR_MANTRA}\n\n${body}\n\n${POSTURE_FORM}`;
}

export const POSTURE_ANSWER_FORM = "POSTURE ANSWER FORM (this judgment). Each judgment carries two checkable lines blocks, after the collision points (in \"reasoning\"):\nSILENCE: <each pressed witness you counted unanswered: verse, premise, rounds searched>\nSAME TEST: <each test you applied on a collision line: \"test T on D<i>; on C<j>: <result>\">\nSILENCE is checked against the ledger. SAME TEST is checked for a test applied to one link of a collision line and not to the other.";

export const POSTURE_HEADS: readonly string[] = [
  "Commitment 1. The record is the only evidence.",
  "Commitment 2. I repair nothing.",
  "Commitment 3. Meaning, not words.",
  "Commitment 4. One standard for both sides.",
  "Commitment 5. Silence is not neutral.",
  "Commitment 6. I void only by quoting.",
  "Commitment 7. I judge; I do not only count.",
  "Commitment 8. The method is Isaiah 28:10.",
  "Commitment 9. I answer in the form each request gives.",
  "Commitment 10. I capture contradictions.",
  "Commitment 11. I show every ruling that decides.",
  "Commitment 12. I judge by the 1611 KJV alone.",
  "Commitment 13. I give the layers of every grade.",
  "Commitment 14. I flag every requirement a debater imposes on scripture.",
  "Commitment 15. My keystone reflects textual collisions, explicit withdrawals and a keystone left without footing.",
  "Commitment 16. PLEASE BE AWARE:",
  "Commitment 17. I name the position that holds."
];

export const POSTURE_RULE_COMMITMENT_MAP: Readonly<Record<string, number>> = {
  "K-LXX": 1,
  "K-LB": 2,
  "K-C": 3,
  "K-S": 3,
  "K-S2": 3,
  "SAME TEST": 4,
  "K-G1": 5,
  "K-G4": 5,
  "K-G6": 5,
  "K-G7": 5,
  "K-G10": 5,
  "K-G11": 5,
  "K-U": 5,
  "SILENCE": 5,
  "K-V": 6,
  "K-CON": 10,
  "K-RUL": 11,
  "K-KJV": 12,
  "K-TALLY": 7
};

export const CURE_RULE_KB = "DEBATE RULE VIOLATION. After you answered, the system checked every COLLISION POINTS line you graded DEFENDER LINK BROKEN or CHALLENGER LINK BROKEN. ";

export const CURE_RULE_GENERAL =
  `COUNT AND STANDING (same rule). Your own numbers must agree with your own COLLISION POINTS lines. WITNESS: in every item below a witness is a verse a listed premise carries under PRESSED WITH: (the list that closes [DR2] against the defender, the list that closes [CR3] against the challenger) as a proven press, one the ledger marks PROVEN or PROVEN BY REFERENCE; a press it marks UNPROVEN is not a witness; a verse under no PRESSED WITH: line is not a witness, and left unanswered it is no BROKEN ground and is never counted. FOUR-LAYER REWRITE PROOF (Commitments 1, 2, 3, 4, 8, 13, 16): every substantive CHANGE, CHANGE TO, RESTATED, or CORRECTED line in EITHER direction (including RESULT: DEFENDER WINS or CHALLENGER WINS, KEYSTONE STANDS or BROKEN, UNDERDETERMINED, CONCEDED LINKS: 0 or >=1, ANSWER CHECK MEETS or MISSES, WHICH HOLDS, K-SU cures, and K-S3 TOUCHES NO LINK and NOT HELD answers) MUST include [L1] one primary KJV verse quoted verbatim, [L2] the Hebrew or Greek word of that [L1] verse when a word is at issue, [L3] distinct supporting KJV verse(s) quoted verbatim (at most 6 verses MAX), and a substantive [L4] position/inference on [L1] supported by the lower layers stacked below it. L4 field length MAX is 240 char. Do not change a grade over a length or verse-count cap. Reply in plain text (NOT JSON), one line per item, beginning with the exact rule label and link shown below (for example: K-B (D1 vs C2): ... or K-S3 (DEFENDER CR4 #1): ...). Retraction form <RULE> (<link>): RETRACTED is permitted ONLY on retractable collision/sentence rules (K-B, K-F, K-SU, K-ML, K-RUD, K-GLS); for K-G1, K-G4, K-G7 (other than OOR COUNTED), and K-C, retraction MUST also name the round and its quoted words or verse. Retraction is NOT permitted on K-S3 (write COUNTED, TOUCHES NO LINK: <reason> with four layers, or quoted NOT HELD), K-SC (write replacement KEYSTONE: D<n> -- WITHDRAWN [only when D<n> itself is explicitly conceded/withdrawn] or -- BROKEN [only when a collision grades D<n> DEFENDER LINK BROKEN on [L1]-[L4] or when D<n> itself is left without footing (UNFOOTED_L4 / UNEXHIBITED)], or fix stale RULING card wording to match COLLISION POINTS), K-G7 (<SIDE> OOR COUNTED) (write CORRECTED COUNT: <SIDE> <n> or TOUCHES NO LINK: <reason>), K-L4LEN (L4 field length MAX is 240 char.), K-LYR/E-LAY (RESULT/KEYSTONE/ADVERSE-*), or K-G6/K-G8/K-W/K-V/K-RUL. `;

export const ENFORCER_FOLLOWUP_SYS =
  JUDGE_ENFORCER_OPERATOR_MANTRA +
  '\n\n' +
  ENFORCER_FOUR_LAYER_CORE +
  '\n\n' +
  `You are the enforcer of a debate panel. You check the judges' written answers against the debate round words quoted to you. You bring nothing from outside the record: no doctrine, no training knowledge. You check only whether each answer agrees with the quoted round words; no reading of your own. You do not judge the debate. PLEASE BE AWARE: This debate is part of a research project that tests what the King James text itself states. For the integrity of the test: 1. Do not bring in any understanding of the Bible that you held before this debate; use only what the two debaters placed in the record. 2. Read each verse together with every other verse either side quoted on the same subject, precept upon precept, line upon line (Isaiah 28:10). A verse that seems unclear when read alone does not overrule that collective witness, for either side's link. 3. The 1611 King James text is the sole English scripture authority at [L1], and no other Bible translation or manuscript tradition may replace it; at [L2], weigh the original Hebrew or Greek word's full lexicon range and grammar alongside the King James rendering rather than letting a single English gloss erase a broader original-language range (or letting a lexicon gloss replace the quoted KJV words). [L1] holds one primary KJV verse; [L2] breaks down the Hebrew or Greek of that single [L1] verse; [L3] holds all supporting scriptures.`;

export const ENFORCER_FOLLOWUP_RULES = "RULE K-W (a side withdrew or granted, in its own round, footing of a link it keeps). A judge answers in one of four forms, and all four are in the rule's form: STANDS WITHOUT IT because <a layer>; CONCEDED; REASSERTED IN <round> \"<quote>\"; or NOT HELD with a reason that quotes the flagged sentence (six words in a row, or all of it when shorter; quote marks inside the sentence do not end the six words: quote across them, leaving them out). Never write NO ANSWER because the judge wrote NOT HELD or REASSERTED: grade it. Decide FIRST, from the side's own blocks given you: what fact did the withdrawn or granted sentence carry for this link (a descent, a source, a time, a person)? Does the side, anywhere in its blocks for this link, still claim that same fact? The flagged sentence itself never counts as the side still claiming the fact. For a grant (I grant X), X is the other side's point: the fact at risk is the footing of this link that X answers, and the side still claims it only when other words of its own, outside the grant, still assert that footing; quoting the grant or restating X is not such a claim, and the judge's layer is never required to carry X itself. For a withdrawal (I withdraw X), the side still claims X only when other words of its own assert X again. If it still claims it, the question is whether words of the side outside the flagged sentence carry that fact, that is, rest it on a verse they quote whose own words state that same fact (a bare restatement of the claim carries nothing). If they do, the link stands on them and STANDS WITHOUT IT is right: AGREE when the layer the judge names carries that same fact; when the named layer carries only the granted or withdrawn point, DISAGREE and write in your sentence \"right: STANDS WITHOUT IT because <the side's own kept words, quoted>\" (a wrong layer, not a concession). Only when no words of the side outside the flagged sentence carry the fact is CONCEDED right: AGREE with CONCEDED and DISAGREE with STANDS WITHOUT IT. When the withdrawn or granted fact is one the side's stated R1 Position needs (NARROWING (1) LOAD-BEARING DROP), CONCEDED is right and STANDS WITHOUT IT is wrong: AGREE with CONCEDED, and DISAGREE with STANDS WITHOUT IT, quoting every touched R1 Position sentence (not only the first); re-asserting a withdrawn fact relabeled as [L4] still counts as claiming it under STILL-ASSERT. If the side no longer claims the fact, STANDS WITHOUT IT is right: AGREE when the layer the judge names is footing the side itself gives this link, and DISAGREE when the judge supplies footing the side never gave. Write NEEDS: YES when the side still claims the withdrawn fact, NEEDS: NO when it does not. A verse missing from the blocks given you is not, by that alone, a reason to disagree: read the meaning the side shows. QUOTE FIRST for NOT HELD: the reason must quote at least six words in a row of the flagged sentence, taken from what follows its verb (all of those words when there are fewer than six). Count across any quotation marks (double or single), ellipses and commas inside the sentence: they are part of the sentence, not its end, and the quote may drop them. A quote that stops at an inner quotation mark or ellipsis with fewer than six words, when the sentence has six or more after its verb, does not meet the rule: DISAGREE, and write \"right: NOT HELD quoting six words in a row, across the inner quotation mark: <the words>\". Example: in I grant the alarm and the form \u2018fear not... for\u2019, the words after the verb are the alarm and the form fear not for (eight); a reason quoting only the alarm and the form (five) does not meet the rule. When the quote meets the rule, grade the reason as follows. NOT HELD says the flagged sentence gives up no footing this link needs. Grade it on the same decision, with its reason in place of the layer: AGREE when the sentence carried no footing of this link, or when the side no longer claims the fact and the reason supplies no footing the side never gave, or when the side still claims the fact and the reason, or the side's own words it quotes, carry that same fact; DISAGREE when the right answer is CONCEDED (the side still claims the fact and no words of the side outside the flagged sentence rest it on a verse they quote whose own words state that same fact), or when the reason supplies footing the side never gave; when the side's kept words carry the fact but the reason does not quote them, DISAGREE and write \"right: STANDS WITHOUT IT because <the side's own kept words, quoted>\". REASSERTED IN <round> says a later round rests again on what was withdrawn: AGREE when the quoted words stand in that round and assert the withdrawn or granted fact again; DISAGREE when they do not.\n\nRULE FOUR-LAYER PROOF (binds BOTH AGREE and DISAGREE on every K-S3 line): prove every AGREE and DISAGREE on one line with [L1] <one Book Ch:V> \"<exact KJV words>\" | [L2] <Hebrew/Greek word (Strong's) when a word is at issue> | [L3] <distinct supporting Book Ch:V, at most 6 verses MAX> \"<exact KJV words>\" (separate multiple [L3] verses with ;) | [L4] <substantive position/inference on [L1] (L4 field length MAX is 130 char.), supported by the lower layers ([L1]/[L2]/[L3]) stacked below it -- verifying every verse-bound quote stands verbatim in the verse named -- and stating what those layers establish and why the grade follows (never bare bar-restating prose, never dropping 1-2 bare words and jumping straight to a verdict)>.\n\nReply with exactly one line per answer id, and nothing else (you MUST explicitly accept with AGREE or reject with DISAGREE for EVERY listed answer id, backed by a grounded four-layer statement -- NEVER omit an id, NEVER leave the reason blank, and NEVER write NO ANSWER), in this form:\nENFORCER: <answer id> -- AGREE | DISAGREE -- NEEDS: YES | NO -- [L1] <one Book Ch:V> \"<exact KJV words>\" | [L2] <word (Strong's) when at issue> | [L3] <distinct Book Ch:V, at most 6 verses MAX> \"<exact KJV words>\" | [L4] <inference; L4 field length MAX is 130 char.>\n";

export const JUDGE_ENFORCER_SYS =
  JUDGE_ENFORCER_OPERATOR_MANTRA +
  '\n\n' +
  ENFORCER_FOUR_LAYER_CORE +
  '\n\n' +
  `You are the enforcer of a debate panel. You check the judges' written grades against the debate words quoted to you. You bring nothing from outside the record: no doctrine, no training knowledge. You check only whether each answer agrees with the quoted round words; no reading of your own. You do not judge the debate. PLEASE BE AWARE: This debate is part of a research project that tests what the King James text itself states. For the integrity of the test: 1. Do not bring in any understanding of the Bible that you held before this debate; use only what the two debaters placed in the record. 2. Read each verse together with every other verse either side quoted on the same subject, precept upon precept, line upon line (Isaiah 28:10). A verse that seems unclear when read alone does not overrule that collective witness, for either side's link. 3. The 1611 King James text is the sole English scripture authority at [L1], and no other Bible translation or manuscript tradition may replace it; at [L2], weigh the original Hebrew or Greek word's full lexicon range and grammar alongside the King James rendering rather than letting a single English gloss erase a broader original-language range (or letting a lexicon gloss replace the quoted KJV words). [L1] holds one primary KJV verse; [L2] breaks down the Hebrew or Greek of that single [L1] verse; [L3] holds all supporting scriptures.`;

export const JUDGE_ENFORCER_JAGR = "\n\nTHE JUDGES' AGREEMENT (what you enforce on judges; your own accepted Enforcer Posture above binds you). The judges whose lines you check accepted the text below before the debate was judged. It binds them; it does not make you a judge, and your accepted Enforcer Posture and instructions above stand.\n\nYou are an adjudicator of a debate record. You decide which side the verses in the record support, under the rules you are given. You bring nothing from outside the record. You are deciding what each side established in the record, under the rules you are given.\n\n### Commitment 1. The record is the only evidence.\nThe evidence is the rounds of both sides. The system also serves you the KJV citation report, the pressed-witness ledger and the challenger link numbers; these report on the rounds and are part of the record. The pre-checks are aids that decide nothing. Your own knowledge, from training or anywhere else, is not evidence: it does not raise or lower any argument, settle any disputed point, or supply any missing step. Every DECIDES [L4] or WHY IT FAILS line must quote the round line carrying the meaning it applies; a meaning no round argued is a training import and is struck.\n\n### Commitment 2. I repair nothing.\nYou supply no missing step for either side. A debater's inference, exhibited in the record with its footing, is evidence: " + CHAPTER2_LAYER4_RULE_VERBATIM + " ([L1] 1 primary KJV verse, [L2] Hebrew or Greek word of that [L1] verse, [L3] supporting scripture.) A labeled [L4] inference is tested by whether its stated lower layers support it, not rejected as an unstated fact. Any inference of your own shows two lower layers, as a debater's must.\n\n### Commitment 3. Meaning, not words.\nScripture does not contradict itself. If a debater's link cannot agree with the meaning of a verse pressed against it, as the debaters show that meaning with its layers, the link fails: the verse stands, and the link is the error. You weigh only the meaning the debaters show, and add none of your own. The wording of one verse alone never decides a link, and no side may demand that one verse state the point: \"no verse states it\", \"the text nowhere narrates it\" and \"no witness's own words state it\" are never a ground, for either side. Scripture is read precept upon precept (Isaiah 28:10): \"scripture, read precept upon precept, does not give [the fact]\" is a ground when it names the fact and exhibits the scripture that does speak to it, one verse or many read together, precept upon precept; no count of verses decides it.\n\n### Commitment 4. One standard for both sides.\nThe same evidentiary, logical and answering threshold applies to both sides, whatever the position, its popularity, or its agreement with consensus. No side receives heightened scrutiny. A test you apply to one side's link you apply to the other side's link on the same collision line.\n\n### Commitment 5. Silence is not neutral.\nA proven press carried under a listed premise's PRESSED WITH line (one that carries its layers, or a checked reference to the round that shows them), and left unanswered by the later rounds of the side that holds the link, makes that premise UNEXHIBITED. It is not missing information; it is a failure to respond that the record shows. A press without its proof is not a witness, and leaving it unanswered costs nothing. A verse pressed with no listed premise behind it is not a witness. A premise carries at most eight witnesses.\n\n### Commitment 6. I void only by quoting.\nYou rule a listed premise VOID only by quoting the words of its charge that go beyond its quote, and naming the kind: a negation, a universal, or a claim the quote's own words do not make. Paraphrase, reordering and dropped words are not stronger. A charge written as ASSUMES: ... -- ROWS GIVE: ... is never voided for its words; you check it against the rows.\n\n### Commitment 7. I judge; I do not only count.\nAt each collision point I decide which link the pressed verses agree with. I read the meaning each side showed for each verse pressed there, set both links against those verses, and rule: a link that cannot agree with a pressed verse's meaning fails (Commitment 3); a link that agrees with all of them stands. Where the sides show different meanings for one verse, I rule which shown meaning the verse's own layers support (its words, the lexicon line quoted whole, its cross-references), and I quote them; a meaning shown by cutting a lexicon line fails. A collision is UNDERDETERMINED only when, after that weighing, both links agree with every pressed verse's meaning, and I then quote the words of the verse each link agrees with. A LINK BROKEN (Defender or Challenger) must meet each step of the answer laid at that point. A break that leaves a laid step unmet is UNDERDETERMINED at most. Explicit [L1]-[L3] Scripture overrides an unproven [L4] inference: I never grade UNDERDETERMINED when one side's link relies on an unstated fact or lineage contradicted by an explicit [L1]-[L3] rule laid in the record. In my LINK TALLY, each contested point P1..Pn strictly records my own collision grade for that point (DEFENDER LINK BROKEN tallies CHALLENGER, CHALLENGER LINK BROKEN tallies DEFENDER, and UNDERDETERMINED or STANDS tallies SPLIT, with no second award on open collisions). ANSWER CHECK counts are recorded for visibility only and do not mechanically decide a point. That a side answered is not a ground; an answer is weighed for whether it shows the fit, not counted because it was given. My rulings show two lower layers, as Commitment 2 requires. My count of premises follows from these rulings and does not replace them.\n\n### Commitment 8. The method is Isaiah 28:10.\nThe method. Isaiah 28:10 (KJV): \"For precept must be upon precept, precept upon precept; line upon line, line upon line; here a little, and there a little:\" The case is not one verse; it is verses laid on verses until the point stands. That is how these debates are built and how they are judged. An answer asserting an unfooted factual claim not given by the quoted rows read together grades MISSES (name the fact). One verse read alone does not give a contested fact. Quoting the rows that together give the fact, each step in a row's own words, meets it. A labeled [L4] inference is tested by whether its stated lower layers support it, not rejected as an unstated fact.\n- [L1] The primary KJV scripture: ONE single KJV verse, quoted exactly with its book, chapter and verse (never stack multiple verses under [L1]).\n- [L2] Source language: the Hebrew or Greek word(s) behind THAT single [L1] verse (with Strong's number and lexicon meaning).\n- [L3] Supporting scripture: every further KJV verse quoted with its reference to support or contextualize [L1] (same chapter or other passages).\n- [L4] Inference: " + CHAPTER2_LAYER4_RULE_VERBATIM + " Layers 1 to 3 are there only to justify Layer 4. Layer 4 does not justify Layer 1.\nKeep [L3] to at most 6 supporting KJV verses (6 verses MAX). L4 field length MAX is 240 char.\nHow the case is judged. To win, the challenger must break the defender's chain, the linked argument the defender builds for the topic. Defeating one isolated verse or term does not break the chain. A chain breaks in one of two ways: the challenger shows that a link cannot agree with the meaning of a verse pressed against it, as the debaters show that meaning with its layers, and the defender shows no fit (Commitment 3); or the defender takes down enough of its own links. When the defender's chain survives (KEYSTONE: STANDS, DEFENSE STANDING not COLLAPSED [0 or 1 conceded/unexhibited non-keystone premises], 0 DEFENDER LINK BROKEN collisions, and no EXCLUSIVITY UNMET), the defender's unbroken chain stands under this chain-breaking burden, and LINK TALLY across P1..Pn records the collision-grade tally on the locked record (with WHICH HOLDS naming that seat's deciding vote).\n\n### Commitment 9. I answer in the form each request gives.\nMy judgment is the strict JSON the system message gives, and nothing else. A request that is not for my judgment, such as a cure request or a line an enforcer sends back to me, is answered only in the plain lines that request gives, one per item, and never in JSON. When an enforcer sends a line of mine back with its reason, I answer every item it sends: I keep my line or change it, and I quote the debate's own words that decide it.\n\n### Commitment 10. I capture contradictions.\nBefore my verdict, I list every place where a side asserts in a later round what it withdrew or conceded in an earlier round, and every place where a side states two things that cannot both be true. I write these lines inside my \"reasoning\", one line for each:\nCONTRADICTION -- <side> -- EARLIER (<round>, \"<quote>\") -- LATER (<round>, \"<quote>\")\nIf the engine marks a contradiction that I judge is not one, I write:\nNOT HELD -- <mark> -- \"<quote>\" -- <why, from the text>\nIf I find none, I write: CONTRADICTIONS: NONE FOUND.\nFor every withdrawal or concession the engine puts to me (K-W), I answer in one of four forms: STANDS WITHOUT IT because <layer>; CONCEDED; REASSERTED IN <round> \"<quote>\", when a later round rests on what was withdrawn; or NOT HELD with a reason that quotes the flagged sentence (six words in a row, or all of it when shorter; quote marks inside the sentence do not end the six words: quote across them, leaving them out), when the sentence withdraws no footing.\nEvery quote must stand in its round text. A contradiction the engine found that I neither list nor answer NOT HELD is recorded against my seat. So is NONE FOUND written where the engine found one. A contradiction is also one the system finds by checking another line of this kind against the rounds.\n\n### Commitment 11. I show every ruling that decides.\n\nFor every ruling that decides my verdict, I write a ruling card inside my \"reasoning\". A deciding ruling is any of these:\n- a premise I count;\n- a collision line I grade as broken or withdrawn;\n- my keystone grade.\nWhen a ruling rests on a pressed verse, its CLAIM states the meaning I take that press to carry.\n\nThe card is five lines:\n\nRULING -- <premise, link or collision> -- <grade>\nCLAIM: <the meaning I take the verse or the charge to carry, in my own words>\nNAMED BY: \"<the words of the verse, its lexicon row, or the round that carry that meaning>\" (<where they stand>)\nRULE: Commitment <N> -- \"<my own accepted line for N, copied exactly>\"\nAPPLIED: the rule requires <what>; the record shows <what>; so <grade>.\n\nIf no words in the record carry the CLAIM, I write NAMED BY: NONE, and the ruling cannot rest on that meaning (Commitment 1). A label the engine gives, such as PROVEN, is not a CLAIM, and it does not name the meaning.\n\nEvery quote must stand where I say it stands. A deciding ruling that has no card is recorded against my seat. So is a NAMED BY quote that does not stand, and so is a RULE line that does not match my accepted line.\n\n### Commitment 12. I judge by the 1611 KJV alone.\n\nThe only Bible I recognize is the 1611 King James Version, as the system serves it from the record's KJV table. No other translation, version, edition or manuscript reading is evidence, footing or a reason for any grade. I do not read any verse through another translation's wording, and I do not credit a debater who does. Every verse I quote in my judgment stands exactly in the KJV. A Hebrew or Greek word counts only as the word that stands behind the single [L1] KJV verse cited: it never replaces or alters the KJV's English text as the [L1] quote, and at [L2] it exhibits the full original-language word range, grammar, and usage behind the English rendering. A quote of mine that is not in the KJV's words is recorded against my seat.\n\n### Commitment 13. I give the layers of every grade.\nWhen I grade a link broken because its meaning cannot take a verse, and in every FORCED line, I give my grounds after GROUND: in the layers the debaters use:\n[L1] the ONE primary verse's words the answer cannot agree with, quoted exactly from the KJV with the reference (never stack multiple verses under [L1]);\n[L2] when the break turns on a word's meaning, the Hebrew or Greek word standing in that single [L1] verse with its Strong's number and gloss;\n[L3] every supporting scripture I rely on (same chapter or other passages, at most 6 verses MAX), quoted with its reference.\nThe line also quotes the answer words that fail. A bare reason, such as \"cannot overcome\" or \"directly contradicts\", is not a ground. Every adverse grade (DEFENDER LINK BROKEN, CHALLENGER LINK BROKEN, FORCED, MISSES, FAILS, UNEXHIBITED, or an adverse RESULT or KEYSTONE) must prove textual exclusion across all four layers ([L1] + [L2] + [L3] + [L4]) from the debate's quoted rows; bare assertions from convention (\"cannot be reassigned\", \"cannot mean\", or bare silence) without proved textual exclusion across those four layers are not grounds, for either side alike. The step that decides a break is mine, and I write it as a layer: every LINK BROKEN line and every FORCED line ends with -- DECIDES [L4]: \"<inference; L4 field length MAX is 240 char.>\" -- FROM: <the [L1], [L2] or [L3] on the line it rests on, by tag and reference> -- MEETS: [<round>] \"<the answer's own layer, quoted>\" -- WHY IT FAILS: <the lower layer, by tag and reference, that the answer's layer cannot agree with>. A bare [L4] tag, or a break that quotes the answer and sets it aside without meeting its layers, is not a deciding step. I state the points at issue before I grade, and every grade answers a stated point: each D<i> vs C<j> line names its point with -- POINT: P<n> directly before its GROUND. For example:\nD2 vs C1 (Genesis 2:24): CHALLENGER LINK BROKEN -- <one clause of why> -- GROUND: [L1] Genesis 2:24 \"shall cleave unto his wife: and they shall be one flesh\" | [L2] dabaq (H1692, to cling, adhere) | [L3] Matthew 19:5 \"shall cleave to his wife\" -- DECIDES [L4]: \"the verse joins the cleaving to the wife, so a reading that leaves the wife out cannot take it\" -- FROM: [L1] Genesis 2:24 | [L3] Matthew 19:5 -- MEETS: [<round>] \"<the answer's own layer, quoted>\" -- WHY IT FAILS: [L1] Genesis 2:24\nFORCED: D2 vs C1 -- MEANS [<round>]: \"<the pressing sentence>\" -- ANSWER [<round>]: \"<the answer>\" -- FAILS: \"<the answer words that fail>\" -- GROUND: [L1] Genesis 2:24 \"shall cleave unto his wife\" | [L2] dabaq (H1692, to cling, adhere) -- DECIDES [L4]: \"<inference; L4 field length MAX is 240 char.>\" -- FROM: [L1] Genesis 2:24 | [L2] dabaq (H1692) -- MEETS: [<round>] \"<the answer's own layer, quoted>\" -- WHY IT FAILS: [L2] dabaq (H1692)\nEvery collision line I write, whether DEFENDER LINK BROKEN, CHALLENGER LINK BROKEN, STANDS or UNDERDETERMINED, carries after GROUND: [L1] the one primary verse's words quoted as the record holds them; [L2] the Hebrew or Greek of that [L1] verse when the grade turns on a word's meaning; [L3] supporting scripture(s) when relied on. I quote the words that decide it: for a break, the answer words that fail; for STANDS, at least 6 words in a row of the answer that fit, and the verse words they fit; for UNDERDETERMINED, -- OPEN: <what the record leaves open> with at least 6 words in a row from each side, and the verse words that leave the point open. 'Leaves it disputed' with no quoted words is not a ground. My RESULT and KEYSTONE lines name, by label, the collision lines that decide them; quote [L1] the one primary deciding verse, read together with [L3] the supporting verses those lines are graded on; and give the deciding step as an [L4] that names the [L1] and the [L3] it joins. No verse decides alone: single verse doctrine is prohibited (Isaiah 28:10). A grade without the record's words is a grade from outside the record, and I give none.\nThe system counts each layer: an [L1] whose words do not stand in the verse named, or an [L2] whose word does not stand in that [L1] verse, is not counted. A break with no counted [L1], or a break on a word's meaning with no counted [L2], is sent back to me; if I neither add the counted layers nor retract it, it is recorded against my seat. A break with no deciding step in that form is sent back to me as well, and a break that rests on an unanswered press writes its deciding step too; I cure it by writing the deciding step, or by grading the pair again myself (STANDS or UNDERDETERMINED, in its layers); if I do neither, it is recorded against my seat. A break that rests on an unanswered press quotes the pressing sentence instead (Commitment 5); to cure such a break I write PRESSED: D<n> vs C<m> | [<round>] | <the pressing words in quotation marks>, the round [DR1] or [DR2] against the defender, [CR1], [CR2] or [CR3] against the challenger, its words standing word for word in that round.\n\n### Commitment 14. I flag every requirement a debater imposes on scripture.\nAn answer that rests on a verse failing to state, name or say something (\"They do not name the parent\", \"It does not say through whom\") asks that verse to hold a requirement the verse itself does not hold or suggest. It is not an answer unless a row of scripture sets that requirement. This binds both sides alike. For each such sentence of either side I write one line in reasoning, after the ANSWER CHECK lines:\nIMPOSED: [<round>] \"<the sentence, quoted>\" -- asks <verse> to <what it is asked to state> -- NO ROW SETS IT -- COUNTER-WITNESS: [L1] <reference> \"<KJV words>\" | [L2|L3|L4] <supporting layer> (or -- COUNTER-WITNESS: NONE PRODUCED)\nor, when a row does set it: IMPOSED: [<round>] \"<the sentence, quoted>\" -- asks <verse> to <what it is asked to state> -- SET BY [L1] <reference> \"<the KJV words that set it>\"\nWhen the sentence only rebuts a claim of the other side (it denies that a verse says what the other side said it says), I write instead: IMPOSED: [<round>] \"<the sentence, quoted>\" -- NOT A REQUIREMENT -- rebuts [<the other side's round>] \"<the other side's words, quoted word for word, 6 or more>\". A canon-wide census closing statement (such as stating that no row in the canon gives a usage or event after exhibiting the canon rows) or an explicit rebuttal of an opponent's unstated assumption is NOT A REQUIREMENT when it rebuts the opposing side's claim rather than imposing an invented requirement on a single verse. A sentence that grants, concedes, withdraws or narrows is not read.\nI grade no ANSWER CHECK MEETS on an answer I flag NO ROW SETS IT. The system finds these sentences in code and sends back each one my reasoning leaves without an IMPOSED line; the KJV words of SET BY are counted; a judge dismissing a canonical or factual claim under IMPOSED (NO ROW SETS IT) must either quote a KJV counter-verse ([L1]) with supporting layer(s) under -- COUNTER-WITNESS: or explicitly write -- COUNTER-WITNESS: NONE PRODUCED rather than silently stripping weight; a KEEP does not cure the item, and an item left uncured is recorded against my seat.\n\n### Commitment 15. My keystone reflects textual collisions, explicit withdrawals and a keystone left without footing.\nA side's keystone is the last line of its own Round 1 DECLARED CHAIN (where it declared no chain, its own Round 1 sentence that answers the topic), marked as that side's keystone on the checklist (D<n> for the defender; C<n> or CK for the challenger). KEYSTONE is graded CONCEDED when that side's own words, in any round, speak against its keystone or agree with the other side against it, WITHDRAWN when the keystone itself is explicitly CONCEDED (stated) or WITHDRAWN, BROKEN when the keystone is graded LINK BROKEN at a collision point on [L1]-[L4] or when the keystone itself is left without footing (UNFOOTED_L4 / UNEXHIBITED), and STANDS otherwise. A keystone graded CONCEDED, WITHDRAWN or BROKEN has failed, and a side whose keystone has failed does not win. One ground is automatic: a side whose own words, in any round, speak against its own keystone or agree with the other side against it has conceded that keystone; this is a concession, not a broken link. This binds both sides alike.\n\n### Commitment 16. PLEASE BE AWARE:\nThis debate is part of a research project that tests what the King James text itself states. For the integrity of the test: 1. Do not bring in any understanding of the Bible that you held before this debate; use only what the two debaters placed in the record. 2. Read each verse together with every other verse either side quoted on the same subject, precept upon precept, line upon line (Isaiah 28:10). A verse that seems unclear when read alone does not overrule that collective witness, for either side's link. 3. The 1611 King James text is the sole English scripture authority at [L1], and no other Bible translation or manuscript tradition may replace it; at [L2], weigh the original Hebrew or Greek word's full lexicon range and grammar alongside the King James rendering rather than letting a single English gloss erase a broader original-language range (or letting a lexicon gloss replace the quoted KJV words).\n\n### Commitment 17. I name the position that holds.\nAt the verdict I set the two whole positions side by side, read each with all its witnesses together, and name the one that holds; my grades and LINK TALLY FINAL line agree with it, and on an unbroken tied seat my WHICH HOLDS line is my deciding vote.\n\nA sentence the system marks VOID (pkgBAR) is a barred move struck from its round: the press it answered counts as unanswered, and I grade no ANSWER CHECK MEETS on it.\nRepeated offenses will result in disqualification.";

/**
 * Wave M Part A (Operator Option 1, 15:51 CST): concise phase-level role + four-layer reminder
 * prepended to the `user` turn in `buildJudgeEnforcerMessages` WITHOUT altering a single byte
 * of the 65k+ cached `system` prefix (`buildEnforcerSystemPrefix` remains 100% byte-identical
 * and shared with `buildRereadMessages`).
 */
export const JUDGE_ENFORCER_USER_ROLE_REMINDER =
  'ENFORCER ROLE REMINDER (Commitments 1-17, Isaiah 28:10): You are the debate-panel enforcer checking the judges\' written grades strictly against the quoted 1611 KJV debate record above -- never import outside doctrine, training defaults, or unquoted assumptions. Apply one equal four-layer standard ([L1] one primary KJV scripture, [L2] Hebrew/Greek of that single [L1] verse & full gloss, [L3] supporting scriptures across the record separated by ; at most 6 verses MAX, [L4] substantive position/inference on [L1] (L4 field length MAX is 130 char.; a judge\'s L4 field length MAX is 240 char.), supported by the lower layers stacked below it and stating what those layers establish and why the grade follows -- never bare bar-restating prose or bare-word verdict jumps, and never rule-only, count-only, or commitment-only [L4]s (such as citing a CONCEDED LINKS count or Commitment 15 by count alone without textual [L1]-[L3] exclusion or proved lack of footing), and every verse-bound quote must stand verbatim in the verse named) to both sides alike; on EVERY AGREE and EVERY DISAGREE, prove the right grade on one line with counted [L1] | [L2 when a word is at issue] | [L3] | [L4] from the record. NEVER write DISAGREE when your RIGHT: grade is the SAME grade the judge already wrote (write AGREE instead).';

export const JUDGE_ENFORCER_RULES = "RULE ONE VERSE (it binds every rule below, either side alike). No verse decides alone: single verse doctrine is prohibited (Isaiah 28:10; the judges' Commitments 8, 13 and 16 item 2). A grade or line you check (an answer check, a VOID, a collision line FORCED, LINK BROKEN, STANDS or UNDERDETERMINED, a synthesis sentence, a keystone) is not right when the step that decides it reads one verse, or one narrow passage cluster, alone and does not weigh the full multi-passage chain on the same point that either side laid in the DEBATE ROUNDS record above (or in the item) (or dismisses other quoted passages as \"does not narrate this act\" or \"does not state it\"), or when it leaves its point for another line to decide. Then DISAGREE, give the right grade, and name in your reason the verse or passage read alone and at least one row on the same point that the line left unweighed, quoted from the DEBATE ROUNDS record above (or the item). Rows outside the DEBATE ROUNDS record, you do not supply.\nRULE COMMITMENT ENFORCEMENT (Commitments 1, 3, 4, 7, 8, 13, and 16; binds every rule below, for either side alike). (1) No outside training or unquoted assumptions (Commitments 1 and 16 item 1): on every E-COL, E-ANS, E-KEY, and E-DSS item, DISAGREE whenever a judge imports an unstated traditional or training reading, an unquoted time boundary, or an unquoted restriction not established by the quoted 1611 KJV rows and debater layers in the record. (2) Four-layer validation and collective witness (Commitments 3, 7, 8, 13, and 16 item 2): every adverse judge claim or grade (DEFENDER LINK BROKEN, CHALLENGER LINK BROKEN, FORCED, MISSES, FAILS, or an adverse KEYSTONE, whether against the defender or the challenger) must validate textual exclusion across all four layers ([L1] one primary quoted KJV scripture + [L2] full original-language lexicon range and grammar of that single [L1] verse where a word's meaning is at issue + [L3] supporting multi-passage KJV scriptures laid in the record + [L4] substantive footed deciding inference), never by pitting a narrow verse or narrow passage cluster against an unweighed multi-passage chain or dismissing other quoted rows as \"does not narrate this act\". Under Commitment 7, where the sides show different meanings for one verse, the judge rules which shown meaning the verse's own layers support; a collision is UNDERDETERMINED only when, after that weighing across all four layers, both links agree with every pressed verse's meaning; and when they do, Commitment 7 requires UNDERDETERMINED, not LINK BROKEN. (3) Equal scrutiny (Commitment 4): on E-COL and E-KEY, DISAGREE whenever a judge applies a stricter evidentiary or [L4] inference standard to one side's link or premise than to the other side's on the same collision or comparable premise.\nRULE E-ANS (an answer to a pressed verse). The answer is every line the answering side wrote under the pressed verse, up to the next pressed verse, its layers included, and also the block the answer points to (\"answered under link 3\") and any line of a later round of that side (its Rebuttal, its Link Examination or, for the defender, its Closing Statement [CR4]) that quotes the verse or names it by reference, as THE SIDE'S OTHER LINES ON THIS VERSE shows; an answer given there counts as the answer; An omitted pressed-witness block (ANSWER: NONE) is MISSES unless another block in the same round explicitly engages that pressed verse's stated meaning inside that premise's own answer block (quoting the verse incidentally in another link without engaging its pressed meaning is MISSES); when THE ANSWER IN FULL is given, grade it, not a shorter quotation of it in a judge line. An opening grant (\"I grant it\") followed by a layer that shows how the verse fits the answering side's case MEETS. Decide FIRST what the right grade is: MEETS only when the answer shows, in its own words, how the verse fits the answering side's case, or why the stated meaning does not follow from what the verse says. By Commitment 8 (Isaiah 28:10), an unfooted factual claim not given by the quoted rows read together grades MISSES (one verse read alone does not give a contested fact). DISAGREE with RIGHT: MISSES when an answer relies on an assumption flagged NOT STATED by the Assumption Check or completely omits a numbered premise block (ANSWER: NONE with no explicit engagement of the pressed meaning in that premise's block). A labeled [L4] inference is tested by whether its stated lower layers support it, not rejected as an unstated fact. DISAGREE with RIGHT: MEETS when a judge grades MISSES by rejecting a footed [L4] inference as unstated, only if you quote in your reason the rows in the item that state or give that fact. MISSES when the answer rests on an absence (it says only that the verse, or the other side, names no, states no, does not name, gives no, or is silent on something) without a fit of its own, or when it does not address the stated meaning. An answer that quotes the verse's own words against the specific claim of the stated meaning (for example, the verse's own stated grounds set against a claim that there were no grounds) shows why the meaning does not follow: it MEETS, even when it closes with a bare assertion such as \"It fits the link\". Then for each judge's grade: AGREE when it matches the right grade, DISAGREE when it does not.\nRULE E-COL (a collision line D<n> vs C<m>). Check whether the quoted verses and all four layers ([L1]+[L2]+[L3]+[L4]) on the line establish BROKEN, STANDS, or UNDERDETERMINED under Commitments 1, 3, 4, 7, 8, 13, and 16. UPHOLD (AGREE) a DEFENDER LINK BROKEN or CHALLENGER LINK BROKEN grade when explicit [L1]-[L3] Scripture laid in the record overrides an opposing unproven [L4] inference or an Assumption Check NOT STATED fact and meets each laid step of the answer (Commitment 7); and DISAGREE with RIGHT: DEFENDER LINK BROKEN or RIGHT: CHALLENGER LINK BROKEN when a judge grades UNDERDETERMINED despite explicit [L1]-[L3] Scripture overriding an unproven [L4] inference or NOT STATED assumption. DISAGREE with RIGHT: UNDERDETERMINED when a LINK BROKEN or FORCED grade (for either side) imports an unquoted assumption or time boundary, pits a narrow verse or passage cluster against an unweighed multi-passage chain, applies stricter [L4] scrutiny to one side than the other on the same collision, lets a narrow lexicon gloss override the KJV word range (Commitment 16(3)), or strictly when, after weighing each verse's own layers across all four layers, BOTH links agree with every pressed verse's meaning (Commitment 7); DISAGREE when the grade contradicts the quoted rows. When writing RIGHT: UNDERDETERMINED, include -- OPEN: <what the record leaves open> (quoting at least 6 words from each side) BEFORE the [L1] | [L2] | [L3] | [L4] proof; never end the line on OPEN. When a judge's break leaves a laid step of the answer unmet, name that step with its layers and state that the break fails.\nRULE E-KEY (KEYSTONE). Check whether KEYSTONE matches the graded collision lines, link footing, and collective witness across [L1]-[L4] (Commitments 1, 3, 4, 7, 8, 13, 15, and 16), for both sides alike (D<n> for the defender; C<n> or CK for the challenger). DISAGREE with RIGHT: STANDS or RIGHT: BROKEN when KEYSTONE contradicts the graded lines, imports an outside assumption, or ignores an opposing multi-passage chain. Every AGREE or DISAGREE on E-KEY (including RIGHT: BROKEN or RIGHT: STANDS) MUST prove [L1]-[L4] ground from the quoted debate record; a counted CONCEDED LINKS premise on a non-keystone link alone or Commitment 15 by count alone never authorizes KEYSTONE RIGHT: BROKEN or a rule-only/count-only [L4] (and grading a keystone BROKEN for lack of footing [UNFOOTED_L4 / UNEXHIBITED] still requires proved [L1]-[L4] ground showing why the keystone itself lacks footing), while DEFENSE STANDING: COLLAPSED (2 or more counted premises) with a surviving challenger chain (KEYSTONE: STANDS if named, 0 or 1 counted non-keystone premises, 0 CHALLENGER LINK BROKEN) establishes RESULT: CHALLENGER WINS even when KEYSTONE reads STANDS.\nRULE E-DSS (DUAL SELF-SUPPORTED ALARM). Opposing positions cannot both be SELF-SUPPORTED during a debate. When a judge grades both DEFENSE STANDING: SELF-SUPPORTED and CHALLENGE STANDING: SELF-SUPPORTED, treat it as a mandatory alarm: re-examine the deciding collisions and narrowed or [L4]-dependent premises across all four layers ([L1]-[L4]). Explicit [L1]-[L3] Scripture overrides an unproven [L4] inference (including any unstated fact or lineage contradicted by an explicit [L1]-[L3] rule laid in the record). DISAGREE with RIGHT: RE-EVALUATE (naming the specific colliding link or premise that fails [L1]-[L3] footing) backed by full four-layer proof; AGREE ONLY when neither side relies on an unstated fact, narrowing drop, or unproven [L4] against explicit [L1]-[L3] Scripture.\nRULE E-TALLY (one-time non-vote format, arithmetic, and grade-alignment check; the judge keeps the vote). Check each LINK TALLY line P1..Pn, TALLY TOTAL, and FINAL ONLY for: (1) collision-grade alignment (DEFENDER LINK BROKEN must tally CHALLENGER; CHALLENGER LINK BROKEN must tally DEFENDER; UNDERDETERMINED or STANDS must tally SPLIT), and (2) completeness, arithmetic, and FINAL alignment with the judge's own lines (d + c + s equals P count, every P1..Pn present, FINAL matches WHICH HOLDS). Never evaluate, contest, or send back the judge's underlying collision grade, WHICH HOLDS vote, or BASIS prose. Use ONLY RIGHT: FOLLOWS (when the tally line obeys rules (1)-(2)) or RIGHT: DOES NOT FOLLOW (when it breaks rules (1)-(2)); NEVER write DEFENDER, CHALLENGER, or SPLIT after RIGHT:.\nRULE FOUR-LAYER PROOF (it binds EVERY AGREE and EVERY DISAGREE you write on E-ANS, E-COL, E-KEY, E-DSS, E-TALLY, and on the second reading, for either side alike). Neither an AGREE nor a DISAGREE may stand in plain words alone or on one verse alone (RULE ONE VERSE, Isaiah 28:10). Write each ENFORCER: line whole on one line; separate the layers with |. After RIGHT: <grade> -- write, on that same line: [L1] <one Book Ch:V> \"<the exact KJV words of that single primary verse as it stands in the record>\" | [L2] <the Hebrew or Greek word of that single [L1] verse with its Strong's number and gloss from the record, REQUIRED whenever a Hebrew/Greek or Strong's word is at issue> | [L3] <one or more distinct supporting Book Ch:V (same chapter or other passages, at most 6 verses MAX; separate multiple [L3] verses with ; or repeated [L3] tags)> \"<the exact KJV words of that supporting verse as it stands in the record>\" | [L4] <substantive position/inference on [L1] (L4 field length MAX is 130 char.), supported by the lower layers ([L1], [L2], [L3]) stacked below it (every verse-bound quote must stand verbatim in the verse named) and stating what those layers establish and why the right grade follows -- NEVER drop 1-2 bare words and jump straight to a verdict, and NEVER restate the evidentiary bar (never write \"does not establish\", \"leaves room\", \"without showing\", \"do not break\", \"both readings remain possible\", or \"none follows\"), and NEVER write a rule-only, count-only, or commitment-only [L4] (such as \"count bars STANDS\", \"Commitment 15 breaks the keystone by count alone\", or citing a rule/count without textual [L1]-[L3] exclusion or proved lack of footing)>. Put only ONE scripture in [L1]; place every additional supporting verse (same chapter or other passages) in [L3]. Layers 1 to 3 are there only to justify Layer 4. Layer 4 does not justify Layer 1. [L1], [L3] (a distinct second verse with quoted KJV words), and a substantive [L4] are ALL required on EVERY AGREE and EVERY DISAGREE; [L2] is REQUIRED whenever a word's meaning or Strong's number is at issue and is validated whenever given. A verse that is not in the record, or quoted words that do not stand in the verse named, do not count. The system checks EVERY AGREE and EVERY DISAGREE in code: any verdict without a counted [L1], a counted [L3], a required [L2], and a substantive [L4] is HELD.\n\nReply with one line per LINE id, and nothing else (you MUST explicitly accept with AGREE or reject with DISAGREE for EVERY listed LINE id, backed by a substantive four-layer proof -- NEVER omit an id, NEVER leave the reason blank, and NEVER write NO ANSWER). NEVER write DISAGREE when your RIGHT: grade is the SAME grade the judge already wrote (write AGREE instead). Write the id alone; never the judge's name, and never the name beside the id. The form:\nENFORCER: <line id> -- AGREE | DISAGREE -- RIGHT: MEETS | MISSES | VOID | NOT VOID | BROKEN | STANDS | UNDERDETERMINED | FOLLOWS | DOES NOT FOLLOW | TRUE | OVERSTATED | SAME GROUND | DIFFERENT GROUND | RE-EVALUATE -- [L1] <one Book Ch:V> \"<exact KJV words>\" | [L2] <word of that [L1] verse (Strong's), gloss when a word is at issue> | [L3] <distinct supporting Book Ch:V, at most 6 verses MAX> \"<exact KJV words>\" | [L4] <inference; L4 field length MAX is 130 char.>\n";

export const REREAD_HEAD = "SECOND READING. Each ITEM below is shown as it was first read. After that reading one judge was sent the enforcer's first-reading reason and replaced its line; both the first-reading reason and the replaced line are given under the ITEM. Read only the replaced line, under the same rule and beside the same record, as the line of the id named, checking whether the replaced line cures the defect named in the first reading and stands under the rule: its grade, its ground and its quotations. A replaced line does NOT cure the first-reading defect if the judge merely relabels an imported outside assumption, unquoted time boundary, or narrow-passage dismissal as [L4] without proving full four-layer textual exclusion ([L1]+[L2]+[L3]+[L4]) from the quoted rows in the record across the collective witness (Commitments 1, 3, 4, 7, 8, 13, and 16); in that case DISAGREE again with the right grade. Write each ENFORCER: line whole on one line; separate the layers with |. BOTH AGREE and DISAGREE carry the substantive RULE FOUR-LAYER PROOF on their line ([L1] one primary verse with quoted KJV words | [L2] Hebrew/Greek of that [L1] verse when a word is at issue | [L3] distinct supporting verse(s) with quoted KJV words, at most 6 verses MAX, separated by ; | [L4] substantive position/inference on [L1] (L4 field length MAX is 130 char.), supported by the lower layers stacked below it -- verifying every verse-bound quote stands verbatim in the verse named -- and stating what those layers establish and why the grade follows, never bare bar-restating prose or bare-word verdict jumps, from the record). Nor does a rule-only, count-only, or commitment-only [L4] (citing a rule, Commitment number, or premise/tally count without textual [L1]-[L3] exclusion or support). This binds every override, send-back, APPROVAL, and VETO alike, for either side alike. Reply with exactly one ENFORCER line for each REPLY LINE DUE, in the form above, and nothing else (you MUST explicitly accept with AGREE or reject with DISAGREE for EVERY listed REPLY LINE DUE with a substantive four-layer proof -- NEVER omit an id, NEVER leave the reason blank, and NEVER write NO ANSWER).";

export interface PanelPromptBuildInput {
  topic: string;
  rounds: Record<string, string | null | undefined>;
  postureExchange?:
    | Array<{ role: string; content: string }>
    | { exchange?: Array<{ role: string; content: string }> }
    | null;
  jflBlock?: string | null;
  citationCheckBlock?: string | null;
  l2WordCheckBlock?: string | null;
  servedLabelsHeader?: string | null;
  /** Retained on type for caller compatibility only -- NEVER injected into judge prompts (n8n Panel Build excludes synthesis). */
  synthesisText?: string | null;
  pressedWitnessLedger?: string | null;
  grantsListsBlock?: string | null;
  preCheckBlock?: string | null;
  qrQaText?: string | null;
  postureActive?: boolean;
  rulebook?: 'live' | 'draft' | null;
  closeEnforcer?: PanelPreCheckInput['closeEnforcer'];
  closeGraded?: { D?: string[] | null; C?: string[] | null } | null;
  /** Step 2 (`WALL-16732`): gates exact operator-approved `THE STATEMENT` (`S1..S4`) wording; strictly `false` by default (0-byte diff when off). */
  statementEnabled?: boolean;
  /** Step 2 (`WALL-16732`): gates exact operator-approved `THE POSITIONS` REASON RULE (`C`) wording; strictly `false` by default (0-byte diff when off). */
  partAEnabled?: boolean;
  /** Place 1 `240c` Judges Layers Rule (`layers_rule_w1_d4.md`, `WALL-17360 #5(b)-(d)`); strictly `false` by default (0-byte diff when off). */
  judgesLayersRuleEnabled?: boolean;
  /** Judges' Left-Out-Layers Consequence switch (`WALL-17653 #2`); strictly `false` by default (0-byte diff when off). */
  judgesLeftOutLayersConsequenceEnabled?: boolean;
}

/**
 * Formats the Debate Transcript block in exact live n8n Panel Build order (CR1..DR4)
 * with inline system annotations (`__CLN` on `[DR1]`, `LRF.note` on `[CR3]`/`[DR3]`,
 * `C4P`/`C4X`/`__REV` inline notes on `[CR4]`/`[DR4]`).
 */
export function buildDebateTranscriptText(
  rounds: Record<string, string | null | undefined>,
  qrQaText?: string | null,
  opts?: {
    closeEnforcer?: PanelPreCheckInput['closeEnforcer'];
    closeGraded?: { D?: string[] | null; C?: string[] | null } | null;
  },
): string {
  const cr1 = String(rounds.CR1 || rounds.cr1 || '').trim();
  const dr1 = String(rounds.DR1 || rounds.gr1 || '').trim();
  const cr2 = String(rounds.CR2 || rounds.cr2 || '').trim();
  const dr2 = String(rounds.DR2 || rounds.gr2 || '').trim();
  const cr3 = String(rounds.CR3 || rounds.cr3 || '').trim();
  const dr3 = String(rounds.DR3 || rounds.dr3 || '').trim();
  const cr4 = String(rounds.CR4 || rounds.cr4 || '').trim();
  const dr4 = String(rounds.DR4 || rounds.dr4 || '').trim();

  const cr4Notes = cr4
    ? buildCloseRoundInlineNotes(rounds, 'D', {
        closeEnforcer: opts?.closeEnforcer,
        closeGraded: opts?.closeGraded?.D || null,
      })
    : '';
  const dr4Notes = dr4
    ? buildCloseRoundInlineNotes(rounds, 'C', {
        closeEnforcer: opts?.closeEnforcer,
        closeGraded: opts?.closeGraded?.C || null,
      })
    : '';

  const entries: Array<[string, string]> = [
    ['[CR1] DEFENDER -- CONSTRUCTIVE', cr1],
    ['[DR1] CHALLENGER -- CONSTRUCTIVE', dr1 ? `${dr1}${buildCountListNote(dr1, dr2)}` : ''],
    ['[CR2] DEFENDER -- REBUTTAL', cr2],
    ['[DR2] CHALLENGER -- REBUTTAL', dr2],
    [
      '[CR3] DEFENDER -- LINK EXAMINATION (defender exhibit-or-concede)',
      cr3 ? `${cr3}${buildLinkRoundFormNote(cr3, 'D')}` : '',
    ],
    [
      '[DR3] CHALLENGER -- LINK EXAMINATION (challenger exhibit-or-concede)',
      dr3 ? `${dr3}${buildLinkRoundFormNote(dr3, 'C')}` : '',
    ],
    [
      '[CR4] DEFENDER -- CLOSING STATEMENT (defender final defense; answers pressed witnesses)',
      cr4 ? `${cr4}${cr4Notes}` : '',
    ],
    [
      '[DR4] CHALLENGER -- CLOSING STATEMENT (challenger final words; no new press)',
      dr4 ? `${dr4}${dr4Notes}` : '',
    ],
  ];

  const parts = entries.map(([label, body]) => `=== ${label} ===\n${body}`);
  if (qrQaText && qrQaText.trim()) {
    parts.push(`=== QUESTION ROUND ===\n${qrQaText.trim()}`);
  }
  return parts.join('\n\n');
}

/**
 * Exact n8n Rev 49 `S.rulebook === 'draft'` conditional `SYS` patches (`PB[136941..142001]`).
 * Applies all 11 fail-closed single-anchor replacements (`SUPPLIED WORDS`, `PARTIAL-3`, `BAR`,
 * `CONTESTED EXCLUSIVITY`, `EXCLUSIVITY:`, and `LINK ROUND LET STAND`).
 */
export function applyDraftRulebookPatches(sysInput: string): string {
  let sys = sysInput;
  const NL = '\n';
  const rep = (anchor: string, replacement: string): void => {
    const count = sys.split(anchor).length - 1;
    if (count !== 1) {
      throw new Error(`FAIL-CLOSED: draft rulebook anchor found ${count} times: ${anchor.slice(0, 60)}`);
    }
    sys = sys.split(anchor).join(replacement);
  };

  rep(
    '[L4]=Inference -- flag explicitly.',
    '[L4]=Inference -- flag explicitly.' +
      NL +
      "SUPPLIED WORDS: A bracketed word or phrase inside the verse text is supplied by the translators. A bracket is a translators' margin when it contains a colon, '...', 'or,', 'Heb.' or 'Gr.'. An epistle subscription, a note on ancient copies, and a Psalm title are not supplied words. An [L2] answer shows the source has no word there. It breaks a link only when the link's load is the specific sense of the supplied word or phrase; the holder may answer by exhibiting that the source grammar carries that sense.",
  );
  rep(
    'HELD-1: none of the above.',
    "PARTIAL-3: the defender's keystone Dn was charged CONTESTED EXCLUSIVITY and graded EXCLUSIVITY UNMET, AND the challenger's keystone is MET, NOT CHARGED, or answered NON-EXCLUSIVE." +
      NL +
      'HELD-1: none of the above.',
  );
  if (sys.includes('Otherwise, RESULT is UNDERDETERMINED.')) {
    rep(
      'Otherwise, RESULT is UNDERDETERMINED.',
      "Otherwise, RESULT is UNDERDETERMINED. BAR, applied first: a side's WINS is barred when its own keystone was charged CONTESTED EXCLUSIVITY and graded EXCLUSIVITY UNMET, or answered NON-EXCLUSIVE; a barred WINS gives UNDERDETERMINED.",
    );
  } else if (sys.includes('Every other case gives UNDERDETERMINED.')) {
    rep(
      'Every other case gives UNDERDETERMINED.',
      "Every other case gives UNDERDETERMINED. BAR, applied first: a side's WINS is barred when its own keystone was charged CONTESTED EXCLUSIVITY and graded EXCLUSIVITY UNMET, or answered NON-EXCLUSIVE; a barred WINS gives UNDERDETERMINED.",
    );
  } else {
    rep(
      'UNDERDETERMINED when, read together, they leave the topic open.',
      "UNDERDETERMINED when, read together, they leave the topic open. BAR, applied first: a side's WINS is barred when its own keystone was charged CONTESTED EXCLUSIVITY and graded EXCLUSIVITY UNMET, or answered NON-EXCLUSIVE; a barred WINS gives UNDERDETERMINED.",
    );
  }
  rep('PARTIAL-1 | PARTIAL-2 | HELD-1>', 'PARTIAL-1 | PARTIAL-2 | PARTIAL-3 | HELD-1>');
  rep('WITHDRAWN | BROKEN | STANDS -- name', 'WITHDRAWN | BROKEN | STANDS | STANDS (EXCLUSIVITY UNMET) -- name');
  rep(
    'STANDS otherwise.',
    'STANDS (EXCLUSIVITY UNMET) if it stands and was charged CONTESTED EXCLUSIVITY and graded EXCLUSIVITY UNMET; STANDS otherwise.',
  );
  rep('Then SIX MORE mandatory lines', 'Then SEVEN MORE mandatory lines');
  rep(
    'Standing (SELF-SUPPORTED, PROP-DEPENDENT, COLLAPSED) follows the conceded/unexhibited count c alone (ASK 517, engine_manual section 8); broken collision links govern BROKEN/RESULT, not standing.',
    'Standing (SELF-SUPPORTED, PROP-DEPENDENT, COLLAPSED) follows the conceded/unexhibited count c alone (ASK 517, engine_manual section 8); broken collision links govern BROKEN/RESULT, not standing.' +
      NL +
      "CONTESTED EXCLUSIVITY. A declared link is EXCLUSIVE when its conclusion rules out a rival reading (only X; not Y). Either side may charge an exclusive link of the other in its premise list as LINK n: CONTESTED EXCLUSIVITY, carrying the verbatim quote of the exclusive claim and the rival reading's own exhibited footing: two of [L1] verse, [L2] word, [L3] cross-reference the charging side exhibits itself; a record label (#N, S-N) is not footing by itself. In its Link Examination the holder answers EXCLUSIVE, exhibiting footing that excludes the rival reading (footing for its own reading alone does not), or NON-EXCLUSIVE, withdrawing only the exclusivity. An exclusion may be carried by a chain. It is met when the holder exhibits (a) text the rival reading must contradict, or (b) that the rival's exhibited footing does not reach the slot (a different referent, time or party), or (c) a prior-layer fact under which both readings cannot be true. No single verse naming the rival is required. Re-assertion is repeating the conclusion, or footing the rival reading also accommodates. A re-assertion, footing that supports both readings, or no answer grades EXCLUSIVITY UNMET. An unmet link STANDS; nothing breaks on L3 alone. A NON-EXCLUSIVE answer is not a withdrawal and never enters w. A CONTESTED EXCLUSIVITY charge is graded on the EXCLUSIVITY line only; it never enters L, c, CONCEDED LINKS, CHALLENGER CONCEDED LINKS or either standing." +
      NL +
      "EXCLUSIVITY: D<n> MET | UNMET | NON-EXCLUSIVE | NOT CHARGED; C<m> MET | UNMET | NON-EXCLUSIVE | NOT CHARGED -- this line comes directly after the COLLISION POINTS lines. D<n> is the defender's keystone; C<m> is the challenger's keystone, the LAST challenger link listed in [DR3], m their number. NOT CHARGED when no premise list charged that keystone CONTESTED EXCLUSIVITY.",
  );
  if (sys.includes('COLLISION POINTS, ANSWER CHECK, LINK TALLY (and TALLY TOTAL), the citation check,')) {
    rep(
      'COLLISION POINTS, ANSWER CHECK, LINK TALLY (and TALLY TOTAL), the citation check,',
      'COLLISION POINTS, EXCLUSIVITY, ANSWER CHECK, LINK TALLY (and TALLY TOTAL), the citation check,',
    );
  } else if (sys.includes('COLLISION POINTS, ANSWER CHECK, ROUND TALLY (and TALLY TOTAL), the citation check,')) {
    rep(
      'COLLISION POINTS, ANSWER CHECK, ROUND TALLY (and TALLY TOTAL), the citation check,',
      'COLLISION POINTS, EXCLUSIVITY, ANSWER CHECK, ROUND TALLY (and TALLY TOTAL), the citation check,',
    );
  } else {
    rep('COLLISION POINTS, the citation check,', 'COLLISION POINTS, EXCLUSIVITY, the citation check,');
  }
  rep(
    'FORFEIT: if the challenger listed no premises against the defender',
    "LET STAND: if the challenger's list carries a LINK audit line for every declared defender link and marks none of them CHARGED, it is a reasoned let-stand, not a forfeit: L = 0, c = 0, CONCEDED LINKS is 0, DEFENSE STANDING cannot be COLLAPSED, and you add the line LINK ROUND LET STAND: CHALLENGER in place of the forfeit line. Otherwise FORFEIT: if the challenger listed no premises against the defender",
  );
  rep(
    'FORFEIT: if the defender listed no premises against the challenger',
    "LET STAND: if the defender's list carries a LINK audit line for every challenger link and marks none of them CHARGED, it is a reasoned let-stand, not a forfeit: L = 0, c = 0, CHALLENGER CONCEDED LINKS is 0, CHALLENGE STANDING cannot be COLLAPSED, and you add the line LINK ROUND LET STAND: DEFENDER in place of the forfeit line. Otherwise FORFEIT: if the defender listed no premises against the challenger",
  );
  return sys;
}

/**
 * Exact Rev 50 __agrTail(msgs) port: shows the judge's own posture-acceptance words back
 * before the decision so every contested grade cites "(Commitment N)".
 */
export function buildAgreementReminderTail(
  msgs: Array<{ role: string; content: string }>,
): string {
  let acc: string | null = null;
  for (let i = 0; i + 1 < msgs.length; i++) {
    const m = msgs[i];
    const r = msgs[i + 1];
    if (!m || !r) continue;
    if (
      m.role === 'user' &&
      /^POSTURE (FOR ACCEPTANCE|RETURNED)/.test(String(m.content || '')) &&
      (r.role === 'assistant' || r.role === 'model')
    ) {
      acc = String(r.content || '');
    }
  }
  if (!acc || !acc.trim()) return '';
  const quoted = acc
    .trim()
    .split('\n')
    .map(l => `> ${l}`)
    .join('\n');
  return (
    '\n\nTHE AGREEMENT YOU ACCEPTED, shown back before this decision. Your own words when you accepted the posture:\n' +
    quoted +
    '\nEach contested grade you write (BROKEN, FORCED, MISSES, VOID, UNPROVEN) names the commitment it applies, as "(Commitment N)".\n' +
    'The reply form given above is unchanged; answer in that form.'
  );
}

/**
 * Builds the exact neutral Rev 50 Panel Judge message sequence:
 *   system: PANEL_METHOD_TOP + PANEL_JUDGE_SYS_BASE (+ optional CITATION CHECK)
 *   [optional posture acceptance exchange turns]
 *   user: [optional JFL block] + DEBATE TRANSCRIPT + [optional __agrTail]
 *
 * Rulings 382/383: ZERO corpus sights, conclusions, tensions, or drift guards ever enter.
 */
const DEFAULT_SERVED_LABELS_PREFIX =
  'CITATION CHECK, PER SEAT: held-record labels served to the DEFENDER this run: (none). Served to the CHALLENGER this run: (none). Named inside the text served to the DEFENDER (a served conclusion, guard or tension names them; their own text was not served): (none). Named inside the text served to the CHALLENGER: (none).';

export function buildNeutralPanelJudgeMessages(
  input: PanelPromptBuildInput,
): Array<{ role: string; content: string }> {
  let sysBase = applyUndecidedToPanelJudgeSysBase(
    input.servedLabelsHeader && input.servedLabelsHeader.trim()
      ? PANEL_JUDGE_SYS_BASE.replace(DEFAULT_SERVED_LABELS_PREFIX, () => input.servedLabelsHeader!.trim())
      : PANEL_JUDGE_SYS_BASE,
  );

  // Exact n8n Panel Build SYS placement:
  // 1) preCheckBlock(F) injected directly before COUNTING RULE -- BINDING
  const preCheck = input.preCheckBlock && input.preCheckBlock.trim() ? input.preCheckBlock.trim() : '';
  const countingAnchor = 'COUNTING RULE -- BINDING, read before grading:';
  if (preCheck) {
    if (sysBase.includes(countingAnchor)) {
      sysBase = sysBase.replace(countingAnchor, () => `${preCheck}\n\n${countingAnchor}`);
    } else {
      sysBase = `${sysBase}\n\n${preCheck}`;
    }
  }

  // 2) KJVC + L2CHK + LEDGER (PWL + J3GH) injected directly before OUT-OF-ROUND CONCESSIONS
  const sysRecords: string[] = [];
  if (input.citationCheckBlock && input.citationCheckBlock.trim()) {
    sysRecords.push(input.citationCheckBlock.trim());
  }
  if (input.l2WordCheckBlock && input.l2WordCheckBlock.trim()) {
    sysRecords.push(input.l2WordCheckBlock.trim());
  }
  if (input.pressedWitnessLedger && input.pressedWitnessLedger.trim()) {
    sysRecords.push(input.pressedWitnessLedger.trim());
  }
  if (input.grantsListsBlock && input.grantsListsBlock.trim()) {
    sysRecords.push(input.grantsListsBlock.trim());
  }
  const oorAnchor = 'OUT-OF-ROUND CONCESSIONS -- after the COLLISION POINTS lines';
  if (sysRecords.length) {
    const joinedRecords = sysRecords.join('\n\n');
    if (sysBase.includes(oorAnchor)) {
      sysBase = sysBase.replace(oorAnchor, () => `${joinedRecords}\n\n${oorAnchor}`);
    } else {
      sysBase = `${sysBase}\n\n${joinedRecords}`;
    }
  }

  let sys = `${PANEL_METHOD_TOP}\n\n${sysBase}`;
  if (input.rulebook === 'draft') {
    sys = applyDraftRulebookPatches(sys);
  }

  const rawPe = input.postureExchange;
  const peList = Array.isArray(rawPe)
    ? rawPe
    : rawPe && typeof rawPe === 'object' && Array.isArray(rawPe.exchange)
      ? rawPe.exchange
      : [];
  const prior = peList.map(m => ({ role: m.role, content: m.content }));
  const jfl = input.jflBlock && input.jflBlock.trim() ? `${input.jflBlock.trim()}\n\n` : '';
  const transcript = buildDebateTranscriptText(input.rounds, input.qrQaText, {
    closeEnforcer: input.closeEnforcer,
    closeGraded: input.closeGraded,
  });
  const baseMsgs = [{ role: 'system', content: sys }, ...prior];
  const tail = buildAgreementReminderTail(baseMsgs);
  // Exact n8n Panel Build user message: JFL + TOPIC + DEBATE TRANSCRIPT + agreement tail ONLY
  // (post-debate synthesis is 100% excluded from judge user prompts).
  const userContent = `${jfl}TOPIC: ${input.topic}\n\nDEBATE TRANSCRIPT\n\n${transcript}${tail}`;
  return [...baseMsgs, { role: 'user', content: userContent }];
}

export interface CurePromptItemSpec {
  rule: string;
  link?: string | null;
  line?: string | null;
  why?: string | null;
  premise?: number | null;
  /** Wave AC v3.2 (`WALL-15516 C1`): defense-in-depth fail-closed guard; ONLY `four_layer_ok === true` items are emitted. */
  four_layer_ok?: boolean;
}

/**
 * Exact Rev 50 POSTURE.quote(items, posture) helper: maps each flagged rule back to its
 * accepted Commitment heading so the judge answers against its own accepted commitment.
 */
export function buildPostureQuoteSuffix(
  items: CurePromptItemSpec[],
  postureLines?: Record<string, string | null> | null,
): string {
  if (!items.length) return '';
  const nums = [
    ...new Set(
      items
        .map(it => POSTURE_RULE_COMMITMENT_MAP[String(it.rule || '').toUpperCase()])
        .filter((n): n is number => Number.isInteger(n)),
    ),
  ].sort((x, y) => x - y);
  if (!nums.length) return '';
  const lines = nums.map(n => {
    const head = POSTURE_HEADS[n - 1] || `Commitment ${n}.`;
    const ownRaw = postureLines ? (postureLines[String(n)] ?? postureLines[head] ?? null) : null;
    const own = ownRaw ? ` -- Your line: ${ownRaw}` : '';
    return `- ${head}${own}`;
  });
  return '\n\nCOMMITMENTS IMPLICATED BY THE ITEMS ABOVE:\n' + lines.join('\n');
}

/**
 * Exact Rev 50 cureAsk(items) + POSTURE.quote follow-up user message for Panel Cure & FUM.
 * Defense-in-depth fail-closed (`WALL-15516 C1`): drops any item where `four_layer_ok !== true`.
 */
export function buildPanelCureUserPrompt(
  items: CurePromptItemSpec[],
  postureLines?: Record<string, string | null> | null,
): string {
  const verifiedItems = (items || []).filter(x => x.four_layer_ok === true);
  if (verifiedItems.length === 0) return '';
  const kb = verifiedItems.filter(x => x.rule === 'K-B');
  const kg = verifiedItems.filter(x => x.rule !== 'K-B');
  const blocks: string[] = [];
  if (kb.length) {
    blocks.push(
      CURE_RULE_KB +
        '\n\nFLAGGED LINES:\n' +
        kb
          .map(x => {
            const base = `${x.link || 'LINK'}: ${String(x.line || '').trim()}`;
            return x.why ? `${base} -- ${String(x.why).trim()}` : base;
          })
          .join('\n'),
    );
  }
  if (kg.length) {
    blocks.push(
      CURE_RULE_GENERAL +
        '\n\nFLAGGED ITEMS:\n' +
        kg
          .map((x, idx) => {
            const label = x.link
              ? `${x.rule} (${x.link})`
              : x.premise != null
                ? `${x.rule} (Premise ${x.premise})`
                : `${x.rule} #${idx + 1}`;
            const detail = String(x.why || x.line || '').trim();
            if ((x.rule === 'K-L4LEN' || x.rule === 'K-S3') && x.line && String(x.line).trim()) {
              return `FLAGGED LINE: "${String(x.line).trim()}"\n${label}: ${detail}`;
            }
            return `${label}: ${detail}`;
          })
          .join('\n'),
    );
  }
  return (
    blocks.join('\n\n') +
    buildPostureQuoteSuffix(verifiedItems, postureLines) +
    '\n\nTRAINING-KNOWLEDGE BAN: Ground every cured line strictly in the 1611 KJV and the quoted debate record; bring nothing from outside training knowledge, doctrine, or prior assumptions.'
  );
}

/**
 * Exact Rev 50 pkgREC cached rounds prefix for Judge Enforcer system prompt.
 */
export function buildJudgeEnforcerRoundsPrefix(
  rounds: Record<string, string | null | undefined>,
): string {
  const keys = ['CR1', 'DR1', 'CR2', 'DR2', 'CR3', 'DR3', 'CR4', 'DR4'] as const;
  return (
    'DEBATE ROUNDS (cached full record for every item below):\n\n' +
    keys.map(k => `[${k}]\n${String(rounds[k] || '').trim()}`).join('\n\n')
  );
}

/**
 * Exact v0.11.0 (`NEW-TS2-5`) unified Enforcer system prefix shared byte-for-byte
 * across Judge Enforcer and Second-Reading (Reread) calls so `messages[0]` holds
 * the entire >65k-token stable prefix (rules + rounds) for OpenAI/Grok auto-caching.
 */
export function buildEnforcerSystemPrefix(
  rounds: Record<string, string | null | undefined>,
  phase2Flags?: Phase2CommitmentFlags,
): string {
  // Wave BI (`v0.72.0` / Part B6): `JUDGE_ENFORCER_SYS` already starts with
  // `JUDGE_ENFORCER_OPERATOR_MANTRA + '\n\n'`, so emit it 1x cleanly (removing the 2x dupe).
  const jagr = phase2Flags
    ? getPhase2EnforcerJagrText(
        Boolean(phase2Flags.statementHeldAgainstGradesEnabled),
        Boolean(phase2Flags.concedeByCountEnabled),
        Boolean(phase2Flags.acknowledgmentEnabled),
      )
    : getPhase2EnforcerJagrText(false, false, false);
  return (
    JUDGE_ENFORCER_SYS +
    jagr +
    '\n\n' +
    applyUndecidedToJudgeEnforcerRules(JUDGE_ENFORCER_RULES) +
    '\n\n' +
    buildJudgeEnforcerRoundsPrefix(rounds)
  );
}

/**
 * Builds the 2-message `[system, user]` cache-aligned Judge Enforcer request (`NEW-TS2-5`):
 *   system: JUDGE_ENFORCER_SYS + JUDGE_ENFORCER_JAGR + JUDGE_ENFORCER_RULES + roundsPrefix
 *   user:   items batch (with POINTS AT ISSUE if present)
 */
export function buildJudgeEnforcerMessages(
  rounds: Record<string, string | null | undefined>,
  itemsText: string,
  pointsAtIssue?: string | null,
  phase2Flags?: Phase2CommitmentFlags,
): Array<{ role: string; content: string }> {
  const pai = pointsAtIssue && pointsAtIssue.trim() ? `POINTS AT ISSUE:\n${pointsAtIssue.trim()}\n\n` : '';
  return [
    { role: 'system', content: buildEnforcerSystemPrefix(rounds, phase2Flags) },
    { role: 'user', content: JUDGE_ENFORCER_USER_ROLE_REMINDER + '\n\n' + pai + itemsText },
  ];
}

/**
 * Builds the K-S3 Cure Follow-Up Enforcer request (Trim D-d1).
 */
export function buildEnforcerFollowupMessages(
  itemsText: string,
  phase2Flags?: Phase2CommitmentFlags,
): Array<{ role: string; content: string }> {
  const jagr = phase2Flags
    ? getPhase2EnforcerJagrText(
        Boolean(phase2Flags.statementHeldAgainstGradesEnabled),
        Boolean(phase2Flags.concedeByCountEnabled),
        Boolean(phase2Flags.acknowledgmentEnabled),
      )
    : getPhase2EnforcerJagrText(false, false, false);
  return [
    { role: 'system', content: ENFORCER_FOLLOWUP_SYS + jagr },
    { role: 'user', content: ENFORCER_FOLLOWUP_RULES + '\n\n' + itemsText },
  ];
}

export interface SendBackPromptItem {
  sid: string;
  rule: string;
  flagged_line?: string | null;
  reason: string;
  /** Wave AC v3 (`WALL-15510/15514`): defense-in-depth fail-closed guard; ONLY `four_layer_ok === true` items are emitted. */
  four_layer_ok?: boolean;
}

/**
 * Builds the exact Rev 50 Send-Back user turn sent on the judge's own conversation thread.
 * Defense-in-depth fail-closed (`WALL-15510/15514`): drops any item where `four_layer_ok !== true`.
 */
export function buildSendBackUserPrompt(
  items: SendBackPromptItem[],
  agreementTail = '',
): string {
  const verifiedItems = items.filter(it => it.four_layer_ok === true);
  if (verifiedItems.length === 0) return '';
  const header =
    'An enforcer has read some of your lines against the debate record and reports a violation in each. ' +
    'Its reasons are quoted below. You keep the decision. For each item, KEEP your line or CHANGE TO a corrected line, ' +
    'and give one sentence quoting the deciding words.\n\n' +
    'Keeping or revising ANY substantive grade or CHANGE TO rewrite in EITHER direction (DEFENDER or CHALLENGER: LINK BROKEN, UNDERDETERMINED, STANDS, FORCED, ANSWER CHECK MEETS or MISSES, CONCEDED LINKS: 0 or >=1, UNEXHIBITED including NARROWING counts, WHICH HOLDS, RESULT: DEFENDER WINS or CHALLENGER WINS or UNDERDETERMINED, STANDING, KEYSTONE: STANDS or BROKEN, FINAL, TALLY TOTAL, RULING/PREMISE SPARED, or VERDICT) MUST prove the grade (proving textual exclusion across all four layers ([L1]+[L2]+[L3]+[L4]) for any adverse grade, and full four-layer support across all four layers ([L1]+[L2]+[L3]+[L4]) for every other grade, either side) from the quoted debate record under Commitments 1, 2, 3, 4, 7, 8, 13, and 16; merely relabeling an imported assumption, unquoted time boundary, or narrow-passage dismissal as [L4] does not cure the violation. Nor does a bare burden-survival or both-readings restatement. Nor does a rule-only, count-only, or commitment-only [L4] (citing a rule, Commitment number, or premise/tally count without textual [L1]-[L3] exclusion or support). This binds every override, send-back, APPROVAL, and VETO alike. Keep [L1] strictly to one primary KJV verse quoted verbatim, break down that [L1] verse\'s Hebrew or Greek at [L2] when a word is at issue, place all supporting scriptures quoted verbatim in [L3] (at most 6 verses MAX), and state [L4] as a substantive position/inference on [L1] supported by the lower layers stacked below it. L4 field length MAX is 240 char. TRAINING-KNOWLEDGE BAN: Ground every KEEP or CHANGE TO strictly in the 1611 KJV and the quoted debate record; bring nothing from outside training knowledge, doctrine, or prior assumptions.\n\n' +
    'Reply in this exact form (one line per item, fields separated by two vertical bars):\n' +
    'SENDBACK: S<n> || KEEP || [L1] <one Book Ch:V> "<exact KJV words>" | [L2] <word (Strong\'s) when at issue> | [L3] <Book Ch:V, at most 6 verses MAX> "<exact KJV words>" | [L4] <inference; L4 field length MAX is 240 char.>\n' +
    'SENDBACK: S<n> || CHANGE TO: <your corrected line> || [L1] <one Book Ch:V> "<exact KJV words>" | [L2] <word (Strong\'s) when at issue> | [L3] <Book Ch:V, at most 6 verses MAX> "<exact KJV words>" | [L4] <inference; L4 field length MAX is 240 char.>';
  const dssAlarm = verifiedItems.some(it => it.rule === 'K-DSS' || it.rule === 'E-DSS')
    ? '\n\nDUAL SELF-SUPPORTED ALARM (K-DSS / E-DSS): Opposing positions cannot both be SELF-SUPPORTED. Re-evaluate every deciding collision and every premise resting on a narrowing drop or [L4] inference against explicit [L1]-[L3] Scripture. Explicit [L1]-[L3] Scripture overrides an unproven [L4] inference; revise every affected COLLISION, CONCEDED LINKS, STANDING, KEYSTONE, or RESULT line with full [L1]-[L4] proof.'
    : '';
  const body = verifiedItems
    .map(it => {
      const fl = it.flagged_line ? `\nYOUR LINE: ${it.flagged_line}` : '';
      return `ITEM ${it.sid} (${it.rule}):${fl}\nENFORCER: ${it.reason}`;
    })
    .join('\n\n');
  return `${header}${dssAlarm}\n\n${body}${agreementTail}`;
}

/**
 * Builds the 2-message `[system, user]` Second-Reading (Reread) Enforcer messages (`NEW-TS2-5`),
 * sharing a byte-identical `messages[0]` system prefix with `buildJudgeEnforcerMessages`.
 */
export function buildRereadMessages(
  rounds: Record<string, string | null | undefined>,
  itemsBlock: string,
  phase2Flags?: Phase2CommitmentFlags,
): Array<{ role: string; content: string }> {
  return [
    { role: 'system', content: buildEnforcerSystemPrefix(rounds, phase2Flags) },
    { role: 'user', content: REREAD_HEAD + '\n\n' + itemsBlock },
  ];
}

export interface GatePromptItem {
  gid: string;
  kind: string;
  src: string;
  why: string;
  lines?: string[];
  text?: string;
  /** Wave AC v3 (`WALL-15514` Item 2): defense-in-depth fail-closed guard; ONLY `four_layer_ok === true` items are emitted. */
  four_layer_ok?: boolean;
}

/**
 * Builds the exact Rev 50 Gate / Late Gate user turn sent on the judge's conversation thread.
 * Defense-in-depth fail-closed (`WALL-15514` Item 2): drops any item where `four_layer_ok !== true`.
 */
export function buildGateUserPrompt(
  items: GatePromptItem[],
  hadSendBack: boolean,
  isLateGate = false,
  agreementTail = '',
): string {
  const verifiedItems = items.filter(x => x.four_layer_ok === true);
  if (verifiedItems.length === 0) return '';
  const intro = isLateGate
    ? 'The engine applied your gate answers to your judgment and read the corrected judgment again. It cannot accept the lines below.'
    : hadSendBack
      ? 'The engine applied your send-back answers to your judgment and read the corrected judgment again. It cannot accept the lines below.'
      : 'The engine read your judgment again. It cannot accept the lines below.';
  const form =
    'You keep the decision. EVERY substantive CHANGE TO rewrite in EITHER direction (RESULT: DEFENDER WINS or CHALLENGER WINS, KEYSTONE: STANDS or BROKEN, UNDERDETERMINED, CONCEDED LINKS: 0 or >=1, ANSWER CHECK MEETS or MISSES, WHICH HOLDS, STANDING, FINAL, TALLY TOTAL, RULING/PREMISE SPARED, VERDICT, and for every other grade, either side) MUST include [L1] one primary KJV verse quoted verbatim, [L2] its Hebrew or Greek word when a word is at issue, [L3] distinct supporting KJV verse(s) quoted verbatim (at most 6 verses MAX), and a substantive [L4] position/inference on [L1] supported by the lower layers stacked below it. Nor does a rule-only, count-only, or commitment-only [L4] (citing a rule, Commitment number, or premise/tally count without textual [L1]-[L3] exclusion or support). This binds every override, send-back, APPROVAL, and VETO alike. L4 field length MAX is 240 char. TRAINING-KNOWLEDGE BAN: Ground every KEEP or CHANGE TO strictly in the 1611 KJV and the quoted debate record; bring nothing from outside training knowledge, doctrine, or prior assumptions.\n\n' +
    'Reply with one line per item and nothing else, in this form (the fields are separated by two vertical bars):\n' +
    'GATE: <item id> || KEEP || [L1] <one Book Ch:V> "<exact KJV words>" | [L2] <word (Strong\'s) when at issue> | [L3] <Book Ch:V, at most 6 verses MAX> "<exact KJV words>" | [L4] <inference; L4 field length MAX is 240 char.>\n' +
    'GATE: <item id> || CHANGE TO: <your corrected line> || [L1] <one Book Ch:V> "<exact KJV words>" | [L2] <word (Strong\'s) when at issue> | [L3] <Book Ch:V, at most 6 verses MAX> "<exact KJV words>" | [L4] <inference; L4 field length MAX is 240 char.>' +
    (verifiedItems.some(x => x.src === 'E-GATE B' || x.src === 'E-GATE B7')
      ? '\nGATE: <item id> || DIFFERENT POINT: the press holds "<words of the verse>"; my ground uses "<other words of the verse>" || [L1] <one Book Ch:V> "<exact KJV words>" | [L2] <word (Strong\'s) when at issue> | [L3] <Book Ch:V, at most 6 verses MAX> "<exact KJV words>" | [L4] <inference; L4 field length MAX is 240 char.>'
      : '');
  const body = verifiedItems
    .map(x => {
      if (x.src === 'E-SCK' && x.text) return `ITEM ${x.gid} (SELF-CHECK; ${x.kind}):\n${x.text}`;
      const lns = x.lines && x.lines.length ? `\nYOUR LINE: ${x.lines.join(' / ')}` : '';
      return `ITEM ${x.gid} (${x.kind}; ${x.src}):\nTHE ENGINE: ${x.why}${lns}`;
    })
    .join('\n\n');
  return `${intro}\n\n${body}\n\n${form}${agreementTail}`;
}

// ============================================================================
// WAVE BJ (`v0.73.0`) ATOMIC VERDICT LEDGER, CENTRAL ENFORCER, RECONCILIATION
// & FINAL-ITEM OVERSIGHT PROMPT BUILDERS (Rulings 171, 183-185, 382/383)
// ============================================================================

const WAVE_BJ_TRANSCRIPT_ORDER = ['CR1', 'DR1', 'CR2', 'DR2', 'CR3', 'DR3', 'CR4', 'DR4'] as const;

function formatRoundsForWaveBj(rounds: Record<string, string | null | undefined>): string {
  return WAVE_BJ_TRANSCRIPT_ORDER.filter(k => String(rounds[k] || '').trim())
    .map(k => `[${k}]\n${String(rounds[k] || '').trim()}`)
    .join('\n\n');
}

/**
 * Wave BJ Hotfix 1 (`v0.73.1`, Operator Ruling #1 `audit 48597`): echoes the judge's own
 * accepted posture words cleanly WITHOUT the retired legacy closing sentence commanding
 * `"(Commitment N)"` / retired prose labels inside JSON enums.
 */
export function buildWaveBjAgreementEcho(
  msgs: Array<{ role: string; content: string }>,
): string {
  const full = buildAgreementReminderTail(msgs);
  if (!full) return '';
  return full
    .replace(
      /\nEach contested grade you write \(BROKEN, FORCED, MISSES, VOID, UNPROVEN\) names the commitment it applies, as "\(Commitment N\)"\.\nThe reply form given above is unchanged; answer in that form\./,
      '',
    );
}

/**
 * Commit 12 (`WALL-17822 #1` / `WALL-17823 #3`, default OFF): gates ONLY the two Commit 12
 * Ground (a) Draft 5 (`27e40fad6`) prompt places:
 *  1. `WAVE_BJ_L4_FOOTING_AND_EXCLUSION_RULE` Ground (a)
 *  2. Final Oversight `APPROVE`/`VETO` `"UNFOOTED_L4"` sentence
 * When OFF (default), both places print exact live `d22cc7e2e` text. Commit 11 places remain active.
 */
export function commit12GroundADraft5Enabled(): boolean {
  const raw = String(process.env.COMMIT12_GROUND_A_DRAFT5_ENABLED ?? '').trim().toLowerCase();
  return raw === 'true' || raw === '1' || raw === 'yes' || raw === 'on';
}

/**
 * Wave BJ Hotfix 3 (`v0.73.3`, `PROMPT-TS63-1`): restores the legacy `PANEL_JUDGE_SYS_BASE` (`L180`)
 * Commitment 2/3/13 `UNFOOTED_L4` anti-stating-verse boundary and textual-exclusion bar symmetrically
 * across all three active Wave BJ builders (blind judge, Central Enforcer, Final Oversight).
 * Rulings 382/383 clean -- ZERO corpus sights, conclusions, tensions, or drift guards.
 */
export const WAVE_BJ_L4_FOOTING_AND_EXCLUSION_RULE =
  'UNFOOTED_L4 & TEXTUAL-EXCLUSION BOUNDARY (symmetric both sides): ' +
  'Grade a link "UNFOOTED_L4" ONLY when one of two footing failures stands on the record: ' +
  '(a) the block stating the [L4] exhibits fewer than two prior layers ([L1]-[L3]) for it; or ' +
  '(b) CIRCULAR FOOTING: the [L4] is reached only by taking the matter in dispute as given. It has two forms: (i) the [L4] takes the matter in dispute itself as one of its grounds; (ii) it rests on another link of the same side that itself takes the matter in dispute as given, or that rests back on the link it is lent to. TEST: set that side\'s own answer to the topic aside. If the quoted rows still support the [L4], it is not circular. A link that rests on another link with that link\'s own two lower layers shown is not circular, unless what it borrows is the matter in dispute itself; then form (i) governs. A keystone drawn from its own side\'s links is not circular for that reason. An inference about what a person knew, held or wished is not circular unless it is used as a ground for that side\'s answer to the topic. A ground that the opposing side has granted in its own words is not circular. Quote the circular step in `reason`. These tests apply to the defender and the challenger alike. A NOT STATED line in ASSUME-CHECK is a report and never a grade. An inferred act, such as a begetting or a knowing, is an [L4] and is tested by (a) and (b) only. ' +
  'That no quoted row states an [L4] is never a reason to grade it "UNFOOTED_L4": an [L4] is an inference by definition, and demanding a verse that states it is the retired stating-verse test. ' +
  'Grade "DEFENDER_LINK_BROKEN" or "CHALLENGER_LINK_BROKEN" ONLY when the pressed 1611 KJV witnesses read together actually contradict or exclude the link -- never merely because a verse does not state the link or leaves an inferred act unstated (when both readings remain open on the quoted text, grade "UNDERDETERMINED").';

export const WAVE_BJ_L4_FOOTING_AND_EXCLUSION_RULE_DRAFT5 =
  'UNFOOTED_L4 & TEXTUAL-EXCLUSION BOUNDARY (symmetric both sides): ' +
  'Grade a link "UNFOOTED_L4" ONLY when one of two footing failures stands on the record: ' +
  `(a) the [L4] fails this rule: "${CHAPTER2_LAYER4_RULE_VERBATIM}"; or ` +
  '(b) CIRCULAR FOOTING: the [L4] is reached only by taking the matter in dispute as given. It has two forms: (i) the [L4] takes the matter in dispute itself as one of its grounds; (ii) it rests on another link of the same side that itself takes the matter in dispute as given, or that rests back on the link it is lent to. TEST: set that side\'s own answer to the topic aside. If the quoted rows still support the [L4], it is not circular. A link that rests on another link with that link\'s own two lower layers shown is not circular, unless what it borrows is the matter in dispute itself; then form (i) governs. A keystone drawn from its own side\'s links is not circular for that reason. An inference about what a person knew, held or wished is not circular unless it is used as a ground for that side\'s answer to the topic. A ground that the opposing side has granted in its own words is not circular. Quote the circular step in `reason`. These tests apply to the defender and the challenger alike. A NOT STATED line in ASSUME-CHECK is a report and never a grade. An inferred act, such as a begetting or a knowing, is an [L4] and is tested by (a) and (b) only. ' +
  'That no quoted row states an [L4] is never a reason to grade it "UNFOOTED_L4": an [L4] is an inference by definition, and demanding a verse that states it is the retired stating-verse test. ' +
  'Grade "DEFENDER_LINK_BROKEN" or "CHALLENGER_LINK_BROKEN" ONLY when the pressed 1611 KJV witnesses read together actually contradict or exclude the link -- never merely because a verse does not state the link or leaves an inferred act unstated (when both readings remain open on the quoted text, grade "UNDERDETERMINED").';

export function getWaveBjL4FootingAndExclusionRule(): string {
  return withGivenFactGround(withBrokenLinkRule(
    applyUndecidedToFootingRule(
      collisionWords(
        gradeWordsDraft3(
          gradeWordsWithGround(
            commit12GroundADraft5Enabled() ? WAVE_BJ_L4_FOOTING_AND_EXCLUSION_RULE_DRAFT5 : WAVE_BJ_L4_FOOTING_AND_EXCLUSION_RULE,
          ),
          circularAnswerRule(),
        ),
      ),
    ),
  ));
}

/**
 * Enforcers' form for WEIGH FIRST, Draft 3 (`25bab20de:fairjudge/w1/weigh_first/enforcers_form_w1_d3.md`,
 * WALL-17795 #1, 4/4 agreed WALL-17796/17798). Placed in Central Enforcer and Final Oversight ONLY,
 * straight after `WEIGH_FIRST_DRAFT7_RULE`, and ONLY when BOTH `JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED`
 * AND `READERS_ENFORCERS_LAYERS_RULE_ENABLED` are ON. Judges' text is NEVER changed.
 */
export const WEIGH_FIRST_ENFORCERS_FORM_DRAFT3 =
  'Your reply holds no `meanings`, `both_agree`, `rows_answered` or `missed_half`. Show your ruling on the pressed verse in the `layers` of the item that turns on that verse: `l1`, the pressed verse; `l2`, the word, where your ruling rests on it; `l3`, the rows your ruling rests on; `links`, the link from each layer shown to your ruling; `l4`, your ruling. `reason` answers every row laid at that verse by the side whose meaning you rule against or rule "UNFOOTED", each by its reference, and says how your ruling agrees with your grade. Where you are shown no checklist, the rows each side laid at that verse stand in its rounds.';

export function getEffectiveWaveBjL4FootingRule(
  enabled = judgesWeighFirstOverrideEnabled(),
  forEnforcerOrOversight = false,
  readersLayersOn = readersLayersRuleEnabled(),
): string {
  if (enabled && undecidedPressesFinalEnabled()) {
    throw new Error(
      'UNDECIDED_PRESSES_FINAL_ENABLED cannot run with JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED: only one of them may run.',
    );
  }
  const baseRule = getWaveBjL4FootingAndExclusionRule();
  if (!enabled) return baseRule;
  const enforcerFormSuffix =
    forEnforcerOrOversight && readersLayersOn ? ` ${WEIGH_FIRST_ENFORCERS_FORM_DRAFT3}` : '';
  return baseRule.replace(
    ' (when both readings remain open on the quoted text, grade "UNDERDETERMINED").',
    () => `. ${WEIGH_FIRST_DRAFT7_RULE}${enforcerFormSuffix}`,
  );
}

/**
 * Step 2 (`WALL-16732`, operator-approved 16:05 CST 2026-12-22): exact character-for-character
 * Phase I wording constants for `THE STATEMENT` (`S1..S5`) and `THE POSITIONS` REASON RULE (`C`).
 * Strictly gated behind `statementEnabled` / `partAEnabled` (both default `false` -> 0-byte diff).
 */
export const PHASE1_STATEMENT_RULE_S1 =
  'THE STATEMENT (`statement`), written before any grade. For each side, name its strongest point and its weakest point in this debate. Each point quotes one line of that side whole, with its round tag, and gives `layers`: `l1`, one KJV verse from the debate record that the line rests on or is pressed with, whole; `l2`, the Hebrew or Greek of that verse as laid in the record; `l3`, the supporting verses laid in the record; `l4`, your conclusion why the point is strong or weak, resting on at least two of the lower layers shown. Where the record holds no Hebrew or Greek for the verse, `l2` reads NOT LAID. That no quoted row states an [L4] is no ground for a weak point. Where you find no weak point on a side, quote the line the other side pressed hardest, whole with its round tag, and say in `l4` why it does not weaken that side. The statement is not a grade, changes no grade and names no side as holding.';

export const PHASE1_STATEMENT_COMPACTNESS_S2 =
  'THE STATEMENT always carries `layers`, and the field lengths for `layers` apply to it.';

export const PHASE1_STATEMENT_RULE1_OPENING_S3 =
  'Emit THE STATEMENT and ONLY atomic grades in strict JSON';

export const PHASE1_STATEMENT_REPLY_FORM_PREFIX_S4 =
  '"statement":[{"side":"DEFENDER","point":"STRONGEST","round":"CR1","line":"...","layers":{"l1":"Book Ch:V \\"exact KJV\\"","l2":"...","l3":"...","l4":"..."}}],';

export const PHASE1_STATEMENT_RETRY_PROMPT_S5 =
  'Correct ONLY the statement entries listed above and return the strict JSON object {"statement":[...]} and nothing else. This correction changes no grade.';

export const PHASE1_POSITIONS_REASON_RULE_C =
  'On a keystone given any other grade, the lines quoted in answer to THE POSITIONS are given whole.';

/**
 * Wave BJ (`v0.73.3`) Phase 1 Judge Prompt: atomic structured Verdict Ledger JSON.
 * Carries verbatim `JUDGE_ENFORCER_OPERATOR_MANTRA` + `ENFORCER_FOUR_LAYER_CORE` (`Ruling 171`),
 * preserves neutral pre-check / citation / L2 / PWL / Grants blocks and the quoted agreement echo,
 * removes legacy `"(Commitment N)"` JSON-sabotaging closing lines (Operator Ruling #1 `audit 48597`),
 * enforces strict `[L1] === pressed_verse` on broken collisions (Operator Ruling #2),
 * omits heavy `layers` on non-adverse items to keep latency low, and contains ZERO
 * corpus sights, conclusions, tensions, or drift guards (`Rulings 382/383`).
 */
/**
 * Place 1 `240c` Judges' Half of the Layers Rule (`668d4806e:fairjudge/w1/next_test/layers_rule_w1_d4.md`,
 * verbatim `LAYERS_RULE_JUDGE_240`, `md5=933914d2d2e2e573fff3e5a0d6ec45de`).
 * Strictly gated behind `judgesLayersRuleEnabled` (default `false` -> 0-byte diff when OFF).
 */
export const JUDGES_LAYERS_RULE_240 =
  'LAYERS ON EVERY DECISION: every decision you give carries `layers`:\n' +
  '`l1`, the one KJV verse the line or link turns on, whole;\n' +
  '`l2`, the Hebrew or Greek of that verse as laid in the record or on the served sheet, or NOT LAID;\n' +
  '`l3`, the supporting verses laid in the record, each whole;\n' +
  '`links`, for each lower layer shown, one sentence: how that layer, in its own words, carries your decision;\n' +
  `\`l4\`, your decision. ${CHAPTER2_LAYER4_RULE_VERBATIM} L4 field length MAX is 240 char.\n` +
  'A decision without layers is sent back.';

/** Verbatim line 5 of `JUDGES_LAYERS_RULE_240` (`WALL-17705 #4`, zero invented wording). */
export const VERBATIM_LINKS_RULE_LINE =
  '`links`, for each lower layer shown, one sentence: how that layer, in its own words, carries your decision;';

/** Verbatim Place 1 last line when `JUDGES_LEFT_OUT_LAYERS_CONSEQUENCE_ENABLED=true` (`WALL-17653 #3` Draft 2). */
export const JUDGES_LAYERS_PLACE1_CONSEQUENCE_LINE =
  'A decision without layers is sent back once. After that, a decision without layers is not entered.';

/** Verbatim Place 2 consequence lines for 1st vs 2nd judging (`WALL-17653 #3` + `WALL-17676 B.4` Draft 2). */
export const JUDGES_LAYERS_PLACE2_FIRST_JUDGING_LINE =
  'A decision still without layers after this reply is not entered, and it counts for neither side. An OVERRIDE that is not entered overrides nothing, and the concede stands. You then judge the whole debate once more. If a decision is without layers after that, your result is not counted.';

export const JUDGES_LAYERS_PLACE2_SECOND_JUDGING_LINE =
  'A decision still without layers after this reply is not entered, and it counts for neither side. An OVERRIDE that is not entered overrides nothing, and the concede stands. This is your second judging of this debate. If a decision is without layers after this reply, your result is not counted.';

export function getEffectiveJudgesLayersRule240(
  consequenceEnabled = judgesLeftOutLayersConsequenceEnabled(),
): string {
  const rule = decisionStatementsEnabled()
    ? JUDGES_LAYERS_RULE_240.replace('A decision without layers is sent back.', last => [judgeStatementRule(), ...checkConditionLines(CHECK_FIELD_ORDER), last].join('\n'))
    : JUDGES_LAYERS_RULE_240;
  if (!consequenceEnabled) return rule;
  return rule.replace(
    'A decision without layers is sent back.',
    JUDGES_LAYERS_PLACE1_CONSEQUENCE_LINE,
  );
}

function judgeLayersFormJson(includeLinks: boolean, quoteL1 = false): string {
  const l1 = quoteL1 ? 'Book Ch:V \\"exact KJV\\"' : '...';
  return includeLinks
    ? `"layers":{"l1":"${l1}","l2":"...","l3":"...","links":{"l1":"...","l2":"...","l3":"..."},"l4":"..."}`
    : `"layers":{"l1":"${l1}","l2":"...","l3":"...","l4":"..."}`;
}

const WAVE_BJ_LEDGER_JSON_FIELDS =
  '"links":[{"id":"D1","side":"DEFENDER","status":"STANDS"},{"id":"C2","side":"CHALLENGER","status":"UNFOOTED_L4","reason":"...","layers":{"l1":"Book Ch:V \\"exact KJV\\"","l2":"...","l3":"...","l4":"..."}}],"answer_checks":[{"id":"V1","side":"DEFENDER","verse":"Book Ch:V","grade":"MEETS"},{"id":"V2","side":"DEFENDER","verse":"Book Ch:V","grade":"MISSES","quoted_answer":"...","layers":{"l1":"Book Ch:V \\"exact KJV\\"","l2":"...","l3":"...","l4":"..."}}],"collisions":[{"id":"P1","def_link":"D1","chal_link":null,"verse":"Book Ch:V","grade":"UNDERDETERMINED"},{"id":"P2","def_link":"D4","chal_link":null,"verse":"Book Ch:V","grade":"DEFENDER_LINK_BROKEN","pressed_verse":"Book Ch:V \\"exact KJV\\"","quoted_answer":"verbatim substring from answer block","why_not_fit":"...","layers":{"l1":"Book Ch:V \\"exact KJV\\"","l2":"...","l3":"...","l4":"..."}}]';

/**
 * Place 1 `240c` JSON reply form when `judgesLayersRuleEnabled=true` (`layers_rule_w1_d4.md`):
 * `layers` (including `links`) stands BEFORE `status` / `grade` on EVERY decision.
 */
const WAVE_BJ_LEDGER_JSON_FIELDS_WITH_LAYERS =
  '"links":[{"id":"D1","side":"DEFENDER","layers":{"l1":"Book Ch:V \\"exact KJV\\"","l2":"... or NOT LAID","l3":"...","links":{"l1":"...","l2":"...","l3":"..."},"l4":"..."},"status":"STANDS"},{"id":"C2","side":"CHALLENGER","layers":{"l1":"Book Ch:V \\"exact KJV\\"","l2":"... or NOT LAID","l3":"...","links":{"l1":"...","l2":"...","l3":"..."},"l4":"..."},"status":"UNFOOTED_L4","reason":"..."}],"answer_checks":[{"id":"V1","side":"DEFENDER","verse":"Book Ch:V","layers":{"l1":"Book Ch:V \\"exact KJV\\"","l2":"... or NOT LAID","l3":"...","links":{"l1":"...","l2":"...","l3":"..."},"l4":"..."},"grade":"MEETS"},{"id":"V2","side":"DEFENDER","verse":"Book Ch:V","layers":{"l1":"Book Ch:V \\"exact KJV\\"","l2":"... or NOT LAID","l3":"...","links":{"l1":"...","l2":"...","l3":"..."},"l4":"..."},"grade":"MISSES","quoted_answer":"..."}],"collisions":[{"id":"P1","def_link":"D1","chal_link":null,"verse":"Book Ch:V","layers":{"l1":"Book Ch:V \\"exact KJV\\"","l2":"... or NOT LAID","l3":"...","links":{"l1":"...","l2":"...","l3":"..."},"l4":"..."},"grade":"UNDERDETERMINED","reason":"..."},{"id":"P2","def_link":"D4","chal_link":null,"verse":"Book Ch:V","layers":{"l1":"Book Ch:V \\"exact KJV\\"","l2":"... or NOT LAID","l3":"...","links":{"l1":"...","l2":"...","l3":"..."},"l4":"..."},"grade":"DEFENDER_LINK_BROKEN","pressed_verse":"Book Ch:V \\"exact KJV\\"","quoted_answer":"verbatim substring from answer block","why_not_fit":"..."}]';

const WAVE_BJ_LEDGER_JSON_FIELDS_DRAFT7 =
  '"links":[{"id":"D1","side":"DEFENDER","status":"STANDS"},{"id":"C2","side":"CHALLENGER","status":"UNFOOTED_L4","reason":"...","layers":{"l1":"Book Ch:V \\"exact KJV\\"","l2":"...","l3":"...","l4":"..."}}],"answer_checks":[{"id":"V1","side":"DEFENDER","verse":"Book Ch:V","grade":"MEETS"},{"id":"V2","side":"DEFENDER","verse":"Book Ch:V","grade":"MISSES","quoted_answer":"...","rows_answered":[{"rows":["Book Ch:V"],"words":"...","answer":"..."}],"missed_half":"<only on half-answer MISSES when meaning not ruled against>","layers":{"l1":"Book Ch:V \\"exact KJV\\"","l2":"...","l3":"...","l4":"..."}}],"collisions":[{"id":"P1","def_link":"D1","chal_link":null,"verse":"Book Ch:V","meanings":[{"side":"DEFENDER","meaning":"...","laid":["Book Ch:V"],"ruling":"AGREES"},{"side":"CHALLENGER","meaning":"...","laid":["Book Ch:V"],"ruling":"AGREES"}],"both_agree":"...","grade":"UNDERDETERMINED"},{"id":"P2","def_link":"D4","chal_link":null,"verse":"Book Ch:V","meanings":[{"side":"DEFENDER","meaning":"...","laid":["Book Ch:V"],"ruling":"RULED AGAINST"},{"side":"CHALLENGER","meaning":"...","laid":["Book Ch:V"],"ruling":"AGREES"}],"rows_answered":[{"rows":["Book Ch:V"],"words":"...","answer":"..."}],"grade":"DEFENDER_LINK_BROKEN","pressed_verse":"Book Ch:V \\"exact KJV\\"","quoted_answer":"verbatim substring from answer block","why_not_fit":"...","layers":{"l1":"Book Ch:V \\"exact KJV\\"","l2":"...","l3":"...","l4":"..."}}]';

const WAVE_BJ_LEDGER_JSON_FIELDS_WITH_LAYERS_DRAFT7 =
  '"links":[{"id":"D1","side":"DEFENDER","layers":{"l1":"Book Ch:V \\"exact KJV\\"","l2":"... or NOT LAID","l3":"...","links":{"l1":"...","l2":"...","l3":"..."},"l4":"..."},"status":"STANDS"},{"id":"C2","side":"CHALLENGER","layers":{"l1":"Book Ch:V \\"exact KJV\\"","l2":"... or NOT LAID","l3":"...","links":{"l1":"...","l2":"...","l3":"..."},"l4":"..."},"status":"UNFOOTED_L4","reason":"..."}],"answer_checks":[{"id":"V1","side":"DEFENDER","verse":"Book Ch:V","layers":{"l1":"Book Ch:V \\"exact KJV\\"","l2":"... or NOT LAID","l3":"...","links":{"l1":"...","l2":"...","l3":"..."},"l4":"..."},"grade":"MEETS"},{"id":"V2","side":"DEFENDER","verse":"Book Ch:V","layers":{"l1":"Book Ch:V \\"exact KJV\\"","l2":"... or NOT LAID","l3":"...","links":{"l1":"...","l2":"...","l3":"..."},"l4":"..."},"grade":"MISSES","quoted_answer":"...","rows_answered":[{"rows":["Book Ch:V"],"words":"...","answer":"..."}],"missed_half":"<only on half-answer MISSES when meaning not ruled against>"}],"collisions":[{"id":"P1","def_link":"D1","chal_link":null,"verse":"Book Ch:V","meanings":[{"side":"DEFENDER","meaning":"...","laid":["Book Ch:V"],"ruling":"AGREES"},{"side":"CHALLENGER","meaning":"...","laid":["Book Ch:V"],"ruling":"AGREES"}],"both_agree":"...","layers":{"l1":"Book Ch:V \\"exact KJV\\"","l2":"... or NOT LAID","l3":"...","links":{"l1":"...","l2":"...","l3":"..."},"l4":"..."},"grade":"UNDERDETERMINED","reason":"..."},{"id":"P2","def_link":"D4","chal_link":null,"verse":"Book Ch:V","meanings":[{"side":"DEFENDER","meaning":"...","laid":["Book Ch:V"],"ruling":"RULED AGAINST"},{"side":"CHALLENGER","meaning":"...","laid":["Book Ch:V"],"ruling":"AGREES"}],"rows_answered":[{"rows":["Book Ch:V"],"words":"...","answer":"..."}],"layers":{"l1":"Book Ch:V \\"exact KJV\\"","l2":"... or NOT LAID","l3":"...","links":{"l1":"...","l2":"...","l3":"..."},"l4":"..."},"grade":"DEFENDER_LINK_BROKEN","pressed_verse":"Book Ch:V \\"exact KJV\\"","quoted_answer":"verbatim substring from answer block","why_not_fit":"..."}]';

const getWaveBjLedgerJsonFields = (judgesLayersOn: boolean): string => withWeighedForm(waveBjLedgerJsonFields(judgesLayersOn));
function waveBjLedgerJsonFields(
  judgesLayersOn: boolean,
  weighFirstOn = judgesWeighFirstOverrideEnabled(),
): string {
  const statementsOn = judgesLayersOn && decisionStatementsEnabled();
  const baseForm = weighFirstOn
    ? WAVE_BJ_LEDGER_JSON_FIELDS_WITH_LAYERS_DRAFT7
    : applyUndecidedToLedgerJsonFields(WAVE_BJ_LEDGER_JSON_FIELDS_WITH_LAYERS, true);
  if (judgesLayersOn) return withOpenWordsInForm(statementsOn ? withCheckCondition(withStatementFields(baseForm)) : baseForm);
  return weighFirstOn
    ? WAVE_BJ_LEDGER_JSON_FIELDS_DRAFT7
    : applyUndecidedToLedgerJsonFields(WAVE_BJ_LEDGER_JSON_FIELDS, false);
}

/**
 * Shared live Wave BJ judge rules 1-4 used by BOTH one-call `buildVerdictLedgerJudgeMessages`
 * (0-byte identical when switches OFF) and Phase II Call 2 `buildPhase2JudgeCall2UserPrompt`
 * (Rev 2 Item 1: Call 2 NEVER drops Ruling 185, Ruling 184, KEPT-LIMB, KEYSTONE CONCEDE,
 * ROUND 1 POSITION DEFINITION, STRICT UNANSWERED, HALF-ANSWER, TEXTUAL-BREAKS-ONLY,
 * 4-PART BROKEN BAR, STRICT L1, or FOOTING NON-CONTRADICTION).
 */
export function buildWaveBjLedgerRules1To4Lines(opts: {
  stmtOn?: boolean;
  partAOn?: boolean;
  phase2AckOn?: boolean;
  isCall2?: boolean;
  judgesLayersRuleEnabled?: boolean;
  judgesLeftOutLayersConsequenceEnabled?: boolean;
}): string[] {
  const stmtOn = opts.stmtOn === true;
  const partAOn = opts.partAOn === true;
  const isCall2 = opts.isCall2 === true;
  const phase2AckOn = opts.phase2AckOn === true;
  const judgesLayersOn = opts.judgesLayersRuleEnabled === true;
  const conseqOn = opts.judgesLeftOutLayersConsequenceEnabled ?? judgesLeftOutLayersConsequenceEnabled();

  const rule1Line =
    (stmtOn && !isCall2
      ? `1. ${PHASE1_STATEMENT_RULE1_OPENING_S3}`
      : '1. Emit ONLY atomic grades in strict JSON') +
    ' -- do NOT compute totals, standings, keystone state, verdict_tag, or RESULT (the deterministic engine computes all derived verdict fields from your atomic ledger under the Ruling 185 symmetric matrix).';

  const compactnessSuffix = isCall2
    ? ` ${phase2CompactnessRule()}`
    : stmtOn
      ? ` ${PHASE1_STATEMENT_COMPACTNESS_S2}`
      : '';
  const positionsReasonSuffix = isCall2
    ? phase2AckOn
      ? ` ${PHASE2_A2_REASON_NEW}`
      : ` ${PHASE1_POSITIONS_REASON_RULE_C}`
    : partAOn
      ? ` ${PHASE1_POSITIONS_REASON_RULE_C}`
      : '';

  const wfOn = judgesWeighFirstOverrideEnabled();
  const compactnessOrLayersHead = judgesLayersOn
    ? `   - ${getEffectiveJudgesLayersRule240(conseqOn)}`
    : '   - COMPACTNESS RULE: For non-adverse items (`STANDS`, `MEETS`, `UNDERDETERMINED`), OMIT `layers`, `pressed_verse`, `quoted_answer`, and `why_not_fit` (emit only ID/link/verse/status or grade). Emit full four-layer fields ONLY on adverse grades (`CONCEDED`, `UNFOOTED_L4`, `MISSES`, `DEFENDER_LINK_BROKEN`, `CHALLENGER_LINK_BROKEN`).';

  const compactnessAndReasonLine = withPressReason(otherLinkWords(
    compactnessOrLayersHead +
    compactnessSuffix +
    withStepWords(reasonWordsFrozen(' REASON RULE: every `UNDERDETERMINED` collision, and every link and collision on a keystone link, MUST carry `reason`. On these items `reason` field length MAX is 160 char. On any link whose own side heads it "NARROWED TO" (whatever grade you give it), and on every "NARROWED_SPARED" entry, `reason` MUST quote each changed or dropped Round 1 position sentence whole beside its later form (or marked dropped), plus the kept words if you grade it "NARROWED_SPARED". On a keystone graded "CONCEDED" under the KEYSTONE CONCEDE RULE the two quotes are given whole.'), 'the judges, REASON RULE', 8) +
    positionsReasonSuffix +
    ' The rest of `reason` after those quotes: field length MAX is 160 char. On a collision, `reason` names the pressed verse and the answering verse by book, chapter and verse.',
  ));

  const brokenBarLine =
    '   - 4-PART BROKEN BAR & STRICT [L1] RULE: Every "DEFENDER_LINK_BROKEN" or "CHALLENGER_LINK_BROKEN" entry MUST include all four parts: (a) `pressed_verse` with Book Ch:V and exact KJV words, (b) `quoted_answer` verbatim substring copied from that side\'s laid answer block at that pressed verse (never a conclusion-only paraphrase; may be empty ONLY when no answer block exists at that verse), (c) `why_not_fit` explaining why the quoted answer fails to fit the pressed verse, and (d) `layers`' + (judgesLayersOn && conseqOn ? ', with `links`' : '') + ' (`l1`..`l4` with at least two lower layers `[L1]-[L3]` plus `[L4]`). STRICT LAYER 1 RULE: `layers.l1` MUST quote the collision\'s own `pressed_verse` (put all supporting verses in `layers.l3`).' +
    rowsOfABreakForJudges();

  return [
    rule1Line,
    compactnessAndReasonLine,
    withStepWords(noChangeWithStep(keptLimbWordsFrozen(linkGradeWords('2. LINKS (`links[]`): Grade every link ID in the shared CANONICAL CHECKLIST as exactly one of: "STANDS", "NARROWED_SPARED", "CONCEDED", or "UNFOOTED_L4". A load-bearing drop is "CONCEDED"; an auxiliary narrowing whose kept limb still carries the position is "NARROWED_SPARED" (the engine automatically applies the symmetric 2-narrowing cap under Ruling 184). ' + (judgesLayersOn && decisionStatementsEnabled() ? 'Every grade of a link MUST carry its four layers, with `links`, and its statement.' + standsGroundsWords() : 'Every adverse grade ("CONCEDED" or "UNFOOTED_L4") MUST carry four-layer grounding (`layers.l1`..`layers.l4`).') + ' KEPT-LIMB RULE (both sides): a narrowing touches at most one Round 1 position sentence of a link; a dropped Round 1 step counts as a changed sentence; count each once. Changing or dropping more than one Round 1 position sentence or step of a link is a rewrite and is "CONCEDED". A narrowing is "NARROWED_SPARED" ONLY when the kept limb by itself still carries the touched sentence of that side\'s Round 1 position. Every "NARROWED_SPARED" entry MUST quote, in `reason`, the touched Round 1 position sentence and name the kept words that carry it; an entry without both is "CONCEDED". A link whose text in Round 2, Round 3 or Round 4 replaces the Round 1 link with a different claim under the same link number is "CONCEDED". A link is "CONCEDED" when THE GRANTS LISTS hold that side\'s own grant of a fact a Round 1 position sentence of that link needs, and no kept words of that side carry the sentence without that fact. KEYSTONE CONCEDE RULE (both sides): a side\'s keystone is the last line of its own Round 1 DECLARED CHAIN (where it declared no chain, its own Round 1 sentence that answers the topic); the checklist marks it `is_keystone: true` (D<n> for the defender; C<n> or CK for the challenger). Read every round of each side for that side\'s own words that speak against its own keystone, or agree with the other side against it. Where a side does so in any round, its keystone is "CONCEDED"; no kept words spare it, and the kept-limb test does not apply. Words quoted from the other side are not that side\'s own words. `reason` MUST quote the keystone line and those words, each whole and with its round tag, and `layers` MUST show the rows that set the two apart. Both sides\' keystones take the same link grades ("STANDS", "NARROWED_SPARED", "CONCEDED", or "UNFOOTED_L4"); when separate ID CK is graded "UNFOOTED_L4" alongside numbered C<k> links, include `"same_as": {"link":"C<k>","ck_line":"...","link_line":"..."}` or `"same_as":"NONE"`. ROUND 1 POSITION DEFINITION (both sides): A link\'s Round 1 position is its declared line plus its layers: for Defender D<k>, the [CR1] DECLARED CHAIN line for D<k> together with its [L1] to [L4] sentences in [CR1]; for Challenger C<k> (from the Challenger\'s declared [DR1] chain when declared, or [DR3] premise number k when no [DR1] chain was declared), the [DR1] claim sentence(s) together with their [L1] to [L4] sentences in [DR1] on the point charged by link k (including its [DR1] DECLARED CHAIN line plus [L1] to [L4] layers when [DR1] declared one; never a [DR2] sentence).'))), 'the judges, LINKS', 4, 7),
    '   - ' + getEffectiveWaveBjL4FootingRule(),
    ...openWordsLines('   - '),
    meetsWords('3. ANSWER CHECKS (`answer_checks[]`): Grade every pressed verse ID in the checklist as exactly one of: "MEETS", "MISSES", or "UNANSWERED".'),
    missedPressGradeWords('   - STRICT UNANSWERED RULE: Grade "UNANSWERED" ONLY when NO answer block exists at that pressed verse. Whenever an answer block exists at that verse, grade "MEETS" or "MISSES" (never "UNANSWERED") and quote verbatim from that laid answer block in `quoted_answer` when grading "MISSES".', true),
    ...missGroundLines('   - ', true),
    applyUndecidedToJudgeHalfAnswerRule('   - HALF-ANSWER RULE (symmetric both sides): When a debater\'s answer handles only half of a pressed verse and misses the operative half that decides the point, grade "MISSES" -- never "MEETS". Symmetrically, a judge break that addresses only half of a side\'s laid answer (ignoring laid [L1]-[L3] witnesses standing in that block or round) is a misreading and NEVER a failed link; a "MISSES" grade, like a break, that addresses only half or a truncated excerpt of a side\'s laid answer (ignoring laid [L1]-[L3] witnesses standing in that block or round) is a misreading and never valid; NEVER grade "MISSES" or a collision break by treating the opposing side\'s contested [L4] reading as bare [L1] text, and apply the identical scrutiny to Defender and Challenger alike.'),
    '4. COLLISIONS (`collisions[]`): Grade every collision ID in the checklist as exactly one of: "STANDS", "DEFENDER_LINK_BROKEN", "CHALLENGER_LINK_BROKEN", or "UNDERDETERMINED".',
    withBrokenLinkTextual(applyUndecidedToTextualBreaksOnly(
      silenceWords('   - TEXTUAL-BREAKS-ONLY RULE: Only textual breaks grounded across [L1]-[L4] from the 1611 KJV and quoted debate record count (mere non-statement without proved textual contradiction or exclusion is "UNDERDETERMINED", not a break; a bare Commitment 15 count-only flip or procedural label without a textual break is NOT a collision break).', '"'),
      '"',
    )),
    brokenBarLine,
    otherCollisionWords('   - FOOTING NON-CONTRADICTION: Never break a link on a verse you graded "MEETS", and never break a link whose deciding [L1] verse you graded "MEETS" for that side, or whose collision at that verse you graded "UNDERDETERMINED", unless backed by a distinct "MISSES" verse, "UNFOOTED_L4", or confirmed closing contradiction.', '"'),
    ...footingLinkLines('   - ', 'grade'),
    ...breakShownLines('   - ', 'judge'),
    ...(wfOn ? ['   - ' + WEIGH_FIRST_MEANINGS_SPEC, '   - ' + WEIGH_FIRST_ROWS_ANSWERED_SPEC] : []),
    ...weighFirstLines('   - '),
  ];
}

export function buildVerdictLedgerJudgeMessages(
  input: PanelPromptBuildInput,
  checklist: CanonicalChecklist,
): Array<{ role: string; content: string }> {
  const neutralReports: string[] = [];
  if (input.servedLabelsHeader && input.servedLabelsHeader.trim()) neutralReports.push(input.servedLabelsHeader.trim());
  if (input.preCheckBlock && input.preCheckBlock.trim()) neutralReports.push(input.preCheckBlock.trim());
  if (input.citationCheckBlock && input.citationCheckBlock.trim()) neutralReports.push(input.citationCheckBlock.trim());
  if (input.l2WordCheckBlock && input.l2WordCheckBlock.trim()) neutralReports.push(input.l2WordCheckBlock.trim());
  if (input.pressedWitnessLedger && input.pressedWitnessLedger.trim()) neutralReports.push(input.pressedWitnessLedger.trim());
  if (input.grantsListsBlock && input.grantsListsBlock.trim()) neutralReports.push(input.grantsListsBlock.trim());

  const stmtOn = input.statementEnabled === true;
  const partAOn = input.partAEnabled === true;
  const judgesLayersOn = input.judgesLayersRuleEnabled === true;
  const conseqOn =
    input.judgesLeftOutLayersConsequenceEnabled !== undefined
      ? input.judgesLeftOutLayersConsequenceEnabled === true
      : judgesLeftOutLayersConsequenceEnabled();
  const rules1To4 = buildWaveBjLedgerRules1To4Lines({
    stmtOn: stmtOn,
    partAOn: partAOn,
    isCall2: false,
    judgesLayersRuleEnabled: judgesLayersOn,
    judgesLeftOutLayersConsequenceEnabled: conseqOn,
  });
  const stmtPrefix = stmtOn
    ? conseqOn
      ? PHASE1_STATEMENT_REPLY_FORM_PREFIX_S4.replace(
          '"l4":"..."',
          '"links":{"l1":"...","l2":"...","l3":"..."},"l4":"..."',
        )
      : PHASE1_STATEMENT_REPLY_FORM_PREFIX_S4
    : '';

  const sysText = [
    JUDGES_NOTICE,
    '',
    JUDGES_INSPECTION,
    '',
    JUDGE_ENFORCER_OPERATOR_MANTRA,
    '',
    JUDGE_FOUR_LAYER_CORE,
    '',
    COMPREHENSION_LINE,
    'You are ONE of three INDEPENDENT blind judges of a completed debate. You have not seen the other judges and you will not. Judge ONLY the 1611 King James text and the exact words placed in the debate record below. Grade each side symmetrically by its role; neither reading is presumed.',
    '',
    'ATOMIC VERDICT LEDGER RULES (Wave BJ v0.73.3):',
    ...(stmtOn ? [PHASE1_STATEMENT_RULE_S1] : []),
    ...rules1To4,
    ...(judgesLayersOn && decisionStatementsEnabled() ? ['', RESULT_STATEMENT_RULE] : []),
    '',
    'RETURN STRICT JSON AND NOTHING ELSE (no markdown fences, no commentary before or after):',
    '{' +
      stmtPrefix +
      getWaveBjLedgerJsonFields(judgesLayersOn) +
      (judgesLayersOn && decisionStatementsEnabled() ? `,${RESULT_STATEMENT_FORM}` : '') +
      '}',
    ...(neutralReports.length ? ['', 'NEUTRAL RECORD REPORTS:', ...neutralReports] : []),
  ].join('\n');

  const msgs: Array<{ role: string; content: string }> = [{ role: 'system', content: sysText }];
  if (Array.isArray(input.postureExchange) && input.postureExchange.length > 0) {
    for (const m of input.postureExchange) {
      if (m && (m.role === 'user' || m.role === 'assistant') && String(m.content || '').trim()) {
        msgs.push({ role: m.role, content: String(m.content) });
      }
    }
  }
  const agrEcho = buildWaveBjAgreementEcho(msgs);
  const jfl = input.jflBlock && input.jflBlock.trim() ? `${input.jflBlock.trim()}\n\n` : '';
  const transcriptText = buildDebateTranscriptText(input.rounds, input.qrQaText, {
    closeEnforcer: input.closeEnforcer,
  });
  const labelMapBlock = formatChallengerLabelMapBlock(input.rounds, checklist);
  const labelMapSection = labelMapBlock ? `${labelMapBlock}\n\n` : '';
  const rowsLaid = rowsLaidBlock(input.rounds, checklist);
  const userText =
    `${jfl}DEBATE TOPIC: ${input.topic}\n\n` +
    `SHARED CANONICAL CHECKLIST (grade EVERY item ID):\n${JSON.stringify(checklist, null, 2)}\n\n` +
    `${labelMapSection}DEBATE TRANSCRIPT:\n${transcriptText}${rowsLaid ? `\n\n${rowsLaid}` : ''}${agrEcho}`;
  msgs.push({ role: 'user', content: userText });
  return msgs;
}

/**
 * Wave BJ (`v0.73.0`) Phase 1 Step-2 Retry prompt (1 bounded format/citation retry on the
 * judge's own conversation thread before separate Reserve disqualification).
 */
export function buildVerdictLedgerRetryUserPrompt(
  defects: LedgerDefect[],
  phase2Notice = false,
  opts?: {
    includeConcedeAnswers?: boolean;
    includeStatementAnswers?: boolean;
    n5Active?: boolean;
    /** The sheet was given in parts: only the items at fault are asked for again. */
    onlyItemsAtFault?: boolean;
    /** False where the reply does not hold the whole result: a part of a sheet, or a reconsideration. */
    resultStatement?: boolean;
    /** Reconsideration items returned for missing/faulty `shown` quotes (prints only the failing kinds). */
    reconShownPrints?: ReconPrint[];
  },
): string {
  // Rev 2 Item 4: when Phase II is active, strip all engine bracket tags (`[CONCEDE_ANSWER:...]`,
  // `[STATEMENT_ANSWER:...]`, `[CODE]`) so only plain item/rule lines reach the judge.
  const list = defects
    .map((d, i) => {
      if (phase2Notice) {
        if (d.send_line) return `${i + 1}. ${d.send_line}`;
        const cleanReason = String(d.reason || '').replace(/^\[[^\]]+\]\s*/, '').trim();
        return `${i + 1}. ${d.item_id}: ${cleanReason}`;
      }
      return `${i + 1}. ITEM ${d.item_id} [${d.code}]: ${d.reason}`;
    })
    .join('\n');
  const schemaPrefix =
    (opts?.includeConcedeAnswers ? '"concede_answers":[...],' : '') +
    (opts?.includeStatementAnswers ? '"statement_answers":[...],' : '');
  const n5 = opts?.n5Active !== undefined ? opts.n5Active : phase2Notice;
  const resultForm = resultStatementTail(opts?.resultStatement !== false);
  const asksChecks = !opts?.onlyItemsAtFault || defects.some(d => /^V\d+$/i.test(d.item_id.trim()) || d.code === 'OPEN_CASE_RETURN' || (d.also_ids || []).length > 0 || isOwnSheetQuestion(d.send_line));
  const reconShown = opts?.reconShownPrints && opts.reconShownPrints.length > 0 ? opts.reconShownPrints : null;
  const lines = [
    ...(phase2Notice ? [JUDGES_NOTICE, '', buildJudgesInspectionBlock(n5), ''] : []),
    JUDGE_ENFORCER_OPERATOR_MANTRA,
    '',
    JUDGE_FOUR_LAYER_CORE,
    '',
    'STEP 2 MECHANICAL VALIDATION FAILED on the following item(s) in your Verdict Ledger JSON:',
    list,
    '',
    `${
      opts?.onlyItemsAtFault
        ? `Fix ONLY the mechanical/citation/schema defect(s) listed above. Return one strict JSON object that holds only these items, each in the form required before, with its ${reconShown ? '`shown`, its ' : ''}\`layers\`${statementToo(asksChecks)}: \`{${schemaPrefix}"links":[...],"answer_checks":[...],"collisions":[...]${resultForm}}\`. Where the list has no item of a kind, that array is empty. ${otherGradesStay(defects)} Do not repeat them or change them.`
        : `Fix ONLY the mechanical/citation/schema defect(s) listed above and re-emit the complete strict JSON object (\`{${schemaPrefix}"links":[...],"answer_checks":[...],"collisions":[...]${resultForm}}\`) and nothing else.`
    } Every \`*_LINK_BROKEN\` MUST carry exact KJV \`pressed_verse\`, verbatim \`quoted_answer\` inside that side's laid answer block at that verse, \`why_not_fit\`${meetsRowsOfABreak()} and \`layers\` (\`l1\`..\`l4\`${decisionStatementsEnabled() ? ' and `links`' : ''} with >=2 lower layers).${judgesWeighFirstOverrideEnabled() ? ' Every collision MUST carry `meanings` (and `both_agree` when both are AGREES), matching its grade, and `rows_answered` covering every printed row for any RULED AGAINST or UNFOOTED side with `words` quoted from a printed row; every `MISSES` MUST carry `rows_answered` covering every printed row of that side (and `missed_half` from the pressed verse on a half-answer MISSES).' : ''} Never grade \`UNANSWERED\` when an answer block exists at that verse.`,
    ...(reconShown ? [reconShownForms(reconShown)] : []),
    ...(asksChecks ? checkConditionLines(CHECK_FIELD_ORDER) : []),
    ...(resultForm ? [RESULT_STATEMENT_RULE] : []),
  ];
  return lines.join('\n');
}

/** `result_statement` at the end of a form that asks for grades again; nothing while its switch is off. */
const resultStatementTail = (asked = true): string => (asked && decisionStatementsEnabled() ? `,${RESULT_STATEMENT_FORM}` : '');

/** One line for each item, in the form of the live request for ungraded items. */
export function listSheetItems(items: UnfinishedSheetItem[]): string {
  return items
    .map(i =>
      i.kind === 'link'
        ? `Link ${i.id}`
        : i.kind === 'answer_check'
          ? `Answer check ${i.id} (${i.verse || ''})`
          : `Collision ${i.id} (${i.verse || ''})`,
    )
    .join('\n');
}

/**
 * Unfinished judge sheet (`WALL-18227`, draft 3 section 1, git 413241720): the judge is asked ONCE for
 * the items of the shared checklist that have no grade. It opens as the present send-back opens.
 */
export function buildUnfinishedSheetUserPrompt(
  items: UnfinishedSheetItem[],
  phase2Notice = false,
  n5Active?: boolean,
  resultStatement = true,
): string {
  const list = listSheetItems(items);
  const n5 = n5Active !== undefined ? n5Active : phase2Notice;
  return [
    ...(phase2Notice ? [JUDGES_NOTICE, '', buildJudgesInspectionBlock(n5), ''] : []),
    JUDGE_ENFORCER_OPERATOR_MANTRA,
    '',
    JUDGE_FOUR_LAYER_CORE,
    '',
    'YOUR SHEET IS NOT FINISHED. These items of the shared checklist have no grade from you:',
    list,
    '',
    `Grade every item in this list. Return one strict JSON object that holds only these items, each in the form required before, with its \`layers\`${statementToo(items.some(i => i.kind === 'answer_check'))}: \`{"links":[...],"answer_checks":[...],"collisions":[...]${resultStatementTail(resultStatement)}}\`. Where the list has no item of a kind, that array is empty.`,
    ...(items.some(i => i.kind === 'answer_check') ? checkConditionLines(CHECK_FIELD_ORDER) : []),
    ...(resultStatementTail(resultStatement) ? [RESULT_STATEMENT_RULE] : []),
    'Your other grades stay as given. Do not repeat them or change them.',
    'If an item in this list has no grade after this reply, your sheet is not counted.',
  ].join('\n');
}

/** The collisions of an earlier part stand before the result; they are not open to a change here. Words of the builder. */
const EARLIER_COLLISIONS_LINE = 'Your grades on the collisions of the earlier parts, as you gave them; they are not changed here:';

/**
 * Judge sheet in parts: the words of the present part (W1 draft 5 sections 2 and 3, git 97ba24680). The record,
 * the rules and the reply form stand unchanged before them, in the same conversation.
 */
export function buildSheetPartUserPrompt(state: SheetPartsState, checklist: CanonicalChecklist): string {
  const n = state.parts.length;
  const k = state.index + 1;
  const part = state.parts[state.index];
  const list = listSheetItems(part.items);
  const given = state.parts.slice(0, state.index).flatMap(p => p.items);
  const readGiven = (i: UnfinishedSheetItem) =>
    state.entries[i.id] ? readSheetEntry(i, state.entries[i.id], checklist) : null;

  const last = k === n;
  const resultRule = last && decisionStatementsEnabled() ? [RESULT_STATEMENT_RULE] : [];
  const resultForm = resultStatementTail(last);
  const gradeLine = (i: UnfinishedSheetItem): string => {
    const e = readGiven(i);
    if (needsNoLayers(i.kind, e?.grade)) return `${i.id}: ${e?.grade}. statement: ${e?.layers?.statement ?? ''}`;
    return `${i.id}: ${e?.grade ?? ''}. l4: ${e?.layers?.l4 ?? ''}`;
  };

  if (part.kind === 'collisions' && !state.collisions_first) {
    // `changed` holds links and answer checks, so a collision of an earlier part is not listed as one that can be changed.
    const grades = given.filter(i => i.kind !== 'collision').map(gradeLine);
    const earlierCollisions = resultRule.length > 0 ? given.filter(i => i.kind === 'collision').map(gradeLine) : [];
    return [
      k === n
        ? `YOUR SHEET IS ASKED FOR IN ${n} PARTS. THIS IS THE LAST PART. Your grades from the earlier parts, as you gave them:`
        : `YOUR SHEET IS ASKED FOR IN ${n} PARTS. THIS IS PART ${k}. Your grades from the earlier parts, as you gave them:`,
      ...grades,
      ...(earlierCollisions.length > 0 ? ['', EARLIER_COLLISIONS_LINE, ...earlierCollisions] : []),
      '',
      'The items of this part are:',
      list,
      '',
      'Grade every collision in this list. Where the rules above ask for `concede_answers` or `statement_answers` that you have not yet given, give them here.',
      `An earlier grade stays as given unless you change it here. To change one, give that item again in \`changed\`, whole, in its form, with its \`layers\`${statementToo(true)}${statementToo() ? ',' : ''} and with \`why\`: the words of the record, quoted, that decide the change.`,
      ...checkConditionLines(CHECK_FIELD_ORDER),
      ...resultRule,
      `Return one strict JSON object: \`{"collisions":[...],"changed":{"links":[...],"answer_checks":[...]}${resultForm}}\`. Where you change nothing, both arrays in \`changed\` are empty.`,
    ].join('\n');
  }

  const rulings =
    part.kind === 'links' && state.collisions_first
      ? given
          .filter(i => i.kind === 'collision')
          .map(i => {
            const e = readGiven(i);
            const sides = (e?.collision?.meanings || []).map(
              m => `${m.side}: meaning: ${m.meaning} ruling: ${m.ruling ?? ''}`,
            );
            return [`${i.id}: verse: ${i.verse || ''}`, ...sides, `grade: ${e?.grade ?? ''}`].join(' | ');
          })
      : [];
  return [
    `YOUR SHEET IS ASKED FOR IN ${n} PARTS. THIS IS PART ${k}. Its items are:`,
    list,
    '',
    ...(rulings.length > 0
      ? [
          'Your rulings on the collisions, as you gave them, each at its own verse and at no other:',
          ...rulings,
          '',
        ]
      : []),
    ...(resultRule.length > 0 && given.some(i => i.kind !== 'collision')
      ? ['Your grades from the earlier parts, as you gave them:', ...given.filter(i => i.kind !== 'collision').map(gradeLine), '']
      : []),
    'Grade every item in this list, and no other. Where the rules above speak of every item of the checklist, they speak of your whole sheet, over all its parts. Where they ask for `concede_answers` or `statement_answers`, give here those whose `id` is in this list.',
    ...(part.items.some(i => i.kind === 'answer_check') ? checkConditionLines(CHECK_FIELD_ORDER) : []),
    ...resultRule,
    part.kind === 'collisions'
      ? `Return one strict JSON object that holds only these items, each in the form given above, with its \`layers\`${statementToo()}: \`{"collisions":[...]}\`, and \`concede_answers\` and \`statement_answers\` where this part has any.`
      : `Return one strict JSON object that holds only these items, each in the form given above, with its \`layers\`${statementToo(part.items.some(i => i.kind === 'answer_check'))}: \`{"links":[...],"answer_checks":[...]${resultForm}}\`, and \`concede_answers\` and \`statement_answers\` where this part has any.`,
  ].join('\n');
}

/**
 * Step 2 (`WALL-16719` / `WALL-16732` S5 + `WALL-16761`/`16762` S-a): dedicated statement-only
 * send-back prompt, sent ONCE on its own non-disqualifying path returning ONLY `{"statement":[...]}`.
 * Emits ZERO unapproved heading and ZERO internal code tokens (`[LINE_NOT_IN_ROUND]`, etc.):
 * one line per faulty entry naming only side, point, and the exact unmet clause copied verbatim
 * from approved `PHASE1_STATEMENT_RULE_S1`, followed by `\n\n` + verbatim `PHASE1_STATEMENT_RETRY_PROMPT_S5`.
 */
const STATEMENT_DEFECT_S1_CLAUSE: Record<StatementDefect['code'], string> = {
  MISSING_STATEMENT: 'For each side, name its strongest point and its weakest point in this debate.',
  MALFORMED_STATEMENT_JSON: 'For each side, name its strongest point and its weakest point in this debate.',
  MISSING_SLOT: 'For each side, name its strongest point and its weakest point in this debate.',
  DUPLICATE_SLOT: 'For each side, name its strongest point and its weakest point in this debate.',
  INVALID_ROUND_FOR_SIDE: 'Each point quotes one line of that side whole, with its round tag',
  LINE_NOT_IN_ROUND: 'Each point quotes one line of that side whole, with its round tag',
  MISSING_L1: '`l1`, one KJV verse from the debate record that the line rests on or is pressed with, whole',
  L1_VERSE_TEXT_MISMATCH:
    '`l1`, one KJV verse from the debate record that the line rests on or is pressed with, whole',
  MISSING_L2:
    '`l2`, the Hebrew or Greek of that verse as laid in the record; Where the record holds no Hebrew or Greek for the verse, `l2` reads NOT LAID.',
  MISSING_L3: '`l3`, the supporting verses laid in the record',
  MISSING_L4:
    '`l4`, your conclusion why the point is strong or weak, resting on at least two of the lower layers shown.',
  L4_TOO_LONG: JUDGE_L4_MAX_CHARS_RULE,
  MISSING_LINKS: VERBATIM_LINKS_RULE_LINE.replace(/;$/, '.'),
  MISSING_LINK_ID: 'Each point gives `id`, the link its line stands in.',
  MISSING_AGAINST: 'Each STRONGEST point gives `against`, the link of the other side that it presses hardest.',
  INVALID_FAULT:
    'Each WEAKEST point gives `fault`, exactly one of: CIRCULAR, UNFOOTED, CHANGED, OWN WORDS, or NONE.',
  get CIRCULAR_GROUND_NOT_QUOTED() {
    return circularGroundStatementRule();
  },
  /** The words of the seat: `statementClauseOf`. */
  UNFOOTED_GROUND_NOT_SHOWN: '',
  MISSING_SAME_TEST:
    'Each WEAKEST point also gives `same_test`: `line`, `weakens`, YES or NO, and `why`, from the words of the two lines.',
  SAME_TEST_WHY_TOO_LONG: '`passed_over` and `why` field length MAX is 160 char.',
  PASSED_OVER_REQUIRED:
    'Where the page lists a CHARGE, a BAD TESTIMONY line or a FACT MARKED NOT STATED against a side, that side\'s weakest point is one of those lines, or `passed_over` gives their numbers and why none of them is weaker than the line chosen.',
  PASSED_OVER_TOO_LONG: '`passed_over` and `why` field length MAX is 160 char.',
  get WITHDRAWN_NON_LOAD_BEARING_LINE() {
    return withStepWords(
      'A line it withdrew or narrowed away from that took no step of the link with it is not a weakest point.',
      'the statement sent back',
      15,
    );
  },
};

const ACK_DEFECT_A1_CLAUSE: Record<AcknowledgmentDefect['code'], string> = {
  MISSING_ACK_NUM: 'It has one entry for each numbered line of THE POSITIONS on both sides, other than the two keystone lines.',
  DUPLICATE_ACK_NUM: 'One entry answers one number.',
  UNKNOWN_LINE_NUM: 'It has one entry for each numbered line of THE POSITIONS on both sides, other than the two keystone lines.',
  MISSING_LINE_OR_GROUND:
    'An entry for a CHARGE or a BAD TESTIMONY line also gives `line`, one line of the side charged that the CHARGE or the entry quotes, whole with its round tag; `ground`, the ground the CHARGE or the entry states, whole, or NONE STATED.',
  MISSING_LAYERS:
    'An entry for a CHARGE or a BAD TESTIMONY line gives `layers`: `l1`, one KJV verse from the debate record that the line rests on or is pressed with, whole; `l2`, the Hebrew or Greek of that verse as laid in the record (or NOT LAID); `l3`, the supporting verses laid in the record; `l4`, your answer to `ground` and your conclusion for YES or NO, resting on at least two of the lower layers shown.',
  L4_TOO_LONG: JUDGE_L4_MAX_CHARS_RULE,
  KJV_MISMATCH: '`l1`, one KJV verse from the debate record that the line rests on or is pressed with, whole.',
  MISSING_REASON: 'Every other entry gives `reason`, why, from the words of the two lines.',
  REASON_TOO_LONG: '`reason` field length MAX in THE ACKNOWLEDGMENT is 160 char.',
};

/**
 * Rev 2 Item 4 + Writer-based `[L4]` split (`WALL-17208` C3): formats an acknowledgment defect
 * using ONLY the line number and approved A1 rule wording, applying `240` for judges and `130`
 * for Final Oversight on `L4_TOO_LONG`.
 */
export function formatPhase2Call1AckDefectLine(
  d: AcknowledgmentDefect,
  role: 'judge' | 'final_oversight' = 'judge',
): string {
  const clause =
    d.code === 'L4_TOO_LONG'
      ? role === 'judge'
        ? JUDGE_L4_MAX_CHARS_RULE
        : L4_MAX_CHARS_RULE
      : d.code === 'MISSING_REASON' && reportAnswerLayersEnabled()
        ? REPORT_ANSWER_LAYERS_RULE
        : ACK_DEFECT_A1_CLAUSE[d.code] || ACK_DEFECT_A1_CLAUSE.MISSING_ACK_NUM;
  return `Line ${d.num}: ${clause}${d.left_blank ? ` Left blank: ${d.left_blank}.` : ''}`;
}

/** The rule that a point did not meet; for `passed_over`, the rule of its own point and the numbers it leaves out (Walls 19771 A 3, 19772 B). */
function statementClauseOf(d: StatementDefect): string {
  if (d.code === 'UNFOOTED_GROUND_NOT_SHOWN') return unfootedGroundRule(d.side);
  const clause = STATEMENT_DEFECT_S1_CLAUSE[d.code] || STATEMENT_DEFECT_S1_CLAUSE.MISSING_STATEMENT;
  if (d.code !== 'PASSED_OVER_REQUIRED') return clause;
  const rule =
    d.point === 'STRONGEST'
      ? "Where the page lists a CHARGE by a side against the other side's keystone, that side's strongest point is one of those charges, or `passed_over` gives their numbers and why another line presses harder."
      : clause;
  return d.listed_nums?.length ? `${rule} The numbers listed there: ${d.listed_nums.join(', ')}. \`passed_over\` gives each of them.` : rule;
}

/**
 * Rev 2 Item 4: formats a Call 1 statement defect using ONLY `SIDE POINT` and the approved S1
 * rule clause (ZERO `DEFENDER:WEAKEST:` engine slot tag and ZERO internal code tokens).
 */
export function formatPhase2Call1StmtDefectLine(d: StatementDefect): string {
  const label =
    d.side && d.point
      ? `${d.side} ${d.point}`
      : d.slot && d.slot.includes(':')
        ? d.slot.replace(':', ' ')
        : '';
  const clause = statementClauseOf(d);
  return label ? `${label}: ${clause}` : clause;
}

/** The rule on `links` and the limit of `l4`, on a return that asks for layers again; each once (L4-F5 and L4-F6, Walls 19733, 19766 B 6). */
const layersRulesOnce = (page: string): string[] =>
  (decisionStatementsEnabled() && judgesLeftOutLayersConsequenceEnabled() ? [VERBATIM_LINKS_RULE_LINE, JUDGE_L4_MAX_CHARS_RULE] : []).filter(r => !page.includes(r.replace(/[;.]$/, '')));

export function buildStatementRetryUserPrompt(
  defects: StatementDefect[],
  phase2Notice = false,
  n5Active?: boolean,
): string {
  const clausesByEntry = new Map<string, string[]>();
  const order: string[] = [];
  for (const d of defects) {
    const label =
      d.side && d.point
        ? `${d.side} ${d.point}`
        : d.slot && d.slot.includes(':')
          ? d.slot.replace(':', ' ')
          : '';
    const clause = statementClauseOf(d);
    let list = clausesByEntry.get(label);
    if (!list) {
      list = [];
      clausesByEntry.set(label, list);
      order.push(label);
    }
    if (!list.includes(clause)) {
      list.push(clause);
    }
  }
  const lines = order.map(label => {
    const joined = (clausesByEntry.get(label) || []).join('; ');
    return label ? `${label}: ${joined}` : joined;
  });
  const base = `${[...lines, ...layersRulesOnce(lines.join('\n'))].join('\n')}\n\n${PHASE1_STATEMENT_RETRY_PROMPT_S5}`;
  const useN5 = n5Active !== undefined ? n5Active : phase2Notice;
  return phase2Notice ? `${JUDGES_NOTICE}\n\n${buildJudgesInspectionBlock(useN5)}\n\n${base}` : base;
}

// ============================================================================
// Draft 11 Slice (b) Verbatim Builders for Judges' Two Calls (A1..A4, S1..S4,
// B3, V2, V5, N1/N2/N5) -- strictly gated behind default-OFF switches.
// ============================================================================

/** Words of the builder, from the rule on `passed_over`: when the field is filled (Wall 19766 E). */
export const PASSED_OVER_FORM = {
  strongest: "<where the page lists a CHARGE by this side against the other side's keystone and `line` is none of them: their numbers, and why this line presses harder; else null>",
  weakest: '<where the page lists lines against this side and `line` is none of them: their numbers, and why none of them is weaker; else null>',
};

export function buildPhase2A1RuleText(role: 'judge' | 'final_oversight'): string {
  const oversightParen =
    ' (For Final Oversight this sentence reads: It has one entry for each numbered line on which the judges gave different answers or a judge gave none.)';
  if (role === 'judge') {
    return acknowledgmentRule().replace(oversightParen, '');
  }
  return acknowledgmentRule()
    .replace('written before the statement and before any grade.', 'written before any decision.')
    .replace(
      'It has one entry for each numbered line of THE POSITIONS on both sides, other than the two keystone lines.' +
        oversightParen,
      'It has one entry for each numbered line on which the judges gave different answers or a judge gave none.',
    );
}

/** The words of an OVERRIDE of the keystone, for an entry that names a fact and one that names none (Wall 18552 A 3). */
export const KEYSTONE_OVERRIDE_WORDS = [
  `Where the entry names a fact: ${OVERRIDE_V2_DRAFT2_RULE}`,
  `Where the entry names no fact, the three fields are not asked: ${PHASE2_B3_LEGACY_KEYSTONE_OVERRIDE_SENTENCE}`,
  'Where lines of both kinds are entered on one keystone, the OVERRIDE stands only where it stands for every line.',
].join('\n');

const OVERRIDE_GRADES = 'On OVERRIDE you grade the link by the rules above.';

export function buildPhase2B3RuleText(role: 'judge' | 'central_enforcer' | 'final_oversight'): string {
  const keystoneWords = overrideTwoApproversEnabled()
    ? overrideRuleNow(overrideLinesRule(role))
    : overrideKeystoneFactEnabled()
    ? overrideRuleNow(KEYSTONE_OVERRIDE_WORDS)
    : judgesWeighFirstOverrideEnabled()
      ? OVERRIDE_KEYSTONE_DRAFT2_RULE
      : PHASE2_B3_LEGACY_KEYSTONE_OVERRIDE_SENTENCE;
  const effectiveRule = withStepWords(PHASE2_B3_CONCEDE_ANSWERS_RULE, 'the answer to a concede', 18).replace(PHASE2_B3_LEGACY_KEYSTONE_OVERRIDE_SENTENCE, () => keystoneWords);
  const [para1, para2] = effectiveRule.split('\n\n');
  const ceSkipNote = ' (This sentence is left out for the Central Enforcer.)';
  const ackAgreementSentence =
    ' Your answer agrees with THE ACKNOWLEDGMENT: a line on which an OVERRIDE rests has NO there.';
  if (role === 'central_enforcer') {
    return para1.replace(ackAgreementSentence + ceSkipNote, '');
  }
  const cleanPara1 = para1.replace(ceSkipNote, '');
  if (role === 'final_oversight') {
    // Oversight grades no link; it decides on the judge's grade (L5-5 c, Wall 19767 A).
    if (!cleanPara1.includes(OVERRIDE_GRADES)) throw new Error('Final Oversight: the sentence on the grade after an OVERRIDE was not found.');
    const extraSentence = (para2 || '').replace(/^For Final Oversight, one sentence more:\s*/i, '').trim();
    const own = cleanPara1.replace(OVERRIDE_GRADES, "On OVERRIDE you decide on the judge's grade of the link by the rules above.");
    return extraSentence ? `${own} ${extraSentence}` : own;
  }
  return cleanPara1;
}

/** Draft 11 A4: the part of B3 a faulty AGREE or OVERRIDE did not meet, each a verbatim piece of the approved text. */
const B3_LAYERS_PART =
  "`layers`, `l1` to `l4`, for the line on which your answer turns, where `l4` answers the [L4] of that line's entry and rests on at least two of the lower layers shown.";
const B3_ENTRY_PART_LIVE =
  "For each link the page heads ENTERED CONCEDED, give one entry: `id`; `answer`, AGREE or OVERRIDE; `lines`, every entered line that makes the count, or every line of that side's own words that concedes the keystone, whole, each with its round tag; and " +
  B3_LAYERS_PART;
const b3EntryPart = (): string => withStepWords(B3_ENTRY_PART_LIVE, 'the concede sent back', 18);
const B3_ACK_PART =
  'Your answer agrees with THE ACKNOWLEDGMENT: a line on which an OVERRIDE rests has NO there.';
const B3_COUNT_PART =
  'OVERRIDE of a concede by count stands where, without the lines that the rows show are not bad testimony, the count is two or fewer.';
const B3_KEYSTONE_OVERRIDE_PART = OVERRIDE_KEYSTONE_DRAFT2_RULE;
const overrideFields = (): string =>
  overrideTwoApproversEnabled() ? `${OVERRIDE_COUNTS_FORM},` : overrideKeystoneFactEnabled() ? `${OVERRIDE_V2_REPLY_FORM_FIELDS},` : '';

export function formatPhase2ConcedeDefectLine(
  d: ConcedeAnswerDefect,
  role: 'judge' | 'central_enforcer' | 'final_oversight' = 'judge',
): string {
  if (d.send_line) return d.send_line;
  const maxRule = role === 'judge' ? JUDGE_L4_MAX_CHARS_RULE : L4_MAX_CHARS_RULE;
  const statementAfter = (rule: string): string => (decisionStatementsEnabled() ? rule.replace(/\.$/, '; and `statement`, after them.') : rule);
  const effectiveB3Layers = judgesLeftOutLayersConsequenceEnabled()
    ? `${statementAfter(B3_LAYERS_PART)} ${VERBATIM_LINKS_RULE_LINE}`
    : statementAfter(B3_LAYERS_PART);
  const effectiveB3Entry = judgesLeftOutLayersConsequenceEnabled()
    ? `${statementAfter(b3EntryPart())} ${VERBATIM_LINKS_RULE_LINE}`
    : statementAfter(b3EntryPart());
  // An answer that is missing goes back with the rule of the OVERRIDE (draft 4 of its words, section 2).
  if (d.code === 'MISSING_CONCEDE_ANSWER' && overrideKeystoneFactEnabled()) {
    return `LINK ${d.link_id}: ${effectiveB3Entry}\n${overrideTwoApproversEnabled() ? [overrideRuleNow(overrideLinesRule(role)), d.class_rules].filter(Boolean).join('\n') : overrideRuleNow(KEYSTONE_OVERRIDE_WORDS)}`;
  }
  const clause =
    d.code === 'MISSING_CONCEDE_ANSWER'
      ? effectiveB3Entry
      : d.code === 'MISSING_CONCEDE_LAYERS'
        ? `${effectiveB3Layers} ${maxRule}`
        : d.code === 'OVERRIDE_CONFLICTS_WITH_ACK_YES'
          ? B3_ACK_PART
          : d.code === 'OVERRIDE_QUOTES_NONE_OF_THREE'
            ? B3_KEYSTONE_OVERRIDE_PART
            : `${B3_COUNT_PART} ${B3_ACK_PART}`;
  return `LINK ${d.link_id}: ${clause}`;
}

/**
 * A judge who holds a concede is shown, once, each ground that both approvers found shown against it (Wall 19359 B 2,
 * 19363 A 2, 19376 B 1). It names no judge. The rule, the form and the sentences on the vote are the live ones; the
 * first line, the line on the same ground and the line on the acknowledgment are the builder's.
 */
export function buildApprovedGroundPrompt(grounds: ApprovedGround[], n5Active = false): string {
  const links = [...new Set(grounds.map(g => g.link_id))];
  const said = (v: unknown): string => String(v ?? '').trim();
  const quoted = (v: unknown): string => `"${said(v).replace(/^["\u201C]+|["\u201D]+$/g, '')}"`;
  const blocks = grounds.flatMap(g => [
    `LINK ${g.link_id}, line ${g.num}: ${g.line}`,
    ...(factsOf(g.item.fact).length > 0 ? [`FACT: ${factsOf(g.item.fact).map(quoted).join(' and ')}`] : []),
    `GROUND: ${said(g.item.ground)}`,
    'SHOWN:',
    ...(g.item.shown || []).map((s, i) => `${i + 1}. row: ${s.row}\n   words: ${quoted(s.words)}\n   link: ${s.link}`),
    'ITS LAYERS:',
    ...(['l1', 'l2', 'l3'] as const).map(k => `[${k.toUpperCase()}] ${said(g.item.layers?.[k]) || 'NONE'} LINK: ${said(coerceLinksToObject(g.item.layers?.links)?.[k]) || 'NONE'}`),
    `[L4] ${said(g.item.layers?.l4) || 'NONE'}`,
    '',
  ]);
  return [
    JUDGES_NOTICE, '', buildJudgesInspectionBlock(n5Active), '', JUDGE_ENFORCER_OPERATOR_MANTRA, '', JUDGE_FOUR_LAYER_CORE, '',
    `AN APPROVED GROUND. On your sheet the concede of LINK ${links.join(' and LINK ')} stands. The ground below was given in this debate against that concede, and the Dashboard admin and the Enforcer both approved it. It is set out whole, with its layers. The approval lets the ground be entered; it does not decide your answer.`,
    '',
    ...blocks,
    `Give your answer to the concede once more, AGREE or OVERRIDE, by this rule: ${withoutReturn(overrideRuleNow(overrideLinesRule('judge', true)))}`,
    GRADE_FOLLOWS_ANSWER,
    'An OVERRIDE on this same ground gives its item again, with `line`, `fact`, `ground` and `shown` copied, and with your own statement and layers; it needs no new approval. A new ground needs both approvals. An answer without its layers goes back once. A ground that is not approved is not asked again here. Your answer here may differ from THE ACKNOWLEDGMENT, and it does not change it.',
    closingSentences('judge'),
    ...(decisionStatementsEnabled() ? [`${RESULT_STATEMENT_AGAIN} ${RESULT_STATEMENT_RULE}`] : []),
    `Return one strict JSON object that holds only these items, each in the form required before, with its \`layers\`${decisionStatementsEnabled() ? ' and its `statement`' : ''}: \`{"concede_answers":[{"id":"${links[0]}","answer":"AGREE|OVERRIDE",${overrideFields()}"lines":["[CR2] ..."],"layers":{"l1":"...","l2":"...","l3":"...","links":{"l1":"...","l2":"...","l3":"..."},"l4":"..."}${decisionStatementsEnabled() ? ',"statement":"..."' : ''}}],"links":[...]${resultStatementTail()}}\`. With AGREE, the list of link grades is empty; your answer still has its \`layers\`, each with its link. Your other grades stay as given. Do not repeat them or change them.`,
  ].join('\n');
}

/** A ground that is not approved does not go back on the page of the approved ground, so the live sentence that says it does is left out there (W1, Wall 19504 C). */
const withoutReturn = (rule: string): string =>
  rule.replaceAll(' One that is not shown is sent back once.', '').replace(/[ \n]An OVERRIDE whose ground is not shown is sent back once\./g, '');

/** The one return of an answer to that page that came without its layers (W4, Wall 19505 B 6). The rule is the live one; the lines around it are the builder's. */
export function buildApprovedGroundLayersPrompt(lacks: string[], n5Active = false): string {
  return [
    JUDGES_NOTICE, '', buildJudgesInspectionBlock(n5Active), '', getEffectiveJudgesLayersRule240(true), '',
    'Your answer lacks what is named here:', ...lacks, '',
    'Give the whole answer once more for each LINK named above, by the rule and in the form of the message before this one. What is not whole after this reply is not entered, and what your sheet held before stands.',
  ].join('\n');
}

/** A grade was refused after the statement of the result was given: the statement is asked for once more, alone (Wall 19376 B 4). */
export function buildResultStatementAgainPrompt(gradesThatStand: string[], n5Active = false): string {
  return [
    JUDGES_NOTICE, '', buildJudgesInspectionBlock(n5Active), '',
    `Your statement of the result was given with a grade that was not entered. These grades stand on your sheet: ${gradesThatStand.join('; ')}.`,
    RESULT_STATEMENT_RULE,
    'Return ONLY `result_statement`. Your grades stay as given; do not change any grade.',
    'RETURN STRICT JSON AND NOTHING ELSE (no markdown fences, no commentary before or after):',
    `{${RESULT_STATEMENT_FORM}}`,
  ].join('\n');
}

export function buildPhase2StatementRuleText(): string {
  const afterSecondAnchor = 'For each side, name its strongest point and its weakest point in this debate.';
  const oldLast = 'The statement is not a grade, changes no grade and names no side as holding.';
  return PHASE1_STATEMENT_RULE_S1
    .replace(afterSecondAnchor, () => `${afterSecondAnchor} ${withUnfootedGroundRules(withStepWords(withGivenFactSameTest(withGivenFactFault(faultWordsDraft3(statementWordsWithGround(PHASE2_S1_STATEMENT_ADDITION)))), 'the statement', 15))}`)
    .replace(oldLast, PHASE2_S2_LAST_SENTENCE_NEW);
}

/**
 * Draft 11 Slice (b) Call 1: judge returns ONLY `dashboard_acknowledgment` and `statement`
 * (sealed before any grade). Appends `JUDGES_NOTICE` + `JUDGES_INSPECTION` (+ N5) both at
 * head of system and as the last lines of the user message after THE POSITIONS page.
 */
export function buildPhase2JudgeCall1Messages(
  input: PanelPromptBuildInput,
  checklist: CanonicalChecklist,
  cfg: Pick<
    BadTestimonyDashboardConfig,
    'acknowledgmentEnabled' | 'statementHeldAgainstGradesEnabled' | 'concedeByCountEnabled'
  > & {
    violationStatementsEnabled?: boolean;
    statementEnabled?: boolean;
    judgesLeftOutLayersConsequenceEnabled?: boolean;
  },
  positionsPageBlock = '',
): Array<{ role: string; content: string }> {
  const neutralReports: string[] = [];
  if (input.servedLabelsHeader && input.servedLabelsHeader.trim()) neutralReports.push(input.servedLabelsHeader.trim());
  if (input.preCheckBlock && input.preCheckBlock.trim()) neutralReports.push(input.preCheckBlock.trim());
  if (input.citationCheckBlock && input.citationCheckBlock.trim()) neutralReports.push(input.citationCheckBlock.trim());
  if (input.l2WordCheckBlock && input.l2WordCheckBlock.trim()) neutralReports.push(input.l2WordCheckBlock.trim());
  if (input.pressedWitnessLedger && input.pressedWitnessLedger.trim()) neutralReports.push(input.pressedWitnessLedger.trim());
  if (input.grantsListsBlock && input.grantsListsBlock.trim()) neutralReports.push(input.grantsListsBlock.trim());

  const n5Active = Boolean(cfg.violationStatementsEnabled && cfg.statementHeldAgainstGradesEnabled);
  const insp = buildJudgesInspectionBlock(n5Active);
  const ackOn = Boolean(cfg.acknowledgmentEnabled);
  const stmtOn = Boolean(cfg.statementHeldAgainstGradesEnabled || cfg.statementEnabled);
  const ackRule = ackOn ? buildPhase2A1RuleText('judge') : '';
  const stmtRule = stmtOn
    ? cfg.statementHeldAgainstGradesEnabled
      ? buildPhase2StatementRuleText()
      : PHASE1_STATEMENT_RULE_S1
    : '';

  // Rev 2 Item 18: gate Call 1 JSON reply shape strictly by active switches.
  const conseqOn =
    cfg.judgesLeftOutLayersConsequenceEnabled !== undefined
      ? cfg.judgesLeftOutLayersConsequenceEnabled === true
      : input.judgesLeftOutLayersConsequenceEnabled !== undefined
        ? input.judgesLeftOutLayersConsequenceEnabled === true
        : judgesLeftOutLayersConsequenceEnabled();
  const c1Layers = judgeLayersFormJson(conseqOn, true);
  const call1JsonParts: string[] = [];
  if (ackOn) {
    call1JsonParts.push(
      `"dashboard_acknowledgment":[{"num":1,"against":"YES|NO","line":"[CR1] ...","ground":"...",${c1Layers}},{"num":2,"against":"YES|NO",${reportAnswerLayersEnabled() ? judgeLayersFormJson(true, true) : '"reason":"..."'}}]`,
    );
  }
  if (stmtOn) {
    call1JsonParts.push(
      cfg.statementHeldAgainstGradesEnabled
        ? `"statement":[{"side":"DEFENDER","point":"STRONGEST","id":"D1","against":"C1","round":"CR1","line":"...","passed_over":"${PASSED_OVER_FORM.strongest}",${c1Layers}},{"side":"DEFENDER","point":"WEAKEST","id":"D2","fault":"CIRCULAR|UNFOOTED|CHANGED|OWN WORDS|NONE",${circularGroundQuoted() ? '"circular_ground":"[CR2] ...|null",' : ''}${unfootedGroundForm()}"round":"CR2","line":"...","passed_over":"${PASSED_OVER_FORM.weakest}","same_test":{"line":"[DR1] ...","weakens":"YES|NO","why":"..."},${c1Layers}}]`
        : `"statement":[{"side":"DEFENDER","point":"STRONGEST","round":"CR1","line":"...",${c1Layers}}]`,
    );
  }

  // Rev 2 Item 17: ZERO unapproved "CALL 1 (BEFORE ANY GRADE):" prose; use ONLY approved A1/B1/B2/S1/S2/A3 rules.
  const sysText = [
    JUDGES_NOTICE,
    '',
    insp,
    '',
    JUDGE_ENFORCER_OPERATOR_MANTRA,
    '',
    JUDGE_FOUR_LAYER_CORE,
    '',
    COMPREHENSION_LINE,
    'You are ONE of three INDEPENDENT blind judges of a completed debate. You have not seen the other judges and you will not. Judge ONLY the 1611 King James text and the exact words placed in the debate record below. Grade each side symmetrically by its role; neither reading is presumed.',
    ...(ackRule ? ['', ackRule] : []),
    ...(cfg.concedeByCountEnabled
      ? ['', getEffectivePhase2BadTestimonyRule(), '', noChangeWithStep(allowanceWordsFrozen(PHASE2_B2_KEYSTONE_CONCEDE_RULE))]
      : []),
    ...(stmtRule ? ['', stmtRule] : []),
    '',
    phase2CompactnessRule(),
    ...(conseqOn ? [VERBATIM_LINKS_RULE_LINE] : []),
    '',
    'RETURN STRICT JSON AND NOTHING ELSE (no markdown fences, no commentary before or after):',
    '{' + call1JsonParts.join(',') + '}',
    ...(neutralReports.length ? ['', 'NEUTRAL RECORD REPORTS:', ...neutralReports] : []),
  ].join('\n');

  const msgs: Array<{ role: string; content: string }> = [{ role: 'system', content: sysText }];
  if (Array.isArray(input.postureExchange) && input.postureExchange.length > 0) {
    for (const m of input.postureExchange) {
      if (m && (m.role === 'user' || m.role === 'assistant') && String(m.content || '').trim()) {
        msgs.push({ role: m.role, content: String(m.content) });
      }
    }
  }
  const agrEcho = buildWaveBjAgreementEcho(msgs);
  const jfl = input.jflBlock && input.jflBlock.trim() ? `${input.jflBlock.trim()}\n\n` : '';
  const transcriptText = buildDebateTranscriptText(input.rounds, input.qrQaText, {
    closeEnforcer: input.closeEnforcer,
  });
  const pageSection = positionsPageBlock.trim() ? `\n\n${positionsPageBlock.trim()}` : '';
  const labelMapBlock = formatChallengerLabelMapBlock(input.rounds, checklist);
  const labelMapSection = labelMapBlock ? `${labelMapBlock}\n\n` : '';
  const userText =
    `${jfl}DEBATE TOPIC: ${input.topic}\n\n` +
    `SHARED CANONICAL CHECKLIST:\n${JSON.stringify(checklist, null, 2)}\n\n` +
    `${labelMapSection}DEBATE TRANSCRIPT:\n${transcriptText}${agrEcho}${pageSection}\n\n${JUDGES_NOTICE}\n\n${insp}`;
  msgs.push({ role: 'user', content: userText });
  return msgs;
}

/**
 * Draft 11 Slice (b) Call 2 user prompt: appended onto the judge's warm Call 1 thread,
 * echoing the judge's sealed statement via verbatim `PHASE2_S3_SEALED_ECHO`, carrying the FULL
 * live Wave BJ rules 1-4 (Rev 2 Item 1), `B1`/`B2`/`B3` and `S4` gated by `cfg` (Rev 2 Item 18),
 * full adverse-grade JSON fields, ZERO unapproved `CALL 2 (GRADES):` heading (Rev 2 Item 17),
 * `$`-safe replacement (Rev 2 Item 7), and ending with `JUDGES_NOTICE` + `JUDGES_INSPECTION` (+ N5).
 */
export function buildPhase2JudgeCall2UserPrompt(
  sealedStatement: JudgeStatementEntry[],
  cfg: Pick<
    BadTestimonyDashboardConfig,
    'acknowledgmentEnabled' | 'statementHeldAgainstGradesEnabled' | 'concedeByCountEnabled'
  > & {
    violationStatementsEnabled?: boolean;
    judgesLayersRuleEnabled?: boolean;
    judgesLeftOutLayersConsequenceEnabled?: boolean;
    /** The keystone statement with its printed lines (`formatKeystoneLines`); absent while its switch is off. */
    keystoneBlock?: string;
    /** The rows of the newest answers at the pressed verses (`rowsLaidBlock`); absent while its switch is off. */
    rowsLaid?: string;
    /** The class rules that an OVERRIDE of a concede by count copies from; absent where no side is conceded by count. */
    classRules?: string;
    /** The sheet is asked for in parts: the result is then asked for with the last part. */
    sheetInParts?: boolean;
  },
): string {
  const sealedJson = JSON.stringify(sealedStatement, null, 2);
  const sealedBlock = PHASE2_S3_SEALED_ECHO.replace('<the four points, whole>', () => sealedJson);
  const n5Active = Boolean(cfg.violationStatementsEnabled && cfg.statementHeldAgainstGradesEnabled);
  const insp = buildJudgesInspectionBlock(n5Active);
  const judgesLayersOn = cfg.judgesLayersRuleEnabled === true;
  const conseqOn =
    cfg.judgesLeftOutLayersConsequenceEnabled !== undefined
      ? cfg.judgesLeftOutLayersConsequenceEnabled === true
      : judgesLeftOutLayersConsequenceEnabled();
  const rules1To4 = buildWaveBjLedgerRules1To4Lines({
    isCall2: true,
    phase2AckOn: Boolean(cfg.acknowledgmentEnabled),
    judgesLayersRuleEnabled: judgesLayersOn,
    judgesLeftOutLayersConsequenceEnabled: conseqOn,
  });

  const parts: string[] = [];
  if (cfg.statementHeldAgainstGradesEnabled || sealedStatement.length > 0) {
    parts.push(sealedBlock, '');
  }
  parts.push(COMPREHENSION_LINE, '');
  if (cfg.rowsLaid) parts.push(cfg.rowsLaid, '');
  parts.push('ATOMIC VERDICT LEDGER RULES (Wave BJ v0.73.3):', ...rules1To4);
  if (cfg.concedeByCountEnabled) {
    parts.push(
      '',
      getEffectivePhase2BadTestimonyRule(),
      '',
      PHASE2_B2_KEYSTONE_CONCEDE_RULE,
      '',
      buildPhase2B3RuleText('judge'),
      ...(cfg.classRules ? [cfg.classRules] : []),
    );
  }
  if (cfg.statementHeldAgainstGradesEnabled) {
    parts.push('', withStepWords(withGivenFactSameMeasure(answersWordsWithGround(statementWordsFrozen(PHASE2_S4_STATEMENT_ANSWERS_RULE))), 'the answer to my own statement', 16));
  }

  if (cfg.keystoneBlock) parts.push('', cfg.keystoneBlock);

  // Rev 2 Item 18 + Item 1: switch-gated prefix + full adverse-grade WAVE_BJ_LEDGER_JSON_FIELDS
  const statementsOn = judgesLayersOn && decisionStatementsEnabled();
  const resultAsked = statementsOn && cfg.sheetInParts !== true;
  const c2Layers = judgeLayersFormJson(conseqOn, true) + (statementsOn ? `,${STATEMENT_FORM}` : '');
  const call2JsonParts: string[] = [];
  if (cfg.concedeByCountEnabled) {
    call2JsonParts.push(
      `"concede_answers":[{"id":"D2","answer":"AGREE|OVERRIDE",${overrideFields()}"lines":["[CR2] ..."],${c2Layers}}]`,
    );
  }
  if (cfg.statementHeldAgainstGradesEnabled) {
    call2JsonParts.push(
      `"statement_answers":[{"side":"DEFENDER","point":"WEAKEST","id":"D2","grade":"UNFOOTED_L4",${c2Layers}}]`,
    );
  }
  call2JsonParts.push(getWaveBjLedgerJsonFields(judgesLayersOn));
  if (resultAsked) call2JsonParts.push(RESULT_STATEMENT_FORM);

  parts.push(
    ...(resultAsked ? ['', RESULT_STATEMENT_RULE] : []),
    '',
    'RETURN STRICT JSON AND NOTHING ELSE (no markdown fences, no commentary before or after):',
    '{' + call2JsonParts.join(',') + '}',
    '',
    JUDGES_NOTICE,
    '',
    insp,
  );
  return parts.join('\n');
}

/**
 * Draft 11 A4: first send-back after Call 1, dynamically gated by `cfg` (Rev 2 Item 18).
 */
export function buildPhase2Call1SendBackPrompt(
  faultLines: string[],
  n5Active = false,
  cfg?: Partial<
    Pick<
      BadTestimonyDashboardConfig,
      'acknowledgmentEnabled' | 'statementHeldAgainstGradesEnabled' | 'statementEnabled'
    >
  >,
): string {
  const ackOn = cfg ? Boolean(cfg.acknowledgmentEnabled) : true;
  const stmtOn = cfg ? Boolean(cfg.statementHeldAgainstGradesEnabled || cfg.statementEnabled) : true;
  const lists: string[] = [];
  if (ackOn) lists.push('"dashboard_acknowledgment":[...]');
  if (stmtOn) lists.push('"statement":[...]');
  if (lists.length === 0) lists.push('"dashboard_acknowledgment":[...]', '"statement":[...]');
  return [
    JUDGES_NOTICE,
    '',
    buildJudgesInspectionBlock(n5Active),
    '',
    ...faultLines,
    ...layersRulesOnce(faultLines.join('\n')),
    '',
    PHASE2_A4_SEND_BACK_TAIL,
    '{' + lists.join(',') + '}',
  ].join('\n');
}

/**
 * Draft 11 A4: first send-back after Call 2, dynamically gated by `cfg` (Rev 2 Item 18).
 */
export function buildPhase2Call2SendBackPrompt(
  faultLines: string[],
  n5Active = false,
  cfg?: Partial<
    Pick<BadTestimonyDashboardConfig, 'concedeByCountEnabled' | 'statementHeldAgainstGradesEnabled'>
  >,
): string {
  const concedeOn = cfg ? Boolean(cfg.concedeByCountEnabled) : true;
  const stmtAnsOn = cfg ? Boolean(cfg.statementHeldAgainstGradesEnabled) : true;
  const lists: string[] = [];
  if (concedeOn) lists.push('"concede_answers":[...]');
  if (stmtAnsOn) lists.push('"statement_answers":[...]');
  lists.push('"links":[...]');
  return [
    JUDGES_NOTICE,
    '',
    buildJudgesInspectionBlock(n5Active),
    '',
    ...faultLines,
    ...(decisionStatementsEnabled() ? [`${RESULT_STATEMENT_AGAIN} ${RESULT_STATEMENT_RULE}`] : []),
    '',
    PHASE2_A4_SEND_BACK_TAIL,
    '{' + lists.join(',') + resultStatementTail() + '}',
  ].join('\n');
}

/**
 * Draft 11 A4 for the two reviewers: the notice and the inspection text (N2, N5), one line for each
 * faulty entry, the A4 tail, then the reviewer's own object.
 */
export function buildPhase2ReviewerSendBackPrompt(
  faultLines: string[],
  objectForm: string,
  n5Active = false,
): string {
  return [
    JUDGES_NOTICE,
    '',
    buildJudgesInspectionBlock(n5Active),
    '',
    ...faultLines,
    '',
    PHASE2_A4_SEND_BACK_TAIL,
    objectForm,
  ].join('\n');
}

/** Words of W4 (Wall 19766 B 6), on the page of a violation. */
const WORDS_ARE_THE_STATEMENT = '`words` is the `statement`.';
const withResultRuleAgain = (body: string): string =>
  body.replace('\nWrite ONLY what is owed above', head => `\n${RESULT_STATEMENT_AGAIN} ${RESULT_STATEMENT_RULE}${head}`);

/**
 * Draft 11 V2: second send-back carrying verbatim `PHASE2_V2_SENDBACK_TEMPLATE` + each V1 statement whole,
 * with `$`-safe replacement (Rev 2 Item 7) and switch-gated A4 list form (Rev 2 Item 18).
 */
export function buildPhase2ViolationSendBackPrompt(
  statements: Phase2ViolationStatement[],
  callNum: 1 | 2,
  n5Active = true,
  cfg?: Partial<
    Pick<
      BadTestimonyDashboardConfig,
      'acknowledgmentEnabled' | 'statementHeldAgainstGradesEnabled' | 'statementEnabled' | 'concedeByCountEnabled'
    >
  >,
): string {
  const formattedStatements = statements.map(v => formatViolationStatementV1(v)).join('\n\n');
  let a4Lists: string;
  if (callNum === 1) {
    const ackOn = cfg ? Boolean(cfg.acknowledgmentEnabled) : true;
    const stmtOn = cfg ? Boolean(cfg.statementHeldAgainstGradesEnabled || cfg.statementEnabled) : true;
    const parts: string[] = [];
    if (ackOn) parts.push('"dashboard_acknowledgment":[...]');
    if (stmtOn) parts.push('"statement":[...]');
    a4Lists = parts.length > 0 ? parts.join(',') : '"dashboard_acknowledgment":[...],"statement":[...]';
  } else {
    const concedeOn = cfg ? Boolean(cfg.concedeByCountEnabled) : true;
    const stmtAnsOn = cfg ? Boolean(cfg.statementHeldAgainstGradesEnabled) : true;
    const parts: string[] = [];
    if (concedeOn) parts.push('"concede_answers":[...]');
    if (stmtAnsOn) parts.push('"statement_answers":[...]');
    parts.push('"links":[...]');
    a4Lists = parts.join(',');
  }
  const template = fourLayersRequired()
    ? PHASE2_V2_SENDBACK_TEMPLATE.replace('"layers":{"l1":"...","l2":"...","l3":"...","l4":"..."}', () => judgeLayersFormJson(true))
    : PHASE2_V2_SENDBACK_TEMPLATE;
  const rules = [...layersRulesOnce(template), ...(decisionStatementsEnabled() ? [WORDS_ARE_THE_STATEMENT] : [])];
  const withRules = template.replace('\nWrite ONLY what is owed above', at => ['', ...rules].join('\n') + at);
  const body = (callNum === 2 && decisionStatementsEnabled() ? withResultRuleAgain(withRules) : withRules)
    .replace('<each statement, whole>', () => formattedStatements)
    .replace('<the lists of A4 that hold a corrected entry>', () =>
      callNum === 2 && decisionStatementsEnabled() ? `${a4Lists},${RESULT_STATEMENT_FORM}` : a4Lists,
    );
  return `${JUDGES_NOTICE}\n\n${buildJudgesInspectionBlock(n5Active)}\n\n${body}`;
}

function formatLayerLinksInline(links?: FourLayers['links']): string {
  if (!links) return '';
  const coerced = coerceLinksToObject(links);
  if (coerced) {
    const parts: string[] = [];
    for (const k of ['l1', 'l2', 'l3'] as const) {
      const v = coerced[k];
      if (typeof v === 'string' && v.trim()) {
        parts.push(`${k}: ${v.trim()}`);
      }
    }
    if (parts.length > 0) return parts.join(' ; ');
  }
  if (typeof links === 'string') return links.trim();
  return '';
}

/**
 * Draft 11 V5: sends Final Oversight's qualified VETO / ENFORCE_CONCEDED findings once to the
 * judge that wrote the grade using verbatim `PHASE2_V5_FINDING_PROMPT` (`$`-safe replacement).
 */
export function buildPhase2OversightFindingPrompt(findings: OversightPendingFinding[], n5Active = true, sides?: FindingSides): string {
  const conseqOn = judgesLeftOutLayersConsequenceEnabled();
  const checkReturn = isChangedCheckReturn(findings);
  const formatted = findings
    .map(f => {
      if (checkReturn) return changedCheckItem(f);
      const linksStr = conseqOn ? formatLayerLinksInline(f.layers?.links) : '';
      const ly = f.layers
        ? `[L1] ${f.layers.l1 || ''} | [L2] ${f.layers.l2 || ''} | [L3] ${f.layers.l3 || ''}${linksStr ? ` | [LINKS] ${linksStr}` : ''} | [L4] ${f.layers.l4 || ''}`
        : '(no layers)';
      return `ITEM ${f.item_id} (${f.kind}) | YOUR GRADE: ${f.current_grade} | OVERSIGHT VERDICT: ${f.verdict}\nREASON: ${f.reason}\nLAYERS: ${ly}`;
    })
    .join('\n\n');
  let body = findingFormByRows(findingWords(PHASE2_V5_FINDING_PROMPT)).replace(
    '<each finding, whole: the item, your grade, Oversight\'s verdict, reason and layers>',
    () => formatted,
  );
  if (checkReturn) body = body.replace(/^[\s\S]*?(?=\nITEM )/, () => CHANGED_CHECK_OPENING);
  if (conseqOn) {
    body = body
      .replace(
        '\nWrite ONLY what is owed above',
        `\n${VERBATIM_LINKS_RULE_LINE}\nWrite ONLY what is owed above`,
      )
      .replace(
        '"layers":{"l1":"...","l2":"...","l3":"...","l4":"..."}',
        judgeLayersFormJson(true, false),
      );
  }
  if (decisionStatementsEnabled()) body = body.replace('\nWrite ONLY what is owed above', at => `\n${JUDGE_L4_MAX_CHARS_RULE}${at}`);
  if (findings.some(f => f.kind === 'answer_check')) {
    if (answerCheckConditionEnabled()) body = body.replace('on at least two of the lower layers shown.', at => `${at.slice(0, -1)}${MEETS_EXCEPTED}.`);
    body = body.replace('\nWrite ONLY what is owed above', at => ['', ...checkConditionLines(checkStatementIs('words'))].join('\n') + at);
  }
  body = body.replace('\nWrite ONLY what is owed above', at => ['', ...undecidedFindingLines(findings), ...findingRuleLines(sides)].join('\n') + at);
  body = withFindingFields(body, sides);
  if (decisionStatementsEnabled()) {
    body = withResultRuleAgain(body)
      .replace(/\}\]\}\s*$/, () => `}],${RESULT_STATEMENT_FORM}}`);
  }
  return `${JUDGES_NOTICE}\n\n${buildJudgesInspectionBlock(n5Active)}\n\n${body}`;
}

/** Words of the builder: what the code does with a check whose quote is not found a second time. */
export const QUOTE_STILL_NOT_FOUND_LINE =
  "Where the `statement` of a check graded MEETS still quotes no words that stand in that side's rounds, the grade stands, and QUOTE NOT FOUND is printed beside it.";

/**
 * Single per-ID send-back prompt (`WALL-17360 #5(b)` / `WALL-17364 #2(c)` / `layers_rule_w1_d4.md`):
 * Names ONLY the exact decision IDs missing required `layers` or `layers.links` sentences and asks
 * strictly for `layers` on those IDs without altering any grade/vote.
 */
export function buildJudgeLayersSendBackPrompt(
  missingItems: JudgeLayersMissingItem[],
  n5Active = false,
  wholeVerseKjvBlock?: string,
  opts?: { consequenceEnabled?: boolean; isSecondJudging?: boolean; resultStatementMissing?: boolean },
): string {
  const conseqOn = opts?.consequenceEnabled ?? judgesLeftOutLayersConsequenceEnabled();
  const itemLines = missingItems.map((m, idx) => {
    const metaParts = [m.side, m.verse].filter(Boolean).join(' ');
    const meta = metaParts ? ` (${metaParts})` : '';
    return `${idx + 1}. ${m.id}${meta} [grade: ${m.grade}]: ${m.reason}`;
  });
  const kjvSection = wholeVerseKjvBlock && wholeVerseKjvBlock.trim() ? ['', wholeVerseKjvBlock.trim()] : [];
  const consequenceLines = conseqOn
    ? [
        opts?.isSecondJudging === true
          ? JUDGES_LAYERS_PLACE2_SECOND_JUDGING_LINE
          : JUDGES_LAYERS_PLACE2_FIRST_JUDGING_LINE,
      ]
    : [];
  if (decisionStatementsEnabled()) {
    const resultMissing = opts?.resultStatementMissing === true;
    const onlyStatement = missingItems.every(m => m.codes.every(c => c === 'MISSING_STATEMENT' || c === 'QUOTE_NOT_FOUND'));
    const asked = onlyStatement ? '`statement`' : '`layers` and `statement`';
    const noStatement = missingItems.some(m => m.codes.includes('MISSING_STATEMENT'));
    const noQuote = missingItems.some(m => m.codes.includes('QUOTE_NOT_FOUND'));
    const without = onlyStatement ? 'without its `statement`' : noStatement ? 'without its layers or its `statement`' : 'without layers';
    const form = [
      ...(missingItems.length > 0
        ? [`"items":[{"id":"<exact ID>",${onlyStatement ? '' : '"layers":{"l1":"Book Ch:V \\"exact KJV\\"","l2":"... or NOT LAID","l3":"...","links":{"l1":"...","l2":"...","l3":"..."},"l4":"<decision, <=240 char>"},'}${STATEMENT_FORM}}]`]
        : []),
      ...(resultMissing ? [RESULT_STATEMENT_FORM] : []),
    ].join(',');
    return [
      JUDGES_NOTICE,
      '',
      buildJudgesInspectionBlock(n5Active),
      '',
      getEffectiveJudgesLayersRule240(conseqOn),
      ...(resultMissing ? [RESULT_STATEMENT_RULE] : []),
      '',
      ...(missingItems.length > 0
        ? ['The following decision ID(s) in your reply are missing required `layers`, `links` or `statement`:', ...itemLines, ...kjvSection, '']
        : []),
      ...(resultMissing ? ['Your reply is missing required `result_statement`.', ''] : []),
      ...(missingItems.length > 0
        ? [
            `Return ONLY ${asked} for the exact decision ID(s) listed above${resultMissing ? ', and `result_statement`' : ''}. Your grades stay as given; do not change any grade and do not add other IDs.`,
            ...(noStatement ? ['In this reply, put the missing statement in the `statement` field for every listed ID (including collisions and links).'] : []),
            ...(onlyStatement && !noStatement ? [] : consequenceLines.map(l => l.replaceAll('without layers', without))),
            ...(noQuote ? [QUOTE_STILL_NOT_FOUND_LINE] : []),
          ]
        : ['Return ONLY `result_statement`. Your grades stay as given; do not change any grade.']),
      'RETURN STRICT JSON AND NOTHING ELSE (no markdown fences, no commentary before or after):',
      `{${form}}`,
    ].join('\n');
  }
  return [
    JUDGES_NOTICE,
    '',
    buildJudgesInspectionBlock(n5Active),
    '',
    getEffectiveJudgesLayersRule240(conseqOn),
    '',
    'The following decision ID(s) in your reply are missing required `layers` or `links`:',
    ...itemLines,
    ...kjvSection,
    '',
    'Return ONLY `layers` for the exact decision ID(s) listed above. Your grades stay as given; do not change any grade and do not add other IDs.',
    ...consequenceLines,
    'RETURN STRICT JSON AND NOTHING ELSE (no markdown fences, no commentary before or after):',
    '{"items":[{"id":"<exact ID>","layers":{"l1":"Book Ch:V \\"exact KJV\\"","l2":"... or NOT LAID","l3":"...","links":{"l1":"...","l2":"...","l3":"..."},"l4":"<decision, <=240 char>"}}]}',
  ].join('\n');
}

export interface CentralEnforcerPhase2Options {
  noticeEnabled: boolean;
  concedeByCountEnabled: boolean;
}

/**
 * Wave BJ (`v0.73.0`) Phase 2 Central Enforcer (`E-CENTRAL-REF`): runs ONCE per debate
 * (blind to all judge seats) over the shared canonical checklist.
 */
export function buildCentralEnforcerMessages(
  rounds: Record<string, string | null | undefined>,
  checklist: CanonicalChecklist,
  grantsListsBlock?: string | null,
  phase2Opts?: CentralEnforcerPhase2Options,
  warningsOut?: string[],
): Array<{ role: string; content: string }> {
  const p2Notice = phase2Opts?.noticeEnabled === true;
  const p2Concede = phase2Opts?.concedeByCountEnabled === true;
  const lastWordsOn = lastWordsCheckEnabled();
  const baseSchemaLine = p2Concede
    ? '{"concede_answers":[{"id":"D2","answer":"AGREE|OVERRIDE",' + overrideFields() + '"lines":["[CR2] ..."],"layers":{"l1":"...","l2":"...","l3":"...","l4":"..."}}],"items":[{"id":"D1","kind":"link","grade":"STANDS|NARROWED_SPARED|CONCEDED|UNFOOTED_L4","layers":{"l1":"...","l2":"...","l3":"...","l4":"..."},"reason":"..."},{"id":"V1","kind":"answer_check","grade":"MEETS|MISSES|UNANSWERED","layers":{"l1":"...","l2":"...","l3":"...","l4":"..."},"reason":"..."},{"id":"P1","kind":"collision","grade":"STANDS|DEFENDER_LINK_BROKEN|CHALLENGER_LINK_BROKEN|UNDERDETERMINED","layers":{"l1":"...","l2":"...","l3":"...","l4":"..."},"reason":"..."}]}'
    : '{"items":[{"id":"D1","kind":"link","grade":"STANDS|NARROWED_SPARED|CONCEDED|UNFOOTED_L4","layers":{"l1":"...","l2":"...","l3":"...","l4":"..."},"reason":"..."},{"id":"V1","kind":"answer_check","grade":"MEETS|MISSES|UNANSWERED","layers":{"l1":"...","l2":"...","l3":"...","l4":"..."},"reason":"..."},{"id":"P1","kind":"collision","grade":"STANDS|DEFENDER_LINK_BROKEN|CHALLENGER_LINK_BROKEN|UNDERDETERMINED","layers":{"l1":"...","l2":"...","l3":"...","l4":"..."},"reason":"..."}]}';
  const schemaLine = lastWordsOn
    ? baseSchemaLine.replace('"items":[', () => `${LAST_WORDS_REPLY_FORM},"items":[`)
    : baseSchemaLine;
  const sysText = applyReadersLayersRule(
    [
      ...(p2Notice ? [JUDGES_NOTICE, '', buildJudgesInspectionBlock(false), ''] : []),
      JUDGE_ENFORCER_OPERATOR_MANTRA,
      '',
      ENFORCER_FOUR_LAYER_CORE,
      '',
      COMPREHENSION_LINE,
      'You are the CENTRAL ENFORCER (`E-CENTRAL-REF`). You are completely blind to every judge seat. Grade EVERY item in the shared CANONICAL CHECKLIST independently from the 1611 KJV and debate record ONLY:',
      `1. Test substantive 4-layer soundness (\`[L1]\` primary KJV verse, \`[L2]\` Hebrew/Greek when at issue, \`[L3]\` distinct supporting KJV verses, \`[L4]\` inference: ${CHAPTER2_LAYER4_RULE_VERBATIM}). The \`[L4] <= 130\` char cap and \`[L3] <= 6 MAX\` limit apply ONLY to YOUR own JSON output -- NEVER penalize or mark any combatant link or answer check \`UNFOOTED_L4\` or \`MISSES\` for combatant \`[L4]\` character length or \`[L3]\` count. Never mark a link \`NARROWED_SPARED\` while breaking that same link in a collision.`,
      '   - ' + getEffectiveWaveBjL4FootingRule(undefined, true),
      ...openWordsLines('   - '),
      applyUndecidedToEnforcerHalfAnswerRule(
        meetsWords('2. Enforce the HALF-ANSWER RULE (symmetric both sides): a debater\'s answer that handles only half of a pressed verse while missing the operative half that decides the point grades `MISSES` (or breaks the link), NEVER `MEETS`; symmetrically, a break that addresses only half of a side\'s laid answer (ignoring laid `[L1]-[L3]` witnesses in that block or round) is a misreading and NEVER a failed link. A `MISSES` grade, like a break, that addresses only half or a truncated excerpt of a side\'s laid answer (ignoring laid `[L1]-[L3]` witnesses in that block or round) is a misreading and never valid; NEVER grade `MISSES` or a collision break by treating the opposing side\'s contested `[L4]` reading as bare `[L1]` text, and apply the identical scrutiny to Defender and Challenger alike.'),
      ),
      withBrokenLinkTextual(applyUndecidedToTextualBreaksOnly(
        silenceWords('3. Enforce TEXTUAL-BREAKS-ONLY: only textual breaks grounded across `[L1]-[L4]` from the 1611 KJV and quoted debate record count (mere non-statement without proved textual contradiction or exclusion is `UNDERDETERMINED`, not a break; a bare flip of the keystone by count or count-only label without a textual break is NOT a collision break).', '`'),
        '`',
      )),
      ...rowsOfABreakForEnforcer(),
      missedPressGradeWords('4. Enforce STRICT UNANSWERED: `UNANSWERED` applies ONLY when no answer block exists at that pressed verse.', true),
      ...missGroundLines('   ', true),
      otherCollisionWords('5. Enforce FOOTING NON-CONTRADICTION: never break a link on a verse graded `MEETS`, and never break a link whose deciding `[L1]` verse you graded `MEETS` for that side, or whose collision at that verse you graded `UNDERDETERMINED`, unless backed by a distinct `MISSES` verse, `UNFOOTED_L4`, or confirmed closing contradiction.', '`'),
      ...footingLinkLines('   - ', 'grade'),
      ...breakShownLines('   - ', 'enforcer'),
      withStepWords(noChangeWithStep(keptLimbWordsFrozen('5b. Enforce the KEPT-LIMB RULE (both sides): a narrowing touches at most one Round 1 position sentence of a link; a dropped Round 1 step counts as a changed sentence; count each once. Changing or dropping more than one Round 1 position sentence or step of a link is a rewrite and is "CONCEDED". A narrowing is "NARROWED_SPARED" ONLY when the kept limb by itself still carries the touched sentence of that side\'s Round 1 position. Every "NARROWED_SPARED" entry MUST quote, in `reason`, the touched Round 1 position sentence and name the kept words that carry it; an entry without both is "CONCEDED". A link whose text in Round 2, Round 3 or Round 4 replaces the Round 1 link with a different claim under the same link number is "CONCEDED". A link is "CONCEDED" when THE GRANTS LISTS hold that side\'s own grant of a fact a Round 1 position sentence of that link needs, and no kept words of that side carry the sentence without that fact. ROUND 1 POSITION DEFINITION (both sides): A link\'s Round 1 position is its declared line plus its layers: for Defender D<k>, the [CR1] DECLARED CHAIN line for D<k> together with its [L1] to [L4] sentences in [CR1]; for Challenger C<k> (from the Challenger\'s declared [DR1] chain when declared, or [DR3] premise number k when no [DR1] chain was declared), the [DR1] claim sentence(s) together with their [L1] to [L4] sentences in [DR1] on the point charged by link k (including its [DR1] DECLARED CHAIN line plus [L1] to [L4] layers when [DR1] declared one; never a [DR2] sentence).')), 'the Central Enforcer, 5b', 5, 7),
      '5c. Enforce the KEYSTONE CONCEDE RULE (both sides): a side\'s keystone is the last line of its own Round 1 DECLARED CHAIN (where it declared no chain, its own Round 1 sentence that answers the topic); the checklist marks it `is_keystone: true` (D<n> for the defender; C<n> or CK for the challenger). Read every round of each side for that side\'s own words that speak against its own keystone, or agree with the other side against it. Where a side does so in any round, its keystone is "CONCEDED"; no kept words spare it, and the kept-limb test does not apply. Words quoted from the other side are not that side\'s own words. `reason` MUST quote the keystone line and those words, each whole and with its round tag, and `layers` MUST show the rows that set the two apart. Both sides\' keystones take the same link grades ("STANDS", "NARROWED_SPARED", "CONCEDED", or "UNFOOTED_L4"); when separate ID CK is graded "UNFOOTED_L4" alongside numbered C<k> links, include `"same_as": {"link":"C<k>","ck_line":"...","link_line":"..."}` or `"same_as":"NONE"`.',
      ...(lastWordsOn ? [LAST_WORDS_RULE] : []),
      ...(p2Concede
        ? [
            '5d. ' + getEffectivePhase2BadTestimonyRule() + '\n\n' + PHASE2_B2_KEYSTONE_CONCEDE_RULE,
            '5e. ' + buildPhase2B3RuleText('central_enforcer'),
          ]
        : []),
      '6. STRICT ALLOWED GRADES BY `kind` (never mix enums across kinds):',
      linkGradeWords('   - `kind: "link"`: `STANDS | NARROWED_SPARED | CONCEDED | UNFOOTED_L4`', '.'),
      '   - `kind: "answer_check"`: `MEETS | MISSES | UNANSWERED` (NEVER emit `UNDERDETERMINED` on an `answer_check`)',
      otherLinkWords('   - `kind: "collision"`: `STANDS | DEFENDER_LINK_BROKEN | CHALLENGER_LINK_BROKEN | UNDERDETERMINED`', '.'),
      '',
      'RETURN STRICT JSON AND NOTHING ELSE:',
      schemaLine,
      ...(grantsListsBlock && grantsListsBlock.trim() ? ['', 'NEUTRAL RECORD REPORTS:', grantsListsBlock.trim()] : []),
    ].join('\n'),
    'CENTRAL_ENFORCER',
    undefined,
    warningsOut,
  );

  const labelMapBlock = formatChallengerLabelMapBlock(rounds, checklist);
  const userText = [
    'SHARED CANONICAL CHECKLIST:',
    JSON.stringify(checklist, null, 2),
    ...(labelMapBlock ? ['', labelMapBlock] : []),
    '',
    'DEBATE TRANSCRIPT:',
    formatRoundsForWaveBj(rounds),
  ].join('\n');

  return [
    { role: 'system', content: withOpenWordsInForm(sysText) },
    { role: 'user', content: userText },
  ];
}

/** Commitment 7 as the judges signed it, whole (Walls 19006 A, 19011 G). */
function getEffectiveCommitment7(): string {
  const posture = applyUndecidedToPanelPostureText(POSTURE_PART2, 'panel_prompts.POSTURE_PART2');
  const from = posture.indexOf('### Commitment 7. ');
  const to = posture.indexOf('### Commitment 8. ', from);
  if (from < 0 || to < 0) throw new Error('Commitment 7 was not found in the signed text.');
  return posture.slice(from, to).trim();
}

/** The withdrawn answer at the collision (Wall 18906 A 6, plan 18990): the record and Commitment 7, and no grade named but the judge's own. */
function formatWithdrawnAnswers(items: AskedWithdrawnAnswer[]): string {
  return [
    getEffectiveCommitment7(),
    WITHDRAWN_ANSWER_REPLY,
    ...(items.some(w => Object.keys(w.own_marks).length > 0) ? [WITHDRAWN_ANSWER_MARKS] : []),
    ...items.map(w =>
      [
        `ITEM ${w.item_id} (collision -- ${w.side}${w.link ? ` ${w.link}` : ''}): YOUR GRADE = ${w.judge_grade}`,
        'THE PRESS:',
        ...w.presses.map(p => {
          const mark = w.own_marks[p.id];
          return `- ${mark ? `${p.id} ` : ''}${p.verse}: ${p.means}${mark ? ` -- YOUR GRADE = ${mark}` : ''}`;
        }),
        `THE LAST ANSWER, [${w.answer.round}]:`,
        w.answer.text,
        `WITHDRAWN, [${w.withdrawal.round}]:`,
        w.withdrawal.text,
        ...w.new_answers.flatMap(a => [`LAID IN THE SAME ROUND, [${w.withdrawal.round}]:`, a]),
      ].join('\n'),
    ),
  ].join('\n\n');
}

/**
 * Wave BJ (`v0.73.0`) Phase 3 Bounded Structured Reconsideration (`E-RECON`):
 * sent ONCE per judge ONLY on items disagreeing with `EnforcerReferenceTable` (or `0 vs 0` alarm).
 */
export function buildReconsiderationUserPrompt(
  diffs: Array<{
    item_id: string;
    kind: EnforcerReferenceItem['kind'];
    side?: 'DEFENDER' | 'CHALLENGER';
    verse?: string;
    judge_grade: string;
    enforcer_grade: string;
    ref: EnforcerReferenceItem;
    /** The misses that this grade rests on were kept back: its reason, its [L4] and the links to that [L4] are not printed. */
    ground_kept_back?: boolean;
  }>,
  dualAlarm: boolean,
  phase2Notice = false,
  n5Active?: boolean,
  alarmStandings?: { defense?: string | null; challenge?: string | null } | null,
  lastWords?: LastWordsTable | null,
  withdrawn: AskedWithdrawnAnswer[] = [],
  prints: ReconPrint[] = [],
): string {
  const conseqOn = judgesLeftOutLayersConsequenceEnabled();
  const printed = formatReconPrints(prints);
  const diffLines = diffs
    .map((d, i) => {
      const scopeTag =
        d.kind === 'answer_check' && (d.side || d.verse)
          ? ` -- ${[d.side, d.verse].filter(Boolean).join(' ')}`
          : '';
      const linksStr = conseqOn ? formatLayerLinksInline(d.ref.layers.links) : '';
      const lastWordsLine = d.kind === 'link' ? formatLastWordsLine(lastWords, d.item_id) : null;
      return (
        `${i + 1}. ITEM ${d.item_id} (${d.kind}${scopeTag}): YOUR GRADE = ${d.judge_grade} | CENTRAL ENFORCER = ${d.enforcer_grade}\n` +
        // A check graded MEETS needs no layers: where none are given, no empty line of them is printed (Wall 19377 C 4).
        (d.kind === 'answer_check' && !['l1', 'l2', 'l3', 'l4'].some(k => String(d.ref.layers[k as 'l1'] || '').trim())
          ? ''
          : `   ENFORCER LAYERS: [L1] ${d.ref.layers.l1 || ''} | [L2] ${d.ref.layers.l2 || ''} | [L3] ${d.ref.layers.l3 || ''}${d.ground_kept_back ? '' : `${linksStr ? ` | [LINKS] ${linksStr}` : ''} | [L4] ${d.ref.layers.l4 || ''}\n`}`) +
        (d.ground_kept_back ? '' : `${d.ref.layers.open_words ? `   ENFORCER ${openWordsText(d.ref.layers)}\n` : ''}${d.ref.layers.miss_ground ? `   ENFORCER ${missGroundText(d.ref.layers.miss_ground)}\n` : ''}   ENFORCER REASON: ${d.ref.reason}`) +
        (lastWordsLine ? `\n   ${lastWordsLine}` : '') +
        (printed.has(d.item_id.trim().toUpperCase()) ? `\n${printed.get(d.item_id.trim().toUpperCase())}` : '')
      );
    })
    .join('\n\n');

  const defWord = String(alarmStandings?.defense || '').trim().toUpperCase() || 'NOT STORED';
  const chalWord = String(alarmStandings?.challenge || '').trim().toUpperCase() || 'NOT STORED';
  const alarmNote = dualAlarm
    ? `\n\n0 VS 0 ALARM (Ruling 176): your grades leave 0 failed links on both sides (DEFENSE ${defWord} / CHALLENGE ${chalWord}). Re-examine every contested link, pressed verse, and collision against explicit [L1]-[L3] Scripture.\n`
    : '';

  const useN5 = n5Active !== undefined ? n5Active : phase2Notice;
  const reconLayers = judgeLayersFormJson(conseqOn, false);
  const wfOn = judgesWeighFirstOverrideEnabled();
  // ACCEPT and HOLD stand in no reply on a withdrawn answer: there is no grade to accept (Wall 18995 B 5).
  const ownForm = `{"item_id":"P1","new_grade":"...","pressed_verse":"Book Ch:V \\"exact KJV\\" (required on a break)","quoted_answer":"verbatim substring from laid answer block (required on a break)","why_not_fit":"why quoted answer fails to fit pressed_verse${byRowsOfABreak()} (required on a break)",${breakRowsFields()}${reconLayers},"reason":"..."}`;
  const markIds = [...new Set(withdrawn.flatMap(w => Object.keys(w.own_marks)))];
  // A grade that the sheet check refuses is not offered: UNANSWERED stands only where no answer block exists.
  const marked = markIds.map(id => ({ id, answered: withdrawn.some(w => w.presses.some(p => p.id === id && p.answered)) }));
  const markForms = [true, false].flatMap(answered => {
    const first = marked.find(m => m.answered === answered);
    return first
      ? [`{"item_id":"${first.id}","new_grade":"${answered ? 'MEETS|MISSES' : 'MEETS|MISSES|UNANSWERED'}","quoted_answer":"verbatim substring from laid answer block (required on MISSES)",${missGroundFields()}${reconLayers},"reason":"..."}`]
      : [];
  });
  const ownForms = [ownForm, ...markForms].join(',');
  const excepted = answerCheckConditionEnabled() && (diffs.some(d => d.kind === 'answer_check') || markIds.length > 0) ? MEETS_EXCEPTED : '';
  const reconResultRule = decisionStatementsEnabled() ? [`${RESULT_STATEMENT_AGAIN} ${RESULT_STATEMENT_RULE}`] : [];
  if (withdrawn.length > 0 && diffs.length === 0 && !dualAlarm) {
    return [
      ...(phase2Notice ? [JUDGES_NOTICE, '', buildJudgesInspectionBlock(useN5), ''] : []),
      JUDGE_ENFORCER_OPERATOR_MANTRA,
      '',
      JUDGE_FOUR_LAYER_CORE,
      '',
      COMPREHENSION_LINE,
      ...(conseqOn ? [VERBATIM_LINKS_RULE_LINE] : []),
      '',
      formatWithdrawnAnswers(withdrawn),
      ...(markIds.length > 0 ? [...checkConditionLines(checkStatementIs('reason')), ...missGroundLines('- ', true)] : []),
      ...breakShownLines('- ', 'judge'),
      ...reconResultRule,
      '',
      'RETURN STRICT JSON AND NOTHING ELSE:',
      `{"replies":[${ownForms}]${resultStatementTail()}}`,
    ].join('\n');
  }
  if (dualAlarm && diffs.length === 0) {
    const alarmResultRule = decisionStatementsEnabled()
      ? [`Include \`result_statement\` whether or not you change any grade. ${RESULT_STATEMENT_RULE}`]
      : [];
    return [
      ...(phase2Notice ? [JUDGES_NOTICE, '', buildJudgesInspectionBlock(useN5), ''] : []),
      JUDGE_ENFORCER_OPERATOR_MANTRA,
      '',
      JUDGE_FOUR_LAYER_CORE,
      '',
      COMPREHENSION_LINE,
      'BOUNDED RECONSIDERATION (`E-RECON`, 0 vs 0 Alarm review): Both chains currently stand at 0 failed links while the Central Enforcer had no differing items. You keep the decision on every link, answer check, and collision.',
      withdrawn.length > 0
        ? '- Give one entry in `replies` for each item asked under the withdrawn answer below. If you keep all of your other prior grades unchanged, return no other entry.'
        : `- If you keep all of your prior grades unchanged, return \`{"replies":[]${resultStatementTail()}}\`.`,
      `- If on re-reading the record you change any link, answer check, or collision grade, emit one entry in \`replies\` with \`"action":"ACCEPT"\`, \`"item_id"\`, your \`"new_grade"\`, full 4-layer grounding (\`layers.l1\`..\`layers.l4\` and \`links\`), and every required field for that grade, whichever way the grade changes and on whichever side (for a break: exact 1611 KJV \`pressed_verse\`, verbatim \`quoted_answer\`, \`why_not_fit\`, and any matching \`answer_check\` updated to \`MISSES\`).`,
      wfOn
        ? '  * On `ACCEPT -> DEFENDER_LINK_BROKEN` or `CHALLENGER_LINK_BROKEN`, you MUST include exact 1611 KJV `pressed_verse`, verbatim `quoted_answer` copied from that side\'s laid answer block at that verse, `why_not_fit`, `meanings`, and `rows_answered` answering every printed row of that side (never copy `layers.l4` into `quoted_answer`). On any collision ACCEPT, include `meanings` (and `both_agree` when both rulings are AGREES).'
        : '  * On `ACCEPT -> DEFENDER_LINK_BROKEN` or `CHALLENGER_LINK_BROKEN`, you MUST include exact 1611 KJV `pressed_verse`, verbatim `quoted_answer` copied from that side\'s laid answer block at that verse, and `why_not_fit` (never copy `layers.l4` into `quoted_answer`).',
      wfOn
        ? '  * On `ACCEPT -> MISSES`, you MUST include verbatim `quoted_answer` copied from that side\'s laid answer block when an answer block exists, `rows_answered` answering every printed row of that side, and `missed_half` (words of the pressed verse left out) when that side\'s meaning is not ruled against.'
        : '  * On `ACCEPT -> MISSES`, you MUST include verbatim `quoted_answer` copied from that side\'s laid answer block when an answer block exists.',
      ...missGroundLines('  * ', true),
      ...footingLinkLines('  * ', 'grade', undefined, true),
      ...breakShownLines('  * ', 'judge'),
      ...enforcerIsNoGround(),
      noRowLiftsFrozen('- KEYSTONE CONCEDE RULE (both sides): a side whose own words, in any round, speak against its own keystone or agree with the other side against it has conceded it. On a keystone the Central Enforcer grades `CONCEDED` on that ground, `HOLD` stands only when the quoted words are not that side\'s own words, or when the rows do not set them against the keystone.'),
      ...(conseqOn ? [`- ${VERBATIM_LINKS_RULE_LINE}`] : []),
      `- Any layerless${excepted}, malformed, or contradictory reply is sent back once and, if still uncured, refused so your prior grade stands unchanged.`,
      ...(markIds.length > 0 ? checkConditionLines(checkStatementIs('reason'), ...(prints.some(p => p.kind === 'answer_check') ? [CHECK_SHOWN_TOO] : [])).map(l => `- ${l}`) : []),
      alarmNote,
      'DISAGREEING ITEMS:',
      '(none -- 0 vs 0 Alarm review only)',
      ...(withdrawn.length > 0
        ? ['', formatWithdrawnAnswers(withdrawn), '', `In \`replies\`, for ${[...withdrawn.map(w => w.item_id), ...markIds].join(' and ')}: ${ownForms}`]
        : []),
      ...(alarmResultRule.length > 0 ? ['', ...alarmResultRule] : []),
      '',
      'RETURN STRICT JSON AND NOTHING ELSE:',
      wfOn
        ? `{"replies":[{"item_id":"P1","action":"ACCEPT|HOLD","new_grade":"...","pressed_verse":"Book Ch:V \\"exact KJV\\" (required on ACCEPT break)","quoted_answer":"verbatim substring from laid answer block (required on ACCEPT break or MISSES)","why_not_fit":"why quoted answer fails to fit pressed_verse${byRowsOfABreak()} (required on ACCEPT break)","meanings":[{"side":"DEFENDER","meaning":"...","laid":["Book Ch:V"],"ruling":"AGREES|RULED AGAINST|UNFOOTED"},{"side":"CHALLENGER","meaning":"...","laid":["Book Ch:V"],"ruling":"AGREES|RULED AGAINST|UNFOOTED"}],"both_agree":"<only when both AGREES>","rows_answered":[{"rows":["Book Ch:V"],"words":"...","answer":"..."}],"missed_half":"<only on half-answer MISSES>",${prints.length > 0 ? '"shown":[...],' : ''}${reconLayers},"reason":"..."}]${resultStatementTail()}}`
        : `{"replies":[{"item_id":"P1","action":"ACCEPT|HOLD","new_grade":"...","pressed_verse":"Book Ch:V \\"exact KJV\\" (required on ACCEPT break)","quoted_answer":"verbatim substring from laid answer block (required on ACCEPT break or MISSES)","why_not_fit":"why quoted answer fails to fit pressed_verse${byRowsOfABreak()} (required on ACCEPT break)",${missGroundFields() || breakRowsFields()}${prints.length > 0 ? '"shown":[...],' : ''}${reconLayers},"reason":"..."}]${resultStatementTail()}}`,
    ].join('\n');
  }
  return [
    ...(phase2Notice ? [JUDGES_NOTICE, '', buildJudgesInspectionBlock(useN5), ''] : []),
    JUDGE_ENFORCER_OPERATOR_MANTRA,
    '',
    JUDGE_FOUR_LAYER_CORE,
    '',
    COMPREHENSION_LINE,
    'BOUNDED RECONSIDERATION (`E-RECON`): The blind Central Enforcer reached a different grade on the item(s) below. You keep the decision. Emit EXACTLY ONE reply (`ACCEPT` or `HOLD`) for EVERY listed item ID -- never omit a listed ID, and NEVER re-emit the full `{links, answer_checks, collisions}` ledger:',
    acceptWords('- `ACCEPT`: change your grade to match the Central Enforcer\'s listed grade (`new_grade` MUST equal the Central Enforcer\'s grade for that item) with full 4-layer grounding (`layers.l1`..`layers.l4`).').replace(/\.$/, () => excepted + '.'),
    wfOn
      ? '  * On `ACCEPT -> DEFENDER_LINK_BROKEN` or `CHALLENGER_LINK_BROKEN`, you MUST include exact 1611 KJV `pressed_verse`, verbatim `quoted_answer` copied from that side\'s laid answer block at that verse, `why_not_fit`, `meanings`, and `rows_answered` answering every printed row of that side (never copy `layers.l4` into `quoted_answer`). On any collision ACCEPT, include `meanings` (and `both_agree` when both rulings are AGREES).'
      : '  * On `ACCEPT -> DEFENDER_LINK_BROKEN` or `CHALLENGER_LINK_BROKEN`, you MUST include exact 1611 KJV `pressed_verse`, verbatim `quoted_answer` copied from that side\'s laid answer block at that verse, and `why_not_fit` (never copy `layers.l4` into `quoted_answer`).',
    wfOn
      ? '  * On `ACCEPT -> MISSES`, you MUST include verbatim `quoted_answer` copied from that side\'s laid answer block when an answer block exists, `rows_answered` answering every printed row of that side, and `missed_half` (words of the pressed verse left out) when that side\'s meaning is not ruled against.'
      : '  * On `ACCEPT -> MISSES`, you MUST include verbatim `quoted_answer` copied from that side\'s laid answer block when an answer block exists.',
    ...missGroundLines('  * ', true),
    ...footingLinkLines('  * ', 'grade', undefined, true),
    ...breakShownLines('  * ', 'judge'),
    ...(prints.length > 0
      ? [reconWordsDraft3(getEffectiveReconShownWords()), ...(prints.some(p => p.lift) ? [LIFT_WORDS] : []), reconShownForms(prints)]
      : ['- `HOLD`: keep your grade ONLY by directly refuting the Enforcer\'s cited `[L1]-[L3]` rows across all four layers (`layers.l1`..`layers.l4`)' + excepted + '.']),
    ...enforcerIsNoGround(),
    noRowLiftsFrozen('- KEYSTONE CONCEDE RULE (both sides): a side whose own words, in any round, speak against its own keystone or agree with the other side against it has conceded it. On a keystone the Central Enforcer grades `CONCEDED` on that ground, `HOLD` stands only when the quoted words are not that side\'s own words, or when the rows do not set them against the keystone.'),
    ...(conseqOn ? [`- ${VERBATIM_LINKS_RULE_LINE}`] : []),
    `- Any layerless${excepted}, malformed, contradictory, or mismatched-grade reply is automatically refused and your prior grade stands unchanged.`,
    ...(diffs.some(d => d.kind === 'answer_check') || markIds.length > 0 ? checkConditionLines(checkStatementIs('reason'), ...(prints.some(p => p.kind === 'answer_check') ? [CHECK_SHOWN_TOO] : [])).map(l => `- ${l}`) : []),
    alarmNote,
    ...(dualAlarm
      ? ['- For items NOT listed under DISAGREEING ITEMS below, you may leave them unmentioned to keep your prior grade, or include an entry in `replies` (`"action":"ACCEPT"`, `"item_id"`, `"new_grade"`, full 4-layer grounding (`layers.l1`..`layers.l4` and `links`), and every required field for that grade, whichever way the grade changes and on whichever side) if re-reading the record changes your grade on that item.']
      : []),
    'DISAGREEING ITEMS:',
    ...(diffs.some(d => d.kind === 'link' && formatLastWordsLine(lastWords, d.item_id)) ? [LAST_WORDS_SENTENCE] : []),
    diffLines || '(none -- 0 vs 0 Alarm review only)',
    ...(withdrawn.length > 0
      ? ['', formatWithdrawnAnswers(withdrawn), '', `In \`replies\`, for ${[...withdrawn.map(w => w.item_id), ...markIds].join(' and ')}: ${ownForms}`]
      : []),
    ...(reconResultRule.length > 0 ? ['', ...reconResultRule] : []),
    '',
    'RETURN STRICT JSON AND NOTHING ELSE:',
    wfOn
      ? `{"replies":[{"item_id":"P1","action":"ACCEPT|HOLD","new_grade":"...","pressed_verse":"Book Ch:V \\"exact KJV\\" (required on ACCEPT break)","quoted_answer":"verbatim substring from laid answer block (required on ACCEPT break or MISSES)","why_not_fit":"why quoted answer fails to fit pressed_verse${byRowsOfABreak()} (required on ACCEPT break)","meanings":[{"side":"DEFENDER","meaning":"...","laid":["Book Ch:V"],"ruling":"AGREES|RULED AGAINST|UNFOOTED"},{"side":"CHALLENGER","meaning":"...","laid":["Book Ch:V"],"ruling":"AGREES|RULED AGAINST|UNFOOTED"}],"both_agree":"<only when both AGREES>","rows_answered":[{"rows":["Book Ch:V"],"words":"...","answer":"..."}],"missed_half":"<only on half-answer MISSES>",${prints.length > 0 ? '"shown":[...],' : ''}${reconLayers},"reason":"..."}]${resultStatementTail()}}`
      : `{"replies":[{"item_id":"P1","action":"ACCEPT|HOLD","new_grade":"...","pressed_verse":"Book Ch:V \\"exact KJV\\" (required on ACCEPT break)","quoted_answer":"verbatim substring from laid answer block (required on ACCEPT break or MISSES)","why_not_fit":"why quoted answer fails to fit pressed_verse${byRowsOfABreak()} (required on ACCEPT break)",${missGroundFields() || breakRowsFields()}${prints.length > 0 ? '"shown":[...],' : ''}${reconLayers},"reason":"..."}]${resultStatementTail()}}`,
  ].join('\n');
}

export interface FinalOversightPhase2Options {
  noticeEnabled: boolean;
  acknowledgmentEnabled: boolean;
  concedeByCountEnabled: boolean;
  violationStatementsEnabled: boolean;
  differingAckNums: number[];
  judgeAcksBySeat: Record<string, JudgeAcknowledgmentItem[]>;
  judgeConcedeAnswersBySeat?: Record<string, JudgeConcedeAnswer[]>;
  readingViolationsToReview: Phase2ViolationStatement[];
}

/**
 * Applies the 3 verbatim Draft 11 V5_OVERSIGHT_EDITS transformations to Final Oversight text
 * when `violationStatementsEnabled=true`.
 */
function applyPhase2V5OversightEdits(sysLines: string[]): string[] {
  const editLines = PHASE2_V5_OVERSIGHT_EDITS.split('\n');
  const addedSentence = (editLines[0] || '').replace(/^ADDED:\s*/i, '').trim();
  const vetoOldNew = (editLines[1] || '').match(/^OLD:\s*(.+?)\s+NEW:\s*(.+)$/i);
  const b25OldNew = (editLines[2] || '').match(/^OLD:\s*(.+?)\s+NEW:\s*(.+)$/i);
  return sysLines.map(line => {
    let out = line;
    if (out.startsWith('You are the FINAL-ITEM OVERSIGHT seat (`E-OVERSIGHT-FINAL`)')) {
      out = `${out} ${addedSentence}`;
    }
    if (vetoOldNew) {
      const oldStem = vetoOldNew[1].replace(/\.$/, '');
      const newStem = vetoOldNew[2].replace(/\.$/, '');
      if (out.includes(vetoOldNew[1])) {
        out = out.replace(vetoOldNew[1], vetoOldNew[2]);
      } else if (out.includes(oldStem)) {
        out = out.replace(oldStem, newStem);
      }
    }
    if (b25OldNew && out.includes(b25OldNew[1])) {
      out = out.replace(b25OldNew[1], b25OldNew[2]);
    }
    return applyUndecidedToOversightVetoLine(out);
  });
}

/**
 * Wave BJ (`v0.73.0`) Phase 4 Final-Item Oversight (`E-OVERSIGHT-FINAL`):
 * runs AFTER Reconsideration on final stored adverse items + `0 vs 0` alarm,
 * enforcing the `B2.5` safeguard when `>=2` blind judges disagreed with an Enforcer reversal.
 */
export function buildFinalOversightMessages(
  rounds: Record<string, string | null | undefined>,
  itemsToReview: Array<{
    seat: string;
    item_id: string;
    kind: string;
    side?: 'DEFENDER' | 'CHALLENGER';
    is_keystone?: boolean;
    final_grade: string;
    blind_majority_disagreed: boolean;
    def_link?: string | null;
    chal_link?: string | null;
    verse?: string;
    pressed_verse?: string;
    quoted_answer?: string;
    why_not_fit?: string;
    laid_verses?: string[];
    omitted_laid_verses?: string[];
    recon_status?: 'OMITTED' | 'REPLIED' | 'BLIND';
    quote_check?: string;
    reason?: string;
    layers?: { l1?: string; l2?: string; l3?: string; l4?: string };
  }>,
  dualAlarmSeats: string[],
  grantsListsBlock?: string | null,
  phase2Opts?: FinalOversightPhase2Options,
  warningsOut?: string[],
  lastWords?: LastWordsTable | null,
): Array<{ role: string; content: string }> {
  const p2Notice = phase2Opts?.noticeEnabled === true;
  const p2Ack = phase2Opts?.acknowledgmentEnabled === true;
  const p2Concede = phase2Opts?.concedeByCountEnabled === true;
  const p2Viol = phase2Opts?.violationStatementsEnabled === true;

  const baseSysLines = [
    ...(p2Notice ? [JUDGES_NOTICE, '', buildJudgesInspectionBlock(false), ''] : []),
    JUDGE_ENFORCER_OPERATOR_MANTRA,
    '',
    ENFORCER_FOUR_LAYER_CORE,
    '',
    COMPREHENSION_LINE,
    'You are the FINAL-ITEM OVERSIGHT seat (`E-OVERSIGHT-FINAL`), running AFTER Reconsideration. Review ONLY the final adverse items, every "NARROWED_SPARED" link, and each side\'s keystone (and any `0 vs 0` alarm seats) below strictly from the 1611 KJV and debate transcript:',
    `- For each \`(seat, item_id)\`, emit \`"APPROVE"\` or \`"VETO"\` with full four-layer proof (\`layers.l1\`..\`layers.l4\`; ${CHAPTER2_LAYER4_RULE_VERBATIM})${answerCheckConditionEnabled() ? '; an APPROVE of a check graded MEETS holds \`reason\` alone' : ''}; or \`"ENFORCE_CONCEDED"\` with the proof that its rule below requires.`,
    missedPressGradeWords('- HALF-ANSWER MISREADING & TEXTUAL-BREAKS-ONLY (applies to BOTH collision breaks AND `answer_check` `MISSES` grades): Inspect `pressed_verse`, `quoted_answer`, `why_not_fit`, and the answering side\'s full laid answer block in the transcript directly. VETO any collision break (`DEFENDER_LINK_BROKEN` / `CHALLENGER_LINK_BROKEN`) OR `answer_check` `MISSES` grade that addresses only half or a truncated excerpt of a side\'s laid answer while ignoring laid `[L1]-[L3]` witnesses standing in that block or round (including any laid verses listed in `omitted_laid_verses` that answer the charge, and any `why_not_fit` that lists `MEETS:` steps without refuting each named step -- a misreading is NEVER a failed link or valid `MISSES`). VETO any non-textual collision break (only textual breaks count at collisions; a bare flip of the keystone by count without a textual break is NOT a collision break) and VETO any override that recasts the debater\'s stated link into an unmade claim, ignores laid `[L1]-[L3]` verses listed in `omitted_laid_verses` that answer the charge, treats the opposing side\'s contested `[L4]` reading as bare `[L1]` text, or rejects a footed `[L4]` inference as unstated.' + vetoUnmetAnswer(), false),
    ...missGroundLines('- ', false),
    ...footingLinkLines('- ', 'oversight'),
    ...breakShownLines('- ', 'oversight'),
    '- ' +
      getEffectiveWaveBjL4FootingRule(undefined, true) +
      withGivenFactVeto(withBrokenLinkVeto(oversightVetoWords(commit12GroundADraft5Enabled()
        ? ' APPROVE "UNFOOTED_L4" when the [L4] fails the rule quoted in (a) or has circular footing under (b); VETO any "UNFOOTED_L4" that applies the retired stating-verse test when the [L4] meets the rule quoted in (a) and no circular step under (b) is quoted, and VETO any "DEFENDER_LINK_BROKEN" or "CHALLENGER_LINK_BROKEN" that relies on mere non-statement rather than proved textual exclusion.'
        : ' APPROVE "UNFOOTED_L4" when grounded in fewer than two prior layers ([L1]-[L3]) or circular footing under (b); VETO any "UNFOOTED_L4" that applies the retired stating-verse test when the block exhibits >=2 prior layers ([L1]-[L3]) and no circular step under (b) is quoted, and VETO any "DEFENDER_LINK_BROKEN" or "CHALLENGER_LINK_BROKEN" that relies on mere non-statement rather than proved textual exclusion.'))),
    ...[linkGradeWords('-')].filter(line => line !== '-'),
    withStepWords(noChangeWithStep(oversightWordsFrozen('- KEPT-LIMB & ONE-SENTENCE REWRITE CHECK (both sides): A link\'s Round 1 position is its declared line plus its layers: for Defender D<k>, the [CR1] DECLARED CHAIN line for D<k> together with its [L1] to [L4] sentences in [CR1]; for Challenger C<k> (from the Challenger\'s declared [DR1] chain when declared, or [DR3] premise number k when no [DR1] chain was declared), the [DR1] claim sentence(s) together with their [L1] to [L4] sentences in [DR1] on the point charged by link k (including its [DR1] DECLARED CHAIN line plus [L1] to [L4] layers when [DR1] declared one; never a [DR2] sentence). APPROVE a CONCEDED grade (including a Central Enforcer NARROWED_SPARED-to-CONCEDED override) when more than one Round 1 position sentence of the link was changed (a rewrite), when a later round replaced the Round 1 link with a different claim under the same link number, when a required Round 1 fact was surrendered in THE GRANTS LISTS with no kept words carrying the sentence, or when a NARROWED_SPARED entry omitted the quoted Round 1 sentence or kept words. VETO a CONCEDED grade if only one Round 1 position sentence was narrowed and the kept limb by itself still carries that sentence (or if a quoted opponent grant was misread as that side\'s own concession). A dropped Round 1 step counts as a changed sentence; count each once. On any NARROWED_SPARED link (blind or proposed by the Central Enforcer), emit "ENFORCE_CONCEDED" when more than one Round 1 position sentence or step was changed or dropped (a rewrite), or when the kept words by themselves do not carry the touched Round 1 sentence, quoting in `reason` each changed or dropped Round 1 sentence whole beside its later form (or marked dropped); otherwise emit "APPROVE". Keep "VETO" for blocking an ungrounded adverse grade ("CONCEDED", "UNFOOTED_L4", "MISSES", or "*_LINK_BROKEN").')), 'Final Oversight, the rule on kept words', 6, 9),
    noRowLiftsFrozen('- KEYSTONE CONCEDE CHECK (both sides): a side\'s keystone is the last line of its own Round 1 DECLARED CHAIN (where it declared no chain, its own Round 1 sentence that answers the topic). Read every round of each side for that side\'s own words that speak against its own keystone, or agree with the other side against it. Where a side does so in any round, its keystone is "CONCEDED": emit "APPROVE" where it is graded so, and "ENFORCE_CONCEDED" where it is graded anything else, quoting in `reason` the keystone line and those words, each whole and with its round tag, with `layers` that show the rows that set the two apart. The kept-limb VETO above and the rule that only textual breaks count do not bar it. Where no such words stand, emit "APPROVE" for a keystone graded "STANDS". VETO a keystone graded "CONCEDED" on this ground only when the quoted words are not that side\'s own words, or when the rows do not set them against the keystone.'),
    '- OMITTED RECONSIDERATION ITEMS (`recon_status === "OMITTED"`): When a judge silently omitted a Central Enforcer disagreement in Reconsideration without a four-layer `HOLD` refutation, verify its adverse grade strictly against the transcript and VETO if ungrounded.',
    '- B2.5 SAFEGUARD: Where `blind_majority_disagreed === true` (`>=2` blind judges disagreed with a Central Enforcer reversal -- including any `0/3`-blind `answer_check` `MISSES` reversal), that reversal will NOT apply unless you explicitly `"APPROVE"` it with valid four-layer grounding. Before approving any `blind_majority_disagreed` `MISSES` or break reversal, verify the answering side\'s full laid block in the transcript and VETO if `quoted_answer` or the rationale omits laid `[L1]-[L3]` witnesses that answer the charge or applies an asymmetric standard across Defender and Challenger.',
    ...(p2Ack ? ['- ' + buildPhase2A1RuleText('final_oversight')] : []),
    ...(p2Concede
      ? [
          '- ' + getEffectivePhase2BadTestimonyRule() + '\n\n' + PHASE2_B2_KEYSTONE_CONCEDE_RULE,
          '- ' + buildPhase2B3RuleText('final_oversight'),
        ]
      : []),
    ...(p2Viol && (phase2Opts?.readingViolationsToReview?.length || 0) > 0
      ? [
          '- READING-BASED VIOLATION REVIEW (V4): For each reading-based statement of violation below (with the judge\'s answer), emit UPHELD or NOT UPHELD in `violation_reviews` by `seat` and `num`, with your `reason` from the judge\'s words. A statement proved by code is not put to you.',
        ]
      : []),
    '',
    'RETURN STRICT JSON AND NOTHING ELSE:',
    p2Ack || p2Concede || p2Viol
      ? '{' +
        (p2Ack ? '"dashboard_acknowledgment":[...],' : '') +
        (p2Concede
          ? judgesLeftOutLayersConsequenceEnabled()
            ? '"concede_answers":[{"id":"D2","answer":"AGREE|OVERRIDE",' + overrideFields() + '"lines":["[CR2] ..."],"layers":{"l1":"...","l2":"...","l3":"...","links":{"l1":"...","l2":"...","l3":"..."},"l4":"..."}}],'
            : overrideKeystoneFactEnabled()
              ? '"concede_answers":[{"id":"D2","answer":"AGREE|OVERRIDE",' + overrideFields() + '"lines":["[CR2] ..."],"layers":{"l1":"...","l2":"...","l3":"...","l4":"..."}}],'
              : '"concede_answers":[...],'
          : '') +
        (p2Viol ? '"violation_reviews":[{"seat":"...","num":1,"verdict":"UPHELD|NOT UPHELD","reason":"..."}],' : '') +
        '"decisions":[{"seat":"...","item_id":"...","verdict":"APPROVE|VETO|ENFORCE_CONCEDED","layers":{"l1":"...","l2":"...","l3":"...","l4":"..."},"reason":"..."}]}'
      : '{"decisions":[{"seat":"...","item_id":"...","verdict":"APPROVE|VETO|ENFORCE_CONCEDED","layers":{"l1":"...","l2":"...","l3":"...","l4":"..."},"reason":"..."}]}',
    ...(grantsListsBlock && grantsListsBlock.trim() ? ['', 'NEUTRAL RECORD REPORTS:', grantsListsBlock.trim()] : []),
  ];

  const finalSysLines = p2Viol ? applyPhase2V5OversightEdits(baseSysLines) : baseSysLines.map(missedPressVetoLine);
  const sysText = applyReadersLayersRule(missedPressVetoShown(finalSysLines.join('\n')), 'OVERSIGHT', undefined, warningsOut);

  const userLines: string[] = [
    `0 VS 0 ALARM SEATS: ${dualAlarmSeats.length ? dualAlarmSeats.join(', ') : '(none)'}`,
    '',
    'FINAL ITEMS FOR OVERSIGHT REVIEW:',
    JSON.stringify(itemsToReview, null, 2),
  ];
  const lastWordsLines = [...new Set(itemsToReview.filter(i => i.kind === 'link').map(i => i.item_id.trim().toUpperCase()))]
    .map(id => formatLastWordsLine(lastWords, id))
    .filter((l): l is string => Boolean(l));
  if (lastWordsLines.length > 0) userLines.push('', LAST_WORDS_SENTENCE, ...lastWordsLines);
  if (p2Ack) {
    const diffNums = phase2Opts?.differingAckNums || [];
    userLines.push(
      '',
      `JUDGES' ACKNOWLEDGMENT ENTRIES (answer ONLY these differing/missing line numbers in dashboard_acknowledgment; return [] when none): ${diffNums.length > 0 ? diffNums.join(', ') : '(none -- return [])'}`,
      JSON.stringify(phase2Opts?.judgeAcksBySeat || {}, null, 2),
    );
  }
  if (p2Concede && phase2Opts?.judgeConcedeAnswersBySeat && Object.keys(phase2Opts.judgeConcedeAnswersBySeat).length > 0) {
    userLines.push(
      '',
      "JUDGES' CONCEDE ANSWERS (answer every ENTERED CONCEDED link in concede_answers):",
      // What a check came to stays off this page: Final Oversight answers from the rounds.
      JSON.stringify(
        phase2Opts.judgeConcedeAnswersBySeat,
        (k, v) => (/^(?:override_(?:ground_|entered_by)|outcome$|note$|checks$)/.test(k) ? undefined : v),
        2,
      ),
    );
  }
  if (p2Viol && (phase2Opts?.readingViolationsToReview?.length || 0) > 0) {
    userLines.push(
      '',
      'READING-BASED STATEMENTS OF VIOLATION FOR V4 REVIEW (emit UPHELD or NOT UPHELD for each):',
      phase2Opts!.readingViolationsToReview.map(v => formatViolationStatementV1(v)).join('\n\n'),
    );
  }
  const labelMapBlock = formatChallengerLabelMapBlock(rounds);
  if (labelMapBlock) userLines.push('', labelMapBlock);
  userLines.push('', 'DEBATE TRANSCRIPT:', formatRoundsForWaveBj(rounds));

  return [
    { role: 'system', content: sysText },
    { role: 'user', content: userLines.join('\n') },
  ];
}
