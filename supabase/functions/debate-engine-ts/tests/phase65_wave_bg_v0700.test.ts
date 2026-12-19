/**
 * Wave BG (debate-engine-ts v0.70.0, Rulings 174 & 175) Fast Verification Suite.
 * Covers:
 *   1. SERVICE_VERSION === '0.70.0' + Enforcer Roster (`sol62` #1 Primary, `deepseek` #2 Backup) + SQL check
 *   2. Q1 / BUG-TS55-1: runErgoOversightGate explicit E-LAY RE-EVALUATE branch + non-E-LAY scope
 *   3. BUG-TS55-2: K-AC-MISS live TS55 stored-row replay (`1531 Terra` caught, `1530 Sol` & `1532 GLM 5.4` 0 FPs, cure splice)
 *   4. BUG-TS54-2: applyErt386AndCpdSync + unwrapJudgeTextForDisplay on live TS55 `1530` & `1531` raw JSON
 *   5. BUG-TS55-3: stagePanelReserveSub syncs cp.seats.reserve, cp.panel_prompts, cp.panel_meta.prompts_sent & Drive output
 *   6. BUG-TS55-5: callEnforcerWithFailover 1x empty-output reasoning retry on Primary before Backup failover
 *   7. Q4, Q6, Q7, Q8, BUG-TS55-4, Ruling 175 Defender Posture, Ruling 171 Lock, & Plain 0-Byte Diff
 */
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SERVICE_VERSION } from '../core/contracts.ts';
import { ENF_STATUS, SOFT_CURE_QUESTION_RULES, unwrapJudgeTextForDisplay } from '../core/cure.ts';
import {
  applyCureReplyEdits,
  checkAnswerCheckLedgerCompleteness,
  runDeterministicCureAudit,
  type PressedWitnessMeta,
} from '../core/panel_cure_audit.ts';
import { runCureEvaluate } from '../core/panel_pipeline.ts';
import { BACKUP_ENFORCER_ROSTER, PRIMARY_ENFORCER_ROSTER } from '../orchestrator/stages_intake.ts';
import {
  applyErt386AndCpdSync,
  callEnforcerWithFailover,
  isDeterministicLengthCureRule,
  isDeterministicTallyRule,
  runErgoOversightGate,
  stagePanelReserveSub,
} from '../orchestrator/stages_panel.ts';
import { formatDebateMarkdown } from '../orchestrator/stages_persist.ts';
import type { DebateCheckpoint, LlmCallRequest, LlmCallResponse, ModelSeatConfig, OrchestratorTransports } from '../orchestrator/types.ts';
import {
  buildInitSystemPrompts,
  buildRoundUserPrompt,
  formatL2Sheet,
  formatVerseSheet,
  ORACLE_DEF_PHASE_TAIL_D1,
  ORACLE_DEF_PHASE_TAIL_D2,
  ORACLE_DEF_PHASE_TAIL_D3,
  ORACLE_DEF_PHASE_TAIL_D4,
  ORACLE_DEF_PHASE_WEAKNESS_CORE,
  ORACLE_DEF_R23_FAULT_TRACKING_NOTE,
  ORACLE_DEF_R4_CLOSING_UPGRADE_NOTE,
} from '../prompts/intake_prompts.ts';
import { JUDGE_ENFORCER_RULES } from '../prompts/panel_prompts.ts';

function sha16(s: string): string {
  return crypto.createHash('sha256').update(s, 'utf8').digest('hex').slice(0, 16);
}

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');

async function main() {
  console.log('=== PHASE 65: WAVE BG (v0.70.0, Rulings 174 & 175) FAST VERIFICATION ===');

  // 1. Version, Enforcer Roster & SQL Migration
  assert.match(SERVICE_VERSION, /^0\.(?:7\d|[89]\d)\.\d+$/, `SERVICE_VERSION must be >= 0.70.0 (got ${SERVICE_VERSION})`);
  assert.deepEqual(
    [...PRIMARY_ENFORCER_ROSTER],
    ['sol62', 'deepseek', 'ember11', 'helium', 'ergo', 'spark', 'minimax4', 'neon', 'grok'],
  );
  assert.equal(BACKUP_ENFORCER_ROSTER, PRIMARY_ENFORCER_ROSTER);
  assert.equal(ENF_STATUS['K-AC-MISS'], 'LIVE');
  assert.equal(SOFT_CURE_QUESTION_RULES.has('K-AC-MISS'), true);
  assert.equal(isDeterministicLengthCureRule('K-AC-MISS'), true);
  assert.equal(isDeterministicTallyRule('K-AC-MISS'), true);

  const sqlPath = path.join(repoRoot, 'candidate/wave_bg_v0700/dash_judge_lineup_v0700.sql');
  const sqlTxt = fs.readFileSync(sqlPath, 'utf8');
  assert.ok(sqlTxt.includes("c7bbd08cf5c95be5200adf317045a727"), 'SQL must assert live prosrc_md5 c7bbd08c...');
  assert.ok(sqlTxt.includes("ARRAY['sol62','deepseek','ember11','helium','ergo','spark','minimax4','neon','grok']"));
  assert.ok(sqlTxt.includes('GRANT EXECUTE ON FUNCTION public.dash_judge_lineup(text, text, jsonb, text[]) TO postgres, service_role, lab_seat;'));
  console.log('[PASS] 1. Version, Enforcer Roster (sol62 #1 / deepseek #2), & SQL migration');

  // 2. Q1 / BUG-TS55-1: runErgoOversightGate explicit E-LAY RE-EVALUATE rule & non-E-LAY scope
  let capturedOvPrompt = '';
  const sol62Seat: ModelSeatConfig = {
    seat: 'sol62', fam: 'openai', api_model: 'openai/gpt-6.2-sol', family: 'openai', max_tokens: 64000, active: true,
  };
  const deepseekSeat: ModelSeatConfig = {
    seat: 'deepseek', fam: 'deepseek', api_model: 'deepseek-flash', family: 'deepseek', max_tokens: 384000, active: true,
  };
  const solJudge: ModelSeatConfig = {
    seat: 'sol', fam: 'openai', api_model: 'openai/gpt-6.1-sol', family: 'openai', max_tokens: 64000, active: true,
  };
  const terraJudge: ModelSeatConfig = {
    seat: 'chatgpt', fam: 'openai', api_model: 'openai/gpt-6.1-terra', family: 'openai', max_tokens: 64000, active: true,
  };
  const grokJudge: ModelSeatConfig = {
    seat: 'grok', fam: 'grok', api_model: 'x-ai/grok-4.7', family: 'xai', max_tokens: 64000, active: true,
  };
  const minimaxSeat: ModelSeatConfig = {
    seat: 'minimax4', fam: 'minimax', api_model: 'minimax/minimax-m4', family: 'minimax', max_tokens: 131072, active: true,
  };
  const glm54Seat: ModelSeatConfig = {
    seat: 'glm54', fam: 'zai', api_model: 'z-ai/glm-5.4', family: 'zhipu', max_tokens: 943718, active: true,
  };

  const baseCp = {
    run_token: 'ODV1-test-wavebg',
    request: {
      topic: 'Did Christ have a biological father?',
      defender: { engine: 'spark', profile: 'oracle' },
      challenger: { engine: 'qwen4max', profile: 'plain' },
    },
    flags: {
      cure_trial_resend: false, layb_resend: false, assume_enforce: false, ply_resend: false,
      close_enforcer_llm: true, lazy_accept: false, enable_qr: false, enableFactualAppeal: false,
      regrade: false, regrade_dry: false,
    },
    seats: {
      defender: { seat: 'spark', fam: 'meta', api_model: 'meta/muse-spark-1.3', family: 'meta', max_tokens: 64000, active: true },
      challenger: { seat: 'qwen4max', fam: 'qwen', api_model: 'qwen/qwen4-max', family: 'qwen', max_tokens: 131072, active: true },
      judges: [solJudge, terraJudge, grokJudge],
      reserve: minimaxSeat,
      alternates: [glm54Seat],
      enforcer: sol62Seat,
      enforcer2: deepseekSeat,
      all_active: [solJudge, terraJudge, grokJudge, minimaxSeat, glm54Seat, sol62Seat, deepseekSeat],
    },
    rounds: {
      CR1: 'Matthew 1:20 "for that which is conceived in her is of the Holy Ghost." Luke 1:35 "The Holy Ghost shall come upon thee, and the power of the Highest shall overshadow thee:"',
      DR1: 'Matthew 1:20 "for that which is conceived in her is of the Holy Ghost." Luke 1:35 "The Holy Ghost shall come upon thee, and the power of the Highest shall overshadow thee:"',
    },
    verse_sheets: {
      D1: [
        { book: 'Matthew', chapter: 1, verse: 20, text: 'But while he thought on these things, behold, the angel of the Lord appeared unto him in a dream, saying, Joseph, thou son of David, fear not to take unto thee Mary thy wife: for that which is conceived in her is of the Holy Ghost.' },
        { book: 'Luke', chapter: 1, verse: 35, text: 'And the angel answered and said unto her, The Holy Ghost shall come upon thee, and the power of the Highest shall overshadow thee: therefore also that holy thing which shall be born of thee shall be called the Son of God.' },
      ],
    },
    enforcer_log: [],
    call_costs: [],
    panel_judgments: [],
    alt1_judgments: [],
    alt2_judgments: [],
    alt3_judgments: [],
    panel_prompts: [
      { seat: 'sol', fam: 'openai', api_model: 'openai/gpt-6.1-sol', messages: [{ role: 'user', content: 'sol prompt' }] },
      { seat: 'chatgpt', fam: 'openai', api_model: 'openai/gpt-6.1-terra', messages: [{ role: 'user', content: 'terra prompt' }] },
      { seat: 'grok', fam: 'grok', api_model: 'x-ai/grok-4.7', messages: [{ role: 'user', content: 'grok prompt' }] },
    ],
    panel_meta: {
      prompts_sent: [
        { seat: 'sol', stage: 'PANEL_BUILD', text: '[USER]\nsol prompt' },
        { seat: 'chatgpt', stage: 'PANEL_BUILD', text: '[USER]\nterra prompt' },
        { seat: 'grok', stage: 'PANEL_BUILD', text: '[USER]\ngrok prompt' },
      ],
      panel_effective: [],
      panel_expected: ['sol', 'chatgpt', 'grok'],
      pass_count: 0,
      alt_needed: false,
      panel_failed: null,
      derived_outcome: null,
    },
    posture_exchanges: {},
    posture_accepted: {},
    enforcer_posture_exchanges: {},
    enforcer_state: {},
    stage_times: {},
    stage_cursor: 'PANEL_JUDGING',
  } as unknown as DebateCheckpoint;

  const mockOvTransports = {
    llm: {
      async call(req: LlmCallRequest): Promise<LlmCallResponse> {
        capturedOvPrompt = req.messages.map(m => m.content).join('\n');
        return {
          text:
            'OVERSIGHT: O1.1 -- APPROVE -- [L1] Matthew 1:20 "for that which is conceived in her is of the Holy Ghost." | [L3] Luke 1:35 "The Holy Ghost shall come upon thee" | [L4] Flagged line cites Matthew 1:20 and Luke 1:35 without [L3] text, lacking required layer.',
          finish_reason: 'stop',
          prompt_tokens: 100,
          completion_tokens: 40,
        };
      },
    },
    db: {},
  } as unknown as OrchestratorTransports;

  const ovRes = await runErgoOversightGate(
    baseCp,
    [
      {
        id: 'sol|1|E-LAY',
        seat: 'sol',
        rule: 'E-LAY',
        flagged_line: 'RESULT: CHALLENGER WINS',
        right: 'RE-EVALUATE',
        why: '[L1] Matthew 1:20 "for that which is conceived in her is of the Holy Ghost." | [L3] Luke 1:35 "The Holy Ghost shall come upon thee" | [L4] Flagged RESULT omits Matthew 1:20 and Luke 1:35 layers so send back to re-evaluate.',
      },
    ],
    mockOvTransports,
    'panel',
    'PANEL_CODE_SB_GROUND',
    { primarySeatUsed: 'sol62' },
  );
  assert.ok(
    capturedOvPrompt.includes(
      'An E-LAY RE-EVALUATE item claims only that the flagged judge line lacks a layer. APPROVE it when the flagged line, as quoted, lacks the layer it names; VETO it only when the flagged line does carry that layer. Do not judge the merits of the judge\'s grade on an E-LAY item.',
    ),
    'Oversight prompt must include exact agreed E-LAY RE-EVALUATE rule',
  );
  assert.ok(capturedOvPrompt.includes('For EACH non-E-LAY item, verify ALL THREE checks:'));
  assert.ok(capturedOvPrompt.includes('ITEM O1 (E-LAY RE-EVALUATE; seat sol):'));
  assert.equal(ovRes.oversightSeat, 'deepseek', 'Backup/Oversight seat must resolve to deepseek when sol62 is primary');
  assert.equal(ovRes.approvedIds.has('sol|1|E-LAY'), true, 'E-LAY item must approve cleanly through Oversight');
  console.log('[PASS] 2. Q1 / BUG-TS55-1: Oversight E-LAY RE-EVALUATE branch + deepseek oversight routing');

  // 3 & 4. Live TS55 Stored-Row Replay (`1530 Sol`, `1531 Terra`, `1532 GLM 5.4`): BUG-TS55-2 + BUG-TS54-2
  const ts55Judgments = JSON.parse(
    fs.readFileSync(path.join(repoRoot, 'inputs/ts55_debate_judgments.json'), 'utf8'),
  ) as Array<{ id: number; judge_seat?: string; verdict_raw: string }>;
  const ts55CpRaw = JSON.parse(fs.readFileSync(path.join(repoRoot, 'inputs/ts55_checkpoint.json'), 'utf8'));
  const ts55Cp = Array.isArray(ts55CpRaw) ? ts55CpRaw[0] : ts55CpRaw;
  const rawPressChecks = (ts55Cp?.assume_check?.press_checks || ts55Cp?.enforcer_state?.press_checks || []) as Array<{
    side: string; premise_num: number; ref: string;
  }>;
  assert.equal(rawPressChecks.length, 64, 'TS55 press_checks must have 64 ledger entries');
  const pressedWitnesses: PressedWitnessMeta[] = rawPressChecks.map(p => ({
    side: String(p.side).toUpperCase() === 'CHALLENGER' ? 'CHALLENGER' : 'DEFENDER',
    premise: Number(p.premise_num || 1),
    ref: String(p.ref),
    status: 'PROVEN',
  }));

  for (const row of ts55Judgments) {
    // BUG-TS54-2 check: unwrap raw JSON preserving trailing [AUDIT v61]
    const unwrappedForDb = unwrapJudgeTextForDisplay(row.verdict_raw, { preserveAuditTail: true });
    assert.ok(!unwrappedForDb.trimStart().startsWith('{'), `BUG-TS54-2: judgment ${row.id} must unwrap JSON before DB write`);
    assert.ok(unwrappedForDb.includes('[AUDIT v61:'), `BUG-TS54-2: judgment ${row.id} must preserve [AUDIT v61] footer`);

    // BUG-TS54-2 check via applyErt386AndCpdSync
    const synced = applyErt386AndCpdSync({
      seat: row.id === 1530 ? 'sol' : row.id === 1531 ? 'chatgpt' : 'glm54',
      api_model: 'test',
      role: 'panel',
      raw_text: row.verdict_raw,
      framework_verdict: 'BROKEN',
      verdict_tag: 'BROKEN',
      defense_standing: row.id === 1532 ? 'PROP-DEPENDENT' : 'COLLAPSED',
      challenge_standing: 'SELF-SUPPORTED',
      conceded_links: row.id === 1532 ? 1 : 3,
      challenger_conceded_links: 0,
      drv_items: [],
      drv_uncured: 0,
      removed: false,
      removed_reason: null,
      parse_failed: false,
      audit_marks: [],
    });
    assert.ok(!synced.raw_text.trimStart().startsWith('{'), `applyErt386AndCpdSync must unwrap raw JSON on ${row.id}`);
    assert.ok(synced.raw_text.includes('[AUDIT v61: ENGINE RESULT'), `applyErt386AndCpdSync must append [AUDIT v61] on ${row.id}`);

    // BUG-TS55-2 check: checkAnswerCheckLedgerCompleteness + auditPanelJudge
    const acComp = checkAnswerCheckLedgerCompleteness(unwrappedForDb.split('\n'), pressedWitnesses);
    const audit = runDeterministicCureAudit(row.verdict_raw, { pressedWitnesses });
    const kAcMissItems = audit.items.filter(it => it.rule === 'K-AC-MISS');
    if (row.id === 1531) {
      assert.equal(acComp.ok, false, 'BUG-TS55-2: Terra 1531 MUST fail ANSWER CHECK completeness');
      assert.equal(acComp.catchall_lines.length, 1, 'Terra 1531 catch-all line must be detected');
      assert.equal(acComp.missing_refs.length, 36, 'Terra 1531 must detect 36 missing unique ledger verses');
      assert.equal(kAcMissItems.length, 1, 'auditPanelJudge must emit 1 LIVE K-AC-MISS item on Terra 1531');
      // DEF-WBG-2(c): ALL 36 missing refs must be listed in item.why (zero truncation)
      assert.equal(kAcMissItems[0].why?.includes('more)'), false, 'K-AC-MISS why must list ALL missing ledger verses without truncation');
      for (const mref of acComp.missing_refs) {
        assert.ok(kAcMissItems[0].why?.includes(mref), `K-AC-MISS why must include missing ref ${mref}`);
      }
      // DEF-WBG-2(d): Live runCureEvaluate positive + negative controls on Terra 1531
      const terraOutcome = {
        seat: 'chatgpt',
        api_model: 'openai/gpt-6.1-terra',
        role: 'panel' as const,
        raw_text: unwrappedForDb,
        framework_verdict: 'BROKEN',
        verdict_tag: 'BROKEN',
        defense_standing: 'COLLAPSED',
        challenge_standing: 'SELF-SUPPORTED',
        conceded_links: 3,
        challenger_conceded_links: 0,
        drv_items: kAcMissItems,
        drv_uncured: 0,
        removed: false,
        removed_reason: null,
        parse_failed: false,
        audit_marks: [],
      };
      const cureEvalFlags = { cure_trial_resend: false };
      const cureEvalOpts = { kjvMap: new Map<string, string>() };
      // (i) Complete bare individual ANSWER CHECK lines (no K-AC-MISS header) -> CURED
      const fullReply = acComp.missing_refs
        .map(ref => `ANSWER CHECK: ${ref} -- [CR4] -- MEANS: "stated meaning" -- ANSWER: "shown answer" -- MEETS`)
        .join('\n');
      const evalFull = runCureEvaluate(terraOutcome, fullReply, cureEvalFlags, baseCp.rounds, cureEvalOpts);
      assert.equal(evalFull.outcome.drv_items[0]?.status, 'CURED', 'Complete K-AC-MISS cure reply must evaluate CURED');
      assert.equal(evalFull.outcome.drv_uncured, 0, 'Cured K-AC-MISS must yield drv_uncured === 0');
      assert.ok(!evalFull.outcome.raw_text.includes('All other ledger witnesses'), 'Cured K-AC-MISS raw_text must strip catch-all');
      assert.ok(evalFull.outcome.raw_text.includes('ANSWER CHECK: Matthew 1:18 -- [CR4]'), 'Cured K-AC-MISS raw_text must contain added lines');
      // (ii) Partial reply (only 2 of 36 missing refs) -> UNCURED
      const partialReply = acComp.missing_refs
        .slice(0, 2)
        .map(ref => `ANSWER CHECK: ${ref} -- [CR4] -- MEANS: "stated" -- ANSWER: "shown" -- MEETS`)
        .join('\n');
      const evalPartial = runCureEvaluate(terraOutcome, partialReply, cureEvalFlags, baseCp.rounds, cureEvalOpts);
      assert.equal(evalPartial.outcome.drv_items[0]?.status, 'UNCURED', 'Partial K-AC-MISS cure reply must evaluate UNCURED');
      // (iii) Repeated catch-all -> UNCURED
      const catchallReply =
        fullReply + '\nANSWER CHECK: All other ledger witnesses -- [CR4] -- MEANS: their meanings -- ANSWER: answered -- MEETS';
      const evalCatchall = runCureEvaluate(terraOutcome, catchallReply, cureEvalFlags, baseCp.rounds, cureEvalOpts);
      assert.equal(evalCatchall.outcome.drv_items[0]?.status, 'UNCURED', 'Catch-all K-AC-MISS cure reply must evaluate UNCURED');
      // (iv) Bare RETRACT -> UNCURED (forbidsBareRetractEarly)
      const evalRetract = runCureEvaluate(terraOutcome, 'RETRACT ANSWER CHECK LEDGER', cureEvalFlags, baseCp.rounds, cureEvalOpts);
      assert.equal(evalRetract.outcome.drv_items[0]?.status, 'UNCURED', 'Bare RETRACT must NOT cure K-AC-MISS');
      // Verify applyCureReplyEdits strips catch-all & splices cured ANSWER CHECK lines
      const cured = applyCureReplyEdits(
        unwrappedForDb,
        'ANSWER CHECK: Matthew 1:18 -- [CR4] -- MEANS: "found with child" -- ANSWER: "espoused" -- MEETS\nANSWER CHECK: Luke 1:34 -- [CR4] -- MEANS: "know not a man" -- ANSWER: "present state" -- MEETS',
        kAcMissItems,
      );
      assert.ok(cured.applied_count >= 1, 'K-AC-MISS cure reply must apply');
      assert.ok(!cured.text.includes('All other ledger witnesses'), 'K-AC-MISS cure must strip catch-all line');
      assert.ok(cured.text.includes('ANSWER CHECK: Matthew 1:18 -- [CR4]'), 'K-AC-MISS cure must insert individual lines');
    } else {
      assert.equal(acComp.ok, true, `BUG-TS55-2: judgment ${row.id} must have 0 false positives (missing=${acComp.missing_refs.join(',')})`);
      assert.equal(kAcMissItems.length, 0, `auditPanelJudge must emit 0 K-AC-MISS on ${row.id}`);
    }
  }
  console.log('[PASS] 3 & 4. Live TS55 Replay (1530/1531/1532): BUG-TS55-2 (Terra 60/64 caught, Sol/GLM 0 FPs) + BUG-TS54-2 (JSON unwrapped before ert386 & DB)');

  // 5. BUG-TS55-3: stagePanelReserveSub syncs reserve, panel_prompts, and panel_meta.prompts_sent
  const subCp: DebateCheckpoint = {
    ...baseCp,
    stage_cursor: 'PANEL_RESERVE_SUB',
    pending_panel_sub: {
      failed_slot_idx: 2,
      failed_seat: 'grok',
      failed_reason: 'TIMEOUT 660013ms',
      succeeded_outcomes: [
        {
          seat: 'sol', api_model: 'openai/gpt-6.1-sol', role: 'panel', raw_text: 'BROKEN',
          framework_verdict: 'BROKEN', verdict_tag: 'BROKEN', defense_standing: 'COLLAPSED',
          challenge_standing: 'SELF-SUPPORTED', conceded_links: 3, challenger_conceded_links: 0,
          drv_items: [], drv_uncured: 0, removed: false, removed_reason: null, parse_failed: false, audit_marks: [],
        },
        {
          seat: 'chatgpt', api_model: 'openai/gpt-6.1-terra', role: 'panel', raw_text: 'BROKEN',
          framework_verdict: 'BROKEN', verdict_tag: 'BROKEN', defense_standing: 'COLLAPSED',
          challenge_standing: 'SELF-SUPPORTED', conceded_links: 3, challenger_conceded_links: 0,
          drv_items: [], drv_uncured: 0, removed: false, removed_reason: null, parse_failed: false, audit_marks: [],
        },
      ],
      tried_seats: ['minimax4'],
      rejected_subs: ['minimax4: TIMEOUT 660007ms'],
    },
  };
  const realJsonJudgeReply = ts55Judgments.find(j => j.id === 1530)!.verdict_raw.replace(/\n+\[AUDIT[\s\S]*$/, '');
  const subTransports = {
    llm: {
      async call(_req: LlmCallRequest): Promise<LlmCallResponse> {
        return {
          text: realJsonJudgeReply,
          finish_reason: 'stop',
          prompt_tokens: 500,
          completion_tokens: 80,
        };
      },
    },
    db: {},
  } as unknown as OrchestratorTransports;
  const afterSub = await stagePanelReserveSub(subCp, subTransports);
  assert.equal(afterSub.seats?.reserve?.seat, 'glm54', 'BUG-TS55-3: cp.seats.reserve must update to seated glm54');
  assert.equal(afterSub.seats?.alternates?.some(a => a.seat === 'glm54'), false, 'glm54 removed from alternates');
  assert.deepEqual(afterSub.panel_prompts.map(p => p.seat), ['sol', 'chatgpt', 'glm54']);
  assert.equal(afterSub.panel_meta?.prompts_sent.some(p => p.seat === 'grok'), false, 'timed-out grok removed from prompts_sent');
  assert.equal(
    afterSub.panel_meta?.prompts_sent.some(p => p.seat === 'glm54' && p.stage === 'RESERVE_JUDGING'),
    true,
    'seated glm54 recorded in prompts_sent with stage RESERVE_JUDGING',
  );
  const md = formatDebateMarkdown(afterSub);
  assert.ok(md.includes('| Reserve | glm54 (z-ai/glm-5.4) |'), 'Transcript header must show Reserve | glm54');
  assert.ok(md.includes('### glm54 (RESERVE_JUDGING)'), 'Transcript prompts must include glm54 (RESERVE_JUDGING)');
  assert.ok(!md.includes('### grok (PANEL_BUILD)'), 'Transcript prompts must NOT print timed-out grok (PANEL_BUILD)');
  console.log('[PASS] 5. BUG-TS55-3: PANEL_RESERVE_SUB metadata & Drive transcript sync');

  // 6. BUG-TS55-5: callEnforcerWithFailover 1x empty-output reasoning retry on Primary before Backup failover
  const enfCalls: Array<{ seat: string; stage: string }> = [];
  const retryTransports = {
    llm: {
      async call(req: LlmCallRequest): Promise<LlmCallResponse> {
        enfCalls.push({ seat: req.seat, stage: req.stage });
        if (enfCalls.length === 1) {
          return { text: '', finish_reason: 'stop', thoughts_tokens: 24627, prompt_tokens: 500, completion_tokens: 24627 };
        }
        return { text: 'ENFORCER: S1.1 -- AGREE -- RIGHT: MEETS', finish_reason: 'stop', prompt_tokens: 500, completion_tokens: 25 };
      },
    },
    db: {},
  } as unknown as OrchestratorTransports;
  const retryOut = await callEnforcerWithFailover(
    baseCp,
    retryTransports,
    'PANEL_CURING_GROUND',
    'panel_curing_ground',
    [{ role: 'user', content: 'check' }],
  );
  assert.equal(retryOut.seat.seat, 'sol62', 'Primary seat must recover on 1x empty-output reasoning retry');
  assert.equal(retryOut.failoverUsed, false, 'Must NOT fail over to Backup when Primary empty retry succeeds');
  assert.deepEqual(
    enfCalls,
    [
      { seat: 'sol62', stage: 'PANEL_CURING_GROUND' },
      { seat: 'sol62', stage: 'PANEL_CURING_GROUND_EMPTY_RETRY' },
    ],
  );
  assert.equal(retryOut.costs.length, 2, 'Both initial empty call and retry must be recorded in costs');
  // Also verify DEF-WBG-1 fallback reading `res.call_cost.reasoning_tokens` when `thoughts_tokens` is omitted
  const enfCalls2: string[] = [];
  const retryTransports2 = {
    llm: {
      async call(req: LlmCallRequest): Promise<LlmCallResponse> {
        enfCalls2.push(req.stage);
        if (enfCalls2.length === 1) {
          return {
            text: '',
            finish_reason: 'stop',
            call_cost: {
              stage: req.stage, seat: req.seat, model: req.model,
              input_tokens: 100, output_tokens: 413, reasoning_tokens: 413,
            },
          };
        }
        return { text: 'ENFORCER: S1.1 -- AGREE -- RIGHT: MEETS', finish_reason: 'stop', prompt_tokens: 100, completion_tokens: 20 };
      },
    },
    db: {},
  } as unknown as OrchestratorTransports;
  const retryOut2 = await callEnforcerWithFailover(
    baseCp,
    retryTransports2,
    'PANEL_CURING_GROUND',
    'panel_curing_ground',
    [{ role: 'user', content: 'check' }],
  );
  assert.deepEqual(enfCalls2, ['PANEL_CURING_GROUND', 'PANEL_CURING_GROUND_EMPTY_RETRY']);
  assert.equal(retryOut2.failoverUsed, false);
  console.log('[PASS] 6. BUG-TS55-5: Primary Enforcer 1x empty-output reasoning retry (thoughts_tokens & call_cost.reasoning_tokens)');

  // 7. Q4, Q6, Q7, Q8, BUG-TS55-4, Ruling 175 Defender Posture, Ruling 171 Lock, & Plain 0-Byte Diff
  const plainPrompts = buildInitSystemPrompts({
    defenderProfile: 'plain',
    challengerProfile: 'plain',
  });
  assert.equal(plainPrompts.csys.length, 9384, 'Plain csys byte length MUST remain 9384');
  assert.equal(sha16(plainPrompts.csys), 'dccd71ee307d4073', 'Plain csys sha256_16 MUST remain dccd71ee307d4073');
  assert.equal(plainPrompts.dsys.length, 9388, 'Plain dsys byte length MUST remain 9388');
  assert.equal(sha16(plainPrompts.dsys), '7af87c8bfa3b3a59', 'Plain dsys sha256_16 MUST remain 7af87c8bfa3b3a59 (0-byte diff vs HEAD)');

  // Q7
  assert.ok(
    JUDGE_ENFORCER_RULES.includes(
      'DISAGREE with RIGHT: MEETS when a judge grades MISSES by rejecting a footed [L4] inference as unstated, only if you quote in your reason the rows in the item that state or give that fact.',
    ),
    'Q7 RULE E-ANS exact wording required',
  );
  // Q4
  assert.ok(ORACLE_DEF_R23_FAULT_TRACKING_NOTE.endsWith('The grant line names the side that granted and quotes its words.'));
  // Ruling 175 + Q6 + Q8
  assert.ok(ORACLE_DEF_PHASE_WEAKNESS_CORE.includes('DEFENDER OBJECTIVE AND WEAKNESS-EXPLOITATION RULE (RESTATED EVERY PHASE):'));
  assert.ok(ORACLE_DEF_PHASE_TAIL_D1.includes('DEFENSIVE FIRST:') && ORACLE_DEF_PHASE_TAIL_D1.includes('THEN OFFENSE:'));
  assert.ok(ORACLE_DEF_PHASE_TAIL_D2.includes('DEFENSIVE FIRST:') && ORACLE_DEF_PHASE_TAIL_D2.includes('THEN OFFENSE:'));
  assert.ok(ORACLE_DEF_PHASE_TAIL_D3.includes('Each LINK n: block defends your own declared [CR1] D<n> in your own words, never a mis-labeled opponent premise.'));
  assert.ok(ORACLE_DEF_PHASE_TAIL_D4.includes('DEFENSIVE FIRST:') && ORACLE_DEF_PHASE_TAIL_D4.includes('In round 4, press only faults already laid.'));
  // Ruling 171 permanent lock: all 3 blocks of ORACLE_DEF_R4_CLOSING_UPGRADE_NOTE intact
  assert.ok(ORACLE_DEF_R4_CLOSING_UPGRADE_NOTE.includes('FULL OPPONENT FAULT WRAP-UP'));
  assert.ok(ORACLE_DEF_R4_CLOSING_UPGRADE_NOTE.includes('FOUNDATIONAL ROUND 1 CLOSING STAMP'));
  assert.ok(ORACLE_DEF_R4_CLOSING_UPGRADE_NOTE.includes('CLOSING REMINDER TO THE PANEL'));

  // BUG-TS55-4: zero [L2] SHEET / NO SHEET ROW / LEFT OFF THE SHEET in Oracle prompts & sheets
  const oracleSys = buildInitSystemPrompts({
    defenderProfile: 'oracle',
    challengerProfile: 'plain',
    dpos: 'AFFIRMATIVE',
    cpos: 'NEGATIVE',
    arsenalBlocks: { oracleBlock: 'SIGHTS', guardsBlock: 'GUARDS', topicLine: 'TOPIC' },
  });
  assert.equal(/\[L2\] SHEET|NO SHEET ROW|as the sheet gives/i.test(oracleSys.dsys), false, 'BUG-TS55-4: Oracle dsys must have 0 [L2] SHEET / NO SHEET ROW');
  const oracleD4 = buildRoundUserPrompt({
    roundKey: 'D4', topic: 'T', dpos: 'AFFIRMATIVE', cpos: 'NEGATIVE', isOracle: true, rounds: { DR3: 'r' },
  });
  assert.equal(/\[L2\] SHEET/i.test(oracleD4), false, 'BUG-TS55-4: Oracle D4 must have 0 [L2] SHEET');
  const plainD4 = buildRoundUserPrompt({
    roundKey: 'D4', topic: 'T', dpos: 'AFFIRMATIVE', cpos: 'NEGATIVE', isOracle: false, rounds: { DR3: 'r' },
  });
  assert.equal(/DEFENDER OBJECTIVE AND WEAKNESS-EXPLOITATION|DEFENSIVE FIRST:|Each LINK n: block defends your own declared/i.test(plainD4), false);
  const vs = formatVerseSheet([], ['Genesis 1:1'], [], 'Test');
  assert.equal(vs.includes('LEFT OFF THE SHEET:'), false, 'formatVerseSheet must not print LEFT OFF THE SHEET:');
  const l2s = formatL2Sheet([{ book: 'Genesis', chapter: 1, verse: 1, strongs_number: 'H430', word: 'elohim' }], [{ strongs_number: 'H430', kjv_def: 'God' }]);
  assert.equal(l2s.includes('[L2] SHEET'), false, 'formatL2Sheet must not print [L2] SHEET');
  console.log('[PASS] 7. Q4/Q6/Q7/Q8, BUG-TS55-4, Ruling 175 Posture, Ruling 171 Lock, & Plain 0-Byte Diff');

  console.log('=== PHASE 65 WAVE BG (v0.70.0): ALL 7/7 CHECKS PASS ===');
}

main().catch(err => {
  console.error('FAIL:', err);
  process.exit(1);
});
