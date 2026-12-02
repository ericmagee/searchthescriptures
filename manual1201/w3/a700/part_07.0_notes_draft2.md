ASK 700, PART 07.0 (Synthesis, single judge, diagnostic). NOTES ON DRAFT 2 (after W4 Wall 13070, 13071 and W1 Wall 13069, 13072, 13073).
Sources: baseline version 242 (14,737 characters); live version 388 (7,618; a compressed text); handoff draft (15,501 bytes; the baseline with code marks added and three changes).

KEPT FROM THE BASELINE (full rule text the live part compressed)
1. pkgSJO sub-bullets (unchanged in live too).
2. pkgSJF: what it does, forms caught, forms left alone, limits.
3. pkgSYL: what the code does, the two placements, cleaning, unchanged case, who reads, limits.
4. pkgSJK: what it does, the two keys, the bracket-pair reader, limits.

KEPT FROM THE LIVE TEXT (version 388)
5. Synthesis forced to deepseek_debate on Synthesis Call direct -> ODV1 Direct LLM Call, Synthesis Judge Route output 0. The baseline said "on the seat named single_judge in Init Seats; that seat must stay named". W4 Q1: TRUE, with the exactness now in the text (the deepseek_debate row of Fetch Models; deepseek-flash only as fallback). The single_judge sentences are W1's corrected R2 (Wall 13073) on W4's read (Wall 13071): Init Seats computes the seat; the synthesis does not use it; Build Independent Verdict and Build Diagnostic Prompt fail closed without an active row. The baseline words "that seat must stay named" are replaced by these.
6. The SJ On sentence (Lazy Accept SJ *, seven provider families, the three call nodes). Moved to its own sub-bullet. W4 Q2: the live sentence "all seven provider families via ODV1" is FALSE; rewritten in W1's R1 wording (nine outputs; openrouter by HTTP Request; eight through ODV1; output 9 to Provider Removed Stop; the re-ask call through ODV1).
7. SINGLE-JUDGE RE-ASK through ODV1 Direct LLM Call, any supported provider (Wall 12919 item 4; the handoff had restored "an OpenRouter single judge").
8. Heading "Rules below override earlier text in this section where they differ (find library lines by text)" in place of "RULES WRITTEN AFTER s82 ...".

CHANGED
9. "It writes the synthesis, gives the single verdict and writes the diagnostic ... (Synthesis / Verdict / Diagnostic Judge Route ...)": "writes the synthesis" and "Synthesis" removed from this sentence, because item 5 says the synthesis is forced to deepseek_debate. W4 Q2: right; with SJ On the deepseek_debate row still writes the synthesis (now said in the SJ On sub-bullet).
10. pkgSJF status: baseline "Unproven: the paid proof, a re-ask on 35067 ... has not been run"; handoff added "Unproven until two clean runs" (Wall 12919 item 4: not in the baseline). Draft 2 (W1 C5): "Status: live and UNEXERCISED. It cannot be exercised while SJ Off stands."
11. pkgSJK status: baseline "Unproven until two clean runs; not yet run on the n8n runner". Draft: same status line as item 10.
12. pkgSYL "Reader note" (run 34852): the general fact kept in the placement sentence (pkgCLK rev 3 names the link of the closing sentence's block); the run detail dropped.
13. pkgDCT: reduced to the reader rule (find a cited line by its text; never by line number or toString), and its heading renamed from "DEAD-FUNCTION TRIM" to "FINDING A CITED FUNCTION OR LINE", because the rule a reader follows is the finding rule. The gate/pack.cjs clause is dropped (W4 Q5: a repo tool, builders' practice, NOT CHECKED; W1 R3).
14. "(jidx 5)" kept from the baseline; the live text says "on the single judge across any routed provider". W4 Q3: TRUE, jidx 5 and the exact audit string.

NOT KEPT, WITH REASON
15. Handoff "in live Rev 15, replacing the historical single_judge route": revision name and history.
16. Handoff parenthesis "(Build Synthesis, Build Independent Verdict, and Build Diagnostic Prompt carry the 9-family __DBFAM/__dbFam2 + 'openrouter' fallback maps ...)": not in the baseline or the live part; the map names are not kept; the routing fact it carried is stated in the SJ On sub-bullet (item 6).
17. All "Size" lines and measured code totals (pkgSJF, pkgSYL, pkgSJK, pkgDCT); the 562 and 476 character ask sizes; cost and time estimates: measurements.
18. pkgSJF "Why" with WALL-4910: history; the purpose is carried by "Forms it catches" (W1 C6, my choice).
19. Pointers to the grade plan sections 34 and 32: source NOT FOUND.
20. pkgSYL "Shown offline on stored runs" and the stored-run parentheticals in its limits; "Dundefined / NaN ... cannot occur on live": run history and a case that cannot occur.
21. pkgDCT counts (95 of 176 Code nodes, 42 stubs, 58 plain, 79 changed), its five limits, the s126/s127 fetch-back paragraph, and the list of names Build Save Body lost: history of one change.
22. "(replacing ...)", "now", "one new literal read", "byte-equal text", "today": wording of a change log.
23. pkgSJF "Nodes: SJ Re-ask? (If) and SJ Re-ask Build (Code). No other node, no connection, no library line changes.": the two nodes are named in the rule's heading; the rest describes the change, not the engine.
24. pkgSJK "Node: Build Save Body only. Prompt: none.": the node is in the heading; "Prompt: none" describes the change. "(all stored K-W and K-S3 reports are v21)": a count of stored rows at one date.
25. pkgSJK "so every report the old reader read is still read": KEPT as "so every form read before is still read" (W1 C2 c).
26. pkgDCT "The removed functions were found with acorn", "No prompt text, node, connection or setting changes", "Nothing that ran before stops running", "Every removed value is free of side effects": method and proof of one change. Its limit (4), the toString and scope assumption: the reader rule keeps "never by reading a function's own text (toString)", as the live text does.
