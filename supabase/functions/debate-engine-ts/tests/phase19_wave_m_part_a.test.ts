/**
 * Phase 19 Wave M Part A (strictly offline pre-v0.22.0 build) Verification Suite
 * Owner: @builder-1 (ZERO live deploys, ZERO DB/n8n writes, ZERO version bump, ZERO mirror sync)
 *
 * Self-contained fixtures (zero mandatory untracked `inputs/` dependencies; also executes full
 * live stored-row replays automatically whenever `inputs/run_ts11/*` is present locally):
 *   1. `BUG-TS11-RESUME-PERSIST` (`candidate/wave_m_v0220/fix_record_debate_row_salvage.sql`,
 *      `candidate/wave_m_v0220/backfill_run11_from_checkpoint.sql`, `orchestrator/stages_persist.ts`,
 *      `orchestrator/transports.ts`, `orchestrator/types.ts`).
 *   2. `BUG-TS11-ENGINE-ATTR` (`orchestrator/runner.ts` + `orchestrator/stages_persist.ts`):
 *      stage-aware `resolveStageErrorEngine` across Defender/Challenger/Synthesis/Enforcer/Alt/Panel.
 *   3. `BUG-TS11-GATE-STALE-LINES` (`core/panel_pipeline.ts` + `core/sendback.ts`):
 *      Run 11 `qwen4max 1397` L14 `RESULT:`, L17 `DEFENSE STANDING:`, L149 `RULING -- KEYSTONE`
 *      `CLAIM:`, and L158 `DEFENDER CHAIN MARK:` superseded cleanly & idempotently;
 *      `WALL-14956 N1` negative guard preserves unmoved raw judge self-contradictions untouched;
 *      Run 11 `sol 1398` D3-D6 duplicate `-- GROUND:` collapsed cleanly in `sbApply` / `gateEvaluateReply`.
 *   4. `BUG-TS9-SI-FP` residual (`orchestrator/stages_rounds.ts`):
 *      Run 11 `1 Corinthians 11:8:` colon normalization + `quoteStartsWithVerseRefRe` -> 0 FPs,
 *      while genuine wrong-side prose attribution still fires `S-I`.
 *   5. Queued Phase-Level Enforcer Role Reminders (Operator Option 1, 15:51 CST) (`prompts/intake_prompts.ts`
 *      + `prompts/panel_prompts.ts`): `JUDGE_ENFORCER_USER_ROLE_REMINDER` prepended to user turn while
 *      65k+ `buildEnforcerSystemPrefix` stays 100% byte-identical and shared with `buildRereadMessages`;
 *      verbatim `JUDGE_ENFORCER_OPERATOR_MANTRA` on `CLOSE_ENFORCER_SYS` & `ENFORCER_FOLLOWUP_SYS`;
 *      strict 0 leakage into Panel Judge, Plain Challenger, Send-Back, Gate, or `fref`.
 *   6. `#2494` Grok 4.7 Cache (`DEFAULT_GROK_CLOSE_CHAL_SETTLE_DELAY_MS === 15_000`) +
 *      `#2495` (`WALL-15067` `P1`, `P2`, `P3`, `P4`, `B7`).
 *
 * Run:
 *   node --experimental-strip-types --test supabase/functions/debate-engine-ts/tests/phase19_wave_m_part_a.test.ts
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { REV49_ORACLE_HARDENING_DIRECTIVE } from '../core/prompt_rules.ts';
import { checkStandingCountSync } from '../core/panel_cure_audit.ts';
import {
  syncPostSendBackJudgmentLines,
} from '../core/panel_pipeline.ts';
import { runParseJudgment } from '../handlers/parse_judgment.ts';
import { collapseDuplicateGroundMarkers, sbApply, undOk } from '../core/sendback.ts';
import {
  CLOSE_ENFORCER_SYS,
  JUDGE_ENFORCER_OPERATOR_MANTRA as INTAKE_MANTRA,
  REV50_GUARDHOLD,
  buildCloseEnforcerMessages,
  buildInitSystemPrompts,
  buildRoundUserPrompt,
  buildSynthesisUserPrompt,
} from '../prompts/intake_prompts.ts';
import {
  ENFORCER_FOLLOWUP_SYS,
  JUDGE_ENFORCER_OPERATOR_MANTRA,
  JUDGE_ENFORCER_USER_ROLE_REMINDER,
  PANEL_JUDGE_SYS_BASE,
  PANEL_METHOD_TOP,
  buildEnforcerFollowupMessages,
  buildEnforcerSystemPrefix,
  buildGateUserPrompt,
  buildJudgeEnforcerMessages,
  buildNeutralPanelJudgeMessages,
  buildRereadMessages,
  buildSendBackUserPrompt,
} from '../prompts/panel_prompts.ts';
import {
  buildRecordDebateRowBody,
  resolveStageErrorEngine,
  runFailureSalvage,
  stageEarlySave,
  stagePersistAndDrive,
} from '../orchestrator/stages_persist.ts';
import { createInitialCheckpoint, stepDebate } from '../orchestrator/runner.ts';
import { stageRereadAndGate, stageSendbackRereadGate } from '../orchestrator/stages_panel.ts';
import {
  DEFAULT_GROK_CLOSE_CHAL_SETTLE_DELAY_MS,
  auditSynthesisChecksSK,
} from '../orchestrator/stages_rounds.ts';
import {
  buildDebateRowTokensPayload,
  createMockTransports,
  toCallCostEntry,
} from '../orchestrator/transports.ts';
import type { DebateCheckpoint, JudgeSeatOutcome, ModelSeatConfig } from '../orchestrator/types.ts';

const THIS_DIR = path.dirname(fileURLToPath(import.meta.url));
const ENGINE_ROOT = path.resolve(THIS_DIR, '..');
const REPO_ROOT = path.resolve(ENGINE_ROOT, '..', '..', '..');

function makeSeat(seat: string, fam: ModelSeatConfig['fam'], apiModel: string): ModelSeatConfig {
  return {
    seat,
    fam,
    api_model: apiModel,
    active: true,
    max_tokens: 16000,
    can_judge: true,
    can_enforce: true,
    can_debate: true,
  };
}

function makeBaseCheckpoint(): DebateCheckpoint {
  const cp0 = createInitialCheckpoint({
    run_token: 'ODV1-wavem-test0001',
    topic: 'Did Christ have a biological father?',
    queue_id: '11111111-2222-3333-4444-555555555555',
    defender: { engine: 'minimax4', profile: 'oracle', fam: 'minimax' },
    challenger: { engine: 'spark', profile: 'plain', fam: 'meta' },
  });
  return {
    ...cp0,
    rounds: {
      CR1: 'Defender R1 text',
      DR1: 'Challenger R1 text',
      CR2: 'Defender R2 text',
      DR2: 'Challenger R2 text',
      CR3: 'Defender R3 text',
      DR3: 'Challenger R3 text',
      CR4: 'Defender R4 text',
      DR4: 'Challenger R4 text',
    },
    synthesis: 'Synthesis text',
    seats: {
      defender: makeSeat('minimax4', 'minimax', 'MiniMax-M4'),
      challenger: makeSeat('spark', 'meta', 'muse-spark-1.3'),
      judges: [
        makeSeat('qwen4max', 'qwen', 'qwen-4-max'),
        makeSeat('sol', 'openai', 'gpt-6.1-sol'),
        makeSeat('chatgpt', 'openai', 'gpt-6.1-terra'),
      ],
      reserve: makeSeat('ergo', 'bedrock', 'amazon.ergo-1.0'),
      alternates: [makeSeat('argon', 'gemini', 'gemini-4-argon')],
      enforcer: makeSeat('sol62', 'openai', 'gpt-6.2-sol'),
      enforcer2: makeSeat('grok', 'grok', 'grok-4.7'),
      single_judge: null,
      synthesis: makeSeat('deepseek-flash', 'deepseek', 'deepseek-chat'),
      panel_expected: ['qwen4max', 'sol', 'chatgpt'],
    },
  };
}

// ============================================================================
// 1. WM-A1: BUG-TS11-RESUME-PERSIST (SQL migrations + TS salvage resume flow)
// ============================================================================

test('WM-A1a (BUG-TS11-RESUME-PERSIST SQL): fix_record_debate_row_salvage.sql & backfill_run11_from_checkpoint.sql obey pre-flight, §0(7), §21 balanced parens, and ASK 494 A2 grants', () => {
  const salvageSqlPath = path.join(REPO_ROOT, 'candidate', 'wave_m_v0220', 'fix_record_debate_row_salvage.sql');
  const backfillSqlPath = path.join(REPO_ROOT, 'candidate', 'wave_m_v0220', 'backfill_run11_from_checkpoint.sql');
  assert.ok(fs.existsSync(salvageSqlPath), 'fix_record_debate_row_salvage.sql must exist');
  assert.ok(fs.existsSync(backfillSqlPath), 'backfill_run11_from_checkpoint.sql must exist');

  const sql = fs.readFileSync(salvageSqlPath, 'utf8');
  assert.ok(sql.includes("SET LOCAL truth.session_id = 'Anti_Neon_C1';"));
  assert.ok(sql.includes("b6e8e6385ad467181170b187e7b2a39e"), 'must assert prior live prosrc_md5');
  assert.ok(sql.includes("left(COALESCE(v_existing_quar, ''), 8) = 'SALVAGE:'"));
  assert.ok(sql.includes("'salvage_replaced', true"));
  assert.ok(sql.includes('quarantine_reason = NULL'));
  assert.ok(sql.includes('REVOKE ALL ON FUNCTION public.record_debate_row(jsonb) FROM PUBLIC, anon, authenticated;'));
  assert.ok(sql.includes('GRANT EXECUTE ON FUNCTION public.record_debate_row(jsonb) TO postgres, service_role, lab_seat;'));
  // operational_doc §0(7): zero legacy operator personal name in comment
  assert.ok(!/\bEric\b/i.test(sql), 'SQL must strip legacy operator personal name per operational_doc §0(7)');
  // Zero em/en dashes
  assert.ok(!/[\u2014\u2013]/.test(sql), 'SQL must contain zero em/en dashes');

  // operational_doc §21: balanced parentheses inside $function$...$function$
  const fnMatch = sql.match(/\$function\$([\s\S]*?)\$function\$/);
  assert.ok(fnMatch, 'SQL must define $function$ body');
  const fnBody = fnMatch![1];
  let depth = 0;
  for (const ch of fnBody) {
    if (ch === '(') depth++;
    else if (ch === ')') depth--;
    assert.ok(depth >= 0, 'parenthesis depth must never go negative inside $function$');
  }
  assert.equal(depth, 0, 'parentheses must be balanced inside $function$ body (§21)');

  const backfill = fs.readFileSync(backfillSqlPath, 'utf8');
  assert.ok(backfill.includes("SET LOCAL truth.session_id = 'Anti_Neon_C1';"));
  assert.ok(backfill.includes('daf1d925-6df5-4ac0-92b4-0c02b28e8265'));
  assert.ok(backfill.includes('ODV1-mxgqesrl-7066c3pu'));
  assert.ok(backfill.includes("left(COALESCE(quarantine_reason, ''), 8) = 'SALVAGE:'"));
  assert.ok(backfill.includes("length(COALESCE(challenger_r3, '')) = 0"));
  assert.ok(backfill.includes("checkpoint->'rounds'->>'DR3'"));
  assert.ok(backfill.includes("checkpoint->'rounds'->>'CR4'"));
  assert.ok(backfill.includes("checkpoint->'rounds'->>'DR4'"));
  assert.ok(backfill.includes("checkpoint->>'synthesis'"));
  assert.ok(backfill.includes("data_class = 'study'"));
  assert.ok(backfill.includes('quarantine_reason = NULL'));
  assert.ok(!/\bEric\b/i.test(backfill), 'backfill SQL must contain zero operator personal name');
  assert.ok(!/[\u2014\u2013]/.test(backfill), 'backfill SQL must contain zero em/en dashes');
});

test('WM-A1b (BUG-TS11-RESUME-PERSIST TS): buildRecordDebateRowBody, stageEarlySave, and stagePersistAndDrive overwrite salvage row and clear salvage_written', async () => {
  const cp = makeBaseCheckpoint();

  const salvBody = buildRecordDebateRowBody(cp, true, 'ROUND_D4 timeout');
  assert.equal(salvBody.data_class, 'contested');
  assert.equal(salvBody.quarantine_reason, 'SALVAGE: ROUND_D4 timeout');
  assert.equal('queue_id' in salvBody, false);

  const studyBody = buildRecordDebateRowBody(cp, false);
  assert.equal(studyBody.data_class, 'study');
  assert.equal(studyBody.quarantine_reason, null);
  assert.equal(studyBody.queue_id, cp.request.queue_id);

  // Simulate Failure Salvage setting debate_id + salvage_written=true
  const recordedPayloads: Array<Record<string, unknown>> = [];
  let postPanelCalls = 0;
  const { transports } = createMockTransports();
  transports.db.recordDebateRow = async p => {
    const body = (p.payload || p) as Record<string, unknown>;
    recordedPayloads.push(body);
    if (typeof body.quarantine_reason === 'string' && body.quarantine_reason.startsWith('SALVAGE:')) {
      return { debate_id: 'salv-uuid-1', ok: true };
    }
    return { debate_id: 'salv-uuid-1', ok: true, existing: true, salvage_replaced: true };
  };
  transports.db.updateDebateRowPostPanel = async () => {
    postPanelCalls++;
    return { ok: true, written: true, updated: 1 };
  };

  const salvaged = await runFailureSalvage({ ...cp, stage_cursor: 'ROUND_D4', debate_id: null }, 'D4 timeout', transports);
  assert.equal(salvaged.debate_id, 'salv-uuid-1');
  assert.equal(salvaged.salvage_written, true);

  // Resume reaches EARLY_SAVE -> record_debate_row replaces salvage row -> salvage_written clears to false
  const afterEarly = await stageEarlySave({ ...salvaged, done: false, error: null, stage_cursor: 'EARLY_SAVE' }, transports);
  assert.equal(afterEarly.debate_id, 'salv-uuid-1');
  assert.equal(afterEarly.salvage_written, false);
  assert.equal(recordedPayloads.length, 2);
  assert.equal(recordedPayloads[1].data_class, 'study');
  assert.equal(recordedPayloads[1].quarantine_reason, null);

  // Direct PERSIST_AND_DRIVE when salvage_written is still true (e.g. EARLY_SAVE bypassed/failed)
  const cpBypass: DebateCheckpoint = {
    ...salvaged,
    done: false,
    error: null,
    stage_cursor: 'PERSIST_AND_DRIVE',
    panel_judgments: [
      {
        seat: 'qwen4max',
        fam: 'qwen',
        api_model: 'qwen-4-max',
        role: 'panel',
        raw_text: 'HELD\nRESULT: UNDERDETERMINED\nCLAUSE: HELD-1 -- n=6 w=0 k=0',
        framework_verdict: 'HELD',
        defense_standing: 'SELF-SUPPORTED',
        challenge_standing: 'SELF-SUPPORTED',
        conceded_links: 0,
        challenger_conceded_links: 0,
        drv_items: [],
        drv_uncured: 0,
        cure_skipped_trial_only: false,
        cure_llm_called: false,
        fum_called: false,
        removed: false,
      },
    ],
  };
  const persisted = await stagePersistAndDrive(cpBypass, transports);
  assert.equal(persisted.done, true);
  assert.equal(persisted.salvage_written, false);
  assert.equal(recordedPayloads.length, 3, 'PERSIST_AND_DRIVE must invoke recordDebateRow when cp.salvage_written is true');
  assert.equal(recordedPayloads[2].data_class, 'study');
  assert.equal(recordedPayloads[2].quarantine_reason, null);
  assert.equal(postPanelCalls, 0, 'updateDebateRowPostPanel skipped when salvage_replaced=true already wrote finalRowBody');
});

// ============================================================================
// 2. WM-A2: BUG-TS11-ENGINE-ATTR (Stage-aware debate_errors.engine attribution)
// ============================================================================

test('WM-A2 (BUG-TS11-ENGINE-ATTR): resolveStageErrorEngine & stepDebate attribute ROUND_D4 to Defender (minimax4), ROUND_C4 to Challenger (spark), SYNTHESIS/ENFORCERS/ALT accurately', async () => {
  const cp = makeBaseCheckpoint();
  assert.equal(resolveStageErrorEngine(cp, 'ROUND_D1'), 'minimax4');
  assert.equal(resolveStageErrorEngine(cp, 'ROUND_D4'), 'minimax4');
  assert.equal(resolveStageErrorEngine(cp, 'ROUND_D4B'), 'minimax4');
  assert.equal(resolveStageErrorEngine(cp, 'ASYNC_STEP(ROUND_D4)'), 'minimax4');
  assert.equal(resolveStageErrorEngine(cp, 'ROUND_C1'), 'spark');
  assert.equal(resolveStageErrorEngine(cp, 'ROUND_C4'), 'spark');
  assert.equal(resolveStageErrorEngine(cp, 'AUTO_CHAIN(ROUND_C3B)'), 'spark');
  assert.equal(resolveStageErrorEngine(cp, 'SYNTHESIS'), 'deepseek-flash');
  assert.equal(resolveStageErrorEngine(cp, 'PRE_PANEL_CLOSE_DEF'), 'sol62');
  assert.equal(resolveStageErrorEngine(cp, 'PRE_PANEL_CLOSE_CHAL'), 'sol62');
  assert.equal(resolveStageErrorEngine(cp, 'ENFORCERS'), 'sol62');
  assert.equal(resolveStageErrorEngine(cp, 'ALT_ENFORCE'), 'sol62');
  assert.equal(resolveStageErrorEngine(cp, 'ALT_JUDGE'), 'argon');

  // Behavioral stepDebate failure at ROUND_D4 records engine === 'minimax4' (exact Run 11 failure shape)
  const loggedErrors: Array<Record<string, unknown>> = [];
  const { transports } = createMockTransports();
  transports.db.recordDebateError = async payload => {
    loggedErrors.push(payload);
  };
  transports.llm.call = async () => {
    throw new Error('Synthetic ROUND_D4 provider timeout');
  };
  const failedD4 = await stepDebate({ ...cp, stage_cursor: 'ROUND_D4', debate_id: null }, transports);
  assert.equal(failedD4.stage_cursor, 'FAILED');
  assert.ok(loggedErrors.length >= 1, 'recordDebateError must be called on ROUND_D4 failure');
  assert.equal(loggedErrors[0].node_name, 'ROUND_D4');
  assert.equal(loggedErrors[0].engine, 'minimax4', 'ROUND_D4 failure MUST attribute to Defender minimax4, NOT Challenger spark');
});

// ============================================================================
// 3. WM-A3: BUG-TS11-GATE-STALE-LINES (qwen4max 1397 self-contained + live stored replay + WALL-14956 N1)
// ============================================================================

const QWEN_1397_SELF_CONTAINED = [
  'VERDICT SUMMARY: HELD (superseded original broken summary after recompute; see RESULT and KEYSTONE)',
  "RESULT: CHALLENGER WINS -- The record's own account says the child was found in Mary before the pair came together and that Joseph did not know her till the birth, so the verses do not support the claim that Joseph was the child's biological father.",
  'CLAUSE: HELD-1 -- n=6 w=0 k=0',
  'KEYSTONE: D6 -- STANDS -- graded UNDERDETERMINED at D6 vs C3 (Matthew 1:16), no link withdrawn and none counted, so the conclusion link is not broken',
  "DEFENSE STANDING: PROP-DEPENDENT -- L=6 c=2 -- Four of the six listed premises exhibit their own rows and are graded at their collisions, but the answers to premises 4 and 6 hand the deciding step to the defense's own contested knowing-and-order links, so the defense stands only by borrowing what is itself in dispute.",
  'CONCEDED LINKS: 0 -- no premise counted; Premise 4 is SPARED and Premise 6 is SPARED; so DEFENSE STANDING: SELF-SUPPORTED -- L=6 c=0',
  'CHALLENGE STANDING: SELF-SUPPORTED -- L=6 c=0 -- Every one of the six premises is answered in [DR3].',
  'CHALLENGER CONCEDED LINKS: 0 -- None counted.',
  'COLLISION POINTS',
  'D1 vs C5 (Romans 1:3): UNDERDETERMINED -- POINT: P1 -- GROUND: [L1] Romans 1:3 "which was made of the seed of David according to the flesh"; both readings grant David\'s seed.',
  'D2 vs C1 (Matthew 1:18): UNDERDETERMINED -- POINT: P2 -- GROUND: [L1] Matthew 1:18 "before they came together, she was found with child of the Holy Ghost"; leaves open timing.',
  'RETRACTED: FORCED D2 vs C1 (superseded after send-back: pair is now UNDERDETERMINED; pkgRCD)',
  'D3 vs C1 (Matthew 1:24): UNDERDETERMINED -- POINT: P3 -- GROUND: [L1] Matthew 1:24 "and took unto him his wife"; leaves open household vs conjugal.',
  'RETRACTED: FORCED D3 vs C1 (superseded after send-back: pair is now UNDERDETERMINED; pkgRCD)',
  'D4 vs C2 (Matthew 1:20): UNDERDETERMINED -- POINT: P4 -- GROUND: [L1] Matthew 1:20 "that which is conceived in her is of the Holy Ghost"; leaves open origin scope.',
  'RETRACTED: FORCED D4 vs C2 (superseded after send-back: pair is now UNDERDETERMINED; pkgRCD)',
  'D5 vs C4 (Luke 1:35): UNDERDETERMINED -- POINT: P5 -- GROUND: [L1] Luke 1:35 "The Holy Ghost shall come upon thee"; leaves open title vs begetting.',
  'RETRACTED: FORCED D5 vs C4 (superseded after send-back: pair is now UNDERDETERMINED; pkgRCD)',
  'D6 vs C3 (Matthew 1:16): UNDERDETERMINED -- POINT: P6 -- GROUND: [L1] Matthew 1:16 "Joseph the husband of Mary, of whom was born Jesus"; leaves open biological vs household.',
  'RETRACTED: FORCED D6 vs C3 (superseded after send-back: pair is now UNDERDETERMINED; pkgRCD)',
  'RULING -- KEYSTONE D6 -- STANDS (derived by the engine from KEYSTONE) (Commitment 15)',
  'CLAIM: the conclusion link is both counted unexhibited and broken at its own collision, so it cannot carry the chain.',
  'DEFENDER CHAIN MARK: FOOTED -- D2 exhibits [L1] Matthew 1:19, Matthew 1:24 and Matthew 1:25 with [L2] ginosko (G1097, to know) and [L3] Genesis 4:1, so every load-bearing link is layered even though the chain is excluded at its collisions.',
  'CHALLENGER CHAIN MARK: FOOTED -- C1 exhibits [L1] Matthew 1:18 and Matthew 1:25.',
].join('\n');

test('WM-A3a (BUG-TS11-GATE-STALE-LINES): supersedes stale RESULT, standalone DEFENSE STANDING, KEYSTONE CLAIM, and DEFENDER CHAIN MARK idempotently while preserving verbatim prose', () => {
  const synced = syncPostSendBackJudgmentLines(QWEN_1397_SELF_CONTAINED, { origVerdict: 'BROKEN' });
  assert.equal(synced.standing_synced, true);
  assert.equal(synced.result_synced, true);

  const lines = synced.text.split('\n');
  const resLine = lines.find(l => l.startsWith('RESULT:'))!;
  const defStandLine = lines.find(l => l.startsWith('DEFENSE STANDING:'))!;
  const claimLine = lines.find(l => l.startsWith('CLAIM:'))!;
  const chainMarkLine = lines.find(l => l.startsWith('DEFENDER CHAIN MARK:'))!;

  assert.ok(
    resLine.startsWith('RESULT: UNDERDETERMINED [superseded original CHALLENGER WINS after send-back recompute (pkgRCD)] -- The record\'s own account'),
    `unexpected RESULT line: ${resLine}`,
  );
  assert.ok(
    defStandLine.startsWith('DEFENSE STANDING: SELF-SUPPORTED -- L=6 c=0 -- [superseded original PROP-DEPENDENT (c=2) after send-back recompute (pkgRCD): Four of the six listed premises'),
    `unexpected DEFENSE STANDING line: ${defStandLine}`,
  );
  assert.ok(
    claimLine.includes('[superseded after send-back recompute (pkgRCD): D6 is now UNDERDETERMINED; prior failure note no longer stands]'),
    `unexpected KEYSTONE CLAIM line: ${claimLine}`,
  );
  assert.ok(
    chainMarkLine.includes('[superseded after send-back recompute (pkgRCD): D2 is now UNDERDETERMINED, D3 is now UNDERDETERMINED, D4 is now UNDERDETERMINED, D5 is now UNDERDETERMINED, D6 is now UNDERDETERMINED; prior failure note no longer stands]'),
    `unexpected DEFENDER CHAIN MARK line: ${chainMarkLine}`,
  );

  // Zero standing-vs-count mismatches after sync
  assert.equal(checkStandingCountSync(synced.text).length, 0);

  // Idempotent on 2nd pass
  const second = syncPostSendBackJudgmentLines(synced.text, { origVerdict: 'BROKEN' });
  assert.equal(second.text, synced.text, 'syncPostSendBackJudgmentLines must be 100% idempotent');

  // Scalar parser reads clean post-sync fields
  const parsed = runParseJudgment({ raw_payload: synced.text, seat: 'qwen4max' });
  assert.equal(parsed.summary.verdict_tag, 'HELD');
  assert.equal(parsed.summary.defense_standing, 'SELF-SUPPORTED');
  assert.equal(parsed.summary.conceded_links, 0);
  assert.equal(parsed.summary.challenge_standing, 'SELF-SUPPORTED');
  assert.equal(parsed.summary.challenger_conceded_links, 0);
});

test('WM-A3b (WALL-14956 N1 negative guard): unmoved raw judge self-contradiction is NEVER masked by syncPostSendBackJudgmentLines', () => {
  const unmovedRaw = [
    'RESULT: CHALLENGER WINS -- raw judge self-contradiction without send-back recompute.',
    'CLAUSE: HELD-1 -- n=6 w=0 k=0',
    'KEYSTONE: D6 -- STANDS',
    'DEFENSE STANDING: PROP-DEPENDENT -- L=6 c=2 -- raw judge wrote c=2 on standing.',
    'CONCEDED LINKS: 0 -- raw judge wrote 0 here.',
    'CHALLENGE STANDING: SELF-SUPPORTED -- L=6 c=0',
    'CHALLENGER CONCEDED LINKS: 0',
    'COLLISION POINTS',
    'D2 vs C1 (Matthew 1:18): UNDERDETERMINED -- POINT: P2 -- GROUND: [L1] Matthew 1:18 "before they came together"; open.',
    'DEFENDER CHAIN MARK: FOOTED -- D2 is layered even though the chain is excluded at its collisions.',
  ].join('\n');

  const out = syncPostSendBackJudgmentLines(unmovedRaw);
  assert.equal(out.text, unmovedRaw, 'unmoved raw judge self-contradictions must remain 100% untouched (WALL-14956 N1)');
  assert.equal(out.standing_synced, false);
  assert.equal(out.result_synced, false);
});

test('WM-A3c (Stored Run 11 Replay -- qwen4max 1397): full live stored row replay when inputs/run_ts11/judgments.json is present', () => {
  const jPath = path.join(REPO_ROOT, 'inputs', 'run_ts11', 'judgments.json');
  if (!fs.existsSync(jPath)) return;
  const rows = JSON.parse(fs.readFileSync(jPath, 'utf8')) as Array<{ id: number; verdict_raw: string }>;
  const r1397 = rows.find(r => r.id === 1397);
  assert.ok(r1397, 'stored Run 11 qwen4max 1397 row expected');

  // Verify raw stored row indeed has the pre-fix stale lines
  const rawLines = r1397!.verdict_raw.split('\n');
  assert.ok(rawLines.some(l => /^RESULT:\s*CHALLENGER WINS\b/.test(l)));
  assert.ok(rawLines.some(l => /^DEFENSE STANDING:\s*PROP-DEPENDENT -- L=6 c=2\b/.test(l)));

  const synced = syncPostSendBackJudgmentLines(r1397!.verdict_raw, { origVerdict: 'BROKEN' });
  const outLines = synced.text.split('\n');
  assert.ok(outLines.some(l => /^RESULT: DEFENDER WINS \[superseded original CHALLENGER WINS after send-back recompute \(pkgRCD\)\]/.test(l)));
  assert.ok(outLines.some(l => /^DEFENSE STANDING: SELF-SUPPORTED -- L=6 c=0 -- \[superseded original PROP-DEPENDENT \(c=2\) after send-back recompute \(pkgRCD\):/.test(l)));
  assert.ok(outLines.some(l => /^CLAIM: the conclusion link is both counted unexhibited and broken at its own collision.*\[superseded after send-back recompute \(pkgRCD\): D6 is now UNDERDETERMINED/.test(l)));
  assert.ok(outLines.some(l => /^DEFENDER CHAIN MARK: FOOTED.*even though the chain is excluded at its collisions\. \[superseded after send-back recompute \(pkgRCD\): D2 is now UNDERDETERMINED/.test(l)));
  assert.equal(checkStandingCountSync(synced.text).length, 0);
  assert.equal(syncPostSendBackJudgmentLines(synced.text, { origVerdict: 'BROKEN' }).text, synced.text);
});

// ============================================================================
// 4. WM-A4: sol 1398 duplicate `-- GROUND:` cleanup (self-contained + live replay)
// ============================================================================

test('WM-A4 (sol 1398 duplicate -- GROUND:): collapseDuplicateGroundMarkers + sbApply eliminate duplicate -- GROUND: while preserving 100% prose & undOk', () => {
  const solD3 =
    'D3 vs C1 (Matthew 1:24; Genesis 24:67): UNDERDETERMINED -- POINT: P3 -- GROUND: [L1] Matthew 1:18 "before they came together, she was found with child"; [L4] the record leaves open whether coming together identifies the household taking -- GROUND: Both readings accommodate the finding before coming together without resolving the disputed event identification.';

  const collapsed = collapseDuplicateGroundMarkers(solD3);
  const groundMatches = collapsed.match(/--\s*GROUND\s*:/gi) || [];
  assert.equal(groundMatches.length, 1, 'must leave exactly 1 -- GROUND: marker');
  assert.ok(collapsed.includes('Both readings accommodate'), 'must preserve 100% of judge prose verbatim');
  assert.equal(undOk(collapsed).ok, true, 'collapsed line must still pass undOk');
  assert.equal(collapseDuplicateGroundMarkers(collapsed), collapsed, 'must be idempotent');

  // Verify sbApply collapses duplicate -- GROUND: automatically on CHANGE TO lines
  const baseJudgment = 'D3 vs C1 (Matthew 1:24): DEFENDER LINK BROKEN -- POINT: P3 -- GROUND: old';
  const applied = sbApply(baseJudgment, [
    {
      sid: 'S1',
      rule: 'E-COL',
      line: baseJudgment,
      ans: 'CHANGE',
      to: solD3,
    },
  ]);
  assert.equal((applied.T1.match(/--\s*GROUND\s*:/gi) || []).length, 1);

  // Full stored Run 11 sol 1398 replay when present
  const jPath = path.join(REPO_ROOT, 'inputs', 'run_ts11', 'judgments.json');
  if (fs.existsSync(jPath)) {
    const rows = JSON.parse(fs.readFileSync(jPath, 'utf8')) as Array<{ id: number; verdict_raw: string }>;
    const r1398 = rows.find(r => r.id === 1398);
    assert.ok(r1398);
    const dupLines = r1398!.verdict_raw
      .split('\n')
      .filter(l => /\bD\d+\s+vs\.?\s+C\d+\b/i.test(l) && (l.match(/--\s*GROUND\s*:/gi) || []).length >= 2);
    assert.equal(dupLines.length, 4, 'stored Run 11 sol 1398 has exactly 4 duplicate -- GROUND: lines (D3-D6)');
    for (const ln of dupLines) {
      const cleaned = collapseDuplicateGroundMarkers(ln);
      assert.equal((cleaned.match(/--\s*GROUND\s*:/gi) || []).length, 1);
      assert.equal(undOk(cleaned).ok, true);
    }
  }
});

// ============================================================================
// 5. WM-A5: BUG-TS9-SI-FP Residual (1 Corinthians 11:8: colon + live Run 11 replay + trap)
// ============================================================================

test('WM-A5 (BUG-TS9-SI-FP residual): 1 Corinthians 11:8 colon mismatch produces 0 S-I FPs (including live Run 11 replay), while true wrong-side prose still fires S-I', () => {
  const synthRounds: DebateCheckpoint['rounds'] = {
    CR1: '',
    DR1: '',
    CR2: '',
    DR2: '',
    CR3: '1 Corinthians 11:8 "For the man is not of the woman; but the woman of the man" -- Defender prose claim about covenant order.',
    DR3: '[L1] 1 Corinthians 11:8: "For the man is not of the woman; but the woman of the man." [L1] Unique challenger prose claiming zero human paternity.',
    CR4: '',
    DR4: '',
  };
  const synOk =
    'The challenger\'s earlier R3 answer at [DR3] P42 quotes that verse -- "1 Corinthians 11:8 \'For the man is not of the woman; but the woman of the man\'" -- with an [L4] line.';
  const resOk = auditSynthesisChecksSK(synOk, synthRounds, 'defender');
  const siOk = resOk.checks.filter(c => c.includes('(S-I)'));
  assert.equal(siOk.length, 0, `expected 0 S-I FPs on 1 Corinthians 11:8, got: ${siOk.join(' | ')}`);

  // Positive trap: genuine wrong-side prose attribution MUST still fire S-I
  const synBad =
    'In its link round, the defender argued "Unique challenger prose claiming zero human paternity."';
  const resBad = auditSynthesisChecksSK(synBad, synthRounds, 'defender');
  const siBad = resBad.checks.filter(c => c.includes('(S-I)'));
  assert.equal(siBad.length, 1, 'true wrong-side prose attribution must still trigger S-I');

  // Full stored Run 11 checkpoint_rounds.json live replay when present
  const cpPath = path.join(REPO_ROOT, 'inputs', 'run_ts11', 'checkpoint_rounds.json');
  if (fs.existsSync(cpPath)) {
    const run11 = JSON.parse(fs.readFileSync(cpPath, 'utf8')) as {
      rounds: DebateCheckpoint['rounds'];
      synthesis: string;
    };
    const res11 = auditSynthesisChecksSK(run11.synthesis, run11.rounds, 'defender');
    const si11 = res11.checks.filter(c => c.includes('(S-I)'));
    assert.equal(si11.length, 0, `Run 11 stored replay must have 0 S-I flags, got: ${si11.join(' | ')}`);
  }
});

// ============================================================================
// 6. WM-A6: Queued Phase-Level Enforcer Role Reminders (Operator Option 1, 15:51 CST)
// ============================================================================

test('WM-A6 (Operator Option 1, 15:51 CST): Judge Enforcer user-turn role reminder preserves 100% byte-identical system prefix; mantra on Close & Follow-Up Enforcer; 0 leaks elsewhere', () => {
  assert.equal(INTAKE_MANTRA, JUDGE_ENFORCER_OPERATOR_MANTRA, 'single verbatim mantra constant');
  const rounds = makeBaseCheckpoint().rounds;

  // Judge Enforcer system prefix byte-identical to Reread system prefix (zero cache disruption)
  const jeMsgs = buildJudgeEnforcerMessages(rounds, 'ITEM B1 (E-COL):\nsample', 'P1: D1 vs C1');
  const rrMsgs = buildRereadMessages(rounds, 'ITEM S1 (E-COL):\nsample');
  assert.equal(jeMsgs[0].content, rrMsgs[0].content, '65k+ Judge Enforcer & Reread system prefix must stay 100% byte-identical');
  assert.equal(jeMsgs[0].content, buildEnforcerSystemPrefix(rounds));
  assert.ok(jeMsgs[1].content.startsWith(JUDGE_ENFORCER_USER_ROLE_REMINDER + '\n\n'), 'Judge Enforcer user turn must start with role + four-layer reminder');
  assert.ok(jeMsgs[1].content.includes('POINTS AT ISSUE:\nP1: D1 vs C1'));
  assert.ok(!/[\u2014\u2013]/.test(JUDGE_ENFORCER_USER_ROLE_REMINDER), 'zero em/en dashes');

  // Close Enforcer (both 2msg & 4msg) and Follow-Up Enforcer carry verbatim mantra at char 0
  assert.ok(CLOSE_ENFORCER_SYS.startsWith(JUDGE_ENFORCER_OPERATOR_MANTRA + '\n\n'));
  assert.ok(ENFORCER_FOLLOWUP_SYS.startsWith(JUDGE_ENFORCER_OPERATOR_MANTRA + '\n\n'));
  const ce2 = buildCloseEnforcerMessages({ side: 'DEFENDER', rounds, candidates: [], layout: '2msg' });
  const ce4 = buildCloseEnforcerMessages({ side: 'DEFENDER', rounds, candidates: [], layout: '4msg' });
  const fu = buildEnforcerFollowupMessages('ITEM K1.1:\nsample');
  assert.ok(ce2[0].content.startsWith(JUDGE_ENFORCER_OPERATOR_MANTRA + '\n\n'));
  assert.ok(ce4[0].content.startsWith(JUDGE_ENFORCER_OPERATOR_MANTRA + '\n\n'));
  assert.ok(fu[0].content.startsWith(JUDGE_ENFORCER_OPERATOR_MANTRA + '\n\n'));

  // ZERO leakage into Panel Judge, Plain Challenger, Send-Back, Gate, or fref
  const built = buildInitSystemPrompts({
    topic: 'Did Christ have a biological father?',
    defenderProfile: 'oracle',
    challengerProfile: 'plain',
  });
  const panelMsgs = buildNeutralPanelJudgeMessages({ topic: 'Sample', rounds });
  const sbPrompt = buildSendBackUserPrompt([{ sid: 'S1', rule: 'E-COL', reason: 'test' }]);
  const gatePrompt = buildGateUserPrompt([{ gid: 'G1', kind: 'K-G', src: 'E-GATE', why: 'test' }], false);
  // Wave AM Stage 2 (`#30` Operator 16:49 CST ruling): Judge system (`PANEL_METHOD_TOP` / `panelMsgs`)
  // intentionally carries the verbatim operator mantra, while locked debater/SB/Gate/base prompts never leak it.
  assert.ok(PANEL_METHOD_TOP.includes('##my mind is my own.'), 'PANEL_METHOD_TOP must carry operator mantra (#30)');
  assert.ok(!PANEL_METHOD_TOP.includes('ENFORCER ROLE REMINDER'), 'PANEL_METHOD_TOP must NOT leak enforcer role reminder');
  assert.ok(!panelMsgs.map(m => m.content).join('\n').includes('ENFORCER ROLE REMINDER'), 'panelMsgs must NOT leak enforcer role reminder');
  for (const [label, txt] of [
    ['PANEL_JUDGE_SYS_BASE', PANEL_JUDGE_SYS_BASE],
    ['csys', built.csys],
    ['fref', built.fref],
    ['sbPrompt', sbPrompt],
    ['gatePrompt', gatePrompt],
  ]) {
    assert.ok(!txt.includes('##my mind is my own.'), `${label} must NOT leak operator mantra`);
    assert.ok(!txt.includes('ENFORCER ROLE REMINDER'), `${label} must NOT leak enforcer role reminder`);
  }
});

// ============================================================================
// 7. WM-A7: #2494 Grok 15s Settle Delay + #2495 (WALL-15067 P1, P2, P4, B7)
// ============================================================================

test('WM-A7 (#2494 + #2495 P1, P2, P4, B7): Grok 15s delay, Oracle P1/P2 (isolated to Oracle only), P4 finish_reason telemetry, and B7 synthesis [CR*]/[DR*] clarity', async () => {
  // Grok 4.7 settle delay bumped 3_000 -> 15_000 per #2494 forensics
  assert.equal(DEFAULT_GROK_CLOSE_CHAL_SETTLE_DELAY_MS, 15_000);

  // P1 + Wave R v2 (`WALL-15214` Fix 2): Oracle prompt leads with single pressed verse at [L1] and joined Matthew 1:24-25 + order rows at [L3] FIRST before [L4]
  const p1Phrase =
    'lead the quoted answer with the single pressed verse at [L1] and place the joined sentence Matthew 1:24-25';
  assert.ok(REV49_ORACLE_HARDENING_DIRECTIVE.includes(p1Phrase));
  assert.ok(REV50_GUARDHOLD.includes(p1Phrase));
  const initPrompts = buildInitSystemPrompts({
    topic: 'Did Christ have a biological father?',
    defenderProfile: 'oracle',
    challengerProfile: 'plain',
    guardsText: '\n\nACTIVE DRIFT GUARDS:\n[GUARD #8] test',
  });
  assert.ok(initPrompts.dsys.includes(p1Phrase));
  assert.ok(!initPrompts.csys.includes(p1Phrase), 'P1 must NEVER leak into plain Challenger csys (Rulings 382/383)');

  // P2: Oracle Close (D4) checks Challenger [DR3] added steps first (stripped when !isOracle)
  const d4Oracle = buildRoundUserPrompt({
    roundKey: 'D4',
    topic: 'Did Christ have a biological father?',
    dpos: 'YES',
    cpos: 'NO',
    isOracle: true,
    rounds: makeBaseCheckpoint().rounds,
  });
  const d4Plain = buildRoundUserPrompt({
    roundKey: 'D4',
    topic: 'Did Christ have a biological father?',
    dpos: 'YES',
    cpos: 'NO',
    isOracle: false,
    rounds: makeBaseCheckpoint().rounds,
  });
  assert.ok(d4Oracle.includes('CHALLENGER LINK-ROUND STEP CHECK (no new witnesses pressed)'));
  assert.ok(!d4Plain.includes('CHALLENGER LINK-ROUND STEP CHECK'), 'P2 must remain strictly Oracle-only (Rulings 382/383)');

  // B7: Synthesis prompt clarifies [CR1]-[CR4] = Defender ([CR3]) vs [DR1]-[DR4] = Challenger ([DR3])
  const synPrompt = buildSynthesisUserPrompt({
    topic: 'Did Christ have a biological father?',
    posline: 'DEFENDER: YES | CHALLENGER: NO',
    rounds: makeBaseCheckpoint().rounds,
  });
  assert.ok(synPrompt.includes('ROUND LABELS (strict -- never swap [CR*] and [DR*])'));
  assert.ok(synPrompt.includes('[CR3] [DEFENDER R3 -- LINK ROUND'));
  assert.ok(synPrompt.includes('[DR3] [CHALLENGER R3 -- LINK ROUND'));
  assert.ok(!/[\u2014\u2013]/.test(synPrompt), 'synthesis prompt must have zero em/en dashes');

  // P4: finish_reason telemetry persisted in call_costs AND logged on short send-back replies
  const cc1 = toCallCostEntry('PANEL_SENDBACK', 'qwen4max', 'qwen-4-max', {
    prompt_tokens: 90000,
    completion_tokens: 17543,
    finish_reason: 'length',
    response_id: 'resp-sb-1',
  });
  assert.equal(cc1.finish_reason, 'length');
  const tokPayload = buildDebateRowTokensPayload('ODV1-wavem-p4', [cc1]);
  assert.ok(Array.isArray(tokPayload.p_calls) && tokPayload.p_calls.length === 1);
  assert.equal(tokPayload.p_calls![0].finish_reason, 'length');

  // Behavioral short send-back E-SB-FIN log check (1/2 items answered with finish_reason=length)
  const cpSb = makeBaseCheckpoint();
  const judgeOutcome: JudgeSeatOutcome = {
    seat: 'qwen4max',
    fam: 'qwen',
    api_model: 'qwen-4-max',
    role: 'panel',
    raw_text: QWEN_1397_SELF_CONTAINED,
    framework_verdict: 'HELD',
    defense_standing: 'SELF-SUPPORTED',
    challenge_standing: 'SELF-SUPPORTED',
    conceded_links: 0,
    challenger_conceded_links: 0,
    drv_items: [],
    drv_uncured: 0,
    cure_skipped_trial_only: false,
    cure_llm_called: false,
    fum_called: false,
    removed: false,
    sb_items: [
      { sid: 'S1', rule: 'E-COL', line: 'D2 vs C1 (Matthew 1:18): UNDERDETERMINED', why: 'check S1', four_layer_ok: true },
      { sid: 'S2', rule: 'E-COL', line: 'D3 vs C1 (Matthew 1:24): UNDERDETERMINED', why: 'check S2', four_layer_ok: true },
    ],
    conversation_messages: [{ role: 'user', content: 'judge prompt' }],
  };
  const { transports: sbTransports } = createMockTransports();
  sbTransports.llm.call = async req => {
    if (req.stage.includes('SENDBACK')) {
      return {
        text: 'SENDBACK: S1 || KEEP || Matthew 1:18 leaves timing open.',
        prompt_tokens: 90000,
        completion_tokens: 17543,
        finish_reason: 'length',
        response_id: 'sb-trunc-1',
      };
    }
    return {
      text: 'GATE: G1 || KEEP || kept.',
      prompt_tokens: 91000,
      completion_tokens: 200,
      finish_reason: 'stop',
      response_id: 'gate-1',
    };
  };
  const afterSbOnly = await stageSendbackRereadGate(
    { ...cpSb, stage_cursor: 'SENDBACK_REREAD_GATE', panel_judgments: [judgeOutcome] },
    sbTransports,
  );
  assert.equal(afterSbOnly.stage_cursor, 'REREAD_AND_GATE');
  const finCost = afterSbOnly.call_costs.find(c => c.stage === 'PANEL_SENDBACK');
  assert.equal(finCost?.finish_reason, 'length', 'PANEL_SENDBACK call_cost must record finish_reason=length');
  const afterRereadGate = await stageRereadAndGate(afterSbOnly, sbTransports);
  const sbFinLog = afterRereadGate.enforcer_log.find(r => r.rule === 'E-SB-FIN');
  assert.ok(sbFinLog, 'short send-back reply (1/2 answered) must emit E-SB-FIN RECORD-ONLY telemetry row');
  assert.equal(sbFinLog!.cure_status, 'RECORD-ONLY');
  assert.ok(sbFinLog!.cure_reason.includes('1/2'));
  assert.ok(sbFinLog!.cure_reason.includes('finish_reason=length'));
  assert.ok(sbFinLog!.cure_reason.includes('output_tokens=17543'));
});
