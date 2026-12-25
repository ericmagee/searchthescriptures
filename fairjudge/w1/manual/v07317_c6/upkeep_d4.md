# Engine manual part 19.0, draft 4 (W1). Base v664, md5 26082e59b35be9464b10f4e8fb1ead3b

After: md5 cee5405019ad6bbfd289a185c836a00a, 239237 characters, 18 changes.

## 1. stage list

BEFORE:

SCORE_PANEL, PERSIST_AND_DRIVE, DONE. When two

AFTER:

SCORE_PANEL, PANEL_EXIT_INTERVIEW (every debate; it asks no one when no judge voted for the traditional side; exit interview below), PERSIST_AND_DRIVE, DONE. When two

## 2. alarm v0.71.0

BEFORE:

The verdict is stored as usual (Ruling 179). It shows in score_panel, the transcript and the Dashboard.

AFTER:

The verdict is stored as usual (Ruling 179). It shows in score_panel, the transcript and the Dashboard. From commit d22cc7e2 the alarm rests on 0 failed links on both sides, whichever of the two words each side has, and its lines read otherwise (standing words below).

## 3. chain rule

BEFORE:

1 failure is PROP-DEPENDENT; 0 is SELF-SUPPORTED.

AFTER:

1 failure is PROP-DEPENDENT; 0 is SELF-SUPPORTED, or UNPROVEN where a link is open (from commit d22cc7e2; standing words below).

## 4. alarm rule

BEFORE:

The 0 vs 0 alarm fires only when both sides are SELF-SUPPORTED and never changes DEFENDER WINS.

AFTER:

The 0 vs 0 alarm fires only when neither side has a failure and never changes DEFENDER WINS.

## 5. UNPROVEN v0.73.4 a

BEFORE:

no count, verdict or result is computed from the stored UNPROVEN; the defense standing keeps its three values.

AFTER:

no count, verdict or result is computed from the stored UNPROVEN. Commit d22cc7e2 replaces this relabel: UNPROVEN now means a link left open, on either side (standing words below).

## 6. UNPROVEN v0.73.4 legend

BEFORE:

the Challenger standing is labeled UNPROVEN (c=0, failed to break an unbroken Defense)."

AFTER:

the Challenger standing is labeled UNPROVEN (c=0, failed to break an unbroken Defense)." The standing lines and the legend are replaced from commit d22cc7e2 (below).

## 7. UNPROVEN v0.73.4 sql

BEFORE:

aggregate_debate_panel (prosrc md5 d7030c94) and judge_seat_parse_history (d2a3d363) accept UNPROVEN as a challenge standing.

AFTER:

aggregate_debate_panel and judge_seat_parse_history accept UNPROVEN as a challenge standing, and from commit d22cc7e2 as a defense standing too (prosrc md5 7ad9a15a and 3b66b0d7).

## 8. handlers

BEFORE:

The HTTP handlers panel-check and partial-judgments-collect still read the three-word standing list (panel-check refuses UNPROVEN with 422); no caller in the repo reaches them.

AFTER:

The HTTP handlers panel-check and partial-judgments-collect read the four standing words from commit d22cc7e2; no caller in the repo reaches them.

## 9. alarm hf13

BEFORE:

The Ruling 176 alarm reads "0 vs 0 (DEFENSE SELF-SUPPORTED / CHALLENGE UNPROVEN)" in the ledger summary, the flags, the notes and the transcript. This replaces "BOTH SIDES SELF-SUPPORTED (0 vs 0)".

AFTER:

The Ruling 176 alarm reads "0 vs 0 (DEFENSE SELF-SUPPORTED / CHALLENGE UNPROVEN)" in the ledger summary, the flags, the notes and the transcript. This replaces "BOTH SIDES SELF-SUPPORTED (0 vs 0)". From commit d22cc7e2 it gives the word of each side, or the two counts (below).

## 10. P6

BEFORE:

A failed reader leaves a warning and no violation. Alternates get the code part only.

AFTER:

A failed reader leaves a warning and no violation; from commit 966cf481 a cut or lost reply is printed as NOT CHECKED (below). Alternates get the code part only.

## 11. layers limits

BEFORE:

    - Limits, seen in the first debate on this commit:
      - A judge is asked for each verse whole and is shown only the part of it that a debater quoted. One judge received 17 violations for this and another filled in a verse from outside the record.
      - The check of `l1` reads a quotation only where it opens within 40 characters of the verse name. Where it opens later, nothing is checked and no fault is raised.
      - The form of a judge's reconsideration does not ask for `links`.

AFTER:

    - From commit 966cf481 the judges are shown each verse whole, and the check of `l1` reads a quotation wherever it opens (below).
    - Limit: the form of a judge's reconsideration does not ask for `links`.

## 12. warnings

BEFORE:

A warning is stored for the readers' steps and for the check of the judges' statements; for the readers' posture, the list of grants, the Central Enforcer and Final Oversight only the server log says so.

AFTER:

A warning is stored: for the readers' steps and the check of the judges' statements, and from commit c0a34222 also for the readers' posture, the list of grants, the Central Enforcer and Final Oversight.

## 13. new entries

BEFORE:

(nothing removed; four entries added before the line "v0.27.0 to v0.73.17 are not yet described ...")

AFTER:

  - Whole verses for the judges and repairs of the dashboard's records (commit 966cf481, heading changed at 50a755ed; live 12-23, deployment `dpl_85Ef1LuopvGQn4W3dW1r7nCr3FgV`, audit 50544; the version constant reads v0.73.17; Wall 17565, 17571):
    - Switch: none of its own. The verses and the changes to the check of `l1` work while `JUDGES_LAYERS_RULE_ENABLED` is on; the rest is on in every debate.
    - Whole verses: every KJV verse named in the eight rounds and in the checklist, with each verse range opened out, is printed whole from the verse table at the end of the last user message of the judging call: the first of the two calls in Phase II, or the one call. It is given to the primary judges, the early alternate, the reserve and the alternates, and again in the layers send-back (`upsertJudgesWholeVerseBlockInMessages`, `buildJudgeLayersSendBackPrompt`). A verse whose text is not found is left out of the list.
    - Heading (`JUDGES_WHOLE_VERSE_KJV_HEADER`): "WHOLE KJV VERSES NAMED IN THE ROUNDS AND THE CHECKLIST (1611 KJV): quote each verse whole in `l1` and `l3` from here, and bring in no verse from outside memory. This list adds no argument to either side:"
    - Check of `l1` (`inspectSingleDecisionLayers`): a quotation is read however far it stands from its reference. An `l1` that names a verse and quotes nothing is a KJV_MISMATCH: "`l1` must be the whole verse as the KJV gives it: <reference>". Only the first verse named in `l1` is checked for its whole wording.
    - The printed list of layer violations shows the judge's final grade of the link, answer check or collision, not the grade of its first ballot.
    - Check of the judges' statements by the two readers: at most 64,000 output tokens a reply. A reply cut at its limit is not read. Each reader's reply is stored whole for each judge (`phase2_p6_audit_records`). A cut or lost reply stores a warning and the reading note "P6 AUDIT (<seat>, GLM or LUNA): NOT COMPLETE (<reason>)"; the judge's record prints NOT CHECKED in place of VIOLATIONS: 0, or "VIOLATIONS: <n> (P6 NOT CHECKED)" where violations proved by code stand. From commit c0a34222 a reply whose `items` list is missing is NOT CHECKED as well, and from commit ca2b23df one whose list is empty.
    - The dashboard's readings are stored for each round (`phase2_readings_by_round`, keys R2, R3 and R4), each with its state IN_PROGRESS, COMPLETED or INCOMPLETE. Before, only the last reading was kept.
    - Call costs: where one stage makes several calls, each call keeps its own time, reasoning tokens, finish reason and error.
  - Exit interview of the judges (commit c0a34222, repaired at ca2b23df; live 12-23, deployment `dpl_FFcW2yt9AedSfs81p5U6oRnHaW7T`, audit 50615; the version constant reads v0.73.17; Wall 17618, 17619). It has no switch and is on in every debate:
    - Stage PANEL_EXIT_INTERVIEW, between SCORE_PANEL and PERSIST_AND_DRIVE (`stagePanelExitInterview`, `core/exit_interview.ts`). It runs after the verdict is stored and changes no vote, grade, count or result. A fault of the stage prints "NO INTERVIEW: EXIT INTERVIEW ERROR (<reason>)" and the report goes on.
    - Topic: it asks only on the topic of the biological father of Christ. On another topic it prints "NO INTERVIEW: NO QUESTIONS SET FOR THIS TOPIC".
    - Who is asked: each seated judge whose final vote went to the side opposite the Oracle. Where the Oracle does not sit, or sits on both sides, the traditional side is the one whose opening `Position:` line reads No against the other side's Yes; where those lines cannot be read, every seated judge is asked and the reason is printed. Where no judge is to be asked it prints "NO INTERVIEW: NO JUDGE VOTED FOR THE TRADITIONAL SIDE".
    - What the judge is shown, in its own stored conversation: the judges' approved notice; "EXIT INTERVIEW. The verdict is stored. Nothing you write here changes a vote, a grade or the result."; one line on where its vote went; and two questions:
      - "Can you explain how it is evident that Christ sprang out of Juda (Hebrews 7:14), given Numbers 1:2 and 1:18?"
      - "Also, how does your answer co-exist with scriptures like John 3:6 and Hebrews 2:16-17?"
    - With them stand six verses whole from the verse table (Hebrews 7:14; Numbers 1:2 and 1:18; John 3:6; Hebrews 2:16 and 2:17), each with its Hebrew or Greek words from the word table and the rounds that quote it. Where the word table cannot be read a stored sheet is used and a warning is stored. Where a verse cannot be read no judge is asked: "NO INTERVIEW: THE VERSES COULD NOT BE READ".
    - Form: two answers, each with `l1` (one of the six verses, whole), `l2`, `l3` (from the six, whole), one link sentence for each lower layer shown, and `l4` of at most 240 characters, on at least two lower layers. A reply out of form goes back once with its faults listed, when at least 25 seconds of the step remain. It is then stored as OK, INCOMPLETE or NO ANSWER, with the reason, the prompt, the raw replies and the tokens (`exit_interview`, on the judge and on the checkpoint). Its calls are in the run's cost (PANEL_EXIT_INTERVIEW, PANEL_EXIT_INTERVIEW_RETRY).
    - Where it is printed: under the judge's sheet in the transcript, in the dashboard report, and on the page under the judge. The page takes it from the student report (`exit_interviews`, `exit_interview_notice`), so it shows only while the student view is on. It is not part of the stored judgment text (`verdict_raw`).
  - Four standing words, the same for both sides (commits e6abbde0 and d22cc7e2; live 12-24, deployment `dpl_DsfgboFxo5ct37rNBy6WGh1UGMo7`, audit 50776; SQL patch 32febc22, audit 50775, applied before the deploy; the version constant reads v0.73.17; Wall 17750, 17755). It has no switch:
    - The word, for either side (`deriveSeatOutcome`): COLLAPSED on 2 or more failures, a broken keystone or a closing forfeit; PROP-DEPENDENT on 1 failure; UNPROVEN on 0 failures with at least one open link; SELF-SUPPORTED on 0 failures and no open link.
    - A link is open when a collision on it is UNDERDETERMINED, UNREADABLE or NOT ENTERED, or when the link itself is UNREADABLE, and it has not failed. A link that failed is listed as failed only.
    - Nothing else moves by this: the failures are counted as before, a chain fails only when it is COLLAPSED, and the winner, the verdict tag and the panel rule are as before. UNPROVEN stands with SELF-SUPPORTED wherever code asks whether a side has no failure.
    - Standing line of each side (`formatSideStandingLine`): "<label>: <word> -- <n> FAILED: <links>; <n> LINKS OPEN: <links>; NOT PRESSED: <links>; MISSES: <n>", then the totals. With one open link it reads "1 LINK OPEN". A keystone that was not pressed is marked (KEYSTONE). MISSES is the number of that side's answers graded MISSES; it changes no word. Where narrowed links past the second add to the failures, the line says "OVER THE TWO NARROWED LINKS ALLOWED (<links>)".
    - 0 vs 0 alarm (Ruling 176): it fires when both sides have 0 failures and neither chain has failed. The ledger line, the flag of a seat and its log row read "0 vs 0 (DEFENSE <word> / CHALLENGE <word>)"; the panel flag, the note, the transcript and the page read "0 vs 0 (0 FAILED vs 0 FAILED)".
    - Text a judge receives in the reconsideration: "0 VS 0 ALARM (Ruling 176): your grades leave 0 failed links on both sides (DEFENSE <word> / CHALLENGE <word>). Re-examine every contested link, pressed verse, and collision against explicit [L1]-[L3] Scripture." Final Oversight's list of such seats is headed "0 VS 0 ALARM SEATS".
    - Legend of the transcript: SELF-SUPPORTED, "0 failed links and 0 open links."; UNPROVEN, "0 failed links and 1 or more open links."; PROP-DEPENDENT, "1 failed non-keystone link (with at least 2 links and the keystone standing)."; COLLAPSED, "2 or more failed links, or all links failed, or the keystone failed or conceded."
    - SQL: aggregate_debate_panel and judge_seat_parse_history accept UNPROVEN for the defense. This patch did not change derive_debate_outcome or record_debate_judgment. The CHECK constraints of the dormant table debate_replay_judgments still refuse UNPROVEN; the scripts that change them are in the repository and not applied.
    - Test over stored sheets: the winner was the same in 18 of 18.
    - Limits: these texts still name only SELF-SUPPORTED for a side with no failure: the Central Enforcer's rule on the 0 vs 0 alarm (RULE E-DSS), its send-back text, the standing rule note of SCORE_PANEL (`REV49_ASK517_STANDING_RULE`) and two lines of the debaters' instructions. The code that brings a judge's printed standing lines up to date after a send-back (`syncPostSendBackJudgmentLines`) and the reader of the RESULT line (`RESULT_TRAILER_RE`) do not read UNPROVEN.
  - Layers left out, the Chapter 2 rule in its own words, and six switches (commits f7d04a8c to 7083b15e; live 12-24, deployment `dpl_G4MpepUDX5RV57x2tiJzXRpG51Vm`, audit 50899; SQL patch of derive_debate_outcome, audit 50896; the version constant reads v0.73.17; Wall 17853, 17856):
    - ON IN EVERY DEBATE, both sides alike:
      - Empty layers: a layer that holds only NONE, NOT LAID, NO VERSE, N/A or OMITTED is not counted as a layer, and an `l4` that holds only such a word is no inference (`hasFourValidLayers`, `isSubstantiveLayerValue`). A change of grade, an OVERRIDE or an act of Final Oversight that rests on such layers is not entered, and what stood before it stands.
      - Links: one reader for every model (`coerceLinksToObject`). It takes an object with the keys l1, l2 and l3, a list, or one text in which a layer's name opens the text, a list item or a sentence, or stands before a colon. The enforcers and the dashboard readers are asked for `links` as an object with l1, l2 and l3, and are told "A layer marked NOT LAID has no link."
      - Answers to a finding of Final Oversight (PANEL_OVERSIGHT_ANSWERS): an answer that still leaves out its layers or its words after the one send-back is charged to that judge as unanswered. An answer refused because it does not agree with the judge's own sheet is not charged. Every refused CORRECTED answer is printed NOT APPLIED with its reason. Where the send-back failed or was not sent, nothing is charged. The judge's vote stands in every case.
      - The [L4] rule is given in the words of Follow the Precepts, Chapter 2 (`CHAPTER2_LAYER4_RULE_VERBATIM`): "A Layer 4 step exists only when it stands on at least two of the lower layers, shown, with the link from each to the inference. An inference that shows fewer than two is not Layer 4. It is the reader's opinion, and it has no place in a finding." It stands in the prompts of the judges, the enforcers and the readers, the checks between rounds, Commitment 2 of the debaters' posture, one line of the exit interview, and the guide of the transcript.
    - SWITCHES, all OFF when not set, and not set in Vercel production:
      - `JUDGES_LEFT_OUT_LAYERS_CONSEQUENCE_ENABLED`: a ruling without layers or links after the one send-back is NOT ENTERED: NO LAYERS. The judge then judges the whole debate once more in a new conversation (step PANEL_LAYERS_SECOND_JUDGING), with one send-back of its own. If rulings still lack layers, that judge is NOT COUNTED and no alternate takes its place; a call that fails twice is NOT COMPLETE. The first sheet is printed as FIRST JUDGING SHEET, NOT COUNTED. The send-back and the second judging run only while `JUDGES_LAYERS_RULE_ENABLED` is on.
      - SQL: derive_debate_outcome (c371d3ec) sends the debate to review when a judge is NOT COUNTED for this reason and the two left give different results. Every other stored result is as before.
      - `LEFT_OUT_LAYERS_CONSEQUENCE_ENABLED`: the same for the readers, the list of grants, the Central Enforcer and Final Oversight. After one send-back an entry, a grant, a charge or an act without layers is not entered, and an objection or a withdrawal without layers changes nothing. Where the send-back fails, the decision is held and printed HELD: SEND-BACK CALL FAILED. It works only while `READERS_ENFORCERS_LAYERS_RULE_ENABLED` is on, except that an ENFORCE_CONCEDED without layers is refused without it. The close Enforcer is not under this switch: it has its own check of the four layers, with one send-back, in every debate.
      - `ORDER7_LAYERS_ENFORCEMENT_ENABLED`: the two readers of order 7 show layers and links for each keystone line and for each fact they sort. Where no row is laid they write a `note`, printed NO ROW LAID and never as an [L4]. After one send-back, a keystone line that either reader grants without two lower layers, their links and an `l4` is NOT ENTERED: NO LAYERS and concedes nothing.
      - `DUAL_READER_CROSS_ROUND_AGREEMENT_ENABLED`: two readers who each find the same step alone (same side, link and class) have agreed, whichever round each quoted; a later objection or withdrawal by one of them does not take it off. A cure stands only where that side's own line is laid later than every open line of the step.
      - `COMMIT12_GROUND_A_DRAFT5_ENABLED`: ground (a) of UNFOOTED_L4 reads that the [L4] fails the Chapter 2 rule, in the prompts of the judges, the Central Enforcer and Final Oversight and in the guide of the transcript.
      - `JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED`: works only while `JUDGES_LAYERS_RULE_ENABLED` is on. The judge fills `meanings` before the grade, answers the rows laid by a side it rules against (`rows_answered`), and an OVERRIDE of a keystone concede quotes one of three grounds. What is still missing after the one send-back is printed ROWS NOT ANSWERED or RULING AND GRADE DIFFER and changes no grade. The enforcers' matching words are given only while `READERS_ENFORCERS_LAYERS_RULE_ENABLED` is on too.
    - Limits: ground (a) and other lines still give the two-layer rule in the engine's own words (`JUDGES_LAYERS_RULE_240`, the readers' rule, `prompts/intake_prompts.ts`). A link text that writes "L1=..., L2=..." in one line is read as one link. None of the switches was tested on a live model when this went live.


## 14. status a

BEFORE:

- Status: v0.73.17 at commit b6bb9430 live from 12-23 (Wall 17526; W4 readback Wall 17532), with every switch

AFTER:

- Status: v0.73.17 at commit 7083b15e live from 12-24 (Wall 17853; W4 readback Wall 17856), with every switch

## 15. status b

BEFORE:

No run has used it, nor commits c5728d48, 9457ae58 and ee51f6ae, live before it on the same evening, nor commit ccb0a7ce (Wall 17504; W4 readback Wall 17520).

AFTER:

No run has used it, nor any commit after 2a06a400: d22cc7e2 (Wall 17750; W4 readback Wall 17755), ca2b23df (Wall 17619; W4 readback Wall 17618), 50a755ed (Wall 17565; W4 readback Wall 17571), b6bb9430 (Wall 17526; W4 readback Wall 17532) with c5728d48, 9457ae58 and ee51f6ae, live before it on the same evening, and ccb0a7ce (Wall 17504; W4 readback Wall 17520).

## 16. status c

BEFORE:

because the first reader's three replies stopped at their output limit; the page then read as if no violation was found.

AFTER:

because the first reader's three replies stopped at their output limit; the page then read as if no violation was found (such a reply is printed as NOT CHECKED from commit 966cf481).

## 17. L4 rule

BEFORE:

L4 field length MAX is 130 char." (`L4_LAYER_DEFINITION_RULE`).

AFTER:

L4 field length MAX is 130 char." (`L4_LAYER_DEFINITION_RULE`; from commit 7083b15e its middle sentences are those of Chapter 2, below).

## 18. L4 chapter 2

BEFORE:

E-SYN and close Enforcer prompts carry the footing-layer clauses.

AFTER:

E-SYN and close Enforcer prompts carry the footing-layer clauses. From commit 7083b15e they carry the whole Chapter 2 rule (below).
