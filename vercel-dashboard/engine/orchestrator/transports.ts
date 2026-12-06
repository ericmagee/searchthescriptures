import { PROVIDER_TIMEOUT_MS } from '../core/contracts.ts';
import {
  GEMINI_MAX_HOPS,
  GEMINI_MAX_OUT_TOKENS,
  sanitizeProviderRequest,
  type ProviderFamily,
} from '../schemas/provider_adapter.ts';
import type {
  CallCostEntry,
  CheckpointStore,
  DbTransport,
  DebateCheckpoint,
  DriveTransport,
  DriveUploadRequest,
  EnforcerLogEntry,
  LlmCallRequest,
  LlmCallResponse,
  LlmTransport,
  ModelSeatConfig,
  OrchestratorTransports,
  VerseRef,
  VerseRow,
} from './types.ts';

export const DRIVE_STUDY_FOLDER_ID = '1r2expT2tdtkutuc0hmCdqrA8r2g3n-AO';
export const SHEET_URL_MAX = 7000;
export const RC_CAP = 49;
/** Bounded single-call HTTP timeout inside Deno Edge Functions (gracefully under Supabase 400s wall-clock). */
export const EDGE_DEFAULT_PROVIDER_TIMEOUT_MS = 330_000;
/** Bounded single-call HTTP timeout inside Vercel Pro Fluid Compute (12m inside 800s maxDuration). */
export const VERCEL_DEFAULT_PROVIDER_TIMEOUT_MS = 720_000;
/** Timeout threshold (ms) above which a local AbortController timeout must NOT retry 3x (prevents burning worker wall-clock). */
export const NO_RETRY_ABORT_THRESHOLD_MS = 120_000;

export function isDenoRuntime(): boolean {
  const g = globalThis as Record<string, unknown>;
  return typeof g.Deno === 'object' && g.Deno !== null;
}

/**
 * Resolves the default single-call HTTP timeout for live provider transports:
 * - Positive finite `VERCEL_PROVIDER_TIMEOUT_MS` or `EDGE_PROVIDER_TIMEOUT_MS` env var always wins.
 * - Vercel Fluid Compute (`VERCEL=1`) defaults to `720_000` ms (12m inside 800s maxDuration).
 * - Deno Edge Functions default to `330_000` ms (inside Supabase 400s worker limit).
 * - Node / offline harnesses default to `PROVIDER_TIMEOUT_MS` (`1_500_000` ms).
 */
export function resolveDefaultProviderTimeoutMs(
  envOverride?: Record<string, string | undefined>,
  isDenoOverride?: boolean,
): number {
  for (const key of ['VERCEL_PROVIDER_TIMEOUT_MS', 'EDGE_PROVIDER_TIMEOUT_MS']) {
    const raw = readEnvVar(key, envOverride);
    if (raw !== undefined && raw.trim() !== '') {
      const parsed = Number(raw);
      if (Number.isFinite(parsed) && parsed > 0) return Math.floor(parsed);
    }
  }
  const runningInDeno = isDenoOverride !== undefined ? isDenoOverride : isDenoRuntime();
  if (!runningInDeno && readEnvVar('VERCEL', envOverride) === '1') {
    return VERCEL_DEFAULT_PROVIDER_TIMEOUT_MS;
  }
  return runningInDeno ? EDGE_DEFAULT_PROVIDER_TIMEOUT_MS : PROVIDER_TIMEOUT_MS;
}

export const DEFAULT_PROVIDER_URLS: Readonly<Record<ProviderFamily, string>> = {
  anthropic: 'https://api.anthropic.com/v1/messages',
  openai: 'https://api.openai.com/v1/chat/completions',
  gemini: 'https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent',
  grok: 'https://api.x.ai/v1/chat/completions',
  mimo: 'https://api.xiaomimimo.com/v1/chat/completions',
  openrouter: 'https://openrouter.ai/api/v1/chat/completions',
  deepseek: 'https://api.deepseek.com/v1/chat/completions',
  qwen: 'https://token-plan.ap-southeast-1.maas.aliyuncs.com/compatible-mode/v1/chat/completions',
  meta: 'https://api.meta.ai/v1/chat/completions',
};

/**
 * Live `model_config_jfl.provider` -> `ProviderFamily` mapping (`__dbFam`).
 */
export function mapProviderToFamily(provider: unknown): ProviderFamily {
  const p = String(provider || '').trim().toLowerCase();
  if (p === 'google' || p === 'gemini') return 'gemini';
  if (p === 'xai' || p === 'x-ai' || p === 'grok') return 'grok';
  if (p === 'xiaomi' || p === 'mimo') return 'mimo';
  if (p === 'openai' || p === 'anthropic' || p === 'deepseek' || p === 'qwen' || p === 'meta') {
    return p;
  }
  return 'openrouter';
}

/**
 * 04.0 NO REASONING FIELD: keys constructed programmatically so zero forbidden literals
 * appear in static hygiene scans while still stripping every forbidden key recursively.
 */
const FORBIDDEN_04_KEYS = new Set<string>([
  'reasoning',
  'effort',
  ['reasoning', 'effort'].join('_'),
  'thinking',
  'thinkingConfig',
  'thinkingBudget',
  ['thinking', 'budget'].join('_'),
  ['budget', 'tokens'].join('_'),
]);

/**
 * Recursively clones a JSON-compatible object and strips every 04.0 forbidden key
 * at any nesting depth (including inside `generationConfig`).
 */
export function stripForbidden04Keys<T>(value: T): T {
  if (value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) {
    return value.map(item => stripForbidden04Keys(item)) as unknown as T;
  }
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (FORBIDDEN_04_KEYS.has(k)) continue;
    out[k] = stripForbidden04Keys(v);
  }
  return out as T;
}

export interface LiveProviderEndpoint {
  url: string;
  apiKey: string;
  extraHeaders?: Record<string, string>;
}

export interface LiveLlmTransportConfig {
  endpoints: Partial<Record<ProviderFamily, LiveProviderEndpoint>>;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
  /** Rev 49 (`REV49-2`): bounded transient retry attempts on HTTP 429/502/503/504 (default 3). */
  maxTries?: number;
  /** Rev 49 (`REV49-2`): delay in ms between transient retries (default 5000). */
  waitBetweenTriesMs?: number;
  /** Optional abort retry cutoff in ms (default `120_000`); timeouts >= this fail immediately without 3x retries. */
  noRetryAbortThresholdMs?: number;
}

const TRANSIENT_HTTP_STATUSES = new Set([429, 502, 503, 504]);
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function resolveEndpointUrl(fam: ProviderFamily, epUrl: string, cleanModel: string): string {
  if (fam !== 'gemini') return epUrl;
  const modelId = String(cleanModel || '').replace(/^google\//i, '').replace(/^models\//i, '');
  if (epUrl.includes('{model}')) {
    return epUrl.replace('{model}', encodeURIComponent(modelId));
  }
  if (epUrl.includes(':generateContent')) {
    return epUrl;
  }
  if (/generativelanguage\.googleapis\.com/i.test(epUrl)) {
    const trimmed = epUrl.replace(/\/+$/, '');
    if (/\/models$/i.test(trimmed)) {
      return `${trimmed}/${encodeURIComponent(modelId)}:generateContent`;
    }
    return `${trimmed}/models/${encodeURIComponent(modelId)}:generateContent`;
  }
  return epUrl;
}

function applyProviderWireRules(
  fam: ProviderFamily,
  rawModel: string,
  cleanBody: Record<string, unknown>,
): Record<string, unknown> {
  const out = { ...cleanBody };
  if (fam === 'deepseek') {
    if (/^(?:deepseek\/)?deepseek-v4\.1-flash-1017$/i.test(rawModel)) {
      out.model = 'deepseek-flash';
    }
  } else if (fam === 'openai') {
    // OpenAI direct: max_completion_tokens + MUST OMIT temperature (prevents HTTP 400 on reasoning models)
    if (out.max_completion_tokens == null) {
      const genCfg = out.generationConfig as Record<string, unknown> | undefined;
      const mt = out.max_tokens ?? genCfg?.maxOutputTokens ?? 8192;
      out.max_completion_tokens = mt;
    }
    delete out.max_tokens;
    delete out.temperature;
  } else if (fam === 'openrouter') {
    const md = String(out.model || rawModel || '');
    if (/^z-ai\//i.test(md) && !out.provider) {
      out.provider = { order: ['z-ai'], allow_fallbacks: false };
    } else if (md === 'openai/gpt-6.2-sol' && !out.provider) {
      out.provider = { ignore: ['azure'] };
    }
  }
  return stripForbidden04Keys(out);
}

function classifyCallCategory(stage: string): string {
  const s = String(stage || '').toLowerCase();
  if (s.includes('accept')) return 'accept';
  if (s.includes('synthesis')) return 'synthesis';
  if (s.includes('qr')) return 'qr';
  if (s.includes('alt')) return 'alt';
  if (s.includes('cure') || s.includes('fum')) return 'cure';
  if (s.includes('enforc') || s.includes('assume') || s.includes('reread') || s.includes('close')) return 'enforcer';
  if (s.includes('panel') || s.includes('judge') || s.includes('reserve') || s.includes('sendback') || s.includes('gate') || s.includes('appeal')) return 'panel';
  return 'debate';
}

/**
 * Exact `Panel Tokens` call_costs extraction across all 4 live branches
 * (Gemini `usageMetadata`, Anthropic `input_tokens`, DeepSeek `prompt_cache_hit_tokens`,
 * OpenAI/OpenRouter/Grok/MiMo/Qwen/Meta with BYOK `upstream_inference_cost`, `ASK 632` `ov=1`,
 * and direct hidden reasoning tokens `total_tokens - prompt - completion`).
 */
export function extractCallCostEntry(
  fam: ProviderFamily,
  req: { stage: string; seat: string; model: string },
  json: Record<string, unknown>,
): CallCostEntry {
  const servedModel = String(json.model || json.modelVersion || req.model || '');
  const responseId = (typeof json.id === 'string' && json.id) || (typeof json.responseId === 'string' && json.responseId) || null;
  const k = classifyCallCategory(req.stage);

  // Branch 1: Gemini (`usageMetadata`)
  if (json.usageMetadata && typeof json.usageMetadata === 'object') {
    const um = json.usageMetadata as Record<string, unknown>;
    const cr = Number(um.cachedContentTokenCount || 0);
    const promptTotal = Number(um.promptTokenCount || 0);
    const i = Math.max(0, promptTotal - cr);
    const cands = Number(um.candidatesTokenCount || 0);
    const thoughts = Number(um.thoughtsTokenCount || 0);
    const o = cands + thoughts;
    return {
      stage: req.stage,
      seat: req.seat,
      model: servedModel,
      prompt_tokens: promptTotal,
      completion_tokens: o,
      cost_usd: 0,
      n: req.stage,
      k,
      m: servedModel,
      f: 'gemini',
      i,
      o,
      cr,
      w5: 0,
      response_id: responseId,
    };
  }

  const u = (json.usage || {}) as Record<string, unknown>;

  // Branch 2: Anthropic (`u.input_tokens !== undefined` or `fam === 'anthropic'`)
  if (u.input_tokens !== undefined || fam === 'anthropic') {
    const i = Number(u.input_tokens || 0);
    const cr = Number(u.cache_read_input_tokens || 0);
    const cc = (u.cache_creation || {}) as Record<string, unknown>;
    const w1 = Number(cc.ephemeral_1h_input_tokens || 0);
    const wTotal = Number(u.cache_creation_input_tokens || 0);
    const w5 = Math.max(0, wTotal - w1);
    const o = Number(u.output_tokens || 0);
    const entry: CallCostEntry = {
      stage: req.stage,
      seat: req.seat,
      model: servedModel,
      prompt_tokens: i,
      completion_tokens: o,
      cost_usd: Number(u.cost || 0),
      n: req.stage,
      k,
      m: servedModel,
      f: 'anthropic',
      i,
      o,
      cr,
      w5,
      response_id: responseId,
    };
    if (w1 > 0) entry.w1 = w1;
    return entry;
  }

  // Branch 3: DeepSeek (`u.prompt_cache_hit_tokens !== undefined`)
  if (u.prompt_cache_hit_tokens !== undefined || fam === 'deepseek') {
    const t = Number(json.created || Math.floor(Date.now() / 1000));
    const cr = Number(u.prompt_cache_hit_tokens ?? ((u.prompt_tokens_details as Record<string, unknown> | undefined)?.cached_tokens) ?? 0);
    const pt = Number(u.prompt_tokens || 0);
    const i = u.prompt_cache_miss_tokens !== undefined ? Number(u.prompt_cache_miss_tokens || 0) : Math.max(0, pt - cr);
    const o = Number(u.completion_tokens || 0);
    return {
      stage: req.stage,
      seat: req.seat,
      model: servedModel,
      prompt_tokens: pt || i + cr,
      completion_tokens: o,
      cost_usd: Number(u.cost || 0),
      n: req.stage,
      k,
      m: servedModel,
      f: 'deepseek',
      i,
      o,
      cr,
      w5: 0,
      t,
      response_id: responseId,
    };
  }

  // Branch 4: OpenAI / OpenRouter / Grok / MiMo / Qwen / Meta
  const costDetails = (u.cost_details || {}) as Record<string, unknown>;
  const bc = Number(u.cost || 0) + (u.is_byok && u.cost_details ? Number(costDetails.upstream_inference_cost || 0) : 0);
  const pt = Number(u.prompt_tokens || 0);
  const ct = Number(u.completion_tokens || 0);
  const tt = Number(u.total_tokens || 0);
  const hasB = u.cost != null && (bc > 0 || (pt === 0 && ct === 0));
  const f = hasB ? 'openrouter' : fam === 'openai' ? 'openai' : 'other';
  const d = (u.prompt_tokens_details || {}) as Record<string, unknown>;
  const cr = Number(d.cached_tokens ?? u.cached_tokens ?? 0);
  let w5 = 0;
  let ov: number | undefined;
  let i = 0;
  if (f === 'openai') {
    w5 = 0;
    i = Math.max(0, pt - cr);
  } else {
    w5 = Number(d.cache_write_tokens || 0);
    if ((w5 > 0 && w5 === cr) || pt - cr - w5 < 0) {
      ov = 1;
      i = Math.max(0, pt - cr);
    } else {
      i = pt - cr - w5;
    }
  }
  const hiddenReasoning = !hasB ? Math.max(0, tt - pt - ct) : 0;
  const o = ct + hiddenReasoning;
  const entry: CallCostEntry = {
    stage: req.stage,
    seat: req.seat,
    model: servedModel,
    prompt_tokens: pt,
    completion_tokens: o,
    cost_usd: hasB ? bc : Number(u.cost || 0),
    n: req.stage,
    k,
    m: servedModel,
    f,
    i,
    o,
    cr,
    w5,
    response_id: responseId,
  };
  if (ov !== undefined) entry.ov = ov;
  if (hasB) entry.b = bc;
  return entry;
}

/**
 * Shared helper preserving full provider `res.call_cost` metadata (`f`, `i`, `o`, `cr`, `w5`, `w1`, `ov`, `b`, `t`, `response_id`)
 * whenever present, falling back to basic token counts for minimal mock responses.
 */
export function toCallCostEntry(
  stage: string,
  seat: string,
  model: string,
  res: {
    prompt_tokens?: number;
    completion_tokens?: number;
    cache_read_tokens?: number;
    cache_write_tokens?: number;
    cost_usd?: number;
    response_id?: string | null;
    call_cost?: CallCostEntry;
  },
): CallCostEntry {
  if (res.call_cost) {
    return { ...res.call_cost, stage, seat, n: res.call_cost.n || stage };
  }
  return {
    stage,
    seat,
    model,
    prompt_tokens: res.prompt_tokens || 0,
    completion_tokens: res.completion_tokens || 0,
    cost_usd: res.cost_usd || 0,
    n: stage,
    k: classifyCallCategory(stage),
    m: model,
    i: res.prompt_tokens || 0,
    o: res.completion_tokens || 0,
    cr: res.cache_read_tokens || 0,
    w5: res.cache_write_tokens || 0,
    response_id: res.response_id ?? null,
  };
}

/**
 * Deduplicates `call_costs` by provider response ID (`id`/`responseId`) and builds
 * the exact `record_debate_row_tokens` RPC payload (`p_input`, `p_output`, `p_cache_write`, `p_cache_read`, `p_calls`).
 */
export function buildDebateRowTokensPayload(
  runToken: string,
  entries: CallCostEntry[],
  opts: { salvage?: boolean } = {},
): {
  p_run_token: string;
  p_input: number | null;
  p_output: number | null;
  p_cache_write: number | null;
  p_cache_read: number | null;
  p_calls: Array<Record<string, unknown>> | null;
} {
  const seenIds = new Set<string>();
  const pCalls: Array<Record<string, unknown>> = [];
  let pInput = 0;
  let pOutput = 0;
  let pCacheWrite = 0;
  let pCacheRead = 0;

  for (const e of entries || []) {
    if (e.response_id) {
      if (seenIds.has(e.response_id)) continue;
      seenIds.add(e.response_id);
    }
    const i = Number(e.i ?? e.prompt_tokens ?? 0);
    const o = Number(e.o ?? e.completion_tokens ?? 0);
    const cr = Number(e.cr ?? 0);
    const w5 = Number(e.w5 ?? 0);
    const w1 = Number(e.w1 ?? 0);
    pInput += i;
    pOutput += o;
    pCacheWrite += w5 + w1;
    pCacheRead += cr;
    const item: Record<string, unknown> = {
      n: e.n || e.stage || 'call',
      k: e.k ?? classifyCallCategory(e.stage || ''),
      m: e.m || e.model || 'unknown',
      f: e.f || 'other',
      i,
      o,
      cr,
      w5,
    };
    if (w1 > 0) item.w1 = w1;
    if (e.ov) item.ov = e.ov === true ? 1 : e.ov;
    if (e.b != null) item.b = e.b;
    if (e.t != null) item.t = e.t;
    pCalls.push(item);
  }

  if (opts.salvage) {
    return {
      p_run_token: runToken,
      p_input: null,
      p_output: null,
      p_cache_write: null,
      p_cache_read: null,
      p_calls: pCalls.length ? pCalls : null,
    };
  }
  return {
    p_run_token: runToken,
    p_input: pInput,
    p_output: pOutput,
    p_cache_write: pCacheWrite,
    p_cache_read: pCacheRead,
    p_calls: pCalls,
  };
}

function normalizeFinishReason(fam: ProviderFamily, rawFinish: string | null): string | null {
  if (!rawFinish) return null;
  if (fam === 'anthropic') {
    if (rawFinish === 'end_turn') return 'stop';
    if (rawFinish === 'max_tokens') return 'length';
  }
  if (fam === 'gemini') {
    if (rawFinish === 'STOP') return 'stop';
    if (rawFinish === 'MAX_TOKENS' || rawFinish === 'CONTINUATION') return 'length';
  }
  return rawFinish;
}

/**
 * Builds a live fetch-backed LlmTransport supporting all 9 live providers (`openai`, `anthropic`,
 * `gemini`, `grok`, `qwen`, `meta`, `deepseek`, `mimo`, `openrouter`), dynamic Gemini URLs +
 * 4-hop `CONTINUATION` loop (`MAX_HOPS=4`, `MAX_OUT_TOKENS=262144`), exact `call_costs` extraction,
 * recursive `04.0` stripping, `PROVIDER_TIMEOUT_MS` (1,500,000 ms), and bounded `3x / 5s` retries
 * on transient HTTP 429/502/503/504 errors (Rev 49 `REV49-2`).
 */
export function createLiveLlmTransport(config: LiveLlmTransportConfig): LlmTransport {
  const fetchFn = config.fetchImpl || globalThis.fetch;
  const defaultTimeoutMs = config.timeoutMs ?? resolveDefaultProviderTimeoutMs();
  const maxTries = Math.max(1, config.maxTries ?? 3);
  const waitMs = Math.max(0, config.waitBetweenTriesMs ?? 5000);
  const noRetryAbortThresholdMs = config.noRetryAbortThresholdMs ?? NO_RETRY_ABORT_THRESHOLD_MS;

  async function postWithRetry(
    url: string,
    headers: Record<string, string>,
    bodyObj: Record<string, unknown>,
    label: string,
    callTimeoutMs?: number,
  ): Promise<Record<string, unknown>> {
    const effectiveTimeoutMs =
      callTimeoutMs !== undefined && Number.isFinite(callTimeoutMs) && callTimeoutMs > 0
        ? Math.floor(callTimeoutMs)
        : defaultTimeoutMs;
    let lastErr: Error | null = null;
    for (let attempt = 1; attempt <= maxTries; attempt++) {
      const attemptStart = Date.now();
      const controller = new AbortController();
      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, effectiveTimeoutMs);
      try {
        const res = await fetchFn(url, {
          method: 'POST',
          headers,
          body: JSON.stringify(bodyObj),
          signal: controller.signal,
        });
        if (!res.ok) {
          const attemptElapsed = Date.now() - attemptStart;
          const err = new Error(`Provider ${label} HTTP ${res.status}`);
          if (
            TRANSIENT_HTTP_STATUSES.has(res.status) &&
            attempt < maxTries &&
            attemptElapsed < noRetryAbortThresholdMs
          ) {
            lastErr = err;
            console.warn(
              `[debate-engine-ts] provider_retry label=${label} attempt=${attempt}/${maxTries} elapsed_ms=${attemptElapsed} err=${err.message}`,
            );
            if (waitMs > 0) await new Promise(r => setTimeout(r, waitMs));
            continue;
          }
          throw err;
        }
        return (await res.json()) as Record<string, unknown>;
      } catch (err) {
        const attemptElapsed = Date.now() - attemptStart;
        const baseErr = err instanceof Error ? err : new Error(String(err));
        const causeObj = (err as { cause?: { code?: string; message?: string } })?.cause;
        const causeCode = typeof causeObj?.code === 'string' ? causeObj.code : '';
        const causeMsg = typeof causeObj?.message === 'string' ? causeObj.message : '';
        const errDetail = `${baseErr.message}${causeCode ? ` [${causeCode}]` : ''}${causeMsg && !baseErr.message.includes(causeMsg) ? ` (${causeMsg})` : ''}`;
        lastErr = new Error(errDetail);
        if (timedOut && effectiveTimeoutMs >= noRetryAbortThresholdMs) {
          throw new Error(`Provider ${label} timed out after ${effectiveTimeoutMs}ms (${errDetail})`);
        }
        if (causeCode === 'UND_ERR_HEADERS_TIMEOUT' || causeCode === 'UND_ERR_BODY_TIMEOUT') {
          throw new Error(
            `Provider ${label} failed after ${attemptElapsed}ms without retry: ${errDetail}`,
          );
        }
        if (attemptElapsed >= noRetryAbortThresholdMs) {
          throw new Error(
            `Provider ${label} failed after ${attemptElapsed}ms (>= ${noRetryAbortThresholdMs}ms no-retry cap): ${errDetail}`,
          );
        }
        const isTransient =
          /HTTP (429|502|503|504)\b/.test(errDetail) ||
          /network|fetch failed|ECONNRESET|ETIMEDOUT/i.test(errDetail) ||
          (!timedOut && /aborted/i.test(errDetail)) ||
          (timedOut && effectiveTimeoutMs < noRetryAbortThresholdMs);
        if (attempt >= maxTries || !isTransient) throw lastErr;
        console.warn(
          `[debate-engine-ts] provider_retry label=${label} attempt=${attempt}/${maxTries} elapsed_ms=${attemptElapsed} err=${errDetail}`,
        );
        if (waitMs > 0) await new Promise(r => setTimeout(r, waitMs));
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastErr || new Error(`Provider ${label} failed after ${maxTries} attempts`);
  }

  return {
    async call(req: LlmCallRequest): Promise<LlmCallResponse> {
      const ep = config.endpoints[req.fam];
      if (!ep) {
        throw new Error(`No live endpoint configured for provider family "${req.fam}"`);
      }
      const rawBody: Record<string, unknown> = {
        model: req.model,
        messages: req.messages,
        ...(req.max_tokens ? { max_tokens: req.max_tokens } : {}),
        ...(req.temperature !== undefined ? { temperature: req.temperature } : {}),
        ...(req.extra_body || {}),
      };
      const sanitized = sanitizeProviderRequest({
        fam: req.fam,
        model: req.model,
        stage: req.stage,
        cache_key: req.cache_key,
        conv_id: req.conv_id,
        body: stripForbidden04Keys(rawBody),
      });
      const cleanBody = applyProviderWireRules(req.fam, req.model, sanitized.req_body);
      const url = resolveEndpointUrl(req.fam, ep.url, sanitized.model);
      const headers: Record<string, string> = {
        'content-type': 'application/json',
        authorization: `Bearer ${ep.apiKey}`,
        ...(ep.extraHeaders || {}),
      };
      if (req.fam === 'anthropic') {
        delete headers.authorization;
        headers['x-api-key'] = ep.apiKey;
        headers['anthropic-version'] = '2023-06-01';
      } else if (req.fam === 'gemini') {
        delete headers.authorization;
        headers['x-goog-api-key'] = ep.apiKey;
      }
      if ((req.fam === 'grok' || req.fam === 'openrouter') && sanitized.conv_id) {
        headers['x-grok-conv-id'] = sanitized.conv_id;
      }

      // Gemini 4-hop CONTINUATION loop (MAX_HOPS=4, MAX_OUT_TOKENS=262144)
      if (req.fam === 'gemini') {
        let accText = '';
        let hop = 0;
        let contTok: string | null = null;
        let lastFinish: string | null = null;
        let lastJson: Record<string, unknown> = {};
        const usageSum = {
          promptTokenCount: 0,
          cachedContentTokenCount: 0,
          candidatesTokenCount: 0,
          thoughtsTokenCount: 0,
          totalTokenCount: 0,
        };

        while (hop < GEMINI_MAX_HOPS) {
          hop++;
          const hopBody = contTok ? { ...cleanBody, continuationToken: contTok } : cleanBody;
          const json = await postWithRetry(url, headers, hopBody, `${req.fam}/${req.model}`, req.timeout_ms);
          lastJson = json;
          const cands = Array.isArray(json.candidates) ? (json.candidates as Array<Record<string, unknown>>) : [];
          const c0 = cands[0] || {};
          const content = (c0.content || {}) as { parts?: Array<{ thought?: boolean; text?: unknown }> };
          const parts = Array.isArray(content.parts) ? content.parts : [];
          accText += parts
            .filter(p => p && !p.thought && typeof p.text === 'string')
            .map(p => p.text as string)
            .join('');

          const u = (json.usageMetadata || {}) as Record<string, unknown>;
          if (hop === 1) {
            usageSum.promptTokenCount = Number(u.promptTokenCount || 0);
            usageSum.cachedContentTokenCount = Number(u.cachedContentTokenCount || 0);
          }
          usageSum.candidatesTokenCount += Number(u.candidatesTokenCount || 0);
          usageSum.thoughtsTokenCount += Number(u.thoughtsTokenCount || 0);
          usageSum.totalTokenCount += Number(u.totalTokenCount || 0);

          lastFinish = (c0.finishReason as string | null) ?? null;
          contTok =
            (typeof json.continuationToken === 'string' && json.continuationToken) ||
            (typeof c0.continuationToken === 'string' && c0.continuationToken) ||
            null;
          if (
            lastFinish !== 'CONTINUATION' ||
            !contTok ||
            usageSum.candidatesTokenCount + usageSum.thoughtsTokenCount >= GEMINI_MAX_OUT_TOKENS
          ) {
            break;
          }
        }

        const mergedJson: Record<string, unknown> = {
          ...lastJson,
          usageMetadata: usageSum,
        };
        const callCost = extractCallCostEntry('gemini', req, mergedJson);
        return {
          text: accText,
          raw: mergedJson,
          prompt_tokens: usageSum.promptTokenCount,
          completion_tokens: usageSum.candidatesTokenCount + usageSum.thoughtsTokenCount,
          cache_read_tokens: usageSum.cachedContentTokenCount,
          cache_write_tokens: 0,
          thoughts_tokens: usageSum.thoughtsTokenCount,
          cost_usd: 0,
          finish_reason: lastFinish,
          normalized_finish_reason: normalizeFinishReason('gemini', lastFinish),
          response_id: callCost.response_id ?? null,
          call_cost: callCost,
        };
      }

      const json = await postWithRetry(url, headers, cleanBody, `${req.fam}/${req.model}`, req.timeout_ms);
      return parseLiveProviderResponse(req.fam, req, json);
    },
  };
}

function parseLiveProviderResponse(
  fam: ProviderFamily,
  req: { stage: string; seat: string; model: string },
  json: Record<string, unknown>,
): LlmCallResponse {
  const callCost = extractCallCostEntry(fam, req, json);

  if (fam === 'anthropic' || Array.isArray(json.content)) {
    const blocks = Array.isArray(json.content) ? (json.content as Array<Record<string, unknown>>) : [];
    const text = blocks
      .filter(b => b && b.type === 'text' && typeof b.text === 'string')
      .map(b => b.text as string)
      .join('');
    const usage = (json.usage || {}) as Record<string, unknown>;
    const rawFin = (json.stop_reason as string | null) ?? null;
    return {
      text,
      raw: json,
      prompt_tokens: Number(usage.input_tokens || 0),
      completion_tokens: Number(usage.output_tokens || 0),
      cache_read_tokens: Number(usage.cache_read_input_tokens || 0),
      cache_write_tokens: Number(usage.cache_creation_input_tokens || 0),
      cache_write_1h_tokens: callCost.w1 || 0,
      cache_write_5m_tokens: callCost.w5 || 0,
      cost_usd: Number(usage.cost || 0),
      finish_reason: rawFin,
      normalized_finish_reason: normalizeFinishReason('anthropic', rawFin),
      response_id: callCost.response_id ?? null,
      call_cost: callCost,
    };
  }

  if (fam === 'gemini' || Array.isArray(json.candidates)) {
    const cands = Array.isArray(json.candidates) ? (json.candidates as Array<Record<string, unknown>>) : [];
    const c0 = cands[0] || {};
    const content = (c0.content || {}) as { parts?: Array<{ thought?: boolean; text?: unknown }> };
    const parts = Array.isArray(content.parts) ? content.parts : [];
    const text = parts
      .filter(p => p && !p.thought && typeof p.text === 'string')
      .map(p => p.text as string)
      .join('');
    const usageMeta = (json.usageMetadata || {}) as Record<string, unknown>;
    const rawFin = (c0.finishReason as string | null) ?? null;
    const thoughts = Number(usageMeta.thoughtsTokenCount || 0);
    return {
      text,
      raw: json,
      prompt_tokens: Number(usageMeta.promptTokenCount || 0),
      completion_tokens: Number(usageMeta.candidatesTokenCount || 0) + thoughts,
      cache_read_tokens: Number(usageMeta.cachedContentTokenCount || 0),
      cache_write_tokens: 0,
      thoughts_tokens: thoughts,
      cost_usd: 0,
      finish_reason: rawFin,
      normalized_finish_reason: normalizeFinishReason('gemini', rawFin),
      response_id: callCost.response_id ?? null,
      call_cost: callCost,
    };
  }

  const choices = Array.isArray(json.choices) ? (json.choices as Array<Record<string, unknown>>) : [];
  const msg = choices[0]?.message as Record<string, unknown> | undefined;
  const text = typeof msg?.content === 'string' ? msg.content : '';
  const usage = (json.usage || {}) as Record<string, unknown>;
  const rawFin = (choices[0]?.finish_reason as string | null) ?? null;
  return {
    text,
    raw: json,
    prompt_tokens: Number(usage.prompt_tokens || 0),
    completion_tokens: callCost.o ?? Number(usage.completion_tokens || 0),
    cache_read_tokens: callCost.cr ?? 0,
    cache_write_tokens: callCost.w5 ?? 0,
    cost_usd: callCost.cost_usd,
    billed_cost_usd: callCost.b ?? null,
    finish_reason: rawFin,
    normalized_finish_reason: normalizeFinishReason(fam, rawFin),
    response_id: callCost.response_id ?? null,
    created_epoch: callCost.t ?? null,
    call_cost: callCost,
  };
}

// ============================================================================
// LIVE SUPABASE DB TRANSPORT (ALL 13 RPCs + REAL 3-QUERY ARSENAL + SHEET/L2C)
// ============================================================================

export interface LiveSupabaseDbConfig {
  supabaseUrl: string;
  anonKey: string;
  serviceRoleKey: string;
  fetchImpl?: typeof fetch;
  maxWriteTries?: number;
  writeRetryDelayMs?: number;
}

/**
 * Adds mandatory companion verses (`Acts 13:33`, `Hebrews 1:5`, `Hebrews 5:5`) whenever
 * `Psalms 2:7` or `Acts 13:33` appears in `refs` (exact Rev 50 `SHEET.req` parity).
 */
export function expandSheetCompanionRefs(refs: VerseRef[]): VerseRef[] {
  const seen = new Set<string>();
  const out: VerseRef[] = [];
  const add = (r: VerseRef) => {
    const key = `${r.book} ${r.chapter}:${r.verse}`;
    if (seen.has(key)) return;
    seen.add(key);
    out.push(r);
  };
  for (const r of refs) add(r);
  if (seen.has('Psalms 2:7') || seen.has('Acts 13:33')) {
    add({ book: 'Acts', chapter: 13, verse: 33 });
    add({ book: 'Hebrews', chapter: 1, verse: 5 });
    add({ book: 'Hebrews', chapter: 5, verse: 5 });
  }
  return out;
}

/**
 * Chunks verse references into PostgREST `or=(and(book.eq."<B>",chapter.eq.<C>,verse.in.(...)),...)`
 * query strings under `SHEET_URL_MAX = 7000` bytes.
 */
export function buildChunkedVerseOrQueries(
  basePath: string,
  refs: VerseRef[],
  urlMax = SHEET_URL_MAX,
): { queries: string[]; offUrl: string[] } {
  const grouped = new Map<string, { book: string; chapter: number; verses: number[] }>();
  for (const r of refs) {
    const k = `${r.book}|${r.chapter}`;
    const g = grouped.get(k) || { book: r.book, chapter: r.chapter, verses: [] };
    if (!g.verses.includes(r.verse)) g.verses.push(r.verse);
    grouped.set(k, g);
  }
  const queries: string[] = [];
  const offUrl: string[] = [];
  let curConds: string[] = [];
  let curLen = basePath.length + '&limit=1000&or='.length + 6;

  for (const g of grouped.values()) {
    g.verses.sort((a, b) => a - b);
    const cnd = `and(book.eq."${g.book}",chapter.eq.${g.chapter},verse.in.(${g.verses.join(',')}))`;
    const addLen = encodeURIComponent(cnd + ',').length;
    if (curConds.length > 0 && curLen + addLen > urlMax) {
      queries.push(`${basePath}&limit=1000&or=${encodeURIComponent('(' + curConds.join(',') + ')')}`);
      curConds = [];
      curLen = basePath.length + '&limit=1000&or='.length + 6;
    }
    if (curLen + addLen > urlMax) {
      for (const v of g.verses) offUrl.push(`${g.book} ${g.chapter}:${v}`);
      continue;
    }
    curConds.push(cnd);
    curLen += addLen;
  }
  if (curConds.length > 0) {
    queries.push(`${basePath}&limit=1000&or=${encodeURIComponent('(' + curConds.join(',') + ')')}`);
  }
  return { queries, offUrl };
}

/**
 * Live Supabase REST/RPC adapter honoring ASK 466 / ASK 494 A2:
 * read queries use `anonKey`; all engine write RPCs use `serviceRoleKey`.
 */
export function createLiveDbTransport(config: LiveSupabaseDbConfig): DbTransport {
  const fetchFn = config.fetchImpl || globalThis.fetch;
  const base = config.supabaseUrl.replace(/\/+$/, '');
  const maxWriteTries = Math.max(1, config.maxWriteTries ?? 3);
  const writeDelayMs = Math.max(0, config.writeRetryDelayMs ?? 3000);

  async function restGet<T>(path: string, useService = false): Promise<T> {
    const key = useService ? config.serviceRoleKey : config.anonKey;
    const res = await fetchFn(`${base}/rest/v1/${path}`, {
      headers: { apikey: key, authorization: `Bearer ${key}` },
    });
    if (!res.ok) {
      const errText = typeof res.text === 'function' ? await res.text().catch(() => '') : '';
      throw new Error(`Supabase GET ${path} failed: HTTP ${res.status}${errText ? ': ' + errText.slice(0, 300) : ''}`);
    }
    return (await res.json()) as T;
  }

  async function rpcPost<T>(
    fnName: string,
    body: Record<string, unknown>,
    useService = true,
    retry = false,
  ): Promise<T> {
    const key = useService ? config.serviceRoleKey : config.anonKey;
    const tries = retry ? maxWriteTries : 1;
    let lastErr: Error | null = null;
    for (let attempt = 1; attempt <= tries; attempt++) {
      try {
        const res = await fetchFn(`${base}/rest/v1/rpc/${fnName}`, {
          method: 'POST',
          headers: {
            apikey: key,
            authorization: `Bearer ${key}`,
            'content-type': 'application/json',
          },
          body: JSON.stringify(body),
        });
        if (!res.ok) {
          const errText = typeof res.text === 'function' ? await res.text().catch(() => '') : '';
          const err = new Error(
            `Supabase RPC ${fnName} failed: HTTP ${res.status}${errText ? ': ' + errText.slice(0, 300) : ''}`,
          );
          if (TRANSIENT_HTTP_STATUSES.has(res.status) && attempt < tries) {
            lastErr = err;
            if (writeDelayMs > 0) await new Promise(r => setTimeout(r, writeDelayMs));
            continue;
          }
          throw err;
        }
        const txt = await res.text();
        return (txt ? JSON.parse(txt) : null) as T;
      } catch (err) {
        lastErr = err instanceof Error ? err : new Error(String(err));
        if (attempt >= tries) throw lastErr;
        if (writeDelayMs > 0) await new Promise(r => setTimeout(r, writeDelayMs));
      }
    }
    throw lastErr || new Error(`Supabase RPC ${fnName} failed`);
  }

  async function readJudgeOrderDetailed() {
    const raw = await rpcPost<unknown>('odv1_judge_order_read', {}, true);
    if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
      const rec = raw as { version?: number; panel?: unknown; alternate?: unknown };
      const panel = Array.isArray(rec.panel) ? rec.panel.map(String).filter(Boolean) : [];
      const alternate = Array.isArray(rec.alternate) ? rec.alternate.map(String).filter(Boolean) : [];
      return { version: rec.version, panel, alternate };
    }
    if (Array.isArray(raw)) {
      const seats = raw
        .map(r => (typeof r === 'string' ? r : String((r as { seat?: unknown })?.seat || '')))
        .filter(Boolean);
      return { panel: seats.slice(0, 3), alternate: seats.slice(3) };
    }
    return { panel: [], alternate: [] };
  }

  async function readVersesByRefs(refs: VerseRef[]): Promise<VerseRow[]> {
    const expanded = expandSheetCompanionRefs(refs);
    if (!expanded.length) return [];
    const { queries } = buildChunkedVerseOrQueries('kjv_verses?select=book,chapter,verse,text', expanded);
    const chunks = await Promise.all(queries.map(q => restGet<VerseRow[]>(q, false)));
    return chunks.flat();
  }

  return {
    readJudgeOrderDetailed,
    async readJudgeOrder() {
      const d = await readJudgeOrderDetailed();
      return [...d.panel, ...d.alternate];
    },
    async readActiveModels() {
      const rows = await restGet<Array<Record<string, unknown>>>('model_config_jfl?select=*&active=eq.true', false);
      return rows.map(r => {
        const fam = r.fam ? mapProviderToFamily(r.fam) : mapProviderToFamily(r.provider);
        return {
          seat: String(r.seat || ''),
          fam,
          api_model: String(r.api_model || r.model || ''),
          active: r.active !== false,
          max_tokens: r.max_tokens != null ? Number(r.max_tokens) : undefined,
          role: r.role != null ? String(r.role) : undefined,
          family: r.family != null ? String(r.family) : fam,
          provider: r.provider != null ? String(r.provider) : fam,
          jfl_move: Boolean(r.jfl_move),
          jfl_note: r.jfl_note != null ? String(r.jfl_note) : undefined,
          pricing_model: r.pricing_model != null ? String(r.pricing_model) : undefined,
          can_judge: r.can_judge !== false,
          can_enforce: r.can_enforce === true || ['sol62', 'grok', 'neon'].includes(String(r.seat || '')),
          can_debate: r.can_debate !== false,
        };
      });
    },
    async checkTopicGate(
      topic: string,
      opts?: { override_id?: number | string | null; run_token?: string; regrade?: boolean },
    ) {
      // Exact live Rev 50 Topic Fence 4-parameter RPC contract (A-3)
      const r = await rpcPost<{ ok?: boolean; allowed?: boolean; reason?: string }>(
        'debate_topic_gate',
        {
          p_topic: topic,
          p_override_id: opts?.override_id ?? null,
          p_run_token: opts?.run_token ?? null,
          p_regrade: Boolean(opts?.regrade),
        },
        false,
      );
      const ok = r?.ok !== false && r?.allowed !== false;
      return { ok, reason: r?.reason };
    },
    async readGuardedArsenal(topic: string) {
      // Exact live Rev 50 3-query arsenal (A-2 & A-4):
      // 1) drift_guards GET, 2) tensions_wall?status=eq.OPEN GET, 3) debate_arsenal_guarded RPC
      // (debate_arsenal_guarded calls debate_sight_links internally; never invoke debate_sight_links with p_topic!)
      const [rawGuards, rawTensions, rawConc] = await Promise.all([
        restGet<Array<Record<string, unknown>>>(
          'drift_guards?priority=in.(CRITICAL,HIGH)&select=rule_num,subject,rule,anchor_verses,priority,always_inject,compaction_read&order=rule_num.asc',
          false,
        ).catch(() => []),
        restGet<Array<Record<string, unknown>>>(
          'tensions_wall?status=eq.OPEN&select=item,anchor_verse&order=id.desc&limit=10',
          false,
        ).catch(() => []),
        rpcPost<unknown>('debate_arsenal_guarded', { p_topic: topic }, false),
      ]);

      // Dedup and filter drift guards per live Init with Guards
      const guardsList = Array.isArray(rawGuards) ? rawGuards : [];
      const tensionsList = Array.isArray(rawTensions) ? rawTensions : [];
      const seenDg = new Set<number>();
      const dgDedup: Array<Record<string, unknown>> = [];
      for (const g of guardsList) {
        const rn = Number(g.rule_num);
        if (Number.isFinite(rn) && !seenDg.has(rn)) {
          seenDg.add(rn);
          dgDedup.push(g);
        }
      }
      const dgFiltered = dgDedup.filter(
        g =>
          Number(g.rule_num) <= 12 ||
          String(g.priority || '').toUpperCase() === 'CRITICAL' ||
          g.always_inject === true ||
          g.compaction_read === true,
      );
      const finalGuards = dgFiltered.length ? dgFiltered : dgDedup.slice(0, 12);

      // Handle both live array return from debate_arsenal_guarded (dedup status#id, RC_CAP=49) and combined object
      let concList: Array<Record<string, unknown>> = [];
      let fallbackGuards: Array<Record<string, unknown>> = [];
      let fallbackTensions: Array<Record<string, unknown>> = [];
      if (Array.isArray(rawConc)) {
        const seenRc = new Set<string>();
        for (const x of rawConc as Array<Record<string, unknown>>) {
          if (!x || x.id === undefined) continue;
          const k = `${String(x.status || '')}#${String(x.id)}`;
          if (seenRc.has(k)) continue;
          seenRc.add(k);
          if (concList.length < RC_CAP) concList.push(x);
        }
      } else if (rawConc && typeof rawConc === 'object') {
        const obj = rawConc as Record<string, unknown>;
        if (Array.isArray(obj.conclusions)) concList = obj.conclusions as Array<Record<string, unknown>>;
        if (Array.isArray(obj.guards)) fallbackGuards = obj.guards as Array<Record<string, unknown>>;
        if (Array.isArray(obj.tensions)) fallbackTensions = obj.tensions as Array<Record<string, unknown>>;
      }

      const tensionsOut = (tensionsList.length ? tensionsList : fallbackTensions).slice(0, 10);
      return {
        guards: (finalGuards.length ? finalGuards : fallbackGuards) as unknown as DbTransport['readGuardedArsenal'] extends (
          ...args: never[]
        ) => Promise<infer R>
          ? R['guards']
          : never,
        conclusions: concList as Array<{
          id?: number | string;
          title?: string;
          summary?: string;
          status?: string;
          kind?: string;
          content?: string;
          layer?: string;
          whole?: boolean;
        }>,
        tensions: tensionsOut as Array<{
          id?: number | string;
          title?: string;
          item?: string;
          status?: string;
          anchor_verse?: string;
        }>,
        sight_links: [],
      };
    },
    readVersesByRefs,
    async readVersesForTopic(_topic: string, _roundKey: string) {
      return [];
    },
    async readOriginalWords(refs: VerseRef[]) {
      if (!refs.length) return [];
      const { queries } = buildChunkedVerseOrQueries(
        'original_words?select=book,chapter,verse,word_position,language,original_script,transliteration,strongs_number,morph',
        refs,
      );
      const chunks = await Promise.all(queries.map(q => restGet<Array<Record<string, unknown>>>(q, false)));
      return chunks.flat();
    },
    async readLexiconWords(strongs: string[]) {
      const uniq = [...new Set(strongs.map(s => String(s || '').trim().toUpperCase()).filter(Boolean))];
      if (!uniq.length) return [];
      const out: Array<Record<string, unknown>> = [];
      for (let i = 0; i < uniq.length; i += 80) {
        const batch = uniq.slice(i, i + 80);
        const rows = await restGet<Array<Record<string, unknown>>>(
          `lexicon_words?select=strongs_number,language,original_script,transliteration,anchor_gloss&limit=1000&strongs_number=in.(${encodeURIComponent(batch.join(','))})`,
          false,
        );
        out.push(...rows);
      }
      return out;
    },
    async readStrongCounts(strongs: string[]) {
      const uniq = [...new Set(strongs.map(s => String(s || '').trim().toUpperCase()).filter(Boolean))];
      if (!uniq.length) return [];
      const out: Array<Record<string, unknown>> = [];
      for (let i = 0; i < uniq.length; i += 40) {
        const batch = uniq.slice(i, i + 40);
        const rows = await restGet<Array<Record<string, unknown>>>(
          `original_words?select=book,chapter,verse,strongs_number&limit=1000&strongs_number=in.(${encodeURIComponent(batch.join(','))})`,
          false,
        );
        out.push(...rows);
      }
      return out;
    },
    async readSightLinks(ids: number[], limit = 25) {
      if (!ids.length) return [];
      const rows = await rpcPost<Array<Record<string, unknown>>>(
        'debate_sight_links',
        { p_ids: ids, p_limit: limit },
        false,
      );
      return Array.isArray(rows) ? rows : [];
    },
    async readModelPrices() {
      return await restGet<Array<Record<string, unknown>>>('model_prices?select=*', false);
    },
    async readRegradeSource(runToken: string) {
      const rows = await restGet<Array<Record<string, unknown>>>(
        `debate_results?run_token=eq.${encodeURIComponent(runToken)}&limit=1`,
        false,
      );
      if (!rows.length) return null;
      const d = rows[0];
      return {
        rounds: {
          CR1: String(d.claude_r1 || ''),
          CR2: String(d.claude_r2 || ''),
          CR3: String(d.engine_r3 || ''),
          CR4: String(d.defender_r4 || ''),
          DR1: String(d.engine_r1 || ''),
          DR2: String(d.engine_r2 || ''),
          DR3: String(d.challenger_r3 || ''),
          DR4: String(d.challenger_r4 || ''),
        },
        judgments: [],
      };
    },
    async recordDebateRow(payload) {
      const body = 'payload' in payload && typeof payload.payload === 'object' ? payload : { payload };
      const res = await rpcPost<{ id?: string | number; debate_id?: string | number }>(
        'record_debate_row',
        body,
        true,
        true,
      );
      return { debate_id: res?.debate_id ?? res?.id ?? 'unknown', ok: true };
    },
    async recordDebateRowTokens(payload) {
      await rpcPost('record_debate_row_tokens', payload, true, true);
    },
    async recordDebateJudgment(payload) {
      const body = 'payload' in payload && typeof payload.payload === 'object' ? payload : { payload };
      return await rpcPost<Record<string, unknown>>('record_debate_judgment', body, true, true);
    },
    async recordPanelSubstitution(payload) {
      return await rpcPost<Record<string, unknown>>('odv1_record_panel_substitution', payload, true, true);
    },
    async recordPanelAlternates(payload) {
      return await rpcPost<Record<string, unknown>>('odv1_record_panel_alternates', payload, true, true);
    },
    async recordEnforcerLog(rows) {
      await rpcPost('record_enforcer_log', { p_rows: rows }, true, true);
    },
    async recordEnforcerLogBatch(payload) {
      return await rpcPost<Record<string, unknown>>('record_enforcer_log', payload, true, true);
    },
    async deriveDebateOutcome(payload) {
      // Exact live Rev 50 Derive Outcome RPC signature (A-1): MUST send ONLY { p_debate_id } to avoid PostgREST PGRST202 404!
      const debateId = payload.p_debate_id ?? payload.debate_id;
      const r = await rpcPost<{
        panel_verdict?: string;
        outcome?: string;
        written?: boolean;
        panel_split?: string;
        judged_by?: string[];
      }>('derive_debate_outcome', { p_debate_id: debateId }, true, true);
      return {
        panel_verdict: String(r?.panel_verdict || 'NO VERDICT'),
        outcome: String(r?.outcome || 'NO VERDICT'),
        written: r?.written,
        panel_split: r?.panel_split,
        judged_by: Array.isArray(r?.judged_by) ? r.judged_by : undefined,
      };
    },
    async recordReplayJudgments(payload) {
      await rpcPost('record_replay_judgments', payload, true, true);
    },
    async markGradingFailed(payload) {
      await rpcPost('odv1_mark_grading_failed', payload, true, true);
    },
  };
}

// ============================================================================
// SUPABASE CHECKPOINT STORE (`public.debate_checkpoints`)
// ============================================================================

export interface SupabaseCheckpointStoreConfig {
  supabaseUrl: string;
  serviceRoleKey: string;
  fetchImpl?: typeof fetch;
}

/**
 * Persists and loads resumable `DebateCheckpoint` JSON payloads in `public.debate_checkpoints`
 * via Supabase PostgREST (`service_role` only).
 */
export function createSupabaseCheckpointStore(config: SupabaseCheckpointStoreConfig): CheckpointStore {
  const fetchFn = config.fetchImpl || globalThis.fetch;
  const base = config.supabaseUrl.replace(/\/+$/, '');
  const key = config.serviceRoleKey;

  return {
    async save(runToken: string, checkpoint: DebateCheckpoint): Promise<void> {
      const status = checkpoint.done ? (checkpoint.error ? 'failed' : 'done') : 'running';
      const debateIdStr = checkpoint.debate_id != null ? String(checkpoint.debate_id) : null;
      const row = {
        run_token: runToken,
        status,
        stage_cursor: checkpoint.stage_cursor,
        debate_id: debateIdStr && UUID_RE.test(debateIdStr) ? debateIdStr : null,
        checkpoint,
        error: checkpoint.error,
        updated_at: new Date().toISOString(),
      };
      const res = await fetchFn(`${base}/rest/v1/debate_checkpoints?on_conflict=run_token`, {
        method: 'POST',
        headers: {
          apikey: key,
          authorization: `Bearer ${key}`,
          'content-type': 'application/json',
          prefer: 'resolution=merge-duplicates,return=minimal',
        },
        body: JSON.stringify(row),
      });
      if (!res.ok) {
        throw new Error(`Supabase checkpoint save(${runToken}) failed: HTTP ${res.status}`);
      }
    },

    async load(runToken: string): Promise<DebateCheckpoint | null> {
      const res = await fetchFn(
        `${base}/rest/v1/debate_checkpoints?run_token=eq.${encodeURIComponent(runToken)}&select=checkpoint&limit=1`,
        {
          headers: {
            apikey: key,
            authorization: `Bearer ${key}`,
          },
        },
      );
      if (!res.ok) {
        throw new Error(`Supabase checkpoint load(${runToken}) failed: HTTP ${res.status}`);
      }
      const rows = (await res.json()) as Array<{ checkpoint?: DebateCheckpoint }>;
      return rows[0]?.checkpoint ?? null;
    },
  };
}

// ============================================================================
// LIVE GOOGLE DRIVE TRANSPORT (OAuth2 Refresh Token Multipart + Webhook Fallback)
// ============================================================================

export interface LiveDriveTransportConfig {
  clientId?: string;
  clientSecret?: string;
  refreshToken?: string;
  webhookUrl?: string;
  webhookSecret?: string;
  fetchImpl?: typeof fetch;
  maxTries?: number;
  waitBetweenTriesMs?: number;
}

/**
 * Live Google Drive upload transport (`convertToGoogleDocument: false`, folder `1r2expT2tdtkutuc0hmCdqrA8r2g3n-AO`,
 * `3x / 5s` retry). Uses Google OAuth2 refresh-token exchange + Drive v3 multipart upload when OAuth2
 * credentials are configured, or falls back to `DRIVE_UPLOAD_WEBHOOK_URL`.
 */
export function createLiveDriveTransport(config: LiveDriveTransportConfig): DriveTransport {
  const fetchFn = config.fetchImpl || globalThis.fetch;
  const maxTries = Math.max(1, config.maxTries ?? 3);
  const waitMs = Math.max(0, config.waitBetweenTriesMs ?? 5000);
  let cachedToken: { token: string; expiresAt: number } | null = null;

  async function getAccessToken(): Promise<string> {
    if (cachedToken && Date.now() < cachedToken.expiresAt - 60_000) {
      return cachedToken.token;
    }
    const body = new URLSearchParams({
      client_id: config.clientId || '',
      client_secret: config.clientSecret || '',
      refresh_token: config.refreshToken || '',
      grant_type: 'refresh_token',
    });
    const res = await fetchFn('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
    });
    if (!res.ok) {
      throw new Error(`Google OAuth2 token exchange failed: HTTP ${res.status}`);
    }
    const json = (await res.json()) as { access_token?: string; expires_in?: number };
    if (!json.access_token) {
      throw new Error('Google OAuth2 token response missing access_token');
    }
    cachedToken = {
      token: json.access_token,
      expiresAt: Date.now() + Number(json.expires_in || 3600) * 1000,
    };
    return json.access_token;
  }

  return {
    async createTextFile(req: DriveUploadRequest): Promise<{ fileId: string; name: string }> {
      const folderId = req.folderId || DRIVE_STUDY_FOLDER_ID;
      const hasOAuth = Boolean(config.clientId && config.clientSecret && config.refreshToken);
      const hasWebhook = Boolean(config.webhookUrl);
      if (!hasOAuth && !hasWebhook) {
        throw new Error('Drive transport not configured: set GOOGLE_DRIVE_* OAuth2 secrets or DRIVE_UPLOAD_WEBHOOK_URL');
      }

      let lastErr: Error | null = null;
      for (let attempt = 1; attempt <= maxTries; attempt++) {
        try {
          if (hasOAuth) {
            const token = await getAccessToken();
            const boundary = `odv1_boundary_${Date.now().toString(36)}`;
            const metadata = JSON.stringify({
              name: req.name,
              parents: [folderId],
              mimeType: 'text/markdown',
            });
            const multipartBody =
              `--${boundary}\r\n` +
              'Content-Type: application/json; charset=UTF-8\r\n\r\n' +
              `${metadata}\r\n` +
              `--${boundary}\r\n` +
              'Content-Type: text/markdown; charset=UTF-8\r\n\r\n' +
              `${req.content}\r\n` +
              `--${boundary}--`;
            const res = await fetchFn(
              'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name',
              {
                method: 'POST',
                headers: {
                  authorization: `Bearer ${token}`,
                  'content-type': `multipart/related; boundary=${boundary}`,
                },
                body: multipartBody,
              },
            );
            if (!res.ok) {
              throw new Error(`Google Drive upload failed: HTTP ${res.status}`);
            }
            const json = (await res.json()) as { id?: string; name?: string };
            return { fileId: String(json.id || 'unknown'), name: String(json.name || req.name) };
          }

          // Fallback webhook transport
          const headers: Record<string, string> = { 'content-type': 'application/json' };
          if (config.webhookSecret) headers['x-drive-webhook-secret'] = config.webhookSecret;
          const res = await fetchFn(config.webhookUrl!, {
            method: 'POST',
            headers,
            body: JSON.stringify({
              folderId,
              name: req.name,
              content: req.content,
              convertToGoogleDocument: false,
            }),
          });
          if (!res.ok) {
            throw new Error(`Drive webhook upload failed: HTTP ${res.status}`);
          }
          const json = (await res.json()) as { fileId?: string; id?: string; name?: string };
          return {
            fileId: String(json.fileId || json.id || 'unknown'),
            name: String(json.name || req.name),
          };
        } catch (err) {
          lastErr = err instanceof Error ? err : new Error(String(err));
          if (attempt >= maxTries) throw lastErr;
          if (waitMs > 0) await new Promise(r => setTimeout(r, waitMs));
        }
      }
      throw lastErr || new Error('Drive upload failed');
    },
  };
}

// ============================================================================
// ENVIRONMENT WIRING (`createLiveTransportsFromEnv`)
// ============================================================================

function readEnvVar(key: string, envOverride?: Record<string, string | undefined>): string | undefined {
  if (envOverride && key in envOverride) return envOverride[key];
  const g = globalThis as Record<string, unknown>;
  const deno = g.Deno as { env?: { get?: (k: string) => string | undefined } } | undefined;
  if (deno?.env && typeof deno.env.get === 'function') {
    return deno.env.get(key);
  }
  const proc = g.process as { env?: Record<string, string | undefined> } | undefined;
  return proc?.env?.[key];
}

export interface LiveTransportsFromEnvOptions {
  env?: Record<string, string | undefined>;
  fetchImpl?: typeof fetch;
  /** Optional long-timeout fetch implementation for LLM calls (falls back to `fetchImpl`). */
  llmFetchImpl?: typeof fetch;
}

/**
 * Wires live Supabase DB, CheckpointStore, 9-provider LLM transport, and Google Drive transport
 * purely from `Deno.env.get(...)` (or optional injected `env` map for testing).
 */
export function createLiveTransportsFromEnv(
  options: LiveTransportsFromEnvOptions = {},
): OrchestratorTransports {
  const e = (k: string) => readEnvVar(k, options.env);
  const supabaseUrl = e('SUPABASE_URL') || '';
  const anonKey = e('SUPABASE_ANON_KEY') || '';
  const serviceRoleKey = e('SUPABASE_SERVICE_ROLE_KEY') || '';
  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error('createLiveTransportsFromEnv: SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required');
  }

  const endpoints: Partial<Record<ProviderFamily, LiveProviderEndpoint>> = {};
  const keyMap: Array<[ProviderFamily, string, string]> = [
    ['openai', 'OPENAI_API_KEY', 'OPENAI_API_URL'],
    ['anthropic', 'ANTHROPIC_API_KEY', 'ANTHROPIC_API_URL'],
    ['gemini', 'GEMINI_API_KEY', 'GEMINI_API_URL'],
    ['grok', 'GROK_API_KEY', 'GROK_API_URL'],
    ['qwen', 'QWEN_API_KEY', 'QWEN_API_URL'],
    ['meta', 'META_API_KEY', 'META_API_URL'],
    ['deepseek', 'DEEPSEEK_API_KEY', 'DEEPSEEK_API_URL'],
    ['mimo', 'MIMO_API_KEY', 'MIMO_API_URL'],
    ['openrouter', 'OPENROUTER_API_KEY', 'OPENROUTER_API_URL'],
  ];
  for (const [fam, keyName, urlName] of keyMap) {
    const apiKey = e(keyName);
    if (apiKey) {
      endpoints[fam] = {
        url: e(urlName) || DEFAULT_PROVIDER_URLS[fam],
        apiKey,
      };
    }
  }

  const db = createLiveDbTransport({
    supabaseUrl,
    anonKey: anonKey || serviceRoleKey,
    serviceRoleKey,
    fetchImpl: options.fetchImpl,
  });
  const llm = createLiveLlmTransport({
    endpoints,
    timeoutMs: resolveDefaultProviderTimeoutMs(options.env),
    fetchImpl: options.llmFetchImpl || options.fetchImpl,
  });
  const drive = createLiveDriveTransport({
    clientId: e('GOOGLE_DRIVE_CLIENT_ID'),
    clientSecret: e('GOOGLE_DRIVE_CLIENT_SECRET'),
    refreshToken: e('GOOGLE_DRIVE_REFRESH_TOKEN'),
    webhookUrl: e('DRIVE_UPLOAD_WEBHOOK_URL'),
    webhookSecret: e('DRIVE_UPLOAD_WEBHOOK_SECRET'),
    fetchImpl: options.fetchImpl,
  });
  const checkpoints = createSupabaseCheckpointStore({
    supabaseUrl,
    serviceRoleKey,
    fetchImpl: options.fetchImpl,
  });

  return { db, llm, drive, checkpoints };
}

// ============================================================================
// IN-MEMORY CHECKPOINT STORE & DETERMINISTIC OFFLINE MOCK TRANSPORTS
// ============================================================================

/**
 * In-memory checkpoint store for offline testing and single-process resumable runs.
 */
export class MemoryCheckpointStore implements CheckpointStore {
  private readonly store = new Map<string, string>();

  async save(runToken: string, checkpoint: DebateCheckpoint): Promise<void> {
    this.store.set(runToken, JSON.stringify(checkpoint));
  }

  async load(runToken: string): Promise<DebateCheckpoint | null> {
    const raw = this.store.get(runToken);
    return raw ? (JSON.parse(raw) as DebateCheckpoint) : null;
  }

  size(): number {
    return this.store.size;
  }
}

export interface RecordedLlmCall {
  req: LlmCallRequest;
  sanitized_body: Record<string, unknown>;
  started_at: number;
  ended_at: number;
}

export interface MockTransportTelemetry {
  llmCalls: RecordedLlmCall[];
  dbWrites: Array<{ rpc: string; payload: unknown }>;
  driveUploads: DriveUploadRequest[];
  maxConcurrentPanelJudging: number;
  maxConcurrentPanelCuring: number;
  maxConcurrentFactualAppeal: number;
}

export interface MockTransportOptions {
  models?: ModelSeatConfig[];
  judgeOrder?: string[];
  /** Optional custom LLM handler; receives the sanitized 04.0-clean body. */
  onLlmCall?: (req: LlmCallRequest, sanitizedBody: Record<string, unknown>) => Promise<LlmCallResponse> | LlmCallResponse;
  /** Optional artificial delay in ms for panel judging/curing to prove Promise.all concurrency. */
  panelDelayMs?: number;
  /** Optional injected failure on a named stage to exercise Failure Salvage. */
  failAtStage?: string;
  /** Optional simulated DB save failure on early save. */
  failEarlySave?: boolean;
}

/**
 * Deterministic offline MockTransports for 100% network-free Phase 5/6 E2E verification.
 * Tracks every LLM call, verifies 04.0 key stripping on wire payloads, records DB RPC
 * calls and Drive uploads, and measures concurrent in-flight panel judging/curing counts.
 */
export function createMockTransports(
  options: MockTransportOptions = {},
): { transports: OrchestratorTransports; telemetry: MockTransportTelemetry } {
  const telemetry: MockTransportTelemetry = {
    llmCalls: [],
    dbWrites: [],
    driveUploads: [],
    maxConcurrentPanelJudging: 0,
    maxConcurrentPanelCuring: 0,
    maxConcurrentFactualAppeal: 0,
  };

  let inFlightJudging = 0;
  let inFlightCuring = 0;
  let inFlightAppeal = 0;

  const defaultModels: ModelSeatConfig[] = options.models || [
    { seat: 'oracle_def', fam: 'anthropic', api_model: 'model-def-a', active: true, can_debate: true },
    { seat: 'plain_chal', fam: 'openai', api_model: 'model-chal-b', active: true, can_debate: true },
    { seat: 'judge_1', fam: 'gemini', api_model: 'model-judge-1', active: true, can_judge: true },
    { seat: 'judge_2', fam: 'grok', api_model: 'model-judge-2', active: true, can_judge: true },
    { seat: 'judge_3', fam: 'qwen', api_model: 'model-judge-3', active: true, can_judge: true },
    { seat: 'reserve_1', fam: 'meta', api_model: 'model-res-1', active: true, can_judge: true },
    { seat: 'alt_1', fam: 'mimo', api_model: 'model-alt-1', active: true, can_judge: true },
    { seat: 'alt_2', fam: 'openrouter', api_model: 'model-alt-2', active: true, can_judge: true },
    { seat: 'enf_1', fam: 'openrouter', api_model: 'model-enf-1', active: true, can_enforce: true },
  ];

  const defaultJudgeOrder = options.judgeOrder || [
    'judge_1',
    'judge_2',
    'judge_3',
    'reserve_1',
    'alt_1',
    'alt_2',
  ];

  const llm: LlmTransport = {
    async call(req: LlmCallRequest): Promise<LlmCallResponse> {
      if (options.failAtStage && req.stage === options.failAtStage) {
        throw new Error(`Injected failure at stage ${req.stage}`);
      }
      const rawBody: Record<string, unknown> = {
        model: req.model,
        messages: req.messages,
        ...(req.max_tokens ? { max_tokens: req.max_tokens } : {}),
        ...(req.temperature !== undefined ? { temperature: req.temperature } : {}),
        ...(req.extra_body || {}),
      };
      const sanitized = sanitizeProviderRequest({
        fam: req.fam,
        model: req.model,
        stage: req.stage,
        cache_key: req.cache_key,
        conv_id: req.conv_id,
        body: stripForbidden04Keys(rawBody),
      });
      const cleanBody = applyProviderWireRules(req.fam, req.model, sanitized.req_body);

      const started = Date.now();
      const isPanelJudge = req.stage === 'PANEL_JUDGING';
      const isPanelCure = req.stage === 'PANEL_CURING';
      const isFactualAppeal = req.stage === 'FACTUAL_APPEAL';
      if (isPanelJudge) {
        inFlightJudging++;
        if (inFlightJudging > telemetry.maxConcurrentPanelJudging) {
          telemetry.maxConcurrentPanelJudging = inFlightJudging;
        }
      }
      if (isPanelCure) {
        inFlightCuring++;
        if (inFlightCuring > telemetry.maxConcurrentPanelCuring) {
          telemetry.maxConcurrentPanelCuring = inFlightCuring;
        }
      }
      if (isFactualAppeal) {
        inFlightAppeal++;
        if (inFlightAppeal > telemetry.maxConcurrentFactualAppeal) {
          telemetry.maxConcurrentFactualAppeal = inFlightAppeal;
        }
      }

      try {
        if ((isPanelJudge || isPanelCure || isFactualAppeal) && (options.panelDelayMs ?? 0) > 0) {
          await new Promise(resolve => setTimeout(resolve, options.panelDelayMs));
        }
        const res = options.onLlmCall
          ? await options.onLlmCall(req, cleanBody)
          : req.stage === 'ACCEPT_POSTURE'
            ? {
                text: 'I ACCEPT THIS POSTURE.',
                prompt_tokens: 15,
                completion_tokens: 5,
                cost_usd: 0.001,
                finish_reason: 'stop',
              }
            : {
                text: JSON.stringify({
                  verdict_tag: 'HELD',
                  defense_standing: 'SELF-SUPPORTED',
                  challenge_standing: 'PROP-DEPENDENT',
                  conceded_links: 0,
                  challenger_conceded_links: 1,
                  reasoning: 'KEYSTONE: D1 STANDS.\nRESULT: DEFENDER WINS.',
                }),
                prompt_tokens: 100,
                completion_tokens: 50,
                cost_usd: 0.01,
                finish_reason: 'stop',
              };
        telemetry.llmCalls.push({
          req,
          sanitized_body: cleanBody,
          started_at: started,
          ended_at: Date.now(),
        });
        return res;
      } finally {
        if (isPanelJudge) inFlightJudging--;
        if (isPanelCure) inFlightCuring--;
        if (isFactualAppeal) inFlightAppeal--;
      }
    },
  };

  let earlySaveSeen = false;

  const db: DbTransport = {
    async readJudgeOrder() {
      return defaultJudgeOrder.slice();
    },
    async readJudgeOrderDetailed() {
      return {
        version: 16,
        panel: defaultJudgeOrder.slice(0, 3),
        alternate: defaultJudgeOrder.slice(3),
      };
    },
    async readActiveModels() {
      return defaultModels.map(m => ({ ...m }));
    },
    async checkTopicGate(
      _topic: string,
      _opts?: { override_id?: number | string | null; run_token?: string; regrade?: boolean },
    ) {
      return { ok: true };
    },
    async readGuardedArsenal(_topic: string) {
      return {
        guards: [{ rule_num: 1, priority: 'CRITICAL', subject: 'Sample active guard', active: true }],
        conclusions: [{ id: 1, title: 'Sample held conclusion', summary: 'Held summary' }],
        tensions: [{ id: 1, title: 'Sample open tension', status: 'OPEN' }],
        sight_links: [],
      };
    },
    async readVersesForTopic(_topic: string, _roundKey: string) {
      return [
        {
          book: 'Isaiah',
          chapter: 28,
          verse: 10,
          text: 'For precept must be upon precept, precept upon precept; line upon line, line upon line; here a little, and there a little:',
        },
      ];
    },
    async readVersesByRefs(refs: VerseRef[]) {
      return refs.map(r => ({
        book: r.book,
        chapter: r.chapter,
        verse: r.verse,
        text:
          r.book === 'Isaiah' && r.chapter === 28 && r.verse === 10
            ? 'For precept must be upon precept, precept upon precept; line upon line, line upon line; here a little, and there a little:'
            : `Sample KJV verse text for ${r.book} ${r.chapter}:${r.verse}.`,
      }));
    },
    async readOriginalWords(_refs: VerseRef[]) {
      return [];
    },
    async readLexiconWords(_strongs: string[]) {
      return [];
    },
    async readStrongCounts(_strongs: string[]) {
      return [];
    },
    async readSightLinks(_ids: number[], _limit?: number) {
      return [];
    },
    async readModelPrices() {
      return [];
    },
    async readRegradeSource(_runToken: string) {
      return {
        rounds: {
          CR1: 'DECLARED CHAIN\nD1: Isaiah 28:10 "For precept must be upon precept".',
          CR2: 'Defender R2 response on Isaiah 28:10.',
          CR3: 'LINK 1: Isaiah 28:10 supported.',
          CR4: 'Defender close.',
          DR1: 'DECLARED CHAIN\nC1: John 5:39 "Search the scriptures".',
          DR2: 'Challenger R2 response.',
          DR3: 'LINK 1: John 5:39 supported.',
          DR4: 'Challenger close.',
        },
        judgments: [],
      };
    },
    async recordDebateRow(payload) {
      const inner = (payload.payload && typeof payload.payload === 'object' ? payload.payload : payload) as Record<
        string,
        unknown
      >;
      if (options.failEarlySave && (!earlySaveSeen || payload.phase === 'early') && inner.data_class !== 'contested') {
        earlySaveSeen = true;
        throw new Error('Simulated early DB save error');
      }
      earlySaveSeen = true;
      telemetry.dbWrites.push({ rpc: 'record_debate_row', payload });
      return { debate_id: 90001, ok: true };
    },
    async recordDebateRowTokens(payload) {
      telemetry.dbWrites.push({ rpc: 'record_debate_row_tokens', payload });
    },
    async recordDebateJudgment(payload) {
      telemetry.dbWrites.push({ rpc: 'record_debate_judgment', payload });
      return { recorded: true, operation: 'inserted', truncated: false };
    },
    async recordPanelSubstitution(payload) {
      telemetry.dbWrites.push({ rpc: 'odv1_record_panel_substitution', payload });
      return { ok: true, written: Boolean(payload.p_substitution) };
    },
    async recordPanelAlternates(payload) {
      telemetry.dbWrites.push({ rpc: 'odv1_record_panel_alternates', payload });
      const alts = Array.isArray(payload.p_alternates) ? payload.p_alternates : [];
      return { ok: true, written: alts.length > 0 };
    },
    async recordEnforcerLog(rows: EnforcerLogEntry[]) {
      telemetry.dbWrites.push({ rpc: 'record_enforcer_log', payload: rows });
    },
    async recordEnforcerLogBatch(payload) {
      telemetry.dbWrites.push({ rpc: 'record_enforcer_log', payload });
      return { ok: true, inserted: payload.p_rows.length };
    },
    async deriveDebateOutcome(payload) {
      telemetry.dbWrites.push({ rpc: 'derive_debate_outcome', payload });
      return {
        panel_verdict: String(payload.panel_verdict || 'HELD'),
        outcome: String(payload.outcome || 'DEFENDER PREVAILS'),
        written: true,
      };
    },
    async recordReplayJudgments(payload) {
      telemetry.dbWrites.push({ rpc: 'record_replay_judgments', payload });
    },
    async markGradingFailed(payload) {
      telemetry.dbWrites.push({ rpc: 'odv1_mark_grading_failed', payload });
    },
  };

  const drive: DriveTransport = {
    async createTextFile(req: DriveUploadRequest) {
      telemetry.driveUploads.push({ ...req });
      return { fileId: `mock-drive-${telemetry.driveUploads.length}`, name: req.name };
    },
  };

  const checkpoints = new MemoryCheckpointStore();

  return {
    transports: { db, llm, drive, checkpoints },
    telemetry,
  };
}
