import { DRIVE_STUDY_FOLDER_ID } from './transports.ts';
import type { DebateCheckpoint, OrchestratorTransports } from './types.ts';

function formatDebateMarkdown(cp: DebateCheckpoint, incomplete = false): string {
  const header = incomplete
    ? `# INCOMPLETE DEBATE -- ${cp.request.topic}`
    : `# DEBATE TRANSCRIPT -- ${cp.request.topic}`;
  const lines = [
    header,
    `Run Token: ${cp.run_token}`,
    `Defender: ${cp.request.defender.engine} (${cp.request.defender.profile})`,
    `Challenger: ${cp.request.challenger.engine} (${cp.request.challenger.profile})`,
    cp.score_result
      ? `Panel Verdict: ${cp.score_result.panel_verdict} | Outcome: ${cp.score_result.outcome}`
      : `Status: ${incomplete ? `FAILED (${cp.error || 'unknown error'})` : 'PENDING'}`,
    '',
    '## ROUNDS',
    `### CR1\n${cp.rounds.CR1 || ''}`,
    `### DR1\n${cp.rounds.DR1 || ''}`,
    `### CR2\n${cp.rounds.CR2 || ''}`,
    `### DR2\n${cp.rounds.DR2 || ''}`,
    `### CR3\n${cp.rounds.CR3 || ''}`,
    `### DR3\n${cp.rounds.DR3 || ''}`,
    `### CR4\n${cp.rounds.CR4 || ''}`,
    `### DR4\n${cp.rounds.DR4 || ''}`,
  ];
  return lines.join('\n\n');
}

/**
 * Stage 10 (`EARLY_SAVE`): persists the debate row BEFORE panel judging on fresh runs
 * so `debate_id` exists early and `Failure Salvage` knows `save_failed`.
 */
export async function stageEarlySave(
  cp: DebateCheckpoint,
  transports: OrchestratorTransports,
): Promise<DebateCheckpoint> {
  try {
    const res = await transports.db.recordDebateRow({
      phase: 'early',
      run_token: cp.run_token,
      topic: cp.request.topic,
      claude_r1: cp.rounds.CR1 || '',
      claude_r2: cp.rounds.CR2 || '',
      engine_r3: cp.rounds.CR3 || '',
      defender_r4: cp.rounds.CR4 || '',
      engine_r1: cp.rounds.DR1 || '',
      engine_r2: cp.rounds.DR2 || '',
      challenger_r3: cp.rounds.DR3 || '',
      challenger_r4: cp.rounds.DR4 || '',
      synthesis: cp.synthesis || '',
    });
    return {
      ...cp,
      debate_id: res.debate_id,
      save_failed: false,
      stage_cursor: 'PANEL_BUILD',
    };
  } catch {
    return {
      ...cp,
      save_failed: true,
      stage_cursor: 'PANEL_BUILD',
    };
  }
}

/**
 * Stage 21 (`PERSIST_AND_DRIVE`):
 * - If `regrade_dry`: calls ONLY `recordReplayJudgments` and completes without touching Drive.
 * - Normal run: writes panel substitution, alternates, judgments, enforcer log, outcome,
 *   token/cost totals, AND uploads Markdown transcript to Drive (`protocol_backup_supremacy`).
 */
export async function stagePersistAndDrive(
  cp: DebateCheckpoint,
  transports: OrchestratorTransports,
): Promise<DebateCheckpoint> {
  const allJudgments = [
    ...cp.panel_judgments,
    ...cp.alt1_judgments,
    ...cp.alt2_judgments,
  ];

  if (cp.flags.regrade_dry) {
    await transports.db.recordReplayJudgments({
      run_token: cp.run_token,
      source_run_token: cp.request.regrade_run_token || null,
      judgments: allJudgments,
      score: cp.score_result,
    });
    return {
      ...cp,
      stage_cursor: 'DONE',
      done: true,
    };
  }

  if (cp.panel_substitution) {
    await transports.db.recordPanelSubstitution({
      run_token: cp.run_token,
      ...cp.panel_substitution,
    });
  }
  if (cp.alt1_judgments.length || cp.alt2_judgments.length) {
    await transports.db.recordPanelAlternates({
      run_token: cp.run_token,
      alt1: cp.alt1_judgments.map(j => j.seat),
      alt2: cp.alt2_judgments.map(j => j.seat),
    });
  }
  for (const j of allJudgments) {
    await transports.db.recordDebateJudgment({
      run_token: cp.run_token,
      debate_id: cp.debate_id,
      seat: j.seat,
      role: j.role,
      framework_verdict: j.framework_verdict,
      defense_standing: j.defense_standing,
      challenge_standing: j.challenge_standing,
      conceded_links: j.conceded_links,
      challenger_conceded_links: j.challenger_conceded_links,
      removed: j.removed,
    });
  }
  if (cp.enforcer_log.length) {
    await transports.db.recordEnforcerLog(cp.enforcer_log);
  }
  await transports.db.deriveDebateOutcome({
    run_token: cp.run_token,
    debate_id: cp.debate_id,
    panel_verdict: cp.score_result?.panel_verdict || 'NO VERDICT',
    outcome: cp.score_result?.outcome || 'NO VERDICT',
  });
  const totalCostUsd = cp.call_costs.reduce((acc, c) => acc + Number(c.cost_usd || 0), 0);
  await transports.db.recordDebateRowTokens({
    run_token: cp.run_token,
    debate_id: cp.debate_id,
    call_costs: cp.call_costs,
    run_cost_usd: Number(totalCostUsd.toFixed(7)),
  });

  const md = formatDebateMarkdown(cp, false);
  const safeTopic = cp.request.topic.replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 48);
  const fileName = `Debate [${cp.request.defender.engine} v ${cp.request.challenger.engine}] - ${safeTopic} - ${cp.run_token}.md`;
  const uploaded = await transports.drive.createTextFile({
    folderId: DRIVE_STUDY_FOLDER_ID,
    name: fileName,
    content: md,
    convertToGoogleDocument: false,
  });

  return {
    ...cp,
    drive_file_id: uploaded.fileId,
    drive_file_name: uploaded.name,
    stage_cursor: 'DONE',
    done: true,
  };
}

/**
 * `Failure Salvage` (`protocol_backup_supremacy`):
 * On any post-round stage failure, records the incomplete debate row (unless `save_failed`)
 * and tokens to DB AND uploads `INCOMPLETE - Debate ...md` to Drive so both DB and Drive
 * preserve the failure record.
 */
export async function runFailureSalvage(
  cp: DebateCheckpoint,
  errMsg: string,
  transports: OrchestratorTransports,
): Promise<DebateCheckpoint> {
  const failedCp: DebateCheckpoint = {
    ...cp,
    stage_cursor: 'FAILED',
    done: true,
    error: errMsg,
  };

  let debateId = cp.debate_id;
  if (!cp.save_failed && !cp.flags.regrade_dry) {
    try {
      const saved = await transports.db.recordDebateRow({
        phase: 'salvage',
        run_token: cp.run_token,
        topic: cp.request.topic,
        incomplete: true,
        error: errMsg,
        claude_r1: cp.rounds.CR1 || '',
        engine_r1: cp.rounds.DR1 || '',
      });
      debateId = saved.debate_id;
    } catch {
      // Preserve salvage Drive write even if DB salvage fails.
    }
  }
  if (!cp.flags.regrade_dry) {
    try {
      await transports.db.recordDebateRowTokens({
        run_token: cp.run_token,
        debate_id: debateId,
        call_costs: cp.call_costs,
        incomplete: true,
      });
    } catch {
      // Best-effort token salvage.
    }
  }

  let driveId = cp.drive_file_id;
  let driveName = cp.drive_file_name;
  let salvageLanded = false;
  if (debateId !== cp.debate_id || cp.save_failed) salvageLanded = true;
  if (!cp.flags.regrade_dry) {
    const safeTopic = cp.request.topic.replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 48);
    const fileName = `INCOMPLETE - Debate [${cp.request.defender.engine} v ${cp.request.challenger.engine}] - ${safeTopic} - ${cp.run_token}.md`;
    try {
      const uploaded = await transports.drive.createTextFile({
        folderId: DRIVE_STUDY_FOLDER_ID,
        name: fileName,
        content: formatDebateMarkdown(failedCp, true),
        convertToGoogleDocument: false,
      });
      driveId = uploaded.fileId;
      driveName = uploaded.name;
      salvageLanded = true;
    } catch {
      // Do not throw unhandled out of stepDebate if Drive is unreachable during salvage.
    }
  }

  return {
    ...failedCp,
    debate_id: debateId,
    drive_file_id: driveId,
    drive_file_name: driveName,
    salvage_written: salvageLanded,
  };
}
