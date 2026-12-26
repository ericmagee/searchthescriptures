import { ContractError } from '../core/contracts.ts';

export interface RawProviderCallEntry {
  node_name: string;
  item_index?: number;
  id?: string | null;
  responseId?: string | null;
  payload_sha?: string | null;
  seat_for?: string | null;
  alt_seat?: string | null;
  api_model?: string | null;
  ms?: number | null;
  model?: string | null;
  modelVersion?: string | null;
  created?: number | null;
  created_at?: number | null;
  /** Optional explicit provider family hint (e.g. 'openai' for direct OpenAI calls). */
  provider_family?: string | null;
  usage?: {
    input_tokens?: number;
    output_tokens?: number;
    input_tokens_details?: { cached_tokens?: number };
    output_tokens_details?: { reasoning_tokens?: number };
    cache_read_input_tokens?: number;
    cache_creation_input_tokens?: number;
    cache_creation?: { ephemeral_1h_input_tokens?: number };
    prompt_cache_hit_tokens?: number;
    prompt_cache_miss_tokens?: number;
    prompt_tokens?: number;
    completion_tokens?: number;
    total_tokens?: number;
    cached_tokens?: number;
    prompt_tokens_details?: {
      cached_tokens?: number;
      cache_write_tokens?: number;
    };
    inputTokens?: number;
    outputTokens?: number;
    totalTokens?: number;
    cacheReadInputTokens?: number;
    cacheWriteInputTokens?: number;
    cost?: number;
    is_byok?: boolean;
    cost_details?: { upstream_inference_cost?: number };
  } | null;
  usageMetadata?: {
    promptTokenCount?: number;
    cachedContentTokenCount?: number;
    candidatesTokenCount?: number;
    thoughtsTokenCount?: number;
  } | null;
  reply?: RawProviderCallEntry | null;
  /** Rev 42 WALL-14197 5a: Panel Empty Retry Collect Attempt 1 capture fields. */
  retried?: boolean;
  ppj_slot?: number | null;
  attempt1_response?: RawProviderCallEntry | null;
  /** Post-save DB debate_results.call_costs compact fields (Run 45606 parity). */
  n?: string;
  k?: number;
  m?: string | null;
  f?: NormalizedCallCostEntry['f'];
  i?: number;
  o?: number;
  cr?: number;
  w1?: number;
  w5?: number;
  ov?: 1 | boolean;
  t?: number | null;
  b?: number | null;
  usd?: number | null;
  src?: string;
  priced?: boolean;
}

export interface NormalizedCallCostEntry {
  n: string;
  k: number;
  m: string | null;
  f: 'gemini' | 'anthropic' | 'deepseek' | 'openrouter' | 'openai' | 'other' | 'none';
  i?: number;
  o?: number;
  cr?: number;
  w1?: number;
  w5?: number;
  t?: number | null;
  ov?: 1;
  b?: number | null;
  priced?: boolean;
}

export interface CallCostsCollectInput {
  calls: RawProviderCallEntry[];
  carried_calls?: RawProviderCallEntry[];
  early_alt_saves?: RawProviderCallEntry[];
  /** Optional prefixes treated as direct OpenAI (zeroing w5) when no OpenRouter bill is present. */
  openai_direct_prefixes?: string[];
}

export interface CallCostsCollectResult {
  calls: NormalizedCallCostEntry[];
  dedup_count: number;
  totals: {
    input_tokens: number;
    cache_read_tokens: number;
    cache_write_tokens: number;
    output_tokens: number;
    billed_cost_usd: number;
    cache_hit_pct: number;
    unpriced_calls: number;
    cost_complete: boolean;
  };
}

/** Stands before the provider's error in the row of a failed call that sent no usage. */
export const CHARGE_NOT_KNOWN = 'CHARGE NOT KNOWN';

const num = (v: unknown): number => Number(v) || 0;

function earlyAltKey(r: RawProviderCallEntry | null | undefined): string | null {
  if (!r) return null;
  if (typeof r.payload_sha === 'string' && r.payload_sha) return `ea_row:${r.payload_sha}`;
  if (r.seat_for || r.alt_seat || r.api_model || r.ms != null) {
    return `ea_row:${r.seat_for || ''}|${r.alt_seat || ''}|${r.api_model || ''}|${r.ms == null ? '' : r.ms}`;
  }
  return null;
}

/**
 * Pure TypeScript port of live Rev 41 `LIB[3872..3878]` (`__CU`):
 * normalizes Gemini `usageMetadata`, Anthropic `ephemeral_1h_input_tokens`,
 * DeepSeek `prompt_cache_hit_tokens`, and OpenAI/OpenRouter/other usage + `ASK 632` overlap guard.
 */
const OA_DIR_RE = new RegExp('^(?:openai\\/)?(?:gpt-|o[134](?:-|$)|chat' + 'gpt-)', 'i');

export function normalizeCallUsage(
  nodeName: string,
  itemIdx: number,
  j: RawProviderCallEntry,
  openaiDirectPrefixes?: string[],
): NormalizedCallCostEntry {
  const model = j.model || j.modelVersion || j.api_model || null;
  const e: NormalizedCallCostEntry = { n: nodeName, k: itemIdx, m: model, f: 'none' };
  const u = j.usage;
  const g = j.usageMetadata;

  if (g) {
    e.f = 'gemini';
    e.cr = num(g.cachedContentTokenCount);
    e.i = Math.max(0, num(g.promptTokenCount) - e.cr);
    e.o = num(g.candidatesTokenCount) + num(g.thoughtsTokenCount);
    return e;
  }
  if (!u) {
    // Post-save DB debate_results.call_costs compact row (carries usd / w1 / w5 / i / o / cr directly).
    if (
      j.f !== undefined ||
      j.usd !== undefined ||
      j.b !== undefined ||
      j.i !== undefined ||
      j.o !== undefined ||
      j.cr !== undefined
    ) {
      e.n = j.n || nodeName;
      e.k = j.k != null && Number.isFinite(Number(j.k)) ? Number(j.k) : itemIdx;
      e.m = j.m !== undefined ? j.m : model;
      e.f = j.f || 'other';
      e.i = num(j.i);
      e.o = num(j.o);
      e.cr = num(j.cr);
      if (j.w1 !== undefined && num(j.w1) > 0) e.w1 = num(j.w1);
      if (j.w5 !== undefined) e.w5 = num(j.w5);
      if (j.ov) e.ov = 1;
      if (j.t != null) e.t = num(j.t) || null;
      const billed = j.b != null ? num(j.b) : j.usd != null ? num(j.usd) : undefined;
      if (billed !== undefined) e.b = billed;
      else if (j.b === null || j.priced === false) e.b = null;
      if (j.priced === false) e.priced = false;
      return e;
    }
    e.f = 'none';
    if (j.b === null || j.priced === false) {
      e.b = null;
      e.priced = false;
    }
    return e;
  }
  if (u.input_tokens !== undefined) {
    // Wave E (`v0.17.0`, Landmine #1): distinguish xAI/OpenAI Responses API (`usage.input_tokens` +
    // `input_tokens_details`/`output_tokens_details`, where `cached_tokens` is a subset of `input_tokens`)
    // from Anthropic Messages API (`cache_read_input_tokens`/`cache_creation_input_tokens`).
    const famLow = String(j.provider_family || '').toLowerCase();
    const mLow = String(model || '').toLowerCase();
    const hasAnthropicCache =
      u.cache_read_input_tokens !== undefined ||
      u.cache_creation_input_tokens !== undefined ||
      u.cache_creation !== undefined;
    const isResponsesApi =
      !hasAnthropicCache &&
      (u.input_tokens_details !== undefined ||
        u.output_tokens_details !== undefined ||
        famLow === 'grok' ||
        famLow === 'openai' ||
        /^(?:x-ai\/)?grok-/i.test(mLow) ||
        OA_DIR_RE.test(String(model || '')));
    if (isResponsesApi) {
      const bc =
        (u.cost != null ? num(u.cost) : 0) +
        (u.is_byok ? num(u.cost_details && u.cost_details.upstream_inference_cost) : 0);
      const hasB = u.cost != null && (bc > 0 || (num(u.input_tokens) === 0 && num(u.output_tokens) === 0));
      const oaDir =
        !hasB &&
        (famLow === 'openai' ||
          OA_DIR_RE.test(String(model || '')) ||
          (Array.isArray(openaiDirectPrefixes) &&
            openaiDirectPrefixes.some(p => mLow.startsWith(p.toLowerCase()))));
      e.f = hasB ? 'openrouter' : oaDir ? 'openai' : 'other';
      e.cr = num(u.input_tokens_details?.cached_tokens != null ? u.input_tokens_details.cached_tokens : u.cached_tokens);
      e.w5 = 0;
      e.i = Math.max(0, num(u.input_tokens) - e.cr);
      e.o =
        num(u.output_tokens) +
        (!hasB ? Math.max(0, num(u.total_tokens) - num(u.input_tokens) - num(u.output_tokens)) : 0);
      const createdEpoch = num(j.created ?? j.created_at);
      if (createdEpoch > 0) e.t = createdEpoch;
      if (hasB) e.b = bc;
      return e;
    }
    const c = u.cache_creation || {};
    e.f = 'anthropic';
    e.i = num(u.input_tokens);
    e.cr = num(u.cache_read_input_tokens);
    e.w1 = num(c.ephemeral_1h_input_tokens);
    e.w5 = Math.max(0, num(u.cache_creation_input_tokens) - e.w1);
    e.o = num(u.output_tokens);
    return e;
  }
  if (u.prompt_cache_hit_tokens !== undefined) {
    e.f = 'deepseek';
    e.t = num(j.created) || null;
    e.cr = num(u.prompt_cache_hit_tokens);
    e.i = u.prompt_cache_miss_tokens !== undefined
      ? num(u.prompt_cache_miss_tokens)
      : Math.max(0, num(u.prompt_tokens) - e.cr);
    e.o = num(u.completion_tokens);
    return e;
  }
  if (
    u.inputTokens !== undefined ||
    u.outputTokens !== undefined ||
    u.cacheReadInputTokens !== undefined ||
    u.cacheWriteInputTokens !== undefined
  ) {
    // Wave F (`v0.18.0`): AWS Bedrock Converse API camelCase usage.
    // `inputTokens`, `cacheReadInputTokens`, and `cacheWriteInputTokens` are mutually exclusive (zero subtraction).
    e.f = 'other';
    e.i = num(u.inputTokens);
    e.cr = num(u.cacheReadInputTokens);
    e.w5 = num(u.cacheWriteInputTokens);
    e.o = num(u.outputTokens);
    return e;
  }

  const d = u.prompt_tokens_details || {};
  const bc =
    (u.cost != null ? num(u.cost) : 0) +
    (u.is_byok ? num(u.cost_details && u.cost_details.upstream_inference_cost) : 0);
  const hasB = u.cost != null && (bc > 0 || (num(u.prompt_tokens) === 0 && num(u.completion_tokens) === 0));
  const mLow = String(model || '').toLowerCase();
  const oaDir =
    !hasB &&
    (String(j.provider_family || '').toLowerCase() === 'openai' ||
      OA_DIR_RE.test(String(model || '')) ||
      (Array.isArray(openaiDirectPrefixes) &&
        openaiDirectPrefixes.some(p => mLow.startsWith(p.toLowerCase()))));

  e.f = hasB ? 'openrouter' : oaDir ? 'openai' : 'other';
  e.cr = num(d.cached_tokens != null ? d.cached_tokens : u.cached_tokens);
  if (oaDir) {
    e.w5 = 0;
    e.i = Math.max(0, num(u.prompt_tokens) - e.cr);
  } else {
    e.w5 = num(d.cache_write_tokens);
    // ASK 632 overlap guard: when cache_write_tokens repeats cached_tokens or over-subtracts prompt_tokens
    if ((e.w5 > 0 && e.w5 === e.cr) || num(u.prompt_tokens) - e.cr - e.w5 < 0) {
      e.ov = 1;
      e.i = Math.max(0, num(u.prompt_tokens) - e.cr);
    } else {
      e.i = num(u.prompt_tokens) - e.cr - e.w5;
    }
  }
  e.o =
    num(u.completion_tokens) +
    (!hasB ? Math.max(0, num(u.total_tokens) - num(u.prompt_tokens) - num(u.completion_tokens)) : 0);
  if (hasB) e.b = bc;
  return e;
}

/**
 * Pure TypeScript port of live Rev 41 `Panel Tokens` / `Salvage Tokens` (`LIB[3871..3880]`):
 * deduplicates primary calls, carried cure calls, and `Get Early Alternate Save` rows by
 * `id || responseId || ea_row:*` and computes exact token & billed-cost totals.
 */
export function runCallCostsCollect(input: CallCostsCollectInput): CallCostsCollectResult {
  if (!input || typeof input !== 'object') {
    throw new ContractError(422, 'INVALID_INPUT', 'call-costs-collect input must be an object');
  }
  if (!Array.isArray(input.calls)) {
    throw new ContractError(422, 'INVALID_INPUT', 'calls array is required');
  }

  const prefixes = Array.isArray(input.openai_direct_prefixes) ? input.openai_direct_prefixes : undefined;
  const out: NormalizedCallCostEntry[] = [];
  const seen = new Set<string>();
  let dedupCount = 0;

  const pushEntry = (nodeName: string, k: number, raw: RawProviderCallEntry, eaKeyFallback: string | null) => {
    const dk = raw.id || raw.responseId || eaKeyFallback;
    if (dk) {
      if (seen.has(dk)) {
        dedupCount++;
        return;
      }
      seen.add(dk);
    }
    out.push(normalizeCallUsage(nodeName, k, raw, prefixes));
  };

  // 1. Primary calls
  input.calls.forEach((raw, idx) => {
    if (!raw || typeof raw !== 'object') return;
    const n = String(raw.node_name || raw.n || 'Unknown Call');
    const k = raw.item_index != null ? Number(raw.item_index) : raw.k != null ? Number(raw.k) : idx;
    if (n === 'Panel Empty Retry Collect') {
      if (!raw.retried || !raw.attempt1_response || typeof raw.attempt1_response !== 'object') return;
      const inner = raw.attempt1_response;
      if (!inner.usage && !inner.usageMetadata) return;
      const eaId = `panel_attempt1:${String(raw.ppj_slot || k)}:${inner.id || inner.responseId || String(k)}`;
      pushEntry(n, k, inner, eaId);
      return;
    }
    if (n === 'Get Early Alternate' || n === 'Get Early Alternate Save') {
      const eaId = earlyAltKey(raw);
      const inner = raw.reply && typeof raw.reply === 'object' ? raw.reply : null;
      if (!inner || (!inner.usage && !inner.usageMetadata)) return;
      pushEntry(n, k, inner, eaId);
      return;
    }
    pushEntry(n, k, raw, null);
  });

  // 2. Carried cure calls (__cc_carried)
  const preNodes = new Set(out.map(e => e.n));
  let ck = 0;
  for (const c of Array.isArray(input.carried_calls) ? input.carried_calls : []) {
    if (!c || (!c.usage && !c.usageMetadata)) continue;
    const dk = c.id || c.responseId || null;
    if (dk) {
      if (seen.has(dk)) {
        dedupCount++;
        continue;
      }
      seen.add(dk);
    } else if (preNodes.has(c.node_name)) {
      dedupCount++;
      continue;
    }
    out.push(normalizeCallUsage(c.node_name || 'Carried Cure Call', ck++, c, prefixes));
  }

  // 3. Early Alternate Save rows (__ea_save)
  (Array.isArray(input.early_alt_saves) ? input.early_alt_saves : []).forEach((r, k) => {
    if (!r || !r.reply || typeof r.reply !== 'object') return;
    const inner = r.reply;
    if (!inner.usage && !inner.usageMetadata) return;
    pushEntry('Get Early Alternate Save', k, inner, earlyAltKey(r));
  });

  let inputTok = 0;
  let crTok = 0;
  let cwTok = 0;
  let outTok = 0;
  let billedUsd = 0;
  let unpricedCalls = 0;
  for (const e of out) {
    inputTok += e.i || 0;
    crTok += e.cr || 0;
    // ASK 632 parity (`Panel Tokens L25`): exclude w5 when ov=1 overlap flag is set
    cwTok += (e.w1 || 0) + (e.ov ? 0 : (e.w5 || 0));
    outTok += e.o || 0;
    if (typeof e.b === 'number') billedUsd += e.b;
    if (e.priced === false || e.b === null) unpricedCalls++;
  }
  const totalIn = inputTok + crTok + cwTok;
  const cacheHitPct = totalIn > 0 ? Number(((crTok / totalIn) * 100).toFixed(2)) : 0;

  return {
    calls: out,
    dedup_count: dedupCount,
    totals: {
      input_tokens: inputTok,
      cache_read_tokens: crTok,
      cache_write_tokens: cwTok,
      output_tokens: outTok,
      billed_cost_usd: Number(billedUsd.toFixed(7)),
      cache_hit_pct: cacheHitPct,
      unpriced_calls: unpricedCalls,
      cost_complete: unpricedCalls === 0,
    },
  };
}
