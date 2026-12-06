# Offline Revision 49 Candidate Package (`candidate/rev49_fixes/`)

**Status:** Strictly offline local staging package stacked on:
- Main Revision 48.1: `live_snapshots/wf_main_rev48_1_readback.json` (`moMxiV4Irg1uRBZN`, `versionId 7056bdb0-1ad6-422b-b934-09745ce28ef5`, `508` nodes, `3,953` LIB lines, `lib_sha16 742433acd88451fc`).
- Direct LLM Call Revision 42: `live_snapshots/wf_direct_rev42_readback.json` (`4mskYC013vUJARaE`, `versionId cd797882-68ff-4e76-8a56-c6e300bb6724`, `16` nodes).
- Child `Alternate Pass Call` Revision 27: `live_snapshots/wf_child_rev27_readback.json` (`MqQHRl7mQQ0z8QdT`, `versionId 5e17ecd9-bd4a-4c98-9ad0-dc33eeaac6b8`) -- `0` child edits required (verified `V4b`/`V5` against candidate main `Shared Library`).

**Non-Authorization Notice (`the_wall_manual v24 section 7.1`):** Strictly offline staging only. Zero live n8n edits/publishes, zero Supabase writes, zero corpus/manual writes, zero git commits/pushes, zero live runs.

## Scope (7 Packages: `REV49-1` through `REV49-7`)

1. **`REV49-1` (`NEW-45763-1` Stale `K-C` `70474` Cure + `gcp2024` Clearance):**
   - `Shared Library` `LIB[1251]` (`cureVerdicts` `K-C`/`K-S2` branch): require `CORRECTED RESULT:` only when a restated `LINK BROKEN` line changes grade into `LINK BROKEN` (or flips sides `DEFENDER` <-> `CHALLENGER`), NOT when the flagged line was already graded the same `<SIDE> LINK BROKEN` and the judge restated it with valid two-layer footing and no absence wording.
   - `Shared Library` `LIB[1708]` (`gcp2024` / `pkgGCP`): narrow `!/^ NOT COUNTED/` to `!/^ NOT COUNTED(?! \(K-C UNCURED\))/` so `gcp2024` sees pre-send-back `K-C UNCURED` audit lines (whose `cureReport` emits `; NOT COUNTED (K-C UNCURED)` despite `K-C` being `LIVE` and incrementing `drv_uncured`), clears stale `drv_uncured` when an applied send-back replaces the flagged line and clears `K-C`, and emits `[AUDIT v52: CURE COUNT OFF (pkgGCP) ...]` cleanly matching `rmrOf`.
   - Atomic revert: `revert_pkg1_kc.json`.

2. **`REV49-2` (`NEW-45763-2` Transient HTTP 503 Retry + Fail-Closed Send-Back Transport Error):**
   - `Direct LLM Call` (`wf_direct_rev49_fixes.json`): enable top-level `retryOnFail: true`, `maxTries: 3`, `waitBetweenTries: 5000` across all `9` `Direct Call *` HTTP Request nodes while preserving `onError: "continueRegularOutput"`, all credentials, URLs, timeouts, Code nodes, and connections (`16` nodes unchanged).
   - `Shared Library` `LIB[2642]`, `LIB[2784]`, `LIB[2788]`, `LIB[2815]`, `LIB[2844]` (`Send Back Record`, `Alt Send Back Record`, `R2 Alt Send Back Record`) + `LIB[2476]` (`Alternate Merge 1`, `R2 Alternate Merge`): when a send-back call returns a transport/provider error (`err` truthy) on a seat with `>= 1` enforced send-back item, increment `p.drv_uncured += 1`, append `[AUDIT v41: SEND-BACK TRANSPORT FAILURE -- SEAT: <seat>; ITEMS: TRANSPORT_FAILURE (...); counted in drv_uncured. REVIEW THIS ROW.]` (verified `rmrOf` `match: true`), populate `sendback.transport_failed_counted`, and surface it in `Alternate Merge 1` so the broken alternate is unseated (`RESULT: NOT SEATED`) and Round 2 replacement triggers cleanly. Record-only/trial-only seats remain unaffected.
   - Atomic reverts: `revert_pkg2_transport.json` (main) + `revert_direct_rev49.json` (direct).

3. **`REV49-3` (`NEW-45763-3` `L2C` `CR4` Unbound `[L2]` Tags `84 -> 0`):**
   - `Shared Library` `LIB[124]` + `LIB[3573]` (`blockAt` `H` regex across all `32` MAP consumers + `L2C Citation Scan`): recognize bare `ANSWER: <verse> -- D<n> --` headings (`\*{0,2}[ \t]*ANSWER[ \t]*(?::|--)[^\n]*`, using `[ \t]*` rather than `\s*` so blank lines never shift the match start onto `\n`) without false-splitting bare `MEANS:` lines, and properly separating verse-less `ANSWER:` blocks to prevent cross-block bleed.
   - `Shared Library` `LIB[126]` + `LIB[3574]` (`linkHead`): make `**`/`#` prefix optional on `ANSWER` headings so bare `ANSWER:` sections stay intact instead of falling into `\n\n` single-paragraph slicing.
   - `Shared Library` `LIB[158]` + `LIB[3567]` (`__run336` across both the `26` judgment-pipeline consumers and the `4` `L2C Build`/`L2C Extract`/`L2C Citation Scan`/`L2C Count Plan` consumers): walk backwards across sibling blank-line-separated `[L2]`-only paragraphs before collecting the preceding `[L1]` run, stopping immediately on `[L4]`/headings/prose.
   - `D4 Build` `L270`: remind the Oracle close to include the verse reference on each `[L2]` line.
   - Atomic revert: `revert_pkg3_l2c.json`.

4. **`REV49-4` (`BUG-45685-2` Same-Verdict `E-ANS DISAGREE` Suppression):**
   - `Shared Library` `LIB[3419]` (`Judge Enforcer Record`, `Alt Judge Enforcer Record`, `R2 Alt Judge Enforcer Record`): suppress `E-ANS` rows where `ENFORCER DISAGREE (right: MEETS|MISSES):` matches the judge's already-written grade on `r.flagged_line` (`MEETS` vs `MEETS`, or `MISSES`/`FAILS` vs `MISSES`), rewriting the prefix to `ENFORCER HELD (same-verdict E-ANS, not sent: judge already graded <grade>)` (the same `pkgEAW` suppression mechanism). Preserves `100%` of genuine verdict disagreements (`7/7` in Run `45763`) while suppressing `117/117` same-verdict noise rows and dropping `grok`'s send-back cap overflow from `23` `NOT SENT` to `0`.
   - Atomic revert: `revert_pkg4_eans.json`.

5. **`REV49-5` (`REV47-4B` Follow-Up + `S-H` + `Heb 7:14` + `CR4` `Matt 1:23` Oracle Prompt Hardening):**
   - `Init with Guards` `L32` (`GUARDHOLD`, Oracle-only; zero changes to Challenger `csys`):
     - Require pressing served mandatory challenges from Held Conclusions (including `Hebrews 7:14` paired with `Numbers 1:2, 18`) in Round 2/3 `UNSUPPORTED-L4 PREMISES` with verbatim `STEP:` quotes (no inserted negations causing Commitment 6 `VOID` rulings).
     - Reinforce quoting `Matthew 1:20` whole with `"Joseph, thou son of David"` in every round (`CR1..CR4`) so `S-H` stays `0`.
     - Require keeping `almah (H5959)` vs `bethulah (H1330)` + `Genesis 24:16, 43, 60` + `Isaiah 7:16` + `Isaiah 8:3-4` inline inside `CR4` `ANSWER: Matthew 1:23` as well as `ANSWER: Isaiah 7:14`.
     - Strengthen `synerchomai (G4905)` discipline across all rounds (`CR1..CR4`): never paste Strong's parenthetical `"(specially), cohabit (conjugally)"` unrefused and never silently clip it with `"..."`; state the KJV renderings, explicitly refuse Strong's parenthetical sense (`0` of `32` KJV rows), and anchor with `Acts 11:12`, `Acts 21:22`, `1 Corinthians 11:34`, and `1 Corinthians 14:26`.
   - Atomic revert: `revert_pkg5_oracle_prompt.json`.

6. **`REV49-6` (`Panel Build` `ASK 517` Alignment + `pkgRCD` Compound Heading Sync):**
   - `Build Independent Verdict` `L389` + `Panel Build` `L428` & `L441` (both `rep()` anchor and replacement updated together so `CONTESTED EXCLUSIVITY` injection stays intact): replace the stale sentence `"A side with any link graded BROKEN here cannot be SELF-SUPPORTED."` with the `ASK 517` / `engine_manual section 8` rule (standing follows count `c` alone; broken links govern `BROKEN`/`RESULT`).
   - `Shared Library` `LIB[1477]` (`pkgRCD` `6.4e-1b` Defender keystone sync): narrow both `/LINK BROKEN$/` guards to `/^DEFENDER LINK BROKEN$/i` so a compound card like `RULING -- D6 vs C6 and KEYSTONE D6 -- DEFENDER LINK BROKEN` syncs cleanly to `STANDS` (and triggers `6.4e-6` `APPLIED:` sync) when `KEYSTONE D6` flips `BROKEN -> STANDS` and `D6 vs C6` flips `DEFENDER LINK BROKEN -> CHALLENGER LINK BROKEN`.
   - Atomic revert: `revert_pkg6_ask517_rcd.json`.

7. **`REV49-7` (`BUG-45685-4` `Google 4 Argon` Direct-Gemini Prompt Cache Audit):**
   - Empirically audited across Run `45685` (`118k -> 152k -> 163k`, all `cr=0`), Run `45763` (`113k -> 138k`, all `cr=0`), `Prepare Direct Request` (`L204-221`), and `Alternate Build` / `Alternate Cure Build` / `Alt Send Back Build` / `Alt Gate Build`.
   - Prefix bytes (`systemInstruction` + `contents[0..k]`) are already byte-identical across multi-turn calls; `gemini-4-argon` does not hit Gemini implicit caching here. Explicit Gemini `POST /v1beta/cachedContents` would require adding 3-4 new nodes to `Direct LLM Call` (HTTP Request node bound to `httpHeaderAuth` `Gemini API Key` `81PQ7Yd7S5c2ezLr`, cross-execution cache store across stateless sub-workflow calls, `systemInstruction`/prefix slicing on cache hit, and fail-open error fallback).
   - Per `#1605` contingency guidance, `Direct LLM Call` remains cleanly at `16` nodes with zero topology/connection changes in Revision 49; explicit `cachedContents` is flagged cleanly for a dedicated future topology PR if approved.

## Build & Verify Commands

```bash
python candidate/rev49_fixes/build_rev49_fixes.py
node candidate/rev49_fixes/verify_rev49_fixes.js
```
