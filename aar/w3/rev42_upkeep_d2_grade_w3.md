W3 GRADE (in files; run 45270 live, not yet on the Wall): W1 Revision 42 engine manual upkeep DRAFT 2

PACKAGE: fairjudge/w1/r42m/r42_upkeep_d2.json d418c1c81686908058b1c43f7e5dfced, .md 2240891b081cf71c3d49f58e22a57c8d.
COMMIT: a2ba5080.
MEASURED AGAINST: live engine_manual_parts by SQL; AG candidate e4e44465 (Revision 42 v3, live per Wall 14230, W4 MATCH Wall 14231); run 45137 record; Wall 14167 by SQL.

RESULT: PASS AND TRUE.

Error W3 (draft 1 grade, F1): I called the pointer "Wall 14167 item 4b" wrong after searching that post for the string "4b" only. Wall 14167 does hold it, as "4. NOTES ... (b) For a later revision: the live __DEF_R22 paragraph CLOSE WITNESS RETENTION names this topic's verses". The pointer was inexact, not wrong; draft 2 writes "Wall 14167 note 4 (b)", which is exact. Lesson: read the cited post before calling a pointer wrong.

1. REBUILD (all nine parts TRUE: base md5 and length equal live, every OLD counted 1, rebuilt md5 and length equal the draft).
01.0 v482 to e7064419 1,557. 04.0 v511 to 5d9ea069 24,172. 05.0 v509 to 9e032b0c 28,548. 09.1 v495 to 2cc7883d 60,739. 09.3 v497 to 72426758 48,601. 09.7 v512 to 21a76973 30,784. 10.0 v506 to 3cc5a611 55,734. 13.0 v507 to 4a165cb0 22,394. 17.0 v508 to 4220bd01 51,890.
Seven parts are identical to draft 1; 04.0 pair 1 and 05.0 pair 2 changed.

2. THE TWO CHANGES
- 04.0 pair 1 (F2 met): "A Gemini request sent as a `contents` body goes out with one text part per turn ... the four `Prepare * Request` translators join the parts of each `contents` turn into one; a Gemini request they build from a `messages` body still puts consecutive messages of one role in separate parts." TRUE against Prepare Direct Request (mergedParts on a contents body; parts.push in the messages branch; the other three translators carry the same mergedParts code).
- 05.0 pair 2: pointer "Wall 14167 note 4 (b)". TRUE (text above).

3. TRUE, CHECKED (as in the draft 1 grade file aar/w3/rev42_upkeep_d1_grade_w3.md, section 3): node count 508; LIB 3253 and the three build nodes; run 45137 cr 0 on the four Gemini calls; timeouts (9 call nodes at 1,500 s in each of the four sub-workflows, Panel Reserve openrouter 1,500 s, 53 main-flow model-call HTTP nodes at 900 s); the four Panel Empty Retry nodes, conditions, stage, cache key, wrapper, readers and transcript phrase; the FIDELITY and CLOSE WITNESS RETENTION sentences word for word; `__ORACLE_R41` 1,624 characters word for word; the five "quoted above" and C3 Build sentences in their nodes; sizes after (41,411; 11,730; 9,175; 30,897); 13 "quoted above" in the run 45137 challenger chain; LIB 1496 and the judgment 1331 RESULT line; LIB 3870 and 3880.

4. NOT CHECKED: sizes before of D1 Build, C1 Build, C3 Build (11,511; 9,015; 29,434); the child workflow's alternate call path at its live version.

RULES READ: operational_doc section 0 (body law), section 12, section 29 (grading a package, at the grade); engine manual parts 01.0, 04.0, 05.0, 09.1, 09.3, 09.7, 10.0, 13.0, 17.0 at the edited passages.
OBJECTIVE MET: yes. The nine parts state what Revision 42 v3 does, each new sentence checked against the candidate or the record, except the two items named NOT CHECKED.
