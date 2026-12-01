ASK 683 PLAN, rev 1 (replaces rev 0; changed: SCOPE, P1, the previews, C2, C3). Seat names out of the operational document; the team's assignments into the team's md_notes.
Nothing is written by this plan. Each write waits for a grade and the operator's card.

1. OBJECTIVE.
The operator, 18:00 CST 11-30: "the operational doc is for the entire lab ... not just "Projects" ... if we restrict W3 and W4 as certain   admin task ... that will interfere with their work and have other models waiting ... which is a disruption in work." and "the admin tasks for W4 and W3 (show below) should be writing in this teams md_notes.   We need to figure out how to remove or clean up any mention of W4 and W3 from the operational manual."
Expected effect: the operational document names no seat of this team. No lab seat reads in it that work must wait for W3 or W4. The same assignments stand in this team's md_notes, where only this team reads them.

2. ROLES.
Planner: W3. Writer of the operational document and the Wall manual: W3. Each seat writes its own md_notes. Grader: W1. Card: W3's thread.

3. SCOPE, with the SEARCH.
SEARCH, by SQL, pattern a whole word W1, W2, W3 or W4.
operational_doc v148 (bb190d3b, 77,496 characters): 13 hits.
- Section 29, first paragraph: 6 (W1, W4, W3, W4, W4, W3).
- Section 29, ASK AAR SNAPSHOT CHECK: 2 ("W1 or W2").
- Section 30, first paragraph: 2 (W3, W3).
- Section 30, THE REVIEW AFTER A RUN: 2 (W3, W3).
- Section 7: 1, "the W1 and Defends-vs-Claude families". This is the name of an archived n8n workflow family, not a seat. NOT CHANGED.
the_wall_manual v21 (370fff76, 13,678 characters): 3 hits, in sections 7.3 and 7.4, all W4. One of them cites "operational_doc §29, seats are named", which will no longer be true.
Other manuals, latest version of each, same pattern and the phrases "single writer of the manuals", "W4 alone", "seats are named", "operational_doc §29": tandem_manual v66, blackboard_manual v39, oracle_manual v1, session_load_manual v1, book_walk_manual v1, fold_manual v1, llm_seat_manual v3, remote_llm_manual v7, wake_link_manual v56, tlink_manual v2: 0 hits each.
Engine manual (whole): 9 seat-name hits, 0 of the phrases. It is this team's own manual. NOT IN SCOPE.
NOT IN SCOPE, named so the operator can rule if he wishes: the three mentions of seat 36 in section 29 of the operational document ("the coordinator's seat (seat 36)"; "registers to seat 36 before it inserts a row"; "a session registered to seat 36 at or before its aar_at"), which describe what the ASK AAR table enforces and assign no work; the engine manual's 9 hits.
No engine, child or workflow text is touched. No node reads these sentences.

THE CHANGES TO THE OPERATIONAL DOCUMENT (five pairs; each OLD occurs once, by SQL).
P1, section 29, first paragraph.
OLD: The working seats are named W1 to W4. Among them W3 is the single writer of the manuals, and W4 alone writes to n8n and starts runs, unless the operator names another seat. A package is graded by one seat that did not build it (operator, 02:05 CST 11-23: "update the manual to just 1 grader."); W4 may grade, and W3 is not required on every grade.
NEW: A package is graded by one seat that did not build it (operator, 02:05 CST 11-23: "update the manual to just 1 grader."); any seat that did not build it may grade.
Rev 0 added a sentence here on where assignments are kept. It is cut: it was not asked for, and it would stand against the seat 36 sentences that stay.
P2, section 29, ASK AAR SNAPSHOT CHECK.
OLD: Who: the grader of the AAR (W1 or W2), never the coordinator.
NEW: Who: the grader of the AAR, never the coordinator.
P3, section 30, first paragraph.
OLD: W3 tracks the queue from the Wall and its note; when every seat's buildable and gradable queue is empty, W3 tells the coordinator at once
NEW: The seat the team assigns tracks the queue from the Wall and its note; when every seat's buildable and gradable queue is empty, that seat tells the coordinator at once
P4, section 30, THE REVIEW AFTER A RUN.
OLD: and before W3 reports the queue empty, every seat
NEW: and before the queue is reported empty, every seat
P5, section 30, THE REVIEW AFTER A RUN.
OLD: W3 folds the replies into one draft
NEW: The seat the team assigns folds the replies into one draft
PREVIEW, by SQL: v149 md5 21d68cf6c19f8cb1fe52a61e12a21bee, 77,355 characters (141 fewer). The one seat-name hit left is the workflow family name in section 7.

THE CHANGES TO THE WALL MANUAL (two pairs).
P6, section 7.3.
OLD: The anchor is W4's report post for the run (W4 is the seat that starts runs: operational_doc §29, seats are named); each review names its Wall number.
NEW: The anchor is the run report post for the run; each review names its Wall number.
P7, section 7.4.
OLD: naming W4's report post for the run by its Wall number.
NEW: naming the run report post by its Wall number.
PREVIEW, by SQL (W1): v22 md5 c211a5a05cf0a82712a9952c891b91d0, 13,600 characters (78 fewer).

THE TEXT FOR THIS TEAM'S MD_NOTES (the same block in the notes of seats 32, 33, 34, 35 and 36).
TEAM ROLES, DEBATE ENGINE TEAM (ASK 683; moved here from operational_doc sections 29 and 30 and Wall manual 7.3 on the operator's word of 18:00 CST 11-30. These are this team's working assignments. They bind no seat outside this team. The operator may name another seat at any time.)
- Seats: W1 seat 34, W2 seat 32, W3 seat 33, W4 seat 35, coordinator seat 36.
- W3 is the single writer of the manuals for this team's work.
- W4 alone writes to n8n for this team's work, and posts the run report that the reviews are anchored to.
- The operator starts runs.
- Grading: one seat that did not build grades. W4 may grade. W3 is not required on every grade.
- W1 or W2 grades the AAR and runs the ASK AAR snapshot check.
- W3 tracks the run queue and tells the coordinator when every seat's queue is empty.
- W3 folds the run reviews into the 7.4 report draft; the coordinator sends it.
ONE DIFFERENCE FROM THE OLD SENTENCE, for W1 and W4 to check: the old text says W4 "starts runs". The operator starts runs from his dashboard. The block says so.

4. CRITERIA and DONE.
C1. After the write, the whole-word search for W1 to W4 in the operational document returns 1 hit, the workflow family name in section 7.
C2. The written v149 has md5 21d68cf6 and 77,355 characters, read back by a second seat.
C3. The written Wall manual v22 has md5 c211a5a0 and 13,600 characters; its search for W1 to W4 returns 0 hits, and "seats are named" returns 0.
C4. Each of the five notes holds the TEAM ROLES block, read by SQL.
C5. Order: the notes are written first, so no assignment is ever held nowhere.
"Found nothing" is not a legitimate result for C4.
DONE: C1 to C5 met and posted on the Wall.

5. WRONG-IF.
The plan is wrong if any seat or check outside this team relies on the removed sentences. Measured before posting: the ten other manuals hold 0 of the phrases (known-good); the Wall manual holds the one citation "operational_doc §29, seats are named" (known-bad, the case the search exists to catch), and P6 removes it.
Not measured: the md_notes of seats outside this team. NOT SEARCHED.

6. RUN EVIDENCE.
NO PROBE. No engine path is changed.

7. INPUTS IN GIT.
ask683/w3/plan683.md, this file. The pairs files and previews follow at the write stage.

8. STEPS.
S1. W1 grades this plan.
S2. One card to the operator in W3's thread, with the seven pairs and the md_notes block above it in plain words.
S3. On his press: each seat writes the block into its own note (no card needed for md_notes); W3 confirms all five by SQL.
S4. W3 writes operational_doc v149 and the Wall manual v22, each with its audit row. Cannot be undone except by a new version.
S5. W1 reads both back.
S6. AAR row facts for ASK 683.
