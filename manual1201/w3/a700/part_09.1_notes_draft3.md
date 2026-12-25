ASK 700, ENGINE MANUAL REPAIR. PART 09.1 (Enforcers, second part: close-round checks, the second reading, send-back, gate, late gate, the enforcer). NOTES ON DRAFT 3.

Sources: baseline version 350 (md5 bf1da61d6714022d292db43a3c3d8422, 49,576 characters as stored, 77 lines); the compressed version 356 (c3bf59e8be352623d015cd7be9489cfd, 45,083); live (md5 56c6cdfbd36bd1f139d44e633898e8b7, 49,697 characters as stored, 66 lines of text); the Antigravity handoff draft.
Draft 1: part_09.1_draft1.md (md5 08686be23772102b8727f02428410010, 50,080 characters, 66 lines; stored form with its leading line break 50,081, md5 409dabb60a63f27e8ac230f5f3f51ac3), built by build_09.1_draft1.py.
Method: Wall 12994 to 12996, built on the LIVE lines as part 09.0 was. Reason: 44 of the 66 live lines are word for word the baseline lines, and the other 22 differ; most of those were rewritten to describe engine Revisions 12 to 16 (the layer check on adverse lines, the layer item at the gate, the self-check at the first gate, the batch enforcer call, the direct call workflow). The baseline does not describe those; the live lines do.
Requirements: Wall 12883 item 8 (pkgLAY: the one-run limit of the TRIAL items and the AAR ruling were lost); Wall 12883 (pkgERS: the retryOnFail sentence, absent at version 356: it is in the live line now); Wall 12919 item 11 (the layer item at the gate matches live code and contradicts every earlier manual version; "every answered item" was too broad); the status lines.

Draft 2: part_09.1_draft2.md (md5 08c0bfafb99e2c66b485868863fb7852, 51,721 characters, 66 lines; stored form with its leading line break 51,722, md5 896f1ece5cec180b76ad2ed2b05f160e), built by build_09.1_draft2.py from the live lines. Sections A to D below are as written for draft 1; section E holds what draft 2 changed and section F what is still not checked. 22 of the 66 lines differ from draft 1 (draft lines 11, 12, 15, 16, 20, 21, 22, 35, 36, 37, 38, 43, 44, 46, 53, 55, 58, 59, 60, 62, 65, 66).

A. WHAT THE BASELINE HELD THAT THE LIVE TEXT DOES NOT (by a line compare; baseline line numbers)
A1. B8 to B12, B27, B30, B35, B38, B46, B69, B70: "Why", "Size", "Shown offline" and Wall-number lines. History; not restored (section 0: the body holds what the engine does).
A2. B41: "TRIAL for one run, counting nowhere"; B51: "The TRIAL part is ruled on at the AAR of the next run: it goes LIVE, is changed, or is dropped." Lost (Wall 12883 item 8). Draft 1 restores the limit as it stands today, in the TRIAL line: "TRIAL (logged, counting nowhere; a TRIAL item goes LIVE, is changed or is dropped only on the operator's ruling)". For W1 (C7).
A3. Status: the baseline said "Not shown by a run" of ASK 355 (B27), ASK 353 (B35), ASK 586 J6 (B50), ASK 634 (in B52, with its mark), ASK 624.5 (B66, with its marks) and pkgERS (B72, B73: "Only a live run shows the new nodes ran"). The live text has no status line at all. Draft 1 puts a placeholder status on each of the six; W1 reads the record (section C).
A4. B41, B52: the Shared Library line numbers 3501 and 1757 are gone from those lines; the live text carries other line numbers (section B, W4-1).
A5. B72: "The source of the 35296 abort is not read." History of one execution; not restored.
A6. Everything else in the baseline stands in the live text word for word, or reworded with the same meaning (B17: the call node names; B34: "(section 17)" dropped; B55, B61, B63: the self-check now runs at the first gate too).

B. FOR W4 (engine facts to check against the live engine 1bf4ef91 and the child d5608c72)
W4-1. Every Shared Library line number in the part: "line 3500" (twice, module ECW), "lines 2647 and 3354", "line 3361", "line 3406", "line 2688", "lines 3198 and 3200", "LIB 3950" (twice), "LIB 3951-3952", "LIB 3462", "LIB 3946-3948", "LIB 3949", "lines 1458, 1468, 1477", "lines 2401, 2927, 2958, 3489". Is each right in the live library? (Proposal for the team, not in draft 1: name the function and drop the number, as the live line already does for gdsDash2024.)
W4-2. The LAYERS lines (draft lines 30 to 37): the three LIVE classes and their wording (STANDS-L1; KEYSTONE / RESULT with nocol and isAdvRK; ADVERSE-COL, ADVERSE-AC, ADVERSE-PREM); the TRIAL list (STANDS-FIT, UND-SIDES, K-LYR); the cure line (LAYF, lay_counted, __oaSkip, lay_gate, gbEmit2024, eLayGateCure2024, eLayGateCtx2024, pkgOPA skipping src E-LAY). Wall 12919 item 11: does the line say only what the code does (an uncured live E-LAY item that meets the Option A skip goes to the gate once and counts if still uncured), and nothing broader?
W4-3. "Engine-derived KEYSTONE and RESULT lines end with GROUND: ..." is true of live Revision 16.
W4-4. SEND-BACK AND APPLY (draft line 44): the live additions: bare "|| RETRACTED:" read as CHANGE TO; __prevTo; CLR LBL with RULING; the pkgRCD sync sentence (6.4e); pkgRFL; the last sentence on UNCURED rows and the RECORD-ONLY exception in the merges.
W4-5. THE GATE (draft line 45): the E-LAY and E-SCK items at the gate; the mid-gate RESULT DIFFERS re-check; gateAnsGround2024.
W4-6. The self-check lines (draft lines 47 to 58): P Gate Build calls gbEmit2024 on every seat; gate_skip; sckRecBody2024 and sckRecAppend2024; sckAddRead2024, sckEval2024, sckRowsAudit2024.
W4-7. THE ENFORCER line (draft line 59): Enforcer Batch Split, Primer, Batch Rest, Enforcer Group Batch Call openrouter; all enforcer calls through ODV1 Direct LLM Call; Enforcer Batch Rest Direct openai; Gemini body.contents handled in Send Back Build, Gate Build and Late Gate Build.
W4-8. pkgERS (draft lines 60 to 62) and pkgES2 (draft lines 63 to 65): node names and the retryOnFail sentence.
W4-9. The second reading line (draft line 12): "Judge Enforcer Call openrouter via ODV1 Direct LLM Call, and its Alt and R2 Alt copies, carry no node retry".

C. FOR W1 (status lines; draft 1 holds "live and UNEXERCISED until a run" on each as a placeholder)
C1. ASK 355 (the CARRIED BY is never the line's own pressed verse). Mark: an E-COL or E-HOLD push HELD with the pressed-verse reason.
C2. ASK 353 (footing push not sent; footing withdrawal UNCURED). Mark: either reason text in a stored row.
C3. ASK 586 J6 (a DISAGREE answers every GROUND verse). Mark: "ENFORCER HELD (pkgECW, recorded, not sent b..." row.
C4. ASK 634 (a FORCED change whose flagged line is not in the text). Baseline mark: that item's gate row reads "the gate change was applied" and CURED.
C5. ASK 624.5 (the self-check). Baseline marks: an E-SCK row that is sent and answered.
C6. pkgERS (the one resend). Mark: esr.resent above 0, or a Resend Call node that ran.
C7. The TRIAL limit of pkgLAY (A2): has the operator ruled on STANDS-FIT, UND-SIDES or K-LYR since the baseline? If not, the draft sentence stands.
C8. Whether pkgPCQ, pkgES2, the late gate and the layer item at the gate (Revision 15) need a status line of their own.

D. NOT CHECKED BY W3
D1. No sentence of the live text was checked against the code by W3; the 44 lines that equal the baseline are carried, and the 22 that differ are for W4.
D2. Wall 12919 item 11 asks that the operator's approval of Revision 15 be named for the layer item at the gate. It belongs in the log row of this write, not in the body; W1 to name the record.

E. WHAT DRAFT 2 CHANGED (draft line numbers; each with its source)
E1. Shared Library line numbers are out of the part; the function or module name stays (W4 Wall 13181: several numbers were wrong; agreed W1 Wall 13177). Lines 15, 16, 22, 44, 53, 55, 59.
E2. Line 11, the second reading: the first call nodes carry no node retry; `Judge Enforcer Call openrouter` in the engine is a Code node that reads the batch reply, and its Alt and R2 Alt copies call ODV1 Direct LLM Call (W4 Wall 13186). "(3 tries each)" on the Retry Call nodes is cut: FALSE, no Retry Call node sets retryOnFail or maxTries (W4 Wall 13195).
E3. Line 35, the TRIAL items of the layer check: ERROR W3 in draft 1, which said "logged, counting nowhere". A TRIAL item IS sent to the judge as a send-back item with the reason "LAYERS (pkgLAY, Commitment 13, TRIAL)"; left uncured it removes no seat and counts in no drv_uncured; merged into another item on the same line, that item's rule decides; the STANDS-FIT LINK STATE form is recorded only (W4 Wall 13186; W1 Wall 13187: by design, no escalation). Status: UND-SIDES and STANDS-FIT shown by runs (W1 Wall 13187).
E4. Line 36, the cure of a layer item: the live text said an item "that fails Option A" goes to the gate. FALSE. Every uncured live (not TRIAL) E-LAY item that was answered, raised no error and whose row is not already UNCURED gets lay_gate, whether or not Option A is met; Option A decides only the reason text (the two texts are quoted). The LAYF sentence and the AUDIT v58 sentence are cut: LAYF is never written (W4 Wall 13182). This also meets Wall 12919 item 11. Status: shown by runs (W1 Wall 13185).
E5. Line 37, GROUND: only a KEYSTONE or RESULT line derived by the send-back apply (sbApply2024) ends with GROUND; the lines the cure recompute writes carry none (W4 Wall 13182).
E6. Line 44, the RECORD-ONLY exception: the panel logic is in `Alternate Merge Seat`, not `Alternate Merge`; the alternate logic in `Alternate Merge 1` (W4 Wall 13195). The child's node is not named (F3).
E7. Line 59, THE ENFORCER, the chain: rewritten as wired (W4 Wall 13184 and 13195): Panel Cure Check, Enforcer Build, Judge Enforcer Build, the enforcer batch, Enforcer Resume, Enforcer Needed?, Enforcer Call openrouter, the retry and resend steps, Enforcer Record, Judge Enforcer Resume, Judge Enforcer Needed?; the no branches go to Enforcer Record. Draft 1's "Enforcer Record -> Alternate Needed?" was FALSE. In the batch only Enforcer Batch Primer is a call to ODV1 Direct LLM Call; the rest goes through two HTTP Request nodes; three Code nodes hand out the replies; every Retry, Resend, Send Back, Gate and Late Gate Call node is a call to ODV1 Direct LLM Call (W4 Wall 13184).
E8. Line 62, pkgERS: the live sentence "Because Retry Call and Resend Call carry retryOnFail ..." was FALSE. Now: no Retry Call or Resend Call node has retryOnFail set, each has onError continueRegularOutput, so n8n makes no retry of its own and the one resend is the only retry (W4 Wall 13184, 13195).
E9. The name DeepSeek for the enforcer is replaced by "the enforcer" in eleven places (lines 12, 15, 16, 20, 21, 60, 66), and the node name `Enforcer Call deepseek` by `Enforcer Call openrouter` (line 66; name confirmed by W4 Wall 13195). Reason: the part itself says the enforcer model is RS.enforcer (luna). No replaced word stood inside a quoted engine string (checked by search of the live text). FOR W1: say if any of these should stay.
E10. Status lines (W1 Wall 13177, 13185, 13187; W4 Wall 13184, 13188): ASK 355 and ASK 586 J6: shown by runs. ASK 624.5: a CHANGE answer is shown by runs; KEEP, NO REPLY and NOT READ are live and UNEXERCISED until a run. The late gate: shown by runs. pkgES2: confirm and hold are shown by runs; the fall back to sample 1 is live and UNEXERCISED until a run. ASK 353, ASK 634 and pkgERS keep "live and UNEXERCISED until a run" (pkgERS never fired, W4 Wall 13188; ASK 634 cannot be told apart in the rows, W4 Wall 13184). pkgPCQ has no status line (F1).

F. NOT CHECKED (carried into the card text)
F1. pkgPCQ: no status read.
F2. K-LYR among the TRIAL items; "it counts in drv_uncured if still uncured after the gate" for the layer item (W4 did not check either).
F3. Which child node (R2 Alternate Merge Seat or R2 Alternate Merge) carries the RECORD-ONLY exception (W4 Wall 13195); the draft says "the child's merge of a second alternate pass".
F4. The stripping detail of gateAnsGround2024 (the MEETS and ANSWER blocks, the negated clauses) (W4 Wall 13195).
F5. "on every seat's post-send-back R1": the call site is per seat inside the gate loop; whether an early return precedes it for some seats (W4 Wall 13195).
F6. The 44 lines that equal the baseline word for word, other than the sentences named in sections B and E.

G. FOR AFTER REVISION 17
G1. Line 44: the mid-gate RESULT DIFFERS re-check is true of live (__rsShift). The Revision 17 candidate replaces it with the late gate routing (W4 Wall 13195); the line is revised when Revision 17 is written.
G2. LAYF is dead code in the live library (never written). An engine tidy-up for the coordinator to number; not a manual matter.

H. WHAT DRAFT 3 CHANGED (draft 3: part_09.1_draft3.md, md5 5bf2935bebc19c5d2335e0b97a7ad10f, 52,196 characters, 66 lines; stored form 52,197, md5 e66debd97ddbdb09bb987fdcbc94cdf0; built by build_09.1_draft3.py). Only line 66 differs from draft 2.
H1. ERROR W3 (draft 2, E9): "the same the enforcer check" now reads "the same enforcer check" (W1 Wall 13198).
H2. The K-W / K-S3 call sentence (W4 Wall 13197): the call is sent in the enforcer batch and its reply is handed out by Enforcer Call openrouter (a Code node that makes no call); what "fails" means; the split is into groups of at most 7 whole items, at least 2 groups, each sent once through Enforcer Retry Call openrouter; a message with fewer than 2 ITEM blocks, or whose blocks do not cover every id, is not split and not resent (esr_unsplit).
For the log row of the write: Revision 15, audit_log 43433 (approval as recorded by Antigravity) (W1 Wall 13198).

