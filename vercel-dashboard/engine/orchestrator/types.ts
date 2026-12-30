import type { ActApproval } from '../core/declared_act.ts';
import type { PromptLockRecord } from '../core/prompt_lock.ts';
import type { Changes } from '../core/side_by_side.ts';
import type {
  AcknowledgmentDefect,
  BadTestimonyDashboardRequestOptions,
  BadTestimonyDashboardState,
  Order7PostureSignState,
  Phase2ViolationStatement,
} from '../core/bad_testimony_dashboard.ts';
import type { CureRuleItemLike, DebateRoundsMap } from '../core/cure.ts';
import type {
  CanonicalChecklist,
  DerivedSeatOutcome,
  EnforcerReferenceTable,
  JudgeAcknowledgmentItem,
  JudgeLayersSendBackReport,
  JudgeStatementEntry,
  JudgesLayersRuleRequestOptions,
  LedgerDefect,
  ReconsiderationReply,
  StatementDefect,
  TempLayerStatementSeatReport,
  TempLayerStatementsRequestOptions,
  VerdictLedger,
} from '../core/verdict_ledger.ts';
import type { SheetPartsState } from '../core/sheet_parts.ts';
import type { FactualAppealClaim, JudgeFactualAppealResult } from '../core/factual_appeal.ts';
import type { DebateExitInterviewSummary, JudgeExitInterviewRecord } from '../core/exit_interview.ts';
import type { GuardRowLike } from '../core/round_audit.ts';
import type { SendBackItemSpec } from '../core/sendback.ts';
import type { ProviderFamily } from '../schemas/provider_adapter.ts';
import type { ScorePanelResult } from '../handlers/score_panel.ts';

export const ORCHESTRATOR_SCHEMA_VERSION = '2026-12-06.phase6.v1';

export type RoundKey = 'D1' | 'C1' | 'D2' | 'C2' | 'D3' | 'C3' | 'D4' | 'C4';

export type StageId =
  | 'INIT_SEATS'
  | 'PRE_CHECKS'
  | 'ACCEPT_POSTURE'
  | 'RESOLVE_SEATS'
  | 'GUARD_OR_REGRADE_LOAD'
  | 'ROUNDS_D1_C4'
  | 'ROUND_D1'
  | 'ROUND_D1B'
  | 'ROUND_C1'
  | 'ROUND_C1B'
  | 'ROUND_D2'
  | 'ROUND_D2B'
  | 'ROUND_C2'
  | 'ROUND_C2B'
  | 'MID_DEBATE_GRANTS_R2'
  | 'PHASE2_READINGS_R2_STEP1'
  | 'PHASE2_READINGS_R2_STEP2'
  | 'ROUND_D3'
  | 'ROUND_D3B'
  | 'ROUND_C3'
  | 'ROUND_C3B'
  | 'MID_DEBATE_GRANTS_R3'
  | 'PHASE2_READINGS_R3_STEP1'
  | 'PHASE2_READINGS_R3_STEP2'
  | 'ROUND_D4'
  | 'ROUND_D4B'
  | 'ROUND_C4'
  | 'ROUND_C4B'
  | 'KEYSTONE_LINE'
  | 'SYNTHESIS'
  | 'GROUNDING'
  | 'PRE_PANEL_ENFORCERS'
  | 'PRE_PANEL_ASSUME_AND_SYN'
  | 'PRE_PANEL_CLOSE_DEF'
  | 'PRE_PANEL_CLOSE_CHAL'
  | 'EARLY_SAVE'
  | 'BAD_TESTIMONY_DASHBOARD'
  | 'BAD_TESTIMONY_DASHBOARD_STEP2'
  | 'PANEL_BUILD'
  | 'QR_ROUND'
  | 'EARLY_ALTERNATE'
  | 'PANEL_JUDGING'
  | 'PANEL_CALL1_SENDBACK'
  | 'PANEL_JUDGING_CALL2'
  | 'PANEL_RESERVE_SUB'
  | 'JUDGE_CONTRADICTION'
  | 'PANEL_CURING'
  | 'PANEL_P6_AUDIT'
  | 'PANEL_V2_VIOLATION_REPLY'
  | 'PANEL_STATEMENT_RETRY'
  | 'PANEL_DASHBOARD_SIGNOFF_RETRY'
  | 'PANEL_UNFINISHED_SHEET'
  | 'PANEL_OVERRIDE_CHECK'
  | 'PANEL_LAYERS_SENDBACK'
  | 'PANEL_LAYERS_SECOND_JUDGING'
  | 'PANEL_TEMP_LAYER_STATEMENTS'
  | 'ENFORCERS'
  | 'SENDBACK_REREAD_GATE'
  | 'PANEL_OVERSIGHT_ANSWERS'
  | 'SENDBACK_ONLY'
  | 'REREAD_AND_GATE'
  | 'LATE_GATE'
  | 'ALTERNATE_PASS_1'
  | 'ALTERNATE_PASS_2'
  | 'ALTERNATE_PASS_3'
  | 'ALT_ACCEPT'
  | 'ALT_JUDGE'
  | 'ALT_CURE'
  | 'ALT_FUM'
  | 'ALT_ENFORCE'
  | 'ALT_SENDBACK'
  | 'ALT_REREAD_GATE'
  | 'ALT_LATE_GATE'
  | 'ALT_FINALIZE'
  | 'FACTUAL_APPEAL'
  | 'SCORE_PANEL'
  | 'PANEL_EXIT_INTERVIEW'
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
  queue_id?: string | null;
  fence_override_id?: number | string | null;
  auto_chain?: boolean;
  stream?: boolean;
  test_mode?: boolean;
  /** Optional explicit symmetric factual appeal claims keyed by judge seat (or `'*'` for all seated judges). */
  factual_appeal_claims?: Record<string, FactualAppealClaim[]>;
  /** When `enableFactualAppeal` is true, also run deterministic internal contradiction auto-detection (default true). */
  auto_detect_factual_appeals?: boolean;
  /** Optional Bad Testimony Dashboard configuration (defaults to `enabled: false`). */
  bad_testimony_dashboard?: BadTestimonyDashboardRequestOptions;
  /** Temporary Layer-Justified Judge Statements configuration (Draft 3 + WALL-17171, defaults to `enabled: false`). */
  temp_layer_statements?: TempLayerStatementsRequestOptions;
  /** Place 1 `240c` Judges Layers Rule + single per-ID send-back (`layers_rule_w1_d4.md`, defaults to `enabled: false`). */
  judges_layers_rule?: JudgesLayersRuleRequestOptions;
}

export interface ModelSeatConfig {
  seat: string;
  fam: ProviderFamily;
  api_model: string;
  active: boolean;
  max_tokens?: number;
  role?: string;
  family?: string;
  provider?: string;
  jfl_move?: boolean;
  jfl_note?: string;
  jfl_block?: string | null;
  pricing_model?: string;
  can_judge?: boolean;
  can_enforce?: boolean;
  can_debate?: boolean;
}

export interface PostureExchange {
  seat: string;
  status: 'ACCEPT' | 'ACCEPT_ON_RETURN' | 'HEDGE' | 'HEDGE_ON_RETURN' | 'FAULT' | 'REFUSE' | 'ERROR';
  placed: boolean;
  first_reply: string;
  return_reply?: string | null;
  faults?: string[];
  lines?: Record<string, string | null>;
  exchange: Array<{ role: string; content: string }>;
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
  /** Synthesis seat (`deepseek_debate` from `model_config_jfl`, fallback `deepseek-flash`). */
  synthesis?: ModelSeatConfig | null;
  panel_expected?: string[];
  judge_order_version?: number | null;
  /** Live `Init Seats L129` `ALT_MODELS` fallback metadata table. */
  alt_models?: Record<string, { api_model: string; family: string; max_tokens: number }>;
}

export interface GuardedArsenalPayload {
  guards: GuardRowLike[];
  conclusions: Array<{
    id?: number | string;
    title?: string;
    summary?: string;
    status?: string;
    kind?: string;
    content?: string;
    layer?: string;
    source_tag?: string;
    whole?: boolean;
  }>;
  tensions: Array<{
    id?: number | string;
    title?: string;
    item?: string;
    status?: string;
    anchor_verse?: string;
  }>;
  /** Strictly isolated: ONLY populated for the debater with profile === 'oracle' (Rulings 382/383). */
  oracle_side: 'defender' | 'challenger' | null;
}

export interface ArsenalRawData {
  guards_text: string;
  conclusions_text: string;
  tensions_text: string;
  served_labels: string[];
  guards_loaded: string[] | number;
  sight_links?: Array<Record<string, unknown>>;
}

export interface RoundRecord {
  round_key: RoundKey;
  side: 'defender' | 'challenger';
  text: string;
  retried: boolean;
  resend_reasons: string[];
  lay_only_suppressed: boolean;
  lay_check: unknown;
  bar_check?: unknown;
  pin_check?: unknown;
  c3g_retried?: boolean;
  c4g_retried?: boolean;
}

export interface MidDebateGrantEntry {
  side: 'DEFENDER' | 'CHALLENGER';
  round: string;
  kind: 'GRANT' | 'CONCESSION' | 'NARROWING' | 'WITHDRAWAL' | 'REASSERTION';
  quote: string;
  detail?: string;
}

export interface MidDebateGrantsStageResult {
  seat: string;
  model: string;
  entries: MidDebateGrantEntry[];
  raw_text: string;
  skipped?: boolean;
  error?: string | null;
  decisions_without_layers?: string[];
  not_entered_no_layers?: MidDebateGrantEntry[];
  held_no_layers?: MidDebateGrantEntry[];
  layers_sendback_failed?: boolean;
}

export interface MidDebateGrantsCheckpoint {
  after_r2?: MidDebateGrantsStageResult | null;
  after_r3?: MidDebateGrantsStageResult | null;
}

/** The Central Enforcer on one question: does the declared line take a firm position on the topic? */
export interface KeystoneApproval {
  seat: string;
  answer: 'APPROVED' | 'NOT APPROVED' | 'NOT ASKED' | 'NO KEYSTONE DECLARED';
  /** The declared claim sentence that was read. */
  line: string;
  /** The words of the line that take the position. */
  quote: string;
  statement: string;
  /** On NOT APPROVED: what of the topic the line leaves undecided. */
  undecided: string;
  /** What the declared footing names. */
  layers?: Record<string, string>;
}

/** One round's line under MY KEYSTONE, AS DECLARED: (in round 1, its declared keystone). */
export interface KeystoneLineRecord {
  round_key: RoundKey;
  /** DIFFERENT_AGAIN and OWN_WORD_STANDS: the line that differs is read by the keystone readers. NOT_ASKED: the call failed. */
  state: 'SAME' | 'RETYPED' | 'DIFFERENT_AGAIN' | 'MISSING_AGAIN' | 'STANDS_AS_SENT' | 'NOT_ASKED' | 'OWN_WORD_STANDS';
  declared: string;
  wrote?: string;
  wrote_again?: string;
  /** Round 1: each answer of the Central Enforcer, the last one last. */
  approvals?: KeystoneApproval[];
  /** Round 1: the link of a keystone that was not approved, also after its one return. It is NULL. */
  null_link?: string;
  /** Round 1: the side declared no keystone, also after its one return. It is NULL as well. */
  none_declared?: boolean;
  /** Round 1: the answer of the Central Enforcer on the declared act of the side. */
  act?: ActApproval;
  note?: string;
}

export interface PendingRoundRetry {
  round_key: RoundKey;
  side: 'defender' | 'challenger';
  map_key: 'CR1' | 'DR1' | 'CR2' | 'DR2' | 'CR3' | 'DR3' | 'CR4' | 'DR4';
  next_stage: StageId;
  first_text: string;
  retry_user_msg: { role: string; content: string };
  call_messages: Array<{ role: string; content: string }>;
  side_hist: Array<{ role: string; content: string }>;
  user_prompt: string;
  resend_reasons: string[];
  lay_suppressed: boolean;
  lay_check: unknown;
  bar_check: unknown;
  pin_misses: string[];
  sheet_rows: VerseRow[];
  l2_sheet_text: string;
}

export interface PendingPanelSub {
  failed_slot_idx: number;
  failed_seat: string;
  failed_reason: string;
  succeeded_outcomes: JudgeSeatOutcome[];
  /** Wave BJ Hotfix 1 (`v0.73.1`): fixed slot-indexed outcomes (eliminates out-of-order `splice` corruption on multi-slot fills). */
  slot_outcomes?: Array<JudgeSeatOutcome | null>;
  /** Wave BJ Hotfix 1 (`v0.73.1`): remaining failed panel slots queued for one-by-one bench substitution (lifts obsolete max-1 cap). */
  remaining_failed_slots?: Array<{ slot_idx: number; seat: string; reason: string }>;
  /** Wave J (`v0.19.1`): seats already attempted or pre-skipped across checkpointed `PANEL_RESERVE_SUB` steps. */
  tried_seats?: string[];
  /** Wave J (`v0.19.1`): diagnostic skip reasons accumulated across checkpointed `PANEL_RESERVE_SUB` steps. */
  rejected_subs?: string[];
}

export interface PendingLateGateSeat {
  seat: string;
  role: 'panel' | 'alternate';
  late_items: Array<Record<string, unknown>>;
  tail: string;
  stage_prefix?: string;
}

export interface EarlyAlternateRecord {
  seat: string;
  fam: ProviderFamily;
  api_model: string;
  raw_text: string;
  finish_reason?: string | null;
  conversation_messages?: Array<{ role: string; content: string }>;
  recorded_at?: string;
  used?: boolean;
}

export interface PendingSendbackSeatResult {
  seat: string;
  sb_items: SendBackItemSpec[];
  sb_reply: string;
  sb_messages: Array<{ role: string; content: string }>;
  tail: string;
  /** Wave M (`WALL-15067 P4` / `B2`): provider `finish_reason` and output tokens of the send-back call. */
  sb_finish_reason?: string | null;
  sb_output_tokens?: number | null;
}

export interface MidDebateForfeitFinding {
  side: 'DEFENDER' | 'CHALLENGER';
  stage: string;
  prior_round: string;
  prior_concession_quote: string;
  later_round: string;
  later_reliance_quote: string;
  enforcer_seat: string;
  enforcer_why: string;
  oversight_seat: string;
  oversight_why: string;
}

/** One enforcer confirmed that a side rested again on what it took back; the other did not. It concedes nothing. */
export interface StepAgainDisputed {
  side: 'DEFENDER' | 'CHALLENGER';
  stage: string;
  prior_kind: 'WITHDRAWAL' | 'CONCESSION';
  prior_round: string;
  prior_quote: string;
  later_round: string;
  later_quote: string;
  confirmed_by: string;
  /** The answers of the Central Enforcer and of Final Oversight, as the judges' report prints them. */
  first: string;
  second: string;
}

export interface MidDebateForfeitRecord {
  offending_sides: Array<'DEFENDER' | 'CHALLENGER'>;
  stage: string;
  framework_verdict: 'BROKEN' | 'HELD' | 'PARTIAL';
  outcome: 'CHALLENGER PREVAILS' | 'DEFENDER PREVAILS' | 'UNDERDETERMINED';
  panel_split: 'FORFEIT (CONCEDED GROUND)' | 'FORFEIT (BOTH SIDES)';
  findings: MidDebateForfeitFinding[];
  at: string;
}

export interface JudgeSeatOutcome {
  seat: string;
  pool_seat?: string;
  fam: ProviderFamily;
  api_model: string;
  role: 'panel' | 'reserve' | 'alternate' | 'r2_alternate';
  raw_text: string;
  /** Wave S (`BUG-TS16-6` / Claude `WALL-15279 B1`): mirrors post-recompute `framework_verdict` on checkpoint outcomes. */
  verdict_tag?: string;
  framework_verdict: string;
  defense_standing: string;
  challenge_standing: string;
  conceded_links: number;
  challenger_conceded_links: number;
  engine_result_word?: string | null;
  finish_reason?: string | null;
  conceded_split?: Record<string, unknown> | null;
  drv_items: CureRuleItemLike[];
  drv_uncured: number;
  cure_skipped_trial_only: boolean;
  cure_llm_called: boolean;
  fum_called: boolean;
  removed: boolean;
  parse_failed?: boolean;
  /** Wave B (`WALL-14658 (a)`): exact stage name on post-parse provider/transport failure (e.g. `ALT_CURE`, `ALT_ENFORCE`). */
  failed_stage?: string | null;
  removed_reason?: string | null;
  audit_marks?: string[];
  verdict_raw_before_cure?: string | null;
  /** Wave BH (`Ruling 176` / `Ruling 179`): first-read standing captured before Send-Back/Gate/pkgRCD recompute. */
  first_read_standing?: {
    framework_verdict: string;
    defense_standing: string;
    challenge_standing: string;
    conceded_links: number;
    challenger_conceded_links: number;
  } | null;
  conversation_messages?: Array<{ role: string; content: string }>;
  sb_items?: Array<Record<string, unknown>>;
  gate_items?: Array<Record<string, unknown>>;
  /** Wave BJ (`v0.73.0`): atomic structured Verdict Ledger and pure derived outcome. */
  verdict_ledger?: VerdictLedger | null;
  derived_outcome?: DerivedSeatOutcome | null;
  /** Wave BJ Hotfix 1 (`v0.73.1`): decoupled Step-2 defects pending retry in a fresh `720s` step + preserved retry raw text. */
  step2_pending_defects?: LedgerDefect[] | null;
  step2_retry_raw_text?: string | null;
  /** The whole reply as the judge gave it, where code set a closing mark right (Wall 18700 A). */
  raw_reply_as_given?: string;
  retry_reply_as_given?: string;
  /** Step 2 (`WALL-16719` / `WALL-16732`): Phase I Statement parsed & retried independently (never disqualifies or alters grades). */
  judge_statement?: JudgeStatementEntry[] | null;
  statement_defects?: StatementDefect[] | null;
  statement_retry_used?: boolean;
  statement_retry_raw_text?: string | null;
  /** Draft 11 Slice (b): Phase II two-call, V1..V5 violations, and S7 judge record fields. */
  phase2_call1_ack?: JudgeAcknowledgmentItem[] | null;
  phase2_call1_ack_missing?: number[];
  phase2_call1_ack_defects?: AcknowledgmentDefect[];
  phase2_call1_sendback_pass?: number;
  phase2_call1_pending_faults?: string[];
  phase2_unresolved_step2_defects?: LedgerDefect[] | null;
  phase2_violations?: Phase2ViolationStatement[];
  phase2_judge_record?: string | null;
  /** Temporary Layer-Justified Judge Statements (Draft 3 + WALL-17171), isolated per judge seat. */
  temp_layer_statements?: TempLayerStatementSeatReport | null;
  /** Single per-ID missing-layers/`links` send-back report (`layers_rule_w1_d4.md`, strictly vote-preserving). */
  layers_sendback?: JudgeLayersSendBackReport | null;
  /** Judges' left-out-layers consequence (`WALL-17653`, default OFF): whole-debate second judging & non-count fields. */
  second_judging_used?: boolean;
  first_judging_sheet?: string | null;
  not_counted_missing_layers?: boolean;
  not_counted_missing_layers_line?: string | null;
  /** The judge's statement of its result, given with a reconsideration reply; taken where a grade changed. */
  recon_result_statement?: string;
  /** A grade of that reply was in the end not entered, so the statement speaks of another grade. */
  recon_result_statement_older?: boolean;
  /** The approved grounds that this judge was shown, each once: link, kind and line. */
  approved_grounds_shown?: string[];
  layers_sendback_held?: boolean;
  /** Unfinished sheet (`WALL-18227`, default OFF): the one further ask for ungraded items, and its result. */
  unfinished_sheet?: UnfinishedSheetReport | null;
  not_counted_unfinished_sheet?: boolean;
  not_counted_unfinished_sheet_line?: string | null;
  /** Second judging stopped before its layers send-back so that the unfinished sheet is asked for in its own step. */
  second_judging_tail_pending?: boolean;
  /** Sheet in parts (`JUDGE_SHEET_IN_PARTS_ENABLED`, default OFF): the parts asked for so far. Gone once the sheet is joined. */
  sheet_parts?: SheetPartsState | null;
  /** The same for a second judging, whose first sheet stays on this outcome until the second is joined. */
  second_sheet_parts?: {
    state: SheetPartsState;
    statement: JudgeStatementEntry[];
    acknowledgment: JudgeAcknowledgmentItem[];
  } | null;
  /** This sheet was joined from parts: a fault is sent back for the items at fault alone. */
  sheet_given_in_parts?: boolean;
  /** Commit 7 (`exit_interview_w1_d3.md`): post-verdict judge exit interview record (never alters votes/grades). */
  exit_interview?: JudgeExitInterviewRecord | null;
}

export interface UnfinishedSheetReport {
  /**
   * `RETRY_CALL`: the first call gave no reply and is made once more in a further step. `DONE`: asked, no more asks.
   * `ASKED_IN_PARTS`: the one further ask was made for a part of the sheet; the sheet is not counted, with no call.
   */
  status: 'RETRY_CALL' | 'DONE' | 'ASKED_IN_PARTS';
  asked_ids: string[];
  filled_ids: string[];
  still_missing_ids: string[];
  call_error?: string | null;
  reply_note?: string | null;
  raw_reply?: string | null;
}

export interface CallCostEntry {
  stage: string;
  seat: string;
  model: string;
  prompt_tokens: number;
  completion_tokens: number;
  cost_usd: number | null;
  /** Live `record_debate_row_tokens` `p_calls` fields (`Panel Tokens` contract). */
  n?: string;
  k?: string | number;
  m?: string;
  f?: string;
  i?: number;
  o?: number;
  cr?: number;
  w5?: number;
  w1?: number;
  ov?: number | boolean;
  b?: number | null;
  t?: number;
  usd?: number | null;
  /** Wave AN v4 (`WALL-15725 T4`): explicit `false` on timed-out/errored unpriced calls (`s30`). */
  priced?: boolean;
  response_id?: string | null;
  /** Wave D (`WALL-14745 P4`): per-call latency, xAI/provider reasoning tokens, and sent `x-grok-conv-id`. */
  elapsed_ms?: number | null;
  reasoning_tokens?: number | null;
  grok_conv_id?: string | null;
  /** Wave M (`WALL-15067 P4` / `B2`): provider `finish_reason` persisted in `debate_results.call_costs`. */
  finish_reason?: string | null;
  /** Wave AN (`BUG-R34-5`): timeout/provider-error message persisted in `call_costs` (`s30` transparency). */
  error?: string | null;
  /** A row written after the step for a try that had none. It is money only: no seat counts as used by it. */
  failed_try?: true;
}

export interface EnforcerLogEntry {
  run_token: string;
  seat: string;
  rule: string;
  item: string;
  cure_status: string | null;
  cure_reason: string;
  seat_role?: string | null;
  judge_model?: string | null;
  kind?: string;
  flagged_line?: string | null;
  prompt_sent?: string | null;
  full_reply?: string | null;
  /** Optional MD5 of full uncut `prompt_sent` for compare-before-cut deduplication (stripped before DB write). */
  prompt_sent_full_md5?: string | null;
  /** Optional MD5 of full uncut `full_reply` for compare-before-cut deduplication (stripped before DB write). */
  full_reply_full_md5?: string | null;
  response_line?: string | null;
  reply_error?: string | null;
  at?: string | null;
}

export interface GroundingFullData {
  checked: number;
  matches: number;
  not_checked: number;
  items: Array<Record<string, unknown>>;
  synthesis?: {
    checked: number;
    matches: number;
    bad: number;
    verdict_phrases: string[];
    checks?: string[];
    /** Wave D (`WALL-14742 B7`): non-matching synthesis citation items for audit traceability. */
    items?: Array<Record<string, unknown>>;
  };
  l2?: {
    words_fetched: number;
    lexicon_fetched: number;
    counts_checked: number;
    unbound_cr4?: number;
    unbound_dr4?: number;
    items?: Array<Record<string, unknown>>;
  };
  citation_check?: Record<string, unknown>;
}

export interface EnforcerStateData {
  cec_log: EnforcerLogEntry[];
  jcc_log: EnforcerLogEntry[];
  acx_log: EnforcerLogEntry[];
  press_checks: Array<Record<string, unknown>>;
  m524_vq: string[];
  sb_items: Array<Record<string, unknown>>;
  alt_tried: Array<Record<string, unknown>>;
  drv_removed: Array<Record<string, unknown>>;
  review_notes: string[];
}

export interface PanelMetaData {
  prompts_sent: Array<{ seat: string; stage: string; text: string }>;
  panel_effective: string[];
  panel_expected: string[];
  pass_count: number;
  alt_needed: boolean;
  panel_failed: string | null;
  derived_outcome: {
    panel_verdict: string;
    outcome: string;
    panel_split?: string;
    judged_by?: string[];
  } | null;
}

export interface EnforcersPartialState {
  stage_prefix: string;
  phase:
    | 'ks3_done'
    | 'primer_done'
    | 'batches_done'
    | 'retries_done'
    | 'format_retry_done'
    | 'primary_done'
    | 'oversight_done';
  primary_seat_used?: string | null;
  batch_responses?: Array<{ text: string; finish_reason: string | null }>;
  je_rows?: EnforcerLogEntry[];
  disagreements?: Array<Record<string, unknown>>;
  retry_built_batches?: Array<Record<string, unknown>>;
  retry_envelopes?: Array<{ choices: Array<{ message: { content: string }; finish_reason: string }> }>;
  held_by_es2?: string[];
  seat_sb_map?: Record<string, Array<Record<string, unknown>>>;
}

export interface ActiveAlternatePassState {
  pass_num: 1 | 2 | 3;
  role: 'alternate' | 'r2_alternate';
  stage_name: 'ALTERNATE_PASS_1' | 'ALTERNATE_PASS_2' | 'ALTERNATE_PASS_3';
  pool: Array<{ seat: string; pe: PostureExchange | null }>;
  outcomes: JudgeSeatOutcome[];
  cure_prompts?: Record<string, string>;
  fum_seats?: string[];
  enforcers_partial?: EnforcersPartialState | null;
  pending_sb: PendingSendbackSeatResult[];
  pending_late: PendingLateGateSeat[];
  completed_sub_stages?: string[];
  /** Wave BJ Hotfix 1 (`v0.73.1`) + Step 2 Rev 5 (`Q2`) + Slice (b) Rev 2 (`Item 2` two-call alternates). */
  wave_bj_phase?:
    | 'ALT_CALL1_A4'
    | 'ALT_CALL1_V2'
    | 'ALT_CALL2'
    | 'STEP2_DONE'
    | 'ALT_P6_DONE'
    | 'ALT_V2'
    | 'ALT_LAYERS_SENDBACK_DONE'
    | 'ALT_SECOND_TAIL'
    | 'ALT_LAYERS_DONE'
    | 'STMT_DONE'
    | 'RECON_DONE'
    | null;
  wave_bj_recon_replies?: Record<string, ReconsiderationReply[]>;
  wave_bj_blind_majority_disagreed?: string[];
}

export interface DebateCheckpoint {
  schema_version: string;
  run_token: string;
  created_at?: string;
  stage_cursor: StageId;
  completed_stages: StageId[];
  request: DebateRequestInput;
  flags: Rev45Flags;
  topic_gate_ok: boolean;
  model_catalog: ModelSeatConfig[];
  judge_order: string[];
  judge_order_version?: number | null;
  judge_order_panel?: string[];
  judge_order_alternate?: string[];
  posture_accepted: Record<string, boolean>;
  posture_exchanges?: Record<string, PostureExchange>;
  /** Wave AJ (`W-AJ-7`): isolated Enforcer posture exchanges (`sol62`, `ergo`) -- never mixed into `posture_accepted` (ASK 608). */
  enforcer_posture_exchanges?: Record<string, PostureExchange>;
  /** Reader Posture Draft 6 (`WALL-17342 #2`): isolated backup Dashboard reader posture exchange (`btd_backup` only). */
  reader_posture_exchanges?: Record<string, PostureExchange>;
  /** Debater & Synthesis Writer Posture (`WALL-17467 #1`, `312be9ebf`): isolated signed posture exchanges (never mixed into `posture_accepted` or `conversation_history`). */
  debater_posture_exchanges?: {
    defender?: PostureExchange;
    challenger?: PostureExchange;
  };
  synthesis_posture_exchange?: PostureExchange | null;
  /** Stored warnings when Defender, Challenger, or Synthesis Writer did not sign posture (`WALL-17467 #1`). */
  posture_warnings?: string[];
  /** Stored stage-level warnings (e.g. missing four-layer rule anchor warnings per `WALL-17539 #3`). */
  warnings?: string[];
  seats: ResolvedSeats | null;
  arsenal: GuardedArsenalPayload | null;
  arsenal_raw?: ArsenalRawData | null;
  conversation_history?: {
    defender: Array<{ role: string; content: string }>;
    challenger: Array<{ role: string; content: string }>;
    defender_opening_user?: string;
    challenger_opening_user?: string;
  };
  rounds: DebateRoundsMap;
  round_records: RoundRecord[];
  pending_round_retry?: PendingRoundRetry | null;
  /** The sums of the fixed prompts this debate began with (core/prompt_lock.ts). */
  prompt_lock?: PromptLockRecord | null;
  /** The round whose keystone line goes back to its side; then `next_stage`. Only with KEYSTONE_FROZEN_ENABLED. */
  pending_keystone_line?: {
    round_key: RoundKey;
    next_stage: StageId;
    /** Round 1: it was sent back for its mark or its one sentence. */
    chain_sent?: boolean;
    /** Round 1: it was sent back because its keystone did not answer the topic. */
    topic_sent?: boolean;
  } | null;
  keystone_lines?: KeystoneLineRecord[];
  /** The two keystone readers sign once; their later readings go on from it. */
  verse_sheets: Record<string, Array<{ book: string; chapter: number; verse: number; text: string }>>;
  l2_sheets?: Record<string, string>;
  /** Wave AG (`Item 9`): Amazon Ergo 1.0 transcript-only mid-debate grants/withdrawals backfill after R2 & R3. */
  mid_debate_grants?: MidDebateGrantsCheckpoint | null;
  synthesis: string | null;
  grounding_summary: {
    citations_found: number;
    defender_new_verses_audit: string | null;
    l2_words_checked: number;
  } | null;
  grounding_full?: GroundingFullData | null;
  close_enforcer: {
    skipped: boolean;
    why: string;
    confirmed: unknown[];
    reversed?: unknown[];
    rows: unknown[];
    no_answer: unknown[];
    errors: unknown[];
    model?: string | null;
    model2?: string | null;
  } | null;
  close_enforcer_partial?: Record<string, unknown> | null;
  assume_check: {
    skipped: boolean;
    advisory_only: boolean;
    both_not_stated: Array<{ side: 'DEFENDER' | 'CHALLENGER'; premise_num: number; fact: string; names?: string[] }>;
    press_checks?: Array<Record<string, unknown>>;
    m524_vq?: string[];
  } | null;
  enforcer_state?: EnforcerStateData | null;
  panel_prompts: Array<{ seat: string; fam: ProviderFamily; api_model: string; messages: Array<{ role: string; content: string }> }>;
  /** Wave BJ (`v0.73.0`): shared canonical checklist and 1x blind Central Enforcer reference table. */
  canonical_checklist?: CanonicalChecklist | null;
  central_enforcer_ref?: EnforcerReferenceTable | null;
  /** The last dashboard reading made beside the steps after the last close, held apart; only `stageAfterCloses` reads it. */
  early_last_reading?: { cursor: StageId; changes: Changes };
  /** The reading of the Central Enforcer made beside the judges' sheets, held apart; only `stageEnforcers` reads it. */
  early_central_enforcer?: { seat: string; prompt: string; changes: Changes | null } | null;
  /** Bad Testimony Dashboard offline plumbing state (Part A Positions + Part B Testimony + Sign-Offs; zero verdict authority). */
  bad_testimony_dashboard?: BadTestimonyDashboardState | null;
  /** Wave BJ Hotfix 1 (`v0.73.1`): single-LLM-phase checkpointing inside `stageSendbackRereadGate` (`RECON_DONE`). */
  wave_bj_phase?: 'RECON_DONE' | null;
  /** The step that follows `PANEL_OVERRIDE_CHECK`. */
  override_check_resume?: StageId;
  /** Draft 11 Slice (b): Call 1 send-back pass counter (`1` = A4 pass, `2` = V2 violation pass). */
  phase2_call1_pass?: 1 | 2 | null;
  wave_bj_recon_replies?: Record<string, ReconsiderationReply[]>;
  wave_bj_blind_majority_disagreed?: string[];
  panel_meta?: PanelMetaData | null;
  l2chk_block?: string | null;
  qr_result: {
    ran: boolean;
    summary: string;
    qa_text?: string;
    agree_pairs?: Array<Record<string, unknown>>;
    record_payload?: Record<string, unknown>;
  } | null;
  early_alternate?: EarlyAlternateRecord | null;
  judge_contradiction_confirmed?: Array<Record<string, unknown>>;
  panel_judgments: JudgeSeatOutcome[];
  /** Every whole reply of a judge that lost its seat over its sheet (Wall 18698 B 3). */
  removed_judge_replies?: Array<{ seat: string; model: string; stage: string; reason: string; first_reply: string; last_reply: string | null; at: string }>;
  pending_panel_sub?: PendingPanelSub | null;
  pending_sendback_results?: PendingSendbackSeatResult[] | null;
  pending_late_gate?: PendingLateGateSeat[] | null;
  panel_substitution: {
    slot: number;
    failed_seat: string;
    substitute: string;
    reason: string;
    failure_kind?: string;
    detail?: string;
    at?: string;
    http_status?: number | null;
    body_chars?: number | null;
    retried?: boolean;
  } | null;
  alt1_judgments: JudgeSeatOutcome[];
  alt2_judgments: JudgeSeatOutcome[];
  alt3_judgments?: JudgeSeatOutcome[];
  active_alt_pass?: ActiveAlternatePassState | null;
  alt_retry_used?: Record<string, boolean>;
  enforcer_seats_used?: string[];
  /** Wave BD (`v0.66.0`): checkpointed mid-stage state for multi-step `ENFORCERS` resume under Vercel 800s ceiling. */
  enforcers_partial?: EnforcersPartialState | null;
  enforcer_log: EnforcerLogEntry[];
  sendback_summary: {
    assume_injected: boolean;
    assume_silence_exempt: boolean;
    items_sent: number;
  } | null;
  contradiction_checked: boolean;
  factual_appeal_results: JudgeFactualAppealResult[];
  score_result: ScorePanelResult | null;
  /** Commit 7 (`exit_interview_w1_d3.md`): post-verdict judge exit interview summary/notice. */
  exit_interview?: DebateExitInterviewSummary | null;
  call_costs: CallCostEntry[];
  /** Wave D (`WALL-14745 P4`): per-stage wall-clock timing map keyed by StageId. */
  stage_times?: Record<string, { started_at: string; finished_at: string; elapsed_ms: number }>;
  debate_id: string | number | null;
  save_failed: boolean;
  drive_config?: { folder_id: string; enabled?: boolean } | null;
  drive_file_id: string | null;
  drive_file_name: string | null;
  /** Wave AL (`W-AL-1`): confirmed live mid-debate conceded-ground forfeit record (short-circuits to PERSIST_AND_DRIVE). */
  mid_debate_forfeit?: MidDebateForfeitRecord | null;
  /** With the check on a step taken back: what one enforcer alone confirmed (Wall 20291 C 5). */
  step_again_disputed?: StepAgainDisputed[];
  salvage_written: boolean;
  done: boolean;
  /** Wave AM (`BUG-R33-13`): true when `debate_checkpoints.status === 'cancelled'` stopped execution cleanly. */
  cancelled?: boolean;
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
  timeout_ms?: number;
  /** Wave K (`v0.20.0`): optional per-call SSE idle-chunk watchdog timeout in ms (defaults to 120_000 on streaming families). */
  idle_timeout_ms?: number;
  /** Wave J v2 (`WALL-14903 F1`): hard epoch-ms deadline for the enclosing serverless step; bounds fetch timeout and retry sleeps. */
  stepDeadlineMs?: number;
  cache_key?: string | null;
  conv_id?: string | null;
  extra_body?: Record<string, unknown>;
  /** Told of each try that failed, so that it gets its cost row (orchestrator/failed_tries.ts). It is never sent. */
  onFailedTry?: (t: FailedTry) => void;
}

/** One failed try of a model call; `json` holds what the provider sent with it, with its usage where it sent any. */
export interface FailedTry {
  error: string;
  elapsed_ms: number;
  json?: Record<string, unknown>;
  retried?: boolean;
}

export interface LlmCallResponse {
  text: string;
  raw?: Record<string, unknown>;
  prompt_tokens?: number;
  completion_tokens?: number;
  cache_read_tokens?: number;
  cache_write_tokens?: number;
  cache_write_1h_tokens?: number;
  cache_write_5m_tokens?: number;
  thoughts_tokens?: number;
  cost_usd?: number;
  billed_cost_usd?: number | null;
  finish_reason?: string | null;
  normalized_finish_reason?: string | null;
  response_id?: string | null;
  created_epoch?: number | null;
  call_cost?: CallCostEntry;
}

export interface LlmTransport {
  call(req: LlmCallRequest): Promise<LlmCallResponse>;
}

export interface VerseRef {
  book: string;
  chapter: number;
  verse: number;
}

export interface VerseRow extends VerseRef {
  text: string;
}

export interface DbTransport {
  readJudgeOrder(): Promise<string[]>;
  readJudgeOrderDetailed?(): Promise<{ version?: number; panel: string[]; alternate: string[] }>;
  readActiveModels(): Promise<ModelSeatConfig[]>;
  checkTopicGate(
    topic: string,
    opts?: { override_id?: number | string | null; run_token?: string; regrade?: boolean },
  ): Promise<{ ok: boolean; reason?: string }>;
  readGuardedArsenal(topic: string): Promise<{
    guards: GuardRowLike[];
    conclusions: Array<{
      id?: number | string;
      title?: string;
      summary?: string;
      status?: string;
      kind?: string;
      content?: string;
      layer?: string;
      source_tag?: string;
      whole?: boolean;
    }>;
    tensions: Array<{
      id?: number | string;
      title?: string;
      item?: string;
      status?: string;
      anchor_verse?: string;
    }>;
    sight_links?: Array<Record<string, unknown>>;
  }>;
  readVersesForTopic(topic: string, roundKey: string): Promise<VerseRow[]>;
  readVersesByRefs?(refs: VerseRef[]): Promise<VerseRow[]>;
  /** Wave B v3 (`WALL-14695 (c)`): searches `kjv_verses` by `(book, text.ilike.pattern)` matching live n8n `Find Words` so mismatched quotes emit `WORDS ARE AT <ref>` vs `WORDING NOT FOUND IN <book>`. */
  searchKjvVersesByBookPatterns?(queries: Array<{ book: string; pattern: string }>): Promise<VerseRow[]>;
  readOriginalWords?(refs: VerseRef[]): Promise<Array<Record<string, unknown>>>;
  readKjvWordMap?(refs: VerseRef[]): Promise<Array<Record<string, unknown>>>;
  readLexiconWords?(strongs: string[]): Promise<Array<Record<string, unknown>>>;
  /** Every rendering the KJV text gives each Hebrew or Greek number, with counts (`kjv_word_map`). */
  readKjvRenderings?(strongs: string[]): Promise<Array<Record<string, unknown>>>;
  readStrongCounts?(strongs: string[]): Promise<Array<Record<string, unknown>>>;
  readSightLinks?(ids: number[], limit?: number): Promise<Array<Record<string, unknown>>>;
  readModelPrices?(): Promise<Array<Record<string, unknown>>>;
  /** Wave BE (`BUG-TS52-4`): reads exact stored `debate_results.run_cost_usd` after `record_debate_row_tokens` (which returns updated row count integer) so Drive transcript total matches DB 1:1. */
  readRunCostUsd?(runToken: string): Promise<number | null>;
  readRegradeSource(runToken: string): Promise<{
    rounds: DebateRoundsMap;
    judgments: JudgeSeatOutcome[];
  } | null>;
  recordDebateRow(payload: Record<string, unknown>): Promise<{
    debate_id: string | number;
    ok?: boolean;
    existing?: boolean;
    salvage_replaced?: boolean;
  }>;
  /** Wave B (`BUG-TS4-8`, v2 `WALL-14689` `(c)`): updates post-panel `debate_results` columns (chain marks, `conceded_split`, `independent_verdict_raw`, `judge_model`, final `review_notes`) when `debate_id` was created at `EARLY_SAVE`. Leaves `citation_block` solely to `derive_debate_outcome`. */
  updateDebateRowPostPanel?(payload: {
    p_debate_id: string | number;
    p_defender_chain_mark: string | null;
    p_challenger_chain_mark: string | null;
    p_conceded_split: Record<string, unknown> | null;
    p_independent_verdict_raw: string | null;
    p_judge_model: string | null;
    p_review_notes: string | null;
  }): Promise<Record<string, unknown> | void>;
  recordDebateRowTokens(payload: Record<string, unknown>): Promise<Record<string, unknown> | void>;
  recordDebateJudgment(payload: Record<string, unknown>): Promise<Record<string, unknown> | void>;
  recordPanelSubstitution(payload: Record<string, unknown>): Promise<Record<string, unknown> | void>;
  recordPanelAlternates(payload: Record<string, unknown>): Promise<Record<string, unknown> | void>;
  recordEarlyAlternate?(payload: Record<string, unknown>): Promise<Record<string, unknown> | void>;
  getEarlyAlternate?(runToken: string): Promise<Record<string, unknown> | null>;
  recordQuestionRound?(payload: Record<string, unknown>): Promise<Record<string, unknown> | void>;
  recordEnforcerLog(rows: EnforcerLogEntry[]): Promise<void>;
  recordEnforcerLogBatch?(payload: {
    p_debate_id: string | number;
    p_run_token: string;
    p_rows: EnforcerLogEntry[];
  }): Promise<Record<string, unknown> | void>;
  deriveDebateOutcome(payload: Record<string, unknown>): Promise<{
    panel_verdict: string;
    outcome: string;
    written?: boolean;
    panel_split?: string;
    judged_by?: string[];
  }>;
  recordReplayJudgments(payload: Record<string, unknown>): Promise<void>;
  markGradingFailed?(payload: Record<string, unknown>): Promise<void>;
  recordDebateError?(payload: Record<string, unknown>): Promise<Record<string, unknown> | void>;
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
  /** Wave AM (`BUG-R33-13`): optional live DB status probe for cancel-overwrite guards. */
  readStatus?(runToken: string): Promise<string | null>;
  isCancelled?(runToken: string): Promise<boolean>;
  /** Called before a debate is marked as failed: from then on each read and write has one short try. */
  beginLastWord?(): void;
}

export interface OrchestratorTransports {
  db: DbTransport;
  llm: LlmTransport;
  drive: DriveTransport;
  checkpoints?: CheckpointStore;
}
