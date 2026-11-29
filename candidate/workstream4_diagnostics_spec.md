# Workstream 4: Workflow Diagnostics, Reread Normalization, Comment Sweep & Pool Hygiene Spec

Scope: Read-only forensic specification over `live_snapshots/wf_main_pkgB_readback.json` (`TRUTH - ORACLE_DEBATE_V1 (BB-4607)`, 426 nodes, 195 Code nodes; `Shared Library` sha `79bfc276fca02551`, 3,946 unpacked lines, 82 `/*MAP*/` stubs) and `live_snapshots/wf_child_pkgB_readback.json` (`Alternate Pass Call`, 155 nodes, 60 Code nodes), cross-checked against `inputs/audit_43236/`. No live workflow, local snapshot, or database table was modified.

---

## 1. Surfacing Nested OpenRouter `choices[0].error` (`code`/`message`/`error_type`) and `httpCode: 0` Fallback

### Exact Locations
- **Main workflow (`wf_main_pkgB_readback.json`):**
  - `Panel Check` (48 lines):
    - `envelope(seat, j)` at lines **9-13**
    - `classify(seat, raw)` at lines **22-31**
    - `g4` / `st` (`http_status`) / `fails.push(...)` at lines **38-42**
    - `sub` payload emission at lines **46-49**
  - `Shared Library`:
    - `envelope(seat, j)` at lines **2302-2305** (rebuilt via `/*MAP*/` into `Panel Payloads`, `Alternate Payloads`, and child `R2 Alternate Payloads`)
    - `Alternate Payloads` / `R2 Alternate Payloads` error check at line **2409**
  - `Panel Payloads` (`/*MAP*/` inline `STR` lines):
    - `g4Line(sb, N)` (reads `sb.http_status`, `sb.reason`, `sb.detail`, `sb.body_chars`)
    - Reserve error check (`if(isSub&&raw&&raw.error){...}`)
  - `Panel Judge 1 openrouter`, `Panel Judge 2 openrouter`, `Panel Judge 3 openrouter` (8 lines each):
    - Transport error unpacker at lines **2-7** (`if(j.error&&!j.response)` vs `else out=j.response`)
  - `Panel Judges Collect` (7 lines):
    - Webhook reply/dispatch error synthesis at lines **4-6**
- **Child workflow (`wf_child_pkgB_readback.json`):**
  - `R2 Alternate Payloads` (rebuilds `Shared Library` lines **2302-2305** and **2409**)
  - `Panel Check`, `Panel Judge 1 openrouter`, `Panel Reserve openrouter` (read-back pass-through stubs from `Alternate Pass In.pass.h`)

### Root Cause
1. **Nested `choices[0].error` is ignored and misclassified:**
   - In `Panel Check` line **23**, `classify(seat, raw)` checks only top-level `if(raw&&raw.error)`. When OpenRouter returns HTTP 200 with a provider-side error nested under `choices[0].error` (e.g. `{ choices: [{ error: { code, message, error_type / metadata }, finish_reason: "error", message: { content: null } }] }`, or without `message`), `raw.error` is `undefined`.
   - `classify()` falls through to `envelope(seat, raw)` (lines **9-13**). Line **10** rejects non-string `content`; line **12** throws `'FAIL-CLOSED: seat "..." returned no text: finish_reason ...'` (`/* ASK 629 */`), or line **13** throws `'returned an envelope this parser does not recognise'`. Line **31** catches that throw as `kind: 'no_usable_judgment'` instead of surfacing `choices[0].error.code`, `choices[0].error.message`, and `choices[0].error.error_type` (or classifying `401`/`403` as `refused` and timeouts as `timeout`).
   - In `Panel Check` line **40**, `st` (`http_status`) inspects only `const e=j.error`, ignoring `j.choices[0].error`, so `http_status` becomes `null` (`g4Line` then emits `'HTTP status not exposed by the node'`).
   - The same top-level-only `raw.error` assumption exists in `Shared Library` line **2409** (`Alternate Payloads` / `R2 Alternate Payloads`), `Shared Library` lines **2302-2305** (`envelope`), and `Panel Payloads` `STR` (`isSub&&raw&&raw.error`).
2. **`httpCode: 0` is dropped to `null`:**
   - In `Panel Check` line **40**: `const rn=Number(rc); return rc!=null&&Number.isInteger(rn)&&rn>=100&&rn<600?rn:null;`.
   - When an n8n `httpRequest` / `Panel Judge Call` transport failure yields `error.httpCode === 0` (or `"0"`), `rn >= 100` rejects `0`, yielding `http_status: null`. In `Panel Payloads` `g4Line`, `sb.http_status!=null` fails and emits `'HTTP status not exposed by the node'` rather than surfacing a `0` / transport fallback.
   - Note also: `Panel Check` line **25** checks `code=(e&&(e.httpCode||e.status||e.statusCode||e.code))||null`, where falsy `0` is skipped by `||` (`httpCode: 0` falls through to `null`).

### Bounded Patch Specification
1. **`Panel Check` (`wf_main_pkgB_readback.json`):**
   - Extract a shared error-object helper (e.g. `pickErr(raw)`) inspecting `raw.error` first and `raw.choices[0].error` second (`c0e`). Include `code`, `httpCode`, `status`, `statusCode`, `error_type` (and `metadata && metadata.provider_name`), and `message`/`description`.
   - In `classify(seat, raw)` (lines **23-25**): handle `pickErr(raw)` before `envelope(seat, raw)`. Preserve `0` when `httpCode === 0` (`[e.httpCode,e.status,e.statusCode,e.code].find(x=>x!=null&&x!=='')`), format `error_type` if present (`(etype ? etype + ': ' : '') + m`), and map `401`/`403`/`refus`/`safety`/`blocked`/`content.?policy` to `refused` and timeouts to `timeout`.
   - In line **40** (`st`): check `pickErr(j)`. Keep valid HTTP statuses `100..599` as integer `http_status`, and if `rc === 0 || rc === '0'`, either store `0` explicitly (and update `g4Line` to render `'HTTP status 0 (transport/network failure)'` instead of `'HTTP status not exposed by the node'`) or set `reason`/`detail` with `'httpCode 0'` fallback while keeping integer `http_status` null-safe if downstream DB/audit checks expect `100..599` or `0`. (Check `g4Line` in `Panel Payloads`: `sb.http_status===0 ? 'HTTP status 0 (no HTTP response)' : sb.http_status!=null ? 'HTTP status '+sb.http_status : 'HTTP status not exposed by the node'`.)
   - In `envelope(seat, j)` (line **12**): if `c0 && c0.error`, surface `c0.error` details before the generic `'returned no text'` / unrecognised-envelope throws.
2. **Parity in `Shared Library` (`2302-2305`, `2409`) and `Panel Payloads` `STR`:**
   - Apply the same `raw.error || raw?.choices?.[0]?.error` extraction in `Shared Library` line **2409** (`Alternate Payloads`, `R2 Alternate Payloads`) and in `Panel Payloads` `STR` reserve check (`if(isSub&&errObj)`), plus `envelope` (lines **2302-2305**), then re-pack via `pkgLIB` (`ASK 661`).

---

## 2. `pkgRRV` `T3` Curly-Apostrophe / Smart-Quote Normalization

### Exact Location
- **`Shared Library` line `3934`** (0-based index `3933`) in `wf_main_pkgB_readback.json`, packed via `/*MAP*/` range `(3931, 3934)` into:
  - Main workflow: `Reread Record`, `Alt Reread Record`
  - Child workflow (`wf_child_pkgB_readback.json`): `R2 Alt Reread Record` (via `pass.lib`)

### Exact Current Code (`Shared Library` line `3934`)
```js
const __rv=(x,v,st)=>{try{if(st!=='DISAGREE')return null;const U=s=>String(s==null?'':s).replace(/[*_`]+/g,'').trim().toUpperCase();const r1=U((String((x&&x.reason)||'').match(/\(right:\s*([A-Za-z ]+?)\)/i)||[])[1]);const r2=U(v&&v.right);if(r1&&r2&&r1!==r2)return 'T1: FIRST READING NOT CONFIRMED';const g=__wd(x.rule,x.to,x.item);if(r1&&r2===r1&&g&&g===r1&&x.rule!=='E-RES')return 'T2: GROUND CHANGED BY THE REPLACEMENT';if((x.rule==='E-RES'||x.rule==='E-KEY')&&String(x.from==null?'':x.from).trim()){const N=s=>String(s==null?'':s).replace(/\\+"/g,'"').replace(/[\u201c\u201d]/g,'"').replace(/[,.;:]+/g,' ').replace(/\s+/g,' ').trim().toLowerCase();const T=N(x.to),F=N(x.from);for(const q0 of String((v&&v.why)||'').matchAll(/["\u201c]([^"\u201d\n]{3,})["\u201d]/g)){const q=N(q0[1]);if(q&&T.includes(q)&&!F.includes(q))return 'T3: NEW DEFECT IN REPLACED TEXT';}}return null;}catch(e){return null;}}; /* Phase 3A (pkgRRV): second-reading checks T1, T2, T3 */
```

### Root Cause
- Inside `__rv` (`T3`), normalizer `N` folds `\\+"` and curly double quotes `[\u201c\u201d]` to `"`, strips `[,.;:]+` to spaces, collapses whitespace, and lowercases.
- **It does NOT normalize curly single quotes / curly apostrophes `[\u2018\u2019]` to ASCII `'`**, unlike other normalizers in `Shared Library` (e.g. `FOLD` line `3529`, `acx531Norm` line `3564`, `W` line `3890`, `ciQ` line `863`, `cureQ` line `894`).
- Consequently, when the second-reading enforcer (`v.why`) quotes a phrase using curly apostrophes (`\u2019`, e.g. `challenger’s`) while `x.to` or `x.from` uses straight ASCII `'`, or when `x.to` and `x.from` differ between `\u2018\u2019` and `'`, `T.includes(q) && !F.includes(q)` can misfire (failing `T.includes(q)` when the phrase actually came from `x.to`, or falsely failing `!F.includes(q)` when `F` already contained the same words with the opposite apostrophe style).
- Additionally, `N` leaves markdown emphasis markers (`[*_]+`), escaped newlines (`\\n`), and en/em dashes (`[\u2013\u2014]`) unnormalized, whereas `v.why` quotes clean prose and `x.from`/`x.to` can carry raw markdown or dashes.
- *Empirical context (`inputs/audit_43236/enforcer_disagrees_and_sendbacks.json` `id=55663` / `enforcer_summary.md` line 649):* In `ODV1-43236`, `sol62`'s `S2 E-RES RESULT REASON` triggered `NOT COUNTED (T3: NEW DEFECT IN REPLACED TEXT)` when the second reading quoted `“without establishing the challenger's proposed route from David through Mary”` (with `x.to` and `v.why` in mixed smart/straight quotes around the quoted phrase vs `x.from`). Note: in `55663` itself, `sol62` genuinely added that phrase in `x.to` compared to its first `RESULT` line, while any future case where `x.from` already had `challenger’s` and `v.why` quoted `challenger's` (or vice versa) fails purely on apostrophe mismatch.

### Bounded Patch Specification
- Update `N` on `Shared Library` line **`3934`** (and re-pack via `pkgLIB` so `Reread Record`, `Alt Reread Record`, and `R2 Alt Reread Record` stay synced):
  ```js
  const N=s=>String(s==null?'':s).replace(/\\+"/g,'"').replace(/\\n/g,' ').replace(/[*_`]+/g,'').replace(/[\u201c\u201d]/g,'"').replace(/[\u2018\u2019]/g,"'").replace(/[\u2013\u2014]/g,'-').replace(/[,.;:]+/g,' ').replace(/\s+/g,' ').trim().toLowerCase();
  ```
- Keep the `v.why` quote extractor `/["\u201c]([^"\u201d\n]{3,})["\u201d]/g` unchanged unless single-quoted outer spans are desired (no change needed to fix apostrophe/double-quote normalization).

---

## 3. `ASK 428` Comment-Free Sweep Status

### Exact Empirical Scan (`wf_main_pkgB_readback.json` & `wf_child_pkgB_readback.json`)
An accurate JS lexical scan (separating string/template literals and `/.../flags` regex literals from `//` line comments and `/* ... */` block comments, and excluding the `/*LIB*/`, `/*MAP*/`, `/*END*/`, `/*MIDX*/`, `/*LIDX*/` packing delimiters in stub nodes) shows that **`ASK 428` is NOT yet complete**:

1. **`wf_main_pkgB_readback.json` (195 Code nodes + HTTP expressions):**
   - **48 non-library Code nodes** contain **184 inline block comments (`/* ... */`)** (and **0** `//` comments outside `Shared Library`):
     - `Init Seats` (13), `Assume Check Record` (12), `Build Independent Verdict` (10), `Panel Build` (10), `QR Merge` (10), `Assume Check Build` (10), `Build Save Body` (9), `QR Follow Build` (8), `QR Follow Final` (8), `Resolve Seats` (5), `D4 Build` (5), `QR Ask Build` (4), `QR Check` (4), `QR Final` (5), `QR Answer D Build` (4), `QR Answer D Done` (4), `QR Answer C Build` (4), `QR Answer C Done` (4), `QR Follow D Build` (4), `QR Follow D Done` (4), `QR Follow C Build` (4), `QR Follow C Done` (4), `Format Markdown` (4), `Close Enforcer Record` (4), `D4B Build` (3), `C3 Build` (2), `C4 Build` (2), `Accept Build` (2), `Close Enforcer Build` (2), `D3B Build` (2), `D3 Build` (1), `C3 Extract` (1), `Build Synthesis` (1), `Build Diagnostic Prompt` (1), `Panel Check` (1), `Panel Tokens` (1), `Salvage Tokens` (1), `L2 Count Plan` (1), `C2B Extract` (1), `D3B Extract` (1), `C3B Extract` (1), `Panel Judges Prep` (1), `Early Alternate Build` (1), `Alternate Merge` (1), `Judge Enforcer Resume` (1), `Close Group Retry Build` (1), `D1 Check` (1), `QR Record Build` (1).
   - **`Shared Library`**:
     - Shell header (lines `1-4`): `4` `//` lines (including the required `ASK 661` line `4` `// library sha 79bfc276fca02551, 3946 lines`), plus the `5` structural delimiters (`/*LIB*/`, `/*MAP*/`, `/*END*/`, `/*MIDX*/`, `/*LIDX*/`).
     - Unpacked library (`3,946` lines): **`527` inline `/* ... */` comments**.
   - **Non-Code HTTP Request `jsonBody` expressions (2 nodes):**
     - `Panel Judges Parallel` (`/* ASK 611 (fix 1: ...): ... */`)
     - `Close Group Batch Call openrouter` (`/* ASK 611: ... */`)

2. **`wf_child_pkgB_readback.json` (60 Code nodes):**
   - **18 Code nodes** contain **18 comments (`/* ... */`)**, and **0** `//` comments:
     - **16** `R2 *` / `FUM *` stub nodes carry the intentional `ASK 578` comment `/* ASK 578: the engine library text, passed in the call */` inside `$('Alternate Pass In').first().json.pass.lib/* ... */`.
     - `Library Check (ASK 422a)` line 19 carries `/* ASK 578: ... */`.
     - `Alternate Pass Out` line 2 carries `/*ASK 627: resend carried back for pricing*/`.

### Sweep Rules & Constraints (`ASK 428`, `ASK 578`, `ASK 661`)
- Keep untouched: `Shared Library` shell lines `1-4` (`// library sha ...`), structural delimiters (`/*LIB*/`, `/*MAP*/`, `/*END*/`, `/*MIDX*/`, `/*LIDX*/`), and the child `ASK 578` `pass.lib/* ... */` marker if required by `ASK 428` policy.
- Any strip inside `Shared Library`'s `3,946` lines **must** re-run `pkgLIB/pack.cjs` to recompute every affected `/*MAP*/` entry's byte length `M.n`, `/*MIDX*/`, `/*LIDX*/`, and header line `4` (`ASK 661`).
- Strip safely using a JS AST/lexer (never naive regex, which corrupts `/.../` regex literals and URLs inside strings!).

---

## 4. Judge Roster & Alternate Pool Depth Analysis (4-Model Family Like Google Debating)

### Exact Locations
- **Main workflow (`wf_main_pkgB_readback.json`):**
  - `Init Seats`: lines **25-53** (`__JO`, `ORDER0`, `FAM_PANEL`, `NOT_PANEL`, `free`, `pfree0`, `pfree`, `panel_order`, `JUDGE_TIME_REMOVED`, `panel_reserve`, `ALT_ORDER`, `ALT_DROPPED`, `SEAT_LEFT_OUT`)
  - `Resolve Seats`: lines **10-25** (`JFAM`, `judges`, `reserve`, `__EF608` luna/glm enforcer bar, `alternates`)
  - `Accept Build`: lines **6-20** (`ENG_SEAT`, `__JO`, `__BAR637`, `seats`)
  - `Second Alternate?`: lines **1-19** (`__CAP = 3`, `a2r`, `free`, `'no pool model is left after round 1'`)
- **Child workflow (`wf_child_pkgB_readback.json`):**
  - `Init Seats`, `Resolve Seats`, `R2 Alternate Build`, `R2 Alt Seated` (receive `pass` / rebuilt via `Shared Library`)
- **Concrete Incident Evidence (`inputs/audit_43236/review_notes.txt` line `3` & `drv_removed.json`):**
  - `[JUDGE ORDER v6: panel list gemini, qwen4max, hydrogen; alternates list sol, sol62, spark, chatgpt, argon, sonnet, neon | SEATED: panel qwen4max, sol, sol62; reserve sonnet; alternates chatgpt, sonnet; LEFT OUT: gemini (family google debates in this debate), hydrogen (is a debater), spark (is a debater), argon (family google debates in this debate), neon (family google debates in this debate)]`

### Pool Arithmetic & Failure Modes
1. **Top-heavy `google` concentration in `odv1_judge_order` (`v6`):**
   - `ORDER0` v6 has **10** total seats (`panel`: 3, `alternate`: 7): `google` (**4**: `gemini`, `hydrogen`, `argon`, `neon`), `openai` (**3**: `sol`, `sol62`, `chatgpt`), `qwen` (**1**: `qwen4max`), `meta` (**1**: `spark`), `anthropic` (**1**: `sonnet`).
   - Whenever any **Google** model debates (`FAM_PANEL` / `Resolve Seats` family bar), **4 of the 10 seats (`40%`)** are immediately eliminated (`gemini`, `hydrogen`, `argon`, `neon`), leaving at most **6 seats** for the entire 3-panel + 1-reserve + up to 2-alternate pipeline (`5` in `43236` because Meta `spark` was the Challenger!).
2. **`panel_reserve` and `ALT_ORDER` overlap (`Init Seats` lines `38, 42, 52`):**
   - `Init Seats` sets `panel_reserve = pfree.slice(3).find(s => JUDGE_TIME_REMOVED.indexOf(s) < 0 && !JFL_MOVED.has(s)) || null` (line **42**) AND sets `ALT_ORDER = pfree.slice(3).filter(...)` (line **52**).
   - Because `ALT_ORDER` does **not** exclude `panel_reserve`, the same seat sits in both lists.
   - In `ODV1-43236`: `pfree = [qwen4max, sol, sol62, chatgpt, sonnet]`. Because `chatgpt` had `jfl_move: true`, `panel_reserve` skipped `chatgpt` and chose `sonnet`, while `ALT_ORDER` was `[chatgpt, sonnet]`. When `qwen4max` failed (403) at the panel, `sonnet` sat as Reserve. When `sonnet` was then `drv_removed` (`drv_uncured: 1`), `Second Alternate?` (`pay.some(...)` line **11**) could only offer `chatgpt` (`1` remaining non-panel seat). Had `sol` or `sol62` also been `drv_removed` (or had `chatgpt` failed), the run would hit `'no pool model is left after round 1'` with `0` alternates left.
3. **Worst-case exhaustion (Google vs OpenAI):**
   - If a **Google** debater faces an **OpenAI** debater under `JUDGE ORDER v6`, `4 Google + 3 OpenAI = 7` of `10` seats are barred.
   - Only **3 seats** remain (`qwen4max`, `spark`, `sonnet`): `panel_order` takes all 3, leaving **`panel_reserve = null` (`0` reserve)** and **`ALT_ORDER = []` (`0` alternates)**. Any single panel transport/403/JSON failure fails the entire debate closed (`Panel Check` line **48**: `'[no reserve seat is free]'`), and any `drv_uncured > 0` leaves an unreplaced seat.
4. **Unused active families already wired in `FAM_PANEL` / `JFAM` (`Init Seats` line `33, 50`, `Resolve Seats` line `10`):**
   - `Init Seats` and `Resolve Seats` already map `grok` (`xai`), `glm` / `glm_legal` (`zhipu`, noting `glm` is reserved as backup enforcer only if `luna` is barred per `ASK 608`), `ernie` (`baidu`), `ember` (`meta`), `hy4` / `hy4_flash` (`tencent`), plus `claude` / `opus` (`anthropic`), yet none of these appear in `odv1_judge_order` v6.
   - Minor hygiene note: `Accept Build` line **6** defines an unused `ENG_SEAT` literal that omits `qwen4max`, `neon`, `glm_legal`, `hy4`, `hy4_flash` (superseded by `__DS637` on line **11**, candidate for cleanup).

### Recommended Roster & Hygiene Mitigations
1. **Expand `odv1_judge_order` (`alternate` list, DB-only change if `model_config` rows are active and posture-verified):** add non-Google, non-OpenAI seats (`grok`, `ember`, `glm_legal`, `ernie`, `hy4`, `hy4_flash`) so `ORDER0` holds >= 4 distinct non-debating families outside `google` and `openai` even when Google vs OpenAI debates (ensuring >= 1 reserve + >= 3 distinct alternates).
2. **Exclude `panel_reserve` from `ALT_ORDER` only when already promoted (or clearly document reserve-vs-alternate ordering):** note that if the reserve is *not* used at the panel, having it eligible as an alternate is desirable; only when `panel_reserve` *was* seated at `Panel Check` (and therefore sits in `G.bodies`) is it already filtered by `Alternate Build` / `Second Alternate?` (`!pay.some(q => q.judge_api_model === a.api_model)`). Surfacing the effective *distinct post-reserve alternate count* in `Init Seats` (e.g., `alt_pool_non_reserve = ALT_ORDER.filter(s => s !== panel_reserve)`) makes single-point exhaustion visible in logs.
3. **Optional preflight floor warning in `Init Seats` / `Review Notes`:** emit a visible warning when `panel_reserve === null` or `ALT_ORDER.filter(s => s !== panel_reserve).length < 2` (without changing fail-closed panel-of-3 enforcement).
