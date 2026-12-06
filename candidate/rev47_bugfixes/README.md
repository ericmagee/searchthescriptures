# REV47-BUGFIXES-OFFLINE-CANDIDATE (Offline Revision 47 v2)

Unified Offline Revision 47 v2 Package stacked on live Main Revision 46 v2 (`moMxiV4Irg1uRBZN`, `versionId 6fa9b349-1a95-491e-9435-860e0fa0b09b`, `canon_md5 d8d1b195c992ee61f562e04009829115`, `lib_sha16 c107b164cf2883bf`, `508` nodes, `0` connection changes, `0` Child workflow edits, `3953` Shared Library lines, `7` LIB lines modified across `4` nodes). Strictly offline; no live n8n updates, Supabase writes, git commits, or live runs are authorized by this build (`the_wall_manual v23 section 7.1`).

## Contents
- `patch_rev47_bugfixes.json`: Exact tagged op spec (`REV47-4A`, `REV47-BUG45685-3`, `REV47-4B`, `REV47-4C`, `REV47-WHOLE-SIGHT`).
- `build_rev47_bugfixes.py`: Deterministic cumulative 5-stage builder generating candidate workflow, ASK 445 forward/revert files, and verifying atomic `5 -> 0` rollback, Main `V1..V5`, and Child `V4b/V5`.
- `wf_main_rev47_bugfixes.json`: Candidate workflow JSON.
- `wf_main_rev47_bugfixes.report.json`: `tools/repack_lib.js` ledger and checks.
- `ops_rev47_bugfixes.json` & `revert_rev47_bugfixes.json`: Single-step full ASK 445 forward and rollback ops.
- `revert_whole_sight.json`, `revert_4c.json`, `revert_4b.json`, `revert_bug45685_3.json`, `revert_4a.json`: Stacked atomic per-package ASK 445 reverts (`5 -> 4 -> 3 -> 2 -> 1 -> 0`).
- `verify_rev47_bugfixes.js`: Self-contained offline VM replay and control suite (Suites `0..5`, `0` untracked `inputs/` or `scratch/` refs).
- `fixtures/`: Self-contained Run `45685` and `127`-round historical replay fixtures (`run45685_b7_4a.json`, `run45685_qwen4max_sb3.json`, `replay_oracle_cr3_cr4_127.json`).
- `manifest.json`: Canonical hashes, changed nodes/lines, and reversibility proofs.

## Packages Included (5 Cumulative Stages)
1. **`REV47-4A` (`BUG-45685-1`):**
   - `LIB[2508]` (`pkgEB7` `entryFor`/`B7.diff`, `15` stubs): allow optional closing `**` after `[.)]` in premise list headers (`**5.**`), and guard `B7.diff` against unread premise entries by setting `live: LIVE && !!c.entry` with `'RECORD-ONLY (premise entry not read; pkgEB7): '` prefix when `!c.entry`. Flips Run `45685` `sol` row `69412` (`GATE KEEP`) from `UNCURED` to `CURED` and recovers `entry` across all `5` historical bold-markdown `CR3` debates.
   - `LIB[2981]` (`VG` `entry`, `3` stubs): twin `(?:\\*\\*)?` regex fix on VOID premise entries.
   - `LIB[2391]` (`Gate Build`, `Alt Gate Build`, `R2 Alt Gate Build` L1402): skip LLM gate calls via `!G.items.some(x => x.live)` (preserving `rud_rec` / `not_sent` diagnostic logging), plus `LIB[1753]` (`rudRows2024`, `9` stubs) diagnostic message distinction for non-live non-RUD rows.
2. **`REV47-BUG45685-3` (`Send Back Build` `MAX=60` Cap):**
   - `LIB[2929]` & `LIB[2941]` (`Send Back Build`, `Alt Send Back Build`, `R2 Alt Send Back Build`): demote same-verdict `E-ANS` (`flagged_line` grade equals `(right: GRADE)` and no `ENFORCER NO ANSWER`/special flags) to priority `5`, and reserve slots for `pkgGRT2` `E-COL FORCED` companions BEFORE slicing `list.slice(0, __sbGrt2.k)` (with `LIB[2941]` `not_sent` aligned to `list.slice(__sbGrt2.k)`). On Run `45685` `qwen4max`, preserves `69229` (`D5 vs C2 (companion for S7)`), all `3` grade-mismatch `E-ANS`, and all `6` `E-L2G` (`69259..69264`) within the `60`-item budget.
3. **`REV47-4B` (`D5` `synerchomai` Prompt Rule & List-Only Telemetry):**
   - `Init with Guards` (`L32` Oracle-only `GUARDHOLD` `SERVED SIGHT DEPLOYMENT`, Plain seats untouched): adds explicit KJV form rows rule (`Acts 11:12`, `Acts 21:22`, refuse cohabit gloss, never volunteer `1 Corinthians 7:5`) with zero `"Sight 1829"` label.
   - `LIB[3909]` (`PRESS LAYERS` `PLY.check4b`) + `D3B Build` / `D4B Build`: records list-only `synerchomai_4b` (`4b-acts` and `4b-1cor75`) with `resend: false`, catching `109/109` missing Acts blocks and `5/5` unpressed `1 Corinthians 7:5` self-owns across `127` rounds.
4. **`REV47-4C` (Narrowed `Matthew 1:18` `3c` Trigger):**
   - `LIB[3909]` (`PRESS LAYERS` `PLY.checkReq`): adds optional generic `sp.when(b)` callback support.
   - `D3B Build` (`L35`) & `D4B Build` (`L36`): restricts `Matthew 1:18` `3c` check to blocks whose `[L4]`/prose invokes spirit-origin/Holy Ghost source language, eliminating `44/44` pure timing/`synerchomai` false fires across `127` rounds (skipping Run `45685 CR3` `Matthew 1:18` while still catching Run `45685 CR4` `Matthew 1:18` and preserving `John 3:6`), staying list-only (`resend: false`).
5. **`REV47-WHOLE-SIGHT` (`Init with Guards` Oracle-Only Whole-Sight Prompt Rule):**
   - `Init with Guards` (`L33` `TEXTPROOF`, `seat.profile === 'oracle'` ONLY; Plain Defender & Plain Challenger remain byte-identical per Rulings 382/383; zero internal `"Sight NNN"` label leakage): adds `READ AND CONSUME EVERY SERVED SIGHT WHOLE` directive requiring full start-to-finish consumption before Round 1 and Round 3 (full verse list, word census, exact lexicon wording), forbidding skimming/skipping/truncating/substituting unserved verses over served sights, and clarifying `"concise wins"` applies strictly to avoiding cross-round repetition.
   - `Init with Guards` L22 `slice(0,300)` check documented and preserved: `GUARD SET` and `SIGHT LINK` rows (`isW(x)`) are kept whole while unlinked `S-` rows stay bounded at `300` chars so Oracle prompt token budgets stay tight.
