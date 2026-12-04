# REV42 OFFLINE CANDIDATE PACKAGE - THE ASK FORM (`operational_doc v152` §29)

> [!IMPORTANT]
> **NON-AUTHORIZATION NOTICE (`the_wall_manual v23` §7.1 & §3 Rule 1):**
> This document is an offline engineering package prepared for grading by `@grader` and review by `@coordinator`. It authorizes **ZERO** live edits to any n8n workflow, **ZERO** writes to Supabase SQL tables, **ZERO** git pushes, and **ZERO** live debate executions. Live deployment requires an explicit `PASS` grade from an independent grader and explicit operator authorization in the coordinator thread (`operational_doc v152` §2).

> **Post-Compaction Grounding Disclosure (`operational_doc v152` §25(1)):**
> All 4 live standing documents in `inputs/` (`the_wall_manual_live.txt`, `kb_book_chapters_live.txt`, `operational_doc_live.txt`, `drift_guards_live.txt`) were re-read in full after context compaction. Held from memory outside the verified files/outputs: **none**.

---

## 1. OBJECTIVE

Stage a clean, byte-verified, stacked Revision 42 candidate across `ORACLE_DEBATE_V1` (`moMxiV4Irg1uRBZN`), its 4 HTTP LLM sub-workflows (`4mskYC013vUJARaE`, `c7366RPLb8vdMQg6`, `Y1VIsNB6KBrs1znP`, `SX4ZWtgHNs96uBOo`), and compatibility verification against child workflow `Alternate Pass Call` (`MqQHRl7mQQ0z8QdT`), combining 5 scoped fixes learned from Run 45137 (`ODV1-45137-u7aepg9c`, `id=6073b56b-3bce-4715-a17d-8c8f5b4c9e15`, `$11.4460971`) and WALL-14197:

1. **`bug45137_1` (Gemini Single-Part Canonicalization + 1500s Direct/Cure HTTP Timeout Parity):** Eliminate the multi-part user transcript split in `__AGR_SB` (affecting `LIB[3253]`, `Panel Build`, `Reserve Build`, `Build Independent Verdict`) and canonicalize Gemini `contents` user parts in all 4 sub-workflows (`Prepare Direct Request`, `Prepare Cure Request`, `Prepare PPJ Request`, `Prepare Early Alt Request`) while aligning all 9 `Direct Call *` and 9 `Cure Call *` HTTP timeouts from `900000` ms to `1500000` ms (matching `WF_PPJ` and `WF_EARLY_ALT`). **Root-cause correction on `AAR_45137`:** `r45137.call_costs` proves all 4 Reserve/Cure calls (`Panel Reserve direct`, `Lazy Accept Reserve Call`, `Panel Cure Call 2 openrouter`, `Panel Cure Call 3 openrouter`) already routed to native Gemini (`f: "gemini"`), NOT OpenRouter. Expected effect: consistent single-part Gemini implicit/explicit caching behavior (`cr > 0` parity) and no premature 900s Direct/Cure client timeouts on long reasoning generations.
2. **`bug45137_2` (`RULE E-PREM` Link-Round Binding + `sbApply2024` `RESULT` Trailer Parity):** Clarify in `Judge Enforcer Build` (`LIB[3200]`) that a judge must not grade an entire link `SPARED` merely by citing a pre-link statement when its link-round block surrendered/dropped/admitted failure (`LINK-ROUND BINDING (WALL-14197 2c)`), and sync the `pkgSRH` `RESULT` recomputation trailer (`: <TAG>, [DEFENSE STANDING <DST>, ]CHALLENGE STANDING <CST>.`) in `sbApply2024` (`LIB[1496]`) when `!__rsOK && !resTo && !items.some(z => z && z.kind === 'RESULT DIFFERS') && !trig.includes('ENGINE RECORD: RESULT line could not be read')` (fixing `judgment_1331` without mutating conflicting `RESULT DIFFERS` lines and preserving/updating `DEFENSE STANDING` whenever present).
3. **`bug45137_3` (Cross-Link `CLOSE-CONTRADICTION` Rejection):** Stop `Close Enforcer Record` (`cecHdr` / `cecBlk` / `pkgCKL`) and `Judge Contradiction Record` (`cecHdr` / `cecBlk` / `pkgCKL`) from mis-attributing an earlier-round `[DRk]`/`[CRk]` quote of `LINK m:` or another link's `[CD]Rk` block as a close contradiction on a different link `LINK n:` (e.g. Run 45137 `#64733`, `#64756`, `#64762` quoting `LINK 3` on `CHALLENGER LINK 5`, while preserving legitimate same-link contractions and `X1` `DEFENDER LINK 3` `#64601`). Unconditionally rejects `isR3` cross-link quotes (`m !== row.link`) BEFORE the non-R3 `SUPPORTED` + `0.75`-overlap `pkgCKL` check so `NARROWED`/`CONCEDED` target headers cannot leak cross-link confirmations, and handles both bare `LINK N:` and Markdown headers (`**LINK N:**` / `### LINK N:`).
4. **`wall14197_5a` (Single Empty-Reply Retry Before Reserve + Attempt 1 Billing Accounting):** When any panel judge returns an unusable empty reply (`hasText === false`, no API `error`, matching Run 45137 `#65080` on `minimax4`: `finish_reason: "length"`, `131,072` reasoning tokens, `content: null`, `$0.41` unrecovered), execute a single direct retry (`Panel Empty Retry Prep` -> `Panel Empty Retry Needed?` -> `Panel Empty Retry Call` (`WF_DIRECT`) -> `Panel Empty Retry Collect`) before `Panel Judge 1..3 openrouter` and `Panel Check`, propagate `sub.retried` in `Panel Check`, and capture Attempt 1 `attempt1_response` token/cost usage cleanly in `Panel Tokens` / `Salvage Tokens` (`LIB[3870]`, `LIB[3880]`, keyed with `__eaRowId`) without double-counting Attempt 2.
5. **`wall14197_4_4b_1189` (Topic-Neutral Prompts, Forward Quoted-Above Ban, `C3 Build` Role/Chain Anchor):** Reconcile `[L2] FIDELITY` (`L32`) with `GUARDED LEXICON SELECTION` (remove contradictory `nomizo, "suppose"` carve-out), extend `WINPANEL` (`L34`) and non-oracle `build` (`L40`) + `D1 Build` + `C1 Build` to forbid forward `"quoted above"` placeholders before a verse is quoted, incorporate `4a-4f` neutrally in `__ORACLE_R41` (`L36`), rewrite `__DEF_R22` `CLOSE WITNESS RETENTION` (`L37`) in 100% topic-neutral language (`4b` verified **`No`** regression against `L2 Count Plan` `__GLOSS`), and add `cpos` vs `dpos` role anchor + full multi-block `C1B Extract` `DECLARED CHAIN` injection in `C3 Build` (`#1189.2`, collecting `[L1]..[L4]` lines and looking ahead across blank lines so Run `45081` `C1..C5` and blank-line `C1..C6` chains never truncate after `C1:`).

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
- **Main (`moMxiV4Irg1uRBZN`, `TRUTH - ORACLE_DEBATE_V1 (BB-4607)`):** `504 -> 508` nodes (`+4` nodes added by `wall14197_5a`), `110` `Shared Library` (`$`) references, Webhook entry: `/webhook/oracle-debate-v1` (`Debate Start`). Outbound `executeWorkflow` targets (exhaustive):
  - `MqQHRl7mQQ0z8QdT` (`Alternate Pass Call` - `1` node: `Alternate Pass Call`)
  - `4mskYC013vUJARaE` (`ODV1 Direct LLM Call` - `39` caller nodes including new `Panel Empty Retry Call`)
  - `c7366RPLb8vdMQg6` (`ODV1 Cure Call` - `11` caller nodes)
  - `SX4ZWtgHNs96uBOo` (`WALL-2024 Early Alternate` - `1` caller node: `Early Alternate Start`)
  - Webhooks invoked: `/webhook/wall2024-panel-judge-call` (`Panel Judges Parallel` -> `Y1VIsNB6KBrs1znP` `WF_PPJ`).
- **Child (`MqQHRl7mQQ0z8QdT`, `Alternate Pass Call`):** `162` nodes (`0` edits required), `17` `Shared Library` references, `0` webhooks, `0` `__AGR_SB`, `0` `generateContent` HTTP nodes. Outbound targets: `4mskYC013vUJARaE` (`9` nodes) and `c7366RPLb8vdMQg6` (`2` nodes). Child `Close Enforcer Record` and `Judge Contradiction Record` are `pass.h` replay shims with no live inline CEC/JCC scanner logic.
- **WF_DIRECT (`4mskYC013vUJARaE`, `16` nodes):** `0` outbound sub-workflows, `0` webhooks. Changed: `Prepare Direct Request` + 9 `Direct Call *` (`timeout: 900000 -> 1500000`; `Direct Call gemini` hits `:generateContent`).
- **WF_CURE (`c7366RPLb8vdMQg6`, `18` nodes):** `0` outbound sub-workflows, `0` webhooks. Changed: `Prepare Cure Request` + 9 `Cure Call *` (`timeout: 900000 -> 1500000`; `Cure Call gemini` hits `:generateContent`).
- **WF_PPJ (`Y1VIsNB6KBrs1znP`, `18` nodes):** Webhook `/webhook/wall2024-panel-judge-call`, `0` outbound sub-workflows. Changed: `Prepare PPJ Request` (`Call gemini` already `1500000`).
- **WF_EARLY_ALT (`SX4ZWtgHNs96uBOo`, `18` nodes):** `0` outbound sub-workflows, `0` webhooks. Changed: `Prepare Early Alt Request` (`Early Alt Call gemini` already `1500000`).

### 3.2 Targeted Feature Searches Across All 6 Workflows
- **`__AGR_SB` callers:** Main `["Build Independent Verdict", "Panel Build", "Reserve Build", "Shared Library (LIB[3253] used by Alternate Build & R2 Alternate Build)"]`; Child `[]`; Sub-workflows `[]`. Note: Main's two remaining `:generateContent` nodes (`Enforcer Batch Rest Direct gemini`, `Close Batch Rest Direct gemini`, `timeout: 900000`) are small primer calls containing no `__AGR_SB` / transcript tail and are outside Reserve/Cure scope.
- **`LINK-ROUND BINDING` (`LIB[3200]`):** Served from `Shared Library` to `Judge Enforcer Build`, `Alt Judge Enforcer Build`, `R2 Alt Judge Enforcer Build`. Child holds no inline copy.
- **`sbApply2024` `pkgSRH` sync (`LIB[1496]`):** Served to all 13 `MAP` consumers (`Alt Gate Build`, `Alt Gate Record`, `Alternate Merge 1`, `Alternate Merge Seat`, `Gate Build`, `Gate Record`, `R2 Alt Gate Build`, `R2 Alt Gate Record`, `R2 Alternate Merge`, `R2 Alternate Merge Seat`, `Late Gate Build`, `Alt Late Gate Build`, `R2 Alt Late Gate Build`). Child holds no inline copy.
- **`Close Enforcer Record` & `Judge Contradiction Record` cross-link logic:** Present only in Main `Close Enforcer Record` and `Judge Contradiction Record`. Child `[]`.
- **`Panel Empty Retry` & `attempt1_response` token tracking (`LIB[3870]`, `LIB[3880]`):** Main (`Panel Empty Retry Prep`, `Panel Empty Retry Needed?`, `Panel Empty Retry Call`, `Panel Empty Retry Collect`, `Panel Judge 1..3 openrouter`, `Panel Check`, `Panel Tokens`, `Salvage Tokens`, `Shared Library`); `Panel Tokens` (`LIB[3870]`/`3880`) and `Salvage Tokens` (`stub_upgrade`) updated identically.
- **Topic-neutral prompts (`wall14197_4_4b_1189`):** `Init with Guards` (`[L2] FIDELITY`, `WINPANEL`, `__ORACLE_R41`, `__DEF_R22`, non-oracle `build`), `D1 Build`, `C1 Build`, `C3 Build`. Verified **`4b = No`**: `L2 Count Plan` (`__GLOSS`) reads quoted Strong's gloss words against `anchor_gloss` via `STOP`-word filtering and is unaffected by neutral `CLOSE WITNESS RETENTION`.
- **Forbidden `04.0` keys scan (`reasoning`, `effort`, `reasoning_effort`, `thinking`, `thinkingConfig`, `thinkingBudget`, `thinking_budget`, `budget_tokens`):** `0` hits across all 6 workflows (Main, Child, WF_DIRECT, WF_CURE, WF_PPJ, WF_EARLY_ALT).

---

## 4. CRITERIA AND DONE (All Values **MEASURED**)

### 4.1 Build, Packaging & Canonical Identity Hashes (**MEASURED**)
| Workflow | Base `canon_md5` (`canon_bytes`) | Candidate `canon_md5` (`canon_bytes`) | Candidate File Bytes / `sha256` | Nodes Changed / Added |
|---|---|---|---|---|
| Main (`moMxiV4Irg1uRBZN`) | `b83f58ca67a2daa37b85ea4da98fdd3a` (`3469992`) | `4755d2c94bdf0cec59a3f1018117191d` (`3486378`) | `8137339` / `0d376edfc9ca8fc188f0a482f295c0730d88db1d7cbe0a7b85a7e478b747a144` | `16` changed + `4` added (`504 -> 508`); LIB lines: `3953` (`1496, 3200, 3253, 3870, 3880`) |
| Child (`MqQHRl7mQQ0z8QdT`) | `717b8670b45d14556dbb024ede83a48f` (`81895`) | `717b8670b45d14556dbb024ede83a48f` (`81895`) | Unchanged live snapshot (`0` edits needed) | `0` (`V4b_all_code_nodes_compile=true`, `V5_all_stubs_rebuild=true` against cand Main) |
| WF_DIRECT (`4mskYC013vUJARaE`) | `c60d21c418fcfd425eb3ecd816af5af6` (`40324`) | `dcbcbe2bb2be75d7606f42294444a414` (`40542`) | `109165` / `6d987e371c013c4a8bcafec86faae1a6a58831cb65c9f8c3b0363246f33842c8` | `10` (`Prepare Direct Request` + 9 `Direct Call *`) |
| WF_CURE (`c7366RPLb8vdMQg6`) | `d836b8ad8d4485377a9ecaf5513b4dce` (`41951`) | `100b8d1abbc20f1f34af9e3207644bb8` (`42169`) | `113308` / `08cdeb45e0f8bfe5b74ab0be03cacbbdcb76578455f07dc059c387d676aa8766` | `10` (`Prepare Cure Request` + 9 `Cure Call *`) |
| WF_PPJ (`Y1VIsNB6KBrs1znP`) | `de108e3c5651e51732bf9a5e770c6cf3` (`41865`) | `86a950045768280d96c4fc3503c97f3d` (`42083`) | `114648` / `987a153aa18c534ab9843f6bf6914f531e5fb1ed4a079b42742e6e36affe7507` | `1` (`Prepare PPJ Request`) |
| WF_EARLY_ALT (`SX4ZWtgHNs96uBOo`) | `d7c0e54cbc0f1ebf66f364ccf9fc3257` (`42131`) | `e9318a4a37bd60a1264237b300264e37` (`42349`) | `113899` / `18f48d0d9e115df14978b6f6475a4661b83757f3ecbb473c0c82dcd2940c7657` | `1` (`Prepare Early Alt Request`) |

- **Main Shared Library Verification:** `base_lib_sha16="a358532c070f9686"` -> `candidate_lib_sha16="1b801d67fce3eec2"`; `base_map_sha16_engine="f9e1a2fd4825b66d"` -> `candidate_map_sha16_engine="8b04f18da3816e4e"`; `candidate_full_params_canon_md5="f509a11f7409b175594461fc784e8a5c"`. All unpack checks `V1`, `V1b`, `V2`, `V2b`, `V3`, `V4a`, `V4b`, `V5 = true`; `verify_rest_of_json_identical_before_5a = true`; `verify_no_new_computed_dollar = true`.
- **Revert Verification:** `revert_roundtrip_exact = true` for Main (`revert_main_rev42_all.json`), all 4 sub-workflows (`revert_direct_rev42.json`, `revert_cure_rev42.json`, `revert_ppj_rev42.json`, `revert_early_alt_rev42.json`), and all 5 `ASK 445` per-package Main revert files (`revert_pkg_bug45137_1.json`, `revert_pkg_bug45137_2.json`, `revert_pkg_bug45137_3.json`, `revert_pkg_wall14197_5a.json`, `revert_pkg_wall14197_4_4b_1189.json`).
- **Hygiene Checks (**MEASURED**):** `0` CRLF, `0` `U+2014` (em dash), `0` `U+2013` (en dash) across `patch_rev42.json`, `build_rev42.py`, `test_rev42.js`, `manifest.json`, `ASK_FORM_REV42.md`. `0` temporary `_tmp_*` files in `candidate/rev42/`.

### 4.2 Offline VM Replay & Unit Control Results (**MEASURED**)
Command: `node candidate/rev42/test_rev42.js` -> **`ALL 8 REV 42 OFFLINE TESTS PASSED (0 FAIL)`**:
1. `1_structural_and_packaging_all_pass` - verifies `504 -> 508` nodes, `3953` LIB lines, `V1..V5 = true`, Child compatibility (`V4b/V5 = true`, `0` edits), all 5 `ASK 445` revert files present, and exact revert roundtrips.
2. `2a_bug45137_1_agr_sb_merges_gemini_parts_into_single_part` - replays `__AGR_SB` in `LIB[3253]`, `Panel Build`, `Reserve Build`, and `Build Independent Verdict` (base leaves `2` parts in final user turn; candidate merges into `1` part with byte-exact concatenated text).
3. `2b_bug45137_1_all_4_subworkflows_canonicalize_gemini_parts_and_timeouts` - runs `Prepare Direct/Cure/PPJ/Early Alt Request` on split vs merged Gemini `contents` (both canonicalize identically to `1` part) and verifies all 9 `Direct Call *` and 9 `Cure Call *` HTTP timeouts equal `1500000`.
4. `3a_bug45137_2_eprem_link_round_binding_neutral_and_present` - verifies `Judge Enforcer Build` gains `LINK-ROUND BINDING (WALL-14197 2c)` and `never SPARED`, with `0` topic-specific leaked tokens in `LIB[3200]`.
5. `3b_bug45137_2_sbapply_fixes_run45137_1331_stale_result_trailer` - executes both base and candidate `sbApply2024` + `cureRewrite` against Run 45137 `judgment_1331_chatgpt.txt` shape (`COLLAPSED` -> `PROP-DEPENDENT`, `[AUDIT v27: SUPERSEDED LINE]`), ordinary `RESULT` negative control, plus `@grader` `B1` regression controls: (`B1a`) `RESULT DIFFERS` leaves `P.result.raw` untouched without desyncing E-GATE `lines`, and (`B1b`) preserves and updates `DEFENSE STANDING` alongside `CHALLENGE STANDING` in `BROKEN-1, DEFENSE STANDING PROP-DEPENDENT, CHALLENGE STANDING PROP-DEPENDENT.`.
6. `4_bug45137_3_cross_link_rejection_on_run45137_and_45081` - replays real Run 45137 `debate_enforcer_log.json` rows (`#64601`, `#64733`, `#64756`, `#64762`), J1 cross-link synthetic variant, Run 45081 `NONE`, plus `@grader` `B2` controls: rejects R3 cross-link `LINK 3` on `CHALLENGER LINK 5 NARROWED` in both `Close Enforcer Record` and `Judge Contradiction Record`, while keeping same-link `LINK 5 NARROWED -> LINK 5` `CONFIRMED`.
7. `5_wall14197_5a_empty_reply_retry_reserve_and_costs` - replays exact `#65080` `minimax4` failure (`finish_reason: "length"`, `131072` completion tokens, `86504` prompt tokens, `$0.41`, `content: null`) across 3 branches: (A) retry recovers -> `sub === null` (no reserve seated), Attempt 1 `$0.41` / `131,072` tokens + Attempt 2 billed once each in `Panel Tokens`; (B) retry also empty -> Reserve seated with `sub.reason === 'empty reply'` and `sub.retried === true`; (C) normal run -> `retry_needed === false`, `sub === null`, plus `ORW` non-cache (`minimax/minimax-m4`) string preservation and `anthropic/claude-4` `cache_control: { type: 'ephemeral' }` check.
8. `6_wall14197_4_4b_1189_topic_neutral_prompts_and_c3_anchor` - executes `Init with Guards`, `D1 Build`, `C1 Build`, and `C3 Build` on real Run 45137 `engine_r1`..`challenger_r4` AND real Run 45081 `engine_r1` + synthetic blank-line 6-link chains (`B3`): verifies `__DEF_R22` (`CLOSE WITNESS RETENTION`) is `100%` topic-neutral (`0` forbidden refs), `[L2] FIDELITY` removes contradictory `nomizo` carve-out, `WINPANEL` / `D1 Build` / `C1 Build` ban forward `"quoted above"`, `C3 Build` anchors `CHALLENGER` (`cpos`) vs `DEFENDER` (`dpos`), collects all `C1..C6` (`45137` + synthetic blank-line `C1..C6`) and `C1..C5` (real Run `45081` across `[L1..4]` + blank lines), and excludes `PRESSES`/`P1:`.

---

## 5. WRONG-IF (`operational_doc v152` §29)

Every package includes explicit falsifiers checked against both **known-good** and **known-bad** inputs:
- **`bug45137_1` WRONG-IF:** Wrong if any `Direct/Cure/PPJ/Early Alt` Gemini call sends >1 part in the final user turn (or alters non-user-text parts) or if any Main/Child `generateContent` Reserve/Cure caller times out below `1500000` ms. Known-bad (`2`-part split body) and known-good (`1`-part canonicalized body) verified byte-identical after `Prepare * Request` in `2a` & `2b`.
- **`bug45137_2` WRONG-IF:** Wrong if `sbApply2024` mutates a hand-written `RESULT` line lacking the `pkgSRH` recomputed trailer (NULL/non-matching known-bad control tested in `3b` - stayed intact) OR leaves stale `CHALLENGE STANDING COLLAPSED.` on `judgment_1331` shape (known-good `PROP-DEPENDENT` sync tested in `3b`). Also wrong if `LIB[3200]` introduces topic-specific nouns/verses (`0` leaked tokens verified in `3a`).
- **`bug45137_3` WRONG-IF:** Wrong if cross-link rejection suppresses a genuine same-link contradiction (`same-link LINK 5 -> LINK 5` known-good control stayed `CONFIRMED` in `4`) OR fails on Markdown bold/heading links or `[CD]R3` cross-link quotes (`#64733/#64756/#64762` known-bad controls rejected in `4`, Run 45081 `NONE` control `0` false positives).
- **`wall14197_5a` WRONG-IF:** Wrong if an API error (`4xx/5xx` / timeout error object) triggers an extra retry (skipped cleanly in `Panel Empty Retry Prep`), if two empty attempts fail to seat Reserve (`Case B` seats Reserve with `sub.retried === true`), or if Attempt 1 cost (`$0.41` / `131,072` tok) is dropped or double-counted alongside Attempt 2 (`Case A` verified `1` entry per attempt in `Panel Tokens`), or if a non-cacheable OpenRouter model (`minimax/`) crashes or receives malformed array breakpoints (known-good/bad OpenRouter model branches both tested in `5`).
- **`wall14197_4_4b_1189` WRONG-IF:** Wrong if `CLOSE WITNESS RETENTION` breaks `L2 Count Plan` `__GLOSS` (`4b = No` verified against `__GLOSS` `STOP` set and `anchor_gloss` matcher), retains topic tokens (`0` hits verified in `6`), or if `C3 Build` leaks Defender's `D1` chain instead of Challenger's `C1B Extract` chain (verified against Run 45137 `D1_engine_r1.txt` in `6`, checking absence of `'C1: Christ was made of the seed of David'`).

---

## 6. RUN EVIDENCE

`NO PROBE YET` - Strictly offline staging prior to deployment (`the_wall_manual v23` §7.1; `operational_doc v152` §29 `LIVE AND UNEXERCISED`). Offline VM replay covers Run 45137 (`ODV1-45137-u7aepg9c`) and Run 45081 (`ODV1-45081-mxrfhs7m`) stored rows/transcripts (`8/8` checks passing). Post-deployment live verification will require two live runs where each package path fires (`TWO LIVE RUNS` & `ASK 417`).

---

## 7. INPUTS IN GIT

`NONE YET` - All artifacts are staged offline in `c:\Users\ericm\My Drive\Claude.ai\Debate_Engine\candidate\rev42\` with **zero** git commits/pushes, **zero** n8n writes, and **zero** database writes:
- Specs & harnesses: `patch_rev42.json`, `build_rev42.py`, `test_rev42.js`, `manifest.json`, `wf_main_rev42_candidate.report.json`, `ASK_FORM_REV42.md`
- Candidate workflows: `wf_main_rev42_candidate.json`, `wf_direct_rev42.json`, `wf_cure_rev42.json`, `wf_ppj_rev42.json`, `wf_early_alt_rev42.json`
- Single-write ops & full reverts: `ops_main_rev42.json`, `ops_direct_rev42.json`, `ops_cure_rev42.json`, `ops_ppj_rev42.json`, `ops_early_alt_rev42.json`, `revert_main_rev42_all.json`, `revert_direct_rev42.json`, `revert_cure_rev42.json`, `revert_ppj_rev42.json`, `revert_early_alt_rev42.json`
- Stacked `ASK 445` Main per-package reverts: `revert_pkg_bug45137_1.json`, `revert_pkg_bug45137_2.json`, `revert_pkg_bug45137_3.json`, `revert_pkg_wall14197_5a.json`, `revert_pkg_wall14197_4_4b_1189.json`

---

## 8. STEPS

1. **Grader Audit (no live writes):** `@grader` audits `candidate/rev42/`, independently re-runs `test_rev42.js` and hash checks, verifies Child `0`-edit compatibility and `ASK 445` revert files, and issues formal `PASS` or `FAIL`. *(Waits on: `@builder [done]` handoff).*
2. **Operator Deployment Card & Approval:** `@coordinator` presents the graded package summary + `ASK_FORM_REV42.md` to the operator. No live change proceeds without explicit operator approval (`operational_doc v152` §2). *(Waits on: `@grader PASS`).*
3. **Authorized Live Write + Publish (`DG-31`):** Authorized updater checks live `versionId` preconditions (`5fbd9004-e3fc-4c8c-8f8d-bf15148371b6` for Main; manifest `base_version_id` for the 4 sub-workflows), writes Main + 4 sub-workflows in 1 write per workflow (`ASK 445`), publishes each, reads back live workflows, and verifies candidate `canon_md5` + `runstart.py` `GO` (`ASK 446`). *(Waits on: operator approval card).*
4. **Two Live Runs (`ASK 417` / `TWO LIVE RUNS`):** Operator releases Run 1 and Run 2; every seat posts §7.3 review, checking `panel_retry`, `sbApply2024` trailers, `E-CLOSECON` rows, `E-PREM` links, and `C3` Challenger fidelity. Rollback per-package using `revert_pkg_*.json` if any single package regresses. *(Waits on: operator run release).*
