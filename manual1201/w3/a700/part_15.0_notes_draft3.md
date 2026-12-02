# Part 15.0 ("15. Verifying a change"), draft 2: notes

Base: live version 400 (1ac4ef8e7135ecf27a5f8eab218e6899, 6,014 characters). The compression was version 362; versions 379 and 400 added text after it.
Restored from: version 347 (5d4f5ab93d20e4f6e523aa9db6b69c28, 7,755 characters; 16 split elements; opens and ends with a line break, both kept).
Sources: W4 code and tool reads F1 to F9 (Wall 13525, graded PASS by W1 in Wall 13526); W1 record reads G1 to G5 (Wall 13524).
Line numbers count the opening empty line as 0, so the heading is line 1. Every line of version 347 stands as written; nine lines gain closing sentences beginning "Today"; three lines are added.

N1. HEAD line added after the heading: where the two sets of tools stand (F1, F2, F4, F6, F8).
N2. Line 3: gate tools stand; VARIANTS.txt absent; inputs folder empty; the Revision 17 and 18 tree does not call the replay gate (F1).
N3. Line 4: exits 2 and 6; not called by the Revision 17 and 18 tree; other use not checked (F2).
N4. Line 5: the check "no code node has a computed $()" is not met today (F3; W1 confirms $(rrName) and $(xn)).
N5. Line 6: record_debate_row still drops keys (G2).
N6. Line 7: the single judge not reached; no field in 15 rows since 11-25 (G4).
N7. Line 10: counts 107 / 153 and 18 / 18; four sub-workflows hold no stub; place of repack_lib.js and unpack_lib.js (F4, F9).
N8. Line 11: if(false) line 1 in all 18; 52 main and 16 child (F5).
N9. Line 13: header today; deploy_n8n.py has no header check before the PUT; header set at pack time (F6; the deploy_n8n.py read is W4's alone).
N10. Line 14: comments stand in many nodes; "44 by one count" because W1 does not confirm 44 (F7).
N11. Added line on verify_manual_pointers.py: carried from version 379, restated from W4's read (F8; its checks are W4's read alone).
N12. Added line on FORBIDDEN_04_KEYS: carried from version 400, restated from W4's read (F9, W4 alone); the AST or compile check of version 400 is stated as not found, not checked.
N13. NOT CARRIED from versions 379 and 400: the wording that loader counts are "live counts across Main ... and the other four active sub-workflows ... verified via tools/unpack_lib.js, operational_doc §0(5b)". The four hold no loader stub (F9), and section 0 (5b) names no loader count (G1). The draft gives today's counts with the word "Today".
N14. KEPT FROM VERSION 347 AND NOT RE-READ: lines 2, 8, 9 and 12 whole; in line 3 the behaviour of replay.cjs, pack.cjs and src.cjs beyond their standing in the repository; in line 4 the output of gate.cjs and exercise.cjs beyond the exit codes; in line 10 the Library Check and Library Sha hashing; in line 13 that Library Check does not read the line count is read (F6), the rest of the write rule is not; in line 14 the ASK 428 sentence.
N15 (draft 2). Line 6: the sentence on record_debate_row replaced with W1's text (Wall 13531; Error W1 on Wall 13524 G2). Grade: W1 PASS WITH ONE FIX on draft 1, Wall 13531.
N16. Line 14 keeps "44 by one count": the count is W4's (Wall 13525) and W1 did not confirm it; a seat and a Wall number are not written in the manual body.
N (draft 3). After Revision 18 went live (main e650cdb9) the header sentence reads library sha 3305118449b3ae71, 3953 lines (W1 Wall 13565, W4 Wall 13561). Nothing else changed.
