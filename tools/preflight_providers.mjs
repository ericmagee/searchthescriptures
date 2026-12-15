#!/usr/bin/env node
/**
 * Lightweight, Non-Destructive Provider Pre-Flight Check (`tools/preflight_providers.mjs`).
 *
 * Standalone Node ESM (zero npm deps, zero imports from engine runtime files,
 * native `fetch` + `AbortSignal.timeout`).
 *
 * Security & Hygiene Invariants:
 *   - Reads API keys ONLY from `process.env` (never commits or stores secrets).
 *   - NEVER prints key values, key prefixes, or authorization headers.
 *   - Redacts any secret-shaped tokens (`sk-*`, `Bearer *`, `x-api-key`, `AIza*`, etc.)
 *     and any loaded env key value before emitting 160-char error summaries.
 *   - Enforces `engine_manual 04.0 NO REASONING FIELD` (`0` reasoning/thinking/effort params
 *     in `--canary` payloads).
 *   - Skips retired/inactive providers (`openrouter`, `mimo`) by default
 *     (`Drift Entry 24`; `deepseek` active as panel judge per `#3459`) unless `--include-inactive` is explicitly passed.
 *
 * Usage:
 *   node tools/preflight_providers.mjs [--providers list|none] [--seats list]
 *     [--include-inactive] [--canary] [--health-url URL] [--timeout-ms N] [--json] [--help]
 *
 * Exit Codes:
 *   0 = zero hard failures across all selected providers (OK / UNVERIFIED_* only)
 *   1 = one or more hard failures (MISSING_KEY, AUTH_FAIL, BILLING_EXHAUSTED,
 *       MODEL_NOT_FOUND, OVERLOADED_5XX, TIMEOUT, NETWORK_ERR, HEALTH_FAIL)
 *   2 = CLI argument error
 */

import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const ACTIVE_PROVIDERS = [
  'openai',
  'anthropic',
  'gemini',
  'grok',
  'qwen',
  'meta',
  'zai',
  'minimax',
  'bedrock',
  'deepseek',
];

export const INACTIVE_PROVIDERS = ['openrouter', 'mimo'];

export const SEAT_TO_PROVIDER = Object.freeze({
  sol: { provider: 'openai', model: 'gpt-6.1-sol' },
  sol62: { provider: 'openai', model: 'gpt-6.2-sol' },
  chatgpt: { provider: 'openai', model: 'gpt-6.1-terra' },
  opus: { provider: 'anthropic', model: 'claude-opus-5-5' },
  sonnet: { provider: 'anthropic', model: 'claude-sonnet-5-5' },
  neon: { provider: 'gemini', model: 'gemini-4-neon' },
  argon: { provider: 'gemini', model: 'gemini-4-argon' },
  grok: { provider: 'grok', model: 'grok-4.7' },
  qwen4max: { provider: 'qwen', model: 'qwen4-max' },
  spark: { provider: 'meta', model: 'muse-spark-1.3' },
  glm: { provider: 'zai', model: 'glm-5.3' },
  glm54: { provider: 'zai', model: 'glm-5.4' },
  minimax4: { provider: 'minimax', model: 'MiniMax-M4' },
  ergo: { provider: 'bedrock', model: 'global.amazon.ergo-1.0' },
  deepseek: { provider: 'deepseek', model: 'deepseek-flash' },
});

export const PROVIDER_SPECS = Object.freeze({
  openai: {
    active: true,
    keyEnvs: ['OPENAI_API_KEY'],
    urlEnvs: ['OPENAI_API_URL'],
    defaultModel: 'gpt-6.1-sol',
    modelsUrl: 'https://api.openai.com/v1/models',
    canaryUrl: 'https://api.openai.com/v1/chat/completions',
    allowUnverifiedGet: false,
    verifyModelListId: true,
  },
  anthropic: {
    active: true,
    keyEnvs: ['ANTHROPIC_API_KEY'],
    urlEnvs: ['ANTHROPIC_API_URL'],
    defaultModel: 'claude-sonnet-5-5',
    modelsUrl: 'https://api.anthropic.com/v1/models?limit=100',
    canaryUrl: 'https://api.anthropic.com/v1/messages',
    allowUnverifiedGet: false,
    verifyModelListId: true,
  },
  gemini: {
    active: true,
    keyEnvs: ['GEMINI_API_KEY'],
    urlEnvs: ['GEMINI_API_URL'],
    defaultModel: 'gemini-4-neon',
    modelsUrl: 'https://generativelanguage.googleapis.com/v1beta/models/{model}',
    canaryUrl: 'https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent',
    allowUnverifiedGet: false,
    verifyModelListId: false,
  },
  grok: {
    active: true,
    keyEnvs: ['GROK_API_KEY'],
    urlEnvs: ['GROK_API_URL'],
    defaultModel: 'grok-4.7',
    modelsUrl: 'https://api.x.ai/v1/models',
    canaryUrl: 'https://api.x.ai/v1/chat/completions',
    allowUnverifiedGet: false,
    verifyModelListId: true,
  },
  qwen: {
    active: true,
    keyEnvs: ['QWEN_API_KEY'],
    urlEnvs: ['QWEN_API_URL'],
    defaultModel: 'qwen4-max',
    modelsUrl: 'https://token-plan.ap-southeast-1.maas.aliyuncs.com/compatible-mode/v1/models',
    canaryUrl: 'https://token-plan.ap-southeast-1.maas.aliyuncs.com/compatible-mode/v1/chat/completions',
    allowUnverifiedGet: true,
    verifyModelListId: false,
  },
  meta: {
    active: true,
    keyEnvs: ['META_API_KEY'],
    urlEnvs: ['META_API_URL'],
    defaultModel: 'muse-spark-1.3',
    modelsUrl: 'https://api.meta.ai/v1/models',
    canaryUrl: 'https://api.meta.ai/v1/chat/completions',
    allowUnverifiedGet: true,
    verifyModelListId: false,
  },
  zai: {
    active: true,
    keyEnvs: ['Z_ai_API_KEY', 'Z_AI_API_KEY', 'ZAI_API_KEY'],
    urlEnvs: ['ZAI_API_URL', 'Z_AI_API_URL'],
    defaultModel: 'glm-5.4',
    modelsUrl: 'https://api.z.ai/api/paas/v4/models',
    canaryUrl: 'https://api.z.ai/api/paas/v4/chat/completions',
    allowUnverifiedGet: true,
    verifyModelListId: false,
    readonlyNote: 'GET /models does not catch Z.AI billing 429 code 1113 (use --canary to test balance)',
  },
  minimax: {
    active: true,
    keyEnvs: ['MINIMAX_API_KEY'],
    urlEnvs: ['MINIMAX_API_URL'],
    defaultModel: 'MiniMax-M4',
    modelsUrl: 'https://api.minimax.io/v1/models',
    canaryUrl: 'https://api.minimax.io/v1/chat/completions',
    allowUnverifiedGet: true,
    verifyModelListId: false,
  },
  bedrock: {
    active: true,
    keyEnvs: ['AWS_BEARER_TOKEN_BEDROCK', 'BEDROCK_API_KEY'],
    urlEnvs: ['BEDROCK_API_URL'],
    defaultModel: 'global.amazon.ergo-1.0',
    modelsUrl: 'https://bedrock.{region}.amazonaws.com/foundation-models',
    canaryUrl: 'https://bedrock-runtime.{region}.amazonaws.com/model/{model}/converse',
    allowUnverifiedGet: false,
    verifyModelListId: false,
  },
  openrouter: {
    active: false,
    keyEnvs: ['OPENROUTER_API_KEY'],
    urlEnvs: ['OPENROUTER_API_URL'],
    defaultModel: 'openai/gpt-4o-mini',
    modelsUrl: 'https://openrouter.ai/api/v1/models',
    canaryUrl: 'https://openrouter.ai/api/v1/chat/completions',
    allowUnverifiedGet: false,
  },
  deepseek: {
    active: true,
    keyEnvs: ['DEEPSEEK_API_KEY'],
    urlEnvs: ['DEEPSEEK_API_URL'],
    defaultModel: 'deepseek-flash',
    modelsUrl: 'https://api.deepseek.com/v1/models',
    canaryUrl: 'https://api.deepseek.com/v1/chat/completions',
    allowUnverifiedGet: false,
  },
  mimo: {
    active: false,
    keyEnvs: ['MIMO_API_KEY'],
    urlEnvs: ['MIMO_API_URL'],
    defaultModel: 'mimo-v2',
    modelsUrl: 'https://api.xiaomimimo.com/v1/models',
    canaryUrl: 'https://api.xiaomimimo.com/v1/chat/completions',
    allowUnverifiedGet: true,
  },
});

export const NON_FATAL_STATUSES = new Set([
  'OK',
  'UNVERIFIED_GET',
  'UNVERIFIED_SCOPED_KEY',
]);

export function printHelp() {
  console.log([
    'Usage:',
    '  node tools/preflight_providers.mjs [options]',
    '',
    'Options:',
    '  --providers <csv|none>  Provider families to check (default: all 10 active providers).',
    '                          Active: openai,anthropic,gemini,grok,qwen,meta,zai,minimax,bedrock,deepseek',
    '                          Use "none" to skip provider probes (e.g., with --health-url).',
    '  --seats <csv>           Roster seat names (sol,sol62,chatgpt,opus,sonnet,neon,grok,',
    '                          qwen4max,spark,glm,glm54,minimax4,ergo,deepseek) mapped to providers.',
    '  --include-inactive      Allow retired providers (openrouter,mimo).',
    '  --canary                Opt-in Tier 2 minimal 16-token inference probe (OFF by default;',
    '                          catches billing 429 code 1113 / 402 / runtime Bedrock auth;',
    '                          0 reasoning/thinking fields per 04.0 NO REASONING FIELD).',
    '  --health-url <url>      Optional GET health probe (e.g. https://truth-app-dashboard.vercel.app/api/debate/health).',
    '  --timeout-ms <ms>       Per-request timeout in ms (default: 10000 readonly, 15000 canary).',
    '  --json                  Emit machine-readable JSON output.',
    '  --help, -h              Show this help text.',
  ].join('\n'));
}

export function redactSecretText(rawText, secretValues = [], maxLen = 160) {
  let out = String(rawText ?? '')
    .replace(/\r/g, ' ')
    .replace(/\n/g, ' ')
    .replace(/\u2014/g, '--')
    .replace(/\u2013/g, '-');

  for (const secret of secretValues) {
    if (typeof secret === 'string' && secret.trim().length >= 4) {
      out = out.split(secret.trim()).join('[REDACTED]');
    }
  }

  out = out
    .replace(/\bBearer\s+[A-Za-z0-9._~+/=-]{6,}\b/gi, 'Bearer [REDACTED]')
    .replace(/\b(?:x-api-key|x-goog-api-key|authorization)\s*[:=]\s*[^\s,;'"}\]]+/gi, m => {
      const idx = m.search(/[:=]/);
      return `${m.slice(0, idx + 1)}[REDACTED]`;
    })
    .replace(/\bsk-[A-Za-z0-9_-]{8,}\b/g, '[REDACTED_KEY]')
    .replace(/\bAIza[0-9A-Za-z_-]{16,}\b/g, '[REDACTED_KEY]')
    .replace(/\b(?:ghp|gho|sbp)_[A-Za-z0-9]{12,}\b/g, '[REDACTED_KEY]');

  out = out.replace(/\s+/g, ' ').trim();
  if (out.length > maxLen) {
    out = out.slice(0, maxLen - 3) + '...';
  }
  return out;
}

function firstEnvPair(names, env) {
  for (const name of names) {
    const val = env[name];
    if (typeof val === 'string' && val.trim() !== '') {
      return { envVar: name, value: val.trim() };
    }
  }
  return { envVar: names[0], value: null };
}

function resolveRegion(env) {
  for (const k of ['AWS_BEDROCK_REGION', 'AWS_REGION', 'AWS_DEFAULT_REGION']) {
    const v = env[k];
    if (typeof v === 'string' && v.trim()) return v.trim();
  }
  return 'us-east-1';
}

function deriveModelsUrlFromCustomUrl(provider, customUrl, model, region) {
  const expanded = customUrl
    .replace(/\{region\}/g, encodeURIComponent(region))
    .replace(/\{model\}/g, encodeURIComponent(model));
  if (provider === 'gemini') {
    return expanded.replace(/:generateContent(?:\?.*)?$/i, '');
  }
  if (provider === 'bedrock') {
    const controlHost = expanded.replace(/bedrock-runtime\./i, 'bedrock.');
    if (/\/foundation-models(?:$|\?)/i.test(controlHost)) return controlHost;
    return controlHost.replace(/\/model\/.*$/i, '/foundation-models');
  }
  if (/\/models(?:$|\?)/i.test(expanded)) return expanded;
  const derived = expanded
    .replace(/\/chat\/completions\/?$/i, '/models')
    .replace(/\/messages\/?$/i, '/models')
    .replace(/\/responses\/?$/i, '/models');
  if (provider === 'anthropic' && !/[?&]limit=/.test(derived)) {
    return `${derived}${derived.includes('?') ? '&' : '?'}limit=100`;
  }
  return derived;
}

export function buildReadonlyRequest(provider, { apiKey, model, env = process.env }) {
  const spec = PROVIDER_SPECS[provider];
  const region = resolveRegion(env);
  const customUrl = firstEnvPair(spec.urlEnvs, env).value;
  const rawUrl = customUrl
    ? deriveModelsUrlFromCustomUrl(provider, customUrl, model, region)
    : spec.modelsUrl
        .replace(/\{region\}/g, encodeURIComponent(region))
        .replace(/\{model\}/g, encodeURIComponent(model));

  const headers = { accept: 'application/json' };
  if (provider === 'anthropic') {
    headers['x-api-key'] = apiKey;
    headers['anthropic-version'] = '2023-06-01';
    const wsId = env.ANTHROPIC_WORKSPACE_ID?.trim();
    if (wsId) headers['anthropic-workspace-id'] = wsId;
  } else if (provider === 'gemini') {
    headers['x-goog-api-key'] = apiKey;
  } else {
    headers.authorization = `Bearer ${apiKey}`;
  }

  return { method: 'GET', url: rawUrl, headers };
}

export function buildCanaryRequest(provider, { apiKey, model, env = process.env }) {
  const spec = PROVIDER_SPECS[provider];
  const region = resolveRegion(env);
  const customUrl = firstEnvPair(spec.urlEnvs, env).value;
  const url = (customUrl || spec.canaryUrl)
    .replace(/\{region\}/g, encodeURIComponent(region))
    .replace(/\{model\}/g, encodeURIComponent(model));

  const headers = {
    'content-type': 'application/json',
    accept: 'application/json',
  };
  let body;

  if (provider === 'anthropic') {
    headers['x-api-key'] = apiKey;
    headers['anthropic-version'] = '2023-06-01';
    const wsId = env.ANTHROPIC_WORKSPACE_ID?.trim();
    if (wsId) headers['anthropic-workspace-id'] = wsId;
    body = {
      model,
      max_tokens: 16,
      stream: false,
      messages: [{ role: 'user', content: 'OK' }],
    };
  } else if (provider === 'gemini') {
    headers['x-goog-api-key'] = apiKey;
    body = {
      contents: [{ role: 'user', parts: [{ text: 'OK' }] }],
      generationConfig: { maxOutputTokens: 16 },
    };
  } else if (provider === 'bedrock') {
    headers.authorization = `Bearer ${apiKey}`;
    body = {
      messages: [{ role: 'user', content: [{ text: 'OK' }] }],
      inferenceConfig: { maxTokens: 16 },
    };
  } else if (provider === 'openai') {
    headers.authorization = `Bearer ${apiKey}`;
    body = {
      model,
      max_completion_tokens: 16,
      stream: false,
      messages: [{ role: 'user', content: 'OK' }],
    };
  } else if (provider === 'minimax') {
    headers.authorization = `Bearer ${apiKey}`;
    body = {
      model,
      max_tokens: 16,
      temperature: 0.01,
      stream: false,
      messages: [{ role: 'user', content: 'OK' }],
    };
  } else {
    headers.authorization = `Bearer ${apiKey}`;
    body = {
      model,
      max_tokens: 16,
      stream: false,
      messages: [{ role: 'user', content: 'OK' }],
    };
  }

  return { method: 'POST', url, headers, body };
}

export function classifyProviderHttpFailure(provider, mode, httpStatus, bodyText) {
  const txt = String(bodyText || '');
  const billingRe =
    /\b1113\b|\b1008\b|insufficient_quota|insufficient\s+balance|credit\s+balance\s+(?:is\s+)?(?:too\s+low|exhausted|zero)|quota\s+exceeded|out\s+of\s+credits|payment\s+required|no\s+resource\s+package/i;

  if (httpStatus === 401) {
    return 'AUTH_FAIL';
  }
  if (httpStatus === 403) {
    if (provider === 'bedrock' && mode === 'readonly') {
      return 'UNVERIFIED_SCOPED_KEY';
    }
    return 'AUTH_FAIL';
  }
  if (httpStatus === 402 || (httpStatus === 429 && billingRe.test(txt)) || billingRe.test(txt)) {
    return 'BILLING_EXHAUSTED';
  }
  if (httpStatus === 404 || httpStatus === 405) {
    if (mode === 'readonly' && PROVIDER_SPECS[provider]?.allowUnverifiedGet) {
      return 'UNVERIFIED_GET';
    }
    if (httpStatus === 404) {
      return 'MODEL_NOT_FOUND';
    }
    return 'UNVERIFIED_GET';
  }
  if (httpStatus === 429 || (httpStatus >= 500 && httpStatus < 600)) {
    return 'OVERLOADED_5XX';
  }
  if (/model[_\s-]*not[_\s-]*found|does not exist|unknown model/i.test(txt)) {
    return 'MODEL_NOT_FOUND';
  }
  return 'NETWORK_ERR';
}

function classifyWrapped200Error(bodyText) {
  if (!bodyText || !bodyText.trim().startsWith('{')) return null;
  let obj;
  try {
    obj = JSON.parse(bodyText);
  } catch {
    return null;
  }
  if (!obj || typeof obj !== 'object') return null;

  if (obj.base_resp && typeof obj.base_resp === 'object') {
    const code = Number(obj.base_resp.status_code);
    if (Number.isFinite(code) && code !== 0) {
      const msg = String(obj.base_resp.status_msg || `MiniMax status_code=${code}`);
      if (code === 1004) return { status: 'AUTH_FAIL', detail: msg };
      if (code === 1008) return { status: 'BILLING_EXHAUSTED', detail: msg };
      return { status: 'OVERLOADED_5XX', detail: msg };
    }
  }
  if (obj.error) {
    const msg = typeof obj.error === 'string' ? obj.error : JSON.stringify(obj.error);
    const st = classifyProviderHttpFailure('openai', 'canary', Number(obj.error.code) || 500, msg);
    return { status: st, detail: msg };
  }
  return null;
}

export async function probeProvider(
  provider,
  {
    model,
    canary = false,
    timeoutMs,
    env = process.env,
    fetchImpl = globalThis.fetch,
  } = {},
) {
  const spec = PROVIDER_SPECS[provider];
  const mode = canary ? 'canary' : 'readonly';
  const effectiveTimeout = timeoutMs ?? (canary ? 15_000 : 10_000);
  const { envVar, value: apiKey } = firstEnvPair(spec.keyEnvs, env);
  const loadedSecrets = apiKey ? [apiKey] : [];
  const chosenModel = model || spec.defaultModel;

  if (!apiKey) {
    return {
      provider,
      model: chosenModel,
      env_var_name: envVar,
      key_present: false,
      mode,
      http_status: null,
      latency_ms: 0,
      status: 'MISSING_KEY',
      summary: `Missing environment variable (${spec.keyEnvs.join(' | ')})`,
    };
  }

  const req = canary
    ? buildCanaryRequest(provider, { apiKey, model: chosenModel, env })
    : buildReadonlyRequest(provider, { apiKey, model: chosenModel, env });

  const t0 = performance.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), effectiveTimeout);
  try {
    const res = await fetchImpl(req.url, {
      method: req.method,
      headers: req.headers,
      body: req.body ? JSON.stringify(req.body) : undefined,
      signal: controller.signal,
    });
    const latencyMs = Math.round(performance.now() - t0);
    const bodyText = await res.text().catch(() => '');

    if (res.ok) {
      const wrapped = canary ? classifyWrapped200Error(bodyText) : null;
      if (wrapped) {
        return {
          provider,
          model: chosenModel,
          env_var_name: envVar,
          key_present: true,
          mode,
          http_status: res.status,
          latency_ms: latencyMs,
          status: wrapped.status,
          summary: redactSecretText(wrapped.detail, loadedSecrets, 160),
        };
      }
      if (!canary && spec.verifyModelListId && bodyText && bodyText.trim().startsWith('{')) {
        let parsed = null;
        try {
          parsed = JSON.parse(bodyText);
        } catch {
          parsed = null;
        }
        if (parsed && Array.isArray(parsed.data) && parsed.data.length > 0) {
          const found = parsed.data.some(m => m && typeof m.id === 'string' && m.id === chosenModel);
          if (!found && parsed.has_more !== true) {
            return {
              provider,
              model: chosenModel,
              env_var_name: envVar,
              key_present: true,
              mode,
              http_status: res.status,
              latency_ms: latencyMs,
              status: 'MODEL_NOT_FOUND',
              summary: `Target model "${chosenModel}" not found in /v1/models (${parsed.data.length} listed)`,
            };
          }
          return {
            provider,
            model: chosenModel,
            env_var_name: envVar,
            key_present: true,
            mode,
            http_status: res.status,
            latency_ms: latencyMs,
            status: 'OK',
            summary: found
              ? `Reachable, authenticated, and target model "${chosenModel}" verified`
              : `Reachable and authenticated (paginated model list, has_more=true)`,
          };
        }
      }
      const note = !canary && spec.readonlyNote ? spec.readonlyNote : 'Reachable and authenticated';
      return {
        provider,
        model: chosenModel,
        env_var_name: envVar,
        key_present: true,
        mode,
        http_status: res.status,
        latency_ms: latencyMs,
        status: 'OK',
        summary: note,
      };
    }

    const status = classifyProviderHttpFailure(provider, mode, res.status, bodyText);
    const defaultNote =
      status === 'UNVERIFIED_GET'
        ? `Gateway returned HTTP ${res.status} on GET /models (use --canary to verify inference)`
        : status === 'UNVERIFIED_SCOPED_KEY'
          ? 'Bedrock key denied control-plane GET (runtime-scoped key requires --canary)'
          : redactSecretText(bodyText || `HTTP ${res.status}`, loadedSecrets, 160);
    return {
      provider,
      model: chosenModel,
      env_var_name: envVar,
      key_present: true,
      mode,
      http_status: res.status,
      latency_ms: latencyMs,
      status,
      summary: defaultNote,
    };
  } catch (err) {
    const latencyMs = Math.round(performance.now() - t0);
    const isTimeout =
      err?.name === 'TimeoutError' ||
      err?.name === 'AbortError' ||
      /timed?\s*out|aborted/i.test(String(err?.message || ''));
    return {
      provider,
      model: chosenModel,
      env_var_name: envVar,
      key_present: true,
      mode,
      http_status: null,
      latency_ms: latencyMs,
      status: isTimeout ? 'TIMEOUT' : 'NETWORK_ERR',
      summary: redactSecretText(err?.message || String(err), loadedSecrets, 160),
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function probeHealthUrl(
  healthUrl,
  { timeoutMs = 10_000, fetchImpl = globalThis.fetch } = {},
) {
  const t0 = performance.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetchImpl(healthUrl, {
      method: 'GET',
      headers: { accept: 'application/json' },
      signal: controller.signal,
    });
    const latencyMs = Math.round(performance.now() - t0);
    const raw = await res.text().catch(() => '');
    let parsed = null;
    try {
      parsed = JSON.parse(raw);
    } catch {
      parsed = null;
    }
    const ok = res.ok && parsed?.ok === true;
    return {
      url: healthUrl,
      ok,
      http_status: res.status,
      latency_ms: latencyMs,
      service_version: parsed?.service_version ?? null,
      engine_sha: parsed?.engine_sha ?? null,
      status: ok ? 'OK' : 'HEALTH_FAIL',
      summary: ok
        ? `service_version=${parsed.service_version ?? 'unknown'} engine_sha=${parsed.engine_sha ?? 'unknown'}`
        : redactSecretText(raw || `HTTP ${res.status}`, [], 160),
    };
  } catch (err) {
    const latencyMs = Math.round(performance.now() - t0);
    const isTimeout = err?.name === 'TimeoutError' || err?.name === 'AbortError';
    return {
      url: healthUrl,
      ok: false,
      http_status: null,
      latency_ms: latencyMs,
      service_version: null,
      engine_sha: null,
      status: isTimeout ? 'TIMEOUT' : 'NETWORK_ERR',
      summary: redactSecretText(err?.message || String(err), [], 160),
    };
  } finally {
    clearTimeout(timer);
  }
}

export function parseArgs(argv) {
  let providersArg = null;
  let seatsArg = null;
  let includeInactive = false;
  let canary = false;
  let healthUrl = null;
  let timeoutMs = null;
  let jsonOut = false;

  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--help' || a === '-h') return { help: true };
    if (a === '--include-inactive') {
      includeInactive = true;
    } else if (a === '--canary') {
      canary = true;
    } else if (a === '--json') {
      jsonOut = true;
    } else if (a === '--providers') {
      providersArg = argv[++i];
      if (providersArg === undefined) throw new Error('--providers requires a value');
    } else if (a.startsWith('--providers=')) {
      providersArg = a.slice('--providers='.length);
    } else if (a === '--seats') {
      seatsArg = argv[++i];
      if (seatsArg === undefined) throw new Error('--seats requires a value');
    } else if (a.startsWith('--seats=')) {
      seatsArg = a.slice('--seats='.length);
    } else if (a === '--health-url') {
      healthUrl = argv[++i];
      if (healthUrl === undefined) throw new Error('--health-url requires a value');
    } else if (a.startsWith('--health-url=')) {
      healthUrl = a.slice('--health-url='.length);
    } else if (a === '--timeout-ms') {
      const n = Number(argv[++i]);
      if (!Number.isFinite(n) || n <= 0) throw new Error('Invalid --timeout-ms value');
      timeoutMs = Math.floor(n);
    } else if (a.startsWith('--timeout-ms=')) {
      const n = Number(a.slice('--timeout-ms='.length));
      if (!Number.isFinite(n) || n <= 0) throw new Error('Invalid --timeout-ms value');
      timeoutMs = Math.floor(n);
    } else {
      throw new Error(`Unknown option: ${a}`);
    }
  }

  const allowedSet = new Set([
    ...ACTIVE_PROVIDERS,
    ...(includeInactive ? INACTIVE_PROVIDERS : []),
  ]);

  const targets = new Map();
  if (providersArg !== null) {
    const norm = providersArg.trim().toLowerCase();
    if (norm !== 'none' && norm !== '') {
      for (const raw of norm.split(',')) {
        const p = raw.trim();
        if (!p) continue;
        if (!PROVIDER_SPECS[p]) {
          throw new Error(`Unknown provider: ${p}`);
        }
        if (!allowedSet.has(p)) {
          throw new Error(`Retired/inactive provider "${p}" skipped by default (pass --include-inactive to override)`);
        }
        if (!targets.has(p)) targets.set(p, PROVIDER_SPECS[p].defaultModel);
      }
    }
  }

  if (seatsArg !== null) {
    for (const raw of seatsArg.split(',')) {
      const s = raw.trim().toLowerCase();
      if (!s) continue;
      const mapped = SEAT_TO_PROVIDER[s];
      if (!mapped) {
        throw new Error(`Unknown seat: ${s}`);
      }
      if (!allowedSet.has(mapped.provider)) {
        throw new Error(`Seat "${s}" maps to inactive provider "${mapped.provider}" (pass --include-inactive)`);
      }
      if (!targets.has(mapped.provider)) targets.set(mapped.provider, mapped.model);
    }
  }

  if (providersArg === null && seatsArg === null) {
    for (const p of ACTIVE_PROVIDERS) {
      targets.set(p, PROVIDER_SPECS[p].defaultModel);
    }
    if (includeInactive) {
      for (const p of INACTIVE_PROVIDERS) {
        targets.set(p, PROVIDER_SPECS[p].defaultModel);
      }
    }
  }

  return {
    help: false,
    targets: [...targets.entries()].map(([provider, model]) => ({ provider, model })),
    includeInactive,
    canary,
    healthUrl,
    timeoutMs,
    jsonOut,
  };
}

export async function runPreflight(
  opts,
  { env = process.env, fetchImpl = globalThis.fetch } = {},
) {
  const t0 = performance.now();
  const [health, results] = await Promise.all([
    opts.healthUrl
      ? probeHealthUrl(opts.healthUrl, { timeoutMs: opts.timeoutMs ?? 10_000, fetchImpl })
      : Promise.resolve(null),
    Promise.all(
      opts.targets.map(({ provider, model }) =>
        probeProvider(provider, {
          model,
          canary: opts.canary,
          timeoutMs: opts.timeoutMs ?? undefined,
          env,
          fetchImpl,
        }),
      ),
    ),
  ]);

  const hardFailures = results.filter(r => !NON_FATAL_STATUSES.has(r.status));
  const healthOk = health ? health.ok : true;
  const ok = healthOk && hardFailures.length === 0;

  return {
    ok,
    mode: opts.canary ? 'canary' : 'readonly',
    elapsed_ms: Math.round(performance.now() - t0),
    health,
    results,
    hard_failure_count: hardFailures.length + (healthOk ? 0 : 1),
  };
}

function printHumanTable(report) {
  const bar = '='.repeat(86);
  console.log(bar);
  console.log(
    `PROVIDER PRE-FLIGHT [${report.mode.toUpperCase()}]  targets=${report.results.length}  elapsed=${(report.elapsed_ms / 1000).toFixed(2)}s`,
  );
  console.log(bar);
  if (report.health) {
    const h = report.health;
    console.log(
      `[HEALTH] ${h.status} | HTTP=${h.http_status ?? 'ERR'} | ${h.latency_ms}ms | ${h.url} | ${h.summary}`,
    );
  }
  if (report.results.length > 0) {
    console.log(
      `${'PROVIDER'.padEnd(11)} ${'ENV_VAR'.padEnd(25)} ${'KEY'.padEnd(5)} ${'HTTP'.padEnd(5)} ${'MS'.padStart(6)}  ${'STATUS'.padEnd(22)} SUMMARY`,
    );
    console.log('-'.repeat(86));
    for (const r of report.results) {
      const httpCol = r.http_status === null ? '-' : String(r.http_status);
      console.log(
        `${r.provider.padEnd(11)} ${r.env_var_name.padEnd(25)} ${(r.key_present ? 'yes' : 'no').padEnd(5)} ${httpCol.padEnd(5)} ${String(r.latency_ms).padStart(6)}  ${r.status.padEnd(22)} ${r.summary}`,
      );
    }
  } else {
    console.log('(No provider probes selected)');
  }
  console.log(bar);
  console.log(
    `OVERALL: ${report.ok ? 'PASS' : 'FAIL'} (hard_failures=${report.hard_failure_count}, mode=${report.mode})`,
  );
  console.log(bar);
}

async function main() {
  let opts;
  try {
    opts = parseArgs(process.argv.slice(2));
  } catch (err) {
    console.error(`ERROR: ${err.message}`);
    printHelp();
    process.exitCode = 2;
    return;
  }
  if (opts.help) {
    printHelp();
    process.exitCode = 0;
    return;
  }

  const report = await runPreflight(opts);
  if (opts.jsonOut) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    printHumanTable(report);
  }
  process.exitCode = report.ok ? 0 : 1;
}

const isMain =
  process.argv[1] &&
  pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url;

if (isMain) {
  main().catch(err => {
    console.error(`FATAL: ${redactSecretText(err?.message || String(err))}`);
    process.exitCode = 1;
  });
}
