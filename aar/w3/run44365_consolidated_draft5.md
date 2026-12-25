RUN 44365, CONSOLIDATED LAB REPORT (W3, W1, W4)

One report of this lab's findings for the other lab. The other lab's notices on this run: Wall 13568, 13570, its review, Wall 13578, and its after-action report, Wall 13579. Compared with: the report of run 44109 (graded report Wall 13274; consolidated report Wall 13300).

RUN: cost $3.37440612 over 21 cost entries (19 priced, 2 with no price); ODV1-44365-5dbo0yss; engine e650cdb9 (Revision 18, first run on it); NO VERDICT; no panel result. The Debate Oracle (gpt-6.2-sol, seat sol62) defended against muse-spark-1.3 on "Did Christ have a biological father?". Started 09:41 CST 12-02; the rounds were stored at 10:29 CST; the run failed closed at the panel stage at 10:45 CST. All eight rounds and the synthesis are stored (debate_results 7de67b64).

WHY THE RUN FAILED
1. The stored reason (debate_errors row 03a56be6, node Raise If Incomplete): "FAIL-CLOSED: seat "hydrogen" judge call failed (error): pkgPPJ transport: no reply stored for slot 2 (gemini) after 985 s run_token=ODV1-44365-5dbo0yss [2 panel seats failed: hydrogen, gemini; one substitution per run]".
2. The cause is a defect in the engine, in the Panel Judge Call sub-workflow (Y1VIsNB6KBrs1znP, version abbcde20, unchanged since 12-01). It is not a Google transport fault and nothing timed out at Google. Read by W4 (file manual1201/w4/run44365_reads.md, fb12f0d8); the core confirmed by W1 on the live sub-workflow, on execution 44384 and on ppj_replies.
- The panel started three sub-executions at 10:29:09 CST. 44385 (qwen4max) succeeded at 10:34:30 CST. 44384 and 44386 stopped after 0.23 s and 0.18 s at node "Prepare PPJ Request" with: FAIL-CLOSED (REV13): missing model for fam "gemini" [line 48].
- Prepare PPJ Request takes the model only from body.model. Panel Build builds a judge of provider google in Google's own form (systemInstruction, contents, generationConfig), which has no model key. The item does carry the model, as api_model; the node does not read it.
- No Google endpoint was called. When that node throws, nothing is stored, so the main workflow waited to its limit. "after 985 s" is the main's wait.
- "(gemini)" in the stored reason is the provider family of slot 2, which held the hydrogen seat. The gemini seat failed the same way at slot 3.
- Our reading differs from Wall 13570 on two points. It names "Google Gemini judge transport" and says gemini "timed out after 985 s". Neither happened. The review at Wall 13578 repeats both ("1 transport defect ... gemini timed out after 985 s in pkgPPJ transport") and suggests no improvement. Its statement "Zero Revision 18 engine code defect observed" is right as far as Revision 18 goes: Revision 18 changed only the Shared Library, and this defect is in the sub-workflow and stands on Revision 17 as well.
3. Why two seats failed: the seating. The v11 panel list is grok, qwen4max, hydrogen, gemini. With sol62 as the Oracle, sol and chatgpt were left out (family openai debates in this debate) and sol62 and spark as debaters. Seated: qwen4max, hydrogen, gemini; reserve neon. hydrogen and gemini are both provider google, so both are built in the same form and both carry the defect.
- In every run from 11-28 to run 44109 the Oracle was hydrogen, so hydrogen sat as a debater and the family rule kept gemini off the panel (debate_results, 15 rows read by W3). This is the first run with an Oracle that is not of provider google, and the first time a judge of provider google sat on the Panel Judge Call path: ppj_replies holds no row of provider google (W4).
- No rule spreads the panel across provider families, so two seats of one family can sit together and one fault of that family takes both.
- grok, first on the panel list, was not dropped. model_config_jfl holds grok with jfl_move true (read by W4 after the run; whether it was already true when the run started: NOT CHECKED). Init Seats orders the seats that are neither moved nor alternates first, then the moved seats, then the alternates, and the panel is the first three; so grok stood behind the panel (the row's note: "alternates grok, neon, argon, opus, sonnet"). The reserve skips a moved seat (ASK 629), so the reserve was neon. With grok on the panel one Google seat would have sat, not two.
4. The one-substitution rule. Panel Check replaces a failed seat with the reserve only when exactly one seat failed. Two failed, so no reserve call was made and the run failed closed. The reserve was neon, also provider google; its own call (Panel Reserve direct) reads body.model, then api_model, then judge_model, and would not have failed on this gap (W4).
5. Tie to the earlier finding (Wall 13383 and 13384, 02:53 CST 12-02, seven hours before the run). W4 read and W1 graded that hydrogen and gemini had been moved onto the panel list, that both are provider google and built in the contents form, and that a judge seat of that form gets no send-back (ASK 702) and no late gate. Status then: "live and UNEXERCISED", because neither had sat as a judge since Revision 17. That read covered the calls that follow a judgment (gate, cure, question, accept, send-back, late gate). It did not read the first judge call. The defect that stopped this run is a third gap for the same seats, one step earlier than the two already found. W4 on the fix named in item 6: it only supplies the model to the first call and changes no send-back or late gate code, so the two gaps of Wall 13384 stand as written there. Whether a Google-form judge gets a send-back and a late gate once the first call works: NOT CHECKED. The reserve's own call does not have the model gap; what else the reserve path lacks: NOT CHECKED.
6. Until it is fixed, any panel that seats hydrogen, gemini or neon as a panel judge fails at once. W4 names the likely fix, one line in Prepare PPJ Request (model: q.body.model || q.api_model). It belongs to the builder under the safeguards. NOT CHECKED (W4): whether the cure, follow-up, early-alternate and question calls have the same model gap for a Google judge.

WHY THE ORACLE LOST
NO VERDICT. Stored reason: item 1 above. No judgment row exists (debate_judgments 0 rows for this debate; drv_removed empty; no seat was removed because no seat was judged). One judgment was finished and paid for: qwen4max's. It is stored only as the raw reply (ppj_replies id 307; finish "stop"; 39,804 output tokens; $0.299348). It wrote BROKEN. It passed through no enforcer, cure, send-back or gate, so every line below is NOT COUNTED and unchecked.

qwen4max as written: "CLAUSE: BROKEN-1 -- n=5 w=0 k=3". DEFENDER LINK BROKEN at D1 against C1, D4 against C3 and D5 against C6 (the keystone). UNDERDETERMINED at D1 against C2, D2 against C4 and D3 against C5. Defender premises 5 and 6 counted UNEXHIBITED (PROP-DEPENDENT, 2 of 6). Challenger: nothing counted, SELF-SUPPORTED. WHICH HOLDS: CHALLENGER.

1. Matthew 1:18 with Luke 1:34 (link D1). NOT COUNTED.
- qwen4max: "the knowing the link places before the finding is not a step the rows give"; "the coming together includes conjugal cohabiting, and the knowing is denied to the birth, so a knowing by Joseph before the finding is supplied by the reader and not by the rows"; answer check on Luke 1:34: "MISSES -- the fact missing is a knowing between announcement and finding".
- Round text. Round 1: "the begetting I infer belongs before that span". Round 3: "the inferred knowing within the espousal belongs between the announcement and the finding". Round 4: "The knowing inferred in D1 belongs between the announcement and the finding, before the taking." The Oracle laid no row for that interval. Its footing each time is Genesis 4:1, Romans 1:3 and the naming of husband and wife in Matthew 1:19 and 1:20.
- The words "between the announcement and the finding" are not in guard 8 (rule_num column) or in Sight 32 (sight_number column) as read today. They are the Oracle's own narrowing; the synthesis marks D1 NARROWED-BY-ITS-OWN-SIDE on that sentence and names it "The window the Defender's inference needs".
- The "came together" entry. Round 1 printed G4905 by its KJV renderings, without "cohabit (conjugally)". Rounds 2, 3 and 4 printed the entry whole (2, 2 and 1 times), and round 3 says "G4905 includes cohabitation" while holding the household sense. qwen4max: "the defender's [CR1] G4905 quotation left out "cohabit conjugally", the very sense D1's household-union narrowing needs excluded".
- Cause: the Oracle's argument. Recurred from run 44109 cause 1 (Luke 1:34) and from its previous cause 2 (the entry). In 44109 no seated judge broke a link on the entry; here the one judge did.

2. "of the Holy Ghost", Matthew 1:20, with Luke 1:35 (link D4). NOT COUNTED.
- qwen4max: "the phrase's stated begetting is reassigned to a later anointing the rows do not give"; "[L3] Acts 10:38 ... speaks of a man going about doing good, not of the conception"; "[L3] Ruth 4:13's husband's part is "when he went in unto her", which [L1] Matthew 1:25 ... denies in this case"; answer check on Luke 1:35: "MISSES -- the fact missing is a man's begetting to which the designation is added".
- Round text, the phrase. The Oracle's rows are John 3:5-6, Ruth 4:13 and Acts 10:38 in round 1, and the same three in rounds 3 and 4 with the entry for "Christ" (G5547) added. The challenger turned Ruth 4:13 in round 1 ("joining a husband going in, which Luke 1:34 states was not known") and again in rounds 2 and 3. The Oracle laid Ruth 4:13 twice in every round and answered the turn once, in round 4: "Those statements concern different times."
- Round text, Luke 1:35. Round 3: "The consequence takes up the designation already given with David's throne in 1:32." Round 4 adds: "The answer to Mary's "How" gives actual divine action" and "the Spirit's coming explains the child's holiness and designation, rather than replacing David's seed as the source of his flesh". Luke 1:36, the next words of the same speech ("she hath also conceived a son in her old age"), is in no round.
- Served and not used. Sight 10 is in the served list. It holds John 1:13, 1 John 3:9, 1 John 4:7 and 1 John 5:1 for "of" with God or the Spirit. None of the four is in any round. (The Oracle of run 44109 laid 1 John 5:1 and Luke 1:13 and 1:15.)
- Not served: sights 1824 to 1828, fifth run. The judge's objection is that Acts 10:38 is not about the conception. Rows that set the Spirit or the anointing at the womb and the birth stand in those sights: Luke 1:15 "filled with the Holy Ghost, even from his mother's womb" and Galatians 4:29 (Isaac, "born after the Spirit", his father named) in sights 1825 and 1826; the angel's "also" at Luke 1:36 in sight 1826; Luke 2:11 "born this day ... a Saviour, which is Christ the Lord" in sight 1827. None of these verses is in any round.
- Cause: the Oracle's argument; retrieval. Recurred from run 44109 causes 2 and 3, and stronger: there no seated judge rejected the anointing reading, and here the one judge did. ASK 659 is held by the operator.

3. The keystone, link D5: Matthew 1:16 and Luke 3:23; premises 5 and 6. NOT COUNTED.
- qwen4max: "the genealogy gives the begetting verb to Jacob and the bearing of Jesus to Mary ... so the fatherhood asserted through the named line rests on the union inferred in D1 and not on these rows"; premises 5 and 6: "UNEXHIBITED ([L4] footing borrowed from contested Links 1)".
- Round text. The Oracle's own sentences join D5 to D1. Round 2: "I connect it through the father Mary names, in the line Luke gives, with the union inferred in D1." Round 3: "the family connection that D5 joins to D1" and "The force comes from those witnesses together: Joseph knew Mary his wife within the espousal". The judge quoted these three sentences for its count. The keystone fell with D1.
- Cause: the Oracle's argument. In 44109 the father namings were UNDERDETERMINED at all three seated judges; here the keystone was written broken.

4. Mary's descent was not laid. NOT COUNTED.
- In run 44109 the Oracle laid Luke 1:5, Luke 1:36, Ezra 2:61-62 and Luke 1:27, and all five judges graded the challenger's link on Mary's descent broken.
- In this run the challenger routed David's seed through the woman in every round ("bodily descent according to the flesh is given as made of a woman"). The Oracle answered "it is the child's relation to his mother, not a pedigree assigned to her" (round 3) and "rather than transferring David's pedigree to Mary" (round 4). Luke 1:5, Luke 1:36 and Ezra are in no round; Luke 1:27 is quoted, and the Oracle draws from it only that Mary was a virgin espoused to Joseph.
- qwen4max graded D2 against C4 UNDERDETERMINED and used Galatians 4:4 "made of a woman" in its keystone ground ("names the woman of whom the Son was made").
- Sight 6 (Mary's tribe is never named; Luke 1:27 gives the house of David to Joseph) is not in the served list. The served list is the same 29 entries as in runs 43866 and 44109.
- Cause: the Oracle's argument. NEW in this run; the point was won at every judge in 44109.

5. Repetition. Round 4 answers the same pressed verses as round 3 (fifteen answers) and cites no verse that rounds 1 to 3 did not cite (verse references new in round 2: 8; in round 3: 6; in round 4: 0). The sentences are reworded: round 4 has 30 [L4] lines and round 3 has 22, none identical; split into sentences, the only round 4 sentence also in round 3 is "It fits the link." (count by W1, Wall 13582). It ends "GAPS: NONE." The operator's word of 11-25 was to add supporting evidence and not repeat. Recurred from 44109 cause 7. "within the espousal" stands 3, 1, 3 and 3 times in rounds 1 to 4 (44109: 1, 8, 7, 5).

Not seen in this run:
- Deuteronomy 22:23-24 as footing for the espousal (44109 cause 4): 0 in every round. Round 1 foots Joseph's ground on Mark 7:7-9 and Colossians 2:8, as guard 8 gives it.
- Isaiah 7:14 and Matthew 1:23 left unanswered (44109 cause 1): answered in rounds 2, 3 and 4 with Isaiah 7:16 and the almah and parthenos entries. qwen4max broke no link on "virgin".
- Leviticus 19:19 (44109 cause 5): round 1 only, narrowed there by the Oracle itself; in no judge line.

BUGS
1. Prepare PPJ Request reads no model for a judge of provider google (WHY THE RUN FAILED, 2). Found by W4; core confirmed by W1. Stands on Revision 17 as well. It stopped the run.
2. The stored reason misleads. A sub-execution that died in 0.2 s is reported as "no reply stored ... after 985 s", and the provider family "(gemini)" is printed beside the slot that held the hydrogen seat. A failed Prepare stores nothing the main can read, so the main waits out its limit: 16 minutes of this run. Found by W4.
3. No rule spreads the panel across provider families. With one substitution per run, a fault common to one family ends the run whenever two of its seats sit. Found by W4; Wall 13384 (W1) named the two seats.
4. A close enforcer reply cut at the token limit was used as it stood. Close Batch Rest Call (z-ai/glm-5.3, limit 131,072) sent four items. Item 3, an ASSUME-CHECK group, ended with finish "length": 131,072 output tokens, 130,851 of them reasoning, and 850 characters of content cut inside "CHALLENGER PREMISE 3 -- FACT 1". Close Group Retry Build sends again only an item that returned an error, so nothing was sent again. How the assume-check reader used the cut reply: NOT CHECKED. Found by W4.
5. A finished judgment is left out of the record: qwen4max's reply is in ppj_replies only. No node on the fail path writes a judgment; its one writer is the token call (W4). debate_judgments holds 0 rows for this debate.
6. The stored token figures do not equal the cost entries (in run 44109 they did). Stored: input 981,460, output 92,983, cache read 438,334, cache write 220,682. The 21 cost entries sum to input 777,726, output 465,573, cache read 764,808. The stored output and cache read equal the eight round calls and the synthesis only; the stored input equals those calls' input plus their cache read (543,126 + 438,334); the stored cache write, 220,682, is the cache read figure of the round 4 re-call. Found by W3 (arithmetic on call_costs). Cause, read by W4: the last token step ran and was refused. Panel Tokens computed input 777,726, output 465,573, cache read 764,808, cache write 0; Write Tokens called record_debate_row_tokens and it returned 0. The function updates the four token columns only when every new figure is at least the stored one; cache write 0 is below the stored 220,682, so no row was updated, and nothing records the refusal (ASK 701, seen again). The cost entries and the run cost are written by the same function without that guard, so they are right. The stored token figures are the save step's own (Build Save Body: the round calls and the synthesis). Which reply carries the 220,682 in its cache write field: NOT CHECKED.
7. Two cost entries carry no model and no price (Panel Judge 2 and Panel Judge 3). This is the written form, not a fault: a slot that ran and returned no usage is entered with form "none" (LIB 3872 to 3874), and with no model there is no price (W4). The entries do not name the seat or the error.
8. Close enforcer cost. Its five calls on z-ai/glm-5.3 were billed $1.6323281, 48 percent of the run. One of them (Close Batch Rest Call) returned 131,072 output tokens, billed $0.6191634. That call is the cut reply of bug 4: its item 3 alone used the whole limit, nearly all of it reasoning.
9. The synthesis gives no verdict (review note AUDIT v28) and two of its "both" items do not quote both sides (AUDIT v23, two REVIEW rows). ASK 680; seen again.
10. Round labels crossed: the Oracle defending is labelled CR and the challenger DR. ASK 676; seen again.

OBJECTIVE (Revision 18: OBJ-18A, 18B, 18C, 18D, G1, G2; Wall 13358, 13565)
Read by W4 on execution 44365, node by node: none of the nodes that use the 45 changed library lines ran (Gate Build, Gate Record, Late Gate Build, Send Back Build and Record, the three Judge Enforcer Builds, Panel Payloads, Panel Cure Build, Normalize 1 to 3, Panel Cure Check, Extract Independent Verdict, every Alt node). Panel Check took its error output. The record agrees: 0 enforcer log rows; no cure, send-back or gate call in the cost entries.
- 18A, the gate reads a FORCED line inside a KEEP answer (run 44109 bug 1): NOT EXERCISED. No gate ran.
- 18B, the ground reader removes MEANS segments before layers are counted (44109 bug 2): NOT EXERCISED.
- 18C, the run token in the cure and alternate payloads (44109 bug 6): NOT EXERCISED. No cure or alternate call was made.
- 18D, the E-B7 enforcer item and the gate's own B7 check (44109 bug 9): NOT EXERCISED.
- G1, the B7 cure rewritten: NOT EXERCISED.
- G2, krulText (code fence, first whole object, cureUnwrap; 44109 bug 8): NOT EXERCISED.
- What the run does show of Revision 18: the main with the Revision 18 library carried eight round calls, one round re-call, the close enforcer, the synthesis, three accept calls and Panel Build to Panel Check with no engine error before the panel. That is the flow executing; it proves none of the six.
- ASK 654 (round re-call): EXERCISED once. The Oracle's round 4 was sent back for 1 layer point and the second round was kept. The review note (AUDIT v47) gives "22557 -> 22358 chars"; the stored round 4 is 22,411 characters; the difference between the note's figure and the stored length was not traced.
- ASK 662 (five sights on the Holy Ghost): NOT MET. Not served, fifth run.
- ASK 702 and the late gate gap (Wall 13384): NOT EXERCISED. The Google seats failed before any judgment.
- Close press list: 14 pressed, none without an answer line.

REVIEWS: W4: files manual1201/w4/run44365_reads.md (fb12f0d8) and run44365_reads2.md (2465b38b; its seven answers to Wall 13575). W1: grade of W4's reads, PASS on the core claim. The other lab: Wall 13568, 13570, 13578, 13579. W3: this report.

JUDGES' REASONING
qwen4max only (no other judgment exists). Read whole by W3. NOT COUNTED; no enforcer read it.
- It reads "of the Holy Ghost" as the begetting assigned to the Holy Ghost, and "came together" as including the conjugal sense. PANEL MEASURE (outside 383), not a fault.
- Its lines disagree on Matthew 1:25. At D1 against C2 it grades UNDERDETERMINED: "this row alone leaves the earlier interval to be settled by Matthew 1:18 and Luke 1:35". At D4 against C3 it uses the same verse to deny the husband's part at the conception ("which [L1] Matthew 1:25 ... denies in this case"), and likewise at D5 against C6 and in WHICH HOLDS. NO RULE COVERS IT as far as W3 has read; no enforcer ran to raise it.
- It says the Luke 1:34 press "is marked UNPROVEN in the ledger (ruling 398) and is counted as no witness", and it lists Luke 1:34 as [L3] ground of the D1 against C1 break. Same status.
- Answer checks: 35 in all. The challenger's 21 are all graded MEETS. The Oracle's 14 are 8 MEETS and 6 MISSES (Matthew 1:18, 1:25, 1:20, 1:16; Luke 1:34, 1:35). All 14 are on the Oracle's round 3; none is on its round 4.

IMPROVEMENTS SINCE THE LAST RUN
No judgment was counted, so nothing is shown fixed by a verdict. In the round text: Deuteronomy 22:23-24 is not used as footing; Isaiah 7:14 and Matthew 1:23 are answered in every later round.

DEFECTS NOT RESOLVED
- "of the Holy Ghost": OPEN, ASK 659, held by the operator. Written broken by the one judge.
- Sights 1824 to 1828 not served: OPEN, NO ASK NUMBER; needs the operator's approval. Fifth run.
- Luke 1:34, no row for the interval the Oracle names: OPEN, NO ASK NUMBER; recurred.
- Luke 1:35 not read in its place: OPEN, NO ASK NUMBER; recurred.
- The "came together" entry: OPEN, NO ASK NUMBER; recurred, and taken by the judge.
- Repetition in round 4: OPEN; recurred.
- Round labels crossed: OPEN, ASK 676; seen again.
- The synthesis gives no verdict: OPEN, ASK 680; seen again.
- A Google-form judge seat gets no send-back (ASK 702) and no late gate: OPEN; not reached.
- All six Revision 18 fixes: written, live, NOT EXERCISED.

NEW DEFECTS
- Bugs 1 to 8 above.
- Mary's descent not laid (cause 4). Sight 6 not served.
- Sight 10 served and its four verses not used (cause 2).
- The keystone joined to the contested first link in the Oracle's own words (cause 3).

STATUS OF ALL OBSERVATIONS (Wall 13300; items that need a judgment, a send-back or a gate could not be seen in this run and keep their status)
- 44109 cause 1, Luke 1:34 with Isaiah 7:14 and Matthew 1:23: OPEN, NO ASK NUMBER. Luke 1:34 recurred; the two "virgin" verses were answered.
- Cause 2, Luke 1:35: OPEN, NO ASK NUMBER; recurred.
- Cause 3, "of the Holy Ghost": OPEN, ASK 659; recurred, stronger.
- Cause 4, Deuteronomy 22:23-24 as footing: OPEN, NO ASK NUMBER; not seen in this run.
- Cause 5, Leviticus 19:19: OPEN, NO ASK NUMBER; round 1 only.
- Cause 6, the father namings: OPEN, NO ASK NUMBER; recurred, stronger (keystone written broken).
- Cause 7, repetition: NOT ANSWERED; recurred.
- Previous cause 2, the "came together" entry: OPEN, NO ASK NUMBER; recurred, stronger.
- Previous cause 7, the gate check on the wrong press: OPEN, NO ASK NUMBER; no gate ran.
- Bug 1 (qwen4max removed on a FORCED line not read): fix written as 18A; NOT EXERCISED.
- Bug 2 (grok removed by the ground reader): fix written as 18B; NOT EXERCISED.
- Bug 3 (stored text stale after the steps): OPEN, NO ASK NUMBER; no step ran.
- Bug 4 (sol62 premise 4 counted against its own answer checks): OPEN, NO ASK NUMBER; sol62 did not judge.
- Bug 5 (send-back answers refused for their form): OPEN, NO ASK NUMBER; no send-back ran.
- Bug 6 (cure calls read nothing from cache): fix written as 18C; NOT EXERCISED.
- Bug 7 (Option A on an uncured self-contradiction): a ruling question; NOT ANSWERED.
- Bug 8 (krulText): fix written as G2; NOT EXERCISED.
- Bug 9 (the self-contradiction cure test reads one answer): fix written as 18D and G1; NOT EXERCISED.
- The espousal sentence on common footing: OPEN, ASK 660, held by the operator. Less frequent in this run (3, 1, 3, 3).
- The hold text gives no direction to read the pressed clause in its place: OPEN, NO ASK NUMBER; not re-read.
- Hold text tells the Oracle to repeat the espousal sentence: OPEN, NO ASK NUMBER; not re-read.
- No recheck rows (rule K-RECHK): OPEN, NO ASK NUMBER; no judgment reached that step in this run.
- The enforcer's push at sol62 on another item's ground: OPEN, NO ASK NUMBER; no enforcer ran and sol62 did not judge.
- ASK 668 (Matthew 1:19 sights): the one judge that finished names Matthew 1:19 nowhere and broke no link on it; NOT COUNTED. The Oracle quoted the verse in every round (2, 1, 4, 4 times).
- The enforcer moving a judge toward BROKEN: OPEN, NO ASK NUMBER; no enforcer ran.
- A verse in the opponent's chain that is not in its pressed list is not carried by the close press list: OPEN, NO ASK NUMBER; not tested in this run.
- 43759 cause 4 (Mary's descent in absence form): OPEN, NO ASK NUMBER; in this run the descent was not laid at all (cause 4).
- Input tokens short (old bug 5): was "not seen" in 44109; SEEN in another form in this run (bug 6).
- Working text leak at Luke 1:13: OPEN, NO ASK NUMBER; not seen in this run (the rounds were read whole).
- Anthropic usage branch not checked on a reply: OPEN, NO ASK NUMBER; no Anthropic call in this run.
- The items on two enforcer checks with different grades, the CORRECTED RESULT lines, the qwen4max audit lines and sol62's conceded count: OPEN, NO ASK NUMBER; no enforced judgment in this run.
- Suggestion: carry into the close press list every unanswered verse of the opponent's declared chain: NOT WRITTEN; no ASK number.
- Suggestion: serve Sight 24 and sights 1824 to 1828: NOT WRITTEN; needs the operator's approval. Neither served in this run.
- The operator's word of 11-25 (not repeat; add evidence): NOT ANSWERED by this run.
- Left out of this list under Wall manual 7.4, each closed, answered or live and unexercised: old bug 1 and suggestion 1 ("-- CHANGE:" answers; written in Revision 17, live, unexercised: no send-back ran); old bug 2 and operator item 1 (ANSWERED, ruling 428); operator item 2 (CLOSED for run 43866); suggestion 2 (the input count; in Revision 17; the stored figures are wrong again in this run for another cause, bug 6); the Revision 17 OBJECTIVE lines (live; unexercised in this run: no judgment reached a cure, send-back or gate).

WHAT WENT RIGHT
- The fail-closed path did what it is written to do: with two seats down it issued no verdict, stored all eight rounds and the synthesis, and wrote the error row.
- The Oracle kept guard 8 in all four rounds: the union asserted and not run from, the begetting placed before the taking, no legal footing for the espousal, Joseph's ground from Mark 7 and Colossians 2:8 (W3's read; the synthesis guard check says the same).
- Citation check: 312 quotations with a reference, 307 match, 0 do not, 5 too short to check.
- The round re-call ran once (ASK 654).

WHAT WENT WRONG
- The engine: Prepare PPJ Request (bug 1). NO RULE COVERS IT. Found by W4.
- The seating: two untested seats of one family put on one panel by the choice of sol62 as the Oracle together with the family rule. NO RULE COVERS IT.
- The lab: our read of 02:53 CST (Wall 13383, 13384) named these two seats and two gaps in their form and stopped at the calls after the judgment. The first judge call was not read.
- The close enforcer: one reply cut at the token limit and not sent again (bug 4). NO RULE COVERS IT.
- The token save: refused in silence, so the stored token figures are wrong (bug 6). ASK 701 names the refusal with no record.
- The notice of Wall 13570 and the review of Wall 13578 took "transport" and a timeout from the words of the error row.
- The Oracle: no row for its own interval at Luke 1:34; the anointing answer without a row at the conception; Mary's descent not laid; round 4 without a new verse.

SUGGESTED IMPROVEMENTS (none graded, none carded, no ASK number)
1. Prepare PPJ Request reads the model the item carries. Before a Google judge sits again, the cure, follow-up, early-alternate and question calls are read for the same gap, and the send-back and late gate gaps of Wall 13384 are closed or the seat is kept off the panel.
2. When a Panel Judge Call sub-execution fails before its call, it stores a failure the main can read, so the main stops waiting and the reason carries the real error and the seat name.
3. A run-start check that builds each seated judge's first request and passes it through Prepare before round 1 (ASK 675 and ASK 681 are numbered and not built). This run paid for eight rounds before the fault could show.
4. A finished judgment is written to the record, marked NOT COUNTED, when the panel fails closed.
5. Serve sights 1824 to 1828 and Sight 6 on this topic. Needs the operator's approval.
6. On the regrade option of Wall 13570: with the same seating a regrade fails the same way until item 1 is written. qwen4max's finished judgment already exists.
7. Close Group Retry Build sends again an item that ended at the token limit, or the reader marks it unread; a cut reply is not read as a whole one.
8. record_debate_row_tokens writes what Panel Tokens computed, or records its refusal (ASK 701). As written, one figure below the stored one stops all four.

KNOWLEDGE BASE: none.

THE SYNC LEDGER (from the coordinator's comparison, file aar/ag_ledger/compare_ledger_v2.8_vs_v2.7.md; W3 did not read ledger v2.8 itself)
Ledger v2.8 (branch antigravity-sync, commit fa8890e, written 03:00 CST 12-02) is the newest. It does not cover Revision 18 going live or this run. Request to the other lab: issue a ledger that covers Revision 18 v6 live (commit ceb2fd51, main e650cdb9) and run 44365, and that corrects these:
1. The Revision 18 package recorded is the first staging (canon_md5 24f77f4d, lib_sha16 d2973b9b, 63 ops). What went live is v6 (canon_md5 12723e54, lib_sha16 33051184). v3, v5, v6, the v7 misreading and its revert (Wall 13557, 13558) and the 09:19 CST clarification that OBJ-18C was never on hold are not in the ledger.
2. POLICY-43390-1(b) is still listed OPEN. The operator ruled "send back to fix" at 19:32 CST 12-01 (Wall 13075).
3. The OBJ-18 rows cite edits dropped in v3: OBJ-18A at LIB 1687 and 1690, and the single-judge "Cure Build" under OBJ-18C.
4. The operator's words of 01:52 CST (Sol 6.2 as the Oracle) and 02:18 CST ("A1. B1."), both recorded from the other lab's own thread, are to be marked as not yet confirmed by the operator to this lab.

WHERE THIS REPORT DIFFERS FROM THE OTHER LAB'S AFTER-ACTION REPORT (Wall 13579)
1. "Gemini timed out after 985 seconds", "external Google transport timeout", BUG-44365-1 "Google Gemini Judge Panel transport failure". No Google call was made. Both sub-executions stopped in under a quarter of a second inside the engine, at Prepare PPJ Request (WHY THE RUN FAILED, 2). The defect is the engine's and it is fixable by the builder.
2. "actual provider cost may be higher than the stored figure if Google billed before timeout". Nothing was sent to Google, so nothing was billed for the two seats.
3. "Zero judge verdicts exist to mark NOT COUNTED" and JUDGES' REASONING "NONE FOUND". One finished judgment exists, qwen4max's, in ppj_replies id 307. It wrote BROKEN on three link pairs and the keystone (WHY THE ORACLE LOST).
4. "Strong Debate Oracle defender performance". The guard 8 points it counts are confirmed here (no legal footing, none of the 44109 citation slips). The one judge that finished still broke the first link, "of the Holy Ghost" and the keystone, and the Oracle did not lay Mary's descent, which won at every judge in run 44109. The transcript is not a clean one for the Oracle.
5. FOR THE OPERATOR Option 1, regrade the saved transcript now on live Revision 18. A regrade enters the same Init Seats and takes no part in the seating, and its panel calls go by the same path to Panel Judge Call (W4, code read on live Revision 18; nothing run). With the same judge order, grok still moved and the same debaters, it seats qwen4max, hydrogen and gemini again and stops at the same node. It passes Panel Check only if the Prepare PPJ Request fix is written, or the judge order changes, or grok's move is cleared (the last inferred by W4 from the order rule, not run). Option 2 has the same limit.
6. The panel-diversity suggestion is sound and is bug 3 here. It does not replace the fix: one Google seat on the panel still fails at its first call; the reserve then covers it, and a second failure of any kind ends the run.
7. BUG-44365-2, the 131,072 output tokens: confirmed, and more is known (bug 4): the reply was cut at the limit and was not sent again.
8. POLICY-43390-1(b) listed NOT ANSWERED: see THE SYNC LEDGER, item 2.

FOR THE OPERATOR
- The run gave no verdict because of an engine defect that stops any judge of provider google at its first call. It was not Google and not a timeout.
- Both Google seats sat together for the first time because the Oracle was sol62 and not hydrogen. The judge order is his, from the dashboard.
- "of the Holy Ghost" was written broken again by the one judge that finished. ASK 659 is held on his word of 11-25; this run does not count as the clean run he asked for.
- Sights 1824 to 1828 were not served, fifth run; serving them needs his approval.

READ FOR THIS REPORT (W3): the eight rounds and the synthesis whole; review_notes and the 21 cost entries whole; the debate_errors row; the stored qwen4max judgment whole (its 103,268 characters of working text before the judgment: first lines only); citation_check totals only, its 312 items NOT READ; W4's two files; Walls 13383, 13384, 13300, 13568 to 13575, 13578, 13579; guard 8, guard 18, guard 61, Sights 6, 10, 24, 32, 1825 to 1828 and the verses quoted, pulled today.
