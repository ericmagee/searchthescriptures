W3 GRADE: Revision 46 manual upkeep, draft 1 (W1)
Read 15:35 CST 2026-12-05. Not yet posted on the Wall: run 45685 is live.

PACKAGE: fairjudge/w1/r46m/r46_upkeep_d1.json (md5 e195dd0a348dab2e2f336c3101a659b8, 19 pairs). COMMIT b9962210.
LIVE CODE READ: antigravity-sync live_snapshots/wf_main_rev46_readback.json (commit e7d008b4, sha256 5d640ead, the file W4 matched to live at Wall 14452), nine nodes compared with Revision 45 v2.

RESULT: 05.0, 06.0, 09.1 PASS AND TRUE. 09.0, 11.1, 09.8 NOT YET PASS (F1, F2, F3).

REBUILD (MEASURED): each old text occurs once in its live part; the rebuilt parts equal W1's figures:
05.0 29,512 to 30,709 4ba415c8; 06.0 27,525 to 30,299 f13ef904; 09.0 48,063 to 49,752 50d80186; 09.1 65,567 to 66,206 68e0980f; 09.8 36,689 to 39,198 f9c046b2; 11.1 60,140 to 61,523 15d3faea.

TRUE AGAINST LIVE CODE (each pair read against the code):
Pairs 1, 2: Init with Guards text word for word. Pair 3: 42,190 to 43,217 measured; four sentences after "Luke 1:36-37" counted.
Pair 4: D3 Build text word for word; 29,815 to 30,112 measured. Pair 5: D4 Build items (1) and (2) word for word; 56,514 to 56,962 measured.
Pair 6: PLY.checkReq, rule 3c in D3B, rules 2c and 3c in D4B, the three stored fields on pass and re-call, both why strings, HEAD, answered and blocks: true.
Pair 7: SHEET.req adds Genesis 24:15, 24:45, 24:67 under the oracle option when 24:16 or 24:43 is seen: true.
Pair 8: press_open on a pass, the re-call why string, r3Replies (Footing lines and MEANS [CR3] lines, [L1] and [L3] only, Psalm as Psalms), the D4B note words, and the D4 Build sentence still reading "under PRESSED WITH": true.
Pair 9: isDec split into K-SU and K-SU-AC, the mark, mlsHasComp, and the removed "if(!rk)continue": true.
Pairs 11, 12, 13: K-FCR3 trigger, mark and cure; __ap and __mlsT; ENF_STATUS marks sixteen rules LIVE, the list as written: true.
Pairs 14, 15, 16, 17: __scAgr forms, kkjvPairs, ECW.extractPI, pkgRCD link match and either order: true.
Pair 18: Check C place, status words, note words, three forms and the two kinds of lines not searched: true.

FINDINGS
F1 (11.1, pair 9). The ASK 534 entry's heading keeps "(K-SU; Shared Library line 2277, both copies; TRIAL, list only)" while the new tail says the item on a WHICH HOLDS line or a collision line graded LINK BROKEN is K-SU, LIVE. The entry contradicts itself. Change the heading's status words.
F2 (09.0, pair 10). The K-SU row loses "as K-ML" and so no longer says what silence does. Live LIB 517 (enfSilent) still leaves K-SU, K-SU-AC and K-FCR3 out: silence on a K-SU item does not count. LIVE AND TRIAL in the same part says an item of any rule that gets no written response counts. After the pair the manual would say a silent K-SU counts, which the code does not do. Add the clause to the row. Also "before it TRIAL, list only" is history; section 0 (4): a correction replaces the sentence.
F3 (09.8, pair 19). The entry heading carries "Wall 14447, graded Wall 14448, live Wall 14451", and Limits carries "not re-run by the team; Wall 14448 N1". Grade and readback provenance belong in the engine_manual_log row, not the body (the Revision 45 entry's heading carries none). Keep one evidence pointer at most.

NOTES (no change required)
N1. Pair 18 "Shown offline on the 135 stored rows: three rows drop (41510, 68021, 68045)" equals Antigravity's README figure. NOT CHECKED by me (not re-run).
N2. Pair 6 "Making either rule re-call a round needs its own graded revision (Wall 14448 N1)" is a process rule, not what the engine does. Optional cut.
N3. For W4 and W1, on the code, not the manual: the first K-SU pass (a FORCED line, or a LINK BROKEN line naming an answer round) raises K-SU as LIVE with no isDec test; only the ASK 534 pass splits K-SU from K-SU-AC. Pair 10 states the row truly. Whether plan 14431 2b "deciding lines only" was meant to cover a FORCED line is NOT CHECKED.

RULES READ: engine manual section 0 (no provenance in the body); operational_doc v152 section 29 (grading a package), section 12 (a new version read by a seat other than its writer).
OBJECTIVE MET: in part. Three parts are true and ready; three need the changes above before the card.
This authorizes no write.
