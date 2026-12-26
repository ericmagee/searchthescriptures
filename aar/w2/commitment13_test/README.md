# COMMITMENT 13, DRAFT 3: THE SECOND PAID STAGE OF THE JUDGES' NEW SIGNED WORDS (W2, seat 32)

Operator, 06:46 CST 12-26, card: "Yes, build it and test it", to "Approve the new sentence and a second paid test, stopping at $2.50?" Order: Wall 19702 A. Nothing goes live on it. No paid start before W4 and W1 have both said YES to the free walk and W1 has released it on the Wall. No key stands here.

| | |
|---|---|
| Script | run_commitment13_test.ts, the script of the first stage with the changes below |
| Engine | 0cd8671e41d0e66ff4db5ed62a5483ed1793766b, branch signed-words-w2 |
| Asked | Sol 6.2, Sol 6.1, Terra 6.1, Spark 1.3 on W-1 to W-12, one run each |
| Calls | 3 to sign, 48, and the returns |
| Stop | $2.50, never passed: before each call the largest reply it may give is reckoned on top of all that is booked, lost calls and returns included |

CHANGED AGAINST THE FIRST STAGE
1. The engine: Commitment 13 and the heading, joined with repairs-found-w2 a995c2f85. From b4c0b8958 to 0cd8671e4: the five page faults of P2-1 to P2-5 mended (Walls 19727, 19728 C, 19730). The script itself is unchanged.
2. Each request is refused if "textual exclusion" stands in it, if Commitment 13 does not stand once on a judge's page, or if its text is not the one of the operator's yes (md5 of each of the two texts).
3. A judge's decision without its sentence or its layers goes back once more, by the engine's own check and page (findJudgeDecisionsMissingLayers, buildJudgeLayersSendBackPrompt), after the return for the form. Report: `sentence_sent_back`, `third_reply`.
4. One stop, $2.50. The cases are the same file (md5 02cf55eeb7ead0e98ad117651f3d057a).

ORDER OF THE PAID CALLS: Sol 6.2, Sol 6.1, Terra 6.1, Spark 1.3. The dearest replies come while the most money is left, so the reckoning above does not pause the test early.

START LINES. One process at a time. T is this folder, E1 a clean checkout of the engine.

    N="node --experimental-strip-types --disable-warning=ExperimentalWarning"
    # the walk, free; --off gives the words of the live site; --money, or --money --made blank | cut | lost, the money and bad replies
    for w in sol terra spark; do $N $T/run_commitment13_test.ts --wt $E1 --who $w --stage sign --walk; done
    for w in sol62 sol terra spark; do $N $T/run_commitment13_test.ts --wt $E1 --who $w --stage 1 --walk; done

    # paid, only after the release: the same lines with --expected-sha 0cd8671e41d0e66ff4db5ed62a5483ed1793766b --live in place of --walk

Each raw reply is saved in raw/stage2/ before it is read, and is never paid twice. A lost call ends the process and is not asked again without W1's word.
