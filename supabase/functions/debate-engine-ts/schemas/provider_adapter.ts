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
  | 'mimo';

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

  if (Array.isArray(r.choices) && r.choices[0] && typeof r.choices[0] === 'object') {
    const msg = (r.choices[0] as Record<string, unknown>).message as Record<string, unknown> | undefined;
    if (msg && typeof msg.content === 'string') {
      try {
        return { ok: true, payload: JSON.parse(msg.content) };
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
  /^(?:synthesis|diagnostic|accept(?:_return)?|lazy_accept_[a-z0-9_]+|r2_lazy_accept_[a-z0-9_]+|judge_contradiction|close_retry)$/;

const TERMINAL_TAIL_STAGE_RE =
  /^(?:(?:alt_|r2_alt_)?late_gate|fum|sj_reask|qr_follow_ask|qr_retry_ask|qr_answer_[dc]|qr_follow_[dc]|(?:alt_|r2_alt_)?reread|(?:alt_|r2_alt_)?je(?:_retry|_resend)?|enf_(?:retry|resend))$/;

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

  // Rule 3: align last non-empty block TTL with topCc when present
  if (topCc && Array.isArray(msgs) && msgs.length) {
    let finalB: Record<string, unknown> | null = null;
    for (let mi = msgs.length - 1; mi >= 0 && !finalB; mi--) {
      const m = msgs[mi];
      if (!m || !Array.isArray(m.content)) continue;
      for (let bi = m.content.length - 1; bi >= 0; bi--) {
        const b = m.content[bi] as Record<string, unknown>;
        if (b && typeof b === 'object' && (typeof b.text !== 'string' || b.text.length > 0)) {
          finalB = b;
          break;
        }
      }
    }
    if (finalB && finalB.cache_control && ttlRank(finalB.cache_control) !== topRank) {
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

  // Rule 1: cap explicit breakpoints (max 3 if topCc active, else 4)
  const maxExplicit = topCc ? 3 : 4;
  if (refs.length > maxExplicit) {
    const toolRefs = refs.filter(r => r.kind === 'tools');
    const sysRefs = refs.filter(r => r.kind === 'sys').slice(0, 3);
    const msgRefs = refs.filter(r => r.kind === 'msg');
    const keep = new Set<Ref>();
    for (const r of toolRefs) if (keep.size < maxExplicit) keep.add(r);
    for (const r of sysRefs) if (keep.size < maxExplicit) keep.add(r);
    for (let i = msgRefs.length - 1; i >= 0 && keep.size < maxExplicit; i--) keep.add(msgRefs[i]);
    for (const r of refs) {
      if (!keep.has(r)) delete r.b.cache_control;
    }
  }
}

export interface SanitizeProviderRequestInput {
  fam: ProviderFamily;
  model: string;
  stage?: string;
  cache_key?: string | null;
  conv_id?: string | null;
  body: Record<string, unknown>;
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
  'budget_tokens',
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
  if (fam === 'deepseek') return m.replace(/^deepseek\//i, '');
  if (fam === 'mimo') return m.replace(/^xiaomi\//i, '');
  if (fam === 'qwen') return m.replace(/^qwen\//i, '');
  if (fam === 'meta') return m.replace(/^meta\//i, '');
  return m;
}

/**
 * Pure TypeScript port of live Rev 43 v3 `BUG-45270-2` (`WALL-14278` Condition 6, strict `meta/`-only):
 * - Default (`includeOpenAI: false`, matching `LIB[3260]`, `Build Synthesis`, `Build Independent Verdict`,
 *   `Build Diagnostic Prompt`): marks string `role === 'system'` message with
 *   `cache_control: { type: 'ephemeral' }` for `meta|google|qwen` only.
 * - `includeOpenAI: true` (matching `Early Alternate Build` L7): for `meta|google|qwen|openai`,
 *   marks ONLY the longest string `role === 'user'` message `k` with `cache_control: { type: 'ephemeral' }`
 *   (leaving `system` untouched).
 * Does NOT touch `anthropic/`.
 */
export function applyOpenRouterCacheControl(
  model: string,
  body: Record<string, unknown>,
  opts: { includeOpenAI?: boolean } = {},
): Record<string, unknown> {
  const o = JSON.parse(JSON.stringify(body || {})) as Record<string, unknown>;
  if (!Array.isArray(o.messages)) return o;
  const md = String(model || '');
  const msgs = o.messages as Array<{ role?: string; content?: unknown }>;

  if (opts.includeOpenAI) {
    if (!/^(?:meta|google|qwen|openai)\//.test(md)) return o;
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

  if (!/^(?:meta|google|qwen)\//.test(md)) return o;
  for (const m of msgs) {
    if (m && m.role === 'system' && typeof m.content === 'string') {
      m.content = [{ type: 'text', text: m.content, cache_control: { type: 'ephemeral' } }];
    }
  }
  return o;
}

/**
 * Pure TypeScript port of live Rev 41 + REV41-META-CACHE `Prepare * Request` `sanitizeRequest`.
 */
export function sanitizeProviderRequest(input: SanitizeProviderRequestInput): SanitizeProviderRequestOutput {
  const fam = input.fam;
  const stage = String(input.stage || '');
  const isOneShot = isOneShotStage(stage);
  const isTerminalTail = isTerminalTailStage(stage);
  const convId = String(input.conv_id || '');
  const cacheKey = String(input.cache_key || '');
  const rawModel = String(input.model || input.body?.model || '');
  const cleanModel = stripDirectModelPrefix(fam, rawModel);

  const o = deepStripForbidden04Keys(JSON.parse(JSON.stringify(input.body || {}))) as Record<string, unknown>;
  const req: Record<string, unknown> = { ...o, model: cleanModel };

  // OpenAI direct (live Prepare Direct Request L197-199)
  if (fam === 'openai') {
    const rawCk = String(cacheKey || o.prompt_cache_key || convId || `odv1:${stage || 'call'}`);
    req.prompt_cache_key = rawCk.slice(0, 64);
    req.prompt_cache_retention = '24h';
    return { fam, model: cleanModel, conv_id: convId, is_one_shot: isOneShot, is_terminal_tail: isTerminalTail, timeout_ms: PROVIDER_TIMEOUT_MS, req_body: req };
  }

  // Meta direct (REV41-META-CACHE)
  if (fam === 'meta') {
    const rawCk = String(cacheKey || o.prompt_cache_key || convId || `odv1:${stage || 'call'}`);
    req.prompt_cache_key = rawCk.slice(0, 64);
    req.prompt_cache_retention = '24h';
    return { fam, model: cleanModel, conv_id: convId, is_one_shot: isOneShot, is_terminal_tail: isTerminalTail, timeout_ms: PROVIDER_TIMEOUT_MS, req_body: req };
  }

  // Grok / DeepSeek / MiMo / Qwen direct
  if (fam === 'grok' || fam === 'deepseek' || fam === 'mimo' || fam === 'qwen') {
    delete req.prompt_cache_key;
    delete req.prompt_cache_retention;
    const outConvId = fam === 'grok' ? String(cacheKey || convId || '') : convId;
    return { fam, model: cleanModel, conv_id: outConvId, is_one_shot: isOneShot, is_terminal_tail: isTerminalTail, timeout_ms: PROVIDER_TIMEOUT_MS, req_body: req };
  }

  // Anthropic direct
  if (fam === 'anthropic') {
    const cc: CacheControlSpec = { type: 'ephemeral', ttl: '1h' };
    delete req.prompt_cache_key;
    delete req.prompt_cache_retention;
    const msgsIn = Array.isArray(o.messages) ? (o.messages as Array<{ role?: string; content?: unknown }>) : [];
    const hasBaseSys = o.system !== undefined && o.system !== null && o.system !== '';
    const extraSys: string[] = [];
    const cleanedMsgs: Array<{ role: string; content: unknown }> = [];

    for (const m of msgsIn) {
      if (!m || typeof m !== 'object') continue;
      if (m.role === 'system') {
        const txt = typeof m.content === 'string'
          ? m.content
          : Array.isArray(m.content)
            ? (m.content as Array<{ text?: string }>).map(b => b?.text || '').join('\n')
            : '';
        if (hasBaseSys) {
          if (txt) cleanedMsgs.push({ role: 'user', content: [{ type: 'text', text: txt }] });
        } else if (txt) {
          extraSys.push(txt);
        }
        continue;
      }
      if (Array.isArray(m.content)) {
        const blocks = (m.content as Array<Record<string, unknown>>).map(b => {
          const nb = b && typeof b === 'object' ? { ...b } : { type: 'text', text: String(b ?? '') };
          if (isOneShot && nb.cache_control) delete nb.cache_control;
          return nb;
        });
        cleanedMsgs.push({ role: String(m.role || 'user'), content: blocks });
      } else {
        cleanedMsgs.push({ role: String(m.role || 'user'), content: m.content });
      }
    }

    let sysOut: Array<Record<string, unknown>> | undefined;
    if (Array.isArray(o.system)) {
      sysOut = (o.system as Array<Record<string, unknown>>).map(b => ({ ...b }));
      if (!isOneShot && !isTerminalTail && sysOut.length && !sysOut.some(b => b.cache_control)) {
        sysOut[sysOut.length - 1].cache_control = { ...cc };
      }
    } else if (typeof o.system === 'string' && o.system) {
      sysOut = (isOneShot || isTerminalTail)
        ? [{ type: 'text', text: o.system }]
        : [{ type: 'text', text: o.system, cache_control: { ...cc } }];
    } else if (extraSys.length) {
      const st = extraSys.join('\n\n');
      sysOut = (isOneShot || isTerminalTail)
        ? [{ type: 'text', text: st }]
        : [{ type: 'text', text: st, cache_control: { ...cc } }];
    }

    let toolsOut: Array<Record<string, unknown>> | null = Array.isArray(o.tools)
      ? (o.tools as Array<Record<string, unknown>>).map(t => ({ ...t }))
      : null;

    if (isOneShot) {
      if (sysOut) sysOut.forEach(b => delete b.cache_control);
      if (toolsOut) toolsOut.forEach(t => delete t.cache_control);
      delete req.cache_control;
    }

    if (isTerminalTail) {
      const hasAnyMark =
        Boolean(sysOut && sysOut.some(b => b.cache_control)) ||
        cleanedMsgs.some(m => Array.isArray(m.content) && (m.content as Array<Record<string, unknown>>).some(b => b.cache_control)) ||
        Boolean(toolsOut && toolsOut.some(t => t.cache_control));
      if (!hasAnyMark && sysOut && sysOut.length) {
        sysOut[sysOut.length - 1].cache_control = { ...cc };
      }
    }

    const topCc = (isOneShot || isTerminalTail) ? null : { ...cc };
    sanitizeAnthropicBreakpoints(sysOut ?? null, cleanedMsgs, topCc, toolsOut);
    if (sysOut !== undefined) req.system = sysOut;
    if (toolsOut !== null) req.tools = toolsOut;
    req.messages = cleanedMsgs;
    if (topCc) req.cache_control = topCc;
    else delete req.cache_control;

    return { fam, model: cleanModel, conv_id: convId, is_one_shot: isOneShot, is_terminal_tail: isTerminalTail, timeout_ms: PROVIDER_TIMEOUT_MS, req_body: req };
  }

  // OpenRouter
  if (fam === 'openrouter') {
    delete req.prompt_cache_key;
    delete req.prompt_cache_retention;
    if (!req.session_id) {
      const sk = String(cacheKey || convId || '');
      if (sk) req.session_id = sk.slice(0, 64);
    }
    const ignoreList = Array.isArray(input.azure_ignore_models) ? input.azure_ignore_models : [];
    if (ignoreList.includes(cleanModel)) {
      req.provider = { ignore: ['azure'] };
    }
    if (/^anthropic\//i.test(cleanModel)) {
      const orCc: CacheControlSpec = { type: 'ephemeral', ttl: '1h' };
      const msgs = Array.isArray(req.messages) ? (req.messages as Array<{ role?: string; content?: unknown }>) : [];
      const toolsArr = Array.isArray(req.tools) ? (req.tools as Array<Record<string, unknown>>) : null;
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
                m.content = [{ type: 'text', text: m.content, cache_control: { ...orCc } }];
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
        if (Array.isArray(req.system)) {
          (req.system as Array<Record<string, unknown>>).forEach(b => { if (b && typeof b === 'object' && b.cache_control) b.cache_control = { ...orCc }; });
        }
        for (const m of msgs) {
          if (m && Array.isArray(m.content)) {
            (m.content as Array<Record<string, unknown>>).forEach(b => { if (b && typeof b === 'object' && b.cache_control) b.cache_control = { ...orCc }; });
          }
        }
        if (toolsArr) toolsArr.forEach(t => { if (t && typeof t === 'object' && t.cache_control) t.cache_control = { ...orCc }; });
        const topCc: CacheControlSpec = { ...orCc };
        sanitizeAnthropicBreakpoints(Array.isArray(req.system) ? (req.system as Array<Record<string, unknown>>) : null, msgs, topCc, toolsArr);
        req.cache_control = topCc;
      }
    } else if (/^(?:meta|qwen|google)\//i.test(cleanModel) && !isOneShot) {
      const msgs = Array.isArray(req.messages) ? (req.messages as Array<{ role?: string; content?: unknown }>) : [];
      let longestIdx = -1;
      let longestLen = -1;
      msgs.forEach((m, idx) => {
        if (!m) return;
        if (m.role === 'system' && typeof m.content === 'string') {
          m.content = [{ type: 'text', text: m.content, cache_control: { type: 'ephemeral' } }];
        } else if (m.role === 'user') {
          const len = typeof m.content === 'string'
            ? m.content.length
            : Array.isArray(m.content)
              ? (m.content as Array<{ text?: string }>).reduce((a, b) => a + String(b?.text || '').length, 0)
              : 0;
          if (len > longestLen) {
            longestLen = len;
            longestIdx = idx;
          }
        }
      });
      if (longestIdx >= 0) {
        const lm = msgs[longestIdx];
        if (typeof lm.content === 'string') {
          lm.content = [{ type: 'text', text: lm.content, cache_control: { type: 'ephemeral' } }];
        } else if (Array.isArray(lm.content) && lm.content.length) {
          const last = lm.content[lm.content.length - 1] as Record<string, unknown>;
          if (last && typeof last === 'object' && !last.cache_control) {
            last.cache_control = { type: 'ephemeral' };
          }
        }
      }
    }
    return { fam, model: cleanModel, conv_id: convId, is_one_shot: isOneShot, is_terminal_tail: isTerminalTail, timeout_ms: PROVIDER_TIMEOUT_MS, req_body: req };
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
      contents[contents.length - 1].parts[0].text += txt;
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
  model?: string;
  modelVersion?: string;
  responseId?: string;
  cost_usd?: number;
  usageMetadata?: {
    promptTokenCount?: number;
    cachedContentTokenCount?: number;
    candidatesTokenCount?: number;
    thoughtsTokenCount?: number;
    totalTokenCount?: number;
  };
  candidates?: Array<{
    content?: { role?: string; parts?: Array<{ thought?: boolean; text?: string }> };
    finishReason?: string;
    continuationToken?: string;
    index?: number;
  }>;
}

export interface GeminiHopReduced {
  text: string;
  finish_reason: string;
  hops: number;
  truncated_by_hop_cap: boolean;
  truncated_by_token_cap: boolean;
  truncated_by_hop_error: boolean;
  hop_error?: string;
  usageMetadata: {
    promptTokenCount: number;
    cachedContentTokenCount: number;
    candidatesTokenCount: number;
    thoughtsTokenCount: number;
    totalTokenCount: number;
  };
  cost_usd: number;
  model?: string;
  responseId?: string;
}

/**
 * Pure TypeScript port of live Rev 41 `Gemini Hop Collect` + `Normalize` (`MAX_HOPS=4`, `MAX_OUT_TOKENS=262144`).
 */
export function reduceGeminiHops(hops: GeminiHopResponse[], baseModel?: string): GeminiHopReduced {
  const textParts: string[] = [];
  let promptTok = 0;
  let cachedTok = 0;
  let candTok = 0;
  let thoughtTok = 0;
  let costSum = 0;
  let lastModel = baseModel;
  let lastRespId: string | undefined;
  let count = 0;
  let truncatedByHopCap = false;
  let truncatedByTokenCap = false;
  let truncatedByHopError = false;
  let hopError: string | undefined;
  let finalFr = 'STOP';

  for (const resp of hops || []) {
    count++;
    const u = resp?.usageMetadata;
    if (u) {
      promptTok += Number(u.promptTokenCount || 0);
      cachedTok += Number(u.cachedContentTokenCount || 0);
      candTok += Number(u.candidatesTokenCount || 0);
      thoughtTok += Number(u.thoughtsTokenCount || 0);
    }
    if (typeof resp?.cost_usd === 'number' && Number.isFinite(resp.cost_usd)) {
      costSum += resp.cost_usd;
    }
    if (resp?.error) {
      truncatedByHopError = true;
      hopError = typeof resp.error === 'string' ? resp.error : JSON.stringify(resp.error).slice(0, 200);
      finalFr = 'length';
      break;
    }
    if (resp?.model) lastModel = resp.model;
    if (resp?.responseId) lastRespId = resp.responseId;
    const c0 = Array.isArray(resp?.candidates) ? resp.candidates[0] : undefined;
    const parts = Array.isArray(c0?.content?.parts) ? c0!.content!.parts! : [];
    const vis = parts.filter(p => p && !p.thought && typeof p.text === 'string').map(p => p.text!).join('');
    if (vis) textParts.push(vis);

    const frRaw = c0?.finishReason ? String(c0.finishReason).toUpperCase() : 'STOP';
    const tok = typeof c0?.continuationToken === 'string' ? c0.continuationToken : '';
    const accOut = candTok + thoughtTok;
    const wantsContinue = frRaw === 'CONTINUATION' && tok.length > 0;
    const hitHopCap = wantsContinue && count >= GEMINI_MAX_HOPS;
    const hitTokenCap = wantsContinue && accOut >= GEMINI_MAX_OUT_TOKENS;

    if (wantsContinue && !hitHopCap && !hitTokenCap) {
      finalFr = 'length';
      continue;
    }
    if (hitHopCap) truncatedByHopCap = true;
    if (hitTokenCap) truncatedByTokenCap = true;
    finalFr = frRaw === 'CONTINUATION' || frRaw === 'MAX_TOKENS' ? 'length' : frRaw.toLowerCase();
    break;
  }

  return {
    text: textParts.join(''),
    finish_reason: finalFr,
    hops: count,
    truncated_by_hop_cap: truncatedByHopCap,
    truncated_by_token_cap: truncatedByTokenCap,
    truncated_by_hop_error: truncatedByHopError,
    ...(hopError ? { hop_error: hopError } : {}),
    usageMetadata: {
      promptTokenCount: promptTok,
      cachedContentTokenCount: cachedTok,
      candidatesTokenCount: candTok,
      thoughtsTokenCount: thoughtTok,
      totalTokenCount: promptTok + candTok + thoughtTok,
    },
    cost_usd: Number(costSum.toFixed(10)),
    ...(lastModel ? { model: lastModel } : {}),
    ...(lastRespId ? { responseId: lastRespId } : {}),
  };
}
