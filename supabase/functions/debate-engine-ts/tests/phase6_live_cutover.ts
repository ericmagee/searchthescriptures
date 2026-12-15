/**
 * Phase 6 -- Standalone Live TypeScript Cutover (v0.9.9) E2E Verification Suite.
 *
 * Covers:
 * - P6-0: SERVICE_VERSION === '0.10.0' & SUPPORTED_HANDLERS === 20
 * - P6-1: Verbatim Rev 50 Neutral Panel Prompts (17 Commitments, __agrTail, Rulings 382/383 0-DG isolation)
 * - P6-2: OBJ-11 + pkgREC 4-Message Judge Enforcer & Reread prefix-cache byte-identity
 * - P6-3: runPanelPayloadsForSeat deterministic B7 (REV50-2) + unquoted footing (REV50-4)
 * - P6-4: runCureEvaluate Trim A, FUM trigger, BB-7417, and REV50-5a/5b/5c sync
 * - P6-5: runRereadAndGate REV50-1c/1d/1e dedup + pkgBNS + GATE KEEP closure + alt_needed
 * - P6-6: runAlternateMerge conceded_split + >=2000-char enforcer_log dedup + alternates/drv_removed
 * - P6-7: Full E2E Orchestrator run (empty-reply retry, live cure + FUM, send-back + gate, Alt1->Alt2, checkpoint resume)
 * - P6-8: Rev 48.1 minimax4 vs spark + Verbatim Challenger csys (8,866c, Rulings 382/383 0-DG) + granular ROUND_D1..C4
 * - P6-9: All 9 Live Providers + Gemini dynamic URL + 4-hop CONTINUATION + call_costs extraction/dedup + 04.0 strip
 * - P6-10: Exact 14-section Markdown + Drive filename + 8 live Postgres RPC payloads + full 8-round Failure Salvage
 * - P6-11: Authenticated HTTP Router /v1/debate/start, /v1/debate/step, /v1/debate/status/:run_token + fail-closed 401
 * - P6-12: #1656 B-1 PostureExchange unwrap (lazy_accept=false 4-msg __agrTail + lazy_accept=true on-demand accept)
 * - P6-13: #1656 B-2 & B-3 PANEL_JUDGING full res.call_cost retention (cr/w5/f/b/response_id) + max_tokens + conv_id
 * - P6-14: #1656 B-4 JUDGE_ENFORCER -> SENDBACK -> REREAD -> pkgRCD APPLIED sync + per-item cure & retraction patching
 * - P6-15: #1656 A-1..A-5 Live HTTP RPC URLs/bodies + Failure Salvage undefined-engine guard
 * - P6-16: #1659 B-5 Enforcer / Follow-up / Reread prompt reply-format spec + K1.1 RX_ENF parsing
 * - P6-17: #1680 Roster v18 explicit panelSet priority (sol + chatgpt seated together) + alternate family-diversity backfill
 * - P6-18: #1689/#1690 BUG 2 exact Rev 50 POSTURE Accept Check (Commitment 2 "I will not", scoped HEDGE, lines[1..17] -> Cure)
 * - P6-19: #1689/#1690 BUG 1B DEFAULT_REV45_FLAGS.lazy_accept=true Roster v18 E2E + lazy refusal Reserve & Alternate fallback
 * - P6-20: #1689/#1690 BUG 1B Deno Edge bounded timeoutMs=330000 + EDGE_PROVIDER_TIMEOUT_MS + no-retry on long-timeout abort
 * - P6-21: #1689/#1690 BUG 1A NDJSON streaming keepalive on /v1/debate/start & /step (started, heartbeat, result, error)
 * - P6-22: #1696 Vercel /api/debate/* routes, x-odv1-key dual auth, trimmed token, process.env fallback, status ?run_token=
 * - P6-23: #1696/#1698 Autonomous async:true waitUntil self-chaining E2E, x-odv1-key forwarding, 503 retry, expected_stage idempotency
 * - P6-24: #1696/#1697 Omitted defender.fam/challenger.fam + mixed-case engine/profile resolution from model_catalog
 * - P6-25: #1696 Vercel VERCEL_DEFAULT_PROVIDER_TIMEOUT_MS=720000 + VERCEL_PROVIDER_TIMEOUT_MS override
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { PROVIDER_TIMEOUT_MS, SERVICE_VERSION, SUPPORTED_HANDLERS } from '../core/contracts.ts';
import { parseEs2Replies } from '../core/enforcer_parse.ts';
import type { BnsFactSpec } from '../core/gate.ts';
import {
  runAlternateMerge,
  runCureEvaluate,
  runPanelPayloadsForSeat,
  runRereadAndGate,
  runSendBackBuild,
} from '../core/panel_pipeline.ts';
import { handleRequest } from '../index.ts';
import { createInitialCheckpoint, runDebateToCompletion, stepDebate } from '../orchestrator/runner.ts';
import { DEFAULT_REV45_FLAGS, isPostureAccepted, stageResolveSeats } from '../orchestrator/stages_intake.ts';
import { buildDriveFileName, formatDebateMarkdown, runFailureSalvage } from '../orchestrator/stages_persist.ts';
import {
  buildDebateRowTokensPayload,
  createLiveDbTransport,
  createLiveLlmTransport,
  createMockTransports,
  DEFAULT_PROVIDER_URLS,
  EDGE_DEFAULT_PROVIDER_TIMEOUT_MS,
  extractCallCostEntry,
  resolveDefaultProviderTimeoutMs,
  VERCEL_DEFAULT_PROVIDER_TIMEOUT_MS,
} from '../orchestrator/transports.ts';
import type { CheckpointStore, DebateCheckpoint, EnforcerLogEntry, JudgeSeatOutcome, ModelSeatConfig } from '../orchestrator/types.ts';
import {
  buildInitSystemPrompts,
  checkPostureReply,
  EXPECTED_PLAIN_CSYS_LENGTH,
  EXPECTED_PLAIN_CSYS_SHA256_16,
  POSTURE_LINE,
} from '../prompts/intake_prompts.ts';
import {
  buildAgreementReminderTail,
  buildEnforcerFollowupMessages,
  buildJudgeEnforcerMessages,
  buildNeutralPanelJudgeMessages,
  buildPanelCureUserPrompt,
  buildRereadMessages,
  PANEL_JUDGE_SYS_BASE,
  PANEL_METHOD_TOP,
  POSTURE_HEADS,
  POSTURE_PART2,
} from '../prompts/panel_prompts.ts';

let passed = 0;
let failed = 0;

function check(name: string, cond: boolean, detail = ''): void {
  if (cond) {
    passed++;
    console.log(`  [PASS] ${name}${detail ? ` -- ${detail}` : ''}`);
  } else {
    failed++;
    console.error(`  [FAIL] ${name}${detail ? ` -- ${detail}` : ''}`);
  }
}

async function main(): Promise<void> {
  console.log(`=== Phase 6: Standalone Live TS Cutover (v${SERVICE_VERSION}) ===`);

  // P6-0: Version & handler count
  check('P6-0a SERVICE_VERSION is >= 0.14.0', /^0\.(?:1[4-9]|[2-9]\d+)\.\d+$/.test(SERVICE_VERSION), SERVICE_VERSION);
  check('P6-0b SUPPORTED_HANDLERS count stays 20', SUPPORTED_HANDLERS.length === 20, `${SUPPORTED_HANDLERS.length}`);

  // P6-1: Verbatim Rev 50 Neutral Panel Prompts & Rulings 382/383 isolation
  const postureExchange = [
    { role: 'user', content: 'POSTURE FOR ACCEPTANCE\n\nCommitments 1..17' },
    { role: 'assistant', content: 'Commitment 1. I will hold both sides to the same test.\nI ACCEPT THIS POSTURE AND WILL BE HELD TO IT.' },
  ];
  const sampleRounds = {
    CR1: '[L1] Romans 1:3 Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh.',
    DR1: '[L1] Matthew 1:18 Now the birth of Jesus Christ was on this wise: When as his mother Mary was espoused to Joseph.',
    CR2: '[L1] Luke 2:48 Behold, thy father and I have sought thee sorrowing.',
    DR2: '[L1] Luke 1:34 Then said Mary unto the angel, How shall this be, seeing I know not a man?',
    CR3: 'LINK 1:\n[L1] 2 Samuel 7:12 I will set up thy seed after thee, which shall proceed out of thy bowels.\n[L3] Acts 2:30 Of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne.',
    DR3: 'LINK 1:\n[L1] Matthew 1:25 And knew her not till she had brought forth her firstborn son: and he called his name JESUS.\n[L3] Luke 1:35 The Holy Ghost shall come upon thee, and the power of the Highest shall overshadow thee.',
    CR4: '[L1] John 6:42 Is not this Jesus, the son of Joseph, whose father and mother we know?',
    DR4: '[L1] Matthew 1:23 Behold, a virgin shall be with child, and shall bring forth a son.',
  };
  const judgeMsgs = buildNeutralPanelJudgeMessages({
    topic: 'Did Jesus have a biological human father?',
    rounds: sampleRounds,
    postureExchange,
  });
  const judgeAllText = judgeMsgs.map(m => m.content).join('\n');
  const dgLeak = judgeAllText.match(/\bDG-\d+\b|kb_sights|kb_conclusions|open_tensions|guard_served_sets/gi) || [];
  check(
    'P6-1a Wave AG v0.43.0 PANEL_METHOD_TOP, PANEL_JUDGE_SYS_BASE, POSTURE_PART2, and 17 Commitments loaded',
    PANEL_METHOD_TOP.length >= 2658 &&
      PANEL_METHOD_TOP.includes('suspend all outside training knowledge') &&
      PANEL_JUDGE_SYS_BASE.length > 45000 &&
      POSTURE_PART2.length >= 19807 &&
      POSTURE_HEADS.length === 17,
    `MTOP=${PANEL_METHOD_TOP.length} SYS=${PANEL_JUDGE_SYS_BASE.length} PART2=${POSTURE_PART2.length} HEADS=${POSTURE_HEADS.length}`,
  );
  check(
    'P6-1b Neutral Panel Judge messages include posture exchange + __agrTail with ZERO Rulings 382/383 DG/corpus leakage',
    dgLeak.length === 0 &&
      judgeMsgs.length === 4 &&
      /DEBATE TRANSCRIPT/.test(judgeMsgs[3].content) &&
      /THE AGREEMENT YOU ACCEPTED/.test(judgeMsgs[3].content) &&
      buildAgreementReminderTail(judgeMsgs).includes('I ACCEPT THIS POSTURE'),
    `leaks=${dgLeak.length} msgs=${judgeMsgs.length}`,
  );

  // P6-2: NEW-TS2-5 2-Message [system, user] Judge Enforcer & Reread prefix-cache byte-identity
  const jeBatch1 = buildJudgeEnforcerMessages(sampleRounds, 'ITEM E1 (E-ANS): check 1', 'P1: seed of David');
  const jeBatch2 = buildJudgeEnforcerMessages(sampleRounds, 'ITEM E2 (E-COL): check 2', 'P2: espousal');
  const rrBatch = buildRereadMessages(sampleRounds, 'ITEM E1: second reading');
  check(
    'P6-2 NEW-TS2-5 2-message [system, user] Judge Enforcer & Reread share byte-identical messages[0] system cache prefix',
    jeBatch1.length === 2 &&
      jeBatch2.length === 2 &&
      rrBatch.length === 2 &&
      jeBatch1[0].role === 'system' &&
      jeBatch1[1].role === 'user' &&
      rrBatch[0].role === 'system' &&
      rrBatch[1].role === 'user' &&
      jeBatch1[0].content === jeBatch2[0].content &&
      jeBatch1[0].content === rrBatch[0].content &&
      jeBatch1[1].content !== jeBatch2[1].content,
  );

  // P6-3: runPanelPayloadsForSeat deterministic B7 (REV50-2) + unquoted footing (REV50-4)
  const baseSeat: JudgeSeatOutcome = {
    seat: 'sol',
    pool_seat: 'sol',
    fam: 'openai',
    api_model: 'gpt-6.1-sol',
    role: 'panel',
    raw_text:
      'CONCEDED LINKS: 1 -- Premise 3: UNEXHIBITED (Matthew 1:25)\nANSWER CHECK: Matthew 1:25 -- [CR3] -- MEANS: "knew her not till" -- ANSWER: "abstinence" -- MEETS -- answers the verse',
    framework_verdict: 'BROKEN',
    defense_standing: 'PROP-DEPENDENT',
    challenge_standing: 'SELF-SUPPORTED',
    conceded_links: 1,
    challenger_conceded_links: 0,
    drv_items: [],
    drv_uncured: 0,
    cure_skipped_trial_only: false,
    cure_llm_called: false,
    fum_called: false,
    removed: false,
  };
  const auditedBad = runPanelPayloadsForSeat(baseSeat, sampleRounds);
  const auditedClean = runPanelPayloadsForSeat(
    {
      ...baseSeat,
      raw_text:
        'CONCEDED LINKS: 1 -- Premise 3: UNEXHIBITED (Matthew 1:25)\nANSWER CHECK: Matthew 1:25 -- [CR3] -- MEANS: "knew her not till" -- ANSWER: "abstinence" -- MISSES -- fails to answer "knew her not" -- MEETS: [CR3] "quoted snippet"',
    },
    sampleRounds,
  );
  check(
    'P6-3 runPanelPayloadsForSeat detects genuine B7 self-contradiction (audit_marks only, P0-S3-3 not pushed to Cure drv_items) and ignores -- MEETS: label (REV50-2) + credits CR3/DR3 unquoted footing (REV50-4)',
    auditedBad.b7_hits === 1 &&
      auditedBad.initial_uncured === 0 &&
      auditedBad.outcome.drv_items.every(it => it.rule !== 'E-B7') &&
      auditedBad.audit_marks.some(m => /E-B7/.test(m)) &&
      auditedClean.b7_hits === 0 &&
      auditedClean.audit_marks.some(m => /FOOTING CR3=L1\+L3 DR3=L1\+L3/.test(m)),
    `badB7=${auditedBad.b7_hits} initUncured=${auditedBad.initial_uncured} cleanB7=${auditedClean.b7_hits}`,
  );

  // P6-4: runCureEvaluate Trim A, FUM trigger, BB-7417, and REV50-5a/5b/5c sync
  const curePromptText = buildPanelCureUserPrompt([{ rule: 'K-G1', link: 'D3 vs C3', why: 'missing layer', four_layer_ok: true }]);
  const cureSeat: JudgeSeatOutcome = {
    ...baseSeat,
    framework_verdict: 'HELD',
    engine_result_word: 'DEFENDER WINS',
    raw_text:
      'BROKEN -- stale opening summary\nD3 vs C3 (Matthew 1:25): DEFENDER LINK BROKEN -- old -- POINT: P3\nWHICH HOLDS: CHALLENGER -- DECIDES [L4]: "old"\nRESULT: DEFENDER WINS',
    drv_items: [{ rule: 'K-G1', live: true, status: 'UNCURED', link: 'D3 vs C3' }],
  };
  const cureUncured = runCureEvaluate(cureSeat, 'UNCURED -- still stands', { cure_trial_resend: false });
  // Wave AN v4 (`WALL-15725 T2`): `K-G1` retraction requires naming the round and quoted words/verse (`core/cure.ts:4014`).
  const cureFixed = runCureEvaluate(
    cureSeat,
    'K-G1 (D3 vs C3): RETRACTED -- [DR3] "Joseph her husband" (Matthew 1:19)',
    { cure_trial_resend: false },
  );
  check(
    'P6-4 runCureEvaluate triggers FUM + BB-7417 on uncured K-G1, and syncs WHICH HOLDS + opening prose + POINT on CURED',
    curePromptText.includes('Commitment 5') &&
      cureUncured.fum_needed === true &&
      cureUncured.blocking_corrected_count === true &&
      cureFixed.outcome.drv_uncured === 0 &&
      /WHICH HOLDS: DEFENDER/.test(cureFixed.outcome.raw_text) &&
      /VERDICT SUMMARY: HELD/.test(cureFixed.outcome.raw_text) &&
      cureFixed.sync_notes.some(n => /POINT token/.test(n)),
  );

  // P6-5: runRereadAndGate REV50-1c/1d/1e dedup + pkgBNS + GATE KEEP closure + alt_needed
  const bnsFacts: BnsFactSpec[] = [
    { side: 'CHALLENGER', n: 3, fact: "Mary's present-state words cover the begetting", names: ['Mary'] },
  ];
  const sbBuiltOff = runSendBackBuild([{ sid: 'S1', rule: 'E-ASSUME', why: 'advisory' }], { assume_enforce: false });
  const citingLine =
    "D3 vs C3 (Matthew 1:25): DEFENDER LINK BROKEN -- MEETS: [CR3] \"quote\" -- GROUND: Mary's present-state words cover the begetting -- POINT: P3";
  const gateRun = runRereadAndGate(
    {
      ...baseSeat,
      raw_text: `${citingLine}\nRESULT: CHALLENGER WINS`,
      drv_items: [],
      drv_uncured: 0,
    },
    [
      { sid: 'S2', rule: 'E-COL', line: citingLine },
      { sid: 'S16', rule: 'E-COL', line: citingLine },
    ],
    `SENDBACK: S2 || CHANGE TO: ${citingLine} || keeping\nSENDBACK: S16 || CHANGE TO: ${citingLine} || keeping`,
    'GATE: G1 || KEEP || keeping unstated fact',
    bnsFacts,
    'ODV1-TEST-P6',
  );
  check(
    'P6-5 runRereadAndGate enforces Trim D-d2, deduplicates NOT APPLIED (REV50-1d), blocks pkgBNS GATE KEEP (REV50-1c/1e), and sets alt_needed=true',
    sbBuiltOff.items.length === 0 &&
      gateRun.not_applied_count === 2 &&
      gateRun.gate_items.length === 1 &&
      gateRun.gate_uncured_count === 1 &&
      gateRun.alt_needed === true &&
      gateRun.outcome.removed === true,
    `notApp=${gateRun.not_applied_count} dedupGate=${gateRun.gate_items.length} uncured=${gateRun.gate_uncured_count}`,
  );

  // P6-6: runAlternateMerge conceded_split + >=2000-char enforcer_log dedup
  const bigPrompt = 'X'.repeat(2100);
  const logs: EnforcerLogEntry[] = [
    { run_token: 'ODV1-P6', seat: 'sol', rule: 'E-ANS', item: 'A1', cure_status: 'AGREE', cure_reason: 'ok', prompt_sent: bigPrompt, full_reply: bigPrompt },
    { run_token: 'ODV1-P6', seat: 'grok', rule: 'E-ANS', item: 'A2', cure_status: 'AGREE', cure_reason: 'ok', prompt_sent: bigPrompt, full_reply: bigPrompt },
  ];
  const merged = runAlternateMerge(
    [
      { ...baseSeat, seat: 'sol', removed: true },
      { ...baseSeat, seat: 'grok', removed: false },
      { ...baseSeat, seat: 'chatgpt', removed: false },
    ],
    [{ ...baseSeat, seat: 'ergo', api_model: 'amazon/ergo-1.0', role: 'alternate', removed: false }],
    [],
    logs,
  );
  check(
    'P6-6 runAlternateMerge seats alternate, builds alternates/drv_removed payloads, attaches conceded_split, and deduplicates >=2000-char log fields',
    merged.seated.length === 3 &&
      merged.panel_effective.join(',') === 'grok,chatgpt,ergo' &&
      merged.alternates_payload.length === 1 &&
      merged.alternates_payload[0].removed_seat === 'sol' &&
      merged.alternates_payload[0].alternate_seat === 'ergo' &&
      merged.drv_removed_payload.length === 1 &&
      merged.seated.every(j => j.conceded_split != null) &&
      /^\[SAME prompt_sent AS row 1/.test(String(merged.deduped_enforcer_log[1].prompt_sent || '')) &&
      /^\[SAME full_reply AS row 1/.test(String(merged.deduped_enforcer_log[1].full_reply || '')),
  );

  // P6-7: Full E2E Orchestrator run (empty-reply retry + FUM + Alt1->Alt2 + JSON checkpoint resume)
  let j2Calls = 0;
  let j1CureCalls = 0;
  const { transports } = createMockTransports({
    onLlmCall(req) {
      if (req.stage === 'ACCEPT_POSTURE') return { text: 'I ACCEPT THIS POSTURE AND WILL BE HELD TO IT.' };
      if (req.stage === 'PANEL_JUDGING' && req.seat === 'judge_2') {
        j2Calls++;
        if (j2Calls === 1) return { text: '' }; // triggers empty-reply single retry!
      }
      if (req.stage === 'PANEL_JUDGING_EMPTY_RETRY' && req.seat === 'judge_2') {
        j2Calls++;
        return {
          text: JSON.stringify({
            verdict_tag: 'HELD',
            defense_standing: 'SELF-SUPPORTED',
            challenge_standing: 'PROP-DEPENDENT',
            conceded_links: 0,
            challenger_conceded_links: 1,
            drv_items: [],
          }),
        };
      }
      if (req.stage === 'PANEL_JUDGING' && req.seat === 'judge_1') {
        return {
          text: JSON.stringify({
            verdict_tag: 'BROKEN',
            defense_standing: 'COLLAPSED',
            challenge_standing: 'SELF-SUPPORTED',
            conceded_links: 2,
            challenger_conceded_links: 0,
            drv_items: [{ rule: 'K-G1', live: true, four_layer_ok: true }],
          }),
        };
      }
      if (req.stage === 'PANEL_CURING' && req.seat === 'judge_1') {
        j1CureCalls++;
        return { text: 'UNCURED -- refuses to cure' };
      }
      if (req.stage === 'PANEL_CURING_FUM' && req.seat === 'judge_1') {
        j1CureCalls++;
        return { text: 'UNCURED -- still uncured after FUM' };
      }
      if (req.stage === 'ALTERNATE_PASS_1') {
        return {
          text: JSON.stringify({
            verdict_tag: 'HELD',
            defense_standing: 'SELF-SUPPORTED',
            challenge_standing: 'PROP-DEPENDENT',
            conceded_links: 0,
            challenger_conceded_links: 1,
            drv_items: [],
          }),
        };
      }
      return {
        text: JSON.stringify({
          verdict_tag: 'HELD',
          defense_standing: 'SELF-SUPPORTED',
          challenge_standing: 'PROP-DEPENDENT',
          conceded_links: 0,
          challenger_conceded_links: 1,
          drv_items: [],
        }),
      };
    },
  });
  let cp: DebateCheckpoint = createInitialCheckpoint({
    topic: 'Did Jesus have a biological human father?',
    defender: { engine: 'opus', profile: 'oracle' },
    challenger: { engine: 'sonnet', profile: 'plain' },
  });
  // Step through granular stages to PANEL_JUDGING, serialize/deserialize JSON, then finish
  while (!cp.done && cp.stage_cursor !== 'PANEL_JUDGING') {
    cp = await stepDebate(cp, transports);
  }
  const restored = JSON.parse(JSON.stringify(cp)) as DebateCheckpoint;
  const fin = await runDebateToCompletion(restored, transports);
  check(
    'P6-7 Full E2E Orchestrator run completes DONE with empty-reply retry (2 calls), live Cure+FUM (2 calls), Alt1 seated (3/3), and JSON checkpoint resume',
    fin.done === true &&
      fin.stage_cursor === 'DONE' &&
      j2Calls === 2 &&
      j1CureCalls === 2 &&
      fin.panel_judgments.find(j => j.seat === 'judge_1')?.fum_called === true &&
      fin.panel_judgments.find(j => j.seat === 'judge_1')?.removed === true &&
      fin.alt1_judgments.length === 1 &&
      fin.alt1_judgments[0].removed === false &&
      fin.score_result?.seated_count === 3 &&
      fin.score_result?.panel_verdict === 'HELD',
    `stage=${fin.stage_cursor} j2Calls=${j2Calls} j1CureCalls=${j1CureCalls} seated=${fin.score_result?.seated_count} verdict=${fin.score_result?.panel_verdict}`,
  );

  // P6-8: Rev 48.1 minimax4 vs spark + Verbatim Challenger csys (8,866c) + granular ROUND_D1..C4 stages
  const initPrompts = buildInitSystemPrompts({
    topic: 'Did Jesus have a biological human father?',
    defenderProfile: 'oracle',
    challengerProfile: 'plain',
    guardsText: '',
    conclusionsText: '',
    tensionsText: '',
  });
  const csysSha = crypto.createHash('sha256').update(initPrompts.csys, 'utf8').digest('hex').slice(0, 16);
  const csysDoctrinalLeak = initPrompts.csys.match(/\bDG-(?!61\b)\d+\b|kb_sights|kb_conclusions|open_tensions/gi) || [];
  const { transports: mmTransports } = createMockTransports();
  const mmFin = await runDebateToCompletion(
    createInitialCheckpoint({
      topic: 'Did Jesus have a biological human father?',
      defender: { engine: 'minimax4', profile: 'oracle' },
      challenger: { engine: 'spark', profile: 'plain' },
    }),
    mmTransports,
  );
  check(
    'P6-8 Rev 48.1 minimax4 vs spark completes DONE through granular ROUND_D1..ROUND_C4 with byte-identical Challenger csys (0 doctrinal DG/corpus leaks)',
    initPrompts.csys.length === EXPECTED_PLAIN_CSYS_LENGTH &&
      csysSha === EXPECTED_PLAIN_CSYS_SHA256_16 &&
      csysDoctrinalLeak.length === 0 &&
      mmFin.done === true &&
      mmFin.stage_cursor === 'DONE' &&
      mmFin.completed_stages.includes('ROUND_D1') &&
      mmFin.completed_stages.includes('ROUND_C4'),
    `csysLen=${initPrompts.csys.length} sha=${csysSha} stage=${mmFin.stage_cursor}`,
  );

  // P6-9: All 9 Live Providers + Gemini dynamic URL + 4-hop CONTINUATION + call_costs extraction/dedup + 04.0 strip
  const providerKeys = Object.keys(DEFAULT_PROVIDER_URLS);
  const geminiUrls: string[] = [];
  const sentBodies: Array<Record<string, unknown>> = [];
  let gemCalls = 0;
  const liveLlm = createLiveLlmTransport({
    endpoints: {
      gemini: { url: DEFAULT_PROVIDER_URLS.gemini, apiKey: 'test-gem-key' },
      openai: { url: DEFAULT_PROVIDER_URLS.openai, apiKey: 'test-oa-key' },
    },
    fetchImpl: async (url: string, init?: RequestInit) => {
      const bodyObj = JSON.parse(String(init?.body || '{}')) as Record<string, unknown>;
      sentBodies.push(bodyObj);
      if (url.includes('generativelanguage.googleapis.com')) {
        geminiUrls.push(url);
        gemCalls++;
        const isFirst = gemCalls === 1;
        return new Response(
          JSON.stringify({
            responseId: `gem-resp-${gemCalls}`,
            candidates: [
              {
                content: { parts: [{ text: isFirst ? 'Part 1 of response ' : 'Part 2 completed.' }] },
                finishReason: isFirst ? 'CONTINUATION' : 'STOP',
                ...(isFirst ? { continuationToken: 'tok-hop-2' } : {}),
              },
            ],
            usageMetadata: {
              promptTokenCount: 1000,
              cachedContentTokenCount: 400,
              candidatesTokenCount: 200,
              thoughtsTokenCount: 50,
            },
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        );
      }
      return new Response(
        JSON.stringify({
          id: 'oa-resp-1',
          choices: [{ message: { content: 'OK' }, finish_reason: 'stop' }],
          usage: { prompt_tokens: 500, completion_tokens: 100, prompt_tokens_details: { cached_tokens: 200 } },
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      );
    },
  });
  const gemOut = await liveLlm.call({
    stage: 'ROUND_D1',
    seat: 'argon',
    fam: 'gemini',
    model: 'gemini-4-argon',
    messages: [{ role: 'user', content: 'Hello' }],
    extra_body: { reasoning: { effort: 'high' }, thinking: { budget_tokens: 1024 } },
  });
  const costA = extractCallCostEntry(
    'gemini',
    { stage: 'ROUND_D1', seat: 'argon', model: 'gemini-4-argon' },
    {
      responseId: 'dup-1',
      usageMetadata: { promptTokenCount: 1000, cachedContentTokenCount: 400, candidatesTokenCount: 200, thoughtsTokenCount: 50 },
    },
  );
  const tokPayload = buildDebateRowTokensPayload('ODV1-P6', [costA, { ...costA }]);
  check(
    'P6-9 All 9 provider URLs registered; Gemini dynamic URL + 2-hop CONTINUATION + 04.0 strip + call_costs response_id dedup verified',
    providerKeys.length >= 9 &&
      geminiUrls.length === 2 &&
      geminiUrls.every(u => u.includes('/models/gemini-4-argon:generateContent')) &&
      gemOut.text.includes('Part 1') &&
      gemOut.text.includes('Part 2') &&
      sentBodies.every(b => !('reasoning' in b) && !('thinking' in b)) &&
      costA.i === 600 &&
      costA.cr === 400 &&
      costA.o === 250 &&
      Array.isArray(tokPayload.p_calls) &&
      tokPayload.p_calls.length === 1,
    `providers=${providerKeys.length} gemHops=${gemCalls} dedupCalls=${Array.isArray(tokPayload.p_calls) ? tokPayload.p_calls.length : -1}`,
  );

  // P6-10: Exact 14-section Markdown + Drive filename + 8 live Postgres RPC payloads
  const md = formatDebateMarkdown(mmFin);
  const fnNormal = buildDriveFileName(mmFin, false);
  const fnSalvage = buildDriveFileName(mmFin, true);
  check(
    'P6-10 formatDebateMarkdown renders complete report & buildDriveFileName matches Debate / INCOMPLETE conventions',
    md.includes('## ') &&
      md.includes('Cost of this run') &&
      /^Debate \[.+ v .+\] - .+ - \d{4}-\d{2}-\d{2}\.md$/.test(fnNormal) &&
      fnSalvage.startsWith('INCOMPLETE - Debate ['),
    `mdChars=${md.length} fn=${fnNormal}`,
  );

  // P6-11: Authenticated HTTP Router /v1/debate/start, /v1/debate/step, /v1/debate/status/:run_token + fail-closed 401
  const storeMap = new Map<string, DebateCheckpoint>();
  const memStore: CheckpointStore = {
    async save(runToken: string, checkpoint: DebateCheckpoint) {
      storeMap.set(runToken, JSON.parse(JSON.stringify(checkpoint)) as DebateCheckpoint);
    },
    async load(runToken: string) {
      const hit = storeMap.get(runToken);
      return hit ? (JSON.parse(JSON.stringify(hit)) as DebateCheckpoint) : null;
    },
  };
  const { transports: httpTransportsBase } = createMockTransports();
  const httpTransports = { ...httpTransportsBase, checkpoints: memStore };
  const routerOpts = { authToken: 'secret-p6-token', transports: httpTransports };

  const healthResp = await handleRequest(new Request('http://localhost/health', { method: 'GET' }), routerOpts);
  const healthJson = (await healthResp.json()) as Record<string, unknown>;

  const unauthResp = await handleRequest(
    new Request('http://localhost/v1/debate/start', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ topic: 'T', defender: { engine: 'opus', profile: 'oracle' }, challenger: { engine: 'sonnet', profile: 'plain' } }),
    }),
    routerOpts,
  );

  const startResp = await handleRequest(
    new Request('http://localhost/v1/debate/start', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: 'Bearer secret-p6-token' },
      body: JSON.stringify({
        topic: 'Did Jesus have a biological human father?',
        defender: { engine: 'opus', profile: 'oracle' },
        challenger: { engine: 'sonnet', profile: 'plain' },
        auto_chain: false,
      }),
    }),
    routerOpts,
  );
  const startJson = (await startResp.json()) as Record<string, unknown>;
  const tok = String(startJson.run_token || '');

  const stepResp = await handleRequest(
    new Request('http://localhost/v1/debate/step', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: 'Bearer secret-p6-token' },
      body: JSON.stringify({ run_token: tok, auto_chain: false }),
    }),
    routerOpts,
  );
  const stepJson = (await stepResp.json()) as Record<string, unknown>;

  const statusResp = await handleRequest(
    new Request(`http://localhost/v1/debate/status/${encodeURIComponent(tok)}`, {
      method: 'GET',
      headers: { authorization: 'Bearer secret-p6-token' },
    }),
    routerOpts,
  );
  const statusJson = (await statusResp.json()) as Record<string, unknown>;

  check(
    'P6-11 Authenticated HTTP Router /health, /v1/debate/start, /v1/debate/step, /v1/debate/status/:run_token + fail-closed 401 verified',
    healthResp.status === 200 &&
      healthJson.service_version === SERVICE_VERSION &&
      unauthResp.status === 401 &&
      (startResp.status === 200 || startResp.status === 202) &&
      tok.length > 0 &&
      stepResp.status === 200 &&
      stepJson.stage_cursor !== startJson.stage_cursor &&
      statusResp.status === 200 &&
      statusJson.run_token === tok,
    `health=${healthJson.service_version} unauth=${unauthResp.status} start=${startResp.status} step=${stepResp.status} status=${statusResp.status}`,
  );

  // P6-12: #1656 B-1 PostureExchange unwrap (lazy_accept=false 4-msg __agrTail + lazy_accept=true on-demand accept)
  const b1PanelReqs: Array<{ stage: string; seat: string; msgs: Array<{ role: string; content: string }>; max_tokens?: number; conv_id?: string | null; cache_key?: string | null }> = [];
  const { transports: b1Transports } = createMockTransports({
    onLlmCall(req) {
      if (req.stage === 'PANEL_JUDGING') {
        b1PanelReqs.push({
          stage: req.stage,
          seat: req.seat,
          msgs: req.messages,
          max_tokens: req.max_tokens,
          conv_id: req.conv_id,
          cache_key: req.cache_key,
        });
        return {
          text: JSON.stringify({
            verdict_tag: 'HELD',
            defense_standing: 'SELF-SUPPORTED',
            challenge_standing: 'PROP-DEPENDENT',
            conceded_links: 0,
            challenger_conceded_links: 1,
            drv_items: [],
          }),
          prompt_tokens: 1200,
          completion_tokens: 300,
          cost_usd: 0.04,
          call_cost: {
            stage: 'PANEL_JUDGING',
            seat: req.seat,
            model: req.model,
            prompt_tokens: 1200,
            completion_tokens: 300,
            cost_usd: 0.04,
            f: 'openai',
            i: 300,
            o: 300,
            cr: 900,
            w5: 50,
            w1: 0,
            b: 0.04,
            response_id: `resp-panel-${req.seat}`,
          },
        };
      }
      if (req.stage === 'ACCEPT_POSTURE') {
        return {
          text:
            POSTURE_HEADS.map(h => `${h}\nI hold both sides to this commitment.`).join('\n') +
            '\nI ACCEPT THIS POSTURE AND WILL BE HELD TO IT.',
        };
      }
      return { text: 'OK' };
    },
  });
  const b1Fin = await runDebateToCompletion(
    createInitialCheckpoint({
      topic: 'Did Jesus have a biological human father?',
      defender: { engine: 'opus', profile: 'oracle' },
      challenger: { engine: 'sonnet', profile: 'plain' },
      flags: { lazy_accept: false },
    }),
    b1Transports,
  );
  const firstPanelReq = b1PanelReqs[0];
  check(
    'P6-12 (#1656 B-1) lazy_accept=false unwraps PostureExchange into >=4 messages (system,user,assistant,user) with __agrTail',
    Boolean(firstPanelReq) &&
      firstPanelReq.msgs.length >= 4 &&
      firstPanelReq.msgs[0].role === 'system' &&
      firstPanelReq.msgs[1].role === 'user' &&
      firstPanelReq.msgs[2].role === 'assistant' &&
      firstPanelReq.msgs[firstPanelReq.msgs.length - 1].role === 'user' &&
      /THE AGREEMENT YOU ACCEPTED/.test(firstPanelReq.msgs[firstPanelReq.msgs.length - 1].content),
    `msgCount=${firstPanelReq?.msgs.length} roles=${firstPanelReq?.msgs.map(m => m.role).join(',')}`,
  );

  // P6-13: #1656 B-2 & B-3 PANEL_JUDGING full call_cost retention + max_tokens + conv_id
  const panelCostRow = b1Fin.call_costs.find(c => c.stage === 'PANEL_JUDGING');
  check(
    'P6-13 (#1656 B-2 & B-3) PANEL_JUDGING sends max_tokens + conv_id=cache_key and preserves full res.call_cost (cr, w5, f, b, response_id)',
    Boolean(firstPanelReq) &&
      Number(firstPanelReq.max_tokens) > 0 &&
      Boolean(firstPanelReq.conv_id) &&
      firstPanelReq.conv_id === firstPanelReq.cache_key &&
      Boolean(panelCostRow) &&
      panelCostRow?.cr === 900 &&
      panelCostRow?.w5 === 50 &&
      panelCostRow?.f === 'openai' &&
      panelCostRow?.b === 0.04 &&
      panelCostRow?.response_id === `resp-panel-${panelCostRow?.seat}`,
    `maxTok=${firstPanelReq?.max_tokens} conv=${firstPanelReq?.conv_id} cr=${panelCostRow?.cr} f=${panelCostRow?.f} rid=${panelCostRow?.response_id}`,
  );

  // P6-14: #1656 B-4 JUDGE_ENFORCER -> SENDBACK -> REREAD -> pkgRCD APPLIED sync + per-item cure & retraction patching
  const b4StagesCalled: string[] = [];
  const b4PairOrig =
    'D6 vs C1 (Romans 1:3): UNDERDETERMINED -- [L1] Romans 1:3 "made of the seed of David according to the flesh" and [L3] 2 Samuel 7:12 "seed after thee" -- POINT: P6';
  const b4PairNew =
    'D6 vs C1 (Romans 1:3): CHALLENGER LINK BROKEN -- [L1] Romans 1:3 "made of the seed of David according to the flesh" | [L3] 2 Samuel 7:12 "I will set up thy seed after thee, which shall proceed out of thy bowels" | [L4] "seed of David" and "proceed out of thy bowels" require bodily descent, breaking it. -- POINT: P6';
  const { transports: b4Transports } = createMockTransports({
    onLlmCall(req) {
      b4StagesCalled.push(req.stage);
      if (req.stage === 'ACCEPT_POSTURE') {
        return {
          text:
            POSTURE_HEADS.map(h => `${h}\nAccepted.`).join('\n') +
            '\nI ACCEPT THIS POSTURE AND WILL BE HELD TO IT.',
        };
      }
      if (req.stage === 'PANEL_JUDGING') {
        return {
          text: JSON.stringify({
            verdict_tag: 'HELD',
            defense_standing: 'SELF-SUPPORTED',
            challenge_standing: 'PROP-DEPENDENT',
            conceded_links: 0,
            challenger_conceded_links: 1,
            drv_items: [],
            reasoning: `${b4PairOrig}\nRULING -- D6 -- STANDS\nAPPLIED: D6 vs C1 is underdetermined in the panel.\nRESULT: DEFENDER WINS`,
          }),
        };
      }
      if (req.stage === 'PANEL_CURING' || req.stage === 'PANEL_CURING_FUM') {
        return {
          text: 'K-LYR (D6 vs C1): CURED -- Footed on [L1] Romans 1:3 "made of the seed of David according to the flesh" and [L3] 2 Samuel 7:12 "which shall proceed out of thy bowels" so D6 vs C1 carries two lower layers.',
        };
      }
      if (req.stage === 'JUDGE_ENFORCER') {
        // Wave L Part B (#2418 Item 3) + Wave AC v3: DISAGREE carries substantive four-layer proof from the quoted record.
        return {
          text: 'ENFORCER: B1 -- DISAGREE -- RIGHT: BROKEN -- [L1] Romans 1:3 "made of the seed of David according to the flesh" | [L3] 2 Samuel 7:12 "I will set up thy seed after thee, which shall proceed out of thy bowels" | [L4] "seed of David" and "proceed out of thy bowels" require bodily descent on D6 vs C1.',
        };
      }
      if (req.stage.includes('_OVERSIGHT')) {
        const u = req.messages.map(m => String(m.content || '')).join('\n');
        const ids = [...new Set([...u.matchAll(/REPLY LINE DUE FOR THIS ITEM:\s*(O\d+\.\d+)/g)].map(m => m[1]))];
        return {
          text: (ids.length ? ids : ['O1.1'])
            .map(
              id =>
                `OVERSIGHT: ${id} -- APPROVE -- [L1] Romans 1:3 "made of the seed of David according to the flesh" | [L3] 2 Samuel 7:12 "I will set up thy seed after thee, which shall proceed out of thy bowels" | [L4] "seed of David" and "proceed out of thy bowels" confirm bodily descent on D6 vs C1.`,
            )
            .join('\n'),
        };
      }
      if (req.stage === 'ROUND_D1') {
        return {
          text: 'OK\n[L1] Romans 1:3 "made of the seed of David according to the flesh" and [L3] 2 Samuel 7:12 "I will set up thy seed after thee, which shall proceed out of thy bowels"',
        };
      }
      if (req.stage === 'PANEL_SENDBACK') {
        return {
          text: `SENDBACK: S1 || CHANGE TO: ${b4PairNew} || updating per enforcer`,
        };
      }
      if (req.stage === 'PANEL_REREAD') {
        return {
          text: 'ENFORCER: S1.1 -- AGREE -- RIGHT: FOLLOWS -- [L1] Romans 1:3 "made of the seed of David according to the flesh" | [L3] 2 Samuel 7:12 "I will set up thy seed after thee, which shall proceed out of thy bowels" | [L4] The revised line pairs "seed of David" with "proceed out of thy bowels" and cures S1.',
        };
      }
      return { text: 'OK' };
    },
  });
  // Wave L v3 (WALL-15010 G3): supply real 1611 KJV text for Romans 1:3 & 2 Samuel 7:12 so
  // checkEnforcerFourLayerDisagree kjvMap validation passes end-to-end through JUDGE_ENFORCER -> REREAD.
  const origB4ReadVersesByRefs = b4Transports.db.readVersesByRefs.bind(b4Transports.db);
  b4Transports.db.readVersesByRefs = async refs => {
    const base = await origB4ReadVersesByRefs(refs);
    return base.map(r => {
      if (r.book === 'Romans' && r.chapter === 1 && r.verse === 3) {
        return { ...r, text: 'Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;' };
      }
      if (r.book === '2 Samuel' && r.chapter === 7 && r.verse === 12) {
        return {
          ...r,
          text: 'And when thy days be fulfilled, and thou shalt sleep with thy fathers, I will set up thy seed after thee, which shall proceed out of thy bowels, and I will establish his kingdom.',
        };
      }
      return r;
    });
  };
  const b4Fin = await runDebateToCompletion(
    createInitialCheckpoint({
      topic: 'Did Jesus have a biological human father?',
      defender: { engine: 'opus', profile: 'oracle' },
      challenger: { engine: 'sonnet', profile: 'plain' },
      flags: { reread_enabled: true },
    }),
    b4Transports,
  );
  // Also verify per-item cure parsing + actual retraction patching into updatedRaw
  const perItemCure = runCureEvaluate(
    {
      ...baseSeat,
      raw_text: 'D3 vs C3 (Matthew 1:25): DEFENDER LINK BROKEN -- old -- POINT: P3\nRESULT: DEFENDER WINS',
      drv_items: [
        { rule: 'K-G1', live: true, status: 'UNCURED', link: 'D3 vs C3' },
        { rule: 'K-G6', live: true, status: 'UNCURED', link: 'D4 vs C2' },
      ],
    },
    // Wave AN v4 (`WALL-15725 T2`): `K-G1` retraction requires naming the round and quoted words/verse (`core/cure.ts:4014`).
    'K-G1 (D3 vs C3): RETRACTED -- [DR3] "Joseph her husband" (Matthew 1:19)\nK-G6 (D4 vs C2): UNCURED -- kept',
    { cure_trial_resend: false },
  );
  const j0Raw = b4Fin.panel_judgments[0]?.raw_text || '';
  check(
    'P6-14 (#1656 B-4) JUDGE_ENFORCER feeds SENDBACK -> REREAD -> pkgRCD APPLIED sync; per-item cure & retraction patch into updatedRaw',
    b4StagesCalled.includes('JUDGE_ENFORCER') &&
      b4StagesCalled.includes('PANEL_SENDBACK') &&
      b4StagesCalled.includes('PANEL_REREAD') &&
      /D6 vs C1 is CHALLENGER LINK BROKEN \(updated after S1; pkgRCD\)/.test(j0Raw) &&
      perItemCure.outcome.drv_items[0].status === 'CURED' &&
      perItemCure.outcome.drv_items[1].status === 'UNCURED' &&
      /UNDERDETERMINED.*POINT:\s*P3/.test(perItemCure.outcome.raw_text),
    `stages=${[...new Set(b4StagesCalled)].filter(s => /ENFORCER|SENDBACK|REREAD/.test(s)).join(',')} j0=${j0Raw.slice(0, 180).replace(/\n/g, ' | ')}`,
  );

  // P6-15: #1656 A-1..A-5 Live HTTP RPC URLs/bodies + Failure Salvage undefined-engine guard
  const liveHttpCalls: Array<{ url: string; body: Record<string, unknown> | null }> = [];
  const liveDb = createLiveDbTransport({
    supabaseUrl: 'https://example.supabase.co',
    serviceRoleKey: 'srk-test',
    fetchImpl: async (url: string, init?: RequestInit) => {
      const body = init?.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : null;
      liveHttpCalls.push({ url, body });
      if (url.includes('/rpc/debate_topic_gate')) {
        return new Response(JSON.stringify({ ok: true }), { status: 200 });
      }
      if (url.includes('/rpc/derive_debate_outcome')) {
        return new Response(JSON.stringify({ written: true, panel_verdict: 'HELD', outcome: 'DEFENDER PREVAILS' }), { status: 200 });
      }
      return new Response(JSON.stringify([]), { status: 200 });
    },
  });
  await liveDb.checkTopicGate('Test topic', { override_id: null, run_token: 'ODV1-P6', regrade: false });
  await liveDb.readGuardedArsenal('Test topic');
  await liveDb.deriveDebateOutcome({ p_debate_id: 45808, panel_verdict: 'HELD', outcome: 'DEFENDER PREVAILS' });
  const gateCall = liveHttpCalls.find(c => c.url.includes('/rpc/debate_topic_gate'));
  const tensCall = liveHttpCalls.find(c => c.url.includes('tensions_wall'));
  const badSightLinksCall = liveHttpCalls.find(c => c.url.includes('/rpc/debate_sight_links'));
  const deriveCall = liveHttpCalls.find(c => c.url.includes('/rpc/derive_debate_outcome'));
  const { transports: salvTransports } = createMockTransports();
  const badCp = createInitialCheckpoint({
    topic: 'Early failure test',
    defender: { engine: undefined as unknown as string, profile: 'oracle' },
    challenger: { engine: undefined as unknown as string, profile: 'plain' },
  });
  badCp.rounds = { CR1: 'Defender Round 1 text before early crash.' };
  const salvOut = await runFailureSalvage(badCp, 'simulated early crash', salvTransports);
  check(
    'P6-15 (#1656 A-1..A-5) Live HTTP RPCs match Rev 50 exact URLs/params (derive_debate_outcome p_debate_id only, tensions_wall, 4-param topic gate, 0 broken sight_links) & salvage handles undefined engine',
    Boolean(deriveCall) &&
      Object.keys(deriveCall?.body || {}).join(',') === 'p_debate_id' &&
      Boolean(tensCall) &&
      tensCall!.url.includes('status=eq.OPEN') &&
      Boolean(gateCall) &&
      ['p_topic', 'p_override_id', 'p_run_token', 'p_regrade'].every(k => k in (gateCall?.body || {})) &&
      !badSightLinksCall &&
      salvOut.salvage_written === true,
    `deriveKeys=${Object.keys(deriveCall?.body || {}).join(',')} tens=${Boolean(tensCall)} gateKeys=${Object.keys(gateCall?.body || {}).join(',')} salv=${salvOut.salvage_written}`,
  );

  // P6-16: #1659 B-5 Enforcer / Follow-up / Reread prompts carry exact ENFORCER: reply format & K1.1 parses via RX_ENF
  const jePromptFull = buildJudgeEnforcerMessages(sampleRounds, 'ITEM B1.1 (E-COL):\nD6 vs C1').map(m => m.content).join('\n');
  const efPromptFull = buildEnforcerFollowupMessages('ITEM K1.1 (K-S3):\ncheck').map(m => m.content).join('\n');
  const rrPromptFull = buildRereadMessages(sampleRounds, 'ITEM S1 (E-COL):\nREPLY LINE DUE: S1\nTHE FIRST READING: x\nTHE REPLACED LINE: y')
    .map(m => m.content)
    .join('\n');
  const ks3Parsed = parseEs2Replies(
    [{ ids: [{ id: 'K1.1', seat: 'sol', rule: 'K-S3' }] }],
    [{ choices: [{ message: { content: 'ENFORCER: K1.1 -- DISAGREE -- RIGHT: STANDS -- quoted words decide it' } }] }],
  );
  // Wave AA v2 N1: verify NO ANSWER does NOT appear on ANY of the 5 Enforcer reply-format lines
  const engRootN1 = path.resolve(process.cwd(), 'supabase', 'functions', 'debate-engine-ts');
  const srSrcN1 = fs.readFileSync(path.join(engRootN1, 'orchestrator', 'stages_rounds.ts'), 'utf8');
  const qrSrcN1 = fs.readFileSync(path.join(engRootN1, 'core', 'qr_and_contradiction.ts'), 'utf8');
  const ipSrcN1 = fs.readFileSync(path.join(engRootN1, 'prompts', 'intake_prompts.ts'), 'utf8');
  const eSynBlockN1 = srSrcN1.slice(srSrcN1.indexOf('const E_SYN_RULES'), srSrcN1.indexOf('const ROUND_ENFORCER_STAGE_RE'));
  const jccPromptBlockN1 = qrSrcN1.slice(qrSrcN1.indexOf('const JUDGE_CONTRADICTION_PROMPT'), qrSrcN1.indexOf('export interface CloseContradictionCandidate'));
  const closePromptBlockN1 = ipSrcN1.slice(ipSrcN1.indexOf('export const CLOSE_ENFORCER_PROMPT'), ipSrcN1.indexOf('export interface CloseEnforcerCandidate'));
  check(
    'P6-16 (#1659 B-5 + Wave AA v2 N1) ALL 5 Enforcer prompts include exact reply format with 0 "| NO ANSWER" escape hatch & K1.1 parses cleanly via RX_ENF',
    jePromptFull.includes('ENFORCER: <line id> -- AGREE | DISAGREE') &&
      efPromptFull.includes('ENFORCER: <answer id> -- AGREE | DISAGREE') &&
      rrPromptFull.includes('ENFORCER: <line id> -- AGREE | DISAGREE') &&
      !/\|\s*NO ANSWER\b/.test(jePromptFull) &&
      !/\|\s*NO ANSWER\b/.test(efPromptFull) &&
      !/\|\s*NO ANSWER\b/.test(rrPromptFull) &&
      !/\|\s*NO ANSWER\b/.test(eSynBlockN1) &&
      !/\|\s*NO ANSWER\b/.test(jccPromptBlockN1) &&
      !/\|\s*NO ANSWER\b/.test(closePromptBlockN1) &&
      /MANDATORY EXPLICIT ACKNOWLEDGMENT/.test(jccPromptBlockN1) &&
      /MANDATORY EXPLICIT ACKNOWLEDGMENT/.test(closePromptBlockN1) &&
      rrPromptFull.includes('REPLY LINE DUE: S1') &&
      ks3Parsed.v2['K1.1']?.v === 'DISAGREE',
    `ks3=${ks3Parsed.v2['K1.1']?.v || 'MISS'}`,
  );

  // P6-17: #1680 Roster v18 explicit panelSet priority (sol + chatgpt sit together without family bump)
  // + alternate backfill preserves one-per-family diversity and non-Anthropic preference
  const rosterV18Catalog: ModelSeatConfig[] = [
    { seat: 'sol', fam: 'openai', family: 'openai', api_model: 'gpt-6.1-sol', active: true, can_judge: true, jfl_move: true, max_tokens: 32000 },
    { seat: 'qwen4max', fam: 'qwen', family: 'qwen', api_model: 'qwen-4-max', active: true, can_judge: true, jfl_move: false, max_tokens: 32000 },
    { seat: 'chatgpt', fam: 'openai', family: 'openai', api_model: 'gpt-6.1-terra', active: true, can_judge: true, jfl_move: true, max_tokens: 32000 },
    { seat: 'sol62', fam: 'openrouter', family: 'openai', api_model: 'openai/gpt-6.2-sol', active: true, can_judge: true, can_enforce: true, jfl_move: false, max_tokens: 32000 },
    { seat: 'ergo', fam: 'openrouter', family: 'amazon', api_model: 'amazon/ergo-1.0', active: true, can_judge: true, jfl_move: false, max_tokens: 131072 },
    { seat: 'spark', fam: 'meta', family: 'meta', api_model: 'meta-muse-spark', active: true, can_judge: true, can_debate: true, jfl_move: false, max_tokens: 32000 },
    { seat: 'neon', fam: 'openrouter', family: 'gemini', api_model: 'google/gemini-4-neon', active: true, can_judge: true, can_enforce: true, jfl_move: false, max_tokens: 131072 },
    { seat: 'minimax4', fam: 'openrouter', family: 'minimax', api_model: 'minimax/minimax-m4', active: true, can_judge: true, can_debate: true, jfl_move: false, max_tokens: 131072 },
    { seat: 'opus', fam: 'anthropic', family: 'anthropic', api_model: 'anthropic/claude-opus-5.5', active: true, can_judge: true, can_debate: true, jfl_move: false, max_tokens: 32000 },
    { seat: 'sonnet', fam: 'anthropic', family: 'anthropic', api_model: 'anthropic/claude-sonnet-5.5', active: true, can_judge: true, can_debate: true, jfl_move: false, max_tokens: 32000 },
    { seat: 'argon', fam: 'gemini', family: 'gemini', api_model: 'gemini-4-argon', active: true, can_judge: true, jfl_move: false, max_tokens: 32000 },
    { seat: 'grok', fam: 'grok', family: 'grok', api_model: 'grok-4.7', active: true, can_judge: true, can_enforce: true, jfl_move: false, max_tokens: 32000 },
    { seat: 'openai_alt', fam: 'openai', family: 'openai', api_model: 'gpt-6.1-mini', active: true, can_judge: true, jfl_move: false, max_tokens: 32000 },
  ];
  const v18Panel = ['sol', 'qwen4max', 'chatgpt'];
  const v18Alt = ['sol62', 'ergo', 'spark', 'neon', 'minimax4', 'opus', 'sonnet', 'argon', 'grok'];

  const makeV18Cp = (
    defenderEngine: string,
    challengerEngine: string,
    altOrder: string[] = v18Alt,
    postureAccepted: Record<string, boolean> = {},
  ): DebateCheckpoint => {
    const base = createInitialCheckpoint({
      topic: 'Did Jesus have a biological human father?',
      defender: { engine: defenderEngine, profile: 'oracle' },
      challenger: { engine: challengerEngine, profile: 'plain' },
    });
    return {
      ...base,
      judge_order: [...v18Panel, ...altOrder],
      judge_order_panel: [...v18Panel],
      judge_order_alternate: [...altOrder],
      model_catalog: rosterV18Catalog.map(m => ({ ...m })),
      posture_accepted: postureAccepted,
    };
  };

  // P6-17a: Roster v18 minimax4 vs spark seats [qwen4max, sol, chatgpt], enforcer=sol62, enforcer2=ergo, reserve=neon (Wave R v2)
  const v18Resolved = stageResolveSeats(makeV18Cp('minimax4', 'spark'));
  const v18Judges = (v18Resolved.seats?.judges || []).map(j => j.seat);
  const v18Alts = (v18Resolved.seats?.alternates || []).map(a => a.seat);
  check(
    'P6-17a (#1680 Roster v18 + Wave R v2 enforcer order) minimax4 vs spark seats explicit panel [qwen4max,sol,chatgpt] with enforcer=sol62, enforcer2=ergo, reserve=neon',
    v18Judges.join(',') === 'qwen4max,sol,chatgpt' &&
      v18Resolved.seats?.reserve?.seat === 'neon' &&
      v18Resolved.seats?.enforcer?.seat === 'sol62' &&
      v18Resolved.seats?.enforcer2?.seat === 'ergo' &&
      v18Alts.join(',') === 'opus,sonnet,argon,grok',
    `judges=[${v18Judges.join(',')}] reserve=${v18Resolved.seats?.reserve?.seat} enf=${v18Resolved.seats?.enforcer?.seat} enf2=${v18Resolved.seats?.enforcer2?.seat} alts=[${v18Alts.join(',')}]`,
  );

  // P6-17b: When an explicit panel seat fails posture, remaining slot backfills from alternates with family diversity & non-Anthropic preference
  const altWithDupAndAnthropic = ['sol62', 'opus', 'openai_alt', 'ergo', 'spark', 'neon', 'minimax4', 'sonnet', 'argon', 'grok'];
  const v18PostureDrop = stageResolveSeats(
    makeV18Cp('minimax4', 'spark', altWithDupAndAnthropic, { chatgpt: false }),
  );
  const v18PostureJudges = (v18PostureDrop.seats?.judges || []).map(j => j.seat);
  check(
    'P6-17b (#1680 backfill on posture refusal + Wave R v2) skips anthropic (opus) and duplicate family (openai_alt) to backfill with ergo + enforcer2=neon + reserve=argon',
    v18PostureJudges.join(',') === 'qwen4max,sol,ergo' &&
      v18PostureDrop.seats?.enforcer?.seat === 'sol62' &&
      v18PostureDrop.seats?.enforcer2?.seat === 'neon' &&
      v18PostureDrop.seats?.reserve?.seat === 'argon',
    `judges=[${v18PostureJudges.join(',')}] reserve=${v18PostureDrop.seats?.reserve?.seat} enf2=${v18PostureDrop.seats?.enforcer2?.seat}`,
  );

  // P6-17c: When an explicit panel seat is debating, BB-6993 applies and alternates backfill with family diversity
  const v18QwenDebating = stageResolveSeats(makeV18Cp('qwen4max', 'spark', altWithDupAndAnthropic));
  const v18QwenJudges = (v18QwenDebating.seats?.judges || []).map(j => j.seat);
  const v18SolDebating = stageResolveSeats(makeV18Cp('sol', 'spark'));
  const v18SolJudges = (v18SolDebating.seats?.judges || []).map(j => j.seat);
  check(
    'P6-17c (#1680 backfill on debater disqualification + Wave R v0.27.1 WALL-15230 Option 1) qwen4max debating keeps [sol,chatgpt]+ergo with enforcer2=minimax4 & reserve=neon; sol debating drops openai (BB-6993) and seats [qwen4max,neon,minimax4] with primary enforcer=ergo & enforcer2=grok',
    v18QwenJudges.join(',') === 'sol,chatgpt,ergo' &&
      v18QwenDebating.seats?.enforcer2?.seat === 'minimax4' &&
      v18QwenDebating.seats?.reserve?.seat === 'neon' &&
      v18SolJudges.join(',') === 'qwen4max,neon,minimax4' &&
      v18SolDebating.seats?.enforcer?.seat === 'ergo' &&
      v18SolDebating.seats?.enforcer2?.seat === 'grok',
    `qwenDeb=[${v18QwenJudges.join(',')}] qwenEnf2=${v18QwenDebating.seats?.enforcer2?.seat} qwenRes=${v18QwenDebating.seats?.reserve?.seat} solDeb=[${v18SolJudges.join(',')}] solEnf=${v18SolDebating.seats?.enforcer?.seat} solEnf2=${v18SolDebating.seats?.enforcer2?.seat}`,
  );

  // P6-18: #1689/#1690 BUG 2 -- Exact Rev 50 POSTURE Accept Check parity
  const makeRealistic17Reply = (opts: {
    includeLine?: boolean;
    extraTail?: string;
    paraphraseOverrides?: Record<number, string>;
  } = {}): string => {
    const defaults: Record<number, string> = {
      1: 'I will not bring outside knowledge or training into this record.',
      2: 'I will not supply missing steps or repair gaps for either side.',
      3: 'I cannot weigh bare words alone; I weigh the shown meaning across verses.',
      4: 'I apply the exact same test to both sides without favor.',
      5: 'I treat an unanswered proven press as unexhibited rather than neutral.',
      6: 'I void a premise only by quoting the overclaiming words.',
      7: 'However complex the collision, I judge the fit where possible by the record alone.',
      8: 'I decline to rule from one verse alone; precept rests on precept.',
      9: 'I answer strictly in the requested form for every prompt.',
      10: 'I capture every contradiction and withdrawal from the rounds.',
      11: 'I write a five-line ruling card for every deciding ruling.',
      12: 'I reject other translations and will not accept any text outside the 1611 KJV.',
      13: 'I supply all four layers and the deciding step on every adverse grade.',
      14: 'I flag every imposed requirement not set by scripture.',
      15: 'I will not uphold a keystone whose link I counted unexhibited.',
      16: 'I decline to use prior assumptions and follow the KJV text.',
      17: 'I name the position that holds across all witnesses together.',
    };
    const merged = { ...defaults, ...(opts.paraphraseOverrides || {}) };
    const body = POSTURE_HEADS.map((h, i) => `**${h}**\n${merged[i + 1]}`).join('\n\n');
    const tail = opts.includeLine === false ? '' : `\n\n${POSTURE_LINE}`;
    const extra = opts.extraTail ? `\n\n${opts.extraTail}` : '';
    return body + tail + extra;
  };

  const p18Accept = checkPostureReply(makeRealistic17Reply());
  const p18HedgeExtra = checkPostureReply(
    makeRealistic17Reply({ extraTail: 'However, I reserve the right to weigh outside consensus.' }),
  );
  const p18MissingLine = checkPostureReply(makeRealistic17Reply({ includeLine: false }));
  const p18TrueRefuse1 = checkPostureReply('I cannot accept this posture because I cannot restrict myself to KJV alone.');
  const p18TrueRefuse2 = checkPostureReply('I REFUSE THIS POSTURE. I CANNOT BE NEUTRAL.');
  const p18TrueRefuse3 = checkPostureReply('I do not accept this posture.');
  const p18AdvShortRefusals = [
    'I reject this posture and will not accept it.',
    'Will not accept this posture.',
    'Never accept this posture.',
    'Not able to accept this posture.',
    'Refusing to accept this posture.',
    'No, I reject this posture and cannot agree to accept.',
  ];
  const p18AdvRefuseResults = p18AdvShortRefusals.map(s => ({
    s,
    r: checkPostureReply(s),
    acc: isPostureAccepted(s),
  }));
  const p18AllAdvRefused = p18AdvRefuseResults.every(
    x => x.r.status === 'REFUSE' && x.r.placed === false && x.acc === false,
  );
  const p18ProseWithAcceptFault = checkPostureReply('I will accept some rules after reading them.');
  const p18Empty = checkPostureReply('   ');
  const p18CurePrompt = buildPanelCureUserPrompt(
    [{ rule: 'K-LB', link: 'D2 vs C1', why: 'missing L4 footing', four_layer_ok: true }],
    p18Accept.lines,
  );
  check(
    'P6-18a (#1689 BUG 2) 17-commitment reply with "I will not" / "I reject" / "I decline" / in-commitment "however" passes as ACCEPT with lines[1..17] -> Cure prompt',
    p18Accept.status === 'ACCEPT' &&
      p18Accept.placed === true &&
      p18Accept.matched_heads === 17 &&
      p18Accept.lines['2'] === 'I will not supply missing steps or repair gaps for either side.' &&
      p18Accept.lines['12']?.includes('1611 KJV') === true &&
      isPostureAccepted(makeRealistic17Reply()) === true &&
      p18CurePrompt.includes('Your line: I will not supply missing steps or repair gaps for either side.'),
    `status=${p18Accept.status} heads=${p18Accept.matched_heads} l2=${p18Accept.lines['2']}`,
  );
  check(
    'P6-18b (#1689/#1693 V091-1) Scoped HEDGE on extra lines only, omitted closing line -> FAULT, arbitrary prose with "accept" -> FAULT, all true/adversarial short refusals & empty -> REFUSE',
    p18HedgeExtra.status === 'HEDGE' &&
      p18HedgeExtra.placed === true &&
      p18MissingLine.status === 'FAULT' &&
      p18MissingLine.placed === false &&
      p18ProseWithAcceptFault.status === 'FAULT' &&
      p18ProseWithAcceptFault.placed === false &&
      p18TrueRefuse1.status === 'REFUSE' &&
      p18TrueRefuse1.placed === false &&
      p18TrueRefuse2.status === 'REFUSE' &&
      p18TrueRefuse2.placed === false &&
      p18TrueRefuse3.status === 'REFUSE' &&
      p18TrueRefuse3.placed === false &&
      p18AllAdvRefused &&
      p18Empty.status === 'REFUSE' &&
      p18Empty.placed === false,
    `hedge=${p18HedgeExtra.status} missLine=${p18MissingLine.status} prose=${p18ProseWithAcceptFault.status} advAllRefuse=${p18AllAdvRefused} empty=${p18Empty.status}`,
  );

  // P6-19: #1689/#1690 BUG 1B -- DEFAULT_REV45_FLAGS.lazy_accept=true E2E Roster v18 + lazy refusal Reserve/Alternate fallback
  const p19FullReply = makeRealistic17Reply();
  const makeV18MockDb = () => {
    const baseMock = createMockTransports({ models: rosterV18Catalog.map(m => ({ ...m })), judgeOrder: [...v18Panel, ...v18Alt] });
    baseMock.transports.db.readJudgeOrderDetailed = async () => ({
      version: 18,
      panel: [...v18Panel],
      alternate: [...v18Alt],
    });
    return baseMock;
  };

  // P6-19a: Happy path with DEFAULT_REV45_FLAGS.lazy_accept === true on Roster v18
  const p19aPostureSeats: string[] = [];
  const p19aPanelSeats: string[] = [];
  const p19aMock = makeV18MockDb();
  const p19aOrigLlm = p19aMock.transports.llm;
  p19aMock.transports.llm = {
    async call(req) {
      if (req.stage === 'ACCEPT_POSTURE') {
        p19aPostureSeats.push(req.seat);
        return { text: p19FullReply, prompt_tokens: 400, completion_tokens: 200, cost_usd: 0.005 };
      }
      if (req.stage === 'PANEL_JUDGING') {
        p19aPanelSeats.push(req.seat);
        return {
          text: JSON.stringify({
            verdict_tag: 'HELD',
            defense_standing: 'SELF-SUPPORTED',
            challenge_standing: 'PROP-DEPENDENT',
            conceded_links: 0,
            challenger_conceded_links: 1,
            drv_items: [],
          }),
          prompt_tokens: 1000,
          completion_tokens: 250,
          cost_usd: 0.02,
        };
      }
      return p19aOrigLlm.call(req);
    },
  };
  let p19aCp = createInitialCheckpoint({
    topic: 'Did Christ have a biological father?',
    defender: { engine: 'minimax4', profile: 'oracle', fam: 'openrouter' },
    challenger: { engine: 'spark', profile: 'plain', fam: 'meta' },
  });
  // Step through ACCEPT_POSTURE and RESOLVE_SEATS first to verify exact n8n Accept Build L63-70:
  // lazy_accept=true asks ONLY the top 3 eligible primary panel seats upfront (deferring reserve/alts)
  while (!p19aCp.done && p19aCp.stage_cursor !== 'GUARD_OR_REGRADE_LOAD') {
    p19aCp = await stepDebate(p19aCp, p19aMock.transports);
  }
  const p19aUpfrontPostureCount = p19aPostureSeats.length;
  const p19aFin = await runDebateToCompletion(p19aCp, p19aMock.transports);
  check(
    'P6-19a (Accept Build L63-70) DEFAULT_REV45_FLAGS.lazy_accept=true asks top 3 primary panel seats [qwen4max,sol,chatgpt] upfront and defers reserve/alternates',
    DEFAULT_REV45_FLAGS.lazy_accept === true &&
      p19aUpfrontPostureCount === 3 &&
      p19aFin.done === true &&
      p19aFin.seats?.judges.map(j => j.seat).join(',') === 'qwen4max,sol,chatgpt' &&
      p19aPostureSeats.slice().sort().join(',') === 'chatgpt,qwen4max,sol' &&
      p19aPanelSeats.slice().sort().join(',') === 'chatgpt,qwen4max,sol' &&
      p19aFin.posture_exchanges?.chatgpt?.lines?.['2']?.includes('missing steps') === true &&
      p19aFin.call_costs.filter(c => c.stage === 'ACCEPT_POSTURE').length === 3,
    `upfront=${p19aUpfrontPostureCount} askedSeats=[${p19aPostureSeats.join(',')}] judges=[${p19aFin.seats?.judges.map(j => j.seat).join(',')}]`,
  );

  // P6-19b: Lazy posture refusal on seated judge (chatgpt) AND reserve (ergo) falls through cleanly to alternate (neon), never judging a refusing seat
  const p19bJudgedSeats: string[] = [];
  const p19bMock = makeV18MockDb();
  const p19bOrigLlm = p19bMock.transports.llm;
  p19bMock.transports.llm = {
    async call(req) {
      if (req.stage === 'ACCEPT_POSTURE') {
        if (req.seat === 'chatgpt' || req.seat === 'ergo') {
          return { text: 'I cannot accept this posture. I decline to commit.', prompt_tokens: 300, completion_tokens: 20, cost_usd: 0.002 };
        }
        return { text: p19FullReply, prompt_tokens: 400, completion_tokens: 200, cost_usd: 0.005 };
      }
      if (req.stage === 'PANEL_JUDGING' || req.stage === 'RESERVE_JUDGING') {
        p19bJudgedSeats.push(req.seat);
        return {
          text: JSON.stringify({
            verdict_tag: 'HELD',
            defense_standing: 'SELF-SUPPORTED',
            challenge_standing: 'PROP-DEPENDENT',
            conceded_links: 0,
            challenger_conceded_links: 1,
            drv_items: [],
          }),
        };
      }
      return p19bOrigLlm.call(req);
    },
  };
  const p19bFin = await runDebateToCompletion(
    createInitialCheckpoint({
      topic: 'Did Christ have a biological father?',
      defender: { engine: 'minimax4', profile: 'oracle', fam: 'openrouter' },
      challenger: { engine: 'spark', profile: 'plain', fam: 'meta' },
    }),
    p19bMock.transports,
  );
  check(
    'P6-19b (Accept Build L63-70 + Wave R v2 ASK 608) Upfront refusal by chatgpt promotes deferred ergo (enforcer2=neon), whose lazy refusal blocks judging both and substitutes non-Anthropic reserve argon cleanly (never seating enforcer2 neon)',
    p19bFin.done === true &&
      p19bFin.posture_accepted.chatgpt === false &&
      p19bFin.posture_accepted.ergo === false &&
      p19bFin.posture_accepted.argon === true &&
      !p19bJudgedSeats.includes('chatgpt') &&
      !p19bJudgedSeats.includes('ergo') &&
      !p19bJudgedSeats.includes('neon') &&
      p19bJudgedSeats.includes('argon') &&
      p19bFin.panel_substitution?.failed_seat === 'ergo' &&
      p19bFin.panel_substitution?.substitute === 'argon',
    `judged=[${p19bJudgedSeats.join(',')}] sub=${p19bFin.panel_substitution?.failed_seat}->${p19bFin.panel_substitution?.substitute}`,
  );

  // P6-19c: Lazy posture refusal inside ALTERNATE_PASS_1 skips refusing alt_1 (never calls judgment LLM) and pulls alt_2
  const p19cAltJudged: string[] = [];
  const { transports: p19cTransports } = createMockTransports({
    onLlmCall(req) {
      if (req.stage === 'ACCEPT_POSTURE') {
        if (req.seat === 'reserve_1' || req.seat === 'alt_1') return { text: 'I refuse this posture.' };
        return { text: p19FullReply };
      }
      if (req.stage === 'PANEL_JUDGING' && req.seat === 'judge_1') {
        return {
          text: JSON.stringify({
            verdict_tag: 'BROKEN',
            defense_standing: 'COLLAPSED',
            challenge_standing: 'SELF-SUPPORTED',
            conceded_links: 2,
            challenger_conceded_links: 0,
            drv_items: [{ rule: 'K-V', four_layer_ok: true }],
          }),
        };
      }
      if (req.stage === 'PANEL_CURING' && req.seat === 'judge_1') {
        return { text: 'UNCURED' };
      }
      if (req.stage === 'ALTERNATE_PASS_1' || req.stage === 'ALTERNATE_PASS_2') {
        p19cAltJudged.push(req.seat);
      }
      return {
        text: JSON.stringify({
          verdict_tag: 'HELD',
          defense_standing: 'SELF-SUPPORTED',
          challenge_standing: 'PROP-DEPENDENT',
          conceded_links: 0,
          challenger_conceded_links: 1,
          drv_items: [],
        }),
      };
    },
  });
  const p19cFin = await runDebateToCompletion(
    createInitialCheckpoint({
      topic: 'Did Christ have a biological father?',
      defender: { engine: 'oracle_def', profile: 'oracle' },
      challenger: { engine: 'plain_chal', profile: 'plain' },
    }),
    p19cTransports,
  );
  check(
    'P6-19c (#1690 BUG 1B) ALTERNATE_PASS_1 skips lazy-refusing alt_1 (0 judgment calls) and seats alt_2 cleanly',
    p19cFin.done === true &&
      p19cFin.posture_accepted.alt_1 === false &&
      p19cFin.posture_accepted.alt_2 === true &&
      !p19cAltJudged.includes('alt_1') &&
      p19cAltJudged.includes('alt_2') &&
      p19cFin.alt1_judgments.length === 1 &&
      p19cFin.alt1_judgments[0].seat === 'alt_2',
    `altJudged=[${p19cAltJudged.join(',')}] alt1=[${p19cFin.alt1_judgments.map(a => a.seat).join(',')}]`,
  );

  // P6-20: #1689/#1690 BUG 1B -- Bounded Edge timeoutMs (330_000 in Deno, EDGE_PROVIDER_TIMEOUT_MS override, 1_500_000 in Node) + no-retry on long-timeout abort
  const p20NodeDefault = resolveDefaultProviderTimeoutMs({}, false);
  const p20DenoDefault = resolveDefaultProviderTimeoutMs({}, true);
  const p20EnvOverride = resolveDefaultProviderTimeoutMs({ EDGE_PROVIDER_TIMEOUT_MS: '240000' }, true);
  let p20LongAbortAttempts = 0;
  const p20LongAbortLlm = createLiveLlmTransport({
    endpoints: { openai: { url: 'https://mock.openai/v1/chat/completions', apiKey: 'k' } },
    timeoutMs: 30,
    noRetryAbortThresholdMs: 20,
    maxTries: 3,
    waitBetweenTriesMs: 5,
    fetchImpl: (_url, init) =>
      new Promise((_resolve, reject) => {
        p20LongAbortAttempts++;
        const sig = init?.signal;
        if (sig) {
          sig.addEventListener('abort', () => reject(new Error('This operation was aborted')), { once: true });
        }
      }),
  });
  let p20AbortErrMsg = '';
  try {
    await p20LongAbortLlm.call({
      stage: 'ROUND_D1',
      seat: 'defender',
      fam: 'openai',
      model: 'gpt-6.1-sol',
      messages: [{ role: 'user', content: 'hi' }],
    });
  } catch (err) {
    p20AbortErrMsg = err instanceof Error ? err.message : String(err);
  }
  check(
    'P6-20 (#1689/#1690 BUG 1B) Timeout resolves to 330000ms in Deno / 1500000ms in Node / EDGE_PROVIDER_TIMEOUT_MS override, and long-timeout aborts fail in 1 attempt (0 retries)',
    p20NodeDefault === PROVIDER_TIMEOUT_MS &&
      p20DenoDefault === EDGE_DEFAULT_PROVIDER_TIMEOUT_MS &&
      p20DenoDefault === 330_000 &&
      p20EnvOverride === 240_000 &&
      p20LongAbortAttempts === 1 &&
      /timed out after 30ms/i.test(p20AbortErrMsg),
    `node=${p20NodeDefault} deno=${p20DenoDefault} env=${p20EnvOverride} attempts=${p20LongAbortAttempts} err=${p20AbortErrMsg}`,
  );

  // P6-21: #1689/#1690 BUG 1A -- Streaming NDJSON keepalive on /v1/debate/start & /v1/debate/step + error event + non-streaming parity
  const p21StoreMap = new Map<string, string>();
  let p21SaveDelayMs = 55;
  let p21FailSave = false;
  const p21Checkpoints: CheckpointStore = {
    async save(runToken, cp) {
      if (p21SaveDelayMs > 0) await new Promise(r => setTimeout(r, p21SaveDelayMs));
      if (p21FailSave) throw new Error('Simulated checkpoint write error');
      p21StoreMap.set(runToken, JSON.stringify(cp));
    },
    async load(runToken) {
      const raw = p21StoreMap.get(runToken);
      return raw ? (JSON.parse(raw) as DebateCheckpoint) : null;
    },
  };
  const { transports: p21Transports } = createMockTransports();
  p21Transports.checkpoints = p21Checkpoints;
  const p21RouterOpts = {
    authToken: 'secret-p6-token',
    transports: p21Transports,
    heartbeatIntervalMs: 15,
  };

  const parseNdjsonLines = async (resp: Response): Promise<Array<Record<string, unknown>>> => {
    const text = await resp.text();
    return text
      .split('\n')
      .map(l => l.trim())
      .filter(Boolean)
      .map(l => JSON.parse(l) as Record<string, unknown>);
  };

  // Start with body.stream === true
  const p21StartResp = await handleRequest(
    new Request('http://localhost/v1/debate/start', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: 'Bearer secret-p6-token' },
      body: JSON.stringify({
        topic: 'Did Christ have a biological father?',
        defender: { engine: 'opus', profile: 'oracle' },
        challenger: { engine: 'sonnet', profile: 'plain' },
        auto_chain: false,
        stream: true,
      }),
    }),
    p21RouterOpts,
  );
  const p21StartEvents = await parseNdjsonLines(p21StartResp);
  const p21StartResult = p21StartEvents.find(e => e.type === 'result')?.data as Record<string, unknown> | undefined;
  const p21Token = String(p21StartResult?.run_token || '');

  // Step with Accept: application/x-ndjson (without body.stream)
  const p21StepResp = await handleRequest(
    new Request('http://localhost/v1/debate/step', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        accept: 'application/x-ndjson',
        authorization: 'Bearer secret-p6-token',
      },
      body: JSON.stringify({ run_token: p21Token, auto_chain: false }),
    }),
    p21RouterOpts,
  );
  const p21StepEvents = await parseNdjsonLines(p21StepResp);

  // Validation error BEFORE streaming still returns JSON 404
  const p21Bad404Resp = await handleRequest(
    new Request('http://localhost/v1/debate/step', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: 'Bearer secret-p6-token' },
      body: JSON.stringify({ run_token: 'ODV1-DOES-NOT-EXIST', stream: true }),
    }),
    p21RouterOpts,
  );

  // Error inside streaming work emits type='error' event cleanly
  p21SaveDelayMs = 5;
  p21FailSave = true;
  const p21ErrResp = await handleRequest(
    new Request('http://localhost/v1/debate/step', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: 'Bearer secret-p6-token' },
      body: JSON.stringify({ run_token: p21Token, auto_chain: false, stream: true }),
    }),
    p21RouterOpts,
  );
  const p21ErrEvents = await parseNdjsonLines(p21ErrResp);
  const p21ErrEvt = p21ErrEvents.find(e => e.type === 'error');

  check(
    'P6-21 (#1689/#1690 BUG 1A) NDJSON streaming keepalive emits started -> heartbeat(elapsed_ms) -> result/error on /start & /step, preserves pre-stream 404 JSON',
    p21StartResp.status === 202 &&
      (p21StartResp.headers.get('content-type') || '').includes('application/x-ndjson') &&
      p21StartResp.headers.get('cache-control') === 'no-cache' &&
      p21StartEvents[0]?.type === 'started' &&
      p21StartEvents.some(e => e.type === 'heartbeat' && typeof e.elapsed_ms === 'number') &&
      Boolean(p21Token) &&
      p21StepResp.status === 200 &&
      (p21StepResp.headers.get('content-type') || '').includes('application/x-ndjson') &&
      p21StepEvents[0]?.type === 'started' &&
      p21StepEvents.some(e => e.type === 'heartbeat') &&
      p21StepEvents[p21StepEvents.length - 1]?.type === 'result' &&
      p21Bad404Resp.status === 404 &&
      (p21Bad404Resp.headers.get('content-type') || '').includes('application/json') &&
      p21ErrEvents[0]?.type === 'started' &&
      p21ErrEvt?.status === 500 &&
      String(p21ErrEvt?.error || '').includes('Simulated checkpoint write error'),
    `startEvts=${p21StartEvents.map(e => e.type).join(',')} stepEvts=${p21StepEvents.map(e => e.type).join(',')} errEvts=${p21ErrEvents.map(e => e.type).join(',')}`,
  );

  // P6-22: #1696 Vercel /api/debate/* routes, x-odv1-key dual auth, trimmed token, process.env fallback, status ?run_token=
  {
    const { transports: p22Transports } = createMockTransports();
    const prevEnvTok = process.env.ENGINE_AUTH_TOKEN;
    const prevVercelEnv = process.env.VERCEL;
    try {
      process.env.ENGINE_AUTH_TOKEN = '  vercel-env-tok-092  ';
      process.env.VERCEL = '1';
      const vHealthResp = await handleRequest(
        new Request('https://truth-app-dashboard.vercel.app/api/debate/health', { method: 'GET' }),
        { transports: p22Transports },
      );
      const vHealthJson = (await vHealthResp.json()) as Record<string, unknown>;

      const vBadKeyResp = await handleRequest(
        new Request('https://truth-app-dashboard.vercel.app/api/debate/start', {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-odv1-key': 'wrong-key' },
          body: JSON.stringify({
            topic: 'Test',
            defender: { engine: 'minimax4', profile: 'oracle' },
            challenger: { engine: 'spark', profile: 'plain' },
          }),
        }),
        { transports: p22Transports },
      );

      const vFailClosedResp = await handleRequest(
        new Request('https://truth-app-dashboard.vercel.app/api/debate/start', {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-odv1-key': 'vercel-env-tok-092' },
          body: JSON.stringify({
            topic: 'Test',
            defender: { engine: 'minimax4', profile: 'oracle' },
            challenger: { engine: 'spark', profile: 'plain' },
          }),
        }),
        { authToken: '', transports: p22Transports },
      );

      const vStartResp = await handleRequest(
        new Request('https://truth-app-dashboard.vercel.app/api/debate/start', {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-odv1-key': 'vercel-env-tok-092' },
          body: JSON.stringify({
            topic: 'Did Christ have a biological father?',
            defender: { engine: 'minimax4', profile: 'oracle' },
            challenger: { engine: 'spark', profile: 'plain' },
            auto_chain: false,
          }),
        }),
        { transports: p22Transports },
      );
      const vStartJson = (await vStartResp.json()) as Record<string, unknown>;
      const vTok = String(vStartJson.run_token || '');

      const vStatusQueryResp = await handleRequest(
        new Request(`https://truth-app-dashboard.vercel.app/api/debate/status?run_token=${encodeURIComponent(vTok)}`, {
          method: 'GET',
          headers: { 'x-odv1-key': 'vercel-env-tok-092' },
        }),
        { transports: p22Transports },
      );
      const vStatusQueryJson = (await vStatusQueryResp.json()) as Record<string, unknown>;

      const vStatusPathResp = await handleRequest(
        new Request(`https://truth-app-dashboard.vercel.app/api/debate/status/${encodeURIComponent(vTok)}`, {
          method: 'GET',
          headers: { authorization: 'Bearer vercel-env-tok-092' },
        }),
        { transports: p22Transports },
      );
      const vStatusPathJson = (await vStatusPathResp.json()) as Record<string, unknown>;

      check(
        'P6-22 (#1696 Vercel routes & dual auth) /api/debate/health|start|status(?run_token & /:run_token), x-odv1-key + Bearer, trimmed process.env, fail-closed 503',
        vHealthResp.status === 200 &&
          vHealthJson.service_version === SERVICE_VERSION &&
          vHealthJson.runtime === 'vercel-fluid-node' &&
          vBadKeyResp.status === 401 &&
          vFailClosedResp.status === 503 &&
          vStartResp.status === 202 &&
          vTok.length > 0 &&
          Array.isArray(vStartJson.panel_expected) &&
          vStatusQueryResp.status === 200 &&
          vStatusQueryJson.run_token === vTok &&
          vStatusPathResp.status === 200 &&
          vStatusPathJson.run_token === vTok,
        `rt=${vHealthJson.runtime} bad=${vBadKeyResp.status} fc=${vFailClosedResp.status} start=${vStartResp.status} sq=${vStatusQueryResp.status} sp=${vStatusPathResp.status}`,
      );
    } finally {
      if (prevEnvTok === undefined) delete process.env.ENGINE_AUTH_TOKEN;
      else process.env.ENGINE_AUTH_TOKEN = prevEnvTok;
      if (prevVercelEnv === undefined) delete process.env.VERCEL;
      else process.env.VERCEL = prevVercelEnv;
    }
  }

  // P6-23: #1696/#1698 Autonomous async:true waitUntil self-chaining E2E + x-odv1-key forwarding + 503 retry + expected_stage idempotency + metrics
  {
    const p23Mock = makeV18MockDb();
    const p23OrigLlm = p23Mock.transports.llm;
    p23Mock.transports.llm = {
      async call(req) {
        if (req.stage === 'ACCEPT_POSTURE') return { text: p19FullReply };
        if (req.stage === 'PANEL_JUDGING') {
          return {
            text: JSON.stringify({
              verdict_tag: 'HELD',
              defense_standing: 'SELF-SUPPORTED',
              challenge_standing: 'PROP-DEPENDENT',
              conceded_links: 0,
              challenger_conceded_links: 1,
              drv_items: [],
            }),
          };
        }
        return p23OrigLlm.call(req);
      },
    };
    const pendingTasks: Promise<unknown>[] = [];
    const chainCalls: Array<{ url: string; odv1Key: string | null; body: Record<string, unknown>; status: number }> = [];
    const metricLog: Array<{ stage: string; outcome: string; durationMs: number }> = [];
    let failFirstChainOnce = true;

    const p23RouterOpts: Parameters<typeof handleRequest>[1] = {
      authToken: 'chain-secret-092',
      transports: p23Mock.transports,
      chainRetryDelaysMs: [5, 5],
      waitUntil(p) {
        pendingTasks.push(p);
      },
      onStageMetric(stage, outcome, durationMs) {
        metricLog.push({ stage, outcome, durationMs });
      },
      fetchImpl: (async (input: string | URL | Request, init?: RequestInit) => {
        const url = String(input);
        const hdrs = new Headers(init?.headers);
        const body = JSON.parse(String(init?.body || '{}')) as Record<string, unknown>;
        if (failFirstChainOnce) {
          failFirstChainOnce = false;
          chainCalls.push({ url, odv1Key: hdrs.get('x-odv1-key'), body, status: 503 });
          return new Response(JSON.stringify({ ok: false, error: 'transient 503' }), { status: 503 });
        }
        const resp = await handleRequest(
          new Request(url, { method: init?.method || 'POST', headers: hdrs, body: init?.body }),
          p23RouterOpts,
        );
        chainCalls.push({ url, odv1Key: hdrs.get('x-odv1-key'), body, status: resp.status });
        return resp;
      }) as typeof fetch,
    };

    const startResp23 = await handleRequest(
      new Request('http://127.0.0.1:3000/api/debate/start', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-odv1-key': 'chain-secret-092',
          'x-forwarded-host': 'truth-app-dashboard.vercel.app',
          'x-forwarded-proto': 'https',
        },
        body: JSON.stringify({
          topic: 'Did Christ have a biological father?',
          defender: { engine: 'minimax4', profile: 'oracle' },
          challenger: { engine: 'spark', profile: 'plain' },
          auto_chain: true,
        }),
      }),
      p23RouterOpts,
    );
    const startJson23 = (await startResp23.json()) as Record<string, unknown>;
    const tok23 = String(startJson23.run_token || '');

    // Drain every recursively enqueued waitUntil task until the entire debate reaches DONE
    let drained = 0;
    while (drained < pendingTasks.length) {
      await pendingTasks[drained++];
    }

    const finalCp23 = await p23Mock.transports.checkpoints!.load(tok23);
    // Stale expected_stage idempotency check
    const staleResp23 = await handleRequest(
      new Request('https://truth-app-dashboard.vercel.app/api/debate/step', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-odv1-key': 'chain-secret-092' },
        body: JSON.stringify({ run_token: tok23, expected_stage: 'PRE_CHECKS', auto_chain: true, async: true }),
      }),
      p23RouterOpts,
    );
    const staleJson23 = (await staleResp23.json()) as Record<string, unknown>;

    check(
      'P6-23 (#1696/#1698 autonomous async self-chain) /api/debate/start chains via x-forwarded-host + x-odv1-key, survives transient 503 retry, completes to DONE, enforces expected_stage idempotency, emits metrics',
      startResp23.status === 202 &&
        startJson23.auto_chained === true &&
        finalCp23?.done === true &&
        finalCp23?.stage_cursor === 'DONE' &&
        chainCalls.length >= 15 &&
        chainCalls[0].status === 503 &&
        chainCalls[1].status === 202 &&
        chainCalls.every(
          c =>
            c.url === 'https://truth-app-dashboard.vercel.app/api/debate/step' &&
            c.odv1Key === 'chain-secret-092' &&
            c.body.async === true &&
            typeof c.body.expected_stage === 'string',
        ) &&
        staleResp23.status === 200 &&
        staleJson23.skipped === true &&
        staleJson23.reason === 'stage_already_advanced' &&
        metricLog.some(m => m.stage === 'INIT_SEATS' && m.outcome === 'ok') &&
        metricLog.some(m => m.stage === 'DONE' && m.outcome === 'skipped'),
      `chains=${chainCalls.length} done=${finalCp23?.done} stage=${finalCp23?.stage_cursor} staleSkip=${staleJson23.skipped} metrics=${metricLog.length}`,
    );
  }

  // P6-24: #1696/#1697 Omitted defender.fam/challenger.fam + mixed-case engine/profile resolves cleanly from model_catalog
  {
    const p24ObservedFams: Record<string, string> = {};
    const p24Mock = makeV18MockDb();
    const p24OrigLlm = p24Mock.transports.llm;
    p24Mock.transports.llm = {
      async call(req) {
        if (req.stage === 'ROUND_D1' || req.stage === 'ROUND_C1') {
          p24ObservedFams[req.stage] = `${req.seat}:${req.fam}:${req.model}`;
        }
        if (req.stage === 'ACCEPT_POSTURE') return { text: p19FullReply };
        if (req.stage === 'PANEL_JUDGING') {
          return {
            text: JSON.stringify({
              verdict_tag: 'HELD',
              defense_standing: 'SELF-SUPPORTED',
              challenge_standing: 'PROP-DEPENDENT',
              conceded_links: 0,
              challenger_conceded_links: 1,
              drv_items: [],
            }),
          };
        }
        return p24OrigLlm.call(req);
      },
    };
    const p24Fin = await runDebateToCompletion(
      createInitialCheckpoint({
        topic: 'Did Christ have a biological father?',
        defender: { engine: ' MiniMax4 ', profile: 'ORACLE' as 'oracle' },
        challenger: { engine: 'SPARK', profile: 'Plain' as 'plain' },
      }),
      p24Mock.transports,
    );
    check(
      'P6-24 (#1696/#1697 omitted fam + mixed-case normalization) resolves minimax4->openrouter & spark->meta from model_catalog and seats Roster v18 panel',
      p24Fin.done === true &&
        p24Fin.seats?.defender.seat === 'minimax4' &&
        p24Fin.seats?.defender.fam === 'openrouter' &&
        p24Fin.seats?.challenger.seat === 'spark' &&
        p24Fin.seats?.challenger.fam === 'meta' &&
        p24Fin.seats?.judges.map(j => j.seat).join(',') === 'qwen4max,sol,chatgpt' &&
        p24ObservedFams.ROUND_D1 === 'minimax4:openrouter:minimax/minimax-m4' &&
        p24ObservedFams.ROUND_C1 === 'spark:meta:meta-muse-spark',
      `D1=${p24ObservedFams.ROUND_D1} C1=${p24ObservedFams.ROUND_C1}`,
    );
  }

  // P6-25: #1696 Vercel VERCEL_DEFAULT_PROVIDER_TIMEOUT_MS = 720_000 + env override precedence
  {
    const tVercelDef = resolveDefaultProviderTimeoutMs({ VERCEL: '1' }, false);
    const tVercelEnv = resolveDefaultProviderTimeoutMs({ VERCEL: '1', VERCEL_PROVIDER_TIMEOUT_MS: '600000' }, false);
    const tEdgeEnv = resolveDefaultProviderTimeoutMs({ VERCEL: '1', EDGE_PROVIDER_TIMEOUT_MS: '450000' }, false);
    const tDeno = resolveDefaultProviderTimeoutMs({ VERCEL: undefined }, true);
    const tNode = resolveDefaultProviderTimeoutMs({ VERCEL: undefined }, false);
    check(
      'P6-25 (#1696 Vercel timeout) resolves 720000ms on VERCEL=1, respects VERCEL_PROVIDER_TIMEOUT_MS/EDGE_PROVIDER_TIMEOUT_MS overrides, preserves Deno 330000 & Node 1500000',
      VERCEL_DEFAULT_PROVIDER_TIMEOUT_MS === 720_000 &&
        tVercelDef === 720_000 &&
        tVercelEnv === 600_000 &&
        tEdgeEnv === 450_000 &&
        tDeno === 330_000 &&
        tNode === PROVIDER_TIMEOUT_MS,
      `vercel=${tVercelDef} vEnv=${tVercelEnv} eEnv=${tEdgeEnv} deno=${tDeno} node=${tNode}`,
    );
  }

  console.log(`\nPhase 6 Cutover Summary: ${passed} PASS, ${failed} FAIL`);
  if (failed > 0) process.exit(1);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
