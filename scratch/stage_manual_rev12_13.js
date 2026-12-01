'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const SRC_DIR = path.resolve('inputs/manual_all_v341');
const OUT_DIR = path.resolve('candidate/manual_rev12_13_draft');

function readBase(file) {
  return fs.readFileSync(path.join(SRC_DIR, file), 'utf8');
}

function replaceOnce(text, find, repl, label) {
  if (typeof find === 'string') {
    const idx = text.indexOf(find);
    if (idx < 0) throw new Error(`[${label}] Missing string target: ${JSON.stringify(find.slice(0, 120))}`);
    if (text.indexOf(find, idx + find.length) >= 0) {
      throw new Error(`[${label}] Ambiguous string target: ${JSON.stringify(find.slice(0, 120))}`);
    }
    return text.slice(0, idx) + repl + text.slice(idx + find.length);
  }
  const gRe = new RegExp(find.source, find.flags.includes('g') ? find.flags : find.flags + 'g');
  const matches = [...text.matchAll(gRe)];
  if (matches.length !== 1) {
    throw new Error(`[${label}] Regex expected 1 match, got ${matches.length}: ${find}`);
  }
  return text.replace(find, repl);
}

function editLines(text, fn, label) {
  const lines = text.split('\n');
  const next = fn(lines.slice(), label);
  return next.join('\n');
}

function md5(s) {
  return crypto.createHash('md5').update(s, 'utf8').digest('hex');
}

const edits = {};

// 1. part_01.0.md
edits['part_01.0.md'] = (t) => {
  t = replaceOnce(
    t,
    /^- One n8n flow, ORACLE_DEBATE_V1 \(ODV1\), workflow `moMxiV4Irg1uRBZN`,[^\n]+$/m,
    '- One n8n main flow, ORACLE_DEBATE_V1 (ODV1), workflow `moMxiV4Irg1uRBZN` (495 nodes), on the n8n host and Supabase project in the register (`operational_doc §11`, Quick reference). Its error workflow is the Error Handler `v02XXRlIhoHzMTjJ`, which writes `debate_errors`. Production model calls run across all seven provider families (`anthropic`, `openai`, `gemini`, `grok`, `mimo`, `deepseek`, `openrouter`) through five active sub-workflows: `ODV1 Direct LLM Call` (`4mskYC013vUJARaE`, 11 nodes), `WALL-2024 Panel Judge Call` (`Y1VIsNB6KBrs1znP`, webhook `wall2024-panel-judge-call`, 13 nodes, `§10` PARALLEL JUDGES), `ODV1 Cure Call` (`c7366RPLb8vdMQg6`, 13 nodes, `§9` CURE CALLS), `WALL-2024 Early Alternate` (`SX4ZWtgHNs96uBOo`, 13 nodes, `§10`), and `ODV1 Alternate Pass` (`MqQHRl7mQQ0z8QdT`, 162 nodes, Round 2 alternate path and Panel Reserve fallback). Wait handles live runs sequentially and persists each row through Supabase RPCs (`§11`).',
    'part_01.0:flow'
  );
  return t;
};

// 2. part_03.0.md
edits['part_03.0.md'] = (t) => {
  t = replaceOnce(
    t,
    /^- Resolve Seats refuses a seat with no ACTIVE[^\n]+$/m,
    '- `Init Seats` optional run booleans and defaults: `question_trial` / `qr_enabled` (boolean, default `false` on fresh runs and regrades), `qr_follow` (boolean, default `false`; runs only when QA is enabled and `qr_follow: true`), `ply_resend` (boolean, default `false`; gates `ASK 654` PLY-only round regeneration in `D3B Build`/`D4B Build` while keeping PLY telemetry logged), `cure_trial_resend` (boolean, default `false`; skips panel LLM cure calls when a seat has 0 enforced K-defects), `lazy_accept` (boolean, default `true`; `Accept Build` probes only the top 3 seated primary panel candidates upfront and defers other seats to on-demand Lazy Accept nodes), `reread_enabled` (boolean, default `false`; short-circuits `E-REREAD` calls), and `e_one_enabled` (boolean, default `false`; suppresses `E-ONE` rows).\n' +
    '- Resolve Seats refuses a seat with no ACTIVE `model_config` row, no `api_model`, `max_tokens <= 0`, or no `family`; a debater of family `minimax`; a debater of family `mimo` with `max_tokens < 131072`; a panel judge or single judge whose family debates in this debate; or a panel judge whose model is the model of a debater (NO JUDGE RUNS A DEBATER\'S MODEL, §10). It requires the ACTIVE `luna` row (the enforcer model, `RS.enforcer`, §9); when a model of `luna`\'s family debates, it requires the backup enforcer seat\'s row (`glm`) instead and stops the run when that seat cannot enforce (THE ENFORCER IS NEVER OF A DEBATER\'S FAMILY, §10). `Accept Models` / `Resolve Seats` derive each seat\'s call family `fam` from `model_config.provider` (`google` -> `gemini`, `xai`/`x-ai` -> `grok`, `xiaomi` -> `mimo`, direct `openai`/`anthropic`/`deepseek`, else `openrouter`). Synthesis uses `deepseek_debate` (`active = true`, direct `deepseek` provider on `deepseek-flash`), while judge seat `deepseek` stays `active = false` (`Resolve Seats` falls back to `deepseek_debate` for legacy `ds` slot metadata when `deepseek` is absent). Standalone legacy per-stage workflows from ASK 480 remain superseded by the unified direct sub-workflows (`§1`, `§4`). No run starts after a `model_config` row fails validation.',
    'part_03.0:resolve'
  );
  return t;
};

// 3. part_04.0.md
edits['part_04.0.md'] = (t) => {
  t = replaceOnce(
    t,
    /^- ENGINE -> SEAT:[^\n]+$/m,
    '- ENGINE -> SEAT: each debater engine reads one `model_config` seat (map `ENG` in Init Seats; claude reads `claude_synthesis`; opus reads its own row). `Accept Models` / `Resolve Seats` derive each seat\'s call family `fam` from `model_config.provider` across all seven active families (`anthropic`, `openai`, `google` -> `gemini`, `xai`/`x-ai` -> `grok`, `xiaomi` -> `mimo`, `deepseek`, else `openrouter`). Anthropic debaters normalize `anthropic/<model>` (dots to hyphens, fail-closed on unknown shape) and log `[CACHE DIAG <round>: ...]`; all other direct providers route natively via `<Stage> Call direct` (`ODV1 Direct LLM Call`), `Enforcer`/`Close Batch Rest Direct openai`, or the direct-enabled judging/cure sub-workflows (`§1`), with OpenRouter fallback when `provider = \'openrouter\'`. Synthesis routes exclusively to `deepseek_debate` (`active = true`, direct `deepseek-flash`), judge seat `deepseek` stays `active = false`, `luna` (`openai` direct on `gpt-6-luna`) serves as `RS.enforcer` only (`§9`), and `opus` (`claude-opus-5-5`, direct `anthropic`) is admitted in `odv1_judge_order`, `odv1_record_panel_substitution`, and `dash_judge_lineup` (`§10`).',
    'part_04.0:engine_seat'
  );
  t = replaceOnce(
    t,
    /^- NO REASONING FIELD:[^\n]+$/m,
    '- NO REASONING FIELD: no call sets a reasoning, effort or thinking field for any model; every model runs at the provider\'s default. `ODV1 Direct LLM Call` (`Prepare Direct Request`), `WALL-2024 Panel Judge Call` (`Prepare PPJ Request`), `ODV1 Cure Call` (`Prepare Cure Request`), and `WALL-2024 Early Alternate` (`Prepare Early Alt Request`) recursively strip all forbidden §4 keys (`reasoning`, `effort`, `reasoning_effort`, `thinking`, `thinkingConfig`, `thinkingBudget`, `thinking_budget`, `budget_tokens`) from outbound request bodies and `generationConfig` before any HTTP call. When routing via OpenRouter fallback, parameter expressions pass a grok (`x-ai`) reply\'s `reasoning_details` back unchanged without setting any reasoning field. Token limits and temperature are not reasoning settings and stay as stored (`model_config.max_tokens`, e.g. `mimo` `131,072` on `Panel Build`/`Reserve Build`/`Accept Build`; MiMo is in no judge order, §10). Reasoning, effort and thinking settings change only on the operator\'s own instruction; no seat adds, removes or adjusts one for any model or call on its own reading, and a model that spends its output on reasoning is reported with its measured tokens and finish reason rather than re-tuned. (`Shared Library` `pkgJGR` rev 5 comments noting `"medium effort"` describe removed code.)',
    'part_04.0:noreasoning'
  );
  t = replaceOnce(
    t,
    /^- CACHING, every model:[^\n]+$/m,
    '- CACHING, every model: Anthropic debater rounds (`D1..C4`, `D2B..C4B`, `C3G`, `C4G`) carry `ephemeral` (5-minute default TTL) `cache_control` markers across system prompt (`__sysB`, split at Defense Discipline) and history (`__mk`, enforced at most 4 total breakpoints via `sanitizeAnthropicBreakpoints`); Anthropic judge, reserve, alternate and cure prompts (`Panel Build`, `Reserve Build`, `Alternate Build`, `Early Alternate Build`, `R2 Alternate Build`, `Prepare Direct Request` non-debater stages) carry `ephemeral` markers with `"ttl": "1h"`. OpenAI direct requests set `prompt_cache_retention: "24h"` and a 64-char `prompt_cache_key`, with `max_completion_tokens` and `temperature` omitted so reasoning models never fail with HTTP 400. OpenRouter fallback calls carry `WRAPPER_V1` (`session_id` = run token plus role so one run\'s calls stick to one provider cache, `z-ai` provider lock, `ephemeral` cache markers on system and longest user message for `meta/`, `qwen/`, `google/`, `anthropic/`, and `prompt_cache_key`/`prompt_cache_retention` stripped). DeepSeek caches on its own. The token columns record cache writes and reads as each provider reports them (§11, §13).',
    'part_04.0:caching'
  );
  t = replaceOnce(
    t,
    /^- RETRY:[^\n]+$/m,
    '- RETRY: debater round HTTP nodes (Anthropic direct and OpenRouter routes) run 3 tries, 5 s apart; direct provider sub-workflow HTTP calls use `continueRegularOutput` (`ODV1 Direct LLM Call`, `WALL-2024 Panel Judge Call`, `ODV1 Cure Call`, `WALL-2024 Early Alternate`); Fetch nodes run 3 x 3 s; Save to DB runs 4 x 5 s; Retrieve Held Conclusions runs 3 x 5 s and continues on error; Write Judgment 1-3, Write Enforcer Log and Derive Outcome run 3 x 3 s. Panel, reserve, cure and alternate calls carry no retry: a failed judge is replaced (§10). The enforcer model\'s calls are split and resent once when they fail (§9, THE SECOND READING and THE ENFORCER). When cloning a node, copy its node-level settings (`retry`, `executeOnce`, `onError`); they are not part of `parameters`.',
    'part_04.0:retry'
  );
  t = replaceOnce(
    t,
    /^- CALL FAMILIES:[^\n]+$/m,
    '- CALL FAMILIES & MULTI-TURN HISTORY: all seven provider families (`anthropic`, `openai`, `gemini`, `grok`, `mimo`, `deepseek`, `openrouter`) are active across debaters, judges, reserve, alternates, cures, send-back/gate/late-gate, question round, synthesis/verdict/diagnostic, and enforcers. In Main, `D1..C4`, `B`, `G` debater switches route `anthropic` (index 0) to direct Anthropic HTTP, `openrouter` (index 5) to OpenRouter HTTP, and `openai`/`gemini`/`grok`/`mimo`/`deepseek` (indices 1, 2, 3, 4, 6) to `<Stage> Call direct` (`ODV1 Direct LLM Call`, `4mskYC013vUJARaE`), which strips forbidden keys, normalizes provider models (`anthropic/` dots to hyphens, `deepseek-v4.1-flash-1017` -> `deepseek-flash`), translates native Gemini `contents`/`systemInstruction`, OpenAI `max_completion_tokens`, Anthropic `system` arrays, and `grok`/`deepseek`/`mimo` chat envelopes (`Normalize Direct Response` converts Gemini `candidates` and Anthropic `content` back to `.choices[0]` + `.model`). `D3`, `C3`, `D4`, and `C4` share unified `__ZH` multi-turn history handling native Gemini `contents` as well as `messages`, and `D4`/`C4` omit spurious trailing user turns on the close.',
    'part_04.0:families'
  );
  t = replaceOnce(
    t,
    /^  - CHALLENGER CACHE MARKERS \([^\n]+$/m,
    '  - CHALLENGER CACHE MARKERS (pkgCCM; C2 Build, C3 Build, C4 Build): `C2 Build` marks system + last user turn (`__mk`, 5-minute ephemeral TTL on direct Anthropic and OpenRouter); `C3 Build` (`__mk` last turn) and `C4 Build` (`__mk` penultimate turn) mark 5-minute ephemeral breakpoints on direct Anthropic, while OpenRouter `anthropic/` passes unedited `msgs` (`WRAPPER_V1` adds system + longest-user ephemeral markers). Limits: `C3G`/`C4G` no longer read that round\'s message write; `C2B`/`C3B`/`C4B Build` read system (and `C2B` first message) only.',
    'part_04.0:ccm'
  );
  t = replaceOnce(
    t,
    /(^  - ONE RETRY OF A FAILED CLOSE-GROUP REPLY[^\n]+\n)/m,
    (m) => m
      .replace(/Close Group Retry Call deepseek/g, 'Close Group Retry Call openrouter (`ODV1 Direct LLM Call`)')
      .replace(/Close Group Batch Call deepseek/g, 'Close Group Batch Call openrouter')
      .replace(/Close Enforcer Call deepseek, Anticheat Call deepseek, Assume Check Call deepseek/g, 'Close Enforcer Call openrouter, Anticheat Call openrouter, Assume Check Call openrouter'),
    'part_04.0:cgr'
  );
  t = replaceOnce(
    t,
    /(^  - TWO CONCURRENT ENFORCER BATCH GROUPS[^\n]+\n(?:[^\n]+\n)*)/m,
    (m) => m
      .replace(/G Batch Build -> G Batch Needed\? -> G Batch Call deepseek/g, 'G Batch Build -> G Batch Needed? -> Batch Split -> Batch Primer -> Batch Rest -> Group Batch Call openrouter')
      .replace(/X Call deepseek/g, 'X Call openrouter')
      .replace(/OpenRouter/g, 'OpenAI direct (`gpt-6-luna`) or OpenRouter fallback')
      .replace(/concurrent DeepSeek calls/g, 'concurrent enforcer calls (`RS.enforcer`)')
      .replace(/Group Batch Call deepseek/g, 'Group Batch Primer / Rest / Call')
      + '  - CACHE PRIMER PIPELINE (`Enforcer Batch Split` / `Close Batch Split` -> `Batch Primer` -> `Batch Rest Prep` -> `Batch Rest?` -> `Batch Rest Route` -> `Batch Rest Direct openai` / `Call openrouter` -> `Group Batch Call openrouter`): Item 0 runs sequentially first through `ODV1 Direct LLM Call` (`Primer`) to warm OpenAI 24h KV cache on the shared ~95k `rounds516` prefix, then Items 1..N fan out concurrently via direct OpenAI HTTP (`api.openai.com`) or OpenRouter fallback and reassemble in original order before `<Group> Group Batch Record`.\n',
    'part_04.0:batch'
  );
  t = replaceOnce(
    t,
    /^- TEMPERATURE:[^\n]+$/m,
    '- TEMPERATURE: debate rounds send none; panel and reserve judges send 0 for DeepSeek (`deepseek`), Grok (`grok` / `x-ai/`), and Gemini (`gemini` / `google/`) bodies (judge seat `deepseek` stays inactive, §3).',
    'part_04.0:temperature'
  );
  return t;
};

// 4. part_06.0.md
edits['part_06.0.md'] = (t) => {
  t = replaceOnce(
    t,
    /^- EXTRACT: empty text fails the round[^\n]+$/m,
    '- EXTRACT: empty text fails the round (`VALIDATION: ... returned no text: finish_reason=..; output_tokens=..; reasoning_tokens=..`); a length stop keeps the text and appends `[TRUNCATED: the provider reported the token limit -- raise max_tokens]`. When a first-pass round Extract carries that `[TRUNCATED:` marker, the round re-call builder (`D3B Build` and the sibling `*B Build` nodes `C1B`-`C4B`, plus `C3G Build` and `C4G Build`) skips firing a redundant continuation re-call at the same `max_tokens` so the first-pass truncated text goes straight to `Extract` and write-guard auto-quarantine without burning a second `finish_reason=length` call. A provider refusal (content filter, refusal field, Anthropic `refusal`, Gemini safety reasons) is a failed call, not a round. Direct provider replies (`anthropic`, `gemini`, `openai`, `grok`, `mimo`, `deepseek`) reach Extract already normalized into `.choices[0]` by `ODV1 Direct LLM Call` (`Normalize Direct Response`).\n' +
    '- `D3B Build` & `D4B Build` `ASK 654` PLY RESEND GATE (`ply_resend`, default `false`): `D3B Build` and `D4B Build` run `PLY.check` on Oracle debates and always store `press_layers` telemetry on the item. When `Init Seats.ply_resend !== true`, `PLY` items log as telemetry (`ASK 654 PLY telemetry only (ply_resend=false)`) and do not trigger a full-round regeneration on their own; `BAR.check`, `LAY.check`, and `ASK 628` (missing close `ANSWER` lines on `D4B`) still trigger re-call as before. Setting `ply_resend: true` re-enables PLY-driven re-calls.',
    'part_06.0:extract'
  );
  return t;
};

// 5. part_07.0.md
edits['part_07.0.md'] = (t) => {
  t = replaceOnce(
    t,
    /^- THE SINGLE JUDGE IS SWITCHED OFF \(pkgSJO; node SJ Off\):[^\n]+$/m,
    '- THE SINGLE JUDGE IS SWITCHED OFF (pkgSJO; node SJ Off): the single judge (second opinion) does not run. The synthesis still runs, forced to `deepseek_debate` (`deepseek-flash` direct via `deepseek` provider on `Synthesis Call direct` -> `ODV1 Direct LLM Call`, `Synthesis Judge Route` output `0`), independent of `single_judge`; that seat remains resolved for single-judge/diagnostic metadata. When single judge is active (`SJ On`), `Lazy Accept SJ *` checks/runs posture acceptance on demand before `Build Independent Verdict`, and `Verdict` / `Diagnostic` / `SJ Re-ask` route across all seven provider families via `ODV1 Direct LLM Call` (`Verdict Call direct`, `Diagnostic Call direct`, `SJ Re-ask Call openrouter`).',
    'part_07.0:sjo'
  );
  t = replaceOnce(
    t,
    /^  - SINGLE-JUDGE RE-ASK:[^\n]+$/m,
    '  - SINGLE-JUDGE RE-ASK: when the single judge\'s reply has no verdict, or a chain-mark line is absent under ODV1-A2, a single judge of any supported provider (`messages` or Gemini `contents`) is asked once more in its own conversation (`SJ Re-ask?` -> `SJ Re-ask Build` -> `SJ Re-ask Call openrouter` [`ODV1 Direct LLM Call`] -> `SJ Re-ask Pick` -> `Verdict Normalizer` -> `Extract Independent Verdict`). With no verdict, it rewrites the complete judgment and the re-ask reply is read. With chain marks absent, it writes only those lines, and they are added to the first reply. A failed or empty re-ask leaves the first reply. `Cure Check` records an `AUDIT v36 SJR` line (seat, model, what was missing, the outcome) in `review_notes`.',
    'part_07.0:reask'
  );
  t = replaceOnce(
    t,
    /^  - FULL RE-ASK ON MISSING COLLISION POINTS \(pkgSJF;[^\n]+$/m,
    '  - FULL RE-ASK ON MISSING COLLISION POINTS (pkgSJF; `SJ Re-ask?`, `SJ Re-ask Build`): on the single judge across any routed provider under `ODV1-A2`, `SJ Re-ask?` also fires when `Extract Independent Verdict` writes `"COLLISION MAP: NO COLLISION POINTS SECTION"` into `independent_verdict_raw`, and `SJ Re-ask Build` adds `"no COLLISION POINTS section"` to the miss list and forces `FULL` mode (`562`-char FULL ask vs `476`-char MARKS ask; `SJ Re-ask Pick` unchanged, at most once per run). Catches verdict-word declines with no rulings, JSON-wrapped judgments (`{"reasoning": ..., "verdict": ...}`, plain/fenced), and unread headings (`"4. COLLISION POINTS:"`). Leaves alone full judgments, partial judgments with `LIMITATION` + `COLLISION POINTS`, `"## COLLISION POINTS"`/`"**COLLISION POINTS:**"`/`"COLLISION POINTS: NONE"`, and panel judges. Limits: a second decline leaves the second reply whole (can lose chain marks); `"4. COLLISION POINTS:"` on an otherwise full judgment triggers a `FULL` re-ask; depends on the exact `"COLLISION MAP: NO COLLISION POINTS SECTION"` audit string.',
    'part_07.0:sjf'
  );
  return t;
};

// 6. part_09.0.md
edits['part_09.0.md'] = (t) => {
  t = replaceOnce(
    t,
    /^- CURE CALLS:[^\n]+$/m,
    '- CURE CALLS: every cure call and follow-up call goes through sub-workflow `ODV1 Cure Call` (`c7366RPLb8vdMQg6`, `§1`). Parent Execute Workflow nodes (`Cure Call openrouter`, `Panel Cure Call 1..3 openrouter`, `Alternate Call` / `Cure` / `FUM Call` nodes) send `route` (`CURE_FAMS = [\'deepseek\',\'openai\',\'gemini\',\'grok\',\'mimo\',\'openrouter\',\'__skip__\',\'anthropic\']`: `cure.skip ? 6 : cure.jidx` on Cure/Panel/Alternate paths), `body` (`cure.body` or `fum.body`), `parent_exec`, and `item`. Inside `ODV1 Cure Call`, `Prepare Cure Request` strips forbidden §4 keys and formats per-provider bodies, `Cure Call Route` dispatches `0..5, 7` across all seven live provider HTTP nodes (`deepseek`, `openai`, `gemini`, `grok`, `mimo`, `openrouter`, `anthropic`) and `6` to `Skip Return` (while `Provider Removed Stop` fails closed on unknown routes), and `Normalize Cure Response` converts Gemini/Anthropic envelopes to OpenAI `.choices[0]` shape. Under default `cure_trial_resend !== true` (`Init Seats`), `Panel Cure Needed?` and `Panel Cure Build 1..3` (`Shared Library` line 3333) skip LLM cure dispatch when a panel seat has 0 enforced LIVE/silent K-defects (`trial_only_skip: true`, `trial_skipped: true`), logging TRIAL rows cleanly with `drv_uncured = 0` (`Shared Library` lines 517, 519, 1055, 2000, 2002). Passing `cure_trial_resend: true` restores LLM cure asks for TRIAL-only items.',
    'part_09.0:curecalls'
  );
  return t;
};

// 7. part_09.1.md
edits['part_09.1.md'] = (t) => {
  t = replaceOnce(
    t,
    'The first call nodes (Judge Enforcer Call deepseek and its Alt and R2 Alt copies) carry no node retry; a failure is an output item.',
    'The first call nodes (`Judge Enforcer Call openrouter` via `ODV1 Direct LLM Call`, and its `Alt` and `R2 Alt` copies) carry no node retry; a failure is an output item.',
    'part_09.1:jecall'
  );
  t = replaceOnce(
    t,
    /Derived `pkgRCD` sync \(`6\.4e`\) also updates matching `RULING` cards \(`D<n> vs C<m>`, `P<n>`, `KEYSTONE` even when its underlying collision was retracted earlier at Cure `K-G4`, and `Premise N` scanning verses across the full premise segment\) plus `APPLIED:` tails \(preserving trailing clauses and `Premise`\/`Link`\/`Dn`\/`Cn BROKEN` prefixes\) with deduplicated `sids`\./,
    'Derived `pkgRCD` sync (`6.4e`, `Shared Library` lines 1458, 1468, 1477) also updates matching `RULING` cards (`D<n> vs C<m>`, `P<n>` with comma/space separators and parenthesized suffixes like `(Commitment 7)` plus bare `D<n> vs C<m>` without `P<n>`, rejecting composite `KEYSTONE:` lines; `KEYSTONE` even when its underlying collision was retracted earlier at Cure `K-G4`; and `Premise N` scanning verses across the full premise segment) plus `APPLIED:` tails (syncing both straight `\'s` and curly `\u2019s` possessives, preserving trailing clauses and `Premise`/`Link`/`Dn`/`Cn BROKEN` prefixes) with deduplicated `sids`; `pkgRFL` skips forcing `D<k> vs C<m>` back to `FORCED` when a `G3F` or send-back/gate change already moved `D<k>` off `LINK BROKEN`.',
    'part_09.1:64e'
  );
  t = replaceOnce(
    t,
    /Panel Cure Check -> Enforcer Build -> Enforcer Needed\? -> Enforcer Call deepseek -> Enforcer Record -> Alternate Needed\?\./,
    'Panel Cure Check -> Enforcer Build -> Enforcer Needed? -> Enforcer Group Batch (`Enforcer Batch Split` -> `Enforcer Batch Primer` -> `Batch Rest` -> `Enforcer Group Batch Call openrouter`) -> Enforcer Record -> Alternate Needed?. All judge enforcer, retry, resend, send-back, gate, and late-gate LLM calls route through `ODV1 Direct LLM Call` (`4mskYC013vUJARaE`, with OpenAI direct HTTP on `Enforcer Batch Rest Direct openai`), and `Send Back Build`, `Gate Build`, and `Late Gate Build` handle Gemini `body.contents` uniformly alongside `messages` (`Shared Library` lines 2401, 2927, 2958, 3489).',
    'part_09.1:enforcer'
  );
  t = replaceOnce(
    t,
    /On each of the four retry paths \(Enforcer, Judge Enforcer, Alt Judge Enforcer, R2 Alt Judge Enforcer\): P Retry Call deepseek feeds the Code node "P Resend Build", which lists retry halves whose reply has no choices with the same request body \(else one item with ers_resend false\)\. "P Resend Needed\?" sends them to HTTP node "P Resend Call deepseek" \(copy of Retry Call\)/,
    'On each of the four retry paths (Enforcer, Judge Enforcer, Alt Judge Enforcer, R2 Alt Judge Enforcer): `P Retry Call openrouter` (`ODV1 Direct LLM Call`) feeds the Code node `"P Resend Build"`, which lists retry halves whose reply has no choices with the same request body (else one item with `ers_resend` false). `"P Resend Needed?"` sends them to `"P Resend Call openrouter"` (`ODV1 Direct LLM Call`)',
    'part_09.1:retry'
  );
  return t;
};

// 8. part_09.2.md
edits['part_09.2.md'] = (t) => {
  t = replaceOnce(
    t,
    'Close Enforcer Build -> Close Enforcer Needed? -> Close Enforcer Call deepseek -> Close Enforcer Record',
    'Close Enforcer Build -> Close Group Batch (`Close Group Batch Needed?` -> `Close Batch Split` -> `Close Batch Primer` -> `Close Batch Rest` -> `Close Group Batch Call openrouter`) -> Close Enforcer Record',
    'part_09.2:close_flow'
  );
  t = replaceOnce(
    t,
    'CONTRADICTIONS A JUDGE FINDS: Judge Contradiction Build -> Needed? -> Call deepseek -> Record',
    'CONTRADICTIONS A JUDGE FINDS: Judge Contradiction Build -> Needed? -> Judge Contradiction Call openrouter (`ODV1 Direct LLM Call`) -> Record',
    'part_09.2:jcon_flow'
  );
  return t;
};

// 9. part_09.3.md
edits['part_09.3.md'] = (t) => {
  t = replaceOnce(
    t,
    /\*\*Second reading \(E-REREAD\):\*\* Send Back Record -> Reread Build -> Reread Needed\? -> Reread Call openrouter -> Reread Record -> Gate Build \(the same pattern on the Alt and R2 Alt paths\)\./,
    '**Second reading (E-REREAD):** Send Back Record -> Reread Build -> Reread Needed? -> Reread Call openrouter (`ODV1 Direct LLM Call`) -> Reread Record -> Gate Build (the same pattern on the Alt and R2 Alt paths). Under default `reread_enabled !== true` (`Init Seats`), `Reread Build`, `Alt Reread Build`, and `R2 Alt Reread Build` (`Shared Library` line 3910) short-circuit immediately with `rr_skip: true` (`"E-REREAD gated off by reread_enabled=false (REV13 Option 1)"`); pass `reread_enabled: true` to run `E-REREAD`.',
    'part_09.3:reread'
  );
  return t;
};

// 10. part_09.6.md
edits['part_09.6.md'] = (t) => {
  t = replaceOnce(
    t,
    'All 16 child library readers (`R2 Alternate Build`, `R2 Alternate Merge Seat`, `R2 Alt Judge Enforcer Build`, `R2 Alt Judge Enforcer Record`, `R2 Alt Send Back Build`, `R2 Alt Send Back Record`, `R2 Alt Reread Build`, `R2 Alt Reread Record`, `R2 Alt Gate Build`, `R2 Alt Gate Record`, `R2 Alt Late Gate Build`, `R2 Alt Judge Enforcer Retry Build`, `R2 Alternate Payloads`, `R2 Alternate Cure Build`, `R2 Alternate Cure Normalize`, `R2 Alternate Merge`) load `$(\'Alternate Pass In\').first().json.pass.lib`',
    'All 18 child library readers (`R2 Alternate Build`, `R2 Alternate Merge Seat`, `R2 Alt Judge Enforcer Build`, `R2 Alt Judge Enforcer Record`, `R2 Alt Send Back Build`, `R2 Alt Send Back Record`, `R2 Alt Reread Build`, `R2 Alt Reread Record`, `R2 Alt Gate Build`, `R2 Alt Gate Record`, `R2 Alt Late Gate Build`, `R2 Alt Judge Enforcer Retry Build`, `R2 Alternate Payloads`, `R2 Alternate Cure Build`, `R2 Alternate Cure Normalize`, `R2 Alternate Merge`, `R2 Lazy Accept Alt Check`, `R2 Lazy Accept Alt Merge`) load `$(\'Alternate Pass In\').first().json.pass.lib`',
    'part_09.6:childreaders'
  );
  return t;
};

// 11. part_09.7.md
edits['part_09.7.md'] = (t) => {
  t = replaceOnce(
    t,
    'the 17 enforcer HTTP nodes post to `openrouter.ai` with the OpenRouter credential (same prompts, temperatures, `max_tokens >= 16,000` or `8,000`, no reasoning/effort field; Record nodes read `choices[0].message.content`). Unchanged: the 24 other HTTP nodes using the `deepseek` seat (synthesis, independent verdict, diagnostic, round calls + B/G calls, Panel Reserve, Panel Judge 1 retry, Accept/Return), and `"deepseek"` in node names (preserving `$()` refs).',
    'enforcer calls execute through `ODV1 Direct LLM Call` (`4mskYC013vUJARaE`) and `Enforcer`/`Close` Batch Primer/Rest nodes (`gpt-6-luna` via direct OpenAI `api.openai.com` or `glm` fallback via OpenRouter, `max_completion_tokens`/`max_tokens >= 16,000` or `8,000`, zero forbidden reasoning/effort fields; Record nodes read `choices[0].message.content`). Synthesis routes exclusively to `deepseek_debate` (`deepseek-flash` direct via `Synthesis Call direct`), while single judge, debaters, panel/reserve/alternates and cures resolve via their seat\'s `model_config.provider` (`§4`); node names carrying `"deepseek"` preserve existing `$()` refs.',
    'part_09.7:enforcer_http'
  );
  t = replaceOnce(
    t,
    /(^  - THE DEEPSEEK STEPS ARE REMOVED \(ASK 458, ASK 459, ASK 460, ASK 461;[\s\S]*?)(?=^  - THE ENFORCER MODEL SEES JUDGES AS)/m,
    '  - DIRECT PROVIDER ROUTES RESTORED ACROSS ALL WORKFLOWS (superseding ASK 458-461 removals; Main `moMxiV4Irg1uRBZN`, `ODV1 Direct LLM Call` `4mskYC013vUJARaE`, `WALL-2024 Panel Judge Call` `Y1VIsNB6KBrs1znP`, `ODV1 Cure Call` `c7366RPLb8vdMQg6`, `WALL-2024 Early Alternate` `SX4ZWtgHNs96uBOo`, and `ODV1 Alternate Pass` `MqQHRl7mQQ0z8QdT`; node counts in §1): all seven provider families (`anthropic`, `openai`, `gemini`, `grok`, `mimo`, `deepseek`, `openrouter`) are active again via native endpoints and credentials with unified response normalization (`.choices[0]`), while unknown/unmapped routes fail closed (`Provider Removed Stop` / `Provider Removed Reply`). `deepseek_debate` is active (`deepseek-flash`, direct `deepseek` provider) for Synthesis while judge seat `deepseek` stays `active = false`.\n',
    'part_09.7:deepseek_restored'
  );
  return t;
};

// 12. part_10.0.md
edits['part_10.0.md'] = (t) => {
  t = replaceOnce(
    t,
    /^- JUDGE ORDER:[^\n]+$/m,
    '- JUDGE ORDER: `ORDER0` in Init Seats, which is the panel list followed by the alternate list of the table `odv1_judge_order` (the entry THE JUDGE ORDER IS A TABLE in this section; `odv1_judge_order` table is the single home for the live seat list, §0(5b)), filtered to the seats that accepted the agreement (§8). The PANEL ORDER is that order without the seated engines, without `NOT_PANEL` (`qwen`, md_notes_rulings 362, time rule; `deepseek`, which judges nowhere, md_notes_rulings 421), without a seat of the same `FAM_PANEL` family as a debater (`sol` and `chatgpt` are both `openai`), and without a seat whose model is the model of a debater (NO JUDGE RUNS A DEBATER\'S MODEL in this section). The panel is the first three of the panel order; the RESERVE is the fourth free non-`jfl_moved` non-time-removed seat (`ASK 629`), else no reserve. `qwen` stays in `ORDER0` (`NOT_PANEL` keeps it off every seat); `glm_flash` is inactive while `glm` is active, and `glm`, `opus`, and `grok` are admitted in `odv1_record_panel_substitution`\'s seat list (`v_seats`). Record Alternates (`odv1_record_panel_alternates`) records each seated alternate (routing natively across active providers via `ODV1 Direct LLM Call` / `ODV1 Alternate Pass`); G1, G-SAME, G2, G3, MiniMax and the model match still apply. A pool model already offered to an earlier removed seat is not offered again; `Build Save Body` writes one review line per removed seat that ends with no alternate. The single judge and the diagnostic use the first free seat that is not time-removed, not of a debater\'s family and not `sonnet` (Synthesis always routes directly to `deepseek_debate` on `deepseek-flash`, §7). Claude judges as the `sonnet` alternate, and sits on a debate with a Claude debater only when both debaters are Claude and neither runs `sonnet`\'s own model; the enforcer model is `luna` (§9, `RS.enforcer` only; removed from `odv1_judge_order`), or backup `glm` when a model of `luna`\'s family debates (`THE ENFORCER IS NEVER OF A DEBATER\'S FAMILY`). `panel_expected` is the three seats, sorted.',
    'part_10.0:judge_order'
  );
  t = replaceOnce(
    t,
    /the list holds qwen4max \(ASK 594\), neon \(ASK 623\), opus and luna\./,
    'the list (`odv1_record_panel_substitution`, `v_seats`) holds `qwen4max` (ASK 594), `neon` (ASK 623), `opus`, `grok`, `glm`, and all active order seats (query `odv1_record_panel_substitution` for the full array, §0(5b)).',
    'part_10.0:reserve_list'
  );
  t = replaceOnce(
    t,
    /^- PARALLEL JUDGES:[^\n]+$/m,
    '- PARALLEL JUDGES: Panel Judges Prep puts out one item per slot with a one-use nonce and without the request body across all seven families (`P1 = P23 = ["deepseek","openai","gemini","grok","mimo","openrouter","anthropic"]`). Panel Judges Parallel builds each request body on the fly (appending Question Round text after `DEBATE TRANSCRIPT` via `qrAdd`, applying `WRAPPER_V1` when `ppj_provider === "openrouter"`, preserving Anthropic `1h` TTL cache markers and Gemini `contents`), and posts to `WALL-2024 Panel Judge Call` (`Y1VIsNB6KBrs1znP`, `§1`: `Prepare PPJ Request`, `Provider Route` across all 7 native/OpenRouter HTTP nodes, `Provider Removed Reply`, `Wrap`, `Store Reply`). `Reserve Route` sends OpenRouter reserve calls to `Panel Reserve openrouter` and direct-provider reserve calls to `Panel Reserve direct` (`ODV1 Direct LLM Call`), both registered in `RESERVE_NODES` (`Shared Library` line 2298). The main flow waits 15 s at a time and polls `ppj_status` until every slot has a reply or an error, then reads them (`ppj_get`); `Collect` hands each slot\'s reply on in the form the Panel Judge nodes gave it. No HTTP call is held open while a judge answers.',
    'part_10.0:ppj'
  );
  t = replaceOnce(
    t,
    /^    - Seat rows & behaviors:[^\n]+$/m,
    '    - Seat rows & behaviors: active seats resolve their provider through `model_config.provider` (`openai` for `sol`, `sol62`, `chatgpt`, `luna`; `google`/`gemini` for `gemini`, `hydrogen`, `argon`, `neon`; `anthropic` for `opus`, `claude_synthesis`; `xai`/`grok` for `grok`; `openrouter` fallback for `qwen4max`, `spark`, `glm`, etc.). Specifically: `grok` (`grok-4.7`, direct `xai`, `64000`, seated in `odv1_judge_order` and admitted in `odv1_record_panel_substitution`), `argon` (`gemini-4-argon`, `64000`), `hydrogen` (`gemini-4-hydrogen`, `131,072`; `<round>B Build` skips re-calling an already `[TRUNCATED:` round, §6), `gemini` (`gemini-3.8-flash`), `spark` (`meta/muse-spark-1.3`, `openrouter`, `64000`, also debater), `qwen4max` (`qwen/qwen4-max`, `openrouter`, `131,072`, also debater; in `D3 Build` and `D4 Build`, `__ZH` serves prior-round turns across all providers including Gemini `contents`), `opus` (`claude-opus-5-5`, direct `anthropic`, `64000`, active debater, reserve, and alternate admitted in `odv1_judge_order`, `odv1_record_panel_substitution`, and `dash_judge_lineup`), and `luna` (`gpt-6-luna`, direct `openai`, `64000`, active enforcer `RS.enforcer` only; removed from `odv1_judge_order` alternates). Round 1 alternate step offers one alternate per removed seat; Round 2 (`Second Alternate?`) caps at two. Active `900 s` limit and §4 no-reasoning-field stripping apply. `Accept Build` fails closed if any candidate lacks an active `model_config` row. `odv1_record_panel_alternates` admits any active `engine` seat under family/same-model/G2/G3/MiniMax checks (`mimo` never sits as alternate). `pkgRME` was superseded by restoring `ember`, and `ember` was subsequently removed again (`ASK 437`).',
    'part_10.0:seat_behaviors'
  );
  t = replaceOnce(
    t,
    /\(`JFAM\*` maps to `openrouter`\)/,
    '(`JFAM` derives from `model_config.provider`, §3)',
    'part_10.0:jfam_legacy'
  );
  t = replaceOnce(
    t,
    /Unchanged: historical display-sort lists in `dash_odv1_debates`\/`dash_odv1_judges`, comment in `odv1_record_panel_alternates`, and past rows\. Under saved order, OpenAI-vs-Google pairings \(`chatgpt`\/`sol62` vs `gemini`\/`hydrogen`\/`neon`\) seat `spark`, `qwen4max`, `sonnet` with no reserve\/alternate\./,
    'Unchanged: historical display-sort lists in `dash_odv1_debates`/`dash_odv1_judges`, comment in `odv1_record_panel_alternates`, and past rows. `sonnet` remains in `odv1_judge_order` alternates (`luna` was removed from `odv1_judge_order`, `grok` added to `odv1_judge_order`, §0(5b)), and `opus` and `grok` are admitted in `odv1_record_panel_substitution` (`opus` also in `dash_judge_lineup`).',
    'part_10.0:haiku_sonnet'
  );
  t = replaceOnce(
    t,
    'OpenRouter map, same-model) and must stay synced.',
    '`JFAM_OR`/provider map, same-model) and must stay synced (including `opus` and `grok` parity with `odv1_record_panel_substitution`).',
    'part_10.0:lineup_map'
  );
  t = replaceOnce(
    t,
    /^  - THE ENFORCER IS NEVER OF A DEBATER'S FAMILY \(`ASK 608`[^\n]+$/m,
    '  - THE ENFORCER IS NEVER OF A DEBATER\'S FAMILY (`ASK 608`; ruling `537`; `Resolve Seats`): `luna` enforces (`openai` direct on `gpt-6-luna` via Batch Primer / `ODV1 Direct LLM Call`) unless `luna`\'s family (`openai`) debates, in which case backup seat `glm` enforces (`RS.enforcer`, `RS.enforcer.fam`, `enforcer_barred`, execution custom data `enforcer_seat`, omitted from alternates). Fails closed if the backup seat lacks an active `model_config` row, shares a debater\'s family, or sits on panel/reserve/single-judge.\n' +
    '  - LAZY ACCEPT & DIRECT SUB-WORKFLOW ROUTING (`Accept Build`, `lazy_accept` default `true`): when `lazy_accept !== false`, `Accept Build` asks only the first 3 seated primary panel candidates upfront; unasked seats accept on demand only if reached, through `Lazy Accept SJ *` (before `Build Independent Verdict`), `Lazy Accept Reserve *` (after `Panel Check` if reserve is needed), `Lazy Accept Early Alt *` (top 2 alternate candidates when Early Alternate runs), `Lazy Accept Alt *` (before `Alternate Pass Call`), and child `R2 Lazy Accept Alt *` (inside `ODV1 Alternate Pass`, `§1`). `WALL-2024 Early Alternate` (`SX4ZWtgHNs96uBOo`) and `ODV1 Alternate Pass` (`MqQHRl7mQQ0z8QdT`) support all seven provider families natively via `fam` (`ODV1 Direct LLM Call` + Gemini `contents` + Anthropic `1h` cache).',
    'part_10.0:lazy_accept'
  );
  t = replaceOnce(
    t,
    /and alternates in `odv1_judge_order` \(`FAM_PANEL: google`, `JFAM\*: openrouter`, `odv1_record_panel_substitution` holds both; `gemini_deb` remains inactive and unread; no reasoning\/effort field set, §4\)/,
    'and seats in `odv1_judge_order` (`hydrogen` panel, `neon` alternate; `odv1_judge_order` is live home, §0(5b); `FAM_PANEL: google`, `JFAM` derived from `model_config.provider` (`gemini`), `odv1_record_panel_substitution` holds both alongside `opus` and `grok`; `gemini_deb` remains inactive and unread; no reasoning/effort field set, §4)',
    'part_10.0:neon_jfam'
  );
  return t;
};

// 13. part_11.0.md
edits['part_11.0.md'] = (t) => {
  t = replaceOnce(
    t,
    /^- `model_prices` \(table, pkgRCS; created with row-level security on and 3 rows\): one row per model, columns `model`, `input_per_m`[^\n]+$/m,
    '- `model_prices` (table, `pkgRCS`; RLS enabled with no policies): single home for model billing rates (`model`, `input_per_m`, `cache_read_per_m`, `cache_write_5m_per_m`, `cache_write_1h_per_m`, `output_per_m` USD per million tokens, `peak_mult`, `peak_utc_hours`, `source`, `as_of`), seeded with 13 active models (`claude-opus-5-5`, `claude-sonnet-5-5`, `deepseek-flash`, `gpt-6.1-sol`, `gpt-6.2-sol`, `gpt-6.1-terra`, `gpt-6-luna`, `gemini-4-hydrogen`, `gemini-4-argon`, `gemini-4-neon`, `gemini-3.8-flash`, `grok-4.7`, `mimo-v2.6-pro`); query `model_prices` directly for current rates (`§0(5b)`). `record_debate_row_tokens` (`SECURITY DEFINER`) reads it to price direct-provider or unbilled calls; a model with no row gets NULL price, never 0 (`§13`, `§17`).',
    'part_11.0:model_prices'
  );
  t = replaceOnce(
    t,
    /^    - EXECUTE is revoked from PUBLIC, anon and authenticated on the nine engine write functions:[^\n]+$/m,
    '    - EXECUTE is revoked from PUBLIC, `anon`, and `authenticated` on the engine write/order functions (`record_debate_row`, `record_debate_row_tokens`, `record_debate_judgment`, `derive_debate_outcome`, `odv1_record_panel_substitution` updated to admit `opus` and `grok`, `dash_judge_lineup` updated to admit `opus`, `odv1_record_panel_alternates`, `record_enforcer_log`, `record_replay_judgments`, `odv1_mark_grading_failed`); `postgres`, `service_role`, and `lab_seat` keep EXECUTE. `record_debate_row_tokens(p_run_token text, ...)` normalizes model IDs (strips `models/` and provider prefixes `openai/`|`google/`|`anthropic/`|`x-ai/`|`xiaomi/`|`deepseek/`, maps `claude-<name>-X.Y` -> `claude-<name>-X-Y`, longest-prefix matches dated snapshots against `model_prices`) and ignores anomalous OpenRouter `$0` billed `b` fields when nonzero tokens exist so billing falls back to `model_prices`. `odv1_mark_grading_failed`\'s pg_cron watchdog runs as `postgres`; `d5_selftest` (`SECURITY INVOKER`) fails if run as `anon`.',
    'part_11.0:grants_tokens'
  );
  t = replaceOnce(
    t,
    /^  - GPT-6\.2-SOL IS NOT ROUTED TO AZURE[^\n]+$/m,
    '  - GPT-6.2-SOL AZURE EXCLUSION (`ASK 484`): when `gpt-6.2-sol` routes via OpenRouter fallback wrappers, `WRAPPER_V1` injects `{provider:{ignore:["azure"]}}`; on direct OpenAI routing (`openai` provider) it calls `api.openai.com` directly without OpenRouter routing headers.',
    'part_11.0:gpt62'
  );
  return t;
};

// 14. part_11.1.md
edits['part_11.1.md'] = (t) => {
  t = replaceOnce(
    t,
    /    - ASK 530, THE ENFORCER ENGAGES THE ANSWER ROWS \(TRIAL, record only; Shared Library lines 3057 and 3457, both copies\): the E-COL item carries THE ANSWER'S ROWS and a TRIAL QUESTION, and E-ONE rows are record only\./,
    '    - ASK 530, THE ENFORCER ENGAGES THE ANSWER ROWS (TRIAL, record only; Shared Library lines 3057 and 3457): the E-COL item carries THE ANSWER\'S ROWS and a TRIAL QUESTION, and E-ONE rows are record only. `E-ONE` row emission on `Shared Library` line 3457 is gated OFF by default unless `Init Seats` receives `e_one_enabled: true`.',
    'part_11.1:eone'
  );
  t = replaceOnce(
    t,
    /    - ASSUMPTION VERSE READER \(Assume Check Build, vp524Verses\):[^\n]+$/m,
    '    - ASSUMPTION VERSE READER (`Assume Check Build`, `vp524Verses` & `Assume Check Record`, `vp4Code`): extracts both `Reference: "quote"` and markdown-wrapped or inline parenthetical `"quote" (Reference)` forms (with optional `[L1]` to `[L4]` layer tag), captures `[L2]`/`[L3]` supporting spans (`l2_l3` up to `PROVEN IN`) plus a deduplicated `[L2] LEXICON ENTRIES` header for each call, hoists `press_lex` safely, checks `LQ` against both KJV verse text and listed `[L2]` lexicon glosses (`case_quotes`, `acx.vq`, `press_vq`), and runs per-clause scatter detection in `vp4Code` returning `NAMES SCATTERED` when proper names span separate clauses without both standing inside one clause (`DG-61` `"NO NAMES"` preserved; `(Ref; Ref2)` binds the first reference only).',
    'part_11.1:assume_vp4'
  );
  // Append concise note for 6.4e/pkgRFL and Panel Tokens $0 OpenRouter bug guard right at end of part_11.1
  if (!t.includes('Panel Tokens` (Shared Library line 3877)')) {
    t = t.trimEnd() + '\n' +
      '    - DERIVED COUNT & RULING CARD SYNC DEDUP (`6.4e`, `pkgRCD`, `pkgRFL`; `Shared Library` lines 1458, 1468, 1477): see `§9` (`SEND-BACK AND APPLY`) for `P<n>` / bare `D<n> vs C<m>` matching, curly `\'s` `APPLIED:` tail sync, and `pkgRFL` skipping re-force after `G3F` or gate/send-back flips.\n' +
      '    - PANEL TOKENS `$0` OPENROUTER COST GUARD (`Shared Library` line 3877): treats `u.cost <= 0` (or `null`) on nonzero-token OpenRouter responses as unbilled (`f = \'other\'`, omitting `b`) so `record_debate_row_tokens` falls back to `model_prices`, while preserving BYOK `cost_details.upstream_inference_cost` and true zero-token responses.\n';
  }
  return t;
};

// 15. part_13.0.md
edits['part_13.0.md'] = (t) => {
  t = replaceOnce(
    t,
    /^  - \*\*Collector & Flow:\*\*[^\n]+$/m,
    '  - **Collector & Flow:** `Panel Tokens` and `Salvage Tokens` are stubs rebuilding `Shared Library` entry `Panel Tokens` (`lines 3859..3882`, static `132` unique `$()` stub headers covering all Main direct/primer/rest/lazy-accept/cure nodes), and `Build Save Body` (`__normU` + `__L` lookup across `D1..C4 Extract`, `Synthesis`/`Verdict`/`Diagnostic Normalizer`, `Cure Call openrouter`, `Lazy Accept SJ Call`, `Lazy Accept SJ Return Call`) totals pre-panel tokens cleanly. Collects per-call `{node, item, model, family, i, cr, w5, w1, o, b}` deduplicated by response id (`pkgEAC` adds stored `Get Early Alternate` rows including `usageMetadata`; Main direct/primer/rest/lazy-accept calls and Child `ODV1 Alternate Pass` Round 2 usage including `R2 Lazy Accept Alt Call` via `Alternate Pass Out` `__a379_nodes` are read across all `139` `__CL` entries (`128` Main `$()` + `11` Child `__A379`, `Shared Library` line `3870`); batch nodes `Close Group Batch Call openrouter` / `Enforcer Group Batch Call openrouter` stay omitted to avoid double-counting already costed ids). OpenRouter `b` = `usage.cost` + (`is_byok ? cost_details.upstream_inference_cost : 0`), except `Shared Library` line 3877 marks `u.cost <= 0` (or `null`) with nonzero tokens as unbilled (`f = \'other\'`, `b` omitted) so pricing falls back to `model_prices`; uncached input `i` (`ASK 632`): `prompt - cr - w5`, falling back to `Math.max(0, prompt - cr)` with `ov:1` when `w5 > 0 && w5 === cr` or remainder `< 0` (`cr`/`w5` stored unchanged). Collector runs inside `try`; `Write Tokens` passes `p_calls` to `record_debate_row_tokens`; `Plain Rule Lines` prints `"Cost of this run"` from `Get Row` (total, billed/estimated parts, per-model rows).',
    'part_13.0:collector'
  );
  t = replaceOnce(
    t,
    /^  - \*\*Database \(`model_prices` & `record_debate_row_tokens`\):\*\*[^\n]+$/m,
    '  - **Usage Normalization & Database (`model_prices` & `record_debate_row_tokens`):** `Panel Tokens` and `Build Save Body` normalize all native envelopes: Anthropic `input_tokens` + `cache_creation_input_tokens` + `cache_read_input_tokens`; Gemini `usageMetadata` with `cachedContentTokenCount` clamped cleanly (`Math.max(0, promptTokenCount - cachedContentTokenCount)`) and `candidatesTokenCount + thoughtsTokenCount`; DeepSeek `prompt_cache_miss_tokens + prompt_cache_hit_tokens`; OpenAI/Grok/MiMo `prompt_tokens` / `cached_tokens`. `record_debate_row_tokens(p_run_token text, ...)` normalizes model names against `model_prices` (`§11`) and ignores anomalous `$0` billed flags when nonzero tokens exist (`NULL` if unpriced, never `0`; 5-arg call backward-compatible). Limits: no hardcoded prices here (`model_prices` table is single home, `§0(5b)`); DeepSeek peak ignores Chinese public holidays and unknown call times default to peak; Anthropic 5m/1h writes priced separately; repeated node runs read last execution only; legacy 4 token totals remain unchanged.',
    'part_13.0:db'
  );
  return t;
};

// 16. part_14.0.md
edits['part_14.0.md'] = (t) => {
  t = replaceOnce(
    t,
    /^    - Switches & Order: runs on fresh runs unless[^\n]+$/m,
    '    - Switches & Order: OFF by default on both fresh runs and regrades (`Init Seats`: runs only when `question_trial === true` or `qr_enabled === true`); `qr_follow` is likewise OFF by default and runs only when QA is enabled AND `qr_follow === true`. When enabled, after `Panel Build` / `Reserve Build`, each of the 3 panel judges puts 1 question to each debater (`Q1`-`Q6`), debaters answer (`defender` then `challenger`, <= 250 words across all seven provider families via `ODV1 Direct LLM Call`; when both debaters share a provider route, `QR Answer D/C Build` and `Done` batch `D+C` concurrently with `batch:true` and `precomputed:true` on `C`), and every judge reads all Q&As before judging.',
    'part_14.0:switches'
  );
  t = replaceOnce(
    t,
    /^    - Block & Reach \(`QR Merge`\): inserts[^\n]+$/m,
    '    - Block & Reach (`QR Merge` & `qrAdd`): `qrAdd()` appends `=== QUESTION ROUND === ... === END QUESTION ROUND ===` **after** `DEBATE TRANSCRIPT` (`ins()` appends at the end of the transcript user message rather than prepending, preserving upstream prompt-cache prefixes) uniformly across all 12 sites (`Panel Check`, `QR Merge`, `QR Follow Build`, `Reserve Build`, `QR Follow Final`, `Alternate Pass Call`, and all 7 `Shared Library` + 2 `MAP` copies), supporting Gemini `body.contents`, Anthropic block arrays, and OpenAI/direct string `messages`, with the rule `"Each answer explains only the passage it quotes and is read with the round it came from, as an explanation of that passage. Every quotation you write in your lines, and every concession you count, comes from the eight rounds of the transcript ([CR1] to [DR4]): an answer is never quoted as a round, and a concession is counted only where a round makes it."` Persists across send-back, gate, late gate, cures 1-3, reserve, engine/child alternates, and panel check; Question Round debater and judge calls dispatch across all seven provider families via `ODV1 Direct LLM Call` (`4mskYC013vUJARaE`).',
    'part_14.0:qradd'
  );
  t = replaceOnce(
    t,
    /^    - Continuation Pass \(`qr_follow`, on whenever[^\n]+$/m,
    '    - Continuation Pass (`qr_follow`, OFF by default; active only when QA is enabled and `qr_follow === true`; `QR Follow Build`/`Ask`/`Final`, `QR Follow D`/`C` Route/`direct`/`openrouter`, using the same same-route `D+C` concurrent batching on `QR Follow D/C Build` and `Done`): routes all seven provider families (`fam`) across `ODV1 Direct LLM Call` supporting both `messages` and Gemini `contents`; after reading the 6 answers, each judge may put <= 1 continuation (`Q7+`, `"FOLLOW-UP to Q<n>"`, non-contradiction candidate) per debater on ANOTHER judge\'s question, quoting >= 8 verbatim chars from that question or its passage (`Your answer to Q<n> did not answer: "<the words>". Please explain that part.`); `NONE` asks nothing. `qfCheck` (`ASK 645`, identical in `QR Merge`, `QR Follow Build`, `QR Follow Final`) drops & records without return: own-question, wrong-debater, unanswered-question, continuation-of-continuation, 2nd-to-same-debater, unfound words, or whole-question restatement (case/space/quotes normalized, trailing punctuation ignored; parts of question or full quoted passage pass). Pass faults keep first pass intact and record skip; judge answers that continue the contradiction check follow §9 (`E-CLOSECON`). Limits & cost: `Judge Enforcer Build` and single judge never see the block; answers never count as rounds; ~`0.35`-`0.6M` added input tokens + up to 3 judge and 6 answer calls when enabled.',
    'part_14.0:qrfollow'
  );
  return t;
};

// 17. part_15.0.md
edits['part_15.0.md'] = (t) => {
  t = replaceOnce(
    t,
    /checking every internal `§N` and cross-manual `operational_doc §N` reference against live section headings plus `Shared Library` header sha and line-count parity \(non-zero exit on any missing section or hash mismatch\)\./,
    'checking every internal `§N` and cross-manual `operational_doc §N` reference against live section headings plus `Shared Library` header sha and line-count parity (non-zero exit on any missing section or hash mismatch). Also verify AST/compile checks across Main and all five sub-workflows (`§1`) plus `FORBIDDEN_04_KEYS` stripping across `Prepare Direct Request`, `Prepare PPJ Request`, `Prepare Cure Request`, and `Prepare Early Alt Request` before live deployment.',
    'part_15.0:ast'
  );
  t = replaceOnce(
    t,
    'Each loader stub (live counts read via `tools/unpack_lib.js` in main and child `MqQHRl7mQQ0z8QdT`, operational_doc §0(5b))',
    'Each loader stub (live counts across Main `moMxiV4Irg1uRBZN`, `ODV1 Alternate Pass` `MqQHRl7mQQ0z8QdT`, and the other four active sub-workflows `4mskYC013vUJARaE`, `Y1VIsNB6KBrs1znP`, `c7366RPLb8vdMQg6`, `SX4ZWtgHNs96uBOo` [`§1`] verified via `tools/unpack_lib.js`, `operational_doc §0(5b)`)',
    'part_15.0:stubs'
  );
  return t;
};

// 18. part_16.0.md
edits['part_16.0.md'] = (t) => {
  t = replaceOnce(
    t,
    /^9\. A run fails with "FAIL-CLOSED \(pkgRPN\)[^\n]+$/m,
    '9. A run fails with `FAIL-CLOSED (REV13)` or `FAIL-CLOSED: ...` at `ODV1 Direct LLM Call` (`Prepare Direct Request`), `WALL-2024 Panel Judge Call` (`Prepare PPJ Request`), `ODV1 Cure Call` (`Prepare Cure Request` / `Provider Removed Stop`), `WALL-2024 Early Alternate` (`Prepare Early Alt Request`), or `Judge Order Read` -> a seat resolved to an unknown `provider`/missing `model` in `model_config`, or `odv1_judge_order_read()` failed validation (inactive/unadmitted seat in `odv1_judge_order` / `odv1_record_panel_substitution`) -> verify `model_config.provider` is one of `anthropic`, `openai`, `google`, `xai`, `xiaomi`, `deepseek`, or `openrouter` with valid native credentials and active `api_model`/`max_tokens`, and verify `odv1_judge_order_lists()` matches `odv1_record_panel_substitution`.',
    'part_16.0:item9'
  );
  return t;
};

// 19. part_17.0.md
edits['part_17.0.md'] = (t) => {
  t = replaceOnce(
    t,
    /Opus 5\.5 \(`opus`, `anthropic\/claude-opus-5\.5`\) both debates and sits in `odv1_judge_order` through OpenRouter \(§10\)\./,
    'Opus 5.5 (`opus`, `claude-opus-5-5` / `anthropic/claude-opus-5.5`) both debates and sits in `odv1_judge_order` through direct `anthropic` routing (§10; admitted in `odv1_record_panel_substitution` alongside `grok`, and in `dash_judge_lineup`).',
    'part_17.0:opus'
  );
  t = replaceOnce(
    t,
    'odv1_record_panel_substitution keeps its own reserve seat list without grok;',
    'odv1_record_panel_substitution now includes both grok and opus in its reserve seat list (`v_seats`, §10);',
    'part_17.0:agk_grok'
  );
  t = replaceOnce(
    t,
    /Gemini 4 Hydrogen \(`hydrogen`, `google\/gemini-4-hydrogen`\) is capped at `65,536` output tokens by OpenRouter\/Google despite `131,072` in `model_config`/,
    'Gemini 4 Hydrogen (`hydrogen`, `gemini-4-hydrogen` via direct `google`/`gemini` routing) was historically capped at `65,536` output tokens via OpenRouter/Google despite `131,072` in `model_config`',
    'part_17.0:hydrogen'
  );
  t = replaceOnce(
    t,
    /^- THE DEEPSEEK STEPS: the engine and the child hold no step that calls DeepSeek[^\n]+$/m,
    '- THE DEEPSEEK STEPS: direct DeepSeek API routing (`api.deepseek.com`) is active across `ODV1 Direct LLM Call` (`4mskYC013vUJARaE`), `WALL-2024 Panel Judge Call` (`Y1VIsNB6KBrs1znP`), `ODV1 Cure Call` (`c7366RPLb8vdMQg6`), `WALL-2024 Early Alternate` (`SX4ZWtgHNs96uBOo`), and Synthesis (`deepseek_debate`, `active = true`, `deepseek-flash`), superseding ASK 458-461 removals; judge seat `deepseek` remains `active = false`.',
    'part_17.0:deepseek'
  );
  t = replaceOnce(
    t,
    'anon holds EXECUTE on SECURITY DEFINER function record_debate_row_tokens and can write call_costs on rows under 6 hours old (removing anon needs the operator).',
    'OpenRouter `$0` responses carrying nonzero tokens are ignored by `LIB[3877]` and `record_debate_row_tokens` so billing falls back to `model_prices` (§11); EXECUTE on `SECURITY DEFINER` function `record_debate_row_tokens(p_run_token text, ...)` is restricted to `postgres`, `service_role`, and `lab_seat` (`PUBLIC`, `anon`, and `authenticated` revoked under `ASK 494 A2`).',
    'part_17.0:pkgrcs'
  );
  return t;
};

// 20. part_17.1.md
edits['part_17.1.md'] = (t) => {
  t = replaceOnce(
    t,
    /^  - pkgHYD rev 2 \(hydrogen as alternate, §10\): the follow-on calls to a seated hydrogen \(send-back, gate, accept-return, question\) and whether it returns a complete verdict at 131,072 are not yet shown by a live run\.$/m,
    '  - pkgHYD rev 2 (`hydrogen` as alternate, §10): follow-on calls to a seated `hydrogen` now route directly to Google (`gemini` fam -> `gemini-4-hydrogen`) across `ODV1 Direct LLM Call`, `WALL-2024 Panel Judge Call`, `ODV1 Cure Call`, `WALL-2024 Early Alternate`, and `ODV1 Alternate Pass` with native `contents`/`messages` handling on send-back, gate, late-gate, cure, accept-return, and question calls; live completion at 131,072 awaits a post-cutover live run.',
    'part_17.1:hyd'
  );
  return t;
};

fs.mkdirSync(OUT_DIR, { recursive: true });
for (const existing of fs.readdirSync(OUT_DIR)) {
  if (existing.endsWith('.md')) fs.unlinkSync(path.join(OUT_DIR, existing));
}

const stats = [];
const errs = [];
for (const [file, fn] of Object.entries(edits)) {
  try {
    const before = readBase(file);
    const after = fn(before);
    if (after === before) throw new Error(`No change made to ${file}`);
    const emCount = (after.match(/\u2014/g) || []).length;
    const crCount = (after.match(/\r/g) || []).length;
    if (emCount > 0) throw new Error(`Em dash detected in ${file}: ${emCount}`);
    if (crCount > 0) throw new Error(`CR detected in ${file}: ${crCount}`);
    const badProv = [
      /2026-11-30/i,
      /at the operator'?s order/i,
      /@builder|@grader|@coordinator/i,
      /\bv383\b/i,
      /Anti_Neon/i
    ];
    for (const rx of badProv) {
      if (rx.test(after)) throw new Error(`Body Law sec 0 provenance hit in ${file}: ${rx}`);
    }
    fs.writeFileSync(path.join(OUT_DIR, file), after, 'utf8');
    stats.push({
      file,
      before_chars: before.length,
      after_chars: after.length,
      delta: after.length - before.length,
      before_md5: md5(before),
      after_md5: md5(after)
    });
  } catch (e) {
    errs.push(e.message);
  }
}

if (errs.length) {
  console.error('ERRORS (' + errs.length + '):\n' + errs.join('\n'));
  process.exit(1);
}
console.log(JSON.stringify({ updated_count: stats.length, stats }, null, 2));
