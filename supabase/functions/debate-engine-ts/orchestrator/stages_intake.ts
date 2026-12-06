import { filterActiveGuards } from '../core/round_audit.ts';
import {
  buildPostureReturnPrompt,
  checkPostureReply,
  formatArsenalBlocks,
  POSTURE_PROMPT,
} from '../prompts/intake_prompts.ts';
import type {
  CallCostEntry,
  DebateCheckpoint,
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

const JUDGE_EXCLUDED_SEATS = new Set(['qwen', 'deepseek', 'mimo']);
const SYNTHESIS_SEAT_NAME = 'deepseek_debate';
export const BACKUP_ENFORCER_ROSTER = ['sol62', 'grok', 'neon'] as const;

function normalizeApiModelId(model: string): string {
  return String(model || '')
    .trim()
    .toLowerCase()
    .replace(/^anthropic\//, '')
    .replace(/\./g, '-');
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

/**
 * Stage 1 (`INIT_SEATS`): validates debater profiles and families, allows `minimax4`
 * (Rev 48.1) while refusing other `minimax*`/`deepseek*` or dual `oracle` profiles,
 * and locks Rev 45 v2 / Rev 50 flags.
 */
export function stageInitSeats(cp: DebateCheckpoint): DebateCheckpoint {
  const { topic, defender, challenger } = cp.request;
  if (!String(topic || '').trim()) {
    throw new Error('INIT_SEATS: topic is required');
  }
  const defEngine = String(defender.engine || '').trim().toLowerCase();
  const chalEngine = String(challenger.engine || '').trim().toLowerCase();
  const defProfile = String(defender.profile || '').trim().toLowerCase() as DebateCheckpoint['request']['defender']['profile'];
  const chalProfile = String(challenger.profile || '').trim().toLowerCase() as DebateCheckpoint['request']['challenger']['profile'];
  if (defProfile === 'oracle' && chalProfile === 'oracle') {
    throw new Error('INIT_SEATS: cannot assign oracle profile to both defender and challenger');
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
      regrade: Boolean(cp.request.regrade_run_token || cp.request.flags?.regrade),
      regrade_dry: Boolean(cp.request.regrade_dry || cp.request.flags?.regrade_dry),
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
    judge_order_panel: orderDetailed.panel,
    judge_order_alternate: orderDetailed.alternate,
    model_catalog: models.filter(m => m.active !== false),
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
): Promise<{ exchange: PostureExchange; costs: CallCostEntry[] }> {
  const costs: CallCostEntry[] = [];
  const temp = postureTemperature(m);
  const maxTok = postureMaxTokens(m);
  const firstUserMsg = { role: 'user', content: POSTURE_PROMPT };

  try {
    const r1 = await transports.llm.call({
      stage: 'ACCEPT_POSTURE',
      seat: m.seat,
      fam: m.fam,
      model: m.api_model,
      max_tokens: maxTok,
      temperature: temp,
      ...(timeoutMs ? { timeout_ms: timeoutMs } : {}),
      messages: [firstUserMsg],
    });
    costs.push(
      r1.call_cost || {
        stage: 'ACCEPT_POSTURE',
        seat: m.seat,
        model: m.api_model,
        prompt_tokens: r1.prompt_tokens || 0,
        completion_tokens: r1.completion_tokens || 0,
        cost_usd: r1.cost_usd || 0,
      },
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
      ...(timeoutMs ? { timeout_ms: timeoutMs } : {}),
      messages: [...msgs, retUserMsg],
    });
    costs.push(
      r2.call_cost || {
        stage: 'ACCEPT_POSTURE_RETURN',
        seat: m.seat,
        model: m.api_model,
        prompt_tokens: r2.prompt_tokens || 0,
        completion_tokens: r2.completion_tokens || 0,
        cost_usd: r2.cost_usd || 0,
      },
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
    };
  }
}

/**
 * Stage 3 (`ACCEPT_POSTURE`):
 * - When `lazy_accept === true`: selects only the top 3 eligible panel seats upfront (or defers if none
 *   resolved yet), avoiding wasteful posture calls on unused alternates (`Accept Build` `lazy_accept`).
 * - When `lazy_accept === false`: runs concurrent `Promise.all` posture acceptance across all ordered
 *   judge candidates using verbatim Rev 50 17-commitment `POSTURE_PROMPT` + 1-return `FAULT` loop.
 */
export async function stageAcceptPosture(
  cp: DebateCheckpoint,
  transports: OrchestratorTransports,
): Promise<DebateCheckpoint> {
  if (cp.flags.lazy_accept) {
    return {
      ...cp,
      posture_accepted: {},
      posture_exchanges: {},
      stage_cursor: 'RESOLVE_SEATS',
    };
  }
  const bySeat = new Map(cp.model_catalog.map(m => [m.seat, m]));
  const orderedSeats = cp.judge_order
    .map(s => bySeat.get(s))
    .filter((m): m is ModelSeatConfig => Boolean(m && m.can_judge !== false && !JUDGE_EXCLUDED_SEATS.has(m.seat)));

  const results = await Promise.all(orderedSeats.map(m => acceptPostureForSeat(cp, m, transports)));

  const accepted: Record<string, boolean> = {};
  const exchanges: Record<string, PostureExchange> = {};
  const newCosts = [...cp.call_costs];
  for (const r of results) {
    accepted[r.exchange.seat] = r.exchange.placed;
    exchanges[r.exchange.seat] = r.exchange;
    newCosts.push(...r.costs);
  }

  return {
    ...cp,
    posture_accepted: accepted,
    posture_exchanges: exchanges,
    call_costs: newCosts,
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
  const primaryFam = String(primaryEnforcer.family || primaryEnforcer.fam || '').toLowerCase();
  const bySeat = new Map(catalog.map(m => [m.seat, m]));
  for (const seatName of BACKUP_ENFORCER_ROSTER) {
    const m = bySeat.get(seatName);
    if (!m || m.active === false || !m.api_model) continue;
    if (m.max_tokens !== undefined && Number(m.max_tokens) <= 0) continue;
    if (m.seat === primaryEnforcer.seat) continue;
    const mFam = String(m.family || m.fam || '').toLowerCase();
    if (mFam === primaryFam) continue;
    if (debaterFams.has(mFam)) continue;
    if (debaterModels.has(m.api_model)) continue;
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
 * (enforcer roster `['sol62','grok','neon']` + `enforcer2`), live `jfl_move` ordering,
 * explicit configured `panelSet` priority (honoring same-family explicit panel seats such
 * as Roster v18 `[sol, qwen4max, chatgpt]`), one-per-family diversity when filling remaining
 * slots from alternates, and `deepseek_debate` synthesis resolution.
 */
export function stageResolveSeats(cp: DebateCheckpoint): DebateCheckpoint {
  const catalog = cp.model_catalog;
  const engMap: Record<string, string> = {
    claude: 'claude_synthesis',
    deepseek: 'deepseek_debate',
  };
  const findDebater = (engine: string, fallbackFam: ModelSeatConfig['fam']): ModelSeatConfig => {
    const rawEng = String(engine || '').trim();
    const normEng = rawEng.toLowerCase();
    const mapped = engMap[normEng] || normEng;
    const hit = catalog.find(
      m =>
        m.seat.toLowerCase() === normEng ||
        m.seat.toLowerCase() === mapped ||
        m.api_model.toLowerCase() === normEng,
    );
    if (hit) return hit;
    return {
      seat: rawEng || normEng,
      fam: fallbackFam,
      family: fallbackFam,
      api_model: rawEng || normEng,
      active: true,
      can_debate: true,
    };
  };

  const defender = findDebater(cp.request.defender.engine, cp.request.defender.fam || 'anthropic');
  const challenger = findDebater(cp.request.challenger.engine, cp.request.challenger.fam || 'openai');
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

  // Live ASK 608 enforcer selection: prefer ['sol62','grok','neon'] non-debating, then explicit can_enforce
  let enforcer: ModelSeatConfig | null = null;
  for (const seatName of BACKUP_ENFORCER_ROSTER) {
    const m = bySeat.get(seatName);
    if (!m || m.active === false || !m.api_model) continue;
    if (debaterModels.has(m.api_model) || debaterNormModels.has(normalizeApiModelId(m.api_model))) continue;
    if (!bothAnthropic && debaterFams.has(String(m.family || m.fam).toLowerCase())) continue;
    enforcer = m;
    break;
  }
  if (!enforcer) {
    enforcer =
      catalog.find(m => m.can_enforce === true && !debaterModels.has(m.api_model)) ||
      catalog.find(m => m.can_enforce === true) ||
      null;
  }
  const enforcer2 = selectBackupEnforcer(catalog, enforcer, debaterFams, debaterModels);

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

  // Prefer excluding the primary enforcer from judging when >= 3 other judges are available
  const withoutEnf = enforcer ? orderedWithJfl.filter(m => m.seat !== enforcer!.seat) : orderedWithJfl;
  const judgePool = withoutEnf.length >= 3 ? withoutEnf : orderedWithJfl;

  if (judgePool.length < 3) {
    throw new Error(`RESOLVE_SEATS: need at least 3 eligible panel judges, found ${judgePool.length}`);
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
  const panelFams = new Set(judges.map(famOf).filter(Boolean));
  const remaining = judgePool.filter(m => !judgeSeats.has(m.seat));
  const reserve =
    remaining.find(m => !m.jfl_move && famOf(m) !== 'anthropic' && !panelFams.has(famOf(m))) ||
    remaining.find(m => !m.jfl_move && famOf(m) !== 'anthropic') ||
    remaining.find(m => !m.jfl_move) ||
    remaining[0] ||
    null;
  const alternates = remaining.filter(m => !reserve || m.seat !== reserve.seat);

  // Synthesis seat (`deepseek_debate` from live model_config_jfl; null if absent in minimal mocks)
  const synthRow = bySeat.get(SYNTHESIS_SEAT_NAME) || null;
  const synthesis: ModelSeatConfig | null = synthRow
    ? { ...synthRow, max_tokens: Math.max(Number(synthRow.max_tokens || 0), 20000) }
    : null;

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
      synthesis,
      panel_expected: judges.map(j => j.seat),
    },
    panel_meta: {
      prompts_sent: cp.panel_meta?.prompts_sent || [],
      panel_effective: judges.map(j => j.seat),
      panel_expected: judges.map(j => j.seat),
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
