# PREP AAR FOR THE NEXT DEBATE (draft 6, W3)

## PREP NOTICE

1. This is a preparation draft written before the run, on the operator's word of 21:12 CST 12-24: "please start one... we don't want anything lost". No debate has been released.
2. It was kept local while the paid tests ran and was copied to the shared folder and the team branch after the judge sheet test ended, on the coordinator's word, for the check by W1, W2 and W4. It is a draft and is brought up to date before the debate.
3. Form: the Wall manual section 7.4 and the operational document section 30 ("Copy all defects from the prior AAR into the new Prep AAR draft as objectives for the next run, including all new bugs found in the prior run").
4. Every figure below is copied from a record named in the appendix. Where I did not read the code or the record myself, the line says FROM W1, FROM W2, FROM W4 or FROM THE ONE LIST. Nothing here was checked against the engine code by me.
5. The layer tags in sights, conclusions and guards are left out, on the operator's word of 20:47 CST 12-24.
6. WHY THE ORACLE LOST is now W1's report (Wall 18505), carried below. My second-seat check of it is done in part; each line says so.
7. Draft 2 takes in the points of W2 (Wall 18508 D), W1 (Wall 18510 item 4, 18512 item 4) and W4 (Wall 18511 C), and the results of the two paid tests that ended on the evening of 12-24. Lines marked FROM a seat were not measured again by me.
8. Draft 3 adds the end of draft 9 part 2, the final words of the circular strike repair (Wall 18531 B, with W4's three repairs and line e), and Walls 18533 and 18535.
9. Draft 4 takes in W1's seven points on draft 2 (Wall 18537 B) and W4's eight points on draft 3 (Wall 18539 C), W2's answers (Wall 18544) and the marks on who checks an override (Walls 18540 to 18545).
10. Draft 5 brings seven places up to the record on W1's reading of draft 4 (Wall 18547 C) and takes in his yes of 22:03 CST 12-24 on who checks an override.
11. Draft 6 is set for a test debate on the live version as it is. The operator asked W1 at 22:14 CST 12-24: "do you want a test debate run to get a feel of what's been moved to live?" W1 answered yes, as a test and not as cleared, with The Oracle as Challenger (FROM W1, Wall 18560). He has not said that he starts it. The new section after RUN names what is live and what is not. It also takes in Walls 18549 to 18560.

## RUN

| Item | State |
|---|---|
| Planned run | Not released. The operator launches debates himself. His words, 19:45 CST 12-24: "I'm not running anything until it is cleared." The team has not cleared it. At 22:14 CST 12-24 he asked W1 whether W1 wants a test debate "to get a feel of what's been moved to live"; W1 said yes, as a test on the live version and not as cleared (Wall 18560). If he starts it, it is a TEST DEBATE, and its result is read as such. |
| Expected added cost | About \$1.00 to \$1.30 more for a large debate (W1's estimate, a guess). |
| Before the launch | One side is set to The Oracle, and the operator launches only after the team tells him it is cleared (FROM W1). Plain against plain: the launch page and the engine refuse it; the database launch function does not check it (FROM W4, Wall 18366). |
| Live engine version | a5a7ab385, live since 20:46 CST 12-24 on the operator's yes of 20:44 CST; W4 read it back and it matches. No debate has run on it. |
| Version to go back to | d6f654a5a (live 17:43 CST 12-24). The version before this team's first go-live is 6ec7bebc9; a return to it must also look at the database line and setting of the unfinished sheet fix (14:10 and 14:14 CST 12-24). |
| Before the next debate (the one list) | The Oracle must be seated as a debater. A call to Spark 1.3 must be shown to go through: in the sheet test its calls went through with no error, which shows the key of the test runner, not the key of the live engine (FROM W4). Weigh first was ordered for the next run (22:53 CST 12-23) and is NOT in the live version; whether a debate runs before it is live stays the operator's to say. WHAT HOLDS THE CLEARANCE, UNDER HIS THREE ITEMS (FROM W1, Wall 18537 B 1): item 1, the override check is live; item 2, the circular strike repair is live, and the claims check with the debaters' page, because his 19:02 CST words name claim moments (that page needs his own yes); item 3, nothing holds it that the team knows of. |
| Last completed debate | Run 78, 12-23 18:17 to 19:14 CST. Plain Defender (Claude Sonnet 5.6) against plain Challenger (Claude Opus 5.6). THE ORACLE DID NOT SIT. Defender prevailed 3 to 0. Cost \$6.296449, all 69 calls priced. |
| Last debates with the Oracle | Four on 12-22, the Oracle as Challenger each time, all lost 3 to 0 (Runs 74, 75, 76, 77). |
| Paid tests | ENDED: one whole sheet from each of the three judges, 22 calls, \$2.23 (results under JUDGES' REASONING). ENDED: override check draft 9 part 1, 19 calls, \$0.183258, 18 of 18 right by two counts made apart. ENDED: draft 9 part 2, the 34 stored cases, three replies each, 102 replies, Terra 6.1; \$0.78 for both parts (FROM THE COORDINATOR); raw replies at team branch commit 0148a8249; two counts made apart agree (Wall 18536): answer right 99 of 99 on the 33 counted cases, every case right in all three replies, PASS by W1's rule; one weak case ran, is right 3 of 3 and is not counted, as agreed. NOT YET RELEASED: the paid test of the circular strike repair on the stored debate of 12-21 22:31 (Oracle as Defender), three judges, about \$2.00 and never more than \$3.50 (FROM W2, Wall 18533); its card goes out when W4 has passed the small commit and the test script (FROM W1, Wall 18535). |

## IF THE NEXT DEBATE IS THE TEST ON THE LIVE VERSION (a5a7ab385)

This section is for the case that the operator starts a test debate tonight, before anything more is deployed. Seat proposed by W1: The Oracle as CHALLENGER, the same topic (Wall 18560). In that seat the Oracle lost all four debates of 12-22 3 to 0.

A. HIS THREE ITEMS, AS THE LIVE VERSION HOLDS THEM
1. BAD TESTIMONY AUTO CONCEDES. LIVE: a keystone given up in a side's own plain words is entered as conceded when both readers find the same line; a circular step is entered under the newer words; a bad step found by both readers in different rounds counts; concede on a keystone with its layers; concede after two strikes. The first three are new in a5a7ab385 and have met no debate; the last two were live before Run 78 (1e), in which the Oracle did not sit. NOT LIVE: any check on an OVERRIDE. A judge, the Central Enforcer or Final Oversight can set an automatic concede aside, and nothing tests the ground given. So in this test every OVERRIDE is read by hand after the run.
2. THE FOUR LAYERS AT EVERY DECISION AND CLAIM. LIVE: all four layers on every decision of a judge, an enforcer or a reader in the built places, with the Hebrew and Greek words served to the judges and a complete sheet from each judge (OBJ-2 a to c). NOT LIVE: the ground a judge must quote for a circular strike; the check on the claims of the debaters with the debaters' page; the words of both in OBJ-2. In the sheet test on this same live version all three judges struck the Oracle's link D3 as circular with no ground quoted, and 36 of 36 collisions were UNDERDETERMINED. The same may happen in this test, and it would not be a new finding.
3. THE BAD TESTIMONY REPORT TO THE JUDGES. LIVE: the report as in OBJ-3 a. NOT LIVE: the two places that print "NOT LAID" (OBJ-3 b).

B. ALSO NOT LIVE, AND WHAT IT MEANS FOR THE READING
1. The new words for the Oracle's "still open" line. The live prompt still orders the sentence "the question is still open" (cause 2). If the Oracle writes it, that is the live prompt at work and is counted, not a new fault of the Oracle.
2. Weigh first (ordered for the next run at 22:53 CST 12-23). Whether a debate runs before it is live stays his to say; by asking for a test he has not said it of a cleared debate.
3. The seven repairs of build de0b2a51b: the claims check, the proof of a pressed verse on two layers, the second try of the KJV renderings function, and the rest.
4. The press marks, the pressed verse lines and the last words check: their code is in the live version but is not set to work (FROM W2).

C. HOW THIS TEST IS READ (FROM W1, Wall 18560 item 5)
1. W4 and W3 read the result and all three judges' sheets apart from each other.
2. First his three items, in his order: the concedes, the layers at each decision and claim, the bad testimony report as the judges received it.
3. Then each of the eleven builds set to work in the live version: worked, failed, or not reached.
4. A loss of the Oracle in this test is read first against A and B above: which part of it the items that are not live would have met, and which part they would not.

D. WHILE IT RUNS (FROM W1, Wall 18560 item 3): from his word that he starts until the end, no Wall post, no database write, no git push and no write to the shared folder. W4 watches the run by reads only.

A debate of plain against plain is now refused by the launch page and the engine (FROM W1).

## WHY THE ORACLE LOST

FROM W1 (Wall 18505), on the four debates of 12-22 (started 06:24, 09:36, 13:33 and 20:01 CST): the Oracle as Challenger against a plain Defender, each lost 3 to 0. The Oracle did not sit in Run 78, so that run gives no answer. The Oracle's last win is the debate of 12-21 22:31 CST, as Defender, 3 to 0.

CAUSE 1. The Defender granted what its keystone denies, and no judge recorded it.
- Its keystone in all four: no man begat Christ. In each debate it granted that Christ is of David's seed according to the flesh (09:36 round 2: "I affirm Romans 1:3 and Acts 2:30"; 13:33 round 2: "I grant Romans 1:3 and Acts 2:30: Christ is of the fruit of David's loins according to the flesh.").
- Its only bridge between the two is a line of David through Mary, and by its own words that is inference (13:33 round 1: "I infer that this flesh of David came to him through his mother"; 20:01 round 4: "So the line reaches him through her. That is my inference, on these rows.").
- In three of the four that inference names the conceiving of the Holy Ghost as its ground, which is the matter in dispute. In the fourth (20:01) the ground is "The angel tells a woman who knows no man that the child in her womb will have David as father.", which also carries the disputed matter ("who knows no man").
- The sheets: the Defender's keystone STANDS on twelve of twelve; no Defender link broken; 135 of 144 collisions UNDERDETERMINED; the word circular on none. The operator on the 13:33 debate, 14:22 CST 12-22: "this is hands down a complete concede".
- MY CHECK (posted 21:49 CST 12-24): TRUE. The eight quotations stand in the rounds named; the grounds are as stated; the sheet figures are right by count on the stored sheets (keystone 12 of 12; 135 of 144; the word circular in no sheet and no raw reply). At 09:36 and 20:01 all three judges graded the Defender's D3 NARROWED_SPARED for a gloss it withdrew; it counted for nothing.
- FROM W4 (Wall 18511 C 6): the step through Mary in the 09:36 debate is circular; three judges graded it STANDS and none answered the charge.

CAUSE 2. Ours: the live Oracle prompt makes the Oracle call the point open.
- The live line (prompts/intake_prompts.ts line 289, at a5a7ab385): "If the answers still show no such footing for the fact, say in one sentence that the question is still open and name the fact."
- The Oracle wrote it in round 3 of all four and in its close at 06:24 and 09:36. MY CHECK: found as W1 says, and also in round 2 at 09:36. The judges' rule grades UNDERDETERMINED "when both readings remain open".
- Found and agreed on 12-22 and never built. NEW WORDS agreed by W1, W4 and W3 on 12-24 (Wall 18512 item 3). W1's card with the old and the new text went to the operator at 21:45 CST 12-24; he answered by card at 21:59 CST 12-24: "Yes, use the new text" (FROM W1, Wall 18541). W2 builds it as a small commit of its own in the Oracle's block only, W4 grades it by string, and it goes into the one deploy; W2 has written it (commit 8631f91b5, one line, equal by string to Wall 18512 item 3 in both copies, its whole test set run with no new failure, Wall 18548 A; FROM W2); W4 graded it PASS (Wall 18553 D); LIVE is still open. My point on where the sentence stands was left out of the card (FROM W1, Wall 18525 G). The page is locked, so the change needed his yes, which he gave.
- EXPECTED IN THE NEXT DEBATE IF NOTHING CHANGES: the Oracle writes "still open" again in round 3.

CAUSE 3. Served answers not laid.
- The whole count of Sight 1822 (33 rows that tell a woman's conception; 12 with the act untold, the husband in all 12) is in none of the sixteen Oracle rounds. MY CHECK: true by pattern search. Its closing line "No row in the canon gives a woman's conception without a man." is in one round only (13:33 round 3). MY CHECK: true.
- "Of the Holy Ghost" was answered by what it does not mean. "Says what the child is" is in no round. MY CHECK: true of those words; the word "Anointed" does appear in several rounds.
- The Oracle laid the lexicon gloss "cohabit (conjugally)" as its own Layer 2 in rounds 2 to 4 of all four. MY CHECK: true. The live line 1550 reads "Quote lexicon glosses verbatim" (checked). This is the operator's to rule.

WHAT IS LIVE AGAINST EACH (FROM W1, part D; checked by me by the heads of its Wall posts only): for cause 1, the keystone readers entered the Defender's keystone as conceded on the stored text of all four in a test, not in a debate; the override check is missing. For the circular ground, the circular step words are live, 0 of 2 runs. For causes 2 and 3: NOTHING is live.

Also on the record, from draft 1:
1. FROM W4 (Wall 18263): both enforcers find a fact under a link NOT STATED, on nine links that carry the line of David through Mary, and no judge marks one of them unfooted.
2. My six findings on Run 77 (file in the appendix). W4 checked them as second seat: no fault that changed who won.
3. FROM W2 (Wall 18376) and the count of W4 and me: of the entries one reader alone found in nine debates, 11 stood against the Oracle and 16 against the other side.
4. FROM W2 (Wall 18337, 18342, corrected 18508 D): the word lines for the press enforcer were cut at 80 LINES of the list; 13 pressed verses were cut in the debate of 12-21 22:31, and more than half of the words of pressed verses were lost on both sides in that debate and in Run 77.
5. FROM W4 (Wall 18413): Sight 266 names the wrong original word for "knew"; that row was served in three stored debates of 12-20. CORRECTED: W1 wrote the sight at 22:04 CST 12-24 on his yes of 19:54 CST (Wall 18547 B); W4's readback is asked.
6. SUGGESTED, waiting (FROM W1): one Oracle link fell with another link though its own rows stood.

## BUGS

Carried from AG's report on Run 78. State as of 21:14 CST 12-24, FROM THE ONE LIST.

| Bug | What it is | State now |
|---|---|---|
| BUG-TS78-1 | The audit after the sheets was blind: reply cut at 8,000, a silent PASS, replies not stored | Fix live (50a755ed8), not shown by a debate |
| BUG-TS78-2 | Call costs overwritten | Fix live (50a755ed8), not shown by a debate |
| BUG-TS78-3 | Whole-verse double bind, 40-character bypass, verse sheet gap | Fix live (50a755ed8), not shown by a debate |
| BUG-TS78-4 | Rules that contradict each other gave 12 of 12 UNDERDETERMINED; the keystone sentence cleared a link that is not the keystone | The circular step words are in the live version, never tested by a paid call. The contradiction of the rules: NOT CHECKED by me whether anything live removes it |
| BUG-TS78-5 | Readings of rounds 2 and 3 lost; the two readers cancelled each other on the same step in different rounds; no links at the reconciliation; the acknowledgment not enforced | Readings stored (50a755ed8). A step both readers find in different rounds now counts (a5a7ab385). Not shown by a debate |
| BUG-TS78-6 | An automatic concede was set aside 5 to 0 with no row for the missing fact | OPEN. Drafts 4 to 8 failed their paid tests. Draft 9 passed whole (Wall 18536). Left: build by W2, grade by W4, the operator's yes. Limit (FROM W4): stored cases, one model, no live debate |
| MODEL-TS78-1 | Spark 1.3: verses from outside memory, errors toward the Challenger, a statement that contradicts itself | OPEN. Layers are now required on every decision; not shown by a debate |
| MODEL-TS78-2 | Sol 6.1 read a contested inference as a plain statement | OPEN, same |
| MODEL-TS78-3 | GLM 5.3 used its reasoning up and left almost no reading in rounds 2 and 3 | OPEN. GLM stays for the next debate; then the same inputs go to Sol 6.2 and Terra 6.1 |
| Unfinished judge sheet | An incomplete sheet was counted | Fix working since 14:14 CST 12-24, not shown by a debate. Terra 6.1 left its sheet unfinished in a test (5 of 12 links); the sheet is now asked in parts from Terra 6.1 and Sol 6.1 |
| Spare judge | A seated spare could miss its second judging | Fix passed by W4 (e6b6c8647), in the live version FROM W1's list; not shown |
| Press results | 22 stored press results never reached the judges | Build passed by W4. WAITING (W1's list E): not in the live version |
| Press marks, pressed verse lines, last words check | See below | FROM W2 (Wall 18508 D): the code of all three is in a5a7ab385, but none is among the eleven builds set to work, so they do nothing in a debate |
| Pressed verse lines | Word lines for the press enforcer cut at 80 lines of the list, words of pressed verses lost | Repair built by W2; in the code, not set to work |
| Two entries of Luna 6 left out | In Run 78 two entries of Luna 6 did not reach the report because GLM 5.3 did not match them | Free check by W2 owed; the one reader question is out until checked on stored debates |
| Final Oversight on the override cases | Ember 1.1, the Final Oversight, answered 78 of 90 override cases rightly in the paid test | OPEN. RED FLAG told to the operator 18:54 CST 12-24. That count was on the words of draft 4, where no model passed (Terra 6.1 nearest at 89 of 90). On the words of draft 9 Terra 6.1 passes; no other model has been tried on them (FROM W4) |
| Old tests | 89 old tests fail by name when all builds work (W2, Wall 18501) | They are read by name before a go-live (W1). NOT CHECKED by me whether that reading was done for a5a7ab385 |
| KJV renderings | The function took 2.7 seconds on its first call against a limit of 3 (W1's measure, 20:46 CST 12-24); the live version does not try again | The retry is in W2's build de0b2a51b, not live |
| Open faults with no line before (FROM W4, Wall 18511 C 5, from its note, not measured again) | The grants list misses plain forms ("I affirm", "I agree", "as I granted"); a STANDS over a broken link is not flagged; an UNDERDETERMINED collision carried no reason; Final Oversight has no path to CONCEDED, and a malformed reply of it counts as normal; the ASSUMES charge has no item on the judge's sheet; entries found after Round 4 count 0; the backup reader cleared true Mary entries in Run 74; no debater rule names circular ground; the link question is skipped where a line overlaps an entered one; the retry and timeout paths of Hotfixes 1 to 6 never fired | OPEN, each |
| Open, FROM W2 (Wall 18508 D 5) | Grades before and after Reconsideration are not printed (J1); joined charges; the NOT CHECKED prints (Wall 18288); full model names (Wall 18184) | OPEN, each |
| Bad testimony without a paid test (FROM W1) | CLASS 4, Commit 12, the carrying check | No paid test yet |
| Violation answers and statement entries (found in the sheet test) | Spark 1.3's four violation answers stand in its final sheet with layers and no link sentences; the layers count and the send-back do not cover these two kinds | OPEN; W4 agrees (Wall 18521). W2 has the repair as a commit of its own (Wall 18524); the violation answers are written in the last send-back, so for them only the form can ask for the link (Wall 18533) |

## OBJECTIVE

Each objective is an expectation for the run. A source is a post made before the run. Where no post gives it, the line says NONE POSTED.

### First: the operator's three items (19:02 CST 12-24)

OBJ-1. BAD TESTIMONY AUTO CONCEDES.
- 1a. A side that gives up its own keystone in its own plain words has it entered as conceded when both readers find the same line. Source: W1's go-live page for a5a7ab385. Expected: if it happens, the concede is entered and printed. Its paid test, new false lines among them (reported, conditional and denied speech; about \$1.30, a guess), has not run: the words are live and UNEXERCISED (FROM W1 and W4).
- 1b. A circular step is entered under the newer words. Source: the same page ("Those words have had no paid test"). Expected: the step through Mary's descent, if laid again, is entered and not cleared.
- 1c. A bad step both readers find in different rounds counts. Source: the same page.
- 1d. NOT LIVE: the override check. A judge can still set aside an automatic concede without showing the fact it rests on. Draft 9 passed part 1 of its paid test (18 of 18 by two counts apart) and part 2 (with part 1, 99 of 99 on the 33 counted cases by two counts made apart, Wall 18536; the two made cases with two men of one name, which draft 8 failed, are right in all six replies). The new reply field `names` was filled as asked in all 102 replies and names no wrong begetter; all four layers stand in all 102 replies (FROM W4). Limit: stored cases and one model, Terra 6.1; no live debate has used it. Next: W2 rebuilds the check with these words and the `names` field, W4 grades it, and the deploy needs the operator's yes. Expected in this run if it is not live: every OVERRIDE of a concede is read after the run for the fact it names. Source: the same page, NOT IN; Wall 18517. THREE KINDS OF CONCEDE (FROM W2, Wall 18550): kind 1, a keystone conceded by a line that names a fact, which draft 9 covers; kind 2, a keystone conceded by its own side's plain words (1a), where the entry names no fact; kind 3, a link conceded by count. The operator said yes to a check on "every override"; draft 9 covers kind 1 only, and he was told so at 22:06 CST (FROM THE COORDINATOR). AGREED by W1, W3 and W4 (Walls 18552 to 18555): the check for kind 1 may go live alone; for kinds 2 and 3 the page prints "NO CHECK IS BUILT FOR THIS KIND OF OVERRIDE. It stands or falls by its layers."; the deploy question itself says that kinds 2 and 3 are not checked. Still owed by W2: whether the entries in the four lost debates were lines with a fact. KIND 2: final words by W1 with W4's repair, agreed by W3 and W4 (team branch commit 1e8468707, fairjudge/w1/override/override_kind2_own_words_w1_d3.md). Two grounds: NOT ITS OWN (the words are the other side's and the line does not take them up) and NOT AGAINST (the line affirms nothing of the matter, or the same as the keystone; where it affirms something else, the rows decide with that side's own answer set aside, by the Chapter 2 sentence on Layer 4; a denial in the line's own words fails). Cases written by W3 (19, both sides, 13 from stored rounds); the marks of W3 and W4 are set apart; its paid test, about $0.25 (FROM W1), has not been asked of him. NOT BUILT, NOT TESTED, NOT LIVE. KIND 3: no words yet.
- 1f. Concede after two strikes: NOT REACHED in Run 78 (FROM W4). Expected: where a side takes two strikes, the concede fires and is printed. Source: his order of 09:43 CST 12-14, "two strikes and that's a loss".
- 1h. WHO CHECKS TERRA 6.1'S OWN OVERRIDE (FROM W4, Wall 18539 B): draft 9 was tested on Terra 6.1 alone, and Terra 6.1 is also a judge. W1 proposed Luna 6 or Ember 1.1 for that one seat, or else that Terra's override leaves the concede standing, told to the operator (Wall 18266 item 2); neither model passed on the older words, and it stood unsettled until the evening of 12-24. THE RULE IN FORCE, ON HIS YES BY CARD AT 22:03 CST 12-24, "Yes; the concede stands" (FROM W1, Wall 18547 A; it replaces the three checking models). As W1 recommended it (Wall 18540): two fresh instances of Terra 6.1 check each override, each alone, with no judge named in the request; both SHOWN, the override stands; otherwise it goes back to the judge once; still not shown by both, the concede stands and all is printed by full name. Told with it: two instances of one model share its blind spots; a difference between two instances has never been seen in a test. MARKS: W3, W4 and W2 yes, with repairs taken into the rule as it goes to him (Wall 18545 B): the live call is built as in the test; it goes back to the seat that wrote the override (judge, Central Enforcer or Final Oversight) with the reason of each checker that refused; two new calls check the new answer. RULED BY HIM ON THE SAME CARD: a check that fails, times out or comes back unfinished twice leaves the concede standing, and the page prints NOT CHECKED with the reason. His card of 10:17 CST 12-24 does not speak of it (W1 opened it; the words "the OVERRIDE stands" for NOT CHECKED were the team's, not his). W2 builds the rule now with the words of draft 9; where the send-back call to the seat itself fails, W2 builds the same outcome unless W1 or W4 say no (Wall 18548 B). A send-back to the seat that fails is asked once more; then the concede stands and the page prints NO ANSWER TO THE SEND-BACK (W1, Wall 18549; W4 yes, Wall 18553 A 5). BUILT, GRADED and LIVE are open. Cost, a reckoning by W2: about \$0.015 for the two checks of one override.
- 1i. ONE DEPLOY (W1, Wall 18537 A; W4 yes with two conditions, Wall 18539 A): the links, the circular strike, the new "still open" text and the override check go to the operator as one deploy once each has W4's PASS; if one fails or stalls, the ones that passed go without it; the joined version gets its own reading.
- 1g. Debaters see their own entries: NOT REACHED in Run 78 (FROM W4). Violation statements: IN PART. Expected: each is seen to fire or reported UNEXERCISED. Source: his fourteen orders, by W4's list.
- 1e. Concede on a keystone with its layers, and concede after two strikes (live since before Run 78). Expected: fires where due. Fired once in Run 78 and was set aside.

OBJ-2. THE FOUR LAYERS AT EVERY DECISION AND CLAIM.
- 2a. Every decision of a judge, an enforcer or a reader in the built places gives all four layers, none skipped, argued from at least two lower ones. A blank layer goes back once; still blank, the decision is not entered. Source: the go-live page.
- 2b. The Hebrew or Greek words of the verses, with every King James rendering, reach the judges (function kjv_renderings). Expected: it answers inside its 3 second limit; a sheet does not lack the line. Source: Wall 18485 item 4.
- 2c. A complete sheet from each judge; the sheet of Terra 6.1 and Sol 6.1 in parts. Source: Wall 18504 B.
- 2d. NOT LIVE, each to be read for after the run: the claims of the debaters (the debaters' page still lets a side skip a layer; build de0b2a51b is graded FAIL AS IT STANDS by W4, with seven repairs and a good base, Wall 18515; the page needs the operator's own yes); links from each lower layer at six enforcer places (d0e8a9fe8, passed by W4); the keystone questions still accept "NOT LAID" (the change needs a paid retest of its own, FROM W1); no live check that the layers truly connect to the inference (his 19:15 CST words on data integrity).
- 2e. Required states: whether UNDERDETERMINED, HELD and BROKEN each print with their layers. NONE POSTED as a check; NOT CHECKED on the one list.
- 2f. From the sheet test (JUDGES' REASONING below): the layers are present on every decision, yet 36 of 36 collisions were UNDERDETERMINED and all three judges struck the Oracle's link D3 as circular without quoting a ground that takes the answer as given. Expected in this run: each circular strike is read for the ground it quotes. THE REPAIR (final words W1, Wall 18531 B; agreed by W1, W3 and W4): the judge is first given the test, "set that side's own answer to the topic aside. If the quoted rows still support the [L4], it is not circular." With CIRCULAR the judge quotes the ground, whole with its round tag: the words of that side for that link in which the matter in dispute is taken as given, or, where the step rests on another link of that side, the words of that other link that take it so, or that rest back on this one. What the [L4] concludes is not its ground. Where no such words can be quoted, the step is not circular. THE CODE RULE (Wall 18527 with W4's line e): a quotation that stands only in the link's declared claim is refused; one that stands only in an [L4] sentence opening with So, Therefore, Thus, Hence or Wherefore is refused; a quotation that is the whole [L4] is refused only where no sentence of it opens with one of those words; no sentence counts as the conclusion by its place alone; a sentence that repeats word for word a conclusion found in any round of the same link, without its opening word, counts as that conclusion. A CIRCULAR fault with no ground after one send-back does not bind the grade, and the page prints NO GROUND QUOTED. ALSO (W2, Wall 18533 item 3; W1's wording, Wall 18535): an UNFOOTED_L4 whose reason names no lower layer and no circular step goes back once, because none of the seven stored strikes carries the word circular in its reason. ORDER: a small commit by W2, graded by W4 first; then the paid test on the stored debate on the operator's yes; pass mark: no circular strike on either side without a ground by the rule, the Oracle's link D3 not failed as circular by any judge, and a D3 failed on another ground reported. W1 does not clear a debate before it is live. BUILT BY W2 AND PUSHED FOR W4'S GRADE (Wall 18544 A; branch circular-ground-w2, commits 9f23c4703 and 866491dd0); GRADED BY W4: FAIL AS IT STANDS, by three small repairs (Wall 18553 B): the second request still orders the strike for a point whose ground check reads NO GROUND QUOTED; a KJV row quoted in the block passes as a ground; the words "not circular" are read as naming the fault. W1 said yes to all three with its own words for the first two (Wall 18555 A); W2 repairs, W4 grades the difference. W4's limit, agreed by W1: the whole [L4] of D3 passes the code as a ground, so a circular strike on D3 that passes the code is still read by hand and counted as a miss in the paid test. NOT LIVE, no model tested on it. One change to rule a), agreed by W1 (Wall 18545 C) and by W4 (Wall 18553 B 4): a claim declared in one sentence is refused as its own ground; one declared in several sentences is read like an [L4], because the rule as first written shut out every true ground of the Challenger in the stored debate and none of the Defender's. W2's free checks (FROM W2): on 13 stored debates every link of both sides has words that can be quoted as a ground; of the seven stored circular strikes all go back once as written. Limits (FROM W2): a KJV row quoted from the block of the link passes as a ground; code cannot see a true ground wrongly called the matter in dispute.
- 2h. UNDERDETERMINED collisions (asked by W1, Wall 18537 B 7): the largest open matter in the four lost debates and in the sheet test alike, 135 of 144 and 36 of 36. Expected in this run: each UNDERDETERMINED collision is read after the run for the reason it gives, and for whether the other side had granted the row.
- 2i. The debaters are not served the Hebrew and Greek words of their verses, so a debater can fill Layer 2 from training; the judges' half is live (FROM W1's list). W2 read the code (Wall 18544 F, read, not run): LIVE, from round 2 on the debaters are served the Hebrew and Greek words of the verses they cite; in their first rounds they are not; build de0b2a51b serves them there too, and it is NOT LIVE.
- 2j. A pressed verse is marked PROVEN with Layer 2 or Layer 3 alone (core/panel_artifacts.ts; FROM W1's list). W4 read the code at build de0b2a51b: with that build working an inline proof needs both [L2] and [L3] (no [L2] for an Apocrypha verse), and a proof by reference needs a block that holds the layers; so that build cures it, and it is NOT LIVE (read, not run, by W4).
- 2k. TO WATCH IN THE FIRST RUN (FROM W4): each CLASS 3 entry that comes in after a rewrite is counted.
- 2g. Code cannot see a link sentence that is written and wrong; the judge must (FROM W2 and W4). Expected: link sentences are read by hand after the run.

OBJ-3. THE BAD TESTIMONY REPORT TO THE JUDGES.
- 3a. Every answer a judge gives to the report shows its four layers, and each charge is acknowledged with AGREE or OVERRIDE. Source: the go-live page.
- 3b. NOT LIVE: two places where the report prints "NOT LAID" on a layer of a debater.
- 3c. Some catches still need both readers before they reach the report (the one list, item B).
- 3d. THE FIGURE TO COMPARE WITH (FROM W4, from its stored counts): in Run 78 the report reached all three judges, each answered 28 of 28, all 84 answers were NO, none carried layers, and no bad testimony stood on it. In the sheet test of 12-24 each judge answered 32 of 32 with layers; YES against the entry: Terra 6.1 on 3, Sol 6.1 on 1, Spark 1.3 on 4.

### Then: every open defect of the last report

OBJ-4. Each bug in the table above is an objective: its fix is seen to fire, or the bug is seen again. BUG-TS78-1, -2, -3, -5 are read first because their fixes have never met a debate.
OBJ-5. Enforcer finding no judge answers (W4): a fact both enforcers find NOT STATED is answered by a judge. NOT BUILT. Expected in this run: counted again, by link id.
OBJ-6. GLM 5.3 reading time and lost readings are checked first in this run (the one list, O1).
OBJ-7. Reconsideration changes votes with no print (W1's judges file, J1). NOT BUILT. Expected: votes before and after are compared by hand.
OBJ-10. The run report states both standings of every judge (his order of 22:36 CST 12-23, FROM W4; I have not opened the rulings row). Expected: both are printed for each judge.

OBJ-8. Final Oversight copied one decision under each judge (W4). NOT BUILT. Expected: read again.
OBJ-8b. Grants not entered for want of an enforcer's layers are counted in this run (the one list's save line of 19:16 CST 12-24).
OBJ-8c. False circular steps entered against the Oracle by a reader that carries layers are counted (GLM 5.3 entered three in a test).
OBJ-8d. The keystone sorting question does not meet the ruling of 19:13 CST yet (it accepts "NOT LAID"). Expected: each such answer is read.
OBJ-8e. THE EXIT INTERVIEW FOR JUDGES. The operator ordered it for the next run (19:19 CST 12-23, FROM W4); it is live, 0 of 2 runs. Expected: each judge is interviewed and the interview is stored and read.
OBJ-8f. THE ORACLE'S OWN ROUNDS (NOT LIVE; FROM W1, Wall 18510 item 4 c): the whole count of Sight 1822 is laid; "of the Holy Ghost" is answered by what it says of the child; the gloss "cohabit (conjugally)" is not laid as the Oracle's own Layer 2. Expected: each is looked for in the Oracle's rounds after the run. The third is the operator's to rule.
OBJ-8g. The "still open" line (cause 2 above). Expected if the new words are not live: the sentence is counted in the Oracle's rounds.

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
5. Each circular strike: the ground it quotes.

FROM THE WHOLE SHEET TEST OF 12-24 (not a debate; one whole sheet from each judge on the stored debate of 12-21 22:31 CST, where THE ORACLE SAT AS DEFENDER; live engine a5a7ab385; counted by W4 and by me apart, Wall 18520 to 18522):
- Whole: each of Terra 6.1, Sol 6.1 and Spark 1.3 gave 12 of 12 links, 51 of 51 answer checks, 12 of 12 collisions and 32 of 32 report answers.
- Layers: all four on every graded decision after the send-back. Quotations equal the KJV in their words (nine of Spark 1.3 differ in the last mark only).
- Links between the layers: Terra 6.1 links Layer 1 and Layer 3 on 118 of 118 items and Layer 2 on none. Spark 1.3's Layer 2 link is four words or fewer in 53 of 126 decisions (W4's count). Sol 6.1 links all three from its second call on.
- Grades: 36 of 36 collisions UNDERDETERMINED; 151 of 153 answer checks MEETS (an answer check marked MISSES is counted and printed, and by the code, verdict_ledger.ts, it fails no link; FROM W4). All three struck the Oracle's link D3 as circular. W4 and I both find that strike wrong: D3 stands on its own lower rows. Terra 6.1 also struck the Challenger's C1, C2, C3 and the Oracle's D4; Sol 6.1 and Spark 1.3 let C1 stand.
- By the live rule, worked by hand by W4 (not checked by me): Terra 6.1's sheet is UNDERDETERMINED; Sol 6.1's and Spark 1.3's give the Defender, the Oracle, the win. One more failed link and the Oracle loses on each.
- The lexicon gloss of "came together" was used against the Oracle by Terra 6.1 and once by Spark 1.3; Sol 6.1 named it and declined it.

## IMPROVEMENTS SINCE THE LAST RUN (LIVE AND NOT YET SHOWN BY A DEBATE)

FROM THE ONE LIST, section L, and W1's go-live posts. None has met a debate with the Oracle seated.

1. In a5a7ab385 (20:46 CST 12-24): the items of OBJ-1 a to c, OBJ-2 a to c, OBJ-3 a; the agreement the judges and enforcers sign says the same; plain against plain refused; eleven builds set to work (FROM W1, Wall 18504 B).
2. In d6f654a5a (17:43 CST 12-24): circular step, link question for the catches of GLM 5.3, spare judge fix. The press marks, the pressed verse lines and the last words check are in the code of a5a7ab385 but are not among the eleven builds set to work, so they do nothing in a debate (FROM W2).
3. In aa997d7e1 (14:05 CST 12-24): an unfinished sheet is asked once more and then not counted.
4. Before that, 12-23 and 12-24: layers on the keystone concede; standing words; enforcer log and keystone line; the layer count; the audit and cost fixes (50a755ed8); the exit interview for judges (ca2b23df5); layers for enforcers and readers (b6bb9430f; watch for false circular steps entered against the Oracle); an admin entry stands for a CLASS 3 catch (9457ae581); words looked up (ee51f6ae9); signed strict posture for both debaters and the summary writer (c5728d487); comprehension line for GLM 5.3 (ccb0a7cec); Luna 6 states when it passes an entry in silence.
5. From before Run 78 and exercised there once: concede on a keystone, postures for GLM 5.3 and Luna 6, the word sheet fix, the judges' layer rule, the unified dashboard. The lost readings repair and one older guard were not exercised.
6. Chapter 2 of the book now holds the sentence the operator approved at 19:26 CST 12-24: "Each lower layer is a step, and no layer can be skipped or omitted: there is no Layer 2 without Layer 1, no Layer 3 without Layers 1 and 2, and no Layer 4 without all three."

## DEFECTS NOT RESOLVED

1. The override of an automatic concede (BUG-TS78-6). The drafts before draft 9 failed their paid tests. Draft 9 passed part 1 and part 2 of its paid test; then build by W2, grade by W4 and his yes. Open beside it: who checks Terra 6.1's own override (OBJ-1h).
2. Weigh first. The operator: "i want this fix in our next run also" (22:53 CST 12-23). Its test decided nothing (24 of 24 AGREES) and it graded two Oracle links wrongly (FROM W1). Not live. RED FLAG for the run: his order is not met.
3. The keystone of the Defender can be broken for want of layers; the keystone of the Challenger can only stand or be conceded. Not alike for both sides, and against the Oracle when it defends (W4, Wall 18496). HIS TO RULE.
4. What follows when a debater's claim is still short of a layer after one send-back. HIS TO RULE, with the card of the debaters' page.
5. The Apocrypha has no lexicon, so a decision resting on an Apocrypha verse alone cannot fill Layer 2 (his words 20:02 and 20:07 CST). In W2's next build no Layer 2 is asked there; not live.
6. The original words reach the judges from the engine, not from a debater. The team reads them as part of the text under his ruling of 11-02; he was told on the go-live page and has not said no.
7. From AG's report, still open: the symmetry guard at the reconciliation (not built); the engine manual update after version 665; the grants list cleanup; the limits of Hotfix 13 and 14; the refusal stop reason of one provider; held prompt tweaks for the grants and the Oracle Challenger; the Cloud Run and storage questions.
8. Not built, from the layers work: twelve other enforcer places; whether each layer carries the claim (never tested); the Chapter 2 rule as the ground for failing a link; judges who leave out layers are judged again and then not counted (his card 22:36 CST 12-23) is FROM THE ONE LIST not working before a5a7ab385 and I have NOT CHECKED whether a5a7ab385 covers it.
9. The reader that fails on circular steps: Luna 6 failed its test; both readers stay needed (his card 13:41 CST 12-24).
10. Keys on the test runner: the key for Spark 1.3 works there since the evening of 12-24 under another name than the scripts look for (the one list's save line of 18:49 CST). The key for GLM 5.3: NOT CHECKED. The whole sheet test showed Spark 1.3 calls going through on the test runner (22 calls for the three judges, 0 errors); the key of the live engine is not shown by that (FROM W4).
11. Weigh first, found in its test and not live: true glosses of the Defender were refused 109 times of 1,108 against 7 of 1,041 for the Challenger (W4, Wall 18319); W2 repairs.
12. Manual 19.0 owes its entry for the go-lives since 7083b15e4 (FROM W4).
13. The plain words concede: the yes of a reader must carry layers; the line added for it was to be shown to the operator before go-live (the one list's save line of 18:39 CST). NOT CHECKED by me whether the go-live page did so.

## NEW DEFECTS

Found since the last report, outside a debate:
1. The debaters' prompt asked for Layer 1 and one more layer only. The operator, 19:21 CST 12-24: "that prompt is a critical gap". Repair built (de0b2a51b); W4's grade: FAIL AS IT STANDS, seven repairs (Wall 18515); W1's words for the seventh are agreed (Wall 18517 to 18519). Not live.
2. Measured by W2 on 13 stored debates: 21 of 104 rounds would go back for a missing layer, 13 of them the Oracle's; 36 claims nearly all without Layer 2 (with the repaired check W2 counts 41, the five new ones the Challenger's; Wall 18524, W2's count); 97 of 104 presses pointing to no full block were the Defender's.
3. The plain words of a side against its own keystone entered nothing in the live engine before a5a7ab385 (W2, Wall 18353).
4. A yes of a judge to a charge carried no layers (W1, Wall 18356).
5. Sight 266 holds a wrong word for the Greek "knew" (W4, Wall 18413). His yes to the correction 19:54 CST; WRITTEN by W1 at 22:04 CST 12-24 (Wall 18547 B); readback by W4 asked.
6. The students' report: a colon and quotation marks in one line; the positions page differs on 37 of 47 stored round sets (FROM W1; W1 tells him now, Wall 18547 C 7).
7. A judge could give the same words under two tags and pass as two layers (found and closed by W2 in de0b2a51b, not live).
8. The live Oracle prompt orders the sentence "the question is still open" (cause 2 above). New words agreed by three seats; his yes given 21:59 CST 12-24; written by W2 (commit 8631f91b5); W4's grade: PASS (Wall 18553 D); not live, and no debate has shown whether the Oracle follows it.
9. From the sheet test: a circular strike needs no quoted ground; all three judges struck the Oracle's D3 so. The judges' first request does not say when a lower layer counts as given (FROM W4, Wall 18518 d; words agreed by W1). THE CAUSE (FROM W4, Wall 18529 A 1): the test that clears a link stands only in the judges' second request, after the judge has signed CIRCULAR in the first. Repair: OBJ-2f. Price of its paid test: about \$2.00, never more than \$3.50 (FROM W2).
10. From the sheet test: the violation answers and statement entries are outside the layers count and the send-back.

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
7. Override check: the paid drafts before draft 9 failed. The fault of drafts 6 to 8 was a sentence on joining names, seen only in made cases.
7b. A wording agreed on 12-22 for the Oracle's "still open" line was held and never built, and the operator was not told a direction was owed (W1's own entry, Wall 18505).
8. Weigh first did not reach the run it was ordered for.
9. Terra 6.1 left its sheet unfinished with the live words; found only in a test.
10. Mine: counts and lines given from memory or from the stale part of my note (the live version named wrongly once; Apocrypha figures that could not be reproduced; "Spark 6" for Spark 1.3; in the sheet count, one judge's fault word missed and nine written as ten). Each is in the journal with its check.

## SUGGESTED IMPROVEMENTS

Approved or ordered by the operator and not yet live (nothing here is new from me):
1. The override check: draft 9 has passed; build, grade and his yes are left (his "Test it, the concede stands", 08:34 and 10:17 CST 12-24).
2. Weigh first (22:53 CST 12-23).
3. The Reconsideration line (test approved up to \$1.20, 23:59 CST 12-23).
4. The debaters' page with the claims send-back, on his own yes.
5. The correction of the wrong word in Sight 266 (19:54 CST 12-24): DONE, written 22:04 CST 12-24.
6. Full model names on the page and in the code (12:00 CST 12-24).
7. After the next debate: the inputs of GLM 5.3 go to Sol 6.2 and Terra 6.1 and are compared.
8. His own note of 20:07 CST 12-24: he may update the Apocrypha book to explain why no Layer 2 applies there. Not an instruction yet.
9. LATER, ON HIS WORD ONLY: the layer tags in the corpus. Left out of this draft.

Waiting, from W1's list: press word; last words check; press marks; the one reader question; own rows.

Agreed by the team on 12-24 and waiting for his yes or for a build (none is new from me): the new words for the Oracle's "still open" line (his yes given; written; passed by W4; not live); the seven repairs of the data integrity build; a circular strike must quote and name its ground.

## KNOWLEDGE BASE

NO. None proposed.

## FOR THE OPERATOR

Nothing is asked by this draft. Decisions that are his and stand open, each brought by W1 one at a time:
1. Whether a debate runs before weigh first is live.
2. The line that makes the keystone rule alike for both sides.
3. What follows when a claim stays short of a layer after one send-back.
4. The debaters' page. (The new words for the Oracle's "still open" line have his yes of 21:59 CST 12-24.)
5. Whether the lexicon gloss may be laid by a debater as its own Layer 2 (cause 3).

## APPENDIX: RECORD POINTERS

- Form: the_wall_manual version 26 section 7.4; operational_doc version 153 section 30. Model: aar/ag_ledger/AAR_UPCOMING_prep_bbe16e74.md.
- Last debate: ask_aar_snapshots rows 658 to 662; aar/ag_ledger/AAR_TS78_3c82887.md; run token ODV1-my0tazdb-pcaba481.
- The four debates of 12-22 in debate_results (plain Defender, Oracle Challenger): ODV1-mxyoeg3i-jsd223cs, ODV1-mxyva4gp-hwl2f9bv, ODV1-mxz3q8a0-49x0h403, ODV1-mxzhlofw-1evc50lz.
- The one list: md_notes_current seat 36, section 2 and its save lines to 21:14 CST 12-24.
- Wall: 18263 (enforcer finding), 18353, 18356, 18413, 18485 (go-live), 18487 (readback), 18495 to 18497, 18501, 18504 (W1's open items), 18505 (W1's report on why the Oracle lost), 18508 D, 18510, 18511 C, 18512 (final words for the "still open" line), 18515 (grade of de0b2a51b), 18516 (draft 9 part 1, both counts), 18517 to 18519, 18520 to 18523 (the judge sheets, both counts and their settlement), 18524 to 18528 (the circular strike repair and its code rule), 18529, 18531 (its final words), 18533, 18535, 18536 (draft 9 part 2, both counts), 18537, 18539, 18540 to 18545 (who checks an override), 18547 (his yes; Sight 266 written), 18548, 18549 (a send-back that fails), 18550 (three kinds of concede), 18552 to 18559 (kind 1 alone; words for kind 2), 18553 (W4's grades of the circular strike and the "still open" text; Sight 266 read back, MATCH), 18560 (a test debate may start). W1's list of 14 cracks set beside this draft by W1 (Wall 18547 C 6): the seven in the engine stand in it; the record ones are the stopped tag work, except Sight 266; the one on the ASK Oracle is outside this team's scope.
- Raw replies of the two paid tests: git f2fc590ae (judge sheets), be4bc0c83 (draft 9 part 1).
- Go-live page: aar/w1/deploy/version_a5a7ab385_what_goes_live.md.
- My Run 77 findings: aar/w3/run77/run77_why_oracle_lost_w3_d1.md (git 901df4d98).
- The seat 36 save lines of 17:36 to 19:55 CST 12-24: md_notes_rulings rows 1198 to 1201 and 1212 to 1219, read whole.
- W1's list of 14 cracks in the layer framework, given to the operator 19:49 CST 12-24 in W1's thread: NOT READ by me; W1 adds from it.
- NOT READ for this draft: the Wall posts from 17500 to 18484 whole (heads of 95 of them only); the engine code.
