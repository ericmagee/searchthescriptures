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
}

export interface ChatMessage {
  role: "user" | "assistant" | "system";
  content: string;
}

export interface NormalizedAskReply {
  content: Array<{ type: "text"; text: string }>;
  stop_reason: string | null;
  model: string | null;
  effort: string;
  usage: {
    input_tokens: number | null;
    output_tokens: number | null;
    reasoning_tokens: number | null;
    cache_creation_input_tokens: number | null;
    cache_read_input_tokens: number | null;
  };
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
};

const GEMINI_MAX_HOPS = 4;
const GEMINI_MAX_OUT_TOKENS = 262_144;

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

/**
 * WALL-12927 Rev 2 item 4 + Rev 3 item 2:
 * - Parameterless rows (effort='none' or effort_param='none'): send no effort param, log 'none'.
 * - Leveled rows (effort='medium' or 'low'): send that level on both pass 1 and retry, log that level.
 * - Default rows (effort='default' and effort_param!='none'):
 *     - Pass 1: omit effort param (provider default), log 'default'.
 *     - Retry: send 'high' in provider's effort param, log 'high'.
 */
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
  const cacheKey = `ask_oracle:${row.model_key}`.slice(0, 64);
  const hasVolatile = Boolean(systemVolatile && systemVolatile.length > 0);
  const systemText = hasVolatile ? `${systemStable}\n\n${systemVolatile}` : systemStable;

  // 1. Anthropic direct (debate-engine-ts 1h ephemeral cache_control on stable block + top-level 1h)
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

  // 2. Google Gemini direct (debate-engine-ts single-part contents + systemInstruction prefix cache)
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

  // 3. OpenAI-compatible vendors & OpenRouter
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
    // OpenAI direct: max_completion_tokens, omit temperature, 24h prompt cache (debate-engine-ts)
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
      // Meta direct REV41-META-CACHE (debate-engine-ts)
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
  row: Pick<AskOracleModelRow, "provider">,
  loggedEffort: string,
  json: Record<string, unknown>,
): NormalizedAskReply {
  // 1. Anthropic direct
  if (row.provider === "anthropic") {
    const blocks = Array.isArray(json.content) ? (json.content as Array<Record<string, unknown>>) : [];
    const text = blocks
      .filter((b) => b && b.type === "text" && typeof b.text === "string")
      .map((b) => b.text as string)
      .join("");
    const u = (json.usage || {}) as Record<string, unknown>;
    const rawStop = typeof json.stop_reason === "string" ? json.stop_reason : null;
    const rawModel = typeof json.model === "string" && json.model.trim() ? json.model : null;
    return {
      content: [{ type: "text", text }],
      stop_reason: mapStopReason("anthropic", rawStop),
      model: rawModel,
      effort: loggedEffort,
      usage: {
        input_tokens: typeof u.input_tokens === "number" ? u.input_tokens : null,
        output_tokens: typeof u.output_tokens === "number" ? u.output_tokens : null,
        reasoning_tokens: null,
        cache_creation_input_tokens:
          typeof u.cache_creation_input_tokens === "number" ? u.cache_creation_input_tokens : null,
        cache_read_input_tokens:
          typeof u.cache_read_input_tokens === "number" ? u.cache_read_input_tokens : null,
      },
    };
  }

  // 2. Google Gemini direct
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
    const candsTok = typeof um.candidatesTokenCount === "number" ? um.candidatesTokenCount : null;
    const thoughtsTok = typeof um.thoughtsTokenCount === "number" ? um.thoughtsTokenCount : null;
    return {
      content: [{ type: "text", text }],
      stop_reason: mapStopReason("google", rawStop),
      model: rawModel,
      effort: loggedEffort,
      usage: {
        input_tokens: typeof um.promptTokenCount === "number" ? um.promptTokenCount : null,
        output_tokens:
          candsTok !== null || thoughtsTok !== null ? (candsTok ?? 0) + (thoughtsTok ?? 0) : null,
        reasoning_tokens: thoughtsTok,
        cache_creation_input_tokens: null,
        cache_read_input_tokens:
          typeof um.cachedContentTokenCount === "number" ? um.cachedContentTokenCount : null,
      },
    };
  }

  // 3. OpenAI-compatible vendors & OpenRouter (including DeepSeek prompt_cache_hit_tokens)
  const choices = Array.isArray(json.choices) ? (json.choices as Array<Record<string, unknown>>) : [];
  const choice = choices[0] || {};
  const msg = (choice.message || {}) as Record<string, unknown>;
  const text = typeof msg.content === "string" ? msg.content : "";
  const rawFinish = typeof choice.finish_reason === "string" ? choice.finish_reason : null;
  const rawModel = typeof json.model === "string" && json.model.trim() ? json.model : null;
  const u = (json.usage || {}) as Record<string, unknown>;
  const ptd = (u.prompt_tokens_details || {}) as Record<string, unknown>;
  const ctd = (u.completion_tokens_details || {}) as Record<string, unknown>;

  let cacheRead: number | null = null;
  if (typeof u.prompt_cache_hit_tokens === "number") {
    cacheRead = u.prompt_cache_hit_tokens;
  } else if (typeof ptd.cached_tokens === "number") {
    cacheRead = ptd.cached_tokens;
  } else if (typeof u.cached_tokens === "number") {
    cacheRead = u.cached_tokens;
  }

  const cacheCreation =
    typeof ptd.cache_write_tokens === "number"
      ? ptd.cache_write_tokens
      : typeof u.cache_creation_input_tokens === "number"
        ? u.cache_creation_input_tokens
        : null;

  const reasoningTok =
    typeof ctd.reasoning_tokens === "number"
      ? ctd.reasoning_tokens
      : typeof u.reasoning_tokens === "number"
        ? u.reasoning_tokens
        : null;

  return {
    content: [{ type: "text", text }],
    stop_reason: mapStopReason(row.provider, rawFinish),
    model: rawModel,
    effort: loggedEffort,
    usage: {
      input_tokens: typeof u.prompt_tokens === "number" ? u.prompt_tokens : null,
      output_tokens: typeof u.completion_tokens === "number" ? u.completion_tokens : null,
      reasoning_tokens: reasoningTok,
      cache_creation_input_tokens: cacheCreation,
      cache_read_input_tokens: cacheRead,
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

  // Google Gemini 4-hop CONTINUATION loop (matches debate-engine-ts transports.ts)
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

    const normalized: NormalizedAskReply = {
      content: [{ type: "text", text: accText }],
      stop_reason: mapStopReason("google", lastFinish),
      model: lastModel,
      effort: built.loggedEffort,
      usage: {
        input_tokens: usageSum.hasPrompt ? usageSum.promptTokenCount : null,
        output_tokens:
          usageSum.hasCands || usageSum.hasThoughts
            ? usageSum.candidatesTokenCount + usageSum.thoughtsTokenCount
            : null,
        reasoning_tokens: usageSum.hasThoughts ? usageSum.thoughtsTokenCount : null,
        cache_creation_input_tokens: null,
        cache_read_input_tokens: usageSum.hasCached ? usageSum.cachedContentTokenCount : null,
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
