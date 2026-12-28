// Offline in-process PostgreSQL test database for the Debate Simulator.
// Implements the complete write half of DbTransport (commit 425793367) and
// CheckpointStore over local @electric-sql/pglite loaded with material/save_schema.sql.
// Strictly refuses any external network address, URL, socket, or remote host.

import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';
import { performance } from 'node:perf_hooks';
import { PGlite } from '@electric-sql/pglite';

const HERE = dirname(fileURLToPath(import.meta.url));
export const SIM_ROOT = resolve(HERE, '..');
export const SAVE_SCHEMA_PATH = join(SIM_ROOT, 'material', 'save_schema.sql');
export const DEFAULT_STATEMENT_TIMEOUT_MS = 8000;
export const DEFAULT_LOCK_TIMEOUT_MS = 8000;
export const TIMING_DISCLAIMER =
  'local in-process timing is not live server speed; passing here does not prove the live save fits inside 8 seconds';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const FORBIDDEN_OPTION_KEYS = new Set([
  'url',
  'uri',
  'supabaseUrl',
  'supabase_url',
  'connectionString',
  'connection_string',
  'dsn',
  'host',
  'hostname',
  'port',
  'socket',
  'socketPath',
  'socket_path',
  'endpoint',
  'remote',
  'pgUrl',
  'databaseUrl',
  'DATABASE_URL',
  'serviceRoleKey',
  'service_role_key',
  'anonKey',
  'apiKey',
]);

const ANY_URI_SCHEME_RE = /^[a-z][a-z0-9+.-]*:\/\//i;
const UNC_OR_NET_PATH_RE = /^(?:\\\\|\/\/)/;
const HOST_PORT_RE = /^(?:\[[^\]]+\]|[a-z0-9.-]+):\d{2,5}(?:\/|$)/i;
const IPV6_BRACKET_RE = /^\[[0-9a-f:.]+\](?::\d{1,5})?(?:\/|$)/i;

export class ExternalAddressRefusedError extends Error {
  readonly code = 'SIM_EXTERNAL_ADDRESS_REFUSED';
  constructor(reason: string) {
    super(`TESTDB REFUSED EXTERNAL ADDRESS: ${reason}`);
    this.name = 'ExternalAddressRefusedError';
  }
}

export class StatementTimeoutError extends Error {
  readonly code = '57014';
  readonly op: string;
  readonly elapsedMs: number;
  readonly limitMs: number;
  readonly rolledBack: boolean;
  constructor(op: string, elapsedMs: number, limitMs: number, rolledBack = true) {
    super(
      `canceling statement due to statement timeout (${op} took ${elapsedMs.toFixed(1)} ms > ${limitMs} ms limit; rolled_back=${rolledBack})`,
    );
    this.name = 'StatementTimeoutError';
    this.op = op;
    this.elapsedMs = elapsedMs;
    this.limitMs = limitMs;
    this.rolledBack = rolledBack;
  }
}

function checkStringNotExternal(label: string, val: string): void {
  const s = val.trim();
  if (!s || s === 'memory://') return;
  if (ANY_URI_SCHEME_RE.test(s)) {
    throw new ExternalAddressRefusedError(`${label} uses forbidden URI scheme (${s.slice(0, 64)})`);
  }
  if (UNC_OR_NET_PATH_RE.test(s)) {
    throw new ExternalAddressRefusedError(`${label} uses forbidden network share path (${s.slice(0, 64)})`);
  }
  if ((HOST_PORT_RE.test(s) || IPV6_BRACKET_RE.test(s)) && !/^[a-zA-Z]:[\\/]/.test(s)) {
    throw new ExternalAddressRefusedError(`${label} looks like a remote host:port (${s.slice(0, 64)})`);
  }
  if (/\.supabase\.co\b|\bsupabase\.in\b/i.test(s)) {
    throw new ExternalAddressRefusedError(`${label} references a Supabase host`);
  }
}

function scanValueLocalOnly(path: string, val: unknown, seen: Set<object>): void {
  if (val == null) return;
  if (typeof val === 'string') {
    if (path === 'dataDir' || path === 'schemaPath' || path.endsWith('.dataDir') || path.endsWith('.schemaPath')) {
      checkStringNotExternal(path, val);
    } else if (
      (ANY_URI_SCHEME_RE.test(val.trim()) && val.trim() !== 'memory://') ||
      UNC_OR_NET_PATH_RE.test(val.trim()) ||
      ((HOST_PORT_RE.test(val.trim()) || IPV6_BRACKET_RE.test(val.trim())) && !/^[a-zA-Z]:[\\/]/.test(val.trim())) ||
      /\.supabase\.co\b|\bsupabase\.in\b/i.test(val)
    ) {
      throw new ExternalAddressRefusedError(`option "${path}" contains forbidden external address`);
    }
    return;
  }
  if (typeof val !== 'object') return;
  if (seen.has(val)) return;
  seen.add(val);
  if (Array.isArray(val)) {
    for (let i = 0; i < val.length; i++) {
      scanValueLocalOnly(`${path}[${i}]`, val[i], seen);
    }
    return;
  }
  for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
    const childPath = path ? `${path}.${k}` : k;
    if (FORBIDDEN_OPTION_KEYS.has(k) && v !== undefined && v !== null && v !== false && v !== '') {
      throw new ExternalAddressRefusedError(`forbidden remote/network option key "${childPath}"`);
    }
    scanValueLocalOnly(childPath, v, seen);
  }
}

export function assertLocalOnlyTarget(opts?: unknown): void {
  if (opts == null) return;
  if (typeof opts === 'string') {
    checkStringNotExternal('opts', opts);
    throw new ExternalAddressRefusedError('string connection target is not allowed; pass an options object');
  }
  if (typeof opts !== 'object' || Array.isArray(opts)) {
    throw new ExternalAddressRefusedError(`unsupported options type (${typeof opts})`);
  }
  scanValueLocalOnly('', opts, new Set<object>());
}

export interface StatementTiming {
  op: string;
  target: string;
  elapsed_ms: number;
  limit_ms: number;
  ok: boolean;
  rolled_back: boolean;
  error?: string;
}

export interface TestDbOptions {
  /** Local in-process storage directory (omit or 'memory://' for pure RAM). Network URLs are refused. */
  dataDir?: string;
  /** Statement timeout limit in milliseconds (matches live 8000ms save road by default). */
  statementTimeoutMs?: number;
  /** Lock timeout limit in milliseconds (default 8000ms). */
  lockTimeoutMs?: number;
  /** Optional local schema SQL path override (defaults to material/save_schema.sql). */
  schemaPath?: string;
  /** Seed public.model_prices from local material/words.json.gz (default true). */
  seedPrices?: boolean;
  /** Optional local model_config rows (e.g. from start_*.json.gz) to seed into public.model_config. */
  seedModels?: Array<Record<string, unknown>>;
  /** Optional truth.session_id GUC label for local snapshot queue attribution. */
  sessionId?: string;
}

function asTimeoutMs(v: unknown, fallback: number, name: string): number {
  if (v === undefined || v === null) return fallback;
  const n = Number(v);
  if (!Number.isFinite(n) || n <= 0) {
    throw new Error(`makeTestDb: ${name} must be a positive finite number (got ${String(v)})`);
  }
  return Math.max(1, Math.round(n));
}

function stripMiniMaxLeadingThink(text: string, model: string): string {
  if (!/minimax/i.test(model)) return text;
  const m = /^\s*<think>[\s\S]*?<\/think>\s*/i.exec(text);
  return m ? text.slice(m[0].length) : text;
}

function extractEarlyAlternateFields(row: Record<string, unknown> | null): Record<string, unknown> | null {
  if (!row || typeof row !== 'object') return null;
  const replyObj =
    row.reply && typeof row.reply === 'object' && !Array.isArray(row.reply)
      ? (row.reply as Record<string, unknown>)
      : null;
  let extractedText = typeof row.raw_text === 'string' ? row.raw_text : '';
  let extractedFinish: string | null = typeof row.finish_reason === 'string' ? row.finish_reason : null;
  if (!extractedText) {
    if (typeof row.reply === 'string') {
      extractedText = row.reply;
    } else if (replyObj) {
      const c0 = Array.isArray(replyObj.choices)
        ? (replyObj.choices[0] as Record<string, unknown> | undefined)
        : undefined;
      const msg = c0?.message as Record<string, unknown> | undefined;
      if (typeof msg?.content === 'string') {
        extractedText = stripMiniMaxLeadingThink(
          msg.content,
          String(replyObj.model || row.api_model || ''),
        );
        if (!extractedFinish && typeof c0?.finish_reason === 'string') {
          extractedFinish = c0.finish_reason;
        }
      } else if (Array.isArray(replyObj.content)) {
        extractedText = (replyObj.content as Array<Record<string, unknown>>)
          .filter(b => b && b.type === 'text' && typeof b.text === 'string')
          .map(b => b.text as string)
          .join('');
        if (!extractedFinish && typeof replyObj.stop_reason === 'string') {
          extractedFinish = replyObj.stop_reason;
        }
      } else if (Array.isArray(replyObj.candidates)) {
        const gc0 = replyObj.candidates[0] as Record<string, unknown> | undefined;
        const gparts =
          (gc0?.content as { parts?: Array<{ thought?: boolean; text?: unknown }> } | undefined)?.parts || [];
        extractedText = gparts
          .filter(p => p && !p.thought && typeof p.text === 'string')
          .map(p => p.text as string)
          .join('');
        if (!extractedFinish && typeof gc0?.finishReason === 'string') {
          extractedFinish = gc0.finishReason;
        }
      } else if (replyObj.output && typeof replyObj.output === 'object' && !Array.isArray(replyObj.output)) {
        const bMsg = (replyObj.output as Record<string, unknown>).message as Record<string, unknown> | undefined;
        const bBlocks = Array.isArray(bMsg?.content) ? (bMsg.content as Array<Record<string, unknown>>) : [];
        extractedText = bBlocks
          .filter(b => b && typeof b === 'object' && !('reasoningContent' in b) && typeof b.text === 'string')
          .map(b => b.text as string)
          .join('');
        if (!extractedFinish && typeof replyObj.stopReason === 'string') {
          extractedFinish = replyObj.stopReason;
        }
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
}

export async function makeTestDb(opts: TestDbOptions = {}) {
  assertLocalOnlyTarget(opts);

  let statementTimeoutMs = asTimeoutMs(
    opts.statementTimeoutMs,
    DEFAULT_STATEMENT_TIMEOUT_MS,
    'statementTimeoutMs',
  );
  const lockTimeoutMs = asTimeoutMs(opts.lockTimeoutMs, DEFAULT_LOCK_TIMEOUT_MS, 'lockTimeoutMs');
  const dataDir = opts.dataDir && opts.dataDir !== 'memory://' ? opts.dataDir : undefined;
  const schemaPath = opts.schemaPath ? resolve(opts.schemaPath) : SAVE_SCHEMA_PATH;
  const sessionId = typeof opts.sessionId === 'string' && opts.sessionId.trim() ? opts.sessionId.trim() : 'sim_local';

  const pg = dataDir ? new PGlite(dataDir) : new PGlite();
  const verRes = await pg.query<{ version: string }>('SELECT version()');
  const pgVersion = String(verRes.rows[0]?.version || 'unknown');
  const schemaSql = readFileSync(schemaPath, 'utf8');
  await pg.exec(schemaSql);
  await pg.exec(
    `SET statement_timeout = '${statementTimeoutMs}'; SET lock_timeout = '${lockTimeoutMs}';`,
  );
  await pg.query(`SELECT set_config('truth.session_id', $1, false)`, [sessionId]);

  // Seed local offline model_prices from material/words.json.gz (0 live DB reads; 0 rows in save_schema.sql).
  if (opts.seedPrices !== false) {
    const wordsGz = join(SIM_ROOT, 'material', 'words.json.gz');
    const wordsData = JSON.parse(gunzipSync(readFileSync(wordsGz)).toString('utf8'));
    const prices: Array<Record<string, unknown>> = Array.isArray(wordsData?.prices) ? wordsData.prices : [];
    for (const p of prices) {
      await pg.query(
        `INSERT INTO public.model_prices
           (model, input_per_m, output_per_m, cache_write_5m_per_m, cache_write_1h_per_m,
            cache_read_per_m, peak_mult, peak_utc_hours, as_of, source)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
         ON CONFLICT (model) DO NOTHING`,
        [
          p.model,
          p.input_per_m ?? 0,
          p.output_per_m ?? 0,
          p.cache_write_5m_per_m ?? null,
          p.cache_write_1h_per_m ?? null,
          p.cache_read_per_m ?? null,
          p.peak_mult ?? null,
          p.peak_utc_hours ?? null,
          p.as_of ?? '2026-11-11',
          p.source ?? 'local:words.json.gz',
        ],
      );
    }
  }

  if (Array.isArray(opts.seedModels)) {
    for (const m of opts.seedModels) {
      if (!m || typeof m.seat !== 'string' || !m.seat.trim()) continue;
      await pg.query(
        `INSERT INTO public.model_config
           (seat, provider, role, api_model, active, notes, family)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         ON CONFLICT (seat) DO NOTHING`,
        [
          m.seat,
          String(m.provider ?? m.fam ?? 'openrouter'),
          String(m.role ?? 'engine'),
          String(m.api_model ?? m.model ?? m.seat),
          m.active !== false,
          m.notes != null ? String(m.notes) : null,
          m.family != null ? String(m.family) : null,
        ],
      );
    }
  }

  const timings: StatementTiming[] = [];
  // FIFO Promise mutex serializing all write transactions on PGlite's single connection
  // so a ROLLBACK in one concurrent call can never abort or wipe a sibling call's transaction.
  let writeChain: Promise<void> = Promise.resolve();

  async function setStatementTimeoutMs(ms: number): Promise<void> {
    statementTimeoutMs = asTimeoutMs(ms, DEFAULT_STATEMENT_TIMEOUT_MS, 'statementTimeoutMs');
    await pg.exec(`SET statement_timeout = '${statementTimeoutMs}';`);
  }

  /**
   * Executes a single write statement/RPC inside an explicit, mutex-serialized BEGIN...COMMIT
   * transaction. Starts the wall-clock timer AFTER lock acquisition so queue wait time never
   * falsely triggers statementTimeoutMs. Sets Postgres LOCAL statement_timeout & lock_timeout
   * AND enforces the wall-clock limit (PGlite WASM has no POSIX SIGALRM mid-statement).
   * Any statement exceeding statementTimeoutMs is immediately rolled back with SQLSTATE 57014.
   */
  async function runWriteExclusive<T>(op: string, target: string, fn: () => Promise<T>): Promise<T> {
    const limitMs = statementTimeoutMs;
    await pg.query('BEGIN');
    const t0 = performance.now();
    try {
      await pg.exec(
        `SET LOCAL statement_timeout = '${limitMs}'; SET LOCAL lock_timeout = '${lockTimeoutMs}';`,
      );
      const result = await fn();
      const elapsedMs = Number((performance.now() - t0).toFixed(2));
      if (elapsedMs > limitMs) {
        await pg.query('ROLLBACK');
        const err = new StatementTimeoutError(op, elapsedMs, limitMs, true);
        timings.push({
          op,
          target,
          elapsed_ms: elapsedMs,
          limit_ms: limitMs,
          ok: false,
          rolled_back: true,
          error: err.message,
        });
        throw err;
      }
      await pg.query('COMMIT');
      timings.push({
        op,
        target,
        elapsed_ms: elapsedMs,
        limit_ms: limitMs,
        ok: true,
        rolled_back: false,
      });
      return result;
    } catch (err: any) {
      if (err instanceof StatementTimeoutError) throw err;
      const elapsedMs = Number((performance.now() - t0).toFixed(2));
      try {
        await pg.query('ROLLBACK');
      } catch {
        // already aborted/rolled back
      }
      timings.push({
        op,
        target,
        elapsed_ms: elapsedMs,
        limit_ms: limitMs,
        ok: false,
        rolled_back: true,
        error: String(err?.message || err),
      });
      throw err;
    }
  }

  function runWrite<T>(op: string, target: string, fn: () => Promise<T>): Promise<T> {
    const next = writeChain.then(() => runWriteExclusive(op, target, fn));
    writeChain = next.then(
      () => undefined,
      () => undefined,
    );
    return next;
  }

  // Complete write half of DbTransport at commit 425793367 (orchestrator/types.ts:888-934 & transports.ts:2680-3001).
  const db = {
    async readModelPrices(): Promise<Array<Record<string, unknown>>> {
      const r = await pg.query('SELECT * FROM public.model_prices ORDER BY model');
      return r.rows as Array<Record<string, unknown>>;
    },

    async readRunCostUsd(runToken: string): Promise<number | null> {
      const r = await pg.query<{ run_cost_usd: string | number | null }>(
        'SELECT run_cost_usd FROM public.debate_results WHERE run_token = $1 LIMIT 1',
        [runToken],
      );
      const raw = r.rows[0]?.run_cost_usd ?? null;
      return raw != null && Number.isFinite(Number(raw)) ? Number(raw) : null;
    },

    async recordDebateRow(payload: Record<string, unknown>): Promise<{
      debate_id: string | number;
      ok?: boolean;
      existing?: boolean;
      salvage_replaced?: boolean;
    }> {
      const inner =
        'payload' in payload && payload.payload && typeof payload.payload === 'object'
          ? (payload.payload as Record<string, unknown>)
          : payload;
      const res = await runWrite('recordDebateRow', 'public.record_debate_row', async () => {
        const r = await pg.query<{ res: Record<string, unknown> }>(
          'SELECT public.record_debate_row($1::jsonb) AS res',
          [JSON.stringify(inner)],
        );
        return r.rows[0]?.res ?? {};
      });
      const id = (res?.id ?? res?.debate_id ?? null) as string | number | null;
      if (res?.recorded !== true || id == null || String(id).trim() === '') {
        throw new Error(
          `FAIL-CLOSED: record_debate_row did not return recorded=true with a valid id: ${JSON.stringify(res).slice(0, 300)}`,
        );
      }
      return {
        debate_id: id,
        ok: true,
        ...(typeof res.existing === 'boolean' ? { existing: res.existing } : {}),
        ...(typeof res.salvage_replaced === 'boolean'
          ? { salvage_replaced: res.salvage_replaced }
          : {}),
      };
    },

    async updateDebateRowPostPanel(payload: {
      p_debate_id: string | number;
      p_defender_chain_mark: string | null;
      p_challenger_chain_mark: string | null;
      p_conceded_split: Record<string, unknown> | null;
      p_independent_verdict_raw: string | null;
      p_judge_model: string | null;
      p_review_notes: string | null;
    }): Promise<Record<string, unknown>> {
      return await runWrite(
        'updateDebateRowPostPanel',
        'public.odv1_update_debate_row_post_panel',
        async () => {
          const r = await pg.query<{ res: Record<string, unknown> }>(
            'SELECT public.odv1_update_debate_row_post_panel($1::uuid, $2::text, $3::text, $4::jsonb, $5::text, $6::text, $7::text) AS res',
            [
              String(payload.p_debate_id),
              payload.p_defender_chain_mark ?? null,
              payload.p_challenger_chain_mark ?? null,
              payload.p_conceded_split != null ? JSON.stringify(payload.p_conceded_split) : null,
              payload.p_independent_verdict_raw ?? null,
              payload.p_judge_model ?? null,
              payload.p_review_notes ?? null,
            ],
          );
          return r.rows[0]?.res ?? {};
        },
      );
    },

    async recordDebateRowTokens(payload: Record<string, unknown>): Promise<Record<string, unknown>> {
      return await runWrite(
        'recordDebateRowTokens',
        'public.record_debate_row_tokens',
        async () => {
          const r = await pg.query<{ res: number | Record<string, unknown> }>(
            'SELECT public.record_debate_row_tokens($1::text, $2::bigint, $3::bigint, $4::bigint, $5::bigint, $6::jsonb) AS res',
            [
              String(payload.p_run_token ?? ''),
              Number(payload.p_input ?? 0),
              Number(payload.p_output ?? 0),
              Number(payload.p_cache_write ?? 0),
              Number(payload.p_cache_read ?? 0),
              payload.p_calls != null ? JSON.stringify(payload.p_calls) : null,
            ],
          );
          const raw = r.rows[0]?.res;
          return typeof raw === 'object' && raw !== null ? raw : { updated: Number(raw ?? 0) };
        },
      );
    },

    async recordDebateJudgment(payload: Record<string, unknown>): Promise<Record<string, unknown>> {
      const inner =
        'payload' in payload && payload.payload && typeof payload.payload === 'object'
          ? (payload.payload as Record<string, unknown>)
          : payload;
      return await runWrite(
        'recordDebateJudgment',
        'public.record_debate_judgment',
        async () => {
          const r = await pg.query<{ res: Record<string, unknown> }>(
            'SELECT public.record_debate_judgment($1::jsonb) AS res',
            [JSON.stringify(inner)],
          );
          return r.rows[0]?.res ?? {};
        },
      );
    },

    async recordPanelSubstitution(payload: Record<string, unknown>): Promise<Record<string, unknown>> {
      return await runWrite(
        'recordPanelSubstitution',
        'public.odv1_record_panel_substitution',
        async () => {
          const r = await pg.query<{ res: Record<string, unknown> }>(
            'SELECT public.odv1_record_panel_substitution($1::uuid, $2::jsonb) AS res',
            [
              String(payload.p_debate_id ?? payload.debate_id),
              JSON.stringify(payload.p_substitution ?? payload.substitution ?? null),
            ],
          );
          return r.rows[0]?.res ?? {};
        },
      );
    },

    async recordPanelAlternates(payload: Record<string, unknown>): Promise<Record<string, unknown>> {
      return await runWrite(
        'recordPanelAlternates',
        'public.odv1_record_panel_alternates',
        async () => {
          const r = await pg.query<{ res: Record<string, unknown> }>(
            'SELECT public.odv1_record_panel_alternates($1::uuid, $2::jsonb, $3::jsonb) AS res',
            [
              String(payload.p_debate_id ?? payload.debate_id),
              JSON.stringify(payload.p_alternates ?? payload.alternates ?? null),
              JSON.stringify(payload.p_drv_removed ?? payload.drv_removed ?? null),
            ],
          );
          return r.rows[0]?.res ?? {};
        },
      );
    },

    async recordQuestionRound(payload: Record<string, unknown>): Promise<Record<string, unknown>> {
      const pRunToken = payload.p_run_token ?? payload.run_token ?? null;
      const pRegrade = Boolean(payload.p_regrade ?? payload.regrade);
      const pDry = Boolean(payload.p_dry ?? payload.dry);
      const pStatus = String(payload.p_status ?? payload.status ?? 'SKIPPED');
      const pRecord = payload.p_record ?? payload.record ?? null;
      return await runWrite(
        'recordQuestionRound',
        'public.odv1_record_question_round',
        async () => {
          const r = await pg.query<{ res: string | number }>(
            'SELECT public.odv1_record_question_round($1::text, $2::boolean, $3::boolean, $4::text, $5::jsonb) AS res',
            [
              pRunToken != null ? String(pRunToken) : null,
              pRegrade,
              pDry,
              pStatus,
              pRecord != null ? JSON.stringify(pRecord) : null,
            ],
          );
          return { id: r.rows[0]?.res ?? null, ok: true };
        },
      );
    },

    async recordEarlyAlternate(payload: Record<string, unknown>): Promise<Record<string, unknown>> {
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
      return await runWrite(
        'recordEarlyAlternate',
        'public.record_early_alternate',
        async () => {
          const r = await pg.query<{ res: number }>(
            'SELECT public.record_early_alternate($1::text, $2::text, $3::text, $4::text, $5::text, $6::jsonb, $7::text, $8::integer) AS res',
            [
              payload.p_run_token != null ? String(payload.p_run_token) : null,
              payload.p_seat_for != null ? String(payload.p_seat_for) : null,
              payload.p_alt_seat != null ? String(payload.p_alt_seat) : null,
              payload.p_api_model != null ? String(payload.p_api_model) : null,
              payload.p_payload_sha != null ? String(payload.p_payload_sha) : null,
              normalizedReply != null ? JSON.stringify(normalizedReply) : null,
              payload.p_error != null ? String(payload.p_error) : null,
              payload.p_ms != null ? Number(payload.p_ms) : null,
            ],
          );
          return { inserted: Number(r.rows[0]?.res ?? 0) };
        },
      );
    },

    async getEarlyAlternate(runToken: string): Promise<Record<string, unknown> | null> {
      const r = await pg.query<{ res: Record<string, unknown> | null }>(
        'SELECT public.get_early_alternate($1::text) AS res',
        [runToken],
      );
      const raw = r.rows[0]?.res ?? null;
      const row = Array.isArray(raw) ? (raw[0] ?? null) : raw;
      return extractEarlyAlternateFields(row as Record<string, unknown> | null);
    },

    async recordEnforcerLog(rows: Array<Record<string, unknown>>): Promise<void> {
      const list = Array.isArray(rows) ? rows : [];
      const first = list[0] ?? null;
      const pDebateId = first && first.debate_id != null ? String(first.debate_id) : null;
      const pRunToken = first && typeof first.run_token === 'string' ? first.run_token : null;
      await runWrite('recordEnforcerLog', 'public.record_enforcer_log', async () => {
        await pg.query('SELECT public.record_enforcer_log($1::uuid, $2::text, $3::jsonb) AS res', [
          pDebateId,
          pRunToken,
          JSON.stringify(list),
        ]);
      });
    },

    async recordEnforcerLogBatch(payload: {
      p_debate_id: string | number;
      p_run_token: string;
      p_rows: Array<Record<string, unknown>>;
    }): Promise<Record<string, unknown>> {
      return await runWrite(
        'recordEnforcerLogBatch',
        'public.record_enforcer_log',
        async () => {
          const r = await pg.query<{ res: Record<string, unknown> }>(
            'SELECT public.record_enforcer_log($1::uuid, $2::text, $3::jsonb) AS res',
            [
              payload.p_debate_id != null ? String(payload.p_debate_id) : null,
              String(payload.p_run_token ?? ''),
              JSON.stringify(Array.isArray(payload.p_rows) ? payload.p_rows : []),
            ],
          );
          return r.rows[0]?.res ?? {};
        },
      );
    },

    async deriveDebateOutcome(payload: Record<string, unknown>): Promise<{
      panel_verdict: string;
      outcome: string;
      written?: boolean;
      panel_split?: string;
      judged_by?: string[];
    }> {
      const debateId = payload.p_debate_id ?? payload.debate_id;
      const r = await runWrite('deriveDebateOutcome', 'public.derive_debate_outcome', async () => {
        const q = await pg.query<{ res: Record<string, unknown> }>(
          'SELECT public.derive_debate_outcome($1::uuid) AS res',
          [String(debateId)],
        );
        return q.rows[0]?.res ?? {};
      });
      return {
        panel_verdict: String(r?.panel_verdict || 'NO VERDICT'),
        outcome: String(r?.outcome || 'NO VERDICT'),
        written: typeof r?.written === 'boolean' ? r.written : undefined,
        panel_split: typeof r?.panel_split === 'string' ? r.panel_split : undefined,
        judged_by: Array.isArray(r?.judged_by) ? (r.judged_by as string[]) : undefined,
      };
    },

    async recordReplayJudgments(payload: Record<string, unknown>): Promise<void> {
      const pRows = Array.isArray(payload) ? payload : (payload?.p_rows ?? []);
      await runWrite('recordReplayJudgments', 'public.record_replay_judgments', async () => {
        await pg.query('SELECT public.record_replay_judgments($1::jsonb) AS res', [
          JSON.stringify(pRows),
        ]);
      });
    },

    async markGradingFailed(payload?: Record<string, unknown>): Promise<void> {
      const pCutoff =
        payload && typeof payload === 'object' && typeof payload.p_cutoff === 'string' && payload.p_cutoff.trim()
          ? payload.p_cutoff.trim()
          : new Date().toISOString();
      await runWrite('markGradingFailed', 'public.odv1_mark_grading_failed', async () => {
        await pg.query('SELECT public.odv1_mark_grading_failed($1::timestamptz) AS res', [
          pCutoff,
        ]);
      });
    },

    async recordDebateError(payload: Record<string, unknown>): Promise<Record<string, unknown>> {
      const rawDetail =
        payload.error_detail !== undefined
          ? payload.error_detail
          : payload.details !== undefined
            ? payload.details
            : payload.error_stack !== undefined
              ? payload.error_stack
              : null;
      const workflowId = String(payload.workflow_id ?? 'debate-engine-ts');
      const executionId = String(payload.execution_id ?? payload.run_token ?? '');
      const engineName = String(payload.engine ?? 'debate-engine-ts');
      const nodeName = String(payload.node_name ?? payload.stage ?? 'unknown');
      const errorMessage = String(payload.error_message ?? payload.error ?? 'unknown error').slice(0, 4000);
      const errorDetail =
        rawDetail == null
          ? null
          : typeof rawDetail === 'string'
            ? rawDetail.slice(0, 8000)
            : JSON.stringify(rawDetail).slice(0, 8000);
      return await runWrite('recordDebateError', 'public.debate_errors', async () => {
        const r = await pg.query<Record<string, unknown>>(
          `INSERT INTO public.debate_errors
             (workflow_id, execution_id, engine, node_name, error_message, error_detail)
           VALUES ($1, $2, $3, $4, $5, $6)
           RETURNING *`,
          [workflowId, executionId, engineName, nodeName, errorMessage, errorDetail],
        );
        return r.rows[0] ?? { ok: true };
      });
    },
  };

  // Real Postgres-backed CheckpointStore over public.debate_checkpoints (BUG-R33-13 cancel guard + runtime_sec trigger + statementTimeoutMs).
  async function readCheckpointStatus(runToken: string): Promise<string | null> {
    const r = await pg.query<{ status: string | null }>(
      'SELECT status FROM public.debate_checkpoints WHERE run_token = $1 LIMIT 1',
      [runToken],
    );
    const raw = r.rows[0]?.status;
    return typeof raw === 'string' && raw.trim() ? raw.trim().toLowerCase() : null;
  }

  const checkpoints = {
    readStatus: readCheckpointStatus,
    async isCancelled(runToken: string): Promise<boolean> {
      return (await readCheckpointStatus(runToken)) === 'cancelled';
    },
    async save(runToken: string, checkpoint: Record<string, unknown>): Promise<void> {
      const existingStatus = await readCheckpointStatus(runToken);
      if (existingStatus === 'cancelled') return;
      const status = checkpoint.done ? (checkpoint.error ? 'failed' : 'done') : 'running';
      const debateIdStr = checkpoint.debate_id != null ? String(checkpoint.debate_id) : null;
      const debateId = debateIdStr && UUID_RE.test(debateIdStr) ? debateIdStr : null;
      const stageCursor = String(checkpoint.stage_cursor ?? 'INIT');
      const errorText = checkpoint.error != null ? String(checkpoint.error) : null;
      const nowIso = new Date().toISOString();
      const cpJson = JSON.stringify(checkpoint);

      await runWrite('checkpoints.save', 'public.debate_checkpoints', async () => {
        if (existingStatus !== null) {
          await pg.query(
            `UPDATE public.debate_checkpoints
                SET status = $2,
                    stage_cursor = $3,
                    debate_id = $4::uuid,
                    checkpoint = $5::jsonb,
                    error = $6,
                    updated_at = $7::timestamptz
              WHERE run_token = $1
                AND status <> 'cancelled'`,
            [runToken, status, stageCursor, debateId, cpJson, errorText, nowIso],
          );
        } else {
          await pg.query(
            `INSERT INTO public.debate_checkpoints
               (run_token, status, stage_cursor, debate_id, checkpoint, error, updated_at)
             VALUES ($1, $2, $3, $4::uuid, $5::jsonb, $6, $7::timestamptz)
             ON CONFLICT (run_token) DO UPDATE
               SET status = EXCLUDED.status,
                   stage_cursor = EXCLUDED.stage_cursor,
                   debate_id = EXCLUDED.debate_id,
                   checkpoint = EXCLUDED.checkpoint,
                   error = EXCLUDED.error,
                   updated_at = EXCLUDED.updated_at
             WHERE public.debate_checkpoints.status <> 'cancelled'`,
            [runToken, status, stageCursor, debateId, cpJson, errorText, nowIso],
          );
        }
      });
    },
    async load(runToken: string): Promise<Record<string, unknown> | null> {
      const r = await pg.query<{ checkpoint: Record<string, unknown> | null; status: string | null }>(
        'SELECT checkpoint, status FROM public.debate_checkpoints WHERE run_token = $1 LIMIT 1',
        [runToken],
      );
      const cp = r.rows[0]?.checkpoint ?? null;
      if (!cp) return null;
      if (String(r.rows[0]?.status || '').trim().toLowerCase() === 'cancelled') {
        return {
          ...cp,
          done: true,
          cancelled: true,
        };
      }
      return cp;
    },
  };

  return {
    ...db,
    db,
    checkpoints,
    pg,
    pgVersion,
    timings,
    timingDisclaimer: TIMING_DISCLAIMER,
    pgliteNativeStatementTimeout: false,
    get statementTimeoutMs() {
      return statementTimeoutMs;
    },
    setStatementTimeoutMs,
    query: <T = Record<string, unknown>>(sql: string, params?: unknown[]) => pg.query<T>(sql, params),
    exec: (sql: string) => pg.exec(sql),
    close: () => pg.close(),
  };
}
