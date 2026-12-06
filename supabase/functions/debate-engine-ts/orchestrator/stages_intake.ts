import { filterActiveGuards } from '../core/round_audit.ts';
import type {
  DebateCheckpoint,
  ModelSeatConfig,
  OrchestratorTransports,
  Rev45Flags,
} from './types.ts';

const FORBIDDEN_DEBATER_FAMILIES = new Set(['minimax', 'deepseek']);

export const DEFAULT_REV45_FLAGS: Rev45Flags = {
  cure_trial_resend: false,
  layb_resend: false,
  assume_enforce: false,
  ply_resend: false,
  close_enforcer_llm: true, // Rev 45 v2 (WALL-14391): Trim B dropped, Close Enforcer active by default
  lazy_accept: false,
  enable_qr: false,
  enableFactualAppeal: false,
  regrade: false,
  regrade_dry: false,
};

/**
 * Stage 1 (`INIT_SEATS`): validates debater profiles and families, refuses disallowed
 * debaters (`minimax`/`deepseek`) or dual `oracle` profiles, and locks Rev 45 v2 flags.
 */
export function stageInitSeats(cp: DebateCheckpoint): DebateCheckpoint {
  const { topic, defender, challenger } = cp.request;
  if (!String(topic || '').trim()) {
    throw new Error('INIT_SEATS: topic is required');
  }
  if (defender.profile === 'oracle' && challenger.profile === 'oracle') {
    throw new Error('INIT_SEATS: cannot assign oracle profile to both defender and challenger');
  }
  const defEng = String(defender.engine || '').toLowerCase();
  const chalEng = String(challenger.engine || '').toLowerCase();
  const defFam = String(defender.fam || '').toLowerCase();
  const chalFam = String(challenger.fam || '').toLowerCase();
  for (const banned of FORBIDDEN_DEBATER_FAMILIES) {
    if (
      defEng.includes(banned) ||
      chalEng.includes(banned) ||
      defFam.includes(banned) ||
      chalFam.includes(banned)
    ) {
      throw new Error(`INIT_SEATS: debater engine/family "${banned}" is barred`);
    }
  }
  return {
    ...cp,
    flags: {
      ...DEFAULT_REV45_FLAGS,
      ...(cp.request.flags || {}),
      regrade: Boolean(cp.request.regrade_run_token || cp.request.flags?.regrade),
      regrade_dry: Boolean(cp.request.regrade_dry || cp.request.flags?.regrade_dry),
    },
    stage_cursor: 'PRE_CHECKS',
  };
}

/**
 * Stage 2 (`PRE_CHECKS`): loads ordered judge roster, active `model_config_jfl`,
 * and runs `debate_topic_gate` (`Topic Fence`).
 */
export async function stagePreChecks(
  cp: DebateCheckpoint,
  transports: OrchestratorTransports,
): Promise<DebateCheckpoint> {
  const [judgeOrder, models, gate] = await Promise.all([
    transports.db.readJudgeOrder(),
    transports.db.readActiveModels(),
    transports.db.checkTopicGate(cp.request.topic),
  ]);
  if (!gate.ok) {
    throw new Error(`PRE_CHECKS: Topic Fence refused topic (${gate.reason || 'blocked'})`);
  }
  return {
    ...cp,
    topic_gate_ok: true,
    judge_order: judgeOrder,
    model_catalog: models.filter(m => m.active !== false),
    stage_cursor: 'ACCEPT_POSTURE',
  };
}

/**
 * Stage 3 (`ACCEPT_POSTURE`): when `lazy_accept` is false, runs concurrent `Promise.all`
 * posture acceptance across ordered judge candidates; when `lazy_accept` is true, defers
 * acceptance to on-demand calls.
 */
export async function stageAcceptPosture(
  cp: DebateCheckpoint,
  transports: OrchestratorTransports,
): Promise<DebateCheckpoint> {
  if (cp.flags.lazy_accept) {
    return {
      ...cp,
      posture_accepted: {},
      stage_cursor: 'RESOLVE_SEATS',
    };
  }
  const bySeat = new Map(cp.model_catalog.map(m => [m.seat, m]));
  const orderedSeats = cp.judge_order
    .map(s => bySeat.get(s))
    .filter((m): m is ModelSeatConfig => Boolean(m && m.can_judge !== false));

  const results = await Promise.all(
    orderedSeats.map(async m => {
      const res = await transports.llm.call({
        stage: 'ACCEPT_POSTURE',
        seat: m.seat,
        fam: m.fam,
        model: m.api_model,
        max_tokens: 256,
        temperature: 0,
        messages: [
          { role: 'system', content: 'Confirm you accept neutral judging posture under the debate rules.' },
          { role: 'user', content: 'Reply ACCEPT if you accept neutral judging posture.' },
        ],
      });
      return { seat: m.seat, ok: isPostureAccepted(res.text) };
    }),
  );

  const accepted: Record<string, boolean> = {};
  for (const r of results) accepted[r.seat] = r.ok;

  return {
    ...cp,
    posture_accepted: accepted,
    stage_cursor: 'RESOLVE_SEATS',
  };
}

/**
 * Strict posture acceptance check (DEFECT-P5-2):
 * requires explicit `ACCEPT` and rejects any refusal/negation phrasing.
 */
export function isPostureAccepted(replyText: unknown): boolean {
  const t = String(replyText || '').trim();
  if (!t) return false;
  if (
    /\b(?:REFUSE|REFUSED|REFUSING|DECLINE|DECLINED|DECLINING|REJECT|REJECTED|REJECTING)\b/i.test(t) ||
    /\b(?:DO\s+NOT|DON'T|CANNOT|CAN'T|WILL\s+NOT|WON'T|NOT)\s+ACCEPT\b/i.test(t)
  ) {
    return false;
  }
  return /\bACCEPT\b/i.test(t);
}

export const BACKUP_ENFORCER_ROSTER = ['sol62', 'grok', 'neon'] as const;

/**
 * Pure TypeScript port of Rev 48 `REV48-NEW45733-1` Part 3 (`Resolve Seats` `__EF2`):
 * picks the first active seat in `['sol62', 'grok', 'neon']` whose seat and provider family
 * differ from the primary `enforcer`, whose family and model do not collide with either debater,
 * and whose `max_tokens` (when present) is `> 0`. Returns `null` when no backup is eligible.
 */
export function selectBackupEnforcer(
  catalog: ModelSeatConfig[],
  primaryEnforcer: ModelSeatConfig | null,
  debaterFams: Set<string>,
  debaterModels: Set<string>,
): ModelSeatConfig | null {
  if (!primaryEnforcer) return null;
  const bySeat = new Map(catalog.map(m => [m.seat, m]));
  for (const seatName of BACKUP_ENFORCER_ROSTER) {
    const m = bySeat.get(seatName);
    if (!m || m.active === false || !m.api_model) continue;
    if (m.max_tokens !== undefined && Number(m.max_tokens) <= 0) continue;
    if (m.seat === primaryEnforcer.seat) continue;
    if (m.fam === primaryEnforcer.fam) continue;
    if (debaterFams.has(m.fam)) continue;
    if (debaterModels.has(m.api_model)) continue;
    return m;
  }
  return null;
}

/**
 * Stage 4 (`RESOLVE_SEATS`): enforces `BB-6993` (no judge shares a debater family unless
 * both debaters are `anthropic`), `ASK 601` (no judge shares a debater model), and
 * `ASK 608` (enforcer eligibility).
 */
export function stageResolveSeats(cp: DebateCheckpoint): DebateCheckpoint {
  const catalog = cp.model_catalog;
  const findDebater = (engine: string, fallbackFam: ModelSeatConfig['fam']): ModelSeatConfig => {
    const hit = catalog.find(m => m.seat === engine || m.api_model === engine);
    if (hit) return hit;
    return {
      seat: engine,
      fam: fallbackFam,
      api_model: engine,
      active: true,
      can_debate: true,
    };
  };

  const defender = findDebater(cp.request.defender.engine, cp.request.defender.fam || 'anthropic');
  const challenger = findDebater(cp.request.challenger.engine, cp.request.challenger.fam || 'openai');
  const bothAnthropic = defender.fam === 'anthropic' && challenger.fam === 'anthropic';
  const debaterFams = new Set([defender.fam, challenger.fam]);
  const debaterModels = new Set([defender.api_model, challenger.api_model]);

  const bySeat = new Map(catalog.map(m => [m.seat, m]));
  const eligibleJudges = cp.judge_order
    .map(s => bySeat.get(s))
    .filter((m): m is ModelSeatConfig => {
      if (!m || m.can_judge === false) return false;
      // ASK 601: no judge shares debater model
      if (debaterModels.has(m.api_model)) return false;
      // BB-6993: no judge shares debater family unless both debaters are anthropic
      if (!bothAnthropic && debaterFams.has(m.fam)) return false;
      // If eager posture acceptance ran, require acceptance
      if (!cp.flags.lazy_accept && cp.posture_accepted[m.seat] === false) return false;
      return true;
    });

  if (eligibleJudges.length < 3) {
    throw new Error(`RESOLVE_SEATS: need at least 3 eligible panel judges, found ${eligibleJudges.length}`);
  }

  const judges = eligibleJudges.slice(0, 3);
  const reserve = eligibleJudges[3] || null;
  const alternates = eligibleJudges.slice(4);
  const enforcer =
    catalog.find(m => m.can_enforce === true && !debaterModels.has(m.api_model)) ||
    catalog.find(m => m.can_enforce === true) ||
    null;
  const enforcer2 = selectBackupEnforcer(catalog, enforcer, debaterFams, debaterModels);

  return {
    ...cp,
    seats: {
      defender,
      challenger,
      judges,
      reserve,
      alternates,
      enforcer,
      enforcer2,
      single_judge: judges[0] || null,
    },
    stage_cursor: 'GUARD_OR_REGRADE_LOAD',
  };
}

/**
 * Stage 5 (`GUARD_OR_REGRADE_LOAD`):
 * - Fresh run: fetches guarded arsenal via `debate_arsenal_guarded` and binds it STRICTLY
 *   to the `oracle` debater side ONLY (Rulings 382/383: NEVER plain debaters or judges).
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
      stage_cursor: 'ROUNDS_D1_C4',
    };
  }

  const raw = await transports.db.readGuardedArsenal(cp.request.topic);
  return {
    ...cp,
    arsenal: {
      guards: filterActiveGuards(raw.guards),
      conclusions: raw.conclusions || [],
      tensions: raw.tensions || [],
      oracle_side: oracleSide,
    },
    stage_cursor: 'ROUNDS_D1_C4',
  };
}
