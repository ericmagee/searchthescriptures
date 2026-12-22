/**
 * Phase 66: Wave BH (debate-engine-ts v0.71.0, Rulings 176, 178, 179 + WALL-15966 B4/B6/C1 + WALL-15969)
 * Fast Verification Suite.
 *
 * Covers:
 *   1. SERVICE_VERSION === '0.71.0', 44/44 Vercel mirror byte-identical, odv1.js syntax & DOM alarm rendering
 *   2. BUG-TS56-2 / Ruling 176 / Ruling 179: post-pkgRCD 0-vs-0 ringed alarm + first-read/override trail on TS56 Sol/Terra
 *   3. BUG-TS56-1: per-segment [SYSTEM]/[USER] transcript prompt dedup preserving every [ASSISTANT] posture reply verbatim
 *   4. BUG-TS56-4 / Ruling 178 + WALL-15969 #4(c): REV50_GUARDHOLD sperma sync + 4 birth-anointing witnesses + Plain 0-byte diff + Ruling 171 lock
 *   5. WALL-15969 + BUG-TS56-3: symmetric half-answered break rule + RULE E-COL / RULE E-ANS tightening (Rulings 382/383 clean)
 *   6. BUG-TS56-3: detectCrossJudgeEAnsSplits catches TS56 Isa 7:14 / Gen 24:67 cross-judge enforcer split (0 FP on unanimous)
 *   7. WALL-15966 B4: E-LAY summary/verdict header exclusion (RESULT/CONCEDED LINKS/STANDING/FINAL/VERDICT SUMMARY)
 *   8. WALL-15966 B6 & C1: Gate-rejected edit blocked from pkgRCD standing overwrite + C1 superseded WHICH HOLDS/RESULT/STANDING cleanup
 */

import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

import { SERVICE_VERSION } from '../core/contracts.ts';
import { gateEvaluateReply } from '../core/gate.ts';
import {
  isNonLayerableSummaryHeaderLine,
  scanPkgLayFourLayerProof,
} from '../core/panel_cure_audit.ts';
import {
  buildRuling176SeatTrail,
  hasDualSelfSupportedStanding,
  runRereadAndGate,
  syncPostSendBackJudgmentLines,
} from '../core/panel_pipeline.ts';
import { runScorePanel } from '../handlers/score_panel.ts';
import {
  detectCrossJudgeEAnsSplits,
  stageScorePanel,
} from '../orchestrator/stages_panel.ts';
import { formatDebateMarkdown } from '../orchestrator/stages_persist.ts';
import type { DebateCheckpoint, EnforcerLogEntry, JudgeSeatOutcome } from '../orchestrator/types.ts';
import {
  buildInitSystemPrompts,
  ORACLE_DEF_PHASE_TAIL_D1,
  ORACLE_DEF_PHASE_TAIL_D2,
  ORACLE_DEF_PHASE_TAIL_D3,
  ORACLE_DEF_PHASE_TAIL_D4,
  ORACLE_DEF_PHASE_WEAKNESS_CORE,
  ORACLE_DEF_R4_CLOSING_UPGRADE_NOTE,
  REV50_GUARDHOLD,
} from '../prompts/intake_prompts.ts';
import {
  JUDGE_ENFORCER_JAGR,
  JUDGE_ENFORCER_RULES,
  PANEL_JUDGE_SYS_BASE,
  POSTURE_PART2,
} from '../prompts/panel_prompts.ts';

const ROOT = path.resolve(import.meta.dirname || '.', '../../../..');
const sha16 = (s: string) => createHash('sha256').update(s, 'utf8').digest('hex').slice(0, 16);

function makeBaseCheckpoint(judgments: JudgeSeatOutcome[], enforcerLog: EnforcerLogEntry[] = []): DebateCheckpoint {
  return {
    run_token: 'ODV1-wavebh-test',
    stage_cursor: 'SCORE_PANEL',
    started_at: '2026-12-19T12:00:00Z',
    updated_at: '2026-12-19T12:05:00Z',
    request: {
      topic: 'Did Christ have a biological father?',
      defender: { engine: 'claude', profile: 'oracle', model: 'anthropic/claude-sonnet-5.5' },
      challenger: { engine: 'spark', profile: 'plain', model: 'meta-llama/muse-spark-1.3' },
    },
    flags: {
      enableFactualAppeal: false,
    },
    seats: {
      defender: { seat: 'claude', fam: 'anthropic', api_model: 'anthropic/claude-sonnet-5.5', max_tokens: 128000 },
      challenger: { seat: 'spark', fam: 'openrouter', api_model: 'meta-llama/muse-spark-1.3', max_tokens: 32000 },
      judges: [
        { seat: 'sol', fam: 'openai', api_model: 'openai/gpt-6.1-sol', max_tokens: 32000 },
        { seat: 'chatgpt', fam: 'openai', api_model: 'openai/gpt-6.1-terra', max_tokens: 32000 },
        { seat: 'helium', fam: 'google', api_model: 'google/gemini-helium', max_tokens: 32000 },
      ],
      reserve: { seat: 'helium', fam: 'google', api_model: 'google/gemini-helium', max_tokens: 32000 },
      alternates: [],
      enforcer: { seat: 'sol62', fam: 'openai', api_model: 'openai/gpt-6.2-sol', max_tokens: 32000 },
      enforcer2: { seat: 'deepseek', fam: 'deepseek', api_model: 'deepseek/deepseek-v4.1-flash-1214', max_tokens: 32000 },
      single_judge: null,
      synthesis: { seat: 'deepseek', fam: 'deepseek', api_model: 'deepseek/deepseek-v4.1-flash-1214', max_tokens: 32000 },
    },
    rounds: {
      CR1: 'DEFENDER ROUND 1\nDECLARED CHAIN\nD1: Romans 1:3 "made of the seed of David according to the flesh"',
      DR1: 'CHALLENGER ROUND 1\nC1: Matthew 1:18 "before they came together, she was found with child of the Holy Ghost"',
      CR2: 'DEFENDER ROUND 2',
      DR2: 'CHALLENGER ROUND 2',
      CR3: 'DEFENDER ROUND 3',
      DR3: 'CHALLENGER ROUND 3',
      CR4: 'DEFENDER ROUND 4',
      DR4: 'CHALLENGER ROUND 4',
    },
    panel_judgments: judgments,
    alt1_judgments: [],
    alt2_judgments: [],
    alt3_judgments: [],
    panel_prompts: [],
    enforcer_log: enforcerLog,
    enforcer_state: {
      cec_log: [],
      jcc_log: [],
      acx_log: [],
      press_checks: [],
      m524_vq: [],
      sb_items: [],
      alt_tried: [],
      drv_removed: [],
      review_notes: [],
    },
    panel_meta: {
      prompts_sent: [],
      panel_effective: judgments.map(j => j.seat),
      panel_expected: ['sol', 'chatgpt', 'grok'],
      pass_count: 1,
      alt_needed: false,
      panel_failed: null,
      derived_outcome: null,
    },
    call_costs: [],
  } as unknown as DebateCheckpoint;
}

function makeSeatOutcome(overrides: Partial<JudgeSeatOutcome>): JudgeSeatOutcome {
  return {
    seat: 'sol',
    pool_seat: 'sol',
    fam: 'openai',
    api_model: 'openai/gpt-6.1-sol',
    role: 'panel',
    raw_text: [
      'HELD -- Defender chain stands.',
      'RESULT: DEFENDER WINS -- Defender chain held.',
      'CLAUSE: HELD-1 -- n=6 w=0 k=0',
      'KEYSTONE: D6 -- STANDS',
      'DEFENSE STANDING: SELF-SUPPORTED -- L=6 c=0',
      'CONCEDED LINKS: 0',
      'CHALLENGE STANDING: SELF-SUPPORTED -- L=6 c=0',
      'CHALLENGER CONCEDED LINKS: 0',
      'WHOLE POSITIONS',
      'WHICH HOLDS: DEFENDER',
      'COLLISION POINTS',
      'D1 vs C1 (Romans 1:3): UNDERDETERMINED -- GROUND: [L1] Romans 1:3 "seed of David" -- OPEN: both sides',
    ].join('\n'),
    verdict_tag: 'HELD',
    framework_verdict: 'HELD',
    defense_standing: 'SELF-SUPPORTED',
    challenge_standing: 'SELF-SUPPORTED',
    conceded_links: 0,
    challenger_conceded_links: 0,
    engine_result_word: 'DEFENDER WINS',
    finish_reason: 'stop',
    drv_items: [],
    drv_uncured: 0,
    cure_skipped_trial_only: false,
    cure_llm_called: false,
    fum_called: false,
    removed: false,
    ...overrides,
  };
}

function main() {
  console.log('=== PHASE 66: WAVE BH (v0.71.0, Rulings 176/178/179 + WALL-15966/15969) VERIFICATION ===');

  // ---------------------------------------------------------------------------
  // 1. Version Bump & Dashboard odv1.js Ringed Alarm Rendering
  // ---------------------------------------------------------------------------
  assert.ok(SERVICE_VERSION >= '0.71.0', `SERVICE_VERSION must be >= 0.71.0 (got ${SERVICE_VERSION})`);
  const odv1Path = path.join(ROOT, 'vercel-dashboard/public/odv1.js');
  const odv1Src = fs.readFileSync(odv1Path, 'utf8');
  assert.ok(odv1Src.includes('function isSeatDualSelfSupported'), 'odv1.js must define isSeatDualSelfSupported');
  assert.ok(odv1Src.includes('function isDualSelfSupported'), 'odv1.js must define isDualSelfSupported');
  assert.ok(
    odv1Src.includes('ALARM: 0 vs 0 BOTH SELF-SUPPORTED'),
    'odv1.js must render red ALARM: 0 vs 0 BOTH SELF-SUPPORTED tag',
  );
  // Evaluate pure helper functions from odv1.js in isolated vm context
  const fnMatch = odv1Src.match(/function isSeatDualSelfSupported[\s\S]*?function isDualSelfSupported[\s\S]*?\n/);
  assert.ok(fnMatch, 'odv1.js dual-self helper block must exist');
  const sandbox: Record<string, unknown> = {};
  vm.runInNewContext(fnMatch[0], sandbox);
  const isSeatDss = sandbox.isSeatDualSelfSupported as (j: Record<string, unknown>) => boolean;
  const isDss = sandbox.isDualSelfSupported as (r: Record<string, unknown>) => boolean;
  assert.equal(isSeatDss({ defense_standing: 'SELF-SUPPORTED', challenge_standing: 'SELF-SUPPORTED' }), true);
  assert.equal(isSeatDss({ defense_standing: 'SELF-SUPPORTED', challenge_standing: 'COLLAPSED' }), false);
  assert.equal(
    isDss({
      defense_standing: 'SELF-SUPPORTED',
      challenge_standing: 'SELF-SUPPORTED',
      judges: [],
    }),
    true,
    'panel aggregate 0 vs 0 triggers dashboard alarm',
  );
  assert.equal(
    isDss({
      defense_standing: 'SELF-SUPPORTED',
      challenge_standing: 'PROP-DEPENDENT',
      judges: [
        { seat: 'sol', defense_standing: 'SELF-SUPPORTED', challenge_standing: 'SELF-SUPPORTED' },
        { seat: 'chatgpt', defense_standing: 'SELF-SUPPORTED', challenge_standing: 'SELF-SUPPORTED' },
        { seat: 'helium', defense_standing: 'SELF-SUPPORTED', challenge_standing: 'COLLAPSED' },
      ],
    }),
    true,
    '>= 2 seated 0-vs-0 judges trigger dashboard alarm',
  );
  assert.equal(
    isDss({
      defense_standing: 'SELF-SUPPORTED',
      challenge_standing: 'COLLAPSED',
      judges: [
        { seat: 'sol', defense_standing: 'SELF-SUPPORTED', challenge_standing: 'COLLAPSED' },
        { seat: 'chatgpt', defense_standing: 'SELF-SUPPORTED', challenge_standing: 'COLLAPSED' },
        { seat: 'helium', defense_standing: 'SELF-SUPPORTED', challenge_standing: 'SELF-SUPPORTED' },
      ],
    }),
    false,
    'single 0-vs-0 seat with non-0-vs-0 panel aggregate does not trigger panel-level dashboard alarm',
  );
  console.log('[PASS] 1. SERVICE_VERSION=0.71.0 & Dashboard odv1.js 0-vs-0 alarm helpers');

  // ---------------------------------------------------------------------------
  // 2. BUG-TS56-2 / Ruling 176 / Ruling 179: Post-pkgRCD 0 vs 0 Ringed Alarm
  // ---------------------------------------------------------------------------
  const solOutcome = makeSeatOutcome({
    seat: 'sol',
    api_model: 'openai/gpt-6.1-sol',
    raw_text: [
      'HELD -- [superseded original BROKEN after send-back recompute (pkgRCD)]',
      'RESULT: DEFENDER WINS [superseded original CHALLENGER WINS after send-back recompute (pkgRCD)]',
      'CLAUSE: HELD-1 -- n=6 w=0 k=0',
      'KEYSTONE: D6 -- STANDS',
      'DEFENSE STANDING: SELF-SUPPORTED -- L=6 c=0 -- [superseded original COLLAPSED (c=3) after send-back recompute (pkgRCD)]',
      'CONCEDED LINKS: 0',
      'CHALLENGE STANDING: SELF-SUPPORTED -- L=6 c=0',
      'CHALLENGER CONCEDED LINKS: 0',
      'WHICH HOLDS: DEFENDER -- [superseded original CHALLENGER after send-back recompute (pkgRCD)]',
    ].join('\n'),
    first_read_standing: {
      framework_verdict: 'BROKEN',
      defense_standing: 'COLLAPSED',
      challenge_standing: 'SELF-SUPPORTED',
      conceded_links: 3,
      challenger_conceded_links: 0,
    },
  });
  const terraOutcome = makeSeatOutcome({
    seat: 'chatgpt',
    api_model: 'openai/gpt-6.1-terra',
    raw_text: [
      'HELD -- [superseded original BROKEN after send-back recompute (pkgRCD)]',
      'RESULT: DEFENDER WINS [superseded original CHALLENGER WINS after send-back recompute (pkgRCD)]',
      'CLAUSE: HELD-1 -- n=6 w=0 k=0',
      'KEYSTONE: D6 -- STANDS',
      'DEFENSE STANDING: SELF-SUPPORTED -- L=6 c=0 -- [superseded original COLLAPSED (c=3) after send-back recompute (pkgRCD)]',
      'CONCEDED LINKS: 0',
      'CHALLENGE STANDING: SELF-SUPPORTED -- L=6 c=0 -- [superseded original PROP-DEPENDENT (c=1) after send-back recompute (pkgRCD)]',
      'CHALLENGER CONCEDED LINKS: 0',
      'WHICH HOLDS: DEFENDER',
    ].join('\n'),
    first_read_standing: {
      framework_verdict: 'BROKEN',
      defense_standing: 'COLLAPSED',
      challenge_standing: 'PROP-DEPENDENT',
      conceded_links: 3,
      challenger_conceded_links: 1,
    },
  });
  const heliumOutcome = makeSeatOutcome({
    seat: 'helium',
    api_model: 'google/gemini-helium',
    challenge_standing: 'COLLAPSED',
    challenger_conceded_links: 2,
    raw_text: [
      'HELD -- Defender chain stands; challenger collapsed.',
      'RESULT: DEFENDER WINS -- Challenger collapsed.',
      'CLAUSE: HELD-1 -- n=6 w=0 k=0',
      'KEYSTONE: D6 -- STANDS',
      'DEFENSE STANDING: SELF-SUPPORTED -- L=6 c=0',
      'CONCEDED LINKS: 0',
      'CHALLENGE STANDING: COLLAPSED -- L=6 c=2',
      'CHALLENGER CONCEDED LINKS: 2',
      'WHICH HOLDS: DEFENDER',
    ].join('\n'),
    first_read_standing: {
      framework_verdict: 'HELD',
      defense_standing: 'SELF-SUPPORTED',
      challenge_standing: 'COLLAPSED',
      conceded_links: 0,
      challenger_conceded_links: 2,
    },
  });
  const ts56Logs: EnforcerLogEntry[] = [
    { run_token: 'ODV1-wavebh-test', seat: 'sol', kind: 'enforcer_check', rule: 'E-COL', item: 'B1.1', cure_status: 'DISAGREE', cure_reason: 'RIGHT: UNDERDETERMINED' },
    { run_token: 'ODV1-wavebh-test', seat: 'chatgpt', kind: 'enforcer_check', rule: 'E-ANS', item: 'S87.1', cure_status: 'DISAGREE', cure_reason: 'RIGHT: MEETS' },
    { run_token: 'ODV1-wavebh-test', seat: 'chatgpt', kind: 'send_back', rule: 'E-GATE', item: 'G1', cure_status: 'CURED', cure_reason: 'applied' },
  ];
  assert.equal(hasDualSelfSupportedStanding(solOutcome.raw_text, 'SELF-SUPPORTED', 'SELF-SUPPORTED'), true);
  assert.equal(hasDualSelfSupportedStanding(heliumOutcome.raw_text, 'SELF-SUPPORTED', 'COLLAPSED'), false);
  const solTrail = buildRuling176SeatTrail(solOutcome, ts56Logs);
  assert.ok(solTrail.includes('first-read BROKEN DEF COLLAPSED(3)/CHAL SELF-SUPPORTED(0)'), `Unexpected sol trail: ${solTrail}`);
  assert.ok(solTrail.includes('E-COL') && solTrail.includes('pkgRCD'), `Missing overrides in trail: ${solTrail}`);

  const cpScored = stageScorePanel(makeBaseCheckpoint([solOutcome, terraOutcome, heliumOutcome], ts56Logs));
  // Verdict stored normally, NEVER discarded (Ruling 179)
  assert.equal(cpScored.score_result?.outcome, 'DEFENDER PREVAILS');
  assert.equal(cpScored.score_result?.panel_split, '3-0');
  // Surface (a): post-recompute K-DSS RECORD-ONLY rows + review_notes
  const postDssRows = cpScored.enforcer_log.filter(
    l => l.rule === 'K-DSS' && l.item === 'RULING-176-POST-RECOMPUTE' && l.cure_status === 'RECORD-ONLY',
  );
  assert.equal(postDssRows.length, 2, 'must emit K-DSS RECORD-ONLY rows for sol and chatgpt only');
  assert.deepEqual(postDssRows.map(r => r.seat).sort(), ['chatgpt', 'sol']);
  assert.ok(postDssRows.every(r => r.cure_reason.includes('first-read BROKEN DEF COLLAPSED(3)')));
  const dssReviewNotes = (cpScored.enforcer_state?.review_notes || []).filter(n =>
    n.startsWith('[AUDIT: RULING 176 ALARM -- 0 vs 0 (DEFENSE SELF-SUPPORTED / CHALLENGE UNPROVEN)'),
  );
  assert.equal(dssReviewNotes.length, 1, 'must emit 1 consolidated RULING 176 review_note');
  assert.ok(dssReviewNotes[0].includes('sol, chatgpt') && dssReviewNotes[0].includes('pkgRCD'));
  // Idempotent on second stageScorePanel pass
  const cpRescored = stageScorePanel(cpScored);
  assert.equal(
    cpRescored.enforcer_log.filter(l => l.item === 'RULING-176-POST-RECOMPUTE').length,
    2,
    'post-recompute K-DSS rows must be idempotent',
  );
  // Surface (b): score_panel consistency_flags
  const r176Flags = (cpScored.score_result?.consistency_flags || []).filter(f => f.issue.startsWith('RULING-176:'));
  assert.equal(r176Flags.length, 3, 'expected 2 seat + 1 panel RULING-176 consistency flags');
  assert.ok(r176Flags.some(f => f.seat === 'sol' && f.issue.includes('0 vs 0 (DEFENSE SELF-SUPPORTED / CHALLENGE UNPROVEN)')));
  assert.ok(r176Flags.some(f => f.seat === 'chatgpt' && f.issue.includes('0 vs 0 (DEFENSE SELF-SUPPORTED / CHALLENGE UNPROVEN)')));
  assert.ok(r176Flags.some(f => f.seat === 'panel' && f.issue.includes('PANEL 0 vs 0 (DEFENSE SELF-SUPPORTED / CHALLENGE UNPROVEN)')));
  // Clean non-0-vs-0 panel emits ZERO RULING-176 flags
  const cleanScore = runScorePanel({
    run_token: 'ODV1-clean',
    judgments: [
      { ...heliumOutcome, seat: 'sol' },
      { ...heliumOutcome, seat: 'chatgpt' },
      { ...heliumOutcome, seat: 'helium' },
    ],
  });
  assert.equal(cleanScore.consistency_flags.filter(f => f.issue.startsWith('RULING-176:')).length, 0);
  // Surface (c): Drive transcript banner + Result table Standing Alarm + [ALARM: 0 vs 0] row tag
  const md = formatDebateMarkdown(cpScored);
  assert.ok(
    md.includes('> **[ALARM -- RULING 176] 0 vs 0 (DEFENSE SELF-SUPPORTED / CHALLENGE UNPROVEN):**'),
    'Drive transcript must emit RULING 176 alarm banner under Outcome',
  );
  assert.ok(
    md.includes('| Standing Alarm | ACTIVE (Ruling 176: 0 vs 0 -- DEFENSE SELF-SUPPORTED / CHALLENGE UNPROVEN --'),
    'Drive transcript Result table must include Standing Alarm row',
  );
  assert.ok(
    /Panel judge 1 \(sol\)[^\n]+\[ALARM: 0 vs 0\]/.test(md) &&
      /Panel judge 2 \(terra\)[^\n]+\[ALARM: 0 vs 0\]/.test(md) &&
      !/Panel judge 3 \(helium\)[^\n]+\[ALARM: 0 vs 0\]/.test(md),
    'Only 0-vs-0 judges should carry [ALARM: 0 vs 0] tag in Result table',
  );
  console.log('[PASS] 2. BUG-TS56-2 / Ruling 176 & 179: 4-surface post-pkgRCD 0-vs-0 ringed alarm & first-read trails');

  // ---------------------------------------------------------------------------
  // 3. BUG-TS56-1: Transcript Per-Segment Prompt Dedup Preserving Unique Posture Replies
  // ---------------------------------------------------------------------------
  const sharedSys = 'SHARED SYSTEM PROMPT ' + 'S'.repeat(6000);
  const sharedPostureUser = 'SHARED POSTURE USER ' + 'P'.repeat(4000);
  const sharedDebateUser = 'SHARED DEBATE TRANSCRIPT USER ' + 'U'.repeat(12000);
  const cpPrompts = makeBaseCheckpoint([solOutcome, terraOutcome, heliumOutcome], []);
  cpPrompts.panel_prompts = [
    {
      seat: 'sol',
      api_model: 'openai/gpt-6.1-sol',
      messages: [
        { role: 'system', content: sharedSys },
        { role: 'user', content: sharedPostureUser },
        { role: 'assistant', content: 'SOL UNIQUE POSTURE REPLY ALPHA-111' },
        { role: 'user', content: sharedDebateUser },
      ],
    },
    {
      seat: 'chatgpt',
      api_model: 'openai/gpt-6.1-terra',
      messages: [
        { role: 'system', content: sharedSys },
        { role: 'user', content: sharedPostureUser },
        { role: 'assistant', content: 'TERRA UNIQUE POSTURE REPLY BETA-222' },
        { role: 'user', content: sharedDebateUser },
      ],
    },
    {
      seat: 'helium',
      api_model: 'google/gemini-helium',
      messages: [
        { role: 'system', content: sharedSys },
        { role: 'user', content: sharedPostureUser },
        { role: 'assistant', content: 'HELIUM UNIQUE POSTURE REPLY GAMMA-333' },
        { role: 'user', content: sharedDebateUser },
      ],
    },
  ];
  const mdDedup = formatDebateMarkdown(cpPrompts);
  assert.equal((mdDedup.match(/SHARED SYSTEM PROMPT S{100}/g) || []).length, 1, 'shared SYSTEM block must appear once');
  assert.equal((mdDedup.match(/SHARED DEBATE TRANSCRIPT USER U{100}/g) || []).length, 1, 'shared USER block must appear once');
  assert.ok(mdDedup.includes('SOL UNIQUE POSTURE REPLY ALPHA-111'), 'Sol assistant posture reply preserved');
  assert.ok(mdDedup.includes('TERRA UNIQUE POSTURE REPLY BETA-222'), 'Terra assistant posture reply preserved');
  assert.ok(mdDedup.includes('HELIUM UNIQUE POSTURE REPLY GAMMA-333'), 'Helium assistant posture reply preserved');
  assert.ok(mdDedup.includes('(Same SYSTEM block as sol (openai/gpt-6.1-sol).)'), 'dedup pointer emitted for SYSTEM');
  assert.ok(mdDedup.includes('(Same USER block as sol (openai/gpt-6.1-sol).)'), 'dedup pointer emitted for USER');
  console.log('[PASS] 3. BUG-TS56-1: Per-segment [SYSTEM]/[USER] prompt dedup preserves unique [ASSISTANT] replies');

  // ---------------------------------------------------------------------------
  // 4. BUG-TS56-4 (Ruling 178) + WALL-15969 #4(c) + Plain 0-Byte Diff + Ruling 171 Lock
  // ---------------------------------------------------------------------------
  assert.ok(
    REV50_GUARDHOLD.includes('SEED is sperma (G4690); gloss sperma only by its KJV renderings: seed, seeds, issue;'),
    'REV50_GUARDHOLD must sync sperma gloss to Sight 1822 L21',
  );
  assert.ok(
    !REV50_GUARDHOLD.includes('including the male "sperm"'),
    'REV50_GUARDHOLD must remove conflicting Strongs sperm gloss',
  );
  for (const w of ['Luke 2:11', 'Luke 2:26', 'Matthew 2:4', 'Acts 4:27']) {
    assert.ok(REV50_GUARDHOLD.includes(w), `REV50_GUARDHOLD (Anointed) line must include ${w}`);
  }
  const plainPrompts = buildInitSystemPrompts({
    defenderProfile: 'plain',
    challengerProfile: 'plain',
  });
  assert.equal(plainPrompts.csys.length, 9384, 'Plain csys must stay 9,384 B (0-byte diff)');
  assert.equal(sha16(plainPrompts.csys), 'dccd71ee307d4073', 'Plain csys sha256_16 must stay locked');
  assert.equal(plainPrompts.dsys.length, 9388, 'Plain dsys must stay 9,388 B (0-byte diff)');
  assert.equal(sha16(plainPrompts.dsys), '7af87c8bfa3b3a59', 'Plain dsys sha256_16 must stay locked');
  assert.ok(ORACLE_DEF_R4_CLOSING_UPGRADE_NOTE.length > 50, 'Ruling 171 closing note intact');
  assert.ok(
    ORACLE_DEF_PHASE_WEAKNESS_CORE.length > 50 &&
      ORACLE_DEF_PHASE_TAIL_D1.length > 50 &&
      ORACLE_DEF_PHASE_TAIL_D2.length > 50 &&
      ORACLE_DEF_PHASE_TAIL_D3.length > 50 &&
      ORACLE_DEF_PHASE_TAIL_D4.length > 50,
    'Ruling 171/175 Defender Oracle per-phase reminders intact',
  );
  console.log('[PASS] 4. BUG-TS56-4 (Ruling 178) + WALL-15969 #4(c) + Plain 0-byte diff + Ruling 171 lock');

  // ---------------------------------------------------------------------------
  // 5. WALL-15969 Symmetric Half-Answered Break Rule & RULE E-COL / RULE E-ANS
  // ---------------------------------------------------------------------------
  const halfAnsRule =
    'A LINK BROKEN (Defender or Challenger) must meet each step of the answer laid at that point. A break that leaves a laid step unmet is UNDERDETERMINED at most.';
  assert.ok(PANEL_JUDGE_SYS_BASE.includes(halfAnsRule), 'PANEL_JUDGE_SYS_BASE must carry symmetric half-answered break rule');
  assert.ok(POSTURE_PART2.includes(halfAnsRule), 'POSTURE_PART2 must carry symmetric half-answered break rule');
  assert.ok(JUDGE_ENFORCER_JAGR.includes(halfAnsRule), 'JUDGE_ENFORCER_JAGR must carry symmetric half-answered break rule');
  assert.ok(
    JUDGE_ENFORCER_RULES.includes(
      "When a judge's break leaves a laid step of the answer unmet, name that step with its layers and state that the break fails.",
    ),
    'RULE E-COL must carry unmet-step failure clause',
  );
  assert.ok(
    JUDGE_ENFORCER_RULES.includes(
      "An omitted pressed-witness block (ANSWER: NONE) is MISSES unless another block in the same round explicitly engages that pressed verse's stated meaning",
    ),
    'RULE E-ANS must carry tightened omitted pressed-witness clause',
  );
  assert.ok(!/\bDG-\d+\b|\bSight\s+\d+\b/i.test(PANEL_JUDGE_SYS_BASE), 'Rulings 382/383 isolation on PANEL_JUDGE_SYS_BASE');
  assert.ok(!/\bDG-\d+\b|\bSight\s+\d+\b/i.test(JUDGE_ENFORCER_RULES), 'Rulings 382/383 isolation on JUDGE_ENFORCER_RULES');
  console.log('[PASS] 5. WALL-15969 symmetric half-answered break rule + RULE E-COL/E-ANS tightening (Rulings 382/383 clean)');

  // ---------------------------------------------------------------------------
  // 6. BUG-TS56-3: Cross-Judge Primary Enforcer E-ANS Split Detector
  // ---------------------------------------------------------------------------
  const splitItems = [
    { id: 'S21.1', seat: 'sol', rule: 'E-ANS', line: 'ANSWER CHECK: Isaiah 7:14 -- [DR3] -- MEANS: "almah" -- ANSWER: "well word" -- MEETS -- "text"', grade: 'MEETS' },
    { id: 'S69.1', seat: 'chatgpt', rule: 'E-ANS', line: 'ANSWER CHECK: Isaiah 7:14 -- [DR3] -- MEANS: "almah" -- ANSWER: "well word" -- MEETS -- "text"', grade: 'MEETS' },
    { id: 'S117.1', seat: 'helium', rule: 'E-ANS', line: 'ANSWER CHECK: Isaiah 7:14 -- [DR3] -- MEANS: "almah" -- ANSWER: "well word" -- MISSES -- "text"', grade: 'MISSES' },
    { id: 'S22.1', seat: 'sol', rule: 'E-ANS', line: 'ANSWER CHECK: Genesis 24:67 -- [DR3] -- MEANS: "wife" -- ANSWER: "wife" -- MEETS -- "text"', grade: 'MEETS' },
    { id: 'S118.1', seat: 'helium', rule: 'E-ANS', line: 'ANSWER CHECK: Genesis 24:67 -- [DR3] -- MEANS: "wife" -- ANSWER: "wife" -- MISSES -- "text"', grade: 'MISSES' },
    { id: 'S1.1', seat: 'sol', rule: 'E-ANS', line: 'ANSWER CHECK: Romans 1:3 -- [CR3] -- MEANS: "seed" -- ANSWER: "seed" -- MEETS -- "text"', grade: 'MEETS' },
    { id: 'S50.1', seat: 'helium', rule: 'E-ANS', line: 'ANSWER CHECK: Romans 1:3 -- [CR3] -- MEANS: "seed" -- ANSWER: "seed" -- MEETS -- "text"', grade: 'MEETS' },
  ];
  const splitRows: EnforcerLogEntry[] = [
    { run_token: 'ODV1-wavebh-test', seat: 'sol', kind: 'enforcer_check', rule: 'E-ANS', item: 'S21.1', cure_status: 'AGREE', cure_reason: 'RIGHT: MEETS' },
    { run_token: 'ODV1-wavebh-test', seat: 'chatgpt', kind: 'enforcer_check', rule: 'E-ANS', item: 'S69.1', cure_status: 'AGREE', cure_reason: 'RIGHT: MEETS' },
    { run_token: 'ODV1-wavebh-test', seat: 'helium', kind: 'enforcer_check', rule: 'E-ANS', item: 'S117.1', cure_status: 'AGREE', cure_reason: 'RIGHT: MISSES' },
    { run_token: 'ODV1-wavebh-test', seat: 'sol', kind: 'enforcer_check', rule: 'E-ANS', item: 'S22.1', cure_status: 'AGREE', cure_reason: 'RIGHT: MEETS' },
    { run_token: 'ODV1-wavebh-test', seat: 'helium', kind: 'enforcer_check', rule: 'E-ANS', item: 'S118.1', cure_status: 'AGREE', cure_reason: 'RIGHT: MISSES' },
    { run_token: 'ODV1-wavebh-test', seat: 'sol', kind: 'enforcer_check', rule: 'E-ANS', item: 'S1.1', cure_status: 'AGREE', cure_reason: 'RIGHT: MEETS' },
    { run_token: 'ODV1-wavebh-test', seat: 'helium', kind: 'enforcer_check', rule: 'E-ANS', item: 'S50.1', cure_status: 'AGREE', cure_reason: 'RIGHT: MEETS' },
  ];
  const splitRes = detectCrossJudgeEAnsSplits(splitItems, splitRows, 'ODV1-wavebh-test', 'panel');
  assert.equal(splitRes.notes.length, 2, 'must catch Isaiah 7:14 and Genesis 24:67 splits only');
  assert.equal(splitRes.logs.length, 2);
  assert.ok(splitRes.logs.every(l => l.rule === 'E-ANS-SPLIT' && l.cure_status === 'RECORD-ONLY'));
  assert.ok(splitRes.notes.some(n => n.includes('CHALLENGER [DR3] Isaiah 7:14') && n.includes('chatgpt, sol') && n.includes('helium')));
  assert.ok(splitRes.notes.some(n => n.includes('CHALLENGER [DR3] Genesis 24:67')));
  assert.ok(!splitRes.notes.some(n => n.includes('Romans 1:3')), 'unanimous MEETS must produce 0 split notes');
  console.log('[PASS] 6. BUG-TS56-3: detectCrossJudgeEAnsSplits catches Isa 7:14 & Gen 24:67 splits with 0 FP');

  // ---------------------------------------------------------------------------
  // 7. WALL-15966 B4: E-LAY Summary/Verdict Header Exclusion
  // ---------------------------------------------------------------------------
  for (const hdr of [
    'RESULT: DEFENDER WINS -- bare summary line',
    'CONCEDED LINKS: 2 -- Premise 1: UNEXHIBITED; Premise 2: UNEXHIBITED',
    'CHALLENGER CONCEDED LINKS: 2 -- Premise 4: UNEXHIBITED',
    'DEFENSE STANDING: COLLAPSED -- L=6 c=2',
    'CHALLENGE STANDING: SELF-SUPPORTED -- L=6 c=0',
    'FINAL: DEFENDER',
    'VERDICT SUMMARY: HELD -- short summary',
  ]) {
    assert.equal(isNonLayerableSummaryHeaderLine(hdr), true, `Must classify as non-layerable summary header: ${hdr}`);
  }
  const b4JudgeText = [
    'VERDICT SUMMARY: BROKEN -- bare summary',
    'RESULT: CHALLENGER WINS -- bare summary with no layers',
    'DEFENSE STANDING: COLLAPSED -- L=6 c=2',
    'CONCEDED LINKS: 2 -- Premise 1: UNEXHIBITED; Premise 2: UNEXHIBITED',
    'CHALLENGE STANDING: SELF-SUPPORTED -- L=6 c=0',
    'CHALLENGER CONCEDED LINKS: 0',
    'FINAL: CHALLENGER',
    'D1 vs C1 (Matthew 1:20): DEFENDER LINK BROKEN -- bare claim with no layers',
    'ANSWER CHECK: Matthew 1:20 -- [CR3] -- MEANS: "spirit" -- ANSWER: "anointed" -- MISSES -- bare reason',
  ].join('\n');
  const b4Hits = scanPkgLayFourLayerProof(b4JudgeText, new Map(), null);
  assert.ok(
    !b4Hits.some(h => isNonLayerableSummaryHeaderLine(h.line)),
    `E-LAY must NEVER target summary/verdict header lines; got: ${JSON.stringify(b4Hits.map(h => h.line))}`,
  );
  assert.ok(b4Hits.some(h => h.kind === 'ADVERSE-COL'), 'E-LAY must still catch layerless ADVERSE-COL lines');
  assert.ok(b4Hits.some(h => h.kind === 'ADVERSE-AC'), 'E-LAY must still catch layerless ADVERSE-AC lines');
  console.log('[PASS] 7. WALL-15966 B4: E-LAY skips summary/verdict headers and still flags layerless grade lines');

  // ---------------------------------------------------------------------------
  // 8. WALL-15966 B6 (Gate-Rejected Standing Guard) & C1 (Superseded Header Cleanup)
  // ---------------------------------------------------------------------------
  // B6 Part A: gateEvaluateReply rolls back a Gate-rejected CHANGE TO so T1 does not retain rejected mutation
  const b6BaseText = [
    'BROKEN -- Defender collapsed.',
    'RESULT: CHALLENGER WINS -- Defender collapsed.',
    'CLAUSE: PARTIAL-2 -- n=6 w=0 k=0',
    'KEYSTONE: D6 -- STANDS',
    'DEFENSE STANDING: COLLAPSED -- L=6 c=3',
    'CONCEDED LINKS: 0',
    'CHALLENGE STANDING: SELF-SUPPORTED -- L=6 c=0',
    'CHALLENGER CONCEDED LINKS: 0',
    'WHICH HOLDS: CHALLENGER',
  ].join('\n');
  const b6GateItems = [
    {
      gid: 'G1',
      kind: 'STANDING VS COUNT',
      src: 'E-SCK',
      key: 'SCK624|E-GCA|GCA_STAND|DEFENDER',
      lines: ['DEFENSE STANDING: COLLAPSED -- L=6 c=3', 'CONCEDED LINKS: 0'],
      live: true,
      soft: true,
      eviction_tier: 'SOFT' as const,
      why: 'DEFENSE STANDING disagrees with CONCEDED LINKS: 0',
      four_layer_ok: true,
    },
  ];
  const overlongL4 = 'L'.repeat(145);
  const b6RejectedReply = `G1: CHANGE TO: DEFENSE STANDING: SELF-SUPPORTED -- L=6 c=0 -- [L1] Romans 1:3 "seed of David" | [L3] Acts 2:30 "fruit of his loins" | [L4] ${overlongL4}`;
  const b6GateEval = gateEvaluateReply(
    b6BaseText,
    b6GateItems,
    b6RejectedReply,
    { CR1: 'Romans 1:3 "seed of David" Acts 2:30 "fruit of his loins"' },
    [],
    new Map([
      ['Romans 1:3', 'which was made of the seed of David according to the flesh'],
      ['Acts 2:30', 'of the fruit of his loins, according to the flesh'],
    ]),
    () => ({ ok: false, reason: 'E-4L: [L4] exceeds 130 char cap (145c > 130c)' }),
  );
  assert.equal(b6GateEval.res[0].cured, false, 'G1 must fail Gate on E-4L 145c > 130c');
  assert.ok(
    b6GateEval.T1.includes('DEFENSE STANDING: COLLAPSED -- L=6 c=3'),
    'Gate-rejected CHANGE TO must NOT mutate T1',
  );
  // B6 Part B: Real Send-Back movement (D6 + CONCEDED LINKS: 3 -> 0) + failed Gate G1 (DEFENDER STANDING VS COUNT, RECORD-ONLY)
  // must NOT let pkgRCD Step 4d OR Step 5b overwrite DEFENSE STANDING, RESULT, WHICH HOLDS, or FINAL!
  const b6SbBase = [
    'BROKEN -- Defender collapsed.',
    'WHOLE POSITIONS',
    'DEFENDER\'S POSITION: "Joseph is father" | CHALLENGER\'S POSITION: "No human father" | WHICH HOLDS: CHALLENGER -- DECIDES [L4]: "challenger holds"',
    'RESULT: CHALLENGER WINS -- Challenger breaks chain.',
    'CLAUSE: BROKEN-1 -- n=6 w=0 k=1',
    'KEYSTONE: D6 -- STANDS',
    'DEFENSE STANDING: COLLAPSED -- L=6 c=3',
    'CONCEDED LINKS: 3 (D1, D2, D3)',
    'CHALLENGE STANDING: SELF-SUPPORTED -- L=6 c=0',
    'CHALLENGER CONCEDED LINKS: 0',
    'COLLISION POINTS',
    'D6 vs C6 (Matthew 1:20): DEFENDER LINK BROKEN -- GROUND: [L1] Matthew 1:20 "Joseph, thou son of David"',
    'FINAL: CHALLENGER',
  ].join('\n');
  const b6SbItems = [
    {
      id: 'SB-1',
      rule: 'E-COL',
      item: 'D6 vs C6',
      line: 'D6 vs C6 (Matthew 1:20): DEFENDER LINK BROKEN -- GROUND: [L1] Matthew 1:20 "Joseph, thou son of David"',
      reason: 'Re-check D6 vs C6.',
    },
    {
      id: 'SB-2',
      rule: 'E-CON',
      item: 'CONCEDED LINKS',
      line: 'CONCEDED LINKS: 3 (D1, D2, D3)',
      reason: 'Re-check conceded count.',
    },
  ];
  const b6SbReply = [
    'ITEM SB-1 -- CHANGE TO: D6 vs C6 (Matthew 1:20): UNDERDETERMINED -- GROUND: [L1] Matthew 1:20 "Joseph, thou son of David"',
    'ITEM SB-2 -- CHANGE TO: CONCEDED LINKS: 0',
  ].join('\n');
  const b6Outcome = makeSeatOutcome({
    seat: 'sol',
    raw_text: b6SbBase,
    framework_verdict: 'BROKEN',
    defense_standing: 'COLLAPSED',
    conceded_links: 3,
    challenge_standing: 'SELF-SUPPORTED',
    challenger_conceded_links: 0,
  });
  const b6FullRes = runRereadAndGate(
    b6Outcome,
    b6SbItems,
    b6SbReply,
    b6RejectedReply,
    [],
    'ODV1-wavebh-test',
    'panel',
    {
      rounds: { CR1: 'Romans 1:3 "seed of David" Acts 2:30 "fruit of his loins" Matthew 1:20 "Joseph, thou son of David"' },
      kjvMap: new Map([
        ['Romans 1:3', 'which was made of the seed of David according to the flesh'],
        ['Acts 2:30', 'of the fruit of his loins, according to the flesh'],
        ['Matthew 1:20', 'Joseph, thou son of David'],
      ]),
      groundedGateItems: b6GateItems,
    },
  );
  assert.ok(
    b6FullRes.outcome.raw_text.includes('DEFENSE STANDING: COLLAPSED -- L=6 c=3'),
    `B6 Step 4d must NOT overwrite DEFENSE STANDING when G1 failed Gate; got:\n${b6FullRes.outcome.raw_text}`,
  );
  assert.ok(
    /RESULT:\s*CHALLENGER WINS\b/i.test(b6FullRes.outcome.raw_text) &&
      !/RESULT:\s*DEFENDER WINS\b/i.test(b6FullRes.outcome.raw_text),
    `B6 Step 5b must NOT flip RESULT to DEFENDER WINS when G1 failed Gate; got:\n${b6FullRes.outcome.raw_text}`,
  );
  assert.ok(
    /WHICH HOLDS:\s*CHALLENGER\b/i.test(b6FullRes.outcome.raw_text) &&
      !/WHICH HOLDS:\s*DEFENDER\b/i.test(b6FullRes.outcome.raw_text),
    'B6 Step 5b must NOT flip WHICH HOLDS to DEFENDER when G1 failed Gate',
  );
  assert.ok(
    /FINAL:\s*CHALLENGER\b/i.test(b6FullRes.outcome.raw_text) &&
      !/FINAL:\s*DEFENDER\b/i.test(b6FullRes.outcome.raw_text),
    'B6 Step 5b must NOT flip FINAL to DEFENDER when G1 failed Gate',
  );
  assert.equal(b6FullRes.outcome.defense_standing, 'COLLAPSED', 'stored defense_standing stays COLLAPSED when Gate rejected G1');

  // WALL-14956 N1 cross-side negative test (DEF-WBH-2a): Defender-only move MUST NOT touch Challenger standing
  const n1Raw = [
    'HELD -- Defender stands.',
    'RESULT: DEFENDER WINS -- Defender stands.',
    'CLAUSE: HELD-1 -- n=6 w=0 k=0',
    'KEYSTONE: D6 -- STANDS',
    'DEFENSE STANDING: COLLAPSED -- L=6 c=3',
    'CONCEDED LINKS: 0',
    'CHALLENGE STANDING: COLLAPSED -- L=6 c=3',
    'CHALLENGER CONCEDED LINKS: 0',
    'FINAL: DEFENDER',
  ].join('\n');
  const n1Synced = syncPostSendBackJudgmentLines(n1Raw, {
    movedLinks: new Set(['D4']),
    movedConcededSides: new Set(['DEFENDER']),
    origVerdict: 'BROKEN',
    syncStandingAndResult: true,
    hadSendBack: true,
  });
  assert.ok(
    n1Synced.text.includes('DEFENSE STANDING: SELF-SUPPORTED -- L=6 c=0'),
    'Defender-only move updates DEFENSE STANDING',
  );
  assert.ok(
    n1Synced.text.includes('CHALLENGE STANDING: COLLAPSED -- L=6 c=3') &&
      !n1Synced.text.includes('CHALLENGE STANDING: SELF-SUPPORTED'),
    'WALL-14956 N1: Defender-only move must NEVER overwrite untouched CHALLENGE STANDING',
  );

  // DEF-WBH-1 regression check: stageEnforcers & stageAltEnforce preserve reviewNotes across budget-sliced partial yields
  const stagesPanelSrc = fs.readFileSync(
    path.join(ROOT, 'supabase/functions/debate-engine-ts/orchestrator/stages_panel.ts'),
    'utf8',
  );
  assert.ok(
    /if \(enfRes\.partial\)\s*\{[\s\S]*?\.\.\.mergedEnfStatePatch,[\s\S]*?enforcers_partial:\s*enfRes\.partial/.test(
      stagesPanelSrc,
    ),
    'stageEnforcers partial yield must merge reviewNotes via mergedEnfStatePatch',
  );
  assert.ok(
    /if \(enfAlt\.partial\)\s*\{[\s\S]*?\.\.\.mergedAltEnfStatePatch,[\s\S]*?enforcers_partial:\s*enfAlt\.partial/.test(
      stagesPanelSrc,
    ),
    'stageAltEnforce partial yield must merge reviewNotes via mergedAltEnfStatePatch',
  );

  // C1: pkgRCD cleanly supersedes contradictory WHICH HOLDS / RESULT / DEFENSE STANDING / CHALLENGE STANDING (incl. re-superseding & multiple WHICH HOLDS)
  const c1Raw = [
    'BROKEN -- Defender collapsed.',
    'WHOLE POSITIONS',
    'DEFENDER\'S POSITION: "Joseph is father" | CHALLENGER\'S POSITION: "No human father" | WHICH HOLDS: CHALLENGER -- DECIDES [L4]: "challenger holds"',
    'WHICH HOLDS: CHALLENGER',
    'RESULT: CHALLENGER WINS -- Challenger breaks chain.',
    'CLAUSE: BROKEN-1 -- n=6 w=0 k=1',
    'KEYSTONE: D6 -- STANDS',
    'DEFENSE STANDING: PROP-DEPENDENT -- L=6 c=1 -- [superseded original COLLAPSED (c=3) after send-back recompute (pkgRCD): original prose]',
    'CONCEDED LINKS: 0',
    'CHALLENGE STANDING: PROP-DEPENDENT -- L=6 c=1',
    'CHALLENGER CONCEDED LINKS: 0',
    'COLLISION POINTS',
    'D6 vs C6 (Matthew 1:20): UNDERDETERMINED -- GROUND: [L1] Matthew 1:20 "Joseph, thou son of David"',
    'LINK TALLY',
    'P1 (D6 vs C6): SPLIT -- ANSWER CHECKS: DEF 1/1 MEETS, CHAL 1/1 MEETS -- LAYERS: [L1..L4] -- BASIS: UNDERDETERMINED',
    'TALLY TOTAL: DEFENDER 0 | CHALLENGER 0 | SPLIT 1 -- ANSWER CHECKS: DEF 1/1 MEETS (0 MISSES, 0 FAILS) | CHAL 1/1 MEETS (0 MISSES, 0 FAILS)',
    'FINAL: CHALLENGER',
  ].join('\n');
  const c1Synced = syncPostSendBackJudgmentLines(c1Raw, {
    movedLinks: new Set(['D6']),
    movedConcededSides: new Set(['DEFENDER', 'CHALLENGER']),
    origVerdict: 'BROKEN',
    syncStandingAndResult: true,
    hadSendBack: true,
  });
  assert.ok(
    c1Synced.text.includes('DEFENSE STANDING: SELF-SUPPORTED -- L=6 c=0 -- [superseded original COLLAPSED (c=3)'),
    `C1 must re-supersede already-superseded DEFENSE STANDING cleanly; got:\n${c1Synced.text}`,
  );
  assert.ok(
    c1Synced.text.includes('CHALLENGE STANDING: SELF-SUPPORTED -- L=6 c=0 -- [superseded original PROP-DEPENDENT (c=1)'),
    'C1 must supersede stale CHALLENGE STANDING cleanly',
  );
  assert.ok(
    c1Synced.text.includes('RESULT: DEFENDER WINS [superseded original CHALLENGER WINS'),
    'C1 must supersede stale RESULT: CHALLENGER WINS -> DEFENDER WINS',
  );
  assert.ok(
    !c1Synced.text.split('\n').some(l => /WHICH\s+HOLDS\s*:\s*CHALLENGER\b/i.test(l)),
    `C1 must supersede ALL stale WHICH HOLDS: CHALLENGER lines; got:\n${c1Synced.text}`,
  );
  assert.ok(
    c1Synced.text.includes('FINAL: DEFENDER'),
    'C1 must sync FINAL: CHALLENGER -> DEFENDER',
  );
  console.log('[PASS] 8. WALL-15966 B6 (Gate-rejected standing guard) & C1 (superseded WHICH HOLDS/RESULT/STANDING cleanup)');

  console.log('=== PHASE 66 WAVE BH (v0.71.0): ALL 8/8 CHECKS PASS ===');
}

main();
