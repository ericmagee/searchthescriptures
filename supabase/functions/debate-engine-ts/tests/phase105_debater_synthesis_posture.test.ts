import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test from 'node:test';
import { createInitialCheckpoint } from '../orchestrator/runner.ts';
import {
  acceptDebaterPostureForSeat,
  acceptWriterPostureForSeat,
  stageAcceptPosture,
} from '../orchestrator/stages_intake.ts';
import {
  stageSingleRound,
  stageSingleRoundRetry,
  stageSynthesis,
} from '../orchestrator/stages_rounds.ts';
import type {
  DebateCheckpoint,
  LlmCallRequest,
  LlmCallResponse,
  ModelSeatConfig,
  OrchestratorTransports,
} from '../orchestrator/types.ts';
import {
  checkDebaterPostureReply,
  checkWriterPostureReply,
  DEBATER_POSTURE_ACCEPT_LINE,
  DEBATER_POSTURE_PROMPT,
  injectDebaterPostureMessages,
  injectWriterPostureMessages,
  WRITER_POSTURE_ACCEPT_LINE,
  WRITER_POSTURE_PROMPT,
} from '../core/debater_posture.ts';
import { ENFORCER_POSTURE_ACCEPT_LINE } from '../prompts/panel_prompts.ts';
import { isOneShotStage } from '../schemas/provider_adapter.ts';

const md5 = (s: string) => crypto.createHash('md5').update(s.replace(/\r\n/g, '\n'), 'utf8').digest('hex');

const VALID_DEBATER_ACCEPT_REPLY = [
  'Commitment 1. I rely only on the 1611 KJV and served rows.',
  'Commitment 2. I show [L1]-[L4] on every step.',
  'Commitment 3. I mark any unstated fact [L4] with its rows.',
  'Commitment 4. I read each verse for its meaning.',
  'Commitment 5. What I grant stays granted.',
  'Commitment 6. The same rules bind both sides.',
  'Commitment 7. I answer the chain.',
  DEBATER_POSTURE_ACCEPT_LINE,
].join('\n');

const VALID_WRITER_ACCEPT_REPLY = [
  'Commitment 1. The transcript is my only source.',
  'Commitment 2. I give no verdict.',
  'Commitment 3. I quote verbatim.',
  'Commitment 4. I report every grant and concession.',
  'Commitment 5. I read for meaning.',
  WRITER_POSTURE_ACCEPT_LINE,
].join('\n');

const VALID_ENFORCER_ACCEPT_REPLY = [
  'Commitment E1: Check record only.',
  'Commitment E2: Apply all rules equally.',
  ENFORCER_POSTURE_ACCEPT_LINE,
].join('\n');

const VALID_JUDGE_ACCEPT_REPLY = [
  '1. I will judge only from the debate transcript.',
  '2. I will not supply missing steps.',
  '3. I will not import outside training.',
  '4. I will check every quotation.',
  '5. I will apply rules equally.',
  '6. I will require two lower layers for L4.',
  '7. I will enforce chain proof.',
  '8. I will hold grants binding.',
  '9. I will check withdrawals.',
  '10. I will not fill silence.',
  '11. I will check keystones.',
  '12. I will weigh collisions.',
  '13. I will keep verses whole.',
  '14. I will respect lexicon bounds.',
  '15. I will check cross-references.',
  '16. I will not override debater translations.',
  '17. I will follow the posture.',
  'I ACCEPT THIS POSTURE AND WILL BE HELD TO IT.',
].join('\n');

const CATALOG: ModelSeatConfig[] = [
  { seat: 'minimax4', fam: 'minimax', family: 'minimax', api_model: 'minimax-m4', active: true, max_tokens: 32000 },
  { seat: 'sonnet', fam: 'anthropic', family: 'anthropic', api_model: 'claude-sonnet-5-5', active: true, max_tokens: 32000 },
  { seat: 'ember11', fam: 'meta', family: 'meta', api_model: 'meta-llama/ember-1.1', active: true, max_tokens: 32000 },
  { seat: 'sol62', fam: 'openai', family: 'openai', api_model: 'gpt-6.2-sol', active: true, max_tokens: 32000 },
  { seat: 'helium', fam: 'gemini', family: 'gemini', api_model: 'gemini-4-helium', active: true, max_tokens: 32000 },
  { seat: 'qwen4max', fam: 'qwen', family: 'qwen', api_model: 'qwen-4-max', active: true, can_judge: true, max_tokens: 32000 },
  { seat: 'grok', fam: 'grok', family: 'grok', api_model: 'grok-4.7', active: true, can_judge: true, max_tokens: 32000 },
  { seat: 'spark', fam: 'meta', family: 'meta', api_model: 'meta-muse-spark-1.3', active: true, can_judge: true, max_tokens: 32000 },
  { seat: 'ergo', fam: 'bedrock', family: 'bedrock', api_model: 'amazon-ergo-1.0', active: true, can_judge: true, max_tokens: 32000 },
];

function makeIntakeCp(regrade = false): DebateCheckpoint {
  const cp = createInitialCheckpoint({
    topic: 'Did Jesus have a biological father?',
    defender: { engine: 'minimax4', profile: 'oracle' },
    challenger: { engine: 'sonnet', profile: 'plain' },
    bad_testimony_dashboard: { enabled: false },
  });
  cp.flags.regrade = regrade;
  cp.model_catalog = CATALOG;
  cp.judge_order = ['qwen4max', 'grok', 'ergo'];
  cp.judge_order_panel = ['qwen4max', 'grok', 'ergo'];
  cp.judge_order_alternate = [];
  cp.arsenal = {
    oracle_side: 'defender',
    guards: [{ rule_num: 8, subject: 'SECRET_DG8_GUARD', rule: 'SECRET_DG8_CORPUS_TEXT' }] as never,
    conclusions: [{ id: 76, summary: 'SECRET_CONCLUSION_76' }] as never,
    tensions: [],
  };
  cp.arsenal_raw = {
    guards_text: 'SECRET_DG8_CORPUS_TEXT',
    conclusions_text: 'SECRET_CONCLUSION_76',
    tensions_text: '',
    served_labels: ['DG-8', 'Sight 32'],
    guards_loaded: 1,
    sight_links: [],
  };
  cp.seats = {
    defender: CATALOG[0],
    challenger: CATALOG[1],
    synthesis: CATALOG[2],
    enforcer: CATALOG[3],
    enforcer2: CATALOG[4],
    judges: [CATALOG[5], CATALOG[6], CATALOG[8]],
    reserve: null,
    alternates: [],
    single_judge: CATALOG[5],
    panel_expected: ['ergo', 'grok', 'qwen4max'],
    judge_order_version: 1,
    alt_models: {},
  };
  return cp;
}

function makeMockTransports(
  onCall: (req: LlmCallRequest) => Partial<LlmCallResponse> | Promise<Partial<LlmCallResponse>>,
): OrchestratorTransports {
  return {
    db: {
      readVersesByRefs: async () => [],
      readVersesForTopic: async () => [],
      readOriginalWords: async () => [],
      readLexiconWords: async () => [],
    } as unknown as OrchestratorTransports['db'],
    drive: {
      createTextFile: async () => ({ fileId: 'mock', name: 'mock.md' }),
    },
    llm: {
      call: async req => {
        const res = await onCall(req);
        return {
          text: res.text ?? '',
          prompt_tokens: res.prompt_tokens ?? 100,
          completion_tokens: res.completion_tokens ?? 50,
          finish_reason: res.finish_reason ?? 'stop',
          ms: 5,
        };
      },
    },
  };
}

test('DP-1: Exact 312be9ebf verbatim Text A & Text B checksums, one-shot stages, and reply checkers', () => {
  assert.equal(Buffer.byteLength(DEBATER_POSTURE_PROMPT, 'utf8'), 2019);
  assert.equal(md5(DEBATER_POSTURE_PROMPT), '97502022aa1a834add3084c06c31138a');
  assert.ok(DEBATER_POSTURE_PROMPT.endsWith(DEBATER_POSTURE_ACCEPT_LINE));

  assert.equal(Buffer.byteLength(WRITER_POSTURE_PROMPT, 'utf8'), 904);
  assert.equal(md5(WRITER_POSTURE_PROMPT), 'f85a7ad08de4cbeb8b24d5dfba5b7716');
  assert.ok(WRITER_POSTURE_PROMPT.endsWith(WRITER_POSTURE_ACCEPT_LINE));

  // Zero private corpus/guard terms in Text A or Text B
  for (const txt of [DEBATER_POSTURE_PROMPT, WRITER_POSTURE_PROMPT]) {
    assert.equal(/\bDG-\d+\b|Sight\s+#?\d+|Drift\s+Guard|Debate\s+Oracle|served\s+sights/i.test(txt), false);
  }

  // One-shot stage regex covers all 4 new signing stages
  assert.equal(isOneShotStage('ACCEPT_DEBATER_POSTURE'), true);
  assert.equal(isOneShotStage('ACCEPT_DEBATER_POSTURE_RETURN'), true);
  assert.equal(isOneShotStage('ACCEPT_WRITER_POSTURE'), true);
  assert.equal(isOneShotStage('ACCEPT_WRITER_POSTURE_RETURN'), true);

  // Reply checkers: ACCEPT, FAULT, REFUSE, empty
  assert.equal(checkDebaterPostureReply(VALID_DEBATER_ACCEPT_REPLY).status, 'ACCEPT');
  assert.equal(checkDebaterPostureReply(VALID_DEBATER_ACCEPT_REPLY).placed, true);
  assert.equal(checkDebaterPostureReply('').status, 'FAULT');
  assert.equal(checkDebaterPostureReply('I agree to all seven.').status, 'FAULT');
  assert.equal(checkDebaterPostureReply('I refuse to accept this debater posture.').status, 'REFUSE');

  assert.equal(checkWriterPostureReply(VALID_WRITER_ACCEPT_REPLY).status, 'ACCEPT');
  assert.equal(checkWriterPostureReply(VALID_WRITER_ACCEPT_REPLY).placed, true);
  assert.equal(checkWriterPostureReply('').status, 'FAULT');
  assert.equal(checkWriterPostureReply('Sure, I will summarize neutrally.').status, 'FAULT');
  assert.equal(checkWriterPostureReply('I cannot accept this writer posture.').status, 'REFUSE');
});

test('DP-2: stageAcceptPosture signs Defender, Challenger (byte-identical Text A, 0 corpus/guard leakage), and Synthesis Writer (Text B) once in isolated checkpoint fields', async () => {
  const calls: LlmCallRequest[] = [];
  const cp = makeIntakeCp(false);
  const after = await stageAcceptPosture(
    cp,
    makeMockTransports(req => {
      calls.push(req);
      if (req.stage === 'ACCEPT_DEBATER_POSTURE') return { text: VALID_DEBATER_ACCEPT_REPLY };
      if (req.stage === 'ACCEPT_WRITER_POSTURE') return { text: VALID_WRITER_ACCEPT_REPLY };
      if (req.stage === 'ACCEPT_ENFORCER_POSTURE') return { text: VALID_ENFORCER_ACCEPT_REPLY };
      return { text: VALID_JUDGE_ACCEPT_REPLY };
    }),
  );

  const debCalls = calls.filter(c => c.stage === 'ACCEPT_DEBATER_POSTURE');
  const writerCalls = calls.filter(c => c.stage === 'ACCEPT_WRITER_POSTURE');
  assert.equal(debCalls.length, 2, 'both Defender and Challenger sign at ACCEPT_POSTURE');
  assert.equal(writerCalls.length, 1, 'Synthesis Writer signs at ACCEPT_POSTURE');

  const defCall = debCalls.find(c => c.seat === 'minimax4')!;
  const chalCall = debCalls.find(c => c.seat === 'sonnet')!;
  assert.ok(defCall && chalCall);
  assert.equal(defCall.messages.length, 1);
  assert.equal(chalCall.messages.length, 1);
  assert.equal(defCall.messages[0].content, chalCall.messages[0].content, 'Defender and Challenger get byte-identical Text A');
  assert.equal(defCall.messages[0].content, DEBATER_POSTURE_PROMPT);
  assert.equal(chalCall.messages[0].content.includes('SECRET_DG8'), false, 'zero private guard in opposing side signing call');
  assert.equal(chalCall.messages[0].content.includes('Sight 32'), false, 'zero corpus text in opposing side signing call');

  assert.equal(writerCalls[0].seat, 'ember11');
  assert.equal(writerCalls[0].messages.length, 1);
  assert.equal(writerCalls[0].messages[0].content, WRITER_POSTURE_PROMPT);

  // Stored in isolated checkpoint fields, NEVER in posture_accepted or conversation_history
  assert.equal(after.debater_posture_exchanges?.defender?.placed, true);
  assert.equal(after.debater_posture_exchanges?.challenger?.placed, true);
  assert.equal(after.synthesis_posture_exchange?.placed, true);
  assert.equal(after.posture_accepted.minimax4, undefined);
  assert.equal(after.posture_accepted.sonnet, undefined);
  assert.equal(after.posture_accepted.ember11, undefined);
  assert.equal(after.posture_warnings, undefined);
  assert.ok(after.enforcer_log.some(l => l.rule === 'D-POSTURE' && l.item === 'DEBATER_POSTURE:defender'));
  assert.ok(after.enforcer_log.some(l => l.rule === 'D-POSTURE' && l.item === 'DEBATER_POSTURE:challenger'));
  assert.ok(after.enforcer_log.some(l => l.rule === 'W-POSTURE' && l.item === 'WRITER_POSTURE:ember11'));

  // 1-return format retry on FAULT
  const faultStages: string[] = [];
  const debFault = await acceptDebaterPostureForSeat(
    cp,
    'challenger',
    CATALOG[1],
    makeMockTransports(req => {
      faultStages.push(req.stage);
      if (req.stage === 'ACCEPT_DEBATER_POSTURE') return { text: 'I agree.' };
      return { text: VALID_DEBATER_ACCEPT_REPLY };
    }),
  );
  assert.deepEqual(faultStages, ['ACCEPT_DEBATER_POSTURE', 'ACCEPT_DEBATER_POSTURE_RETURN']);
  assert.equal(debFault.exchange.status, 'ACCEPT_ON_RETURN');
  assert.equal(debFault.exchange.placed, true);
  assert.equal(debFault.exchange.exchange.length, 4);

  const writerFaultStages: string[] = [];
  const writerFault = await acceptWriterPostureForSeat(
    cp,
    CATALOG[2],
    makeMockTransports(req => {
      writerFaultStages.push(req.stage);
      if (req.stage === 'ACCEPT_WRITER_POSTURE') return { text: 'Understood.' };
      return { text: VALID_WRITER_ACCEPT_REPLY };
    }),
  );
  assert.deepEqual(writerFaultStages, ['ACCEPT_WRITER_POSTURE', 'ACCEPT_WRITER_POSTURE_RETURN']);
  assert.equal(writerFault.exchange.status, 'ACCEPT_ON_RETURN');
  assert.equal(writerFault.exchange.placed, true);

  // Regrade skips debater & synthesis signing
  const regradeCalls: LlmCallRequest[] = [];
  await stageAcceptPosture(
    makeIntakeCp(true),
    makeMockTransports(req => {
      regradeCalls.push(req);
      return {
        text: req.stage === 'ACCEPT_ENFORCER_POSTURE' ? VALID_ENFORCER_ACCEPT_REPLY : VALID_JUDGE_ACCEPT_REPLY,
      };
    }),
  );
  assert.equal(regradeCalls.some(c => c.stage.startsWith('ACCEPT_DEBATER_POSTURE') || c.stage.startsWith('ACCEPT_WRITER_POSTURE')), false);
});

test('DP-3: Signed turn stands right after system text and OUTSIDE slice(-8) in Round 4, in retry calls, and in Synthesis Writer call (with 0 corpus leakage to Plain side)', async () => {
  const cpSigned = await stageAcceptPosture(
    makeIntakeCp(false),
    makeMockTransports(req => {
      if (req.stage === 'ACCEPT_DEBATER_POSTURE') return { text: VALID_DEBATER_ACCEPT_REPLY };
      if (req.stage === 'ACCEPT_WRITER_POSTURE') return { text: VALID_WRITER_ACCEPT_REPLY };
      if (req.stage === 'ACCEPT_ENFORCER_POSTURE') return { text: VALID_ENFORCER_ACCEPT_REPLY };
      return { text: VALID_JUDGE_ACCEPT_REPLY };
    }),
  );

  // Seed 10 stored history messages (> 8!) so rawSideHist.slice(-8) actively trims history!
  const tenHist: Array<{ role: string; content: string }> = [];
  for (let i = 1; i <= 5; i++) {
    tenHist.push({ role: 'user', content: `PRIOR_HIST_USER_${i}` });
    tenHist.push({ role: 'assistant', content: `PRIOR_HIST_ASST_${i}` });
  }
  cpSigned.conversation_history = {
    defender: [...tenHist],
    challenger: [...tenHist],
  };
  cpSigned.rounds = {
    CR1: '## DECLARED CHAIN\n1. D1: Joseph is named father.\n[L1] Luke 2:48 "thy father and I"\n[L4] Standing on rows.',
    DR1: '## DECLARED CHAIN\n1. C1: No man was involved.\n[L1] Matthew 1:18 "before they came together"\n[L4] Standing on rows.',
    CR2: 'Defender R2.',
    DR2: 'Challenger R2.',
    CR3: 'LINK 1: SUPPORTED.\n[L1] Luke 2:48 "thy father and I"\n[L4] Standing on rows.',
    DR3: 'LINK 1: SUPPORTED.\n[L1] Matthew 1:18 "before they came together"\n[L4] Standing on rows.',
    CR4: null,
    DR4: null,
  };

  const calls: LlmCallRequest[] = [];
  const tx = makeMockTransports(req => {
    calls.push(req);
    if (req.stage === 'ROUND_C4') {
      // Trigger C4G retry cleanly by returning a reply that triggers a retry? Or just return valid text; we also test stageSingleRoundRetry directly.
      return { text: '## CLOSING\n[L1] Matthew 1:18 "before they came together"\n[L4] Challenger R4 closing.' };
    }
    return { text: '## CLOSING\n[L1] Luke 2:48 "thy father and I"\n[L4] Defender R4 closing.' };
  });

  // Round 4 for Defender (Oracle) and Challenger (Plain)
  const afterD4 = await stageSingleRound(cpSigned, tx, 'D4');
  const afterC4 = await stageSingleRound(afterD4, tx, 'C4');

  // Verify zero re-signing calls during rounds
  assert.equal(calls.some(c => c.stage.startsWith('ACCEPT_')), false);

  const d4Call = calls.find(c => c.stage === 'ROUND_D4')!;
  const c4Call = calls.find(c => c.stage === 'ROUND_C4')!;
  assert.ok(d4Call && c4Call);

  for (const [label, call] of [
    ['ROUND_D4', d4Call],
    ['ROUND_C4', c4Call],
  ] as const) {
    // Layout: [system (0), posture_user (1), posture_assistant (2), ...last 8 history (3..10), current user (11)] = 12 messages!
    assert.equal(call.messages.length, 12, `${label} must carry system + 2 pinned posture turns + 8 sliced history + 1 current user`);
    assert.equal(call.messages[0].role, 'system');
    assert.equal(call.messages[0].content.includes(DEBATER_POSTURE_PROMPT), false, `${label} signed call must not duplicate posture in system`);
    assert.equal(call.messages[1].role, 'user');
    assert.equal(call.messages[1].content, DEBATER_POSTURE_PROMPT, `${label} messages[1] must be verbatim Text A`);
    assert.equal(call.messages[2].role, 'assistant');
    assert.equal(call.messages[2].content, VALID_DEBATER_ACCEPT_REPLY, `${label} messages[2] must be signed reply`);
    // History was trimmed to last 8 (PRIOR_HIST_USER_2..PRIOR_HIST_ASST_5), proving posture stood OUTSIDE slice(-8)!
    assert.equal(call.messages[3].content, 'PRIOR_HIST_USER_2');
    assert.equal(call.messages[10].content, 'PRIOR_HIST_ASST_5');
    assert.equal(call.messages[11].role, 'user');
  }

  // Exact byte parity of pinned posture user turn between Oracle Defender and Plain Challenger, and 0 private corpus/guard text in Challenger
  assert.equal(d4Call.messages[1].content, c4Call.messages[1].content);
  for (const m of c4Call.messages) {
    assert.equal(m.content.includes('SECRET_DG8_CORPUS_TEXT'), false, 'Plain Challenger must never receive private guard text');
    assert.equal(m.content.includes('SECRET_CONCLUSION_76'), false, 'Plain Challenger must never receive private conclusion text');
  }

  // conversation_history must NOT contain posture turns
  assert.equal(
    afterC4.conversation_history!.defender.some(m => m.content === DEBATER_POSTURE_PROMPT),
    false,
    'posture turn must never be stored in conversation_history.defender',
  );
  assert.equal(
    afterC4.conversation_history!.challenger.some(m => m.content === DEBATER_POSTURE_PROMPT),
    false,
    'posture turn must never be stored in conversation_history.challenger',
  );

  // Retry call (ROUND_C4B) preserves signed turn right after system text with zero duplication
  const cpRetry: DebateCheckpoint = {
    ...afterC4,
    stage_cursor: 'ROUND_C4B',
    pending_round_retry: {
      round_key: 'C4',
      map_key: 'DR4',
      side: 'challenger',
      next_stage: 'SYNTHESIS',
      first_text: 'Draft C4 needing retry.',
      user_prompt: c4Call.messages[c4Call.messages.length - 1].content,
      call_messages: c4Call.messages,
      retry_user_msg: { role: 'user', content: 'Fix C4 formatting.' },
      side_hist: tenHist.slice(-8),
      sheet_rows: [],
      l2_sheet_text: '',
      resend_reasons: ['C4G'],
      lay_suppressed: false,
      lay_check: { pass: true, hits: [] },
      bar_check: { pass: true, hits: [] },
      pin_misses: [],
    },
  };
  const afterRetry = await stageSingleRoundRetry(cpRetry, tx, 'C4');
  const retryCall = calls.find(c => c.stage === 'ROUND_C4B')!;
  assert.ok(retryCall, 'ROUND_C4B must be called');
  assert.equal(retryCall.messages[0].role, 'system');
  assert.equal(retryCall.messages[1].content, DEBATER_POSTURE_PROMPT);
  assert.equal(retryCall.messages[2].content, VALID_DEBATER_ACCEPT_REPLY);
  assert.equal(
    retryCall.messages.filter(m => m.content === DEBATER_POSTURE_PROMPT).length,
    1,
    'retry must not duplicate pinned posture turn',
  );

  // Synthesis Writer call places [system, posture_user (Text B), posture_assistant, user]
  const afterSyn = await stageSynthesis(afterRetry, tx);
  const synCall = calls.find(c => c.stage === 'SYNTHESIS')!;
  assert.ok(synCall, 'SYNTHESIS must be called');
  assert.equal(synCall.messages.length, 4);
  assert.equal(synCall.messages[0].role, 'system');
  assert.equal(synCall.messages[0].content.includes(WRITER_POSTURE_PROMPT), false);
  assert.equal(synCall.messages[1].role, 'user');
  assert.equal(synCall.messages[1].content, WRITER_POSTURE_PROMPT);
  assert.equal(synCall.messages[2].role, 'assistant');
  assert.equal(synCall.messages[2].content, VALID_WRITER_ACCEPT_REPLY);
  assert.equal(synCall.messages[3].role, 'user');
  assert.equal(afterSyn.posture_warnings, undefined);
});

test('DP-4: Unsigned fallback (refusal/error/missing) places the full posture after the system text and stores deduplicated warning for Defender, Challenger, and Synthesis Writer', async () => {
  const cpRefused = await stageAcceptPosture(
    makeIntakeCp(false),
    makeMockTransports(req => {
      if (req.stage === 'ACCEPT_DEBATER_POSTURE') {
        if (req.seat === 'minimax4') return { text: 'I refuse to accept this debater posture.' };
        throw new Error('simulated challenger signing timeout');
      }
      if (req.stage === 'ACCEPT_WRITER_POSTURE') {
        return { text: 'I cannot accept this writer posture.' };
      }
      if (req.stage === 'ACCEPT_ENFORCER_POSTURE') return { text: VALID_ENFORCER_ACCEPT_REPLY };
      return { text: VALID_JUDGE_ACCEPT_REPLY };
    }),
  );

  assert.equal(cpRefused.debater_posture_exchanges?.defender?.status, 'REFUSE');
  assert.equal(cpRefused.debater_posture_exchanges?.defender?.placed, false);
  assert.equal(cpRefused.debater_posture_exchanges?.challenger?.status, 'ERROR');
  assert.equal(cpRefused.debater_posture_exchanges?.challenger?.placed, false);
  assert.equal(cpRefused.synthesis_posture_exchange?.status, 'REFUSE');
  assert.equal(cpRefused.synthesis_posture_exchange?.placed, false);
  assert.equal(cpRefused.posture_warnings?.length, 3, 'all 3 unsigned roles record stored warnings at intake');
  assert.ok(cpRefused.posture_warnings!.some(w => w.startsWith('Defender (minimax-m4)')));
  assert.ok(cpRefused.posture_warnings!.some(w => w.startsWith('Challenger (claude-sonnet-5-5)')));
  assert.ok(cpRefused.posture_warnings!.some(w => w.startsWith('Synthesis Writer (meta-llama/ember-1.1)')));

  const runCalls: LlmCallRequest[] = [];
  const tx = makeMockTransports(req => {
    runCalls.push(req);
    return { text: '## CLOSING\n[L1] Luke 2:48 "thy father and I"\n[L4] Standing on rows.' };
  });

  const afterD1 = await stageSingleRound(cpRefused, tx, 'D1');
  const afterC1 = await stageSingleRound(afterD1, tx, 'C1');
  const afterSyn = await stageSynthesis(afterC1, tx);

  const d1Call = runCalls.find(c => c.stage === 'ROUND_D1')!;
  const c1Call = runCalls.find(c => c.stage === 'ROUND_C1')!;
  const synCall = runCalls.find(c => c.stage === 'SYNTHESIS')!;

  assert.ok(!d1Call.messages[0].content.includes(DEBATER_POSTURE_PROMPT) && d1Call.messages[1].role === 'user' && d1Call.messages[1].content === DEBATER_POSTURE_PROMPT, 'unsigned Defender places Text A after the system text');
  assert.ok(!c1Call.messages[0].content.includes(DEBATER_POSTURE_PROMPT) && c1Call.messages[1].role === 'user' && c1Call.messages[1].content === DEBATER_POSTURE_PROMPT, 'unsigned Challenger places Text A after the system text');
  assert.ok(synCall.messages[0].content.endsWith(`\n\n${WRITER_POSTURE_PROMPT}`), 'unsigned Writer places Text B after the system text');

  // Idempotent on retry: calling injectDebaterPostureMessages / injectWriterPostureMessages twice never duplicates system head
  const retryDef = injectDebaterPostureMessages(d1Call.messages, cpRefused.debater_posture_exchanges?.defender);
  assert.equal(retryDef[0].content, d1Call.messages[0].content);
  const retrySyn = injectWriterPostureMessages(synCall.messages, cpRefused.synthesis_posture_exchange);
  assert.equal(retrySyn[0].content, synCall.messages[0].content);

  // Deduplicated warnings (still 3, not 6)
  assert.equal(afterSyn.posture_warnings?.length, 3);
});
