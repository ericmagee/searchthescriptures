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

export interface EdgeRouterOptions {
  maxBodyBytes?: number;
  authToken?: string | null;
  allowUnauthenticated?: boolean;
  engineSha?: string;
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
  // Support both direct (/health, /v1/execute/:h) and Supabase Edge Function prefix (/debate-engine-ts/...)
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

export async function handleRequest(req: Request, options: EdgeRouterOptions = {}): Promise<Response> {
  const maxBodyBytes = options.maxBodyBytes ?? Number(getEnv('ENGINE_MAX_BODY_BYTES') || 4 * 1024 * 1024);
  const authToken = options.authToken !== undefined ? options.authToken : (getEnv('ENGINE_AUTH_TOKEN') || null);
  const engineSha = options.engineSha ?? (getEnv('ENGINE_GIT_SHA') || 'offline-dev');
  const method = req.method.toUpperCase();
  const pathname = normalizePath(new URL(req.url).pathname);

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
      if (!authToken && options.allowUnauthenticated !== true) {
        throw new ContractError(503, 'AUTH_NOT_CONFIGURED', 'ENGINE_AUTH_TOKEN is not configured (fail-closed)');
      }
      if (authToken && !constantTimeTokenMatch(req.headers.get('authorization'), authToken)) {
        throw new ContractError(401, 'UNAUTHORIZED', 'missing or invalid Bearer token');
      }
      const handlerName = decodeURIComponent(pathname.slice('/v1/execute/'.length));
      if (!handlerName || handlerName.includes('/')) {
        throw new ContractError(404, 'NOT_FOUND', `invalid execute route: ${pathname}`);
      }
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
      const result = await executeHandler(handlerName, parsed);
      return jsonResponse(200, result, engineSha, result.output_sha256);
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
