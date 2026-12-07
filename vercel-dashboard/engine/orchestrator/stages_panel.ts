import {
  buildCureCacheKey,
  filterCurePromptItems,
  type CureRuleItemLike,
} from '../core/cure.ts';
import {
  parseEs2Replies,
  parseRereadReplyMap,
  type EnforcerItemMeta,
  type RereadParsedVerdict,
} from '../core/enforcer_parse.ts';
import {
  applyFactualAppealResponse,
  buildFactualAppealPrompt,
  detectDeterministicContradictionClaims,
  verifyFactualAppealClaims,
  type FactualAppealClaim,
  type JudgeFactualAppealResult,
} from '../core/factual_appeal.ts';
import type { BnsFactSpec, GateItemSpec } from '../core/gate.ts';
import {
  buildGrantsLists,
  buildPanelPreCheckBlock,
  buildPressedWitnessLedger,
  buildServedLabelsCitationHeader,
} from '../core/panel_artifacts.ts';
import type { CloseConConfirmedMeta, DeterministicCureAuditOptions, PressedWitnessMeta } from '../core/panel_cure_audit.ts';
import {
  extractJudgeEnforcerItems,
  runAlternateMerge,
  runCureEvaluate,
  runEnforcerAudit,
  runPanelPayloadsForSeat,
  runRereadAndGate,
  runSendBackBuild,
} from '../core/panel_pipeline.ts';
import { parseSendBackReply, type SendBackItemSpec } from '../core/sendback.ts';
import { runParseJudgment } from '../handlers/parse_judgment.ts';
import { checkRereadValidity, isFirstReadingRestated } from '../handlers/reread.ts';
import { runScorePanel } from '../handlers/score_panel.ts';
import {
  buildAgreementReminderTail,
  buildEnforcerFollowupMessages,
  buildGateUserPrompt,
  buildJudgeEnforcerMessages,
  buildNeutralPanelJudgeMessages,
  buildPanelCureUserPrompt,
  buildRereadMessages,
  buildSendBackUserPrompt,
} from '../prompts/panel_prompts.ts';
import { acceptPostureForSeat } from './stages_intake.ts';
import { toCallCostEntry } from './transports.ts';
import type {
  CallCostEntry,
  DebateCheckpoint,
  EnforcerLogEntry,
  JudgeSeatOutcome,
  LlmCallResponse,
  ModelSeatConfig,
  OrchestratorTransports,
  PendingPanelSub,
  PendingSendbackSeatResult,
  PostureExchange,
} from './types.ts';

const DEFAULT_PANEL_MAX_TOKENS = 16000;
/** Bounded per-judge HTTP timeout (9 min) leaving 260s headroom before Vercel 800s Fluid Compute SIGKILL. */
export const PANEL_CALL_TIMEOUT_MS = 540_000;
/** Bounded lazy-posture HTTP timeout (3 min) so posture + judge <= 720s < 800s. */
export const LAZY_POSTURE_TIMEOUT_MS = 180_000;
/** Suppress empty-reply second LLM call when Call #1 already consumed >= 5 min (prevents stacking inside 800s). */
export const EMPTY_RETRY_ELAPSED_CAP_MS = 300_000;

function logSlotProgress(
  stage: string,
  seat: string,
  phase: string,
  ms: number,
  ok: boolean,
  detail?: string,
): void {
  const extra = detail ? ` detail=${detail}` : '';
  console.log(`[debate-engine-ts] stage=${stage} seat=${seat} phase=${phase} ms=${ms} ok=${ok}${extra}`);
}

function seatMaxTokens(seatCfg?: Pick<ModelSeatConfig, 'max_tokens'> | null): number {
  const n = Number(seatCfg?.max_tokens || 0);
  return n > 0 ? n : DEFAULT_PANEL_MAX_TOKENS;
}

function findSeatConfig(cp: DebateCheckpoint, seat: string): ModelSeatConfig | null {
  if (cp.seats) {
    const pool = [
      ...cp.seats.judges,
      ...(cp.seats.reserve ? [cp.seats.reserve] : []),
      ...cp.seats.alternates,
      ...(cp.seats.enforcer ? [cp.seats.enforcer] : []),
      ...(cp.seats.enforcer2 ? [cp.seats.enforcer2] : []),
    ];
    const hit = pool.find(m => m.seat === seat);
    if (hit) return hit;
  }
  return cp.model_catalog.find(m => m.seat === seat) || null;
}

function unwrapPostureExchange(
  pe: PostureExchange | Array<{ role: string; content: string }> | undefined | null,
): Array<{ role: string; content: string }> {
  if (!pe) return [];
  if (Array.isArray(pe)) return pe;
  if (typeof pe === 'object' && Array.isArray(pe.exchange)) return pe.exchange;
  return [];
}

function buildAuditOptsForCheckpoint(cp: DebateCheckpoint): Omit<DeterministicCureAuditOptions, 'rounds'> {
  const kjvMap = new Map<string, string>();
  for (const rows of Object.values(cp.verse_sheets || {})) {
    for (const r of rows || []) {
      if (r && r.book && r.text) {
        const b = String(r.book).trim().replace(/^Psalm\b/i, 'Psalms');
        kjvMap.set(`${b} ${r.chapter}:${r.verse}`.toLowerCase(), String(r.text));
      }
    }
  }
  const ledger = buildPressedWitnessLedger(cp.rounds, {
    pressChecks: cp.assume_check?.press_checks || cp.enforcer_state?.press_checks || [],
  });
  const pressedWitnesses: PressedWitnessMeta[] = ledger.entries
    .filter(e => e.status !== 'OVER CAP')
    .map(e => ({
      side: e.side,
      premise: e.premise,
      ref: e.ref,
      status: e.status as 'PROVEN' | 'PROVEN BY REFERENCE' | 'UNPROVEN',
      refRound: e.proven_in || undefined,
      means: e.means || undefined,
    }));
  const closeConfirmed = Array.isArray(cp.close_enforcer?.confirmed)
    ? (cp.close_enforcer!.confirmed as CloseConConfirmedMeta[])
    : [];
  return {
    kjvMap: kjvMap.size > 0 ? kjvMap : null,
    closeEnforcerConfirmed: closeConfirmed,
    pressedWitnesses: pressedWitnesses.length > 0 ? pressedWitnesses : null,
    askedCitationCheck: true,
  };
}

function buildSeatJudgeMessages(
  cp: DebateCheckpoint,
  seat: string,
  overrideExchange?: PostureExchange | Array<{ role: string; content: string }> | null,
): Array<{ role: string; content: string }> {
  // Rulings 382/383: Judges receive ONLY the neutral Rev 50 rulebook, transcript, and
  // neutral computed artifacts (served label IDs only -- ZERO sight/conclusion/DG body text).
  const pe = overrideExchange !== undefined ? overrideExchange : cp.posture_exchanges?.[seat];
  const postureExchange = unwrapPostureExchange(pe);
  const qrQaText = cp.qr_result?.ran ? cp.qr_result.summary : null;

  const defServed =
    cp.request?.defender?.profile === 'oracle' ? cp.arsenal_raw?.served_labels || [] : [];
  const chalServed =
    cp.request?.challenger?.profile === 'oracle' ? cp.arsenal_raw?.served_labels || [] : [];
  const servedLabelsHeader =
    defServed.length > 0 || chalServed.length > 0
      ? buildServedLabelsCitationHeader(defServed, chalServed)
      : null;

  const hasRounds = Boolean(
    cp.rounds.CR1 || cp.rounds.DR1 || cp.rounds.DR2 || cp.rounds.CR3,
  );
  const pressedWitnessLedger = hasRounds
    ? buildPressedWitnessLedger(cp.rounds, {
        pressChecks: cp.assume_check?.press_checks || cp.enforcer_state?.press_checks || [],
      }).text
    : null;
  const grantsListsBlock = hasRounds ? buildGrantsLists(cp.rounds).text : null;
  const preCheckBlock = hasRounds
    ? buildPanelPreCheckBlock({
        closeEnforcer: cp.close_enforcer,
        assumeCheck: cp.assume_check,
        defenderNewVersesAudit: cp.grounding_summary?.defender_new_verses_audit || null,
        rounds: cp.rounds,
      })
    : null;
  const citeObj = cp.grounding_full?.citation_check as { citation_block?: string } | undefined;
  const citationCheckBlock =
    citeObj && typeof citeObj.citation_block === 'string' && citeObj.citation_block.trim()
      ? citeObj.citation_block
      : null;

  return buildNeutralPanelJudgeMessages({
    topic: cp.request.topic,
    rounds: cp.rounds,
    postureExchange,
    servedLabelsHeader,
    citationCheckBlock,
    synthesisText: cp.synthesis || null,
    pressedWitnessLedger,
    grantsListsBlock,
    preCheckBlock,
    qrQaText,
  });
}

async function ensureLazyPostureAccepted(
  cp: DebateCheckpoint,
  seatCfg: ModelSeatConfig,
  transports: OrchestratorTransports,
  timeoutMs = LAZY_POSTURE_TIMEOUT_MS,
): Promise<{
  exchange: PostureExchange | null;
  costs: CallCostEntry[];
}> {
  const existing = cp.posture_exchanges?.[seatCfg.seat];
  if (existing && Array.isArray(existing.exchange) && existing.exchange.length > 0) {
    return { exchange: existing, costs: [] };
  }
  if (!cp.flags.lazy_accept) {
    return { exchange: null, costs: [] };
  }
  // When lazy_accept is true, only invoke on-demand accept if the seat has not been accepted yet
  if (cp.posture_accepted?.[seatCfg.seat] === true) {
    return { exchange: null, costs: [] };
  }
  try {
    const res = await acceptPostureForSeat(cp, seatCfg, transports, timeoutMs);
    return { exchange: res.exchange, costs: res.costs };
  } catch {
    return { exchange: null, costs: [] };
  }
}

function parseJudgeSeatResponse(
  seatCfg: ModelSeatConfig,
  role: JudgeSeatOutcome['role'],
  rawText: string,
  conversationMessages: Array<{ role: string; content: string }>,
  finishReason?: string | null,
): JudgeSeatOutcome {
  let verdictTag = 'HELD';
  let defStanding = 'SELF-SUPPORTED';
  let chalStanding = 'PROP-DEPENDENT';
  let defConceded = 0;
  let chalConceded = 0;
  let engineWord: string | null = null;
  let drvItems: CureRuleItemLike[] = [];

  try {
    const parsedJson = JSON.parse(rawText) as Record<string, unknown>;
    if (typeof parsedJson.verdict_tag === 'string') verdictTag = parsedJson.verdict_tag;
    if (typeof parsedJson.defense_standing === 'string') defStanding = parsedJson.defense_standing;
    if (typeof parsedJson.challenge_standing === 'string') chalStanding = parsedJson.challenge_standing;
    if (Number.isInteger(parsedJson.conceded_links)) defConceded = Number(parsedJson.conceded_links);
    if (Number.isInteger(parsedJson.challenger_conceded_links)) {
      chalConceded = Number(parsedJson.challenger_conceded_links);
    }
    if (Array.isArray(parsedJson.drv_items)) {
      drvItems = parsedJson.drv_items as CureRuleItemLike[];
    }
  } catch {
    const parsed = runParseJudgment({ seat: seatCfg.seat, raw_payload: rawText });
    const s = parsed.summary;
    verdictTag = s.verdict_tag || 'HELD';
    defStanding = s.defense_standing || 'SELF-SUPPORTED';
    chalStanding = s.challenge_standing || 'PROP-DEPENDENT';
    defConceded = Number(s.conceded_links ?? 0);
    chalConceded = Number(s.challenger_conceded_links ?? 0);
    engineWord = s.engine_result_word || null;
  }

  return {
    seat: seatCfg.seat,
    pool_seat: seatCfg.seat,
    fam: seatCfg.fam,
    api_model: seatCfg.api_model,
    role,
    raw_text: rawText,
    framework_verdict: verdictTag,
    defense_standing: defStanding,
    challenge_standing: chalStanding,
    conceded_links: defConceded,
    challenger_conceded_links: chalConceded,
    engine_result_word: engineWord,
    finish_reason: finishReason ?? null,
    drv_items: drvItems,
    drv_uncured: 0,
    cure_skipped_trial_only: false,
    cure_llm_called: false,
    fum_called: false,
    removed: false,
    removed_reason: null,
    audit_marks: [],
    verdict_raw_before_cure: rawText,
    conversation_messages: [...conversationMessages, { role: 'assistant', content: rawText }],
  };
}

async function callJudgeWithEmptyRetry(
  transports: OrchestratorTransports,
  stage: string,
  seatCfg: ModelSeatConfig,
  cacheKey: string,
  messages: Array<{ role: string; content: string }>,
  opts: { timeoutMs?: number; emptyRetryElapsedCapMs?: number } = {},
): Promise<{
  res: LlmCallResponse;
  retried: boolean;
  elapsedMs: number;
}> {
  const maxTok = seatMaxTokens(seatCfg);
  const timeoutMs = opts.timeoutMs ?? PANEL_CALL_TIMEOUT_MS;
  const elapsedCapMs = opts.emptyRetryElapsedCapMs ?? EMPTY_RETRY_ELAPSED_CAP_MS;
  const t0 = Date.now();
  let res = await transports.llm.call({
    stage,
    seat: seatCfg.seat,
    fam: seatCfg.fam,
    model: seatCfg.api_model,
    max_tokens: maxTok,
    timeout_ms: timeoutMs,
    cache_key: cacheKey,
    conv_id: cacheKey,
    messages,
  });
  let retried = false;
  const firstElapsed = Date.now() - t0;
  if (!String(res.text || '').trim() && firstElapsed < elapsedCapMs) {
    retried = true;
    res = await transports.llm.call({
      stage: `${stage}_EMPTY_RETRY`,
      seat: seatCfg.seat,
      fam: seatCfg.fam,
      model: seatCfg.api_model,
      max_tokens: maxTok,
      timeout_ms: timeoutMs,
      cache_key: cacheKey,
      conv_id: cacheKey,
      messages,
    });
  }
  return { res, retried, elapsedMs: Date.now() - t0 };
}

function buildCureLogRows(
  runToken: string,
  outcome: JudgeSeatOutcome,
  seatRole: 'panel' | 'alternate',
  curePromptSent: string | null,
  cureReplyText: string | null,
): EnforcerLogEntry[] {
  const nowIso = new Date().toISOString();
  return (outcome.drv_items || []).map((it, idx) => {
    const isTrialSkipped = Boolean(it.trial_skipped) || it.live === false;
    const status = isTrialSkipped
      ? 'RECORD-ONLY'
      : it.status === 'CURED'
        ? 'CURED'
        : 'UNCURED';
    return {
      run_token: runToken,
      seat: outcome.seat,
      seat_role: seatRole,
      judge_model: outcome.api_model,
      kind: 'cure',
      rule: String(it.rule || 'K-B'),
      item: String(it.link || it.pair || (it.premise != null ? `Premise ${it.premise}` : `ITEM_${idx + 1}`)),
      flagged_line: it.line ? String(it.line) : null,
      prompt_sent: idx === 0 ? curePromptSent : null,
      full_reply: idx === 0 ? cureReplyText : null,
      response_line: it.response_line ? String(it.response_line) : null,
      cure_status: status,
      cure_reason: String(it.why || (status === 'CURED' ? 'CURED' : status === 'RECORD-ONLY' ? 'TRIAL rule (skipped under Trim A)' : 'UNCURED')),
      at: nowIso,
    };
  });
}

async function cureSingleSeat(
  cp: DebateCheckpoint,
  outcome: JudgeSeatOutcome,
  transports: OrchestratorTransports,
  stageLabel: string,
  seatRole: 'panel' | 'alternate' = 'panel',
): Promise<{
  outcome: JudgeSeatOutcome;
  costs: CallCostEntry[];
  logs: EnforcerLogEntry[];
}> {
  const filtered = filterCurePromptItems(outcome.drv_items, cp.flags.cure_trial_resend);
  if (filtered.skipLlm) {
    const evaluated = runCureEvaluate(outcome, null, cp.flags, cp.rounds);
    return {
      outcome: evaluated.outcome,
      costs: [],
      logs: buildCureLogRows(cp.run_token, evaluated.outcome, seatRole, null, null),
    };
  }

  const postureLines = cp.posture_exchanges?.[outcome.seat]?.lines || null;
  const cureUserPrompt = buildPanelCureUserPrompt(
    filtered.liveItems.map(it => ({
      rule: String(it.rule || 'K-B'),
      link: it.link ? String(it.link) : null,
      line: it.line ? String(it.line) : null,
      why: it.why ? String(it.why) : null,
      premise: typeof it.premise === 'number' ? it.premise : null,
    })),
    postureLines,
  );
  const baseThread =
    outcome.conversation_messages && outcome.conversation_messages.length > 0
      ? outcome.conversation_messages
      : [
          { role: 'system', content: 'Address each flagged live debate-rule defect below.' },
          { role: 'assistant', content: outcome.raw_text },
        ];
  const cureMessages = [...baseThread, { role: 'user', content: cureUserPrompt }];
  const cacheKey = buildCureCacheKey(cp.run_token, outcome.pool_seat || outcome.seat, null, 'judge');
  const maxTok = seatMaxTokens(findSeatConfig(cp, outcome.seat));

  const cureT0 = Date.now();
  const res = await transports.llm.call({
    stage: stageLabel,
    seat: outcome.seat,
    fam: outcome.fam,
    model: outcome.api_model,
    max_tokens: maxTok,
    timeout_ms: PANEL_CALL_TIMEOUT_MS,
    cache_key: cacheKey,
    conv_id: cacheKey,
    messages: cureMessages,
  });
  logSlotProgress(stageLabel, outcome.seat, 'cure', Date.now() - cureT0, true);
  const costs: CallCostEntry[] = [
    toCallCostEntry(stageLabel, outcome.seat, outcome.api_model, res),
  ];

  let evaluated = runCureEvaluate(outcome, res.text, cp.flags, cp.rounds);
  let thread = [...cureMessages, { role: 'assistant', content: res.text }];
  let lastReply = res.text;

  // Focused FUM follow-up if live items remain uncured after Cure 1
  if (evaluated.fum_needed) {
    const uncuredLive = evaluated.outcome.drv_items.filter(
      it => it.live !== false && it.status === 'UNCURED',
    );
    const fumPrompt =
      'FOLLOW-UP (FUM): The items below remained uncured in your cure reply. ' +
      'Provide a direct CURED answer or retract the flagged line.\n\n' +
      buildPanelCureUserPrompt(
        uncuredLive.map(it => ({
          rule: String(it.rule || 'K-B'),
          link: it.link ? String(it.link) : null,
          line: it.line ? String(it.line) : null,
          why: it.why ? String(it.why) : null,
          premise: typeof it.premise === 'number' ? it.premise : null,
        })),
        postureLines,
      );
    const fumMessages = [...thread, { role: 'user', content: fumPrompt }];
    const fumT0 = Date.now();
    const fumRes = await transports.llm.call({
      stage: `${stageLabel}_FUM`,
      seat: outcome.seat,
      fam: outcome.fam,
      model: outcome.api_model,
      max_tokens: maxTok,
      timeout_ms: PANEL_CALL_TIMEOUT_MS,
      cache_key: cacheKey,
      conv_id: cacheKey,
      messages: fumMessages,
    });
    logSlotProgress(stageLabel, outcome.seat, 'fum', Date.now() - fumT0, true);
    costs.push(toCallCostEntry(`${stageLabel}_FUM`, outcome.seat, outcome.api_model, fumRes));
    const fumEval = runCureEvaluate(evaluated.outcome, fumRes.text, cp.flags, cp.rounds);
    thread = [...fumMessages, { role: 'assistant', content: fumRes.text }];
    lastReply = fumRes.text;
    evaluated = {
      ...fumEval,
      outcome: {
        ...fumEval.outcome,
        fum_called: true,
      },
    };
  }

  return {
    outcome: {
      ...evaluated.outcome,
      conversation_messages: thread,
    },
    costs,
    logs: buildCureLogRows(cp.run_token, evaluated.outcome, seatRole, cureUserPrompt, lastReply),
  };
}

/**
 * Stage 11 (`PANEL_BUILD`): builds strictly neutral Rev 50 judge prompts for all 3 panel seats
 * (unwrapping PostureExchange cleanly and preserving __agrTail).
 */
export function stagePanelBuild(cp: DebateCheckpoint): DebateCheckpoint {
  if (!cp.seats) throw new Error('PANEL_BUILD: seats not resolved');
  const panelPrompts = cp.seats.judges.map(j => ({
    seat: j.seat,
    fam: j.fam,
    api_model: j.api_model,
    messages: buildSeatJudgeMessages(cp, j.seat),
  }));
  return {
    ...cp,
    panel_prompts: panelPrompts,
    panel_meta: {
      ...(cp.panel_meta || {}),
      panel_expected: cp.seats.judges.map(j => j.seat),
    },
    stage_cursor: cp.flags.enable_qr ? 'QR_ROUND' : 'PANEL_JUDGING',
  };
}

/**
 * Stage 12 (`QR_ROUND`): optional question round before panel judging.
 */
export function stageQrRound(cp: DebateCheckpoint): DebateCheckpoint {
  return {
    ...cp,
    qr_result: { ran: cp.flags.enable_qr, summary: cp.flags.enable_qr ? 'QR completed' : 'QR skipped' },
    stage_cursor: 'PANEL_JUDGING',
  };
}

/**
 * Stage 13 (`PANEL_JUDGING`): dispatches ONLY the 3 panel judge calls CONCURRENTLY via `Promise.all`,
 * with bounded `PANEL_CALL_TIMEOUT_MS` (540s), on-demand lazy posture acceptance (180s),
 * elapsed-bounded empty-reply retry (<300s), and per-slot timing logs.
 * If exactly 1 slot fails, persists the 2 succeeded judges immediately and yields `PANEL_RESERVE_SUB`
 * so Reserve/Alternate substitution never stacks sequentially inside the same 800s invocation.
 */
export async function stagePanelJudging(
  cp: DebateCheckpoint,
  transports: OrchestratorTransports,
): Promise<DebateCheckpoint> {
  if (!cp.seats) throw new Error('PANEL_JUDGING: seats not resolved');
  const stageT0 = Date.now();
  logSlotProgress('PANEL_JUDGING', 'all', 'start', 0, true, `slots=${cp.panel_prompts.length}`);
  const newCosts = [...cp.call_costs];
  const updatedPostureExchanges = { ...(cp.posture_exchanges || {}) };
  const updatedPostureAccepted = { ...(cp.posture_accepted || {}) };

  const slotResults = await Promise.all(
    cp.panel_prompts.map(async (p, idx) => {
      const seatCfg = cp.seats!.judges[idx];
      const slotT0 = Date.now();
      logSlotProgress('PANEL_JUDGING', p.seat, 'start', 0, true);
      try {
        let msgs = p.messages;
        if (cp.flags.lazy_accept) {
          const existingPe = updatedPostureExchanges[seatCfg.seat];
          if (existingPe) {
            if (!existingPe.placed) {
              throw new Error(`Lazy posture rejected for ${seatCfg.seat} (${existingPe.status})`);
            }
            msgs = buildSeatJudgeMessages(cp, seatCfg.seat, existingPe);
          } else if (updatedPostureAccepted[seatCfg.seat] !== true) {
            const pT0 = Date.now();
            const lazy = await ensureLazyPostureAccepted(cp, seatCfg, transports);
            for (const c of lazy.costs) newCosts.push(c);
            if (lazy.exchange) {
              updatedPostureExchanges[seatCfg.seat] = lazy.exchange;
              updatedPostureAccepted[seatCfg.seat] = lazy.exchange.placed;
            } else {
              updatedPostureAccepted[seatCfg.seat] = false;
            }
            const placed = Boolean(lazy.exchange && lazy.exchange.placed);
            logSlotProgress('PANEL_JUDGING', p.seat, 'posture', Date.now() - pT0, placed, lazy.exchange?.status || 'ERROR');
            if (!placed) {
              throw new Error(
                `Lazy posture rejected for ${seatCfg.seat} (${lazy.exchange?.status || 'ERROR'})`,
              );
            }
            msgs = buildSeatJudgeMessages(cp, seatCfg.seat, lazy.exchange);
          }
        }
        const jT0 = Date.now();
        const { res, retried } = await callJudgeWithEmptyRetry(
          transports,
          'PANEL_JUDGING',
          seatCfg,
          `${cp.run_token}:judge:${p.seat}`,
          msgs,
          { timeoutMs: PANEL_CALL_TIMEOUT_MS },
        );
        logSlotProgress('PANEL_JUDGING', p.seat, 'judge', Date.now() - jT0, true, retried ? 'retried=true' : undefined);
        newCosts.push(toCallCostEntry('PANEL_JUDGING', p.seat, p.api_model, res));
        const parsed = parseJudgeSeatResponse(
          seatCfg,
          'panel',
          res.text,
          msgs,
          res.finish_reason,
        );
        const audited = runPanelPayloadsForSeat(parsed, cp.rounds, buildAuditOptsForCheckpoint(cp));
        return { ok: true as const, idx, outcome: audited.outcome };
      } catch (err) {
        const reason = err instanceof Error ? err.message : String(err);
        logSlotProgress('PANEL_JUDGING', p.seat, 'fail', Date.now() - slotT0, false, reason.slice(0, 120));
        return {
          ok: false as const,
          idx,
          seat: p.seat,
          reason,
        };
      }
    }),
  );

  const failedSlots = slotResults.filter(r => !r.ok);
  if (failedSlots.length > 1) {
    logSlotProgress('PANEL_JUDGING', 'all', 'fail', Date.now() - stageT0, false, `failed=${failedSlots.length}`);
    throw new Error(`PANEL_JUDGING: ${failedSlots.length} panel slots failed (max 1 reserve substitution)`);
  }

  const succeededOutcomes = slotResults.filter(r => r.ok).map(r => r.outcome);
  if (failedSlots.length === 1) {
    const failed = failedSlots[0];
    const pendingSub: PendingPanelSub = {
      failed_slot_idx: failed.idx,
      failed_seat: failed.seat,
      failed_reason: failed.reason,
      succeeded_outcomes: succeededOutcomes,
    };
    logSlotProgress(
      'PANEL_JUDGING',
      failed.seat,
      'yield_reserve',
      Date.now() - stageT0,
      true,
      `slot=${failed.idx} saved=${succeededOutcomes.length}`,
    );
    return {
      ...cp,
      posture_exchanges: updatedPostureExchanges,
      posture_accepted: updatedPostureAccepted,
      panel_judgments: succeededOutcomes,
      pending_panel_sub: pendingSub,
      call_costs: newCosts,
      stage_cursor: 'PANEL_RESERVE_SUB',
    };
  }

  logSlotProgress('PANEL_JUDGING', 'all', 'done', Date.now() - stageT0, true, `seated=${succeededOutcomes.length}`);
  return {
    ...cp,
    posture_exchanges: updatedPostureExchanges,
    posture_accepted: updatedPostureAccepted,
    panel_judgments: succeededOutcomes,
    pending_panel_sub: null,
    call_costs: newCosts,
    stage_cursor: 'PANEL_CURING',
  };
}

/**
 * Stage 13b (`PANEL_RESERVE_SUB`): dedicated checkpointed Reserve/Alternate substitution stage.
 * Runs ONLY when exactly 1 panel slot failed in `PANEL_JUDGING`, merging the substitute in exact
 * slot order with the 2 saved panel outcomes before advancing to `PANEL_CURING`.
 */
export async function stagePanelReserveSub(
  cp: DebateCheckpoint,
  transports: OrchestratorTransports,
): Promise<DebateCheckpoint> {
  if (!cp.seats) throw new Error('PANEL_RESERVE_SUB: seats not resolved');
  const pending = cp.pending_panel_sub;
  if (!pending) {
    throw new Error('PANEL_RESERVE_SUB: missing pending_panel_sub');
  }

  const stageT0 = Date.now();
  logSlotProgress(
    'PANEL_RESERVE_SUB',
    pending.failed_seat,
    'start',
    0,
    true,
    `slot=${pending.failed_slot_idx}`,
  );
  const newCosts = [...cp.call_costs];
  const updatedPostureExchanges = { ...(cp.posture_exchanges || {}) };
  const updatedPostureAccepted = { ...(cp.posture_accepted || {}) };

  const alreadyInPanel = new Set(cp.seats.judges.map(j => j.seat));
  const subCandidates: ModelSeatConfig[] = [
    ...(cp.seats.reserve ? [cp.seats.reserve] : []),
    ...cp.seats.alternates.filter(
      a => !alreadyInPanel.has(a.seat) && a.seat !== cp.seats!.reserve?.seat,
    ),
  ];
  if (subCandidates.length === 0) {
    logSlotProgress('PANEL_RESERVE_SUB', pending.failed_seat, 'fail', Date.now() - stageT0, false, 'no_reserve');
    throw new Error(
      `PANEL_RESERVE_SUB: slot ${pending.failed_slot_idx} (${pending.failed_seat}) failed and no reserve seat is available`,
    );
  }

  let chosenSub: ModelSeatConfig | null = null;
  let chosenPe: PostureExchange | null = null;
  const rejectedSubs: string[] = [];
  for (const cand of subCandidates) {
    if (updatedPostureAccepted[cand.seat] === false) {
      rejectedSubs.push(`${cand.seat}:REFUSED_PREV`);
      continue;
    }
    let candPe: PostureExchange | null = updatedPostureExchanges[cand.seat] || null;
    if (cp.flags.lazy_accept) {
      if (!candPe && updatedPostureAccepted[cand.seat] !== true) {
        const pT0 = Date.now();
        const lazy = await ensureLazyPostureAccepted(cp, cand, transports);
        for (const c of lazy.costs) newCosts.push(c);
        if (lazy.exchange) {
          candPe = lazy.exchange;
          updatedPostureExchanges[cand.seat] = lazy.exchange;
          updatedPostureAccepted[cand.seat] = lazy.exchange.placed;
        } else {
          updatedPostureAccepted[cand.seat] = false;
        }
        logSlotProgress(
          'PANEL_RESERVE_SUB',
          cand.seat,
          'posture',
          Date.now() - pT0,
          Boolean(lazy.exchange?.placed),
          lazy.exchange?.status || 'ERROR',
        );
      }
      if (updatedPostureAccepted[cand.seat] !== true && (!candPe || !candPe.placed)) {
        rejectedSubs.push(`${cand.seat}:${candPe?.status || 'ERROR'}`);
        continue;
      }
    }
    chosenSub = cand;
    chosenPe = candPe;
    break;
  }

  if (!chosenSub) {
    logSlotProgress('PANEL_RESERVE_SUB', pending.failed_seat, 'fail', Date.now() - stageT0, false, 'no_accepted_sub');
    throw new Error(
      `PANEL_RESERVE_SUB: slot ${pending.failed_slot_idx} (${pending.failed_seat}) failed and no substitute accepted posture (${rejectedSubs.join(', ')})`,
    );
  }

  const reserveMsgs = buildSeatJudgeMessages(cp, chosenSub.seat, chosenPe);
  const jT0 = Date.now();
  const { res, retried } = await callJudgeWithEmptyRetry(
    transports,
    'RESERVE_JUDGING',
    chosenSub,
    `${cp.run_token}:judge:${chosenSub.seat}`,
    reserveMsgs,
    { timeoutMs: PANEL_CALL_TIMEOUT_MS },
  );
  logSlotProgress(
    'PANEL_RESERVE_SUB',
    chosenSub.seat,
    'judge',
    Date.now() - jT0,
    true,
    retried ? 'retried=true' : undefined,
  );
  newCosts.push(toCallCostEntry('RESERVE_JUDGING', chosenSub.seat, chosenSub.api_model, res));

  const subRecord = {
    slot: pending.failed_slot_idx,
    failed_seat: pending.failed_seat,
    substitute: chosenSub.seat,
    reason: pending.failed_reason,
    at: new Date().toISOString(),
    retried,
  };
  const parsed = parseJudgeSeatResponse(
    chosenSub,
    'reserve',
    res.text,
    reserveMsgs,
    res.finish_reason,
  );
  const audited = runPanelPayloadsForSeat(parsed, cp.rounds, buildAuditOptsForCheckpoint(cp));

  const outcomes = [...pending.succeeded_outcomes];
  outcomes.splice(pending.failed_slot_idx, 0, audited.outcome);
  logSlotProgress('PANEL_RESERVE_SUB', chosenSub.seat, 'done', Date.now() - stageT0, true, `seated=${outcomes.length}`);

  return {
    ...cp,
    posture_exchanges: updatedPostureExchanges,
    posture_accepted: updatedPostureAccepted,
    panel_judgments: outcomes,
    panel_substitution: subRecord,
    pending_panel_sub: null,
    call_costs: newCosts,
    stage_cursor: 'PANEL_CURING',
  };
}

/**
 * Stage 14 (`PANEL_CURING`): dispatches all 3 panel cure checks CONCURRENTLY via `Promise.all`,
 * honoring Rev 45 v2 Trim A, BB-7417 exact rule set, per-item cure parsing, FUM follow-up,
 * and REV50-5a/5b/5c sync.
 */
export async function stagePanelCuring(
  cp: DebateCheckpoint,
  transports: OrchestratorTransports,
): Promise<DebateCheckpoint> {
  const stageT0 = Date.now();
  logSlotProgress('PANEL_CURING', 'all', 'start', 0, true, `judges=${cp.panel_judgments.length}`);
  const newCosts = [...cp.call_costs];
  const newLogs = [...cp.enforcer_log];
  const curedResults = await Promise.all(
    cp.panel_judgments.map(j => cureSingleSeat(cp, j, transports, 'PANEL_CURING', 'panel')),
  );

  const updated: JudgeSeatOutcome[] = [];
  for (const r of curedResults) {
    updated.push(r.outcome);
    for (const c of r.costs) newCosts.push(c);
    for (const l of r.logs) newLogs.push(l);
  }
  logSlotProgress('PANEL_CURING', 'all', 'done', Date.now() - stageT0, true);

  return {
    ...cp,
    panel_judgments: updated,
    enforcer_log: newLogs,
    call_costs: newCosts,
    stage_cursor: 'ENFORCERS',
  };
}

/**
 * Shared Stage 15 / Alternate Enforcer runner (`NEW-TS2-3` + `NEW-TS2-5`):
 * 1. Runs K-S3 Cure Follow-Up Enforcer (honoring Rev 45 v2 Trim D-d1).
 * 2. Runs the 2-message cached Judge Enforcer (`buildJudgeEnforcerMessages`, shared
 *    `${run_token}:judge_enforcer:${enf.seat}` cache key) over extracted `E-ANS`/`E-COL`/
 *    `E-PREM`/`E-HOLD`/`E-KEY`/`E-RES` items for all active seats in `seatOutcomes`.
 * 3. Populates `sb_items` on each seat from enforcer `DISAGREE` rows and tags every
 *    logged row with `seat_role: seatRole` (`panel` or `alternate`).
 */
async function runJudgeEnforcerForSeats(
  cp: DebateCheckpoint,
  seatOutcomes: JudgeSeatOutcome[],
  transports: OrchestratorTransports | undefined,
  seatRole: 'panel' | 'alternate',
  stagePrefix: string,
): Promise<{
  outcomes: JudgeSeatOutcome[];
  logs: EnforcerLogEntry[];
  costs: CallCostEntry[];
}> {
  const newCosts: CallCostEntry[] = [];
  const newLogs: EnforcerLogEntry[] = [];
  const enf = cp.seats?.enforcer || null;
  const activeSeats = seatOutcomes.filter(j => !j.removed);

  // 1. K-S3 Cure Follow-Up Enforcer (Trim D-d1)
  const ks3Items = activeSeats.flatMap(j =>
    j.drv_items.filter(it => it.rule === 'K-S3' && it.live !== false),
  );
  const ks3Expected = ks3Items.map((_, idx) => `K${idx + 1}.1`);
  let ks3Reply: string | null = null;
  if (ks3Items.length > 0 && transports && enf) {
    const cacheKey = `${cp.run_token}:enforcer:${enf.seat}`;
    const itemsText = ks3Items
      .map((it, idx) => `ITEM K${idx + 1}.1 (K-S3):\n${String(it.why || it.line || '')}`)
      .join('\n\n');
    const msgs = buildEnforcerFollowupMessages(itemsText);
    const res = await transports.llm.call({
      stage: stagePrefix === 'PANEL' ? 'ENFORCERS' : `${stagePrefix}_KS3_ENFORCER`,
      seat: enf.seat,
      fam: enf.fam,
      model: enf.api_model,
      max_tokens: seatMaxTokens(enf),
      timeout_ms: PANEL_CALL_TIMEOUT_MS,
      cache_key: cacheKey,
      conv_id: cacheKey,
      messages: msgs,
    });
    ks3Reply = res.text;
    newCosts.push(
      toCallCostEntry(
        stagePrefix === 'PANEL' ? 'ENFORCERS' : `${stagePrefix}_KS3_ENFORCER`,
        enf.seat,
        enf.api_model,
        res,
      ),
    );
  }
  const ks3Audit = runEnforcerAudit(activeSeats, ks3Expected, ks3Reply, cp.run_token, seatRole);
  for (const l of ks3Audit.logs) newLogs.push(l);

  // 2. Core Substantive Judge Enforcer (2-message cached prefix via buildJudgeEnforcerMessages)
  const jeItems = extractJudgeEnforcerItems(activeSeats);
  const seatSbMap = new Map<string, Array<Record<string, unknown>>>();
  if (jeItems.length > 0 && transports && enf) {
    const cacheKey = `${cp.run_token}:judge_enforcer:${enf.seat}`;
    const hasEKey = jeItems.some(it => it.rule === 'E-KEY');
    const eKeyNote = hasEKey
      ? "RULE E-KEY (a KEYSTONE line): verify that the keystone grade (STANDS, BROKEN, or WITHDRAWN) agrees with this judge's own collision lines on the last declared link D<n> and with Commitments 1, 8, 13, and 15; AGREE when it follows, DISAGREE with RIGHT: STANDS | BROKEN | DOES NOT FOLLOW when it does not.\n\n"
      : '';
    const itemsText =
      eKeyNote +
      jeItems
        .map(it => `ITEM ${it.id} (${it.rule}; seat ${it.seat}):\n${it.line}`)
        .join('\n\n');
    const msgs = buildJudgeEnforcerMessages(cp.rounds, itemsText);
    const enfStage = stagePrefix === 'PANEL' ? 'JUDGE_ENFORCER' : `${stagePrefix}_ENFORCER`;
    const enfT0 = Date.now();
    const res = await transports.llm.call({
      stage: enfStage,
      seat: enf.seat,
      fam: enf.fam,
      model: enf.api_model,
      max_tokens: seatMaxTokens(enf),
      timeout_ms: PANEL_CALL_TIMEOUT_MS,
      cache_key: cacheKey,
      conv_id: cacheKey,
      messages: msgs,
    });
    logSlotProgress(enfStage, enf.seat, 'enforcer', Date.now() - enfT0, true, `items=${jeItems.length}`);
    newCosts.push(toCallCostEntry(enfStage, enf.seat, enf.api_model, res));
    const jeAudit = runEnforcerAudit(activeSeats, jeItems, res.text, cp.run_token, seatRole);
    for (const l of jeAudit.logs) {
      if (l.item !== 'ENFORCER_FOLLOWUP') newLogs.push(l);
    }
    let sidSeq = 0;
    for (const d of jeAudit.disagreements) {
      const list = seatSbMap.get(d.seat) || [];
      list.push({
        sid: `S${++sidSeq}`,
        rule: d.rule,
        line: d.flagged_line,
        why: d.reason,
        enforcer_id: d.id,
      });
      seatSbMap.set(d.seat, list);
    }
  }

  const updated = seatOutcomes.map(j => {
    const added = seatSbMap.get(j.seat);
    if (!added || added.length === 0) return j;
    return {
      ...j,
      sb_items: [...(j.sb_items || []), ...added],
    };
  });

  return { outcomes: updated, logs: newLogs, costs: newCosts };
}

/**
 * Stage 15 (`ENFORCERS`):
 * 1. Runs K-S3 Cure Follow-Up Enforcer (honoring Rev 45 v2 Trim D-d1).
 * 2. Runs real 2-message cached Judge Enforcer (`JUDGE_ENFORCER`, `buildJudgeEnforcerMessages`)
 *    over extracted `E-ANS`/`E-COL`/`E-PREM`/`E-HOLD`/`E-KEY`/`E-RES` items from seated judgments.
 * 3. Populates `outcome.sb_items` on each judge seat from enforcer `DISAGREE` rows so
 *    `stageSendbackRereadGate` executes live Send-Back -> Reread -> Gate!
 */
export async function stageEnforcers(
  cp: DebateCheckpoint,
  transports?: OrchestratorTransports,
): Promise<DebateCheckpoint> {
  const enfRes = await runJudgeEnforcerForSeats(cp, cp.panel_judgments, transports, 'panel', 'PANEL');
  return {
    ...cp,
    panel_judgments: enfRes.outcomes,
    enforcer_log: [...cp.enforcer_log, ...enfRes.logs],
    call_costs: [...cp.call_costs, ...enfRes.costs],
    stage_cursor: 'SENDBACK_REREAD_GATE',
  };
}

function postAlternatesNextStage(cp: DebateCheckpoint): 'JUDGE_CONTRADICTION' | 'FACTUAL_APPEAL' | 'SCORE_PANEL' {
  if (cp.flags.regrade) return 'JUDGE_CONTRADICTION';
  return cp.flags.enableFactualAppeal ? 'FACTUAL_APPEAL' : 'SCORE_PANEL';
}

function toBnsFacts(cp: DebateCheckpoint): BnsFactSpec[] {
  const raw = cp.assume_check?.both_not_stated || [];
  return raw.map(x => ({
    side: x.side,
    n: x.premise_num,
    fact: x.fact,
  }));
}

async function runSeatSendBackOnly(
  cp: DebateCheckpoint,
  outcome: JudgeSeatOutcome,
  transports: OrchestratorTransports | undefined,
  stagePrefix: string,
): Promise<{
  pending: PendingSendbackSeatResult | null;
  costs: CallCostEntry[];
  itemsSent: number;
}> {
  const seatRawSb: SendBackItemSpec[] = Array.isArray(outcome.sb_items)
    ? (outcome.sb_items as unknown as SendBackItemSpec[])
    : [];
  const sbBuilt = runSendBackBuild(seatRawSb, cp.flags);
  const costs: CallCostEntry[] = [];

  if (sbBuilt.items.length === 0 || !transports) {
    return { pending: null, costs, itemsSent: sbBuilt.items.length };
  }

  const baseThread = outcome.conversation_messages || [];
  const tail = buildAgreementReminderTail(baseThread);
  const sbPrompt = buildSendBackUserPrompt(
    sbBuilt.items.map(it => ({
      sid: it.sid,
      rule: String(it.rule || 'E-ANS'),
      flagged_line: it.line || null,
      reason: String(it.why || it.rule || 'E-ANS'),
    })),
    tail,
  );
  const sbMessages = [...baseThread, { role: 'user', content: sbPrompt }];
  const cacheKey = buildCureCacheKey(cp.run_token, outcome.pool_seat || outcome.seat, null, 'judge');
  const maxTok = seatMaxTokens(findSeatConfig(cp, outcome.seat));

  const sbT0 = Date.now();
  const sbRes = await transports.llm.call({
    stage: `${stagePrefix}_SENDBACK`,
    seat: outcome.seat,
    fam: outcome.fam,
    model: outcome.api_model,
    max_tokens: maxTok,
    timeout_ms: PANEL_CALL_TIMEOUT_MS,
    cache_key: cacheKey,
    conv_id: cacheKey,
    messages: sbMessages,
  });
  logSlotProgress(`${stagePrefix}_SENDBACK`, outcome.seat, 'sendback', Date.now() - sbT0, true, `items=${sbBuilt.items.length}`);
  costs.push(toCallCostEntry(`${stagePrefix}_SENDBACK`, outcome.seat, outcome.api_model, sbRes));

  return {
    pending: {
      seat: outcome.seat,
      sb_items: sbBuilt.items,
      sb_reply: sbRes.text,
      sb_messages: sbMessages,
      tail,
    },
    costs,
    itemsSent: sbBuilt.items.length,
  };
}

async function runSeatRereadAndGateFromPending(
  cp: DebateCheckpoint,
  outcome: JudgeSeatOutcome,
  pending: PendingSendbackSeatResult,
  transports: OrchestratorTransports | undefined,
  seatRole: 'panel' | 'alternate',
  stagePrefix: string,
): Promise<{
  outcome: JudgeSeatOutcome;
  logs: EnforcerLogEntry[];
  costs: CallCostEntry[];
}> {
  const bnsFacts = toBnsFacts(cp);
  const costs: CallCostEntry[] = [];
  const extraLogs: EnforcerLogEntry[] = [];
  const cacheKey = buildCureCacheKey(cp.run_token, outcome.pool_seat || outcome.seat, null, 'judge');
  const maxTok = seatMaxTokens(findSeatConfig(cp, outcome.seat));

  // Second-Reading (Reread) Enforcer call on replaced CHANGE TO lines (`NEW-TS1-5`)
  const parsedSb = parseSendBackReply(pending.sb_reply, pending.sb_items);
  const changedItems = pending.sb_items.filter(
    it => parsedSb[it.sid]?.ans === 'CHANGE' && parsedSb[it.sid]?.to,
  );
  const extraGateItems: Array<Omit<GateItemSpec, 'gid'>> = [];
  const enf = cp.seats?.enforcer || null;
  if (changedItems.length > 0 && enf && transports) {
    const rrCacheKey = `${cp.run_token}:judge_enforcer:${enf.seat}`;
    const stagedRr = changedItems.map(it => {
      const rec = it as unknown as { enforcer_id?: string };
      const rawEnfId = String(rec.enforcer_id || '').trim().toUpperCase();
      const rrId = /^[A-Z]+\d+\.\d+$/.test(rawEnfId) ? rawEnfId : `${it.sid.toUpperCase()}.1`;
      return {
        it,
        rrId,
        to: String(parsedSb[it.sid]?.to || ''),
      };
    });
    const rrBlock = stagedRr
      .map(
        x =>
          `ITEM ${x.rrId.split('.')[0]} (${x.it.rule}):\nREPLY LINE DUE: ${x.rrId}\nTHE FIRST READING: ${String(x.it.why || '')}\nTHE REPLACED LINE: ${x.to}`,
      )
      .join('\n\n');
    const rrMsgs = buildRereadMessages(cp.rounds, rrBlock);
    const rrT0 = Date.now();
    const rrRes = await transports.llm.call({
      stage: `${stagePrefix}_REREAD`,
      seat: enf.seat,
      fam: enf.fam,
      model: enf.api_model,
      max_tokens: seatMaxTokens(enf),
      timeout_ms: PANEL_CALL_TIMEOUT_MS,
      cache_key: rrCacheKey,
      conv_id: rrCacheKey,
      messages: rrMsgs,
    });
    logSlotProgress(`${stagePrefix}_REREAD`, enf.seat, 'reread', Date.now() - rrT0, true, `for=${outcome.seat}`);
    costs.push(toCallCostEntry(`${stagePrefix}_REREAD`, enf.seat, enf.api_model, rrRes));

    // Parse per-item E-REREAD replies via parseRereadReplyMap + fallback parseEs2Replies
    const rrMap = parseRereadReplyMap(rrRes.text);
    const es2Fallback = parseEs2Replies(
      [
        {
          ids: stagedRr.map(
            x =>
              ({
                id: x.rrId,
                seat: outcome.seat,
                rule: x.it.rule,
              }) as EnforcerItemMeta,
          ),
        },
      ],
      [{ choices: [{ message: { content: rrRes.text } }] }],
    );
    const nowIso = new Date().toISOString();

    stagedRr.forEach((x, idx) => {
      const fromRr: RereadParsedVerdict | null = rrMap[x.rrId] || null;
      const fromEs2 = es2Fallback.v2[x.rrId] || null;
      const v: RereadParsedVerdict | null =
        fromRr ||
        (fromEs2
          ? {
              v: fromEs2.v,
              right: fromEs2.right,
              why: fromEs2.why,
              line: `ENFORCER: ${x.rrId} -- ${fromEs2.v}${fromEs2.right ? ` -- RIGHT: ${fromEs2.right}` : ''} -- ${fromEs2.why}`,
            }
          : null);
      const st = v ? v.v : 'NO VERDICT';
      const validity = checkRereadValidity(
        {
          reason: x.it.why,
          rule: x.it.rule,
          to: x.to,
          from: x.it.line,
          item: x.it.sid,
        },
        v,
        st,
      );
      const isDecidingRule = x.it.rule === 'E-RES' || x.it.rule === 'E-KEY';
      const isRestated = isFirstReadingRestated({
        reason: x.it.why,
        to: x.to,
        rule: x.it.rule,
      });
      const isDluActionable = st === 'DISAGREE' && isDecidingRule && !isRestated && !validity;

      extraLogs.push({
        run_token: cp.run_token,
        seat: outcome.seat,
        seat_role: seatRole,
        judge_model: outcome.api_model,
        kind: 'send_back',
        rule: 'E-REREAD',
        item: `${x.it.sid} ${String(x.it.rule || 'E-ANS')}`,
        flagged_line: x.to,
        response_line: v ? v.line.slice(0, 1500) : null,
        full_reply: idx === 0 ? rrRes.text : null,
        cure_status: st === 'AGREE' ? 'CURED' : isDluActionable ? 'UNCURED' : 'RECORD-ONLY',
        cure_reason:
          `SECOND READING (${x.rrId}; ` +
          (isDluActionable
            ? 'DECIDING LINE pkgDLU routed to Gate'
            : validity
              ? `RECORD-ONLY NOT COUNTED (${validity})`
              : isDecidingRule && isRestated
                ? 'RECORD-ONLY NOT COUNTED (C2: first reading restated)'
                : 'RECORD-ONLY') +
          `): ENFORCER ${st}` +
          (v?.right ? ` (RIGHT: ${v.right})` : '') +
          (v?.why ? ` -- ${v.why.slice(0, 500)}` : ''),
        at: nowIso,
      });

      if (isDluActionable) {
        extraGateItems.push({
          kind: 'REREAD DISAGREE',
          src: 'E-REREAD',
          key: `E-REREAD|${x.it.sid}|${String(x.it.rule || '')}`,
          lines: [x.to],
          live: true,
          why:
            `Second reading (E-REREAD ${x.rrId}, pkgDLU) disagreed with your replaced deciding line` +
            (v?.right ? ` (RIGHT: ${v.right})` : '') +
            (v?.why ? `: ${v.why.slice(0, 500)}` : '. Revise the deciding line to match your graded collisions.'),
        });
      }
    });
  }

  // First pass: apply Send-Back and discover any live Gate items (b7Diff + E-SCK + E-REREAD pkgDLU)
  const preGate = runRereadAndGate(
    outcome,
    pending.sb_items,
    pending.sb_reply,
    null,
    bnsFacts,
    cp.run_token,
    seatRole,
    { rounds: cp.rounds, extraGateItems },
  );
  let thread = [...pending.sb_messages, { role: 'assistant', content: pending.sb_reply }];

  if (preGate.gate_items.length > 0 && transports) {
    const gatePrompt = buildGateUserPrompt(
      preGate.gate_items.map(g => ({
        gid: g.gid,
        kind: g.kind,
        src: g.src,
        why: g.why || g.kind,
        lines: g.lines,
      })),
      true,
      false,
      pending.tail,
    );
    const gateMessages = [...thread, { role: 'user', content: gatePrompt }];
    const gT0 = Date.now();
    const gateRes = await transports.llm.call({
      stage: `${stagePrefix}_GATE`,
      seat: outcome.seat,
      fam: outcome.fam,
      model: outcome.api_model,
      max_tokens: maxTok,
      timeout_ms: PANEL_CALL_TIMEOUT_MS,
      cache_key: cacheKey,
      conv_id: cacheKey,
      messages: gateMessages,
    });
    logSlotProgress(`${stagePrefix}_GATE`, outcome.seat, 'gate', Date.now() - gT0, true, `items=${preGate.gate_items.length}`);
    costs.push(toCallCostEntry(`${stagePrefix}_GATE`, outcome.seat, outcome.api_model, gateRes));
    thread = [...gateMessages, { role: 'assistant', content: gateRes.text }];
    const postGate = runRereadAndGate(
      outcome,
      pending.sb_items,
      pending.sb_reply,
      gateRes.text,
      bnsFacts,
      cp.run_token,
      seatRole,
      { rounds: cp.rounds, extraGateItems },
    );
    // Blocking #4 (NEW-TS1-5 / NEW-TS1-6): downgrade intermediate E-REREAD pkgDLU rows routed to Gate
    // to 'RECORD-ONLY' once E-GATE cures that seat, keeping 'UNCURED' if Gate fails to cure.
    const seatCuredAtGate =
      postGate.gate_cured_count > 0 && postGate.gate_uncured_count === 0;
    const finalizedExtraLogs = seatCuredAtGate
      ? extraLogs.map(row =>
          row.rule === 'E-REREAD' && row.cure_status === 'UNCURED'
            ? {
                ...row,
                cure_status: 'RECORD-ONLY',
                cure_reason: `${row.cure_reason} (superseded: cured at E-GATE)`,
              }
            : row,
        )
      : extraLogs;
    return {
      outcome: { ...postGate.outcome, conversation_messages: thread },
      logs: [...finalizedExtraLogs, ...postGate.logs],
      costs,
    };
  }

  return {
    outcome: { ...preGate.outcome, conversation_messages: thread },
    logs: [...extraLogs, ...preGate.logs],
    costs,
  };
}

async function runSeatSendBackAndGate(
  cp: DebateCheckpoint,
  outcome: JudgeSeatOutcome,
  transports: OrchestratorTransports | undefined,
  seatRole: 'panel' | 'alternate',
  stagePrefix: string,
): Promise<{
  outcome: JudgeSeatOutcome;
  logs: EnforcerLogEntry[];
  costs: CallCostEntry[];
  itemsSent: number;
}> {
  const sb = await runSeatSendBackOnly(cp, outcome, transports, stagePrefix);
  if (!sb.pending) {
    return { outcome, logs: [], costs: sb.costs, itemsSent: sb.itemsSent };
  }
  const rg = await runSeatRereadAndGateFromPending(
    cp,
    outcome,
    sb.pending,
    transports,
    seatRole,
    stagePrefix,
  );
  return {
    outcome: rg.outcome,
    logs: rg.logs,
    costs: [...sb.costs, ...rg.costs],
    itemsSent: sb.itemsSent,
  };
}

/**
 * Stage 16a (`SENDBACK_REREAD_GATE` / `SENDBACK_ONLY`): enforces Rev 45 v2 Trim D-d2 (`E-ASSUME` toggle),
 * runs ONLY the per-seat Send-Back LLM calls concurrently via `Promise.all`.
 * When any judge received a send-back, persists `pending_sendback_results` and yields `REREAD_AND_GATE`
 * so a slow judge never stacks Send-Back + Reread + Gate sequentially inside one 800s invocation.
 * When no judge received a send-back, advances straight to `ALTERNATE_PASS_1` (if any removed) or post-alternates.
 */
export async function stageSendbackRereadGate(
  cp: DebateCheckpoint,
  transports?: OrchestratorTransports,
): Promise<DebateCheckpoint> {
  const stageT0 = Date.now();
  logSlotProgress('SENDBACK_REREAD_GATE', 'all', 'start', 0, true, `judges=${cp.panel_judgments.length}`);
  const globalBuilt = runSendBackBuild(
    cp.flags.assume_enforce ? [{ sid: 'S1', rule: 'E-ASSUME', why: 'assume_enforce active' }] : [],
    cp.flags,
  );
  const newCosts = [...cp.call_costs];
  let totalItemsSent = globalBuilt.items.length;

  const sbResults = await Promise.all(
    cp.panel_judgments.map(async j => {
      const r = await runSeatSendBackOnly(cp, j, transports, 'PANEL');
      for (const c of r.costs) newCosts.push(c);
      totalItemsSent += r.itemsSent;
      return r.pending;
    }),
  );

  const pendingEntries = sbResults.filter((x): x is PendingSendbackSeatResult => x !== null);
  const sendbackSummary = {
    assume_injected: globalBuilt.assume_injected,
    assume_silence_exempt: globalBuilt.assume_silence_exempt,
    items_sent: totalItemsSent,
  };

  if (pendingEntries.length > 0) {
    logSlotProgress(
      'SENDBACK_REREAD_GATE',
      'all',
      'yield_reread',
      Date.now() - stageT0,
      true,
      `pending=${pendingEntries.length}`,
    );
    return {
      ...cp,
      call_costs: newCosts,
      sendback_summary: sendbackSummary,
      pending_sendback_results: pendingEntries,
      stage_cursor: 'REREAD_AND_GATE',
    };
  }

  const removedCount = cp.panel_judgments.filter(j => j.removed).length;
  const nextStage = removedCount > 0 ? 'ALTERNATE_PASS_1' : postAlternatesNextStage(cp);
  logSlotProgress('SENDBACK_REREAD_GATE', 'all', 'done', Date.now() - stageT0, true, `next=${nextStage}`);

  return {
    ...cp,
    call_costs: newCosts,
    sendback_summary: sendbackSummary,
    pending_sendback_results: null,
    panel_meta: {
      ...(cp.panel_meta || {}),
      alt_needed: removedCount > 0,
    },
    stage_cursor: nextStage,
  };
}

/**
 * Stage 16b (`REREAD_AND_GATE`): dedicated checkpointed second half of Send-Back -> Reread -> Gate.
 * Consumes `cp.pending_sendback_results`, runs Enforcer Reread + Judge Gate concurrently across
 * affected panel seats, clears `pending_sendback_results: null`, and advances to `ALTERNATE_PASS_1`
 * (when any panel seat ended removed) or post-alternates.
 */
export async function stageRereadAndGate(
  cp: DebateCheckpoint,
  transports?: OrchestratorTransports,
): Promise<DebateCheckpoint> {
  if (!Array.isArray(cp.pending_sendback_results)) {
    throw new Error('REREAD_AND_GATE: missing pending_sendback_results');
  }
  const stageT0 = Date.now();
  logSlotProgress(
    'REREAD_AND_GATE',
    'all',
    'start',
    0,
    true,
    `pending=${cp.pending_sendback_results.length}`,
  );
  const pendingBySeat = new Map(cp.pending_sendback_results.map(p => [p.seat, p]));
  const newCosts = [...cp.call_costs];
  const newLogs = [...cp.enforcer_log];

  // NEW-TS1-3: stagger seat #1 first to warm the shared 86k rounds prefix cache on gpt-6.2-sol,
  // then run remaining pending seats concurrently while preserving original panel order.
  const resultsBySeat = new Map<string, JudgeSeatOutcome>();
  const activeSeats = cp.panel_judgments.filter(j => pendingBySeat.has(j.seat));
  if (activeSeats.length > 0) {
    const first = activeSeats[0];
    const r0 = await runSeatRereadAndGateFromPending(
      cp,
      first,
      pendingBySeat.get(first.seat)!,
      transports,
      'panel',
      'PANEL',
    );
    for (const l of r0.logs) newLogs.push(l);
    for (const c of r0.costs) newCosts.push(c);
    resultsBySeat.set(first.seat, r0.outcome);

    if (activeSeats.length > 1) {
      await Promise.all(
        activeSeats.slice(1).map(async j => {
          const r = await runSeatRereadAndGateFromPending(
            cp,
            j,
            pendingBySeat.get(j.seat)!,
            transports,
            'panel',
            'PANEL',
          );
          for (const l of r.logs) newLogs.push(l);
          for (const c of r.costs) newCosts.push(c);
          resultsBySeat.set(j.seat, r.outcome);
        }),
      );
    }
  }
  const updatedPanel = cp.panel_judgments.map(j => resultsBySeat.get(j.seat) || j);

  const removedCount = updatedPanel.filter(j => j.removed).length;
  const nextStage = removedCount > 0 ? 'ALTERNATE_PASS_1' : postAlternatesNextStage(cp);
  logSlotProgress(
    'REREAD_AND_GATE',
    'all',
    'done',
    Date.now() - stageT0,
    true,
    `removed=${removedCount} next=${nextStage}`,
  );

  return {
    ...cp,
    panel_judgments: updatedPanel,
    enforcer_log: newLogs,
    call_costs: newCosts,
    pending_sendback_results: null,
    panel_meta: {
      ...(cp.panel_meta || {}),
      alt_needed: removedCount > 0,
    },
    stage_cursor: nextStage,
  };
}

async function runAlternatePass(
  cp: DebateCheckpoint,
  transports: OrchestratorTransports,
  passNum: 1 | 2,
): Promise<DebateCheckpoint> {
  if (!cp.seats) throw new Error(`ALTERNATE_PASS_${passNum}: seats not resolved`);
  const seatedNow = [
    ...cp.panel_judgments,
    ...cp.alt1_judgments,
    ...cp.alt2_judgments,
  ].filter(j => !j.removed).length;
  const altsSeatedAlready = [...cp.alt1_judgments, ...cp.alt2_judgments].filter(
    j => !j.removed,
  ).length;
  // Cap: at most 2 alternates seated total and at most 3 seated judges overall
  const needed = Math.min(Math.max(0, 3 - seatedNow), Math.max(0, 2 - altsSeatedAlready));
  if (needed === 0) {
    return {
      ...cp,
      stage_cursor: passNum === 1 ? 'ALTERNATE_PASS_2' : postAlternatesNextStage(cp),
    };
  }

  const usedSeats = new Set([
    ...cp.panel_judgments.map(j => j.seat),
    ...cp.alt1_judgments.map(j => j.seat),
    ...cp.alt2_judgments.map(j => j.seat),
    cp.seats.defender.seat,
    cp.seats.challenger.seat,
  ]);
  const newCosts = [...cp.call_costs];
  const newLogs = [...cp.enforcer_log];
  const updatedPostureExchanges = { ...(cp.posture_exchanges || {}) };
  const updatedPostureAccepted = { ...(cp.posture_accepted || {}) };

  const availableAlts = cp.seats.alternates.filter(
    a => !usedSeats.has(a.seat) && updatedPostureAccepted[a.seat] !== false,
  );
  if (availableAlts.length === 0) {
    return {
      ...cp,
      stage_cursor: postAlternatesNextStage(cp),
    };
  }

  const acceptedPool: Array<{ seatCfg: ModelSeatConfig; pe: PostureExchange | null }> = [];
  if (cp.flags.lazy_accept) {
    for (const cand of availableAlts) {
      if (acceptedPool.length >= needed) break;
      let altPe: PostureExchange | null = updatedPostureExchanges[cand.seat] || null;
      if (!altPe && updatedPostureAccepted[cand.seat] !== true) {
        const lazy = await ensureLazyPostureAccepted(cp, cand, transports);
        for (const c of lazy.costs) newCosts.push(c);
        if (lazy.exchange) {
          altPe = lazy.exchange;
          updatedPostureExchanges[cand.seat] = lazy.exchange;
          updatedPostureAccepted[cand.seat] = lazy.exchange.placed;
        } else {
          updatedPostureAccepted[cand.seat] = false;
        }
      }
      if (updatedPostureAccepted[cand.seat] !== true && (!altPe || !altPe.placed)) {
        continue;
      }
      acceptedPool.push({ seatCfg: cand, pe: altPe });
    }
  } else {
    for (const cand of availableAlts.slice(0, needed)) {
      acceptedPool.push({ seatCfg: cand, pe: updatedPostureExchanges[cand.seat] || null });
    }
  }

  if (acceptedPool.length === 0) {
    return {
      ...cp,
      posture_exchanges: updatedPostureExchanges,
      posture_accepted: updatedPostureAccepted,
      call_costs: newCosts,
      stage_cursor: postAlternatesNextStage(cp),
    };
  }

  const role: JudgeSeatOutcome['role'] = passNum === 1 ? 'alternate' : 'r2_alternate';
  const stageName = passNum === 1 ? 'ALTERNATE_PASS_1' : 'ALTERNATE_PASS_2';
  const stageT0 = Date.now();
  logSlotProgress(stageName, 'all', 'start', 0, true, `seats=${acceptedPool.length}`);

  const curedAlts = await Promise.all(
    acceptedPool.map(async ({ seatCfg, pe: altPe }) => {
      const msgs = buildSeatJudgeMessages(cp, seatCfg.seat, altPe);
      const jT0 = Date.now();
      const { res, retried } = await callJudgeWithEmptyRetry(
        transports,
        stageName,
        seatCfg,
        `${cp.run_token}:judge:${seatCfg.seat}`,
        msgs,
        { timeoutMs: PANEL_CALL_TIMEOUT_MS },
      );
      logSlotProgress(stageName, seatCfg.seat, 'judge', Date.now() - jT0, true, retried ? 'retried=true' : undefined);
      newCosts.push(toCallCostEntry(stageName, seatCfg.seat, seatCfg.api_model, res));
      const parsed = parseJudgeSeatResponse(seatCfg, role, res.text, msgs, res.finish_reason);
      const audited = runPanelPayloadsForSeat(parsed, cp.rounds, buildAuditOptsForCheckpoint(cp));
      const cured = await cureSingleSeat(cp, audited.outcome, transports, `${stageName}_CURE`, 'alternate');
      for (const c of cured.costs) newCosts.push(c);
      for (const l of cured.logs) newLogs.push(l);
      return cured.outcome;
    }),
  );

  // NEW-TS2-3 (`operational_doc §27` parity): run full Stage 15 Judge Enforcer (`seat_role='alternate'`)
  // on cured alternate seats BEFORE Send-Back, Reread, and Gate, reusing the warmed judge_enforcer cache.
  const enfAlt = await runJudgeEnforcerForSeats(cp, curedAlts, transports, 'alternate', stageName);
  for (const c of enfAlt.costs) newCosts.push(c);
  for (const l of enfAlt.logs) newLogs.push(l);

  const altOutcomes = await Promise.all(
    enfAlt.outcomes.map(async altOutcome => {
      if (altOutcome.removed) return altOutcome;
      const gated = await runSeatSendBackAndGate(
        cp,
        altOutcome,
        transports,
        'alternate',
        stageName,
      );
      for (const l of gated.logs) newLogs.push(l);
      for (const c of gated.costs) newCosts.push(c);
      return gated.outcome;
    }),
  );
  logSlotProgress(stageName, 'all', 'done', Date.now() - stageT0, true, `completed=${altOutcomes.length}`);

  const nextAlt1 = passNum === 1 ? [...cp.alt1_judgments, ...altOutcomes] : cp.alt1_judgments;
  const nextAlt2 = passNum === 2 ? [...cp.alt2_judgments, ...altOutcomes] : cp.alt2_judgments;
  const totalSeatedAfter = [...cp.panel_judgments, ...nextAlt1, ...nextAlt2].filter(
    j => !j.removed,
  ).length;
  const altsSeatedAfter = [...nextAlt1, ...nextAlt2].filter(j => !j.removed).length;

  return {
    ...cp,
    posture_exchanges: updatedPostureExchanges,
    posture_accepted: updatedPostureAccepted,
    alt1_judgments: nextAlt1,
    alt2_judgments: nextAlt2,
    enforcer_log: newLogs,
    call_costs: newCosts,
    panel_meta: {
      ...(cp.panel_meta || {}),
      pass_count: (cp.panel_meta?.pass_count || 0) + 1,
    },
    stage_cursor:
      passNum === 1 && totalSeatedAfter < 3 && altsSeatedAfter < 2
        ? 'ALTERNATE_PASS_2'
        : postAlternatesNextStage(cp),
  };
}

/**
 * Stage 17 (`ALTERNATE_PASS_1`): unified Pass 1 Alternate cascade (full Lazy Accept -> Judge -> Cure -> Gate).
 */
export async function stageAlternatePass1(
  cp: DebateCheckpoint,
  transports: OrchestratorTransports,
): Promise<DebateCheckpoint> {
  return await runAlternatePass(cp, transports, 1);
}

/**
 * Stage 18 (`ALTERNATE_PASS_2`): unified Pass 2 (R2) Alternate cascade.
 */
export async function stageAlternatePass2(
  cp: DebateCheckpoint,
  transports: OrchestratorTransports,
): Promise<DebateCheckpoint> {
  return await runAlternatePass(cp, transports, 2);
}

/**
 * Stage 19 (`JUDGE_CONTRADICTION`): runs only on `regrade === true`.
 */
export function stageJudgeContradiction(cp: DebateCheckpoint): DebateCheckpoint {
  return {
    ...cp,
    contradiction_checked: cp.flags.regrade,
    stage_cursor: cp.flags.enableFactualAppeal ? 'FACTUAL_APPEAL' : 'SCORE_PANEL',
  };
}

/**
 * Stage 19b (`FACTUAL_APPEAL`): Bounded Symmetric Factual Appeal (`v0.8.4`).
 */
export async function stageFactualAppeal(
  cp: DebateCheckpoint,
  transports: OrchestratorTransports,
): Promise<DebateCheckpoint> {
  if (!cp.flags.enableFactualAppeal) {
    return {
      ...cp,
      stage_cursor: 'SCORE_PANEL',
    };
  }

  const explicitMap = cp.request.factual_appeal_claims || {};
  const autoDetect = cp.request.auto_detect_factual_appeals !== false;
  const newCosts = [...cp.call_costs];
  const appealResults: JudgeFactualAppealResult[] = [];

  async function processList(list: JudgeSeatOutcome[]): Promise<JudgeSeatOutcome[]> {
    return await Promise.all(
      list.map(async outcome => {
        if (outcome.removed) return outcome;

        const seatClaims: FactualAppealClaim[] = [
          ...(explicitMap['*'] || []),
          ...(explicitMap[outcome.seat] || []),
        ];
        if (autoDetect) {
          const autoClaims = detectDeterministicContradictionClaims(outcome);
          for (const ac of autoClaims) {
            const dup = seatClaims.some(
              c => c.error_class === ac.error_class && c.judge_excerpt === ac.judge_excerpt,
            );
            if (!dup) seatClaims.push(ac);
          }
        }

        const preFilter = verifyFactualAppealClaims(outcome, cp.rounds, seatClaims);
        if (!preFilter.should_call_judge) {
          const snap = {
            framework_verdict: outcome.framework_verdict,
            defense_standing: outcome.defense_standing,
            challenge_standing: outcome.challenge_standing,
            conceded_links: outcome.conceded_links,
            challenger_conceded_links: outcome.challenger_conceded_links,
          };
          appealResults.push({
            seat: outcome.seat,
            pre_filter: preFilter,
            llm_called: false,
            rulings: [],
            upheld_count: 0,
            changed_verdict: false,
            before: snap,
            after: snap,
          });
          return outcome;
        }

        const promptMessages = buildFactualAppealPrompt(cp.request.topic, preFilter);
        const cacheKey = `${cp.run_token}:appeal:${outcome.seat}`;
        const res = await transports.llm.call({
          stage: 'FACTUAL_APPEAL',
          seat: outcome.seat,
          fam: outcome.fam,
          model: outcome.api_model,
          max_tokens: seatMaxTokens(findSeatConfig(cp, outcome.seat)),
          cache_key: cacheKey,
          conv_id: cacheKey,
          messages: promptMessages,
        });
        newCosts.push(toCallCostEntry('FACTUAL_APPEAL', outcome.seat, outcome.api_model, res));
        const applied = applyFactualAppealResponse(outcome, preFilter, res.text);
        appealResults.push(applied.result);
        return applied.updated;
      }),
    );
  }

  const [panelUpdated, alt1Updated, alt2Updated] = await Promise.all([
    processList(cp.panel_judgments),
    processList(cp.alt1_judgments),
    processList(cp.alt2_judgments),
  ]);

  return {
    ...cp,
    panel_judgments: panelUpdated,
    alt1_judgments: alt1Updated,
    alt2_judgments: alt2Updated,
    factual_appeal_results: appealResults,
    call_costs: newCosts,
    stage_cursor: 'SCORE_PANEL',
  };
}

/**
 * Stage 20 (`SCORE_PANEL`): runs `runAlternateMerge` (conceded_split + enforcer_log dedup +
 * panel_effective / drv_removed) and scores all seated judgments via `runScorePanel`.
 */
export function stageScorePanel(cp: DebateCheckpoint): DebateCheckpoint {
  const merged = runAlternateMerge(
    cp.panel_judgments,
    cp.alt1_judgments,
    cp.alt2_judgments,
    cp.enforcer_log,
  );
  const allJudgments = [
    ...cp.panel_judgments,
    ...cp.alt1_judgments,
    ...cp.alt2_judgments,
  ];
  const score = runScorePanel({
    run_token: cp.run_token,
    judgments: allJudgments.map(j => ({
      seat: j.seat,
      framework_verdict: j.framework_verdict,
      defense_standing: j.defense_standing,
      challenge_standing: j.challenge_standing,
      conceded_links: j.conceded_links,
      challenger_conceded_links: j.challenger_conceded_links,
      engine_result_word: j.engine_result_word,
      removed: j.removed,
    })),
  });
  return {
    ...cp,
    enforcer_log: merged.deduped_enforcer_log,
    enforcer_state: {
      ...(cp.enforcer_state || {}),
      drv_removed: merged.drv_removed_payload,
    },
    panel_meta: {
      ...(cp.panel_meta || {}),
      panel_effective: merged.panel_effective,
    },
    score_result: score,
    stage_cursor: 'PERSIST_AND_DRIVE',
  };
}
