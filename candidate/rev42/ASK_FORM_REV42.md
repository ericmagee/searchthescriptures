# REV42 v2 OFFLINE CANDIDATE PACKAGE - THE ASK FORM (`operational_doc v152` §29)

> [!IMPORTANT]
> **NON-AUTHORIZATION NOTICE (`the_wall_manual v23` §7.1 & §3 Rule 1):**
> This document is an offline engineering package prepared for grading by `@grader` and review by `@coordinator` (implementing Claude Debate Team One-Voice Review `WALL-14219`, `#1203`). It authorizes **ZERO** live edits to any n8n workflow, **ZERO** writes to Supabase SQL tables, **ZERO** git pushes, and **ZERO** live debate executions. Live deployment requires an explicit `PASS` grade from an independent grader and explicit operator authorization in the coordinator thread (`operational_doc v152` §2).

> **Post-Compaction Grounding Disclosure (`operational_doc v152` §25(1)):**
> All 4 live standing documents in `inputs/` (`the_wall_manual_live.txt`, `kb_book_chapters_live.txt`, `operational_doc_live.txt`, `drift_guards_live.txt`) were re-read in full after context compaction. Held from memory outside verified files/outputs: **none**.

---

## 1. OBJECTIVE (Revises & Replaces Rev 42 v1 for `WALL-14219`)

Stage a clean, byte-verified, stacked Revision 42 `v2` candidate across `ORACLE_DEBATE_V1` (`moMxiV4Irg1uRBZN`), its 4 HTTP LLM sub-workflows (`4mskYC013vUJARaE`, `c7366RPLb8vdMQg6`, `Y1VIsNB6KBrs1znP`, `SX4ZWtgHNs96uBOo`), and compatibility verification against child workflow `Alternate Pass Call` (`MqQHRl7mQQ0z8QdT`), combining 5 two-team-aligned fixes from Run 45137 (`ODV1-45137-u7aepg9c`, `id=6073b56b-3bce-4715-a17d-8c8f5b4c9e15`, `$11.4460971`), Run 45081 (`ODV1-45081-mxrfhs7m`), WALL-14197, and `WALL-14219`:

1. **`bug45137_1` (Gemini Single-Part Canonicalization + 1500s Direct/Cure HTTP Timeout Parity):** Eliminate the multi-part user transcript split in `__AGR_SB` (`LIB[3253]`, `Panel Build`, `Reserve Build`, `Build Independent Verdict`) and canonicalize Gemini `contents` user parts in all 4 sub-workflows (`Prepare Direct Request`, `Prepare Cure Request`, `Prepare PPJ Request`, `Prepare Early Alt Request`) while aligning all 9 `Direct Call *` and 9 `Cure Call *` HTTP timeouts from `900000` ms to `1500000` ms (matching `WF_PPJ` and `WF_EARLY_ALT`). **Root-cause correction on `AAR_45137`:** `r45137.call_costs` proves all 4 Reserve/Cure calls (`Panel Reserve direct`, `Lazy Accept Reserve Call`, `Panel Cure Call 2 openrouter`, `Panel Cure Call 3 openrouter`) already routed to native Gemini (`f: "gemini"`), NOT OpenRouter.
2. **`bug45137_2` (`sbApply2024` `RESULT`/Standing Trailer Parity; `LINK-ROUND BINDING` Cut per `WALL-14219`):** `LIB[3200]` (`Judge Enforcer Build` `RULE E-PREM`) is **cut completely** (`candParts.lines[3200] === baseParts.lines[3200]`). Keeps ONLY `LIB[1496]` `sbApply2024` `pkgSRH` trailer sync (`: <TAG>, [DEFENSE STANDING <DST>, ]CHALLENGE STANDING <CST>.`) gated on `!__rsOK && !resTo && !items.some(z => z && z.kind === 'RESULT DIFFERS') && !trig.includes('ENGINE RECORD: RESULT line could not be read')` so conflicting `RESULT DIFFERS` lines stay unmutated for E-GATE while `DEFENSE STANDING` (when present) and `CHALLENGE STANDING` sync cleanly.
3. **`bug45137_3` (Narrow `2d`/`2e` Round-3 Explicit `LINK m: SUPPORTED` Cross-Link Rejection):** In BOTH `Close Enforcer Record` and `Judge Contradiction Record`, reject ONLY the `2d`/`2e` failure where `row.status === 'CONFIRMED'`, `row.earlier_round === CEC_PRE[row.side] + '3'`, and `row.earlier_q` begins with an explicit link-grade line heading another link (`^\s*(?:#{1,4}\s*)?[*_]*\s*LINK\s+(\d+)\s*[*_]*\s*:\s*[*_]*\s*SUPPORTED\b` where `m !== row.link`, e.g. Run 45137 `#64733`, `#64756`, `#64762` quoting `LINK 3: SUPPORTED` / `LINK 6: SUPPORTED` against `CHALLENGER LINK 5`, even if `LINK 5` heads `NARROWED`). Does NOT reject general round-3 substantive cross-link self-contradictions (e.g. normal stored `[CR3]` sentence under `LINK 1` vs `D5` close stays `CONFIRMED`), leaves `Close Enforcer Record` base `cecBlk`/`pkgCKL` untouched, and NEVER touches or relabels `NOT A CANDIDATE` rows in `Judge Contradiction Record`.
4. **`wall14197_5a` (Single Non-Length Empty-Reply Retry Before Reserve + Attempt 1 Billing + `1h` Anthropic TTL):** When any panel judge returns a non-length unusable empty reply (`hasText === false`, no API `error`, and `finish_reason !== 'length'` / `finishReason !== 'MAX_TOKENS'`), execute a single direct retry (`Panel Empty Retry Prep` -> `Panel Empty Retry Needed?` -> `Panel Empty Retry Call` (`WF_DIRECT`) -> `Panel Empty Retry Collect`) before `Panel Judge 1..3 openrouter` and `Panel Check`, propagate `sub.retried`, capture Attempt 1 `attempt1_response` billing in `Panel Tokens`/`Salvage Tokens` (`LIB[3870]`, `LIB[3880]`, keyed by `__eaRowId`), skip wasted retries on `finish_reason === 'length'` / `'MAX_TOKENS'` (`N2`: direct to reserve with `sub.retried === false`, preventing repeat `$0.41-$0.48` + `1,500s` blowouts like `#65080`), and align `ORW` `1h` TTL (`{ type: 'ephemeral', ttl: '1h' }`) for `anthropic/` OpenRouter models (`N3`).
5. **`wall14197_4_4b_1189` (Topic-Neutral Prompts with Live Clauses Preserved, Forward Quoted-Above Ban, `C3 Build` Role/Chain Anchor):** Reconcile `[L2] FIDELITY` with `GUARDED LEXICON SELECTION`, add forward `"quoted above"` ban (`WINPANEL`, non-oracle `build`, `D1 Build`, `C1 Build`), restore live `__ORACLE_R41` clauses `(a)` (`Restate any round-1 reading with its reason in the round where the verse is pressed, in that round's own words`) and `(b)` (`lay your full verse and [L2] evidence in round 3 so round 4 needs no new verses`) verbatim while adding `4a` (`d`) and `4f` (`e`) in general topic-neutral words and preserving EVERY other live clause untouched (verified clause-by-clause against live Rev 41), keep `__DEF_R22 CLOSE WITNESS RETENTION` 100% topic-neutral (`4b` verified **`No`** regression against `L2 Count Plan` `__GLOSS`), and add `cpos`/`dpos` anchor + full multi-block `C1B Extract` `DECLARED CHAIN` injection in `C3 Build` (`[L1]..[L4]` lines + blank-line lookahead).

---

## 2. ROLES

- **Planner:** `@coordinator`
- **Builder:** `@builder` (`c:\Users\ericm\My Drive\Claude.ai\Debate_Engine\candidate\rev42\`, strictly offline)
- **Grader:** `@grader` (independent; did not build Rev 42)
- **Authorizing Card / Write Thread:** `NONE -- strictly offline staging only. No live n8n workflow, database row, or git remote is touched by this package.`

---

## 3. SCOPE AND EXHAUSTIVE SEARCH (`ASK 465` / `KB-0082`)

All search measurements below were executed against `wf_main_rev42_candidate.json` (and base `wf_main_rev41_readback.json`), `wf_child_rev27_readback.json`, and all 4 direct-child LLM sub-workflows. Zero workflows were left `NOT SEARCHED`.

### 3.1 Workflow Call Topology (`executeWorkflow` & Webhooks)
- **Main (`moMxiV4Irg1uRBZN`, `TRUTH - ORACLE_DEBATE_V1 (BB-4607)`):** `504 -> 508` nodes (`+4` added by `wall14197_5a`), `110` `Shared Library` references, Webhook `/webhook/oracle-debate-v1` (`Debate Start`). Outbound `executeWorkflow` targets: `MqQHRl7mQQ0z8QdT` (`1`), `4mskYC013vUJARaE` (`39`), `c7366RPLb8vdMQg6` (`11`), `SX4ZWtgHNs96uBOo` (`1`); Webhook `/webhook/wall2024-panel-judge-call` -> `Y1VIsNB6KBrs1znP`.
- **Child (`MqQHRl7mQQ0z8QdT`, `Alternate Pass Call`):** `162` nodes (`0` edits required), `17` `Shared Library` references, `0` webhooks, `0` `__AGR_SB`, `0` `generateContent` HTTP nodes. Child `Close Enforcer Record` and `Judge Contradiction Record` are `pass.h` replay shims.
- **WF_DIRECT (`4mskYC013vUJARaE`, `16` nodes):** `0` outbound sub-workflows, `0` webhooks. Changed: `Prepare Direct Request` + 9 `Direct Call *` (`timeout: 900000 -> 1500000`).
- **WF_CURE (`c7366RPLb8vdMQg6`, `18` nodes):** `0` outbound sub-workflows, `0` webhooks. Changed: `Prepare Cure Request` + 9 `Cure Call *` (`timeout: 900000 -> 1500000`).
- **WF_PPJ (`Y1VIsNB6KBrs1znP`, `18` nodes):** Webhook `/webhook/wall2024-panel-judge-call`, `0` outbound sub-workflows. Changed: `Prepare PPJ Request` (`Call gemini` already `1500000`).
- **WF_EARLY_ALT (`SX4ZWtgHNs96uBOo`, `18` nodes):** `0` outbound sub-workflows, `0` webhooks. Changed: `Prepare Early Alt Request` (`Early Alt Call gemini` already `1500000`).

### 3.2 Targeted Feature Searches Across All 6 Workflows
- **`__AGR_SB` callers:** Main `["Build Independent Verdict", "Panel Build", "Reserve Build", "Shared Library (LIB[3253])"]`; Child `[]`; Sub-workflows `[]`.
- **`LIB[3200]` (`Judge Enforcer Build`):** Untouched (`candParts.lines[3200] === baseParts.lines[3200]`).
- **`sbApply2024` `pkgSRH` sync (`LIB[1496]`):** Served to all 13 `MAP` consumers (`Alt Gate Build`, `Alt Gate Record`, `Alternate Merge 1`, `Alternate Merge Seat`, `Gate Build`, `Gate Record`, `R2 Alt Gate Build`, `R2 Alt Gate Record`, `R2 Alternate Merge`, `R2 Alternate Merge Seat`, `Late Gate Build`, `Alt Late Gate Build`, `R2 Alt Late Gate Build`). Child `[]`.
- **`Close Enforcer Record` & `Judge Contradiction Record` `2d`/`2e` guard:** Present only in Main `Close Enforcer Record` and `Judge Contradiction Record`. Child `[]`.
- **Forbidden `04.0` keys scan (`reasoning`, `effort`, `reasoning_effort`, `thinking`, `thinkingConfig`, `thinkingBudget`, `thinking_budget`, `budget_tokens`):** `0` hits across all 6 workflows.

### 3.3 Removed Live Clauses & Reasons (`Init with Guards`, `WALL-14219` Item 3)
Every live clause from Rev 41 `Init with Guards` was preserved verbatim **except strictly these 3 explicitly approved removals**:
1. **`[L2] FIDELITY` (`L32`):** Removed `"Where the gloss carries a sense against you (for nomizo, \"suppose\"), state it and answer it; do not drop it."` - *Reason:* Direct contradiction with `GUARDED LEXICON SELECTION` (ordered volunteering unpressed counter-senses). Replaced by reconciled rule: `"Keep GUARDED LEXICON SELECTION: quote the served sense that stands for that verse and do not volunteer a sense your guard forbids when unpressed; whenever your opponent presses another sense from that gloss against you, state that pressed sense and answer it in [L4] from your served rows rather than dropping it silently."`
2. **`__DEF_R22 CLOSE WITNESS RETENTION` (`L37`):** Removed the topic-specific scripture/Strong's examples (`"When defending against presses on Isaiah 7:14 / Matthew 1:23, Matthew 1:20 / Luke 1:35, or Luke 1:34, carry the full served-sight witness set from the link round into your close -- Isaiah 7:16 and Isaiah 8:3-4 with H5959 vs H1330, Luke 1:15 alongside Galatians 4:29 before Acts 10:38, and Luke 1:36-37 -- never dropping a foundational womb, clock, or announcement witness in the final round."`) - *Reason:* Rulings 382/383 topic-neutrality across unrelated debate topics. Replaced with topic-neutral witness retention rule (`4b = No` impact on `L2 Count Plan` `__GLOSS`).
3. **`__ORACLE_R41` (`L36`):** Removed `"citing each verse once in the round;"` - *Reason:* Replaced by explicit first-use whole-verse quoting + forward `"quoted above"` prohibition (`"quote each distinct verse whole in the KJV at its first substantive use in that round and never write \"quoted above\" before its full text appears in that round;"`).

*(Verified programmatically in `test_rev42.js` check `6`: all remaining live clauses across Rev 41 `Init with Guards` `dsys` pass verbatim.)*

---

## 4. CRITERIA AND DONE (All Values **MEASURED**)

### 4.1 Build, Packaging & Canonical Identity Hashes (**MEASURED**)
| Workflow | Base `canon_md5` (`canon_bytes`) | Candidate `canon_md5` (`canon_bytes`) | Candidate File Bytes / `sha256` | Nodes Changed / Added |
|---|---|---|---|---|
| Main (`moMxiV4Irg1uRBZN`) | `b83f58ca67a2daa37b85ea4da98fdd3a` (`3469992`) | `6cc1f74d63956fd417e19bc60d2719bb` (`3482763`) | `8133724` / `3fd6ea15d9a60ee0259cfbe0afc4d4cf110abd4deb570492efe428011c03191f` | `16` changed + `4` added (`504 -> 508`); LIB lines: `3953` (`1496, 3253, 3870, 3880`) |
| Child (`MqQHRl7mQQ0z8QdT`) | `717b8670b45d14556dbb024ede83a48f` (`81895`) | `717b8670b45d14556dbb024ede83a48f` (`81895`) | Unchanged live snapshot (`0` edits needed) | `0` (`V4b_all_code_nodes_compile=true`, `V5_all_stubs_rebuild=true` against cand Main) |
| WF_DIRECT (`4mskYC013vUJARaE`) | `c60d21c418fcfd425eb3ecd816af5af6` (`40324`) | `dcbcbe2bb2be75d7606f42294444a414` (`40542`) | `109165` / `6d987e371c013c4a8bcafec86faae1a6a58831cb65c9f8c3b0363246f33842c8` | `10` (`Prepare Direct Request` + 9 `Direct Call *`) |
| WF_CURE (`c7366RPLb8vdMQg6`) | `d836b8ad8d4485377a9ecaf5513b4dce` (`41951`) | `100b8d1abbc20f1f34af9e3207644bb8` (`42169`) | `113308` / `08cdeb45e0f8bfe5b74ab0be03cacbbdcb76578455f07dc059c387d676aa8766` | `10` (`Prepare Cure Request` + 9 `Cure Call *`) |
| WF_PPJ (`Y1VIsNB6KBrs1znP`) | `de108e3c5651e51732bf9a5e770c6cf3` (`41865`) | `86a950045768280d96c4fc3503c97f3d` (`42083`) | `114648` / `987a153aa18c534ab9843f6bf6914f531e5fb1ed4a079b42742e6e36affe7507` | `1` (`Prepare PPJ Request`) |
| WF_EARLY_ALT (`SX4ZWtgHNs96uBOo`) | `d7c0e54cbc0f1ebf66f364ccf9fc3257` (`42131`) | `e9318a4a37bd60a1264237b300264e37` (`42349`) | `113899` / `18f48d0d9e115df14978b6f6475a4661b83757f3ecbb473c0c82dcd2940c7657` | `1` (`Prepare Early Alt Request`) |

- **Main Shared Library Verification:** `base_lib_sha16="a358532c070f9686"` -> `candidate_lib_sha16="be8d0cd582e7d93c"`; `base_map_sha16_engine="f9e1a2fd4825b66d"` -> `candidate_map_sha16_engine="dce1e26e66cb9690"`; `candidate_full_params_canon_md5="19cb487f1555dba135b60969ae8a3876"`. All unpack checks `V1`, `V1b`, `V2`, `V2b`, `V3`, `V4a`, `V4b`, `V5 = true`; `verify_rest_of_json_identical_before_5a = true`; `verify_no_new_computed_dollar = true`.
- **Revert Verification:** `revert_roundtrip_exact = true` for Main (`revert_main_rev42_all.json`), all 4 sub-workflows, and all 5 `ASK 445` per-package Main reverts (`revert_pkg_bug45137_2.json` now reverts ONLY `["Shared Library"]` at `LIB[1496]`).
- **Hygiene Checks (**MEASURED**):** `0` CRLF, `0` `U+2014`, `0` `U+2013` across `patch_rev42.json`, `build_rev42.py`, `test_rev42.js`, `manifest.json`, `ASK_FORM_REV42.md`. `0` `_tmp_*` files in `candidate/rev42/`.

### 4.2 Offline VM Replay & Unit Control Results (**MEASURED**)
Command: `node candidate/rev42/test_rev42.js` -> **`ALL 8 REV 42 OFFLINE TESTS PASSED (0 FAIL)`**:
1. `1_structural_and_packaging_all_pass` - `504 -> 508` nodes, `3953` LIB lines, `V1..V5 = true`, Child compatibility (`V4b/V5 = true`, `0` edits), all 5 `ASK 445` reverts, exact roundtrips.
2. `2a_bug45137_1_agr_sb_merges_gemini_parts_into_single_part` - `__AGR_SB` in `LIB[3253]`, `Panel Build`, `Reserve Build`, `Build Independent Verdict` merges split user turn into `1` part byte-identically.
3. `2b_bug45137_1_all_4_subworkflows_canonicalize_gemini_parts_and_timeouts` - all 4 `Prepare * Request` nodes canonicalize to `1` part; all 9 `Direct Call *` and 9 `Cure Call *` timeouts equal `1500000`.
4. `3a_bug45137_2_lib3200_untouched_cut_per_wall14219` - asserts `LIB[3200]` and `Judge Enforcer Build` match live Rev 41 byte-for-byte.
5. `3b_bug45137_2_sbapply_fixes_run45137_1331_stale_result_trailer` - fixes Run 45137 `judgment_1331_chatgpt.txt` stale `COLLAPSED` -> `PROP-DEPENDENT`, keeps ordinary `RESULT` intact, (`B1a`) keeps `P.result.raw` untouched when `RESULT DIFFERS` queues to E-GATE, and (`B1b`) preserves/updates `DEFENSE STANDING` alongside `CHALLENGE STANDING`.
6. `4_bug45137_3_cross_link_rejection_on_run45137_and_45081` - rejects `#64733`, `#64756`, `#64762` / `J1` and `B2` `LINK 3: SUPPORTED` against `CHALLENGER LINK 5 NARROWED` in CER+JCR; preserves W1's exact known-bad test (real stored `[CR3]` sentence under `LINK 1` vs `D5` close stays `CONFIRMED` in CER+JCR), `NOT A CANDIDATE` untouched in JCR, `X1 D3` `#64601`, same-link `LINK 5 -> LINK 5`, same-link `NARROWED`, and Run `45081 NONE`.
7. `5_wall14197_5a_empty_reply_retry_reserve_and_costs` - verifies (`N2`) exact `#65080` `finish_reason: "length"` skips retry (`retry_needed: false`) and seats Reserve directly (`sub.retried: false`); non-length empty reply (`finish_reason: "stop"`) retries once (Case A recovers `sub: null`, Attempt 1 + Attempt 2 billed once each; Case B both empty -> `sub.retried: true`), normal run skips retry, and (`N3`) `anthropic/` gets `{ type: 'ephemeral', ttl: '1h' }` while `minimax/` stays string.
8. `6_wall14197_4_4b_1189_topic_neutral_prompts_and_c3_anchor` - verifies `(a)` and `(b)` verbatim in `Init with Guards`, `4a` + `4f` neutral additions present, `COMPLETE SERVED FOOTING`, `GUARDED LEXICON SELECTION`, and `PAIRED ORIGINAL-WORD NAMING` preserved verbatim, clause-by-clause parity check of ALL live Rev 41 `Init with Guards` clauses (`0` unintended removals), topic-neutral `__DEF_R22` (`0` leaks), `"quoted above"` bans (`WINPANEL`/`D1`/`C1`), and `C3 Build` collecting all links (`Run 45137` `C1..C6`, `Run 45081` `C1..C5` across `[L1..4]` + blank lines, synthetic blank-line `C1..C6`) without leaking `PRESSES`/`P1:`.

---

## 5. WRONG-IF (`operational_doc v152` §29)

- **`bug45137_1` WRONG-IF:** Wrong if any `Direct/Cure/PPJ/Early Alt` Gemini call sends >1 part in final user turn or any Direct/Cure caller times out below `1500000` ms. Known-good & known-bad tested in `2a`/`2b`.
- **`bug45137_2` WRONG-IF:** Wrong if `LIB[3200]` is altered (`3a`), if `sbApply2024` mutates ordinary or `RESULT DIFFERS` `RESULT` lines (`B1a`), or drops `DEFENSE STANDING` (`B1b`). All 3 controls tested in `3a`/`3b`.
- **`bug45137_3` WRONG-IF:** Wrong if substantive `[CR3]` cross-link contradictions under `LINK 1` vs `D5` are rejected (`W1` known-bad test), if `NOT A CANDIDATE` rows in JCR are modified, OR if `DR3 "LINK 3: SUPPORTED..."` on `CHALLENGER LINK 5` confirms. All tested in `4`.
- **`wall14197_5a` WRONG-IF:** Wrong if `#65080` `finish_reason === 'length'` retries instead of seating reserve (`N2`), if non-length empty fails to retry once, if `anthropic/` loses `1h` TTL (`N3`), or if Attempt 1 cost drops/double-counts. All tested in `5`.
- **`wall14197_4_4b_1189` WRONG-IF:** Wrong if any unapproved live clause of `Init with Guards` is altered, if `CLOSE WITNESS RETENTION` breaks `L2 Count Plan` `__GLOSS` (`4b = No`) or leaks topic tokens, or if `C3 Build` truncates blank-line / `[L1..4]` chains (`Run 45081`). All tested in `6`.

---

## 6. RUN EVIDENCE

`NO PROBE YET` - Strictly offline staging (`the_wall_manual v23` §7.1; `operational_doc v152` §29). Offline replay covers stored Run `45137` (`ODV1-45137-u7aepg9c`) and Run `45081` (`ODV1-45081-mxrfhs7m`) (`8/8` checks passing).

---

## 7. INPUTS IN GIT (`WALL-14219` item 6)

`NONE YET` - All artifacts staged offline in `c:\Users\ericm\My Drive\Claude.ai\Debate_Engine\`:
- **`candidate/rev42/`:** `patch_rev42.json`, `build_rev42.py`, `test_rev42.js`, `manifest.json`, `wf_main_rev42_candidate.report.json`, `ASK_FORM_REV42.md`, `wf_main_rev42_candidate.json`, `wf_direct_rev42.json`, `wf_cure_rev42.json`, `wf_ppj_rev42.json`, `wf_early_alt_rev42.json`, `ops_*.json` (`5` files), combined/sub reverts (`5` files), stacked `ASK 445` Main per-package reverts (`revert_pkg_bug45137_1.json`, `revert_pkg_bug45137_2.json`, `revert_pkg_bug45137_3.json`, `revert_pkg_wall14197_5a.json`, `revert_pkg_wall14197_4_4b_1189.json`).
- **Exact `inputs/` files read by `test_rev42.js` (to commit alongside `candidate/rev42/`):**
  - `inputs/run_45137/debate_results.json`
  - `inputs/run_45137/debate_enforcer_log.json`
  - `inputs/run_45137/judgment_1331_chatgpt.txt`
  - `inputs/run_45081/debate_results_row.json`
- **Live base snapshots used:** `live_snapshots/wf_main_rev41_readback.json`, `live_snapshots/wf_child_rev27_readback.json`, `live_snapshots/wf_direct_rev41_meta_cache_readback.json`, `live_snapshots/wf_cure_rev41_meta_cache_readback.json`, `live_snapshots/wf_ppj_rev41_meta_cache_readback.json`, `live_snapshots/wf_early_alt_rev41_meta_cache_readback.json`.

---

## 8. STEPS

1. **Grader Audit (no live writes):** `@grader` audits `REV42 v2` (`candidate/rev42/`), independently re-runs `test_rev42.js`, hash checks, Child compatibility, and `Init with Guards` clause parity, and issues `PASS`/`FAIL`. *(Waits on: `@builder [done]` handoff).*
2. **Two-Team Agreement & Operator Approval:** `@coordinator` commits `candidate/rev42/` + the 4 `inputs/*` files into `antigravity-sync` and presents the card to the operator. *(Waits on: `@grader PASS`).*
3. **Authorized Live Write + Publish (`DG-31` / `ASK 445` / `ASK 446`):** Authorized updater writes Main + 4 sub-workflows in 1 write each, publishes, verifies candidate `canon_md5`, and runs `runstart.py` (`GO`). *(Waits on: operator approval).*
4. **Two Live Runs (`ASK 417` / `TWO LIVE RUNS`):** Operator releases Run 1 and Run 2; every seat posts §7.3 review. *(Waits on: operator run release).*
