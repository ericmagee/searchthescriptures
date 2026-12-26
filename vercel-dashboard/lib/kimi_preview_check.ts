import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  deriveSeatOutcome,
  extractCanonicalChecklist,
  parseJudgeLedgerJson,
  validateJudgeLedger,
  type VerdictLedger,
} from '../engine/core/verdict_ledger.ts';
import { createLiveLlmTransport, DEFAULT_PROVIDER_URLS } from '../engine/orchestrator/transports.ts';
import { resolveCallCostUsd } from '../engine/orchestrator/stages_persist.ts';
import { buildInitSystemPrompts, buildRoundUserPrompt } from '../engine/prompts/intake_prompts.ts';
import { createNodeLongTimeoutFetch } from './vercel_adapter.ts';

const DEFAULT_PREVIEW_FETCH = createNodeLongTimeoutFetch();

export const KIMI_PREVIEW_DEFAULT_RUN_TOKEN = 'ODV1-my4jcz16-u0o64j8r';
export const KIMI_PREVIEW_MODEL = 'moonshotai/kimi-k3.2-flash';
export const KIMI_PREVIEW_SEAT = 'kimi32flash';
export const KIMI_PREVIEW_MAX_TOKENS = 65_536;
export const KIMI_PREVIEW_TIME_LIMIT_SEC = 720;
export const KIMI_PREVIEW_HARD_CAP_USD = 0.35;
export const KIMI_PREVIEW_RESULT_CHUNK_CHARS = 12_000;
export const KIMI_PREVIEW_LOG_CHUNK_CHARS = 3_000;

export const KIMI_PREVIEW_STORAGE_NOTE =
  'Zero DB writes. State and raw replies are saved BEFORE parsing in per-instance memory and /tmp/kimi_check_<run>.json (readable via GET ?step=result&run=<word>&part=0), AND emitted in 3,000-char [KIMI_CHECK_CHUNK] lines to Vercel Function Runtime Logs so every byte remains readable via get_runtime_logs even if a later GET lands on a different instance.';

export const KIMI_PRICE_ROWS = [
  {
    model: 'kimi-k3.2-flash',
    input_per_m: 0.3,
    cache_read_per_m: 0.006,
    output_per_m: 1.2,
  },
  {
    model: 'moonshotai/kimi-k3.2-flash',
    input_per_m: 0.3,
    cache_read_per_m: 0.006,
    output_per_m: 1.2,
  },
];

export type KimiPreviewPaidStep = 'round' | 'judge';
export type KimiPreviewStep = 'preflight' | 'round' | 'judge' | 'result';

export interface KimiPreviewCallRecord {
  attempt: number;
  stage: string;
  model: string;
  elapsed_sec: number;
  finish_reason: string;
  normalized_finish_reason: string;
  prompt_tokens: number;
  cache_read_tokens: number;
  completion_tokens: number;
  call_cost_usd: number;
  expected_price_row_usd: number;
  provider_cost_usd: number | null;
  provider_cost_delta_usd: number | null;
  raw_text: string;
}

export interface KimiPreviewStepState {
  status: 'running' | 'done' | 'error' | 'stopped_by_cap';
  started_at: string;
  finished_at?: string;
  auth_source: string;
  calls: KimiPreviewCallRecord[];
  parse_result: Record<string, unknown> | null;
  pass_mark: {
    within_720s: boolean;
    not_cut_by_length: boolean;
    parser_passed: boolean;
    charge_matches_price_rows: boolean;
    provider_cost_reported: boolean;
    returns_used: number;
    pass: boolean;
  } | null;
  error?: string;
}

export interface KimiPreviewRunState {
  run: string;
  run_token: string;
  model: string;
  provider_road: 'vercel_gateway';
  cap_usd: number;
  total_spent_usd: number;
  stopped_by_cap: boolean;
  db_writes: 0;
  steps: Partial<Record<KimiPreviewPaidStep, KimiPreviewStepState>>;
}

export interface KimiPreviewCheckOptions {
  env?: Record<string, string | undefined>;
  fetchImpl?: typeof fetch;
  waitUntil?: (promise: Promise<unknown>) => void;
  /** Optional injected stored checkpoint for offline unit tests (bypasses Supabase GET). */
  checkpointOverride?: Record<string, unknown> | null;
  /** Optional directory for persisted per-run JSON state (defaults to os.tmpdir()). */
  stateDir?: string;
  /** Optional log sink (defaults to console.log). */
  logLine?: (line: string) => void;
}

const RUN_WORD_RE = /^[A-Za-z0-9_-]{3,48}$/;
const MEMORY_STORE = new Map<string, KimiPreviewRunState>();

export function clearKimiPreviewMemoryStoreForTest(): void {
  MEMORY_STORE.clear();
}

function jsonResponse(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body, null, 2), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
    },
  });
}

function stateFilePath(run: string, stateDir?: string): string {
  const dir = stateDir || os.tmpdir();
  return path.join(dir, `kimi_check_${run}.json`);
}

function loadRunState(run: string, stateDir?: string): KimiPreviewRunState | null {
  const mem = MEMORY_STORE.get(run);
  if (mem) return mem;
  try {
    const p = stateFilePath(run, stateDir);
    if (!fs.existsSync(p)) return null;
    const parsed = JSON.parse(fs.readFileSync(p, 'utf8')) as KimiPreviewRunState;
    if (parsed && parsed.run === run) {
      MEMORY_STORE.set(run, parsed);
      return parsed;
    }
  } catch {
    // ignore corrupt/unavailable tmp state
  }
  return null;
}

function saveRunState(state: KimiPreviewRunState, stateDir?: string): void {
  MEMORY_STORE.set(state.run, state);
  try {
    const p = stateFilePath(state.run, stateDir);
    fs.mkdirSync(path.dirname(p), { recursive: true });
    fs.writeFileSync(p, JSON.stringify(state), 'utf8');
  } catch {
    // memory + runtime logs still preserve full state
  }
}

function computeExpectedPriceRowUsd(
  promptTokens: number,
  cacheReadTokens: number,
  completionTokens: number,
): number {
  const uncachedIn = Math.max(0, promptTokens - cacheReadTokens);
  const raw =
    (uncachedIn * 0.3) / 1_000_000 +
    (cacheReadTokens * 0.006) / 1_000_000 +
    (completionTokens * 1.2) / 1_000_000;
  return Number(raw.toFixed(6));
}

function resolveGatewayAuthSource(
  env: Record<string, string | undefined>,
  reqOidc: string,
): 'AI_GATEWAY_API_KEY' | 'x-vercel-oidc-token' | 'VERCEL_OIDC_TOKEN' | 'none' {
  if ((env.AI_GATEWAY_API_KEY || '').trim()) return 'AI_GATEWAY_API_KEY';
  if (reqOidc.trim()) return 'x-vercel-oidc-token';
  if ((env.VERCEL_OIDC_TOKEN || '').trim()) return 'VERCEL_OIDC_TOKEN';
  return 'none';
}

function resolveGatewayEndpoint(
  env: Record<string, string | undefined>,
  reqOidc: string,
): { url: string; apiKey: string } {
  const apiKey =
    (env.AI_GATEWAY_API_KEY || '').trim() ||
    reqOidc.trim() ||
    (env.VERCEL_OIDC_TOKEN || '').trim();
  if (!apiKey) {
    throw new Error('No Vercel AI Gateway credential available (AI_GATEWAY_API_KEY / x-vercel-oidc-token / VERCEL_OIDC_TOKEN)');
  }
  const url =
    (env.AI_GATEWAY_API_URL || '').trim() ||
    (env.VERCEL_AI_GATEWAY_URL || '').trim() ||
    DEFAULT_PROVIDER_URLS.vercel_gateway;
  return { url, apiKey };
}

function doesChargeMatchPriceRows(rec: KimiPreviewCallRecord): boolean {
  const localOk = Math.abs(rec.call_cost_usd - rec.expected_price_row_usd) <= 1e-6;
  if (!localOk) return false;
  if (rec.provider_cost_usd != null) {
    const tol = Math.max(0.005, rec.expected_price_row_usd * 0.15);
    return Math.abs(rec.provider_cost_usd - rec.expected_price_row_usd) <= tol;
  }
  return true;
}

function emitRawChunksToRuntimeLog(
  logLine: (line: string) => void,
  run: string,
  step: KimiPreviewPaidStep,
  authSource: string,
  rec: KimiPreviewCallRecord,
): void {
  const { raw_text, ...meta } = rec;
  const totalLen = raw_text.length;
  const totalChunks = Math.max(1, Math.ceil(totalLen / KIMI_PREVIEW_LOG_CHUNK_CHARS));
  logLine(
    `[KIMI_CHECK_META] ${JSON.stringify({
      run,
      step,
      auth_source: authSource,
      ...meta,
      raw_chars: totalLen,
      chunk_total: totalChunks,
    })}`,
  );
  for (let idx = 0; idx < totalChunks; idx++) {
    const slice = raw_text.slice(
      idx * KIMI_PREVIEW_LOG_CHUNK_CHARS,
      (idx + 1) * KIMI_PREVIEW_LOG_CHUNK_CHARS,
    );
    logLine(
      `[KIMI_CHECK_CHUNK] ${JSON.stringify({
        run,
        step,
        attempt: rec.attempt,
        chunk_idx: idx,
        chunk_total: totalChunks,
        text: slice,
      })}`,
    );
  }
}

async function fetchStoredCheckpointReadOnly(
  runToken: string,
  env: Record<string, string | undefined>,
  fetchImpl: typeof fetch,
): Promise<Record<string, unknown>> {
  const supabaseUrl = (env.SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const serviceKey = (env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!supabaseUrl || !serviceKey) {
    throw new Error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required for read-only checkpoint load');
  }
  const url =
    `${supabaseUrl}/rest/v1/debate_checkpoints` +
    `?run_token=eq.${encodeURIComponent(runToken)}&select=run_token,checkpoint&limit=1`;
  const res = await fetchImpl(url, {
    method: 'GET',
    headers: {
      apikey: serviceKey,
      authorization: `Bearer ${serviceKey}`,
      accept: 'application/json',
    },
  });
  if (!res.ok) {
    const txt = await res.text().catch(() => '');
    throw new Error(`Read-only checkpoint GET failed (HTTP ${res.status}): ${txt.slice(0, 200)}`);
  }
  const rows = (await res.json()) as Array<{ run_token?: string; checkpoint?: Record<string, unknown> }>;
  const cp = rows?.[0]?.checkpoint;
  if (!cp || typeof cp !== 'object') {
    throw new Error(`Stored checkpoint not found for run_token "${runToken}"`);
  }
  return cp;
}

function parseRoundC1Output(rawText: string): {
  ok: boolean;
  has_l1: boolean;
  has_l3_or_l4: boolean;
  link_count: number;
  char_len: number;
  defects: string[];
} {
  const text = String(rawText || '').trim();
  const defects: string[] = [];
  if (text.length < 200) defects.push(`round reply too short (${text.length} chars)`);
  const hasL1 = /\[L1\]/i.test(text);
  const hasL3OrL4 = /\[L[34]\]/i.test(text);
  const linkHits = text.match(/^[ \t>*#_-]*(?:LINK\s+[CD]?\d+|C\d+\b|D\d+\b)/gim) || [];
  if (!hasL1) defects.push('missing [L1] verse tags');
  if (!hasL3OrL4) defects.push('missing [L3]/[L4] layer tags');
  if (linkHits.length === 0) defects.push('missing declared chain links');
  return {
    ok: defects.length === 0,
    has_l1: hasL1,
    has_l3_or_l4: hasL3OrL4,
    link_count: linkHits.length,
    char_len: text.length,
    defects,
  };
}

function isCall2LedgerUserMessage(content: string): boolean {
  return content.includes('"answer_checks"') && content.includes('"links"');
}

function isCall1OnlyMessages(messages: Array<{ role: string; content: string }>): boolean {
  const joined = messages.map(m => m.content).join('\n');
  return joined.includes('dashboard_acknowledgment') && !joined.includes('"answer_checks"');
}

export function resolveJudgePromptMessages(cp: Record<string, unknown>): {
  messages: Array<{ role: string; content: string }>;
  source: string;
} {
  const panelPrompts = Array.isArray(cp.panel_prompts)
    ? (cp.panel_prompts as Array<{ seat?: string; messages?: Array<{ role?: string; content?: string }> }>)
    : [];
  const basePrompt = panelPrompts.find(p => Array.isArray(p?.messages) && p.messages.length >= 2);
  const baseMsgs = basePrompt?.messages
    ? basePrompt.messages.map(m => ({ role: String(m.role || ''), content: String(m.content || '') }))
    : null;

  if (baseMsgs && !isCall1OnlyMessages(baseMsgs)) {
    return { messages: baseMsgs, source: `panel_prompts:${basePrompt?.seat || '0'}` };
  }

  const panelJudgments = Array.isArray(cp.panel_judgments)
    ? (cp.panel_judgments as Array<{
        seat?: string;
        conversation_messages?: Array<{ role?: string; content?: string }>;
      }>)
    : [];

  let splitFallback: { messages: Array<{ role: string; content: string }>; source: string } | null = null;
  for (const j of panelJudgments) {
    const conv = Array.isArray(j?.conversation_messages) ? j.conversation_messages : [];
    const idx = conv.findIndex(
      m => String(m?.role || '') === 'user' && isCall2LedgerUserMessage(String(m?.content || '')),
    );
    if (idx < 0) continue;
    const prefix = conv.slice(0, idx + 1).map(m => ({
      role: String(m.role || ''),
      content: String(m.content || ''),
    }));
    const isSplit = /YOUR SHEET IS ASKED FOR IN/i.test(prefix[idx].content);
    const candidate = { messages: prefix, source: `panel_judgments:${j.seat || '0'}:call2[0..${idx}]` };
    if (!isSplit) return candidate;
    if (!splitFallback) splitFallback = candidate;
  }

  if (splitFallback) return splitFallback;
  if (baseMsgs) return { messages: baseMsgs, source: `panel_prompts_fallback:${basePrompt?.seat || '0'}` };
  throw new Error('Stored checkpoint has no panel_prompts or panel_judgments messages for judge check');
}

function buildJudgeRepairUserMessage(defects: Array<{ item_id?: string; code?: string; reason?: string }>): string {
  const list = defects
    .slice(0, 25)
    .map((d, i) => `${i + 1}. [${d.item_id || 'LEDGER'} / ${d.code || 'DEFECT'}] ${d.reason || ''}`)
    .join('\n');
  return (
    'Your previous JSON ledger failed mechanical validation on the items below.\n' +
    'Return ONE complete corrected JSON object matching the exact schema with all defects fixed and nothing else:\n' +
    list
  );
}

async function executePaidStep(
  state: KimiPreviewRunState,
  step: KimiPreviewPaidStep,
  reqOidc: string,
  authSource: string,
  allowReturn: boolean,
  opts: KimiPreviewCheckOptions,
): Promise<void> {
  const env = opts.env ?? process.env;
  const fetchImpl = opts.fetchImpl ?? DEFAULT_PREVIEW_FETCH;
  const logLine = opts.logLine ?? ((line: string) => console.log(line));
  const stepState = state.steps[step]!;

  try {
    const cp =
      opts.checkpointOverride ??
      (await fetchStoredCheckpointReadOnly(state.run_token, env, fetchImpl));

    const gatewayEndpoint = resolveGatewayEndpoint(env, reqOidc);
    const llm = createLiveLlmTransport({
      endpoints: { vercel_gateway: gatewayEndpoint },
      timeoutMs: KIMI_PREVIEW_TIME_LIMIT_SEC * 1000,
      idleTimeoutMs: KIMI_PREVIEW_TIME_LIMIT_SEC * 1000,
      headersTimeoutMs: KIMI_PREVIEW_TIME_LIMIT_SEC * 1000,
      maxTries: 1,
      fetchImpl,
    });

    const runSingleCall = async (
      attempt: number,
      stage: string,
      messages: Array<{ role: string; content: string }>,
    ): Promise<KimiPreviewCallRecord> => {
      const t0 = Date.now();
      const res = await llm.call({
        fam: 'vercel_gateway',
        model: KIMI_PREVIEW_MODEL,
        stage,
        seat: KIMI_PREVIEW_SEAT,
        messages,
        max_tokens: KIMI_PREVIEW_MAX_TOKENS,
        timeout_ms: KIMI_PREVIEW_TIME_LIMIT_SEC * 1000,
        idle_timeout_ms: KIMI_PREVIEW_TIME_LIMIT_SEC * 1000,
      });
      const elapsedSec = Number(((Date.now() - t0) / 1000).toFixed(2));
      const promptTokens = Number(res.prompt_tokens || 0);
      const cacheReadTokens = Number(res.cache_read_tokens || 0);
      const completionTokens = Number(res.completion_tokens || 0);
      const expectedUsd = computeExpectedPriceRowUsd(promptTokens, cacheReadTokens, completionTokens);
      const providerCost =
        typeof res.cost_usd === 'number' && Number.isFinite(res.cost_usd) && res.cost_usd > 0
          ? Number(res.cost_usd.toFixed(6))
          : null;
      const resolved = resolveCallCostUsd(
        {
          stage,
          seat: KIMI_PREVIEW_SEAT,
          model: KIMI_PREVIEW_MODEL,
          m: KIMI_PREVIEW_MODEL,
          i: Math.max(0, promptTokens - cacheReadTokens),
          cr: cacheReadTokens,
          o: completionTokens,
          prompt_tokens: promptTokens,
          completion_tokens: completionTokens,
          cost_usd: 0,
        },
        KIMI_PRICE_ROWS,
      );
      const callCostUsd = Number(resolved.usd.toFixed(6));
      const billedForCap = Number(Math.max(callCostUsd, providerCost ?? 0).toFixed(6));
      state.total_spent_usd = Number((state.total_spent_usd + billedForCap).toFixed(6));
      state.stopped_by_cap = state.total_spent_usd >= state.cap_usd;

      const rec: KimiPreviewCallRecord = {
        attempt,
        stage,
        model: KIMI_PREVIEW_MODEL,
        elapsed_sec: elapsedSec,
        finish_reason: String(res.finish_reason || ''),
        normalized_finish_reason: String(res.normalized_finish_reason || res.finish_reason || ''),
        prompt_tokens: promptTokens,
        cache_read_tokens: cacheReadTokens,
        completion_tokens: completionTokens,
        call_cost_usd: callCostUsd,
        expected_price_row_usd: expectedUsd,
        provider_cost_usd: providerCost,
        provider_cost_delta_usd: providerCost != null ? Number((providerCost - expectedUsd).toFixed(6)) : null,
        raw_text: String(res.text || ''),
      };

      // Persist raw reply + telemetry BEFORE any parser runs (Entry 40 / WALL-19944 #3 / WALL-19947 #2).
      stepState.calls.push(rec);
      saveRunState(state, opts.stateDir);
      emitRawChunksToRuntimeLog(logLine, state.run, step, authSource, rec);
      return rec;
    };

    if (step === 'round') {
      const reqObj = (cp.request || {}) as { topic?: string };
      const rounds = (cp.rounds || {}) as Record<string, string>;
      const topic = String(reqObj.topic || 'Did Christ have a biological father?');
      const initPrompts = buildInitSystemPrompts({
        defenderProfile: 'plain',
        challengerProfile: 'plain',
      });
      const userPrompt = buildRoundUserPrompt({
        roundKey: 'C1',
        topic,
        isOracle: false,
        rounds: { CR1: String(rounds.CR1 || '') },
      });
      const callRec = await runSingleCall(1, 'ROUND_C1', [
        { role: 'system', content: initPrompts.csys },
        { role: 'user', content: userPrompt },
      ]);

      let parseResult: Record<string, unknown>;
      let parserPassed = false;
      try {
        const parsed = parseRoundC1Output(callRec.raw_text);
        parserPassed = parsed.ok;
        parseResult = parsed;
      } catch (err) {
        parseResult = { ok: false, error: err instanceof Error ? err.message : String(err) };
      }

      const within720s = callRec.elapsed_sec <= KIMI_PREVIEW_TIME_LIMIT_SEC;
      const notCutByLength = callRec.normalized_finish_reason.toLowerCase() !== 'length';
      const chargeMatches = doesChargeMatchPriceRows(callRec);
      const providerCostReported = callRec.provider_cost_usd != null;
      const pass = within720s && notCutByLength && parserPassed && chargeMatches;

      stepState.status = 'done';
      stepState.finished_at = new Date().toISOString();
      stepState.parse_result = parseResult;
      stepState.pass_mark = {
        within_720s: within720s,
        not_cut_by_length: notCutByLength,
        parser_passed: parserPassed,
        charge_matches_price_rows: chargeMatches,
        provider_cost_reported: providerCostReported,
        returns_used: 0,
        pass,
      };
      saveRunState(state, opts.stateDir);
      logLine(
        `[KIMI_CHECK_DONE] ${JSON.stringify({
          run: state.run,
          step,
          total_spent_usd: state.total_spent_usd,
          pass_mark: stepState.pass_mark,
          parse_result: parseResult,
        })}`,
      );
      return;
    }

    // step === 'judge'
    const resolvedJudgePrompt = resolveJudgePromptMessages(cp);
    const rounds = (cp.rounds || {}) as Record<string, string>;
    const checklist = extractCanonicalChecklist(rounds);
    const judgeMessages = resolvedJudgePrompt.messages;

    const firstCall = await runSingleCall(1, 'PANEL_JUDGING', judgeMessages);

    const evaluateJudgeRaw = (rawText: string): {
      parsed_ok: boolean;
      valid: boolean;
      defects: Array<{ item_id?: string; code?: string; reason?: string }>;
      derived: Record<string, unknown> | null;
      error?: string;
    } => {
      try {
        const ledger: VerdictLedger | null = parseJudgeLedgerJson(rawText, checklist);
        if (!ledger) {
          return {
            parsed_ok: false,
            valid: false,
            defects: [{ item_id: 'LEDGER', code: 'UNPARSEABLE_JSON', reason: 'parseJudgeLedgerJson returned null' }],
            derived: null,
          };
        }
        const val = validateJudgeLedger(ledger, rounds, undefined, checklist);
        const derived = deriveSeatOutcome(ledger);
        return {
          parsed_ok: true,
          valid: val.valid,
          defects: (val.defects || []).map(d => ({ item_id: d.item_id, code: d.code, reason: d.reason })),
          derived: {
            result_word: derived.result_word,
            framework_verdict: derived.framework_verdict,
            defense_standing: derived.defense_standing,
            challenge_standing: derived.challenge_standing,
            keystone: derived.keystone,
          },
        };
      } catch (err) {
        return {
          parsed_ok: false,
          valid: false,
          defects: [],
          derived: null,
          error: err instanceof Error ? err.message : String(err),
        };
      }
    };

    let finalEval = evaluateJudgeRaw(firstCall.raw_text);
    let returnsUsed = 0;

    if (
      allowReturn &&
      !finalEval.valid &&
      firstCall.normalized_finish_reason.toLowerCase() !== 'length' &&
      !state.stopped_by_cap &&
      firstCall.elapsed_sec < KIMI_PREVIEW_TIME_LIMIT_SEC - 60
    ) {
      returnsUsed = 1;
      const repairMessages = [
        ...judgeMessages,
        { role: 'assistant', content: firstCall.raw_text },
        { role: 'user', content: buildJudgeRepairUserMessage(finalEval.defects) },
      ];
      const secondCall = await runSingleCall(2, 'PANEL_CURING', repairMessages);
      finalEval = evaluateJudgeRaw(secondCall.raw_text);
    }

    const lastCall = stepState.calls[stepState.calls.length - 1];
    const within720s = stepState.calls.every(c => c.elapsed_sec <= KIMI_PREVIEW_TIME_LIMIT_SEC);
    const notCutByLength = lastCall.normalized_finish_reason.toLowerCase() !== 'length';
    const parserPassed = finalEval.parsed_ok && finalEval.valid;
    const chargeMatches = stepState.calls.every(doesChargeMatchPriceRows);
    const providerCostReported = stepState.calls.every(c => c.provider_cost_usd != null);
    const pass = within720s && notCutByLength && parserPassed && chargeMatches;

    stepState.status = 'done';
    stepState.finished_at = new Date().toISOString();
    stepState.parse_result = { ...finalEval, prompt_source: resolvedJudgePrompt.source };
    stepState.pass_mark = {
      within_720s: within720s,
      not_cut_by_length: notCutByLength,
      parser_passed: parserPassed,
      charge_matches_price_rows: chargeMatches,
      provider_cost_reported: providerCostReported,
      returns_used: returnsUsed,
      pass,
    };
    saveRunState(state, opts.stateDir);
    logLine(
      `[KIMI_CHECK_DONE] ${JSON.stringify({
        run: state.run,
        step,
        total_spent_usd: state.total_spent_usd,
        pass_mark: stepState.pass_mark,
        parse_result: finalEval,
      })}`,
    );
  } catch (err) {
    stepState.status = 'error';
    stepState.finished_at = new Date().toISOString();
    stepState.error = err instanceof Error ? err.message : String(err);
    saveRunState(state, opts.stateDir);
    logLine(
      `[KIMI_CHECK_ERROR] ${JSON.stringify({
        run: state.run,
        step,
        error: stepState.error,
        total_spent_usd: state.total_spent_usd,
      })}`,
    );
  }
}

function summarizeStepWithoutRaw(st?: KimiPreviewStepState) {
  if (!st) return null;
  return {
    status: st.status,
    started_at: st.started_at,
    finished_at: st.finished_at ?? null,
    auth_source: st.auth_source,
    calls: st.calls.map(({ raw_text, ...meta }) => ({ ...meta, raw_chars: raw_text.length })),
    parse_result: st.parse_result,
    pass_mark: st.pass_mark,
    error: st.error ?? null,
  };
}

/**
 * Preview-only Kimi K3.2 Flash paid check GET handler (WALL-19944 #3/#4 & WALL-19947 #2/#3).
 *
 * Caller: Vercel connector plain `GET` through Preview Deployment Protection (NO `ENGINE_AUTH_TOKEN` header).
 * Hard-blocked in production (`VERCEL_ENV === 'production'` -> 403).
 * Endpoints:
 *   - `GET /api/preview/kimi-check?step=preflight` -> FREE Gateway auth/token availability check.
 *   - `GET /api/preview/kimi-check?step=round&run=<word>` -> 1 full stored Run 84 round (one-use per run, $0.35 cap).
 *   - `GET /api/preview/kimi-check?step=judge&run=<word>` -> 1 full stored Run 84 judge sheet (<=1 return, $0.35 cap).
 *   - `GET /api/preview/kimi-check?step=result&run=<word>&target=round|judge&part=0` -> status + chunked raw reply.
 */
export async function handleKimiPreviewCheckRequest(
  request: Request,
  opts: KimiPreviewCheckOptions = {},
): Promise<Response> {
  const env = opts.env ?? process.env;
  if ((env.VERCEL_ENV || '').trim().toLowerCase() === 'production') {
    return jsonResponse(
      { ok: false, error: 'Preview check route is disabled in production.', code: 'PREVIEW_ONLY' },
      403,
    );
  }

  if (request.method.toUpperCase() !== 'GET') {
    return jsonResponse({ ok: false, error: 'Use plain GET for the preview check route.', code: 'METHOD_NOT_ALLOWED' }, 405);
  }

  const url = new URL(request.url);
  const stepRaw = (url.searchParams.get('step') || 'preflight').trim().toLowerCase();
  const reqOidc = (request.headers.get('x-vercel-oidc-token') || '').trim();
  const authSource = resolveGatewayAuthSource(env, reqOidc);

  if (stepRaw === 'preflight') {
    const ok = authSource !== 'none';
    return jsonResponse(
      {
        ok,
        step: 'preflight',
        model: KIMI_PREVIEW_MODEL,
        provider_road: 'vercel_gateway',
        auth_source: authSource,
        has_gateway_key: Boolean((env.AI_GATEWAY_API_KEY || '').trim()),
        has_request_oidc_token: Boolean(reqOidc),
        has_env_oidc_token: Boolean((env.VERCEL_OIDC_TOKEN || '').trim()),
        cap_usd: KIMI_PREVIEW_HARD_CAP_USD,
        time_limit_sec: KIMI_PREVIEW_TIME_LIMIT_SEC,
        db_writes: 0,
        storage_note: KIMI_PREVIEW_STORAGE_NOTE,
        ...(ok
          ? {}
          : { error: 'No Vercel AI Gateway sign-in token or API key found on this preview instance; refusing paid calls.' }),
      },
      ok ? 200 : 503,
    );
  }

  const run = (url.searchParams.get('run') || '').trim();
  if (!RUN_WORD_RE.test(run)) {
    return jsonResponse(
      {
        ok: false,
        error: 'Query parameter run=<word> is required (3 to 48 ASCII letters, digits, _ or -).',
        code: 'INVALID_RUN_WORD',
      },
      400,
    );
  }

  if (stepRaw === 'result') {
    const state = loadRunState(run, opts.stateDir);
    if (!state) {
      return jsonResponse(
        {
          ok: false,
          step: 'result',
          run,
          found_on_instance: false,
          db_writes: 0,
          error:
            'Run state is not present on this serverless instance (/tmp and memory are instance-local). Read [KIMI_CHECK_META], [KIMI_CHECK_CHUNK], and [KIMI_CHECK_DONE] lines for this run from Vercel Function Runtime Logs.',
          storage_note: KIMI_PREVIEW_STORAGE_NOTE,
        },
        404,
      );
    }

    const targetParam = (url.searchParams.get('target') || '').trim().toLowerCase();
    const targetStep: KimiPreviewPaidStep | null =
      targetParam === 'round' || targetParam === 'judge'
        ? targetParam
        : state.steps.judge
          ? 'judge'
          : state.steps.round
            ? 'round'
            : null;
    const attemptParam = Number(url.searchParams.get('attempt') || '0');
    const partParam = Math.max(0, Math.floor(Number(url.searchParams.get('part') || '0') || 0));

    let rawSlice: Record<string, unknown> | null = null;
    if (targetStep && state.steps[targetStep]?.calls.length) {
      const stepCalls = state.steps[targetStep]!.calls;
      const picked =
        attemptParam > 0
          ? stepCalls.find(c => c.attempt === attemptParam) ?? stepCalls[stepCalls.length - 1]
          : stepCalls[stepCalls.length - 1];
      const fullRaw = picked.raw_text || '';
      const totalParts = Math.max(1, Math.ceil(fullRaw.length / KIMI_PREVIEW_RESULT_CHUNK_CHARS));
      const clampedPart = Math.min(partParam, totalParts - 1);
      const start = clampedPart * KIMI_PREVIEW_RESULT_CHUNK_CHARS;
      const chunk = fullRaw.slice(start, start + KIMI_PREVIEW_RESULT_CHUNK_CHARS);
      rawSlice = {
        target: targetStep,
        attempt: picked.attempt,
        part: clampedPart,
        total_parts: totalParts,
        total_chars: fullRaw.length,
        has_more: clampedPart + 1 < totalParts,
        next_part: clampedPart + 1 < totalParts ? clampedPart + 1 : null,
        raw_chunk: chunk,
      };
    }

    return jsonResponse(
      {
        ok: true,
        step: 'result',
        run: state.run,
        run_token: state.run_token,
        model: state.model,
        provider_road: state.provider_road,
        cap_usd: state.cap_usd,
        total_spent_usd: state.total_spent_usd,
        stopped_by_cap: state.stopped_by_cap,
        db_writes: 0,
        steps: {
          round: summarizeStepWithoutRaw(state.steps.round),
          judge: summarizeStepWithoutRaw(state.steps.judge),
        },
        raw_reply: rawSlice,
        storage_note: KIMI_PREVIEW_STORAGE_NOTE,
      },
      200,
    );
  }

  if (stepRaw !== 'round' && stepRaw !== 'judge') {
    return jsonResponse(
      { ok: false, error: 'Invalid step: expected preflight, round, judge, or result.', code: 'INVALID_STEP' },
      400,
    );
  }
  const step: KimiPreviewPaidStep = stepRaw;

  const runToken =
    (url.searchParams.get('run_token') || KIMI_PREVIEW_DEFAULT_RUN_TOKEN).trim() ||
    KIMI_PREVIEW_DEFAULT_RUN_TOKEN;
  const allowReturn = (url.searchParams.get('allow_return') || 'true').trim().toLowerCase() !== 'false';
  const priorSpentParam = Number(url.searchParams.get('prior_spent_usd') || '0');
  const priorSpentExtra = Number.isFinite(priorSpentParam) && priorSpentParam > 0 ? priorSpentParam : 0;

  // One-use idempotency per (run, step): NEVER pay a second time for a step that already started or finished!
  let state = loadRunState(run, opts.stateDir);
  if (state?.steps[step]) {
    return jsonResponse(
      {
        ok: state.steps[step]!.status !== 'error',
        already_started: true,
        paid_call_made: false,
        run: state.run,
        step,
        total_spent_usd: state.total_spent_usd,
        cap_usd: state.cap_usd,
        stopped_by_cap: state.stopped_by_cap,
        db_writes: 0,
        step_state: summarizeStepWithoutRaw(state.steps[step]),
        poll: `/api/preview/kimi-check?step=result&run=${encodeURIComponent(run)}&target=${step}&part=0`,
        storage_note: KIMI_PREVIEW_STORAGE_NOTE,
      },
      200,
    );
  }

  // Free pre-check BEFORE first paid call (WALL-19947 #3)
  if (authSource === 'none') {
    return jsonResponse(
      {
        ok: false,
        paid_call_made: false,
        run,
        step,
        auth_source: 'none',
        db_writes: 0,
        error: 'No Vercel AI Gateway sign-in token or API key found on this preview instance; refusing paid call.',
      },
      503,
    );
  }

  if (!state) {
    state = {
      run,
      run_token: runToken,
      model: KIMI_PREVIEW_MODEL,
      provider_road: 'vercel_gateway',
      cap_usd: KIMI_PREVIEW_HARD_CAP_USD,
      total_spent_usd: Number(priorSpentExtra.toFixed(6)),
      stopped_by_cap: priorSpentExtra >= KIMI_PREVIEW_HARD_CAP_USD,
      db_writes: 0,
      steps: {},
    };
  } else if (priorSpentExtra > state.total_spent_usd) {
    state.total_spent_usd = Number(priorSpentExtra.toFixed(6));
    state.stopped_by_cap = state.total_spent_usd >= state.cap_usd;
  }

  if (state.total_spent_usd >= state.cap_usd) {
    state.stopped_by_cap = true;
    state.steps[step] = {
      status: 'stopped_by_cap',
      started_at: new Date().toISOString(),
      finished_at: new Date().toISOString(),
      auth_source: authSource,
      calls: [],
      parse_result: null,
      pass_mark: {
        within_720s: true,
        not_cut_by_length: false,
        parser_passed: false,
        charge_matches_price_rows: true,
        provider_cost_reported: false,
        returns_used: 0,
        pass: false,
      },
    };
    saveRunState(state, opts.stateDir);
    return jsonResponse(
      {
        ok: false,
        paid_call_made: false,
        stopped_by_cap: true,
        run: state.run,
        step,
        cap_usd: state.cap_usd,
        total_spent_usd: state.total_spent_usd,
        db_writes: 0,
        step_state: summarizeStepWithoutRaw(state.steps[step]),
      },
      200,
    );
  }

  state.steps[step] = {
    status: 'running',
    started_at: new Date().toISOString(),
    auth_source: authSource,
    calls: [],
    parse_result: null,
    pass_mark: null,
  };
  saveRunState(state, opts.stateDir);

  const syncMode = (url.searchParams.get('sync') || '').trim() === '1' || !opts.waitUntil;
  const work = executePaidStep(state, step, reqOidc, authSource, allowReturn, opts);

  if (!syncMode && opts.waitUntil) {
    opts.waitUntil(work);
    return jsonResponse(
      {
        ok: true,
        started: true,
        run: state.run,
        run_token: state.run_token,
        step,
        status: 'running',
        model: KIMI_PREVIEW_MODEL,
        provider_road: 'vercel_gateway',
        auth_source: authSource,
        cap_usd: state.cap_usd,
        total_spent_usd: state.total_spent_usd,
        db_writes: 0,
        poll: `/api/preview/kimi-check?step=result&run=${encodeURIComponent(run)}&target=${step}&part=0`,
        storage_note: KIMI_PREVIEW_STORAGE_NOTE,
      },
      202,
    );
  }

  await work;
  return jsonResponse(
    {
      ok: state.steps[step]!.pass_mark?.pass === true,
      started: true,
      run: state.run,
      run_token: state.run_token,
      step,
      status: state.steps[step]!.status,
      model: KIMI_PREVIEW_MODEL,
      provider_road: 'vercel_gateway',
      auth_source: authSource,
      cap_usd: state.cap_usd,
      total_spent_usd: state.total_spent_usd,
      stopped_by_cap: state.stopped_by_cap,
      db_writes: 0,
      step_state: summarizeStepWithoutRaw(state.steps[step]),
      poll: `/api/preview/kimi-check?step=result&run=${encodeURIComponent(run)}&target=${step}&part=0`,
      storage_note: KIMI_PREVIEW_STORAGE_NOTE,
    },
    200,
  );
}
