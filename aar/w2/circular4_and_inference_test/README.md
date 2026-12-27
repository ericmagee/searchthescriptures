# ONE SMALL PAID TEST: THE CIRCULAR RULE DRAFT 4, AND THE RAISED INFERENCE (W2, seat 32)

Price and shape: Wall 19794 D. YES to the shape: W1 (19795 B 2), W4 (19798 C), AG (19800 B 3). NO PAID START before W4 and AG have marked the script, the walk and PASS_MARK.md, the operator has said yes, and W1 has released it on the Wall. Nothing goes live on it. No key stands here.

| | |
|---|---|
| Script | run_test.ts, the script of the first circular test (../two_small_tests/run_test2_circular_rule.ts) with the changes below |
| Engine | c03dbc4c05e4eb50e8a37c37f76a2f5c40abfa98, branch circular-rule-draft4-w2 |
| Switches | the live ones and the working list of that commit; CIRCULAR_RULE_DRAFT3_ENABLED, CIRCULAR_RULE_DRAFT4_ENABLED and LINK_QUESTION_RAISED_ENABLED on |
| Asked | GLM-5.3 FlashX Legal and Luna 6 (Parts 1 to 3), Terra 6.1 (Part 4) |
| Calls without returns | 20 + 8 + 12 + 12 = 52, and in Part 2 up to four link questions |
| Cost | about $1.21 by measured costs; $2.37 if every reply were as long as the longest of the last two debates |
| Stop | $2.50, never passed: before each call the largest reply it may give is reckoned on top of all that is booked, lost calls and returns included |

CHANGED AGAINST THE FIRST SCRIPT
1. The rule under test is draft 4 on draft 3, with the raised inference. Each request is refused if a sentence of the new words lacks on it or an old one still stands.
2. New cases: READ-A3, READ-A4, READ-B3, READ-B4 (both admins on a stored debate, then the engine's link question on what the first admin raised, as live); MI-1 to MI-4 (the made cases of W4, Wall 19798 D, copied by program; the link question is asked in any case); KEY-A and KEY-B (the engine's sort and keystone question, with the readers' stored agreement, so that nothing is signed again).
3. One stop. The two calls of Terra 6.1 that are out together share one record of the line, so a failed one is booked whole.

MADE BY W2, FOR THE MARKS: the round around each case of W4, "DECLARED CHAIN (<side>, answer: <YES or NO>)", one keystone, numbered "1." as the debaters write their chains, whose declared line is the step without "I infer that" (so the page prints each side's own sentence of answer, both sides alike: Walls 19823 and 19825 C), then "LINK <C1 or D1> (keystone)" and W4's rows to the letter.

WHERE IT DIFFERS FROM A LIVE READING: the ledger is empty at the start of each case; no list of facts marked as not stated is shown to the admins; the second admin's check and the send-back after the two readings are not taken; a made round stands alone.

ORDER OF THE PAID CALLS: `--case all` begins with Part 4, whose replies are the dearest, while the most money is left.

START LINES. One process at a time. T is this folder, E1 a clean checkout of the engine.

    N="node --experimental-strip-types --disable-warning=ExperimentalWarning"
    # the walk, free; --off gives the words of the live site; --money, or --money --made blank | cut | lost, the money and bad replies
    $N $T/run_test.ts --wt $E1 --case all --walk

    # paid, only after the release: the same line with --expected-sha c03dbc4c05e4eb50e8a37c37f76a2f5c40abfa98 --live in place of --walk

Each raw reply is saved in raw/ before it is read, and is never paid twice. A lost call ends the process and is not asked again without W1's word.

INPUTS: the made cases of W3 (md5 checked) and W4; the made answer of Wall 19576; the two stored debates, cut to what the readers' pages use (two_stored_lines, two_stored_debates; the second also holds the stored outcome, which stands in the report and on no page); eight lexicon entries and eight original words from the database.

THE WALK, 12-26: 60 requests with made replies, every check passed, with the new words and with the live ones. Beside the live words only the places of the three rules differ. The money: all replies at their longest stop at $2.45; a blank, a cut and a lost reply end as they should.
