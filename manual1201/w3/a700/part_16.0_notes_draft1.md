ASK 700, PART 16.0 (Troubleshooting), NOTES TO DRAFT 1

SOURCES
- Baseline: version 338, md5 c9017a4d3cc412b403bd6540d2c0387c, 2,776 characters.
- Live: version 401, md5 2ad1b48d30438ad10f9811d87e58d635, 3,024 characters.
- Handoff draft (origin/antigravity-sync 3061d75f): differs from live only in item 9.
- Draft 1: 3659 characters, md5 f4d8b1492fd42f375305a9f0aef30924.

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
- Baseline item 9 whole ("FAIL-CLOSED (pkgRPN) ... routed to a removed direct provider call"; "FAIL-CLOSED (ASK 460)"; "set the seat's provider to openrouter in model_config; do not re-add a direct call node"). Reason: Revision 13 restored direct provider calls through the sub-workflows; W4 TO CONFIRM that neither text is in the live engine or the sub-workflows.

HANDOFF TEXT NOT TAKEN
- The list of six mapping nodes (Init Seats, Resolve Seats, Accept Build, Build Synthesis, Build Independent Verdict, Build Diagnostic Prompt): only Init Seats and Resolve Seats were verified (part 03.0); the draft points to part 3 instead.
- "raw fam", "model_config lookup failed": not confirmed.

NEW RULES AND THEIR SOURCE
- Nine families: Revision 14 (qwen, meta); Revision 13 for the direct calls. Approval of Revision 14: audit 43405 as named in the method post (Wall 12994).
- Judge order faults: ASK 591 (the function comment names "ASK 591 L3").

QUESTIONS FOR W4
Q1. Is "FAIL-CLOSED (pkgRPN)" or "FAIL-CLOSED (ASK 460)" anywhere in live main or the sub-workflows?
Q2. Does any of the named nodes throw a "FAIL-CLOSED: ..." text without "(REV13)" for a missing model or a missing model_config row? If so, the exact text.
Q3. Does Judge Order Read pass the database message through as it stands ("JUDGE ORDER: the order table could not be read (...); no call was made"), or wrap it in its own text?
Q4. Item 5 (citation_block and the review value): NOT CHECKED in 13006. One read of the logic that sets the review value, or the sentence stays marked NOT CHECKED in the grade.
