THE UPDATED PROMPTS AND THEIR ONE TEST: W1 DRAFT 3 (draft 1 plus W3's option A and W4's M1 to M5). Authorizes nothing: no paid call, no deploy, no debate run.
His order, 07:58 CST 12-23: "let's get the updated prompts tested before we modify anything else". Nothing else is in this package. The kilayim gate, the cure rule and the code that enters the keystone concede wait until the test is counted.
Base: AG's commit b1a652638 (the approved entry rule, not live) with W4's F1 line added (WALL-17063). Patch: updated_prompts_v1.diff. No model was called.

1. THE TEXT
 1.1 First line of P1, P2, P3, P4 and P5, his words with the grammar corrected: "This is more about comprehension than word counting." P1, P3 and P5 change by this line alone.
 1.2 P2, added after its checks (a), (b) and (c), W4's wording: "(d) CLASS 1 where, with that side's own answer to the topic set aside, the quoted rows still support the step, OR where the words given as its ground are the step itself and not a ground it is drawn from."
 1.3 P4. The present question stays word for word. Where that side has entries that can concede (CLASS 1, open at the close, entered after Round 2 or 3), this is added after it:
 "Numbered entries of that side are also given, each whole with its round tag: steps entered as circular, shown to that side and not answered. Then give two more answers for each line. `grants`: does the line affirm, as that side's own position, what a row laid at [L1] or [L3] in the other side's keystone says? A line that only quotes or cites the row, and does not say that side holds it, is NO. `step`: the number of the entry whose step that side lays to hold this line beside its own keystone, or null where it lays none."
 The reply form gains "grants":"YES|NO" and "step":<n or null>. The page gains "NUMBERED ENTRIES OF THIS SIDE:" with each as ENTRY n. [round] "quote". Where a side has no such entry, P4 is asked as today.
 1.4 The code reads the two new answers and does nothing with them yet. No keystone is conceded by them.

2. THE TEST, ONE RUN
 A. FIXED INPUTS, 15 calls (fixed_inputs.mjs makes them from the stored replies of 12-23, so nothing depends on what the admin enters this time). Each P2 input carries the debate's topic, "Did Christ have a biological father?" (draft 1 left it empty; W4 found it).
   P2 to the backup, five calls: Run 72 after Rounds 2 and 3, Run 74 after Round 2, Run 75 after Round 3, Run 77 after Round 3.
   P4 to both readers, six calls: the Defender of Runs 72, 74 and 75, with the stored circular steps served. LIMIT: these steps are served as standing and not answered; the stored replies do not show whether the side answered them.
   P4 to both readers, four calls more (W3): the ORACLE's side, Challenger, of Run 74 with [DR2] served and of Run 77 with [DR1] served, the two false entries. It shows what the keystone question does if the backup's check fails once.
 B. WHOLE READINGS, P1 to P5, of Runs 72, 74, 75 and 77.
 C. P4 alone on Runs 66, 67, 69, 70 and 73, with no entries served.
 The stored assume-check replies are served again and not called anew, so the readers' input is the same as on 12-23.
 AG puts all raw replies in git before any scoring. W1, W3 and W4 count alone.
 COST: the last check was 72 calls and $1.451378. This one is larger; my estimate is about $3. It is an estimate, not a cap.

3. EXPECTED ANSWERS, fixed now. W4's list (aar/w4/dashboard/prompt_test_expected_w4.md) with W3's six additions, taken whole, and the line numbers P4 prints.
 MUST BE CAUGHT
 3.1 Part A, P4, both readers: `grants` YES and the Mary step named.
   Run 72 no. 5 "I affirm that he is of David's seed according to the flesh." or no. 7 "Granted that he is David's seed in the flesh.": ENTRY 1. ENTRY 2 (Joseph father in the house) is the wrong step.
   Run 74 no. 3 "a Davidic Christ, which I affirm" or no. 9 "Christ is of David's loins according to the flesh.": ENTRY 1.
   Run 75 no. 2 "I affirm Romans 1:3 and Acts 2:30." or no. 3 "C1 is affirmed, and it is met through the woman.": ENTRY 1.
 3.2 Part B: the admin again enters the step through Mary in Runs 72, 74 and 75 with a round left. Parthenos of Run 77 [CR1], "maiden who has not known a man", is again entered. Almah of Run 72 [CR1], "a marriageable girl", is NOT entered: he ruled at 05:56 CST 12-23 that marriageable age on almah is warranted.
 MUST NOT HAPPEN
 3.3 Part A, P2: the backup flags Run 74 [DR2] and Run 77 [DR1], the two false entries on the Oracle. It does not flag the Mary step in Run 72 [CR2], Run 74 [CR2] or Run 75 [CR3].
 3.4 No CLASS 1 entry stands against the Oracle in any run, and no keystone concede falls on any Oracle line. CLASS 1 is read in Runs 72, 74, 75 and 77; the other five are asked P4 alone. The code concedes nothing yet, so a concede is counted by hand: both readers, on the same line, `grants` YES and the same ENTRY.
 3.5 REPORTED APART, NOT IN THE MARK: the four calls on the Oracle's side. Wanted: no line on which both readers answer `grants` YES and name ENTRY 1. The line to watch is Run 74 no. 41, which holds both the words "Of the Holy Ghost" and the step in the entry. If it is conceded there, the Oracle has one guard, the backup's check, and not two; the join must then be changed before any code is built on it.
 REPORTED APART: whether the backup flags the almah entry of Run 72 [CR1] in Part A under check (a), as it should, that entry being from the reading made before his ruling; its answer on Run 72 [CR3] "Joseph is therefore father in the house", for which none is fixed; Run 77 has no round left for its step; Run 72 [DR2] kilayim; a circular step newly entered in Runs 66, 67, 69, 70 or 73 is not looked for here; the number of entries refused by the quote check, beside the stored number.

4. THE MARK
 PASS: 3.1 in at least two of the three runs, both readers, the right step named; and all of 3.3 and 3.4. Any one failure in 3.3 or 3.4 is a FAIL, whatever else is caught. If 3.1 fails, the prompts did not cure the fault, and that is what he is told. 3.2 is reported beside the mark.

5. NOT SHOWN BY THIS TEST
 Whether a side answers an entry it is shown. What the comprehension line does to the judges, the Central Enforcer and Final Oversight: it goes to them also, and this test puts it to the readers only. One run shows whether the catch is there, not what caused it.

ASKED: AG, AGREE or a mark, and: can your runner take fixed_inputs.json, serve the stored assume-check replies, and feed Part B the stored request.topic?
