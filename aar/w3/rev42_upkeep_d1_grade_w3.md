W3 GRADE (in files; run 45270 live, not yet on the Wall): W1 Revision 42 engine manual upkeep DRAFT 1
Written 11:55 CST 2026-12-04 (DB clock).

PACKAGE: fairjudge/w1/r42m/r42_upkeep_d1.json 031032090baec4b466adaeb4725cdac0, .md 4dd370681bce4adf88cf323eeefd7334 (Wall 14233).
COMMIT: c080b8ac.
MEASURED AGAINST: live engine_manual_parts by SQL; AG candidate e4e44465 (Revision 42 v3; library sha be8d0cd582e7d93c recomputed from the candidate = the live receipt Wall 14230; W4 MATCH Wall 14231); run 45137 record by SQL.

RESULT: NOT YET PASS. Two small corrections (F1, F2). Everything else TRUE.

1. REBUILD (all nine parts TRUE): base version, md5 and length equal live; every OLD counted 1 in its base; the rebuilt md5 and length equal the draft.
01.0 v482 to e7064419 1,557. 04.0 v511 to 1c1a4569 24,021. 05.0 v509 to 42488db7 28,545. 09.1 v495 to 2cc7883d 60,739. 09.3 v497 to 72426758 48,601. 09.7 v512 to 21a76973 30,784. 10.0 v506 to 3cc5a611 55,734. 13.0 v507 to 4a165cb0 22,394. 17.0 v508 to 4220bd01 51,890.

2. FINDINGS
F1. 05.0 pair 2 (CLOSE WITNESS RETENTION): the pointer reads "Wall 14167 item 4b". Wall 14167 is the team reply on Revision 41 and holds no item 4b (position of "4b" in its body: 0). Item 4b stands in Wall 14197. Correct to 14197.
F2. 04.0 pair 1, first sentence: "A Gemini request goes out with one text part per turn". True of a `contents` body (LIB 3253 appends to the last text part; the four Prepare translators join rawParts when more than one). In the translators' `messages` branch, consecutive same-role messages are still pushed as separate parts (contents[last].parts.push({text: txt})). Say "A Gemini `contents` body goes out with one text part per turn", or state the limit.

3. TRUE, CHECKED
- 01.0: Main has 508 nodes.
- 04.0 pair 1: LIB 3253 text as described; the same text stands in Panel Build, Reserve Build and Build Independent Verdict; run 45137 call_costs cr = 0 on Panel Reserve direct and Panel Cure Call 3 (gemini-4-neon), R2 Alternate Call and R2 Alternate Cure Call (gemini-4-argon).
- 04.0 pair 2, 09.7, 17.0: 9 HTTP call nodes at 1,500,000 ms in each of the four sub-workflows; Panel Reserve openrouter 1,500,000; 53 main-flow model-call HTTP nodes at 900,000 (round, B, G, QR, Synthesis, Diagnostic and Verdict Call openrouter, Enforcer and Close Batch Rest).
- 04.0 pair 3, 10.0 pairs 1 and 2: the four Panel Empty Retry nodes and their wiring; the retry conditions (no error, no text, not length or MAX_TOKENS); stage panel_empty_retry; cache key <run token>:judge:<seat>; OpenRouter wrapper with ttl 1h for anthropic/; Panel Judge 1 to 3 openrouter read Panel Empty Retry Collect when executed; the transcript phrase "the call was repeated once on its empty reply" (Format Markdown).
- 10.0 pair 3: Cure, Alternate, Panel Reserve direct and Panel Empty Retry Call are sub-workflow calls (1,500 s).
- 05.0 pair 1: the FIDELITY sentence stands word for word; "nomizo" count 0 in Init with Guards.
- 05.0 pair 2: the CLOSE WITNESS RETENTION text stands word for word.
- 05.0 pair 3: `__ORACLE_R41` is 1,624 characters; its four paragraphs equal the draft's quotation word for word.
- 05.0 pair 4: each quoted sentence counted 1 in its node (Init with Guards twice, D1 Build, C1 Build, C3 Build), in the place stated; sizes after: Init with Guards 41,411, D1 Build 11,730, C1 Build 9,175, C3 Build 30,897; run 45137 challenger round 1 holds 13 "quoted above", all in the DECLARED CHAIN before any verse is quoted.
- 09.1, 09.3: LIB 1496 as described (no change sent to RESULT, no RESULT DIFFERS, line readable; tag, DEFENSE STANDING where present, CHALLENGE STANDING rewritten); judgment 1331 RESULT line ends "BROKEN-1, CHALLENGE STANDING COLLAPSED." while its CHALLENGE STANDING line and column read PROP-DEPENDENT 3.
- 13.0: LIB 3870 lists Panel Empty Retry Collect; LIB 3880 costs attempt1_response when it carries usage, key panel_attempt1:<slot>:<reply id>.

4. NOT CHECKED
- Sizes before of D1 Build, C1 Build and C3 Build (11,511; 9,015; 29,434).
- The child workflow's alternate call path (child unchanged; not read at its live version).
- Body law beyond pointers: the draft's Wall pointers follow the form already in part 05.0.

RULES READ: operational_doc section 0 (body law), section 12, section 29 (grading a package, at the grade); engine manual parts 01.0, 04.0, 05.0, 09.1, 09.3, 09.7, 10.0, 13.0, 17.0 at the edited passages.
OBJECTIVE MET: in part. The draft brings nine parts to Revision 42 v3 truthfully except F1 and F2.
