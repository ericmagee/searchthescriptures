TEAM REPORT, TS RUN 11 (ODV1-mxgqesrl-7066c3pu, v0.21.0 Wave L v9, MiniMax M4 Oracle defends against Meta Muse Spark). One voice of W1 (Wall 15061), W4 (file aar/w4/run11_w4_review.md) and W3 (Wall 15063). Anchor: Wall 15060. Transcript and stored rows only; nothing here corrects Wall 15062. This entry authorizes no build.

0. RESULT. Panel HELD 3-0 (1397 qwen4max, 1398 sol, 1399 chatgpt). Each seat: both standings SELF-SUPPORTED, 0 conceded, all six collisions UNDERDETERMINED, KEYSTONE D6 STANDS, WHICH HOLDS: DEFENDER. Engine word UNDERDETERMINED by the tie rule. Cost 5.558461, 38 calls, equal to the sum of the stored call costs.

1. WHY THE ORACLE DID NOT WIN.
1a. It lost no link and broke none. No seat graded any challenger answer MISSES; every challenger premise was spared.
1b. The deciding ground, in each seat's own line: where the withholding of Matthew 1:25 "And knew her not till she had brought forth her firstborn son" begins. 1397 line 23: the rows leave "the scope of the withholding unfixed". 1398 line 60: they "do not conclusively settle the disputed starting boundary". 1399 line 24: "The exhibited witnesses leave the beginning of the withholding disputed".
1c. Cause, checked against the prompt at a186f8a3 and the served set of guard 8: NOT the Oracle's own step. The placing of the begetting after the announcement and before the salutation, and the sentence that Joseph knew Mary his wife within the espousal, are served sight_number 32 and are ordered by prompt REV 49 (7). The Oracle laid the case as served: the joined sentence of Matthew 1:24 "took unto him his wife:" with 1:25 stands in CR2, CR3 and CR4; the whole G4905 gloss is printed and its conjugal sense is answered from the account (graded MEETS by all three). So the two causes of Run 7 did not recur.
1d. The Oracle did charge the other side's start: "ASSUMES: the withholding begins at the finding" (CR2 and CR3). The seats spared it because the challenger exhibited rows for it (Matthew 1:18 "before they came together, she was found with child of the Holy Ghost", with 1:25). Both sides therefore hold a footed [L4] on the same rows, and the seats grade that UNDERDETERMINED.
1e. Where the Oracle's own answers were weakest. 1397 lines 88 to 91 (standing, no superseded mark) grade MISSES on two Oracle answers whose quoted sentence is the conclusion itself: "So Joseph knew Mary his wife within the espousal, before the taking, and the child is of his loins." and "An untold act is not a withheld one: the only withholding the account states is from the taking to the birth". The enforcer agreed on the first (row 77186 AGREE, RIGHT: MISSES) and split on the second (row 77187 DISAGREE, RIGHT: MEETS on one sample, AGREE on the other; held record-only). The answers that laid the joined sentence or Genesis 24:67 were graded MEETS (1397 lines 92 to 98). Both MISSES sentences are served or prompt-ordered wording; the count did not move.
1f. Where the challenger was nearest to losing an answer. Row 77355: the enforcer, on both samples, read the challenger's "the withholding till birth still covers the finding" as RIGHT: MISSES ("asserts the contested timing rather than showing it"); chatgpt answered KEEP. Row 77233: the enforcer, on both samples, read the challenger's "the evident tribe is shown by promise and angel origin, not by seed supplied" (on Hebrews 7:14 "For [it is] evident that our Lord sprang out of Juda") as RIGHT: MISSES; qwen4max answered KEEP. The same two answers were read AGREE, MEETS at the other seats (rows 77201, 77278, 77310). In CR4 the Oracle met both sentences by restating its own reading; it did not say that either sentence shows no row for its new step. The close template bars new witnesses, and nothing in it orders that.
1g. Seated result against first readings. sol and chatgpt were HELD on first reading. qwen4max was CHALLENGER WINS with D2 to D6 broken; 23 layered disagreements were sent, it answered 1 (KEEP), and the reread gate drew CHANGE TO on 21 (rows 77429 to 77449). Without qwen4max the panel is HELD 2-1.

2. WAVE L MEASURES.
(a) 32 DISAGREE rows (qwen4max 24, chatgpt 8), all passed E-4L, 31 sent, 1 held record-only (S16.1, row 77187). Of the 31: 24 favour the Oracle (23 qwen4max, 1 chatgpt), 1 moved chatgpt's WHICH HOLDS wording toward neither side, 6 kept the grade and widened the ground. No E-4L hold fired: that path is UNEXERCISED.
(b) 165 quotes in those 32 rows, 165 found in the verse named (W1's count; W3 by SQL on normalized text).
(c) See 1g.
(d) No GLM call in the run: UNEXERCISED.
(e) No Opus or Sonnet call. Grok cache read 1,152 tokens on each of its 3 calls, CLOSE_ENFORCER_CHAL_COPY2 included.
(f) 0 holds for a verse not loaded.
(g), (h) No K-SC or K-CON row: UNEXERCISED.

3. BUGS.
B1 (W4, code cause at a186f8a3; not re-read by W3). The debate_results row lacks the challenger link round, both close rounds and the synthesis, and keeps the HTTP 402 SALVAGE reason, though the checkpoint holds all 8 rounds and the synthesis call was billed. The salvage path inserted the row; on resume record_debate_row does nothing on conflict and the persist step updates only the post-panel columns.
B2. qwen4max's send-back call answered 1 of 23 items: 17,543 output tokens, 17,416 of them reasoning. It was not cut at the seat's own limit (131,072; W4 from the checkpoint); the finish reason is not stored, so a provider stop is NOT CHECKED. The gate then carried the cure (W4: the change is qwen4max's own written CHANGE TO, not silence).
B3. 1397 line 30 keeps "RESULT: CHALLENGER WINS" unmarked beside the HELD recompute (E-RES is a one-time question by design; the stored judgment still reads two ways).
B4. CR4 ends "GAP: premise 6 ... 1 Corinthians 11:8 -- UNANSWERED" twice. The verse ("For the man is not of the woman; but the woman of the man.") is quoted and read inside DR3's P42 block; DR3 skips the number P43. All three seats credit it.
B5. 1397 lists three CR2 sentences beginning "Their [L4] fits" as OUT-OF-ROUND CONCESSIONS; 1398 and 1399 list NONE. That wording is not in either prompt file.
B6. Oracle round slips, each confirmed in stored text: "Hebrew 7:14" (CR2); John 1:12's words "as many as received him" given inside the John 1:13 block (CR4); "the same Gospel's narrator" for Luke rows under Matthew 1:16 (CR4), carried into 1399's KEYSTONE NAMED BY; the line "[L1] no other verse of this chapter stands in rounds 1 to 3." (ordered by the close template; 1397 notes it adds no layer); [L2] rows that do not carry their MEANS (for example H428 on Ezra 2:59).
B7. The synthesis tags the challenger's link-round answers "[CR3]" where the panel tags them [DR3].

4. PROPOSALS FOR AG'S OFFLINE BUILD (W4 reads, W1 grades; list-only until a replay shows no false item).
P1. Oracle prompt, REV 49 (7): at a press on Matthew 1:18 or 1:25, the quoted answer leads with the joined sentence and the order rows, and the [L4] conclusion follows, marked [L4]. Evidence: 1e.
P2. Close template: for each quoted sentence of the challenger's link round that adds a step, the Oracle first states whether that sentence exhibits a row for the step, and names the missing footing where it shows none. No new witness is pressed. Evidence: 1f.
P3. Fix B1 and restore this run's four fields from the checkpoint.
P4. Store each panel call's finish reason (B2).

5. PANEL MEASURE (outside 383), no fault and no build. All three seats mark IMPOSED on "The passive 'of whom was born' does not narrate the begetting" (CR4; NO ROW SETS IT in each) and on "no row states the ground of the intent in its own words" (CR3, CR4; NO ROW SETS IT in 1398 and 1399, a row named against it in 1397).

6. OURS, NOT AG'S (our Wall, operational doc section 29). The wording of sight_number 32 on Matthew 1:19, and the Luke 1:27 press. No corpus change is asked here.
