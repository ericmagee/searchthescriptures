ASK 700, ENGINE MANUAL REPAIR. PART 09.0 (Enforcers). NOTES ON DRAFT 1.

Sources: baseline version 330 (md5 b0d86b904a03a9380080281fe40d1205, 40,947 characters as stored, 100 lines); the compressed version 354 (f96ce51249ccb4005769f8598ac66a19, 36,574); live version 389 (md5 1d0a617666a7e1bfcf9a75c9a0b9b356, 36,635 characters, 71 lines); the Antigravity handoff draft.
Draft 1: part_09.0_draft1.md (md5 6345c5463343c9c97e40dd21ab06962e, 37,313 characters, 72 lines; stored form 37,315, md5 4e5829bbe6077b9b523c912f2b97e852), built by build_09.0_draft1.py.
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

E. CARRIED AND NOT CHECKED: to be listed in draft 2 from W4's answer to W4-5.
