import { execSync } from 'node:child_process';
import { timingSafeEqual } from 'node:crypto';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  ContractError,
  SCHEMA_VERSION,
  SERVICE_NAME,
  SERVICE_VERSION,
  SUPPORTED_HANDLERS,
  type HealthResponse,
  type ServiceErrorBody,
} from './contracts.ts';
import { executeHandler } from './handlers/index.ts';

export interface EngineServerOptions {
  maxBodyBytes?: number;
  authToken?: string | null;
  gitSha?: string;
}

export function resolveGitSha(cwd?: string): string {
  try {
    return execSync('git rev-parse --short HEAD', {
      cwd,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim() || 'unknown';
  } catch {
    return 'unknown';
  }
}

function constantTimeTokenMatch(headerValue: string | undefined, expectedToken: string): boolean {
  if (!headerValue || !headerValue.startsWith('Bearer ')) return false;
  const presented = Buffer.from(headerValue.slice('Bearer '.length), 'utf8');
  const expected = Buffer.from(expectedToken, 'utf8');
  if (presented.length !== expected.length) return false;
  return timingSafeEqual(presented, expected);
}

async function readJsonBody(req: http.IncomingMessage, maxBodyBytes: number): Promise<unknown> {
  const chunks: Buffer[] = [];
  let total = 0;

  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buf.length;
    if (total > maxBodyBytes) {
      throw new ContractError(413, 'PAYLOAD_TOO_LARGE', `request body exceeds ${maxBodyBytes} bytes`);
    }
    chunks.push(buf);
  }

  const text = Buffer.concat(chunks).toString('utf8');
  if (!text.trim()) {
    throw new ContractError(400, 'EMPTY_BODY', 'request body must contain JSON');
  }
  try {
    return JSON.parse(text) as unknown;
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    throw new ContractError(400, 'INVALID_JSON', `malformed JSON body: ${msg}`);
  }
}

function writeJson(
  res: http.ServerResponse,
  statusCode: number,
  body: unknown,
  gitSha: string,
): void {
  const payload = JSON.stringify(body);
  res.writeHead(statusCode, {
    'content-type': 'application/json; charset=utf-8',
    'content-length': String(Buffer.byteLength(payload, 'utf8')),
    'x-schema-version': SCHEMA_VERSION,
    'x-service-version': SERVICE_VERSION,
    'x-engine-sha': gitSha,
  });
  res.end(payload);
}

export function createEngineServer(options: EngineServerOptions = {}): http.Server {
  const maxBodyBytes = options.maxBodyBytes ?? Number(process.env.ENGINE_MAX_BODY_BYTES || 16 * 1024 * 1024);
  const authToken = options.authToken !== undefined ? options.authToken : process.env.ENGINE_AUTH_TOKEN || null;
  const gitSha = options.gitSha ?? resolveGitSha();

  return http.createServer(async (req, res) => {
    const method = (req.method || 'GET').toUpperCase();
    const rawUrl = (req.url || '/').split('?')[0];

    try {
      if (method === 'GET' && rawUrl === '/health') {
        const health: HealthResponse = {
          ok: true,
          service: SERVICE_NAME,
          service_version: SERVICE_VERSION,
          schema_version: SCHEMA_VERSION,
          node_version: process.version,
          git_sha: gitSha,
          handlers: SUPPORTED_HANDLERS,
          neutrality_policy: 'rulings-382-383-enforced-zero-corpus-and-zero-guard-exposure',
        };
        writeJson(res, 200, health, gitSha);
        return;
      }

      if (rawUrl.startsWith('/v1/execute/')) {
        if (method !== 'POST') {
          throw new ContractError(405, 'METHOD_NOT_ALLOWED', 'only POST is allowed on /v1/execute/:handler');
        }
        if (authToken && !constantTimeTokenMatch(req.headers.authorization, authToken)) {
          throw new ContractError(401, 'UNAUTHORIZED', 'missing or invalid Bearer token');
        }
        const handlerName = decodeURIComponent(rawUrl.slice('/v1/execute/'.length));
        if (!handlerName || handlerName.includes('/')) {
          throw new ContractError(404, 'NOT_FOUND', `invalid execute route: ${rawUrl}`);
        }
        const parsedBody = await readJsonBody(req, maxBodyBytes);
        const result = executeHandler(handlerName, parsedBody);
        writeJson(res, 200, result, gitSha);
        return;
      }

      throw new ContractError(404, 'NOT_FOUND', `no route for ${method} ${rawUrl}`);
    } catch (err) {
      if (err instanceof ContractError) {
        const errorBody: ServiceErrorBody = {
          ok: false,
          error: err.message,
          code: err.code,
          schema_version: SCHEMA_VERSION,
        };
        writeJson(res, err.statusCode, errorBody, gitSha);
        return;
      }
      const msg = err instanceof Error ? err.message : String(err);
      const internalBody: ServiceErrorBody = {
        ok: false,
        error: msg,
        code: 'INTERNAL_ERROR',
        schema_version: SCHEMA_VERSION,
      };
      writeJson(res, 500, internalBody, gitSha);
    }
  });
}

const isEntrypoint =
  Boolean(process.argv[1]) && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isEntrypoint) {
  const host = process.env.HOST || '127.0.0.1';
  const port = Number(process.env.PORT || 8787);
  const server = createEngineServer();
  server.listen(port, host, () => {
    const addr = server.address();
    const bound = addr && typeof addr === 'object' ? `${addr.address}:${addr.port}` : `${host}:${port}`;
    console.log(
      JSON.stringify({
        event: 'listening',
        service: SERVICE_NAME,
        service_version: SERVICE_VERSION,
        schema_version: SCHEMA_VERSION,
        bind: bound,
      }),
    );
  });
}
