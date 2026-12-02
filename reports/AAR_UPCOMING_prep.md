# PREP AFTER-ACTION REPORT: UPCOMING LIVE VERIFICATION RUN (POST-RUN 44365)

Prepared: 2026-12-02 11:33 CST | Baseline Live Stack: Revision 18 (audit 44190) | Last Run: Run 44365 (ODV1-44365-5dbo0yss, NO VERDICT, fail-closed at Panel Check)

## 1. Purpose and Governing Scope
This Prep AAR carries forward every defect, every WHAT WENT WRONG item, every unexercised live fix, and every operator-approved suggested improvement from Run 44365 (WALL-13579, corrected for the true Panel Judge Call and Cure Call root cause in WALL-13587, WALL-13589, WALL-13593, WALL-13598, and WALL-13599) as explicit objectives for the upcoming run.

## 2. Primary Objectives for the Upcoming Run

### Priority 0: Blocking Sub-Workflow Bugfixes (Must Go Live Before Any Regrade or New Run)
1. **OBJ-19A (BUG-44365-1, High, Panel Judge Call Google-Model Fallback):**
   - Defect: Panel Judge Call read the model name only from inside the request body, causing Google Gemini native-format judge requests (which carry the model name on the outer item rather than inside the body) to fail closed in under a quarter of a second before calling Google. This caused both Gemini Hydrogen and Gemini to fail in Run 44365 and stopped the run with NO VERDICT.
   - Fix & Status: One-line fallback to outer model field in Panel Judge Call. Independently graded PASS by our grader and by Claude W4/W1 (WALL-13589, WALL-13590). Ready to push and publish on operator approval.
   - Expected Result: Google Gemini judges execute cleanly through Panel Judge Call without false missing-model stops.
2. **OBJ-19B (BUG-44365-1b, High, Cure Call Google-Model Fallback):**
   - Defect: Exact same missing-model fallback bug discovered in Cure Call during cross-workflow audit (Cure callers carry the model on the cure item, not inside the Gemini-form body). Without this fix, any Google judge needing a Cure call would fail closed immediately.
   - Fix & Status: One-line fallback to cure-item model fields in Cure Call. Independently graded PASS by our grader and by Claude W4/W1 (WALL-13598, WALL-13599). Ready to push and publish on operator approval.
   - Expected Result: Google Gemini judges complete Cure calls cleanly without missing-model errors.

### Priority 1: Operator-Approved Prompt-Caching Package (Option 1, Ready for Next Live Run)
3. **OBJ-18E (Revision 19, Judge Enforcer Prompt-Caching Refactor):**
   - Objective: Move static Judge Enforcer rules and debate rounds into a deterministic cached system prefix (zero rule wording changes), unify Reread cache keys with Judge Enforcer so both stages share the same cached prefix, and add safe alternate-seat lookup fallback.
   - Status: Taken off hold by the operator (Option 1, confirmed in both threads). Graded PASS by Claude W4 and W1 (WALL-13576, WALL-13577, WALL-13595) pending one blank-line separator tweak (tweak D); tweak D has been applied and is finishing independent re-grading now.
   - Expected Result: Dramatically raise OpenAI prompt-cache hit rates on Judge Enforcer and Reread calls so we can measure real cache savings and safely unlock moving the Judge Enforcer to GPT 6.2 Sol on a subsequent run.

### Priority 2: Active Bug Investigations (Automatically Added to Bug/Fix List)
4. **OBJ-19C (BUG-44365-3, Medium-High, Primary-Panel Provider-Family Diversity):**
   - Defect: When GPT 6.2 Sol debated as Defender in Run 44365, two Google Gemini models (Gemini Hydrogen and Gemini) were seated together on the 3-seat primary judge panel (with a third Google model as reserve), creating a single-provider failure point that tripped the two-seat fail-closed stop.
   - Status: Under active read-only investigation by our code forensics seat right now to design a clean, data-driven rule (zero hard-coded provider lists) enforcing at most one judge per model family on the 3-seat primary panel.
   - Expected Result: No single provider family occupies two seats on the 3-seat primary panel whenever three distinct non-debating families are available.
5. **OBJ-19D (BUG-44365-2, Low-Medium, Close Batch Rest Call Output Ceiling):**
   - Defect: GLM 5.3 hit the 131,072 output-token ceiling (\$0.62) on the closing batch rest call in Run 44365.
   - Status: Open on the bug list for diagnostic inspection before closing.
6. **OBJ-19E (Low, GPT 6.2 Sol Defender Structural Note):**
   - Observation: GPT 6.2 Sol omitted the STEP / ASSUMES / ROWS GIVE line on offensive press item 5 in Rounds 2 and 3 (non-fatal; 0 Drift Guard 8 violations, 0 citation slips, 0 forfeited links). Track whether this recurs on the next full judged run.

### Priority 3: Live Unexercised & Carry-Forward Verification Objectives
7. **Revision 18 Six-Fix Verification (Live, audit 44190, currently 0/2 exercised):**
   - Must exercise and verify live: quote-aware forced-answer check (OBJ-18A), stripping trailing explanation labels before grounding check (OBJ-18B), Cure Call prompt-cache run-token bugfix (OBJ-18C), shared post-send-back and post-gate bad-reference check (OBJ-18D), ordered corrected-answer handoff with guard (G1), and unwrapping cured judge text cleanly (G2).
8. **GPT 6.2 Sol as Debate Oracle Defender Full Verdict Evaluation:**
   - Transcript quality already verified clean on Run 44365 (0 Drift Guard 8 legal-espousal slips vs. 4 under Gemini Hydrogen in Run 44109; 0 partial Matthew 1:20 quotes; 0 combined-verse slips; \$0.84 total defender cost). Next run (or regrade of saved Run 44365 transcript) must complete full Panel, Enforcer, Cure, and Gate judging to verify final verdict strength.
9. **Revision 17 & Revision 15 Carry-Over Graduation (currently 1/2 clean live runs each):**
   - Confirm second clean live run on Revision 17 exercised paths and Revision 15 ellipsis split to graduate them to FIXED.

### Priority 4: Parallel Offline Track & Open Policy/Manual Items
10. **TypeScript Engine Service (Phase 3 Offline, Graded PASS):**
    - Run offline shadow-verification parity against the next completed judged run (100% parity already proven against Run 44109), then complete cross-lab agreement with the Claude team before any live deployment.
11. **Judge Enforcer Switch to GPT 6.2 Sol (Held):**
    - Remains held until Revision 19's live Judge Enforcer prompt-cache hit rates are measured and confirmed.
12. **Open Cross-Lab & Policy Items:**
    - Sights 1824 through 1828 linking (owned by Claude W3, awaiting operator lever arming).
    - Open policy ruling POLICY-43390-1(b) (Keystone check vs. Commitment 15).
    - Open Oracle wording item (OBJ-7, awaiting verbatim operator sign-off).

## 3. Pre-Run Readiness Gate
Before any regrade of Run 44365 or fresh live run begins:
1. Panel Judge Call (OBJ-19A) and Cure Call (OBJ-19B) Google-model fixes published live and verified by readback.
2. Revision 19 (OBJ-18E) separator tweak D re-graded PASS, confirmed by Claude W1/W4, and published live on operator approval.
3. Zero running executions confirmed before every live workflow publish (Safeguard S7).
