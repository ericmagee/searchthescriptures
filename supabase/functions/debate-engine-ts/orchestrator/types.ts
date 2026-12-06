import type { CureRuleItemLike, DebateRoundsMap } from '../core/cure.ts';
import type { FactualAppealClaim, JudgeFactualAppealResult } from '../core/factual_appeal.ts';
import type { GuardRowLike } from '../core/round_audit.ts';
import type { ProviderFamily } from '../schemas/provider_adapter.ts';
import type { ScorePanelResult } from '../handlers/score_panel.ts';

export const ORCHESTRATOR_SCHEMA_VERSION = '2026-12-05.phase5.v1';

export type StageId =
  | 'INIT_SEATS'
  | 'PRE_CHECKS'
  | 'ACCEPT_POSTURE'
  | 'RESOLVE_SEATS'
  | 'GUARD_OR_REGRADE_LOAD'
  | 'ROUNDS_D1_C4'
  | 'SYNTHESIS'
  | 'GROUNDING'
  | 'PRE_PANEL_ENFORCERS'
  | 'EARLY_SAVE'
  | 'PANEL_BUILD'
  | 'QR_ROUND'
  | 'PANEL_JUDGING'
  | 'PANEL_CURING'
  | 'ENFORCERS'
  | 'SENDBACK_REREAD_GATE'
  | 'ALTERNATE_PASS_1'
  | 'ALTERNATE_PASS_2'
  | 'JUDGE_CONTRADICTION'
  | 'FACTUAL_APPEAL'
  | 'SCORE_PANEL'
  | 'PERSIST_AND_DRIVE'
  | 'DONE'
  | 'FAILED';

export type DebaterProfile = 'oracle' | 'plain';

export interface DebaterSpec {
  engine: string;
  profile: DebaterProfile;
  fam?: ProviderFamily;
  api_model?: string;
}

export interface Rev45Flags {
  cure_trial_resend: boolean;
  layb_resend: boolean;
  assume_enforce: boolean;
  ply_resend: boolean;
  close_enforcer_llm: boolean;
  lazy_accept: boolean;
  enable_qr: boolean;
  enableFactualAppeal: boolean;
  regrade: boolean;
  regrade_dry: boolean;
}

export interface DebateRequestInput {
  topic: string;
  defender: DebaterSpec;
  challenger: DebaterSpec;
  defender_position?: string;
  challenger_position?: string;
  regrade_run_token?: string | null;
  regrade_dry?: boolean;
  rulebook?: string;
  flags?: Partial<Rev45Flags>;
  run_token?: string;
  /** Optional explicit symmetric factual appeal claims keyed by judge seat (or `'*'` for all seated judges). */
  factual_appeal_claims?: Record<string, FactualAppealClaim[]>;
  /** When `enableFactualAppeal` is true, also run deterministic internal contradiction auto-detection (default true). */
  auto_detect_factual_appeals?: boolean;
}

export interface ModelSeatConfig {
  seat: string;
  fam: ProviderFamily;
  api_model: string;
  active: boolean;
  max_tokens?: number;
  role?: string;
  can_judge?: boolean;
  can_enforce?: boolean;
  can_debate?: boolean;
}

export interface ResolvedSeats {
  defender: ModelSeatConfig;
  challenger: ModelSeatConfig;
  judges: ModelSeatConfig[];
  reserve: ModelSeatConfig | null;
  alternates: ModelSeatConfig[];
  enforcer: ModelSeatConfig | null;
  /** Second-family backup enforcer for independent `pkgTWC` confirmation (REV48-NEW45733-1 Part 3). */
  enforcer2: ModelSeatConfig | null;
  single_judge: ModelSeatConfig | null;
}

export interface GuardedArsenalPayload {
  guards: GuardRowLike[];
  conclusions: Array<{ id?: number | string; title?: string; summary?: string }>;
  tensions: Array<{ id?: number | string; title?: string; status?: string }>;
  /** Strictly isolated: ONLY populated for the debater with profile === 'oracle' (Rulings 382/383). */
  oracle_side: 'defender' | 'challenger' | null;
}

export interface RoundRecord {
  round_key: 'D1' | 'C1' | 'D2' | 'C2' | 'D3' | 'C3' | 'D4' | 'C4';
  side: 'defender' | 'challenger';
  text: string;
  retried: boolean;
  resend_reasons: string[];
  lay_only_suppressed: boolean;
  lay_check: unknown;
}

export interface JudgeSeatOutcome {
  seat: string;
  pool_seat?: string;
  fam: ProviderFamily;
  api_model: string;
  role: 'panel' | 'reserve' | 'alternate' | 'r2_alternate';
  raw_text: string;
  framework_verdict: string;
  defense_standing: string;
  challenge_standing: string;
  conceded_links: number;
  challenger_conceded_links: number;
  engine_result_word?: string | null;
  drv_items: CureRuleItemLike[];
  drv_uncured: number;
  cure_skipped_trial_only: boolean;
  cure_llm_called: boolean;
  fum_called: boolean;
  removed: boolean;
  removed_reason?: string | null;
}

export interface CallCostEntry {
  stage: string;
  seat: string;
  model: string;
  prompt_tokens: number;
  completion_tokens: number;
  cost_usd: number;
}

export interface EnforcerLogEntry {
  run_token: string;
  seat: string;
  rule: string;
  item: string;
  cure_status: string;
  cure_reason: string;
}

export interface DebateCheckpoint {
  schema_version: string;
  run_token: string;
  stage_cursor: StageId;
  completed_stages: StageId[];
  request: DebateRequestInput;
  flags: Rev45Flags;
  topic_gate_ok: boolean;
  model_catalog: ModelSeatConfig[];
  judge_order: string[];
  posture_accepted: Record<string, boolean>;
  seats: ResolvedSeats | null;
  arsenal: GuardedArsenalPayload | null;
  rounds: DebateRoundsMap;
  round_records: RoundRecord[];
  verse_sheets: Record<string, Array<{ book: string; chapter: number; verse: number; text: string }>>;
  synthesis: string | null;
  grounding_summary: {
    citations_found: number;
    defender_new_verses_audit: string | null;
    l2_words_checked: number;
  } | null;
  close_enforcer: {
    skipped: boolean;
    why: string;
    confirmed: unknown[];
    rows: unknown[];
    no_answer: unknown[];
    errors: unknown[];
    model?: string | null;
    model2?: string | null;
  } | null;
  assume_check: {
    skipped: boolean;
    advisory_only: boolean;
    both_not_stated: Array<{ side: 'DEFENDER' | 'CHALLENGER'; premise_num: number; fact: string }>;
  } | null;
  panel_prompts: Array<{ seat: string; fam: ProviderFamily; api_model: string; messages: Array<{ role: string; content: string }> }>;
  qr_result: { ran: boolean; summary: string } | null;
  panel_judgments: JudgeSeatOutcome[];
  panel_substitution: { slot: number; failed_seat: string; substitute: string; reason: string } | null;
  alt1_judgments: JudgeSeatOutcome[];
  alt2_judgments: JudgeSeatOutcome[];
  enforcer_log: EnforcerLogEntry[];
  sendback_summary: {
    assume_injected: boolean;
    assume_silence_exempt: boolean;
    items_sent: number;
  } | null;
  contradiction_checked: boolean;
  factual_appeal_results: JudgeFactualAppealResult[];
  score_result: ScorePanelResult | null;
  call_costs: CallCostEntry[];
  debate_id: string | number | null;
  save_failed: boolean;
  drive_file_id: string | null;
  drive_file_name: string | null;
  salvage_written: boolean;
  done: boolean;
  error: string | null;
}

export interface LlmCallRequest {
  stage: string;
  seat: string;
  fam: ProviderFamily;
  model: string;
  messages: Array<{ role: string; content: string }>;
  max_tokens?: number;
  temperature?: number;
  cache_key?: string | null;
  conv_id?: string | null;
  extra_body?: Record<string, unknown>;
}

export interface LlmCallResponse {
  text: string;
  raw?: Record<string, unknown>;
  prompt_tokens?: number;
  completion_tokens?: number;
  cache_read_tokens?: number;
  cache_write_tokens?: number;
  cost_usd?: number;
  finish_reason?: string | null;
}

export interface LlmTransport {
  call(req: LlmCallRequest): Promise<LlmCallResponse>;
}

export interface DbTransport {
  readJudgeOrder(): Promise<string[]>;
  readActiveModels(): Promise<ModelSeatConfig[]>;
  checkTopicGate(topic: string): Promise<{ ok: boolean; reason?: string }>;
  readGuardedArsenal(topic: string): Promise<{
    guards: GuardRowLike[];
    conclusions: Array<{ id?: number | string; title?: string; summary?: string }>;
    tensions: Array<{ id?: number | string; title?: string; status?: string }>;
  }>;
  readVersesForTopic(topic: string, roundKey: string): Promise<Array<{ book: string; chapter: number; verse: number; text: string }>>;
  readRegradeSource(runToken: string): Promise<{
    rounds: DebateRoundsMap;
    judgments: JudgeSeatOutcome[];
  } | null>;
  recordDebateRow(payload: Record<string, unknown>): Promise<{ debate_id: string | number }>;
  recordDebateRowTokens(payload: Record<string, unknown>): Promise<void>;
  recordDebateJudgment(payload: Record<string, unknown>): Promise<void>;
  recordPanelSubstitution(payload: Record<string, unknown>): Promise<void>;
  recordPanelAlternates(payload: Record<string, unknown>): Promise<void>;
  recordEnforcerLog(rows: EnforcerLogEntry[]): Promise<void>;
  deriveDebateOutcome(payload: Record<string, unknown>): Promise<{ panel_verdict: string; outcome: string }>;
  recordReplayJudgments(payload: Record<string, unknown>): Promise<void>;
  markGradingFailed?(payload: Record<string, unknown>): Promise<void>;
}

export interface DriveUploadRequest {
  folderId: string;
  name: string;
  content: string;
  convertToGoogleDocument: false;
}

export interface DriveTransport {
  createTextFile(req: DriveUploadRequest): Promise<{ fileId: string; name: string }>;
}

export interface CheckpointStore {
  save(runToken: string, checkpoint: DebateCheckpoint): Promise<void>;
  load(runToken: string): Promise<DebateCheckpoint | null>;
}

export interface OrchestratorTransports {
  db: DbTransport;
  llm: LlmTransport;
  drive: DriveTransport;
  checkpoints?: CheckpointStore;
}
