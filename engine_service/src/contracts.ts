import { createHash } from 'node:crypto';

export const SERVICE_NAME = 'truth-debate-engine-service';
export const SERVICE_VERSION = '0.1.0';
export const SCHEMA_VERSION = '2026-11-28.phase0.v1';

export const SUPPORTED_HANDLERS = [
  'panel-check',
  'assume-check-build',
  'reread-build',
  'reread-record',
  'resend-build',
  'es2-adjudicate',
  'sendback-extract',
] as const;

export type HandlerName = (typeof SUPPORTED_HANDLERS)[number];
export type PassScope = 'panel' | 'alternate' | 'r2';

export interface ExecuteRequest<T = Record<string, unknown>> {
  schema_version: string;
  input: T;
}

export interface ExecuteResponse<T = unknown> {
  ok: true;
  handler: HandlerName;
  schema_version: string;
  service_version: string;
  output_sha256: string;
  data: T;
}

export interface ServiceErrorBody {
  ok: false;
  error: string;
  code: string;
  schema_version: string;
}

export interface HealthResponse {
  ok: true;
  service: string;
  service_version: string;
  schema_version: string;
  node_version: string;
  git_sha: string;
  handlers: readonly HandlerName[];
  neutrality_policy: string;
}

export class ContractError extends Error {
  readonly statusCode: number;
  readonly code: string;

  constructor(statusCode: number, code: string, message: string) {
    super(message);
    this.name = 'ContractError';
    this.statusCode = statusCode;
    this.code = code;
  }
}

export function sha256Hex(text: string): string {
  return createHash('sha256').update(text, 'utf8').digest('hex');
}

export function canonicalize(value: unknown): unknown {
  if (value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map(canonicalize);
  const rec = value as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const k of Object.keys(rec).sort()) {
    const v = rec[k];
    if (v !== undefined) out[k] = canonicalize(v);
  }
  return out;
}

export function canonicalJson(value: unknown): string {
  return JSON.stringify(canonicalize(value));
}

export function assertExecuteEnvelope(raw: unknown): ExecuteRequest<Record<string, unknown>> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new ContractError(400, 'INVALID_BODY', 'request body must be a JSON object');
  }
  const obj = raw as Record<string, unknown>;
  if (typeof obj.schema_version !== 'string' || !obj.schema_version) {
    throw new ContractError(422, 'MISSING_SCHEMA_VERSION', 'schema_version is required');
  }
  if (obj.schema_version !== SCHEMA_VERSION) {
    throw new ContractError(
      422,
      'SCHEMA_VERSION_MISMATCH',
      `expected schema_version=${SCHEMA_VERSION}, got ${obj.schema_version}`,
    );
  }
  if (!obj.input || typeof obj.input !== 'object' || Array.isArray(obj.input)) {
    throw new ContractError(422, 'MISSING_INPUT', 'input object is required');
  }
  return {
    schema_version: obj.schema_version,
    input: obj.input as Record<string, unknown>,
  };
}
