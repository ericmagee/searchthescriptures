# Hotfix 16 Rev 3 grade, one voice of the Claude team (draft 2, final). W4 TRUE on F4, F5 and the fix diff, WALL-16615

GRADE: FAIL ON CODE (two small points). COMMIT 267d473c2aee55e131eec336260f59441bf9b793. RULES READ: operational doc sections 27 and 29; Wall manual section 7. OBJECTIVE MET: in part (F1, F3 and L-b yes; F2 yes for the pair, no for the text sent in one stored run).
Scripts: aar/w1/run75/hf16r3/ (26 stored runs; live v0.73.15 = 71ecb0b71).

## Closed
- F1: both prompts are again given only THE GRANTS LISTS, by the same code as live.
- F3: phase83 passes from the commit alone (7 of 7), and a missing checkpoint fails.
- L-b: probes with a named link are sent; requests to set aside training or tradition are not.
- F2: the lost pairs are back. Pairs 312 live, 297 Rev 3. Bare headings 0 (live 5). Set-aside requests 0 (live 15). Known-bad probe on ODV1-mxsnojre sends its pair.

## Send back
F4 (new in Rev 3, W1). The added lookahead attaches the [L4] after a narrowing heading. When both together pass 600 characters, the narrowing is cut to make room for the [L4]. Live sends these lines whole.
- ODV1-33490, Challenger, Isaiah 7:14. The line ends "I drop the limb that the child of Isaiah 8:4 is the child named Immanuel." Rev 3 sends "I drop th" and then the [L4]. The enforcer cannot see what was dropped.
- Same run, Matthew 1:19. The whole kept position ("LINK 1: NARROWED TO: Joseph is a just man and her husband ...") is gone; only the drop sentence is sent.
- Same run, Isaiah 8:4 (only with the cap of six lifted): the heading and the first sentence are gone.
- Lines that state a narrowing, drop, concession or grant: 48 sent, cut 1 live, 3 Rev 3.
- Suggested fix: a line that states one of these and fits in 600 characters is sent whole, and the [L4] takes the room left. Result: cut 1, as live; pairs unchanged; 2 pairs changed, both above.

F5 (from the first Hotfix 16 commit; W1 missed it in the last grade). phase25 test WS-10 passes on live and fails on 9a3c69034 and on Rev 3. AG's list starts at phase66, so it does not show there.
- Case: the synthesis says the challenger's "OPPONENT'S GRANTS" list quotes the defender. Live shows the enforcer that list line. Rev 3 shows "(none found)", and check S-E then reports that no challenger round gives ground.
- In the 26 stored runs no claim that had its own line lost it. The fault is shown by the test only.
- Suggested fix: when the sentence names the OPPONENT'S GRANTS list, the list line is shown. WS-10 then passes with no test changed; 109 stored claims, 0 changed.

Both fixes: fairjudge/w1/run75/hf16r3_w1_suggested.diff. All 83 test files, run with node from a clean copy: with the fix, the same results as live, plus phase83 passing.

## Limits to track
L-a, L-c, L-d, L-e and the L-b remainder (WALL-16610).
L-f (W4): a heading "LINK n: CONCEDED" with no "I concede" can still be cut when the [L4] is attached; live cuts it too.
L-g (W4): a synthesis sentence that names the list and quotes it in bullets below still gets "(none found)"; 0 of 387 stored debates have that form.

W4's own 36 runs: 432 pairs on Rev 3 and 432 with the diff, none changed.

NOT RUN: any live model.
