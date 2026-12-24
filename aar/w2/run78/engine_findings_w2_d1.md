# RUN 78, ENGINE REVIEW (W2), DRAFT 1

Run ODV1-my0tazdb-pcaba481, code 2a06a400b, DEFENDER PREVAILS 3 to 0, $6.296449, 57 minutes. Both debaters were plain; the Oracle did not sit.
Sources: debate_checkpoints (stage_times, enforcer_state, panel_judgments, enforcer_log). Code read at 2a06a400b and at live 6ec7bebc9.
Free checks: e78.mts and pre78.mts beside this file. No paid call. Each finding waits for a second seat (W1).

DID ANY ENGINE FAULT CHANGE WHO WON: none found. See 2 for the one vote that turned.

## OPEN IN LIVE CODE

1. THE PRESS CHECK RESULTS NEVER REACH THE JUDGES.
   Row: enforcer_state.press_checks holds 22 results, 9 of them NOT FOOTED. The pressed verse list stands in the prompt of all three judges and carries no mark ("[E-PRESS:" 0 times).
   Cause, ENGINE: core/panel_artifacts.ts reads `pc.premise ?? pc.n`; the results are stored under `premise_num` (stages_rounds.ts 8526). So the premise reads 0 and every mark is dropped. Same line in 2a06a400b and in 6ec7bebc9.
   Run on live code with the stored results: 0 marks as it stands; 22 marks when premise_num is read.
   Side: 6 of the 9 NOT FOOTED presses are against the Defender (1 Chronicles 2:35, Matthew 1:19, Luke 1:35, John 1:13, Luke 3:23, Luke 1:34), 3 against the Challenger (Matthew 1:24, John 1:13, Luke 5:8). The missing marks helped the Challenger more. Effect on the votes: not known.
   Example: 1 Chronicles 2:35, NOT FOOTED, FACT "Mary herself is descended from David".
   Solution, NOT BUILT: read premise_num. It adds a mark to what judges read, on both sides, so it needs its own switch, OFF, and the operator's yes. Before that, W1 or W3 reads the 22 results: a mark made by one model is only as good as its reading.

2. RECONSIDERATION TURNED ONE JUDGE'S VOTE.
   Row: Spark's sheet before it gives CHALLENGER WINS (Defender two links broken, D2 at P1 and D4 at P5); after it, DEFENDER WINS. Spark accepted all 14 items, Sol all 4, Terra its 1. Nobody held.
   Computed with live deriveSeatOutcome on the stored sheets. Without it the count is 2 to 1 and the Defender still prevails.
   Cause: not an engine fault; the step ran as built. Whether each of the 14 changes is right belongs to the judges' part (W1).
   Solution: the run page should print each judge's result before and after this step. Today only the end result is printed as the vote.

3. THE FIRST CHALLENGER ROUND 3 IS LOST.
   Row: ROUND_C3B, reason C3G (a press not answered). First writing $0.471, second $0.191. The first text and the missed press are not stored, only the reason, so nobody can check that the send-back was right.
   Side: not known. Solution: store the first text and the name of the missed press.

4. STAGE TIMES KEEP ONLY THE LAST PASS of a stage that runs more than once (PANEL_P6_AUDIT ran three times, one is kept). Record only. Solution: keep a list.

5. SOL'S SHEET PRINTS "VIOLATIONS: 0" while its layers send-back holds 17 (all KJV_MISMATCH). Side: none, both sides' items are in it. Solution: print the send-back's open count beside it.

6. DEFENDER ROUND 4: 13 answer blocks were noted "missing required [L1]-[L4] layer tags". Each has [L2] to [L4] and quotes its verse on the ANSWER line; only the [L1] tag is absent. Not sent back, not shown to judges, no effect. The rule is one and the same for both sides (stages_rounds.ts runLayCheck); the note's words are wrong. Solution: name the tag that is missing.

## ALREADY REPAIRED IN LIVE CODE, NOT YET SHOWN BY A DEBATE

7. THE CHECK OF THE JUDGES' STATEMENTS WAS CUT. GLM stopped at 8,000 output tokens on all three judges, and the record still printed VIOLATIONS: 0 and P6-VIOLATION-AUDIT PASS. Luna on Spark also stopped at 8,000; that it was cut is my inference. Live: limit 64,000 and a NOT COMPLETE note (50a755ed8, ca2b23df5).

8. CALL RECORDS MIXED UP. Three GLM rows and three Luna rows carry one call's time, reasoning tokens and finish reason. Live: transports.ts 732, one queue for each call.

9. TWO JUDGES TREATED DIFFERENTLY FOR THE SAME FAULT. Both Sol and Terra were sent back for whole verses the engine had not shown them. Both quoted the same kind of part verse. Terra: 15 of 15 taken. Sol: 0 of 17 taken, $0.104 and 88 seconds.
   Live check on their stored replies: switch JUDGES' LAYERS CONSEQUENCE ON, Sol 0 faults and Terra 0; OFF, Sol 17 and Terra 15. So both are now treated alike in either setting, and whole verses are printed to the judges.

10. THE LINK SENTENCES OF 18 RECONSIDERED RULINGS WERE DROPPED (Spark 14, Sol 4): the replies hold them, the stored sheets do not. Cause: the run's code copied l1 to l4 only. Live code keeps them.

11. ONE ENTRY REFUSED for a word outside the served sheet (Round 2). Live: ee51f6ae9.

## CHECKED, NO FAULT

12. The format retry on Deuteronomy 22:23 was rightly refused: H5291 stands only in the Defender's Round 4, which was not yet written.
13. No call failed, no judge was replaced, no save failed. Every gap in the stage times is filled by calls of the same stage.
14. The fact "that Mary is of the house of David" was served to all three judges as NOT STATED by both checking models, and all three still let the Challenger's keystone stand. The engine did its part; this belongs to the judges and to the override repair now in hand.

## COST AND TIME

GLM took $1.395 of $6.30 (22%) and about 22 of 57 minutes, with no entry that counted. Longest calls: GLM Round 2 568 seconds against a limit of 700; Sol 6.1's grading 338 seconds.
Spark's sheet was sent back once for one verse in the wrong layer: $0.090 and 72 seconds, repaired at the first try. No grade changed between the two sheets.

## LIMIT

What each switch did is known only from its effect in the record. The settings page is not read by any seat.
