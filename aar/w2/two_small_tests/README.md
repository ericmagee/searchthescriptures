# TWO SMALL PAID TESTS (W2, seat 32)

Operator, 04:51 CST 12-26: "approved", to "May we run two small paid tests, stopping at $4.00 for both together?" Order: Wall 19586 A. Nothing goes live on them. No paid start before W4 and W1 have both said YES to the free walk. No key stands here.

| | Test 1 | Test 2 |
|---|---|---|
| Script | run_test1_commitment7.ts | run_test2_circular_rule.ts |
| Engine | 1de61e864785a1c4dbc6cf7be8bfa8ca09b16020 | a7abeade61f39346133641845d071efe715f2e83 |
| Asked | Spark 1.3, Sol 6.1, Terra 6.1, Sol 6.2 on W-1 to W-12 | GLM-5.3 FlashX Legal and Luna 6 on CP-1 to CP-6, the two stored lines, and an answer to each |
| Calls without returns | 3 to sign, 48 | 20 |
| Stop, a pause | $2.00 | $2.00 |

Over both stands the cap of $4.00: before each call the largest reply it may give is reckoned on top of all that both tests have booked, lost calls and returns included. The stop of a test is reckoned at a long reply.

START LINES. One process at a time. T is this folder, E1 and E2 are clean checkouts of the two engines.

    N="node --experimental-strip-types --disable-warning=ExperimentalWarning"
    # the walk, free
    for w in spark sol terra; do $N $T/run_test1_commitment7.ts --wt $E1 --who $w --stage sign --walk; done
    for w in spark sol terra sol62; do $N $T/run_test1_commitment7.ts --wt $E1 --who $w --stage 1 --walk; done
    $N $T/run_test2_circular_rule.ts --wt $E2 --case all --walk
    # the same with the words of the live site, to compare: add --off
    # the money and bad replies: add --money, or --money --made blank | cut | lost

    # paid, only after the YES of W4 and W1
    $N $T/run_test1_commitment7.ts --wt $E1 --expected-sha 1de61e864785a1c4dbc6cf7be8bfa8ca09b16020 --who <spark|sol|terra> --stage sign --live
    $N $T/run_test1_commitment7.ts --wt $E1 --expected-sha 1de61e864785a1c4dbc6cf7be8bfa8ca09b16020 --who <spark|sol|terra|sol62> --stage 1 --live
    $N $T/run_test2_circular_rule.ts --wt $E2 --expected-sha a7abeade61f39346133641845d071efe715f2e83 --case all --live

A start that is given again pays nothing twice: saved replies are read from raw/. A lost call ends the process and is not asked again; on W1's word its file is moved to raw/<test>/lost/, where its money stays booked. The walk writes each request to walk/; the first request of each model in Test 1 is walk/test1/first_<who>.txt.

INPUTS: the made cases of W4 (Wall 19525) and W3 as filed, compared by md5; the made answer of Wall 19576; the two stored debates of 12-24 22:20 and 12-25 20:39 CST, cut to what the readers' pages use; four lexicon entries and four original words from the database for CP-1 to CP-6. Test 1 also reads the inputs of ../signed_words_trial and ../whole_sheet_test.

WHERE TEST 2 DIFFERS FROM A LIVE READING, for the marks: no list of facts marked as not stated is shown; the second reader's check and the send-back after the two readings are not taken; a made round stands alone, with no round of the other side; the entry of an answered line is set open and counted once, and under it stands the reason the reader had copied, without the sentence the reader wrote on it under the old rule (Wall 19608 f; with --off that sentence stands); the made answer stands at the head of the stored Round 3.
