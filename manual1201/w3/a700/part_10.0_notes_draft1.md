ASK 700, ENGINE MANUAL REPAIR. PART 10.0 (The panel). NOTES ON DRAFT 1.

Sources: baseline version 339 (md5 95c2d8e7363fcd595eac0af6ca816181, 63,927 characters, 173 lines); live version 395 (md5 d9d47785710533634fa2e8aada82c639, 28,743 characters); the Antigravity handoff draft (md5 38a3bae04e1ff7f356cdb546a6b92187), which is the baseline plus seven "LIVE REV 15" brackets and one closing block.
Draft 1: part_10.0_draft1.md, md5 aba33ceca6390d37b6d475d5cb6850fc, 48,013 characters, 116 lines. Built by build_10.0_draft1.py from the baseline line by line.
Method: Wall 12994 to 12996. Requirements: Wall 12883 item A, item B (four items for 10.0), item C 20; Wall 12919 item 6.
Read by SQL by W3 for this draft: the seat list v_seats of odv1_record_panel_substitution (21 seats); the admission test, guards and messages of odv1_record_panel_alternates; jfl_counted and the two ledger triggers; model_config rows (seat, provider, api_model, max_tokens, family, active, role); the table odv1_judge_order.

A. EVERY BASELINE LINE (baseline line numbers)
2 heading: kept.
3 JUDGE ORDER: kept, with the four statements of Wall 12919 item 6 corrected: (a) reserve = first seat after the panel neither JFL-moved nor time-removed (ASK 629; wording asked by Wall 12883 C 20); (b) glm is in the substitution seat list (SQL); (c) Record Alternates: active, role engine, a family, seat not mimo, no provider test, one or two alternates (SQL); (d) the synthesis is called on deepseek_debate, not on the single judge (live 395; W4 TO CHECK). "Sol (md_notes_rulings 378) takes the place its position gives it" kept (Wall 12883 B). The pointer sentence to "earlier states" shortened, because the earlier seat lists are not carried.
4 FAMILY RULE, 5 FLOW: kept as written (W4 TO CHECK 5 against the live node chain: Lazy Accept nodes, Reserve Route).
6 to 10 ASK 585: 6 kept; 7 (Why) not carried; 8 kept less the "not changed" sentence; 9 kept, offline cases not carried, status line; 10 (Size) not carried.
11 PARALLEL JUDGES: first, second and last sentences kept. The OpenRouter-only route sentence (outputs 0 to 4 to Provider Removed Reply, ASK 460 text) is replaced by the nine-family route (handoff bracket; live 395 says seven; Wall 12919 item 12 says nine). "The route's index list stays aligned ... and is not edited" kept against PALL (Wall 12883 B). One sentence from live 395 on what the body carries at the send. W4 TO CHECK ALL OF IT.
12 EARLY ALTERNATE: kept; one sentence added on the Early Alternate workflow (handoff, live 395; W4 TO CHECK).
13 RESERVE: kept. The seat list sentence replaced from SQL. "A substitution with qwen4max or neon ... is not shown by a run" not carried (table-dependent). Reserve Route sentence added from live 395 (W4 TO CHECK).
14 ALTERNATES: kept; the Alternate Merge 1 / R2 Alternate Merge sentence added from live 395 without library line numbers (W4 TO CHECK).
15 DEBATER FAULT LEDGER, 16: kept as written.
17 JUDGE FAULT LEDGER: kept; "(E-IMP included)" from live 395 and the test of jfl_counted added from SQL.
18 VALIDATION, 19 AGGREGATE: kept as written.
20 OUTCOME: kept. Not carried: the two timestamps (the variables are named), the operator's quoted words and card names, "Size: function +920". The review outcome is written as in live 395, with no long dash in the manual text.
21 WHAT THE PANEL WRITES, 22 PANEL LATENCY: kept as written.
23 heading: replaced by "Rules below override earlier text in this section where they differ (find library lines by text):".
24 pkgABH: kept.
25 to 32 pkgF3A: 25, 26, 27, 29, 30, 31 kept ("Before, there was no retry ..." history not carried); 27 gains "a first reply that ended on its output limit is not retried" (live 395, handoff; W4 TO CHECK); 28 (Haiku exemption) not carried: superseded by HAIKU IS OUT OF THE DEBATE ENGINE IN FULL ("no node carries an exemption for it"; W4 TO CHECK that Second Alternate? holds none); 32 kept less the measured cost figure; status line.
33 to 84 pkgALT, pkgHYD rev 2, pkgMUS rev 3, pkgRME, pkgAGK (52 lines): the seat lists, orders, "never fill the panel", sizes, measured checks, body md5s, files and run history are not carried: superseded by the table odv1_judge_order, by line 110 (ASK 437: alternates fill the panel after the other free seats), by line 119 (ASK 593) and by the present admission test of odv1_record_panel_alternates (no seat barred by name but mimo; SQL). Carried in one entry of ten lines: the row before the code and the revert order (43, 48, 53, 67; Wall 12883 C 20); provider by the row (live 395); FAM_PANEL families (38, 54, 62); round 1 has no cap (50), with the database's own cap of two (SQL); SPARK AS A DEBATER (63); QWEN 4 MAX AS A DEBATER (64); NO EFFORT SETTING (57, 68); the hydrogen warning (57; Wall 12883 B; the false "65,536 cap" of the handoff is not carried: the row holds 131,072); the reserve recorder's own list (80). 71 EMBER REMOVED: not carried (it says of itself SUPERSEDED; ember is covered at 116).
85 to 91 pkgEAS: 85, 86, 89, 90 kept; 87 (size), 88 (Why, run 35296), 91 (repeat of the limits) not carried; library line number cut; status line.
92 to 96 ASK 327: 92, 94, 95 kept; 93 (Why) replaced by its one standing sentence, "drv_removed is a list of replaced seats by design and stays so" (Wall 12883 C 20); 96 not carried.
97 to 103 ASK 328: 97, 99, 100 kept (library line number cut); 98, 101 not carried; 102 kept without the card name and date; 103 kept whole with the ban on proposing (Wall 12883 C 20); run 37510 becomes a status line.
104 to 109 ASK 331: 104, 106 kept; the E-LAY exception added in the words of part 08.0 version 410; 105, 108 not carried; 107 reduced to its rule sentence; 109 limits (a), (b) kept; status line.
110 to 118 ASK 437: 110, 111, 112, 115 kept; 113 reduced to qwen4max (the other three seats were added by ASK 407 and removed by this ASK); 114 kept, the call-family sentence rewritten for provider routing (W4 TO CHECK); 116 kept without dates and quoted words, the two refusal lines given by their opening words; 117 not carried; 118 limits kept, status line.
119 to 125 ASK 593: 119 to 123 kept (W4 TO CHECK the refusal list of 122); 124 (pairs under an old order) not carried; 125 status line.
126 to 135 ASK 591: all kept (RLS, grants, the throw, "A run reads the order once", "a seat is added or dropped only by its own ASK": Wall 12883 C 20); 135 status line.
136 to 144 ASK 601: 136 to 142 kept; 141 gains the twelve-vendor form of the database copy (SQL); 143 not carried; 144: "The dropped seat's reason is not written to the run's record" not carried, because LEFT OUT (ASK 646, line 130) now writes it; other limits kept; status line.
145 to 153 ASK 608: 145 to 151 kept ("stops the run before any debate round ...", "If the enforcer seat is ever put in the judge order ...": Wall 12883 C 20); 148 "OpenRouter row" becomes "row" (W4 TO CHECK); 149 second sentence (table-dependent) not carried; 152 not carried; 153 limits kept, status line.
154 to 163 ASK 623: 154 to 160 kept ("sits on the panel only when the operator moves it ...": Wall 12883 C 20); 157 "at the end of the alternate list" not carried (the table is the home); 161 (pairs under an old order), 162 not carried; 163 status line.
164 to 173 ASK 611: 164 to 171 kept; 172 not carried; 173 standing limits kept, status line.
NEW entry LAZY ACCEPT AND THE PROVIDER FAMILIES: from live 395 line 33 and the handoff's closing block, with the lazy accept wording of part 08.0 version 410. W4 TO CHECK.

B. FOR W4 (code facts to check against the live engine 1bf4ef91 and the two child workflows)
W4-1 line 3: the synthesis seat; "Claude judges as the sonnet alternate"; the enforcer sentence.
W4-2 line 5: the FLOW chain as it stands now.
W4-3 line 11: PALL and its nine names; what Provider Route does per family; the exact text and trigger of Provider Removed Reply; what the body carries at the send.
W4-4 lines 12, 13, 14: the Early Alternate workflow; Reserve Route and RESERVE_NODES; the Alternate Merge sentence.
W4-5 lines 26 to 32: no retry after finish reason length; no Haiku exemption left in Second Alternate?.
W4-6 the new SEATS entry: the FAIL-CLOSED text of Accept Build under lazy accept (does a seat not asked at the start still fail closed at the start?); FAM_PANEL families; round 1 offers an alternate to every removed seat while the database takes at most two; __ZH.
W4-7 line 89: is the node still named "Alternate Call openrouter"; does an early item still go to Early Alternate Reply.
W4-8 line 114: how JFAM_I and JFAM are made now. Line 116: the two refusal lines' opening words; is ember, glm_legal, hy4, hy4_flash in any seat list.
W4-9 line 122: the engine list in the Init refusal line. Line 156: 12 debaters, 132 pairings.
W4-10 line 138: the engine's same-model test (four steps, "anthropic/" only?).
W4-11 lines 147, 148, 151: RS.enforcer fields; the three stop cases; the deepseek field.
W4-12 the LAZY ACCEPT entry, every sentence.

C. FOR W1 (status lines to check against the stored runs)
S1 ASK 585 retry path: UNEXERCISED.
S2 pkgF3A same-model retry: UNEXERCISED.
S3 SPARK AS A DEBATER: shown by runs. S4 QWEN 4 MAX AS A DEBATER: shown by a run.
S5 HYDROGEN AS A JUDGE at 131,072: UNEXERCISED.
S6 pkgEAS mixed case: UNEXERCISED.
S7 ASK 328: shown by a run. S8 ASK 331 Option A: UNEXERCISED.
S9 ASK 437: shown by runs. S10 ASK 593: shown by runs. S11 ASK 591: shown by runs.
S12 ASK 601: UNEXERCISED (a judged run where claude debates another Anthropic model).
S13 ASK 608: shown by runs (glm as enforcer).
S14 ASK 623: hydrogen as a debater shown by runs; neon UNEXERCISED.
S15 ASK 611: shown by a run; the send-back rebuild UNEXERCISED.
S16 LAZY ACCEPT and provider routing: shown by runs.
The status lines are my proposals from memory of the run reports, not read from the runs for this draft.

D. NOT DONE IN DRAFT 1
No sentence of the draft has been checked against the n8n code by W4. Small history words remain ("as today", "what it was before this rule") for the grade.
