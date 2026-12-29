export {
  DASHBOARD_ADMIN_SENDBACK_PROMPT_SLOT,
  DASHBOARD_ADMIN_STEP1_PROMPT_SLOT,
  DASHBOARD_BACKUP_AUDIT_PROMPT_SLOT,
  DASHBOARD_JUDGE_HEADER_SLOT,
  DASHBOARD_KEYSTONE_QUESTION_SLOT,
  DASHBOARD_SIGNOFF_RETRY_PROMPT_SLOT,
  DEFAULT_BAD_TESTIMONY_DASHBOARD_CONFIG,
  isBadTestimonyDashboardEnabled,
  resolveBadTestimonyDashboardConfig,
  type BadTestimonyDashboardConfig,
  type BadTestimonyDashboardRequestOptions,
  type BadTestimonyDashboardState,
  type BadTestimonyEntry,
  type BadTestimonyKeystoneGrantsEntry,
  type BadTestimonySignOffRecord,
  type BadTestimonyValidatedEntry,
} from './bad_testimony_dashboard.ts';

export const SERVICE_NAME = 'truth-debate-engine-ts';
export const SERVICE_VERSION = '0.73.17';
export const SCHEMA_VERSION = '2026-11-28.phase0.v1';

/** Live Rev 40..42 provider HTTP request timeout across Direct, Cure, PPJ, Early Alt (1500s). */
export const PROVIDER_TIMEOUT_MS = 1_500_000;
/** Live Rev 42 Direct LLM Call timeout parity (1500s). */
export const DIRECT_CALL_TIMEOUT_MS = PROVIDER_TIMEOUT_MS;
/** Live Rev 42 Cure Call timeout parity (1500s). */
export const CURE_CALL_TIMEOUT_MS = PROVIDER_TIMEOUT_MS;
/** Live Rev 40..42 panel completion deadline (1560s). */
export const PANEL_DEADLINE_MS = 1_560_000;

export const SUPPORTED_HANDLERS = [
  'panel-check',
  'assume-check-build',
  'reread-build',
  'reread-record',
  'resend-build',
  'es2-adjudicate',
  'sendback-extract',
  'validate-sendback-decision',
  'validate-gate-decision',
  'score-panel',
  'parse-judgment',
  'cure-unwrap',
  'sendback-apply',
  'gate-evaluate',
  'provider-route',
  'round-audit',
  'partial-judgments-collect',
  'call-costs-collect',
  'panel-empty-retry',
  'prompt-rules',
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
  runtime: string;
  engine_sha: string;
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

export async function sha256Hex(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text);
  const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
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

export interface Option1ChainSurvivalInput {
  /** Normalized or raw verdict tag (`HELD` | `PARTIAL` | `BROKEN`). Scoring is tag-agnostic across all three. */
  verdict?: string | null;
  defenseStanding?: string | null;
  challengeStanding?: string | null;
  /** Raw defender conceded/unexhibited premise count (`null`/`undefined` -> `NaN`, never coerced to `0` per R3). */
  defenderConceded?: number | null;
  /** Raw challenger conceded/unexhibited premise count (`null`/`undefined` -> `NaN`, never coerced to `0` per R3). */
  challengerConceded?: number | null;
  defenderBrokenLinks: number;
  challengerBrokenLinks: number;
  /** Parsed `KEYSTONE:` state (`STANDS` | `BROKEN` | `WITHDRAWN` | `UNDERDETERMINED` | `null`). */
  keyState: string | null;
  /** True when `verdict_raw` / judgment text is explicitly empty/missing (`C1(a)` -> `UNDERDETERMINED`). */
  emptyRawText?: boolean;
  defenderExclusivityBar?: string | null;
  challengerExclusivityBar?: string | null;
  /** When true (`rd386` parity), missing challenge standing + missing numeric count returns `word: null`. */
  nullOnMissingChallengeInfo?: boolean;
  /** The Challenger's keystone was pressed and stands (`challengerKeystoneHeld`). */
  challengerKeystoneHeld?: boolean;
}

/** True where the last `CHALLENGER KEYSTONE:` line of a judgment says HELD. */
export function challengerKeystoneHeld(rawText: string | null | undefined): boolean {
  const lines = [...String(rawText || '').matchAll(/^[\s*_`>\u2022-]*CHALLENGER KEYSTONE[*_`]*\s*:\s*[*_`]*\s*(.+)$/gim)];
  return /^(?:(?:C\d+|CK)\s*(?:--|\u2014|\u2013|-|:)?\s*)?HELD\b/i.test(lines.pop()?.[1] || '');
}

export interface Option1ChainSurvivalResult {
  word: 'DEFENDER WINS' | 'CHALLENGER WINS' | 'UNDERDETERMINED' | null;
  why: string | null;
  defCollapsed: boolean;
  chalCollapsed: boolean;
  keystoneFailedPositively: boolean;
}

/**
 * Wave AT (`v0.56.0`, `Ruling 122` Option 1, `WALL-15831`, `WALL-15835`, `WALL-15841 G1/G2`,
 * `WALL-15849 C1(a)`, `R2`, `R3`, `N1`):
 * Single shared pure Step 1 link-survival evaluator used by BOTH `core/panel_pipeline.ts` (`rd386`)
 * and `handlers/score_panel.ts` (`seatStep1ResultWord`).
 *
 * - Tag-agnostic across `HELD` / `PARTIAL` / `BROKEN` (`G1`/`G2`).
 * - `R3`/`N1`: never coerces `null`/`undefined` counts to `0` (`NaN` lets label `COLLAPSED` govern;
 *   finite numeric `c >= 2` always collapses even if standing text is stale).
 * - `C1(a)` + `WALL-15857 F1/N2`: missing (`undefined`), `null`, or empty `verdict_raw` fails closed
 *   to `UNDERDETERMINED` in TS in BOTH collapsed and non-collapsed cases. SQL parity on NEW Wave AT
 *   runs rests on the `[AUDIT v61 ... WORD: ...]` line written by the Wave AT engine
 *   (`public.judgment_result_word` reads that stored v61 word, so historical pre-Wave-AT rows keep
 *   their old stored v61 words, while new runs match TS/SQL 1:1 on all non-empty seats and
 *   empty/missing raw returns `UNDERDETERMINED` in TS vs `NULL` uncounted in SQL; `0/869` stored rows
 *   have empty `verdict_raw`).
 * - `R2`: non-empty `verdict_raw` with missing `KEYSTONE:` line (`keyState = null`): if Defender is
 *   `COLLAPSED` and Challenger survives -> `CHALLENGER WINS`; else -> `UNDERDETERMINED`.
 */
export function evaluateOption1ChainSurvival(
  input: Option1ChainSurvivalInput,
): Option1ChainSurvivalResult {
  const w = String(input.verdict ?? '')
    .trim()
    .toUpperCase()
    .replace(/-\d$/, '');
  if (!/^(?:HELD|PARTIAL|BROKEN)$/.test(w)) {
    return {
      word: null,
      why: 'no verdict',
      defCollapsed: false,
      chalCollapsed: false,
      keystoneFailedPositively: false,
    };
  }

  const dsRaw = String(input.defenseStanding ?? '').trim().toUpperCase();
  const csRaw = String(input.challengeStanding ?? '').trim().toUpperCase();
  const ds = dsRaw && dsRaw !== 'UNKNOWN' ? dsRaw : '';
  const cs = csRaw && csRaw !== 'UNKNOWN' ? csRaw : '';
  // R3: preserve raw numeric counts without null-to-0 coercion (`NaN` when missing)
  const dc =
    typeof input.defenderConceded === 'number' && Number.isFinite(input.defenderConceded)
      ? input.defenderConceded
      : NaN;
  const cc =
    typeof input.challengerConceded === 'number' && Number.isFinite(input.challengerConceded)
      ? input.challengerConceded
      : NaN;

  const defCollapsed = ds === 'COLLAPSED' || ds === 'KEYSTONE BROKEN' || ds === 'KEYSTONE NULL' || (Number.isFinite(dc) && dc >= 2);
  const chalCollapsed = cs === 'COLLAPSED' || cs === 'KEYSTONE BROKEN' || cs === 'KEYSTONE NULL' || (Number.isFinite(cc) && cc >= 2);
  const ks = input.keyState ? String(input.keyState).trim().toUpperCase() : null;
  const keystoneFailedPositively = ks === 'BROKEN' || ks === 'WITHDRAWN' || ks === 'CONCEDED';

  // C1(a) (WALL-15849 / WALL-15851): missing/empty verdict_raw returns UNDERDETERMINED in TS
  // in both collapsed and non-collapsed cases (live SQL judgment_result_word returns NULL).
  if (input.emptyRawText === true) {
    return {
      word: 'UNDERDETERMINED',
      why: 'empty verdict_raw (C1(a): fail-closed to UNDERDETERMINED; live SQL judgment_result_word returns NULL)',
      defCollapsed,
      chalCollapsed,
      keystoneFailedPositively,
    };
  }

  const defBrokenLinks = Math.max(0, Number(input.defenderBrokenLinks) || 0);
  const chalBrokenLinks = Math.max(0, Number(input.challengerBrokenLinks) || 0);
  const defExclBar = input.defenderExclusivityBar || null;
  const chalExclBar = input.challengerExclusivityBar || null;

  // Defender chain survives: KEYSTONE: STANDS AND not COLLAPSED (c <= 1) AND 0 defender broken links AND no exclusivity bar.
  if (ks === 'STANDS' && !defCollapsed && defBrokenLinks === 0 && !defExclBar) {
    return {
      word: 'DEFENDER WINS',
      why: null,
      defCollapsed,
      chalCollapsed,
      keystoneFailedPositively,
    };
  }

  // Defender chain fails: DEFENSE STANDING COLLAPSED (c >= 2) OR KEYSTONE BROKEN/WITHDRAWN (Ruling 122 Option 1).
  if (defCollapsed || keystoneFailedPositively) {
    const hasChallengeInfo = Boolean(cs) || Number.isFinite(cc);
    if (!hasChallengeInfo) {
      return {
        word: input.nullOnMissingChallengeInfo ? null : 'UNDERDETERMINED',
        why: 'no challenge standing',
        defCollapsed,
        chalCollapsed,
        keystoneFailedPositively,
      };
    }
    // Over a Defender that falls by its NULL keystone alone, only a keystone that was pressed and held wins.
    const byNullAlone = ds === 'KEYSTONE NULL' && !(dc >= 2) && cs !== 'KEYSTONE HELD' && input.challengerKeystoneHeld !== true;
    if (!chalCollapsed && chalBrokenLinks === 0 && !chalExclBar && !byNullAlone) {
      return {
        word: 'CHALLENGER WINS',
        why: null,
        defCollapsed,
        chalCollapsed,
        keystoneFailedPositively,
      };
    }
    const why = chalExclBar
      ? chalExclBar
      : chalCollapsed
        ? `CHALLENGE STANDING is ${cs === 'KEYSTONE BROKEN' || cs === 'KEYSTONE NULL' ? cs : 'COLLAPSED'} (Rulings 110 & 122 / two-strike rule: a failed challenger chain cannot hold CHALLENGER WINS)`
        : byNullAlone && chalBrokenLinks === 0
          ? 'DEFENSE STANDING is KEYSTONE NULL and the CHALLENGER KEYSTONE is not HELD'
          : `${chalBrokenLinks} CHALLENGER LINK BROKEN collision(s) (Rulings 110 & 122: CHALLENGER WINS requires 0 challenger broken links)`;
    return {
      word: 'UNDERDETERMINED',
      why,
      defCollapsed,
      chalCollapsed,
      keystoneFailedPositively,
    };
  }

  const why = defExclBar
    ? defExclBar
    : defBrokenLinks > 0
      ? `${defBrokenLinks} DEFENDER LINK BROKEN collision(s) (Rulings 110 & 122: DEFENDER WINS requires 0 defender broken links)`
      : `KEYSTONE is ${ks || 'missing'} (Rulings 110 & 122: DEFENDER WINS requires KEYSTONE: STANDS and non-collapsed CHALLENGER WINS requires KEYSTONE BROKEN/WITHDRAWN)`;
  return {
    word: 'UNDERDETERMINED',
    why,
    defCollapsed,
    chalCollapsed,
    keystoneFailedPositively,
  };
}
