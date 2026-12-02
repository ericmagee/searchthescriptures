ASK 700, ENGINE MANUAL REPAIR. PART 14.0 (Regrade and dry regrade). NOTES ON DRAFT 2.

Sources: baseline version 340 (md5 cd6c7149bd6a924216444f574659cff7, 8,581 characters as stored, 22 lines); live version 399 (md5 a8dc3d1d491ed87aba38cc0cb4411cdd, 6,727 characters); the Antigravity handoff draft (md5 46d6cf141d2981e7d7661466f76dcd04), which is the baseline plus brackets and a "LIVE REV 15 OVERRIDES" block.
Draft 2: part_14.0_draft2.md (md5 6149fba192aab101ac0be7888fc8addf, 10,167 characters, 22 lines; stored form 10,169, md5 fe38d76f3051e6afc9577f4cc49e3c80), built by build_14.0_draft2.py from the baseline line by line. Draft 1 was 10b970ff701c8c11be836e352c0c703a (Wall 13152). Sections A, B and C below are as written for draft 1; section D holds what draft 2 changed.
Method: Wall 12994 to 12996. Requirements: Wall 12883 item B ("any fault ... skips the round without stopping the run") and item C 15 (the record contents; "With the switch off, the judges receive the block without continuations."; the pkgQRD status; "same debater"); Wall 12919 item 8 (line 12 "before" and line 13 "not an OpenRouter seat" contradicted by the live text).
Read by SQL by W3 for this draft: odv1_question_round_log (14 rows: 1 SKIPPED of 11-24, 13 RAN from 11-24 to 11-29; none with regrade or dry true; the qa list holds more than six entries in 8 rows; DROPPED stands in rows 6 and 10; no row holds second_reply); part 03.0 version 404 (question_trial and qr_enabled are false unless either is sent true; qr_follow is false unless sent true together with one of them); part 10.0 version 411 (the nine provider families).

A. EVERY BASELINE LINE (baseline line numbers)
2 heading, 3 REGRADE, 4 REGRADE LOAD, 5 DRY REGRADE: kept as written (the live version holds the same words).
6: the heading of the later rules is kept less "s82" and the sentence on library line numbers.
7: the switch. Baseline: on every fresh run unless question_trial:false. Draft: runs only when question_trial:true or qr_enabled:true is sent, fresh run and regrade alike (part 03.0 version 404; live version 399). W4 TO CHECK.
8 Order, 9 The question, 10 Checks: kept as written.
11 The answer: "by its own route (the direct Anthropic route or OpenRouter)" becomes the provider of the seat's model_config row, the nine families, through ODV1 Direct LLM Call; ADDED from live version 399: when both debaters are on the same provider route the two answers are asked in one batch; "on both routes" becomes "on every route". W4 TO CHECK each clause.
12 The block: "before DEBATE TRANSCRIPT" becomes after the transcript, at the end of the message that holds "DEBATE TRANSCRIPT" (Wall 12919 item 8; live version 399). The count of sites in the live text (12) is not carried. The rule text and the list of later turns are kept. W4 TO CHECK.
13 A fault: first sentence kept (Wall 12883 B). The second sentence (skipped for a non-OpenRouter judge seat or a debater family other than Anthropic or OpenRouter) is replaced: no seat is skipped for its provider (Wall 12919 item 8). W4 TO CHECK, and to name any skip reason that remains.
14 Record: kept whole (Wall 12883 C 15).
15 AGREE candidate: kept.
16 Limits: kept; "Not shown by a run." becomes a status line.
17 Cost: kept.
18 Continuation pass: the switch becomes "on only when the round runs and the run body sends qr_follow:true"; "The debater answers by its own route" becomes "as in the first pass"; "With the switch off, the judges receive the block without continuations." kept (C 15); status line.
19 to 22 pkgQRD: kept as written, "same debater" included (C 15).
23: "Unproven until two clean runs." becomes a status line.
Not carried from the live version 399: the list of 12 sites and the cache-prefix reason; the workflow id of ODV1 Direct LLM Call (its home is part 01.0); "judge answers that continue the contradiction check follow §9 (E-CLOSECON)" (in no earlier version; W4-9).

B. FOR W4 (engine facts to check against the live engine)
W4-1. Line 7: does Init Seats run the round only when question_trial === true or qr_enabled === true, on a fresh run and on a regrade alike?
W4-2. Line 8: is the order still "after Panel Build and before the judges judge", three judges, one question to each debater, six questions?
W4-3. Line 11: are the debaters' answers called through ODV1 Direct LLM Call for all nine families? Is the order "the defender first, then the challenger", and is it true that when both debaters are on the same provider route the two answers are asked in one batch? max_tokens 16000 on every route in QR Final and QR Follow Final?
W4-4. Line 12: does the block stand after the transcript, at the end of the message that holds "DEBATE TRANSCRIPT", in every judge body? Is the quoted rule text word for word the live text? Does every later turn named (send-back, gate, late gate, cures 1 to 3, reserve, alternates in the engine and in the child, panel check) read a body that carries the block?
W4-5. Line 13: does any fault skip the round without stopping the run? Is any seat still skipped for its provider? What skip reasons does the live code hold?
W4-6. Line 14: QR Record Build and QR Record right after QR Merge; the fields named; and the last sentence (Build Save Body still holds the "[QUESTION ROUND v1: ...]" line, which never writes on a live run).
W4-7. Line 16: the enforcer turn (Judge Enforcer Build) does not see the block; the single judge does not get it.
W4-8. Line 18: qr_follow on only when the round runs and qr_follow:true is sent; the seven drop cases; "A fault in the pass keeps the first pass as it is and records the skip."
W4-9. Live version 399 says "judge answers that continue the contradiction check follow §9 (E-CLOSECON)". Is there such a rule in the code, and what does it do? It is not in draft 1.
W4-10. Lines 3 to 5 (regrade path, the Regrade Load refusals, the dry regrade writes and inputs): still true as written?
W4-11. Lines 19 to 22 (pkgQRD rev 5): still live as written?

C. FOR W1 (status lines; draft 1 holds my reading, to be confirmed or corrected from the record)
C1. Line 16, the question round: "Status: shown by runs; the round in a regrade is live and UNEXERCISED until a run." (13 RAN rows; none with regrade true.)
C2. Line 18, the continuation pass: "Status: shown by runs." (qa lists longer than six in 8 rows; the ASK 645 whole-question drop: rows 6 and 10 hold DROPPED.)
C3. Line 23, pkgQRD: "Status: live and UNEXERCISED until a run." NOT READ by me: whether any stored row shows a judge returned for a repeated contradiction question (the checks carry a "redirect" key).
C4. Whether line 11's cut-off answer line ("(no answer: the reply was cut off at its token limit)") and line 14's second_reply need their own status (no stored row holds second_reply; no null answer in the four rows I read).

D. DRAFT 2: CHANGES FROM DRAFT 1 (W4 code check Wall 13154 on live engine 1bf4ef91; W1 status checks Wall 13153)
D1 (W4-10). Line 3: the regrade path now names the quote report, Close Enforcer Build, Assume Check Build, the close group batch, Close Enforcer Record and Regrade After Quotes? before Panel Build, and says the close enforcer and the assume check are run again.
D2 (W4-10). Line 5: the rulebook may be draft or chain.
D3 (W4-3). Line 11: draft 1 said every family goes through ODV1 Direct LLM Call. FALSE. Now: anthropic by the direct Anthropic nodes, openrouter by the OpenRouter nodes, the other seven through ODV1 Direct LLM Call; the regrade route from the saved row's model; the batch stated as W4 read it.
D4 (W4-4). Line 12: the early alternate, the judge contradiction check and Panel Payloads added to the readers of the block.
D5 (W4-5). Line 13: draft 1 said no seat is skipped for its provider. FALSE for a family outside the nine. Now the family skip and the other recorded skip reasons are given as W4 read them.
D6 (W4-8). Line 18: three more drop cases.
D7 (W4-11). Line 20: the same closing round and the same earlier round are required.
D8 (W1 C3). Line 23: pkgQRD "Status: shown by a run" (run 42283, two judges returned and passed on return).
D9 (W1 C4). Line 11: the cut-off line has its own status, live and UNEXERCISED. Line 14: the second reply is marked live and UNEXERCISED.
W4-9: the live sentence on E-CLOSECON is not carried. E-CLOSECON is the log label of the close enforcer and the judge contradiction rows (its home is part 09); line 15 already says an AGREE question is a contradiction candidate (W4: TRUE).
Checked TRUE with no change: W4-1 (line 7), W4-2 as wired (line 8), W4-6 (line 14), W4-7 (line 16), line 4 refusals, line 12 placement and rule text, max_tokens 16000, defender first.

E. CARRIED FROM THE EARLIER TEXT AND NOT CHECKED AGAINST THE CODE
N1. Line 8: the count of six questions and "every judge then reads all six questions and answers" (W4: the ask text NOT CHECKED).
N2. Line 12: that the alternates in the child read a body that carries the block (W4: NOT CHECKED).
N3. Line 5: that a dry regrade writes three rows (W4: NOT CHECKED).
N4. Line 9 (the question forms and their wording) and line 10 (the list of checks in qrCheck): not asked of W4.
N5. Line 11: the qrQA rule (blank answer stored as null; the cut-off line).
N6. Line 3 "Init Seats keeps the token" and "A row saved without close rounds is regraded on six rounds"; line 4 "Named lists are rebuilt from today's corpus".
N7. The cost estimates of lines 17, 18 and 22.
