ASK 700, PART 16.0 (Troubleshooting), NOTES TO DRAFT 3

SOURCES
- Baseline: version 338, md5 c9017a4d3cc412b403bd6540d2c0387c, 2,776 characters.
- Live: version 401, md5 2ad1b48d30438ad10f9811d87e58d635, 3,024 characters.
- Handoff draft (origin/antigravity-sync 3061d75f): differs from live only in item 9.
- Draft 2: 4950 characters, md5 c24f20a681421fa7777a2045063a0396. Draft 1 was f4d8b1492fd42f375305a9f0aef30924.

WHAT CHANGES AGAINST LIVE
1. Item 2: the quoted failure line carried to its end ("; prompt tokens <p>. NO ROW IS WRITTEN."), as Panel Check throws it (W4, Wall 13006).
2. Item 9 rewritten:
   a. The provider list (anthropic, openai, google, xai, xiaomi, deepseek, openrouter) is replaced by the nine families of DIRECT_FAM_ORDER with the three mapped names (W4, Wall 13006; Revision 14 added qwen and meta).
   b. Provider Removed Reply (Panel Judge sub) added to the nodes (W4, Wall 13006).
   c. The Judge Order Read case is given its own sentence, with the five faults read from odv1_judge_order_fault and the raise text read from odv1_judge_order_read (database, read 18:5x CST 12-01).
   d. "verify odv1_judge_order_lists() matches odv1_record_panel_substitution" is replaced: the lists function only returns the two stored lists; the comparison with the reserve recorder is made inside odv1_judge_order_fault.
   e. Dropped from live item 9: "or FAIL-CLOSED: ..." (no text named); "missing model"; "valid native credentials"; "inactive/unadmitted seat". Reason: not confirmed by W4's read; the faults are now listed from the function itself.
3. Items 1, 3 to 8 and 10: unchanged; identical in baseline, live and handoff.

BASELINE SENTENCES NOT KEPT
- Baseline item 9: the pkgRPN text is KEPT, now quoted whole and placed at the one node that still throws it (main Provider Removed Stop; W4, Wall 13011). Not kept: "FAIL-CLOSED (ASK 460) ... raised in Panel Judge Call" (in no live code; W4, Wall 13011); "at a round, judge or cure call node" and "at a cure call the child ODV1 Cure Call raised it" (the text is reached only from the seven judge route switches); "set the seat's provider to openrouter in model_config; do not re-add a direct call node" (Revision 13 serves direct providers; the draft says the opposite on W4's read).

HANDOFF TEXT NOT TAKEN
- The list of six mapping nodes (Init Seats, Resolve Seats, Accept Build, Build Synthesis, Build Independent Verdict, Build Diagnostic Prompt): only Init Seats and Resolve Seats were verified (part 03.0); the draft points to part 3 instead.
- "raw fam", "model_config lookup failed": not confirmed.

NEW RULES AND THEIR SOURCE
- Nine families: Revision 14 (qwen, meta); Revision 13 for the direct calls. Approval of Revision 14: audit 43405 as named in the method post (Wall 12994).
- Judge order faults: ASK 591 (the function comment names "ASK 591 L3").

CHANGES IN DRAFT 2 (all from W4, Wall 13011)
1. Item 5: "or the citation check did not run" added (derive_debate_outcome; BB-6833).
2. Item 9: the five REV13 forms listed in place of the one message; the main flow's pkgRPN text named with its one path; the second judge order text (Init Seats) added.
3. Dropped line 2e of draft 1 corrected: "missing model" is a real form and is now listed.

NOT CHECKED (W4, Wall 13011): the exact n8n wrapper text around the database message at Judge Order Read. The part quotes only the database message.

CHANGES IN DRAFT 3 (W4, Wall 13015): the pkgRPN advice now reads "read the family and model the stop prints, and correct that seat's model_config.provider ..."; the cause is stated as a judge item whose family is not one of the nine served (Panel Build sets the index to -1); the Reserve Build stop text added. Draft 3: 5217 characters, md5 17d754ee6453f7274af2e2650e73f94a. Draft 2 was c24f20a681421fa7777a2045063a0396.
