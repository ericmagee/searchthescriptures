ASK 700, ENGINE MANUAL REPAIR. PART 03.0 (Request rules), DRAFT 3, W3. Not written to the live manual.

SOURCES
- Baseline: part 03.0 v305, md5 017b0285 (3,078). (v385 is the first write of 11-30.)
- Live: v385, md5 960e92f0367b0e76149f240661efdb06 (3,771). The card and the apply carry this md5.
- Handoff draft: commit 3061d75f, candidate/manual_wall12883_draft/part_03.0.md, md5 ad9b544880ae55cdd13a5275523e7919 (5,271 bytes).
- Live code: W4's readback of Init Seats and Resolve Seats at 1bf4ef91 (Wall 12997).
- By SQL, W3: pg_get_functiondef(fire_debate_workflow); model_config seat, provider, family, active for deepseek (inactive) and deepseek_debate (active, provider deepseek, deepseek-flash).

A. HANDOFF SENTENCES NOT TAKEN, WITH THE REASON
1. The queue_id dedupe throw and "unless dedupe: true": FALSE. "dedupe" is nowhere in the main workflow (W4 12997; Wall 12919 item 1).
2. "default is one oracle (defender) and one plain (challenger)": FALSE. No default profile (W4 12997 (3)).
3. "question_trial/qr_enabled or qr_follow not boolean" among the first refusals: the code tests question_trial and qr_follow, not qr_enabled, and tests them after the panel is derived (W4 12997, refusals 22 and 23). Moved and corrected.
4. "qwen as either debater (out of the debater engines)": FALSE now. No qwen refusal; qwen4max is an ENG key and may debate (W4 12997). Also in the baseline and in live; dropped from all.
5. "haiku as either debater (ASK 593)" as a refusal by name: there is none; haiku is not an ENG key and fails rule 3 (W4 12997 (7)). Restated.
6. "(no mimo/131072 check exists in Resolve Seats)": the false live rule is removed; a sentence that only says a check is absent is not carried.
7. The list of six nodes that map the provider: W4 read the rule in Init Seats and Resolve Seats only; the other four nodes are NOT CHECKED and not named.
8. "ENG.mimo holds {fam:'openrouter', mc:'mimo'} overridden at Resolve Seats": replaced by W4's statement of ENG families.
9. "(ds = M['deepseek'] || __synRow)": code names not carried; the behaviour is stated in live v385's words.
10. "Every dashboard launch through fire_debate_workflow (default engine deepseek) ends at an inactive webhook and fails": FALSE now. The function posts only chatgpt, gemini and grok rows of variant W1 and marks every other row failed with the quoted message (SQL, W3). Restated from the function.
11. Backticks added by the handoff around words that are not code (ODV1, MiniMax, section marks, rule names): not taken; the live form is kept.

B. LIVE v385 SENTENCES CHANGED OR DROPPED
1. "a debater of family mimo with max_tokens < 131072": FALSE (W4 12997 (5); Wall 12883 item B). Dropped.
2. "qwen as either debater": see A4.
3. Rule 3 "(read ENG in Init Seats)": replaced by the 13 keys (W4 12997 (2)).
4. "question_trial / qr_enabled ... default false on fresh runs and regrades": kept in substance, stated as the code does (W4 12997 (4)).
5. The provider rule now names qwen and meta (Revision 14; W4 12997). "Accept Models / Resolve Seats derive ..." becomes "Init Seats and Resolve Seats derive ...": W4 read the rule in those two nodes; Accept Models was not read for it.
6. "Standalone legacy per-stage workflows from ASK 480 remain superseded by the unified direct sub-workflows": kept as "DeepSeek calls go through the direct sub-workflows (§1, §4)".
7. "No run starts after a model_config row fails validation.": KEPT (the handoff had dropped it; Wall 12919 item 1).

C. BASELINE v305 SENTENCES: EACH IS IN THE DRAFT, OR LISTED HERE
1. "qwen as either debater": dropped, A4.
2. "It does not require the ACTIVE deepseek row: when that row is missing, the deepseek field takes the luna row (§9). The deepseek and deepseek_debate model_config rows are inactive, so the deepseek field always takes the luna row.": superseded. deepseek_debate is active and the field takes that row (live v385; SQL).
3. "Every dashboard launch through fire_debate_workflow ...": restated, A10.
4. "test inputs (test_fail_seat, test_fail_reserve, test_no_fallback, qualify_alternate) outside a dry regrade": qualify_alternate is refused whenever sent (W4 12997, refusal 19). Restated.
5. The 12 unpublished workflows, the ASK 455 revert limit and the ASK 479 revert line: RESTORED (lost in live v385). Whether the ASK 480 revert list still names 12 is NOT CHECKED.

D. ADDED FROM THE LIVE CODE, IN NO EARLIER VERSION OF THIS PART (source W4 12997; the ASK that wrote each is NOT CHECKED by W3)
1. Rule 6: the judge order table cannot be read; the judges' agreement did not run.
2. "Rules 2 to 4 are tested on the defender's seat, then on the challenger's." MiniMax and DeepSeek are tested before the seat form.
3. After the panel: test_fail_reserve or test_no_fallback not boolean; posture, accept_probe or shadow_dual_run not boolean; question_trial or qr_follow not boolean; accept_probe true.
4. posture is always true.
5. The Anthropic debater model id form.
6. The Anthropic exception to the family rule (also in the handoff draft).
7. The backup enforcer refusals in full: missing, of a debating family, or seated as a judge.
8. "An alternate may be of any family except deepseek" (Revision 14).

E. NOT CHECKED
- The words describing what ply_resend, cure_trial_resend, lazy_accept, reread_enabled and e_one_enabled gate: carried from live v385; W4 checked the defaults only.
- Which inputs count as "a test input" for the dry-regrade refusal.
- Topic Fence, Fence Check and Retrieval Check sentences: unchanged from the baseline; Revisions 14 to 16 did not touch those nodes (W4 12997); not re-read against code.
- Other parts that cite "§3 rule N": the six numbers are kept, but rule 2 now leads with MiniMax and DeepSeek.

F. DRAFT 2 AGAINST DRAFT 1 (W1 grade Wall 13001, PASS WITH C1 TO C4; W4 code check Wall 13000)
- C1 and W4 (d)3: the Anthropic id form reads -<n>[-<n>].
- C2 and W4 (d)1: rule 2 is MiniMax and DeepSeek alone, read on both seats before any other seat test; the seat form moves to rule 3; "Rules 3 and 4" are defender then challenger.
- C3: the count 12 is cut; the sentence that the direct DeepSeek workflows are unpublished and not deleted is baseline text, NOT CHECKED against the n8n list (W4 asked).
- C4: the ASK 479 revert line now names the deepseek row only.
- W4 (a): the three test inputs named.
- W4 (b): ply_resend, cure_trial_resend, lazy_accept and e_one_enabled restated in W4's terms; the unverified "written either way" clause is out.
- W4 (c): the built-in deepseek-flash row added.
- W4 (d)2: Resolve Seats order in full, with the panel judges' rows and the reserve line.
- W4 (d)4: ALTERNATES bullet in place of the one sentence.
- W4 (d)5: FAMILY SOURCES bullet names the source each rule uses.
- Section D condition (W1): the card names the build that put each added rule live, or NOT FOUND. Known: D7 ASK 608, D8 Revision 14. W4 maps the rest through audit_log.

G. DRAFT 3 AGAINST DRAFT 2 (W4 Wall 13003, 13004)
- "The 12 workflows": the count is back; W4 confirmed all 12 of ASK 480 in the live n8n list, active false, not archived (audit_log 38339).
- ASK 479 revert line gains "(deepseek_debate is already active)" (W4 13003, C4).
- Resolve Seats: "a panel judge with no family, or whose family debates" (W4 13004 a).
- ALTERNATES: "no model_config row, no api_model, or max_tokens <= 0" (W4 13004 b).
- SOURCES OF SECTION D (W4 13003): D1 judge order table ASK 591, agreement-not-run NOT FOUND; D2 MiniMax BB-6997, DeepSeek the operator's word of 21:24 CST 11-18; D3 question_trial and qr_follow ASK 588, accept_probe "posture v5" (code text), the other type refusals NOT FOUND; D4 "posture v5", NOT FOUND in audit_log; D5 NOT FOUND; D6 NOT FOUND; D7 ASK 608; D8 Revision 14 (audit 43405).
- NOT CHECKED: the ASK 455 limit sentence (baseline text; it assumes Fetch Models returns active rows only).
