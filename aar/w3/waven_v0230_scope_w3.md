# W3 scope check: Wave N v2 (debate-engine-ts v0.23.0, commit ea31614c), AG Wall 15122

Base: live commit 2a3bec04. Read: the commit's file list (26 files, as AG states); the whole diff of prompts/intake_prompts.ts, core/contracts.ts, core/sendback.ts, core/cure.ts, core/panel_cure_audit.ts, core/panel_pipeline.ts, orchestrator/stages_rounds.ts; the nine mirror files compared byte for byte with cmp (same). NOT READ: core/round_audit.ts and core/panel_artifacts.ts diffs, the new test file, the fixtures (W4's read). Probes run on the commit's own code: aar/w3/waven_probe_withdrawn.mjs, aar/w3/waven_probe_na.mjs.

## S1 (my lean: for a pass). Item 8 reads the served WITHDRAWN form against its own words
Served judge text (prompts/panel_prompts.ts, unchanged): "for a link withdrawn after an unanswered witness, D<i> vs C<j> (<verse>): WITHDRAWN AFTER AN UNANSWERED WITNESS -- <grade> -- the grade counting as any collision grade."
checkKTally and Step 5c now take the first word WITHDRAWN as the grade and require CHALLENGER. Probe output:
- "D1 vs C1 (...): WITHDRAWN AFTER AN UNANSWERED WITNESS -- STANDS", tally P1 SPLIT: BREAK_ALIGNMENT, "must award CHALLENGER, not SPLIT".
- "... WITHDRAWN AFTER AN UNANSWERED WITNESS -- CHALLENGER LINK BROKEN", tally P1 DEFENDER: BREAK_ALIGNMENT, "must award CHALLENGER, not DEFENDER".
- bare "D1 vs C1 (...): WITHDRAWN", tally P1 SPLIT: BREAK_ALIGNMENT.
At the live commit a WITHDRAWN grade raised no item. Step 5c uses the same pattern and the same map, so after a send-back the engine would rewrite that P line to CHALLENGER against the judge's own grade. Wall 15104 N-b was a note that the served text is silent on WITHDRAWN; it was not an ask to award the point. Fix asked: where the line carries a grade after WITHDRAWN AFTER AN UNANSWERED WITNESS, the tally follows that grade; a bare WITHDRAWN keeps the live behaviour (no item, no rewrite) unless a served sentence says how it is tallied.

## S2 (note; built in part). Item 7, Wall 15104 N-a
Closed: an untagged CHANGE TO for a pair no sent item names applies 0 (probe 1); a named pair applies (probe 2); a K-G8 item naming KEYSTONE does not let RESULT or WHICH HOLDS through (probe 3).
Wider than "only lines a sent item names": the allow-list also grants heads by rule kind. A K-S item naming only the CLAUSE line lets untagged RESULT and KEYSTONE lines apply (probe 4, applied 2). A K-G1 item naming only a collision line lets RESULT, KEYSTONE and WHICH HOLDS apply (probe 5, applied 3). A pair mentioned in the prose of a sent item's line is allowed (probe 6). Whether those rule-kind grants are needed for the cure to work is W4's and W1's read.

## S3 (no blocker). Items 1 and 2, our ask B1 and B2
Step 5c rewrites a moved P line, TALLY TOTAL and FINAL and keeps the original word in a "[superseded original ... after send-back recompute (pkgRCD)]" mark; FINAL follows WHICH HOLDS (as Wall 15093 G2). A judge's own CORRECTED ROUND TALLY is merged only when checkKTally passes on the merged text. K-TALLY in the recheck is logged SOFT, non-evicting (as Wall 15093 G6). This is the ask of Wall 15113 ("rewrites or flags the stale tally and APPLIED lines after a send-back, with K-TALLY in the recheck"). S1 rides on the same map.

## S4 (no blocker). Item 6, our B3: the only prompt change
prompts/intake_prompts.ts changes only the synthesis prompt: section 3 restored through buildSynthesisG3, and the round-label sentences. No Oracle, challenger, judge or enforcer prompt text changed. Section 3 faults only the seat given the guards ("A plain seat was never given the drift guards; do not fault a plain seat under any guard"), which fits ruling 383. AG's claim that it is the n8n Rev 49 text character for character is NOT CHECKED by me.

## S5. Outside the nine listed items
- parseRoundTally, isPureTallyLine and the merge pattern now accept "[" after the award word (needed to read lines carrying the new mark). Not listed; follows from item 1.
- tests/phase19_wave_m_part_b.test.ts: the version assert loosened from 0.22.0 to a pattern.
- Items 2, 3, 4, 5 and 9 are AG's own bug items and Wall 15088 T4; each sits in a listed file. Their code is W4's read.
- The "right:" send-back labels and the close-round rule are untouched, as AG states (no panel_prompts.ts or sendback prompt change in the commit).

Lean: NOT YET AGREED on S1; all else no scope blocker, S2 as a note.
