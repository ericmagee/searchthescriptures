# Phase 3 Specification: Live Judge 4-Layer Enforcement (`K-LYR`), Symmetric Enforcer Non-Exclusion (`E-COL` / `E-HOLD` / `E-RES`), and `IMPOSED` Counter-Witness Gate

- **Target Live Workflows:**
  - Main workflow `TRUTH - ORACLE_DEBATE_V1 (BB-4607)` (`moMxiV4Irg1uRBZN`, `live_snapshots/wf_main_pkgB_readback.json`, `Shared Library` unpacked array = `3,946` entries, 0-based `LIB[0..3945]` / 1-based `L1..L3946`).
  - Child workflow `R2 Alternate Pass` (`MqQHRl7mQQ0z8QdT`, `live_snapshots/wf_child_pkgB_readback.json`).
- **Scope & Grounding:** Read-only forensic specification derived strictly from `live_snapshots/`, `inputs/operational_doc_v148.md`, `inputs/compaction_drift_guards.json`, and stacked accounting against `candidate/audit_43236_phase3_enforcer.md` (`Fix 4A`). Zero edits made to live workflows, Supabase tables, `inputs/`, or `tools/`.
- **Rulings 382 & 383 Compliance:** `0` drift-guard rules, `0` corpus rows, and `0` one-sided doctrinal phrases appear in any judge or enforcer rule text. Every rule applies symmetrically to Defender and Challenger alike (`[L1]`+`[L2]`+`[L3]`+`[L4]`).
- **Indexing Convention:** `LIB[idx]` denotes the 0-based index in the unpacked `Shared Library` `/*LIB*/[...]` JSON array (`L{idx+1}` in 1-based line numbering). Standalone non-`/*MAP*/` nodes (`Panel Build`, `Reserve Build`, `Enforcer Build`, `Alternate Merge`) use 1-based line numbers (`L<n>`).

---

## Summary of Findings & Targets

| Workstream Item | Current Live Gap | Exact Targets (`main` + `child`) | Repack / Deployment |
|---|---|---|---|
| **1. Promote `K-LYR` (`ASK 363`) from `TRIAL / RECORD-ONLY` to Live Enforced on Adverse Judge Claims** | `lyr2024` (`K-LYR`, `LIB[1921]`, `LIB[1932]`, `Alternate Merge` `L57-L63`) runs only post-gate as `[AUDIT v59: ... TRIAL ... record-only, not counted in drv_uncured]`, checks only `RESULT` and `KEYSTONE` (excluding `[L2]`, collision breaks, `FORCED`, `MISSES`/`FAILS`, `UNEXHIBITED`), and performs no cure/send-back check. Meanwhile `LAY.scan` (`LIB[3497]`) checks only `STANDS-L1` live + `[L1]` on `RESULT`/`KEYSTONE`, and `ECL.check` (`LIB[1847..1876]`) skips `MISSES`/`FAILS`/`UNEXHIBITED`/`RESULT`/`KEYSTONE` and omits `[L3]`. No node named `Alt Cure Check` or `R2 Alt Cure Check` exists (`Alternate Merge Seat` and `R2 Alternate Merge Seat` handle `K-*` cure checks without `K-LYR`). | `Shared Library` `LIB[3497]` (`LAY`), `LIB[2912]` / `LIB[2956]` (`Send Back Build` + clones), `LIB[2796]` (`Send Back Record` + clones), `LIB[1921]` / `LIB[1932]` (`Gate Record` + clones), remove duplicate `lyr2024` block in `Alternate Merge` `L57-L63` (main), plus `Commitment 13` in `Panel Build` `L446` / `Reserve Build` `L32` / `Enforcer Build` `L3` / `LIB[3270]` / `LIB[2962]`. | `node tools/repack_lib.js` updates `/*MAP*/` stubs; manually patch `Alternate Merge`, `Panel Build`, `Reserve Build`, `Enforcer Build`. |
| **2. Symmetric Enforcer Non-Exclusion / Bare-Assertion Rule (`E-COL` / `E-HOLD` / `E-RES`)** | `RULE E-COL` (`LIB[3194]`), `RULE E-HOLD` (`LIB[3196]`), and `RULE E-RES` (`LIB[3201]`) do not explicitly bar bare assertions of impossibility from training convention (e.g., `"cannot be reassigned"`, `"cannot mean"`, `"never denotes"`, bare silence claims) lacking proved textual exclusion across `[L1]`+`[L2]`+`[L3]`+`[L4]`. | `Shared Library` `LIB[3194]` (`RULE E-COL`), `LIB[3196]` (`RULE E-HOLD`), `LIB[3201]` (`RULE E-RES`), `LIB[3206]` (`ESR_BASE`), plus `Commitment 13` in `LIB[3270]`, `LIB[2962]`, `Panel Build` `L446`, `Reserve Build` `L32`, `Enforcer Build` `L3`. | `repack_lib.js` -> `Judge Enforcer Build`, `Alt Judge Enforcer Build`, child `R2 Alt Judge Enforcer Build`; `ESR_BASE` `+1,259` chars (`9292 -> 10551` standalone, `9599 -> 10858` stacked on `Fix 4A`). |
| **3. Counter-Witness Gate on `IMPOSED` Dismissals** | `IMP.LINE` (`LIB[2578]`), `IMP.items` (`LIB[2588-2591]`), and `IMP.cure` (`LIB[2601]`) accept `IMPOSED: ... -- NO ROW SETS IT` unconditionally (`if(l.no)return R(true,...)`), letting a judge strip weight from canonical/factual claims without quoting a KJV `[L1]` counter-verse + supporting layer(s) or explicitly stating `COUNTER-WITNESS: NONE PRODUCED`. | `Shared Library` `LIB[2578]`, `LIB[2580]`, `LIB[2588-2591]`, `LIB[2601]` (`IMP`), `LIB[2910-2911]` (`Alt` / `R2 Alt Send Back Build`), `MAP['Send Back Build'].p[151..152]` (primary panel `Send Back Build`), `LIB[2947]` (`__impR`), plus `Commitment 14` in `LIB[3270]`, `LIB[2962]`, `Panel Build` `L446`, `Reserve Build` `L32`, `Enforcer Build` `L3`. | `repack_lib.js` -> `Send Back Build/Record` (+ `Alt` / `R2 Alt` clones) & 11 `POSTURE` `MIDX` nodes; `IMP B`/`O423` extractors remain backward-compatible. |

---

## Item 1: Promoting Judge 4-Layer Enforcement (`K-LYR`, `ASK 363`) to Live Enforced on Adverse Judge Claims

### 1.1 Exact Current Execution & Node Inventory

1. **Where `K-LYR` (`lyr2024`, `ASK 363`) currently runs:**
   - **`Shared Library` `LIB[1921]`** (`gate_skip` branch) and **`LIB[1932]`** (post-apply gate branch), rebuilt via `/*MAP*/` into:
     - Main (`moMxiV4Irg1uRBZN`): **`Gate Record`**, **`Alt Gate Record`**
     - Child (`MqQHRl7mQQ0z8QdT`): **`R2 Alt Gate Record`**
   - **Main `Alternate Merge` `L57-L63`** (standalone duplicate copy outside `/*MAP*/`; currently strips `[AUDIT v59:` lines and re-runs `lyr2024(B)` against raw unpatched `p.verdict_raw` post-merge, and lacks `sbApply2024`).
   - **Cure Check nodes (`Panel Cure Check`, `Cure Check`, `Alternate Merge Seat`, `R2 Alternate Merge Seat`):** Verified in `live_snapshots/` that **none** of these four nodes currently invoke `lyr2024` or `K-LYR` (nor do nodes named `Alt Cure Check` / `R2 Alt Cure Check` exist; their actual workflow names are `Alternate Merge Seat` in main and `R2 Alternate Merge Seat` in child `MqQHRl7mQQ0z8QdT`).
2. **What `lyr2024` currently checks (and misses):**
   - `const RES=/^[\s>-]*RESULT\s*:\s*(?!CURED\b|UNCURED\b)/i, KEY=/^[\s>-]*KEYSTONE\s*:\s*(D\d+)\b/i` -- checks **only** `RESULT` and `KEYSTONE` (excluding `WITHDRAWN` and `DERIVED`).
   - Checks only `(a)` `[L1]` with ref, `(b)` `[L3]` ref different from `[L1]`, `(c)` `[L4]` step on a line carrying both `[L1]` and `[L3]`, and `(d)` `[L3]` ref present in `GROUND` of named `D<i> vs C<j>` lines.
   - **Does NOT check:** `[L2]`, collision breaks (`DEFENDER LINK BROKEN`, `CHALLENGER LINK BROKEN`), `FORCED`, `ANSWER CHECK ... -- MISSES | FAILS`, or `CONCEDED LINKS` / `CHALLENGER CONCEDED LINKS` (`UNEXHIBITED`).
   - **Does NOT enforce or enter the cure loop:** Runs *after* `Gate Record` as `[AUDIT v59: LAYERS READ TOGETHER (K-LYR, ASK 363, TRIAL) -- SEAT: ...; record-only, not counted in drv_uncured; it removes no seat and moves no grade]`.
3. **Why primary live enforcement belongs in `LAY` (`pkgLAY`, `LIB[3497]`) + `Send Back Build` (`LIB[2912]`, `LIB[2956]`) + `Send Back Record` (`LIB[2796]`, `LIB[2822]`), with `Gate Record` as the single authoritative post-apply `lyr2024` check:**
   - All 6 Send-Back nodes (`Send Back Build`, `Alt Send Back Build`, `R2 Alt Send Back Build`, `Send Back Record`, `Alt Send Back Record`, `R2 Alt Send Back Record`) already share `L2C` (`LIB[92..]`), `ECL` (`LIB[1847..1876]`, `ECL.ctxLive()` at `LIB[2630]`), `UND` (`LIB[1888..1918]`), and `LAY` (`LIB[3497]`), loop over **every** seat in `PCC.bodies`, increment `p.drv_uncured` via `LAYF` (`LIB[2822]`), and pass `PASS.sb_items` to `Gate Build`/`Gate Record` (`sbApply2024`).
   - **Critical `sbApply2024` interaction:** `Send Back Record` does *not* rewrite `p.verdict_raw` in place; it logs `[AUDIT v27: SEND-BACK ANSWER ... CHANGE TO: ...]` and leaves `sbApply2024` (`LIB[1403]`, unpacked in `Gate Record`, `Alt Gate Record`, and child `R2 Alt Gate Record`) to construct the corrected text `T1` in memory. Standalone `Alternate Merge` (`L57-L63`) does **not** contain `sbApply2024`: stripping `[AUDIT v59:` and re-running `lyr2024` against raw unpatched `verdict_raw` there would falsely penalize seats that cured in Send-Back or Gate (which have no `[AUDIT v58: LAYERS UNCURED` marker while raw text still holds the unpatched line). Therefore `Gate Record` / `Alt Gate Record` / `R2 Alt Gate Record` (`T_eff`) must be the single authoritative `K-LYR` evaluator, and the duplicate block in `Alternate Merge` `L57-L63` must be removed.

### 1.2 Minimal Patch Specification for Item 1

#### Part 1A: Extend `LAY` (`Shared Library` `LIB[3497]`) to Enforce `[L1]+[L2]+[L3]+[L4]` on All Adverse Judge Claims

**Affected `/*MAP*/` Nodes (6 total):**
- Main: `Send Back Build`, `Send Back Record`, `Alt Send Back Build`, `Alt Send Back Record`
- Child (`MqQHRl7mQQ0z8QdT`): `R2 Alt Send Back Build`, `R2 Alt Send Back Record`

**Design of `LAY` (`LIB[3497]`):**
1. **Header comment (`LIB[3497]` line 1):** Update `/* pkgLAY ... */` to reflect live 4-layer enforcement (`ADVERSE-COL`, `ADVERSE-AC`, `ADVERSE-PREM`, `RESULT`, `KEYSTONE`: `[L1]+[L2]+[L3]+[L4]`).
2. **Helper `lyr4Check(l, ctx, isResultOrKey)` inside `LAY` (`LIB[3497]`):**
   - `[L1]`: `ECL.check('FORCED: X -- GROUND: '+l, ctx).l1` must be `'COUNTED'` or `'UNVERIFIABLE'` (`l1(l, ctx).ok`).
   - `[L2]`: Check `L2C.tags([['JUDGE','J',l]])` -- require at least one `[L2]` word tag in `l` (`tg.length > 0`) AND `L2C.check(tg, ctx.ow||[], ctx.lex||[]).every(t => t.status !== 'NOT COUNTED')`. (If `ctx.ow`/`ctx.lex` are empty, require non-empty word+Strong's/gloss under `[L2]`, i.e., `/\[L2\]\s*[^\n|]{3,}/i.test(l)` with `tg.length > 0` so unverified runs do not false-fail.)
   - `[L3]`: Require at least one `[L3]` cross-reference tag with a verse reference distinct from the `[L1]` verse reference(s) (`const a1 = tags(l,1); const c3 = tags(l,3).filter(r => !a1.includes(r)); c3.length > 0`), plus quote text (`["“][^"”\n]{4,}["”]`) beside the `[L3]` ref; and for `RESULT`/`KEYSTONE`, verify every `c3` ref appears in `GROUND` of the named `D<i> vs C<j>` collision lines (`G[k]`, ported cleanly from `lyr2024` with whole-ref boundary guard `(?![0-9]|:\d)`).
   - `[L4]`: Require `-- DECIDES [L4]:` or `[L4]` with substantive inference text (`-- DECIDES \[L4\]\s*:|\[L4\]\s*[^\[\n]{8,}`).
3. **Adverse lines checked in `LAY.scan(text, R, ctx)` (`LIB[3497]`):**
   - **Existing `RESULT` (excluding `DERIVED`) & `KEYSTONE` (excluding `WITHDRAWN`/`DERIVED`):** Upgrade missing check from `l1`-only to `lyr4Check(l, ctx, true)` -> emits `{kind: k?'KEYSTONE':'RESULT', trial: false, label: ..., line: l, why: ...}` listing exact missing layers among `[L1]`, `[L2]`, `[L3]`, `[L4]` (plus collision `GROUND` `[L3]` mismatch if any). Note: if `KEYSTONE` is `STANDS` and `RESULT` is `UNDERDETERMINED` or `DEFENDER WINS` without adverse break, check `KEYSTONE` / `RESULT` per existing `LAY` rule (`[L1]` + collision label) while enforcing all 4 layers `[L1]+[L2]+[L3]+[L4]` whenever `RESULT` is adverse (`CHALLENGER WINS` / `DEFENDER WINS` / `BROKEN` / `PARTIAL`) or `KEYSTONE` is `BROKEN`! (Wait: to avoid breaking `HELD` / `STANDS` non-adverse verdicts, gate `[L2]+[L3]+[L4]` strictly on **adverse** `RESULT`/`KEYSTONE` (`BROKEN`, `CHALLENGER WINS`, `DEFENDER WINS`, `PARTIAL`) while preserving `[L1]` + collision-label + `lyr2024` cross-check on all `RESULT`/`KEYSTONE`!)
   - **Collision breaks (`DEFENDER LINK BROKEN`, `CHALLENGER LINK BROKEN`, `FORCED`):** Skip engine closing-contradiction breaks (`BROKEN BY A CONFIRMED CLOSING CONTRADICTION` / `derived by the engine`) and unanswered-press breaks (`UNANS` ruling 392: `/\b(?:unanswered|not answered|no answer|never answered|not named)\b|\(\s*Commitment\s+5\s*\)/i`, which require `PRESSED:` rather than 4-layer meaning). On all remaining `DEFENDER LINK BROKEN`, `CHALLENGER LINK BROKEN`, and `FORCED` lines, run `lyr4Check(l, ctx, false)`. If any of `[L1]`, `[L2]`, `[L3]`, `[L4]` fails, emit `{kind: 'ADVERSE-COL', trial: false, label: pairLabel, line: l, why: ...}`. Note: `Send Back Build` (`LIB[2912]`) already merges `__y` onto an existing `ECL` `dis` entry when `flagged_line` matches (`if(__d){if(!__d.lay)__d.lay=__lay; ...}`), so no duplicate send-back item is created.
   - **Adverse `ANSWER CHECK` (`MISSES` or `FAILS`):** Match `^[\s>*_\-•]*ANSWER CHECK\s*:\s*(.+?)\s*--\s*\[((?:CR|DR)[1-4][^\]]*)\]...--\s*(MISSES|FAILS)\b` (skip `ANSWER:\s*NONE\b` pure silence lines and `UNPROVEN` presses). Run `lyr4Check(l, ctx, false)` on the full `ANSWER CHECK` line; if missing any of `[L1]`, `[L2]`, `[L3]`, `[L4]`, emit `{kind: 'ADVERSE-AC', trial: false, label: ref+' ['+round+']', line: l, why: ...}`.
   - **Adverse Premise Count (`CONCEDED LINKS` / `CHALLENGER CONCEDED LINKS` counting `UNEXHIBITED`):** On any `CONCEDED LINKS:` or `CHALLENGER CONCEDED LINKS:` line (skipping `recomputed after the cure` / `CONCEDED LINKS: 0`) that contains `\bUNEXHIBITED\b`, require `[L1]`, `[L2]`, `[L3]`, `[L4]` either on that line OR in the judge's corresponding `RULING -- ... -- UNEXHIBITED` card(s) in `text`. If any layer is missing, emit `{kind: 'ADVERSE-PREM', trial: false, label: side+' CONCEDED LINKS', line: l, why: ...}`.
4. **Update `LAY.rule(i)` (`LIB[3497]`) with explicit cure + downgrade options:**
   - For `ADVERSE-COL`: `"an adverse collision grade (LINK BROKEN or FORCED) must carry all four layers [L1] <ref> \"<KJV words>\", [L2] <word> (<Strong's>), [L3] <other-ref> \"<KJV words>\", and [L4] (-- DECIDES [L4]: ...). Cure by CHANGE TO the line with all missing layers, OR downgrade to UNDERDETERMINED with a counted [L1] and what the record leaves open (or CHANGE TO: RETRACTED for a FORCED line)."`
   - For `ADVERSE-AC`: `"an adverse ANSWER CHECK (MISSES or FAILS) must carry [L1], [L2], [L3] and [L4]. Cure by CHANGE TO the ANSWER CHECK line adding the missing layers, OR downgrade to MEETS quoting >=6 words of the round's fitting answer with [L1]."`
   - For `ADVERSE-PREM`: `"a CONCEDED LINKS count of UNEXHIBITED must carry [L1], [L2], [L3] and [L4] (on the line or its RULING card). Cure by CHANGE TO the line adding the four layers, OR spare the unlayered premise (removing it from UNEXHIBITED and updating the count consistently)."`
   - For `RESULT` / `KEYSTONE`: add the 4-layer requirement AND explicit downgrade option (`OR downgrade RESULT to UNDERDETERMINED -- <reason with counted [L1]>` / `KEYSTONE: D<n> -- STANDS` if no broken link remains).
5. **Update `LAY.cure(it, a, ctx, R)` (`LIB[3497]`):**
   - `ADVERSE-COL`:
     - Downgrade path: if `/^\s*RETRACTED\b/i.test(to)` and original line was `FORCED` -> `CURED`; if `/\bUNDERDETERMINED\b/i.test(to)` -> require `UND.undOk(to, ctx, a.why).ok`; if `/\bSTANDS\b/i.test(to)` -> require `l1(to, ctx).ok && run6(to+' '+w, S.C+' | '+S.D)`.
     - Add-layers path: require `lyr4Check(t, ctx, false).ok`.
   - `ADVERSE-AC`:
     - Downgrade path: if `/--\s*MEETS\b/i.test(to)` -> require `l1(t, ctx).ok` and `run6(to+' '+w, S.C+' | '+S.D)` (fit words from the answering round, excluding `ANSWER: NONE`).
     - Add-layers path: require `/--\s*(?:MISSES|FAILS)\b/i.test(to)` and `lyr4Check(t, ctx, false).ok`.
   - `ADVERSE-PREM`:
     - Downgrade path: if `to` no longer counts the premise `UNEXHIBITED` (e.g., `CONCEDED LINKS: 0` or reduced count without `\bUNEXHIBITED\b` for that premise) -> `CURED`.
     - Add-layers path: require `lyr4Check(t, ctx, false).ok`.
   - `RESULT` / `KEYSTONE`:
     - If downgraded to `RESULT: UNDERDETERMINED` or `KEYSTONE: D<n> -- STANDS` (no adverse break), require `lb.test(t) && l1(t, ctx).ok`; otherwise require `lb.test(t) && lyr4Check(t, ctx, true).ok`.
6. **Ensure `Send Back Record` (`LIB[2796]`) & `Send Back Build` (`LIB[2912]`) compatibility:**
   - In `Send Back Record` (`LIB[2796]`): when `it.ecl` AND `it.lay` are BOTH attached to the same `dis` item, `LIB[2796]` currently leaves `__r.cure_status='UNCURED'` if `it.lay` is UNCURED and `!it.lay.trial`, incrementing `LAYF` at `LIB[2822]`. Guard against double-counting one item in `p.drv_uncured`: notice `LIB[2796]` already checks `if(__r.cure_status!=='UNCURED'&&!__oaSkip(...))` before pushing to `LAYF`, so if `ECF` already marked `__r.cure_status='UNCURED'`, `LAYF` does not increment `p.drv_uncured` a second time! Keep that exact guard.
   - In `Send Back Build` (`LIB[2912]`): allow `LAY.scan` to run for all `PCC.bodies` even if `dis` already has items, and pass `ctx` including `ow` (`$('L2 Words')`) and `lex` (`$('L2 Lexicon')`) inside `ECL.ctxLive()`. (Verify `ECL.ctxLive()` at `LIB[2630]` -- already read in `LIB[1920]`: returns `{rows, ow, lex}`!).

#### Part 1B: Promote `K-LYR` (`lyr2024`) in `Gate Record` (`LIB[1921]`, `LIB[1932]`) & Remove Duplicate `Alternate Merge` (`L57-L63`)

**Affected Nodes:**
- `Shared Library` `LIB[1921]` & `LIB[1932]` -> `/*MAP*/` into `Gate Record`, `Alt Gate Record`, child `R2 Alt Gate Record` (authoritative `K-LYR` evaluator with `sbApply2024` at `LIB[1403]`).
- Main `Alternate Merge` `L57-L63` (standalone duplicate without `sbApply2024`: **delete**).

**Verbatim `Before` (`LIB[1921]` excerpt, lines 1-2 of function):**
```javascript
if(first.gate_skip){const __g0=gcp2024(PASS.bodies,PASS.sb_items,PB0);let __g=__g0;try{__g=lyr2024(__g0||PASS.bodies)||__g0;}catch(e){__g=__g0;}try{let __cv=[];try{__cv=$('Cited Verses').all().map(i=>i.json).filter(r=>r&&r.book&&r.text);}catch(e){__cv=[];}__g=ans359(__g||PASS.bodies,__cv)||__g;}catch(e){} /* ASK 359: TRIAL record only */ /* ASK 363: K-LYR, TRIAL record only */return [{json:{...__trm(PASS),...(__g?{bodies:__g}:{}),gate:{skipped:true,why:first.gate_why||'',report:first.gate_report||[]},gate_rows:rudRows2024(first.gate_report)}}];} function lyr2024(B){/* ASK 363 (K-LYR; plan Wall 7616; reads W1 7618, W2 7619): on each judge's final text, every RESULT and KEYSTONE line is read for the verses read together through the layers (Commitment 13; Isaiah 28:10; single verse doctrine is prohibited): (a) an [L1] with its reference; (b) an [L3] whose reference is not one of the line's [L1]; (c) an [L4] step, on a line that holds both (a) and (b); (d) every [L3] reference stands in the GROUND of a collision line the verdict line names. TRIAL, record only: an AUDIT v59 line; no send-back call; it counts nothing, removes no seat and moves no grade (Rulings 383, 428). */
```
and `LIB[1921]` tail:
```javascript
p.verdict_raw=raw+U.map(x=>'\n[AUDIT v59: LAYERS READ TOGETHER (K-LYR, ASK 363, TRIAL) -- SEAT: '+p.judge_seat+'; LINE: '+x+'; record-only, not counted in drv_uncured; it removes no seat and moves no grade]').join('');ch++;return JSON.stringify(b);});return ch?o:null;}
```
**Exact Minimal Promotion Change (`LIB[1921]`, `LIB[1932]`, and `Alternate Merge` `L57-L63`):**
1. In `LIB[1921]` and `LIB[1932]`: pass `PASS.sb_items` (plus `add` in `LIB[1932]`) and `PB0` to `lyr2024(B, sbi, PB0)` so for each seat `p.judge_seat`, `lyr2024` resolves `const T_eff = (sbApply2024(p.judge_seat, raw, F, sbi_seat, R_seat) || {}).text || raw;` (using `sbApply2024` at `LIB[1403]`) and evaluates `T_eff` instead of unpatched `raw`.
2. Extend `lyr2024` inside `LIB[1921]` to:
   - Check `[L2]` (`has(l,2)`) alongside `(a) [L1]`, `(b) [L3] != [L1]`, `(c) [L4]`, `(d) [L3]` in collision `GROUND`.
   - Check the same adverse line classes (`RESULT`, `KEYSTONE`, `LINK BROKEN`, `FORCED`, `ANSWER CHECK ... MISSES|FAILS` excl. `NONE`/`UNPROVEN`, `CONCEDED LINKS ... UNEXHIBITED`).
   - Change the emitted audit tag from `TRIAL ... record-only, not counted in drv_uncured; it removes no seat and moves no grade` to `ENFORCED ... counted in drv_uncured` and increment `p.drv_uncured = (p.drv_uncured||0) + U.length` **only** when `!raw.includes('[AUDIT v58: LAYERS UNCURED')` (preventing double-counting items already penalized in `Send Back Record` `LAYF` at `LIB[2822]`).
3. In main `Alternate Merge` `L57-L63` (verbatim `Before`: `L57` `try{const __lyr=(()=>{function lyr2024(B){ ` through `L63` `...o.bodies=__lyr(B)||B;}}catch(e){}`): **remove the duplicate strip-and-rerun `lyr2024` block completely**, leaving `[AUDIT v59:` emitted by `Gate Record`, `Alt Gate Record`, and `R2 Alt Gate Record` intact so cured seats are never re-evaluated against raw `p.verdict_raw` without `sbApply2024`.

---

## Item 2: Symmetric Enforcer Non-Exclusion / Bare-Assertion Rule (`E-COL` / `E-HOLD` / `E-RES`)

### 2.1 Exact `Shared Library` Patches & Stacked `ESR_BASE` Arithmetic

**Affected `/*MAP*/` Nodes (3 total):**
- Main: `Judge Enforcer Build`, `Alt Judge Enforcer Build`
- Child (`MqQHRl7mQQ0z8QdT`): `R2 Alt Judge Enforcer Build`

**Baseline Verification (observed via Node.js on live `LIB[3191..3206]`):**
- Live `SYS.length` = `889`; live `RULES.length` = `20,883`; live `SYS + RULES` = `21,772`.
- Live `ESR_BASE` (`LIB[3206]`) = `9292`; after `Workstream 2 Fix 4A` (`audit_43236_phase3_enforcer.md`: `LIB[3192]` `-17` runtime chars + `LIB[3201]` `+324` runtime chars = `+307`), `ESR_BASE` = `9599`.

#### Patch 2A: `LIB[3194]` (`RULE E-COL`) -- `+479` runtime chars

- **Before (verbatim escaped substring in `LIB[3194]`):**
  ```javascript
  or on a demand for a stating verse. A line\'s layers after GROUND ([L1], [L2], [L3]; Commitment 13) are counted in code, not by you: read
  ```
- **After (`+479` runtime chars inserted cleanly between the two sentences):**
  ```javascript
  or on a demand for a stating verse. Textual exclusion rule (either side alike): an adverse grade (LINK BROKEN or FORCED) must prove textual exclusion across [L1], [L2], [L3] and [L4] from the debate\'s quoted words; bare assertions from convention ("cannot be reassigned", "cannot mean", or bare silence claims) without quoted textual exclusion across those four layers are not a break: DISAGREE (with RIGHT: UNDERDETERMINED, or RIGHT: STANDS with a CARRIED BY row) and name the missing layer or unproved exclusion. A line\'s layers after GROUND ([L1], [L2], [L3]; Commitment 13) are counted in code, not by you: read
  ```
- *Note on `pkgECW`:* Using `RIGHT: UNDERDETERMINED` (or `RIGHT: STANDS with a CARRIED BY row`) prevents `pkgECW` (`LIB[3496]`) from silently holding valid `E-COL` pushes that expose unproved bare assertions.

#### Patch 2B: `LIB[3196]` (`RULE E-HOLD`) -- `+420` runtime chars

- **Before (verbatim escaped substring in `LIB[3196]`):**
  ```javascript
  ext does not narrate it), or on the judge\'s own reading rather than the debate\'s words, is not a ground. Each ANSWER CHECK line given you is labelled with whose answer it gr
  ```
- **After (`+420` runtime chars):**
  ```javascript
  ext does not narrate it), or on the judge\'s own reading rather than the debate\'s words, is not a ground. Either side alike, an adverse RIGHT: BROKEN or push against STANDS or UNDERDETERMINED requires proved textual exclusion across [L1], [L2], [L3] and [L4] from the quoted rows, never a bare assertion from convention ("cannot be reassigned", "cannot mean", or bare silence); where textual exclusion across all four layers is not proved from the record\'s rows, the link is not BROKEN (AGREE with STANDS or UNDERDETERMINED). Each ANSWER CHECK line given you is labelled with whose answer it gr
  ```

#### Patch 2C: `LIB[3201]` (`RULE E-RES`) -- `+360` runtime chars (stacks cleanly onto Workstream 2 Fix `4A`)

- **Live `Before` (`LIB[3201]` verbatim):**
  ```javascript
   +'RULE E-RES (a judge\'s RESULT line). Its arithmetic is checked in code. Read only its reason sentence: by the judges\' Commitment 1 (the record is the only evidence) and Commitment 3 (ruling 405), a reason that rests on an absence (no verse states it, the text does not narrate it) or on the judge\'s own doctrine rather than the debate\'s words is not a reason. FOLLOWS when the reason rests on the debate\'s words; DOES NOT FOLLOW when it does not, quoting the words that show it. AGREE when FOLLOWS; DISAGREE when DOES NOT FOLLOW.\n'
  ```
- **Combined `After` (stacked cleanly AFTER `Workstream 2 Fix 4A`'s exemption sentence; `+324` from Fix `4A` + `+360` from Phase 3 = `+684` over live, or `+360` over `Fix 4A`):**
  ```javascript
   +'RULE E-RES (a judge\'s RESULT line). Its arithmetic is checked in code. Read only its reason sentence: by the judges\' Commitment 1 (the record is the only evidence) and Commitment 3 (ruling 405), a reason that rests on an absence (no verse states it, the text does not narrate it) or on the judge\'s own doctrine rather than the debate\'s words is not a reason. A RESULT reason that summarizes a collision break or an UNEXHIBITED premise (including saying that no quoted row in a side\'s block gives the fact its step assumes, or citing only the deciding verses of its named collisions) rests on the debate\'s words and is not an absence claim or an unweighed-row fault: rule it FOLLOWS. An adverse RESULT (DEFENDER WINS or CHALLENGER WINS) must rest on collision breaks or counts supported by quoted textual exclusion across [L1], [L2], [L3] and [L4], never on bare assertions ("cannot be reassigned", "cannot mean") or bare silence claims without proved textual exclusion; if it rests on an unproved assertion, rule DOES NOT FOLLOW and DISAGREE. FOLLOWS when the reason rests on the debate\'s words; DOES NOT FOLLOW when it does not, quoting the words that show it. AGREE when FOLLOWS; DISAGREE when DOES NOT FOLLOW.\n'
  ```
- *(If applied standalone without `Fix 4A`, insert `" An adverse RESULT ... rule DOES NOT FOLLOW and DISAGREE."` directly before `" FOLLOWS when the reason rests on the debate\'s words"`.)*

#### Patch 2D: `LIB[3206]` (`ESR_BASE`)

- **Live `Before` (verbatim `LIB[3206]`):**
  ```javascript
   const ESR_W={'E-ANS':314,'E-VOID':5648,'E-COL':1684,'E-HOLD':508,'E-KEY':5244,'E-PREM':1043,'E-RES':4613,'E-SYN':328},ESR_BASE=9292,ESR_CAP=40000;let usedW=ESR_BASE;const esrW=it=>ESR_W[(it.ids&&it.ids[0]&&it.ids[0].rule)||'']||1500;
  ```
- **Runtime character accounting:**
  - Phase 3 Item 2 delta: `+479` (`E-COL`) + `+420` (`E-HOLD`) + `+360` (`E-RES`) = **`+1,259`** runtime chars.
  - **If stacked on Workstream 2 Fix `4A` (`ESR_BASE=9599`):** `9599 + 1259 = 10858` -> set `ESR_BASE=10858`.
  - **If applied standalone onto live (`ESR_BASE=9292`):** `9292 + 1259 = 10551` -> set `ESR_BASE=10551`.

#### Patch 2E: Judge Commitments (`POSTURE.PART2` `### Commitment 13`)

Apply identically across all **5 `PART2` copies** (`Panel Build` `L446`, `Reserve Build` `L32`, `Shared Library` `LIB[3270]` -> 11 `MIDX` nodes, `Shared Library` `LIB[2962]` -> 3 `MIDX` nodes, `Enforcer Build` `L3`):

- **Before (in `LIB[3270]` / `LIB[2962]`, `\"` escaped; in `Panel Build` / `Reserve Build` / `Enforcer Build`, `\\"` inside string literal):**
  ```
  A bare reason, such as \"cannot overcome\" or \"directly contradicts\", is not a ground.
  ```
- **After (append immediately after that sentence):**
  ```
  Every adverse grade (DEFENDER LINK BROKEN, CHALLENGER LINK BROKEN, FORCED, MISSES, FAILS, UNEXHIBITED, or an adverse RESULT or KEYSTONE) must prove textual exclusion across all four layers ([L1] + [L2] + [L3] + [L4]) from the debate's quoted rows; bare assertions from convention (\"cannot be reassigned\", \"cannot mean\", or bare silence) without proved textual exclusion across those four layers are not grounds, for either side alike.
  ```
- **All 16 downstream nodes covered by Patch 2E:**
  - Via `LIB[3270]` (`repack_lib.js`): `POSTURE Accept Build`, `POSTURE Accept Check`, `POSTURE Accept Final`, `POSTURE Accept Return Build`, `Panel Cure Build 1`, `Panel Cure Build 2`, `Panel Cure Build 3`, `Alternate Build`, `Alternate Cure Build`, child `R2 Alternate Build`, child `R2 Alternate Cure Build`.
  - Via `LIB[2962]` (`repack_lib.js`): `Judge Enforcer Build`, `Alt Judge Enforcer Build`, child `R2 Alt Judge Enforcer Build`.
  - Direct node edits (main): `Panel Build` `L446`, `Reserve Build` `L32`, `Enforcer Build` `L3`.
  - *(`Build Independent Verdict` receives `PART2` dynamically via `POSTURE.head` from `Accept Final`, requiring no inline `PART2` edit.)*

---

## Item 3: Counter-Witness Gate on `IMPOSED` Dismissals

### 3.1 Where `IMPOSED` Is Instructed and Checked

- **Instructed:** `Commitment 14` in `POSTURE.PART2` (all 5 copies listed in Patch 2E above) + Send-Back prompt helper `__impR` in `Shared Library` `LIB[2947]` (`Send Back Build`, `Alt Send Back Build`, child `R2 Alt Send Back Build`).
- **Checked in Code:** `Shared Library` `IMP` module (`LIB[2570..2602]`, `LIB[2854..2863]`) called at:
  - `LIB[2910..2911]` (`Alt Send Back Build`, child `R2 Alt Send Back Build`) and inline `MAP['Send Back Build'].p[151..152]` (primary panel `Send Back Build`)
  - `LIB[2781]`, `LIB[2802]`, `LIB[2832]` (`Send Back Record`, `Alt Send Back Record`, child `R2 Alt Send Back Record`)
  - *(Note: `LIB[2601]` `IMP.cure` is unpacked ONLY by the 3 `Send Back Record` nodes `Send Back Record`, `Alt Send Back Record`, and `R2 Alt Send Back Record`. `IMP B Build`, `IMP B Extract`, `IMP C4B Extract`, `O423 C2B Extract`, `O423 C3B Extract`, and `O423 D3B Extract` unpack `LIB[2578..2590]`; preserving `m[1]..m[9]` capture groups in `IMP.LINE` keeps all 6 diagnostic nodes 100% compatible.)*

### 3.2 Exact Patches for Item 3

#### Patch 3A: `POSTURE.PART2` Commitment 14 (all 5 `PART2` copies listed in Patch 2E)

- **Before (verbatim in `LIB[3270]`, `LIB[2962]`, `Panel Build` `L446`, `Reserve Build` `L32`, `Enforcer Build` `L3`, matching each file's escaping):**
  ```
  IMPOSED: [<round>] "<the sentence, quoted>" -- asks <verse> to <what it is asked to state> -- NO ROW SETS IT
  or, when a row does set it: IMPOSED: [<round>] "<the sentence, quoted>" -- asks <verse> to <what it is asked to state> -- SET BY [L1] <reference> "<the KJV words that set it>"
  ```
  and
  ```
  I grade no ANSWER CHECK MEETS on an answer I flag NO ROW SETS IT. The system finds these sentences in code and sends back each one my reasoning leaves without an IMPOSED line; the KJV words of SET BY are counted; a KEEP does not cure the item, and an item left uncured is recorded against my seat.
  ```
- **After:** Update the `NO ROW SETS IT` line form and the enforcement sentence so any `IMPOSED` dismissal (`NO ROW SETS IT`, or dismissing any canonical/factual claim under `IMPOSED`) ends with an explicit counter-witness clause:
  ```
  IMPOSED: [<round>] "<the sentence, quoted>" -- asks <verse> to <what it is asked to state> -- NO ROW SETS IT -- COUNTER-WITNESS: [L1] <reference> "<KJV words>" | [L2|L3|L4] <supporting layer> (or -- COUNTER-WITNESS: NONE PRODUCED)
  ```
  and add right after `"the KJV words of SET BY are counted;"`:
  ```
  a judge dismissing a canonical or factual claim under IMPOSED (NO ROW SETS IT) must either quote a KJV counter-verse ([L1]) with supporting layer(s) under -- COUNTER-WITNESS: or explicitly write -- COUNTER-WITNESS: NONE PRODUCED rather than silently stripping weight;
  ```

#### Patch 3B: `Shared Library` `IMP` (`LIB[2578]`, `LIB[2580]`, `LIB[2588..2591]`, `LIB[2601]`)

1. **`LIB[2578]` (`IMP.LINE`):** Place optional `(?:\s*--\s*COUNTER-WITNESS\s*:\s*([\s\S]*))?` **outside/after** the `(?:asks ... | NOT A REQUIREMENT ...)` alternation (never inside the first alternation branch) so `m[1]..m[9]` stay identical across all 3 legacy forms and `m[10]` captures the `COUNTER-WITNESS` body:
   - **Before (verbatim `LIB[2578]`):**
     ```javascript
      const LINE=/^[\s>*_\-•]*IMPOSED\s*:\s*\[\s*((?:CR|DR)[1-4])\s*\]\s*["“]([\s\S]+?)["”]\s*--\s*(?:asks\s+([\s\S]+?)\s+to\s+([\s\S]+?)\s*--\s*(NO ROW SETS IT|SET BY\b\s*([\s\S]*))|(NOT A REQUIREMENT)\s*--\s*rebuts\s*\[\s*((?:CR|DR)[1-4])\s*\]\s*["“]([\s\S]+?)["”])\s*$/i;
     ```
   - **After (verbatim `LIB[2578]`, Node.js verified `m[1]..m[9]` preserved + `m[10]` captured):**
     ```javascript
      const LINE=/^[\s>*_\-•]*IMPOSED\s*:\s*\[\s*((?:CR|DR)[1-4])\s*\]\s*["“]([\s\S]+?)["”]\s*--\s*(?:asks\s+([\s\S]+?)\s+to\s+([\s\S]+?)\s*--\s*(NO ROW SETS IT|SET BY\b\s*([\s\S]*?))|(NOT A REQUIREMENT)\s*--\s*rebuts\s*\[\s*((?:CR|DR)[1-4])\s*\]\s*["“]([\s\S]+?)["”])(?:\s*--\s*COUNTER-WITNESS\s*:\s*([\s\S]*))?\s*$/i;
     ```
2. **`LIB[2580]` (`IMP.lines`):** Attach `cw: m[10] ? {none: /^\s*NONE\s+PRODUCED\b/i.test(m[10]), text: m[10].trim()} : null` when `m[10]` is present (`m[7]` `NOT A REQUIREMENT` branch and `m[1]..m[9]` remain untouched).
3. **`LIB[2588..2591]` (`IMP.items`):** Add the Counter-Witness check loop after the existing `CONTRADICTION` loop:
   - For every `l` in `L` where `l.no && !l.cw`: push `{kind:'COUNTER_WITNESS', id:'CW '+l.round+' '+(out.length+1), round:l.round, side:l.round[0]==='C'?'DEFENDER':'CHALLENGER', line:l.raw, quote:l.quote, verse:l.verse}`.
4. **`LIB[2601]` (`IMP.cure` -- unpacked by `Send Back Record`, `Alt Send Back Record`, child `R2 Alt Send Back Record`):** Enforce Counter-Witness Gate on both `COUNTER_WITNESS` and `NO ROW SETS IT` cures:
   - **Before (verbatim `LIB[2601]`):**
     ```javascript
       if(l.no)return R(true,'flagged: NO ROW SETS IT');const s=setOk(l.set,ctx);return s.ok?R(true,'SET BY a counted [L1]'):R(false,'SET BY gives no counted [L1] ([L1] '+s.l1+'); write NO ROW SETS IT, or quote the KJV row that sets it under [L1]');}
     ```
   - **After:** Add helper `cwOk(cw, ctx)`:
     - If `!cw` -> `{ok: false, why: 'NO ROW SETS IT has no -- COUNTER-WITNESS: field; either quote a KJV counter-verse [L1] with supporting layer(s) [L2]/[L3]/[L4], or write -- COUNTER-WITNESS: NONE PRODUCED'}`.
     - If `cw.none` -> `{ok: true, why: 'flagged NO ROW SETS IT; explicitly notes -- COUNTER-WITNESS: NONE PRODUCED'}`.
     - Otherwise -> check `setOk(cw.text, ctx).ok` (counted `[L1]`) AND `/\[L[2-4]\]\s*[^\n|\[]+/i.test(cw.text)` (at least one supporting layer with content); return `{ok: true, why: 'counted [L1] counter-witness with supporting layer'}` or `{ok: false, why: 'COUNTER-WITNESS lacks a counted [L1] KJV quote or supporting [L2]/[L3]/[L4] layer'}`.
     - In `IMP.cure`: handle `if(p.kind==='COUNTER_WITNESS')` (requires `CHANGE TO` the `IMPOSED` line carrying either `SET BY` with counted `[L1]`, `NOT A REQUIREMENT` verified by `rebutOk`, or `NO ROW SETS IT` passing `cwOk(l.cw, ctx)`); and replace `if(l.no)return R(true,'flagged: NO ROW SETS IT');` with `if(l.no){const c=cwOk(l.cw,ctx);return R(c.ok,c.why);}`.

#### Patch 3C: `Alt` / `R2 Alt Send Back Build` (`LIB[2910..2911]`), Primary Panel `Send Back Build` (`MAP['Send Back Build'].p[151..152]`), and `__impR` (`LIB[2947]`)

1. **`LIB[2910..2911]` (`Alt Send Back Build` & child `R2 Alt Send Back Build`, `seat_role:'alternate'`):**
   - **Before (verbatim `LIB[2910..2911]`):**
     ```javascript
       const __R=UND.rounds(__pt);for(const __c of IMP.items(__t,IMP.harvest(__R),__R)){if(__c.kind==='IMPOSED')dis.push({seat:__p.judge_seat,seat_role:'alternate',rule:'E-IMP',item:'IMPOSED '+__c.id+' ['+__c.round+'] ('+__c.side+': "'+__c.phrase+'")',flagged_line:'['+__c.round+'] "'+__c.sentence+'"',response_line:'',cure_reason:'ENFORCER DISAGREE: IMPOSED REQUIREMENT (pkgIMP, Commitment 14): the '+__c.side.toLowerCase()+' rests an answer on a verse not stating something ("'+__c.phrase+'"), and your reasoning holds no IMPOSED line for it',imp:{kind:'IMPOSED',id:__c.id,round:__c.round,side:__c.side,sentence:__c.sentence,phrase:__c.phrase}});
        else dis.push({seat:__p.judge_seat,seat_role:'alternate',rule:'E-IMP',item:'CONTRADICTION '+__c.id,flagged_line:__c.line,response_line:__c.line,cure_reason:'ENFORCER DISAGREE: IMPOSED REQUIREMENT CONTRADICTION (pkgIMP, Commitment 14): this ANSWER CHECK is graded MEETS on an answer your own line flags NO ROW SETS IT: '+__c.imposed,imp:{kind:'CONTRADICTION',id:__c.id,round:__c.round,ref:__c.ref,imposed:__c.imposed}});}}}catch(e){}
     ```
   - **After:** Insert `else if(__c.kind==='COUNTER_WITNESS')dis.push({seat:__p.judge_seat,seat_role:'alternate',rule:'E-IMP',item:'IMPOSED COUNTER-WITNESS '+__c.id,flagged_line:__c.line,response_line:__c.line,cure_reason:'ENFORCER DISAGREE: IMPOSED COUNTER-WITNESS (pkgIMP, Commitment 14): your IMPOSED line flags NO ROW SETS IT without quoting a KJV counter-verse [L1] with supporting layer(s) or explicitly noting COUNTER-WITNESS: NONE PRODUCED',imp:{kind:'COUNTER_WITNESS',id:__c.id,round:__c.round,line:__c.line,quote:__c.quote}});` before the `else` (`CONTRADICTION`) branch.

2. **Primary Panel `Send Back Build` (`MAP['Send Back Build'].p[151..152]`, `seat_role:'panel'`):** Primary panel `Send Back Build` does NOT unpack `LIB[2910..2911]`; it stores inline `MAP` `STR` entries at `p[151..152]`. Apply the exact matching `else if(__c.kind==='COUNTER_WITNESS')` branch (`seat_role:'panel'`) between `p[151]` and `p[152]` (recompute `M.n` or run `tools/repack_lib.js` after editing the `MAP['Send Back Build']` `STR` entry):
   - **Before (verbatim `MAP['Send Back Build'].p[151..152]`):**
     ```javascript
       const __R=UND.rounds(__pt);for(const __c of IMP.items(__t,IMP.harvest(__R),__R)){if(__c.kind==='IMPOSED')dis.push({seat:__p.judge_seat,seat_role:'panel',rule:'E-IMP',item:'IMPOSED '+__c.id+' ['+__c.round+'] ('+__c.side+': "'+__c.phrase+'")',flagged_line:'['+__c.round+'] "'+__c.sentence+'"',response_line:'',cure_reason:'ENFORCER DISAGREE: IMPOSED REQUIREMENT (pkgIMP, Commitment 14): the '+__c.side.toLowerCase()+' rests an answer on a verse not stating something ("'+__c.phrase+'"), and your reasoning holds no IMPOSED line for it',imp:{kind:'IMPOSED',id:__c.id,round:__c.round,side:__c.side,sentence:__c.sentence,phrase:__c.phrase}});
        else dis.push({seat:__p.judge_seat,seat_role:'panel',rule:'E-IMP',item:'CONTRADICTION '+__c.id,flagged_line:__c.line,response_line:__c.line,cure_reason:'ENFORCER DISAGREE: IMPOSED REQUIREMENT CONTRADICTION (pkgIMP, Commitment 14): this ANSWER CHECK is graded MEETS on an answer your own line flags NO ROW SETS IT: '+__c.imposed,imp:{kind:'CONTRADICTION',id:__c.id,round:__c.round,ref:__c.ref,imposed:__c.imposed}});}}}catch(e){}
     ```
   - **After:** Insert `else if(__c.kind==='COUNTER_WITNESS')dis.push({seat:__p.judge_seat,seat_role:'panel',rule:'E-IMP',item:'IMPOSED COUNTER-WITNESS '+__c.id,flagged_line:__c.line,response_line:__c.line,cure_reason:'ENFORCER DISAGREE: IMPOSED COUNTER-WITNESS (pkgIMP, Commitment 14): your IMPOSED line flags NO ROW SETS IT without quoting a KJV counter-verse [L1] with supporting layer(s) or explicitly noting COUNTER-WITNESS: NONE PRODUCED',imp:{kind:'COUNTER_WITNESS',id:__c.id,round:__c.round,line:__c.line,quote:__c.quote}});` directly before `p[152]`'s `else` branch.

3. **`LIB[2947]` (`__impR` -- unpacked by all 3 `Send Back Build` nodes: `Send Back Build`, `Alt Send Back Build`, `R2 Alt Send Back Build`):**
   - Add the `i.imp.kind==='COUNTER_WITNESS'` prompt branch AND append `-- COUNTER-WITNESS: [L1] <ref> "<KJV words>" | [L2|L3|L4] <supporting layer> (or -- COUNTER-WITNESS: NONE PRODUCED)` to the existing `i.imp.kind==='IMPOSED'` template so judges curing missing `IMPOSED` lines emit compliant lines in one pass.

---

## Verification & Replay Controls Checklist for `@builder` / `@grader`

1. **Repack & Parity Check:** After editing `Shared Library` (`LIB[1921]`, `LIB[1932]`, `LIB[2578..2601]`, `LIB[2910..2912]`, `LIB[2947]`, `LIB[2956]`, `LIB[2962]`, `LIB[3194]`, `LIB[3196]`, `LIB[3201]`, `LIB[3206]`, `LIB[3270]`, `LIB[3497]`, plus `MAP['Send Back Build'].p[151..152]`), run `node tools/repack_lib.js` and sync `Alternate Pass In` `pass.lib` to child `MqQHRl7mQQ0z8QdT`. Manually apply the matching edits to standalone nodes `Panel Build` `L446`, `Reserve Build` `L32`, `Enforcer Build` `L3`, and remove the duplicate `lyr2024` block in `Alternate Merge` `L57-L63`.
2. **Replay Controls:**
   - **Control A (`K-LYR` Adverse Promotion):** Replay a judgment containing a `LINK BROKEN`, `FORCED`, `MISSES`, `UNEXHIBITED`, or adverse `RESULT`/`KEYSTONE` missing `[L2]` or `[L3]` -> verify `Send Back Build` emits `E-LAY`, judge can cure either by supplying `[L1]+[L2]+[L3]+[L4]` OR by downgrading to `UNDERDETERMINED` / `MEETS`, and uncured seats increment `drv_uncured` (`[AUDIT v58]` / `[AUDIT v59: ... ENFORCED]`) without double-counting seats cured via `sbApply2024`.
   - **Control B (Symmetric Bare-Assertion Ban):** Verify enforcer `E-COL`, `E-HOLD`, and `E-RES` reject bare `"cannot be reassigned"` / `"cannot mean"` breaks from either side alike unless textual exclusion is proved across `[L1]+[L2]+[L3]+[L4]`, and `ESR_BASE` matches `10858` (stacked on `Fix 4A`) or `10551` (standalone).
   - **Control C (`IMPOSED` Counter-Witness Gate):** Verify `IMPOSED: ... -- NO ROW SETS IT` without `-- COUNTER-WITNESS:` triggers `E-IMP` (`COUNTER_WITNESS`) in `Send Back Build`, and cures cleanly on either `-- COUNTER-WITNESS: [L1] <ref> "<KJV>" | [L3] ...` or `-- COUNTER-WITNESS: NONE PRODUCED`.
