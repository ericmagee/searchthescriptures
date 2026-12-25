#!/usr/bin/env node
/**
 * PAID TEST OF THE JUDGE SHEET IN PARTS (words draft 5, section 7, git 97ba24680; operator card of 12-24, stop $4.00).
 * Made from ../../weigh_first/d8b_runner/run_weigh_first_d8b_test.ts (read by W4, Wall 18240). What is new here:
 *   P1. Four slots, in this order: parts_a (Terra 6.1, Run 73, weigh first OFF, in parts), parts_b (the same with
 *       weigh first ON), sol_whole and sol_parts (Sol 6.1, Run 78, weigh first OFF, asked for whole and in parts).
 *   P2. The switches of live d6f654a5a, UNFINISHED_SHEET_NOT_COUNTED_ENABLED ON among them. A slot changes only
 *       JUDGE_SHEET_IN_PARTS_ENABLED and, in parts_b, JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED.
 *   P3. The stage walk goes on through the parts and through PANEL_UNFINISHED_SHEET, to the end of PANEL_CURING.
 *   P4. Money: no call is made whose highest cost could take the whole test over $4.00. A slot makes no further call
 *       once its booked cost has reached its own stop (parts_a $1.00, parts_b $1.00, the two Sol slots together $2.00).
 *   P5. A slot after parts_a needs --count-post <Wall id>, the count of W3 or W4 that lets it start.
 *       sol_parts follows sol_whole on the same count.
 *   P6. --walk: free walk of one slot, no network. Each reply is made from the judge's stored sheet of that run,
 *       only the items that the request lists. --walk-short leaves items out of the first part once.
 *       --walk-tokens <n> books each walked reply at n output tokens, to show both money stops without a call.
 * No verdict, count or mark is written. Every raw reply is saved before the engine reads it.
 */

import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import zlib from 'node:zlib';

// C1: the switches as they stand on the live deployment d6f654a5a (the one list, 12-24).
const LIVE_SWITCHES: Record<string, string> = {
  JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED: 'false',
  OVERRIDE_KEYSTONE_FACT_ENABLED: 'false',
  JUDGES_LAYERS_RULE_ENABLED: 'true',
  READERS_ENFORCERS_LAYERS_RULE_ENABLED: 'true',
  TEMP_LAYER_STATEMENTS_ENABLED: 'true',
  ADMIN_STANDS_BY_NO_OBJECTION_ENABLED: 'true',
  ORDER7_KEYSTONE_CONCEDE_ENABLED: 'true',
  ORDER7_LAYERS_ENFORCEMENT_ENABLED: 'true',
  JUDGES_LEFT_OUT_LAYERS_CONSEQUENCE_ENABLED: 'false',
  LEFT_OUT_LAYERS_CONSEQUENCE_ENABLED: 'false',
  COMMIT12_GROUND_A_DRAFT5_ENABLED: 'false',
  CLASS2_LINK_QUESTION_ENABLED: 'false',
  CIRCULAR_STEP_DRAFT5_ENABLED: 'false',
  PRESS_CHECK_MARKS_ENABLED: 'false',
  UNFINISHED_SHEET_NOT_COUNTED_ENABLED: 'true',
  JUDGE_SHEET_IN_PARTS_ENABLED: 'false',
};
// P2: what each slot changes.
const SLOT_SWITCHES: Record<string, Record<string, string>> = {
  parts_a: { JUDGE_SHEET_IN_PARTS_ENABLED: 'true' },
  parts_b: { JUDGE_SHEET_IN_PARTS_ENABLED: 'true', JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED: 'true' },
  sol_whole: {},
  sol_parts: { JUDGE_SHEET_IN_PARTS_ENABLED: 'true' },
};
// C1: booleans of bad_testimony_dashboard.config as stored in Run 78 (ODV1-my0tazdb-pcaba481).
const RUN78_DASHBOARD = {
  enabled: true,
  partAEnabled: true,
  partBEnabled: false,
  readingsEnabled: true,
  statementEnabled: true,
  studentViewEnabled: true,
  enforceSignOffRetry: false,
  acknowledgmentEnabled: true,
  concedeByCountEnabled: true,
  debatersEntriesEnabled: true,
  violationStatementsEnabled: true,
  order7KeystoneConcedeEnabled: true,
  statementHeldAgainstGradesEnabled: true,
};
/** Nothing was spent on this test before this script. */
const PRIOR_TEST_USD = 0;
const KJV_FILE_MD5 = '1c10cf00fa2db6b3d524f9227fb2f1ac';

function applySwitches(slot: string) {
  const own = SLOT_SWITCHES[slot];
  if (!own) throw new Error(`Unknown slot: ${slot}`);
  Object.assign(process.env, LIVE_SWITCHES, own);
}
// C9: some engine text is chosen when the engine is loaded (ADMIN_STANDS_BY_NO_OBJECTION_ENABLED picks the bad
// testimony rule in the judges' system text), so the slot's switches are set before the engine is imported and
// one process builds one slot.
const ONLY_SLOT = process.argv[process.argv.indexOf('--only') + 1];
if (!process.argv.includes('--only') || !ONLY_SLOT) throw new Error('--only <slot> is needed: one process, one slot (C9).');
applySwitches(ONLY_SLOT);

function getArgValue(argv: string[], flag: string): string | null {
  const idx = argv.indexOf(flag);
  return idx >= 0 && idx + 1 < argv.length ? String(argv[idx + 1]).trim() : null;
}

const WORKSPACE = path.resolve(
  getArgValue(process.argv, '--workspace') ||
    (fs.existsSync(path.join(process.cwd(), 'inputs/ts78/checkpoint.json'))
      ? process.cwd()
      : path.dirname(new URL(import.meta.url).pathname)),
);

const WT_ARG = getArgValue(process.argv, '--wt');
if (!WT_ARG) throw new Error('--wt <engine worktree> is needed.');
const WT_ROOT = path.resolve(WT_ARG);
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

const {
  stagePanelBuild,
  stagePanelJudging,
  stagePanelCall1SendBack,
  stagePanelJudgingCall2,
  stagePanelCuring,
  stagePanelUnfinishedSheet,
} = stagesPanelMod;
const { createLiveLlmTransport, expandSheetCompanionRefs } = transportsMod;
const { createNodeLongTimeoutFetch } = vercelAdapterMod;

const WALK_SHORT = process.argv.includes('--walk-short');
/** Free check of the money stops: each walked reply is booked as if it had this many output tokens. */
const WALK_TOKENS = Number(getArgValue(process.argv, '--walk-tokens') || 1);
const REPLAY_FILE = process.argv.includes('--walk') || WALK_SHORT ? 'stored sheets' : null;
const OUT_DIR = REPLAY_FILE
  ? fs.mkdtempSync(path.join(os.tmpdir(), 'parts_walk_'))
  : path.join(WORKSPACE, 'reports/sheet_in_parts_raw');
const DEFAULT_MAX_BUDGET_USD = 4.0;

type SlotKey = 'parts_a' | 'parts_b' | 'sol_whole' | 'sol_parts';

interface SlotSpec {
  slot: SlotKey;
  cpKey: 'ts73' | 'ts78';
  seat: 'chatgpt' | 'sol';
  model: string;
  fam: 'openai';
  weighFirst: boolean;
  inParts: boolean;
  /** P4: slots of one group share one stop. */
  group: 'A' | 'B' | 'C';
}

const TERRA = { cpKey: 'ts73', seat: 'chatgpt', model: 'openai/gpt-6.1-terra', fam: 'openai' } as const;
const SOL = { cpKey: 'ts78', seat: 'sol', model: 'openai/gpt-6.1-sol', fam: 'openai' } as const;
const SLOT_ORDER: SlotSpec[] = [
  { slot: 'parts_a', ...TERRA, weighFirst: false, inParts: true, group: 'A' },
  { slot: 'parts_b', ...TERRA, weighFirst: true, inParts: true, group: 'B' },
  { slot: 'sol_whole', ...SOL, weighFirst: false, inParts: false, group: 'C' },
  { slot: 'sol_parts', ...SOL, weighFirst: false, inParts: true, group: 'C' },
];
const GROUP_STOP_USD = { A: 1.0, B: 1.0, C: 2.0 } as const;

const MODEL_PRICES_PER_M: Record<string, { input: number; cacheRead: number; output: number }> = {
  'gpt-6.1-terra': { input: 1.0, cacheRead: 0.05, output: 5.0 },
  'gpt-6.1-sol': { input: 2.0, cacheRead: 0.1, output: 10.0 },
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
  applySwitches(spec.slot);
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
      // C1, C8: every slot asks as Run 78 was asked, in two steps.
      bad_testimony_dashboard: { ...RUN78_DASHBOARD },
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
    ...(srcCp.bad_testimony_dashboard
      ? { bad_testimony_dashboard: { ...srcCp.bad_testimony_dashboard, sign_offs: {}, phase2_sealed_statements: {}, phase2_judge_acknowledgments: {} } }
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
  // C1, C8: the first of the two steps asks for the acknowledgment and the statement.
  assert(builtMsgsText.includes('dashboard_acknowledgment'), `${spec.slot}: no acknowledgment asked in the first call`);
  assert(builtMsgsText.includes('"statement"'), `${spec.slot}: no statement asked in the first call`);
  assert(builtMsgsText.includes('does not object; and it counts one.'), `${spec.slot}: the bad testimony rule is not the live one (C9)`);
  assert(!builtMsgsText.includes('YOUR SHEET IS ASKED FOR IN'), `${spec.slot}: words of the parts in the first call`);
  if (!spec.weighFirst) {
    assert(!builtMsgsText.includes('WEIGH FIRST'), `${spec.slot}: weigh first text found with the switch OFF`);
    assert.equal(laidRowsByVerseCount + defenderLaidRowsCount, 0, `${spec.slot}: weigh first rows found with the switch OFF`);
  } else {
    assert.equal(laidRowsByVerseCount, 12, `${spec.slot}: laid_rows_by_verse ${laidRowsByVerseCount}, expected 12`);
    assert.equal(defenderLaidRowsCount, 51, `${spec.slot}: defender_laid_rows ${defenderLaidRowsCount}, expected 51`);
  }
  return built;
}

/** C7: the engine checks a judge's quoted verses against `kjv_verses`; this reads the same rows from a file (md5 checked). */
const KJV_ROWS = new Map<string, { book: string; chapter: number; verse: number; text: string }>();
{
  const buf = zlib.gunzipSync(fs.readFileSync(path.join(WORKSPACE, 'inputs/kjv_verses.json.gz')));
  assert.equal(crypto.createHash('md5').update(buf).digest('hex'), KJV_FILE_MD5, 'kjv_verses.json.gz is not the exported table');
  for (const [book, chapter, verse, text] of JSON.parse(buf.toString('utf8')) as Array<[string, number, number, string]>) {
    KJV_ROWS.set(`${book} ${chapter}:${verse}`, { book, chapter, verse, text });
  }
}
function readKjvRows(refs: Array<{ book: string; chapter: number; verse: number }>) {
  return expandSheetCompanionRefs(refs)
    .map((x: { book: string; chapter: number; verse: number }) => KJV_ROWS.get(`${x.book} ${x.chapter}:${x.verse}`))
    .filter(Boolean);
}

/** C4: booked cost of every raw file already in the folder, except those of the slot being started (they are reused and counted there). */
function bookedInFolder(exceptSlot: string | null, onlySlots: string[] | null = null): number {
  if (!fs.existsSync(OUT_DIR)) return 0;
  let sum = 0;
  for (const f of fs.readdirSync(OUT_DIR)) {
    if (!f.endsWith('.raw.json')) continue;
    const d = JSON.parse(fs.readFileSync(path.join(OUT_DIR, f), 'utf8')) as { slot?: string; booked_usd?: unknown };
    if (d.slot === exceptSlot || (onlySlots && !onlySlots.includes(String(d.slot)))) continue;
    assert(typeof d.booked_usd === 'number' && Number.isFinite(d.booked_usd), `${f}: no booked cost`);
    sum += d.booked_usd;
  }
  return Number(sum.toFixed(6));
}

/** C3: items of the checklist that carry a grade in the sheet as merged by the engine. Numbers only, no verdicts. */
function sheetItems(cp: Record<string, any>) {
  const j = (cp.panel_judgments || [])[0] || {};
  const led = j.verdict_ledger || {};
  const cl = cp.canonical_checklist || {};
  const graded = (arr: any[], key: string) =>
    new Set((arr || []).filter(x => String(x?.[key] ?? '').trim()).map(x => String(x.id).trim().toUpperCase())).size;
  const got = {
    links: graded(led.links, 'status'),
    answer_checks: graded(led.answer_checks, 'grade'),
    collisions: graded(led.collisions, 'grade'),
  };
  const want = {
    links: (cl.defender_links || []).length + (cl.challenger_links || []).length,
    answer_checks: (cl.pressed_verses || []).length,
    collisions: (cl.collisions || []).length,
  };
  return {
    got,
    want,
    whole: want.links > 0 && (['links', 'answer_checks', 'collisions'] as const).every(k => got[k] === want[k]),
    removed: j.removed === true,
  };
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

  assert.equal(seen.length, 1);
  assert.equal(seen[0].url, 'https://api.openai.com/v1/chat/completions');
  assert.equal(seen[0].auth, 'Bearer sk-mock-openai-000000');
  return true;
}

function tagOf(slot: string, stage: string) {
  return `${slot} ${stage}`;
}

/** P6: a reply made from the stored sheet of the same run and judge; only the items that the last message lists. */
function walkCall(spec: SlotSpec) {
  const sheet = JSON.parse(fs.readFileSync(path.join(WORKSPACE, 'inputs/walk_sheets.json'), 'utf8'))[spec.cpKey];
  let shorted = false;
  return async (req: Record<string, unknown>) => {
    const msgs = req.messages as Array<{ content?: unknown }>;
    const last = String(msgs[msgs.length - 1]?.content || '');
    const stage = String(req.stage);
    let body: Record<string, unknown>;
    if (stage === 'PANEL_JUDGING' || stage.startsWith('PANEL_CALL1')) {
      body = { dashboard_acknowledgment: sheet.dashboard_acknowledgment || [], statement: sheet.statement || [] };
    } else {
      const ids = new Set([...last.matchAll(/^(?:Link|Answer check|Collision) (\S+)/gm)].map(m => m[1].toUpperCase()));
      if (WALK_SHORT && ids.size > 0 && !shorted) {
        shorted = true;
        for (const id of [...ids].slice(0, 2)) ids.delete(id);
      }
      const pick = (arr: any[]) => (arr || []).filter(x => ids.size === 0 || ids.has(String(x.id).toUpperCase()));
      body = {
        links: pick(sheet.links),
        answer_checks: pick(sheet.answer_checks),
        collisions: pick(sheet.collisions),
        concede_answers: sheet.concede_answers || [],
        statement_answers: sheet.statement_answers || [],
      };
    }
    return { text: JSON.stringify(body), prompt_tokens: 1, completion_tokens: WALK_TOKENS, finish_reason: 'stop' };
  };
}

async function main() {
  const isLive = process.argv.includes('--live');
  const isPreflightOnly = process.argv.includes('--preflight-only');
  assert(!(isLive && isPreflightOnly), 'Cannot combine --live and --preflight-only.');
  const maxBudgetUsd = Number(getArgValue(process.argv, '--cap') || DEFAULT_MAX_BUDGET_USD);
  const onlySlot = getArgValue(process.argv, '--only') as SlotKey | null;
  const priorSpentUsd = REPLAY_FILE ? 0 : Number((PRIOR_TEST_USD + bookedInFolder(onlySlot)).toFixed(6));
  const countPost = getArgValue(process.argv, '--count-post');
  assert(!(REPLAY_FILE && (isLive || isPreflightOnly)), 'Cannot combine --replay with --live or --preflight-only.');
  assert(!REPLAY_FILE || onlySlot, '--replay needs --only <slot>.');
  if (isLive) {
    assert(maxBudgetUsd <= DEFAULT_MAX_BUDGET_USD, 'The operator allowed $4.00 in all.');
    assert(onlySlot, 'A live start takes one slot: --only <slot> (C3).');
    assert(EXPECTED_SHA, 'A live start names the graded commit: --expected-sha <sha>.');
    if (onlySlot !== 'parts_a') {
      assert(/^\d{5}$/.test(String(countPost || '')), `${onlySlot} needs --count-post <Wall id> (P5).`);
    }
  }
  assert(Number.isFinite(maxBudgetUsd) && maxBudgetUsd > 0, 'Invalid --cap');
  assert(Number.isFinite(priorSpentUsd) && priorSpentUsd >= 0, 'Invalid --prior-spent');

  const selected = onlySlot
    ? SLOT_ORDER.filter(s => s.slot === onlySlot)
    : SLOT_ORDER;
  assert(selected.length > 0, `Unknown --only slot: ${String(onlySlot)}`);

  // Dry-run rebuild + upfront guard self-tests across all selected slots.
  const dumpDir = getArgValue(process.argv, '--dump-prompts');
  const builtChecks = selected.map(spec => {
    const cp = prepareSlotCheckpoint(spec);
    const msgs = cp.panel_prompts?.[0]?.messages || [];
    if (dumpDir) {
      fs.mkdirSync(dumpDir, { recursive: true });
      fs.writeFileSync(path.join(dumpDir, `${spec.slot}.json`), JSON.stringify(msgs, null, 1), 'utf8');
    }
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
      messages_sha256_16: sha256_16(JSON.stringify(msgs)),
      switches: { ...LIVE_SWITCHES, ...SLOT_SWITCHES[spec.slot] },
      dashboard_settings: cp.request?.bad_testimony_dashboard,
      ...(spec.cpKey === 'ts73' ? { limit: 'Run 73 is older than the dashboard: no positions page and no entries are served.' } : {}),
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
    mode: isPreflightOnly ? 'PREFLIGHT_ONLY' : isLive ? 'LIVE' : REPLAY_FILE ? 'REPLAY' : 'DRY_RUN',
    count_post: countPost,
    wt_root: WT_ROOT,
    engine_sha: ENGINE_SHA,
    cap_usd: maxBudgetUsd,
    prior_spent_usd: priorSpentUsd,
    selected_order: selected.map(s => s.slot),
    worst_case_selected_usd: totalWorstCaseSelected,
    self_tests: {
      all_selected_checkpoints_build_single_judge: true,
      upfront_guard_blocks_2_50_plus_sol: !guardBlock.allowed,
      upfront_guard_allows_2_20_plus_sol: guardAllow.allowed,
      s1_prices_full_max_tokens: true,
      mocked_transport_openai: transportMockOk,
      zero_reasoning_params_check: true,
      paid_calls_made: 0,
    },
    slots: builtChecks,
    blind_note: 'Zero AG verdicts, counts, or marks included (WALL-17655 #2).',
    paid_calls_made: 0,
  };

  if (!isLive && !isPreflightOnly && !REPLAY_FILE) {
    console.log(JSON.stringify(manifest, null, 2));
    return;
  }

  const keys = REPLAY_FILE ? { openaiKey: '', openaiUrl: '', metaKey: '', metaUrl: '' } : resolveApiKeys();
  const needOpenAi = selected.some(s => s.fam === 'openai');
  const preflight = REPLAY_FILE ? [] : await Promise.all([
    ...(needOpenAi ? [preflightProvider('openai', keys.openaiKey, keys.openaiUrl)] : []),
  ]);

  if (isPreflightOnly) {
    console.log(JSON.stringify({ ...manifest, preflight }, null, 2));
    return;
  }

  fs.mkdirSync(OUT_DIR, { recursive: true });
  const rawTransport = REPLAY_FILE
    ? { call: walkCall(selected[0]) }
    : buildLiveTransport(keys, createNodeLongTimeoutFetch());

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
          const reqText = (req.messages as Array<{ content?: unknown }> || []).map(m => String(m?.content || '')).join('\n');
          const wantsParts = stage.startsWith('PANEL_JUDGING_CALL2');
          assert.equal(reqText.includes('WEIGH FIRST'), spec.weighFirst && !stage.startsWith('PANEL_CALL1') && stage !== 'PANEL_JUDGING', `${tagOf(spec.slot, stage)}: weigh first text`);
          assert.equal(reqText.includes('YOUR SHEET IS ASKED FOR IN'), spec.inParts && (wantsParts || slotSeq >= 2) && !stage.startsWith('PANEL_CALL1'), `${tagOf(spec.slot, stage)}: words of the parts`);
          // S1 (W4 WALL-18131/18143): price the call at full req.max_tokens (not a lower estimate).
          const nextMax = estimateMaxCallUsd(spec.model, req.messages, reqMaxTokens);
          const seq = ++slotSeq;
          state.seq++;
          const tag = `parts_${spec.slot}_${String(seq).padStart(2, '0')}_${stage}`;
          const rawFile = path.join(OUT_DIR, `${tag}.raw.json`);

          if (dumpDir) fs.writeFileSync(path.join(dumpDir, `${tag}.json`), JSON.stringify(req.messages || [], null, 1), 'utf8');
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
          const groupSlots = SLOT_ORDER.filter(x => x.group === spec.group).map(x => String(x.slot));
          const groupSpent = Number((state.runSpentUsd + (REPLAY_FILE ? 0 : bookedInFolder(spec.slot, groupSlots))).toFixed(6));
          if (groupSpent >= GROUP_STOP_USD[spec.group]) {
            state.fatalAbort = `SLOT_STOP (${spec.slot}:${stage}): $${groupSpent} booked, stop $${GROUP_STOP_USD[spec.group]}`;
            throw new Error(state.fatalAbort);
          }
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
      db: { async readVersesByRefs(refs: Array<{ book: string; chapter: number; verse: number }>) { return readKjvRows(refs); } },
    };

    try {
      let cp = prepareSlotCheckpoint(spec);
      const trace = ['PANEL_BUILD', 'PANEL_JUDGING'];
      cp = await stagePanelJudging(cp, transports);
      // C1: the live stages of one judge, in the order of orchestrator/runner.ts, up to the end of the send-back.
      for (let step = 0; step < 60; step++) {
        const cur = String(cp.stage_cursor);
        if (cur === 'PANEL_CALL1_SENDBACK') cp = await stagePanelCall1SendBack(cp, transports);
        else if (cur === 'PANEL_JUDGING_CALL2') cp = await stagePanelJudgingCall2(cp, transports);
        else if (cur === 'PANEL_UNFINISHED_SHEET') cp = await stagePanelUnfinishedSheet(cp, transports);
        else if (cur === 'PANEL_CURING') cp = await stagePanelCuring(cp, transports);
        else break;
        trace.push(cur);
        if (cur === 'PANEL_CURING' && !['PANEL_CURING', 'PANEL_UNFINISHED_SHEET'].includes(String(cp.stage_cursor))) break;
      }
      slotsExecuted.push({
        slot: spec.slot,
        cursor_trace: trace,
        final_cursor: cp.stage_cursor,
        engine_error: cp.error ?? null,
        sheet_items: sheetItems(cp),
        unfinished_sheet: cp.panel_judgments?.[0]?.unfinished_sheet ?? null,
        sheet_part_changes: cp.panel_judgments?.[0]?.verdict_ledger?.sheet_part_changes ?? [],
        parts_log: (cp.enforcer_log || []).filter((l: { rule?: string }) => l.rule === 'SHEET-IN-PARTS').map((l: Record<string, unknown>) => ({ item: l.item, status: l.cure_status, reason: l.cure_reason })),
      });
    } catch (err) {
      runError = err instanceof Error ? err.message : String(err);
      slotsExecuted.push({ slot: spec.slot, error: runError });
      break;
    }
  }

  const summary = {
    ...manifest,
    mode: REPLAY_FILE ? 'REPLAY' : 'LIVE',
    preflight,
    slots_executed: slotsExecuted,
    total_calls: state.calls.length,
    paid_calls_made: REPLAY_FILE ? 0 : state.calls.length,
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
