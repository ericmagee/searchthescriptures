# PREP AAR FOR THE NEXT DEBATE (draft 1, W3)

## PREP NOTICE

1. This is a preparation draft written before the run, on the operator's word of 21:12 CST 12-24: "please start one... we don't want anything lost". No debate has been released.
2. It was kept local while the paid tests ran and was copied to the shared folder and the team branch after the judge sheet test ended, on the coordinator's word, for the check by W1, W2 and W4. It is a draft and is brought up to date before the debate.
3. Form: the Wall manual section 7.4 and the operational document section 30 ("Copy all defects from the prior AAR into the new Prep AAR draft as objectives for the next run, including all new bugs found in the prior run").
4. Every figure below is copied from a record named in the appendix. Where I did not read the code or the record myself, the line says FROM W1, FROM W2, FROM W4 or FROM THE ONE LIST. Nothing here was checked against the engine code by me.
5. The layer tags in sights, conclusions and guards are left out, on the operator's word of 20:47 CST 12-24.
6. OPEN FOR W1: the part WHY THE ORACLE LOST. W1 writes the report on the four debates of 12-22; I check it as second seat.

## RUN

| Item | State |
|---|---|
| Planned run | Not released. The operator launches debates himself. His words, 19:45 CST 12-24: "I'm not running anything until it is cleared." The team has not cleared it. |
| Expected added cost | About \$1.00 to \$1.30 more for a large debate (W1's estimate, a guess). |
| Live engine version | a5a7ab385, live since 20:46 CST 12-24 on the operator's yes of 20:44 CST; W4 read it back and it matches. No debate has run on it. |
| Version to go back to | d6f654a5a (live 17:43 CST 12-24). The version before this team's first go-live is 6ec7bebc9; a return to it must also look at the database line and setting of the unfinished sheet fix (14:10 and 14:14 CST 12-24). |
| Before the next debate (the one list) | The Oracle must be seated as a debater. A call to Spark 1.3 must be shown to go through. Weigh first was ordered for the next run (22:53 CST 12-23) and is NOT in the live version. |
| Last completed debate | Run 78, 12-23 18:17 to 19:14 CST. Plain Defender (Claude Sonnet 5.6) against plain Challenger (Claude Opus 5.6). THE ORACLE DID NOT SIT. Defender prevailed 3 to 0. Cost \$6.296449, all 69 calls priced. |
| Last debates with the Oracle | Four on 12-22, the Oracle as Challenger each time, all lost 3 to 0 (Runs 74, 75, 76, 77). |
| Paid tests open now | One whole sheet from each of the three judges (running). Override check draft 9 (approved up to \$1.00, not started). |

A debate of plain against plain is now refused by the launch page and the engine (FROM W1).

## WHY THE ORACLE LOST

OPEN, FOR W1. The Oracle did not sit in Run 78, so that run gives no answer. The answer comes from the four debates of 12-22 (started 06:24, 09:36, 13:33 and 20:01 CST), which W1 is writing up now.

The Oracle's last win is the debate of 12-21 22:31 CST, as Defender, 3 to 0.

Already on the record, carried here so that it is not lost (each to be confirmed or replaced by W1's report):
1. FROM W4 (Wall 18263): both enforcers find a fact under a link NOT STATED, on nine links that carry the line of David through Mary, and no judge marks one of them unfooted. Runs 74 to 77 were lost on such chains. Not measured whether it changed who won.
2. FROM AG's report on Run 77, checked against Run 78: the circular step through Mary's descent was cleared by the Central Enforcer; the twelve UNDERDETERMINED collisions came from rules that contradict each other.
3. My six findings on Run 77 (file in the appendix): the count of sight_number 1822 was not laid; a lexicon gloss was laid as the Oracle's own Layer 2 against sight_number 1829 and 266; Mary's line was not made the break though the Defender wrote "That is my inference"; the angel's "also" was not carried; two new Defender points of round 4 went unanswered; one press was answered by repeating. W4 checked them as second seat: no fault that changed who won.
4. FROM W2 (Wall 18376) and the count of W4 and me: of the entries one reader alone found in nine debates, 11 stood against the Oracle and 16 against the other side; the five lost charges both seats agree were right all stood against the other side.
5. FROM W2 (Wall 18337 and 18342): the word lines for the press enforcer were cut at 80 characters; 13 pressed verses were cut in the debate of 12-21 22:31, and more than half of the words of pressed verses were lost on both sides in that debate and in Run 77.
6. FROM W4 (Wall 18413): Sight 266 names the wrong original word for "knew"; that row was served in three stored debates of 12-20.

## BUGS

Carried from AG's report on Run 78. State as of 21:14 CST 12-24, FROM THE ONE LIST.

| Bug | What it is | State now |
|---|---|---|
| BUG-TS78-1 | The audit after the sheets was blind: reply cut at 8,000, a silent PASS, replies not stored | Fix live (50a755ed8), not shown by a debate |
| BUG-TS78-2 | Call costs overwritten | Fix live (50a755ed8), not shown by a debate |
| BUG-TS78-3 | Whole-verse double bind, 40-character bypass, verse sheet gap | Fix live (50a755ed8), not shown by a debate |
| BUG-TS78-4 | Rules that contradict each other gave 12 of 12 UNDERDETERMINED; the keystone sentence cleared a link that is not the keystone | The circular step words are in the live version, never tested by a paid call. The contradiction of the rules: NOT CHECKED by me whether anything live removes it |
| BUG-TS78-5 | Readings of rounds 2 and 3 lost; the two readers cancelled each other on the same step in different rounds; no links at the reconciliation; the acknowledgment not enforced | Readings stored (50a755ed8). A step both readers find in different rounds now counts (a5a7ab385). Not shown by a debate |
| BUG-TS78-6 | An automatic concede was set aside 5 to 0 with no row for the missing fact | OPEN. The override check has failed every paid test so far (drafts 4 to 8). Draft 9 waits for its test |
| MODEL-TS78-1 | Spark 1.3: verses from outside memory, errors toward the Challenger, a statement that contradicts itself | OPEN. Layers are now required on every decision; not shown by a debate |
| MODEL-TS78-2 | Sol 6.1 read a contested inference as a plain statement | OPEN, same |
| MODEL-TS78-3 | GLM 5.3 used its reasoning up and left almost no reading in rounds 2 and 3 | OPEN. GLM stays for the next debate; then the same inputs go to Sol 6.2 and Terra 6.1 |
| Unfinished judge sheet | An incomplete sheet was counted | Fix working since 14:14 CST 12-24, not shown by a debate. Terra 6.1 left its sheet unfinished in a test (5 of 12 links); the sheet is now asked in parts from Terra 6.1 and Sol 6.1 |
| Spare judge | A seated spare could miss its second judging | Fix passed by W4 (e6b6c8647), in the live version FROM W1's list; not shown |
| Press results | 22 stored press results never reached the judges | Build passed by W4. WAITING (W1's list E): not in the live version |
| Pressed verse lines | Word lines for the press enforcer cut at 80 characters, words of pressed verses lost | Repair built by W2. WAITING: not in the live version |
| Two entries of Luna 6 left out | In Run 78 two entries of Luna 6 did not reach the report because GLM 5.3 did not match them | Free check by W2 owed; the one reader question is out until checked on stored debates |
| Final Oversight on the override cases | Ember 1.1, the Final Oversight, answered 78 of 90 override cases rightly in the paid test | OPEN. RED FLAG told to the operator 18:54 CST 12-24. No model passes; Terra 6.1 is nearest at 89 of 90 |
| Old tests | 89 old tests fail by name when all builds work (W2, Wall 18501) | They are read by name before a go-live (W1). NOT CHECKED by me whether that reading was done for a5a7ab385 |

## OBJECTIVE

Each objective is an expectation for the run. A source is a post made before the run. Where no post gives it, the line says NONE POSTED.

### First: the operator's three items (19:02 CST 12-24)

OBJ-1. BAD TESTIMONY AUTO CONCEDES.
- 1a. A side that gives up its own keystone in its own plain words has it entered as conceded when both readers find the same line. Source: W1's go-live page for a5a7ab385. Expected: if it happens, the concede is entered and printed.
- 1b. A circular step is entered under the newer words. Source: the same page ("Those words have had no paid test"). Expected: the step through Mary's descent, if laid again, is entered and not cleared.
- 1c. A bad step both readers find in different rounds counts. Source: the same page.
- 1d. NOT LIVE: the override check. A judge can still set aside an automatic concede without showing the fact it rests on. Expected in this run: every OVERRIDE of a concede is read after the run for the fact it names. Source: the same page, NOT IN.
- 1e. Concede on a keystone with its layers, and concede after two strikes (live since before Run 78). Expected: fires where due. Fired once in Run 78 and was set aside.

OBJ-2. THE FOUR LAYERS AT EVERY DECISION AND CLAIM.
- 2a. Every decision of a judge, an enforcer or a reader in the built places gives all four layers, none skipped, argued from at least two lower ones. A blank layer goes back once; still blank, the decision is not entered. Source: the go-live page.
- 2b. The Hebrew or Greek words of the verses, with every King James rendering, reach the judges (function kjv_renderings). Expected: it answers inside its 3 second limit; a sheet does not lack the line. Source: Wall 18485 item 4.
- 2c. A complete sheet from each judge; the sheet of Terra 6.1 and Sol 6.1 in parts. Source: Wall 18504 B.
- 2d. NOT LIVE, each to be read for after the run: the claims of the debaters (the debaters' page still lets a side skip a layer; build de0b2a51b not graded, and the page needs the operator's own yes); links from each lower layer at six enforcer places (d0e8a9fe8, passed by W4); the keystone questions still accept "NOT LAID"; no live check that the layers truly connect to the inference (his 19:15 CST words on data integrity).
- 2e. Required states: whether UNDERDETERMINED, HELD and BROKEN each print with their layers. NONE POSTED as a check; NOT CHECKED on the one list.

OBJ-3. THE BAD TESTIMONY REPORT TO THE JUDGES.
- 3a. Every answer a judge gives to the report shows its four layers, and each charge is acknowledged with AGREE or OVERRIDE. Source: the go-live page.
- 3b. NOT LIVE: two places where the report prints "NOT LAID" on a layer of a debater.
- 3c. Some catches still need both readers before they reach the report (the one list, item B).

### Then: every open defect of the last report

OBJ-4. Each bug in the table above is an objective: its fix is seen to fire, or the bug is seen again. BUG-TS78-1, -2, -3, -5 are read first because their fixes have never met a debate.
OBJ-5. Enforcer finding no judge answers (W4): a fact both enforcers find NOT STATED is answered by a judge. NOT BUILT. Expected in this run: counted again, by link id.
OBJ-6. GLM 5.3 reading time and lost readings are checked first in this run (the one list, O1).
OBJ-7. Reconsideration changes votes with no print (W1's judges file, J1). NOT BUILT. Expected: votes before and after are compared by hand.
OBJ-8. Final Oversight copied one decision under each judge (W4). NOT BUILT. Expected: read again.
OBJ-8b. Grants not entered for want of an enforcer's layers are counted in this run (the one list's save line of 19:16 CST 12-24).
OBJ-8c. False circular steps entered against the Oracle by a reader that carries layers are counted (GLM 5.3 entered three in a test).
OBJ-8d. The keystone sorting question does not meet the ruling of 19:13 CST yet (it accepts "NOT LAID"). Expected: each such answer is read.

### Then: every live change no debate has shown

OBJ-9. Each line of the list LIVE AND NOT YET SHOWN BY A DEBATE below either fires in the run or is reported UNEXERCISED. A change counts for a run only when its path fired. Two runs with no issue are a pass.

## REVIEWS

Not yet run. After the run each seat posts one review that names what it read: the transcript and each judge's deciding lines against the rounds.

## JUDGES' REASONING

Not yet run. To be read first:
1. Whether each judge's sheet is complete and carries the layers, by count.
2. Each OVERRIDE of an automatic concede: the fact it names and the row that states it.
3. Each link carrying David's line: whether a judge answers the enforcers' NOT STATED.
4. Any verse a judge brings that neither side laid (Spark 1.3 in Run 78: 13 such verses).

## IMPROVEMENTS SINCE THE LAST RUN (LIVE AND NOT YET SHOWN BY A DEBATE)

FROM THE ONE LIST, section L, and W1's go-live posts. None has met a debate with the Oracle seated.

1. In a5a7ab385 (20:46 CST 12-24): the items of OBJ-1 a to c, OBJ-2 a to c, OBJ-3 a; the agreement the judges and enforcers sign says the same; plain against plain refused; eleven builds set to work (FROM W1, Wall 18504 B).
2. In d6f654a5a (17:43 CST 12-24): circular step, link question for the catches of GLM 5.3, spare judge fix. The press marks came in with it; W1 lists them as waiting.
3. In aa997d7e1 (14:05 CST 12-24): an unfinished sheet is asked once more and then not counted.
4. Before that, 12-23 and 12-24: layers on the keystone concede; standing words; enforcer log and keystone line; the layer count; the audit and cost fixes (50a755ed8); the exit interview for judges (ca2b23df5); layers for enforcers and readers (b6bb9430f; watch for false circular steps entered against the Oracle); an admin entry stands for a CLASS 3 catch (9457ae581); words looked up (ee51f6ae9); signed strict posture for both debaters and the summary writer (c5728d487); comprehension line for GLM 5.3 (ccb0a7cec); Luna 6 states when it passes an entry in silence.
5. From before Run 78 and exercised there once: concede on a keystone, postures for GLM 5.3 and Luna 6, the word sheet fix, the judges' layer rule, the unified dashboard. The lost readings repair and one older guard were not exercised.
6. Chapter 2 of the book now holds the sentence the operator approved at 19:26 CST 12-24: "Each lower layer is a step, and no layer can be skipped or omitted: there is no Layer 2 without Layer 1, no Layer 3 without Layers 1 and 2, and no Layer 4 without all three."

## DEFECTS NOT RESOLVED

1. The override of an automatic concede (BUG-TS78-6). Six drafts have failed a paid test. Draft 9 waits.
2. Weigh first. The operator: "i want this fix in our next run also" (22:53 CST 12-23). Its test decided nothing (24 of 24 AGREES) and it graded two Oracle links wrongly (FROM W1). Not live. RED FLAG for the run: his order is not met.
3. The keystone of the Defender can be broken for want of layers; the keystone of the Challenger can only stand or be conceded. Not alike for both sides, and against the Oracle when it defends (W4, Wall 18496). HIS TO RULE.
4. What follows when a debater's claim is still short of a layer after one send-back. HIS TO RULE, with the card of the debaters' page.
5. The Apocrypha has no lexicon, so a decision resting on an Apocrypha verse alone cannot fill Layer 2 (his words 20:02 and 20:07 CST). In W2's next build no Layer 2 is asked there; not live.
6. The original words reach the judges from the engine, not from a debater. The team reads them as part of the text under his ruling of 11-02; he was told on the go-live page and has not said no.
7. From AG's report, still open: the symmetry guard at the reconciliation (not built); the engine manual update after version 665; the grants list cleanup; the limits of Hotfix 13 and 14; the refusal stop reason of one provider; held prompt tweaks for the grants and the Oracle Challenger; the Cloud Run and storage questions.
8. Not built, from the layers work: twelve other enforcer places; whether each layer carries the claim (never tested); the Chapter 2 rule as the ground for failing a link; judges who leave out layers are judged again and then not counted (his card 22:36 CST 12-23) is FROM THE ONE LIST not working before a5a7ab385 and I have NOT CHECKED whether a5a7ab385 covers it.
9. The reader that fails on circular steps: Luna 6 failed its test; both readers stay needed (his card 13:41 CST 12-24).
10. Keys on the test runner: the key for Spark 1.3 works there since the evening of 12-24 under another name than the scripts look for (the one list's save line of 18:49 CST). The key for GLM 5.3: NOT CHECKED. A Spark 1.3 call is being shown by the whole sheet test now.
11. Weigh first, found in its test and not live: true glosses of the Defender were refused 109 times of 1,108 against 7 of 1,041 for the Challenger (W4, Wall 18319); W2 repairs.
12. The plain words concede: the yes of a reader must carry layers; the line added for it was to be shown to the operator before go-live (the one list's save line of 18:39 CST). NOT CHECKED by me whether the go-live page did so.

## NEW DEFECTS

Found since the last report, outside a debate:
1. The debaters' prompt asked for Layer 1 and one more layer only. The operator, 19:21 CST 12-24: "that prompt is a critical gap". Repair built (de0b2a51b), not graded, not live.
2. Measured by W2 on 13 stored debates: 21 of 104 rounds would go back for a missing layer, 13 of them the Oracle's; 36 claims nearly all without Layer 2; 97 of 104 presses pointing to no full block were the Defender's.
3. The plain words of a side against its own keystone entered nothing in the live engine before a5a7ab385 (W2, Wall 18353).
4. A yes of a judge to a charge carried no layers (W1, Wall 18356).
5. Sight 266 holds a wrong word for the Greek "knew" (W4, Wall 18413). His yes to the correction 19:54 CST; not written; it waits for a notice to the other team.
6. The students' report: a colon and quotation marks in one line; the positions page differs on 37 of 47 stored round sets (FROM W1, still to tell him).
7. A judge could give the same words under two tags and pass as two layers (found and closed by W2 in de0b2a51b, not live).

## STATUS OF ALL OBSERVATIONS

| Observation | State |
|---|---|
| TS77-1 dashboard acknowledgment | OPEN in part |
| TS77-2, -3, -5 | Fixed, 1 of 2 runs |
| TS77-4 with TS78-4, the circular step cleared | OPEN; words live, never tested |
| MODEL-TS77-1 | OPEN in part |
| TS76-2 | OPEN |
| TS75-1 | Guard live, not exercised |
| Unified dashboard | CLOSED |
| Symmetry guard at the reconciliation | OPEN, not built |
| Engine manual after version 665 | OPEN |
| TS78-1, -2, -3, -5 | Fix live, 0 of 2 runs |
| TS78-4, TS78-6, MODEL-TS78-1 to -3 | OPEN |

## WHAT WENT RIGHT

1. In Run 78: no crash, every call priced; the Central Enforcer and Final Oversight caught panel errors; the concede on a keystone was accurate where it fired; Luna 6 caught both real entries for \$0.049536.
2. Since then: every paid test was counted by two seats apart and the counts agreed each time; each failed draft was stopped after its first part instead of the whole test.
3. The operator's ruling on the structure of the layers (19:13 CST 12-24) is in the book and in the live judges' text the same evening.

## WHAT WENT WRONG

Each is an objective for the run or for the team before it.
1. The last debate had no Oracle seated, and the team went on testing on it. The operator, 18:34 CST 12-24: "what's the point of running agreeing dogmas against each other"; 18:45 CST: "the dashboard is suppose to be designed not to run plain vs plain". The page gave no warning. Countermeasure live: plain against plain is refused. Objective: the Oracle seat is checked before launch, and no result from Run 78 is told as bearing on the Oracle.
2. No forced concede in Run 78; the one automatic concede was set aside 5 to 0.
3. Finished builds stood in the live code not working, which he had not ordered, and ready paid tests were not raised to him (his words 18:24 CST 12-24: "why are you ready to test and said nothing... you are holding up progress"). The operator, 18:55 CST 12-24: "i never ordered anything swifted off". Countermeasure: the live version sets the finished builds to work.
4. Statuses led with our steps, not his items. The operator, 18:29 CST 12-24. Countermeasure: every status opens with the three items by name.
5. The team misread "save log" and shortened the refresh so that logging was dropped; ninety-five files and thirty commits of one day stood outside the audit table. Countermeasure: the stored command is the first call of every refresh; every change is logged when it is made.
6. Layers were required in words while leaving them out had no consequence. The operator, 22:12 CST 12-23: "you are contradicting your own statement". Found 12-24: the line judges and enforcers were given asked for one lower layer only, and the agreement they sign let a layer be left out (W4, Wall 18417; W1, Wall 18422). Both are changed in a5a7ab385 FROM W1; not shown by a debate.
6b. A finding from a script test was told to him under why the Oracle lost without a look at the stored outcome (the coordinator's own entry, 18:53 CST 12-24). Check: the outcome row of a debate is read before a cause is named.
7. Override check: six paid drafts failed. The fault of drafts 6 to 8 was a sentence on joining names, seen only in made cases.
8. Weigh first did not reach the run it was ordered for.
9. Terra 6.1 left its sheet unfinished with the live words; found only in a test.
10. Mine: counts and lines given from memory or from the stale part of my note (the live version named wrongly once; Apocrypha figures that could not be reproduced; "Spark 6" for Spark 1.3). Each is in the journal with its check.

## SUGGESTED IMPROVEMENTS

Approved or ordered by the operator and not yet live (nothing here is new from me):
1. The override check, when a draft passes (his "Test it, the concede stands", 08:34 and 10:17 CST 12-24).
2. Weigh first (22:53 CST 12-23).
3. The Reconsideration line (test approved up to \$1.20, 23:59 CST 12-23).
4. The debaters' page with the claims send-back, on his own yes.
5. The correction of the wrong word in Sight 266 (19:54 CST 12-24).
6. Full model names on the page and in the code (12:00 CST 12-24).
7. After the next debate: the inputs of GLM 5.3 go to Sol 6.2 and Terra 6.1 and are compared.
8. His own note of 20:07 CST 12-24: he may update the Apocrypha book to explain why no Layer 2 applies there. Not an instruction yet.
9. LATER, ON HIS WORD ONLY: the layer tags in the corpus. Left out of this draft.

Waiting, from W1's list: press word; last words check; press marks; the one reader question; own rows.

## KNOWLEDGE BASE

NO. None proposed.

## FOR THE OPERATOR

Nothing is asked by this draft. Decisions that are his and stand open, each brought by W1 one at a time:
1. Whether a debate runs before weigh first is live.
2. The line that makes the keystone rule alike for both sides.
3. What follows when a claim stays short of a layer after one send-back.
4. The debaters' page.

## APPENDIX: RECORD POINTERS

- Form: the_wall_manual version 26 section 7.4; operational_doc version 153 section 30. Model: aar/ag_ledger/AAR_UPCOMING_prep_bbe16e74.md.
- Last debate: ask_aar_snapshots rows 658 to 662; aar/ag_ledger/AAR_TS78_3c82887.md; run token ODV1-my0tazdb-pcaba481.
- The four debates of 12-22 in debate_results (plain Defender, Oracle Challenger): ODV1-mxyoeg3i-jsd223cs, ODV1-mxyva4gp-hwl2f9bv, ODV1-mxz3q8a0-49x0h403, ODV1-mxzhlofw-1evc50lz.
- The one list: md_notes_current seat 36, section 2 and its save lines to 21:14 CST 12-24.
- Wall: 18263 (enforcer finding), 18353, 18356, 18413, 18485 (go-live), 18487 (readback), 18495 to 18497, 18501, 18504 (W1's open items).
- Go-live page: aar/w1/deploy/version_a5a7ab385_what_goes_live.md.
- My Run 77 findings: aar/w3/run77/run77_why_oracle_lost_w3_d1.md (git 901df4d98).
- The seat 36 save lines of 17:36 to 19:55 CST 12-24: md_notes_rulings rows 1198 to 1201 and 1212 to 1219, read whole.
- W1's list of 14 cracks in the layer framework, given to the operator 19:49 CST 12-24 in W1's thread: NOT READ by me; W1 adds from it.
- NOT READ for this draft: the Wall posts from 17500 to 18484 whole (heads of 95 of them only); the engine code.
