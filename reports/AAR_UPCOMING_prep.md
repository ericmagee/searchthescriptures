PREP AFTER-ACTION REPORT: UPCOMING RUN (POST-RUN 44109 BASELINE)

PREP NOTICE.
This is a pre-run Prep After-Action Report prepared on 2026-12-02 (post-Run 44109 baseline, under live The Wall Manual version 23 section 7.4): all defects, all WHAT WENT WRONG items, and all operator-approved SUGGESTED IMPROVEMENTS from Run 44109 are promoted directly into the stated objectives below, and all LIVE AND UNEXERCISED entries are omitted from STATUS OF ALL OBSERVATIONS and DEFECTS NOT RESOLVED to prevent bloat. The operator approved all Run 44109 AAR suggestions and pre-approved any solutions both teams agree to for correcting Run 44109 issues (2026-12-02 01:41 CST). Zero live workflow writes will be made until every Revision 18 fix is independently graded PASS and cleared by Claude's Safeguard S1 cross-lab review.

RUN.
- Planned Run: Upcoming live verification run on Revision 18 (run token TBD after Revision 18 PASS grade, Claude S1 review, and live publish).
- Current Live Baseline: Debate Engine main workflow Revision 17 (live version 5ad08982-98b2-4da4-a6bd-550d18dff381, commit a1a684a, canon_md5 19efd57f2ed875267bf0682d549f6a86, lib_sha16 81025431c60b1568, audit 43815, verified 1 of 2 on exercised paths in Run 44109); Alternate Pass child workflow Revision 14 (d5608c72); Direct LLM Call, Panel Judge Call, Cure Call, and Early Alternate Revision 14 (audit 43405); Judge Order version 11; Engine Manual version 418 (owned by Claude W3).
- Planned Target Version: Revision 18 (BUG-44109-1 through BUG-44109-4, OpenAI 2-message Judge Enforcer prefix-cache fix, plus any additional Run 44109 fixes agreed upon with Claude's team).
- Last Completed Run Reference: Run 44109 (ODV1-44109-81fsx3wp, debate_results row 0766e0b8-4d79-4872-95b2-7abc71c3b485, 86 minutes 28 seconds, 0 errors, \$9.230264 exact total across 83 of 83 direct calls, outcome DEFENDER PREVAILS, panel verdict HELD 2-1 / 3-0 derived, AAR reports/AAR_44109_ODV1-44109-81fsx3wp.md, Section 7.3 review WALL-13242).

WHY THE ORACLE LOST.
NONE LOST in Run 44109 (the Debate Oracle won DEFENDER PREVAILS / HELD 2-1, 0 vs 2 on GPT-6.1 Sol, 0 vs 2 on GPT-6.1 Terra, 1 vs 2 on GPT-6.2 Sol). Primary verification targets carried forward from Run 44109:
1. Single dissenting judge contradiction (BUG-44109-4): Alternate GPT-6.2 Sol (row 1317) flipped Luke 1:35 to MEETS at E-GATE G6 (so all five Defender Premise 4 ANSWER CHECK lines read MEETS) while keeping Defender Premise 4 counted UNEXHIBITED on Luke 1:35 at G1. No post-E-GATE B7 check caught the contradiction.
2. Two false primary-judge removals (BUG-44109-1 and BUG-44109-2): Qwen 4 Max (row 62479) and Grok 4.7 (row 62493) were falsely removed by pre-existing Shared Library parser bugs despite valid gate answers, inflating runtime by ~30 minutes and cost by ~\$3+.
3. Debate Oracle DG-8 violation in rounds (DEF-44109-1): Gemini 4 Hydrogen used Deuteronomy 22:23-24 as positive legal footing for the espousal across CR2, CR3, and CR4 (4 instances), violating DG-8; Sights 1824 through 1828 remained unlinked in debate_sight_links during Run 44109.

BUGS.
Pre-run summary of all Run 44109 defects carried as active Revision 18 build targets (none yet deployed live):
1. BUG-44109-1 (High, Shared Library gateForced2024 LIB[1777]): Anchored ^FORCED at string start while LIB[2396] asked for both a deciding sentence and a FORCED line, falsely rejecting Qwen 4 Max's valid prose + FORCED: D1 vs C5 reply (row 62479, 0 faults in VM replay) and triggering an unnecessary alternate seating.
2. BUG-44109-2 (High, Shared Library ECL.ground LIB[1854]): Strips -- ANSWER: and -- DECIDES but does not strip -- MEANS:. On Grok 4.7 Gate G13 (row 62493, John 1:13), MEANS ended with John 1:12." and outer quotes around the 4-layer reason caused ECL.PAIR to pair John 1:12 with " -- MISSES -- " and return NOT COUNTED despite all 4 layers standing verbatim, triggering an unnecessary alternate seating.
3. BUG-44109-3 (Medium-High Cost, Panel Cure Build 1..3 and Alternate Cure Build): Cure payload omits run_token, so Cure sub-workflow falls back to parent_exec ("44109") instead of run_token ("ODV1-44109-81fsx3wp") for prompt_cache_key, causing cr=0 (complete OpenAI prompt cache miss across 481,920 uncached input tokens on all 3 OpenAI cure calls, wasting roughly \$0.85+).
4. BUG-44109-4 (Medium, post-E-GATE B7 self-contradiction gap + stale body prose): Missing post-E-GATE B7 count-consistency check allowed GPT-6.2 Sol (row 1317) to keep Defender Premise 4 UNEXHIBITED on Luke 1:35 after flipping Luke 1:35 to MEETS at G6; stale RULING Premise 6 card stayed UNEXHIBITED on row 1317 and 4 stale pre-retraction BROKEN prose spots remained on GPT-6.1 Terra (row 1318).
5. DEF-44109-1 (Medium, Debate Oracle DG-8 violation): Gemini 4 Hydrogen used Deuteronomy 22:23-24 as legal footing for the espousal in 4 instances (CR2-CR4), plus 2 minor CR2 citation slips corrected in CR3/CR4.
6. Minor telemetry/wiring notes (Low): debate_results.conceded_split stores null on panel runs (populated per-judge on debate_judgments); Init Seats comment claims question_trial defaults on while code defaults it to false.

OBJECTIVE.
Per The Wall Manual version 23 section 7.4, every defect, every WHAT WENT WRONG item, and every operator-approved SUGGESTED IMPROVEMENT from Run 44109 becomes an explicit objective for the upcoming Revision 18 run (ASK numbers left blank for Claude Seat 36):

1. OBJ-18A (Fixes BUG-44109-1, operator-approved): Update gateForced2024 (LIB[1777]) so FORCED: is matched anywhere inside a gate reply segment (even when preceded by a deciding sentence as prompted by LIB[2396]), replayed on raw row 62479 and negative controls. Expected effect: eliminates false K-G4 removals when judges include a deciding sentence before FORCED:.
2. OBJ-18B (Fixes BUG-44109-2, operator-approved): Update ECL.ground (LIB[1854]) to strip -- MEANS: alongside -- ANSWER: and -- DECIDES before ECL.PAIR runs, replayed on raw row 62493 and negative controls. Expected effect: eliminates false E-LAY removals when MEANS ends with a verse reference and the reason block uses outer quotes.
3. OBJ-18C (Fixes BUG-44109-3, operator-approved): Pass run_token in Panel Cure Build 1..3 and Alternate Cure Build payloads so the Cure sub-workflow uses the same prompt_cache_key as the initial judge call. Expected effect: eliminates cr=0 OpenAI cache misses on cure calls (saving ~480k uncached input tokens per multi-OpenAI run).
4. OBJ-18D (Fixes BUG-44109-4, operator-approved): Add post-E-GATE B7 count-consistency verification (or late-gate routing) so a judge cannot keep a premise counted UNEXHIBITED on a verse whose ANSWER CHECK was upgraded to MEETS at E-GATE (replayed on GPT-6.2 Sol row 1317).
5. OBJ-18E (OpenAI Judge Enforcer 2-Message Prefix-Cache Refactor, operator-approved): Keep the 2-message (system + user) structure and place run-constant SYS + __JAGR + RULES + ROUNDS_IN_FULL in messages[0] (system), with only batch-variable PS + ITEMS in messages[1] (user), across Main and Alternate Pass Child parity. Expected effect: raises OpenAI Enforcer cache hit rate from 4.3% to ~87-95%, unlocking the switch to GPT-6.2 Sol as Judge Enforcer at ~\$1.12/debate.
6. OBJ-18F (Addresses DEF-44109-1, operator-approved): Coordinate with Claude W3 on linking Sights 1824 through 1828 into the 5 empty whole-text slots of debate_sight_links (zero code change) to reinforce DG-8 espousal framing.
7. OBJ-18G (Team-Agreed Run 44109 Additions, pre-approved by operator): Fold in any additional Run 44109 engine fixes agreed upon with Claude's team on The Wall (such as any additional items from Claude's consolidated Run 44109 report).
8. Carry-over 2nd-run graduation targets for the upcoming run: Exercise and verify Revision 17 exercised fixes (RESULT DIFFERS KEEP, SCK624, Late Gate K-G4, PKG-LAY wording, cureUnwrap JSON unwrap, Panel Tokens 4-bucket accounting; 1 of 2 clean live runs) and Revision 15 Fix 15.3 (E-PRESS ellipsis split; 1 of 2).

REVIEWS.
Run 44109 Antigravity Section 7.3 review posted at WALL-13242 (anchoring WALL-13235); Claude team consolidated Run 44109 report graded PASS on WALL-12985. Post-run section 7.3 reviews will be posted by all seats after the Revision 18 run completes.

JUDGES' REASONING.
Not yet run (upcoming Revision 18 run). Baseline checks carried from Run 44109: verify zero false removals on Qwen 4 Max and Grok 4.7, verify OpenAI cure calls hit prompt cache (cr > 0), verify OpenAI Enforcer hits ~87-95% cache rate, and verify zero post-E-GATE B7 contradictions.

IMPROVEMENTS SINCE THE LAST RUN.
Pending upcoming Revision 18 run execution. Since Run 44109 completed, all 6 Antigravity seats completed a live-pull refresh (log_build 43915), Run 44109 AAR and this Prep AAR were created, Sync Ledger was updated and pushed to GitHub, and Claude's team updated Engine Manual parts 09.7 (v416), 09.1 (v417), and 09.0 (v418) for Revision 17.

DEFECTS NOT RESOLVED.
All active unresolved items carried from Run 44109 AAR (LIVE AND UNEXERCISED entries omitted per The Wall Manual version 23 section 7.4):
1. Revision 17 exercised paths (1 of 2 clean live runs, OPEN).
2. Revision 15 Fix 15.3 E-PRESS ellipsis split (1 of 2, OPEN).
3. Run 44109 new defects BUG-44109-1 through BUG-44109-4, DEF-44109-1, and minor telemetry (promoted to OBJ-18A through OBJ-18G above).
4. OpenAI Enforcer prefix-cache fix + GPT-6.2 Sol Enforcer switch (promoted to OBJ-18E).
5. Open policy and governance items: POLICY-43390-1(b), ASK 427 Claude Sonnet 5.5, ask_aar_snapshots parity rows, 60-day n8n Public API key rotation, ASK 586 close-concede review, and onboarding documentation gaps.

NEW DEFECTS.
NONE (pre-run Prep AAR; all Run 44109 new defects are promoted above as OBJ-18A through OBJ-18G).

STATUS OF ALL OBSERVATIONS.
Carried forward from Run 44109 AAR (LIVE AND UNEXERCISED entries omitted per The Wall Manual version 23 section 7.4):
1. 43262 Fix 4.5 skip-retry on length finish reason (NO ASK NUMBER): OPEN (1 of 2).
2. JUDGE-43310-1 Rev 8 Fix 8.5 K-UNX ASSUMES scoping (ASK 427 / NO ASK NUMBER): OPEN (1 of 2).
3. ASK 427 Claude Sonnet 5.5 output-ceiling reliability (ASK 427): OPEN.
4. Efficiency backlog: OpenAI Enforcer 2-message prefix-cache refactor (OBJ-18E, APPROVED), Cure Build run_token cache fix (OBJ-18C, APPROVED), GPT-6.2 Sol Enforcer switch (held pending OBJ-18E verification), upstream prompt simplification (Item 7b), Dedicated TypeScript Engine Service extraction (Item 7c): OPEN / APPROVED FOR BUILD.
5. ask_aar_snapshots parity rows (ASK 493/497/498): OPEN (Sync Ledger updated to v2.7 for Claude Seat 36).
6. Ten onboarding documentation and wiring gaps (NO ASK NUMBER): OPEN.
7. Rotate 60-day n8n Public API key (NO ASK NUMBER): OPEN.
8. Knowledge Base entries (prior + Run 43866 + Run 44109 YES candidates, NO ASK NUMBER): OPEN.
9. DEF-43362-1 ASK 586 J1 / E-CLOSECON override policy review (NO ASK NUMBER): OPEN.
10. POLICY-43390-1(b) E-KEY vs Commitment 15 (NO ASK NUMBER): OPEN (NOT ANSWERED).
11. Rev 15 Fix 15.3 E-PRESS ellipsis split (NO ASK NUMBER): OPEN (1 of 2).
12. Rev 17 exercised paths (REV17-STACKED-CORE v4, audit 43815; NO ASK NUMBER): OPEN (1 of 2 clean live runs).
13. Run 44109 new defects (BUG-44109-1..4, DEF-44109-1, minor telemetry; NO ASK NUMBER): APPROVED FOR REVISION 18 BUILD (OBJ-18A..OBJ-18G).

WHAT WENT RIGHT.
Pre-run readiness highlights:
1. Run 44109 achieved DEFENDER PREVAILS / HELD (2-1, 3-0 derived) with 0 errors and \$9.230264 exact cost, graduating 8 carry-over fixes (Rev 16 exercised paths + Rev 12 Fix 12.2) to FIXED (2 of 2) and verifying every exercised Revision 17 fix 100% clean.
2. Independent VM forensics pinpointed the exact root causes of both false removals (LIB[1777] and LIB[1854]) and the OpenAI cure cache miss (missing run_token) within 12 minutes of run completion.

WHAT WENT WRONG.
Pre-run lessons carried forward from Run 44109:
1. Run 44103 launch payload mistake (Anti_Neon_C1): omitted defender/challenger fields on first launch attempt (0 calls, \$0 spent; reported WALL-13229, relaunched cleanly as Run 44109).
2. Two pre-existing parser bugs (BUG-44109-1 and BUG-44109-2) caused unnecessary alternate seatings, and missing run_token on cure calls (BUG-44109-3) wasted 481,920 uncached OpenAI input tokens.

SUGGESTED IMPROVEMENTS.
All Run 44109 suggested improvements have been approved by the operator (2026-12-02 01:41 CST) and promoted into OBJ-18A through OBJ-18G above.

KNOWLEDGE BASE.
Carried from Run 44109 AAR (pending two-seat confirmation):
1. YES: gateForced2024 (LIB[1777]) must match FORCED: anywhere in a gate reply segment rather than anchoring ^FORCED at string start.
2. YES: ECL.ground (LIB[1854]) must strip -- MEANS: alongside -- ANSWER: and -- DECIDES before ECL.PAIR runs.
3. YES: Panel Cure Build and Alternate Cure Build must pass run_token into the Cure sub-workflow so prompt_cache_key matches the initial judge call.

FOR THE OPERATOR.
1. Open policy question POLICY-43390-1(b): Rule on whether the Keystone check or Commitment 15 governs when KEYSTONE: D6 -- STANDS coexists with Premise 6 UNEXHIBITED.
2. Revision 18 (OBJ-18A through OBJ-18G) is approved and moving into offline build, independent Section 29 PASS grading, and Claude Safeguard S1 cross-lab review. No live publish will occur until both teams confirm PASS and align on any Run 44109 additions.
