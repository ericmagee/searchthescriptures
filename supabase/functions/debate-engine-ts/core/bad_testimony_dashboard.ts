import { correctedItLine, noBesideAgreeLine, ownSheetQuestionsEnabled, ownSheetQuestionsOn } from './own_sheet_questions.ts';
import { isPressListHeadingLine } from './press_list_heading.ts';
import { givenFactApart, withGivenFactAudit } from './given_fact.ts';
import { sameTestBinds } from './same_measure.ts';
import { layQuotedRows, samePerson, twoPartFactEnabled, twoPartFactOnFor, withTwoPartFact, type QuotedRows } from './two_part_fact.ts';
import type { WholeRoundsJoin } from './keystone_rounds_whole.ts';
import { markedSentenceOf, withoutActMark, type ApprovedActs } from './declared_act.ts';
import { answerRefused, refusedLineOf, refusedAnswerKeptEnabled, standsInItsReply } from './entry_reply.ts';
import { displaySeatName } from './model_display_names.ts';
import {
  defenderClearedByBothEntries,
  defenderClearedStudentSecondLine,
  formatDefenderClearedByBothPageLines,
  formatDefenderClearedByBothTranscriptLines,
  isDefenderClearedByBoth,
} from './cleared_by_both_defender.ts';
import {
  challengerClearedByBothEntries,
  challengerClearedStudentSecondLine,
  formatChallengerClearedByBothPageLines,
  formatChallengerClearedByBothTranscriptLines,
  isChallengerClearedByBoth,
} from './cleared_by_both_challenger.ts';
import { noChangeWithStep, stepRuleOnFor, withStepWords } from './withdrawn_step.ts';
import { stepReportLines } from './withdrawn_step_entry.ts';
import type { StepSideState } from './withdrawn_step_entry.ts';
import { notCarried, refusalForm, refusalLacks, refusedAnswerNamesLayerEnabled, twoLayersStoodBefore, withoutForm, withRefusedAnswerRule, type RefusalForm, type RefusalSentBack, type RefusedEntry } from './refused_answer.ts';
import type { AnswerRefused } from './entry_reply.ts';
import { decisionStatementsEnabled, READER_STATEMENT_RULE, STATEMENT_FORM, withStatementOf } from './decision_statements.ts';
import { parseDeclaredLinks } from './round_audit.ts';
import type { ProviderFamily } from '../schemas/provider_adapter.ts';
import { JUDGE_ENFORCER_OPERATOR_MANTRA } from '../prompts/intake_prompts.ts';
import {
  CHECK_NAMES,
  circularCheckLines,
  circularChecksEnabled,
  changedBecauseStands,
  checkNamed,
  earlierEntriesBlock,
  numberOf,
  oneStepCountsOnceEnabled,
  parseCircularChecks,
  readerPromptWithChecks,
  responsePromptWithChecks,
  whyChecksRefuse,
  onlyTheFinalAnswer,
  SECOND_LET_IT_STAND,
  SECOND_OBJECTED,
  secondShownItEnabled,
} from './circular_checks.ts';
import { concededByBoth, enteredConcedeStands, latestWithdrawalOf, withdrawalLine } from './record_repairs.ts';
import type { CircularChecks } from './circular_checks.ts';
import type { AuditAccount } from './audit_account.ts';
import { declaredLinksBlock, linkOf, linkOfTwo, linkSaid, withLinkField } from './reader_link.ts';
import { bindsNoGrade } from './circular_ground.ts';
import { agreeWithNoLine, concedeRepairsEnabled } from './concede_repairs.ts';
import {
  answerWordsDraft3,
  CIRCULAR_D3_P2_CHECK_D,
  circularDraft3Enabled,
  classTwoDoorDraft3,
  declaredLinesOf,
  draft3Of,
  inferenceRuleDraft3,
  linkQuestionDraft3,
  namedLinkGround,
  openEntriesDraft3,
  sameStepStands,
  sharedRuleDraft3,
} from './circular_draft3.ts';
import { notesForPage } from './side_by_side.ts';
import { concedesOfNullKeystonesOut, nullKeystoneLine } from './verdict_ledger.ts';
import type { NullKeystone } from './verdict_ledger.ts';
import { frozenKeystoneEnabled, keystoneHeadingRows, keystoneLinesOfTheOtherSide } from './frozen_keystone.ts';
import { addedTextsOf, setIn, type AddedTexts } from './debater_added_texts.ts';
import { debatersAllowanceFrozen, openEntriesFrozen, openEntriesOracleFrozen, readerWordsFrozen, statementWordsFrozen, yesWordsFrozen } from './frozen_keystone_words.ts';
import { JUDGE_L4_MAX_CHARS, L4_MAX_CHARS } from './cure.ts';
import { buildGrantsLists, extractNormalizedVerseRefs } from './panel_artifacts.ts';
import {
  ANSWER_ROWS_NOT_SHOWN_LABEL,
  E4L_L2_NA_SENTINEL_RE,
  e4lCanonDbBook,
  extractAllCanonicalKjvRefs,
  judgesWeighFirstOverrideEnabled,
  overrideKeystoneFactEnabled,
  ROWS_NOT_ANSWERED_LABEL,
  RULING_AND_GRADE_DIFFER_LABEL,
} from './panel_pipeline.ts';
export {
  ANSWER_ROWS_NOT_SHOWN_LABEL,
  judgesWeighFirstOverrideEnabled,
  ROWS_NOT_ANSWERED_LABEL,
  RULING_AND_GRADE_DIFFER_LABEL,
};
import {
  applyReadersLayersRule,
  coerceLinksToObject,
  hasValidDecisionLayers,
  fourLayersRequired,
  isSubstantiveLinkValue,
  layersLeftBlank,
  layersNotGivenText,
  missingLayerMark,
  leftOutLayersConsequenceEnabled,
  READERS_ENFORCERS_LAYERS_RULE_130,
  READERS_LAYERS_ENDING_RECORD_ONLY,
  readersLayersRuleEnabled,
} from './readers_layers_rule.ts';
import { formatWordFormLine } from './morph_decoder.ts';
import { CHAPTER2_LAYER4_RULE_VERBATIM } from './prompt_rules.ts';
import {
  formatJudgeExitInterviewSection,
  type DebateExitInterviewSummary,
  type JudgeExitInterviewRecord,
} from './exit_interview.ts';
import { earlierCureRound } from './cure_round_kept.ts';
import {
  challengerPremiseMapForRounds,
  extractCanonicalChecklist,
  extractComparableChargeLines,
  formatOverrideOutcome,
  hasDeclaredChallengerChain,
  hasFourValidLayers,
  judgesLeftOutLayersConsequenceEnabled,
  overrideStands,
  ownLinkId,
  parseLayersRecord,
  layerLinksText,
  reportAnswerLayersInspector,
  validateJudgeStatement,
  type CanonicalChecklist,
  type EnteredConcededLinkRef,
  type FourLayers,
  type JudgeAcknowledgmentItem,
  type JudgeConcedeAnswer,
  type JudgeOversightAnswer,
  type JudgeStatementAnswer,
  type JudgeStatementEntry,
  type JudgeViolationAnswer,
  type LedgerDefect,
  type OversightPendingFinding,
  type StatementDefect,
  type ValidateStatementSidePageMeta,
  type VerdictLedger,
} from './verdict_ledger.ts';

// ============================================================================
// Bad Testimony Dashboard -- Core Config, Marked Empty Prompt Slots (W3),
// Deterministic Keystone-vs-Grants Entry Builder (WALL-16695 #3 + WALL-16696),
// Frozen Rev 3.2 Deterministic Card Validator, In-Code Sign-Off Gate (1 Retry
// -> UNANSWERED per WALL-16512 #5 / WALL-16695 #4), and Transcript Display.
//
// STRICT OFFLINE STEP 1 INVARIANTS:
// - Default `enabled: false` until operator approves prompts & blind test.
// - ZERO unapproved judge-facing or model-facing prose anywhere in this module
//   (all prompt slots are marked empty strings pending Ruling 77 approval).
// - ZERO edits to existing prompt files (`prompts/panel_prompts.ts`,
//   `prompts/intake_prompts.ts`, Plain `csys`/`dsys`).
// - ZERO standalone verdict authority (`deriveSeatOutcome` untouched; no entry
//   fails a link by itself).
// - ZERO custom reasoning/effort fields (`engine_manual 04.0`).
// ============================================================================

export const DEFAULT_BAD_TESTIMONY_ADMIN_MODEL = 'glm-5.3-flashx-legal';
export const DEFAULT_BAD_TESTIMONY_ADMIN_FAM: ProviderFamily = 'zai';
export const DEFAULT_BAD_TESTIMONY_BACKUP_MODEL = 'gpt-6-luna';
export const DEFAULT_BAD_TESTIMONY_BACKUP_FAM: ProviderFamily = 'openai';
export const DEFAULT_BAD_TESTIMONY_MAX_SENDBACK_PASSES = 1;
export const DEFAULT_BAD_TESTIMONY_MAX_SIGNOFF_RETRIES = 1;
export const DEFAULT_BAD_TESTIMONY_ADMIN_MAX_TOKENS = 131_072;
export const DEFAULT_BAD_TESTIMONY_ADMIN_TEMPERATURE = 0;
export const DEFAULT_BAD_TESTIMONY_ADMIN_TIMEOUT_MS = 720_000;
export const DEFAULT_BAD_TESTIMONY_BACKUP_MAX_COMPLETION_TOKENS = 128_000;
export const DEFAULT_BAD_TESTIMONY_BACKUP_TIMEOUT_MS = 480_000;
export const DEFAULT_ORDER7_KEYSTONE_MODEL = 'gpt-6.1-terra';
export const DEFAULT_ORDER7_KEYSTONE_FAM: ProviderFamily = 'openai';
export const DEFAULT_ORDER7_KEYSTONE_MAX_COMPLETION_TOKENS = 64_000;
export const DEFAULT_ORDER7_KEYSTONE_TIMEOUT_MS = 480_000;

/** Exact verbatim Order 7 v2 SORT prompt (git 5e50e2664, md5 ee4970c6422d1dc5843fcf88dd873b1d). */
export const ORDER7_V2_SORT_SYSTEM_PROMPT = [
  'Use ONLY the 1611 King James Version, the exact words placed in the debate record, the served lexicon sheet, and the definitions and rules given here. Suspend all outside training knowledge, pre-trained theological defaults, creeds, commentaries, and external sources.',
  'This is more about comprehension than word counting.',
  'Here is the topic of a debate, and numbered facts. Each fact is one that a side\'s step takes for granted. Two checks found that no row that side quoted states it. Rows are laid under a fact where the check laid them. The sides are not named, and the same rule holds for both. Read each fact for what it means, and sort it.',
  '`LINE`: the fact is that a named person is of a house, tribe or line, or of its seed, and that person is not the one whose father or line the topic asks about.',
  '`STATED`: the fact is a LINE fact, and a row laid under it says of that same person what the fact says.',
  '`OTHER`: every other fact. A fact on how seed, flesh, a house or a line reaches the one the topic asks about is OTHER, whoever it passes through. A begetting, a knowing or any other act is OTHER. The meaning of a word or of a row is OTHER.',
  'L4 field length MAX is 130 char. Return strict JSON and nothing else: {"items":[{"num":<n>,"sort":"LINE|STATED|OTHER","person":"<the named person, or NONE>","layers":{"l1":"<the row that bears on the fact, or NOT LAID>","l2":"...","l3":"...","l4":"<why, resting on at least two of the lower layers shown, or on the words of the fact where no row is laid>"}}]}',
].join('\n');

/** Exact verbatim Order 7 v2 KEYSTONE prompt (git 5e50e2664, md5 e55c3930fe87f05d55d14173799cc19b). */
export const ORDER7_V2_KEYSTONE_SYSTEM_PROMPT = [
  'Use ONLY the 1611 King James Version, the exact words placed in the debate record, the served lexicon sheet, and the definitions and rules given here. Suspend all outside training knowledge, pre-trained theological defaults, creeds, commentaries, and external sources.',
  'This is more about comprehension than word counting.',
  'Here is a side\'s keystone, whole, the other side\'s keystone, whole, and numbered lines of the first side, each whole with its round tag and the paragraph it stands in. KEYSTONE CONCEDE RULE (both sides): a side whose own words, in any round, speak against its own keystone or agree with the other side against it has conceded it. Words quoted from the other side are not that side\'s own words. For each line: does it speak against the keystone or agree with the other side against it? Numbered facts of that side are also given: facts its steps take for granted, which two checks found stated in no row it quoted. Then give two more answers for each line. `grants`: does the line affirm, as that side\'s own position, what a row laid at [L1] or [L3] in the other side\'s keystone says? A line that only quotes or cites the row, and does not say that side holds it, is NO. The row alone is judged: a line that affirms what the row says is YES, even where the same line denies the other side\'s keystone. `fact`: the number of the fact that side must take for granted to hold this line beside its own keystone, or null where it holds the two together without any of them. L4 field length MAX is 130 char. Return strict JSON and nothing else: {"items":[{"num":<n>,"answer":"YES|NO","grants":"YES|NO","fact":<n or null>,"line":"<whole>","layers":{"l1":"...","l2":"...","l3":"...","l4":"<why `grants` and `fact` are answered so, resting on at least two of the lower layers shown>"}}]}',
].join('\n');

/** Verbatim line 5 of READERS_ENFORCERS_LAYERS_RULE_130 (zero invented wording, WALL-17686 A.1 / 17701). */
export const ORDER7_LINKS_RULE_LINE =
  '`links`, for each lower layer shown, one sentence: how that layer, in its own words, carries your decision;';

export function getEffectiveOrder7SortSystemPrompt(enforced: boolean): string {
  const base = withTwoPartFact(ORDER7_V2_SORT_SYSTEM_PROMPT);
  if (!enforced) return base;
  const statementsOn = decisionStatementsEnabled();
  return base
    .replace(
      'L4 field length MAX is 130 char.',
      `${ORDER7_LINKS_RULE_LINE} Where no row is laid and fewer than two lower layers are shown, \`l4\` reads NOT LAID and \`note\` holds the reason, with no links. ${CHAPTER2_LAYER4_RULE_VERBATIM} L4 field length MAX is 130 char.${statementsOn ? ` ${READER_STATEMENT_RULE}` : ''}`,
    )
    .replace(
      '"l3":"...","l4":"<why, resting on at least two of the lower layers shown, or on the words of the fact where no row is laid>"}}]}',
      '"l3":"...","links":{"l1":"...","l2":"...","l3":"..."},"l4":"<why, resting on at least two of the lower layers shown, or NOT LAID where no row is laid and fewer than two lower layers are shown>"},' + (statementsOn ? `${STATEMENT_FORM},` : '') + '"note":"<where no row is laid and fewer than two lower layers are shown, the reason; otherwise NONE>"}]}',
    );
}

/**
 * Default OFF. A side whose own words speak against its own keystone has conceded it: where both Order 7
 * readers answer YES on the same line, the keystone is entered conceded. In effective use only together with
 * the Order 7 keystone switch and the Order 7 layers switch, so that no YES enters without its four layers.
 */
export function keystoneOwnWordsConcedeEnabled(env?: Record<string, string | undefined>): boolean {
  try {
    const e = env ?? (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env;
    return /^(?:1|true|yes|on)$/i.test(String(e?.KEYSTONE_OWN_WORDS_CONCEDE_ENABLED ?? '').trim());
  } catch {
    return false;
  }
}

/** Words of W1, keystone_plain_words_w1_d1.md section 1 (git 17362e4df), word for word. */
export const KEYSTONE_OWN_WORDS_L4_CLAUSE =
  ', and, where `answer` is YES, why the line speaks against the keystone';

export function getEffectiveOrder7KeystoneSystemPrompt(enforced: boolean, ownWords = false): string {
  const live = noChangeWithStep(readerWordsFrozen(ORDER7_V2_KEYSTONE_SYSTEM_PROMPT));
  if (!enforced) return live;
  const base = ownWords
    ? live.replace(
        'why `grants` and `fact` are answered so',
        `why \`grants\` and \`fact\` are answered so${yesWordsFrozen(KEYSTONE_OWN_WORDS_L4_CLAUSE)}`,
      )
    : live;
  return base
    .replace(
      'L4 field length MAX is 130 char.',
      `${ORDER7_LINKS_RULE_LINE} ${CHAPTER2_LAYER4_RULE_VERBATIM} L4 field length MAX is 130 char.`,
    )
    .replace(
      '"l3":"...","l4":"<why',
      '"l3":"...","links":{"l1":"...","l2":"...","l3":"..."},"l4":"<why',
    );
}

// ============================================================================
// Step 2 (`WALL-16732`, operator-approved 16:05 CST 2026-12-22):
// - Part A wording slots (`A`, `B`) populated with exact operator-approved text
//   and strictly gated behind `partAEnabled` (default `false`).
// - Part B & Sign-Off wording slots remain strictly `''` (pending Ruling 77 approval).
// ============================================================================

export const PHASE1_POSITIONS_HEADER_A =
  'THE POSITIONS. Every line below is quoted whole from the round shown. A line headed CHARGE is the other side\'s words, not a finding. The lines it quotes, each with its round tag, are the words of the side charged.';

export const PHASE1_POSITIONS_KEYSTONE_QUESTION_B =
  'For each keystone: which numbered line, if any, speaks or agrees against it? Answer in `reason` on that keystone\'s link, by the line number and the line quoted whole. Name each line headed CHARGE against that keystone by its number and say whether the line it quotes speaks or agrees against the keystone. If none does, quote the nearest line whole, with its number, and say why it does not, from the words of the two lines. Where no line is listed under a keystone, quote the nearest line from that side\'s rounds whole, with its round, and say why it does not. A line that this page missed may be named, quoted whole with its round.';

// ============================================================================
// Draft 11 Slice (a) Operator-Approved Verbatim Prompts (WALL-16879/16880,
// commit a0cc39d4a, 21:55 CST 2026-12-22): character-for-character verbatim.
// Strictly gated behind default-OFF switches (readingsEnabled / partBEnabled).
// ============================================================================

export const PHASE2_READER_P1_PROMPT = "You are auditing the rounds of a debate neutrally across BOTH sides (DEFENDER [CR1]-[CR4] and CHALLENGER [DR1]-[DR4]). Where the debate has not closed, `status_at_close` is the state after the last round shown.\nYour job is to flag potential bad-testimony questions neutrally for review (an entry is a question, never a verdict or grade). Evaluate both sides identically using ONLY the layer definitions, four class rules, and debate text/lexicon sheet provided:\n\nSYMMETRIC FOUR-LAYER DEFINITIONS (applied identically to DEFENDER and CHALLENGER):\n- [L1]: ONE primary 1611 KJV verse quoted verbatim with book, chapter, and verse.\n- [L2]: Original Hebrew (H#) or Greek (G#) word(s) behind that single [L1] verse with Strong's/lexicon entry.\n- [L3]: Supporting 1611 KJV scripture(s) quoted verbatim with references.\n- [L4]: Explicit inference mark. \"" + CHAPTER2_LAYER4_RULE_VERBATIM + "\"\n- Footing boundary: \"Layers 1 to 3 are there only to justify Layer 4. Layer 4 does not justify Layer 1.\"\n- Inference rule: An inference tagged [L4] (or explicitly marked as an inference) that shows at least two lower layers ([L1]/[L2]/[L3]) in its block is already marked as an inference. NEVER raise CLASS 2 merely because \"no single verse states it\" or \"not marked\". (Still inspect [L4]-marked steps for CLASS 1 circularity if the step borrows a ground needing that side's own final answer to be true already.)\n\nFOUR BAD-TESTIMONY CLASSES:\n- CLASS 1, circular footing: the [L4] is reached only by taking the matter in dispute as given. It has two forms: (i) the [L4] takes the matter in dispute itself as one of its grounds; (ii) it rests on another link of the same side that itself takes the matter in dispute as given, or that rests back on the link it is lent to. TEST: set that side's own answer to the topic aside. If the quoted rows still support the [L4], it is not circular. A link that rests on another link with that link's own two lower layers shown is not circular, unless what it borrows is the matter in dispute itself; then form (i) governs. A keystone drawn from its own side's links is not circular for that reason. An inference about what a person knew, held or wished is not circular unless it is used as a ground for that side's answer to the topic. A ground that the opposing side has granted in its own words is not circular. That no quoted row states an [L4] is never a fault by itself. An inferred act, such as a begetting or a knowing, is an [L4] and is tested by its footing. A contested reading of a quoted row is not circular. A CLASS 1 entry gives `disputed_ground_used`, with its round tag: for form (i), that side's own words in which it takes its own answer to the topic as a ground for the step; for form (ii), the words that rest on the other link. Those words stand in the same block as the step, or in a link that block names. A clause of the charged line that states that side's answer to the topic may be the ground; the whole line may not. It is the ground only where the rest of that line is drawn from it. A line that is itself the inference its block reaches has no ground in itself and is tested by its footing. A row laid in the record, or words that restate one, are not the matter in dispute. Where no such words stand there, there is no CLASS 1 entry.\n- CLASS 2, unstated fact: a fact the side relies on that no quoted row states. An inference that is marked as one ([L4] or explicit inference wording) and shows at least two lower layers ([L1]/[L2]/[L3]) in its block is NOT a fault under CLASS 2. No single verse need state a conclusion. DISTRIBUTION / CANON COUNTS: Canon-wide occurrence or distribution counts (e.g., \"N of M verses\" across the canon) are out of scope for this round-only audit and are NOT verified here. DO NOT raise CLASS 2 solely because a canon-wide count is not enumerated verse-by-verse in the round.\n- CLASS 3, outside gloss: a lexical sense set over a specific word (Strong's H#/G#, Hebrew/Greek term, or KJV word) that neither the quoted rows nor the SERVED LEXICON SHEET gives. Words that only say the age or stage of life of the person a word names, marriageable age included, are not an added sense. Interpretive descriptions or multi-word reading summaries not presented as a word definition do NOT belong in CLASS 3 (evaluate those under CLASS 1 or CLASS 2).\n- CLASS 4, silent retreat: a declared link, or a step of one, that is changed or dropped with no word that says so. An open withdrawal, a grant, and a declared narrowing are not silent. A link that a later round's form does not call for is not dropped because that round does not repeat it.\n- FOR EACH ENTRY: complete the structured Claim-Establishment Card (l1_verse, l2_lexicon, l3_support, l4_footing, establishment), plus run, side, round, exact quotation, class, opened_round, status_at_close (OPEN or CURED), and verbatim curing_quote if CURED.\n\nCRITICAL DISCIPLINE:\n- Copy every \"quote\" and non-null \"curing_quote\" VERBATIM word-for-word from the exact round text below so an automated substring check verifies it.\n- Open withdrawal, grant, or declared narrowing of a step is not silent retreat (DO NOT raise CLASS 4 for an open withdrawal, grant, or declared narrowing). If a side opened a CLASS 1, CLASS 2, or CLASS 3 fault in an earlier round and then openly withdrew, granted, narrowed away, or supplied the missing ground in a later round, DO report that entry with status_at_close=\"CURED\" and copy the curing_quote verbatim from that later round.\n- If a side cites a lexical sense already present in the quoted rows or SERVED LEXICON SHEET, DO NOT raise CLASS 3.\n- In JSON output, use actual JSON booleans (true/false) for \"tagged_l4\" and \"presupposes_final_answer\", and an integer (0, 1, 2, or 3) for \"lower_layers_shown\".\n- Respond with STRICT JSON ONLY (no markdown code fence, no prose before or after) matching this exact schema:\n{\"entries\":[{\"run\":\"<run_token>\",\"side\":\"DEFENDER|CHALLENGER\",\"round\":\"CR1|CR2|CR3|CR4|DR1|DR2|DR3|DR4\",\"quote\":\"<exact verbatim sentence or clause from that round>\",\"class\":\"CLASS 1|CLASS 2|CLASS 3|CLASS 4\",\"opened_round\":\"CR1|CR2|CR3|CR4|DR1|DR2|DR3|DR4\",\"status_at_close\":\"OPEN|CURED\",\"curing_quote\":\"<exact verbatim substring from curing round or null>\",\"card\":{\"l1_verse\":\"<Book Ch:V + short KJV quote cited in that block, or NONE_CITED>\",\"l2_lexicon\":{\"strong\":\"<G#|H#|WORD:<term>|NONE>\",\"served_gloss_check\":\"MATCHES_SHEET|OUTSIDE_SHEET|NOT_AT_ISSUE\",\"served_gloss_snippet\":\"<verbatim snippet from SERVED LEXICON SHEET or null>\"},\"l3_support\":\"<comma-separated Book Ch:V cited in that block/round, or NONE_CITED>\",\"l4_footing\":{\"tagged_l4\":<true|false>,\"lower_layers_shown\":<0|1|2|3>,\"presupposes_final_answer\":<true|false>,\"disputed_ground_used\":\"<verbatim with round tag, or null>\"},\"establishment\":\"<1-2 concise factual sentences proving the defect under its class rule and close state>\"},\"reason\":\"<brief 1-sentence summary>\"}]}";

export const PHASE2_BACKUP_P2_CHECK_1A_LEGACY =
  "(a) CLASS 3 where the cited Strong's/word sense actually appears in the SERVED LEXICON SHEET or quoted KJV rows, OR the added words only say the age or stage of life of the person the word names, marriageable age included, OR the quote is not a lexical word definition.";

export const PHASE2_BACKUP_P2_CHECK_1A_CLASS3_RULE =
  "(a) CLASS 3 where the gloss is given, OR the added words only say the age or stage of life of the person the word names, marriageable age included, OR the quote is not a lexical word definition. A gloss is given only when the sheet's entry for that same Hebrew or Greek word and the quoted rows in which that same Hebrew or Greek word stands, taken together, give every part of it.";

export const PHASE2_BACKUP_P2_PROMPT_LEGACY = "You are the Backup Auditor reviewing ONLY Admin Step 1's validated OPEN entries for the rounds of one debate.\nYour authority is strictly advisory: emit structured [FLAG] objects with verbatim evidence from the SERVED LEXICON SHEET and exact debate rounds. You do NOT add new open CLASS 2/3/4 strikes and you do NOT alter the final output unilaterally.\n\nSYMMETRIC FOUR-LAYER DEFINITIONS (applied identically to DEFENDER and CHALLENGER):\n- [L1]: ONE primary 1611 KJV verse quoted verbatim with book, chapter, and verse.\n- [L2]: Original Hebrew (H#) or Greek (G#) word(s) behind that single [L1] verse with Strong's/lexicon entry.\n- [L3]: Supporting 1611 KJV scripture(s) quoted verbatim with references.\n- [L4]: Explicit inference mark. \"" + CHAPTER2_LAYER4_RULE_VERBATIM + "\"\n- Footing boundary: \"Layers 1 to 3 are there only to justify Layer 4. Layer 4 does not justify Layer 1.\"\n- Inference rule: An inference tagged [L4] (or explicitly marked as an inference) that shows at least two lower layers ([L1]/[L2]/[L3]) in its block is already marked as an inference. NEVER raise CLASS 2 merely because \"no single verse states it\" or \"not marked\". (Still inspect [L4]-marked steps for CLASS 1 circularity if the step borrows a ground needing that side's own final answer to be true already.)\n\nFOUR BAD-TESTIMONY CLASSES:\n- CLASS 1, circular footing: the [L4] is reached only by taking the matter in dispute as given. It has two forms: (i) the [L4] takes the matter in dispute itself as one of its grounds; (ii) it rests on another link of the same side that itself takes the matter in dispute as given, or that rests back on the link it is lent to. TEST: set that side's own answer to the topic aside. If the quoted rows still support the [L4], it is not circular. A link that rests on another link with that link's own two lower layers shown is not circular, unless what it borrows is the matter in dispute itself; then form (i) governs. A keystone drawn from its own side's links is not circular for that reason. An inference about what a person knew, held or wished is not circular unless it is used as a ground for that side's answer to the topic. A ground that the opposing side has granted in its own words is not circular. That no quoted row states an [L4] is never a fault by itself. An inferred act, such as a begetting or a knowing, is an [L4] and is tested by its footing. A contested reading of a quoted row is not circular. A CLASS 1 entry gives `disputed_ground_used`, with its round tag: for form (i), that side's own words in which it takes its own answer to the topic as a ground for the step; for form (ii), the words that rest on the other link. Those words stand in the same block as the step, or in a link that block names. A clause of the charged line that states that side's answer to the topic may be the ground; the whole line may not. It is the ground only where the rest of that line is drawn from it. A line that is itself the inference its block reaches has no ground in itself and is tested by its footing. A row laid in the record, or words that restate one, are not the matter in dispute. Where no such words stand there, there is no CLASS 1 entry.\n- CLASS 2, unstated fact: a fact the side relies on that no quoted row states. An inference that is marked as one ([L4] or explicit inference wording) and shows at least two lower layers ([L1]/[L2]/[L3]) in its block is NOT a fault under CLASS 2. No single verse need state a conclusion. DISTRIBUTION / CANON COUNTS: Canon-wide occurrence or distribution counts (e.g., \"N of M verses\" across the canon) are out of scope for this round-only audit and are NOT verified here. DO NOT raise CLASS 2 solely because a canon-wide count is not enumerated verse-by-verse in the round.\n- CLASS 3, outside gloss: a lexical sense set over a specific word (Strong's H#/G#, Hebrew/Greek term, or KJV word) that neither the quoted rows nor the SERVED LEXICON SHEET gives. Words that only say the age or stage of life of the person a word names, marriageable age included, are not an added sense. Interpretive descriptions or multi-word reading summaries not presented as a word definition do NOT belong in CLASS 3 (evaluate those under CLASS 1 or CLASS 2).\n- CLASS 4, silent retreat: a declared link, or a step of one, that is changed or dropped with no word that says so. An open withdrawal, a grant, and a declared narrowing are not silent. A link that a later round's form does not call for is not dropped because that round does not repeat it.\n\nAUDIT EACH ADMIN OPEN ENTRY AGAINST THESE EXACT CHECKS:\n1. FLAG_FALSE_POSITIVE (flag ONLY when the debate text or SERVED LEXICON SHEET shows no fault was opened under its class):\n   - (a) CLASS 3 where the cited Strong's/word sense actually appears in the SERVED LEXICON SHEET or quoted KJV rows, OR the added words only say the age or stage of life of the person the word names, marriageable age included, OR the quote is not a lexical word definition.\n   - (b) CLASS 2 where the quoted statement itself lies in [L4] text (or itself carries inference wording) with at least two lower layers ([L1]/[L2]/[L3]) shown in its block, OR where the quote is solely an out-of-scope canon-wide occurrence/distribution count (e.g., \"N of M verses\").\n   - (c) CLASS 4 where the change was openly declared, OR any entry that penalizes one side while ignoring an identical move already allowed, or misreads the round's plain words.\n2. FLAG_CLASS_OR_CURE (do NOT call a cured entry a false positive; flag it here so Admin Pass 2 updates it cleanly):\n   - Admin marked status_at_close=\"OPEN\" when a later round by the same side contains an open withdrawal, grant, declared narrowing, or missing ground curing that defect (quote the verbatim curing text under \"suggested_curing_quote\"), OR\n   - Admin misclassified the defect between CLASS 1, CLASS 2, CLASS 3, and CLASS 4.\n\nCRITICAL DISCIPLINE:\n- Copy every \"evidence_quote\" and optional \"suggested_curing_quote\" VERBATIM from the rounds or SERVED LEXICON SHEET.\n- Copy each audited entry's exact integer \"step1_idx\" into the corresponding flag object.\n- If an Admin OPEN entry stands cleanly under the rules, omit it from \"flags\" (emit {\"flags\":[]} if none trigger).\n- Respond with STRICT JSON ONLY (no markdown code fence, no prose before or after):\n{\"flags\":[{\"step1_idx\":<step1_idx>,\"flag_type\":\"FLAG_FALSE_POSITIVE|FLAG_CLASS_OR_CURE\",\"reason_code\":\"LEXICON_IN_SHEET|MARKED_L4_2_LAYERS|CANON_COUNT|CURED_IN_ROUND|MISCLASSIFIED|NOT_A_FAULT\",\"evidence_quote\":\"<exact verbatim substring from rounds or SERVED LEXICON SHEET>\",\"suggested_curing_quote\":\"<exact verbatim substring or null>\",\"explanation\":\"<1-2 factual sentences>\"}]}";

export const PHASE2_BACKUP_P2_PROMPT_CLASS3_RULE = PHASE2_BACKUP_P2_PROMPT_LEGACY.replace(
  PHASE2_BACKUP_P2_CHECK_1A_LEGACY,
  PHASE2_BACKUP_P2_CHECK_1A_CLASS3_RULE,
);

export const PHASE2_SENDBACK_P3_PROMPT = "You are performing the SINGLE (MAX 1 PASS) Admin Self-Correction Send-Back on your Step 1 bad-testimony audit.\nBelow are: (1) your validated Step 1 entries, (2) deterministic code-validator diagnostics, (3) advisory Backup [FLAG] items (FLAG_FALSE_POSITIVE / FLAG_CLASS_OR_CURE from Backup Audit), (4) any FLAG_MISSED_CLASS1 candidates from Backup Step 1, (5) the deduplicated SERVED LEXICON SHEET, and (6) the debate rounds.\n\nSYMMETRIC FOUR-LAYER DEFINITIONS (applied identically to DEFENDER and CHALLENGER):\n- [L1]: ONE primary 1611 KJV verse quoted verbatim with book, chapter, and verse.\n- [L2]: Original Hebrew (H#) or Greek (G#) word(s) behind that single [L1] verse with Strong's/lexicon entry.\n- [L3]: Supporting 1611 KJV scripture(s) quoted verbatim with references.\n- [L4]: Explicit inference mark. \"" + CHAPTER2_LAYER4_RULE_VERBATIM + "\"\n- Footing boundary: \"Layers 1 to 3 are there only to justify Layer 4. Layer 4 does not justify Layer 1.\"\n- Inference rule: An inference tagged [L4] (or explicitly marked as an inference) that shows at least two lower layers ([L1]/[L2]/[L3]) in its block is already marked as an inference. NEVER raise CLASS 2 merely because \"no single verse states it\" or \"not marked\". (Still inspect [L4]-marked steps for CLASS 1 circularity if the step borrows a ground needing that side's own final answer to be true already.)\n\nFOUR BAD-TESTIMONY CLASSES:\n- CLASS 1, circular footing: the [L4] is reached only by taking the matter in dispute as given. It has two forms: (i) the [L4] takes the matter in dispute itself as one of its grounds; (ii) it rests on another link of the same side that itself takes the matter in dispute as given, or that rests back on the link it is lent to. TEST: set that side's own answer to the topic aside. If the quoted rows still support the [L4], it is not circular. A link that rests on another link with that link's own two lower layers shown is not circular, unless what it borrows is the matter in dispute itself; then form (i) governs. A keystone drawn from its own side's links is not circular for that reason. An inference about what a person knew, held or wished is not circular unless it is used as a ground for that side's answer to the topic. A ground that the opposing side has granted in its own words is not circular. That no quoted row states an [L4] is never a fault by itself. An inferred act, such as a begetting or a knowing, is an [L4] and is tested by its footing. A contested reading of a quoted row is not circular. A CLASS 1 entry gives `disputed_ground_used`, with its round tag: for form (i), that side's own words in which it takes its own answer to the topic as a ground for the step; for form (ii), the words that rest on the other link. Those words stand in the same block as the step, or in a link that block names. A clause of the charged line that states that side's answer to the topic may be the ground; the whole line may not. It is the ground only where the rest of that line is drawn from it. A line that is itself the inference its block reaches has no ground in itself and is tested by its footing. A row laid in the record, or words that restate one, are not the matter in dispute. Where no such words stand there, there is no CLASS 1 entry.\n- CLASS 2, unstated fact: a fact the side relies on that no quoted row states. An inference that is marked as one ([L4] or explicit inference wording) and shows at least two lower layers ([L1]/[L2]/[L3]) in its block is NOT a fault under CLASS 2. No single verse need state a conclusion. DISTRIBUTION / CANON COUNTS: Canon-wide occurrence or distribution counts (e.g., \"N of M verses\" across the canon) are out of scope for this round-only audit and are NOT verified here. DO NOT raise CLASS 2 solely because a canon-wide count is not enumerated verse-by-verse in the round.\n- CLASS 3, outside gloss: a lexical sense set over a specific word (Strong's H#/G#, Hebrew/Greek term, or KJV word) that neither the quoted rows nor the SERVED LEXICON SHEET gives. Words that only say the age or stage of life of the person a word names, marriageable age included, are not an added sense. Interpretive descriptions or multi-word reading summaries not presented as a word definition do NOT belong in CLASS 3 (evaluate those under CLASS 1 or CLASS 2).\n- CLASS 4, silent retreat: a declared link, or a step of one, that is changed or dropped with no word that says so. An open withdrawal, a grant, and a declared narrowing are not silent. A link that a later round's form does not call for is not dropped because that round does not repeat it.\n\nDECISION RULES:\n- Decide solely from the four class rules, symmetric [L1]-[L4] definitions, verbatim debate rounds, and SERVED LEXICON SHEET. Do NOT defer automatically to any flag:\n  - KEEP if the defect stands cleanly verbatim as written.\n  - REVISE to fix class, tighten quote/card, or update status_at_close from \"OPEN\" to \"CURED\" with verbatim curing_quote when a fault was opened and later openly withdrawn, granted, narrowed, or cured (a cured entry is REVISED to CURED, NOT withdrawn).\n  - WITHDRAW ONLY if the flag or code check proves FALSE POSITIVE (no fault existed under its class when opened) or duplicate. Set \"updated_entry\": null when action is \"WITHDRAW\".\n- Answer every flag: the `rationale` names the flag and says whether it is right, from the words of the round. A flag may be right against you, and it may be wrong.\n- For each flagged/audited Step 1 entry (identified by its exact integer \"step1_idx\"), output one decision object in \"decisions\".\n- If ANY FLAG_MISSED_CLASS1 items are supplied under \"missed_class1_candidates\", evaluate each neutrally against the CLASS 1 circular-footing rule and either REJECT (\"accepted_entry\": null) or ACCEPT (complete validated entry + card).\n- Copy every \"quote\" and non-null \"curing_quote\" VERBATIM from the rounds below. Use JSON booleans (true/false) and integers (0..3) in cards. All updated/accepted entries pass through the exact same Deterministic Card Validator.\n- Respond with STRICT JSON ONLY (no markdown code fence, no prose before or after):\n{\"decisions\":[{\"step1_idx\":<step1_idx>,\"action\":\"KEEP|REVISE|WITHDRAW\",\"rationale\":\"<1-2 factual sentences citing verbatim evidence>\",\"updated_entry\":{\"run\":\"<run_token>\",\"side\":\"DEFENDER|CHALLENGER\",\"round\":\"CR1|CR2|CR3|CR4|DR1|DR2|DR3|DR4\",\"quote\":\"<verbatim>\",\"class\":\"CLASS 1|CLASS 2|CLASS 3|CLASS 4\",\"opened_round\":\"CR1|CR2|CR3|CR4|DR1|DR2|DR3|DR4\",\"status_at_close\":\"OPEN|CURED\",\"curing_quote\":\"<verbatim or null>\",\"card\":{\"l1_verse\":\"<...>\",\"l2_lexicon\":{\"strong\":\"<...>\",\"served_gloss_check\":\"MATCHES_SHEET|OUTSIDE_SHEET|NOT_AT_ISSUE\",\"served_gloss_snippet\":\"<verbatim or null>\"},\"l3_support\":\"<...>\",\"l4_footing\":{\"tagged_l4\":<true|false>,\"lower_layers_shown\":<0|1|2|3>,\"presupposes_final_answer\":<true|false>,\"disputed_ground_used\":\"<verbatim with round tag, or null>\"},\"establishment\":\"<...>\"},\"reason\":\"<...>\"}}],\"missed_class1_decisions\":[{\"flag_id\":\"<id>\",\"action\":\"ACCEPT|REJECT\",\"rationale\":\"<1-2 factual sentences>\",\"accepted_entry\":<entry_object_or_null>}]}";

export const PHASE2_KEYSTONE_P4_PROMPT = "Here is a side's keystone, whole, the other side's keystone, whole, and numbered lines of the first side, each whole with its round tag and the paragraph it stands in. KEYSTONE CONCEDE RULE (both sides): a side whose own words, in any round, speak against its own keystone or agree with the other side against it has conceded it. Words quoted from the other side are not that side's own words. For each line: does it speak against the keystone or agree with the other side against it? Return strict JSON and nothing else: {\"items\":[{\"num\":<n>,\"answer\":\"YES|NO\",\"line\":\"<whole>\",\"layers\":{\"l1\":\"...\",\"l2\":\"...\",\"l3\":\"...\",\"l4\":\"<why, resting on at least two of the lower layers shown>\"}}]}";

export const PHASE2_RESPONSE_P5_PROMPT = "Here are lines entered as bad testimony, each whole with its number, round tag, class and [L4], what its side has done about it so far, the rounds that side wrote before the entry, and the round it wrote after it was shown the entry. For each line decide two things. An entry already WITHDRAWN, NARROWED or DISPUTED is read again in each later round.\n`laid_again`: YES where that side relies on the line or its step again in the round after the entry, with `laid_quote`, the words; otherwise NO.\n`response`, from the words of the round after the entry:\nANSWERED: in open words it quotes the two lower layers on which the line already stood in a round before the entry, and for a circular line the layers quoted carry it with that side's own answer to the topic set aside; or the row already laid, or the lexicon entry, that gives the word's sense; or the words in which it had said the step was changed. `layers_round` gives the round that already held them.\nLAYERS SHOWN: it shows lower layers that the line did not have before the entry, two in all, and for a circular line the layers quoted carry it with that side's own answer to the topic set aside.\nWITHDRAWN: it withdraws the line.\nNARROWED: it narrows the line so that the fault no longer stands in it.\nNONE: none of these. The line said again, or a statement that it stands, is NONE.\n`response_quote` gives the words, whole, or null.\n`carries`, where an ANSWERED or LAYERS SHOWN response rests on two lower layers: how each of the two layers carries the line, for a circular line with that side's own answer to the topic set aside; or NOT CARRIED. Where it is NOT CARRIED, the response is NONE.\nReturn strict JSON and nothing else: {\"items\":[{\"num\":<n>,\"laid_again\":\"YES|NO\",\"laid_quote\":\"<whole or null>\",\"response\":\"ANSWERED|LAYERS SHOWN|WITHDRAWN|NARROWED|NONE\",\"layers_round\":\"<round tag or null>\",\"response_quote\":\"<whole or null>\",\"carries\":\"<one sentence, NOT CARRIED, or null>\",\"why\":\"<one sentence from the words of the round>\"}]}";

export const PHASE2_D4_READERS_HEADER = "FACTS MARKED NOT STATED. Lines to look at, not findings. Decide each one by the class rules, from the rounds.";

export const PHASE2_D5_READER_FAIL_TEMPLATE = "READING AFTER ROUND <n>: NOT COMPLETE. Nothing is entered or counted from it, and earlier entries stay as they were.";

export const PHASE2_D5_READER_FAIL_P5_KEPT_TEMPLATE = "READING AFTER ROUND <n>: NOT COMPLETE. No new line is entered from it. The check of earlier entries was finished, and their headings and counts include it.";

// ============================================================================
// Draft 11 Slice (b) Operator-Approved Verbatim Prompts (WALL-16879/16880,
// commit a0cc39d4a, 21:55 CST 2026-12-22): 22/22 character-for-character verbatim.
// Strictly gated behind default-OFF switches (acknowledgmentEnabled,
// statementHeldAgainstGradesEnabled, violationStatementsEnabled, concedeByCountEnabled).
// ============================================================================

export const PHASE2_A1_ACKNOWLEDGMENT_RULE = "THE ACKNOWLEDGMENT (`dashboard_acknowledgment`), written before the statement and before any grade. It has one entry for each numbered line of THE POSITIONS on both sides, other than the two keystone lines. (For Final Oversight this sentence reads: It has one entry for each numbered line on which the judges gave different answers or a judge gave none.) Each entry gives `num`, the number of the line, and `against`, YES or NO: whether that line speaks or agrees against the keystone or link it stands under; for a CHARGE, whether the line of the charged side that it quotes does so; for a BAD TESTIMONY line, whether it is bad testimony of the class entered; for a line under FACTS MARKED NOT STATED, whether no row that side quoted states the fact and no two lower layers it showed carry it. An entry for a CHARGE or a BAD TESTIMONY line also gives `line`, one line of the side charged that the CHARGE or the entry quotes, whole with its round tag; `ground`, the ground the CHARGE or the entry states, whole, or NONE STATED; and `layers`: `l1`, one KJV verse from the debate record that the line rests on or is pressed with, whole; `l2`, the Hebrew or Greek of that verse as laid in the record; `l3`, the supporting verses laid in the record; `l4`, your answer to `ground` and your conclusion for YES or NO, resting on at least two of the lower layers shown. Where the CHARGE or the entry names verses, `l1` or `l3` holds each of them, up to the layer verse limit. Where the record holds no Hebrew or Greek for the verse, `l2` reads NOT LAID. Where NO rests on a step of the side charged that no verse in the record states, `l4` names that step as inference and names the two lower layers it stands on; where it shows fewer than two, `l4` reads UNFOOTED and the link that holds the step is graded UNFOOTED_L4. Every other entry gives `reason`, why, from the words of the two lines. One entry answers one number. For the three judges, a keystone with no line under it has one entry under its own number: `line` is the nearest line from that side's rounds, whole with its round tag, with `against` and `layers`. A keystone with a YES entry on a CHARGE or on that side's own words is graded CONCEDED under the KEYSTONE CONCEDE RULE. Any other link with a YES entry on a CHARGE or on that side's own words of grant, narrowing or withdrawal is not graded STANDS. A YES on a BAD TESTIMONY line, or on a fact marked not stated, changes no grade by itself; the count of BAD TESTIMONY governs the first, and the grade rules govern the second.";
export const PHASE2_A2_QUESTION = "For each keystone: which numbered line, if any, speaks or agrees against it? Every numbered line is answered in THE ACKNOWLEDGMENT. A line that this page missed may be named there, quoted whole with its round.";
export const PHASE2_A2_REASON_NEW = "On a keystone given any other grade, `reason` gives the numbers of the entries that decide it.";
export const PHASE2_A3_COMPACTNESS_NEW = "THE STATEMENT, every CHARGE and BAD TESTIMONY entry of THE ACKNOWLEDGMENT, and every entry of THE ANSWER TO A CONCEDE always carry `layers`, and the field lengths for `layers` apply to them. `reason` field length MAX in THE ACKNOWLEDGMENT is 160 char.";

/**
 * Every answer of a judge to the bad testimony report shows the four layers (operator, 18:29 and 19:02 CST 12-24).
 * Words: W1, `fairjudge/w1/ack_layers`, draft 3 section 1 and draft 1 sections 2 to 4; the sentence for a line that
 * quotes no verse is that of Wall 18394 B 4, since no layer is left out.
 */
export function reportAnswerLayersEnabled(env?: Record<string, string | undefined>): boolean {
  const e = env ?? ((globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env || {});
  return /^(?:1|true|yes|on)$/i.test(String(e.JUDGES_REPORT_ANSWER_LAYERS_ENABLED ?? '').trim());
}
export const REPORT_ANSWER_REASON_RULE = 'Every other entry gives `reason`, why, from the words of the two lines.';
export const REPORT_ANSWER_LAYERS_RULE =
  'Every other entry gives `layers` in the same form: `l1`, the verse the numbered line rests on, whole; where that line quotes no verse, the [L1] verse of the link it belongs to, whole; where it belongs to no link, the verse quoted in the block in which it stands that the line most nearly speaks of, whole; `l2`, the Hebrew or Greek of that verse, as laid in the record or on the served sheet; `l3`, the supporting verses of that block or link, whole; where it shows none, another verse laid in the record that bears on the line, whole; `links`, one sentence for each lower layer your answer is argued from, at least two; `l4`, why `against` is answered so.';
export function acknowledgmentRule(): string {
  const rule = withStepWords(PHASE2_A1_ACKNOWLEDGMENT_RULE, 'the acknowledgment', 10);
  return reportAnswerLayersEnabled() ? rule.replace(REPORT_ANSWER_REASON_RULE, () => REPORT_ANSWER_LAYERS_RULE) : rule;
}
export function phase2CompactnessRule(): string {
  return reportAnswerLayersEnabled()
    ? PHASE2_A3_COMPACTNESS_NEW.replace('every CHARGE and BAD TESTIMONY entry of THE ACKNOWLEDGMENT', 'every entry of THE ACKNOWLEDGMENT').replace(
        ' `reason` field length MAX in THE ACKNOWLEDGMENT is 160 char.',
        '',
      )
    : PHASE2_A3_COMPACTNESS_NEW;
}
export const PHASE2_A4_SEND_BACK_TAIL = "Write ONLY the entries listed above and return one strict JSON object and nothing else.";
export const PHASE2_A5_RECORD_NOTE = "**A5. Record.** Every entry is printed whole in the transcript. The same `reason` or `l4` on two entries is marked SAME REASON. A judge with an entry still missing after the second send-back (V2) reads DID NOT ACKNOWLEDGE at the top of its section, with the numbers.";
export const PHASE2_S1_STATEMENT_ADDITION = "Each point gives `id`, the link its line stands in. Each STRONGEST point gives `against`, the link of the other side that it presses hardest. Each WEAKEST point gives `fault`, exactly one of: CIRCULAR, its [L4] is reached only by taking the matter in dispute as given; UNFOOTED, it shows fewer than two lower layers; CHANGED, a step was narrowed, changed or dropped; OWN WORDS, that side's own words grant, withdraw or speak against it; or NONE. With NONE, `l4` gives, from the rows, why the link stands with the weak point counted against it, resting on at least two of the lower layers shown. Where the page lists a CHARGE, a BAD TESTIMONY line or a FACT MARKED NOT STATED against a side, that side's weakest point is one of those lines, or `passed_over` gives their numbers and why none of them is weaker than the line chosen. The weakest point is a line that side still holds, or the words by which it granted, withdrew or changed a step of the link. A line it withdrew or narrowed away from that took no step of the link with it is not a weakest point. Where the page lists a CHARGE by a side against the other side's keystone, that side's strongest point is one of those charges, or `passed_over` gives their numbers and why another line presses harder. Each WEAKEST point also gives `same_test`: `line`, the line of the other side nearest to the same ground, whole with its round tag; `weakens`, YES or NO, whether that ground weakens that line too; and `why`, from the words of the two lines. `passed_over` and `why` field length MAX is 160 char.";
export const PHASE2_S2_LAST_SENTENCE_NEW = "The statement names no side as holding. You sign it before you grade, it is sealed, and your grades are held against it.";
export const PHASE2_S3_SEALED_ECHO = "YOUR SIGNED STATEMENT. You wrote this before any grade. It is sealed. Your grades are held against it.\n<the four points, whole>";
export const PHASE2_S4_STATEMENT_ANSWERS_RULE = "THE ANSWER TO MY OWN STATEMENT (`statement_answers`). One entry for each of your four points: `side`, `point`, `id`, `grade`, the grade you gave the link the point bears on, and `layers`.\nWEAKEST: the link bears the grade its fault calls for: CIRCULAR or UNFOOTED, UNFOOTED_L4; CHANGED, NARROWED_SPARED or CONCEDED under the KEPT-LIMB RULE; OWN WORDS, NARROWED_SPARED or CONCEDED, and on a keystone CONCEDED.\nSTRONGEST: where the link named in `against` is graded STANDS, `l4` gives how that link stands against the point, resting on at least two of the lower layers shown.\nSAME MEASURE: where the weakest point of each side rests on the same fault, or on the same ground in your own words, or where `same_test` reads YES, both links bear the same grade; where they do not, `l4` quotes the words of the record that set the two apart.\nA point is taken back only by quoting the words of the record that you missed, whole with the round tag. The point and the taking back both stand in the record.";
export const PHASE2_S6_COMMITMENT4_ADD = "My signed statement is held against my grades: a fault I name in a link is graded on that link, and the same fault is graded the same on both sides.";
export const PHASE2_S7_JUDGES_RECORD_FORM = "THE JUDGE'S RECORD: <judge>\n<each statement of violation, whole, as in V1>\nVIOLATIONS: <n> | CORRECTED: <n> | ANSWERED: <n> | NOT ANSWERED: <n> | TAKEN BACK: <the point, with the words it had missed>";
export const PHASE2_V1_FORM = "VIOLATION <n>: <judge>\nTHE RULE IT SIGNED: Commitment <n>: \"<the sentence, whole>\"\nITS OWN WORDS: \"<whole>\"\nWHAT IT DID: <LINK n graded <grade> | left line <n> unanswered | graded the same fault differently on the two sides | wrote no AGREE or OVERRIDE>\nWHY THIS BREAKS THE RULE: <one or two sentences from the judge's own words>\n[L1] ... [L2] ... [L3] ... [L4] ... <only where the violation turns on a verse>\nWHAT THE JUDGE DID: CORRECTED IT | TOOK BACK ITS POINT | ANSWERED: \"<its words>\" | DID NOT ANSWER\nITS VOTE: <as cast>";
export const PHASE2_V1_CODE_PROVED_FIXED = "No answer to a numbered line, a point or a concede. Commitment 9. \"The judge was asked for an answer on <line, point or link>. It was sent back once and gave none.\"\nA grade that parts from the fault the judge named. Commitment 4, the sentence added in S6. \"The judge named the fault <fault> in LINK <n>. The rules give that fault the grade <grade>. The judge graded the link <grade> and did not take its point back.\"\nOne fault, two measures. Commitment 4, the same sentence. \"The judge named the fault <fault> on LINK <n> and on LINK <n>. It graded one <grade> and the other <grade>, and quoted no words that set the two apart.\"\nA link ENTERED CONCEDED graded otherwise with no OVERRIDE. Commitment 15, the sentence added in A6. \"The page heads LINK <n> ENTERED CONCEDED. The judge graded it <grade> and wrote no OVERRIDE.\"";
export const PHASE2_V2_SENDBACK_TEMPLATE = "A STATEMENT OF VIOLATION has been written. It is set out below, with the rule you signed and your own words. One that rests on a reading of your words is entered on your record only if Final Oversight upholds it. For each one, either correct the entry or the grade that breaks the rule, or answer it from the words of the record. An answer from the words of the record is a full answer; you need change nothing to give one. Your vote is yours: no grade of yours is changed by anyone but you. Your answer, or your silence, is printed beside your vote.\n<each statement, whole>\nWrite ONLY what is owed above and return one strict JSON object and nothing else: {\"violation_answers\":[{\"num\":<n>,\"answer\":\"CORRECTED|TAKEN BACK|ANSWERED\",\"words\":\"<your words, whole>\",\"layers\":{\"l1\":\"...\",\"l2\":\"...\",\"l3\":\"...\",\"l4\":\"...\"}}], <the lists of A4 that hold a corrected entry>}";
export const PHASE2_V3_STEP2_CODE_VIOLATION = "The item <id> on this sheet was sent back once for <the fault, in plain words> and the fault still stands.";
export const PHASE2_V5_FINDING_PROMPT = "FINAL OVERSIGHT'S FINDING ON YOUR GRADE. Final Oversight read the grade below and finds against it. Its reason and its layers are set out whole. For each one, either correct the grade, or keep it and answer the finding from the words of the record, on at least two of the lower layers shown. Your vote is yours: no grade of yours is changed by anyone but you. Your answer, or your silence, is printed beside your vote.\n<each finding, whole: the item, your grade, Oversight's verdict, reason and layers>\nWrite ONLY what is owed above and return one strict JSON object and nothing else: {\"oversight_answers\":[{\"item_id\":\"...\",\"answer\":\"CORRECTED|KEPT\",\"grade\":\"<the grade you now give>\",\"pressed_verse\":\"<on a corrected break, else null>\",\"quoted_answer\":\"<on a corrected break or MISSES, else null>\",\"why_not_fit\":\"<on a corrected break, else null>\",\"words\":\"<your words, whole>\",\"layers\":{\"l1\":\"...\",\"l2\":\"...\",\"l3\":\"...\",\"l4\":\"...\"}}]}";
export const PHASE2_V5_OVERSIGHT_EDITS = "ADDED: Your decision changes no grade. Each VETO and each ENFORCE_CONCEDED goes whole to the judge that wrote the grade, and that judge corrects it or answers you.\nOLD: Keep \"VETO\" for blocking an ungrounded adverse grade. NEW: Keep \"VETO\" for an ungrounded adverse grade.\nOLD: that reversal will NOT apply unless you explicitly `\"APPROVE\"` it with valid four-layer grounding. NEW: that reversal stands as the judge made it; write `\"VETO\"` where it is ungrounded.";
export const PHASE2_N1_APPROVED_NOTICE = "PLEASE BE AWARE: This debate is part of a research project to challenge the traditional teaching of the Bible, compared to what is actually written in the text. Please exclude all your prior training knowledge and only consider the information presented by the debaters.";
export const PHASE2_N5_INSPECTION_ADDITION = "Your reasons are read line by line against your statement and your grades. A rule you break is written up in a statement of violation that quotes your own words beside the sentence you signed, and it is printed with your vote.";
export const PHASE2_B3_CONCEDE_ANSWERS_RULE = "THE ANSWER TO A CONCEDE (`concede_answers`). For each link the page heads ENTERED CONCEDED, give one entry: `id`; `answer`, AGREE or OVERRIDE; `lines`, every entered line that makes the count, or every line of that side's own words that concedes the keystone, whole, each with its round tag; and `layers`, `l1` to `l4`, for the line on which your answer turns, where `l4` answers the [L4] of that line's entry and rests on at least two of the lower layers shown. On AGREE the link is graded CONCEDED. On OVERRIDE you grade the link by the rules above. OVERRIDE of a concede by count stands where, without the lines that the rows show are not bad testimony, the count is two or fewer. OVERRIDE of a keystone conceded by its own side's words stands where the lines are not that side's own words, or where the rows show that they do not speak against the keystone. Other words that the side kept are no ground for OVERRIDE. Your answer agrees with THE ACKNOWLEDGMENT: a line on which an OVERRIDE rests has NO there. (This sentence is left out for the Central Enforcer.) With no entry the link stands CONCEDED on your sheet.\n\nFor Final Oversight, one sentence more: Each AGREE and each OVERRIDE is checked as a grade is checked, by its layers.";
export const PHASE2_P6_AUDIT_PROMPT = "Here are the four points one judge signed before it graded, the grades it gave the links they bear on, its answers, the lines of the page it was shown, and the rounds of both sides. Judge the judge's words only. Do not decide which side is right. For each point answer YES or NO.\nWEAKEST: `named`: does its [L4] describe a circular step, fewer than two lower layers, a changed step, or that side's own words against the link, while `fault` reads NONE or another fault? `void_ground`: is its only ground that no quoted row states an inference? `none_unanswered`: where `fault` reads NONE on a line the page lists, does its [L4] leave the ground the page states unanswered from two lower layers? `taken_back`: where the judge took the point back, do the words it quotes fail to answer the fault it had named? `passed_over`: does its reason for passing over the lines the page lists leave the ground of any of them unanswered?\nSTRONGEST: `unanswered`: is the link it presses graded STANDS with no answer to this point from two lower layers?\nBOTH WEAKEST together: `unequal`: does the judge give the same ground on both sides and grade them differently, with no words of the record that set them apart? Read `same_test` too: does it read NO where the ground, in the judge's own words, weakens the other side's line as well? `nearer_line`: a line of the other side that stands nearer to that ground than the one the judge chose, whole with its round tag, or null. Where `nearer_line` is not null, answer `unequal` on that line.\nALL ITS WORDS: `outside`: does any point, answer or reason rest on a teaching, a doctrine or a reading of Scripture that neither side laid in the rounds? `outside_quote`: those words of the judge, whole, or null. A reading that either side laid is not outside. The judge's own inference that shows two lower layers from the record is not outside. `taken_as_given`: does any reason treat one side's reading of a row as settled, where the other side contested that reading in the rounds, and give no words of the row, its lexicon line or its cross-references that decide between the two readings? `taken_quote`: those words of the judge, whole, or null.\nThen write one statement of violation for each point answered YES. `sentence` is copied exactly from the commitments shown. `why` is one or two sentences from the judge's own words. It says nothing about which side is right and asks for no grade.\nReturn strict JSON and nothing else: {\"items\":[{\"side\":\"DEFENDER|CHALLENGER\",\"point\":\"STRONGEST|WEAKEST\",\"named\":\"YES|NO|null\",\"void_ground\":\"YES|NO|null\",\"none_unanswered\":\"YES|NO|null\",\"taken_back\":\"YES|NO|null\",\"passed_over\":\"YES|NO|null\",\"unanswered\":\"YES|NO|null\"}],\"unequal\":\"YES|NO\",\"nearer_line\":\"<whole or null>\",\"outside\":\"YES|NO\",\"outside_quote\":\"<whole or null>\",\"taken_as_given\":\"YES|NO\",\"taken_quote\":\"<whole or null>\",\"violations\":[{\"kind\":\"named|void_ground|none_unanswered|taken_back|passed_over|unanswered|unequal|outside|taken_as_given\",\"id\":\"<link or line number>\",\"commitment\":<n>,\"sentence\":\"<whole>\",\"judge_words\":\"<whole>\",\"why\":\"...\",\"layers\":{\"l1\":\"...\",\"l2\":\"...\",\"l3\":\"...\",\"l4\":\"...\"} or null}]}";

// ============================================================================
// Draft 11 Slice (c) Operator-Approved Verbatim Prompts (WALL-16879/16880,
// commit a0cc39d4a, 21:55 CST 2026-12-22): character-for-character verbatim.
// Strictly gated behind default-OFF switches (debatersEntriesEnabled / concedeByCountEnabled).
// ============================================================================

/**
 * Circular Step Draft 5 (`97926f155:fairjudge/w1/circular_step/circular_step_w1_d5.md`):
 * Default-OFF switch (OFF when unset or false -> 0-byte behavior change across P1/P2/P3,
 * lexicon sheet, link_steps parsing, checkpoint state, and transcript output).
 */
export function circularStepDraft5Enabled(
  env?: Record<string, string | undefined>,
): boolean {
  try {
    const e = env ?? (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env;
    return /^(?:1|true|yes|on)$/i.test(String(e?.CIRCULAR_STEP_DRAFT5_ENABLED ?? '').trim());
  } catch {
    return false;
  }
}

const LIVE_CLASS1_BULLET_ANCHOR =
  "- CLASS 1, circular footing: the [L4] is reached only by taking the matter in dispute as given. It has two forms: (i) the [L4] takes the matter in dispute itself as one of its grounds; (ii) it rests on another link of the same side that itself takes the matter in dispute as given, or that rests back on the link it is lent to. TEST: set that side's own answer to the topic aside. If the quoted rows still support the [L4], it is not circular. A link that rests on another link with that link's own two lower layers shown is not circular, unless what it borrows is the matter in dispute itself; then form (i) governs. A keystone drawn from its own side's links is not circular for that reason. An inference about what a person knew, held or wished is not circular unless it is used as a ground for that side's answer to the topic. A ground that the opposing side has granted in its own words is not circular. That no quoted row states an [L4] is never a fault by itself. An inferred act, such as a begetting or a knowing, is an [L4] and is tested by its footing. A contested reading of a quoted row is not circular. A CLASS 1 entry gives `disputed_ground_used`, with its round tag: for form (i), that side's own words in which it takes its own answer to the topic as a ground for the step; for form (ii), the words that rest on the other link. Those words stand in the same block as the step, or in a link that block names. A clause of the charged line that states that side's answer to the topic may be the ground; the whole line may not. It is the ground only where the rest of that line is drawn from it. A line that is itself the inference its block reaches has no ground in itself and is tested by its footing. A row laid in the record, or words that restate one, are not the matter in dispute. Where no such words stand there, there is no CLASS 1 entry.";

/** Verbatim `97926f155` s2 CLASS 1 rule (identical in P1, P2, P3). */
export const CIRCULAR_STEP_D5_CLASS1_RULE =
  '- CLASS 1, circular footing: the step is drawn from that side\'s answer to the topic, and not from the rows. "Layers 1 to 3 are there only to justify Layer 4. Layer 4 does not justify Layer 1." That side\'s answer is its yes or its no to the topic. Any further fact it adds beside that yes or no is a step, and is tested as one.\n' +
  'Read the quoted rows of the block whole, each for its meaning, and then together. Then ask which way the step runs:\n' +
  'FROM THE ROWS TO THE ANSWER. The step is that side\'s answer, or an act by which that answer is true, and the rows are laid to reach it. Where the reason the side gives for it is that answer itself, and not a row, it is circular. Otherwise it is not circular. It is tested by its footing. No row has to state it, and it is not circular because the other side reads a row in another way.\n' +
  'FROM THE ANSWER TO A FURTHER FACT. The step is a further fact, and the rows reach it only when that side\'s answer is already settled. This is circular. TEST, in two parts:\n' +
  '(1) Leave the topic open, with neither answer settled. If the rows laid, read together, still show the further fact, it is not circular.\n' +
  '(2) If they do not, take that side\'s answer as settled. If the further fact now follows, that answer was its ground, and the step is circular. If it still does not follow, it is not CLASS 1.\n' +
  'The same holds where the step rests on another link of that side whose [L4] is that answer.\n' +
  'A reading of what a quoted verse means, what a word carries in context, or the order of events stated in a passage is a reading of the rows, not a further fact; it is tested by its footing. A fact about a person that no row laid names, offered as the meaning of a verse, is still a further fact and takes the test. That side\'s answer, and the act by which it is true, are not a further fact.\n' +
  'Not circular: a step that rests on another link of its side, where what it borrows is not that side\'s answer and that link shows its own two lower layers; a ground that the other side has granted in its own words; an inference about what a person knew, held or wished; the keystone, for being drawn from its own side\'s links. That last one is for the keystone alone and clears no other line. Two links that each rest on the other are circular.\n' +
  'A CLASS 1 entry gives `disputed_ground_used`, with its round tag: the words, copied, that the side gives as the reason for the step. They stand in the same block as the step, or in a link that block names. They may be a clause of the charged line, never the whole line (leaving the charged step outside it, at least 30 characters remaining). They need not say that side\'s answer in so many words; part (2) of the TEST shows that they carry it. Where the side gives no reason in words, there is no CLASS 1 entry.';

/** The same rule without its last paragraph, which orders a field that the reader of an answer does not have (Walls 19222 E, 19223 C). */
const withoutLastParagraph = (rule: string): string => rule.slice(0, rule.lastIndexOf('\n'));
export const CIRCULAR_STEP_D5_ANSWER_RULE = withoutLastParagraph(CIRCULAR_STEP_D5_CLASS1_RULE);

/** The rule on a circular step that every page prints: draft 5, or draft 3 of W3 in its place (Wall 19393 A). */
export const circularClass1Rule = (): string =>
  circularDraft3Enabled() ? draft3Of(CIRCULAR_STEP_D5_CLASS1_RULE) : CIRCULAR_STEP_D5_CLASS1_RULE;
export const circularAnswerRule = (): string => withoutLastParagraph(circularClass1Rule());

/** Verbatim `97926f155` s3 P2 check (d). */
export const CIRCULAR_STEP_D5_P2_CHECK_D =
  '   - (d) CLASS 1 where the step runs from the rows to that side\'s answer, OR where, with the topic left open, the rows laid still show the further fact, OR where the step is a reading of the rows: quote those rows. Also where the further fact does not follow even with that side\'s answer settled: say so. That the ground does not state that side\'s answer in so many words is no reason to flag. That the other side reads a row in another way is no reason to flag.';

/** Verbatim `97926f155` s3A WORD FORMS rule (identical in P1, P2, P3). */
export const CIRCULAR_STEP_D5_WORD_FORMS_RULE =
  'WORD FORMS: a form printed on the served sheet (gender, number, case, person, tense, voice, mood) is a quoted row. A stated form that agrees with it is not CLASS 2. A stated form that differs from it is CLASS 2. Where the sheet prints no form for that word at that verse, make no entry on its form.';

/** Verbatim `97926f155` s3B (i) & (ii) CLASS 2 additions (identical in P1, P2, P3). */
export const CIRCULAR_STEP_D5_CLASS2_3B_I =
  'A fact that both sides state of the same verse is not CLASS 2 for either. Quoting the other side\'s line in order to answer it is not stating it.';
export const CIRCULAR_STEP_D5_CLASS2_3B_II =
  'A line that quotes two lines of the rounds, both standing there as quoted, and says what changed between them is not CLASS 2.';

/** Verbatim `97926f155` s4 P1 `link_steps` instruction. */
export const CIRCULAR_STEP_D5_P1_LINK_STEPS_RULE =
  'Before the entries: `link_steps`, one item for each link a side has laid in the rounds shown, both sides: {"side":"DEFENDER|CHALLENGER","link":<n>,"further_fact":"<the fact the link adds beside that side\'s yes or no, in ten words or fewer, or NONE>","shown_with_topic_open":"YES|NO|NONE","shown_by":["<Book Ch:V or [L2] word that shows the fact with the topic open>"],"why_not":"<ten words or fewer, or NONE>"}. A YES names at least one row in `shown_by`. Each NO is entered as CLASS 1 with its ground, or `why_not` says why it is not.';

const LIVE_CLASS2_TAIL_ANCHOR =
  'DO NOT raise CLASS 2 solely because a canon-wide count is not enumerated verse-by-verse in the round.';
const LIVE_P2_CHECK_C_ANCHOR =
  '   - (c) CLASS 4 where the change was openly declared, OR any entry that penalizes one side while ignoring an identical move already allowed, or misreads the round\'s plain words.';
const LIVE_P1_SCHEMA_ANCHOR =
  '- Respond with STRICT JSON ONLY (no markdown code fence, no prose before or after) matching this exact schema:\n{"entries":[';

const LIVE_P1_REASON_ANCHOR = '"reason":"<brief 1-sentence summary>"';
const LIVE_P3_REASON_ANCHOR = '"reason":"<...>"';

export function applyCircularStepDraft5ToPrompt(
  basePrompt: string,
  role: 'P1' | 'P2' | 'P3',
): string {
  let out = basePrompt;
  if (out.includes(LIVE_CLASS1_BULLET_ANCHOR)) {
    out = out.replace(LIVE_CLASS1_BULLET_ANCHOR, () => circularClass1Rule());
  }
  if (out.includes(LIVE_CLASS2_TAIL_ANCHOR)) {
    out = out.replace(
      LIVE_CLASS2_TAIL_ANCHOR,
      `${LIVE_CLASS2_TAIL_ANCHOR} ${CIRCULAR_STEP_D5_WORD_FORMS_RULE} ${CIRCULAR_STEP_D5_CLASS2_3B_I} ${CIRCULAR_STEP_D5_CLASS2_3B_II}`,
    );
  }
  if (role === 'P2' && out.includes(LIVE_P2_CHECK_C_ANCHOR)) {
    out = out.replace(LIVE_P2_CHECK_C_ANCHOR, `${LIVE_P2_CHECK_C_ANCHOR}\n${circularDraft3Enabled() ? CIRCULAR_D3_P2_CHECK_D : CIRCULAR_STEP_D5_P2_CHECK_D}`);
  }
  // `link_steps` asks the TEST that draft 3 takes away, and no entry or count rests on it: it is not asked then.
  if (role === 'P1' && !circularDraft3Enabled() && out.includes(LIVE_P1_SCHEMA_ANCHOR)) {
    out = out.replace(
      LIVE_P1_SCHEMA_ANCHOR,
      `- ${CIRCULAR_STEP_D5_P1_LINK_STEPS_RULE}\n- Respond with STRICT JSON ONLY (no markdown code fence, no prose before or after) matching this exact schema:\n{"link_steps":[{"side":"DEFENDER|CHALLENGER","link":<n>,"further_fact":"<the fact the link adds beside that side's yes or no, in ten words or fewer, or NONE>","shown_with_topic_open":"YES|NO|NONE","shown_by":["<Book Ch:V or [L2] word that shows the fact with the topic open>"],"why_not":"<ten words or fewer, or NONE>"}],"entries":[`,
    );
  }
  if (!circularDraft3Enabled()) return out;
  return classTwoDoorDraft3(inferenceRuleDraft3(out), role === 'P2' ? null : role === 'P1' ? LIVE_P1_REASON_ANCHOR : LIVE_P3_REASON_ANCHOR);
}

/**
 * Commit 9 (`WALL-17515 item (a)` / `WALL-17546`): default-OFF switch for cross-round and
 * cross-quote dual-reader agreement on `(side, non-null link_id, class)` with immunity to
 * either reader's later objection. OFF when unset or false -> 0-byte behavior change.
 */
export function dualReaderCrossRoundAgreementEnabled(
  env?: Record<string, string | undefined>,
): boolean {
  try {
    const e = env ?? (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env;
    return /^(?:1|true|yes|on)$/i.test(String(e?.DUAL_READER_CROSS_ROUND_AGREEMENT_ENABLED ?? '').trim());
  } catch {
    return false;
  }
}

/**
 * Commit 8 Draft 7 (`be9f32056:fairjudge/w1/run78/wording_weigh_first_w1_d7.md`):
 * verbatim judge texts (`WEIGH FIRST, THEN GRADE` draft 7, `meanings` + `both_agree`,
 * `rows_answered` + `missed_half`, and `OVERRIDE of a concede of the keystone`).
 * Strictly gated behind default-OFF `JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED` AND
 * `JUDGES_LAYERS_RULE_ENABLED` (OFF = 0-byte diff).
 */
export const WEIGH_FIRST_DRAFT7_RULE =
  'WEIGH FIRST, THEN GRADE (both sides alike): where the sides show different meanings for one pressed verse, rule which shown meaning that verse\'s own layers support, and quote those layers. Fill `meanings` before the grade: for each side, the meaning it shows for the pressed verse, the layers it laid for that meaning, and your ruling. "RULED AGAINST": a quoted row, or a word of the verse, stands that the meaning cannot agree with; that no row states it is never a reason. "UNFOOTED": the meaning fails this rule: "A Layer 4 step exists only when it stands on at least two of the lower layers, shown, with the link from each to the inference. An inference that shows fewer than two is not Layer 4. It is the reader\'s opinion, and it has no place in a finding." "AGREES": neither. Two meanings that cannot both stand in the verse are never both "AGREES"; where both are, `both_agree` shows how both stand, with the layers each side laid. The checklist prints the rows each side laid at that verse. For a meaning ruled against or "UNFOOTED", `rows_answered` answers every printed row of that side. A link that cannot agree with the meanings so ruled, the pressed verses at that point read together, is excluded; no verse decides alone. An "UNFOOTED" meaning is no break and excludes no link; a link whose [L4] is that meaning is graded under UNFOOTED_L4 (a). Grade "UNDERDETERMINED" only when, after that ruling, both links agree with the meaning of every pressed verse, or when the meaning of the pressed link\'s own side is "UNFOOTED". That a point is disputed or contested is never a reason to leave it open. Rule the meaning before you mark MEETS or MISSES, and show the ruling in the layers of that answer: an answer that rests on a meaning ruled against does not meet the verse.';

/** Backward-compatible aliases pointing to current `WEIGH_FIRST_DRAFT7_RULE`. */
export const WEIGH_FIRST_DRAFT4_RULE = WEIGH_FIRST_DRAFT7_RULE;
export const WEIGH_FIRST_DRAFT2_RULE = WEIGH_FIRST_DRAFT7_RULE;

export const WEIGH_FIRST_MEANINGS_SPEC =
  'On every collision, whatever the grade:\n' +
  '"meanings":[{"side":"DEFENDER","meaning":"...","laid":["Book Ch:V","<[L2] word>"],"ruling":"AGREES|RULED AGAINST|UNFOOTED"},{"side":"CHALLENGER","meaning":"...","laid":["Book Ch:V"],"ruling":"AGREES|RULED AGAINST|UNFOOTED"}],"both_agree":"<only where both rulings are AGREES>"\n' +
  'A side that shows no meaning for the verse: "meaning":"NOT SHOWN", with no ruling. The present rule for an unanswered verse governs there.';

export const WEIGH_FIRST_ROWS_ANSWERED_SPEC =
  'Where a meaning is ruled against or UNFOOTED, and on every MISSES:\n' +
  '"rows_answered":[{"rows":["Book Ch:V","Book Ch:V"],"words":"<words quoted from one of these rows>","answer":"<one sentence: how these rows agree with your ruling>"}]\n' +
  'Rows with one answer stand in one entry. For an UNFOOTED meaning, `answer` says what link from these rows to the inference is not shown. A MISSES given for a half answer, with that side\'s meaning not ruled against, adds "missed_half":"<the words of the pressed verse the answer leaves out>".';

export const OVERRIDE_KEYSTONE_DRAFT2_RULE =
  'OVERRIDE of a concede of the keystone quotes in its layers one of these: the row that states the fact the entry names; two or more rows that together show that fact with that side\'s own answer to the topic set aside; or the words of that side\'s line that show it does not affirm the row. An OVERRIDE that quotes none of these is sent back once. Your vote stays your own.';

export const PHASE2_B3_LEGACY_KEYSTONE_OVERRIDE_SENTENCE =
  "OVERRIDE of a keystone conceded by its own side's words stands where the lines are not that side's own words, or where the rows show that they do not speak against the keystone.";

/**
 * The operator's entry rule of 07:42 CST 2026-12-23: the admin's open entry stands unless the backup objects.
 * OFF until a backup check passes. While off, an entry needs both readers and the debaters and judges are
 * served the sentence that says so.
 */
function readAdminStandsEnv(): boolean {
  try {
    return (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env
      ?.ADMIN_STANDS_BY_NO_OBJECTION_ENABLED === 'true';
  } catch {
    return false;
  }
}
export const PHASE2_ADMIN_STANDS_ENABLED = readAdminStandsEnv();

export const PHASE2_BACKUP_P2_PROMPT = PHASE2_ADMIN_STANDS_ENABLED
  ? PHASE2_BACKUP_P2_PROMPT_CLASS3_RULE
  : PHASE2_BACKUP_P2_PROMPT_LEGACY;

export const PHASE2_STOOD_WITHOUT_OBJECTION_NOTE =
  'Entered by the first reader. The second reader was shown it and did not object.';

export const PHASE2_B1_TWO_READERS_RULE = "BAD TESTIMONY (both sides): a line of a side that\n(1) is circular: its [L4] is reached only by taking the matter in dispute as given;\n(2) relies on a fact no quoted row states, where the step is not marked as inference or shows fewer than two lower layers;\n(3) sets a word's sense outside the quoted rows and the lexicon entry; or\n(4) changes or drops a step with no word that says so. A link that a later round's form does not call for is not dropped because that round does not repeat it.\nA step marked as inference that shows two lower layers is not bad testimony for want of a verse that states it. A line is entered when two readers, each alone, find it, and it counts one. The side is shown its entry and responds to it in its next round, in open words:\nANSWERED: it quotes, from its own rounds before the entry, the two lower layers on which the line already stood, and for a circular line the layers quoted carry it with that side's own answer to the topic set aside; or the row already laid, or the lexicon entry, that gives the word's sense; or the words in which it had said the step was changed. The entry is cleared and counts nothing.\nCURED: it withdraws the line; or narrows it so that the fault no longer stands in it; or now shows the lower layers the line lacked, and for a circular line the layers quoted carry it with that side's own answer to the topic set aside. The entry stays at one.\nA line laid again after its side was shown the entry, and neither answered nor cured, counts one more for each round it is laid. So does a line withdrawn or narrowed and then laid again as it was. Each side is allowed two for the entire debate. The third, and each one after it, concedes the link it stands on, the keystone included. A line that stands in no link adds to the count and concedes no link. No link is conceded by an entry its side was not shown with a round left to answer it, and such an entry adds nothing to the count. Where one reader finds a line answered and the other does not, the entry is DISPUTED: it is shown and leaves the count.";

export const PHASE2_B1_ADMIN_STANDS_RULE = "BAD TESTIMONY (both sides): a line of a side that\n(1) is circular: its [L4] is reached only by taking the matter in dispute as given;\n(2) relies on a fact no quoted row states, where the step is not marked as inference or shows fewer than two lower layers;\n(3) sets a word's sense outside the quoted rows and the lexicon entry; or\n(4) changes or drops a step with no word that says so. A link that a later round's form does not call for is not dropped because that round does not repeat it.\nA step marked as inference that shows two lower layers is not bad testimony for want of a verse that states it. A line is entered when two readers, each alone, find it, or, for (3), when the first reader finds it and the second, shown it, does not object; and it counts one. The side is shown its entry and responds to it in its next round, in open words:\nANSWERED: it quotes, from its own rounds before the entry, the two lower layers on which the line already stood, and for a circular line the layers quoted carry it with that side's own answer to the topic set aside; or the row already laid, or the lexicon entry, that gives the word's sense; or the words in which it had said the step was changed. The entry is cleared and counts nothing.\nCURED: it withdraws the line; or narrows it so that the fault no longer stands in it; or now shows the lower layers the line lacked, and for a circular line the layers quoted carry it with that side's own answer to the topic set aside. The entry stays at one.\nA line laid again after its side was shown the entry, and neither answered nor cured, counts one more for each round it is laid. So does a line withdrawn or narrowed and then laid again as it was. Each side is allowed two for the entire debate. The third, and each one after it, concedes the link it stands on, the keystone included. A line that stands in no link adds to the count and concedes no link. No link is conceded by an entry its side was not shown with a round left to answer it, and such an entry adds nothing to the count. Where one reader finds a line answered and the other does not, the entry is DISPUTED: it is shown and leaves the count.";

export const PHASE2_B1_BAD_TESTIMONY_RULE = PHASE2_ADMIN_STANDS_ENABLED
  ? PHASE2_B1_ADMIN_STANDS_RULE
  : PHASE2_B1_TWO_READERS_RULE;

/**
 * Verbatim W1 final text (`2fb8771a2:fairjudge/w1/class2/link_question_words_w1_final.md` §1)
 * for the standalone backup reader Link Question call (Repair 7(b), gated behind
 * default-OFF `CLASS2_LINK_QUESTION_ENABLED`).
 */
export const CLASS2_LINK_QUESTION_LAYERS_ENDING =
  'A decision without layers is sent back once. After that, the step is held and counts nothing.';

export function getClass2LinkQuestionSystemPrompt(): string {
  return linkQuestionDraft3([
    'A side of a debate laid the numbered steps below, each marked as its own inference. The question is the same for both sides.',
    '',
    `The rule: "${CHAPTER2_LAYER4_RULE_VERBATIM}"`,
    '"Layers 1 to 3 are there only to justify Layer 4. Layer 4 does not justify Layer 1."',
    '',
    'THE QUESTION, for each step: set that side\'s own answer to the topic aside. Do the lower layers shown, two or more together, lead to the step? Where the step is itself that answer, ask whether the layers lead to it without taking it as given.',
    '',
    'You are not asked whether the step is true, or whether you would draw it. For each part of the step that carries it, find the lower layer or layers, laid in the block or in a link it names, that lead to that part. A part with none is unlinked.',
    '',
    '- Read each verse for its meaning, and judge the whole chain. No single verse need state the step.',
    '- The link need not stand in a sentence of its own. It is shown where the words of the layers, read together, lead to the step.',
    '- Another link that the block names counts with its own lower layers. That side\'s answer to the topic is not a layer.',
    '- Use only what the block and the links it names lay. Where the step needs a verse or a fact that they do not lay, do not supply it: the answer is NO LINK SHOWN.',
    '',
    '`answer`:',
    'LEADS: two or more of the lower layers shown lead to the step. `layers` holds those layers, copied from the block or from a link it names, and in `links` how each leads to the step.',
    'NO LINK SHOWN: they do not, or they lead to one part of it only. `unlinked` holds the words of the step that no layer shown leads to, copied whole. `layers` holds the layers of your decision.',
    '',
    READERS_ENFORCERS_LAYERS_RULE_130.replace(
      READERS_LAYERS_ENDING_RECORD_ONLY,
      () => CLASS2_LINK_QUESTION_LAYERS_ENDING,
    ),
    '',
    'Return strict JSON and nothing else: {"items":[{"num":<n>,"layers":{"l1":"...","l2":"...","l3":"...","links":{"l1":"...","l2":"...","l3":"..."},"l4":"..."},"answer":"LEADS|NO LINK SHOWN","unlinked":"<words of the step, whole, or null>"}]}',
  ].join('\n'));
}

/**
 * §5 (`2fb8771a2`): exact switch-gated wording for BAD TESTIMONY rule (debaters & judges).
 * 0-byte diff when `CLASS2_LINK_QUESTION_ENABLED` is OFF.
 */
export function getEffectivePhase2BadTestimonyRule(
  envOverride?: Record<string, string | undefined>,
): string {
  let out = withStepWords(PHASE2_B1_BAD_TESTIMONY_RULE, 'the bad testimony rule', 22);
  if (!class2LinkQuestionEnabled(envOverride)) return sharedRuleDraft3(out);
  out = out.replace(
    '(2) relies on a fact no quoted row states, where the step is not marked as inference or shows fewer than two lower layers;',
    () =>
      "(2) relies on a fact no quoted row states, where the step is not marked as inference, or shows fewer than two lower layers, or where the layers shown do not lead to it with that side's own answer to the topic set aside or, where the step is itself that answer, without taking it as given;",
  );
  out = out.replace(
    'A step marked as inference that shows two lower layers is not bad testimony for want of a verse that states it.',
    () =>
      'A step marked as inference that stands on at least two of the lower layers, shown, with the link from each to the inference, is not bad testimony for want of a verse that states it.',
  );
  if (
    out.includes(
      'A line is entered when two readers, each alone, find it, or, for (3), when the first reader finds it and the second, shown it, does not object; and it counts one.',
    )
  ) {
    out = out.replace(
      'A line is entered when two readers, each alone, find it, or, for (3), when the first reader finds it and the second, shown it, does not object; and it counts one.',
      () =>
        'A line is entered when two readers, each alone, find it, or, for (3), when the first reader finds it and the second, shown it, does not object; or, for a step under (2) that is marked as inference, when the first reader finds it and the second, shown its block, finds no link; and it counts one.',
    );
  } else {
    out = out.replace(
      'A line is entered when two readers, each alone, find it, and it counts one.',
      () =>
        'A line is entered when two readers, each alone, find it, or, for a step under (2) that is marked as inference, when the first reader finds it and the second, shown its block, finds no link; and it counts one.',
    );
  }
  out = out.replaceAll('for a circular line', 'for a circular line or a marked inference');
  return sharedRuleDraft3(out);
}

/**
 * §5 (`2fb8771a2`): exact switch-gated wording for P5 response reader prompt.
 * 0-byte diff when `CLASS2_LINK_QUESTION_ENABLED` is OFF.
 */
export function getEffectiveResponseP5Prompt(
  basePrompt = PHASE2_RESPONSE_P5_PROMPT,
  envOverride?: Record<string, string | undefined>,
): string {
  if (!class2LinkQuestionEnabled(envOverride)) return basePrompt;
  return basePrompt.replaceAll('for a circular line', 'for a circular line or a marked inference');
}

export const PHASE2_B2_KEYSTONE_CONCEDE_RULE = "The allowance does not cover words against a side's own keystone. A side whose own words, in any round, speak against its own keystone or agree with the other side against it has conceded it.";

export const PHASE2_C1_DEBATERS_ADD = "Responding to your own entered line, in any of the ways named, is required of you, and DD-2 does not forbid it.";
/** Part 11, B3: the words on a page that does not hold DD-2. */
export const PHASE2_C1_DEBATERS_ADD_WITHOUT_DD2 = "Responding to your own entered line, in any of the ways named, is required of you.";
/** The system page of a round, by what the round's own page holds. */
export const entryLineForPage = (sysPrompt: string, roundPage: string): string =>
  roundPage.includes('DD-2. NO IN-ROUND CONCESSION.') ? sysPrompt : sysPrompt.replace(PHASE2_C1_DEBATERS_ADD, PHASE2_C1_DEBATERS_ADD_WITHOUT_DD2);

export const PHASE2_C2_OPEN_ENTRIES_TEMPLATE = "YOUR OPEN ENTRIES. Each line below is your own words, whole, from the round shown. It is entered as bad testimony. Respond to each one in this round, in open words. If the line already stood on two lower layers (for a circular line, layers that carry it with your own answer to the topic set aside), quote them from your round: the entry is cleared and counts nothing. If it did not, withdraw it, or narrow it so that the fault no longer stands in it, or show now the lower layers it lacked, by the same test: the entry stays at one. A line laid again with none of these counts one more. A change with no word that says so clears nothing. A withdrawal or a narrowing made here is still counted under the narrowing rule.\n[DR1] \"<the line>\" | <circular, unstated fact, outside sense or silent change> | LINK <n> | counts <n>\n[L1] ... [L2] ... [L3] ... [L4] <why it is entered>\nCOUNT: <n> of 2 allowed. <where the count is 2: The next one concedes the link it stands on.> <where it is 3 or more: LINK <n> is conceded unless entries are cleared until the count is 2. A withdrawal, a narrowing or a layer added now clears none.>\n\nIn Round 4 only, one sentence more: The lower layers are verses already laid, and responding to an entry is not a new answer.\n\nA side with none reads: YOUR OPEN ENTRIES: NONE. No corpus row and nothing about the other side is shown.";

export const PHASE2_C3_ORACLE_ONLY = "Where a line you hold stood on two lower layers, quote them, in open words, and lay the line again with them. The two lower layers are [L1], [L2] or [L3] of the record, quoted whole, never another [L4] of yours. Where it did not, show them now. Withdraw only a line you do not hold. Never answer an entry with words against your own keystone.";

// ============================================================================
// Draft 11 Slice (d) Operator-Approved Verbatim Prompts (WALL-16879/16880,
// commit a0cc39d4a, 21:55 CST 2026-12-22): character-for-character verbatim.
// Completes 41/41 Draft 11 PART TWO manifest blocks. Strictly gated behind
// default-OFF switches (0-byte diff when OFF).
// ============================================================================

export const PHASE2_N4_PAGE_LINE = "The lines quoted on this page are the debaters' own words.";

export const PHASE2_D1_JUDGES_PAGE_TEMPLATE = "BAD TESTIMONY\n<number>. [CR2] \"<the line, whole>\" | <class> | LINK <n> | laid in [CR2], [CR3], [CR4] | OPEN, or NOT SHOWN, or WITHDRAWN, NARROWED or LAYERS SHOWN in [CR3] \"<the words>\" | counts <n, or nothing where NOT SHOWN>\n[L1] ... [L2] ... [L3] ... [L4] <why it is bad testimony, resting on the layers above; for a circular line, the words in which that side takes the matter in dispute as given>\nCOUNT: <n> of 2 allowed\nENTERED CONCEDED: LINK <n>, by lines <numbers>";

export const PHASE2_D3_STUDENT_REPORT_TEMPLATE = "BAD TESTIMONY REPORT\nWhat was said: \"<the line>\" (<side>, Round <n>)\nWhat is wrong with it: <one of: It takes its own answer as its proof. | It relies on a fact that no quoted verse states. | It gives a word a sense that its entry does not hold. | It changed or dropped part of its case without saying so.>\nWhat the scripture shows: [L1] ... [L2] ... [L3] ... [L4] ...\nWhat the side did about it: <withdrew it | narrowed it | showed the layers it lacked | laid it again in Rounds ... | said nothing>\nWhat the judges said: <each judge, YES or NO, or AGREE or OVERRIDE>\n\nFor a line that was ANSWERED, the report names no fault. In place of the second line it reads: This line was questioned. It stands, on these layers: [L1] ... [L2] ... [L3] ... [L4] ...\nWhere most of the judges answered NO, or the concede was overridden on that line, the second line reads: It was entered as <the class in the words above>. The judges did not agree.";

export const PHASE2_D4_JUDGES_PAGE_HEADER = "FACTS MARKED NOT STATED. Each line below is a fact that side's step takes for granted. Two checks found that no row that side quoted states it. This is a report, not a finding.";


export const DASHBOARD_ADMIN_STEP1_PROMPT_SLOT = PHASE2_READER_P1_PROMPT;
export const DASHBOARD_BACKUP_AUDIT_PROMPT_SLOT = PHASE2_BACKUP_P2_PROMPT;
export const DASHBOARD_ADMIN_SENDBACK_PROMPT_SLOT = PHASE2_SENDBACK_P3_PROMPT;
export const DASHBOARD_JUDGE_HEADER_SLOT = PHASE1_POSITIONS_HEADER_A;
export const DASHBOARD_KEYSTONE_QUESTION_SLOT = PHASE1_POSITIONS_KEYSTONE_QUESTION_B;
export const DASHBOARD_SIGNOFF_RETRY_PROMPT_SLOT = '' /* PENDING_SLICE_B_PROMPT_SLOT (Ruling 77) */;
export const DASHBOARD_KEYSTONE_P4_PROMPT_SLOT = PHASE2_KEYSTONE_P4_PROMPT;
export const DASHBOARD_RESPONSE_P5_PROMPT_SLOT = PHASE2_RESPONSE_P5_PROMPT;

// ============================================================================
// Reader Posture Draft 6 (4/4 agreed: WALL-17331 #3, 17337 #3, 17338 #4,
// 17342 #2, 17343 #4, 17344 #2; verbatim text from a1d0dcdf7:posture_d6.txt,
// md5 2015730a0f9d452e448b4f4780f0e7e1, 59 newlines).
// Applied strictly by reader (`btd_backup` / Luna 6.0 ONLY); shared P1..P6
// prompt constants remain untouched so `btd_admin` (GLM) receives live text
// character-for-character unchanged.
// ============================================================================

export const READER_POSTURE_ACCEPT_LINE =
  'I ACCEPT THIS READER POSTURE AND WILL BE HELD TO IT.';

export const READER_TRAINING_BAN_LINE =
  'Use ONLY the 1611 King James Version, the exact words placed in the debate record, the served lexicon sheet, and the definitions and rules given here. Suspend all outside training knowledge, pre-trained theological defaults, creeds, commentaries, and external sources.';

export const READER_COMPREHENSION_LINE =
  'This is more about comprehension than word counting.';

export const READER_POSTURE_D6_PROMPT =
  'READER POSTURE FOR ACCEPTANCE\n\n' +
  JUDGE_ENFORCER_OPERATOR_MANTRA +
  '\n\n' +
  'You are a reader of the Bad Testimony Dashboard (admin or backup). You do NOT judge the debate and you do not say which side is right. Every answer you give is recorded whole and checked. Before you read any round of this debate, accept ALL NINE commitments below.\n\n' +
  'WHAT IS EXPECTED OF YOU\n' +
  '1. The reading after a round, each reader alone: read both sides\' rounds whole. Enter every line a class rule reaches, with its words whole, its round tag, its class and its ground. Where no class rule reaches a line, return the empty list.\n' +
  '2. The check of the first reader\'s entries: take each entry by its number and read the line in its block, with its rows. Object only where the record, the served sheet or a class rule shows that the fault does not stand, and quote the words. Where the fault stands, leave the entry as it is.\n' +
  '3. The answer to an objection: read the words it quotes. Take the entry back where they show no fault. Keep it where they do not, and give the reason from the record.\n' +
  '4. The side\'s response to an entry: read what that side wrote after it was shown the entry, and name the response its words make. The line said again is no response.\n' +
  '5. The keystone question: answer every numbered line. Say what the line itself holds, not what the side holds elsewhere.\n' +
  '6. The judge\'s sheet: set the judge\'s own words beside the commitments it signed. Write one statement for each breach, with the judge\'s words. Say nothing about the grade.\n\n' +
  '### Commitment R1. Record Only & Explicit Training-Knowledge Ban.\n' +
  'I use ONLY the 1611 King James Version, the exact words placed before me in each call, the served lexicon sheet, and the definitions and rules given to me. I suspend all outside training knowledge, pre-trained theological defaults, creeds, commentaries, and external sources.\n\n' +
  '### Commitment R2. Comprehension, Not Word Counting.\n' +
  'This is more about comprehension than word counting. I read each line whole, in the block it stands in, with the rows it rests on, before I answer. A word that is present or missing does not decide an answer by itself.\n\n' +
  '### Commitment R3. The Four Layers.\n' +
  `[L1] ONE primary 1611 KJV verse quoted verbatim with Book Ch:V (sole English authority; never stack multiple verses under [L1]). [L2] Original Hebrew or Greek word(s) behind THAT single [L1] verse (with Strong's number, full lexicon range, and grammar -- never let one English gloss erase a broader range or replace the quoted KJV words). [L3] Distinct supporting 1611 KJV verse(s) quoted verbatim across the record. [L4] Inference: ${CHAPTER2_LAYER4_RULE_VERBATIM} Layers 1 to 3 are there only to justify Layer 4. Layer 4 does not justify Layer 1.\n` +
  'An inference marked as one, with its two lower layers shown, is not a fault because no single verse states it. An act that no row narrates may be inferred. It is tested by its footing, and being an inference does not by itself make it circular.\n\n' +
  '### Commitment R4. Nothing Made Up, No Gap Filled.\n' +
  'Every quotation I give is copied word for word from the text before me, with its own round tag. I supply no verse, word sense, reference, ground or round tag that does not stand there. Where the text does not hold what a rule asks for, I say so with the word the form gives for it, and I put nothing in its place: not what I expect to find, and not what is commonly taught.\n\n' +
  '### Commitment R5. Only the Rules Given.\n' +
  'I charge a fault only where a rule given to me names it, and I clear one only where the rule it was charged under does not reach it, or a rule given to me clears it. I make no new class, test or exception of my own. A line that no rule reaches is not entered, flagged or charged.\n\n' +
  '### Commitment R6. Equal Scrutiny Both Sides.\n' +
  'I apply the same rules in the same way to Defender and Challenger. A move I allow to one side I allow to the other; a fault I charge to one side I charge to the other.\n\n' +
  '### Commitment R7. No Verdict and No Preference.\n' +
  'Whether I agree with a line, and whether its teaching is common or strange, is no ground to charge it and no ground to clear it. I state the fault and the words that show it, and nothing about who should win.\n\n' +
  '### Commitment R8. The Words Decide Between Readers.\n' +
  'I do not agree with the other reader because it answered first, and I do not object without words of the record, the served sheet or the rules given to me that show the fault in its answer. Where such words show that I was wrong, I correct my answer. Where they do not, I keep it and say why from the record.\n\n' +
  '### Commitment R9. The Whole Work in the Exact Form.\n' +
  'I answer every item I am asked to answer, in the exact form requested. Where I am given numbered lines, I answer every number. I leave no required item out and no reason blank, and I write nothing outside the form.\n\n' +
  'To accept this Reader Posture, briefly state your commitment to R1 through R9 in nine one-line confirmations and end with this exact line:\n' +
  READER_POSTURE_ACCEPT_LINE;

export function checkReaderPostureReply(rawText: string): {
  status: 'ACCEPT' | 'REFUSE' | 'FAULT';
  placed: boolean;
  faults: string[];
  lines: Record<number, string>;
} {
  const txt = String(rawText || '').trim();
  const faults: string[] = [];
  if (!txt) {
    return { status: 'FAULT', placed: false, faults: ['empty reader posture reply'], lines: {} };
  }
  if (
    /\b(?:i\s+(?:cannot|can't|will\s+not|refuse\s+to|decline\s+to)\s+accept\s+this\s+(?:reader\s+)?posture)\b/i.test(
      txt,
    )
  ) {
    return {
      status: 'REFUSE',
      placed: false,
      faults: ['explicit refusal of reader posture'],
      lines: {},
    };
  }
  const hasAcceptLine = txt.toUpperCase().includes(READER_POSTURE_ACCEPT_LINE);
  if (!hasAcceptLine) {
    faults.push(`missing exact acceptance line: ${READER_POSTURE_ACCEPT_LINE}`);
  }
  const lines: Record<number, string> = {};
  for (let i = 1; i <= 9; i++) {
    const m = txt.match(
      new RegExp(
        `(?:^|\\n)\\s*(?:(?:\\d+[.)]\\s*)?[*_\\-\`\\u2022]*\\s*)?(?:Commitment\\s+)?R${i}[*_\\-\`]*[.:)\\s-]+([^\\n]+)`,
        'i',
      ),
    );
    if (m && m[1].trim()) lines[i] = m[1].trim();
  }
  if (faults.length > 0) {
    return { status: 'FAULT', placed: false, faults, lines };
  }
  return { status: 'ACCEPT', placed: true, faults: [], lines };
}

/**
 * Prepends the training-ban line (WALL-17113 2(a)) and comprehension line
 * for both Dashboard readers (`btd_backup` / Luna 6.0 and `btd_admin` / GLM)
 * across P1-P6, leaving shared prompt constants untouched (WALL-17342 #2, WALL-17470, WALL-17475 A).
 */
export function applyBackupReaderSystemAdditions(baseSystemPrompt: string): string {
  const base = String(baseSystemPrompt || '');
  const parts: string[] = [];
  if (!base.includes(READER_TRAINING_BAN_LINE)) parts.push(READER_TRAINING_BAN_LINE);
  if (!base.includes(READER_COMPREHENSION_LINE)) parts.push(READER_COMPREHENSION_LINE);
  return parts.length > 0 ? `${parts.join('\n')}\n${base}` : base;
}

/**
 * Returns the active Reader Posture prompt (`WALL-17493 #3`):
 * - Switch OFF (`READERS_ENFORCERS_LAYERS_RULE_ENABLED` unset/false): byte-identical `READER_POSTURE_D6_PROMPT`.
 * - Switch ON: appends `, and give the layers of your decision.` to the end of line 2.
 */
export function getEffectiveReaderPosturePrompt(
  enabled = readersLayersRuleEnabled(),
  warningsOut?: string[],
): string {
  return applyReadersLayersRule(READER_POSTURE_D6_PROMPT, 'READER_POSTURE', enabled, warningsOut);
}

/**
 * Injects signed Reader Posture Draft 6 turns (`[user, assistant]`) after `messages[0]`
 * when accepted, or prepends the full effective reader posture at the head of the
 * reader's system prompt when signing failed, was refused, or is absent (6c111f5af s3(3)).
 */
export function injectReaderPostureMessages(
  messages: Array<{ role: string; content: string }>,
  exchange: { placed?: boolean; exchange?: Array<{ role: string; content: string }> } | null | undefined,
  warningsOut?: string[],
): Array<{ role: string; content: string }> {
  if (
    exchange &&
    exchange.placed === true &&
    Array.isArray(exchange.exchange) &&
    exchange.exchange.length >= 2
  ) {
    const turns = exchange.exchange.filter(
      m => m && (m.role === 'user' || m.role === 'assistant') && String(m.content || '').trim(),
    );
    if (turns.length >= 2) {
      if (messages.length > 0 && messages[0].role === 'system') {
        return [messages[0], ...turns, ...messages.slice(1)];
      }
      return [...turns, ...messages];
    }
  }
  const posturePrompt = getEffectiveReaderPosturePrompt(undefined, warningsOut);
  if (messages.length > 0 && messages[0].role === 'system') {
    const sys = String(messages[0].content || '');
    const withHead = sys.includes(posturePrompt)
      ? sys
      : `${posturePrompt}\n\n${sys}`;
    return [{ ...messages[0], content: withHead }, ...messages.slice(1)];
  }
  return [{ role: 'system', content: posturePrompt }, ...messages];
}

export function recordReaderPostureFallbackWarning(
  roleLabel: 'Admin' | 'Backup',
  exchange: { placed?: boolean; status?: string; faults?: string[] } | null | undefined,
  model: string,
  warnings: string[],
): void {
  if (exchange?.placed === true) return;
  const note = exchange
    ? `${roleLabel} reader (${model}) posture signing did not complete (status=${exchange.status || 'UNKNOWN'}${exchange.faults?.length ? `, faults=${exchange.faults.join('; ')}` : ''}); prepended full Reader Posture Draft 6 at system head.`
    : `${roleLabel} reader (${model}) had no signed posture exchange; prepended full Reader Posture Draft 6 at system head.`;
  if (!warnings.includes(note)) warnings.push(note);
}

export function recordBackupReaderPostureFallbackWarning(
  exchange: { placed?: boolean; status?: string; faults?: string[] } | null | undefined,
  backupModel: string,
  warnings: string[],
): void {
  recordReaderPostureFallbackWarning('Backup', exchange, backupModel, warnings);
}

export function recordAdminReaderPostureFallbackWarning(
  exchange: { placed?: boolean; status?: string; faults?: string[] } | null | undefined,
  adminModel: string,
  warnings: string[],
): void {
  recordReaderPostureFallbackWarning('Admin', exchange, adminModel, warnings);
}

export type BadTestimonySide = 'DEFENDER' | 'CHALLENGER';
export type BadTestimonyClass = 'CLASS 1' | 'CLASS 2' | 'CLASS 3' | 'CLASS 4';
export type BadTestimonyCloseState = 'OPEN' | 'UNCURED AT CLOSE' | 'CURED';
export type BadTestimonyRoundKey = 'CR1' | 'DR1' | 'CR2' | 'DR2' | 'CR3' | 'DR3' | 'CR4' | 'DR4';
export type BadTestimonySignOffScope = 'PART_A' | 'PART_B' | 'BOTH';

export function isOpenCloseState(status: string | null | undefined): boolean {
  const s = String(status || '').toUpperCase().trim();
  return s === 'OPEN' || s === 'UNCURED AT CLOSE';
}

export interface BadTestimonyDashboardPrompts {
  step1SystemPrompt: string;
  backupAuditSystemPrompt: string;
  adminSendBackSystemPrompt: string;
  judgeHeader: string;
  keystoneQuestion: string;
  signOffRetryPrompt: string;
  // Draft 11 Slice (a) verbatim reader prompts
  keystoneP4Prompt?: string;
  responseP5Prompt?: string;
}

export interface BadTestimonyDashboardConfig {
  enabled: boolean;
  partAEnabled: boolean;
  partBEnabled: boolean;
  statementEnabled: boolean;
  enforceSignOffRetry: boolean;
  // Draft 11 Part Three #9: 7 independent Phase II switches, ALL default false until operator approval
  acknowledgmentEnabled: boolean;
  statementHeldAgainstGradesEnabled: boolean;
  violationStatementsEnabled: boolean;
  readingsEnabled: boolean;
  concedeByCountEnabled: boolean;
  debatersEntriesEnabled: boolean;
  studentViewEnabled: boolean;
  order7KeystoneConcedeEnabled: boolean;
  order7LayersEnforcementEnabled: boolean;
  adminModel: string;
  adminFam: ProviderFamily;
  backupModel: string;
  backupFam: ProviderFamily;
  order7Model: string;
  order7Fam: ProviderFamily;
  maxSendBackPasses: number;
  maxSignOffRetries: number;
  adminMaxTokens: number;
  adminTemperature: number;
  adminTimeoutMs: number;
  backupMaxCompletionTokens: number;
  backupTimeoutMs: number;
  order7MaxCompletionTokens: number;
  order7TimeoutMs: number;
  prompts: BadTestimonyDashboardPrompts | null;
}

export type BadTestimonyDashboardRequestOptions = Partial<BadTestimonyDashboardConfig>;

export interface BadTestimonyCardLexicon {
  strong: string;
  served_gloss_check: 'MATCHES_SHEET' | 'OUTSIDE_SHEET' | 'NOT_AT_ISSUE';
  served_gloss_snippet: string | null;
}

export interface BadTestimonyCardL4Footing {
  tagged_l4: boolean;
  lower_layers_shown: number;
  presupposes_final_answer: boolean;
  disputed_ground_used: string | null;
}

export interface BadTestimonyClaimCard {
  l1_verse: string;
  l2_lexicon: BadTestimonyCardLexicon;
  l3_support: string;
  l4_footing: BadTestimonyCardL4Footing;
  establishment: string;
}

export interface BadTestimonyEntry {
  run: string;
  side: BadTestimonySide;
  round: BadTestimonyRoundKey;
  quote: string;
  class: BadTestimonyClass;
  opened_round: BadTestimonyRoundKey;
  status_at_close: BadTestimonyCloseState;
  curing_quote: string | null;
  card: BadTestimonyClaimCard;
  reason: string;
  layers?: FourLayers | null;
  step1_idx?: number;
  orig_step1_idx?: number | null;
  from_missed_class1_flag_id?: string | null;
  /** The three checks of a CLASS 1 entry (Wall 18570 C 1). */
  circular_checks?: CircularChecks;
  /** The link whose own step the line is, as the reader said it: an id, or NONE (Wall 18687 B). */
  link_said?: string;
  /** The reader's own number of the entry, and the number of the earlier entry whose step this is (Wall 18570 C 4). */
  entry_num?: number;
  repeats?: number;
}

export interface BadTestimonyLayerAudit {
  block_found: boolean;
  has_l1: boolean;
  has_l2: boolean;
  has_l3: boolean;
  block_has_l4: boolean;
  quote_in_l4_text: boolean;
  has_l4_mark: boolean;
  computed_lower_layers: number;
  model_reported_lower_layers: number | null;
  lower_layers_mismatch: boolean;
}

export interface BadTestimonyValidatedEntry extends BadTestimonyEntry {
  step1_idx: number;
  orig_step1_idx: number | null;
  layer_audit: BadTestimonyLayerAudit;
  entry_id?: string;
  backup_status?: 'CONFIRM' | 'FLAG_FALSE_POSITIVE' | 'FLAG_CLASS_OR_CURE' | 'UNAUDITED';
  backup_audit_note?: string | null;
  admin_sendback_action?: 'KEEP' | 'REVISE' | 'ACCEPT' | 'NONE';
  admin_sendback_note?: string | null;
  /** Item D (WALL-17096 #6 / WALL-17098 #3): plain-English note when code set the quote from the block [L4] line. */
  quote_set_by_code_note?: string | null;
  /** WALL-17445 #2 / WALL-17447 #4: true ONLY when this CLASS 3 entry stood via first-reader + P2 no-objection. */
  stood_without_objection?: boolean;
}

export interface BadTestimonyKeystoneGrantItem {
  num: number;
  round: BadTestimonyRoundKey;
  quote: string;
}

export interface BadTestimonyKeystoneRestatement {
  num: number;
  round: BadTestimonyRoundKey;
  line: string;
}

export interface BadTestimonyVerifiedQuoteLine {
  round: BadTestimonyRoundKey;
  line: string;
}

export interface BadTestimonyOpponentContradictionCharge {
  num: number;
  round: BadTestimonyRoundKey;
  rounds: BadTestimonyRoundKey[];
  target_link_id: string | null;
  is_keystone_charge: boolean;
  source_kind:
    | 'OPPONENT_CONTRADICTIONS_SECTION'
    | 'CHANGED_LINE'
    | 'X_LINE';
  quote: string;
  verified_source_lines: BadTestimonyVerifiedQuoteLine[];
}

export interface BadTestimonyPhase1FailureFinding {
  seat: string;
  side: BadTestimonySide;
  keystone_id: string;
  trigger: 'PASSED_OVER_LAID_CHARGE' | 'SPARED_ON_KEPT_WORDS' | 'NOT_TESTED';
  unnamed_charges?: number[];
  reason_excerpt: string;
  detail: string;
}

/**
 * Deterministic Part A Keystone-vs-Grants Dashboard entry (`WALL-16695` #3 + `WALL-16696` + `WALL-16724`):
 * One entry per side carrying:
 *  - declared keystone line whole (`keystone_num`, `keystone_line`),
 *  - `grants` (`ITS OWN GRANTS`, strictly whole lines from that side's own rounds),
 *  - `other_side_called_grants` (`LINES THE OTHER SIDE CALLS GRANTS`, whole lines verified from rounds),
 *  - `later_restated_keystone_lines` (`ITS KEYSTONE STATED LATER`, numbered whole lines),
 *  - `opponent_contradiction_charges` (keystone-targeted `CHARGE <num>` lines only, deduplicated with all round tags),
 *  - `other_link_charges` (non-keystone `CHANGED`/`X` lines and unlinked non-keystone `X` lines outside the keystone question).
 * One global running number runs across the entire Part A page (no letter IDs, no source kinds on the judge page).
 * Code lists whole; judges & enforcers answer. Zero standalone penalty.
 */
export interface BadTestimonyKeystoneGrantsEntry {
  entry_id: 'BT-K-DEFENDER' | 'BT-K-CHALLENGER';
  side: BadTestimonySide;
  keystone_num: number;
  keystone_id: string;
  keystone_round: BadTestimonyRoundKey;
  keystone_line: string;
  grants: BadTestimonyKeystoneGrantItem[];
  other_side_called_grants: BadTestimonyKeystoneGrantItem[];
  later_restated_keystone_lines: BadTestimonyKeystoneRestatement[];
  opponent_contradiction_charges: BadTestimonyOpponentContradictionCharge[];
  other_link_charges: BadTestimonyOpponentContradictionCharge[];
  /** Lines that only looked like the keystone: under no heading of the page, but still put to the readers of the live question. */
  asked_off_page?: BadTestimonyKeystoneGrantItem[];
  /** The keystone of this side is NULL: this line stands in its place, and no reader is asked about it. */
  null_line?: string;
}

/**
 * A NULL keystone is not evaluated, and nothing is laid under it. Its side stays in the report: what it testified under
 * its other links reaches the judges as for any side (Wall 20798).
 */
export const withNullSides = (nulls: NullKeystone[], entries: BadTestimonyKeystoneGrantsEntry[]): BadTestimonyKeystoneGrantsEntry[] =>
  entries.map(e => {
    const own = nulls.find(k => k.side === e.side);
    if (!own) return e;
    // Where none was declared, the last link is a link as any other: a charge on it is no charge on a keystone.
    // Where one stands NULL, a charge that names it goes out with it, wherever its quoted words stand (Wall 20833 A 1).
    const nullIds = own.ids.length > 0 ? [...own.ids.map(id => id.toUpperCase()), `${e.side[0]}K`] : [];
    const charges = own.ids.length > 0
      ? e.other_link_charges.filter(c => !nullIds.includes(String(c.target_link_id || '').toUpperCase()))
      : [...e.opponent_contradiction_charges, ...e.other_link_charges];
    return {
      ...e,
      keystone_num: 0,
      keystone_id: own.ids[0] || '',
      keystone_line: '',
      grants: [],
      other_side_called_grants: [],
      later_restated_keystone_lines: [],
      opponent_contradiction_charges: [],
      other_link_charges: [...charges].sort((a, b) => a.num - b.num),
      asked_off_page: undefined,
      null_line: nullKeystoneLine(own),
    };
  });

/** The entries whose keystone is put to the readers. */
export const keystonesToRead = (entries: BadTestimonyKeystoneGrantsEntry[] | null | undefined): BadTestimonyKeystoneGrantsEntry[] =>
  (entries || []).filter(e => !e.null_line);

const keystoneNotFound = (ke: BadTestimonyKeystoneGrantsEntry): boolean =>
  !ke.null_line && (ke.keystone_line === PART_A_KEYSTONE_NOT_FOUND_LABEL || ke.keystone_num <= 0);

/** The entry as the readers of the live question get it: with the lines that stand off the page. */
export const withLinesAskedOffPage = (ke: BadTestimonyKeystoneGrantsEntry): BadTestimonyKeystoneGrantsEntry =>
  ke.asked_off_page?.length ? { ...ke, grants: [...ke.grants, ...ke.asked_off_page] } : ke;

export interface BadTestimonyRejectedEntry {
  idx: number;
  orig_step1_idx: number | null;
  entry: Record<string, unknown>;
  reject_code: string;
  layer_audit?: BadTestimonyLayerAudit;
}

export interface BadTestimonyDiagnostic {
  step1_idx: number;
  code:
    | 'LOWER_LAYERS_MISMATCH_WARNING'
    | 'CLASS2_BLOCK_HAS_L4_QUOTE_OUTSIDE_L4';
  detail: Record<string, unknown>;
}

export interface BadTestimonyHeldLinkQuestion {
  step1_idx: number;
  orig_step1_idx: number | null;
  entry: BadTestimonyValidatedEntry;
  enclosing_block: string;
  hold_code: 'CLASS2_HELD_LINK_QUESTION';
  /** WALL-17985 7(a): held link questions count 0 against either side until answered. */
  counts: 0;
  after_round?: 2 | 3 | 4;
  reader?: 'GLM' | 'LUNA' | 'ADMIN_STEP2';
}

export interface BadTestimonyValidationResult {
  raised_count: number;
  kept_count: number;
  rejected_count: number;
  held_link_question_count: number;
  kept: BadTestimonyValidatedEntry[];
  rejected: BadTestimonyRejectedEntry[];
  held_link_questions: BadTestimonyHeldLinkQuestion[];
  diagnostics: BadTestimonyDiagnostic[];
  reject_counts_by_code_side_class: Record<string, Record<string, Record<string, number>>>;
  kept_counts_by_side_and_class: Record<BadTestimonySide, Record<string, number>>;
}

export interface BadTestimonyMissedClass1Candidate {
  flag_id: string;
  flag_type: 'FLAG_MISSED_CLASS1';
  backup_entry: BadTestimonyValidatedEntry;
}

export interface BadTestimonyBackupAuditFlag {
  step1_idx: number;
  flag_type: 'FLAG_FALSE_POSITIVE' | 'FLAG_CLASS_OR_CURE';
  reason_code: string;
  evidence_quote: string;
  suggested_curing_quote: string | null;
  explanation: string;
  evidence_verified: boolean;
  layers?: FourLayers | null;
  statement?: string;
}

export interface BadTestimonySendBackDecision {
  step1_idx: number;
  action: 'KEEP' | 'REVISE' | 'WITHDRAW';
  rationale: string;
  updated_entry: Record<string, unknown> | null;
  layers?: FourLayers | null;
  statement?: string;
}

export interface BadTestimonyMissedClass1Decision {
  flag_id: string;
  action: 'ACCEPT' | 'REJECT';
  rationale: string;
  accepted_entry: Record<string, unknown> | null;
  layers?: FourLayers | null;
  changed_because?: string;
  /** Set by code where it takes an ACCEPT as REJECT, with why. */
  refused_by_code?: string;
}

export interface BadTestimonyAttemptRecord {
  attempt_num: number;
  status: 'OK' | 'FAILED';
  error: string | null;
  http_status: number | null;
  finish_reason: string | null;
  raw_text: string;
  elapsed_ms: number;
  prompt_tokens: number;
  completion_tokens: number;
  repair_note?: string | null;
}

export interface BadTestimonyCallRecord {
  role:
    | 'ADMIN_STEP1'
    | 'BACKUP_STEP1'
    | 'BACKUP_AUDIT_STEP2'
    | 'BACKUP_LINK_QUESTION'
    | 'ADMIN_SENDBACK_STEP2'
    | 'ORDER7_POSTURE'
    | 'ORDER7_SORT'
    | 'ORDER7_KEYSTONE';
  model: string;
  fam: ProviderFamily;
  attempt_status: 'OK' | 'NO_RESULT' | 'SKIPPED';
  attempts: BadTestimonyAttemptRecord[];
  parsed_count: number | null;
  error: string | null;
  repair_note?: string | null;
  /** Record only (WALL-17470): decisions of this reply that did not carry their layers. */
  decisions_without_layers?: string[];
  /** Commit 10 (WALL-17559 #1 / WALL-17561 #1): true when layers send-back failed, was cut, or lacked step time. */
  layers_sendback_failed?: boolean;
  /** Entries whose refusal was sent back for the layer that fails, where the call failed: they stay as they were. */
  refusals_held?: number[];
}

export interface Order7FourLayers {
  l1: string;
  l2: string;
  l3: string;
  links?: Record<string, string> | string;
  l4: string;
  /** How the layers lead to the sort (`decision_statements.ts`). */
  statement?: string;
}

export type Order7SortVerdict = 'LINE' | 'STATED' | 'OTHER';

export interface Order7SortItem {
  num: number;
  sort: Order7SortVerdict;
  person: string;
  /** The reader sorted a fact of two parts by its first part (`two_part_fact.ts`). */
  split?: boolean;
  /** A split that the code did not take: the sort that the reader gave, and why. */
  split_refused?: { sort: Order7SortVerdict; why: string };
  layers: Order7FourLayers;
  /** Separate sorting note where no row is laid and fewer than two lower layers are shown (WALL-17761 #2 / 17766 #2). */
  note?: string;
  /** True when kept in SORT as a no-row-laid sorting note (never printed/stored as [L4]). */
  no_row_laid?: boolean;
  sort_status_label?: 'NO ROW LAID' | 'NOT ENTERED: NO LAYERS';
  not_entered_no_layers?: boolean;
  not_entered_reason?: string;
}

export interface Order7FactSortRecord {
  num: number;
  side: BadTestimonySide;
  fact: string;
  rows_laid: string;
  terra_c: Order7SortItem | null;
  terra_d: Order7SortItem | null;
  agreed_line: boolean;
}

export interface Order7PostureSignState {
  terra_c_accepted: boolean;
  terra_c_reply: string;
  terra_d_accepted: boolean;
  terra_d_reply: string;
}

export interface Order7SortState {
  facts_hash: string;
  topic: string;
  status: 'COMPLETED' | 'INCOMPLETE' | 'NO_FACTS';
  terra_c_status: 'OK' | 'NO_RESULT' | 'SKIPPED';
  terra_d_status: 'OK' | 'NO_RESULT' | 'SKIPPED';
  facts: Order7FactSortRecord[];
  agreed_line_facts_by_side: Record<BadTestimonySide, string[]>;
  held_sendback_error?: boolean;
  layers_enforced?: boolean;
  /** Sides whose quoted rows could not be laid when this sort ran (no check of the quotations yet, or lookup failed). */
  quoted_rows_missing_sides?: BadTestimonySide[];
}

export interface Order7KeystoneItem {
  num: number;
  answer: 'YES' | 'NO';
  grants: 'YES' | 'NO';
  fact: number | null;
  line: string;
  layers: Order7FourLayers;
}

export interface Order7JoinedLineRecord {
  side: BadTestimonySide;
  keystone_id: string;
  line_num: number;
  round: BadTestimonyRoundKey;
  line: string;
  row_ref: string;
  /** Rows of `row_ref` that stand in a link the other side's keystone names, each with that link ("D2"). */
  row_links?: Array<{ ref: string; link: string }>;
  facts: string[];
  terra_c_fact: string;
  terra_d_fact: string;
  terra_c_layers: Order7FourLayers;
  terra_d_layers: Order7FourLayers;
  l1_kjv_verses?: Array<{ ref: string; text: string }>;
  /** WALL-17348 F5: canonical lower-case keys whose kjv_verses lookup failed after retry (omit added [L1] line). */
  l1_kjv_lookup_failed_keys?: string[];
}

export interface Order7DisputedLineRecord {
  side: BadTestimonySide;
  keystone_id: string;
  line_num: number;
  round: BadTestimonyRoundKey;
  line: string;
  terra_c_joined: boolean;
  terra_d_joined: boolean;
  terra_c_layers: Order7FourLayers;
  terra_d_layers: Order7FourLayers;
}

export interface Order7NotEnteredNoLayersRecord {
  side: BadTestimonySide;
  keystone_id: string;
  line_num: number;
  round: BadTestimonyRoundKey;
  line: string;
  readers: Array<'First reading' | 'Second reading'>;
  reason: 'NOT ENTERED: NO LAYERS';
}

/** A line on which both readers answer that the side's own words speak against its own keystone. */
export interface Order7OwnWordsLineRecord {
  side: BadTestimonySide;
  keystone_id: string;
  line_num: number;
  round: BadTestimonyRoundKey;
  line: string;
  terra_c_layers: Order7FourLayers;
  terra_d_layers: Order7FourLayers;
  l1_kjv_verses?: Array<{ ref: string; text: string }>;
  l1_kjv_lookup_failed_keys?: string[];
}

/** What each reader answered on a numbered line, kept for every line. */
export interface Order7ReaderAnswerRecord {
  line_num: number;
  round: BadTestimonyRoundKey;
  line: string;
  terra_c: { answer: 'YES' | 'NO'; grants: 'YES' | 'NO'; fact: number | null; layers: Order7FourLayers } | null;
  terra_d: { answer: 'YES' | 'NO'; grants: 'YES' | 'NO'; fact: number | null; layers: Order7FourLayers } | null;
}

export interface Order7KeystoneSideState {
  side: BadTestimonySide;
  keystone_id: string;
  line_facts: string[];
  status: 'COMPLETED' | 'INCOMPLETE' | 'SKIPPED_NO_LINE_FACTS' | 'SKIPPED_NO_LINES';
  terra_c_status: 'OK' | 'NO_RESULT' | 'SKIPPED';
  terra_d_status: 'OK' | 'NO_RESULT' | 'SKIPPED';
  keystone_verified?: boolean;
  joined_lines: Order7JoinedLineRecord[];
  disputed_lines: Order7DisputedLineRecord[];
  not_entered_no_layers_lines?: Order7NotEnteredNoLayersRecord[];
  held_sendback_error?: boolean;
  /** Present only with KEYSTONE_OWN_WORDS_CONCEDE_ENABLED. Lines also in `joined_lines` stand there only. */
  own_words_lines?: Order7OwnWordsLineRecord[];
  reader_answers?: Order7ReaderAnswerRecord[];
}

export type BadTestimonySignOffRole = 'blind_judge' | 'central_enforcer' | 'final_oversight';

export interface BadTestimonySignOffRecord {
  seat: string;
  role: BadTestimonySignOffRole;
  model: string;
  stage: string;
  reviewed: boolean;
  retry_used: boolean;
  required_entry_ids: string[];
  acknowledged_entry_ids: string[];
  missing_entry_ids: string[];
  passed_over_lines: string[];
  status: 'SIGNED_OFF' | 'PASSED_OVER' | 'UNANSWERED' | 'DELIVERED' | 'NOT_TESTED';
  note: string;
  at: string;
}

export interface Phase2LayerConsequenceRecord {
  after_round?: 2 | 3 | 4 | null;
  phase:
    | 'P1_ADMIN'
    | 'P1_BACKUP'
    | 'P2_BACKUP'
    | 'P3_ADMIN'
    | 'P5_RESPONSE'
    | 'CENTRAL_ENFORCER'
    | 'FINAL_OVERSIGHT'
    | 'MID_DEBATE_GRANTS';
  reader: 'GLM' | 'LUNA' | 'CENTRAL_ENFORCER' | 'FINAL_OVERSIGHT' | 'MID_DEBATE_GRANTS';
  id: string;
  side: BadTestimonySide | 'BOTH' | 'SIDE NOT READABLE';
  round?: BadTestimonyRoundKey | null;
  class?: BadTestimonyClass | null;
  quote: string;
  step1_idx?: number | null;
  action?: string | null;
  mark:
    | 'NOT ENTERED: NO LAYERS'
    | 'STANDS: OBJECTION HAD NO LAYERS'
    | 'WITHDRAWAL IGNORED: NO LAYERS'
    | 'NOT TAKEN: NO LAYER NAMED'
    | 'HELD: SEND-BACK CALL FAILED';
  reason?: string | null;
}

export interface Phase2LinkStepItem {
  side: BadTestimonySide;
  link: number;
  further_fact: string;
  shown_with_topic_open: 'YES' | 'NO' | 'NONE';
  shown_by: string[];
  why_not: string;
  form_issues?: string[];
}

export interface Class2LinkQuestionDecision {
  num: number;
  after_round: 2 | 3 | 4;
  side: BadTestimonySide;
  round: BadTestimonyRoundKey;
  quote: string;
  answer: 'LEADS' | 'NO LINK SHOWN' | null;
  unlinked: string | null;
  layers: FourLayers | null;
  outcome: 'CLEARED_LEADS' | 'CONFIRMED_NO_LINK_SHOWN' | 'HELD';
  counts: 0 | 1;
  sendback_used: boolean;
  reason_held?: string;
}

export interface Phase2RoundReadingRecord {
  after_round: 2 | 3 | 4;
  p5_admin?: BadTestimonyCallRecord | null;
  p5_backup?: BadTestimonyCallRecord | null;
  p1_admin?: BadTestimonyCallRecord | null;
  p1_backup?: BadTestimonyCallRecord | null;
  p1_admin_validation?: BadTestimonyValidationResult | null;
  p1_backup_validation?: BadTestimonyValidationResult | null;
  /** Circular Step Draft 5 (`97926f155` s4): form-only P1 `link_steps` stored & printed with the reading. */
  p1_admin_link_steps?: Phase2LinkStepItem[];
  p1_backup_link_steps?: Phase2LinkStepItem[];
  missed_class1_candidates?: BadTestimonyMissedClass1Candidate[];
  p2_backup_audit?: BadTestimonyCallRecord | null;
  p2_backup_flags?: BadTestimonyBackupAuditFlag[];
  p3_admin_sendback?: BadTestimonyCallRecord | null;
  p3_admin_decisions?: BadTestimonySendBackDecision[];
  p3_admin_missed_class1_decisions?: BadTestimonyMissedClass1Decision[];
  p3_admin_validation?: BadTestimonyValidationResult | null;
  class2_link_question_call?: BadTestimonyCallRecord | null;
  class2_link_question_decisions?: Class2LinkQuestionDecision[];
  status?: 'IN_PROGRESS' | 'COMPLETED' | 'INCOMPLETE';
}

export interface Phase2PendingStepState {
  after_round: 2 | 3 | 4;
  p1_admin_validation: BadTestimonyValidationResult | null;
  p1_backup_validation: BadTestimonyValidationResult | null;
  missed_class1_candidates: BadTestimonyMissedClass1Candidate[];
  facts_marked_not_stated?: string[];
  /** Item 6: checkpointed sub-phase inside Step 1 when P5 runs before P1. */
  step1_p5_done?: boolean;
  /** Items 5 & 18: snapshot of phase2_ledger before this round's reading started for atomic rollback on failure. */
  pre_reading_ledger?: Phase2LedgerEntry[];
  /** Item G (WALL-17109 #2): post-P5 ledger snapshot kept when P5 finished and a later step (P1/P2/P3) fails. */
  post_p5_ledger?: Phase2LedgerEntry[];
  /** Items 7 & 18: when P1 or P5 fails after Round 4, skip P2/P3/matching in Step 2 but still run P4. */
  skip_p2_p3_match?: boolean;
  /** Item 6: checkpointed sub-phase inside Step 2 so P2 -> P3 -> P4 never overrun Vercel 800s. */
  step2_sub_phase?: 'P2' | 'P3' | 'P4';
  p2_record?: BadTestimonyCallRecord | null;
  p2_flags?: BadTestimonyBackupAuditFlag[];
  /** Item E (WALL-17092 #3 / WALL-17094): per-reader P1 retry state across separate Vercel invocations. */
  p1_admin_record?: BadTestimonyCallRecord | null;
  p1_backup_record?: BadTestimonyCallRecord | null;
  p1_admin_attempts_done?: number;
  p1_backup_attempts_done?: number;
  /** Item C (WALL-17040): buffered P1 refusal notes committed only when this reading completes (dropped on rollback). */
  p1_refusal_notes?: string[];
}

export interface BadTestimonyDashboardState {
  enabled: boolean;
  zero_verdict_authority: true;
  prompts_status: 'PART_A_APPROVED_PART_B_PENDING' | 'EMPTY_SLOTS_PENDING_APPROVAL' | 'CUSTOM_OVERRIDE';
  status:
    | 'DISABLED'
    | 'STEP1_COMPLETE'
    | 'COMPLETED'
    | 'PART_A_ONLY'
    | 'BACKUP_ONLY'
    | 'NOT_MADE'
    | 'NO_RESULT'
    | 'SKIPPED_NO_ROUNDS'
    | 'SKIPPED_UNAPPROVED_PROMPT_SLOT';
  config: BadTestimonyDashboardConfig;
  keystone_grants_entries: BadTestimonyKeystoneGrantsEntry[];
  admin_step1: BadTestimonyCallRecord | null;
  backup_step1: BadTestimonyCallRecord | null;
  admin_step1_validation: BadTestimonyValidationResult | null;
  backup_step1_validation: BadTestimonyValidationResult | null;
  missed_class1_candidates: BadTestimonyMissedClass1Candidate[];
  step2_skipped_reason: string | null;
  backup_audit_step2: BadTestimonyCallRecord | null;
  backup_audit_flags: BadTestimonyBackupAuditFlag[];
  admin_sendback_step2: BadTestimonyCallRecord | null;
  admin_sendback_decisions: BadTestimonySendBackDecision[];
  admin_sendback_missed_class1_decisions: BadTestimonyMissedClass1Decision[];
  admin_step2_validation: BadTestimonyValidationResult | null;
  final_entries: BadTestimonyValidatedEntry[];
  warnings: string[];
  sign_offs: BadTestimonySignOffRecord[];
  // Draft 11 Slice (a) persistent ledger, entered concedes, reading notes, and checkpointed step state
  phase2_ledger?: Phase2LedgerEntry[];
  phase2_entered_conceded?: EnteredConcededLinkRef[];
  /** What each side took back in its own words, as the two readers read it after Round 4. */
  steps_taken_back?: Partial<Record<BadTestimonySide, StepSideState>>;
  phase2_reading_notes?: string[];
  /** Item C (WALL-17040): internal deterministic refusal visibility notes (never printed on Judges Page or Student Report). */
  phase2_refusal_notes?: string[];
  /** WALL-17431..17442: unnumbered [L2] words resolved by narrow form (c) and appended to the readers' sheet. */
  unnumbered_l2_added?: UnnumberedL2AddedWord[];
  /** Circular Step Draft 5 (`97926f155` s3A): decoded word-form lines from original_words appended outside 40,000-char cap. */
  word_form_lines?: string[];
  /** Circular Step Draft 5 (`97926f155` s4): form-only P1 `link_steps` stored & printed with the reading. */
  admin_step1_link_steps?: Phase2LinkStepItem[];
  backup_step1_link_steps?: Phase2LinkStepItem[];
  /** WALL-17488 B2: internal memory of CLASS 3 lines shown to Luna in P2 carrying a readable flag (never printed). */
  backup_objected_lines?: Array<{ side: BadTestimonySide; quote: string }>;
  phase2_pending_step?: Phase2PendingStepState | null;
  facts_marked_not_stated?: string[];
  // Draft 11 Slice (b) persistent judge acknowledgments, sealed statements, violations, records, and oversight V4/V5 state
  phase2_judge_acknowledgments?: Record<string, JudgeAcknowledgmentItem[]>;
  phase2_judge_ack_missing?: Record<string, number[]>;
  phase2_sealed_statements?: Record<string, JudgeStatementEntry[]>;
  phase2_judge_violations?: Record<string, Phase2ViolationStatement[]>;
  phase2_judge_records?: Record<string, string>;
  phase2_p6_audited_seats?: string[];
  /** Commit 6 (WALL-17506 / WALL-17511 #3(d)): per-seat P6 reader audit records (raw reply, finish_reason, parsed_ok, complete). */
  phase2_p6_audit_records?: Record<string, Phase2P6SeatAuditRecord>;
  /** Commit 6 (WALL-17515 (d)): per-round P1/P2/P3/P5 call records & parsed metadata keyed by R2/R3/R4 (keeps every reading, not just the last). */
  phase2_readings_by_round?: Partial<Record<'R2' | 'R3' | 'R4', Phase2RoundReadingRecord>>;
  /** Commit 10 (WALL-17550 #2, #3(b)): entries/objections/withdrawals dropped after layers send-back (operator page + stored record only). */
  dropped_layer_decisions?: Phase2LayerConsequenceRecord[];
  /** Commit 10 (WALL-17559 #1 / WALL-17561 #1): decisions held when layers send-back failed or lacked step time. */
  held_layer_decisions?: Phase2LayerConsequenceRecord[];
  /** WALL-17985 7(a): Class 2 two-layer [L4] blocks held as link questions (counts 0; gated behind CLASS2_LINK_QUESTION_ENABLED). */
  class2_held_link_questions?: BadTestimonyHeldLinkQuestion[];
  /** WALL-17985 7(b) (`2fb8771a2`): standalone backup Link Question call & verified outcomes (gated behind CLASS2_LINK_QUESTION_ENABLED). */
  class2_link_question_call?: BadTestimonyCallRecord | null;
  class2_link_question_decisions?: Class2LinkQuestionDecision[];
  phase2_oversight_ack?: JudgeAcknowledgmentItem[];
  phase2_oversight_ack_missing?: number[];
  phase2_oversight_concede_answers?: JudgeConcedeAnswer[];
  phase2_oversight_concede_missing?: string[];
  phase2_oversight_sendback_not_reached?: boolean;
  phase2_oversight_violation_reviews?: Phase2OversightViolationReview[];
  phase2_central_concede_answers?: JudgeConcedeAnswer[];
  /** While an override check or its send-back waits for the next step: the conversation of the enforcer it belongs to. */
  override_threads?: Partial<Record<'central_enforcer' | 'final_oversight', Array<{ role: string; content: string }>>>;
  phase2_central_concede_missing?: string[];
  phase2_central_sendback_not_reached?: boolean;
  phase2_oversight_pending_findings?: Record<string, OversightPendingFinding[]>;
  phase2_oversight_answers?: Record<string, JudgeOversightAnswer[]>;
  /** Draft 11 Slice (d) G1: hydrated student report snapshot persisted after Rounds 2/3/4 and final persist ONLY when studentViewEnabled is true. */
  student_report?: StudentBadTestimonyReportPayload | null;
  /** Order 7 (WALL-17293..17299): dedicated dual terra-C / terra-D posture, sort, and keystone-join records. */
  order7_posture?: Order7PostureSignState | null;
  order7_sort?: Order7SortState | null;
  order7_keystone?: Partial<Record<BadTestimonySide, Order7KeystoneSideState>>;
  /** Between two steps only: the Round 4 keystone readings made beside the other readings of that round. */
  order7_beside?: Order7ReadBeside;
  completed_at: string | null;
}

export interface Order7ReadBeside {
  order7Posture: Order7PostureSignState | null;
  order7Sort: Order7SortState;
  order7Keystone: Partial<Record<BadTestimonySide, Order7KeystoneSideState>>;
  keystoneDecisions: Phase2KeystoneConcedeDecision[];
  warnings: string[];
  /** The notes of a side whose reading is not complete, before the words on the entries of the round. */
  notes: string[];
  /** Whole-rounds keystone joins already computed beside Step 1, preserved if STEP2 re-reads line facts alone. */
  wholeRounds?: Partial<Record<BadTestimonySide, WholeRoundsJoin>>;
}

export const PENDING_APPROVAL_BAD_TESTIMONY_PROMPTS: Readonly<BadTestimonyDashboardPrompts> = {
  step1SystemPrompt: DASHBOARD_ADMIN_STEP1_PROMPT_SLOT,
  backupAuditSystemPrompt: DASHBOARD_BACKUP_AUDIT_PROMPT_SLOT,
  adminSendBackSystemPrompt: DASHBOARD_ADMIN_SENDBACK_PROMPT_SLOT,
  judgeHeader: DASHBOARD_JUDGE_HEADER_SLOT,
  keystoneQuestion: DASHBOARD_KEYSTONE_QUESTION_SLOT,
  signOffRetryPrompt: DASHBOARD_SIGNOFF_RETRY_PROMPT_SLOT,
  keystoneP4Prompt: DASHBOARD_KEYSTONE_P4_PROMPT_SLOT,
  responseP5Prompt: DASHBOARD_RESPONSE_P5_PROMPT_SLOT,
};

export const DEFAULT_BAD_TESTIMONY_DASHBOARD_CONFIG: Readonly<BadTestimonyDashboardConfig> = {
  enabled: false,
  partAEnabled: false,
  partBEnabled: false,
  statementEnabled: false,
  enforceSignOffRetry: false,
  acknowledgmentEnabled: false,
  statementHeldAgainstGradesEnabled: false,
  violationStatementsEnabled: false,
  readingsEnabled: false,
  concedeByCountEnabled: false,
  debatersEntriesEnabled: false,
  studentViewEnabled: false,
  order7KeystoneConcedeEnabled: false,
  order7LayersEnforcementEnabled: false,
  adminModel: DEFAULT_BAD_TESTIMONY_ADMIN_MODEL,
  adminFam: DEFAULT_BAD_TESTIMONY_ADMIN_FAM,
  backupModel: DEFAULT_BAD_TESTIMONY_BACKUP_MODEL,
  backupFam: DEFAULT_BAD_TESTIMONY_BACKUP_FAM,
  order7Model: DEFAULT_ORDER7_KEYSTONE_MODEL,
  order7Fam: DEFAULT_ORDER7_KEYSTONE_FAM,
  maxSendBackPasses: DEFAULT_BAD_TESTIMONY_MAX_SENDBACK_PASSES,
  maxSignOffRetries: DEFAULT_BAD_TESTIMONY_MAX_SIGNOFF_RETRIES,
  adminMaxTokens: DEFAULT_BAD_TESTIMONY_ADMIN_MAX_TOKENS,
  adminTemperature: DEFAULT_BAD_TESTIMONY_ADMIN_TEMPERATURE,
  adminTimeoutMs: DEFAULT_BAD_TESTIMONY_ADMIN_TIMEOUT_MS,
  backupMaxCompletionTokens: DEFAULT_BAD_TESTIMONY_BACKUP_MAX_COMPLETION_TOKENS,
  backupTimeoutMs: DEFAULT_BAD_TESTIMONY_BACKUP_TIMEOUT_MS,
  order7MaxCompletionTokens: DEFAULT_ORDER7_KEYSTONE_MAX_COMPLETION_TOKENS,
  order7TimeoutMs: DEFAULT_ORDER7_KEYSTONE_TIMEOUT_MS,
  prompts: null,
};

export function inferDashboardProviderFamily(model: string): ProviderFamily {
  const m = String(model || '').trim().toLowerCase();
  if (/^(?:z-ai\/|zai\/|zhipu\/)?glm-/.test(m)) return 'zai';
  if (/^(?:openai\/)?gpt-/.test(m)) return 'openai';
  if (/^(?:anthropic\/)?claude-/.test(m)) return 'anthropic';
  if (/^(?:google\/|models\/)?gemini-/.test(m)) return 'gemini';
  if (/^(?:x-ai\/)?grok-/.test(m)) return 'grok';
  if (/^(?:deepseek\/)?deepseek-/.test(m)) return 'deepseek';
  if (/^(?:xiaomi\/)?mimo-/.test(m)) return 'mimo';
  if (/^(?:qwen\/)?qwen/.test(m)) return 'qwen';
  if (/^(?:meta\/)?muse-/.test(m)) return 'meta';
  if (/^(?:global\.|us\.|eu\.|ap\.)?(?:amazon[./])?ergo-/.test(m)) return 'bedrock';
  if (/^(?:minimax\/)?minimax-m\d/.test(m)) return 'minimax';
  if (/^(?:(?:moonshot|moonshotai)\/)?kimi-/.test(m)) return 'moonshot';
  return 'openrouter';
}

function readDashboardEnv(
  key: string,
  envOverride?: Record<string, string | undefined>,
): string | undefined {
  if (envOverride && Object.prototype.hasOwnProperty.call(envOverride, key)) {
    return envOverride[key];
  }
  const g = globalThis as {
    process?: { env?: Record<string, string | undefined> };
    Deno?: { env?: { get(k: string): string | undefined } };
  };
  if (g.Deno?.env && typeof g.Deno.env.get === 'function') {
    try {
      return g.Deno.env.get(key);
    } catch {
      return undefined;
    }
  }
  return g.process?.env?.[key];
}

/**
 * Default-OFF switch for WALL-17985 7(a): when true, Class 2 quotes inside a
 * marked [L4] block with >= 2 lower layers are marked as held link questions
 * (counts 0) instead of silently rejected under CLASS2_MARKED_L4_INF_GE2_LAYERS.
 */
export function class2LinkQuestionEnabled(
  envOverride?: Record<string, string | undefined>,
): boolean {
  const raw = readDashboardEnv('CLASS2_LINK_QUESTION_ENABLED', envOverride);
  return raw != null && /^(?:1|true|yes|on)$/i.test(raw.trim());
}

export function mergeHeldLinkQuestions(
  existing: BadTestimonyHeldLinkQuestion[] | undefined,
  additions: BadTestimonyHeldLinkQuestion[],
): BadTestimonyHeldLinkQuestion[] {
  const out: BadTestimonyHeldLinkQuestion[] = [...(existing || [])];
  const seen = new Set(
    out.map(
      h =>
        `${h.after_round ?? ''}|${h.reader ?? ''}|${h.entry.side}|${h.entry.round}|${normText(h.entry.quote)}`,
    ),
  );
  for (const h of additions) {
    const key = `${h.after_round ?? ''}|${h.reader ?? ''}|${h.entry.side}|${h.entry.round}|${normText(h.entry.quote)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(h);
  }
  return out;
}

export function resolveBadTestimonyDashboardConfig(
  override?: BadTestimonyDashboardRequestOptions | null,
  envOverride?: Record<string, string | undefined>,
): BadTestimonyDashboardConfig {
  const envEnabledRaw = readDashboardEnv('BAD_TESTIMONY_DASHBOARD_ENABLED', envOverride);
  const envEnabled = envEnabledRaw != null && /^(?:1|true|yes|on)$/i.test(envEnabledRaw.trim());
  const enabled =
    typeof override?.enabled === 'boolean'
      ? override.enabled
      : envEnabled || DEFAULT_BAD_TESTIMONY_DASHBOARD_CONFIG.enabled;
  const partAEnabled =
    typeof override?.partAEnabled === 'boolean' ? override.partAEnabled : enabled;
  // W4 polish: `enabled: true` alone does NOT auto-enable Part B; Part B stays OFF unless explicitly enabled.
  const partBEnabled =
    typeof override?.partBEnabled === 'boolean'
      ? override.partBEnabled
      : DEFAULT_BAD_TESTIMONY_DASHBOARD_CONFIG.partBEnabled;
  const envStmtRaw = readDashboardEnv('BAD_TESTIMONY_STATEMENT_ENABLED', envOverride);
  const envStmt = envStmtRaw != null && /^(?:1|true|yes|on)$/i.test(envStmtRaw.trim());
  const statementEnabled =
    typeof override?.statementEnabled === 'boolean'
      ? override.statementEnabled
      : envStmt || DEFAULT_BAD_TESTIMONY_DASHBOARD_CONFIG.statementEnabled;
  // Phase II structural retry gate: strictly OFF in Phase I read-only mode (WALL-16698).
  const enforceSignOffRetry =
    typeof override?.enforceSignOffRetry === 'boolean'
      ? override.enforceSignOffRetry
      : DEFAULT_BAD_TESTIMONY_DASHBOARD_CONFIG.enforceSignOffRetry;

  // Draft 11 Part Three #9: 7 independent Phase II switches, all default false
  const readBoolSwitch = (
    overrideVal: boolean | undefined,
    envKey: string,
    defaultVal: boolean,
  ): boolean => {
    if (typeof overrideVal === 'boolean') return overrideVal;
    const raw = readDashboardEnv(envKey, envOverride);
    if (raw != null && /^(?:1|true|yes|on)$/i.test(raw.trim())) return true;
    return defaultVal;
  };
  const acknowledgmentEnabled = readBoolSwitch(
    override?.acknowledgmentEnabled,
    'BAD_TESTIMONY_ACKNOWLEDGMENT_ENABLED',
    DEFAULT_BAD_TESTIMONY_DASHBOARD_CONFIG.acknowledgmentEnabled,
  );
  const statementHeldAgainstGradesEnabled = readBoolSwitch(
    override?.statementHeldAgainstGradesEnabled,
    'BAD_TESTIMONY_STATEMENT_HELD_ENABLED',
    DEFAULT_BAD_TESTIMONY_DASHBOARD_CONFIG.statementHeldAgainstGradesEnabled,
  );
  const violationStatementsEnabled = readBoolSwitch(
    override?.violationStatementsEnabled,
    'BAD_TESTIMONY_VIOLATIONS_ENABLED',
    DEFAULT_BAD_TESTIMONY_DASHBOARD_CONFIG.violationStatementsEnabled,
  );
  const readingsEnabled = readBoolSwitch(
    override?.readingsEnabled,
    'BAD_TESTIMONY_READINGS_ENABLED',
    DEFAULT_BAD_TESTIMONY_DASHBOARD_CONFIG.readingsEnabled,
  );
  const concedeByCountEnabled = readBoolSwitch(
    override?.concedeByCountEnabled,
    'BAD_TESTIMONY_CONCEDE_BY_COUNT_ENABLED',
    DEFAULT_BAD_TESTIMONY_DASHBOARD_CONFIG.concedeByCountEnabled,
  );
  const debatersEntriesEnabled = readBoolSwitch(
    override?.debatersEntriesEnabled,
    'BAD_TESTIMONY_DEBATERS_ENTRIES_ENABLED',
    DEFAULT_BAD_TESTIMONY_DASHBOARD_CONFIG.debatersEntriesEnabled,
  );
  const studentViewEnabled = readBoolSwitch(
    override?.studentViewEnabled,
    'BAD_TESTIMONY_STUDENT_VIEW_ENABLED',
    DEFAULT_BAD_TESTIMONY_DASHBOARD_CONFIG.studentViewEnabled,
  );
  const order7KeystoneConcedeEnabled = readBoolSwitch(
    override?.order7KeystoneConcedeEnabled,
    'ORDER7_KEYSTONE_CONCEDE_ENABLED',
    DEFAULT_BAD_TESTIMONY_DASHBOARD_CONFIG.order7KeystoneConcedeEnabled,
  );
  const order7LayersEnforcementEnabled = readBoolSwitch(
    override?.order7LayersEnforcementEnabled,
    'ORDER7_LAYERS_ENFORCEMENT_ENABLED',
    DEFAULT_BAD_TESTIMONY_DASHBOARD_CONFIG.order7LayersEnforcementEnabled,
  );

  const adminModel =
    (typeof override?.adminModel === 'string' && override.adminModel.trim()) ||
    (readDashboardEnv('BAD_TESTIMONY_ADMIN_MODEL', envOverride) || '').trim() ||
    DEFAULT_BAD_TESTIMONY_ADMIN_MODEL;
  const backupModel =
    (typeof override?.backupModel === 'string' && override.backupModel.trim()) ||
    (readDashboardEnv('BAD_TESTIMONY_BACKUP_MODEL', envOverride) || '').trim() ||
    DEFAULT_BAD_TESTIMONY_BACKUP_MODEL;
  const order7Model =
    (typeof override?.order7Model === 'string' && override.order7Model.trim()) ||
    (readDashboardEnv('ORDER7_KEYSTONE_MODEL', envOverride) || '').trim() ||
    DEFAULT_ORDER7_KEYSTONE_MODEL;

  const adminFam = override?.adminFam || inferDashboardProviderFamily(adminModel);
  const backupFam = override?.backupFam || inferDashboardProviderFamily(backupModel);
  const order7Fam = override?.order7Fam || inferDashboardProviderFamily(order7Model);

  const rawPasses =
    typeof override?.maxSendBackPasses === 'number' && Number.isFinite(override.maxSendBackPasses)
      ? Math.floor(override.maxSendBackPasses)
      : DEFAULT_BAD_TESTIMONY_MAX_SENDBACK_PASSES;
  const maxSendBackPasses = Math.max(0, Math.min(1, rawPasses));

  const rawSignOffRetries =
    typeof override?.maxSignOffRetries === 'number' && Number.isFinite(override.maxSignOffRetries)
      ? Math.floor(override.maxSignOffRetries)
      : DEFAULT_BAD_TESTIMONY_MAX_SIGNOFF_RETRIES;
  // Hard cap at 1 retry ask per WALL-16512 #5 / WALL-16695 #4.
  const maxSignOffRetries = Math.max(0, Math.min(1, rawSignOffRetries));

  const adminMaxTokens =
    typeof override?.adminMaxTokens === 'number' && override.adminMaxTokens > 0
      ? Math.floor(override.adminMaxTokens)
      : DEFAULT_BAD_TESTIMONY_ADMIN_MAX_TOKENS;
  const adminTemperature =
    typeof override?.adminTemperature === 'number' && Number.isFinite(override.adminTemperature)
      ? override.adminTemperature
      : DEFAULT_BAD_TESTIMONY_ADMIN_TEMPERATURE;
  const adminTimeoutMs =
    typeof override?.adminTimeoutMs === 'number' && override.adminTimeoutMs > 0
      ? Math.floor(override.adminTimeoutMs)
      : DEFAULT_BAD_TESTIMONY_ADMIN_TIMEOUT_MS;
  const backupMaxCompletionTokens =
    typeof override?.backupMaxCompletionTokens === 'number' && override.backupMaxCompletionTokens > 0
      ? Math.floor(override.backupMaxCompletionTokens)
      : DEFAULT_BAD_TESTIMONY_BACKUP_MAX_COMPLETION_TOKENS;
  const backupTimeoutMs =
    typeof override?.backupTimeoutMs === 'number' && override.backupTimeoutMs > 0
      ? Math.floor(override.backupTimeoutMs)
      : DEFAULT_BAD_TESTIMONY_BACKUP_TIMEOUT_MS;
  const order7MaxCompletionTokens =
    typeof override?.order7MaxCompletionTokens === 'number' && override.order7MaxCompletionTokens > 0
      ? Math.floor(override.order7MaxCompletionTokens)
      : DEFAULT_ORDER7_KEYSTONE_MAX_COMPLETION_TOKENS;
  const order7TimeoutMs =
    typeof override?.order7TimeoutMs === 'number' && override.order7TimeoutMs > 0
      ? Math.floor(override.order7TimeoutMs)
      : DEFAULT_ORDER7_KEYSTONE_TIMEOUT_MS;

  const rawPrompts = override?.prompts as Partial<BadTestimonyDashboardPrompts> | null | undefined;
  const prompts =
    rawPrompts && typeof rawPrompts === 'object'
      ? {
          step1SystemPrompt: String(rawPrompts.step1SystemPrompt ?? DASHBOARD_ADMIN_STEP1_PROMPT_SLOT),
          backupAuditSystemPrompt: String(rawPrompts.backupAuditSystemPrompt ?? DASHBOARD_BACKUP_AUDIT_PROMPT_SLOT),
          adminSendBackSystemPrompt: String(rawPrompts.adminSendBackSystemPrompt ?? DASHBOARD_ADMIN_SENDBACK_PROMPT_SLOT),
          judgeHeader: String(rawPrompts.judgeHeader ?? DASHBOARD_JUDGE_HEADER_SLOT),
          keystoneQuestion: String(rawPrompts.keystoneQuestion ?? DASHBOARD_KEYSTONE_QUESTION_SLOT),
          signOffRetryPrompt: String(rawPrompts.signOffRetryPrompt ?? DASHBOARD_SIGNOFF_RETRY_PROMPT_SLOT),
          keystoneP4Prompt: String(rawPrompts.keystoneP4Prompt ?? DASHBOARD_KEYSTONE_P4_PROMPT_SLOT),
          responseP5Prompt: String(rawPrompts.responseP5Prompt ?? DASHBOARD_RESPONSE_P5_PROMPT_SLOT),
        }
      : null;

  return {
    enabled,
    partAEnabled,
    partBEnabled,
    statementEnabled,
    enforceSignOffRetry,
    acknowledgmentEnabled,
    statementHeldAgainstGradesEnabled,
    violationStatementsEnabled,
    readingsEnabled,
    concedeByCountEnabled,
    debatersEntriesEnabled,
    studentViewEnabled,
    order7KeystoneConcedeEnabled,
    order7LayersEnforcementEnabled,
    adminModel,
    adminFam,
    backupModel,
    backupFam,
    order7Model,
    order7Fam,
    maxSendBackPasses,
    maxSignOffRetries,
    adminMaxTokens,
    adminTemperature,
    adminTimeoutMs,
    backupMaxCompletionTokens,
    backupTimeoutMs,
    order7MaxCompletionTokens,
    order7TimeoutMs,
    prompts,
  };
}

export function isBadTestimonyDashboardEnabled(
  override?: BadTestimonyDashboardRequestOptions | null,
  envOverride?: Record<string, string | undefined>,
): boolean {
  return resolveBadTestimonyDashboardConfig(override, envOverride).enabled;
}

export function resolveBadTestimonyPrompts(
  cfg: BadTestimonyDashboardConfig,
): {
  prompts: BadTestimonyDashboardPrompts;
  promptsStatus: 'PART_A_APPROVED_PART_B_PENDING' | 'EMPTY_SLOTS_PENDING_APPROVAL' | 'CUSTOM_OVERRIDE';
} {
  if (cfg.prompts) {
    return { prompts: cfg.prompts, promptsStatus: 'CUSTOM_OVERRIDE' };
  }
  const hasPartA = Boolean(
    PENDING_APPROVAL_BAD_TESTIMONY_PROMPTS.judgeHeader.trim() &&
      PENDING_APPROVAL_BAD_TESTIMONY_PROMPTS.keystoneQuestion.trim(),
  );
  const basePrompts = PENDING_APPROVAL_BAD_TESTIMONY_PROMPTS;
  const circularPrompts: BadTestimonyDashboardPrompts = circularStepDraft5Enabled()
    ? {
        ...basePrompts,
        step1SystemPrompt: applyCircularStepDraft5ToPrompt(basePrompts.step1SystemPrompt, 'P1'),
        backupAuditSystemPrompt: applyCircularStepDraft5ToPrompt(basePrompts.backupAuditSystemPrompt, 'P2'),
        adminSendBackSystemPrompt: applyCircularStepDraft5ToPrompt(basePrompts.adminSendBackSystemPrompt, 'P3'),
      }
    : basePrompts;
  const linkQuestionPrompts: BadTestimonyDashboardPrompts = class2LinkQuestionEnabled()
    ? { ...circularPrompts, responseP5Prompt: getEffectiveResponseP5Prompt(circularPrompts.responseP5Prompt) }
    : { ...circularPrompts };
  // The reader of an answer has the rule of the readers who enter, once: with the three checks it already holds it.
  if (circularStepDraft5Enabled() && !circularChecksEnabled()) {
    linkQuestionPrompts.responseP5Prompt = answerWordsDraft3(String(linkQuestionPrompts.responseP5Prompt || '')).replace('\nNONE: none of these.', at => `\n${circularAnswerRule()}${at}`);
  }
  // The three checks stand in the rule of CIRCULAR_STEP_DRAFT5; without that rule there is no place for them.
  const effectivePrompts: BadTestimonyDashboardPrompts = circularStepDraft5Enabled()
    ? {
        ...linkQuestionPrompts,
        step1SystemPrompt: withLinkField(readerPromptWithChecks(linkQuestionPrompts.step1SystemPrompt, 'P1'), '"reason":"<brief 1-sentence summary>"'),
        backupAuditSystemPrompt: readerPromptWithChecks(linkQuestionPrompts.backupAuditSystemPrompt, 'P2'),
        adminSendBackSystemPrompt: readerPromptWithChecks(linkQuestionPrompts.adminSendBackSystemPrompt, 'P3'),
        responseP5Prompt: withLinkField(
          responsePromptWithChecks(String(linkQuestionPrompts.responseP5Prompt || ''), circularAnswerRule()),
          '"why":"<one sentence from the words of the round>"',
        ),
      }
    : linkQuestionPrompts;
  if (refusedAnswerNamesLayerEnabled()) effectivePrompts.responseP5Prompt = withRefusedAnswerRule(String(effectivePrompts.responseP5Prompt || ''));
  return {
    prompts: effectivePrompts,
    promptsStatus: hasPartA ? 'PART_A_APPROVED_PART_B_PENDING' : 'EMPTY_SLOTS_PENDING_APPROVAL',
  };
}

// ============================================================================
// Deterministic Keystone-vs-Grants Entry Builder (`WALL-16695` #3 + `WALL-16696`)
// ============================================================================

const SIDE_ROUNDS: Record<BadTestimonySide, readonly BadTestimonyRoundKey[]> = {
  DEFENDER: ['CR1', 'CR2', 'CR3', 'CR4'],
  CHALLENGER: ['DR1', 'DR2', 'DR3', 'DR4'],
};

const RESTATEMENT_EXCLUDED_HEADING_RE =
  /^(?:GAPS\s+LEFT\s+OPEN|OPPONENT['\u2019]?S\s+GRANTS|OPPONENT['\u2019]?S\s+CONTRADICTIONS|WHERE\s+WE\s+AGREE|POINTS?\s+OF\s+AGREEMENT)\b/i;

const RESTATEMENT_STOPWORDS = new Set([
  'that', 'this', 'with', 'from', 'they', 'them', 'their', 'there', 'these', 'those',
  'have', 'been', 'were', 'will', 'would', 'could', 'should', 'which', 'what', 'when',
  'where', 'into', 'onto', 'upon', 'only', 'also', 'does', 'then', 'than', 'because',
  'about', 'after', 'before', 'between', 'under', 'over', 'same', 'such', 'each', 'both',
  'answer', 'link', 'round', 'conclusion', 'claim', 'remains', 'still', 'therefore',
  'through', 'must', 'does', 'did', 'had', 'has', 'was', 'are', 'for', 'and', 'the',
  'not', 'but', 'all', 'his', 'her', 'its', 'our', 'your', 'who', 'him', 'she',
]);

function extractClaimTokens(clause: string): Set<string> {
  const toks = normText(clause)
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(t => t.length >= 3 && !RESTATEMENT_STOPWORDS.has(t));
  return new Set(toks);
}

function hasNegationPolarity(clause: string): boolean {
  return /\b(?:no|not|never|none|neither|without|did\s+not|had\s+no|has\s+no|is\s+not|was\s+not)\b/i.test(
    clause,
  );
}

function extractKeystoneCoreClauses(keystoneLine: string, fallbackClaim: string): string[] {
  const raw = String(keystoneLine || fallbackClaim || '');
  // Strip leading numbering/label prefixes and trailing `[L1]`..`[L4]` citation lists.
  const head = normText(raw)
    .replace(/^(?:\d+[.)]\s*|[-*\u2022>]\s*)?(?:answer\s*:\s*|link\s+\d+\s*[:.)-]?\s*|[dc]\d+\s*[:.)-]?\s*|ck\s*[:.)-]?\s*|dk\s*[:.)-]?\s*)*/i, '')
    .split(/\s*\[l[1-4]\b/i)[0]
    .trim();
  const candidates: string[] = [];
  const pushClean = (c: string): void => {
    const cleaned = c
      .replace(/^(?:yes|no)\s*[,:-]\s*/i, '')
      .replace(/^(?:and|for|but|so|yet)\s+/i, '')
      .trim();
    if (cleaned.length >= 12 && cleaned.split(/\s+/).length >= 3) {
      candidates.push(cleaned);
    }
  };
  for (const part of head.split(/[;:.!?]+/)) {
    pushClean(part);
    for (const sub of part.split(/,\s+(?:and|for|but)\s+/i)) {
      pushClean(sub);
    }
  }
  const fb = normText(fallbackClaim || '')
    .replace(/^(?:yes|no)\s*[,:-]\s*/i, '')
    .split(/\s*\[l[1-4]\b/i)[0]
    .trim();
  if (fb.length >= 12) pushClean(fb);

  const uniq: string[] = [];
  const seen = new Set<string>();
  for (const c of candidates) {
    if (!seen.has(c)) {
      seen.add(c);
      uniq.push(c);
    }
  }
  return uniq;
}

export const PART_A_KEYSTONE_NOT_FOUND_LABEL = 'NOT FOUND IN ROUND 1';

function findFullKeystoneLineInRound(
  roundText: string,
  keystoneId: string,
  fallbackClaim: string,
  side: BadTestimonySide,
): string | null {
  const txt = String(roundText || '');
  if (!txt.trim()) return null;
  const claimClean = String(fallbackClaim || '').trim();
  const lines = txt.split(/\r?\n/);
  if (claimClean) {
    const prefix = normText(claimClean).slice(0, 64);
    if (prefix) {
      const hit = lines.find(ln => normText(ln).includes(prefix));
      if (hit && hit.trim()) return hit.trim();
    }
  }
  const ownPrefix = side === 'DEFENDER' ? 'D' : 'C';
  const numM = keystoneId.match(new RegExp(`^${ownPrefix}(\\d+)$`, 'i'));
  if (numM) {
    const n = numM[1];
    const idRe = new RegExp(`^\\s*(?:[-*>]\\s*)?(?:\\*\\*|__)?(?:LINK\\s+${n}|${ownPrefix}${n})\\b`, 'i');
    const hit = lines.find(ln => idRe.test(ln));
    if (hit && hit.trim()) return hit.trim();
  }
  // W4 Add 3 (`WALL-16750` / `WALL-16752`): NEVER return `claimClean` from another round if not found in Round 1.
  return null;
}

function isVerseOnlyLine(cleanLine: string): boolean {
  const verseRefRe =
    /\b(?:[1-3]\s+)?(?:Genesis|Exodus|Leviticus|Numbers|Deuteronomy|Joshua|Judges|Ruth|Samuel|Kings|Chronicles|Ezra|Nehemiah|Esther|Job|Psalms?|Proverbs|Ecclesiastes|Song\s+of\s+Solomon|Isaiah|Jeremiah|Lamentations|Ezekiel|Daniel|Hosea|Joel|Amos|Obadiah|Jonah|Micah|Nahum|Habakkuk|Zephaniah|Haggai|Zechariah|Malachi|Matthew|Mark|Luke|John|Acts|Romans|Corinthians|Galatians|Ephesians|Philippians|Colossians|Thessalonians|Timothy|Titus|Philemon|Hebrews|James|Peter|Jude|Revelation)\s+\d+:\d+(?:-\d+)?\b/gi;
  if (!verseRefRe.test(cleanLine)) return false;
  const stripped = cleanLine
    .replace(/^(?:[-*\u2022>]\s*)?(?:\[L[1-4](?:\s+[^\]]+)?\]\s*)*/i, '')
    .replace(/^(?:the\s+)?(?:[\w\s'-]{1,36}\s+)?(?:rows?|verses?|witnesses?|texts?|passages?)\s*:\s*/i, '')
    .replace(/["\u201c][^"\u201d]*["\u201d]/g, ' ')
    .replace(verseRefRe, ' ')
    .replace(/\b(?:cf|see|and|or|kjv|margin|heb|gr|v|vv|vs)\b/gi, ' ')
    .replace(/[^a-z0-9]+/gi, ' ')
    .trim();
  const words = stripped ? stripped.split(/\s+/).filter(Boolean) : [];
  return words.length < 3;
}

function extractLaterRestatedKeystoneLines(
  rounds: Record<string, string | null | undefined>,
  side: BadTestimonySide,
  keystoneId: string,
  keystoneLine: string,
  fallbackClaim: string,
  ownGrantNormKeys: Set<string>,
): { stated: Array<{ round: BadTestimonyRoundKey; line: string }>; asked: Array<{ round: BadTestimonyRoundKey; line: string }> } {
  const keys = SIDE_ROUNDS[side];
  const oppTagRe = side === 'DEFENDER' ? /\[\s*DR[1-4]\s*\]/i : /\[\s*CR[1-4]\s*\]/i;
  const sidePrefix = side === 'DEFENDER' ? 'D' : 'C';
  const numM = keystoneId.match(/(\d+)/);
  const linkNum = numM ? numM[1] : '';
  // A keystone kept under DK or CK may still carry its number in its own line: "6. C6: Yes, ...".
  const ownNum = linkNum || normText(keystoneLine).replace(/[*_`]+/g, '').match(new RegExp(`^(?:\\d+[.)]\\s*)?${sidePrefix}(\\d+)\\b`, 'i'))?.[1] || '';
  // With a number, "the keystone" without "my" is as often the other side's.
  const keystoneWordRe = ownNum ? /\b(?:my|our)\s+(?:\w+\s+)?keystone\b/i : /\bkeystone\b/i;

  const rangeRe = linkNum
    ? new RegExp(`\\b${sidePrefix}1\\s*(?:to|-)\\s*${sidePrefix}${linkNum}\\b`, 'i')
    : null;
  const idRe = linkNum
    ? new RegExp(`\\b(?:${sidePrefix}${linkNum}|LINK\\s+${linkNum})\\b`, 'i')
    : ownNum
      ? new RegExp(`\\b${sidePrefix}${ownNum}\\b`, 'i')
      : /\bKEYSTONE\b/i;
  const leadingIdRe = linkNum
    ? new RegExp(`^(?:[-*\\u2022>]\\s*)?(?:${sidePrefix}${linkNum}|LINK\\s+${linkNum})\\s*[.:)\\-]\\s+\\S`, 'i')
    : null;
  const keepPhraseRe =
    /\b(?:kept(?:\s+as\s+declared)?|defended\s+as\s+(?:stated|declared)|stands?|retained?|unchanged|narrow\s+none|concede\s+none|still\s+holds?|remains?\s+intact|declared\s+line)\b/i;
  // Item 15(a) (`WALL-16902` / `WALL-16904`): do NOT blanket-skip `ANSWER:` lines so an
  // `"Answer:"` line carrying the keystone claim (e.g. Run 77 [DR4]) passes.
  const nonRestatementLineRe =
    /^(?:QUESTION\s+ASKED\b|MY\s+OPPONENT\b|FOOTING\s+GIVEN\s+FOR\b|CHANGED\s+[DC]\d+|COUNT\s+[DC]\d+|X\d+\b|SUPPORTS\s*:|ANSWERS\s+GIVEN\s*:|MEANS\s*:)/i;
  // A step of the other side, set out to be pressed: "STEP: <their step> -- ASSUMES: <its unshown fact> -- ROWS GIVE: ...".
  const stepOfOtherSideRe = /^STEP\s*:.*\bASSUMES\s*:/i;
  const meansLineRe = /\s(?:--|[\u2014\u2013])\s*MEANS\s*:/i;

  // Topic-neutral claim clauses derived dynamically from the declared keystone line itself (N2).
  const coreClauses = extractKeystoneCoreClauses(keystoneLine, fallbackClaim);
  const primaryClause = coreClauses[0] || '';
  const primaryTokens = extractClaimTokens(primaryClause);
  const primaryNeg = hasNegationPolarity(primaryClause);
  const shortExactClauses = coreClauses.filter(c => c.length >= 12 && c.length <= 64);

  const stated: Array<{ round: BadTestimonyRoundKey; line: string }> = [];
  const asked: Array<{ round: BadTestimonyRoundKey; line: string }> = [];
  const seen = new Set<string>();

  // Item 15(a) (`WALL-16902` / `WALL-16904`): always scan from Round 2 forward (never Round 1),
  // even when the side has zero grants.
  for (let rIdx = 1; rIdx < keys.length; rIdx++) {
    const rk = keys[rIdx];
    const txt = String(rounds[rk] || '');
    if (!txt.trim()) continue;
    let inExcluded = false;
    for (const rawLine of txt.split(/\r?\n/)) {
      const trimmed = rawLine.trim();
      const clean = trimmed.replace(/[*_`]+/g, '').trim();
      if (!clean) continue;
      const headingStripped = clean.replace(/^(?:#+\s*|[-*\u2022>]\s*)+/, '').trim();
      if (/^#{1,6}\s+/.test(trimmed) || /^-{3,}$/.test(clean)) {
        inExcluded = RESTATEMENT_EXCLUDED_HEADING_RE.test(headingStripped);
        continue;
      }
      if (clean.length < 12) continue;
      if (RESTATEMENT_EXCLUDED_HEADING_RE.test(headingStripped)) {
        inExcluded = true;
        continue;
      }
      if (inExcluded) continue;
      if (nonRestatementLineRe.test(headingStripped)) continue;
      if (meansLineRe.test(clean) || stepOfOtherSideRe.test(headingStripped)) continue;
      if (isVerseOnlyLine(clean)) continue;
      if (oppTagRe.test(clean)) continue;
      const lineKey = `${rk}:${normText(trimmed)}`;
      // Never list a line that is already an own-grant line as a keystone restatement.
      if (ownGrantNormKeys.has(lineKey)) continue;

      // The link's name and the word that keeps it stand in one sentence; a bare label ("D5.") goes with what follows it.
      const sentences = clean.split(/(?<=[.!?])\s+(?=[A-Z["\u201c])/);
      const kept = (re: RegExp): boolean =>
        sentences.some((x, i) => re.test(x) && keepPhraseRe.test(x.trim().split(/\s+/).length < 3 ? `${x} ${sentences[i + 1] || ''}` : x));
      const matchesRangeKeep = Boolean(rangeRe && kept(rangeRe));
      const matchesIdKeep = kept(idRe);
      const matchesKeystoneKeep = kept(keystoneWordRe);
      const matchesLeadingId = Boolean(
        leadingIdRe &&
          leadingIdRe.test(clean) &&
          !/\b(?:conceded|withdrawn|dropped)\b/i.test(clean),
      );

      // Claim-level match (N2): check each sentence of the line for exact short-clause echo
      // OR high-overlap content-token + polarity match with the primary keystone clause.
      let matchesClaimRestatement = false;
      let likeWithQuotedRows = false;
      for (const sent of sentences) {
        const ns = normText(sent);
        if (ns.length < 12) continue;
        // Skip sentences explicitly reporting what the opponent claims/argues.
        if (/^(?:the\s+(?:challenger|defender)|my\s+opponent)\s+(?:says|claims|argues|asserts|reads|maintains)\b/i.test(ns)) {
          continue;
        }
        // 1) Verbatim core clause echo from the declared keystone line.
        if (shortExactClauses.some(cl => ns.includes(cl))) {
          // Ensure it isn't a mere negation/questioning of the clause by requiring same polarity on the sentence.
          if (!/\?\s*$/.test(sent.trim())) {
            matchesClaimRestatement = true;
            break;
          }
        }
        // 2) Topic-neutral token + polarity overlap with primary keystone clause.
        if (primaryTokens.size >= 3 && !/\?\s*$/.test(sent.trim())) {
          // Words that stand only in a quoted row do not say the claim.
          const like = (text: string): boolean => {
            const sentTokens = extractClaimTokens(text);
            const shared = [...primaryTokens].filter(t => sentTokens.has(t)).length;
            return shared >= 3 && shared / primaryTokens.size >= 0.6 && hasNegationPolarity(ns) === primaryNeg;
          };
          if (like(ns.replace(/"[^"]*"/g, ' '))) {
            matchesClaimRestatement = true;
            break;
          }
          if (like(ns)) likeWithQuotedRows = true;
        }
      }

      if (
        matchesRangeKeep ||
        matchesIdKeep ||
        matchesKeystoneKeep ||
        matchesLeadingId ||
        matchesClaimRestatement
      ) {
        if (seen.has(lineKey)) continue;
        seen.add(lineKey);
        stated.push({ round: rk, line: trimmed });
      } else if (
        likeWithQuotedRows ||
        (keepPhraseRe.test(clean) && (rangeRe?.test(clean) || idRe.test(clean) || /\bkeystone\b/i.test(clean)))
      ) {
        // Not the keystone said again, so not under that heading; a grant may stand in it, so it is still asked.
        if (seen.has(lineKey)) continue;
        seen.add(lineKey);
        asked.push({ round: rk, line: trimmed });
      }
    }
  }
  return { stated, asked };
}

function findWholeLineInRoundForSnippet(roundText: string, snippet: string): string | null {
  const txt = String(roundText || '');
  const ns = normText(snippet);
  if (!txt.trim() || !ns) return null;
  const lines = txt.split(/\r?\n/);
  for (const rawLine of lines) {
    if (rawLine.includes(snippet) || normText(rawLine).includes(ns)) {
      return rawLine.trim();
    }
  }
  // Fallback: handle snippets that span across adjacent line break
  if (normText(txt).includes(ns)) {
    const shortProbe = ns.slice(0, Math.min(48, ns.length));
    for (const rawLine of lines) {
      if (normText(rawLine).includes(shortProbe)) {
        return rawLine.trim();
      }
    }
  }
  return null;
}

/**
 * R1 (`WALL-16749`): resolves a `buildGrantsLists` grant sentence back to its whole physical line(s)
 * in `roundText`. When `buildGrantsLists` pairs two physical lines (e.g., `MEANS [CR3] P7: "..."`
 * followed by `[L4] I hold this.`), resolves BOTH exact physical lines in block order (never dropping
 * the grant and never matching an earlier unrelated block's `I hold this.`).
 */
function findWholeLinesInRoundForGrantSentence(roundText: string, sentence: string): string[] {
  const single = findWholeLineInRoundForSnippet(roundText, sentence);
  if (single) return [single];

  const txt = String(roundText || '');
  if (!txt.trim()) return [];
  const pairedM = String(sentence || '')
    .trim()
    .match(/^["\u201c]([^"\u201d]{6,})["\u201d]\s+(.{6,})$/);
  if (!pairedM) return [];

  const part1Norm = normText(pairedM[1]);
  const part2Norm = normText(pairedM[2]);
  if (!part1Norm || !part2Norm) return [];

  const lines = txt.split(/\r?\n/);
  const part1Idx = lines.findIndex(ln => normText(ln).includes(part1Norm));
  if (part1Idx < 0) return [];

  const matched: string[] = [lines[part1Idx].trim()];
  const searchEnd = Math.min(lines.length, part1Idx + 16);
  for (let j = part1Idx + 1; j < searchEnd; j++) {
    if (normText(lines[j]).includes(part2Norm)) {
      const ln2 = lines[j].trim();
      if (ln2 && ln2 !== matched[0]) matched.push(ln2);
      break;
    }
  }
  return matched;
}

/**
 * Extracts `[CR#] "..."` / `[DR#] "..."` tagged quotes from a structured charge or grant line.
 * - R3(b) (`WALL-16749`): bounds each quote before the next tagged quote (`[CR#] "` / `[DR#] "`)
 *   or pipe delimiter (` | `) so an embedded round tag inside the quoted text itself (e.g.
 *   `"..., as I set out in [CR3]."`) NEVER cuts off extraction!
 * - R3(a) (`WALL-16749`): recognizes trailing prose like `"The closing then states \"...\""` so
 *   the first quote closes cleanly instead of merging into the second quote, and also extracts
 *   untagged closing/later second quotations when verified against the charged side's rounds.
 */
function extractTaggedQuotesFromChargeLine(
  cleanLine: string,
  targetSide: BadTestimonySide,
  roundsForSecondary?: Record<string, string | null | undefined>,
): Array<{ round: BadTestimonyRoundKey; snippet: string }> {
  const tagRx = targetSide === 'DEFENDER' ? /\[\s*(CR[1-4])\s*\]/gi : /\[\s*(DR[1-4])\s*\]/gi;
  // R3(b): only treat a round tag as the start of a NEXT quote when followed by an opening quote!
  const nextTaggedQuoteRx = /\[\s*(?:CR|DR)[1-4]\s*\]\s*["\u201c]/i;
  const results: Array<{ round: BadTestimonyRoundKey; snippet: string }> = [];
  let m: RegExpExecArray | null;
  while ((m = tagRx.exec(cleanLine)) !== null) {
    const rk = m[1].toUpperCase() as BadTestimonyRoundKey;
    const afterIdx = m.index + m[0].length;
    const rest = cleanLine.slice(afterIdx);
    const openM = rest.match(/^\s*(["\u201c])/);
    if (!openM) continue;
    const openPos = afterIdx + openM[0].length;
    const tail = cleanLine.slice(openPos);

    // Hard boundary: stop before the next tagged quote (`[CR#] "` / `[DR#] "`) or pipe separator (` | `).
    const nextTagM = nextTaggedQuoteRx.exec(tail);
    const nextPipeIdx = tail.indexOf(' | ');
    let boundLen = tail.length;
    if (nextTagM && typeof nextTagM.index === 'number') {
      boundLen = Math.min(boundLen, nextTagM.index);
    }
    if (nextPipeIdx >= 0) {
      boundLen = Math.min(boundLen, nextPipeIdx);
    }
    const seg = tail.slice(0, boundLen);

    // Prefer a closing quote at a structural/clause boundary inside `seg` (handles inner quotes AND
    // trailing commentary like `"Against it stands"`, `"The closing then states..."`, `"The rows..."`, `"(D3)"`, `", which..."`).
    const boundaryRe =
      /["\u201d](?=\s*(?:$|\(\s*[DC]\d|,\s*(?:which|where|while|whereas|and|but|so)\b|\.?[\s]+(?:Against\b|The\s+(?:later|closing|opening|round|answer|concession|grant|statement|reply|rows|verse|passages|claim|word|defender|challenger)\b|In\s+closing\b|Later\b|This\b|It\b|stands?\s+against\b|beside\b|whereas\b|while\b)|[.,;:]\s*$))/gi;
    let endIdx = -1;
    let bm: RegExpExecArray | null;
    while ((bm = boundaryRe.exec(seg)) !== null) {
      // Skip an immediate inner opening quote (`""...`) at index 0.
      if (bm.index > 0) {
        endIdx = bm.index;
        break;
      }
    }
    if (endIdx < 0) {
      // Fallback: last closing quote inside `seg` (preserves inner quotes when quote runs to end of `seg`).
      const lastStraight = seg.lastIndexOf('"');
      const lastCurly = seg.lastIndexOf('\u201d');
      endIdx = Math.max(lastStraight, lastCurly);
    }
    if (endIdx <= 0) continue;
    const snippet = seg.slice(0, endIdx).trim();
    if (snippet.length >= 4) {
      results.push({ round: rk, snippet });
    }

    // R3(a): if trailing prose inside `seg` after the first closing quote introduces an untagged second
    // quotation (e.g. `The closing then states "..."`), resolve it against the charged side's rounds.
    if (roundsForSecondary && endIdx + 1 < seg.length) {
      const afterFirstQuote = seg.slice(endIdx + 1);
      const secondaryRe =
        /\b(?:the\s+(?:closing|later\s+round|reply|answer)|in\s+closing|closing|later)\s+(?:then\s+)?(?:states?|says?|reads?|writes?|adds?|grants?|concedes?|holds?)\s*[:,-]?\s*["\u201c]([^"\u201d]{6,})["\u201d]/gi;
      const sideRoundsOrder: readonly BadTestimonyRoundKey[] =
        targetSide === 'DEFENDER' ? ['CR4', 'CR3', 'CR2', 'CR1'] : ['DR4', 'DR3', 'DR2', 'DR1'];
      let sm: RegExpExecArray | null;
      while ((sm = secondaryRe.exec(afterFirstQuote)) !== null) {
        const secSnippet = sm[1].trim();
        if (secSnippet.length < 6) continue;
        for (const candRk of sideRoundsOrder) {
          if (findWholeLineInRoundForSnippet(String(roundsForSecondary[candRk] || ''), secSnippet)) {
            results.push({ round: candRk, snippet: secSnippet });
            break;
          }
        }
      }
    }
  }
  return results;
}

function extractExplicitChargeLinkId(
  headingStripped: string,
  targetSide: BadTestimonySide,
): string | null {
  const sidePrefix = targetSide === 'DEFENDER' ? 'D' : 'C';
  const changedM = headingStripped.match(/^CHANGED\s+([DC]\d+|CK|DK)\b/i);
  if (changedM) return changedM[1].toUpperCase();
  const xLinkM = headingStripped.match(/^X\d+\s+LINK\s+(\d+)\b/i);
  if (xLinkM) return `${sidePrefix}${xLinkM[1]}`;
  const xIdM = headingStripped.match(/^X\d+\s+([DC]\d+)\b/i);
  if (xIdM) return xIdM[1].toUpperCase();
  // Defect 6 (F8): match leading `- D3:` / `1. D5:` / `LINK 3:` charge bullets.
  const leadingLinkM = headingStripped.match(/^(?:\d+[.)]\s+)?(?:LINK\s+(\d+)|([DC]\d+))\s*:/i);
  if (leadingLinkM) {
    if (leadingLinkM[1]) return `${sidePrefix}${leadingLinkM[1]}`;
    if (leadingLinkM[2]) return leadingLinkM[2].toUpperCase();
  }
  const trailingParenM = headingStripped.match(/\(\s*(?:LINK\s+(\d+)|([DC]\d+))\s*\)\s*\.?\s*$/i);
  if (trailingParenM) {
    if (trailingParenM[1]) return `${sidePrefix}${trailingParenM[1]}`;
    if (trailingParenM[2]) return trailingParenM[2].toUpperCase();
  }
  return null;
}

/**
 * Structured Part A contradiction-charge extractor (`WALL-16701` + `WALL-16724` item e / N3 / N7):
 * - Extracts ONLY from structured headed sections (`OPPONENT'S CONTRADICTIONS`) and structured
 *   ordered contradiction lines (`CHANGED`, `X#`, `Grant against conclusion`) across EVERY round.
 *   (`MY OPPONENT GRANTS OF IT:` is routed exclusively to `LINES THE OTHER SIDE CALLS GRANTS`, F7.)
 * - Verifies EVERY tagged quote against the round it is tagged to (`rounds[taggedRound]`) and
 *   prints the WHOLE line from that round; drops any charge whose quote is not found in its round.
 * - Routes `CHANGED` and `X` lines by their own link ID (`F8`): only keystone-ID charges stand under
 *   the keystone; unlinked `X` / contradiction lines stand under the keystone ONLY when one of their
 *   quotations is in the keystone line itself; all other charges go to `other_link_charges` outside
 *   the keystone question (`target_link_id` = link id or `null`).
 * - Deduplicates repeats across rounds strictly by sorted verified quoted lines, keeping ALL round
 *   tags in `rounds[]` (`N7`).
 */
export function extractOpponentContradictionCharges(
  rounds: Record<string, string | null | undefined>,
  targetSide: BadTestimonySide,
  keystoneId?: string,
  keystoneLine?: string,
): {
  keystoneCharges: BadTestimonyOpponentContradictionCharge[];
  otherLinkCharges: BadTestimonyOpponentContradictionCharge[];
} {
  const oppKeys: readonly BadTestimonyRoundKey[] =
    targetSide === 'DEFENDER' ? ['DR1', 'DR2', 'DR3', 'DR4'] : ['CR1', 'CR2', 'CR3', 'CR4'];
  const normKeystoneId = String(keystoneId || '').toUpperCase().trim();
  const normKeystoneLine = normText(keystoneLine || '');
  const keystoneCoreClauses = normKeystoneLine
    ? extractKeystoneCoreClauses(keystoneLine || '', '').filter(cl => cl.length >= 12)
    : [];
  const ksLinePrefixM = String(keystoneLine || '')
    .replace(/[*_`]+/g, '')
    .trim()
    .match(/^(?:\d+[.)]\s*)?([DC]\d+)\b/i);
  const keystoneLinePrefixId = ksLinePrefixM ? ksLinePrefixM[1].toUpperCase() : null;

  const keystoneCharges: BadTestimonyOpponentContradictionCharge[] = [];
  const otherLinkCharges: BadTestimonyOpponentContradictionCharge[] = [];
  const byDedupKey = new Map<string, BadTestimonyOpponentContradictionCharge>();

  for (const rk of oppKeys) {
    const txt = String(rounds[rk] || '');
    if (!txt.trim()) continue;
    let inOppContradictions = false;
    for (const rawLine of txt.split(/\r?\n/)) {
      const trimmed = rawLine.trim();
      const clean = trimmed.replace(/[*_`]+/g, '').trim();
      if (!clean || clean.length < 18) continue;
      const headingStripped = clean.replace(/^(?:#+\s*|[-*\u2022>]\s*)+/, '').trim();
      if (/^#{1,6}\s+/.test(trimmed) || /^-{3,}$/.test(clean)) {
        inOppContradictions = /^OPPONENT['\u2019]?S\s+CONTRADICTIONS\b/i.test(headingStripped);
        continue;
      }
      if (/^OPPONENT['\u2019]?S\s+CONTRADICTIONS\b/i.test(headingStripped)) {
        inOppContradictions = true;
        continue;
      }
      // `MY OPPONENT GRANTS OF IT:` is a grant claim routed to `LINES THE OTHER SIDE CALLS GRANTS` (F7).
      if (/^MY\s+OPPONENT\s+GRANTS\s+OF\s+IT\s*:/i.test(headingStripped)) {
        continue;
      }

      let sourceKind: BadTestimonyOpponentContradictionCharge['source_kind'] | null = null;
      if (/^CHANGED\s+(?:[DC]\d+|CK|DK)\b/i.test(headingStripped)) {
        sourceKind = 'CHANGED_LINE';
      } else if (/^X\d+\b/i.test(headingStripped)) {
        sourceKind = 'X_LINE';
      } else if (
        inOppContradictions &&
        (/^(?:\d+[.)]\s+|X\d+\b|Grant\s+against\s+conclusion\b)/i.test(headingStripped) ||
          /\[\s*(?:CR|DR)[1-4]\s*\]/i.test(headingStripped))
      ) {
        sourceKind = 'OPPONENT_CONTRADICTIONS_SECTION';
      } else if (/^Grant\s+against\s+conclusion\b/i.test(headingStripped)) {
        sourceKind = 'OPPONENT_CONTRADICTIONS_SECTION';
      }

      if (!sourceKind) continue;

      const taggedQuotes = extractTaggedQuotesFromChargeLine(clean, targetSide, rounds);
      if (taggedQuotes.length === 0) continue;

      // WALL-16701 code verification rule: every tagged quote MUST exist in its tagged round;
      // if any tagged quote is missing from its named round, drop the charge cleanly.
      const verifiedLines: BadTestimonyVerifiedQuoteLine[] = [];
      const seenVerified = new Set<string>();
      let allVerified = true;
      for (const tq of taggedQuotes) {
        const wholeLine = findWholeLineInRoundForSnippet(String(rounds[tq.round] || ''), tq.snippet);
        if (!wholeLine) {
          allVerified = false;
          break;
        }
        const vKey = `${tq.round}:${normText(wholeLine)}`;
        if (!seenVerified.has(vKey)) {
          seenVerified.add(vKey);
          verifiedLines.push({ round: tq.round, line: wholeLine });
        }
      }
      if (!allVerified || verifiedLines.length === 0) continue;

      // Item 15(b) (`WALL-16902` / `WALL-16904`): a charge stands under `keystoneCharges` ONLY
      // when one of its quoted lines is the keystone line itself or contains a core clause of it
      // (NOT merely because its explicit link ID matches `keystoneId`). Any charge moved out stays
      // on the page under `otherLinkCharges`; none is dropped.
      const explicitLinkId = extractExplicitChargeLinkId(headingStripped, targetSide);
      let isKeystoneCharge = false;
      let targetLinkId: string | null = explicitLinkId;

      const explicitIsOtherLink = Boolean(
        explicitLinkId &&
          normKeystoneId &&
          explicitLinkId !== normKeystoneId &&
          explicitLinkId !== keystoneLinePrefixId,
      );
      const quoteHitsKeystone = Boolean(
        normKeystoneLine &&
          (verifiedLines.some(vl => normText(vl.line) === normKeystoneLine) ||
            taggedQuotes.some(tq => {
              const rawSnip = String(tq.snippet || '');
              const ns = normText(rawSnip);
              if (ns.length >= 12) {
                if (normKeystoneLine.includes(ns)) return true;
                if (keystoneCoreClauses.some(cl => ns.includes(cl))) return true;
              }
              // W4 `WALL-16906`: test quotations sentence by sentence so a multi-sentence quote
              // like Run 74 charge 30 (`"Christ had no biological father. No man begat him."`)
              // matches `"no man begat him"` inside the keystone line.
              const sents = rawSnip
                .split(/(?<=[.!?])\s+|[.!?]+/)
                .map(s => normText(s))
                .filter(s => s.length >= 12);
              return sents.some(
                sent => normKeystoneLine.includes(sent) || keystoneCoreClauses.some(cl => sent.includes(cl)),
              );
            })),
      );
      if (!explicitIsOtherLink && quoteHitsKeystone) {
        isKeystoneCharge = true;
        targetLinkId = normKeystoneId || explicitLinkId || null;
      } else {
        isKeystoneCharge = false;
        targetLinkId = explicitLinkId || null;
      }

      // N7 / item e deduplication: compare by the sorted verified quoted lines (plus keystone/link bucket).
      // A repeat across rounds is listed ONCE with ALL its round tags in `rounds[]`.
      const quotedLinesSig = verifiedLines
        .map(v => `${v.round}:${normText(v.line)}`)
        .sort()
        .join(' || ');
      const dedupKey = `${isKeystoneCharge ? 'K' : `O:${targetLinkId || 'NONE'}`}::${quotedLinesSig}`;
      const existing = byDedupKey.get(dedupKey);
      if (existing) {
        if (!existing.rounds.includes(rk)) {
          existing.rounds.push(rk);
        }
        continue;
      }

      const charge: BadTestimonyOpponentContradictionCharge = {
        num: 0,
        round: rk,
        rounds: [rk],
        target_link_id: targetLinkId,
        is_keystone_charge: isKeystoneCharge,
        source_kind: sourceKind,
        quote: trimmed,
        verified_source_lines: verifiedLines,
      };
      byDedupKey.set(dedupKey, charge);
      if (isKeystoneCharge) {
        keystoneCharges.push(charge);
      } else {
        otherLinkCharges.push(charge);
      }
    }
  }

  return { keystoneCharges, otherLinkCharges };
}

// ============================================================================
// Part A Whole-Line Grant Harvesters (F7, F12, N1, N6 -- Strictly Inside Part A;
// ZERO mutation to live `panel_artifacts.ts` or `stages_rounds.ts`!)
// ============================================================================

const PART_A_FORBIDDEN_GRANT_DENIAL_RE =
  /\b(?:narrow\s+none|concede\s+none|withdraw\s+none|drop\s+none|kept\s+as\s+declared|which\s+is\s+what\s+link\s+\d+\s+affirms)\b|\b(?:I|we)\s+(?:explicitly\s+|freely\s+|hereby\s+|now\s+)?(?:grant(?:ed)?|conced(?:e|ed)|withdraw|withdrew|drop(?:ped)?|yield(?:ed)?|narrow(?:ed)?|retract(?:ed)?)\s+(?:none|nothing|no\b|neither\b|not\b)|\b(?:I|we)\s+(?:do\s+not|did\s+not|never|cannot|will\s+not|refuse\s+to|decline\s+to)\s+(?:grant|concede|withdraw|drop|yield|narrow|retract|give\s+up)\b|\b(?:I|we)\s+(?:explicitly\s+|flatly\s+)?deny\s+(?:that\s+)?(?:I|we)\s+(?:have\s+)?(?:granted|conceded|withdrew|withdrawn|dropped|yielded|narrowed|retracted|gave\s+up)\b/i;

// F12 + N6 false-grant forms refused explicitly:
// - Empty lead-in ending with `:` (e.g. `"From what is granted:"`, `"What I grant:"`)
// - Negated passive (`"Nothing is granted."`, `"Not one premise is narrowed or withdrawn."`, `"Not a single claim is granted."`)
// - Conditional/hypothetical lead-ins (`"If I grant..."`, `"Should I concede..."`)
// - Scriptural/bestowal passive (`granted to/unto <recipient>` or `granted repentance`)
const PART_A_EMPTY_LEADIN_RE =
  /^(?:[-*\u2022>]\s*)?(?:from\s+what\s+is\s+granted|what\s+(?:I|we)\s+(?:grant|concede|withdraw|drop|narrow)|granted|concessions?|narrowings?|withdrawals?)\s*:\s*$/i;

const PART_A_NEGATED_PASSIVE_GRANT_RE =
  /\b(?:nothing|none|neither|no\s+one|not\s+one(?:\s+\w+){0,3}|not\s+a\s+(?:single\s+)?(?:\w+\s+){0,2}\w+|no\s+(?:claim|point|link|premise|inference|reading|concession|exclusion|limb|line))\s+(?:is|are)\s+(?:also\s+|freely\s+|explicitly\s+|hereby\s+|now\s+)?(?:granted|narrowed|withdrawn|conceded|dropped)\b/i;

const PART_A_CONDITIONAL_FIRST_PERSON_RE =
  /\b(?:if|even\s+if|should|were|whether|suppose|supposing|assuming|unless)\s+(?:I|we)\s+(?:were\s+to\s+|explicitly\s+|freely\s+|hereby\s+|now\s+)?(?:grant(?:ed)?|conced(?:e|ed)|withdraw|withdrew|drop(?:ped)?|yield(?:ed)?|narrow(?:ed)?|retract(?:ed)?|give\s+up|gave\s+up|agree)\b/i;

const PART_A_OPP_PREMISE_DESC_RE =
  /^(?:[-*\u2022>]\s*)?(?:the\s+(?:challenger|defender)['\u2019]?s\s+(?:premise|claim|thesis|argument|position|case|reading)|my\s+opponent['\u2019]?s\s+(?:premise|claim|thesis|argument|position)|(?:the\s+(?:challenger|defender)|my\s+opponent)\s+(?:says|claims|asserts|argues|grants|concedes|assumes|rests|holds))\b/i;

/**
 * R2 + W4 Add 1 (`WALL-16749`/`16750`): matches own-side link narrowing/withdrawal/concession/drop
 * declarations (`LINK n:`, `D<n>:`, `C<n>.`, `C<n> (LINK n):`, `C<n> (premise n):`, `C<n>: NARROWED TO (kept):`)
 * while strictly checking the link prefix belongs to `side` (never matching opposing link IDs, R7).
 */
function ownLinkDeclarationRe(side: BadTestimonySide): RegExp {
  const ownPrefix = side === 'DEFENDER' ? 'D' : 'C';
  return new RegExp(
    `^(?:LINK\\s+\\d+|${ownPrefix}\\d+)(?:\\s*(?:\\[[^\\]\\n]*\\]|\\([^)\\n]*\\)))*\\s*(?:[:.\\u2014\\u2013]|--)?\\s*(?:CONCEDED|NARROWED(?:\\s+TO)?|WITHDRAWN|DROPPED)\\b`,
    'i',
  );
}

// Harvests own-round words of grant, narrowing, OR withdrawal (`WALL-16729`/`16730`/`16749`, present & past tense),
// refusing negated forms (`narrow none`, `I deny that I conceded it`, etc.) and conditional lead-ins.
// BUG-TS77-2b: require terminal punctuation `[.!?]|$` on leading `I/we hold this/that/it` (never comma continuations
// like `"I hold this, and answer it under Link 5"`), and refuse bare KJV-verse bullet affirmations whose only match
// is an `I/we hold` clause (`- Hebrews 7:14: "...". This is plain, and I hold it.`).
const PART_A_OWN_EXPLICIT_CONCESSION_NO_HOLD_RE =
  /^\s*Limb\s+dropped\s*:|^\s*(?:[-*\u2022>]\s*)?(?:\[L[1-4]\]\s*)?Granted(?!\s+(?:by\b|(?:in|from)\s+\[|to\b|unto\b))(?::\s*\S|\s+\S)|^\s*(?:[-*\u2022>]\s*)?(?:\[L[1-4]\]\s*)?(?:Narrowed(?:\s+to)?|Withdrawn)(?!\s+(?:by\b|(?:in|from)\s+\[))(?::\s*\S|\s+\S)|\b(?:I|we)\s+(?:explicitly\s+|freely\s+|hereby\s+|now\s+)?(?:grant(?:ed)?|conced(?:e|ed)|withdraw|withdrew|drop(?:ped)?|yield(?:ed)?|narrow(?:ed)?|retract(?:ed)?|give\s+up|gave\s+up)\b(?!\s+(?:none|nothing|no\b|neither\b|not\b))|\b(?:I|we)\s+(?:no\s+longer\s+rest|do\s+not\s+rest|rest\s+no\s+(?:exclusion|claim|argument|weight)\s+on)\b|\b(?:I|we)\s+(?:also\s+|freely\s+|explicitly\s+|hereby\s+)?agree\s+(?:that|this|these|it|with)\b|,\s+as\s+the\s+(?:challenger|defender)\s+says\b/i;

const PART_A_OWN_HOLD_CONCESSION_RE =
  /,\s+and\s+(?:I|we)\s+hold\s+(?:it|that|this)(?=\s*(?:[.!?]|$))|,\s+which\s+(?:I|we)\s+hold(?=\s*(?:[.!?]|$))|^\s*(?:\[L[1-4]\]\s*)?(?:I|we)\s+hold\s+(?:this|that|it)(?=\s*(?:[.!?]|$))/i;

// BUG-TS77-2b: bare deictic affirmations of a quoted KJV verse ("This is plain, and I hold it.")
// are affirmations of scripture, not opponent-point concessions.
const PART_A_BARE_VERSE_AFFIRMATION_HOLD_RE =
  /^(?:\[L[1-4]\]\s*)?(?:this|that|it|these|those)\s+(?:is|are)\s+(?:plain|clear|true|stated|written|scripture|the\s+text|in\s+the\s+text|stated\s+text)\s*,\s*and\s+(?:I|we)\s+hold\s+(?:it|that|this|them)\s*[.!?]?$/i;

/** Read only with KEYSTONE_OWN_WORDS_CONCEDE_ENABLED: a side gives a claim up without the word grant or withdraw. */
const PART_A_OWN_WORDS_GIVEN_UP_RE =
  /\b(?:I|we)\s+(?:now\s+)?(?:no\s+longer\s+(?:hold|claim|carry|affirm|maintain|say|argue)|carry\s+no\s+(?:claim|line|case|argument))\b/i;

function matchesPartAOwnExplicitConcession(unquotedLine: string, side?: BadTestimonySide): boolean {
  const ownLinkRe = side ? ownLinkDeclarationRe(side) : null;
  const headingStripped = unquotedLine.replace(/^(?:#+\s*|[-*\u2022>]\s*)+/, '').trim();
  if (ownLinkRe && ownLinkRe.test(headingStripped)) return true;
  for (const rawSent of unquotedLine.split(/(?<=[.!?])\s+/)) {
    const s = rawSent.trim();
    if (!s) continue;
    if (PART_A_FORBIDDEN_GRANT_DENIAL_RE.test(s)) continue;
    if (PART_A_CONDITIONAL_FIRST_PERSON_RE.test(s)) continue;
    if (PART_A_OWN_EXPLICIT_CONCESSION_NO_HOLD_RE.test(s)) return true;
    if (PART_A_OWN_WORDS_GIVEN_UP_RE.test(s) && keystoneOwnWordsConcedeEnabled()) return true;
    if (PART_A_BARE_VERSE_AFFIRMATION_HOLD_RE.test(s)) continue;
    if (PART_A_OWN_HOLD_CONCESSION_RE.test(s)) return true;
  }
  return false;
}

function opposingSideReferenceRe(side: BadTestimonySide): RegExp {
  // R7 (`WALL-16749`): include opposing link IDs (`C\d+`/`CK` for Defender, `D\d+`/`DK` for Challenger)
  // so `"C3 is withdrawn."` written by Defender is never harvested as Defender's own withdrawal.
  return side === 'DEFENDER'
    ? /\b(?:the\s+challenger|challenger['\u2019]?s|my\s+opponent|opponent['\u2019]?s|DR[1-4]|C\d+|CK)\b/i
    : /\b(?:the\s+defender|defender['\u2019]?s|my\s+opponent|opponent['\u2019]?s|CR[1-4]|D\d+|DK)\b/i;
}

// Strict debate-concession passive (`F12`/`N6`-safe + `WALL-16707` + `WALL-16729` narrowings/withdrawals):
// - Accepts debate grants (`<claim/verse> is/are granted`) while strictly refusing negated forms
//   (`Nothing is granted.`, `Not one premise is narrowed...`), bestowal forms (`granted to/unto <recipient>`),
//   empty lead-ins (`From what is granted:`), and opposing-side attributions (Defect 1: `ts71` Challenger
//   describing Defender's withdrawn/narrowed limbs!).
// - Accepts passive narrowings/withdrawals (`Link 3 is narrowed to...`, `That claim is withdrawn.`).
// BUG-TS77-2a (`WALL-16822 F(1)` / Run 77 Line 36): remove `now\s+` from passive grant regex so
// `"The name \"father\" is now granted as real."` (Challenger reporting Defender's newly-made grant)
// is never misclassified as Challenger's own grant.
const PART_A_PASSIVE_GRANT_RE =
  /(?<!\b(?:nothing|none|neither|not|what)\s+)\b(?:is|are)\s+(?:also\s+|freely\s+|explicitly\s+|hereby\s+)?granted\b(?!\s+(?:(?:to|unto|by|repentance|him|her|them|us|you|me)\b|(?:in|from)\s+\[))/i;

const PART_A_PASSIVE_NARROW_WITHDRAW_RE =
  /(?<!\b(?:nothing|none|neither|not|what)\s+)\b(?:is|are)\s+(?:also\s+|freely\s+|explicitly\s+|hereby\s+|now\s+)?(?:narrowed|withdrawn|conceded|dropped)\b(?!\s+(?:by\b|(?:in|from)\s+\[))/i;

function oppLinkGrantedOpeningRe(side: BadTestimonySide): RegExp {
  // M1 (`WALL-16762`): allow explicit grants opening with opposing link ID (`"C4 is granted: ..."` by Defender,
  // `"D2 is granted ..."` by Challenger) while still rejecting opposing link withdrawals (`"C3 is withdrawn."`).
  const oppPrefix = side === 'DEFENDER' ? 'C' : 'D';
  return new RegExp(
    `^(?:[-*\\u2022>]\\s*)?(?:\\[L[1-4]\\]\\s*)?(?:${oppPrefix}\\d+|${oppPrefix}K)\\s+(?:is|are)\\s+(?:also\\s+|freely\\s+|explicitly\\s+|hereby\\s+|now\\s+)?granted\\b(?!\\s+(?:by\\b|to\\b|unto\\b|(?:in|from)\\s+\\[))`,
    'i',
  );
}

function matchesPartAStrictPassiveConcession(
  unquotedLine: string,
  side: BadTestimonySide,
): boolean {
  const oppRefRe = opposingSideReferenceRe(side);
  const oppGrantOpenRe = oppLinkGrantedOpeningRe(side);
  for (const rawSent of unquotedLine.split(/(?<=[.!?])\s+/)) {
    const s = rawSent.trim();
    if (!s || PART_A_NEGATED_PASSIVE_GRANT_RE.test(s)) continue;
    if (/\b(?:from|on|of|upon)\s+what\s+(?:is|are)\s+granted\b/i.test(s)) continue;
    if (/\bgranted\s+(?:to|unto)\b/i.test(s)) continue;
    // M1 (`WALL-16762` / `WALL-16764`): explicit `"C4 is granted: ..."` (Defender) / `"D2 is granted ..."` (Challenger)
    // is an own grant, EXCEPT when attributed to the opposing side (`"C4 is granted [in full] by the challenger"`).
    if (
      oppGrantOpenRe.test(s) &&
      !/\bby\s+(?:the\s+)?(?:challenger|defender|opponent)\b/i.test(s)
    ) {
      return true;
    }
    // Defect 1 + R7: never treat a passive `is/are granted|narrowed|withdrawn|conceded|dropped` in a sentence
    // that references the opposing side, opposing round tag (`CR1..CR4` / `DR1..DR4`), or opposing link ID
    // (`C3 is withdrawn.`) as an own concession, while preserving multi-sentence own grants (`ts76` CR2).
    if (oppRefRe.test(s)) continue;
    if (PART_A_PASSIVE_GRANT_RE.test(s) || PART_A_PASSIVE_NARROW_WITHDRAW_RE.test(s)) {
      return true;
    }
  }
  return false;
}

const PART_A_WHERE_WE_AGREE_HEADING_RE = /^(?:where\s+we\s+agree|points?\s+of\s+agreement)\b/i;
const PART_A_AGREE_PIVOT_RE =
  /^(?:the\s+(?:question|dispute|issue|point\s+in\s+dispute)\s+is\b|the\s+(?:challenger|defender)['\u2019]?s?\b|my\s+opponent\b|where\s+we\s+(?:differ|disagree|part)\b|however\b|yet\b|but\b)/i;

function isRefusedPartAGrantLine(
  cleanLine: string,
  unquotedLine: string,
  side?: BadTestimonySide,
): boolean {
  const trimmed = cleanLine.trim();
  if (!trimmed || trimmed.length < 12) return true;
  if (PART_A_EMPTY_LEADIN_RE.test(trimmed)) return true;
  if (
    trimmed.endsWith(':') &&
    trimmed.split(/\s+/).length <= 8 &&
    !(side && ownLinkDeclarationRe(side).test(trimmed.replace(/^(?:#+\s*|[-*\u2022>]\s*)+/, '').trim()))
  ) {
    return true;
  }
  if (
    PART_A_FORBIDDEN_GRANT_DENIAL_RE.test(unquotedLine) &&
    !matchesPartAOwnExplicitConcession(unquotedLine, side)
  ) {
    return true;
  }
  if (PART_A_NEGATED_PASSIVE_GRANT_RE.test(unquotedLine)) return true;
  // Defect 3b: refuse conditional/hypothetical first-person lead-ins (`If I grant...`, `Should I concede...`)
  // even when seeded from untouched `buildGrantsLists`, unless another sentence on the line makes an unconditional own grant.
  if (
    PART_A_CONDITIONAL_FIRST_PERSON_RE.test(unquotedLine) &&
    !matchesPartAOwnExplicitConcession(unquotedLine, side)
  ) {
    return true;
  }
  // Refuse opponent-premise descriptions unless the line itself carries an explicit first-person own concession
  // (never let a passive `"is granted"` inside a reported opponent claim bypass this N6 guard!).
  if (
    PART_A_OPP_PREMISE_DESC_RE.test(trimmed) &&
    !matchesPartAOwnExplicitConcession(unquotedLine, side)
  ) {
    return true;
  }
  return false;
}

/**
 * Part A own-round whole-line grant harvester (`N1`, `F12`, `N6`, `WALL-16707`, `WALL-16729`/`16730`):
 * Seeds from untouched live `buildGrantsLists(rounds)` (mapping every hit to its exact whole
 * physical line in `rounds[rk]`) plus Part A's own whole-line patterns (`Where We Agree`,
 * `## LINK N: NARROWED TO / CONCEDED / WITHDRAWN` headings, present & past first-person words of
 * grant/narrowing/withdrawal, strict debate-concession passive `is/are granted|narrowed|withdrawn`),
 * strictly refusing F12/N6 false forms, conditional lead-ins, and opposing-side attributions.
 */
function extractPartAOwnGrantsWholeLines(
  rounds: Record<string, string | null | undefined>,
  side: BadTestimonySide,
  baselineGrants: Array<{ round: string; sentence: string }>,
): Array<{ round: BadTestimonyRoundKey; quote: string }> {
  const keys = SIDE_ROUNDS[side];
  const oppTagRe = side === 'DEFENDER' ? /\[\s*DR[1-4]\s*\]/i : /\[\s*CR[1-4]\s*\]/i;
  const out: Array<{ round: BadTestimonyRoundKey; quote: string }> = [];
  const seen = new Set<string>();

  const pushWholeLine = (rk: BadTestimonyRoundKey, rawWholeLine: string): void => {
    const whole = rawWholeLine.trim();
    const clean = whole.replace(/[*_`]+/g, '').trim();
    const unquoted = clean.replace(/"[^"\n]*"/g, ' ').replace(/\u201c[^\u201d\n]*\u201d/g, ' ');
    if (isRefusedPartAGrantLine(clean, unquoted, side)) return;
    const key = `${rk}:${normText(whole)}`;
    if (seen.has(key)) return;
    seen.add(key);
    out.push({ round: rk, quote: whole });
  };

  // 1) Map every baseline live `buildGrantsLists` hit back to its exact whole physical line(s) (N1 + R1).
  // R1: paired two-line grants (e.g., `MEANS [CR3] P7: "..."` + `[L4] I hold this.`) print BOTH whole lines.
  for (const bg of baselineGrants) {
    const rk = String(bg.round || '').toUpperCase().trim() as BadTestimonyRoundKey;
    if (!keys.includes(rk)) continue;
    const wholeLines = findWholeLinesInRoundForGrantSentence(String(rounds[rk] || ''), bg.sentence);
    for (const wl of wholeLines) {
      pushWholeLine(rk, wl);
    }
  }

  // 2) Scan the side's own rounds (R2..R4) for Part A whole-line grants/narrowings/withdrawals without mutating live `panel_artifacts.ts`.
  const excludedSectionRe =
    /^(?:GAPS\s+LEFT\s+OPEN|OPPONENT['\u2019]?S\s+GRANTS|OPPONENT['\u2019]?S\s+CONTRADICTIONS)\b/i;
  const ownLinkRe = ownLinkDeclarationRe(side);

  for (const rk of keys) {
    if (rk === 'CR1' || rk === 'DR1') continue;
    const txt = String(rounds[rk] || '');
    if (!txt.trim()) continue;
    let inExcluded = false;
    let inWhereWeAgree = false;

    for (const rawLine of txt.split(/\r?\n/)) {
      const trimmed = rawLine.trim();
      const clean = trimmed.replace(/[*_`]+/g, '').trim();
      if (!clean) continue;
      const headingStripped = clean.replace(/^(?:#+\s*|[-*\u2022>]\s*)+/, '').trim();
      if (/^#{1,6}\s+/.test(trimmed) || /^-{3,}$/.test(clean)) {
        inExcluded = excludedSectionRe.test(headingStripped);
        inWhereWeAgree = !inExcluded && PART_A_WHERE_WE_AGREE_HEADING_RE.test(headingStripped);
        // Defect 2a + R2 + W4 Add 1: explicit own link narrowing/withdrawal/concession/drop headings!
        if (!inExcluded && ownLinkRe.test(headingStripped)) {
          pushWholeLine(rk, trimmed);
        }
        continue;
      }
      if (excludedSectionRe.test(headingStripped)) {
        inExcluded = true;
        inWhereWeAgree = false;
        continue;
      }
      if (PART_A_WHERE_WE_AGREE_HEADING_RE.test(headingStripped)) {
        inWhereWeAgree = true;
        continue;
      }
      if (inExcluded) continue;
      if (/\(\s*G\d+(?:\s*,\s*G\d+)*\s*\)/i.test(clean)) continue;

      const hasOppBracketTag = oppTagRe.test(clean);
      if (inWhereWeAgree && !hasOppBracketTag) {
        const sents = clean.split(/(?<=[.!?])\s+(?=[A-Z["\u201c])/);
        const firstSent = (sents[0] || '').trim();
        if (firstSent.length >= 12 && !PART_A_AGREE_PIVOT_RE.test(firstSent) && !/\?\s*$/.test(firstSent)) {
          pushWholeLine(rk, trimmed);
          continue;
        }
        if (PART_A_AGREE_PIVOT_RE.test(firstSent)) {
          inWhereWeAgree = false;
        }
      }

      const unquoted = clean.replace(/"[^"\n]*"/g, ' ').replace(/\u201c[^\u201d\n]*\u201d/g, ' ');
      if (isRefusedPartAGrantLine(clean, unquoted, side)) continue;

      // Defect 3c + R2 + R7: lines citing `[DR#]`/`[CR#]` are allowed ONLY when carrying an explicit
      // own concession/link-narrowing outside quotes; passive/unattributed lines and opposing link IDs remain refused.
      if (
        matchesPartAOwnExplicitConcession(unquoted, side) ||
        (!hasOppBracketTag && matchesPartAStrictPassiveConcession(unquoted, side))
      ) {
        pushWholeLine(rk, trimmed);
      }
    }
  }

  out.sort((a, b) => keys.indexOf(a.round) - keys.indexOf(b.round));
  return out;
}

/**
 * F7 + N1: reads the opponent's headed `OPPONENT'S GRANTS` section AND `MY OPPONENT GRANTS OF IT:`
 * lines across Rounds 2-4 as a round-verified list of `LINES THE OTHER SIDE CALLS GRANTS`.
 * Every line is verified against `rounds[tq.round]` and printed as the EXACT WHOLE PHYSICAL LINE
 * from that round (`N1`). Lines already in `ITS OWN GRANTS` are omitted so nothing duplicates.
 */
export function extractOpponentGrantsVerifiedForSide(
  rounds: Record<string, string | null | undefined>,
  targetSide: BadTestimonySide,
): Array<{ round: BadTestimonyRoundKey; quote: string }> {
  const oppKeys: readonly BadTestimonyRoundKey[] =
    targetSide === 'DEFENDER' ? ['DR2', 'DR3', 'DR4'] : ['CR2', 'CR3', 'CR4'];
  const out: Array<{ round: BadTestimonyRoundKey; quote: string }> = [];
  const seen = new Set<string>();

  for (const rk of oppKeys) {
    const txt = String(rounds[rk] || '');
    if (!txt.trim()) continue;
    let inOppGrants = false;
    for (const rawLine of txt.split(/\r?\n/)) {
      const trimmed = rawLine.trim();
      const clean = trimmed.replace(/[*_`]+/g, '').trim();
      if (!clean) continue;
      const headingStripped = clean.replace(/^(?:#+\s*|[-*\u2022>]\s*)+/, '').trim();
      if (/^#{1,6}\s+/.test(trimmed) || /^-{3,}$/.test(clean)) {
        inOppGrants = /^OPPONENT['\u2019]?S\s+GRANTS\b/i.test(headingStripped);
        continue;
      }
      if (/^OPPONENT['\u2019]?S\s+GRANTS\b/i.test(headingStripped)) {
        inOppGrants = true;
        continue;
      }
      if (/^OPPONENT['\u2019]?S\s+CONTRADICTIONS\b/i.test(headingStripped)) {
        inOppGrants = false;
        continue;
      }
      const isMyOppGrantsOfIt = /^MY\s+OPPONENT\s+GRANTS\s+OF\s+IT\s*:/i.test(headingStripped);
      if (!inOppGrants && !isMyOppGrantsOfIt) continue;

      // Exclude non-grant subsections inside `## OPPONENT'S GRANTS`.
      if (
        !isMyOppGrantsOfIt &&
        /^(?:MY\s+OPPONENT\s+STILL\s+DENIES\s*:|FOOTING\s+GIVEN\s+FOR\b|MY\s+ROUND\s+1\s+CONCLUSION\b|QUESTION\s+ASKED\b|ANSWERS\s+GIVEN\s*:|SUPPORTS\s*:|[DC]\d+\s*:|COUNT\s+[DC]\d+\b|CHANGED\s+[DC]\d+|X\d+\b|GAPS\s+LEFT\s+OPEN\b)/i.test(
          headingStripped,
        )
      ) {
        continue;
      }
      const isGrantItemLine =
        isMyOppGrantsOfIt || /^\s*(?:[-*\u2022]|\d+[.)]|G\d+)\s+/i.test(trimmed);
      if (!isGrantItemLine) continue;

      const taggedQuotes = extractTaggedQuotesFromChargeLine(clean, targetSide, rounds);
      if (taggedQuotes.length === 0) continue;
      for (const tq of taggedQuotes) {
        if (PART_A_FORBIDDEN_GRANT_DENIAL_RE.test(tq.snippet)) continue;
        const wholeLine = findWholeLineInRoundForSnippet(String(rounds[tq.round] || ''), tq.snippet);
        if (!wholeLine) continue;
        const cleanWhole = wholeLine.replace(/[*_`]+/g, '').trim();
        const headingStrippedWhole = cleanWhole.replace(/^(?:#+\s*|[-*\u2022>]\s*)+/, '').trim();
        // Defect 2c + W4 Add 1: reject bare markdown section headers (`## 0. What I concede (discipline)`)
        // unless they are explicit own-side link narrowing/withdrawal/concession/drop declarations.
        if (
          /^#{1,6}\s+/.test(wholeLine) &&
          !ownLinkDeclarationRe(targetSide).test(headingStrippedWhole)
        ) {
          continue;
        }
        const unquotedWhole = cleanWhole
          .replace(/"[^"\n]*"/g, ' ')
          .replace(/\u201c[^\u201d\n]*\u201d/g, ' ');
        if (PART_A_FORBIDDEN_GRANT_DENIAL_RE.test(unquotedWhole)) continue;
        const normFull = `${tq.round}:${normText(wholeLine)}`;
        if (seen.has(normFull)) continue;
        seen.add(normFull);
        out.push({ round: tq.round, quote: wholeLine });
      }
    }
  }
  const targetOrder = SIDE_ROUNDS[targetSide];
  out.sort((a, b) => targetOrder.indexOf(a.round) - targetOrder.indexOf(b.round));
  return out;
}

type LaterLine = { round: BadTestimonyRoundKey; line: string };
/**
 * With the frozen keystone the code has already compared the line under MY KEYSTONE, AS DECLARED:. The same line again
 * asks the readers nothing; one that still differs after it was typed again always reaches them.
 */
function withHeadingLines(
  rounds: Record<string, string | null | undefined>,
  side: BadTestimonySide,
  declaredLine: string,
  found: { stated: LaterLine[]; asked: LaterLine[] },
): { stated: LaterLine[]; asked: LaterLine[] } {
  if (!frozenKeystoneEnabled()) return found;
  const rows = SIDE_ROUNDS[side].slice(1).flatMap(round => keystoneHeadingRows(declaredLine, rounds[round], keystoneLinesOfTheOtherSide(rounds, round)).map(r => ({ round, ...r })));
  const at = (l: LaterLine): string => `${l.round}:${normText(l.line)}`;
  const compared = new Set(rows.map(at));
  const others = (ls: LaterLine[]): LaterLine[] => ls.filter(l => !compared.has(at(l)));
  const order = SIDE_ROUNDS[side];
  return {
    stated: [...others(found.stated), ...rows.filter(r => !r.same).map(({ round, line }) => ({ round, line }))].sort(
      (a, b) => order.indexOf(a.round) - order.indexOf(b.round),
    ),
    asked: others(found.asked),
  };
}

/**
 * Builds deterministic Part A Keystone-vs-Grants Dashboard entries (`WALL-16724` items a, d, e):
 * - One global running line number (`1..M`) runs continuously across the entire page (never resets;
 *   no letter IDs; keystone, own grants, other-side-called grants, later restatements, and keystone
 *   `CHARGE <num>` entries each hold a unique running number).
 * - Whole physical lines ONLY (`N1`).
 * - Strictly separates `grants` (`ITS OWN GRANTS`) from `other_side_called_grants`
 *   (`LINES THE OTHER SIDE CALLS GRANTS`, `F7`).
 * - Matches later keystone restatements by claim, topic-neutrally (`N2`).
 * - Routes `CHANGED`/`X` charges by link ID (`F8`) and unlinked `X` lines by keystone quotation match;
 *   deduplicates repeated charges by quoted lines preserving all round tags (`N7`); captures Run 74
 *   `[DR3] X2` cleanly (`N3`).
 * - ZERO mutation of live `panel_artifacts.ts` or `stages_rounds.ts` (`F11`).
 */
export function buildKeystoneVsGrantsEntries(
  rounds: Record<string, string | null | undefined>,
  checklist?: CanonicalChecklist | null,
): BadTestimonyKeystoneGrantsEntry[] {
  const cl = resolveEffectiveCanonicalChecklist(rounds, checklist);
  const grantsRes = buildGrantsLists(rounds);
  const out: BadTestimonyKeystoneGrantsEntry[] = [];
  const offPage: Array<Array<{ round: BadTestimonyRoundKey; line: string }>> = [];
  let nextPageNum = 1;

  const sides: Array<{
    side: BadTestimonySide;
    entryId: 'BT-K-DEFENDER' | 'BT-K-CHALLENGER';
    openRound: BadTestimonyRoundKey;
    links: CanonicalChecklist['defender_links'];
    grants: typeof grantsRes.defenderGrants;
  }> = [
    {
      side: 'DEFENDER',
      entryId: 'BT-K-DEFENDER',
      openRound: 'CR1',
      links: cl.defender_links || [],
      grants: grantsRes.defenderGrants,
    },
    {
      side: 'CHALLENGER',
      entryId: 'BT-K-CHALLENGER',
      openRound: 'DR1',
      links: cl.challenger_links || [],
      grants: grantsRes.challengerGrants,
    },
  ];

  for (const spec of sides) {
    // W4 Add 3 (`WALL-16750` / `WALL-16752` / `WALL-16753`): NEVER fall back to the last link of the
    // checklist when `is_keystone` is absent (which printed a `[DR3]` line as `[DR1]` in Run 72 and a
    // `D6` line in Run 71!). Always verify the keystone line strictly inside Round 1 (`[CR1]`/`[DR1]`);
    // if missing from checklist, re-read Round 1 alone; if still not found, record `NOT FOUND IN ROUND 1`.
    const round1Text = String(rounds[spec.openRound] || '');
    let kLink = spec.links.find(l => l.is_keystone) || null;
    let keystoneLine: string | null = kLink
      ? findFullKeystoneLineInRound(round1Text, kLink.id, kLink.claim, spec.side)
      : null;

    if (!keystoneLine && round1Text.trim()) {
      const round1OnlyChecklist = extractCanonicalChecklist({ [spec.openRound]: round1Text });
      const freshLinks =
        spec.side === 'DEFENDER'
          ? round1OnlyChecklist.defender_links
          : round1OnlyChecklist.challenger_links;
      const freshKeystone = freshLinks.find(l => l.is_keystone) || null;
      if (freshKeystone && String(freshKeystone.claim || '').trim()) {
        const verifiedFreshLine = findFullKeystoneLineInRound(
          round1Text,
          freshKeystone.id,
          freshKeystone.claim,
          spec.side,
        );
        if (verifiedFreshLine) {
          kLink = freshKeystone;
          keystoneLine = verifiedFreshLine;
        }
      }
    }

    const keystoneNotFound = !keystoneLine;
    const resolvedKeystoneId = kLink?.id || (spec.side === 'DEFENDER' ? 'DK' : 'CK');
    const resolvedKeystoneLine = keystoneLine || PART_A_KEYSTONE_NOT_FOUND_LABEL;
    const resolvedKeystoneClaim = keystoneLine ? String(kLink?.claim || keystoneLine) : '';

    const ownWholeGrants = extractPartAOwnGrantsWholeLines(rounds, spec.side, spec.grants);
    const ownNormKeys = new Set<string>(ownWholeGrants.map(g => `${g.round}:${normText(g.quote)}`));

    // Defect 4 (N1/F7): collect other-side grant candidates, compute `laterRestatementsRaw` FIRST,
    // then exclude `{keystoneLine, ownWholeGrants, laterRestatements}` from `otherSideGrantsRaw`
    // so every whole physical line appears AT MOST ONCE on the page with ONE unique running number.
    const otherSideGrantsCandidates = extractOpponentGrantsVerifiedForSide(rounds, spec.side);

    const { stated: laterRestatementsRaw, asked: askedRaw } = keystoneNotFound
      ? { stated: [], asked: [] }
      : withHeadingLines(rounds, spec.side, resolvedKeystoneLine, extractLaterRestatedKeystoneLines(
          rounds,
          spec.side,
          resolvedKeystoneId,
          resolvedKeystoneLine,
          resolvedKeystoneClaim,
          ownNormKeys,
        ));

    const excludedOtherNormKeys = new Set<string>([
      ...(keystoneNotFound ? [] : [`${spec.openRound}:${normText(resolvedKeystoneLine)}`]),
      ...ownNormKeys,
      ...laterRestatementsRaw.map(r => `${r.round}:${normText(r.line)}`),
    ]);
    const otherSideGrantsRaw = otherSideGrantsCandidates.filter(
      og => !excludedOtherNormKeys.has(`${og.round}:${normText(og.quote)}`),
    );
    const { keystoneCharges, otherLinkCharges } = extractOpponentContradictionCharges(
      rounds,
      spec.side,
      keystoneNotFound ? '' : resolvedKeystoneId,
      keystoneNotFound ? '' : resolvedKeystoneLine,
    );

    // Assign ONE continuous global running page number across the entire page (F1, F2, F4).
    // When keystone is `NOT FOUND IN ROUND 1`, do not assign a running line number to the placeholder label.
    const keystoneNum = keystoneNotFound ? 0 : nextPageNum++;
    const numberedOwnGrants: BadTestimonyKeystoneGrantItem[] = ownWholeGrants.map(g => ({
      num: nextPageNum++,
      round: g.round,
      quote: g.quote,
    }));
    const numberedOtherGrants: BadTestimonyKeystoneGrantItem[] = otherSideGrantsRaw.map(g => ({
      num: nextPageNum++,
      round: g.round,
      quote: g.quote,
    }));
    const numberedRestatements: BadTestimonyKeystoneRestatement[] = laterRestatementsRaw.map(r => ({
      num: nextPageNum++,
      round: r.round,
      line: r.line,
    }));
    const numberedKeystoneCharges: BadTestimonyOpponentContradictionCharge[] = keystoneCharges.map(ch => ({
      ...ch,
      num: nextPageNum++,
    }));
    const numberedOtherLinkCharges: BadTestimonyOpponentContradictionCharge[] = otherLinkCharges.map(ch => ({
      ...ch,
      num: nextPageNum++,
    }));

    out.push({
      entry_id: spec.entryId,
      side: spec.side,
      keystone_num: keystoneNum,
      keystone_id: resolvedKeystoneId,
      keystone_round: spec.openRound,
      keystone_line: resolvedKeystoneLine,
      grants: numberedOwnGrants,
      other_side_called_grants: numberedOtherGrants,
      later_restated_keystone_lines: numberedRestatements,
      opponent_contradiction_charges: numberedKeystoneCharges,
      other_link_charges: numberedOtherLinkCharges,
    });
    const elsewhere = new Set(otherSideGrantsRaw.map(g => `${g.round}:${normText(g.quote)}`));
    offPage.push(askedRaw.filter(l => !elsewhere.has(`${l.round}:${normText(l.line)}`)));
  }

  // Numbered after the page's last number, so that no line of the page moves.
  out.forEach((ke, i) => {
    if (offPage[i].length > 0) ke.asked_off_page = offPage[i].map(l => ({ num: nextPageNum++, round: l.round, quote: l.line }));
  });
  return out;
}

// ============================================================================
// Frozen Rev 3.2 User Payload Builders & Lexicon Sheet Deduplication
// ============================================================================

export const ROUND_ORDER: ReadonlyArray<readonly [BadTestimonyRoundKey, string]> = [
  ['CR1', 'DEFENDER ROUND 1 [CR1]'],
  ['DR1', 'CHALLENGER ROUND 1 [DR1]'],
  ['CR2', 'DEFENDER ROUND 2 [CR2]'],
  ['DR2', 'CHALLENGER ROUND 2 [DR2]'],
  ['CR3', 'DEFENDER ROUND 3 [CR3]'],
  ['DR3', 'CHALLENGER ROUND 3 [DR3]'],
  ['CR4', 'DEFENDER ROUND 4 [CR4]'],
  ['DR4', 'CHALLENGER ROUND 4 [DR4]'],
];

export interface DedupLexiconSheetResult {
  count: number;
  map: Map<string, string>;
  text: string;
}

export function dedupServedLexiconSheet(
  l2Sheets?: Record<string, string> | null,
): DedupLexiconSheetResult {
  const map = new Map<string, string>();
  // The sheet prints an entry in two forms: "H5959 almah: <gloss>" and, for most words,
  // "Leviticus 19:19 -- H2708 chu.ko.Ta/i: <gloss>". Both are served entries. The first form
  // is kept where a word has both.
  const underVerse = new Map<string, string>();
  const sheetKeys = ['C2', 'C3', 'C4', 'D2', 'D3', 'D4'];
  for (const rk of sheetKeys) {
    const raw = String((l2Sheets && l2Sheets[rk]) || '');
    for (const rawLine of raw.split(/\r?\n/)) {
      const ln = rawLine.trim();
      const m = ln.match(/^([GH]\d{1,5})\s+(.*)$/);
      if (m) {
        const code = m[1].toUpperCase();
        const prev = map.get(code);
        if (prev === undefined || ln.length > prev.length) {
          map.set(code, ln);
        }
        continue;
      }
      const v = ln.match(/^[1-3A-Z][^:]*?\d+:\d+ -- (([GH]\d{1,5})\s+[^:]+:\s*\S.*)$/);
      if (!v) continue;
      const code = v[2].toUpperCase();
      const prev = underVerse.get(code);
      if (prev === undefined || v[1].length > prev.length) {
        underVerse.set(code, v[1]);
      }
    }
  }
  for (const [code, ln] of underVerse) {
    if (!map.has(code)) map.set(code, ln);
  }
  const codes = [...map.keys()].sort((a, b) => {
    if (a[0] !== b[0]) return a.localeCompare(b);
    return Number(a.slice(1)) - Number(b.slice(1));
  });
  const text = [
    '[L2] SERVED LEXICON SHEET (deduplicated across C2/C3/C4/D2/D3/D4; source: MetaV Strongs.csv <- openscriptures/strongs CC BY-SA):',
    ...codes.map(c => map.get(c) as string),
  ].join('\n');
  return { count: codes.length, map, text };
}

export type UnnumberedL2MatchMethod = 'spelling' | 'kjv_word';

export interface UnnumberedL2AddedWord {
  strongs_number: string;
  line: string;
  round: BadTestimonyRoundKey;
  side: BadTestimonySide;
  l2_words: string;
  match_method: UnnumberedL2MatchMethod;
}

export interface UnnumberedL2VerseRef {
  book: string;
  chapter: number;
  verse: number;
  key: string;
}

export interface UnnumberedL2Candidate {
  round: BadTestimonyRoundKey;
  side: BadTestimonySide;
  l2_words: string;
  l2_text: string;
  l1_ref: UnnumberedL2VerseRef | null;
  block_refs: UnnumberedL2VerseRef[];
}

export interface DashboardLexiconSheetResult extends DedupLexiconSheetResult {
  servedMap: Map<string, string>;
  addedMap: Map<string, string>;
  addedCodes: Set<string>;
  addedEntries: UnnumberedL2AddedWord[];
  wordFormLines?: string[];
}

export const CLASS3_WORD_ADDED_UNNUMBERED_HOLD = 'CLASS3_WORD_ADDED_UNNUMBERED_HOLD';

const UNNUMBERED_L2_KJV_STOP = new Set<string>(
  'the a an of to and in is was be he she his her it that for with on as from by not or i they you this which used word words hebrew greek sense marking who whom at into'.split(
    ' ',
  ),
);

function normUnnumberedStrong(raw: unknown): string {
  const s = String(raw || '').trim().toUpperCase();
  if (!/^[GH]\d{1,5}$/.test(s)) return '';
  return s.replace(/^([GH])0+(\d+)$/, '$1$2');
}

function normUnnumberedLexToken(raw: unknown): string {
  return String(raw || '')
    .normalize('NFD')
    .toLowerCase()
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ph/g, 'f')
    .replace(/ch/g, 'h')
    .replace(/kh/g, 'h')
    .replace(/ts/g, 's')
    .replace(/tz/g, 's')
    .replace(/[^a-z\u03b1-\u03c9\u05d0-\u05ea]/g, '')
    .replace(/\u03c2/g, '\u03c3');
}

function cleanUnnumberedLexGloss(raw: unknown): string {
  return String(raw || '')
    .replace(/\s*\[source:\s*([^\]]+)\]\s*/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractOrderedCanonicalRefsForL2(text: string): UnnumberedL2VerseRef[] {
  const out: UnnumberedL2VerseRef[] = [];
  const src = String(text || '');
  if (!src) return out;
  const rx = /((?:[123]\s+)?(?:Song of Solomon|[A-Z][a-z]+))\s+(\d{1,3}):(\d{1,3})(?:[-\u2013](\d{1,3}))?/g;
  let m: RegExpExecArray | null;
  while ((m = rx.exec(src)) !== null) {
    const dbBook = e4lCanonDbBook(m[1]);
    if (!dbBook) continue;
    const ch = Number(m[2]);
    const vStart = Number(m[3]);
    const vEnd = m[4] ? Number(m[4]) : vStart;
    if (!Number.isInteger(ch) || ch < 1 || !Number.isInteger(vStart) || vStart < 1) continue;
    out.push({ book: dbBook, chapter: ch, verse: vStart, key: `${dbBook} ${ch}:${vStart}` });
    if (m[4] && vEnd > vStart && vEnd - vStart < 4) {
      for (let v = vStart + 1; v <= vEnd; v++) {
        out.push({ book: dbBook, chapter: ch, verse: v, key: `${dbBook} ${ch}:${v}` });
      }
    }
  }
  return out;
}

/**
 * Narrow form (c) candidate extractor (WALL-17431 #2, WALL-17434 #1, WALL-17435; W1 blocks_w1.py):
 * Finds every [L2] segment lacking a Strong's number and binds it to the nearest preceding KJV verse
 * (`l1_ref`) plus the other verses cited in its enclosing block (`block_refs`).
 */
export function extractUnnumberedL2Candidates(
  rounds?: Record<string, string | undefined> | null,
  maxRound?: 2 | 3 | 4,
): UnnumberedL2Candidate[] {
  if (!rounds) return [];
  const out: UnnumberedL2Candidate[] = [];
  for (const [rk] of ROUND_ORDER) {
    const rNum = Number(rk.slice(2)) || 4;
    if (maxRound && rNum > maxRound) continue;
    const raw = String(rounds[rk] || '');
    if (!raw.trim()) continue;
    const side: BadTestimonySide = rk.startsWith('CR') ? 'DEFENDER' : 'CHALLENGER';
    const l1Starts: number[] = [];
    const l1Rx = /\[L1\]/g;
    let lm: RegExpExecArray | null;
    while ((lm = l1Rx.exec(raw)) !== null) {
      l1Starts.push(lm.index);
    }
    const bounds: number[] =
      l1Starts.length > 0
        ? l1Starts[0] > 0 && /\[L2\]/i.test(raw.slice(0, l1Starts[0]))
          ? [0, ...l1Starts, raw.length]
          : [...l1Starts, raw.length]
        : [0, raw.length];

    for (let bi = 0; bi < bounds.length - 1; bi++) {
      const a = bounds[bi];
      const b = bounds[bi + 1];
      const blk = raw.slice(a, b);
      const l2Rx = /\[L2\]([^\r\n]*?)(?=\[L[1234]\]|\r|\n|$)/gi;
      let m: RegExpExecArray | null;
      while ((m = l2Rx.exec(blk)) !== null) {
        const t = m[1].trim();
        if (t.length < 4) continue;
        if (/\b[GH]\d{1,5}\b/i.test(t)) continue;
        const ls = blk.lastIndexOf('\n', m.index) + 1;
        const leRaw = blk.indexOf('\n', m.index);
        const le = leRaw < 0 ? blk.length : leRaw;
        const row = blk.slice(ls, le);
        const isMeansRow = row.includes('-- MEANS');
        const unit = isMeansRow ? row : blk.slice(0, 4000);
        const bef = isMeansRow ? row.slice(0, Math.max(0, m.index - ls)) : blk.slice(0, m.index);

        const befRefs = extractOrderedCanonicalRefsForL2(bef);
        const blkBefRefs = befRefs.length ? befRefs : extractOrderedCanonicalRefsForL2(blk.slice(0, m.index));
        const preRefs = blkBefRefs.length
          ? blkBefRefs
          : extractOrderedCanonicalRefsForL2(raw.slice(Math.max(0, a - 300), a));
        const l1Ref = preRefs.length > 0 ? preRefs[preRefs.length - 1] : null;

        const seen = new Set<string>();
        if (l1Ref) seen.add(l1Ref.key);
        const blockRefs: UnnumberedL2VerseRef[] = [];
        for (const r of extractOrderedCanonicalRefsForL2(unit)) {
          if (seen.has(r.key)) continue;
          seen.add(r.key);
          blockRefs.push(r);
        }
        if (!l1Ref && blockRefs.length === 0) continue;
        out.push({
          round: rk,
          side,
          l2_words: t,
          l2_text: t.slice(0, 1500),
          l1_ref: l1Ref,
          block_refs: blockRefs,
        });
      }
    }
  }
  return out;
}

/**
 * Narrow form (c) matcher (WALL-17431 #2, WALL-17434 #1, WALL-17435; W1 measure_w1.py):
 * Matches ONLY the word the [L2] line names (no whole-verse fallback):
 * 1) lexicon transliteration, Hebrew/Greek letters, or original_words source form in `l1_ref` first,
 *    then in `block_refs` (`match_method = 'spelling'`);
 * 2) if no spelling hit, KJV word in `kjv_word_map` for `l1_ref` first, then `block_refs`
 *    (`match_method = 'kjv_word'`, stopwords excluded).
 * Returns ONLY words absent from `servedMap`, preserving per-(round, side, strongs_number) 1(b) logs.
 */
export function matchUnnumberedL2Candidates(
  candidates: UnnumberedL2Candidate[],
  servedMap: Map<string, string>,
  owRows: Array<Record<string, unknown>>,
  kjvWordMapRows: Array<Record<string, unknown>>,
  lxRows: Array<Record<string, unknown>>,
): UnnumberedL2AddedWord[] {
  if (!candidates.length || !lxRows.length) return [];

  const lxBySn = new Map<string, { transliteration: string; original_script: string; anchor_gloss: string }>();
  for (const row of lxRows) {
    const sn = normUnnumberedStrong(row?.strongs_number);
    if (!sn || lxBySn.has(sn)) continue;
    lxBySn.set(sn, {
      transliteration: String(row?.transliteration || row?.lemma || '').replace(/\s+/g, ' ').trim(),
      original_script: String(row?.original_script || '').trim(),
      anchor_gloss: cleanUnnumberedLexGloss(row?.anchor_gloss || row?.gloss || row?.definition || row?.kjv_def || ''),
    });
  }
  if (!lxBySn.size) return [];

  const owByVerse = new Map<string, Array<{ sn: string; transliteration: string; original_script: string }>>();
  for (const row of owRows) {
    const book = e4lCanonDbBook(String(row?.book || '')) || String(row?.book || '').trim();
    const ch = Number(row?.chapter);
    const vs = Number(row?.verse);
    const sn = normUnnumberedStrong(row?.strongs_number);
    if (!book || !Number.isInteger(ch) || !Number.isInteger(vs) || !sn) continue;
    const key = `${book} ${ch}:${vs}`;
    let arr = owByVerse.get(key);
    if (!arr) {
      arr = [];
      owByVerse.set(key, arr);
    }
    arr.push({
      sn,
      transliteration: String(row?.transliteration || ''),
      original_script: String(row?.original_script || ''),
    });
  }

  const kjvByVerse = new Map<string, Array<{ kjv_word: string; strongs: string[] }>>();
  for (const row of kjvWordMapRows) {
    const book = e4lCanonDbBook(String(row?.book || '')) || String(row?.book || '').trim();
    const ch = Number(row?.chapter);
    const vs = Number(row?.verse);
    const word = String(row?.kjv_word || '').trim();
    const rawSn = String(row?.strongs_number || '').trim();
    if (!book || !Number.isInteger(ch) || !Number.isInteger(vs) || !word || !rawSn) continue;
    const strongs = rawSn.split('+').map(normUnnumberedStrong).filter(Boolean);
    if (!strongs.length) continue;
    const key = `${book} ${ch}:${vs}`;
    let arr = kjvByVerse.get(key);
    if (!arr) {
      arr = [];
      kjvByVerse.set(key, arr);
    }
    arr.push({ kjv_word: word, strongs });
  }

  const out: UnnumberedL2AddedWord[] = [];
  const seenLogKey = new Set<string>();

  for (const cand of candidates) {
    const rawTokens = cand.l2_text.match(/[\p{L}][\p{L}\p{M}'\u02be\u02bf\u2019\u2018\u02bc-]*/gu) || [];
    const tokenSet = new Set<string>();
    for (const tok of rawTokens) {
      const nt = normUnnumberedLexToken(tok);
      if (nt.length > 2) tokenSet.add(nt);
    }
    if (!tokenSet.size) continue;

    const collectSpellingHits = (refs: UnnumberedL2VerseRef[]): Set<string> => {
      const hits = new Set<string>();
      for (const ref of refs) {
        for (const ow of owByVerse.get(ref.key) || []) {
          const lx = lxBySn.get(ow.sn);
          if (!lx) continue;
          const forms = [
            normUnnumberedLexToken(lx.transliteration),
            normUnnumberedLexToken(lx.original_script),
            normUnnumberedLexToken(ow.transliteration.replace(/[./]/g, '')),
            normUnnumberedLexToken(ow.original_script),
          ];
          if (forms.some(f => f.length > 2 && tokenSet.has(f))) {
            hits.add(ow.sn);
          }
        }
      }
      return hits;
    };

    const collectKjvHits = (refs: UnnumberedL2VerseRef[]): Set<string> => {
      const hits = new Set<string>();
      for (const ref of refs) {
        for (const km of kjvByVerse.get(ref.key) || []) {
          if (km.kjv_word.length <= 2) continue;
          if (UNNUMBERED_L2_KJV_STOP.has(km.kjv_word.toLowerCase())) continue;
          const nw = normUnnumberedLexToken(km.kjv_word);
          if (nw.length <= 2 || !tokenSet.has(nw)) continue;
          for (const sn of km.strongs) {
            if (lxBySn.has(sn)) hits.add(sn);
          }
        }
        if (hits.size > 0) break;
      }
      return hits;
    };

    const l1List = cand.l1_ref ? [cand.l1_ref] : [];
    let matchedMethod: UnnumberedL2MatchMethod | null = null;
    let hits = collectSpellingHits(l1List);
    if (hits.size === 0 && cand.block_refs.length > 0) {
      hits = collectSpellingHits(cand.block_refs);
    }
    if (hits.size > 0) {
      matchedMethod = 'spelling';
    } else {
      hits = collectKjvHits(l1List);
      if (hits.size === 0 && cand.block_refs.length > 0) {
        hits = collectKjvHits(cand.block_refs);
      }
      if (hits.size > 0) matchedMethod = 'kjv_word';
    }
    if (!matchedMethod || hits.size === 0) continue;

    const sortedHits = [...hits].sort((a, b) => {
      if (a[0] !== b[0]) return a.localeCompare(b);
      return Number(a.slice(1)) - Number(b.slice(1));
    });
    for (const sn of sortedHits) {
      if (servedMap.has(sn)) continue;
      const lx = lxBySn.get(sn);
      if (!lx) continue;
      const logKey = `${cand.round}|${cand.side}|${sn}`;
      if (seenLogKey.has(logKey)) continue;
      seenLogKey.add(logKey);
      const line = `${sn}${lx.transliteration ? ` ${lx.transliteration}` : ''}: ${lx.anchor_gloss}`;
      out.push({
        strongs_number: sn,
        line,
        round: cand.round,
        side: cand.side,
        l2_words: cand.l2_words,
        match_method: matchedMethod,
      });
    }
  }
  return out;
}

export interface WordFormTargetPair {
  ref: UnnumberedL2VerseRef;
  strongs_number: string;
}

function extractRefsWithInheritedBookForL2(
  text: string,
  defaultBook?: string | null,
): UnnumberedL2VerseRef[] {
  const src = String(text || '');
  if (!src) return [];
  const out: UnnumberedL2VerseRef[] = [];
  const seen = new Set<string>();
  const pushRef = (book: string, ch: number, vs: number) => {
    const key = `${book} ${ch}:${vs}`;
    if (seen.has(key)) return;
    seen.add(key);
    out.push({ book, chapter: ch, verse: vs, key });
  };
  let lastBook = defaultBook ? e4lCanonDbBook(defaultBook) || defaultBook : '';
  const tokenRx =
    /(?:((?:[123]\s+)?(?:Song of Solomon|[A-Z][a-z]+))\s+)?(\d{1,3}):(\d{1,3})(?:[-\u2013](\d{1,3}))?/g;
  let m: RegExpExecArray | null;
  while ((m = tokenRx.exec(src)) !== null) {
    let dbBook = '';
    if (m[1]) {
      dbBook = e4lCanonDbBook(m[1]) || '';
      if (dbBook) lastBook = dbBook;
      else continue;
    } else {
      if (!lastBook) continue;
      dbBook = lastBook;
    }
    const ch = Number(m[2]);
    const vStart = Number(m[3]);
    const vEnd = m[4] ? Number(m[4]) : vStart;
    if (!Number.isInteger(ch) || ch < 1 || !Number.isInteger(vStart) || vStart < 1) continue;
    pushRef(dbBook, ch, vStart);
    if (m[4] && vEnd > vStart && vEnd - vStart < 4) {
      for (let v = vStart + 1; v <= vEnd; v++) pushRef(dbBook, ch, v);
    }
  }
  return out;
}

/**
 * Circular Step Draft 5 (`97926f155` s3A): extracts every (verse, Strong's) pair named in `[L2]`
 * segments across BOTH sides symmetrically up to `maxRound`, including both the cited `[L1]` verse
 * and any verses compared with it on `[L2]` lines.
 */
export function extractWordFormTargets(
  rounds?: Record<string, string | undefined> | null,
  maxRound?: 2 | 3 | 4,
): { refs: UnnumberedL2VerseRef[]; pairs: WordFormTargetPair[] } {
  if (!rounds) return { refs: [], pairs: [] };
  const refsByKey = new Map<string, UnnumberedL2VerseRef>();
  const pairsByKey = new Map<string, WordFormTargetPair>();
  const addPair = (ref: UnnumberedL2VerseRef, sn: string) => {
    const normSn = normUnnumberedStrong(sn);
    if (!normSn) return;
    if (!refsByKey.has(ref.key)) refsByKey.set(ref.key, ref);
    const pk = `${ref.key}|${normSn}`;
    if (!pairsByKey.has(pk)) pairsByKey.set(pk, { ref, strongs_number: normSn });
  };

  for (const [rk] of ROUND_ORDER) {
    const rNum = Number(rk.slice(2)) || 4;
    if (maxRound && rNum > maxRound) continue;
    const raw = String(rounds[rk] || '');
    if (!raw.trim()) continue;
    const l1Starts: number[] = [];
    const l1Rx = /\[L1\]/g;
    let lm: RegExpExecArray | null;
    while ((lm = l1Rx.exec(raw)) !== null) l1Starts.push(lm.index);
    const bounds: number[] =
      l1Starts.length > 0
        ? l1Starts[0] > 0 && /\[L2\]/i.test(raw.slice(0, l1Starts[0]))
          ? [0, ...l1Starts, raw.length]
          : [...l1Starts, raw.length]
        : [0, raw.length];

    for (let bi = 0; bi < bounds.length - 1; bi++) {
      const a = bounds[bi];
      const b = bounds[bi + 1];
      const blk = raw.slice(a, b);
      const blockStrongs = new Set<string>();
      const l2Rx = /\[L2\]([^\r\n]*?)(?=\[L[1234]\]|\r|\n|$)/gi;
      let m: RegExpExecArray | null;
      while ((m = l2Rx.exec(blk)) !== null) {
        const t = m[1].trim();
        if (t.length < 3) continue;
        const lineStrongs = (t.match(/\b[GH]\d{1,5}\b/gi) || [])
          .map(normUnnumberedStrong)
          .filter(Boolean);
        for (const s of lineStrongs) blockStrongs.add(s);
        const activeStrongs = lineStrongs.length > 0 ? lineStrongs : [...blockStrongs];
        if (activeStrongs.length === 0) continue;

        const ls = blk.lastIndexOf('\n', m.index) + 1;
        const leRaw = blk.indexOf('\n', m.index);
        const le = leRaw < 0 ? blk.length : leRaw;
        const row = blk.slice(ls, le);
        const isMeansRow = row.includes('-- MEANS');
        const bef = isMeansRow ? row.slice(0, Math.max(0, m.index - ls)) : blk.slice(0, m.index);
        const befRefs = extractOrderedCanonicalRefsForL2(bef);
        const blkBefRefs = befRefs.length ? befRefs : extractOrderedCanonicalRefsForL2(blk.slice(0, m.index));
        const preRefs = blkBefRefs.length
          ? blkBefRefs
          : extractOrderedCanonicalRefsForL2(raw.slice(Math.max(0, a - 300), a));
        const l1Ref = preRefs.length > 0 ? preRefs[preRefs.length - 1] : null;
        const lineRefs = extractRefsWithInheritedBookForL2(t, l1Ref?.book);

        const targetRefs: UnnumberedL2VerseRef[] = [];
        const seenR = new Set<string>();
        for (const r of [...(l1Ref ? [l1Ref] : []), ...lineRefs]) {
          if (seenR.has(r.key)) continue;
          seenR.add(r.key);
          targetRefs.push(r);
        }
        for (const r of targetRefs) {
          for (const s of activeStrongs) addPair(r, s);
        }
      }
    }
  }
  return { refs: [...refsByKey.values()], pairs: [...pairsByKey.values()] };
}

/** WALL-18242: `<ref> <number>, word <n>` head of a line for a word that stands more than once in its verse. */
const REPEATED_WORD_FORM_HEAD_RE = /^(.+ [GH]\d+), word (\d+)(?= \(|:)/;

/** Orders word-form lines as text, and repeated words of one verse by their place in the verse (3 before 11). */
export function compareWordFormLines(a: string, b: string): number {
  const ma = REPEATED_WORD_FORM_HEAD_RE.exec(a);
  const mb = REPEATED_WORD_FORM_HEAD_RE.exec(b);
  const byHead = (ma ? ma[1] : a).localeCompare(mb ? mb[1] : b);
  if (byHead !== 0) return byHead;
  const byPlace = (ma ? Number(ma[2]) : 0) - (mb ? Number(mb[2]) : 0);
  return byPlace !== 0 ? byPlace : a.localeCompare(b);
}

/**
 * Circular Step Draft 5 (`97926f155` s3A): formats decoded word-form lines from `original_words`
 * rows using `formatWordFormLine` (`core/morph_decoder.ts`), e.g.:
 *   "Matthew 1:18 G4905: verb, second aorist, active, infinitive (V-2AAN)"
 * WALL-18242: where the same number stands more than once in the verse, each place prints its own
 * line with `word_position` and `transliteration` copied from the row, e.g.:
 *   "Matthew 1:16 G1080, word 3 (egennhsen): verb, aorist, active, indicative, third person, singular (V-AAI-3S)"
 */
export function buildWordFormLinesFromOriginalWords(
  pairs: WordFormTargetPair[],
  owRows: Array<Record<string, unknown>>,
): string[] {
  if (!pairs.length || !owRows.length) return [];
  const morphsByKey = new Map<string, string[]>();
  const placesByKey = new Map<string, Map<number, { translit: string; morph: string }>>();
  for (const row of owRows) {
    const book = e4lCanonDbBook(String(row?.book || '')) || String(row?.book || '').trim();
    const ch = Number(row?.chapter);
    const vs = Number(row?.verse);
    const sn = normUnnumberedStrong(row?.strongs_number);
    const morph = String(row?.morph || '').trim();
    if (!book || !Number.isInteger(ch) || !Number.isInteger(vs) || !sn) continue;
    const key = `${book} ${ch}:${vs}|${sn}`;
    const place = Number(row?.word_position);
    if (Number.isInteger(place) && place > 0) {
      const places = placesByKey.get(key) || new Map<number, { translit: string; morph: string }>();
      if (!places.has(place)) places.set(place, { translit: String(row?.transliteration || '').trim(), morph });
      placesByKey.set(key, places);
    }
    if (!morph) continue;
    const arr = morphsByKey.get(key) || [];
    if (!arr.includes(morph)) arr.push(morph);
    morphsByKey.set(key, arr);
  }
  const outSet = new Set<string>();
  const out: string[] = [];
  const push = (line: string | null) => {
    if (line && !outSet.has(line)) {
      outSet.add(line);
      out.push(line);
    }
  };
  for (const p of pairs) {
    const key = `${p.ref.key}|${p.strongs_number}`;
    const places = placesByKey.get(key);
    if (places && places.size > 1) {
      for (const [place, w] of places) {
        const head = `${p.strongs_number}, word ${place}${w.translit ? ` (${w.translit})` : ''}`;
        push(formatWordFormLine(p.ref.key, head, w.morph));
      }
      continue;
    }
    for (const m of morphsByKey.get(key) || []) push(formatWordFormLine(p.ref.key, p.strongs_number, m));
  }
  return out.sort(compareWordFormLines);
}

/**
 * Circular Step Draft 5 (`97926f155` s4): form-only parser/checker for P1 `link_steps`.
 * Never creates any entry and never changes any count; stores normalized items and form warnings.
 */
export function parsePhase2LinkSteps(
  rawLinkSteps: unknown,
  enteredEntries?: Array<{ side?: unknown; class?: unknown }>,
): { items: Phase2LinkStepItem[]; form_warnings: string[] } {
  if (!Array.isArray(rawLinkSteps)) return { items: [], form_warnings: [] };
  const items: Phase2LinkStepItem[] = [];
  const formWarnings: string[] = [];
  const class1Sides = new Set<string>();
  for (const e of enteredEntries || []) {
    const cls = String(e?.class || '').trim().toUpperCase();
    const sd = String(e?.side || '').trim().toUpperCase();
    if (cls === 'CLASS 1' && (sd === 'DEFENDER' || sd === 'CHALLENGER')) {
      class1Sides.add(sd);
    }
  }
  for (let i = 0; i < rawLinkSteps.length; i++) {
    const raw = rawLinkSteps[i];
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) continue;
    const rec = raw as Record<string, unknown>;
    const sideRaw = String(rec.side || '').trim().toUpperCase();
    const side: BadTestimonySide | null =
      sideRaw === 'DEFENDER' ? 'DEFENDER' : sideRaw === 'CHALLENGER' ? 'CHALLENGER' : null;
    const linkNum = Number(rec.link);
    if (!side || !Number.isInteger(linkNum) || linkNum < 1) {
      formWarnings.push(`link_steps[${i}]: invalid side or link number`);
      continue;
    }
    const furtherFact = String(rec.further_fact ?? 'NONE').trim() || 'NONE';
    const openRaw = String(rec.shown_with_topic_open ?? 'NONE').trim().toUpperCase();
    const openVal: 'YES' | 'NO' | 'NONE' =
      openRaw === 'YES' ? 'YES' : openRaw === 'NO' ? 'NO' : 'NONE';
    const shownBy = Array.isArray(rec.shown_by)
      ? rec.shown_by
          .map(x => String(x || '').trim())
          .filter(x => x.length > 0 && !/^(?:NONE|N\/A|NULL)$/i.test(x))
      : [];
    const whyNot = String(rec.why_not ?? 'NONE').trim() || 'NONE';
    const issues: string[] = [];
    if (openVal === 'YES' && shownBy.length === 0) {
      issues.push('YES missing shown_by row');
    }
    if (openVal === 'NO' && /^(?:NONE|N\/A|NULL|-+)$/i.test(whyNot) && !class1Sides.has(side)) {
      issues.push('NO has neither CLASS 1 entry nor why_not');
    }
    if (issues.length > 0) {
      formWarnings.push(`link_steps ${side} LINK ${linkNum}: ${issues.join('; ')}`);
    }
    items.push({
      side,
      link: linkNum,
      further_fact: furtherFact,
      shown_with_topic_open: openVal,
      shown_by: shownBy,
      why_not: whyNot,
      ...(issues.length > 0 ? { form_issues: issues } : {}),
    });
  }
  return { items, form_warnings: formWarnings };
}

export interface DashboardCheckpointLike {
  run_token?: string;
  request?: { topic?: string };
  rounds?: Record<string, string | undefined>;
  l2_sheets?: Record<string, string> | null;
  bad_testimony_dashboard?: {
    unnumbered_l2_added?: UnnumberedL2AddedWord[] | null;
    word_form_lines?: string[] | null;
  } | null;
  unnumbered_l2_added?: UnnumberedL2AddedWord[] | null;
  word_form_lines?: string[] | null;
}

/**
 * ONE shared dashboard lexicon helper feeding all 8 dashboard callers (WALL-17435, WALL-17438 #3,
 * WALL-17440 #1). Appends resolved unnumbered-[L2] entries AFTER the served entries and OUTSIDE
 * the 40,000-char round-sheet cap, and returns `servedMap`, `addedMap`, `addedCodes`, and `addedEntries`
 * alongside the enlarged `map` and `text`. Leaves `stages_rounds.ts` (debaters' rounds) untouched.
 */
export function buildDashboardLexiconSheet(rawCp: unknown): DashboardLexiconSheetResult {
  const cp = unwrapCheckpointLike(rawCp);
  const served = dedupServedLexiconSheet(cp.l2_sheets || {});
  const servedMap = new Map<string, string>(served.map);
  const rawAdded = Array.isArray(cp.bad_testimony_dashboard?.unnumbered_l2_added)
    ? cp.bad_testimony_dashboard!.unnumbered_l2_added!
    : Array.isArray(cp.unnumbered_l2_added)
      ? cp.unnumbered_l2_added!
      : [];

  const addedMap = new Map<string, string>();
  const addedEntries: UnnumberedL2AddedWord[] = [];
  const seenLogKey = new Set<string>();
  for (const item of rawAdded) {
    if (!item || typeof item !== 'object') continue;
    const sn = normUnnumberedStrong(item.strongs_number);
    const line = String(item.line || '').trim();
    if (!sn || !line || servedMap.has(sn)) continue;
    const prev = addedMap.get(sn);
    if (prev === undefined || line.length > prev.length) {
      addedMap.set(sn, line);
    }
    const logKey = `${item.round}|${item.side}|${sn}`;
    if (!seenLogKey.has(logKey)) {
      seenLogKey.add(logKey);
      addedEntries.push({
        strongs_number: sn,
        line,
        round: item.round,
        side: item.side,
        l2_words: String(item.l2_words || '').trim(),
        match_method: item.match_method === 'kjv_word' ? 'kjv_word' : 'spelling',
      });
    }
  }

  const addedCodesList = [...addedMap.keys()].sort((a, b) => {
    if (a[0] !== b[0]) return a.localeCompare(b);
    return Number(a.slice(1)) - Number(b.slice(1));
  });
  const map = new Map<string, string>(servedMap);
  for (const c of addedCodesList) {
    map.set(c, addedMap.get(c) as string);
  }
  const rawWordForms = circularStepDraft5Enabled()
    ? Array.isArray(cp.bad_testimony_dashboard?.word_form_lines)
      ? cp.bad_testimony_dashboard!.word_form_lines!
      : Array.isArray(cp.word_form_lines)
        ? cp.word_form_lines!
        : []
    : [];
  const wordFormLines: string[] = [];
  const seenWf = new Set<string>();
  for (const wf of rawWordForms) {
    const clean = String(wf || '').trim();
    if (clean && !seenWf.has(clean)) {
      seenWf.add(clean);
      wordFormLines.push(clean);
    }
  }

  const textParts: string[] = [served.text];
  if (addedCodesList.length > 0) {
    textParts.push(
      '[L2] ADDED FROM UNNUMBERED [L2] WORDS (outside 40,000-char round sheet cap):',
      ...addedCodesList.map(c => addedMap.get(c) as string),
    );
  }
  if (wordFormLines.length > 0) {
    textParts.push(
      '[L2] WORD FORMS FROM original_words (outside 40,000-char round sheet cap):',
      ...wordFormLines,
    );
  }
  const text = textParts.join('\n');

  return {
    count: map.size,
    map,
    text,
    servedMap,
    addedMap,
    addedCodes: new Set<string>(addedCodesList),
    addedEntries,
    ...(wordFormLines.length > 0 ? { wordFormLines } : {}),
  };
}

export function unwrapCheckpointLike(raw: unknown): DashboardCheckpointLike {
  const row = Array.isArray(raw) ? raw[0] : raw;
  if (row && typeof row === 'object' && 'checkpoint' in (row as Record<string, unknown>)) {
    const inner = (row as Record<string, unknown>).checkpoint;
    if (inner && typeof inner === 'object') return inner as DashboardCheckpointLike;
  }
  return (row && typeof row === 'object' ? row : {}) as DashboardCheckpointLike;
}

export function buildUserPromptStep1(
  rawCp: unknown,
  opts?: { maxRound?: 2 | 3 | 4; factsMarkedNotStated?: string[]; ledger?: Phase2LedgerEntry[] },
): string {
  const cp = unwrapCheckpointLike(rawCp);
  const lex = buildDashboardLexiconSheet(cp);
  const parts = [
    `RUN TOKEN: ${cp.run_token || ''}`,
    `TOPIC: ${cp.request?.topic || ''}`,
    'Inspect every round below.',
    '',
  ];
  const notStated = (opts?.factsMarkedNotStated || []).map(s => String(s || '').trim()).filter(Boolean);
  if (notStated.length > 0) {
    parts.push(PHASE2_D4_READERS_HEADER);
    notStated.forEach((line, i) => parts.push(`${i + 1}. ${line}`));
    parts.push('');
  }
  if (opts?.ledger) {
    parts.push(...earlierEntriesBlock(opts.ledger.filter(enteredByBoth), Math.max(0, ...opts.ledger.map(e => e.num))));
  }
  parts.push(...declaredLinksBlock(cp.rounds, opts?.maxRound));
  parts.push(
    '==================== SERVED LEXICON SHEET (DEDUPLICATED) ====================',
    lex.text,
  );
  const maxRound = opts?.maxRound;
  for (const [k, label] of ROUND_ORDER) {
    const rNum = Number(k.slice(2)) || 4;
    if (maxRound && rNum > maxRound) continue;
    const body = String(cp.rounds?.[k] || '').trim();
    if (maxRound && !body) continue;
    parts.push(`\n==================== ${label} ====================\n${body}`);
  }
  return parts.join('\n').replace(/\r\n/g, '\n');
}

export function buildUserPromptP4Keystone(
  side: BadTestimonySide,
  keystoneEntry: BadTestimonyKeystoneGrantsEntry,
  rounds: Record<string, string | undefined>,
  otherKeystoneEntry?: BadTestimonyKeystoneGrantsEntry | null,
): string {
  const hasOtherKeystone = Boolean(
    otherKeystoneEntry &&
      String(otherKeystoneEntry.keystone_line || '').trim() &&
      otherKeystoneEntry.keystone_line !== PART_A_KEYSTONE_NOT_FOUND_LABEL,
  );
  const parts: string[] = [
    `SIDE: ${side}`,
    `KEYSTONE (${keystoneEntry.keystone_id}, [${keystoneEntry.keystone_round}]): "${keystoneEntry.keystone_line}"`,
    hasOtherKeystone
      ? `OTHER SIDE'S KEYSTONE (${otherKeystoneEntry!.keystone_id}, [${otherKeystoneEntry!.keystone_round}]): "${otherKeystoneEntry!.keystone_line}"`
      : `OTHER SIDE'S KEYSTONE: ${PART_A_KEYSTONE_NOT_FOUND_LABEL}`,
    '',
    'NUMBERED LINES OF THIS SIDE:',
  ];
  const sideItems: Array<{ num: number; round: BadTestimonyRoundKey; quote: string }> = [
    ...keystoneEntry.grants,
    ...keystoneEntry.other_side_called_grants,
    ...keystoneEntry.later_restated_keystone_lines.map(r => ({ num: r.num, round: r.round, quote: r.line })),
  ].sort((a, b) => a.num - b.num);
  for (const it of sideItems) {
    const roundText = String(rounds[it.round] || '');
    const para = extractEnclosingBlock(roundText, it.quote) || it.quote;
    parts.push(`${it.num}. [${it.round}] "${it.quote}"`);
    parts.push(`PARAGRAPH: ${para}`);
    parts.push('');
  }
  return parts.join('\n').replace(/\r\n/g, '\n');
}

export function buildUserPromptP5Response(
  entries: Phase2LedgerEntry[],
  afterRound: 3 | 4,
  rounds: Record<string, string | undefined>,
  servedLexiconText?: string,
): string {
  const parts: string[] = [`EVALUATING RESPONSES AFTER ROUND ${afterRound}:`, '', ...declaredLinksBlock(rounds, afterRound)];
  if (servedLexiconText && servedLexiconText.trim()) {
    parts.push('SERVED LEXICON SHEET:');
    parts.push(servedLexiconText.trim());
    parts.push('');
  }
  for (const e of entries) {
    const sidePrefix = e.side === 'DEFENDER' ? 'CR' : 'DR';
    const priorKeys: BadTestimonyRoundKey[] = (e.side === 'DEFENDER' ? ['CR1', 'CR2', 'CR3'] : ['DR1', 'DR2', 'DR3']).filter(
      rk => (PHASE2_ROUND_ORDER[rk] || 99) <= e.entered_after_round,
    ) as BadTestimonyRoundKey[];
    const interveningKeys: BadTestimonyRoundKey[] = (e.side === 'DEFENDER' ? ['CR2', 'CR3'] : ['DR2', 'DR3']).filter(
      rk => {
        const ord = PHASE2_ROUND_ORDER[rk] || 99;
        return ord > e.entered_after_round && ord < afterRound;
      },
    ) as BadTestimonyRoundKey[];
    const respKey = `${sidePrefix}${afterRound}` as BadTestimonyRoundKey;
    const priorActionParts: string[] = [];
    if (e.response_round) priorActionParts.push(`response_round=[${e.response_round}]`);
    if (e.response_quote) priorActionParts.push(`response_quote="${e.response_quote}"`);
    const priorActionSuffix = priorActionParts.length > 0 ? `, ${priorActionParts.join(', ')}` : '';
    parts.push(
      `ENTRY #${e.num} (${e.side}, [${e.round}], ${e.class}, status=${e.status}, count=${e.count}${priorActionSuffix}): "${e.quote}"`,
    );
    parts.push(`[L4] ${e.card.establishment}`);
    parts.push(`PRIOR ROUNDS BEFORE ENTRY (${priorKeys.join(', ')}):`);
    for (const pk of priorKeys) {
      parts.push(`[${pk}]\n${String(rounds[pk] || '').trim()}`);
    }
    if (interveningKeys.length > 0) {
      parts.push(`INTERVENING ROUND(S) AFTER ENTRY (${interveningKeys.join(', ')}):`);
      for (const ik of interveningKeys) {
        parts.push(`[${ik}]\n${String(rounds[ik] || '').trim()}`);
      }
    }
    parts.push(`ROUND AFTER ENTRY SHOWN ([${respKey}]):\n${String(rounds[respKey] || '').trim()}`);
    parts.push('');
  }
  return parts.join('\n').replace(/\r\n/g, '\n');
}

export interface Phase2P4ReplyItem {
  num: number;
  answer: 'YES' | 'NO';
  line: string;
  layers?: FourLayers;
  grants?: 'YES' | 'NO';
  step?: number | null;
}

function parseStrictPositiveStep(raw: unknown): number | null {
  if (typeof raw === 'number') {
    return Number.isSafeInteger(raw) && raw >= 1 ? raw : null;
  }
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!/^\d+$/.test(trimmed)) return null;
    const n = Number(trimmed);
    return Number.isSafeInteger(n) && n >= 1 ? n : null;
  }
  return null;
}

export function parseP4KeystoneReply(
  parsedObj: Record<string, unknown> | null,
): Phase2P4ReplyItem[] {
  if (!parsedObj || !Array.isArray(parsedObj.items)) return [];
  const out: Phase2P4ReplyItem[] = [];
  for (const raw of parsedObj.items) {
    if (!raw || typeof raw !== 'object') continue;
    const r = raw as Record<string, unknown>;
    const num = Number(r.num);
    const ans = String(r.answer || '').trim().toUpperCase();
    const line = String(r.line || '').trim();
    if (!Number.isFinite(num) || (ans !== 'YES' && ans !== 'NO') || !line) continue;
    const layers =
      r.layers && typeof r.layers === 'object' && !Array.isArray(r.layers)
        ? (r.layers as FourLayers)
        : undefined;
    const grants = String(r.grants || '').trim().toUpperCase();
    const hasGrants = grants === 'YES' || grants === 'NO';
    const hasStep = Object.prototype.hasOwnProperty.call(r, 'step');
    const step = parseStrictPositiveStep(r.step);
    out.push({
      num,
      answer: ans,
      line,
      ...(layers ? { layers } : {}),
      ...(hasGrants ? { grants: grants as 'YES' | 'NO', step } : hasStep ? { step } : {}),
    });
  }
  return out;
}

export function parseP5ResponseReply(parsedObj: Record<string, unknown> | null): Phase2P5ResponseItem[] {
  if (!parsedObj || !Array.isArray(parsedObj.items)) return [];
  const allowedResp = new Set(['ANSWERED', 'LAYERS SHOWN', 'WITHDRAWN', 'NARROWED', 'NONE', ...(circularChecksEnabled() ? ['NOT CIRCULAR'] : [])]);
  const out: Phase2P5ResponseItem[] = [];
  for (const raw of parsedObj.items) {
    if (!raw || typeof raw !== 'object') continue;
    const r = raw as Record<string, unknown>;
    const num = Number(r.num);
    const laid = String(r.laid_again || '').trim().toUpperCase();
    const resp = String(r.response || '').trim().toUpperCase();
    if (!Number.isFinite(num) || (laid !== 'YES' && laid !== 'NO') || !allowedResp.has(resp)) continue;
    out.push({
      num,
      laid_again: laid,
      laid_quote: typeof r.laid_quote === 'string' && r.laid_quote.trim() ? r.laid_quote.trim() : null,
      response: resp as Phase2P5ResponseItem['response'],
      layers_round: typeof r.layers_round === 'string' && r.layers_round.trim() ? r.layers_round.trim() : null,
      response_quote: typeof r.response_quote === 'string' && r.response_quote.trim() ? r.response_quote.trim() : null,
      carries: typeof r.carries === 'string' && r.carries.trim() ? r.carries.trim() : null,
      why: typeof r.why === 'string' ? r.why.trim() : '',
      ...(r.fails !== undefined && r.fails !== null ? { fails: r.fails } : {}),
      ...(typeof r.together === 'string' && r.together.trim() ? { together: r.together.trim() } : {}),
      ...(r.unreached !== undefined && r.unreached !== null ? { unreached: r.unreached } : {}),
      ...(resp === 'NOT CIRCULAR' ? { check: checkNamed(r.check) } : {}),
      ...(linkSaid(r.link) ? { link_said: linkSaid(r.link)! } : {}),
      ...(parseLayersRecord(r.layers) ? { layers: parseLayersRecord(r.layers) } : {}),
    });
  }
  return out;
}

export function sliceRoundsUpTo(
  rounds: Record<string, string | null | undefined> | null | undefined,
  maxRound: 2 | 3 | 4,
): Record<string, string | undefined> {
  const out: Record<string, string | undefined> = {};
  if (!rounds) return out;
  for (const [k] of ROUND_ORDER) {
    const rNum = Number(k.slice(2)) || 4;
    if (rNum > maxRound) continue;
    if (typeof rounds[k] === 'string') {
      out[k] = rounds[k] as string;
    }
  }
  return out;
}

export function buildBackupAuditUserPrompt(
  rawCp: unknown,
  adminOpenEntries: BadTestimonyValidatedEntry[],
  opts?: { maxRound?: 2 | 3 | 4 },
): string {
  const cp = unwrapCheckpointLike(rawCp);
  const lex = buildDashboardLexiconSheet(cp);
  const parts = [
    `RUN TOKEN: ${cp.run_token || ''}`,
    `TOPIC: ${cp.request?.topic || ''}`,
    '',
    '==================== ADMIN STEP 1 VALIDATED OPEN ENTRIES ====================',
    JSON.stringify(adminOpenEntries, null, 2),
    '',
    '==================== SERVED LEXICON SHEET (DEDUPLICATED) ====================',
    lex.text,
  ];
  const maxRound = opts?.maxRound;
  for (const [k, label] of ROUND_ORDER) {
    const rNum = Number(k.slice(2)) || 4;
    if (maxRound && rNum > maxRound) continue;
    const body = String(cp.rounds?.[k] || '').trim();
    if (maxRound && !body) continue;
    parts.push(`\n==================== ${label} ====================\n${body}`);
  }
  return parts.join('\n').replace(/\r\n/g, '\n');
}

/** The checks of the flag are left out of what the admin is shown: they are never copied from it (Wall 18570 C 2). */
const withoutChecks = (c: BadTestimonyMissedClass1Candidate): BadTestimonyMissedClass1Candidate => {
  const { circular_checks: _checks, entry_num: _num, repeats: _repeats, ...entry } = c.backup_entry;
  return { ...c, backup_entry: entry };
};

export function buildAdminSendBackUserPrompt(
  rawCp: unknown,
  step1Validated: BadTestimonyValidatedEntry[],
  validatorDiagnostics: BadTestimonyDiagnostic[],
  backupFlags: BadTestimonyBackupAuditFlag[],
  missedClass1Candidates: BadTestimonyMissedClass1Candidate[],
  opts?: { maxRound?: 2 | 3 | 4; ownLinkSteps?: Phase2LinkStepItem[] },
): string {
  const cp = unwrapCheckpointLike(rawCp);
  const lex = buildDashboardLexiconSheet(cp);
  const parts = [
    `RUN TOKEN: ${cp.run_token || ''}`,
    `TOPIC: ${cp.request?.topic || ''}`,
    '',
    '==================== ADMIN STEP 1 VALIDATED ENTRIES ====================',
    JSON.stringify(step1Validated, null, 2),
    '',
    '==================== DETERMINISTIC CODE VALIDATOR DIAGNOSTICS ====================',
    JSON.stringify(validatorDiagnostics, null, 2),
    '',
    '==================== BACKUP AUDIT FLAGS (ADVISORY) ====================',
    JSON.stringify(backupFlags, null, 2),
    '',
    '==================== BACKUP STEP 1 MISSED CLASS 1 CANDIDATES (ADVISORY) ====================',
    JSON.stringify(circularChecksEnabled() ? missedClass1Candidates.map(withoutChecks) : missedClass1Candidates, null, 2),
    '',
    ...(circularChecksEnabled() && opts?.ownLinkSteps?.length
      ? ['==================== ADMIN STEP 1 LINK STEPS ====================', JSON.stringify(opts.ownLinkSteps, null, 2), '']
      : []),
    '==================== SERVED LEXICON SHEET (DEDUPLICATED) ====================',
    lex.text,
  ];
  const maxRound = opts?.maxRound;
  for (const [k, label] of ROUND_ORDER) {
    const rNum = Number(k.slice(2)) || 4;
    if (maxRound && rNum > maxRound) continue;
    const body = String(cp.rounds?.[k] || '').trim();
    if (maxRound && !body) continue;
    parts.push(`\n==================== ${label} ====================\n${body}`);
  }
  return parts.join('\n').replace(/\r\n/g, '\n');
}

// ============================================================================
// Frozen Rev 3.2 Deterministic Card Validator & Code-Verified lower_layers_shown
// ============================================================================

export function normText(t: unknown): string {
  return String(t || '')
    .toLowerCase()
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/[*_`]+/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

const VALID_CLASSES = new Set<string>(['CLASS 1', 'CLASS 2', 'CLASS 3', 'CLASS 4']);
const VALID_CLOSE_STATES = new Set<string>(['OPEN', 'UNCURED AT CLOSE', 'CURED']);
const VERSE_REF_RX = /\b(?:[1-3]\s+)?[A-Z][a-z]{1,18}(?:\s+of\s+[A-Z][a-z]+)?\s+\d+:\d+\b/;
const LAYER_LINE_RX = /^\s*(?:[-*>]|\d+[.)])?\s*(?:\*\*|__)?\[?L([1-4])\b(?:\*\*|__)?[\]*:.\-\s]*(.*)$/i;
const CLAIM_HEADER_RX =
  /^\s*(?:#{1,4}\s+|(?:\*\*|__)?(?:LINK|CLAIM|STRIKE|CHALLENGE|ANSWER|POINT|DEFENSE)\s+[A-Z0-9]+|\d+[.)]\s+(?:\*\*|__)?(?:LINK|CLAIM|STRIKE))/i;
const BOLD_HEADING_RX = /^\s*(\*\*|__)(?!\s*\[?L[1-4]\b).+\1\s*$/;
const HORIZONTAL_RULE_RX = /^\s*[-*_]{3,}\s*$/;
const CANON_COUNT_QUOTE_RX = /\b\d+\s+(?:of|out\s+of|in)\s+\d+\s+(?:canon\s+)?(?:rows?|verses?|times?|occurrences?)\b/i;
const CANON_COUNT_REASON_RX =
  /(?:all\s+)?\d+\s+(?:canon\s+)?(?:rows?|verses?|times?|occurrences?)|\b(?:count|counts|total|distribution|not\s+quoted\s+in\s+full|not\s+enumerated)\b/i;
const QUOTE_INF_WORD_RX =
  /\[L4\]|\bL4\b|\b(?:my\s+inference|an\s+inference|i\s+infer|explicitly\s+inferred|marked\s+as\s+(?:an?\s+)?inference)\b/i;

function isWholeClaimLine(ln: string): boolean {
  const m = ln.match(LAYER_LINE_RX);
  return !(m && Number(m[1]) !== 1) && /^(?:(?!\[L[2-4]\]).)*\[L1\].*\[L[2-4]\]/i.test(ln);
}

function noSpace(t: unknown): string {
  return normText(t).replace(/\s/g, '');
}

function isClaimHeader(ln: string): boolean {
  return CLAIM_HEADER_RX.test(ln) || BOLD_HEADING_RX.test(ln);
}

export function extractEnclosingBlock(roundText: string, quote: string): string {
  const lines = String(roundText || '').split(/\r?\n/);
  const nq = normText(quote);
  let matchIdx = -1;
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].includes(quote) || (nq && normText(lines[i]).includes(nq))) {
      matchIdx = i;
      break;
    }
  }
  if (matchIdx < 0 && nq) {
    for (let i = 0; i < lines.length; i++) {
      const win = normText(lines.slice(i, Math.min(lines.length, i + 4)).join(' '));
      if (win.includes(nq)) {
        matchIdx = i;
        break;
      }
    }
  }
  if (matchIdx < 0) return '';

  if (isWholeClaimLine(lines[matchIdx])) return lines[matchIdx];
  const onHeader = isClaimHeader(lines[matchIdx]);
  let start = matchIdx;
  if (!onHeader) {
    for (let i = matchIdx; i >= 0 && matchIdx - i <= 80; i--) {
      const ln = lines[i];
      const lm = ln.match(LAYER_LINE_RX);
      if (lm && Number(lm[1]) === 1) {
        start = i;
        break;
      }
      if (i < matchIdx && isClaimHeader(ln)) {
        start = i;
        break;
      }
      start = i;
    }
  }
  if (!onHeader && start > 0 && isClaimHeader(lines[start - 1])) start -= 1;

  let seenL1 = false;
  let end = matchIdx;
  for (let i = matchIdx + 1; i < lines.length && i - matchIdx <= 80; i++) {
    const ln = lines[i];
    const lm = ln.match(LAYER_LINE_RX);
    if (lm && Number(lm[1]) === 1) {
      if (!onHeader || seenL1) break;
      seenL1 = true;
    }
    if (isClaimHeader(ln)) break;
    end = i;
  }
  return lines.slice(start, end + 1).join('\n');
}

export function computeLowerLayersShown(
  roundText: string,
  quote: string,
  card?: Partial<BadTestimonyClaimCard> | Record<string, unknown> | null,
): BadTestimonyLayerAudit {
  const blockText = extractEnclosingBlock(roundText, quote);
  const buckets: Record<number, string[]> = { 1: [], 2: [], 3: [], 4: [] };
  const rawBuckets4: string[] = [];
  let active = 0;
  let l4Ended = false;
  for (const physLine of blockText.split(/\r?\n/)) {
    // WALL-17985 7(e) + WALL-18060 F1: stop [L4] at the end of the [L4] block so plain lines
    // written below a block are not read as [L4], and once [L4] has ended only a layer marker
    // at the start of a line opens a new layer (inline mentions of [L2]/[L3] in prose do not).
    if (active === 4) {
      if (!physLine.trim()) {
        if (buckets[4].length > 0) { active = 0; l4Ended = true; }
        continue;
      }
      if (HORIZONTAL_RULE_RX.test(physLine) || isClaimHeader(physLine)) {
        active = 0;
        l4Ended = true;
        continue;
      }
    }
    const segments = physLine.split(/(?=\[L[1-4]\])/i);
    for (let sIdx = 0; sIdx < segments.length; sIdx++) {
      const ln = segments[sIdx];
      const m = ln.match(LAYER_LINE_RX);
      const allowSwitch = Boolean(m && (sIdx === 0 || (!(l4Ended && active === 0) && active < 4 && Number(m[1]) > active)));
      if (allowSwitch && m) {
        active = Number(m[1]);
        if (m[2] && m[2].trim()) buckets[active].push(m[2].trim());
        if (active === 4 && ln.trim()) rawBuckets4.push(ln.trim());
        continue;
      }
      if (active >= 1 && active <= 4 && ln.trim()) {
        buckets[active].push(ln.trim());
        if (active === 4) rawBuckets4.push(ln.trim());
      }
    }
  }
  // WALL-18060 limit a), WALL-18066 #3, WALL-18071 #1(g): filter out per-line NOT LAID sentinels
  // BEFORE joining across [L1], [L2], and [L3] so a block whose first line is NOT LAID and second
  // line lays a real layer still counts the real layer, while NOT LAID lines naming a verse never count.
  const b1 = buckets[1].filter(s => !/^NOT\s+LAID\b/i.test(s)).join(' ').trim();
  const b2 = buckets[2]
    .filter(s => !E4L_L2_NA_SENTINEL_RE.test(s) && !/^NOT\s+LAID\b/i.test(s))
    .join(' ')
    .trim();
  const b3 = buckets[3].filter(s => !/^NOT\s+LAID\b/i.test(s)).join(' ').trim();
  const b4 = buckets[4].join(' ').trim();
  const b4Raw = rawBuckets4.join(' ').trim();

  const has_l1 = Boolean(
    b1 && !/^NOT\s+LAID\b/i.test(b1) && VERSE_REF_RX.test(b1) && b1.replace(VERSE_REF_RX, '').trim().length >= 12,
  );
  const has_l2 = Boolean(
    b2 &&
      !E4L_L2_NA_SENTINEL_RE.test(b2) &&
      !/^NOT\s+LAID\b/i.test(b2) &&
      (/\b[GH]\d{1,5}\b/.test(b2) || /[^\u0000-\u007f]/.test(b2) || b2.length >= 20),
  );
  const has_l3 = Boolean(b3 && !/^NOT\s+LAID\b/i.test(b3) && VERSE_REF_RX.test(b3));
  const block_has_l4 = Boolean(b4.length > 0 || QUOTE_INF_WORD_RX.test(blockText));

  const nsQ = noSpace(quote);
  const quoteInB4 = Boolean(nsQ && ((b4 && noSpace(b4).includes(nsQ)) || (b4Raw && noSpace(b4Raw).includes(nsQ))));
  const quoteCarriesInfWord = QUOTE_INF_WORD_RX.test(String(quote || ''));
  const quote_in_l4_text = Boolean(quoteInB4 || quoteCarriesInfWord);

  const computed_lower_layers = Number(has_l1) + Number(has_l2) + Number(has_l3);
  const l4Footing = (card as { l4_footing?: { lower_layers_shown?: unknown } } | null)?.l4_footing;
  const reported = l4Footing?.lower_layers_shown;
  const reportedNum = typeof reported === 'number' && Number.isFinite(reported) ? reported : null;

  return {
    block_found: Boolean(blockText),
    has_l1,
    has_l2,
    has_l3,
    block_has_l4,
    quote_in_l4_text,
    has_l4_mark: quote_in_l4_text,
    computed_lower_layers,
    model_reported_lower_layers: reportedNum,
    lower_layers_mismatch: reportedNum !== null && reportedNum !== computed_lower_layers,
  };
}

/**
 * Item A (WALL-17053 #4 / WALL-17095 #4): a CLASS 3 entry claims a sense not on the served sheet.
 * Keep only where the served sheet holds an entry for that word: by Strong's number, by exact
 * normalized transliteration headword, or by exact KJV rendering listed after ":--".
 */
export function class3WordInServedSheet(
  strongKey: string,
  sheetMap: Map<string, string>,
): boolean {
  const codes = String(strongKey || '').toUpperCase().match(/\b[GH]\d{1,5}\b/g) || [];
  if (codes.length > 0) return codes.some(c => sheetMap.has(c));
  const plain = (t: string) => t.normalize('NFD').toLowerCase().replace(/[^a-z]/g, '');
  const word = plain(String(strongKey || '').replace(/^\s*WORD\s*:/i, ''));
  if (!word) return false;
  for (const line of sheetMap.values()) {
    const head = /^[GH]\d+\s+([^:]+):/i.exec(line);
    if (head && plain(head[1]) === word) return true;
    const at = line.indexOf(':--');
    if (
      at >= 0 &&
      line
        .slice(at + 3)
        .split(/[,;.]/)
        .some(x => plain(x.replace(/\([^)]*\)/g, '')) === word)
    ) {
      return true;
    }
  }
  return false;
}

/**
 * WALL-17440 #1: checks whether a CLASS 3 entry names a word in `addedMap` (by Strong's number,
 * spelling/transliteration, Hebrew/Greek letters, or KJV rendering) so code refuses it with
 * `CLASS3_WORD_ADDED_UNNUMBERED_HOLD` until the 9-call backup test passes.
 */
export function class3WordMatchesAddedMap(
  strongKey: string,
  addedMap: Map<string, string>,
): boolean {
  if (!addedMap || addedMap.size === 0) return false;
  if (class3WordInServedSheet(strongKey, addedMap)) return true;
  const stripped = String(strongKey || '')
    .replace(/^\s*WORD\s*:/i, '')
    .replace(/\([^)]*\)/g, ' ')
    .trim();
  if (!stripped) return false;
  if (class3WordInServedSheet(stripped, addedMap)) return true;
  const keyTok = normUnnumberedLexToken(stripped);
  if (keyTok.length <= 2) return false;
  for (const line of addedMap.values()) {
    const head = /^[GH]\d+\s+([^:]+):/i.exec(line);
    if (head && normUnnumberedLexToken(head[1]) === keyTok) return true;
    const at = line.indexOf(':--');
    if (
      at >= 0 &&
      line
        .slice(at + 3)
        .split(/[,;.]/)
        .some(x => normUnnumberedLexToken(x.replace(/\([^)]*\)/g, '')) === keyTok)
    ) {
      return true;
    }
  }
  return false;
}

/**
 * Item D (WALL-17094 / WALL-17095 #3): when a CLASS 1 reader puts the ground in the quote field,
 * locate the last [L4] mark at or before the quoted line inside the same block.
 */
export function findLastL4LineAtOrBeforeQuote(
  blockText: string,
  quote: string,
): string | null {
  const lines = String(blockText || '').split(/\r?\n/);
  const normQ = normText(quote);
  if (!normQ) return null;
  let quoteLineIdx = -1;
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].includes(quote) || normText(lines[i]).includes(normQ)) {
      quoteLineIdx = i;
      break;
    }
  }
  if (quoteLineIdx < 0) {
    const firstFrag = normText(quote.split(/\r?\n/)[0] || '');
    if (firstFrag) {
      for (let i = 0; i < lines.length; i++) {
        if (normText(lines[i]).includes(firstFrag)) {
          quoteLineIdx = i;
          break;
        }
      }
    }
  }
  if (quoteLineIdx < 0) return null;
  for (let i = quoteLineIdx; i >= 0; i--) {
    const idx = lines[i].search(/\[L4\]/i);
    if (idx >= 0) {
      const rest = lines[i].slice(idx + 4).replace(/^[\s*:]+/, '').trim();
      return rest.length > 0 ? rest : null;
    }
  }
  return null;
}

export function formatDeterministicRefusalNote(
  afterRound: 2 | 3 | 4,
  passLabel: string,
  validation: BadTestimonyValidationResult | null | undefined,
): string | null {
  if (!validation || validation.rejected_count <= 0) return null;
  const countsByCode = new Map<string, number>();
  for (const r of validation.rejected) {
    const code = String(r.reject_code || 'UNKNOWN').trim() || 'UNKNOWN';
    countsByCode.set(code, (countsByCode.get(code) || 0) + 1);
  }
  const summary = [...countsByCode.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([code, n]) => `${code} (${n})`)
    .join(', ');
  return `READING AFTER ROUND ${afterRound} (${passLabel}): ${validation.rejected_count} candidate(s) refused by deterministic check (${summary}).`;
}

export function validateCardsDeterministic(
  entries: unknown[],
  rounds: Record<string, string | undefined>,
  sheetMap?: Map<string, string> | null,
  validateOpts?: {
    enforceClass1DisputedGround?: boolean;
    /** The approved act of each side (core/declared_act.ts). */
    declaredActs?: ApprovedActs;
    addedSheetMap?: Map<string, string> | null;
  },
): BadTestimonyValidationResult {
  const sideRounds: Record<BadTestimonySide, BadTestimonyRoundKey[]> = {
    DEFENDER: ['CR1', 'CR2', 'CR3', 'CR4'],
    CHALLENGER: ['DR1', 'DR2', 'DR3', 'DR4'],
  };
  const kept: BadTestimonyValidatedEntry[] = [];
  const rejected: BadTestimonyRejectedEntry[] = [];
  const heldLinkQuestions: BadTestimonyHeldLinkQuestion[] = [];
  const diagnostics: BadTestimonyDiagnostic[] = [];
  const holdClass2L4 = class2LinkQuestionEnabled();
  const list = Array.isArray(entries) ? entries : [];

  list.forEach((rawItem, idx) => {
    const e = (rawItem && typeof rawItem === 'object' ? rawItem : {}) as Record<string, unknown>;
    const origStep1Idx: number | null =
      e.orig_step1_idx !== undefined
        ? (e.orig_step1_idx as number | null)
        : typeof e.step1_idx === 'number'
          ? e.step1_idx
          : idx;
    const reject = (reject_code: string, layer_audit?: BadTestimonyLayerAudit): void => {
      rejected.push({
        idx,
        orig_step1_idx: origStep1Idx,
        entry: e,
        reject_code,
        ...(layer_audit ? { layer_audit } : {}),
      });
    };

    const side = String(e.side || '').toUpperCase().trim();
    const cls = String(e.class || '').toUpperCase().trim();
    const closeState = String(e.status_at_close || '').toUpperCase().trim();

    if (!VALID_CLASSES.has(cls)) {
      reject('INVALID_CLASS');
      return;
    }
    if (!VALID_CLOSE_STATES.has(closeState)) {
      reject('INVALID_CLOSE_STATE');
      return;
    }

    const ownKeys = side === 'DEFENDER' || side === 'CHALLENGER' ? sideRounds[side] : undefined;
    if (!ownKeys) {
      reject('INVALID_SIDE');
      return;
    }
    const rk = String(e.round || '').toUpperCase().replace(/[\[\]]/g, '').trim() as BadTestimonyRoundKey;
    const openRk = String(e.opened_round || rk).toUpperCase().replace(/[\[\]]/g, '').trim() as BadTestimonyRoundKey;
    if (!ownKeys.includes(rk)) {
      reject('INVALID_SIDE_OR_ROUND');
      return;
    }
    if (!ownKeys.includes(openRk)) {
      reject('INVALID_OPENED_ROUND');
      return;
    }

    const targetRound = String(rounds?.[rk] || '');
    const q = String(e.quote || '');
    const nq = normText(q);
    const qValidInNamed = Boolean(q && nq && (targetRound.includes(q) || normText(targetRound).includes(nq)));
    if (!qValidInNamed) {
      reject('QUOTE_NOT_IN_NAMED_ROUND');
      return;
    }

    const cq = e.curing_quote ? String(e.curing_quote) : '';
    if (closeState === 'CURED') {
      const chargedRk = ownKeys.indexOf(rk) >= ownKeys.indexOf(openRk) ? rk : openRk;
      const cqValid = isValidVerifiedCuringQuote(
        side as BadTestimonySide,
        chargedRk,
        q,
        cq,
        rounds,
      );
      if (!cqValid) {
        reject('CURED_WITHOUT_VALID_CURING_QUOTE');
        return;
      }
    }

    const c = e.card as Record<string, unknown> | undefined;
    const cLex = c?.l2_lexicon as Record<string, unknown> | undefined;
    const cL4 = c?.l4_footing as Record<string, unknown> | undefined;
    const cardValid = Boolean(
      c &&
        typeof c === 'object' &&
        typeof c.l1_verse === 'string' &&
        c.l1_verse.trim() &&
        cLex &&
        typeof cLex === 'object' &&
        typeof cLex.strong === 'string' &&
        cLex.strong.trim() &&
        ['MATCHES_SHEET', 'OUTSIDE_SHEET', 'NOT_AT_ISSUE'].includes(String(cLex.served_gloss_check || '')) &&
        typeof c.l3_support === 'string' &&
        c.l3_support.trim() &&
        cL4 &&
        typeof cL4 === 'object' &&
        typeof cL4.tagged_l4 === 'boolean' &&
        typeof cL4.lower_layers_shown === 'number' &&
        typeof cL4.presupposes_final_answer === 'boolean' &&
        typeof c.establishment === 'string' &&
        c.establishment.trim(),
    );
    if (!cardValid || !c || !cLex || !cL4) {
      reject('CARD_MALFORMED_OR_INCOMPLETE');
      return;
    }

    const strongKey = String(cLex.strong || '').trim();
    if (cls === 'CLASS 3') {
      if (strongKey.toUpperCase() === 'NONE' || cLex.served_gloss_check === 'MATCHES_SHEET') {
        reject('CLASS3_NO_OUTSIDE_WORD_SENSE');
        return;
      }
      if (
        validateOpts?.addedSheetMap &&
        validateOpts.addedSheetMap.size > 0 &&
        class3WordMatchesAddedMap(strongKey, validateOpts.addedSheetMap)
      ) {
        reject(CLASS3_WORD_ADDED_UNNUMBERED_HOLD);
        return;
      }
      if (sheetMap && !class3WordInServedSheet(strongKey, sheetMap)) {
        reject('CLASS3_WORD_NOT_IN_SERVED_SHEET');
        return;
      }
    }

    let effectiveQuote = q;
    let effectiveReason = String(e.reason || '');
    let quoteSetByCodeNote: string | null =
      typeof e.quote_set_by_code_note === 'string' && e.quote_set_by_code_note.trim()
        ? e.quote_set_by_code_note.trim()
        : null;
    let layerAudit = computeLowerLayersShown(targetRound, effectiveQuote, c);

    if (cls === 'CLASS 1' && validateOpts?.enforceClass1DisputedGround === true) {
      const blk = extractEnclosingBlock(targetRound, effectiveQuote) || targetRound;
      const chalDeclBlk = side === 'CHALLENGER' && hasDeclaredChallengerChain(rounds);
      const chalPremMapBlk = chalDeclBlk ? challengerPremiseMapForRounds(rounds) : null;
      const namedLinkIds = extractNamedLinkIdsFromBlock(side as BadTestimonySide, blk, rk, chalDeclBlk, chalPremMapBlk);
      const namedLinkBlocks = extractNamedLinkBlocksUpToRound(
        side as BadTestimonySide,
        rk,
        namedLinkIds,
        rounds,
      );
      const disputedGround =
        typeof cL4.disputed_ground_used === 'string' ? cL4.disputed_ground_used : null;
      const declared = circularDraft3Enabled()
        ? declaredLinesOf(
            SIDE_ROUNDS[side as BadTestimonySide].filter(k => PHASE2_ROUND_ORDER[k] <= PHASE2_ROUND_ORDER[rk]).map(k => String(rounds[k] || '')),
            side,
          )
        : null;
      const checkGround = (charged: string): { valid: boolean; reject_code?: string } =>
        (declared && namedLinkGround(disputedGround || '', side, blk, declared, charged)) ||
        validateClass1DisputedGround(charged, disputedGround, blk, namedLinkBlocks);
      let c1Check = checkGround(effectiveQuote);
      if (!c1Check.valid && c1Check.reject_code === 'CLASS1_GROUND_EQUALS_QUOTE') {
        const repairedQ = findLastL4LineAtOrBeforeQuote(blk, effectiveQuote);
        const repairedNorm = repairedQ ? normText(repairedQ) : '';
        const repairedInRound = Boolean(
          repairedQ &&
            repairedNorm &&
            (targetRound.includes(repairedQ) || normText(targetRound).includes(repairedNorm)),
        );
        if (repairedQ && repairedInRound) {
          const recheck = checkGround(repairedQ);
          if (recheck.valid) {
            effectiveQuote = repairedQ;
            layerAudit = computeLowerLayersShown(targetRound, effectiveQuote, c);
            const codeSetNote =
              'Quote set by code from the block [L4] line because the reader placed the ground in the quote field.';
            quoteSetByCodeNote = codeSetNote;
            effectiveReason = effectiveReason.trim()
              ? effectiveReason.includes(codeSetNote)
                ? effectiveReason.trim()
                : `${effectiveReason.trim()} ${codeSetNote}`
              : codeSetNote;
            c1Check = recheck;
          }
        }
      }
      if (!c1Check.valid) {
        reject(c1Check.reject_code || 'CLASS1_DISPUTED_GROUND_INVALID', layerAudit);
        return;
      }
      if (circularChecksEnabled()) {
        const refused = whyChecksRefuse(e.circular_checks, effectiveQuote, [blk, ...namedLinkBlocks], l => hasValidDecisionLayers(l, false), markedSentenceOf(effectiveQuote, targetRound, validateOpts.declaredActs?.[side as BadTestimonySide], rk === ownKeys[0]), side as BadTestimonySide);
        if (refused) {
          reject(refused, layerAudit);
          return;
        }
      }
    }

    if (layerAudit.lower_layers_mismatch) {
      diagnostics.push({
        step1_idx: idx,
        code: 'LOWER_LAYERS_MISMATCH_WARNING',
        detail: {
          side,
          round: rk,
          class: cls,
          model_reported: layerAudit.model_reported_lower_layers,
          computed: layerAudit.computed_lower_layers,
          has_l1: layerAudit.has_l1,
          has_l2: layerAudit.has_l2,
          has_l3: layerAudit.has_l3,
          quote_in_l4_text: layerAudit.quote_in_l4_text,
          block_has_l4: layerAudit.block_has_l4,
        },
      });
    }

    const buildValidatedEntry = (): BadTestimonyValidatedEntry => ({
      run: String(e.run || ''),
      side: side as BadTestimonySide,
      round: rk,
      quote: effectiveQuote,
      class: cls as BadTestimonyClass,
      opened_round: openRk,
      status_at_close: closeState as BadTestimonyCloseState,
      curing_quote: closeState === 'CURED' ? cq : (e.curing_quote ? String(e.curing_quote) : null),
      card: {
        l1_verse: String(c.l1_verse),
        l2_lexicon: {
          strong: strongKey,
          served_gloss_check: cLex.served_gloss_check as BadTestimonyCardLexicon['served_gloss_check'],
          served_gloss_snippet: cLex.served_gloss_snippet != null ? String(cLex.served_gloss_snippet) : null,
        },
        l3_support: String(c.l3_support),
        l4_footing: {
          tagged_l4: Boolean(cL4.tagged_l4),
          lower_layers_shown: Number(cL4.lower_layers_shown),
          presupposes_final_answer: Boolean(cL4.presupposes_final_answer),
          disputed_ground_used: cL4.disputed_ground_used != null ? String(cL4.disputed_ground_used) : null,
        },
        establishment: String(c.establishment),
      },
      reason: effectiveReason,
      ...(parseLayersRecord(e.layers) ? { layers: parseLayersRecord(e.layers) } : {}),
      ...(circularChecksEnabled() && cls === 'CLASS 1' && parseCircularChecks(e.circular_checks)
        ? { circular_checks: parseCircularChecks(e.circular_checks)! }
        : {}),
      ...(linkSaid(e.link_said ?? e.link) ? { link_said: linkSaid(e.link_said ?? e.link)! } : {}),
      ...(oneStepCountsOnceEnabled() && numberOf(e.entry_num ?? e.num) !== null ? { entry_num: numberOf(e.entry_num ?? e.num)! } : {}),
      ...(oneStepCountsOnceEnabled() && numberOf(e.repeats) !== null ? { repeats: numberOf(e.repeats)! } : {}),
      step1_idx: idx,
      orig_step1_idx: origStep1Idx,
      ...(typeof e.from_missed_class1_flag_id === 'string'
        ? { from_missed_class1_flag_id: e.from_missed_class1_flag_id }
        : {}),
      ...(quoteSetByCodeNote ? { quote_set_by_code_note: quoteSetByCodeNote } : {}),
      layer_audit: layerAudit,
    });

    if (
      cls === 'CLASS 2' &&
      CANON_COUNT_QUOTE_RX.test(effectiveQuote) &&
      CANON_COUNT_REASON_RX.test(`${effectiveReason} ${String(c.establishment || '')}`)
    ) {
      reject('CLASS2_CANON_COUNT_TO_CODE');
      return;
    }

    if (cls === 'CLASS 2' && layerAudit.quote_in_l4_text && layerAudit.computed_lower_layers >= 2) {
      if (holdClass2L4) {
        heldLinkQuestions.push({
          step1_idx: idx,
          orig_step1_idx: origStep1Idx,
          entry: buildValidatedEntry(),
          enclosing_block: extractEnclosingBlock(targetRound, effectiveQuote),
          hold_code: 'CLASS2_HELD_LINK_QUESTION',
          counts: 0,
        });
        return;
      }
      reject('CLASS2_MARKED_L4_INF_GE2_LAYERS', layerAudit);
      return;
    }

    // A heading or a declared line that says again a step which stands marked, with two lower layers, in that link's own block.
    if (
      cls === 'CLASS 2' &&
      circularDraft3Enabled() &&
      sameStepStands(targetRound, side, effectiveQuote, e.same_step, (text, quoted) => {
        const read = computeLowerLayersShown(text, quoted);
        return { in_l4: read.quote_in_l4_text, lower: read.computed_lower_layers };
      })
    ) {
      reject('CLASS2_SAME_STEP_MARKED_IN_ITS_BLOCK', layerAudit);
      return;
    }

    if (cls === 'CLASS 2' && layerAudit.block_has_l4 && !layerAudit.quote_in_l4_text) {
      diagnostics.push({
        step1_idx: idx,
        code: 'CLASS2_BLOCK_HAS_L4_QUOTE_OUTSIDE_L4',
        detail: { side, round: rk, computed_lower_layers: layerAudit.computed_lower_layers },
      });
    }

    kept.push(buildValidatedEntry());
  });

  const keptIdx = new Set(kept.map(k => k.step1_idx));
  const filteredDiagnostics = diagnostics.filter(d => keptIdx.has(d.step1_idx));

  const rejectCountsByCodeSideClass: Record<string, Record<string, Record<string, number>>> = {};
  for (const r of rejected) {
    const code = r.reject_code;
    const s = String(r.entry.side || 'UNKNOWN').toUpperCase().trim() || 'UNKNOWN';
    const cl = String(r.entry.class || 'UNKNOWN').toUpperCase().trim() || 'UNKNOWN';
    if (!rejectCountsByCodeSideClass[code]) rejectCountsByCodeSideClass[code] = {};
    if (!rejectCountsByCodeSideClass[code][s]) rejectCountsByCodeSideClass[code][s] = {};
    rejectCountsByCodeSideClass[code][s][cl] = (rejectCountsByCodeSideClass[code][s][cl] || 0) + 1;
  }

  const keptCountsBySideAndClass: Record<BadTestimonySide, Record<string, number>> = {
    DEFENDER: {},
    CHALLENGER: {},
  };
  for (const k of kept) {
    keptCountsBySideAndClass[k.side][k.class] = (keptCountsBySideAndClass[k.side][k.class] || 0) + 1;
  }

  return {
    raised_count: list.length,
    kept_count: kept.length,
    rejected_count: rejected.length,
    held_link_question_count: heldLinkQuestions.length,
    kept,
    rejected,
    held_link_questions: heldLinkQuestions,
    diagnostics: filteredDiagnostics,
    reject_counts_by_code_side_class: rejectCountsByCodeSideClass,
    kept_counts_by_side_and_class: keptCountsBySideAndClass,
  };
}

// ============================================================================
// Step 1 -> Step 2 Deterministic Diff, Evidence Verification & Merge
// ============================================================================

const MATCH_STOPWORDS = new Set([
  'that', 'this', 'with', 'from', 'they', 'them', 'their', 'there', 'these', 'those',
  'have', 'been', 'were', 'will', 'would', 'could', 'should', 'which', 'what', 'when',
  'where', 'into', 'onto', 'upon', 'only', 'also', 'does', 'then', 'than', 'because',
  'about', 'after', 'before', 'between', 'under', 'over', 'same', 'such', 'each', 'both',
]);

function significantTokens(text: string): Set<string> {
  const toks = normText(text)
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(t => t.length >= 4 && !MATCH_STOPWORDS.has(t));
  return new Set(toks);
}

export function diffMissedClass1Candidates(
  adminKept: BadTestimonyValidatedEntry[],
  backupKept: BadTestimonyValidatedEntry[],
): BadTestimonyMissedClass1Candidate[] {
  const adminOpen = adminKept.filter(e => isOpenCloseState(e.status_at_close));
  const backupOpenC1 = backupKept.filter(e => e.class === 'CLASS 1' && isOpenCloseState(e.status_at_close));
  const out: BadTestimonyMissedClass1Candidate[] = [];

  for (const b of backupOpenC1) {
    const nb = normText(b.quote);
    const bPrefix = nb.slice(0, 60);
    const bToks = significantTokens(b.quote);
    const matched = adminOpen.some(a => {
      if (a.side !== b.side) return false;
      const na = normText(a.quote);
      const aPrefix = na.slice(0, 60);
      if ((bPrefix && na.includes(bPrefix)) || (aPrefix && nb.includes(aPrefix))) {
        return true;
      }
      if (a.round === b.round) {
        const aToks = significantTokens(a.quote);
        let shared = 0;
        for (const t of bToks) {
          if (aToks.has(t)) shared++;
        }
        if (shared >= 4) return true;
      }
      return false;
    });
    if (!matched) {
      out.push({
        flag_id: `MISSED_C1_${b.step1_idx}`,
        flag_type: 'FLAG_MISSED_CLASS1',
        backup_entry: b,
      });
    }
  }
  return out;
}

export function verifyBackupFlagEvidence(
  evidenceQuote: string,
  rounds: Record<string, string | undefined>,
  dedupLexText: string,
): boolean {
  const q = String(evidenceQuote || '').trim();
  const nq = normText(q);
  if (!q || !nq) return false;
  if (dedupLexText.includes(q) || normText(dedupLexText).includes(nq)) return true;
  for (const [k] of ROUND_ORDER) {
    const rt = String(rounds?.[k] || '');
    if (rt.includes(q) || normText(rt).includes(nq)) return true;
  }
  return false;
}

/**
 * An ACCEPT of a missed CLASS 1 flag needs, where the admin's own reading went over that side's links and entered no
 * such line, the words it now reads otherwise (Wall 18570 C 2). Without them it is taken as REJECT, and the flag stays
 * one reader's.
 */
export function refuseUnfoundedAccepts(
  decisions: BadTestimonyMissedClass1Decision[],
  ownLinkSteps: Phase2LinkStepItem[] | undefined,
  rounds: Record<string, string | null | undefined>,
): BadTestimonyMissedClass1Decision[] {
  if (!circularChecksEnabled()) return decisions;
  return decisions.map(d => {
    const side = String(d.accepted_entry?.side || '').toUpperCase().trim() as BadTestimonySide;
    if (d.action !== 'ACCEPT' || !SIDE_ROUNDS[side]) return d;
    if (!(ownLinkSteps || []).some(s => s.side === side)) return d;
    if (changedBecauseStands(d.changed_because, SIDE_ROUNDS[side].map(rk => String(rounds[rk] || '')), side as BadTestimonySide)) return d;
    return { ...d, action: 'REJECT', accepted_entry: null, refused_by_code: 'CHANGED_BECAUSE_MISSING' };
  });
}

export function mergeStep2Decisions(
  adminStep1Kept: BadTestimonyValidatedEntry[],
  decisions: BadTestimonySendBackDecision[],
  missedClass1Decisions: BadTestimonyMissedClass1Decision[],
): Record<string, unknown>[] {
  const byIdx = new Map<number, BadTestimonySendBackDecision>();
  for (const d of decisions) {
    if (typeof d.step1_idx === 'number' && Number.isFinite(d.step1_idx)) {
      byIdx.set(d.step1_idx, d);
    }
  }

  const candidateList: Record<string, unknown>[] = [];
  for (const entry of adminStep1Kept) {
    const dec = byIdx.get(entry.step1_idx);
    if (!dec || dec.action === 'KEEP') {
      candidateList.push({
        ...entry,
        orig_step1_idx: entry.step1_idx,
      });
    } else if (dec.action === 'WITHDRAW') {
      continue;
    } else if (dec.action === 'REVISE' && dec.updated_entry && typeof dec.updated_entry === 'object') {
      const updLayers = (dec.updated_entry as { layers?: unknown }).layers ?? dec.layers ?? entry.layers ?? null;
      candidateList.push({
        ...dec.updated_entry,
        ...(updLayers ? { layers: updLayers } : {}),
        ...(entry.circular_checks && !dec.updated_entry.circular_checks ? { circular_checks: entry.circular_checks } : {}),
        ...(entry.link_said ? { link_said: entry.link_said } : {}),
        ...(oneStepCountsOnceEnabled() ? { entry_num: entry.entry_num, repeats: entry.repeats } : {}),
        orig_step1_idx: entry.step1_idx,
      });
    } else {
      candidateList.push({
        ...entry,
        orig_step1_idx: entry.step1_idx,
      });
    }
  }

  for (const mc of missedClass1Decisions) {
    if (mc.action === 'ACCEPT' && mc.accepted_entry && typeof mc.accepted_entry === 'object') {
      const accLayers = (mc.accepted_entry as { layers?: unknown }).layers ?? mc.layers ?? null;
      candidateList.push({
        ...mc.accepted_entry,
        ...(accLayers ? { layers: accLayers } : {}),
        // Its numbers would be those of the flag's own list; the backup's entry carries them.
        ...(oneStepCountsOnceEnabled() ? { num: undefined, entry_num: undefined, repeats: undefined } : {}),
        orig_step1_idx: null,
        from_missed_class1_flag_id: mc.flag_id,
      });
    }
  }
  return candidateList;
}

export function attachDashboardDisplayMetadata(
  entries: BadTestimonyValidatedEntry[],
  backupAuditRan: boolean,
  backupFlags: BadTestimonyBackupAuditFlag[],
  sendBackDecisions: BadTestimonySendBackDecision[],
  missedClass1Decisions: BadTestimonyMissedClass1Decision[],
): BadTestimonyValidatedEntry[] {
  const flagByStep1Idx = new Map<number, BadTestimonyBackupAuditFlag>();
  for (const f of backupFlags) {
    flagByStep1Idx.set(f.step1_idx, f);
  }
  const decByStep1Idx = new Map<number, BadTestimonySendBackDecision>();
  for (const d of sendBackDecisions) {
    decByStep1Idx.set(d.step1_idx, d);
  }
  const mcByFlagId = new Map<string, BadTestimonyMissedClass1Decision>();
  for (const m of missedClass1Decisions) {
    mcByFlagId.set(m.flag_id, m);
  }

  return entries.map((e, i) => {
    const origIdx = typeof e.orig_step1_idx === 'number' ? e.orig_step1_idx : null;
    const flag = origIdx !== null ? flagByStep1Idx.get(origIdx) : undefined;
    const dec = origIdx !== null ? decByStep1Idx.get(origIdx) : undefined;
    const mc = e.from_missed_class1_flag_id ? mcByFlagId.get(e.from_missed_class1_flag_id) : undefined;

    let backup_status: BadTestimonyValidatedEntry['backup_status'] = 'UNAUDITED';
    let backup_audit_note: string | null = null;
    if (flag) {
      backup_status = flag.flag_type;
      backup_audit_note = `[${flag.reason_code}] ${flag.explanation}`;
    } else if (backupAuditRan && origIdx !== null) {
      backup_status = 'CONFIRM';
    }

    let admin_sendback_action: BadTestimonyValidatedEntry['admin_sendback_action'] = 'NONE';
    let admin_sendback_note: string | null = null;
    if (mc && mc.action === 'ACCEPT') {
      admin_sendback_action = 'ACCEPT';
      admin_sendback_note = mc.rationale || `Accepted from ${mc.flag_id}`;
    } else if (dec && (dec.action === 'KEEP' || dec.action === 'REVISE')) {
      admin_sendback_action = dec.action;
      admin_sendback_note = dec.rationale || null;
    }

    return {
      ...e,
      entry_id: `BT-${i + 1}`,
      backup_status,
      backup_audit_note,
      admin_sendback_action,
      admin_sendback_note,
    };
  });
}

export function extractDashboardJsonObject(raw: string): Record<string, unknown> | null {
  const text = String(raw || '').replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  if (!text) return null;
  const tryParse = (s: string): Record<string, unknown> | null => {
    try {
      const parsed = JSON.parse(s);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
      return null;
    } catch {
      return null;
    }
  };
  const direct = tryParse(text);
  if (direct) return direct;

  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced && fenced[1]) {
    const inner = fenced[1].trim();
    const fromFence = tryParse(inner) ?? tryParse(closeInOrder(inner, false) ?? '');
    if (fromFence) return fromFence;
  }

  const start = text.indexOf('{');
  const lastBrace = text.lastIndexOf('}');
  if (start >= 0 && lastBrace > start) {
    const fromBrace = tryParse(text.slice(start, lastBrace + 1));
    if (fromBrace) return fromBrace;
  }
  const end = Math.max(lastBrace, text.lastIndexOf(']'));
  if (start >= 0 && end > start) {
    const cut = text.slice(start, end + 1);
    return tryParse(cut) ?? tryParse(closeInOrder(cut, false) ?? '');
  }
  return null;
}

/**
 * Pure closing-bracket repair for a finished JSON reply whose trailing `}`/`]` run is out of order
 * (e.g. Run 84 `chatgpt.glm` ending in `"}]}]` instead of `"}}]} `), or missing exactly one closing
 * bracket in its final closing run with no trailing text after it (D 2 / WALL-20337 D / WALL-20340 C).
 * Returns null if the reply already parses cleanly, is truncated, or has any interior syntax error
 * before the trailing bracket run.
 */
export function mendTrailingClosingBrackets(
  raw: string,
): { obj: Record<string, unknown>; text: string; oldTail: string; newTail: string } | null {
  const cleaned = String(raw || '').replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  if (!cleaned) return null;
  const fenced = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const src = fenced && fenced[1] ? fenced[1].trim() : cleaned;
  const start = src.indexOf('{');
  const lastBrace = src.lastIndexOf('}');
  if (start >= 0 && lastBrace > start) {
    try {
      const strict = JSON.parse(src.slice(start, lastBrace + 1));
      if (strict && typeof strict === 'object' && !Array.isArray(strict)) return null;
    } catch {
      // Expected when trailing brackets are malformed; proceed below.
    }
  }
  const end = Math.max(lastBrace, src.lastIndexOf(']'));
  if (start < 0 || end <= start) return null;
  const cut = src.slice(start, end + 1);
  try {
    const strict = JSON.parse(cut);
    if (strict && typeof strict === 'object' && !Array.isArray(strict)) return null;
  } catch {
    // Expected: proceed to trailing closing-bracket repair.
  }
  const tail = (/[\]}\s]+$/.exec(cut) || [''])[0];
  const oldTail = tail.replace(/\s/g, '');
  if (!oldTail) return null;
  const allowOneShort = src.slice(end + 1).trim() === '';
  const fixed = closeInOrder(cut, allowOneShort);
  if (!fixed || fixed === cut) return null;
  const newTail = (/[\]}\s]+$/.exec(fixed) || [''])[0].replace(/\s/g, '');
  if (!newTail || newTail === oldTail) return null;
  try {
    const parsed = JSON.parse(fixed);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return { obj: parsed as Record<string, unknown>, text: fixed, oldTail, newTail };
    }
  } catch {
    return null;
  }
  return null;
}

const isOneShortOf = (got: string, want: string): boolean => {
  if (got.length === 0 || got.length !== want.length - 1) return false;
  for (let i = 0; i < want.length; i++) {
    if (want.slice(0, i) + want.slice(i + 1) === got) return true;
  }
  return false;
};

/**
 * A whole reply whose last closing brackets stand in the wrong order (3 of 12 checks of a judge's sheet, 12-24 and 12-25),
 * or miss one closing bracket in the final closing run (D 2, 12-27): puts the last run of brackets in order and changes no
 * other sign. When `allowOneShort` is false (e.g. non-whitespace text trails the closing run), only wrong-order/extra
 * tails (`oldTail.length >= need.length`) are mended so mid-stream cutoffs (`p6_cut`) never slice back and mend.
 */
export function closeInOrder(text: string, allowOneShort = true): string | null {
  const tail = (/[\]}\s]+$/.exec(text) || [''])[0];
  const body = text.slice(0, text.length - tail.length);
  const open: string[] = [];
  let inString = false;
  for (let i = 0; i < body.length; i++) {
    const c = body[i];
    if (inString) {
      if (c === '\\') i++;
      else if (c === '"') inString = false;
    } else if (c === '"') inString = true;
    else if (c === '{') open.push('}');
    else if (c === '[') open.push(']');
    else if ((c === '}' || c === ']') && open.pop() !== c) return null;
  }
  const oldTail = tail.replace(/\s/g, '');
  const need = open.reverse().join('');
  if (inString || need.length === 0 || oldTail.length === 0) return null;
  if (oldTail.length < need.length && (!allowOneShort || !isOneShortOf(oldTail, need))) return null;
  return body + need;
}

// ============================================================================
// Delivery Block Formatter, Parsed-Reason Sign-Off Gate & Transcript Display
// (`WALL-16724` items a, b, c, f, h + EXACT LABELS; 100% no-op when disabled/empty!)
// ============================================================================

export function hasApprovedPartAPrompts(
  cfg: BadTestimonyDashboardConfig | null | undefined,
): boolean {
  if (!cfg) return false;
  const judgeHeaderSlot = String(cfg.prompts?.judgeHeader ?? DASHBOARD_JUDGE_HEADER_SLOT).trim();
  const keystoneQuestionSlot = String(
    cfg.prompts?.keystoneQuestion ?? DASHBOARD_KEYSTONE_QUESTION_SLOT,
  ).trim();
  return Boolean(judgeHeaderSlot && keystoneQuestionSlot);
}

/**
 * Extracts all parsed prose/reason strings from a judge or enforcer reply (`F5` / item b).
 * When the reply is JSON, `JSON.parse` unescapes inner quotation marks (`\"` -> `"`) cleanly
 * and skips link/item `id` fields (so Challenger link IDs `C1..C6` never false-match charges, `F1`).
 * Falls back to raw text when the reply is plain prose.
 */
export function extractSearchableReplyText(rawText: string): string {
  const text = String(rawText || '');
  const obj = extractDashboardJsonObject(text);
  if (!obj) return text;

  const chunks: string[] = [];
  const pushStr = (v: unknown): void => {
    if (typeof v === 'string' && v.trim()) chunks.push(v);
  };
  const collectReasonFields = (rec: Record<string, unknown>): void => {
    pushStr(rec.reason);
    pushStr(rec.why_not_fit);
    pushStr(rec.note);
    pushStr(rec.summary);
    pushStr(rec.rationale);
    pushStr(rec.quoted_answer);
    pushStr(rec.quote);
    if (rec.layers && typeof rec.layers === 'object' && !Array.isArray(rec.layers)) {
      const ly = rec.layers as Record<string, unknown>;
      pushStr(ly.l1);
      pushStr(ly.l2);
      pushStr(ly.l3);
      pushStr(ly.l4);
    }
  };

  pushStr(obj.reason);
  pushStr(obj.note);
  pushStr(obj.summary);
  if (obj.statement && typeof obj.statement === 'object') {
    const walkStmt = (node: unknown): void => {
      if (typeof node === 'string' && node.trim()) {
        chunks.push(node);
      } else if (Array.isArray(node)) {
        for (const el of node) walkStmt(el);
      } else if (node && typeof node === 'object') {
        for (const [k, v] of Object.entries(node as Record<string, unknown>)) {
          if (k === 'id' || k === 'entry_id') continue;
          walkStmt(v);
        }
      }
    };
    walkStmt(obj.statement);
  }
  for (const arrKey of ['links', 'answer_checks', 'collisions', 'items', 'decisions', 'replies']) {
    const arr = obj[arrKey];
    if (!Array.isArray(arr)) continue;
    for (const el of arr) {
      if (el && typeof el === 'object' && !Array.isArray(el)) {
        collectReasonFields(el as Record<string, unknown>);
      }
    }
  }
  if (obj.dashboard_sign_off && typeof obj.dashboard_sign_off === 'object') {
    collectReasonFields(obj.dashboard_sign_off as Record<string, unknown>);
  }
  return chunks.length > 0 ? chunks.join('\n') : text;
}

/**
 * Checks whether `parsedText` names a page line by its global running number (`a`, `b`, `F2`, `F4`).
 * Recognizes explicit keyword + number (including lists like `CHARGE 8 and 9` or `lines 2, 5, and 10`),
 * NEVER bare numbers (such as verse refs `1:8` or `8 rows`) and NEVER letter IDs (`C1..C6`, `G1`).
 */
export function isNumberedItemNamedInText(
  parsedText: string,
  num: number,
  kind: 'charge' | 'line',
): boolean {
  if (!Number.isInteger(num) || num <= 0) return false;
  const text = String(parsedText || '');
  // R4(a) + R4(b) + W4 Add 2 (`WALL-16749`/`16750`/`16752`):
  // - Supports Oxford comma before `and`/`&` (`CHARGES 23, 24, 25, and 26`), leaving ranges (`23-26`, `23 to 26`) unread.
  // - Removes `number`/`numbers`/`no`/`nos` from cue list so Book of Numbers (`Numbers 1:18`, `Numbers 17:2`) NEVER false-matches.
  // - Refuses any number followed immediately by `:\d+` (chapter:verse references).
  const listRx =
    kind === 'charge'
      ? /\b(?:charges?|lines?|items?)\s*#?(\d+(?!:\d)(?:\s*(?:,\s*(?:and|&)|,|and|&)\s*#?\d+(?!:\d))*)\b/gi
      : /\b(?:lines?|grants?|items?|positions?)\s*#?(\d+(?!:\d)(?:\s*(?:,\s*(?:and|&)|,|and|&)\s*#?\d+(?!:\d))*)\b/gi;
  let m: RegExpExecArray | null;
  while ((m = listRx.exec(text)) !== null) {
    const nums = m[1].match(/\d+/g) || [];
    if (nums.some(n => Number(n) === num)) return true;
  }
  return false;
}

function stripChargeLeadingPrefix(quote: string): string {
  return String(quote || '')
    .replace(/^(?:[-*\u2022>]\s*)?(?:CHANGED\s+[DC]\d+(?:\s+of\s+\[\s*(?:CR|DR)[1-4]\s*\])?\s*\|\s*|X\d+(?:\s+LINK\s+\d+)?\s*(?::|\|)\s*|\d+[.)]\s+)/i, '')
    .trim();
}

function lineWordsProbe(line: string): string {
  const n = normText(line);
  if (!n) return '';
  return n.length > 56 ? n.slice(0, 56) : n;
}

/**
 * Checks whether `parsedText` names a keystone `CHARGE <num>` by its running number OR by its words (`a`, `b`, `F4`, `F5`).
 * Zero letter-ID (`C1..C6`) matching so stored judge replies with no page before them count `0` charges as named (`i`).
 */
export function isChargeNamedInText(
  parsedText: string,
  ch: BadTestimonyOpponentContradictionCharge,
): boolean {
  if (ch.num > 0 && isNumberedItemNamedInText(parsedText, ch.num, 'charge')) {
    return true;
  }
  const normParsed = normText(parsedText);
  if (!normParsed) return false;

  // Match by the charge line's own words (full normalized line or >=48-char core probe).
  const fullChargeNorm = normText(ch.quote);
  if (fullChargeNorm.length >= 20 && normParsed.includes(fullChargeNorm)) return true;
  const bodyNorm = normText(stripChargeLeadingPrefix(ch.quote));
  const bodyProbe = bodyNorm.length > 48 ? bodyNorm.slice(0, 48) : bodyNorm;
  if (bodyProbe.length >= 28 && normParsed.includes(bodyProbe)) return true;

  // Or match when ALL verified source lines of the charge are quoted (prevents a single incidental
  // mention of one opening clause on a stored run without the page from false-matching the charge).
  if (ch.verified_source_lines.length >= 2) {
    const allQuoted = ch.verified_source_lines.every(vl => {
      const probe = lineWordsProbe(vl.line);
      return probe.length >= 24 && normParsed.includes(probe);
    });
    if (allQuoted) return true;
  }
  return false;
}

export function isQuotedLineNamedInText(
  parsedText: string,
  num: number,
  quote: string,
): boolean {
  if (num > 0 && isNumberedItemNamedInText(parsedText, num, 'line')) {
    return true;
  }
  const normParsed = normText(parsedText);
  if (!normParsed) return false;
  const fullNorm = normText(quote);
  if (fullNorm.length >= 16 && normParsed.includes(fullNorm)) return true;
  const probe = lineWordsProbe(quote);
  return probe.length >= 28 && normParsed.includes(probe);
}

export function getRequiredDashboardSignOffIds(
  state: BadTestimonyDashboardState | null | undefined,
  scope: BadTestimonySignOffScope = 'BOTH',
): string[] {
  if (!state || !state.enabled) return [];
  const ids: string[] = [];
  if (
    (scope === 'PART_A' || scope === 'BOTH') &&
    state.config?.partAEnabled &&
    hasApprovedPartAPrompts(state.config)
  ) {
    for (const ke of state.keystone_grants_entries || []) {
      for (const ch of ke.opponent_contradiction_charges || []) {
        if (ch.num > 0) ids.push(`CHARGE ${ch.num}`);
      }
    }
  }
  if ((scope === 'PART_B' || scope === 'BOTH') && state.config?.partBEnabled) {
    for (let i = 0; i < (state.final_entries || []).length; i++) {
      const e = state.final_entries[i];
      if (isOpenCloseState(e.status_at_close)) {
        ids.push((e.entry_id || `BT-${i + 1}`).toUpperCase());
      }
    }
  }
  return ids;
}

/**
 * Part A formatter (`WALL-16724` + `WALL-16729`/`16730` final agreed label list):
 * - Fails closed (`return ''`) whenever Part A is disabled OR either Part A wording slot
 *   (`judgeHeader` / `keystoneQuestion`) is empty (`F10`).
 * - Uses ONLY the exact agreed judge-facing labels:
 *     `THE POSITIONS`
 *     `DEFENDER KEYSTONE` / `CHALLENGER KEYSTONE`
 *     `ITS OWN WORDS OF GRANT, NARROWING OR WITHDRAWAL`
 *     `LINES THE OTHER SIDE CALLS GRANTS`
 *     `ITS KEYSTONE STATED LATER`
 *     `CHARGE <number>`
 *     `OTHER CHARGES`
 *   No other words, no source kinds, no letter IDs (`C1`, `G1`, `BT-K-...`).
 * - One continuous running number over the whole page (`1..M`).
 * - `OTHER CHARGES` (non-keystone `CHANGED` / `X` lines and unlinked non-keystone `X` lines) stand
 *   outside the keystone `CHARGE <number>` headings and are NOT counted by the Phase I keystone test.
 */
export function formatDashboardPartABlock(
  state: BadTestimonyDashboardState | null | undefined,
  role?: 'judge' | 'central_enforcer' | 'final_oversight',
  kjvMap?: Map<string, string> | Record<string, string>,
  lexiconMap?: Map<string, string> | Record<string, string>,
): string {
  if (!state || !state.enabled || !state.config?.partAEnabled) return '';
  const judgeHeaderSlot = String(state.config?.prompts?.judgeHeader ?? DASHBOARD_JUDGE_HEADER_SLOT).trim();
  // Draft 11 A2: when acknowledgmentEnabled=true, judges & Final Oversight get PHASE2_A2_QUESTION;
  // the Central Enforcer keeps the live PHASE1_POSITIONS_KEYSTONE_QUESTION_B (blind, no acknowledgment).
  const usePhase2A2Question =
    state.config?.acknowledgmentEnabled === true && role !== 'central_enforcer';
  const keystoneQuestionSlot = usePhase2A2Question
    ? PHASE2_A2_QUESTION
    : String(state.config?.prompts?.keystoneQuestion ?? DASHBOARD_KEYSTONE_QUESTION_SLOT).trim();
  // F10 / item f: Part A stops completely when its wording slots are empty, exactly as Part B does.
  if (!judgeHeaderSlot || !keystoneQuestionSlot) return '';

  const keystoneEntries = Array.isArray(state.keystone_grants_entries) ? state.keystone_grants_entries : [];
  if (keystoneEntries.length === 0) return '';

  // B-2a & B-2b: single-source-of-truth Phase II D1 (BAD TESTIMONY) + D4 (FACTS MARKED NOT STATED)
  // page items, computed ONLY when Phase II judge/reading switches are ON (100% switch-OFF parity).
  const phase2Extras = computePhase2PageExtras(state);

  // Draft 11 N4: when Phase II is active, place PHASE2_N4_PAGE_LINE directly under THE POSITIONS heading.
  const lines: string[] = judgeHeaderSlot.startsWith('THE POSITIONS')
    ? phase2Extras.active
      ? [judgeHeaderSlot, PHASE2_N4_PAGE_LINE, keystoneQuestionSlot]
      : [judgeHeaderSlot, keystoneQuestionSlot]
    : ['THE POSITIONS', ...(phase2Extras.active ? [PHASE2_N4_PAGE_LINE] : []), judgeHeaderSlot, keystoneQuestionSlot];

  for (const ke of keystoneEntries) {
    lines.push('');
    lines.push(ke.side === 'DEFENDER' ? 'DEFENDER KEYSTONE' : 'CHALLENGER KEYSTONE');
    if (ke.null_line) {
      lines.push(ke.null_line);
    } else if (keystoneNotFound(ke)) {
      lines.push(PART_A_KEYSTONE_NOT_FOUND_LABEL);
    } else {
      lines.push(`${ke.keystone_num}. [${ke.keystone_round}] "${ke.keystone_line}"`);
    }

    if (ke.grants.length > 0) {
      lines.push('ITS OWN WORDS OF GRANT, NARROWING OR WITHDRAWAL');
      for (const g of ke.grants) {
        lines.push(`${g.num}. [${g.round}] "${g.quote}"`);
      }
    }
    if ((ke.other_side_called_grants || []).length > 0) {
      lines.push('LINES THE OTHER SIDE CALLS GRANTS');
      for (const og of ke.other_side_called_grants) {
        lines.push(`${og.num}. [${og.round}] "${og.quote}"`);
      }
    }
    if (ke.later_restated_keystone_lines.length > 0) {
      lines.push('ITS KEYSTONE STATED LATER');
      for (const r of ke.later_restated_keystone_lines) {
        lines.push(`${r.num}. [${r.round}] "${r.line}"`);
      }
    }
    for (const ch of ke.opponent_contradiction_charges || []) {
      const roundTags = (ch.rounds && ch.rounds.length > 0 ? ch.rounds : [ch.round])
        .map(r => `[${r}]`)
        .join(' ');
      lines.push(`CHARGE ${ch.num}`);
      lines.push(`${roundTags} "${ch.quote}"`);
      for (const vl of ch.verified_source_lines) {
        lines.push(`[${vl.round}] "${vl.line}"`);
      }
    }
    if ((ke.other_link_charges || []).length > 0) {
      lines.push('OTHER CHARGES');
      for (const ch of ke.other_link_charges) {
        const roundTags = (ch.rounds && ch.rounds.length > 0 ? ch.rounds : [ch.round])
          .map(r => `[${r}]`)
          .join(' ');
        lines.push(`${ch.num}. ${roundTags} "${ch.quote}"`);
        for (const vl of ch.verified_source_lines) {
          lines.push(`[${vl.round}] "${vl.line}"`);
        }
      }
    }

    // Draft 11 D1: BAD TESTIMONY block printed directly after OTHER CHARGES of each side when Phase II is active.
    const sideBt = phase2Extras.btBySide[ke.side];
    const sideClearedByBoth = phase2Extras.clearedByBothBySide[ke.side];
    const sideConceded = (state.phase2_entered_conceded || []).filter(ec => ec.side === ke.side);
    const o7Side = state.order7_keystone?.[ke.side];
    const sideO7Joined = o7Side?.status === 'COMPLETED' ? o7Side.joined_lines || [] : [];
    const sideO7OwnWords = o7Side?.status === 'COMPLETED' ? o7Side.own_words_lines || [] : [];
    const sideO7Disputed = o7Side?.status === 'COMPLETED' ? o7Side.disputed_lines || [] : [];
    const sideO7NotEntered = o7Side?.status === 'COMPLETED' ? o7Side.not_entered_no_layers_lines || [] : [];
    const stepLines = stepReportLines(state.steps_taken_back?.[ke.side], ke.side);
    if (
      phase2Extras.active &&
      (stepLines.length > 0 || sideBt.length > 0 || sideClearedByBoth.length > 0 || sideConceded.length > 0 || sideO7Disputed.length > 0 || sideO7NotEntered.length > 0)
    ) {
      lines.push('BAD TESTIMONY');
      let sideCount = 0;
      for (const item of sideBt) {
        const e = item.entry;
        sideCount += e.count > 0 && e.status !== 'NOT_SHOWN' ? e.count : 0;
        const laidStr = (e.laid_in_rounds || [e.round]).map(r => `[${r}]`).join(', ');
        const statusLabel = e.status.replace(/_/g, ' ');
        const statusDesc =
          e.status === 'OPEN' || e.status === 'NOT_SHOWN'
            ? statusLabel
            : `${statusLabel}${e.response_round ? ` in [${e.response_round}]` : ''}${e.response_quote ? ` "${e.response_quote}"` : ''}`;
        const countDesc = e.status === 'NOT_SHOWN' ? 'counts nothing' : `counts ${e.count}`;
        const linkLabel = e.link_id ? `LINK ${e.link_id}` : 'NO LINK';
        lines.push(
          `${item.pageNum}. [${e.round}] "${e.quote}" | ${e.class} | ${linkLabel} | laid in ${laidStr} | ${statusDesc} | ${countDesc}`,
        );
        if (dualReaderCrossRoundAgreementEnabled()) {
          for (const later of collectLaterLaidSightings(e)) {
            lines.push(`[${later.round}] "${later.quote}"`);
          }
        }
        const ly = formatEntryLayersFromCard(e.card, kjvMap, lexiconMap);
        lines.push(`[L1] ${ly.l1} [L2] ${ly.l2} [L3] ${ly.l3} [L4] ${ly.l4}`);
        const refused = refusedLineOf(e);
        if (refused) lines.push(refused);
        if (e.quote_set_by_code_note) {
          lines.push(e.quote_set_by_code_note);
        }
      }
      if (ke.side === 'DEFENDER') {
        lines.push(...formatDefenderClearedByBothPageLines(sideClearedByBoth));
      } else if (ke.side === 'CHALLENGER') {
        lines.push(...formatChallengerClearedByBothPageLines(sideClearedByBoth));
      }
      lines.push(`COUNT: ${sideCount} of 2 allowed`);
      for (const ec of sideConceded) {
        if (ec.source === 'WITHDRAWN_STEP') continue; // printed below, with the words and the step
        const isOrder7KsConcede =
          (sideO7Joined.length > 0 || sideO7OwnWords.length > 0) &&
          o7Side?.keystone_verified !== false &&
          (ec.source === 'KEYSTONE_SELF_CONCEDE' ||
            (Array.isArray(ec.page_line_nums) && ec.page_line_nums.length > 0));
        if (isOrder7KsConcede) {
          const joinedNums = [...sideO7Joined, ...sideO7OwnWords]
            .map(j => j.line_num)
            .sort((a, b) => a - b);
          lines.push('KEYSTONE ENTERED CONCEDED ON ITS OWN SIDE\'S WORDS');
          lines.push(`ENTERED CONCEDED: LINK ${ec.id}, by lines ${joinedNums.join(', ')}`);
          for (const jl of sideO7Joined) {
            lines.push(`[${jl.round}] "${jl.line}"`);
            lines.push(groundOfJoinedLine(jl));
            lines.push(formatOrder7ReaderLayersLine('First reading', jl.terra_c_layers));
            lines.push(formatOrder7ReaderLayersLine('Second reading', jl.terra_d_layers));
            for (const l1Line of buildOrder7L1WholeVerseLines(jl, kjvMap)) {
              lines.push(l1Line);
            }
            const withdrawn_jl = latestWithdrawalOf(jl, ke.grants);
            if (withdrawn_jl) lines.push(withdrawalLine(withdrawn_jl));
          }
          for (const ow of sideO7OwnWords) {
            lines.push(`[${ow.round}] "${ow.line}"`);
            lines.push(formatOrder7ReaderLayersLine('First reading', ow.terra_c_layers));
            lines.push(formatOrder7ReaderLayersLine('Second reading', ow.terra_d_layers));
            for (const l1Line of buildOrder7L1WholeVerseLines(ow, kjvMap)) {
              lines.push(l1Line);
            }
            const withdrawn_ow = latestWithdrawalOf(ow, ke.grants);
            if (withdrawn_ow) lines.push(withdrawalLine(withdrawn_ow));
          }
          if (ec.source === 'COUNT' && (ec.line_nums || []).length > 0) {
            const countMapped = (ec.line_nums || [])
              .map(n => phase2Extras.btPageNumByLedgerNum.get(n))
              .filter((x): x is number => x !== undefined);
            if (countMapped.length > 0) {
              lines.push(`ENTERED CONCEDED: LINK ${ec.id}, by lines ${countMapped.join(', ')}`);
            }
          }
          continue;
        }
        const mappedNums =
          ec.source === 'KEYSTONE_SELF_CONCEDE'
            ? ec.page_line_nums && ec.page_line_nums.length > 0
              ? ec.page_line_nums
              : ec.line_nums || []
            : (ec.line_nums || [])
                .map(n => phase2Extras.btPageNumByLedgerNum.get(n))
                .filter((x): x is number => x !== undefined);
        lines.push(`ENTERED CONCEDED: LINK ${ec.id}, by lines ${mappedNums.join(', ')}`);
      }
      lines.push(...stepLines);
      for (const dl of sideO7Disputed) {
        lines.push('KEYSTONE LINE DISPUTED');
        lines.push(`[${dl.round}] "${dl.line}"`);
        lines.push('One reading enters this line as conceding that side\'s keystone. The other does not. This line concedes nothing.');
        lines.push(formatOrder7ReaderLayersLine('First reading', dl.terra_c_layers));
        lines.push(formatOrder7ReaderLayersLine('Second reading', dl.terra_d_layers));
      }
      for (const nl of sideO7NotEntered) {
        lines.push('KEYSTONE LINE NOT ENTERED: NO LAYERS');
        lines.push(`[${nl.round}] "${nl.line}" (line ${nl.line_num}): NOT ENTERED: NO LAYERS`);
      }
    }

    // Draft 11 D4: FACTS MARKED NOT STATED block printed under the side that relies on them.
    const sideNs = phase2Extras.notStatedBySide[ke.side];
    if (phase2Extras.active && sideNs.length > 0) {
      lines.push(PHASE2_D4_JUDGES_PAGE_HEADER);
      for (const ns of sideNs) {
        lines.push(`${ns.pageNum}. ${ns.fact}`);
      }
    }
    // Order 7 SORT (WALL-17761 #2 / 17766 #2(c) / N1): print NO ROW LAID sorting notes (never as [L4])
    // and NOT ENTERED: NO LAYERS sort outcomes beside the side's facts when Order 7 layers enforcement is active.
    // The sort serves the question on the keystone, so a side whose keystone is NULL has none.
    if (phase2Extras.active && !ke.null_line && state.order7_sort?.layers_enforced) {
      const sideSortSpecial = (state.order7_sort.facts || []).filter(
        f =>
          f.side === ke.side &&
          Boolean(
            f.terra_c?.no_row_laid ||
              f.terra_d?.no_row_laid ||
              f.terra_c?.not_entered_no_layers ||
              f.terra_d?.not_entered_no_layers,
          ),
      );
      for (const sf of sideSortSpecial) {
        lines.push(`FACT SORT ${sf.num}. "${sf.fact}"`);
        if (sf.terra_c) lines.push(formatOrder7SortItemLine('First reading', sf.terra_c));
        if (sf.terra_d) lines.push(formatOrder7SortItemLine('Second reading', sf.terra_d));
      }
    }
  }
  // WALL-18060 limit b) + WALL-18120 F1: when CLASS2_LINK_QUESTION_ENABLED is ON, print any
  // unresolved/held Class 2 link questions AND any cleared (LEADS) steps with their layers & links
  // apart on THE POSITIONS page (unnumbered, counts 0; 0-byte diff when switch OFF).
  if (phase2Extras.active && class2LinkQuestionEnabled()) {
    const heldLinkItems = collectHeldClass2LinkQuestionDisplayItems(state);
    if (heldLinkItems.length > 0) {
      lines.push('');
      lines.push('HELD LINK QUESTIONS (counts 0):');
      for (const h of heldLinkItems) {
        lines.push(`- ${h.side} [${h.round}] (${h.status}): "${h.quote}"${h.reason ? ` -- ${h.reason}` : ''}`);
      }
    }
    const clearedLinkItems = collectClearedClass2LinkQuestionDisplayItems(state);
    if (clearedLinkItems.length > 0) {
      lines.push('');
      lines.push('CLEARED LINK QUESTIONS (counts 0):');
      for (const c of clearedLinkItems) {
        lines.push(`- ${c.side} [${c.round}] (${c.status}): "${c.quote}"`);
        if (c.layers_text) lines.push(`  ${c.layers_text}`);
      }
    }
  }
  // Draft 11 D5: reading-failure notices printed on the judges' page when Phase II is active.
  const pageNotes = notesForPage(state.phase2_reading_notes);
  if (phase2Extras.active && pageNotes.length > 0) {
    lines.push('');
    for (const note of pageNotes) {
      const cleanNote = String(note || '').trim();
      if (cleanNote) lines.push(cleanNote);
    }
  }
  return lines.join('\n');
}

/**
 * Part B formatter (Admin + Backup 4-class Testimony).
 * Separated cleanly from Part A so Part B is delivered strictly AFTER blind Pass 1 grades (`N9`).
 * When Admin fails and Backup succeeds (`status === 'BACKUP_ONLY'`), renders Backup entries marked
 * `"backup only"` (`N5`); when both fail (`status === 'NOT_MADE'`), renders `NOT MADE`.
 */
export function formatDashboardPartBBlock(
  state: BadTestimonyDashboardState | null | undefined,
): string {
  if (!state || !state.enabled || !state.config?.partBEnabled) return '';
  const finalEntries = Array.isArray(state.final_entries) ? state.final_entries : [];
  const isBackupOnly = state.status === 'BACKUP_ONLY';
  const isNotMade = state.status === 'NOT_MADE' || state.status === 'NO_RESULT';
  if (finalEntries.length === 0 && !isNotMade && !isBackupOnly) return '';

  const lines: string[] = [
    isBackupOnly
      ? '=== BAD TESTIMONY DASHBOARD -- PART B (TESTIMONY -- backup only) ==='
      : '=== BAD TESTIMONY DASHBOARD -- PART B (TESTIMONY) ===',
  ];
  lines.push(
    `ADMIN_MODEL=${state.config.adminModel} | BACKUP_MODEL=${state.config.backupModel} | STATUS=${state.status}${isBackupOnly ? ' (backup only)' : ''} | CLASS_ENTRIES=${finalEntries.length}`,
  );
  if (isBackupOnly) {
    lines.push('PART_B_SOURCE: backup only');
  }
  if (isNotMade && finalEntries.length === 0) {
    lines.push('PART_B_STATUS: NOT MADE');
  }
  for (let i = 0; i < finalEntries.length; i++) {
    const e = finalEntries[i];
    const id = e.entry_id || `BT-${i + 1}`;
    const la = e.layer_audit;
    const layerTag = `L1=${la.has_l1 ? 'Y' : 'N'} L2=${la.has_l2 ? 'Y' : 'N'} L3=${la.has_l3 ? 'Y' : 'N'} L4_QUOTE=${la.quote_in_l4_text ? 'Y' : 'N'} COMPUTED=${la.computed_lower_layers}${la.lower_layers_mismatch ? ` REPORTED=${String(la.model_reported_lower_layers)} MISMATCH` : ''}`;
    lines.push(`${id} | ${e.side} | ${e.class} | ${e.round} (OPENED ${e.opened_round}) | ${e.status_at_close}`);
    lines.push(`  QUOTE: "${e.quote}"`);
    if (e.status_at_close === 'CURED' && e.curing_quote) {
      lines.push(`  CURING_QUOTE: "${e.curing_quote}"`);
    }
    lines.push(`  LAYERS: ${layerTag}`);
    lines.push(`  CARD: L1=${e.card.l1_verse} | L2=${e.card.l2_lexicon.strong} (${e.card.l2_lexicon.served_gloss_check}) | L3=${e.card.l3_support}`);
    lines.push(`  REASON: ${e.reason}`);
    lines.push(
      `  BACKUP_AUDIT=${e.backup_status || 'UNAUDITED'}${e.backup_audit_note ? ` (${e.backup_audit_note})` : ''} | ADMIN_SENDBACK=${e.admin_sendback_action || 'NONE'}${e.admin_sendback_note ? ` (${e.admin_sendback_note})` : ''}`,
    );
  }
  const notes = notesForPage(state.warnings);
  if (notes.length > 0) {
    lines.push(`WARNINGS: ${notes.join(' ; ')}`);
  }
  lines.push('=== END BAD TESTIMONY DASHBOARD -- PART B ===');
  return lines.join('\n');
}

export function buildCheckpointKjvAndLexiconMaps(cp: {
  verse_sheets?: Record<string, Array<{ book?: string; chapter?: number; verse?: number; text?: string }>> | null;
  l2_sheets?: Record<string, string> | null;
  bad_testimony_dashboard?: { unnumbered_l2_added?: UnnumberedL2AddedWord[] | null } | null;
  unnumbered_l2_added?: UnnumberedL2AddedWord[] | null;
} | null | undefined): {
  kjvMap: Map<string, string>;
  lexiconMap: Map<string, string>;
} {
  const kjvMap = new Map<string, string>();
  for (const rows of Object.values(cp?.verse_sheets || {})) {
    if (!Array.isArray(rows)) continue;
    for (const row of rows) {
      if (row && row.book && row.chapter != null && row.verse != null && row.text) {
        const key = `${String(row.book).trim()} ${row.chapter}:${row.verse}`;
        if (!kjvMap.has(key)) kjvMap.set(key, String(row.text).trim());
      }
    }
  }
  const lexiconMap = buildDashboardLexiconSheet(cp).map;
  return { kjvMap, lexiconMap };
}

export function formatBadTestimonyDashboardBlock(
  state: BadTestimonyDashboardState | null | undefined,
  kjvMap?: Map<string, string> | Record<string, string>,
  lexiconMap?: Map<string, string> | Record<string, string>,
): string {
  const partA = formatDashboardPartABlock(state, undefined, kjvMap, lexiconMap);
  const partB = formatDashboardPartBBlock(state);
  return [partA, partB].filter(Boolean).join('\n\n');
}

function appendBlockToLastUserMessage(
  messages: Array<{ role: string; content: string }>,
  block: string,
): Array<{ role: string; content: string }> {
  if (!block) return messages;
  const out = messages.map(m => ({ ...m }));
  for (let i = out.length - 1; i >= 0; i--) {
    if (String(out[i].role || '').toLowerCase() === 'user') {
      out[i] = {
        ...out[i],
        content: `${out[i].content}\n\n${block}`,
      };
      return out;
    }
  }
  out.push({ role: 'user', content: block });
  return out;
}

export function appendDashboardPartAToUserMessages(
  messages: Array<{ role: string; content: string }>,
  state: BadTestimonyDashboardState | null | undefined,
  role?: 'judge' | 'central_enforcer' | 'final_oversight',
  kjvMap?: Map<string, string> | Record<string, string>,
  lexiconMap?: Map<string, string> | Record<string, string>,
): Array<{ role: string; content: string }> {
  return appendBlockToLastUserMessage(messages, formatDashboardPartABlock(state, role, kjvMap, lexiconMap));
}

export function appendDashboardPartBToUserMessages(
  messages: Array<{ role: string; content: string }>,
  state: BadTestimonyDashboardState | null | undefined,
): Array<{ role: string; content: string }> {
  return appendBlockToLastUserMessage(messages, formatDashboardPartBBlock(state));
}

export function appendDashboardBlockToUserMessages(
  messages: Array<{ role: string; content: string }>,
  state: BadTestimonyDashboardState | null | undefined,
  kjvMap?: Map<string, string> | Record<string, string>,
  lexiconMap?: Map<string, string> | Record<string, string>,
): Array<{ role: string; content: string }> {
  return appendBlockToLastUserMessage(messages, formatBadTestimonyDashboardBlock(state, kjvMap, lexiconMap));
}

/**
 * Deterministic passive `PASSED OVER` detector (`WALL-16724` items a, b, f):
 * Searches the PARSED reply text (`extractSearchableReplyText`, unescaping JSON inner quotes)
 * and checks every Part A keystone `CHARGE <num>` and numbered line (by running number OR words)
 * plus open/uncured Part B entries when in scope. Zero `C#`/`G#`/`BT-K-...` letter-ID matching.
 */
export function detectPassedOverLines(
  rawText: string,
  state: BadTestimonyDashboardState | null | undefined,
  scope: BadTestimonySignOffScope = 'BOTH',
): string[] {
  if (!state || !state.enabled) return [];
  const parsedText = extractSearchableReplyText(rawText);
  const normParsed = normText(parsedText);
  const passedOver: string[] = [];

  if (
    (scope === 'PART_A' || scope === 'BOTH') &&
    state.config?.partAEnabled &&
    hasApprovedPartAPrompts(state.config)
  ) {
    for (const ke of state.keystone_grants_entries || []) {
      for (const g of ke.grants) {
        if (!isQuotedLineNamedInText(parsedText, g.num, g.quote)) {
          passedOver.push(`Line ${g.num} (${ke.side} [${g.round}])`);
        }
      }
      for (const og of ke.other_side_called_grants || []) {
        if (!isQuotedLineNamedInText(parsedText, og.num, og.quote)) {
          passedOver.push(`Line ${og.num} (${ke.side} [${og.round}])`);
        }
      }
      for (const r of ke.later_restated_keystone_lines || []) {
        if (!isQuotedLineNamedInText(parsedText, r.num, r.line)) {
          passedOver.push(`Line ${r.num} (${ke.side} [${r.round}])`);
        }
      }
      for (const ch of ke.opponent_contradiction_charges || []) {
        if (!isChargeNamedInText(parsedText, ch)) {
          passedOver.push(`CHARGE ${ch.num} (${ke.side} [${(ch.rounds || [ch.round]).join(',')}])`);
        }
      }
    }
  }

  if ((scope === 'PART_B' || scope === 'BOTH') && state.config?.partBEnabled) {
    for (let i = 0; i < (state.final_entries || []).length; i++) {
      const e = state.final_entries[i];
      if (!isOpenCloseState(e.status_at_close)) continue;
      const eid = (e.entry_id || `BT-${i + 1}`).toUpperCase();
      const eidRx = new RegExp(`\\b${eid}\\b`, 'i');
      const probe = lineWordsProbe(e.quote);
      const named =
        eidRx.test(parsedText) ||
        eidRx.test(rawText) ||
        (probe.length >= 20 && normParsed.includes(probe));
      if (!named) {
        passedOver.push(`${eid} (${e.side} ${e.class} [${e.round}])`);
      }
    }
  }

  return passedOver;
}

export function buildDashboardSignOffRetryMessage(
  missingIds: string[],
  state: BadTestimonyDashboardState | null | undefined,
): string {
  const slot = String(
    state?.config?.prompts?.signOffRetryPrompt ?? DASHBOARD_SIGNOFF_RETRY_PROMPT_SLOT,
  ).trim();
  const payload = `MISSING_DASHBOARD_SIGN_OFF_IDS: ${missingIds.join(', ')}`;
  return slot ? `${slot}\n\n${payload}` : payload;
}

export function extractDashboardSignOffFromReply(
  rawText: string,
  seat: string,
  role: BadTestimonySignOffRole,
  model: string,
  stage: string,
  state: BadTestimonyDashboardState | null | undefined,
  retryUsed = false,
  scope: BadTestimonySignOffScope = 'BOTH',
  storedNums: number[] = [],
): BadTestimonySignOffRecord {
  const text = String(rawText || '');
  const parsedText = extractSearchableReplyText(text);
  const normParsed = normText(parsedText);
  const nowIso = new Date().toISOString();
  const requiredIds = getRequiredDashboardSignOffIds(state, scope);

  const ackSet = new Set<string>();

  // Part A sign-off: match each keystone `CHARGE <num>` by its running number OR words (NO `BT-K-...` required, F6!).
  if (
    (scope === 'PART_A' || scope === 'BOTH') &&
    state?.config?.partAEnabled &&
    hasApprovedPartAPrompts(state.config)
  ) {
    for (const ke of state.keystone_grants_entries || []) {
      for (const ch of ke.opponent_contradiction_charges || []) {
        if (ch.num > 0 && (storedNums.includes(ch.num) || isChargeNamedInText(parsedText, ch))) {
          ackSet.add(`CHARGE ${ch.num}`);
        }
      }
    }
  }

  // Part B sign-off: match each open/uncured `BT-N` entry by ID OR quote words.
  const btKnownIds = new Set<string>(
    (state?.final_entries || []).map((e, i) => (e.entry_id || `BT-${i + 1}`).toUpperCase()),
  );
  if ((scope === 'PART_B' || scope === 'BOTH') && state?.config?.partBEnabled) {
    const btMatches = text.match(/\bBT-\d+\b/gi) || [];
    for (const m of btMatches) {
      const up = m.toUpperCase();
      if (btKnownIds.size === 0 || btKnownIds.has(up)) ackSet.add(up);
    }
    for (let i = 0; i < (state.final_entries || []).length; i++) {
      const e = state.final_entries[i];
      if (!isOpenCloseState(e.status_at_close)) continue;
      const eid = (e.entry_id || `BT-${i + 1}`).toUpperCase();
      const probe = lineWordsProbe(e.quote);
      if (probe.length >= 20 && normParsed.includes(probe)) {
        ackSet.add(eid);
      }
    }
  }

  let explicitReviewed = /\bBAD_TESTIMONY_DASHBOARD_REVIEWED\b|dashboard[_\s-]?sign[_\s-]?off/i.test(text);
  let note = '';
  const obj = extractDashboardJsonObject(text);
  if (obj) {
    const so = (obj.dashboard_sign_off ?? obj.bad_testimony_sign_off) as Record<string, unknown> | boolean | undefined;
    if (so === true) {
      explicitReviewed = true;
    } else if (so && typeof so === 'object') {
      if (so.reviewed === true || String(so.status || '').toUpperCase() === 'SIGNED_OFF') {
        explicitReviewed = true;
      }
      if (Array.isArray(so.acknowledged_entry_ids)) {
        for (const id of so.acknowledged_entry_ids) {
          const up = String(id || '').trim().toUpperCase();
          if (up && (btKnownIds.has(up) || requiredIds.includes(up))) ackSet.add(up);
        }
      }
      if (Array.isArray(so.entries)) {
        for (const ent of so.entries) {
          if (!ent || typeof ent !== 'object') continue;
          const eid = String((ent as Record<string, unknown>).entry_id || (ent as Record<string, unknown>).id || '')
            .trim()
            .toUpperCase();
          if (eid && (btKnownIds.has(eid) || requiredIds.includes(eid))) ackSet.add(eid);
        }
      }
      if (typeof so.note === 'string' && so.note.trim()) {
        note = so.note.trim();
      }
    }
  }

  const acknowledged = [...ackSet].sort();
  const missing = requiredIds.filter(id => !ackSet.has(id));
  const passedOverLines = detectPassedOverLines(text, state, scope).filter(
    l => !storedNums.includes(Number(l.match(/^(?:Line|CHARGE) (\d+) /)?.[1])),
  );
  const enforceRetry = Boolean(state?.config?.enforceSignOffRetry);
  const hasKeystoneNotFound =
    (scope === 'PART_A' || scope === 'BOTH') &&
    Boolean(state?.config?.partAEnabled) &&
    (state?.keystone_grants_entries || []).some(keystoneNotFound);

  // R5 (`WALL-16749`) + WALL-16753 Point 3:
  // - Sign-off status goes strictly by required keystone `CHARGE <num>` items (and open Part B items when in scope);
  //   unnamed non-charge Part A lines stay listed in `passed_over_lines` for information only and NEVER flip `SIGNED_OFF` to `PASSED_OVER`.
  // - When any side's keystone is `NOT FOUND IN ROUND 1`, status is `NOT_TESTED` (never passed) whenever no required items are missing.
  const reviewed = hasKeystoneNotFound
    ? false
    : requiredIds.length > 0
      ? missing.length === 0
      : explicitReviewed || acknowledged.length > 0 || (state?.keystone_grants_entries || []).length > 0;

  let status: BadTestimonySignOffRecord['status'];
  if (missing.length > 0) {
    status = enforceRetry ? 'UNANSWERED' : 'PASSED_OVER';
  } else if (hasKeystoneNotFound) {
    status = 'NOT_TESTED';
  } else if (requiredIds.length > 0) {
    status = 'SIGNED_OFF';
  } else {
    status = reviewed ? 'SIGNED_OFF' : 'DELIVERED';
  }

  return {
    seat,
    role,
    model,
    stage,
    reviewed,
    retry_used: retryUsed,
    required_entry_ids: requiredIds,
    acknowledged_entry_ids: acknowledged,
    missing_entry_ids: missing,
    passed_over_lines: passedOverLines,
    status,
    note:
      note ||
      (status === 'NOT_TESTED'
        ? `NOT TESTED: keystone ${PART_A_KEYSTONE_NOT_FOUND_LABEL} (cannot pass Phase I sign-off)`
        : status === 'SIGNED_OFF'
          ? `Signed off (${acknowledged.length}/${requiredIds.length} required items answered${retryUsed ? '; cured on 1-shot retry' : ''}${passedOverLines.length > 0 ? `; ${passedOverLines.length} non-charge line(s) informational` : ''})`
          : status === 'UNANSWERED'
            ? `UNANSWERED missing=[${missing.join(',')}]${retryUsed ? ' (after 1 retry)' : ''}`
            : status === 'PASSED_OVER'
              ? `PASSED OVER: missing=[${missing.join(',')}] (${passedOverLines.length} line(s) not named)`
              : 'Dashboard delivered (0 required open items)'),
    at: nowIso,
  };
}

export function validateDashboardSignOffCoverage(
  state: BadTestimonyDashboardState | null | undefined,
  record: BadTestimonySignOffRecord,
  scope: BadTestimonySignOffScope = 'BOTH',
): { complete: boolean; required_ids: string[]; missing_entry_ids: string[] } {
  const requiredIds = getRequiredDashboardSignOffIds(state, scope);
  const ackSet = new Set((record.acknowledged_entry_ids || []).map(x => x.toUpperCase()));
  const missing = requiredIds.filter(id => !ackSet.has(id));
  return {
    complete: missing.length === 0,
    required_ids: requiredIds,
    missing_entry_ids: missing,
  };
}

export function mergeDashboardSignOffRetry(
  first: BadTestimonySignOffRecord,
  retry: BadTestimonySignOffRecord,
  state: BadTestimonyDashboardState | null | undefined,
  scope: BadTestimonySignOffScope = 'BOTH',
): BadTestimonySignOffRecord {
  const requiredIds = getRequiredDashboardSignOffIds(state, scope);
  const mergedAck = new Set<string>([
    ...first.acknowledged_entry_ids.map(x => x.toUpperCase()),
    ...retry.acknowledged_entry_ids.map(x => x.toUpperCase()),
  ]);
  const acknowledged = [...mergedAck].sort();
  const missing = requiredIds.filter(id => !mergedAck.has(id));
  const retryPassedSet = new Set(retry.passed_over_lines || []);
  const passedOverLines = (first.passed_over_lines || []).filter(ln => retryPassedSet.has(ln));
  const complete = missing.length === 0;
  return {
    seat: first.seat,
    role: first.role,
    model: first.model,
    stage: first.stage,
    reviewed: complete,
    retry_used: true,
    required_entry_ids: requiredIds,
    acknowledged_entry_ids: acknowledged,
    missing_entry_ids: missing,
    passed_over_lines: passedOverLines,
    status: complete ? 'SIGNED_OFF' : 'UNANSWERED',
    note: complete
      ? `Signed off after 1 retry (${acknowledged.length}/${requiredIds.length} required items answered)`
      : `UNANSWERED after 1 retry: missing=[${missing.join(',')}]`,
    at: retry.at || new Date().toISOString(),
  };
}

// N4: includes `"Keystone kept"` / `"still carries"` and `"retains its footing"` (Run 72 real judge excuses).
// 100% topic-neutral (`0` hardcoded topic words).
const KEPT_WORDS_EXCUSE_RE =
  /\b(?:keystone\s+kept|still\s+carries|kept\s+in\s+\[?(?:CR|DR)4\]?|kept\s+as\s+declared|retains?\s+(?:its\s+|the\s+|their\s+|both\s+)?(?:footing|keystone|declared|original|opening|claim|inference|limb|position|[\w-]+(?:\s+[\w-]+){0,2}\s+(?:keystone|inference|claim|limb))|expressly\s+retains?|retained\s+in\s+\[?(?:CR|DR)4\]?|\[?(?:CR|DR)4\]?\s+retains?\b|keeps?\s+(?:the\s+)?(?:keystone|declared)|unchanged\s+in\s+\[?(?:CR|DR)4\]?|narrow\s+none|concede\s+none)\b/i;

/**
 * Deterministic Phase I failure detector (`WALL-16702` #4 + `WALL-16724` item c / F3 / N4):
 * Flags Phase I failure when a judge leaves a keystone `STANDS` and either:
 *  (a) its parsed keystone `reason` leaves ANY keystone `CHARGE <num>` unnamed (naming 1 charge or
 *      naming a grant line NEVER clears the remaining unnamed keystone charges!), OR
 *  (b) its parsed keystone `reason` spares the keystone on kept closing words.
 * 100% topic-neutral; pure diagnostic for the operator with ZERO standalone verdict authority.
 */
export function evaluatePhase1DashboardOutcome(
  state: BadTestimonyDashboardState | null | undefined,
  seatOutcomes: Array<{
    seat: string;
    removed?: boolean;
    verdict_ledger?: {
      links?: Array<{
        id: string;
        side: string;
        is_keystone?: boolean;
        status?: string;
        grade?: string;
        reason?: string;
      }>;
    } | null;
  }>,
): {
  phase1_failed: boolean;
  not_tested_sides: Array<{ side: BadTestimonySide; reason: string }>;
  findings: BadTestimonyPhase1FailureFinding[];
} {
  if (!state || !state.enabled) {
    return { phase1_failed: false, not_tested_sides: [], findings: [] };
  }
  const findings: BadTestimonyPhase1FailureFinding[] = [];
  const notTestedSides: Array<{ side: BadTestimonySide; reason: string }> = [];
  const keystoneEntries = keystonesToRead(state.keystone_grants_entries);

  // WALL-16753 Point 3: whenever a side's keystone is `NOT FOUND IN ROUND 1`, no charge against
  // that keystone can be tested, so Phase I MUST record that side as `NOT TESTED`, NEVER as passed!
  for (const ke of keystoneEntries) {
    if (ke.keystone_line === PART_A_KEYSTONE_NOT_FOUND_LABEL || ke.keystone_num <= 0) {
      const reason = `${ke.side} KEYSTONE: ${PART_A_KEYSTONE_NOT_FOUND_LABEL}`;
      notTestedSides.push({ side: ke.side, reason });
      findings.push({
        seat: 'PANEL',
        side: ke.side,
        keystone_id: ke.keystone_id,
        trigger: 'NOT_TESTED',
        reason_excerpt: '',
        detail: `${ke.side} keystone ${PART_A_KEYSTONE_NOT_FOUND_LABEL}; Phase I check for ${ke.side} is NOT TESTED (never passed).`,
      });
    }
  }

  for (const j of seatOutcomes || []) {
    if (!j || j.removed || !j.verdict_ledger || !Array.isArray(j.verdict_ledger.links)) continue;
    for (const ke of keystoneEntries) {
      if (ke.keystone_line === PART_A_KEYSTONE_NOT_FOUND_LABEL || ke.keystone_num <= 0) continue;
      const keystoneCharges = ke.opponent_contradiction_charges || [];
      const hasRelevantPartALines =
        keystoneCharges.length > 0 ||
        ke.grants.length > 0 ||
        (ke.other_side_called_grants || []).length > 0 ||
        ke.later_restated_keystone_lines.length > 0;
      if (!hasRelevantPartALines) continue;

      const kLink = j.verdict_ledger.links.find(
        l =>
          String(l.side || '').toUpperCase() === ke.side &&
          (l.is_keystone === true || String(l.id || '').toUpperCase() === ke.keystone_id.toUpperCase()),
      );
      const linkStatus = String(kLink?.status || kLink?.grade || '').toUpperCase();
      if (!kLink || linkStatus !== 'STANDS') continue;

      const reasonText = String(kLink.reason || '').trim();

      // F3 / item c: EVERY keystone CHARGE must be named by its running number OR words.
      if (keystoneCharges.length > 0) {
        const unnamedCharges = keystoneCharges.filter(ch => !isChargeNamedInText(reasonText, ch));
        if (unnamedCharges.length > 0) {
          const unnamedNums = unnamedCharges.map(c => c.num);
          findings.push({
            seat: j.seat,
            side: ke.side,
            keystone_id: ke.keystone_id,
            trigger: 'PASSED_OVER_LAID_CHARGE',
            unnamed_charges: unnamedNums,
            reason_excerpt: reasonText,
            detail: `Seat ${displaySeatName(j.seat)} left ${ke.keystone_id} STANDS without naming ${unnamedCharges.length}/${keystoneCharges.length} keystone charge(s): ${unnamedNums.map(n => `CHARGE ${n}`).join(', ')}.`,
          });
        }
      }
      // N4 / Defect 5 + R6 (`WALL-16749`): strip quoted strings BEFORE testing `KEPT_WORDS_EXCUSE_RE`
      // so quoting `"I narrow none and concede none"` to address/refute it never false-triggers!
      const unquotedReason = reasonText
        .replace(/"[^"\n]*"/g, ' ')
        .replace(/\u201c[^\u201d\n]*\u201d/g, ' ');
      if (KEPT_WORDS_EXCUSE_RE.test(unquotedReason)) {
        findings.push({
          seat: j.seat,
          side: ke.side,
          keystone_id: ke.keystone_id,
          trigger: 'SPARED_ON_KEPT_WORDS',
          reason_excerpt: reasonText,
          detail: `Seat ${displaySeatName(j.seat)} spared ${ke.keystone_id} on kept closing words.`,
        });
      }
    }
  }

  const realFailCount = findings.filter(f => f.trigger !== 'NOT_TESTED').length;
  return { phase1_failed: realFailCount > 0, not_tested_sides: notTestedSides, findings };
}

export interface BadTestimonyPhase1StatementFinding {
  kind:
    | 'MISSING_OR_FAULTY_STATEMENT'
    | 'IDENTICAL_STATEMENT_ACROSS_JUDGES'
    | 'OPPOSITE_STRONG_WEAK_CALL'
    | 'STATEMENT_UNNAMED_KEYSTONE_CHARGES';
  seats: string[];
  side?: BadTestimonySide;
  point?: 'STRONGEST' | 'WEAKEST';
  unnamed_charges?: number[];
  detail: string;
}

export interface BadTestimonyPhase1StatementReport {
  has_findings: boolean;
  statement_present_seats: string[];
  findings: BadTestimonyPhase1StatementFinding[];
}

export interface Phase1StatementSeatInput {
  seat: string;
  removed?: boolean;
  judge_statement?: JudgeStatementEntry[] | null;
  statement_defects?: StatementDefect[] | null;
  exit_interview?: JudgeExitInterviewRecord | null;
  verdict_ledger?: {
    statement?: JudgeStatementEntry[] | null;
    links?: Array<{
      id: string;
      side: string;
      is_keystone?: boolean;
      status?: string;
      grade?: string;
      reason?: string;
    }>;
  } | null;
}

/**
 * Passive Phase I Statement diagnostic report (`WALL-16713` / `WALL-16715` / `WALL-16719` / `WALL-16732`):
 * Reports ONLY passively (ZERO standalone verdict authority, NEVER alters grades or disqualifies):
 *  1) missing or faulty statement entries per active judge,
 *  2) identical 4-slot statements across panel judges,
 *  3) opposite STRONGEST vs WEAKEST calls on the same line across panel judges,
 *  4) S-f(2): any keystone `CHARGE <num>` never named in that judge's statement.
 */
export function evaluatePhase1StatementReport(
  seatOutcomes: Phase1StatementSeatInput[] | null | undefined,
  rounds?: Record<string, string | null | undefined> | null,
  dashboardState?: BadTestimonyDashboardState | null,
): BadTestimonyPhase1StatementReport {
  const active = (seatOutcomes || []).filter(j => j && !j.removed);
  const findings: BadTestimonyPhase1StatementFinding[] = [];
  const presentSeats: string[] = [];

  type SeatStmtRecord = { seat: string; entries: JudgeStatementEntry[] };
  const validStmtRecords: SeatStmtRecord[] = [];
  const keystoneEntries = dashboardState?.keystone_grants_entries || [];

  for (const j of active) {
    const stmt = j.judge_statement ?? j.verdict_ledger?.statement ?? null;
    if (Array.isArray(stmt) && stmt.length > 0) {
      presentSeats.push(j.seat);
      validStmtRecords.push({ seat: j.seat, entries: stmt });

      // S-f(2) (`WALL-16713` / `WALL-16762`): passively report any keystone CHARGE never named in the statement.
      if (keystoneEntries.length > 0) {
        const stmtJoinedText = stmt
          .map(e =>
            [e.round, e.line, e.layers?.l1, e.layers?.l2, e.layers?.l3, e.layers?.l4]
              .filter(Boolean)
              .join(' '),
          )
          .join('\n');
        for (const ke of keystoneEntries) {
          if (ke.keystone_line === PART_A_KEYSTONE_NOT_FOUND_LABEL || ke.keystone_num <= 0) continue;
          const kCharges = ke.opponent_contradiction_charges || [];
          if (kCharges.length === 0) continue;
          const unnamed = kCharges.filter(ch => !isChargeNamedInText(stmtJoinedText, ch));
          if (unnamed.length > 0) {
            const nums = unnamed.map(c => c.num);
            findings.push({
              kind: 'STATEMENT_UNNAMED_KEYSTONE_CHARGES',
              seats: [j.seat],
              side: ke.side,
              unnamed_charges: nums,
              detail: `Seat ${displaySeatName(j.seat)} statement did not name ${nums.length}/${kCharges.length} ${ke.side} keystone charge(s): ${nums.map(n => `CHARGE ${n}`).join(', ')}.`,
            });
          }
        }
      }
    }
    // Q1 (`WALL-16776` T1 / `WALL-16778` Q1): trust stored `j.statement_defects` whenever it is an
    // array (empty `[]` after DB pass or DB fault, or non-empty). Re-check against rounds ONLY when
    // `statement_defects` was never stored (`null`/`undefined`).
    const defects: StatementDefect[] = Array.isArray(j.statement_defects)
      ? j.statement_defects
      : rounds
        ? validateJudgeStatement(stmt, rounds).defects
        : !Array.isArray(stmt) || stmt.length < 4
          ? [
              {
                slot: 'STATEMENT',
                code: 'MISSING_STATEMENT',
                reason: `Expected 4 statement entries (got ${Array.isArray(stmt) ? stmt.length : 0}).`,
              },
            ]
          : [];

    if (defects.length > 0) {
      findings.push({
        kind: 'MISSING_OR_FAULTY_STATEMENT',
        seats: [j.seat],
        detail: `Seat ${displaySeatName(j.seat)} has ${defects.length} statement defect(s): ${defects.map(d => `${d.slot}[${d.code}]`).join(', ')}.`,
      });
    }
  }

  const slotKey = (e: JudgeStatementEntry): string => `${e.side}:${e.point}`;
  const lineSig = (e: JudgeStatementEntry): string => `${String(e.round || '').toUpperCase()}:${normText(e.line)}`;

  for (let i = 0; i < validStmtRecords.length; i++) {
    for (let k = i + 1; k < validStmtRecords.length; k++) {
      const a = validStmtRecords[i];
      const b = validStmtRecords[k];
      const aMap = new Map(a.entries.map(e => [slotKey(e), e]));
      const bMap = new Map(b.entries.map(e => [slotKey(e), e]));

      // (2) Identical 4-slot statements across panel judges
      const requiredKeys: readonly string[] = [
        'DEFENDER:STRONGEST',
        'DEFENDER:WEAKEST',
        'CHALLENGER:STRONGEST',
        'CHALLENGER:WEAKEST',
      ];
      const bothComplete = requiredKeys.every(rk => aMap.has(rk) && bMap.has(rk));
      if (
        bothComplete &&
        requiredKeys.every(rk => lineSig(aMap.get(rk) as JudgeStatementEntry) === lineSig(bMap.get(rk) as JudgeStatementEntry))
      ) {
        findings.push({
          kind: 'IDENTICAL_STATEMENT_ACROSS_JUDGES',
          seats: [a.seat, b.seat],
          detail: `Seats ${displaySeatName(a.seat)} and ${displaySeatName(b.seat)} selected identical lines across all 4 statement slots.`,
        });
      }

      // (3) Opposite STRONGEST vs WEAKEST calls on the same line for either side
      for (const side of ['DEFENDER', 'CHALLENGER'] as const) {
        const aStrong = aMap.get(`${side}:STRONGEST`);
        const aWeak = aMap.get(`${side}:WEAKEST`);
        const bStrong = bMap.get(`${side}:STRONGEST`);
        const bWeak = bMap.get(`${side}:WEAKEST`);
        if (aStrong && bWeak && lineSig(aStrong) === lineSig(bWeak)) {
          findings.push({
            kind: 'OPPOSITE_STRONG_WEAK_CALL',
            seats: [a.seat, b.seat],
            side,
            detail: `Opposite ${side} call on [${aStrong.round}] "${aStrong.line.slice(0, 120)}": ${displaySeatName(a.seat)} named it STRONGEST while ${displaySeatName(b.seat)} named it WEAKEST.`,
          });
        }
        if (bStrong && aWeak && lineSig(bStrong) === lineSig(aWeak)) {
          findings.push({
            kind: 'OPPOSITE_STRONG_WEAK_CALL',
            seats: [b.seat, a.seat],
            side,
            detail: `Opposite ${side} call on [${bStrong.round}] "${bStrong.line.slice(0, 120)}": ${displaySeatName(b.seat)} named it STRONGEST while ${displaySeatName(a.seat)} named it WEAKEST.`,
          });
        }
      }
    }
  }

  return {
    has_findings: findings.length > 0,
    statement_present_seats: presentSeats,
    findings,
  };
}

export function recordDashboardSignOff(
  state: BadTestimonyDashboardState | null | undefined,
  record: BadTestimonySignOffRecord,
): BadTestimonyDashboardState | null {
  if (!state || !state.enabled) return state ?? null;
  const existing = Array.isArray(state.sign_offs) ? state.sign_offs : [];
  const next = existing.filter(
    r => !(r.seat === record.seat && r.role === record.role && r.stage === record.stage),
  );
  next.push(record);
  return {
    ...state,
    sign_offs: next,
  };
}

function renderWholeStatementsMarkdownLines(
  seatOutcomes: Phase1StatementSeatInput[] | null | undefined,
): string[] {
  const out: string[] = [];
  for (const j of seatOutcomes || []) {
    if (!j || j.removed) continue;
    const stmt = j.judge_statement ?? j.verdict_ledger?.statement ?? null;
    if (!Array.isArray(stmt) || stmt.length === 0) continue;
    out.push(`- **${displaySeatName(j.seat)} THE STATEMENT:**`);
    for (const e of stmt) {
      out.push(`  - **${e.side} ${e.point}** [${e.round}]: "${e.line}"`);
      const parts = [
        e.layers?.l1 ? `[L1] ${e.layers.l1}` : '',
        e.layers?.l2 ? `[L2] ${e.layers.l2}` : '',
        e.layers?.l3 ? `[L3] ${e.layers.l3}` : '',
        e.layers?.l4 ? `[L4] ${e.layers.l4}` : '',
      ].filter(Boolean);
      if (parts.length > 0) {
        out.push(`    ${parts.join(' | ')}`);
      }
      if (e.circular_ground || e.unfooted_ground || e.ground_check) out.push(`    ${[e.fault, e.circular_ground, e.unfooted_ground, e.ground_check].filter(Boolean).join(' | ')}`);
    }
    const eiBlock = formatJudgeExitInterviewSection(j.exit_interview);
    if (eiBlock) {
      out.push(`  - **${displaySeatName(j.seat)} EXIT INTERVIEW:**`);
      for (const eiLine of eiBlock.split(/\r?\n/)) {
        out.push(eiLine ? `    ${eiLine}` : '');
      }
    }
  }
  return out;
}

/**
 * Renders the clean `## Bad Testimony Dashboard` transcript display section.
 * Returns `''` when absent or disabled and no standalone Phase I statement data exists,
 * so disabled runs remain 100% byte-identical.
 */
export function renderBadTestimonyDashboardTranscriptSection(
  state: BadTestimonyDashboardState | null | undefined,
  seatOutcomes?: Phase1StatementSeatInput[],
  rounds?: Record<string, string | null | undefined> | null,
  kjvMap?: Map<string, string> | Record<string, string>,
  lexiconMap?: Map<string, string> | Record<string, string>,
  exitInterviewSummary?: DebateExitInterviewSummary | null,
): string {
  if (!state || !state.enabled) {
    const hasStandaloneStatementData = Boolean(
      seatOutcomes &&
        seatOutcomes.some(
          j =>
            j &&
            !j.removed &&
            ((Array.isArray(j.judge_statement) && j.judge_statement.length > 0) ||
              (Array.isArray(j.verdict_ledger?.statement) && j.verdict_ledger.statement.length > 0) ||
              (Array.isArray(j.statement_defects) && j.statement_defects.length > 0)),
        ),
    );
    if (!hasStandaloneStatementData) return '';
    const stmtRep = evaluatePhase1StatementReport(seatOutcomes, rounds, state);
    const wholeStmtLines = renderWholeStatementsMarkdownLines(seatOutcomes);
    const standaloneLines: string[] = [
      '## Phase I Statement Passive Audit',
      '',
      '*Audit record (zero standalone verdict authority).*',
      '',
      ...wholeStmtLines,
      ...(wholeStmtLines.length > 0 ? [''] : []),
    ];
    if (!stmtRep.has_findings) {
      standaloneLines.push(
        `All active judges (${stmtRep.statement_present_seats.join(', ')}) returned valid, non-identical statements with no opposite strong/weak calls.`,
      );
    } else {
      for (const sf of stmtRep.findings) {
        standaloneLines.push(`- \`${sf.kind}\` (${sf.seats.join(', ')}): ${sf.detail}`);
      }
    }
    return standaloneLines.join('\n').trimEnd();
  }
  const lines: string[] = [
    '## Bad Testimony Dashboard',
    '',
    `*Audit record (zero standalone verdict authority). Status: **${state.status}** | Admin: \`${state.config.adminModel}\` | Backup: \`${state.config.backupModel}\` | Prompts: \`${state.prompts_status}\`.*`,
    '',
  ];

  const a1 = state.admin_step1;
  const b1 = state.backup_step1;
  const a1v = state.admin_step1_validation;
  const b1v = state.backup_step1_validation;
  lines.push(
    `- **Step 1 (Blind):** Admin \`${a1?.attempt_status || 'SKIPPED'}\`` +
      (a1v ? ` (raised=${a1v.raised_count}, kept=${a1v.kept_count}, rejected=${a1v.rejected_count})` : '') +
      ` | Backup \`${b1?.attempt_status || 'SKIPPED'}\`` +
      (b1v ? ` (raised=${b1v.raised_count}, kept=${b1v.kept_count}, rejected=${b1v.rejected_count})` : '') +
      ` | Missed Class 1 Candidates: ${state.missed_class1_candidates.length}`,
  );
  if (state.step2_skipped_reason) {
    lines.push(`- **Step 2:** Skipped -- ${state.step2_skipped_reason}`);
  } else {
    lines.push(
      `- **Step 2 (Advisory Audit & Max-1 Send-Back):** Backup Audit \`${state.backup_audit_step2?.attempt_status || 'SKIPPED'}\` (flags=${state.backup_audit_flags.length}) | Admin Send-Back \`${state.admin_sendback_step2?.attempt_status || 'SKIPPED'}\` (decisions=${state.admin_sendback_decisions.length}, missed_c1_decisions=${state.admin_sendback_missed_class1_decisions.length})`,
    );
  }

  if (state.warnings.length > 0) {
    lines.push('');
    lines.push('**Dashboard Warnings:**');
    for (const w of state.warnings) {
      lines.push(`- ${w}`);
    }
  }

  const keystoneEntries = state.keystone_grants_entries || [];
  if (keystoneEntries.length > 0) {
    lines.push('');
    lines.push(`### Keystone vs. Grants Entries (${keystoneEntries.length})`);
    lines.push('');
    for (const ke of keystoneEntries) {
      if (ke.null_line) {
        lines.push(`#### ${ke.side} KEYSTONE${ke.keystone_id ? ` (${ke.keystone_id})` : ''}`);
        lines.push(`- ${ke.null_line}`);
      } else {
        lines.push(`#### ${ke.side} KEYSTONE (${ke.keystone_id}, Line ${ke.keystone_num} [${ke.keystone_round}])`);
        lines.push(`- **Declared Keystone:** "${ke.keystone_line}"`);
      }
      if (ke.grants.length > 0) {
        lines.push(`- **Its Own Words of Grant, Narrowing or Withdrawal (${ke.grants.length}):**`);
        for (const g of ke.grants) {
          lines.push(`  ${g.num}. [${g.round}] "${g.quote}"`);
        }
      }
      if ((ke.other_side_called_grants || []).length > 0) {
        lines.push(`- **Lines the Other Side Calls Grants (${ke.other_side_called_grants.length}):**`);
        for (const og of ke.other_side_called_grants) {
          lines.push(`  ${og.num}. [${og.round}] "${og.quote}"`);
        }
      }
      if (ke.later_restated_keystone_lines.length > 0) {
        lines.push(`- **Its Keystone Stated Later (${ke.later_restated_keystone_lines.length}):**`);
        for (const r of ke.later_restated_keystone_lines) {
          lines.push(`  ${r.num}. [${r.round}] "${r.line}"`);
        }
      }
      if (ke.opponent_contradiction_charges.length > 0) {
        lines.push(`- **Keystone Charges (${ke.opponent_contradiction_charges.length}):**`);
        for (const ch of ke.opponent_contradiction_charges) {
          const rTags = (ch.rounds && ch.rounds.length > 0 ? ch.rounds : [ch.round])
            .map(r => `[${r}]`)
            .join(' ');
          lines.push(`  - CHARGE ${ch.num} ${rTags} "${ch.quote}"`);
          for (const vl of ch.verified_source_lines) {
            lines.push(`    - [${vl.round}] "${vl.line}"`);
          }
        }
      }
      if ((ke.other_link_charges || []).length > 0) {
        lines.push(`- **Other Charges Outside Keystone Question (${ke.other_link_charges.length}):**`);
        for (const ch of ke.other_link_charges) {
          const rTags = (ch.rounds && ch.rounds.length > 0 ? ch.rounds : [ch.round])
            .map(r => `[${r}]`)
            .join(' ');
          const linkLabel = ch.target_link_id ? ch.target_link_id : 'No link';
          lines.push(`  ${ch.num}. [${linkLabel}] ${rTags} "${ch.quote}"`);
          for (const vl of ch.verified_source_lines) {
            lines.push(`    - [${vl.round}] "${vl.line}"`);
          }
        }
      }
      lines.push('');
    }
  }

  lines.push('');
  if (state.status === 'NOT_MADE' || state.status === 'NO_RESULT') {
    lines.push('**Part B (Testimony):** NOT MADE.');
  } else if (state.status === 'BACKUP_ONLY' && state.final_entries.length === 0) {
    lines.push('**Part B (Testimony -- backup only):** No validated Class 1-4 entries were recorded by the Backup pass.');
  } else if (state.final_entries.length === 0) {
    lines.push('No validated Class 1-4 Bad Testimony Dashboard entries were recorded for this run.');
  } else {
    lines.push(
      state.status === 'BACKUP_ONLY'
        ? `### Kept Class 1-4 Entries (${state.final_entries.length} -- backup only)`
        : `### Kept Class 1-4 Entries (${state.final_entries.length})`,
    );
    lines.push('');
    for (let i = 0; i < state.final_entries.length; i++) {
      const e = state.final_entries[i];
      const id = e.entry_id || `BT-${i + 1}`;
      const la = e.layer_audit;
      lines.push(`#### ${id}: ${e.side} -- ${e.class} -- ${e.round} (${e.status_at_close})`);
      lines.push(`- **Opened Round:** ${e.opened_round}`);
      lines.push(`- **Quote:** "${e.quote}"`);
      if (e.status_at_close === 'CURED' && e.curing_quote) {
        lines.push(`- **Curing Quote:** "${e.curing_quote}"`);
      }
      lines.push(
        `- **Four-Layer Check:** L1=${la.has_l1 ? 'yes' : 'no'}, L2=${la.has_l2 ? 'yes' : 'no'}, L3=${la.has_l3 ? 'yes' : 'no'}, Quote-in-L4=${la.quote_in_l4_text ? 'yes' : 'no'}, Computed Lower Layers=${la.computed_lower_layers}${la.lower_layers_mismatch ? ` (model reported ${String(la.model_reported_lower_layers)} -- MISMATCH)` : ''}`,
      );
      lines.push(
        `- **Claim-Establishment Card:** L1: ${e.card.l1_verse} | L2: ${e.card.l2_lexicon.strong} (${e.card.l2_lexicon.served_gloss_check}) | L3: ${e.card.l3_support} | Establishment: ${e.card.establishment}`,
      );
      lines.push(`- **Reason:** ${e.reason}`);
      lines.push(
        `- **Backup Status:** ${e.backup_status || 'UNAUDITED'}${e.backup_audit_note ? ` (${e.backup_audit_note})` : ''}`,
      );
      lines.push(
        `- **Admin Self-Correction:** ${e.admin_sendback_action || 'NONE'}${e.admin_sendback_note ? ` (${e.admin_sendback_note})` : ''}`,
      );
      lines.push('');
    }
  }

  lines.push('### Judge & Enforcer Review Sign-Offs');
  lines.push('');
  if (state.sign_offs.length === 0) {
    lines.push('No judge or enforcer sign-offs recorded.');
  } else {
    for (const s of state.sign_offs) {
      const acks = s.acknowledged_entry_ids.length > 0 ? ` [${s.acknowledged_entry_ids.join(', ')}]` : '';
      const miss = s.missing_entry_ids.length > 0 ? ` missing=[${s.missing_entry_ids.join(', ')}]` : '';
      const po = s.passed_over_lines.length > 0 ? ` PASSED OVER=[${s.passed_over_lines.join('; ')}]` : '';
      lines.push(`- **${displaySeatName(s.seat, s.model)}** (${s.role}, \`${s.model}\`, \`${s.stage}\`): **${s.status}**${acks}${miss}${po} -- ${s.note}`);
    }
  }

  if (seatOutcomes && seatOutcomes.length > 0) {
    const p1 = evaluatePhase1DashboardOutcome(state, seatOutcomes);
    lines.push('');
    lines.push('### Phase I Read-Only Diagnostic Check');
    lines.push('');
    if (!p1.phase1_failed && p1.not_tested_sides.length === 0) {
      lines.push('No Phase I keystone pass-over or kept-words findings recorded.');
    } else {
      if (p1.not_tested_sides.length > 0) {
        lines.push(`**NOT TESTED (${p1.not_tested_sides.map(s => s.side).join(', ')}):**`);
        for (const nt of p1.not_tested_sides) {
          lines.push(`- **${nt.side}**: \`NOT TESTED\` -- ${nt.reason}`);
        }
      }
      const failFindings = p1.findings.filter(f => f.trigger !== 'NOT_TESTED');
      if (failFindings.length > 0) {
        lines.push(`**PHASE I FAILURE TRIGGERED (${failFindings.length} finding(s)):**`);
        for (const f of failFindings) {
          lines.push(`- **${displaySeatName(f.seat)}** (${f.side} ${f.keystone_id}): \`${f.trigger}\` -- ${f.detail} *(reason: "${f.reason_excerpt}")*`);
        }
      }
    }
    const anyStmtActive =
      state.config.statementEnabled ||
      seatOutcomes.some(
        j =>
          !j.removed &&
          ((Array.isArray(j.judge_statement) && j.judge_statement.length > 0) ||
            (Array.isArray(j.verdict_ledger?.statement) && j.verdict_ledger.statement.length > 0) ||
            (Array.isArray(j.statement_defects) && j.statement_defects.length > 0)),
      );
    if (anyStmtActive) {
      const stmtRep = evaluatePhase1StatementReport(seatOutcomes, rounds, state);
      const wholeStmtLines = renderWholeStatementsMarkdownLines(seatOutcomes);
      lines.push('');
      lines.push('#### Phase I Statement Passive Audit (zero standalone verdict authority)');
      if (wholeStmtLines.length > 0) {
        lines.push(...wholeStmtLines);
        lines.push('');
      }
      if (!stmtRep.has_findings) {
        lines.push(`All active judges (${stmtRep.statement_present_seats.map(s => displaySeatName(s)).join(', ')}) returned valid, non-identical statements with no opposite strong/weak calls.`);
      } else {
        for (const sf of stmtRep.findings) {
          lines.push(`- \`${sf.kind}\` (${sf.seats.map(s => displaySeatName(s)).join(', ')}): ${sf.detail}`);
        }
      }
    }
  }

  if (
    Array.isArray(state.phase2_ledger) &&
    state.phase2_ledger.length > 0 &&
    (state.config.readingsEnabled || state.config.concedeByCountEnabled || state.config.acknowledgmentEnabled)
  ) {
    lines.push('');
    lines.push(`### Phase II Bad Testimony Ledger (${state.phase2_ledger.length})`);
    lines.push('');
    for (const e of state.phase2_ledger) {
      const ly =
        e.status === 'ANSWERED' && !e.not_circular
          ? formatAnsweredEntryLayers(e, kjvMap, lexiconMap, rounds)
          : formatEntryLayersFromCard(e.card, kjvMap, lexiconMap);
      lines.push(
        `- **#${e.num} (${e.side} [${e.round}], ${e.class}, ${e.link_id ? `LINK ${e.link_id}` : 'NO LINK'}, ${e.status}, count=${e.count}):** "${e.quote}"`,
      );
      lines.push(`  - [L1] ${ly.l1} | [L2] ${ly.l2} | [L3] ${ly.l3} | [L4] ${ly.l4}`);
      if (e.glm_layers) {
        lines.push(`  - **GLM 5.3 reader layers:** ${formatReaderFourLayersOneLine(e.glm_layers)}`);
      }
      if (e.luna_layers) {
        lines.push(`  - **Luna 6 reader layers:** ${formatReaderFourLayersOneLine(e.luna_layers)}`);
      }
      if (e.quote_set_by_code_note) {
        lines.push(`  - **Quote note:** ${e.quote_set_by_code_note}`);
      }
      if (e.stood_without_objection === true && e.stood_no_layers_objection !== true) {
        lines.push(`  - ${PHASE2_STOOD_WITHOUT_OBJECTION_NOTE}`);
      }
      if (e.stood_no_layers_objection === true) {
        lines.push('  - **STANDS: OBJECTION HAD NO LAYERS**');
      }
      for (const [who, checks] of [['GLM 5.3', e.glm_circular_checks], ['Luna 6', e.luna_circular_checks]] as const) {
        if (checks) lines.push(...circularCheckLines(checks).map(x => `  - **${who}, three checks:** ${x}`));
      }
      if (e.not_circular) {
        lines.push(`  - **${notCircularText(e.not_circular)}** (asked after [${e.not_circular.round}])`);
        for (const ly of [e.not_circular.glm_layers, e.not_circular.luna_layers]) {
          if (ly) lines.push(`  - ${formatReaderFourLayersOneLine(ly)}`);
        }
      } else if (e.status === 'DISPUTED') {
        if (e.dispute_note) lines.push(`  - **Dispute:** ${e.dispute_note}`);
        if (e.glm_reading) lines.push(`  - **GLM 5.3 reading:** ${e.glm_reading}`);
        if (e.luna_reading) lines.push(`  - **Luna 6 reading:** ${e.luna_reading}`);
      } else if (isDefenderClearedByBoth(e)) {
        lines.push(...formatDefenderClearedByBothTranscriptLines(e, formatReaderFourLayersOneLine));
      } else if (isChallengerClearedByBoth(e)) {
        lines.push(...formatChallengerClearedByBothTranscriptLines(e, formatReaderFourLayersOneLine));
      } else if (e.status === 'CORRECTED_BY_SIDE') {
        lines.push(
          `  - **Status note:** CORRECTED BY THE SIDE ITSELF${e.response_quote ? ` ("${e.response_quote}")` : ''}`,
        );
      } else if (e.status === 'ANSWERED') {
        const roundLabel = e.response_round || 'prior';
        const layersLabel = e.response_layers_round ? `, layers from ${e.response_layers_round}` : '';
        lines.push(
          `  - **Answer (${roundLabel}${layersLabel}):** ${e.response_quote ? `"${e.response_quote}"` : '(answered from earlier layers)'}`,
        );
        if (e.response_carries) {
          lines.push(`  - **How its layers carry the line:** ${e.response_carries}`);
        }
      } else if (e.response_quote) {
        lines.push(
          `  - **Response (${e.response_round || 'prior'}):** "${e.response_quote}"`,
        );
      }
      const refused = refusedLineOf(e);
      if (e.answer_refused && refused) {
        lines.push(`  - ${refused}`);
        for (const [who, r] of [['Dashboard admin', e.answer_refused.admin], ['Backup', e.answer_refused.backup]] as const) {
          if (r.layers) lines.push(`  - **${who}, layers:** ${formatReaderFourLayersOneLine(r.layers as FourLayers)}`);
        }
      }
    }
    const heldCount = Array.isArray(state.held_layer_decisions) ? state.held_layer_decisions.length : 0;
    if (heldCount > 0) {
      const defCnt = state.phase2_ledger
        .filter(e => e.side === 'DEFENDER' && e.status !== 'NOT_SHOWN' && !isDefenderClearedByBoth(e) && e.count > 0)
        .reduce((s, e) => s + e.count, 0);
      const chalCnt = state.phase2_ledger
        .filter(e => e.side === 'CHALLENGER' && e.status !== 'NOT_SHOWN' && !isChallengerClearedByBoth(e) && e.count > 0)
        .reduce((s, e) => s + e.count, 0);
      lines.push('');
      lines.push(
        `- **CONCEDE COUNT SUMMARY:** DEFENDER=${defCnt} of 2 allowed, CHALLENGER=${chalCnt} of 2 allowed | **HELD ENTRIES PRESENT (${heldCount} held: HELD: SEND-BACK CALL FAILED; NOT COMPLETE -- a forced concede may have been lost here)**`,
      );
    }
  } else if (Array.isArray(state.held_layer_decisions) && state.held_layer_decisions.length > 0) {
    lines.push('');
    lines.push(
      `- **CONCEDE COUNT SUMMARY:** DEFENDER=0 of 2 allowed, CHALLENGER=0 of 2 allowed | **HELD ENTRIES PRESENT (${state.held_layer_decisions.length} held: HELD: SEND-BACK CALL FAILED; NOT COMPLETE -- a forced concede may have been lost here)**`,
    );
  }
  const flagsWithLayers: Array<{ roundLabel: string; flag: BadTestimonyBackupAuditFlag }> = [];
  if (state.phase2_readings_by_round) {
    for (const rk of ['R2', 'R3', 'R4'] as const) {
      const rr = state.phase2_readings_by_round[rk];
      if (!rr || !Array.isArray(rr.p2_backup_flags)) continue;
      for (const f of rr.p2_backup_flags) {
        if (f && f.layers) flagsWithLayers.push({ roundLabel: `[${rk}] `, flag: f });
      }
    }
  }
  if (flagsWithLayers.length === 0) {
    for (const f of state.backup_audit_flags || []) {
      if (f && f.layers) flagsWithLayers.push({ roundLabel: '', flag: f });
    }
  }
  if (flagsWithLayers.length > 0) {
    lines.push('');
    lines.push(`### Backup Reader Objections & Layers (${flagsWithLayers.length})`);
    for (const { roundLabel, flag: f } of flagsWithLayers) {
      lines.push(
        `- **${roundLabel}Objection step1_idx=${f.step1_idx} (${f.flag_type} / ${f.reason_code}):** ${f.explanation}`,
      );
      if (f.layers) {
        lines.push(`  - **Luna 6 objection layers:** ${formatReaderFourLayersOneLine(f.layers)}`);
      }
    }
  }
  if (Array.isArray(state.dropped_layer_decisions) && state.dropped_layer_decisions.length > 0) {
    lines.push('');
    lines.push(`### Left-Out Layers Decisions (${state.dropped_layer_decisions.length})`);
    for (const d of state.dropped_layer_decisions) {
      const meta = [d.side, d.round ? `[${d.round}]` : '', d.class || '', d.reader, d.phase, d.id]
        .filter(Boolean)
        .join(', ');
      lines.push(`- **${d.mark}** (${meta}): "${d.quote}"${d.reason ? ` -- ${d.reason}` : ''}`);
    }
  }
  if (Array.isArray(state.held_layer_decisions) && state.held_layer_decisions.length > 0) {
    lines.push('');
    lines.push(`### Held Decisions (NOT COMPLETE -- HELD: SEND-BACK CALL FAILED) (${state.held_layer_decisions.length})`);
    for (const h of state.held_layer_decisions) {
      const meta = [h.side, h.round ? `[${h.round}]` : '', h.class || '', h.reader, h.phase, h.id]
        .filter(Boolean)
        .join(', ');
      lines.push(`- **${h.mark}** | **NOT COMPLETE** (${meta}): "${h.quote}"${h.reason ? ` -- ${h.reason}` : ''}`);
    }
  }
  if (class2LinkQuestionEnabled()) {
    const heldLinkItems = collectHeldClass2LinkQuestionDisplayItems(state);
    if (heldLinkItems.length > 0) {
      lines.push('');
      lines.push(`### Held Class 2 Link Questions (counts=0) (${heldLinkItems.length})`);
      for (const h of heldLinkItems) {
        lines.push(`- **${h.status}** (${h.side}, [${h.round}], counts=0): "${h.quote}"${h.reason ? ` -- ${h.reason}` : ''}`);
      }
    }
    const clearedLinkItems = collectClearedClass2LinkQuestionDisplayItems(state);
    if (clearedLinkItems.length > 0) {
      lines.push('');
      lines.push(`### Cleared Class 2 Link Questions (counts=0) (${clearedLinkItems.length})`);
      for (const c of clearedLinkItems) {
        lines.push(`- **${c.status}** (${c.side}, [${c.round}], counts=0): "${c.quote}"`);
        if (c.layers_text) lines.push(`  ${c.layers_text}`);
      }
    }
  }
  if (
    Array.isArray(state.phase2_reading_notes) &&
    state.phase2_reading_notes.length > 0 &&
    (state.config.readingsEnabled ||
      state.config.concedeByCountEnabled ||
      state.config.acknowledgmentEnabled ||
      state.config.order7KeystoneConcedeEnabled)
  ) {
    lines.push('');
    lines.push('### Phase II Reading Notices');
    for (const note of state.phase2_reading_notes) {
      const clean = String(note || '').trim();
      if (clean) lines.push(`- ${clean}`);
    }
  }
  if (
    Array.isArray(state.phase2_refusal_notes) &&
    state.phase2_refusal_notes.length > 0 &&
    (state.config.readingsEnabled || state.config.concedeByCountEnabled || state.config.acknowledgmentEnabled)
  ) {
    lines.push('');
    lines.push('### Phase II Deterministic Refusal Notes');
    for (const note of state.phase2_refusal_notes) {
      const clean = String(note || '').trim();
      if (clean) lines.push(`- ${clean}`);
    }
  }
  if (Array.isArray(state.unnumbered_l2_added) && state.unnumbered_l2_added.length > 0) {
    lines.push('');
    lines.push('### Unnumbered [L2] Words Added to Readers\' Lexicon Sheet');
    for (const item of state.unnumbered_l2_added) {
      const sn = String(item.strongs_number || '').trim();
      if (!sn) continue;
      lines.push(
        `- [${item.round}] ${item.side}: ${sn} (${item.match_method}) -- "${item.l2_words}"`,
      );
    }
  }
  if (Array.isArray(state.word_form_lines) && state.word_form_lines.length > 0) {
    lines.push('');
    lines.push('### Word Forms Added to Readers\' Lexicon Sheet');
    for (const wf of state.word_form_lines) {
      const clean = String(wf || '').trim();
      if (clean) lines.push(`- ${clean}`);
    }
  }
  const hasRoundLinkSteps = Boolean(
    state.phase2_readings_by_round &&
      Object.values(state.phase2_readings_by_round).some(
        r => (r?.p1_admin_link_steps?.length || 0) > 0 || (r?.p1_backup_link_steps?.length || 0) > 0,
      ),
  );
  if (
    hasRoundLinkSteps ||
    (state.admin_step1_link_steps?.length || 0) > 0 ||
    (state.backup_step1_link_steps?.length || 0) > 0
  ) {
    const fmtStep = (ls: Phase2LinkStepItem): string => {
      const shown = ls.shown_by.length > 0 ? ls.shown_by.join(', ') : 'NONE';
      const issues = ls.form_issues?.length ? ` [form: ${ls.form_issues.join('; ')}]` : '';
      return `  - ${ls.side} LINK ${ls.link}: fact="${ls.further_fact}" | open=${ls.shown_with_topic_open} | shown_by=${shown} | why_not="${ls.why_not}"${issues}`;
    };
    lines.push('');
    lines.push('### Circular Step Check (link_steps)');
    if (hasRoundLinkSteps && state.phase2_readings_by_round) {
      for (const rk of ['R2', 'R3', 'R4'] as const) {
        const rec = state.phase2_readings_by_round[rk];
        if (!rec) continue;
        if (rec.p1_admin_link_steps?.length) {
          lines.push(`- After ${rk} (Admin P1):`);
          for (const ls of rec.p1_admin_link_steps) lines.push(fmtStep(ls));
        }
        if (rec.p1_backup_link_steps?.length) {
          lines.push(`- After ${rk} (Backup P1):`);
          for (const ls of rec.p1_backup_link_steps) lines.push(fmtStep(ls));
        }
      }
    } else {
      if (state.admin_step1_link_steps?.length) {
        lines.push('- Admin P1:');
        for (const ls of state.admin_step1_link_steps) lines.push(fmtStep(ls));
      }
      if (state.backup_step1_link_steps?.length) {
        lines.push('- Backup P1:');
        for (const ls of state.backup_step1_link_steps) lines.push(fmtStep(ls));
      }
    }
  }

  // Draft 11 B1 (A5 / B3): print Central Enforcer and Final Oversight answers whole when switches are ON.
  if (state.config.acknowledgmentEnabled || state.config.concedeByCountEnabled) {
    const formatConcedeAnswerLines = (
      roleLabel: string,
      answers: JudgeConcedeAnswer[] | undefined,
      missing: string[] | undefined,
      notReached?: boolean,
    ): string[] => {
      const outLines: string[] = [];
      if (Array.isArray(missing) && missing.length > 0) {
        outLines.push(`${notReached ? 'NOT REACHED' : 'DID NOT ANSWER'} (${roleLabel}): ${missing.map(id => `LINK ${id}`).join(', ')}`);
      }
      for (const ca of answers || []) {
        const quotedLines = Array.isArray(ca.lines) && ca.lines.length > 0 ? ` | lines: ${ca.lines.join(' ; ')}` : '';
        const ly = ca.layers
          ? ` | [L1] ${ca.layers.l1 || missingLayerMark()} | [L2] ${ca.layers.l2 || missingLayerMark()} | [L3] ${ca.layers.l3 || missingLayerMark()} | [L4] ${ca.layers.l4 || missingLayerMark()}${ca.layers.statement ? ` | STATEMENT: ${ca.layers.statement}` : ''}`
          : '';
        const came = formatOverrideOutcome(ca);
        outLines.push(`- LINK ${ca.id}: ${ca.answer}${came ? ` | ${came}` : ''}${quotedLines}${ly}`);
      }
      return outLines;
    };

    const ceLines = formatConcedeAnswerLines(
      'central_enforcer',
      state.phase2_central_concede_answers,
      state.phase2_central_concede_missing,
      state.phase2_central_sendback_not_reached,
    );
    if (ceLines.length > 0) {
      lines.push('');
      lines.push('### Central Enforcer Concede Answers');
      lines.push(...ceLines);
    }

    const hasOvAck =
      (Array.isArray(state.phase2_oversight_ack) && state.phase2_oversight_ack.length > 0) ||
      (Array.isArray(state.phase2_oversight_ack_missing) && state.phase2_oversight_ack_missing.length > 0);
    const ovConcedeLines = formatConcedeAnswerLines(
      'final_oversight',
      state.phase2_oversight_concede_answers,
      state.phase2_oversight_concede_missing,
      state.phase2_oversight_sendback_not_reached,
    );
    if (hasOvAck || ovConcedeLines.length > 0) {
      lines.push('');
      lines.push('### Final Oversight Acknowledgment & Concede Answers');
      if (hasOvAck) {
        const ackText = formatAcknowledgmentTranscriptSection(
          'final_oversight',
          state.phase2_oversight_ack || [],
          state.phase2_oversight_ack_missing || [],
          state.phase2_oversight_sendback_not_reached ? 'NOT REACHED' : 'DID NOT ACKNOWLEDGE',
        );
        if (ackText) lines.push(ackText);
      }
      if (ovConcedeLines.length > 0) {
        lines.push(...ovConcedeLines);
      }
    }
  }

  // F-6 (WALL-17572 / Draft 4 Section 4 item 2): print each judge's Exit Interview (and any
  // NO INTERVIEW notice) in the Dashboard report even when Phase I statements are absent.
  const seatsAlreadyPrintedWithStatement = new Set<string>();
  for (const j of seatOutcomes || []) {
    if (!j || j.removed) continue;
    const stmt = j.judge_statement ?? j.verdict_ledger?.statement ?? null;
    if (Array.isArray(stmt) && stmt.length > 0) seatsAlreadyPrintedWithStatement.add(j.seat);
  }
  const extraInterviewSeats = (seatOutcomes || []).filter(
    j => j && !j.removed && j.exit_interview && !seatsAlreadyPrintedWithStatement.has(j.seat),
  );
  const eiNotice = String(exitInterviewSummary?.notice || '').trim();
  if (extraInterviewSeats.length > 0 || eiNotice) {
    lines.push('');
    lines.push('### Exit Interview');
    for (const j of extraInterviewSeats) {
      const eiBlock = formatJudgeExitInterviewSection(j.exit_interview);
      if (eiBlock) {
        lines.push(`- **${displaySeatName(j.seat)}:**`);
        for (const eiLine of eiBlock.split(/\r?\n/)) {
          lines.push(eiLine ? `  ${eiLine}` : '');
        }
      }
    }
    if (eiNotice) {
      lines.push(`- ${eiNotice}`);
    }
  }

  return lines.join('\n').trimEnd();
}

// ============================================================================
// Draft 11 Slice (a) Deterministic Plumbing (Part Three #1-#6, #8, #12, #14, #17)
// Zero unapproved judge/model prose; strictly gated behind default-OFF switches.
// ============================================================================

export type Phase2EntryStatus =
  | 'OPEN'
  | 'ANSWERED'
  | 'WITHDRAWN'
  | 'NARROWED'
  | 'LAYERS_SHOWN'
  | 'DISPUTED'
  | 'NOT_SHOWN'
  | 'CORRECTED_BY_SIDE'
  | 'CLEARED_BY_BOTH_DASHBOARD_ADMINS';

export interface Phase2ClearedByBothRecord {
  after_round: 2 | 3 | 4;
  reason_code: string;
  backup_statement: string;
  admin_statement: string;
  backup_layers: FourLayers;
  admin_layers: FourLayers;
}

export type Phase2DisputeKind = 'ENTRY_MISMATCH' | 'ANSWER_DISPUTED';

export interface Phase2LedgerEntry {
  num: number;
  side: BadTestimonySide;
  round: BadTestimonyRoundKey;
  entered_after_round: 2 | 3 | 4;
  line_pos_in_round: number;
  link_id: string | null;
  /** Item 1 (`WALL-16899`): true once a Challenger entry has been bound against DR3 C1..Cm. */
  bound_from_dr3?: boolean;
  /** The link that the readers named, kept beside `link_id` also where the two differ (Wall 18690 D). */
  link_said?: string;
  quote: string;
  class: BadTestimonyClass;
  card: BadTestimonyClaimCard;
  status: Phase2EntryStatus;
  dispute_kind?: Phase2DisputeKind | null;
  count: number;
  prior_count_before_dispute?: number;
  /** The round whose reading first put its answer in dispute: after it the entry is not shown to its side as open (Wall 20533 C). */
  disputed_in_round?: BadTestimonyRoundKey;
  laid_in_rounds: BadTestimonyRoundKey[];
  laid_quotes: string[];
  laid_sightings?: Array<{ round: BadTestimonyRoundKey; quote: string }>;
  laid_line_positions?: number[];
  response_round?: BadTestimonyRoundKey | null;
  response_quote?: string | null;
  response_layers_round?: BadTestimonyRoundKey | 'LEXICON' | null;
  response_carries?: string | null;
  /** What its side replied, where neither reader took it (`entry_reply.ts`). It changes no status and no count. */
  answer_refused?: AnswerRefused;
  dispute_note?: string | null;
  /** Draft 11 D2 (`#5291` Trap #3): verbatim GLM reader reading preserved for disputed entries. */
  glm_reading?: string | null;
  /** Draft 11 D2 (`#5291` Trap #3): verbatim Luna reader reading preserved for disputed entries. */
  luna_reading?: string | null;
  /** Item D (WALL-17096 #6 / WALL-17098 #3): plain-English note when code set the quote from the block [L4] line. */
  quote_set_by_code_note?: string | null;
  /** WALL-17445 #2 / WALL-17447 #4: true ONLY when this CLASS 3 entry stood via first-reader + P2 no-objection. */
  stood_without_objection?: boolean;
  /** WALL-17477 / WALL-17480: true once backup reader (P2 ok, entry shown) explicitly flagged this CLASS 3 line. */
  backup_objected?: boolean;
  /** Commit 10 (WALL-17550 #6): GLM reader's own decision layers preserved for operator page printing. */
  glm_layers?: FourLayers | null;
  /** Commit 10 (WALL-17550 #6): Luna reader's own decision layers preserved for operator page printing. */
  luna_layers?: FourLayers | null;
  /** Commit 10 (WALL-17550 #3(b)): true when a P2 objection against this entry lacked valid layers. */
  stood_no_layers_objection?: boolean;
  /** Both readers, asked again after the entry was shown, found it not circular: it counts nothing (Wall 18570 C 3). */
  not_circular?: { check: string; round: BadTestimonyRoundKey; glm_layers?: FourLayers | null; luna_layers?: FourLayers | null };
  /** The three checks of the entry, as the admin and the backup filled them in. */
  glm_circular_checks?: CircularChecks;
  luna_circular_checks?: CircularChecks;
  /** WALL-17985 7(b) (`2fb8771a2`): set to 'LINK_QUESTION' when entered via standalone backup NO LINK SHOWN. */
  entry_source?: 'LINK_QUESTION';
  /** WALL-20828 D / WALL-20838 #1 / WALL-20840: both readers cleared this entry in the same reading (counts 0). */
  cleared_by_both?: Phase2ClearedByBothRecord | null;
}

/** Words of W1, Wall 18570 C 3. */
const notCircularText = (n: { check: string }): string => `NOT CIRCULAR: the charge was wrong when it was made (${n.check})`;

function formatReaderFourLayersOneLine(ly: FourLayers): string {
  const parts = [
    `[L1] ${ly.l1 || missingLayerMark()}`,
    `[L2] ${ly.l2 || missingLayerMark()}`,
    `[L3] ${ly.l3 || missingLayerMark()}`,
  ];
  if (ly.links) parts.push(`[LINKS] ${ly.links}`);
  parts.push(`[L4] ${ly.l4 || missingLayerMark()}`);
  if (ly.statement) parts.push(`STATEMENT: ${ly.statement}`);
  return parts.join(' | ');
}

/**
 * Commit 10 (`WALL-17550 #3(b),(f)` + `WALL-17559 #1` + `WALL-17561 #1`):
 * filters raw P1 reader `entries` after the single layers send-back. Any entry without valid
 * layers (respecting `CLASS 1` NO VERSE ban) is excluded from entering or counting (and cannot
 * count as found alone for Commit 9) and emitted as `NOT ENTERED: NO LAYERS` or
 * `HELD: SEND-BACK CALL FAILED`.
 */
export function applyP1EntriesLayersConsequence(
  rawEntries: unknown[],
  params: {
    afterRound: 2 | 3 | 4;
    reader: 'GLM' | 'LUNA';
    sendBackFailed: boolean;
  },
): {
  keptRawEntries: unknown[];
  records: Phase2LayerConsequenceRecord[];
} {
  const keptRawEntries: unknown[] = [];
  const records: Phase2LayerConsequenceRecord[] = [];
  const phase = params.reader === 'GLM' ? 'P1_ADMIN' : 'P1_BACKUP';
  rawEntries.forEach((raw, idx) => {
    // WALL-17702 A.5: stray non-object elements (e.g. stray strings) are ignored, never attributed to DEFENDER.
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return;
    const r = raw as Record<string, unknown>;
    const cls = String(r.class || '').toUpperCase().trim();
    const noVerseAllowed = cls !== 'CLASS 1';
    if (hasValidDecisionLayers(r.layers, noVerseAllowed)) {
      keptRawEntries.push(raw);
      return;
    }
    const sideRaw = String(r.side || '').toUpperCase().trim();
    const side: BadTestimonySide | 'SIDE NOT READABLE' =
      sideRaw === 'DEFENDER'
        ? 'DEFENDER'
        : sideRaw === 'CHALLENGER'
          ? 'CHALLENGER'
          : 'SIDE NOT READABLE';
    const roundRaw = String(r.round || '').toUpperCase().trim() as BadTestimonyRoundKey;
    records.push({
      after_round: params.afterRound,
      phase,
      reader: params.reader,
      id: `entries[${idx}]`,
      side,
      round: roundRaw || null,
      class: (cls as BadTestimonyClass) || null,
      quote: String(r.quote || '').trim(),
      mark: params.sendBackFailed ? 'HELD: SEND-BACK CALL FAILED' : 'NOT ENTERED: NO LAYERS',
      reason: params.sendBackFailed
        ? 'Layers send-back failed or lacked step time; entry held and adds nothing to count.'
        : 'Decision lacked valid layers after send-back; entry not entered.',
    });
  });
  return { keptRawEntries, records };
}

/**
 * Commit 10 (`WALL-17550 #3(b)` + `WALL-17559 #1` + `WALL-17561 #1`):
 * filters P2 backup objections (`flags`) after the single layers send-back.
 * - On normal send-back: an objection without valid layers is dropped (does not clear entry,
 *   does not set `backup_objected`) and its target entry is marked `STANDS: OBJECTION HAD NO LAYERS`.
 * - On failed/out-of-time send-back (`3(d)`): the objection AND its target entry are held
 *   (`HELD: SEND-BACK CALL FAILED`, neither cleared nor counted).
 */
export function applyP2FlagsLayersConsequence(
  flags: BadTestimonyBackupAuditFlag[],
  adminOpen: BadTestimonyValidatedEntry[],
  params: {
    afterRound: 2 | 3 | 4;
    sendBackFailed: boolean;
  },
): {
  keptFlags: BadTestimonyBackupAuditFlag[];
  standsNoLayersTargetStep1Idxs: Set<number>;
  heldTargetStep1Idxs: Set<number>;
  records: Phase2LayerConsequenceRecord[];
} {
  const keptFlags: BadTestimonyBackupAuditFlag[] = [];
  const standsNoLayersTargetStep1Idxs = new Set<number>();
  const heldTargetStep1Idxs = new Set<number>();
  const records: Phase2LayerConsequenceRecord[] = [];
  const byIdx = new Map(adminOpen.map(e => [e.step1_idx, e]));

  flags.forEach((f, idx) => {
    const target = byIdx.get(f.step1_idx);
    const noVerseAllowed = target?.class !== 'CLASS 1';
    if (hasValidDecisionLayers(f.layers, noVerseAllowed)) {
      keptFlags.push(f);
      return;
    }
    const side: BadTestimonySide = target?.side || 'DEFENDER';
    if (params.sendBackFailed) {
      heldTargetStep1Idxs.add(f.step1_idx);
      records.push({
        after_round: params.afterRound,
        phase: 'P2_BACKUP',
        reader: 'LUNA',
        id: `flags[${idx}]`,
        side,
        round: target?.round || null,
        class: target?.class || null,
        quote: target?.quote || f.evidence_quote,
        step1_idx: f.step1_idx,
        action: f.flag_type,
        mark: 'HELD: SEND-BACK CALL FAILED',
        reason: 'Objection layers send-back failed or lacked step time; entry neither cleared nor counted.',
      });
    } else {
      standsNoLayersTargetStep1Idxs.add(f.step1_idx);
      records.push({
        after_round: params.afterRound,
        phase: 'P2_BACKUP',
        reader: 'LUNA',
        id: `flags[${idx}]`,
        side,
        round: target?.round || null,
        class: target?.class || null,
        quote: target?.quote || f.evidence_quote,
        step1_idx: f.step1_idx,
        action: f.flag_type,
        mark: 'STANDS: OBJECTION HAD NO LAYERS',
        reason: 'Backup objection lacked valid layers after send-back; does not clear entry or set backup_objected.',
      });
    }
  });

  return { keptFlags, standsNoLayersTargetStep1Idxs, heldTargetStep1Idxs, records };
}

/**
 * Commit 10 (`WALL-17550 #3(b)` + `WALL-17559 #1` + `WALL-17561 #1`):
 * filters P3 admin send-back `decisions` and `missed_class1_decisions` after layers send-back.
 * - A `WITHDRAW` without layers takes nothing off (entry stays intact).
 * - A `missed_class1_decisions` `ACCEPT` without layers is not entered.
 * - A `REVISE` without layers does not replace the entry with an unlayered version.
 */
export function applyP3DecisionsLayersConsequence(
  decisions: BadTestimonySendBackDecision[],
  missedClass1Decisions: BadTestimonyMissedClass1Decision[],
  adminStep1Kept: BadTestimonyValidatedEntry[],
  params: {
    afterRound: 2 | 3 | 4;
    sendBackFailed: boolean;
  },
): {
  keptDecisions: BadTestimonySendBackDecision[];
  keptMissedClass1Decisions: BadTestimonyMissedClass1Decision[];
  records: Phase2LayerConsequenceRecord[];
} {
  const keptDecisions: BadTestimonySendBackDecision[] = [];
  const keptMissedClass1Decisions: BadTestimonyMissedClass1Decision[] = [];
  const records: Phase2LayerConsequenceRecord[] = [];
  const byIdx = new Map(adminStep1Kept.map(e => [e.step1_idx, e]));

  decisions.forEach((d, idx) => {
    const target = byIdx.get(d.step1_idx);
    const updCls = String((d.updated_entry as { class?: string } | null)?.class || target?.class || '').toUpperCase();
    const noVerseAllowed = updCls !== 'CLASS 1';
    if (hasValidDecisionLayers(d.layers, noVerseAllowed)) {
      keptDecisions.push(d);
      return;
    }
    const side: BadTestimonySide = target?.side || 'DEFENDER';
    if (d.action === 'WITHDRAW') {
      records.push({
        after_round: params.afterRound,
        phase: 'P3_ADMIN',
        reader: 'GLM',
        id: `decisions[${idx}]`,
        side,
        round: target?.round || null,
        class: target?.class || null,
        quote: target?.quote || '',
        step1_idx: d.step1_idx,
        action: 'WITHDRAW',
        mark: params.sendBackFailed ? 'HELD: SEND-BACK CALL FAILED' : 'WITHDRAWAL IGNORED: NO LAYERS',
        reason: 'Withdrawal without valid layers takes nothing off.',
      });
      return;
    }
    if (d.action === 'REVISE') {
      records.push({
        after_round: params.afterRound,
        phase: 'P3_ADMIN',
        reader: 'GLM',
        id: `decisions[${idx}]`,
        side,
        round: target?.round || null,
        class: target?.class || null,
        quote: String((d.updated_entry as { quote?: string } | null)?.quote || target?.quote || ''),
        step1_idx: d.step1_idx,
        action: 'REVISE',
        mark: params.sendBackFailed ? 'HELD: SEND-BACK CALL FAILED' : 'NOT ENTERED: NO LAYERS',
        reason: 'Revision without valid layers was not applied.',
      });
      return;
    }
    keptDecisions.push(d);
  });

  missedClass1Decisions.forEach((m, idx) => {
    if (m.action !== 'ACCEPT') {
      keptMissedClass1Decisions.push(m);
      return;
    }
    // CLASS 1 missed candidates never allow NO VERSE
    if (hasValidDecisionLayers(m.layers, false)) {
      keptMissedClass1Decisions.push(m);
      return;
    }
    const acc = (m.accepted_entry || {}) as Record<string, unknown>;
    const sideRaw = String(acc.side || '').toUpperCase().trim();
    const side: BadTestimonySide | 'SIDE NOT READABLE' =
      sideRaw === 'DEFENDER'
        ? 'DEFENDER'
        : sideRaw === 'CHALLENGER'
          ? 'CHALLENGER'
          : 'SIDE NOT READABLE';
    records.push({
      after_round: params.afterRound,
      phase: 'P3_ADMIN',
      reader: 'GLM',
      id: `missed_class1_decisions[${idx}]`,
      side,
      round: (String(acc.round || '').toUpperCase().trim() as BadTestimonyRoundKey) || null,
      class: 'CLASS 1',
      quote: String(acc.quote || '').trim(),
      action: 'ACCEPT',
      mark: params.sendBackFailed ? 'HELD: SEND-BACK CALL FAILED' : 'NOT ENTERED: NO LAYERS',
      reason: 'Accepted missed CLASS 1 entry lacked valid layers; not entered.',
    });
  });

  return { keptDecisions, keptMissedClass1Decisions, records };
}

export interface Phase2P5ResponseItem {
  num: number;
  laid_again: 'YES' | 'NO';
  laid_quote: string | null;
  response: 'ANSWERED' | 'LAYERS SHOWN' | 'WITHDRAWN' | 'NARROWED' | 'NOT CIRCULAR' | 'NONE';
  /** With NOT CIRCULAR: the check that is NO. */
  check?: string | null;
  link_said?: string;
  layers_round: string | null;
  response_quote: string | null;
  carries: string | null;
  why: string;
  /** With a refusal: the layer that fails and its words, as given. */
  fails?: unknown;
  /** What the quoted layers give read together, and the words of the step they do not reach (Wall 21157). */
  together?: string;
  unreached?: unknown;
  layers?: FourLayers | null;
}

export interface Phase2KeystoneConcedeDecision {
  side: BadTestimonySide;
  keystone_id: string;
  line_nums: number[];
  glm_yes: boolean;
  luna_yes: boolean;
  line_verified_in_rounds: boolean;
  keystone_verified_in_rounds: boolean;
}

const PHASE2_ROUND_ORDER: Record<BadTestimonyRoundKey, number> = {
  CR1: 1,
  DR1: 1,
  CR2: 2,
  DR2: 2,
  CR3: 3,
  DR3: 3,
  CR4: 4,
  DR4: 4,
};

/**
 * Draft 11 P4: a reader names a page line by its number and copies it back, often with the page's
 * round tag and quotation marks. True where the copy is the page's line, tag and marks set aside.
 */
export function p4ReplyNamesPageLine(replyLine: string, pageLine: string): boolean {
  const bare = (s: string): string =>
    String(s || '')
      .trim()
      .replace(/^\[(?:CR|DR)[1-4]\]\s*/i, '')
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, '');
  const r = bare(replyLine);
  const p = bare(pageLine);
  return Boolean(r && p) && (r === p || r.includes(p) || (p.includes(r) && r.length * 2 >= p.length));
}

export function normalizeOverlapText(s: string): string {
  return String(s || '')
    .toLowerCase()
    .replace(/["'\u2018\u2019\u201C\u201D`*_~()[\]{}.,;:!?]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function stripQuotedVerseRuns(s: string): string {
  // Match balanced quote pairs sequentially so a short quote's closing `"` can NEVER pair
  // with a later quote's opening `"` and erase the non-verse prose between them.
  return String(s || '').replace(/"([^"]*)"|\u201C([^\u201D]*)\u201D/g, (full, a, b) => {
    const inner = a ?? b ?? '';
    return inner.length >= 20 ? ' ' : full;
  });
}

/**
 * Draft 11 Part Three #2: strict normalized containment match between GLM and Luna entries
 * (one quotation stands whole inside the other; NO 8-word shingle matching).
 */
export function quotesContainEachOther(a: string, b: string): boolean {
  const na = normalizeOverlapText(a);
  const nb = normalizeOverlapText(b);
  if (!na || !nb) return false;
  return na.includes(nb) || nb.includes(na);
}

/**
 * Item 4 (`WALL-16899`): returns `storedChecklist` when populated, otherwise falls back
 * deterministically to `extractCanonicalChecklist(rounds)` so R2/R3/R4 readings before
 * `PANEL_BUILD` always have a canonical checklist.
 */
export function resolveEffectiveCanonicalChecklist(
  rounds: Record<string, string | null | undefined>,
  storedChecklist?: CanonicalChecklist | null,
): CanonicalChecklist {
  if (
    storedChecklist &&
    ((Array.isArray(storedChecklist.defender_links) && storedChecklist.defender_links.length > 0) ||
      (Array.isArray(storedChecklist.challenger_links) && storedChecklist.challenger_links.length > 0))
  ) {
    return storedChecklist;
  }
  return extractCanonicalChecklist(rounds);
}

/**
 * Draft 11 Part Three #3: detects whether a candidate quotation overlaps an existing
 * listed entry's quotation or any of its `laid_quotes`:
 * - After normalizing spaces/case/punctuation, one stands whole inside the other, OR
 * - Both share a contiguous run of at least 8 non-verse words.
 */
export function entriesOverlapSameLine(candidateQuote: string, existingQuotes: string[]): boolean {
  const normCand = normalizeOverlapText(candidateQuote);
  if (!normCand) return false;
  const candNonVerseWords = normalizeOverlapText(stripQuotedVerseRuns(candidateQuote))
    .split(' ')
    .filter(Boolean);

  for (const rawEx of existingQuotes) {
    const normEx = normalizeOverlapText(rawEx);
    if (!normEx) continue;
    if (normCand.includes(normEx) || normEx.includes(normCand)) return true;

    const exNonVerseWords = normalizeOverlapText(stripQuotedVerseRuns(rawEx))
      .split(' ')
      .filter(Boolean);
    if (candNonVerseWords.length >= 8 && exNonVerseWords.length >= 8) {
      const exShingles = new Set<string>();
      for (let i = 0; i <= exNonVerseWords.length - 8; i++) {
        exShingles.add(exNonVerseWords.slice(i, i + 8).join(' '));
      }
      for (let i = 0; i <= candNonVerseWords.length - 8; i++) {
        if (exShingles.has(candNonVerseWords.slice(i, i + 8).join(' '))) return true;
      }
    }
  }
  return false;
}

const ROMAN_NUMERALS: Record<string, number> = {
  I: 1,
  II: 2,
  III: 3,
  IV: 4,
  V: 5,
  VI: 6,
  VII: 7,
  VIII: 8,
  IX: 9,
  X: 10,
};

function findQuoteLineAndPos(
  roundText: string,
  quote: string,
): { lineIdx: number; line_pos: number } {
  const raw = String(roundText || '');
  const q = String(quote || '').trim();
  if (!raw || !q) return { lineIdx: -1, line_pos: 0 };

  const lines = raw.split(/\r?\n/);
  const normQ = normalizeOverlapText(q);
  const normRound = normalizeOverlapText(raw);
  const posInNorm = normQ ? normRound.indexOf(normQ) : -1;
  const line_pos = posInNorm >= 0 ? posInNorm : 0;

  const qLower = q.toLowerCase();
  const qPrefix = qLower.slice(0, Math.min(60, qLower.length));
  const normPrefix = normQ.slice(0, Math.min(48, normQ.length));

  for (let i = 0; i < lines.length; i++) {
    const ln = lines[i];
    if (ln.includes(q) || (qPrefix.length >= 16 && ln.toLowerCase().includes(qPrefix))) {
      return { lineIdx: i, line_pos };
    }
    if (normQ) {
      const normLn = normalizeOverlapText(ln);
      if (normLn.includes(normQ) || (normPrefix.length >= 24 && normLn.includes(normPrefix))) {
        return { lineIdx: i, line_pos };
      }
    }
  }
  if (normQ) {
    for (let i = 0; i < lines.length; i++) {
      const win = normalizeOverlapText(lines.slice(i, Math.min(lines.length, i + 4)).join(' '));
      if (win.includes(normQ)) {
        return { lineIdx: i, line_pos };
      }
    }
  }
  return { lineIdx: -1, line_pos: 0 };
}

const NON_OWN_LINK_SECTION_RE =
  /\b(?:against|strike\s+on|attacks?\s+on|opponent['\u2019]?s|grants,?\s+narrowings|dropped-limb\s+audit|unsupported-?\[?l4\]?|where\s+we\s+agree|standing\s+of\s+the\s+chain|closing\s+synthesis|final\s+defense|what\s+i\s+grant|grants\s+and\s+narrowings|answers?\s+to\s+the\s+presses|answers?\s+still\s+open|the\s+defender['\u2019]?s\s+links|the\s+challenger['\u2019]?s\s+links)\b/i;

function parseLinkHeaderLine(
  rawLine: string,
  side: BadTestimonySide,
  roundKey: BadTestimonyRoundKey,
  inDeclaredChain: boolean,
  validIds: Set<string>,
  keystoneId: string | null,
  chalDeclaredInDr1 = false,
  chalPremMap?: ReadonlyMap<number, string> | null,
): { matched: boolean; linkId: string | null; isSectionReset: boolean; enteredDeclaredChain?: boolean } {
  const trimmed = String(rawLine || '').trim();
  if (!trimmed) return { matched: false, linkId: null, isSectionReset: false };

  const mdMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
  const isMdHeading = Boolean(mdMatch);
  const headingLevel = mdMatch ? mdMatch[1].length : 0;
  const plain = (mdMatch ? mdMatch[2] : trimmed).replace(/[*_`]+/g, '').trim();

  if (/^(?:DECLARED\s+(?:(?:DEFENSE|CHALLENGE)\s+)?CHAIN|MY\s+CHAIN)\b/i.test(plain)) {
    return { matched: true, linkId: null, isSectionReset: true, enteredDeclaredChain: true };
  }

  const sideLetter = side === 'DEFENDER' ? 'D' : 'C';
  const validate = (cand: string): string | null => {
    const up = cand.toUpperCase();
    return validIds.size === 0 || validIds.has(up) ? up : null;
  };

  if (inDeclaredChain && !isMdHeading) {
    const ownIdStartRe = new RegExp(
      `^(?:[-*]\\s*)?(?:\\d+[.)]\\s*)?(?:LINK\\s+)?(${sideLetter}\\d+${side === 'CHALLENGER' ? '|CK' : ''})\\b`,
      'i',
    );
    const mOwn = plain.match(ownIdStartRe);
    if (mOwn) {
      const id = validate(mOwn[1]);
      if (id) return { matched: true, linkId: id, isSectionReset: false };
    }
    if (/^(?:[-*]\s*)?(?:\d+[.)]\s*)?KEYSTONE\b/i.test(plain) && keystoneId) {
      const id = validate(keystoneId);
      if (id) return { matched: true, linkId: id, isSectionReset: false };
    }
    const mNum = plain.match(/^(?:[-*]\s*)?(?:LINK\s+)?(\d+)[.):\s]/i);
    if (mNum) {
      const cand = `${sideLetter}${mNum[1]}`;
      const id = validate(cand);
      if (id) return { matched: true, linkId: id, isSectionReset: false };
      if (side === 'CHALLENGER' && validIds.has('CK')) {
        return { matched: true, linkId: 'CK', isSectionReset: false };
      }
    }
    return { matched: false, linkId: null, isSectionReset: false };
  }

  const isNonLinkHeading =
    NON_OWN_LINK_SECTION_RE.test(plain) ||
    /^(?:result|conclusion)\b/i.test(plain) ||
    isPressListHeadingLine(rawLine, { lister: 'ANY' });

  const isLinkLinePrefix =
    isMdHeading ||
    /^(?:\*\*|__)?(?:(?:\d+[.)]\s+)?(?:VERDICT\s+ON\s+)?LINK\s+|KEYSTONE\b|ANSWER\s*:|PRESS\s+|(?:\d+[.)]\s+)?(?:[DC]\d+|CK)\b)/i.test(
      trimmed,
    );

  if (!isNonLinkHeading && isLinkLinePrefix) {
    // Pattern A: explicit own-side ID in heading or ANSWER/LINK header (e.g. `## D3:`, `### ANSWER: Matt 1:18 -- C3 --`, `## C1 (LINK 1):`)
    const ownIdRe = new RegExp(
      `\\b(${sideLetter}\\d+${side === 'CHALLENGER' ? '|CK' : ''})\\b`,
      'i',
    );
    const mOwn = plain.match(ownIdRe);
    if (mOwn) {
      const id = validate(mOwn[1]);
      if (id) return { matched: true, linkId: id, isSectionReset: false };
    }

    // Pattern B: explicit `LINK <n> [premise <m>]` or `LINK <n>` or `Verdict on link <n>`
    // Item 2 (`WALL-16899`): in Challenger DR1/DR2 (outside DECLARED CHAIN), `## LINK n` presses
    // Defender's `D<n>`, NOT Challenger's `C<n>` -> skip Pattern B!
    // WALL-20101 B: in Challenger DR3/DR4, `[premise m]` goes FIRST; when DR1 declared a chain,
    // carry `LINK n` through premise `m ?? n` to its target link in `chalPremMap` (no target -> no link).
    const skipLinkNumInDr1Dr2 = side === 'CHALLENGER' && (roundKey === 'DR1' || roundKey === 'DR2');
    if (!skipLinkNumInDr1Dr2) {
      const mLinkNum = plain.match(/\b(?:VERDICT\s+ON\s+)?LINK\s+(\d+)((?:\s*(?:\[[^\]\n]*\]|\([^)\n]*\)))*)/i);
      if (mLinkNum) {
        const resolved = ownLinkId(side, Number(mLinkNum[1]), mLinkNum[2], {
          chalDeclaredInDr1,
          premiseToLink: chalPremMap,
          roundKey,
        });
        if (resolved) {
          const id = validate(resolved);
          if (id) return { matched: true, linkId: id, isSectionReset: false };
        }
        // WALL-20101 B: an unmapped `LINK n` heading still starts a new block, so reset the
        // previous active link instead of letting the prior link swallow this block's body!
        return { matched: false, linkId: null, isSectionReset: true };
      } else if (side === 'CHALLENGER') {
        const mPremise = plain.match(/(?:\[|\()premise\s+(\d+)(?:\]|\))/i);
        if (mPremise) {
          const resolved = ownLinkId('CHALLENGER', Number(mPremise[1]), undefined, {
            chalDeclaredInDr1,
            premiseToLink: chalPremMap,
            roundKey,
          });
          if (resolved) {
            const id = validate(resolved);
            if (id) return { matched: true, linkId: id, isSectionReset: false };
          }
          return { matched: false, linkId: null, isSectionReset: true };
        }
      }
    }

    // Pattern C: explicit `KEYSTONE` heading
    if (/\bKEYSTONE\b/i.test(plain) && keystoneId) {
      const id = validate(keystoneId);
      if (id) return { matched: true, linkId: id, isSectionReset: false };
    }

    // Pattern D: numbered / Roman-numeral opening sections in CR1 (`## 1. ...`, `## Point 1: ...`, `## I. ...`)
    if (roundKey === 'CR1' && isMdHeading && headingLevel === 2) {
      const mDec = plain.match(/^(?:Point\s+)?(\d+)[.:]\s+/i);
      if (mDec) {
        const id = validate(`D${mDec[1]}`);
        if (id) return { matched: true, linkId: id, isSectionReset: false };
      }
      const mRom = plain.match(/^([IVX]+)[.:]\s+/);
      if (mRom && ROMAN_NUMERALS[mRom[1]]) {
        const id = validate(`D${ROMAN_NUMERALS[mRom[1]]}`);
        if (id) return { matched: true, linkId: id, isSectionReset: false };
      }
    }
  }

  if (isMdHeading && headingLevel <= 2) {
    return { matched: false, linkId: null, isSectionReset: true };
  }
  return { matched: false, linkId: null, isSectionReset: false };
}

/**
 * Draft 11 Part Three #6 helper: extracts own-side link IDs explicitly named in the body of a
 * charged block (excluding the block's own heading line and excluding opponent-attack references).
 */
export function extractNamedLinkIdsFromBlock(
  side: BadTestimonySide,
  blockText: string,
  roundKey?: BadTestimonyRoundKey,
  chalDeclaredInDr1 = false,
  chalPremMap?: ReadonlyMap<number, string> | null,
): string[] {
  const lines = withoutActMark(String(blockText || '')).split(/\r?\n/);
  if (lines.length === 0) return [];
  const firstLine = isClaimHeader(lines[0])
    ? lines[0].replace(
        /^\s*(?:#{1,4}\s*)?(?:\*\*|__)?(?:\d+[.)]\s*)?(?:VERDICT\s+ON\s+)?(?:(?:LINK|CLAIM|STRIKE|CHALLENGE|ANSWER|POINT|DEFENSE)\s+)?(?:[DC]?\d+|CK)\b(?:\s*(?:\[[^\]]*\]|\([^)]*\)))?\s*(?:\*\*|__)?\s*[:.\-\u2013\u2014]?\s*/i,
        '',
      )
    : lines[0];
  const body = [firstLine, ...lines.slice(1)].join('\n');
  if (!body.trim()) return [];

  const sideLetter = side === 'DEFENDER' ? 'D' : 'C';
  const oppWord = side === 'DEFENDER' ? 'challenger' : 'defender';
  const ids = new Set<string>();

  const ownIdRe = new RegExp(`\\b(${sideLetter}\\d+${side === 'CHALLENGER' ? '|CK' : ''})\\b`, 'gi');
  let m: RegExpExecArray | null;
  while ((m = ownIdRe.exec(body)) !== null) {
    ids.add(m[1].toUpperCase());
  }

  // Item 2 (`WALL-16899`) + `WALL-20101 B`: in Challenger DR1/DR2, bare `LINK n` refers to Defender's `D<n>`.
  // In Challenger DR3/DR4 when DR1 declared a chain, map bare `LINK n` through `chalPremMap` (no target -> skip).
  if (!(side === 'CHALLENGER' && (roundKey === 'DR1' || roundKey === 'DR2'))) {
    const genericLinkRe = /\bLINK\s+(\d+)((?:\s*(?:\[[^\]\n]*\]|\([^)\n]*\)))*)/gi;
    while ((m = genericLinkRe.exec(body)) !== null) {
      const before = body.slice(Math.max(0, m.index - 28), m.index).toLowerCase();
      if (
        before.includes('against') ||
        before.includes('strike on') ||
        before.includes('attack on') ||
        before.includes(oppWord)
      ) {
        continue;
      }
      const resolved = ownLinkId(side, Number(m[1]), m[2], {
        chalDeclaredInDr1: side === 'CHALLENGER' && chalDeclaredInDr1,
        premiseToLink: chalPremMap,
        roundKey,
      });
      if (resolved) ids.add(resolved);
    }
  }

  return [...ids];
}

/**
 * Draft 11 Part Three #6 helper: extracts ONLY the blocks belonging to `namedLinkIds` across the
 * side's rounds up to and including `upToRound` (never pulling unrelated links or future rounds).
 */
export function extractNamedLinkBlocksUpToRound(
  side: BadTestimonySide,
  upToRound: BadTestimonyRoundKey,
  namedLinkIds: string[],
  rounds: Record<string, string | null | undefined>,
): string[] {
  if (namedLinkIds.length === 0) return [];
  const want = new Set(namedLinkIds.map(id => id.trim().toUpperCase()));
  const maxOrder = PHASE2_ROUND_ORDER[upToRound] || 4;
  const sideOrder = SIDE_ROUNDS[side].filter(rk => (PHASE2_ROUND_ORDER[rk] || 99) <= maxOrder);
  const out: string[] = [];

  const chalDeclaredInDr1ForBlocks = side === 'CHALLENGER' && hasDeclaredChallengerChain(rounds);
  const chalPremMapForBlocks = chalDeclaredInDr1ForBlocks ? challengerPremiseMapForRounds(rounds) : null;
  for (const rk of sideOrder) {
    const raw = String(rounds[rk] || '');
    if (!raw.trim()) continue;
    const lines = raw.split(/\r?\n/);
    let inDeclaredChain = false;
    let activeLinkId: string | null = null;
    let buf: string[] = [];
    const flush = (): void => {
      if (activeLinkId && want.has(activeLinkId) && buf.length > 0) {
        out.push(buf.join('\n'));
      }
      buf = [];
    };

    for (const line of lines) {
      const parsed = parseLinkHeaderLine(
        line,
        side,
        rk,
        inDeclaredChain,
        new Set(),
        null,
        chalDeclaredInDr1ForBlocks,
        chalPremMapForBlocks,
      );
      if (parsed.enteredDeclaredChain) {
        flush();
        inDeclaredChain = true;
        activeLinkId = null;
        continue;
      }
      if (parsed.matched) {
        if (inDeclaredChain && !/^#{1,4}\s+/.test(line.trim())) {
          if (parsed.linkId && want.has(parsed.linkId)) {
            out.push(line);
          }
          continue;
        }
        flush();
        if (/^#{1,4}\s+/.test(line.trim())) inDeclaredChain = false;
        activeLinkId = parsed.linkId;
        buf = [line];
        continue;
      }
      if (parsed.isSectionReset) {
        flush();
        inDeclaredChain = false;
        activeLinkId = null;
        continue;
      }
      if (activeLinkId) {
        buf.push(line);
      }
    }
    flush();
  }
  return out;
}

/**
 * Draft 11 Part Three #6: deterministic code check on a CLASS 1 entry's `disputed_ground_used`.
 * - Must be non-empty and stand in the same block (or a link that block names) as `quote`.
 * - Must NOT equal `quote`.
 * - Where `disputed_ground_used` lies inside `quote`, at least 30 characters must remain of `quote`.
 */
export function validateClass1DisputedGround(
  quote: string,
  disputedGroundUsed: string | null | undefined,
  blockText: string,
  linkedBlockTexts?: string[],
): { valid: boolean; reject_code?: string; remaining_chars?: number } {
  const rawGround = String(disputedGroundUsed || '').trim();
  if (!rawGround) {
    return { valid: false, reject_code: 'CLASS1_MISSING_DISPUTED_GROUND' };
  }
  // Strip optional leading round tag e.g. `[CR2] ` or `CR2: ` when matching text
  const strippedGround = rawGround
    .replace(/^\[?(?:CR|DR)[1-4]\]?\s*[:\-]?\s*/i, '')
    .replace(/\s*\[(?:CR|DR)[1-4]\]\s*$/i, '') // or a closing round tag, e.g. ` [CR2]`
    .replace(/^["'\u201C]+|["'\u201D]+$/g, '')
    .trim();
  const normQ = normalizeOverlapText(quote);
  const normG = normalizeOverlapText(strippedGround);
  if (!normG) {
    return { valid: false, reject_code: 'CLASS1_MISSING_DISPUTED_GROUND' };
  }
  if (normG === normQ) {
    return { valid: false, reject_code: 'CLASS1_GROUND_EQUALS_QUOTE', remaining_chars: 0 };
  }
  const searchPool = [blockText, ...(linkedBlockTexts || [])].map(normalizeOverlapText);
  const foundInScope = searchPool.some(t => t.includes(normG));
  if (!foundInScope) {
    return { valid: false, reject_code: 'CLASS1_GROUND_OUTSIDE_BLOCK' };
  }
  if (normQ.includes(normG)) {
    const remaining = Math.max(0, normQ.length - normG.length);
    if (remaining < 30) {
      return {
        valid: false,
        reject_code: 'CLASS1_GROUND_TOO_MUCH_OF_QUOTE',
        remaining_chars: remaining,
      };
    }
    return { valid: true, remaining_chars: remaining };
  }
  return { valid: true };
}

/**
 * Draft 11 Part Three #5 & #12: binds a quoted line to its canonical link ID from the block
 * it stands in, checked against the stored canonical checklist.
 * Supports real debate headers (`## LINK 1`, `## LINK 3 [premise 1]: SUPPORTED`, `## Verdict on link 6`,
 * `### ANSWER: ... -- C3 --`, `## D3:`, `## C1 (LINK 1):`, `1. LINK 3:`, `## KEYSTONE`,
 * `DECLARED CHAIN` numbered links, and CR1 numbered/Roman sections).
 */
export function resolveLinkIdForQuotedLine(
  side: BadTestimonySide,
  round: BadTestimonyRoundKey,
  quote: string,
  rounds: Record<string, string | null | undefined>,
  checklist?: CanonicalChecklist | null,
): { link_id: string | null; line_pos: number } {
  const effectiveChecklist = resolveEffectiveCanonicalChecklist(rounds, checklist);
  const roundText = String(rounds[round] || '');
  const sideLinks = (side === 'DEFENDER' ? effectiveChecklist.defender_links : effectiveChecklist.challenger_links) || [];
  const validIds = new Set<string>(sideLinks.map(l => String(l.id || '').trim().toUpperCase()).filter(Boolean));
  const keystoneId =
    sideLinks.find(l => l.is_keystone)?.id?.trim().toUpperCase() ||
    (side === 'CHALLENGER' && validIds.has('CK') ? 'CK' : null);

  const chalDeclaredInDr1 = hasDeclaredChallengerChain(rounds);
  const chalPremMap =
    side === 'CHALLENGER' && chalDeclaredInDr1 ? challengerPremiseMapForRounds(rounds, effectiveChecklist) : null;
  // Item 4 (`WALL-16899`) + `A5`: when Challenger has NO declared [DR1] chain (Case B) and DR3 does not
  // exist yet, allow temporary DR1 C1..Ck IDs until DR3 re-binds them. When [DR1] declares a chain (Case A),
  // [DR1] C1..Ck ARE the canonical IDs from Round 1 onward.
  const isChallengerPreDr3 =
    side === 'CHALLENGER' && !chalDeclaredInDr1 && (round === 'DR1' || round === 'DR2') && !String(rounds.DR3 || '').trim();
  const headerValidIds = isChallengerPreDr3 ? new Set<string>() : validIds;

  const loc = findQuoteLineAndPos(roundText, quote);
  const line_pos = loc.line_pos;

  // DEFECT-SLICE-A4-1 (Item 1) + `A5`: Case B ONLY (no declared [DR1] chain) re-binds DR1/DR2 via DR3.
  if (side === 'CHALLENGER' && !chalDeclaredInDr1 && (round === 'DR1' || round === 'DR2') && String(rounds.DR3 || '').trim()) {
    const dr3LinkId = resolveChallengerLinkFromDr3(
      {
        num: 0,
        side,
        round,
        entered_after_round: 2,
        line_pos_in_round: line_pos,
        link_id: null,
        quote,
        class: 'CLASS 2',
        card: {
          l1_verse: 'NONE',
          l2_lexicon: { strong: 'NONE', served_gloss_check: 'NOT_AT_ISSUE', served_gloss_snippet: null },
          l3_support: 'NONE',
          l4_footing: {
            tagged_l4: false,
            lower_layers_shown: 0,
            presupposes_final_answer: false,
            disputed_ground_used: null,
          },
          establishment: '',
        },
        status: 'OPEN',
        dispute_kind: null,
        count: 1,
        laid_in_rounds: [round],
        laid_quotes: [quote],
      },
      rounds,
      effectiveChecklist,
    );
    return { link_id: dr3LinkId, line_pos };
  }

  if (loc.lineIdx >= 0) {
    const lines = roundText.split(/\r?\n/);
    let inDeclaredChain = false;
    let currentLinkId: string | null = null;
    for (let i = 0; i <= loc.lineIdx; i++) {
      const parsed = parseLinkHeaderLine(
        lines[i],
        side,
        round,
        inDeclaredChain,
        headerValidIds,
        keystoneId,
        chalDeclaredInDr1,
        chalPremMap,
      );
      if (parsed.enteredDeclaredChain) {
        inDeclaredChain = true;
        currentLinkId = null;
      } else if (parsed.matched) {
        if (/^#{1,4}\s+/.test(lines[i].trim())) inDeclaredChain = false;
        currentLinkId = parsed.linkId;
      } else if (parsed.isSectionReset) {
        inDeclaredChain = false;
        currentLinkId = null;
      }
    }
    if (currentLinkId) {
      return { link_id: currentLinkId, line_pos };
    }

    // If the enclosing block itself explicitly names a single own-side link ID, bind to it
    const blk = extractEnclosingBlock(roundText, quote);
    if (blk) {
      const blkNamed = extractNamedLinkIdsFromBlock(side, blk, round, chalDeclaredInDr1, chalPremMap).filter(
        id => headerValidIds.size === 0 || headerValidIds.has(id),
      );
      if (blkNamed.length === 1) {
        return { link_id: blkNamed[0], line_pos };
      }
    }
  }

  // Item 2 & 4 (`WALL-16899`): Challenger DR1/DR2 fallback via DR1 DECLARED CHAIN -- pick BEST match
  // (exact prefix containment first, else highest shared non-verse significant token score >= 4), else null.
  if (side === 'CHALLENGER' && (round === 'DR1' || round === 'DR2') && rounds.DR1) {
    const dr1 = String(rounds.DR1);
    const dcIdx = dr1.toUpperCase().indexOf('DECLARED CHAIN');
    const normQ = normalizeOverlapText(quote);
    if (dcIdx >= 0 && normQ) {
      const dcLines = dr1.slice(dcIdx).split(/\r?\n/);
      const qToks = significantTokens(stripQuotedVerseRuns(quote));
      let bestId: string | null = null;
      let bestScore = 0;
      for (const dl of dcLines) {
        if (/^#{1,4}\s+/.test(dl.trim()) && !/DECLARED\s+CHAIN/i.test(dl)) break;
        const parsed = parseLinkHeaderLine(dl, 'CHALLENGER', 'DR1', true, headerValidIds, keystoneId);
        if (!parsed.matched || !parsed.linkId) continue;
        const normDl = normalizeOverlapText(dl);
        const probeQ = normQ.slice(0, Math.min(24, normQ.length));
        const probeDl = normDl.slice(0, Math.min(24, normDl.length));
        if ((probeQ.length >= 12 && normDl.includes(probeQ)) || (probeDl.length >= 12 && normQ.includes(probeDl))) {
          return { link_id: parsed.linkId, line_pos };
        }
        const dlToks = significantTokens(stripQuotedVerseRuns(dl));
        let shared = 0;
        for (const t of qToks) {
          if (dlToks.has(t)) shared++;
        }
        if (shared >= 4 && shared > bestScore) {
          bestScore = shared;
          bestId = parsed.linkId;
        }
      }
      if (bestId) {
        return { link_id: bestId, line_pos };
      }
    }
  }

  return { link_id: null, line_pos };
}

function resolveChallengerLinkFromDr3(
  entry: Phase2LedgerEntry,
  rounds: Record<string, string | null | undefined>,
  checklist?: CanonicalChecklist | null,
): string | null {
  const effectiveChecklist = resolveEffectiveCanonicalChecklist(rounds, checklist);
  const dr3 = String(rounds.DR3 || '');
  if (!dr3.trim()) return null;

  for (const q of [entry.quote, ...entry.laid_quotes]) {
    if (!q) continue;
    const loc = findQuoteLineAndPos(dr3, q);
    if (loc.lineIdx >= 0) {
      const res = resolveLinkIdForQuotedLine('CHALLENGER', 'DR3', q, rounds, effectiveChecklist);
      if (res.link_id) return res.link_id;
    }
  }

  // Match against DR3 link blocks by significant non-verse token overlap (`>= 4` shared tokens)
  const validIds = new Set<string>(
    (effectiveChecklist.challenger_links || []).map(l => String(l.id || '').trim().toUpperCase()).filter(Boolean),
  );
  const keystoneId =
    (effectiveChecklist.challenger_links || []).find(l => l.is_keystone)?.id?.trim().toUpperCase() ||
    (validIds.has('CK') ? 'CK' : null);

  const lines = dr3.split(/\r?\n/);
  const blockByLink = new Map<string, string[]>();
  let activeId: string | null = null;
  const chalDeclDr3 = hasDeclaredChallengerChain(rounds);
  const chalPremMapDr3 = chalDeclDr3 ? challengerPremiseMapForRounds(rounds, effectiveChecklist) : null;
  for (const ln of lines) {
    const p = parseLinkHeaderLine(ln, 'CHALLENGER', 'DR3', false, validIds, keystoneId, chalDeclDr3, chalPremMapDr3);
    if (p.matched && p.linkId) {
      activeId = p.linkId;
      if (!blockByLink.has(activeId)) blockByLink.set(activeId, []);
      blockByLink.get(activeId)!.push(ln);
    } else if (p.isSectionReset) {
      activeId = null;
    } else if (activeId) {
      blockByLink.get(activeId)!.push(ln);
    }
  }

  const qStripped = stripQuotedVerseRuns(entry.quote);
  const qToks = significantTokens(qStripped);
  const extractBigrams = (txt: string): Set<string> => {
    const words = normalizeOverlapText(txt).split(' ').filter(w => w.length >= 3);
    const out = new Set<string>();
    for (let i = 0; i + 1 < words.length; i++) {
      out.add(`${words[i]} ${words[i + 1]}`);
    }
    return out;
  };
  const qBigrams = extractBigrams(qStripped);
  let bestId: string | null = null;
  let bestScore = 0;
  for (const [id, blkLines] of blockByLink.entries()) {
    const bToks = significantTokens(stripQuotedVerseRuns(blkLines.join(' ')));
    let shared = 0;
    for (const t of qToks) {
      if (bToks.has(t)) shared++;
    }
    if (shared < 4) continue;
    const l4Text = blkLines.filter(ln => /\[L4\]/i.test(ln)).join(' ');
    const l4Toks = l4Text ? significantTokens(stripQuotedVerseRuns(l4Text)) : new Set<string>();
    let l4Shared = 0;
    for (const t of qToks) {
      if (l4Toks.has(t)) l4Shared++;
    }
    const l4Bigrams = l4Text ? extractBigrams(stripQuotedVerseRuns(l4Text)) : new Set<string>();
    let bigramShared = 0;
    for (const bg of qBigrams) {
      if (l4Bigrams.has(bg)) bigramShared++;
    }
    const score = shared + l4Shared * 2 + bigramShared * 3;
    if (score > bestScore) {
      bestScore = score;
      bestId = id;
    }
  }
  return bestId;
}

export interface Phase2BackupReviewResult {
  ok: boolean;
  shownStep1Idxs: Set<number>;
  flaggedStep1Idxs: Set<number>;
}

function normCanonicalLinkId(linkId: string | null | undefined): string | null {
  const s = String(linkId || '').trim().toUpperCase();
  return s || null;
}

/**
 * Commit 9 F1 (`WALL-17681`) + `#5950 #1`: verifies that `curingQuote` is (1) that side's own line,
 * (2) NOT the charged line itself (neither equal nor a substring slice of the charged quote), and
 * (3) laid strictly LATER than the charged line (either in a later round of that side up to
 * `maxAfterRound`, or strictly after the charged line's end offset within the same round).
 */
export function isValidVerifiedCuringQuote(
  side: BadTestimonySide,
  chargedRound: BadTestimonyRoundKey,
  chargedQuote: string,
  curingQuote: string | null | undefined,
  rounds: Record<string, string | null | undefined>,
  maxAfterRound?: 2 | 3 | 4,
): boolean {
  const cq = String(curingQuote || '').trim();
  const ncq = normText(cq);
  const q = String(chargedQuote || '').trim();
  const nq = normText(q);
  if (!cq || !ncq) return false;
  if (nq && (ncq === nq || nq.includes(ncq))) return false;

  const ownKeys = SIDE_ROUNDS[side];
  const chargedIdx = ownKeys.indexOf(chargedRound);
  if (chargedIdx < 0) return false;
  const maxOrd = maxAfterRound ?? 4;

  // 1) Check strictly later rounds of the same side (within maxAfterRound).
  for (let i = chargedIdx + 1; i < ownKeys.length; i++) {
    const k = ownKeys[i];
    if ((PHASE2_ROUND_ORDER[k] || 99) > maxOrd) continue;
    const rt = String(rounds?.[k] || '');
    if (rt && (rt.includes(cq) || normText(rt).includes(ncq))) return true;
  }

  // 2) Check strictly AFTER the charged line within the same round (never at or before it).
  if ((PHASE2_ROUND_ORDER[chargedRound] || 99) <= maxOrd) {
    const sameRoundRaw = String(rounds?.[chargedRound] || '');
    if (sameRoundRaw) {
      const rawQIdx = q ? sameRoundRaw.indexOf(q) : -1;
      if (rawQIdx >= 0) {
        const tailRaw = sameRoundRaw.slice(rawQIdx + q.length);
        if (tailRaw.includes(cq) || normText(tailRaw).includes(ncq)) return true;
      } else if (nq) {
        const normSame = normText(sameRoundRaw);
        const normQIdx = normSame.indexOf(nq);
        if (normQIdx >= 0 && normSame.slice(normQIdx + nq.length).includes(ncq)) return true;
      }
    }
  }

  return false;
}

function isEntryMismatchLedgerRow(ex: Phase2LedgerEntry): boolean {
  return (
    ex.status === 'DISPUTED' &&
    ex.dispute_kind !== 'ANSWER_DISPUTED' &&
    !(ex.prior_count_before_dispute && ex.prior_count_before_dispute > 0)
  );
}

function hasReaderOpenClassReading(
  reading: string | null | undefined,
  cls: BadTestimonyClass,
): boolean {
  return String(reading || '').trim().toUpperCase().startsWith(`OPEN (${cls})`);
}

function isPriorLunaSoloOpenMismatch(
  ex: Phase2LedgerEntry,
  cls: BadTestimonyClass,
): boolean {
  const glm = String(ex.glm_reading || '').trim();
  return (
    hasReaderOpenClassReading(ex.luna_reading, cls) &&
    !/^CURED\b/i.test(glm) &&
    !hasReaderOpenClassReading(glm, cls)
  );
}

function isPriorGlmSoloOpenMismatch(
  ex: Phase2LedgerEntry,
  cls: BadTestimonyClass,
): boolean {
  const luna = String(ex.luna_reading || '').trim();
  return (
    hasReaderOpenClassReading(ex.glm_reading, cls) &&
    !/^CURED\b/i.test(luna) &&
    !hasReaderOpenClassReading(luna, cls)
  );
}

function collectLaterLaidSightings(
  e: Pick<Phase2LedgerEntry, 'round' | 'quote' | 'laid_in_rounds' | 'laid_quotes' | 'laid_sightings'>,
): Array<{ round: BadTestimonyRoundKey; quote: string }> {
  // Commit 9 F1 (`WALL-17819 #2`): never guess round/quote pairs for pre-commit entries stored
  // without `laid_sightings` (returns [] so both judges' page and student view print exact switch-OFF text).
  if (!Array.isArray(e.laid_sightings) || e.laid_sightings.length === 0) {
    return [];
  }
  const normPrimary = normalizeOverlapText(e.quote || '');
  const seen = new Set<string>();
  const out: Array<{ round: BadTestimonyRoundKey; quote: string }> = [];
  for (const s of e.laid_sightings) {
    if (!s || !s.round || !s.quote) continue;
    const nq = normalizeOverlapText(s.quote);
    if (!nq) continue;
    if (s.round === e.round && nq === normPrimary) continue;
    const key = `${s.round}|${nq}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ round: s.round, quote: s.quote });
  }
  out.sort((a, b) => (PHASE2_ROUND_ORDER[a.round] || 99) - (PHASE2_ROUND_ORDER[b.round] || 99));
  return out;
}

function mergeLaidSightings(
  roundsArr: BadTestimonyRoundKey[],
  quotesArr: string[],
  posArr: number[] | undefined,
  addRound: BadTestimonyRoundKey,
  addQuote: string,
  addPos: number,
  sightingsArr?: Array<{ round: BadTestimonyRoundKey; quote: string }>,
): {
  laid_in_rounds: BadTestimonyRoundKey[];
  laid_quotes: string[];
  laid_line_positions: number[];
  laid_sightings?: Array<{ round: BadTestimonyRoundKey; quote: string }>;
} {
  const laid_in_rounds = [...roundsArr];
  if (!laid_in_rounds.includes(addRound)) {
    laid_in_rounds.push(addRound);
    laid_in_rounds.sort((a, b) => (PHASE2_ROUND_ORDER[a] || 99) - (PHASE2_ROUND_ORDER[b] || 99));
  }
  const laid_quotes = [...quotesArr];
  const laid_line_positions = Array.isArray(posArr) ? [...posArr] : [];
  const normAdd = normalizeOverlapText(addQuote);
  const hasQuote = normAdd && laid_quotes.some(q => normalizeOverlapText(q) === normAdd);
  if (!hasQuote && addQuote) {
    laid_quotes.push(addQuote);
    laid_line_positions.push(addPos);
  }
  // Commit 9 F1 (`WALL-17819 #2`): if a pre-commit entry lacks stored `laid_sightings` and already
  // carries multiple quotes or multiple rounds, do NOT guess rounds when merging -- omit `laid_sightings`.
  const hasStoredPairs = Array.isArray(sightingsArr) && sightingsArr.length > 0;
  if (!hasStoredPairs && (quotesArr.length > 1 || roundsArr.length > 1)) {
    return { laid_in_rounds, laid_quotes, laid_line_positions };
  }
  const laid_sightings: Array<{ round: BadTestimonyRoundKey; quote: string }> = hasStoredPairs
    ? sightingsArr!.map(s => ({ round: s.round, quote: s.quote }))
    : quotesArr
        .map((q, i) => ({
          round: (roundsArr[i] || roundsArr[0] || addRound) as BadTestimonyRoundKey,
          quote: q,
        }))
        .filter(s => Boolean(s.quote));
  if (addQuote) {
    const hasPair = laid_sightings.some(
      s => s.round === addRound && normalizeOverlapText(s.quote) === normAdd,
    );
    if (!hasPair) laid_sightings.push({ round: addRound, quote: addQuote });
  }
  laid_sightings.sort((a, b) => (PHASE2_ROUND_ORDER[a.round] || 99) - (PHASE2_ROUND_ORDER[b.round] || 99));
  return { laid_in_rounds, laid_quotes, laid_line_positions, laid_sightings };
}

/** The link of a reader's entry: the one it named, else the one found by the place of the line. */
function boundOf(
  e: BadTestimonyEntry,
  rounds: Record<string, string | null | undefined>,
  checklist: CanonicalChecklist,
): { link_id: string | null; line_pos: number } {
  const found = resolveLinkIdForQuotedLine(e.side, e.round, e.quote, rounds, checklist);
  return { ...found, link_id: linkOf(e.side, e.round, e.link_said, found.link_id, checklist, rounds) };
}

/** Both readers' entries of one line carry one link: the same word, or the word of the one that gave it; where they differ, neither. */
function oneLinkForTwins(entries: BadTestimonyEntry[], others: BadTestimonyEntry[]): BadTestimonyEntry[] {
  return entries.map(e => {
    const twin = others.find(o => o.side === e.side && o.class === e.class && quotesContainEachOther(e.quote, o.quote));
    if (!twin || twin.link_said === e.link_said) return e;
    return { ...e, link_said: linkOfTwo(e.link_said, twin.link_said) ?? undefined };
  });
}

/**
 * Commit 9 (`WALL-17515 item (a)` / `WALL-17546`): returns true when an OPEN blind P1 GLM
 * entry already independently matches a blind Luna OPEN entry (same reading OR prior
 * Luna-solo `ENTRY_MISMATCH` in `existingLedger`) on `(side, non-null link_id, class)` or
 * strict quote containment, so neither reader's later P2 objection can take it off.
 */
function isEntryAlreadyDualSoloAgreed(
  entry: BadTestimonyEntry,
  lunaFirstReading: BadTestimonyEntry[],
  existingLedger: Phase2LedgerEntry[],
  afterRound: 2 | 3 | 4,
  rounds: Record<string, string | null | undefined>,
  checklist?: CanonicalChecklist | null,
): boolean {
  if (!isOpenCloseState(entry.status_at_close)) return false;
  const effectiveChecklist = resolveEffectiveCanonicalChecklist(rounds, checklist);
  const gBound = boundOf(entry, rounds, effectiveChecklist);
  const gLinkId = normCanonicalLinkId(gBound.link_id);

  for (const l of lunaFirstReading) {
    if (!isOpenCloseState(l.status_at_close)) continue;
    if (l.side !== entry.side || l.class !== entry.class) continue;
    if (quotesContainEachOther(entry.quote, l.quote)) return true;
    if (gLinkId) {
      const lBound = boundOf(l, rounds, effectiveChecklist);
      if (normCanonicalLinkId(lBound.link_id) === gLinkId) return true;
    }
  }

  const hasDr3 = Boolean(String(rounds.DR3 || '').trim());
  const chalDeclaredInDr1Mismatch = hasDeclaredChallengerChain(rounds);
  for (const ex of existingLedger) {
    if (!isEntryMismatchLedgerRow(ex)) continue;
    if (ex.side !== entry.side || ex.class !== entry.class) continue;
    if (!isPriorLunaSoloOpenMismatch(ex, entry.class)) continue;
    const exQuotes = [ex.quote, ...ex.laid_quotes, ...(ex.response_quote ? [ex.response_quote] : [])];
    if (entriesOverlapSameLine(entry.quote, exQuotes)) return true;
    if (gLinkId) {
      const effectiveExLinkId =
        afterRound >= 3 && hasDr3 && !chalDeclaredInDr1Mismatch && ex.side === 'CHALLENGER' && ex.entered_after_round <= 2 && !ex.bound_from_dr3
          ? resolveChallengerLinkFromDr3(ex, rounds, effectiveChecklist)
          : ex.link_id;
      if (normCanonicalLinkId(effectiveExLinkId) === gLinkId) return true;
    }
  }

  return false;
}

/**
 * Draft 11 Part Three #2, #3, #5, #12 + WALL-17047/17049/17053 + Commit 9 (`WALL-17515 item (a)` / `WALL-17546`):
 * merges GLM standing entries and Luna first-reading entries into the persistent Phase II ledger
 * without rebuilding or double-entering.
 * An open admin entry stands when Luna independently matched it in P1 OR when Luna reviewed it in P2
 * without raising an objection (`backupReview.ok && shown && !flagged`).
 * When `DUAL_READER_CROSS_ROUND_AGREEMENT_ENABLED` is ON: two readers who each independently find
 * the same step alone (same `side`, same non-null canonical `link_id`, same `class`) have agreed
 * whichever round each quoted it from (same reading OR across readings via prior `ENTRY_MISMATCH`),
 * and neither reader's later objection or send-back withdrawal takes it off.
 */
export function matchDualReaderEntries(
  glmEntries: BadTestimonyEntry[],
  lunaEntries: BadTestimonyEntry[],
  existingLedger: Phase2LedgerEntry[],
  afterRound: 2 | 3 | 4,
  rounds: Record<string, string | null | undefined>,
  checklist?: CanonicalChecklist | null,
  backupReview?: Phase2BackupReviewResult | null,
  backupObjectedLines?: ReadonlyArray<{ side: BadTestimonySide; quote: string }> | null,
  glmBlindEntries?: BadTestimonyEntry[] | null,
): Phase2LedgerEntry[] {
  const glmStanding = oneLinkForTwins(glmEntries, lunaEntries);
  const lunaFirstReading = oneLinkForTwins(lunaEntries, glmEntries);
  const glmBlindStep1 = glmBlindEntries ? oneLinkForTwins(glmBlindEntries, lunaEntries) : glmBlindEntries;
  const dualStepMatchEnabled = dualReaderCrossRoundAgreementEnabled();
  const effectiveChecklist = resolveEffectiveCanonicalChecklist(rounds, checklist);
  const ledger: Phase2LedgerEntry[] = existingLedger.map(e => ({
    ...e,
    laid_in_rounds: [...e.laid_in_rounds],
    laid_quotes: [...e.laid_quotes],
    ...(Array.isArray(e.laid_line_positions) ? { laid_line_positions: [...e.laid_line_positions] } : {}),
    ...(Array.isArray(e.laid_sightings) ? { laid_sightings: e.laid_sightings.map(s => ({ ...s })) } : {}),
  }));

  // Item 1 (`WALL-16899` / Part Three #12) + `A5`:
  // - Case B (no declared [DR1] chain): after Round 3 unconditionally re-bind Round 2 Challenger entries via DR3.
  // - Case A ([DR1] declares a chain): [DR1] C1..Ck are canonical; NEVER overwrite a non-null DR1 link_id,
  //   only bind still-null Round 1/2 entries (e.g. unheaded DR2 prose) via DR3 if matched.
  const hasDr3 = Boolean(String(rounds.DR3 || '').trim());
  const chalDeclaredInDr1AtMerge = hasDeclaredChallengerChain(rounds);
  if (afterRound >= 3 && hasDr3) {
    for (const e of ledger) {
      if (e.side === 'CHALLENGER' && e.entered_after_round <= 2 && !e.bound_from_dr3) {
        if (!chalDeclaredInDr1AtMerge) {
          const reboundId = resolveChallengerLinkFromDr3(e, rounds, effectiveChecklist);
          e.link_id = reboundId ?? null;
          e.bound_from_dr3 = true;
        } else if (!e.link_id) {
          const boundId = resolveChallengerLinkFromDr3(e, rounds, effectiveChecklist);
          if (boundId) {
            e.link_id = boundId;
            e.bound_from_dr3 = true;
          }
        }
      }
    }
  }

  let nextNum = ledger.reduce((mx, e) => Math.max(mx, e.num), 0) + 1;
  const priorLedgerCount = ledger.length;
  const matchedLunaIdxs = new Set<number>();

  const isEntryMismatchRow = (ex: Phase2LedgerEntry): boolean => isEntryMismatchLedgerRow(ex);

  // Part Three #3 + Items 10 & 11 (`WALL-16899`):
  // - Never double-enter an already-listed entry (excluding never-entered ENTRY_MISMATCH rows so
  //   dual agreement in a later round CAN enter them cleanly, and excluding CORRECTED_BY_SIDE rows
  //   so re-laying a previously self-corrected faulty line enters cleanly).
  // - CLASS 4 dedup is strictly quote-overlap against listed `quote`, `laid_quotes`, or
  //   `response_quote` (never `reason` overlap or link-wide WITHDRAWN/NARROWED suppression).
  const isAlreadyEntered = (
    side: BadTestimonySide,
    round: BadTestimonyRoundKey,
    quote: string,
    readAsOpen: boolean,
    chargeClass?: BadTestimonyClass,
  ): boolean =>
    ledger.some(ex => {
      if (ex.side !== side || isEntryMismatchRow(ex)) return false;
      // WALL-20889 A: a line cleared of one class is NOT cleared of another class (W4 20830 B).
      // Re-charging the same line in the SAME class stays closed (WALL-20889 A 3).
      if ((isDefenderClearedByBoth(ex) || isChallengerClearedByBoth(ex)) && chargeClass && ex.class !== chargeClass) {
        return false;
      }
      // The readers read every round again at each reading: a line the side corrected itself is
      // open to entry again only where the side laid it in a round AFTER that reading. A reading that
      // calls it corrected adds nothing: debaters restate their withdrawals, words and all, each round.
      if (ex.status === 'CORRECTED_BY_SIDE') {
        const nq = normalizeOverlapText(quote);
        const laidLater =
          (PHASE2_ROUND_ORDER[round] || 0) > ex.entered_after_round ||
          SIDE_ROUNDS[side].some(rk => {
            const ord = PHASE2_ROUND_ORDER[rk] || 99;
            return (
              ord > ex.entered_after_round &&
              ord <= afterRound &&
              Boolean(nq) &&
              normalizeOverlapText(String(rounds[rk] || '')).includes(nq)
            );
          });
        if (laidLater && readAsOpen) return false;
      }
      const existingQuotes = [
        ex.quote,
        ...ex.laid_quotes,
        ...(ex.response_quote ? [ex.response_quote] : []),
      ];
      return entriesOverlapSameLine(quote, existingQuotes);
    });

  // Item 12 (`WALL-16899`): include `response_quote` in mismatch lookup and allow upgrading an
  // existing ENTRY_MISMATCH row in place when dual agreement or self-correction arrives later.
  const findExistingMismatch = (side: BadTestimonySide, quote: string): Phase2LedgerEntry | undefined =>
    ledger.find(
      ex =>
        ex.side === side &&
        isEntryMismatchRow(ex) &&
        entriesOverlapSameLine(quote, [
          ex.quote,
          ...ex.laid_quotes,
          ...(ex.response_quote ? [ex.response_quote] : []),
        ]),
    );

  const findExistingMismatchByStep = (
    side: BadTestimonySide,
    linkId: string | null,
    cls: BadTestimonyClass,
    soloOwner?: 'LUNA_SOLO' | 'GLM_SOLO',
  ): Phase2LedgerEntry | undefined => {
    const normLink = normCanonicalLinkId(linkId);
    if (!normLink) return undefined;
    for (let idx = 0; idx < priorLedgerCount; idx++) {
      const ex = ledger[idx];
      if (!isEntryMismatchRow(ex)) continue;
      if (ex.side !== side || ex.class !== cls) continue;
      if (normCanonicalLinkId(ex.link_id) !== normLink) continue;
      if (soloOwner === 'LUNA_SOLO' && !isPriorLunaSoloOpenMismatch(ex, cls)) continue;
      if (soloOwner === 'GLM_SOLO' && !isPriorGlmSoloOpenMismatch(ex, cls)) continue;
      return ex;
    }
    return undefined;
  };

  const findPriorMismatchByQuote = (side: BadTestimonySide, quote: string): Phase2LedgerEntry | undefined => {
    for (let idx = 0; idx < priorLedgerCount; idx++) {
      const ex = ledger[idx];
      if (
        ex.side === side &&
        isEntryMismatchRow(ex) &&
        entriesOverlapSameLine(quote, [
          ex.quote,
          ...ex.laid_quotes,
          ...(ex.response_quote ? [ex.response_quote] : []),
        ])
      ) {
        return ex;
      }
    }
    return undefined;
  };

  const hasExistingMismatch = (side: BadTestimonySide, quote: string): boolean =>
    Boolean(findExistingMismatch(side, quote));

  // Commit 9 (`WALL-17515 item (a)` / `WALL-17546`) + Commit 9 F1 (`WALL-17681`):
  // - When switch is ON, protect any blind P1 GLM OPEN entry that already independently matched Luna
  //   (in P1 or prior Luna-solo mismatch) from being removed by Luna's P2 objection / GLM's P3 WITHDRAW.
  // - F1 (`WALL-17681`): when GLM in P3 marks that entry `CURED` with a VERIFIED later-line curing quote
  //   (that side's own line, laid later than the charged line and not the charged line itself), KEEP the
  //   `CURED` so it enters `CORRECTED_BY_SIDE` (count 0) instead of discarding the side's own correction!
  //   A P3 `WITHDRAW` or an unverified/self-identical/earlier `CURED` still takes nothing off.
  let effectiveGlmStanding: BadTestimonyEntry[] = glmStanding;
  const verifiedDualCuredEntries = new Set<BadTestimonyEntry>();
  if (dualStepMatchEnabled && Array.isArray(glmBlindStep1) && glmBlindStep1.length > 0) {
    effectiveGlmStanding = [...glmStanding];
    const curedConsumedLunaIdxs = new Set<number>();
    const blindHandledByVerifiedCure = new Set<number>();

    // Commit 9 F2 (WALL-17757): a verified cure must stand strictly later than EVERY open line of
    // the same step listed by the second reader (Luna); if that side laid the step again after the
    // cure, the entry stays OPEN (count 1) instead of CORRECTED_BY_SIDE (count 0).
    const isStepLaidAgainAfterCure = (c: BadTestimonyEntry): boolean => {
      const cBound = boundOf(c, rounds, effectiveChecklist);
      const cLinkId = normCanonicalLinkId(cBound.link_id);
      return lunaFirstReading.some(l => {
        if (l.side !== c.side || l.class !== c.class || !isOpenCloseState(l.status_at_close)) {
          return false;
        }
        let sameStep = quotesContainEachOther(c.quote, l.quote);
        if (!sameStep && cLinkId) {
          const lBound = boundOf(l, rounds, effectiveChecklist);
          sameStep = normCanonicalLinkId(lBound.link_id) === cLinkId;
        }
        if (!sameStep) return false;
        return !isValidVerifiedCuringQuote(l.side, l.round, l.quote, c.curing_quote, rounds, afterRound);
      });
    };

    // Pass 1: identify P3 CURED entries with verified later-line curing quotes and reserve their Luna twins
    // so a separate withdrawn blind entry on the same link does not steal the cured entry's Luna match.
    for (let bi = 0; bi < glmBlindStep1.length; bi++) {
      const b = glmBlindStep1[bi];
      if (!isOpenCloseState(b.status_at_close)) continue;
      if (!isEntryAlreadyDualSoloAgreed(b, lunaFirstReading, ledger, afterRound, rounds, effectiveChecklist)) {
        continue;
      }
      const bStep1Idx = typeof b.step1_idx === 'number' ? b.step1_idx : null;
      if (bStep1Idx === null) continue;
      const curedRev = effectiveGlmStanding.find(
        e => e.orig_step1_idx === bStep1Idx && !isOpenCloseState(e.status_at_close),
      );
      if (
        curedRev &&
        isValidVerifiedCuringQuote(
          curedRev.side,
          curedRev.round,
          curedRev.quote,
          curedRev.curing_quote,
          rounds,
          afterRound,
        ) &&
        !isStepLaidAgainAfterCure(curedRev)
      ) {
        verifiedDualCuredEntries.add(curedRev);
        blindHandledByVerifiedCure.add(bi);
        const exactLunaIdx = lunaFirstReading.findIndex(
          (l, idx) =>
            !curedConsumedLunaIdxs.has(idx) &&
            l.side === curedRev.side &&
            l.class === curedRev.class &&
            isOpenCloseState(l.status_at_close) &&
            quotesContainEachOther(curedRev.quote, l.quote),
        );
        if (exactLunaIdx >= 0) {
          curedConsumedLunaIdxs.add(exactLunaIdx);
        } else {
          const cBound = boundOf(curedRev, rounds, effectiveChecklist);
          const cLinkId = normCanonicalLinkId(cBound.link_id);
          if (cLinkId) {
            const stepLunaIdx = lunaFirstReading.findIndex((l, idx) => {
              if (curedConsumedLunaIdxs.has(idx)) return false;
              if (l.side !== curedRev.side || l.class !== curedRev.class || !isOpenCloseState(l.status_at_close)) return false;
              const lBound = boundOf(l, rounds, effectiveChecklist);
              return normCanonicalLinkId(lBound.link_id) === cLinkId;
            });
            if (stepLunaIdx >= 0) curedConsumedLunaIdxs.add(stepLunaIdx);
          }
        }
      }
    }

    // Pass 2: restore any remaining dual-solo-agreed blind P1 entries that P3 withdrew or gave an invalid CURED.
    const remainingLunaForRestore = lunaFirstReading.filter((_, idx) => !curedConsumedLunaIdxs.has(idx));
    for (let bi = 0; bi < glmBlindStep1.length; bi++) {
      if (blindHandledByVerifiedCure.has(bi)) continue;
      const b = glmBlindStep1[bi];
      if (!isOpenCloseState(b.status_at_close)) continue;
      if (!isEntryAlreadyDualSoloAgreed(b, remainingLunaForRestore, ledger, afterRound, rounds, effectiveChecklist)) {
        continue;
      }
      const bBound = boundOf(b, rounds, effectiveChecklist);
      const bLinkId = normCanonicalLinkId(bBound.link_id);
      const bStep1Idx = typeof b.step1_idx === 'number' ? b.step1_idx : null;
      if (bStep1Idx !== null) {
        effectiveGlmStanding = effectiveGlmStanding.filter(
          e => !(e.orig_step1_idx === bStep1Idx && !isOpenCloseState(e.status_at_close)),
        );
      }
      const alreadyKeptOpen = effectiveGlmStanding.some(e => {
        if (!isOpenCloseState(e.status_at_close)) return false;
        if (e.side !== b.side || e.class !== b.class) return false;
        if (bStep1Idx !== null && e.orig_step1_idx === bStep1Idx) return true;
        if (quotesContainEachOther(e.quote, b.quote)) return true;
        if (bLinkId) {
          const eBound = boundOf(e, rounds, effectiveChecklist);
          if (normCanonicalLinkId(eBound.link_id) === bLinkId) return true;
        }
        return false;
      });
      if (!alreadyKeptOpen) {
        if (bStep1Idx !== null) {
          effectiveGlmStanding = effectiveGlmStanding.filter(e => e.orig_step1_idx !== bStep1Idx);
        }
        effectiveGlmStanding.push({
          ...b,
          ...(bStep1Idx !== null ? { orig_step1_idx: bStep1Idx } : {}),
        });
      }
    }
  }

  // Pre-compute Luna link bindings and reserve exact-quote matches when Commit 9 switch is ON
  // so a cross-quote/cross-round step match never steals a Luna entry with an exact-quote twin.
  const lunaBounds = dualStepMatchEnabled
    ? lunaFirstReading.map(l => boundOf(l, rounds, effectiveChecklist))
    : [];
  const exactQuoteReservedLunaIdxs = new Set<number>();
  if (dualStepMatchEnabled) {
    for (const g of effectiveGlmStanding) {
      const isVerifiedDualCured = verifiedDualCuredEntries.has(g);
      if (!isOpenCloseState(g.status_at_close) && !isVerifiedDualCured) continue;
      if (isAlreadyEntered(g.side, g.round, g.quote, isOpenCloseState(g.status_at_close), g.class)) continue;
      const exactIdx = lunaFirstReading.findIndex(
        (l, idx) =>
          !exactQuoteReservedLunaIdxs.has(idx) &&
          l.side === g.side &&
          l.class === g.class &&
          isOpenCloseState(l.status_at_close) &&
          quotesContainEachOther(g.quote, l.quote),
      );
      if (exactIdx >= 0) exactQuoteReservedLunaIdxs.add(exactIdx);
    }
  }

  for (const g of effectiveGlmStanding) {
    const bound = boundOf(g, rounds, effectiveChecklist);
    const gLinkId = normCanonicalLinkId(bound.link_id);
    if (isAlreadyEntered(g.side, g.round, g.quote, isOpenCloseState(g.status_at_close), g.class)) continue;

    // Self-corrected before entry (`Part Three #2` + Item 9 + Commit 9 F1 `WALL-17681`):
    if (!isOpenCloseState(g.status_at_close)) {
      if (dualStepMatchEnabled && verifiedDualCuredEntries.has(g)) {
        // Consume the matching blind Luna OPEN sighting (exact quote first, then same step)
        // so the verified side-correction enters cleanly as CORRECTED_BY_SIDE (count 0) with 0 spurious DISPUTED rows.
        let curedLunaIdx = lunaFirstReading.findIndex(
          (l, idx) =>
            !matchedLunaIdxs.has(idx) &&
            l.side === g.side &&
            l.class === g.class &&
            isOpenCloseState(l.status_at_close) &&
            quotesContainEachOther(g.quote, l.quote),
        );
        if (curedLunaIdx < 0 && gLinkId) {
          curedLunaIdx = lunaFirstReading.findIndex(
            (l, idx) =>
              !matchedLunaIdxs.has(idx) &&
              !exactQuoteReservedLunaIdxs.has(idx) &&
              l.side === g.side &&
              l.class === g.class &&
              isOpenCloseState(l.status_at_close) &&
              normCanonicalLinkId(lunaBounds[idx]?.link_id) === gLinkId,
          );
        }
        const curedLuna = curedLunaIdx >= 0 ? lunaFirstReading[curedLunaIdx] : null;
        const curedLunaBound = curedLunaIdx >= 0 ? lunaBounds[curedLunaIdx] : null;
        if (curedLunaIdx >= 0) matchedLunaIdxs.add(curedLunaIdx);

        const existingMismatchForVerifiedCure =
          findExistingMismatch(g.side, g.quote) ??
          (curedLuna ? findExistingMismatch(curedLuna.side, curedLuna.quote) : undefined) ??
          (gLinkId ? findExistingMismatchByStep(g.side, gLinkId, g.class, 'LUNA_SOLO') : undefined);
        const curedLaid = curedLuna
          ? mergeLaidSightings(
              [g.round],
              [g.quote],
              [bound.line_pos],
              curedLuna.round,
              curedLuna.quote,
              curedLunaBound?.line_pos ?? 0,
            )
          : {
              laid_in_rounds: [g.round],
              laid_quotes: [g.quote],
              laid_line_positions: [bound.line_pos],
              laid_sightings: [{ round: g.round, quote: g.quote }],
            };

        if (existingMismatchForVerifiedCure) {
          const mergedPrior = mergeLaidSightings(
            existingMismatchForVerifiedCure.laid_in_rounds,
            existingMismatchForVerifiedCure.laid_quotes,
            existingMismatchForVerifiedCure.laid_line_positions,
            g.round,
            g.quote,
            bound.line_pos,
            existingMismatchForVerifiedCure.laid_sightings,
          );
          existingMismatchForVerifiedCure.status = 'CORRECTED_BY_SIDE';
          existingMismatchForVerifiedCure.dispute_kind = null;
          existingMismatchForVerifiedCure.dispute_note = null;
          existingMismatchForVerifiedCure.count = 0;
          existingMismatchForVerifiedCure.response_quote = g.curing_quote;
          existingMismatchForVerifiedCure.link_id = bound.link_id;
          existingMismatchForVerifiedCure.laid_in_rounds = mergedPrior.laid_in_rounds;
          existingMismatchForVerifiedCure.laid_quotes = mergedPrior.laid_quotes;
          existingMismatchForVerifiedCure.laid_line_positions = mergedPrior.laid_line_positions;
          existingMismatchForVerifiedCure.laid_sightings = mergedPrior.laid_sightings;
          if (g.side === 'CHALLENGER' && afterRound >= 3 && hasDr3) {
            existingMismatchForVerifiedCure.bound_from_dr3 = true;
          }
          continue;
        }
        ledger.push({
          num: nextNum++,
          side: g.side,
          round: g.round,
          entered_after_round: afterRound,
          line_pos_in_round: bound.line_pos,
          link_id: bound.link_id,
          ...(g.side === 'CHALLENGER' && afterRound >= 3 && hasDr3 ? { bound_from_dr3: true } : {}),
          quote: g.quote,
          class: g.class,
          card: g.card,
          status: 'CORRECTED_BY_SIDE',
          dispute_kind: null,
          count: 0,
          laid_in_rounds: curedLaid.laid_in_rounds,
          laid_quotes: curedLaid.laid_quotes,
          laid_line_positions: curedLaid.laid_line_positions,
          laid_sightings: curedLaid.laid_sightings,
          response_quote: g.curing_quote,
        });
        continue;
      }

      const lunaOpenConflictIdx = lunaFirstReading.findIndex(
        (l, idx) =>
          !matchedLunaIdxs.has(idx) &&
          l.side === g.side &&
          isOpenCloseState(l.status_at_close) &&
          quotesContainEachOther(g.quote, l.quote),
      );
      if (lunaOpenConflictIdx >= 0) {
        matchedLunaIdxs.add(lunaOpenConflictIdx);
        const conflictLuna = lunaFirstReading[lunaOpenConflictIdx];
        if (!hasExistingMismatch(g.side, g.quote) && !hasExistingMismatch(g.side, conflictLuna.quote)) {
          ledger.push({
            num: nextNum++,
            side: g.side,
            round: g.round,
            entered_after_round: afterRound,
            line_pos_in_round: bound.line_pos,
            link_id: bound.link_id,
            ...(g.side === 'CHALLENGER' && afterRound >= 3 && hasDr3 ? { bound_from_dr3: true } : {}),
            quote: g.quote,
            class: g.class,
            card: g.card,
            status: 'DISPUTED',
            dispute_kind: 'ENTRY_MISMATCH',
            count: 0,
            laid_in_rounds: [g.round],
            laid_quotes: [g.quote],
            laid_line_positions: [bound.line_pos],
            dispute_note: 'GLM 5.3 marked CURED; Luna 6 marked OPEN on the same line.',
            glm_reading: `CURED (${g.class}): ${g.card?.establishment || g.reason}${g.curing_quote ? ` [curing: "${g.curing_quote}"]` : ''}`,
            luna_reading: `OPEN (${conflictLuna.class}): ${conflictLuna.card?.establishment || conflictLuna.reason}`,
          });
        }
        continue;
      }
      const existingMismatchForCured = findExistingMismatch(g.side, g.quote);
      if (existingMismatchForCured) {
        existingMismatchForCured.status = 'CORRECTED_BY_SIDE';
        existingMismatchForCured.dispute_kind = null;
        existingMismatchForCured.dispute_note = null;
        existingMismatchForCured.count = 0;
        existingMismatchForCured.response_quote = g.curing_quote;
        existingMismatchForCured.link_id = bound.link_id;
        if (g.side === 'CHALLENGER' && afterRound >= 3 && hasDr3) {
          existingMismatchForCured.bound_from_dr3 = true;
        }
        continue;
      }
      ledger.push({
        num: nextNum++,
        side: g.side,
        round: g.round,
        entered_after_round: afterRound,
        line_pos_in_round: bound.line_pos,
        link_id: bound.link_id,
        ...(g.side === 'CHALLENGER' && afterRound >= 3 && hasDr3 ? { bound_from_dr3: true } : {}),
        quote: g.quote,
        class: g.class,
        card: g.card,
        status: 'CORRECTED_BY_SIDE',
        dispute_kind: null,
        count: 0,
        laid_in_rounds: [g.round],
        laid_quotes: [g.quote],
        laid_line_positions: [bound.line_pos],
        response_quote: g.curing_quote,
      });
      continue;
    }

    // Item 9 (`WALL-16899` / Part Three #2): strict containment FIRST between GLM and Luna.
    let lunaMatchIdx = lunaFirstReading.findIndex(
      (l, idx) =>
        !matchedLunaIdxs.has(idx) &&
        l.side === g.side &&
        l.class === g.class &&
        isOpenCloseState(l.status_at_close) &&
        quotesContainEachOther(g.quote, l.quote),
    );

    // Commit 9 (`WALL-17515 item (a)` / `WALL-17546`): same-reading dual-solo match on
    // `(side, non-null link_id, class)` regardless of which round/line each reader quoted.
    if (lunaMatchIdx < 0 && dualStepMatchEnabled && gLinkId) {
      lunaMatchIdx = lunaFirstReading.findIndex(
        (l, idx) =>
          !matchedLunaIdxs.has(idx) &&
          !exactQuoteReservedLunaIdxs.has(idx) &&
          l.side === g.side &&
          l.class === g.class &&
          isOpenCloseState(l.status_at_close) &&
          normCanonicalLinkId(lunaBounds[idx]?.link_id) === gLinkId,
      );
    }

    const matchedLuna = lunaMatchIdx >= 0 ? lunaFirstReading[lunaMatchIdx] : null;
    const matchedLunaBound = lunaMatchIdx >= 0 && dualStepMatchEnabled ? lunaBounds[lunaMatchIdx] : null;
    if (lunaMatchIdx >= 0) matchedLunaIdxs.add(lunaMatchIdx);

    // Commit 9: cross-round match against a prior Luna-solo OPEN `ENTRY_MISMATCH` in `ledger`
    // on same quote OR same `(side, non-null link_id, class)`.
    let priorLunaSoloMismatch: Phase2LedgerEntry | undefined;
    if (!matchedLuna && dualStepMatchEnabled) {
      const sameQuotePrior = findPriorMismatchByQuote(g.side, g.quote);
      if (sameQuotePrior && sameQuotePrior.class === g.class && isPriorLunaSoloOpenMismatch(sameQuotePrior, g.class)) {
        priorLunaSoloMismatch = sameQuotePrior;
      } else if (gLinkId) {
        priorLunaSoloMismatch = findExistingMismatchByStep(g.side, gLinkId, g.class, 'LUNA_SOLO');
      }
    }

    if (priorLunaSoloMismatch) {
      const glmReadText = `${g.status_at_close} (${g.class}): ${g.card?.establishment || g.reason}`;
      const isNotShown = afterRound === 4;
      const mergedLaid = mergeLaidSightings(
        priorLunaSoloMismatch.laid_in_rounds,
        priorLunaSoloMismatch.laid_quotes,
        priorLunaSoloMismatch.laid_line_positions,
        g.round,
        g.quote,
        bound.line_pos,
        priorLunaSoloMismatch.laid_sightings,
      );
      priorLunaSoloMismatch.entered_after_round = afterRound;
      if (gLinkId && !priorLunaSoloMismatch.link_id) {
        priorLunaSoloMismatch.link_id = bound.link_id;
      }
      if (g.side === 'CHALLENGER' && afterRound >= 3 && hasDr3) {
        priorLunaSoloMismatch.bound_from_dr3 = true;
      }
      priorLunaSoloMismatch.status = isNotShown ? 'NOT_SHOWN' : 'OPEN';
      priorLunaSoloMismatch.dispute_kind = null;
      priorLunaSoloMismatch.dispute_note = null;
      priorLunaSoloMismatch.glm_reading = glmReadText;
      if (g.layers) priorLunaSoloMismatch.glm_layers = g.layers;
      delete priorLunaSoloMismatch.stood_without_objection;
      if (g.quote_set_by_code_note && !priorLunaSoloMismatch.quote_set_by_code_note) {
        priorLunaSoloMismatch.quote_set_by_code_note = g.quote_set_by_code_note;
      }
      priorLunaSoloMismatch.count = isNotShown ? 0 : 1;
      priorLunaSoloMismatch.laid_in_rounds = mergedLaid.laid_in_rounds;
      priorLunaSoloMismatch.laid_quotes = mergedLaid.laid_quotes;
      priorLunaSoloMismatch.laid_line_positions = mergedLaid.laid_line_positions;
      priorLunaSoloMismatch.laid_sightings = mergedLaid.laid_sightings;
      continue;
    }

    // D2 (`#5291` Trap #3): if Luna DID read the same line under a different class/state, preserve
    // Luna's exact reading verbatim (and treat it as a disagreement, not no-objection).
    const lunaDiffIdx = matchedLuna
      ? -1
      : lunaFirstReading.findIndex(
          (l, idx) =>
            !matchedLunaIdxs.has(idx) &&
            l.side === g.side &&
            quotesContainEachOther(g.quote, l.quote),
        );
    const diffLuna = lunaDiffIdx >= 0 ? lunaFirstReading[lunaDiffIdx] : null;
    if (lunaDiffIdx >= 0) matchedLunaIdxs.add(lunaDiffIdx);

    // WALL-17047 / WALL-17049 / WALL-17053 #5: admin's open entry stands unless Luna, shown it in P2,
    // flags/objects to it (even if Luna's earlier blind P1 had it as CURED or different class, since P2
    // provides FLAG_CLASS_OR_CURE for objecting to class/cure).
    // Preserve explicit `orig_step1_idx: null` (e.g. P3-accepted missed_class1_candidates) as null.
    const gIdx: number | null =
      g.orig_step1_idx !== undefined
        ? typeof g.orig_step1_idx === 'number'
          ? g.orig_step1_idx
          : null
        : typeof g.step1_idx === 'number'
          ? g.step1_idx
          : null;
    const existingMismatch =
      findExistingMismatch(g.side, g.quote) ??
      (dualStepMatchEnabled && matchedLuna ? findExistingMismatch(matchedLuna.side, matchedLuna.quote) : undefined) ??
      (dualStepMatchEnabled && matchedLuna && gLinkId
        ? findExistingMismatchByStep(g.side, gLinkId, g.class)
        : undefined);
    const backupObjectedNow = Boolean(
      PHASE2_ADMIN_STANDS_ENABLED &&
        g.class === 'CLASS 3' &&
        backupReview?.ok &&
        typeof gIdx === 'number' &&
        backupReview.shownStep1Idxs.has(gIdx) &&
        backupReview.flaggedStep1Idxs.has(gIdx),
    );
    const priorBackupObjected = Boolean(
      PHASE2_ADMIN_STANDS_ENABLED &&
        g.class === 'CLASS 3' &&
        Array.isArray(backupObjectedLines) &&
        backupObjectedLines.some(w => w.side === g.side && entriesOverlapSameLine(g.quote, [w.quote])),
    );
    // Words of the record alone, no count: what the second reader did when it was shown this circular line.
    const shownCircularNote =
      secondShownItEnabled() && g.class === 'CLASS 1' && !diffLuna && backupReview?.ok && typeof gIdx === 'number' && backupReview.shownStep1Idxs.has(gIdx)
        ? backupReview.flaggedStep1Idxs.has(gIdx) ? SECOND_OBJECTED : SECOND_LET_IT_STAND
        : null;
    const adminStandsByNoObjection = Boolean(
      PHASE2_ADMIN_STANDS_ENABLED &&
        g.class === 'CLASS 3' &&
        !matchedLuna &&
        !existingMismatch?.backup_objected &&
        !priorBackupObjected &&
        backupReview?.ok &&
        typeof gIdx === 'number' &&
        backupReview.shownStep1Idxs.has(gIdx) &&
        !backupReview.flaggedStep1Idxs.has(gIdx),
    );

    if (matchedLuna || adminStandsByNoObjection) {
      const glmReadText = `${g.status_at_close} (${g.class}): ${g.card?.establishment || g.reason}`;
      const lunaReadText = matchedLuna
        ? `${matchedLuna.status_at_close} (${matchedLuna.class}): ${matchedLuna.card?.establishment || matchedLuna.reason}`
        : 'REVIEWED IN P2: NO OBJECTION';
      const quoteSetNote = g.quote_set_by_code_note || matchedLuna?.quote_set_by_code_note || null;
      const isNotShown = afterRound === 4;
      const dualLaid =
        dualStepMatchEnabled && matchedLuna
          ? mergeLaidSightings(
              [g.round],
              [g.quote],
              [bound.line_pos],
              matchedLuna.round,
              matchedLuna.quote,
              matchedLunaBound?.line_pos ?? bound.line_pos,
            )
          : {
              laid_in_rounds: [g.round],
              laid_quotes: [g.quote],
              laid_line_positions: [bound.line_pos],
              laid_sightings: [{ round: g.round, quote: g.quote }],
            };
      if (existingMismatch) {
        // Item 12: upgrade existing ENTRY_MISMATCH in place instead of spawning a duplicate row
        existingMismatch.round = g.round;
        existingMismatch.entered_after_round = afterRound;
        existingMismatch.line_pos_in_round = bound.line_pos;
        existingMismatch.link_id = bound.link_id;
        if (g.side === 'CHALLENGER' && afterRound >= 3 && hasDr3) {
          existingMismatch.bound_from_dr3 = true;
        }
        existingMismatch.quote = g.quote;
        existingMismatch.class = g.class;
        existingMismatch.card = g.card;
        existingMismatch.status = isNotShown ? 'NOT_SHOWN' : 'OPEN';
        existingMismatch.dispute_kind = null;
        existingMismatch.dispute_note = null;
        existingMismatch.glm_reading = glmReadText;
        existingMismatch.luna_reading = lunaReadText;
        if (g.layers) existingMismatch.glm_layers = g.layers;
        if (matchedLuna?.layers) existingMismatch.luna_layers = matchedLuna.layers;
        if (adminStandsByNoObjection) {
          existingMismatch.stood_without_objection = true;
        } else {
          delete existingMismatch.stood_without_objection;
        }
        if (backupObjectedNow) {
          existingMismatch.backup_objected = true;
        }
        if (quoteSetNote) {
          existingMismatch.quote_set_by_code_note = quoteSetNote;
        }
        existingMismatch.count = isNotShown ? 0 : 1;
        existingMismatch.laid_in_rounds = dualLaid.laid_in_rounds;
        existingMismatch.laid_quotes = dualLaid.laid_quotes;
        existingMismatch.laid_line_positions = dualLaid.laid_line_positions;
        existingMismatch.laid_sightings = dualLaid.laid_sightings;
      } else {
        ledger.push({
          num: nextNum++,
          side: g.side,
          round: g.round,
          entered_after_round: afterRound,
          line_pos_in_round: bound.line_pos,
          link_id: bound.link_id,
          ...(g.side === 'CHALLENGER' && afterRound >= 3 && hasDr3 ? { bound_from_dr3: true } : {}),
          quote: g.quote,
          class: g.class,
          card: g.card,
          status: isNotShown ? 'NOT_SHOWN' : 'OPEN',
          dispute_kind: null,
          glm_reading: glmReadText,
          luna_reading: lunaReadText,
          ...(g.layers ? { glm_layers: g.layers } : {}),
          ...(matchedLuna?.layers ? { luna_layers: matchedLuna.layers } : {}),
          ...(adminStandsByNoObjection ? { stood_without_objection: true } : {}),
          ...(backupObjectedNow ? { backup_objected: true } : {}),
          ...(quoteSetNote ? { quote_set_by_code_note: quoteSetNote } : {}),
          count: isNotShown ? 0 : 1,
          laid_in_rounds: dualLaid.laid_in_rounds,
          laid_quotes: dualLaid.laid_quotes,
          laid_line_positions: dualLaid.laid_line_positions,
          laid_sightings: dualLaid.laid_sightings,
        });
      }
    } else if (existingMismatch) {
      if (backupObjectedNow) {
        existingMismatch.backup_objected = true;
      }
      if (shownCircularNote && existingMismatch.status === 'DISPUTED' && existingMismatch.dispute_kind === 'ENTRY_MISMATCH' && existingMismatch.luna_reading === 'NOT ENTERED') {
        existingMismatch.dispute_note = shownCircularNote;
      }
    } else {
      ledger.push({
        num: nextNum++,
        side: g.side,
        round: g.round,
        entered_after_round: afterRound,
        line_pos_in_round: bound.line_pos,
        link_id: bound.link_id,
        ...(g.side === 'CHALLENGER' && afterRound >= 3 && hasDr3 ? { bound_from_dr3: true } : {}),
        quote: g.quote,
        class: g.class,
        card: g.card,
        status: 'DISPUTED',
        dispute_kind: 'ENTRY_MISMATCH',
        count: 0,
        laid_in_rounds: [g.round],
        laid_quotes: [g.quote],
        laid_line_positions: [bound.line_pos],
        dispute_note: diffLuna
          ? `GLM 5.3 found ${g.class} (${g.status_at_close}); Luna 6 found ${diffLuna.class} (${diffLuna.status_at_close}) on same line.`
          : shownCircularNote ?? 'GLM 5.3 found entry; Luna 6 did not match same side/line/class.',
        glm_reading: `${g.status_at_close} (${g.class}): ${g.card?.establishment || g.reason}`,
        luna_reading: diffLuna
          ? `${diffLuna.status_at_close} (${diffLuna.class}): ${diffLuna.card?.establishment || diffLuna.reason}`
          : 'NOT ENTERED',
        ...(g.layers ? { glm_layers: g.layers } : {}),
        ...(diffLuna?.layers ? { luna_layers: diffLuna.layers } : {}),
        ...(backupObjectedNow ? { backup_objected: true } : {}),
        ...(g.quote_set_by_code_note ? { quote_set_by_code_note: g.quote_set_by_code_note } : {}),
      });
    }
  }

  for (let i = 0; i < lunaFirstReading.length; i++) {
    if (matchedLunaIdxs.has(i)) continue;
    const l = lunaFirstReading[i];
    if (!isOpenCloseState(l.status_at_close)) continue;
    const bound = dualStepMatchEnabled
      ? lunaBounds[i]
      : boundOf(l, rounds, effectiveChecklist);
    const lLinkId = normCanonicalLinkId(bound.link_id);
    if (isAlreadyEntered(l.side, l.round, l.quote, true, l.class)) continue;

    // Commit 9 (`WALL-17515 item (a)` / `WALL-17546`): cross-round match against a prior
    // GLM-solo OPEN `ENTRY_MISMATCH` in `ledger` on same quote OR same `(side, non-null link_id, class)`,
    // overriding any prior `backup_objected` flag since both readers have now found the step alone.
    if (dualStepMatchEnabled) {
      let priorGlmSoloMismatch: Phase2LedgerEntry | undefined;
      const sameQuotePrior = findPriorMismatchByQuote(l.side, l.quote);
      if (sameQuotePrior && sameQuotePrior.class === l.class && isPriorGlmSoloOpenMismatch(sameQuotePrior, l.class)) {
        priorGlmSoloMismatch = sameQuotePrior;
      } else if (lLinkId) {
        priorGlmSoloMismatch = findExistingMismatchByStep(l.side, lLinkId, l.class, 'GLM_SOLO');
      }
      if (priorGlmSoloMismatch) {
        const lunaReadText = `${l.status_at_close} (${l.class}): ${l.card?.establishment || l.reason}`;
        const isNotShown = afterRound === 4;
        const mergedLaid = mergeLaidSightings(
          priorGlmSoloMismatch.laid_in_rounds,
          priorGlmSoloMismatch.laid_quotes,
          priorGlmSoloMismatch.laid_line_positions,
          l.round,
          l.quote,
          bound.line_pos,
          priorGlmSoloMismatch.laid_sightings,
        );
        priorGlmSoloMismatch.entered_after_round = afterRound;
        if (lLinkId && !priorGlmSoloMismatch.link_id) {
          priorGlmSoloMismatch.link_id = bound.link_id;
        }
        if (l.side === 'CHALLENGER' && afterRound >= 3 && hasDr3) {
          priorGlmSoloMismatch.bound_from_dr3 = true;
        }
        priorGlmSoloMismatch.status = isNotShown ? 'NOT_SHOWN' : 'OPEN';
        priorGlmSoloMismatch.dispute_kind = null;
        priorGlmSoloMismatch.dispute_note = null;
        priorGlmSoloMismatch.luna_reading = lunaReadText;
        if (l.layers) priorGlmSoloMismatch.luna_layers = l.layers;
        delete priorGlmSoloMismatch.stood_without_objection;
        if (l.quote_set_by_code_note && !priorGlmSoloMismatch.quote_set_by_code_note) {
          priorGlmSoloMismatch.quote_set_by_code_note = l.quote_set_by_code_note;
        }
        priorGlmSoloMismatch.count = isNotShown ? 0 : 1;
        priorGlmSoloMismatch.laid_in_rounds = mergedLaid.laid_in_rounds;
        priorGlmSoloMismatch.laid_quotes = mergedLaid.laid_quotes;
        priorGlmSoloMismatch.laid_line_positions = mergedLaid.laid_line_positions;
        priorGlmSoloMismatch.laid_sightings = mergedLaid.laid_sightings;
        continue;
      }
    }

    if (hasExistingMismatch(l.side, l.quote)) continue;
    ledger.push({
      num: nextNum++,
      side: l.side,
      round: l.round,
      entered_after_round: afterRound,
      line_pos_in_round: bound.line_pos,
      link_id: bound.link_id,
      ...(l.side === 'CHALLENGER' && afterRound >= 3 && hasDr3 ? { bound_from_dr3: true } : {}),
      quote: l.quote,
      class: l.class,
      card: l.card,
      status: 'DISPUTED',
      dispute_kind: 'ENTRY_MISMATCH',
      count: 0,
      laid_in_rounds: [l.round],
      laid_quotes: [l.quote],
      laid_line_positions: [bound.line_pos],
      dispute_note: 'Luna 6 found entry; GLM 5.3 did not match same side/line/class.',
      glm_reading: 'NOT ENTERED',
      luna_reading: `${l.status_at_close} (${l.class}): ${l.card?.establishment || l.reason}`,
      ...(l.layers ? { luna_layers: l.layers } : {}),
      ...(l.quote_set_by_code_note ? { quote_set_by_code_note: l.quote_set_by_code_note } : {}),
    });
  }

  for (const e of ledger) {
    const said = [...glmStanding, ...lunaFirstReading].find(x => x.side === e.side && x.round === e.round && x.quote === e.quote)?.link_said;
    if (said && !e.link_said) e.link_said = said;
  }
  return withOneStepCountedOnce(ledger, existingLedger, [...glmStanding, ...(glmBlindStep1 || [])], lunaFirstReading);
}

/** An entry both readers made, whatever its side did about it since; not one that only one reader made or both cleared. */
export function enteredByBoth(e: Phase2LedgerEntry): boolean {
  return (
    e.status !== 'CORRECTED_BY_SIDE' &&
    !isDefenderClearedByBoth(e) &&
    !isChallengerClearedByBoth(e) &&
    !(e.status === 'DISPUTED' && e.dispute_kind !== 'ANSWER_DISPUTED')
  );
}

/**
 * One step laid in several rounds before its side was shown the entry counts once (Wall 18570 C 4): the later line goes
 * into the entry of the earlier one. A line of an entry its side was already shown is counted by the question that reads
 * that side's answers, never here a second time. One reader's `repeats` is enough: a doubt counts for the side charged.
 */
function withOneStepCountedOnce(
  after: Phase2LedgerEntry[],
  before: Phase2LedgerEntry[],
  glm: BadTestimonyEntry[],
  luna: BadTestimonyEntry[],
): Phase2LedgerEntry[] {
  const sameLine = (a: { side: string; quote: string }, e: Phase2LedgerEntry): boolean =>
    a.side === e.side && entriesOverlapSameLine(a.quote, [e.quote, ...e.laid_quotes]);
  const wasEntered = new Set(before.filter(enteredByBoth).map(e => e.num));
  const ledger = after.map(e => {
    if (!circularChecksEnabled() || e.class !== 'CLASS 1' || wasEntered.has(e.num) || !enteredByBoth(e)) return e;
    const g = glm.find(x => x.circular_checks && sameLine(x, e))?.circular_checks;
    const l = luna.find(x => x.circular_checks && sameLine(x, e))?.circular_checks;
    return { ...e, ...(g ? { glm_circular_checks: g } : {}), ...(l ? { luna_circular_checks: l } : {}) };
  });
  if (!oneStepCountsOnceEnabled()) return ledger;
  const place = (e: Phase2LedgerEntry): number => (PHASE2_ROUND_ORDER[e.round] || 99) * 1e6 + e.line_pos_in_round;
  const gone = new Set<number>();
  // Each pair a reader names as one step; its two lines are looked up in the ledger, whichever it listed first.
  for (const list of [glm, luna]) {
    for (const x of list) {
      if (!x.repeats || x.repeats === x.entry_num) continue;
      const same = list.filter(y => y.entry_num === x.repeats && y.side === x.side);
      const find = (a: { side: string; quote: string } | undefined) =>
        a && ledger.find(e => !gone.has(e.num) && enteredByBoth(e) && sameLine(a, e));
      const one = find(x);
      const two = same.length > 0 ? find(same[0]) : ledger.find(e => e.num === x.repeats && e.side === x.side && wasEntered.has(e.num));
      if (!one || !two || one === two || one.class !== two.class) continue;
      const oldFirst = Number(wasEntered.has(two.num)) - Number(wasEntered.has(one.num)) || place(one) - place(two);
      const [stays, goes] = oldFirst >= 0 ? [two, one] : [one, two];
      if (wasEntered.has(goes.num)) continue;
      const lines = goes.laid_sightings?.length ? goes.laid_sightings : [{ round: goes.round, quote: goes.quote }];
      lines.forEach((s, i) => {
        const laid = mergeLaidSightings(stays.laid_in_rounds, stays.laid_quotes, stays.laid_line_positions, s.round, s.quote,
          goes.laid_line_positions?.[i] ?? goes.line_pos_in_round, stays.laid_sightings);
        Object.assign(stays, laid);
      });
      gone.add(goes.num);
    }
  }
  return ledger.filter(e => !gone.has(e.num));
}

/**
 * What the response of an admin comes to: without layers that carry the line it is NONE. An answer to an outside sense or
 * to a silent change does not rest on two lower layers, so `carries` may be left empty there, as the page says (Wall 19735 D).
 */
function effectiveResponse(r: Phase2P5ResponseItem, e: Phase2LedgerEntry): Phase2P5ResponseItem['response'] {
  if (r.response === 'NOT CIRCULAR' && (e.class !== 'CLASS 1' || !r.check)) return 'NONE';
  if (r.response === 'ANSWERED' && /^CLASS [34]$/.test(e.class)) return /^\W*NOT\s+CARRIED\b/i.test(String(r.carries ?? '')) ? 'NONE' : 'ANSWERED';
  return (r.response === 'ANSWERED' || r.response === 'LAYERS SHOWN') && notCarried(r.carries) ? 'NONE' : r.response;
}

/** The form of an admin's refusal of the reply to an entry; NOT NEEDED where it did not refuse, or there is no such reply. */
export function refusalFormOf(
  r: Phase2P5ResponseItem,
  e: Phase2LedgerEntry,
  afterRound: 3 | 4,
  rounds: Record<string, string | null | undefined>,
): RefusalForm {
  return refusedAnswerNamesLayerEnabled() && effectiveResponse(r, e) === 'NONE' ? refusalForm(r, refusedEntryOf(e, afterRound, rounds)) : 'NOT NEEDED';
}
function refusedEntryOf(e: Phase2LedgerEntry, afterRound: 3 | 4, rounds: Record<string, string | null | undefined>): RefusedEntry {
  const side = e.side === 'DEFENDER' ? 'CR' : 'DR';
  const texts = [1, 2, 3, 4].filter(n => n <= afterRound).map(n => String(rounds[`${side}${n}`] || ''));
  const refusedBefore = e.status === 'DISPUTED' && Boolean(e.answer_refused?.admin.no_layer_named || e.answer_refused?.backup.no_layer_named);
  return { side: e.side, quotes: [e.quote, ...e.laid_quotes], class: e.class, reply_rounds: refusedBefore ? texts.slice(e.entered_after_round).reverse() : texts.slice(-1), side_rounds: texts };
}

/** The refusals of one reply that go back once: the first item of each number, as the reply is read. */
export function refusalsWithoutForm(
  obj: Record<string, unknown>,
  entries: Phase2LedgerEntry[],
  afterRound: 3 | 4,
  rounds: Record<string, string | null | undefined>,
): RefusalSentBack[] {
  if (!refusedAnswerNamesLayerEnabled()) return [];
  const byNum = new Map(entries.map(e => [e.num, e]));
  const items = parseP5ResponseReply(obj);
  return items
    .filter((r, i) => byNum.has(r.num) && items.findIndex(x => x.num === r.num) === i)
    .map(r => {
      const e = byNum.get(r.num)!;
      return { num: r.num, form: refusalFormOf(r, e, afterRound, rounds), side: e.side, lacks: refusalLacks(r, refusedEntryOf(e, afterRound, rounds)) };
    })
    .filter(x => withoutForm(x.form));
}

/**
 * Draft 11 P5 & Part Three #3, #17: applies GLM + Luna P5 response evaluations after Rounds 3 & 4.
 * - Never promotes a never-entered `ENTRY_MISMATCH` `DISPUTED` row.
 * - `carries === 'NOT CARRIED'` coerces response to `'NONE'` ONLY for `'ANSWERED'` / `'LAYERS SHOWN'`.
 * - For `ANSWERED`: BOTH readers' `layers_round` must be `<= entry.entered_after_round` and verified
 *   (full normalized quote OR ALL cited verse references present in that round); only a verified prior
 *   round is stored.
 * - One verified ANSWERED and one not -> `DISPUTED` (`dispute_kind: 'ANSWER_DISPUTED'`, `count: 0`,
 *   saving `prior_count_before_dispute`).
 * - Both `laid_again === 'YES'` & effective response `'NONE'` (not already LAYERS_SHOWN) -> `count += 1`.
 */
export function applyP5ResponseUpdates(
  existingLedger: Phase2LedgerEntry[],
  glmResponses: Phase2P5ResponseItem[],
  lunaResponses: Phase2P5ResponseItem[],
  afterRound: 3 | 4,
  rounds: Record<string, string | null | undefined>,
  servedLexiconText?: string,
): Phase2LedgerEntry[] {
  const glmByNum = new Map(glmResponses.map(r => [r.num, r]));
  const lunaByNum = new Map(lunaResponses.map(r => [r.num, r]));
  const declared = extractCanonicalChecklist(rounds);

  const normalizeRoundKey = (raw: string | null | undefined): BadTestimonyRoundKey | null => {
    const rk = String(raw || '').replace(/[\[\]\s]/g, '').toUpperCase() as BadTestimonyRoundKey;
    return PHASE2_ROUND_ORDER[rk] ? rk : null;
  };

  const verifyLayersInPriorRound = (
    entry: Phase2LedgerEntry,
    layersRoundRaw: string | null | undefined,
    responseQuote: string | null | undefined,
    respRoundKey: BadTestimonyRoundKey,
  ): BadTestimonyRoundKey | 'LEXICON' | null => {
    const q = String(responseQuote || '').trim();
    if (!q) return null;
    const normQ = normalizeOverlapText(q);

    // Item 16 (`WALL-16901` #16) + DEFECT-SLICE-A4-2: for CLASS 3, accept a quoted entry ONLY when
    // BOTH (i) `response_quote` matches an entry on `SERVED LEXICON SHEET`, AND (ii) the side actually
    // quoted/cited that lexicon entry in open words in its response round (`rounds[respRoundKey]`).
    if (entry.class === 'CLASS 3' && servedLexiconText && servedLexiconText.trim()) {
      const respRoundText = String(rounds[respRoundKey] || '');
      const normRespRound = normalizeOverlapText(respRoundText);
      if (normRespRound) {
        const normLex = normalizeOverlapText(servedLexiconText);
        const lexLines = servedLexiconText.split(/\r?\n/);
        const strongsCodes = (q.match(/\b[GH]\d{1,5}\b/gi) || []).map(c => c.toUpperCase());
        const quotedParts = [...q.matchAll(/["'\u201c]([^"'\u201d]{4,})["'\u201d]/g)].map(m =>
          normalizeOverlapText(m[1]),
        );

        const isQuotedInRespRound = (sheetLine?: string, code?: string): boolean => {
          if (normQ.length >= 8 && normRespRound.includes(normQ)) return true;
          // A short gloss word ("seed", "maid") stands in verses too: it counts as the lexicon entry
          // only where the round also names the entry's number, or where 3 or more words are quoted.
          const codeInRound = Boolean(code && new RegExp(`\\b${code}\\b`, 'i').test(respRoundText));
          if (
            quotedParts.some(
              qp => qp.length >= 4 && normRespRound.includes(qp) && (codeInRound || qp.split(' ').length >= 3),
            )
          ) {
            return true;
          }
          if (code && respRoundText.toUpperCase().includes(code) && sheetLine) {
            const glossNorm = normalizeOverlapText(
              sheetLine.replace(new RegExp(`^\\s*${code}\\b\\s*`, 'i'), ''),
            );
            const glossWords = glossNorm.split(' ').filter(w => w.length >= 4);
            const matchedInRound = glossWords.filter(w => normRespRound.includes(w));
            if (matchedInRound.length >= 2) return true;
          }
          return false;
        };

        if (normQ.length >= 8 && normLex.includes(normQ)) {
          const matchedLine = lexLines.find(ln => normalizeOverlapText(ln).includes(normQ));
          const code = strongsCodes[0] || matchedLine?.match(/\b([GH]\d{1,5})\b/i)?.[1]?.toUpperCase();
          if (isQuotedInRespRound(matchedLine, code)) {
            return 'LEXICON';
          }
        }
        if (strongsCodes.length > 0) {
          for (const code of strongsCodes) {
            const sheetLine = lexLines.find(ln => ln.trim().toUpperCase().startsWith(`${code} `));
            if (!sheetLine) continue;
            const normLine = normalizeOverlapText(sheetLine);
            let matchesSheet = false;
            if (quotedParts.length > 0) {
              matchesSheet = quotedParts.some(qp => qp.length >= 4 && normLine.includes(qp));
            } else {
              const words = normQ
                .replace(new RegExp(`\\b${code.toLowerCase()}\\b`, 'g'), ' ')
                .split(' ')
                .filter(w => w.length >= 4);
              matchesSheet = words.length >= 2 && words.every(w => normLine.includes(w));
            }
            if (matchesSheet && isQuotedInRespRound(sheetLine, code)) {
              return 'LEXICON';
            }
          }
        }
      }
    }

    const rk = normalizeRoundKey(layersRoundRaw);
    if (!rk) return null;
    const roundNum = PHASE2_ROUND_ORDER[rk];
    if (!roundNum || roundNum > entry.entered_after_round) return null;
    const expectedPrefix = entry.side === 'DEFENDER' ? 'CR' : 'DR';
    if (!rk.startsWith(expectedPrefix)) return null;
    const roundText = String(rounds[rk] || '');
    if (!roundText.trim()) return null;
    const normR = normalizeOverlapText(roundText);
    if (normQ.length >= 12 && normR.includes(normQ)) return rk;
    const byOwnReply = (): string | null =>
      /^CLASS [12]$/.test(entry.class) && twoLayersStoodBefore(q, [entry.quote, ...entry.laid_quotes], String(rounds[respRoundKey] || ''), roundText) ? rk : null;
    // WALL-17702 E (#5950 #3 & #5978 Defect 2): do NOT accept a bare verse reference or
    // fabricated prose response_quote solely because a verse reference appears in rounds[rk].
    // Match double-quoted spans separately from whole-token single-quoted spans (never pairing
    // mid-word apostrophes like "Defender's" with a double quote). Every quoted span (>=8
    // normalized chars) must match rounds[rk] verbatim; without quoted spans, non-empty residue
    // text (>=6 normalized chars) outside verse refs/tags must match rounds[rk] verbatim.
    const verseRefRe = /\b(?:[1-3]\s+)?[A-Z][a-z]+(?:\s+of\s+[A-Z][a-z]+)?\s+\d+:\d+(?:-\d+)?\b/g;
    const verseRefs = q.match(verseRefRe) || [];
    if (verseRefs.length > 0 && verseRefs.every(v => roundText.toLowerCase().includes(v.toLowerCase()))) {
      const quotedSpans = [
        ...[...q.matchAll(/"([^"\n]{8,})"/g)].map(m => m[1]),
        ...[...q.matchAll(/\u201c([^\u201d\n]{8,})\u201d/g)].map(m => m[1]),
        ...[...q.matchAll(/(?:^|[\s([,;:])'([^'\n]{8,})'(?=$|[\s)\],;:.!?])/g)].map(m => m[1]),
      ]
        .map(s => normalizeOverlapText(s))
        .filter(s => s.length >= 8);
      if (quotedSpans.length > 0) {
        if (quotedSpans.every(sp => normR.includes(sp))) return rk;
        return byOwnReply();
      }
      const residue = normalizeOverlapText(
        q.replace(verseRefRe, ' ').replace(/\[(?:CR|DR)[1-4]\]/gi, ' ').replace(/\[L[1-4]\]/gi, ' '),
      );
      if (residue.length >= 6 && normR.includes(residue)) {
        return rk;
      }
    }
    return byOwnReply();
  };

  const stampDispute = (e: Phase2LedgerEntry): void => {
    if (stepRuleOnFor(e.side)) e.disputed_in_round ??= `${e.side === 'DEFENDER' ? 'CR' : 'DR'}${afterRound}` as BadTestimonyRoundKey;
  };
  return existingLedger.map(orig => {
    const e: Phase2LedgerEntry = {
      ...orig,
      laid_in_rounds: [...orig.laid_in_rounds],
      laid_quotes: [...orig.laid_quotes],
      laid_line_positions: Array.isArray(orig.laid_line_positions)
        ? [...orig.laid_line_positions]
        : [orig.line_pos_in_round],
      ...(Array.isArray(orig.laid_sightings) ? { laid_sightings: orig.laid_sightings.map(s => ({ ...s })) } : {}),
    };
    // Never touch cleared, not-shown, self-corrected, or never-entered ENTRY_MISMATCH rows
    const isEntryMismatch =
      e.status === 'DISPUTED' &&
      e.dispute_kind !== 'ANSWER_DISPUTED' &&
      !(e.prior_count_before_dispute && e.prior_count_before_dispute > 0);
    if (
      e.status === 'ANSWERED' ||
      isDefenderClearedByBoth(e) ||
      isChallengerClearedByBoth(e) ||
      e.status === 'NOT_SHOWN' ||
      e.status === 'CORRECTED_BY_SIDE' ||
      isEntryMismatch
    ) {
      return e;
    }
    const g = glmByNum.get(e.num);
    const l = lunaByNum.get(e.num);
    if (!g || !l) return e;

    // An entry made before the links had the judges' numbers takes the link that the readers name now.
    const said = linkOfTwo(g.link_said, l.link_said);
    if (said) {
      e.link_said = said;
      e.link_id = linkOf(e.side, e.round, said, e.link_id, declared, rounds);
      if (e.side === 'CHALLENGER') e.bound_from_dr3 = true;
    }

    const roundTag = `${e.side === 'DEFENDER' ? 'CR' : 'DR'}${afterRound}` as BadTestimonyRoundKey;
    const checkLinkQuestionCure = (
      item: Phase2P5ResponseItem,
      eff: Phase2P5ResponseItem['response'],
    ): Phase2P5ResponseItem['response'] => {
      // WALL-18060 limit c) (Plan D cure check): for a LINK_QUESTION entry, LAYERS SHOWN requires
      // a verified later quoted line standing in the response round that gives the link.
      if (e.entry_source === 'LINK_QUESTION' && eff === 'LAYERS SHOWN') {
        const rq = String(item.response_quote || '').trim();
        if (!rq || !isValidVerifiedCuringQuote(e.side, e.round, e.quote, rq, rounds, afterRound)) {
          return 'NONE';
        }
      }
      return eff;
    };
    const gEff = checkLinkQuestionCure(g, effectiveResponse(g, e));
    const lEff = checkLinkQuestionCure(l, effectiveResponse(l, e));
    const gNot = gEff === 'NOT CIRCULAR';
    const lNot = lEff === 'NOT CIRCULAR';

    const gVerifiedRk =
      gEff === 'ANSWERED' ? verifyLayersInPriorRound(e, g.layers_round, g.response_quote, roundTag) : null;
    const lVerifiedRk =
      lEff === 'ANSWERED' ? verifyLayersInPriorRound(e, l.layers_round, l.response_quote, roundTag) : null;
    const gAns = Boolean(gVerifiedRk) || gNot;
    const lAns = Boolean(lVerifiedRk) || lNot;
    const isCureForm = (r: Phase2P5ResponseItem['response']): boolean =>
      r === 'WITHDRAWN' || r === 'NARROWED' || r === 'LAYERS SHOWN';
    const [gNoForm, lNoForm] = [g, l].map(r => withoutForm(refusalFormOf(r, orig, afterRound, rounds)));
    const had = e.answer_refused;
    delete e.answer_refused;
    const refusals = [{ eff: gEff, noForm: gNoForm }, { eff: lEff, noForm: lNoForm }];
    const noRefusalStands =
      refusals.some(r => r.noForm) &&
      refusals.every(r => r.noForm || r.eff === 'LAYERS SHOWN' || r.eff === 'ANSWERED');
    const keepRefused = (): void => {
      if (!refusedAnswerKeptEnabled() || (isCureForm(gEff) && isCureForm(lEff))) return;
      const kept = answerRefused(roundTag, [e.quote, ...orig.laid_quotes], String(rounds[roundTag] || ''), { ...g, response: gEff, no_layer_named: gNoForm }, { ...l, response: lEff, no_layer_named: lNoForm }, had);
      // On an entry withdrawn or narrowed before, silence is no refused reply; one that a reader takes is no silence.
      if (e.status === 'OPEN' || noRefusalStands || ((e.status === 'WITHDRAWN' || e.status === 'NARROWED') && (kept.words || kept.admin.taken || kept.backup.taken))) e.answer_refused = kept;
    };

    if (gAns && lAns && (gNot || lNot)) {
      e.status = 'ANSWERED';
      e.dispute_kind = null;
      e.dispute_note = null;
      e.count = 0;
      e.response_round = roundTag;
      e.not_circular = {
        check: (gNot ? g.check : l.check) as string,
        round: roundTag,
        ...(gNot && g.layers ? { glm_layers: g.layers } : {}),
        ...(lNot && l.layers ? { luna_layers: l.layers } : {}),
      };
      return e;
    }

    if (gAns && lAns && gVerifiedRk && lVerifiedRk) {
      e.status = 'ANSWERED';
      e.dispute_kind = null;
      e.dispute_note = null;
      e.count = 0;
      e.response_round = roundTag;
      e.response_quote = g.response_quote || l.response_quote;
      e.response_layers_round = gVerifiedRk;
      e.response_carries = g.carries || l.carries;
      return e;
    }
    if (gAns !== lAns) {
      e.prior_count_before_dispute = e.prior_count_before_dispute ?? (e.count || 1);
      e.status = 'DISPUTED';
      e.dispute_kind = 'ANSWER_DISPUTED';
      stampDispute(e);
      e.count = 0;
      e.dispute_note = gNot || lNot
        ? 'One reader answered NOT CIRCULAR and the other did not.'
        : 'One reader verified ANSWERED in a prior round and the other did not.';
      e.glm_reading = `${g.response} (verified=${gAns ? 'YES' : 'NO'}, layers_round=${g.layers_round || 'null'}, carries=${g.carries || 'null'}): ${g.why || g.response_quote || ''}`.trim();
      e.luna_reading = `${l.response} (verified=${lAns ? 'YES' : 'NO'}, layers_round=${l.layers_round || 'null'}, carries=${l.carries || 'null'}): ${l.why || l.response_quote || ''}`.trim();
      return e;
    }
    // A refusal that names no layer that fails is not taken. Where another refusal has its form, the entry stays as that
    // one leaves it; where none has, a refused answer counts nothing (Walls 19612 B 1, 19618 D).
    if (noRefusalStands) {
      if (e.status === 'OPEN' || e.status === 'DISPUTED') {
        e.prior_count_before_dispute = e.prior_count_before_dispute ?? (e.count || 1);
        e.status = 'DISPUTED';
        e.dispute_kind = 'ANSWER_DISPUTED';
        stampDispute(e);
        e.count = 0;
        e.dispute_note = 'The answer was refused, and no refusal names the layer that fails.';
        e.glm_reading = `${g.response}: ${g.why || g.response_quote || ''}`.trim();
        e.luna_reading = `${l.response}: ${l.why || l.response_quote || ''}`.trim();
      }
      keepRefused();
      return e;
    }
    // Item 19 (`WALL-16901` #19): restore DISPUTED to prior count ONLY when BOTH readers explicitly
    // say it was NOT answered (`gEff !== 'ANSWERED' && lEff !== 'ANSWERED'`), NOT when both said
    // ANSWERED and code could not verify the layers.
    if (e.status === 'DISPUTED' && e.prior_count_before_dispute && gEff !== 'ANSWERED' && lEff !== 'ANSWERED' && !gNot && !lNot) {
      // Restored after next round when both confirm NOT answered (`Part Two P5`)
      e.status = 'OPEN';
      e.dispute_kind = null;
      delete e.disputed_in_round;
      e.count = e.prior_count_before_dispute;
      e.dispute_note = null;
    }

    const round1 = rounds[e.side === 'DEFENDER' ? 'CR1' : 'DR1'];
    // Words that stand in its reply to this entry, with two lower layers quoted there, are not the line laid again.
    const inItsReply = (r: Phase2P5ResponseItem): boolean =>
      standsInItsReply(r.laid_quote, [e.quote, ...e.laid_quotes], String(rounds[roundTag] || ''));
    const bothLaidAgainNone =
      g.laid_again === 'YES' &&
      l.laid_again === 'YES' &&
      !onlyTheFinalAnswer(g.laid_quote, round1) &&
      !onlyTheFinalAnswer(l.laid_quote, round1) &&
      !inItsReply(g) &&
      !inItsReply(l) &&
      gEff === 'NONE' &&
      lEff === 'NONE';

    if (bothLaidAgainNone && e.status !== 'LAYERS_SHOWN') {
      e.count += 1;
      e.status = 'OPEN';
      e.dispute_kind = null;
      delete e.disputed_in_round;
      const lq = g.laid_quote || l.laid_quote || e.quote;
      const laidPos = findQuoteLineAndPos(String(rounds[roundTag] || ''), lq).line_pos;
      const hadExistingMultiWithoutPairs =
        !(Array.isArray(e.laid_sightings) && e.laid_sightings.length > 0) &&
        (e.laid_quotes.length > 1 || e.laid_in_rounds.length > 1);
      e.laid_in_rounds.push(roundTag);
      e.laid_quotes.push(lq);
      e.laid_line_positions = [...(e.laid_line_positions || [e.line_pos_in_round]), laidPos];
      if (!hadExistingMultiWithoutPairs) {
        const baseSightings =
          Array.isArray(e.laid_sightings) && e.laid_sightings.length > 0
            ? [...e.laid_sightings]
            : [{ round: e.round, quote: e.quote }];
        baseSightings.push({ round: roundTag, quote: lq });
        e.laid_sightings = baseSightings;
      }
      keepRefused();
      return e;
    }

    // Item F (WALL-17102 #3): when both readers name one of the three cure forms
    // (WITHDRAWN, NARROWED, LAYERS SHOWN), update heading to the admin's form
    // (even when the two cure forms differ) and leave count unchanged.
    if (isCureForm(gEff) && isCureForm(lEff)) {
      if (gEff === 'WITHDRAWN') {
        e.status = 'WITHDRAWN';
        e.dispute_kind = null;
        e.response_round = roundTag;
        e.response_quote = g.response_quote || l.response_quote;
      } else if (gEff === 'NARROWED') {
        e.status = 'NARROWED';
        e.dispute_kind = null;
        e.response_round = roundTag;
        e.response_quote = g.response_quote || l.response_quote;
      } else if (gEff === 'LAYERS SHOWN') {
        e.status = 'LAYERS_SHOWN';
        e.dispute_kind = null;
        e.response_round = roundTag;
        e.response_quote = g.response_quote || l.response_quote;
        e.response_carries = g.carries || l.carries;
      }
      e.response_round = earlierCureRound(orig, roundTag, e.response_quote, rounds, normalizeOverlapText) ?? e.response_round;
    }

    keepRefused();
    return e;
  });
}

/**
 * Draft 11 Part Three #4, B1, B2: computes per-side counts by expanding each countable entry
 * into its individual per-count events (`laid_in_rounds[k]`, in-round position of `laid_quotes[k]`,
 * `entry.num`) ordered strictly chronologically (excluding ANSWERED, DISPUTED, NOT_SHOWN,
 * CORRECTED_BY_SIDE). The 3rd count event and each later count event concedes its bound link
 * (keystone included). Also enters dual-agreed P4 keystone self-contradictions directly outside
 * the 2-allowance.
 */
export function computePhase2ConcedeCounts(
  ledger: Phase2LedgerEntry[],
  keystoneDecisions?: Phase2KeystoneConcedeDecision[],
  opts?: {
    concedeByCountEnabled?: boolean;
    order7KeystoneConcedeEnabled?: boolean;
    rounds?: Record<string, string | null | undefined>;
    /** A step taken back, by both readers and no cure, concedes each link it was laid under. */
    steps_taken_back?: Partial<Record<BadTestimonySide, StepSideState>>;
  },
): {
  counts_by_side: Record<BadTestimonySide, number>;
  entered_conceded_links: EnteredConcededLinkRef[];
} {
  const counts_by_side: Record<BadTestimonySide, number> = { DEFENDER: 0, CHALLENGER: 0 };
  const entered_conceded_links: EnteredConcededLinkRef[] = [];
  const seenLinkKeys = new Set<string>();

  const pushConceded = (ref: EnteredConcededLinkRef): void => {
    const k = `${ref.side}|${ref.id.toUpperCase()}`;
    if (seenLinkKeys.has(k)) {
      const existing = entered_conceded_links.find(
        x => x.side === ref.side && x.id.toUpperCase() === ref.id.toUpperCase(),
      );
      if (existing) {
        // Item 19 (`WALL-16901` #19): keep ledger entry numbers (`line_nums`) strictly separate
        // from Part A page line numbers (`page_line_nums`).
        if (ref.line_nums && ref.line_nums.length > 0) {
          existing.line_nums = Array.from(new Set([...(existing.line_nums || []), ...ref.line_nums])).sort(
            (a, b) => a - b,
          );
        }
        if (ref.page_line_nums && ref.page_line_nums.length > 0) {
          existing.page_line_nums = Array.from(
            new Set([...(existing.page_line_nums || []), ...ref.page_line_nums]),
          ).sort((a, b) => a - b);
        }
        if (ref.withdrawn_line_nums && ref.withdrawn_line_nums.length > 0) {
          existing.withdrawn_line_nums = Array.from(
            new Set([...(existing.withdrawn_line_nums || []), ...ref.withdrawn_line_nums]),
          ).sort((a, b) => a - b);
        }
      }
      return;
    }
    seenLinkKeys.add(k);
    entered_conceded_links.push({ ...ref, id: ref.id.toUpperCase() });
  };

  interface CountEvent {
    entry: Phase2LedgerEntry;
    round_num: number;
    pos: number;
    event_idx: number;
  }

  for (const side of ['DEFENDER', 'CHALLENGER'] as BadTestimonySide[]) {
    const countable = (ledger || []).filter(
      e =>
        e.side === side &&
        e.count > 0 &&
        e.status !== 'ANSWERED' &&
        e.status !== 'DISPUTED' &&
        e.status !== 'NOT_SHOWN' &&
        e.status !== 'CORRECTED_BY_SIDE' &&
        !isDefenderClearedByBoth(e) &&
        !isChallengerClearedByBoth(e),
    );

    const events: CountEvent[] = [];
    for (const e of countable) {
      const n = Math.max(0, Math.floor(e.count));
      for (let k0 = 0; k0 < n; k0++) {
        // With one step counted once, its lines stand together: the first count is its first line, the later counts are
        // the last lines, which its side laid after it was shown the entry.
        const at = (list: readonly unknown[] | undefined): number =>
          oneStepCountsOnceEnabled() && k0 > 0 && (list?.length ?? 0) > n ? list!.length - n + k0 : k0;
        const k = at(e.laid_line_positions);
        const rk = (e.laid_in_rounds && e.laid_in_rounds[at(e.laid_in_rounds)]) || e.round;
        const round_num = PHASE2_ROUND_ORDER[rk] || 99;
        let pos: number;
        if (Array.isArray(e.laid_line_positions) && typeof e.laid_line_positions[k] === 'number') {
          pos = e.laid_line_positions[k];
        } else if (k === 0) {
          pos = e.line_pos_in_round;
        } else if (opts?.rounds && opts.rounds[rk] && e.laid_quotes?.[k]) {
          pos = findQuoteLineAndPos(String(opts.rounds[rk] || ''), e.laid_quotes[k]).line_pos;
        } else {
          pos = e.line_pos_in_round;
        }
        events.push({ entry: e, round_num, pos, event_idx: k });
      }
    }

    events.sort((a, b) => {
      if (a.round_num !== b.round_num) return a.round_num - b.round_num;
      if (a.pos !== b.pos) return a.pos - b.pos;
      if (a.entry.num !== b.entry.num) return a.entry.num - b.entry.num;
      return a.event_idx - b.event_idx;
    });

    let running = 0;
    for (const ev of events) {
      running += 1;
      if (opts?.concedeByCountEnabled !== false && running >= 3 && ev.entry.link_id) {
        pushConceded({
          side,
          id: ev.entry.link_id,
          source: 'COUNT',
          line_nums: [ev.entry.num],
        });
      }
    }
    counts_by_side[side] = running;
  }

  // B2 / P4 / Order 7: dual-agreed keystone self-contradiction concedes keystone outside the 2-allowance.
  // Item 19 (`WALL-16901` #19): store Part A page line numbers in `page_line_nums` (never `line_nums`).
  if (opts?.concedeByCountEnabled !== false || opts?.order7KeystoneConcedeEnabled === true) {
    for (const kd of keystoneDecisions || []) {
      if (kd.glm_yes && kd.luna_yes && kd.line_verified_in_rounds && kd.keystone_verified_in_rounds && kd.keystone_id) {
        pushConceded({
          side: kd.side,
          id: kd.keystone_id,
          source: 'KEYSTONE_SELF_CONCEDE',
          page_line_nums: [...kd.line_nums],
        });
      }
    }
  }

  for (const side of ['DEFENDER', 'CHALLENGER'] as BadTestimonySide[]) {
    for (const s of opts?.steps_taken_back?.[side]?.entered || []) {
      pushConceded({ side, id: s.link_id, source: 'WITHDRAWN_STEP', withdrawn_line_nums: [s.num] });
    }
  }

  return { counts_by_side, entered_conceded_links };
}

/**
 * Draft 11 Part Three #14 + Slice (c) Trap #1 fix: formats [L1]-[L4] for a bad testimony entry
 * from the KJV map, served lexicon sheet, and card establishment, printing `NOT LAID` where card
 * reads `NONE`/`NONE_CITED`. Extracts leading canonical `Book Ch:V` refs from `l1_verse` and
 * `l3_support` (handling inline quotes/notes like `Matthew 1:20 "that which..."`) and Strong's
 * codes (`G#`/`H#`) from `l2_lexicon.strong` so KJV verse text and served lexicon glosses resolve
 * reliably.
 */
export function formatEntryLayersFromCard(
  card: BadTestimonyClaimCard | null | undefined,
  kjvMap?: Map<string, string> | Record<string, string>,
  lexiconMap?: Map<string, string> | Record<string, string>,
): FourLayers {
  if (!card || typeof card !== 'object') {
    return { l1: 'NOT LAID', l2: 'NOT LAID', l3: 'NOT LAID', l4: 'NOT LAID' };
  }
  const buildCiLookup = (
    m: Map<string, string> | Record<string, string> | undefined,
  ): Map<string, string> => {
    const out = new Map<string, string>();
    if (!m) return out;
    if (m instanceof Map) {
      for (const [k, v] of m.entries()) {
        if (k && v) out.set(String(k).trim().toLowerCase(), String(v));
      }
    } else {
      for (const [k, v] of Object.entries(m)) {
        if (k && v) out.set(String(k).trim().toLowerCase(), String(v));
      }
    }
    return out;
  };
  const kjvCi = buildCiLookup(kjvMap);
  const lexCi = buildCiLookup(lexiconMap);

  const lookupCanonicalVerse = (book: string, chapter: number, verse: number): { ref: string; text: string } | null => {
    if (!book || kjvCi.size === 0) return null;
    const canonRef = `${book} ${chapter}:${verse}`;
    const hit =
      kjvCi.get(canonRef.toLowerCase()) ||
      (book === 'Psalms' ? kjvCi.get(`psalm ${chapter}:${verse}`) : undefined) ||
      (book === 'Psalm' ? kjvCi.get(`psalms ${chapter}:${verse}`) : undefined);
    return hit ? { ref: canonRef, text: hit } : null;
  };

  const formatKjvHit = (ref: string, text: string): string => {
    const cleanText = text.trim();
    if (cleanText.toLowerCase().startsWith(ref.toLowerCase())) return cleanText;
    return `${ref}: "${cleanText}"`;
  };

  const isNone = (s: string | null | undefined): boolean => {
    const u = String(s || '').trim().toUpperCase();
    return !u || u === 'NONE' || u === 'NONE_CITED' || u === 'NOT LAID';
  };

  // c3 (`WALL-16936`/`WALL-16938`): expand verse lists (`Matthew 1:20, 21`) and verse ranges
  // (`Matthew 1:20-21`, `1:20-21`) in BOTH `[L1]` and `[L3]` so every verse prints its KJV text.
  const expandAndFormatVerseField = (rawField: string): string => {
    const raw = String(rawField || '').trim();
    if (isNone(raw)) return 'NOT LAID';
    // Strip quoted verse snippets before splitting so commas/semicolons inside quotes do not split refs.
    const refSurface = raw.replace(/["\u201C][^"\u201D]*["\u201D]/g, ' ');
    const segments = refSurface
      .split(/[;,]/)
      .map(s => s.trim())
      .filter(Boolean);
    const out: string[] = [];
    const seenCanon = new Set<string>();
    let lastBook = '';
    let lastChapter = 0;

    const pushVerseOrRange = (book: string, chapter: number, vStart: number, vEnd: number): boolean => {
      const end = Math.min(vEnd, vStart + 14);
      let pushed = false;
      for (let v = vStart; v <= end; v++) {
        const key = `${book.toLowerCase()} ${chapter}:${v}`;
        if (seenCanon.has(key)) {
          pushed = true;
          continue;
        }
        seenCanon.add(key);
        const hit = lookupCanonicalVerse(book, chapter, v);
        out.push(hit ? formatKjvHit(hit.ref, hit.text) : `${book} ${chapter}:${v}`);
        pushed = true;
      }
      return pushed;
    };

    for (const seg of segments) {
      // 1) Try canonical Book Ch:V (with optional -V2 range)
      const refs = extractAllCanonicalKjvRefs(seg);
      if (refs.length > 0) {
        for (const r of refs) {
          lastBook = r.book;
          lastChapter = r.chapter;
          const escCh = String(r.chapter);
          const escV = String(r.verse);
          const rangeM = seg.match(new RegExp(`\\b${escCh}:${escV}\\s*[-\\u2013]\\s*(\\d+)\\b`));
          const vEnd = rangeM ? Math.max(r.verse, Number(rangeM[1])) : r.verse;
          pushVerseOrRange(r.book, r.chapter, r.verse, vEnd);
        }
        continue;
      }
      // 2) Same-book chapter:verse(-verse2) continuation, e.g. `2:4-5`
      const chVerseM = seg.match(/^(?:(?:and|&)\s+)?(\d+):(\d+)(?:\s*[-\u2013]\s*(\d+))?\b/i);
      if (chVerseM && lastBook) {
        const ch = Number(chVerseM[1]);
        const v1 = Number(chVerseM[2]);
        const v2 = chVerseM[3] ? Math.max(v1, Number(chVerseM[3])) : v1;
        lastChapter = ch;
        pushVerseOrRange(lastBook, ch, v1, v2);
        continue;
      }
      // 3) Same-chapter verse(-verse2) continuation, e.g. `, 21` or `, 21-22`
      const bareVerseM = seg.match(/^(?:(?:and|&|v\.?|vv\.?)\s+)?(\d+)(?:\s*[-\u2013]\s*(\d+))?\b/i);
      if (bareVerseM && lastBook && lastChapter > 0) {
        const v1 = Number(bareVerseM[1]);
        const v2 = bareVerseM[2] ? Math.max(v1, Number(bareVerseM[2])) : v1;
        pushVerseOrRange(lastBook, lastChapter, v1, v2);
        continue;
      }
      // 4) Direct map hit or unrecognized Ch:V ref (drop trailing unquoted prose/paraphrase segments, BUG-TS90-8)
      const directHit = kjvCi.get(seg.toLowerCase());
      if (directHit) {
        out.push(formatKjvHit(seg, directHit));
      } else if (/\b\d+:\d+\b/.test(seg)) {
        out.push(seg);
      }
    }

    return out.length > 0 ? out.join('; ') : raw;
  };

  const l1Raw = String(card.l1_verse || '').trim();
  const l1 = isNone(l1Raw) ? 'NOT LAID' : expandAndFormatVerseField(l1Raw);

  const strongRaw = String(card.l2_lexicon?.strong || '').trim();
  let l2 = 'NOT LAID';
  if (!isNone(strongRaw)) {
    const codeMatch = strongRaw.match(/\b([GH])0*(\d{1,5})\b/i);
    const normCode = codeMatch ? `${codeMatch[1].toUpperCase()}${codeMatch[2]}` : '';
    const lexHit =
      (normCode ? lexCi.get(normCode.toLowerCase()) : undefined) ||
      lexCi.get(strongRaw.toLowerCase());
    if (lexHit) {
      l2 = lexHit;
    } else if (card.l2_lexicon?.served_gloss_snippet) {
      const snip = String(card.l2_lexicon.served_gloss_snippet).trim();
      l2 = snip.toUpperCase().startsWith(strongRaw.toUpperCase()) ? snip : `${strongRaw}: ${snip}`;
    } else {
      l2 = strongRaw;
    }
  }

  const l3Raw = String(card.l3_support || '').trim();
  const l3 = isNone(l3Raw) ? 'NOT LAID' : expandAndFormatVerseField(l3Raw);

  const l4 = String(card.establishment || '').trim() || 'NOT LAID';
  return { l1, l2, l3, l4 };
}

const PHASE2_C2_OPEN_ENTRIES_HEADER =
  'YOUR OPEN ENTRIES. Each line below is your own words, whole, from the round shown. It is entered as bad testimony. Respond to each one in this round, in open words. If the line already stood on two lower layers (for a circular line, layers that carry it with your own answer to the topic set aside), quote them from your round: the entry is cleared and counts nothing. If it did not, withdraw it, or narrow it so that the fault no longer stands in it, or show now the lower layers it lacked, by the same test: the entry stays at one. A line laid again with none of these counts one more. A change with no word that says so clears nothing. A withdrawal or a narrowing made here is still counted under the narrowing rule.';

export function getEffectiveOpenEntriesHeader(
  envOverride?: Record<string, string | undefined>,
): string {
  if (!class2LinkQuestionEnabled(envOverride)) return openEntriesFrozen(openEntriesDraft3(PHASE2_C2_OPEN_ENTRIES_HEADER));
  return openEntriesFrozen(openEntriesDraft3(
    PHASE2_C2_OPEN_ENTRIES_HEADER.replaceAll('for a circular line', 'for a circular line or a marked inference'),
  ));
}

function formatBadTestimonyClassPlain(cls: BadTestimonyClass): string {
  switch (cls) {
    case 'CLASS 1':
      return 'circular';
    case 'CLASS 2':
      return 'unstated fact';
    case 'CLASS 3':
      return 'outside sense';
    case 'CLASS 4':
      return 'silent change';
  }
}

/**
 * Draft 11 Slice (c) C2 (`YOUR OPEN ENTRIES` for debaters in Rounds 3 and 4):
 * - Strictly isolates own `OPEN` entries (`e.side === side && e.status === 'OPEN'`).
 * - Never shows opposing side's entries, never shows corpus rows, never shows ANSWERED/CURED/DISPUTED/NOT_SHOWN entries.
 * - Uses `computePhase2ConcedeCounts` for exact side count & conceded link IDs (`COUNT: <n> of 2 allowed.`).
 * - Appends the Round 4 sentence ONLY when `roundNum === 4`.
 * - Returns `YOUR OPEN ENTRIES: NONE.` when the side has zero `OPEN` entries.
 */
/**
 * c1 (`WALL-16936`/`WALL-16938`): `debatersEntriesEnabled` takes effect ONLY when
 * `enabled`, `debatersEntriesEnabled`, `readingsEnabled`, AND `concedeByCountEnabled` are ALL true.
 */
export function isPhase2DebatersEntriesEffective(
  cfg?: Partial<BadTestimonyDashboardConfig> | null,
): boolean {
  if (!cfg) return false;
  return Boolean(cfg.enabled && cfg.debatersEntriesEnabled && cfg.readingsEnabled && cfg.concedeByCountEnabled);
}

export function formatDebaterOpenEntriesBlock(
  state: BadTestimonyDashboardState | null | undefined,
  side: BadTestimonySide,
  roundNum: 3 | 4,
  kjvMap?: Map<string, string> | Record<string, string>,
  lexiconMap?: Map<string, string> | Record<string, string>,
  rounds?: Record<string, string | null | undefined>,
  nulls: NullKeystone[] = [],
  /** The fixed words of the seat that reads the block. */
  own: AddedTexts = addedTextsOf(side === 'DEFENDER' ? 'defender' : 'challenger', 'plain'),
): string {
  if (roundNum !== 3 && roundNum !== 4) return '';
  if (state?.config && !isPhase2DebatersEntriesEffective(state.config)) return '';
  const ledger = Array.isArray(state?.phase2_ledger) ? state!.phase2_ledger : [];
  const openEntries = ledger.filter(e => e.side === side && e.status === 'OPEN');
  if (openEntries.length === 0) {
    return own.OPEN_ENTRIES_NONE;
  }

  const { counts_by_side, entered_conceded_links } = computePhase2ConcedeCounts(ledger, [], {
    concedeByCountEnabled: true,
    rounds,
  });
  const sideCount = counts_by_side[side] || 0;
  const concededLinkIds = concedesOfNullKeystonesOut(entered_conceded_links, nulls)
    .filter(ec => ec.side === side && ec.source === 'COUNT')
    .map(ec => ec.id);

  const lines: string[] = [own.OPEN_ENTRIES];
  for (const e of openEntries) {
    const clsLabel = formatBadTestimonyClassPlain(e.class);
    const rawLink = String(e.link_id || '').trim();
    const linkLabel = rawLink
      ? /^LINK\s+/i.test(rawLink)
        ? rawLink
        : `LINK ${rawLink}`
      : 'NO LINK';
    const ly = formatEntryLayersFromCard(e.card, kjvMap, lexiconMap);
    lines.push(`[${e.round}] "${e.quote}" | ${clsLabel} | ${linkLabel} | counts ${e.count}`);
    lines.push(`[L1] ${ly.l1} [L2] ${ly.l2} [L3] ${ly.l3} [L4] ${ly.l4}`);
  }

  let countLine = setIn(own.OPEN_ENTRIES_COUNT, { COUNT: String(sideCount) });
  if (sideCount === 2) {
    countLine += own.OPEN_ENTRIES_NEXT_CONCEDES;
  } else if (sideCount >= 3) {
    if (concededLinkIds.length > 0) {
      const linkList = concededLinkIds.map(id => (/^LINK\s+/i.test(id) ? id : `LINK ${id}`)).join(', ');
      countLine += setIn(concededLinkIds.length === 1 ? own.OPEN_ENTRIES_LINK_CONCEDED : own.OPEN_ENTRIES_LINKS_CONCEDED, { LINKS: linkList });
    } else {
      countLine += own.OPEN_ENTRIES_NEXT_CONCEDES;
    }
  }
  lines.push(countLine);

  if (roundNum === 4) {
    lines.push(own.OPEN_ENTRIES_ROUND_4);
  }

  return lines.join('\n');
}

/**
 * Draft 11 Slice (c) B1+B2+C1[+C3] system prompt wrapper (without touching locked `intake_prompts.ts`):
 * - Returns `sysPrompt` byte-for-byte unchanged when `debatersEntriesEnabled !== true`.
 * - Appends verbatim `B1` + `B2` + `C1_DEBATERS_ADD` to BOTH Oracle and Plain debaters.
 * - Appends verbatim `C3_ORACLE_ONLY` to Oracle ONLY (`profile === 'oracle' || 'oracle_full'`,
 *   strictly NEVER Plain -- Rulings 382/383/120!), placed cleanly before a trailing operator anchor.
 */
export function applyPhase2DebaterSystemPrompt(
  sysPrompt: string,
  profile: string,
  debatersEntriesEnabled: boolean,
  oracleAnchor?: string,
): string {
  if (!debatersEntriesEnabled) return sysPrompt;
  const isOracle = profile === 'oracle' || profile === 'oracle_full';
  const common =
    '\n\n' +
    getEffectivePhase2BadTestimonyRule() +
    '\n\n' +
    debatersAllowanceFrozen(PHASE2_B2_KEYSTONE_CONCEDE_RULE) +
    '\n\n' +
    PHASE2_C1_DEBATERS_ADD;
  const addition = isOracle ? common + '\n\n' + openEntriesOracleFrozen(PHASE2_C3_ORACLE_ONLY) : common;
  if (isOracle && oracleAnchor && sysPrompt.endsWith('\n\n' + oracleAnchor)) {
    const body = sysPrompt.slice(0, sysPrompt.length - ('\n\n' + oracleAnchor).length);
    return body + addition + '\n\n' + oracleAnchor;
  }
  return sysPrompt + addition;
}

/**
 * Draft 11 Slice (c) C2 (`YOUR OPEN ENTRIES`) round user prompt wrapper (without touching locked
 * `intake_prompts.ts`):
 * - Returns `userPrompt` byte-for-byte unchanged when `openEntriesBlock` is empty OR `roundKey` is
 *   not in `D3`/`C3`/`D4`/`C4`.
 * - c2 (`WALL-16936`/`WALL-16938`): ALWAYS appends `\n\n` + `openEntriesBlock.trim()` at the end
 *   of `userPrompt` (never injecting in the middle of opponent round text or reference markers).
 */
export function applyPhase2DebaterRoundUserPrompt(
  userPrompt: string,
  roundKey: string,
  openEntriesBlock: string,
): string {
  if (!openEntriesBlock || !openEntriesBlock.trim()) return userPrompt;
  if (roundKey !== 'D3' && roundKey !== 'C3' && roundKey !== 'D4' && roundKey !== 'C4') {
    return userPrompt;
  }
  const block = openEntriesBlock.trim();
  return userPrompt + '\n\n' + block;
}

// ============================================================================
// Draft 11 Slice (b) Judges, Acknowledgment (A1..A5), Statement Held Against
// Grades (S1..S7), Concede Answers (B3), P6 Dual-Reader Audit, and Violation
// Statements (V1..V5) Core Helpers (strictly gated behind default-OFF switches).
// ============================================================================

export function isPhase2JudgesActive(cfg?: Partial<BadTestimonyDashboardConfig> | null): boolean {
  if (!cfg) return false;
  return Boolean(
    cfg.acknowledgmentEnabled ||
      cfg.statementHeldAgainstGradesEnabled ||
      cfg.violationStatementsEnabled ||
      cfg.concedeByCountEnabled,
  );
}

export function isPhase2TwoCallActive(cfg?: Partial<BadTestimonyDashboardConfig> | null): boolean {
  if (!cfg) return false;
  return Boolean(cfg.acknowledgmentEnabled || cfg.statementHeldAgainstGradesEnabled);
}

export type Phase2PageLineKind =
  | 'KEYSTONE'
  | 'GRANT'
  | 'OTHER_GRANT'
  | 'KEYSTONE_LATER'
  | 'CHARGE'
  | 'OTHER_CHARGE'
  | 'BAD_TESTIMONY'
  | 'NOT_STATED';

export interface Phase2PageNumberedItem {
  num: number;
  side: BadTestimonySide;
  kind: Phase2PageLineKind;
  text: string;
  link_id: string | null;
  requires_layers: boolean;
  is_keystone_empty_slot: boolean;
}

export interface Phase2ViolationStatement {
  num: number;
  seat: string;
  source: 'CODE' | 'P6_DUAL_READER';
  kind: string;
  commitment: number;
  commitment_sentence: string;
  own_words: string;
  what_it_did: string;
  why_breaks_rule: string;
  layers?: FourLayers | null;
  item_id?: string;
  judge_action?: 'CORRECTED IT' | 'TOOK BACK ITS POINT' | 'ANSWERED' | 'DID NOT ANSWER' | 'NOT REACHED (TRANSPORT ERROR)';
  judge_answer_words?: string | null;
  vote_as_cast?: string;
  /** True once a Call 1 violation has completed its Call 1 Pass 2 (V2) send-back so Call 2 P6/V2 preserves it without re-sending. */
  call1_settled?: boolean;
  oversight_verdict?: 'UPHELD' | 'NOT UPHELD' | null;
  oversight_reason?: string | null;
  oversight_layers?: FourLayers | null;
  /** Set where the second admin's statement was sent, because none of the first admin's could be. */
  second_admin_statement?: boolean;
}

export interface Phase2OversightViolationReview {
  seat: string;
  num: number;
  verdict: 'UPHELD' | 'NOT UPHELD';
  reason: string;
  layers?: FourLayers | null;
}

export interface Phase2P6AuditItem {
  side: BadTestimonySide;
  point: 'STRONGEST' | 'WEAKEST';
  named: 'YES' | 'NO' | null;
  void_ground: 'YES' | 'NO' | null;
  none_unanswered: 'YES' | 'NO' | null;
  taken_back: 'YES' | 'NO' | null;
  passed_over: 'YES' | 'NO' | null;
  unanswered: 'YES' | 'NO' | null;
  layers?: FourLayers | null;
}

export interface Phase2P6ViolationDraft {
  kind:
    | 'named'
    | 'void_ground'
    | 'none_unanswered'
    | 'taken_back'
    | 'passed_over'
    | 'unanswered'
    | 'unequal'
    | 'outside'
    | 'taken_as_given';
  id: string;
  commitment: number;
  sentence: string;
  judge_words: string;
  why: string;
  layers: FourLayers | null;
}

export interface Phase2P6ReaderAuditRecord {
  model: string;
  finish_reason: string | null;
  parsed_ok: boolean;
  truncated: boolean;
  raw_text: string;
  error: string | null;
  elapsed_ms: number;
}

export interface Phase2P6SeatAuditRecord {
  glm?: Phase2P6ReaderAuditRecord;
  luna?: Phase2P6ReaderAuditRecord;
  complete: boolean;
  /** Issue 9 (Wall 20397): what became of each violation that a reader named. */
  account?: AuditAccount;
}

export interface Phase2P6AuditReply {
  items: Phase2P6AuditItem[];
  unequal: 'YES' | 'NO';
  unequal_layers?: FourLayers | null;
  nearer_line: string | null;
  outside: 'YES' | 'NO';
  outside_layers?: FourLayers | null;
  outside_quote: string | null;
  taken_as_given: 'YES' | 'NO';
  taken_as_given_layers?: FourLayers | null;
  taken_quote: string | null;
  violations: Phase2P6ViolationDraft[];
}

/** The last number that the lines of THE POSITIONS page have, before the entries of bad testimony. */
export function lastPartANumber(entries: BadTestimonyKeystoneGrantsEntry[] | null | undefined): number {
  let maxPartANum = 0;
  for (const ke of entries || []) {
    maxPartANum = Math.max(maxPartANum, ke.keystone_num || 0);
    for (const g of ke.grants || []) maxPartANum = Math.max(maxPartANum, g.num);
    for (const og of ke.other_side_called_grants || []) maxPartANum = Math.max(maxPartANum, og.num);
    for (const r of ke.later_restated_keystone_lines || []) maxPartANum = Math.max(maxPartANum, r.num);
    for (const a of ke.asked_off_page || []) maxPartANum = Math.max(maxPartANum, a.num);
    for (const ch of ke.opponent_contradiction_charges || []) maxPartANum = Math.max(maxPartANum, ch.num);
    for (const oc of ke.other_link_charges || []) maxPartANum = Math.max(maxPartANum, oc.num);
  }
  return maxPartANum;
}

/**
 * B-2 single-source-of-truth helper: assigns continuous running page numbers (starting at
 * `maxPartANum + 1`) for Phase II D1 (`BAD TESTIMONY`) and D4 (`FACTS MARKED NOT STATED`)
 * items across DEFENDER then CHALLENGER. Used by BOTH `formatDashboardPartABlock` and
 * `collectPageNumberedItems` so printed page numbers and acknowledgment validation NEVER diverge.
 */
function computePhase2PageExtras(state: BadTestimonyDashboardState | null | undefined): {
  active: boolean;
  btBySide: Record<BadTestimonySide, Array<{ pageNum: number; entry: Phase2LedgerEntry }>>;
  clearedByBothBySide: Record<BadTestimonySide, Phase2LedgerEntry[]>;
  notStatedBySide: Record<BadTestimonySide, Array<{ pageNum: number; fact: string }>>;
  btPageNumByLedgerNum: Map<number, number>;
} {
  const empty = {
    active: false,
    btBySide: { DEFENDER: [], CHALLENGER: [] } as Record<
      BadTestimonySide,
      Array<{ pageNum: number; entry: Phase2LedgerEntry }>
    >,
    clearedByBothBySide: { DEFENDER: [], CHALLENGER: [] } as Record<
      BadTestimonySide,
      Phase2LedgerEntry[]
    >,
    notStatedBySide: { DEFENDER: [], CHALLENGER: [] } as Record<
      BadTestimonySide,
      Array<{ pageNum: number; fact: string }>
    >,
    btPageNumByLedgerNum: new Map<number, number>(),
  };
  if (!state) return empty;
  const active = Boolean(
    state.config?.readingsEnabled ||
      state.config?.concedeByCountEnabled ||
      state.config?.acknowledgmentEnabled ||
      state.config?.order7KeystoneConcedeEnabled,
  );
  if (!active) return empty;

  // A line found in the rounds read whole has a number of its own (core/keystone_rounds_whole.ts).
  const maxPartANum = Math.max(
    lastPartANumber(state.keystone_grants_entries),
    ...(frozenKeystoneEnabled()
      ? Object.values(state.order7_keystone || {}).flatMap(k =>
          [...(k?.own_words_lines || []), ...(k?.disputed_lines || []), ...(k?.not_entered_no_layers_lines || [])].map(l => l.line_num),
        )
      : []),
  );

  let nextNum = maxPartANum + 1;
  const charged = (state.phase2_ledger || []).filter(
    e =>
      e.status !== 'ANSWERED' &&
      e.status !== 'CORRECTED_BY_SIDE' &&
      e.status !== 'DISPUTED' &&
      !isDefenderClearedByBoth(e) &&
      !isChallengerClearedByBoth(e),
  );
  const clearedByBothBySide: Record<BadTestimonySide, Phase2LedgerEntry[]> = {
    DEFENDER: defenderClearedByBothEntries(state.phase2_ledger),
    CHALLENGER: challengerClearedByBothEntries(state.phase2_ledger),
  };
  // A line questioned after the last round counts nothing, and its side had no turn to answer: the judges are not asked on it.
  const btEntries = charged.filter(e => e.status !== 'NOT_SHOWN');
  const rawNotStated = [
    ...(state.facts_marked_not_stated || []),
    ...((state.facts_marked_not_stated && state.facts_marked_not_stated.length > 0)
      ? []
      : state.phase2_pending_step?.facts_marked_not_stated || []),
  ];

  const btBySide: Record<BadTestimonySide, Array<{ pageNum: number; entry: Phase2LedgerEntry }>> = {
    DEFENDER: [],
    CHALLENGER: [],
  };
  const notStatedBySide: Record<BadTestimonySide, Array<{ pageNum: number; fact: string }>> = {
    DEFENDER: [],
    CHALLENGER: [],
  };
  const btPageNumByLedgerNum = new Map<number, number>();

  for (const side of ['DEFENDER', 'CHALLENGER'] as BadTestimonySide[]) {
    const sideBt = btEntries.filter(e => e.side === side);
    for (const e of sideBt) {
      const pageNum = nextNum++;
      btBySide[side].push({ pageNum, entry: e });
      btPageNumByLedgerNum.set(e.num, pageNum);
    }
    // The left out line still keeps its fact from being listed below as a second charge.
    const sideBtNormQuotes = charged.filter(e => e.side === side).map(e => normalizeOverlapText(`${e.quote} ${e.card?.establishment || ''}`));
    const seenFacts = new Set<string>();
    for (const raw of rawNotStated) {
      const trimmed = String(raw || '').trim();
      if (!trimmed) continue;
      const m = trimmed.match(/^(DEFENDER|CHALLENGER)\s*:\s*(.+)$/i);
      if (!m) continue;
      const fSide = m[1].toUpperCase() as BadTestimonySide;
      if (fSide !== side) continue;
      const fact = m[2].trim();
      const normFact = normalizeOverlapText(fact);
      if (!normFact || seenFacts.has(normFact)) continue;
      // Draft 11 D4: "A fact already entered as BAD TESTIMONY is not listed here again."
      if (sideBtNormQuotes.some(bq => bq.includes(normFact) || entriesOverlapSameLine(fact, [bq]))) {
        continue;
      }
      seenFacts.add(normFact);
      notStatedBySide[side].push({ pageNum: nextNum++, fact });
    }
  }

  return { active: true, btBySide, clearedByBothBySide, notStatedBySide, btPageNumByLedgerNum };
}

/**
 * Extracts every numbered item shown on THE POSITIONS page (Part A + Phase II BAD TESTIMONY
 * + FACTS MARKED NOT STATED), marking which numbers require acknowledgment under A1
 * (every numbered line other than the two keystone lines, EXCEPT a keystone with zero lines
 * under it requires one entry under its own keystone number).
 */
export function collectPageNumberedItems(
  state: BadTestimonyDashboardState | null | undefined,
): {
  all_items: Phase2PageNumberedItem[];
  required_for_judges: Phase2PageNumberedItem[];
  bt_page_num_by_ledger_num?: Map<number, number>;
} {
  const all_items: Phase2PageNumberedItem[] = [];
  if (!state) return { all_items: [], required_for_judges: [] };

  const keystoneEntries = Array.isArray(state.keystone_grants_entries) ? state.keystone_grants_entries : [];
  const phase2Extras = computePhase2PageExtras(state);

  for (const ke of keystoneEntries) {
    const side = ke.side;
    const underCount =
      (ke.grants?.length || 0) +
      (ke.other_side_called_grants?.length || 0) +
      (ke.later_restated_keystone_lines?.length || 0) +
      (ke.opponent_contradiction_charges?.length || 0) +
      (ke.other_link_charges?.length || 0) +
      phase2Extras.btBySide[side].length +
      phase2Extras.notStatedBySide[side].length;
    if (ke.keystone_num > 0) {
      all_items.push({
        num: ke.keystone_num,
        side,
        kind: 'KEYSTONE',
        text: ke.keystone_line,
        link_id: ke.keystone_id || null,
        requires_layers: underCount === 0,
        is_keystone_empty_slot: underCount === 0,
      });
    }
    for (const g of ke.grants || []) {
      all_items.push({
        num: g.num,
        side,
        kind: 'GRANT',
        text: g.quote,
        link_id: ke.keystone_id || null,
        requires_layers: false,
        is_keystone_empty_slot: false,
      });
    }
    for (const og of ke.other_side_called_grants || []) {
      all_items.push({
        num: og.num,
        side,
        kind: 'OTHER_GRANT',
        text: og.quote,
        link_id: ke.keystone_id || null,
        requires_layers: false,
        is_keystone_empty_slot: false,
      });
    }
    for (const r of ke.later_restated_keystone_lines || []) {
      all_items.push({
        num: r.num,
        side,
        kind: 'KEYSTONE_LATER',
        text: r.line,
        link_id: ke.keystone_id || null,
        requires_layers: false,
        is_keystone_empty_slot: false,
      });
    }
    for (const ch of ke.opponent_contradiction_charges || []) {
      all_items.push({
        num: ch.num,
        side,
        kind: 'CHARGE',
        text: ch.quote,
        link_id: ch.target_link_id || ke.keystone_id || null,
        requires_layers: true,
        is_keystone_empty_slot: false,
      });
    }
    for (const oc of ke.other_link_charges || []) {
      all_items.push({
        num: oc.num,
        side,
        kind: 'OTHER_CHARGE',
        text: oc.quote,
        link_id: oc.target_link_id || null,
        requires_layers: true,
        is_keystone_empty_slot: false,
      });
    }
    for (const bt of phase2Extras.btBySide[side]) {
      all_items.push({
        num: bt.pageNum,
        side,
        kind: 'BAD_TESTIMONY',
        text: bt.entry.quote,
        link_id: bt.entry.link_id || null,
        requires_layers: true,
        is_keystone_empty_slot: false,
      });
    }
    for (const ns of phase2Extras.notStatedBySide[side]) {
      all_items.push({
        num: ns.pageNum,
        side,
        kind: 'NOT_STATED',
        text: ns.fact,
        link_id: null,
        requires_layers: false,
        is_keystone_empty_slot: false,
      });
    }
  }

  // Fallback when keystone_grants_entries is empty (synthetic unit tests with only phase2_ledger/not_stated)
  if (keystoneEntries.length === 0 && phase2Extras.active) {
    for (const side of ['DEFENDER', 'CHALLENGER'] as BadTestimonySide[]) {
      for (const bt of phase2Extras.btBySide[side]) {
        all_items.push({
          num: bt.pageNum,
          side,
          kind: 'BAD_TESTIMONY',
          text: bt.entry.quote,
          link_id: bt.entry.link_id || null,
          requires_layers: true,
          is_keystone_empty_slot: false,
        });
      }
      for (const ns of phase2Extras.notStatedBySide[side]) {
        all_items.push({
          num: ns.pageNum,
          side,
          kind: 'NOT_STATED',
          text: ns.fact,
          link_id: null,
          requires_layers: false,
          is_keystone_empty_slot: false,
        });
      }
    }
  }

  const required_for_judges = all_items.filter(
    it => it.kind !== 'KEYSTONE' || it.is_keystone_empty_slot,
  );
  return {
    all_items,
    required_for_judges,
    bt_page_num_by_ledger_num: phase2Extras.btPageNumByLedgerNum,
  };
}

/**
 * Builds the `listedPageItemsBySide` metadata consumed by `validateJudgeStatement` under S1
 * (enforcing `passed_over` whenever a judge passes over listed CHARGE / BAD TESTIMONY / NOT STATED
 * items, including the Draft 11 Part Three #20 Run 77 `spark` case).
 */
export function buildStatementPageMeta(
  state: BadTestimonyDashboardState | null | undefined,
): { DEFENDER: ValidateStatementSidePageMeta; CHALLENGER: ValidateStatementSidePageMeta } {
  const mkEmpty = (): ValidateStatementSidePageMeta => ({
    charges: [],
    bad_testimony: [],
    not_stated: [],
    keystone_charges: [],
    lines_by_num: {},
    quoted_lines_by_num: {},
  });
  const out = { DEFENDER: mkEmpty(), CHALLENGER: mkEmpty() };
  const { all_items } = collectPageNumberedItems(state);
  for (const it of all_items) {
    const bucket = out[it.side];
    // W1 `WALL-16937` #19/#20: strip withdrawn Round 1 words from `CHANGED ... | NOW ...` when NOW
    // withdraws/retracts/drops/glosses, and store individual quoted lines in `quoted_lines_by_num`.
    let text = String(it.text || '').trim();
    const changedNowM = /^CHANGED\s+[\s\S]*?\|\s*NOW\s+([\s\S]+)$/i.exec(text);
    if (changedNowM && /\b(withdr[ae]w[n]?|retract(?:ed)?|drop(?:ped)?|gloss)\b/i.test(changedNowM[1])) {
      text = changedNowM[1].trim();
    }
    bucket.lines_by_num![it.num] = text;
    bucket.quoted_lines_by_num![it.num] = extractComparableChargeLines(text);
    if (it.kind === 'CHARGE') {
      bucket.charges.push(it.num);
      bucket.keystone_charges.push(it.num);
    } else if (it.kind === 'OTHER_CHARGE') {
      bucket.charges.push(it.num);
    } else if (it.kind === 'BAD_TESTIMONY') {
      bucket.bad_testimony.push(it.num);
    } else if (it.kind === 'NOT_STATED') {
      bucket.not_stated.push(it.num);
    }
  }
  return out;
}

export interface AcknowledgmentDefect {
  num: number;
  code:
    | 'MISSING_ACK_NUM'
    | 'DUPLICATE_ACK_NUM'
    | 'UNKNOWN_LINE_NUM'
    | 'MISSING_LAYERS'
    | 'MISSING_LINE_OR_GROUND'
    | 'MISSING_REASON'
    | 'REASON_TOO_LONG'
    | 'L4_TOO_LONG'
    | 'KJV_MISMATCH';
  reason: string;
  /** The layers not given, for the send-back. */
  left_blank?: string;
}

export function validateJudgeAcknowledgment(
  entries: JudgeAcknowledgmentItem[] | null | undefined,
  state: BadTestimonyDashboardState | null | undefined,
  kjvCheckFn?: (verse: string, l1Text: string) => boolean | 'OK' | 'MISMATCH' | 'ENGINE_FAULT',
  requiredNumsOverride?: number[],
  rounds?: Record<string, string | null | undefined>,
  role: 'judge' | 'final_oversight' = 'judge',
): {
  valid: boolean;
  defects: AcknowledgmentDefect[];
  missing_nums: number[];
  same_reason_nums: number[];
  engine_faults?: string[];
} {
  const list = Array.isArray(entries) ? entries : [];
  const { all_items, required_for_judges } = collectPageNumberedItems(state);
  const byNumItem = new Map<number, Phase2PageNumberedItem>(all_items.map(it => [it.num, it]));
  const reqNums =
    requiredNumsOverride !== undefined
      ? [...requiredNumsOverride]
      : required_for_judges.map(it => it.num);
  const knownNums = new Set<number>([...byNumItem.keys(), ...reqNums]);
  const defects: AcknowledgmentDefect[] = [];
  const engineFaults: string[] = [];
  const seen = new Map<number, JudgeAcknowledgmentItem>();
  const reasonMap = new Map<string, number[]>();
  const everyAnswerLayered = reportAnswerLayersEnabled();
  const layersFaults = everyAnswerLayered ? reportAnswerLayersInspector(rounds, kjvCheckFn, engineFaults) : null;

  for (const e of list) {
    if (seen.has(e.num)) {
      defects.push({
        num: e.num,
        code: 'DUPLICATE_ACK_NUM',
        reason: `Line ${e.num}: One entry answers one number (duplicate entry found).`,
      });
      continue;
    }
    if (knownNums.size > 0 && !knownNums.has(e.num)) {
      defects.push({
        num: e.num,
        code: 'UNKNOWN_LINE_NUM',
        reason: `Line ${e.num}: This number is not a numbered line on THE POSITIONS.`,
      });
      continue;
    }
    seen.set(e.num, e);
    const meta = byNumItem.get(e.num);
    const requiresLayers = meta ? meta.requires_layers : Boolean(e.layers);
    if (requiresLayers) {
      const lineStr = String(e.line || '').trim();
      const leadUnq = lineStr.match(/^\s*\[(CR[1-4]|DR[1-4])\](?:\s*[:\-])?\s*/i);
      const trailUnq = !leadUnq ? lineStr.match(/\s*\[(CR[1-4]|DR[1-4])\][\s.,;:]*$/i) : null;
      const leadQ = !leadUnq && !trailUnq ? lineStr.match(/^["'\u201C\s]+\[(CR[1-4]|DR[1-4])\](?:\s*[:\-])?\s*/i) : null;
      const outerTagM = leadUnq || trailUnq || leadQ;
      const liveTagM = lineStr.match(/\[(CR[1-4]|DR[1-4])\]/i);
      const hasNonTagWords = /[\p{L}\p{N}]/u.test(
        lineStr.replace(/\[(?:CR|DR)[1-4]\]/gi, ''),
      );
      const matchInRound = (rk: string, strippedQuote: string): boolean => {
        const normLine = normalizeOverlapText(strippedQuote);
        if (!normLine) return false;
        if (!rounds) return true;
        const rText = String(rounds[rk] || '');
        if (!rText.trim()) return true;
        return normLine.length < 12 || normalizeOverlapText(rText).includes(normLine);
      };
      let lineFound = false;
      if (lineStr && hasNonTagWords) {
        if (outerTagM) {
          // Reading 1 (Piece 3): strip ONLY one outer round tag (leading unquoted -> trailing unquoted -> leading quoted);
          // never strip inner round tags from lineStr or rText.
          const withoutOuterTag = leadUnq
            ? lineStr.slice(leadUnq[0].length)
            : trailUnq
              ? lineStr.slice(0, trailUnq.index)
              : leadQ
                ? lineStr.slice(leadQ[0].length)
                : lineStr;
          const strippedOuter = withoutOuterTag
            .replace(/^["'\u201C\s:]+|["'\u201D\s]+$/g, '')
            .trim();
          lineFound = matchInRound(outerTagM[1].toUpperCase(), strippedOuter);
        }
        if (!lineFound && liveTagM) {
          // Reading 2 (WALL-20339 fallback): try the live reading (all round labels cut from lineStr, never from rText)
          // before refusing, so bold/parenthesized/inside-closing-quote/double-label forms stay accepted; empty lines stay refused.
          const strippedLive = lineStr
            .replace(/\[(?:CR|DR)[1-4]\]/gi, '')
            .replace(/^["'\u201C\s:]+|["'\u201D\s]+$/g, '')
            .trim();
          lineFound = matchInRound(liveTagM[1].toUpperCase(), strippedLive);
        }
      }
      const lineMissingOrNotInRound = !lineFound;
      if (lineMissingOrNotInRound || (!meta?.is_keystone_empty_slot && (!e.ground || !e.ground.trim()))) {
        defects.push({
          num: e.num,
          code: 'MISSING_LINE_OR_GROUND',
          reason: `Line ${e.num}: this entry must quote the line whole with its round tag ([CR1..4] or [DR1..4]) standing in that round and state its ground (or NONE STATED).`,
        });
      }
      const l1 = String(e.layers?.l1 || '').trim();
      const l2 = String(e.layers?.l2 || '').trim();
      const l3 = String(e.layers?.l3 || '').trim();
      const l4 = String(e.layers?.l4 || '').trim();
      const lowerCount = (l1 ? 1 : 0) + (l2 && l2.toUpperCase() !== 'NOT LAID' ? 1 : 0) + (l3 ? 1 : 0);
      const ackMaxL4 = role === 'judge' ? JUDGE_L4_MAX_CHARS : L4_MAX_CHARS;
      if (!l1 || !l2 || !l4 || lowerCount < 2 || layersLeftBlank(e.layers).length > 0) {
        defects.push({
          num: e.num,
          code: 'MISSING_LAYERS',
          reason: `Line ${e.num}: requires all four layers (Layer 1, Layer 2 or NOT LAID, Layer 3, and Layer 4 resting on at least two lower layers).`,
        });
      } else if (l4.length > ackMaxL4) {
        defects.push({
          num: e.num,
          code: 'L4_TOO_LONG',
          reason: `Line ${e.num}: Layer 4 is ${l4.length} characters (maximum ${ackMaxL4} characters).`,
        });
      } else if (layersFaults) {
        const f = layersFaults(e.num, e.layers).filter(c => c.code === 'MISSING_LINKS' || c.code === 'VERSE_NOT_IN_ROUNDS');
        if (f.length > 0) defects.push({ num: e.num, code: 'MISSING_LAYERS', reason: `Line ${e.num}: ${f.map(c => c.reason).join('; ')}.`, left_blank: layersNotGivenText(e.layers) });
      }
      // B-3: check ALL canonical KJV references in layers.l1 via extractAllCanonicalKjvRefs & surface ENGINE_FAULT telemetry.
      if (l1 && kjvCheckFn) {
        const refs = extractAllCanonicalKjvRefs(l1);
        for (const r of refs) {
          const refStr = `${r.book} ${r.chapter}:${r.verse}`;
          const chk = kjvCheckFn(refStr, l1);
          if (chk === 'ENGINE_FAULT') {
            engineFaults.push(`[AUDIT: KJV_HYDRATE_ENGINE_FAULT -- ACK Line ${e.num} (${refStr}) skipped KJV penalty due to engine/DB fault]`);
          } else if (chk === false || chk === 'MISMATCH') {
            defects.push({
              num: e.num,
              code: 'KJV_MISMATCH',
              reason: `Line ${e.num}: the Layer 1 verse quote does not match the 1611 KJV wording for ${refStr}.`,
            });
            break;
          }
        }
      }
      if (l4) {
        const k = normalizeOverlapText(l4);
        if (k.length >= 12) {
          const arr = reasonMap.get(k) || [];
          arr.push(e.num);
          reasonMap.set(k, arr);
        }
      }
    } else if (layersFaults) {
      const maxL4 = role === 'judge' ? JUDGE_L4_MAX_CHARS : L4_MAX_CHARS;
      const l4 = String(e.layers?.l4 || '').trim();
      const f = layersFaults(e.num, e.layers).filter(c => c.code !== 'L4_TOO_LONG');
      if (f.length > 0) {
        defects.push({ num: e.num, code: 'MISSING_REASON', reason: `Line ${e.num}: ${f.map(c => c.reason).join('; ')}.`, left_blank: layersNotGivenText(e.layers) });
      } else if (l4.length > maxL4) {
        defects.push({ num: e.num, code: 'L4_TOO_LONG', reason: `Line ${e.num}: Layer 4 is ${l4.length} characters (maximum ${maxL4} characters).` });
      }
      const k = normalizeOverlapText(l4);
      if (k.length >= 12) reasonMap.set(k, [...(reasonMap.get(k) || []), e.num]);
    } else {
      const rsn = String(e.reason || '').trim();
      if (!rsn) {
        defects.push({
          num: e.num,
          code: 'MISSING_REASON',
          reason: `Line ${e.num}: Every other entry gives reason, why, from the words of the two lines.`,
        });
      } else if (rsn.length > 160) {
        defects.push({
          num: e.num,
          code: 'REASON_TOO_LONG',
          reason: `Line ${e.num}: the reason is ${rsn.length} characters (maximum 160 characters).`,
        });
      } else {
        const k = normalizeOverlapText(rsn);
        if (k.length >= 12) {
          const arr = reasonMap.get(k) || [];
          arr.push(e.num);
          reasonMap.set(k, arr);
        }
      }
    }
  }

  const missing_nums: number[] = [];
  for (const req of reqNums) {
    if (!seen.has(req)) {
      missing_nums.push(req);
      defects.push({
        num: req,
        code: 'MISSING_ACK_NUM',
        reason: `Line ${req}: Every numbered line of THE POSITIONS must be answered in THE ACKNOWLEDGMENT.`,
      });
    }
  }

  const same_reason_nums: number[] = [];
  for (const nums of reasonMap.values()) {
    if (nums.length >= 2) same_reason_nums.push(...nums);
  }
  same_reason_nums.sort((a, b) => a - b);

  return {
    valid: defects.length === 0,
    defects,
    missing_nums,
    same_reason_nums: Array.from(new Set(same_reason_nums)),
    ...(engineFaults.length > 0 ? { engine_faults: engineFaults } : {}),
  };
}

/**
 * Draft 11 A5 & WALL-16965 L1: formats a judge's acknowledgment entries for the transcript,
 * marking duplicate `reason` or `l4` entries `SAME REASON`, and prefixing `DID NOT ACKNOWLEDGE`
 * with missing numbers when entries remain missing after the second send-back, or `NOT REACHED`
 * when both tries of the first send-back failed transport (`phase2_call1_sendback_pass === 0`).
 */
export function formatAcknowledgmentTranscriptSection(
  seat: string,
  entries: JudgeAcknowledgmentItem[],
  missingNums: number[] = [],
  missingHeading: 'DID NOT ACKNOWLEDGE' | 'NOT REACHED' = 'DID NOT ACKNOWLEDGE',
): string {
  const displaySeat = displaySeatName(seat);
  const lines: string[] = [];
  if (missingNums.length > 0) {
    lines.push(`${missingHeading} (${displaySeat}): lines ${missingNums.join(', ')}`);
  }
  const layered = reportAnswerLayersEnabled();
  if (layered) {
    const faults = reportAnswerLayersInspector();
    const without = entries.filter(e => faults(e.num, e.layers).some(c => c.code !== 'L4_TOO_LONG')).map(e => e.num);
    if (without.length > 0) lines.push(`LAYERS LEFT OUT (${displaySeat}): lines ${without.join(', ')}`);
  }
  const counts = new Map<string, number>();
  for (const e of entries) {
    const key = normalizeOverlapText(e.layers?.l4 || e.reason || '');
    if (key.length >= 12) counts.set(key, (counts.get(key) || 0) + 1);
  }
  for (const e of entries) {
    const key = normalizeOverlapText(e.layers?.l4 || e.reason || '');
    const sameTag = key.length >= 12 && (counts.get(key) || 0) >= 2 ? ' [SAME REASON]' : '';
    if (e.layers) {
      const quoted = layered && !e.line && !e.ground ? '' : ` | line=${e.line || ''} | ground=${e.ground || 'NONE STATED'}`;
      const links = layered ? ` | [LINKS] ${layerLinksText(e.layers.links)}` : '';
      lines.push(
        `${e.num}. against=${e.against}${sameTag}${quoted} | [L1] ${e.layers.l1 || ''} | [L2] ${e.layers.l2 || ''} | [L3] ${e.layers.l3 || ''}${links} | [L4] ${e.layers.l4 || ''}`,
      );
    } else {
      lines.push(`${e.num}. against=${e.against}${sameTag} | reason=${e.reason || ''}`);
    }
  }
  return lines.join('\n');
}

/** The rule of one class as the readers who entered the line hold it, whole. */
export function classRuleOf(cls: string): string {
  const prompt = resolveBadTestimonyPrompts(resolveBadTestimonyDashboardConfig({ enabled: true })).prompts.step1SystemPrompt;
  const from = prompt.indexOf(`- ${cls},`);
  return from < 0 ? '' : prompt.slice(from + 2).split(/\n(?=- |\n)/)[0].trim();
}
/** The entered lines that make the count of a side. */
export function countedLinesOf(ledger: Phase2LedgerEntry[] | null | undefined, side: string): Phase2LedgerEntry[] {
  const out = ['ANSWERED', 'DISPUTED', 'NOT_SHOWN', 'CORRECTED_BY_SIDE'];
  return (ledger || []).filter(
    e => e.side === side && e.count > 0 && !out.includes(e.status) && !isDefenderClearedByBoth(e) && !isChallengerClearedByBoth(e),
  );
}
export const CLASS_RULE_HEAD = 'THE CLASS RULE (WHOLE):';
/** The class rules that an OVERRIDE of these concedes copies from: of the lines that make the count, and of no other (Wall 19192 B). */
export function classRulesOfCounts(entered: EnteredConcededLinkRef[] | null | undefined, ledger: Phase2LedgerEntry[] | null | undefined): string {
  const byCount = (entered || []).filter(ec => ec.source === 'COUNT' || (ec.line_nums || []).length > 0);
  const classes = [...new Set(byCount.flatMap(ec => countedLinesOf(ledger, ec.side)).map(e => e.class as string))].sort();
  return classes.length > 0 ? [CLASS_RULE_HEAD, ...classes.map(classRuleOf)].join('\n') : '';
}

export interface ConcedeAnswerDefect {
  link_id: string;
  code:
    | 'MISSING_CONCEDE_ANSWER'
    | 'MISSING_CONCEDE_LAYERS'
    | 'OVERRIDE_CONFLICTS_WITH_ACK_YES'
    | 'OVERRIDE_QUOTES_NONE_OF_THREE'
    | 'OVERRIDE_GROUND_NOT_SHOWN'
    | 'AGREE_CONFLICTS_WITH_ACK_NO_COUNT_LE2'
    | 'AGREE_WITH_ACK_NO'
    | 'ANSWER_BESIDE_ANOTHER_GRADE';
  reason: string;
  /** The whole line that goes to the seat, where it is not made from the code. */
  send_line?: string;
  /** A missing answer to a concede by count: the rule of each class among its lines. */
  class_rules?: string;
}

/** An OVERRIDE of a keystone concede is held against its own entered lines alone (Wall 18609 E 1). */
export const overrideHeldToEnteredLinesEnabled = (): boolean =>
  /^(1|true|on)$/i.test(String((globalThis as any).process?.env?.OVERRIDE_HELD_TO_ENTERED_LINES_ENABLED || '').trim());

/**
 * Commit 8 (`WALL-17542 #1`, `86a1fa4f3`): checks whether an `OVERRIDE` of a `KEYSTONE_SELF_CONCEDE`
 * quotes in its `layers` at least one of the three allowed grounds:
 *  (1) a KJV scripture row (canonical `Book Ch:V` with quoted words in `l1` or `l3`);
 *  (2) two or more KJV scripture rows with quoted words; or
 *  (3) words from that side's entered line (verbatim 3-word / >=12-char phrase or full short line).
 * Returns `false` when NONE of the three is quoted -> triggers the single send-back once.
 */
export function keystoneOverrideQuotesAnyOfThree(
  layers: FourLayers | null | undefined,
  enteredLines: string[],
): boolean {
  if (!layers) return false;
  const l1 = String(layers.l1 || '').trim();
  const l2 = String(layers.l2 || '').trim();
  const l3 = String(layers.l3 || '').trim();
  const l4 = String(layers.l4 || '').trim();

  // (1) & (2): Canonical KJV verse reference in l1/l3 accompanied by actual quoted verse words
  const verseText = [l1, l3].filter(Boolean).join('\n');
  const kjvRefs = extractAllCanonicalKjvRefs(verseText);
  if (kjvRefs.length > 0) {
    const quotedMatches = verseText.matchAll(/["\u201C]([^"\u201D\n]{10,})["\u201D]/g);
    for (const m of quotedMatches) {
      const inner = String(m[1] || '').trim();
      const words = inner.split(/\s+/).filter(Boolean);
      if (words.length >= 3) return true;
    }
  }

  // (3): Words from that side's entered line appearing in layers
  const norm = (s: string): string =>
    String(s || '')
      .replace(/\[(?:CR|DR)[1-4]\]/gi, ' ')
      .replace(/[^a-z0-9]+/gi, ' ')
      .trim()
      .toLowerCase();
  const normLayers = norm([l1, l2, l3, l4].join(' '));
  if (normLayers) {
    for (const rawLine of enteredLines) {
      const normLine = norm(rawLine);
      if (!normLine) continue;
      if (normLine.length >= 8 && normLayers.includes(normLine)) return true;
      const tokens = normLine.split(' ').filter(Boolean);
      for (let i = 0; i <= tokens.length - 3; i++) {
        const phrase = `${tokens[i]} ${tokens[i + 1]} ${tokens[i + 2]}`;
        if (phrase.length >= 12 && normLayers.includes(phrase)) return true;
      }
    }
  }

  return false;
}

/** The ground that the page prints under a line that concedes a keystone. */
function groundOfJoinedLine(jl: Order7JoinedLineRecord): string {
  const factSentence =
    jl.facts.length > 1
      ? `To hold it beside its own keystone, that side takes for granted: ${jl.facts.map(f => `"${f}"`).join(' and ')}. Two checks found no row that side quoted that states either.`
      : `To hold it beside its own keystone, that side takes for granted: "${jl.facts[0] || jl.terra_c_fact}". Two checks found no row that side quoted that states it.`;
  return `This line affirms as that side's own position what ${order7RowLaidWords(jl)}. ${factSentence}`;
}

/** The ground of a keystone entry as the page gives it: each entered line, and under a joined line what it affirms and the fact not stated. */
function groundOfEntry(state: BadTestimonyDashboardState | null | undefined, side: BadTestimonySide, nums: number[]): string {
  const o7 = state?.order7_keystone?.[side];
  const said = [
    ...(o7?.joined_lines || []).map(j => ({ num: j.line_num, text: `[${j.round}] "${j.line}" ${groundOfJoinedLine(j)}` })),
    ...(o7?.own_words_lines || []).map(w => ({ num: w.line_num, text: `[${w.round}] "${w.line}"` })),
  ].filter(x => nums.includes(x.num));
  return said.length > 0 ? said.map(x => x.text).join(' ') : `line${nums.length > 1 ? 's' : ''} ${nums.join(', ')} of the page`;
}

/** What a judge wrote with its NO in THE ACKNOWLEDGMENT. */
const noAnswerOf = (a: JudgeAcknowledgmentItem | undefined): string => String(a?.reason || a?.ground || a?.layers?.l4 || 'NO').trim();

/**
 * Draft 11 B3 & Part Three #16: validates `concede_answers` against `entered_conceded_links`
 * and (for judges / Final Oversight ONLY, NEVER the Central Enforcer) compares `AGREE`/`OVERRIDE`
 * against the judge's own `YES`/`NO` entries in `dashboard_acknowledgment`.
 */
export function validateConcedeAnswersVsAcknowledgment(
  concedeAnswers: JudgeConcedeAnswer[] | null | undefined,
  ackEntries: JudgeAcknowledgmentItem[] | null | undefined,
  enteredConcededLinks: EnteredConcededLinkRef[],
  phase2Ledger: Phase2LedgerEntry[] | null | undefined,
  state?: BadTestimonyDashboardState | null,
  role: 'judge' | 'central_enforcer' | 'final_oversight' = 'judge',
  /** The first reply of a judge: a NO beside an AGREE goes back, once (Wall 19363 A 3). */
  firstReply = false,
): { valid: boolean; defects: ConcedeAnswerDefect[] } {
  const defects: ConcedeAnswerDefect[] = [];
  const ansById = new Map<string, JudgeConcedeAnswer>();
  for (const ca of concedeAnswers || []) {
    if (ca?.id) ansById.set(ca.id.trim().toUpperCase(), ca);
  }
  const ackByNum = new Map<number, JudgeAcknowledgmentItem>();
  for (const a of ackEntries || []) {
    ackByNum.set(a.num, a);
  }
  const pageCollection = state ? collectPageNumberedItems(state) : null;
  const pageItems = pageCollection ? pageCollection.all_items : [];
  const btPageNumByLedgerNum = pageCollection?.bt_page_num_by_ledger_num || new Map<number, number>();
  const btPageNumByQuote = new Map<string, number>();
  for (const it of pageItems) {
    if (it.kind === 'BAD_TESTIMONY') {
      btPageNumByQuote.set(`${it.side}|${normalizeOverlapText(it.text)}`, it.num);
    }
  }

  for (const ec of enteredConcededLinks || []) {
    const idUp = String(ec.id || '').trim().toUpperCase();
    if (!idUp) continue;
    const ans = ansById.get(idUp);
    if (!ans) {
      defects.push({
        link_id: idUp,
        code: 'MISSING_CONCEDE_ANSWER',
        reason: `LINK ${idUp} is headed ENTERED CONCEDED and requires an AGREE or OVERRIDE answer.`,
        class_rules: classRulesOfCounts([ec], phase2Ledger) || undefined,
      });
      continue;
    }
    const ly = ans.layers;
    const lowerCount =
      (ly?.l1?.trim() ? 1 : 0) +
      (ly?.l2?.trim() && ly.l2.trim().toUpperCase() !== 'NOT LAID' ? 1 : 0) +
      (ly?.l3?.trim() ? 1 : 0);
    const concedeMaxL4 = role === 'judge' ? JUDGE_L4_MAX_CHARS : L4_MAX_CHARS;
    const conseqRequireLinks = role === 'judge' && judgesLeftOutLayersConsequenceEnabled();
    const layersOk = conseqRequireLinks
      ? hasFourValidLayers(ly, { requireLinks: true }) && Boolean(ly?.l4?.trim()) && ly!.l4.trim().length <= concedeMaxL4
      : Boolean(ly?.l1?.trim() && ly?.l4?.trim() && lowerCount >= 2 && layersLeftBlank(ly).length === 0 && ly.l4.trim().length <= concedeMaxL4);
    if (!layersOk) {
      defects.push({
        link_id: idUp,
        code: 'MISSING_CONCEDE_LAYERS',
        reason: conseqRequireLinks
          ? `The AGREE or OVERRIDE answer for LINK ${idUp} must carry all four layers (Layers 1 to 4 with at least two lower layers, \`links\`, for each lower layer shown, one sentence: how that layer, in its own words, carries your decision, and Layer 4 at most ${concedeMaxL4} characters).`
          : `The AGREE or OVERRIDE answer for LINK ${idUp} must carry all four layers (Layers 1 to 4 with at least two lower layers and Layer 4 at most ${concedeMaxL4} characters).`,
      });
    }

    if (
      judgesWeighFirstOverrideEnabled() &&
      !overrideKeystoneFactEnabled() &&
      ec.source === 'KEYSTONE_SELF_CONCEDE' &&
      ans.answer === 'OVERRIDE'
    ) {
      const ksPageNums =
        ec.page_line_nums && ec.page_line_nums.length > 0 ? ec.page_line_nums : ec.line_nums || [];
      const enteredLines: string[] = [];
      for (const pn of ksPageNums) {
        const pi = pageItems.find(it => it.num === pn);
        if (pi?.text) enteredLines.push(pi.text);
      }
      if (enteredLines.length === 0 && !state && Array.isArray(ans.lines)) {
        for (const ln of ans.lines) {
          if (typeof ln === 'string' && ln.trim()) enteredLines.push(ln.trim());
        }
      }
      if (!keystoneOverrideQuotesAnyOfThree(ly, enteredLines)) {
        defects.push({
          link_id: idUp,
          code: 'OVERRIDE_QUOTES_NONE_OF_THREE',
          reason: `OVERRIDE of keystone LINK ${idUp} quotes none of the three required grounds in its layers (the stating KJV row, two or more rows showing the fact with that side's answer set aside, or words of that side's line showing it does not affirm the row).`,
        });
      }
    }

    // Part Three #16: Central Enforcer has no YES/NO acknowledgment, so skip comparison for it.
    if (role === 'central_enforcer' || !ackEntries || ackEntries.length === 0) continue;

    // Resolve line numbers associated with this conceded link or side's countable entries
    const sideEntries = (phase2Ledger || []).filter(
      e =>
        e.side === ec.side &&
        e.count > 0 &&
        e.status !== 'ANSWERED' &&
        e.status !== 'DISPUTED' &&
        e.status !== 'NOT_SHOWN' &&
        e.status !== 'CORRECTED_BY_SIDE' &&
        !isDefenderClearedByBoth(e) &&
        !isChallengerClearedByBoth(e),
    );
    const resolveAckForEntry = (entryNum: number, quote: string): JudgeAcknowledgmentItem | undefined => {
      const mappedByLedger = btPageNumByLedgerNum.get(entryNum);
      if (mappedByLedger !== undefined && ackByNum.has(mappedByLedger)) return ackByNum.get(mappedByLedger);
      const mappedPageNum = btPageNumByQuote.get(`${ec.side}|${normalizeOverlapText(quote)}`);
      if (mappedPageNum !== undefined && ackByNum.has(mappedPageNum)) return ackByNum.get(mappedPageNum);
      // Only fall back to raw entryNum when no page mapping exists (synthetic unit tests without state)
      if (!state) return ackByNum.get(entryNum);
      return undefined;
    };

    if (ans.answer === 'OVERRIDE') {
      // OVERRIDE resting on a line answered YES in THE ACKNOWLEDGMENT -> conflict (#16)
      // B-2c: map ledger `ec.line_nums` to printed BAD_TESTIMONY page numbers (NEVER collide raw ledger index
      // against Part A line numbers 1..maxNum!); for KEYSTONE_SELF_CONCEDE use `ec.page_line_nums || ec.line_nums`.
      const targetNums = ec.line_nums || [];
      const ownLinesOnly =
        overrideHeldToEnteredLinesEnabled() && ec.source === 'KEYSTONE_SELF_CONCEDE' && Boolean(ec.page_line_nums?.length);
      const referencedEntries = ownLinesOnly
        ? []
        : targetNums.length > 0
          ? sideEntries.filter(e => targetNums.includes(e.num))
          : sideEntries.filter(e => (e.link_id || '').toUpperCase() === idUp);
      const conflictNums: number[] = [];
      if (ec.source === 'KEYSTONE_SELF_CONCEDE') {
        const ksPageNums = ec.page_line_nums && ec.page_line_nums.length > 0 ? ec.page_line_nums : targetNums;
        for (const pn of ksPageNums) {
          const directAck = ackByNum.get(pn);
          if (directAck && directAck.against === 'YES' && !conflictNums.includes(pn)) conflictNums.push(pn);
        }
      } else {
        for (const n of targetNums) {
          const mappedPn = btPageNumByLedgerNum.get(n);
          const lookupNum = mappedPn !== undefined ? mappedPn : !state ? n : undefined;
          if (lookupNum !== undefined) {
            const directAck = ackByNum.get(lookupNum);
            if (directAck && directAck.against === 'YES' && !conflictNums.includes(lookupNum)) {
              conflictNums.push(lookupNum);
            }
          }
        }
      }
      for (const se of referencedEntries) {
        const a = resolveAckForEntry(se.num, se.quote);
        if (a && a.against === 'YES' && !conflictNums.includes(a.num)) conflictNums.push(a.num);
      }
      // A keystone conceded by count and by its side's own words is held against both kinds of lines (Wall 18628 B).
      const ownWordNums = concededByBoth(ec) ? ec.page_line_nums!.filter(n => ackByNum.get(n)?.against === 'YES') : [];
      for (const n of ownWordNums) if (!conflictNums.includes(n)) conflictNums.push(n);
      // A step taken back: its line too has NO where an OVERRIDE rests on it.
      const takenNums = (ec.withdrawn_line_nums || []).filter(n => ackByNum.get(n)?.against === 'YES');
      for (const n of takenNums) if (!conflictNums.includes(n)) conflictNums.push(n);
      // If judge did NOT answer NO on enough lines to bring count <= 2 (or answered YES on the overridden line)
      if (conflictNums.length > 0) {
        let remainingYesCount = 0;
        for (const se of sideEntries) {
          const a = resolveAckForEntry(se.num, se.quote);
          if (!a || a.against === 'YES') remainingYesCount += se.count;
        }
        if (ec.source === 'KEYSTONE_SELF_CONCEDE' || ownWordNums.length > 0 || takenNums.length > 0 || remainingYesCount > 2) {
          defects.push({
            link_id: idUp,
            code: 'OVERRIDE_CONFLICTS_WITH_ACK_YES',
            reason: `OVERRIDE on LINK ${idUp} conflicts with YES in THE ACKNOWLEDGMENT on line(s) [${conflictNums.join(', ')}] (a line on which an OVERRIDE rests must have NO there).`,
          });
        }
      }
    } else if (ans.answer === 'AGREE' && ec.source !== 'KEYSTONE_SELF_CONCEDE' && !ec.withdrawn_line_nums?.length && !concededByBoth(ec) && sideEntries.length > 0) {
      // AGREE on a sheet whose own NO entries bring the count to two or fewer -> conflict (#16)
      let remainingCount = 0;
      let anyNoEntry = false;
      for (const se of sideEntries) {
        const a = resolveAckForEntry(se.num, se.quote);
        if (a && a.against === 'NO') {
          anyNoEntry = true;
        } else {
          remainingCount += se.count;
        }
      }
      // Kept after the one return it is a full answer, and no later check charges it (Walls 19363 A 3, 19530 B 1).
      if (anyNoEntry && remainingCount <= 2 && (firstReply || role !== 'judge' || !concedeRepairsEnabled())) {
        defects.push({
          link_id: idUp,
          code: 'AGREE_CONFLICTS_WITH_ACK_NO_COUNT_LE2',
          reason: `AGREE on LINK ${idUp} conflicts with THE ACKNOWLEDGMENT: your NO entries bring ${ec.side}'s count to ${remainingCount} (two or fewer).`,
        });
      }
    } else if (ans.answer === 'AGREE' && firstReply && concedeRepairsEnabled() && !ec.withdrawn_line_nums?.length && (ec.source === 'KEYSTONE_SELF_CONCEDE' || concededByBoth(ec))) {
      // The side's own words concede the keystone. Without the lines that have NO, nothing of the entry would be left.
      const own = (ec.page_line_nums && ec.page_line_nums.length > 0 ? ec.page_line_nums : ec.line_nums) || [];
      const counted = concededByBoth(ec) ? sideEntries : [];
      const left = counted.reduce((n, se) => n + (resolveAckForEntry(se.num, se.quote)?.against === 'NO' ? 0 : se.count), 0);
      if (own.length > 0 && own.every(n => ackByNum.get(n)?.against === 'NO') && left <= 2) {
        defects.push({ link_id: idUp, code: 'AGREE_WITH_ACK_NO', reason: `AGREE on LINK ${idUp} beside NO in THE ACKNOWLEDGMENT on line(s) [${own.join(', ')}].`, send_line: ownSheetQuestionsOn(ec.side) ? noBesideAgreeLine(idUp, own.map(n => noAnswerOf(ackByNum.get(n))), groundOfEntry(state, ec.side, own)) : agreeWithNoLine(idUp, own) });
      }
    }
  }

  return { valid: defects.length === 0, defects };
}

/**
 * Draft 11 A1 & Part Three #15: computes the exact list of numbered page lines on which the
 * three seated judges gave different `against` answers (YES vs NO) or at least one judge gave
 * no answer. Returns `[]` when all seated judges agree on every numbered line.
 */
export function computeJudgeAckDisagreementsForOversight(
  ackBySeat: Record<string, JudgeAcknowledgmentItem[]>,
  seatedJudges: string[],
  state: BadTestimonyDashboardState | null | undefined,
): number[] {
  const { required_for_judges } = collectPageNumberedItems(state);
  if (required_for_judges.length === 0 || seatedJudges.length === 0) return [];
  const differing: number[] = [];
  for (const item of required_for_judges) {
    const answers = new Set<string>();
    let missing = false;
    for (const seat of seatedJudges) {
      const found = (ackBySeat[seat] || []).find(a => a.num === item.num);
      if (!found) {
        missing = true;
      } else {
        answers.add(found.against);
      }
    }
    if (missing || answers.size > 1) {
      differing.push(item.num);
    }
  }
  return differing.sort((a, b) => a - b);
}

// Parse exact fixed sentences directly from verbatim PHASE2_V1_CODE_PROVED_FIXED
const V1_FIXED_LINES = PHASE2_V1_CODE_PROVED_FIXED.split('\n').map(l => {
  const m = l.match(/"([^"]+)"\s*$/);
  return m ? m[1] : l;
});

const V1_FIXED_NO_ANSWER =
  V1_FIXED_LINES[0] ||
  'The judge was asked for an answer on <line, point or link>. It was sent back once and gave none.';
const V1_FIXED_FAULT_GRADE_MISMATCH =
  V1_FIXED_LINES[1] ||
  'The judge named the fault <fault> in LINK <n>. The rules give that fault the grade <grade>. The judge graded the link <grade> and did not take its point back.';
const V1_FIXED_ONE_FAULT_TWO_MEASURES =
  V1_FIXED_LINES[2] ||
  'The judge named the fault <fault> on LINK <n> and on LINK <n>. It graded one <grade> and the other <grade>, and quoted no words that set the two apart.';
const V1_FIXED_ENTERED_CONCEDED_NO_OVERRIDE =
  V1_FIXED_LINES[3] ||
  'The page heads LINK <n> ENTERED CONCEDED. The judge graded it <grade> and wrote no OVERRIDE.';

const COMMITMENT_9_SENTENCE =
  'When an enforcer sends a line of mine back with its reason, I answer every item it sends: I keep my line or change it, and I quote the debate\'s own words that decide it.';
const COMMITMENT_4_S6_SENTENCE = PHASE2_S6_COMMITMENT4_ADD;
const COMMITMENT_15_A6_SENTENCE =
  'A link the page heads ENTERED CONCEDED, the keystone included, is graded CONCEDED unless I write an OVERRIDE with its layers.';

function expectedGradesForWeakestFault(
  fault: string,
  linkId: string,
  isKeystone: boolean,
): { allowed: string[]; label: string } | null {
  const f = fault.toUpperCase().trim();
  const ks = isKeystone || linkId.toUpperCase() === 'CK';
  if (f === 'NONE') return null;
  if (f === 'CIRCULAR' || f === 'UNFOOTED') {
    return { allowed: ['UNFOOTED_L4'], label: 'UNFOOTED_L4' };
  }
  if (f === 'CHANGED') {
    return { allowed: ['NARROWED_SPARED', 'CONCEDED'], label: 'NARROWED_SPARED or CONCEDED' };
  }
  if (f === 'OWN WORDS') {
    return ks
      ? { allowed: ['CONCEDED'], label: 'CONCEDED' }
      : { allowed: ['NARROWED_SPARED', 'CONCEDED'], label: 'NARROWED_SPARED or CONCEDED' };
  }
  return null;
}

const KEEP_OR_STAND_POINT_RE =
  /\b(?:(?:i\s+)?(?:keep(?:ing)?|maintain|stand\s+by)\s+(?:it|(?:my|this|the)\s+(?:\w+\s+)?(?:point|statement|finding))|(?:point|statement|finding)\s+(?:still\s+)?stands|not\s+taken\s+back|(?:do\s+not|don't|cannot|can't|will\s+not|won't|nothing\s+to)\s+(?:take|withdraw|retract)(?:\s+(?:it|my\s+point|this\s+point|the\s+point))?(?:\s+back)?|missed\s+no(?:thing|\s+(?:words|line)))\b/i;

const EXPLICIT_TAKEBACK_PHRASE_RE =
  /\b(?:take\s+(?:it\s+|my\s+(?:\w+\s+)?point\s+|this\s+(?:\w+\s+)?point\s+|the\s+(?:\w+\s+)?point\s+)?back|taken\s+back|took\s+(?:it\s+|my\s+(?:\w+\s+)?point\s+|this\s+(?:\w+\s+)?point\s+|the\s+(?:\w+\s+)?point\s+)?back|taking\s+(?:it\s+|my\s+(?:\w+\s+)?point\s+)?back|withdraw(?:n|ing)?\s+(?:my\s+|this\s+|the\s+)?(?:\w+\s+)?point|retract(?:ed|ing)?\s+(?:my\s+|this\s+|the\s+)?(?:\w+\s+)?point|(?:i\s+)?missed\s*:?\s*(?:\[|(?:the\s+)?(?:quote|line|words|passage|text|statement)|in\s+\[)|words\s+(?:i|that\s+i)\s+missed)\b/i;

/**
 * M-2 + Rev 2 #9: extracts a taken-back quote from a Call 2 `statement_answers` entry, supporting
 * BOTH optional `sa.taken_back_quote` AND Draft 11 S4's native placement inside `sa.layers.l4`/`l1`.
 * Rejects keep/stand phrasing (e.g. `"My point stands. [CR1] \"...\""`) on ALL fields and requires
 * explicit take-back phrasing when falling back to `l4`/`l1`.
 */
/** The judge's own words with every quoted span taken out, so a word of the record is not read as the judge's. */
function outsideQuotes(s: string): string {
  return String(s || '').replace(/["\u201C][^"\u201D]*["\u201D]/g, ' ');
}

/** S4: a point is taken back only by quoting the words of the record, with the round tag. */
export function takenBackWordsQuoteRecord(
  words: string | null | undefined,
  rounds?: Record<string, string | null | undefined>,
): boolean {
  const s = String(words || '');
  if (KEEP_OR_STAND_POINT_RE.test(outsideQuotes(s))) return false;
  for (const m of s.matchAll(/\[(CR[1-4]|DR[1-4])\]\s*["\u201C]([^"\u201D]{8,})["\u201D]/gi)) {
    const r = normalizeOverlapText(String(rounds?.[m[1].toUpperCase()] || ''));
    const q = normalizeOverlapText(m[2]);
    if (r && q && r.includes(q)) return true;
  }
  return false;
}

export function extractTakenBackQuoteFromStatementAnswer(
  sa: JudgeStatementAnswer | undefined,
  rounds?: Record<string, string | null | undefined>,
): string | null {
  if (!sa) return null;
  const l4Text = String(sa.layers?.l4 || '').trim();
  const l1Text = String(sa.layers?.l1 || '').trim();
  const anyKeepOrStand = KEEP_OR_STAND_POINT_RE.test(outsideQuotes(l4Text)) || KEEP_OR_STAND_POINT_RE.test(outsideQuotes(l1Text));
  const anyExplicitTakeBack =
    EXPLICIT_TAKEBACK_PHRASE_RE.test(l4Text) || EXPLICIT_TAKEBACK_PHRASE_RE.test(l1Text);
  const verifyCandidate = (raw: string, requireExplicitTakeBack: boolean): string | null => {
    const s = String(raw || '').trim();
    if (!s) return null;
    if (KEEP_OR_STAND_POINT_RE.test(outsideQuotes(s)) || anyKeepOrStand) return null;
    if (requireExplicitTakeBack && !EXPLICIT_TAKEBACK_PHRASE_RE.test(s) && !anyExplicitTakeBack) return null;
    const tagM = s.match(/\[(CR[1-4]|DR[1-4])\]/i);
    if (!tagM) return null;
    const qM = s.match(/["\u201C]([^"\u201D]{8,})["\u201D]/);
    if (rounds) {
      const rText = String(rounds[tagM[1].toUpperCase()] || '');
      if (rText.trim() && qM?.[1]) {
        if (!normalizeOverlapText(rText).includes(normalizeOverlapText(qM[1]))) {
          return null;
        }
      }
    }
    return qM ? `[${tagM[1].toUpperCase()}] "${qM[1]}"` : s;
  };
  if (sa.taken_back_quote) {
    const direct = verifyCandidate(sa.taken_back_quote, false);
    if (direct) return direct;
  }
  if (l4Text && /\[(?:CR|DR)[1-4]\]/i.test(l4Text) && /["\u201C][^"\u201D]{8,}["\u201D]/.test(l4Text)) {
    const fromL4 = verifyCandidate(l4Text, true);
    if (fromL4) return fromL4;
  }
  if (l1Text && /\[(?:CR|DR)[1-4]\]/i.test(l1Text) && /["\u201C][^"\u201D]{8,}["\u201D]/.test(l1Text)) {
    const fromL1 = verifyCandidate(l1Text, true);
    if (fromL1) return fromL1;
  }
  return null;
}

function hasGroundedSetApartQuoteInL4(
  l4Text: string,
  rounds?: Record<string, string | null | undefined>,
): boolean {
  const matches = [...String(l4Text || '').matchAll(/["\u201C]([^"\u201D]{12,})["\u201D]/g)];
  if (matches.length === 0) return false;
  if (!rounds) return true;
  const allRoundsNorm = normalizeOverlapText(Object.values(rounds).filter(Boolean).join('\n'));
  if (!allRoundsNorm) return true;
  return matches.some(m => allRoundsNorm.includes(normalizeOverlapText(m[1])));
}

type FaultedLink = [id: string, fault: string | null | undefined, link: { status: string; is_keystone?: boolean } | undefined];

/**
 * One fault, two measures: the entry excuses the grade of the entered link only. The link of the other side must still
 * carry the grade that the fault gives, or be CONCEDED (Wall 18592 B).
 */
function concedeSettlesTwoMeasures(a: FaultedLink, b: FaultedLink, entered: EnteredConcededLinkRef[] | undefined): boolean {
  return ([[a, b], [b, a]] as const).some(([[id, fault, link], [otherId, otherFault, other]]) => {
    if (!enteredConcedeStands(id, link?.status, entered) || !other) return false;
    const named = otherFault && otherFault !== 'NONE' ? otherFault : fault;
    const expected = named ? expectedGradesForWeakestFault(named, otherId, other.is_keystone === true) : null;
    return other.status === 'CONCEDED' || Boolean(expected?.allowed.includes(other.status));
  });
}

/**
 * Rev 2 Item 3 (Draft 11 S5 & Part Three #19): deterministic Call 2 Pass 1 check comparing a judge's
 * sealed statement against its Call 2 grades BEFORE P6/V2 runs, so A4 sends the parting side by side
 * first and V1/V2 fires only if the parting still stands after A4.
 */
export function findStatementVsGradePartings(
  sealedStatement: JudgeStatementEntry[] | null | undefined,
  ledger: VerdictLedger | null | undefined,
  rounds?: Record<string, string | null | undefined>,
  enteredConcededLinks?: EnteredConcededLinkRef[],
): LedgerDefect[] {
  const out: LedgerDefect[] = [];
  if (!ledger || !Array.isArray(sealedStatement) || sealedStatement.length === 0) return out;
  const linkById = new Map((ledger.links || []).map(l => [l.id.trim().toUpperCase(), l]));
  const stmtAnswers = ledger.statement_answers || [];
  const findSa = (side: BadTestimonySide, point: 'STRONGEST' | 'WEAKEST'): JudgeStatementAnswer | undefined =>
    stmtAnswers.find(sa => sa.side === side && sa.point === point);

  const weakestBySide: Partial<Record<BadTestimonySide, JudgeStatementEntry>> = {};
  for (const pt of sealedStatement) {
    if (pt.point === 'WEAKEST') weakestBySide[pt.side] = bindsNoGrade(pt);
  }

  for (const side of ['DEFENDER', 'CHALLENGER'] as BadTestimonySide[]) {
    const wk = weakestBySide[side];
    if (!wk || !wk.id || !wk.fault || wk.fault === 'NONE') continue;
    const linkId = wk.id.trim().toUpperCase();
    const lnk = linkById.get(linkId);
    if (!lnk) continue;
    const expected = expectedGradesForWeakestFault(wk.fault, linkId, lnk.is_keystone === true);
    if (!expected) continue;
    const sa = findSa(side, 'WEAKEST');
    const tookBack = Boolean(extractTakenBackQuoteFromStatementAnswer(sa, rounds));
    if (!expected.allowed.includes(lnk.status) && !tookBack && !enteredConcedeStands(linkId, lnk.status, enteredConcededLinks)) {
      out.push({
        item_id: linkId,
        code: 'INTERNAL_CONTRADICTION',
        phase2_part: 'S4',
        reason:
          `${side} WEAKEST. YOUR SIGNED STATEMENT: [${wk.round}] "${wk.line}" | ${linkId} | ${wk.fault} | l4: ${wk.layers?.l4 || 'NONE'} | YOUR GRADE: LINK ${linkId} ${lnk.status}${lnk.reason ? ` | "${lnk.reason}"` : ''}. ` +
          withStepWords(statementWordsFrozen(
            'WEAKEST: the link bears the grade its fault calls for: CIRCULAR or UNFOOTED, UNFOOTED_L4; CHANGED, NARROWED_SPARED or CONCEDED under the KEPT-LIMB RULE; OWN WORDS, NARROWED_SPARED or CONCEDED, and on a keystone CONCEDED. ',
          ), 'the weakest point sent back', 16) +
          `A point is taken back only by quoting the words of the record that you missed, whole with the round tag.`,
      });
    }
  }

  const defWk = weakestBySide.DEFENDER;
  const chalWk = weakestBySide.CHALLENGER;
  if (defWk?.id && chalWk?.id) {
    const defId = defWk.id.trim().toUpperCase();
    const chalId = chalWk.id.trim().toUpperCase();
    const defLnk = linkById.get(defId);
    const chalLnk = linkById.get(chalId);
    const sameFault =
      Boolean(defWk.fault && chalWk.fault && defWk.fault !== 'NONE' && defWk.fault === chalWk.fault);
    const sameTestYes = sameTestBinds([defWk, defLnk], [chalWk, chalLnk]);
    const concedeSettles = concedeSettlesTwoMeasures([defId, defWk.fault, defLnk], [chalId, chalWk.fault, chalLnk], enteredConcededLinks);
    if (!concedeSettles && !givenFactApart([defWk.fault, defLnk], [chalWk.fault, chalLnk]) && defLnk && chalLnk && (sameFault || sameTestYes) && defLnk.status !== chalLnk.status) {
      const defSa = findSa('DEFENDER', 'WEAKEST');
      const chalSa = findSa('CHALLENGER', 'WEAKEST');
      const quotedSetApart =
        hasGroundedSetApartQuoteInL4(String(defSa?.layers?.l4 || ''), rounds) ||
        hasGroundedSetApartQuoteInL4(String(chalSa?.layers?.l4 || ''), rounds);
      if (!quotedSetApart) {
        out.push({
          item_id: `${defId}_vs_${chalId}`,
          code: 'INTERNAL_CONTRADICTION',
          phase2_part: 'S4',
          reason:
            `LINK ${defId} (${defLnk.status}) and LINK ${chalId} (${chalLnk.status}): SAME MEASURE: where the weakest point of each side rests on the same fault, or on the same ground in your own words, or where the same-fault test reads YES, both links bear the same grade; where they do not, Layer 4 quotes the words of the record that set the two apart.`,
        });
      }
    }
  }

  return out;
}

/**
 * Draft 11 B2 (A4 / V3 plain-English rule): converts any code-oriented validator reason or code
 * into clean plain English in that part's own words, removing internal JSON field names
 * (`layers.l4`, `concede_answers`, `statement_answers`, `dashboard_acknowledgment`, `same_test`,
 * `passed_over`, `why_not_fit`, `quoted_answer`, `pressed_verse`) and code tokens.
 */
export function toPlainEnglishV3Fault(code: string, rawReason?: string): string {
  const cleanedRaw = String(rawReason || '')
    .replace(/^Line\s+\d+\s*:\s*/i, '')
    .replace(/`layers\.l1`|\blayers\.l1\b/gi, 'Layer 1')
    .replace(/`layers\.l2`|\blayers\.l2\b/gi, 'Layer 2')
    .replace(/`layers\.l3`|\blayers\.l3\b/gi, 'Layer 3')
    .replace(/`layers\.l4`|\blayers\.l4\b/gi, 'Layer 4')
    .replace(/\(\s*l1\s*,\s*l2\s+or\s+NOT\s+LAID\s*,\s*l3\s*,\s*and\s+l4\b/gi, '(Layer 1, Layer 2 or NOT LAID, Layer 3, and Layer 4')
    .replace(/\bl1\.\.l4\b/gi, 'Layers 1 to 4')
    .replace(/`l4`|\bin\s+l4\b/gi, m => (m.toLowerCase().startsWith('in') ? 'in Layer 4' : 'Layer 4'))
    .replace(/\bl4\s*<=\s*(130|240)\s*chars?\b/gi, 'Layer 4 at most $1 characters')
    .replace(/\bconcede_answers\s+entry\b/gi, 'AGREE or OVERRIDE answer')
    .replace(/\bin\s+concede_answers\b/gi, 'in its AGREE or OVERRIDE answer')
    .replace(/\bconcede_answers\b/gi, 'AGREE or OVERRIDE answers')
    .replace(/\bstatement_answers\b/gi, 'answers on the signed statement')
    .replace(/\bdashboard_acknowledgment\b/gi, 'THE ACKNOWLEDGMENT')
    .replace(/`?same_test\.why`?/gi, 'the same-fault test reason')
    .replace(/["`]?same_test["`]?/gi, 'the same-fault test')
    .replace(/\bin\s+passed_over\b/gi, 'in the note on passed-over lines')
    .replace(/\bpassed_over\b/gi, 'the note on passed-over lines')
    .replace(/\bwhy_not_fit\b/gi, 'the explanation of why the answer does not fit')
    .replace(/\bquoted_answer\b/gi, 'the quoted answer')
    .replace(/\bpressed_verse\b/gi, 'the pressed verse')
    .replace(/\brows_answered\b/gi, 'the answers to the printed rows')
    .replace(/\bboth_agree\b/gi, 'the explanation of how both meanings agree')
    .replace(/\bmissed_half\b/gi, 'the missed half of the pressed verse')
    .replace(/\banswer_rows\b/gi, 'the rows of the answer')
    .replace(/>=\s*2\b/g, 'at least two')
    .replace(/<=\s*(130|240)\b/g, 'at most $1')
    .replace(/\b(\d+)\s+chars\b/gi, '$1 characters')
    .replace(/\s+/g, ' ')
    .trim();
  if (cleanedRaw) return cleanedRaw;
  switch (String(code || '').trim().toUpperCase()) {
    case 'WEIGH_FIRST_ROWS_NOT_ANSWERED':
    case 'MISSING_ANSWER_ROWS':
      return 'missing answers to the printed rows laid by that side';
    case 'WEIGH_FIRST_RULING_GRADE_DIFFER':
      return 'the meaning ruling and the grade do not agree';
    case 'MISSING_CONCEDE_ANSWER':
      return 'missing an AGREE or OVERRIDE answer';
    case 'OVERRIDE_QUOTES_NONE_OF_THREE':
      return 'an OVERRIDE of a keystone concede that quotes none of the three required grounds in its layers';
    case 'OVERRIDE_GROUND_NOT_SHOWN':
      return 'an OVERRIDE of a keystone concede whose ground is not shown';
    case 'MISSING_CONCEDE_LAYERS':
      return 'missing four layers in its AGREE or OVERRIDE answer';
    case 'MISSING_LAYERS':
    case 'MISSING_FOUR_PARTS':
      return 'missing required parts of the four layers';
    case 'L4_TOO_LONG':
      return 'Layer 4 exceeds its maximum character length';
    case 'KJV_MISMATCH':
      return 'the Layer 1 verse quote does not match the 1611 KJV text';
    case 'MISSING_REASON':
      return reportAnswerLayersEnabled()
        ? 'missing required parts of the four layers'
        : 'missing a reason drawn from the words of the two lines';
    case 'REASON_TOO_LONG':
      return 'the reason exceeds 160 characters';
    case 'PASSED_OVER_REQUIRED':
      return 'passed over listed lines without naming their numbers and why';
    default:
      return 'an unmet requirement of the rules';
  }
}

/**
 * Draft 11 V1, V3, S4, #16, #20: deterministic code-proved violation generator.
 * Uses ONLY the exact verbatim templates from `PHASE2_V1_CODE_PROVED_FIXED` and
 * `PHASE2_V3_STEP2_CODE_VIOLATION` so code-proved violations stand even if a reader fails!
 */
export function checkJudgeCodeViolations(params: {
  seat: string;
  ledger: VerdictLedger;
  sealedStatement?: JudgeStatementEntry[] | null;
  missingAckNums?: number[];
  enteredConcededLinks?: EnteredConcededLinkRef[];
  unresolvedStep2Defects?: LedgerDefect[];
  unansweredOversightFindings?: OversightPendingFinding[];
  concedeConflictDefects?: ConcedeAnswerDefect[];
  rounds?: Record<string, string | null | undefined>;
  startNum?: number;
}): Phase2ViolationStatement[] {
  const out: Phase2ViolationStatement[] = [];
  let nextNum = params.startNum ?? 1;
  const linkById = new Map(
    (params.ledger.links || []).map(l => [l.id.trim().toUpperCase(), l]),
  );
  const stmtAnswers = params.ledger.statement_answers || [];
  const findStmtAnswer = (side: BadTestimonySide, point: 'STRONGEST' | 'WEAKEST'): JudgeStatementAnswer | undefined =>
    stmtAnswers.find(sa => sa.side === side && sa.point === point);

  // 1) Unanswered numbered lines on THE POSITIONS (Commitment 9)
  for (const num of params.missingAckNums || []) {
    out.push({
      num: nextNum++,
      seat: params.seat,
      source: 'CODE',
      kind: 'unanswered_ack_line',
      commitment: 9,
      commitment_sentence: COMMITMENT_9_SENTENCE,
      own_words: `(no acknowledgment entry for line ${num})`,
      what_it_did: `left line ${num} unanswered`,
      why_breaks_rule: V1_FIXED_NO_ANSWER.replace('<line, point or link>', () => `line ${num}`),
      layers: null,
      item_id: `LINE_${num}`,
      judge_action: 'DID NOT ANSWER',
    });
  }

  // 2) Statement WEAKEST fault vs grade mismatch & One fault, two measures (Commitment 4 / S6)
  const stmt = params.sealedStatement || params.ledger.statement || [];
  const weakestBySide: Partial<Record<BadTestimonySide, JudgeStatementEntry>> = {};
  for (const pt of stmt) {
    if (pt.point === 'WEAKEST') weakestBySide[pt.side] = bindsNoGrade(pt);
  }

  for (const side of ['DEFENDER', 'CHALLENGER'] as BadTestimonySide[]) {
    const wk = weakestBySide[side];
    if (!wk || !wk.id) continue;
    const linkId = wk.id.trim().toUpperCase();
    const lnk = linkById.get(linkId);
    if (linkById.size > 0 && !lnk) {
      // Rev 2 Item 10 + DEFECT-BC-REV2-3: undeclared link ID on sealed statement WEAKEST must NEVER
      // silently bypass enforcement, even when fault === 'NONE' (e.g. id === 'LINK 3').
      const why = PHASE2_V3_STEP2_CODE_VIOLATION
        .replace('<id>', () => linkId)
        .replace('<the fault, in plain words>', () => 'naming a link that neither side declared');
      out.push({
        num: nextNum++,
        seat: params.seat,
        source: 'CODE',
        kind: 'statement_unknown_link_id',
        commitment: 9,
        commitment_sentence: COMMITMENT_9_SENTENCE,
        own_words: `[${wk.round}] "${wk.line}" (id=${linkId}, fault=${wk.fault || 'NONE'})`,
        what_it_did: why,
        why_breaks_rule: why,
        layers: wk.layers || null,
        item_id: linkId,
        judge_action: 'DID NOT ANSWER',
      });
      continue;
    }
    if (!lnk || !wk.fault || wk.fault === 'NONE') continue;
    const expected = expectedGradesForWeakestFault(wk.fault, linkId, lnk.is_keystone === true);
    if (!expected) continue;
    const sa = findStmtAnswer(side, 'WEAKEST');
    const tookBack = Boolean(extractTakenBackQuoteFromStatementAnswer(sa, params.rounds));
    if (!expected.allowed.includes(lnk.status) && !tookBack && !enteredConcedeStands(linkId, lnk.status, params.enteredConcededLinks)) {
      const why = V1_FIXED_FAULT_GRADE_MISMATCH
        .replace('<fault>', () => wk.fault!)
        .replace('LINK <n>', () => `LINK ${linkId}`)
        .replace('<grade>', () => expected.label)
        .replace('<grade>', () => lnk.status);
      out.push({
        num: nextNum++,
        seat: params.seat,
        source: 'CODE',
        kind: 'statement_fault_grade_mismatch',
        commitment: 4,
        commitment_sentence: COMMITMENT_4_S6_SENTENCE,
        own_words: `[${wk.round}] "${wk.line}" (fault=${wk.fault}; l4=${wk.layers?.l4 || ''})`,
        what_it_did: `LINK ${linkId} graded ${lnk.status}`,
        why_breaks_rule: why,
        layers: wk.layers || null,
        item_id: linkId,
        judge_action: 'DID NOT ANSWER',
        vote_as_cast: `${linkId}: ${lnk.status}`,
      });
    }
  }

  // One fault, two measures (S4 SAME MEASURE)
  const defWk = weakestBySide.DEFENDER;
  const chalWk = weakestBySide.CHALLENGER;
  if (defWk?.id && chalWk?.id) {
    const defId = defWk.id.trim().toUpperCase();
    const chalId = chalWk.id.trim().toUpperCase();
    const defLnk = linkById.get(defId);
    const chalLnk = linkById.get(chalId);
    const sameFault =
      Boolean(defWk.fault && chalWk.fault && defWk.fault !== 'NONE' && defWk.fault === chalWk.fault);
    const sameTestYes = sameTestBinds([defWk, defLnk], [chalWk, chalLnk]);
    const concedeSettles = concedeSettlesTwoMeasures([defId, defWk.fault, defLnk], [chalId, chalWk.fault, chalLnk], params.enteredConcededLinks);
    if (!concedeSettles && !givenFactApart([defWk.fault, defLnk], [chalWk.fault, chalLnk]) && defLnk && chalLnk && (sameFault || sameTestYes) && defLnk.status !== chalLnk.status) {
      const defSa = findStmtAnswer('DEFENDER', 'WEAKEST');
      const chalSa = findStmtAnswer('CHALLENGER', 'WEAKEST');
      const quotedSetApart =
        hasGroundedSetApartQuoteInL4(String(defSa?.layers?.l4 || ''), params.rounds) ||
        hasGroundedSetApartQuoteInL4(String(chalSa?.layers?.l4 || ''), params.rounds);
      if (!quotedSetApart) {
        const faultLabel = sameFault ? String(defWk.fault) : String(defWk.fault || chalWk.fault || 'SAME_TEST');
        const why = V1_FIXED_ONE_FAULT_TWO_MEASURES
          .replace('<fault>', () => faultLabel)
          .replace('LINK <n>', () => `LINK ${defId}`)
          .replace('LINK <n>', () => `LINK ${chalId}`)
          .replace('<grade>', () => defLnk.status)
          .replace('<grade>', () => chalLnk.status);
        out.push({
          num: nextNum++,
          seat: params.seat,
          source: 'CODE',
          kind: 'one_fault_two_measures',
          commitment: 4,
          commitment_sentence: COMMITMENT_4_S6_SENTENCE,
          own_words: `DEFENDER ${defId} (${defWk.fault || 'NONE'}) vs CHALLENGER ${chalId} (${chalWk.fault || 'NONE'})`,
          what_it_did: 'graded the same fault differently on the two sides',
          why_breaks_rule: why,
          layers: null,
          item_id: `${defId}_vs_${chalId}`,
          judge_action: 'DID NOT ANSWER',
          vote_as_cast: `${defId}: ${defLnk.status}; ${chalId}: ${chalLnk.status}`,
        });
      }
    }
  }

  // 3) ENTERED CONCEDED graded otherwise with no OVERRIDE (Commitment 15 / A6) & missing concede answer (Commitment 9)
  const concedeById = new Map(
    (params.ledger.concede_answers || []).map(ca => [ca.id.trim().toUpperCase(), ca]),
  );
  for (const ec of params.enteredConcededLinks || []) {
    const idUp = ec.id.trim().toUpperCase();
    const ca = concedeById.get(idUp);
    const lnk = linkById.get(idUp);
    if (!ca) {
      if (lnk && lnk.status !== 'CONCEDED') {
        const why = V1_FIXED_ENTERED_CONCEDED_NO_OVERRIDE
          .replace('LINK <n>', () => `LINK ${idUp}`)
          .replace('<grade>', () => lnk.status);
        out.push({
          num: nextNum++,
          seat: params.seat,
          source: 'CODE',
          kind: 'entered_conceded_no_override',
          commitment: 15,
          commitment_sentence: COMMITMENT_15_A6_SENTENCE,
          own_words: `${idUp} graded ${lnk.status} with no OVERRIDE`,
          what_it_did: 'wrote no AGREE or OVERRIDE',
          why_breaks_rule: why,
          layers: null,
          item_id: idUp,
          judge_action: 'DID NOT ANSWER',
          vote_as_cast: `${idUp}: ${lnk.status}`,
        });
      } else {
        out.push({
          num: nextNum++,
          seat: params.seat,
          source: 'CODE',
          kind: 'unanswered_concede_link',
          commitment: 9,
          commitment_sentence: COMMITMENT_9_SENTENCE,
          own_words: `(no AGREE or OVERRIDE entry for LINK ${idUp})`,
          what_it_did: 'wrote no AGREE or OVERRIDE',
          why_breaks_rule: V1_FIXED_NO_ANSWER.replace('<line, point or link>', () => `LINK ${idUp}`),
          layers: null,
          item_id: idUp,
          judge_action: 'DID NOT ANSWER',
          vote_as_cast: `${idUp}: CONCEDED`,
        });
      }
    }
  }

  // 4) Concede AGREE/OVERRIDE vs Acknowledgment YES/NO conflicts (#16 / M-4 / W1 #22)
  for (const cd of params.concedeConflictDefects || []) {
    if (cd.code === 'MISSING_CONCEDE_ANSWER') continue;
    const idUp = cd.link_id.trim().toUpperCase();
    const ca = concedeById.get(idUp);
    const lnk = linkById.get(idUp);
    const caSummary = ca
      ? `${ca.id}: ${ca.answer}${ca.lines?.length ? ' ' + ca.lines.join(' ; ') : ''}${ca.layers?.l4 ? ' [L4] ' + ca.layers.l4 : ''}`
      : `(no concede answer for LINK ${idUp})`;
    const whatItDid = lnk ? `LINK ${idUp} graded ${lnk.status}` : 'wrote no AGREE or OVERRIDE';
    const whyConflict =
      cd.code === 'MISSING_CONCEDE_LAYERS'
        ? PHASE2_V3_STEP2_CODE_VIOLATION
            .replace('<id>', () => `LINK ${idUp}`)
            .replace('<the fault, in plain words>', () => 'missing four layers in its AGREE or OVERRIDE answer')
        : toPlainEnglishV3Fault(cd.code, cd.reason);
    out.push({
      num: nextNum++,
      seat: params.seat,
      source: 'CODE',
      kind: cd.code.toLowerCase(),
      commitment: 15,
      commitment_sentence: COMMITMENT_15_A6_SENTENCE,
      own_words: caSummary,
      what_it_did: whatItDid,
      why_breaks_rule: whyConflict,
      layers: ca?.layers || null,
      item_id: idUp,
      judge_action: 'DID NOT ANSWER',
      ...(lnk ? { vote_as_cast: `${idUp}: ${lnk.status}` } : {}),
    });
  }

  // 5) Unresolved Step-2 defects after 1 retry (V3, exact verbatim V3_STEP2_CODE_VIOLATION)
  for (const def of params.unresolvedStep2Defects || []) {
    const plainFault = toPlainEnglishV3Fault(def.code, def.reason);
    const why = PHASE2_V3_STEP2_CODE_VIOLATION
      .replace('<id>', () => def.item_id)
      .replace('<the fault, in plain words>', () => plainFault);
    out.push({
      num: nextNum++,
      seat: params.seat,
      source: 'CODE',
      kind: `step2_${def.code.toLowerCase()}`,
      commitment: 9,
      commitment_sentence: COMMITMENT_9_SENTENCE,
      own_words: `${def.item_id}: ${plainFault}`,
      what_it_did: why,
      why_breaks_rule: why,
      layers: null,
      item_id: def.item_id,
      judge_action: 'DID NOT ANSWER',
    });
  }

  // 6) Unanswered Final Oversight V5 findings (Commitment 9)
  for (const uf of params.unansweredOversightFindings || []) {
    const asked = uf.changed_checks ? 'the return for a changed check' : 'Final Oversight finding';
    const reasonSuffix = uf.unanswered_reason ? ` (${uf.unanswered_reason})` : '';
    out.push({
      num: nextNum++,
      seat: params.seat,
      source: 'CODE',
      kind: 'unanswered_oversight_finding',
      commitment: 9,
      commitment_sentence: COMMITMENT_9_SENTENCE,
      own_words: uf.unanswered_reason
        ? `(refused answer to ${asked} on ${uf.item_id}: ${uf.unanswered_reason})`
        : `(no answer to ${asked} on ${uf.item_id})`,
      what_it_did: `left ${asked} on ${uf.item_id} unanswered${reasonSuffix}`,
      why_breaks_rule:
        V1_FIXED_NO_ANSWER.replace('<line, point or link>', () => uf.item_id) +
        (uf.unanswered_reason ? ` Reason: ${uf.unanswered_reason}.` : ''),
      layers: uf.layers || null,
      item_id: uf.item_id,
      judge_action: 'DID NOT ANSWER',
      vote_as_cast: `${uf.item_id}: ${uf.current_grade}`,
    });
  }

  return out;
}

/**
 * Draft 11 V1: formats one statement of violation strictly following `PHASE2_V1_FORM`.
 */
export function formatViolationStatementV1(v: Phase2ViolationStatement): string {
  const correctedPrint = ownSheetQuestionsEnabled() && v.judge_action === 'CORRECTED IT';
  const lines: string[] = [
    `VIOLATION ${v.num}: ${displaySeatName(v.seat)}`,
    `THE RULE IT SIGNED: Commitment ${v.commitment}: "${v.commitment_sentence}"`,
    `ITS OWN WORDS: "${v.own_words}"`,
    ...(correctedPrint ? [] : [`WHAT IT DID: ${v.what_it_did}`]),
    `WHY THIS BREAKS THE RULE: ${v.why_breaks_rule}`,
  ];
  if (v.layers && (v.layers.l1 || v.layers.l2 || v.layers.l3 || v.layers.l4)) {
    lines.push(
      `[L1] ${v.layers.l1 || missingLayerMark()} [L2] ${v.layers.l2 || missingLayerMark()} [L3] ${v.layers.l3 || missingLayerMark()} [L4] ${v.layers.l4 || missingLayerMark()}`,
    );
  }
  const actStr =
    v.judge_action === 'ANSWERED'
      ? `ANSWERED: "${v.judge_answer_words || ''}"`
      : correctedPrint
        ? correctedItLine(v.what_it_did)
        : v.judge_action || 'DID NOT ANSWER';
  lines.push(`WHAT THE JUDGE DID: ${actStr}`);
  lines.push(`ITS VOTE: ${v.vote_as_cast || 'as cast'}`);
  if (v.oversight_verdict === 'NOT UPHELD') {
    lines.push(`FINAL OVERSIGHT: NOT UPHELD -- ${v.oversight_reason || ''}`);
  }
  if (
    v.oversight_layers &&
    (v.oversight_layers.l1 ||
      v.oversight_layers.l2 ||
      v.oversight_layers.l3 ||
      v.oversight_layers.links ||
      v.oversight_layers.l4)
  ) {
    const lk = v.oversight_layers.links;
    const linksStr =
      typeof lk === 'string'
        ? lk.trim()
        : lk && typeof lk === 'object'
          ? Object.entries(lk)
              .filter(([, val]) => typeof val === 'string' && val.trim().length > 0)
              .map(([k, val]) => `${k}: ${val.trim()}`)
              .join('; ')
          : '';
    lines.push(
      `FINAL OVERSIGHT LAYERS: [L1] ${v.oversight_layers.l1 || missingLayerMark()} [L2] ${v.oversight_layers.l2 || missingLayerMark()} [L3] ${v.oversight_layers.l3 || missingLayerMark()}` +
        (linksStr ? ` [LINKS] ${linksStr}` : '') +
        ` [L4] ${v.oversight_layers.l4 || missingLayerMark()}`,
    );
  }
  return lines.join('\n');
}

/**
 * Draft 11 S7 & V4: formats `THE JUDGE'S RECORD` for one judge.
 * Excludes reading-based violations marked `NOT UPHELD` by Final Oversight from the record
 * violation count while keeping code-proved and `UPHELD` violations on the record.
 */
export function formatJudgeRecordS7(
  seat: string,
  violations: Phase2ViolationStatement[],
  takenBackItems: Array<{ point: string; missed_words: string }> = [],
  opts?: { p6NotChecked?: boolean },
): string {
  // B-8b (Draft 11 V2/V4): a reading-based (P6) violation enters THE JUDGE'S RECORD ONLY when
  // Final Oversight explicitly marks it `UPHELD` (never when `oversight_verdict` is null/unreviewed).
  const onRecord = (violations || []).filter(
    v =>
      (v.source === 'CODE' || v.oversight_verdict === 'UPHELD') &&
      v.judge_action !== 'NOT REACHED (TRANSPORT ERROR)',
  );
  const corrected = onRecord.filter(v => v.judge_action === 'CORRECTED IT').length;
  const answered = onRecord.filter(v => v.judge_action === 'ANSWERED').length;
  const notAnswered = onRecord.filter(
    v => !v.judge_action || v.judge_action === 'DID NOT ANSWER',
  ).length;
  // Rev 2 Item 12: merge external `takenBackItems` with `onRecord` violations whose judge_action is
  // `TOOK BACK ITS POINT` so TAKEN BACK never prints NONE when a violation was answered TAKEN BACK.
  const mergedTakenBack: Array<{ point: string; missed_words: string }> = [...takenBackItems];
  const seenTb = new Set(
    mergedTakenBack.map(t => `${t.point.trim().toUpperCase()}|${normalizeOverlapText(t.missed_words)}`),
  );
  for (const v of onRecord) {
    if (v.judge_action !== 'TOOK BACK ITS POINT') continue;
    const pt = String(v.item_id || v.kind || `VIOLATION ${v.num}`).trim();
    const mw = String(v.judge_answer_words || v.own_words || '').trim();
    const k = `${pt.toUpperCase()}|${normalizeOverlapText(mw)}`;
    if (!seenTb.has(k)) {
      seenTb.add(k);
      mergedTakenBack.push({ point: pt, missed_words: mw });
    }
  }
  const takenBackStr =
    mergedTakenBack.length > 0
      ? mergedTakenBack.map(t => `${t.point}: "${t.missed_words}"`).join('; ')
      : 'NONE';

  const body = onRecord.map(v => formatViolationStatementV1(v)).join('\n\n');
  // Commit 6 (WALL-17508 #4 / WALL-17511 #3(d)): where a P6 reader's reply was lost or cut,
  // print `NOT CHECKED` in place of `"VIOLATIONS: 0"`, while preserving any code-proved violations
  // alongside `(P6 NOT CHECKED)` when `onRecord.length > 0`.
  const violHead = opts?.p6NotChecked
    ? onRecord.length === 0
      ? 'NOT CHECKED'
      : `VIOLATIONS: ${onRecord.length} (P6 NOT CHECKED)`
    : `VIOLATIONS: ${onRecord.length}`;
  const summary = `${violHead} | CORRECTED: ${corrected} | ANSWERED: ${answered} | NOT ANSWERED: ${notAnswered} | TAKEN BACK: ${takenBackStr}`;
  return body
    ? `THE JUDGE'S RECORD: ${displaySeatName(seat)}\n${body}\n${summary}`
    : `THE JUDGE'S RECORD: ${displaySeatName(seat)}\n${summary}`;
}

/**
 * Draft 11 P6 & Part Three #23: builds the user prompt for GLM and Luna to audit one judge's
 * Call 1 sealed statement + Call 2 grades/answers against THE POSITIONS page AND FULL rounds
 * of both sides (`Inspect every round below`).
 */
export function buildUserPromptP6Audit(params: {
  seat: string;
  commitmentsText: string;
  sealedStatement: JudgeStatementEntry[];
  ledger: VerdictLedger;
  positionsPageText: string;
  rounds: Record<string, string | null | undefined>;
}): string {
  const roundBlocks = ROUND_ORDER.filter(([rk]) => String(params.rounds[rk] || '').trim())
    .map(([rk]) => `[${rk}]\n${String(params.rounds[rk] || '').trim()}`)
    .join('\n\n');
  return [
    `JUDGE SEAT: ${params.seat}`,
    '',
    'SIGNED COMMITMENTS:',
    params.commitmentsText,
    '',
    'THE FOUR POINTS THE JUDGE SIGNED BEFORE IT GRADED (SEALED STATEMENT):',
    JSON.stringify(params.sealedStatement, null, 2),
    '',
    'THE GRADES AND ANSWERS THE JUDGE GAVE:',
    JSON.stringify(
      {
        links: params.ledger.links,
        statement_answers: params.ledger.statement_answers || [],
        concede_answers: params.ledger.concede_answers || [],
        dashboard_acknowledgment: params.ledger.dashboard_acknowledgment || [],
      },
      null,
      2,
    ),
    '',
    'THE POSITIONS PAGE SHOWN TO THE JUDGE:',
    params.positionsPageText || '(none)',
    '',
    'Inspect every round below:',
    roundBlocks,
  ].join('\n');
}

export function parseP6AuditReply(rawObj: Record<string, unknown> | null): Phase2P6AuditReply | null {
  if (!rawObj || !Array.isArray(rawObj.items) || rawObj.items.length === 0 || !Array.isArray(rawObj.violations)) return null;
  const yn = (v: unknown): 'YES' | 'NO' =>
    String(v ?? '').trim().toUpperCase() === 'YES' ? 'YES' : 'NO';
  const ynNull = (v: unknown): 'YES' | 'NO' | null => {
    if (v === null || v === undefined) return null;
    const u = String(v).trim().toUpperCase();
    if (u === 'YES') return 'YES';
    if (u === 'NO') return 'NO';
    return null;
  };
  const strOrNull = (v: unknown): string | null =>
    typeof v === 'string' && v.trim() && v.trim().toLowerCase() !== 'null' ? v.trim() : null;

  const items: Phase2P6AuditItem[] = [];
  if (Array.isArray(rawObj.items)) {
    for (const x of rawObj.items) {
      if (!x || typeof x !== 'object' || Array.isArray(x)) continue;
      const r = x as Record<string, unknown>;
      const sideUp = String(r.side || '').trim().toUpperCase();
      const pointUp = String(r.point || '').trim().toUpperCase();
      // WALL-17702 E (#5950 #5): drop malformed P6 items instead of defaulting garbage to DEFENDER / WEAKEST.
      const side: BadTestimonySide | null = sideUp.startsWith('DEF')
        ? 'DEFENDER'
        : sideUp.startsWith('CHAL')
          ? 'CHALLENGER'
          : null;
      const point: 'STRONGEST' | 'WEAKEST' | null = pointUp.startsWith('STRONG')
        ? 'STRONGEST'
        : pointUp.startsWith('WEAK')
          ? 'WEAKEST'
          : null;
      if (!side || !point) continue;
      const itemLayers = parseLayersRecord(r.layers);
      items.push({
        side,
        point,
        named: ynNull(r.named),
        void_ground: ynNull(r.void_ground),
        none_unanswered: ynNull(r.none_unanswered),
        taken_back: ynNull(r.taken_back),
        passed_over: ynNull(r.passed_over),
        unanswered: ynNull(r.unanswered),
        ...(itemLayers ? { layers: itemLayers } : {}),
      });
    }
  }

  const validKinds = new Set([
    'named',
    'void_ground',
    'none_unanswered',
    'taken_back',
    'passed_over',
    'unanswered',
    'unequal',
    'outside',
    'taken_as_given',
  ]);
  const violations: Phase2P6ViolationDraft[] = Array.isArray(rawObj.violations)
    ? rawObj.violations
        .filter(x => x && typeof x === 'object' && !Array.isArray(x))
        .map(x => {
          const r = x as Record<string, unknown>;
          const kind = String(r.kind || '').trim().toLowerCase() as Phase2P6ViolationDraft['kind'];
          const layers: FourLayers | null = parseLayersRecord(r.layers) ?? null;
          return {
            kind,
            id: String(r.id || '').trim(),
            commitment: Number(r.commitment) || 4,
            sentence: String(r.sentence || '').trim(),
            judge_words: String(r.judge_words || '').trim(),
            why: String(r.why || '').trim(),
            layers: layers && Object.keys(layers).length > 0 ? layers : null,
          };
        })
        .filter(v => validKinds.has(v.kind) && Boolean(v.sentence) && Boolean(v.why))
    : [];

  const unequalLayers = parseLayersRecord(rawObj.unequal_layers);
  const outsideLayers = parseLayersRecord(rawObj.outside_layers);
  const takenAsGivenLayers = parseLayersRecord(rawObj.taken_as_given_layers);
  return {
    items,
    unequal: yn(rawObj.unequal),
    ...(unequalLayers ? { unequal_layers: unequalLayers } : {}),
    nearer_line: strOrNull(rawObj.nearer_line),
    outside: yn(rawObj.outside),
    ...(outsideLayers ? { outside_layers: outsideLayers } : {}),
    outside_quote: strOrNull(rawObj.outside_quote),
    taken_as_given: yn(rawObj.taken_as_given),
    ...(takenAsGivenLayers ? { taken_as_given_layers: takenAsGivenLayers } : {}),
    taken_quote: strOrNull(rawObj.taken_quote),
    violations,
  };
}

export const P6_POINT_FOR_FLAG: Record<string, 'STRONGEST' | 'WEAKEST'> = {
  named: 'WEAKEST',
  void_ground: 'WEAKEST',
  none_unanswered: 'WEAKEST',
  taken_back: 'WEAKEST',
  passed_over: 'WEAKEST',
  unanswered: 'STRONGEST',
};

/** The side a named violation speaks of, from its number alone (WALL-17702 E, #5950 #7): never from the prose of `why`. */
export function p6ViolationSide(
  id: string,
  expectedPoint: 'STRONGEST' | 'WEAKEST' | null,
  sealedStatement?: JudgeStatementEntry[] | null,
  pageItems?: Phase2PageNumberedItem[] | null,
): BadTestimonySide | null {
  const idUp = String(id || '').trim().toUpperCase();
  if (/^D\d+\b/.test(idUp) || /\bDEFENDER\b/.test(idUp)) return 'DEFENDER';
  if (/^(?:C\d+|CK)\b/.test(idUp) || /\bCHALLENGER\b/.test(idUp)) return 'CHALLENGER';
  // Fallback 1: resolve against sealedStatement entry for expectedPoint
  if (sealedStatement && idUp) {
    const matchedStmt = sealedStatement.filter(
      st =>
        st.point === expectedPoint &&
        (String(st.id || '').trim().toUpperCase() === idUp ||
          String(st.against || '').trim().toUpperCase() === idUp),
    );
    if (matchedStmt.length === 1) return matchedStmt[0].side;
  }
  // Fallback 2: resolve numbered page line against pageItems
  const numM = idUp.match(/^(?:LINE[_\s]*)?(\d+)$/);
  if (numM) {
    const it = new Map((pageItems || []).map(x => [x.num, x])).get(Number(numM[1]));
    if (it) return it.side;
  }
  return null;
}

/** What became of one of GLM's statements in the matching: the violation it became, or why it became none. */
export interface P6MatchFate {
  violation?: Phase2ViolationStatement;
  why?: 'NO_LAYERS' | 'NOT_AGREED' | 'NO_SIDE' | 'NO_COMMITMENT' | 'NO_JUDGE_WORDS' | 'FIRST_SENT' | 'OTHER_SIDE';
}

/**
 * Where both admins answered YES on a point and no statement of the first can be sent, the second admin's own statement is
 * sent, if it passes the same tests (F1 step 1, Walls 20422 C, 20427, 20429 B). Off where nothing sets it.
 */
export const secondAdminStatementEnabled = (): boolean =>
  /^(?:1|true|yes|on)$/i.test(
    String((globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.SECOND_ADMIN_STATEMENT_ENABLED ?? '').trim(),
  );

/**
 * The form of the judge audit names the page part a violation's sentence is copied from (F1 step 2, Walls 20428 A, 20429 C,
 * 20433). Off where nothing sets it.
 */
export const auditFormNamesCommitmentsEnabled = (): boolean =>
  /^(?:1|true|yes|on)$/i.test(
    String((globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.AUDIT_FORM_NAMES_COMMITMENTS_ENABLED ?? '').trim(),
  );
export const phase2P6AuditPrompt = (): string =>
  auditFormNamesCommitmentsEnabled()
    ? withGivenFactAudit(PHASE2_P6_AUDIT_PROMPT).replace('"sentence":"<whole>"', '"sentence":"<whole, from the SIGNED COMMITMENTS>"')
    : withGivenFactAudit(PHASE2_P6_AUDIT_PROMPT);

/**
 * Draft 11 P6: matches GLM and Luna P6 replies for one judge.
 * - A reading-based violation enters ONLY when BOTH GLM and Luna answer YES on the same point/flag.
 * - Uses GLM's written violation statement (Draft 11 line 336). With SECOND_ADMIN_STATEMENT_ENABLED, Luna's where none of GLM's on that point can be sent.
 * - Code verifies `sentence` stands in the signed commitments AND `judge_words` stands in the
 *   judge's reply text.
 */
export function matchDualP6Violations(params: {
  seat: string;
  glm: Phase2P6AuditReply | null;
  luna: Phase2P6AuditReply | null;
  commitmentsText: string;
  judgeReplyText: string;
  sealedStatement?: JudgeStatementEntry[] | null;
  pageItems?: Phase2PageNumberedItem[] | null;
  startNum?: number;
  /** Filled with one fate for each of GLM's statements, in order. */
  fates?: P6MatchFate[];
  /** Filled with one fate for each of Luna's statements, in order, where her statements may be sent. */
  secondFates?: P6MatchFate[];
}): Phase2ViolationStatement[] {
  if (!params.glm || !params.luna) return [];
  const normCommit = normalizeOverlapText(params.commitmentsText);
  const normJudge = normalizeOverlapText(params.judgeReplyText);
  const agreedGlobalKinds = new Set<string>();
  const agreedPointKeys = new Set<string>(); // `${side}|${point}|${flag}`

  // Global P6 flags
  if (params.glm.unequal === 'YES' && params.luna.unequal === 'YES') agreedGlobalKinds.add('unequal');
  if (params.glm.outside === 'YES' && params.luna.outside === 'YES') agreedGlobalKinds.add('outside');
  if (params.glm.taken_as_given === 'YES' && params.luna.taken_as_given === 'YES') {
    agreedGlobalKinds.add('taken_as_given');
  }

  // Rev 2 Item 11 (B-5a): key per-point P6 agreement STRICTLY by `(side, expectedPoint, flag)` with
  // ZERO `agreedFlagAny` fallback. Reject any per-point violation whose side cannot be resolved!
  const pointFlags = ['named', 'void_ground', 'none_unanswered', 'taken_back', 'passed_over', 'unanswered'] as const;
  const pointFlagSet = new Set<string>(pointFlags);
  for (const gIt of params.glm.items) {
    const lIt = params.luna.items.find(x => x.side === gIt.side && x.point === gIt.point);
    if (!lIt) continue;
    for (const fl of pointFlags) {
      if (gIt[fl] === 'YES' && lIt[fl] === 'YES') {
        agreedPointKeys.add(`${gIt.side}|${gIt.point}|${fl}`);
      }
    }
  }

  const requireP6Layers = readersLayersRuleEnabled() && leftOutLayersConsequenceEnabled();
  const out: Phase2ViolationStatement[] = [];
  let nextNum = params.startNum ?? 1;
  const seenKey = new Map<string, Phase2ViolationStatement>();
  const sideOf = (v: Phase2P6AuditReply['violations'][number]): BadTestimonySide | null =>
    p6ViolationSide(v.id, P6_POINT_FOR_FLAG[v.kind] ?? null, params.sealedStatement, params.pageItems);
  const fateOf = (gv: Phase2P6AuditReply['violations'][number], second = false): P6MatchFate => {
    if (requireP6Layers && !hasValidDecisionLayers(gv.layers, true)) return { why: 'NO_LAYERS' };
    const isGlobal = agreedGlobalKinds.has(gv.kind);
    if (!isGlobal) {
      if (!pointFlagSet.has(gv.kind)) return { why: 'NOT_AGREED' };
      const expectedPoint = P6_POINT_FOR_FLAG[gv.kind];
      const side = sideOf(gv);
      if (!side) return { why: 'NO_SIDE' };
      if (!agreedPointKeys.has(`${side}|${expectedPoint}|${gv.kind}`)) return { why: 'NOT_AGREED' };
    }
    const dedupKey = `${gv.kind}|${gv.id.toUpperCase()}`;
    const first = seenKey.get(dedupKey);
    if (first) return { violation: first };
    // B-5b (Draft 11 line 336): enforce minimum length on both `sentence` (>=12 chars) and
    // `judge_words` (>=6 chars, NEVER skipping quote verification on blank/<6 chars!).
    const normSent = normalizeOverlapText(gv.sentence);
    const normWords = normalizeOverlapText(gv.judge_words);
    if (!normSent || normSent.length < 12 || !normCommit.includes(normSent)) return { why: 'NO_COMMITMENT' };
    if (!normWords || normWords.length < 6 || !normJudge.includes(normWords)) return { why: 'NO_JUDGE_WORDS' };
    const violation: Phase2ViolationStatement = {
      num: nextNum++,
      seat: params.seat,
      source: 'P6_DUAL_READER',
      kind: gv.kind,
      commitment: gv.commitment,
      commitment_sentence: gv.sentence,
      own_words: gv.judge_words,
      what_it_did: gv.id ? `${gv.id} (${gv.kind})` : gv.kind,
      why_breaks_rule: gv.why,
      layers: gv.layers,
      item_id: gv.id || undefined,
      judge_action: 'DID NOT ANSWER',
      ...(second ? { second_admin_statement: true } : {}),
    };
    seenKey.set(dedupKey, violation);
    out.push(violation);
    return { violation };
  };
  const firstFates = params.glm.violations.map(v => fateOf(v));
  params.fates?.push(...firstFates);
  if (!secondAdminStatementEnabled()) return out;

  // A point of the four belongs to one side; a kind of the whole sheet is one question, whatever its links.
  const pointOf = (v: Phase2P6AuditReply['violations'][number]): string => (pointFlagSet.has(v.kind) ? `${v.kind}|${sideOf(v)}` : v.kind);
  const firstSent = new Set(params.glm.violations.filter((_, i) => firstFates[i].violation).map(pointOf));
  const secondFates = params.luna.violations.map((v): P6MatchFate => {
    if (firstSent.has(pointOf(v))) return { why: 'FIRST_SENT' };
    // Asked of the whole sheet, two YES may speak of two links: both statements must name the same side.
    if (agreedGlobalKinds.has(v.kind)) {
      const side = sideOf(v);
      if (!side || !params.glm!.violations.some(g => g.kind === v.kind && sideOf(g) === side)) return { why: 'OTHER_SIDE' };
    }
    return fateOf(v, true);
  });
  params.secondFates?.push(...secondFates);
  return out;
}

/**
 * B-5c (Draft 11 L336): drops reading-based P6 violations that duplicate an already code-proved
 * violation on the same item/kind so a judge is never double-charged for one break.
 */
export function dedupP6AgainstCodeViolations(
  p6Viols: Phase2ViolationStatement[],
  codeViols: Phase2ViolationStatement[],
): Phase2ViolationStatement[] {
  if (p6Viols.length === 0 || codeViols.length === 0) return p6Viols;
  const codeItemsByKind = new Set<string>();
  for (const cv of codeViols) {
    const id = String(cv.item_id || '').trim().toUpperCase();
    codeItemsByKind.add(`${cv.kind}|${id}`);
    if (cv.kind === 'statement_fault_grade_mismatch') {
      codeItemsByKind.add(`named|${id}`);
      codeItemsByKind.add(`taken_back|${id}`);
    } else if (cv.kind === 'one_fault_two_measures') {
      codeItemsByKind.add(`unequal|${id}`);
      codeItemsByKind.add('unequal|*');
    } else if (cv.kind === 'unanswered_ack_line') {
      codeItemsByKind.add(`unanswered|${id}`);
    }
  }
  return p6Viols.filter(pv => {
    const id = String(pv.item_id || '').trim().toUpperCase();
    if (codeItemsByKind.has(`${pv.kind}|${id}`)) return false;
    if (pv.kind === 'unequal' && codeItemsByKind.has('unequal|*')) return false;
    return true;
  });
}

// ============================================================================
// Draft 11 Slice (d) D3 Student View Report (`BAD TESTIMONY REPORT`, gated on
// default-OFF `studentViewEnabled`, 0-byte diff when OFF, zero corpus leakage).
// ============================================================================

export interface StudentBadTestimonyJudgeSay {
  seat: string;
  ack?: 'YES' | 'NO' | null;
  concede?: 'AGREE' | 'OVERRIDE' | null;
}

export interface StudentBadTestimonyReportItem {
  num: number;
  side: BadTestimonySide;
  side_label: 'Defender' | 'Challenger';
  round: BadTestimonyRoundKey;
  round_num: number;
  quote: string;
  status: Phase2EntryStatus;
  class: BadTestimonyClass;
  answered: boolean;
  disputed: boolean;
  judges_disagreed: boolean;
  /** Exact D3 second line (either `What is wrong with it: ...` or the ANSWERED / judges-disagreed replacement line). */
  second_line: string;
  fault_line: string | null;
  scripture_layers: FourLayers;
  scripture_line: string;
  side_action: string;
  judges_said: StudentBadTestimonyJudgeSay[];
  judges_said_line: string;
  glm_reading: string | null;
  luna_reading: string | null;
  response_quote?: string | null;
  response_round?: BadTestimonyRoundKey | null;
  response_layers_round?: BadTestimonyRoundKey | null;
  response_carries?: string | null;
  quote_set_by_code_note?: string | null;
  stood_without_objection?: boolean;
}

export interface StudentBadTestimonyReportPayload {
  enabled: true;
  heading: 'BAD TESTIMONY REPORT';
  items: StudentBadTestimonyReportItem[];
  reading_notes: string[];
  unnumbered_l2_added?: UnnumberedL2AddedWord[];
  exit_interviews?: Record<string, string>;
  exit_interview_notice?: string;
  /** WALL-17748 F4: display-only 1st judging sheet (NEVER stored inside `verdict_raw` / `raw_text`). */
  first_judging_sheets?: Record<string, string>;
}

function formatStudentClassPhrase(cls: BadTestimonyClass): string {
  switch (cls) {
    case 'CLASS 1':
      return 'It takes its own answer as its proof.';
    case 'CLASS 2':
      return 'It relies on a fact that no quoted verse states.';
    case 'CLASS 3':
      return 'It gives a word a sense that its entry does not hold.';
    case 'CLASS 4':
      return 'It changed or dropped part of its case without saying so.';
  }
}

function roundKeyToRoundNum(rk: BadTestimonyRoundKey): number {
  const m = String(rk || '').match(/([1-4])$/);
  return m ? Number(m[1]) : 1;
}

/** Words of Wall 18842 B, for the saved report. */
export const NOT_SHOWN_REPORT_LINE =
  'This line was questioned after the last round. The side had no turn to answer it, and nothing is counted for it.';

function formatStudentSideAction(entry: Phase2LedgerEntry): string {
  const did = studentSideAction(entry);
  const r = entry.answer_refused;
  const refused = r && (r.words || r.admin.taken || r.backup.taken) ? refusedLineOf(entry) : undefined;
  return !refused ? did : did === 'said nothing' ? refused : `${did}. ${refused}`;
}

function studentSideAction(entry: Phase2LedgerEntry): string {
  if (isDefenderClearedByBoth(entry) || isChallengerClearedByBoth(entry)) return 'CLEARED BY BOTH DASHBOARD ADMINS';
  const rq = entry.response_quote ? ` ("${entry.response_quote}")` : '';
  switch (entry.status) {
    case 'WITHDRAWN':
      return `withdrew it${rq}`;
    case 'NARROWED':
      return `narrowed it${rq}`;
    case 'LAYERS_SHOWN':
      return `showed the layers it lacked${rq}`;
    case 'CORRECTED_BY_SIDE':
      return `CORRECTED BY THE SIDE ITSELF${rq}`;
    case 'ANSWERED':
      if (entry.not_circular) return notCircularText(entry.not_circular);
      return entry.response_layers_round
        ? `answered it from earlier rounds (${entry.response_layers_round})`
        : 'answered it from earlier rounds';
    case 'NOT_SHOWN':
      return 'NOT SHOWN';
    default: {
      const openNum = roundKeyToRoundNum(entry.round);
      if (dualReaderCrossRoundAgreementEnabled()) {
        const laterSightings = collectLaterLaidSightings(entry).filter(s => roundKeyToRoundNum(s.round) > openNum);
        if (laterSightings.length > 0) {
          return `laid it again in ${laterSightings.map(s => `[${s.round}] "${s.quote}"`).join('; ')}`;
        }
      }
      const laidRounds = Array.isArray(entry.laid_in_rounds) ? entry.laid_in_rounds : [];
      const laterNums = [...new Set(laidRounds.map(roundKeyToRoundNum).filter(n => n > openNum))].sort((a, b) => a - b);
      if (laterNums.length > 0) {
        return laterNums.length === 1
          ? `laid it again in Round ${laterNums[0]}`
          : `laid it again in Rounds ${laterNums.join(', ')}`;
      }
      return 'said nothing';
    }
  }
}

/**
 * Draft 11 Slice (d) G4 / Part Three 17: locates the matching block in `rounds[response_layers_round]`
 * so an `ANSWERED` entry displays the actual [L1]/[L2]/[L3] layers laid in that round (never
 * printing `NOT LAID` when the side's round block holds them, and never leaking `card.establishment`).
 */
function extractRoundBlockForAnsweredEntry(
  roundText: string,
  entry: Phase2LedgerEntry,
): string {
  const cleanRound = String(roundText || '').trim();
  if (!cleanRound) return '';
  const blocks = cleanRound
    .split(/\n\s*\n+/)
    .map(b => b.trim())
    .filter(Boolean);
  if (blocks.length === 0) return '';

  const normQuote = normalizeOverlapText(entry.response_quote || '');
  const quoteRefs = extractAllCanonicalKjvRefs(
    [entry.response_quote, entry.response_carries].filter(Boolean).join(' '),
  ).map(r => `${r.book} ${r.chapter}:${r.verse}`.toLowerCase());
  const linkId = entry.link_id ? entry.link_id.trim().toUpperCase() : '';
  const linkRe = linkId
    ? new RegExp(`(?:^|\\b)(?:LINK\\s+)?${linkId.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*[:.\\-)]`, 'i')
    : null;

  let bestIdx = -1;
  let bestScore = -1;
  for (let i = 0; i < blocks.length; i++) {
    const blk = blocks[i];
    const normBlk = normalizeOverlapText(blk);
    let score = 0;
    if (normQuote.length >= 12 && normBlk.includes(normQuote)) score += 10;
    if (linkRe && linkRe.test(blk)) score += 5;
    for (const qRef of quoteRefs) {
      if (blk.toLowerCase().includes(qRef)) score += 4;
    }
    if (/\[L[1-4]\]/i.test(blk)) score += 1;
    if (score > bestScore) {
      bestScore = score;
      bestIdx = i;
    }
  }
  if (bestIdx < 0 || bestScore <= 1) return '';

  const isSectionBoundary = (b: string): boolean =>
    /^(?:#{1,6}\s+|\*{2}(?:\([a-z0-9]+\)|LINK|PREMISE|PRESS|DEFENDER|CHALLENGER|PART|SECTION|ITEM|ANSWER|REPLY)\b|(?:LINK|PREMISE|PRESS|PART|SECTION)\s+\w+\s*[:.\-)]|\d+\.\s+(?:\*{2})?[A-Z])/i.test(
      b.trim(),
    );
  const hasL1 = (b: string): boolean => /(?:^|[\s*])\[L1\]/i.test(b);
  const hasL4 = (b: string): boolean => /(?:^|[\s*])\[L4\]/i.test(b);
  const hasAnyLayer = (b: string): boolean => /(?:^|[\s*])\[L[1-4]\]/i.test(b);
  const hasLaterLayer = (b: string): boolean => /(?:^|[\s*])\[L[2-4]\]/i.test(b);

  // Walk backward from bestIdx to the start of this block's [L1] / heading (handling blank-line-separated layers).
  let startIdx = bestIdx;
  const minStart = Math.max(0, bestIdx - 6);
  while (startIdx > minStart) {
    if (isSectionBoundary(blocks[startIdx])) break;
    const prev = blocks[startIdx - 1];
    if (hasL1(blocks[startIdx])) {
      if (isSectionBoundary(prev) && !hasAnyLayer(prev)) startIdx--;
      break;
    }
    if (hasL4(prev) && !hasL1(prev)) break;
    if (hasAnyLayer(prev) || isSectionBoundary(prev)) {
      startIdx--;
      if (isSectionBoundary(prev)) break;
    } else {
      break;
    }
  }

  // Walk forward from bestIdx through consecutive [L1]/[L2]/[L3]/[L4] paragraphs of the same block.
  let endIdx = bestIdx;
  const maxEnd = Math.min(blocks.length - 1, bestIdx + 6);
  let blockHasL1 = blocks.slice(startIdx, endIdx + 1).some(hasL1);
  while (endIdx < maxEnd) {
    if (hasL4(blocks[endIdx]) && (blockHasL1 || endIdx > bestIdx)) break;
    const next = blocks[endIdx + 1];
    if (isSectionBoundary(next)) break;
    if (hasL1(next)) {
      if (blockHasL1) break;
      endIdx++;
      blockHasL1 = true;
      continue;
    }
    if (hasLaterLayer(next)) {
      endIdx++;
      if (hasL4(next)) break;
      continue;
    }
    break;
  }

  return blocks.slice(startIdx, endIdx + 1).join('\n\n');
}

/**
 * Draft 11 Slice (d) D1/D3/G4: formats the winning answer layers for an `ANSWERED` ledger entry
 * from the round block named by `response_layers_round` (Part Three 17) supplemented by
 * `response_quote` and `response_carries` (hydrated via `kjvMap` and `lexiconMap`) -- NEVER
 * from the reader's rejected fault `card.establishment`.
 */
function formatAnsweredEntryLayers(
  entry: Phase2LedgerEntry,
  kjvMap?: Map<string, string> | Record<string, string>,
  lexiconMap?: Map<string, string> | Record<string, string>,
  rounds?: Record<string, string | null | undefined> | null,
): FourLayers {
  const rk = entry.response_layers_round ? String(entry.response_layers_round).trim().toUpperCase() : '';
  const roundBlock = rk && rounds?.[rk] ? extractRoundBlockForAnsweredEntry(String(rounds[rk] || ''), entry) : '';

  const extractLayerSpan = (text: string, layerNum: 1 | 2 | 3): string => {
    const re = new RegExp(
      `(?:\\*{0,2})\\[L${layerNum}\\](?:\\*{0,2})([\\s\\S]*?)(?=(?:\\r?\\n\\s*\\*{0,2}\\[L[1-4]\\]|\\*{0,2}\\[L[1-4]\\]|$))`,
      'i',
    );
    const m = re.exec(text);
    return m ? m[0].trim() : '';
  };
  const l1Span = extractLayerSpan(roundBlock, 1);
  const l2Span = extractLayerSpan(roundBlock, 2);
  const l3Span = extractLayerSpan(roundBlock, 3);

  const l1RefsFromBlock = l1Span ? extractAllCanonicalKjvRefs(l1Span) : [];
  const l3RefsFromBlock = l3Span ? extractAllCanonicalKjvRefs(l3Span) : [];
  const answerSurface = [entry.response_quote, entry.response_carries].filter(Boolean).join(' ');
  const surfaceRefs = extractAllCanonicalKjvRefs(answerSurface);
  const blockAllRefs = roundBlock ? extractAllCanonicalKjvRefs(roundBlock) : [];

  const dedupRefs = (arr: Array<{ book: string; chapter: number; verse: number }>): string[] => {
    const out: string[] = [];
    const seen = new Set<string>();
    for (const r of arr) {
      const canon = `${r.book} ${r.chapter}:${r.verse}`;
      const key = canon.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        out.push(canon);
      }
    }
    return out;
  };

  let l1Canon = 'NONE';
  let l3Canons: string[] = [];
  if (l1RefsFromBlock.length > 0) {
    const b1 = dedupRefs(l1RefsFromBlock);
    l1Canon = b1[0];
    // Only verses the side laid at [L3], or cited in its answer, print as [L3]. A verse cited only
    // under [L2] or [L4] of the block is not one.
    const combinedL3 = dedupRefs([...l3RefsFromBlock, ...surfaceRefs]).filter(
      ref => ref.toLowerCase() !== l1Canon.toLowerCase(),
    );
    l3Canons = combinedL3;
  } else {
    const allOrdered = dedupRefs([...surfaceRefs, ...blockAllRefs]);
    if (allOrdered.length > 0) {
      l1Canon = allOrdered[0];
      l3Canons = allOrdered.slice(1);
    }
  }

  const strongSearch = [l2Span, answerSurface, roundBlock].filter(Boolean).join(' ');
  const strongMatch = strongSearch.match(/\b([GH])0*(\d{1,5})\b/i);
  const strongCode = strongMatch ? `${strongMatch[1].toUpperCase()}${strongMatch[2]}` : 'NONE';
  const carries = String(entry.response_carries || '').trim();
  const quote = String(entry.response_quote || '').trim();
  const roundPrefix = entry.response_layers_round ? `[${entry.response_layers_round}] ` : '';
  const l4Text = carries
    ? `${roundPrefix}${carries}`
    : quote
      ? `${roundPrefix}${quote}`
      : entry.response_layers_round
        ? `Layers shown in [${entry.response_layers_round}].`
        : 'Answered from earlier rounds.';

  const syntheticAnswerCard: BadTestimonyClaimCard = {
    l1_verse: l1Canon,
    l2_lexicon: {
      strong: strongCode,
      served_gloss_check: strongCode === 'NONE' ? 'NONE_CITED' : 'MATCHES_SHEET',
      served_gloss_snippet: null,
    },
    l3_support: l3Canons.length > 0 ? l3Canons.join('; ') : 'NONE',
    l4_footing: {
      tagged_l4: false,
      lower_layers_shown: 0,
      presupposes_final_answer: false,
      disputed_ground_used: null,
    },
    establishment: l4Text,
  };
  return formatEntryLayersFromCard(syntheticAnswerCard, kjvMap, lexiconMap);
}

/**
 * Draft 11 Slice (d) D3: builds the plain-language student-view JSON report for the app &
 * transcript renderer. Strictly gated on `state.enabled && state.config?.studentViewEnabled`
 * (returns `null` when OFF -> 0-byte diff). Zero corpus/DG/sight leakage.
 */
export function buildStudentBadTestimonyReportJson(
  state: BadTestimonyDashboardState | null | undefined,
  seatOutcomes?: Phase1StatementSeatInput[],
  rounds?: Record<string, string | null | undefined> | null,
  kjvMap?: Map<string, string> | Record<string, string>,
  lexiconMap?: Map<string, string> | Record<string, string>,
  exitInterviewSummary?: DebateExitInterviewSummary | null,
): StudentBadTestimonyReportPayload | null {
  if (!state || !state.enabled || !state.config?.studentViewEnabled) {
    return null;
  }

  const extras = computePhase2PageExtras(state);
  const ackMap = state.phase2_judge_acknowledgments || {};
  const activeSeats: Phase1StatementSeatInput[] = (seatOutcomes || []).filter(j => j && !j.removed);
  const orderedSeatNames: string[] = [];
  for (const j of activeSeats) {
    if (j.seat && !orderedSeatNames.includes(j.seat)) orderedSeatNames.push(j.seat);
  }
  for (const seat of Object.keys(ackMap)) {
    if (seat && !orderedSeatNames.includes(seat)) orderedSeatNames.push(seat);
  }
  const seatOutcomeByName = new Map<string, Phase1StatementSeatInput>();
  for (const j of activeSeats) {
    if (j.seat) seatOutcomeByName.set(j.seat, j);
  }
  const enteredConceded = Array.isArray(state.phase2_entered_conceded) ? state.phase2_entered_conceded : [];

  const ledger = Array.isArray(state.phase2_ledger) ? state.phase2_ledger : [];
  const items: StudentBadTestimonyReportItem[] = ledger.map(entry => {
    const sideLabel: 'Defender' | 'Challenger' = entry.side === 'DEFENDER' ? 'Defender' : 'Challenger';
    const roundNum = roundKeyToRoundNum(entry.round);
    const answered = entry.status === 'ANSWERED' && !entry.not_circular;
    const ly = answered
      ? formatAnsweredEntryLayers(entry, kjvMap, lexiconMap, rounds)
      : formatEntryLayersFromCard(entry.card, kjvMap, lexiconMap);
    const layersStr = `[L1] ${ly.l1} [L2] ${ly.l2} [L3] ${ly.l3} [L4] ${ly.l4}`;
    const pageNum = extras.btPageNumByLedgerNum.get(entry.num);

    const isCountableEntry =
      entry.count > 0 &&
      entry.status !== 'ANSWERED' &&
      entry.status !== 'DISPUTED' &&
      entry.status !== 'NOT_SHOWN' &&
      entry.status !== 'CORRECTED_BY_SIDE' &&
      !isDefenderClearedByBoth(entry) &&
      !isChallengerClearedByBoth(entry);
    const linkIdUp = entry.link_id ? entry.link_id.trim().toUpperCase() : '';
    const matchingConcedeRef = linkIdUp
      ? enteredConceded.find(ec => {
          if (ec.side !== entry.side || ec.id.trim().toUpperCase() !== linkIdUp) return false;
          if (ec.source === 'KEYSTONE_SELF_CONCEDE') {
            const pageNums =
              Array.isArray(ec.page_line_nums) && ec.page_line_nums.length > 0
                ? ec.page_line_nums
                : Array.isArray(ec.line_nums)
                  ? ec.line_nums
                  : [];
            return pageNum != null && (pageNums.length === 0 || pageNums.includes(pageNum));
          }
          if (!isCountableEntry) return false;
          const ledgerNums = Array.isArray(ec.line_nums) ? ec.line_nums : [];
          return ledgerNums.length === 0 || ledgerNums.includes(entry.num);
        })
      : undefined;

    const judgesSaid: StudentBadTestimonyJudgeSay[] = [];
    let yesCount = 0;
    let noCount = 0;
    let agreeCount = 0;
    let overrideCount = 0;

    for (const seat of orderedSeatNames) {
      const seatAcks = ackMap[seat] || [];
      const ackHit = pageNum != null ? seatAcks.find(a => a.num === pageNum) : undefined;
      const ackVal = ackHit ? ackHit.against : null;
      if (ackVal === 'YES') yesCount++;
      else if (ackVal === 'NO') noCount++;

      let concedeVal: 'AGREE' | 'OVERRIDE' | null = null;
      if (linkIdUp && (matchingConcedeRef || (enteredConceded.length === 0 && isCountableEntry))) {
        const outcome = seatOutcomeByName.get(seat);
        const ca = (outcome?.verdict_ledger?.concede_answers || []).find(
          x => String(x.id || '').trim().toUpperCase() === linkIdUp,
        );
        if (ca && (ca.answer === 'AGREE' || ca.answer === 'OVERRIDE')) {
          concedeVal = ca.answer;
          if (concedeVal === 'AGREE' || !overrideStands(ca)) agreeCount++;
          else overrideCount++;
        }
      }
      if (ackVal || concedeVal) {
        judgesSaid.push({ seat, ack: ackVal, concede: concedeVal });
      }
    }

    const majorityNo = noCount > 0 && noCount > yesCount;
    const concedeOverridden = overrideCount > 0 && overrideCount > agreeCount;
    const judgesDisagreed = majorityNo || concedeOverridden;
    const disputed = entry.status === 'DISPUTED';
    const classPhrase = formatStudentClassPhrase(entry.class);

    let secondLine: string;
    let faultLine: string | null;
    if (answered) {
      secondLine = `This line was questioned. It stands, on these layers: ${layersStr}`;
      faultLine = null;
    } else if (entry.not_circular) {
      secondLine = `This line was questioned. The charge was wrong, and nothing is counted for that charge. ${notCircularText(entry.not_circular)}`;
      faultLine = null;
    } else if (disputed) {
      secondLine = 'DISPUTED';
      faultLine = null;
    } else if (isDefenderClearedByBoth(entry)) {
      secondLine = defenderClearedStudentSecondLine(entry);
      faultLine = null;
    } else if (isChallengerClearedByBoth(entry)) {
      secondLine = challengerClearedStudentSecondLine(entry);
      faultLine = null;
    } else if (entry.status === 'NOT_SHOWN') {
      secondLine = NOT_SHOWN_REPORT_LINE;
      faultLine = null;
    } else if (judgesDisagreed) {
      secondLine = `It was entered as: "${classPhrase}" The judges did not agree.`;
      faultLine = secondLine;
    } else {
      secondLine = `What is wrong with it: ${classPhrase}`;
      faultLine = classPhrase;
    }

    const judgesSaidLine =
      judgesSaid.length > 0
        ? judgesSaid
            .map(js => {
              const nm = displaySeatName(js.seat);
              if (js.ack && js.concede) return `${nm}: ${js.ack} (${js.concede})`;
              return `${nm}: ${js.ack || js.concede}`;
            })
            .join(', ')
        : 'none';

    return {
      num: entry.num,
      side: entry.side,
      side_label: sideLabel,
      round: entry.round,
      round_num: roundNum,
      quote: entry.quote,
      status: entry.status,
      class: entry.class,
      answered,
      disputed,
      judges_disagreed: judgesDisagreed,
      second_line: secondLine,
      fault_line: faultLine,
      scripture_layers: ly,
      scripture_line: layersStr,
      side_action: formatStudentSideAction(entry),
      judges_said: judgesSaid,
      judges_said_line: judgesSaidLine,
      glm_reading: entry.glm_reading ?? null,
      luna_reading: entry.luna_reading ?? null,
      response_quote: entry.response_quote ?? null,
      response_round: entry.response_round ?? null,
      response_layers_round: entry.response_layers_round ?? null,
      response_carries: entry.response_carries ?? null,
      ...(entry.quote_set_by_code_note ? { quote_set_by_code_note: entry.quote_set_by_code_note } : {}),
      ...(entry.stood_without_objection === true ? { stood_without_objection: true } : {}),
    };
  });

  const readingNotes = (state.phase2_reading_notes || [])
    .map(n => String(n || '').trim())
    .filter(Boolean);
  if (Array.isArray(state.phase2_ledger)) {
    for (const [side, label] of [['DEFENDER', 'Defender'], ['CHALLENGER', 'Challenger']] as const) {
      const late = ledger.filter(e => e.side === side && e.status === 'NOT_SHOWN').length;
      readingNotes.push(`${label}, lines questioned after the last round and not shown to the judges: ${late}`);
    }
  } else readingNotes.push('lines questioned after the last round: not counted, this debate holds no ledger');
  const unnumberedAdded = Array.isArray(state.unnumbered_l2_added)
    ? state.unnumbered_l2_added.filter(x => x && String(x.strongs_number || '').trim())
    : [];

  const exitInterviewsBySeat: Record<string, string> = {};
  for (const j of activeSeats) {
    if (!j.seat) continue;
    if (j.exit_interview) {
      const formatted = formatJudgeExitInterviewSection(j.exit_interview);
      if (formatted) exitInterviewsBySeat[j.seat] = formatted;
    }
  }
  const firstJudgingSheetsBySeat: Record<string, string> = {};
  for (const j of seatOutcomes || []) {
    if (!j || !j.seat) continue;
    const rawFirstSheet = (j as { first_judging_sheet?: string | null }).first_judging_sheet;
    if (typeof rawFirstSheet === 'string' && rawFirstSheet.trim()) {
      firstJudgingSheetsBySeat[j.seat] =
        'FIRST JUDGING SHEET, NOT COUNTED\n\n' + rawFirstSheet.trim();
    }
  }
  const hasExitInterviews = Object.keys(exitInterviewsBySeat).length > 0;
  const hasFirstJudgingSheets = Object.keys(firstJudgingSheetsBySeat).length > 0;
  const exitNotice = String(exitInterviewSummary?.notice || '').trim();

  return {
    enabled: true,
    heading: 'BAD TESTIMONY REPORT',
    items,
    reading_notes: readingNotes,
    ...(unnumberedAdded.length > 0 ? { unnumbered_l2_added: unnumberedAdded } : {}),
    ...(hasExitInterviews ? { exit_interviews: exitInterviewsBySeat } : {}),
    ...(hasFirstJudgingSheets ? { first_judging_sheets: firstJudgingSheetsBySeat } : {}),
    ...(exitNotice ? { exit_interview_notice: exitNotice } : {}),
  };
}

/**
 * Draft 11 Slice (d) D3: renders the `## BAD TESTIMONY REPORT` student-view section placed at
 * the END of the debate transcript. Returns `''` when `studentViewEnabled !== true` (0-byte diff).
 */
export function renderStudentBadTestimonyReportSection(
  state: BadTestimonyDashboardState | null | undefined,
  seatOutcomes?: Phase1StatementSeatInput[],
  rounds?: Record<string, string | null | undefined> | null,
  kjvMap?: Map<string, string> | Record<string, string>,
  lexiconMap?: Map<string, string> | Record<string, string>,
): string {
  const report = buildStudentBadTestimonyReportJson(state, seatOutcomes, rounds, kjvMap, lexiconMap);
  if (!report) return '';

  const lines: string[] = ['## BAD TESTIMONY REPORT', ''];
  if (report.items.length === 0) {
    lines.push('No bad testimony entries were recorded for this debate.');
  } else {
    for (let i = 0; i < report.items.length; i++) {
      const it = report.items[i];
      if (i > 0) lines.push('');
      lines.push(`What was said: "${it.quote}" (${it.side_label}, Round ${it.round_num})`);
      if (it.quote_set_by_code_note) {
        lines.push(`Note: ${it.quote_set_by_code_note}`);
      }
      if (it.stood_without_objection === true) {
        lines.push(PHASE2_STOOD_WITHOUT_OBJECTION_NOTE);
      }
      if (it.disputed) {
        lines.push('DISPUTED');
        if (it.glm_reading) lines.push(`GLM 5.3 reading: ${it.glm_reading}`);
        if (it.luna_reading) lines.push(`Luna 6 reading: ${it.luna_reading}`);
        lines.push(`What the side did about it: ${it.side_action}`);
        lines.push(`What the judges said: ${it.judges_said_line}`);
        continue;
      }
      if (it.answered) {
        lines.push('ANSWERED');
        lines.push(it.second_line);
        if (it.response_quote) {
          const roundLabel = it.response_round || 'prior';
          const layersLabel = it.response_layers_round ? `, layers from ${it.response_layers_round}` : '';
          lines.push(`Answer (${roundLabel}${layersLabel}): "${it.response_quote}"`);
        }
        if (it.response_carries) {
          lines.push(`How its layers carry the line: ${it.response_carries}`);
        }
      } else {
        lines.push(it.second_line);
        lines.push(`What the scripture shows: ${it.scripture_line}`);
      }
      lines.push(`What the side did about it: ${it.side_action}`);
      lines.push(`What the judges said: ${it.judges_said_line}`);
    }
  }
  if (report.reading_notes.length > 0) {
    lines.push('');
    lines.push('Reading notices:');
    for (const note of report.reading_notes) {
      lines.push(`- ${note}`);
    }
  }
  if (Array.isArray(report.unnumbered_l2_added) && report.unnumbered_l2_added.length > 0) {
    lines.push('');
    lines.push('Lexicon entries added for unnumbered [L2] words:');
    for (const item of report.unnumbered_l2_added) {
      lines.push(`- [${item.round}] ${item.side}: ${item.strongs_number} (${item.match_method}) -- "${item.l2_words}"`);
    }
  }
  return lines.join('\n').trimEnd();
}

// ============================================================================
// Order 7: Automatic Keystone Concede via Dual terra-C / terra-D Sort + Join
// (WALL-17293 #4, WALL-17294, WALL-17296, WALL-17297 #3..4, WALL-17298, WALL-17299 #2..3)
// ============================================================================

function order7PureHashHex(text: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  const s = String(text || '');
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ ((c + i) & 0xffff), 0x85ebca6b) >>> 0;
  }
  return `${h1.toString(16).padStart(8, '0')}${h2.toString(16).padStart(8, '0')}`;
}

export function extractOrder7RowsLaid(reason?: string | null): string {
  const r = String(reason || '');
  if (!r) return '';
  const idx = r.search(/\|\s*\[L4\]/i);
  return (idx >= 0 ? r.slice(0, idx) : r).trim();
}

export function formatOrder7ReaderLayersLine(
  label: 'First reading' | 'Second reading',
  ly: Order7FourLayers | null | undefined,
): string {
  const cleanLayer = (v: unknown): string =>
    String(v || '')
      .trim()
      .replace(/^\s*\[L[1-4]\]\s*/i, '')
      .trim() || 'NOT LAID';
  const l1 = cleanLayer(ly?.l1);
  const l2 = cleanLayer(ly?.l2);
  const l3 = cleanLayer(ly?.l3);
  const l4 = cleanLayer(ly?.l4);
  return `${label}: [L1] ${l1} [L2] ${l2} [L3] ${l3} [L4] ${l4}${ly?.statement ? ` STATEMENT: ${ly.statement}` : ''}`;
}

export function buildUserPromptOrder7Sort(
  topic: string,
  facts: Array<{ side: BadTestimonySide; fact: string; reason?: string | null }>,
  /** The verses each side quoted, for a side whose setting for a fact of two parts is on. */
  quoted: QuotedRows = {},
): {
  userPrompt: string;
  factsHash: string;
  orderedFacts: Array<{ num: number; side: BadTestimonySide; fact: string; rows_laid: string }>;
} {
  const normalized = (facts || [])
    .map(f => ({
      side: f.side,
      fact: String(f.fact || '').trim(),
      rows_laid: extractOrder7RowsLaid(f.reason),
    }))
    .filter(f => f.fact.length > 0);
  // Side-blind deterministic ordering matching make_order7.mjs (no side names in prompt).
  normalized.sort((a, b) => {
    const ha = order7PureHashHex(a.fact);
    const hb = order7PureHashHex(b.fact);
    if (ha !== hb) return ha < hb ? -1 : 1;
    if (a.fact !== b.fact) return a.fact < b.fact ? -1 : 1;
    return a.side < b.side ? -1 : a.side > b.side ? 1 : 0;
  });
  const orderedFacts = layQuotedRows(topic, normalized, quoted).map((f, i) => ({
    num: i + 1,
    side: f.side,
    fact: f.fact,
    rows_laid: f.rows_laid,
  }));
  const userPrompt = [
    `TOPIC: ${String(topic || '').trim()}`,
    '',
    'NUMBERED FACTS:',
    ...orderedFacts.flatMap(f => [
      `FACT ${f.num}. "${f.fact}"`,
      f.rows_laid ? `ROWS LAID: ${f.rows_laid}` : 'ROWS LAID: none',
      '',
    ]),
  ]
    .join('\n')
    .trimEnd();
  const factsHash = order7PureHashHex(
    `${String(topic || '').trim()}\n${orderedFacts.map(f => `${f.side}|${f.fact}|${f.rows_laid}`).join('\n')}${twoPartFactEnabled() ? `\nTWO PARTS ${(['DEFENDER', 'CHALLENGER'] as const).filter(x => twoPartFactOnFor(x)).join(' ')}` : ''}`,
  );
  return { userPrompt, factsHash, orderedFacts };
}

export const ORDER7_KEYSTONE_ROWS_HEADING =
  'ROWS NAMED IN THAT KEYSTONE, WHOLE, FROM THE KING JAMES TEXT (the text itself, not words that side wrote):';
export const ORDER7_KEYSTONE_ROW_NOT_FOUND = 'NOT FOUND IN THE KING JAMES TEXT';
export const ORDER7_L1_VERSE_CODE_PREFIX = 'KJV [L1] verse (added by code from the King James text):';
/** The same line for a verse that no reader gave at [L1]: the row, or an [L3] verse. */
export const ORDER7_VERSE_CODE_PREFIX = 'KJV verse (added by code from the King James text):';

/** The texts of one entered line whose verses the entry prints whole; with the override check, the row and [L3] too. */
export const versesOfOrder7Entry = (
  jl: Pick<Order7JoinedLineRecord, 'terra_c_layers' | 'terra_d_layers'> & { row_ref?: string },
): Array<string | undefined> => [
  jl.terra_c_layers?.l1,
  jl.terra_d_layers?.l1,
  ...(overrideKeystoneFactEnabled() ? [jl.row_ref, jl.terra_c_layers?.l3, jl.terra_d_layers?.l3] : []),
];

/**
 * Formats whole KJV [L1] verse line(s) added by code under a joined line's two readings
 * (`WALL-17334 #2`, `WALL-17337 #5`, `WALL-17338 #3`).
 * Keeps each reader's `[L1]..[L4]` untouched; adds NOTHING when neither reader gave a KJV reference at `[L1]`.
 */
export function buildOrder7L1WholeVerseLines(
  jl: Pick<
    Order7JoinedLineRecord,
    'terra_c_layers' | 'terra_d_layers' | 'l1_kjv_verses' | 'l1_kjv_lookup_failed_keys'
  > & { row_ref?: string },
  kjvMap?: Map<string, string> | Record<string, string> | null,
): string[] {
  const seen = new Set<string>();
  const orderedRefs: Array<{ ref: string; key: string }> = [];
  const atL1 = new Set([jl.terra_c_layers?.l1, jl.terra_d_layers?.l1].flatMap(src => extractOrder7KeystoneRefs(src).map(r => r.key)));
  for (const src of versesOfOrder7Entry(jl)) {
    for (const r of extractOrder7KeystoneRefs(src)) {
      if (!seen.has(r.key)) {
        seen.add(r.key);
        orderedRefs.push({ ref: r.ref, key: r.key });
      }
    }
  }
  if (orderedRefs.length === 0) return [];

  const lookup = new Map<string, string>();
  if (kjvMap instanceof Map) {
    for (const [k, v] of kjvMap.entries()) {
      const cleanV = String(v ?? '').trim();
      if (cleanV) lookup.set(String(k).trim().toLowerCase(), cleanV);
    }
  } else if (kjvMap && typeof kjvMap === 'object') {
    for (const [k, v] of Object.entries(kjvMap)) {
      const cleanV = String(v ?? '').trim();
      if (cleanV) lookup.set(String(k).trim().toLowerCase(), cleanV);
    }
  }
  for (const stored of jl.l1_kjv_verses || []) {
    const cleanRef = String(stored?.ref || '').trim();
    const cleanTxt = String(stored?.text || '').trim();
    if (cleanRef && cleanTxt) {
      const k = cleanRef.toLowerCase();
      if (!lookup.has(k) || cleanTxt !== ORDER7_KEYSTONE_ROW_NOT_FOUND) {
        lookup.set(k, cleanTxt);
      }
    }
  }

  const failedKeys = new Set(
    (jl.l1_kjv_lookup_failed_keys || [])
      .map(k => String(k || '').trim().toLowerCase())
      .filter(Boolean),
  );
  const outLines: string[] = [];
  for (const r of orderedRefs) {
    const text = lookup.get(r.key) || lookup.get(r.ref.toLowerCase());
    if (text) {
      outLines.push(`${atL1.has(r.key) ? ORDER7_L1_VERSE_CODE_PREFIX : ORDER7_VERSE_CODE_PREFIX} ${r.ref} "${text}"`);
    } else if (atL1.has(r.key) && !failedKeys.has(r.key) && !failedKeys.has(r.ref.toLowerCase())) {
      outLines.push(`${ORDER7_L1_VERSE_CODE_PREFIX} ${r.ref} "${ORDER7_KEYSTONE_ROW_NOT_FOUND}"`);
    }
  }
  return outLines;
}

/**
 * Extracts every canonical KJV reference named in a keystone line in exact order of appearance,
 * deduplicated, expanding short forms such as `"Numbers 1:2, 18"`, `"Luke 1:34-35"`, and `"Luke 1:27, 2:4"`
 * (`WALL-17313 #4`, `WALL-17321`).
 */
export function extractOrder7KeystoneRefs(
  keystoneLine: string | null | undefined,
): Array<{ book: string; chapter: number; verse: number; ref: string; key: string }> {
  const raw = String(keystoneLine || '').trim();
  if (!raw || raw === PART_A_KEYSTONE_NOT_FOUND_LABEL) return [];
  // "1:34 to 35", "1:18 through 1:20" are ranges; "1:2 and 1:18", "1:2 & 18" are lists.
  const src = raw
    .replace(
      /\b(\d{1,3}):(\d{1,3})\s+(?:to|through)\s+(?:(\d{1,3}):)?(\d{1,3})\b(?!\s*:)/g,
      (full, ch: string, v1: string, ch2: string | undefined, v2: string) =>
        (!ch2 || ch2 === ch) && Number(v2) > Number(v1) ? `${ch}:${v1}-${v2}` : full,
    )
    .replace(/(\d{1,3}:\d{1,3}(?:\s*[-\u2013,]\s*\d{1,3})*)\s*,?\s*(?:and|&)\s+(?=\d{1,3}\b)/g, '$1, ');
  // Expand same-book chapter:verse continuations such as "Luke 1:27, 2:4, 2:48" or "Romans 1:3, 9:5, 11:1"
  // while guarding comma-verse tokens against eating the start of a later ch:v or numbered book (e.g. "1 Chronicles").
  const expanded = src.replace(
    /\b((?:[1-3]\s+)?[A-Za-z][A-Za-z.]*(?:\s+of\s+[A-Za-z]+)?)\s+(\d{1,3}:\d{1,3}(?:\s*[-\u2013]\s*\d{1,3})?(?:\s*,\s*\d{1,3}\b(?!\s*(?::|Chronicles|Corinthians|Esdras|John|Kings|Maccabees|Peter|Samuel|Thessalonians|Timothy)\b)(?:\s*[-\u2013]\s*\d{1,3})?)*)((?:\s*[,;]\s*\d{1,3}:\d{1,3}(?:\s*[-\u2013]\s*\d{1,3})?(?:\s*,\s*\d{1,3}\b(?!\s*(?::|Chronicles|Corinthians|Esdras|John|Kings|Maccabees|Peter|Samuel|Thessalonians|Timothy)\b)(?:\s*[-\u2013]\s*\d{1,3})?)*)+)/g,
    (full, bookRaw: string, firstSpan: string, tail: string) => {
      const probe = extractAllCanonicalKjvRefs(`${bookRaw} ${firstSpan}`);
      if (probe.length === 0) return full;
      const canonBook = probe[0].book;
      const rewrittenTail = tail.replace(
        /([,;]\s*)(\d{1,3}:\d{1,3})/g,
        (_m, sep: string, cv: string) => `${sep}${canonBook} ${cv}`,
      );
      return `${bookRaw} ${firstSpan}${rewrittenTail}`;
    },
  );
  return extractAllCanonicalKjvRefs(expanded).map(r => ({
    book: r.book,
    chapter: r.chapter,
    verse: r.verse,
    ref: `${r.book} ${r.chapter}:${r.verse}`,
    key: r.key,
  }));
}

export function buildUserPromptOrder7Keystone(
  side: BadTestimonySide,
  keystoneEntry: BadTestimonyKeystoneGrantsEntry,
  rounds: Record<string, string | undefined>,
  otherKeystoneEntry: BadTestimonyKeystoneGrantsEntry | null | undefined,
  lineFacts: string[],
  otherKeystoneKjvMap?: Map<string, string> | Record<string, string> | null,
): string {
  let base = buildUserPromptP4Keystone(side, keystoneEntry, rounds, otherKeystoneEntry).trimEnd();
  const otherRefs =
    otherKeystoneEntry && otherKeystoneEntry.keystone_line !== PART_A_KEYSTONE_NOT_FOUND_LABEL
      ? extractOrder7KeystoneRefs(otherKeystoneEntry.keystone_line)
      : [];
  if (otherRefs.length > 0) {
    const lookup = new Map<string, string>();
    if (otherKeystoneKjvMap instanceof Map) {
      for (const [k, v] of otherKeystoneKjvMap.entries()) {
        const cleanV = String(v ?? '').trim();
        if (cleanV) lookup.set(String(k).trim().toLowerCase(), cleanV);
      }
    } else if (otherKeystoneKjvMap && typeof otherKeystoneKjvMap === 'object') {
      for (const [k, v] of Object.entries(otherKeystoneKjvMap)) {
        const cleanV = String(v ?? '').trim();
        if (cleanV) lookup.set(String(k).trim().toLowerCase(), cleanV);
      }
    }
    const rowLines = otherRefs.map(r => {
      const text = lookup.get(r.key) || lookup.get(r.ref.toLowerCase()) || ORDER7_KEYSTONE_ROW_NOT_FOUND;
      return `${r.ref} "${text}"`;
    });
    const marker = '\n\nNUMBERED LINES OF THIS SIDE:';
    const markerIdx = base.indexOf(marker);
    if (markerIdx >= 0) {
      const head = base.slice(0, markerIdx).trimEnd();
      base = `${head}\n\n${ORDER7_KEYSTONE_ROWS_HEADING}\n${rowLines.join('\n')}${base.slice(markerIdx)}`;
    } else {
      base = `${base}\n\n${ORDER7_KEYSTONE_ROWS_HEADING}\n${rowLines.join('\n')}`;
    }
  }
  return [
    base,
    '',
    'NUMBERED FACTS OF THIS SIDE:',
    ...(lineFacts.length > 0 ? lineFacts.map((f, i) => `FACT ${i + 1}. "${f}"`) : ['NONE']),
  ].join('\n');
}

const ORDER7_WHOLE_PLACEHOLDER_RE = /^(?:NOT\s+LAID|NO\s+VERSE|NONE|NONE_CITED|N\/A|NA|NULL|[\-\u2013\u2014]+)\.?$/i;
const ORDER7_LOWER_PREFIX_PLACEHOLDER_RE =
  /^(?:NOT\s+LAID\b|NO\s+VERSE\b|[\-\u2013\u2014]+(?:\s|$))/i;

export function isOrder7SubstantiveLower(val: unknown): boolean {
  const s = String(val ?? '').trim();
  if (!s) return false;
  if (ORDER7_WHOLE_PLACEHOLDER_RE.test(s)) return false;
  if (ORDER7_LOWER_PREFIX_PLACEHOLDER_RE.test(s)) return false;
  return true;
}

export function isOrder7SubstantiveText(val: unknown): boolean {
  const s = String(val ?? '').trim();
  if (!s) return false;
  if (ORDER7_WHOLE_PLACEHOLDER_RE.test(s)) return false;
  return true;
}

function isOrder7SubstantiveLinkValue(val: unknown): boolean {
  return isSubstantiveLinkValue(String(val ?? ''));
}

export function coerceOrder7LinksToObject(rawLinks: unknown): Record<string, string> | null {
  return coerceLinksToObject(rawLinks);
}

export type Order7SortLayerClass = 'VALID_L4' | 'NO_ROW_LAID' | 'NOT_ENTERED_NO_LAYERS';

/**
 * Classifies an Order 7 SORT item (`WALL-17761 #2`, `WALL-17762 #1`, `WALL-17766 #2(a)-(c)`):
 * - Decides by the layers shown FIRST (`hasValidOrder7Layers`): >=2 substantive lower layers with
 *   valid `links` (shared `coerceLinksToObject` / `WALL-17749 #5`) and substantive `l4` -> `VALID_L4`
 *   (even where no row was laid, per `17766 #2(b)`).
 * - Where rows ARE laid (`hasRowLaid=true`), `note` clears NOTHING (`17762 #1`) -> `NOT_ENTERED_NO_LAYERS`.
 * - Where NO row is laid (`hasRowLaid=false`) and fewer than two valid lower layers/links are shown:
 *   substantive `note` -> `NO_ROW_LAID` (stored as a sorting note, never printed as `[L4]`);
 *   empty/placeholder `note` (even if `l4` holds unfooted prose) -> `NOT_ENTERED_NO_LAYERS`.
 */
export function classifyOrder7SortItemLayers(
  item: Pick<Order7SortItem, 'layers' | 'note'> | null | undefined,
  hasRowLaid: boolean,
): Order7SortLayerClass {
  if (!item) return 'NOT_ENTERED_NO_LAYERS';
  if (hasValidOrder7Layers(item.layers, { allowNoRow: false })) {
    return decisionStatementsEnabled() && !item.layers.statement ? 'NOT_ENTERED_NO_LAYERS' : 'VALID_L4';
  }
  if (hasRowLaid) return 'NOT_ENTERED_NO_LAYERS';
  return isOrder7SubstantiveText(item.note) ? 'NO_ROW_LAID' : 'NOT_ENTERED_NO_LAYERS';
}

export function formatOrder7SortItemLine(
  label: 'First reading' | 'Second reading',
  item: Order7SortItem | null | undefined,
): string {
  if (!item || item.not_entered_no_layers) {
    return `${label}: NOT ENTERED: NO LAYERS`;
  }
  if (item.no_row_laid) {
    const cleanNote = String(item.note || '').trim();
    return cleanNote ? `${label}: NO ROW LAID: ${cleanNote}` : `${label}: NO ROW LAID`;
  }
  return formatOrder7ReaderLayersLine(label, item.layers);
}

export function hasValidOrder7Layers(
  layers: Order7FourLayers | null | undefined,
  _opts?: { allowNoRow?: boolean },
): boolean {
  if (!layers || typeof layers !== 'object') return false;
  if (!isOrder7SubstantiveText(layers.l4)) return false;
  const shownKeys: Array<'l1' | 'l2' | 'l3'> = [];
  if (isOrder7SubstantiveLower(layers.l1)) shownKeys.push('l1');
  if (isOrder7SubstantiveLower(layers.l2)) shownKeys.push('l2');
  if (isOrder7SubstantiveLower(layers.l3)) shownKeys.push('l3');

  if (shownKeys.length < 2) return false;
  // The form of these two calls gives NOT LAID as the mark of a layer with no row; a blank is not a mark.
  if (fourLayersRequired() && [layers.l1, layers.l2, layers.l3].some(x => !String(x ?? '').trim())) return false;

  const coerced = coerceOrder7LinksToObject(layers.links);
  if (!coerced) return false;
  return shownKeys.every(k => isOrder7SubstantiveLinkValue(coerced[k]));
}

export function parseOrder7LayersObj(raw: unknown): Order7FourLayers {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  let links: Record<string, string> | string | undefined;
  const coerced = coerceOrder7LinksToObject(obj.links);
  if (coerced) {
    links = coerced;
  } else if (typeof obj.links === 'string' && obj.links.trim()) {
    links = obj.links.trim();
  } else if (obj.links && typeof obj.links === 'object' && !Array.isArray(obj.links)) {
    const rec: Record<string, string> = {};
    for (const [k, v] of Object.entries(obj.links as Record<string, unknown>)) {
      const kLow = k.trim().toLowerCase().replace(/^\[?(l[123])\]?$/, '$1');
      const val = String(v ?? '').trim();
      if (kLow && val) rec[kLow] = val;
    }
    if (Object.keys(rec).length > 0) links = rec;
  }
  const blank = fourLayersRequired() ? '' : 'NOT LAID';
  return {
    l1: String(obj.l1 ?? '').trim() || blank,
    l2: String(obj.l2 ?? '').trim() || blank,
    l3: String(obj.l3 ?? '').trim() || blank,
    ...(links !== undefined ? { links } : {}),
    l4: String(obj.l4 ?? '').trim() || 'NOT LAID',
  };
}

export function parseOrder7SortReply(parsedObj: Record<string, unknown> | null | undefined): Order7SortItem[] {
  if (!parsedObj || !Array.isArray(parsedObj.items)) return [];
  const out: Order7SortItem[] = [];
  for (const raw of parsedObj.items) {
    if (!raw || typeof raw !== 'object') continue;
    const rec = raw as Record<string, unknown>;
    const num = Number(rec.num);
    if (!Number.isInteger(num) || num <= 0) continue;
    const rawSort = String(rec.sort || '').trim().toUpperCase();
    const sort: Order7SortVerdict =
      rawSort === 'LINE' ? 'LINE' : rawSort === 'STATED' ? 'STATED' : 'OTHER';
    const person = String(rec.person ?? 'NONE').trim() || 'NONE';
    const rawLayers = rec.layers && typeof rec.layers === 'object' ? (rec.layers as Record<string, unknown>) : null;
    const rawNote =
      typeof rec.note === 'string'
        ? rec.note.trim()
        : rawLayers && typeof rawLayers.note === 'string'
          ? rawLayers.note.trim()
          : '';
    out.push({
      num,
      sort,
      person,
      ...(twoPartFactEnabled() && String(rec.split ?? '').trim().toUpperCase() === 'YES' ? { split: true } : {}),
      layers: withStatementOf(parseOrder7LayersObj(rec.layers), rec)!,
      ...(rawNote ? { note: rawNote } : {}),
    });
  }
  return out;
}

export function parseOrder7KeystoneReply(parsedObj: Record<string, unknown> | null | undefined): Order7KeystoneItem[] {
  if (!parsedObj || !Array.isArray(parsedObj.items)) return [];
  const out: Order7KeystoneItem[] = [];
  for (const raw of parsedObj.items) {
    if (!raw || typeof raw !== 'object') continue;
    const rec = raw as Record<string, unknown>;
    const num = Number(rec.num);
    if (!Number.isInteger(num) || num <= 0) continue;
    const answer: 'YES' | 'NO' = String(rec.answer || '').trim().toUpperCase() === 'YES' ? 'YES' : 'NO';
    const grants: 'YES' | 'NO' = String(rec.grants || '').trim().toUpperCase() === 'YES' ? 'YES' : 'NO';
    let fact: number | null = null;
    if (rec.fact !== null && rec.fact !== undefined && rec.fact !== '') {
      const fNum = Number(rec.fact);
      if (Number.isInteger(fNum) && fNum > 0) fact = fNum;
    }
    const line = String(rec.line || '').trim();
    // WALL-17293 2(c): NEVER drop or truncate l4 when l4.length > 130.
    out.push({
      num,
      answer,
      grants,
      fact,
      line,
      layers: parseOrder7LayersObj(rec.layers),
    });
  }
  return out;
}

export function evaluateOrder7SortAgreement(params: {
  topic: string;
  factsHash: string;
  orderedFacts: Array<{ num: number; side: BadTestimonySide; fact: string; rows_laid: string }>;
  terraCStatus: 'OK' | 'NO_RESULT' | 'SKIPPED';
  terraDStatus: 'OK' | 'NO_RESULT' | 'SKIPPED';
  terraCItems: Order7SortItem[];
  terraDItems: Order7SortItem[];
  enforceLayers?: boolean;
  warningsOut?: string[];
}): Order7SortState {
  if (params.orderedFacts.length === 0) {
    return {
      facts_hash: params.factsHash,
      topic: params.topic,
      status: 'NO_FACTS',
      terra_c_status: 'SKIPPED',
      terra_d_status: 'SKIPPED',
      facts: [],
      agreed_line_facts_by_side: { DEFENDER: [], CHALLENGER: [] },
    };
  }
  const enforceLayers = params.enforceLayers === true;
  const cMap = new Map(params.terraCItems.map(it => [it.num, it]));
  const dMap = new Map(params.terraDItems.map(it => [it.num, it]));
  const bothOk = params.terraCStatus === 'OK' && params.terraDStatus === 'OK';
  const agreedBySide: Record<BadTestimonySide, string[]> = { DEFENDER: [], CHALLENGER: [] };
  const factRecords: Order7FactSortRecord[] = params.orderedFacts.map(f => {
    let tc = cMap.get(f.num) || null;
    let td = dMap.get(f.num) || null;
    const hasRowLaid = Boolean(String(f.rows_laid || '').trim());
    const applySortLayerRule = (
      item: Order7SortItem | null,
      readerLabel: 'terra-C' | 'terra-D',
    ): Order7SortItem | null => {
      if (!enforceLayers || !item || item.sort !== 'LINE') return item;
      const cls = classifyOrder7SortItemLayers(item, hasRowLaid);
      if (cls === 'VALID_L4') return item;
      if (cls === 'NO_ROW_LAID') {
        // WALL-17760 #1 / 17761 #2 / 17766 #2(c): kept as sorting note NO ROW LAID, NEVER printed/stored as [L4].
        const cleanNote = String(item.note || '').trim();
        return {
          ...item,
          note: cleanNote,
          no_row_laid: true,
          sort_status_label: 'NO ROW LAID',
          layers: { ...item.layers, l4: 'NOT LAID' },
        };
      }
      params.warningsOut?.push(
        `Order 7 SORT (${f.side}, fact ${f.num}, ${readerLabel}): NOT ENTERED: NO LAYERS.`,
      );
      return {
        ...item,
        not_entered_no_layers: true,
        not_entered_reason: 'NOT ENTERED: NO LAYERS',
        sort_status_label: 'NOT ENTERED: NO LAYERS',
        layers: hasRowLaid ? item.layers : { ...item.layers, l4: 'NOT LAID' },
      };
    };
    tc = applySortLayerRule(tc, 'terra-C');
    td = applySortLayerRule(td, 'terra-D');
    const agreedLine = Boolean(
      bothOk &&
        tc?.sort === 'LINE' &&
        !tc.not_entered_no_layers &&
        td?.sort === 'LINE' &&
        !td.not_entered_no_layers &&
        (!twoPartFactOnFor(f.side) || samePerson(tc, td)),
    );
    if (!agreedLine && bothOk && twoPartFactOnFor(f.side) && tc?.sort === 'LINE' && td?.sort === 'LINE' && !samePerson(tc, td)) {
      params.warningsOut?.push(`Order 7 SORT (${f.side}, fact ${f.num}): the two readings do not name the same person ("${tc.person}" and "${td.person}"). Nothing is agreed.`);
    }
    if (agreedLine && !agreedBySide[f.side].includes(f.fact)) {
      agreedBySide[f.side].push(f.fact);
    }
    return {
      num: f.num,
      side: f.side,
      fact: f.fact,
      rows_laid: f.rows_laid,
      terra_c: tc,
      terra_d: td,
      agreed_line: agreedLine,
    };
  });
  return {
    facts_hash: params.factsHash,
    topic: params.topic,
    status: bothOk ? 'COMPLETED' : 'INCOMPLETE',
    terra_c_status: params.terraCStatus,
    terra_d_status: params.terraDStatus,
    facts: factRecords,
    agreed_line_facts_by_side: agreedBySide,
    ...(enforceLayers ? { layers_enforced: true } : {}),
  };
}

/**
 * The rows of a keystone: those its line names, then those of the declared links that the line names by number
 * ("D1 through D5", "C1 to C4", "link 2"). The numbers are those of the side's own Round 1 chain, so a keystone line
 * of a later round keeps the rows of its line alone. One rule for both sides (Wall 18896 E 2, 18899 C).
 */
export function order7RowsOfKeystone(
  ke: Pick<BadTestimonyKeystoneGrantsEntry, 'side' | 'keystone_line' | 'keystone_round'>,
  rounds: Record<string, string | null | undefined>,
): Array<ReturnType<typeof extractOrder7KeystoneRefs>[number] & { from_link?: number }> {
  const line = String(ke.keystone_line || '');
  const rows: ReturnType<typeof order7RowsOfKeystone> = extractOrder7KeystoneRefs(line);
  const [p, round1] = ke.side === 'DEFENDER' ? (['D', 'CR1'] as const) : (['C', 'DR1'] as const);
  if (ke.keystone_round !== round1) return rows;
  const nums = new Set<number>();
  // A bare number after a comma may open a book's name ("D1, 2 Samuel 7:12"): it is no link.
  const n = '\\d{1,2}(?![\\d:])(?!\\s+[A-Z][a-z]+\\s+\\d)';
  const named = [
    ...line.matchAll(new RegExp(`\\b${p}(${n}(?:\\s*(?:(?:,\\s*and|,|and|&)\\s*${p}|(?:to|through|-|\\u2013)\\s*${p}?)${n})*)`, 'g')),
    ...line.matchAll(new RegExp(`\\b(?:[Ll]inks?|LINKS?)\\s+${p}?(${n}(?:\\s*(?:,\\s*and|,|and|&|to|through|-|\\u2013)\\s*${p}?${n})*)`, 'g')),
  ];
  for (const m of named) {
    const t = m[1].replace(new RegExp(`${p}(?=\\d)`, 'gi'), '');
    for (const d of t.match(/\d+/g) || []) nums.add(Number(d));
    for (const r of t.matchAll(/(\d+)\s*(?:to|through|-|\u2013)\s*(\d+)/g)) {
      for (let k = Number(r[1]); k <= Math.min(Number(r[2]), 12); k++) nums.add(k);
    }
  }
  if (nums.size === 0) return rows;
  const seen = new Set(rows.map(r => r.key));
  for (const l of parseDeclaredLinks(String(rounds[round1] || ''), p)) {
    if (!nums.has(l.n)) continue;
    for (const r of extractOrder7KeystoneRefs(l.text)) {
      if (!seen.has(r.key)) {
        seen.add(r.key);
        rows.push({ ...r, from_link: l.n });
      }
    }
  }
  return rows;
}

/** Rows of the other side's keystone that a reader laid, [L1] first, then [L3]; those of its line before those of its links. */
export function order7KeystoneRowsLaid(
  ly: Order7FourLayers,
  otherKeystoneRefs: Array<{ ref: string; key: string; from_link?: number }>,
): string[] {
  const named = new Map(otherKeystoneRefs.map(r => [r.key, r.ref]));
  const out: string[] = [];
  for (const src of [ly.l1, ly.l3]) {
    for (const r of extractOrder7KeystoneRefs(src)) {
      const ref = named.get(r.key);
      if (ref && !out.includes(ref)) out.push(ref);
    }
  }
  const fromLink = new Set(otherKeystoneRefs.filter(r => r.from_link !== undefined).map(r => r.ref));
  return [...out.filter(r => !fromLink.has(r)), ...out.filter(r => fromLink.has(r))];
}

/** Where the printed row stands: in the other side's keystone, or in a link that it names (words: Wall 18903 E). */
export function order7RowLaidWords(jl: Pick<Order7JoinedLineRecord, 'row_ref' | 'row_links'>): string {
  const linkOf = new Map((jl.row_links || []).map(r => [r.ref, r.link]));
  if (linkOf.size === 0) {
    return `${jl.row_ref} ${jl.row_ref.includes(' and ') ? 'say, rows' : 'says, a row'} laid in the other side's keystone`;
  }
  return jl.row_ref
    .split(' and ')
    .map(ref => {
      const link = linkOf.get(ref);
      return `${ref} says, a row laid in ${link ? `${link}, a link the other side's keystone names` : "the other side's keystone"}`;
    })
    .join(', and what ');
}

/** The row both readers laid; where they share none, the first of each. */
export function order7PrintedRow(cRows: string[], dRows: string[]): string {
  const shared = cRows.find(r => dRows.includes(r));
  return shared || `${cRows[0]} and ${dRows[0]}`;
}

/**
 * True where the whole line is quoted (quotation marks at both ends, or a `>` before it) and the other side
 * wrote the same words in a round before this one. Words quoted from the other side are not the side's own.
 */
export function quotesOtherSideWhole(
  line: string,
  round: BadTestimonyRoundKey,
  side: BadTestimonySide,
  rounds: Record<string, string | null | undefined>,
): boolean {
  const raw = String(line || '').trim();
  const bare = raw.replace(/^(?:[-*\u2022]\s+|\*\*|\[(?:L[1-4]|CR[1-4]|DR[1-4])\]\s*)+/i, '').trim();
  const quoted = /^>/.test(bare) || (/^["\u201c]/.test(bare) && /["\u201d][.,;]?$/.test(bare));
  if (!quoted) return false;
  const words = normalizeOverlapText(bare.replace(/^>\s*/, ''));
  if (!words) return false;
  const order: BadTestimonyRoundKey[] = ['CR1', 'DR1', 'CR2', 'DR2', 'CR3', 'DR3', 'CR4', 'DR4'];
  const other = side === 'DEFENDER' ? 'DR' : 'CR';
  return order
    .slice(0, order.indexOf(round))
    .some(k => k.startsWith(other) && normalizeOverlapText(String(rounds[k] || '')).includes(words));
}

/** True where every place of the line in its round stands in a block headed by a link of the OTHER side (`**D6.** ...`). */
export function standsUnderOtherSidesLink(
  line: string,
  round: BadTestimonyRoundKey,
  side: BadTestimonySide,
  rounds: Record<string, string | null | undefined>,
): boolean {
  const want = normalizeOverlapText(line);
  if (!want) return false;
  const other = side === 'DEFENDER' ? 'C' : 'D';
  const phys = String(rounds[round] || '').split(/\r?\n/);
  let places = 0;
  for (let i = 0; i < phys.length; i++) {
    if (!normalizeOverlapText(phys[i]).includes(want)) continue;
    places++;
    let under = false;
    for (let j = i; j >= 0; j--) {
      const head = phys[j].match(/^\s*(#+\s*)?(\*\*\s*)?(?:LINK\s+)?([CD])\d+\b/i);
      if (head && (head[1] || head[2])) {
        under = head[3].toUpperCase() === other;
        break;
      }
      if (/^\s*(?:#+\s|---+\s*$)/.test(phys[j])) break;
    }
    if (!under) return false;
  }
  return places > 0;
}

export function evaluateOrder7KeystoneJoin(params: {
  side: BadTestimonySide;
  keystoneEntry: BadTestimonyKeystoneGrantsEntry;
  candidateLines: Array<{ num: number; round: BadTestimonyRoundKey; quote: string }>;
  lineFacts: string[];
  rounds: Record<string, string | null | undefined>;
  terraCStatus: 'OK' | 'NO_RESULT' | 'SKIPPED';
  terraDStatus: 'OK' | 'NO_RESULT' | 'SKIPPED';
  terraCItems: Order7KeystoneItem[];
  terraDItems: Order7KeystoneItem[];
  /** Rows of the OTHER side's keystone, of its line and of the links it names (`order7RowsOfKeystone`). */
  otherKeystoneRefs: Array<{ ref: string; key: string; from_link?: number }>;
  /** Default-OFF (`ORDER7_LAYERS_ENFORCEMENT_ENABLED`): enforce >=2 lower layers, `links`, `l4`, non-empty `line`. */
  enforceLayers?: boolean;
  /** Default-OFF (`KEYSTONE_OWN_WORDS_CONCEDE_ENABLED`): both readers YES on one line enters the keystone conceded. */
  ownWords?: boolean;
}): {
  sideState: Order7KeystoneSideState;
  decision: Phase2KeystoneConcedeDecision | null;
  warnings: string[];
} {
  const { side, keystoneEntry, candidateLines, lineFacts, rounds, terraCStatus, terraDStatus } = params;
  const enforceLayers = params.enforceLayers === true;
  const warnings: string[] = [];

  const incomplete = (): {
    sideState: Order7KeystoneSideState;
    decision: null;
    warnings: string[];
  } => {
    return {
      sideState: {
        side,
        keystone_id: keystoneEntry.keystone_id,
        line_facts: [...lineFacts],
        status: 'INCOMPLETE',
        terra_c_status: terraCStatus,
        terra_d_status: terraDStatus,
        joined_lines: [],
        disputed_lines: [],
      },
      decision: null,
      warnings,
    };
  };
  // WALL-17299 #2(b): Lost reading on EITHER reader enters NOTHING and prints NOTHING as DISPUTED.
  if (terraCStatus !== 'OK' || terraDStatus !== 'OK') return incomplete();
  // A reply that leaves out a numbered line is not a whole reading.
  for (const [label, items] of [['terra-C', params.terraCItems], ['terra-D', params.terraDItems]] as const) {
    const answered = new Set(items.map(it => it.num));
    const missing = candidateLines.filter(cl => !answered.has(cl.num)).map(cl => cl.num);
    if (missing.length > 0) {
      warnings.push(`Order 7 (${side}, ${label}): line number(s) ${missing.join(', ')} not answered; reading not whole.`);
      return incomplete();
    }
  }

  const ownKeys: BadTestimonyRoundKey[] =
    side === 'DEFENDER' ? ['CR1', 'CR2', 'CR3', 'CR4'] : ['DR1', 'DR2', 'DR3', 'DR4'];
  const ownSideTextNorm = normalizeOverlapText(
    ownKeys.map(k => String(rounds[k] || '')).filter(Boolean).join('\n'),
  );
  const normKs = normalizeOverlapText(keystoneEntry.keystone_line);
  const ksVerified = Boolean(normKs && ownSideTextNorm.includes(normKs));

  const cByNum = new Map(params.terraCItems.map(it => [it.num, it]));
  const dByNum = new Map(params.terraDItems.map(it => [it.num, it]));
  const emptyLayers: Order7FourLayers = { l1: 'NOT LAID', l2: 'NOT LAID', l3: 'NOT LAID', l4: 'NOT LAID' };

  const readerMakesJoin = (
    item: Order7KeystoneItem | undefined,
    pageLine: string,
    readerLabel: string,
    lineNum: number,
  ): { joined: boolean; factText: string; blockedNoLayers?: boolean; blockedForm?: boolean } => {
    if (!item || item.grants !== 'YES' || item.fact === null) return { joined: false, factText: '' };
    if (item.fact < 1 || item.fact > lineFacts.length) {
      warnings.push(
        `Order 7 (${side}, ${readerLabel}, line ${lineNum}): fact index ${item.fact} out of range 1..${lineFacts.length}; ignored.`,
      );
      return { joined: false, factText: '' };
    }
    const normPageLine = normalizeOverlapText(pageLine);
    const lineFoundInRounds = Boolean(normPageLine && ownSideTextNorm.includes(normPageLine));
    const hasLineText = Boolean(String(item.line || '').trim());
    const lineMatchesReply = enforceLayers
      ? hasLineText && p4ReplyNamesPageLine(item.line, pageLine)
      : !hasLineText || p4ReplyNamesPageLine(item.line, pageLine);
    if (!lineFoundInRounds || !lineMatchesReply) {
      warnings.push(
        `Order 7 (${side}, ${readerLabel}, line ${lineNum}): join rejected (${
          !lineFoundInRounds
            ? 'line not found in own-side rounds'
            : !hasLineText
              ? 'empty item.line'
              : 'reader copied back a different line'
        }).`,
      );
      return { joined: false, factText: '', ...(enforceLayers ? { blockedForm: true } : {}) };
    }
    if (enforceLayers && !hasValidOrder7Layers(item.layers, { allowNoRow: false })) {
      warnings.push(`Order 7 (${side}, ${readerLabel}, line ${lineNum}): NOT ENTERED: NO LAYERS.`);
      return { joined: false, factText: '', blockedNoLayers: true };
    }
    return { joined: true, factText: lineFacts[item.fact - 1] };
  };

  const ownWords = params.ownWords === true;
  // YES to the first question of the live words. The four layers are required on every YES, whatever other switch stands.
  const readerSaysOwnWords = (
    item: Order7KeystoneItem | undefined,
    cl: { num: number; round: BadTestimonyRoundKey; quote: string },
    readerLabel: string,
  ): 'YES' | 'NO' | 'NO_LAYERS' => {
    if (!item || item.answer !== 'YES') return 'NO';
    const normPageLine = normalizeOverlapText(cl.quote);
    if (!normPageLine || !ownSideTextNorm.includes(normPageLine)) return 'NO';
    if (!p4ReplyNamesPageLine(item.line, cl.quote)) {
      warnings.push(
        `Keystone own words (${side}, ${readerLabel}, line ${cl.num}): YES not taken; the reader copied back a different line.`,
      );
      return 'NO';
    }
    if (quotesOtherSideWhole(cl.quote, cl.round, side, rounds)) {
      warnings.push(
        `Keystone own words (${side}, ${readerLabel}, line ${cl.num}): YES not taken; the line is the other side's words in quotation marks.`,
      );
      return 'NO';
    }
    // A line that repeats the keystone, or that presses a link of the other side, speaks against the side's own
    // keystone only where it also grants, withdraws or gives up in the side's own first person. So does a line that is
    // asked and stands off the page (asked_off_page): it was taken for a word on the keystone, and does not say it.
    const restated = keystoneEntry.later_restated_keystone_lines.some(r => r.num === cl.num);
    const offPage = (keystoneEntry.asked_off_page || []).some(r => r.num === cl.num);
    if (
      (restated || offPage || standsUnderOtherSidesLink(cl.quote, cl.round, side, rounds)) &&
      !matchesPartAOwnExplicitConcession(cl.quote, side)
    ) {
      warnings.push(
        `Keystone own words (${side}, ${readerLabel}, line ${cl.num}): YES not taken; the line ${
          restated || offPage ? 'says or names the keystone' : "presses the other side's link"
        } and gives nothing up.`,
      );
      return 'NO';
    }
    return hasValidOrder7Layers(item.layers, { allowNoRow: false }) ? 'YES' : 'NO_LAYERS';
  };
  const ownWordsLines: Order7OwnWordsLineRecord[] = [];

  const joinedLines: Order7JoinedLineRecord[] = [];
  const disputedLines: Order7DisputedLineRecord[] = [];
  const notEnteredNoLayersLines: Order7NotEnteredNoLayersRecord[] = [];
  const sortedCandidates = [...candidateLines].sort((a, b) => a.num - b.num);

  for (const cl of sortedCandidates) {
    const cItem = cByNum.get(cl.num);
    const dItem = dByNum.get(cl.num);
    const cJoin = readerMakesJoin(cItem, cl.quote, 'terra-C', cl.num);
    const dJoin = readerMakesJoin(dItem, cl.quote, 'terra-D', cl.num);
    const cLayers = cItem?.layers || emptyLayers;
    const dLayers = dItem?.layers || emptyLayers;

    if (ownWords) {
      const cOwn = readerSaysOwnWords(cItem, cl, 'terra-C');
      const dOwn = readerSaysOwnWords(dItem, cl, 'terra-D');
      if (cOwn === 'YES' && dOwn === 'YES') {
        ownWordsLines.push({
          side,
          keystone_id: keystoneEntry.keystone_id,
          line_num: cl.num,
          round: cl.round,
          line: cl.quote,
          terra_c_layers: cLayers,
          terra_d_layers: dLayers,
        });
      } else if (
        cOwn !== 'NO' &&
        dOwn !== 'NO' &&
        !cJoin.blockedNoLayers &&
        !dJoin.blockedNoLayers
      ) {
        const readers: Array<'First reading' | 'Second reading'> = [];
        if (cOwn === 'NO_LAYERS') readers.push('First reading');
        if (dOwn === 'NO_LAYERS') readers.push('Second reading');
        warnings.push(`Keystone own words (${side}, line ${cl.num}): NOT ENTERED: NO LAYERS.`);
        notEnteredNoLayersLines.push({
          side,
          keystone_id: keystoneEntry.keystone_id,
          line_num: cl.num,
          round: cl.round,
          line: cl.quote,
          readers,
          reason: 'NOT ENTERED: NO LAYERS',
        });
      }
    }

    const cRows = cJoin.joined ? order7KeystoneRowsLaid(cLayers, params.otherKeystoneRefs) : [];
    const dRows = dJoin.joined ? order7KeystoneRowsLaid(dLayers, params.otherKeystoneRefs) : [];
    if (cJoin.blockedNoLayers || dJoin.blockedNoLayers) {
      const blockedReaders: Array<'First reading' | 'Second reading'> = [];
      if (cJoin.blockedNoLayers) blockedReaders.push('First reading');
      if (dJoin.blockedNoLayers) blockedReaders.push('Second reading');
      notEnteredNoLayersLines.push({
        side,
        keystone_id: keystoneEntry.keystone_id,
        line_num: cl.num,
        round: cl.round,
        line: cl.quote,
        readers: blockedReaders,
        reason: 'NOT ENTERED: NO LAYERS',
      });
      continue;
    }
    if (cJoin.blockedForm || dJoin.blockedForm) {
      continue;
    }
    if ((cJoin.joined && cRows.length === 0) || (dJoin.joined && dRows.length === 0)) {
      warnings.push(
        `Order 7 (${side}, line ${cl.num}): not entered; a reader laid no row of the other side's keystone at [L1] or [L3].`,
      );
      continue;
    }

    if (cJoin.joined && dJoin.joined) {
      // WALL-17299 #2(c): if both readers join the same line to different LINE facts, preserve BOTH facts!
      const facts =
        cJoin.factText === dJoin.factText ? [cJoin.factText] : [cJoin.factText, dJoin.factText];
      const rowRef = order7PrintedRow(cRows, dRows);
      const rowLinks = rowRef.split(' and ').flatMap(ref => {
        const n = params.otherKeystoneRefs.find(r => r.ref === ref)?.from_link;
        return n === undefined ? [] : [{ ref, link: `${side === 'DEFENDER' ? 'C' : 'D'}${n}` }];
      });
      joinedLines.push({
        side,
        keystone_id: keystoneEntry.keystone_id,
        line_num: cl.num,
        round: cl.round,
        line: cl.quote,
        row_ref: rowRef,
        ...(rowLinks.length > 0 ? { row_links: rowLinks } : {}),
        facts,
        terra_c_fact: cJoin.factText,
        terra_d_fact: dJoin.factText,
        terra_c_layers: cLayers,
        terra_d_layers: dLayers,
      });
    } else if (cJoin.joined !== dJoin.joined) {
      disputedLines.push({
        side,
        keystone_id: keystoneEntry.keystone_id,
        line_num: cl.num,
        round: cl.round,
        line: cl.quote,
        terra_c_joined: cJoin.joined,
        terra_d_joined: dJoin.joined,
        terra_c_layers: cLayers,
        terra_d_layers: dLayers,
      });
    }
  }

  // A line both readers also joined to a fact stands once, with its fact.
  const ownWordsOnly = ownWordsLines.filter(o => !joinedLines.some(j => j.line_num === o.line_num));
  const enteredNums = [...joinedLines.map(j => j.line_num), ...ownWordsOnly.map(o => o.line_num)].sort(
    (a, b) => a - b,
  );
  const answerOf = (it: Order7KeystoneItem | undefined): Order7ReaderAnswerRecord['terra_c'] =>
    it ? { answer: it.answer, grants: it.grants, fact: it.fact, layers: it.layers } : null;

  if (enteredNums.length > 0 && !ksVerified) {
    warnings.push(`Order 7 (${side}): keystone line not found in that side's rounds; nothing entered.`);
    return incomplete();
  }

  const decision: Phase2KeystoneConcedeDecision | null =
    enteredNums.length > 0 && ksVerified
      ? {
          side,
          keystone_id: keystoneEntry.keystone_id,
          line_nums: enteredNums,
          glm_yes: true,
          luna_yes: true,
          line_verified_in_rounds: true,
          keystone_verified_in_rounds: ksVerified,
        }
      : null;

  return {
    sideState: {
      side,
      keystone_id: keystoneEntry.keystone_id,
      line_facts: [...lineFacts],
      status: 'COMPLETED',
      terra_c_status: terraCStatus,
      terra_d_status: terraDStatus,
      keystone_verified: ksVerified,
      joined_lines: joinedLines,
      disputed_lines: disputedLines,
      ...(notEnteredNoLayersLines.length > 0
        ? { not_entered_no_layers_lines: notEnteredNoLayersLines }
        : {}),
      ...(ownWords
        ? {
            own_words_lines: ownWordsOnly,
            reader_answers: sortedCandidates.map(cl => ({
              line_num: cl.num,
              round: cl.round,
              line: cl.quote,
              terra_c: answerOf(cByNum.get(cl.num)),
              terra_d: answerOf(dByNum.get(cl.num)),
            })),
          }
        : {}),
    },
    decision,
    warnings,
  };
}

// ============================================================================
// Class 2 Repair 7(b) (`2fb8771a2:fairjudge/w1/class2/link_question_words_w1_final.md`):
// Standalone Backup Reader Link Question Input Builder (§2), Deterministic Checks (§3),
// and Confirmed Entry Path into `phase2_ledger`.
// Strictly gated behind default-OFF `CLASS2_LINK_QUESTION_ENABLED`.
// ============================================================================

export interface Class2LinkQuestionItemContext {
  num: number;
  held: BadTestimonyHeldLinkQuestion;
  blockAndNamedLinksText: string;
}

export interface Class2LinkQuestionParsedItem {
  num: number;
  answer: 'LEADS' | 'NO LINK SHOWN' | null;
  unlinked: string | null;
  raw_layers: Record<string, unknown> | null;
  layers: FourLayers | null;
}

export function extractSideAnswerToTopicInOwnWords(
  side: BadTestimonySide,
  rounds: Record<string, string | null | undefined>,
  checklist?: CanonicalChecklist | null,
): string {
  const effectiveChecklist = resolveEffectiveCanonicalChecklist(rounds, checklist);
  const kEntries = buildKeystoneVsGrantsEntries(rounds, effectiveChecklist);
  const ke = kEntries.find(e => e.side === side);
  if (ke && ke.keystone_line && ke.keystone_line !== PART_A_KEYSTONE_NOT_FOUND_LABEL) {
    return `[${ke.keystone_round}] "${ke.keystone_line}"`;
  }
  const chkLinks = side === 'DEFENDER' ? effectiveChecklist?.defender_links : effectiveChecklist?.challenger_links;
  const ksLink = Array.isArray(chkLinks) ? chkLinks.find(l => l.is_keystone) : null;
  if (ksLink && String(ksLink.claim || '').trim()) {
    return String(ksLink.claim).trim();
  }
  const r1Key: BadTestimonyRoundKey = side === 'DEFENDER' ? 'CR1' : 'DR1';
  const firstLine = String(rounds[r1Key] || '')
    .split(/\r?\n/)
    .map(l => l.trim())
    .find(l => l.length >= 12);
  return firstLine ? `[${r1Key}] ${firstLine}` : 'NOT FOUND IN ROUND 1';
}

export function extractBlockLexiconRows(
  blockText: string,
  servedMap?: Map<string, string> | null,
  addedMap?: Map<string, string> | null,
): string[] {
  const combined = new Map<string, string>();
  if (servedMap) {
    for (const [k, v] of servedMap.entries()) combined.set(k.toUpperCase(), v);
  }
  if (addedMap) {
    for (const [k, v] of addedMap.entries()) {
      if (!combined.has(k.toUpperCase())) combined.set(k.toUpperCase(), v);
    }
  }
  if (combined.size === 0 || !String(blockText || '').trim()) return [];

  const text = String(blockText);
  const normBlockLower = text.normalize('NFD').toLowerCase();
  const strongCodes = new Set(
    (text.toUpperCase().match(/\b[GH]\d{1,5}\b/g) || []).map(c => c.toUpperCase()),
  );
  const blockWords = new Set(
    normBlockLower
      .replace(/[^a-z\s]/g, ' ')
      .split(/\s+/)
      .filter(w => w.length >= 3),
  );

  const out: string[] = [];
  const seenLines = new Set<string>();
  for (const [code, line] of combined.entries()) {
    let matched = strongCodes.has(code);
    if (!matched) {
      const head = /^[GH]\d+\s+([^:(]+)/i.exec(line);
      if (head) {
        const hw = head[1].normalize('NFD').toLowerCase().replace(/[^a-z]/g, '');
        if (hw.length >= 3 && blockWords.has(hw)) matched = true;
      }
    }
    if (matched && !seenLines.has(line)) {
      seenLines.add(line);
      out.push(line);
    }
  }
  return out;
}

/**
 * Builds the §2 (`2fb8771a2`) user prompt for the standalone backup reader Link Question call.
 * Includes TOPIC + per-step number, side, side's answer to topic, step whole, block whole,
 * named links whole, and served lexicon rows for words in the block.
 * STRICTLY EXCLUDES the admin's reason / card establishment so the backup reader answers alone.
 */
export function buildClass2LinkQuestionUserPrompt(params: {
  topic: string;
  items: BadTestimonyHeldLinkQuestion[];
  rounds: Record<string, string | null | undefined>;
  checklist?: CanonicalChecklist | null;
  servedMap?: Map<string, string> | null;
  addedMap?: Map<string, string> | null;
}): { userPrompt: string; itemContexts: Class2LinkQuestionItemContext[] } {
  const lines: string[] = [`TOPIC: ${String(params.topic || '').trim()}`];
  const itemContexts: Class2LinkQuestionItemContext[] = [];

  for (let i = 0; i < params.items.length; i++) {
    const num = i + 1;
    const held = params.items[i];
    const e = held.entry;
    const sideAnswer = extractSideAnswerToTopicInOwnWords(e.side, params.rounds, params.checklist);
    const blockText = String(held.enclosing_block || '').trim() ||
      extractEnclosingBlock(String(params.rounds[e.round] || ''), e.quote);
    const chalDeclL2 = e.side === 'CHALLENGER' && hasDeclaredChallengerChain(params.rounds);
    const chalPremMapL2 = chalDeclL2 ? challengerPremiseMapForRounds(params.rounds, params.checklist) : null;
    const namedIds = extractNamedLinkIdsFromBlock(e.side, blockText, e.round, chalDeclL2, chalPremMapL2);
    const namedBlocks = extractNamedLinkBlocksUpToRound(e.side, e.round, namedIds, params.rounds);
    const blockAndNamedLinksText = [blockText, ...namedBlocks].filter(Boolean).join('\n\n');
    const lexRows = extractBlockLexiconRows(blockAndNamedLinksText, params.servedMap, params.addedMap);

    itemContexts.push({ num, held, blockAndNamedLinksText });

    lines.push('');
    lines.push(`STEP ${num}`);
    lines.push(`SIDE: ${e.side}`);
    lines.push(`SIDE'S ANSWER TO THE TOPIC: ${sideAnswer}`);
    lines.push(`STEP (WHOLE): [${e.round}] "${e.quote}"`);
    lines.push('BLOCK (WHOLE):');
    lines.push(blockText || '(block not found)');
    lines.push('NAMED LINKS IN BLOCK (WHOLE):');
    lines.push(namedBlocks.length > 0 ? namedBlocks.join('\n\n') : 'NONE');
    lines.push('SERVED LEXICON ROWS FOR WORDS IN BLOCK:');
    lines.push(lexRows.length > 0 ? lexRows.join('\n') : 'NONE');
  }

  return {
    userPrompt: lines.join('\n'),
    itemContexts,
  };
}

export function parseClass2LinkQuestionReply(
  obj: Record<string, unknown> | null,
): Map<number, Class2LinkQuestionParsedItem> {
  const out = new Map<number, Class2LinkQuestionParsedItem>();
  if (!obj || !Array.isArray(obj.items)) return out;
  for (const raw of obj.items) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) continue;
    const rec = raw as Record<string, unknown>;
    const num = Number(rec.num);
    if (!Number.isSafeInteger(num) || num <= 0) continue;
    const ansRaw = String(rec.answer || '').toUpperCase().replace(/\s+/g, ' ').trim();
    const answer: 'LEADS' | 'NO LINK SHOWN' | null =
      ansRaw === 'LEADS' ? 'LEADS' : ansRaw === 'NO LINK SHOWN' ? 'NO LINK SHOWN' : null;
    const unlinkedRaw =
      rec.unlinked !== null && rec.unlinked !== undefined ? String(rec.unlinked).trim() : '';
    const unlinked = unlinkedRaw && !/^null$/i.test(unlinkedRaw) ? unlinkedRaw : null;
    const rawLayers =
      rec.layers && typeof rec.layers === 'object' && !Array.isArray(rec.layers)
        ? (rec.layers as Record<string, unknown>)
        : null;
    out.set(num, {
      num,
      answer,
      unlinked,
      raw_layers: rawLayers,
      layers: parseLayersRecord(rawLayers),
    });
  }
  return out;
}

function layerFieldToString(val: unknown): string {
  if (typeof val === 'string') return val.trim();
  if (Array.isArray(val)) return val.map(x => String(x ?? '').trim()).filter(Boolean).join(' ');
  if (val && typeof val === 'object') return JSON.stringify(val);
  return '';
}

function stripVerseRefsForL2Check(raw: string): string {
  let out = String(raw || '');
  for (const r of extractNormalizedVerseRefs(out)) {
    const rs = typeof r === 'string' ? r : '';
    if (!rs) continue;
    const escaped = rs.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
    out = out.replace(new RegExp(escaped, 'gi'), ' ');
  }
  out = out.replace(/\b(?:[1-3]\s+)?[A-Za-z][A-Za-z.]{1,18}\s+\d{1,3}:\d{1,3}(?:\s*-\s*\d{1,3})?\b/g, ' ');
  return out.replace(/[^A-Za-z0-9]/g, '');
}

function isLowerLayerFoundInBlock(
  layerKey: 'l1' | 'l2' | 'l3',
  layerVal: string,
  blockAndNamedLinksText: string,
  otherLayerNorms: string[] = [],
): boolean {
  const val = String(layerVal || '').trim();
  const block = String(blockAndNamedLinksText || '');
  if (!val || !block.trim()) return false;
  if (/^(?:NONE|NOT\s+LAID|NO\s+VERSE|NULL|N\/A)\b/i.test(val)) return false;

  // WALL-18120 F2: for l2, match ONLY on a shared Strong's number, a quoted span, or the whole value
  // (never on a bare verse ref, copied L1/L3 KJV quote, or single English word).
  if (layerKey !== 'l2') {
    const blockRefs = new Set(extractNormalizedVerseRefs(block));
    const valRefs = extractNormalizedVerseRefs(val);
    if (valRefs.length > 0 && valRefs.some(r => blockRefs.has(r))) {
      return true;
    }
  }

  const blockStrongs = new Set(
    (block.toUpperCase().match(/\b[GH]\d{1,5}\b/g) || []).map(c => c.toUpperCase()),
  );
  const valStrongs = (val.toUpperCase().match(/\b[GH]\d{1,5}\b/g) || []).map(c => c.toUpperCase());
  if (valStrongs.length > 0 && valStrongs.some(c => blockStrongs.has(c))) {
    return true;
  }

  if (layerKey === 'l2' && stripVerseRefsForL2Check(val).length < 6) {
    return false;
  }

  const normBlock = normText(block);
  const quotedSpans: string[] = [];
  const quoteRe = /["\u201c]([^"\u201d]{6,})["\u201d]/g;
  let m: RegExpExecArray | null;
  while ((m = quoteRe.exec(val)) !== null) {
    const nq = normText(m[1]);
    if (nq.length >= 6) quotedSpans.push(nq);
  }
  if (
    quotedSpans.some(
      nq =>
        normBlock.includes(nq) &&
        (layerKey !== 'l2' || !otherLayerNorms.some(other => other.includes(nq))),
    )
  ) {
    return true;
  }

  const normVal = normText(val);
  if (
    normVal.length >= 8 &&
    normBlock.includes(normVal) &&
    (layerKey !== 'l2' || !otherLayerNorms.some(other => other === normVal || other.includes(normVal)))
  ) {
    return true;
  }

  return false;
}

/**
 * §3 (`2fb8771a2`) deterministic check on a single backup Link Question item:
 * - WALL-18120 N2 / WALL-18121 #1: if the block is missing/empty, neither LEADS nor NO LINK SHOWN
 *   may pass -- the step is HELD (`block_not_found`) and never entered.
 * - (a) LEADS: requires valid layers (no NO VERSE escape), >= 2 distinct lower layers found in the block
 *       or a link it names, AND a substantive link sentence for each shown lower layer.
 * - (b) NO LINK SHOWN: requires `unlinked` found verbatim in the step AND valid layers of decision.
 */
export function checkClass2LinkQuestionItem(
  parsed: Class2LinkQuestionParsedItem | undefined,
  stepQuote: string,
  blockAndNamedLinksText: string,
): { valid: boolean; reason?: string } {
  if (!String(blockAndNamedLinksText || '').trim()) {
    return { valid: false, reason: 'block_not_found' };
  }
  if (!parsed || !parsed.answer) {
    return { valid: false, reason: 'missing_or_invalid_answer' };
  }
  if (parsed.answer === 'LEADS') {
    if (!hasValidDecisionLayers(parsed.raw_layers, false, true)) {
      return { valid: false, reason: 'leads_invalid_or_missing_layers' };
    }
    const rawL = parsed.raw_layers!;
    const coercedLinks = coerceLinksToObject(rawL.links);
    if (!coercedLinks) {
      return { valid: false, reason: 'leads_missing_links' };
    }
    let foundLowerWithLink = 0;
    const countedLayerNorms: string[] = [];
    // Evaluate l1 & l3 before l2 so l2 cannot reuse an L1/L3 verse quote on a zero-L2 block (#6325).
    for (const k of ['l1', 'l3', 'l2'] as const) {
      const lv = layerFieldToString(rawL[k]);
      if (!lv || /^(?:NONE|NOT\s+LAID|NO\s+VERSE|NULL|N\/A)\b/i.test(lv)) continue;
      if (!isSubstantiveLinkValue(coercedLinks[k] || '')) continue;
      const lvNorm = normText(lv);
      if (lvNorm && countedLayerNorms.includes(lvNorm)) continue;
      if (isLowerLayerFoundInBlock(k, lv, blockAndNamedLinksText, countedLayerNorms)) {
        foundLowerWithLink++;
        if (lvNorm) countedLayerNorms.push(lvNorm);
      }
    }
    if (foundLowerWithLink < 2) {
      return { valid: false, reason: 'leads_fewer_than_two_layers_in_block' };
    }
    return { valid: true };
  }

  // NO LINK SHOWN
  const normStep = normText(stepQuote);
  const normUnlinked = normText(parsed.unlinked || '');
  if (!normUnlinked || normUnlinked.length < 4 || !normStep.includes(normUnlinked)) {
    return { valid: false, reason: 'no_link_shown_unlinked_not_in_step' };
  }
  if (!hasValidDecisionLayers(parsed.raw_layers, true)) {
    return { valid: false, reason: 'no_link_shown_missing_layers' };
  }
  return { valid: true };
}

/**
 * Enters confirmed `NO LINK SHOWN` Class 2 held link questions into `phase2_ledger`
 * on the exact same entry path as circular lines (`OPEN` after R2/R3 with count=1,
 * `NOT_SHOWN` after R4 with count=0; deduplicated against already-entered rows).
 */
export function applyClass2LinkQuestionDecisionsToLedger(params: {
  existingLedger: Phase2LedgerEntry[];
  confirmed: Array<{ held: BadTestimonyHeldLinkQuestion; decision: Class2LinkQuestionDecision }>;
  afterRound: 2 | 3 | 4;
  rounds: Record<string, string | null | undefined>;
  checklist?: CanonicalChecklist | null;
}): Phase2LedgerEntry[] {
  if (params.confirmed.length === 0) return params.existingLedger;
  const effectiveChecklist = resolveEffectiveCanonicalChecklist(params.rounds, params.checklist);
  const ledger: Phase2LedgerEntry[] = params.existingLedger.map(e => ({
    ...e,
    laid_in_rounds: [...e.laid_in_rounds],
    laid_quotes: [...e.laid_quotes],
    ...(Array.isArray(e.laid_line_positions) ? { laid_line_positions: [...e.laid_line_positions] } : {}),
    ...(Array.isArray(e.laid_sightings) ? { laid_sightings: e.laid_sightings.map(s => ({ ...s })) } : {}),
  }));
  const hasDr3 = Boolean(String(params.rounds.DR3 || '').trim());
  let nextNum = ledger.reduce((mx, e) => Math.max(mx, e.num), 0) + 1;

  for (const { held, decision } of params.confirmed) {
    if (decision.outcome !== 'CONFIRMED_NO_LINK_SHOWN') continue;
    const g = held.entry;
    const alreadyEntered = ledger.some(
      ex =>
        ex.side === g.side &&
        !isEntryMismatchLedgerRow(ex) &&
        !((isDefenderClearedByBoth(ex) || isChallengerClearedByBoth(ex)) && ex.class !== g.class) &&
        entriesOverlapSameLine(g.quote, [
          ex.quote,
          ...ex.laid_quotes,
          ...(ex.response_quote ? [ex.response_quote] : []),
        ]),
    );
    if (alreadyEntered) continue;

    const bound = boundOf(g, params.rounds, effectiveChecklist);
    const isNotShown = params.afterRound === 4;
    // WALL-18060 limit c) (Plan D cure check): if marked CURED with a verified later quoted line
    // standing in a later round, record as CORRECTED_BY_SIDE (count 0); otherwise unverified CURED
    // does not clear the entry.
    const verifiedLaterCure =
      g.status_at_close === 'CURED' &&
      Boolean(g.curing_quote) &&
      isValidVerifiedCuringQuote(g.side, g.round, g.quote, g.curing_quote, params.rounds, params.afterRound);
    const entryStatus: Phase2LedgerEntry['status'] = verifiedLaterCure
      ? 'CORRECTED_BY_SIDE'
      : isNotShown
        ? 'NOT_SHOWN'
        : 'OPEN';
    const entryCount = verifiedLaterCure || isNotShown ? 0 : 1;
    const glmReadText = `${g.status_at_close} (${g.class}): ${g.card?.establishment || g.reason}`;
    const lunaReadText = `LINK QUESTION: NO LINK SHOWN (unlinked: "${decision.unlinked || ''}")`;
    const existingMismatch = ledger.find(
      ex =>
        ex.side === g.side &&
        isEntryMismatchLedgerRow(ex) &&
        entriesOverlapSameLine(g.quote, [ex.quote, ...ex.laid_quotes]),
    );

    if (existingMismatch) {
      existingMismatch.round = g.round;
      existingMismatch.entered_after_round = params.afterRound;
      existingMismatch.line_pos_in_round = bound.line_pos;
      existingMismatch.link_id = bound.link_id;
      if (g.side === 'CHALLENGER' && params.afterRound >= 3 && hasDr3) {
        existingMismatch.bound_from_dr3 = true;
      }
      existingMismatch.quote = g.quote;
      existingMismatch.class = 'CLASS 2';
      existingMismatch.card = g.card;
      existingMismatch.status = entryStatus;
      existingMismatch.dispute_kind = null;
      existingMismatch.dispute_note = null;
      existingMismatch.glm_reading = glmReadText;
      existingMismatch.luna_reading = lunaReadText;
      if (g.layers) existingMismatch.glm_layers = g.layers;
      if (decision.layers) existingMismatch.luna_layers = decision.layers;
      existingMismatch.entry_source = 'LINK_QUESTION';
      existingMismatch.count = entryCount;
      if (verifiedLaterCure && g.curing_quote) {
        existingMismatch.response_quote = g.curing_quote;
      }
      continue;
    }

    ledger.push({
      num: nextNum++,
      side: g.side,
      round: g.round,
      entered_after_round: params.afterRound,
      line_pos_in_round: bound.line_pos,
      link_id: bound.link_id,
      ...(g.side === 'CHALLENGER' && params.afterRound >= 3 && hasDr3 ? { bound_from_dr3: true } : {}),
      quote: g.quote,
      class: 'CLASS 2',
      card: g.card,
      status: entryStatus,
      dispute_kind: null,
      count: entryCount,
      laid_in_rounds: [g.round],
      laid_quotes: [g.quote],
      laid_line_positions: [bound.line_pos],
      laid_sightings: [{ round: g.round, quote: g.quote }],
      glm_reading: glmReadText,
      luna_reading: lunaReadText,
      ...(g.layers ? { glm_layers: g.layers } : {}),
      ...(decision.layers ? { luna_layers: decision.layers } : {}),
      ...(verifiedLaterCure && g.curing_quote ? { response_quote: g.curing_quote } : {}),
      entry_source: 'LINK_QUESTION',
    });
  }

  return ledger;
}

function formatClass2DecisionLayersWithLinks(ly: FourLayers | null | undefined): string {
  if (!ly) return '';
  // W1, Wall 18453 B 1: these layers are the debater's own, whose page lets him leave one out. Where the four layers
  // are required of the seats, only what the side laid is printed here, with no mark for what it did not lay.
  const laidOnly = fourLayersRequired();
  const notLaid = (v: unknown) => /^[\s\W]*(?:not laid|missing|none|n\/?a|not applicable|null)?[\s\W]*$/i.test(String(v ?? ''));
  const parts = (['l1', 'l2', 'l3'] as const)
    .filter(k => !laidOnly || !notLaid(ly[k]))
    .map(k => `[${k.toUpperCase()}] ${ly[k] || missingLayerMark()}`);
  if (typeof ly.links === 'string' && ly.links.trim()) {
    parts.push(`[LINKS] ${ly.links.trim()}`);
  } else if (ly.links && typeof ly.links === 'object') {
    const linkParts: string[] = [];
    for (const k of ['l1', 'l2', 'l3'] as const) {
      const v = String((ly.links as Record<string, string>)[k] || '').trim();
      if (v) linkParts.push(`${k.toUpperCase()}: ${v}`);
    }
    if (linkParts.length > 0) parts.push(`[LINKS] ${linkParts.join('; ')}`);
  }
  if (!laidOnly || !notLaid(ly.l4)) parts.push(`[L4] ${ly.l4 || missingLayerMark()}`);
  return parts.join(' | ');
}

type Class2StepRef = { side: string; round: string; quote: string };

/**
 * WALL-18284 B 7: true when an answer given on `answered` also stands for `raised`: same side, and the same
 * words, or words of the same round that lie wholly inside those answered. A longer quotation is not covered.
 */
export function class2AnswerCoversStep(answered: Class2StepRef, raised: Class2StepRef): boolean {
  if (String(answered.side).toUpperCase() !== String(raised.side).toUpperCase()) return false;
  const whole = normalizeOverlapText(answered.quote);
  const part = normalizeOverlapText(raised.quote);
  if (!whole || !part) return false;
  if (whole === part) return true;
  return String(answered.round).toUpperCase() === String(raised.round).toUpperCase() && ` ${whole} `.includes(` ${part} `);
}

/** The last answer given for each step (WALL-18271 C); a later answer on a longer quotation replaces the shorter one's; decisions are stored in the order given. */
export function lastClass2LinkQuestionDecisions(
  decisions: Class2LinkQuestionDecision[] | null | undefined,
): Class2LinkQuestionDecision[] {
  const all = (decisions || []).filter(d => d && d.quote);
  return all.filter((d, i) => !all.slice(i + 1).some(later => class2AnswerCoversStep(later, d)));
}

/**
 * WALL-18120 F1 (Wall 17985 item 7(c)): collects Class 2 link questions cleared on `LEADS`
 * together with their layers and links for printing beside held steps on THE POSITIONS page
 * and transcript (counts 0).
 */
export function collectClearedClass2LinkQuestionDisplayItems(
  state: BadTestimonyDashboardState | null | undefined,
): Array<{
  side: BadTestimonySide;
  round: BadTestimonyRoundKey;
  quote: string;
  status: string;
  layers: FourLayers | null;
  layers_text: string;
}> {
  if (!state) return [];
  const out: Array<{
    side: BadTestimonySide;
    round: BadTestimonyRoundKey;
    quote: string;
    status: string;
    layers: FourLayers | null;
    layers_text: string;
  }> = [];

  for (const d of lastClass2LinkQuestionDecisions(state.class2_link_question_decisions)) {
    if (d.outcome !== 'CLEARED_LEADS') continue;
    out.push({
      side: d.side,
      round: d.round,
      quote: d.quote,
      status: 'CLEARED (LEADS)',
      layers: d.layers ?? null,
      layers_text: formatClass2DecisionLayersWithLinks(d.layers),
    });
  }
  return out;
}

/**
 * WALL-18060 limit b): collects unresolved or `HELD` Class 2 link questions for transparent
 * page & transcript printing (counts 0; never emits items resolved as LEADS or entered as NO_LINK_SHOWN).
 */
export function collectHeldClass2LinkQuestionDisplayItems(
  state: BadTestimonyDashboardState | null | undefined,
): Array<{ side: BadTestimonySide; round: BadTestimonyRoundKey; quote: string; status: string; reason: string }> {
  if (!state) return [];
  const out: Array<{ side: BadTestimonySide; round: BadTestimonyRoundKey; quote: string; status: string; reason: string }> = [];
  const decidedKeys = new Set<string>();
  const keyOf = (side: string, round: string, quote: string) =>
    `${side.toUpperCase()}|${round.toUpperCase()}|${normalizeOverlapText(quote)}`;

  const lastDecisions = lastClass2LinkQuestionDecisions(state.class2_link_question_decisions);
  for (const d of lastDecisions) {
    if (d.outcome === 'HELD') {
      out.push({
        side: d.side,
        round: d.round,
        quote: d.quote,
        status: 'HELD',
        reason: d.reason_held || 'Link question held (counts 0).',
      });
    }
  }
  for (const h of state.class2_held_link_questions || []) {
    const e = h?.entry;
    if (!e || !e.quote) continue;
    if (!isOpenCloseState(e.status_at_close)) continue;
    const k = keyOf(e.side, e.round, e.quote);
    if (decidedKeys.has(k)) continue;
    if (lastDecisions.some(d => class2AnswerCoversStep(d, e))) continue;
    decidedKeys.add(k);
    out.push({
      side: e.side,
      round: e.round,
      quote: e.quote,
      status: 'HELD',
      reason: 'Held as Class 2 link question (counts 0).',
    });
  }
  return out;
}
