import {
  ContractError,
  SCHEMA_VERSION,
  SERVICE_NAME,
  SERVICE_VERSION,
  SUPPORTED_HANDLERS,
  type HealthResponse,
  type ServiceErrorBody,
} from './core/contracts.ts';
import { executeHandler } from './handlers/index.ts';
import { createInitialCheckpoint, stepDebate } from './orchestrator/runner.ts';
import { createLiveTransportsFromEnv } from './orchestrator/transports.ts';
import type { DebateCheckpoint, DebateRequestInput, OrchestratorTransports } from './orchestrator/types.ts';

export interface EdgeRouterOptions {
  maxBodyBytes?: number;
  authToken?: string | null;
  allowUnauthenticated?: boolean;
  engineSha?: string;
  /** Optional injected transports for offline testing or custom hosting; defaults to `createLiveTransportsFromEnv()`. */
  transports?: OrchestratorTransports;
  /** Optional explicit self-chain hook (overrides `EdgeRuntime.waitUntil` + `fetch` self-call in tests). */
  onAutoChain?: (runToken: string, selfUrl: string, authHeader: string | null) => Promise<void> | void;
  /** Optional NDJSON heartbeat interval in milliseconds for streaming `/v1/debate/start` and `/step` (default `15000`). */
  heartbeatIntervalMs?: number;
}

function getEnv(key: string): string | undefined {
  const g = globalThis as Record<string, unknown>;
  const deno = g.Deno as { env?: { get?: (k: string) => string | undefined } } | undefined;
  if (deno && deno.env && typeof deno.env.get === 'function') {
    return deno.env.get(key);
  }
  return undefined;
}

function constantTimeTokenMatch(headerValue: string | null, expectedToken: string): boolean {
  if (!headerValue || !headerValue.startsWith('Bearer ')) return false;
  const presented = new TextEncoder().encode(headerValue.slice('Bearer '.length));
  const expected = new TextEncoder().encode(expectedToken);
  if (presented.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < presented.length; i++) diff |= presented[i] ^ expected[i];
  return diff === 0;
}

function normalizePath(rawPath: string): string {
  // Support both direct (/health, /v1/execute/:h, /v1/debate/*) and Supabase Edge Function prefix (/debate-engine-ts/...)
  const stripped = rawPath.replace(/^\/functions\/v1/, '').replace(/^\/debate-engine-ts(?=\/|$)/, '');
  return stripped || '/';
}

function jsonResponse(
  status: number,
  body: unknown,
  engineSha: string,
  outputSha256?: string,
): Response {
  const headers: Record<string, string> = {
    'content-type': 'application/json; charset=utf-8',
    'x-schema-version': SCHEMA_VERSION,
    'x-service-version': SERVICE_VERSION,
    'x-engine-sha': engineSha,
  };
  if (outputSha256) headers['x-output-sha256'] = outputSha256;
  return new Response(JSON.stringify(body), { status, headers });
}

function wantsNdjsonStream(req: Request, body: Record<string, unknown>): boolean {
  if (body.stream === true) return true;
  const accept = req.headers.get('accept') || '';
  return /\bapplication\/x-ndjson\b/i.test(accept);
}

function ndjsonStageResponse(
  status: number,
  meta: { run_token: string; stage: string },
  engineSha: string,
  heartbeatIntervalMs: number,
  work: () => Promise<Record<string, unknown>>,
): Response {
  const encoder = new TextEncoder();
  const intervalMs = Math.max(10, heartbeatIntervalMs);
  let timer: ReturnType<typeof setInterval> | null = null;
  let closed = false;

  const clearTimer = () => {
    if (timer !== null) {
      clearInterval(timer);
      timer = null;
    }
  };

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const startedAt = Date.now();
      const emit = (payload: Record<string, unknown>) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(JSON.stringify(payload) + '\n'));
        } catch {
          closed = true;
          clearTimer();
        }
      };

      emit({ type: 'started', run_token: meta.run_token, stage: meta.stage });

      timer = setInterval(() => {
        emit({
          type: 'heartbeat',
          run_token: meta.run_token,
          stage: meta.stage,
          elapsed_ms: Date.now() - startedAt,
        });
      }, intervalMs);

      work()
        .then(data => {
          emit({ type: 'result', data });
        })
        .catch(err => {
          const statusCode = err instanceof ContractError ? err.statusCode : 500;
          const msg = err instanceof Error ? err.message : String(err);
          emit({ type: 'error', error: msg, status: statusCode });
        })
        .finally(() => {
          clearTimer();
          if (!closed) {
            closed = true;
            try {
              controller.close();
            } catch {
              // ignore already-closed stream
            }
          }
        });
    },
    cancel() {
      closed = true;
      clearTimer();
    },
  });

  return new Response(stream, {
    status,
    headers: {
      'content-type': 'application/x-ndjson; charset=utf-8',
      'cache-control': 'no-cache',
      'x-schema-version': SCHEMA_VERSION,
      'x-service-version': SERVICE_VERSION,
      'x-engine-sha': engineSha,
    },
  });
}

function requireAuth(req: Request, authToken: string | null, allowUnauthenticated?: boolean): void {
  if (!authToken && allowUnauthenticated !== true) {
    throw new ContractError(503, 'AUTH_NOT_CONFIGURED', 'ENGINE_AUTH_TOKEN is not configured (fail-closed)');
  }
  if (authToken && !constantTimeTokenMatch(req.headers.get('authorization'), authToken)) {
    throw new ContractError(401, 'UNAUTHORIZED', 'missing or invalid Bearer token');
  }
}

async function readJsonBody(req: Request, maxBodyBytes: number): Promise<Record<string, unknown>> {
  const rawText = await req.text();
  const byteLen = new TextEncoder().encode(rawText).length;
  if (byteLen > maxBodyBytes) {
    throw new ContractError(413, 'PAYLOAD_TOO_LARGE', `request body exceeds ${maxBodyBytes} bytes`);
  }
  if (!rawText.trim()) {
    throw new ContractError(400, 'EMPTY_BODY', 'request body must contain JSON');
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    throw new ContractError(400, 'INVALID_JSON', `malformed JSON body: ${msg}`);
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new ContractError(400, 'INVALID_BODY', 'request body must be a JSON object');
  }
  return parsed as Record<string, unknown>;
}

function scheduleAutoChain(
  req: Request,
  runToken: string,
  options: EdgeRouterOptions,
): boolean {
  const u = new URL(req.url);
  const basePrefix = u.pathname.replace(/\/v1\/debate\/(?:start|step)$/, '');
  const stepUrl = `${u.origin}${basePrefix}/v1/debate/step`;
  const authHeader = req.headers.get('authorization');

  const trigger = async () => {
    if (options.onAutoChain) {
      await options.onAutoChain(runToken, stepUrl, authHeader);
      return;
    }
    const headers: Record<string, string> = { 'content-type': 'application/json' };
    if (authHeader) headers.authorization = authHeader;
    await globalThis.fetch(stepUrl, {
      method: 'POST',
      headers,
      body: JSON.stringify({ run_token: runToken, auto_chain: true }),
    });
  };

  const g = globalThis as Record<string, unknown>;
  const edgeRuntime = g.EdgeRuntime as { waitUntil?: (p: Promise<unknown>) => void } | undefined;
  if (edgeRuntime && typeof edgeRuntime.waitUntil === 'function') {
    edgeRuntime.waitUntil(trigger().catch(() => undefined));
    return true;
  }
  if (options.onAutoChain) {
    void trigger();
    return true;
  }
  return false;
}

function summarizeCheckpoint(cp: DebateCheckpoint) {
  return {
    ok: true,
    run_token: cp.run_token,
    status: cp.done ? (cp.error ? 'failed' : 'done') : 'running',
    stage_cursor: cp.stage_cursor,
    completed_stages: cp.completed_stages,
    done: cp.done,
    debate_id: cp.debate_id,
    score_result: cp.score_result,
    drive_file_id: cp.drive_file_id,
    drive_file_name: cp.drive_file_name,
    salvage_written: cp.salvage_written,
    call_costs_count: cp.call_costs.length,
    error: cp.error,
  };
}

export async function handleRequest(req: Request, options: EdgeRouterOptions = {}): Promise<Response> {
  const maxBodyBytes = options.maxBodyBytes ?? Number(getEnv('ENGINE_MAX_BODY_BYTES') || 4 * 1024 * 1024);
  const authToken = options.authToken !== undefined ? options.authToken : (getEnv('ENGINE_AUTH_TOKEN') || null);
  const engineSha = options.engineSha ?? (getEnv('ENGINE_GIT_SHA') || 'offline-dev');
  const method = req.method.toUpperCase();
  const pathname = normalizePath(new URL(req.url).pathname);

  const getTransports = (): OrchestratorTransports =>
    options.transports || createLiveTransportsFromEnv();

  try {
    if (method === 'GET' && pathname === '/health') {
      const g = globalThis as Record<string, unknown>;
      const runtime = typeof g.Deno === 'object' ? 'deno-edge' : 'web-standard';
      const health: HealthResponse = {
        ok: true,
        service: SERVICE_NAME,
        service_version: SERVICE_VERSION,
        schema_version: SCHEMA_VERSION,
        runtime,
        engine_sha: engineSha,
        handlers: SUPPORTED_HANDLERS,
        neutrality_policy: 'rulings-382-383-enforced-zero-corpus-and-zero-guard-exposure',
      };
      return jsonResponse(200, health, engineSha);
    }

    if (pathname.startsWith('/v1/execute/')) {
      if (method !== 'POST') {
        throw new ContractError(405, 'METHOD_NOT_ALLOWED', 'only POST is allowed on /v1/execute/:handler');
      }
      requireAuth(req, authToken, options.allowUnauthenticated);
      const handlerName = decodeURIComponent(pathname.slice('/v1/execute/'.length));
      if (!handlerName || handlerName.includes('/')) {
        throw new ContractError(404, 'NOT_FOUND', `invalid execute route: ${pathname}`);
      }
      const parsed = await readJsonBody(req, maxBodyBytes);
      const result = await executeHandler(handlerName, parsed);
      return jsonResponse(200, result, engineSha, result.output_sha256);
    }

    // POST /v1/debate/start -- initialize resumable debate checkpoint, advance first step, optionally self-chain
    if (pathname === '/v1/debate/start') {
      if (method !== 'POST') {
        throw new ContractError(405, 'METHOD_NOT_ALLOWED', 'only POST is allowed on /v1/debate/start');
      }
      requireAuth(req, authToken, options.allowUnauthenticated);
      const body = await readJsonBody(req, maxBodyBytes);
      if (typeof body.topic !== 'string' || !body.topic.trim()) {
        throw new ContractError(422, 'MISSING_TOPIC', 'topic is required');
      }
      if (!body.defender || typeof body.defender !== 'object' || !body.challenger || typeof body.challenger !== 'object') {
        throw new ContractError(422, 'MISSING_DEBATERS', 'defender and challenger objects are required');
      }
      const transports = getTransports();
      const input = body as unknown as DebateRequestInput;
      const initial = createInitialCheckpoint(input);
      const autoChain = body.auto_chain !== false;
      const executeStart = async (): Promise<Record<string, unknown>> => {
        if (transports.checkpoints) {
          await transports.checkpoints.save(initial.run_token, initial);
        }
        const stepped = await stepDebate(initial, transports);
        const chained = !stepped.done && autoChain ? scheduleAutoChain(req, stepped.run_token, options) : false;
        return {
          ...summarizeCheckpoint(stepped),
          auto_chained: chained,
        };
      };
      if (wantsNdjsonStream(req, body)) {
        return ndjsonStageResponse(
          202,
          { run_token: initial.run_token, stage: initial.stage_cursor },
          engineSha,
          options.heartbeatIntervalMs ?? 15_000,
          executeStart,
        );
      }
      const data = await executeStart();
      return jsonResponse(data.done ? 200 : 202, data, engineSha);
    }

    // POST /v1/debate/step -- advance an existing debate checkpoint by exactly ONE granular stage
    if (pathname === '/v1/debate/step') {
      if (method !== 'POST') {
        throw new ContractError(405, 'METHOD_NOT_ALLOWED', 'only POST is allowed on /v1/debate/step');
      }
      requireAuth(req, authToken, options.allowUnauthenticated);
      const body = await readJsonBody(req, maxBodyBytes);
      const runToken = typeof body.run_token === 'string' ? body.run_token.trim() : '';
      if (!runToken) {
        throw new ContractError(422, 'MISSING_RUN_TOKEN', 'run_token is required');
      }
      const transports = getTransports();
      if (!transports.checkpoints) {
        throw new ContractError(503, 'CHECKPOINT_STORE_UNAVAILABLE', 'checkpoint store is not configured');
      }
      const existing = await transports.checkpoints.load(runToken);
      if (!existing) {
        throw new ContractError(404, 'NOT_FOUND', `no checkpoint found for run_token "${runToken}"`);
      }
      const autoChain = body.auto_chain !== false;
      const executeStep = async (): Promise<Record<string, unknown>> => {
        const stepped = await stepDebate(existing, transports);
        const chained = !stepped.done && autoChain ? scheduleAutoChain(req, stepped.run_token, options) : false;
        return {
          ...summarizeCheckpoint(stepped),
          auto_chained: chained,
        };
      };
      if (wantsNdjsonStream(req, body)) {
        return ndjsonStageResponse(
          200,
          { run_token: existing.run_token, stage: existing.stage_cursor },
          engineSha,
          options.heartbeatIntervalMs ?? 15_000,
          executeStep,
        );
      }
      const data = await executeStep();
      return jsonResponse(200, data, engineSha);
    }

    // GET /v1/debate/status/:run_token -- read live resumable debate checkpoint state
    if (pathname.startsWith('/v1/debate/status/')) {
      if (method !== 'GET') {
        throw new ContractError(405, 'METHOD_NOT_ALLOWED', 'only GET is allowed on /v1/debate/status/:run_token');
      }
      requireAuth(req, authToken, options.allowUnauthenticated);
      const runToken = decodeURIComponent(pathname.slice('/v1/debate/status/'.length)).trim();
      if (!runToken || runToken.includes('/')) {
        throw new ContractError(404, 'NOT_FOUND', `invalid status route: ${pathname}`);
      }
      const transports = getTransports();
      if (!transports.checkpoints) {
        throw new ContractError(503, 'CHECKPOINT_STORE_UNAVAILABLE', 'checkpoint store is not configured');
      }
      const existing = await transports.checkpoints.load(runToken);
      if (!existing) {
        throw new ContractError(404, 'NOT_FOUND', `no checkpoint found for run_token "${runToken}"`);
      }
      return jsonResponse(200, summarizeCheckpoint(existing), engineSha);
    }

    throw new ContractError(404, 'NOT_FOUND', `no route for ${method} ${pathname}`);
  } catch (err) {
    if (err instanceof ContractError) {
      const errorBody: ServiceErrorBody = {
        ok: false,
        error: err.message,
        code: err.code,
        schema_version: SCHEMA_VERSION,
      };
      return jsonResponse(err.statusCode, errorBody, engineSha);
    }
    const msg = err instanceof Error ? err.message : String(err);
    const internalBody: ServiceErrorBody = {
      ok: false,
      error: msg,
      code: 'INTERNAL_ERROR',
      schema_version: SCHEMA_VERSION,
    };
    return jsonResponse(500, internalBody, engineSha);
  }
}

// Start Deno.serve automatically when running inside Supabase Edge Functions / Deno runtime.
const _g = globalThis as Record<string, unknown>;
if (typeof _g.Deno === 'object' && _g.Deno !== null && typeof (_g.Deno as { serve?: unknown }).serve === 'function') {
  (_g.Deno as { serve: (fn: (req: Request) => Promise<Response>) => void }).serve(req => handleRequest(req));
}
