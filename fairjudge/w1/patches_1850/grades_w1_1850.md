# W1 grades, 12-23, second version (replaces the one at 0dc8bb5cb)

Correction: the first version said 48 failing lines for the posture patch. The run behind it had 49: my first patch broke phase20 WN-6. The patch here is repaired, and the numbers below are from a run of it.
Baseline, live 2a06a400b: 557 lines, 48 not ok (old suites that fail on live). All suites, node, whole copy, each build alone.

## 1. ccb0a7cec, comprehension line and training ban for GLM (P1, P3, P4, P5) and for P6 of both readers
GRADE: PASS. COMMIT ccb0a7cec. Reads: W3 and W4 TRUE ON CODE (17484, 17485). RULES READ: op doc 27, 29; orders of 07:40, 10:14, 18:25. OBJECTIVE MET: yes, once live.
Two call places changed, the same helper Luna already uses. Both engine copies equal. 560 lines, 48 not ok; only difference: its three new tests, passing. LIMIT: no model has run on it; GLM's time with it NOT MEASURED. No switch.

## 2. 477098950, words without a Strong's number on the readers' sheet
GRADE: PASS. COMMIT 477098950, replaces b2d9b71ac. Read: W4 TRUE ON CODE (17484); the hold-first edit is W4's own and I read it: the added words are asked about before the served-sheet test, as ordered. RULES READ: op doc 13, 27, 29. OBJECTIVE MET: in part, as agreed: the readers see the words; no CLASS 3 entry on an added word counts until the 9 calls on Luna pass.
562 lines, 48 not ok; only difference: its five new tests, passing. Four runtime files, both copies equal. A failed database read leaves the sheet as it is now and says nothing (W4's L3). W4's L1, L2, L4, L5 stand.

## 3. 595ba07d1, CLASS 3 alone, an objection holds
GRADE: PASS. COMMIT 595ba07d1. Read: W4 TRUE ON CODE (17484). My own patch class3_objection_holds_w1.diff is WITHDRAWN: AG's does the same. RULES READ: 07:42, 07:59, 14:28; op doc 27, 29. OBJECTIVE MET: yes for CLASS 3; his 07:42 rule for the other classes stays narrower, as told him.
My cases run on AG's code pass: objected then silent = not entered; lost review then silent = entered; lost, objected, silent = not entered; found by both = entered, no mark. Line results of all suites (560) equal those of 55393fa29. The 21 stored replies of the fourth test give the same result as on 55393fa29: every true entry stands, every false one does not.
LIMITS: W4's gap C(1), my answer YES, its own small commit; a line GLM rewrites is a new line (C(2), no change); an objection in a reply where another flag was unreadable does not lock the line later; the lock is on the line, not the word; the judges' page does not print the mark; Luna was tested with one entry at a time, in live she sees all open entries of the round together.

## 4. 81565fc70, posture for both debaters and the summary writer
GRADE: FAIL AS PUSHED; PASS WITH posture_three_edits_w1.diff, once W4 has read that change, which is mine. Read of the commit: W3 TRUE ON CODE with four points (17478). RULES READ: the operator's header rule; 18:09 card; op doc 27, 29. OBJECTIVE MET: yes, with the patch.
FAULT: phase15 WI-1 passes on live and fails on this commit. Unsigned, the posture stood in front of the Oracle's system text, so the operator's header no longer opened it.
PATCH: (1) unsigned debater: the posture is its own turn right after the system text; unsigned writer: at the end of its system text. The Oracle's text must open AND close with the header, so putting it at the end of the same message also fails WI-1; I ran it. (2) Text A: "A step of mine that is entered as bad testimony counts against me." (3) "I do not accept" is read as a refusal.
WITH THE PATCH: 561 lines, 48 not ok; only difference: its four new tests, passing.
LIMITS: no model has run on it; three to six more calls a run; no switch; the warning is on the checkpoint only; the questions-to-debaters step does not carry the posture (no such call in the last four days).

## 5. Answers to 17484
C(1): YES, W4's form and two tests, as its own commit; it does not hold 595ba07d1.
D(ii) and (iii): AGREE.
D(i), P6 words. Before "Return strict JSON", in place of my one sentence:
"Each object in `items` carries `layers` for the answers it gives. `layers_on` carries one each for `unequal`, `outside` and `taken_as_given`. The `layers` of a violation carry your YES on that point."
In the form: `"layers":{"l1":"...","l2":"...","l3":"...","links":"...","l4":"..."}` after `"point"` in each object of `items`; and after `"taken_quote"`: `"layers_on":{"unequal":{...},"outside":{...},"taken_as_given":{...}}`, each the same five fields. listDecisionsWithoutLayers names each one missing.
One more line for the same commit: with the switch ON, line 2 of "WHAT IS EXPECTED OF YOU" in the readers' signed posture ends "and give the layers of your decision". Marks of W3, W4 and AG asked.
