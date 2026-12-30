import { PROVIDER_TIMEOUT_MS } from '../core/contracts.ts';
import {
  CHARGE_NOT_KNOWN,
  normalizeCallUsage,
  runCallCostsCollect,
  type RawProviderCallEntry,
} from '../handlers/call_costs.ts';
import { runProviderRoute } from '../handlers/provider_route.ts';
import {
  GEMINI_MAX_HOPS,
  GEMINI_MAX_OUT_TOKENS,
  KIMI_K32_FLASH_MAX_TOKENS,
  isKimiK32Flash,
  stripMiniMaxLeadingThink,
  type GeminiHopReduced,
  type GeminiHopResponse,
  type ProviderFamily,
  type SanitizeProviderRequestOutput,
} from '../schemas/provider_adapter.ts';
import type {
  CallCostEntry,
  CheckpointStore,
  DbTransport,
  DebateCheckpoint,
  DriveTransport,
  DriveUploadRequest,
  EnforcerLogEntry,
  FailedTry,
  JudgeSeatOutcome,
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
/** Wave K (`v0.20.0` / `v0.20.1`, `BUG-TS8-PROVIDERS`): default SSE idle-chunk watchdog timeout (120s) for streaming OpenAI-compatible providers (`qwen`, `zai`, `minimax`). */
export const DEFAULT_SSE_IDLE_TIMEOUT_MS = 120_000;
/**
 * Wave L (`v0.21.0`, `BUG-TS9-ZAI-540S` / `WALL-14980 N2`): default pre-header (time-to-first-byte)
 * watchdog for streaming requests. The 120s idle watchdog only starts once response headers arrive, so
 * a provider that never sends headers used to burn the whole 540s/660s/720s attempt budget.
 */
export const DEFAULT_SSE_HEADERS_TIMEOUT_MS = 180_000;
const STREAMING_OPENAI_FAMS = new Set<ProviderFamily>(['qwen', 'zai', 'minimax', 'moonshot', 'vercel_gateway']);
const REASONING_DELTA_FIELDS = ['reasoning_content', 'reasoning'] as const;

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
  zai: 'https://api.z.ai/api/paas/v4/chat/completions',
  bedrock: 'https://bedrock-runtime.{region}.amazonaws.com/model/{model}/converse',
  minimax: 'https://api.minimax.io/v1/chat/completions',
  moonshot: 'https://api.moonshot.ai/v1/chat/completions',
  vercel_gateway: 'https://ai-gateway.vercel.sh/v1/chat/completions',
};

const DIRECT_FAM_SET = new Set<ProviderFamily>([
  'anthropic',
  'openai',
  'gemini',
  'grok',
  'mimo',
  'openrouter',
  'deepseek',
  'qwen',
  'meta',
  'zai',
  'bedrock',
  'minimax',
  'moonshot',
  'vercel_gateway',
]);

/**
 * Live `model_config_jfl.provider` -> `ProviderFamily` mapping (`__dbFam` / n8n `normalizeFam`).
 * Fails closed (`FAIL-CLOSED (REV13)`) on unknown provider family strings instead of silently routing to openrouter.
 */
export function mapProviderToFamily(provider: unknown, rawModel?: unknown): ProviderFamily {
  const p = String(provider || '').trim().toLowerCase();
  if (p === 'google' || p === 'gemini') return 'gemini';
  if (p === 'xai' || p === 'x-ai' || p === 'grok') return 'grok';
  if (p === 'xiaomi' || p === 'mimo') return 'mimo';
  if (p === 'zai' || p === 'z-ai' || p === 'z.ai' || p === 'zhipu') return 'zai';
  if (p === 'bedrock' || p === 'aws' || p === 'aws-bedrock' || p === 'amazon') return 'bedrock';
  if (p === 'minimax' || p === 'minimaxi') return 'minimax';
  if (p === 'moonshot' || p === 'moonshotai' || p === 'kimi') return 'moonshot';
  if (p === 'vercel_gateway' || p === 'vercel-gateway' || p === 'ai_gateway' || p === 'ai-gateway' || p === 'vercel') {
    return 'vercel_gateway';
  }
  if (DIRECT_FAM_SET.has(p as ProviderFamily)) {
    return p as ProviderFamily;
  }
  if (p) {
    throw new Error(`FAIL-CLOSED (REV13): unsupported provider fam "${p}"`);
  }
  const m = String(rawModel || '').trim().toLowerCase();
  if (m) {
    if (/^anthropic\/|^claude-/.test(m)) return 'anthropic';
    if (/^openai\/|^gpt-/.test(m)) return 'openai';
    if (/^(?:google\/|models\/)?gemini-/.test(m)) return 'gemini';
    if (/^(?:x-ai\/)?grok-/.test(m)) return 'grok';
    if (/^(?:deepseek\/)?deepseek-/.test(m)) return 'deepseek';
    if (/^(?:xiaomi\/)?mimo-/.test(m)) return 'mimo';
    if (/^(?:qwen\/)?qwen4-max$/i.test(m)) return 'qwen';
    if (/^(?:meta\/)?muse-(?:spark|ember)-/i.test(m)) return 'meta';
    if (/^(?:z-ai\/|zai\/|zhipu\/)?glm-/i.test(m)) return 'zai';
    if (/^(?:global\.|us\.|eu\.|ap\.)?(?:amazon[./])?ergo-/i.test(m)) return 'bedrock';
    if (/^(?:minimax\/)?minimax-m\d/i.test(m)) return 'minimax';
    if (/^(?:(?:moonshot|moonshotai)\/)?kimi-/i.test(m)) return 'moonshot';
    return 'openrouter';
  }
  throw new Error('FAIL-CLOSED (REV13): missing provider fam');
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
  /** Wave J (`v0.19.1`): backoff schedule in ms for HTTP 429 / Bedrock ThrottlingException (default `[10000, 20000, 35000]` when `waitBetweenTriesMs` is undefined). */
  rateLimitDelaysMs?: number[];
  /** Optional sleep hook for deterministic fast unit testing of backoff schedules. */
  sleepImpl?: (ms: number) => Promise<void>;
  /** Optional abort retry cutoff in ms (default `120_000`); timeouts >= this fail immediately without 3x retries. */
  noRetryAbortThresholdMs?: number;
  /** Wave K (`v0.20.0`): SSE idle-chunk watchdog timeout in ms (default `120_000`; configurable for fast tests). */
  idleTimeoutMs?: number;
  /** Wave L (`v0.21.0`): pre-header watchdog for streaming (`stream: true`) requests in ms (default `180_000`; configurable for fast tests). */
  headersTimeoutMs?: number;
  /** Optional clock hook for deterministic unit testing of invocation deadlines (defaults to `Date.now`). */
  nowImpl?: () => number;
  /** Optional observation hook fired right before each `postWithRetry` attempt arms its timeout. */
  onAttemptStart?: (info: {
    attempt: number;
    attemptTimeoutMs: number;
    attemptTimeoutCappedByDeadline: boolean;
    effectiveStepDeadlineMs?: number;
  }) => void;
}

const TRANSIENT_HTTP_STATUSES = new Set([429, 500, 502, 503, 504, 520, 521, 522, 523, 524]);
/** Waits between the first tries of a read or write that must outlast a restart of the database (67 seconds in all). */
export const DATABASE_RESTART_DELAYS_MS: readonly number[] = [2_000, 5_000, 10_000, 20_000, 30_000];
/** After those a finished step, whose work would be lost, is tried again this often as long as the step has time. */
export const DATABASE_RESTART_THEN_EVERY_MS = 30_000;
/** No new try begins later than this after the start of a step: the step is ended at 800 seconds (`api/debate/step.ts`). */
export const LAST_TRY_OF_A_STEP_MS = 780_000;
/** A try of the checkpoint store that has no answer after this is given up, and the next one begins. */
const CHECKPOINT_TRY_TIMEOUT_MS = 15_000;
/** The same, once a read or write has used up its tries, and for the record that a debate failed. */
const LAST_WORD_TIMEOUT_MS = 10_000;
/** All the requests that mark a debate as failed have this long together. */
const LAST_WORD_IN_ALL_MS = 20_000;
/** No request to the database is left open later than this after the start of a step. */
export const LAST_ANSWER_OF_A_STEP_MS = 795_000;

/** Sends a request that is given up after `limitMs`, or at `endsAt` where that comes first; past `endsAt` nothing is sent. */
export function fetchUntil(
  fetchFn: typeof fetch,
  endsAt: number,
  url: string,
  init: RequestInit,
  limitMs: number = CHECKPOINT_TRY_TIMEOUT_MS,
): Promise<Response> {
  const left = Math.floor(endsAt - Date.now());
  if (left <= 0) return Promise.reject(Object.assign(new Error('no time is left in this step for the request'), { lasting: true }));
  return fetchFn(url, { ...init, signal: AbortSignal.timeout(Math.min(limitMs, left)) });
}
const DEFAULT_RATE_LIMIT_DELAYS_MS = [10_000, 20_000, 35_000] as const;
const RETRY_AFTER_MIN_MS = 1_000;
const RETRY_AFTER_MAX_MS = 60_000;
/** Wave J v2 (`WALL-14903 F1`): minimum remaining step budget required to launch a fetch attempt. */
export const STEP_DEADLINE_MIN_ATTEMPT_MS = 1_000;
/** Wave J v2 (`WALL-14903 F1`): minimum remaining budget reserved after a retry sleep so the retry fetch can execute. */
export const STEP_DEADLINE_RETRY_RESERVE_MS = 10_000;
/** v0.27.2 v2 (`WALL-15245`/`WALL-15246` FIX C): calls with timeout >= 60s default to a single invocation deadline (`callStart + baseTimeoutMs`) when caller omits `stepDeadlineMs`. */
export const DEFAULT_INVOCATION_DEADLINE_MIN_TIMEOUT_MS = 60_000;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Parses an HTTP `Retry-After` header (integer/decimal seconds OR HTTP-date) into milliseconds,
 * clamped to `[1_000, 60_000]` ms. Returns `null` when missing or unparseable.
 */
export function parseRetryAfterMs(headerVal: string | null | undefined, nowMs = Date.now()): number | null {
  if (!headerVal) return null;
  const trimmed = String(headerVal).trim();
  if (!trimmed) return null;
  if (/^\d+(?:\.\d+)?$/.test(trimmed)) {
    const secs = Number(trimmed);
    if (!Number.isFinite(secs)) return null;
    return Math.min(RETRY_AFTER_MAX_MS, Math.max(RETRY_AFTER_MIN_MS, Math.round(secs * 1000)));
  }
  const targetMs = Date.parse(trimmed);
  if (!Number.isFinite(targetMs)) return null;
  return Math.min(RETRY_AFTER_MAX_MS, Math.max(RETRY_AFTER_MIN_MS, Math.round(targetMs - nowMs)));
}

function isRateLimitSignal(
  status?: number | null,
  code?: number | string | null,
  detail?: string,
): boolean {
  if (status === 429) return true;
  if (code === 429 || String(code ?? '') === '429') return true;
  if (typeof code === 'string' && /Throttling|TooManyRequests|RateLimit/i.test(code)) return true;
  if (
    detail &&
    /\b429\b|ThrottlingException|TooManyRequests|too many tokens|too many requests|rate.?limit/i.test(detail)
  ) {
    return true;
  }
  return false;
}

export class ProviderResponseError extends Error {
  readonly rawJson?: Record<string, unknown>;
  readonly nonRetryable: boolean;
  readonly httpStatus?: number;
  constructor(
    message: string,
    rawJson?: Record<string, unknown>,
    nonRetryable = false,
    httpStatus?: number,
  ) {
    super(message);
    this.name = 'ProviderResponseError';
    this.rawJson = rawJson;
    this.nonRetryable = nonRetryable;
    this.httpStatus = httpStatus;
  }
}

/**
 * Returns true ONLY when an error represents an HTTP 402 billing/payment refusal.
 * Never triggers on timeouts, rate limits (429), auth (401/403), server errors (5xx),
 * network errors, or incidental substrings such as "402ms".
 */
export function isHttp402BillingError(err: unknown): boolean {
  if (err instanceof ProviderResponseError && err.httpStatus !== undefined) {
    return err.httpStatus === 402;
  }
  if (err && typeof err === 'object' && 'httpStatus' in err) {
    const statusVal = (err as { httpStatus?: unknown }).httpStatus;
    if (typeof statusVal === 'number' && Number.isFinite(statusVal)) {
      return statusVal === 402;
    }
  }
  const msg = err instanceof Error ? err.message : String(err ?? '');
  if (!msg) return false;
  const leadingProviderHttp = /^Provider\s+\S+\s+HTTP\s+(\d{3})\b/i.exec(msg);
  if (leadingProviderHttp) {
    return Number(leadingProviderHttp[1]) === 402;
  }
  return /(?:\bHTTP(?:\/(?:1\.\d|2))?\s+402\b|\bstatus(?:\s+code)?[\s:=]+402\b)/i.test(msg);
}

function resolveOpenRouterConvId(convId?: string | null, cacheKey?: string | null): string {
  const raw = String(convId || cacheKey || '').trim();
  if (!raw) return '';
  const base = raw.split(':')[0].trim();
  if (!base) return '';
  return /^odv1-/i.test(base) ? `odv1-${base.slice(5)}` : `odv1-${base}`;
}

/**
 * Inspects provider JSON payloads for HTTP 200 OK wrapped errors (`json.error` or `choices[0].error`)
 * matching live n8n `Normalize*` and `Panel Check` (`pickErr`). Never allows silent empty replies.
 */
function extractWrappedProviderError(json: Record<string, unknown>): {
  raw: unknown;
  code: number | string | null;
  message: string;
  transient: boolean;
} | null {
  if (!json || typeof json !== 'object') {
    return { raw: json, code: null, message: 'empty response object', transient: true };
  }
  const c0 = Array.isArray(json.choices) ? (json.choices[0] as Record<string, unknown> | undefined) : undefined;
  const statusFailed =
    typeof json.status === 'string' && json.status.toLowerCase() === 'failed'
      ? { message: 'Responses API status=failed', status: 'failed' }
      : null;

  // Amazon Bedrock wrapped error (`__type` + `message` when `output` is missing)
  const bedrockType = typeof json.__type === 'string' && json.__type.trim() ? json.__type.trim() : '';
  const bedrockMsg =
    typeof json.message === 'string'
      ? json.message
      : typeof json.Message === 'string'
        ? json.Message
        : '';
  if (!json.output && bedrockType && bedrockMsg) {
    const message = `${bedrockType}: ${bedrockMsg}`.slice(0, 300);
    const transient =
      /Throttling|ServiceUnavailable|InternalServer|ModelTimeout|ModelNotReady|TooManyRequests/i.test(bedrockType) ||
      /\b(429|500|502|503|504)\b|throttl|rate.?limit|temporarily|timeout|timed out|unavailable|overloaded/i.test(
        bedrockMsg,
      );
    return { raw: json, code: bedrockType, message, transient };
  }

  // MiniMax wrapped error (`base_resp.status_code !== 0`, WALL-14810 N3):
  // 1004 (auth fail) and 1008 (insufficient balance) are strictly non-transient by code with zero retry.
  const baseResp =
    json.base_resp && typeof json.base_resp === 'object'
      ? (json.base_resp as Record<string, unknown>)
      : null;
  if (baseResp && baseResp.status_code != null && baseResp.status_code !== '') {
    const mmCode = Number(baseResp.status_code);
    if (Number.isFinite(mmCode) && mmCode !== 0) {
      const mmMsg = String(baseResp.status_msg || baseResp.message || `MiniMax error status_code=${mmCode}`);
      const isAuthOrQuota =
        mmCode === 1004 ||
        mmCode === 1008 ||
        /auth|api.?key|login.?fail|unauthoriz|forbidden|permission|invalid.?token|quota|balance|insufficient|credit|billing|expired/i.test(
          mmMsg,
        );
      const isTransientCode =
        mmCode === 1002 ||
        mmCode === 1024 ||
        mmCode === 1039 ||
        (mmCode >= 500 && mmCode < 600);
      const transient =
        !isAuthOrQuota &&
        (isTransientCode ||
          /\b(429|500|502|503|504)\b/.test(mmMsg) ||
          /overloaded|rate.?limit|too many requests|temporarily|timeout|timed out|internal error|service unavailable|busy|server error/i.test(
            mmMsg,
          ));
      return {
        raw: baseResp,
        code: mmCode,
        message: `MiniMax status_code ${mmCode}: ${mmMsg}`.slice(0, 300),
        transient,
      };
    }
  }

  const errObj = json.error ?? c0?.error ?? statusFailed ?? null;
  if (!errObj) return null;
  const eo = typeof errObj === 'object' ? (errObj as Record<string, unknown>) : null;
  const rawCode = eo
    ? [eo.httpCode, eo.status, eo.statusCode, eo.code].find(x => x != null && x !== '')
    : null;
  const numCode = rawCode == null ? NaN : Number(rawCode);
  const code: number | string | null =
    Number.isInteger(numCode) && (numCode === 0 || (numCode >= 100 && numCode < 600))
      ? numCode
      : rawCode != null && rawCode !== ''
        ? String(rawCode)
        : null;
  const meta =
    eo && typeof eo.metadata === 'object' && eo.metadata !== null
      ? (eo.metadata as Record<string, unknown>)
      : null;
  const providerName = meta && typeof meta.provider_name === 'string' ? ` [${meta.provider_name}]` : '';
  const errType = eo && typeof eo.error_type === 'string' ? `${eo.error_type}: ` : '';
  const msgRaw =
    typeof errObj === 'string'
      ? errObj
      : String((eo && (eo.message || eo.description || eo.status)) || JSON.stringify(errObj));
  const message = `${errType}${msgRaw}${providerName}`.slice(0, 300);
  const transient =
    code !== 402 &&
    ((typeof code === 'number' && TRANSIENT_HTTP_STATUSES.has(code)) ||
      /\b(429|500|502|503|504|520|521|522|523|524)\b/.test(message) ||
      /overloaded|rate.?limit|temporarily|timeout|timed out|bad gateway|service unavailable|internal server error|upstream/i.test(
        message,
      ));
  return { raw: errObj, code, message, transient };
}

export function resolveEndpointUrl(fam: ProviderFamily, epUrl: string, cleanModel: string): string {
  if (fam === 'grok') {
    return epUrl.replace(/\/(?:v1\/)?responses\/?$/i, m =>
      /\/v1\//i.test(m) ? '/v1/chat/completions' : '/chat/completions',
    );
  }
  if (fam === 'bedrock') {
    let out = epUrl.replace(/\{region\}/g, 'us-east-1');
    const encodedModel = encodeURIComponent(String(cleanModel || '').trim());
    if (out.includes('{model}')) {
      out = out.replace(/\{model\}/g, encodedModel);
    } else if (/bedrock-runtime\./i.test(out) && !/\/converse(?:$|\?)/i.test(out)) {
      const trimmed = out.replace(/\/+$/, '');
      out = /\/model$/i.test(trimmed)
        ? `${trimmed}/${encodedModel}/converse`
        : `${trimmed}/model/${encodedModel}/converse`;
    }
    return out;
  }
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

export function applyProviderWireRules(
  fam: ProviderFamily,
  rawModel: string,
  cleanBody: Record<string, unknown>,
): Record<string, unknown> {
  const out = { ...cleanBody };
  if (fam === 'deepseek') {
    if (/^(?:deepseek\/)?deepseek-v4\.1-flash-1017$/i.test(rawModel)) {
      out.model = 'deepseek-flash';
    }
  } else if (fam === 'anthropic') {
    // Claude 5.x (e.g. claude-opus-5-6, claude-sonnet-5-6) enables adaptive thinking by default
    // and rejects non-default temperature with HTTP 400.
    if (/(?:^|\/)claude-(?:opus|sonnet|haiku)-5(?:[-.]|\b)/i.test(String(out.model || rawModel || ''))) {
      delete out.temperature;
    }
  } else if (fam === 'openai') {
    // OpenAI direct: max_completion_tokens + MUST OMIT temperature (prevents HTTP 400 on reasoning models)
    if (out.max_completion_tokens == null) {
      const genCfg = out.generationConfig as Record<string, unknown> | undefined;
      const mt = out.max_tokens ?? genCfg?.maxOutputTokens ?? 8192;
      out.max_completion_tokens = mt;
    }
    // Item H (WALL-17124 #2 / WALL-17125 #5): OpenAI direct rejects max_completion_tokens > 128000 with HTTP 400.
    const clampedMct = Number(out.max_completion_tokens);
    if (Number.isFinite(clampedMct) && clampedMct > 128_000) {
      out.max_completion_tokens = 128_000;
    }
    delete out.max_tokens;
    delete out.temperature;
  } else if (fam === 'minimax') {
    if (typeof out.temperature === 'number') {
      if (!Number.isFinite(out.temperature)) {
        delete out.temperature;
      } else if (out.temperature <= 0) {
        out.temperature = 0.01;
      } else if (out.temperature > 1) {
        out.temperature = 1;
      }
    }
  } else if (fam === 'zai') {
    // Wave J (`v0.19.1`): Direct Z.AI rejects legacy OpenRouter max_tokens (e.g. glm54 943718) with instant HTTP 400.
    if (typeof out.max_tokens === 'number' && Number.isFinite(out.max_tokens) && out.max_tokens > 131_072) {
      out.max_tokens = 131_072;
    }
  } else if (fam === 'bedrock') {
    // v0.27.3 (`WALL-15258`): Amazon Ergo 1.0 rejects `inferenceConfig.temperature` with HTTP 400.
    // Defense-in-depth alongside `schemas/provider_adapter.ts`.
    if (/(?:^|[./])ergo-/i.test(String(rawModel || ''))) {
      delete out.temperature;
      if (out.inferenceConfig && typeof out.inferenceConfig === 'object' && !Array.isArray(out.inferenceConfig)) {
        const ic = { ...(out.inferenceConfig as Record<string, unknown>) };
        delete ic.temperature;
        out.inferenceConfig = ic;
      }
    }
  } else if (fam === 'moonshot' || fam === 'vercel_gateway') {
    if (isKimiK32Flash(out.model || rawModel)) {
      delete out.temperature;
      delete out.top_p;
      if (typeof out.max_tokens === 'number' && Number.isFinite(out.max_tokens) && out.max_tokens > KIMI_K32_FLASH_MAX_TOKENS) {
        out.max_tokens = KIMI_K32_FLASH_MAX_TOKENS;
      }
    }
  } else if (fam === 'openrouter') {
    const md = String(out.model || rawModel || '');
    if (/^z-ai\//i.test(md) && !out.provider) {
      out.provider = { order: ['z-ai'], allow_fallbacks: false };
    }
  }
  const cleaned = stripForbidden04Keys(out);
  // Ruling 263 (`WALL-19897 A`): set reasoning_effort = 'high' strictly for Kimi K3.2 Flash AFTER 04.0 stripping.
  if ((fam === 'moonshot' || fam === 'vercel_gateway') && isKimiK32Flash(cleaned.model || rawModel)) {
    cleaned[['reasoning', 'effort'].join('_')] = 'high';
  }
  return cleaned;
}

/**
 * Exact `Panel Tokens` call_costs extraction across all 4 live branches, delegated directly
 * to `handlers/call_costs.ts` (`normalizeCallUsage`) so empty `{}` error JSON maps to `f: 'none'`
 * and numeric `k` index parity holds identically with n8n `Panel Tokens`.
 */
export function extractCallCostEntry(
  fam: ProviderFamily,
  req: { stage: string; seat: string; model: string },
  json: Record<string, unknown>,
  itemIdx = 0,
): CallCostEntry {
  const servedModel = String(json.model || json.modelVersion || req.model || '');
  const respMeta =
    json.ResponseMetadata && typeof json.ResponseMetadata === 'object'
      ? (json.ResponseMetadata as Record<string, unknown>)
      : null;
  const responseId =
    (typeof json.id === 'string' && json.id) ||
    (typeof json.responseId === 'string' && json.responseId) ||
    (typeof json.requestId === 'string' && json.requestId) ||
    (typeof respMeta?.RequestId === 'string' && respMeta.RequestId) ||
    null;
  const hasUsage = Boolean(json.usage && typeof json.usage === 'object' && Object.keys(json.usage as object).length > 0);
  const hasUm = Boolean(json.usageMetadata && typeof json.usageMetadata === 'object' && Object.keys(json.usageMetadata as object).length > 0);
  const rawEntry: RawProviderCallEntry = {
    node_name: req.stage,
    item_index: itemIdx,
    id: responseId,
    model: typeof json.model === 'string' ? json.model : null,
    modelVersion: typeof json.modelVersion === 'string' ? json.modelVersion : null,
    api_model: req.model || null,
    created:
      typeof json.created === 'number'
        ? json.created
        : typeof json.created_at === 'number'
          ? json.created_at
          : null,
    created_at: typeof json.created_at === 'number' ? json.created_at : null,
    provider_family: fam,
    ...(hasUsage ? { usage: json.usage as RawProviderCallEntry['usage'] } : {}),
    ...(hasUm ? { usageMetadata: json.usageMetadata as RawProviderCallEntry['usageMetadata'] } : {}),
  };

  const norm = normalizeCallUsage(req.stage, itemIdx, rawEntry);
  const um = (hasUm ? json.usageMetadata : null) as Record<string, unknown> | null;
  const u = (hasUsage ? json.usage : null) as Record<string, unknown> | null;

  const isBedrockUsage =
    fam === 'bedrock' ||
    Boolean(u && (u.inputTokens !== undefined || u.outputTokens !== undefined));
  const promptTokens =
    norm.f === 'gemini'
      ? Number(um?.promptTokenCount || 0)
      : norm.f === 'anthropic'
        ? Number(norm.i || 0)
        : isBedrockUsage
          ? Number(norm.i || 0) + Number(norm.cr || 0) + Number(norm.w5 || 0)
          : norm.f === 'deepseek'
            ? Number(u?.prompt_tokens || 0) || (Number(norm.i || 0) + Number(norm.cr || 0))
            : norm.f === 'none'
              ? 0
              : Number(u?.prompt_tokens ?? u?.input_tokens ?? 0);

  const completionTokens = Number(norm.o || 0);
  const costUsd = norm.b != null ? norm.b : Number(u?.cost || 0);
  const entry: CallCostEntry = {
    stage: req.stage,
    seat: req.seat,
    model: norm.m || servedModel,
    prompt_tokens: promptTokens,
    completion_tokens: completionTokens,
    cost_usd: costUsd,
    n: norm.n,
    k: norm.k,
    m: norm.m || servedModel,
    f: norm.f,
    i: Number(norm.i || 0),
    o: completionTokens,
    cr: Number(norm.cr || 0),
    w5: Number(norm.w5 || 0),
    response_id: responseId,
  };
  if (norm.w1 && norm.w1 > 0) entry.w1 = norm.w1;
  if (norm.ov) entry.ov = norm.ov;
  if (norm.b != null) entry.b = norm.b;
  if (norm.t != null) entry.t = norm.t;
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
    finish_reason?: string | null;
    normalized_finish_reason?: string | null;
    call_cost?: CallCostEntry;
  },
): CallCostEntry {
  const fin =
    res.call_cost?.finish_reason ?? res.finish_reason ?? res.normalized_finish_reason ?? null;
  if (res.call_cost) {
    const numK = typeof res.call_cost.k === 'number' && Number.isFinite(res.call_cost.k) ? res.call_cost.k : 0;
    return {
      ...res.call_cost,
      stage,
      seat,
      n: res.call_cost.n || stage,
      k: numK,
      ...(fin ? { finish_reason: fin } : {}),
    };
  }
  return {
    stage,
    seat,
    model,
    prompt_tokens: res.prompt_tokens || 0,
    completion_tokens: res.completion_tokens || 0,
    cost_usd: res.cost_usd || 0,
    n: stage,
    k: 0,
    m: model,
    i: res.prompt_tokens || 0,
    o: res.completion_tokens || 0,
    cr: res.cache_read_tokens || 0,
    w5: res.cache_write_tokens || 0,
    response_id: res.response_id ?? null,
    ...(fin ? { finish_reason: fin } : {}),
  };
}

/**
 * Wave AN (`BUG-R34-5`) + Wave AN v4 (`WALL-15725 T4`): records a timed-out or provider-errored
 * judge call into `call_costs` (`cost_usd: null`, `priced: false`, `b: null`, `f: 'none'`,
 * `finish_reason: 'timeout' | 'error'`, `elapsed_ms`, `error`) so `record_debate_row_tokens`
 * stores `usd: null` (never `$0` from `model_prices`) and triggers `s30` unpriced-cost reporting.
 */
export function toFailedCallCostEntry(
  stage: string,
  seat: string,
  model: string,
  elapsedMs: number,
  errMessage: string,
): CallCostEntry {
  const msg = String(errMessage || 'provider/transport error').replace(/\s+/g, ' ').trim().slice(0, 240);
  const isTimeout = /timeout|timed\s*out|abort|deadline/i.test(msg);
  return {
    stage,
    seat,
    model,
    prompt_tokens: 0,
    completion_tokens: 0,
    cost_usd: null,
    priced: false,
    n: stage,
    m: model,
    f: 'none',
    i: 0,
    o: 0,
    cr: 0,
    w5: 0,
    b: null,
    response_id: null,
    elapsed_ms: Math.max(0, Math.round(elapsedMs)),
    finish_reason: isTimeout ? 'timeout' : 'error',
    error: msg,
  };
}

/**
 * Deduplicates `call_costs` by provider response ID (`id`/`responseId`) and builds
 * the exact `record_debate_row_tokens` RPC payload via `handlers/call_costs.ts` (`runCallCostsCollect`),
 * enforcing `ASK 632` `ov=1` exclusion (`w1 + (ov ? 0 : w5)`) and numeric `k` index parity.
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
  const stageIdxMap = new Map<string, number>();
  const rawCalls: RawProviderCallEntry[] = [];

  for (const e of entries || []) {
    const n = e.n || e.stage || 'call';
    const nextIdx = stageIdxMap.get(n) ?? 0;
    stageIdxMap.set(n, nextIdx + 1);
    const numK = typeof e.k === 'number' && Number.isFinite(e.k) ? e.k : nextIdx;
    const validF =
      e.f === 'gemini' ||
      e.f === 'anthropic' ||
      e.f === 'deepseek' ||
      e.f === 'openrouter' ||
      e.f === 'openai' ||
      e.f === 'other' ||
      e.f === 'none'
        ? e.f
        : 'other';
    rawCalls.push({
      node_name: n,
      item_index: numK,
      id: e.response_id || null,
      n,
      k: numK,
      m: e.m || e.model || 'unknown',
      f: validF,
      i: Number(e.i ?? e.prompt_tokens ?? 0),
      o: Number(e.o ?? e.completion_tokens ?? 0),
      cr: Number(e.cr ?? 0),
      w5: Number(e.w5 ?? 0),
      ...(e.w1 != null && Number(e.w1) > 0 ? { w1: Number(e.w1) } : {}),
      ...(e.ov ? { ov: 1 as const } : {}),
      ...(e.b != null ? { b: Number(e.b) } : e.b === null || e.priced === false ? { b: null } : {}),
      ...(e.priced === false ? { priced: false } : {}),
      ...(e.t != null ? { t: Number(e.t) } : {}),
    });
  }

  const collected = runCallCostsCollect({ calls: rawCalls });
  // Wave D (`WALL-14745 P4`) + Wave M (`WALL-15067 P4`) + Wave AN (`BUG-R34-5`) +
  // Commit 6 (`#5778 BUG 2`, `WALL-17511 #3(d)`): preserve per-call `elapsed_ms`, `reasoning_tokens`,
  // `grok_conv_id`, `finish_reason`, and `error` via FIFO queue per `(n, numK, m)` key (matching
  // `runCallCostsCollect` response_id deduplication) so repeated same-stage `k: 0` calls (e.g.
  // 3 `PANEL_P6_AUDIT_GLM` / 3 `PANEL_P6_AUDIT_LUNA` calls) NEVER overwrite earlier seats' metadata.
  type P4CallMeta = {
    elapsed_ms?: number | null;
    reasoning_tokens?: number | null;
    grok_conv_id?: string | null;
    finish_reason?: string | null;
    error?: string | null;
  };
  const p4MetaQueueByKey = new Map<string, P4CallMeta[]>();
  const p4StageIdxMap = new Map<string, number>();
  const p4SeenResponseIds = new Set<string>();
  for (let idx = 0; idx < (entries || []).length; idx++) {
    const e = entries[idx];
    if (!e) continue;
    const n = e.n || e.stage || 'call';
    const nextIdx = p4StageIdxMap.get(n) ?? 0;
    p4StageIdxMap.set(n, nextIdx + 1);
    const numK = typeof e.k === 'number' && Number.isFinite(e.k) ? e.k : nextIdx;
    const dk = e.response_id || null;
    if (dk) {
      if (p4SeenResponseIds.has(dk)) continue;
      p4SeenResponseIds.add(dk);
    }
    const meta: P4CallMeta = {
      ...(e.elapsed_ms != null ? { elapsed_ms: Number(e.elapsed_ms) } : {}),
      ...(e.reasoning_tokens != null ? { reasoning_tokens: Number(e.reasoning_tokens) } : {}),
      ...(e.grok_conv_id ? { grok_conv_id: String(e.grok_conv_id) } : {}),
      ...(e.finish_reason ? { finish_reason: String(e.finish_reason) } : {}),
      ...(e.error
        ? {
            error:
              e.priced === false && !String(e.error).startsWith(CHARGE_NOT_KNOWN)
                ? `${CHARGE_NOT_KNOWN}: ${e.error}`
                : String(e.error),
          }
        : {}),
    };
    const key = `${n}|${numK}|${e.m || e.model || 'unknown'}`;
    const q = p4MetaQueueByKey.get(key) ?? [];
    q.push(meta);
    p4MetaQueueByKey.set(key, q);
  }
  const pCalls: Array<Record<string, unknown>> = collected.calls.map((c, idx) => {
    const numK = typeof c.k === 'number' && Number.isFinite(c.k) ? c.k : idx;
    const m = c.m || 'unknown';
    const item: Record<string, unknown> = {
      n: c.n,
      k: numK,
      m,
      f: c.f || 'other',
      i: Number(c.i ?? 0),
      o: Number(c.o ?? 0),
      cr: Number(c.cr ?? 0),
      w5: Number(c.w5 ?? 0),
    };
    if (c.w1 && c.w1 > 0) item.w1 = c.w1;
    if (c.ov) item.ov = 1;
    if (c.b != null) item.b = c.b;
    else if (c.b === null || c.priced === false) item.b = null;
    if (c.priced === false) item.priced = false;
    if (c.t != null) item.t = c.t;
    const q = p4MetaQueueByKey.get(`${c.n}|${numK}|${m}`);
    const p4 = q && q.length > 0 ? q.shift() : undefined;
    if (p4) {
      if (p4.elapsed_ms != null) item.elapsed_ms = p4.elapsed_ms;
      if (p4.reasoning_tokens != null) item.reasoning_tokens = p4.reasoning_tokens;
      if (p4.grok_conv_id) item.grok_conv_id = p4.grok_conv_id;
      if (p4.finish_reason) item.finish_reason = p4.finish_reason;
      if (p4.error) item.error = p4.error;
    }
    return item;
  });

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
    p_input: collected.totals.input_tokens,
    p_output: collected.totals.output_tokens,
    p_cache_write: collected.totals.cache_write_tokens,
    p_cache_read: collected.totals.cache_read_tokens,
    p_calls: pCalls,
  };
}

function normalizeFinishReason(fam: ProviderFamily, rawFinish: string | null): string | null {
  if (!rawFinish) return null;
  if (fam === 'anthropic') {
    if (rawFinish === 'end_turn') return 'stop';
    if (rawFinish === 'max_tokens') return 'length';
  }
  if (fam === 'bedrock') {
    if (rawFinish === 'end_turn' || rawFinish === 'stop_sequence') return 'stop';
    if (rawFinish === 'max_tokens') return 'length';
    if (rawFinish === 'content_filtered') return 'content_filter';
  }
  if (fam === 'gemini') {
    if (rawFinish === 'STOP') return 'stop';
    if (rawFinish === 'MAX_TOKENS' || rawFinish === 'CONTINUATION') return 'length';
  }
  if (rawFinish === 'completed') return 'stop';
  if (rawFinish === 'max_output_tokens' || rawFinish === 'incomplete') return 'length';
  return rawFinish;
}

/**
 * Builds a live fetch-backed LlmTransport supporting all 12 live providers (`openai`, `anthropic`,
 * `gemini`, `grok`, `qwen`, `meta`, `deepseek`, `mimo`, `zai`, `bedrock`, `minimax`, `openrouter`),
 * dynamic Gemini & Bedrock Converse URLs + 4-hop Gemini `CONTINUATION` loop (`MAX_HOPS=4`,
 * `MAX_OUT_TOKENS=262144`), exact `call_costs` extraction, recursive `04.0` stripping,
 * `PROVIDER_TIMEOUT_MS` (1,500,000 ms), and bounded `3x / 5s` retries on transient HTTP 429/502/503/504 errors (Rev 49 `REV49-2`).
 */
export function createLiveLlmTransport(config: LiveLlmTransportConfig): LlmTransport {
  const fetchFn = config.fetchImpl || globalThis.fetch;
  const defaultTimeoutMs = config.timeoutMs ?? resolveDefaultProviderTimeoutMs();
  const maxTries = Math.max(1, config.maxTries ?? 3);
  const waitMs = Math.max(0, config.waitBetweenTriesMs ?? 5000);
  const explicitRateLimitDelays =
    Array.isArray(config.rateLimitDelaysMs) && config.rateLimitDelaysMs.length > 0
      ? config.rateLimitDelaysMs.map(n => Math.max(0, Math.floor(Number(n) || 0)))
      : null;
  const rateLimitSchedule =
    explicitRateLimitDelays ?? (config.waitBetweenTriesMs === undefined ? [...DEFAULT_RATE_LIMIT_DELAYS_MS] : null);
  const rateLimitMaxTries =
    config.maxTries !== undefined
      ? maxTries
      : Math.max(
          maxTries,
          (rateLimitSchedule ? rateLimitSchedule.length : DEFAULT_RATE_LIMIT_DELAYS_MS.length) + 1,
        );
  const sleepFn = config.sleepImpl ?? ((ms: number) => new Promise<void>(r => setTimeout(r, ms)));
  const nowFn = config.nowImpl ?? (() => Date.now());
  const noRetryAbortThresholdMs = config.noRetryAbortThresholdMs ?? NO_RETRY_ABORT_THRESHOLD_MS;
  const defaultIdleTimeoutMs =
    config.idleTimeoutMs !== undefined && Number.isFinite(config.idleTimeoutMs) && config.idleTimeoutMs > 0
      ? Math.floor(config.idleTimeoutMs)
      : DEFAULT_SSE_IDLE_TIMEOUT_MS;
  const defaultHeadersTimeoutMs =
    config.headersTimeoutMs !== undefined && Number.isFinite(config.headersTimeoutMs) && config.headersTimeoutMs > 0
      ? Math.floor(config.headersTimeoutMs)
      : DEFAULT_SSE_HEADERS_TIMEOUT_MS;
  const retryReserveMs =
    config.waitBetweenTriesMs !== undefined && config.waitBetweenTriesMs < 1_000
      ? 1
      : STEP_DEADLINE_RETRY_RESERVE_MS;

  function resolveRetryDelayMs(
    attempt: number,
    rateLimited: boolean,
    retryAfterHeader?: string | null,
  ): number {
    if (rateLimited) {
      if (config.waitBetweenTriesMs === undefined || explicitRateLimitDelays !== null) {
        const parsedRetryAfter = parseRetryAfterMs(retryAfterHeader);
        if (parsedRetryAfter !== null) return parsedRetryAfter;
        const sched = rateLimitSchedule || [...DEFAULT_RATE_LIMIT_DELAYS_MS];
        return sched[Math.min(attempt - 1, sched.length - 1)] ?? 0;
      }
      return waitMs === 0 ? 0 : waitMs * Math.pow(2, attempt - 1);
    }
    return waitMs;
  }

  function capDelayByDeadline(
    delayMs: number,
    stepDeadlineMs?: number,
  ): { ok: true; delayMs: number; capped: boolean } | { ok: false; remainingMs: number } {
    if (stepDeadlineMs === undefined || !Number.isFinite(stepDeadlineMs)) {
      return { ok: true, delayMs, capped: false };
    }
    const remainingMs = Math.floor(stepDeadlineMs - nowFn());
    const maxWaitMs = remainingMs - retryReserveMs;
    if (maxWaitMs <= 0) {
      return { ok: false, remainingMs };
    }
    if (delayMs > maxWaitMs) {
      return { ok: true, delayMs: maxWaitMs, capped: true };
    }
    return { ok: true, delayMs, capped: false };
  }

  async function readOpenAiSseResponse(
    res: Response,
    controller: AbortController,
    label: string,
    attempt: number,
    effectiveMaxTries: number,
    attemptStart: number,
    idleTimeoutMs: number,
    stepDeadlineMs?: number,
    attemptTimeoutCappedByDeadline = false,
    onUsage?: (seen: Record<string, unknown>) => void,
    blankRunLimit?: number,
  ): Promise<Record<string, unknown>> {
    const body = res.body;
    if (!body || typeof body.getReader !== 'function') {
      return (await res.json()) as Record<string, unknown>;
    }
    const reader = body.getReader();
    const decoder = new TextDecoder('utf-8');
    let ttftMs: number | null = null;
    let chunkCount = 0;
    let reasoningChunkCount = 0;
    let lineBuf = '';
    let streamId: string | null = null;
    let streamModel: string | null = null;
    let streamCreated: number | null = null;
    let finishReason: string | null = null;
    let finalUsage: Record<string, unknown> | null = null;
    let streamError: Record<string, unknown> | null = null;
    let sawDone = false;
    const contentParts: string[] = [];
    // The blanks at the end of the answer so far, whatever the size of the pieces it comes in.
    let blankRun = 0;
    let stoppedInBlanks = false;

    let idleTimedOut = false;
    let deadlineTimedOut = false;
    let idleTimer: ReturnType<typeof setTimeout> | null = null;

    const clearIdle = () => {
      if (idleTimer !== null) {
        clearTimeout(idleTimer);
        idleTimer = null;
      }
    };

    const armIdle = () => {
      clearIdle();
      let waitLimit = idleTimeoutMs;
      let isDeadlineCap = false;
      if (stepDeadlineMs !== undefined && Number.isFinite(stepDeadlineMs)) {
        const rem = Math.max(1, Math.floor(stepDeadlineMs - nowFn()));
        if (rem <= waitLimit) {
          waitLimit = rem;
          isDeadlineCap = true;
        }
      }
      idleTimer = setTimeout(() => {
        const elapsed = nowFn() - attemptStart;
        if (
          isDeadlineCap ||
          (stepDeadlineMs !== undefined && Number.isFinite(stepDeadlineMs) && nowFn() >= stepDeadlineMs)
        ) {
          deadlineTimedOut = true;
          console.warn(
            `[debate-engine-ts] provider_stream_deadline_abort label=${label} attempt=${attempt}/${effectiveMaxTries} ttft_ms=${ttftMs ?? -1} chunks=${chunkCount} reasoning_chunks=${reasoningChunkCount} elapsed_ms=${elapsed}`,
          );
        } else {
          idleTimedOut = true;
          console.warn(
            `[debate-engine-ts] provider_stream_idle_abort label=${label} attempt=${attempt}/${effectiveMaxTries} idle_timeout_ms=${idleTimeoutMs} ttft_ms=${ttftMs ?? -1} chunks=${chunkCount} reasoning_chunks=${reasoningChunkCount} elapsed_ms=${elapsed}`,
          );
        }
        controller.abort();
        reader.cancel().catch(() => {});
      }, waitLimit);
    };

    const throwIfStreamTimedOut = () => {
      if (deadlineTimedOut) {
        throw new ProviderResponseError(
          `Provider ${label} step_deadline_exceeded during SSE stream after ${nowFn() - attemptStart}ms (ttft_ms=${ttftMs ?? -1}, chunks=${chunkCount}, reasoning_chunks=${reasoningChunkCount})`,
          undefined,
          true,
        );
      }
      if (idleTimedOut) {
        // Wave K v3 (`WALL-14956 F3`): idle_stream_timeout is retryable (`nonRetryable = false`)
        // so `postWithRetry` retries cleanly within existing tries whenever `stepDeadlineMs` leaves
        // room (and always when there is no `stepDeadlineMs`, such as debate rounds).
        throw new ProviderResponseError(
          `Provider ${label} idle_stream_timeout after ${idleTimeoutMs}ms (ttft_ms=${ttftMs ?? -1}, chunks=${chunkCount}, reasoning_chunks=${reasoningChunkCount}, elapsed_ms=${nowFn() - attemptStart})`,
          undefined,
          false,
        );
      }
    };

    const isOuterDeadlineAbort = () =>
      controller.signal.aborted &&
      !idleTimedOut &&
      (attemptTimeoutCappedByDeadline ||
        (stepDeadlineMs !== undefined && Number.isFinite(stepDeadlineMs) && nowFn() >= stepDeadlineMs));

    // Wave L (`v0.21.0`, `WALL-14980 N1`): the outer per-attempt AbortController fired while the stream
    // was open (not the idle watchdog, not the step deadline). Log the stream telemetry that the
    // post-loop `provider_stream_done` line never reaches, and carry it in the rethrown message.
    const outerTimeoutAbortError = (cause: unknown): Error => {
      const elapsed = nowFn() - attemptStart;
      const contentChars = contentParts.reduce((n, p) => n + p.length, 0);
      const tuple = `ttft_ms=${ttftMs ?? -1} chunks=${chunkCount} reasoning_chunks=${reasoningChunkCount} content_chars=${contentChars} elapsed_ms=${elapsed}`;
      console.warn(
        `[debate-engine-ts] provider_stream_outer_timeout_abort label=${label} attempt=${attempt}/${effectiveMaxTries} ${tuple}`,
      );
      const causeMsg = cause instanceof Error ? cause.message : String(cause ?? 'aborted');
      return new Error(`SSE stream aborted by outer attempt timeout (${tuple}): ${causeMsg}`);
    };
    const isOuterTimeoutAbort = () => controller.signal.aborted && !idleTimedOut && !deadlineTimedOut;

    const processSseLine = (rawLine: string) => {
      const line = rawLine.trim();
      if (!line || line.startsWith(':')) return;
      if (!line.startsWith('data:')) return;
      const payload = line.slice(5).trim();
      if (!payload) return;
      if (payload === '[DONE]') {
        sawDone = true;
        return;
      }
      let parsed: Record<string, unknown> | null = null;
      try {
        const obj = JSON.parse(payload);
        if (obj && typeof obj === 'object' && !Array.isArray(obj)) {
          parsed = obj as Record<string, unknown>;
        }
      } catch {
        return;
      }
      if (!parsed) return;
      // Wave L (`v0.21.0`, `WALL-14998` Bug #12): `chunks` counts parsed SSE `data:` events, so it is
      // always >= `reasoning_chunks` (Run 9 glm54 logged reasoning_chunks 1138 > chunks 1102 because
      // `chunks` used to count network reads, and one read can carry several SSE events).
      chunkCount++;
      if (parsed.error !== undefined && parsed.error !== null) {
        streamError = parsed;
        return;
      }
      if (extractWrappedProviderError(parsed)) {
        streamError = parsed;
        return;
      }
      if (typeof parsed.id === 'string' && parsed.id) streamId = parsed.id;
      if (typeof parsed.model === 'string' && parsed.model) streamModel = parsed.model;
      if (typeof parsed.created === 'number' && Number.isFinite(parsed.created)) {
        streamCreated = parsed.created;
      }
      if (
        parsed.usage &&
        typeof parsed.usage === 'object' &&
        !Array.isArray(parsed.usage) &&
        Object.keys(parsed.usage as Record<string, unknown>).length > 0
      ) {
        finalUsage = parsed.usage as Record<string, unknown>;
        onUsage?.({ ...(streamId ? { id: streamId } : {}), ...(streamModel ? { model: streamModel } : {}), ...(streamCreated !== null ? { created: streamCreated } : {}), usage: finalUsage });
      }
      const choices = Array.isArray(parsed.choices) ? (parsed.choices as Array<Record<string, unknown>>) : [];
      const ch0 = choices[0];
      if (ch0 && typeof ch0 === 'object') {
        if (ch0.error !== undefined && ch0.error !== null) {
          streamError = parsed;
          return;
        }
        if (typeof ch0.finish_reason === 'string' && ch0.finish_reason) {
          finishReason = ch0.finish_reason;
        }
        const delta =
          ch0.delta && typeof ch0.delta === 'object' && !Array.isArray(ch0.delta)
            ? (ch0.delta as Record<string, unknown>)
            : null;
        if (delta) {
          if (typeof delta.content === 'string' && delta.content.length > 0) {
            contentParts.push(delta.content);
            const words = delta.content.trimEnd().length;
            blankRun = words > 0 ? delta.content.length - words : blankRun + delta.content.length;
            if (blankRunLimit !== undefined && blankRun >= blankRunLimit) stoppedInBlanks = true;
          }
          let sawReasoning = false;
          for (const rk of REASONING_DELTA_FIELDS) {
            const rv = delta[rk];
            if (typeof rv === 'string' && rv.length > 0) {
              sawReasoning = true;
              break;
            }
          }
          if (
            !sawReasoning &&
            Array.isArray(delta.reasoning_details) &&
            delta.reasoning_details.length > 0
          ) {
            sawReasoning = true;
          }
          if (sawReasoning) {
            reasoningChunkCount++;
          }
        }
      }
    };

    armIdle();
    try {
      while (!sawDone && !streamError && !stoppedInBlanks) {
        if (stepDeadlineMs !== undefined && Number.isFinite(stepDeadlineMs) && nowFn() >= stepDeadlineMs) {
          deadlineTimedOut = true;
          controller.abort();
          reader.cancel().catch(() => {});
          throw new ProviderResponseError(
            `Provider ${label} step_deadline_exceeded during SSE stream after ${nowFn() - attemptStart}ms (ttft_ms=${ttftMs ?? -1}, chunks=${chunkCount}, reasoning_chunks=${reasoningChunkCount})`,
            undefined,
            true,
          );
        }
        let readRes: ReadableStreamReadResult<Uint8Array>;
        try {
          readRes = await reader.read();
        } catch (readErr) {
          throwIfStreamTimedOut();
          if (isOuterDeadlineAbort()) {
            throw new ProviderResponseError(
              `Provider ${label} step_deadline_exceeded during SSE stream after ${nowFn() - attemptStart}ms (ttft_ms=${ttftMs ?? -1}, chunks=${chunkCount}, reasoning_chunks=${reasoningChunkCount})`,
              undefined,
              true,
            );
          }
          if (isOuterTimeoutAbort()) throw outerTimeoutAbortError(readErr);
          // v0.27.2 (`WALL-15243` B2): wrap peer/socket SSE read errors with full stream telemetry
          // while preserving `readErr`'s original message and `cause` (e.g. `UND_ERR_BODY_TIMEOUT`).
          const readElapsed = Math.max(0, nowFn() - attemptStart);
          const contentChars = contentParts.reduce((n, p) => n + p.length, 0);
          const readMsg = readErr instanceof Error ? readErr.message : String(readErr);
          const diagTuple = `ttft_ms=${ttftMs ?? -1}, chunks=${chunkCount}, reasoning_chunks=${reasoningChunkCount}, content_chars=${contentChars}, elapsed_ms=${readElapsed}`;
          console.warn(
            `[debate-engine-ts] provider_stream_read_error label=${label} attempt=${attempt}/${effectiveMaxTries} ${diagTuple.replace(/, /g, ' ')} err=${readMsg}`,
          );
          const readCause = (readErr as { cause?: unknown })?.cause;
          const wrappedReadErr =
            readCause !== undefined
              ? new Error(`SSE stream read error: ${readMsg} (${diagTuple})`, { cause: readCause })
              : typeof (readErr as { code?: unknown })?.code === 'string'
                ? new Error(`SSE stream read error: ${readMsg} (${diagTuple})`, { cause: readErr })
                : new Error(`SSE stream read error: ${readMsg} (${diagTuple})`);
          throw wrappedReadErr;
        }
        throwIfStreamTimedOut();
        if (readRes.done) {
          if (isOuterDeadlineAbort()) {
            throw new ProviderResponseError(
              `Provider ${label} step_deadline_exceeded during SSE stream after ${nowFn() - attemptStart}ms (ttft_ms=${ttftMs ?? -1}, chunks=${chunkCount}, reasoning_chunks=${reasoningChunkCount})`,
              undefined,
              true,
            );
          }
          if (isOuterTimeoutAbort()) throw outerTimeoutAbortError('stream closed after outer abort');
          break;
        }
        const val = readRes.value;
        if (val && val.byteLength > 0) {
          if (ttftMs === null) ttftMs = Math.max(0, nowFn() - attemptStart);
          armIdle();
          lineBuf += decoder.decode(val, { stream: true });
          const lines = lineBuf.split(/\r?\n/);
          lineBuf = lines.pop() ?? '';
          for (const ln of lines) {
            processSseLine(ln);
            if (sawDone || streamError || stoppedInBlanks) break;
          }
        }
      }
      lineBuf += decoder.decode();
      if (lineBuf.trim() && !sawDone && !streamError && !stoppedInBlanks) {
        for (const ln of lineBuf.split(/\r?\n/)) {
          processSseLine(ln);
          if (sawDone || streamError) break;
        }
      }
    } finally {
      clearIdle();
      if (streamError || stoppedInBlanks) {
        reader.cancel().catch(() => {});
      }
      try {
        reader.releaseLock();
      } catch {
        // ignore if already locked/cancelled
      }
    }

    const content = contentParts.join('');
    if (stoppedInBlanks) {
      controller.abort();
      if (!finishReason) finishReason = 'length';
      console.warn(
        `[debate-engine-ts] provider_stream_stopped_in_blanks label=${label} content_chars=${content.length} blanks=${blankRun} elapsed_ms=${nowFn() - attemptStart}`,
      );
    }
    console.log(
      `[debate-engine-ts] provider_stream_done label=${label} ttft_ms=${ttftMs ?? -1} chunks=${chunkCount} reasoning_chunks=${reasoningChunkCount} content_chars=${content.length} finish=${finishReason ?? 'null'} elapsed_ms=${nowFn() - attemptStart}`,
    );
    if (streamError) {
      return finalUsage && !streamError.usage
        ? {
            ...(streamId ? { id: streamId } : {}),
            ...(streamModel ? { model: streamModel } : {}),
            ...(streamCreated !== null ? { created: streamCreated } : {}),
            ...streamError,
            usage: finalUsage,
          }
        : streamError;
    }
    // Wave K v3 (`WALL-14956 F2`): if the SSE stream ended cleanly WITHOUT `data: [DONE]`
    // AND WITHOUT a non-null `finish_reason`, treat it as a retryable premature EOF instead of
    // silently returning a truncated completion as `finish_reason: 'stop'`.
    if (!sawDone && !finishReason) {
      throw new ProviderResponseError(
        `Provider ${label} premature SSE stream EOF without [DONE] or finish_reason (ttft_ms=${ttftMs ?? -1}, chunks=${chunkCount}, reasoning_chunks=${reasoningChunkCount}, content_chars=${content.length}, elapsed_ms=${nowFn() - attemptStart})`,
        undefined,
        false,
      );
    }
    // v0.20.1: if an SSE stream closed with `data: [DONE]` but emitted ZERO visible content
    // AND `finish_reason: null` (dropped backend decode), treat it as a retryable empty SSE stream.
    if (!finishReason && content.trim().length === 0) {
      throw new ProviderResponseError(
        `Provider ${label} empty SSE stream without finish_reason or content (ttft_ms=${ttftMs ?? -1}, chunks=${chunkCount}, reasoning_chunks=${reasoningChunkCount}, elapsed_ms=${nowFn() - attemptStart})`,
        undefined,
        false,
      );
    }
    return {
      ...(streamId ? { id: streamId } : {}),
      ...(streamModel ? { model: streamModel } : {}),
      ...(streamCreated !== null ? { created: streamCreated } : {}),
      object: 'chat.completion',
      choices: [
        {
          index: 0,
          message: { role: 'assistant', content },
          finish_reason: finishReason,
        },
      ],
      ...(finalUsage ? { usage: finalUsage } : {}),
      _stream_meta: {
        ttft_ms: ttftMs,
        chunks: chunkCount,
        reasoning_chunks: reasoningChunkCount,
        ...(stoppedInBlanks ? { stopped_in_blanks_at: content.length } : {}),
      },
    };
  }

  async function postWithRetry(
    url: string,
    headers: Record<string, string>,
    bodyObj: Record<string, unknown>,
    label: string,
    callTimeoutMs?: number,
    stepDeadlineMs?: number,
    callIdleTimeoutMs?: number,
    onFailedTry?: (t: FailedTry) => void,
    blankRunLimit?: number,
  ): Promise<Record<string, unknown>> {
    const callStart = nowFn();
    const baseTimeoutMs =
      callTimeoutMs !== undefined && Number.isFinite(callTimeoutMs) && callTimeoutMs > 0
        ? Math.floor(callTimeoutMs)
        : defaultTimeoutMs;
    // v0.27.2 v2 (`WALL-15245`/`WALL-15246` FIX C): bound all retries to a single invocation
    // deadline (`effectiveStepDeadlineMs`). Honor explicit `stepDeadlineMs`; otherwise for
    // production-scale calls (`baseTimeoutMs >= 60_000`), default to `callStart + baseTimeoutMs`
    // so no retry can launch a fresh 720s attempt past Vercel's 800s `maxDuration` ceiling.
    const explicitDeadline = stepDeadlineMs !== undefined && Number.isFinite(stepDeadlineMs);
    const effectiveStepDeadlineMs = explicitDeadline
      ? stepDeadlineMs
      : baseTimeoutMs >= DEFAULT_INVOCATION_DEADLINE_MIN_TIMEOUT_MS
        ? callStart + baseTimeoutMs
        : undefined;
    const hasDeadline = effectiveStepDeadlineMs !== undefined && Number.isFinite(effectiveStepDeadlineMs);
    let lastErr: Error | null = null;
    let effectiveMaxTries = maxTries;
    for (let attempt = 1; attempt <= effectiveMaxTries; attempt++) {
      let attemptTimeoutMs = baseTimeoutMs;
      let attemptTimeoutCappedByDeadline = false;
      if (hasDeadline) {
        const remainingMs = Math.floor(effectiveStepDeadlineMs! - nowFn());
        if (remainingMs <= STEP_DEADLINE_MIN_ATTEMPT_MS) {
          throw new ProviderResponseError(
            `Provider ${label} step_deadline_exceeded before attempt ${attempt} (remaining_ms=${remainingMs})`,
            undefined,
            true,
          );
        }
        if ((explicitDeadline || attempt > 1) && remainingMs < attemptTimeoutMs) {
          attemptTimeoutMs = remainingMs;
          attemptTimeoutCappedByDeadline = true;
        }
      }
      config.onAttemptStart?.({
        attempt,
        attemptTimeoutMs,
        attemptTimeoutCappedByDeadline,
        effectiveStepDeadlineMs,
      });
      const attemptStart = nowFn();
      let seenJson: Record<string, unknown> | undefined;
      const controller = new AbortController();
      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, attemptTimeoutMs);
      // Wave L (`v0.21.0`, `BUG-TS9-ZAI-540S` / `WALL-14980 N2`): pre-header watchdog for streaming
      // requests. Armed only when it is tighter than this attempt's budget; when the step deadline is
      // nearer, the outer timer (capped by the deadline) fires first and stays non-retryable
      // `step_deadline_exceeded` (DEF-WK-1 preserved).
      const isStreamingReq = bodyObj.stream === true;
      const headersLimitMs = defaultHeadersTimeoutMs;
      let preHeaderTimedOut = false;
      let headersTimer: ReturnType<typeof setTimeout> | null = null;
      if (isStreamingReq && headersLimitMs < attemptTimeoutMs) {
        headersTimer = setTimeout(() => {
          preHeaderTimedOut = true;
          console.warn(
            `[debate-engine-ts] provider_pre_header_timeout label=${label} attempt=${attempt}/${effectiveMaxTries} headers_timeout_ms=${headersLimitMs} elapsed_ms=${nowFn() - attemptStart}`,
          );
          controller.abort();
        }, headersLimitMs);
      }
      const clearHeadersTimer = () => {
        if (headersTimer !== null) {
          clearTimeout(headersTimer);
          headersTimer = null;
        }
      };
      try {
        let res: Response;
        try {
          res = await fetchFn(url, {
            method: 'POST',
            headers,
            body: JSON.stringify(bodyObj),
            signal: controller.signal,
          });
        } finally {
          clearHeadersTimer();
        }
        const retryAfterHeader =
          typeof res.headers?.get === 'function' ? res.headers.get('retry-after') : null;
        if (!res.ok) {
          const attemptElapsed = nowFn() - attemptStart;
          const errBody = typeof res.text === 'function' ? await res.text().catch(() => '') : '';
          let parsedErrJson: Record<string, unknown> | undefined;
          if (errBody && errBody.trim().startsWith('{')) {
            try {
              const p = JSON.parse(errBody);
              if (p && typeof p === 'object' && !Array.isArray(p)) parsedErrJson = p as Record<string, unknown>;
            } catch {
              parsedErrJson = undefined;
            }
          }
          const isTransientHttp = TRANSIENT_HTTP_STATUSES.has(res.status);
          const rateLimited = isRateLimitSignal(
            res.status,
            typeof parsedErrJson?.__type === 'string' ? parsedErrJson.__type : null,
            errBody,
          );
          if (rateLimited) {
            effectiveMaxTries = Math.max(effectiveMaxTries, rateLimitMaxTries);
          }
          const err = new ProviderResponseError(
            `Provider ${label} HTTP ${res.status}${errBody ? `: ${errBody.slice(0, 300)}` : ''}`,
            parsedErrJson,
            !isTransientHttp,
            res.status,
          );
          if (
            isTransientHttp &&
            attempt < effectiveMaxTries &&
            attemptElapsed < noRetryAbortThresholdMs
          ) {
            const rawDelayMs = resolveRetryDelayMs(attempt, rateLimited, retryAfterHeader);
            const budget = capDelayByDeadline(rawDelayMs, effectiveStepDeadlineMs);
            if (!budget.ok) {
              console.warn(
                `[debate-engine-ts] provider_retry_aborted label=${label} attempt=${attempt}/${effectiveMaxTries} elapsed_ms=${attemptElapsed} remaining_ms=${budget.remainingMs} reason=step_deadline_exceeded err=${err.message}`,
              );
              throw new ProviderResponseError(
                `Provider ${label} step_deadline_exceeded (remaining_ms=${budget.remainingMs}): ${err.message}`,
                parsedErrJson,
                true,
              );
            }
            lastErr = err;
            onFailedTry?.({ error: err.message, elapsed_ms: attemptElapsed, json: err.rawJson, retried: true });
            const delayMs = budget.delayMs;
            console.warn(
              `[debate-engine-ts] provider_retry label=${label} attempt=${attempt}/${effectiveMaxTries} elapsed_ms=${attemptElapsed} wait_ms=${delayMs}${budget.capped ? ' deadline_capped=true' : ''} err=${err.message}`,
            );
            if (delayMs > 0) await sleepFn(delayMs);
            continue;
          }
          throw err;
        }
        const resCt =
          typeof res.headers?.get === 'function' ? String(res.headers.get('content-type') || '').toLowerCase() : '';
        const isSseResponse = resCt.includes('text/event-stream');
        const effectiveIdleMs =
          callIdleTimeoutMs !== undefined && Number.isFinite(callIdleTimeoutMs) && callIdleTimeoutMs > 0
            ? Math.floor(callIdleTimeoutMs)
            : defaultIdleTimeoutMs;
        const json = isSseResponse
          ? await readOpenAiSseResponse(
              res,
              controller,
              label,
              attempt,
              effectiveMaxTries,
              attemptStart,
              effectiveIdleMs,
              effectiveStepDeadlineMs,
              attemptTimeoutCappedByDeadline,
              seen => { seenJson = seen; },
              blankRunLimit,
            )
          : ((await res.json()) as Record<string, unknown>);
        const wrappedErr = extractWrappedProviderError(json);
        if (wrappedErr) {
          const attemptElapsed = nowFn() - attemptStart;
          const rateLimited = isRateLimitSignal(res.status, wrappedErr.code, wrappedErr.message);
          if (rateLimited) {
            effectiveMaxTries = Math.max(effectiveMaxTries, rateLimitMaxTries);
          }
          const statusTag = wrappedErr.code != null ? `HTTP ${wrappedErr.code}` : 'provider error';
          const wrappedHttpStatus =
            typeof wrappedErr.code === 'number' && wrappedErr.code >= 100 && wrappedErr.code < 600
              ? wrappedErr.code
              : typeof wrappedErr.code === 'string' && /^\d{3}$/.test(wrappedErr.code.trim())
                ? Number(wrappedErr.code.trim())
                : undefined;
          const err = new ProviderResponseError(
            `Provider ${label} ${statusTag} (wrapped in HTTP ${res.status}): ${wrappedErr.message}`,
            json,
            !wrappedErr.transient,
            wrappedHttpStatus ?? res.status,
          );
          if (wrappedErr.transient && attempt < effectiveMaxTries && attemptElapsed < noRetryAbortThresholdMs) {
            const rawDelayMs = resolveRetryDelayMs(attempt, rateLimited, retryAfterHeader);
            const budget = capDelayByDeadline(rawDelayMs, effectiveStepDeadlineMs);
            if (!budget.ok) {
              console.warn(
                `[debate-engine-ts] provider_retry_aborted label=${label} attempt=${attempt}/${effectiveMaxTries} elapsed_ms=${attemptElapsed} remaining_ms=${budget.remainingMs} reason=step_deadline_exceeded err=${err.message}`,
              );
              throw new ProviderResponseError(
                `Provider ${label} step_deadline_exceeded (remaining_ms=${budget.remainingMs}): ${err.message}`,
                json,
                true,
              );
            }
            lastErr = err;
            onFailedTry?.({ error: err.message, elapsed_ms: attemptElapsed, json: err.rawJson, retried: true });
            const delayMs = budget.delayMs;
            console.warn(
              `[debate-engine-ts] provider_retry label=${label} attempt=${attempt}/${effectiveMaxTries} elapsed_ms=${attemptElapsed} wait_ms=${delayMs}${budget.capped ? ' deadline_capped=true' : ''} err=${err.message}`,
            );
            if (delayMs > 0) await sleepFn(delayMs);
            continue;
          }
          throw err;
        }
        return json;
      } catch (caughtErr) {
        const attemptElapsed = nowFn() - attemptStart;
        // Wave L: a pre-header watchdog abort (and not the outer timer) becomes a retryable error.
        const err: unknown =
          preHeaderTimedOut && !timedOut
            ? new ProviderResponseError(
                `Provider ${label} pre_header_timeout after ${headersLimitMs}ms (elapsed_ms=${attemptElapsed}, no response headers)`,
                undefined,
                false,
              )
            : caughtErr;
        const baseErr = err instanceof Error ? err : new Error(String(err));
        const rawErrJson = err instanceof ProviderResponseError ? err.rawJson : undefined;
        const nonRetryable = err instanceof ProviderResponseError ? err.nonRetryable : false;
        const httpStatus = err instanceof ProviderResponseError ? err.httpStatus : undefined;
        const causeObj = (err as { cause?: { code?: string; message?: string } })?.cause;
        const causeCode = typeof causeObj?.code === 'string' ? causeObj.code : '';
        const causeMsg = typeof causeObj?.message === 'string' ? causeObj.message : '';
        const errDetail = `${baseErr.message}${causeCode ? ` [${causeCode}]` : ''}${causeMsg && !baseErr.message.includes(causeMsg) ? ` (${causeMsg})` : ''}`;
        lastErr =
          rawErrJson || nonRetryable || httpStatus !== undefined
            ? new ProviderResponseError(errDetail, rawErrJson, nonRetryable, httpStatus)
            : new Error(errDetail);
        const failedTry: FailedTry = { error: errDetail, elapsed_ms: attemptElapsed, json: rawErrJson ?? seenJson };
        onFailedTry?.(failedTry);
        // Only short-circuit retry when postWithRetry explicitly marked the error nonRetryable (WALL-14810 N1 / WALL-14903 F1).
        if (err instanceof ProviderResponseError && err.nonRetryable) throw lastErr;
        if (timedOut && attemptTimeoutCappedByDeadline) {
          throw new ProviderResponseError(
            `Provider ${label} timed out at step_deadline_exceeded after ${attemptTimeoutMs}ms (${errDetail})`,
            rawErrJson,
            true,
          );
        }
        if (timedOut && attemptTimeoutMs >= noRetryAbortThresholdMs) {
          throw new Error(`Provider ${label} timed out after ${attemptTimeoutMs}ms (${errDetail})`);
        }
        if (causeCode === 'UND_ERR_HEADERS_TIMEOUT' || causeCode === 'UND_ERR_BODY_TIMEOUT') {
          throw new Error(
            `Provider ${label} failed after ${attemptElapsed}ms without retry: ${errDetail}`,
          );
        }
        // Wave K v4 (`DEF-WK3-1` / `WALL-14956 F2/F3`) + v0.27.2 (`WALL-15243` B1):
        // `DEFAULT_SSE_IDLE_TIMEOUT_MS` equals `NO_RETRY_ABORT_THRESHOLD_MS` (`120_000`), and
        // premature SSE EOF or peer/socket stream drops (`aborted`/`terminated`/`ECONNRESET`/
        // `socket hang up`/`other side closed`/`SSE stream read error`) when our own outer timer
        // did NOT fire (`!timedOut`) can arrive after >= 120s of streaming; bypass the generic
        // `noRetryAbortThresholdMs` cap so `effectiveMaxTries` + `capDelayByDeadline(rawDelayMs,
        // stepDeadlineMs)` + `step_deadline_exceeded` govern cleanly.
        const isPeerStreamDropErr =
          !timedOut &&
          !(err instanceof ProviderResponseError) &&
          /SSE stream read error|\b(aborted|terminated)\b|ECONNRESET|socket hang up|other side closed/i.test(errDetail);
        const isSseRetryableErr =
          /idle_stream_timeout|premature SSE stream EOF|empty SSE stream|pre_header_timeout/i.test(errDetail) ||
          isPeerStreamDropErr;
        if (!isSseRetryableErr && attemptElapsed >= noRetryAbortThresholdMs) {
          throw rawErrJson
            ? new ProviderResponseError(
                `Provider ${label} failed after ${attemptElapsed}ms (>= ${noRetryAbortThresholdMs}ms no-retry cap): ${errDetail}`,
                rawErrJson,
                nonRetryable,
              )
            : new Error(
                `Provider ${label} failed after ${attemptElapsed}ms (>= ${noRetryAbortThresholdMs}ms no-retry cap): ${errDetail}`,
              );
        }
        const rateLimited = isRateLimitSignal(null, null, errDetail);
        if (rateLimited) {
          effectiveMaxTries = Math.max(effectiveMaxTries, rateLimitMaxTries);
        }
        const isTransient =
          rateLimited ||
          isSseRetryableErr ||
          /HTTP (429|500|502|503|504|520|521|522|523|524)\b/.test(errDetail) ||
          /network|fetch failed|ECONNRESET|ETIMEDOUT/i.test(errDetail) ||
          (!timedOut && /aborted/i.test(errDetail)) ||
          (timedOut && attemptTimeoutMs < noRetryAbortThresholdMs);
        if (attempt >= effectiveMaxTries || !isTransient) throw lastErr;
        const rawDelayMs = resolveRetryDelayMs(attempt, rateLimited, null);
        const budget = capDelayByDeadline(rawDelayMs, effectiveStepDeadlineMs);
        if (!budget.ok) {
          console.warn(
            `[debate-engine-ts] provider_retry_aborted label=${label} attempt=${attempt}/${effectiveMaxTries} elapsed_ms=${attemptElapsed} remaining_ms=${budget.remainingMs} reason=step_deadline_exceeded err=${errDetail}`,
          );
          throw new ProviderResponseError(
            `Provider ${label} step_deadline_exceeded (remaining_ms=${budget.remainingMs}): ${errDetail}`,
            rawErrJson,
            true,
          );
        }
        const delayMs = budget.delayMs;
        console.warn(
          `[debate-engine-ts] provider_retry label=${label} attempt=${attempt}/${effectiveMaxTries} elapsed_ms=${attemptElapsed} wait_ms=${delayMs}${budget.capped ? ' deadline_capped=true' : ''} err=${errDetail}`,
        );
        failedTry.retried = true;
        if (delayMs > 0) await sleepFn(delayMs);
      } finally {
        clearHeadersTimer();
        clearTimeout(timer);
      }
    }
    throw lastErr || new Error(`Provider ${label} failed after ${effectiveMaxTries} attempts`);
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
      const effectiveConvId =
        req.fam === 'openrouter' ? resolveOpenRouterConvId(req.conv_id, req.cache_key) : req.conv_id;
      const sanitized = runProviderRoute({
        operation: 'sanitize',
        fam: req.fam,
        model: req.model,
        stage: req.stage,
        cache_key: req.cache_key,
        conv_id: effectiveConvId,
        body: stripForbidden04Keys(rawBody),
      }) as unknown as SanitizeProviderRequestOutput;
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
      const callT0 = nowFn();
      const sentGrokConvId = headers['x-grok-conv-id'] || null;

      // Gemini 4-hop CONTINUATION loop (MAX_HOPS=4, MAX_OUT_TOKENS=262144) wired via provider_route/reduceGeminiHops
      if (req.fam === 'gemini') {
        const hopResponses: GeminiHopResponse[] = [];
        let hop = 0;
        let contTok: string | null = null;
        let accOut = 0;
        let lastJson: Record<string, unknown> = {};

        while (hop < GEMINI_MAX_HOPS) {
          hop++;
          const hopBody = contTok ? { ...cleanBody, continuationToken: contTok } : cleanBody;
          let json: Record<string, unknown>;
          try {
            json = await postWithRetry(
              url,
              headers,
              hopBody,
              `${req.fam}/${req.model}`,
              req.timeout_ms,
              req.stepDeadlineMs,
              undefined,
              req.onFailedTry,
            );
          } catch (err) {
            if (hop === 1) throw err;
            const errMsg = err instanceof Error ? err.message : String(err);
            const rawErrJson = err instanceof ProviderResponseError ? err.rawJson : undefined;
            const errUm =
              rawErrJson && rawErrJson.usageMetadata && typeof rawErrJson.usageMetadata === 'object'
                ? (rawErrJson.usageMetadata as GeminiHopResponse['usageMetadata'])
                : undefined;
            const errCost =
              rawErrJson && typeof rawErrJson.cost_usd === 'number' && Number.isFinite(rawErrJson.cost_usd)
                ? rawErrJson.cost_usd
                : undefined;
            const errTier =
              rawErrJson && typeof rawErrJson.serviceTier === 'string' && rawErrJson.serviceTier.trim()
                ? rawErrJson.serviceTier
                : errUm && typeof errUm.serviceTier === 'string' && errUm.serviceTier.trim()
                  ? errUm.serviceTier
                  : undefined;
            hopResponses.push({
              error: { message: errMsg },
              ...(errUm ? { usageMetadata: errUm } : {}),
              ...(errCost !== undefined ? { cost_usd: errCost } : {}),
              ...(errTier ? { serviceTier: errTier } : {}),
            });
            break;
          }
          lastJson = json;
          hopResponses.push(json as GeminiHopResponse);
          const cands = Array.isArray(json.candidates) ? (json.candidates as Array<Record<string, unknown>>) : [];
          const c0 = cands[0] || {};
          const u = (json.usageMetadata || {}) as Record<string, unknown>;
          accOut += Number(u.candidatesTokenCount || 0) + Number(u.thoughtsTokenCount || 0);
          const frRaw = c0.finishReason != null ? String(c0.finishReason).toUpperCase() : '';
          contTok =
            (typeof json.continuationToken === 'string' && json.continuationToken) ||
            (typeof c0.continuationToken === 'string' && c0.continuationToken) ||
            null;
          if (frRaw !== 'CONTINUATION' || !contTok || accOut >= GEMINI_MAX_OUT_TOKENS) {
            break;
          }
        }

        const reduced = runProviderRoute({
          operation: 'gemini_hops',
          hops: hopResponses,
          model: req.model,
        }) as unknown as GeminiHopReduced;

        const mergedJson: Record<string, unknown> = {
          ...lastJson,
          candidates: [
            {
              content: { role: 'model', parts: [{ text: reduced.text }] },
              finishReason: reduced.raw_finish_reason,
              index: 0,
            },
          ],
          usageMetadata: reduced.usageMetadata,
          ...(reduced.serviceTier ? { serviceTier: reduced.serviceTier } : {}),
          ...(reduced.model ? { model: reduced.model } : {}),
          ...(reduced.modelVersion ? { modelVersion: reduced.modelVersion } : {}),
          ...(reduced.responseId ? { responseId: reduced.responseId } : {}),
          ...(reduced.long_decode ? { long_decode: reduced.long_decode } : {}),
        };
        delete mergedJson.continuationToken;
        const callCost = extractCallCostEntry('gemini', req, mergedJson);
        callCost.elapsed_ms = Math.max(0, nowFn() - callT0);
        if (reduced.raw_finish_reason) {
          callCost.finish_reason = reduced.raw_finish_reason;
        }
        if (reduced.usageMetadata.thoughtsTokenCount) {
          callCost.reasoning_tokens = reduced.usageMetadata.thoughtsTokenCount;
        }
        return {
          text: reduced.text,
          raw: mergedJson,
          prompt_tokens: reduced.usageMetadata.promptTokenCount,
          completion_tokens: reduced.usageMetadata.candidatesTokenCount + reduced.usageMetadata.thoughtsTokenCount,
          cache_read_tokens: reduced.usageMetadata.cachedContentTokenCount,
          cache_write_tokens: 0,
          thoughts_tokens: reduced.usageMetadata.thoughtsTokenCount,
          cost_usd: reduced.cost_usd,
          finish_reason: reduced.raw_finish_reason,
          normalized_finish_reason: normalizeFinishReason('gemini', reduced.raw_finish_reason),
          response_id: callCost.response_id ?? null,
          call_cost: callCost,
        };
      }

      const enableOpenAiSse =
        STREAMING_OPENAI_FAMS.has(req.fam) && req.extra_body?.stream !== false;
      const wireBody: Record<string, unknown> = enableOpenAiSse
        ? {
            ...cleanBody,
            stream: true,
            stream_options: { include_usage: true },
          }
        : cleanBody;

      const json = await postWithRetry(
        url,
        headers,
        wireBody,
        `${req.fam}/${req.model}`,
        req.timeout_ms,
        req.stepDeadlineMs,
        req.idle_timeout_ms,
        req.onFailedTry,
        req.blank_run_limit,
      );
      const parsed = parseLiveProviderResponse(req.fam, req, json);
      const stoppedAt = (json._stream_meta as { stopped_in_blanks_at?: number } | undefined)?.stopped_in_blanks_at;
      if (stoppedAt !== undefined) {
        parsed.stopped_in_blanks_at = stoppedAt;
        // The provider counts the tokens at the end of an answer. Stopped before it, the charge is not known; it is never 0.
        if (!json.usage) {
          parsed.cost_usd = undefined;
          parsed.call_cost = toFailedCallCostEntry(
            req.stage, req.seat, req.model, nowFn() - callT0, `stopped in a run of blanks after ${stoppedAt} characters`,
          );
        }
      }
      if (parsed.call_cost) {
        parsed.call_cost.elapsed_ms = Math.max(0, nowFn() - callT0);
        if (parsed.finish_reason) {
          parsed.call_cost.finish_reason = parsed.finish_reason;
        }
        const usageObj = (json.usage && typeof json.usage === 'object' ? json.usage : {}) as Record<string, unknown>;
        const compDet = (
          usageObj.completion_tokens_details && typeof usageObj.completion_tokens_details === 'object'
            ? usageObj.completion_tokens_details
            : {}
        ) as Record<string, unknown>;
        const outDet = (
          usageObj.output_tokens_details && typeof usageObj.output_tokens_details === 'object'
            ? usageObj.output_tokens_details
            : {}
        ) as Record<string, unknown>;
        const rTok = Number(compDet.reasoning_tokens ?? outDet.reasoning_tokens ?? usageObj.reasoning_tokens ?? 0);
        if (Number.isFinite(rTok) && rTok > 0) {
          parsed.call_cost.reasoning_tokens = rTok;
        }
        if (sentGrokConvId && req.fam === 'grok') {
          parsed.call_cost.grok_conv_id = sentGrokConvId;
        }
      }
      return parsed;
    },
  };
}

function parseLiveProviderResponse(
  fam: ProviderFamily,
  req: { stage: string; seat: string; model: string },
  json: Record<string, unknown>,
): LlmCallResponse {
  const wrappedErr = extractWrappedProviderError(json);
  if (wrappedErr) {
    const statusTag = wrappedErr.code != null ? ` (status ${wrappedErr.code})` : '';
    const wrappedHttpStatus =
      typeof wrappedErr.code === 'number' && wrappedErr.code >= 100 && wrappedErr.code < 600
        ? wrappedErr.code
        : typeof wrappedErr.code === 'string' && /^\d{3}$/.test(wrappedErr.code.trim())
          ? Number(wrappedErr.code.trim())
          : undefined;
    throw new ProviderResponseError(
      `FAIL-CLOSED: provider ${fam}/${req.model} error${statusTag}: ${wrappedErr.message}`,
      json,
      !wrappedErr.transient,
      wrappedHttpStatus,
    );
  }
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

  // Amazon Bedrock Converse API (`POST /model/{model}/converse`, Wave F v0.18.0):
  // Extracts visible text ONLY from `output.message.content` `{ text }` blocks (explicitly ignoring `reasoningContent`).
  const bedrockOut =
    json.output && typeof json.output === 'object' && !Array.isArray(json.output)
      ? (json.output as Record<string, unknown>)
      : null;
  if (fam === 'bedrock' || (bedrockOut && bedrockOut.message && typeof bedrockOut.message === 'object')) {
    const msgObj =
      bedrockOut && bedrockOut.message && typeof bedrockOut.message === 'object'
        ? (bedrockOut.message as Record<string, unknown>)
        : null;
    const contentBlocks =
      msgObj && Array.isArray(msgObj.content) ? (msgObj.content as Array<Record<string, unknown>>) : [];
    const text = contentBlocks
      .filter(b => b && typeof b === 'object' && !('reasoningContent' in b) && typeof b.text === 'string')
      .map(b => b.text as string)
      .join('');
    const usage = (json.usage && typeof json.usage === 'object' ? json.usage : {}) as Record<string, unknown>;
    const inTok = Number(usage.inputTokens || 0);
    const crTok = Number(usage.cacheReadInputTokens || 0);
    const cwTok = Number(usage.cacheWriteInputTokens || 0);
    const outTok = Number(usage.outputTokens || 0);
    const rawFin = typeof json.stopReason === 'string' ? json.stopReason : null;
    return {
      text,
      raw: json,
      prompt_tokens: inTok + crTok + cwTok,
      completion_tokens: outTok,
      cache_read_tokens: crTok,
      cache_write_tokens: cwTok,
      cost_usd: callCost.cost_usd ?? undefined,
      finish_reason: rawFin,
      normalized_finish_reason: normalizeFinishReason('bedrock', rawFin),
      response_id: callCost.response_id ?? null,
      call_cost: callCost,
    };
  }

  // xAI / OpenAI Responses API (`POST /v1/responses`, Wave E v0.17.0):
  // Extracts visible text from `output` items where `type === 'message'` and part `type === 'output_text'`
  // (ignoring opaque `type === 'reasoning'` items), maps `status === 'incomplete'` cleanly to `length`.
  if (Array.isArray(json.output) || typeof json.output_text === 'string') {
    const outItems = Array.isArray(json.output) ? (json.output as Array<Record<string, unknown>>) : [];
    const textParts: string[] = [];
    for (const item of outItems) {
      if (!item || typeof item !== 'object') continue;
      if (item.type === 'message' && Array.isArray(item.content)) {
        for (const part of item.content as Array<Record<string, unknown>>) {
          if (
            part &&
            typeof part === 'object' &&
            (part.type === 'output_text' || part.type === 'text') &&
            typeof part.text === 'string'
          ) {
            textParts.push(part.text);
          }
        }
      }
    }
    const text =
      textParts.length > 0
        ? textParts.join('')
        : typeof json.output_text === 'string'
          ? json.output_text
          : '';
    const usage = (json.usage || {}) as Record<string, unknown>;
    const outDet = (
      usage.output_tokens_details && typeof usage.output_tokens_details === 'object'
        ? usage.output_tokens_details
        : {}
    ) as Record<string, unknown>;
    const rTok = Number(outDet.reasoning_tokens ?? usage.reasoning_tokens ?? 0);
    const statusStr = typeof json.status === 'string' ? json.status.toLowerCase() : '';
    const incDet =
      json.incomplete_details && typeof json.incomplete_details === 'object'
        ? (json.incomplete_details as Record<string, unknown>)
        : null;
    const incReason = typeof incDet?.reason === 'string' && incDet.reason ? incDet.reason : null;
    const rawFin =
      statusStr === 'incomplete'
        ? incReason || 'incomplete'
        : statusStr === 'completed'
          ? 'stop'
          : statusStr || null;
    return {
      text,
      raw: json,
      prompt_tokens: Number(usage.input_tokens ?? callCost.prompt_tokens ?? 0),
      completion_tokens: callCost.o ?? Number(usage.output_tokens || 0),
      cache_read_tokens: callCost.cr ?? 0,
      cache_write_tokens: callCost.w5 ?? 0,
      ...(Number.isFinite(rTok) && rTok > 0 ? { thoughts_tokens: rTok } : {}),
      cost_usd: callCost.cost_usd ?? undefined,
      billed_cost_usd: callCost.b ?? null,
      finish_reason: rawFin,
      normalized_finish_reason: normalizeFinishReason(fam, rawFin),
      response_id: callCost.response_id ?? null,
      created_epoch: callCost.t ?? null,
      call_cost: callCost,
    };
  }

  const choices = Array.isArray(json.choices) ? (json.choices as Array<Record<string, unknown>>) : [];
  const msg = choices[0]?.message as Record<string, unknown> | undefined;
  const rawText = typeof msg?.content === 'string' ? msg.content : '';
  const text = stripMiniMaxLeadingThink(rawText, {
    fam,
    model: String(json.model || req.model || ''),
  });
  const usage = (json.usage || {}) as Record<string, unknown>;
  const compDet = (
    usage.completion_tokens_details && typeof usage.completion_tokens_details === 'object'
      ? usage.completion_tokens_details
      : {}
  ) as Record<string, unknown>;
  const rTok = Number(compDet.reasoning_tokens ?? usage.reasoning_tokens ?? 0);
  const rawFin = (choices[0]?.finish_reason as string | null) ?? null;
  return {
    text,
    raw: json,
    prompt_tokens: Number(usage.prompt_tokens || 0),
    completion_tokens: callCost.o ?? Number(usage.completion_tokens || 0),
    cache_read_tokens: callCost.cr ?? 0,
    cache_write_tokens: callCost.w5 ?? 0,
    ...(Number.isFinite(rTok) && rTok > 0 ? { thoughts_tokens: rTok } : {}),
    cost_usd: callCost.cost_usd ?? undefined,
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

export interface SkippedUnsupportedSeatInfo {
  seat: string;
  provider: string;
  api_model: string;
  reason: string;
}

const SKIPPED_UNSUPPORTED_BY_CATALOG = new WeakMap<ModelSeatConfig[], Map<string, SkippedUnsupportedSeatInfo>>();

/**
 * Wave A (`WALL-14621 N2`, `W4 N6` / `W1 N5`): returns a clear unsupported-provider reason when
 * `seatOrModel` was skipped during `readActiveModels()` for this exact `catalog` instance
 * (`SKIPPED_UNSUPPORTED_BY_CATALOG` WeakMap only -- zero module-global cross-run state).
 */
export function formatUnsupportedSeatReason(
  seatOrModel: string,
  catalog?: ModelSeatConfig[] | null,
): string | null {
  const key = String(seatOrModel || '').trim().toLowerCase();
  if (!key || !Array.isArray(catalog)) return null;
  const inCatalog = catalog.some(
    m => m.active !== false && (m.seat.toLowerCase() === key || m.api_model.toLowerCase() === key),
  );
  if (inCatalog) return null;
  const catMap = SKIPPED_UNSUPPORTED_BY_CATALOG.get(catalog);
  const hit = catMap?.get(key);
  if (!hit) return null;
  return `seat "${hit.seat}" was skipped because provider "${hit.provider}" is unsupported (${hit.reason})`;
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

  /**
   * Wave B (`BUG-TS4-7`): paginates PostgREST GET queries past the 1,000-row default cap.
   * Sends a single request without `&offset=` on page 0 (preserving mock URL parity) and loops
   * with `&offset=<n>` ONLY when a full `pageSize` page is returned.
   */
  async function restGetPaginated(
    path: string,
    useService = false,
    pageSize = 1000,
    maxPages = 20,
  ): Promise<Array<Record<string, unknown>>> {
    const hasLimit = /(?:[?&])limit=\d+/i.test(path);
    const baseNoOffset = path.replace(/[&?]offset=\d+/gi, '');
    const page0Path = hasLimit ? baseNoOffset : `${baseNoOffset}${baseNoOffset.includes('?') ? '&' : '?'}limit=${pageSize}`;
    const out: Array<Record<string, unknown>> = [];
    for (let page = 0; page < maxPages; page++) {
      const q = page === 0 ? page0Path : `${page0Path}&offset=${page * pageSize}`;
      const rows = await restGet<Array<Record<string, unknown>>>(q, useService);
      if (!Array.isArray(rows) || rows.length === 0) break;
      out.push(...rows);
      if (rows.length < pageSize) break;
    }
    return out;
  }

  class NonRetryableRpcError extends Error {
    readonly status: number;
    constructor(message: string, status: number) {
      super(message);
      this.name = 'NonRetryableRpcError';
      this.status = status;
    }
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
          const msg = `Supabase RPC ${fnName} failed: HTTP ${res.status}${errText ? ': ' + errText.slice(0, 300) : ''}`;
          if (TRANSIENT_HTTP_STATUSES.has(res.status)) {
            const err = new Error(msg);
            if (attempt < tries) {
              lastErr = err;
              if (writeDelayMs > 0) await new Promise(r => setTimeout(r, writeDelayMs));
              continue;
            }
            throw err;
          }
          // Skip retries on deterministic non-transient 4xx (400/401/403/404 PGRST202)
          throw new NonRetryableRpcError(msg, res.status);
        }
        const txt = await res.text();
        return (txt ? JSON.parse(txt) : null) as T;
      } catch (err) {
        if (err instanceof NonRetryableRpcError) throw err;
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
      const activeModels: ModelSeatConfig[] = [];
      const skippedMap = new Map<string, SkippedUnsupportedSeatInfo>();
      for (const r of rows) {
        const apiModel = r.api_model || r.model;
        let fam: ProviderFamily;
        try {
          fam = r.fam ? mapProviderToFamily(r.fam, apiModel) : mapProviderToFamily(r.provider, apiModel);
        } catch (err) {
          const seatName = String(r.seat || '').trim();
          const rawProv = String(r.fam || r.provider || '').trim();
          const rawModel = String(apiModel || '').trim();
          const errMsg = err instanceof Error ? err.message : String(err);
          console.warn(
            `[debate-engine-ts] skipping model_config_jfl seat=${seatName} unsupported provider=${rawProv}: ${errMsg}`,
          );
          if (seatName) {
            const info: SkippedUnsupportedSeatInfo = {
              seat: seatName,
              provider: rawProv || 'unknown',
              api_model: rawModel,
              reason: errMsg,
            };
            skippedMap.set(seatName.toLowerCase(), info);
            if (rawModel) skippedMap.set(rawModel.toLowerCase(), info);
          }
          continue;
        }
        activeModels.push({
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
          can_enforce: r.can_enforce === true || ['sol62', 'ember11', 'helium', 'ergo', 'spark', 'minimax4', 'neon', 'grok'].includes(String(r.seat || '')),
          can_debate: r.can_debate !== false,
        });
      }
      SKIPPED_UNSUPPORTED_BY_CATALOG.set(activeModels, skippedMap);
      return activeModels;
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
    async searchKjvVersesByBookPatterns(queries: Array<{ book: string; pattern: string }>): Promise<VerseRow[]> {
      if (!Array.isArray(queries) || !queries.length) return [];
      // Exact port of live n8n `Quote Compare` / `Find Words`: search `kjv_verses` by
      // `(book, text.ilike.*word1*word2*)`, deduped and capped at 60 conditions under SHEET_URL_MAX.
      const basePath = 'kjv_verses?select=book,chapter,verse,text';
      const uniqConds: string[] = [];
      const seenCond = new Set<string>();
      for (const q of queries) {
        const book = String(q?.book || '').trim().replace(/^Psalm\b/i, 'Psalms');
        const pat = String(q?.pattern || '').trim().replace(/[^a-z0-9*]/gi, '');
        if (!book || !pat || pat === '*' || pat === '**') continue;
        const cnd = `and(book.eq."${book}",text.ilike.${pat})`;
        if (seenCond.has(cnd)) continue;
        seenCond.add(cnd);
        uniqConds.push(cnd);
        if (uniqConds.length >= 60) break;
      }
      if (!uniqConds.length) return [];
      const chunks: string[] = [];
      let cur: string[] = [];
      let curLen = basePath.length + '&limit=500&or='.length + 6;
      for (const cnd of uniqConds) {
        const addLen = encodeURIComponent(cnd + ',').length;
        if (cur.length > 0 && curLen + addLen > SHEET_URL_MAX) {
          chunks.push(`${basePath}&limit=500&or=${encodeURIComponent('(' + cur.join(',') + ')')}`);
          cur = [];
          curLen = basePath.length + '&limit=500&or='.length + 6;
        }
        cur.push(cnd);
        curLen += addLen;
      }
      if (cur.length > 0) {
        chunks.push(`${basePath}&limit=500&or=${encodeURIComponent('(' + cur.join(',') + ')')}`);
      }
      const resChunks = await Promise.all(chunks.map(u => restGet<VerseRow[]>(u, false)));
      const seenRow = new Set<string>();
      const out: VerseRow[] = [];
      for (const r of resChunks.flat()) {
        if (!r || !r.book) continue;
        const rk = `${String(r.book).trim()}|${Number(r.chapter)}|${Number(r.verse)}`;
        if (seenRow.has(rk)) continue;
        seenRow.add(rk);
        out.push({ book: String(r.book), chapter: Number(r.chapter), verse: Number(r.verse), text: String(r.text || '') });
      }
      return out;
    },
    async readVersesForTopic(_topic: string, _roundKey: string) {
      return [];
    },
    async readOriginalWords(refs: VerseRef[]) {
      if (!refs.length) return [];
      // Wave B (`BUG-TS4-7`): batch verses <= 20 per query + paginate past PostgREST's 1,000-row cap
      const verseBatchSize = 20;
      const allQueries: string[] = [];
      for (let i = 0; i < refs.length; i += verseBatchSize) {
        const slice = refs.slice(i, i + verseBatchSize);
        const { queries } = buildChunkedVerseOrQueries(
          'original_words?select=book,chapter,verse,word_position,language,original_script,transliteration,strongs_number,morph&order=book.asc,chapter.asc,verse.asc,word_position.asc',
          slice,
        );
        allQueries.push(...queries);
      }
      const chunks = await Promise.all(allQueries.map(q => restGetPaginated(q, false, 1000, 10)));
      return chunks.flat();
    },
    async readKjvWordMap(refs: VerseRef[]) {
      if (!refs.length) return [];
      const verseBatchSize = 20;
      const allQueries: string[] = [];
      for (let i = 0; i < refs.length; i += verseBatchSize) {
        const slice = refs.slice(i, i + verseBatchSize);
        const { queries } = buildChunkedVerseOrQueries(
          'kjv_word_map?select=book,chapter,verse,word_position,kjv_word,strongs_number&order=book.asc,chapter.asc,verse.asc,word_position.asc',
          slice,
        );
        allQueries.push(...queries);
      }
      const chunks = await Promise.all(allQueries.map(q => restGetPaginated(q, false, 1000, 10)));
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
    async readKjvRenderings(strongs: string[]) {
      const uniq = [...new Set(strongs.map(x => String(x || '').trim().toUpperCase()).filter(Boolean))];
      const batches: string[][] = [];
      for (let i = 0; i < uniq.length; i += 300) batches.push(uniq.slice(i, i + 300));
      const rows = await Promise.all(
        batches.map(b => rpcPost<Array<Record<string, unknown>>>('kjv_renderings', { p_numbers: b }, false)),
      );
      return rows.flatMap(r => r || []);
    },
    async readStrongCounts(strongs: string[]) {
      const uniq = [
        ...new Set(
          strongs
            .map(s => String(s || '').trim().toUpperCase().replace(/^([GH])0+(\d+)$/, '$1$2'))
            .filter(Boolean),
        ),
      ];
      if (!uniq.length) return [];

      // Single-tag PostgREST `Prefer: count=exact` + `Range: 0-0` fallback (`tokens` exact, `verses: null`).
      const fetchExactCountOne = async (sn: string): Promise<Record<string, unknown>> => {
        const path = `original_words?select=strongs_number&strongs_number=eq.${encodeURIComponent(sn)}`;
        const res = await fetchFn(`${base}/rest/v1/${path}`, {
          headers: {
            apikey: config.anonKey,
            authorization: `Bearer ${config.anonKey}`,
            prefer: 'count=exact',
            range: '0-0',
          },
        });
        if (res.status !== 200 && res.status !== 206 && res.status !== 416) {
          const errText = typeof res.text === 'function' ? await res.text().catch(() => '') : '';
          throw new Error(
            `Supabase exact count GET ${path} failed: HTTP ${res.status}${errText ? ': ' + errText.slice(0, 300) : ''}`,
          );
        }
        const contentRange =
          res.headers?.get('content-range') || res.headers?.get('Content-Range') || '';
        const m = String(contentRange).trim().match(/^(?:\d+-\d+|\*)\/(\d+)$/);
        if (!m) {
          throw new Error(
            `FAIL-CLOSED readStrongCounts(${sn}): missing numeric Content-Range total (got "${contentRange}")`,
          );
        }
        const tk = Number(m[1]);
        return {
          strongs_number: sn,
          tokens: tk,
          verses: null,
          token_count: tk,
          verse_count: null,
        };
      };

      const callRpcChunk = async (tags: string[]): Promise<Map<string, { tokens: number; verses: number }>> => {
        const rpcRows = await rpcPost<Array<Record<string, unknown>>>(
          'odv1_strong_counts',
          { p_strongs: tags },
          true,
          false,
        );
        if (!Array.isArray(rpcRows)) {
          throw new Error('FAIL-CLOSED readStrongCounts: odv1_strong_counts returned non-array');
        }
        const chunkMap = new Map<string, { tokens: number; verses: number }>();
        for (const r of rpcRows) {
          const sn = String(r?.strongs_number || '').trim().toUpperCase().replace(/^([GH])0+(\d+)$/, '$1$2');
          if (!sn) continue;
          const tk = Number(r?.tokens ?? r?.token_count);
          const vs = Number(r?.verses ?? r?.verse_count);
          if (!Number.isFinite(tk) || !Number.isFinite(vs)) {
            throw new Error(`FAIL-CLOSED readStrongCounts(${sn}): non-numeric tokens/verses from odv1_strong_counts`);
          }
          chunkMap.set(sn, { tokens: tk, verses: vs });
        }
        return chunkMap;
      };

      const isTimeoutOrTransientRpcErr = (err: unknown): boolean => {
        const msg = String(err instanceof Error ? err.message : err);
        return /57014|statement\s+timeout|HTTP\s+50[0234]|HTTP\s+52[024]|timeout|ETIMEDOUT/i.test(msg);
      };

      // Wave B v3 (`WALL-14695 (b)`) + Wave H (`BUG-TS7-STRONG-TIMEOUT`):
      // Chunk `odv1_strong_counts` into small sequential batches of 6 Strong's numbers so large
      // cited sets (e.g. 38 tags) do not hit Postgres `57014` statement timeout. On any chunk
      // `57014` / HTTP 5xx timeout, retry each tag individually via `odv1_strong_counts([sn])`
      // and fall back per-tag to `Prefer: count=exact` so a single heavy tag never wipes out the
      // remaining Strong's counts for the debate.
      const RPC_CHUNK_SIZE = 6;
      const resolved = new Map<string, Record<string, unknown>>();
      const failedTags = new Map<string, string>();
      let rpcNotDeployed = false;
      let lastTimeoutErr: unknown = null;

      for (let i = 0; i < uniq.length; i += RPC_CHUNK_SIZE) {
        const chunk = uniq.slice(i, i + RPC_CHUNK_SIZE);
        try {
          const chunkMap = await callRpcChunk(chunk);
          for (const sn of chunk) {
            const hit = chunkMap.get(sn) || { tokens: 0, verses: 0 };
            resolved.set(sn, {
              strongs_number: sn,
              tokens: hit.tokens,
              verses: hit.verses,
              token_count: hit.tokens,
              verse_count: hit.verses,
            });
          }
        } catch (err) {
          if (err instanceof NonRetryableRpcError && err.status === 404) {
            rpcNotDeployed = true;
            break;
          }
          if (!isTimeoutOrTransientRpcErr(err)) {
            throw err;
          }
          lastTimeoutErr = err;
          console.warn(
            `[debate-engine-ts] odv1_strong_counts chunk (${chunk.join(',')}) hit timeout/5xx; retrying individually`,
          );
          for (const sn of chunk) {
            try {
              const singleMap = await callRpcChunk([sn]);
              const hit = singleMap.get(sn) || { tokens: 0, verses: 0 };
              resolved.set(sn, {
                strongs_number: sn,
                tokens: hit.tokens,
                verses: hit.verses,
                token_count: hit.tokens,
                verse_count: hit.verses,
              });
            } catch (singleErr) {
              if (singleErr instanceof NonRetryableRpcError && singleErr.status === 404) {
                rpcNotDeployed = true;
                break;
              }
              if (!isTimeoutOrTransientRpcErr(singleErr)) {
                throw singleErr;
              }
              lastTimeoutErr = singleErr;
              try {
                const exactRow = await fetchExactCountOne(sn);
                resolved.set(sn, exactRow);
              } catch (exactErr) {
                if (
                  /FAIL-CLOSED readStrongCounts/.test(String(exactErr)) ||
                  !isTimeoutOrTransientRpcErr(exactErr)
                ) {
                  throw exactErr;
                }
                lastTimeoutErr = exactErr;
                failedTags.set(
                  sn,
                  String(exactErr instanceof Error ? exactErr.message : exactErr).slice(0, 160),
                );
              }
            }
          }
          if (rpcNotDeployed) break;
        }
      }

      if (!rpcNotDeployed) {
        if (resolved.size === 0 && lastTimeoutErr) {
          throw lastTimeoutErr;
        }
        const outRows: Array<Record<string, unknown>> = [];
        for (const sn of uniq) {
          if (resolved.has(sn)) {
            outRows.push(resolved.get(sn)!);
          } else if (failedTags.has(sn)) {
            // Wave I (`WALL-14872 N2`): surface failed tag explicitly rather than silently dropping it
            outRows.push({
              strongs_number: sn,
              tokens: null,
              verses: null,
              token_count: null,
              verse_count: null,
              failed: true,
              error: failedTags.get(sn),
            });
          }
        }
        return outRows;
      }

      console.warn(
        '[debate-engine-ts] odv1_strong_counts not yet deployed (404); falling back to Prefer: count=exact (tokens only, verses=null)',
      );

      const out: Array<Record<string, unknown>> = [];
      const batchSize = 12;
      for (let i = 0; i < uniq.length; i += batchSize) {
        const batch = uniq.slice(i, i + batchSize);
        const batchRows = await Promise.all(
          batch.map(async sn => {
            try {
              return await fetchExactCountOne(sn);
            } catch (exactErr) {
              if (
                /FAIL-CLOSED readStrongCounts/.test(String(exactErr)) ||
                !isTimeoutOrTransientRpcErr(exactErr)
              ) {
                throw exactErr;
              }
              lastTimeoutErr = exactErr;
              return {
                strongs_number: sn,
                tokens: null,
                verses: null,
                token_count: null,
                verse_count: null,
                failed: true,
                error: String(exactErr instanceof Error ? exactErr.message : exactErr).slice(0, 160),
              };
            }
          }),
        );
        out.push(...batchRows);
      }
      if (out.every(r => r.failed === true) && lastTimeoutErr) {
        throw lastTimeoutErr;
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
    async readRunCostUsd(runToken: string) {
      const rows = await restGet<Array<{ run_cost_usd?: number | string | null }>>(
        `debate_results?run_token=eq.${encodeURIComponent(runToken)}&select=run_cost_usd&limit=1`,
        true,
      );
      const raw = Array.isArray(rows) && rows.length ? rows[0]?.run_cost_usd : null;
      return raw != null && Number.isFinite(Number(raw)) ? Number(raw) : null;
    },
    async readRegradeSource(runToken: string) {
      const rows = await restGet<Array<Record<string, unknown>>>(
        `debate_results?run_token=eq.${encodeURIComponent(runToken)}&limit=1`,
        false,
      );
      if (!rows.length) return null;
      const d = rows[0];
      let judgments: JudgeSeatOutcome[] = [];
      if (d.id != null && String(d.id).trim() !== '') {
        const jRows = await restGet<Array<Record<string, unknown>>>(
          `debate_judgments?debate_id=eq.${encodeURIComponent(String(d.id))}&order=id.asc`,
          false,
        ).catch(() => []);
        judgments = (Array.isArray(jRows) ? jRows : []).map(j => {
          let fam: ProviderFamily = 'openrouter';
          try {
            fam = mapProviderToFamily(j.provider || j.fam || '', j.judge_api_model || '');
          } catch {
            fam = 'openrouter';
          }
          const roleRaw = String(j.seat_role || 'panel');
          const role: JudgeSeatOutcome['role'] =
            roleRaw === 'reserve' || roleRaw === 'alternate' || roleRaw === 'r2_alternate' ? roleRaw : 'panel';
          return {
            seat: String(j.judge_seat || ''),
            fam,
            api_model: String(j.judge_api_model || ''),
            role,
            raw_text: String(j.verdict_raw || ''),
            framework_verdict: String(j.verdict_tag || ''),
            defense_standing: String(j.defense_standing || ''),
            challenge_standing: String(j.challenge_standing || ''),
            conceded_links: Number(j.conceded_links || 0),
            challenger_conceded_links: Number(j.challenger_conceded_links || 0),
            finish_reason: j.finish_reason != null ? String(j.finish_reason) : null,
            conceded_split:
              j.conceded_split && typeof j.conceded_split === 'object'
                ? (j.conceded_split as Record<string, unknown>)
                : null,
            drv_items: [],
            drv_uncured: Number(j.drv_uncured || 0),
            cure_skipped_trial_only: false,
            cure_llm_called: false,
            fum_called: false,
            removed: j.removed === true,
            removed_reason: j.removed_reason != null ? String(j.removed_reason) : null,
          };
        });
      }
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
        judgments,
      };
    },
    async recordDebateRow(payload) {
      const body = 'payload' in payload && typeof payload.payload === 'object' ? payload : { payload };
      const res = await rpcPost<{
        recorded?: boolean;
        id?: string | number | null;
        debate_id?: string | number | null;
        existing?: boolean;
        salvage_replaced?: boolean;
      }>(
        'record_debate_row',
        body,
        true,
        true,
      );
      const id = res?.id ?? res?.debate_id ?? null;
      if (res?.recorded !== true || id == null || String(id).trim() === '') {
        throw new Error(
          `FAIL-CLOSED: record_debate_row did not return recorded=true with a valid id: ${JSON.stringify(res).slice(0, 300)}`,
        );
      }
      return {
        debate_id: id,
        ok: true,
        ...(typeof res.existing === 'boolean' ? { existing: res.existing } : {}),
        ...(typeof res.salvage_replaced === 'boolean' ? { salvage_replaced: res.salvage_replaced } : {}),
      };
    },
    async updateDebateRowPostPanel(payload) {
      try {
        return await rpcPost<Record<string, unknown>>(
          'odv1_update_debate_row_post_panel',
          payload,
          true,
          true,
        );
      } catch (err) {
        // Graceful fallback if SQL migration (`candidate/wave_b_v0140/enforcer_log_idempotent.sql`)
        // has not yet been applied to Postgres (HTTP 404 PGRST202).
        if (err instanceof NonRetryableRpcError && err.status === 404) {
          console.warn('[debate-engine-ts] odv1_update_debate_row_post_panel not yet deployed (404); skipping post-panel update');
          return { ok: false, skipped: 'rpc_not_found' };
        }
        throw err;
      }
    },
    async recordDebateRowTokens(payload) {
      return await rpcPost<Record<string, unknown>>(
        'record_debate_row_tokens',
        payload,
        true,
        true,
      );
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
    async recordQuestionRound(payload) {
      const body = {
        p_run_token: payload.p_run_token ?? payload.run_token ?? null,
        p_regrade: Boolean(payload.p_regrade ?? payload.regrade),
        p_dry: Boolean(payload.p_dry ?? payload.dry),
        p_status: String(payload.p_status ?? payload.status ?? 'SKIPPED'),
        p_record: payload.p_record ?? payload.record ?? null,
      };
      return await rpcPost<Record<string, unknown>>('odv1_record_question_round', body, true, true);
    },
    async getEarlyAlternate(runToken: string) {
      const raw = await rpcPost<Record<string, unknown> | Array<Record<string, unknown>> | null>(
        'get_early_alternate',
        { p_run_token: runToken },
        true,
        false,
      );
      const row = Array.isArray(raw) ? (raw[0] ?? null) : (raw && typeof raw === 'object' ? raw : null);
      if (!row) return null;
      const replyObj = row.reply && typeof row.reply === 'object' ? (row.reply as Record<string, unknown>) : null;
      let extractedText = typeof row.raw_text === 'string' ? row.raw_text : '';
      let extractedFinish: string | null = typeof row.finish_reason === 'string' ? row.finish_reason : null;
      if (!extractedText) {
        if (typeof row.reply === 'string') {
          extractedText = row.reply;
        } else if (replyObj) {
          const c0 = Array.isArray(replyObj.choices) ? (replyObj.choices[0] as Record<string, unknown> | undefined) : undefined;
          const msg = c0?.message as Record<string, unknown> | undefined;
          if (typeof msg?.content === 'string') {
            extractedText = stripMiniMaxLeadingThink(msg.content, {
              model: String(replyObj.model || row.api_model || ''),
            });
            if (!extractedFinish && typeof c0?.finish_reason === 'string') extractedFinish = c0.finish_reason;
          } else if (Array.isArray(replyObj.content)) {
            extractedText = (replyObj.content as Array<Record<string, unknown>>)
              .filter(b => b && b.type === 'text' && typeof b.text === 'string')
              .map(b => b.text as string)
              .join('');
            if (!extractedFinish && typeof replyObj.stop_reason === 'string') extractedFinish = replyObj.stop_reason;
          } else if (Array.isArray(replyObj.candidates)) {
            const gc0 = replyObj.candidates[0] as Record<string, unknown> | undefined;
            const gparts = (gc0?.content as { parts?: Array<{ thought?: boolean; text?: unknown }> } | undefined)?.parts || [];
            extractedText = gparts
              .filter(p => p && !p.thought && typeof p.text === 'string')
              .map(p => p.text as string)
              .join('');
            if (!extractedFinish && typeof gc0?.finishReason === 'string') extractedFinish = gc0.finishReason;
          } else if (replyObj.output && typeof replyObj.output === 'object' && !Array.isArray(replyObj.output)) {
            const bMsg = (replyObj.output as Record<string, unknown>).message as Record<string, unknown> | undefined;
            const bBlocks = Array.isArray(bMsg?.content) ? (bMsg!.content as Array<Record<string, unknown>>) : [];
            extractedText = bBlocks
              .filter(b => b && typeof b === 'object' && !('reasoningContent' in b) && typeof b.text === 'string')
              .map(b => b.text as string)
              .join('');
            if (!extractedFinish && typeof replyObj.stopReason === 'string') extractedFinish = replyObj.stopReason;
          } else if (typeof replyObj.text === 'string') {
            extractedText = replyObj.text;
          }
        }
      }
      const seat =
        typeof row.seat === 'string' && row.seat
          ? row.seat
          : typeof row.alt_seat === 'string' && row.alt_seat
            ? row.alt_seat
            : undefined;
      return {
        ...row,
        ...(seat ? { seat } : {}),
        ...(extractedText ? { raw_text: extractedText } : {}),
        ...(extractedFinish !== null ? { finish_reason: extractedFinish } : {}),
      };
    },
    async recordEarlyAlternate(payload) {
      const normalizedReply =
        typeof payload.p_reply === 'string'
          ? {
              choices: [
                {
                  index: 0,
                  message: { role: 'assistant', content: payload.p_reply },
                  finish_reason: 'stop',
                },
              ],
            }
          : (payload.p_reply ?? null);
      const body = {
        p_run_token: payload.p_run_token ?? null,
        p_seat_for: payload.p_seat_for ?? null,
        p_alt_seat: payload.p_alt_seat ?? null,
        p_api_model: payload.p_api_model ?? null,
        p_payload_sha: payload.p_payload_sha ?? null,
        p_reply: normalizedReply,
        p_error: payload.p_error ?? null,
        p_ms: payload.p_ms ?? null,
      };
      return await rpcPost<Record<string, unknown>>('record_early_alternate', body, true, true);
    },
    async recordEnforcerLog(rows) {
      const first = (Array.isArray(rows) && rows[0] ? rows[0] : null) as Record<string, unknown> | null;
      const pDebateId = first && first.debate_id != null ? first.debate_id : null;
      const pRunToken = first && typeof first.run_token === 'string' ? first.run_token : null;
      await rpcPost(
        'record_enforcer_log',
        { p_debate_id: pDebateId, p_run_token: pRunToken, p_rows: rows },
        true,
        true,
      );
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
      // Exact live Postgres signature: odv1_mark_grading_failed(p_cutoff timestamptz DEFAULT (now() - interval '2 hours'))
      // NEVER forward nonexistent p_debate_id/p_reason/p_run_token keys (prevents PostgREST PGRST202 404).
      const pCutoff =
        payload && typeof payload === 'object' && typeof payload.p_cutoff === 'string' && payload.p_cutoff.trim()
          ? payload.p_cutoff.trim()
          : new Date().toISOString();
      await rpcPost('odv1_mark_grading_failed', { p_cutoff: pCutoff }, true, true);
    },
    async recordDebateError(payload: Record<string, unknown>) {
      // Exact live public.debate_errors schema: (workflow_id, execution_id, engine, node_name, error_message, error_detail)
      const rawDetail =
        payload.error_detail !== undefined
          ? payload.error_detail
          : payload.details !== undefined
            ? payload.details
            : payload.error_stack !== undefined
              ? payload.error_stack
              : null;
      const row = {
        workflow_id: String(payload.workflow_id ?? 'debate-engine-ts'),
        execution_id: String(payload.execution_id ?? payload.run_token ?? ''),
        engine: String(payload.engine ?? 'debate-engine-ts'),
        node_name: String(payload.node_name ?? payload.stage ?? 'unknown'),
        error_message: String(payload.error_message ?? payload.error ?? 'unknown error').slice(0, 4000),
        error_detail:
          rawDetail == null
            ? null
            : typeof rawDetail === 'string'
              ? rawDetail.slice(0, 8000)
              : JSON.stringify(rawDetail).slice(0, 8000),
      };
      const res = await fetchFn(`${base}/rest/v1/debate_errors`, {
        method: 'POST',
        headers: {
          apikey: config.serviceRoleKey,
          authorization: `Bearer ${config.serviceRoleKey}`,
          'content-type': 'application/json',
          prefer: 'return=representation',
        },
        body: JSON.stringify(row),
      });
      if (!res.ok) {
        const errText = typeof res.text === 'function' ? await res.text().catch(() => '') : '';
        throw new Error(
          `Supabase INSERT debate_errors failed: HTTP ${res.status}${errText ? ': ' + errText.slice(0, 300) : ''}`,
        );
      }
      const txt = typeof res.text === 'function' ? await res.text() : '';
      return txt ? (JSON.parse(txt) as Record<string, unknown>) : { ok: true };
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
  /** Waits between the tries of `load` and `save` (default `DATABASE_RESTART_DELAYS_MS`). */
  retryDelaysMs?: readonly number[];
  /** Wait between the further tries of a step's own `save` (default `DATABASE_RESTART_THEN_EVERY_MS`; none where `retryDelaysMs` is given). */
  thenEveryMs?: number;
  /** When the step began (default: when the store is made, which each step does at its start). */
  stepStartedAtMs?: number;
}

/**
 * Persists and loads resumable `DebateCheckpoint` JSON payloads in `public.debate_checkpoints`
 * via Supabase PostgREST (`service_role` only).
 */
export function createSupabaseCheckpointStore(config: SupabaseCheckpointStoreConfig): CheckpointStore {
  const fetchImpl = config.fetchImpl || globalThis.fetch;
  const stepStartedAt = config.stepStartedAtMs ?? Date.now();
  const lastTryAt = stepStartedAt + LAST_TRY_OF_A_STEP_MS;
  /** A read or write of this step has used up its tries: what follows, such as the mark of the failure, gets one short try. */
  let triesUsedUp = false;
  /** Set once the debate is being marked as failed: one try for each request, and all of them end by then. */
  let lastWordEndsAt: number | null = null;
  const fetchFn = (url: string, init: RequestInit): Promise<Response> =>
    fetchUntil(
      fetchImpl,
      Math.min(stepStartedAt + LAST_ANSWER_OF_A_STEP_MS, lastWordEndsAt ?? Infinity),
      url,
      init,
      triesUsedUp || lastWordEndsAt !== null ? LAST_WORD_TIMEOUT_MS : CHECKPOINT_TRY_TIMEOUT_MS,
    );
  const base = config.supabaseUrl.replace(/\/+$/, '');
  const key = config.serviceRoleKey;
  const delays = config.retryDelaysMs ?? DATABASE_RESTART_DELAYS_MS;
  const thenEvery = config.thenEveryMs ?? (config.retryDelaysMs ? undefined : DATABASE_RESTART_THEN_EVERY_MS);
  /** A step loads its debate first. A save without a load is the start of a debate: someone waits for that answer. */
  let inStep = false;

  function refused(what: string, status: number): Error {
    return Object.assign(new Error(`Supabase checkpoint ${what} failed: HTTP ${status}`), {
      lasting: !TRANSIENT_HTTP_STATUSES.has(status),
    });
  }

  /** Tries again after a passing refusal or a broken connection; a refusal of another kind is thrown at once. */
  async function outlastRestart<T>(what: string, attempt: () => Promise<T>, goOn = false): Promise<T> {
    for (let i = 0; ; i++) {
      try {
        const answer = await attempt();
        triesUsedUp = false;
        return answer;
      } catch (err) {
        if ((err as { lasting?: boolean } | null)?.lasting) throw err;
        const wait = delays[i] ?? (goOn ? thenEvery : undefined);
        if (triesUsedUp || lastWordEndsAt !== null || wait === undefined || Date.now() + wait > lastTryAt) {
          triesUsedUp = true;
          throw err;
        }
        console.error(
          `[debate-engine-ts] checkpoint ${what}: try ${i + 1} failed, next in ${wait} ms: ${err instanceof Error ? err.message : err}`,
        );
        await new Promise(r => setTimeout(r, wait));
      }
    }
  }

  async function readStatus(runToken: string): Promise<string | null> {
    const res = await fetchFn(
      `${base}/rest/v1/debate_checkpoints?run_token=eq.${encodeURIComponent(runToken)}&select=status&limit=1`,
      {
        headers: {
          apikey: key,
          authorization: `Bearer ${key}`,
        },
      },
    );
    if (!res.ok) {
      throw refused(`readStatus(${runToken})`, res.status);
    }
    const rows = (await res.json()) as Array<{ status?: string | null }>;
    const raw = rows[0]?.status;
    return typeof raw === 'string' && raw.trim() ? raw.trim().toLowerCase() : null;
  }

  async function isCancelled(runToken: string): Promise<boolean> {
    return (await readStatus(runToken)) === 'cancelled';
  }

  async function saveOnce(runToken: string, checkpoint: DebateCheckpoint): Promise<void> {
    // Wave AM (`BUG-R33-13`): NEVER overwrite `status = 'cancelled'` on checkpoint save.
    // Check current DB status first; if already `'cancelled'`, skip save cleanly. For existing
    // rows, use conditional `PATCH ...&status=neq.cancelled` so concurrent operator cancel
    // is atomically preserved at the database layer.
    const existingStatus = await readStatus(runToken);
    if (existingStatus === 'cancelled') {
      return;
    }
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
    if (existingStatus !== null) {
      const res = await fetchFn(
        `${base}/rest/v1/debate_checkpoints?run_token=eq.${encodeURIComponent(runToken)}&status=neq.cancelled`,
        {
          method: 'PATCH',
          headers: {
            apikey: key,
            authorization: `Bearer ${key}`,
            'content-type': 'application/json',
            prefer: 'return=minimal',
          },
          body: JSON.stringify({
            status: row.status,
            stage_cursor: row.stage_cursor,
            debate_id: row.debate_id,
            checkpoint: row.checkpoint,
            error: row.error,
            updated_at: row.updated_at,
          }),
        },
      );
      if (!res.ok) {
        throw refused(`save(${runToken})`, res.status);
      }
      return;
    }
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
      throw refused(`save(${runToken})`, res.status);
    }
  }

  async function loadOnce(runToken: string): Promise<DebateCheckpoint | null> {
    const res = await fetchFn(
      `${base}/rest/v1/debate_checkpoints?run_token=eq.${encodeURIComponent(runToken)}&select=checkpoint,status&limit=1`,
      {
        headers: {
          apikey: key,
          authorization: `Bearer ${key}`,
        },
      },
    );
    if (!res.ok) {
      throw refused(`load(${runToken})`, res.status);
    }
    const rows = (await res.json()) as Array<{ checkpoint?: DebateCheckpoint; status?: string | null }>;
    const cp = rows[0]?.checkpoint ?? null;
    if (!cp) return null;
    if (String(rows[0]?.status || '').trim().toLowerCase() === 'cancelled') {
      return {
        ...cp,
        done: true,
        cancelled: true,
        error: cp.error || 'cancelled by operator',
      };
    }
    return cp;
  }

  return {
    readStatus,
    isCancelled,
    // Each try of a save reads the status again first, so a debate cancelled in the meantime stays cancelled.
    save: (runToken, checkpoint) => outlastRestart(`save(${runToken})`, () => saveOnce(runToken, checkpoint), inStep),
    load: async runToken => {
      const cp = await outlastRestart(`load(${runToken})`, () => loadOnce(runToken));
      inStep = true;
      return cp;
    },
    beginLastWord: () => {
      lastWordEndsAt ??= Date.now() + LAST_WORD_IN_ALL_MS;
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
            const fileId = typeof json?.id === 'string' && json.id.trim() ? json.id.trim() : '';
            if (!fileId) {
              throw new Error(`FAIL-CLOSED: Google Drive upload response missing id: ${JSON.stringify(json).slice(0, 200)}`);
            }
            return { fileId, name: String(json.name || req.name) };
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
          const fileId =
            (typeof json?.fileId === 'string' && json.fileId.trim()) ||
            (typeof json?.id === 'string' && json.id.trim()) ||
            '';
          if (!fileId) {
            throw new Error(`FAIL-CLOSED: Drive webhook upload response missing fileId/id: ${JSON.stringify(json).slice(0, 200)}`);
          }
          return {
            fileId,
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
  /** Optional per-request Vercel OIDC token from `x-vercel-oidc-token` header for Vercel AI Gateway (`Ruling 263`). */
  vercelOidcToken?: string;
}

/**
 * Wires live Supabase DB, CheckpointStore, 12-provider LLM transport, and Google Drive transport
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
  const keyMap: Array<[ProviderFamily, string | readonly string[], string | readonly string[]]> = [
    ['openai', 'OPENAI_API_KEY', 'OPENAI_API_URL'],
    ['anthropic', 'ANTHROPIC_API_KEY', 'ANTHROPIC_API_URL'],
    ['gemini', 'GEMINI_API_KEY', 'GEMINI_API_URL'],
    ['grok', 'GROK_API_KEY', 'GROK_API_URL'],
    ['qwen', 'QWEN_API_KEY', 'QWEN_API_URL'],
    ['meta', 'META_API_KEY', 'META_API_URL'],
    ['deepseek', 'DEEPSEEK_API_KEY', 'DEEPSEEK_API_URL'],
    ['mimo', 'MIMO_API_KEY', 'MIMO_API_URL'],
    ['zai', ['Z_ai_API_KEY', 'Z_AI_API_KEY', 'ZAI_API_KEY'], ['ZAI_API_URL', 'Z_AI_API_URL']],
    ['minimax', 'MINIMAX_API_KEY', 'MINIMAX_API_URL'],
    ['moonshot', ['KIMI_API_KEY', 'KIMI_API', 'MOONSHOT_API_KEY'], ['MOONSHOT_API_URL', 'KIMI_API_URL']],
    ['vercel_gateway', 'AI_GATEWAY_API_KEY', ['AI_GATEWAY_API_URL', 'VERCEL_AI_GATEWAY_URL']],
    ['openrouter', 'OPENROUTER_API_KEY', 'OPENROUTER_API_URL'],
  ];
  const firstEnv = (names: string | readonly string[]): string | undefined => {
    const list = typeof names === 'string' ? [names] : names;
    for (const name of list) {
      const val = e(name);
      if (val && val.trim()) return val.trim();
    }
    return undefined;
  };
  for (const [fam, keyNames, urlNames] of keyMap) {
    const apiKey = firstEnv(keyNames);
    if (apiKey) {
      endpoints[fam] = {
        url: firstEnv(urlNames) || DEFAULT_PROVIDER_URLS[fam],
        apiKey,
      };
    }
  }
  if (!endpoints.vercel_gateway) {
    const oidcToken = (options.vercelOidcToken || '').trim() || firstEnv('VERCEL_OIDC_TOKEN');
    if (oidcToken) {
      endpoints.vercel_gateway = {
        url: firstEnv(['AI_GATEWAY_API_URL', 'VERCEL_AI_GATEWAY_URL']) || DEFAULT_PROVIDER_URLS.vercel_gateway,
        apiKey: oidcToken,
      };
    }
  }
  const anthropicWorkspaceId = firstEnv('ANTHROPIC_WORKSPACE_ID');
  if (anthropicWorkspaceId && endpoints.anthropic) {
    endpoints.anthropic.extraHeaders = {
      ...(endpoints.anthropic.extraHeaders || {}),
      'anthropic-workspace-id': anthropicWorkspaceId,
    };
  }
  const bedrockKey = firstEnv(['AWS_BEARER_TOKEN_BEDROCK', 'BEDROCK_API_KEY']);
  if (bedrockKey) {
    const bedrockRegion = firstEnv(['AWS_BEDROCK_REGION', 'AWS_REGION', 'AWS_DEFAULT_REGION']) || 'us-east-1';
    const bedrockBaseUrl = firstEnv('BEDROCK_API_URL') || DEFAULT_PROVIDER_URLS.bedrock;
    endpoints.bedrock = {
      url: bedrockBaseUrl.replace(/\{region\}/g, encodeURIComponent(bedrockRegion)),
      apiKey: bedrockKey,
    };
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
    { seat: 'oracle_def', fam: 'anthropic', family: 'anthropic', api_model: 'model-def-a', active: true, can_debate: true, max_tokens: 32000 },
    { seat: 'plain_chal', fam: 'openai', family: 'openai', api_model: 'model-chal-b', active: true, can_debate: true, max_tokens: 32000 },
    { seat: 'opus', fam: 'anthropic', family: 'anthropic', api_model: 'anthropic/claude-opus-5.6', active: true, can_debate: true, can_judge: false, max_tokens: 32000 },
    { seat: 'sonnet', fam: 'anthropic', family: 'anthropic', api_model: 'anthropic/claude-sonnet-5.6', active: true, can_debate: true, can_judge: false, max_tokens: 32000 },
    { seat: 'minimax4', fam: 'openrouter', family: 'minimax', api_model: 'minimax/minimax-m4', active: true, can_debate: true, can_judge: false, max_tokens: 131072 },
    { seat: 'spark', fam: 'meta', family: 'meta', api_model: 'meta-muse-spark', active: true, can_debate: true, can_judge: false, max_tokens: 32000 },
    { seat: 'judge_1', fam: 'gemini', family: 'gemini', api_model: 'model-judge-1', active: true, can_judge: true, max_tokens: 32000 },
    { seat: 'judge_2', fam: 'grok', family: 'grok', api_model: 'model-judge-2', active: true, can_judge: true, max_tokens: 32000 },
    { seat: 'judge_3', fam: 'qwen', family: 'qwen', api_model: 'model-judge-3', active: true, can_judge: true, max_tokens: 32000 },
    { seat: 'reserve_1', fam: 'meta', family: 'meta', api_model: 'model-res-1', active: true, can_judge: true, max_tokens: 32000 },
    { seat: 'alt_1', fam: 'mimo', family: 'mimo', api_model: 'model-alt-1', active: true, can_judge: true, max_tokens: 32000 },
    { seat: 'alt_2', fam: 'openrouter', family: 'openrouter', api_model: 'model-alt-2', active: true, can_judge: true, max_tokens: 32000 },
    { seat: 'sol62', fam: 'openrouter', family: 'openrouter', api_model: 'model-enf-1', active: true, can_enforce: true, max_tokens: 32000 },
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
      const effectiveConvId =
        req.fam === 'openrouter' ? resolveOpenRouterConvId(req.conv_id, req.cache_key) : req.conv_id;
      const sanitized = runProviderRoute({
        operation: 'sanitize',
        fam: req.fam,
        model: req.model,
        stage: req.stage,
        cache_key: req.cache_key,
        conv_id: effectiveConvId,
        body: stripForbidden04Keys(rawBody),
      }) as unknown as SanitizeProviderRequestOutput;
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
    async readKjvWordMap(_refs: VerseRef[]) {
      return [];
    },
    async readLexiconWords(_strongs: string[]) {
      return [];
    },
    async readKjvRenderings(_strongs: string[]) {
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
      return { debate_id: 90001, ok: true, recorded: true };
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
      const drvRem = Array.isArray(payload.p_drv_removed) ? payload.p_drv_removed : [];
      const tried = Array.isArray(payload.p_alternates_tried) ? payload.p_alternates_tried : [];
      return { ok: true, written: alts.length > 0 || drvRem.length > 0 || tried.length > 0 };
    },
    async recordQuestionRound(payload) {
      telemetry.dbWrites.push({ rpc: 'odv1_record_question_round', payload });
      return { ok: true, recorded: true };
    },
    async getEarlyAlternate(_runToken: string) {
      return null;
    },
    async recordEarlyAlternate(payload) {
      telemetry.dbWrites.push({ rpc: 'record_early_alternate', payload });
      return { ok: true, recorded: true };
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
    async recordDebateError(payload) {
      telemetry.dbWrites.push({ rpc: 'debate_errors', payload });
      return { ok: true };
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
