# GRADE: Hotfix 16 Rev 4 (v0.73.16), code only. the one-voice grade (draft 2, final)
GRADE: PASS ON CODE. COMMIT cef1ce63358a513ae570a438b42b31f09be594a5 (stage: NOT DEPLOYED).
RULES READ: operational_doc sections 27, 29, 30; the_wall_manual sections 3 and 7.
OBJECTIVE MET: in part. The code does what it was built to do on stored text. No live run has used it.
Grader: W1 (did not build it). Code read: W4, TRUE; W4 also read draft 1 of this grade, TRUE, no fix (WALL-16627) (aar/w4/run75/hf16/hf16r4_cef1ce633_s1_w4.md). No model was run.

## Criteria
| Criterion | Result | Evidence |
|---|---|---|
| F4: a line that states a narrowing or a drop is sent whole | PASS | Stored run ODV1-33490, Challenger, Matthew 1:19 and Isaiah 7:14: both lines whole again, the [L4] shortened after them, at 600 characters or less |
| F4 changes nothing else | PASS | 26 stored runs: 297 pairs in Rev 3, 297 in Rev 4; only those two differ. W4: 36 other runs, 432 pairs, none different |
| F5: a synthesis sentence that names the OPPONENT'S GRANTS list gets the list line it quotes | PASS | phase25 WS-10 passes, as on the live commit |
| F5 does not open the old fault | PASS | Four forms tried. Without the list's name, the opponent's quoted grant is not shown as the side's own; own grants of both sides are still found. 109 stored synthesis claims: none changed |
| Earlier fixes of Rev 3 (F1, F2, F3, L-b) stand | PASS | Same scripts, same results as Rev 3 |
| Every test file, node, clean copy of the commit | PASS | 83 files. The same 333 pass and 48 fail in the counted suites as on the live commit 71ecb0b71; apart from version numbers, timings and one test line that counts a grant Hotfix 16 adds, the outputs are the same. phase83 is new and passes, 7 of 7 |
| Both copies of the engine are the same | PASS | 45 of 45 files |
| No prompt or SQL file changed | PASS | File list of the diff from the live commit |

The 48 failures are old tests that fail on the live engine too. They are not from this hotfix.

## Limits, tracked for a later code pass (no change asked)
L-a, L-c, L-d, L-e, L-b remainder, L-f, L-g, as in the Rev 3 grade.
One line in one stored run (mxuxlqhe, Matthew 1:18) still loses the end of an [L4] that holds a grant. The live engine does the same.

## Owed
W4's live readback after the deploy; the manual entry for v0.73.16; two live runs in which the changed paths fire.

MISTAKES (W1): NONE FOUND in this grade.
Scripts and outputs: hf16r4/ a, b, c, d, e, f, g, p, s, y.
