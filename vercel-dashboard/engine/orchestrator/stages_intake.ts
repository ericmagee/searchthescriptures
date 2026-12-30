import {
  checkReaderPostureReply,
  getEffectiveReaderPosturePrompt,
  READER_POSTURE_ACCEPT_LINE,
  resolveBadTestimonyDashboardConfig,
} from '../core/bad_testimony_dashboard.ts';
import { filterActiveGuards } from '../core/round_audit.ts';
import {
  checkDebaterPostureReply,
  checkWriterPostureReply,
  DEBATER_POSTURE_ACCEPT_LINE,
  recordRolePostureFallbackWarning,
  WRITER_POSTURE_ACCEPT_LINE,
  WRITER_POSTURE_PROMPT,
} from '../core/debater_posture.ts';
import { addedTextsOf } from '../core/debater_added_texts.ts';
import { displaySeatName } from '../core/model_display_names.ts';
import {
  buildPostureReturnPrompt,
  checkPostureReply,
  formatArsenalBlocks,
} from '../prompts/intake_prompts.ts';
import {
  buildPanelPosturePrompt,
  checkEnforcerPostureReply,
  ENFORCER_POSTURE_ACCEPT_LINE,
  ENFORCER_POSTURE_PROMPT,
  PANEL_POSTURE_PROMPT,
} from '../prompts/panel_prompts.ts';
import { formatUnsupportedSeatReason, isHttp402BillingError, toCallCostEntry } from './transports.ts';
import type {
  CallCostEntry,
  DebateCheckpoint,
  EnforcerLogEntry,
  ModelSeatConfig,
  OrchestratorTransports,
  PostureExchange,
  Rev45Flags,
} from './types.ts';

export const DEFAULT_REV45_FLAGS: Rev45Flags = {
  cure_trial_resend: false,
  layb_resend: false,
  assume_enforce: false,
  ply_resend: false,
  close_enforcer_llm: true, // Rev 45 v2 (WALL-14391): Trim B dropped, Close Enforcer active by default
  lazy_accept: true,
  enable_qr: false,
  enableFactualAppeal: false,
  regrade: false,
  regrade_dry: false,
};

const JUDGE_EXCLUDED_SEATS = new Set(['qwen', 'mimo']);
export const SYNTHESIS_SEAT_NAME = 'ember11';
/** Wave BJ Hotfix 5 v0.73.5 (2026-12-20 19:24 CST): unified 8-seat Enforcer primary, Copy 2/oversight, and failover priority roster (`sol62` #1 Primary Enforcer, `ember11` #2 Backup/Oversight Enforcer, `helium` slot 3; `deepseek` & `qwen4max` excluded; `grok` last). */
export const PRIMARY_ENFORCER_ROSTER = ['sol62', 'ember11', 'helium', 'ergo', 'spark', 'minimax4', 'neon', 'grok'] as const;
/** Wave BJ Hotfix 5 v0.73.5 (2026-12-20 19:24 CST): Enforcer Copy 2/oversight and failover priority roster (`sol62` primary, `ember11` backup/oversight; `grok` last). */
export const BACKUP_ENFORCER_ROSTER = PRIMARY_ENFORCER_ROSTER;
const DEBATER_SEAT_ALIAS: Readonly<Record<string, string>> = {
  claude: 'claude_synthesis',
  deepseek: 'deepseek_debate',
};
/** Live `Init Seats L129` `ALT_MODELS` fallback metadata table. */
export const ALT_MODELS: Readonly<Record<string, { api_model: string; family: string; max_tokens: number }>> = {
  alt_minimax31: { api_model: 'minimax/minimax-m3.1-flash', family: 'minimax', max_tokens: 64000 },
  alt_minimax3: { api_model: 'minimax/minimax-m3', family: 'minimax', max_tokens: 64000 },
};

function normalizeApiModelId(model: string): string {
  return String(model || '')
    .trim()
    .toLowerCase()
    .replace(/^[a-z0-9._-]+\//, '')
    .replace(/\./g, '-');
}

function toDirectAnthropicId(model: string): string {
  const x = String(model || '').trim();
  return /^anthropic\//i.test(x) ? x.slice(10).replace(/\./g, '-') : x;
}

function isValidDirectAnthropicId(id: string): boolean {
  return /^claude-(?:opus|sonnet|fable|mythos)-\d+(?:-\d+)?$/i.test(String(id || ''));
}

function isDisallowedDebater(engine: string, fam: string): string | null {
  const e = String(engine || '').trim().toLowerCase();
  const f = String(fam || '').trim().toLowerCase();
  if (e === 'qualify_alternate') return 'qualify_alternate';
  if (e.includes('deepseek') || f.includes('deepseek')) return 'deepseek';
  // Rev 48.1 (`BB-6997`): `minimax4` is explicitly ALLOWED as a debater; all other minimax* remain barred.
  if (e !== 'minimax4' && (e.includes('minimax') || f.includes('minimax'))) return 'minimax';
  return null;
}

const REGRADE_RUN_TOKEN_RE = /^ODV1-[a-z0-9]+-[a-z0-9]{8}$/i;
const FENCE_OVERRIDE_UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function applyDebaterMaxTokensFloor(m: ModelSeatConfig): ModelSeatConfig {
  const base = Number(m.max_tokens || 0);
  if (m.fam === 'anthropic') return { ...m, max_tokens: Math.max(base, 6000) };
  return m;
}

function applyJudgeMaxTokensFloor(m: ModelSeatConfig): ModelSeatConfig {
  const base = Number(m.max_tokens || 0);
  const floor = m.fam === 'anthropic' ? 6000 : 4000;
  return { ...m, max_tokens: Math.max(base, floor) };
}

/**
 * Stage 1 (`INIT_SEATS`): validates debater profiles and families, live `Init Seats` input guards
 * (`regrade_run_token`, `regrade_dry`, `rulebook`, `fence_override_id`, `qualify_alternate`,
 * `accept_probe`), allows `minimax4` (Rev 48.1) while refusing other `minimax*`/`deepseek*` or
 * dual `oracle` profiles, and locks Rev 45 v2 / Rev 50 flags.
 */
export function stageInitSeats(cp: DebateCheckpoint): DebateCheckpoint {
  const req = cp.request as DebateCheckpoint['request'] & Record<string, unknown>;
  const { topic, defender, challenger } = cp.request;
  const rt = ` run_token=${cp.run_token}`;
  const failInit = (msg: string): never => {
    throw new Error(`ORACLE_DEBATE_V1 Init refused: ${msg}${rt}`);
  };

  // Live Init Seats L2-11, L56-63 input validation guards
  const rawRg = req.regrade_run_token;
  const rgToken = rawRg === undefined || rawRg === null || rawRg === '' ? null : String(rawRg).trim();
  if (rgToken !== null && !REGRADE_RUN_TOKEN_RE.test(rgToken)) {
    failInit(`regrade_run_token "${rgToken}" is not an ODV1 run token.`);
  }
  if (req.regrade_dry !== undefined && req.regrade_dry !== null && typeof req.regrade_dry !== 'boolean') {
    failInit('regrade_dry must be true or false.');
  }
  const regradeDry = req.regrade_dry === true || cp.request.flags?.regrade_dry === true;
  if (regradeDry && !rgToken) {
    failInit('regrade_dry needs regrade_run_token.');
  }
  const rawRb = req.rulebook;
  const rulebook = rawRb === undefined || rawRb === null || rawRb === '' ? 'current' : String(rawRb).trim().toLowerCase();
  if (rulebook !== 'current' && rulebook !== 'draft' && rulebook !== 'chain') {
    failInit(`rulebook "${rulebook}" is not current, draft or chain.`);
  }
  if (rulebook !== 'current' && !regradeDry) {
    failInit(`the ${rulebook} rulebook runs only in a dry regrade.`);
  }
  const rawFo = req.fence_override_id;
  const fenceOverride = rawFo === undefined || rawFo === null || rawFo === '' ? null : String(rawFo).trim();
  if (fenceOverride !== null && !FENCE_OVERRIDE_UUID_RE.test(fenceOverride)) {
    failInit(`fence_override_id "${fenceOverride.slice(0, 60)}" is not an override id.`);
  }
  const rawQa = req.qualify_alternate;
  if (rawQa !== undefined && rawQa !== null && String(rawQa).trim() !== '') {
    failInit('qualify_alternate is refused: MiniMax is out of debating, judging and the panel (operator 21:24 CST 11-18).');
  }
  if (req.accept_probe !== undefined && req.accept_probe !== null && typeof req.accept_probe !== 'boolean') {
    failInit('accept_probe must be true or false.');
  }
  if (req.accept_probe === true) {
    failInit('accept_probe is retired: the agreement runs on every debate (posture v5).');
  }

  if (!String(topic || '').trim()) {
    throw new Error('INIT_SEATS: topic is required');
  }
  const defEngine = String(defender.engine || '').trim().toLowerCase();
  const chalEngine = String(challenger.engine || '').trim().toLowerCase();
  const defProfile = String(defender.profile || '').trim().toLowerCase() as DebateCheckpoint['request']['defender']['profile'];
  const chalProfile = String(challenger.profile || '').trim().toLowerCase() as DebateCheckpoint['request']['challenger']['profile'];
  if (defProfile !== 'oracle' && defProfile !== 'plain') {
    failInit(`defender profile "${defProfile}" is neither oracle nor plain.`);
  }
  if (chalProfile !== 'oracle' && chalProfile !== 'plain') {
    failInit(`challenger profile "${chalProfile}" is neither oracle nor plain.`);
  }
  if (defProfile === 'oracle' && chalProfile === 'oracle') {
    throw new Error('INIT_SEATS: cannot assign oracle profile to both defender and challenger');
  }
  // A new debate is never plain against plain. A regrade of a stored debate keeps the sides it had.
  if (!rgToken && defProfile !== 'oracle' && chalProfile !== 'oracle') {
    failInit('one side must be The Oracle.');
  }
  const defBan = isDisallowedDebater(defEngine, defender.fam || '');
  if (defBan) {
    throw new Error(`INIT_SEATS: debater engine/family "${defBan}" is barred`);
  }
  const chalBan = isDisallowedDebater(chalEngine, challenger.fam || '');
  if (chalBan) {
    throw new Error(`INIT_SEATS: debater engine/family "${chalBan}" is barred`);
  }

  return {
    ...cp,
    request: {
      ...cp.request,
      defender: { ...defender, engine: defEngine || defender.engine, profile: defProfile || defender.profile },
      challenger: { ...challenger, engine: chalEngine || challenger.engine, profile: chalProfile || challenger.profile },
    },
    flags: {
      ...DEFAULT_REV45_FLAGS,
      ...(cp.request.flags || {}),
      regrade: Boolean(rgToken || cp.request.flags?.regrade),
      regrade_dry: regradeDry,
    },
    stage_cursor: 'PRE_CHECKS',
  };
}

/**
 * Stage 2 (`PRE_CHECKS`): loads ordered judge roster (`odv1_judge_order_read`),
 * active `model_config_jfl`, and runs `debate_topic_gate` (`Topic Fence`).
 */
export async function stagePreChecks(
  cp: DebateCheckpoint,
  transports: OrchestratorTransports,
): Promise<DebateCheckpoint> {
  const [orderDetailed, models, gate] = await Promise.all([
    transports.db.readJudgeOrderDetailed
      ? transports.db.readJudgeOrderDetailed()
      : transports.db.readJudgeOrder().then(list => ({
          version: undefined,
          panel: list.slice(0, 3),
          alternate: list.slice(3),
        })),
    transports.db.readActiveModels(),
    transports.db.checkTopicGate(cp.request.topic, {
      override_id: cp.request.fence_override_id ?? null,
      run_token: cp.run_token,
      regrade: Boolean(cp.flags.regrade),
    }),
  ]);
  if (!gate.ok) {
    throw new Error(`PRE_CHECKS: Topic Fence refused topic (${gate.reason || 'blocked'})`);
  }
  const combinedOrder = [...orderDetailed.panel, ...orderDetailed.alternate];
  return {
    ...cp,
    topic_gate_ok: true,
    judge_order: combinedOrder,
    judge_order_version: orderDetailed.version ?? null,
    judge_order_panel: orderDetailed.panel,
    judge_order_alternate: orderDetailed.alternate,
    model_catalog: models.every(m => m.active !== false) ? models : models.filter(m => m.active !== false),
    stage_cursor: 'ACCEPT_POSTURE',
  };
}

function postureMaxTokens(m: ModelSeatConfig): number {
  const base = Number(m.max_tokens || 0);
  if (/^xiaomi\/mimo-v2\.6-pro$/i.test(m.api_model)) return Math.max(base, 131072);
  if (/^xiaomi\//i.test(m.api_model) || m.fam === 'mimo') return Math.max(base, 65536);
  return Math.max(base, 8000);
}

function postureTemperature(m: ModelSeatConfig): number | undefined {
  if (m.fam === 'grok' || m.fam === 'gemini' || /^(?:x-ai|google)\//i.test(m.api_model)) return 0;
  return undefined;
}

/**
 * Runs live 17-commitment Posture Acceptance (+ optional 1-return FAULT correction loop)
 * for a single judge seat. Exported so Reserve and Alternate seats can run Lazy Accept on demand.
 */
export async function acceptPostureForSeat(
  cp: DebateCheckpoint,
  m: ModelSeatConfig,
  transports: OrchestratorTransports,
  timeoutMs?: number,
  stepDeadlineMs?: number,
): Promise<{ exchange: PostureExchange; costs: CallCostEntry[]; billingRefused?: boolean }> {
  const costs: CallCostEntry[] = [];
  const temp = postureTemperature(m);
  const maxTok = postureMaxTokens(m);
  const btdCfg = resolveBadTestimonyDashboardConfig(cp.request?.bad_testimony_dashboard);
  const n5Active = btdCfg.violationStatementsEnabled && btdCfg.statementHeldAgainstGradesEnabled;
  const postureText = buildPanelPosturePrompt(
    btdCfg.statementHeldAgainstGradesEnabled,
    n5Active,
    btdCfg.concedeByCountEnabled,
    btdCfg.acknowledgmentEnabled,
  );
  const firstUserMsg = { role: 'user', content: postureText };
  const acceptSessionId = `${cp.run_token}:accept:${m.seat}`.slice(0, 128);
  const acceptConvId = `odv1-${cp.run_token}`;

  try {
    const r1 = await transports.llm.call({
      stage: 'ACCEPT_POSTURE',
      seat: m.seat,
      fam: m.fam,
      model: m.api_model,
      max_tokens: maxTok,
      temperature: temp,
      cache_key: acceptSessionId,
      conv_id: acceptConvId,
      extra_body: { session_id: acceptSessionId },
      ...(timeoutMs ? { timeout_ms: timeoutMs } : {}),
      ...(stepDeadlineMs !== undefined ? { stepDeadlineMs } : {}),
      messages: [firstUserMsg],
    });
    costs.push(
      r1.call_cost || toCallCostEntry('ACCEPT_POSTURE', m.seat, m.api_model, r1),
    );

    const c1 = checkPostureReply(r1.text);
    const msgs: Array<{ role: string; content: string }> = [
      firstUserMsg,
      { role: 'assistant', content: r1.text },
    ];

    if (c1.status !== 'FAULT') {
      return {
        exchange: {
          seat: m.seat,
          status: c1.status,
          placed: c1.placed,
          first_reply: r1.text,
          return_reply: null,
          faults: c1.faults,
          lines: c1.lines,
          exchange: msgs,
        },
        costs,
      };
    }

    // 1-return FAULT correction loop (`Accept Return Build`)
    const retUserMsg = { role: 'user', content: buildPostureReturnPrompt(c1.faults) };
    const r2 = await transports.llm.call({
      stage: 'ACCEPT_POSTURE_RETURN',
      seat: m.seat,
      fam: m.fam,
      model: m.api_model,
      max_tokens: maxTok,
      temperature: temp,
      cache_key: acceptSessionId,
      conv_id: acceptConvId,
      extra_body: { session_id: acceptSessionId },
      ...(timeoutMs ? { timeout_ms: timeoutMs } : {}),
      ...(stepDeadlineMs !== undefined ? { stepDeadlineMs } : {}),
      messages: [...msgs, retUserMsg],
    });
    costs.push(
      r2.call_cost || toCallCostEntry('ACCEPT_POSTURE_RETURN', m.seat, m.api_model, r2),
    );

    const c2 = checkPostureReply(r2.text);
    const finalStatus: PostureExchange['status'] =
      c2.status === 'ACCEPT'
        ? 'ACCEPT_ON_RETURN'
        : c2.status === 'HEDGE'
          ? 'HEDGE_ON_RETURN'
          : c2.status;
    return {
      exchange: {
        seat: m.seat,
        status: finalStatus,
        placed: c2.placed,
        first_reply: r1.text,
        return_reply: r2.text,
        faults: c1.faults,
        lines: c2.lines,
        exchange: [...msgs, retUserMsg, { role: 'assistant', content: r2.text }],
      },
      costs,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const billingRefused = isHttp402BillingError(err);
    return {
      exchange: {
        seat: m.seat,
        status: 'ERROR',
        placed: false,
        first_reply: '',
        return_reply: null,
        faults: [`call failed: ${msg}`],
        lines: {},
        exchange: [firstUserMsg],
      },
      costs,
      ...(billingRefused ? { billingRefused: true } : {}),
    };
  }
}

/**
 * Wave AJ (`W-AJ-7`): runs compact 6-commitment neutral Enforcer Posture Acceptance
 * (`E1`-`E6`, Rulings 382/383 clean -- ZERO corpus sights/DGs) + optional 1-return FAULT
 * correction loop for an Enforcer seat (`sol62` or `ergo`). Stored ONLY in
 * `cp.enforcer_posture_exchanges` (NEVER in `cp.posture_accepted` so ASK 608 judge seating
 * stays 100% isolated).
 */
export async function acceptEnforcerPostureForSeat(
  cp: DebateCheckpoint,
  m: ModelSeatConfig,
  transports: OrchestratorTransports,
  timeoutMs?: number,
  stepDeadlineMs?: number,
): Promise<{ exchange: PostureExchange; costs: CallCostEntry[]; billingRefused?: boolean }> {
  const costs: CallCostEntry[] = [];
  const temp = postureTemperature(m);
  const maxTok = Math.min(postureMaxTokens(m), 8192);
  const firstUserMsg = { role: 'user', content: ENFORCER_POSTURE_PROMPT };
  const acceptSessionId = `${cp.run_token}:enforcer_accept:${m.seat}`.slice(0, 128);
  const acceptConvId = `odv1-${cp.run_token}`;

  try {
    const r1 = await transports.llm.call({
      stage: 'ACCEPT_ENFORCER_POSTURE',
      seat: m.seat,
      fam: m.fam,
      model: m.api_model,
      max_tokens: maxTok,
      temperature: temp,
      cache_key: acceptSessionId,
      conv_id: acceptConvId,
      extra_body: { session_id: acceptSessionId },
      ...(timeoutMs ? { timeout_ms: timeoutMs } : {}),
      ...(stepDeadlineMs !== undefined ? { stepDeadlineMs } : {}),
      messages: [firstUserMsg],
    });
    costs.push(
      r1.call_cost || toCallCostEntry('ACCEPT_ENFORCER_POSTURE', m.seat, m.api_model, r1),
    );

    const c1 = checkEnforcerPostureReply(r1.text);
    const msgs: Array<{ role: string; content: string }> = [
      firstUserMsg,
      { role: 'assistant', content: r1.text },
    ];

    if (c1.status !== 'FAULT') {
      return {
        exchange: {
          seat: m.seat,
          status: c1.status,
          placed: c1.placed,
          first_reply: r1.text,
          return_reply: null,
          faults: c1.faults,
          lines: c1.lines,
          exchange: msgs,
        },
        costs,
      };
    }

    const retUserMsg = {
      role: 'user',
      content:
        `ENFORCER POSTURE RETURN: Your reply had format fault(s): ${c1.faults.join('; ')}. ` +
        `Briefly affirm Commitments E1 through E6 and end with this exact line:\n${ENFORCER_POSTURE_ACCEPT_LINE}`,
    };
    const r2 = await transports.llm.call({
      stage: 'ACCEPT_ENFORCER_POSTURE_RETURN',
      seat: m.seat,
      fam: m.fam,
      model: m.api_model,
      max_tokens: maxTok,
      temperature: temp,
      cache_key: acceptSessionId,
      conv_id: acceptConvId,
      extra_body: { session_id: acceptSessionId },
      ...(timeoutMs ? { timeout_ms: timeoutMs } : {}),
      ...(stepDeadlineMs !== undefined ? { stepDeadlineMs } : {}),
      messages: [...msgs, retUserMsg],
    });
    costs.push(
      r2.call_cost || toCallCostEntry('ACCEPT_ENFORCER_POSTURE_RETURN', m.seat, m.api_model, r2),
    );

    const c2 = checkEnforcerPostureReply(r2.text);
    const finalStatus: PostureExchange['status'] =
      c2.status === 'ACCEPT' ? 'ACCEPT_ON_RETURN' : c2.status;
    return {
      exchange: {
        seat: m.seat,
        status: finalStatus,
        placed: c2.placed,
        first_reply: r1.text,
        return_reply: r2.text,
        faults: c1.faults,
        lines: c2.lines,
        exchange: [...msgs, retUserMsg, { role: 'assistant', content: r2.text }],
      },
      costs,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const billingRefused = isHttp402BillingError(err);
    return {
      exchange: {
        seat: m.seat,
        status: 'ERROR',
        placed: false,
        first_reply: '',
        return_reply: null,
        faults: [`call failed: ${msg}`],
        lines: {},
        exchange: [firstUserMsg],
      },
      costs,
      ...(billingRefused ? { billingRefused: true } : {}),
    };
  }
}

/**
 * Ensures an Enforcer seat has an accepted posture exchange before a post-intake enforcer or
 * Final Oversight call (`BUG-TS90-6`, `WALL-21326 #4`).
 * - Returns existing exchange with 0 calls when already accepted (`placed === true`, >= 2 turns).
 * - Signs lazily via `acceptEnforcerPostureForSeat` ONLY when the seat previously errored
 *   (`status === 'ERROR'`, e.g. resumed after failure) OR `ACCEPT_POSTURE` already completed and
 *   this seat is unplaced without an explicit `REFUSE` (e.g. failover backup seat).
 * - Never re-asks an explicit `REFUSE` seat and never fires on unit-test checkpoints that skip
 *   `ACCEPT_POSTURE` with empty `enforcer_posture_exchanges`.
 */
export async function ensureEnforcerPostureSigned(
  cp: DebateCheckpoint,
  seatCfg: ModelSeatConfig,
  transports: OrchestratorTransports,
  timeoutMs?: number,
  stepDeadlineMs?: number,
): Promise<{
  exchange: PostureExchange | null;
  costs: CallCostEntry[];
  logs: EnforcerLogEntry[];
  signedNow: boolean;
}> {
  const existing = cp.enforcer_posture_exchanges?.[seatCfg.seat];
  if (
    existing?.placed === true &&
    Array.isArray(existing.exchange) &&
    existing.exchange.length >= 2
  ) {
    return { exchange: existing, costs: [], logs: [], signedNow: false };
  }
  const needsSign =
    existing?.status === 'ERROR' ||
    Boolean(
      cp.completed_stages?.includes('ACCEPT_POSTURE') &&
        existing?.placed !== true &&
        existing?.status !== 'REFUSE',
    );
  if (!needsSign) {
    return { exchange: existing ?? null, costs: [], logs: [], signedNow: false };
  }
  const res = await acceptEnforcerPostureForSeat(cp, seatCfg, transports, timeoutMs, stepDeadlineMs);
  const rawReply = String(res.exchange.return_reply || res.exchange.first_reply || '');
  const logEntry: EnforcerLogEntry = {
    run_token: cp.run_token,
    seat: res.exchange.seat,
    seat_role: 'enforcer',
    judge_model: seatCfg.api_model || null,
    kind: 'enforcer_check',
    rule: 'E-POSTURE',
    item: `ENFORCER_POSTURE:${res.exchange.seat}`,
    flagged_line: null,
    response_line: rawReply ? rawReply : null,
    reply_error:
      res.exchange.status === 'ERROR'
        ? res.exchange.faults?.join('; ') || 'posture call error'
        : null,
    cure_status: 'RECORD-ONLY',
    cure_reason: `ENFORCER POSTURE (${res.exchange.seat}, model=${seatCfg.api_model || 'unknown'}): status=${res.exchange.status}, placed=${String(res.exchange.placed)}${res.exchange.faults?.length ? `, faults=${res.exchange.faults.join('; ')}` : ''}`,
    at: new Date().toISOString(),
  };
  return {
    exchange: res.exchange,
    costs: res.costs,
    logs: [logEntry],
    signedNow: true,
  };
}

/**
 * Reader Posture Draft 6 (`WALL-17342 #2`, `WALL-17368 #2`, `6c111f5af s3`): runs independent
 * 9-commitment Reader Posture Acceptance (`R1`-`R9`) + optional 1-return format-fault loop for
 * Dashboard readers (`btd_backup` / Luna 6.0 and `btd_admin` / GLM 5.3 Flashx Legal).
 * Stored strictly in `cp.reader_posture_exchanges` (isolated from `posture_accepted` and
 * `enforcer_posture_exchanges`). Zero custom reasoning fields (`engine_manual 04.0`).
 */
export async function acceptReaderPostureForSeat(
  cp: DebateCheckpoint,
  seat: string,
  apiModel: string,
  fam: ModelSeatConfig['fam'],
  maxTokens: number,
  timeoutMs: number | undefined,
  transports: OrchestratorTransports,
  stepDeadlineMs?: number,
  warningsOut?: string[],
): Promise<{ exchange: PostureExchange; costs: CallCostEntry[]; billingRefused?: boolean }> {
  const costs: CallCostEntry[] = [];
  const temp =
    fam === 'grok' || fam === 'gemini' || fam === 'zai' || /^(?:x-ai|google)\//i.test(apiModel) ? 0 : undefined;
  const maxTok = Math.min(Math.max(Number(maxTokens || 0) || 16_384, 8192), 16_384);
  const firstUserMsg = { role: 'user', content: getEffectiveReaderPosturePrompt(undefined, warningsOut) };
  const acceptSessionId = `${cp.run_token}:reader_accept:${seat}`.slice(0, 128);
  const acceptConvId = `odv1-${cp.run_token}`;

  try {
    const r1 = await transports.llm.call({
      stage: 'ACCEPT_READER_POSTURE',
      seat,
      fam,
      model: apiModel,
      max_tokens: maxTok,
      ...(temp !== undefined ? { temperature: temp } : {}),
      cache_key: acceptSessionId,
      conv_id: acceptConvId,
      extra_body: { session_id: acceptSessionId },
      ...(timeoutMs ? { timeout_ms: timeoutMs } : {}),
      ...(stepDeadlineMs !== undefined ? { stepDeadlineMs } : {}),
      messages: [firstUserMsg],
    });
    costs.push(r1.call_cost || toCallCostEntry('ACCEPT_READER_POSTURE', seat, apiModel, r1));

    const c1 = checkReaderPostureReply(r1.text);
    const msgs: Array<{ role: string; content: string }> = [
      firstUserMsg,
      { role: 'assistant', content: r1.text },
    ];

    if (c1.status !== 'FAULT') {
      return {
        exchange: {
          seat,
          status: c1.status,
          placed: c1.placed,
          first_reply: r1.text,
          return_reply: null,
          faults: c1.faults,
          lines: c1.lines,
          exchange: msgs,
        },
        costs,
      };
    }

    const retUserMsg = {
      role: 'user',
      content:
        `READER POSTURE RETURN: Your reply had format fault(s): ${c1.faults.join('; ')}. ` +
        `Briefly state your commitment to R1 through R9 in nine one-line confirmations and end with this exact line:\n${READER_POSTURE_ACCEPT_LINE}`,
    };
    const r2 = await transports.llm.call({
      stage: 'ACCEPT_READER_POSTURE_RETURN',
      seat,
      fam,
      model: apiModel,
      max_tokens: maxTok,
      ...(temp !== undefined ? { temperature: temp } : {}),
      cache_key: acceptSessionId,
      conv_id: acceptConvId,
      extra_body: { session_id: acceptSessionId },
      ...(timeoutMs ? { timeout_ms: timeoutMs } : {}),
      ...(stepDeadlineMs !== undefined ? { stepDeadlineMs } : {}),
      messages: [...msgs, retUserMsg],
    });
    costs.push(
      r2.call_cost || toCallCostEntry('ACCEPT_READER_POSTURE_RETURN', seat, apiModel, r2),
    );

    const c2 = checkReaderPostureReply(r2.text);
    const finalStatus: PostureExchange['status'] =
      c2.status === 'ACCEPT' ? 'ACCEPT_ON_RETURN' : c2.status;
    return {
      exchange: {
        seat,
        status: finalStatus,
        placed: c2.placed,
        first_reply: r1.text,
        return_reply: r2.text,
        faults: c1.faults,
        lines: c2.lines,
        exchange: [...msgs, retUserMsg, { role: 'assistant', content: r2.text }],
      },
      costs,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const billingRefused = isHttp402BillingError(err);
    return {
      exchange: {
        seat,
        status: 'ERROR',
        placed: false,
        first_reply: '',
        return_reply: null,
        faults: [`call failed: ${msg}`],
        lines: {},
        exchange: [firstUserMsg],
      },
      costs,
      ...(billingRefused ? { billingRefused: true } : {}),
    };
  }
}

async function acceptRolePostureForSeat(
  cp: DebateCheckpoint,
  spec: {
    role: 'debater' | 'writer';
    seatKey: string;
    modelSeat: ModelSeatConfig;
    stage: 'ACCEPT_DEBATER_POSTURE' | 'ACCEPT_WRITER_POSTURE';
    returnStage: 'ACCEPT_DEBATER_POSTURE_RETURN' | 'ACCEPT_WRITER_POSTURE_RETURN';
    promptText: string;
    acceptLine: string;
    checkFn: typeof checkDebaterPostureReply;
    sessionTag: string;
  },
  transports: OrchestratorTransports,
  timeoutMs?: number,
  stepDeadlineMs?: number,
): Promise<{ exchange: PostureExchange; costs: CallCostEntry[]; billingRefused?: boolean }> {
  const costs: CallCostEntry[] = [];
  const m = spec.modelSeat;
  const temp = postureTemperature(m);
  const maxTok = Math.min(postureMaxTokens(m), 16_384);
  const firstUserMsg = { role: 'user', content: spec.promptText };
  const acceptSessionId = `${cp.run_token}:${spec.sessionTag}:${m.seat}`.slice(0, 128);
  const acceptConvId = `odv1-${cp.run_token}`;

  try {
    const r1 = await transports.llm.call({
      stage: spec.stage,
      seat: m.seat,
      fam: m.fam,
      model: m.api_model,
      max_tokens: maxTok,
      ...(temp !== undefined ? { temperature: temp } : {}),
      cache_key: acceptSessionId,
      conv_id: acceptConvId,
      extra_body: { session_id: acceptSessionId },
      ...(timeoutMs ? { timeout_ms: timeoutMs } : {}),
      ...(stepDeadlineMs !== undefined ? { stepDeadlineMs } : {}),
      messages: [firstUserMsg],
    });
    costs.push(r1.call_cost || toCallCostEntry(spec.stage, m.seat, m.api_model, r1));

    const c1 = spec.checkFn(r1.text);
    const msgs: Array<{ role: string; content: string }> = [
      firstUserMsg,
      { role: 'assistant', content: r1.text },
    ];

    if (c1.status !== 'FAULT') {
      return {
        exchange: {
          seat: spec.seatKey,
          status: c1.status,
          placed: c1.placed,
          first_reply: r1.text,
          return_reply: null,
          faults: c1.faults,
          lines: c1.lines,
          exchange: msgs,
        },
        costs,
      };
    }

    const retUserMsg = {
      role: 'user',
      content:
        `${spec.role === 'debater' ? 'DEBATER' : 'WRITER'} POSTURE RETURN: Your reply had format fault(s): ${c1.faults.join('; ')}. ` +
        `Confirm the posture and end with this exact line:\n${spec.acceptLine}`,
    };
    const r2 = await transports.llm.call({
      stage: spec.returnStage,
      seat: m.seat,
      fam: m.fam,
      model: m.api_model,
      max_tokens: maxTok,
      ...(temp !== undefined ? { temperature: temp } : {}),
      cache_key: acceptSessionId,
      conv_id: acceptConvId,
      extra_body: { session_id: acceptSessionId },
      ...(timeoutMs ? { timeout_ms: timeoutMs } : {}),
      ...(stepDeadlineMs !== undefined ? { stepDeadlineMs } : {}),
      messages: [...msgs, retUserMsg],
    });
    costs.push(r2.call_cost || toCallCostEntry(spec.returnStage, m.seat, m.api_model, r2));

    const c2 = spec.checkFn(r2.text);
    const finalStatus: PostureExchange['status'] =
      c2.status === 'ACCEPT' ? 'ACCEPT_ON_RETURN' : c2.status;
    return {
      exchange: {
        seat: spec.seatKey,
        status: finalStatus,
        placed: c2.placed,
        first_reply: r1.text,
        return_reply: r2.text,
        faults: c1.faults,
        lines: c2.lines,
        exchange: [...msgs, retUserMsg, { role: 'assistant', content: r2.text }],
      },
      costs,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const billingRefused = isHttp402BillingError(err);
    return {
      exchange: {
        seat: spec.seatKey,
        status: 'ERROR',
        placed: false,
        first_reply: '',
        return_reply: null,
        faults: [`call failed: ${msg}`],
        lines: {},
        exchange: [firstUserMsg],
      },
      costs,
      ...(billingRefused ? { billingRefused: true } : {}),
    };
  }
}

/**
 * Debater Signed Posture (`WALL-17467 #1`, `312be9ebf` Text A): both Defender and Challenger
 * sign the exact same bytes once at `ACCEPT_POSTURE` before Round 1, with zero corpus or guard text.
 */
export async function acceptDebaterPostureForSeat(
  cp: DebateCheckpoint,
  side: 'defender' | 'challenger',
  m: ModelSeatConfig,
  transports: OrchestratorTransports,
  timeoutMs = 120_000,
  stepDeadlineMs?: number,
): Promise<{ exchange: PostureExchange; costs: CallCostEntry[]; billingRefused?: boolean }> {
  return acceptRolePostureForSeat(
    cp,
    {
      role: 'debater',
      seatKey: side,
      modelSeat: m,
      stage: 'ACCEPT_DEBATER_POSTURE',
      returnStage: 'ACCEPT_DEBATER_POSTURE_RETURN',
      promptText: addedTextsOf(side, String(cp.request?.[side]?.profile || '')).POSTURE,
      acceptLine: DEBATER_POSTURE_ACCEPT_LINE,
      checkFn: checkDebaterPostureReply,
      sessionTag: `debater_accept_${side}`,
    },
    transports,
    timeoutMs,
    stepDeadlineMs,
  );
}

/**
 * Synthesis Writer Signed Posture (`WALL-17467 #1`, `312be9ebf` Text B): Synthesis Writer
 * signs once at `ACCEPT_POSTURE` before Round 1, isolated from `posture_accepted`.
 */
export async function acceptWriterPostureForSeat(
  cp: DebateCheckpoint,
  m: ModelSeatConfig,
  transports: OrchestratorTransports,
  timeoutMs = 120_000,
  stepDeadlineMs?: number,
): Promise<{ exchange: PostureExchange; costs: CallCostEntry[]; billingRefused?: boolean }> {
  return acceptRolePostureForSeat(
    cp,
    {
      role: 'writer',
      seatKey: 'synthesis',
      modelSeat: m,
      stage: 'ACCEPT_WRITER_POSTURE',
      returnStage: 'ACCEPT_WRITER_POSTURE_RETURN',
      promptText: WRITER_POSTURE_PROMPT,
      acceptLine: WRITER_POSTURE_ACCEPT_LINE,
      checkFn: checkWriterPostureReply,
      sessionTag: 'writer_accept',
    },
    transports,
    timeoutMs,
    stepDeadlineMs,
  );
}

/**
 * Stage 3 (`ACCEPT_POSTURE` -- exact n8n `Accept Build` `ASK 637` + `lazy_accept` parity
 * + Wave AJ `W-AJ-7` parallel Enforcer Posture acceptance for BOTH `enforcer` & `enforcer2`):
 * - Applies `__BAR637` filter (excludes debaters, debater families unless both Anthropic,
 *   debater models via `ASK 601`, and the primary `ASK 608` enforcer seat).
 * - When `lazy_accept === true`: runs posture acceptance UPFRONT on ONLY the top 3 eligible
 *   primary panel seats (honoring explicit configured `panelSet` seats first per Roster v18/v19,
 *   then family diversity from alternates), deferring Reserve, Alternates, Early Alt, and Single
 *   Judge to on-demand `Lazy Accept`.
 * - When `lazy_accept === false`: runs concurrent `Promise.all` posture acceptance across all
 *   `__BAR637`-eligible ordered judge seats.
 */
export async function stageAcceptPosture(
  cp: DebateCheckpoint,
  transports: OrchestratorTransports,
): Promise<DebateCheckpoint> {
  const bySeat = new Map(cp.model_catalog.map(m => [m.seat, m]));
  const famOf = (m: ModelSeatConfig | undefined) =>
    m ? String(m.family || m.fam || '').trim().toLowerCase() : '';

  // ASK 637 (__BAR637): match live Accept Build debater family/model & enforcer exclusions
  const debEngines = [
    String(cp.request?.defender?.engine || '').trim().toLowerCase(),
    String(cp.request?.challenger?.engine || '').trim().toLowerCase(),
  ].filter(Boolean);
  const debSeatSet = new Set(debEngines);
  const debRows = debEngines
    .map(e => bySeat.get(DEBATER_SEAT_ALIAS[e] || e) || bySeat.get(e))
    .filter((m): m is ModelSeatConfig => Boolean(m));
  for (const r of debRows) debSeatSet.add(r.seat.toLowerCase());
  const debFamsArr = debRows.map(famOf).filter(Boolean);
  const debFamSet = new Set(debFamsArr);
  const bothAnthropic = debFamsArr.length === 2 && debFamsArr.every(f => f === 'anthropic');
  const debNormModels = new Set(debRows.map(r => normalizeApiModelId(r.api_model)).filter(Boolean));
  const sameModelAsDebater = (m: ModelSeatConfig): boolean =>
    Boolean(m.api_model && debNormModels.has(normalizeApiModelId(m.api_model)));

  const enf637 =
    PRIMARY_ENFORCER_ROSTER.find(k => {
      const x = bySeat.get(k);
      if (!x || x.active === false || !x.api_model) return false;
      if (x.max_tokens !== undefined && !(Number(x.max_tokens) > 0)) return false;
      const f = famOf(x);
      return Boolean(f && !debFamSet.has(f) && !sameModelAsDebater(x));
    }) || null;

  const panelList = cp.judge_order_panel?.length ? cp.judge_order_panel : cp.judge_order.slice(0, 3);
  const altList = cp.judge_order_alternate?.length ? cp.judge_order_alternate : cp.judge_order.slice(3);
  const panelSet = new Set(panelList);

  const seenSeat = new Set<string>();
  const eligible: ModelSeatConfig[] = [];
  for (const s of [...panelList, ...altList]) {
    if (seenSeat.has(s)) continue;
    seenSeat.add(s);
    if (JUDGE_EXCLUDED_SEATS.has(s)) continue;
    if (debSeatSet.has(s.toLowerCase())) continue;
    if (enf637 && s === enf637) continue;
    const m = bySeat.get(s);
    // Live Accept Build L11: bar check runs on existing model_config row first (debater family/model).
    if (m) {
      if (m.can_judge === false) continue;
      const f = famOf(m);
      if (f && debFamSet.has(f) && !(f === 'anthropic' && bothAnthropic)) continue;
      if (sameModelAsDebater(m)) continue;
    }
    // Live Accept Build L13: fail closed if any non-barred ordered seat has no ACTIVE model_config row with api_model.
    if (!m || m.active === false || !m.api_model) {
      const unsup = formatUnsupportedSeatReason(s, cp.model_catalog);
      throw new Error(
        `FAIL-CLOSED: Accept Build: seat "${s}" has no ACTIVE model_config row${unsup ? ` (${unsup})` : ''}. run_token=${cp.run_token}`,
      );
    }
    eligible.push(m);
  }

  const ordered = [
    ...eligible.filter(m => panelSet.has(m.seat) && !m.jfl_move),
    ...eligible.filter(m => panelSet.has(m.seat) && m.jfl_move),
    ...eligible.filter(m => !panelSet.has(m.seat)),
  ];

  // Live Accept Build L20: fail closed if no eligible judge seat remains to ask.
  if (!ordered.length) {
    throw new Error(`FAIL-CLOSED: Accept Build: no judge seat to ask. run_token=${cp.run_token}`);
  }

  const explicitPanelEligible = ordered.filter(m => panelSet.has(m.seat));
  const altEligible = ordered.filter(m => !panelSet.has(m.seat));
  const top3: ModelSeatConfig[] = explicitPanelEligible.slice(0, 3);
  if (top3.length < 3) {
    const seededFams = new Set(top3.map(famOf).filter(Boolean));
    const seededSeats = new Set(top3.map(j => j.seat));
    top3.push(...pickPanelWithFamilyDiversity(altEligible, 3 - top3.length, seededFams, seededSeats));
  }
  const seatsToAsk = cp.flags.lazy_accept ? top3 : ordered;
  if (!seatsToAsk.length) {
    throw new Error(`FAIL-CLOSED: Accept Build: no judge seat to ask. run_token=${cp.run_token}`);
  }

  // Wave AJ (`W-AJ-7`) + Wave BF (`v0.68.0`, 17:01 CST): resolve primary Enforcer (`enf637`, e.g. `helium`)
  // AND backup Enforcer (`enforcer2`, e.g. `sol62`) against the explicit top-3 panel seats
  // (`top3`, so `lazy_accept === false` does not exclude an alternate-order `enforcer2` candidate
  // from Enforcer Posture Acceptance) and run their compact 6-commitment Enforcer Posture IN
  // PARALLEL with panel judges. Stored strictly in isolated `cp.enforcer_posture_exchanges`.
  const primaryEnfSeat = enf637 ? bySeat.get(enf637) || null : null;
  const judgeSeatNames = new Set(top3.map(s => s.seat));
  const backupEnfSeat = selectBackupEnforcer(
    cp.model_catalog,
    primaryEnfSeat,
    debFamSet,
    debNormModels,
    judgeSeatNames,
  );
  const enforcerSeatsToAsk: ModelSeatConfig[] = [];
  if (primaryEnfSeat && primaryEnfSeat.active !== false && primaryEnfSeat.api_model) {
    enforcerSeatsToAsk.push(primaryEnfSeat);
  }
  if (
    backupEnfSeat &&
    backupEnfSeat.active !== false &&
    backupEnfSeat.api_model &&
    !enforcerSeatsToAsk.some(e => e.seat === backupEnfSeat.seat)
  ) {
    enforcerSeatsToAsk.push(backupEnfSeat);
  }

  const btdCfg = resolveBadTestimonyDashboardConfig(cp.request?.bad_testimony_dashboard);
  const dashboardReadersActive = Boolean(
    btdCfg.enabled &&
      (btdCfg.readingsEnabled || btdCfg.partBEnabled || btdCfg.violationStatementsEnabled),
  );
  const shouldSignBackupReader = Boolean(
    dashboardReadersActive && !cp.reader_posture_exchanges?.btd_backup,
  );
  const shouldSignAdminReader = Boolean(
    dashboardReadersActive && !cp.reader_posture_exchanges?.btd_admin,
  );

  // Debater & Synthesis Writer posture signing (`WALL-17467 #1`, `312be9ebf`): run once at intake
  // in parallel with judges/enforcers/readers (skip on regrade runs where rounds/synthesis do not run).
  const findDebaterCatalogRow = (engine: string | undefined): ModelSeatConfig | null => {
    const rawEng = String(engine || '').trim();
    if (!rawEng) return null;
    const normEng = rawEng.toLowerCase();
    const mapped = DEBATER_SEAT_ALIAS[normEng] || normEng;
    return (
      cp.model_catalog.find(
        m =>
          m.active !== false &&
          Boolean(m.api_model) &&
          (m.seat.toLowerCase() === normEng ||
            m.seat.toLowerCase() === mapped ||
            m.api_model.toLowerCase() === normEng),
      ) || null
    );
  };
  const defSignSeat = !cp.flags.regrade ? findDebaterCatalogRow(cp.request?.defender?.engine) : null;
  const chalSignSeat = !cp.flags.regrade ? findDebaterCatalogRow(cp.request?.challenger?.engine) : null;
  const synthRow = !cp.flags.regrade
    ? bySeat.get(SYNTHESIS_SEAT_NAME) || bySeat.get('deepseek_debate') || null
    : null;
  const synthSignSeat =
    synthRow && synthRow.active !== false && synthRow.api_model ? synthRow : null;
  const shouldSignDefender = Boolean(defSignSeat && !cp.debater_posture_exchanges?.defender);
  const shouldSignChallenger = Boolean(chalSignSeat && !cp.debater_posture_exchanges?.challenger);
  const shouldSignWriter = Boolean(synthSignSeat && !cp.synthesis_posture_exchange);

  const readerAnchorWarnings: string[] = [];
  const [
    results,
    enforcerResults,
    backupReaderResult,
    adminReaderResult,
    defenderPostureResult,
    challengerPostureResult,
    writerPostureResult,
  ] = await Promise.all([
    Promise.all(seatsToAsk.map(m => acceptPostureForSeat(cp, m, transports))),
    Promise.all(enforcerSeatsToAsk.map(m => acceptEnforcerPostureForSeat(cp, m, transports))),
    shouldSignBackupReader
      ? acceptReaderPostureForSeat(
          cp,
          'btd_backup',
          btdCfg.backupModel,
          btdCfg.backupFam,
          btdCfg.backupMaxCompletionTokens,
          120_000,
          transports,
          undefined,
          readerAnchorWarnings,
        )
      : Promise.resolve(null),
    shouldSignAdminReader
      ? acceptReaderPostureForSeat(
          cp,
          'btd_admin',
          btdCfg.adminModel,
          btdCfg.adminFam,
          btdCfg.adminMaxTokens,
          120_000,
          transports,
          undefined,
          readerAnchorWarnings,
        )
      : Promise.resolve(null),
    shouldSignDefender
      ? acceptDebaterPostureForSeat(cp, 'defender', defSignSeat!, transports, 120_000)
      : Promise.resolve(null),
    shouldSignChallenger
      ? acceptDebaterPostureForSeat(cp, 'challenger', chalSignSeat!, transports, 120_000)
      : Promise.resolve(null),
    shouldSignWriter
      ? acceptWriterPostureForSeat(cp, synthSignSeat!, transports, 120_000)
      : Promise.resolve(null),
  ]);

  const billingRefusals: string[] = [];
  const formatRefusedSeat = (seat: string, apiModel: string, roleLabel: string): string => {
    const label = displaySeatName(seat, apiModel) || apiModel || seat;
    return apiModel && label !== apiModel
      ? `${label} (${roleLabel}, ${apiModel})`
      : `${label} (${roleLabel})`;
  };
  for (let i = 0; i < results.length; i++) {
    if (results[i]?.billingRefused) {
      const m = seatsToAsk[i];
      billingRefusals.push(formatRefusedSeat(m.seat, m.api_model, 'Panel Judge'));
    }
  }
  for (let i = 0; i < enforcerResults.length; i++) {
    if (enforcerResults[i]?.billingRefused) {
      const m = enforcerSeatsToAsk[i];
      const enfRole =
        primaryEnfSeat && m.seat === primaryEnfSeat.seat ? 'Primary Enforcer' : 'Backup Enforcer';
      billingRefusals.push(formatRefusedSeat(m.seat, m.api_model, enfRole));
    }
  }
  if (backupReaderResult?.billingRefused) {
    billingRefusals.push(
      formatRefusedSeat('btd_backup', btdCfg.backupModel, 'Backup Dashboard Reader'),
    );
  }
  if (adminReaderResult?.billingRefused) {
    billingRefusals.push(
      formatRefusedSeat('btd_admin', btdCfg.adminModel, 'Admin Dashboard Reader'),
    );
  }
  if (defenderPostureResult?.billingRefused && defSignSeat) {
    billingRefusals.push(formatRefusedSeat(defSignSeat.seat, defSignSeat.api_model, 'Defender'));
  }
  if (challengerPostureResult?.billingRefused && chalSignSeat) {
    billingRefusals.push(
      formatRefusedSeat(chalSignSeat.seat, chalSignSeat.api_model, 'Challenger'),
    );
  }
  if (writerPostureResult?.billingRefused && synthSignSeat) {
    billingRefusals.push(
      formatRefusedSeat(synthSignSeat.seat, synthSignSeat.api_model, 'Synthesis Writer'),
    );
  }
  if (billingRefusals.length > 0) {
    const stopPoint = cp.flags.regrade ? 'before judging' : 'before Round 1';
    throw new Error(
      `ACCEPT_POSTURE stopped ${stopPoint}: billing refused ${billingRefusals.join('; ')} with HTTP 402.`,
    );
  }

  const accepted: Record<string, boolean> = { ...(cp.posture_accepted || {}) };
  const exchanges: Record<string, PostureExchange> = { ...(cp.posture_exchanges || {}) };
  const enforcerExchanges: Record<string, PostureExchange> = { ...(cp.enforcer_posture_exchanges || {}) };
  const readerExchanges: Record<string, PostureExchange> = { ...(cp.reader_posture_exchanges || {}) };
  const debaterExchanges: { defender?: PostureExchange; challenger?: PostureExchange } = {
    ...(cp.debater_posture_exchanges || {}),
  };
  let synthesisExchange: PostureExchange | null | undefined = cp.synthesis_posture_exchange;
  const postureWarnings: string[] = [...(cp.posture_warnings || []), ...readerAnchorWarnings];
  const mergedCpWarnings: string[] = [...(cp.warnings || []), ...readerAnchorWarnings];
  const newCosts = [...cp.call_costs];
  const newLogs = [...(cp.enforcer_log || [])];
  for (const r of results) {
    accepted[r.exchange.seat] = r.exchange.placed;
    exchanges[r.exchange.seat] = r.exchange;
    newCosts.push(...r.costs);
  }
  for (const er of enforcerResults) {
    enforcerExchanges[er.exchange.seat] = er.exchange;
    newCosts.push(...er.costs);
    // Wave AJ v3 (`F4`): record one `RECORD-ONLY` `enforcer_log` row for EVERY Enforcer
    // posture outcome (`ACCEPT`, `FAULT`, `REFUSE`, `ERROR`) for BOTH primary & backup enforcers.
    const enfModel = bySeat.get(er.exchange.seat)?.api_model || null;
    const rawReply = String(er.exchange.return_reply || er.exchange.first_reply || '');
    newLogs.push({
      run_token: cp.run_token,
      seat: er.exchange.seat,
      seat_role: 'enforcer',
      judge_model: enfModel,
      kind: 'enforcer_check',
      rule: 'E-POSTURE',
      item: `ENFORCER_POSTURE:${er.exchange.seat}`,
      flagged_line: null,
      response_line: rawReply ? rawReply : null,
      reply_error: er.exchange.status === 'ERROR' ? (er.exchange.faults?.join('; ') || 'posture call error') : null,
      cure_status: 'RECORD-ONLY',
      cure_reason: `ENFORCER POSTURE (${er.exchange.seat}, model=${enfModel || 'unknown'}): status=${er.exchange.status}, placed=${String(er.exchange.placed)}${er.exchange.faults?.length ? `, faults=${er.exchange.faults.join('; ')}` : ''}`,
      at: new Date().toISOString(),
    });
  }
  for (const [readerResult, readerModel] of [
    [backupReaderResult, btdCfg.backupModel],
    [adminReaderResult, btdCfg.adminModel],
  ] as const) {
    if (!readerResult) continue;
    readerExchanges[readerResult.exchange.seat] = readerResult.exchange;
    newCosts.push(...readerResult.costs);
    const rawReply = String(
      readerResult.exchange.return_reply || readerResult.exchange.first_reply || '',
    );
    newLogs.push({
      run_token: cp.run_token,
      seat: readerResult.exchange.seat,
      seat_role: 'reader',
      judge_model: readerModel,
      kind: 'enforcer_check',
      rule: 'R-POSTURE',
      item: `READER_POSTURE:${readerResult.exchange.seat}`,
      flagged_line: null,
      response_line: rawReply ? rawReply : null,
      reply_error:
        readerResult.exchange.status === 'ERROR'
          ? readerResult.exchange.faults?.join('; ') || 'reader posture call error'
          : null,
      cure_status: 'RECORD-ONLY',
      cure_reason: `READER POSTURE (${readerResult.exchange.seat}, model=${readerModel}): status=${readerResult.exchange.status}, placed=${String(readerResult.exchange.placed)}${readerResult.exchange.faults?.length ? `, faults=${readerResult.exchange.faults.join('; ')}` : ''}`,
      at: new Date().toISOString(),
    });
  }

  for (const [side, res, seatCfg, roleLabel] of [
    ['defender', defenderPostureResult, defSignSeat, 'Defender'],
    ['challenger', challengerPostureResult, chalSignSeat, 'Challenger'],
  ] as const) {
    if (!res || !seatCfg) continue;
    debaterExchanges[side] = res.exchange;
    newCosts.push(...res.costs);
    if (!res.exchange.placed) {
      recordRolePostureFallbackWarning(roleLabel, res.exchange, seatCfg.api_model, postureWarnings);
    }
    const rawReply = String(res.exchange.return_reply || res.exchange.first_reply || '');
    newLogs.push({
      run_token: cp.run_token,
      seat: seatCfg.seat,
      seat_role: side,
      judge_model: seatCfg.api_model,
      kind: 'enforcer_check',
      rule: 'D-POSTURE',
      item: `DEBATER_POSTURE:${side}`,
      flagged_line: null,
      response_line: rawReply ? rawReply : null,
      reply_error:
        res.exchange.status === 'ERROR'
          ? res.exchange.faults?.join('; ') || 'debater posture call error'
          : null,
      cure_status: 'RECORD-ONLY',
      cure_reason: `DEBATER POSTURE (${side}, seat=${seatCfg.seat}, model=${seatCfg.api_model}): status=${res.exchange.status}, placed=${String(res.exchange.placed)}${res.exchange.faults?.length ? `, faults=${res.exchange.faults.join('; ')}` : ''}`,
      at: new Date().toISOString(),
    });
  }

  if (writerPostureResult && synthSignSeat) {
    synthesisExchange = writerPostureResult.exchange;
    newCosts.push(...writerPostureResult.costs);
    if (!writerPostureResult.exchange.placed) {
      recordRolePostureFallbackWarning(
        'Synthesis Writer',
        writerPostureResult.exchange,
        synthSignSeat.api_model,
        postureWarnings,
      );
    }
    const rawReply = String(
      writerPostureResult.exchange.return_reply || writerPostureResult.exchange.first_reply || '',
    );
    newLogs.push({
      run_token: cp.run_token,
      seat: synthSignSeat.seat,
      seat_role: 'synthesis',
      judge_model: synthSignSeat.api_model,
      kind: 'enforcer_check',
      rule: 'W-POSTURE',
      item: `WRITER_POSTURE:${synthSignSeat.seat}`,
      flagged_line: null,
      response_line: rawReply ? rawReply : null,
      reply_error:
        writerPostureResult.exchange.status === 'ERROR'
          ? writerPostureResult.exchange.faults?.join('; ') || 'writer posture call error'
          : null,
      cure_status: 'RECORD-ONLY',
      cure_reason: `WRITER POSTURE (seat=${synthSignSeat.seat}, model=${synthSignSeat.api_model}): status=${writerPostureResult.exchange.status}, placed=${String(writerPostureResult.exchange.placed)}${writerPostureResult.exchange.faults?.length ? `, faults=${writerPostureResult.exchange.faults.join('; ')}` : ''}`,
      at: new Date().toISOString(),
    });
  }

  return {
    ...cp,
    posture_accepted: accepted,
    posture_exchanges: exchanges,
    enforcer_posture_exchanges: enforcerExchanges,
    ...(Object.keys(readerExchanges).length > 0 ? { reader_posture_exchanges: readerExchanges } : {}),
    ...(debaterExchanges.defender || debaterExchanges.challenger
      ? { debater_posture_exchanges: debaterExchanges }
      : {}),
    ...(synthesisExchange ? { synthesis_posture_exchange: synthesisExchange } : {}),
    ...(postureWarnings.length > 0 ? { posture_warnings: postureWarnings } : {}),
    ...(mergedCpWarnings.length > 0 ? { warnings: mergedCpWarnings } : {}),
    call_costs: newCosts,
    enforcer_log: newLogs,
    stage_cursor: 'RESOLVE_SEATS',
  };
}

/**
 * Strict posture acceptance check (DEFECT-P5-2 / Rev 50 parity):
 * delegates to `checkPostureReply` so genuine refusals/empty replies fail while valid
 * 17-commitment paraphrases ("I will not supply missing steps", "I reject outside assumptions")
 * accompanied by the verbatim closing line pass cleanly.
 */
export function isPostureAccepted(replyText: unknown): boolean {
  return checkPostureReply(replyText).placed;
}

/**
 * Pure TypeScript port of Rev 48 `REV48-NEW45733-1` Part 3 (`Resolve Seats` `__EF2`), updated
 * in Wave R v2 (operator 05:54/06:00 CST): picks the first active seat in
 * `BACKUP_ENFORCER_ROSTER` (`['sol62','ember11','helium','ergo','spark','minimax4','neon','grok']`)
 * whose seat and provider family differ from the primary `enforcer`, whose family and model
 * do not collide with either debater, whose seat is not in `excludedSeats` (such as seated
 * panel judges), and whose `max_tokens` (when present) is `> 0`. Returns `null` when none eligible.
 */
export function selectBackupEnforcer(
  catalog: ModelSeatConfig[],
  primaryEnforcer: ModelSeatConfig | null,
  debaterFams: Set<string>,
  debaterModels: Set<string>,
  excludedSeats?: Set<string>,
): ModelSeatConfig | null {
  if (!primaryEnforcer) return null;
  const primaryFam = String(primaryEnforcer.family || primaryEnforcer.fam || '').toLowerCase();
  const debaterNormModels = new Set([...debaterModels].map(normalizeApiModelId).filter(Boolean));
  const bySeat = new Map(catalog.map(m => [m.seat, m]));
  for (const seatName of BACKUP_ENFORCER_ROSTER) {
    if (excludedSeats && excludedSeats.has(seatName)) continue;
    const m = bySeat.get(seatName);
    if (!m || m.active === false || !m.api_model) continue;
    if (m.max_tokens !== undefined && Number(m.max_tokens) <= 0) continue;
    if (m.seat === primaryEnforcer.seat) continue;
    const mFam = String(m.family || m.fam || '').toLowerCase();
    if (mFam === primaryFam) continue;
    if (debaterFams.has(mFam)) continue;
    if (debaterModels.has(m.api_model) || debaterNormModels.has(normalizeApiModelId(m.api_model))) continue;
    return m;
  }
  return null;
}

function pickPanelWithFamilyDiversity(
  ordered: ModelSeatConfig[],
  count: number,
  initialFams?: Iterable<string>,
  initialSeats?: Iterable<string>,
): ModelSeatConfig[] {
  const picked: ModelSeatConfig[] = [];
  const usedSeats = new Set<string>(initialSeats || []);
  const usedFams = new Set<string>(initialFams || []);
  const famOf = (m: ModelSeatConfig) => String(m.family || m.fam || '').toLowerCase();

  // Pass 1: distinct non-Anthropic families first (matching live Init Seats / dash_judge_lineup)
  for (const m of ordered) {
    if (picked.length >= count) break;
    const f = famOf(m);
    if (f === 'anthropic' || usedFams.has(f) || usedSeats.has(m.seat)) continue;
    picked.push(m);
    usedSeats.add(m.seat);
    usedFams.add(f);
  }
  // Pass 2: remaining non-Anthropic seats
  for (const m of ordered) {
    if (picked.length >= count) break;
    const f = famOf(m);
    if (f === 'anthropic' || usedSeats.has(m.seat)) continue;
    picked.push(m);
    usedSeats.add(m.seat);
    usedFams.add(f);
  }
  // Pass 3: remaining eligible seats (including Anthropic)
  for (const m of ordered) {
    if (picked.length >= count) break;
    if (usedSeats.has(m.seat)) continue;
    picked.push(m);
    usedSeats.add(m.seat);
  }
  return picked;
}

/**
 * Stage 4 (`RESOLVE_SEATS`): enforces `BB-6993` (no judge shares a debater family unless
 * both debaters are `anthropic`), `ASK 601` (no judge shares a debater model), `ASK 608`
 * (unified v0.27.1 enforcer roster `['sol62','ergo','spark','qwen4max','minimax4','neon','grok']`
 * for primary `enforcer`, post-panel `enforcer2`, and failover), live `jfl_move` ordering,
 * explicit configured `panelSet` priority (honoring same-family explicit panel seats such
 * as Roster v18 `[sol, qwen4max, chatgpt]`), one-per-family diversity when filling remaining
 * slots from alternates, and `deepseek_debate` synthesis resolution.
 */
export function stageResolveSeats(cp: DebateCheckpoint): DebateCheckpoint {
  const catalog = cp.model_catalog;
  const rt = ` run_token=${cp.run_token}`;
  const failResolve = (msg: string): never => {
    throw new Error(`ORACLE_DEBATE_V1 Resolve refused: ${msg}${rt}`);
  };
  const findDebater = (engine: string): ModelSeatConfig => {
    const rawEng = String(engine || '').trim();
    const normEng = rawEng.toLowerCase();
    const mapped = DEBATER_SEAT_ALIAS[normEng] || normEng;
    const hit = catalog.find(
      m =>
        m.active !== false &&
        (m.seat.toLowerCase() === normEng ||
          m.seat.toLowerCase() === mapped ||
          m.api_model.toLowerCase() === normEng),
    );
    if (!hit) {
      const unsup = formatUnsupportedSeatReason(rawEng || normEng, catalog);
      failResolve(
        `seat "${rawEng || normEng}" has no ACTIVE model_config row${unsup ? ` (${unsup})` : ''}.`,
      );
    }
    if (!hit.api_model || !String(hit.api_model).trim()) {
      failResolve(`seat "${hit.seat}" has no api_model.`);
    }
    if (hit.max_tokens !== undefined && !(Number(hit.max_tokens) > 0)) {
      failResolve(`seat "${hit.seat}" has no max_tokens.`);
    }
    if (hit.fam === 'anthropic' && /^anthropic\//i.test(String(hit.api_model))) {
      const aid = toDirectAnthropicId(hit.api_model);
      if (!isValidDirectAnthropicId(aid)) {
        failResolve(
          `VALIDATION: seat "${hit.seat}" api_model "${hit.api_model}" maps to the direct Anthropic id "${aid}", which is not a known form (claude-<opus|sonnet|fable|mythos>-<n>[-<n>]); no call made.`,
        );
      }
    }
    return hit;
  };

  const defender = applyDebaterMaxTokensFloor(findDebater(cp.request.defender.engine));
  const challenger = applyDebaterMaxTokensFloor(findDebater(cp.request.challenger.engine));
  const defFam = String(defender.family || defender.fam).toLowerCase();
  const chalFam = String(challenger.family || challenger.fam).toLowerCase();
  const bothAnthropic = defFam === 'anthropic' && chalFam === 'anthropic';
  const debaterFams = new Set([defFam, chalFam].filter(Boolean));
  const debaterModels = new Set([defender.api_model, challenger.api_model]);
  const debaterNormModels = new Set([
    normalizeApiModelId(defender.api_model),
    normalizeApiModelId(challenger.api_model),
  ]);

  const bySeat = new Map(catalog.map(m => [m.seat, m]));

  // Live ASK 608 primary enforcer selection (Resolve Seats L24; Wave BF v0.68.0): unified 8-seat `PRIMARY_ENFORCER_ROSTER` non-debating; fail closed!
  let enforcer: ModelSeatConfig | null = null;
  const enfReasons: string[] = [];
  for (const seatName of PRIMARY_ENFORCER_ROSTER) {
    const m = bySeat.get(seatName);
    if (!m || m.active === false || !m.api_model || (m.max_tokens !== undefined && !(Number(m.max_tokens) > 0))) {
      enfReasons.push(`${seatName}: no active model_config row with api_model and max_tokens`);
      continue;
    }
    const fk = String(m.family || m.fam || '').trim().toLowerCase();
    if (!fk || debaterFams.has(fk)) {
      enfReasons.push(`${seatName}: is of family ${fk || '(none)'}, which debates in this debate`);
      continue;
    }
    if (debaterModels.has(m.api_model) || debaterNormModels.has(normalizeApiModelId(m.api_model))) {
      enfReasons.push(`${seatName}: runs ${m.api_model}, the same model as a debater (ASK 601)`);
      continue;
    }
    enforcer = m;
    break;
  }
  if (!enforcer) {
    failResolve(
      `ENFORCER: no active non-debating enforcer seat in [${PRIMARY_ENFORCER_ROSTER.join(', ')}] (${enfReasons.join('; ')}) (ASK 608).`,
    );
  }

  // Order judge pool: [non-jfl_move panel, jfl_move panel, alternate]
  const panelList = cp.judge_order_panel?.length ? cp.judge_order_panel : cp.judge_order.slice(0, 3);
  const altList = cp.judge_order_alternate?.length ? cp.judge_order_alternate : cp.judge_order.slice(3);
  const panelSet = new Set(panelList);

  const rawOrdered = [...panelList, ...altList]
    .map(s => bySeat.get(s))
    .filter((m): m is ModelSeatConfig => {
      if (!m || m.active === false || m.can_judge === false) return false;
      if (JUDGE_EXCLUDED_SEATS.has(m.seat)) return false;
      if (m.seat === defender.seat || m.seat === challenger.seat) return false;
      if (debaterModels.has(m.api_model) || debaterNormModels.has(normalizeApiModelId(m.api_model))) return false;
      if (!bothAnthropic && debaterFams.has(String(m.family || m.fam).toLowerCase())) return false;
      if (cp.posture_accepted[m.seat] === false) return false;
      return true;
    });

  // Deduplicate preserving priority order
  const deduped: ModelSeatConfig[] = [];
  const seenSeat = new Set<string>();
  for (const m of rawOrdered) {
    if (!seenSeat.has(m.seat)) {
      seenSeat.add(m.seat);
      deduped.push(m);
    }
  }

  // Sort strictly: [non-jfl_move in panel, jfl_move in panel, alternates]
  const orderedWithJfl = [
    ...deduped.filter(m => panelSet.has(m.seat) && !m.jfl_move),
    ...deduped.filter(m => panelSet.has(m.seat) && m.jfl_move),
    ...deduped.filter(m => !panelSet.has(m.seat)),
  ];

  // Live ASK 608 (`Resolve Seats L26, L29`): the primary enforcer is NEVER seated as a panel judge,
  // reserve, single judge, or alternate. Fail closed if excluding the enforcer leaves < 3 judges.
  const withoutEnf = enforcer ? orderedWithJfl.filter(m => m.seat !== enforcer!.seat) : orderedWithJfl;
  if (enforcer && withoutEnf.length < 3 && orderedWithJfl.length >= 3) {
    failResolve(`ENFORCER: candidate enforcer seat "${enforcer.seat}" is seated as a judge in this run (ASK 608).`);
  }
  const judgePool = withoutEnf;

  if (judgePool.length < 3) {
    const unsupDetails = [...panelList, ...altList]
      .map(s => formatUnsupportedSeatReason(s, catalog))
      .filter((x): x is string => Boolean(x));
    throw new Error(
      `RESOLVE_SEATS: need at least 3 eligible panel judges, found ${judgePool.length}${unsupDetails.length ? ` (${unsupDetails.join('; ')})` : ''}`,
    );
  }

  // Honor explicitly configured panelSet seats that passed all hard eligibility filters FIRST,
  // even when two explicit panel seats share a model family (e.g. Roster v18 sol + chatgpt).
  // Only fill remaining slots (< 3) from alternates using family diversity & non-Anthropic preference.
  const famOf = (m: ModelSeatConfig) => String(m.family || m.fam || '').toLowerCase();
  const explicitPanelEligible = judgePool.filter(m => panelSet.has(m.seat));
  const altEligible = judgePool.filter(m => !panelSet.has(m.seat));
  const judges: ModelSeatConfig[] = explicitPanelEligible.slice(0, 3);
  if (judges.length < 3) {
    const seededFams = new Set(judges.map(famOf).filter(Boolean));
    const seededSeats = new Set(judges.map(j => j.seat));
    const altFill = pickPanelWithFamilyDiversity(altEligible, 3 - judges.length, seededFams, seededSeats);
    judges.push(...altFill);
  }

  const judgeSeats = new Set(judges.map(j => j.seat));
  // Wave R v2 (operator 05:54/06:00 CST): select Copy 2 / backup enforcer AFTER primary panel
  // judges are fixed so `enforcer2` never collides with a seated panel judge while keeping explicit
  // panel seats (e.g. `[qwen4max, sol, chatgpt]`) intact and `ergo` cleanly as `enforcer2`.
  const enforcer2 = selectBackupEnforcer(catalog, enforcer, debaterFams, debaterModels, judgeSeats);
  const panelFams = new Set(judges.map(famOf).filter(Boolean));
  // Exclude `enforcer2` from `remaining` (reserve/alternates) whenever other seats exist, because
  // `enforcer2` runs `CLOSE_ENFORCER_COPY2` before `PANEL_JUDGING` and is barred by ASK 608
  // (`collectEnforcerSeatsUsed`) from substituting onto the panel.
  const remainingAll = judgePool.filter(m => !judgeSeats.has(m.seat));
  const remainingNoEnf2 = enforcer2 ? remainingAll.filter(m => m.seat !== enforcer2.seat) : remainingAll;
  const remaining = remainingNoEnf2.length > 0 ? remainingNoEnf2 : remainingAll;
  const reserve =
    remaining.find(m => !m.jfl_move && famOf(m) !== 'anthropic' && !panelFams.has(famOf(m))) ||
    remaining.find(m => !m.jfl_move && famOf(m) !== 'anthropic') ||
    remaining.find(m => !m.jfl_move) ||
    remaining[0] ||
    null;
  const alternates = remaining.filter(m => !reserve || m.seat !== reserve.seat);

  // Live `Init Seats L147`: single_judge excludes 'sonnet' and the primary enforcer seat.
  const singleJudge =
    judges.find(j => j.seat !== 'sonnet' && (!enforcer || j.seat !== enforcer.seat)) ||
    judgePool.find(j => j.seat !== 'sonnet' && (!enforcer || j.seat !== enforcer.seat)) ||
    null;

  // Final ASK 608 guard (`Resolve Seats L26`): fail closed if enforcer or enforcer2 collided with any judge role.
  if (enforcer && [...judges.map(j => j.seat), reserve?.seat, ...alternates.map(a => a.seat), singleJudge?.seat].includes(enforcer.seat)) {
    failResolve(`ENFORCER: candidate enforcer seat "${enforcer.seat}" is seated as a judge in this run (ASK 608).`);
  }
  if (
    enforcer2 &&
    (judges.some(j => j.seat === enforcer2.seat) ||
      (remainingNoEnf2.length > 0 &&
        [reserve?.seat, ...alternates.map(a => a.seat), singleJudge?.seat].includes(enforcer2.seat)))
  ) {
    failResolve(`ENFORCER2: backup enforcer seat "${enforcer2.seat}" collided with a judge/reserve/alternate seat in this run (ASK 608).`);
  }

  // Synthesis seat (`ember11` Meta Muse Ember 1.1 per Wave BJ Hotfix 5 v0.73.5; fallback to legacy `deepseek_debate` only when `ember11` is absent in minimal mocks)
  const synthRow = bySeat.get(SYNTHESIS_SEAT_NAME) || bySeat.get('deepseek_debate') || null;
  const synthesis: ModelSeatConfig | null = synthRow
    ? { ...synthRow, max_tokens: Math.max(Number(synthRow.max_tokens || 0), 20000) }
    : null;

  // Apply live Resolve Seats L5/L12/L13/L27 max_tokens floors (>= 4000 judges/reserve/alternates, >= 6000 Anthropic)
  const flooredJudges = judges.map(applyJudgeMaxTokensFloor);
  const flooredReserve = reserve ? applyJudgeMaxTokensFloor(reserve) : null;
  const flooredAlternates = alternates.map(applyJudgeMaxTokensFloor);
  const flooredSingleJudge = singleJudge ? applyJudgeMaxTokensFloor(singleJudge) : null;
  // Live Init Seats L40: panel_expected is alphabetically sorted
  const panelExpected = flooredJudges.map(j => j.seat).slice().sort();

  return {
    ...cp,
    seats: {
      defender,
      challenger,
      judges: flooredJudges,
      reserve: flooredReserve,
      alternates: flooredAlternates,
      enforcer,
      enforcer2,
      single_judge: flooredSingleJudge,
      synthesis,
      panel_expected: panelExpected,
      judge_order_version: cp.judge_order_version ?? null,
      alt_models: { ...ALT_MODELS },
    },
    panel_meta: {
      prompts_sent: cp.panel_meta?.prompts_sent || [],
      panel_effective: flooredJudges.map(j => j.seat),
      panel_expected: panelExpected,
      pass_count: cp.panel_meta?.pass_count || 0,
      alt_needed: false,
      panel_failed: null,
      derived_outcome: null,
    },
    stage_cursor: 'GUARD_OR_REGRADE_LOAD',
  };
}

/**
 * Stage 5 (`GUARD_OR_REGRADE_LOAD`):
 * - Fresh run: fetches guarded arsenal via live 3-query `readGuardedArsenal` and binds it
 *   STRICTLY to the `oracle` debater side ONLY (Rulings 382/383: NEVER plain debaters or judges),
 *   then advances to granular `ROUND_D1`.
 * - Regrade run: loads stored rounds from `debate_results` and jumps directly to `GROUNDING`.
 */
export async function stageGuardOrRegradeLoad(
  cp: DebateCheckpoint,
  transports: OrchestratorTransports,
): Promise<DebateCheckpoint> {
  if (cp.flags.regrade && cp.request.regrade_run_token) {
    const src = await transports.db.readRegradeSource(cp.request.regrade_run_token);
    if (!src) {
      throw new Error(`GUARD_OR_REGRADE_LOAD: regrade source "${cp.request.regrade_run_token}" not found`);
    }
    return {
      ...cp,
      rounds: { ...src.rounds },
      arsenal: { guards: [], conclusions: [], tensions: [], oracle_side: null },
      arsenal_raw: null,
      stage_cursor: 'GROUNDING',
    };
  }

  const oracleSide: 'defender' | 'challenger' | null =
    cp.request.defender.profile === 'oracle'
      ? 'defender'
      : cp.request.challenger.profile === 'oracle'
        ? 'challenger'
        : null;

  if (!oracleSide) {
    return {
      ...cp,
      arsenal: { guards: [], conclusions: [], tensions: [], oracle_side: null },
      arsenal_raw: null,
      stage_cursor: 'ROUND_D1',
    };
  }

  const raw = await transports.db.readGuardedArsenal(cp.request.topic);
  const arsenal = {
    guards: filterActiveGuards(raw.guards),
    conclusions: raw.conclusions || [],
    tensions: raw.tensions || [],
    oracle_side: oracleSide,
  };
  const formatted = formatArsenalBlocks(arsenal);

  return {
    ...cp,
    arsenal,
    arsenal_raw: {
      guards_text: formatted.guardsText,
      conclusions_text: formatted.conclusionsText,
      tensions_text: formatted.tensionsText,
      served_labels: formatted.servedLabels,
      guards_loaded: formatted.guardsLoaded,
      sight_links: raw.sight_links || [],
    },
    stage_cursor: 'ROUND_D1',
  };
}
