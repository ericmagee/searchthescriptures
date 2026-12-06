# REV48-BUGFIXES-OFFLINE-CANDIDATE (Offline Revision 48 v1)

Unified Offline Revision 48 Package (6 cleanly stacked, independently reversible packages `6 -> 5 -> 4 -> 3 -> 2 -> 1 -> 0`) built on top of live Main Revision 47 v2 (`moMxiV4Irg1uRBZN`, `versionId 8b538e4f-fe6e-4bfc-898a-c6c591979bd9`, `canon_md5 5f6fc380443fe26e7c72380f859f7015`, `full_params_canon_md5 756102c750f8d36b798fe0dc1e2d59e8`, `lib_sha16 105aa7d26f8159f1`, `508` nodes, `0` connection changes, `0` Child/sub-workflow edits, `3,953` Shared Library lines, `12` LIB lines modified across `11` nodes). Strictly offline: ZERO live n8n edits, ZERO Supabase writes, ZERO corpus/manual writes, ZERO git commits/pushes, and ZERO live runs are performed or authorized (`the_wall_manual v24 section 7.1`).

## Candidate Hashes (MEASURED)
- Candidate workflow: `candidate/rev48_bugfixes/wf_main_rev48_bugfixes.json` (`7,704,022` B, `sha256 03f6bab89e5ce442a39d7c2ed5ae48745a5ee635a86542d86811df3efa848e54`)
- `canon_md5`: `2f925f1b05fef7d5e31550dd5aa90aaa` (`canon_bytes 3,553,767`)
- `full_params_canon_md5`: `3d9120bd781a8000166b5a3b2847883f`
- `lib_sha16`: `742433acd88451fc` (`3,953` lines; `12` lines changed: `[286, 514, 701, 1212, 1311, 1424, 1426, 1477, 2277, 2674, 2918, 3897]`)
- `map_sha16_engine`: `3a6149fc33a65270` (`map_sha16_all c5bbc6d2b9825a86`)
- `nodes_changed` (`11`): `Build Save Body`, `Close Batch Rest Prep`, `Close Batch Split`, `Close Enforcer Build`, `Close Enforcer Record`, `Close Group Retry Build`, `Init with Guards`, `Judge Contradiction Build`, `Judge Contradiction Record`, `Resolve Seats`, `Shared Library`
- Child workflow `Alternate Pass Call` (`MqQHRl7mQQ0z8QdT`, `versionId 5e17ecd9-bd4a-4c98-9ad0-dc33eeaac6b8`, `canon_md5 717b8670b45d14556dbb024ede83a48f`): `0` edits required; `V4b` & `V5` pass against candidate Main `Shared Library`.

## Contents
- `patch_rev48_bugfixes.json`: Exact tagged op spec (`REV48-NEW45733-2`, `REV48-NEW45733-3`, `REV48-BUG45606-2B`, `REV48-KFCR3-LIVE`, `REV48-NEW45733-4-AND-WHOLE`, `REV48-NEW45733-1`).
- `build_rev48_bugfixes.py`: Deterministic cumulative 6-stage builder generating candidate workflow, ASK 445 forward/revert files, and verifying atomic `6 -> 0` rollback, Main `V1..V5`, and Child `V4b/V5`.
- `wf_main_rev48_bugfixes.json`: Candidate workflow JSON.
- `wf_main_rev48_bugfixes.report.json`: `tools/repack_lib.js` ledger and checks.
- `ops_rev48_bugfixes.json` & `revert_rev48_bugfixes.json`: Single-step full ASK 445 forward and rollback ops (`11` nodes each).
- `revert_new45733_1.json`, `revert_new45733_4_and_whole.json`, `revert_kfcr3_live.json`, `revert_bug45606_2b.json`, `revert_new45733_3.json`, `revert_new45733_2.json`: Stacked atomic per-package ASK 445 reverts (`6 -> 5 -> 4 -> 3 -> 2 -> 1 -> 0`).
- `verify_rev48_bugfixes.js`: Self-contained offline Node VM replay and control suite (Suites `0..6`, `0` untracked repo path refs).
- `fixtures/`: Self-contained Run `45733`, Run `45685`, and `135`-row (`37`-run) closing-contradiction replay fixtures (`run45733_rounds_and_rows.json`, `run45733_judgments.json`, `run45685_kfcr3_and_rounds.json`, `replay_closecon_135.json`).
- `manifest.json`: Canonical hashes, changed nodes/lines, and `6 -> 0` reversibility proofs.

## Packages Included (6 Cumulative Stages)
1. **`REV48-NEW45733-2` (`pkgECS`/`pkgECB` Close-Con Scoping):**
   - `LIB[2918]` (`__ecC`, `6` consumers): removes the `ri6Col2024` fallback so `__ecC` matches ONLY lines explicitly stamped with `[\[(]AUDIT: LINK n BROKEN BY A CONFIRMED CLOSING CONTRADICTION -- (DEFENDER|CHALLENGER)`. Prevents independent judge-authored `E-COL` breaks (Run `45733` `grok 1346` `D3 vs C4` rows `70089`/`70154`/`70155`) from being skipped by `pkgECS` (`LIB[3056]`) or suppressed by `pkgECB` (`LIB[2919]`/`LIB[2923]`), while preserving protection for stamped engine close-con lines (`qwen4max 70151`, `sol 70152/70153`).
2. **`REV48-NEW45733-3` (`RETRACTED: FORCED <Dn> vs <Cm>.` Parsing & `pkgECF` Guard):**
   - `LIB[286]` (`P.RETRACTED`, `48` consumers): accepts optional `(?:K-[A-Z0-9-]+|(?:REPLACEMENT )?FORCED(?: LINE)?(?: (Commitment N))?:?)` before `PAIR` and optional trailing `(?: (?:REPLACEMENT )?FORCED(?: LINE)?)?\.?` after `PAIR`, closing `V085-1` in n8n `Shared Library` (`__RL.readLine`).
   - `LIB[1424]` & `LIB[1426]` (`E-APPLY`, `13` consumers): accepts `RETRACTED: FORCED <Dn> vs <Cm>.` on both exact-match and missing-`o` paths while preserving `__rtH` warnings on trailing prose.
   - `LIB[2674]` (`pkgECF`, `3` consumers): guards `!/^\s*RETRACTED\b/i.test(__548to)` so `RETRACTED: FORCED ...` `CHANGE TO` lines preserve `it.line` and cure cleanly as `CHANGE TO RETRACTED` (fixing Run `45733` `sol 1345` `S3`/`S5` rows `70239`/`70241`/`70274`/`70275`).
3. **`REV48-BUG45606-2B` (`pkgRCD` Untagged `Premise p` at `c=0`):**
   - `LIB[1477]` (`pkgRCD` `6.4e-1b`, `13` consumers): changes broken-link skip condition to `(__lm || g1.pg.n !== 0)`. When `CONCEDED LINKS: 0` (`g1.pg.n === 0`) and a `RULING -- Premise N -- UNEXHIBITED` card carries no explicit link tag (`!__lm`), clears the stale card (and downstream `6.4e-6` `APPLIED:`) cleanly to `SPARED` (Run `45733` `grok 1346` `Premise 3`), while preserving explicit-tag protection (Rev 46 `S2-3` `Premise 2 (C5)`) and `c > 0` broken-link protection.
4. **`REV48-KFCR3-LIVE` (Promote `K-FCR3` `TRIAL -> LIVE`):**
   - `LIB[514]` (`ENF_STATUS`): promotes `'K-FCR3'` from `'TRIAL'` to `'LIVE'` (`2/2` runs, `9/9` true positives across Runs `45685` + `45733`; no longer skipped under `cure_trial_resend=false`).
   - `LIB[701]` (`mlsCure`), `LIB[1212]` (`K-GLS` retraction check), `LIB[1311]` (`cureRecompute` `__mlsT`), `LIB[2277]` (`mlsLines2024` prompt + `[AUDIT v49: ... (K-FCR3; LIVE)]`): updates LIVE cure wording (`RESTATED:`, `NOT HELD`, `RETRACTED:` with zero `recorded only` suffix) and applies `K-FCR3` retractions cleanly.
5. **`REV48-NEW45733-4-AND-WHOLE` (Stacked `### ANSWER:` Headers & Whole-Sight-and-Held-Conclusion Prompt):**
   - `LIB[3897]` (`PRESS LAYERS` `blocks(t)`) + `Build Save Body` L286 (`ORACLE LAYERS`): propagates shared body lines across consecutive stacked `### ANSWER:` headers, eliminating false `Matt 1:18` `2c` and `John 3:6` `3c` hits on Run `45733` `CR4` (`54` headers / `30` blocks) while still catching the true `Matt 1:20` `3c` finding missing `Rom 1:3` and reporting accurate `CLOSE ANSWERS: 54; WITH [L2]: 54; WITH [L4]: 54`.
   - `Init with Guards` L33 (`TEXTPROOF`, Oracle-only per Rulings 382/383; Plain Defender & Plain Challenger 100% byte-identical): expands `READ AND CONSUME EVERY SERVED SIGHT WHOLE` to `READ AND CONSUME EVERY SERVED SIGHT AND HELD CONCLUSION WHOLE` (matching TS `v0.8.5`/`v0.8.6` verbatim, zero `"Sight NNN"` label leak).
6. **`REV48-NEW45733-1` (Complete 3-Part Closing-Contradiction Fix across 8 Main Code Nodes):**
   - **Part 1 (`Close Enforcer Record` after L108, before `pkgTWC`):** routes surviving `CONFIRMED` rows on `VERSE`-kind candidates to `REVERSED` (`reversed[]` disregard path with `earlier_round` `1..3` + `pkgOVS` `revOther` guards) so `VERSE` candidates never auto-break a link via `pkgCEC`.
   - **Part 2 (`Close Enforcer Record` L108 & `Judge Contradiction Record` L84):** upgrades Check C with P8 guarded `8+` consecutive normalized-word run restatement detection (R2-withdrawal skip on `R3` withdrawals, withdrawal-polarity matching, `>= 6`-word KJV quote stripping + `R1..R3` KJV exclusion, `>= 30%` run coverage, `>= 50%` token containment, `>= 60%` non-stopword content-word coverage). Rejects `4/4` Run `45733` `X15`/`X47` false positives with `0` extra false drops across all `135` rows (`37` runs) in `replay_closecon_135.json` and `7/7` adversarial controls passing identically on CER and JCR.
   - **Part 3 (`Resolve Seats`, `Close Enforcer Build/Record`, `Close Batch Split`, `Close Batch Rest Prep`, `Close Group Retry Build`, `Judge Contradiction Build/Record`):** adds second-family backup enforcer `enforcer2` (`['sol62','grok','neon']`, different family, non-debating; `null` fallback), routes second-family `copy: 2` calls (`temperature: 0`, `:close_d2`/`:close_c2`) through `Close Batch Primer` (`mode: "each"`) so `Close Batch Rest Route` Switch v3.2 activates at most `1` branch (zero dual-branch execution), preserves `fam`/`model`/`cache_suffix` on retry, and logs per-copy `judge_model` + `cec.model2`.
