# UNFINISHED JUDGE SHEET: CHANGED LINES BESIDE DRAFT 3 (W2)
Commit aa997d7e18636e430680dc2c6cd2dbf3b64ad388, branch unfinished-sheet-w2, parent (live) 6ec7bebc9f4eab4d32ba337f7914f658901231bd.
Items are those of section 2 of missing_parts_words_w1_d3.md (git 413241720). Line numbers are of the new files in supabase/functions/debate-engine-ts. vercel-dashboard/engine holds the same files, byte for byte.
Read stages_panel.ts with: git diff -w --color-moved 6ec7bebc9 aa997d7e1 (the end of the second judging moved into an inner function, words unchanged).

| File | New lines | What | Item |
|---|---|---|---|
| core/verdict_ledger.ts | 338, 3964 | field; the shared test in the count of outcomes | 2.4, 2.9 |
| core/verdict_ledger.ts | 4085, 4233 to 4236, 4246 | the judge's own note printed on the page | 2.2 b |
| core/verdict_ledger.ts | 6725 to 7042 | switch; isSeatNotCounted; dropConflictingDuplicateGrades; findUngradedChecklistItems; the NOT COUNTED line; reading of the reply, also when cut off; applyUnfinishedSheetReply | 2.8; 2.4; 2.2 a; 2.1; 2.3; 2.2 c; 2.2, 2.2 d |
| prompts/panel_prompts.ts | 66, 1435 to 1468 | the message of section 1, copied by string | section 1 |
| orchestrator/types.ts | 85, 441 to 446, 451 to 461, 611 | stage name, fields, report, alternate phase | 2.1, 2.5, 2.9 |
| orchestrator/runner.ts | 39, 123, 434 to 436 | the stage | 2.1 |
| orchestrator/stages_panel.ts | 175 to 179, 196, 277, 309 | imports | 2.1 |
| orchestrator/stages_panel.ts | 1371, 1375 | no spare for a sheet not counted | 2.4 |
| orchestrator/stages_panel.ts | 1390, 1406 to 1412, 1414, 1419, 1442 | the page keeps the line and the note | 2.3, 2.2 b |
| orchestrator/stages_panel.ts | 1879 to 1883, 2172, 2245, 2273, 2287 | no grade filled in by code with the switch ON; conflicting duplicates have no grade | 2.2, 2.2 a, 2.7 |
| orchestrator/stages_panel.ts | 2550 to 2560 | an unfinished sheet is kept after the present send-back, in both settings of the statements | 2.7 |
| orchestrator/stages_panel.ts | 3437, 3462 to 3584, 3950 to 3964 | second judging: its sheet is asked in the same way before its layers send-back | 2.1, 2.6 |
| orchestrator/stages_panel.ts | 3965 to 4251 | who is asked; the one ask; the failed call; form faults as today; the stage | 2.1 to 2.7 |
| orchestrator/stages_panel.ts | 4323, 4345 to 4347, 12326 to 12335 | the way into the stage | 2.1 |
| orchestrator/stages_panel.ts | 16922, 18971 | number of places for spares | 2.4 |
| orchestrator/stages_panel.ts | 17838 to 17860, 17867, 18097, 18132, 18151 | the same for a seated spare | 2.1 |
| orchestrator/stages_panel.ts | 19589 | field passed to the score | 2.9 |
| handlers/score_panel.ts | 3, 22, 23, 284 | the shared test in the score | 2.4, 2.9 |
| core/panel_pipeline.ts | 149, 8220 to 8231 | the shared test in the pairing of spares | 2.4 |
| orchestrator/stages_persist.ts | 1881, 2063 to 2067 | the save step writes the NOT COUNTED line at the head | 2.3 (W4, 18225) |
| sql/unfinished_sheet_b1 | new | derive_debate_outcome, ONE line changed, and its revert. SHOWN, NOT RUN on the live database | 2.4 (B1) |
| tests/phase132 | new, 12 tests | W3's 21 wrong answers and section 3 | section 3 |
| tests/phase133 CC-1 | count 6 to 7 | an older test that counts the places which ask for all items; the build adds a seventh place that also asks for them | needed by 2.6 |
