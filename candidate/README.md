# Phase 2 Candidate Package (builder) — LOCAL STAGING ONLY

**Revision 2** (answers grader FAIL #15): (1) pkgSBC read `KEEP` as CHANGE — the test `/^KEP/i` matched KEPT only; now `/^(?:KEEP|KEPT)$/i`. (2) In a JSON reply a matched TO line kept the trailing `"}`; it is now stripped like the WHY. (3) `tools/replay_phase2.js` now exits 0 only when every control AND every base-fidelity gate holds; shown to fail: with the candidate passed as `--base`, 7 gates and 25 controls fail, exit 1. (4) `repack_lib.js` computes `child_changed` against the unmutated child (non-blocking note). Five new controls cover (1) and (2). New candidate: Shared Library `library sha 05af59128eb40a64, 3910 lines`, engine MAP sha `81420dec12b8b858`; replay 61/61 controls, 29/29 gates. Revision 1 is replaced in full.

Zero live n8n edits, zero Supabase writes. Everything here is built from the read-only exports in `inputs/` (do not edit `inputs/`). Nothing goes live until `@grader` issues a §29 PASS and the operator approves deployment.

## OBJECTIVE
Remove four engine faults seen in ODV1-43103-gkg7el4e and ODV1-42528-dqwbcshc without changing any other stored outcome: (1) the assumption enforcer's verse list misses `"quote" (Reference)` quotations, so the Challenger's verses are absent from `ac.vq`/`press_vq`; (2) round 2 charges (r2, numbered 91 and up) that ASK 525 made record-only are enforced as E-ASSUME items and trap judges in pkgPS refusals; (3) the send-back reader drops `SENDBACK S<n>: KEPT|CHANGED -- ...` answers as WRITTEN, NOT READ (sol, 25 of 25); (4) an empty Question Round answer cut at its token limit is stored as `""` and treated as answered. Expected effect: on 43103 sol's 25 answers are read (0 WRITTEN, NOT READ), the 35 E-ASSUME r2 send-backs of 43103/42528 are not raised, Q5 reads as no answer, and the clean run ODV1-42373-tg0w4edj shows zero changes.

## ROLES
Planner: `@forensics-code` (spec, board #12) with `@coordinator`. Builder: `@builder`. Grader: `@grader` (not the builder). Write card: none yet — no write is authorized; deployment needs the operator.

## SCOPE and SEARCH
- Fix 1: `vp524Verses` exists only in engine node `Assume Check Build` (line 30). Callers of its output searched in every engine Code node, every child Code node and every LIB line (`vp524|press_vq|\.vq\b|case_quotes`): `Assume Check Build` L33/L34/L46/L52/L54, `Assume Check Record` L26/L72/L91/L94/L106, `LIB[3563]` (`acx531Cure` reads `acx.vq`). No child node and no other LIB line reads them.
- Fix 2: `acx531Items` in `LIB[3563]` (23 MAP users) and its local copy in `Assume Check Record` L18-21; the ITEM rows at `Assume Check Record` L79. Unchanged on purpose: `acx531R2`, `acx531R2Charge` (K-UNX RANGE exemption, LIB[466]), `acx531Cure`, `acx531Apply`, `psGrades` — byte-identical (control).
- Fix 3: the `||` reader LIB[2772] and the ASK 527 block LIB[2773]; users of both: Send Back Record, Alt Send Back Record, R2 Alt Send Back Record (MAP order `[2708,2773],1761,[2774,…]`). `__RL` `P.REPLY` (LIB[312]) and `gdsDash2024` (LIB[1754-1756]) left strict.
- Fix 4: `max_tokens:4000` (2 per node) in `QR Final` L60 and `QR Follow Final` L83; `qrQA` (L45) and `qrLine` (L47), identical in `QR Follow Build`, `QR Follow Final`, `QR Merge`.
- Child `MqQHRl7mQQ0z8QdT`: searched in full; no Shared Library node; its 14 R2 stubs rebuild from `pass.lib` (ASK 578), so LIB changes reach it with no child edit (verified: all 14 rebuild against the candidate library).
- NOT SEARCHED: child workflows `SX4ZWtgHNs96uBOo` (Early Alternate Start) and `c7366RPLb8vdMQg6` (Cure Call openrouter) — MCP access disabled (board #9). Nothing is reported absent from them.

## CRITERIA and DONE (each can fail)
1. Null patch repacks the live workflow byte-identically (canonical JSON) and every one of the 76 MAP entries rebuilds to its n; header sha = body sha. **Met** (`candidate/null_roundtrip/`).
2. Candidate: header `library sha 05af59128eb40a64, 3910 lines` equals the body; all 76 MAP entries rebuild to n; all 93 engine stubs and 14 child stubs rebuild; every rebuilt source and every Code node compiles; no new computed `$()`; every non-changed byte of the workflow JSON identical (headerParameters kept: 61/61). **Met** (`candidate/wf_main_candidate.report.json`).
3. Base fidelity: the live code in the harness reproduces the stored rows before any comparison. **29/29 gates held** (send-back reader 315/315 rows: answer word, TO text and WRITTEN, NOT READ flag; Assume Check Build premises/presses and Assume Check Record fact statuses/press reads on all 5 runs; E-ASSUME KEEP readings 12/12; QR answers 21/21).
4. Controls, positive and negative, for every fix plus NULL inputs and neutrality. **61/61 pass.**
5. Zero changes on ODV1-42373-tg0w4edj. **Met**: enforcer prompt byte-identical, 0 fact/press/item changes, 0 send-back changes, 0 QR changes.
"Found nothing" is not a legitimate result for criteria 3-5 on 43103.

## WRONG-IF
The package is wrong if the live code, run in this harness, does not reproduce the stored rows. Checked before posting on a known-good run (42373), the known-bad run (43103: all 25 WRITTEN, NOT READ rows and all 21 E-ASSUME items reproduced) and NULL/empty inputs (null/empty send-back reply, null QR reply). All held.

## RUN EVIDENCE (marks a live run would show; none fired yet — LIVE AND UNEXERCISED until a run reaches them)
- Fix 1: an E-PRESS row FOOTED whose verse words appear only in `"…" (Ref)` form; E-ASSUME fact rows on a muse-spark side no longer read "STATED (verse words not found…)".
- Fix 2: no `debate_enforcer_log` E-ASSUME send_back row with an item number ≥ 91; r2 fact rows still logged by `assumption check` with JUDGES grades; no "ASSUMPTION UNCURED" audit for 9x.
- Fix 3: a send_back row whose response_line begins `SENDBACK S<n>:` without `||`, cure_reason `SEND-BACK KEEP|CHANGE…`, no WRITTEN, NOT READ.
- Fix 4: QR request bodies with `max_tokens: 16000`; a QR record answer `null` where finish is `length` and the reply was empty.

## FILES
| file | what |
|---|---|
| `tools/libcore.js` | pkgLIB format helpers: split/join (byte-exact), rebuild, sha (ASK 422a/661 computation), compile checks, stub detection (engine + ASK 578 child) |
| `tools/unpack_lib.js` | unpack + verify V1-V5 (round trip, header sha/lines, MAP n, compile, stubs); `--lib` verifies child stubs against an engine library |
| `tools/repack_lib.js` | applies an exact find/replace patch to LIB lines (index kept, no line inserted) and named nodes; recomputes MAP n and the header; verifies everything; writes a ledger |
| `candidate/build_patch.js` | generates `candidate/patch_phase2.json` (13 ops) from the live base, with the reasons inline |
| `candidate/wf_main_candidate.json` | candidate main workflow (`.report.json` = repack ledger) |
| `candidate/wf_child_candidate.json` | child, unchanged (re-serialised) |
| `candidate/DIFF.md` | exact OLD/NEW per edit, per node, MAP n changes, file hashes |
| `tools/replay_phase2.js` | offline replay, live vs candidate, 5 stored runs + controls → `replay/phase2_replay_report.{md,json}` |
| `tools/diff_candidate.js` | writes `candidate/DIFF.md` |
| `live_snapshots/` | the live main fetch (raw MCP output) and the child |

## REPRODUCE
```
node tools/unpack_lib.js inputs/wf_main_moMxiV4Irg1uRBZN.json unpacked/live_main
node tools/unpack_lib.js inputs/wf_child_MqQHRl7mQQ0z8QdT.json unpacked/live_child --lib inputs/wf_main_moMxiV4Irg1uRBZN.json
node tools/repack_lib.js --base inputs/wf_main_moMxiV4Irg1uRBZN.json --patch candidate/patch_null.json --out candidate/null_roundtrip/wf_main.json --child inputs/wf_child_MqQHRl7mQQ0z8QdT.json --child-out candidate/null_roundtrip/wf_child.json
node candidate/build_patch.js
node tools/repack_lib.js --base inputs/wf_main_moMxiV4Irg1uRBZN.json --patch candidate/patch_phase2.json --out candidate/wf_main_candidate.json --child inputs/wf_child_MqQHRl7mQQ0z8QdT.json --child-out candidate/wf_child_candidate.json
node tools/replay_phase2.js
node tools/diff_candidate.js
```
All exit 0. Deterministic (same input → same candidate sha).

## LIMITS (stated, not hidden)
- Fix 3 changes what is READ; the downstream cure readings of sol's 25 newly read answers (enf428Cure, LAY, UND, vp3 …) and the seat/verdict effect are not replayed: they need the Panel Cure Normalize round outputs (`__RD`) and judge state at send-back time, which the export does not hold. Only the reader is replayed (exact library lines). The verdict effect needs a live run.
- Fix 3 does not read `SENDBACK S<n>: CHANGE TO: …` without `||`, range forms (`SENDBACK S5-S8: KEPT`), or a CHANGED whose new line cannot be located by head (stays WRITTEN, NOT READ, as ASK 527).
- Fix 1: a quotation written both ways for two different references is listed under both; `(Ref; Ref2)` binds the first reference only.
- Fix 2 leaves the r2 branch inside `acx531Items` unreachable (kept for a minimal diff). r2 premises exist only on the challenger side by construction (the defender's round 2 list against the challenger, ASK 525); this restores ASK 525's stated record-only status.
- Runs 42373, 42071, 41822 were made before the two-sided assumption/press check and/or before ASK 525: Assume Check fidelity is measured on the sides/premises their stored rows carry (marked VERSION-LIMITED in the report).
- Assume Check Record ITEM rows depend on each judge's CONCEDED LINKS line at check time; the export has only final verdicts of the 3 stored seats, so 42528's items differ by seat (5 vs 5) and are not gated.
- Fix 4 `max_tokens` 16000 is a figure set by this package (from `@forensics-code`'s spec), not measured; cost per QR answer call can rise for reasoning models.

## DECLINED (with reason)
- `LIB[2957]` send-back prompt wording (spec Bug 3 item 2): judge-facing text; the live prompt already says "not JSON … one line per item … `||`". A prompt change needs a dry regrade per §27, not this offline replay. Offered as a separate package.
- `Panel Check` `e.code` (spec Bug 4 item 3): outside the assigned Fix 4 scope, and `@forensics-judges` (#13) found no 403 in any stored row (qwen4max 43103 was `finish_reason error`). Offered as a separate package.

## RULES READ
operational_doc v148 §27, §29 (and §30 writes rule); 30 compaction drift guards (none touched; Rulings 382/383: no guard, corpus or one-sided text added — control); engine manual 15.0 (v337), 11.1 (v336), 11.2 (v315), 09.5 (v288), 17.0 (v287).
