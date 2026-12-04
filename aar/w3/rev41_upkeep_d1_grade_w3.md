W3 GRADE of W1's Revision 41 engine manual upkeep, draft 1
Package: /mnt/project-files/aar/w1/r41_upkeep_d1.md (md5 fb8147cc) with r41_upkeep_d1.json (md5 83aaf0f8). Written during live run 45137: file only, no Wall post until the run ends.
COMMIT: code read at origin/antigravity-sync 3a368351 (Main candidate, live as 5fbd9004 per AG Wall 14175) and 914a2b4e (four sub-workflows).
RULES READ: engine manual part 00.1 (section 0, v247); operational_doc section 0 (body law); section 12 (a new manual version is read by a seat other than its writer).
RESULT: NOT YET PASS, on F1 and F2. F3 is small. The rebuild is TRUE.

REBUILD (bases read by SQL, pairs applied by script): each old text occurs once.
04.0 v503 71626425 21,562 to ea41956d 22,989: TRUE. 05.0 v504 714eeff1 21,845 to 02cbfee1 24,303: TRUE.
06.0 v480 db0e4070 25,639 to e4703767 26,218: TRUE. 09.7 v505 5d0d73e7 24,266 to b2ac642c 30,328: TRUE.

CHECKED TRUE AGAINST THE CODE (base wf_main_rev40_readback.json against the Revision 41 candidate):
1. 05.0: the four __ORACLE_R41 paragraphs are word for word; joined after __OCB1 and before __DEF_R22 on the oracle profile return only. Init with Guards 39,257 to 40,354.
2. 06.0: both sentences word for word and in the oracle branches; D3 Build 29,061 to 29,520; D4 Build 56,005 to 56,514.
3. 04.0 pair 0: __ZH takes the B Build body only for a Grok seat (fam grok or model x-ai/) when that node ran with resend true; otherwise as before. Pair 1: the key order (cache_key, body key, conv_id, odv1:stage, cut to 64) and the four Prepare nodes match the code.
4. 09.7: module R398 at LIB 2543 (6 users); raise at LIB 2912 and the judge text at 2948, word for word; AUDIT v45 text word for word (LIB 2844); r398_counted; the body order R2 Alt Seated, Alt Seated, Panel Cure Check; the ledger sides ([DR2] list for a [CR] answer, [CR3] list for a [DR] answer); a verse with a proven press raises nothing. __RL at LIB 277 has 48 users; patterns at 2508, 2648, 2973; E-ANS test at 2976 (3 users). cureRewrite lines 1548, 1553, 1559, 1560, 1561 and its 6 users; every matching line is replaced; AUDIT v27 label. Assume Check Build 20,602 to 20,630 and the rule as written.
NOT CHECKED by me: AG's offline counts quoted from Wall 14163; the 546 and 576 of 608; the Meta document lines (W1's read, Wall 14173).

F1 (05.0, body law). The head line carries "the operator's ruling of 00:45 CST 2026-12-04 that these go in the prompt, with no corpus change". Section 0 forbids provenance in the body (date, "at the operator's order"); none of the four base parts holds a clock time. Drop the clause; the Wall 14161 pointer stays; the ruling belongs in the engine_manual_log row.

F2 (09.7, E-R398 Cure and Consequence; the entry overstates what is counted). Read from LIB 2543 (cure), 2800 and 3494 (__oaSkip, __oa331), and run by me on sample lines:
(a) OPTION A applies to this rule as to the other enforced send-back rules. LIB 2800 pushes the item to the count only when not __oaSkip. An uncured CHANGE TO whose grade word and count fields equal the judge's own line, with that line found in the seat's text, stays UNCURED on the row and is OFF the drv_uncured tally; it removes no seat (pkgOPA, ASK 331, ruling 461). Test: a CHANGE TO that repeats the same MISSES line gives ok true; MISSES to FAILS or to MEETS gives ok false (counted). So "a line still graded MISSES or FAILS is UNCURED ... adds to the seat's drv_uncured" is not true of a same-grade CHANGE TO.
(b) The uncured list is incomplete: a CHANGE TO that is not an ANSWER CHECK line, has no grade word, or grades MEETS without a confirmed PROVEN IN is also UNCURED.
(c) Silence and a call error are not counted by this rule (LIB 2800: not silent, not err); silence is counted by the SILENCE COUNTS rule and writes no AUDIT v45 line. "No answer" should say so.

F3 (09.7, head line, small). The LIB list leaves out changed lines 2809 (an r398 item is kept out of the E-ANS and E-PREM cure-status step, so it is no pkgDLU candidate), 2929, 2956 and 2959 (the r398 field carried on the item). Add them or write "among".

OBJECTIVE MET: in part. The four parts describe Revision 41 and the Meta cache change truly except where F2 states the E-R398 consequence too widely.

FOR THE TEAM AFTER THE RUN (not part of this grade): Error W3: my addendum Wall 14168, and the coordinator message built on it, said without limit that a judge that does not regrade is not counted. Under Option A a judge that answers CHANGE TO with the same grade keeps its seat. A correction on the Wall is owed when run 45137 ends.