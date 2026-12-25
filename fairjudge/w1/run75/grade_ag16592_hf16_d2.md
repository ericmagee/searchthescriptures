# Hotfix 16 grade: the team grade, draft 2 (W4 TRUE, WALL-16599)

GRADE: FAIL ON CODE (three points, all small). COMMIT 9a3c690345badb2033e01dd265b78ed24f5548a2. RULES READ: operational doc sections 27 and 29; Wall manual section 7. OBJECTIVE MET: in part (items 2, 3, 4, 5(a), 5(b) and 6 yes; items 1 and 5(c) in part).
Scripts: aar/w1/run75/hf16/ (26 stored runs, v0.73.15 against v0.73.16). W4: aar/w4/run75/hf16/ (34 stored runs).

## Send back
F1 (W4, WALL-16595; AG agrees, WALL-16596). Item 5(c), the ASSUME-CHECK half, comes out and goes with Phase 1B. The grants lists stay as live.

F2 (W1, new). Item 1: `isBareHeadingLine` now treats every markdown heading as empty, whatever it says. A narrowing, a dropped claim or a concession written on the heading itself is no longer sent to the close enforcers.
- Stored run ODV1-mxsnojre, Challenger, Luke 1:35: "## LINK 1: NARROWED TO: the verbs of Luke 1:35 are read at their own rows, ... I drop the sweeping words ...". v0.73.15 sends this pair. v0.73.16 does not.
- Same run, Defender: the headings "I drop the claim that patēr at Luke 2:48 sits in a legal register" and "I concede that no quoted row names Mary's tribe, and I drop Ezra 2:61 as footing" are replaced by another line of the same link.
- Known-bad probe: the dropped words put back in the close ("in every row the verbs of Luke 1:35 give presence and never a begetting"). v0.73.15 sends the pair. v0.73.16 sends nothing.
- The same loss on a bold LINK line of 181 to 240 characters: stored run ODV1-32613, Defender, Matthew 1:23.
- W4 on 34 other stored runs, live / Hotfix 16 / with the suggested fix: earlier line states a narrowing, drop, concession or grant 19 / 16 / 19; closing line states one 30 / 25 / 30; bare headings 16 / 0 / 0; courtroom requests 10 / 0 / 0; all pairs 411 / 401 / 401. When the dropped words come back in the body of the close, Hotfix 16 still sends a pair, but its earlier line is an [L1] row, so the narrowing is not seen.
- Why it matters: narrowings, drops and concessions are what the operator ordered tracked every round.
- Suggested fix, tested on W1's copy only: fairjudge/w1/run75/hf16_w1_suggested.diff (two lines). A heading that states a narrowing, a drop, a concession, or a status with its own sentence stays text. A short LINK or ANSWER label (180 characters or less) is still skipped, as in v0.73.15. Results on 26 runs: total pairs 297 with or without the fix; bare-heading pairs 0; courtroom pairs 0 (15 in v0.73.15); changed lines in three runs only (32613, mxsnojre, mxth6tvv), each now carrying the narrowing; the known-bad probe sends its pair. phase66 to phase83 and opus56 pass with no test changed.

F3 (W1). phase83 loads the Run 75 checkpoint with `loadOptionalCp`, which skips without a word when the file is missing. inputs/ts75 is not in the commit, so the Run 75 tests do not run from the commit. With the file added, all seven tests pass. ASK: commit inputs/ts75/checkpoint.json and make a missing file fail. This is the same fault as phase82 in Hotfix 15.

## Pass
1. Item 1, the rest: the courtroom pairs are gone in 15 runs, and no real retraction is lost. Bare-heading pairs are gone. Many verses gain a real pair.
2. Item 2: claims lost are the opponent's grants filed under the wrong side. The claims added are the side's own lines; some are plain readings (weak, harmless).
3. Item 3: 0 lost, 4 added on W1's 26 runs, all true own grants. W3 agrees on Runs 71 to 74.
4. Item 4: symmetric.
5. Items 5(a) and 5(b): TRUE. The laid-verse list is empty in 21 of 298 test calls, where the verse is named without an answer block of its own; the field is then left out, as today.
6. Item 6: Run 67's two answers now carry their own [L4].
Mirror parity and prompts: no difference from v0.73.15 in the prompts folder.

## Limits to track, not blockers
L-a to L-d of WALL-16595 (AG is taking L-b now). W1 adds: an answer-check item missing from every blind ledger counts as 0 adverse, so a MISSES on it is blocked; "I agree that the knowing bounded ..." forms in Runs 67 and 70 are still not listed (not new).

NOT RUN: any live model; the added cost of sending held items to Final Oversight.
