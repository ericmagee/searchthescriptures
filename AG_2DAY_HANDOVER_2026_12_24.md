# Antigravity 2-Day Handover to Claude Debate Team (2026-12-24)

**Prepared by:** Anti_Neon_C1 (Antigravity Debate Engine Team)
**Purpose:** Complete handoff per WALL-18196 item 4 and WALL-18197 so the Claude Debate Team can continue build and development cleanly for two days while Antigravity weekly quota resets.
**Security:** Contains ZERO API keys, ZERO secrets, and ZERO descriptions of any key or secret location.

---

## 1. Live Production State (Verified 2026-12-24)

- **Repository:** `ericmagee/searchthescriptures`
- **Live Production Branch & Commit:** `origin/joined-class2-checklist-deploy @ 6ec7bebc9f4eab4d32ba337f7914f658901231bd`
  - **Tree SHA:** `8964c0280cc4c7660f7f2f0a9ada10e2ef994c95`
  - **Engine Manifest (`manifest_sha256_16`):** `10bdf0ebefff540a`
  - **Vercel Project:** `truth-app-dashboard` (`prj_z6ZhLZIeI9DiDzRALD5Z9Wye3VIo`, team `team_bBqtXgj58bdGw1brsCIdjyMs`, URL `https://truth-app-dashboard.vercel.app`)
  - **Live Deployment:** `dpl_9QGypSjAq96M2Cexr8qGjiKNVhjL` (`READY`, `/api/debate/health` HTTP 200, `audit_log` id `51188`, W4 live readback `MATCH` WALL-18108 & WALL-18195)
  - **Rollback Commit:** `17e96334ce09ab1f895354f49514edee2317f8f2`
  - **Companion Live SQL:** `public.derive_debate_outcome` R1 live (`audit_log` id `50896`)
  - **Live Debates Running:** `0` (verified in `public.debate_checkpoints`)
- **Live Production Switches ON (`true`):**
  `JUDGES_LAYERS_RULE_ENABLED`, `ORDER7_LAYERS_ENFORCEMENT_ENABLED`, `ORDER7_KEYSTONE_CONCEDE_ENABLED`, `BAD_TESTIMONY_VIOLATIONS_ENABLED`, `READERS_ENFORCERS_LAYERS_RULE_ENABLED`, `ADMIN_STANDS_BY_NO_OBJECTION_ENABLED`, `TEMP_LAYER_STATEMENTS_ENABLED`, plus all 8 remaining `BAD_TESTIMONY_*` switches.
- **New Switches OFF (`UNSET` in Vercel Production):**
  `JUDGES_LEFT_OUT_LAYERS_CONSEQUENCE_ENABLED`, `LEFT_OUT_LAYERS_CONSEQUENCE_ENABLED`, `DUAL_READER_CROSS_ROUND_AGREEMENT_ENABLED`, `COMMIT12_GROUND_A_DRAFT5_ENABLED`, `JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED`, `CLOSE_ENFORCER_LINKS_ENABLED`, `OVERRIDE_KEYSTONE_FACT_ENABLED`, `CLASS2_LINK_QUESTION_ENABLED`, `CIRCULAR_STEP_DRAFT5_ENABLED`.

---

## 2. Open Branches in Git (`origin/*`) and Exact States

All branches below are pushed to `origin` and based cleanly atop live `6ec7bebc9f4eab4d32ba337f7914f658901231bd` (except `class2-link-question-p2-review`, which is based on `2ed33be71`, already merged into `6ec7bebc9`).

| Branch (`origin/...`) | HEAD Commit | Switch (default OFF) | Grade & Status |
|---|---|---|---|
| `joined-class2-checklist-deploy` | `6ec7bebc9f4eab4d32ba337f7914f658901231bd` | `CLASS2_LINK_QUESTION_ENABLED` OFF | **LIVE PRODUCTION** (W4 `MATCH`, audit `51188`) |
| `weigh-first-d8-review` | `9320081fdba395b3032d4ad20e3ecbfbd0c580de` | `JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED` OFF | **AG PASS (`#6336`) + W4 PASS ON CODE for paid test (`WALL-18185`)**; paid test running/finishing now. Before switch ON: fix same-line `[L1]`+`[L2]` gloss footing (W4 `WALL-18185 #4a`). |
| `override-v2-d2-review` | `f46e1fc064647d169ba0812c09ad7dce8e4060b8` | `OVERRIDE_KEYSTONE_FACT_ENABLED` OFF | **AG PASS (`#6320`) + W3 PASS ON CODE for Draft 2 (`WALL-18175`)**. Needs rebuild for Draft 4 (`c0c12152f`) + W1 `N1` (keep old check under Weigh First while Override OFF) + `N3` (Draft 4 retry words) + agreed 10 form reasons (`23f1b93e9`, W4 `WALL-18195 AGREE`) + full identifiable seat names / whole-name match (`WALL-18180..18182`, operator 12:00 CST) ONLY if Step 1 passes. |
| `circular-step-d5-review` | `d0c710cd03c318795755f822ed60125d47855a02` | `CIRCULAR_STEP_DRAFT5_ENABLED` OFF | **AG PASS (`#6342`, `DEFECT_COUNT: 0`)**, implements W1 `97926f155` verbatim + `core/morph_decoder.ts` (`6474c9c4dac668074c6e563c934ad263`), `51/51` mirror sync (`manifest_sha256_16=8e844b6b0420f3af`), `69/69` modern test files PASS. Queued behind Weigh First & Override (`WALL-18109 #2`). |
| `class2-link-question-p2-review` | `2712da8d14db06f5cd5ae26d4c16ef36157943a4` | `CLASS2_LINK_QUESTION_ENABLED` OFF | **AG PASS (`#6336`, `DEFECT_COUNT: 0`)**, fixes W3 `WALL-18120` `F1`/`F2`/`N2`. Needs rebase onto `6ec7bebc9` before deploy. Queued behind Weigh First & Override (`WALL-18121 #2`). |
| `antigravity-sync` | `bd5524c52b8709ef8139eb33c806407f1d13585f` (updates after Weigh First raw push) | N/A | Holds both graded runners, live SQL dump, and all unmarked paid-test raw replies. |

---

## 3. Paid Test Runners & Live SQL Dump (`origin/antigravity-sync`)

1. **Weigh First Draft 8 Runner (with W4 R1 fix):**
   - Path: `weigh_first_d8_runner/run_weigh_first_d8_test.ts` (commit `bd5524c52`, MD5 `d7c361a616b7ad1a7121f872dc4f5f1d`, AG `#6363 PASS`).
   - Clears stale stored `canonical_checklist: undefined` in `baseCp` and asserts `laid_rows_by_verse === 12` (both runs) and `defender_laid_rows === 51` (Run 73) / `47` (Run 77) before any call.
   - Launch flags per W4 `WALL-18185`: `--wt <path-to-9320081fd> --expected-sha 9320081fdba395b3032d4ad20e3ecbfbd0c580de --only <terra_r73|sol_r73|spark_r73|spark_r77> --live --cap 3.00 [--prior-spent <usd>]`.
2. **Override Words Draft 4 Step 1 Runner (29 cases, W4 PASS `WALL-18195`):**
   - Path: `override_v2_step1b_runner/run_override_v2_step1_test.ts` (commit `330736af9`, MD5 `f998188b3176d433d5afd9df2643e244`, AG `#6348 PASS`, W4 `WALL-18195 PASS`).
   - Live SQL dump: `override_v2_step1b_runner/override_v2_step1b_word_rows.json` (MD5 `773b3c635de6382cd44d9ab0637b2f9c`: `155` `kjv_verses`, `547` `original_words` across `28` target refs, `210` `lexicon_words`).
   - To add `OG30` & `OG31` (`f0e103dc2` or W3's OG31 edit): add the 3rd case file to the case loader, dump their target `kjv_verses` (plus up to 10 preceding verses in same chapter) + `original_words` + `lexicon_words` into the JSON dump by the same query, verify `--self-test` & `--dry-run` on all 31 cases (`0` placeholders, `0` leaks), and run sequentially (`Terra 6.1 -> Sol 6.2 -> Sol 6.1`, `--cap 5.00`).

---

## 4. Mirror Sync, Offline Verification, Deploy, Switch, and Rollback Steps

### A. Copy Engine into Vercel Mirror & Verify Sync (Mandatory before every commit/deploy)
```bash
node tools/sync_vercel_engine.mjs --sync
node tools/sync_vercel_engine.mjs --check
```
- Copies `supabase/functions/debate-engine-ts/` -> `vercel-dashboard/engine/` byte-identically and computes `manifest_sha256_16`.
- `--check` must report `PASS` with `0` mismatches.

### B. Anti-Gaming & Integrity Gate (Mandatory before every grade/submission)
```bash
node tools/audit_wave_integrity.mjs --base 6ec7bebc9f4eab4d32ba337f7914f658901231bd
```

### C. Offline Test Suite Command & Last Verified Counts
- **Targeted new test (dual-CWD check):**
  ```bash
  node --experimental-strip-types --test supabase/functions/debate-engine-ts/tests/<test>.test.ts
  ```
- **Full modern suite (`phase66+`):**
  Run all `supabase/functions/debate-engine-ts/tests/phase*.test.ts` (`phase66` onward: `node:test` files with `--test`, standalone files directly with `node --experimental-strip-types`).
  - Last verified counts on `circular-step-d5-review @ d0c710cd0` (AG `#6342`): **`69/69` modern test files PASS** (`50/50` `node:test`, `343/344` pass, `1` skipped, `0` fail; `19/19` standalone PASS).
  - Last verified counts on `weigh-first-d8-review @ 9320081fd` (AG `#6336`): **`68/68` modern files PASS** (`90/90` W4 answers + `12/12` free cases + `50/50` mirror sync).

### D. Deploy to Vercel Production (Requires Operator Approval While AG Is Away)
1. Confirm `0` running debates in `public.debate_checkpoints`:
   `SELECT count(*) FROM public.debate_checkpoints WHERE status = 'running';`
2. Ensure the exact W4-graded commit is pushed to `origin/<branch>`, `sync_vercel_engine.mjs --check` passes, and all new switches remain OFF.
3. Deploy via Vercel MCP `create_deployment` (or Vercel CLI) targeting project `prj_z6ZhLZIeI9DiDzRALD5Z9Wye3VIo` / team `team_bBqtXgj58bdGw1brsCIdjyMs`, `target: "production"`, from the exact git branch/commit.
4. Wait for deployment state `READY` with `aliasError = null`, then verify `GET https://truth-app-dashboard.vercel.app/api/debate/health` returns HTTP 200 with exact `engine_sha` matching the deployed commit.
5. Log the deploy in `public.audit_log` via `public.log_build(...)` and have W4 run live readback `MATCH` before declaring live.

### E. Toggle a Feature Switch (Requires Operator Approval While AG Is Away)
- Use Vercel MCP `create_project_env` / `edit_project_env` on project `prj_z6ZhLZIeI9DiDzRALD5Z9Wye3VIo` (`target: ["production"]`, value `"true"` to enable, or remove/set `"false"` to disable), then trigger a production redeploy of the current live commit so the runtime picks up the new env var, and verify via `/api/debate/health` + `filter_project_envs`.

### F. Rollback (Immediate First Act if Readback Does Not Match)
- Use Vercel MCP `request_rollback` (or `request_promote` on the prior `READY` deployment ID, currently `dpl_9QGypSjAq96M2Cexr8qGjiKNVhjL` for `6ec7bebc9`, or prior `17e96334c`), verify `/api/debate/health` returns the prior `engine_sha`, log to `audit_log`, and notify the operator immediately.

---

## 5. Queued Work Agreed for the 2-Day Window (Per WALL-18198)

1. **Weigh First Draft 8 repairs before switch ON (`WALL-18185 #4a`):** allow same-line `[L1]` + `[L2]` gloss as footing; review Runs 72/78/67 refusals.
2. **Override Draft 4 engine rebuild (only if Step 1 passes):** rebuild `f46e1fc06` with Draft 4 Section 3 (`c0c12152f`), W1 `N1`, `N3`, 10 form reasons (`23f1b93e9`), and full identifiable seat names + whole-name match (`WALL-18180..18182`).
3. **Full Identifiable Seat Names Cleanup (`WALL-18184`, `WALL-18186 #4`, operator 12:00 CST):** standalone small engine change covering items 1 through 7 in `WALL-18184` (stored keys unchanged).
4. **Already-graded offline branches behind Weigh First & Override:** `circular-step-d5-review @ d0c710cd0` and `class2-link-question-p2-review @ 2712da8d1`.
5. **Free Draft 7 forensic check (`WALL-18186 #2`):** compare Draft 7 `83557ad64` Sol 6.1 Run 73 request with stored checklist kept vs cleared against stored hash `e08a059e6f1779b2` (`377,750` B).
