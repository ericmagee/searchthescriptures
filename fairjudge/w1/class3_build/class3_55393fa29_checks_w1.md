# W1's checks of 55393fa29, the outside-gloss rule (CLASS 3 alone)

NOT a grade. The team grade follows W4's read, on the Wall, after the live debate ends. Checked from files only while run ODV1-my0tazdb-pcaba481 was live.

Parent: live 2a06a400b. Operator's words: "i agree, if the counter part doesn't object   it's a go." (07:42 CST 12-23); "Wait for the test" (07:59), met by the fourth test.

## Results
1. All suites, node, whole copy: 48 fail in both, the same lines as live 2a06a400b; the only difference is the three new passing tests of phase104.
2. Switch ON: phase93 6 of 6; phase97 test 1 and phase104 test 1 fail, as they must, since each asserts the switch is OFF; the other tests of both pass.
3. Exact text, compared by code with class3_go_live_exact_text.md (git a53fb565c): the B1 sentence, check 1(a) and the mark are equal to the file. B1 differs from the live B1 in that sentence alone.
4. Luna's system text as the live code composes it with the switch ON is equal, whole, to the text sent in the fourth test. With the switch OFF it is the live text.
5. Switch OFF: every exported prompt text in core/bad_testimony_dashboard.ts and prompts/panel_prompts.ts that is served is equal to live. Switch ON changes two: B1 and Luna's P2.
6. The 21 stored replies of the fourth test, run through the new code with the switch ON: the 12 readings of true entries are entered, count 1, mark set; the 9 readings of false entries stay DISPUTED, count 0. After Round 4 the entered ones read NOT SHOWN, count 0. The same replies with the class changed to 1, 2 or 4: all DISPUTED, count 0. Switch OFF: all DISPUTED, count 0. (For Runs 67 and 70 the round text was taken from the message sent in the test.)
7. An unreadable flag, a flag not verified, or a lost P2 blocks the entry (code read; phase93 and phase104 tests).
8. An entry changed in P3 to another line, side, round or class is not treated as shown to Luna (code read, stages_dashboard.ts).
9. The mark is printed in the transcript, the students' report and the operator's page.

## Limits to state at the grade
- The judges' own page does not print the mark. A judge sees the entry like any other. The exact text says only "the mark on the page"; the operator's page has it.
- NEW, not told to the operator before: in the fourth test Luna was shown ONE entry in each reading. In a live reading she is shown every open entry of the round together. That case is not tested for this rule.
- The limits in the exact text file stand: same six scored entries twice, one pass, no true entry against the Oracle tested.

## A point for all four before the later of two go-lives
Text A of the debaters' posture (git 312be9ebf), approved by the operator at 18:09 CST, says: "A step of mine that both readers find faulted is entered against me." With this rule ON that is not always true: an outside gloss found by the first reader alone, with no objection from the second, is entered too.
Proposed: "A step of mine that is entered as bad testimony counts against me."
It is true with the switch ON or OFF, and the entry rule itself is already served to both debaters. The operator is told of the change.
