ASK 700, ENGINE MANUAL REPAIR. PART 09.0 (Enforcers). NOTES ON DRAFT 3.

Sources: baseline version 330 (md5 b0d86b904a03a9380080281fe40d1205, 40,947 characters as stored, 100 lines); the compressed version 354 (f96ce51249ccb4005769f8598ac66a19, 36,574); live version 389 (md5 1d0a617666a7e1bfcf9a75c9a0b9b356, 36,635 characters, 71 lines); the Antigravity handoff draft.
Draft 3: part_09.0_draft3.md (md5 3668fe3bfa481c1b6a693bd0ba79a053, 39,311 characters, 72 lines; stored form 39,313, md5 ce65cec080204a8f79e6a34014874ef0), built by build_09.0_draft3.py. Draft 2 was 8c7ec1055545379e11e6eabdb04b36fd (Wall 13165); draft 1 was 6345c5463343c9c97e40dd21ab06962e (Wall 13160). Sections A, B and C below are as written for draft 1; section D holds what draft 2 changed; section F holds what draft 3 changed.
Method: Wall 12994 to 12996, with one difference from the earlier parts, stated here: this draft is built on the LIVE lines, not the baseline lines. Reason: Wall 12883 C found no loss in 09.0 from version 330 to 354, and a line-by-line compare (W3, this turn) shows that 62 of the 71 live lines are word for word the baseline lines; the other nine differ only as listed in section A. What the compression took out of this part is what the method does not carry anyway (Size, Why, Shown offline, dates, a quoted operator sentence, WALL references, first-run checks).
Requirements: Wall 12883 item B (the cure-call constraints lost from 354 to 389: the bodies, credentials, 900 s timeout and continue-on-error; x-grok-conv-id odv1-<parent execution id>; "a change to a cure call body is made once, in the child"; the x-ai reasoning relay limit); Wall 12919 item 10 (the status lines of pkgCPD, ASK 434 and pkgCRF).

A. EVERY BASELINE LINE THAT DIFFERS FROM THE LIVE LINE (baseline line numbers; all other baseline lines stand in the live text and in draft 1 word for word)
4 CURE CALLS: REWRITTEN. The routing is taken from live version 389 (eight routes; Prepare Cure Request; Cure Call Route; Normalize Cure Response), less its library line numbers; the four constraints of Wall 12883 B are put back in the baseline's words; the list of the parent's call nodes is the baseline's. The live sentence on cure_trial_resend becomes a line of its own after it. W4 TO CHECK every clause.
5 pkgFLR: live text, which is the baseline less "Size: code +888, prompt 0."
6 to 13 pkgMSO: live text, which is the baseline's eight lines joined into one, less the Size line.
15 pkgSDS: live text, the baseline less Size.
18 ASK 638 part A (pkgCPD): live text, the baseline less "Not shown by a run. Mark for the first run ..."; a status line is added.
19 to 24 ASK 434: live text, the baseline's "What it does" and "Reach" less Why, the count of stored prompts, Shown offline and the mark; a status line is added.
25 pkgECG: live text, the baseline less Size.
32 K-G3: live text, the baseline less the date and the quoted sentence.
47 K-G10: live text, the baseline less "K-G9 is retired:" (W4-6).
56 K-W: one full stop added in the live text.
76 to 93 JSON CURE ANSWERS and pkgCRF: live text (one line), which holds the baseline's rules and both Limits; Why, Size, Benefit, the counts and the first-run check are not carried; a status line is added.
101 Size: not carried. 102 Limits of S-E: live text, the baseline less "the check raised these before the change too".

B. FOR W4 (engine facts to check against the live engine and the child ODV1 Cure Call)
W4-1. The CURE CALLS line, clause by clause: the parent's call nodes as named; what each sends; the route list (deepseek, openai, gemini, grok, mimo, openrouter, skip, anthropic) and `cure.skip ? 6 : cure.jidx`; where a qwen or meta seat's cure call goes; Prepare Cure Request; Cure Call Route (0 to 5 and 7 to a provider node, 6 to Skip Return, any other to Provider Removed Stop); Normalize Cure Response.
W4-2. The four constraints of Wall 12883 B, each: the calls keep the bodies, credentials, 900 s timeout and continue-on-error; the header x-grok-conv-id is odv1-<parent execution id>; the parent node returns the raw reply; a cure body sent to an x-ai model carries no relayed reasoning; a change to a cure call body is made once, in the child.
W4-3. The new line on cure_trial_resend: is the condition "no LIVE item and no unanswered item" right (the live text says "0 enforced LIVE/silent K-defects")? Does it hold for panel seats only, or also for the single judge and the alternates?
W4-4. ASK 434: is cureSupHead still in the live engine 1bf4ef91 as written (Antigravity's Revision 17 is to remove it; this part describes the live engine)?
W4-5. The rule table (lines 15 to 58 of the draft, K-B to E-ASM) and the lines LIVE AND TRIAL, ONE RULE TABLE, CURE LABELS, K-FC, KEYED LINES, SYNTHESIS CHECKS and S-E: these stand unchanged from version 330. Please check each row and line you can against the cure library and say which you did not check. The rows that carry "(TRIAL)" in their name against ENF_STATUS in particular.
W4-6. K-G10: the baseline says "(K-G9 is retired: such a verse is not a witness)"; the live text dropped "K-G9 is retired"; the table still has a K-G9 row. Which is true?
W4-7. pkgCRF line: xkRF() unused and left empty; the ANSWER FORMAT note; the unwrap of a reply inside another JSON object.

C. FOR W1 (status lines; draft 1 holds a placeholder reading)
C1. ASK 638 part A (pkgCPD): draft "live and UNEXERCISED until a run". Its mark: an AUDIT v50 COUNTED PREMISES DERIVED line in stored judge text.
C2. ASK 434: draft "live and UNEXERCISED until a run". Its mark: a head "SUPERSEDED BY SEND-BACK" or "SUPERSEDED BY RECOMPUTE" in stored text.
C3. pkgCRF: draft "live and UNEXERCISED until a run". Its mark: cure calls of terra, sol or luna that read cached tokens and whose replies were read as cure_lines.
C4. Whether pkgFLR, pkgMSO, pkgSDS, pkgECG and the cure_trial_resend line need a status line (the baseline gave them none).

D. DRAFT 2: CHANGES FROM DRAFT 1 (W4 code check Wall 13162 and 13163 on live engine 1bf4ef91, child d5608c72, ODV1 Cure Call 84200a6b; W1 status checks Wall 13161 and 13164)
D1 (W4-1). CURE CALLS: the two R2 nodes are in the child; `item` is the whole input item; the route. Draft 1 gave "cure.skip ? 6 : cure.jidx" and eight routes. FALSE. Now: 6 on a skip, otherwise the family's place in a list of ten (qwen 8, meta 9), the three family names read as others, a seat with no family placed by model id, an unknown family to 5; the expression repeated in the 11 call nodes; an invalid route or a body that is not an object goes to Provider Removed Stop.
D2 (W4-2). "The calls keep the bodies": FALSE as worded; now "rebuilds the body for the provider". "The parent node returns the raw reply": FALSE; now the parent receives the normalised reply. The 900 s timeout, continue on error, the x-grok-conv-id header (on the grok and openrouter nodes), no relayed reasoning and "made once, in the child" (now said of how the body is shaped) are TRUE and kept.
D3 (W4-3; W4 13163 (2)). The cure_trial_resend line: Panel Cure Needed? and Panel Cure Build stated apart; "no LIVE item and no silent item"; the skip text and the row Panel Cure Check writes; the single judge and the alternates are asked either way. The draft 1 clause "its drv_uncured is 0" is out (not read by W4); the row's own words "it removes no seat" stand.
D4 (W4-5, W4-6). K-G9 row: marked as not raised by any code. LIVE AND TRIAL: one sentence added on the names where this table and ENF_STATUS differ (K-G3 and K-G9 named there and not raised; C4-RENUM, C4-PRESS and K-GLS there and not here; K-G2, K-G5, K-U and K-K here and not there). The statuses themselves are not copied: ENF_STATUS is their home.
D5 (W4-7; W4 13163 (1)). pkgCRF line: "xkRF() is unused and left empty" is FALSE (it does not exist) and is out; cureBody takes response_format off every cure body; the note goes to the four xkJsonModels when the family is not gemini; the unwrap is stated as cureUnwrap reads it (reasoning, then reason, then answer; another key is not unwrapped).
D6 (W1 13161, 13164). Status: ASK 434 shown by runs; pkgECG shown by runs; pkgCRF split (cache read and the reading from the reasoning string shown by runs; the cure_lines form UNEXERCISED); ASK 638 part A, pkgFLR, pkgMSO, pkgSDS and the cure_trial_resend line UNEXERCISED.
W4-4: cureSupHead is live as written (TRUE); no change.

E. CARRIED AND NOT CHECKED AGAINST THE CODE
N1. That each of the nine cure call nodes holds its provider's credential (W4: credentials NOT CHECKED).
N2. The Catches and Cure columns of the rule table, row by row (W4: NOT CHECKED; the rule names and the TRIAL marks were checked against ENF_STATUS).
N3. The lines LIVE AND TRIAL (other than the added sentence), ONE RULE TABLE, CURE LABELS, K-FC, KEYED LINES, SYNTHESIS CHECKS and S-E (W4: NOT CHECKED).
N4. ASK 434: the callers one by one and the kcmtGrade2024 skip (W4: NOT CHECKED; the head itself is TRUE).
N5. The opening paragraph and the lines WRITTEN RESPONSE, RETRACTED, CONSEQUENCE, pkgFLR, pkgMSO, pkgSDS, ASK 638 part A and pkgECG: not asked of W4; they stand word for word as in version 330.

F. DRAFT 3: CHANGES FROM DRAFT 2 (W4 Wall 13167 items 1 to 4, read on live engine 1bf4ef91 and child d5608c72; W1 Wall 13168 G1 to G4; W1's PASS of draft 2 in Wall 13166 is withdrawn). Four places, all in two lines; nothing else differs from draft 2.
F1 (G1). CURE CALLS: "each of the 11 call nodes" is now "each of the 12 call nodes" (10 in the engine, 2 in the child; the node list in the same line names 12). The figure 11 came from W4 13162 (W4's error, Wall 13169); W3 did not count the list it had written.
F2 (G2). The model list of xkJsonModels() is written as the code holds it: `openai/gpt-6.1-terra`, `openai/gpt-6.1-sol`, `openai/gpt-6.2-sol`, `openai/gpt-6-luna`, with "the model id must equal one of them". W3 had dropped the prefix.
F3 (G3). The head of the line names pkgXK B in place of pkgCRF: no live code carries the tag pkgCRF; the cureBody change is tagged pkgXK B and the unwrap pkgCJR (already named in the line). The live text and the baseline carried pkgCRF. NOT CHECKED: whether any record outside the code names the change pkgCRF.
F4 (G4). The loose read: a reply that opens with "{" and does not parse is read from the text after the key only when it holds a literal \n (cjrLoose2024); with no literal \n it is read as it is. Both halves are now stated.
W4 13167 confirmed TRUE: the cure_trial_resend line; the K-G9 row note; the sentence on K-G3 and K-G9 in ENF_STATUS; "the six cure Builds and six cure Normalize nodes".
