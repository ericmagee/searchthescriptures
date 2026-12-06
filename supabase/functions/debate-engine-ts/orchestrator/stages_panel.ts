import {
  buildCureCacheKey,
  filterCurePromptItems,
  type CureRuleItemLike,
} from '../core/cure.ts';
import {
  applyFactualAppealResponse,
  buildFactualAppealPrompt,
  detectDeterministicContradictionClaims,
  verifyFactualAppealClaims,
  type FactualAppealClaim,
  type JudgeFactualAppealResult,
} from '../core/factual_appeal.ts';
import type { BnsFactSpec } from '../core/gate.ts';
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
  PostureExchange,
} from './types.ts';

const DEFAULT_PANEL_MAX_TOKENS = 16000;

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

function buildSeatJudgeMessages(
  cp: DebateCheckpoint,
  seat: string,
  overrideExchange?: PostureExchange | Array<{ role: string; content: string }> | null,
): Array<{ role: string; content: string }> {
  // Rulings 382/383: Judges receive ONLY the neutral Rev 50 rulebook and the transcript.
  // ZERO guards, ZERO conclusions, ZERO tensions, ZERO Oracle prompt rules.
  const pe = overrideExchange !== undefined ? overrideExchange : cp.posture_exchanges?.[seat];
  const postureExchange = unwrapPostureExchange(pe);
  const qrQaText = cp.qr_result?.ran ? cp.qr_result.summary : null;
  return buildNeutralPanelJudgeMessages({
    topic: cp.request.topic,
    rounds: cp.rounds,
    postureExchange,
    qrQaText,
  });
}

async function ensureLazyPostureAccepted(
  cp: DebateCheckpoint,
  seatCfg: ModelSeatConfig,
  transports: OrchestratorTransports,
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
    const res = await acceptPostureForSeat(cp, seatCfg, transports);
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
): Promise<{
  res: LlmCallResponse;
  retried: boolean;
}> {
  const maxTok = seatMaxTokens(seatCfg);
  let res = await transports.llm.call({
    stage,
    seat: seatCfg.seat,
    fam: seatCfg.fam,
    model: seatCfg.api_model,
    max_tokens: maxTok,
    cache_key: cacheKey,
    conv_id: cacheKey,
    messages,
  });
  let retried = false;
  if (!String(res.text || '').trim()) {
    retried = true;
    res = await transports.llm.call({
      stage: `${stage}_EMPTY_RETRY`,
      seat: seatCfg.seat,
      fam: seatCfg.fam,
      model: seatCfg.api_model,
      max_tokens: maxTok,
      cache_key: cacheKey,
      conv_id: cacheKey,
      messages,
    });
  }
  return { res, retried };
}

async function cureSingleSeat(
  cp: DebateCheckpoint,
  outcome: JudgeSeatOutcome,
  transports: OrchestratorTransports,
  stageLabel: string,
): Promise<{
  outcome: JudgeSeatOutcome;
  costs: CallCostEntry[];
}> {
  const filtered = filterCurePromptItems(outcome.drv_items, cp.flags.cure_trial_resend);
  if (filtered.skipLlm) {
    const evaluated = runCureEvaluate(outcome, null, cp.flags);
    return { outcome: evaluated.outcome, costs: [] };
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

  const res = await transports.llm.call({
    stage: stageLabel,
    seat: outcome.seat,
    fam: outcome.fam,
    model: outcome.api_model,
    max_tokens: maxTok,
    cache_key: cacheKey,
    conv_id: cacheKey,
    messages: cureMessages,
  });
  const costs: CallCostEntry[] = [
    toCallCostEntry(stageLabel, outcome.seat, outcome.api_model, res),
  ];

  let evaluated = runCureEvaluate(outcome, res.text, cp.flags);
  let thread = [...cureMessages, { role: 'assistant', content: res.text }];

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
    const fumRes = await transports.llm.call({
      stage: `${stageLabel}_FUM`,
      seat: outcome.seat,
      fam: outcome.fam,
      model: outcome.api_model,
      max_tokens: maxTok,
      cache_key: cacheKey,
      conv_id: cacheKey,
      messages: fumMessages,
    });
    costs.push(toCallCostEntry(`${stageLabel}_FUM`, outcome.seat, outcome.api_model, fumRes));
    const fumEval = runCureEvaluate(evaluated.outcome, fumRes.text, cp.flags);
    thread = [...fumMessages, { role: 'assistant', content: fumRes.text }];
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
 * Stage 13 (`PANEL_JUDGING`): dispatches all 3 panel judge calls CONCURRENTLY via `Promise.all`,
 * with on-demand lazy posture acceptance (when lazy_accept=true), 1 empty-reply retry,
 * single-slot Reserve substitution, full call_cost preservation, max_tokens + conv_id,
 * and deterministic `runPanelPayloadsForSeat` audit.
 */
export async function stagePanelJudging(
  cp: DebateCheckpoint,
  transports: OrchestratorTransports,
): Promise<DebateCheckpoint> {
  if (!cp.seats) throw new Error('PANEL_JUDGING: seats not resolved');
  const newCosts = [...cp.call_costs];
  const updatedPostureExchanges = { ...(cp.posture_exchanges || {}) };
  const updatedPostureAccepted = { ...(cp.posture_accepted || {}) };
  let subRecord = cp.panel_substitution;

  const slotResults = await Promise.all(
    cp.panel_prompts.map(async (p, idx) => {
      const seatCfg = cp.seats!.judges[idx];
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
            const lazy = await ensureLazyPostureAccepted(cp, seatCfg, transports);
            for (const c of lazy.costs) newCosts.push(c);
            if (lazy.exchange) {
              updatedPostureExchanges[seatCfg.seat] = lazy.exchange;
              updatedPostureAccepted[seatCfg.seat] = lazy.exchange.placed;
            } else {
              updatedPostureAccepted[seatCfg.seat] = false;
            }
            if (!lazy.exchange || !lazy.exchange.placed) {
              throw new Error(
                `Lazy posture rejected for ${seatCfg.seat} (${lazy.exchange?.status || 'ERROR'})`,
              );
            }
            msgs = buildSeatJudgeMessages(cp, seatCfg.seat, lazy.exchange);
          }
        }
        const { res } = await callJudgeWithEmptyRetry(
          transports,
          'PANEL_JUDGING',
          seatCfg,
          `${cp.run_token}:judge:${p.seat}`,
          msgs,
        );
        newCosts.push(toCallCostEntry('PANEL_JUDGING', p.seat, p.api_model, res));
        const parsed = parseJudgeSeatResponse(
          seatCfg,
          'panel',
          res.text,
          msgs,
          res.finish_reason,
        );
        const audited = runPanelPayloadsForSeat(parsed, cp.rounds);
        return { ok: true as const, idx, outcome: audited.outcome };
      } catch (err) {
        return {
          ok: false as const,
          idx,
          seat: p.seat,
          reason: err instanceof Error ? err.message : String(err),
        };
      }
    }),
  );

  const failedSlots = slotResults.filter(r => !r.ok);
  if (failedSlots.length > 1) {
    throw new Error(`PANEL_JUDGING: ${failedSlots.length} panel slots failed (max 1 reserve substitution)`);
  }

  const outcomes: JudgeSeatOutcome[] = [];
  for (const r of slotResults) {
    if (r.ok) {
      outcomes.push(r.outcome);
      continue;
    }
    const alreadyInPanel = new Set(cp.seats.judges.map(j => j.seat));
    const subCandidates: ModelSeatConfig[] = [
      ...(cp.seats.reserve ? [cp.seats.reserve] : []),
      ...cp.seats.alternates.filter(
        a => !alreadyInPanel.has(a.seat) && a.seat !== cp.seats!.reserve?.seat,
      ),
    ];
    if (subCandidates.length === 0) {
      throw new Error(`PANEL_JUDGING: slot ${r.idx} (${r.seat}) failed and no reserve seat is available`);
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
          const lazy = await ensureLazyPostureAccepted(cp, cand, transports);
          for (const c of lazy.costs) newCosts.push(c);
          if (lazy.exchange) {
            candPe = lazy.exchange;
            updatedPostureExchanges[cand.seat] = lazy.exchange;
            updatedPostureAccepted[cand.seat] = lazy.exchange.placed;
          } else {
            updatedPostureAccepted[cand.seat] = false;
          }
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
      throw new Error(
        `PANEL_JUDGING: slot ${r.idx} (${r.seat}) failed and no substitute accepted posture (${rejectedSubs.join(', ')})`,
      );
    }
    const reserveMsgs = buildSeatJudgeMessages(cp, chosenSub.seat, chosenPe);
    const { res, retried } = await callJudgeWithEmptyRetry(
      transports,
      'RESERVE_JUDGING',
      chosenSub,
      `${cp.run_token}:judge:${chosenSub.seat}`,
      reserveMsgs,
    );
    newCosts.push(toCallCostEntry('RESERVE_JUDGING', chosenSub.seat, chosenSub.api_model, res));
    subRecord = {
      slot: r.idx,
      failed_seat: r.seat,
      substitute: chosenSub.seat,
      reason: r.reason,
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
    const audited = runPanelPayloadsForSeat(parsed, cp.rounds);
    outcomes.push(audited.outcome);
  }

  return {
    ...cp,
    posture_exchanges: updatedPostureExchanges,
    posture_accepted: updatedPostureAccepted,
    panel_judgments: outcomes,
    panel_substitution: subRecord,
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
  const newCosts = [...cp.call_costs];
  const curedResults = await Promise.all(
    cp.panel_judgments.map(j => cureSingleSeat(cp, j, transports, 'PANEL_CURING')),
  );

  const updated: JudgeSeatOutcome[] = [];
  for (const r of curedResults) {
    updated.push(r.outcome);
    for (const c of r.costs) newCosts.push(c);
  }

  return {
    ...cp,
    panel_judgments: updated,
    call_costs: newCosts,
    stage_cursor: 'ENFORCERS',
  };
}

/**
 * Stage 15 (`ENFORCERS`):
 * 1. Runs K-S3 Cure Follow-Up Enforcer (honoring Rev 45 v2 Trim D-d1).
 * 2. Runs real 4-message cached Judge Enforcer (`JUDGE_ENFORCER`, `buildJudgeEnforcerMessages`)
 *    over extracted `E-ANS`/`E-COL`/`E-PREM`/`E-HOLD`/`E-RES` items from seated judgments.
 * 3. Populates `outcome.sb_items` on each judge seat from enforcer `DISAGREE` rows so
 *    `stageSendbackRereadGate` executes live Send-Back -> Reread -> Gate!
 */
export async function stageEnforcers(
  cp: DebateCheckpoint,
  transports?: OrchestratorTransports,
): Promise<DebateCheckpoint> {
  const newCosts = [...cp.call_costs];
  const newLogs = [...cp.enforcer_log];
  const enf = cp.seats?.enforcer || null;

  // 1. K-S3 Cure Follow-Up Enforcer (Trim D-d1)
  const ks3Items = cp.panel_judgments.flatMap(j =>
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
      stage: 'ENFORCERS',
      seat: enf.seat,
      fam: enf.fam,
      model: enf.api_model,
      max_tokens: seatMaxTokens(enf),
      cache_key: cacheKey,
      conv_id: cacheKey,
      messages: msgs,
    });
    ks3Reply = res.text;
    newCosts.push(toCallCostEntry('ENFORCERS', enf.seat, enf.api_model, res));
  }
  const ks3Audit = runEnforcerAudit(cp.panel_judgments, ks3Expected, ks3Reply, cp.run_token, 'panel');
  for (const l of ks3Audit.logs) newLogs.push(l);

  // 2. Core Substantive Judge Enforcer (4-message cached prefix via buildJudgeEnforcerMessages)
  const jeItems = extractJudgeEnforcerItems(cp.panel_judgments);
  const seatSbMap = new Map<string, Array<Record<string, unknown>>>();
  if (jeItems.length > 0 && transports && enf) {
    const cacheKey = `${cp.run_token}:judge_enforcer:${enf.seat}`;
    const itemsText = jeItems
      .map(it => `ITEM ${it.id} (${it.rule}; seat ${it.seat}):\n${it.line}`)
      .join('\n\n');
    const msgs = buildJudgeEnforcerMessages(cp.rounds, itemsText);
    const res = await transports.llm.call({
      stage: 'JUDGE_ENFORCER',
      seat: enf.seat,
      fam: enf.fam,
      model: enf.api_model,
      max_tokens: seatMaxTokens(enf),
      cache_key: cacheKey,
      conv_id: cacheKey,
      messages: msgs,
    });
    newCosts.push(toCallCostEntry('JUDGE_ENFORCER', enf.seat, enf.api_model, res));
    const jeAudit = runEnforcerAudit(cp.panel_judgments, jeItems, res.text, cp.run_token, 'panel');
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

  const updatedPanel = cp.panel_judgments.map(j => {
    const added = seatSbMap.get(j.seat);
    if (!added || added.length === 0) return j;
    return {
      ...j,
      sb_items: [...(j.sb_items || []), ...added],
    };
  });

  return {
    ...cp,
    panel_judgments: updatedPanel,
    enforcer_log: newLogs,
    call_costs: newCosts,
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
  const bnsFacts = toBnsFacts(cp);
  const seatRawSb: SendBackItemSpec[] = Array.isArray(outcome.sb_items)
    ? (outcome.sb_items as unknown as SendBackItemSpec[])
    : [];
  const sbBuilt = runSendBackBuild(seatRawSb, cp.flags);
  const costs: CallCostEntry[] = [];
  const extraLogs: EnforcerLogEntry[] = [];

  if (sbBuilt.items.length === 0 || !transports) {
    return { outcome, logs: [], costs, itemsSent: sbBuilt.items.length };
  }

  const baseThread = outcome.conversation_messages || [];
  const tail = buildAgreementReminderTail(baseThread);
  const sbPrompt = buildSendBackUserPrompt(
    sbBuilt.items.map(it => ({
      sid: it.sid,
      rule: it.rule,
      flagged_line: it.line || null,
      reason: String(it.why || it.rule),
    })),
    tail,
  );
  const sbMessages = [...baseThread, { role: 'user', content: sbPrompt }];
  const cacheKey = buildCureCacheKey(cp.run_token, outcome.pool_seat || outcome.seat, null, 'judge');
  const maxTok = seatMaxTokens(findSeatConfig(cp, outcome.seat));

  const sbRes = await transports.llm.call({
    stage: `${stagePrefix}_SENDBACK`,
    seat: outcome.seat,
    fam: outcome.fam,
    model: outcome.api_model,
    max_tokens: maxTok,
    cache_key: cacheKey,
    conv_id: cacheKey,
    messages: sbMessages,
  });
  costs.push(toCallCostEntry(`${stagePrefix}_SENDBACK`, outcome.seat, outcome.api_model, sbRes));

  // Optional Second-Reading (Reread) Enforcer call on replaced CHANGE TO lines
  const parsedSb = parseSendBackReply(sbRes.text);
  const changedItems = sbBuilt.items.filter(
    it => parsedSb[it.sid]?.ans === 'CHANGE' && parsedSb[it.sid]?.to,
  );
  const enf = cp.seats?.enforcer || null;
  if (changedItems.length > 0 && enf) {
    const rrCacheKey = `${cp.run_token}:judge_enforcer:${enf.seat}`;
    const rrBlock = changedItems
      .map(
        it =>
          `ITEM ${it.sid} (${it.rule}):\nREPLY LINE DUE: ${it.sid}\nTHE FIRST READING: ${String(it.why || '')}\nTHE REPLACED LINE: ${String(parsedSb[it.sid]?.to || '')}`,
      )
      .join('\n\n');
    const rrMsgs = buildRereadMessages(cp.rounds, rrBlock);
    const rrRes = await transports.llm.call({
      stage: `${stagePrefix}_REREAD`,
      seat: enf.seat,
      fam: enf.fam,
      model: enf.api_model,
      max_tokens: seatMaxTokens(enf),
      cache_key: rrCacheKey,
      conv_id: rrCacheKey,
      messages: rrMsgs,
    });
    costs.push(toCallCostEntry(`${stagePrefix}_REREAD`, enf.seat, enf.api_model, rrRes));
    extraLogs.push({
      run_token: cp.run_token,
      seat: outcome.seat,
      seat_role: seatRole,
      judge_model: outcome.api_model,
      kind: 'enforcer_check',
      rule: 'E-REREAD',
      item: changedItems.map(x => x.sid).join(','),
      full_reply: rrRes.text,
      cure_status: /\bDISAGREE\b/i.test(rrRes.text) ? 'DISAGREE' : 'AGREE',
      cure_reason: 'Second reading completed',
      at: new Date().toISOString(),
    });
  }

  // First pass: apply Send-Back and discover any live Gate items
  const preGate = runRereadAndGate(
    outcome,
    sbBuilt.items,
    sbRes.text,
    null,
    bnsFacts,
    cp.run_token,
    seatRole,
  );
  let thread = [...sbMessages, { role: 'assistant', content: sbRes.text }];

  if (preGate.gate_items.length > 0) {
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
      tail,
    );
    const gateMessages = [...thread, { role: 'user', content: gatePrompt }];
    const gateRes = await transports.llm.call({
      stage: `${stagePrefix}_GATE`,
      seat: outcome.seat,
      fam: outcome.fam,
      model: outcome.api_model,
      max_tokens: maxTok,
      cache_key: cacheKey,
      conv_id: cacheKey,
      messages: gateMessages,
    });
    costs.push(toCallCostEntry(`${stagePrefix}_GATE`, outcome.seat, outcome.api_model, gateRes));
    thread = [...gateMessages, { role: 'assistant', content: gateRes.text }];
    const postGate = runRereadAndGate(
      outcome,
      sbBuilt.items,
      sbRes.text,
      gateRes.text,
      bnsFacts,
      cp.run_token,
      seatRole,
    );
    return {
      outcome: { ...postGate.outcome, conversation_messages: thread },
      logs: [...extraLogs, ...postGate.logs],
      costs,
      itemsSent: sbBuilt.items.length,
    };
  }

  return {
    outcome: { ...preGate.outcome, conversation_messages: thread },
    logs: [...extraLogs, ...preGate.logs],
    costs,
    itemsSent: sbBuilt.items.length,
  };
}

/**
 * Stage 16 (`SENDBACK_REREAD_GATE`): enforces Rev 45 v2 Trim D-d2 (`E-ASSUME` toggle),
 * runs per-seat Send-Back -> Reread -> Gate concurrently when send-back items exist, and
 * routes to `ALTERNATE_PASS_1` if any panel seat ends removed (`drv_uncured > 0`).
 */
export async function stageSendbackRereadGate(
  cp: DebateCheckpoint,
  transports?: OrchestratorTransports,
): Promise<DebateCheckpoint> {
  const globalBuilt = runSendBackBuild(
    cp.flags.assume_enforce ? [{ sid: 'S1', rule: 'E-ASSUME', why: 'assume_enforce active' }] : [],
    cp.flags,
  );
  const newCosts = [...cp.call_costs];
  const newLogs = [...cp.enforcer_log];
  let totalItemsSent = globalBuilt.items.length;

  const updatedPanel = await Promise.all(
    cp.panel_judgments.map(async j => {
      const r = await runSeatSendBackAndGate(cp, j, transports, 'panel', 'PANEL');
      for (const l of r.logs) newLogs.push(l);
      for (const c of r.costs) newCosts.push(c);
      totalItemsSent += r.itemsSent;
      return r.outcome;
    }),
  );

  const removedCount = updatedPanel.filter(j => j.removed).length;
  const nextStage = removedCount > 0 ? 'ALTERNATE_PASS_1' : postAlternatesNextStage(cp);

  return {
    ...cp,
    panel_judgments: updatedPanel,
    enforcer_log: newLogs,
    call_costs: newCosts,
    sendback_summary: {
      assume_injected: globalBuilt.assume_injected,
      assume_silence_exempt: globalBuilt.assume_silence_exempt,
      items_sent: totalItemsSent,
    },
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

  const altOutcomes = await Promise.all(
    acceptedPool.map(async ({ seatCfg, pe: altPe }) => {
      const msgs = buildSeatJudgeMessages(cp, seatCfg.seat, altPe);
      const { res } = await callJudgeWithEmptyRetry(
        transports,
        stageName,
        seatCfg,
        `${cp.run_token}:judge:${seatCfg.seat}`,
        msgs,
      );
      newCosts.push(toCallCostEntry(stageName, seatCfg.seat, seatCfg.api_model, res));
      const parsed = parseJudgeSeatResponse(seatCfg, role, res.text, msgs, res.finish_reason);
      const audited = runPanelPayloadsForSeat(parsed, cp.rounds);
      const cured = await cureSingleSeat(cp, audited.outcome, transports, `${stageName}_CURE`);
      for (const c of cured.costs) newCosts.push(c);
      const gated = await runSeatSendBackAndGate(
        cp,
        cured.outcome,
        transports,
        'alternate',
        stageName,
      );
      for (const l of gated.logs) newLogs.push(l);
      for (const c of gated.costs) newCosts.push(c);
      return gated.outcome;
    }),
  );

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
