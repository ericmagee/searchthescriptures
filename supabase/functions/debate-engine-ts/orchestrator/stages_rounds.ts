import { buildCloseEnforcerSkippedRecord, evaluateCloseEnforcerGate } from '../core/cure.ts';
import {
  buildChallengerR3RoleAnchor,
  REV42_CHALLENGER_PROMPT_RULES,
  REV49_ORACLE_PROMPT_RULES,
} from '../core/prompt_rules.ts';
import { auditDefenderNewVerses, evaluateDebaterResendGate } from '../core/round_audit.ts';
import { runAssumeCheckBuild } from '../handlers/assume_check_build.ts';
import type { DebateCheckpoint, OrchestratorTransports, RoundRecord } from './types.ts';

const ROUND_ORDER: Array<{
  key: 'D1' | 'C1' | 'D2' | 'C2' | 'D3' | 'C3' | 'D4' | 'C4';
  mapKey: 'CR1' | 'DR1' | 'CR2' | 'DR2' | 'CR3' | 'DR3' | 'CR4' | 'DR4';
  side: 'defender' | 'challenger';
  hasGateB: boolean;
}> = [
  { key: 'D1', mapKey: 'CR1', side: 'defender', hasGateB: false },
  { key: 'C1', mapKey: 'DR1', side: 'challenger', hasGateB: true },
  { key: 'D2', mapKey: 'CR2', side: 'defender', hasGateB: true },
  { key: 'C2', mapKey: 'DR2', side: 'challenger', hasGateB: true },
  { key: 'D3', mapKey: 'CR3', side: 'defender', hasGateB: true },
  { key: 'C3', mapKey: 'DR3', side: 'challenger', hasGateB: true },
  { key: 'D4', mapKey: 'CR4', side: 'defender', hasGateB: true },
  { key: 'C4', mapKey: 'DR4', side: 'challenger', hasGateB: true },
];

function buildDebaterSystemPrompt(
  cp: DebateCheckpoint,
  side: 'defender' | 'challenger',
  roundKey: string,
): string {
  const isOracle = cp.arsenal?.oracle_side === side;
  if (isOracle) {
    // Rulings 382/383: guarded arsenal & Oracle rules are injected ONLY into the oracle side.
    const guardList = (cp.arsenal?.guards || [])
      .map(g => `[GUARD #${g.rule_num ?? '?'}] ${g.subject || ''}`)
      .join('\n');
    const concList = (cp.arsenal?.conclusions || [])
      .map(c => `[CONCLUSION #${c.id ?? '?'}] ${c.title || ''}: ${c.summary || ''}`)
      .join('\n');
    return [
      `You are the Debate Oracle (${side.toUpperCase()}) in round ${roundKey}.`,
      REV49_ORACLE_PROMPT_RULES.L2_FIDELITY,
      REV49_ORACLE_PROMPT_RULES.WIN_PANEL_QUOTED_ABOVE,
      REV49_ORACLE_PROMPT_RULES.WHOLE_SIGHT_AND_CONCLUSIONS_CONSUMPTION,
      REV49_ORACLE_PROMPT_RULES.REV49_ORACLE_HARDENING,
      guardList ? `ACTIVE GUARDS:\n${guardList}` : '',
      concList ? `HELD CONCLUSIONS:\n${concList}` : '',
    ]
      .filter(Boolean)
      .join('\n\n');
  }

  // Rulings 382/383: plain debater receives ZERO corpus, ZERO guards, ZERO conclusions.
  const parts = [
    `You are the ${side.toUpperCase()} debater in round ${roundKey}. Argue strictly from KJV scripture.`,
    REV42_CHALLENGER_PROMPT_RULES.NON_ORACLE_QUOTED_ABOVE,
  ];
  if (roundKey === 'C3') {
    parts.push(
      buildChallengerR3RoleAnchor(
        cp.request.challenger_position || 'the challenger thesis',
        cp.request.defender_position || 'the defender thesis',
        cp.rounds.DR1 || '',
      ),
    );
  }
  return parts.join('\n\n');
}

/**
 * Stage 6 (`ROUNDS_D1_C4`): executes `D1 -> C1 -> D2 -> C2 -> D3 -> C3 -> D4 -> C4`
 * with `SHEET` verse retrieval, strict Rulings 382/383 prompt isolation, and Rev 45 v2
 * Trim C (`evaluateDebaterResendGate`, `layb_resend=false` default) across all 7 `*B` gates.
 */
export async function stageRoundsD1C4(
  cp: DebateCheckpoint,
  transports: OrchestratorTransports,
): Promise<DebateCheckpoint> {
  if (!cp.seats) throw new Error('ROUNDS_D1_C4: seats not resolved');
  const rounds = { ...cp.rounds };
  const verseSheets = { ...cp.verse_sheets };
  const roundRecords: RoundRecord[] = [...cp.round_records];
  const callCosts = [...cp.call_costs];

  for (const spec of ROUND_ORDER) {
    const seatCfg = spec.side === 'defender' ? cp.seats.defender : cp.seats.challenger;
    const sheet = await transports.db.readVersesForTopic(cp.request.topic, spec.key);
    verseSheets[spec.key] = sheet;

    const sysPrompt = buildDebaterSystemPrompt(cp, spec.side, spec.key);
    const sheetBlock = sheet
      .map(v => `${v.book} ${v.chapter}:${v.verse} -- "${v.text}"`)
      .join('\n');

    const res = await transports.llm.call({
      stage: `ROUND_${spec.key}`,
      seat: seatCfg.seat,
      fam: seatCfg.fam,
      model: seatCfg.api_model,
      cache_key: `${cp.run_token}:${spec.side}:${seatCfg.seat}`,
      messages: [
        { role: 'system', content: sysPrompt },
        {
          role: 'user',
          content: `TOPIC: ${cp.request.topic}\nROUND: ${spec.key}\nVERSE SHEET:\n${sheetBlock}`,
        },
      ],
    });
    callCosts.push({
      stage: `ROUND_${spec.key}`,
      seat: seatCfg.seat,
      model: seatCfg.api_model,
      prompt_tokens: res.prompt_tokens || 0,
      completion_tokens: res.completion_tokens || 0,
      cost_usd: res.cost_usd || 0,
    });

    let finalText = res.text;
    let retried = false;
    let resendReasons: string[] = [];
    let laySuppressed = false;
    const layFlagged = /\[LAYB_HINT\]/i.test(finalText);
    const barFail = /\[BAR_VIOLATION\]/i.test(finalText);
    const layCheck = { round: spec.key, flagged: layFlagged };

    if (spec.hasGateB) {
      const gate = evaluateDebaterResendGate({
        bar_pass: !barFail,
        lay_flagged: layFlagged,
        lay_check: layCheck,
        layb_resend: cp.flags.layb_resend,
        ply_resend: cp.flags.ply_resend,
      });
      resendReasons = gate.reasons;
      laySuppressed = gate.lay_only_suppressed;

      if (gate.resend) {
        retried = true;
        const retryRes = await transports.llm.call({
          stage: `ROUND_${spec.key}B`,
          seat: seatCfg.seat,
          fam: seatCfg.fam,
          model: seatCfg.api_model,
          cache_key: `${cp.run_token}:${spec.side}:${seatCfg.seat}`,
          messages: [
            { role: 'system', content: sysPrompt },
            {
              role: 'user',
              content: `Correct violations (${gate.reasons.join(', ')}) in round ${spec.key} and reissue cleanly.`,
            },
          ],
        });
        finalText = retryRes.text;
        callCosts.push({
          stage: `ROUND_${spec.key}B`,
          seat: seatCfg.seat,
          model: seatCfg.api_model,
          prompt_tokens: retryRes.prompt_tokens || 0,
          completion_tokens: retryRes.completion_tokens || 0,
          cost_usd: retryRes.cost_usd || 0,
        });
      }
    }

    rounds[spec.mapKey] = finalText;
    roundRecords.push({
      round_key: spec.key,
      side: spec.side,
      text: finalText,
      retried,
      resend_reasons: resendReasons,
      lay_only_suppressed: laySuppressed,
      lay_check: layCheck,
    });
  }

  return {
    ...cp,
    rounds,
    verse_sheets: verseSheets,
    round_records: roundRecords,
    call_costs: callCosts,
    stage_cursor: 'SYNTHESIS',
  };
}

/**
 * Stage 7 (`SYNTHESIS`): synthesizes the 8-round transcript into a neutral summary.
 */
export async function stageSynthesis(
  cp: DebateCheckpoint,
  transports: OrchestratorTransports,
): Promise<DebateCheckpoint> {
  const synthSeat = cp.seats?.enforcer || cp.seats?.judges[0];
  if (!synthSeat) throw new Error('SYNTHESIS: no model seat available');

  const res = await transports.llm.call({
    stage: 'SYNTHESIS',
    seat: synthSeat.seat,
    fam: synthSeat.fam,
    model: synthSeat.api_model,
    messages: [
      { role: 'system', content: 'Produce a neutral structured synthesis of the completed debate rounds.' },
      { role: 'user', content: JSON.stringify(cp.rounds) },
    ],
  });

  return {
    ...cp,
    synthesis: res.text,
    call_costs: [
      ...cp.call_costs,
      {
        stage: 'SYNTHESIS',
        seat: synthSeat.seat,
        model: synthSeat.api_model,
        prompt_tokens: res.prompt_tokens || 0,
        completion_tokens: res.completion_tokens || 0,
        cost_usd: res.cost_usd || 0,
      },
    ],
    stage_cursor: 'GROUNDING',
  };
}

/**
 * Stage 8 (`GROUNDING`): runs deterministic citation & defender new-verse audit (`P6b`)
 * reusing `auditDefenderNewVerses` from `core/round_audit.ts`.
 */
export function stageGrounding(cp: DebateCheckpoint): DebateCheckpoint {
  const p6b = auditDefenderNewVerses({
    r1: cp.rounds.CR1,
    r2: cp.rounds.CR2,
    r3: cp.rounds.CR3,
    r4: cp.rounds.CR4,
  });
  return {
    ...cp,
    grounding_summary: {
      citations_found: p6b.unique_total,
      defender_new_verses_audit: p6b.audit_line,
      l2_words_checked: 0,
    },
    stage_cursor: 'PRE_PANEL_ENFORCERS',
  };
}

/**
 * Stage 9 (`PRE_PANEL_ENFORCERS`): runs `Close Enforcer` (Rev 45 v2: Trim B dropped so
 * active by default unless `close_enforcer_llm === false`) and `Assume Check` (Rev 45 v2
 * Trim D-d2: runs for `acx.facts.both_not_stated` while logging as advisory `TRIAL`)
 * concurrently via `Promise.all`.
 */
export async function stagePrePanelEnforcers(
  cp: DebateCheckpoint,
  transports: OrchestratorTransports,
): Promise<DebateCheckpoint> {
  const enfSeat = cp.seats?.enforcer;
  const cecGate = evaluateCloseEnforcerGate({
    close_enforcer_llm: cp.flags.close_enforcer_llm,
    run_token: cp.run_token,
  });

  const acxBuild = runAssumeCheckBuild({
    init_seats: { run_token: cp.run_token },
    resolve_seats: { enforcer: enfSeat ? { api_model: enfSeat.api_model, max_tokens: enfSeat.max_tokens } : null },
    rounds: {
      gr1: cp.rounds.DR1,
      gr2: cp.rounds.DR2,
      dr3: cp.rounds.DR3,
      cr1: cp.rounds.CR1,
      cr2: cp.rounds.CR2,
      cr3: cp.rounds.CR3,
    },
  })[0];

  const newCosts = [...cp.call_costs];
  const newLogs = [...cp.enforcer_log];

  const [cecResult, acxResult] = await Promise.all([
    (async () => {
      if (cecGate.cec_skip || !enfSeat) {
        const rec = buildCloseEnforcerSkippedRecord(
          cp.run_token,
          cecGate.cec_skip ? cecGate.why : 'no enforcer seat configured',
        );
        for (const l of rec.cec_log) {
          newLogs.push({
            run_token: cp.run_token,
            seat: 'panel',
            rule: l.rule,
            item: l.item,
            cure_status: l.cure_status,
            cure_reason: l.cure_reason,
          });
        }
        return rec.cec;
      }
      const enfSeat2 = cp.seats?.enforcer2 || null;
      const copy2Seat = enfSeat2 || enfSeat;
      const cecMessages = [
        { role: 'system', content: 'Check close rounds for unsupported concessions or contradictions.' },
        { role: 'user', content: `CR4:\n${cp.rounds.CR4 || ''}\n\nDR4:\n${cp.rounds.DR4 || ''}` },
      ];
      // REV48-NEW45733-1 Part 3: 2 independent Close Enforcer reads (copy 1 on primary at temp 0,
      // copy 2 on second-family enforcer2 at temp 0, falling back to primary at temp 0.6 if null).
      const [r1, r2] = await Promise.all([
        transports.llm.call({
          stage: 'CLOSE_ENFORCER',
          seat: enfSeat.seat,
          fam: enfSeat.fam,
          model: enfSeat.api_model,
          temperature: 0,
          messages: cecMessages,
        }),
        transports.llm.call({
          stage: 'CLOSE_ENFORCER_COPY2',
          seat: copy2Seat.seat,
          fam: copy2Seat.fam,
          model: copy2Seat.api_model,
          temperature: enfSeat2 ? 0 : 0.6,
          messages: cecMessages,
        }),
      ]);
      newCosts.push(
        {
          stage: 'CLOSE_ENFORCER',
          seat: enfSeat.seat,
          model: enfSeat.api_model,
          prompt_tokens: r1.prompt_tokens || 0,
          completion_tokens: r1.completion_tokens || 0,
          cost_usd: r1.cost_usd || 0,
        },
        {
          stage: 'CLOSE_ENFORCER_COPY2',
          seat: copy2Seat.seat,
          model: copy2Seat.api_model,
          prompt_tokens: r2.prompt_tokens || 0,
          completion_tokens: r2.completion_tokens || 0,
          cost_usd: r2.cost_usd || 0,
        },
      );
      return {
        skipped: false,
        why: '',
        confirmed: [],
        rows: [r1.text, r2.text],
        no_answer: [],
        errors: [],
        model: enfSeat.api_model,
        model2: copy2Seat.api_model,
      };
    })(),
    (async () => {
      if (acxBuild.acx_skip || !enfSeat) {
        return {
          skipped: true,
          advisory_only: !cp.flags.assume_enforce,
          both_not_stated: [],
        };
      }
      const r = await transports.llm.call({
        stage: 'ASSUME_CHECK',
        seat: enfSeat.seat,
        fam: enfSeat.fam,
        model: enfSeat.api_model,
        messages: acxBuild.body.messages,
      });
      newCosts.push({
        stage: 'ASSUME_CHECK',
        seat: enfSeat.seat,
        model: enfSeat.api_model,
        prompt_tokens: r.prompt_tokens || 0,
        completion_tokens: r.completion_tokens || 0,
        cost_usd: r.cost_usd || 0,
      });
      newLogs.push({
        run_token: cp.run_token,
        seat: 'panel',
        rule: 'E-ASSUME',
        item: cp.flags.assume_enforce ? 'ITEM (ENFORCED)' : 'ITEM (TRIAL)',
        cure_status: 'RECORDED',
        cure_reason: cp.flags.assume_enforce ? 'ENFORCED (pkgACX)' : 'RECORD-ONLY TRIAL (Rev 45 Trim D-d2)',
      });
      return {
        skipped: false,
        advisory_only: !cp.flags.assume_enforce,
        both_not_stated: [],
      };
    })(),
  ]);

  const nextStage = cp.flags.regrade ? 'PANEL_BUILD' : 'EARLY_SAVE';
  return {
    ...cp,
    close_enforcer: cecResult,
    assume_check: acxResult,
    call_costs: newCosts,
    enforcer_log: newLogs,
    stage_cursor: nextStage,
  };
}
