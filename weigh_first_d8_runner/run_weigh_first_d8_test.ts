#!/usr/bin/env node
/**
 * Weigh First Draft 8 Paid Test Runner (`WALL-18105`, operator approved up to `$3.00`)
 *
 * Exact 4-judge sequence (stop-on-fail via `--only <slot>` or full sequence):
 *   1. `terra_r73`: `openai/gpt-6.1-terra` on stored Run 73 (`inputs/ts73/checkpoint.json`)
 *   2. `sol_r73`:   `openai/gpt-6.1-sol`   on stored Run 73 (`inputs/ts73/checkpoint.json`)
 *   3. `spark_r73`: `meta/muse-spark-1.3`  on stored Run 73 (`inputs/ts73/checkpoint.json`)
 *   4. `spark_r77`: `meta/muse-spark-1.3`  on stored Run 77 (`inputs/ts77/checkpoint.json`)
 * Each judge runs through its max 1 send-back (`PANEL_CURING`).
 *
 * NOTE: Defaults `--wt` to live `wt_joined_class2_checklist` (`6ec7bebc9`, which carries unconditional
 * `requireAllChecklistItems: true`). For the live Draft 8 paid run after W4 PASS, pass:
 *   `--wt <wt_weigh_first_d8> --expected-sha <w4_passed_sha> --live --cap 3.00`
 *
 * Safety & WALL-18027 #6 / Entry 40 / 04.0 / WALL-17655 #2 guards:
 *   - Defaults STRICTLY to `--dry-run` ($0.00 spent, zero network I/O).
 *   - `--preflight-only` runs ONLY zero-cost `GET /models` on OpenAI + Meta.
 *   - Live execution requires `--live`.
 *   - Upfront worst-case budget guard BEFORE every paid call (`priorSpent + cumulativeUsd + nextCallMaxUsd <= cap`, default `$3.00`).
 *   - Zero reasoning/thinking/effort params (`assertNoReasoningKeys`, `engine_manual 04.0`).
 *   - Persists `${tag}.raw.json` BEFORE returning to engine parsers (`Entry 40`).
 *   - Fail-fast on HTTP 401/403, HTTP 402/429 quota/credit errors, and HTTP 200 zero-token live replies.
 *   - Strictly UNMARKED outputs in `reports/weigh_first_d8_raw/` (0 AG verdicts/counts/marks).
 */

import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

// Explicitly enable Weigh First Draft 8 switch & keep unrelated switches clean.
process.env.JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED = 'true';
process.env.JUDGES_LAYERS_RULE_ENABLED = 'true';
process.env.OVERRIDE_KEYSTONE_FACT_ENABLED = 'false';

const DEFAULT_WORKSPACE = 'c:/Users/ericm/My Drive/Claude.ai/Debate_Engine';
const DEFAULT_WT =
  'C:/Users/ericm/.gemini/antigravity/brain/70379d65-e2ed-441e-b406-b3a1b825617b/scratch/wt_weigh_first_d8';

function getArgValue(argv: string[], flag: string): string | null {
  const idx = argv.indexOf(flag);
  return idx >= 0 && idx + 1 < argv.length ? String(argv[idx + 1]).trim() : null;
}

const WORKSPACE = path.resolve(
  getArgValue(process.argv, '--workspace') ||
    (fs.existsSync(path.join(process.cwd(), 'inputs/ts77/checkpoint.json'))
      ? process.cwd()
      : DEFAULT_WORKSPACE),
);

const WT_ROOT = path.resolve(getArgValue(process.argv, '--wt') || DEFAULT_WT);
const EXPECTED_SHA = getArgValue(process.argv, '--expected-sha');
const ENGINE_SHA = execFileSync('git', ['-C', WT_ROOT, 'rev-parse', 'HEAD'], {
  encoding: 'utf8',
}).trim();
if (EXPECTED_SHA) {
  assert.equal(ENGINE_SHA, EXPECTED_SHA, `Expected HEAD ${EXPECTED_SHA}, got ${ENGINE_SHA}`);
}

const ENGINE_ROOT = path.join(WT_ROOT, 'supabase/functions/debate-engine-ts');

const stagesPanelMod = await import(pathToFileURL(path.join(ENGINE_ROOT, 'orchestrator/stages_panel.ts')).href);
const transportsMod = await import(pathToFileURL(path.join(ENGINE_ROOT, 'orchestrator/transports.ts')).href);
const vercelAdapterMod = await import(pathToFileURL(path.join(WT_ROOT, 'vercel-dashboard/lib/vercel_adapter.ts')).href);

const { stagePanelBuild, stagePanelJudging, stagePanelCuring } = stagesPanelMod;
const { createLiveLlmTransport } = transportsMod;
const { createNodeLongTimeoutFetch } = vercelAdapterMod;

const OUT_DIR = path.join(WORKSPACE, 'reports/weigh_first_d8_raw');
const DEFAULT_MAX_BUDGET_USD = 3.0;

type SlotKey = 'terra_r73' | 'sol_r73' | 'spark_r73' | 'spark_r77';

interface SlotSpec {
  slot: SlotKey;
  cpKey: 'ts73' | 'ts77';
  seat: 'chatgpt' | 'sol' | 'spark';
  model: string;
  fam: 'openai' | 'meta';
}

// Exact WALL-18105 order. Per-call S1 worst-case bounds are computed dynamically via estimateMaxCallUsd.
const SLOT_ORDER: SlotSpec[] = [
  { slot: 'terra_r73', cpKey: 'ts73', seat: 'chatgpt', model: 'openai/gpt-6.1-terra', fam: 'openai' },
  { slot: 'sol_r73', cpKey: 'ts73', seat: 'sol', model: 'openai/gpt-6.1-sol', fam: 'openai' },
  { slot: 'spark_r73', cpKey: 'ts73', seat: 'spark', model: 'meta/muse-spark-1.3', fam: 'meta' },
  { slot: 'spark_r77', cpKey: 'ts77', seat: 'spark', model: 'meta/muse-spark-1.3', fam: 'meta' },
];

const MODEL_PRICES_PER_M: Record<string, { input: number; cacheRead: number; output: number }> = {
  'gpt-6.1-terra': { input: 1.0, cacheRead: 0.05, output: 5.0 },
  'gpt-6.1-sol': { input: 2.0, cacheRead: 0.1, output: 10.0 },
  'muse-spark-1.3': { input: 1.25, cacheRead: 0.15, output: 4.25 },
};

const FORBIDDEN_REASONING_KEYS = new Set([
  'reasoning',
  'reasoning_effort',
  'thinking',
  'thinking_config',
  'thinkingConfig',
  'budget_tokens',
  'effort',
]);

function sha256_16(s: string): string {
  return crypto.createHash('sha256').update(s, 'utf8').digest('hex').slice(0, 16);
}

function normModelKey(model: string): string {
  return String(model || '').replace(/^(openai|meta|openrouter)\//i, '').trim();
}

function isCreditExhaustedError(msg: string): boolean {
  return /(?:credit_balance_exhausted|insufficient_quota|exceeded your current quota|billing_hard_limit_reached|\bHTTP 402\b|"code"\s*:\s*"?1113"?)/i.test(
    String(msg || ''),
  );
}

function isAuthFailureError(msg: string): boolean {
  return /\b(HTTP 401|HTTP 403|unauthorized|forbidden|invalid_api_key)\b/i.test(String(msg || ''));
}

function assertNoReasoningKeys(obj: unknown, trail = 'req') {
  if (!obj || typeof obj !== 'object') return;
  for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
    assert(
      !FORBIDDEN_REASONING_KEYS.has(k),
      `Forbidden reasoning param detected at ${trail}.${k} (engine_manual 04.0)`,
    );
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      assertNoReasoningKeys(v, `${trail}.${k}`);
    }
  }
}

function loadKvFile(fp: string): Record<string, string> {
  const out: Record<string, string> = {};
  if (!fs.existsSync(fp)) return out;
  for (const raw of fs.readFileSync(fp, 'utf8').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    const col = line.indexOf(':');
    const sep = eq > 0 && (col < 0 || eq < col) ? eq : col;
    if (sep <= 0) continue;
    const k = line.slice(0, sep).trim();
    let v = line.slice(sep + 1).trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
      v = v.slice(1, -1);
    }
    if (k && v) out[k] = v;
  }
  return out;
}

function resolveApiKeys() {
  const kf = loadKvFile(path.join(WORKSPACE, 'KEY_FILE.txt'));
  const envLocal = loadKvFile(path.join(WORKSPACE, '.env.local'));
  const openaiKey = (process.env.OPENAI_API_KEY || envLocal.OPENAI_API_KEY || kf.OPENAI_API_KEY || '').trim();
  const openaiUrl = (
    process.env.OPENAI_API_URL ||
    envLocal.OPENAI_API_URL ||
    kf.OPENAI_API_URL ||
    'https://api.openai.com/v1/chat/completions'
  ).trim();
  const metaKey = (
    process.env.META_API_KEY ||
    process.env.META_API ||
    envLocal.META_API_KEY ||
    envLocal.META_API ||
    kf.META_API_KEY ||
    kf.META_API ||
    ''
  ).trim();
  const metaUrl = (
    process.env.META_API_URL ||
    envLocal.META_API_URL ||
    kf.META_API_URL ||
    'https://api.meta.ai/v1/chat/completions'
  ).trim();
  return { openaiKey, openaiUrl, metaKey, metaUrl };
}

async function preflightProvider(fam: string, apiKey: string, url: string) {
  assert(apiKey, `MISSING_KEY: ${fam.toUpperCase()}`);
  const modelsUrl = url
    .replace(/\/chat\/completions\/?$/i, '/models')
    .replace(/\/responses\/?$/i, '/models');
  const resp = await fetch(modelsUrl, {
    method: 'GET',
    headers: { Authorization: `Bearer ${apiKey}`, Accept: 'application/json' },
    signal: AbortSignal.timeout(15_000),
  });
  if (!resp.ok) throw new Error(`PREFLIGHT_FAIL_${fam.toUpperCase()}: HTTP ${resp.status}`);
  return { fam, status: resp.status, ok: true, note: `GET /models HTTP ${resp.status}` };
}

function extractUsageAndCost(model: string, res: Record<string, unknown>) {
  const mKey = normModelKey(model);
  const prices = MODEL_PRICES_PER_M[mKey];
  if (!prices) throw new Error(`UNKNOWN_MODEL_PRICE: ${model}`);
  const cc = (res.call_cost as Record<string, unknown> | null) || {};
  const totalPromptTok = Math.max(0, Number(res.prompt_tokens || 0));
  const cacheRead = Math.max(0, Number(res.cache_read_tokens ?? cc.cr ?? 0));
  const uncachedIn = Math.max(
    0,
    cc.i !== undefined && cc.i !== null ? Number(cc.i) : totalPromptTok - cacheRead,
  );
  const outputTok = Math.max(0, Number(res.completion_tokens ?? cc.o ?? 0));
  const reasoningTok = Math.max(
    0,
    Number(res.thoughts_tokens ?? cc.reasoning_tokens ?? res.reasoning_tokens ?? 0),
  );
  const usd =
    (uncachedIn * prices.input + cacheRead * prices.cacheRead + outputTok * prices.output) /
    1_000_000;
  return {
    model_key: mKey,
    prompt_tokens_total: uncachedIn + cacheRead,
    uncached_input_tokens: uncachedIn,
    cache_read_tokens: cacheRead,
    output_tokens: outputTok,
    reasoning_tokens: reasoningTok,
    elapsed_ms: Number(res.elapsed_ms ?? cc.elapsed_ms ?? 0),
    finish_reason: (res.finish_reason ?? res.normalized_finish_reason ?? null) as string | null,
    cost_usd: Number(usd.toFixed(6)),
  };
}

function prepareSlotCheckpoint(spec: SlotSpec) {
  const cpPath = path.join(WORKSPACE, `inputs/${spec.cpKey}/checkpoint.json`);
  const raw = JSON.parse(fs.readFileSync(cpPath, 'utf8'));
  const srcCp = raw.checkpoint || raw;
  const judgeCfg = (srcCp.seats?.judges || []).find((j: { seat: string }) => j.seat === spec.seat);
  assert(judgeCfg, `Seat ${spec.seat} missing in ${spec.cpKey}`);

  const baseCp = {
    ...srcCp,
    request: {
      ...(srcCp.request || {}),
      judges_layers_rule: { enabled: true },
      // Keep single-call test form clean for Runs 73 & 77 (6ec7bebc9 enforces MISSING_ITEM unconditionally).
      bad_testimony_dashboard:
        spec.cpKey === 'ts77'
          ? {
              enabled: true,
              partAEnabled: true,
              statementEnabled: true,
              partBEnabled: false,
              acknowledgmentEnabled: false,
              concedeByCountEnabled: false,
              order7KeystoneConcedeEnabled: false,
              statementHeldAgainstGradesEnabled: false,
              violationStatementsEnabled: false,
            }
          : { enabled: false },
    },
    seats: {
      ...srcCp.seats,
      judges: [judgeCfg],
    },
    canonical_checklist: undefined,
    call_costs: [],
    enforcer_log: [],
    panel_judgments: [],
    pending_panel_sub: null,
    enforcers_partial: null,
    central_enforcer_ref: null,
    contradiction_checked: false,
    judge_contradiction_confirmed: false,
    ...(spec.cpKey === 'ts77' && srcCp.bad_testimony_dashboard
      ? { bad_testimony_dashboard: { ...srcCp.bad_testimony_dashboard, sign_offs: {} } }
      : {}),
  };

  const built = stagePanelBuild(baseCp);
  assert.equal(built.stage_cursor, 'PANEL_JUDGING', `${spec.slot}: expected PANEL_JUDGING after PANEL_BUILD`);
  assert.equal(built.panel_prompts?.length, 1, `${spec.slot}: expected exactly 1 judge prompt`);
  const builtMsgsText = (built.panel_prompts?.[0]?.messages || [])
    .map((m: { content?: unknown }) => String(m?.content || ''))
    .join('\n');
  const laidRowsByVerseCount = (builtMsgsText.match(/"laid_rows_by_verse"/g) || []).length;
  const defenderLaidRowsCount = (builtMsgsText.match(/"defender_laid_rows"/g) || []).length;
  const expectedDefenderLaidRows = spec.cpKey === 'ts73' ? 51 : 47;
  assert.equal(
    laidRowsByVerseCount,
    12,
    `${spec.slot}: expected "laid_rows_by_verse" 12 times in built messages, got ${laidRowsByVerseCount}`,
  );
  assert.equal(
    defenderLaidRowsCount,
    expectedDefenderLaidRows,
    `${spec.slot}: expected "defender_laid_rows" ${expectedDefenderLaidRows} times in built messages, got ${defenderLaidRowsCount}`,
  );
  return built;
}

function checkUpfrontBudget(totalSpentUsd: number, nextCallMaxUsd: number, capUsd: number) {
  const projectedUsd = Number((totalSpentUsd + nextCallMaxUsd).toFixed(6));
  return { allowed: projectedUsd <= capUsd, totalSpentUsd, nextCallMaxUsd, projectedUsd, capUsd };
}

function estimateMaxCallUsd(
  model: string,
  messages: unknown,
  maxTokens: number,
): number {
  const mKey = normModelKey(model);
  const prices = MODEL_PRICES_PER_M[mKey];
  if (!prices) throw new Error(`UNKNOWN_MODEL_PRICE: ${model}`);
  const arr = Array.isArray(messages) ? messages : [];
  const inChars = arr.reduce((sum, m) => sum + String((m as { content?: unknown })?.content || '').length, 0);
  const inTok = Math.ceil(Math.ceil(inChars / 3.2) * 1.25) + 128;
  const outTok = Math.max(1, Number(maxTokens || 64_000));
  return Number(((inTok * prices.input + outTok * prices.output) / 1_000_000).toFixed(6));
}

function buildLiveTransport(
  keys: { openaiKey: string; openaiUrl: string; metaKey: string; metaUrl: string },
  fetchImpl: typeof globalThis.fetch,
) {
  return createLiveLlmTransport({
    endpoints: {
      openai: { apiKey: keys.openaiKey, url: keys.openaiUrl },
      meta: { apiKey: keys.metaKey, url: keys.metaUrl },
    },
    fetchImpl,
    maxTries: 2,
    waitBetweenTriesMs: 5_000,
  });
}

async function testTransportWiringMocked() {
  const seen: Array<{ url: string; auth: string }> = [];
  const mockFetch = (async (url: unknown, init?: RequestInit) => {
    const hdrs = (init?.headers || {}) as Record<string, string>;
    seen.push({
      url: String(url),
      auth: hdrs.authorization || hdrs.Authorization || '',
    });
    return new Response(
      JSON.stringify({
        id: 'mock-id',
        model: 'mock-model',
        choices: [{ message: { content: '{"ok":true}' }, finish_reason: 'stop' }],
        usage: { prompt_tokens: 200, completion_tokens: 50, prompt_tokens_details: { cached_tokens: 80 } },
      }),
      { status: 200, headers: { 'content-type': 'application/json' } },
    );
  }) as typeof globalThis.fetch;
  const tr = buildLiveTransport(
    {
      openaiKey: 'sk-mock-openai-000000',
      openaiUrl: 'https://api.openai.com/v1/chat/completions',
      metaKey: 'sk-mock-meta-000000',
      metaUrl: 'https://api.meta.ai/v1/chat/completions',
    },
    mockFetch,
  );
  const rOpen = await tr.call({
    stage: 'SELF_TEST_OPENAI',
    seat: 'chatgpt',
    fam: 'openai',
    model: 'openai/gpt-6.1-terra',
    messages: [{ role: 'user', content: 'ping' }],
    max_tokens: 128,
    timeout_ms: 10_000,
  });
  const uOpen = extractUsageAndCost('openai/gpt-6.1-terra', rOpen as unknown as Record<string, unknown>);
  assert.equal(uOpen.prompt_tokens_total, 200);
  assert.equal(uOpen.cache_read_tokens, 80);
  assert.equal(uOpen.output_tokens, 50);
  assert(uOpen.cost_usd > 0, 'Expected non-zero openai mock cost_usd');

  const rMeta = await tr.call({
    stage: 'SELF_TEST_META',
    seat: 'spark',
    fam: 'meta',
    model: 'meta/muse-spark-1.3',
    messages: [{ role: 'user', content: 'ping' }],
    max_tokens: 128,
    timeout_ms: 10_000,
  });
  const uMeta = extractUsageAndCost('meta/muse-spark-1.3', rMeta as unknown as Record<string, unknown>);
  assert.equal(uMeta.prompt_tokens_total, 200);
  assert.equal(uMeta.cache_read_tokens, 80);
  assert.equal(uMeta.output_tokens, 50);
  assert(uMeta.cost_usd > 0, 'Expected non-zero meta mock cost_usd');
  assert.equal(seen.length, 2);
  assert.equal(seen[0].url, 'https://api.openai.com/v1/chat/completions');
  assert.equal(seen[0].auth, 'Bearer sk-mock-openai-000000');
  assert.equal(seen[1].url, 'https://api.meta.ai/v1/chat/completions');
  assert.equal(seen[1].auth, 'Bearer sk-mock-meta-000000');
  return true;
}

async function main() {
  const isLive = process.argv.includes('--live');
  const isPreflightOnly = process.argv.includes('--preflight-only');
  assert(!(isLive && isPreflightOnly), 'Cannot combine --live and --preflight-only.');
  const maxBudgetUsd = Number(getArgValue(process.argv, '--cap') || DEFAULT_MAX_BUDGET_USD);
  const priorSpentUsd = Number(getArgValue(process.argv, '--prior-spent') || 0);
  const onlySlot = getArgValue(process.argv, '--only') as SlotKey | null;
  assert(Number.isFinite(maxBudgetUsd) && maxBudgetUsd > 0, 'Invalid --cap');
  assert(Number.isFinite(priorSpentUsd) && priorSpentUsd >= 0, 'Invalid --prior-spent');

  const selected = onlySlot
    ? SLOT_ORDER.filter(s => s.slot === onlySlot)
    : SLOT_ORDER;
  assert(selected.length > 0, `Unknown --only slot: ${String(onlySlot)}`);

  // Dry-run rebuild + upfront guard self-tests across all selected slots.
  const builtChecks = selected.map(spec => {
    const cp = prepareSlotCheckpoint(spec);
    const msgs = cp.panel_prompts?.[0]?.messages || [];
    const sys = String(msgs.find((m: { role: string }) => m.role === 'system')?.content || '');
    const msgsText = msgs.map((m: { content?: unknown }) => String(m?.content || '')).join('\n');
    const maxTokens = Number(cp.seats?.judges?.[0]?.max_tokens || 64_000);
    const s1Max1st = estimateMaxCallUsd(spec.model, msgs, maxTokens);
    const hasWeighFirst = sys.includes('WEIGH FIRST');
    return {
      slot: spec.slot,
      cp_key: spec.cpKey,
      run_token: cp.run_token,
      seat: spec.seat,
      model: spec.model,
      start_cursor: cp.stage_cursor,
      sys_bytes: Buffer.byteLength(sys, 'utf8'),
      max_tokens: maxTokens,
      has_weigh_first_text: hasWeighFirst,
      laid_rows_by_verse_count: (msgsText.match(/"laid_rows_by_verse"/g) || []).length,
      defender_laid_rows_count: (msgsText.match(/"defender_laid_rows"/g) || []).length,
      s1_max_1st_usd: s1Max1st,
      s1_max_2call_usd: Number((s1Max1st * 2).toFixed(4)),
    };
  });

  const guardBlock = checkUpfrontBudget(2.5, 0.7085, 3.0);
  const guardAllow = checkUpfrontBudget(2.2, 0.7085, 3.0);
  assert.equal(guardBlock.allowed, false);
  assert.equal(guardAllow.allowed, true);
  assertNoReasoningKeys({ model: 'openai/gpt-6.1-sol', max_tokens: 64000, messages: [] });
  const transportMockOk = await testTransportWiringMocked();
  const s1Bound = estimateMaxCallUsd('openai/gpt-6.1-sol', [{ content: 'x'.repeat(1000) }], 64000);
  assert(s1Bound > 0.64, `Expected S1 maxTokens bound > $0.64, got ${s1Bound}`);

  const totalWorstCaseSelected = Number(
    builtChecks.reduce((a, b) => a + b.s1_max_2call_usd, 0).toFixed(4),
  );

  const manifest = {
    mode: isPreflightOnly ? 'PREFLIGHT_ONLY' : isLive ? 'LIVE' : 'DRY_RUN',
    wt_root: WT_ROOT,
    engine_sha: ENGINE_SHA,
    switches: {
      JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED: 'true',
      JUDGES_LAYERS_RULE_ENABLED: 'true',
      OVERRIDE_KEYSTONE_FACT_ENABLED: 'false',
    },
    cap_usd: maxBudgetUsd,
    prior_spent_usd: priorSpentUsd,
    selected_order: selected.map(s => s.slot),
    worst_case_selected_usd: totalWorstCaseSelected,
    self_tests: {
      all_selected_checkpoints_build_single_judge: true,
      upfront_guard_blocks_2_50_plus_sol: !guardBlock.allowed,
      upfront_guard_allows_2_20_plus_sol: guardAllow.allowed,
      s1_prices_full_max_tokens: true,
      mocked_transport_openai_and_meta: transportMockOk,
      zero_reasoning_params_check: true,
      paid_calls_made: 0,
    },
    slots: builtChecks,
    blind_note: 'Zero AG verdicts, counts, or marks included (WALL-17655 #2).',
    paid_calls_made: 0,
  };

  if (!isLive && !isPreflightOnly) {
    console.log(JSON.stringify(manifest, null, 2));
    return;
  }

  const keys = resolveApiKeys();
  const needOpenAi = selected.some(s => s.fam === 'openai');
  const needMeta = selected.some(s => s.fam === 'meta');
  const preflight = await Promise.all([
    ...(needOpenAi ? [preflightProvider('openai', keys.openaiKey, keys.openaiUrl)] : []),
    ...(needMeta ? [preflightProvider('meta', keys.metaKey, keys.metaUrl)] : []),
  ]);

  if (isPreflightOnly) {
    console.log(JSON.stringify({ ...manifest, preflight }, null, 2));
    return;
  }

  fs.mkdirSync(OUT_DIR, { recursive: true });
  const rawTransport = buildLiveTransport(keys, createNodeLongTimeoutFetch());

  const state = {
    runSpentUsd: 0,
    seq: 0,
    fatalAbort: null as string | null,
    calls: [] as Array<Record<string, unknown>>,
  };

  let runError: string | null = null;
  const slotsExecuted: Array<Record<string, unknown>> = [];

  for (const spec of selected) {
    if (state.fatalAbort) break;
    // Per-slot call counter so --only <slot> and full-sequence resume ALWAYS resolve to identical filenames (S3).
    let slotSeq = 0;
    const transports = {
      llm: {
        async call(req: Record<string, unknown>) {
          if (state.fatalAbort) throw new Error(`FATAL_ABORT_SHORT_CIRCUIT: ${state.fatalAbort}`);
          assertNoReasoningKeys(req, `llm.call(${String(req.stage || '?')})`);
          const stage = String(req.stage || 'UNKNOWN').replace(/[^A-Za-z0-9_.-]/g, '_');
          const reqMaxTokens = Number(req.max_tokens || 64_000);
          // S1 (W4 WALL-18131/18143): price the call at full req.max_tokens (not a lower estimate).
          const nextMax = estimateMaxCallUsd(spec.model, req.messages, reqMaxTokens);
          const seq = ++slotSeq;
          state.seq++;
          const tag = `wfd8_${spec.slot}_${String(seq).padStart(2, '0')}_${stage}`;
          const rawFile = path.join(OUT_DIR, `${tag}.raw.json`);

          // S3 (W4 WALL-18131/18143): never re-call or overwrite an existing paid raw file; count its cost as spent.
          if (fs.existsSync(rawFile)) {
            const existing = JSON.parse(fs.readFileSync(rawFile, 'utf8')) as Record<string, unknown>;
            const exUsage = (existing.usage && typeof existing.usage === 'object'
              ? (existing.usage as Record<string, unknown>)
              : {}) as Record<string, unknown>;
            const recordedUsd =
              typeof existing.booked_usd === 'number' && Number.isFinite(existing.booked_usd)
                ? existing.booked_usd
                : typeof exUsage.cost_usd === 'number' && Number.isFinite(exUsage.cost_usd)
                  ? exUsage.cost_usd
                  : existing.error
                    ? nextMax
                    : 0;
            state.runSpentUsd = Number((state.runSpentUsd + recordedUsd).toFixed(6));
            state.calls.push({
              tag,
              slot: spec.slot,
              stage: req.stage,
              seat: spec.seat,
              model: spec.model,
              next_call_max_usd: nextMax,
              cost_usd: Number(recordedUsd.toFixed(6)),
              cost_source: 'reused_existing',
              cumulative_usd: Number((priorSpentUsd + state.runSpentUsd).toFixed(6)),
              finish_reason: (exUsage.finish_reason ?? null) as string | null,
              prompt_tokens: Number(exUsage.prompt_tokens_total ?? 0),
              cache_read_tokens: Number(exUsage.cache_read_tokens ?? 0),
              output_tokens: Number(exUsage.output_tokens ?? 0),
              reasoning_tokens: Number(exUsage.reasoning_tokens ?? 0),
              elapsed_ms: Number(exUsage.elapsed_ms ?? 0),
              error: existing.error ?? null,
            });
            if (existing.error) throw new Error(`REUSED_ERROR_${tag}: ${String(existing.error)}`);
            return {
              text: String(existing.raw_text || ''),
              prompt_tokens: Number(exUsage.prompt_tokens_total ?? 0),
              cache_read_tokens: Number(exUsage.cache_read_tokens ?? 0),
              completion_tokens: Number(exUsage.output_tokens ?? 0),
              thoughts_tokens: Number(exUsage.reasoning_tokens ?? 0),
              finish_reason: (exUsage.finish_reason ?? null) as string | null,
              cost_usd: Number(recordedUsd.toFixed(6)),
            };
          }

          const totalSpent = Number((priorSpentUsd + state.runSpentUsd).toFixed(6));
          const guard = checkUpfrontBudget(totalSpent, nextMax, maxBudgetUsd);
          if (!guard.allowed) {
            state.fatalAbort =
              `UPFRONT_BUDGET_GUARD_STOP (${spec.slot}:${stage}): ` +
              `spent=$${guard.totalSpentUsd.toFixed(6)} + next_max=$${nextMax.toFixed(4)} = ` +
              `$${guard.projectedUsd.toFixed(6)} > cap=$${guard.capUsd.toFixed(2)}`;
            throw new Error(state.fatalAbort);
          }
          const msgsJson = JSON.stringify(req.messages || []);
          let res: Record<string, unknown>;
          try {
            res = await rawTransport.call(req);
          } catch (err) {
            // Rethrow local JS bugs immediately so a harness defect never loops or masks itself.
            if (err instanceof TypeError || err instanceof ReferenceError || err instanceof SyntaxError) {
              state.fatalAbort = `LOCAL_JS_ERROR (${tag}): ${err.message}`;
              throw err;
            }
            const msg = err instanceof Error ? err.message : String(err);
            // S2 (W4 WALL-18131/18143): persist error file and book highest cost on throw.
            fs.writeFileSync(
              rawFile,
              JSON.stringify(
                {
                  tag,
                  seq,
                  slot: spec.slot,
                  cp_key: spec.cpKey,
                  stage: req.stage,
                  seat: spec.seat,
                  model: spec.model,
                  max_tokens: reqMaxTokens,
                  next_call_max_usd: nextMax,
                  booked_usd: nextMax,
                  cost_source: 'booked_max_on_throw',
                  projected_total_usd: guard.projectedUsd,
                  messages_sha256_16: sha256_16(msgsJson),
                  messages_bytes: Buffer.byteLength(msgsJson, 'utf8'),
                  error: msg,
                  cumulative_usd: Number((priorSpentUsd + state.runSpentUsd + nextMax).toFixed(6)),
                  raw_text: '',
                  at: new Date().toISOString(),
                },
                null,
                2,
              ) + '\n',
              'utf8',
            );
            state.runSpentUsd = Number((state.runSpentUsd + nextMax).toFixed(6));
            state.calls.push({
              tag,
              slot: spec.slot,
              stage: req.stage,
              seat: spec.seat,
              model: spec.model,
              next_call_max_usd: nextMax,
              cost_usd: nextMax,
              cost_source: 'booked_max_on_throw',
              cumulative_usd: Number((priorSpentUsd + state.runSpentUsd).toFixed(6)),
              error: msg,
            });
            if (isAuthFailureError(msg) || isCreditExhaustedError(msg)) {
              state.fatalAbort = `FATAL_PROVIDER_ABORT (${tag}): ${msg}`;
            }
            throw err;
          }
          const usage = extractUsageAndCost(spec.model, res);
          state.runSpentUsd = Number((state.runSpentUsd + usage.cost_usd).toFixed(6));
          const rawText = String(res.text || '');

          // Entry 40: persist raw reply BEFORE returning to engine parser/validator.
          fs.writeFileSync(
            rawFile,
            JSON.stringify(
              {
                tag,
                seq,
                slot: spec.slot,
                cp_key: spec.cpKey,
                stage: req.stage,
                seat: spec.seat,
                model: spec.model,
                max_tokens: reqMaxTokens,
                next_call_max_usd: nextMax,
                booked_usd: usage.cost_usd,
                cost_source: 'rate_table',
                projected_total_usd: guard.projectedUsd,
                messages_sha256_16: sha256_16(msgsJson),
                messages_bytes: Buffer.byteLength(msgsJson, 'utf8'),
                usage,
                cumulative_usd: Number((priorSpentUsd + state.runSpentUsd).toFixed(6)),
                raw_text: rawText,
                at: new Date().toISOString(),
              },
              null,
              2,
            ) + '\n',
            'utf8',
          );

          if (usage.prompt_tokens_total === 0 && usage.output_tokens === 0) {
            state.fatalAbort = `ZERO_TOKEN_LIVE_REPLY (${tag}): prompt_tokens=0 output_tokens=0`;
            throw new Error(state.fatalAbort);
          }

          state.calls.push({
            tag,
            slot: spec.slot,
            stage: req.stage,
            seat: spec.seat,
            model: spec.model,
            next_call_max_usd: nextMax,
            cost_usd: usage.cost_usd,
            cumulative_usd: Number((priorSpentUsd + state.runSpentUsd).toFixed(6)),
            finish_reason: usage.finish_reason,
            prompt_tokens: usage.prompt_tokens_total,
            cache_read_tokens: usage.cache_read_tokens,
            output_tokens: usage.output_tokens,
            reasoning_tokens: usage.reasoning_tokens,
            elapsed_ms: usage.elapsed_ms,
          });
          console.log(
            `[SAVED] ${tag} | $${usage.cost_usd.toFixed(6)} | max=$${nextMax.toFixed(4)} | cum=$${(priorSpentUsd + state.runSpentUsd).toFixed(6)} | fr=${usage.finish_reason}`,
          );
          return res;
        },
      },
      db: { async readVersesByRefs() { return []; } },
    };

    try {
      let cp = prepareSlotCheckpoint(spec);
      const trace = ['PANEL_BUILD', 'PANEL_JUDGING'];
      cp = await stagePanelJudging(cp, transports);
      if (cp.stage_cursor === 'PANEL_CURING') {
        trace.push('PANEL_CURING');
        cp = await stagePanelCuring(cp, transports);
      }
      slotsExecuted.push({ slot: spec.slot, cursor_trace: trace, final_cursor: cp.stage_cursor });
    } catch (err) {
      runError = err instanceof Error ? err.message : String(err);
      slotsExecuted.push({ slot: spec.slot, error: runError });
      break;
    }
  }

  const summary = {
    ...manifest,
    mode: 'LIVE',
    preflight,
    slots_executed: slotsExecuted,
    total_calls: state.calls.length,
    paid_calls_made: state.calls.length,
    run_spent_usd: state.runSpentUsd,
    cumulative_usd: Number((priorSpentUsd + state.runSpentUsd).toFixed(6)),
    aborted_reason: state.fatalAbort,
    run_error: runError,
    calls: state.calls,
    at: new Date().toISOString(),
  };
  const suffix = onlySlot ? `_${onlySlot}` : '';
  fs.writeFileSync(
    path.join(OUT_DIR, `summary_unmarked${suffix}.json`),
    JSON.stringify(summary, null, 2) + '\n',
    'utf8',
  );
  console.log(JSON.stringify(summary, null, 2));
}

main().catch(err => {
  console.error('FATAL:', err instanceof Error ? err.message : String(err));
  process.exit(1);
});
