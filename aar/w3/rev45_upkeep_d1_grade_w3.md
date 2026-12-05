# W3 grade: W1 Revision 45 manual upkeep, draft 1

Package: aar/w1/rev45_manual/pairs_rev45_d1.json (md5 2bdcbb964a516930cb929428f5cee9ca), commit 18936cc0; W1 Wall 14399.
Checked against: candidate/rev45_trims/wf_main_rev45_trims.json at commit 35076a3a (live Main bd392e5a, W4 MATCH Wall 14396).
Written 11:03 CST 2026-12-05 while run 45606 is live; nothing posted or written to the database until it ends.

VERDICT: NOT YET PASS on two findings (F1 in 09.0, F2 in 09.8). Parts 02.0, 03.0, 06.0, 09.1, 09.3, 11.1, 11.2: PASS AND TRUE.

## Rebuild (base md5 and length read by SQL; each OLD counted and replaced on the SQL-fetched part text)
| part | base | OLD counts | result |
|---|---|---|---|
| 02.0 | 9e1ac33f 4,151 | 1 | c4e5579f 4,184 |
| 03.0 | 3d865636 7,526 | 1 | 1eefc518 8,083 |
| 06.0 | 6ae43cb7 26,660 | 1 | 35996a07 27,525 |
| 09.0 | c9ef744a 47,049 | 1, 1 | 007bf74c 48,001 |
| 09.1 | c1f85103 65,275 | 1 | b8b5f440 65,567 |
| 09.3 | 55cc5bbd 49,402 | 1 | 689e9e9d 49,857 |
| 09.8 | 5eedb4b5 35,004 | 1 | 7f74ad06 36,931 |
| 11.1 | b5b089d2 59,904 | 1, 1 | 5668970c 60,140 |
| 11.2 | 1e7d95cb 16,664 | 1 | 8ef97a1d 16,732 |
All nine bases equal the live parts. Method note: the replace ran locally on the text SQL returned, not by SQL replace.

## Findings
F1 (09.0 pair 2, FALSE AS WRITTEN). "the LIVE rules `ENF_STATUS` names are K-V, K-F, K-S3 and K-CON". ENF_STATUS (LIB 513 and 514) names fifteen LIVE rules: K-B, K-C, K-CON, K-F, K-G1, K-G3, K-G4, K-G6, K-G7, K-G8, K-N, K-S, K-S3, K-SC, K-V. Fix: name all fifteen, or drop the list and keep "K-W and K-CMT are TRIAL ... a rule it does not name counts as LIVE" (true: enfStatus, LIB 515).

F2 (09.8, PROVENANCE IN THE BODY). The new entry carries "commit 35076a3a, graded PASS Wall 14394; live Main bd392e5a, W4 readback MATCH Wall 14396", "(Wall 14386 to 14391)", "Antigravity's AAR of run 45417" and the revert file names. Part 09.8 as it stands holds no commit, no Wall number, no grade and no readback in any entry (counted: 0, 0, 0, 0); the Revision 44 entry is headed "(Revision 44, REV43-BUG45137-3; <nodes>)". These go in the engine_manual_log row. Fix: head the entry "(Revision 45; <nodes>)", keep what the engine now does, keep "Trim B was dropped, so Close Enforcer Build is unchanged" and the plain reason, cut the commit, grades, Wall numbers, readback and revert file names.

## True, checked against the code (LIB numbers are the engine's own, array index from 0; the MAP length of Cure Build, 83,840, rebuilds only on that base)
- 02.0, 03.0: assume_enforce and layb_resend read in Init Seats; cure_trial_resend widened. Cure Build, Alternate Cure Build, R2 Alternate Cure Build and Panel Cure Build 1 each filter to enfLive or enfSilent, set trial_skipped, trial_stripped, and skip with "trial-only items (0 enforced K- defects; cure_trial_resend=false)" and trial_only_skip.
- 06.0, 11.1 pair 2, 11.2: "pkgLAYB telemetry only (layb_resend=false)" stands in the seven B Build nodes and nowhere else; C1B Build line 34 passes when layer points are the only finding and layb_resend is not true; lines 37 and 41 keep the LAY note and the layer count on a round re-called for barred sentences; C2B (PIN), D3B (PLY), D4B (unanswered presses, PLY) conditions read as the entry says.
- 09.0 pair 1: LIB 1056 ("skipped LLM cure under cure_trial_resend=false (0 enforced K- defects)"), LIB 1956 and 1957 (!x.trial_skipped), LIB 2000 and 2002 (trial_stripped; 2000 in Cure Normalize and Panel Cure Normalize 1, 2002 in the two alternate Cure Normalize entries); enfTrialWhy (LIB 519) gives the "TRIAL rule (skipped LLM cure ...; it removes no seat)" reason and is in Cure Check, Panel Cure Check and both Alternate Merge Seat entries; enfSilent (LIB 517) excludes trial_skipped, so a skipped item is not silent and not in enfUncured.
- 09.0 pair 2, the rest: K-W and K-CMT TRIAL (LIB 514); an unnamed rule counts LIVE (LIB 515).
- 09.1: Enforcer Build rows filter r.rule==='K-S3'; skip text "no K-S3 item was asked (K-W is TRIAL)"; eakHas2024 (inline in Alt and R2 Alt Judge Enforcer Build) and LIB 3208 read K-S3 only.
- 09.3, 11.1 pair 1: gate __assEnf at LIB 2784, 2788, 2803, 2929, 2947, 3564; LIB 3564 needs assume_enforce and m524; LIB 3565 writes and counts AUDIT v65 only under assume_enforce; Assume Check Record holds "ITEM (TRIAL)" and "RECORD-ONLY TRIAL (pkgACX, Rev 45 Trim D2): nothing is sent back and no seat is removed.".
- 09.8 Trim D1: AUDIT v30, v31, v33 marks at LIB 2215, 2237, 2244 read "TRIAL rule: recorded only; ... it removes no seat"; Panel Cure Needed? lists K-W and K-CMT.

## NOT CHECKED
- 09.8 "12 Main nodes" and "23 library lines": taken from W4 Wall 14396; I diffed no Revision 44 library.
- 09.8 "(LIB 515 to 519 added)": the three MAP entries hold LIB 515 to 519; that Revision 45 added them was not checked against Revision 44.

RULES READ: engine manual section 0 rule as held in my note (no provenance in the body); part 09.8 HOW TO READ THIS PART; operational_doc section 29 (grading a package).
OBJECTIVE MET: in part. The nine parts would describe Revision 45 as live, except one false sentence (F1) and provenance in 09.8 (F2).

# REGRADE: draft 2 (pairs_rev45_d2.json md5 316b5c3f67fb4bfbb6713be2ddc35da6, commit 192b1163)

VERDICT: PASS AND TRUE, all nine parts.
- Only 09.0 pair 2 and 09.8 differ from draft 1 (compared pair by pair; every OLD is unchanged and counts 1).
- 09.0 result e57b28dc 48,063; 09.8 result 3e6918d9 36,689. The other seven results are those of the draft 1 table.
- F1 MET: the fifteen LIVE rules named equal the fifteen ENF_STATUS marks LIVE (LIB 513 and 514).
- F2 MET: the 09.8 entry holds no Wall number, commit, grade, readback, AAR or revert file (counted 0 each); it is headed with the revision and its nodes; the library sha stays, as another 09.8 entry carries one.
- "12 engine nodes", "23 library lines" and the three MAP entries gaining LIB 515 to 519: measured by W1 against live Revision 44 and by W4 (Wall 14396); not re-measured by me. That the three entries hold LIB 515 to 519 is checked.
RULES READ: as above. OBJECTIVE MET: yes.
