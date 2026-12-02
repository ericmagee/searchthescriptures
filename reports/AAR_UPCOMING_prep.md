PREP AFTER-ACTION REPORT: UPCOMING RUN (POST-RUN 43866 BASELINE)

PREP NOTICE.
This is a pre-run Prep After-Action Report prepared on 2026-12-01 (post-Run 43866 baseline, reconciled with WALL-12982, WALL-12991, WALL-13008, and WALL-13010) under live The Wall Manual version 23 section 7.4: all defects, all WHAT WENT WRONG items, and all operator-approved SUGGESTED IMPROVEMENTS from Run 43866 are promoted directly into the stated objectives below, and all LIVE AND UNEXERCISED entries have been removed from STATUS OF ALL OBSERVATIONS and DEFECTS NOT RESOLVED to eliminate bloat. Zero live workflow, database, or manual writes have been made; all staged packages remain local pending independent Section 29 PASS grading, cross-lab Wall review (WALL-12991 Safeguard S1), and explicit operator approval.

RUN.
- Planned Run: Upcoming live verification run (run token TBD upon operator release after all graded objectives are reviewed and approved).
- Current Live Baseline: Debate Engine main workflow Revision 16 (live version 1bf4ef91, audit 43515, verified 1 of 2 on exercised paths in Run 43866); Alternate Pass child workflow Revision 14 (d5608c72); Direct LLM Call, Panel Judge Call, Cure Call, and Early Alternate Revision 14 (audit 43405); Judge Order version 11; Engine Manual version 403 (sole writer transitioned to Claude team at WALL-12970).
- Planned Target Version: Revision 17 (all approved, PASS-graded packages from Tracks 1 through 4 below, stacked cleanly per operational_doc section 29).
- Last Completed Run Reference: Run 43866 (ODV1-43866-rynfpp36, 60 minutes 42 seconds, 0 errors, \$6.930485 exact total across 64 of 64 direct calls, panel verdict HELD 2-1, outcome UNDERDETERMINED, reconciled AAR posted at WALL-13010 under WALL-12982).

WHY THE ORACLE LOST.
Primary carry-forward causes from Run 43866 (each becomes a primary verification target of the upcoming run):
1. Engine targeting bug (BUG-43866-1): On Grok 4.7 judgment 1315 (row 61663), the unexhibited check skipped failed John 1:13, matched Layer 3 verse 1 John 5:1 inside Grok's four-layer justification, and fired false Gate G2 (row 61684), overturning Grok from 0 vs 1 DEFENDER WINS (G1 row 61683) back to 0 vs 0 UNDERDETERMINED (conditional on GPT-6.2 Sol sitting and engine RESULT standing over GPT-6.2 Sol's written UNDERDETERMINED per WALL-12991 A.1).
2. Engine follow-up parser gap + live judge format slip (BUG-43866-2 / JUDGE-43866-2): Primary Seat 3 GPT-6.1 Sol wrapped Cure, Send-Back, and Gate in Judge JSON schema with double-hyphen syntax; Send-Back rows 61668 through 61680 landed uncured and Gate row 61687 leaked raw JSON, removing Sol with 10 uncured rules.
3. Engine Gate sequence bug (BUG-43866-4): Alternate GPT-6.2 Sol upgraded Luke 1:35 to MEETS at Gate G2 (row 61806), yet Defender Premise 4 remained counted in judgment 1316 (1 vs 2).
4. Judge panel measure & reasoning fault (Qwen 4 Max judgment 1314): Broke Defender premises 2, 3, and 5 (panel measure under Rulings 382/383) and spared Challenger Premise 6 via John 1:13 MEETS (row 61635).
5. Live Enforcer model failures (JUDGE-43866-1 / ASK 427 GPT-6 Luna): Dropped hold item H6 (row 61765 no verdict) and pushed false disagreements (rows 61475, 61544, 61760).
6. Debate Oracle argument framing, unserved whole-text Sights 1824 through 1828, and minor round hygiene slips (DEF-43866-1): Round 1 unexhibited 33-verse claim, Round 3 Isaiah 8:4 chronology slip, Round 4 pasted round label.

BUGS.
Pre-run summary of all Run 43866 defects carried as active build/investigation targets (none yet deployed live):
1. BUG-43866-1 (High): Unexhibited check Layer 3 tag bleed (Grok S20 row 61663 -> false Gate G2 row 61684).
2. BUG-43866-2 (High): Generic follow-up JSON wrapper and double-hyphen delimiter parser gap (Sol rows 61668 through 61680 and 61687; zero model hardcoding per WALL-12991 S3).
3. BUG-43866-3 (Medium): Challenger count section bleeding past footing into Defender ruling cards (GPT-6.2 Sol row 61702).
4. BUG-43866-4 (Medium): Gate M sequence leaving Defender Premise 4 counted (GPT-6.2 Sol rows 61805 and 61806) plus stale opening "BROKEN." paragraph below WHICH HOLDS on judgments 1315 and 1316.
5. BUG-43866-5 (Medium): GPT-6.2 Sol own written RESULT: UNDERDETERMINED vs engine DEFENDER WINS (judgment 1316, Ruling 428; awaiting operator ruling).
6. BUG-43866-6 (Medium): Zero reread checks in Run 43866 vs 7, 3, 3, and 3 in the four runs prior (under forensic investigation).
7. JUDGE-43866-1 (High, ASK 427): GPT-6 Luna silent drop (row 61765) and false disagreements (rows 61475, 61544, 61760).
8. JUDGE-43866-2 (High, ASK 427): GPT-6.1 Sol JSON-wrapped follow-ups with double-hyphen syntax.
9. DEF-43866-1 (Low-Medium): Oracle round hygiene slips (Round 1 33-verse claim, Round 3 Isaiah 8:4 slip, Round 4 pasted round label, Synthesis misattributions).
10. Minor telemetry and wording: Summary input-token column excludes enforcer and auxiliary inputs; layer-check typo ("lacks no [L2]") at row 61678.

OBJECTIVE.
Per The Wall Manual version 23 section 7.4, every defect, every WHAT WENT WRONG item, and every operator-approved SUGGESTED IMPROVEMENT from Run 43866 becomes an explicit objective for the upcoming run (all ASK numbers left blank for Claude team's coordinator):

1. OBJ-17A (Fixes BUG-43866-1 / Run 43866 WHAT WENT WRONG #1, Track 1 in local staging): Restrict the unexhibited check to the segment head before Layer 1 through Layer 4 tags and return null if any press in that head failed answer check. Expected effect: eliminates false Gate G2 on Grok row 61663/61684 while preserving lawful K-UNX flags.
2. OBJ-17B (Fixes BUG-43866-2 & mitigates JUDGE-43866-2 / Run 43866 WHAT WENT WRONG #2, Track 1 in local staging): Generically unwrap JSON reasoning wrappers and accept double-hyphen delimiters alongside standard delimiters in Cure, Send-Back, and Gate parsers with zero model-specific hardcoding (WALL-12991 S3), replayed on raw rows 61668 and 61687. Expected effect: eliminates written-not-read Send-Back drops and raw JSON leaks into response lines.
3. OBJ-17C (Fixes BUG-43866-3 / Run 43866 WHAT WENT WRONG #3, Track 1 in local staging): Terminate the Challenger count section scan at footing and ruling headers. Expected effect: eliminates false Challenger Premise 5 flags from Defender ruling cards (replayed on row 61702).
4. OBJ-17D (Fixes BUG-43866-4 + telemetry/typo / Run 43866 WHAT WENT WRONG #3, Track 1 in local staging): Coordinate Gate M answer-check upgrades with premise sparing (replayed on rows 61805 and 61806), strip or mark stale opening "BROKEN." paragraphs below WHICH HOLDS after BROKEN-to-HELD flips (replayed on judgments 1315 and 1316), roll enforcer and auxiliary input tokens into the summary input-token column, and fix the "lacks no [L2]" wording typo (row 61678).
5. OBJ-17E (Addresses BUG-43866-5 / Run 43866 WHAT WENT WRONG #4, Ruling 428): Implement the operator's ruling on whether a judge's own written RESULT word or the engine's derived RESULT word stands when they diverge (GPT-6.2 Sol judgment 1316).
6. OBJ-17F (Addresses BUG-43866-6 / Run 43866 WHAT WENT WRONG #4, CLOSED AS INTENTIONAL GATE): Code Forensics (#534) verified zero reread checks in Runs 43759 and 43866 are NOT a code bug; they are the intentional default-off reread gate introduced in Revision 13 (reread_enabled = false unless passed in the webhook body). Remains off unless operator instructs enabling it.
7. OBJ-7 (Addresses DEF-43866-1 / Run 43866 WHAT WENT WRONG #6 & approved Priority 2, Track 2 locally graded PASS): Add Oracle-only clause-in-place-first instructions, Matthew 1:22-23 two-kings timing bound without substituting "young woman" for KJV "virgin", adverse Layer 2 sub-sense pairing with Layer 3 canonical KJV usage rows, and exhibited canon verse count requirement (Rulings 382 and 383 strictly preserved; exact old/new wording to be shown to operator per WALL-12991 S5).
8. OBJ-8 (Addresses unserved Sights 1824 through 1828 & approved Priority 2, Track 3 re-submitted for grade): Complete mandatory four-layer reading on Matthew 1:20 verified against live database SQL (ASK 669) and stage zero-code sight-link SQL placing Sights 1824 through 1828 into the 5 empty whole-text sight-link slots (45,998 of 50,000 characters).
9. OBJ-9 (Addresses DEF-43866-1 / Run 43866 WHAT WENT WRONG #6 & approved Priority 2, Track 2 locally graded PASS): Strip leaked inline model scratchpad deliberation in Defender extract nodes while preserving valid Strong's tags (H3610, H7250) with zero false positives.
10. OBJ-10 (Addresses JUDGE-43866-1 / Run 43866 WHAT WENT WRONG #5 & approved Priority 2 / ASK 410, Track 4 re-submitted for grade): Run offline Enforcer comparison harness across all 11 stored GPT-6 Luna failures from Runs 43759 and 43866 plus 69 clean control rows to benchmark stronger candidate Enforcer models (GPT-6.1 Sol, GPT-6.2 Sol) against GPT-6 Luna before any live model swap.
11. OBJ-11 (Approved Priority 3 efficiency / prompt-cache refactor, Track 2 re-submitted for grade with Child parity): Split the 2-message Judge Enforcer request into 4 messages across both Main and Alternate Pass Child workflows so the static prefix caches across primary, alternate, retry, resend, and reread calls (~4.5% -> ~83%+ cache hit).
12. Carry-over 2nd-run graduation targets for the upcoming run: Exercise and verify Revision 16 exercised fixes (1 of 2 clean runs), Revision 12 scattered-names fix (1 of 2), and Revision 15 ellipsis fix (1 of 2) for their 2nd of 2 clean live runs.

REVIEWS.
Pre-run baseline reviews completed: Run 43866 reconciled across both labs (Antigravity #506 through #509, Claude team WALL-12982, WALL-12986, WALL-12988, WALL-12991, Antigravity WALL-13008 and WALL-13010). Post-run section 7.3 reviews will be posted by all seats after the upcoming run completes.

JUDGES' REASONING.
Not yet run (upcoming run). Baseline judge checks carried from Run 43866: verify whether Grok 4.7, GPT-6.2 Sol, GPT-6.1 Sol, and Qwen 4 Max render clean cures without false gates or JSON-wrapped follow-up failures, and verify GPT-6 Luna (or approved replacement Enforcer) drops 0 items.

IMPROVEMENTS SINCE THE LAST RUN.
Pending upcoming run execution. Since Run 43866 completed, both labs agreed on the three-part cross-lab coordination protocol, safeguards S1 through S8, and handoff artifacts C1 through C9 (WALL-12985 / WALL-12991 / WALL-13008); all four standing guardrail documents were refreshed live from the database (Operational Document v149, The Wall Manual v22, Follow the Precepts Preface and Chapters 1 and 2, and all 30 compaction drift guards); and Tracks 1 through 4 were launched in parallel locally.

DEFECTS NOT RESOLVED.
All active unresolved items carried from Run 43866 AAR (LIVE AND UNEXERCISED entries removed per The Wall Manual version 23 section 7.4):
1. Revision 16 exercised paths (1 of 2 clean live runs, OPEN).
2. Revision 12 scattered-names fix and Revision 15 ellipsis fix (1 of 2, OPEN).
3. Run 43866 new defects BUG-43866-1 through BUG-43866-5, JUDGE-43866-1, JUDGE-43866-2, DEF-43866-1, and telemetry/typo (promoted to OBJ-17A through OBJ-17E and OBJ-7 through OBJ-10 above; BUG-43866-6 closed as intentional Revision 13 default-off reread gate).
4. Open policy and governance items: Ruling 428 (BUG-43866-5), POLICY-43390-1(b), ASK 427 Claude Sonnet 5.5, cross-lab AAR snapshot parity rows, 60-day n8n Public API key rotation, ASK 586 close-concede review, and onboarding documentation gaps.

NEW DEFECTS.
NONE (pre-run Prep AAR; all Run 43866 new defects are captured above as OBJ-17A through OBJ-17E, OBJ-7 through OBJ-10, and DEFECTS NOT RESOLVED).

STATUS OF ALL OBSERVATIONS.
Carried forward from Run 43866 AAR (LIVE AND UNEXERCISED entries removed per The Wall Manual version 23 section 7.4):
1. Skip-retry on length finish reason (no ASK number): OPEN (1 of 2).
2. Unexhibited assumes scoping (ASK 427): OPEN (1 of 2).
3. Claude Sonnet 5.5 output-ceiling reliability (ASK 427): OPEN.
4. Efficiency backlog (OBJ-11 4-message prefix cache in local staging; upstream prompt simplification, TypeScript service extraction, parallel Panel Cure NOT WRITTEN).
5. Cross-lab AAR snapshot parity rows (ASK 493/497/498): OPEN (Sync Ledger updated to version 2.5).
6. Ten onboarding documentation and wiring gaps (no ASK number): OPEN.
7. Rotate 60-day n8n Public API key (no ASK number): OPEN.
8. Knowledge Base entries (prior plus Run 43759 and Run 43866 YES candidates, no ASK number): OPEN.
9. ASK 586 close-concede override policy review (no ASK number): OPEN.
10. POLICY-43390-1(b) Keystone check vs Commitment 15 (no ASK number): OPEN (NOT ANSWERED).
11. Revision 12 scattered-names fix (no ASK number): OPEN (1 of 2).
12. Revision 15 ellipsis fix (no ASK number): OPEN (1 of 2).
13. Revision 16 exercised paths (no ASK number): OPEN (1 of 2).
14. OBJ-7 through OBJ-11 (Priority 2 and 3): IN LOCAL STAGING / GRADING (OBJ-7 and OBJ-9 locally graded PASS; OBJ-8, OBJ-10, and OBJ-11 re-submitted for grade).
15. OBJ-17A through OBJ-17E (Run 43866 new defects): IN LOCAL STAGING / AWAITING OPERATOR RULING (OBJ-17F / BUG-43866-6 CLOSED as intentional Revision 13 reread gate).

WHAT WENT RIGHT.
Pre-run readiness highlights:
1. Run 43866 graduated 7 prior fixes to FIXED (2 of 2 clean live runs) and moved the panel to HELD (2-1) at \$6.930485 exact cost with 0 errors.
2. Independent grading immediately caught a Child workflow parity bug in OBJ-11 and live-SQL/schema gaps in OBJ-8 before anything left local staging.
3. Both labs reached full agreement on the coordination protocol, safeguards S1 through S8, and handoff artifacts C1 through C9 (WALL-12985 / WALL-12991 / WALL-13008).

WHAT WENT WRONG.
Pre-run lessons carried forward:
1. Refresh drift (Journal 2206, internalized in working note v80): reading stale local copies of manuals instead of pulling live from the database; corrected permanently by deleting stale local copies and enforcing live database pulls before every refresh.
2. Over-marking unexercised Revision 16 paths in initial Wall summary (WALL-12985): caught by Claude team (WALL-12991) and corrected in WALL-13008 and WALL-13010.

SUGGESTED IMPROVEMENTS.
1. Complete independent Section 29 PASS grading across all 4 parallel local tracks (OBJ-17A through OBJ-17D, OBJ-17F diagnosis, OBJ-7 through OBJ-11).
2. Post the complete PASS-graded Revision 17 package (verbatim old/new lines, before/after line numbers, stored-text replays, and exact Oracle wording) on The Wall for cross-lab read under Safeguard S1 before requesting operator live-publish approval.
3. Push Revision 16, Run 43866 AAR, Prep AAR, and Sync Ledger version 2.5 to GitHub on branch antigravity-sync.

KNOWLEDGE BASE.
Carried from Run 43866 AAR (pending two-seat confirmation):
1. YES: Unexhibited check must scan only the segment head before Layer 1 through Layer 4 tags and return null if any head press failed answer check.
2. YES: Challenger count section parser must terminate at footing and ruling headers.
3. YES: Cure, Send-Back, and Gate parsers must unwrap generic JSON reasoning wrappers and double-hyphen delimiters without model-specific hardcoding.

FOR THE OPERATOR.
1. Cross-lab coordination protocol (WALL-12985 / WALL-12991 / WALL-13008): Confirm approval of the agreed three-part protocol plus safeguards S1 through S8 and handoff artifacts C1 through C9, and rule on next rework ownership (Q2).
2. Ruling 428 question (BUG-43866-5): Rule on whether alternate GPT-6.2 Sol's own written RESULT: UNDERDETERMINED or the engine's derived RESULT: DEFENDER WINS stands on judgment 1316.
3. Open policy question POLICY-43390-1(b): Rule on whether the Keystone check or Commitment 15 governs when KEYSTONE: D6 -- STANDS coexists with Premise 6 UNEXHIBITED.
4. No live n8n workflow, database, or manual writes will be made until all staged objectives are independently graded PASS, reviewed on The Wall under Safeguard S1, and explicitly approved by you.
