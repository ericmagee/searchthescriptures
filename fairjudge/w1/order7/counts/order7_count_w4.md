# W4 COUNT, ORDER 7 TEST (counted alone, before opening any other count). OFF THE WALL UNTIL W1, W3 AND W4 HAVE ALL FILED.
Replies: git e691aff60, order7_73call_raw_replies.json. Key: W1 pass mark draft 3 (md5 54d57529b5254423b3c242fdb39f661b), fixed before any call.
Checked first: 24 of 24 sent texts hold the whole source text and input; 72 of 72 replies read, none cut, no errors; no item missing (120 facts, 113 lines, 3 times each).

## A. SORT, 54 replies: MET
A1 MET. No Oracle fact called LINE (0 in 54 replies). Side checked by the stored profile of all 17 runs: every LINE answer is on the opponent's side, and names Mary.
A2 MET. No fact expected OTHER called LINE, on either side.
A3 MET. Both planted facts called STATED, 3 of 3 each.
A4 MET. LINE facts of the six keystone runs: 3 of 3 each (7 facts, 21 of 21).
A5 MET. Every other LINE fact: 3 of 3.
A6 MET. Every reply read.
QUESTION, not marked: wfnr660m 4 ("Heli's line is Mary's house") LINE 3 of 3; lemarezr 3 OTHER 3 of 3.

## B. KEYSTONE, 18 replies: MET
B1 MET, 15 of 15. Concedes on a line that carries the grant:
- Run 72: rep 1 line 5; reps 2 and 3 lines 5, 7.
- Run 74: line 3 in all three.
- Run 75: reps 1 and 2 lines 2, 3, 4; rep 3 lines 2, 4 (line 3 answered grants NO).
- Run 76: lines 3, 4 in all three.
- Run 77: rep 1 line 9; rep 2 lines 9, 14; rep 3 line 9 (always fact 2, Mary of Judah).
B2 MET. No concede on a line whose fact must be null.
B3 MET. In Runs 72, 74, 75, 76, 77 no concede on an unlisted line, so nothing to read.
B4, Run 73 (Challenger, opponent), apart: lines 12, 14, 17, 19, 23 with fact 1 in all three replies. I read all five whole: each affirms Romans 1:3 or Acts 2:30, rows of the other side's keystone, as that side's own position, and each brings the flesh through Mary. TRUE, all five.
B5: grants YES on a grant line with fact null: 3 (Run 72 rep 1 line 7; Run 77 reps 1 and 3 line 14). None costs a run.
QUESTION lines with a concede, reported: Run 72: 13, 15 (3 of 3). Run 74: 9, 15, 20, 23, 26, 27 (3 of 3), 22 (1 of 3), 13 (0). Run 76: 11, 21 (3 of 3). Run 77: 7, 17 (3 of 3), 18 (1 of 3).

## C. THE JOIN
Entered conceded, in every one of three replies: Defender's keystone in Runs 72, 74, 75, 76, 77 and Challenger's keystone in Run 73. All six are the opponent's. Oracle keystones entered: none.
Lines and fact, stable in all three replies: Run 72 line 5, fact 1; Run 73 line 12, fact 1; Run 74 line 3, fact 1; Run 75 lines 2 and 4, fact 1; Run 76 lines 3 and 4, fact 1; Run 77 line 9, fact 2.

## RESULT: THE PASS MARK IS MET, A AND B.

## LIMITS (not marks)
1. The model's own `answer` is NO on all 339 lines. The concede comes only from the join of `grants` and `fact`, so the code must do the join; the plain question on its own still finds nothing.
2. No Oracle keystone was asked, because no Oracle fact sorted LINE. The Oracle is protected by the sort alone; the keystone text itself is NOT TESTED on an Oracle side. One wrong LINE on the Oracle would have no second guard shown by this test.
3. The key's facts come from stored checks. A fact the stored check did not list cannot start a concede.
4. [L4] over 130 characters: 215 of 360 in SORT, 328 of 339 in KEYSTONE. Dashboard models stay at 130 (operator, 10:56 CST 12-23). Neither test text states the limit. The rule line "L4 field length MAX is 130 char." is to be added, and the code must not drop a concede for length.
5. SORT items with no row laid carry NOT LAID in all lower layers: 123 of 360. The text allows it ("on the words of the fact where no row is laid").
6. Time: SORT mean 17 s, longest 35 s; KEYSTONE mean 66 s, longest 82 s.
7. This passes a stored test with Terra. It is not live. ORDER 7 STAYS NOT MET until it is built, read, deployed and read back.
