export type AskOracleProvider =
  | "anthropic"
  | "google"
  | "meta"
  | "xai"
  | "qwen"
  | "openai"
  | "openrouter"
  | "deepseek"
  | "xiaomi";

export type AskOracleEffort = "default" | "medium" | "low" | "none";
export type AskOracleEffortParam = "output_config.effort" | "reasoning_effort" | "reasoning.effort" | "none";
export type AskOracleCaching =
  | "anthropic_cache_control"
  | "openai_prompt_cache"
  | "meta_prompt_cache"
  | "grok_conv_id"
  | "openrouter_cache_control"
  | "prefix_only"
  | "none";

export interface AskOracleModelRow {
  model_key: string;
  label: string;
  api_model: string;
  provider: AskOracleProvider;
  endpoint: string;
  max_tokens: number;
  cap_source?: string;
  effort: AskOracleEffort;
  effort_param: AskOracleEffortParam;
  caching: AskOracleCaching;
  is_default: boolean;
  active: boolean;
  sort_order: number;
  input_per_m?: number | string | null;
  cache_read_per_m?: number | string | null;
  cache_write_5m_per_m?: number | string | null;
  cache_write_1h_per_m?: number | string | null;
  output_per_m?: number | string | null;
}

export interface ChatMessage {
  role: "user" | "assistant" | "system";
  content: string;
}

export interface NormalizedAskUsage {
  /** Uncached prompt tokens billed at base input rate (matches debate-engine-ts `i`). */
  uncached_input_tokens: number | null;
  /** Total prompt tokens (uncached + cache_read + cache_write). */
  total_input_tokens: number | null;
  /** Legacy field kept for compatibility (= uncached for Anthropic, total prompt for OpenAI/Google/etc.). */
  input_tokens: number | null;
  output_tokens: number | null;
  reasoning_tokens: number | null;
  cache_creation_input_tokens: number | null;
  cache_creation_5m_input_tokens: number | null;
  cache_creation_1h_input_tokens: number | null;
  cache_read_input_tokens: number | null;
  /** Provider-reported billed cost in USD (e.g. OpenRouter usage.cost + BYOK upstream_inference_cost). */
  billed_cost_usd: number | null;
  /** Computed or billed cost in USD for this pass (6 decimal places). */
  cost_usd: number | null;
  cost_source: "billed" | "price_list" | "no_price";
}

export interface NormalizedAskReply {
  content: Array<{ type: "text"; text: string }>;
  stop_reason: string | null;
  model: string | null;
  effort: string;
  usage: NormalizedAskUsage;
}

export const FALLBACK_ASK_ORACLE_MODEL: AskOracleModelRow = {
  model_key: "deepseek_v4_1_flash_default",
  label: "Deepseek-v4.1-flash (default)",
  api_model: "deepseek-flash",
  provider: "deepseek",
  endpoint: "https://api.deepseek.com/v1/chat/completions",
  max_tokens: 65536,
  effort: "default",
  effort_param: "reasoning_effort",
  caching: "prefix_only",
  is_default: true,
  active: true,
  sort_order: 23,
  input_per_m: 0.15,
  cache_read_per_m: 0.003,
  cache_write_5m_per_m: null,
  cache_write_1h_per_m: null,
  output_per_m: 0.6,
};

const GEMINI_MAX_HOPS = 4;
const GEMINI_MAX_OUT_TOKENS = 262_144;

function toNum(v: unknown): number | null {
  if (v == null || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

export function computePassCostUsd(
  row: Pick<
    AskOracleModelRow,
    "provider" | "input_per_m" | "cache_read_per_m" | "cache_write_5m_per_m" | "cache_write_1h_per_m" | "output_per_m"
  >,
  u: {
    uncached_input_tokens: number | null;
    cache_read_input_tokens: number | null;
    cache_creation_5m_input_tokens: number | null;
    cache_creation_1h_input_tokens: number | null;
    output_tokens: number | null;
    billed_cost_usd: number | null;
  },
): { cost_usd: number | null; cost_source: "billed" | "price_list" | "no_price" } {
  if (u.billed_cost_usd !== null && Number.isFinite(u.billed_cost_usd)) {
    return { cost_usd: Math.round(u.billed_cost_usd * 1_000_000) / 1_000_000, cost_source: "billed" };
  }
  const inRate = toNum(row.input_per_m);
  const outRate = toNum(row.output_per_m);
  if (inRate === null || outRate === null) {
    return { cost_usd: null, cost_source: "no_price" };
  }
  const crRate = toNum(row.cache_read_per_m) ?? inRate;
  const w5Rate = toNum(row.cache_write_5m_per_m) ?? inRate;
  const w1Rate = toNum(row.cache_write_1h_per_m) ?? inRate;

  const i = u.uncached_input_tokens ?? 0;
  const cr = u.cache_read_input_tokens ?? 0;
  const w5 = u.cache_creation_5m_input_tokens ?? 0;
  const w1 = u.cache_creation_1h_input_tokens ?? 0;
  const o = u.output_tokens ?? 0;

  const usd = (i * inRate + cr * crRate + w5 * w5Rate + w1 * w1Rate + o * outRate) / 1_000_000;
  return { cost_usd: Math.round(usd * 1_000_000) / 1_000_000, cost_source: "price_list" };
}

export interface AggregatedQueryAccounting {
  input_tokens: number;
  output_tokens: number;
  cache_read_tokens: number;
  cache_write_tokens: number;
  cache_write_1h_tokens: number;
  cache_hit_pct: number;
  cost_usd: number | null;
  cost_source: "billed" | "price_list" | "mixed" | "no_price";
}

export function aggregatePassAccounting(
  p1: NormalizedAskUsage | null | undefined,
  retry: NormalizedAskUsage | null | undefined,
): AggregatedQueryAccounting {
  const passes = [p1, retry].filter((x): x is NormalizedAskUsage => Boolean(x));
  let inputTokens = 0;
  let outputTokens = 0;
  let cacheRead = 0;
  let cacheWrite = 0;
  let cacheWrite1h = 0;
  let costSum = 0;
  let hasCost = false;
  const sources = new Set<string>();

  for (const u of passes) {
    inputTokens += u.total_input_tokens ?? u.input_tokens ?? 0;
    outputTokens += u.output_tokens ?? 0;
    cacheRead += u.cache_read_input_tokens ?? 0;
    cacheWrite += u.cache_creation_input_tokens ?? 0;
    cacheWrite1h += u.cache_creation_1h_input_tokens ?? 0;
    if (u.cost_usd !== null && Number.isFinite(u.cost_usd)) {
      costSum += u.cost_usd;
      hasCost = true;
      sources.add(u.cost_source);
    }
  }

  const cacheHitPct =
    inputTokens > 0 ? Math.round((cacheRead / inputTokens) * 10000) / 100 : 0;

  let costSource: "billed" | "price_list" | "mixed" | "no_price" = "no_price";
  if (hasCost) {
    if (sources.size > 1) costSource = "mixed";
    else if (sources.has("billed")) costSource = "billed";
    else if (sources.has("price_list")) costSource = "price_list";
  }

  return {
    input_tokens: inputTokens,
    output_tokens: outputTokens,
    cache_read_tokens: cacheRead,
    cache_write_tokens: cacheWrite,
    cache_write_1h_tokens: cacheWrite1h,
    cache_hit_pct: cacheHitPct,
    cost_usd: hasCost ? Math.round(costSum * 1_000_000) / 1_000_000 : null,
    cost_source: costSource,
  };
}

export function resolveProviderApiKey(
  provider: AskOracleProvider,
  getEnv: (name: string) => string | undefined,
): { apiKey: string | null; checkedNames: string[] } {
  const candidates: Record<AskOracleProvider, string[]> = {
    anthropic: ["ANTHROPIC_API_KEY"],
    openai: ["OPENAI_API_KEY"],
    google: ["GEMINI_API_KEY", "GOOGLE_API_KEY"],
    xai: ["GROK_API_KEY", "XAI_API_KEY"],
    qwen: ["QWEN_API_KEY"],
    meta: ["META_API_KEY"],
    deepseek: ["DEEPSEEK_API_KEY"],
    xiaomi: ["MIMO_API_KEY", "XIAOMI_API_KEY", "MIMO_2.6_API_KEY"],
    openrouter: ["OPENROUTER_API_KEY"],
  };
  const checkedNames = candidates[provider] || ["OPENROUTER_API_KEY"];
  for (const name of checkedNames) {
    const val = getEnv(name);
    if (val && val.trim().length > 0) {
      return { apiKey: val.trim(), checkedNames };
    }
  }
  return { apiKey: null, checkedNames };
}

export function resolvePassEffort(
  row: Pick<AskOracleModelRow, "effort" | "effort_param">,
  isRetry: boolean,
): { wireEffort: string | null; loggedEffort: string } {
  if (row.effort_param === "none" || row.effort === "none") {
    return { wireEffort: null, loggedEffort: "none" };
  }
  if (row.effort === "medium" || row.effort === "low") {
    return { wireEffort: row.effort, loggedEffort: row.effort };
  }
  if (isRetry) {
    return { wireEffort: "high", loggedEffort: "high" };
  }
  return { wireEffort: null, loggedEffort: "default" };
}

export function resolveProviderUrl(row: Pick<AskOracleModelRow, "provider" | "endpoint" | "api_model">): string {
  if (row.provider !== "google") return row.endpoint;
  const cleanModel = row.api_model.replace(/^google\//i, "").replace(/^models\//i, "");
  if (row.endpoint.includes("{model}")) {
    return row.endpoint.replace("{model}", encodeURIComponent(cleanModel));
  }
  if (row.endpoint.includes(":generateContent")) {
    return row.endpoint;
  }
  const trimmed = row.endpoint.replace(/\/+$/, "");
  if (/\/models$/i.test(trimmed)) {
    return `${trimmed}/${encodeURIComponent(cleanModel)}:generateContent`;
  }
  return `${trimmed}/models/${encodeURIComponent(cleanModel)}:generateContent`;
}

export interface BuiltProviderRequest {
  url: string;
  headers: Record<string, string>;
  body: Record<string, unknown>;
  wireEffort: string | null;
  loggedEffort: string;
}

export function buildProviderRequest(
  row: AskOracleModelRow,
  apiKey: string,
  systemStable: string,
  systemVolatile: string,
  messages: ChatMessage[],
  isRetry: boolean,
): BuiltProviderRequest {
  const { wireEffort, loggedEffort } = resolvePassEffort(row, isRetry);
  const url = resolveProviderUrl(row);
  // Key by underlying api_model so default/medium/low effort rows of the same model share one warm cache.
  const cacheKey = `ask_oracle:${row.api_model}`.slice(0, 64);
  const hasVolatile = Boolean(systemVolatile && systemVolatile.length > 0);
  const systemText = hasVolatile ? `${systemStable}\n\n${systemVolatile}` : systemStable;

  if (row.provider === "anthropic") {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
    };
    const systemBlocks: Array<Record<string, unknown>> =
      row.caching === "anthropic_cache_control"
        ? hasVolatile
          ? [
              { type: "text", text: systemStable, cache_control: { type: "ephemeral", ttl: "1h" } },
              { type: "text", text: systemVolatile },
            ]
          : [{ type: "text", text: systemStable, cache_control: { type: "ephemeral", ttl: "1h" } }]
        : [{ type: "text", text: systemText }];

    const anthMsgs = messages
      .filter((m) => m.role !== "system")
      .map((m) => ({ role: m.role === "assistant" ? "assistant" : "user", content: m.content }));

    const body: Record<string, unknown> = {
      model: row.api_model,
      max_tokens: row.max_tokens,
      system: systemBlocks,
      messages: anthMsgs,
    };
    if (row.caching === "anthropic_cache_control") {
      body.cache_control = { type: "ephemeral", ttl: "1h" };
    }
    if (wireEffort && row.effort_param === "output_config.effort") {
      body.output_config = { effort: wireEffort };
    }
    return { url, headers, body, wireEffort, loggedEffort };
  }

  if (row.provider === "google") {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      "x-goog-api-key": apiKey,
    };
    const contents: Array<{ role: "user" | "model"; parts: Array<{ text: string }> }> = [];
    for (const m of messages) {
      if (m.role === "system") continue;
      const gRole: "user" | "model" = m.role === "assistant" ? "model" : "user";
      if (contents.length > 0 && contents[contents.length - 1].role === gRole) {
        contents[contents.length - 1].parts[0].text += `\n\n${m.content}`;
      } else {
        contents.push({ role: gRole, parts: [{ text: m.content }] });
      }
    }
    if (contents.length === 0) {
      contents.push({ role: "user", parts: [{ text: "" }] });
    }
    if (contents[0].role !== "user") {
      contents.unshift({ role: "user", parts: [{ text: "(continue)" }] });
    }
    const body: Record<string, unknown> = {
      systemInstruction: { parts: [{ text: systemText }] },
      contents,
      generationConfig: {
        maxOutputTokens: row.max_tokens,
      },
    };
    return { url, headers, body, wireEffort, loggedEffort };
  }

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${apiKey}`,
  };
  if (row.provider === "xai" && row.caching === "grok_conv_id") {
    headers["x-grok-conv-id"] = cacheKey;
  }

  let systemMessage: Record<string, unknown>;
  if (row.provider === "openrouter" && row.caching === "openrouter_cache_control") {
    systemMessage = {
      role: "system",
      content: hasVolatile
        ? [
            { type: "text", text: systemStable, cache_control: { type: "ephemeral" } },
            { type: "text", text: systemVolatile },
          ]
        : [{ type: "text", text: systemStable, cache_control: { type: "ephemeral" } }],
    };
  } else {
    systemMessage = { role: "system", content: systemText };
  }

  const body: Record<string, unknown> = {
    model: row.api_model,
    messages: [systemMessage, ...messages],
  };

  if (row.provider === "openai") {
    body.max_completion_tokens = row.max_tokens;
    if (row.caching === "openai_prompt_cache") {
      body.prompt_cache_key = cacheKey;
      body.prompt_cache_retention = "24h";
    }
    if (wireEffort && row.effort_param === "reasoning_effort") {
      body.reasoning_effort = wireEffort;
    }
  } else {
    body.max_tokens = row.max_tokens;
    if (row.provider === "meta" && row.caching === "meta_prompt_cache") {
      body.prompt_cache_key = cacheKey;
      body.prompt_cache_retention = "24h";
    }
    if (row.provider === "openrouter") {
      body.session_id = cacheKey;
      if (/^z-ai\//i.test(row.api_model)) {
        body.provider = { order: ["z-ai"], allow_fallbacks: false };
      }
      if (wireEffort && row.effort_param === "reasoning.effort") {
        body.reasoning = { effort: wireEffort };
      }
    } else if (row.provider === "deepseek") {
      if (wireEffort && row.effort_param === "reasoning_effort") {
        body.reasoning_effort = wireEffort;
      }
    }
  }

  return { url, headers, body, wireEffort, loggedEffort };
}

function mapStopReason(provider: AskOracleProvider, raw: string | null): string | null {
  if (!raw) return null;
  if (provider === "anthropic") {
    return raw;
  }
  if (provider === "google") {
    if (raw === "STOP") return "end_turn";
    if (raw === "MAX_TOKENS" || raw === "CONTINUATION") return "max_tokens";
    return raw;
  }
  if (raw === "stop") return "end_turn";
  if (raw === "length" || raw === "model_context_window_exceeded") return "max_tokens";
  if (raw === "tool_calls") return "tool_use";
  return raw;
}

export function normalizeProviderResponse(
  row: Pick<
    AskOracleModelRow,
    "provider" | "input_per_m" | "cache_read_per_m" | "cache_write_5m_per_m" | "cache_write_1h_per_m" | "output_per_m"
  >,
  loggedEffort: string,
  json: Record<string, unknown>,
): NormalizedAskReply {
  if (row.provider === "anthropic") {
    const blocks = Array.isArray(json.content) ? (json.content as Array<Record<string, unknown>>) : [];
    const text = blocks
      .filter((b) => b && b.type === "text" && typeof b.text === "string")
      .map((b) => b.text as string)
      .join("");
    const u = (json.usage || {}) as Record<string, unknown>;
    const cc = (u.cache_creation || {}) as Record<string, unknown>;
    const rawStop = typeof json.stop_reason === "string" ? json.stop_reason : null;
    const rawModel = typeof json.model === "string" && json.model.trim() ? json.model : null;

    const uncached = typeof u.input_tokens === "number" ? u.input_tokens : null;
    const cacheRead = typeof u.cache_read_input_tokens === "number" ? u.cache_read_input_tokens : null;
    const cacheWriteTotal = typeof u.cache_creation_input_tokens === "number" ? u.cache_creation_input_tokens : null;
    const cacheWrite1h = typeof cc.ephemeral_1h_input_tokens === "number" ? cc.ephemeral_1h_input_tokens : 0;
    const cacheWrite5m = cacheWriteTotal !== null ? Math.max(0, cacheWriteTotal - cacheWrite1h) : 0;
    const totalInput =
      uncached !== null || cacheRead !== null || cacheWriteTotal !== null
        ? (uncached ?? 0) + (cacheRead ?? 0) + (cacheWriteTotal ?? 0)
        : null;
    const outputTok = typeof u.output_tokens === "number" ? u.output_tokens : null;
    const billed = typeof u.cost === "number" && u.cost > 0 ? u.cost : null;
    const priced = computePassCostUsd(row, {
      uncached_input_tokens: uncached,
      cache_read_input_tokens: cacheRead,
      cache_creation_5m_input_tokens: cacheWrite5m,
      cache_creation_1h_input_tokens: cacheWrite1h,
      output_tokens: outputTok,
      billed_cost_usd: billed,
    });

    return {
      content: [{ type: "text", text }],
      stop_reason: mapStopReason("anthropic", rawStop),
      model: rawModel,
      effort: loggedEffort,
      usage: {
        uncached_input_tokens: uncached,
        total_input_tokens: totalInput,
        input_tokens: uncached,
        output_tokens: outputTok,
        reasoning_tokens: null,
        cache_creation_input_tokens: cacheWriteTotal,
        cache_creation_5m_input_tokens: cacheWriteTotal !== null ? cacheWrite5m : null,
        cache_creation_1h_input_tokens: cacheWriteTotal !== null ? cacheWrite1h : null,
        cache_read_input_tokens: cacheRead,
        billed_cost_usd: billed,
        cost_usd: priced.cost_usd,
        cost_source: priced.cost_source,
      },
    };
  }

  if (row.provider === "google") {
    const cands = Array.isArray(json.candidates) ? (json.candidates as Array<Record<string, unknown>>) : [];
    const c0 = cands[0] || {};
    const content = (c0.content || {}) as { parts?: Array<{ thought?: boolean; text?: unknown }> };
    const parts = Array.isArray(content.parts) ? content.parts : [];
    const text = parts
      .filter((p) => p && !p.thought && typeof p.text === "string")
      .map((p) => p.text as string)
      .join("");
    const um = (json.usageMetadata || {}) as Record<string, unknown>;
    const rawStop = typeof c0.finishReason === "string" ? c0.finishReason : null;
    const rawModel =
      (typeof json.modelVersion === "string" && json.modelVersion.trim() ? json.modelVersion : null) ??
      (typeof json.model === "string" && json.model.trim() ? json.model : null);

    const promptTotal = typeof um.promptTokenCount === "number" ? um.promptTokenCount : null;
    const cacheRead = typeof um.cachedContentTokenCount === "number" ? um.cachedContentTokenCount : null;
    const uncached = promptTotal !== null ? Math.max(0, promptTotal - (cacheRead ?? 0)) : null;
    const candsTok = typeof um.candidatesTokenCount === "number" ? um.candidatesTokenCount : null;
    const thoughtsTok = typeof um.thoughtsTokenCount === "number" ? um.thoughtsTokenCount : null;
    const outputTok =
      candsTok !== null || thoughtsTok !== null ? (candsTok ?? 0) + (thoughtsTok ?? 0) : null;
    const priced = computePassCostUsd(row, {
      uncached_input_tokens: uncached,
      cache_read_input_tokens: cacheRead,
      cache_creation_5m_input_tokens: 0,
      cache_creation_1h_input_tokens: 0,
      output_tokens: outputTok,
      billed_cost_usd: null,
    });

    return {
      content: [{ type: "text", text }],
      stop_reason: mapStopReason("google", rawStop),
      model: rawModel,
      effort: loggedEffort,
      usage: {
        uncached_input_tokens: uncached,
        total_input_tokens: promptTotal,
        input_tokens: promptTotal,
        output_tokens: outputTok,
        reasoning_tokens: thoughtsTok,
        cache_creation_input_tokens: null,
        cache_creation_5m_input_tokens: null,
        cache_creation_1h_input_tokens: null,
        cache_read_input_tokens: cacheRead,
        billed_cost_usd: null,
        cost_usd: priced.cost_usd,
        cost_source: priced.cost_source,
      },
    };
  }

  const choices = Array.isArray(json.choices) ? (json.choices as Array<Record<string, unknown>>) : [];
  const choice = choices[0] || {};
  const msg = (choice.message || {}) as Record<string, unknown>;
  const text = typeof msg.content === "string" ? msg.content : "";
  const rawFinish = typeof choice.finish_reason === "string" ? choice.finish_reason : null;
  const rawModel = typeof json.model === "string" && json.model.trim() ? json.model : null;
  const u = (json.usage || {}) as Record<string, unknown>;
  const ptd = (u.prompt_tokens_details || {}) as Record<string, unknown>;
  const ctd = (u.completion_tokens_details || {}) as Record<string, unknown>;
  const costDetails = (u.cost_details || {}) as Record<string, unknown>;

  let cacheRead: number | null = null;
  if (typeof u.prompt_cache_hit_tokens === "number") {
    cacheRead = u.prompt_cache_hit_tokens;
  } else if (typeof ptd.cached_tokens === "number") {
    cacheRead = ptd.cached_tokens;
  } else if (typeof u.cached_tokens === "number") {
    cacheRead = u.cached_tokens;
  }

  // OpenAI direct does not charge extra for cache writes (matches debate-engine-ts transports.ts L312).
  const rawCacheWrite =
    typeof ptd.cache_write_tokens === "number"
      ? ptd.cache_write_tokens
      : typeof u.cache_creation_input_tokens === "number"
        ? u.cache_creation_input_tokens
        : null;
  const billedCacheWrite5m = row.provider === "openai" ? 0 : (rawCacheWrite ?? 0);

  const promptTotal = typeof u.prompt_tokens === "number" ? u.prompt_tokens : null;
  let uncached: number | null = null;
  if (typeof u.prompt_cache_miss_tokens === "number") {
    uncached = u.prompt_cache_miss_tokens;
  } else if (promptTotal !== null) {
    const cr = cacheRead ?? 0;
    const cw = billedCacheWrite5m;
    uncached = cw > 0 && (cw === cr || promptTotal - cr - cw < 0)
      ? Math.max(0, promptTotal - cr)
      : Math.max(0, promptTotal - cr - cw);
  }

  const ct = typeof u.completion_tokens === "number" ? u.completion_tokens : null;
  const tt = typeof u.total_tokens === "number" ? u.total_tokens : null;
  const hiddenReasoning =
    row.provider !== "openrouter" && tt !== null && promptTotal !== null && ct !== null
      ? Math.max(0, tt - promptTotal - ct)
      : 0;
  const outputTok = ct !== null ? ct + hiddenReasoning : null;

  const reasoningTok =
    typeof ctd.reasoning_tokens === "number"
      ? ctd.reasoning_tokens
      : typeof u.reasoning_tokens === "number"
        ? u.reasoning_tokens
        : null;

  let billed: number | null = null;
  if (u.cost != null && Number.isFinite(Number(u.cost))) {
    const baseCost = Number(u.cost);
    const byokCost = u.is_byok && costDetails.upstream_inference_cost != null
      ? Number(costDetails.upstream_inference_cost) || 0
      : 0;
    if (row.provider === "openrouter" || baseCost > 0) {
      billed = baseCost + byokCost;
    }
  }

  const priced = computePassCostUsd(row, {
    uncached_input_tokens: uncached,
    cache_read_input_tokens: cacheRead,
    cache_creation_5m_input_tokens: billedCacheWrite5m,
    cache_creation_1h_input_tokens: 0,
    output_tokens: outputTok,
    billed_cost_usd: billed,
  });

  return {
    content: [{ type: "text", text }],
    stop_reason: mapStopReason(row.provider, rawFinish),
    model: rawModel,
    effort: loggedEffort,
    usage: {
      uncached_input_tokens: uncached,
      total_input_tokens: promptTotal,
      input_tokens: promptTotal,
      output_tokens: outputTok,
      reasoning_tokens: reasoningTok,
      cache_creation_input_tokens: rawCacheWrite,
      cache_creation_5m_input_tokens: rawCacheWrite !== null ? billedCacheWrite5m : null,
      cache_creation_1h_input_tokens: 0,
      cache_read_input_tokens: cacheRead,
      billed_cost_usd: billed,
      cost_usd: priced.cost_usd,
      cost_source: priced.cost_source,
    },
  };
}

export async function callAskOracleModel(
  row: AskOracleModelRow,
  apiKey: string,
  systemStable: string,
  systemVolatile: string,
  messages: ChatMessage[],
  isRetry: boolean,
  fetchImpl: typeof fetch = fetch,
): Promise<Response> {
  const built = buildProviderRequest(row, apiKey, systemStable, systemVolatile, messages, isRetry);

  if (row.provider === "google") {
    let accText = "";
    let hop = 0;
    let contTok: string | null = null;
    let lastFinish: string | null = null;
    let lastModel: string | null = null;
    const usageSum = {
      promptTokenCount: 0,
      cachedContentTokenCount: 0,
      candidatesTokenCount: 0,
      thoughtsTokenCount: 0,
      hasPrompt: false,
      hasCached: false,
      hasCands: false,
      hasThoughts: false,
    };

    while (hop < GEMINI_MAX_HOPS) {
      hop++;
      const hopBody = contTok ? { ...built.body, continuationToken: contTok } : built.body;
      const upstream = await fetchImpl(built.url, {
        method: "POST",
        headers: built.headers,
        body: JSON.stringify(hopBody),
      });
      if (!upstream.ok) return upstream;
      const json = (await upstream.json()) as Record<string, unknown>;
      const cands = Array.isArray(json.candidates) ? (json.candidates as Array<Record<string, unknown>>) : [];
      const c0 = cands[0] || {};
      const content = (c0.content || {}) as { parts?: Array<{ thought?: boolean; text?: unknown }> };
      const parts = Array.isArray(content.parts) ? content.parts : [];
      accText += parts
        .filter((p) => p && !p.thought && typeof p.text === "string")
        .map((p) => p.text as string)
        .join("");

      const um = (json.usageMetadata || {}) as Record<string, unknown>;
      if (hop === 1) {
        if (typeof um.promptTokenCount === "number") {
          usageSum.promptTokenCount = um.promptTokenCount;
          usageSum.hasPrompt = true;
        }
        if (typeof um.cachedContentTokenCount === "number") {
          usageSum.cachedContentTokenCount = um.cachedContentTokenCount;
          usageSum.hasCached = true;
        }
      }
      if (typeof um.candidatesTokenCount === "number") {
        usageSum.candidatesTokenCount += um.candidatesTokenCount;
        usageSum.hasCands = true;
      }
      if (typeof um.thoughtsTokenCount === "number") {
        usageSum.thoughtsTokenCount += um.thoughtsTokenCount;
        usageSum.hasThoughts = true;
      }

      lastFinish = typeof c0.finishReason === "string" ? c0.finishReason : null;
      const hopModel =
        (typeof json.modelVersion === "string" && json.modelVersion.trim() ? json.modelVersion : null) ??
        (typeof json.model === "string" && json.model.trim() ? json.model : null);
      if (hopModel) lastModel = hopModel;

      contTok =
        (typeof json.continuationToken === "string" && json.continuationToken) ||
        (typeof c0.continuationToken === "string" && c0.continuationToken) ||
        null;

      if (
        lastFinish !== "CONTINUATION" ||
        !contTok ||
        usageSum.candidatesTokenCount + usageSum.thoughtsTokenCount >= GEMINI_MAX_OUT_TOKENS
      ) {
        break;
      }
    }

    const promptTotal = usageSum.hasPrompt ? usageSum.promptTokenCount : null;
    const cacheRead = usageSum.hasCached ? usageSum.cachedContentTokenCount : null;
    const uncached = promptTotal !== null ? Math.max(0, promptTotal - (cacheRead ?? 0)) : null;
    const outputTok =
      usageSum.hasCands || usageSum.hasThoughts
        ? usageSum.candidatesTokenCount + usageSum.thoughtsTokenCount
        : null;
    const priced = computePassCostUsd(row, {
      uncached_input_tokens: uncached,
      cache_read_input_tokens: cacheRead,
      cache_creation_5m_input_tokens: 0,
      cache_creation_1h_input_tokens: 0,
      output_tokens: outputTok,
      billed_cost_usd: null,
    });

    const normalized: NormalizedAskReply = {
      content: [{ type: "text", text: accText }],
      stop_reason: mapStopReason("google", lastFinish),
      model: lastModel,
      effort: built.loggedEffort,
      usage: {
        uncached_input_tokens: uncached,
        total_input_tokens: promptTotal,
        input_tokens: promptTotal,
        output_tokens: outputTok,
        reasoning_tokens: usageSum.hasThoughts ? usageSum.thoughtsTokenCount : null,
        cache_creation_input_tokens: null,
        cache_creation_5m_input_tokens: null,
        cache_creation_1h_input_tokens: null,
        cache_read_input_tokens: cacheRead,
        billed_cost_usd: null,
        cost_usd: priced.cost_usd,
        cost_source: priced.cost_source,
      },
    };
    return new Response(JSON.stringify(normalized), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }

  const upstream = await fetchImpl(built.url, {
    method: "POST",
    headers: built.headers,
    body: JSON.stringify(built.body),
  });
  if (!upstream.ok) return upstream;
  const json = (await upstream.json()) as Record<string, unknown>;
  const normalized = normalizeProviderResponse(row, built.loggedEffort, json);
  return new Response(JSON.stringify(normalized), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}
