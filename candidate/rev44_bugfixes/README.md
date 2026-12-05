# Revision 44 Bugfixes Offline Candidate Package (`REV44-BUGFIXES-OFFLINE-CANDIDATE`)

Strictly offline staging package built on live Main Rev 43 v3 (`live_snapshots/wf_main_rev43_readback.json`, `versionId 884f3e42-d3ff-4b35-9a4b-70a0ba9fa001`, 508 nodes). Zero live n8n edits, zero Supabase writes, zero git ops, and zero runtime/statement trims included.

Per coordinator scope update (`WALL-14339 C2/C3/C4`, board `#1355`), `BUG-45417-2` (`pkgACT` `6.4e-4` Challenger Commitment-5 auto-spare expansion) was split cleanly out of this package into standalone optional `candidate/rev44_pkgact/`, which applies cleanly either on live Rev 43 (`884f3e42`) or stacked directly on `candidate/rev44_bugfixes/`.

## Artifact Verification Hashes & Integrity

- **Base Main (`live_snapshots/wf_main_rev43_readback.json`):** `versionId 884f3e42-d3ff-4b35-9a4b-70a0ba9fa001`, `508` nodes, `3,953` `Shared Library` lines, `lib_sha16 352802114373d50e`, `map_sha16_engine 791dd9928264404e`, `canon_md5 4db874b51e10de995841744fce1242b3`, `full_params_canon_md5 addefa2d6d351d62baf6e0db51fadafd`.
- **Candidate Main (`candidate/rev44_bugfixes/wf_main_rev44_bugfixes.json`):** `508` nodes, `connections` 100% untouched, `8,183,646` bytes, `sha256 5c2a22ad295ca8761f883332daf61c558953b6c502e8c5965fa5558ddc74d373`, `lib_sha16 f657b150d2f94214`, `map_sha16_engine a1eee967638773e4`, `map_sha16_all 944d7fc7a8745154`, `canon_md5 b732b3482b21bacd398d3421d3f0b9ea` (`3,514,062` B), `full_params_canon_md5 513a0dabbdf0192e350158e5b0937717`.
- **`unpack_lib.js` on Main Candidate:** `V1..V5` ALL `true`, `failures=[]`.
- **Child Workflow (`live_snapshots/wf_child_rev27_readback.json`, `MqQHRl7mQQ0z8QdT`, `5e17ecd9-bd4a-4c98-9ad0-dc33eeaac6b8`):** `0` edits required, `canon_md5 717b8670b45d14556dbb024ede83a48f`, `unpack_lib --lib wf_main_rev44_bugfixes.json` `V4b=true`, `V5=true`, `failures=[]`.
- **Changed Nodes (7 total, 0 overlap with runtime trim targets):** `Init with Guards`, `D2 Build`, `D3 Build`, `Build Save Body`, `Shared Library` (lines `1366, 1477, 1562`), `Close Enforcer Record`, `Judge Contradiction Record`.

## Ops & Per-Package Revert Bundle (ASK 445)

- Forward full apply (`ops_rev44_bugfixes.json`, `sha256 6b2a1b6c5da2cdacb878f07a377ef1dacd05c86fb7cbb654a1091addd894bebf`): `7` nodes, round-trip `full_params_canon_md5 513a0dabbdf0192e350158e5b0937717` exact.
- Full revert to Rev 43 v3 (`revert_rev44_bugfixes.json`, `sha256 b98f83a0b27e3192f4fd036ac5fa219105fe22ebf6296657132fbbb5baae61e1`): `7` nodes, round-trip `full_params_canon_md5 addefa2d6d351d62baf6e0db51fadafd` exact.
- Per-package revert (`revert_pkg_rev44_core.json`, `sha256 f1053152b217f258eb851617cf8119931caa2987586b4170b8f458453ac73f95`): reverts only the 5 core Rev 44 nodes (`Init with Guards`, `D2 Build`, `D3 Build`, `Build Save Body`, `Shared Library`).
- Per-package revert (`revert_pkg_rev43_bug45137_3.json`, `sha256 05f36c22624688e959399b3af4325cd7f219e291143ea1fd0a3257c3cb003e05`): reverts only the bundled orthogonal `REV43-BUG45137-3` nodes (`Close Enforcer Record`, `Judge Contradiction Record`).

## Summary of Fixes Included

1. **`BUG-45417-1` (`Shared Library` `LIB[1562]`, `__kcnt`):**
   - Keys `moved` and `still` maps by side + canonical verse (`DEFENDER|<verse>` via `[CR1-4]` / `DEFENDER LINK BROKEN` vs `CHALLENGER|<verse>` via `[DR1-4]` / `CHALLENGER LINK BROKEN`), and determines `RULING` card side `rsd` before checking `moved`/`still`.
   - Eliminates cross-side false flag Run `45417` `minimax4 1336` `#67897` (Defender's `Deuteronomy 22:21 [CR3]` flip no longer flags `Challenger Premise 3`), while preserving legitimate same-side detection (`#67898` and dual-side adversarial cases).
2. **`BUG-45417-3` (`Shared Library` `LIB[1477]` `6.4e-6` & `LIB[1366]` `cureRecompute`):**
   - **`LIB[1477]` (`6.4e-6`):** Whenever a single-line edited `RULING` card changes grade (`__gt0K !== __gtK`), replaces the entire adjacent stale `APPLIED:` body with clean engine-derived wording ending in `; so <NEW_GRADE>.`, eliminating both contradictory pre-semicolon middle prose (`minimax4 1336` Premises 1/2/4 & Keystone D5) and non-EOL `so the answer FAILS and the premise is UNEXHIBITED.` (`grok 1337` R61/R65). Unchanged-grade cards and other `K-RUL` fields remain untouched.
   - **`LIB[1366]` (`cureRecompute`):** When cure (`K-UNX` / `CORRECTED COUNT`) drops a premise from a side's count (`__cpDrop`), locates that side's matching `RULING -- ... Premise <p> ... -- UNEXHIBITED` card and its adjacent `APPLIED:` card and rewrites both to `SPARED (derived by the engine from CORRECTED COUNT after cure; pkgRCD)` and `; so SPARED.` (`grok 1337` `#67004` Defender Premise 3). Side attribution mirrors `LIB[1562]` (`__isC` requires explicit `Challenger`, `against the challenger`, `(C#)`, or `DR1-4` in `NAMED BY` when no `Defender`/`LINK`/`D#` appears), ensuring `RULING -- Premise 1 (LINK 5)` / `RULING -- Premise 3 (LINK none)` Defender cards are never modified by a Challenger drop.
3. **`BUG-45417-4` (`D2 Build` & `D3 Build`):**
   - Adds a strictly topic-neutral `ROUND LABELS:` legend (`[CR1..CR4]` = defender, `[DR1..DR4]` = challenger) matching `C2 Build`'s convention (Rulings 382/383 compliant; zero topic words).
4. **`BUG-45417-6` (`Build Save Body` synthesis checks):**
   - **`S-C`:** Suppresses `scRef` false positives on explicit baseline text/wording agreement bullets (`"Neither side disputes/contests"`, `"Neither list denies/presses"`, `"No list denies/presses"`, `"Both sides read/agree/quote/..."`, `"Both agree"`, `"The wording is uncontested"`), while keeping 5-gram prose charge overlap (`hit`) and non-exempt verse checks active.
   - **`S-H`:** Extends `oppQ` lookahead to scan both `pre` (`-160` chars) and `post` (`+400` chars) for opponent round attributions (`[DR1-4]` / `[CR1-4]`, `PROVEN IN [DR*]`), eliminating false self-quote hits on opponent pressed-witness blocks (`45081 CR3 PROVEN IN [DR3]`) and post-quote citations while still catching true unattributed Oracle self-quotes (`45417 CR2, CR3`).
   - **`S-J`:** Captures post-quote context in `quotesOf` and exempts negated absence meta-statements (`"does not appear"`, `"nowhere"`, `"absent"`, `"no such placeholder"`, stripping markdown bold/italic formatting), eliminating the `45417` placeholder-defect false positive while catching actual false round attributions.
5. **`WALL-14329` item `6b` (`Init with Guards`, `__ORACLE_R41`, Oracle-only):**
   - Appends three strictly topic-neutral rules inside `__ORACLE_R41` (delivered only when `seat.profile === 'oracle'`, `+0` diff for non-oracle seats, never instructing against citing any served row): do not project a lexical sense onto a verse addressee outside the served rows; when citing a parallel witness from served rows, account for every clause in that verse; when a pressed row carries one preposition (`"of"`) and a parallel witness carries a different preposition (`"with"`), cite the wording difference rather than resting the first preposition on the parallel.
6. **Orthogonal Bundle (`REV43-BUG45137-3`):**
   - Applies `patch_close_enforcer_record` and `patch_judge_contradiction_record` cleanly onto `Close Enforcer Record` and `Judge Contradiction Record` (byte-identical to graded `candidate/rev43_bug45137_3/wf_main_rev43_bug45137_3_candidate.json`).

## `BUG-45417-5` Main Canvas Wiring Analysis (Not Modified Here)

Parallelizing `Panel Cure 1 -> 2 -> 3` in `TRUTH - ORACLE_DEBATE_V1 (BB-4607)` was evaluated against the live 508-node canvas and intentionally excluded from this bugfix cut because:
1. Main (`508` nodes) contains **zero `n8n-nodes-base.merge` nodes**. Currently `Panel Cure Needed?[0]` feeds `Panel Cure Build 1 -> Panel Cure Call 1 openrouter (waitForSubWorkflow: true, c7366RPLb8vdMQg6) -> Panel Cure Normalize 1 -> FUM Needed? Panel 1[1] -> Panel Cure Build 2 -> ... -> FUM Needed? Panel 3[1] -> Panel Cure Check`.
2. Although `Panel Cure Build 1`, `Panel Cure Build 2`, and `Panel Cure Build 3` have no inter-seat dependencies (`QR Merge`, `Panel Build`, `Panel Payloads`, `Reserve Build`, `Shared Library`), `Panel Cure Check` reads all three `Panel Cure Normalize 1/2/3` outputs. Simply fanning `FUM Needed? Panel 1[1], 2[1], 3[1]` into `Panel Cure Check` without either adding a 3-input `n8n-nodes-base.merge` node (509 nodes, plus error-safe pass-through from `Panel Failure Note` so a failed seat does not hang the merge) or migrating to an external Supabase webhook fan-out/poll pattern (matching `Panel Judges Parallel`) would cause n8n to execute `Panel Cure Check -> Enforcer Build -> ... -> Write Judgment` three separate times with partial state.
3. Additionally, Run `45417` timestamps (`#1342`) showed xAI Grok KV-cache also expired across the downstream `12m30s` Enforcer -> Send-Back wall-clock gap (past xAI's 5-minute idle TTL), so parallelizing Panel Cure alone requires a dedicated topology PR with explicit node-count approval.
