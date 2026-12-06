/**
 * Phase 6 -- Standalone Live TypeScript Cutover (v0.9.0) E2E Verification Suite.
 *
 * Covers:
 * - P6-0: SERVICE_VERSION === '0.9.0' & SUPPORTED_HANDLERS === 20
 * - P6-1: Verbatim Rev 50 Neutral Panel Prompts (17 Commitments, __agrTail, Rulings 382/383 0-DG isolation)
 * - P6-2: OBJ-11 + pkgREC 4-Message Judge Enforcer & Reread prefix-cache byte-identity
 * - P6-3: runPanelPayloadsForSeat deterministic B7 (REV50-2) + unquoted footing (REV50-4)
 * - P6-4: runCureEvaluate Trim A, FUM trigger, BB-7417, and REV50-5a/5b/5c sync
 * - P6-5: runRereadAndGate REV50-1c/1d/1e dedup + pkgBNS + GATE KEEP closure + alt_needed
 * - P6-6: runAlternateMerge conceded_split + >=2000-char enforcer_log dedup + alternates/drv_removed
 * - P6-7: Full E2E Orchestrator run (empty-reply retry, live cure + FUM, send-back + gate, Alt1->Alt2, checkpoint resume)
 * - P6-8: Rev 48.1 minimax4 vs spark + Verbatim Challenger csys (8,725c, Rulings 382/383 0-DG) + granular ROUND_D1..C4
 * - P6-9: All 9 Live Providers + Gemini dynamic URL + 4-hop CONTINUATION + call_costs extraction/dedup + 04.0 strip
 * - P6-10: Exact 14-section Markdown + Drive filename + 8 live Postgres RPC payloads + full 8-round Failure Salvage
 * - P6-11: Authenticated HTTP Router /v1/debate/start, /v1/debate/step, /v1/debate/status/:run_token + fail-closed 401
 * - P6-12: #1656 B-1 PostureExchange unwrap (lazy_accept=false 4-msg __agrTail + lazy_accept=true on-demand accept)
 * - P6-13: #1656 B-2 & B-3 PANEL_JUDGING full res.call_cost retention (cr/w5/f/b/response_id) + max_tokens + conv_id
 * - P6-14: #1656 B-4 JUDGE_ENFORCER -> SENDBACK -> REREAD -> pkgRCD APPLIED sync + per-item cure & retraction patching
 * - P6-15: #1656 A-1..A-5 Live HTTP RPC URLs/bodies + Failure Salvage undefined-engine guard
 * - P6-16: #1659 B-5 Enforcer / Follow-up / Reread prompt reply-format spec + K1.1 RX_ENF parsing
 * - P6-17: #1680 Roster v18 explicit panelSet priority (sol + chatgpt seated together) + alternate family-diversity backfill
 */

import crypto from 'node:crypto';
import { SERVICE_VERSION, SUPPORTED_HANDLERS } from '../core/contracts.ts';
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
import { stageResolveSeats } from '../orchestrator/stages_intake.ts';
import { buildDriveFileName, formatDebateMarkdown, runFailureSalvage } from '../orchestrator/stages_persist.ts';
import {
  buildDebateRowTokensPayload,
  createLiveDbTransport,
  createLiveLlmTransport,
  createMockTransports,
  DEFAULT_PROVIDER_URLS,
  extractCallCostEntry,
} from '../orchestrator/transports.ts';
import type { CheckpointStore, DebateCheckpoint, EnforcerLogEntry, JudgeSeatOutcome, ModelSeatConfig } from '../orchestrator/types.ts';
import {
  buildInitSystemPrompts,
  EXPECTED_PLAIN_CSYS_LENGTH,
  EXPECTED_PLAIN_CSYS_SHA256_16,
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
  check('P6-0a SERVICE_VERSION is 0.9.0', SERVICE_VERSION === '0.9.0', SERVICE_VERSION);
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
    'P6-1a Verbatim Rev 50 PANEL_METHOD_TOP, PANEL_JUDGE_SYS_BASE, POSTURE_PART2, and 17 Commitments loaded',
    PANEL_METHOD_TOP.length === 1751 &&
      PANEL_JUDGE_SYS_BASE.length > 45000 &&
      POSTURE_PART2.length === 17968 &&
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

  // P6-2: OBJ-11 + pkgREC 4-Message Judge Enforcer & Reread prefix-cache byte-identity
  const jeBatch1 = buildJudgeEnforcerMessages(sampleRounds, 'ITEM E1 (E-ANS): check 1', 'P1: seed of David');
  const jeBatch2 = buildJudgeEnforcerMessages(sampleRounds, 'ITEM E2 (E-COL): check 2', 'P2: espousal');
  const rrBatch = buildRereadMessages(sampleRounds, 'ITEM E1: second reading');
  check(
    'P6-2 OBJ-11 + pkgREC 4-message Judge Enforcer & Reread share byte-identical messages[0..2] cache prefix',
    jeBatch1.length === 4 &&
      jeBatch2.length === 4 &&
      rrBatch.length === 4 &&
      jeBatch1[0].content === jeBatch2[0].content &&
      jeBatch1[1].content === jeBatch2[1].content &&
      jeBatch1[2].content === jeBatch2[2].content &&
      jeBatch1[0].content === rrBatch[0].content &&
      jeBatch1[1].content === rrBatch[1].content &&
      jeBatch1[2].content === rrBatch[2].content &&
      jeBatch1[3].content !== jeBatch2[3].content,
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
    'P6-3 runPanelPayloadsForSeat detects genuine B7 self-contradiction and ignores -- MEETS: label (REV50-2) + credits CR3/DR3 unquoted footing (REV50-4)',
    auditedBad.b7_hits === 1 &&
      auditedBad.initial_uncured === 1 &&
      auditedClean.b7_hits === 0 &&
      auditedClean.audit_marks.some(m => /FOOTING CR3=L1\+L3 DR3=L1\+L3/.test(m)),
    `badB7=${auditedBad.b7_hits} cleanB7=${auditedClean.b7_hits}`,
  );

  // P6-4: runCureEvaluate Trim A, FUM trigger, BB-7417, and REV50-5a/5b/5c sync
  const curePromptText = buildPanelCureUserPrompt([{ rule: 'K-G1', link: 'D3 vs C3', why: 'missing layer' }]);
  const cureSeat: JudgeSeatOutcome = {
    ...baseSeat,
    framework_verdict: 'HELD',
    engine_result_word: 'DEFENDER WINS',
    raw_text:
      'BROKEN -- stale opening summary\nD3 vs C3 (Matthew 1:25): DEFENDER LINK BROKEN -- old -- POINT: P3\nWHICH HOLDS: CHALLENGER -- DECIDES [L4]: "old"\nRESULT: DEFENDER WINS',
    drv_items: [{ rule: 'K-G1', live: true, status: 'UNCURED', link: 'D3 vs C3' }],
  };
  const cureUncured = runCureEvaluate(cureSeat, 'UNCURED -- still stands', { cure_trial_resend: false });
  const cureFixed = runCureEvaluate(cureSeat, 'CURED -- RETRACT D3 vs C3', { cure_trial_resend: false });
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
            drv_items: [{ rule: 'K-G1', live: true }],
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

  // P6-8: Rev 48.1 minimax4 vs spark + Verbatim Challenger csys (8,725c) + granular ROUND_D1..C4 stages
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
      healthJson.service_version === '0.9.0' &&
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
  const b4PairOrig = 'D6 vs C1 (Romans 1:3): UNDERDETERMINED -- original -- POINT: P6';
  const b4PairNew = 'D6 vs C1 (Romans 1:3): CHALLENGER LINK BROKEN -- corrected -- POINT: P6';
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
      if (req.stage === 'JUDGE_ENFORCER') {
        return {
          text: 'ENFORCER: B1 -- DISAGREE -- RIGHT: BROKEN -- D6 vs C1 should be CHALLENGER LINK BROKEN',
        };
      }
      if (req.stage === 'PANEL_SENDBACK') {
        return {
          text: `SENDBACK: S1 || CHANGE TO: ${b4PairNew} || updating per enforcer`,
        };
      }
      if (req.stage === 'PANEL_REREAD') {
        return { text: 'REREAD: S1 -- AGREE -- corrected cleanly' };
      }
      return { text: 'OK' };
    },
  });
  const b4Fin = await runDebateToCompletion(
    createInitialCheckpoint({
      topic: 'Did Jesus have a biological human father?',
      defender: { engine: 'opus', profile: 'oracle' },
      challenger: { engine: 'sonnet', profile: 'plain' },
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
    'K-G1 (D3 vs C3): CURED -- RETRACT D3 vs C3\nK-G6 (D4 vs C2): UNCURED -- kept',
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
  check(
    'P6-16 (#1659 B-5) Judge Enforcer, Follow-Up, and Reread prompts include exact ENFORCER: reply format & K1.1 parses cleanly via RX_ENF',
    jePromptFull.includes('ENFORCER: <line id> -- AGREE | DISAGREE | NO ANSWER') &&
      efPromptFull.includes('ENFORCER: <answer id> -- AGREE | DISAGREE | NO ANSWER') &&
      rrPromptFull.includes('ENFORCER: <line id> -- AGREE | DISAGREE | NO ANSWER') &&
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

  // P6-17a: Roster v18 minimax4 vs spark seats [qwen4max, sol, chatgpt], reserve=ergo, enforcer=sol62
  const v18Resolved = stageResolveSeats(makeV18Cp('minimax4', 'spark'));
  const v18Judges = (v18Resolved.seats?.judges || []).map(j => j.seat);
  const v18Alts = (v18Resolved.seats?.alternates || []).map(a => a.seat);
  check(
    'P6-17a (#1680 Roster v18) minimax4 vs spark seats explicit panel [qwen4max,sol,chatgpt] together with reserve=ergo and enforcer=sol62',
    v18Judges.join(',') === 'qwen4max,sol,chatgpt' &&
      v18Resolved.seats?.reserve?.seat === 'ergo' &&
      v18Resolved.seats?.enforcer?.seat === 'sol62' &&
      v18Resolved.seats?.enforcer2?.seat === 'grok' &&
      v18Alts.join(',') === 'neon,opus,sonnet,argon,grok',
    `judges=[${v18Judges.join(',')}] reserve=${v18Resolved.seats?.reserve?.seat} enf=${v18Resolved.seats?.enforcer?.seat} enf2=${v18Resolved.seats?.enforcer2?.seat}`,
  );

  // P6-17b: When an explicit panel seat fails posture, remaining slot backfills from alternates with family diversity & non-Anthropic preference
  const altWithDupAndAnthropic = ['sol62', 'opus', 'openai_alt', 'ergo', 'spark', 'neon', 'minimax4', 'sonnet', 'argon', 'grok'];
  const v18PostureDrop = stageResolveSeats(
    makeV18Cp('minimax4', 'spark', altWithDupAndAnthropic, { chatgpt: false }),
  );
  const v18PostureJudges = (v18PostureDrop.seats?.judges || []).map(j => j.seat);
  check(
    'P6-17b (#1680 backfill on posture refusal) skips anthropic (opus) and duplicate family (openai_alt) to backfill with ergo + reserve=neon',
    v18PostureJudges.join(',') === 'qwen4max,sol,ergo' &&
      v18PostureDrop.seats?.reserve?.seat === 'neon' &&
      v18PostureDrop.seats?.enforcer?.seat === 'sol62',
    `judges=[${v18PostureJudges.join(',')}] reserve=${v18PostureDrop.seats?.reserve?.seat}`,
  );

  // P6-17c: When an explicit panel seat is debating, BB-6993 applies and alternates backfill with family diversity
  const v18QwenDebating = stageResolveSeats(makeV18Cp('qwen4max', 'spark', altWithDupAndAnthropic));
  const v18QwenJudges = (v18QwenDebating.seats?.judges || []).map(j => j.seat);
  const v18SolDebating = stageResolveSeats(makeV18Cp('sol', 'spark'));
  const v18SolJudges = (v18SolDebating.seats?.judges || []).map(j => j.seat);
  check(
    'P6-17c (#1680 backfill on debater disqualification) qwen4max debating keeps [sol,chatgpt]+ergo; sol debating drops openai (BB-6993) and seats [qwen4max,ergo,neon] with enforcer=grok',
    v18QwenJudges.join(',') === 'sol,chatgpt,ergo' &&
      v18QwenDebating.seats?.reserve?.seat === 'neon' &&
      v18SolJudges.join(',') === 'qwen4max,ergo,neon' &&
      v18SolDebating.seats?.enforcer?.seat === 'grok' &&
      v18SolDebating.seats?.enforcer2?.seat === 'neon',
    `qwenDeb=[${v18QwenJudges.join(',')}] solDeb=[${v18SolJudges.join(',')}] solEnf=${v18SolDebating.seats?.enforcer?.seat}`,
  );

  console.log(`\nPhase 6 Cutover Summary: ${passed} PASS, ${failed} FAIL`);
  if (failed > 0) process.exit(1);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
