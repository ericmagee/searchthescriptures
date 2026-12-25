ASK 700, ENGINE MANUAL REPAIR. PART 13.0 (Debate documents). NOTES ON DRAFT 3.

Sources: baseline version 328 (md5 804faeba73633d37783917420a5a4c03, 19,298 characters, 73 lines); live version 398 (md5 6a438f87d94d41acbafd2d016d6b907c, 7,565 characters); the Antigravity handoff draft (md5 a351dcd9c1299f1944364047037ed33e), which is the baseline plus three "LIVE REV 15" brackets.
Draft 1: part_13.0_draft1.md, built by build_13.0_draft1.py from the baseline line by line.
Method: Wall 12994 to 12996. Requirements: Wall 12883 item B (two items for 13.0) and item C 17; Wall 12919 item 7.
Read by SQL by W3 for this draft: model_prices columns, row-level security and policies (on, 0 policies, 15 rows); the source of record_debate_row_tokens (one function, six arguments, prosrc md5 92a05caa3d86fb2ec94e97376bf9b055); debate_results.call_costs and run_cost_usd (65 rows hold a cost).

A. EVERY BASELINE LINE (baseline line numbers)
2 heading, 3 flow, 4 contents, 5 OPEN ENFORCER DISAGREEMENTS: kept as written.
6 (offline count; "Not shown by a run"): replaced by a status line.
7 to 22 pkgRVF: 7, 9, 11, 12, 13, 14 to 17 kept. 8 and 10 (bare headings "Text:", "What it does:") not carried. 9 less its "not changed" sentence. 11: the "Before this package ..." history becomes "Two flag forms have a key of their own:". 15 less the stored count. 18 to 20 (Size), 21 (Why) not carried. 22 becomes a status line.
23 to 36 pkgNBR: 23, 25, 27, 28, 29, 31 kept. 24, 26 (bare headings) not carried. 29 less the stored count. 30 and 34 folded into one sentence: Build Save Body has the K-W and K-S3 keys since pkgSJK (W4 TO CHECK). 32, 33, 35 (Size) not carried. 36 becomes a status line.
37 to 66 pkgRCS: 37, 39, 41 to 44 kept. 38 (bare heading) not carried. 40 "Flow change (3 nodes, no new node, connections equal)" becomes "Flow (Panel Tokens, Write Tokens, Plain Rule Lines)". One line ADDED after 41 from live version 398 (Wall 12919 item 7): usage as each provider reports it, and the OpenRouter reply with cost 0 or absent (W4 TO CHECK every clause).
45 pkgEAC: kept less Size; status line.
46 ASK 627: kept whole to "is added to the list in the same write" (Wall 12883 C 17); Why, the "not changed" sentence and the mark not carried; status line.
47 ASK 632: kept; Why and the mark not carried; Limits kept; status line.
48 ASK 641: kept, with "so a node that calls a model is added to the collector and to both headers in the same write" (Wall 12883 B) and "When Salvage Save fails there is no row and no cost is written" (C 17); the "not changed" sentences and the mark not carried; status line.
49 to 53 Database: 49 becomes "Database:"; 50, 51 kept as present state; 52 (the fill, with its prices) replaced by the query, because the table is the home of the prices (section 0, one home per changeable value); 53 rewritten from the function as read by SQL, with the peak rule (Wall 12883 B: the live function still applies peak_mult) and the model name match.
54 (Sizes) not carried.
55 to 61 Limits: 55 to 58, 60 kept ("Prices change: a seat must update the rows ...": C 17). 59 less the stored count. 61 rewritten: failure salvage now stores a cost (ASK 641), so only dry and regrade remain (W4 TO CHECK).
62 (prices in the fill): not carried; the peak rule is in 53, the estimate sentence is in 58.
63 (why the record reads only the call nodes): the four standing facts kept as one line; the measurements on run 35067 not carried (W4 TO CHECK).
64 (Size) not carried. 65 Order and revert kept (C 17). 66 becomes a status line.
67 to 71 ASK 339: 67, 68, 69 kept whole (C 17: the sides, the lines left out, "A hit counts only ...", "Any error returns the line unchanged"). 70 (Why) not carried. 71 kept less the count of 41 items.
72, 73: kept as written.

B. FOR W4 (engine facts to check against the live engine and child)
W4-1. Line 3 flow: is the chain Panel Done (or Panel Failure Note) -> Panel Tokens -> Write Tokens -> Get Row -> Get Judgments -> Get Verse -> Get Guards -> Format Markdown -> Plain Rule Lines -> Save to Drive -> Raise If Incomplete still wired so?
W4-2. Line 41: the per-call fields, and "Billed USD is usage.cost plus, when the call is on the lab's own provider key (is_byok), cost_details.upstream_inference_cost". The stored entries of run 43866 carry the keys n, k, m, f, i, cr, w5, o, t, b: is the list of fields in line 41 still right, and is there a w1 field?
W4-3. The added line (usage as each provider reports it): each clause, and whether both Panel Tokens and Build Save Body read each form; the cost 0 rule.
W4-4. Line 46 ASK 627: do the 13 node names stand on the live engine (the names after the move to direct providers), and are the two batch nodes still left off the list?
W4-5. Line 48 ASK 641: the stubs, the header rule, the salvage order, the test of Salvage Write Tokens?, the null token arguments, continue on error.
W4-6. Line 30: does Build Save Body hold K-W and K-S3 cure keys (pkgSJK)?
W4-7. Line 60: what the four token totals leave out today. Line 61: do a dry run and a regrade still store no cost and print that sentence?
W4-8. Line 63: the four facts on why the record reads only the call nodes.
W4-9. Lines 5, 11 to 13, 27, 68, 69 (Format Markdown rules): any sentence false against the live node.

C. FOR W1 (status lines to check against the stored runs)
S1 OPEN ENFORCER DISAGREEMENTS (ASK 396): draft says UNEXERCISED (the baseline said not shown by a run).
S2 pkgRVF, S3 pkgNBR: draft says UNEXERCISED (the baseline said unproven).
S4 pkgEAC: "shown by runs": read by W3, 14 rows of debate_results hold a call_costs entry whose node name holds "Early Alternate".
S5 ASK 627: "shown by runs": read by W3, 13 rows hold an entry whose node name begins "QR " and 11 hold a Resend or Close Group Retry entry. Not checked by W3: that run_cost_usd equals the sum of the priced entries.
S6 ASK 632: UNEXERCISED: read by W3, no call_costs entry holds the key ov; no entry with i below 0 since 11-25.
S7 ASK 641: UNEXERCISED in the draft. Read by W3: one row since 11-25 holds call_costs with panel_verdict NULL; W1 to say whether it is a salvage-path row.
S8 pkgRCS: "shown by runs": 65 rows hold run_cost_usd.
ASK 339 has no status line in the baseline and none in the draft.

D. DRAFT 2 CHANGES (W4 code check Wall 13143 against live main 1bf4ef91; draft 1 was 38402b67). Sections B and C are kept as the questions asked of draft 1.
1. Line 3 flow (W4-1 FALSE in part): rewritten as wired: Shadow Gate?, Dry Failed? and Dry Failure Stop, Write Tokens? and its test.
2. Line 11 (W4-9 FALSE in part): the late-gate cured case (pkgLGS) and the single-judge flags left out of the panel flag rows are added.
3. Line 30 (W4-6 TRUE): stated as W4 read it.
4. Line 41 (W4-2 TRUE with additions): which fields are set for which calls; usd and src added by the database.
5. The added usage line (W4-3): the Gemini clause limited to the call's entry, the totals taking the whole prompt count; the cached-token source and the unbilled output remainder for OpenAI, Grok and MiMo; the billed test as W4 read it.
6. Line 46 ASK 627 (W4-4 TRUE): one sentence added on what else the list holds.
7. Line 60 (W4-7 FALSE in part): rewritten from W4's read: what the four totals sum, what they leave out, and the output total as the larger of two sums.
8. Line 61 (W4-7): the sentence prints when the row holds no call cost list; a dry run or a regrade writes no cost because both IF nodes pass over the write.
9. Line 63 (W4-8): (a), (b), (d) as W4 read them; (c) carried, see N2.
TRUE with no change: W4-5 (ASK 641, every point), the OPEN ENFORCER DISAGREEMENTS entry, the K-W and K-S3 keys, the NBR pattern.

E. CARRIED AND NOT CHECKED AGAINST THE CODE (W4 marked each NOT CHECKED)
N1. Line 3: "A dry regrade writes no document" on the success path (the failure path is checked).
N2. Line 63: that the Extract nodes carry their own usage objects that differ from their Call node.
N3. Lines 68 and 69: the detail of the S-C note (the note is present).
N4. Line 4: the contents list, and that the RESULT reason keeps escaped quotes.
N5. That a regrade's row read by Get Row holds no call cost list.

F. DRAFT 3 CHANGES (against draft 2 930b8d2b; W1 status checks Wall 13145 and grade Wall 13146). Four status lines and nothing else.
G1. ASK 396: "shown by runs; the "not read" branch is live and UNEXERCISED until a run" (the header prints in the transcripts of runs 43310, 43362, 43379 and 43866).
G2. pkgRVF: the K-S3 key shown by a run (43310); the K-W key UNEXERCISED.
G3. pkgNBR rev 2: the export half shown by a run (43866); the Build Save Body half UNEXERCISED.
G4. ASK 641: shown by a run (43424, stopped at D4 Call openrouter before the panel; 10 call_costs entries, run_cost_usd stored).
ASK 632 stays UNEXERCISED: the engine write of ASK 632 is audit_log row 42123, 06:01 CST 11-25 (read by SQL by W3), after run 42528 (row created 22:59 CST 11-24), so that run's entry with i = -1 was stored before the change. No entry holds ov.
Confirmed by W1 as written: pkgEAC, ASK 627, pkgRCS. Wall 12883 B is met without the price values (W1 13145).
