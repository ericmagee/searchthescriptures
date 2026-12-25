# Rev 35 v3 + 36 + 37 v2: engine manual upkeep, draft 1 (W1)

Live: Main 4dff7b03, 500 nodes (AG receipt Wall 14033; W4 MATCH Wall 14034). Pairs: r35_upkeep_d1.json (exact old/new text).

| Part | Base (version md5 length) | Result md5 length | Pairs | Change |
|---|---|---|---|---|
| 01.0 | v471 3135f50a 1,557 | b9dbbcc1 1,557 | 1 | 499 -> 500 nodes (Get Early Alternate Save added) |
| 09.0 | v481 dec1abb6 42,807 | e63b9838 43,765 | 2 | K-G7 row: FORCED-pair skip (W3 scope note (a) stated); K-G4/K-G7 cure writes the FORCED line unless one stands for the pair; quoted text removed before the unanswered-wording tests of K-G1/K-G4/K-G7 (BUG-44708-3, 3a). S-E: sentence split after closing marks; negation read in the same clause (BUG-44708-6) |
| 09.1 | v473 91dd5e11 59,417 | 15cae112 59,912 | 2 | Gemini body.contents read by E-UNG, E-MNP, E-PAB, E-IMP, E-LAY, ABSENCE GRADES, send-back guard and reply reader, gate, late gate, follow-up (BUG-44708-1). E-COL reads judge text only, not unmerged cure replies (BUG-44708-8) |
| 09.3 | v440 57140f7a 47,019 | 09108574 47,695 | 1 | E-GATE B7: new-contradiction skip under an applied E-ASSUME item; CL CHANGE TO accepted when the count moves off the contradicted verse to another; segClean/gRefs (BUG-44708-2) |
| 09.6 | f52f66e4 45,205 | cd89465b 45,314 | 1 | DECLARED CHAIN heading read in any case (BUG-44708-7) |
| 10.0 | v446 6a3b80bb 53,467 | 41776529 53,495 | 1 | Path: Derive Outcome -> Get Early Alternate Save -> Panel Done |
| 11.0 | v456 e2e44821 41,679 | 9b9b5081 41,705 | 1 | Supabase account nodes 18 -> 19 (Get Early Alternate Save) |
| 11.1 | v461 27523c4c 59,611 | c071f466 59,738 | 1 | vp524Verses: dash between reference and quote; en-dash range (BUG-44708-9) |
| 13.0 | v479 aeb4418d 19,645 | a2429ebd 20,825 | 1 | Rev 37 cost capture: cc_calls/__cc_carried, __a379_passes, Get Early Alternate Save, dedupe key (BUG-44708-5) |

Measured by SQL dry run: every old text occurs exactly once in its base; results above are md5 and length after the pairs.

Checked by me in code (stack a09f44e3 vs base 03f82822): LIB 532, 786-787, 850-851, 1302-1303, 1752, 1953, 2094-2095, 2393-2394, 2495, 2508, 2886-2890, 2912, 2926, 3480, 3859, 3870, 3879-3880; nodes Build Save Body 205-206, Assume Check Build 26/37/38, Judge Enforcer Build MAP part 21 (__ecfJ); Get Early Alternate Save node, credential and wiring; credential counts 41/18 -> 41/19. E-MNP, E-PAB and E-IMP: each reads the contents-aware __pt in Send Back Build as assembled from MAP.

Pending Rev 33/34 write (waits on the operator's word): changes 06.0, 08.0 and 09.1 (CLOSE-ROUND NUMBERING CHECK). None of its anchors overlap these; if it is written first, 09.1 base md5 changes and the 09.1 pairs still apply once each (to be re-measured at write).

Not in the manual by design: the __ccErr list (its output was not traced; not claimed). BUG-44708-4 (stand()) was removed from the stack; nothing to document.
