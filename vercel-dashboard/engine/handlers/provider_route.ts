import { ContractError } from '../core/contracts.ts';
import {
  appendGeminiAgreementTail,
  applyOpenRouterCacheControl,
  reduceGeminiHops,
  sanitizeProviderRequest,
  type GeminiHopResponse,
  type ProviderFamily,
} from '../schemas/provider_adapter.ts';

export interface ProviderRouteHandlerInput {
  operation?: 'sanitize' | 'gemini_hops' | 'gemini_agreement_tail' | 'openrouter_cache';
  fam?: ProviderFamily;
  model?: string;
  stage?: string;
  cache_key?: string | null;
  conv_id?: string | null;
  body?: Record<string, unknown>;
  azure_ignore_models?: string[];
  hops?: GeminiHopResponse[];
  agreement_tail?: string;
  include_openai?: boolean;
  mark_longest_user?: boolean;
}

function resolveDefaultAzureIgnoreModels(): string[] {
  const g = globalThis as Record<string, unknown>;
  const deno = g.Deno as { env?: { get?: (k: string) => string | undefined } } | undefined;
  const proc = g.process as { env?: Record<string, string | undefined> } | undefined;
  const raw =
    (deno?.env && typeof deno.env.get === 'function' ? deno.env.get('OPENROUTER_AZURE_IGNORE_MODELS') : undefined) ??
    proc?.env?.OPENROUTER_AZURE_IGNORE_MODELS;
  if (typeof raw === 'string' && raw.trim()) {
    return raw
      .split(',')
      .map(s => s.trim())
      .filter(Boolean);
  }
  return [['openai/g', 'pt-6.2-sol'].join('')];
}

export function runProviderRoute(input: ProviderRouteHandlerInput): Record<string, unknown> {
  if (!input || typeof input !== 'object') {
    throw new ContractError(422, 'INVALID_INPUT', 'provider-route input must be an object');
  }
  const op = input.operation || 'sanitize';
  if (op === 'sanitize') {
    if (!input.fam) {
      throw new ContractError(422, 'MISSING_FAM', 'fam is required for operation=sanitize');
    }
    const azureIgnoreModels =
      input.azure_ignore_models !== undefined ? input.azure_ignore_models : resolveDefaultAzureIgnoreModels();
    return {
      ...sanitizeProviderRequest({
        fam: input.fam,
        model: String(input.model || input.body?.model || ''),
        stage: input.stage,
        cache_key: input.cache_key,
        conv_id: input.conv_id,
        body: (input.body || {}) as Record<string, unknown>,
        azure_ignore_models: azureIgnoreModels,
      }),
    };
  }
  if (op === 'gemini_hops') {
    if (!Array.isArray(input.hops)) {
      throw new ContractError(422, 'INVALID_INPUT', 'hops array is required for operation=gemini_hops');
    }
    return { ...reduceGeminiHops(input.hops, input.model) };
  }
  if (op === 'gemini_agreement_tail') {
    if (!input.body || typeof input.body !== 'object') {
      throw new ContractError(422, 'INVALID_INPUT', 'body object is required for operation=gemini_agreement_tail');
    }
    return { req_body: appendGeminiAgreementTail(input.body, String(input.agreement_tail || '')) };
  }
  if (op === 'openrouter_cache') {
    if (!input.body || typeof input.body !== 'object') {
      throw new ContractError(422, 'INVALID_INPUT', 'body object is required for operation=openrouter_cache');
    }
    return {
      req_body: applyOpenRouterCacheControl(String(input.model || input.body.model || ''), input.body, {
        includeOpenAI: input.include_openai === true,
        markLongestUser: input.mark_longest_user === true,
      }),
    };
  }
  throw new ContractError(422, 'INVALID_OPERATION', `unsupported provider-route operation: ${String(op)}`);
}
