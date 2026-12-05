# Revision 45 v2 Runtime & Prompt Trims Offline Candidate Package (`REV45-TRIMS-OFFLINE-CANDIDATE`)

Strictly offline staging package (`v2`: Trims A, C, and D only -- Trim B excluded per operator ruling and `WALL-14391`) built on live Main Rev 44 (`live_snapshots/wf_main_rev44_readback.json`, `moMxiV4Irg1uRBZN`, `versionId 4b6f15e3-eed7-4ec5-a697-61373667453a`, `508` nodes, `0` connection changes).

> [!IMPORTANT]
> **Strict Offline & Non-Authorization Notice (`the_wall_manual v23 §7.1`):** All files in `candidate/rev45_trims/` are strictly offline candidate artifacts. `@builder` made zero live n8n edits, zero Supabase writes, zero git operations, and performed no live run. Live deployment via `deploy_n8n.py` and any live run require separate `@grader` PASS and explicit operator authorization.

## Artifact Verification Hashes & Integrity

- **Base Main (`live_snapshots/wf_main_rev44_readback.json`):** `versionId 4b6f15e3-eed7-4ec5-a697-61373667453a`, `508` nodes, `3,953` `Shared Library` lines, `lib_sha16 afbd768212d22e40`, `canon_md5 408d695a83c8916019676400126987ae` (`3,514,811` bytes), `full_params_canon_md5 fe7d63aa5983cde2b627b97d22828616`.
- **Candidate Main (`candidate/rev45_trims/wf_main_rev45_trims.json`):** `508` nodes, `connections` 100% untouched, `7,970,041` bytes, `sha256 d3a1186536ee6c3f5d05e6a6ce75f5df528e3623643f34b4fd24fc70cc10c080`, `lib_sha16 bf39932f99f46a2c`, `map_sha16_engine 92fceab0264f7002`, `map_sha16_all e1924c806f745a1f`, `canon_md5 7c8dd6d27307a298a4f066c5956e268a` (`3,519,281` bytes), `full_params_canon_md5 89f322e42399ad99a536ed3306a0faa6`.
- **`unpack_lib.js` on Main Candidate:** `V1..V5` ALL `true`, `failures=[]` (`218` code nodes, `109` stub nodes, `82` MAP entries).
- **Child Workflow (`live_snapshots/wf_child_rev27_readback.json`, `MqQHRl7mQQ0z8QdT`, `5e17ecd9-bd4a-4c98-9ad0-dc33eeaac6b8`):** `0` edits required, `canon_md5 717b8670b45d14556dbb024ede83a48f`, `unpack_lib --lib candidate/rev45_trims/wf_main_rev45_trims.json` `V4b=true`, `V5=true`, `failures=[]` (`63` code nodes, `16` stub nodes).
- **Changed Nodes (`12` total; `Close Enforcer Build` untouched vs Rev 44):** `Init Seats`, `Panel Cure Needed?`, `Enforcer Build`, `C1B Build`, `D2B Build`, `C2B Build`, `D3B Build`, `C3B Build`, `D4B Build`, `C4B Build`, `Shared Library` (`23` lines: `[514, 1036, 1056, 1956, 1957, 2000, 2002, 2215, 2237, 2244, 2784, 2788, 2803, 2929, 2947, 3208, 3249, 3333, 3339, 3340, 3344, 3564, 3565]`), `Assume Check Record`.

## ASK 445 Forward Apply & Reversible Rollback Bundles

- **Forward apply (`ops_rev45_trims.json`):** `sha256 d846efd198ed5ebf73f834154e652d0b13c5363cbdf681181298dc250db21980`, `12` nodes, round-trip `full_params_canon_md5 89f322e42399ad99a536ed3306a0faa6` exact.
- **Full rollback (`revert_rev45_trims.json`):** `sha256 94f5997b1ed3d9c0f350b18fab22a4531efd0d30807fb017e7b910153d076a20`, `12` nodes, round-trip base `full_params_canon_md5 fe7d63aa5983cde2b627b97d22828616` exact.
- **Per-Trim Atomic Reverts (stacked rollback proof `D -> C -> A` restores base MD5 identically):**
  - `revert_trim_a.json`: `sha256 840ac3b96d1605397d0b9da7a01da207453c7bba3a090e79a8fd3795a9cf7c24` (`1` node: `Shared Library`)
  - `revert_trim_c.json`: `sha256 1f2caaf099b853dc632884a060e9658e3716d857f5237e6b875067cc1a74e8d0` (`8` nodes: `Init Seats`, `C1B Build`, `D2B Build`, `C2B Build`, `D3B Build`, `C3B Build`, `D4B Build`, `C4B Build`)
  - `revert_trim_d.json`: `sha256 44af2d1ed25e29c21f3f3fd07bd28b40f93a93ed7c6e3e2dc63ca7fb82a8f517` (`5` nodes: `Init Seats`, `Panel Cure Needed?`, `Enforcer Build`, `Shared Library`, `Assume Check Record`)

## Summary of Trims & Reversible `Init Seats` Flags (Trim B Excluded)

All three `Init Seats` flags default to `false` (Rev 45 v2 runtime behavior) and can be toggled to `true` to restore legacy behavior per debate run. Trim B (`Close Enforcer Build` LLM gating / `close_enforcer_llm`) is intentionally omitted in v2; `Close Enforcer Build` remains byte-identical to live Rev 44 (`4b6f15e3`):

1. **Trim A (`REV45-TRIM-A`, `cure_trial_resend = false`) -- Strip `TRIAL` items from Cure prompts:**
   - Applies uniformly across all 4 Cure paths (`Panel Cure Build 1/2/3`, `Alternate Cure Build`, Child `R2 Alternate Cure Build` via Main `Shared Library`, and Single-Judge `Cure Build`, plus `Panel Cure Needed?`).
   - Inserts `[515, 519]` (`enfLive`/`enfSilent`) into `Cure Build`, `Alternate Cure Build`, and `R2 Alternate Cure Build` MAP blocks so `enfLive` is defined on all 4 Cure builders.
   - Strips items where `!(enfLive(x) || enfSilent(x))` before Cure prompt generation, tags stripped items `x.trial_skipped = true`, marks `cure.trial_stripped = true`, and skips the LLM Cure call (`cure.skip = true`, `cure.trial_only_skip = true`) when 0 LIVE items remain.
   - Propagates `reply.trial_stripped = true` in `*Cure Normalize` (`LIB[2000]`, `LIB[2002]`) so cloned `Panel Cure Check`, `Cure Check`, `Alternate Merge Seat`, and `R2 Alternate Merge Seat` items do not misclassify stripped TRIAL items as silent; short-circuits in `LIB[1056]` and guards `fumAsk2024` (`LIB[1956..1957]`) so TRIAL items still log to `enforcer_log` without triggering FUM or `drv_uncured`.
2. **Trim C (`REV45-TRIM-C`, `layb_resend = false`) -- Symmetric `pkgLAYB`-only `*B Build` suppression:**
   - Gates `pkgLAYB`-only `*B Build` LLM resends symmetrically across all 7 `*B` round-gate builders (`C1B Build`, `D2B Build`, `C2B Build`, `D3B Build`, `C3B Build`, `D4B Build`, `C4B Build`) while preserving `LAY.check` / `lay_check` telemetry and leaving `BAR`, `PIN` (`C2B`), `PRESS LIST` (`D4B`), and `PLY` (`D3B`/`D4B`) gates active.
3. **Trim D (`REV45-TRIM-D`, `assume_enforce = false`) -- Advisory `K-W`/`K-CMT` & `E-ASSUME`:**
   - **d1 (`K-W`, `K-CMT`):** Marks `'K-W': 'TRIAL'` and `'K-CMT': 'TRIAL'` in `LIB[514]`, updates `LIB[2215]`, `LIB[2237]`, and `LIB[2244]` text to record-only TRIAL (`removes no seat`), adds `"K-W"` and `"K-CMT"` to `Panel Cure Needed?` exclusions, and limits `Enforcer Build`, `Alt Judge Enforcer Build`, and `R2 Alt Judge Enforcer Build` (`LIB[3208]`, `LIB[3249]`) to `K-S3`.
   - **d2 (`E-ASSUME`):** Keeps `Assume Check Build`/`Record` (`acx.facts.both_not_stated`) active for `pkgNSG`/`pkgBNS`/`pkgBKC`/`pkgEB7`, relabels `Assume Check Record` output to `ITEM (TRIAL)` / `RECORD-ONLY TRIAL` unless `assume_enforce === true`, and gates Send-Back `E-ASSUME` injection (`LIB[3564]`), Tier-0 priority (`LIB[2929]`), prompt block (`LIB[2947]`), silence count (`LIB[2784]`), cure label (`LIB[2788]`), `ACXM` (`LIB[2803]`), and `drv_uncured` / `[AUDIT v65]` (`LIB[3565]`) behind `assume_enforce === true`.

> [!NOTE]
> `BUG-45417-5` (`Panel Cure 1 -> 2 -> 3` topology parallelization) remains out of scope for Rev 45 v2 and is deferred to Rev 46 (`508` nodes and `connections` remain unchanged).
