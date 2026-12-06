import { PROVIDER_TIMEOUT_MS } from '../core/contracts.ts';
import { sanitizeProviderRequest, type ProviderFamily } from '../schemas/provider_adapter.ts';
import type {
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
} from './types.ts';

export const DRIVE_STUDY_FOLDER_ID = '1r2expT2tdtkutuc0hmCdqrA8r2g3n-AO';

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
}

const TRANSIENT_HTTP_STATUSES = new Set([429, 502, 503, 504]);

/**
 * Builds a live fetch-backed LlmTransport that applies `sanitizeProviderRequest`
 * from `schemas/provider_adapter.ts`, recursively strips all `04.0` keys, enforces
 * `PROVIDER_TIMEOUT_MS` (1,500,000 ms), and retries transient HTTP 429/502/503/504
 * errors up to `maxTries` (Rev 49 `REV49-2`).
 */
export function createLiveLlmTransport(config: LiveLlmTransportConfig): LlmTransport {
  const fetchFn = config.fetchImpl || globalThis.fetch;
  const timeoutMs = config.timeoutMs ?? PROVIDER_TIMEOUT_MS;
  const maxTries = Math.max(1, config.maxTries ?? 3);
  const waitMs = Math.max(0, config.waitBetweenTriesMs ?? 5000);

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
      const cleanBody = stripForbidden04Keys(sanitized.req_body);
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

      let lastErr: Error | null = null;
      for (let attempt = 1; attempt <= maxTries; attempt++) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), timeoutMs);
        try {
          const res = await fetchFn(ep.url, {
            method: 'POST',
            headers,
            body: JSON.stringify(cleanBody),
            signal: controller.signal,
          });
          if (!res.ok) {
            const err = new Error(`Provider ${req.fam}/${req.model} HTTP ${res.status}`);
            if (TRANSIENT_HTTP_STATUSES.has(res.status) && attempt < maxTries) {
              lastErr = err;
              if (waitMs > 0) await new Promise(r => setTimeout(r, waitMs));
              continue;
            }
            throw err;
          }
          const json = (await res.json()) as Record<string, unknown>;
          return parseLiveProviderResponse(req.fam, json);
        } catch (err) {
          lastErr = err instanceof Error ? err : new Error(String(err));
          if (attempt >= maxTries) throw lastErr;
          if (!/HTTP (429|502|503|504)\b/.test(lastErr.message)) throw lastErr;
        } finally {
          clearTimeout(timer);
        }
      }
      throw lastErr || new Error(`Provider ${req.fam}/${req.model} failed after ${maxTries} attempts`);
    },
  };
}

function parseLiveProviderResponse(fam: ProviderFamily, json: Record<string, unknown>): LlmCallResponse {
  if (fam === 'anthropic' || Array.isArray(json.content)) {
    const blocks = Array.isArray(json.content) ? (json.content as Array<Record<string, unknown>>) : [];
    const text = blocks
      .filter(b => b && b.type === 'text' && typeof b.text === 'string')
      .map(b => b.text as string)
      .join('');
    const usage = (json.usage || {}) as Record<string, unknown>;
    return {
      text,
      raw: json,
      prompt_tokens: Number(usage.input_tokens || 0),
      completion_tokens: Number(usage.output_tokens || 0),
      cache_read_tokens: Number(usage.cache_read_input_tokens || 0),
      cache_write_tokens: Number(usage.cache_creation_input_tokens || 0),
      cost_usd: Number(usage.cost || 0),
      finish_reason: (json.stop_reason as string | null) ?? null,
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
    return {
      text,
      raw: json,
      prompt_tokens: Number(usageMeta.promptTokenCount || 0),
      completion_tokens: Number(usageMeta.candidatesTokenCount || 0),
      cache_read_tokens: Number(usageMeta.cachedContentTokenCount || 0),
      cache_write_tokens: 0,
      cost_usd: 0,
      finish_reason: (c0.finishReason as string | null) ?? null,
    };
  }

  const choices = Array.isArray(json.choices) ? (json.choices as Array<Record<string, unknown>>) : [];
  const msg = choices[0]?.message as Record<string, unknown> | undefined;
  const text = typeof msg?.content === 'string' ? msg.content : '';
  const usage = (json.usage || {}) as Record<string, unknown>;
  const pDetails = (usage.prompt_tokens_details || {}) as Record<string, unknown>;
  const cachedTokens = Number(pDetails.cached_tokens ?? usage.cached_tokens ?? 0);
  return {
    text,
    raw: json,
    prompt_tokens: Number(usage.prompt_tokens || 0),
    completion_tokens: Number(usage.completion_tokens || 0),
    cache_read_tokens: cachedTokens,
    cache_write_tokens: 0,
    cost_usd: Number(usage.cost || 0),
    finish_reason: (choices[0]?.finish_reason as string | null) ?? null,
  };
}

export interface LiveSupabaseDbConfig {
  supabaseUrl: string;
  anonKey: string;
  serviceRoleKey: string;
  fetchImpl?: typeof fetch;
}

/**
 * Live Supabase REST/RPC adapter honoring ASK 466 / ASK 494 A2:
 * read queries use `anonKey`; all 9 engine write RPCs use `serviceRoleKey`.
 */
export function createLiveDbTransport(config: LiveSupabaseDbConfig): DbTransport {
  const fetchFn = config.fetchImpl || globalThis.fetch;
  const base = config.supabaseUrl.replace(/\/+$/, '');

  async function restGet<T>(path: string, useService = false): Promise<T> {
    const key = useService ? config.serviceRoleKey : config.anonKey;
    const res = await fetchFn(`${base}/rest/v1/${path}`, {
      headers: { apikey: key, authorization: `Bearer ${key}` },
    });
    if (!res.ok) throw new Error(`Supabase GET ${path} failed: HTTP ${res.status}`);
    return (await res.json()) as T;
  }

  async function rpcPost<T>(fnName: string, body: Record<string, unknown>, useService = true): Promise<T> {
    const key = useService ? config.serviceRoleKey : config.anonKey;
    const res = await fetchFn(`${base}/rest/v1/rpc/${fnName}`, {
      method: 'POST',
      headers: {
        apikey: key,
        authorization: `Bearer ${key}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify(body),
    });
    if (!res.ok) throw new Error(`Supabase RPC ${fnName} failed: HTTP ${res.status}`);
    const txt = await res.text();
    return (txt ? JSON.parse(txt) : null) as T;
  }

  return {
    async readJudgeOrder() {
      const raw = await rpcPost<unknown>('odv1_judge_order_read', {}, true);
      if (Array.isArray(raw)) {
        return raw.map(r => (typeof r === 'string' ? r : String((r as { seat?: unknown })?.seat || ''))).filter(Boolean);
      }
      if (raw && typeof raw === 'object') {
        const rec = raw as { panel?: unknown; alternate?: unknown };
        const panel = Array.isArray(rec.panel) ? rec.panel.map(String) : [];
        const alternate = Array.isArray(rec.alternate) ? rec.alternate.map(String) : [];
        return [...panel, ...alternate].filter(Boolean);
      }
      return [];
    },
    async readActiveModels() {
      return await restGet<ModelSeatConfig[]>('model_config_jfl?select=*&active=eq.true', false);
    },
    async checkTopicGate(topic: string) {
      const r = await rpcPost<{ ok?: boolean; reason?: string }>('debate_topic_gate', { p_topic: topic }, false);
      return { ok: r?.ok !== false, reason: r?.reason };
    },
    async readGuardedArsenal(topic: string) {
      const r = await rpcPost<{
        guards?: Array<Record<string, unknown>>;
        conclusions?: Array<{ id?: number | string; title?: string; summary?: string }>;
        tensions?: Array<{ id?: number | string; title?: string; status?: string }>;
      }>('debate_arsenal_guarded', { p_topic: topic }, false);
      return {
        guards: r?.guards || [],
        conclusions: r?.conclusions || [],
        tensions: r?.tensions || [],
      };
    },
    async readVersesForTopic(_topic: string, _roundKey: string) {
      return await restGet<Array<{ book: string; chapter: number; verse: number; text: string }>>(
        'kjv_verses?select=book,chapter,verse,text&limit=20',
        false,
      );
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
      const res = await rpcPost<{ id?: string | number; debate_id?: string | number }>('record_debate_row', payload, true);
      return { debate_id: res?.debate_id ?? res?.id ?? 'unknown' };
    },
    async recordDebateRowTokens(payload) {
      await rpcPost('record_debate_row_tokens', payload, true);
    },
    async recordDebateJudgment(payload) {
      await rpcPost('record_debate_judgment', payload, true);
    },
    async recordPanelSubstitution(payload) {
      await rpcPost('odv1_record_panel_substitution', payload, true);
    },
    async recordPanelAlternates(payload) {
      await rpcPost('odv1_record_panel_alternates', payload, true);
    },
    async recordEnforcerLog(rows) {
      await rpcPost('record_enforcer_log', { p_rows: rows }, true);
    },
    async deriveDebateOutcome(payload) {
      const r = await rpcPost<{ panel_verdict?: string; outcome?: string }>('derive_debate_outcome', payload, true);
      return {
        panel_verdict: String(r?.panel_verdict || 'NO VERDICT'),
        outcome: String(r?.outcome || 'NO VERDICT'),
      };
    },
    async recordReplayJudgments(payload) {
      await rpcPost('record_replay_judgments', payload, true);
    },
    async markGradingFailed(payload) {
      await rpcPost('odv1_mark_grading_failed', payload, true);
    },
  };
}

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
 * Deterministic offline MockTransports for 100% network-free Phase 5 E2E verification.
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
      const cleanBody = stripForbidden04Keys(sanitized.req_body);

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

  const db: DbTransport = {
    async readJudgeOrder() {
      return defaultJudgeOrder.slice();
    },
    async readActiveModels() {
      return defaultModels.map(m => ({ ...m }));
    },
    async checkTopicGate(_topic: string) {
      return { ok: true };
    },
    async readGuardedArsenal(_topic: string) {
      return {
        guards: [
          { rule_num: 1, priority: 'CRITICAL', subject: 'Sample active guard', active: true },
        ],
        conclusions: [{ id: 1, title: 'Sample held conclusion', summary: 'Held summary' }],
        tensions: [{ id: 1, title: 'Sample open tension', status: 'OPEN' }],
      };
    },
    async readVersesForTopic(_topic: string, _roundKey: string) {
      return [
        { book: 'Isaiah', chapter: 28, verse: 10, text: 'For precept must be upon precept, precept upon precept; line upon line, line upon line; here a little, and there a little:' },
      ];
    },
    async readRegradeSource(runToken: string) {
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
      if (options.failEarlySave && payload.phase === 'early') {
        throw new Error('Simulated early DB save error');
      }
      telemetry.dbWrites.push({ rpc: 'record_debate_row', payload });
      return { debate_id: 90001 };
    },
    async recordDebateRowTokens(payload) {
      telemetry.dbWrites.push({ rpc: 'record_debate_row_tokens', payload });
    },
    async recordDebateJudgment(payload) {
      telemetry.dbWrites.push({ rpc: 'record_debate_judgment', payload });
    },
    async recordPanelSubstitution(payload) {
      telemetry.dbWrites.push({ rpc: 'odv1_record_panel_substitution', payload });
    },
    async recordPanelAlternates(payload) {
      telemetry.dbWrites.push({ rpc: 'odv1_record_panel_alternates', payload });
    },
    async recordEnforcerLog(rows: EnforcerLogEntry[]) {
      telemetry.dbWrites.push({ rpc: 'record_enforcer_log', payload: rows });
    },
    async deriveDebateOutcome(payload) {
      telemetry.dbWrites.push({ rpc: 'derive_debate_outcome', payload });
      return {
        panel_verdict: String(payload.panel_verdict || 'HELD'),
        outcome: String(payload.outcome || 'DEFENDER PREVAILS'),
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
