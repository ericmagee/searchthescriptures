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
import { buildStudentBadTestimonyReportForCheckpoint } from './orchestrator/stages_persist.ts';
import { createLiveTransportsFromEnv } from './orchestrator/transports.ts';
import type { DebateCheckpoint, DebateRequestInput, OrchestratorTransports } from './orchestrator/types.ts';

export interface EdgeRouterOptions {
  maxBodyBytes?: number;
  authToken?: string | null;
  allowUnauthenticated?: boolean;
  engineSha?: string;
  /** Optional injected transports for offline testing or custom hosting; defaults to `createLiveTransportsFromEnv()`. */
  transports?: OrchestratorTransports;
  /** Optional explicit self-chain hook (overrides `waitUntil` + `fetch` self-call in tests). */
  onAutoChain?: (
    runToken: string,
    selfUrl: string,
    authHeader: string | null,
    expectedStage?: string,
  ) => Promise<void> | void;
  /** Optional platform `waitUntil` hook (e.g. `@vercel/functions` `waitUntil` or `EdgeRuntime.waitUntil`). */
  waitUntil?: (p: Promise<unknown>) => void;
  /** Optional stage metric hook (e.g. Vercel custom metrics). */
  onStageMetric?: (stage: string, outcome: 'ok' | 'error' | 'skipped', durationMs: number) => void;
  /** Optional custom fetch implementation for autonomous self-chaining (defaults to `globalThis.fetch`). */
  fetchImpl?: typeof fetch;
  /** Optional retry backoff delays in ms for self-chain POSTs (default `[2000, 5000]`). */
  chainRetryDelaysMs?: number[];
  /** Optional NDJSON heartbeat interval in milliseconds for streaming `/v1/debate/start` and `/step` (default `15000`). */
  heartbeatIntervalMs?: number;
}

function getEnv(key: string): string | undefined {
  const g = globalThis as Record<string, unknown>;
  const deno = g.Deno as { env?: { get?: (k: string) => string | undefined } } | undefined;
  if (deno && deno.env && typeof deno.env.get === 'function') {
    const v = deno.env.get(key);
    if (v !== undefined) return v;
  }
  const proc = g.process as { env?: Record<string, string | undefined> } | undefined;
  if (proc && proc.env) {
    return proc.env[key];
  }
  return undefined;
}

function constantTimeEqual(presentedRaw: string, expectedRaw: string): boolean {
  const presented = new TextEncoder().encode(presentedRaw);
  const expected = new TextEncoder().encode(expectedRaw);
  if (presented.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < presented.length; i++) diff |= presented[i] ^ expected[i];
  return diff === 0;
}

function extractPresentedToken(req: Request): string | null {
  const auth = req.headers.get('authorization');
  if (auth && /^Bearer\s+/i.test(auth)) {
    const tok = auth.replace(/^Bearer\s+/i, '').trim();
    if (tok) return tok;
  }
  const odv1Key = req.headers.get('x-odv1-key');
  if (odv1Key && odv1Key.trim()) {
    return odv1Key.trim();
  }
  return null;
}

function normalizePath(rawPath: string): string {
  // Support direct (/health, /v1/execute/:h, /v1/debate/*), Supabase (/functions/v1/debate-engine-ts/...),
  // and Vercel Fluid Compute (/api/debate/health|start|step|status[/:run_token]).
  const stripped = rawPath.replace(/^\/functions\/v1/, '').replace(/^\/debate-engine-ts(?=\/|$)/, '');
  if (stripped === '/api/debate/health') return '/health';
  if (stripped === '/api/debate/start') return '/v1/debate/start';
  if (stripped === '/api/debate/step') return '/v1/debate/step';
  if (stripped === '/api/debate/status' || stripped.startsWith('/api/debate/status/')) {
    return '/v1/debate' + stripped.slice('/api/debate'.length);
  }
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
  const expected = authToken ? authToken.trim() : '';
  if (!expected && allowUnauthenticated !== true) {
    throw new ContractError(503, 'AUTH_NOT_CONFIGURED', 'ENGINE_AUTH_TOKEN is not configured (fail-closed)');
  }
  if (expected) {
    const presented = extractPresentedToken(req);
    if (!presented || !constantTimeEqual(presented, expected)) {
      throw new ContractError(401, 'UNAUTHORIZED', 'missing or invalid Bearer token or x-odv1-key');
    }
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

function resolveWaitUntil(options: EdgeRouterOptions): ((p: Promise<unknown>) => void) | null {
  if (typeof options.waitUntil === 'function') return options.waitUntil;
  const g = globalThis as Record<string, unknown>;
  const edgeRuntime = g.EdgeRuntime as { waitUntil?: (p: Promise<unknown>) => void } | undefined;
  if (edgeRuntime && typeof edgeRuntime.waitUntil === 'function') {
    return p => edgeRuntime.waitUntil!(p);
  }
  return null;
}

function emitStageMetric(
  options: EdgeRouterOptions,
  stage: string,
  outcome: 'ok' | 'error' | 'skipped',
  durationMs: number,
): void {
  if (!options.onStageMetric) return;
  try {
    options.onStageMetric(stage, outcome, durationMs);
  } catch {
    // never let metric callback abort execution
  }
}

function resolveStepUrl(req: Request): string {
  const u = new URL(req.url);
  const fwdHost = (req.headers.get('x-forwarded-host') || '').split(',')[0].trim();
  const fwdProto = (req.headers.get('x-forwarded-proto') || 'https').split(',')[0].trim() || 'https';
  const origin = fwdHost ? `${fwdProto}://${fwdHost}` : u.origin;
  if (/\/(?:start|step)$/.test(u.pathname)) {
    return `${origin}${u.pathname.replace(/\/(?:start|step)$/, '/step')}`;
  }
  return `${origin}/v1/debate/step`;
}

async function triggerAutoChainPost(
  req: Request,
  runToken: string,
  expectedStage: string,
  options: EdgeRouterOptions,
): Promise<void> {
  const stepUrl = resolveStepUrl(req);
  const authHeader = req.headers.get('authorization');
  const odv1KeyHeader = req.headers.get('x-odv1-key');
  const fallbackToken = (options.authToken ?? getEnv('ENGINE_AUTH_TOKEN') ?? '').trim();

  if (options.onAutoChain) {
    await options.onAutoChain(
      runToken,
      stepUrl,
      authHeader || odv1KeyHeader || (fallbackToken ? `Bearer ${fallbackToken}` : null),
      expectedStage,
    );
    return;
  }

  const headers: Record<string, string> = { 'content-type': 'application/json' };
  if (authHeader) headers.authorization = authHeader;
  else if (odv1KeyHeader) headers['x-odv1-key'] = odv1KeyHeader;
  else if (fallbackToken) headers.authorization = `Bearer ${fallbackToken}`;

  const fetchFn = options.fetchImpl || globalThis.fetch;
  const delays = options.chainRetryDelaysMs ?? [2000, 5000];
  const maxAttempts = delays.length + 1;
  const payload = JSON.stringify({
    run_token: runToken,
    expected_stage: expectedStage,
    auto_chain: true,
    async: true,
  });

  let lastErr: Error | null = null;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    let nonRetryable = false;
    try {
      const res = await fetchFn(stepUrl, {
        method: 'POST',
        headers,
        body: payload,
      });
      if (res.ok) return;
      const err = new Error(`Auto-chain POST ${stepUrl} returned HTTP ${res.status}`);
      if ((res.status >= 500 || res.status === 429) && attempt < maxAttempts) {
        lastErr = err;
        const waitMs = delays[attempt - 1] ?? 2000;
        if (waitMs > 0) await new Promise(r => setTimeout(r, waitMs));
        continue;
      }
      nonRetryable = res.status >= 400 && res.status < 500 && res.status !== 429;
      throw err;
    } catch (err) {
      lastErr = err instanceof Error ? err : new Error(String(err));
      if (!nonRetryable && attempt < maxAttempts) {
        const waitMs = delays[attempt - 1] ?? 2000;
        if (waitMs > 0) await new Promise(r => setTimeout(r, waitMs));
        continue;
      }
      throw lastErr;
    }
  }
}

async function persistAsyncFailure(
  transports: OrchestratorTransports,
  fallbackCp: DebateCheckpoint,
  stageLabel: string,
  err: unknown,
): Promise<void> {
  if (!transports.checkpoints) return;
  const msg = err instanceof Error ? err.message : String(err);
  transports.checkpoints.beginLastWord?.();
  try {
    const latest = (await transports.checkpoints.load(fallbackCp.run_token)) || fallbackCp;
    if (latest.cancelled) return;
    if (
      typeof transports.checkpoints.isCancelled === 'function' &&
      (await transports.checkpoints.isCancelled(fallbackCp.run_token).catch(() => false))
    ) {
      return;
    }
    if (latest.done && latest.error) return;
    await transports.checkpoints.save(latest.run_token, {
      ...latest,
      done: true,
      error: `${stageLabel}: ${msg}`,
    });
  } catch (saveErr) {
    console.error('[debate-engine-ts] failed to persist async failure checkpoint:', saveErr);
  }
}

function scheduleAutoChain(
  req: Request,
  runToken: string,
  expectedStage: string,
  options: EdgeRouterOptions,
  failureContext?: { transports: OrchestratorTransports; cp: DebateCheckpoint },
): boolean {
  const waitUntilFn = resolveWaitUntil(options);
  const runChain = () =>
    triggerAutoChainPost(req, runToken, expectedStage, options).catch(async err => {
      console.error('[debate-engine-ts] auto-chain failed:', err);
      if (failureContext) {
        await persistAsyncFailure(
          failureContext.transports,
          failureContext.cp,
          `AUTO_CHAIN(${expectedStage})`,
          err,
        );
      }
    });
  if (waitUntilFn) {
    waitUntilFn(runChain());
    return true;
  }
  if (options.onAutoChain) {
    void runChain();
    return true;
  }
  return false;
}

function summarizeCheckpoint(cp: DebateCheckpoint) {
  const studentReport =
    cp.bad_testimony_dashboard?.enabled && cp.bad_testimony_dashboard?.config?.studentViewEnabled
      ? buildStudentBadTestimonyReportForCheckpoint(cp)
      : null;
  return {
    ok: true,
    run_token: cp.run_token,
    status: cp.cancelled ? 'cancelled' : cp.done ? (cp.error ? 'failed' : 'done') : 'running',
    stage_cursor: cp.stage_cursor,
    completed_stages: cp.completed_stages,
    done: cp.done,
    debate_id: cp.debate_id,
    panel_expected: cp.seats?.panel_expected || cp.panel_meta?.panel_expected || [],
    score_result: cp.score_result,
    drive_file_id: cp.drive_file_id,
    drive_file_name: cp.drive_file_name,
    salvage_written: cp.salvage_written,
    call_costs_count: cp.call_costs.length,
    error: cp.error,
    ...(studentReport ? { bad_testimony_student_report: studentReport } : {}),
  };
}

export async function handleRequest(req: Request, options: EdgeRouterOptions = {}): Promise<Response> {
  const maxBodyBytes = options.maxBodyBytes ?? Number(getEnv('ENGINE_MAX_BODY_BYTES') || 4 * 1024 * 1024);
  const authToken = options.authToken !== undefined ? options.authToken : (getEnv('ENGINE_AUTH_TOKEN') || null);
  const engineSha =
    options.engineSha ??
    (getEnv('ENGINE_GIT_SHA') || getEnv('VERCEL_GIT_COMMIT_SHA') || getEnv('ENGINE_SHA') || 'offline-dev');
  const method = req.method.toUpperCase();
  const parsedUrl = new URL(req.url);
  const pathname = normalizePath(parsedUrl.pathname);

  const vercelOidcToken = (req.headers.get('x-vercel-oidc-token') || '').trim() || undefined;
  const getTransports = (): OrchestratorTransports =>
    options.transports ||
    createLiveTransportsFromEnv({
      ...(options.fetchImpl ? { fetchImpl: options.fetchImpl, llmFetchImpl: options.fetchImpl } : {}),
      ...(vercelOidcToken ? { vercelOidcToken } : {}),
    });

  try {
    if (method === 'GET' && pathname === '/health') {
      const g = globalThis as Record<string, unknown>;
      const runtime =
        typeof g.Deno === 'object' && g.Deno !== null
          ? 'deno-edge'
          : getEnv('VERCEL') === '1'
            ? 'vercel-fluid-node'
            : 'web-standard';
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
        const t0 = Date.now();
        console.log(
          `[debate-engine-ts] stage=${initial.stage_cursor} seat=router phase=start ms=0 ok=true run_token=${initial.run_token}`,
        );
        try {
          if (transports.checkpoints) {
            await transports.checkpoints.save(initial.run_token, initial);
          }
          const stepped = await stepDebate(initial, transports);
          const elapsed = Date.now() - t0;
          console.log(
            `[debate-engine-ts] stage=${initial.stage_cursor} seat=router phase=done ms=${elapsed} ok=${!stepped.error} next=${stepped.stage_cursor} run_token=${stepped.run_token}`,
          );
          emitStageMetric(options, initial.stage_cursor, stepped.error ? 'error' : 'ok', elapsed);
          const cancelledAfterStep =
            stepped.cancelled === true ||
            (typeof transports.checkpoints?.isCancelled === 'function' &&
              (await transports.checkpoints.isCancelled(stepped.run_token).catch(() => false)));
          const chained =
            !stepped.done && !cancelledAfterStep && autoChain
              ? scheduleAutoChain(req, stepped.run_token, stepped.stage_cursor, options, {
                  transports,
                  cp: stepped,
                })
              : false;
          return {
            ...summarizeCheckpoint(stepped),
            auto_chained: chained,
          };
        } catch (err) {
          const elapsed = Date.now() - t0;
          console.log(
            `[debate-engine-ts] stage=${initial.stage_cursor} seat=router phase=error ms=${elapsed} ok=false run_token=${initial.run_token}`,
          );
          emitStageMetric(options, initial.stage_cursor, 'error', elapsed);
          throw err;
        }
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

    // POST /v1/debate/step (or /api/debate/step) -- advance an existing debate checkpoint by exactly ONE granular stage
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
      const alreadyCancelled =
        existing.cancelled === true ||
        (typeof transports.checkpoints.isCancelled === 'function' &&
          (await transports.checkpoints.isCancelled(runToken).catch(() => false)));
      if (alreadyCancelled) {
        emitStageMetric(options, existing.stage_cursor, 'skipped', 0);
        return jsonResponse(
          200,
          {
            ...summarizeCheckpoint({
              ...existing,
              done: true,
              cancelled: true,
              error: existing.error || 'cancelled by operator',
            }),
            skipped: true,
            reason: 'run_cancelled',
            auto_chained: false,
          },
          engineSha,
        );
      }
      const expectedStage = typeof body.expected_stage === 'string' ? body.expected_stage.trim() : '';
      if (expectedStage && (existing.done || existing.stage_cursor !== expectedStage)) {
        emitStageMetric(options, existing.stage_cursor, 'skipped', 0);
        return jsonResponse(
          200,
          {
            ...summarizeCheckpoint(existing),
            skipped: true,
            reason: 'stage_already_advanced',
          },
          engineSha,
        );
      }

      const autoChain = body.auto_chain !== false;
      const waitUntilFn = resolveWaitUntil(options);
      if (body.async === true && waitUntilFn) {
        const runAsyncStep = async (): Promise<void> => {
          const t0 = Date.now();
          let latestCp: DebateCheckpoint = existing;
          console.log(
            `[debate-engine-ts] stage=${existing.stage_cursor} seat=router phase=start ms=0 ok=true run_token=${existing.run_token}`,
          );
          try {
            const stepped = await stepDebate(existing, transports);
            latestCp = stepped;
            const elapsed = Date.now() - t0;
            console.log(
              `[debate-engine-ts] stage=${existing.stage_cursor} seat=router phase=done ms=${elapsed} ok=${!stepped.error} next=${stepped.stage_cursor} run_token=${stepped.run_token}`,
            );
            emitStageMetric(options, existing.stage_cursor, stepped.error ? 'error' : 'ok', elapsed);
            if (
              !stepped.done &&
              !stepped.cancelled &&
              autoChain &&
              !(
                typeof transports.checkpoints?.isCancelled === 'function' &&
                (await transports.checkpoints.isCancelled(stepped.run_token).catch(() => false))
              )
            ) {
              await triggerAutoChainPost(req, stepped.run_token, stepped.stage_cursor, options);
            }
          } catch (err) {
            const elapsed = Date.now() - t0;
            console.log(
              `[debate-engine-ts] stage=${existing.stage_cursor} seat=router phase=error ms=${elapsed} ok=false run_token=${existing.run_token}`,
            );
            emitStageMetric(options, existing.stage_cursor, 'error', elapsed);
            console.error(`[debate-engine-ts] async stage ${existing.stage_cursor} failed:`, err);
            await persistAsyncFailure(transports, latestCp, `ASYNC_STEP(${latestCp.stage_cursor})`, err);
          }
        };
        waitUntilFn(runAsyncStep());
        return jsonResponse(
          202,
          {
            ok: true,
            accepted: true,
            run_token: existing.run_token,
            stage_cursor: existing.stage_cursor,
            async: true,
          },
          engineSha,
        );
      }

      const executeStep = async (): Promise<Record<string, unknown>> => {
        const t0 = Date.now();
        console.log(
          `[debate-engine-ts] stage=${existing.stage_cursor} seat=router phase=start ms=0 ok=true run_token=${existing.run_token}`,
        );
        try {
          const stepped = await stepDebate(existing, transports);
          const elapsed = Date.now() - t0;
          console.log(
            `[debate-engine-ts] stage=${existing.stage_cursor} seat=router phase=done ms=${elapsed} ok=${!stepped.error} next=${stepped.stage_cursor} run_token=${stepped.run_token}`,
          );
          emitStageMetric(options, existing.stage_cursor, stepped.error ? 'error' : 'ok', elapsed);
          const cancelledAfterStep =
            stepped.cancelled === true ||
            (typeof transports.checkpoints?.isCancelled === 'function' &&
              (await transports.checkpoints.isCancelled(stepped.run_token).catch(() => false)));
          const chained =
            !stepped.done && !cancelledAfterStep && autoChain
              ? scheduleAutoChain(req, stepped.run_token, stepped.stage_cursor, options, {
                  transports,
                  cp: stepped,
                })
              : false;
          return {
            ...summarizeCheckpoint(stepped),
            auto_chained: chained,
          };
        } catch (err) {
          const elapsed = Date.now() - t0;
          console.log(
            `[debate-engine-ts] stage=${existing.stage_cursor} seat=router phase=error ms=${elapsed} ok=false run_token=${existing.run_token}`,
          );
          emitStageMetric(options, existing.stage_cursor, 'error', elapsed);
          throw err;
        }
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

    // GET /v1/debate/status/:run_token (or /api/debate/status?run_token=...) -- read live resumable debate checkpoint state
    if (pathname === '/v1/debate/status' || pathname.startsWith('/v1/debate/status/')) {
      if (method !== 'GET') {
        throw new ContractError(405, 'METHOD_NOT_ALLOWED', 'only GET is allowed on /v1/debate/status/:run_token');
      }
      requireAuth(req, authToken, options.allowUnauthenticated);
      const runToken =
        pathname === '/v1/debate/status'
          ? (parsedUrl.searchParams.get('run_token') || '').trim()
          : decodeURIComponent(pathname.slice('/v1/debate/status/'.length)).trim();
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
      const alreadyCancelled =
        existing.cancelled === true ||
        (typeof transports.checkpoints.isCancelled === 'function' &&
          (await transports.checkpoints.isCancelled(runToken).catch(() => false)));
      if (alreadyCancelled) {
        emitStageMetric(options, existing.stage_cursor, 'skipped', 0);
        return jsonResponse(
          200,
          {
            ...summarizeCheckpoint({
              ...existing,
              done: true,
              cancelled: true,
              error: existing.error || 'cancelled by operator',
            }),
            skipped: true,
            reason: 'run_cancelled',
            auto_chained: false,
          },
          engineSha,
        );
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
