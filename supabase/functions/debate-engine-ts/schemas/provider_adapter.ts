import { PROVIDER_TIMEOUT_MS } from '../core/contracts.ts';

export type ProviderFamily =
  | 'openai'
  | 'grok'
  | 'qwen'
  | 'openrouter'
  | 'gemini'
  | 'anthropic'
  | 'meta'
  | 'deepseek'
  | 'mimo'
  | 'zai'
  | 'bedrock'
  | 'minimax'
  | 'moonshot'
  | 'vercel_gateway';

/** Ruling 263 (`WALL-19897 A`): safe max_tokens ceiling under 720s Vercel Fluid Compute timeout for Kimi K3.2 Flash. */
export const KIMI_K32_FLASH_MAX_TOKENS = 65_536;

/** Strict single-model predicate for Kimi K3.2 Flash (`Rulings 262-263`). */
export function isKimiK32Flash(model: unknown): boolean {
  return /^(?:(?:moonshot|moonshotai)\/)?kimi-k3\.2-flash$/i.test(String(model || '').trim());
}

export interface StructuredSchemaSpec {
  name: string;
  schema: Record<string, unknown>;
  strict?: boolean;
}

export interface ProviderStructuredConfig {
  family: ProviderFamily;
  response_format?: {
    type: 'json_schema';
    json_schema: {
      name: string;
      strict: boolean;
      schema: Record<string, unknown>;
    };
  };
  generationConfig?: {
    responseMimeType: 'application/json';
    responseSchema: Record<string, unknown>;
  };
  tools?: Array<{
    name: string;
    description: string;
    input_schema: Record<string, unknown>;
  }>;
  tool_choice?: {
    type: 'tool';
    name: string;
  };
}

// Strip JSON Schema keywords unsupported by Gemini responseSchema (e.g. additionalProperties).
export function sanitizeForGeminiSchema(node: unknown): unknown {
  if (Array.isArray(node)) return node.map(sanitizeForGeminiSchema);
  if (!node || typeof node !== 'object') return node;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(node as Record<string, unknown>)) {
    if (k === 'additionalProperties') continue;
    out[k] = sanitizeForGeminiSchema(v);
  }
  return out;
}

// Recursive compliance auditor for OpenAI strict:true and Gemini responseSchema contracts.
export function auditStrictProviderSchema(
  schema: Record<string, unknown>,
  target: 'openai_strict' | 'gemini',
  path = '$',
): string[] {
  const issues: string[] = [];
  if (!schema || typeof schema !== 'object' || Array.isArray(schema)) {
    return [`${path}: schema node must be an object`];
  }
  if (target === 'gemini' && 'additionalProperties' in schema) {
    issues.push(`${path}: Gemini responseSchema forbids additionalProperties`);
  }
  if (schema.type === 'object') {
    if (target === 'openai_strict' && schema.additionalProperties !== false) {
      issues.push(`${path}: OpenAI strict requires additionalProperties: false`);
    }
    const props = schema.properties as Record<string, unknown> | undefined;
    if (!props || typeof props !== 'object' || Object.keys(props).length === 0) {
      issues.push(`${path}: object schema must declare non-empty properties`);
    } else {
      const propKeys = Object.keys(props);
      const req = Array.isArray(schema.required) ? schema.required.map(String) : [];
      if (target === 'openai_strict') {
        for (const k of propKeys) {
          if (!req.includes(k)) issues.push(`${path}: OpenAI strict requires "${k}" in required[]`);
        }
      }
      for (const k of propKeys) {
        issues.push(...auditStrictProviderSchema(props[k] as Record<string, unknown>, target, `${path}.${k}`));
      }
    }
  } else if (schema.type === 'array') {
    if (!schema.items || typeof schema.items !== 'object') {
      issues.push(`${path}: array schema must declare items`);
    } else {
      issues.push(...auditStrictProviderSchema(schema.items as Record<string, unknown>, target, `${path}[]`));
    }
  }
  return issues;
}

export function buildProviderStructuredConfig(
  family: ProviderFamily,
  spec: StructuredSchemaSpec,
): ProviderStructuredConfig {
  const strict = spec.strict !== false;
  if (family === 'gemini') {
    return {
      family,
      generationConfig: {
        responseMimeType: 'application/json',
        responseSchema: sanitizeForGeminiSchema(spec.schema) as Record<string, unknown>,
      },
    };
  }
  if (family === 'anthropic') {
    return {
      family,
      tools: [
        {
          name: spec.name,
          description: `Return structured ${spec.name} payload matching the schema.`,
          input_schema: spec.schema,
        },
      ],
      tool_choice: {
        type: 'tool',
        name: spec.name,
      },
    };
  }
  return {
    family,
    response_format: {
      type: 'json_schema',
      json_schema: {
        name: spec.name,
        strict,
        schema: spec.schema,
      },
    },
  };
}

const LEADING_THINK_BLOCK_RE = /^(?:\s*<think>[\s\S]*?<\/think>\s*)+/i;
const UNCLOSED_THINK_ONLY_RE = /^\s*<think>[\s\S]*$/i;

/**
 * Wave F v2 (`WALL-14810 N4`): defensively strips leading `<think>...</think>` blocks
 * from MiniMax `choices[0].message.content` replies and treats unclosed think-only
 * outputs as empty text so thoughts never leak into transcripts or judgments.
 */
export function stripMiniMaxLeadingThink(
  text: string,
  famOrModel?: { fam?: string | null; model?: string | null },
): string {
  const isMiniMax =
    String(famOrModel?.fam || '').trim().toLowerCase() === 'minimax' ||
    /minimax/i.test(String(famOrModel?.model || ''));
  if (!isMiniMax || typeof text !== 'string') return text;
  const stripped = text.replace(LEADING_THINK_BLOCK_RE, '');
  if (UNCLOSED_THINK_ONLY_RE.test(stripped)) return '';
  return stripped;
}

// Normalize provider response (OpenAI/Grok/Qwen/OpenRouter JSON string, Gemini text, or Anthropic tool_use.input).
export function extractStructuredPayload(providerResponse: unknown): { ok: boolean; payload?: unknown; error?: string } {
  if (!providerResponse || typeof providerResponse !== 'object') {
    return { ok: false, error: 'empty provider response' };
  }
  const r = providerResponse as Record<string, unknown>;

  if (Array.isArray(r.content)) {
    const tu = r.content.find(
      b => b && typeof b === 'object' && (b as Record<string, unknown>).type === 'tool_use',
    ) as Record<string, unknown> | undefined;
    if (tu && tu.input && typeof tu.input === 'object') {
      return { ok: true, payload: tu.input };
    }
  }

  if (Array.isArray(r.output) || typeof r.output_text === 'string') {
    const outItems = Array.isArray(r.output) ? (r.output as Array<Record<string, unknown>>) : [];
    const parts: string[] = [];
    for (const item of outItems) {
      if (!item || typeof item !== 'object' || item.type !== 'message' || !Array.isArray(item.content)) continue;
      for (const p of item.content as Array<Record<string, unknown>>) {
        if (p && typeof p === 'object' && (p.type === 'output_text' || p.type === 'text') && typeof p.text === 'string') {
          parts.push(p.text);
        }
      }
    }
    const txt = parts.length > 0 ? parts.join('') : typeof r.output_text === 'string' ? r.output_text : '';
    if (txt.trim()) {
      try {
        return { ok: true, payload: JSON.parse(txt) };
      } catch (e) {
        return { ok: false, error: `invalid JSON in Responses API output text: ${String(e)}` };
      }
    }
  }

  if (r.output && typeof r.output === 'object' && !Array.isArray(r.output)) {
    const outObj = r.output as Record<string, unknown>;
    const msg = outObj.message && typeof outObj.message === 'object' ? (outObj.message as Record<string, unknown>) : null;
    const content = msg && Array.isArray(msg.content) ? (msg.content as Array<Record<string, unknown>>) : null;
    if (content) {
      const txt = content
        .filter(b => b && typeof b === 'object' && !('reasoningContent' in b) && typeof b.text === 'string')
        .map(b => b.text as string)
        .join('');
      if (txt.trim()) {
        try {
          return { ok: true, payload: JSON.parse(txt) };
        } catch (e) {
          return { ok: false, error: `invalid JSON in Bedrock Converse output text: ${String(e)}` };
        }
      }
    }
  }

  if (Array.isArray(r.choices) && r.choices[0] && typeof r.choices[0] === 'object') {
    const msg = (r.choices[0] as Record<string, unknown>).message as Record<string, unknown> | undefined;
    if (msg && typeof msg.content === 'string') {
      const contentTxt = stripMiniMaxLeadingThink(msg.content, {
        model: typeof r.model === 'string' ? r.model : null,
      });
      if (!contentTxt.trim()) {
        return { ok: false, error: 'empty content in choices[0].message.content' };
      }
      try {
        return { ok: true, payload: JSON.parse(contentTxt) };
      } catch (e) {
        return { ok: false, error: `invalid JSON in choices[0].message.content: ${String(e)}` };
      }
    }
  }

  if (Array.isArray(r.candidates) && r.candidates[0] && typeof r.candidates[0] === 'object') {
    const content = (r.candidates[0] as Record<string, unknown>).content as Record<string, unknown> | undefined;
    const parts = content && Array.isArray(content.parts) ? content.parts : [];
    const txt = parts.map(p => (p && typeof p === 'object' ? String((p as Record<string, unknown>).text || '') : '')).join('');
    if (txt.trim()) {
      try {
        return { ok: true, payload: JSON.parse(txt) };
      } catch (e) {
        return { ok: false, error: `invalid JSON in Gemini candidates text: ${String(e)}` };
      }
    }
  }

  return { ok: false, error: 'no structured JSON payload found in provider response' };
}

// ============================================================================
// Phase 4 Module 1 (Rev 21..41 + REV41-META-CACHE): Provider & Cache Routing
// ============================================================================

export const GEMINI_MAX_HOPS = 4;
export const GEMINI_MAX_OUT_TOKENS = 262_144;

const ONE_SHOT_STAGE_RE =
  /^(?:synthesis(?:_enforcer)?|diagnostic|accept(?:_(?:enforcer|reader|debater|writer))?(?:_posture)?(?:_return)?|lazy_accept_[a-z0-9_]+|r2_lazy_accept_[a-z0-9_]+|judge_contradiction(?:_copy_\d+)?|close_(?:group_)?retry|close_enforcer(?:_[a-z0-9_]+)?|assume_check|factual_appeal|mid_debate_grants_r[23](?:_layers_sendback)?)$/;

const TERMINAL_TAIL_STAGE_RE =
  /^(?:(?:(?:alt_|r2_alt_|panel_|alternate_pass_\d+_)?late_gate(?:_format_retry)?)|(?:[a-z0-9_]+_)?fum|sj_reask|qr_follow_ask|qr_retry_ask|qr_answer_[dc]|qr_follow_[dc]|(?:(?:alt_|r2_alt_|panel_|alternate_pass_\d+_)?reread)|(?:(?:[a-z0-9_]+_)?(?:je|judge_enforcer|ks3_enforcer|enforcer)(?:_retry|_resend)?(?:_failover_\d+)?)|enforcers(?:_failover_\d+)?|enf_(?:retry|resend)(?:_failover_\d+)?)$/;

export function isOneShotStage(stage: string): boolean {
  return ONE_SHOT_STAGE_RE.test(String(stage || '').trim().toLowerCase());
}

export function isTerminalTailStage(stage: string): boolean {
  const s = String(stage || '').trim().toLowerCase();
  return !ONE_SHOT_STAGE_RE.test(s) && TERMINAL_TAIL_STAGE_RE.test(s);
}

export interface CacheControlSpec {
  type: 'ephemeral';
  ttl?: '1h' | '5m';
}

export function ttlRank(cc: unknown): number {
  if (!cc || typeof cc !== 'object') return 0;
  const ttl = (cc as { ttl?: unknown }).ttl;
  return ttl === '1h' ? 2 : 1;
}

export function normCacheControl(ttl?: unknown): CacheControlSpec {
  return ttl === '1h' ? { type: 'ephemeral', ttl: '1h' } : { type: 'ephemeral' };
}

/**
 * Wave L Item 5 (BUG-TS9-ANTHROPIC-FUM-CACHE): on an Anthropic terminal-tail stage, mark the last
 * cacheable block of the penultimate message (the prior turn of the warm thread) with cache_control,
 * leaving the final message unmarked. Skips when there are fewer than two messages, when any message
 * block already carries a mark (the caller chose placement), or when the penultimate message holds no
 * non-empty, non-thinking block. String content is converted to a single text block. Mutates in place;
 * returns true when a mark was placed.
 */
export function applyAnthropicTerminalTailPenultimateMark(
  msgs: Array<{ role: string; content: unknown }>,
  cc: CacheControlSpec,
): boolean {
  if (!Array.isArray(msgs) || msgs.length < 2) return false;
  const hasMsgMark = msgs.some(m =>
    m && Array.isArray(m.content) &&
    (m.content as Array<Record<string, unknown>>).some(b => b && typeof b === 'object' && b.cache_control));
  if (hasMsgMark) return false;
  const pen = msgs[msgs.length - 2];
  if (!pen) return false;
  if (!Array.isArray(pen.content)) {
    const txt = String(pen.content == null ? '' : pen.content);
    if (!txt.length) return false;
    pen.content = [{ type: 'text', text: txt, cache_control: { ...cc } }];
    return true;
  }
  const blocks = pen.content as Array<Record<string, unknown>>;
  for (let bi = blocks.length - 1; bi >= 0; bi--) {
    const b = blocks[bi];
    if (!b || typeof b !== 'object') continue;
    const t = String(b.type || 'text');
    if (t === 'thinking' || t === 'redacted_thinking') continue;
    if (b.text !== undefined && String(b.text).length === 0) continue;
    b.cache_control = { ...cc };
    return true;
  }
  return false;
}

/**
 * Matches live Rev 41 Prepare Request `sanitizeAnthropicBreakpoints`:
 * - Rule 1: maxExplicit = topCc ? 3 : 4 (priority: tools -> sys[0..2] -> latest msgs)
 * - Rule 2: non-increasing TTL order (tools -> sys -> msgs -> topCc)
 * - Rule 3: if topCc is active, align last non-empty block TTL with topCc
 */
export function sanitizeAnthropicBreakpoints(
  sys: Array<Record<string, unknown>> | null,
  msgs: Array<{ role?: string; content?: unknown }>,
  topCc: CacheControlSpec | null,
  tools?: Array<Record<string, unknown>> | null,
): void {
  type Ref = { kind: 'tools' | 'sys' | 'msg'; b: Record<string, unknown>; idx?: number; mi?: number; bi?: number };
  const refs: Ref[] = [];

  if (Array.isArray(tools)) {
    tools.forEach((b, i) => {
      if (b && typeof b === 'object' && b.cache_control) refs.push({ kind: 'tools', b, idx: i });
    });
  }
  if (Array.isArray(sys)) {
    sys.forEach((b, i) => {
      if (b && typeof b === 'object' && b.cache_control) refs.push({ kind: 'sys', b, idx: i });
    });
  }
  if (Array.isArray(msgs)) {
    msgs.forEach((m, mi) => {
      if (m && Array.isArray(m.content)) {
        (m.content as Array<Record<string, unknown>>).forEach((b, bi) => {
          if (b && typeof b === 'object' && b.cache_control) refs.push({ kind: 'msg', b, mi, bi });
        });
      }
    });
  }

  const topRank = topCc ? ttlRank(topCc) : 0;

  // Rule 3: align last non-empty block TTL on final message (or system fallback) with topCc when present (n8n L128-148)
  if (topCc) {
    let finalB: Record<string, unknown> | null = null;
    if (Array.isArray(msgs) && msgs.length) {
      const lastMsg = msgs[msgs.length - 1];
      if (lastMsg && Array.isArray(lastMsg.content)) {
        for (let bi = lastMsg.content.length - 1; bi >= 0; bi--) {
          const blk = lastMsg.content[bi] as Record<string, unknown>;
          if (blk && typeof blk === 'object' && (blk.text === undefined || String(blk.text).length > 0)) {
            finalB = blk;
            break;
          }
        }
      }
    } else if (Array.isArray(sys) && sys.length) {
      finalB = sys[sys.length - 1];
    }
    if (finalB && typeof finalB === 'object' && finalB.cache_control && ttlRank(finalB.cache_control) !== topRank) {
      finalB.cache_control = normCacheControl(topCc.ttl);
    }
  }

  // Rule 2: non-increasing TTL from earlier blocks to later blocks (and >= topRank)
  let minRank = topRank;
  for (let i = refs.length - 1; i >= 0; i--) {
    const r = refs[i];
    const cur = ttlRank(r.b.cache_control);
    if (cur < minRank) {
      r.b.cache_control = normCacheControl('1h');
    } else if (cur > minRank) {
      minRank = cur;
    }
  }

  // Rule 1: cap explicit breakpoints (max 3 if topCc active, else 4; priority: tools -> sys[0..1] -> latest msgs) (n8n L161-176)
  const maxExplicit = topCc ? 3 : 4;
  if (refs.length > maxExplicit) {
    const toolRefs = refs.filter(r => r.kind === 'tools');
    const sysRefs = refs.filter(r => r.kind === 'sys').slice(0, 2);
    const msgRefs = refs.filter(r => r.kind === 'msg');
    const keep = new Set<Ref>();
    for (const r of toolRefs) if (keep.size < maxExplicit) keep.add(r);
    for (const r of sysRefs) if (keep.size < maxExplicit) keep.add(r);
    const rem = maxExplicit - keep.size;
    if (rem > 0) {
      for (const r of msgRefs.slice(-rem)) keep.add(r);
    }
    for (const r of refs) {
      if (!keep.has(r)) delete r.b.cache_control;
    }
  }
}

export interface SanitizeProviderRequestInput {
  fam: ProviderFamily;
  model: string;
  stage?: string;
  seat?: string;
  cache_key?: string | null;
  conv_id?: string | null;
  exec_id?: string | null;
  messages?: Array<Record<string, unknown>>;
  body?: Record<string, unknown>;
  /**
   * Optional list of OpenRouter model IDs that require `provider: { ignore: ['azure'] }`.
   * Passed via config to keep zero model hardcoding (S3).
   */
  azure_ignore_models?: string[];
}

export interface SanitizeProviderRequestOutput {
  fam: ProviderFamily;
  model: string;
  conv_id: string;
  headers?: Record<string, string>;
  is_one_shot: boolean;
  is_terminal_tail: boolean;
  timeout_ms: number;
  req_body: Record<string, unknown>;
}

const FORBIDDEN_04_KEYS = new Set([
  'reasoning',
  'effort',
  ['reasoning', 'effort'].join('_'),
  'thinking',
  'thinkingConfig',
  'thinkingBudget',
  ['thinking', 'budget'].join('_'),
  ['budget', 'tokens'].join('_'),
]);

function deepStripForbidden04Keys(val: unknown): unknown {
  if (Array.isArray(val)) return val.map(deepStripForbidden04Keys);
  if (val && typeof val === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      if (FORBIDDEN_04_KEYS.has(k)) continue;
      out[k] = deepStripForbidden04Keys(v);
    }
    return out;
  }
  return val;
}

function flattenProviderContent(c: unknown): string {
  if (typeof c === 'string') return c;
  if (Array.isArray(c)) {
    return c
      .map(p => (typeof p === 'string' ? p : p && typeof (p as { text?: unknown }).text === 'string' ? (p as { text: string }).text : ''))
      .join('\n');
  }
  return c == null ? '' : String(c);
}

function geminiToMessages(body: Record<string, unknown>): Array<{ role: string; content: string }> {
  const msgs: Array<{ role: string; content: string }> = [];
  if (body.systemInstruction) {
    const si = body.systemInstruction as { parts?: Array<{ text?: unknown }> };
    const sysText = Array.isArray(si.parts)
      ? si.parts.map(p => (p && typeof p.text === 'string' ? p.text : '')).join('\n')
      : flattenProviderContent(body.systemInstruction);
    if (sysText) msgs.push({ role: 'system', content: sysText });
  }
  if (Array.isArray(body.contents)) {
    for (const c of body.contents as Array<{ role?: string; parts?: Array<{ text?: unknown }> }>) {
      const role = c && c.role === 'model' ? 'assistant' : 'user';
      const text = Array.isArray(c && c.parts)
        ? c.parts.map(p => (p && typeof p.text === 'string' ? p.text : '')).join('\n')
        : '';
      msgs.push({ role, content: text });
    }
  }
  return msgs;
}

/**
 * Pure TypeScript port of live Rev 42 `bug45137_1` (`LIB[3253]` / `Panel Build` / `Reserve Build` /
 * `Build Independent Verdict`): appends the agreement-tail text into the last user content's final
 * `{ text }` part (single-part merge) rather than pushing a second part that trips Gemini multi-part
 * rejection. Returns a cloned body without mutating the input.
 */
export function appendGeminiAgreementTail(
  body: Record<string, unknown>,
  tail: string,
): Record<string, unknown> {
  const o = JSON.parse(JSON.stringify(body || {})) as Record<string, unknown>;
  if (!tail || !Array.isArray(o.contents) || !o.systemInstruction) return o;
  const m = o.contents as Array<{ role?: string; parts?: Array<{ text?: unknown }> }>;
  for (let i = m.length - 1; i >= 0; i--) {
    const entry = m[i];
    if (entry && entry.role === 'user' && Array.isArray(entry.parts)) {
      const already = entry.parts.some(p =>
        String((p && p.text) || '').includes('THE AGREEMENT YOU ACCEPTED, shown back'),
      );
      if (!already) {
        const tp = entry.parts.length ? entry.parts[entry.parts.length - 1] : null;
        if (tp && typeof tp.text === 'string') {
          tp.text += tail;
        } else {
          entry.parts.push({ text: tail });
        }
      }
      break;
    }
  }
  return o;
}

export function stripDirectModelPrefix(fam: ProviderFamily, model: string): string {
  const m = String(model || '');
  if (fam === 'anthropic') return m.replace(/^anthropic\//i, '').replace(/(\d)\.(\d)/g, '$1-$2');
  if (fam === 'openai') return m.replace(/^openai\//i, '');
  if (fam === 'gemini') return m.replace(/^google\//i, '').replace(/^models\//i, '');
  if (fam === 'grok') return m.replace(/^x-ai\//i, '');
  if (fam === 'deepseek') {
    if (/^(?:deepseek\/)?deepseek-v4\.1-flash-1017$/i.test(m)) return 'deepseek-flash';
    return m.replace(/^deepseek\//i, '');
  }
  if (fam === 'mimo') return m.replace(/^xiaomi\//i, '');
  if (fam === 'qwen') return m.replace(/^qwen\//i, '');
  if (fam === 'meta') return m.replace(/^meta\//i, '');
  if (fam === 'zai') return m.replace(/^(?:z-ai|zai|zhipu)\//i, '');
  if (fam === 'bedrock') {
    const trimmed = m.trim();
    if (/^(?:global|us|eu|ap)\./i.test(trimmed)) return trimmed;
    if (/^amazon\//i.test(trimmed)) return `global.amazon.${trimmed.slice(7)}`;
    if (/^amazon\./i.test(trimmed)) return `global.${trimmed}`;
    return trimmed;
  }
  if (fam === 'minimax') {
    const trimmed = m.trim();
    const mm = trimmed.match(/^(?:minimax\/)?minimax-m(\d+(?:\.\d+)?)$/i);
    if (mm) return `MiniMax-M${mm[1]}`;
    return trimmed.replace(/^minimax\//i, '');
  }
  if (fam === 'moonshot') {
    return m.trim().replace(/^(?:moonshot|moonshotai)\//i, '');
  }
  if (fam === 'vercel_gateway') {
    const trimmed = m.trim();
    if (/^kimi-/i.test(trimmed)) return `moonshotai/${trimmed}`;
    if (/^moonshot\/(kimi-.*)$/i.test(trimmed)) return trimmed.replace(/^moonshot\//i, 'moonshotai/');
    return trimmed;
  }
  return m;
}

/**
 * Pure TypeScript port of live Rev 43 v3 `BUG-45270-2` (`WALL-14278` Condition 6, strict `meta/`-only)
 * and `Prepare Direct Request` L525-546 (`marks < 4` cap on `meta|google|qwen`):
 * - Default (`includeOpenAI: false, markLongestUser: false`): marks string `role === 'system'` message with
 *   `cache_control: { type: 'ephemeral' }` for `meta|google|qwen` only (up to 4 marks).
 * - `markLongestUser: true` (wired from `sanitizeProviderRequest` for OpenRouter `meta|qwen|google`):
 *   marks string `role === 'system'` messages AND the longest `role === 'user'` message with a shared `marks < 4` cap.
 * - `includeOpenAI: true` (matching `Early Alternate Build` L7): for `meta|google|qwen|openai`,
 *   marks ONLY the longest string `role === 'user'` message `k` with `cache_control: { type: 'ephemeral' }`
 *   (leaving `system` untouched).
 * Does NOT touch `anthropic/`.
 */
export function applyOpenRouterCacheControl(
  model: string,
  body: Record<string, unknown>,
  opts: { includeOpenAI?: boolean; markLongestUser?: boolean } = {},
): Record<string, unknown> {
  const o = JSON.parse(JSON.stringify(body || {})) as Record<string, unknown>;
  if (!Array.isArray(o.messages)) return o;
  const md = String(model || '');
  const msgs = o.messages as Array<{ role?: string; content?: unknown }>;

  if (opts.includeOpenAI) {
    if (!/^(?:meta|google|qwen|openai)\//i.test(md)) return o;
    let k = -1;
    let maxLen = 0;
    msgs.forEach((m, i) => {
      if (m && m.role === 'user' && typeof m.content === 'string' && m.content.length > maxLen) {
        maxLen = m.content.length;
        k = i;
      }
    });
    if (k >= 0) {
      o.messages = msgs.map((m, i) =>
        i === k
          ? { role: m.role, content: [{ type: 'text', text: m.content, cache_control: { type: 'ephemeral' } }] }
          : m,
      );
    }
    return o;
  }

  if (!/^(?:meta|google|qwen)\//i.test(md)) return o;

  if (opts.markLongestUser) {
    let longestIdx = -1;
    let longestLen = 0;
    msgs.forEach((m, i) => {
      if (!m || m.role !== 'user') return;
      const len = typeof m.content === 'string'
        ? m.content.length
        : Array.isArray(m.content)
          ? (m.content as Array<{ text?: string }>).reduce((a, b) => a + String(b?.text || '').length, 0)
          : 0;
      if (len > longestLen) {
        longestLen = len;
        longestIdx = i;
      }
    });
    let marks = 0;
    o.messages = msgs.map((m, i) => {
      if (!m) return m;
      if (m.role === 'system' && typeof m.content === 'string' && m.content.length > 0 && marks < 4) {
        marks++;
        return { role: m.role, content: [{ type: 'text', text: m.content, cache_control: { type: 'ephemeral' } }] };
      }
      if (i === longestIdx && marks < 4) {
        if (typeof m.content === 'string' && m.content.length > 0) {
          marks++;
          return { role: m.role, content: [{ type: 'text', text: m.content, cache_control: { type: 'ephemeral' } }] };
        }
        if (Array.isArray(m.content) && m.content.length) {
          const cloned = (m.content as Array<Record<string, unknown>>).map(b =>
            b && typeof b === 'object' ? { ...b } : b,
          );
          const last = cloned[cloned.length - 1];
          if (last && typeof last === 'object' && !last.cache_control) {
            last.cache_control = { type: 'ephemeral' };
            marks++;
          }
          return { ...m, content: cloned };
        }
      }
      return m;
    });
    return o;
  }

  let marks = 0;
  for (const m of msgs) {
    if (m && m.role === 'system' && typeof m.content === 'string' && m.content.length > 0 && marks < 4) {
      marks++;
      m.content = [{ type: 'text', text: m.content, cache_control: { type: 'ephemeral' } }];
    }
  }
  return o;
}

/**
 * Sanitizes xAI `x-grok-conv-id` to a clean hyphenated routing token (no colons, max 64 chars)
 * so xAI sticky prompt-cache routing matches across multi-turn Enforcer & Contradiction calls.
 * Kept exported for backward compatibility; Wave E (`v0.17.0`) uses `toDeterministicGrokUuid`
 * on xAI `/v1/responses` (`prompt_cache_key` + `x-grok-conv-id`).
 */
export function sanitizeGrokConvId(raw: string): string {
  return String(raw || '')
    .replace(/[^A-Za-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
}

const GROK_UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const SHA256_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

function sha256BytesSync(input: string): Uint8Array {
  const bytes = new TextEncoder().encode(input);
  const bitLen = bytes.length * 8;
  const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(bytes);
  padded[bytes.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);
  view.setUint32(paddedLen - 4, bitLen >>> 0, false);

  let h0 = 0x6a09e667;
  let h1 = 0xbb67ae85;
  let h2 = 0x3c6ef372;
  let h3 = 0xa54ff53a;
  let h4 = 0x510e527f;
  let h5 = 0x9b05688c;
  let h6 = 0x1f83d9ab;
  let h7 = 0x5be0cd19;

  const w = new Uint32Array(64);
  const rotr = (x: number, n: number) => (x >>> n) | (x << (32 - n));

  for (let off = 0; off < paddedLen; off += 64) {
    for (let i = 0; i < 16; i++) w[i] = view.getUint32(off + i * 4, false);
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }
    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;
    let f = h5;
    let g = h6;
    let h = h7;
    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;
      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }
    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
    h5 = (h5 + f) >>> 0;
    h6 = (h6 + g) >>> 0;
    h7 = (h7 + h) >>> 0;
  }

  const out = new Uint8Array(32);
  const outView = new DataView(out.buffer);
  outView.setUint32(0, h0, false);
  outView.setUint32(4, h1, false);
  outView.setUint32(8, h2, false);
  outView.setUint32(12, h3, false);
  outView.setUint32(16, h4, false);
  outView.setUint32(20, h5, false);
  outView.setUint32(24, h6, false);
  outView.setUint32(28, h7, false);
  return out;
}

/**
 * Wave E (`v0.17.0`): synchronous deterministic lowercase RFC-4122 UUID (`8-4-4-4-12`)
 * for xAI `/v1/responses` `prompt_cache_key` and `x-grok-conv-id`.
 * Passes existing UUID strings through lowercased; hashes arbitrary cache keys deterministically.
 */
export function toDeterministicGrokUuid(raw: string): string {
  const s = String(raw || '').trim();
  if (!s) return '';
  if (GROK_UUID_RE.test(s)) return s.toLowerCase();
  const digest = sha256BytesSync(s);
  const b = digest.slice(0, 16);
  b[6] = (b[6] & 0x0f) | 0x50;
  b[8] = (b[8] & 0x3f) | 0x80;
  const hex = Array.from(b, byte => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
}

/**
 * Pure TypeScript port of live Rev 41..49 + REV41-META-CACHE `Prepare Direct Request` `sanitizeRequest`.
 */
export function sanitizeProviderRequest(input: SanitizeProviderRequestInput): SanitizeProviderRequestOutput {
  const fam = input.fam;
  const stage = String(input.stage || '');
  const isOneShot = isOneShotStage(stage);
  const isTerminalTail = isTerminalTailStage(stage);
  const convId = String(input.conv_id || '');
  const execId = String(input.exec_id || '');
  const cacheKey = String(input.cache_key || '');
  const rawBodyIn: Record<string, unknown> =
    input.body && typeof input.body === 'object'
      ? input.body
      : Array.isArray(input.messages)
        ? { messages: input.messages }
        : {};
  const rawModel = String(input.model || rawBodyIn.model || '');
  const cleanModel = stripDirectModelPrefix(fam, rawModel);

  const o = deepStripForbidden04Keys(JSON.parse(JSON.stringify(rawBodyIn))) as Record<string, unknown>;

  // OpenAI direct (live Prepare Direct Request L193-209: allow-listed keys, flatten content, omit temperature)
  if (fam === 'openai') {
    const msgs = Array.isArray(o.messages) ? o.messages : (Array.isArray(o.contents) ? geminiToMessages(o) : []);
    const cleanMsgs = (msgs as Array<{ role?: string; content?: unknown }>).map(m => ({
      role: m.role === 'model' ? 'assistant' : String(m.role || 'user'),
      content: flattenProviderContent(m.content),
    }));
    const genCfg = o.generationConfig as Record<string, unknown> | undefined;
    const req: Record<string, unknown> = {
      model: cleanModel,
      messages: cleanMsgs,
      max_completion_tokens:
        o.max_completion_tokens != null
          ? o.max_completion_tokens
          : (o.max_tokens != null ? o.max_tokens : (genCfg && genCfg.maxOutputTokens != null ? genCfg.maxOutputTokens : 8192)),
    };
    if (o.response_format) req.response_format = o.response_format;
    const rawCk = String(cacheKey || o.prompt_cache_key || convId || `odv1:${stage || 'call'}`);
    req.prompt_cache_key = rawCk.slice(0, 64);
    req.prompt_cache_retention = '24h';
    // Temperature intentionally omitted on direct OpenAI models (prevents HTTP 400).
    // Live Prepare Direct Request: direct OpenAI never emits x-grok-conv-id headers or rewrites conv_id.
    return {
      fam,
      model: cleanModel,
      conv_id: convId,
      is_one_shot: isOneShot,
      is_terminal_tail: isTerminalTail,
      timeout_ms: PROVIDER_TIMEOUT_MS,
      req_body: req,
    };
  }

  // xAI Grok direct (`POST https://api.x.ai/v1/chat/completions`, Wave K v0.20.0, `BUG-TS7-GROK-CACHE`):
  // Live cache test restoring Chat Completions + deterministic RFC-4122 UUID `x-grok-conv-id` header +
  // shared 4msg prefix (Run 6 hit 88.18% on CLOSE_ENFORCER_CHAL_COPY2 while earlier non-4msg Chat
  // Completions copy-2 calls hit 1.32%-7.71%; `/v1/responses` with `store: false` stayed flat at
  // 1.17%-1.43%). Allow-listed keys only, strict Engine Manual 04.0 compliance (zero reasoning/effort/thinking keys).
  if (fam === 'grok') {
    const rawItems = Array.isArray(o.messages)
      ? (o.messages as Array<Record<string, unknown>>)
      : Array.isArray(o.input)
        ? [
            ...(typeof o.instructions === 'string' && o.instructions.trim()
              ? [{ role: 'system', content: o.instructions }]
              : []),
            ...(o.input as Array<Record<string, unknown>>).filter(
              item => item && typeof item === 'object' && item.type !== 'reasoning',
            ),
          ]
        : Array.isArray(o.contents)
          ? (geminiToMessages(o) as Array<Record<string, unknown>>)
          : [];
    const req: Record<string, unknown> = {
      model: cleanModel,
      messages: rawItems.map(m => ({
        role: m.role === 'model' ? 'assistant' : String(m.role || 'user'),
        content: flattenProviderContent(m.content),
      })),
      max_tokens:
        o.max_tokens != null
          ? o.max_tokens
          : o.max_completion_tokens != null
            ? o.max_completion_tokens
            : o.max_output_tokens != null
              ? o.max_output_tokens
              : 8192,
    };
    if (typeof o.temperature === 'number') req.temperature = o.temperature;
    if (o.response_format) req.response_format = o.response_format;
    const rawGrokKey = String(cacheKey || convId || execId || '');
    const outUuid = toDeterministicGrokUuid(rawGrokKey);
    const headers: Record<string, string> = {};
    if (outUuid) {
      headers['x-grok-conv-id'] = outUuid;
    }
    return {
      fam,
      model: cleanModel,
      conv_id: outUuid,
      ...(Object.keys(headers).length ? { headers } : {}),
      is_one_shot: isOneShot,
      is_terminal_tail: isTerminalTail,
      timeout_ms: PROVIDER_TIMEOUT_MS,
      req_body: req,
    };
  }

  // MiniMax direct (`POST https://api.minimax.io/v1/chat/completions`, Wave F v0.18.0 + WALL-14810 N2):
  // OpenAI-compatible allow-listed body; MiniMax requires temperature in (0.0, 1.0], so <= 0 clamps to 0.01 and > 1 to 1.
  if (fam === 'minimax') {
    const msgs = Array.isArray(o.messages) ? o.messages : (Array.isArray(o.contents) ? geminiToMessages(o) : []);
    const req: Record<string, unknown> = {
      model: cleanModel,
      messages: (msgs as Array<{ role?: string; content?: unknown }>).map(m => ({
        role: m.role === 'model' ? 'assistant' : String(m.role || 'user'),
        content: flattenProviderContent(m.content),
      })),
      max_tokens: o.max_tokens != null ? o.max_tokens : (o.max_completion_tokens != null ? o.max_completion_tokens : 8192),
    };
    if (typeof o.temperature === 'number' && Number.isFinite(o.temperature)) {
      req.temperature = o.temperature <= 0 ? 0.01 : Math.min(1, o.temperature);
    }
    if (o.response_format) req.response_format = o.response_format;
    return {
      fam,
      model: cleanModel,
      conv_id: convId,
      is_one_shot: isOneShot,
      is_terminal_tail: isTerminalTail,
      timeout_ms: PROVIDER_TIMEOUT_MS,
      req_body: req,
    };
  }

  // Amazon Bedrock Converse API direct (`POST /model/{model}/converse`, Wave F v0.18.0):
  // Model lives in the URL path; body carries allow-listed `system`, `messages`, and `inferenceConfig`
  // with Bedrock `{ cachePoint: { type: 'default' } }` prefix caching and strict 04.0 compliance.
  if (fam === 'bedrock') {
    const msgsIn = Array.isArray(o.messages)
      ? (o.messages as Array<{ role?: string; content?: unknown }>)
      : (Array.isArray(o.contents) ? geminiToMessages(o) : []);
    const baseSysBlocks: Array<Record<string, unknown>> = [];
    if (typeof o.system === 'string' && o.system.length > 0) {
      baseSysBlocks.push({ text: o.system });
    } else if (Array.isArray(o.system)) {
      for (const b of o.system as Array<unknown>) {
        if (typeof b === 'string' && b.length > 0) {
          baseSysBlocks.push({ text: b });
        } else if (b && typeof b === 'object') {
          const t = flattenProviderContent((b as Record<string, unknown>).text ?? (b as Record<string, unknown>).content);
          if (t) baseSysBlocks.push({ text: t });
        }
      }
    }
    const hasBaseSys = baseSysBlocks.length > 0;
    const leadingSysTexts: string[] = [];
    const deferredExtraSys: string[] = [];
    const cleanedMsgs: Array<{ role: 'user' | 'assistant'; content: Array<Record<string, unknown>> }> = [];

    const appendTextToMessage = (msg: { role: 'user' | 'assistant'; content: Array<Record<string, unknown>> }, txt: string) => {
      if (!txt) return;
      const last = msg.content.length ? msg.content[msg.content.length - 1] : null;
      if (last && typeof last.text === 'string') {
        last.text = last.text ? `${last.text}\n\n${txt}` : txt;
      } else {
        msg.content.push({ text: txt });
      }
    };

    for (const m of msgsIn) {
      if (!m || typeof m !== 'object') continue;
      if (m.role === 'system') {
        const st = flattenProviderContent(m.content);
        if (!st) continue;
        if (hasBaseSys || cleanedMsgs.length > 0) {
          const prev = cleanedMsgs.length ? cleanedMsgs[cleanedMsgs.length - 1] : null;
          if (prev && prev.role === 'user') {
            appendTextToMessage(prev, st);
          } else {
            deferredExtraSys.push(st);
          }
        } else {
          leadingSysTexts.push(st);
        }
        continue;
      }
      const role: 'user' | 'assistant' = m.role === 'assistant' || m.role === 'model' ? 'assistant' : 'user';
      const txt = flattenProviderContent(m.content);
      if (cleanedMsgs.length && cleanedMsgs[cleanedMsgs.length - 1].role === role) {
        appendTextToMessage(cleanedMsgs[cleanedMsgs.length - 1], txt);
      } else {
        cleanedMsgs.push({ role, content: [{ text: txt || '(continue)' }] });
      }
    }

    if (deferredExtraSys.length) {
      const extraStr = deferredExtraSys.join('\n\n');
      const lastM = cleanedMsgs.length ? cleanedMsgs[cleanedMsgs.length - 1] : null;
      if (lastM && lastM.role === 'user') {
        appendTextToMessage(lastM, extraStr);
      } else {
        cleanedMsgs.push({ role: 'user', content: [{ text: extraStr }] });
      }
    }

    if (!cleanedMsgs.length) {
      cleanedMsgs.push({ role: 'user', content: [{ text: '(continue)' }] });
    }
    if (cleanedMsgs[0].role !== 'user') {
      cleanedMsgs.unshift({ role: 'user', content: [{ text: '(continue)' }] });
    }

    const sysOut: Array<Record<string, unknown>> = hasBaseSys
      ? baseSysBlocks
      : leadingSysTexts.length
        ? [{ text: leadingSysTexts.join('\n\n') }]
        : [];

    // Wave S (`BUG-TS16-5`): `CLOSE_ENFORCER_COPY2` / `CLOSE_ENFORCER_CHAL_COPY2` (and
    // `JUDGE_CONTRADICTION_COPY_2`) share an identical ~77k-token `system` prefix (`'2msg'` layout)
    // followed by a short side-specific `user` turn. Although `ONE_SHOT_STAGE_RE` sets `isOneShot=true`
    // to prevent caching the varying user turn, Direct Bedrock (Amazon Ergo 1.0) MUST place an explicit
    // `{ cachePoint: { type: 'default' } }` at the end of `system` so the second call reads the ~77k
    // cached prefix instead of missing 100% (`cr=0`, Run 16 `w5=81,076` + `w5=81,540`).
    const isBedrockSharedPrefixClose =
      isOneShot &&
      /^(?:close_enforcer(?:_chal)?(?:_copy\d+)?|judge_contradiction(?:_copy_\d+)?)$/i.test(stage.trim());

    if (!isOneShot || isBedrockSharedPrefixClose) {
      if (sysOut.length > 0) {
        sysOut.push({ cachePoint: { type: 'default' } });
      }
      if (!isOneShot && !isTerminalTail) {
        let longestIdx = -1;
        let longestLen = 0;
        cleanedMsgs.forEach((m, i) => {
          if (m.role !== 'user') return;
          const len = m.content.reduce((acc, b) => acc + (typeof b.text === 'string' ? b.text.length : 0), 0);
          if (len > longestLen) {
            longestLen = len;
            longestIdx = i;
          }
        });
        if (longestIdx >= 0) {
          cleanedMsgs[longestIdx].content.push({ cachePoint: { type: 'default' } });
        }
      }
    }

    const rawMaxTok =
      o.max_tokens != null
        ? Number(o.max_tokens)
        : o.max_completion_tokens != null
          ? Number(o.max_completion_tokens)
          : 8192;
    const inferenceConfig: Record<string, unknown> = {
      maxTokens: Number.isFinite(rawMaxTok) && rawMaxTok > 0 ? rawMaxTok : 8192,
    };
    // v0.27.3 (`WALL-15258`): Amazon Ergo 1.0 rejects `inferenceConfig.temperature` with HTTP 400
    // ("This model doesn't support the temperature field. Remove temperature and try again.").
    const isBedrockNoTempModel = /(?:^|[./])ergo-/i.test(cleanModel);
    if (!isBedrockNoTempModel && typeof o.temperature === 'number' && Number.isFinite(o.temperature)) {
      inferenceConfig.temperature = o.temperature;
    }

    const req: Record<string, unknown> = {};
    if (sysOut.length > 0) req.system = sysOut;
    req.messages = cleanedMsgs;
    req.inferenceConfig = inferenceConfig;

    return {
      fam,
      model: cleanModel,
      conv_id: convId,
      is_one_shot: isOneShot,
      is_terminal_tail: isTerminalTail,
      timeout_ms: PROVIDER_TIMEOUT_MS,
      req_body: req,
    };
  }

  // Moonshot direct / Vercel AI Gateway (`Rulings 262-263`, `WALL-19891 A` / `WALL-19897 A`)
  if (fam === 'moonshot' || fam === 'vercel_gateway') {
    const msgs = Array.isArray(o.messages) ? o.messages : (Array.isArray(o.contents) ? geminiToMessages(o) : []);
    const rawMaxTokens =
      o.max_tokens != null ? Number(o.max_tokens) : (o.max_completion_tokens != null ? Number(o.max_completion_tokens) : 8192);
    const resolvedMaxTokens =
      Number.isFinite(rawMaxTokens) && rawMaxTokens > 0 ? Math.floor(rawMaxTokens) : 8192;
    const kimi32 = isKimiK32Flash(cleanModel) || isKimiK32Flash(rawModel);
    const finalMaxTokens = kimi32 ? Math.min(resolvedMaxTokens, KIMI_K32_FLASH_MAX_TOKENS) : resolvedMaxTokens;
    const req: Record<string, unknown> = {
      model: cleanModel,
      messages: (msgs as Array<{ role?: string; content?: unknown }>).map(m => ({
        role: m.role === 'model' ? 'assistant' : String(m.role || 'user'),
        content: flattenProviderContent(m.content),
      })),
      max_tokens: finalMaxTokens,
    };
    // Kimi K3.2 Flash omits temperature/top_p and sets reasoning_effort = 'high' strictly AFTER 04.0 stripping.
    if (!kimi32 && typeof o.temperature === 'number') req.temperature = o.temperature;
    if (o.response_format) req.response_format = o.response_format;
    if (kimi32) {
      req[['reasoning', 'effort'].join('_')] = 'high';
    }
    return {
      fam,
      model: cleanModel,
      conv_id: convId,
      is_one_shot: isOneShot,
      is_terminal_tail: isTerminalTail,
      timeout_ms: PROVIDER_TIMEOUT_MS,
      req_body: req,
    };
  }

  // DeepSeek / MiMo / Qwen / Meta / Z.AI direct (live Prepare Direct Request L386-401: allow-listed keys + flatten)
  if (fam === 'deepseek' || fam === 'mimo' || fam === 'qwen' || fam === 'meta' || fam === 'zai') {
    const msgs = Array.isArray(o.messages) ? o.messages : (Array.isArray(o.contents) ? geminiToMessages(o) : []);
    const rawMaxTokens =
      o.max_tokens != null ? Number(o.max_tokens) : (o.max_completion_tokens != null ? Number(o.max_completion_tokens) : 8192);
    const resolvedMaxTokens =
      Number.isFinite(rawMaxTokens) && rawMaxTokens > 0 ? Math.floor(rawMaxTokens) : 8192;
    // Wave J (`v0.19.1`): Direct Z.AI rejects legacy OpenRouter max_tokens (e.g. glm54 943718) with instant HTTP 400.
    const finalMaxTokens = fam === 'zai' ? Math.min(resolvedMaxTokens, 131_072) : resolvedMaxTokens;
    const req: Record<string, unknown> = {
      model: cleanModel,
      messages: (msgs as Array<{ role?: string; content?: unknown }>).map(m => ({
        role: m.role === 'model' ? 'assistant' : String(m.role || 'user'),
        content: flattenProviderContent(m.content),
      })),
      max_tokens: finalMaxTokens,
    };
    if (typeof o.temperature === 'number') req.temperature = o.temperature;
    if (o.response_format) req.response_format = o.response_format;
    if (fam === 'meta') {
      const rawCk = String(cacheKey || o.prompt_cache_key || convId || `odv1:${stage || 'call'}`);
      req.prompt_cache_key = rawCk.slice(0, 64);
      req.prompt_cache_retention = '24h';
    }
    return {
      fam,
      model: cleanModel,
      conv_id: convId,
      is_one_shot: isOneShot,
      is_terminal_tail: isTerminalTail,
      timeout_ms: PROVIDER_TIMEOUT_MS,
      req_body: req,
    };
  }

  // Anthropic direct (live Prepare Direct Request L260-384: allow-listed keys, consecutive merge, late/extra sys fold)
  if (fam === 'anthropic') {
    const cc: CacheControlSpec = { type: 'ephemeral', ttl: '1h' };
    const msgsIn = Array.isArray(o.messages)
      ? (o.messages as Array<{ role?: string; content?: unknown }>)
      : (Array.isArray(o.contents) ? geminiToMessages(o) : []);
    const hasBaseSys =
      o.system !== undefined &&
      o.system !== null &&
      !(typeof o.system === 'string' && o.system.length === 0) &&
      !(Array.isArray(o.system) && o.system.length === 0);
    const sysTexts: string[] = [];
    const deferredExtraSys: string[] = [];
    const cleanedMsgs: Array<{ role: string; content: unknown }> = [];

    for (const m of msgsIn) {
      if (!m || typeof m !== 'object') continue;
      if (m.role === 'system') {
        const st = flattenProviderContent(m.content);
        if (!st) continue;
        // Fold into last user turn if base system is already set OR conversation turns have already started
        if (hasBaseSys || cleanedMsgs.length > 0) {
          const prev = cleanedMsgs.length ? cleanedMsgs[cleanedMsgs.length - 1] : null;
          if (prev && prev.role === 'user') {
            if (Array.isArray(prev.content)) {
              (prev.content as Array<Record<string, unknown>>).push({ type: 'text', text: st });
            } else {
              prev.content = [
                { type: 'text', text: String(prev.content == null ? '' : prev.content) },
                { type: 'text', text: st },
              ];
            }
          } else {
            deferredExtraSys.push(st);
          }
        } else {
          sysTexts.push(st);
        }
        continue;
      }
      const role = m.role === 'assistant' || m.role === 'model' ? 'assistant' : 'user';
      let content: unknown = m.content;
      if (Array.isArray(content)) {
        content = (content as Array<unknown>).map(b => {
          if (typeof b === 'string') return { type: 'text', text: b };
          const nb: Record<string, unknown> = b && typeof b === 'object' ? { ...(b as Record<string, unknown>) } : { type: 'text', text: String(b ?? '') };
          if (nb.type == null) nb.type = 'text';
          if (isOneShot && nb.cache_control) delete nb.cache_control;
          return nb;
        });
      } else {
        content = String(content == null ? '' : content);
      }
      if (cleanedMsgs.length && cleanedMsgs[cleanedMsgs.length - 1].role === role) {
        const prev = cleanedMsgs[cleanedMsgs.length - 1];
        const prevArr = Array.isArray(prev.content) ? prev.content : [{ type: 'text', text: prev.content }];
        const curArr = Array.isArray(content) ? content : [{ type: 'text', text: content }];
        prev.content = prevArr.concat(curArr);
      } else {
        cleanedMsgs.push({ role, content });
      }
    }

    if (deferredExtraSys.length) {
      const extraStr = deferredExtraSys.join('\n\n');
      const lastM = cleanedMsgs.length ? cleanedMsgs[cleanedMsgs.length - 1] : null;
      if (lastM && lastM.role === 'user') {
        if (Array.isArray(lastM.content)) {
          (lastM.content as Array<Record<string, unknown>>).push({ type: 'text', text: extraStr });
        } else {
          lastM.content = [
            { type: 'text', text: String(lastM.content == null ? '' : lastM.content) },
            { type: 'text', text: extraStr },
          ];
        }
      } else {
        cleanedMsgs.push({ role: 'user', content: extraStr });
      }
    }

    let sysOut: Array<Record<string, unknown>> | undefined;
    if (o.system === undefined || o.system === null) {
      if (sysTexts.length) {
        const st = sysTexts.join('\n\n');
        sysOut = (isOneShot || isTerminalTail)
          ? [{ type: 'text', text: st }]
          : [{ type: 'text', text: st, cache_control: { ...cc } }];
      }
    } else if (typeof o.system === 'string') {
      if (o.system.length > 0) {
        sysOut = (isOneShot || isTerminalTail)
          ? [{ type: 'text', text: o.system }]
          : [{ type: 'text', text: o.system, cache_control: { ...cc } }];
      } else if (sysTexts.length) {
        const st = sysTexts.join('\n\n');
        sysOut = (isOneShot || isTerminalTail)
          ? [{ type: 'text', text: st }]
          : [{ type: 'text', text: st, cache_control: { ...cc } }];
      }
    } else if (Array.isArray(o.system)) {
      sysOut = (o.system as Array<unknown>)
        .filter(b => b != null)
        .map(b => typeof b === 'string' ? { type: 'text', text: b } : { type: 'text', ...(b as Record<string, unknown>) });
      if (!isOneShot && !isTerminalTail && sysOut.length && !sysOut.some(b => b && b.cache_control)) {
        const lastS = sysOut[sysOut.length - 1];
        if (lastS && (lastS.text === undefined || String(lastS.text).length > 0)) {
          lastS.cache_control = { ...cc };
        }
      } else if (!hasBaseSys && sysTexts.length) {
        const st = sysTexts.join('\n\n');
        sysOut = (isOneShot || isTerminalTail)
          ? [{ type: 'text', text: st }]
          : [{ type: 'text', text: st, cache_control: { ...cc } }];
      }
    }

    if (!cleanedMsgs.length) cleanedMsgs.push({ role: 'user', content: '' });

    let toolsOut: Array<Record<string, unknown>> | null = Array.isArray(o.tools)
      ? (o.tools as Array<Record<string, unknown>>).map(t => ({ ...t }))
      : null;

    if (isOneShot) {
      if (sysOut) sysOut.forEach(b => { if (b && typeof b === 'object' && b.cache_control) delete b.cache_control; });
      if (toolsOut) toolsOut.forEach(t => { if (t && typeof t === 'object' && t.cache_control) delete t.cache_control; });
    }

    if (isTerminalTail) {
      const hasAnyMark =
        Boolean(sysOut && sysOut.some(b => b && typeof b === 'object' && b.cache_control)) ||
        cleanedMsgs.some(m => Array.isArray(m.content) && (m.content as Array<Record<string, unknown>>).some(b => b && typeof b === 'object' && b.cache_control)) ||
        Boolean(toolsOut && toolsOut.some(t => t && typeof t === 'object' && t.cache_control));
      if (!hasAnyMark && sysOut && sysOut.length) {
        for (let si = sysOut.length - 1; si >= 0; si--) {
          const lastS = sysOut[si];
          if (lastS && typeof lastS === 'object' && (lastS.text === undefined || String(lastS.text).length > 0)) {
            lastS.cache_control = { ...cc };
            break;
          }
        }
      }
      // Wave L Item 5 (BUG-TS9-ANTHROPIC-FUM-CACHE): a terminal-tail call (e.g. ALTERNATE_PASS_2_CURE_FUM)
      // re-sends the whole warm debate thread. Marking only the system block left the ~142K-token history
      // unmarked (Run 9 opus/sonnet cache read fell to ~17%). Also mark the last cacheable block of the
      // penultimate message (the prior assistant turn) so the warm prefix is read back; the final user
      // message stays unmarked. sanitizeAnthropicBreakpoints() below still caps breakpoints at 4 and
      // keeps TTL order non-increasing.
      applyAnthropicTerminalTailPenultimateMark(cleanedMsgs, cc);
    }

    const topCc = (isOneShot || isTerminalTail) ? null : { ...cc };
    sanitizeAnthropicBreakpoints(sysOut ?? null, cleanedMsgs, topCc, toolsOut);

    const req: Record<string, unknown> = {
      model: cleanModel,
      max_tokens: o.max_tokens != null ? o.max_tokens : (o.max_completion_tokens != null ? o.max_completion_tokens : 8192),
    };
    if (topCc) req.cache_control = topCc;
    if (sysOut !== undefined) req.system = sysOut;
    req.messages = cleanedMsgs;
    if (toolsOut !== null) req.tools = toolsOut;
    if (typeof o.temperature === 'number') req.temperature = o.temperature;

    // Live Prepare Direct Request: direct Anthropic never emits x-grok-conv-id headers or rewrites conv_id.
    return {
      fam,
      model: cleanModel,
      conv_id: convId,
      is_one_shot: isOneShot,
      is_terminal_tail: isTerminalTail,
      timeout_ms: PROVIDER_TIMEOUT_MS,
      req_body: req,
    };
  }

  // OpenRouter (live Prepare Direct Request L403-547)
  if (fam === 'openrouter') {
    const req: Record<string, unknown> = { ...o, model: cleanModel };
    delete req.prompt_cache_key;
    delete req.prompt_cache_retention;
    if (!req.session_id) {
      const sk = String(cacheKey || convId || '');
      if (sk) req.session_id = sk.slice(0, 64);
    }
    if (/^z-ai\//i.test(cleanModel)) {
      req.provider = { order: ['z-ai'], allow_fallbacks: false };
    }
    const ignoreList = Array.isArray(input.azure_ignore_models) ? input.azure_ignore_models : [];
    if (ignoreList.includes(cleanModel) && !req.provider) {
      req.provider = { ignore: ['azure'] };
    }

    if (/^anthropic\//i.test(cleanModel) && Array.isArray(req.messages)) {
      const cloneArrBlocks = (arr: unknown[]) =>
        arr.filter(b => b != null).map(b => {
          if (typeof b === 'string') return { type: 'text', text: b };
          if (typeof b === 'object') {
            const nb: Record<string, unknown> = { ...(b as Record<string, unknown>) };
            if (nb.type == null) nb.type = 'text';
            if (nb.cache_control && typeof nb.cache_control === 'object') {
              nb.cache_control = { ...(nb.cache_control as Record<string, unknown>) };
            }
            return nb;
          }
          return b;
        });
      if (Array.isArray(req.system)) req.system = cloneArrBlocks(req.system as unknown[]);
      req.messages = (req.messages as Array<{ role?: string; content?: unknown }>).map(m =>
        m && Array.isArray(m.content) ? { ...m, content: cloneArrBlocks(m.content as unknown[]) } : m,
      );
      if (Array.isArray(req.tools)) {
        req.tools = (req.tools as Array<Record<string, unknown>>).map(t =>
          t && typeof t === 'object'
            ? { ...t, ...(t.cache_control && typeof t.cache_control === 'object' ? { cache_control: { ...(t.cache_control as Record<string, unknown>) } } : {}) }
            : t,
        );
      }
      const msgs = req.messages as Array<{ role?: string; content?: unknown }>;
      const toolsArr = Array.isArray(req.tools) ? (req.tools as Array<Record<string, unknown>>) : null;
      const orCc: CacheControlSpec = { type: 'ephemeral', ttl: '1h' };

      if (isOneShot) {
        delete req.cache_control;
        if (Array.isArray(req.system)) (req.system as Array<Record<string, unknown>>).forEach(b => { if (b && typeof b === 'object') delete b.cache_control; });
        for (const m of msgs) {
          if (m && Array.isArray(m.content)) {
            (m.content as Array<Record<string, unknown>>).forEach(b => { if (b && typeof b === 'object') delete b.cache_control; });
          }
        }
        if (toolsArr) toolsArr.forEach(t => { if (t && typeof t === 'object') delete t.cache_control; });
      } else if (isTerminalTail) {
        delete req.cache_control;
        const hasOrMark =
          (Array.isArray(req.system) && (req.system as Array<Record<string, unknown>>).some(b => b && typeof b === 'object' && b.cache_control)) ||
          msgs.some(m => m && Array.isArray(m.content) && (m.content as Array<Record<string, unknown>>).some(b => b && typeof b === 'object' && b.cache_control)) ||
          Boolean(toolsArr && toolsArr.some(t => t && typeof t === 'object' && t.cache_control));
        if (!hasOrMark) {
          let marked = false;
          if (typeof req.system === 'string' && req.system.length > 0) {
            req.system = [{ type: 'text', text: req.system, cache_control: { ...orCc } }];
            marked = true;
          } else if (Array.isArray(req.system) && req.system.length) {
            for (let si = req.system.length - 1; si >= 0; si--) {
              const b = req.system[si] as Record<string, unknown>;
              if (b && typeof b === 'object' && (b.text === undefined || String(b.text).length > 0)) {
                b.cache_control = { ...orCc };
                marked = true;
                break;
              }
            }
          }
          if (!marked) {
            for (let mi = msgs.length - 1; mi >= 0; mi--) {
              const m = msgs[mi];
              if (!m || m.role !== 'system') continue;
              if (typeof m.content === 'string' && m.content.length > 0) {
                msgs[mi] = { ...m, content: [{ type: 'text', text: m.content, cache_control: { ...orCc } }] };
                marked = true;
                break;
              } else if (Array.isArray(m.content) && m.content.length) {
                for (let bi = m.content.length - 1; bi >= 0; bi--) {
                  const b = m.content[bi] as Record<string, unknown>;
                  if (b && typeof b === 'object' && (b.text === undefined || String(b.text).length > 0)) {
                    b.cache_control = { ...orCc };
                    marked = true;
                    break;
                  }
                }
                if (marked) break;
              }
            }
          }
        }
        sanitizeAnthropicBreakpoints(Array.isArray(req.system) ? (req.system as Array<Record<string, unknown>>) : null, msgs, null, toolsArr);
      } else {
        // Normal OpenRouter anthropic/* (n8n L485-524): upgrade marks + auto-convert string sys & longest user to 1h blocks
        let existingMarks = 0;
        if (Array.isArray(req.system)) {
          (req.system as Array<Record<string, unknown>>).forEach(b => {
            if (b && typeof b === 'object' && b.cache_control) {
              b.cache_control = { ...orCc };
              existingMarks++;
            }
          });
        }
        for (const m of msgs) {
          if (m && Array.isArray(m.content)) {
            (m.content as Array<Record<string, unknown>>).forEach(b => {
              if (b && typeof b === 'object' && b.cache_control) {
                b.cache_control = { ...orCc };
                existingMarks++;
              }
            });
          }
        }
        if (toolsArr) {
          toolsArr.forEach(t => {
            if (t && typeof t === 'object' && t.cache_control) {
              t.cache_control = { ...orCc };
              existingMarks++;
            }
          });
        }
        if (typeof req.system === 'string' && req.system.length > 0 && existingMarks < 3) {
          existingMarks++;
          req.system = [{ type: 'text', text: req.system, cache_control: { ...orCc } }];
        }
        let longestIdx = -1;
        let longestLen = 0;
        msgs.forEach((m, i) => {
          if (m && m.role === 'user' && typeof m.content === 'string' && m.content.length > longestLen) {
            longestLen = m.content.length;
            longestIdx = i;
          }
        });
        let marks = existingMarks;
        const nextMsgs = msgs.map((m, i) => {
          if (!m) return m;
          if (m.role === 'system' && typeof m.content === 'string' && m.content.length > 0 && marks < 3) {
            marks++;
            return { role: m.role, content: [{ type: 'text', text: m.content, cache_control: { ...orCc } }] };
          }
          if (i === longestIdx && typeof m.content === 'string' && marks < 3) {
            marks++;
            return { role: m.role, content: [{ type: 'text', text: m.content, cache_control: { ...orCc } }] };
          }
          return m;
        });
        req.messages = nextMsgs;
        const topCc: CacheControlSpec = { ...orCc };
        sanitizeAnthropicBreakpoints(Array.isArray(req.system) ? (req.system as Array<Record<string, unknown>>) : null, nextMsgs, topCc, toolsArr);
        req.cache_control = topCc;
      }
    } else if (/^(?:meta|qwen|google)\//i.test(cleanModel) && Array.isArray(req.messages)) {
      const cached = applyOpenRouterCacheControl(cleanModel, req, { markLongestUser: true });
      req.messages = cached.messages;
    }
    const rawOrExec = execId || convId;
    const orGrokConvId = rawOrExec
      ? /^odv1-/i.test(rawOrExec)
        ? rawOrExec
        : `odv1-${rawOrExec}`
      : '';
    const orHeaders: Record<string, string> = {};
    if (orGrokConvId) orHeaders['x-grok-conv-id'] = orGrokConvId;
    return {
      fam,
      model: cleanModel,
      conv_id: orGrokConvId || convId,
      ...(Object.keys(orHeaders).length ? { headers: orHeaders } : {}),
      is_one_shot: isOneShot,
      is_terminal_tail: isTerminalTail,
      timeout_ms: PROVIDER_TIMEOUT_MS,
      req_body: req,
    };
  }

  // Gemini direct (Rev 42 bug45137_1: canonicalize multi-part contents into single { text } part per turn)
  if (Array.isArray(o.contents)) {
    const genCfg: Record<string, unknown> = { ...((o.generationConfig as Record<string, unknown>) || {}) };
    for (const k of FORBIDDEN_04_KEYS) delete genCfg[k];
    const contents = (o.contents as Array<Record<string, unknown>>).map(c => {
      const rawParts = Array.isArray(c && c.parts)
        ? (c.parts as Array<Record<string, unknown>>).map(p => ({ text: String((p && p.text) || '') }))
        : [{ text: flattenProviderContent(c && c.content) }];
      const mergedParts =
        rawParts.length > 1
          ? [{ text: rawParts.map(p => p.text).join('') }]
          : rawParts.length
            ? rawParts
            : [{ text: '' }];
      return {
        role: c && c.role === 'assistant' ? 'model' : c && c.role ? String(c.role) : 'user',
        parts: mergedParts,
      };
    });
    const gemReq: Record<string, unknown> = {};
    if (o.systemInstruction) gemReq.systemInstruction = o.systemInstruction;
    gemReq.contents = contents;
    if (Object.keys(genCfg).length) gemReq.generationConfig = genCfg;
    return { fam, model: cleanModel, conv_id: convId, is_one_shot: isOneShot, is_terminal_tail: isTerminalTail, timeout_ms: PROVIDER_TIMEOUT_MS, req_body: gemReq };
  }

  const msgs = Array.isArray(o.messages) ? (o.messages as Array<Record<string, unknown>>) : [];
  const sysParts: string[] = [];
  const contents: Array<{ role: string; parts: Array<{ text: string }> }> = [];
  for (const m of msgs) {
    if (!m) continue;
    const txt = flattenProviderContent(m.content);
    if (m.role === 'system') {
      if (txt) sysParts.push(txt);
      continue;
    }
    const gRole = m.role === 'assistant' || m.role === 'model' ? 'model' : 'user';
    if (contents.length && contents[contents.length - 1].role === gRole) {
      // Rev 42 bug45137_1: merge consecutive same-role messages into a single { text } part per turn
      const prevPart = contents[contents.length - 1].parts[0];
      if (prevPart) {
        prevPart.text = prevPart.text && txt ? `${prevPart.text}\n\n${txt}` : (prevPart.text || txt);
      } else {
        contents[contents.length - 1].parts.push({ text: txt });
      }
    } else {
      contents.push({ role: gRole, parts: [{ text: txt }] });
    }
  }
  if (!contents.length) contents.push({ role: 'user', parts: [{ text: '' }] });
  if (contents[0].role !== 'user') contents.unshift({ role: 'user', parts: [{ text: '(continue)' }] });
  const genCfg: Record<string, unknown> = {};
  if (typeof o.temperature === 'number') genCfg.temperature = o.temperature;
  const maxTok = o.max_completion_tokens != null ? o.max_completion_tokens : o.max_tokens;
  if (maxTok != null) genCfg.maxOutputTokens = maxTok;
  const respFmt = o.response_format as Record<string, unknown> | undefined;
  if (respFmt && respFmt.type === 'json_object') genCfg.responseMimeType = 'application/json';
  const gemReq: Record<string, unknown> = {};
  if (sysParts.length) gemReq.systemInstruction = { parts: [{ text: sysParts.join('\n\n') }] };
  gemReq.contents = contents;
  if (Object.keys(genCfg).length) gemReq.generationConfig = genCfg;
  return { fam, model: cleanModel, conv_id: convId, is_one_shot: isOneShot, is_terminal_tail: isTerminalTail, timeout_ms: PROVIDER_TIMEOUT_MS, req_body: gemReq };
}

export interface GeminiHopResponse {
  error?: unknown;
  text?: string;
  finishReason?: string;
  serviceTier?: string;
  model?: string;
  modelVersion?: string;
  responseId?: string;
  continuationToken?: string;
  cost_usd?: number;
  usageMetadata?: {
    promptTokenCount?: number;
    cachedContentTokenCount?: number;
    candidatesTokenCount?: number;
    thoughtsTokenCount?: number;
    totalTokenCount?: number;
    serviceTier?: string;
  };
  candidates?: Array<{
    content?: { role?: string; parts?: Array<{ thought?: boolean; text?: string }> };
    finishReason?: string;
    continuationToken?: string;
    index?: number;
  }>;
}

export interface GeminiLongDecodeMeta {
  hops: number;
  hop_cap: number;
  token_cap: number;
  truncated_by_hop_cap: boolean;
  truncated_by_token_cap: boolean;
  truncated_by_hop_error?: boolean;
  error_on_hop?: number;
  partial_text_len?: number;
  hop_error?: string;
  final_finish_reason: string;
}

export interface GeminiHopReduced {
  text: string;
  finish_reason: string;
  raw_finish_reason: string;
  hops: number;
  truncated_by_hop_cap: boolean;
  truncated_by_token_cap: boolean;
  truncated_by_hop_error: boolean;
  hop_error?: string;
  long_decode?: GeminiLongDecodeMeta;
  prompt_tokens: number;
  output_tokens: number;
  completion_tokens: number;
  cached_tokens: number;
  thoughts_tokens: number;
  serviceTier?: string;
  usageMetadata: {
    promptTokenCount: number;
    cachedContentTokenCount: number;
    candidatesTokenCount: number;
    thoughtsTokenCount: number;
    totalTokenCount: number;
    serviceTier?: string;
  };
  cost_usd: number;
  model?: string;
  modelVersion?: string;
  responseId?: string;
}

/**
 * Pure TypeScript port of live Rev 41..49 `Gemini Hop Collect` + `Normalize` (`MAX_HOPS=4`, `MAX_OUT_TOKENS=262144`).
 */
export function reduceGeminiHops(hops: GeminiHopResponse[], baseModel?: string): GeminiHopReduced {
  const textParts: string[] = [];
  let promptTok = 0;
  let cachedTok = 0;
  let candTok = 0;
  let thoughtTok = 0;
  let totalTokSum = 0;
  let serviceTier: string | undefined;
  let costSum = 0;
  let lastModel = baseModel;
  let lastModelVersion: string | undefined;
  let lastRespId: string | undefined;
  let count = 0;
  let truncatedByHopCap = false;
  let truncatedByTokenCap = false;
  let truncatedByHopError = false;
  let hopError: string | undefined;
  let finalFr = 'stop';
  let rawFinalFr = 'STOP';

  for (const resp of hops || []) {
    count++;
    const u = resp?.usageMetadata;
    if (u) {
      const p = Number(u.promptTokenCount || 0);
      const c = Number(u.candidatesTokenCount || 0);
      const th = Number(u.thoughtsTokenCount || 0);
      promptTok += p;
      cachedTok += Number(u.cachedContentTokenCount || 0);
      candTok += c;
      thoughtTok += th;
      totalTokSum += Number(u.totalTokenCount || 0) || (p + c + th);
      if (typeof u.serviceTier === 'string' && u.serviceTier.trim()) {
        serviceTier = u.serviceTier;
      }
    }
    if (typeof resp?.serviceTier === 'string' && resp.serviceTier.trim()) {
      serviceTier = resp.serviceTier;
    }
    if (typeof resp?.cost_usd === 'number' && Number.isFinite(resp.cost_usd)) {
      costSum += resp.cost_usd;
    }
    if (resp?.error) {
      truncatedByHopError = true;
      const rawErr = resp.error;
      const eo = rawErr && typeof rawErr === 'object' ? (rawErr as Record<string, unknown>) : null;
      const errMsg = typeof rawErr === 'string'
        ? rawErr
        : String((eo && (eo.message || eo.description || eo.status || eo.statusCode || eo.code)) || JSON.stringify(rawErr));
      const errCode = eo ? (eo.statusCode || eo.status || eo.code || null) : null;
      hopError = `${errCode && !errMsg.includes(String(errCode)) ? `${String(errCode)}: ` : ''}${errMsg}`.slice(0, 200);
      finalFr = 'length';
      rawFinalFr = 'MAX_TOKENS';
      break;
    }
    if (resp?.model) lastModel = resp.model;
    if (resp?.modelVersion) {
      lastModelVersion = resp.modelVersion;
      if (!lastModel) lastModel = resp.modelVersion;
    }
    if (resp?.responseId) lastRespId = resp.responseId;
    const c0 = Array.isArray(resp?.candidates) ? resp.candidates[0] : undefined;
    const parts = Array.isArray(c0?.content?.parts) ? c0!.content!.parts! : [];
    const vis = parts.length
      ? parts.filter(p => p && !p.thought && typeof p.text === 'string').map(p => p.text!).join('')
      : typeof resp?.text === 'string'
        ? resp.text
        : '';
    if (vis) textParts.push(vis);

    const rawFinishVal = c0?.finishReason || resp?.finishReason;
    const frRaw = rawFinishVal ? String(rawFinishVal).toUpperCase() : 'STOP';
    const tok =
      (typeof resp?.continuationToken === 'string' && resp.continuationToken) ||
      (typeof c0?.continuationToken === 'string' && c0.continuationToken) ||
      '';
    const accOut = candTok + thoughtTok;
    const wantsContinue = frRaw === 'CONTINUATION' && tok.length > 0;
    const hitHopCap = wantsContinue && count >= GEMINI_MAX_HOPS;
    const hitTokenCap = wantsContinue && accOut >= GEMINI_MAX_OUT_TOKENS;

    if (wantsContinue && !hitHopCap && !hitTokenCap) {
      finalFr = 'length';
      rawFinalFr = frRaw;
      continue;
    }
    if (hitHopCap) truncatedByHopCap = true;
    if (hitTokenCap) truncatedByTokenCap = true;
    rawFinalFr = frRaw || 'STOP';
    finalFr = frRaw === 'CONTINUATION' || frRaw === 'MAX_TOKENS' ? 'length' : frRaw.toLowerCase();
    break;
  }

  const combinedText = textParts.join('');
  let longDecode: GeminiLongDecodeMeta | undefined;
  if (truncatedByHopError) {
    longDecode = {
      hops: count,
      hop_cap: GEMINI_MAX_HOPS,
      token_cap: GEMINI_MAX_OUT_TOKENS,
      truncated_by_hop_cap: false,
      truncated_by_token_cap: false,
      truncated_by_hop_error: true,
      error_on_hop: count,
      partial_text_len: combinedText.length,
      hop_error: hopError,
      final_finish_reason: 'MAX_TOKENS',
    };
  } else if (count > 1 || truncatedByHopCap || truncatedByTokenCap) {
    longDecode = {
      hops: count,
      hop_cap: GEMINI_MAX_HOPS,
      token_cap: GEMINI_MAX_OUT_TOKENS,
      truncated_by_hop_cap: truncatedByHopCap,
      truncated_by_token_cap: truncatedByTokenCap,
      final_finish_reason: rawFinalFr || 'STOP',
    };
  }

  return {
    text: combinedText,
    finish_reason: finalFr,
    raw_finish_reason: rawFinalFr,
    hops: count,
    truncated_by_hop_cap: truncatedByHopCap,
    truncated_by_token_cap: truncatedByTokenCap,
    truncated_by_hop_error: truncatedByHopError,
    ...(hopError ? { hop_error: hopError } : {}),
    ...(longDecode ? { long_decode: longDecode } : {}),
    prompt_tokens: promptTok,
    output_tokens: candTok + thoughtTok,
    completion_tokens: candTok + thoughtTok,
    cached_tokens: cachedTok,
    thoughts_tokens: thoughtTok,
    ...(serviceTier ? { serviceTier } : {}),
    usageMetadata: {
      promptTokenCount: promptTok,
      cachedContentTokenCount: cachedTok,
      candidatesTokenCount: candTok,
      thoughtsTokenCount: thoughtTok,
      totalTokenCount: totalTokSum || (promptTok + candTok + thoughtTok),
      ...(serviceTier ? { serviceTier } : {}),
    },
    cost_usd: Number(costSum.toFixed(10)),
    ...(lastModel ? { model: lastModel } : {}),
    ...(lastModelVersion ? { modelVersion: lastModelVersion } : {}),
    ...(lastRespId ? { responseId: lastRespId } : {}),
  };
}
