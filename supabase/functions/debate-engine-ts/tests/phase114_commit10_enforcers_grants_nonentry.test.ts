import assert from 'node:assert/strict';
import test from 'node:test';

import {
  applyReadersLayersRule,
  coerceLinksToObject,
  ENFORCERS_LAYERS_ENDING_CONSEQUENCE,
  hasValidDecisionLayers,
  listGrantsWithoutLayers,
  mergeGrantsLayersSendBackReply,
  parseGrantLayersLine,
  READERS_LAYERS_ENDING_RECORD_ONLY,
  splitGrantsByValidLayers,
} from '../core/readers_layers_rule.ts';
import {
  PHASE2_BACKUP_P2_PROMPT,
  PHASE2_P6_AUDIT_PROMPT,
  PHASE2_READER_P1_PROMPT,
  PHASE2_RESPONSE_P5_PROMPT,
  PHASE2_SENDBACK_P3_PROMPT,
  renderBadTestimonyDashboardTranscriptSection,
  type BadTestimonyDashboardState,
} from '../core/bad_testimony_dashboard.ts';
import {
  applyReconsiderationAndOversight,
  type VerdictLedger,
} from '../core/verdict_ledger.ts';
import { createInitialCheckpoint } from '../orchestrator/runner.ts';
import {
  stageEnforcers,
  stageSendbackRereadGate,
} from '../orchestrator/stages_panel.ts';
import {
  formatDebateMarkdown,
} from '../orchestrator/stages_persist.ts';
import {
  stageMidDebateGrants,
} from '../orchestrator/stages_rounds.ts';
import {
  buildCentralEnforcerMessages,
  buildFinalOversightMessages,
} from '../prompts/panel_prompts.ts';
import { isOneShotStage } from '../schemas/provider_adapter.ts';
import type {
  DebateCheckpoint,
  JudgeSeatOutcome,
  LlmCallRequest,
  LlmCallResponse,
  ModelSeatConfig,
  OrchestratorTransports,
} from '../orchestrator/types.ts';

function withSwitches<T>(
  envPatch: Record<string, string | undefined>,
  fn: () => T,
): T {
  const prev: Record<string, string | undefined> = {};
  for (const [k, v] of Object.entries(envPatch)) {
    prev[k] = process.env[k];
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
  try {
    return fn();
  } finally {
    for (const [k, v] of Object.entries(prev)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  }
}

async function withSwitchesAsync<T>(
  envPatch: Record<string, string | undefined>,
  fn: () => Promise<T>,
): Promise<T> {
  const prev: Record<string, string | undefined> = {};
  for (const [k, v] of Object.entries(envPatch)) {
    prev[k] = process.env[k];
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
  try {
    return await fn();
  } finally {
    for (const [k, v] of Object.entries(prev)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  }
}

const VALID_LAYERS = {
  l1: 'Romans 1:3 "Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;"',
  l2: 'G4690 sperma: seed, offspring.',
  l3: 'Acts 2:30 "that of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne;"',
  links: {
    l1: 'Romans 1:3 states Christ was made of David seed according to the flesh.',
    l2: 'G4690 sperma confirms seed means literal offspring.',
    l3: 'Acts 2:30 confirms fruit of David loins according to the flesh.',
  },
  l4: 'Seed of David according to the flesh stands on both rows.',
};

const UNDER_FOOTED_LAYERS = {
  l1: 'Romans 1:3 "Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;"',
  l2: 'NOT LAID',
  l3: 'NOT LAID',
  links: 'l1 only.',
  l4: 'Under-footed.',
};

const SYNTH_ROUNDS: Record<string, string> = {
  CR1: [
    '## LINK 1: Davidic seed through Joseph',
    '[L1] Romans 1:3 "Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;"',
    '[L4] Defender link 1 line in CR1.',
    '',
    '## KEYSTONE',
    '[L4] Joseph was the biological father of Christ.',
  ].join('\n'),
  DR1: [
    '## LINK 1 (C1): Mary conceived without a man',
    '[L1] Matthew 1:18 "she was found with child of the Holy Ghost."',
    '[L4] Challenger link 1 line in DR1.',
    '',
    '## KEYSTONE',
    'No, Christ had no biological father.',
  ].join('\n'),
  CR2: 'I grant that Romans 1:3 names David.',
  DR2: 'I grant that no verse states Mary tribe.',
};

function makeCatalog(): ModelSeatConfig[] {
  return [
    { seat: 'claude', fam: 'anthropic', api_model: 'anthropic/claude-sonnet-5.6', active: true, family: 'anthropic', can_debate: true, can_judge: false },
    { seat: 'opus', fam: 'anthropic', api_model: 'anthropic/claude-opus-5.6', active: true, family: 'anthropic', can_debate: true, can_judge: false },
    { seat: 'spark', fam: 'meta', api_model: 'meta/muse-spark-1.3', active: true, family: 'meta', can_judge: true, max_tokens: 64000 },
    { seat: 'sol', fam: 'openai', api_model: 'openai/gpt-6.1-sol', active: true, family: 'openai', can_judge: true, max_tokens: 64000 },
    { seat: 'deepseek', fam: 'deepseek', api_model: 'deepseek/deepseek-v4.1-flash', active: true, family: 'deepseek', can_judge: true, max_tokens: 64000 },
  ];
}

function makeMockTransports(
  onCall: (req: LlmCallRequest) => Promise<LlmCallResponse> | LlmCallResponse,
): OrchestratorTransports {
  return {
    llm: {
      async call(req: LlmCallRequest): Promise<LlmCallResponse> {
        return await onCall(req);
      },
    },
    db: {
      readJudgeOrder: async () => ['spark', 'sol', 'deepseek'],
      readActiveModels: async () => makeCatalog(),
      checkTopicGate: async () => ({ ok: true }),
      readGuardedArsenal: async () => ({ guards: [], conclusions: [], tensions: [] }),
      readVersesForTopic: async () => [],
      readVersesByRefs: async () => [
        {
          book: 'Romans',
          chapter: 1,
          verse: 3,
          text: 'Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;',
        },
        {
          book: 'Acts',
          chapter: 2,
          verse: 30,
          text: 'Therefore being a prophet, and knowing that God had sworn with an oath to him, that of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne;',
        },
      ],
      readOriginalWords: async () => [],
      readLexiconWords: async () => [],
      readRegradeSource: async () => null,
      recordDebateRow: async () => ({ debate_id: 902, ok: true, recorded: true, id: 902 }),
      recordDebateRowTokens: async () => ({ run_cost_usd: 0.1 }),
      recordDebateJudgment: async () => ({ recorded: true, truncated: false, operation: 'inserted' }),
      recordPanelSubstitution: async () => ({ ok: true }),
      recordPanelAlternates: async () => ({ ok: true }),
      recordEnforcerLog: async () => ({ ok: true }),
      deriveDebateOutcome: async () => ({ panel_verdict: 'HELD', outcome: 'DEFENDER WINS', written: true }),
      recordReplayJudgments: async () => {},
    },
    drive: {
      createTextFile: async () => ({ fileId: 'drv-c10b', name: 'Debate.md' }),
    },
  };
}

function makeBaseCp(): DebateCheckpoint {
  const catalog = makeCatalog();
  const base = createInitialCheckpoint({
    topic: 'Did Christ have a biological father?',
    defender: { engine: 'claude', profile: 'plain' },
    challenger: { engine: 'opus', profile: 'plain' },
    run_token: 'ODV1-C10B-TEST',
    bad_testimony_dashboard: {
      enabled: true,
      readingsEnabled: true,
      concedeByCountEnabled: true,
      acknowledgmentEnabled: false,
      violationStatementsEnabled: false,
      statementEnabled: false,
      statementHeldAgainstGradesEnabled: false,
      adminModel: 'z-ai/glm-5.3-flashx-legal',
      adminFam: 'zai',
      backupModel: 'moonshotai/luna-v2',
      backupFam: 'openrouter',
    },
  });
  return {
    ...base,
    model_catalog: catalog,
    seats: {
      defender: catalog[0],
      challenger: catalog[1],
      synthesis: catalog[0],
      enforcer: catalog[3],
      enforcer2: catalog[4],
      judges: [catalog[2], catalog[3], catalog[4]],
      alternates: [],
    },
    rounds: { ...SYNTH_ROUNDS },
  };
}

test('C10b-1: Default OFF is 0-byte diff for Rows 3, 10, 11; Switch ON puts exact non-entry ending on CENTRAL_ENFORCER, OVERSIGHT, and GRANTS', () => {
  assert.equal(
    ENFORCERS_LAYERS_ENDING_CONSEQUENCE,
    'A decision without layers is sent back once. After that, a decision without layers is not entered.',
  );
  assert.equal(isOneShotStage('MID_DEBATE_GRANTS_R2_LAYERS_SENDBACK'), true);
  assert.equal(isOneShotStage('MID_DEBATE_GRANTS_R3_LAYERS_SENDBACK'), true);

  const grantsSample =
    'Reply with ONE line per extracted entry and nothing else, in this exact format:\nIf neither side made any explicit grant';

  withSwitches(
    { READERS_ENFORCERS_LAYERS_RULE_ENABLED: 'true', LEFT_OUT_LAYERS_CONSEQUENCE_ENABLED: undefined },
    () => {
      const ceOff = buildCentralEnforcerMessages(SYNTH_ROUNDS, { links: [], answer_checks: [], collisions: [] } as never, null)[0].content;
      const ovOff = buildFinalOversightMessages(SYNTH_ROUNDS, [], [], null)[0].content;
      const grOff = applyReadersLayersRule(grantsSample, 'GRANTS', true);
      for (const txt of [ceOff, ovOff, grOff]) {
        assert.ok(txt.includes(READERS_LAYERS_ENDING_RECORD_ONLY));
        assert.equal(txt.includes(ENFORCERS_LAYERS_ENDING_CONSEQUENCE), false);
      }
    },
  );

  withSwitches(
    { READERS_ENFORCERS_LAYERS_RULE_ENABLED: 'true', LEFT_OUT_LAYERS_CONSEQUENCE_ENABLED: 'true' },
    () => {
      const ceOn = buildCentralEnforcerMessages(SYNTH_ROUNDS, { links: [], answer_checks: [], collisions: [] } as never, null)[0].content;
      const ovOn = buildFinalOversightMessages(SYNTH_ROUNDS, [], [], null)[0].content;
      const grOn = applyReadersLayersRule(grantsSample, 'GRANTS', true);
      for (const txt of [ceOn, ovOn, grOn]) {
        assert.ok(txt.includes(ENFORCERS_LAYERS_ENDING_CONSEQUENCE));
        assert.equal(txt.includes(READERS_LAYERS_ENDING_RECORD_ONLY), false);
      }
    },
  );
});

test('C10b-2 (Row 10 Central Enforcer): Symmetric non-entry for Defender & Challenger items + concede_answers; send-back repair works; failed send-back holds as NOT COMPLETE', async () => {
  await withSwitchesAsync(
    { READERS_ENFORCERS_LAYERS_RULE_ENABLED: 'true', LEFT_OUT_LAYERS_CONSEQUENCE_ENABLED: 'true' },
    async () => {
      const cp = makeBaseCp();
      cp.canonical_checklist = {
        links: [
          { id: 'D1', side: 'DEFENDER', num: 1, claim: 'Defender link 1 line in CR1.', is_keystone: true },
          { id: 'D2', side: 'DEFENDER', num: 2, claim: 'Defender link 2 line in CR1.', is_keystone: false },
          { id: 'C1', side: 'CHALLENGER', num: 1, claim: 'Challenger link 1 line in DR1.', is_keystone: true },
        ],
        answer_checks: [],
        collisions: [],
      } as never;
      cp.bad_testimony_dashboard = {
        enabled: true,
        zero_verdict_authority: true,
        prompts_status: 'PART_A_APPROVED_PART_B_PENDING',
        status: 'COMPLETED',
        config: {
          enabled: true,
          readingsEnabled: true,
          concedeByCountEnabled: true,
          acknowledgmentEnabled: false,
          violationStatementsEnabled: false,
        } as BadTestimonyDashboardState['config'],
        keystone_grants_entries: [],
        admin_step1: null,
        backup_step1: null,
        admin_step1_validation: null,
        backup_step1_validation: null,
        missed_class1_candidates: [],
        step2_skipped_reason: null,
        backup_audit_step2: null,
        backup_audit_flags: [],
        admin_sendback_step2: null,
        admin_sendback_decisions: [],
        admin_sendback_missed_class1_decisions: [],
        admin_step2_validation: null,
        final_entries: [],
        warnings: [],
        sign_offs: [],
        phase2_entered_conceded: [
          { id: 'D1', side: 'DEFENDER', num: 1 },
          { id: 'C1', side: 'CHALLENGER', num: 1 },
        ] as never,
        phase2_ledger: [],
        completed_at: null,
      };
      cp.panel_judgments = [
        {
          seat: 'spark',
          fam: 'meta',
          api_model: 'meta/muse-spark-1.3',
          role: 'panel',
          raw_text: '{}',
          verdict_tag: 'HELD',
          defense_standing: 'SELF-SUPPORTED',
          challenge_standing: 'UNPROVEN',
          conceded_links: 0,
          challenger_conceded_links: 0,
          drv_items: [],
          drv_uncured: 0,
          cure_skipped_trial_only: true,
          cure_llm_called: false,
          fum_called: false,
          removed: false,
          verdict_ledger: {
            links: [
              { id: 'D1', side: 'DEFENDER', status: 'STANDS', reason: 'ok' },
              { id: 'D2', side: 'DEFENDER', status: 'STANDS', reason: 'ok' },
              { id: 'C1', side: 'CHALLENGER', status: 'STANDS', reason: 'ok' },
            ],
            answer_checks: [],
            collisions: [],
          },
        } as JudgeSeatOutcome,
      ];

      // (a) D1 valid, D2 repaired in send-back (with tampered grade ignored), C1 + concede_answers[1] returned NONE -> NOT ENTERED!
      const seenStages: string[] = [];
      const afterCe = await stageEnforcers(
        cp,
        makeMockTransports(req => {
          seenStages.push(req.stage);
          if (req.stage === 'WAVE_BJ_CENTRAL_ENFORCER_LAYERS_SENDBACK') {
            return {
              text: JSON.stringify({
                'items[1]': { grade: 'CONCEDED', layers: VALID_LAYERS },
                'items[2]': 'NONE',
                'concede_answers[1]': 'NONE',
              }),
              finish_reason: 'stop',
            };
          }
          return {
            text: JSON.stringify({
              items: [
                { id: 'D1', kind: 'link', grade: 'STANDS', layers: VALID_LAYERS, reason: 'D1 ok' },
                { id: 'D2', kind: 'link', grade: 'STANDS', reason: 'D2 missing layers' },
                { id: 'C1', kind: 'link', grade: 'CONCEDED', layers: UNDER_FOOTED_LAYERS, reason: 'C1 under-footed' },
              ],
              concede_answers: [
                { id: 'D1', answer: 'AGREE', lines: ['[CR2] "I grant that Romans 1:3 names David."'], layers: VALID_LAYERS },
                { id: 'C1', answer: 'AGREE', lines: ['[DR2] "I grant that no verse states Mary tribe."'] },
              ],
            }),
            finish_reason: 'stop',
          };
        }),
      );
      assert.ok(seenStages.includes('WAVE_BJ_CENTRAL_ENFORCER_LAYERS_SENDBACK'));
      const refIds = (afterCe.central_enforcer_ref?.items || []).map(x => x.id);
      assert.deepEqual(refIds, ['D1', 'D2'], 'Unlayered Challenger C1 must NOT enter refTable.items (never sent to E-RECON/judges)');
      assert.equal(
        afterCe.central_enforcer_ref?.items.find(x => x.id === 'D2')?.grade,
        'STANDS',
        'Repaired D2 keeps its original grade',
      );
      const storedConcedeIds = (afterCe.bad_testimony_dashboard?.phase2_central_concede_answers || []).map(x => x.id);
      assert.deepEqual(storedConcedeIds, ['D1'], 'Unlayered concede_answer C1 must NOT stay entered');
      const ceWarns = afterCe.bad_testimony_dashboard?.warnings || [];
      assert.ok(ceWarns.some(w => w.includes('NOT ENTERED: NO LAYERS') && w.includes('C1')));
      const ceDropped = afterCe.bad_testimony_dashboard?.dropped_layer_decisions || [];
      assert.equal(ceDropped.length, 2, 'Both unlayered C1 item and C1 concede_answer recorded in dropped_layer_decisions');
      assert.ok(ceDropped.every(d => d.mark === 'NOT ENTERED: NO LAYERS' && d.phase === 'CENTRAL_ENFORCER'));

      // (b) Symmetry: Defender D1 missing layers after send-back -> excluded while Challenger C1 valid enters!
      const afterDefDrop = await stageEnforcers(
        cp,
        makeMockTransports(req => {
          if (req.stage === 'WAVE_BJ_CENTRAL_ENFORCER_LAYERS_SENDBACK') {
            return { text: JSON.stringify({ 'items[0]': 'NONE' }), finish_reason: 'stop' };
          }
          return {
            text: JSON.stringify({
              items: [
                { id: 'D1', kind: 'link', grade: 'CONCEDED', reason: 'D1 missing layers' },
                { id: 'C1', kind: 'link', grade: 'STANDS', layers: VALID_LAYERS, reason: 'C1 ok' },
              ],
              concede_answers: [
                { id: 'D1', answer: 'AGREE', lines: ['[CR2] "x"'], layers: VALID_LAYERS },
                { id: 'C1', answer: 'AGREE', lines: ['[DR2] "y"'], layers: VALID_LAYERS },
              ],
            }),
            finish_reason: 'stop',
          };
        }),
      );
      assert.deepEqual(
        (afterDefDrop.central_enforcer_ref?.items || []).map(x => x.id),
        ['C1'],
        'Symmetric: unlayered Defender D1 must NOT enter refTable.items',
      );

      // (c) Failed send-back -> item stays held (NOT dropped), HELD: SEND-BACK CALL FAILED + NOT COMPLETE recorded
      const afterFail = await stageEnforcers(
        cp,
        makeMockTransports(req => {
          if (req.stage === 'WAVE_BJ_CENTRAL_ENFORCER_LAYERS_SENDBACK') {
            throw new Error('504 Central Enforcer send-back timeout');
          }
          return {
            text: JSON.stringify({
              items: [{ id: 'D1', kind: 'link', grade: 'CONCEDED', reason: 'D1 missing layers' }],
              concede_answers: [
                { id: 'D1', answer: 'AGREE', lines: ['[CR2] "x"'], layers: VALID_LAYERS },
                { id: 'C1', answer: 'AGREE', lines: ['[DR2] "y"'], layers: VALID_LAYERS },
              ],
            }),
            finish_reason: 'stop',
          };
        }),
      );
      // WALL-17702 A.1(b): failed send-back removes held items & held concede answers from acting
      assert.deepEqual(
        (afterFail.central_enforcer_ref?.items || []).map(x => x.id),
        [],
        'Failed send-back MUST remove unlayered item from acting (never sent to E-RECON/judges)',
      );
      assert.ok(
        (afterFail.bad_testimony_dashboard?.warnings || []).some(
          w => w.includes('HELD: SEND-BACK CALL FAILED') && w.includes('NOT COMPLETE'),
        ),
      );
      assert.equal(afterFail.bad_testimony_dashboard?.held_layer_decisions?.length, 1);

      // (c2) Failed send-back on Central Enforcer concede_answers removes held concede answer from acting
      const afterFailConcede = await stageEnforcers(
        cp,
        makeMockTransports(req => {
          if (req.stage === 'WAVE_BJ_CENTRAL_ENFORCER_LAYERS_SENDBACK') {
            throw new Error('504 central concede layers send-back timeout');
          }
          return {
            text: JSON.stringify({
              items: [{ id: 'D1', kind: 'link', grade: 'STANDS', layers: VALID_LAYERS, reason: 'D1 ok' }],
              concede_answers: [
                { id: 'D1', answer: 'AGREE', lines: ['[CR2] "x"'] },
                { id: 'C1', answer: 'AGREE', lines: ['[DR2] "y"'], layers: VALID_LAYERS },
              ],
            }),
            finish_reason: 'stop',
          };
        }),
      );
      assert.deepEqual(
        (afterFailConcede.bad_testimony_dashboard?.phase2_central_concede_answers || []).map(x => x.id),
        ['C1'],
        'Failed send-back must remove unlayered concede_answer from phase2_central_concede_answers',
      );
      assert.ok(
        (afterFailConcede.bad_testimony_dashboard?.held_layer_decisions || []).some(
          r => r.phase === 'CENTRAL_ENFORCER' && r.mark === 'HELD: SEND-BACK CALL FAILED' && r.quote.includes('D1'),
        ),
      );

      // (d) Send-back-repaired concede_answer keyed by `link_id` refreshes `phase2_central_concede_answers` (`#5924` Defect 2)
      const afterLinkIdRepair = await stageEnforcers(
        cp,
        makeMockTransports(req => {
          if (req.stage === 'WAVE_BJ_CENTRAL_ENFORCER_LAYERS_SENDBACK') {
            return { text: JSON.stringify({ 'concede_answers[0]': VALID_LAYERS }), finish_reason: 'stop' };
          }
          return {
            text: JSON.stringify({
              items: [{ id: 'D1', kind: 'link', grade: 'STANDS', layers: VALID_LAYERS, reason: 'D1 ok' }],
              concede_answers: [
                { link_id: 'D1', answer: 'AGREE', lines: ['[CR2] "I grant that Romans 1:3 names David."'] },
                { id: 'C1', answer: 'AGREE', lines: ['[DR2] "I grant that no verse states Mary tribe."'], layers: VALID_LAYERS },
              ],
            }),
            finish_reason: 'stop',
          };
        }),
      );
      const repairedD1Concede = afterLinkIdRepair.bad_testimony_dashboard?.phase2_central_concede_answers?.find(
        x => x.id === 'D1',
      );
      assert.equal(
        repairedD1Concede?.layers?.l4,
        VALID_LAYERS.l4,
        'Send-back-repaired concede_answer keyed by link_id must refresh stored phase2_central_concede_answers layers',
      );
    },
  );
});

test('C10b-3 (Row 11 Final Oversight + L3991): Unlayered VETO/ENFORCE_CONCEDED/APPROVE/violation_reviews are NOT ENTERED (NOT REVIEWED) symmetrically; L3991 tightened when ON', async () => {
  // Direct L3991 test: OFF allows non-keystone NARROWED_SPARED ENFORCE_CONCEDED with >=1 quote and no layers; ON refuses it!
  const baseLedger: VerdictLedger = {
    links: [
      { id: 'D1', side: 'DEFENDER', status: 'STANDS', reason: 'ks', is_keystone: true },
      { id: 'D2', side: 'DEFENDER', status: 'NARROWED_SPARED', reason: 'narrowed' },
      { id: 'C1', side: 'CHALLENGER', status: 'NARROWED_SPARED', reason: 'narrowed' },
      { id: 'CK', side: 'CHALLENGER', status: 'STANDS', reason: 'chal ks', is_keystone: true },
    ],
    answer_checks: [],
    collisions: [],
  };
  const emptyRef = { items: [] };
  withSwitches({ LEFT_OUT_LAYERS_CONSEQUENCE_ENABLED: undefined }, () => {
    const offRes = applyReconsiderationAndOversight(
      baseLedger,
      'spark',
      emptyRef,
      [],
      [{ seat: 'spark', item_id: 'D2', verdict: 'ENFORCE_CONCEDED', reason: 'Quote "conceded it" proves concede.' }],
    );
    assert.equal(offRes.ledger.links.find(l => l.id === 'D2')?.status, 'CONCEDED', 'OFF keeps legacy A3 behavior');
  });
  withSwitches({ LEFT_OUT_LAYERS_CONSEQUENCE_ENABLED: 'true' }, () => {
    const onDef = applyReconsiderationAndOversight(
      baseLedger,
      'spark',
      emptyRef,
      [],
      [{ seat: 'spark', item_id: 'D2', verdict: 'ENFORCE_CONCEDED', reason: 'Quote "conceded it" proves concede.' }],
    );
    assert.equal(onDef.ledger.links.find(l => l.id === 'D2')?.status, 'NARROWED_SPARED', 'ON L3991 refuses unlayered non-keystone ENFORCE_CONCEDED on Defender');
    assert.ok(onDef.refused_reasons?.includes('D2:ENFORCE_CONCEDED_LAYERS_MISSING'));

    const onChal = applyReconsiderationAndOversight(
      baseLedger,
      'spark',
      emptyRef,
      [],
      [{ seat: 'spark', item_id: 'C1', verdict: 'ENFORCE_CONCEDED', reason: 'Quote "conceded it" proves concede.' }],
    );
    assert.equal(onChal.ledger.links.find(l => l.id === 'C1')?.status, 'NARROWED_SPARED', 'ON L3991 refuses unlayered non-keystone ENFORCE_CONCEDED on Challenger');
    assert.ok(onChal.refused_reasons?.includes('C1:ENFORCE_CONCEDED_LAYERS_MISSING'));
  });

  // Full stageSendbackRereadGate test with classic B2.5 (`violationStatementsEnabled: false`):
  // - D1 (CONCEDED): unlayered VETO -> NOT REVIEWED -> stays CONCEDED!
  // - C1 (CONCEDED): unlayered VETO -> NOT REVIEWED -> stays CONCEDED!
  // - D2 (NARROWED_SPARED): unlayered ENFORCE_CONCEDED -> NOT REVIEWED -> stays NARROWED_SPARED!
  // - P1 (blindMajorityDisagreed ACCEPT DEFENDER_LINK_BROKEN): unlayered APPROVE -> NOT REVIEWED -> B25_UNAPPROVED -> stays STANDS!
  await withSwitchesAsync(
    { READERS_ENFORCERS_LAYERS_RULE_ENABLED: 'true', LEFT_OUT_LAYERS_CONSEQUENCE_ENABLED: 'true' },
    async () => {
      const ovCp = makeBaseCp();
      ovCp.wave_bj_phase = 'RECON_DONE';
      ovCp.wave_bj_blind_majority_disagreed = ['P1'];
      ovCp.canonical_checklist = {
        links: [
          { id: 'D1', side: 'DEFENDER', num: 1, claim: 'Defender link 1 line in CR1.', is_keystone: true },
          { id: 'D2', side: 'DEFENDER', num: 2, claim: 'Defender link 2 line in CR1.', is_keystone: false },
          { id: 'C1', side: 'CHALLENGER', num: 1, claim: 'Challenger link 1 line in DR1.', is_keystone: true },
        ],
        answer_checks: [],
        collisions: [
          { id: 'P1', verse: 'Romans 1:3', def_link: 'D1', chal_link: 'C1', def_claim: 'x', chal_claim: 'y' },
        ],
      } as never;
      ovCp.central_enforcer_ref = {
        items: [
          { id: 'P1', kind: 'collision', grade: 'DEFENDER_LINK_BROKEN', layers: VALID_LAYERS, reason: 'Broken' },
        ],
      };
      ovCp.wave_bj_recon_replies = {
        spark: [
          {
            item_id: 'P1',
            action: 'ACCEPT',
            new_grade: 'DEFENDER_LINK_BROKEN',
            pressed_verse: 'Romans 1:3',
            quoted_answer: 'I grant that Romans 1:3 names David.',
            why_not_fit: 'Does not fit Romans 1:3.',
            layers: VALID_LAYERS,
            reason: 'Accepting Enforcer',
          },
        ],
      };
      ovCp.bad_testimony_dashboard = {
        enabled: true,
        zero_verdict_authority: true,
        prompts_status: 'PART_A_APPROVED_PART_B_PENDING',
        status: 'COMPLETED',
        config: {
          enabled: true,
          readingsEnabled: true,
          acknowledgmentEnabled: false,
          concedeByCountEnabled: false,
          violationStatementsEnabled: false,
        } as BadTestimonyDashboardState['config'],
        keystone_grants_entries: [],
        admin_step1: null,
        backup_step1: null,
        admin_step1_validation: null,
        backup_step1_validation: null,
        missed_class1_candidates: [],
        step2_skipped_reason: null,
        backup_audit_step2: null,
        backup_audit_flags: [],
        admin_sendback_step2: null,
        admin_sendback_decisions: [],
        admin_sendback_missed_class1_decisions: [],
        admin_step2_validation: null,
        final_entries: [],
        warnings: [],
        sign_offs: [],
        completed_at: null,
      };
      ovCp.panel_judgments = [
        {
          seat: 'spark',
          fam: 'meta',
          api_model: 'meta/muse-spark-1.3',
          role: 'panel',
          raw_text: '{}',
          verdict_tag: 'BROKEN',
          defense_standing: 'COLLAPSED',
          challenge_standing: 'COLLAPSED',
          conceded_links: 1,
          challenger_conceded_links: 1,
          drv_items: [],
          drv_uncured: 0,
          cure_skipped_trial_only: true,
          cure_llm_called: false,
          fum_called: false,
          removed: false,
          verdict_ledger: {
            links: [
              { id: 'D1', side: 'DEFENDER', status: 'CONCEDED', reason: 'Conceded' },
              { id: 'D2', side: 'DEFENDER', status: 'NARROWED_SPARED', reason: 'Narrowed' },
              { id: 'C1', side: 'CHALLENGER', status: 'CONCEDED', reason: 'Conceded' },
            ],
            answer_checks: [],
            collisions: [
              { id: 'P1', def_link: 'D1', chal_link: 'C1', verse: 'Romans 1:3', grade: 'STANDS', reason: 'Blind stands' },
            ],
          },
        } as JudgeSeatOutcome,
      ];

      const afterOv = await stageSendbackRereadGate(
        ovCp,
        makeMockTransports(req => {
          if (req.stage === 'WAVE_BJ_OVERSIGHT_FINAL_LAYERS_SENDBACK') {
            return {
              text: JSON.stringify({
                'decisions[0]': 'NONE',
                'decisions[1]': 'NONE',
                'decisions[2]': 'NONE',
                'decisions[3]': 'NONE',
              }),
              finish_reason: 'stop',
            };
          }
          return {
            text: JSON.stringify({
              decisions: [
                { seat: 'spark', item_id: 'D1', verdict: 'VETO', reason: 'Unlayered Defender veto' },
                { seat: 'spark', item_id: 'C1', verdict: 'VETO', reason: 'Unlayered Challenger veto' },
                { seat: 'spark', item_id: 'D2', verdict: 'ENFORCE_CONCEDED', reason: 'Quote "x" unlayered' },
                { seat: 'spark', item_id: 'P1', verdict: 'APPROVE', reason: 'Unlayered approve' },
              ],
            }),
            finish_reason: 'stop',
          };
        }),
      );

      const finalLedger = afterOv.panel_judgments[0].verdict_ledger!;
      assert.equal(finalLedger.links.find(l => l.id === 'D1')?.status, 'CONCEDED', 'Unlayered VETO on Defender vetoes nothing');
      assert.equal(finalLedger.links.find(l => l.id === 'C1')?.status, 'CONCEDED', 'Unlayered VETO on Challenger vetoes nothing');
      assert.equal(finalLedger.links.find(l => l.id === 'D2')?.status, 'NARROWED_SPARED', 'Unlayered ENFORCE_CONCEDED concedes nothing');
      assert.equal(finalLedger.collisions.find(c => c.id === 'P1')?.grade, 'STANDS', 'Unlayered APPROVE approves nothing -> B25_UNAPPROVED keeps prior blind grade STANDS');

      const ovLog = afterOv.enforcer_log.find(e => e.rule === 'E-OVERSIGHT-FINAL');
      assert.ok(String(ovLog?.cure_reason || '').includes('NOT REVIEWED (NOT ENTERED: NO LAYERS)'));
      assert.ok(String(ovLog?.cure_reason || '').includes('VETOS=[]'), 'Dropped VETOs must not be reported as active VETOS');
      assert.ok((afterOv.bad_testimony_dashboard?.warnings || []).some(w => w.includes('NOT REVIEWED (NOT ENTERED: NO LAYERS)')));
      assert.equal(afterOv.bad_testimony_dashboard?.dropped_layer_decisions?.length, 4);

      // Operator page renders the dropped Final Oversight decisions cleanly
      const opPage = renderBadTestimonyDashboardTranscriptSection(
        afterOv.bad_testimony_dashboard,
        afterOv.panel_judgments,
        afterOv.rounds,
      );
      assert.ok(opPage.includes('NOT ENTERED: NO LAYERS') && opPage.includes('NOT REVIEWED'));

      // (b) Phase II `violationStatementsEnabled: true`: unlayered violation_reviews[0] stays NOT REVIEWED while valid violation_reviews[1] applies!
      const ovV4Cp = makeBaseCp();
      ovV4Cp.request = {
        ...ovV4Cp.request,
        bad_testimony_dashboard: {
          ...ovV4Cp.request.bad_testimony_dashboard,
          violationStatementsEnabled: true,
        },
      };
      ovV4Cp.wave_bj_phase = 'RECON_DONE';
      ovV4Cp.wave_bj_recon_replies = {};
      ovV4Cp.wave_bj_blind_majority_disagreed = [];
      ovV4Cp.canonical_checklist = {
        links: [{ id: 'D1', side: 'DEFENDER', num: 1, claim: 'Defender link 1 line in CR1.', is_keystone: true }],
        answer_checks: [],
        collisions: [],
      } as never;
      ovV4Cp.bad_testimony_dashboard = {
        ...ovCp.bad_testimony_dashboard!,
        config: {
          ...ovCp.bad_testimony_dashboard!.config,
          violationStatementsEnabled: true,
        },
        warnings: [],
        dropped_layer_decisions: [],
        phase2_judge_violations: {
          spark: [
            { num: 1, source: 'P6_DUAL_READER', commitment: 1, own_words: 'w1', what_it_did: 'd1', why_breaks_rule: 'r1' } as never,
            { num: 2, source: 'P6_DUAL_READER', commitment: 2, own_words: 'w2', what_it_did: 'd2', why_breaks_rule: 'r2' } as never,
          ],
        },
      };
      ovV4Cp.panel_judgments = [
        {
          ...ovCp.panel_judgments[0],
          verdict_ledger: {
            links: [{ id: 'D1', side: 'DEFENDER', status: 'CONCEDED', reason: 'Conceded' }],
            answer_checks: [],
            collisions: [],
          },
        } as JudgeSeatOutcome,
      ];

      const afterV4 = await stageSendbackRereadGate(
        ovV4Cp,
        makeMockTransports(req => {
          if (req.stage === 'WAVE_BJ_OVERSIGHT_FINAL_LAYERS_SENDBACK') {
            return { text: JSON.stringify({ 'decisions[0]': 'NONE', 'violation_reviews[0]': 'NONE' }), finish_reason: 'stop' };
          }
          return {
            text: JSON.stringify({
              decisions: [{ seat: 'spark', item_id: 'D1', verdict: 'VETO', reason: 'Unlayered VETO' }],
              violation_reviews: [
                { seat: 'spark', num: 1, verdict: 'UPHELD', reason: 'No layers' },
                { seat: 'spark', num: 2, verdict: 'UPHELD', layers: VALID_LAYERS, reason: 'Valid layers' },
              ],
            }),
            finish_reason: 'stop',
          };
        }),
      );
      assert.equal(
        afterV4.bad_testimony_dashboard?.phase2_oversight_pending_findings?.spark?.length || 0,
        0,
        'Unlayered VETO must NOT enter pending_oversight_findings under V5',
      );
      const sparkViols = afterV4.bad_testimony_dashboard?.phase2_judge_violations?.spark || [];
      assert.equal(sparkViols.find(v => v.num === 1)?.oversight_verdict, undefined, 'Unlayered violation_review[0] stays NOT REVIEWED');
      assert.equal(sparkViols.find(v => v.num === 2)?.oversight_verdict, 'UPHELD', 'Layered violation_review[1] applies');

      // (e) WALL-17702 A.1(c): Failed layers send-back on Final Oversight removes held decisions,
      // violation_reviews, and concede_answers from acting and marks them HELD: SEND-BACK CALL FAILED (NOT COMPLETE, NOT REVIEWED).
      const afterOvFail = await stageSendbackRereadGate(
        ovV4Cp,
        makeMockTransports(req => {
          if (req.stage === 'WAVE_BJ_OVERSIGHT_FINAL_LAYERS_SENDBACK') {
            throw new Error('504 oversight layers send-back timeout');
          }
          return {
            text: JSON.stringify({
              decisions: [{ seat: 'spark', item_id: 'D1', verdict: 'VETO', reason: 'Unlayered VETO' }],
              violation_reviews: [
                { seat: 'spark', num: 1, verdict: 'UPHELD', reason: 'No layers' },
                { seat: 'spark', num: 2, verdict: 'UPHELD', layers: VALID_LAYERS, reason: 'Valid layers' },
              ],
            }),
            finish_reason: 'stop',
          };
        }),
      );
      assert.equal(
        afterOvFail.bad_testimony_dashboard?.phase2_oversight_pending_findings?.spark?.length || 0,
        0,
        'Failed send-back held VETO must NOT act or enter pending findings',
      );
      const sparkViolsFail = afterOvFail.bad_testimony_dashboard?.phase2_judge_violations?.spark || [];
      assert.equal(
        sparkViolsFail.find(v => v.num === 1)?.oversight_verdict,
        undefined,
        'Failed send-back held violation_review[0] must NOT act (stays NOT REVIEWED)',
      );
      assert.equal(
        sparkViolsFail.find(v => v.num === 2)?.oversight_verdict,
        'UPHELD',
        'Layered violation_review[1] still applies',
      );
      const heldOv = afterOvFail.bad_testimony_dashboard?.held_layer_decisions || [];
      assert.ok(
        heldOv.some(r => r.phase === 'FINAL_OVERSIGHT' && r.mark === 'HELD: SEND-BACK CALL FAILED' && String(r.reason).includes('NOT REVIEWED')),
      );

      // (f) #5978 Defect 1: Final Oversight concede_answers layers send-back + drop + failed-send-back
      // AND Phase 2 send-back non-bypass (unlayered concede_answers NEVER re-entered via Phase 2 send-back).
      const ovConCp = makeBaseCp();
      ovConCp.request = {
        ...ovConCp.request,
        bad_testimony_dashboard: {
          ...ovConCp.request.bad_testimony_dashboard,
          concedeByCountEnabled: true,
        },
      };
      ovConCp.wave_bj_phase = 'RECON_DONE';
      ovConCp.wave_bj_recon_replies = {};
      ovConCp.wave_bj_blind_majority_disagreed = [];
      ovConCp.canonical_checklist = {
        links: [{ id: 'D1', side: 'DEFENDER', num: 1, claim: 'Defender link 1 line in CR1.', is_keystone: true }],
        answer_checks: [],
        collisions: [],
      } as never;
      ovConCp.bad_testimony_dashboard = {
        ...ovCp.bad_testimony_dashboard!,
        config: {
          ...ovCp.bad_testimony_dashboard!.config,
          concedeByCountEnabled: true,
        },
        phase2_entered_conceded: [{ id: 'D1', side: 'DEFENDER', source: 'COUNT', line_nums: [1, 2, 3] }],
        warnings: [],
        dropped_layer_decisions: [],
        held_layer_decisions: [],
      };
      ovConCp.panel_judgments = [
        {
          ...ovCp.panel_judgments[0],
          verdict_ledger: {
            links: [{ id: 'D1', side: 'DEFENDER', status: 'CONCEDED', reason: 'Conceded' }],
            answer_checks: [],
            collisions: [],
          },
        } as JudgeSeatOutcome,
      ];
      const ovConStages: string[] = [];
      const afterOvConDrop = await stageSendbackRereadGate(
        ovConCp,
        makeMockTransports(req => {
          ovConStages.push(req.stage);
          if (req.stage === 'WAVE_BJ_OVERSIGHT_FINAL_LAYERS_SENDBACK') {
            return { text: JSON.stringify({ 'concede_answers[0]': 'NONE' }), finish_reason: 'stop' };
          }
          if (req.stage === 'WAVE_BJ_OVERSIGHT_FINAL_PHASE2_SENDBACK') {
            return {
              text: JSON.stringify({
                concede_answers: [{ id: 'D1', answer: 'AGREE', lines: ['[CR2] "Acts 2:30"'] }],
              }),
              finish_reason: 'stop',
            };
          }
          return {
            text: JSON.stringify({
              decisions: [{ seat: 'spark', item_id: 'D1', verdict: 'APPROVE', layers: VALID_LAYERS, reason: 'Ok' }],
              concede_answers: [{ id: 'D1', answer: 'AGREE', lines: ['[CR2] "Acts 2:30"'] }],
            }),
            finish_reason: 'stop',
          };
        }),
      );
      assert.ok(ovConStages.includes('WAVE_BJ_OVERSIGHT_FINAL_LAYERS_SENDBACK'), 'Unlayered Oversight concede_answers MUST trigger layers send-back');
      assert.equal(ovConStages.includes('WAVE_BJ_OVERSIGHT_FINAL_PHASE2_SENDBACK'), false, 'Dropped Oversight concede_answer must NOT be re-requested via Phase 2 send-back');
      assert.deepEqual(afterOvConDrop.bad_testimony_dashboard?.phase2_oversight_concede_answers || [], [], 'Dropped Oversight concede_answer must NOT enter phase2_oversight_concede_answers');
      assert.ok(
        (afterOvConDrop.bad_testimony_dashboard?.dropped_layer_decisions || []).some(
          r => r.phase === 'FINAL_OVERSIGHT' && r.id === 'concede_answers[0]' && r.mark === 'NOT ENTERED: NO LAYERS',
        ),
      );

      // (f2) Repaired Final Oversight concede_answer layers are written back onto parsedOvObj and kept!
      const afterOvConRepair = await stageSendbackRereadGate(
        ovConCp,
        makeMockTransports(req => {
          if (req.stage === 'WAVE_BJ_OVERSIGHT_FINAL_LAYERS_SENDBACK') {
            return { text: JSON.stringify({ 'concede_answers[0]': VALID_LAYERS }), finish_reason: 'stop' };
          }
          return {
            text: JSON.stringify({
              decisions: [{ seat: 'spark', item_id: 'D1', verdict: 'APPROVE', layers: VALID_LAYERS, reason: 'Ok' }],
              concede_answers: [{ id: 'D1', answer: 'AGREE', lines: ['[CR2] "Acts 2:30"'] }],
            }),
            finish_reason: 'stop',
          };
        }),
      );
      assert.equal(afterOvConRepair.bad_testimony_dashboard?.phase2_oversight_concede_answers?.length, 1);
      assert.deepEqual(
        afterOvConRepair.bad_testimony_dashboard?.phase2_oversight_concede_answers?.[0].layers,
        VALID_LAYERS,
        'Repaired Oversight concede_answer layers must be preserved',
      );
    },
  );
});

test('C10b-4 (Row 3 Mid-Debate Grants): Send-back repair works; still-missing entry excluded from entries while debater quote prints with NOT ENTERED: NO LAYERS; failed send-back holds as NOT COMPLETE', async () => {
  const defLine = 'GRANT-LEDGER: DEFENDER -- [CR2] -- GRANT -- "I grant that Romans 1:3 names David." -- grants David';
  const defLayers =
    'LAYERS: [L1] NO VERSE [CR2] "I grant that Romans 1:3 names David." | [L2] NOT LAID | [L3] [DR1] "Romans 1:3 states the seed of David." | [LINKS] L1: The [CR2] quote grants it. L3: The [DR1] quote states what was pressed. | [L4] Defender granted Romans 1:3 names David.';
  const chalLine = 'GRANT-LEDGER: CHALLENGER -- [DR2] -- GRANT -- "I grant that no verse states Mary tribe." -- grants silence';
  const chalLayers =
    'LAYERS: [L1] NO VERSE [DR2] "I grant that no verse states Mary tribe." | [L2] NOT LAID | [L3] [CR1] "Mary tribe is never explicitly named." | [LINKS] L1: The [DR2] quote grants it. L3: The [CR1] quote sets the point granted. | [L4] Challenger granted no verse states Mary tribe.';
  const underFootedLine =
    'LAYERS: [L1] Romans 1:3 "seed of David" | [L2] NOT LAID | [L3] NOT LAID | [LINKS] Only L1. | [L4] Too few layers.';

  // Unit tests for parseGrantLayersLine / listGrantsWithoutLayers / mergeGrantsLayersSendBackReply / splitGrantsByValidLayers
  assert.ok(parseGrantLayersLine(defLayers));
  assert.deepEqual(listGrantsWithoutLayers(`${defLine}\n${defLayers}\n${chalLine}\n${underFootedLine}`), ['grant line 2']);
  // `#5924` Defect 1 regression:
  // (i) `[L3]` quoting `"[L4] ..."` with NO model `| [L4]` MUST fail (must NOT fabricate fake `[L4]`)!
  const missingRealL4WithQuotedL4 =
    'LAYERS: [L1] NO VERSE | [L2] NOT LAID | [L3] [CR2] "[L4] I grant that no verse states Mary tribe." | [LINKS] The [CR2] quote grants it.';
  assert.equal(parseGrantLayersLine(missingRealL4WithQuotedL4), null, 'Quoted [L4] inside [L3] must NOT satisfy missing model [L4]');
  assert.deepEqual(listGrantsWithoutLayers(`${chalLine}\n${missingRealL4WithQuotedL4}`), ['grant line 1']);
  // (ii) `[L3]` quoting `"[L4] ..."` WITH a real `| [L4]` MUST preserve full `l3` quote and real `l4`!
  const withRealL4AndQuotedL4 =
    'LAYERS: [L1] NO VERSE [DR2] "Challenger concedes the silence on Mary tribe." | [L2] NOT LAID | [L3] [CR2] "[L4] I grant that no verse states Mary tribe." | [LINKS] L1: The [DR2] quote states the concession. L3: The [CR2] quote gives the matching line. | [L4] Challenger granted no verse states Mary tribe.';
  const parsedWithQuotedL4 = parseGrantLayersLine(withRealL4AndQuotedL4);
  assert.ok(parsedWithQuotedL4, 'Valid line with quoted [L4] in [L3] and real | [L4] must parse');
  assert.equal(parsedWithQuotedL4.l3, '[CR2] "[L4] I grant that no verse states Mary tribe."');
  assert.equal(parsedWithQuotedL4.l4, 'Challenger granted no verse states Mary tribe.');
  assert.deepEqual(listGrantsWithoutLayers(`${chalLine}\n${withRealL4AndQuotedL4}`), []);
  const mergedUnit = mergeGrantsLayersSendBackReply(
    `${defLine}\n${defLayers}\n${chalLine}`,
    `grant line 2: ${chalLayers}`,
    ['grant line 2'],
  );
  assert.deepEqual(mergedUnit.filledIds, ['grant line 2']);
  assert.deepEqual(mergedUnit.stillMissingIds, []);
  const splitUnit = splitGrantsByValidLayers(`${defLine}\n${defLayers}\n${chalLine}`);
  assert.ok(splitUnit.validText.includes(defLine));
  assert.equal(splitUnit.validText.includes(chalLine), false);
  assert.ok(splitUnit.missingText.includes(chalLine));

  // Default OFF -> 0 send-back calls, both entries kept
  await withSwitchesAsync(
    { READERS_ENFORCERS_LAYERS_RULE_ENABLED: 'true', LEFT_OUT_LAYERS_CONSEQUENCE_ENABLED: undefined },
    async () => {
      const calls: string[] = [];
      const outOff = await stageMidDebateGrants(
        makeBaseCp(),
        makeMockTransports(req => {
          calls.push(req.stage);
          return { text: `${defLine}\n${defLayers}\n${chalLine}`, finish_reason: 'stop' };
        }),
        'R2',
      );
      assert.deepEqual(calls, ['MID_DEBATE_GRANTS_R2']);
      assert.equal(outOff.mid_debate_grants?.after_r2?.entries.length, 2);
      assert.equal(outOff.mid_debate_grants?.after_r2?.not_entered_no_layers, undefined);
    },
  );

  // Switch ON: (a) repair in 1 bounded send-back -> both enter cleanly
  await withSwitchesAsync(
    { READERS_ENFORCERS_LAYERS_RULE_ENABLED: 'true', LEFT_OUT_LAYERS_CONSEQUENCE_ENABLED: 'true' },
    async () => {
      const repairCalls: string[] = [];
      const outRepaired = await stageMidDebateGrants(
        makeBaseCp(),
        makeMockTransports(req => {
          repairCalls.push(req.stage);
          if (req.stage === 'MID_DEBATE_GRANTS_R2_LAYERS_SENDBACK') {
            return { text: `grant line 2: ${chalLayers}`, finish_reason: 'stop' };
          }
          return { text: `${defLine}\n${defLayers}\n${chalLine}`, finish_reason: 'stop' };
        }),
        'R2',
      );
      assert.deepEqual(repairCalls, ['MID_DEBATE_GRANTS_R2', 'MID_DEBATE_GRANTS_R2_LAYERS_SENDBACK']);
      assert.equal(outRepaired.mid_debate_grants?.after_r2?.entries.length, 2);
      assert.deepEqual(outRepaired.mid_debate_grants?.after_r2?.decisions_without_layers, []);
      assert.equal(outRepaired.mid_debate_grants?.after_r2?.not_entered_no_layers, undefined);

      // (b) Send-back returns NONE for Challenger grant -> excluded from entries, quote printed with NOT ENTERED: NO LAYERS!
      const outDrop = await stageMidDebateGrants(
        makeBaseCp(),
        makeMockTransports(req => {
          if (req.stage === 'MID_DEBATE_GRANTS_R2_LAYERS_SENDBACK') {
            return { text: 'grant line 2: NONE', finish_reason: 'stop' };
          }
          return { text: `${defLine}\n${defLayers}\n${chalLine}`, finish_reason: 'stop' };
        }),
        'R2',
      );
      const r2Drop = outDrop.mid_debate_grants?.after_r2!;
      assert.equal(r2Drop.entries.length, 1, 'Only layered Defender grant enters active grants list');
      assert.equal(r2Drop.entries[0].side, 'DEFENDER');
      assert.equal(r2Drop.not_entered_no_layers?.length, 1);
      assert.equal(r2Drop.not_entered_no_layers?.[0].quote, 'I grant that no verse states Mary tribe.');
      assert.ok(
        (outDrop.enforcer_state?.review_notes || []).some(
          n => n.includes('NOT ENTERED: NO LAYERS') && n.includes('I grant that no verse states Mary tribe.'),
        ),
      );
      const transcriptDrop = formatDebateMarkdown(outDrop, false);
      assert.ok(
        transcriptDrop.includes('NOT ENTERED: NO LAYERS') &&
          transcriptDrop.includes('I grant that no verse states Mary tribe.'),
        'Rendered transcript must print debater quoted line with NOT ENTERED: NO LAYERS',
      );

      // (c) Symmetric: Defender grant missing layers -> Defender excluded, Challenger enters
      const outDefDrop = await stageMidDebateGrants(
        makeBaseCp(),
        makeMockTransports(req => {
          if (req.stage === 'MID_DEBATE_GRANTS_R2_LAYERS_SENDBACK') {
            return { text: 'grant line 1: NONE', finish_reason: 'stop' };
          }
          return { text: `${defLine}\n${chalLine}\n${chalLayers}`, finish_reason: 'stop' };
        }),
        'R2',
      );
      assert.equal(outDefDrop.mid_debate_grants?.after_r2?.entries.length, 1);
      assert.equal(outDefDrop.mid_debate_grants?.after_r2?.entries[0].side, 'CHALLENGER');
      assert.equal(outDefDrop.mid_debate_grants?.after_r2?.not_entered_no_layers?.[0].side, 'DEFENDER');

      // (d) WALL-17702 A.1(a): Send-back throws/times out -> held grant is REMOVED from entries (not served onward),
      // recorded in held_no_layers, and printed ONCE apart with HELD: SEND-BACK CALL FAILED | NOT COMPLETE!
      const outFail = await stageMidDebateGrants(
        makeBaseCp(),
        makeMockTransports(req => {
          if (req.stage === 'MID_DEBATE_GRANTS_R2_LAYERS_SENDBACK') {
            throw new Error('504 grants send-back timeout');
          }
          return { text: `${defLine}\n${defLayers}\n${chalLine}`, finish_reason: 'stop' };
        }),
        'R2',
        { timeoutMs: 200 },
      );
      const r2Fail = outFail.mid_debate_grants?.after_r2!;
      assert.equal(r2Fail.entries.length, 1, 'Failed send-back MUST remove unlayered grant from entries (not served onward)');
      assert.equal(r2Fail.entries[0].side, 'DEFENDER');
      assert.equal(r2Fail.layers_sendback_failed, true);
      assert.equal(r2Fail.held_no_layers?.length, 1);
      assert.equal(r2Fail.held_no_layers?.[0].side, 'CHALLENGER');
      assert.ok(
        (outFail.enforcer_state?.review_notes || []).some(
          n => n.includes('HELD: SEND-BACK CALL FAILED') && n.includes('NOT COMPLETE'),
        ),
      );
      const transcriptFail = formatDebateMarkdown(outFail, false);
      const heldMatches = transcriptFail.match(/HELD: SEND-BACK CALL FAILED\*\* \| \*\*NOT COMPLETE\*\* \(MID_DEBATE_GRANTS_R2/g) || [];
      assert.equal(heldMatches.length, 1, 'Held grant line must be printed once with HELD: SEND-BACK CALL FAILED | NOT COMPLETE');
      assert.ok(transcriptFail.includes('I grant that no verse states Mary tribe.'));
    },
  );
});

test('C10B-8 (WALL-17733 items 1-3): printed LY_OBJ form parses & passes hasValidDecisionLayers across all 7 JSON places + string/list links coercion & refusal guards', () => {
  // 1. Extract the literal `"layers":{...}` template printed by applyReadersLayersRule on every JSON place,
  //    fill its fields directly from the printed JSON structure (without changing types), and verify hasValidDecisionLayers accepts it.
  const jsonPrompts: Array<[string, string]> = [
    ['P1', applyReadersLayersRule(PHASE2_READER_P1_PROMPT, 'P1', true)],
    ['P2', applyReadersLayersRule(PHASE2_BACKUP_P2_PROMPT, 'P2', true)],
    ['P3', applyReadersLayersRule(PHASE2_SENDBACK_P3_PROMPT, 'P3', true)],
    ['P5', applyReadersLayersRule(PHASE2_RESPONSE_P5_PROMPT, 'P5', true)],
    ['P6', applyReadersLayersRule(PHASE2_P6_AUDIT_PROMPT, 'P6', true)],
    [
      'OVERSIGHT',
      withSwitches({ READERS_ENFORCERS_LAYERS_RULE_ENABLED: 'true' }, () =>
        buildFinalOversightMessages({ CR1: 'a' }, [], [], null)[0].content,
      ),
    ],
    [
      'CENTRAL_ENFORCER',
      withSwitches({ READERS_ENFORCERS_LAYERS_RULE_ENABLED: 'true' }, () =>
        buildCentralEnforcerMessages(
          { CR1: 'a' },
          { defender_links: [], challenger_links: [], answer_checks: [], collisions: [] } as never,
          null,
        )[0].content,
      ),
    ],
  ];

  const printedTemplateRe = /"layers":(\{"l1":"\.\.\.","l2":"\.\.\.","l3":"\.\.\.","links":\{"l1":"\.\.\.","l2":"\.\.\.","l3":"\.\.\."\},"l4":"\.\.\."\})/;
  for (const [place, prompt] of jsonPrompts) {
    assert.ok(
      prompt.includes('A layer marked NOT LAID has no link.'),
      `${place}: prompt must include "A layer marked NOT LAID has no link."`,
    );
    const m = prompt.match(printedTemplateRe);
    assert.ok(m, `${place}: printed prompt must carry object-links LY_OBJ form`);
    const templateObj = JSON.parse(m![1]) as {
      l1: string;
      l2: string;
      l3: string;
      links: Record<string, string>;
      l4: string;
    };
    // Raw unedited "..." placeholders must be rejected
    assert.equal(hasValidDecisionLayers(templateObj, true), false, `${place}: unedited template must fail`);
    // Populate values strictly matching the printed template types
    templateObj.l1 = 'Romans 1:3 "Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;"';
    templateObj.l2 = 'NOT LAID';
    templateObj.l3 = 'Acts 2:30 "of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne;"';
    delete templateObj.links.l2;
    templateObj.links.l1 = 'Romans 1:3 states Christ was made of David seed according to the flesh.';
    templateObj.links.l3 = 'Acts 2:30 confirms fruit of David loins according to the flesh.';
    templateObj.l4 = 'Both rows establish fleshly Davidic seed.';
    assert.equal(
      hasValidDecisionLayers(templateObj, false),
      true,
      `${place}: reply built directly from printed LY_OBJ form must pass hasValidDecisionLayers`,
    );
  }

  // 2. Coercion from explicitly labelled strings & lists into { l1, l2, l3 }
  const baseL1L3 = {
    l1: 'Romans 1:3 "made of the seed of David according to the flesh;"',
    l2: 'NOT LAID',
    l3: 'Acts 2:30 "of the fruit of his loins, according to the flesh"',
    l4: 'Both rows establish fleshly Davidic seed.',
  };
  assert.deepEqual(
    coerceLinksToObject('L1: Romans 1:3 states flesh seed. L3: Acts 2:30 confirms loins.'),
    { l1: 'Romans 1:3 states flesh seed.', l3: 'Acts 2:30 confirms loins.' },
  );
  assert.equal(
    hasValidDecisionLayers(
      { ...baseL1L3, links: 'L1: Romans 1:3 states flesh seed. L3: Acts 2:30 confirms loins.' },
      false,
    ),
    true,
    'Colon-labelled string naming every shown layer must coerce and pass',
  );
  assert.equal(
    hasValidDecisionLayers(
      { ...baseL1L3, links: '[L1] Romans 1:3 states flesh seed; [L3] Acts 2:30 confirms loins.' },
      false,
    ),
    true,
    'Bracket-labelled string naming every shown layer must coerce and pass',
  );
  assert.equal(
    hasValidDecisionLayers(
      { ...baseL1L3, links: ['L1: Romans 1:3 states flesh seed.', 'L3: Acts 2:30 confirms loins.'] },
      false,
    ),
    true,
    'Explicitly labelled string array naming every shown layer must coerce and pass',
  );

  // 3. Refusal cases: "NONE", unlabelled prose/lists, single letters, missing shown layer
  assert.equal(hasValidDecisionLayers({ ...baseL1L3, links: 'NONE' }, false), false, '"NONE" must be refused');
  assert.equal(
    hasValidDecisionLayers({ ...baseL1L3, links: 'Both L1 and L3 carry the decision.' }, false),
    false,
    'Unlabelled prose without explicit per-layer links must be refused',
  );
  assert.equal(
    hasValidDecisionLayers({ ...baseL1L3, links: ['Romans 1:3 carries it.', 'Acts 2:30 carries it.'] }, false),
    false,
    'Unlabelled list must be refused',
  );
  assert.equal(
    hasValidDecisionLayers({ ...baseL1L3, links: 'L1: a; L3: b' }, false),
    false,
    'Single-letter string links must be refused',
  );
  assert.equal(
    hasValidDecisionLayers({ ...baseL1L3, links: { l1: 'a', l3: 'b' } }, false),
    false,
    'Single-letter object links must be refused',
  );
  assert.equal(
    hasValidDecisionLayers({ ...baseL1L3, links: 'L1: Romans 1:3 states flesh seed.' }, false),
    false,
    'String missing a shown layer (L3) must be refused',
  );
  assert.equal(
    hasValidDecisionLayers({ ...baseL1L3, links: ['L1: Romans 1:3 states flesh seed.'] }, false),
    false,
    'List missing a shown layer (L3) must be refused',
  );
  assert.equal(
    hasValidDecisionLayers(
      {
        l1: 'NO VERSE [CR2] "I grant that Romans 1:3 names David."',
        l2: 'NOT LAID',
        l3: '[DR1] "David is named as the forefather in the opening."',
        links: 'L1: The [CR2] quote explicitly grants Romans 1:3. L3: The [DR1] quote states the point.',
        l4: 'Defender granted Romans 1:3.',
      },
      true,
    ),
    true,
    'NO VERSE with labelled L1 string link must pass when noVerseAllowed=true',
  );
});
