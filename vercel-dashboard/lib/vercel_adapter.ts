import http from 'node:http';
import https from 'node:https';
import {
  brotliDecompressSync,
  createBrotliDecompress,
  createGunzip,
  createInflate,
  gunzipSync,
  inflateSync,
} from 'node:zlib';
import './working_builds.ts';
import { handleRequest, type EdgeRouterOptions } from '../engine/index.ts';
import { DATABASE_RESTART_DELAYS_MS, DATABASE_RESTART_THEN_EVERY_MS, fetchUntil, LAST_ANSWER_OF_A_STEP_MS, LAST_TRY_OF_A_STEP_MS } from '../engine/orchestrator/transports.ts';

function normalizeRequestHeaders(
  inputHeaders?: HeadersInit | null,
): Record<string, string> {
  const out: Record<string, string> = {};
  if (!inputHeaders) return out;
  if (inputHeaders instanceof Headers) {
    inputHeaders.forEach((v, k) => {
      out[k.toLowerCase()] = v;
    });
    return out;
  }
  if (Array.isArray(inputHeaders)) {
    for (const [k, v] of inputHeaders) {
      out[String(k).toLowerCase()] = String(v);
    }
    return out;
  }
  for (const [k, v] of Object.entries(inputHeaders)) {
    if (v !== undefined) out[k.toLowerCase()] = String(v);
  }
  return out;
}

function toBodyBuffer(body: BodyInit | null | undefined): Buffer | null {
  if (body == null) return null;
  if (typeof body === 'string') return Buffer.from(body, 'utf8');
  if (body instanceof Uint8Array) {
    return Buffer.from(body.buffer, body.byteOffset, body.byteLength);
  }
  if (body instanceof ArrayBuffer) return Buffer.from(body);
  if (ArrayBuffer.isView(body)) {
    return Buffer.from(body.buffer, body.byteOffset, body.byteLength);
  }
  return Buffer.from(String(body), 'utf8');
}

function decompressIfNeeded(buf: Buffer, encoding: string): Buffer {
  const enc = encoding.trim().toLowerCase();
  if (!enc || enc === 'identity' || buf.length === 0) return buf;
  if (enc === 'gzip' || enc === 'x-gzip') return gunzipSync(buf);
  if (enc === 'deflate') return inflateSync(buf);
  if (enc === 'br') return brotliDecompressSync(buf);
  return buf;
}

/**
 * Node.js 24 `http`/`https` fetch replacement with ZERO hidden 300-second `undici` `headersTimeout`.
 * Disables Node socket/request idle timeouts (`req.setTimeout(0)` and `sock.setTimeout(0)`) so
 * request deadlines are governed strictly by `init.signal` (`AbortController` in `postWithRetry`).
 */
export function createNodeLongTimeoutFetch(): typeof fetch {
  const execute = (
    rawUrl: string,
    method: string,
    headers: Record<string, string>,
    bodyBuf: Buffer | null,
    signal: AbortSignal | null | undefined,
    redirectsLeft: number,
  ): Promise<Response> =>
    new Promise((resolve, reject) => {
      if (signal?.aborted) {
        const abortErr = new Error('The operation was aborted');
        abortErr.name = 'AbortError';
        reject(abortErr);
        return;
      }

      const urlObj = new URL(rawUrl);
      const mod = urlObj.protocol === 'http:' ? http : https;
      const reqHeaders: Record<string, string> = { ...headers };
      if (bodyBuf && !('content-length' in reqHeaders)) {
        reqHeaders['content-length'] = String(bodyBuf.byteLength);
      }

      let settled = false;
      let activeStreamError: ((err: Error) => void) | null = null;
      const finishResolve = (resp: Response) => {
        if (settled) return;
        settled = true;
        cleanup();
        resolve(resp);
      };
      const finishReject = (err: Error) => {
        if (settled) return;
        settled = true;
        cleanup();
        reject(err);
      };

      const req = mod.request(
        urlObj,
        {
          method,
          headers: reqHeaders,
          timeout: 0,
        },
        res => {
          const status = res.statusCode ?? 500;
          const loc = res.headers.location;
          if (
            loc &&
            redirectsLeft > 0 &&
            (status === 301 || status === 302 || status === 303 || status === 307 || status === 308)
          ) {
            res.resume();
            const nextUrl = new URL(loc, urlObj).toString();
            const nextMethod = status === 303 ? 'GET' : method;
            const nextBody = status === 303 ? null : bodyBuf;
            const nextHeaders = status === 303 ? { ...reqHeaders } : reqHeaders;
            if (status === 303) {
              delete nextHeaders['content-length'];
              delete nextHeaders['content-type'];
            }
            cleanup();
            execute(nextUrl, nextMethod, nextHeaders, nextBody, signal, redirectsLeft - 1).then(
              r => {
                if (!settled) {
                  settled = true;
                  resolve(r);
                }
              },
              e => {
                if (!settled) {
                  settled = true;
                  reject(e);
                }
              },
            );
            return;
          }

          const isNullBody = status === 204 || status === 205 || status === 304;
          const rawCt = Array.isArray(res.headers['content-type'])
            ? res.headers['content-type'][0] || ''
            : String(res.headers['content-type'] || '');
          const isSse = rawCt.toLowerCase().includes('text/event-stream');

          if (isSse && !isNullBody) {
            const encHeader = Array.isArray(res.headers['content-encoding'])
              ? res.headers['content-encoding'][0] || ''
              : String(res.headers['content-encoding'] || '');
            const enc = encHeader.trim().toLowerCase();
            let streamSrc: NodeJS.ReadableStream = res;
            let decompressed = false;
            if (enc === 'gzip' || enc === 'x-gzip') {
              const gunzip = createGunzip();
              res.pipe(gunzip);
              streamSrc = gunzip;
              decompressed = true;
            } else if (enc === 'deflate') {
              const inflate = createInflate();
              res.pipe(inflate);
              streamSrc = inflate;
              decompressed = true;
            } else if (enc === 'br') {
              const brotli = createBrotliDecompress();
              res.pipe(brotli);
              streamSrc = brotli;
              decompressed = true;
            }
            const webHeaders = new Headers();
            for (const [k, v] of Object.entries(res.headers)) {
              if (v === undefined) continue;
              if (decompressed && (k === 'content-encoding' || k === 'content-length')) continue;
              if (Array.isArray(v)) {
                for (const item of v) webHeaders.append(k, item);
              } else {
                webHeaders.append(k, v);
              }
            }
            let streamClosed = false;
            const bodyStream = new ReadableStream<Uint8Array>({
              start(streamCtrl) {
                const failStream = (err: Error) => {
                  if (streamClosed) return;
                  streamClosed = true;
                  activeStreamError = null;
                  cleanup();
                  if (streamSrc !== res) {
                    (streamSrc as { destroy?: () => void }).destroy?.();
                  }
                  try {
                    streamCtrl.error(err);
                  } catch {
                    // stream already errored or closed
                  }
                };
                activeStreamError = failStream;
                streamSrc.on('data', (chunk: Buffer | string) => {
                  if (streamClosed) return;
                  const buf = typeof chunk === 'string' ? Buffer.from(chunk) : chunk;
                  if (buf.byteLength > 0) {
                    try {
                      streamCtrl.enqueue(new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength));
                    } catch {
                      // stream cancelled by consumer
                    }
                  }
                });
                streamSrc.on('end', () => {
                  if (streamClosed) return;
                  streamClosed = true;
                  activeStreamError = null;
                  cleanup();
                  try {
                    streamCtrl.close();
                  } catch {
                    // already closed
                  }
                });
                streamSrc.on('error', (err: Error) => failStream(err));
                if (streamSrc !== res) {
                  res.on('error', (err: Error) => failStream(err));
                }
              },
              cancel() {
                streamClosed = true;
                activeStreamError = null;
                cleanup();
                if (streamSrc !== res) {
                  (streamSrc as { destroy?: () => void }).destroy?.();
                }
                res.destroy();
                req.destroy();
              },
            });
            if (!settled) {
              settled = true;
              resolve(
                new Response(bodyStream, {
                  status,
                  statusText: res.statusMessage || '',
                  headers: webHeaders,
                }),
              );
            }
            return;
          }

          const chunks: Buffer[] = [];
          res.on('data', (chunk: Buffer | string) => {
            chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
          });
          res.on('error', err => finishReject(err));
          res.on('end', () => {
            try {
              const rawBuf = Buffer.concat(chunks);
              const encHeader = Array.isArray(res.headers['content-encoding'])
                ? res.headers['content-encoding'][0] || ''
                : String(res.headers['content-encoding'] || '');
              const decoded = decompressIfNeeded(rawBuf, encHeader);
              const decompressed = decoded !== rawBuf;
              const webHeaders = new Headers();
              for (const [k, v] of Object.entries(res.headers)) {
                if (v === undefined) continue;
                if (decompressed && (k === 'content-encoding' || k === 'content-length')) continue;
                if (Array.isArray(v)) {
                  for (const item of v) webHeaders.append(k, item);
                } else {
                  webHeaders.append(k, v);
                }
              }
              const bodyInit = isNullBody
                ? null
                : new Uint8Array(decoded.buffer, decoded.byteOffset, decoded.byteLength);
              finishResolve(
                new Response(bodyInit, {
                  status,
                  statusText: res.statusMessage || '',
                  headers: webHeaders,
                }),
              );
            } catch (err) {
              finishReject(err instanceof Error ? err : new Error(String(err)));
            }
          });
        },
      );

      req.setTimeout(0);
      req.on('socket', sock => {
        sock.setTimeout(0);
        sock.setKeepAlive(true, 30_000);
      });

      const onAbort = () => {
        const abortErr = new Error('The operation was aborted');
        abortErr.name = 'AbortError';
        req.destroy(abortErr);
        if (activeStreamError) {
          const fn = activeStreamError;
          activeStreamError = null;
          cleanup();
          fn(abortErr);
        } else {
          finishReject(abortErr);
        }
      };

      const cleanup = () => {
        if (signal) signal.removeEventListener('abort', onAbort);
      };

      if (signal) {
        signal.addEventListener('abort', onAbort, { once: true });
      }

      req.on('error', err => {
        if (activeStreamError) {
          const fn = activeStreamError;
          activeStreamError = null;
          cleanup();
          fn(err);
        } else {
          finishReject(err);
        }
      });
      if (bodyBuf && bodyBuf.byteLength > 0) {
        req.write(bodyBuf);
      }
      req.end();
    });

  return (async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const isReq = typeof Request !== 'undefined' && input instanceof Request;
    const rawUrl = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    const method = (init?.method || (isReq ? input.method : 'GET')).toUpperCase();
    const baseHeaders = isReq ? normalizeRequestHeaders(input.headers) : {};
    const initHeaders = normalizeRequestHeaders(init?.headers);
    const mergedHeaders = { ...baseHeaders, ...initHeaders };
    let bodyBuf: Buffer | null = null;
    if (init?.body !== undefined) {
      bodyBuf = toBodyBuffer(init.body);
    } else if (isReq && method !== 'GET' && method !== 'HEAD') {
      const ab = await input.arrayBuffer();
      if (ab.byteLength > 0) bodyBuf = Buffer.from(ab);
    }
    const signal = init?.signal ?? (isReq ? input.signal : undefined);
    return await execute(rawUrl, method, mergedHeaders, bodyBuf, signal, 5);
  }) as typeof fetch;
}

const DEFAULT_NODE_LONG_TIMEOUT_FETCH = createNodeLongTimeoutFetch();

export interface VercelPlatformHooks {
  waitUntil?: (p: Promise<unknown>) => void;
  metric?: (name: string, value: number, attributes?: Record<string, string>) => void;
  /** Optional env override for offline tests (defaults to `globalThis.process?.env`). */
  env?: Record<string, string | undefined>;
  /** Optional fetch implementation for the Supabase `odv1_chain_ts_step` relay POST. */
  fetchImpl?: typeof fetch;
  /** Optional retry backoff delays in ms for the `odv1_chain_ts_step` relay POST (default `DATABASE_RESTART_DELAYS_MS`). */
  chainRetryDelaysMs?: number[];
}

function readNodeEnv(key: string, envOverride?: Record<string, string | undefined>): string | undefined {
  if (envOverride && key in envOverride) return envOverride[key];
  const g = globalThis as Record<string, unknown>;
  const proc = g.process as { env?: Record<string, string | undefined> } | undefined;
  return proc?.env?.[key];
}

function createPgNetChainHook(
  supabaseUrl: string,
  serviceRoleKey: string,
  fetchFn: typeof fetch,
  delays: number[],
  thenEveryMs: number | undefined,
): NonNullable<EdgeRouterOptions['onAutoChain']> {
  const baseUrl = supabaseUrl.replace(/\/+$/, '');
  const rpcUrl = `${baseUrl}/rest/v1/rpc/odv1_chain_ts_step`;
  const errorsUrl = `${baseUrl}/rest/v1/debate_errors`;
  const startedAt = Date.now();
  const lastTryAt = startedAt + LAST_TRY_OF_A_STEP_MS;
  const endsAt = startedAt + LAST_ANSWER_OF_A_STEP_MS;
  /** The wait after a failed try, or null where no further try is left. */
  const waitAfter = (attempt: number): number | null => {
    const wait = delays[attempt - 1] ?? thenEveryMs;
    return wait !== undefined && Date.now() + wait <= lastTryAt ? wait : null;
  };

  const recordChainRelayFailure = async (
    runToken: string,
    expectedStage: string | undefined,
    err: Error,
    headers: Record<string, string>,
    attempts: number,
  ): Promise<void> => {
    const failMsg = `pg_net chain relay exhausted ${attempts} attempts (stage=${expectedStage || 'unknown'}): ${err.message}`.slice(0, 500);
    const nowIso = new Date().toISOString();
    // Both at the same time: neither may use up the seconds of the other.
    const cpUrl = `${baseUrl}/rest/v1/debate_checkpoints?run_token=eq.${encodeURIComponent(runToken)}&status=neq.cancelled`;
    await Promise.all([
      fetchUntil(fetchFn, endsAt, errorsUrl, {
        method: 'POST',
        headers: { ...headers, prefer: 'return=minimal' },
        body: JSON.stringify({
          workflow_id: 'debate-engine-ts',
          execution_id: runToken,
          engine: 'vercel-relay',
          node_name: 'odv1_chain_ts_step',
          error_message: failMsg,
          error_detail: `stage=${expectedStage || 'unknown'}; attempts=${attempts}; at=${nowIso}`,
        }),
      }, 10_000).catch(e => {
        console.error('[vercel-debate-api] failed to write debate_errors on chain relay failure:', e);
      }),
      fetchUntil(fetchFn, endsAt, cpUrl, {
        method: 'PATCH',
        headers: { ...headers, prefer: 'return=minimal' },
        body: JSON.stringify({
          status: 'failed',
          error: failMsg,
          updated_at: nowIso,
        }),
      }, 10_000).catch(e => {
        console.error('[vercel-debate-api] failed to mark debate_checkpoints failed on chain relay failure:', e);
      }),
    ]);
  };

  return async (runToken, _stepUrl, _authHeader, expectedStage) => {
    const payload = JSON.stringify({
      p_run_token: runToken,
      p_expected_stage: expectedStage || '',
    });
    const headers: Record<string, string> = {
      'content-type': 'application/json',
      apikey: serviceRoleKey,
      authorization: `Bearer ${serviceRoleKey}`,
    };

    for (let attempt = 1; ; attempt++) {
      let nonRetryable = false;
      try {
        const res = await fetchUntil(fetchFn, endsAt, rpcUrl, {
          method: 'POST',
          headers,
          body: payload,
        });
        if (res.ok) return;
        const bodyText = await res.text().catch(() => '');
        nonRetryable = res.status >= 400 && res.status < 500 && res.status !== 429;
        throw new Error(
          `odv1_chain_ts_step RPC HTTP ${res.status}${bodyText ? `: ${bodyText.slice(0, 180)}` : ''}`,
        );
      } catch (err) {
        const lastErr = err instanceof Error ? err : new Error(String(err));
        const waitMs = nonRetryable ? null : waitAfter(attempt);
        if (waitMs === null) {
          await recordChainRelayFailure(runToken, expectedStage, lastErr, headers, attempt);
          throw lastErr;
        }
        if (waitMs > 0) await new Promise(r => setTimeout(r, waitMs));
      }
    }
  };
}

export function buildVercelRouterOptions(
  hooks: VercelPlatformHooks = {},
  overrides: Partial<EdgeRouterOptions> = {},
): EdgeRouterOptions {
  const recordMetric = hooks.metric;
  const supabaseUrl = (readNodeEnv('SUPABASE_URL', hooks.env) || '').trim();
  const serviceKey = (readNodeEnv('SUPABASE_SERVICE_ROLE_KEY', hooks.env) || '').trim();
  const chainFetchFn = overrides.fetchImpl || hooks.fetchImpl || globalThis.fetch;
  const runtimeFetchFn = overrides.fetchImpl || hooks.fetchImpl || DEFAULT_NODE_LONG_TIMEOUT_FETCH;
  const givenDelays = overrides.chainRetryDelaysMs ?? hooks.chainRetryDelaysMs;
  const retryDelays = givenDelays ?? [...DATABASE_RESTART_DELAYS_MS];

  const defaultOnAutoChain =
    !overrides.onAutoChain && supabaseUrl && serviceKey
      ? createPgNetChainHook(supabaseUrl, serviceKey, chainFetchFn, retryDelays, givenDelays ? undefined : DATABASE_RESTART_THEN_EVERY_MS)
      : undefined;

  return {
    waitUntil: hooks.waitUntil,
    fetchImpl: runtimeFetchFn,
    onAutoChain: defaultOnAutoChain,
    onStageMetric(stage, outcome, durationMs) {
      if (!recordMetric) return;
      try {
        recordMetric('debate.stage.completed', 1, { stage, outcome });
        recordMetric('debate.stage.duration_ms', durationMs, { stage, outcome });
      } catch {
        // telemetry must never fail a debate stage
      }
    },
    ...overrides,
  };
}

export async function dispatchVercelDebateRequest(
  request: Request,
  hooks: VercelPlatformHooks = {},
  overrides: Partial<EdgeRouterOptions> = {},
): Promise<Response> {
  try {
    return await handleRequest(request, buildVercelRouterOptions(hooks, overrides));
  } catch (err) {
    console.error('[vercel-debate-api] uncaught route error:', err);
    const msg = err instanceof Error ? err.message : String(err);
    return new Response(
      JSON.stringify({ ok: false, error: msg, code: 'INTERNAL_ERROR' }),
      {
        status: 500,
        headers: { 'content-type': 'application/json; charset=utf-8' },
      },
    );
  }
}
