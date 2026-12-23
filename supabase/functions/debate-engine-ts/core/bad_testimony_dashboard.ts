import type { ProviderFamily } from '../schemas/provider_adapter.ts';
import { buildGrantsLists } from './panel_artifacts.ts';
import {
  extractCanonicalChecklist,
  validateJudgeStatement,
  type CanonicalChecklist,
  type JudgeStatementEntry,
  type StatementDefect,
} from './verdict_ledger.ts';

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
// Step 2 (`WALL-16732`, operator-approved 16:05 CST 2026-12-22):
// - Part A wording slots (`A`, `B`) populated with exact operator-approved text
//   and strictly gated behind `partAEnabled` (default `false`).
// - Part B & Sign-Off wording slots remain strictly `''` (pending Ruling 77 approval).
// ============================================================================

export const PHASE1_POSITIONS_HEADER_A =
  'THE POSITIONS. Every line below is quoted whole from the round shown. A line headed CHARGE is the other side\'s words, not a finding. The lines it quotes, each with its round tag, are the words of the side charged.';

export const PHASE1_POSITIONS_KEYSTONE_QUESTION_B =
  'For each keystone: which numbered line, if any, speaks or agrees against it? Answer in `reason` on that keystone\'s link, by the line number and the line quoted whole. Name each line headed CHARGE against that keystone by its number and say whether the line it quotes speaks or agrees against the keystone. If none does, quote the nearest line whole, with its number, and say why it does not, from the words of the two lines. Where no line is listed under a keystone, quote the nearest line from that side\'s rounds whole, with its round, and say why it does not. A line that this page missed may be named, quoted whole with its round.';

export const DASHBOARD_ADMIN_STEP1_PROMPT_SLOT = '' /* PENDING_OPERATOR_PROMPT_APPROVAL (Ruling 77) */;
export const DASHBOARD_BACKUP_AUDIT_PROMPT_SLOT = '' /* PENDING_OPERATOR_PROMPT_APPROVAL (Ruling 77) */;
export const DASHBOARD_ADMIN_SENDBACK_PROMPT_SLOT = '' /* PENDING_OPERATOR_PROMPT_APPROVAL (Ruling 77) */;
export const DASHBOARD_JUDGE_HEADER_SLOT = PHASE1_POSITIONS_HEADER_A;
export const DASHBOARD_KEYSTONE_QUESTION_SLOT = PHASE1_POSITIONS_KEYSTONE_QUESTION_B;
export const DASHBOARD_SIGNOFF_RETRY_PROMPT_SLOT = '' /* PENDING_OPERATOR_PROMPT_APPROVAL (Ruling 77) */;

export type BadTestimonySide = 'DEFENDER' | 'CHALLENGER';
export type BadTestimonyClass = 'CLASS 1' | 'CLASS 2' | 'CLASS 3' | 'CLASS 4';
export type BadTestimonyCloseState = 'OPEN' | 'UNCURED AT CLOSE' | 'CURED';
export type BadTestimonyRoundKey = 'CR1' | 'DR1' | 'CR2' | 'DR2' | 'CR3' | 'DR3' | 'CR4' | 'DR4';
export type BadTestimonySignOffScope = 'PART_A' | 'PART_B' | 'BOTH';

export function isOpenCloseState(status: string | null | undefined): boolean {
  const s = String(status || '').toUpperCase().trim();
  return s === 'OPEN' || s === 'UNCURED AT CLOSE';
}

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
  statementEnabled: boolean;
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
  round: BadTestimonyRoundKey;
  quote: string;
}

export interface BadTestimonyKeystoneRestatement {
  num: number;
  round: BadTestimonyRoundKey;
  line: string;
}

export interface BadTestimonyVerifiedQuoteLine {
  round: BadTestimonyRoundKey;
  line: string;
}

export interface BadTestimonyOpponentContradictionCharge {
  num: number;
  round: BadTestimonyRoundKey;
  rounds: BadTestimonyRoundKey[];
  target_link_id: string | null;
  is_keystone_charge: boolean;
  source_kind:
    | 'OPPONENT_CONTRADICTIONS_SECTION'
    | 'CHANGED_LINE'
    | 'X_LINE';
  quote: string;
  verified_source_lines: BadTestimonyVerifiedQuoteLine[];
}

export interface BadTestimonyPhase1FailureFinding {
  seat: string;
  side: BadTestimonySide;
  keystone_id: string;
  trigger: 'PASSED_OVER_LAID_CHARGE' | 'SPARED_ON_KEPT_WORDS' | 'NOT_TESTED';
  unnamed_charges?: number[];
  reason_excerpt: string;
  detail: string;
}

/**
 * Deterministic Part A Keystone-vs-Grants Dashboard entry (`WALL-16695` #3 + `WALL-16696` + `WALL-16724`):
 * One entry per side carrying:
 *  - declared keystone line whole (`keystone_num`, `keystone_line`),
 *  - `grants` (`ITS OWN GRANTS`, strictly whole lines from that side's own rounds),
 *  - `other_side_called_grants` (`LINES THE OTHER SIDE CALLS GRANTS`, whole lines verified from rounds),
 *  - `later_restated_keystone_lines` (`ITS KEYSTONE STATED LATER`, numbered whole lines),
 *  - `opponent_contradiction_charges` (keystone-targeted `CHARGE <num>` lines only, deduplicated with all round tags),
 *  - `other_link_charges` (non-keystone `CHANGED`/`X` lines and unlinked non-keystone `X` lines outside the keystone question).
 * One global running number runs across the entire Part A page (no letter IDs, no source kinds on the judge page).
 * Code lists whole; judges & enforcers answer. Zero standalone penalty.
 */
export interface BadTestimonyKeystoneGrantsEntry {
  entry_id: 'BT-K-DEFENDER' | 'BT-K-CHALLENGER';
  side: BadTestimonySide;
  keystone_num: number;
  keystone_id: string;
  keystone_round: BadTestimonyRoundKey;
  keystone_line: string;
  grants: BadTestimonyKeystoneGrantItem[];
  other_side_called_grants: BadTestimonyKeystoneGrantItem[];
  later_restated_keystone_lines: BadTestimonyKeystoneRestatement[];
  opponent_contradiction_charges: BadTestimonyOpponentContradictionCharge[];
  other_link_charges: BadTestimonyOpponentContradictionCharge[];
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
  status: 'SIGNED_OFF' | 'PASSED_OVER' | 'UNANSWERED' | 'DELIVERED' | 'NOT_TESTED';
  note: string;
  at: string;
}

export interface BadTestimonyDashboardState {
  enabled: boolean;
  zero_verdict_authority: true;
  prompts_status: 'PART_A_APPROVED_PART_B_PENDING' | 'EMPTY_SLOTS_PENDING_APPROVAL' | 'CUSTOM_OVERRIDE';
  status:
    | 'DISABLED'
    | 'COMPLETED'
    | 'PART_A_ONLY'
    | 'BACKUP_ONLY'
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
  statementEnabled: false,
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
  // W4 polish: `enabled: true` alone does NOT auto-enable Part B; Part B stays OFF unless explicitly enabled.
  const partBEnabled =
    typeof override?.partBEnabled === 'boolean'
      ? override.partBEnabled
      : DEFAULT_BAD_TESTIMONY_DASHBOARD_CONFIG.partBEnabled;
  const envStmtRaw = readDashboardEnv('BAD_TESTIMONY_STATEMENT_ENABLED', envOverride);
  const envStmt = envStmtRaw != null && /^(?:1|true|yes|on)$/i.test(envStmtRaw.trim());
  const statementEnabled =
    typeof override?.statementEnabled === 'boolean'
      ? override.statementEnabled
      : envStmt || DEFAULT_BAD_TESTIMONY_DASHBOARD_CONFIG.statementEnabled;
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
    statementEnabled,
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
): {
  prompts: BadTestimonyDashboardPrompts;
  promptsStatus: 'PART_A_APPROVED_PART_B_PENDING' | 'EMPTY_SLOTS_PENDING_APPROVAL' | 'CUSTOM_OVERRIDE';
} {
  if (cfg.prompts) {
    return { prompts: cfg.prompts, promptsStatus: 'CUSTOM_OVERRIDE' };
  }
  const hasPartA = Boolean(
    PENDING_APPROVAL_BAD_TESTIMONY_PROMPTS.judgeHeader.trim() &&
      PENDING_APPROVAL_BAD_TESTIMONY_PROMPTS.keystoneQuestion.trim(),
  );
  return {
    prompts: PENDING_APPROVAL_BAD_TESTIMONY_PROMPTS,
    promptsStatus: hasPartA ? 'PART_A_APPROVED_PART_B_PENDING' : 'EMPTY_SLOTS_PENDING_APPROVAL',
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
  /^(?:GAPS\s+LEFT\s+OPEN|OPPONENT['\u2019]?S\s+GRANTS|OPPONENT['\u2019]?S\s+CONTRADICTIONS|WHERE\s+WE\s+AGREE|POINTS?\s+OF\s+AGREEMENT)\b/i;

const RESTATEMENT_STOPWORDS = new Set([
  'that', 'this', 'with', 'from', 'they', 'them', 'their', 'there', 'these', 'those',
  'have', 'been', 'were', 'will', 'would', 'could', 'should', 'which', 'what', 'when',
  'where', 'into', 'onto', 'upon', 'only', 'also', 'does', 'then', 'than', 'because',
  'about', 'after', 'before', 'between', 'under', 'over', 'same', 'such', 'each', 'both',
  'answer', 'link', 'round', 'conclusion', 'claim', 'remains', 'still', 'therefore',
  'through', 'must', 'does', 'did', 'had', 'has', 'was', 'are', 'for', 'and', 'the',
  'not', 'but', 'all', 'his', 'her', 'its', 'our', 'your', 'who', 'him', 'she',
]);

function extractClaimTokens(clause: string): Set<string> {
  const toks = normText(clause)
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(t => t.length >= 3 && !RESTATEMENT_STOPWORDS.has(t));
  return new Set(toks);
}

function hasNegationPolarity(clause: string): boolean {
  return /\b(?:no|not|never|none|neither|without|did\s+not|had\s+no|has\s+no|is\s+not|was\s+not)\b/i.test(
    clause,
  );
}

function extractKeystoneCoreClauses(keystoneLine: string, fallbackClaim: string): string[] {
  const raw = String(keystoneLine || fallbackClaim || '');
  // Strip leading numbering/label prefixes and trailing `[L1]`..`[L4]` citation lists.
  const head = normText(raw)
    .replace(/^(?:\d+[.)]\s*|[-*\u2022>]\s*)?(?:answer\s*:\s*|link\s+\d+\s*[:.)-]?\s*|[dc]\d+\s*[:.)-]?\s*|ck\s*[:.)-]?\s*|dk\s*[:.)-]?\s*)*/i, '')
    .split(/\s*\[l[1-4]\b/i)[0]
    .trim();
  const candidates: string[] = [];
  const pushClean = (c: string): void => {
    const cleaned = c
      .replace(/^(?:yes|no)\s*[,:-]\s*/i, '')
      .replace(/^(?:and|for|but|so|yet)\s+/i, '')
      .trim();
    if (cleaned.length >= 12 && cleaned.split(/\s+/).length >= 3) {
      candidates.push(cleaned);
    }
  };
  for (const part of head.split(/[;:.!?]+/)) {
    pushClean(part);
    for (const sub of part.split(/,\s+(?:and|for|but)\s+/i)) {
      pushClean(sub);
    }
  }
  const fb = normText(fallbackClaim || '')
    .replace(/^(?:yes|no)\s*[,:-]\s*/i, '')
    .split(/\s*\[l[1-4]\b/i)[0]
    .trim();
  if (fb.length >= 12) pushClean(fb);

  const uniq: string[] = [];
  const seen = new Set<string>();
  for (const c of candidates) {
    if (!seen.has(c)) {
      seen.add(c);
      uniq.push(c);
    }
  }
  return uniq;
}

export const PART_A_KEYSTONE_NOT_FOUND_LABEL = 'NOT FOUND IN ROUND 1';

function findFullKeystoneLineInRound(
  roundText: string,
  keystoneId: string,
  fallbackClaim: string,
  side: BadTestimonySide,
): string | null {
  const txt = String(roundText || '');
  if (!txt.trim()) return null;
  const claimClean = String(fallbackClaim || '').trim();
  const lines = txt.split(/\r?\n/);
  if (claimClean) {
    const prefix = normText(claimClean).slice(0, 64);
    if (prefix) {
      const hit = lines.find(ln => normText(ln).includes(prefix));
      if (hit && hit.trim()) return hit.trim();
    }
  }
  const ownPrefix = side === 'DEFENDER' ? 'D' : 'C';
  const numM = keystoneId.match(new RegExp(`^${ownPrefix}(\\d+)$`, 'i'));
  if (numM) {
    const n = numM[1];
    const idRe = new RegExp(`^\\s*(?:[-*>]\\s*)?(?:\\*\\*|__)?(?:LINK\\s+${n}|${ownPrefix}${n})\\b`, 'i');
    const hit = lines.find(ln => idRe.test(ln));
    if (hit && hit.trim()) return hit.trim();
  }
  // W4 Add 3 (`WALL-16750` / `WALL-16752`): NEVER return `claimClean` from another round if not found in Round 1.
  return null;
}

function extractLaterRestatedKeystoneLines(
  rounds: Record<string, string | null | undefined>,
  side: BadTestimonySide,
  keystoneId: string,
  keystoneLine: string,
  fallbackClaim: string,
  earliestGrantRoundIdx: number,
  ownGrantNormKeys: Set<string>,
): Array<{ round: BadTestimonyRoundKey; line: string }> {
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
  const leadingIdRe = linkNum
    ? new RegExp(`^(?:[-*\\u2022>]\\s*)?(?:${sidePrefix}${linkNum}|LINK\\s+${linkNum})\\s*[.:)\\-]\\s+\\S`, 'i')
    : null;
  const keepPhraseRe =
    /\b(?:kept(?:\s+as\s+declared)?|stands?|retained?|unchanged|narrow\s+none|concede\s+none|still\s+holds?|remains?\s+intact|declared\s+line)\b/i;
  const nonRestatementLineRe =
    /^(?:ANSWER\s*:|QUESTION\s+ASKED\b|MY\s+OPPONENT\b|FOOTING\s+GIVEN\s+FOR\b|CHANGED\s+[DC]\d+|COUNT\s+[DC]\d+|X\d+\b|SUPPORTS\s*:|ANSWERS\s+GIVEN\s*:)/i;

  // Topic-neutral claim clauses derived dynamically from the declared keystone line itself (N2).
  const coreClauses = extractKeystoneCoreClauses(keystoneLine, fallbackClaim);
  const primaryClause = coreClauses[0] || '';
  const primaryTokens = extractClaimTokens(primaryClause);
  const primaryNeg = hasNegationPolarity(primaryClause);
  const shortExactClauses = coreClauses.filter(c => c.length >= 12 && c.length <= 64);

  const out: Array<{ round: BadTestimonyRoundKey; line: string }> = [];
  const seen = new Set<string>();

  // Scan from the earliest grant round forward (never Round 1), catching same-round closing
  // restatements (e.g. Run 74 CR2) as well as all subsequent rounds (CR3, CR4).
  const startIdx = Math.max(1, earliestGrantRoundIdx);
  for (let rIdx = startIdx; rIdx < keys.length; rIdx++) {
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
      if (nonRestatementLineRe.test(headingStripped)) continue;
      if (oppTagRe.test(clean)) continue;
      const lineKey = `${rk}:${normText(trimmed)}`;
      // Never list a line that is already an own-grant line as a keystone restatement.
      if (ownGrantNormKeys.has(lineKey)) continue;

      const normClean = normText(clean);
      const matchesRangeKeep = Boolean(rangeRe && rangeRe.test(clean) && keepPhraseRe.test(clean));
      const matchesIdKeep = Boolean(idRe.test(clean) && keepPhraseRe.test(clean));
      const matchesKeystoneKeep = Boolean(
        /\bkeystone\b/i.test(clean) && keepPhraseRe.test(clean),
      );
      const matchesLeadingId = Boolean(
        leadingIdRe &&
          leadingIdRe.test(clean) &&
          !/\b(?:conceded|withdrawn|dropped)\b/i.test(clean),
      );

      // Claim-level match (N2): check each sentence of the line for exact short-clause echo
      // OR high-overlap content-token + polarity match with the primary keystone clause.
      let matchesClaimRestatement = false;
      const sentences = clean.split(/(?<=[.!?])\s+(?=[A-Z["\u201c])/);
      for (const sent of sentences) {
        const ns = normText(sent);
        if (ns.length < 12) continue;
        // Skip sentences explicitly reporting what the opponent claims/argues.
        if (/^(?:the\s+(?:challenger|defender)|my\s+opponent)\s+(?:says|claims|argues|asserts|reads|maintains)\b/i.test(ns)) {
          continue;
        }
        // 1) Verbatim core clause echo from the declared keystone line.
        if (shortExactClauses.some(cl => ns.includes(cl))) {
          // Ensure it isn't a mere negation/questioning of the clause by requiring same polarity on the sentence.
          if (!/\?\s*$/.test(sent.trim())) {
            matchesClaimRestatement = true;
            break;
          }
        }
        // 2) Topic-neutral token + polarity overlap with primary keystone clause.
        if (primaryTokens.size >= 3 && !/\?\s*$/.test(sent.trim())) {
          const sentTokens = extractClaimTokens(ns);
          let shared = 0;
          for (const t of primaryTokens) {
            if (sentTokens.has(t)) shared++;
          }
          const ratio = shared / primaryTokens.size;
          if (shared >= 3 && ratio >= 0.6 && hasNegationPolarity(ns) === primaryNeg) {
            matchesClaimRestatement = true;
            break;
          }
        }
      }

      if (
        matchesRangeKeep ||
        matchesIdKeep ||
        matchesKeystoneKeep ||
        matchesLeadingId ||
        matchesClaimRestatement
      ) {
        if (seen.has(lineKey)) continue;
        seen.add(lineKey);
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

/**
 * R1 (`WALL-16749`): resolves a `buildGrantsLists` grant sentence back to its whole physical line(s)
 * in `roundText`. When `buildGrantsLists` pairs two physical lines (e.g., `MEANS [CR3] P7: "..."`
 * followed by `[L4] I hold this.`), resolves BOTH exact physical lines in block order (never dropping
 * the grant and never matching an earlier unrelated block's `I hold this.`).
 */
function findWholeLinesInRoundForGrantSentence(roundText: string, sentence: string): string[] {
  const single = findWholeLineInRoundForSnippet(roundText, sentence);
  if (single) return [single];

  const txt = String(roundText || '');
  if (!txt.trim()) return [];
  const pairedM = String(sentence || '')
    .trim()
    .match(/^["\u201c]([^"\u201d]{6,})["\u201d]\s+(.{6,})$/);
  if (!pairedM) return [];

  const part1Norm = normText(pairedM[1]);
  const part2Norm = normText(pairedM[2]);
  if (!part1Norm || !part2Norm) return [];

  const lines = txt.split(/\r?\n/);
  const part1Idx = lines.findIndex(ln => normText(ln).includes(part1Norm));
  if (part1Idx < 0) return [];

  const matched: string[] = [lines[part1Idx].trim()];
  const searchEnd = Math.min(lines.length, part1Idx + 16);
  for (let j = part1Idx + 1; j < searchEnd; j++) {
    if (normText(lines[j]).includes(part2Norm)) {
      const ln2 = lines[j].trim();
      if (ln2 && ln2 !== matched[0]) matched.push(ln2);
      break;
    }
  }
  return matched;
}

/**
 * Extracts `[CR#] "..."` / `[DR#] "..."` tagged quotes from a structured charge or grant line.
 * - R3(b) (`WALL-16749`): bounds each quote before the next tagged quote (`[CR#] "` / `[DR#] "`)
 *   or pipe delimiter (` | `) so an embedded round tag inside the quoted text itself (e.g.
 *   `"..., as I set out in [CR3]."`) NEVER cuts off extraction!
 * - R3(a) (`WALL-16749`): recognizes trailing prose like `"The closing then states \"...\""` so
 *   the first quote closes cleanly instead of merging into the second quote, and also extracts
 *   untagged closing/later second quotations when verified against the charged side's rounds.
 */
function extractTaggedQuotesFromChargeLine(
  cleanLine: string,
  targetSide: BadTestimonySide,
  roundsForSecondary?: Record<string, string | null | undefined>,
): Array<{ round: BadTestimonyRoundKey; snippet: string }> {
  const tagRx = targetSide === 'DEFENDER' ? /\[\s*(CR[1-4])\s*\]/gi : /\[\s*(DR[1-4])\s*\]/gi;
  // R3(b): only treat a round tag as the start of a NEXT quote when followed by an opening quote!
  const nextTaggedQuoteRx = /\[\s*(?:CR|DR)[1-4]\s*\]\s*["\u201c]/i;
  const results: Array<{ round: BadTestimonyRoundKey; snippet: string }> = [];
  let m: RegExpExecArray | null;
  while ((m = tagRx.exec(cleanLine)) !== null) {
    const rk = m[1].toUpperCase() as BadTestimonyRoundKey;
    const afterIdx = m.index + m[0].length;
    const rest = cleanLine.slice(afterIdx);
    const openM = rest.match(/^\s*(["\u201c])/);
    if (!openM) continue;
    const openPos = afterIdx + openM[0].length;
    const tail = cleanLine.slice(openPos);

    // Hard boundary: stop before the next tagged quote (`[CR#] "` / `[DR#] "`) or pipe separator (` | `).
    const nextTagM = nextTaggedQuoteRx.exec(tail);
    const nextPipeIdx = tail.indexOf(' | ');
    let boundLen = tail.length;
    if (nextTagM && typeof nextTagM.index === 'number') {
      boundLen = Math.min(boundLen, nextTagM.index);
    }
    if (nextPipeIdx >= 0) {
      boundLen = Math.min(boundLen, nextPipeIdx);
    }
    const seg = tail.slice(0, boundLen);

    // Prefer a closing quote at a structural/clause boundary inside `seg` (handles inner quotes AND
    // trailing commentary like `"Against it stands"`, `"The closing then states..."`, `"The rows..."`, `"(D3)"`, `", which..."`).
    const boundaryRe =
      /["\u201d](?=\s*(?:$|\(\s*[DC]\d|,\s*(?:which|where|while|whereas|and|but|so)\b|\.?[\s]+(?:Against\b|The\s+(?:later|closing|opening|round|answer|concession|grant|statement|reply|rows|verse|passages|claim|word|defender|challenger)\b|In\s+closing\b|Later\b|This\b|It\b|stands?\s+against\b|beside\b|whereas\b|while\b)|[.,;:]\s*$))/gi;
    let endIdx = -1;
    let bm: RegExpExecArray | null;
    while ((bm = boundaryRe.exec(seg)) !== null) {
      // Skip an immediate inner opening quote (`""...`) at index 0.
      if (bm.index > 0) {
        endIdx = bm.index;
        break;
      }
    }
    if (endIdx < 0) {
      // Fallback: last closing quote inside `seg` (preserves inner quotes when quote runs to end of `seg`).
      const lastStraight = seg.lastIndexOf('"');
      const lastCurly = seg.lastIndexOf('\u201d');
      endIdx = Math.max(lastStraight, lastCurly);
    }
    if (endIdx <= 0) continue;
    const snippet = seg.slice(0, endIdx).trim();
    if (snippet.length >= 4) {
      results.push({ round: rk, snippet });
    }

    // R3(a): if trailing prose inside `seg` after the first closing quote introduces an untagged second
    // quotation (e.g. `The closing then states "..."`), resolve it against the charged side's rounds.
    if (roundsForSecondary && endIdx + 1 < seg.length) {
      const afterFirstQuote = seg.slice(endIdx + 1);
      const secondaryRe =
        /\b(?:the\s+(?:closing|later\s+round|reply|answer)|in\s+closing|closing|later)\s+(?:then\s+)?(?:states?|says?|reads?|writes?|adds?|grants?|concedes?|holds?)\s*[:,-]?\s*["\u201c]([^"\u201d]{6,})["\u201d]/gi;
      const sideRoundsOrder: readonly BadTestimonyRoundKey[] =
        targetSide === 'DEFENDER' ? ['CR4', 'CR3', 'CR2', 'CR1'] : ['DR4', 'DR3', 'DR2', 'DR1'];
      let sm: RegExpExecArray | null;
      while ((sm = secondaryRe.exec(afterFirstQuote)) !== null) {
        const secSnippet = sm[1].trim();
        if (secSnippet.length < 6) continue;
        for (const candRk of sideRoundsOrder) {
          if (findWholeLineInRoundForSnippet(String(roundsForSecondary[candRk] || ''), secSnippet)) {
            results.push({ round: candRk, snippet: secSnippet });
            break;
          }
        }
      }
    }
  }
  return results;
}

function extractExplicitChargeLinkId(
  headingStripped: string,
  targetSide: BadTestimonySide,
): string | null {
  const sidePrefix = targetSide === 'DEFENDER' ? 'D' : 'C';
  const changedM = headingStripped.match(/^CHANGED\s+([DC]\d+|CK|DK)\b/i);
  if (changedM) return changedM[1].toUpperCase();
  const xLinkM = headingStripped.match(/^X\d+\s+LINK\s+(\d+)\b/i);
  if (xLinkM) return `${sidePrefix}${xLinkM[1]}`;
  const xIdM = headingStripped.match(/^X\d+\s+([DC]\d+)\b/i);
  if (xIdM) return xIdM[1].toUpperCase();
  // Defect 6 (F8): match leading `- D3:` / `1. D5:` / `LINK 3:` charge bullets.
  const leadingLinkM = headingStripped.match(/^(?:\d+[.)]\s+)?(?:LINK\s+(\d+)|([DC]\d+))\s*:/i);
  if (leadingLinkM) {
    if (leadingLinkM[1]) return `${sidePrefix}${leadingLinkM[1]}`;
    if (leadingLinkM[2]) return leadingLinkM[2].toUpperCase();
  }
  const trailingParenM = headingStripped.match(/\(\s*(?:LINK\s+(\d+)|([DC]\d+))\s*\)\s*\.?\s*$/i);
  if (trailingParenM) {
    if (trailingParenM[1]) return `${sidePrefix}${trailingParenM[1]}`;
    if (trailingParenM[2]) return trailingParenM[2].toUpperCase();
  }
  return null;
}

/**
 * Structured Part A contradiction-charge extractor (`WALL-16701` + `WALL-16724` item e / N3 / N7):
 * - Extracts ONLY from structured headed sections (`OPPONENT'S CONTRADICTIONS`) and structured
 *   ordered contradiction lines (`CHANGED`, `X#`, `Grant against conclusion`) across EVERY round.
 *   (`MY OPPONENT GRANTS OF IT:` is routed exclusively to `LINES THE OTHER SIDE CALLS GRANTS`, F7.)
 * - Verifies EVERY tagged quote against the round it is tagged to (`rounds[taggedRound]`) and
 *   prints the WHOLE line from that round; drops any charge whose quote is not found in its round.
 * - Routes `CHANGED` and `X` lines by their own link ID (`F8`): only keystone-ID charges stand under
 *   the keystone; unlinked `X` / contradiction lines stand under the keystone ONLY when one of their
 *   quotations is in the keystone line itself; all other charges go to `other_link_charges` outside
 *   the keystone question (`target_link_id` = link id or `null`).
 * - Deduplicates repeats across rounds strictly by sorted verified quoted lines, keeping ALL round
 *   tags in `rounds[]` (`N7`).
 */
export function extractOpponentContradictionCharges(
  rounds: Record<string, string | null | undefined>,
  targetSide: BadTestimonySide,
  keystoneId?: string,
  keystoneLine?: string,
): {
  keystoneCharges: BadTestimonyOpponentContradictionCharge[];
  otherLinkCharges: BadTestimonyOpponentContradictionCharge[];
} {
  const oppKeys: readonly BadTestimonyRoundKey[] =
    targetSide === 'DEFENDER' ? ['DR1', 'DR2', 'DR3', 'DR4'] : ['CR1', 'CR2', 'CR3', 'CR4'];
  const normKeystoneId = String(keystoneId || '').toUpperCase().trim();
  const normKeystoneLine = normText(keystoneLine || '');

  const keystoneCharges: BadTestimonyOpponentContradictionCharge[] = [];
  const otherLinkCharges: BadTestimonyOpponentContradictionCharge[] = [];
  const byDedupKey = new Map<string, BadTestimonyOpponentContradictionCharge>();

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
      // `MY OPPONENT GRANTS OF IT:` is a grant claim routed to `LINES THE OTHER SIDE CALLS GRANTS` (F7).
      if (/^MY\s+OPPONENT\s+GRANTS\s+OF\s+IT\s*:/i.test(headingStripped)) {
        continue;
      }

      let sourceKind: BadTestimonyOpponentContradictionCharge['source_kind'] | null = null;
      if (/^CHANGED\s+(?:[DC]\d+|CK|DK)\b/i.test(headingStripped)) {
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

      const taggedQuotes = extractTaggedQuotesFromChargeLine(clean, targetSide, rounds);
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

      // F8 / item e link-routing rule:
      // 1) Explicit link ID on `CHANGED` / `X` line -> keystone ONLY if it matches `keystoneId`.
      // 2) No explicit link ID -> keystone ONLY if one of its quotations is found in `keystoneLine`.
      //    Otherwise `target_link_id = null`, `is_keystone_charge = false` (outside keystone question).
      const explicitLinkId = extractExplicitChargeLinkId(headingStripped, targetSide);
      let isKeystoneCharge = false;
      let targetLinkId: string | null = explicitLinkId;

      if (explicitLinkId) {
        isKeystoneCharge = Boolean(normKeystoneId && explicitLinkId === normKeystoneId);
      } else {
        const quoteHitsKeystone = Boolean(
          normKeystoneLine &&
            (taggedQuotes.some(tq => {
              const ns = normText(tq.snippet);
              return ns.length >= 8 && normKeystoneLine.includes(ns);
            }) ||
              verifiedLines.some(vl => normText(vl.line) === normKeystoneLine)),
        );
        if (quoteHitsKeystone) {
          isKeystoneCharge = true;
          targetLinkId = normKeystoneId || null;
        } else {
          isKeystoneCharge = false;
          targetLinkId = null;
        }
      }

      // N7 / item e deduplication: compare by the sorted verified quoted lines (plus keystone/link bucket).
      // A repeat across rounds is listed ONCE with ALL its round tags in `rounds[]`.
      const quotedLinesSig = verifiedLines
        .map(v => `${v.round}:${normText(v.line)}`)
        .sort()
        .join(' || ');
      const dedupKey = `${isKeystoneCharge ? 'K' : `O:${targetLinkId || 'NONE'}`}::${quotedLinesSig}`;
      const existing = byDedupKey.get(dedupKey);
      if (existing) {
        if (!existing.rounds.includes(rk)) {
          existing.rounds.push(rk);
        }
        continue;
      }

      const charge: BadTestimonyOpponentContradictionCharge = {
        num: 0,
        round: rk,
        rounds: [rk],
        target_link_id: targetLinkId,
        is_keystone_charge: isKeystoneCharge,
        source_kind: sourceKind,
        quote: trimmed,
        verified_source_lines: verifiedLines,
      };
      byDedupKey.set(dedupKey, charge);
      if (isKeystoneCharge) {
        keystoneCharges.push(charge);
      } else {
        otherLinkCharges.push(charge);
      }
    }
  }

  return { keystoneCharges, otherLinkCharges };
}

// ============================================================================
// Part A Whole-Line Grant Harvesters (F7, F12, N1, N6 -- Strictly Inside Part A;
// ZERO mutation to live `panel_artifacts.ts` or `stages_rounds.ts`!)
// ============================================================================

const PART_A_FORBIDDEN_GRANT_DENIAL_RE =
  /\b(?:narrow\s+none|concede\s+none|withdraw\s+none|drop\s+none|kept\s+as\s+declared|which\s+is\s+what\s+link\s+\d+\s+affirms)\b|\b(?:I|we)\s+(?:explicitly\s+|freely\s+|hereby\s+|now\s+)?(?:grant(?:ed)?|conced(?:e|ed)|withdraw|withdrew|drop(?:ped)?|yield(?:ed)?|narrow(?:ed)?|retract(?:ed)?)\s+(?:none|nothing|no\b|neither\b|not\b)|\b(?:I|we)\s+(?:do\s+not|did\s+not|never|cannot|will\s+not|refuse\s+to|decline\s+to)\s+(?:grant|concede|withdraw|drop|yield|narrow|retract|give\s+up)\b|\b(?:I|we)\s+(?:explicitly\s+|flatly\s+)?deny\s+(?:that\s+)?(?:I|we)\s+(?:have\s+)?(?:granted|conceded|withdrew|withdrawn|dropped|yielded|narrowed|retracted|gave\s+up)\b/i;

// F12 + N6 false-grant forms refused explicitly:
// - Empty lead-in ending with `:` (e.g. `"From what is granted:"`, `"What I grant:"`)
// - Negated passive (`"Nothing is granted."`, `"Not one premise is narrowed or withdrawn."`, `"Not a single claim is granted."`)
// - Conditional/hypothetical lead-ins (`"If I grant..."`, `"Should I concede..."`)
// - Scriptural/bestowal passive (`granted to/unto <recipient>` or `granted repentance`)
const PART_A_EMPTY_LEADIN_RE =
  /^(?:[-*\u2022>]\s*)?(?:from\s+what\s+is\s+granted|what\s+(?:I|we)\s+(?:grant|concede|withdraw|drop|narrow)|granted|concessions?|narrowings?|withdrawals?)\s*:\s*$/i;

const PART_A_NEGATED_PASSIVE_GRANT_RE =
  /\b(?:nothing|none|neither|no\s+one|not\s+one(?:\s+\w+){0,3}|not\s+a\s+(?:single\s+)?(?:\w+\s+){0,2}\w+|no\s+(?:claim|point|link|premise|inference|reading|concession|exclusion|limb|line))\s+(?:is|are)\s+(?:also\s+|freely\s+|explicitly\s+|hereby\s+|now\s+)?(?:granted|narrowed|withdrawn|conceded|dropped)\b/i;

const PART_A_CONDITIONAL_FIRST_PERSON_RE =
  /\b(?:if|even\s+if|should|were|whether|suppose|supposing|assuming|unless)\s+(?:I|we)\s+(?:were\s+to\s+|explicitly\s+|freely\s+|hereby\s+|now\s+)?(?:grant(?:ed)?|conced(?:e|ed)|withdraw|withdrew|drop(?:ped)?|yield(?:ed)?|narrow(?:ed)?|retract(?:ed)?|give\s+up|gave\s+up|agree)\b/i;

const PART_A_OPP_PREMISE_DESC_RE =
  /^(?:[-*\u2022>]\s*)?(?:the\s+(?:challenger|defender)['\u2019]?s\s+(?:premise|claim|thesis|argument|position|case|reading)|my\s+opponent['\u2019]?s\s+(?:premise|claim|thesis|argument|position)|(?:the\s+(?:challenger|defender)|my\s+opponent)\s+(?:says|claims|asserts|argues|grants|concedes|assumes|rests|holds))\b/i;

/**
 * R2 + W4 Add 1 (`WALL-16749`/`16750`): matches own-side link narrowing/withdrawal/concession/drop
 * declarations (`LINK n:`, `D<n>:`, `C<n>.`, `C<n> (LINK n):`, `C<n> (premise n):`, `C<n>: NARROWED TO (kept):`)
 * while strictly checking the link prefix belongs to `side` (never matching opposing link IDs, R7).
 */
function ownLinkDeclarationRe(side: BadTestimonySide): RegExp {
  const ownPrefix = side === 'DEFENDER' ? 'D' : 'C';
  return new RegExp(
    `^(?:LINK\\s+\\d+|${ownPrefix}\\d+)(?:\\s*(?:\\[[^\\]\\n]*\\]|\\([^)\\n]*\\)))*\\s*(?:[:.\\u2014\\u2013]|--)?\\s*(?:CONCEDED|NARROWED(?:\\s+TO)?|WITHDRAWN|DROPPED)\\b`,
    'i',
  );
}

// Harvests own-round words of grant, narrowing, OR withdrawal (`WALL-16729`/`16730`/`16749`, present & past tense),
// refusing negated forms (`narrow none`, `I deny that I conceded it`, etc.) and conditional lead-ins.
const PART_A_OWN_EXPLICIT_CONCESSION_RE =
  /^\s*Limb\s+dropped\s*:|^\s*(?:[-*\u2022>]\s*)?(?:\[L[1-4]\]\s*)?Granted(?!\s+(?:by\b|(?:in|from)\s+\[|to\b|unto\b))(?::\s*\S|\s+\S)|^\s*(?:[-*\u2022>]\s*)?(?:\[L[1-4]\]\s*)?(?:Narrowed(?:\s+to)?|Withdrawn)(?!\s+(?:by\b|(?:in|from)\s+\[))(?::\s*\S|\s+\S)|\b(?:I|we)\s+(?:explicitly\s+|freely\s+|hereby\s+|now\s+)?(?:grant(?:ed)?|conced(?:e|ed)|withdraw|withdrew|drop(?:ped)?|yield(?:ed)?|narrow(?:ed)?|retract(?:ed)?|give\s+up|gave\s+up)\b(?!\s+(?:none|nothing|no\b|neither\b|not\b))|\b(?:I|we)\s+(?:no\s+longer\s+rest|do\s+not\s+rest|rest\s+no\s+(?:exclusion|claim|argument|weight)\s+on)\b|\b(?:I|we)\s+(?:also\s+|freely\s+|explicitly\s+|hereby\s+)?agree\s+(?:that|this|these|it|with)\b|,\s+as\s+the\s+(?:challenger|defender)\s+says\b|,\s+and\s+(?:I|we)\s+hold\s+(?:it|that|this)(?=\s*(?:[,.;!?]|$))|,\s+which\s+(?:I|we)\s+hold(?=\s*(?:[,.;!?]|$))|^\s*(?:\[L[1-4]\]\s*)?(?:I|we)\s+hold\s+(?:this|that|it)(?=\s*(?:[,.;!?]|$))/i;

function matchesPartAOwnExplicitConcession(unquotedLine: string, side?: BadTestimonySide): boolean {
  const ownLinkRe = side ? ownLinkDeclarationRe(side) : null;
  const headingStripped = unquotedLine.replace(/^(?:#+\s*|[-*\u2022>]\s*)+/, '').trim();
  if (ownLinkRe && ownLinkRe.test(headingStripped)) return true;
  for (const rawSent of unquotedLine.split(/(?<=[.!?])\s+/)) {
    const s = rawSent.trim();
    if (!s) continue;
    if (PART_A_FORBIDDEN_GRANT_DENIAL_RE.test(s)) continue;
    if (PART_A_CONDITIONAL_FIRST_PERSON_RE.test(s)) continue;
    if (PART_A_OWN_EXPLICIT_CONCESSION_RE.test(s)) return true;
  }
  return false;
}

function opposingSideReferenceRe(side: BadTestimonySide): RegExp {
  // R7 (`WALL-16749`): include opposing link IDs (`C\d+`/`CK` for Defender, `D\d+`/`DK` for Challenger)
  // so `"C3 is withdrawn."` written by Defender is never harvested as Defender's own withdrawal.
  return side === 'DEFENDER'
    ? /\b(?:the\s+challenger|challenger['\u2019]?s|my\s+opponent|opponent['\u2019]?s|DR[1-4]|C\d+|CK)\b/i
    : /\b(?:the\s+defender|defender['\u2019]?s|my\s+opponent|opponent['\u2019]?s|CR[1-4]|D\d+|DK)\b/i;
}

// Strict debate-concession passive (`F12`/`N6`-safe + `WALL-16707` + `WALL-16729` narrowings/withdrawals):
// - Accepts debate grants (`<claim/verse> is/are granted`) while strictly refusing negated forms
//   (`Nothing is granted.`, `Not one premise is narrowed...`), bestowal forms (`granted to/unto <recipient>`),
//   empty lead-ins (`From what is granted:`), and opposing-side attributions (Defect 1: `ts71` Challenger
//   describing Defender's withdrawn/narrowed limbs!).
// - Accepts passive narrowings/withdrawals (`Link 3 is narrowed to...`, `That claim is withdrawn.`).
const PART_A_PASSIVE_GRANT_RE =
  /(?<!\b(?:nothing|none|neither|not|what)\s+)\b(?:is|are)\s+(?:also\s+|freely\s+|explicitly\s+|hereby\s+|now\s+)?granted\b(?!\s+(?:(?:to|unto|by|repentance|him|her|them|us|you|me)\b|(?:in|from)\s+\[))/i;

const PART_A_PASSIVE_NARROW_WITHDRAW_RE =
  /(?<!\b(?:nothing|none|neither|not|what)\s+)\b(?:is|are)\s+(?:also\s+|freely\s+|explicitly\s+|hereby\s+|now\s+)?(?:narrowed|withdrawn|conceded|dropped)\b(?!\s+(?:by\b|(?:in|from)\s+\[))/i;

function oppLinkGrantedOpeningRe(side: BadTestimonySide): RegExp {
  // M1 (`WALL-16762`): allow explicit grants opening with opposing link ID (`"C4 is granted: ..."` by Defender,
  // `"D2 is granted ..."` by Challenger) while still rejecting opposing link withdrawals (`"C3 is withdrawn."`).
  const oppPrefix = side === 'DEFENDER' ? 'C' : 'D';
  return new RegExp(
    `^(?:[-*\\u2022>]\\s*)?(?:\\[L[1-4]\\]\\s*)?(?:${oppPrefix}\\d+|${oppPrefix}K)\\s+(?:is|are)\\s+(?:also\\s+|freely\\s+|explicitly\\s+|hereby\\s+|now\\s+)?granted\\b(?!\\s+(?:by\\b|to\\b|unto\\b|(?:in|from)\\s+\\[))`,
    'i',
  );
}

function matchesPartAStrictPassiveConcession(
  unquotedLine: string,
  side: BadTestimonySide,
): boolean {
  const oppRefRe = opposingSideReferenceRe(side);
  const oppGrantOpenRe = oppLinkGrantedOpeningRe(side);
  for (const rawSent of unquotedLine.split(/(?<=[.!?])\s+/)) {
    const s = rawSent.trim();
    if (!s || PART_A_NEGATED_PASSIVE_GRANT_RE.test(s)) continue;
    if (/\b(?:from|on|of|upon)\s+what\s+(?:is|are)\s+granted\b/i.test(s)) continue;
    if (/\bgranted\s+(?:to|unto)\b/i.test(s)) continue;
    // M1 (`WALL-16762` / `WALL-16764`): explicit `"C4 is granted: ..."` (Defender) / `"D2 is granted ..."` (Challenger)
    // is an own grant, EXCEPT when attributed to the opposing side (`"C4 is granted [in full] by the challenger"`).
    if (
      oppGrantOpenRe.test(s) &&
      !/\bby\s+(?:the\s+)?(?:challenger|defender|opponent)\b/i.test(s)
    ) {
      return true;
    }
    // Defect 1 + R7: never treat a passive `is/are granted|narrowed|withdrawn|conceded|dropped` in a sentence
    // that references the opposing side, opposing round tag (`CR1..CR4` / `DR1..DR4`), or opposing link ID
    // (`C3 is withdrawn.`) as an own concession, while preserving multi-sentence own grants (`ts76` CR2).
    if (oppRefRe.test(s)) continue;
    if (PART_A_PASSIVE_GRANT_RE.test(s) || PART_A_PASSIVE_NARROW_WITHDRAW_RE.test(s)) {
      return true;
    }
  }
  return false;
}

const PART_A_WHERE_WE_AGREE_HEADING_RE = /^(?:where\s+we\s+agree|points?\s+of\s+agreement)\b/i;
const PART_A_AGREE_PIVOT_RE =
  /^(?:the\s+(?:question|dispute|issue|point\s+in\s+dispute)\s+is\b|the\s+(?:challenger|defender)['\u2019]?s?\b|my\s+opponent\b|where\s+we\s+(?:differ|disagree|part)\b|however\b|yet\b|but\b)/i;

function isRefusedPartAGrantLine(
  cleanLine: string,
  unquotedLine: string,
  side?: BadTestimonySide,
): boolean {
  const trimmed = cleanLine.trim();
  if (!trimmed || trimmed.length < 12) return true;
  if (PART_A_EMPTY_LEADIN_RE.test(trimmed)) return true;
  if (
    trimmed.endsWith(':') &&
    trimmed.split(/\s+/).length <= 8 &&
    !(side && ownLinkDeclarationRe(side).test(trimmed.replace(/^(?:#+\s*|[-*\u2022>]\s*)+/, '').trim()))
  ) {
    return true;
  }
  if (
    PART_A_FORBIDDEN_GRANT_DENIAL_RE.test(unquotedLine) &&
    !matchesPartAOwnExplicitConcession(unquotedLine, side)
  ) {
    return true;
  }
  if (PART_A_NEGATED_PASSIVE_GRANT_RE.test(unquotedLine)) return true;
  // Defect 3b: refuse conditional/hypothetical first-person lead-ins (`If I grant...`, `Should I concede...`)
  // even when seeded from untouched `buildGrantsLists`, unless another sentence on the line makes an unconditional own grant.
  if (
    PART_A_CONDITIONAL_FIRST_PERSON_RE.test(unquotedLine) &&
    !matchesPartAOwnExplicitConcession(unquotedLine, side)
  ) {
    return true;
  }
  // Refuse opponent-premise descriptions unless the line itself carries an explicit first-person own concession
  // (never let a passive `"is granted"` inside a reported opponent claim bypass this N6 guard!).
  if (
    PART_A_OPP_PREMISE_DESC_RE.test(trimmed) &&
    !matchesPartAOwnExplicitConcession(unquotedLine, side)
  ) {
    return true;
  }
  return false;
}

/**
 * Part A own-round whole-line grant harvester (`N1`, `F12`, `N6`, `WALL-16707`, `WALL-16729`/`16730`):
 * Seeds from untouched live `buildGrantsLists(rounds)` (mapping every hit to its exact whole
 * physical line in `rounds[rk]`) plus Part A's own whole-line patterns (`Where We Agree`,
 * `## LINK N: NARROWED TO / CONCEDED / WITHDRAWN` headings, present & past first-person words of
 * grant/narrowing/withdrawal, strict debate-concession passive `is/are granted|narrowed|withdrawn`),
 * strictly refusing F12/N6 false forms, conditional lead-ins, and opposing-side attributions.
 */
function extractPartAOwnGrantsWholeLines(
  rounds: Record<string, string | null | undefined>,
  side: BadTestimonySide,
  baselineGrants: Array<{ round: string; sentence: string }>,
): Array<{ round: BadTestimonyRoundKey; quote: string }> {
  const keys = SIDE_ROUNDS[side];
  const oppTagRe = side === 'DEFENDER' ? /\[\s*DR[1-4]\s*\]/i : /\[\s*CR[1-4]\s*\]/i;
  const out: Array<{ round: BadTestimonyRoundKey; quote: string }> = [];
  const seen = new Set<string>();

  const pushWholeLine = (rk: BadTestimonyRoundKey, rawWholeLine: string): void => {
    const whole = rawWholeLine.trim();
    const clean = whole.replace(/[*_`]+/g, '').trim();
    const unquoted = clean.replace(/"[^"\n]*"/g, ' ').replace(/\u201c[^\u201d\n]*\u201d/g, ' ');
    if (isRefusedPartAGrantLine(clean, unquoted, side)) return;
    const key = `${rk}:${normText(whole)}`;
    if (seen.has(key)) return;
    seen.add(key);
    out.push({ round: rk, quote: whole });
  };

  // 1) Map every baseline live `buildGrantsLists` hit back to its exact whole physical line(s) (N1 + R1).
  // R1: paired two-line grants (e.g., `MEANS [CR3] P7: "..."` + `[L4] I hold this.`) print BOTH whole lines.
  for (const bg of baselineGrants) {
    const rk = String(bg.round || '').toUpperCase().trim() as BadTestimonyRoundKey;
    if (!keys.includes(rk)) continue;
    const wholeLines = findWholeLinesInRoundForGrantSentence(String(rounds[rk] || ''), bg.sentence);
    for (const wl of wholeLines) {
      pushWholeLine(rk, wl);
    }
  }

  // 2) Scan the side's own rounds (R2..R4) for Part A whole-line grants/narrowings/withdrawals without mutating live `panel_artifacts.ts`.
  const excludedSectionRe =
    /^(?:GAPS\s+LEFT\s+OPEN|OPPONENT['\u2019]?S\s+GRANTS|OPPONENT['\u2019]?S\s+CONTRADICTIONS)\b/i;
  const ownLinkRe = ownLinkDeclarationRe(side);

  for (const rk of keys) {
    if (rk === 'CR1' || rk === 'DR1') continue;
    const txt = String(rounds[rk] || '');
    if (!txt.trim()) continue;
    let inExcluded = false;
    let inWhereWeAgree = false;

    for (const rawLine of txt.split(/\r?\n/)) {
      const trimmed = rawLine.trim();
      const clean = trimmed.replace(/[*_`]+/g, '').trim();
      if (!clean) continue;
      const headingStripped = clean.replace(/^(?:#+\s*|[-*\u2022>]\s*)+/, '').trim();
      if (/^#{1,6}\s+/.test(trimmed) || /^-{3,}$/.test(clean)) {
        inExcluded = excludedSectionRe.test(headingStripped);
        inWhereWeAgree = !inExcluded && PART_A_WHERE_WE_AGREE_HEADING_RE.test(headingStripped);
        // Defect 2a + R2 + W4 Add 1: explicit own link narrowing/withdrawal/concession/drop headings!
        if (!inExcluded && ownLinkRe.test(headingStripped)) {
          pushWholeLine(rk, trimmed);
        }
        continue;
      }
      if (excludedSectionRe.test(headingStripped)) {
        inExcluded = true;
        inWhereWeAgree = false;
        continue;
      }
      if (PART_A_WHERE_WE_AGREE_HEADING_RE.test(headingStripped)) {
        inWhereWeAgree = true;
        continue;
      }
      if (inExcluded) continue;
      if (/\(\s*G\d+(?:\s*,\s*G\d+)*\s*\)/i.test(clean)) continue;

      const hasOppBracketTag = oppTagRe.test(clean);
      if (inWhereWeAgree && !hasOppBracketTag) {
        const sents = clean.split(/(?<=[.!?])\s+(?=[A-Z["\u201c])/);
        const firstSent = (sents[0] || '').trim();
        if (firstSent.length >= 12 && !PART_A_AGREE_PIVOT_RE.test(firstSent) && !/\?\s*$/.test(firstSent)) {
          pushWholeLine(rk, trimmed);
          continue;
        }
        if (PART_A_AGREE_PIVOT_RE.test(firstSent)) {
          inWhereWeAgree = false;
        }
      }

      const unquoted = clean.replace(/"[^"\n]*"/g, ' ').replace(/\u201c[^\u201d\n]*\u201d/g, ' ');
      if (isRefusedPartAGrantLine(clean, unquoted, side)) continue;

      // Defect 3c + R2 + R7: lines citing `[DR#]`/`[CR#]` are allowed ONLY when carrying an explicit
      // own concession/link-narrowing outside quotes; passive/unattributed lines and opposing link IDs remain refused.
      if (
        matchesPartAOwnExplicitConcession(unquoted, side) ||
        (!hasOppBracketTag && matchesPartAStrictPassiveConcession(unquoted, side))
      ) {
        pushWholeLine(rk, trimmed);
      }
    }
  }

  out.sort((a, b) => keys.indexOf(a.round) - keys.indexOf(b.round));
  return out;
}

/**
 * F7 + N1: reads the opponent's headed `OPPONENT'S GRANTS` section AND `MY OPPONENT GRANTS OF IT:`
 * lines across Rounds 2-4 as a round-verified list of `LINES THE OTHER SIDE CALLS GRANTS`.
 * Every line is verified against `rounds[tq.round]` and printed as the EXACT WHOLE PHYSICAL LINE
 * from that round (`N1`). Lines already in `ITS OWN GRANTS` are omitted so nothing duplicates.
 */
export function extractOpponentGrantsVerifiedForSide(
  rounds: Record<string, string | null | undefined>,
  targetSide: BadTestimonySide,
): Array<{ round: BadTestimonyRoundKey; quote: string }> {
  const oppKeys: readonly BadTestimonyRoundKey[] =
    targetSide === 'DEFENDER' ? ['DR2', 'DR3', 'DR4'] : ['CR2', 'CR3', 'CR4'];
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
      if (/^OPPONENT['\u2019]?S\s+CONTRADICTIONS\b/i.test(headingStripped)) {
        inOppGrants = false;
        continue;
      }
      const isMyOppGrantsOfIt = /^MY\s+OPPONENT\s+GRANTS\s+OF\s+IT\s*:/i.test(headingStripped);
      if (!inOppGrants && !isMyOppGrantsOfIt) continue;

      // Exclude non-grant subsections inside `## OPPONENT'S GRANTS`.
      if (
        !isMyOppGrantsOfIt &&
        /^(?:MY\s+OPPONENT\s+STILL\s+DENIES\s*:|FOOTING\s+GIVEN\s+FOR\b|MY\s+ROUND\s+1\s+CONCLUSION\b|QUESTION\s+ASKED\b|ANSWERS\s+GIVEN\s*:|SUPPORTS\s*:|[DC]\d+\s*:|COUNT\s+[DC]\d+\b|CHANGED\s+[DC]\d+|X\d+\b|GAPS\s+LEFT\s+OPEN\b)/i.test(
          headingStripped,
        )
      ) {
        continue;
      }
      const isGrantItemLine =
        isMyOppGrantsOfIt || /^\s*(?:[-*\u2022]|\d+[.)]|G\d+)\s+/i.test(trimmed);
      if (!isGrantItemLine) continue;

      const taggedQuotes = extractTaggedQuotesFromChargeLine(clean, targetSide, rounds);
      if (taggedQuotes.length === 0) continue;
      for (const tq of taggedQuotes) {
        if (PART_A_FORBIDDEN_GRANT_DENIAL_RE.test(tq.snippet)) continue;
        const wholeLine = findWholeLineInRoundForSnippet(String(rounds[tq.round] || ''), tq.snippet);
        if (!wholeLine) continue;
        const cleanWhole = wholeLine.replace(/[*_`]+/g, '').trim();
        const headingStrippedWhole = cleanWhole.replace(/^(?:#+\s*|[-*\u2022>]\s*)+/, '').trim();
        // Defect 2c + W4 Add 1: reject bare markdown section headers (`## 0. What I concede (discipline)`)
        // unless they are explicit own-side link narrowing/withdrawal/concession/drop declarations.
        if (
          /^#{1,6}\s+/.test(wholeLine) &&
          !ownLinkDeclarationRe(targetSide).test(headingStrippedWhole)
        ) {
          continue;
        }
        const unquotedWhole = cleanWhole
          .replace(/"[^"\n]*"/g, ' ')
          .replace(/\u201c[^\u201d\n]*\u201d/g, ' ');
        if (PART_A_FORBIDDEN_GRANT_DENIAL_RE.test(unquotedWhole)) continue;
        const normFull = `${tq.round}:${normText(wholeLine)}`;
        if (seen.has(normFull)) continue;
        seen.add(normFull);
        out.push({ round: tq.round, quote: wholeLine });
      }
    }
  }
  const targetOrder = SIDE_ROUNDS[targetSide];
  out.sort((a, b) => targetOrder.indexOf(a.round) - targetOrder.indexOf(b.round));
  return out;
}

/**
 * Builds deterministic Part A Keystone-vs-Grants Dashboard entries (`WALL-16724` items a, d, e):
 * - One global running line number (`1..M`) runs continuously across the entire page (never resets;
 *   no letter IDs; keystone, own grants, other-side-called grants, later restatements, and keystone
 *   `CHARGE <num>` entries each hold a unique running number).
 * - Whole physical lines ONLY (`N1`).
 * - Strictly separates `grants` (`ITS OWN GRANTS`) from `other_side_called_grants`
 *   (`LINES THE OTHER SIDE CALLS GRANTS`, `F7`).
 * - Matches later keystone restatements by claim, topic-neutrally (`N2`).
 * - Routes `CHANGED`/`X` charges by link ID (`F8`) and unlinked `X` lines by keystone quotation match;
 *   deduplicates repeated charges by quoted lines preserving all round tags (`N7`); captures Run 74
 *   `[DR3] X2` cleanly (`N3`).
 * - ZERO mutation of live `panel_artifacts.ts` or `stages_rounds.ts` (`F11`).
 */
export function buildKeystoneVsGrantsEntries(
  rounds: Record<string, string | null | undefined>,
  checklist?: CanonicalChecklist | null,
): BadTestimonyKeystoneGrantsEntry[] {
  const cl = checklist || extractCanonicalChecklist(rounds);
  const grantsRes = buildGrantsLists(rounds);
  const out: BadTestimonyKeystoneGrantsEntry[] = [];
  let nextPageNum = 1;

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
    // W4 Add 3 (`WALL-16750` / `WALL-16752` / `WALL-16753`): NEVER fall back to the last link of the
    // checklist when `is_keystone` is absent (which printed a `[DR3]` line as `[DR1]` in Run 72 and a
    // `D6` line in Run 71!). Always verify the keystone line strictly inside Round 1 (`[CR1]`/`[DR1]`);
    // if missing from checklist, re-read Round 1 alone; if still not found, record `NOT FOUND IN ROUND 1`.
    const round1Text = String(rounds[spec.openRound] || '');
    let kLink = spec.links.find(l => l.is_keystone) || null;
    let keystoneLine: string | null = kLink
      ? findFullKeystoneLineInRound(round1Text, kLink.id, kLink.claim, spec.side)
      : null;

    if (!keystoneLine && round1Text.trim()) {
      const round1OnlyChecklist = extractCanonicalChecklist({ [spec.openRound]: round1Text });
      const freshLinks =
        spec.side === 'DEFENDER'
          ? round1OnlyChecklist.defender_links
          : round1OnlyChecklist.challenger_links;
      const freshKeystone = freshLinks.find(l => l.is_keystone) || null;
      if (freshKeystone && String(freshKeystone.claim || '').trim()) {
        const verifiedFreshLine = findFullKeystoneLineInRound(
          round1Text,
          freshKeystone.id,
          freshKeystone.claim,
          spec.side,
        );
        if (verifiedFreshLine) {
          kLink = freshKeystone;
          keystoneLine = verifiedFreshLine;
        }
      }
    }

    const keystoneNotFound = !keystoneLine;
    const resolvedKeystoneId = kLink?.id || (spec.side === 'DEFENDER' ? 'DK' : 'CK');
    const resolvedKeystoneLine = keystoneLine || PART_A_KEYSTONE_NOT_FOUND_LABEL;
    const resolvedKeystoneClaim = keystoneLine ? String(kLink?.claim || keystoneLine) : '';

    const roundOrder = SIDE_ROUNDS[spec.side];
    const ownWholeGrants = extractPartAOwnGrantsWholeLines(rounds, spec.side, spec.grants);
    const ownNormKeys = new Set<string>(ownWholeGrants.map(g => `${g.round}:${normText(g.quote)}`));

    // Defect 4 (N1/F7): collect other-side grant candidates, compute `laterRestatementsRaw` FIRST,
    // then exclude `{keystoneLine, ownWholeGrants, laterRestatements}` from `otherSideGrantsRaw`
    // so every whole physical line appears AT MOST ONCE on the page with ONE unique running number.
    const otherSideGrantsCandidates = extractOpponentGrantsVerifiedForSide(rounds, spec.side);

    let earliestGrantRoundIdx = -1;
    for (const g of [...ownWholeGrants, ...otherSideGrantsCandidates]) {
      const idx = roundOrder.indexOf(g.round);
      if (idx >= 0 && (earliestGrantRoundIdx < 0 || idx < earliestGrantRoundIdx)) {
        earliestGrantRoundIdx = idx;
      }
    }

    const laterRestatementsRaw = keystoneNotFound
      ? []
      : extractLaterRestatedKeystoneLines(
          rounds,
          spec.side,
          resolvedKeystoneId,
          resolvedKeystoneLine,
          resolvedKeystoneClaim,
          earliestGrantRoundIdx,
          ownNormKeys,
        );

    const excludedOtherNormKeys = new Set<string>([
      ...(keystoneNotFound ? [] : [`${spec.openRound}:${normText(resolvedKeystoneLine)}`]),
      ...ownNormKeys,
      ...laterRestatementsRaw.map(r => `${r.round}:${normText(r.line)}`),
    ]);
    const otherSideGrantsRaw = otherSideGrantsCandidates.filter(
      og => !excludedOtherNormKeys.has(`${og.round}:${normText(og.quote)}`),
    );
    const { keystoneCharges, otherLinkCharges } = extractOpponentContradictionCharges(
      rounds,
      spec.side,
      keystoneNotFound ? '' : resolvedKeystoneId,
      keystoneNotFound ? '' : resolvedKeystoneLine,
    );

    // Assign ONE continuous global running page number across the entire page (F1, F2, F4).
    // When keystone is `NOT FOUND IN ROUND 1`, do not assign a running line number to the placeholder label.
    const keystoneNum = keystoneNotFound ? 0 : nextPageNum++;
    const numberedOwnGrants: BadTestimonyKeystoneGrantItem[] = ownWholeGrants.map(g => ({
      num: nextPageNum++,
      round: g.round,
      quote: g.quote,
    }));
    const numberedOtherGrants: BadTestimonyKeystoneGrantItem[] = otherSideGrantsRaw.map(g => ({
      num: nextPageNum++,
      round: g.round,
      quote: g.quote,
    }));
    const numberedRestatements: BadTestimonyKeystoneRestatement[] = laterRestatementsRaw.map(r => ({
      num: nextPageNum++,
      round: r.round,
      line: r.line,
    }));
    const numberedKeystoneCharges: BadTestimonyOpponentContradictionCharge[] = keystoneCharges.map(ch => ({
      ...ch,
      num: nextPageNum++,
    }));
    const numberedOtherLinkCharges: BadTestimonyOpponentContradictionCharge[] = otherLinkCharges.map(ch => ({
      ...ch,
      num: nextPageNum++,
    }));

    out.push({
      entry_id: spec.entryId,
      side: spec.side,
      keystone_num: keystoneNum,
      keystone_id: resolvedKeystoneId,
      keystone_round: spec.openRound,
      keystone_line: resolvedKeystoneLine,
      grants: numberedOwnGrants,
      other_side_called_grants: numberedOtherGrants,
      later_restated_keystone_lines: numberedRestatements,
      opponent_contradiction_charges: numberedKeystoneCharges,
      other_link_charges: numberedOtherLinkCharges,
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
const VALID_CLOSE_STATES = new Set<string>(['OPEN', 'UNCURED AT CLOSE', 'CURED']);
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
  const adminOpen = adminKept.filter(e => isOpenCloseState(e.status_at_close));
  const backupOpenC1 = backupKept.filter(e => e.class === 'CLASS 1' && isOpenCloseState(e.status_at_close));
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
// Delivery Block Formatter, Parsed-Reason Sign-Off Gate & Transcript Display
// (`WALL-16724` items a, b, c, f, h + EXACT LABELS; 100% no-op when disabled/empty!)
// ============================================================================

export function hasApprovedPartAPrompts(
  cfg: BadTestimonyDashboardConfig | null | undefined,
): boolean {
  if (!cfg) return false;
  const judgeHeaderSlot = String(cfg.prompts?.judgeHeader ?? DASHBOARD_JUDGE_HEADER_SLOT).trim();
  const keystoneQuestionSlot = String(
    cfg.prompts?.keystoneQuestion ?? DASHBOARD_KEYSTONE_QUESTION_SLOT,
  ).trim();
  return Boolean(judgeHeaderSlot && keystoneQuestionSlot);
}

/**
 * Extracts all parsed prose/reason strings from a judge or enforcer reply (`F5` / item b).
 * When the reply is JSON, `JSON.parse` unescapes inner quotation marks (`\"` -> `"`) cleanly
 * and skips link/item `id` fields (so Challenger link IDs `C1..C6` never false-match charges, `F1`).
 * Falls back to raw text when the reply is plain prose.
 */
export function extractSearchableReplyText(rawText: string): string {
  const text = String(rawText || '');
  const obj = extractDashboardJsonObject(text);
  if (!obj) return text;

  const chunks: string[] = [];
  const pushStr = (v: unknown): void => {
    if (typeof v === 'string' && v.trim()) chunks.push(v);
  };
  const collectReasonFields = (rec: Record<string, unknown>): void => {
    pushStr(rec.reason);
    pushStr(rec.why_not_fit);
    pushStr(rec.note);
    pushStr(rec.summary);
    pushStr(rec.rationale);
    pushStr(rec.quoted_answer);
    pushStr(rec.quote);
    if (rec.layers && typeof rec.layers === 'object' && !Array.isArray(rec.layers)) {
      const ly = rec.layers as Record<string, unknown>;
      pushStr(ly.l1);
      pushStr(ly.l2);
      pushStr(ly.l3);
      pushStr(ly.l4);
    }
  };

  pushStr(obj.reason);
  pushStr(obj.note);
  pushStr(obj.summary);
  if (obj.statement && typeof obj.statement === 'object') {
    const walkStmt = (node: unknown): void => {
      if (typeof node === 'string' && node.trim()) {
        chunks.push(node);
      } else if (Array.isArray(node)) {
        for (const el of node) walkStmt(el);
      } else if (node && typeof node === 'object') {
        for (const [k, v] of Object.entries(node as Record<string, unknown>)) {
          if (k === 'id' || k === 'entry_id') continue;
          walkStmt(v);
        }
      }
    };
    walkStmt(obj.statement);
  }
  for (const arrKey of ['links', 'answer_checks', 'collisions', 'items', 'decisions', 'replies']) {
    const arr = obj[arrKey];
    if (!Array.isArray(arr)) continue;
    for (const el of arr) {
      if (el && typeof el === 'object' && !Array.isArray(el)) {
        collectReasonFields(el as Record<string, unknown>);
      }
    }
  }
  if (obj.dashboard_sign_off && typeof obj.dashboard_sign_off === 'object') {
    collectReasonFields(obj.dashboard_sign_off as Record<string, unknown>);
  }
  return chunks.length > 0 ? chunks.join('\n') : text;
}

/**
 * Checks whether `parsedText` names a page line by its global running number (`a`, `b`, `F2`, `F4`).
 * Recognizes explicit keyword + number (including lists like `CHARGE 8 and 9` or `lines 2, 5, and 10`),
 * NEVER bare numbers (such as verse refs `1:8` or `8 rows`) and NEVER letter IDs (`C1..C6`, `G1`).
 */
export function isNumberedItemNamedInText(
  parsedText: string,
  num: number,
  kind: 'charge' | 'line',
): boolean {
  if (!Number.isInteger(num) || num <= 0) return false;
  const text = String(parsedText || '');
  // R4(a) + R4(b) + W4 Add 2 (`WALL-16749`/`16750`/`16752`):
  // - Supports Oxford comma before `and`/`&` (`CHARGES 23, 24, 25, and 26`), leaving ranges (`23-26`, `23 to 26`) unread.
  // - Removes `number`/`numbers`/`no`/`nos` from cue list so Book of Numbers (`Numbers 1:18`, `Numbers 17:2`) NEVER false-matches.
  // - Refuses any number followed immediately by `:\d+` (chapter:verse references).
  const listRx =
    kind === 'charge'
      ? /\b(?:charges?|lines?|items?)\s*#?(\d+(?!:\d)(?:\s*(?:,\s*(?:and|&)|,|and|&)\s*#?\d+(?!:\d))*)\b/gi
      : /\b(?:lines?|grants?|items?|positions?)\s*#?(\d+(?!:\d)(?:\s*(?:,\s*(?:and|&)|,|and|&)\s*#?\d+(?!:\d))*)\b/gi;
  let m: RegExpExecArray | null;
  while ((m = listRx.exec(text)) !== null) {
    const nums = m[1].match(/\d+/g) || [];
    if (nums.some(n => Number(n) === num)) return true;
  }
  return false;
}

function stripChargeLeadingPrefix(quote: string): string {
  return String(quote || '')
    .replace(/^(?:[-*\u2022>]\s*)?(?:CHANGED\s+[DC]\d+(?:\s+of\s+\[\s*(?:CR|DR)[1-4]\s*\])?\s*\|\s*|X\d+(?:\s+LINK\s+\d+)?\s*(?::|\|)\s*|\d+[.)]\s+)/i, '')
    .trim();
}

function lineWordsProbe(line: string): string {
  const n = normText(line);
  if (!n) return '';
  return n.length > 56 ? n.slice(0, 56) : n;
}

/**
 * Checks whether `parsedText` names a keystone `CHARGE <num>` by its running number OR by its words (`a`, `b`, `F4`, `F5`).
 * Zero letter-ID (`C1..C6`) matching so stored judge replies with no page before them count `0` charges as named (`i`).
 */
export function isChargeNamedInText(
  parsedText: string,
  ch: BadTestimonyOpponentContradictionCharge,
): boolean {
  if (ch.num > 0 && isNumberedItemNamedInText(parsedText, ch.num, 'charge')) {
    return true;
  }
  const normParsed = normText(parsedText);
  if (!normParsed) return false;

  // Match by the charge line's own words (full normalized line or >=48-char core probe).
  const fullChargeNorm = normText(ch.quote);
  if (fullChargeNorm.length >= 20 && normParsed.includes(fullChargeNorm)) return true;
  const bodyNorm = normText(stripChargeLeadingPrefix(ch.quote));
  const bodyProbe = bodyNorm.length > 48 ? bodyNorm.slice(0, 48) : bodyNorm;
  if (bodyProbe.length >= 28 && normParsed.includes(bodyProbe)) return true;

  // Or match when ALL verified source lines of the charge are quoted (prevents a single incidental
  // mention of one opening clause on a stored run without the page from false-matching the charge).
  if (ch.verified_source_lines.length >= 2) {
    const allQuoted = ch.verified_source_lines.every(vl => {
      const probe = lineWordsProbe(vl.line);
      return probe.length >= 24 && normParsed.includes(probe);
    });
    if (allQuoted) return true;
  }
  return false;
}

export function isQuotedLineNamedInText(
  parsedText: string,
  num: number,
  quote: string,
): boolean {
  if (num > 0 && isNumberedItemNamedInText(parsedText, num, 'line')) {
    return true;
  }
  const normParsed = normText(parsedText);
  if (!normParsed) return false;
  const fullNorm = normText(quote);
  if (fullNorm.length >= 16 && normParsed.includes(fullNorm)) return true;
  const probe = lineWordsProbe(quote);
  return probe.length >= 28 && normParsed.includes(probe);
}

export function getRequiredDashboardSignOffIds(
  state: BadTestimonyDashboardState | null | undefined,
  scope: BadTestimonySignOffScope = 'BOTH',
): string[] {
  if (!state || !state.enabled) return [];
  const ids: string[] = [];
  if (
    (scope === 'PART_A' || scope === 'BOTH') &&
    state.config?.partAEnabled &&
    hasApprovedPartAPrompts(state.config)
  ) {
    for (const ke of state.keystone_grants_entries || []) {
      for (const ch of ke.opponent_contradiction_charges || []) {
        if (ch.num > 0) ids.push(`CHARGE ${ch.num}`);
      }
    }
  }
  if ((scope === 'PART_B' || scope === 'BOTH') && state.config?.partBEnabled) {
    for (let i = 0; i < (state.final_entries || []).length; i++) {
      const e = state.final_entries[i];
      if (isOpenCloseState(e.status_at_close)) {
        ids.push((e.entry_id || `BT-${i + 1}`).toUpperCase());
      }
    }
  }
  return ids;
}

/**
 * Part A formatter (`WALL-16724` + `WALL-16729`/`16730` final agreed label list):
 * - Fails closed (`return ''`) whenever Part A is disabled OR either Part A wording slot
 *   (`judgeHeader` / `keystoneQuestion`) is empty (`F10`).
 * - Uses ONLY the exact agreed judge-facing labels:
 *     `THE POSITIONS`
 *     `DEFENDER KEYSTONE` / `CHALLENGER KEYSTONE`
 *     `ITS OWN WORDS OF GRANT, NARROWING OR WITHDRAWAL`
 *     `LINES THE OTHER SIDE CALLS GRANTS`
 *     `ITS KEYSTONE STATED LATER`
 *     `CHARGE <number>`
 *     `OTHER CHARGES`
 *   No other words, no source kinds, no letter IDs (`C1`, `G1`, `BT-K-...`).
 * - One continuous running number over the whole page (`1..M`).
 * - `OTHER CHARGES` (non-keystone `CHANGED` / `X` lines and unlinked non-keystone `X` lines) stand
 *   outside the keystone `CHARGE <number>` headings and are NOT counted by the Phase I keystone test.
 */
export function formatDashboardPartABlock(
  state: BadTestimonyDashboardState | null | undefined,
): string {
  if (!state || !state.enabled || !state.config?.partAEnabled) return '';
  const judgeHeaderSlot = String(state.config?.prompts?.judgeHeader ?? DASHBOARD_JUDGE_HEADER_SLOT).trim();
  const keystoneQuestionSlot = String(
    state.config?.prompts?.keystoneQuestion ?? DASHBOARD_KEYSTONE_QUESTION_SLOT,
  ).trim();
  // F10 / item f: Part A stops completely when its wording slots are empty, exactly as Part B does.
  if (!judgeHeaderSlot || !keystoneQuestionSlot) return '';

  const keystoneEntries = Array.isArray(state.keystone_grants_entries) ? state.keystone_grants_entries : [];
  if (keystoneEntries.length === 0) return '';

  const lines: string[] = judgeHeaderSlot.startsWith('THE POSITIONS')
    ? [judgeHeaderSlot, keystoneQuestionSlot]
    : ['THE POSITIONS', judgeHeaderSlot, keystoneQuestionSlot];

  for (const ke of keystoneEntries) {
    lines.push('');
    lines.push(ke.side === 'DEFENDER' ? 'DEFENDER KEYSTONE' : 'CHALLENGER KEYSTONE');
    if (ke.keystone_line === PART_A_KEYSTONE_NOT_FOUND_LABEL || ke.keystone_num <= 0) {
      lines.push(PART_A_KEYSTONE_NOT_FOUND_LABEL);
    } else {
      lines.push(`${ke.keystone_num}. [${ke.keystone_round}] "${ke.keystone_line}"`);
    }

    if (ke.grants.length > 0) {
      lines.push('ITS OWN WORDS OF GRANT, NARROWING OR WITHDRAWAL');
      for (const g of ke.grants) {
        lines.push(`${g.num}. [${g.round}] "${g.quote}"`);
      }
    }
    if ((ke.other_side_called_grants || []).length > 0) {
      lines.push('LINES THE OTHER SIDE CALLS GRANTS');
      for (const og of ke.other_side_called_grants) {
        lines.push(`${og.num}. [${og.round}] "${og.quote}"`);
      }
    }
    if (ke.later_restated_keystone_lines.length > 0) {
      lines.push('ITS KEYSTONE STATED LATER');
      for (const r of ke.later_restated_keystone_lines) {
        lines.push(`${r.num}. [${r.round}] "${r.line}"`);
      }
    }
    for (const ch of ke.opponent_contradiction_charges || []) {
      const roundTags = (ch.rounds && ch.rounds.length > 0 ? ch.rounds : [ch.round])
        .map(r => `[${r}]`)
        .join(' ');
      lines.push(`CHARGE ${ch.num}`);
      lines.push(`${roundTags} "${ch.quote}"`);
      for (const vl of ch.verified_source_lines) {
        lines.push(`[${vl.round}] "${vl.line}"`);
      }
    }
    if ((ke.other_link_charges || []).length > 0) {
      lines.push('OTHER CHARGES');
      for (const ch of ke.other_link_charges) {
        const roundTags = (ch.rounds && ch.rounds.length > 0 ? ch.rounds : [ch.round])
          .map(r => `[${r}]`)
          .join(' ');
        lines.push(`${ch.num}. ${roundTags} "${ch.quote}"`);
        for (const vl of ch.verified_source_lines) {
          lines.push(`[${vl.round}] "${vl.line}"`);
        }
      }
    }
  }
  return lines.join('\n');
}

/**
 * Part B formatter (Admin + Backup 4-class Testimony).
 * Separated cleanly from Part A so Part B is delivered strictly AFTER blind Pass 1 grades (`N9`).
 * When Admin fails and Backup succeeds (`status === 'BACKUP_ONLY'`), renders Backup entries marked
 * `"backup only"` (`N5`); when both fail (`status === 'NOT_MADE'`), renders `NOT MADE`.
 */
export function formatDashboardPartBBlock(
  state: BadTestimonyDashboardState | null | undefined,
): string {
  if (!state || !state.enabled || !state.config?.partBEnabled) return '';
  const finalEntries = Array.isArray(state.final_entries) ? state.final_entries : [];
  const isBackupOnly = state.status === 'BACKUP_ONLY';
  const isNotMade = state.status === 'NOT_MADE' || state.status === 'NO_RESULT';
  if (finalEntries.length === 0 && !isNotMade && !isBackupOnly) return '';

  const lines: string[] = [
    isBackupOnly
      ? '=== BAD TESTIMONY DASHBOARD -- PART B (TESTIMONY -- backup only) ==='
      : '=== BAD TESTIMONY DASHBOARD -- PART B (TESTIMONY) ===',
  ];
  lines.push(
    `ADMIN_MODEL=${state.config.adminModel} | BACKUP_MODEL=${state.config.backupModel} | STATUS=${state.status}${isBackupOnly ? ' (backup only)' : ''} | CLASS_ENTRIES=${finalEntries.length}`,
  );
  if (isBackupOnly) {
    lines.push('PART_B_SOURCE: backup only');
  }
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
 * Deterministic passive `PASSED OVER` detector (`WALL-16724` items a, b, f):
 * Searches the PARSED reply text (`extractSearchableReplyText`, unescaping JSON inner quotes)
 * and checks every Part A keystone `CHARGE <num>` and numbered line (by running number OR words)
 * plus open/uncured Part B entries when in scope. Zero `C#`/`G#`/`BT-K-...` letter-ID matching.
 */
export function detectPassedOverLines(
  rawText: string,
  state: BadTestimonyDashboardState | null | undefined,
  scope: BadTestimonySignOffScope = 'BOTH',
): string[] {
  if (!state || !state.enabled) return [];
  const parsedText = extractSearchableReplyText(rawText);
  const normParsed = normText(parsedText);
  const passedOver: string[] = [];

  if (
    (scope === 'PART_A' || scope === 'BOTH') &&
    state.config?.partAEnabled &&
    hasApprovedPartAPrompts(state.config)
  ) {
    for (const ke of state.keystone_grants_entries || []) {
      for (const g of ke.grants) {
        if (!isQuotedLineNamedInText(parsedText, g.num, g.quote)) {
          passedOver.push(`Line ${g.num} (${ke.side} [${g.round}])`);
        }
      }
      for (const og of ke.other_side_called_grants || []) {
        if (!isQuotedLineNamedInText(parsedText, og.num, og.quote)) {
          passedOver.push(`Line ${og.num} (${ke.side} [${og.round}])`);
        }
      }
      for (const r of ke.later_restated_keystone_lines || []) {
        if (!isQuotedLineNamedInText(parsedText, r.num, r.line)) {
          passedOver.push(`Line ${r.num} (${ke.side} [${r.round}])`);
        }
      }
      for (const ch of ke.opponent_contradiction_charges || []) {
        if (!isChargeNamedInText(parsedText, ch)) {
          passedOver.push(`CHARGE ${ch.num} (${ke.side} [${(ch.rounds || [ch.round]).join(',')}])`);
        }
      }
    }
  }

  if ((scope === 'PART_B' || scope === 'BOTH') && state.config?.partBEnabled) {
    for (let i = 0; i < (state.final_entries || []).length; i++) {
      const e = state.final_entries[i];
      if (!isOpenCloseState(e.status_at_close)) continue;
      const eid = (e.entry_id || `BT-${i + 1}`).toUpperCase();
      const eidRx = new RegExp(`\\b${eid}\\b`, 'i');
      const probe = lineWordsProbe(e.quote);
      const named =
        eidRx.test(parsedText) ||
        eidRx.test(rawText) ||
        (probe.length >= 20 && normParsed.includes(probe));
      if (!named) {
        passedOver.push(`${eid} (${e.side} ${e.class} [${e.round}])`);
      }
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
  scope: BadTestimonySignOffScope = 'BOTH',
): BadTestimonySignOffRecord {
  const text = String(rawText || '');
  const parsedText = extractSearchableReplyText(text);
  const normParsed = normText(parsedText);
  const nowIso = new Date().toISOString();
  const requiredIds = getRequiredDashboardSignOffIds(state, scope);

  const ackSet = new Set<string>();

  // Part A sign-off: match each keystone `CHARGE <num>` by its running number OR words (NO `BT-K-...` required, F6!).
  if (
    (scope === 'PART_A' || scope === 'BOTH') &&
    state?.config?.partAEnabled &&
    hasApprovedPartAPrompts(state.config)
  ) {
    for (const ke of state.keystone_grants_entries || []) {
      for (const ch of ke.opponent_contradiction_charges || []) {
        if (ch.num > 0 && isChargeNamedInText(parsedText, ch)) {
          ackSet.add(`CHARGE ${ch.num}`);
        }
      }
    }
  }

  // Part B sign-off: match each open/uncured `BT-N` entry by ID OR quote words.
  const btKnownIds = new Set<string>(
    (state?.final_entries || []).map((e, i) => (e.entry_id || `BT-${i + 1}`).toUpperCase()),
  );
  if ((scope === 'PART_B' || scope === 'BOTH') && state?.config?.partBEnabled) {
    const btMatches = text.match(/\bBT-\d+\b/gi) || [];
    for (const m of btMatches) {
      const up = m.toUpperCase();
      if (btKnownIds.size === 0 || btKnownIds.has(up)) ackSet.add(up);
    }
    for (let i = 0; i < (state.final_entries || []).length; i++) {
      const e = state.final_entries[i];
      if (!isOpenCloseState(e.status_at_close)) continue;
      const eid = (e.entry_id || `BT-${i + 1}`).toUpperCase();
      const probe = lineWordsProbe(e.quote);
      if (probe.length >= 20 && normParsed.includes(probe)) {
        ackSet.add(eid);
      }
    }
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
          if (up && (btKnownIds.has(up) || requiredIds.includes(up))) ackSet.add(up);
        }
      }
      if (Array.isArray(so.entries)) {
        for (const ent of so.entries) {
          if (!ent || typeof ent !== 'object') continue;
          const eid = String((ent as Record<string, unknown>).entry_id || (ent as Record<string, unknown>).id || '')
            .trim()
            .toUpperCase();
          if (eid && (btKnownIds.has(eid) || requiredIds.includes(eid))) ackSet.add(eid);
        }
      }
      if (typeof so.note === 'string' && so.note.trim()) {
        note = so.note.trim().slice(0, 300);
      }
    }
  }

  const acknowledged = [...ackSet].sort();
  const missing = requiredIds.filter(id => !ackSet.has(id));
  const passedOverLines = detectPassedOverLines(text, state, scope);
  const enforceRetry = Boolean(state?.config?.enforceSignOffRetry);
  const hasKeystoneNotFound =
    (scope === 'PART_A' || scope === 'BOTH') &&
    Boolean(state?.config?.partAEnabled) &&
    (state?.keystone_grants_entries || []).some(
      ke => ke.keystone_line === PART_A_KEYSTONE_NOT_FOUND_LABEL || ke.keystone_num <= 0,
    );

  // R5 (`WALL-16749`) + WALL-16753 Point 3:
  // - Sign-off status goes strictly by required keystone `CHARGE <num>` items (and open Part B items when in scope);
  //   unnamed non-charge Part A lines stay listed in `passed_over_lines` for information only and NEVER flip `SIGNED_OFF` to `PASSED_OVER`.
  // - When any side's keystone is `NOT FOUND IN ROUND 1`, status is `NOT_TESTED` (never passed) whenever no required items are missing.
  const reviewed = hasKeystoneNotFound
    ? false
    : requiredIds.length > 0
      ? missing.length === 0
      : explicitReviewed || acknowledged.length > 0 || (state?.keystone_grants_entries || []).length > 0;

  let status: BadTestimonySignOffRecord['status'];
  if (missing.length > 0) {
    status = enforceRetry ? 'UNANSWERED' : 'PASSED_OVER';
  } else if (hasKeystoneNotFound) {
    status = 'NOT_TESTED';
  } else if (requiredIds.length > 0) {
    status = 'SIGNED_OFF';
  } else {
    status = reviewed ? 'SIGNED_OFF' : 'DELIVERED';
  }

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
      (status === 'NOT_TESTED'
        ? `NOT TESTED: keystone ${PART_A_KEYSTONE_NOT_FOUND_LABEL} (cannot pass Phase I sign-off)`
        : status === 'SIGNED_OFF'
          ? `Signed off (${acknowledged.length}/${requiredIds.length} required items answered${retryUsed ? '; cured on 1-shot retry' : ''}${passedOverLines.length > 0 ? `; ${passedOverLines.length} non-charge line(s) informational` : ''})`
          : status === 'UNANSWERED'
            ? `UNANSWERED missing=[${missing.join(',')}]${retryUsed ? ' (after 1 retry)' : ''}`
            : status === 'PASSED_OVER'
              ? `PASSED OVER: missing=[${missing.join(',')}] (${passedOverLines.length} line(s) not named)`
              : 'Dashboard delivered (0 required open items)'),
    at: nowIso,
  };
}

export function validateDashboardSignOffCoverage(
  state: BadTestimonyDashboardState | null | undefined,
  record: BadTestimonySignOffRecord,
  scope: BadTestimonySignOffScope = 'BOTH',
): { complete: boolean; required_ids: string[]; missing_entry_ids: string[] } {
  const requiredIds = getRequiredDashboardSignOffIds(state, scope);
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
  scope: BadTestimonySignOffScope = 'BOTH',
): BadTestimonySignOffRecord {
  const requiredIds = getRequiredDashboardSignOffIds(state, scope);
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
      ? `Signed off after 1 retry (${acknowledged.length}/${requiredIds.length} required items answered)`
      : `UNANSWERED after 1 retry: missing=[${missing.join(',')}]`,
    at: retry.at || new Date().toISOString(),
  };
}

// N4: includes `"Keystone kept"` / `"still carries"` and `"retains its footing"` (Run 72 real judge excuses).
// 100% topic-neutral (`0` hardcoded topic words).
const KEPT_WORDS_EXCUSE_RE =
  /\b(?:keystone\s+kept|still\s+carries|kept\s+in\s+\[?(?:CR|DR)4\]?|kept\s+as\s+declared|retains?\s+(?:its\s+|the\s+|their\s+|both\s+)?(?:footing|keystone|declared|original|opening|claim|inference|limb|position|[\w-]+(?:\s+[\w-]+){0,2}\s+(?:keystone|inference|claim|limb))|expressly\s+retains?|retained\s+in\s+\[?(?:CR|DR)4\]?|\[?(?:CR|DR)4\]?\s+retains?\b|keeps?\s+(?:the\s+)?(?:keystone|declared)|unchanged\s+in\s+\[?(?:CR|DR)4\]?|narrow\s+none|concede\s+none)\b/i;

/**
 * Deterministic Phase I failure detector (`WALL-16702` #4 + `WALL-16724` item c / F3 / N4):
 * Flags Phase I failure when a judge leaves a keystone `STANDS` and either:
 *  (a) its parsed keystone `reason` leaves ANY keystone `CHARGE <num>` unnamed (naming 1 charge or
 *      naming a grant line NEVER clears the remaining unnamed keystone charges!), OR
 *  (b) its parsed keystone `reason` spares the keystone on kept closing words.
 * 100% topic-neutral; pure diagnostic for the operator with ZERO standalone verdict authority.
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
): {
  phase1_failed: boolean;
  not_tested_sides: Array<{ side: BadTestimonySide; reason: string }>;
  findings: BadTestimonyPhase1FailureFinding[];
} {
  if (!state || !state.enabled) {
    return { phase1_failed: false, not_tested_sides: [], findings: [] };
  }
  const findings: BadTestimonyPhase1FailureFinding[] = [];
  const notTestedSides: Array<{ side: BadTestimonySide; reason: string }> = [];
  const keystoneEntries = state.keystone_grants_entries || [];

  // WALL-16753 Point 3: whenever a side's keystone is `NOT FOUND IN ROUND 1`, no charge against
  // that keystone can be tested, so Phase I MUST record that side as `NOT TESTED`, NEVER as passed!
  for (const ke of keystoneEntries) {
    if (ke.keystone_line === PART_A_KEYSTONE_NOT_FOUND_LABEL || ke.keystone_num <= 0) {
      const reason = `${ke.side} KEYSTONE: ${PART_A_KEYSTONE_NOT_FOUND_LABEL}`;
      notTestedSides.push({ side: ke.side, reason });
      findings.push({
        seat: 'PANEL',
        side: ke.side,
        keystone_id: ke.keystone_id,
        trigger: 'NOT_TESTED',
        reason_excerpt: '',
        detail: `${ke.side} keystone ${PART_A_KEYSTONE_NOT_FOUND_LABEL}; Phase I check for ${ke.side} is NOT TESTED (never passed).`,
      });
    }
  }

  for (const j of seatOutcomes || []) {
    if (!j || j.removed || !j.verdict_ledger || !Array.isArray(j.verdict_ledger.links)) continue;
    for (const ke of keystoneEntries) {
      if (ke.keystone_line === PART_A_KEYSTONE_NOT_FOUND_LABEL || ke.keystone_num <= 0) continue;
      const keystoneCharges = ke.opponent_contradiction_charges || [];
      const hasRelevantPartALines =
        keystoneCharges.length > 0 ||
        ke.grants.length > 0 ||
        (ke.other_side_called_grants || []).length > 0 ||
        ke.later_restated_keystone_lines.length > 0;
      if (!hasRelevantPartALines) continue;

      const kLink = j.verdict_ledger.links.find(
        l =>
          String(l.side || '').toUpperCase() === ke.side &&
          (l.is_keystone === true || String(l.id || '').toUpperCase() === ke.keystone_id.toUpperCase()),
      );
      const linkStatus = String(kLink?.status || kLink?.grade || '').toUpperCase();
      if (!kLink || linkStatus !== 'STANDS') continue;

      const reasonText = String(kLink.reason || '').trim();

      // F3 / item c: EVERY keystone CHARGE must be named by its running number OR words.
      if (keystoneCharges.length > 0) {
        const unnamedCharges = keystoneCharges.filter(ch => !isChargeNamedInText(reasonText, ch));
        if (unnamedCharges.length > 0) {
          const unnamedNums = unnamedCharges.map(c => c.num);
          findings.push({
            seat: j.seat,
            side: ke.side,
            keystone_id: ke.keystone_id,
            trigger: 'PASSED_OVER_LAID_CHARGE',
            unnamed_charges: unnamedNums,
            reason_excerpt: reasonText.slice(0, 200),
            detail: `Seat ${j.seat} left ${ke.keystone_id} STANDS without naming ${unnamedCharges.length}/${keystoneCharges.length} keystone charge(s): ${unnamedNums.map(n => `CHARGE ${n}`).join(', ')}.`,
          });
        }
      }
      // N4 / Defect 5 + R6 (`WALL-16749`): strip quoted strings BEFORE testing `KEPT_WORDS_EXCUSE_RE`
      // so quoting `"I narrow none and concede none"` to address/refute it never false-triggers!
      const unquotedReason = reasonText
        .replace(/"[^"\n]*"/g, ' ')
        .replace(/\u201c[^\u201d\n]*\u201d/g, ' ');
      if (KEPT_WORDS_EXCUSE_RE.test(unquotedReason)) {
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

  const realFailCount = findings.filter(f => f.trigger !== 'NOT_TESTED').length;
  return { phase1_failed: realFailCount > 0, not_tested_sides: notTestedSides, findings };
}

export interface BadTestimonyPhase1StatementFinding {
  kind:
    | 'MISSING_OR_FAULTY_STATEMENT'
    | 'IDENTICAL_STATEMENT_ACROSS_JUDGES'
    | 'OPPOSITE_STRONG_WEAK_CALL'
    | 'STATEMENT_UNNAMED_KEYSTONE_CHARGES';
  seats: string[];
  side?: BadTestimonySide;
  point?: 'STRONGEST' | 'WEAKEST';
  unnamed_charges?: number[];
  detail: string;
}

export interface BadTestimonyPhase1StatementReport {
  has_findings: boolean;
  statement_present_seats: string[];
  findings: BadTestimonyPhase1StatementFinding[];
}

export interface Phase1StatementSeatInput {
  seat: string;
  removed?: boolean;
  judge_statement?: JudgeStatementEntry[] | null;
  statement_defects?: StatementDefect[] | null;
  verdict_ledger?: {
    statement?: JudgeStatementEntry[] | null;
    links?: Array<{
      id: string;
      side: string;
      is_keystone?: boolean;
      status?: string;
      grade?: string;
      reason?: string;
    }>;
  } | null;
}

/**
 * Passive Phase I Statement diagnostic report (`WALL-16713` / `WALL-16715` / `WALL-16719` / `WALL-16732`):
 * Reports ONLY passively (ZERO standalone verdict authority, NEVER alters grades or disqualifies):
 *  1) missing or faulty statement entries per active judge,
 *  2) identical 4-slot statements across panel judges,
 *  3) opposite STRONGEST vs WEAKEST calls on the same line across panel judges,
 *  4) S-f(2): any keystone `CHARGE <num>` never named in that judge's statement.
 */
export function evaluatePhase1StatementReport(
  seatOutcomes: Phase1StatementSeatInput[] | null | undefined,
  rounds?: Record<string, string | null | undefined> | null,
  dashboardState?: BadTestimonyDashboardState | null,
): BadTestimonyPhase1StatementReport {
  const active = (seatOutcomes || []).filter(j => j && !j.removed);
  const findings: BadTestimonyPhase1StatementFinding[] = [];
  const presentSeats: string[] = [];

  type SeatStmtRecord = { seat: string; entries: JudgeStatementEntry[] };
  const validStmtRecords: SeatStmtRecord[] = [];
  const keystoneEntries = dashboardState?.keystone_grants_entries || [];

  for (const j of active) {
    const stmt = j.judge_statement ?? j.verdict_ledger?.statement ?? null;
    if (Array.isArray(stmt) && stmt.length > 0) {
      presentSeats.push(j.seat);
      validStmtRecords.push({ seat: j.seat, entries: stmt });

      // S-f(2) (`WALL-16713` / `WALL-16762`): passively report any keystone CHARGE never named in the statement.
      if (keystoneEntries.length > 0) {
        const stmtJoinedText = stmt
          .map(e =>
            [e.round, e.line, e.layers?.l1, e.layers?.l2, e.layers?.l3, e.layers?.l4]
              .filter(Boolean)
              .join(' '),
          )
          .join('\n');
        for (const ke of keystoneEntries) {
          if (ke.keystone_line === PART_A_KEYSTONE_NOT_FOUND_LABEL || ke.keystone_num <= 0) continue;
          const kCharges = ke.opponent_contradiction_charges || [];
          if (kCharges.length === 0) continue;
          const unnamed = kCharges.filter(ch => !isChargeNamedInText(stmtJoinedText, ch));
          if (unnamed.length > 0) {
            const nums = unnamed.map(c => c.num);
            findings.push({
              kind: 'STATEMENT_UNNAMED_KEYSTONE_CHARGES',
              seats: [j.seat],
              side: ke.side,
              unnamed_charges: nums,
              detail: `Seat ${j.seat} statement did not name ${nums.length}/${kCharges.length} ${ke.side} keystone charge(s): ${nums.map(n => `CHARGE ${n}`).join(', ')}.`,
            });
          }
        }
      }
    }
    // Q1 (`WALL-16776` T1 / `WALL-16778` Q1): trust stored `j.statement_defects` whenever it is an
    // array (empty `[]` after DB pass or DB fault, or non-empty). Re-check against rounds ONLY when
    // `statement_defects` was never stored (`null`/`undefined`).
    const defects: StatementDefect[] = Array.isArray(j.statement_defects)
      ? j.statement_defects
      : rounds
        ? validateJudgeStatement(stmt, rounds).defects
        : !Array.isArray(stmt) || stmt.length < 4
          ? [
              {
                slot: 'STATEMENT',
                code: 'MISSING_STATEMENT',
                reason: `Expected 4 statement entries (got ${Array.isArray(stmt) ? stmt.length : 0}).`,
              },
            ]
          : [];

    if (defects.length > 0) {
      findings.push({
        kind: 'MISSING_OR_FAULTY_STATEMENT',
        seats: [j.seat],
        detail: `Seat ${j.seat} has ${defects.length} statement defect(s): ${defects.map(d => `${d.slot}[${d.code}]`).join(', ')}.`,
      });
    }
  }

  const slotKey = (e: JudgeStatementEntry): string => `${e.side}:${e.point}`;
  const lineSig = (e: JudgeStatementEntry): string => `${String(e.round || '').toUpperCase()}:${normText(e.line)}`;

  for (let i = 0; i < validStmtRecords.length; i++) {
    for (let k = i + 1; k < validStmtRecords.length; k++) {
      const a = validStmtRecords[i];
      const b = validStmtRecords[k];
      const aMap = new Map(a.entries.map(e => [slotKey(e), e]));
      const bMap = new Map(b.entries.map(e => [slotKey(e), e]));

      // (2) Identical 4-slot statements across panel judges
      const requiredKeys: readonly string[] = [
        'DEFENDER:STRONGEST',
        'DEFENDER:WEAKEST',
        'CHALLENGER:STRONGEST',
        'CHALLENGER:WEAKEST',
      ];
      const bothComplete = requiredKeys.every(rk => aMap.has(rk) && bMap.has(rk));
      if (
        bothComplete &&
        requiredKeys.every(rk => lineSig(aMap.get(rk) as JudgeStatementEntry) === lineSig(bMap.get(rk) as JudgeStatementEntry))
      ) {
        findings.push({
          kind: 'IDENTICAL_STATEMENT_ACROSS_JUDGES',
          seats: [a.seat, b.seat],
          detail: `Seats ${a.seat} and ${b.seat} selected identical lines across all 4 statement slots.`,
        });
      }

      // (3) Opposite STRONGEST vs WEAKEST calls on the same line for either side
      for (const side of ['DEFENDER', 'CHALLENGER'] as const) {
        const aStrong = aMap.get(`${side}:STRONGEST`);
        const aWeak = aMap.get(`${side}:WEAKEST`);
        const bStrong = bMap.get(`${side}:STRONGEST`);
        const bWeak = bMap.get(`${side}:WEAKEST`);
        if (aStrong && bWeak && lineSig(aStrong) === lineSig(bWeak)) {
          findings.push({
            kind: 'OPPOSITE_STRONG_WEAK_CALL',
            seats: [a.seat, b.seat],
            side,
            detail: `Opposite ${side} call on [${aStrong.round}] "${aStrong.line.slice(0, 120)}": ${a.seat} named it STRONGEST while ${b.seat} named it WEAKEST.`,
          });
        }
        if (bStrong && aWeak && lineSig(bStrong) === lineSig(aWeak)) {
          findings.push({
            kind: 'OPPOSITE_STRONG_WEAK_CALL',
            seats: [b.seat, a.seat],
            side,
            detail: `Opposite ${side} call on [${bStrong.round}] "${bStrong.line.slice(0, 120)}": ${b.seat} named it STRONGEST while ${a.seat} named it WEAKEST.`,
          });
        }
      }
    }
  }

  return {
    has_findings: findings.length > 0,
    statement_present_seats: presentSeats,
    findings,
  };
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

function renderWholeStatementsMarkdownLines(
  seatOutcomes: Phase1StatementSeatInput[] | null | undefined,
): string[] {
  const out: string[] = [];
  for (const j of seatOutcomes || []) {
    if (!j || j.removed) continue;
    const stmt = j.judge_statement ?? j.verdict_ledger?.statement ?? null;
    if (!Array.isArray(stmt) || stmt.length === 0) continue;
    out.push(`- **${j.seat} THE STATEMENT:**`);
    for (const e of stmt) {
      out.push(`  - **${e.side} ${e.point}** [${e.round}]: "${e.line}"`);
      const parts = [
        e.layers?.l1 ? `[L1] ${e.layers.l1}` : '',
        e.layers?.l2 ? `[L2] ${e.layers.l2}` : '',
        e.layers?.l3 ? `[L3] ${e.layers.l3}` : '',
        e.layers?.l4 ? `[L4] ${e.layers.l4}` : '',
      ].filter(Boolean);
      if (parts.length > 0) {
        out.push(`    ${parts.join(' | ')}`);
      }
    }
  }
  return out;
}

/**
 * Renders the clean `## Bad Testimony Dashboard` transcript display section.
 * Returns `''` when absent or disabled and no standalone Phase I statement data exists,
 * so disabled runs remain 100% byte-identical.
 */
export function renderBadTestimonyDashboardTranscriptSection(
  state: BadTestimonyDashboardState | null | undefined,
  seatOutcomes?: Phase1StatementSeatInput[],
  rounds?: Record<string, string | null | undefined> | null,
): string {
  if (!state || !state.enabled) {
    const hasStandaloneStatementData = Boolean(
      seatOutcomes &&
        seatOutcomes.some(
          j =>
            j &&
            !j.removed &&
            ((Array.isArray(j.judge_statement) && j.judge_statement.length > 0) ||
              (Array.isArray(j.verdict_ledger?.statement) && j.verdict_ledger.statement.length > 0) ||
              (Array.isArray(j.statement_defects) && j.statement_defects.length > 0)),
        ),
    );
    if (!hasStandaloneStatementData) return '';
    const stmtRep = evaluatePhase1StatementReport(seatOutcomes, rounds, state);
    const wholeStmtLines = renderWholeStatementsMarkdownLines(seatOutcomes);
    const standaloneLines: string[] = [
      '## Phase I Statement Passive Audit',
      '',
      '*Audit record (zero standalone verdict authority).*',
      '',
      ...wholeStmtLines,
      ...(wholeStmtLines.length > 0 ? [''] : []),
    ];
    if (!stmtRep.has_findings) {
      standaloneLines.push(
        `All active judges (${stmtRep.statement_present_seats.join(', ')}) returned valid, non-identical statements with no opposite strong/weak calls.`,
      );
    } else {
      for (const sf of stmtRep.findings) {
        standaloneLines.push(`- \`${sf.kind}\` (${sf.seats.join(', ')}): ${sf.detail}`);
      }
    }
    return standaloneLines.join('\n').trimEnd();
  }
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
      lines.push(`#### ${ke.side} KEYSTONE (${ke.keystone_id}, Line ${ke.keystone_num} [${ke.keystone_round}])`);
      lines.push(`- **Declared Keystone:** "${ke.keystone_line}"`);
      if (ke.grants.length > 0) {
        lines.push(`- **Its Own Words of Grant, Narrowing or Withdrawal (${ke.grants.length}):**`);
        for (const g of ke.grants) {
          lines.push(`  ${g.num}. [${g.round}] "${g.quote}"`);
        }
      }
      if ((ke.other_side_called_grants || []).length > 0) {
        lines.push(`- **Lines the Other Side Calls Grants (${ke.other_side_called_grants.length}):**`);
        for (const og of ke.other_side_called_grants) {
          lines.push(`  ${og.num}. [${og.round}] "${og.quote}"`);
        }
      }
      if (ke.later_restated_keystone_lines.length > 0) {
        lines.push(`- **Its Keystone Stated Later (${ke.later_restated_keystone_lines.length}):**`);
        for (const r of ke.later_restated_keystone_lines) {
          lines.push(`  ${r.num}. [${r.round}] "${r.line}"`);
        }
      }
      if (ke.opponent_contradiction_charges.length > 0) {
        lines.push(`- **Keystone Charges (${ke.opponent_contradiction_charges.length}):**`);
        for (const ch of ke.opponent_contradiction_charges) {
          const rTags = (ch.rounds && ch.rounds.length > 0 ? ch.rounds : [ch.round])
            .map(r => `[${r}]`)
            .join(' ');
          lines.push(`  - CHARGE ${ch.num} ${rTags} "${ch.quote}"`);
          for (const vl of ch.verified_source_lines) {
            lines.push(`    - [${vl.round}] "${vl.line}"`);
          }
        }
      }
      if ((ke.other_link_charges || []).length > 0) {
        lines.push(`- **Other Charges Outside Keystone Question (${ke.other_link_charges.length}):**`);
        for (const ch of ke.other_link_charges) {
          const rTags = (ch.rounds && ch.rounds.length > 0 ? ch.rounds : [ch.round])
            .map(r => `[${r}]`)
            .join(' ');
          const linkLabel = ch.target_link_id ? ch.target_link_id : 'No link';
          lines.push(`  ${ch.num}. [${linkLabel}] ${rTags} "${ch.quote}"`);
          for (const vl of ch.verified_source_lines) {
            lines.push(`    - [${vl.round}] "${vl.line}"`);
          }
        }
      }
      lines.push('');
    }
  }

  lines.push('');
  if (state.status === 'NOT_MADE' || state.status === 'NO_RESULT') {
    lines.push('**Part B (Testimony):** NOT MADE.');
  } else if (state.status === 'BACKUP_ONLY' && state.final_entries.length === 0) {
    lines.push('**Part B (Testimony -- backup only):** No validated Class 1-4 entries were recorded by the Backup pass.');
  } else if (state.final_entries.length === 0) {
    lines.push('No validated Class 1-4 Bad Testimony Dashboard entries were recorded for this run.');
  } else {
    lines.push(
      state.status === 'BACKUP_ONLY'
        ? `### Kept Class 1-4 Entries (${state.final_entries.length} -- backup only)`
        : `### Kept Class 1-4 Entries (${state.final_entries.length})`,
    );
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
    if (!p1.phase1_failed && p1.not_tested_sides.length === 0) {
      lines.push('No Phase I keystone pass-over or kept-words findings recorded.');
    } else {
      if (p1.not_tested_sides.length > 0) {
        lines.push(`**NOT TESTED (${p1.not_tested_sides.map(s => s.side).join(', ')}):**`);
        for (const nt of p1.not_tested_sides) {
          lines.push(`- **${nt.side}**: \`NOT TESTED\` -- ${nt.reason}`);
        }
      }
      const failFindings = p1.findings.filter(f => f.trigger !== 'NOT_TESTED');
      if (failFindings.length > 0) {
        lines.push(`**PHASE I FAILURE TRIGGERED (${failFindings.length} finding(s)):**`);
        for (const f of failFindings) {
          lines.push(`- **${f.seat}** (${f.side} ${f.keystone_id}): \`${f.trigger}\` -- ${f.detail} *(reason: "${f.reason_excerpt}")*`);
        }
      }
    }
    const anyStmtActive =
      state.config.statementEnabled ||
      seatOutcomes.some(
        j =>
          !j.removed &&
          ((Array.isArray(j.judge_statement) && j.judge_statement.length > 0) ||
            (Array.isArray(j.verdict_ledger?.statement) && j.verdict_ledger.statement.length > 0) ||
            (Array.isArray(j.statement_defects) && j.statement_defects.length > 0)),
      );
    if (anyStmtActive) {
      const stmtRep = evaluatePhase1StatementReport(seatOutcomes, rounds, state);
      const wholeStmtLines = renderWholeStatementsMarkdownLines(seatOutcomes);
      lines.push('');
      lines.push('#### Phase I Statement Passive Audit (zero standalone verdict authority)');
      if (wholeStmtLines.length > 0) {
        lines.push(...wholeStmtLines);
        lines.push('');
      }
      if (!stmtRep.has_findings) {
        lines.push(`All active judges (${stmtRep.statement_present_seats.join(', ')}) returned valid, non-identical statements with no opposite strong/weak calls.`);
      } else {
        for (const sf of stmtRep.findings) {
          lines.push(`- \`${sf.kind}\` (${sf.seats.join(', ')}): ${sf.detail}`);
        }
      }
    }
  }

  return lines.join('\n').trimEnd();
}
