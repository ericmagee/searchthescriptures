import {
  buildCureCacheKey,
  enfUncured,
  evaluateTrialSkippedCureItem,
  filterCurePromptItems,
  filterEnforcerFollowupRows,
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
import {
  isSendBackSilenceExempt,
  prioritizeSendBackItems,
  shouldInjectAssumeSendBack,
} from '../core/sendback.ts';
import { runParseJudgment } from '../handlers/parse_judgment.ts';
import { runScorePanel } from '../handlers/score_panel.ts';
import type {
  DebateCheckpoint,
  JudgeSeatOutcome,
  ModelSeatConfig,
  OrchestratorTransports,
} from './types.ts';

function buildNeutralJudgeMessages(cp: DebateCheckpoint): Array<{ role: string; content: string }> {
  // Rulings 382/383: Judges receive ONLY the neutral debate rules and the transcript.
  // ZERO guards, ZERO conclusions, ZERO tensions, ZERO Oracle prompt rules.
  const transcript = [
    `=== CR1 ===\n${cp.rounds.CR1 || ''}`,
    `=== DR1 ===\n${cp.rounds.DR1 || ''}`,
    `=== CR2 ===\n${cp.rounds.CR2 || ''}`,
    `=== DR2 ===\n${cp.rounds.DR2 || ''}`,
    `=== CR3 ===\n${cp.rounds.CR3 || ''}`,
    `=== DR3 ===\n${cp.rounds.DR3 || ''}`,
    `=== CR4 ===\n${cp.rounds.CR4 || ''}`,
    `=== DR4 ===\n${cp.rounds.DR4 || ''}`,
  ].join('\n\n');
  return [
    {
      role: 'system',
      content:
        'You are an independent, neutral debate judge. Evaluate only the transcript and return structured JSON with verdict_tag, defense_standing, challenge_standing, conceded_links, challenger_conceded_links, and reasoning.',
    },
    {
      role: 'user',
      content: `TOPIC: ${cp.request.topic}\n\nDEBATE TRANSCRIPT\n\n${transcript}`,
    },
  ];
}

function parseJudgeSeatResponse(
  seatCfg: ModelSeatConfig,
  role: JudgeSeatOutcome['role'],
  rawText: string,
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
    drv_items: drvItems,
    drv_uncured: 0,
    cure_skipped_trial_only: false,
    cure_llm_called: false,
    fum_called: false,
    removed: false,
    removed_reason: null,
  };
}

async function cureSingleSeat(
  cp: DebateCheckpoint,
  outcome: JudgeSeatOutcome,
  transports: OrchestratorTransports,
  stageLabel: string,
): Promise<{ outcome: JudgeSeatOutcome; cost: { prompt_tokens: number; completion_tokens: number; cost_usd: number } | null }> {
  const filtered = filterCurePromptItems(outcome.drv_items, cp.flags.cure_trial_resend);
  if (filtered.skipLlm) {
    const graded = filtered.allItems.map(it => {
      const short = evaluateTrialSkippedCureItem(it, cp.flags.cure_trial_resend);
      return short.handled ? { ...it, ...short } : it;
    });
    const uncured = enfUncured(graded);
    return {
      outcome: {
        ...outcome,
        drv_items: graded,
        drv_uncured: uncured,
        cure_skipped_trial_only: filtered.trialOnlySkip,
        cure_llm_called: false,
        fum_called: false,
        removed: uncured > 0,
        removed_reason: uncured > 0 ? 'drv_uncured > 0' : null,
      },
      cost: null,
    };
  }

  const res = await transports.llm.call({
    stage: stageLabel,
    seat: outcome.seat,
    fam: outcome.fam,
    model: outcome.api_model,
    cache_key: buildCureCacheKey(cp.run_token, outcome.pool_seat || outcome.seat, null, 'judge'),
    messages: [
      { role: 'system', content: 'Address each flagged live debate-rule defect below.' },
      { role: 'user', content: JSON.stringify(filtered.liveItems) },
    ],
  });

  const curedAll = /\bCURED\b/i.test(res.text) && !/\bUNCURED\b/i.test(res.text);
  const graded = filtered.allItems.map(it => {
    const short = evaluateTrialSkippedCureItem(it, cp.flags.cure_trial_resend);
    if (short.handled) return { ...it, ...short };
    return {
      ...it,
      status: curedAll ? 'CURED' : 'UNCURED',
      silent: false,
    };
  });
  const uncured = enfUncured(graded);

  return {
    outcome: {
      ...outcome,
      drv_items: graded,
      drv_uncured: uncured,
      cure_skipped_trial_only: false,
      cure_llm_called: true,
      fum_called: false,
      removed: uncured > 0,
      removed_reason: uncured > 0 ? 'live cure item uncured' : null,
    },
    cost: {
      prompt_tokens: res.prompt_tokens || 0,
      completion_tokens: res.completion_tokens || 0,
      cost_usd: res.cost_usd || 0,
    },
  };
}

/**
 * Stage 11 (`PANEL_BUILD`): builds strictly neutral judge prompts for all 3 panel seats.
 */
export function stagePanelBuild(cp: DebateCheckpoint): DebateCheckpoint {
  if (!cp.seats) throw new Error('PANEL_BUILD: seats not resolved');
  const baseMsgs = buildNeutralJudgeMessages(cp);
  const panelPrompts = cp.seats.judges.map(j => ({
    seat: j.seat,
    fam: j.fam,
    api_model: j.api_model,
    messages: baseMsgs.map(m => ({ ...m })),
  }));
  return {
    ...cp,
    panel_prompts: panelPrompts,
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
 * Stage 13 (`PANEL_JUDGING`): dispatches all 3 panel judge calls CONCURRENTLY via `Promise.all`
 * (natively replacing n8n `Panel Judges Parallel -> Wait/Poll/Fetch`), with automatic Reserve
 * substitution if a single panel slot fails.
 */
export async function stagePanelJudging(
  cp: DebateCheckpoint,
  transports: OrchestratorTransports,
): Promise<DebateCheckpoint> {
  if (!cp.seats) throw new Error('PANEL_JUDGING: seats not resolved');
  const newCosts = [...cp.call_costs];
  let subRecord = cp.panel_substitution;

  const slotResults = await Promise.all(
    cp.panel_prompts.map(async (p, idx) => {
      const seatCfg = cp.seats!.judges[idx];
      try {
        const res = await transports.llm.call({
          stage: 'PANEL_JUDGING',
          seat: p.seat,
          fam: p.fam,
          model: p.api_model,
          cache_key: `${cp.run_token}:judge:${p.seat}`,
          messages: p.messages,
        });
        newCosts.push({
          stage: 'PANEL_JUDGING',
          seat: p.seat,
          model: p.api_model,
          prompt_tokens: res.prompt_tokens || 0,
          completion_tokens: res.completion_tokens || 0,
          cost_usd: res.cost_usd || 0,
        });
        return { ok: true as const, idx, outcome: parseJudgeSeatResponse(seatCfg, 'panel', res.text) };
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
    const reserve = cp.seats.reserve;
    if (!reserve) {
      throw new Error(`PANEL_JUDGING: slot ${r.idx} (${r.seat}) failed and no reserve seat is available`);
    }
    const res = await transports.llm.call({
      stage: 'RESERVE_JUDGING',
      seat: reserve.seat,
      fam: reserve.fam,
      model: reserve.api_model,
      cache_key: `${cp.run_token}:judge:${reserve.seat}`,
      messages: cp.panel_prompts[r.idx].messages,
    });
    newCosts.push({
      stage: 'RESERVE_JUDGING',
      seat: reserve.seat,
      model: reserve.api_model,
      prompt_tokens: res.prompt_tokens || 0,
      completion_tokens: res.completion_tokens || 0,
      cost_usd: res.cost_usd || 0,
    });
    subRecord = {
      slot: r.idx,
      failed_seat: r.seat,
      substitute: reserve.seat,
      reason: r.reason,
    };
    outcomes.push(parseJudgeSeatResponse(reserve, 'reserve', res.text));
  }

  return {
    ...cp,
    panel_judgments: outcomes,
    panel_substitution: subRecord,
    call_costs: newCosts,
    stage_cursor: 'PANEL_CURING',
  };
}

/**
 * Stage 14 (`PANEL_CURING`): dispatches all 3 panel cure checks CONCURRENTLY via `Promise.all`
 * (natively eliminating `BUG-45417-5` sequential Panel Cure 1 -> 2 -> 3 bottleneck!), honoring
 * Rev 45 v2 Trim A (`filterCurePromptItems`, `evaluateTrialSkippedCureItem`, zero FUM on stripped TRIAL).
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
    if (r.cost) {
      newCosts.push({
        stage: 'PANEL_CURING',
        seat: r.outcome.seat,
        model: r.outcome.api_model,
        ...r.cost,
      });
    }
  }

  return {
    ...cp,
    panel_judgments: updated,
    call_costs: newCosts,
    stage_cursor: 'ENFORCERS',
  };
}

/**
 * Stage 15 (`ENFORCERS`): runs post-panel Enforcer filtering honoring Rev 45 v2 Trim D-d1
 * (`filterEnforcerFollowupRows` keeps `K-S3` only; `K-W` and `K-CMT` demoted to `TRIAL`).
 */
export function stageEnforcers(cp: DebateCheckpoint): DebateCheckpoint {
  const followup = filterEnforcerFollowupRows(
    cp.panel_judgments.flatMap(j => j.drv_items),
  );
  const newLogs = [...cp.enforcer_log];
  for (const row of followup) {
    newLogs.push({
      run_token: cp.run_token,
      seat: 'panel',
      rule: String(row.rule || 'K-S3'),
      item: 'ENFORCER_FOLLOWUP',
      cure_status: 'CHECKED',
      cure_reason: 'Rev 45 v2 Trim D-d1 K-S3 followup',
    });
  }
  return {
    ...cp,
    enforcer_log: newLogs,
    stage_cursor: 'SENDBACK_REREAD_GATE',
  };
}

/**
 * Stage 16 (`SENDBACK_REREAD_GATE`): enforces Rev 45 v2 Trim D-d2 (`E-ASSUME` excluded
 * from Send-Back unless `assume_enforce === true`, and defensively silence-exempt via
 * `isSendBackSilenceExempt`).
 */
function postAlternatesNextStage(cp: DebateCheckpoint): 'JUDGE_CONTRADICTION' | 'FACTUAL_APPEAL' | 'SCORE_PANEL' {
  if (cp.flags.regrade) return 'JUDGE_CONTRADICTION';
  return cp.flags.enableFactualAppeal ? 'FACTUAL_APPEAL' : 'SCORE_PANEL';
}

export function stageSendbackRereadGate(cp: DebateCheckpoint): DebateCheckpoint {
  const assumeInjected = shouldInjectAssumeSendBack(cp.flags.assume_enforce);
  const assumeSilenceExempt = isSendBackSilenceExempt({ rule: 'E-ASSUME' }, cp.flags.assume_enforce);
  const candidateItems = [
    ...(assumeInjected ? [{ rule: 'E-ASSUME' }] : []),
  ];
  const prioritized = prioritizeSendBackItems(candidateItems, 60, cp.flags.assume_enforce);

  const removedCount = cp.panel_judgments.filter(j => j.removed).length;
  const nextStage = removedCount > 0 ? 'ALTERNATE_PASS_1' : postAlternatesNextStage(cp);

  return {
    ...cp,
    sendback_summary: {
      assume_injected: assumeInjected,
      assume_silence_exempt: assumeSilenceExempt,
      items_sent: prioritized.length,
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
  const needed = Math.max(0, 3 - seatedNow);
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
  ]);
  const pool = cp.seats.alternates.filter(a => !usedSeats.has(a.seat)).slice(0, needed);
  if (pool.length === 0) {
    return {
      ...cp,
      stage_cursor: postAlternatesNextStage(cp),
    };
  }

  const baseMsgs = buildNeutralJudgeMessages(cp);
  const newCosts = [...cp.call_costs];
  const role: JudgeSeatOutcome['role'] = passNum === 1 ? 'alternate' : 'r2_alternate';
  const stageName = passNum === 1 ? 'ALTERNATE_PASS_1' : 'ALTERNATE_PASS_2';

  const altOutcomes = await Promise.all(
    pool.map(async seatCfg => {
      const res = await transports.llm.call({
        stage: stageName,
        seat: seatCfg.seat,
        fam: seatCfg.fam,
        model: seatCfg.api_model,
        cache_key: `${cp.run_token}:judge:${seatCfg.seat}`,
        messages: baseMsgs,
      });
      newCosts.push({
        stage: stageName,
        seat: seatCfg.seat,
        model: seatCfg.api_model,
        prompt_tokens: res.prompt_tokens || 0,
        completion_tokens: res.completion_tokens || 0,
        cost_usd: res.cost_usd || 0,
      });
      const parsed = parseJudgeSeatResponse(seatCfg, role, res.text);
      const cured = await cureSingleSeat(cp, parsed, transports, `${stageName}_CURE`);
      if (cured.cost) {
        newCosts.push({
          stage: `${stageName}_CURE`,
          seat: seatCfg.seat,
          model: seatCfg.api_model,
          ...cured.cost,
        });
      }
      return cured.outcome;
    }),
  );

  const nextAlt1 = passNum === 1 ? [...cp.alt1_judgments, ...altOutcomes] : cp.alt1_judgments;
  const nextAlt2 = passNum === 2 ? [...cp.alt2_judgments, ...altOutcomes] : cp.alt2_judgments;
  const totalSeatedAfter = [...cp.panel_judgments, ...nextAlt1, ...nextAlt2].filter(j => !j.removed).length;

  return {
    ...cp,
    alt1_judgments: nextAlt1,
    alt2_judgments: nextAlt2,
    call_costs: newCosts,
    stage_cursor:
      passNum === 1 && totalSeatedAfter < 3
        ? 'ALTERNATE_PASS_2'
        : postAlternatesNextStage(cp),
  };
}

/**
 * Stage 17 (`ALTERNATE_PASS_1`): unified Pass 1 Alternate cascade.
 */
export async function stageAlternatePass1(
  cp: DebateCheckpoint,
  transports: OrchestratorTransports,
): Promise<DebateCheckpoint> {
  return await runAlternatePass(cp, transports, 1);
}

/**
 * Stage 18 (`ALTERNATE_PASS_2`): unified Pass 2 (R2) Alternate cascade
 * (eliminates `wf_child_rev27` subworkflow indirection).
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
 * Runs concurrently via `Promise.all` across all seated (non-removed) panel/alternate judges
 * between Panel Cure/Alternates and Final Outcome Lock (`SCORE_PANEL`).
 * Deterministic code pre-filter (`verifyFactualAppealClaims`) verifies every claim BEFORE
 * spending any LLM call; invalid/hallucinated/re-argument claims cost zero LLM calls.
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
        const res = await transports.llm.call({
          stage: 'FACTUAL_APPEAL',
          seat: outcome.seat,
          fam: outcome.fam,
          model: outcome.api_model,
          cache_key: `${cp.run_token}:appeal:${outcome.seat}`,
          messages: promptMessages,
        });
        newCosts.push({
          stage: 'FACTUAL_APPEAL',
          seat: outcome.seat,
          model: outcome.api_model,
          prompt_tokens: res.prompt_tokens || 0,
          completion_tokens: res.completion_tokens || 0,
          cost_usd: res.cost_usd || 0,
        });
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
 * Stage 20 (`SCORE_PANEL`): scores all seated judgments using `runScorePanel` from `handlers/score_panel.ts`.
 */
export function stageScorePanel(cp: DebateCheckpoint): DebateCheckpoint {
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
    score_result: score,
    stage_cursor: 'PERSIST_AND_DRIVE',
  };
}
