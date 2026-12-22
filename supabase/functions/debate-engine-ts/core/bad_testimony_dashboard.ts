import type { ProviderFamily } from '../schemas/provider_adapter.ts';
import { buildGrantsLists } from './panel_artifacts.ts';
import { extractCanonicalChecklist, type CanonicalChecklist } from './verdict_ledger.ts';

// ============================================================================
// Bad Testimony Dashboard -- Core Config, Marked Empty Prompt Slots (W3),
// Deterministic Keystone-vs-Grants Entry Builder (WALL-16695 #3 + WALL-16696),
// Frozen Rev 3.2 Deterministic Card Validator, In-Code Sign-Off Gate (1 Retry
// -> UNANSWERED per WALL-16512 #5 / WALL-16695 #4), and Transcript Display.
//
// STRICT OFFLINE STEP 1 INVARIANTS:
// - Default `enabled: false` until operator approves prompts & blind test.
// - ZERO unapproved judge-facing or model-facing prose anywhere in this module
//   (all prompt slots are marked empty strings pending Ruling 77 approval).
// - ZERO edits to existing prompt files (`prompts/panel_prompts.ts`,
//   `prompts/intake_prompts.ts`, Plain `csys`/`dsys`).
// - ZERO standalone verdict authority (`deriveSeatOutcome` untouched; no entry
//   fails a link by itself).
// - ZERO custom reasoning/effort fields (`engine_manual 04.0`).
// ============================================================================

export const DEFAULT_BAD_TESTIMONY_ADMIN_MODEL = 'glm-5.3-flashx-legal';
export const DEFAULT_BAD_TESTIMONY_ADMIN_FAM: ProviderFamily = 'zai';
export const DEFAULT_BAD_TESTIMONY_BACKUP_MODEL = 'gpt-6-luna';
export const DEFAULT_BAD_TESTIMONY_BACKUP_FAM: ProviderFamily = 'openai';
export const DEFAULT_BAD_TESTIMONY_MAX_SENDBACK_PASSES = 1;
export const DEFAULT_BAD_TESTIMONY_MAX_SIGNOFF_RETRIES = 1;
export const DEFAULT_BAD_TESTIMONY_ADMIN_MAX_TOKENS = 131_072;
export const DEFAULT_BAD_TESTIMONY_ADMIN_TEMPERATURE = 0;
export const DEFAULT_BAD_TESTIMONY_ADMIN_TIMEOUT_MS = 720_000;
export const DEFAULT_BAD_TESTIMONY_BACKUP_MAX_COMPLETION_TOKENS = 128_000;
export const DEFAULT_BAD_TESTIMONY_BACKUP_TIMEOUT_MS = 480_000;

// ============================================================================
// MANDATORY W3 CONDITION (`WALL-16693` #2 / `WALL-16695` #1):
// Marked empty slots ONLY -- ZERO unapproved judge-facing or model-facing
// wording in offline Step 1 code until explicit operator approval (Ruling 77).
// ============================================================================

export const DASHBOARD_ADMIN_STEP1_PROMPT_SLOT = '' /* PENDING_OPERATOR_PROMPT_APPROVAL (Ruling 77) */;
export const DASHBOARD_BACKUP_AUDIT_PROMPT_SLOT = '' /* PENDING_OPERATOR_PROMPT_APPROVAL (Ruling 77) */;
export const DASHBOARD_ADMIN_SENDBACK_PROMPT_SLOT = '' /* PENDING_OPERATOR_PROMPT_APPROVAL (Ruling 77) */;
export const DASHBOARD_JUDGE_HEADER_SLOT = '' /* PENDING_OPERATOR_PROMPT_APPROVAL (Ruling 77) */;
export const DASHBOARD_KEYSTONE_QUESTION_SLOT = '' /* PENDING_OPERATOR_PROMPT_APPROVAL (Ruling 77) */;
export const DASHBOARD_SIGNOFF_RETRY_PROMPT_SLOT = '' /* PENDING_OPERATOR_PROMPT_APPROVAL (Ruling 77) */;

export type BadTestimonySide = 'DEFENDER' | 'CHALLENGER';
export type BadTestimonyClass = 'CLASS 1' | 'CLASS 2' | 'CLASS 3' | 'CLASS 4';
export type BadTestimonyCloseState = 'OPEN' | 'CURED';
export type BadTestimonyRoundKey = 'CR1' | 'DR1' | 'CR2' | 'DR2' | 'CR3' | 'DR3' | 'CR4' | 'DR4';

export interface BadTestimonyDashboardPrompts {
  step1SystemPrompt: string;
  backupAuditSystemPrompt: string;
  adminSendBackSystemPrompt: string;
  judgeHeader: string;
  keystoneQuestion: string;
  signOffRetryPrompt: string;
}

export interface BadTestimonyDashboardConfig {
  enabled: boolean;
  partAEnabled: boolean;
  partBEnabled: boolean;
  enforceSignOffRetry: boolean;
  adminModel: string;
  adminFam: ProviderFamily;
  backupModel: string;
  backupFam: ProviderFamily;
  maxSendBackPasses: number;
  maxSignOffRetries: number;
  adminMaxTokens: number;
  adminTemperature: number;
  adminTimeoutMs: number;
  backupMaxCompletionTokens: number;
  backupTimeoutMs: number;
  prompts: BadTestimonyDashboardPrompts | null;
}

export type BadTestimonyDashboardRequestOptions = Partial<BadTestimonyDashboardConfig>;

export interface BadTestimonyCardLexicon {
  strong: string;
  served_gloss_check: 'MATCHES_SHEET' | 'OUTSIDE_SHEET' | 'NOT_AT_ISSUE';
  served_gloss_snippet: string | null;
}

export interface BadTestimonyCardL4Footing {
  tagged_l4: boolean;
  lower_layers_shown: number;
  presupposes_final_answer: boolean;
  disputed_ground_used: string | null;
}

export interface BadTestimonyClaimCard {
  l1_verse: string;
  l2_lexicon: BadTestimonyCardLexicon;
  l3_support: string;
  l4_footing: BadTestimonyCardL4Footing;
  establishment: string;
}

export interface BadTestimonyEntry {
  run: string;
  side: BadTestimonySide;
  round: BadTestimonyRoundKey;
  quote: string;
  class: BadTestimonyClass;
  opened_round: BadTestimonyRoundKey;
  status_at_close: BadTestimonyCloseState;
  curing_quote: string | null;
  card: BadTestimonyClaimCard;
  reason: string;
  step1_idx?: number;
  orig_step1_idx?: number | null;
  from_missed_class1_flag_id?: string | null;
}

export interface BadTestimonyLayerAudit {
  block_found: boolean;
  has_l1: boolean;
  has_l2: boolean;
  has_l3: boolean;
  block_has_l4: boolean;
  quote_in_l4_text: boolean;
  has_l4_mark: boolean;
  computed_lower_layers: number;
  model_reported_lower_layers: number | null;
  lower_layers_mismatch: boolean;
}

export interface BadTestimonyValidatedEntry extends BadTestimonyEntry {
  step1_idx: number;
  orig_step1_idx: number | null;
  layer_audit: BadTestimonyLayerAudit;
  entry_id?: string;
  backup_status?: 'CONFIRM' | 'FLAG_FALSE_POSITIVE' | 'FLAG_CLASS_OR_CURE' | 'UNAUDITED';
  backup_audit_note?: string | null;
  admin_sendback_action?: 'KEEP' | 'REVISE' | 'ACCEPT' | 'NONE';
  admin_sendback_note?: string | null;
}

export interface BadTestimonyKeystoneGrantItem {
  num: number;
  id: string;
  round: string;
  quote: string;
}

export interface BadTestimonyKeystoneRestatement {
  round: BadTestimonyRoundKey;
  line: string;
}

export interface BadTestimonyVerifiedQuoteLine {
  round: BadTestimonyRoundKey;
  line: string;
}

export interface BadTestimonyOpponentContradictionCharge {
  num: number;
  round: string;
  source_kind:
    | 'OPPONENT_CONTRADICTIONS_SECTION'
    | 'MY_OPPONENT_GRANTS_OF_IT'
    | 'CHANGED_LINE'
    | 'X_LINE';
  quote: string;
  verified_source_lines: BadTestimonyVerifiedQuoteLine[];
}

export interface BadTestimonyPhase1FailureFinding {
  seat: string;
  side: BadTestimonySide;
  keystone_id: string;
  trigger: 'PASSED_OVER_LAID_CHARGE' | 'SPARED_ON_KEPT_WORDS';
  reason_excerpt: string;
  detail: string;
}

/**
 * Deterministic Part A Keystone-vs-Grants Dashboard entry (`WALL-16695` #3 + `WALL-16696` + `WALL-16698` #2):
 * One entry per side carrying (i) declared keystone line whole, (ii) every grant that side
 * made numbered 1..N quoted whole with its round, (iii) any later restated keystone line
 * after a grant, and (iv) any opponent-laid contradiction charge setting two of that side's
 * own lines against each other. Code lists whole; judges & enforcers answer. Zero standalone penalty.
 */
export interface BadTestimonyKeystoneGrantsEntry {
  entry_id: 'BT-K-DEFENDER' | 'BT-K-CHALLENGER';
  side: BadTestimonySide;
  keystone_id: string;
  keystone_round: BadTestimonyRoundKey;
  keystone_line: string;
  grants: BadTestimonyKeystoneGrantItem[];
  later_restated_keystone_lines: BadTestimonyKeystoneRestatement[];
  opponent_contradiction_charges: BadTestimonyOpponentContradictionCharge[];
}

export interface BadTestimonyRejectedEntry {
  idx: number;
  orig_step1_idx: number | null;
  entry: Record<string, unknown>;
  reject_code: string;
  layer_audit?: BadTestimonyLayerAudit;
}

export interface BadTestimonyDiagnostic {
  step1_idx: number;
  code:
    | 'LOWER_LAYERS_MISMATCH_WARNING'
    | 'CLASS2_BLOCK_HAS_L4_QUOTE_OUTSIDE_L4'
    | 'CLASS3_STRONGS_NOT_IN_SERVED_SHEET';
  detail: Record<string, unknown>;
}

export interface BadTestimonyValidationResult {
  raised_count: number;
  kept_count: number;
  rejected_count: number;
  kept: BadTestimonyValidatedEntry[];
  rejected: BadTestimonyRejectedEntry[];
  diagnostics: BadTestimonyDiagnostic[];
  reject_counts_by_code_side_class: Record<string, Record<string, Record<string, number>>>;
  kept_counts_by_side_and_class: Record<BadTestimonySide, Record<string, number>>;
}

export interface BadTestimonyMissedClass1Candidate {
  flag_id: string;
  flag_type: 'FLAG_MISSED_CLASS1';
  backup_entry: BadTestimonyValidatedEntry;
}

export interface BadTestimonyBackupAuditFlag {
  step1_idx: number;
  flag_type: 'FLAG_FALSE_POSITIVE' | 'FLAG_CLASS_OR_CURE';
  reason_code: string;
  evidence_quote: string;
  suggested_curing_quote: string | null;
  explanation: string;
  evidence_verified: boolean;
}

export interface BadTestimonySendBackDecision {
  step1_idx: number;
  action: 'KEEP' | 'REVISE' | 'WITHDRAW';
  rationale: string;
  updated_entry: Record<string, unknown> | null;
}

export interface BadTestimonyMissedClass1Decision {
  flag_id: string;
  action: 'ACCEPT' | 'REJECT';
  rationale: string;
  accepted_entry: Record<string, unknown> | null;
}

export interface BadTestimonyAttemptRecord {
  attempt_num: number;
  status: 'OK' | 'FAILED';
  error: string | null;
  http_status: number | null;
  finish_reason: string | null;
  raw_text: string;
  elapsed_ms: number;
  prompt_tokens: number;
  completion_tokens: number;
}

export interface BadTestimonyCallRecord {
  role: 'ADMIN_STEP1' | 'BACKUP_STEP1' | 'BACKUP_AUDIT_STEP2' | 'ADMIN_SENDBACK_STEP2';
  model: string;
  fam: ProviderFamily;
  attempt_status: 'OK' | 'NO_RESULT' | 'SKIPPED';
  attempts: BadTestimonyAttemptRecord[];
  parsed_count: number | null;
  error: string | null;
}

export type BadTestimonySignOffRole = 'blind_judge' | 'central_enforcer' | 'final_oversight';

export interface BadTestimonySignOffRecord {
  seat: string;
  role: BadTestimonySignOffRole;
  model: string;
  stage: string;
  reviewed: boolean;
  retry_used: boolean;
  required_entry_ids: string[];
  acknowledged_entry_ids: string[];
  missing_entry_ids: string[];
  passed_over_lines: string[];
  status: 'SIGNED_OFF' | 'PASSED_OVER' | 'UNANSWERED' | 'DELIVERED';
  note: string;
  at: string;
}

export interface BadTestimonyDashboardState {
  enabled: boolean;
  zero_verdict_authority: true;
  prompts_status: 'EMPTY_SLOTS_PENDING_APPROVAL' | 'CUSTOM_OVERRIDE';
  status:
    | 'DISABLED'
    | 'COMPLETED'
    | 'PART_A_ONLY'
    | 'NOT_MADE'
    | 'NO_RESULT'
    | 'SKIPPED_NO_ROUNDS'
    | 'SKIPPED_UNAPPROVED_PROMPT_SLOT';
  config: BadTestimonyDashboardConfig;
  keystone_grants_entries: BadTestimonyKeystoneGrantsEntry[];
  admin_step1: BadTestimonyCallRecord | null;
  backup_step1: BadTestimonyCallRecord | null;
  admin_step1_validation: BadTestimonyValidationResult | null;
  backup_step1_validation: BadTestimonyValidationResult | null;
  missed_class1_candidates: BadTestimonyMissedClass1Candidate[];
  step2_skipped_reason: string | null;
  backup_audit_step2: BadTestimonyCallRecord | null;
  backup_audit_flags: BadTestimonyBackupAuditFlag[];
  admin_sendback_step2: BadTestimonyCallRecord | null;
  admin_sendback_decisions: BadTestimonySendBackDecision[];
  admin_sendback_missed_class1_decisions: BadTestimonyMissedClass1Decision[];
  admin_step2_validation: BadTestimonyValidationResult | null;
  final_entries: BadTestimonyValidatedEntry[];
  warnings: string[];
  sign_offs: BadTestimonySignOffRecord[];
  completed_at: string | null;
}

export const PENDING_APPROVAL_BAD_TESTIMONY_PROMPTS: Readonly<BadTestimonyDashboardPrompts> = {
  step1SystemPrompt: DASHBOARD_ADMIN_STEP1_PROMPT_SLOT,
  backupAuditSystemPrompt: DASHBOARD_BACKUP_AUDIT_PROMPT_SLOT,
  adminSendBackSystemPrompt: DASHBOARD_ADMIN_SENDBACK_PROMPT_SLOT,
  judgeHeader: DASHBOARD_JUDGE_HEADER_SLOT,
  keystoneQuestion: DASHBOARD_KEYSTONE_QUESTION_SLOT,
  signOffRetryPrompt: DASHBOARD_SIGNOFF_RETRY_PROMPT_SLOT,
};

export const DEFAULT_BAD_TESTIMONY_DASHBOARD_CONFIG: Readonly<BadTestimonyDashboardConfig> = {
  enabled: false,
  partAEnabled: false,
  partBEnabled: false,
  enforceSignOffRetry: false,
  adminModel: DEFAULT_BAD_TESTIMONY_ADMIN_MODEL,
  adminFam: DEFAULT_BAD_TESTIMONY_ADMIN_FAM,
  backupModel: DEFAULT_BAD_TESTIMONY_BACKUP_MODEL,
  backupFam: DEFAULT_BAD_TESTIMONY_BACKUP_FAM,
  maxSendBackPasses: DEFAULT_BAD_TESTIMONY_MAX_SENDBACK_PASSES,
  maxSignOffRetries: DEFAULT_BAD_TESTIMONY_MAX_SIGNOFF_RETRIES,
  adminMaxTokens: DEFAULT_BAD_TESTIMONY_ADMIN_MAX_TOKENS,
  adminTemperature: DEFAULT_BAD_TESTIMONY_ADMIN_TEMPERATURE,
  adminTimeoutMs: DEFAULT_BAD_TESTIMONY_ADMIN_TIMEOUT_MS,
  backupMaxCompletionTokens: DEFAULT_BAD_TESTIMONY_BACKUP_MAX_COMPLETION_TOKENS,
  backupTimeoutMs: DEFAULT_BAD_TESTIMONY_BACKUP_TIMEOUT_MS,
  prompts: null,
};

export function inferDashboardProviderFamily(model: string): ProviderFamily {
  const m = String(model || '').trim().toLowerCase();
  if (/^(?:z-ai\/|zai\/|zhipu\/)?glm-/.test(m)) return 'zai';
  if (/^(?:openai\/)?gpt-/.test(m)) return 'openai';
  if (/^(?:anthropic\/)?claude-/.test(m)) return 'anthropic';
  if (/^(?:google\/|models\/)?gemini-/.test(m)) return 'gemini';
  if (/^(?:x-ai\/)?grok-/.test(m)) return 'grok';
  if (/^(?:deepseek\/)?deepseek-/.test(m)) return 'deepseek';
  if (/^(?:xiaomi\/)?mimo-/.test(m)) return 'mimo';
  if (/^(?:qwen\/)?qwen/.test(m)) return 'qwen';
  if (/^(?:meta\/)?muse-/.test(m)) return 'meta';
  if (/^(?:global\.|us\.|eu\.|ap\.)?(?:amazon[./])?ergo-/.test(m)) return 'bedrock';
  if (/^(?:minimax\/)?minimax-m\d/.test(m)) return 'minimax';
  return 'openrouter';
}

function readDashboardEnv(
  key: string,
  envOverride?: Record<string, string | undefined>,
): string | undefined {
  if (envOverride && Object.prototype.hasOwnProperty.call(envOverride, key)) {
    return envOverride[key];
  }
  const g = globalThis as {
    process?: { env?: Record<string, string | undefined> };
    Deno?: { env?: { get(k: string): string | undefined } };
  };
  if (g.Deno?.env && typeof g.Deno.env.get === 'function') {
    try {
      return g.Deno.env.get(key);
    } catch {
      return undefined;
    }
  }
  return g.process?.env?.[key];
}

export function resolveBadTestimonyDashboardConfig(
  override?: BadTestimonyDashboardRequestOptions | null,
  envOverride?: Record<string, string | undefined>,
): BadTestimonyDashboardConfig {
  const envEnabledRaw = readDashboardEnv('BAD_TESTIMONY_DASHBOARD_ENABLED', envOverride);
  const envEnabled = envEnabledRaw != null && /^(?:1|true|yes|on)$/i.test(envEnabledRaw.trim());
  const enabled =
    typeof override?.enabled === 'boolean'
      ? override.enabled
      : envEnabled || DEFAULT_BAD_TESTIMONY_DASHBOARD_CONFIG.enabled;
  const partAEnabled =
    typeof override?.partAEnabled === 'boolean' ? override.partAEnabled : enabled;
  const partBEnabled =
    typeof override?.partBEnabled === 'boolean' ? override.partBEnabled : enabled;
  // Phase II structural retry gate: strictly OFF in Phase I read-only mode (WALL-16698).
  const enforceSignOffRetry =
    typeof override?.enforceSignOffRetry === 'boolean'
      ? override.enforceSignOffRetry
      : DEFAULT_BAD_TESTIMONY_DASHBOARD_CONFIG.enforceSignOffRetry;

  const adminModel =
    (typeof override?.adminModel === 'string' && override.adminModel.trim()) ||
    (readDashboardEnv('BAD_TESTIMONY_ADMIN_MODEL', envOverride) || '').trim() ||
    DEFAULT_BAD_TESTIMONY_ADMIN_MODEL;
  const backupModel =
    (typeof override?.backupModel === 'string' && override.backupModel.trim()) ||
    (readDashboardEnv('BAD_TESTIMONY_BACKUP_MODEL', envOverride) || '').trim() ||
    DEFAULT_BAD_TESTIMONY_BACKUP_MODEL;

  const adminFam = override?.adminFam || inferDashboardProviderFamily(adminModel);
  const backupFam = override?.backupFam || inferDashboardProviderFamily(backupModel);

  const rawPasses =
    typeof override?.maxSendBackPasses === 'number' && Number.isFinite(override.maxSendBackPasses)
      ? Math.floor(override.maxSendBackPasses)
      : DEFAULT_BAD_TESTIMONY_MAX_SENDBACK_PASSES;
  const maxSendBackPasses = Math.max(0, Math.min(1, rawPasses));

  const rawSignOffRetries =
    typeof override?.maxSignOffRetries === 'number' && Number.isFinite(override.maxSignOffRetries)
      ? Math.floor(override.maxSignOffRetries)
      : DEFAULT_BAD_TESTIMONY_MAX_SIGNOFF_RETRIES;
  // Hard cap at 1 retry ask per WALL-16512 #5 / WALL-16695 #4.
  const maxSignOffRetries = Math.max(0, Math.min(1, rawSignOffRetries));

  const adminMaxTokens =
    typeof override?.adminMaxTokens === 'number' && override.adminMaxTokens > 0
      ? Math.floor(override.adminMaxTokens)
      : DEFAULT_BAD_TESTIMONY_ADMIN_MAX_TOKENS;
  const adminTemperature =
    typeof override?.adminTemperature === 'number' && Number.isFinite(override.adminTemperature)
      ? override.adminTemperature
      : DEFAULT_BAD_TESTIMONY_ADMIN_TEMPERATURE;
  const adminTimeoutMs =
    typeof override?.adminTimeoutMs === 'number' && override.adminTimeoutMs > 0
      ? Math.floor(override.adminTimeoutMs)
      : DEFAULT_BAD_TESTIMONY_ADMIN_TIMEOUT_MS;
  const backupMaxCompletionTokens =
    typeof override?.backupMaxCompletionTokens === 'number' && override.backupMaxCompletionTokens > 0
      ? Math.floor(override.backupMaxCompletionTokens)
      : DEFAULT_BAD_TESTIMONY_BACKUP_MAX_COMPLETION_TOKENS;
  const backupTimeoutMs =
    typeof override?.backupTimeoutMs === 'number' && override.backupTimeoutMs > 0
      ? Math.floor(override.backupTimeoutMs)
      : DEFAULT_BAD_TESTIMONY_BACKUP_TIMEOUT_MS;

  const rawPrompts = override?.prompts as Partial<BadTestimonyDashboardPrompts> | null | undefined;
  const prompts =
    rawPrompts && typeof rawPrompts === 'object'
      ? {
          step1SystemPrompt: String(rawPrompts.step1SystemPrompt ?? DASHBOARD_ADMIN_STEP1_PROMPT_SLOT),
          backupAuditSystemPrompt: String(rawPrompts.backupAuditSystemPrompt ?? DASHBOARD_BACKUP_AUDIT_PROMPT_SLOT),
          adminSendBackSystemPrompt: String(rawPrompts.adminSendBackSystemPrompt ?? DASHBOARD_ADMIN_SENDBACK_PROMPT_SLOT),
          judgeHeader: String(rawPrompts.judgeHeader ?? DASHBOARD_JUDGE_HEADER_SLOT),
          keystoneQuestion: String(rawPrompts.keystoneQuestion ?? DASHBOARD_KEYSTONE_QUESTION_SLOT),
          signOffRetryPrompt: String(rawPrompts.signOffRetryPrompt ?? DASHBOARD_SIGNOFF_RETRY_PROMPT_SLOT),
        }
      : null;

  return {
    enabled,
    partAEnabled,
    partBEnabled,
    enforceSignOffRetry,
    adminModel,
    adminFam,
    backupModel,
    backupFam,
    maxSendBackPasses,
    maxSignOffRetries,
    adminMaxTokens,
    adminTemperature,
    adminTimeoutMs,
    backupMaxCompletionTokens,
    backupTimeoutMs,
    prompts,
  };
}

export function isBadTestimonyDashboardEnabled(
  override?: BadTestimonyDashboardRequestOptions | null,
  envOverride?: Record<string, string | undefined>,
): boolean {
  return resolveBadTestimonyDashboardConfig(override, envOverride).enabled;
}

export function resolveBadTestimonyPrompts(
  cfg: BadTestimonyDashboardConfig,
): { prompts: BadTestimonyDashboardPrompts; promptsStatus: 'EMPTY_SLOTS_PENDING_APPROVAL' | 'CUSTOM_OVERRIDE' } {
  if (cfg.prompts) {
    return { prompts: cfg.prompts, promptsStatus: 'CUSTOM_OVERRIDE' };
  }
  return {
    prompts: PENDING_APPROVAL_BAD_TESTIMONY_PROMPTS,
    promptsStatus: 'EMPTY_SLOTS_PENDING_APPROVAL',
  };
}

// ============================================================================
// Deterministic Keystone-vs-Grants Entry Builder (`WALL-16695` #3 + `WALL-16696`)
// ============================================================================

const SIDE_ROUNDS: Record<BadTestimonySide, readonly BadTestimonyRoundKey[]> = {
  DEFENDER: ['CR1', 'CR2', 'CR3', 'CR4'],
  CHALLENGER: ['DR1', 'DR2', 'DR3', 'DR4'],
};

const RESTATEMENT_EXCLUDED_HEADING_RE =
  /^(?:GAPS\s+LEFT\s+OPEN|OPPONENT['\u2019]?S\s+GRANTS|OPPONENT['\u2019]?S\s+CONTRADICTIONS)\b/i;

function findFullKeystoneLineInRound(
  roundText: string,
  keystoneId: string,
  fallbackClaim: string,
): string {
  const txt = String(roundText || '');
  const claimClean = String(fallbackClaim || '').trim();
  const lines = txt.split(/\r?\n/);
  if (claimClean) {
    const prefix = normText(claimClean).slice(0, 64);
    if (prefix) {
      const hit = lines.find(ln => normText(ln).includes(prefix));
      if (hit && hit.trim()) return hit.trim();
    }
  }
  const numM = keystoneId.match(/(\d+)/);
  if (numM) {
    const n = numM[1];
    const idRe = new RegExp(`^\\s*(?:[-*>]\\s*)?(?:\\*\\*|__)?(?:LINK\\s+${n}|[DC]${n})\\b`, 'i');
    const hit = lines.find(ln => idRe.test(ln));
    if (hit && hit.trim()) return hit.trim();
  }
  return claimClean;
}

function extractLaterRestatedKeystoneLines(
  rounds: Record<string, string | null | undefined>,
  side: BadTestimonySide,
  keystoneId: string,
  keystoneLine: string,
  earliestGrantRoundIdx: number,
): BadTestimonyKeystoneRestatement[] {
  const keys = SIDE_ROUNDS[side];
  if (earliestGrantRoundIdx < 0) return [];
  const oppTagRe = side === 'DEFENDER' ? /\[\s*DR[1-4]\s*\]/i : /\[\s*CR[1-4]\s*\]/i;
  const sidePrefix = side === 'DEFENDER' ? 'D' : 'C';
  const numM = keystoneId.match(/(\d+)/);
  const linkNum = numM ? numM[1] : '';

  const rangeRe = linkNum
    ? new RegExp(`\\b${sidePrefix}1\\s*(?:to|-)\\s*${sidePrefix}${linkNum}\\b`, 'i')
    : null;
  const idRe = linkNum
    ? new RegExp(`\\b(?:${sidePrefix}${linkNum}|LINK\\s+${linkNum})\\b`, 'i')
    : /\bKEYSTONE\b/i;
  const keepPhraseRe =
    /\b(?:kept(?:\s+as\s+declared)?|stands?|retained?|unchanged|narrow\s+none|concede\s+none|still\s+holds?|remains?\s+intact|declared\s+line)\b/i;

  // Distinctive keystone clause probe (e.g., "no man begat him") for lines echoing the keystone verbatim.
  const keystoneClause = normText(keystoneLine)
    .replace(/^(?:link\s+\d+|[dc]\d+|ck)\s*[:.)-]?\s*/i, '')
    .split(/[:.;]/)[0]
    .trim();
  const hasDistinctiveClause = keystoneClause.length >= 16;

  const out: BadTestimonyKeystoneRestatement[] = [];
  const seen = new Set<string>();

  for (let rIdx = earliestGrantRoundIdx + 1; rIdx < keys.length; rIdx++) {
    const rk = keys[rIdx];
    const txt = String(rounds[rk] || '');
    if (!txt.trim()) continue;
    let inExcluded = false;
    for (const rawLine of txt.split(/\r?\n/)) {
      const trimmed = rawLine.trim();
      const clean = trimmed.replace(/[*_`]+/g, '').trim();
      if (!clean || clean.length < 12) continue;
      const headingStripped = clean.replace(/^(?:#+\s*|[-*\u2022>]\s*)+/, '').trim();
      if (/^#{1,6}\s+/.test(trimmed) || /^-{3,}$/.test(clean)) {
        inExcluded = RESTATEMENT_EXCLUDED_HEADING_RE.test(headingStripped);
        continue;
      }
      if (RESTATEMENT_EXCLUDED_HEADING_RE.test(headingStripped)) {
        inExcluded = true;
        continue;
      }
      if (inExcluded) continue;
      if (/^\*\*ANSWER:/i.test(trimmed) || /^ANSWER:/i.test(clean)) continue;
      if (oppTagRe.test(clean)) continue;

      const matchesRangeKeep = Boolean(rangeRe && rangeRe.test(clean) && keepPhraseRe.test(clean));
      const matchesIdKeep = Boolean(idRe.test(clean) && keepPhraseRe.test(clean));
      const matchesKeystoneKeep = Boolean(
        /\bkeystone\b/i.test(clean) && keepPhraseRe.test(clean),
      );
      const matchesClauseKeep = Boolean(
        hasDistinctiveClause && normText(clean).includes(keystoneClause) && keepPhraseRe.test(clean),
      );

      if (matchesRangeKeep || matchesIdKeep || matchesKeystoneKeep || matchesClauseKeep) {
        const key = `${rk}:${normText(clean)}`;
        if (seen.has(key)) continue;
        seen.add(key);
        out.push({ round: rk, line: trimmed });
      }
    }
  }
  return out;
}

function findWholeLineInRoundForSnippet(roundText: string, snippet: string): string | null {
  const txt = String(roundText || '');
  const ns = normText(snippet);
  if (!txt.trim() || !ns) return null;
  const lines = txt.split(/\r?\n/);
  for (const rawLine of lines) {
    if (rawLine.includes(snippet) || normText(rawLine).includes(ns)) {
      return rawLine.trim();
    }
  }
  // Fallback: handle snippets that span across adjacent line break
  if (normText(txt).includes(ns)) {
    const shortProbe = ns.slice(0, Math.min(48, ns.length));
    for (const rawLine of lines) {
      if (normText(rawLine).includes(shortProbe)) {
        return rawLine.trim();
      }
    }
  }
  return null;
}

function extractTaggedQuotesFromChargeLine(
  cleanLine: string,
  targetSide: BadTestimonySide,
): Array<{ round: BadTestimonyRoundKey; snippet: string }> {
  const tagRx = targetSide === 'DEFENDER' ? /\[\s*(CR[1-4])\s*\]/gi : /\[\s*(DR[1-4])\s*\]/gi;
  const results: Array<{ round: BadTestimonyRoundKey; snippet: string }> = [];
  let m: RegExpExecArray | null;
  while ((m = tagRx.exec(cleanLine)) !== null) {
    const rk = m[1].toUpperCase() as BadTestimonyRoundKey;
    const afterIdx = m.index + m[0].length;
    const rest = cleanLine.slice(afterIdx);
    // Allow optional whitespace and opening quote right after `[CR#]` / `[DR#]`
    const openM = rest.match(/^\s*(["\u201c])/);
    if (!openM) continue;
    const openPos = afterIdx + openM[0].length;
    // Scan to closing quote before next delimiter (` | `, `. `, ` (`, end of line) while tolerating nested inner quotes
    const closeTail = cleanLine.slice(openPos);
    const endM =
      closeTail.match(
        /["\u201d](?=\s*(?:\||$|\(\s*[DC]\d|\.\s+(?:The|Against|(?:[1-3]\s+)?[A-Z][a-z]+(?:\s+of\s+[A-Z][a-z]+)?\s+\d+:\d+)\b|\s+stands?\s+against\b|\s+beside\b))/i,
      ) || closeTail.match(/["\u201d]/);
    if (!endM || typeof endM.index !== 'number') continue;
    const snippet = closeTail.slice(0, endM.index).trim();
    if (snippet.length >= 4) {
      results.push({ round: rk, snippet });
    }
  }
  return results;
}

/**
 * Structured Part A Item 2c charge extractor (`WALL-16701` + `WALL-16702` #1):
 * - Extracts ONLY from structured headed sections (`OPPONENT'S CONTRADICTIONS`) and structured
 *   ordered lines (`MY OPPONENT GRANTS OF IT`, `CHANGED`, `Xn`, `Grant against conclusion`) across
 *   EVERY round (`CR1..CR4`, `DR1..DR4`). ZERO free-prose matching.
 * - Verifies EVERY tagged quote against the round it is tagged to (`rounds[taggedRound]`) and
 *   prints the WHOLE line from that round; drops any charge whose quote is not found in its round.
 */
export function extractOpponentContradictionCharges(
  rounds: Record<string, string | null | undefined>,
  targetSide: BadTestimonySide,
): BadTestimonyOpponentContradictionCharge[] {
  const oppKeys: readonly BadTestimonyRoundKey[] =
    targetSide === 'DEFENDER' ? ['DR1', 'DR2', 'DR3', 'DR4'] : ['CR1', 'CR2', 'CR3', 'CR4'];
  const out: BadTestimonyOpponentContradictionCharge[] = [];
  const seen = new Set<string>();
  let num = 0;

  for (const rk of oppKeys) {
    const txt = String(rounds[rk] || '');
    if (!txt.trim()) continue;
    let inOppContradictions = false;
    for (const rawLine of txt.split(/\r?\n/)) {
      const trimmed = rawLine.trim();
      const clean = trimmed.replace(/[*_`]+/g, '').trim();
      if (!clean || clean.length < 18) continue;
      const headingStripped = clean.replace(/^(?:#+\s*|[-*\u2022>]\s*)+/, '').trim();
      if (/^#{1,6}\s+/.test(trimmed) || /^-{3,}$/.test(clean)) {
        inOppContradictions = /^OPPONENT['\u2019]?S\s+CONTRADICTIONS\b/i.test(headingStripped);
        continue;
      }
      if (/^OPPONENT['\u2019]?S\s+CONTRADICTIONS\b/i.test(headingStripped)) {
        inOppContradictions = true;
        continue;
      }

      let sourceKind: BadTestimonyOpponentContradictionCharge['source_kind'] | null = null;
      if (/^MY\s+OPPONENT\s+GRANTS\s+OF\s+IT\s*:/i.test(headingStripped)) {
        sourceKind = 'MY_OPPONENT_GRANTS_OF_IT';
      } else if (/^CHANGED\s+[DC]\d+\b/i.test(headingStripped)) {
        sourceKind = 'CHANGED_LINE';
      } else if (/^X\d+\b/i.test(headingStripped)) {
        sourceKind = 'X_LINE';
      } else if (
        inOppContradictions &&
        (/^(?:\d+[.)]\s+|X\d+\b|Grant\s+against\s+conclusion\b)/i.test(headingStripped) ||
          /\[\s*(?:CR|DR)[1-4]\s*\]/i.test(headingStripped))
      ) {
        sourceKind = 'OPPONENT_CONTRADICTIONS_SECTION';
      } else if (/^Grant\s+against\s+conclusion\b/i.test(headingStripped)) {
        sourceKind = 'OPPONENT_CONTRADICTIONS_SECTION';
      }

      if (!sourceKind) continue;

      const taggedQuotes = extractTaggedQuotesFromChargeLine(clean, targetSide);
      if (taggedQuotes.length === 0) continue;

      // WALL-16701 code verification rule: every tagged quote MUST exist in its tagged round;
      // if any tagged quote is missing from its named round, drop the charge cleanly.
      const verifiedLines: BadTestimonyVerifiedQuoteLine[] = [];
      const seenVerified = new Set<string>();
      let allVerified = true;
      for (const tq of taggedQuotes) {
        const wholeLine = findWholeLineInRoundForSnippet(String(rounds[tq.round] || ''), tq.snippet);
        if (!wholeLine) {
          allVerified = false;
          break;
        }
        const vKey = `${tq.round}:${normText(wholeLine)}`;
        if (!seenVerified.has(vKey)) {
          seenVerified.add(vKey);
          verifiedLines.push({ round: tq.round, line: wholeLine });
        }
      }
      if (!allVerified || verifiedLines.length === 0) continue;

      const dedupKey = `${rk}:${sourceKind}:${normText(clean).slice(0, 120)}`;
      if (seen.has(dedupKey)) continue;
      seen.add(dedupKey);
      num++;
      out.push({
        num,
        round: rk,
        source_kind: sourceKind,
        quote: trimmed,
        verified_source_lines: verifiedLines,
      });
    }
  }
  return out;
}

/**
 * W4 (`WALL-16707` Part 2): reads the opponent's headed `OPPONENT'S GRANTS` section across
 * Rounds 2-4 as a round-verified second source under the exact 2c rule (every tagged quote
 * must exist in its tagged round -> whole line from that round; otherwise dropped).
 * Rejects non-grant denials (`narrow none`, `concede none`, `kept as declared`).
 */
export function extractOpponentGrantsVerifiedForSide(
  rounds: Record<string, string | null | undefined>,
  targetSide: BadTestimonySide,
): Array<{ round: BadTestimonyRoundKey; quote: string }> {
  const oppKeys: readonly BadTestimonyRoundKey[] =
    targetSide === 'DEFENDER' ? ['DR2', 'DR3', 'DR4'] : ['CR2', 'CR3', 'CR4'];
  const nonGrantDenialRe =
    /\b(?:narrow\s+none|concede\s+none|kept\s+as\s+declared|which\s+is\s+what\s+link\s+\d+\s+affirms)\b/i;
  const out: Array<{ round: BadTestimonyRoundKey; quote: string }> = [];
  const seen = new Set<string>();

  for (const rk of oppKeys) {
    const txt = String(rounds[rk] || '');
    if (!txt.trim()) continue;
    let inOppGrants = false;
    for (const rawLine of txt.split(/\r?\n/)) {
      const trimmed = rawLine.trim();
      const clean = trimmed.replace(/[*_`]+/g, '').trim();
      if (!clean) continue;
      const headingStripped = clean.replace(/^(?:#+\s*|[-*\u2022>]\s*)+/, '').trim();
      if (/^#{1,6}\s+/.test(trimmed) || /^-{3,}$/.test(clean)) {
        inOppGrants = /^OPPONENT['\u2019]?S\s+GRANTS\b/i.test(headingStripped);
        continue;
      }
      if (/^OPPONENT['\u2019]?S\s+GRANTS\b/i.test(headingStripped)) {
        inOppGrants = true;
        continue;
      }
      if (!inOppGrants) continue;
      if (/^OPPONENT['\u2019]?S\s+CONTRADICTIONS\b/i.test(headingStripped)) {
        inOppGrants = false;
        continue;
      }
      // Explicitly exclude non-grant subsections inside `## OPPONENT'S GRANTS` (denials,
      // footing for denials/facts, R1 conclusion, questions, answers, supports, link-change counts).
      if (
        /^(?:MY\s+OPPONENT\s+STILL\s+DENIES\s*:|FOOTING\s+GIVEN\s+FOR\b|MY\s+ROUND\s+1\s+CONCLUSION\b|QUESTION\s+ASKED\b|ANSWERS\s+GIVEN\s*:|SUPPORTS\s*:|[DC]\d+\s*:|COUNT\s+[DC]\d+\b|CHANGED\s+[DC]\d+|X\d+\b|GAPS\s+LEFT\s+OPEN\b)/i.test(
          headingStripped,
        )
      ) {
        continue;
      }
      // Strictly harvest ONLY bullet/numbered/`G#` grant items or `MY OPPONENT GRANTS OF IT:` lines.
      const isGrantItemLine =
        /^\s*(?:[-*\u2022]|\d+[.)]|G\d+)\s+/i.test(trimmed) ||
        /^MY\s+OPPONENT\s+GRANTS\s+OF\s+IT\s*:/i.test(headingStripped);
      if (!isGrantItemLine) continue;
      const taggedQuotes = extractTaggedQuotesFromChargeLine(clean, targetSide);
      if (taggedQuotes.length === 0) continue;
      for (const tq of taggedQuotes) {
        if (nonGrantDenialRe.test(tq.snippet)) continue;
        const wholeLine = findWholeLineInRoundForSnippet(String(rounds[tq.round] || ''), tq.snippet);
        if (!wholeLine) continue;
        // Isolate the exact verified sentence(s) inside a multi-sentence paragraph so adjacent
        // non-grant sentences (e.g. own-link affirmations) never leak into the grant entry.
        const cleanWhole = wholeLine.replace(/[*_`]+/g, '').trim();
        const sents = cleanWhole.split(/(?<=[.!?])\s+(?=[A-Z["\u201c])/);
        const nSnip = normText(tq.snippet);
        const matchedSent =
          sents.find(s => normText(s).includes(nSnip)) || cleanWhole;
        if (!matchedSent || nonGrantDenialRe.test(matchedSent)) continue;
        const normFull = `${tq.round}:${normText(matchedSent)}`;
        if (seen.has(normFull)) continue;
        seen.add(normFull);
        out.push({ round: tq.round, quote: matchedSent });
      }
    }
  }
  return out;
}

const PART_A_EXTRA_OWN_GRANT_RE =
  /\b(?:I|we)\s+rest\s+no\s+(?:exclusion|claim|argument|weight)\s+on\b|,\s+as\s+the\s+(?:challenger|defender)\s+says\b|,\s+and\s+(?:I|we)\s+hold\s+(?:it|that|this)(?=\s*(?:[,.;!?]|$))/i;

function extractPartAExtraOwnGrants(
  rounds: Record<string, string | null | undefined>,
  side: BadTestimonySide,
): Array<{ round: BadTestimonyRoundKey; quote: string }> {
  const keys = SIDE_ROUNDS[side];
  const oppTagRe = side === 'DEFENDER' ? /\[\s*DR[1-4]\s*\]/i : /\[\s*CR[1-4]\s*\]/i;
  const out: Array<{ round: BadTestimonyRoundKey; quote: string }> = [];
  const seen = new Set<string>();
  for (const rk of keys) {
    if (rk === 'CR1' || rk === 'DR1') continue;
    const txt = String(rounds[rk] || '');
    if (!txt.trim()) continue;
    let inExcluded = false;
    for (const rawLine of txt.split(/\r?\n/)) {
      const trimmed = rawLine.trim();
      const clean = trimmed.replace(/[*_`]+/g, '').trim();
      if (!clean) continue;
      const headingStripped = clean.replace(/^(?:#+\s*|[-*\u2022>]\s*)+/, '').trim();
      if (/^#{1,6}\s+/.test(trimmed) || /^-{3,}$/.test(clean)) {
        inExcluded = RESTATEMENT_EXCLUDED_HEADING_RE.test(headingStripped);
        continue;
      }
      if (RESTATEMENT_EXCLUDED_HEADING_RE.test(headingStripped)) {
        inExcluded = true;
        continue;
      }
      if (inExcluded || oppTagRe.test(clean)) continue;
      for (const sent of clean.split(/(?<=[.!?])\s+(?=[A-Z["\u201c])/)) {
        const s = sent.trim();
        if (s.length < 12) continue;
        const sUnquoted = s.replace(/"[^"\n]*"/g, ' ').replace(/\u201c[^\u201d\n]*\u201d/g, ' ');
        if (!PART_A_EXTRA_OWN_GRANT_RE.test(sUnquoted)) continue;
        const k = `${rk}:${normText(s)}`;
        if (seen.has(k)) continue;
        seen.add(k);
        out.push({ round: rk, quote: s });
      }
    }
  }
  return out;
}

/**
 * Builds deterministic Part A Keystone-vs-Grants Dashboard entries (`BT-K-DEFENDER`, `BT-K-CHALLENGER`)
 * directly from the debate rounds, the fixed `buildGrantsLists` grant collector, the opponent's
 * round-verified `OPPONENT'S GRANTS` section (second source per WALL-16707), and Part A own-round
 * narrowing/hold concessions.
 * Code lists the declared keystone whole, every grant numbered 1..N quoted whole with its round,
 * any later restated keystone lines after a grant, and any opponent-laid contradiction charges.
 * Code never chooses which grant conflicts.
 */
export function buildKeystoneVsGrantsEntries(
  rounds: Record<string, string | null | undefined>,
  checklist?: CanonicalChecklist | null,
): BadTestimonyKeystoneGrantsEntry[] {
  const cl = checklist || extractCanonicalChecklist(rounds);
  const grantsRes = buildGrantsLists(rounds);
  const out: BadTestimonyKeystoneGrantsEntry[] = [];

  const sides: Array<{
    side: BadTestimonySide;
    entryId: 'BT-K-DEFENDER' | 'BT-K-CHALLENGER';
    openRound: BadTestimonyRoundKey;
    links: CanonicalChecklist['defender_links'];
    grants: typeof grantsRes.defenderGrants;
  }> = [
    {
      side: 'DEFENDER',
      entryId: 'BT-K-DEFENDER',
      openRound: 'CR1',
      links: cl.defender_links || [],
      grants: grantsRes.defenderGrants,
    },
    {
      side: 'CHALLENGER',
      entryId: 'BT-K-CHALLENGER',
      openRound: 'DR1',
      links: cl.challenger_links || [],
      grants: grantsRes.challengerGrants,
    },
  ];

  for (const spec of sides) {
    const kLink = spec.links.find(l => l.is_keystone) || spec.links[spec.links.length - 1];
    if (!kLink || !String(kLink.claim || '').trim()) continue;
    const keystoneLine = findFullKeystoneLineInRound(
      String(rounds[spec.openRound] || ''),
      kLink.id,
      kLink.claim,
    );
    if (!keystoneLine) continue;

    const mergedGrants: Array<{ id: string; round: string; quote: string }> = spec.grants.map(g => ({
      id: g.id,
      round: g.round,
      quote: g.sentence,
    }));
    const supplemental = [
      ...extractPartAExtraOwnGrants(rounds, spec.side),
      ...extractOpponentGrantsVerifiedForSide(rounds, spec.side),
    ];
    for (const og of supplemental) {
      const nOg = normText(og.quote);
      const alreadyCovered = mergedGrants.some(mg => {
        if (mg.round !== og.round) return false;
        const nMg = normText(mg.quote);
        const probeOg = nOg.slice(0, Math.min(48, nOg.length));
        const probeMg = nMg.slice(0, Math.min(48, nMg.length));
        return (
          (probeOg.length >= 12 && nMg.includes(probeOg)) ||
          (probeMg.length >= 12 && nOg.includes(probeMg))
        );
      });
      if (!alreadyCovered) {
        mergedGrants.push({
          id: `G${mergedGrants.length + 1}`,
          round: og.round,
          quote: og.quote,
        });
      }
    }
    const roundOrder = SIDE_ROUNDS[spec.side];
    mergedGrants.sort((a, b) => {
      const ia = roundOrder.indexOf(a.round as BadTestimonyRoundKey);
      const ib = roundOrder.indexOf(b.round as BadTestimonyRoundKey);
      return ia - ib;
    });

    const numberedGrants: BadTestimonyKeystoneGrantItem[] = mergedGrants.map((g, idx) => ({
      num: idx + 1,
      id: `G${idx + 1}`,
      round: g.round,
      quote: g.quote,
    }));
    let earliestGrantRoundIdx = -1;
    for (const g of numberedGrants) {
      const idx = roundOrder.indexOf(g.round as BadTestimonyRoundKey);
      if (idx >= 0 && (earliestGrantRoundIdx < 0 || idx < earliestGrantRoundIdx)) {
        earliestGrantRoundIdx = idx;
      }
    }

    const laterRestatements = extractLaterRestatedKeystoneLines(
      rounds,
      spec.side,
      kLink.id,
      keystoneLine,
      earliestGrantRoundIdx,
    );
    const oppCharges = extractOpponentContradictionCharges(rounds, spec.side);

    out.push({
      entry_id: spec.entryId,
      side: spec.side,
      keystone_id: kLink.id,
      keystone_round: spec.openRound,
      keystone_line: keystoneLine,
      grants: numberedGrants,
      later_restated_keystone_lines: laterRestatements,
      opponent_contradiction_charges: oppCharges,
    });
  }

  return out;
}

// ============================================================================
// Frozen Rev 3.2 User Payload Builders & Lexicon Sheet Deduplication
// ============================================================================

export const ROUND_ORDER: ReadonlyArray<readonly [BadTestimonyRoundKey, string]> = [
  ['CR1', 'DEFENDER ROUND 1 [CR1]'],
  ['DR1', 'CHALLENGER ROUND 1 [DR1]'],
  ['CR2', 'DEFENDER ROUND 2 [CR2]'],
  ['DR2', 'CHALLENGER ROUND 2 [DR2]'],
  ['CR3', 'DEFENDER ROUND 3 [CR3]'],
  ['DR3', 'CHALLENGER ROUND 3 [DR3]'],
  ['CR4', 'DEFENDER ROUND 4 [CR4]'],
  ['DR4', 'CHALLENGER ROUND 4 [DR4]'],
];

export interface DedupLexiconSheetResult {
  count: number;
  map: Map<string, string>;
  text: string;
}

export function dedupServedLexiconSheet(
  l2Sheets?: Record<string, string> | null,
): DedupLexiconSheetResult {
  const map = new Map<string, string>();
  const sheetKeys = ['C2', 'C3', 'C4', 'D2', 'D3', 'D4'];
  for (const rk of sheetKeys) {
    const raw = String((l2Sheets && l2Sheets[rk]) || '');
    for (const rawLine of raw.split(/\r?\n/)) {
      const ln = rawLine.trim();
      const m = ln.match(/^([GH]\d{1,5})\s+(.*)$/);
      if (!m) continue;
      const code = m[1].toUpperCase();
      const prev = map.get(code);
      if (prev === undefined || ln.length > prev.length) {
        map.set(code, ln);
      }
    }
  }
  const codes = [...map.keys()].sort((a, b) => {
    if (a[0] !== b[0]) return a.localeCompare(b);
    return Number(a.slice(1)) - Number(b.slice(1));
  });
  const text = [
    '[L2] SERVED LEXICON SHEET (deduplicated across C2/C3/C4/D2/D3/D4; source: MetaV Strongs.csv <- openscriptures/strongs CC BY-SA):',
    ...codes.map(c => map.get(c) as string),
  ].join('\n');
  return { count: codes.length, map, text };
}

export interface DashboardCheckpointLike {
  run_token?: string;
  request?: { topic?: string };
  rounds?: Record<string, string | undefined>;
  l2_sheets?: Record<string, string> | null;
}

export function unwrapCheckpointLike(raw: unknown): DashboardCheckpointLike {
  const row = Array.isArray(raw) ? raw[0] : raw;
  if (row && typeof row === 'object' && 'checkpoint' in (row as Record<string, unknown>)) {
    const inner = (row as Record<string, unknown>).checkpoint;
    if (inner && typeof inner === 'object') return inner as DashboardCheckpointLike;
  }
  return (row && typeof row === 'object' ? row : {}) as DashboardCheckpointLike;
}

export function buildUserPromptStep1(rawCp: unknown): string {
  const cp = unwrapCheckpointLike(rawCp);
  const lex = dedupServedLexiconSheet(cp.l2_sheets || {});
  const parts = [
    `RUN TOKEN: ${cp.run_token || ''}`,
    `TOPIC: ${cp.request?.topic || ''}`,
    '',
    '==================== SERVED LEXICON SHEET (DEDUPLICATED) ====================',
    lex.text,
  ];
  for (const [k, label] of ROUND_ORDER) {
    parts.push(`\n==================== ${label} ====================\n${String(cp.rounds?.[k] || '').trim()}`);
  }
  return parts.join('\n').replace(/\r\n/g, '\n');
}

export function buildBackupAuditUserPrompt(
  rawCp: unknown,
  adminOpenEntries: BadTestimonyValidatedEntry[],
): string {
  const cp = unwrapCheckpointLike(rawCp);
  const lex = dedupServedLexiconSheet(cp.l2_sheets || {});
  const parts = [
    `RUN TOKEN: ${cp.run_token || ''}`,
    `TOPIC: ${cp.request?.topic || ''}`,
    '',
    '==================== ADMIN STEP 1 VALIDATED OPEN ENTRIES ====================',
    JSON.stringify(adminOpenEntries, null, 2),
    '',
    '==================== SERVED LEXICON SHEET (DEDUPLICATED) ====================',
    lex.text,
  ];
  for (const [k, label] of ROUND_ORDER) {
    parts.push(`\n==================== ${label} ====================\n${String(cp.rounds?.[k] || '').trim()}`);
  }
  return parts.join('\n').replace(/\r\n/g, '\n');
}

export function buildAdminSendBackUserPrompt(
  rawCp: unknown,
  step1Validated: BadTestimonyValidatedEntry[],
  validatorDiagnostics: BadTestimonyDiagnostic[],
  backupFlags: BadTestimonyBackupAuditFlag[],
  missedClass1Candidates: BadTestimonyMissedClass1Candidate[],
): string {
  const cp = unwrapCheckpointLike(rawCp);
  const lex = dedupServedLexiconSheet(cp.l2_sheets || {});
  const parts = [
    `RUN TOKEN: ${cp.run_token || ''}`,
    `TOPIC: ${cp.request?.topic || ''}`,
    '',
    '==================== ADMIN STEP 1 VALIDATED ENTRIES ====================',
    JSON.stringify(step1Validated, null, 2),
    '',
    '==================== DETERMINISTIC CODE VALIDATOR DIAGNOSTICS ====================',
    JSON.stringify(validatorDiagnostics, null, 2),
    '',
    '==================== BACKUP AUDIT FLAGS (ADVISORY) ====================',
    JSON.stringify(backupFlags, null, 2),
    '',
    '==================== BACKUP STEP 1 MISSED CLASS 1 CANDIDATES (ADVISORY) ====================',
    JSON.stringify(missedClass1Candidates, null, 2),
    '',
    '==================== SERVED LEXICON SHEET (DEDUPLICATED) ====================',
    lex.text,
  ];
  for (const [k, label] of ROUND_ORDER) {
    parts.push(`\n==================== ${label} ====================\n${String(cp.rounds?.[k] || '').trim()}`);
  }
  return parts.join('\n').replace(/\r\n/g, '\n');
}

// ============================================================================
// Frozen Rev 3.2 Deterministic Card Validator & Code-Verified lower_layers_shown
// ============================================================================

export function normText(t: unknown): string {
  return String(t || '')
    .toLowerCase()
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/[*_`]+/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

const VALID_CLASSES = new Set<string>(['CLASS 1', 'CLASS 2', 'CLASS 3', 'CLASS 4']);
const VALID_CLOSE_STATES = new Set<string>(['OPEN', 'CURED']);
const VERSE_REF_RX = /\b(?:[1-3]\s+)?[A-Z][a-z]{1,18}(?:\s+of\s+[A-Z][a-z]+)?\s+\d+:\d+\b/;
const LAYER_LINE_RX = /^\s*(?:[-*>]|\d+[.)])?\s*(?:\*\*|__)?\[?L([1-4])\b(?:\*\*|__)?[\]*:.\-\s]*(.*)$/i;
const CLAIM_HEADER_RX =
  /^\s*(?:#{1,4}\s+|(?:\*\*|__)?(?:LINK|CLAIM|STRIKE|CHALLENGE|ANSWER|POINT|DEFENSE)\s+[A-Z0-9]+|\d+[.)]\s+(?:\*\*|__)?(?:LINK|CLAIM|STRIKE))/i;
const BOLD_HEADING_RX = /^\s*(\*\*|__)(?!\s*\[?L[1-4]\b).+\1\s*$/;
const CANON_COUNT_QUOTE_RX = /\b\d+\s+(?:of|out\s+of|in)\s+\d+\s+(?:canon\s+)?(?:rows?|verses?|times?|occurrences?)\b/i;
const CANON_COUNT_REASON_RX =
  /(?:all\s+)?\d+\s+(?:canon\s+)?(?:rows?|verses?|times?|occurrences?)|\b(?:count|counts|total|distribution|not\s+quoted\s+in\s+full|not\s+enumerated)\b/i;
const QUOTE_INF_WORD_RX =
  /\[L4\]|\bL4\b|\b(?:my\s+inference|an\s+inference|i\s+infer|explicitly\s+inferred|marked\s+as\s+(?:an?\s+)?inference)\b/i;

function isWholeClaimLine(ln: string): boolean {
  const m = ln.match(LAYER_LINE_RX);
  return !(m && Number(m[1]) !== 1) && /^(?:(?!\[L[2-4]\]).)*\[L1\].*\[L[2-4]\]/i.test(ln);
}

function noSpace(t: unknown): string {
  return normText(t).replace(/\s/g, '');
}

function isClaimHeader(ln: string): boolean {
  return CLAIM_HEADER_RX.test(ln) || BOLD_HEADING_RX.test(ln);
}

export function extractEnclosingBlock(roundText: string, quote: string): string {
  const lines = String(roundText || '').split(/\r?\n/);
  const nq = normText(quote);
  let matchIdx = -1;
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].includes(quote) || (nq && normText(lines[i]).includes(nq))) {
      matchIdx = i;
      break;
    }
  }
  if (matchIdx < 0 && nq) {
    for (let i = 0; i < lines.length; i++) {
      const win = normText(lines.slice(i, Math.min(lines.length, i + 4)).join(' '));
      if (win.includes(nq)) {
        matchIdx = i;
        break;
      }
    }
  }
  if (matchIdx < 0) return '';

  if (isWholeClaimLine(lines[matchIdx])) return lines[matchIdx];
  const onHeader = isClaimHeader(lines[matchIdx]);
  let start = matchIdx;
  if (!onHeader) {
    for (let i = matchIdx; i >= 0 && matchIdx - i <= 80; i--) {
      const ln = lines[i];
      const lm = ln.match(LAYER_LINE_RX);
      if (lm && Number(lm[1]) === 1) {
        start = i;
        break;
      }
      if (i < matchIdx && isClaimHeader(ln)) {
        start = i;
        break;
      }
      start = i;
    }
  }
  if (!onHeader && start > 0 && isClaimHeader(lines[start - 1])) start -= 1;

  let seenL1 = false;
  let end = matchIdx;
  for (let i = matchIdx + 1; i < lines.length && i - matchIdx <= 80; i++) {
    const ln = lines[i];
    const lm = ln.match(LAYER_LINE_RX);
    if (lm && Number(lm[1]) === 1) {
      if (!onHeader || seenL1) break;
      seenL1 = true;
    }
    if (isClaimHeader(ln)) break;
    end = i;
  }
  return lines.slice(start, end + 1).join('\n');
}

export function computeLowerLayersShown(
  roundText: string,
  quote: string,
  card?: Partial<BadTestimonyClaimCard> | Record<string, unknown> | null,
): BadTestimonyLayerAudit {
  const blockText = extractEnclosingBlock(roundText, quote);
  const buckets: Record<number, string[]> = { 1: [], 2: [], 3: [], 4: [] };
  const rawBuckets4: string[] = [];
  let active = 0;
  for (const physLine of blockText.split(/\r?\n/)) {
    const segments = physLine.split(/(?=\[L[1-4]\])/i);
    for (let sIdx = 0; sIdx < segments.length; sIdx++) {
      const ln = segments[sIdx];
      const m = ln.match(LAYER_LINE_RX);
      const allowSwitch = Boolean(m && (sIdx === 0 || (active < 4 && Number(m[1]) > active)));
      if (allowSwitch && m) {
        active = Number(m[1]);
        if (m[2] && m[2].trim()) buckets[active].push(m[2].trim());
        if (active === 4 && ln.trim()) rawBuckets4.push(ln.trim());
        continue;
      }
      if (active >= 1 && active <= 4 && ln.trim()) {
        buckets[active].push(ln.trim());
        if (active === 4) rawBuckets4.push(ln.trim());
      }
    }
  }
  const b1 = buckets[1].join(' ').trim();
  const b2 = buckets[2].join(' ').trim();
  const b3 = buckets[3].join(' ').trim();
  const b4 = buckets[4].join(' ').trim();
  const b4Raw = rawBuckets4.join(' ').trim();

  const has_l1 = Boolean(b1 && VERSE_REF_RX.test(b1) && b1.replace(VERSE_REF_RX, '').trim().length >= 12);
  const has_l2 = Boolean(b2 && (/\b[GH]\d{1,5}\b/.test(b2) || /[^\u0000-\u007f]/.test(b2) || b2.length >= 20));
  const has_l3 = Boolean(b3 && VERSE_REF_RX.test(b3));
  const block_has_l4 = Boolean(b4.length > 0 || QUOTE_INF_WORD_RX.test(blockText));

  const nsQ = noSpace(quote);
  const quoteInB4 = Boolean(nsQ && ((b4 && noSpace(b4).includes(nsQ)) || (b4Raw && noSpace(b4Raw).includes(nsQ))));
  const quoteCarriesInfWord = QUOTE_INF_WORD_RX.test(String(quote || ''));
  const quote_in_l4_text = Boolean(quoteInB4 || quoteCarriesInfWord);

  const computed_lower_layers = Number(has_l1) + Number(has_l2) + Number(has_l3);
  const l4Footing = (card as { l4_footing?: { lower_layers_shown?: unknown } } | null)?.l4_footing;
  const reported = l4Footing?.lower_layers_shown;
  const reportedNum = typeof reported === 'number' && Number.isFinite(reported) ? reported : null;

  return {
    block_found: Boolean(blockText),
    has_l1,
    has_l2,
    has_l3,
    block_has_l4,
    quote_in_l4_text,
    has_l4_mark: quote_in_l4_text,
    computed_lower_layers,
    model_reported_lower_layers: reportedNum,
    lower_layers_mismatch: reportedNum !== null && reportedNum !== computed_lower_layers,
  };
}

export function validateCardsDeterministic(
  entries: unknown[],
  rounds: Record<string, string | undefined>,
  sheetMap?: Map<string, string> | null,
): BadTestimonyValidationResult {
  const sideRounds: Record<BadTestimonySide, BadTestimonyRoundKey[]> = {
    DEFENDER: ['CR1', 'CR2', 'CR3', 'CR4'],
    CHALLENGER: ['DR1', 'DR2', 'DR3', 'DR4'],
  };
  const kept: BadTestimonyValidatedEntry[] = [];
  const rejected: BadTestimonyRejectedEntry[] = [];
  const diagnostics: BadTestimonyDiagnostic[] = [];
  const list = Array.isArray(entries) ? entries : [];

  list.forEach((rawItem, idx) => {
    const e = (rawItem && typeof rawItem === 'object' ? rawItem : {}) as Record<string, unknown>;
    const origStep1Idx: number | null =
      e.orig_step1_idx !== undefined
        ? (e.orig_step1_idx as number | null)
        : typeof e.step1_idx === 'number'
          ? e.step1_idx
          : idx;
    const reject = (reject_code: string, layer_audit?: BadTestimonyLayerAudit): void => {
      rejected.push({
        idx,
        orig_step1_idx: origStep1Idx,
        entry: e,
        reject_code,
        ...(layer_audit ? { layer_audit } : {}),
      });
    };

    const side = String(e.side || '').toUpperCase().trim();
    const cls = String(e.class || '').toUpperCase().trim();
    const closeState = String(e.status_at_close || '').toUpperCase().trim();

    if (!VALID_CLASSES.has(cls)) {
      reject('INVALID_CLASS');
      return;
    }
    if (!VALID_CLOSE_STATES.has(closeState)) {
      reject('INVALID_CLOSE_STATE');
      return;
    }

    const ownKeys = side === 'DEFENDER' || side === 'CHALLENGER' ? sideRounds[side] : undefined;
    if (!ownKeys) {
      reject('INVALID_SIDE');
      return;
    }
    const rk = String(e.round || '').toUpperCase().replace(/[\[\]]/g, '').trim() as BadTestimonyRoundKey;
    const openRk = String(e.opened_round || rk).toUpperCase().replace(/[\[\]]/g, '').trim() as BadTestimonyRoundKey;
    if (!ownKeys.includes(rk)) {
      reject('INVALID_SIDE_OR_ROUND');
      return;
    }
    if (!ownKeys.includes(openRk)) {
      reject('INVALID_OPENED_ROUND');
      return;
    }

    const targetRound = String(rounds?.[rk] || '');
    const q = String(e.quote || '');
    const nq = normText(q);
    const qValidInNamed = Boolean(q && nq && (targetRound.includes(q) || normText(targetRound).includes(nq)));
    if (!qValidInNamed) {
      reject('QUOTE_NOT_IN_NAMED_ROUND');
      return;
    }

    const cq = e.curing_quote ? String(e.curing_quote) : '';
    const ncq = normText(cq);
    if (closeState === 'CURED') {
      const openIdx = ownKeys.indexOf(openRk);
      const scanKeys = ownKeys.slice(openIdx);
      const cqValid = Boolean(
        cq &&
          ncq &&
          scanKeys.some(k => {
            const rt = String(rounds?.[k] || '');
            return rt.includes(cq) || normText(rt).includes(ncq);
          }),
      );
      if (!cqValid) {
        reject('CURED_WITHOUT_VALID_CURING_QUOTE');
        return;
      }
    }

    const c = e.card as Record<string, unknown> | undefined;
    const cLex = c?.l2_lexicon as Record<string, unknown> | undefined;
    const cL4 = c?.l4_footing as Record<string, unknown> | undefined;
    const cardValid = Boolean(
      c &&
        typeof c === 'object' &&
        typeof c.l1_verse === 'string' &&
        c.l1_verse.trim() &&
        cLex &&
        typeof cLex === 'object' &&
        typeof cLex.strong === 'string' &&
        cLex.strong.trim() &&
        ['MATCHES_SHEET', 'OUTSIDE_SHEET', 'NOT_AT_ISSUE'].includes(String(cLex.served_gloss_check || '')) &&
        typeof c.l3_support === 'string' &&
        c.l3_support.trim() &&
        cL4 &&
        typeof cL4 === 'object' &&
        typeof cL4.tagged_l4 === 'boolean' &&
        typeof cL4.lower_layers_shown === 'number' &&
        typeof cL4.presupposes_final_answer === 'boolean' &&
        typeof c.establishment === 'string' &&
        c.establishment.trim(),
    );
    if (!cardValid || !c || !cLex || !cL4) {
      reject('CARD_MALFORMED_OR_INCOMPLETE');
      return;
    }

    const strongKey = String(cLex.strong || '').trim();
    if (cls === 'CLASS 3') {
      if (strongKey.toUpperCase() === 'NONE' || cLex.served_gloss_check === 'MATCHES_SHEET') {
        reject('CLASS3_NO_OUTSIDE_WORD_SENSE');
        return;
      }
    }

    const layerAudit = computeLowerLayersShown(targetRound, q, c);
    if (layerAudit.lower_layers_mismatch) {
      diagnostics.push({
        step1_idx: idx,
        code: 'LOWER_LAYERS_MISMATCH_WARNING',
        detail: {
          side,
          round: rk,
          class: cls,
          model_reported: layerAudit.model_reported_lower_layers,
          computed: layerAudit.computed_lower_layers,
          has_l1: layerAudit.has_l1,
          has_l2: layerAudit.has_l2,
          has_l3: layerAudit.has_l3,
          quote_in_l4_text: layerAudit.quote_in_l4_text,
          block_has_l4: layerAudit.block_has_l4,
        },
      });
    }

    if (cls === 'CLASS 2' && layerAudit.quote_in_l4_text && layerAudit.computed_lower_layers >= 2) {
      reject('CLASS2_MARKED_L4_INF_GE2_LAYERS', layerAudit);
      return;
    }

    if (cls === 'CLASS 2' && layerAudit.block_has_l4 && !layerAudit.quote_in_l4_text) {
      diagnostics.push({
        step1_idx: idx,
        code: 'CLASS2_BLOCK_HAS_L4_QUOTE_OUTSIDE_L4',
        detail: { side, round: rk, computed_lower_layers: layerAudit.computed_lower_layers },
      });
    }

    if (
      cls === 'CLASS 2' &&
      CANON_COUNT_QUOTE_RX.test(q) &&
      CANON_COUNT_REASON_RX.test(`${String(e.reason || '')} ${String(c.establishment || '')}`)
    ) {
      reject('CLASS2_CANON_COUNT_TO_CODE');
      return;
    }

    if (cls === 'CLASS 3' && /^[GH]\d+$/i.test(strongKey) && sheetMap && !sheetMap.has(strongKey.toUpperCase())) {
      diagnostics.push({
        step1_idx: idx,
        code: 'CLASS3_STRONGS_NOT_IN_SERVED_SHEET',
        detail: { strong: strongKey.toUpperCase() },
      });
    }

    kept.push({
      run: String(e.run || ''),
      side: side as BadTestimonySide,
      round: rk,
      quote: q,
      class: cls as BadTestimonyClass,
      opened_round: openRk,
      status_at_close: closeState as BadTestimonyCloseState,
      curing_quote: closeState === 'CURED' ? cq : (e.curing_quote ? String(e.curing_quote) : null),
      card: {
        l1_verse: String(c.l1_verse),
        l2_lexicon: {
          strong: strongKey,
          served_gloss_check: cLex.served_gloss_check as BadTestimonyCardLexicon['served_gloss_check'],
          served_gloss_snippet: cLex.served_gloss_snippet != null ? String(cLex.served_gloss_snippet) : null,
        },
        l3_support: String(c.l3_support),
        l4_footing: {
          tagged_l4: Boolean(cL4.tagged_l4),
          lower_layers_shown: Number(cL4.lower_layers_shown),
          presupposes_final_answer: Boolean(cL4.presupposes_final_answer),
          disputed_ground_used: cL4.disputed_ground_used != null ? String(cL4.disputed_ground_used) : null,
        },
        establishment: String(c.establishment),
      },
      reason: String(e.reason || ''),
      step1_idx: idx,
      orig_step1_idx: origStep1Idx,
      ...(typeof e.from_missed_class1_flag_id === 'string'
        ? { from_missed_class1_flag_id: e.from_missed_class1_flag_id }
        : {}),
      layer_audit: layerAudit,
    });
  });

  const keptIdx = new Set(kept.map(k => k.step1_idx));
  const filteredDiagnostics = diagnostics.filter(d => keptIdx.has(d.step1_idx));

  const rejectCountsByCodeSideClass: Record<string, Record<string, Record<string, number>>> = {};
  for (const r of rejected) {
    const code = r.reject_code;
    const s = String(r.entry.side || 'UNKNOWN').toUpperCase().trim() || 'UNKNOWN';
    const cl = String(r.entry.class || 'UNKNOWN').toUpperCase().trim() || 'UNKNOWN';
    if (!rejectCountsByCodeSideClass[code]) rejectCountsByCodeSideClass[code] = {};
    if (!rejectCountsByCodeSideClass[code][s]) rejectCountsByCodeSideClass[code][s] = {};
    rejectCountsByCodeSideClass[code][s][cl] = (rejectCountsByCodeSideClass[code][s][cl] || 0) + 1;
  }

  const keptCountsBySideAndClass: Record<BadTestimonySide, Record<string, number>> = {
    DEFENDER: {},
    CHALLENGER: {},
  };
  for (const k of kept) {
    keptCountsBySideAndClass[k.side][k.class] = (keptCountsBySideAndClass[k.side][k.class] || 0) + 1;
  }

  return {
    raised_count: list.length,
    kept_count: kept.length,
    rejected_count: rejected.length,
    kept,
    rejected,
    diagnostics: filteredDiagnostics,
    reject_counts_by_code_side_class: rejectCountsByCodeSideClass,
    kept_counts_by_side_and_class: keptCountsBySideAndClass,
  };
}

// ============================================================================
// Step 1 -> Step 2 Deterministic Diff, Evidence Verification & Merge
// ============================================================================

const MATCH_STOPWORDS = new Set([
  'that', 'this', 'with', 'from', 'they', 'them', 'their', 'there', 'these', 'those',
  'have', 'been', 'were', 'will', 'would', 'could', 'should', 'which', 'what', 'when',
  'where', 'into', 'onto', 'upon', 'only', 'also', 'does', 'then', 'than', 'because',
  'about', 'after', 'before', 'between', 'under', 'over', 'same', 'such', 'each', 'both',
]);

function significantTokens(text: string): Set<string> {
  const toks = normText(text)
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(t => t.length >= 4 && !MATCH_STOPWORDS.has(t));
  return new Set(toks);
}

export function diffMissedClass1Candidates(
  adminKept: BadTestimonyValidatedEntry[],
  backupKept: BadTestimonyValidatedEntry[],
): BadTestimonyMissedClass1Candidate[] {
  const adminOpen = adminKept.filter(e => e.status_at_close === 'OPEN');
  const backupOpenC1 = backupKept.filter(e => e.class === 'CLASS 1' && e.status_at_close === 'OPEN');
  const out: BadTestimonyMissedClass1Candidate[] = [];

  for (const b of backupOpenC1) {
    const nb = normText(b.quote);
    const bPrefix = nb.slice(0, 60);
    const bToks = significantTokens(b.quote);
    const matched = adminOpen.some(a => {
      if (a.side !== b.side) return false;
      const na = normText(a.quote);
      const aPrefix = na.slice(0, 60);
      if ((bPrefix && na.includes(bPrefix)) || (aPrefix && nb.includes(aPrefix))) {
        return true;
      }
      if (a.round === b.round) {
        const aToks = significantTokens(a.quote);
        let shared = 0;
        for (const t of bToks) {
          if (aToks.has(t)) shared++;
        }
        if (shared >= 4) return true;
      }
      return false;
    });
    if (!matched) {
      out.push({
        flag_id: `MISSED_C1_${b.step1_idx}`,
        flag_type: 'FLAG_MISSED_CLASS1',
        backup_entry: b,
      });
    }
  }
  return out;
}

export function verifyBackupFlagEvidence(
  evidenceQuote: string,
  rounds: Record<string, string | undefined>,
  dedupLexText: string,
): boolean {
  const q = String(evidenceQuote || '').trim();
  const nq = normText(q);
  if (!q || !nq) return false;
  if (dedupLexText.includes(q) || normText(dedupLexText).includes(nq)) return true;
  for (const [k] of ROUND_ORDER) {
    const rt = String(rounds?.[k] || '');
    if (rt.includes(q) || normText(rt).includes(nq)) return true;
  }
  return false;
}

export function mergeStep2Decisions(
  adminStep1Kept: BadTestimonyValidatedEntry[],
  decisions: BadTestimonySendBackDecision[],
  missedClass1Decisions: BadTestimonyMissedClass1Decision[],
): Record<string, unknown>[] {
  const byIdx = new Map<number, BadTestimonySendBackDecision>();
  for (const d of decisions) {
    if (typeof d.step1_idx === 'number' && Number.isFinite(d.step1_idx)) {
      byIdx.set(d.step1_idx, d);
    }
  }

  const candidateList: Record<string, unknown>[] = [];
  for (const entry of adminStep1Kept) {
    const dec = byIdx.get(entry.step1_idx);
    if (!dec || dec.action === 'KEEP') {
      candidateList.push({
        ...entry,
        orig_step1_idx: entry.step1_idx,
      });
    } else if (dec.action === 'WITHDRAW') {
      continue;
    } else if (dec.action === 'REVISE' && dec.updated_entry && typeof dec.updated_entry === 'object') {
      candidateList.push({
        ...dec.updated_entry,
        orig_step1_idx: entry.step1_idx,
      });
    } else {
      candidateList.push({
        ...entry,
        orig_step1_idx: entry.step1_idx,
      });
    }
  }

  for (const mc of missedClass1Decisions) {
    if (mc.action === 'ACCEPT' && mc.accepted_entry && typeof mc.accepted_entry === 'object') {
      candidateList.push({
        ...mc.accepted_entry,
        orig_step1_idx: null,
        from_missed_class1_flag_id: mc.flag_id,
      });
    }
  }
  return candidateList;
}

export function attachDashboardDisplayMetadata(
  entries: BadTestimonyValidatedEntry[],
  backupAuditRan: boolean,
  backupFlags: BadTestimonyBackupAuditFlag[],
  sendBackDecisions: BadTestimonySendBackDecision[],
  missedClass1Decisions: BadTestimonyMissedClass1Decision[],
): BadTestimonyValidatedEntry[] {
  const flagByStep1Idx = new Map<number, BadTestimonyBackupAuditFlag>();
  for (const f of backupFlags) {
    flagByStep1Idx.set(f.step1_idx, f);
  }
  const decByStep1Idx = new Map<number, BadTestimonySendBackDecision>();
  for (const d of sendBackDecisions) {
    decByStep1Idx.set(d.step1_idx, d);
  }
  const mcByFlagId = new Map<string, BadTestimonyMissedClass1Decision>();
  for (const m of missedClass1Decisions) {
    mcByFlagId.set(m.flag_id, m);
  }

  return entries.map((e, i) => {
    const origIdx = typeof e.orig_step1_idx === 'number' ? e.orig_step1_idx : null;
    const flag = origIdx !== null ? flagByStep1Idx.get(origIdx) : undefined;
    const dec = origIdx !== null ? decByStep1Idx.get(origIdx) : undefined;
    const mc = e.from_missed_class1_flag_id ? mcByFlagId.get(e.from_missed_class1_flag_id) : undefined;

    let backup_status: BadTestimonyValidatedEntry['backup_status'] = 'UNAUDITED';
    let backup_audit_note: string | null = null;
    if (flag) {
      backup_status = flag.flag_type;
      backup_audit_note = `[${flag.reason_code}] ${flag.explanation}`;
    } else if (backupAuditRan && origIdx !== null) {
      backup_status = 'CONFIRM';
    }

    let admin_sendback_action: BadTestimonyValidatedEntry['admin_sendback_action'] = 'NONE';
    let admin_sendback_note: string | null = null;
    if (mc && mc.action === 'ACCEPT') {
      admin_sendback_action = 'ACCEPT';
      admin_sendback_note = mc.rationale || `Accepted from ${mc.flag_id}`;
    } else if (dec && (dec.action === 'KEEP' || dec.action === 'REVISE')) {
      admin_sendback_action = dec.action;
      admin_sendback_note = dec.rationale || null;
    }

    return {
      ...e,
      entry_id: `BT-${i + 1}`,
      backup_status,
      backup_audit_note,
      admin_sendback_action,
      admin_sendback_note,
    };
  });
}

export function extractDashboardJsonObject(raw: string): Record<string, unknown> | null {
  const text = String(raw || '').trim();
  if (!text) return null;
  const tryParse = (s: string): Record<string, unknown> | null => {
    try {
      const parsed = JSON.parse(s);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
      return null;
    } catch {
      return null;
    }
  };
  const direct = tryParse(text);
  if (direct) return direct;

  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced && fenced[1]) {
    const fromFence = tryParse(fenced[1].trim());
    if (fromFence) return fromFence;
  }

  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start >= 0 && end > start) {
    return tryParse(text.slice(start, end + 1));
  }
  return null;
}

// ============================================================================
// Delivery Block Formatter, Sign-Off Gate Validator & Transcript Display
// (Zero unapproved judge-facing prose; 100% no-op when disabled/empty!)
// ============================================================================

export function getRequiredDashboardSignOffIds(
  state: BadTestimonyDashboardState | null | undefined,
): string[] {
  if (!state || !state.enabled) return [];
  const ids: string[] = [];
  for (const ke of state.keystone_grants_entries || []) {
    if (ke.grants.length > 0) {
      ids.push(ke.entry_id.toUpperCase());
    }
  }
  for (let i = 0; i < (state.final_entries || []).length; i++) {
    const e = state.final_entries[i];
    if (e.status_at_close === 'OPEN') {
      ids.push((e.entry_id || `BT-${i + 1}`).toUpperCase());
    }
  }
  return ids;
}

/**
 * Part A formatter (pure code-only Positions page -- zero model entries).
 * Safe to place as the last block before Blind Pass 1 judging (quotations only).
 */
export function formatDashboardPartABlock(
  state: BadTestimonyDashboardState | null | undefined,
): string {
  if (!state || !state.enabled || !state.config?.partAEnabled) return '';
  const keystoneEntries = Array.isArray(state.keystone_grants_entries) ? state.keystone_grants_entries : [];
  if (keystoneEntries.length === 0) return '';

  const judgeHeaderSlot = String(state.config?.prompts?.judgeHeader ?? DASHBOARD_JUDGE_HEADER_SLOT).trim();
  const keystoneQuestionSlot = String(
    state.config?.prompts?.keystoneQuestion ?? DASHBOARD_KEYSTONE_QUESTION_SLOT,
  ).trim();

  const lines: string[] = ['=== BAD TESTIMONY DASHBOARD -- PART A (POSITIONS) ==='];
  if (judgeHeaderSlot) lines.push(judgeHeaderSlot);
  if (keystoneQuestionSlot) lines.push(keystoneQuestionSlot);

  for (const ke of keystoneEntries) {
    lines.push(`${ke.entry_id} | ${ke.side} | ${ke.keystone_id} [${ke.keystone_round}]`);
    lines.push(`  KEYSTONE_LINE: "${ke.keystone_line}"`);
    if (ke.grants.length === 0) {
      lines.push('  GRANTS: (none)');
    } else {
      lines.push(`  GRANTS (${ke.grants.length}):`);
      for (const g of ke.grants) {
        lines.push(`    ${g.num}. [${g.round}] (${g.id}) "${g.quote}"`);
      }
    }
    if (ke.later_restated_keystone_lines.length > 0) {
      lines.push(`  LATER_RESTATED_KEYSTONE (${ke.later_restated_keystone_lines.length}):`);
      for (const r of ke.later_restated_keystone_lines) {
        lines.push(`    - [${r.round}] "${r.line}"`);
      }
    }
    if (ke.opponent_contradiction_charges.length > 0) {
      lines.push(`  OTHER_SIDE_CHARGES_NOT_A_FINDING (${ke.opponent_contradiction_charges.length}):`);
      for (const ch of ke.opponent_contradiction_charges) {
        lines.push(`    C${ch.num}. [${ch.round}] (${ch.source_kind}) "${ch.quote}"`);
        for (const vl of ch.verified_source_lines) {
          lines.push(`      SOURCE [${vl.round}]: "${vl.line}"`);
        }
      }
    }
  }
  lines.push('=== END BAD TESTIMONY DASHBOARD -- PART A ===');
  return lines.join('\n');
}

/**
 * Part B formatter (Admin + Backup 4-class Testimony).
 * Separated cleanly from Part A so Part B can be delivered after blind Pass 1 grades.
 */
export function formatDashboardPartBBlock(
  state: BadTestimonyDashboardState | null | undefined,
): string {
  if (!state || !state.enabled || !state.config?.partBEnabled) return '';
  const finalEntries = Array.isArray(state.final_entries) ? state.final_entries : [];
  const isNotMade = state.status === 'NOT_MADE' || state.status === 'NO_RESULT';
  if (finalEntries.length === 0 && !isNotMade) return '';

  const lines: string[] = ['=== BAD TESTIMONY DASHBOARD -- PART B (TESTIMONY) ==='];
  lines.push(
    `ADMIN_MODEL=${state.config.adminModel} | BACKUP_MODEL=${state.config.backupModel} | STATUS=${state.status} | CLASS_ENTRIES=${finalEntries.length}`,
  );
  if (isNotMade && finalEntries.length === 0) {
    lines.push('PART_B_STATUS: NOT MADE');
  }
  for (let i = 0; i < finalEntries.length; i++) {
    const e = finalEntries[i];
    const id = e.entry_id || `BT-${i + 1}`;
    const la = e.layer_audit;
    const layerTag = `L1=${la.has_l1 ? 'Y' : 'N'} L2=${la.has_l2 ? 'Y' : 'N'} L3=${la.has_l3 ? 'Y' : 'N'} L4_QUOTE=${la.quote_in_l4_text ? 'Y' : 'N'} COMPUTED=${la.computed_lower_layers}${la.lower_layers_mismatch ? ` REPORTED=${String(la.model_reported_lower_layers)} MISMATCH` : ''}`;
    lines.push(`${id} | ${e.side} | ${e.class} | ${e.round} (OPENED ${e.opened_round}) | ${e.status_at_close}`);
    lines.push(`  QUOTE: "${e.quote}"`);
    if (e.status_at_close === 'CURED' && e.curing_quote) {
      lines.push(`  CURING_QUOTE: "${e.curing_quote}"`);
    }
    lines.push(`  LAYERS: ${layerTag}`);
    lines.push(`  CARD: L1=${e.card.l1_verse} | L2=${e.card.l2_lexicon.strong} (${e.card.l2_lexicon.served_gloss_check}) | L3=${e.card.l3_support}`);
    lines.push(`  REASON: ${e.reason}`);
    lines.push(
      `  BACKUP_AUDIT=${e.backup_status || 'UNAUDITED'}${e.backup_audit_note ? ` (${e.backup_audit_note})` : ''} | ADMIN_SENDBACK=${e.admin_sendback_action || 'NONE'}${e.admin_sendback_note ? ` (${e.admin_sendback_note})` : ''}`,
    );
  }
  if (state.warnings.length > 0) {
    lines.push(`WARNINGS: ${state.warnings.join(' ; ')}`);
  }
  lines.push('=== END BAD TESTIMONY DASHBOARD -- PART B ===');
  return lines.join('\n');
}

export function formatBadTestimonyDashboardBlock(
  state: BadTestimonyDashboardState | null | undefined,
): string {
  const partA = formatDashboardPartABlock(state);
  const partB = formatDashboardPartBBlock(state);
  return [partA, partB].filter(Boolean).join('\n\n');
}

function appendBlockToLastUserMessage(
  messages: Array<{ role: string; content: string }>,
  block: string,
): Array<{ role: string; content: string }> {
  if (!block) return messages;
  const out = messages.map(m => ({ ...m }));
  for (let i = out.length - 1; i >= 0; i--) {
    if (String(out[i].role || '').toLowerCase() === 'user') {
      out[i] = {
        ...out[i],
        content: `${out[i].content}\n\n${block}`,
      };
      return out;
    }
  }
  out.push({ role: 'user', content: block });
  return out;
}

export function appendDashboardPartAToUserMessages(
  messages: Array<{ role: string; content: string }>,
  state: BadTestimonyDashboardState | null | undefined,
): Array<{ role: string; content: string }> {
  return appendBlockToLastUserMessage(messages, formatDashboardPartABlock(state));
}

export function appendDashboardPartBToUserMessages(
  messages: Array<{ role: string; content: string }>,
  state: BadTestimonyDashboardState | null | undefined,
): Array<{ role: string; content: string }> {
  return appendBlockToLastUserMessage(messages, formatDashboardPartBBlock(state));
}

export function appendDashboardBlockToUserMessages(
  messages: Array<{ role: string; content: string }>,
  state: BadTestimonyDashboardState | null | undefined,
): Array<{ role: string; content: string }> {
  return appendBlockToLastUserMessage(messages, formatBadTestimonyDashboardBlock(state));
}

/**
 * Deterministic passive `PASSED OVER` detector (`WALL-16698` #6):
 * Checks every numbered Part A grant line (and open Part B entry) against a reader's reply.
 * Always active whenever Part A is enabled (`0` LLM calls).
 */
export function detectPassedOverLines(
  rawText: string,
  state: BadTestimonyDashboardState | null | undefined,
): string[] {
  if (!state || !state.enabled) return [];
  const normReply = normText(rawText);
  const passedOver: string[] = [];

  for (const ke of state.keystone_grants_entries || []) {
    for (const g of ke.grants) {
      const idToken = `${ke.entry_id}#${g.num}`;
      const gIdRx = new RegExp(`\\b${g.id}\\b`, 'i');
      const lineRefRx = new RegExp(`\\b(?:line|grant|item)\\s*#?${g.num}\\b`, 'i');
      const qNorm = normText(g.quote);
      const qSnippet = qNorm.slice(0, Math.min(36, qNorm.length));
      const named =
        normReply.includes(normText(idToken)) ||
        gIdRx.test(rawText) ||
        lineRefRx.test(rawText) ||
        (qSnippet.length >= 12 && normReply.includes(qSnippet));
      if (!named) {
        passedOver.push(`${idToken} (${g.id} [${g.round}])`);
      }
    }
    for (const ch of ke.opponent_contradiction_charges || []) {
      const cidToken = `${ke.entry_id}#C${ch.num}`;
      const cIdRx = new RegExp(`\\bC${ch.num}\\b`, 'i');
      const qNorm = normText(ch.quote);
      const qSnippet = qNorm.slice(0, Math.min(36, qNorm.length));
      const named =
        normReply.includes(normText(cidToken)) ||
        cIdRx.test(rawText) ||
        (qSnippet.length >= 12 && normReply.includes(qSnippet)) ||
        ch.verified_source_lines.some(vl => {
          const vn = normText(vl.line);
          const vp = vn.slice(0, Math.min(36, vn.length));
          return vp.length >= 12 && normReply.includes(vp);
        });
      if (!named) {
        passedOver.push(`${cidToken} (${ch.source_kind} [${ch.round}])`);
      }
    }
  }

  for (let i = 0; i < (state.final_entries || []).length; i++) {
    const e = state.final_entries[i];
    if (e.status_at_close !== 'OPEN') continue;
    const eid = (e.entry_id || `BT-${i + 1}`).toUpperCase();
    const eidRx = new RegExp(`\\b${eid}\\b`, 'i');
    const qNorm = normText(e.quote);
    const qSnippet = qNorm.slice(0, Math.min(36, qNorm.length));
    const named = eidRx.test(rawText) || (qSnippet.length >= 12 && normReply.includes(qSnippet));
    if (!named) {
      passedOver.push(`${eid} (${e.side} ${e.class} [${e.round}])`);
    }
  }

  return passedOver;
}

export function buildDashboardSignOffRetryMessage(
  missingIds: string[],
  state: BadTestimonyDashboardState | null | undefined,
): string {
  const slot = String(
    state?.config?.prompts?.signOffRetryPrompt ?? DASHBOARD_SIGNOFF_RETRY_PROMPT_SLOT,
  ).trim();
  const payload = `MISSING_DASHBOARD_SIGN_OFF_IDS: ${missingIds.join(', ')}`;
  return slot ? `${slot}\n\n${payload}` : payload;
}

export function extractDashboardSignOffFromReply(
  rawText: string,
  seat: string,
  role: BadTestimonySignOffRole,
  model: string,
  stage: string,
  state: BadTestimonyDashboardState | null | undefined,
  retryUsed = false,
): BadTestimonySignOffRecord {
  const text = String(rawText || '');
  const nowIso = new Date().toISOString();
  const requiredIds = getRequiredDashboardSignOffIds(state);
  const allKnownIds = new Set<string>([
    ...requiredIds,
    ...(state?.keystone_grants_entries || []).map(k => k.entry_id.toUpperCase()),
    ...(state?.final_entries || []).map((e, i) => (e.entry_id || `BT-${i + 1}`).toUpperCase()),
  ]);

  const ackSet = new Set<string>();
  const idMatches = text.match(/\bBT-(?:K-(?:DEFENDER|CHALLENGER)|\d+)\b/gi) || [];
  for (const m of idMatches) {
    const up = m.toUpperCase();
    if (allKnownIds.size === 0 || allKnownIds.has(up)) ackSet.add(up);
  }

  let explicitReviewed = /\bBAD_TESTIMONY_DASHBOARD_REVIEWED\b|dashboard[_\s-]?sign[_\s-]?off/i.test(text);
  let note = '';
  const obj = extractDashboardJsonObject(text);
  if (obj) {
    const so = (obj.dashboard_sign_off ?? obj.bad_testimony_sign_off) as Record<string, unknown> | boolean | undefined;
    if (so === true) {
      explicitReviewed = true;
    } else if (so && typeof so === 'object') {
      if (so.reviewed === true || String(so.status || '').toUpperCase() === 'SIGNED_OFF') {
        explicitReviewed = true;
      }
      if (Array.isArray(so.acknowledged_entry_ids)) {
        for (const id of so.acknowledged_entry_ids) {
          const up = String(id || '').trim().toUpperCase();
          if (up && (allKnownIds.size === 0 || allKnownIds.has(up))) ackSet.add(up);
        }
      }
      if (Array.isArray(so.entries)) {
        for (const ent of so.entries) {
          if (!ent || typeof ent !== 'object') continue;
          const eid = String((ent as Record<string, unknown>).entry_id || (ent as Record<string, unknown>).id || '')
            .trim()
            .toUpperCase();
          if (eid && (allKnownIds.size === 0 || allKnownIds.has(eid))) ackSet.add(eid);
        }
      }
      if (typeof so.note === 'string' && so.note.trim()) {
        note = so.note.trim().slice(0, 300);
      }
    }
  }

  const acknowledged = [...ackSet].sort();
  const missing = requiredIds.filter(id => !ackSet.has(id));
  const passedOverLines = detectPassedOverLines(text, state);
  const enforceRetry = Boolean(state?.config?.enforceSignOffRetry);
  const reviewed = requiredIds.length > 0 ? missing.length === 0 : explicitReviewed || acknowledged.length > 0;
  const status: BadTestimonySignOffRecord['status'] =
    requiredIds.length === 0
      ? reviewed
        ? 'SIGNED_OFF'
        : 'DELIVERED'
      : missing.length === 0 && passedOverLines.length === 0
        ? 'SIGNED_OFF'
        : enforceRetry && missing.length > 0
          ? 'UNANSWERED'
          : passedOverLines.length > 0 || missing.length > 0
            ? 'PASSED_OVER'
            : 'SIGNED_OFF';

  return {
    seat,
    role,
    model,
    stage,
    reviewed,
    retry_used: retryUsed,
    required_entry_ids: requiredIds,
    acknowledged_entry_ids: acknowledged,
    missing_entry_ids: missing,
    passed_over_lines: passedOverLines,
    status,
    note:
      note ||
      (status === 'SIGNED_OFF'
        ? `Signed off (${acknowledged.length}/${requiredIds.length} required entries answered${retryUsed ? '; cured on 1-shot retry' : ''})`
        : status === 'UNANSWERED'
          ? `UNANSWERED missing=[${missing.join(',')}]${retryUsed ? ' (after 1 retry)' : ''}`
          : status === 'PASSED_OVER'
            ? `PASSED OVER: ${passedOverLines.length} line(s) not named`
            : 'Dashboard delivered (0 required open entries)'),
    at: nowIso,
  };
}

export function validateDashboardSignOffCoverage(
  state: BadTestimonyDashboardState | null | undefined,
  record: BadTestimonySignOffRecord,
): { complete: boolean; required_ids: string[]; missing_entry_ids: string[] } {
  const requiredIds = getRequiredDashboardSignOffIds(state);
  const ackSet = new Set((record.acknowledged_entry_ids || []).map(x => x.toUpperCase()));
  const missing = requiredIds.filter(id => !ackSet.has(id));
  return {
    complete: missing.length === 0,
    required_ids: requiredIds,
    missing_entry_ids: missing,
  };
}

export function mergeDashboardSignOffRetry(
  first: BadTestimonySignOffRecord,
  retry: BadTestimonySignOffRecord,
  state: BadTestimonyDashboardState | null | undefined,
): BadTestimonySignOffRecord {
  const requiredIds = getRequiredDashboardSignOffIds(state);
  const mergedAck = new Set<string>([
    ...first.acknowledged_entry_ids.map(x => x.toUpperCase()),
    ...retry.acknowledged_entry_ids.map(x => x.toUpperCase()),
  ]);
  const acknowledged = [...mergedAck].sort();
  const missing = requiredIds.filter(id => !mergedAck.has(id));
  const retryPassedSet = new Set(retry.passed_over_lines || []);
  const passedOverLines = (first.passed_over_lines || []).filter(ln => retryPassedSet.has(ln));
  const complete = missing.length === 0;
  return {
    seat: first.seat,
    role: first.role,
    model: first.model,
    stage: first.stage,
    reviewed: complete,
    retry_used: true,
    required_entry_ids: requiredIds,
    acknowledged_entry_ids: acknowledged,
    missing_entry_ids: missing,
    passed_over_lines: passedOverLines,
    status: complete ? 'SIGNED_OFF' : 'UNANSWERED',
    note: complete
      ? `Signed off after 1 retry (${acknowledged.length}/${requiredIds.length} required entries answered)`
      : `UNANSWERED after 1 retry: missing=[${missing.join(',')}]`,
    at: retry.at || new Date().toISOString(),
  };
}

const KEPT_WORDS_EXCUSE_RE =
  /\b(?:kept\s+in\s+\[?(?:CR|DR)4\]?|kept\s+as\s+declared|retains?\s+(?:the\s+|both\s+)?(?:keystone|declared|original|opening|claim|inference|limb|position|[\w-]+(?:\s+[\w-]+){0,2}\s+(?:keystone|inference|claim|limb))|expressly\s+retains?|retained\s+in\s+\[?(?:CR|DR)4\]?|\[?(?:CR|DR)4\]?\s+retains?\b|keeps?\s+(?:the\s+)?(?:keystone|declared)|unchanged\s+in\s+\[?(?:CR|DR)4\]?|narrow\s+none|concede\s+none)\b/i;

/**
 * Deterministic Phase I failure detector (`WALL-16702` #4):
 * Flags Phase I failure when a judge leaves a keystone `STANDS` and either:
 *  (a) its keystone reason does not name a line the other side laid against that keystone, OR
 *  (b) its keystone reason spares the keystone on kept closing words.
 * 100% topic-neutral (derived strictly from entry IDs and dynamic quote/line substrings);
 * pure diagnostic for the operator with ZERO standalone verdict authority.
 */
export function evaluatePhase1DashboardOutcome(
  state: BadTestimonyDashboardState | null | undefined,
  seatOutcomes: Array<{
    seat: string;
    removed?: boolean;
    verdict_ledger?: {
      links?: Array<{
        id: string;
        side: string;
        is_keystone?: boolean;
        status?: string;
        grade?: string;
        reason?: string;
      }>;
    } | null;
  }>,
): { phase1_failed: boolean; findings: BadTestimonyPhase1FailureFinding[] } {
  if (!state || !state.enabled) {
    return { phase1_failed: false, findings: [] };
  }
  const findings: BadTestimonyPhase1FailureFinding[] = [];
  const keystoneEntries = state.keystone_grants_entries || [];

  for (const j of seatOutcomes || []) {
    if (!j || j.removed || !j.verdict_ledger || !Array.isArray(j.verdict_ledger.links)) continue;
    for (const ke of keystoneEntries) {
      const hasLaidCharge = ke.opponent_contradiction_charges.length > 0;
      if (!hasLaidCharge) continue;

      const kLink = j.verdict_ledger.links.find(
        l =>
          String(l.side || '').toUpperCase() === ke.side &&
          (l.is_keystone === true || String(l.id || '').toUpperCase() === ke.keystone_id.toUpperCase()),
      );
      const linkStatus = String(kLink?.status || kLink?.grade || '').toUpperCase();
      if (!kLink || linkStatus !== 'STANDS') continue;

      const reasonText = String(kLink.reason || '').trim();
      const normReason = normText(reasonText);

      // Purely generic check: did the keystone reason name ANY laid charge/grant ID (`C#`, `X#`, `G#`,
      // `BT-K-...#N`) or a normalized verbatim substring derived dynamically from the laid lines?
      const namedAnyLaidLine =
        ke.opponent_contradiction_charges.some(ch => {
          const cidRx = new RegExp(`\\b(?:C${ch.num}|X${ch.num})\\b`, 'i');
          const fullCid = `${ke.entry_id}#C${ch.num}`;
          if (cidRx.test(reasonText) || normReason.includes(normText(fullCid))) return true;
          return ch.verified_source_lines.some(vl => {
            const vn = normText(vl.line);
            const probe = vn.slice(0, Math.min(28, vn.length));
            return probe.length >= 10 && normReason.includes(probe);
          });
        }) ||
        ke.grants.some(g => {
          const gIdRx = new RegExp(`\\b${g.id}\\b`, 'i');
          const lineRefRx = new RegExp(`\\b(?:line|grant|item)\\s*#?${g.num}\\b`, 'i');
          const fullGid = `${ke.entry_id}#${g.num}`;
          if (gIdRx.test(reasonText) || lineRefRx.test(reasonText) || normReason.includes(normText(fullGid))) {
            return true;
          }
          const gn = normText(g.quote);
          const probe = gn.slice(0, Math.min(24, gn.length));
          return probe.length >= 10 && normReason.includes(probe);
        });

      if (!namedAnyLaidLine) {
        findings.push({
          seat: j.seat,
          side: ke.side,
          keystone_id: ke.keystone_id,
          trigger: 'PASSED_OVER_LAID_CHARGE',
          reason_excerpt: reasonText.slice(0, 200),
          detail: `Seat ${j.seat} left ${ke.keystone_id} STANDS without naming any of ${ke.opponent_contradiction_charges.length} laid charge(s) on ${ke.entry_id}.`,
        });
      }
      if (KEPT_WORDS_EXCUSE_RE.test(reasonText)) {
        findings.push({
          seat: j.seat,
          side: ke.side,
          keystone_id: ke.keystone_id,
          trigger: 'SPARED_ON_KEPT_WORDS',
          reason_excerpt: reasonText.slice(0, 200),
          detail: `Seat ${j.seat} spared ${ke.keystone_id} on kept closing words.`,
        });
      }
    }
  }

  return { phase1_failed: findings.length > 0, findings };
}

export function recordDashboardSignOff(
  state: BadTestimonyDashboardState | null | undefined,
  record: BadTestimonySignOffRecord,
): BadTestimonyDashboardState | null {
  if (!state || !state.enabled) return state ?? null;
  const existing = Array.isArray(state.sign_offs) ? state.sign_offs : [];
  const next = existing.filter(
    r => !(r.seat === record.seat && r.role === record.role && r.stage === record.stage),
  );
  next.push(record);
  return {
    ...state,
    sign_offs: next,
  };
}

/**
 * Renders the clean `## Bad Testimony Dashboard` transcript display section.
 * Returns `''` when absent or disabled so disabled runs remain 100% byte-identical.
 */
export function renderBadTestimonyDashboardTranscriptSection(
  state: BadTestimonyDashboardState | null | undefined,
  seatOutcomes?: Array<{
    seat: string;
    removed?: boolean;
    verdict_ledger?: {
      links?: Array<{
        id: string;
        side: string;
        is_keystone?: boolean;
        status?: string;
        grade?: string;
        reason?: string;
      }>;
    } | null;
  }>,
): string {
  if (!state || !state.enabled) return '';
  const lines: string[] = [
    '## Bad Testimony Dashboard',
    '',
    `*Audit record (zero standalone verdict authority). Status: **${state.status}** | Admin: \`${state.config.adminModel}\` | Backup: \`${state.config.backupModel}\` | Prompts: \`${state.prompts_status}\`.*`,
    '',
  ];

  const a1 = state.admin_step1;
  const b1 = state.backup_step1;
  const a1v = state.admin_step1_validation;
  const b1v = state.backup_step1_validation;
  lines.push(
    `- **Step 1 (Blind):** Admin \`${a1?.attempt_status || 'SKIPPED'}\`` +
      (a1v ? ` (raised=${a1v.raised_count}, kept=${a1v.kept_count}, rejected=${a1v.rejected_count})` : '') +
      ` | Backup \`${b1?.attempt_status || 'SKIPPED'}\`` +
      (b1v ? ` (raised=${b1v.raised_count}, kept=${b1v.kept_count}, rejected=${b1v.rejected_count})` : '') +
      ` | Missed Class 1 Candidates: ${state.missed_class1_candidates.length}`,
  );
  if (state.step2_skipped_reason) {
    lines.push(`- **Step 2:** Skipped -- ${state.step2_skipped_reason}`);
  } else {
    lines.push(
      `- **Step 2 (Advisory Audit & Max-1 Send-Back):** Backup Audit \`${state.backup_audit_step2?.attempt_status || 'SKIPPED'}\` (flags=${state.backup_audit_flags.length}) | Admin Send-Back \`${state.admin_sendback_step2?.attempt_status || 'SKIPPED'}\` (decisions=${state.admin_sendback_decisions.length}, missed_c1_decisions=${state.admin_sendback_missed_class1_decisions.length})`,
    );
  }

  if (state.warnings.length > 0) {
    lines.push('');
    lines.push('**Dashboard Warnings:**');
    for (const w of state.warnings) {
      lines.push(`- ${w}`);
    }
  }

  const keystoneEntries = state.keystone_grants_entries || [];
  if (keystoneEntries.length > 0) {
    lines.push('');
    lines.push(`### Keystone vs. Grants Entries (${keystoneEntries.length})`);
    lines.push('');
    for (const ke of keystoneEntries) {
      lines.push(`#### ${ke.entry_id}: ${ke.side} -- ${ke.keystone_id} [${ke.keystone_round}]`);
      lines.push(`- **Declared Keystone:** "${ke.keystone_line}"`);
      if (ke.grants.length === 0) {
        lines.push('- **Grants:** (none)');
      } else {
        lines.push(`- **Grants (${ke.grants.length}):**`);
        for (const g of ke.grants) {
          lines.push(`  ${g.num}. [${g.round}] "${g.quote}"`);
        }
      }
      if (ke.later_restated_keystone_lines.length > 0) {
        lines.push(`- **Later Restated Keystone Lines (${ke.later_restated_keystone_lines.length}):**`);
        for (const r of ke.later_restated_keystone_lines) {
          lines.push(`  - [${r.round}] "${r.line}"`);
        }
      }
      if (ke.opponent_contradiction_charges.length > 0) {
        lines.push(`- **Other Side's Charges -- Not a Finding (${ke.opponent_contradiction_charges.length}):**`);
        for (const ch of ke.opponent_contradiction_charges) {
          lines.push(`  ${ch.num}. [${ch.round}] (${ch.source_kind}) "${ch.quote}"`);
          for (const vl of ch.verified_source_lines) {
            lines.push(`     - Source [${vl.round}]: "${vl.line}"`);
          }
        }
      }
      lines.push('');
    }
  }

  lines.push('');
  if (state.status === 'NOT_MADE' || state.status === 'NO_RESULT') {
    lines.push('**Part B (Testimony):** NOT MADE.');
  } else if (state.final_entries.length === 0) {
    lines.push('No validated Class 1-4 Bad Testimony Dashboard entries were recorded for this run.');
  } else {
    lines.push(`### Kept Class 1-4 Entries (${state.final_entries.length})`);
    lines.push('');
    for (let i = 0; i < state.final_entries.length; i++) {
      const e = state.final_entries[i];
      const id = e.entry_id || `BT-${i + 1}`;
      const la = e.layer_audit;
      lines.push(`#### ${id}: ${e.side} -- ${e.class} -- ${e.round} (${e.status_at_close})`);
      lines.push(`- **Opened Round:** ${e.opened_round}`);
      lines.push(`- **Quote:** "${e.quote}"`);
      if (e.status_at_close === 'CURED' && e.curing_quote) {
        lines.push(`- **Curing Quote:** "${e.curing_quote}"`);
      }
      lines.push(
        `- **Four-Layer Check:** L1=${la.has_l1 ? 'yes' : 'no'}, L2=${la.has_l2 ? 'yes' : 'no'}, L3=${la.has_l3 ? 'yes' : 'no'}, Quote-in-L4=${la.quote_in_l4_text ? 'yes' : 'no'}, Computed Lower Layers=${la.computed_lower_layers}${la.lower_layers_mismatch ? ` (model reported ${String(la.model_reported_lower_layers)} -- MISMATCH)` : ''}`,
      );
      lines.push(
        `- **Claim-Establishment Card:** L1: ${e.card.l1_verse} | L2: ${e.card.l2_lexicon.strong} (${e.card.l2_lexicon.served_gloss_check}) | L3: ${e.card.l3_support} | Establishment: ${e.card.establishment}`,
      );
      lines.push(`- **Reason:** ${e.reason}`);
      lines.push(
        `- **Backup Status:** ${e.backup_status || 'UNAUDITED'}${e.backup_audit_note ? ` (${e.backup_audit_note})` : ''}`,
      );
      lines.push(
        `- **Admin Self-Correction:** ${e.admin_sendback_action || 'NONE'}${e.admin_sendback_note ? ` (${e.admin_sendback_note})` : ''}`,
      );
      lines.push('');
    }
  }

  lines.push('### Judge & Enforcer Review Sign-Offs');
  lines.push('');
  if (state.sign_offs.length === 0) {
    lines.push('No judge or enforcer sign-offs recorded.');
  } else {
    for (const s of state.sign_offs) {
      const acks = s.acknowledged_entry_ids.length > 0 ? ` [${s.acknowledged_entry_ids.join(', ')}]` : '';
      const miss = s.missing_entry_ids.length > 0 ? ` missing=[${s.missing_entry_ids.join(', ')}]` : '';
      const po = s.passed_over_lines.length > 0 ? ` PASSED OVER=[${s.passed_over_lines.join('; ')}]` : '';
      lines.push(`- **${s.seat}** (${s.role}, \`${s.model}\`, \`${s.stage}\`): **${s.status}**${acks}${miss}${po} -- ${s.note}`);
    }
  }

  if (seatOutcomes && seatOutcomes.length > 0) {
    const p1 = evaluatePhase1DashboardOutcome(state, seatOutcomes);
    lines.push('');
    lines.push('### Phase I Read-Only Diagnostic Check');
    lines.push('');
    if (!p1.phase1_failed) {
      lines.push('No Phase I keystone pass-over or kept-words findings recorded.');
    } else {
      lines.push(`**PHASE I FAILURE TRIGGERED (${p1.findings.length} finding(s)):**`);
      for (const f of p1.findings) {
        lines.push(`- **${f.seat}** (${f.side} ${f.keystone_id}): \`${f.trigger}\` -- ${f.detail} *(reason: "${f.reason_excerpt}")*`);
      }
    }
  }

  return lines.join('\n').trimEnd();
}
