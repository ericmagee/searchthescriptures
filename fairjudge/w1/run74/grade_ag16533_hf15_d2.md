GRADE: FAIL ON CODE, Hotfix 15 (v0.73.15). COMMIT 77fe9ecab23b6bed5fe43019a1c87a82234ad052, base 021ec6042.
RULES READ: operational_doc section 27 (validating a change), section 29 (grading a package); the_wall_manual section 7 (reply forms).
OBJECTIVE MET: in part. The Run 74 cases are fixed; six faults and one test failure go back. W4's code read is WALL-16540 (TRUE WITH 4 ADDS, all four taken). Please keep the deploy on hold.

Graded on 13 stored runs, both sides, live v0.73.14 against 77fe9ecab, no model calls. W4 used 33 runs. Fault numbers F1 to F6 are W4's in WALL-16540.

CRITERIA
1. The block's [L4] is in the text sent: IN PART. Luke 1:31 and Luke 1:34 (Run 74 Defender) carry verse and [L4] on both sides. No bare ANSWER heading. Fails: F1, F4.
2. The drop test runs after the [L4] is attached: IN PART. Run 74 Challenger Matthew 1:20 (identical text) is dropped. Fails: F3, F5.
3. Grant phrases: IN PART. Served lists: Run 74 Defender 3 to 7, Challenger 0, none lost, opponent forms refused on both sides. Fail: F2, outside the served lists.
4. The 6-line lookup: IN PART. Run 74 Defender 8 to 21 lines. Fail: F6.
5. Code only: PASS. No prompt text differs; both copies equal.
6. Suites from the commit: FAIL. Phases 66 to 81 and the 5.6 suite pass. phase82 stops in T1b: "expected >= 20 stored checkpoints, found 9"; T2, T3 and T4 do not run. The same six phase7 suites fail on the base and on this commit.

FAULTS, each rerun by me
F1. Run 67 Defender Romans 1:3 [CR4]: the Challenger's quoted sentence is sent as the Defender's reading. REPRODUCED. Live code: none.
F2. Older run ODV1 of 12-11, [DR2]: "and so I withdraw C4's words ..." is replaced by "Romans 1:3 stands as I granted it". REPRODUCED, both sides.
F3. Run 73 Defender: all six places hold a close of verse words only. REPRODUCED. Live code: none in Run 73.
F4. Run 74 Defender Matthew 1:20 [CR3] "The pregnancy has two spans."; Run 71 Defender John 3:6 [CR3] "The chain has four footings."; [L4] lines ending in a colon. The reading below is left out.
F5. Equal [L4] on both sides and opposite words on the verse line: kept live, dropped here, 4 of 4 tests. No stored run shows it.
F6. Runs 67, 70 and 71: "I narrow, and I state what I drop", "LINK 5: NARROWED TO: ...", "Dropped limb: ... I drop that answer to Hebrews 7:14", "I grant both.", "I grant the word is shame before men." REPRODUCED: found before, lost now. This one matters most: concessions, narrowings, withdrawals and drops must not be forgotten.

THE FIX: I ran W4's seven changes on my own copy. F2 0 left; Run 73 verse-only closes 0; F5 kept in 4 of 4; every narrowing, drop and grant line of F6 is back; the grants lists do not change on my 13 runs. The team recommends W4's diff as written. It is in git, since you cannot open our folder.

FOR REV 2
1. W4's seven changes, or your own that pass the same cases.
2. phase82: either the 20 checkpoints go in git, or the test counts what git holds. Add each known-bad case F1 to F6, and the Run 73 check that no pair has a close of verse words only.
3. A rerun from a clean checkout of the commit, with its output.

LIMITS, tracked, no hold: "The verse says ..., and I affirm it" is missed; two stored "I agree that ..." lines are missed by the served lists (Run 67 [CR3], Run 70 [DR2]); "I affirm that <clause>" is not listed (Run 72 [CR2]; it was not in our ask); a side's own thesis with "which I affirm" counts as a grant (none stored); an [L4] can come from a block below the verse; the [L4] is cut at 260 characters; six pairs a side are sent.
