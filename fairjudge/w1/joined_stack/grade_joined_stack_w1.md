GRADE: PASS for each of the four commits, on every part W1 did not write
COMMIT: ee51f6ae9, 9457ae581, c5728d487, b6bb9430f (branch joined-stack-1223-review, on live ccb0a7cec, in that order)
GRADER: W1. Code read by W3 and W4. The three edits W1 wrote in c5728d487 were graded PASS by W3, and the layers text W1 wrote in b6bb9430f by W3 (WALL-17495).

RULES READ: operational_doc sections 27 and 29; FTP Vol 1 chapter 2.
OBJECTIVE MET: in part. The code does what was ordered. No debate and no live model has run with any of the four.

## 1. Same change as graded before
- ee51f6ae9 (word sheet): identical patch to 477098950.
- 9457ae581 (CLASS 3 entry stands): ea174c8fa, with only surrounding lines different, and one new test (C3-4) that the held word and the list of objected lines are both kept.
- c5728d487 (debater posture): identical patch to 9bc77986e.
- b6bb9430f (layers for readers and enforcers): b5f73ef6f, with one import joined, and tests changed to expect the comprehension line and the layers together.

## 2. Suites, whole copy, node, against 2a06a400b, the version live before ccb0a7cec (557 lines, 48 not ok)
| Commit | Lines | Not ok | Lines lost |
|---|---|---|---|
| ee51f6ae9 | 565 | 48 | 0 |
| 9457ae581 | 569 | 48 | 0 |
| c5728d487 | 573 | 48 | 0 |
| b6bb9430f | 582 | 48 | 0 |
The 48 are the same 48 names at each step. The run of ee51f6ae9 held one stale test file from an earlier tree, which added no line to its count.

b6bb9430f again with the switches:
| Switches | Lines | Not ok |
|---|---|---|
| layers ON | 582 | 48, the same |
| CLASS 3 ON | 582 | 56 |
| both ON | 582 | 56 |
The 8 added are tests that assert the CLASS 3 switch is OFF or that the old text is served (phases 88, 90, 91, 94, 97, 98, 99, 104). The first failing check in each was read. The checks that stand after it in the same test did not run with the switch ON.

## 3. Engine and mirror
The core, orchestrator and prompts folders are the same in both copies at b6bb9430f. Four main files checked at the two commits before it.

## 4. His orders
- 07:42 "if the counter part doesn't object it's a go": MET IN PART, for CLASS 3 alone, once its switch is ON.
- 10:41 layers at every decision: MET in the code, once its switch is ON.
- 18:09 same posture and ban for both debaters: MET once live.
- 18:25 both items in: the first is live, the second NOT MET until live.

## 5. Limits
1. No live model has been called with these texts.
2. The CLASS 3 lock is on the line, not the word. A rewritten line is a new line.
3. When a reader leaves its layers out, the lack is only recorded.
4. With layers, GLM entered three false circular steps against the Oracle in an earlier test. First thing to read in the next debate.
