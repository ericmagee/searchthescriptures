ASK 700, PART 07.0 (Synthesis, single judge, diagnostic). NOTES ON DRAFT 1.
Sources: baseline version 242 (14,741 characters); live version 388 (7,623; a compressed text); handoff draft (15,501; the baseline with code marks added and three changes).

KEPT FROM THE BASELINE (full rule text the live part compressed)
1. pkgSJO sub-bullets (unchanged in live too).
2. pkgSJF: what it does, forms caught, forms left alone, limits.
3. pkgSYL: what the code does, the two placements, cleaning, unchanged case, who reads, limits.
4. pkgSJK: what it does, the two keys, the bracket-pair reader, limits.

KEPT FROM THE LIVE TEXT (version 388)
5. Synthesis forced to deepseek_debate on Synthesis Call direct -> ODV1 Direct LLM Call, Synthesis Judge Route output 0. The baseline said "on the seat named single_judge in Init Seats; that seat must stay named". TO W4: confirm against the live engine.
6. The SJ On sentence (Lazy Accept SJ *, seven provider families, the three call nodes). Moved to its own sub-bullet. TO W4: confirm.
7. SINGLE-JUDGE RE-ASK through ODV1 Direct LLM Call, any supported provider (Wall 12919 item 4; the handoff had restored "an OpenRouter single judge").
8. Heading "Rules below override earlier text in this section where they differ (find library lines by text)" in place of "RULES WRITTEN AFTER s82 ...".

CHANGED
9. "It writes the synthesis, gives the single verdict and writes the diagnostic ... (Synthesis / Verdict / Diagnostic Judge Route ...)": "writes the synthesis" and "Synthesis" removed from this sentence, because item 5 says the synthesis is forced to deepseek_debate. TO W4: is that right when SJ On as well, or does the single judge write the synthesis when switched on?
10. pkgSJF status: baseline "Unproven: the paid proof, a re-ask on 35067 ... has not been run"; handoff added "Unproven until two clean runs" (Wall 12919 item 4: not in the baseline). Draft: "Status: unproven. The single judge is switched off, so no run exercises it." TO W1: grade this status wording.
11. pkgSJK status: baseline "Unproven until two clean runs; not yet run on the n8n runner". Draft: same status line as item 10.
12. pkgSYL "Reader note" (run 34852): the general fact kept in the placement sentence (pkgCLK rev 3 names the link of the closing sentence's block); the run detail dropped.
13. pkgDCT: reduced to the reader rule (find a cited line by its text). TO W4: does gate/pack.cjs still rebuild the Shared Library stubs?
14. "(jidx 5)" kept from the baseline; the live text says "on the single judge across any routed provider". TO W4: is jidx 5 still the test in SJ Re-ask? and SJ Re-ask Build?

NOT KEPT, WITH REASON
15. Handoff "in live Rev 15, replacing the historical single_judge route": revision name and history.
16. Handoff parenthesis "(Build Synthesis, Build Independent Verdict, and Build Diagnostic Prompt carry the 9-family __DBFAM/__dbFam2 + 'openrouter' fallback maps ...)": not in the baseline or the live part; routing of families has its home in part 04.0. TO W4: say if a fact in it is needed here.
17. All "Size" lines and measured code totals (pkgSJF, pkgSYL, pkgSJK, pkgDCT); the 562 and 476 character ask sizes; cost and time estimates: measurements.
18. pkgSJF "Why" with WALL-4910: history.
19. Pointers to the grade plan sections 34 and 32: source NOT FOUND.
20. pkgSYL "Shown offline on stored runs" and the stored-run parentheticals in its limits; "Dundefined / NaN ... cannot occur on live": run history and a case that cannot occur.
21. pkgDCT counts (95 of 176 Code nodes, 42 stubs, 58 plain, 79 changed), its five limits, the s126/s127 fetch-back paragraph, and the list of names Build Save Body lost: history of one change.
22. "(replacing ...)", "now", "one new literal read", "byte-equal text", "today": wording of a change log.
