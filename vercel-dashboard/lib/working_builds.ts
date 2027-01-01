/**
 * The builds the operator ordered that work from the moment this version is deployed.
 * Operator, 18:55 CST 12-24: "i never ordered anything swifted off." 19:02 CST: "1.) Bad testimony auto concedes,
 * 2) L4 requirements at every decision and claim moment, 3) bad testimony report to judges". 19:07 CST: "i said L4...
 * I meant the 4 Layers are requirements".
 *
 * Imported first by the server entry, before the engine. An old value left in the deployment settings does
 * not hold a build back. BUILDS_STOPPED, a list of names, stops single builds without a new version; to go
 * back whole, the version before is deployed.
 */
export const WORKING_BUILDS: readonly string[] = [
  // 1. Bad testimony concedes.
  'KEYSTONE_OWN_WORDS_CONCEDE_ENABLED',
  'CIRCULAR_STEP_DRAFT5_ENABLED',
  // One step counts once until its side has been shown the entry.
  'ONE_STEP_COUNTS_ONCE_ENABLED',
  // The record says what the second reader did when it was shown a circular line that the first alone entered.
  'SECOND_READER_SHOWN_LINE_ENABLED',
  // An OVERRIDE of a keystone concede is held against its own entered lines alone.
  'OVERRIDE_HELD_TO_ENTERED_LINES_ENABLED',
  // A judge's whole sheet with a wrong closing mark is read mended, where one content alone comes out; never a word or a grade.
  'JUDGE_SHEET_CLOSING_MARKS_MENDED_ENABLED',
  // A sheet that cannot be read goes back with the place of the fault.
  'JUDGE_SHEET_FAULT_PLACE_NAMED_ENABLED',
  // A field that a judge gives twice in one answer, with different content, counts as not given and goes back.
  'JUDGE_FIELD_GIVEN_ONCE_ENABLED',
  // An [L4] or a link of a single word gives nothing, and the item goes back.
  'JUDGE_LAYER_ONE_WORD_REFUSED_ENABLED',
  // A link entered conceded and graded CONCEDED is no violation, whatever fault the judge named in it.
  'ENTERED_CONCEDE_SETTLES_FAULT_ENABLED',
  // A keystone entry also names, for information, the later line in which that side withdrew its words.
  'KEYSTONE_LATEST_WITHDRAWAL_ENABLED',
  // A keystone conceded by count and by its side's own words is held against both kinds of lines.
  'CONCEDE_BY_BOTH_KEEPS_OWN_WORDS_ENABLED',
  // An OVERRIDE of such a concede counts only where two fresh readers find its ground shown.
  'OVERRIDE_KEYSTONE_FACT_ENABLED',
  'DUAL_READER_CROSS_ROUND_AGREEMENT_ENABLED',
  // 2. Layers at every decision: sent back once, and a decision still without its layers is not entered.
  'FOUR_LAYERS_REQUIRED_ENABLED',
  'JUDGES_LEFT_OUT_LAYERS_CONSEQUENCE_ENABLED',
  'LEFT_OUT_LAYERS_CONSEQUENCE_ENABLED',
  'CLOSE_ENFORCER_LINKS_ENABLED',
  'ENFORCER_LINKS_EVERYWHERE_ENABLED',
  'CLASS2_LINK_QUESTION_ENABLED',
  'COMMIT12_GROUND_A_DRAFT5_ENABLED',
  'JUDGE_SHEET_IN_PARTS_ENABLED',
  // A judge that strikes a link as circular quotes the ground that takes the matter in dispute as given.
  'CIRCULAR_GROUND_QUOTED_ENABLED',
  // A decision whose only ground is that no verse states the point goes back once, for either side.
  'SILENCE_NOT_A_GROUND_ENABLED',
  // The model that decides writes, beside its layers, how they lead to the decision; a judge states its result too.
  'DECISION_STATEMENTS_ENABLED',
  // An answer check graded MEETS holds one sentence that quotes the answer, and no layers.
  'ANSWER_CHECK_CONDITION_ENABLED',
  // The words of a reply to an entry, with two lower layers quoted, are not counted as the line laid again.
  'ANSWER_NOT_LAID_AGAIN_ENABLED',
  // A reply that neither Dashboard reader took stands under its entry, with the reason of each.
  'REFUSED_ANSWER_KEPT_ENABLED',
  // An admin that refuses an answer names the layer that fails; after one return, a refusal that names none is not taken.
  'REFUSED_ANSWER_NAMES_LAYER_ENABLED',
  // An answer that quotes two different layers of its earlier round is not refused for one shortened gloss beside them.
  'ANSWER_ON_TWO_LAYERS_ENABLED',
  // A refusal of an answer of the Defender reads its quoted layers together, then points at the words they give no footing.
  'ANSWER_READ_TOGETHER_DEFENDER_ENABLED',
  // A refusal of an answer of the Challenger reads its quoted layers together, then points at the words they give no footing.
  'ANSWER_READ_TOGETHER_CHALLENGER_ENABLED',
  // 3. The bad testimony report: every answer of a judge shows the four layers.
  'JUDGES_REPORT_ANSWER_LAYERS_ENABLED',
  // The sign-off record also reads the answers a judge gave in its first request.
  'SIGNOFF_READS_STORED_ANSWERS_ENABLED',
  // Where a side withdrew the answer it had laid at a verse, each judge is asked again what that side still lays there.
  'WITHDRAWN_ANSWER_AT_COLLISION_ENABLED',
  // Before it grades a keystone, a judge sets that side's words beside each verse the other keystone stands on.
  'KEYSTONE_STATEMENT_ENABLED',
  // A grade changed at Reconsideration names the words of the round that decide it.
  'RECON_ANSWERS_SHOWN_ENABLED',
  // A sheet with decisions left out goes back once for them; if they are still missing, it is not counted.
  'UNFINISHED_SHEET_NOT_COUNTED_ENABLED',
  // An OVERRIDE of a concede lifts a line only with its own four layers and the approval of the Dashboard admin and of
  // the Enforcer, both.
  'OVERRIDE_TWO_APPROVERS_ENABLED',
  // An override of the Central Enforcer that both approvers approved reaches each judge that holds the concede; an answer
  // that does not go with its grade goes back once. Both sides alike.
  'CONCEDE_REPAIRS_ENABLED',
  // CONCEDED or UNFOOTED_L4 is lifted to STANDS only with that side's own words, for either side.
  'LIFT_NEEDS_QUOTE_ENABLED',
  // The words on undecided presses; a break meets the answer to every verse it rests on; a link struck as circular shows
  // the TEST in its statement. Both sides alike.
  'UNDECIDED_PRESSES_FINAL_ENABLED',
  // Where both Dashboard readers found a violation and the statement of the first cannot be sent, the statement of the
  // second is sent in its place, and the report says so. Both sides alike.
  'SECOND_ADMIN_STATEMENT_ENABLED',
  // The form the Dashboard readers fill in names where a violation's sentence is copied from: the signed Commitments.
  'AUDIT_FORM_NAMES_COMMITMENTS_ENABLED',
  // 4. Shorter debates: work that waited for a result it never reads runs beside it.
  // The audits of the judges' statements run at one time.
  'AUDITS_SIDE_BY_SIDE_ENABLED',
  // A judge goes on with the next part of its own sheet without waiting for the other judges.
  'JUDGE_GOES_ON_WITH_PARTS_ENABLED',
  // The grants of Rounds 2 and 3 run beside the first dashboard readings of the same round.
  'GRANTS_BESIDE_READINGS_ENABLED',
  // A note that names the judge of an audit stays in the record and leaves the pages the models read.
  'AUDIT_NOTES_OFF_PAGES_ENABLED',
  // The Central Enforcer reads beside the parts of the judges' sheets; its result waits for its own step.
  'CENTRAL_ENFORCER_READS_EARLY_ENABLED',
  // The last dashboard reading runs right after the last close, beside the checks of the closes.
  'LAST_READING_AFTER_CLOSE_ENABLED',
  // The keystone readings after Round 4 run beside the first dashboard readings of that round.
  'KEYSTONE_BESIDE_READINGS_ENABLED',
  // The declared keystone is frozen, and the Central Enforcer approves it (operator, 14:07 and 17:15 CST 12-28).
  'KEYSTONE_FROZEN_ENABLED',
  // A missed press fails its link (md_notes_rulings 372; Wall 20890 D, 20892 to 20895)
  'MISSED_PRESS_FAILS_DEFENDER_LINK_ENABLED',
  'MISSED_PRESS_FAILS_CHALLENGER_LINK_ENABLED',
  // The judges' words for it, each seat its own (Walls 20905 C, 20907, 20912, 20915).
  'MISSED_PRESS_WORDS_DEFENDER_ENABLED',
  'MISSED_PRESS_WORDS_CHALLENGER_ENABLED',
  // A MISSES fails its link only with its ground shown, each seat its own (Walls 20930 A, 20939 to 20952).
  'MISS_GROUND_DEFENDER_ENABLED',
  'MISS_GROUND_CHALLENGER_ENABLED',
  'BREAK_BY_MEANING_DEFENDER_ENABLED',
  'BREAK_BY_MEANING_CHALLENGER_ENABLED',
  'FOOTING_LINK_DEFENDER_ENABLED',
  'FOOTING_LINK_CHALLENGER_ENABLED',
  // An "UNDERDETERMINED" quotes six words of what it leaves open, or its press goes back once (Walls 21321 B, 21326).
  'OPEN_WORDS_DEFENDER_ENABLED',
  'OPEN_WORDS_CHALLENGER_ENABLED',
  // The three checks before a circular charge, with the act that each side declares in Round 1 (Wall 21338).
  'CIRCULAR_THREE_CHECKS_ENABLED',
  'DECLARED_ACT_ENABLED',
  // The Oracle as Challenger reads how one entered line is narrowed without its link (Walls 21106 B, 21121).
  'CURE_LINE_CHALLENGER_ENABLED',
  // The Oracle as Defender reads how one entered line is narrowed without its link (Wall 22380).
  'CURE_LINE_DEFENDER_ENABLED',
  // A verse pressed on two links has an answer check for each press; a returned check stands under the id of its verse.
  'CHECKS_PER_PRESS_ENABLED',
  // A check that its judge changes returns the presses on its link once; a veto of a MEETS goes to its judge.
  'CHANGED_CHECK_RETURNS_ENABLED',
  // A judge's own statement takes the grade that the judge gives a link at Reconsideration (Wall 21104, 1).
  'STATEMENT_FOLLOWS_RECON_ENABLED',
  // A judge weighs the rows of the newest answers of a verse before its grade; a wanting sheet is asked about itself once.
  'WEIGH_FIRST_ROWS_DEFENDER_ENABLED',
  'OWN_SHEET_QUESTIONS_DEFENDER_ENABLED',
  'WEIGH_FIRST_ROWS_CHALLENGER_ENABLED',
  'OWN_SHEET_QUESTIONS_CHALLENGER_ENABLED',
  // An answer check that names another verse than its id is not taken for it, on the answers of the Defender (BUG-TS87-4).
  'CHECK_NAMES_ITS_VERSE_DEFENDER_ENABLED',
  // An answer check that names another verse than its id is not taken for it, on the answers of the Challenger (BUG-TS87-4).
  'CHECK_NAMES_ITS_VERSE_CHALLENGER_ENABLED',
  // Reconsideration shown quotes normalize boundary single marks beside double marks and accept the named MEANS part in the judge's own words (Wall 21516 B).
  'RECON_SHOWN_PART_DEFENDER_ENABLED',
  'RECON_SHOWN_PART_CHALLENGER_ENABLED',
  // A whole step that the Defender takes back in open words concedes each link it was laid under.
  'WITHDRAWN_STEP_DEFENDER_ENABLED',
  // The same for a whole step that the Challenger takes back.
  'WITHDRAWN_STEP_CHALLENGER_ENABLED',
  // A fact that a person carries seed, a house or a line is sorted by whether that person is of it, on the facts of the Defender (BUG-TS91-6).
  'TWO_PART_FACT_DEFENDER_ENABLED',
  // The same on the facts of the Challenger.
  'TWO_PART_FACT_CHALLENGER_ENABLED',
  // A Defender link that takes a fact as given which its rows do not give has no footing (the judges' page of the win of 12-18; Wall 21614).
  'GIVEN_FACT_DEFENDER_ENABLED',
  // The same for a Challenger link, in its own words.
  'GIVEN_FACT_CHALLENGER_ENABLED',
  // A Defender link failed on ground (c) for an inferred act, a begetting or a knowing, goes back once, and Final Oversight vetoes such a grade.
  'INFERRED_ACT_DEFENDER_ENABLED',
  // The same for a Challenger link, in its own words.
  'INFERRED_ACT_CHALLENGER_ENABLED',
  // The page of the statement holds both rules on UNFOOTED for a Defender link, and that point shows its ground or binds no grade (Wall 21758).
  'UNFOOTED_GROUND_DEFENDER_ENABLED',
  // The same for a Challenger link, from its own files.
  'UNFOOTED_GROUND_CHALLENGER_ENABLED',
  // A Defender link graded STANDS says how it passes each ground of UNFOOTED_L4, and goes back once where a ground is passed over (Wall 21756 C).
  'STANDS_GROUNDS_DEFENDER_ENABLED',
  // The same for a Challenger link, in its own words.
  'STANDS_GROUNDS_CHALLENGER_ENABLED',
  // A press on a Defender link graded STANDS carries its reason: the meaning of the pressed verse and the words of the link that agree (Wall 21702).
  'PRESS_REASON_DEFENDER_ENABLED',
  // The same for a Challenger link, in its own words.
  'PRESS_REASON_CHALLENGER_ENABLED',
  // A Defender link is broken when it cannot agree with the meaning of the pressed witnesses, read together (the judges' page of the win of 12-18; Wall 21643).
  'BROKEN_LINK_WORDS_DEFENDER_ENABLED',
  // The same for a Challenger link, with its own grade word.
  'BROKEN_LINK_WORDS_CHALLENGER_ENABLED',
  // A Defender point shows its rows by their own words too and names a listed fact after ASSUMES; the return of a grade says that chapter and verse are missing (Wall 21837).
  'ROW_SHOWN_DEFENDER_ENABLED',
  // The same for a Challenger point and grade, from its own file.
  'ROW_SHOWN_CHALLENGER_ENABLED',
  // A YES of the same-fault test on a point that names no fault raises no failed Defender link (Wall 21881).
  'SAME_MEASURE_NEEDS_FAULT_DEFENDER_ENABLED',
  // The same for a failed Challenger link, from its own file.
  'SAME_MEASURE_NEEDS_FAULT_CHALLENGER_ENABLED',
  // A grant of the Defender on the point of a press on its keystone, for which it shows no footing of how the two agree, is a miss there (Wall 22012).
  'GRANT_FOOTING_DEFENDER_ENABLED',
  // The same for a grant of the Challenger, in its own words.
  'GRANT_FOOTING_CHALLENGER_ENABLED',
  // A pressed Defender link STANDS only where the Defender showed how the step pressed agrees with the verse (Walls 22101, 22102).
  'STANDS_SHOWN_DEFENDER_ENABLED',
  // The same for a Challenger link, in its own words.
  'STANDS_SHOWN_CHALLENGER_ENABLED',
  // A returned Close of either Challenger replaces the first only where it keeps its length, grants section, C blocks and X lines (Wall 21939 (b)).
  'CLOSE_RETURN_GUARD_CHALLENGER_ENABLED',
  // The Oracle's Close as Challenger goes back once where it enters no X line and the Defender withdrew, narrowed or cured (Wall 21932 B).
  'CLOSE_CONTRADICTIONS_CHALLENGER_ENABLED',
  // Strip line-leading list markers when matching circular reason_quoted and changed_because lines on the Defender (BUG-TS91-5).
  'CIRCULAR_LIST_MARKERS_DEFENDER_ENABLED',
  // The same for circular reason_quoted and changed_because lines on the Challenger (BUG-TS91-5).
  'CIRCULAR_LIST_MARKERS_CHALLENGER_ENABLED',
  // A judge whose first sheet could not be read gets, on the first one that can, the one return of every other judge (Wall 22195, 1 a).
  'FIRST_READABLE_SHEET_RETURN_ENABLED',
  // A judge's reply to a return, mended in its closing marks alone, is taken where it answers every item that was asked for (Wall 22227, 1).
  'RETURN_MENDED_BY_ITEMS_ASKED_ENABLED',
  // A circular charge on the Defender whose quoted reason is several sentences of the one block stands in any order of them (Wall 22195, 1 b).
  'CIRCULAR_REASON_SENTENCES_DEFENDER_ENABLED',
  // The same for a charge on the Challenger.
  'CIRCULAR_REASON_SENTENCES_CHALLENGER_ENABLED',
  // Final Oversight's veto of a press on a Defender link that STANDS goes to the judge beside its veto of the answer check of that link and verse (Wall 22201, 3).
  'STANDS_VETO_WITH_CHECK_DEFENDER_ENABLED',
  // The same for a press on a Challenger link.
  'STANDS_VETO_WITH_CHECK_CHALLENGER_ENABLED',
  // The sort after Round 3 lays the verses that the Defender quoted in its rounds; the check of the quotations comes after it (BUG-TS93-3, Wall 22220, 6).
  'ROUND3_SORT_ROWS_DEFENDER_ENABLED',
  // The same for the verses that the Challenger quoted.
  'ROUND3_SORT_ROWS_CHALLENGER_ENABLED',
  // The printed sheet says beside a failed Defender link, and before the judge's sentence on its result, why the link failed where its own grade stands (BUG-TS93-6, Wall 22238).
  'FAILED_LINK_SHOWN_DEFENDER_ENABLED',
  // The same for a Challenger link.
  'FAILED_LINK_SHOWN_CHALLENGER_ENABLED',
  // The stored sentence of Reconsideration is marked older once Final Oversight has brought a later one (Wall 22199 F 3).
  'OLDER_RESULT_STATEMENT_MARKED_ENABLED',
  // An answer of the Defender that the two readers name again after Round 4 stays filed under the round in which it was made (22199 F 1, Wall 22253).
  'CURE_ROUND_KEPT_DEFENDER_ENABLED',
  // The same for an answer of the Challenger.
  'CURE_ROUND_KEPT_CHALLENGER_ENABLED',
  // Leading and trailing single-quote marks are stripped from each word on both compared texts when matching Defender quotes in stands_shown and miss_ground (Wall 22257, 2).
  'OUTER_SINGLE_QUOTE_STRIP_DEFENDER_ENABLED',
  // The same for Challenger quotes in stands_shown and miss_ground.
  'OUTER_SINGLE_QUOTE_STRIP_CHALLENGER_ENABLED',
  // The press-list heading in [DR2] is read by shape (a line with a word near UNSUPPORTED, then L4, then PREMISES); an unread list with PRESSED WITH entries returns once and stops before the judges if still unread (BUG-TS94-1, Wall 22319).
  'PRESS_HEADING_SHAPE_CHALLENGER_ENABLED',
  // The same for Defender's press-list heading in [CR3] (CHALLENGER'S UNSUPPORTED-L4 PREMISES).
  'PRESS_HEADING_SHAPE_DEFENDER_ENABLED',
  // Where an entry of the Defender's [CR3] press list names no declared Challenger link (neither at its head nor by C<number> outside quotes), the round goes back once; a shorter retry press list is not taken (Wall 22341, 4; Wall 22347).
  'CR3_UNLINKED_PRESS_ASK_ONCE_ENABLED',
  // The Round 1 page of the Defender holds the original words of its verses (BUG-TS86-8).
  'ROUND_ONE_WORD_LIST_DEFENDER_ENABLED',
  // The Round 1 page of the Challenger holds the original words of its verses (BUG-TS86-8).
  'ROUND_ONE_WORD_LIST_CHALLENGER_ENABLED',
];

/**
 * Asked whole, Terra 6.1 left its sheet unfinished; in parts it gave every decision with its layers. Sol 6.1 took
 * 338 of the 540 seconds of a call for 47 decisions with their layers; a debate with the Oracle has 72 to 91.
 */
export const SHEET_IN_PARTS_MODELS = 'gpt-6.1-terra,gpt-6.1-sol';

export function putBuildsToWork(env: Record<string, string | undefined> = process.env): string[] {
  const stopped = new Set(String(env.BUILDS_STOPPED ?? '').split(/[\s,]+/).filter(Boolean));
  for (const name of WORKING_BUILDS) env[name] = stopped.has(name) ? 'false' : 'true';
  env.JUDGE_SHEET_IN_PARTS_MODELS = SHEET_IN_PARTS_MODELS;
  return WORKING_BUILDS.filter(name => !stopped.has(name));
}

putBuildsToWork();
