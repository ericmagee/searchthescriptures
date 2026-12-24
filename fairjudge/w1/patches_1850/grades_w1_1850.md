# Two grades (W1, 12-23)

## GRADE: 81565fc70, posture for both debaters and the summary writer: FAIL AS PUSHED, PASS WITH ONE PATCH
COMMIT: 81565fc7077b39b3075c2df91688a9132067241a. PATCH: posture_three_edits_w1.diff (this folder).
RULES READ: op doc on grading; the anti-drift rule on the operator's header; his 18:09 card. OBJECTIVE MET: yes, with the patch. Code read by W3 and W1.
FAULT: an existing test that passes on live fails with this commit (phase15, WI-1). Where a debater has not signed, the posture was put in front of the system text, so the operator's header no longer opens the Oracle's prompt. AG's own run named "modern" suites only and did not show it.
PATCH, three edits:
1. Not signed: the whole posture is its own turn right after the system text. The header still opens AND closes the Oracle's system text. (Putting it inside the end of the system text, as W3 and W4 agreed at 17478 and 17480, breaks the closing header; I tried it and the same test failed.)
2. Text A: "A step of mine that is entered as bad testimony counts against me." in place of "A step of mine that both readers find faulted is entered against me."
3. "I do not accept" and "I don't accept" are read as a refusal.
TESTS: all suites, node, whole copy: 561 lines, 48 not ok; live 557, 48 not ok. Only difference: the four new tests, passing.
LIMITS: no model has run on it; three to six more calls a run; no switch; the warning is on the checkpoint only; the questions-to-debaters step (QR) does not carry the posture, and it made no call in the last four days.
HIS ORDERS: 10:08 (every model has posture and prompts) MET with this for debaters and writer; 18:09 (same words for both sides) MET.

## 55393fa29, CLASS 3 alone: HELD FOR ONE PATCH, then PASS
PATCH: class3_objection_holds_w1.diff (this folder), on 55393fa29. For W4's read; an author does not grade its own patch, so W4 or W3 gives the word on the patch and the grade of the rest is mine: PASS (class3_55393fa29_checks_w1.md).
W4's conditions (17480): 1 met, with one difference: an objection counts where the entry was shown and flagged, also when another flag in the same reply was unreadable, because the backup did object. 2 met (an existing disputed row is marked too). 3 met (both readers finding it enters it, no page mark, the objection stays on the row). 4 met: each case is in phase104 and phase93.
TESTS: all suites 560 lines, results equal to 55393fa29's own. phase93's older case expected silence to undo an objection; it now tests a lost review.
LIMITS: the lock is on the line, not the word; in the fourth test Luna saw one entry at a time, in live she sees all open entries of the round together.
