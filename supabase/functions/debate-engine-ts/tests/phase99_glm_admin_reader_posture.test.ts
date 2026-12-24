import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

import {
  applyBackupReaderSystemAdditions,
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
  stageBadTestimonyDashboard,
  stageBadTestimonyDashboardStep2,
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

const md5 = (s: string): string => crypto.createHash('md5').update(s, 'utf8').digest('hex');

const VALID_GLM_ACCEPT_REPLY = [
  'GLM-SIGNED-MARKER',
  'R1: Record only and training-knowledge ban accepted.',
  'R2: Comprehension over word counting accepted.',
  'R3: Four layers and footing test accepted.',
  'R4: Verbatim quotations only, no gaps filled.',
  'R5: Only the rules given.',
  'R6: Equal scrutiny for Defender and Challenger.',
  'R7: No verdict and no preference.',
  'R8: Words of the record decide between readers.',
  'R9: Every item answered in exact form.',
  READER_POSTURE_ACCEPT_LINE,
].join('\n');

const VALID_LUNA_ACCEPT_REPLY = [
  'LUNA-SIGNED-MARKER',
  'R1: Record only.',
  'R2: Comprehension.',
  'R3: Four layers.',
  'R4: Verbatim quotes.',
  'R5: Rules given.',
  'R6: Equal scrutiny.',
  'R7: No verdict.',
  'R8: Words decide.',
  'R9: Whole work.',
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
    run_token: 'ODV1-GLM-POSTURE-TEST',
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
  CR4: 'Closing for Defender: Romans 1:3 and Luke 2:48 stand.',
  DR4: 'Closing for Challenger: Matthew 1:18 and Luke 1:34 stand.',
};

test('GP-1: strictly one copy of Draft 6 posture constants and all 6 live P1..P6 system prompts unchanged', () => {
  const coreSrc = fs.readFileSync(
    path.resolve(import.meta.dirname, '../core/bad_testimony_dashboard.ts'),
    'utf8',
  );
  assert.equal((coreSrc.match(/export const READER_POSTURE_D6_PROMPT\b/g) || []).length, 1);
  assert.equal((coreSrc.match(/export const READER_POSTURE_ACCEPT_LINE\b/g) || []).length, 1);
  assert.equal(md5(READER_POSTURE_D6_PROMPT), '5686fbc72f29fc8da87b5433f923a34e');
  assert.equal((READER_POSTURE_D6_PROMPT.match(/\n/g) || []).length, 59);

  // Live 479866c80 shared P1..P6 constants MUST stay 100% character-for-character unchanged (WALL-17368 #2)
  assert.equal(md5(PHASE2_READER_P1_PROMPT), 'b726782283b3518c3d4ce00da26c6c5f');
  assert.equal(md5(PHASE2_BACKUP_P2_PROMPT), 'a37a3930cdeb6381899d8aa2d2862808');
  assert.equal(md5(PHASE2_SENDBACK_P3_PROMPT), 'bd8fb940a0c18f325bff91db5b38342d');
  assert.equal(md5(PHASE2_KEYSTONE_P4_PROMPT), '65070f7e1084f9f9ef3572d7bb2626e3');
  assert.equal(md5(PHASE2_RESPONSE_P5_PROMPT), '4e6b38e7f3276f16894f4807c48622b6');
  assert.equal(md5(PHASE2_P6_AUDIT_PROMPT), '173740effb11845d810781d8b3e67115');
});

test('GP-2: stageAcceptPosture signs BOTH btd_admin (GLM) and btd_backup (Luna) at 120_000 ms with 1-return retry and ASK 608 isolation', async () => {
  const calls: LlmCallRequest[] = [];
  const cpEnabled = makeIntakeCp({ enabled: true, readingsEnabled: true });
  const after = await stageAcceptPosture(
    cpEnabled,
    makeMockTransports(req => {
      calls.push(req);
      if (req.stage === 'ACCEPT_READER_POSTURE') {
        return {
          text: req.seat === 'btd_admin' ? VALID_GLM_ACCEPT_REPLY : VALID_LUNA_ACCEPT_REPLY,
          prompt_tokens: 1200,
          completion_tokens: 180,
        };
      }
      if (req.stage === 'ACCEPT_ENFORCER_POSTURE') return { text: VALID_ENFORCER_ACCEPT_REPLY };
      return { text: VALID_JUDGE_ACCEPT_REPLY };
    }),
  );

  const readerCalls = calls.filter(c => c.stage.startsWith('ACCEPT_READER_POSTURE'));
  assert.equal(readerCalls.length, 2);
  const adminSign = readerCalls.find(c => c.seat === 'btd_admin')!;
  const backupSign = readerCalls.find(c => c.seat === 'btd_backup')!;
  assert.ok(adminSign && backupSign);
  assert.equal(adminSign.model, 'glm-5.3-flashx-legal');
  assert.equal(adminSign.fam, 'zai');
  assert.equal(adminSign.timeout_ms, 120_000);
  assert.equal(adminSign.messages.length, 1);
  const expectedPosture = getEffectiveReaderPosturePrompt();
  if (!readersLayersRuleEnabled()) {
    assert.equal(expectedPosture, READER_POSTURE_D6_PROMPT);
  }
  assert.equal(adminSign.messages[0].content, expectedPosture);
  assert.equal(backupSign.model, 'gpt-6-luna');
  assert.equal(backupSign.fam, 'openai');
  assert.equal(backupSign.timeout_ms, 120_000);
  assert.equal(backupSign.temperature, undefined);

  assert.equal(after.reader_posture_exchanges?.btd_admin?.placed, true);
  assert.equal(after.reader_posture_exchanges?.btd_admin?.status, 'ACCEPT');
  assert.equal(after.reader_posture_exchanges?.btd_backup?.placed, true);
  assert.equal(after.posture_accepted.btd_admin, undefined, 'ASK 608: btd_admin isolated from judge posture_accepted');
  assert.equal(after.posture_accepted.btd_backup, undefined, 'ASK 608: btd_backup isolated from judge posture_accepted');
  assert.ok(
    after.enforcer_log.some(
      l => l.rule === 'R-POSTURE' && l.item === 'READER_POSTURE:btd_admin' && l.cure_status === 'RECORD-ONLY',
    ),
  );

  // Format-fault 1-return loop on btd_admin -> ACCEPT_ON_RETURN
  const faultCalls: LlmCallRequest[] = [];
  const resFault = await acceptReaderPostureForSeat(
    cpEnabled,
    'btd_admin',
    'glm-5.3-flashx-legal',
    'zai',
    32_000,
    120_000,
    makeMockTransports(req => {
      faultCalls.push(req);
      if (req.stage === 'ACCEPT_READER_POSTURE') return { text: 'I agree to R1 through R9.' };
      return { text: VALID_GLM_ACCEPT_REPLY };
    }),
  );
  assert.deepEqual(
    faultCalls.map(c => c.stage),
    ['ACCEPT_READER_POSTURE', 'ACCEPT_READER_POSTURE_RETURN'],
  );
  assert.equal(resFault.exchange.status, 'ACCEPT_ON_RETURN');
  assert.equal(resFault.exchange.placed, true);
  assert.equal(resFault.exchange.exchange.length, 4);
});

test('GP-3: btd_admin (GLM) receives signed posture turns across P1, P3, P4, P5, missing-number retries, legacy Step 1/2, and P6 while keeping live system prompts 100% unchanged', async () => {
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
      if (req.stage === 'ACCEPT_READER_POSTURE') {
        return { text: req.seat === 'btd_admin' ? VALID_GLM_ACCEPT_REPLY : VALID_LUNA_ACCEPT_REPLY };
      }
      if (req.stage === 'ACCEPT_ENFORCER_POSTURE') return { text: VALID_ENFORCER_ACCEPT_REPLY };
      return { text: VALID_JUDGE_ACCEPT_REPLY };
    }),
  );

  const stageCalls: LlmCallRequest[] = [];
  let p5GlmMissingTriggered = false;
  let p4GlmMissingTriggered = false;

  const tx = makeMockTransports(req => {
    stageCalls.push(req);
    if (req.stage.includes('_P1_') || req.stage === 'BAD_TESTIMONY_DASHBOARD_ADMIN_STEP1' || req.stage === 'BAD_TESTIMONY_DASHBOARD_BACKUP_STEP1') {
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
    if (req.stage.includes('_P2_') || req.stage === 'BAD_TESTIMONY_DASHBOARD_BACKUP_AUDIT') {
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
    if (req.stage.includes('_P3_') || req.stage === 'BAD_TESTIMONY_DASHBOARD_ADMIN_SENDBACK') {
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
      if (req.stage === 'BAD_TESTIMONY_P5_R3_GLM' && !p5GlmMissingTriggered) {
        p5GlmMissingTriggered = true;
        return { text: JSON.stringify({ items: [] }) };
      }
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
      if (req.stage.endsWith('_GLM') && !p4GlmMissingTriggered) {
        p4GlmMissingTriggered = true;
        return { text: JSON.stringify({ items: [] }) };
      }
      return {
        text: JSON.stringify({
          items: [
            {
              num: 1,
              answer: 'NO',
              line: 'I grant that Romans 1:3 says made of the seed of David according to the flesh.',
              layers: { l1: 'Romans 1:3', l2: 'NONE', l3: 'Luke 2:48', l4: 'No concede.' },
            },
            {
              num: 2,
              answer: 'NO',
              line: 'I grant that Matthew 1:18 says before they came together.',
              layers: { l1: 'Matthew 1:18', l2: 'NONE', l3: 'Romans 1:3', l4: 'No concede.' },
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

  // R2: P1 -> P2 -> P3
  const cpR2Start: DebateCheckpoint = { ...cpSigned, rounds: SAMPLE_ROUNDS };
  const afterR2S1 = await stagePhase2ReadingsStep1(cpR2Start, tx, 2, []);
  const afterR2P2 = await stagePhase2ReadingsStep2(afterR2S1, tx, 2);
  const afterR2P3 = await stagePhase2ReadingsStep2(afterR2P2, tx, 2);

  // R3: P5 (+ GLM _MISSING retry)
  const afterR3P5 = await stagePhase2ReadingsStep1(afterR2P3, tx, 3, []);

  // R4: P4 (+ GLM _MISSING retry)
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

  // Legacy Step 1 -> Step 2 (readingsEnabled=false, partBEnabled=true)
  const cpLegacy = makeIntakeCp({ enabled: true, partAEnabled: true, partBEnabled: true, readingsEnabled: false });
  cpLegacy.rounds = SAMPLE_ROUNDS;
  cpLegacy.reader_posture_exchanges = cpSigned.reader_posture_exchanges;
  const afterLegS1 = await stageBadTestimonyDashboard(cpLegacy, tx);
  await stageBadTestimonyDashboardStep2(afterLegS1, tx);

  // Panel P6 audit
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
        verdict_ledger: { links: [], answer_checks: [], collisions: [] },
      } as unknown as DebateCheckpoint['panel_judgments'][number],
    ],
  };
  await stagePanelP6Audit(cpForP6, tx);

  // Zero re-signing calls across all stages
  assert.equal(stageCalls.some(c => c.stage.startsWith('ACCEPT_READER_POSTURE')), false);

  const effectivePosture = getEffectiveReaderPosturePrompt();
  const glmExpect: Array<[string, string, ReadersLayersPlace]> = [
    ['BAD_TESTIMONY_P1_R2_GLM', PHASE2_READER_P1_PROMPT, 'P1'],
    ['BAD_TESTIMONY_P3_R2_GLM', PHASE2_SENDBACK_P3_PROMPT, 'P3'],
    ['BAD_TESTIMONY_P5_R3_GLM', PHASE2_RESPONSE_P5_PROMPT, 'P5'],
    ['BAD_TESTIMONY_P5_R3_GLM_MISSING', PHASE2_RESPONSE_P5_PROMPT, 'P5'],
    ['BAD_TESTIMONY_DASHBOARD_ADMIN_STEP1', PHASE2_READER_P1_PROMPT, 'P1'],
    ['BAD_TESTIMONY_DASHBOARD_ADMIN_SENDBACK', PHASE2_SENDBACK_P3_PROMPT, 'P3'],
    ['PANEL_P6_AUDIT_GLM', PHASE2_P6_AUDIT_PROMPT, 'P6'],
  ];
  for (const [stageName, expectedSys, place] of glmExpect) {
    const req = stageCalls.find(c => c.stage === stageName);
    const expectedEffectiveSys = applyReadersLayersRule(expectedSys, place);
    assert.ok(req, `expected GLM stage ${stageName} to run`);
    assert.equal(req!.messages.length, 4, `${stageName}: [system, user(posture), assistant(GLM reply), user(task)]`);
    assert.equal(req!.messages[0].content, `${READER_TRAINING_BAN_LINE}\n${READER_COMPREHENSION_LINE}\n${expectedEffectiveSys}`, `${stageName}: comprehension line, then the effective prompt`);
    assert.equal(req!.messages[1].content, effectivePosture);
    assert.equal(req!.messages[2].content, VALID_GLM_ACCEPT_REPLY);
    assert.equal(JSON.stringify(req!.messages).includes('LUNA-SIGNED-MARKER'), false, `${stageName}: strict reader isolation`);
  }

  // Also check P4 GLM + P4 GLM_MISSING
  const glmP4 = stageCalls.find(c => c.stage.startsWith('BAD_TESTIMONY_P4_') && c.stage.endsWith('_GLM'));
  const glmP4Miss = stageCalls.find(c => c.stage.startsWith('BAD_TESTIMONY_P4_') && c.stage.endsWith('_GLM_MISSING'));
  assert.ok(glmP4 && glmP4Miss, 'P4 GLM and P4 GLM_MISSING both ran');
  for (const req of [glmP4!, glmP4Miss!]) {
    assert.equal(req.messages.length, 4);
    assert.equal(req.messages[0].content, `${READER_TRAINING_BAN_LINE}\n${READER_COMPREHENSION_LINE}\n${PHASE2_KEYSTONE_P4_PROMPT}`);
    assert.equal(req.messages[1].content, effectivePosture);
    assert.equal(req.messages[2].content, VALID_GLM_ACCEPT_REPLY);
  }

  // Verify Luna backup remains 100% intact with its additions + own signed reply
  const lunaP1 = stageCalls.find(c => c.stage === 'BAD_TESTIMONY_P1_R2_LUNA')!;
  assert.equal(lunaP1.messages.length, 4);
  assert.equal(
    lunaP1.messages[0].content,
    applyBackupReaderSystemAdditions(applyReadersLayersRule(PHASE2_READER_P1_PROMPT, 'P1')),
  );
  assert.equal(lunaP1.messages[2].content, VALID_LUNA_ACCEPT_REPLY);
  assert.equal(JSON.stringify(lunaP1.messages).includes('GLM-SIGNED-MARKER'), false);
});

test('GP-4: btd_admin refusal or error falls back cleanly (s3(3)) to system-head posture + warning while keeping live prompt text and Luna intact', async () => {
  const cpAdminRefused = await stageAcceptPosture(
    makeIntakeCp({
      enabled: true,
      partAEnabled: true,
      readingsEnabled: true,
      acknowledgmentEnabled: true,
      statementEnabled: true,
      statementHeldAgainstGradesEnabled: true,
      violationStatementsEnabled: true,
    }),
    makeMockTransports(req => {
      if (req.stage === 'ACCEPT_READER_POSTURE') {
        if (req.seat === 'btd_admin') return { text: 'I refuse to accept this reader posture.' };
        return { text: VALID_LUNA_ACCEPT_REPLY };
      }
      if (req.stage === 'ACCEPT_ENFORCER_POSTURE') return { text: VALID_ENFORCER_ACCEPT_REPLY };
      return { text: VALID_JUDGE_ACCEPT_REPLY };
    }),
  );
  assert.equal(cpAdminRefused.reader_posture_exchanges?.btd_admin?.status, 'REFUSE');
  assert.equal(cpAdminRefused.reader_posture_exchanges?.btd_admin?.placed, false);
  assert.equal(cpAdminRefused.reader_posture_exchanges?.btd_backup?.placed, true);

  const calls: LlmCallRequest[] = [];
  const afterP1 = await stagePhase2ReadingsStep1(
    { ...cpAdminRefused, rounds: SAMPLE_ROUNDS },
    makeMockTransports(req => {
      calls.push(req);
      return { text: JSON.stringify({ entries: [] }) };
    }),
    2,
    [],
  );

  const effectivePosture = getEffectiveReaderPosturePrompt();
  const expectedP1 = applyReadersLayersRule(PHASE2_READER_P1_PROMPT, 'P1');
  const glmP1 = calls.find(c => c.seat === 'btd_admin')!;
  const lunaP1 = calls.find(c => c.seat === 'btd_backup')!;
  assert.equal(glmP1.messages.length, 2, 'refused GLM falls back to [system(posture + effective P1), user]');
  assert.equal(
    glmP1.messages[0].content,
    `${effectivePosture}\n\n${READER_TRAINING_BAN_LINE}\n${READER_COMPREHENSION_LINE}\n${expectedP1}`,
    'GLM fallback: posture, then the comprehension line, then effective P1',
  );
  assert.equal(
    glmP1.messages[0].content.includes(`${READER_TRAINING_BAN_LINE}\n${READER_COMPREHENSION_LINE}`),
    true,
  );
  assert.equal(lunaP1.messages.length, 4, 'Luna stays on signed 4-turn exchange during GLM refusal');
  assert.equal(lunaP1.messages[2].content, VALID_LUNA_ACCEPT_REPLY);
  assert.ok(
    (afterP1.bad_testimony_dashboard?.warnings || []).some(w =>
      w.includes('Admin reader (glm-5.3-flashx-legal) posture signing did not complete (status=REFUSE'),
    ),
  );

  // Also test P6 fallback on refused btd_admin
  const p6Calls: LlmCallRequest[] = [];
  const cpP6Refused: DebateCheckpoint = {
    ...afterP1,
    bad_testimony_dashboard: {
      ...(afterP1.bad_testimony_dashboard as BadTestimonyDashboardState),
      warnings: [],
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
        verdict_ledger: { links: [], answer_checks: [], collisions: [] },
      } as unknown as DebateCheckpoint['panel_judgments'][number],
    ],
  };
  const afterP6 = await stagePanelP6Audit(
    cpP6Refused,
    makeMockTransports(req => {
      p6Calls.push(req);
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
    }),
  );
  const expectedP6 = applyReadersLayersRule(PHASE2_P6_AUDIT_PROMPT, 'P6');
  const glmP6 = p6Calls.find(c => c.stage === 'PANEL_P6_AUDIT_GLM')!;
  const lunaP6 = p6Calls.find(c => c.stage === 'PANEL_P6_AUDIT_LUNA')!;
  assert.equal(glmP6.messages.length, 2);
  assert.equal(glmP6.messages[0].content, `${effectivePosture}\n\n${READER_TRAINING_BAN_LINE}\n${READER_COMPREHENSION_LINE}\n${expectedP6}`);
  assert.equal(lunaP6.messages.length, 4);
  assert.equal(
    lunaP6.messages[0].content,
    `${READER_TRAINING_BAN_LINE}\n${READER_COMPREHENSION_LINE}\n${expectedP6}`,
  );
  assert.ok(
    (afterP6.bad_testimony_dashboard?.warnings || []).some(w =>
      w.includes('Admin reader (glm-5.3-flashx-legal) posture signing did not complete'),
    ),
  );

  // Transport error fallback check
  const errRes = await acceptReaderPostureForSeat(
    makeIntakeCp({ enabled: true, readingsEnabled: true }),
    'btd_admin',
    'glm-5.3-flashx-legal',
    'zai',
    32_000,
    120_000,
    makeMockTransports(() => {
      throw new Error('simulated ZAI 503');
    }),
  );
  assert.equal(errRes.exchange.status, 'ERROR');
  assert.equal(errRes.exchange.placed, false);
  const fbMsgs = injectReaderPostureMessages(
    [
      { role: 'system', content: PHASE2_READER_P1_PROMPT },
      { role: 'user', content: 'task' },
    ],
    errRes.exchange,
  );
  assert.equal(fbMsgs.length, 2);
  assert.equal(fbMsgs[0].content, `${effectivePosture}\n\n${PHASE2_READER_P1_PROMPT}`);

  // Default admin config check
  const defaultCfg = resolveBadTestimonyDashboardConfig(undefined, {});
  assert.equal(defaultCfg.adminModel, 'glm-5.3-flashx-legal');
  assert.equal(defaultCfg.adminFam, 'zai');
});
