import { ContractError } from '../core/contracts.ts';
import { stripMiniMaxLeadingThink } from '../schemas/provider_adapter.ts';

export interface PanelPrepSlot {
  ppj_slot?: number;
  ppj_provider?: string;
  seat?: string;
  api_model?: string;
  run_token?: string;
  [key: string]: unknown;
}

export interface PanelCollectSlot {
  ppj_slot: number;
  ppj_provider?: string;
  response?: Record<string, unknown> | null;
  error?: unknown;
  retried?: boolean;
  attempt1_response?: Record<string, unknown> | null;
  [key: string]: unknown;
}

export interface PanelJudgeBuildSlot {
  seat?: string;
  fam?: string;
  api_model?: string;
  body: Record<string, unknown>;
}

export interface PanelEmptyRetryPrepInput {
  run_token: string;
  execution_id?: string;
  panel_build_judges: PanelJudgeBuildSlot[];
  panel_judges_prep: PanelPrepSlot[];
  panel_judges_collect: PanelCollectSlot[];
  qr_merge?: {
    executed?: boolean;
    qr_ok?: boolean;
    qa_text?: string;
    judges?: Array<{ body?: Record<string, unknown> }>;
  } | null;
  /** Optional model IDs requiring `provider: { ignore: ['azure'] }` on OpenRouter (S3 model-agnostic). */
  azure_ignore_models?: string[];
}

export interface PanelEmptyRetryTask {
  retry_needed: true;
  ppj_slot: number;
  ppj_provider: string;
  seat: string;
  fam: string;
  model: string;
  body: Record<string, unknown>;
  cache_key: string;
  conv_id: string;
  stage: 'panel_empty_retry';
  attempt1_response: Record<string, unknown>;
}

export interface PanelEmptyRetryPrepResult {
  retry_needed: boolean;
  retried_slots: number[];
  retries: PanelEmptyRetryTask[];
}

export interface PanelEmptyRetryCollectInput {
  panel_judges_collect: PanelCollectSlot[];
  retry_prep: PanelEmptyRetryTask[];
  retry_responses: Array<Record<string, unknown> | null | undefined>;
}

export interface PanelEmptyRetryHandlerInput {
  operation?: 'prep' | 'collect';
  prep_input?: PanelEmptyRetryPrepInput;
  collect_input?: PanelEmptyRetryCollectInput;
}

function wrapOpenRouterBody(
  rawBody: Record<string, unknown>,
  azureIgnoreModels?: string[],
): Record<string, unknown> {
  if (!rawBody || typeof rawBody !== 'object') return rawBody;
  const o = JSON.parse(JSON.stringify(rawBody)) as Record<string, unknown>;
  const md = String(o.model || '');
  if (/^z-ai\//.test(md)) {
    o.provider = { order: ['z-ai'], allow_fallbacks: false };
  } else if (Array.isArray(azureIgnoreModels) && azureIgnoreModels.includes(md) && !o.provider) {
    o.provider = { ignore: ['azure'] };
  }
  if (/^(?:meta|qwen|google|anthropic)\//i.test(md) && Array.isArray(o.messages)) {
    const cc = /^anthropic\//i.test(md) ? { type: 'ephemeral', ttl: '1h' } : { type: 'ephemeral' };
    const msgs = o.messages as Array<{ role?: string; content?: unknown }>;
    let longestIdx = -1;
    let longestLen = 0;
    msgs.forEach((m, i) => {
      if (m && m.role === 'user' && typeof m.content === 'string' && m.content.length > longestLen) {
        longestLen = m.content.length;
        longestIdx = i;
      }
    });
    let marks = 0;
    o.messages = msgs.map((m, i) => {
      if (!m) return m;
      if (m.role === 'system' && typeof m.content === 'string' && m.content.length > 0 && marks < 4) {
        marks++;
        return { role: m.role, content: [{ type: 'text', text: m.content, cache_control: { ...cc } }] };
      }
      if (i === longestIdx && typeof m.content === 'string' && marks < 4) {
        marks++;
        return { role: m.role, content: [{ type: 'text', text: m.content, cache_control: { ...cc } }] };
      }
      return m;
    });
  }
  return o;
}

function spliceQrTail(body: Record<string, unknown>, txt: string): Record<string, unknown> {
  const ANCHOR = 'DEBATE TRANSCRIPT\n\n';
  const ins = (u: unknown): string => {
    const s = String(u);
    if (!s.includes(ANCHOR)) throw new Error('a judge body holds no transcript anchor');
    return `${s.replace(/\s+$/, '')}\n\n${txt}`;
  };
  const b = JSON.parse(JSON.stringify(body)) as Record<string, unknown>;
  if (Array.isArray(b.contents)) {
    const contents = b.contents as Array<{ role?: string; parts?: Array<{ text?: unknown }> }>;
    for (let i = contents.length - 1; i >= 0; i--) {
      const x = contents[i];
      if (!x || x.role !== 'user' || !Array.isArray(x.parts)) continue;
      const p = x.parts.find(pt => pt && typeof pt.text === 'string' && pt.text.includes(ANCHOR));
      if (p) {
        p.text = ins(p.text);
        return b;
      }
    }
    throw new Error('a gemini judge body holds no transcript anchor');
  }
  if (!Array.isArray(b.messages)) throw new Error('a judge body has no messages');
  const msgs = b.messages as Array<{ role?: string; content?: unknown }>;
  for (let i = msgs.length - 1; i >= 0; i--) {
    const x = msgs[i];
    if (!x || x.role !== 'user') continue;
    if (typeof x.content === 'string' && x.content.includes(ANCHOR)) {
      x.content = ins(x.content);
      return b;
    }
    if (Array.isArray(x.content)) {
      const p = (x.content as Array<{ text?: unknown }>).find(
        pt => pt && typeof pt.text === 'string' && pt.text.includes(ANCHOR),
      );
      if (p) {
        p.text = ins(p.text);
        return b;
      }
    }
  }
  throw new Error('a judge body has no user message');
}

function pickProviderError(r: Record<string, unknown>): unknown {
  if (r.error) return r.error;
  if (typeof r.status === 'string' && r.status.toLowerCase() === 'failed') {
    return { message: 'Responses API status=failed', status: 'failed' };
  }
  if (!r.output && typeof r.__type === 'string' && r.__type.trim() && (typeof r.message === 'string' || typeof r.Message === 'string')) {
    return { code: r.__type.trim(), message: String(r.message || r.Message) };
  }
  if (r.base_resp && typeof r.base_resp === 'object') {
    const br = r.base_resp as Record<string, unknown>;
    const sc = br.status_code != null && br.status_code !== '' ? Number(br.status_code) : 0;
    if (Number.isFinite(sc) && sc !== 0) {
      return { code: sc, message: String(br.status_msg || br.message || `MiniMax status_code=${sc}`) };
    }
  }
  const choices = Array.isArray(r.choices) ? (r.choices as Array<Record<string, unknown>>) : null;
  if (choices && choices[0] && choices[0].error) return choices[0].error;
  return null;
}

function responseHasText(
  r: Record<string, unknown>,
  hint?: { fam?: string | null; api_model?: string | null },
): boolean {
  if (r.output && typeof r.output === 'object' && !Array.isArray(r.output)) {
    const bMsg = (r.output as Record<string, unknown>).message as Record<string, unknown> | undefined;
    if (bMsg && Array.isArray(bMsg.content)) {
      const t = (bMsg.content as Array<Record<string, unknown>>)
        .filter(b => b && typeof b === 'object' && !('reasoningContent' in b) && typeof b.text === 'string')
        .map(b => b.text as string)
        .join('');
      if (t.trim()) return true;
    }
  }
  if (Array.isArray(r.output)) {
    for (const item of r.output as Array<Record<string, unknown>>) {
      if (!item || typeof item !== 'object' || item.type !== 'message' || !Array.isArray(item.content)) continue;
      for (const p of item.content as Array<Record<string, unknown>>) {
        if (p && typeof p === 'object' && (p.type === 'output_text' || p.type === 'text') && typeof p.text === 'string' && p.text.trim()) {
          return true;
        }
      }
    }
  }
  if (typeof r.output_text === 'string' && r.output_text.trim()) return true;
  const choices = Array.isArray(r.choices) ? (r.choices as Array<Record<string, unknown>>) : null;
  if (choices && choices[0] && choices[0].message) {
    const c = (choices[0].message as Record<string, unknown>).content;
    if (typeof c === 'string') {
      const visible = stripMiniMaxLeadingThink(c, {
        fam: hint?.fam,
        model: (typeof r.model === 'string' && r.model) || hint?.api_model || null,
      });
      if (visible.trim()) return true;
    }
  }
  const cands = Array.isArray(r.candidates) ? (r.candidates as Array<Record<string, unknown>>) : null;
  if (cands && cands[0] && cands[0].content) {
    const parts = (cands[0].content as { parts?: Array<{ thought?: boolean; text?: unknown }> }).parts;
    if (Array.isArray(parts)) {
      const t = parts
        .filter(p => !p.thought && typeof p.text === 'string')
        .map(p => p.text as string)
        .join('');
      if (t.trim()) return true;
    }
  }
  if (typeof r.data === 'string' && r.data.trim()) return true;
  return false;
}

/**
 * Pure TypeScript port of live Rev 42 `wall14197_5a` `Panel Empty Retry Prep`:
 * queues a single retry ONLY for non-error, non-length/MAX_TOKENS empty provider replies,
 * preserving Attempt 1's response envelope for downstream cost accounting.
 */
export function planPanelEmptyRetries(input: PanelEmptyRetryPrepInput): PanelEmptyRetryPrepResult {
  if (!input || typeof input !== 'object') {
    throw new ContractError(422, 'INVALID_INPUT', 'prep_input must be an object');
  }
  const pjp = Array.isArray(input.panel_judges_prep) ? input.panel_judges_prep : [];
  const pjc = Array.isArray(input.panel_judges_collect) ? input.panel_judges_collect : [];
  const judges = Array.isArray(input.panel_build_judges) ? input.panel_build_judges : [];

  const getBody = (slot: number): Record<string, unknown> => {
    const base = judges[slot - 1]?.body || {};
    try {
      const qm = input.qr_merge;
      if (qm && qm.executed !== false && qm.qr_ok === true && Array.isArray(qm.judges) && qm.judges[slot - 1]) {
        const qj = qm.judges[slot - 1];
        if (qj.body) return qj.body;
        return spliceQrTail(base, String(qm.qa_text || ''));
      }
    } catch {
      // Fall back to base body matching live Panel Empty Retry Prep.
    }
    return base;
  };

  const retries: PanelEmptyRetryTask[] = [];
  for (let i = 0; i < pjp.length; i++) {
    const q = pjp[i] || {};
    const slot = Number(q.ppj_slot || i + 1);
    const c = pjc.find(x => x && Number(x.ppj_slot) === slot) || null;
    if (!c) continue;
    if (c.error && !c.response) continue;
    const r = c.response;
    if (!r || typeof r !== 'object') continue;
    if (pickProviderError(r)) continue;

    const choices = Array.isArray(r.choices) ? (r.choices as Array<Record<string, unknown>>) : null;
    const cands = Array.isArray(r.candidates) ? (r.candidates as Array<Record<string, unknown>>) : null;
    const incDet =
      r.incomplete_details && typeof r.incomplete_details === 'object'
        ? (r.incomplete_details as Record<string, unknown>)
        : null;
    const respStatus = typeof r.status === 'string' ? r.status.toLowerCase() : '';
    const fr = String(
      (choices && choices[0] && choices[0].finish_reason) ||
        (cands && cands[0] && cands[0].finishReason) ||
        (typeof r.stopReason === 'string' ? r.stopReason : '') ||
        (respStatus === 'incomplete' ? incDet?.reason || 'incomplete' : '') ||
        '',
    ).toLowerCase();
    // WALL-14197 5a: length/MAX_TOKENS/max_output_tokens exhaustions skip retry straight to reserve.
    if (fr === 'length' || fr === 'max_tokens' || fr === 'max_output_tokens' || fr === 'incomplete') continue;
    const jd = judges[slot - 1] || ({} as PanelJudgeBuildSlot);
    if (
      responseHasText(r, {
        fam: String(q.ppj_provider || jd.fam || ''),
        api_model: String(q.api_model || jd.api_model || ''),
      })
    ) {
      continue;
    }

    let body = getBody(slot);
    const provider = String(q.ppj_provider || jd.fam || 'openrouter');
    if (provider === 'openrouter') {
      body = wrapOpenRouterBody(body, input.azure_ignore_models);
    }
    const seat = String(q.seat || jd.seat || `panel_${slot}`);
    retries.push({
      retry_needed: true,
      ppj_slot: slot,
      ppj_provider: provider,
      seat,
      fam: provider,
      model: String((body && body.model) || q.api_model || jd.api_model || ''),
      body,
      cache_key: `${String(q.run_token || input.run_token)}:judge:${seat}`,
      conv_id: `odv1-${String(input.execution_id || 'local')}`,
      stage: 'panel_empty_retry',
      attempt1_response: r,
    });
  }

  return {
    retry_needed: retries.length > 0,
    retried_slots: retries.map(r => r.ppj_slot),
    retries,
  };
}

/**
 * Pure TypeScript port of live Rev 42 `wall14197_5a` `Panel Empty Retry Collect`:
 * merges retry responses back into `panel_judges_collect`, marking retried slots with
 * `retried: true` and `attempt1_response` for `Panel Tokens` / `Salvage Tokens` cost capture.
 */
export function collectPanelEmptyRetries(input: PanelEmptyRetryCollectInput): PanelCollectSlot[] {
  if (!input || typeof input !== 'object') {
    throw new ContractError(422, 'INVALID_INPUT', 'collect_input must be an object');
  }
  const pjc = Array.isArray(input.panel_judges_collect) ? input.panel_judges_collect : [];
  const rp = Array.isArray(input.retry_prep) ? input.retry_prep : [];
  const rc = Array.isArray(input.retry_responses) ? input.retry_responses : [];

  const bySlot = new Map<number, { prep: PanelEmptyRetryTask; retry: Record<string, unknown> | null | undefined }>();
  rp.forEach((p, idx) => {
    if (!p || !p.retry_needed) return;
    bySlot.set(Number(p.ppj_slot), { prep: p, retry: rc[idx] });
  });

  return pjc.map(orig => {
    const slot = Number(orig.ppj_slot);
    const hit = bySlot.get(slot);
    if (!hit) return { ...orig, retried: false };
    const r2 = hit.retry;
    const a1 = hit.prep.attempt1_response;
    const hasProviderObj = Boolean(
      r2 &&
        typeof r2 === 'object' &&
        (r2.id ||
          r2.responseId ||
          Array.isArray(r2.output) ||
          Boolean(r2.output && typeof r2.output === 'object') ||
          Array.isArray(r2.choices) ||
          Array.isArray(r2.candidates) ||
          r2.usage ||
          r2.usageMetadata),
    );
    if (r2 && r2.error && !hasProviderObj) {
      return {
        ppj_slot: slot,
        ppj_provider: orig.ppj_provider,
        error: r2.error,
        retried: true,
        attempt1_response: a1,
      };
    }
    if (!r2 || typeof r2 !== 'object') {
      return {
        ppj_slot: slot,
        ppj_provider: orig.ppj_provider,
        error: { message: 'panel empty retry returned empty envelope', ppj_retry: true },
        retried: true,
        attempt1_response: a1,
      };
    }
    return {
      ppj_slot: slot,
      ppj_provider: orig.ppj_provider,
      response: r2,
      retried: true,
      attempt1_response: a1,
    };
  });
}

export function runPanelEmptyRetry(input: PanelEmptyRetryHandlerInput): Record<string, unknown> {
  if (!input || typeof input !== 'object') {
    throw new ContractError(422, 'INVALID_INPUT', 'panel-empty-retry input must be an object');
  }
  const op = input.operation || 'prep';
  if (op === 'prep') {
    if (!input.prep_input) {
      throw new ContractError(422, 'MISSING_PREP_INPUT', 'prep_input is required for operation=prep');
    }
    return { ...planPanelEmptyRetries(input.prep_input) };
  }
  if (op === 'collect') {
    if (!input.collect_input) {
      throw new ContractError(422, 'MISSING_COLLECT_INPUT', 'collect_input is required for operation=collect');
    }
    const slots = collectPanelEmptyRetries(input.collect_input);
    return { slots, retried_count: slots.filter(s => s.retried === true).length };
  }
  throw new ContractError(422, 'INVALID_OPERATION', `unsupported panel-empty-retry operation: ${String(op)}`);
}
