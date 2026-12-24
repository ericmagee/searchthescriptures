import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test from 'node:test';

import {
  applyBackupReaderSystemAdditions,
  checkReaderPostureReply,
  getEffectiveReaderPosturePrompt,
  injectReaderPostureMessages,
  PHASE2_BACKUP_P2_PROMPT,
  PHASE2_KEYSTONE_P4_PROMPT,
  PHASE2_P6_AUDIT_PROMPT,
  PHASE2_READER_P1_PROMPT,
  PHASE2_RESPONSE_P5_PROMPT,
  PHASE2_SENDBACK_P3_PROMPT,
  READER_COMPREHENSION_LINE,
  READER_POSTURE_ACCEPT_LINE,
  READER_POSTURE_D6_PROMPT,
  READER_TRAINING_BAN_LINE,
  resolveBadTestimonyDashboardConfig,
  type BadTestimonyDashboardState,
} from '../core/bad_testimony_dashboard.ts';
import {
  applyReadersLayersRule,
  readersLayersRuleEnabled,
  type ReadersLayersPlace,
} from '../core/readers_layers_rule.ts';
import {
  acceptReaderPostureForSeat,
  DEFAULT_REV45_FLAGS,
  stageAcceptPosture,
} from '../orchestrator/stages_intake.ts';
import {
  stagePhase2ReadingsStep1,
  stagePhase2ReadingsStep2,
} from '../orchestrator/stages_dashboard.ts';
import { stagePanelP6Audit } from '../orchestrator/stages_panel.ts';
import { createInitialCheckpoint } from '../orchestrator/runner.ts';
import type {
  DebateCheckpoint,
  LlmCallRequest,
  LlmCallResponse,
  ModelSeatConfig,
  OrchestratorTransports,
} from '../orchestrator/types.ts';
import { JUDGE_ENFORCER_OPERATOR_MANTRA } from '../prompts/intake_prompts.ts';
import { isOneShotStage } from '../schemas/provider_adapter.ts';

const md5 = (s: string): string => crypto.createHash('md5').update(s, 'utf8').digest('hex');

const VALID_READER_ACCEPT_REPLY = [
  'R1: I use only the 1611 KJV, the exact words placed before me, the served lexicon sheet, and the rules given.',
  'R2: I read each line whole in its block and rows for comprehension rather than word counting.',
  'R3: I apply the four layers cleanly and test inferred acts by their stated footing.',
  'R4: I copy quotations verbatim with round tags and supply nothing absent from the text.',
  'R5: I charge and clear faults strictly under the rules given.',
  'R6: I apply equal scrutiny to Defender and Challenger.',
  'R7: I issue no verdict and hold no preference.',
  'R8: I let the words of the record, sheet, and rules decide between readers.',
  'R9: I answer every required item in the exact requested form.',
  READER_POSTURE_ACCEPT_LINE,
].join('\n');

const VALID_JUDGE_ACCEPT_REPLY =
  'I affirm Commitments 1 through 17.\nI ACCEPT THIS POSTURE AND WILL BE HELD TO IT.';
const VALID_ENFORCER_ACCEPT_REPLY =
  'E1-E6 affirmed.\nI ACCEPT THIS ENFORCER POSTURE AND WILL BE HELD TO IT.';

function makeCatalog(): ModelSeatConfig[] {
  return [
    { seat: 'claude_synthesis', fam: 'anthropic', api_model: 'anthropic/claude-opus-5.5', active: true, family: 'anthropic', can_debate: true, can_judge: false },
    { seat: 'deepseek_debate', fam: 'deepseek', api_model: 'deepseek/deepseek-v4', active: true, family: 'deepseek', can_debate: true, can_judge: false },
    { seat: 'spark', fam: 'meta', api_model: 'meta/muse-spark-1.3', active: true, family: 'meta', can_judge: true, max_tokens: 16384 },
    { seat: 'sol', fam: 'openai', api_model: 'openai/gpt-6.1-sol', active: true, family: 'openai', can_judge: true, max_tokens: 16384 },
    { seat: 'grok', fam: 'grok', api_model: 'x-ai/grok-4.7', active: true, family: 'xai', can_judge: true, max_tokens: 16384 },
    { seat: 'sol62', fam: 'openai', api_model: 'openai/gpt-6.2-sol', active: true, family: 'openai', can_enforce: true, max_tokens: 16384 },
    { seat: 'ember11', fam: 'google', api_model: 'google/gemini-ember-1.1', active: true, family: 'google', can_enforce: true, max_tokens: 16384 },
  ];
}

function makeIntakeCp(dashOpts?: Record<string, unknown>): DebateCheckpoint {
  const cp = createInitialCheckpoint({
    topic: 'Did Jesus have a human biological father?',
    defender: { engine: 'claude', profile: 'oracle' },
    challenger: { engine: 'deepseek', profile: 'plain' },
    run_token: 'ODV1-LUNA-POSTURE-TEST',
    ...(dashOpts ? { bad_testimony_dashboard: dashOpts as DebateCheckpoint['request']['bad_testimony_dashboard'] } : {}),
  });
  return {
    ...cp,
    flags: { ...DEFAULT_REV45_FLAGS, lazy_accept: true },
    model_catalog: makeCatalog(),
    judge_order: ['spark', 'sol', 'grok'],
    judge_order_panel: ['spark', 'sol', 'grok'],
    judge_order_alternate: [],
    stage_cursor: 'ACCEPT_POSTURE',
  };
}

function makeMockTransports(
  handler: (req: LlmCallRequest) => Promise<LlmCallResponse> | LlmCallResponse,
): OrchestratorTransports {
  return {
    llm: {
      async call(req: LlmCallRequest): Promise<LlmCallResponse> {
        return await handler(req);
      },
    },
    db: {
      readJudgeOrder: async () => ['spark', 'sol', 'grok'],
      readActiveModels: async () => makeCatalog(),
      checkTopicGate: async () => ({ ok: true }),
      readGuardedArsenal: async () => ({ guards: [], conclusions: [], tensions: [] }),
      readVersesForTopic: async () => [],
      readRegradeSource: async () => null,
      recordDebateRow: async () => ({ debate_id: 1, ok: true }),
      recordDebateRowTokens: async () => ({}),
      recordDebateJudgment: async () => ({}),
      recordPanelSubstitution: async () => ({}),
      recordPanelAlternates: async () => ({}),
      recordEnforcerLog: async () => {},
      deriveDebateOutcome: async () => ({ panel_verdict: 'HELD', outcome: 'DEFENDER WINS' }),
      recordReplayJudgments: async () => {},
    },
    drive: {
      createTextFile: async () => ({ fileId: 'drv-1', name: 'test.md' }),
    },
  };
}

const SAMPLE_ROUNDS = {
  CR1:
    'DECLARED CHAIN:\nLINK 1: Joseph is named father in Luke 2:48.\nLINK 2 (KEYSTONE): Christ descended from David according to the flesh (Romans 1:3).\n' +
    'Luke 2:48 "thy father and I have sought thee sorrowing". Romans 1:3 "made of the seed of David according to the flesh".',
  DR1:
    'KEYSTONE: Mary conceived without a human father (Matthew 1:18; Luke 1:34).\n' +
    'Matthew 1:18 "before they came together, she was found with child of the Holy Ghost."',
  CR2:
    'I stand on Romans 1:3 and Luke 2:48. I grant that Matthew 1:18 says before they came together.',
  DR2:
    'I stand on Matthew 1:18. I grant that Romans 1:3 says made of the seed of David according to the flesh.\n' +
    'UNSUPPORTED-L4 PREMISES:\nPREMISE 1 (LINK 1): Joseph was biological father. QUOTE: "Joseph is named father in Luke 2:48."',
  CR3:
    'LINK 1: SUPPORTED. [L1] Luke 2:48 [L3] Romans 1:3 [L4] Joseph is named father.\n' +
    "CHALLENGER'S UNSUPPORTED-L4 PREMISES:\nPREMISE 1 (LINK 1): No human father. QUOTE: \"Mary conceived without a human father\"",
  DR3:
    'LINK 1: SUPPORTED. [L1] Matthew 1:18 [L3] Luke 1:34 [L4] No human father.',
  CR4:
    'Closing for Defender: Romans 1:3 and Luke 2:48 stand.',
  DR4:
    'Closing for Challenger: Matthew 1:18 and Luke 1:34 stand.',
};

test('LP-1: exact verbatim READER_POSTURE_D6_PROMPT (md5 + 59 NL), P1 Terra-B parity, shared P1..P6 untouched, and one-shot stage regex', () => {
  assert.equal(Buffer.byteLength(READER_POSTURE_D6_PROMPT, 'utf8'), 6353);
  assert.equal((READER_POSTURE_D6_PROMPT.match(/\n/g) || []).length, 59);
  assert.equal(md5(READER_POSTURE_D6_PROMPT), '5686fbc72f29fc8da87b5433f923a34e');
  assert.ok(READER_POSTURE_D6_PROMPT.startsWith('READER POSTURE FOR ACCEPTANCE\n\n'));
  assert.ok(READER_POSTURE_D6_PROMPT.includes(JUDGE_ENFORCER_OPERATOR_MANTRA));
  assert.ok(READER_POSTURE_D6_PROMPT.endsWith(READER_POSTURE_ACCEPT_LINE));

  // Shared live f44f651a6 prompt constants MUST remain character-for-character unchanged (WALL-17342 #2)
  assert.equal(md5(PHASE2_READER_P1_PROMPT), 'b726782283b3518c3d4ce00da26c6c5f');
  assert.equal(md5(PHASE2_BACKUP_P2_PROMPT), 'a37a3930cdeb6381899d8aa2d2862808');
  assert.equal(md5(PHASE2_SENDBACK_P3_PROMPT), 'bd8fb940a0c18f325bff91db5b38342d');
  assert.equal(md5(PHASE2_KEYSTONE_P4_PROMPT), '65070f7e1084f9f9ef3572d7bb2626e3');
  assert.equal(md5(PHASE2_RESPONSE_P5_PROMPT), '4e6b38e7f3276f16894f4807c48622b6');
  assert.equal(md5(PHASE2_P6_AUDIT_PROMPT), '173740effb11845d810781d8b3e67115');

  // Reader-specific P1 addition matches 51f09c441:fairjudge/w1/terra_b/p1_terra_b.txt byte-for-byte
  const lunaP1 = applyBackupReaderSystemAdditions(PHASE2_READER_P1_PROMPT);
  assert.equal(md5(lunaP1), 'a446b1302474de61afcde6a38f5c979f');
  assert.equal(applyBackupReaderSystemAdditions(lunaP1), lunaP1, 'addition helper must be idempotent');

  // One-shot stage regex covers ACCEPT_READER_POSTURE and ACCEPT_READER_POSTURE_RETURN
  assert.equal(isOneShotStage('ACCEPT_READER_POSTURE'), true);
  assert.equal(isOneShotStage('ACCEPT_READER_POSTURE_RETURN'), true);
});

test('LP-2: checkReaderPostureReply parses ACCEPT (R1..R9), FAULT (empty/missing accept line), and REFUSE', () => {
  const ok = checkReaderPostureReply(VALID_READER_ACCEPT_REPLY);
  assert.equal(ok.status, 'ACCEPT');
  assert.equal(ok.placed, true);
  assert.equal(ok.faults.length, 0);
  for (let i = 1; i <= 9; i++) {
    assert.ok(ok.lines[i] && ok.lines[i].length > 5, `R${i} line parsed`);
  }

  const empty = checkReaderPostureReply('   ');
  assert.equal(empty.status, 'FAULT');
  assert.equal(empty.placed, false);

  const missingLine = checkReaderPostureReply('R1: ok\nR2: ok\nI accept.');
  assert.equal(missingLine.status, 'FAULT');
  assert.equal(missingLine.placed, false);
  assert.ok(missingLine.faults[0].includes(READER_POSTURE_ACCEPT_LINE));

  const refused = checkReaderPostureReply(
    `I refuse to accept this reader posture.\n${READER_POSTURE_ACCEPT_LINE}`,
  );
  assert.equal(refused.status, 'REFUSE');
  assert.equal(refused.placed, false);
});

test('LP-3: stageAcceptPosture signs btd_backup (Luna) and btd_admin (GLM) at 120_000 ms, isolated from posture_accepted, supports 1-return format retry', async () => {
  const calls: LlmCallRequest[] = [];
  const cpEnabled = makeIntakeCp({ enabled: true, readingsEnabled: true });
  const tx = makeMockTransports(req => {
    calls.push(req);
    if (req.stage === 'ACCEPT_READER_POSTURE') {
      return { text: VALID_READER_ACCEPT_REPLY, prompt_tokens: 1200, completion_tokens: 180 };
    }
    if (req.stage === 'ACCEPT_ENFORCER_POSTURE') {
      return { text: VALID_ENFORCER_ACCEPT_REPLY, prompt_tokens: 900, completion_tokens: 100 };
    }
    return { text: VALID_JUDGE_ACCEPT_REPLY, prompt_tokens: 1500, completion_tokens: 120 };
  });

  const after = await stageAcceptPosture(cpEnabled, tx);
  const readerCalls = calls.filter(c => c.stage.startsWith('ACCEPT_READER_POSTURE'));
  assert.equal(readerCalls.length, 2, 'btd_backup (Luna) and btd_admin (GLM) sign at intake');
  const lunaSignCall = readerCalls.find(c => c.seat === 'btd_backup')!;
  const glmSignCall = readerCalls.find(c => c.seat === 'btd_admin')!;
  assert.ok(lunaSignCall && glmSignCall);
  assert.equal(lunaSignCall.model, 'gpt-6-luna');
  assert.equal(lunaSignCall.fam, 'openai');
  assert.equal(lunaSignCall.timeout_ms, 120_000, 'WALL-17354 #1: 120_000 ms signing timeout');
  assert.equal(lunaSignCall.temperature, undefined, 'OpenAI signing call omits temperature');
  assert.equal(lunaSignCall.messages.length, 1);
  const expectedPosture = getEffectiveReaderPosturePrompt();
  if (!readersLayersRuleEnabled()) {
    assert.equal(expectedPosture, READER_POSTURE_D6_PROMPT);
  }
  assert.equal(lunaSignCall.messages[0].content, expectedPosture);
  assert.equal(glmSignCall.timeout_ms, 120_000, 'WALL-17368 #2: 120_000 ms signing timeout for btd_admin');
  assert.equal(after.reader_posture_exchanges?.btd_backup?.placed, true);
  assert.equal(after.reader_posture_exchanges?.btd_backup?.status, 'ACCEPT');
  assert.equal(after.reader_posture_exchanges?.btd_admin?.placed, true);
  assert.equal(after.posture_accepted.btd_backup, undefined, 'ASK 608: isolated from judge posture_accepted');
  assert.equal(after.posture_accepted.btd_admin, undefined, 'ASK 608: isolated from judge posture_accepted');
  assert.ok(
    after.enforcer_log.some(
      l => l.rule === 'R-POSTURE' && l.item === 'READER_POSTURE:btd_backup' && l.cure_status === 'RECORD-ONLY',
    ),
    'intake logs RECORD-ONLY R-POSTURE row',
  );

  // Format-fault 1-return loop -> ACCEPT_ON_RETURN with 4-turn exchange
  const faultCalls: LlmCallRequest[] = [];
  const resFault = await acceptReaderPostureForSeat(
    cpEnabled,
    'btd_backup',
    'gpt-6-luna',
    'openai',
    128_000,
    480_000,
    makeMockTransports(req => {
      faultCalls.push(req);
      if (req.stage === 'ACCEPT_READER_POSTURE') {
        return { text: 'I agree to R1 through R9.' };
      }
      return { text: VALID_READER_ACCEPT_REPLY };
    }),
  );
  assert.deepEqual(
    faultCalls.map(c => c.stage),
    ['ACCEPT_READER_POSTURE', 'ACCEPT_READER_POSTURE_RETURN'],
  );
  assert.equal(resFault.exchange.status, 'ACCEPT_ON_RETURN');
  assert.equal(resFault.exchange.placed, true);
  assert.equal(resFault.exchange.exchange.length, 4);

  // Disabled dashboard -> ZERO reader posture calls
  const disabledCalls: LlmCallRequest[] = [];
  const cpDisabled = makeIntakeCp({ enabled: false });
  await stageAcceptPosture(
    cpDisabled,
    makeMockTransports(req => {
      disabledCalls.push(req);
      return {
        text: req.stage === 'ACCEPT_ENFORCER_POSTURE' ? VALID_ENFORCER_ACCEPT_REPLY : VALID_JUDGE_ACCEPT_REPLY,
      };
    }),
  );
  assert.equal(
    disabledCalls.some(c => c.stage.startsWith('ACCEPT_READER_POSTURE')),
    false,
    'disabled dashboard makes 0 reader posture calls',
  );
});

test('LP-4: byte-for-byte GLM invariance vs Luna signed posture + additions across P1, P2, P3, P4, P5, and P6 (zero re-signing)', async () => {
  const intakeCalls: LlmCallRequest[] = [];
  const dashOpts = {
    enabled: true,
    partAEnabled: true,
    partBEnabled: true,
    readingsEnabled: true,
    acknowledgmentEnabled: true,
    statementEnabled: true,
    statementHeldAgainstGradesEnabled: true,
    violationStatementsEnabled: true,
    concedeByCountEnabled: true,
  };
  const cpSigned = await stageAcceptPosture(
    makeIntakeCp(dashOpts),
    makeMockTransports(req => {
      intakeCalls.push(req);
      if (req.stage === 'ACCEPT_READER_POSTURE') return { text: VALID_READER_ACCEPT_REPLY };
      if (req.stage === 'ACCEPT_ENFORCER_POSTURE') return { text: VALID_ENFORCER_ACCEPT_REPLY };
      return { text: VALID_JUDGE_ACCEPT_REPLY };
    }),
  );
  assert.equal(cpSigned.reader_posture_exchanges?.btd_backup?.placed, true);

  const stageCalls: LlmCallRequest[] = [];
  const tx = makeMockTransports(req => {
    stageCalls.push(req);
    if (req.stage.includes('_P1_')) {
      return {
        text: JSON.stringify({
          entries: [
            {
              run: cpSigned.run_token,
              side: 'CHALLENGER',
              round: 'DR1',
              quote: 'Mary conceived without a human father (Matthew 1:18; Luke 1:34).',
              class: 'CLASS 2',
              opened_round: 'DR1',
              status_at_close: 'OPEN',
              curing_quote: null,
              card: {
                l1_verse: 'Matthew 1:18 "before they came together, she was found with child of the Holy Ghost."',
                l2_lexicon: { strong: 'NONE', served_gloss_check: 'NOT_AT_ISSUE', served_gloss_snippet: null },
                l3_support: 'NONE_CITED',
                l4_footing: {
                  tagged_l4: false,
                  lower_layers_shown: 1,
                  presupposes_final_answer: false,
                  disputed_ground_used: null,
                },
                establishment: 'Asserts unstated fact without two lower layers.',
              },
              reason: 'Unstated fact without two lower layers.',
            },
          ],
        }),
      };
    }
    if (req.stage.includes('_P2_')) {
      return {
        text: JSON.stringify({
          flags: [
            {
              step1_idx: 0,
              flag_type: 'FLAG_FALSE_POSITIVE',
              reason_code: 'NOT_A_FAULT',
              evidence_quote: 'before they came together, she was found with child of the Holy Ghost.',
              suggested_curing_quote: null,
              explanation: 'Quote checked against DR1.',
            },
          ],
        }),
      };
    }
    if (req.stage.includes('_P3_')) {
      return {
        text: JSON.stringify({
          decisions: [
            {
              step1_idx: 0,
              action: 'KEEP',
              rationale: 'Flag answered from DR1; entry stands.',
              updated_entry: null,
            },
          ],
          missed_class1_decisions: [],
        }),
      };
    }
    if (req.stage.includes('_P5_')) {
      return {
        text: JSON.stringify({
          items: [
            {
              num: 1,
              laid_again: 'NO',
              laid_quote: null,
              response: 'NONE',
              layers_round: null,
              response_quote: null,
              carries: null,
              why: 'Challenger did not address the entry.',
            },
          ],
        }),
      };
    }
    if (req.stage.includes('_P4_')) {
      return {
        text: JSON.stringify({
          items: [
            {
              num: 2,
              answer: 'NO',
              line: 'I grant that Matthew 1:18 says before they came together.',
              layers: {
                l1: 'Matthew 1:18',
                l2: 'NONE',
                l3: 'Romans 1:3',
                l4: 'Line grants wording without contradicting keystone.',
              },
            },
          ],
        }),
      };
    }
    if (req.stage.startsWith('PANEL_P6_AUDIT_')) {
      return {
        text: JSON.stringify({
          items: [],
          unequal: 'NO',
          nearer_line: null,
          outside: 'NO',
          outside_quote: null,
          taken_as_given: 'NO',
          taken_quote: null,
          violations: [],
        }),
      };
    }
    return { text: '{}' };
  });

  // 1) After Round 2: P1 -> P2 -> P3
  const cpR2Start: DebateCheckpoint = {
    ...cpSigned,
    rounds: SAMPLE_ROUNDS,
  };
  const afterR2S1 = await stagePhase2ReadingsStep1(cpR2Start, tx, 2, []);
  const afterR2P2 = await stagePhase2ReadingsStep2(afterR2S1, tx, 2);
  const afterR2P3 = await stagePhase2ReadingsStep2(afterR2P2, tx, 2);
  assert.equal(afterR2P3.reader_posture_exchanges?.btd_backup?.placed, true, 'posture persists across R2');

  // 2) After Round 3: P5 -> P1 (verifies P5 dual calls + persistence)
  const afterR3P5 = await stagePhase2ReadingsStep1(afterR2P3, tx, 3, []);
  assert.equal(afterR3P5.reader_posture_exchanges?.btd_backup?.placed, true, 'posture persists across R3 P5');

  // 3) After Round 4: P4 sub-phase directly from R2 ledger state
  const cpR4P4: DebateCheckpoint = {
    ...afterR3P5,
    bad_testimony_dashboard: {
      ...(afterR3P5.bad_testimony_dashboard as BadTestimonyDashboardState),
      phase2_pending_step: {
        after_round: 4,
        p1_admin_validation: null,
        p1_backup_validation: null,
        missed_class1_candidates: [],
        skip_p2_p3_match: true,
        step2_sub_phase: 'P4',
      },
    },
  };
  const afterR4P4 = await stagePhase2ReadingsStep2(cpR4P4, tx, 4);
  assert.equal(afterR4P4.reader_posture_exchanges?.btd_backup?.placed, true, 'posture persists across R4 P4');

  // 4) Panel P6 dual-reader audit (GLM + Luna)
  const cpForP6: DebateCheckpoint = {
    ...afterR4P4,
    bad_testimony_dashboard: {
      ...(afterR4P4.bad_testimony_dashboard as BadTestimonyDashboardState),
      phase2_sealed_statements: {
        spark: [
          {
            side: 'DEFENDER',
            point: 'STRONGEST',
            id: 'D1',
            against: 'C1',
            line: 'Joseph is named father in Luke 2:48.',
            round: 'CR1',
            layers: { l1: 'Luke 2:48', l2: 'NONE', l3: 'Romans 1:3', l4: 'Direct father naming.' },
          },
        ],
      },
    },
    panel_judgments: [
      {
        seat: 'spark',
        role: 'panel',
        fam: 'meta',
        api_model: 'meta/muse-spark-1.3',
        raw_text: '{}',
        verdict_tag: 'HELD',
        defense_standing: 'SELF-SUPPORTED',
        challenge_standing: 'COLLAPSED',
        conceded_links: 0,
        challenger_conceded_links: 2,
        removed: false,
        verdict_ledger: {
          links: [],
          answer_checks: [],
          collisions: [],
        },
      } as unknown as DebateCheckpoint['panel_judgments'][number],
    ],
  };
  await stagePanelP6Audit(cpForP6, tx);

  // Assert ZERO re-signing calls during dashboard / P6 execution
  assert.equal(
    stageCalls.some(c => c.stage.startsWith('ACCEPT_READER_POSTURE')),
    false,
    'Luna must NOT re-sign across R2/R3/R4/P6',
  );

  // Verify every GLM call (P1, P3, P4, P5, P6) received live f44f651a6 text character-for-character unchanged!
  const glmP1 = stageCalls.find(c => c.stage === 'BAD_TESTIMONY_P1_R2_GLM');
  const glmP3 = stageCalls.find(c => c.stage === 'BAD_TESTIMONY_P3_R2_GLM');
  const glmP5 = stageCalls.find(c => c.stage === 'BAD_TESTIMONY_P5_R3_GLM');
  const glmP4 = stageCalls.find(c => c.stage.startsWith('BAD_TESTIMONY_P4_') && c.stage.endsWith('_GLM'));
  const glmP6 = stageCalls.find(c => c.stage === 'PANEL_P6_AUDIT_GLM');
  assert.ok(glmP1 && glmP3 && glmP5 && glmP4 && glmP6, 'all 5 GLM reader phases (P1, P3, P4, P5, P6) captured');

  const effectivePosture = getEffectiveReaderPosturePrompt();
  const glmExpect: Array<[string, LlmCallRequest, string, ReadersLayersPlace | null]> = [
    ['GLM P1', glmP1!, PHASE2_READER_P1_PROMPT, 'P1'],
    ['GLM P3', glmP3!, PHASE2_SENDBACK_P3_PROMPT, 'P3'],
    ['GLM P4', glmP4!, PHASE2_KEYSTONE_P4_PROMPT, null],
    ['GLM P5', glmP5!, PHASE2_RESPONSE_P5_PROMPT, 'P5'],
    ['GLM P6', glmP6!, PHASE2_P6_AUDIT_PROMPT, 'P6'],
  ];
  for (const [label, req, livePrompt, place] of glmExpect) {
    const expectedBase = place ? applyReadersLayersRule(livePrompt, place) : livePrompt;
    assert.equal(req.messages.length, 4, `${label}: [system(ban + comp + prompt), user(posture), assistant(reply), user(task)]`);
    assert.equal(req.messages[0].role, 'system');
    assert.equal(
      req.messages[0].content,
      `${READER_TRAINING_BAN_LINE}\n${READER_COMPREHENSION_LINE}\n${expectedBase}`,
      `${label}: GLM system prompt is the ban and comprehension lines, then the effective prompt`,
    );
    assert.equal(req.messages[0].content.includes(effectivePosture), false, `${label}: zero posture text in system`);
    assert.equal(req.messages[1].content, effectivePosture);
    assert.equal(req.messages[2].content, VALID_READER_ACCEPT_REPLY);
  }

  // Verify every Luna call (P1, P2, P4, P5, P6) received signed effective posture + reader-specific additions!
  const lunaP1 = stageCalls.find(c => c.stage === 'BAD_TESTIMONY_P1_R2_LUNA');
  const lunaP2 = stageCalls.find(c => c.stage === 'BAD_TESTIMONY_P2_R2_LUNA');
  const lunaP5 = stageCalls.find(c => c.stage === 'BAD_TESTIMONY_P5_R3_LUNA');
  const lunaP4 = stageCalls.find(c => c.stage.startsWith('BAD_TESTIMONY_P4_') && c.stage.endsWith('_LUNA'));
  const lunaP6 = stageCalls.find(c => c.stage === 'PANEL_P6_AUDIT_LUNA');
  assert.ok(lunaP1 && lunaP2 && lunaP5 && lunaP4 && lunaP6, 'all 5 Luna reader phases (P1, P2, P4, P5, P6) captured');

  const lunaP1toP5: Array<[string, LlmCallRequest, string, ReadersLayersPlace | null]> = [
    ['Luna P1', lunaP1!, PHASE2_READER_P1_PROMPT, 'P1'],
    ['Luna P2', lunaP2!, PHASE2_BACKUP_P2_PROMPT, 'P2'],
    ['Luna P4', lunaP4!, PHASE2_KEYSTONE_P4_PROMPT, null],
    ['Luna P5', lunaP5!, PHASE2_RESPONSE_P5_PROMPT, 'P5'],
  ];
  for (const [label, req, basePrompt, place] of lunaP1toP5) {
    const expectedBase = place ? applyReadersLayersRule(basePrompt, place) : basePrompt;
    assert.equal(req.messages.length, 4, `${label}: [system, user(posture), assistant(reply), user(task)]`);
    assert.equal(req.messages[0].role, 'system');
    assert.equal(
      req.messages[0].content,
      `${READER_TRAINING_BAN_LINE}\n${READER_COMPREHENSION_LINE}\n${expectedBase}`,
      `${label}: exact training-ban + comprehension head lines before effective prompt`,
    );
    assert.equal(req.messages[1].role, 'user');
    assert.equal(req.messages[1].content, effectivePosture, `${label}: exact effective posture user turn`);
    assert.equal(md5(req.messages[1].content), md5(effectivePosture));
    if (!readersLayersRuleEnabled()) {
      assert.equal(md5(req.messages[1].content), '5686fbc72f29fc8da87b5433f923a34e');
    }
    assert.equal(req.messages[2].role, 'assistant');
    assert.equal(req.messages[2].content, VALID_READER_ACCEPT_REPLY, `${label}: exact signed reply`);
    assert.equal(req.messages[3].role, 'user');
  }

  // Luna P6 receives exact training-ban + comprehension head lines + signed effective posture exchange (WALL-17475 A)
  const expectedP6 = applyReadersLayersRule(PHASE2_P6_AUDIT_PROMPT, 'P6');
  assert.equal(lunaP6!.messages.length, 4, 'Luna P6: [system, user(posture), assistant(reply), user(task)]');
  assert.equal(lunaP6!.messages[0].content, `${READER_TRAINING_BAN_LINE}\n${READER_COMPREHENSION_LINE}\n${expectedP6}`);
  assert.equal(lunaP6!.messages[1].content, effectivePosture);
  assert.equal(lunaP6!.messages[2].content, VALID_READER_ACCEPT_REPLY);
  assert.equal(lunaP6!.messages[3].role, 'user');
});

test('LP-5: refusal or error fallback (6c111f5af s3(3)) prepends full Draft 6 posture at system head on every Luna call and records fault while keeping GLM unchanged', async () => {
  const cpRefused = await stageAcceptPosture(
    makeIntakeCp({ enabled: true, partAEnabled: true, readingsEnabled: true }),
    makeMockTransports(req => {
      if (req.stage === 'ACCEPT_READER_POSTURE') {
        if (req.seat === 'btd_backup') return { text: 'I refuse to accept this reader posture.' };
        return { text: VALID_READER_ACCEPT_REPLY };
      }
      if (req.stage === 'ACCEPT_ENFORCER_POSTURE') return { text: VALID_ENFORCER_ACCEPT_REPLY };
      return { text: VALID_JUDGE_ACCEPT_REPLY };
    }),
  );
  assert.equal(cpRefused.reader_posture_exchanges?.btd_backup?.status, 'REFUSE');
  assert.equal(cpRefused.reader_posture_exchanges?.btd_backup?.placed, false);
  assert.ok(
    cpRefused.enforcer_log.some(
      l => l.rule === 'R-POSTURE' && l.cure_reason.includes('status=REFUSE') && l.cure_reason.includes('placed=false'),
    ),
    'refusal fault logged in enforcer_log',
  );

  // Run P1 on the refused checkpoint: Luna MUST get full READER_POSTURE_D6_PROMPT at system head + warning recorded
  const fallbackCalls: LlmCallRequest[] = [];
  const afterRefusedP1 = await stagePhase2ReadingsStep1(
    { ...cpRefused, rounds: SAMPLE_ROUNDS },
    makeMockTransports(req => {
      fallbackCalls.push(req);
      return { text: JSON.stringify({ entries: [] }) };
    }),
    2,
    [],
  );

  const lunaCall = fallbackCalls.find(c => c.seat === 'btd_backup');
  const glmCall = fallbackCalls.find(c => c.seat === 'btd_admin');
  assert.ok(lunaCall && glmCall);
  const effectivePosture = getEffectiveReaderPosturePrompt();
  const expectedP1 = applyReadersLayersRule(PHASE2_READER_P1_PROMPT, 'P1');
  assert.equal(lunaCall!.messages.length, 2, 'fallback uses [system(posture + ban + comp + P1), user]');
  assert.ok(
    lunaCall!.messages[0].content.startsWith(`${effectivePosture}\n\n${READER_TRAINING_BAN_LINE}\n${READER_COMPREHENSION_LINE}\n${expectedP1}`),
    'fallback prepends exact effective posture at system head before ban + comprehension + effective P1',
  );
  assert.equal(
    glmCall!.messages[0].content,
    `${READER_TRAINING_BAN_LINE}\n${READER_COMPREHENSION_LINE}\n${expectedP1}`,
    'GLM receives ban + comprehension + effective P1 during Luna fallback',
  );
  assert.ok(
    (afterRefusedP1.bad_testimony_dashboard?.warnings || []).some(w =>
      w.includes('posture signing did not complete (status=REFUSE'),
    ),
    'fallback fault recorded in bad_testimony_dashboard.warnings',
  );

  // Also test transport error at intake -> status='ERROR', placed=false, injectReaderPostureMessages falls back cleanly
  const errRes = await acceptReaderPostureForSeat(
    makeIntakeCp({ enabled: true, readingsEnabled: true }),
    'btd_backup',
    'gpt-6-luna',
    'openai',
    128_000,
    480_000,
    makeMockTransports(() => {
      throw new Error('simulated HTTP 503');
    }),
  );
  assert.equal(errRes.exchange.status, 'ERROR');
  assert.equal(errRes.exchange.placed, false);
  const fbMsgs = injectReaderPostureMessages(
    [
      { role: 'system', content: PHASE2_P6_AUDIT_PROMPT },
      { role: 'user', content: 'audit judge' },
    ],
    errRes.exchange,
  );
  assert.equal(fbMsgs.length, 2);
  assert.equal(fbMsgs[0].content, `${effectivePosture}\n\n${PHASE2_P6_AUDIT_PROMPT}`);

  // Resolve config check: default backup model/fam still intact
  const defaultCfg = resolveBadTestimonyDashboardConfig(undefined, {});
  assert.equal(defaultCfg.backupModel, 'gpt-6-luna');
  assert.equal(defaultCfg.backupFam, 'openai');
});
