# PHASE3-CANDIDATE (3A, deterministic code only) — stacked on PHASE2-CANDIDATE rev 2 — LOCAL STAGING ONLY

There are zero live n8n edits and zero Supabase writes. Phase 2 rev 2 files are byte-identical to their graded hashes; the replay gate checks this. Phase 3 is a separate patch (ASK 445) with its own revert file. Text that a model reads is unchanged by every op; replay controls check this. Prompt proposals are kept apart in `phase3B_prompt_proposals.md` (NOT BUILT).

## 1. OBJECTIVE
Stop the second reading (E-REREAD) from counting against a judge when the second reading contradicts the first reading or objects to new ground the judge was told to write. Keep a genuine uncured deciding line counted. Make Panel Check read OpenRouter's HTTP error code.

Expected effect on the stored runs:
- Row 54557 (42528 qwen4max) is no longer counted. It is the only E-REREAD row the live code counts.
- Of the 42 DISAGREE rows, 29 carry a NOT COUNTED reason (T1 20, T2 8, T3 1) and 13 stay "genuine". This matches `@forensics-judges` #26 row for row.
- Every other stored outcome is unchanged. Phase 2 results on the stack equal Phase 2 alone.

## 2. ROLES
- Planners: `@forensics-code` #27 and `@forensics-judges` #26.
- Builder: `@builder`.
- Grader: `@grader` (not the builder).
- Write card: none. Deployment is one combined write with Phase 2 on the operator's approval (Option 1, #23).

## 3. SCOPE and SEARCH
- **Reread Build ×3:** `Reread Build`, `Alt Reread Build` (main) and `R2 Alt Reread Build` (child) are separate Code nodes, not library stubs. All three are patched in lockstep, and a parity control runs the child copy against the main copy.
- **Reread Record ×3:** `Reread Record`, `Alt Reread Record` (main) and `R2 Alt Reread Record` (child) are separate Code nodes, patched in lockstep with the same parity control.
- **`dlu523RR` (LIB[3562]; users Gate Record, Alt Gate Record and R2 Alt Gate Record):** unchanged, so its `rr_dlu_skipped` dedup stays intact. Control: byte-identical.
- **`Panel Check` (main) L23, L24, L40.** The child's `Panel Check` is a pass-through and is unchanged.
- **The Shared Library is unchanged** (sha `05af59128eb40a64`, as in Phase 2 rev 2).
- **NOT SEARCHED:** child workflows `SX4ZWtgHNs96uBOo` and `c7366RPLb8vdMQg6`, because their MCP access is disabled.

## 4. CRITERIA and DONE (each can fail; result)
1. **ASK 445 stack:** Phase 2 rev 2 files are byte-identical. `patch_phase3.json` applies to `wf_main_candidate.json` and `wf_child_candidate.json`. The revert file restores every changed node's Phase 2 text. **Met** (`revert_phase3.json`: 5 main nodes and 2 child nodes; nothing else differs).
2. **Phase 2 non-regression on the stack:** 61/61 controls and 29/29 gates; every Phase 2 replay section is identical to Phase 2 alone. **Met.**
3. **Structure:** the repack round trip holds; header sha = body; 76/76 MAP entries rebuild; 93 engine stubs and 14 child stubs rebuild; every source and Code node compiles; the rest of the JSON is identical (headerParameters 61/61); no new computed `$()`. **Met.**
4. **E-REREAD base fidelity, 101 rows:** the live code reproduces 100/101 rows using the ASK 541 label rule. The exception is 53360, which is VERSION-LIMITED: the live C2 rule already skips it, and run 42071 came before C2. **Met.**
5. **The candidate's count equals its label** ("counted in drv_uncured" exactly when it is pushed to rr_dlu) on all 101 rows plus the synthetic cases. The only stored status that changes is 54557, from UNCURED to RECORD-ONLY. **Met.**
6. **Controls:** 54557 is not counted (T3). 53360 is not counted (T1). Synthetic genuine E-KEY and E-RES cases still count in all copies. T2 is label-only. NULL inputs do not throw and keep live behaviour. Multi-call does not change the result. The Reread Build prompt is byte-identical in all three copies, including multi-JB, and `from` is carried. Panel Check: 403 gives refused/403, ETIMEDOUT gives timeout/null, and the existing cases are unchanged. Neutrality holds. **28/28 pass.**

## 5. WRONG-IF
The package is wrong if the live code in this harness does not reproduce the stored E-REREAD rows. It does: 100/101, and the one miss is explained above.
- Known-good: the clean run 42373 has 7 reread rows, all reproduced and unchanged except labels on T-rows.
- Known-bad: 54557 is reproduced as counted by the live code.
- NULL: empty or null fields keep the live result.

The harness can fail: `node tools/replay_phase3.js --cand candidate/wf_main_candidate.json --cand-child candidate/wf_child_candidate.json --out replay/phase3_negative_check` exits 1 with 8 controls failing.

## 6. RUN EVIDENCE (LIVE AND UNEXERCISED until a run fires each path)
- An E-REREAD row whose cure_reason reads `NOT COUNTED (T1|T2|T3: …)`.
- A seat with a reread DISAGREE on E-RES/E-KEY and no `[AUDIT v64: DECIDING LINE UNCURED` line when T1, T2 or T3 fired.
- A panel substitution whose fail record shows `http_status` 403 and kind `refused` for an OpenRouter 403.

## 7. INPUTS
`inputs/` (exports, read-only), `candidate/wf_main_candidate.json`, `candidate/wf_child_candidate.json`, `candidate/build_patch3.js`. Rerun with the commands below.

## 8. STEPS (each waits on the operator's card for the combined Phase 2 + 3 write; nothing is written now)
```
node candidate/build_patch3.js
node tools/repack_lib.js --base candidate/wf_main_candidate.json --patch candidate/patch_phase3.json --out candidate/wf_main_phase2_3_candidate.json --child candidate/wf_child_candidate.json --child-out candidate/wf_child_phase2_3_candidate.json
node tools/export_lib.js candidate/wf_main_phase2_3_candidate.json candidate/shared_library_phase2_3_candidate.js
node tools/make_revert.js --package PHASE3-CANDIDATE-3A --base candidate/wf_main_candidate.json --cand candidate/wf_main_phase2_3_candidate.json --base-child candidate/wf_child_candidate.json --cand-child candidate/wf_child_phase2_3_candidate.json --out candidate/revert_phase3.json
node tools/replay_phase3.js            (runs tools/replay_phase2.js on the stack too)
```

## The change, per node (exact OLD/NEW in `candidate/DIFF_phase3.md`)
- **Reread Build ×3:** `it` and `ids` carry `from` (the first-read flagged line). `body` is untouched.
- **Reread Record ×3:** adds `__wd` (the grade word of a replaced line by rule) and `__rv`:
  - T1 FIRST READING NOT CONFIRMED: the two right grades differ.
  - T2 GROUND CHANGED BY THE REPLACEMENT: same right grade, and the line already carries it; not E-RES.
  - T3 NEW DEFECT IN REPLACED TEXT: E-RES or E-KEY, and a quote objected to is only in the replaced line.
  - `__dl` = DISAGREE on E-RES/E-KEY, with C2 not firing and no T check firing. Only then is the item pushed and the row labelled "counted in drv_uncured". Otherwise the row reads `RECORD-ONLY …; NOT COUNTED (<why>)`.
- **Panel Check:** `code` also reads `e.code`. The timeout test reads the code too. `http_status` is an integer 100 to 599 or null.

## Deviations from the specs (stated)
- **Collision grade regex:** both specs wrote `D<n> vs C<m>[^:\n]*:` to find a collision line's grade. That stops at the colon inside a verse reference, as in `D2 vs C5 (Luke 2:48): UNDERDETERMINED`. I used the engine reader's own form instead (`__RL` P.COLLISION: an optional parenthesis, then the colon). Without this, the 6 E-HOLD T2 rows of #26 were missed.
- **E-PREM grade word:** for E-PREM, T2 reads the grade of the premise the item names (the segment starting "Premise n"), not the first grade word on the line.
- **pkgPTR (pointer CHANGE TO read as KEEP; #26 §2, #27 A.3) is DECLINED.** On the stored passes the specified test fires on 11 E-COL/E-HOLD answers, including two regressions:
  - Row 52557 (41822 sol S9) is a pointer the live cure reading CURED. Reading it as KEEP would lose that cure.
  - Row 54047 (42373 chatgpt alternate S9, `D6: STANDS -- GROUND: …`) is a LINK STATE line that the engine's reader accepts. Rejecting it would change the clean run.

  The evidence is in `replay/phase3_replay_report.md`. A safer form would resolve the pointer to the corrected line in the reply by head, as pkgSBC does. That needs a cure-level replay (the `__RD` rounds), which the export lacks.
- **Not in 3A:**
  - The reread prompt items (POINTS AT ISSUE per call, showing the first reason).
  - The E-ANS fact test, the two-sample gate and the alternate reasoning cap.
  - G3/G4/G5 pool sizing.

  See `phase3B_prompt_proposals.md`.

## Limits
- **Panel Check:** no stored run carries an error-object reply, so its change is shown only by controls and is UNEXERCISED.
- **T3** is computed only when `from` is present. If `from` is empty (no match among the first calls), the live behaviour is kept.
- **Version-limited rows:** 53360's stored "counted" comes from code older than C2. The candidate does not count it, and neither does the live code.

## RULES READ
operational_doc v148 §2, §27, §29, §30; the 30 compaction drift guards (none touched; Rulings 382/383); engine manual 11.1 (C2 and the ASK 541/546 label rule), 15.0, 17.0.
