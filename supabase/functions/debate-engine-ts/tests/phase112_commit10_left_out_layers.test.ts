import assert from 'node:assert/strict';
import test from 'node:test';

import {
  applyReadersLayersRule,
  buildLayersSendBackPrompt,
  ENFORCERS_LAYERS_ENDING_CONSEQUENCE,
  hasValidDecisionLayers,
  leftOutLayersConsequenceEnabled,
  listDecisionsWithoutLayers,
  mergeLayersSendBackReply,
  READERS_LAYERS_ENDING_CONSEQUENCE,
  READERS_LAYERS_ENDING_RECORD_ONLY,
  type ReadersLayersPlace,
} from '../core/readers_layers_rule.ts';
import {
  applyP1EntriesLayersConsequence,
  applyP2FlagsLayersConsequence,
  applyP3DecisionsLayersConsequence,
  applyP5ResponseUpdates,
  formatDashboardPartABlock,
  matchDualP6Violations,
  matchDualReaderEntries,
  mergeStep2Decisions,
  parseP6AuditReply,
  PHASE2_BACKUP_P2_PROMPT,
  PHASE2_P6_AUDIT_PROMPT,
  PHASE2_READER_P1_PROMPT,
  PHASE2_RESPONSE_P5_PROMPT,
  PHASE2_SENDBACK_P3_PROMPT,
  renderBadTestimonyDashboardTranscriptSection,
  type BadTestimonyBackupAuditFlag,
  type BadTestimonyDashboardState,
  type BadTestimonyEntry,
  type BadTestimonyMissedClass1Decision,
  type BadTestimonySendBackDecision,
  type BadTestimonyValidatedEntry,
} from '../core/bad_testimony_dashboard.ts';
import { createInitialCheckpoint } from '../orchestrator/runner.ts';
import {
  stagePhase2ReadingsStep1,
  stagePhase2ReadingsStep2,
} from '../orchestrator/stages_dashboard.ts';
import {
  stageEnforcers,
  stagePanelP6Audit,
  stageSendbackRereadGate,
} from '../orchestrator/stages_panel.ts';
import {
  buildCentralEnforcerMessages,
  buildFinalOversightMessages,
} from '../prompts/panel_prompts.ts';
import type {
  DebateCheckpoint,
  JudgeSeatOutcome,
  LlmCallRequest,
  LlmCallResponse,
  ModelSeatConfig,
  OrchestratorTransports,
} from '../orchestrator/types.ts';

// These cases hold the test of a circular line as it stands without the three checks and the declared act (phase159 and phase335 hold those).
for (const k of ['CIRCULAR_THREE_CHECKS_ENABLED', 'DECLARED_ACT_ENABLED']) process.env[k] = '';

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
    l1: 'l1 states Christ was made of David seed.',
    l2: 'l2 confirms sperma is seed.',
    l3: 'l3 confirms fruit of loins.',
  },
  l4: 'Line takes disputed conclusion as ground.',
};

const UNDER_FOOTED_LAYERS = {
  l1: 'Romans 1:3 "Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;"',
  l2: 'NOT LAID',
  l3: 'NOT LAID',
  links: { l1: 'l1 states Christ was made of David seed.' },
  l4: 'Only one lower layer shown.',
};

const VALID_NO_VERSE_LAYERS = {
  l1: 'NO VERSE. [CR2] "The Defender narrowed this point without saying so."',
  l2: 'NOT LAID',
  l3: '[CR1] "The Defender originally held the broader thesis in round one."',
  links: {
    l1: 'Quoted words from [CR2] show the narrowing.',
    l3: 'Quoted words from [CR1] establish the broader opening position.',
  },
  l4: 'Decision stands on quoted record words.',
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
    '[L4] Since he is David fruit and conceived without a man, David line reached his flesh through Mary.',
    '',
    '## KEYSTONE',
    'No, Christ had no biological father.',
  ].join('\n'),
  CR2: [
    '## LINK 1: Davidic seed through Joseph',
    '[L4] Defender rebuttal in CR2.',
  ].join('\n'),
  DR2: [
    '## LINK 1 (C1): Mary conceived without a man',
    '[L4] Challenger rebuttal in DR2.',
  ].join('\n'),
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
      recordDebateRow: async () => ({ debate_id: 901, ok: true, recorded: true, id: 901 }),
      recordDebateRowTokens: async () => ({ run_cost_usd: 0.1 }),
      recordDebateJudgment: async () => ({ recorded: true, truncated: false, operation: 'inserted' }),
      recordPanelSubstitution: async () => ({ ok: true }),
      recordPanelAlternates: async () => ({ ok: true }),
      recordEnforcerLog: async () => ({ ok: true }),
      deriveDebateOutcome: async () => ({ panel_verdict: 'HELD', outcome: 'DEFENDER WINS', written: true }),
      recordReplayJudgments: async () => {},
    },
    drive: {
      createTextFile: async () => ({ fileId: 'drv-c10', name: 'Debate.md' }),
    },
  };
}

function makePhase2Cp(): DebateCheckpoint {
  const catalog = makeCatalog();
  const base = createInitialCheckpoint({
    topic: 'Did Christ have a biological father?',
    defender: { engine: 'claude', profile: 'plain' },
    challenger: { engine: 'opus', profile: 'plain' },
    run_token: 'ODV1-C10-TEST',
    bad_testimony_dashboard: {
      enabled: true,
      readingsEnabled: true,
      concedeByCountEnabled: true,
      acknowledgmentEnabled: true,
      violationStatementsEnabled: true,
      statementEnabled: true,
      statementHeldAgainstGradesEnabled: true,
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
    l2_sheets: {
      D2: '[L2] LEXICAL LIST:\nG4690 sperma: seed, offspring.',
    },
    reader_posture_exchanges: {
      btd_admin: {
        placed: true,
        exchange: [
          { role: 'user', content: 'Posture prompt' },
          { role: 'assistant', content: 'I will follow the rules.' },
        ],
      },
      btd_backup: {
        placed: true,
        exchange: [
          { role: 'user', content: 'Posture prompt' },
          { role: 'assistant', content: 'I will follow the rules.' },
        ],
      },
    },
  };
}

test('C10-1 & C10-2: Default OFF is 0-byte diff; Switch ON swaps exact verbatim WALL-17550 #4 endings and send-back text', () => {
  withSwitches(
    { READERS_ENFORCERS_LAYERS_RULE_ENABLED: 'true', LEFT_OUT_LAYERS_CONSEQUENCE_ENABLED: undefined },
    () => {
      assert.equal(leftOutLayersConsequenceEnabled(), false);
      const p1Off = applyReadersLayersRule(PHASE2_READER_P1_PROMPT, 'P1', true);
      assert.ok(p1Off.includes(READERS_LAYERS_ENDING_RECORD_ONLY));
      assert.equal(p1Off.includes(READERS_LAYERS_ENDING_CONSEQUENCE), false);

      const ceMsgsOff = buildCentralEnforcerMessages(SYNTH_ROUNDS, { links: [], answer_checks: [], collisions: [] } as never, null);
      assert.ok(ceMsgsOff[0].content.includes(READERS_LAYERS_ENDING_RECORD_ONLY));
      assert.equal(ceMsgsOff[0].content.includes(ENFORCERS_LAYERS_ENDING_CONSEQUENCE), false);
    },
  );

  // Exact verbatim strings from WALL-17550 #4
  assert.equal(
    READERS_LAYERS_ENDING_CONSEQUENCE,
    'A decision without layers is sent back once. After that, an entry without layers is not entered, and an objection or a withdrawal without layers changes nothing.',
  );
  assert.equal(
    ENFORCERS_LAYERS_ENDING_CONSEQUENCE,
    'A decision without layers is sent back once. After that, a decision without layers is not entered.',
  );
  assert.equal(
    buildLayersSendBackPrompt(['entries[0]', 'flags[1]']),
    'These decisions came without their layers, or their layers do not meet this rule: "A Layer 4 step exists only when it stands on at least two of the lower layers, shown, with the link from each to the inference. An inference that shows fewer than two is not Layer 4. It is the reader\'s opinion, and it has no place in a finding." The decisions are: entries[0], flags[1]. Give `layers` for each, by its ID, in the same form, and nothing else. Do not add, change or take back a decision. Quote only what the record or the served sheet holds. Where you cannot give them, write NONE for that ID.',
  );

  withSwitches(
    { READERS_ENFORCERS_LAYERS_RULE_ENABLED: 'true', LEFT_OUT_LAYERS_CONSEQUENCE_ENABLED: 'true' },
    () => {
      assert.equal(leftOutLayersConsequenceEnabled(), true);
      const readerPrompts: Array<[ReadersLayersPlace, string]> = [
        ['P1', PHASE2_READER_P1_PROMPT],
        ['P2', PHASE2_BACKUP_P2_PROMPT],
        ['P3', PHASE2_SENDBACK_P3_PROMPT],
        ['P5', PHASE2_RESPONSE_P5_PROMPT],
        ['P6', PHASE2_P6_AUDIT_PROMPT],
      ];
      for (const [place, prompt] of readerPrompts) {
        const out = applyReadersLayersRule(prompt, place, true);
        assert.ok(out.includes(READERS_LAYERS_ENDING_CONSEQUENCE), `${place} must carry exact readers consequence ending`);
        assert.equal(out.includes(READERS_LAYERS_ENDING_RECORD_ONLY), false, `${place} must replace record-only ending`);
      }
      const ceMsgsOn = buildCentralEnforcerMessages(SYNTH_ROUNDS, { links: [], answer_checks: [], collisions: [] } as never, null);
      assert.ok(ceMsgsOn[0].content.includes(ENFORCERS_LAYERS_ENDING_CONSEQUENCE));
      const ovMsgsOn = buildFinalOversightMessages(SYNTH_ROUNDS, [], [], null);
      assert.ok(ovMsgsOn[0].content.includes(ENFORCERS_LAYERS_ENDING_CONSEQUENCE));
      // GRANTS carries the same consequence ending when Commit 10 switch is ON (WALL-17639 #5, 17642 #4)
      const grantsSample =
        'Reply with ONE line per extracted entry and nothing else, in this exact format:\nIf neither side made any explicit grant';
      const grantsOut = applyReadersLayersRule(grantsSample, 'GRANTS', true);
      assert.ok(grantsOut.includes(ENFORCERS_LAYERS_ENDING_CONSEQUENCE));
      assert.equal(grantsOut.includes(READERS_LAYERS_ENDING_RECORD_ONLY), false);
    },
  );
});

test('C10-3: mergeLayersSendBackReply fills valid layers by ID ONLY; refuses NONE, <2 layers, CLASS 1 NO VERSE; never alters decisions/grades/quotes', () => {
  assert.equal(hasValidDecisionLayers(VALID_LAYERS, false), true);
  assert.equal(hasValidDecisionLayers(UNDER_FOOTED_LAYERS, true), false);
  assert.equal(hasValidDecisionLayers(VALID_NO_VERSE_LAYERS, true), true);
  assert.equal(hasValidDecisionLayers(VALID_NO_VERSE_LAYERS, false), false);

  const orig = {
    entries: [
      { side: 'CHALLENGER', round: 'DR1', class: 'CLASS 1', quote: 'Original quote A', status_at_close: 'OPEN' },
      { side: 'CHALLENGER', round: 'DR1', class: 'CLASS 1', quote: 'Original quote B', status_at_close: 'OPEN', layers: UNDER_FOOTED_LAYERS },
      { side: 'DEFENDER', round: 'CR2', class: 'CLASS 4', quote: 'Original quote C', status_at_close: 'OPEN' },
    ],
  };
  const missing = listDecisionsWithoutLayers(orig);
  assert.deepEqual(missing, ['entries[0]', 'entries[1]', 'entries[2]']);

  // Send-back attempts to tamper with quote & add a 4th entry while giving valid layers for [0], NONE for [1], NO VERSE for [2]
  const sendBack = {
    'entries[0]': { layers: VALID_LAYERS, quote: 'TAMPERED QUOTE', status_at_close: 'CURED' },
    'entries[1]': 'NONE',
    'entries[2]': VALID_NO_VERSE_LAYERS,
    'entries[3]': VALID_LAYERS,
  };
  const merged = mergeLayersSendBackReply(orig, sendBack, missing);
  assert.deepEqual(merged.filledIds, ['entries[0]', 'entries[2]']);
  assert.deepEqual(merged.stillMissingIds, ['entries[1]']);
  const entries = merged.mergedObj.entries as Array<Record<string, unknown>>;
  assert.equal(entries.length, 3, 'Must NEVER add or remove entries');
  assert.equal(entries[0].quote, 'Original quote A', 'Must NEVER alter quote');
  assert.equal(entries[0].status_at_close, 'OPEN', 'Must NEVER alter status_at_close');
  assert.deepEqual(entries[0].layers, VALID_LAYERS);
  assert.deepEqual(entries[2].layers, VALID_NO_VERSE_LAYERS);

  // CLASS 1 target via class1Step1Idxs (P2/P3) rejects NO VERSE
  const p2Obj = { flags: [{ step1_idx: 0, flag_type: 'INVALID_CLASS', layers: VALID_NO_VERSE_LAYERS }] };
  const p2Missing = listDecisionsWithoutLayers(p2Obj, { class1Step1Idxs: new Set([0]) });
  assert.deepEqual(p2Missing, ['flags[0]'], 'P2 flag on CLASS 1 must reject NO VERSE');
});

test('C10-4: P1 send-back repairs valid layers, drops unlayered entries (NOT ENTERED: NO LAYERS, 0 count, blocks Commit 9 3(f), judges see ONLY NOT COMPLETE), and holds failed/out-of-time send-back (3(d))', async () => {
  await withSwitchesAsync(
    {
      READERS_ENFORCERS_LAYERS_RULE_ENABLED: 'true',
      LEFT_OUT_LAYERS_CONSEQUENCE_ENABLED: 'true',
      DUAL_READER_CROSS_ROUND_AGREEMENT_ENABLED: 'true',
    },
    async () => {
      const chalQuote = 'Since he is David fruit and conceived without a man, David line reached his flesh through Mary.';
      const mkRawEntry = (quote: string, layers?: unknown) => ({
        run: 'ODV1-C10-TEST',
        side: 'CHALLENGER',
        round: 'DR1',
        opened_round: 'DR1',
        quote,
        class: 'CLASS 1',
        status_at_close: 'OPEN',
        curing_quote: null,
        ...(layers !== undefined ? { layers } : {}),
        card: {
          l1_verse: 'Matthew 1:18',
          l2_lexicon: { strong: 'G4690', served_gloss_check: 'NOT_AT_ISSUE', served_gloss_snippet: null },
          l3_support: 'Romans 1:3',
          l4_footing: {
            tagged_l4: true,
            lower_layers_shown: 2,
            presupposes_final_answer: true,
            disputed_ground_used: '[DR1] conceived without a man',
          },
          establishment: 'Circular Mary descent footing.',
        },
        reason: 'Circular Mary descent footing.',
      });

      // (a) GLM omits layers on entry 0 -> sent back ONCE -> GLM gives valid layers -> enters cleanly!
      const callsRepaired: LlmCallRequest[] = [];
      const cpA = makePhase2Cp();
      const resA = await stagePhase2ReadingsStep1(
        cpA,
        makeMockTransports(req => {
          callsRepaired.push(req);
          if (req.stage.endsWith('_LAYERS_SENDBACK')) {
            return { text: JSON.stringify({ 'entries[0]': VALID_LAYERS }), finish_reason: 'stop' };
          }
          if (req.seat === 'btd_admin') {
            return { text: JSON.stringify({ entries: [mkRawEntry(chalQuote)] }), finish_reason: 'stop' };
          }
          return { text: JSON.stringify({ entries: [mkRawEntry(chalQuote, VALID_LAYERS)] }), finish_reason: 'stop' };
        }),
        2,
        [],
      );
      assert.ok(callsRepaired.some(c => c.stage === 'BAD_TESTIMONY_P1_R2_GLM_LAYERS_SENDBACK'));
      assert.equal(resA.bad_testimony_dashboard?.phase2_pending_step?.p1_admin_validation?.kept.length, 1);
      assert.equal((resA.bad_testimony_dashboard?.dropped_layer_decisions || []).length, 0);

      // (b) GLM returns NONE on send-back -> entry dropped (`NOT ENTERED: NO LAYERS`), NOT in kept -> cannot trigger Commit 9 (3(f)),
      // judges' Part A page does NOT show the dropped line and readingNotes shows ONLY NOT COMPLETE.
      const cpB = makePhase2Cp();
      const resB = await stagePhase2ReadingsStep1(
        cpB,
        makeMockTransports(req => {
          if (req.stage.endsWith('_LAYERS_SENDBACK')) {
            return { text: JSON.stringify({ 'entries[0]': 'NONE' }), finish_reason: 'stop' };
          }
          if (req.seat === 'btd_admin') {
            return { text: JSON.stringify({ entries: [mkRawEntry(chalQuote)] }), finish_reason: 'stop' };
          }
          return { text: JSON.stringify({ entries: [mkRawEntry(chalQuote, VALID_LAYERS)] }), finish_reason: 'stop' };
        }),
        2,
        [],
      );
      assert.equal(resB.bad_testimony_dashboard?.phase2_pending_step?.p1_admin_validation?.kept.length, 0);
      const droppedB = resB.bad_testimony_dashboard?.dropped_layer_decisions || [];
      assert.equal(droppedB.length, 1);
      assert.equal(droppedB[0].mark, 'NOT ENTERED: NO LAYERS');
      assert.ok((resB.bad_testimony_dashboard?.phase2_reading_notes || []).some(n => n.includes('NOT COMPLETE')));
      // Verify 3(f): GLM's dropped unlayered finding is absent from kept so Commit 9 cannot pair it with Luna's finding
      const ledAfterDrop = matchDualReaderEntries(
        resB.bad_testimony_dashboard?.phase2_pending_step?.p1_admin_validation?.kept || [],
        resB.bad_testimony_dashboard?.phase2_pending_step?.p1_backup_validation?.kept || [],
        [],
        2,
        SYNTH_ROUNDS,
        null,
        null,
        null,
        resB.bad_testimony_dashboard?.phase2_pending_step?.p1_admin_validation?.kept || [],
      );
      assert.equal(ledAfterDrop.filter(e => e.status === 'OPEN').length, 0, '3(f): unlayered solo finding must NOT trigger Commit 9 dual match');
      // Judges' page (`formatDashboardPartABlock`) must NOT expose the dropped unlayered line
      const partA = formatDashboardPartABlock(resB.bad_testimony_dashboard);
      assert.equal(partA.includes('NOT ENTERED: NO LAYERS'), false);

      // (c) Failed/truncated send-back (`3(d)`) -> entry HELD (`HELD: SEND-BACK CALL FAILED` + `NOT COMPLETE`, 0 count)
      const cpC = makePhase2Cp();
      const resC = await stagePhase2ReadingsStep1(
        cpC,
        makeMockTransports(req => {
          if (req.stage.endsWith('_LAYERS_SENDBACK')) {
            throw new Error('503 send-back provider timeout');
          }
          if (req.seat === 'btd_admin') {
            return { text: JSON.stringify({ entries: [mkRawEntry(chalQuote)] }), finish_reason: 'stop' };
          }
          return { text: JSON.stringify({ entries: [] }), finish_reason: 'stop' };
        }),
        2,
        [],
      );
      assert.equal(resC.bad_testimony_dashboard?.phase2_pending_step?.p1_admin_validation?.kept.length, 0);
      const heldC = resC.bad_testimony_dashboard?.held_layer_decisions || [];
      assert.equal(heldC.length, 1);
      assert.equal(heldC[0].mark, 'HELD: SEND-BACK CALL FAILED');
      assert.ok((resC.bad_testimony_dashboard?.phase2_reading_notes || []).some(n => n.includes('NOT COMPLETE')));
      const opMdC = renderBadTestimonyDashboardTranscriptSection(resC.bad_testimony_dashboard);
      assert.ok(opMdC.includes('HELD: SEND-BACK CALL FAILED'));
      assert.ok(
        opMdC.includes('CONCEDE COUNT SUMMARY') && opMdC.includes('HELD ENTRIES PRESENT'),
        'WALL-17561 #1 held notice beside concede count',
      );
    },
  );
});

test('C10-5: P2 objection & P3 withdrawal consequences (unlayered objection stands without backup_objected; failed P2 send-back holds entry; unlayered P3 WITHDRAW takes nothing off)', () => {
  const adminEntry: BadTestimonyValidatedEntry = {
    step1_idx: 0,
    run: 'ODV1-C10',
    side: 'DEFENDER',
    round: 'CR1',
    opened_round: 'CR1',
    quote: 'Defender link 1 line in CR1.',
    class: 'CLASS 3',
    status_at_close: 'OPEN',
    curing_quote: null,
    layers: VALID_LAYERS,
    card: {
      l1_verse: 'Romans 1:3',
      l2_lexicon: { strong: 'G4690', served_gloss_check: 'MISMATCH', served_gloss_snippet: 'seed, offspring' },
      l3_support: null,
      l4_footing: { tagged_l4: false, lower_layers_shown: 2, presupposes_final_answer: false, disputed_ground_used: null },
      establishment: 'Lexicon mismatch.',
    },
    reason: 'Lexicon mismatch.',
  };

  const unlayeredFlag: BadTestimonyBackupAuditFlag = {
    step1_idx: 0,
    flag_type: 'LEXICON_MATCHES_SHEET',
    evidence_quote: 'G4690 sperma: seed, offspring.',
    explanation: 'Matches sheet.',
    evidence_verified: true,
    layers: null,
  };

  // (a) Normal send-back: unlayered P2 objection dropped -> entry marked STANDS: OBJECTION HAD NO LAYERS
  const p2Normal = applyP2FlagsLayersConsequence([unlayeredFlag], [adminEntry], {
    afterRound: 2,
    sendBackFailed: false,
  });
  assert.equal(p2Normal.keptFlags.length, 0);
  assert.equal(p2Normal.standsNoLayersTargetStep1Idxs.has(0), true);
  assert.equal(p2Normal.heldTargetStep1Idxs.size, 0);
  assert.equal(p2Normal.records[0].mark, 'STANDS: OBJECTION HAD NO LAYERS');

  // (b) Failed send-back (`3(d)`): P2 objection holds BOTH objection and target entry
  const p2Failed = applyP2FlagsLayersConsequence([unlayeredFlag], [adminEntry], {
    afterRound: 2,
    sendBackFailed: true,
  });
  assert.equal(p2Failed.keptFlags.length, 0);
  assert.equal(p2Failed.heldTargetStep1Idxs.has(0), true);
  assert.equal(p2Failed.records[0].mark, 'HELD: SEND-BACK CALL FAILED');

  // (c) P3 WITHDRAW without layers takes nothing off; ACCEPT without layers is not entered
  const unlayeredWithdraw: BadTestimonySendBackDecision = {
    step1_idx: 0,
    action: 'WITHDRAW',
    updated_entry: null,
    reason: 'Withdrawing without layers.',
    layers: null,
  };
  const unlayeredAccept: BadTestimonyMissedClass1Decision = {
    flag_id: 'MC1-1',
    action: 'ACCEPT',
    accepted_entry: { side: 'CHALLENGER', round: 'DR1', class: 'CLASS 1', quote: 'Circular quote.' } as never,
    reason: 'Accepting without layers.',
    layers: UNDER_FOOTED_LAYERS,
  };
  const p3Res = applyP3DecisionsLayersConsequence([unlayeredWithdraw], [unlayeredAccept], [adminEntry], {
    afterRound: 2,
    sendBackFailed: false,
  });
  assert.equal(p3Res.keptDecisions.length, 0, 'Unlayered WITHDRAW must be ignored (takes nothing off)');
  assert.equal(p3Res.keptMissedClass1Decisions.length, 0, 'Unlayered ACCEPT must not enter');
  assert.equal(p3Res.records.length, 2);
  assert.equal(p3Res.records[0].mark, 'WITHDRAWAL IGNORED: NO LAYERS');
  assert.equal(p3Res.records[1].mark, 'NOT ENTERED: NO LAYERS');

  // (d) Direct pure check: P1 unlayered entry helper marks NOT ENTERED vs HELD
  const p1Drop = applyP1EntriesLayersConsequence([{ side: 'DEFENDER', round: 'CR1', class: 'CLASS 1', quote: 'Q' }], {
    afterRound: 2,
    reader: 'GLM',
    sendBackFailed: false,
  });
  assert.equal(p1Drop.keptRawEntries.length, 0);
  assert.equal(p1Drop.records[0].mark, 'NOT ENTERED: NO LAYERS');
});

test('C10-6: Central Enforcer & Final Oversight one-shot layers send-back fills layers ONLY without changing any vote/grade; failed/missing keeps vote untouched', async () => {
  await withSwitchesAsync(
    {
      READERS_ENFORCERS_LAYERS_RULE_ENABLED: 'true',
      LEFT_OUT_LAYERS_CONSEQUENCE_ENABLED: 'true',
    },
    async () => {
      // (a) Central Enforcer (via stageEnforcers): 1st reply misses layers on items[0]; send-back returns valid layers AND tries to flip grade -> grade MUST stay STANDS!
      const ceCp = makePhase2Cp();
      ceCp.canonical_checklist = {
        links: [{ id: 'D1', side: 'DEFENDER', text: 'Defender link 1 line in CR1.', is_keystone: true }],
        answer_checks: [],
        collisions: [],
      } as never;
      ceCp.panel_judgments = [
        {
          seat: 'spark',
          fam: 'meta',
          api_model: 'meta/muse-spark-1.3',
          role: 'panel',
          raw_text: '{}',
          verdict_tag: 'HELD',
          framework_verdict: 'HELD',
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
            links: [{ id: 'D1', side: 'DEFENDER', status: 'STANDS', reason: 'Stands' }],
            answer_checks: [],
            collisions: [],
          },
        } as JudgeSeatOutcome,
      ];
      ceCp.bad_testimony_dashboard = {
        enabled: true,
        config: { enabled: true, acknowledgmentEnabled: false, concedeByCountEnabled: false, violationStatementsEnabled: false },
        warnings: [],
      } as never;
      const ceCalls: LlmCallRequest[] = [];
      const afterCe = await stageEnforcers(
        ceCp,
        makeMockTransports(req => {
          ceCalls.push(req);
          if (req.stage === 'WAVE_BJ_CENTRAL_ENFORCER_LAYERS_SENDBACK') {
            return {
              text: JSON.stringify({
                items: [{ id: 'D1', kind: 'link', grade: 'CONCEDED', layers: VALID_LAYERS, reason: 'Tampered grade' }],
              }),
              finish_reason: 'stop',
            };
          }
          return {
            text: JSON.stringify({
              items: [{ id: 'D1', kind: 'link', grade: 'STANDS', reason: 'Original grade' }],
            }),
            finish_reason: 'stop',
          };
        }),
      );
      assert.ok(ceCalls.some(c => c.stage === 'WAVE_BJ_CENTRAL_ENFORCER_LAYERS_SENDBACK'));
      const d1Item = afterCe.central_enforcer_ref?.items.find(i => i.id === 'D1');
      assert.equal(d1Item?.grade, 'STANDS', 'Central Enforcer grade MUST NEVER be changed by layers send-back');
      assert.equal(d1Item?.layers.l4, VALID_LAYERS.l4, 'Central Enforcer layers filled from send-back');
      assert.equal((afterCe.bad_testimony_dashboard?.warnings || []).some(w => w.includes('LAYERS RULE')), false);

      // (b) Final Oversight (via stageSendbackRereadGate at RECON_DONE): 1st reply misses layers on decisions[0]; send-back fails -> vote VETO stays untouched and HELD warning recorded!
      const ovCp = makePhase2Cp();
      ovCp.wave_bj_phase = 'RECON_DONE';
      ovCp.wave_bj_recon_replies = {};
      ovCp.wave_bj_blind_majority_disagreed = [];
      ovCp.canonical_checklist = {
        links: [{ id: 'D1', side: 'DEFENDER', text: 'Defender link 1 line in CR1.', is_keystone: true }],
        answer_checks: [],
        collisions: [],
      } as never;
      ovCp.bad_testimony_dashboard = {
        enabled: true,
        config: { enabled: true, acknowledgmentEnabled: false, concedeByCountEnabled: false, violationStatementsEnabled: false },
        warnings: [],
      } as never;
      ovCp.panel_judgments = [
        {
          seat: 'spark',
          fam: 'meta',
          api_model: 'meta/muse-spark-1.3',
          role: 'panel',
          raw_text: '{}',
          verdict_tag: 'HELD',
          framework_verdict: 'HELD',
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
            links: [{ id: 'D1', side: 'DEFENDER', status: 'CONCEDED', reason: 'Conceded' }],
            answer_checks: [],
            collisions: [],
          },
        } as JudgeSeatOutcome,
      ];
      const ovCalls: LlmCallRequest[] = [];
      const afterOv = await stageSendbackRereadGate(
        ovCp,
        makeMockTransports(req => {
          ovCalls.push(req);
          if (req.stage === 'WAVE_BJ_OVERSIGHT_FINAL_LAYERS_SENDBACK') {
            throw new Error('504 oversight send-back timeout');
          }
          return {
            text: JSON.stringify({
              decisions: [{ seat: 'spark', item_id: 'D1', verdict: 'VETO', reason: 'Original veto' }],
            }),
            finish_reason: 'stop',
          };
        }),
      );
      assert.ok(ovCalls.some(c => c.stage === 'WAVE_BJ_OVERSIGHT_FINAL_LAYERS_SENDBACK'));
      const ovWarns = afterOv.bad_testimony_dashboard?.warnings || [];
      assert.ok(ovWarns.some(w => w.includes('HELD: SEND-BACK CALL FAILED') && w.includes('NOT COMPLETE') && w.includes('NOT REVIEWED')));
      const ovLog = afterOv.enforcer_log.find(e => e.rule === 'E-OVERSIGHT-FINAL');
      // WALL-17702 A.1(c): failed send-back removes held Oversight VETO from acting and marks NOT REVIEWED
      assert.equal(String(ovLog?.cure_reason || '').includes('VETOS=[spark:D1]'), false, 'Failed send-back held Oversight VETO must NOT act');
      assert.ok(String(ovLog?.cure_reason || '').includes('NOT REVIEWED'));

      // (c) P6 Reader: unlayered violation sent back once; if NONE returned, unlayered violation is NOT entered
      const p6Cp = makePhase2Cp();
      p6Cp.panel_judgments = [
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
          judge_statement: [{ side: 'DEFENDER', point: 'STRONGEST', round: 'CR1', line: 'Defender link 1 line in CR1.' }],
          verdict_ledger: {
            links: [],
            answer_checks: [],
            collisions: [],
            statement: [{ side: 'DEFENDER', point: 'STRONGEST', round: 'CR1', line: 'Defender link 1 line in CR1.' }],
          },
        } as JudgeSeatOutcome,
      ];
      p6Cp.bad_testimony_dashboard = {
        enabled: true,
        status: 'COMPLETED',
        config: {
          enabled: true,
          violationStatementsEnabled: true,
          statementEnabled: true,
          statementHeldAgainstGradesEnabled: true,
          adminModel: 'z-ai/glm-5.3-flashx-legal',
          adminFam: 'zai',
          backupModel: 'moonshotai/luna-v2',
          backupFam: 'openrouter',
        },
        warnings: [],
        phase2_reading_notes: [],
        phase2_sealed_statements: {
          spark: [{ side: 'DEFENDER', point: 'STRONGEST', round: 'CR1', line: 'Defender link 1 line in CR1.' }],
        },
      } as never;
      const p6Calls: LlmCallRequest[] = [];
      const afterP6 = await stagePanelP6Audit(
        p6Cp,
        makeMockTransports(req => {
          p6Calls.push(req);
          if (req.stage.endsWith('_LAYERS_SENDBACK')) {
            return { text: JSON.stringify({ 'violations[0]': 'NONE' }), finish_reason: 'stop' };
          }
          return {
            text: JSON.stringify({
              items: [{ side: 'DEFENDER', point: 'STRONGEST', layers: VALID_LAYERS, named: 'YES', void_ground: 'NO', none_unanswered: 'YES', taken_back: 'NO', passed_over: 'NO', unanswered: 'NO' }],
              unequal_layers: VALID_LAYERS,
              unequal: 'NO',
              outside_layers: VALID_LAYERS,
              outside: 'NO',
              taken_as_given_layers: VALID_LAYERS,
              taken_as_given: 'NO',
              violations: [{ commitment: 1, own_words: 'x', what_it_did: 'y', why_breaks_rule: 'z' }],
            }),
            finish_reason: 'stop',
          };
        }),
      );
      assert.ok(p6Calls.some(c => c.stage.endsWith('_LAYERS_SENDBACK')));
      assert.ok((afterP6.bad_testimony_dashboard?.warnings || []).some(w => w.includes('NOT ENTERED: NO LAYERS')));
      assert.equal(afterP6.panel_judgments[0].phase2_violations?.length || 0, 0, 'Unlayered P6 violation must not be entered');
      // WALL-17702 A.4: P6 with dropped unlayered findings must mark p6Complete=false (NOT_CHECKED), not VIOLATIONS: 0
      assert.equal(afterP6.bad_testimony_dashboard?.phase2_p6_audit_records?.spark?.complete, false, 'P6 complete must be false when findings dropped for missing layers');
      const p6Log = afterP6.enforcer_log.find(e => e.rule === 'P6-VIOLATION-AUDIT');
      assert.equal(p6Log?.cure_status, 'NOT_CHECKED');
    },
  );
});

test('C10-7: Operator page prints readers glm_layers & luna_layers under entries and P2 objection layers (WALL-17550 #6), while judges page Part A is unchanged', () => {
  const dashState: BadTestimonyDashboardState = {
    enabled: true,
    zero_verdict_authority: true,
    prompts_status: 'PART_A_APPROVED_PART_B_PENDING',
    status: 'COMPLETED',
    config: {
      enabled: true,
      readingsEnabled: true,
      concedeByCountEnabled: true,
      acknowledgmentEnabled: true,
      adminModel: 'z-ai/glm-5.3-flashx-legal',
      backupModel: 'moonshotai/luna-v2',
    } as BadTestimonyDashboardState['config'],
    keystone_grants_entries: [],
    admin_step1: null,
    backup_step1: null,
    admin_step1_validation: null,
    backup_step1_validation: null,
    missed_class1_candidates: [],
    step2_skipped_reason: null,
    backup_audit_step2: null,
    backup_audit_flags: [
      {
        step1_idx: 0,
        flag_type: 'QUOTE_NOT_VERBATIM',
        evidence_quote: 'Defender link 1 line in CR1.',
        explanation: 'Checked quote wording.',
        evidence_verified: true,
        layers: VALID_LAYERS,
      },
    ],
    admin_sendback_step2: null,
    admin_sendback_decisions: [],
    admin_sendback_missed_class1_decisions: [],
    admin_step2_validation: null,
    warnings: [],
    final_entries: [],
    sign_offs: [],
    phase2_ledger: [
      {
        num: 1,
        side: 'CHALLENGER',
        round: 'DR1',
        entered_after_round: 2,
        line_pos_in_round: 3,
        link_id: 'C1',
        quote: 'Since he is David fruit and conceived without a man, David line reached his flesh through Mary.',
        class: 'CLASS 1',
        card: {
          l1_verse: 'Matthew 1:18',
          l2_lexicon: { strong: 'G4690', served_gloss_check: 'NOT_AT_ISSUE', served_gloss_snippet: null },
          l3_support: 'Romans 1:3',
          l4_footing: { tagged_l4: true, lower_layers_shown: 2, presupposes_final_answer: true, disputed_ground_used: 'virgin conception' },
          establishment: 'Circular Mary descent footing.',
        },
        status: 'OPEN',
        count: 1,
        laid_in_rounds: ['DR1'],
        laid_quotes: ['Since he is David fruit and conceived without a man, David line reached his flesh through Mary.'],
        glm_layers: VALID_LAYERS,
        luna_layers: VALID_LAYERS,
        stood_no_layers_objection: true,
      },
    ],
    dropped_layer_decisions: [
      {
        after_round: 2,
        phase: 'P2_BACKUP',
        reader: 'LUNA',
        id: 'flags[1]',
        side: 'CHALLENGER',
        round: 'DR1',
        class: 'CLASS 1',
        quote: 'Since he is David fruit and conceived without a man, David line reached his flesh through Mary.',
        step1_idx: 0,
        action: 'INVALID_CLASS',
        mark: 'STANDS: OBJECTION HAD NO LAYERS',
        reason: 'Backup objection lacked valid layers after send-back.',
      },
    ],
    completed_at: new Date().toISOString(),
  };

  const opPage = renderBadTestimonyDashboardTranscriptSection(dashState, [], SYNTH_ROUNDS);
  assert.ok(opPage.includes('**GLM 5.3 reader layers:**'), 'Operator page must print GLM 5.3 layers under entry');
  assert.ok(opPage.includes('**Luna 6 reader layers:**'), 'Operator page must print Luna 6 layers under entry');
  assert.ok(opPage.includes('**STANDS: OBJECTION HAD NO LAYERS**'), 'Operator page must print STANDS mark');
  assert.ok(opPage.includes('### Backup Reader Objections & Layers (1)'), 'Operator page must print P2 objection layers');
  assert.ok(opPage.includes('### Left-Out Layers Decisions (1)'), 'Operator page must print dropped layer decisions');

  // Judges' Part A page MUST NOT print reader layers or dropped layer decisions
  const judgePage = formatDashboardPartABlock(dashState);
  assert.equal(judgePage.includes('GLM 5.3 reader layers'), false);
  assert.equal(judgePage.includes('Luna 6 reader layers'), false);
  assert.equal(judgePage.includes('Left-Out Layers Decisions'), false);
});

test('C10-8 (#5868 Defects 1 & 2): mergeLayersSendBackReply refuses positional overwrite on keyed/subset arrays, and hasValidDecisionLayers rejects NONE/NOT LAID/null/{} placeholders', () => {
  // Defect 1(a): reordered explicit IDs where entries[0] is NONE must NEVER poison entries[0] with entries[1]'s layers
  const origEntries = {
    entries: [
      { side: 'DEFENDER', round: 'CR1', class: 'CLASS 1', quote: 'Q0' },
      { side: 'CHALLENGER', round: 'DR1', class: 'CLASS 1', quote: 'Q1' },
    ],
  };
  const mReordered = mergeLayersSendBackReply(
    origEntries,
    {
      entries: [
        { id: 'entries[1]', layers: VALID_LAYERS },
        { id: 'entries[0]', layers: 'NONE' },
      ],
    },
    ['entries[0]', 'entries[1]'],
  );
  assert.deepEqual(mReordered.filledIds, ['entries[1]']);
  assert.deepEqual(mReordered.stillMissingIds, ['entries[0]']);
  assert.equal((mReordered.mergedObj.entries as Array<{ layers?: unknown }>)[0].layers, undefined);
  assert.deepEqual((mReordered.mergedObj.entries as Array<{ layers?: unknown }>)[1].layers, VALID_LAYERS);

  // Defect 1(b): subset flags keyed by step1_idx must NEVER poison flags[0]
  const origFlags = {
    flags: [
      { step1_idx: 2, flag_type: 'INVALID_CLASS' },
      { step1_idx: 5, flag_type: 'INVALID_CLASS' },
    ],
  };
  const mFlags = mergeLayersSendBackReply(
    origFlags,
    { flags: [{ step1_idx: 5, layers: VALID_LAYERS }] },
    ['flags[0]', 'flags[1]'],
  );
  assert.deepEqual(mFlags.filledIds, ['flags[1]']);
  assert.deepEqual(mFlags.stillMissingIds, ['flags[0]']);
  assert.equal((mFlags.mergedObj.flags as Array<{ layers?: unknown }>)[0].layers, undefined);

  // Defect 1(c): subset Final Oversight decisions keyed by seat+item_id must NEVER poison decisions[0]
  const origOv = {
    decisions: [
      { seat: 'spark', item_id: 'D1', decision: 'APPROVE' },
      { seat: 'sol', item_id: 'D2', decision: 'VETO' },
    ],
  };
  const mOv = mergeLayersSendBackReply(
    origOv,
    { decisions: [{ seat: 'sol', item_id: 'D2', layers: VALID_LAYERS }] },
    ['decisions[0]', 'decisions[1]'],
  );
  assert.deepEqual(mOv.filledIds, ['decisions[1]']);
  assert.deepEqual(mOv.stillMissingIds, ['decisions[0]']);
  assert.equal((mOv.mergedObj.decisions as Array<{ layers?: unknown }>)[0].layers, undefined);

  // Defect 2 + WALL-17702 A.2: hasValidDecisionLayers rejects NONE, NOT LAID, null, N/A, OMITTED, {}, [],
  // bare string links, 1-of-2 links, placeholder link values, and links only for an unshown layer.
  assert.equal(hasValidDecisionLayers({ ...VALID_LAYERS, links: 'NONE', l4: 'NOT LAID' }, true), false);
  assert.equal(hasValidDecisionLayers({ ...VALID_LAYERS, links: {}, l4: 'null' }, true), false);
  assert.equal(hasValidDecisionLayers({ ...VALID_LAYERS, links: [], l4: 'N/A' }, true), false);
  assert.equal(hasValidDecisionLayers({ ...VALID_LAYERS, links: { l1: 'NONE', l2: 'NOT LAID' } }, true), false);
  // W4 4 mandatory A.2 cases:
  const twoShownLayers = {
    l1: VALID_LAYERS.l1,
    l2: 'NOT LAID',
    l3: VALID_LAYERS.l3,
    l4: VALID_LAYERS.l4,
  };
  assert.equal(
    hasValidDecisionLayers({ ...twoShownLayers, links: { l1: 'Romans 1:3 grounds Davidic seed.' } }, true),
    false,
    'A.2 case 1: 1 link of 2 shown layers must fail',
  );
  assert.equal(
    hasValidDecisionLayers({ ...twoShownLayers, links: { l1: 'Romans 1:3 grounds it.', l3: 'NOT LAID' } }, true),
    false,
    'A.2 case 2: link value NOT LAID must fail',
  );
  assert.equal(
    hasValidDecisionLayers({ ...twoShownLayers, links: { l2: 'Link only for unshown layer.' } }, true),
    false,
    'A.2 case 3: link only for layer not laid must fail',
  );
  assert.equal(
    hasValidDecisionLayers({ ...twoShownLayers, links: 'Bare string link must be refused.' }, true),
    false,
    'A.2 case 4: bare string links must fail',
  );
  assert.equal(
    hasValidDecisionLayers(
      { ...twoShownLayers, links: { l1: 'Romans 1:3 grounds it.', l3: 'Acts 2:30 confirms it.' } },
      true,
    ),
    true,
    'Valid object links covering every shown lower layer must pass',
  );
});

test('C10-9 (#5868 Defects 3 & 4): Round 3 yieldToP1Step & buildAtomicFailCheckpoint preserve prior dropped/held records; P5 CLASS 1 NO VERSE fires send-back and records drops/holds + NOT COMPLETE', async () => {
  await withSwitchesAsync(
    {
      READERS_ENFORCERS_LAYERS_RULE_ENABLED: 'true',
      LEFT_OUT_LAYERS_CONSEQUENCE_ENABLED: 'true',
    },
    async () => {
      const priorDropped = {
        after_round: 2 as const,
        phase: 'P1_ADMIN' as const,
        reader: 'GLM' as const,
        id: 'entries[0]',
        side: 'DEFENDER' as const,
        round: 'CR1' as const,
        class: 'CLASS 1' as const,
        quote: 'Prior R2 dropped entry',
        mark: 'NOT ENTERED: NO LAYERS' as const,
      };
      const priorHeld = {
        after_round: 2 as const,
        phase: 'P1_BACKUP' as const,
        reader: 'LUNA' as const,
        id: 'entries[0]',
        side: 'CHALLENGER' as const,
        round: 'DR1' as const,
        class: 'CLASS 1' as const,
        quote: 'Prior R2 held entry',
        mark: 'HELD: SEND-BACK CALL FAILED' as const,
      };
      const existingClass1LedgerEntry = {
        num: 1,
        entered_after_round: 2 as const,
        side: 'CHALLENGER' as const,
        round: 'DR1' as const,
        link_id: 'C1',
        quote: 'Since he is David fruit and conceived without a man, David line reached his flesh through Mary.',
        class: 'CLASS 1' as const,
        card: {
          l1_verse: 'Matthew 1:18',
          l2_lexicon: { strong: 'G4690', served_gloss_check: 'NOT_AT_ISSUE' as const, served_gloss_snippet: null },
          l3_support: 'Romans 1:3',
          l4_footing: { tagged_l4: true, lower_layers_shown: 2, presupposes_final_answer: true, disputed_ground_used: 'virgin' },
          establishment: 'Circular',
        },
        status: 'OPEN' as const,
        count: 1,
        laid_in_rounds: ['DR1' as const],
        laid_quotes: ['Since he is David fruit and conceived without a man, David line reached his flesh through Mary.'],
      };

      const makeR3Cp = () => {
        const cp = makePhase2Cp();
        cp.bad_testimony_dashboard = {
          enabled: true,
          zero_verdict_authority: true,
          prompts_status: 'LIVE',
          status: 'PART_A_ONLY',
          config: cp.request.bad_testimony_dashboard as never,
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
          phase2_ledger: [existingClass1LedgerEntry],
          phase2_reading_notes: [],
          dropped_layer_decisions: [priorDropped],
          held_layer_decisions: [priorHeld],
          completed_at: null,
        };
        return cp;
      };

      // (a) P5 CLASS 1 item with NO VERSE -> MUST fire P5 send-back; when GLM returns NONE, drops update, records P5_RESPONSE + NOT COMPLETE, preserves prior R2 dropped/held!
      const p5Calls: LlmCallRequest[] = [];
      const resP5Drop = await stagePhase2ReadingsStep1(
        makeR3Cp(),
        makeMockTransports(req => {
          p5Calls.push(req);
          if (req.stage === 'BAD_TESTIMONY_P5_R3_GLM_LAYERS_SENDBACK') {
            return { text: JSON.stringify({ 'items[0]': 'NONE' }), finish_reason: 'stop' };
          }
          if (req.stage === 'BAD_TESTIMONY_P5_R3_GLM') {
            return {
              text: JSON.stringify({
                items: [
                  {
                    num: 1,
                    laid_again: 'NO',
                    response: 'WITHDRAWN',
                    why: 'Withdrew in DR3',
                    layers: VALID_NO_VERSE_LAYERS,
                  },
                ],
              }),
              finish_reason: 'stop',
            };
          }
          return {
            text: JSON.stringify({
              items: [
                {
                  num: 1,
                  laid_again: 'NO',
                  response: 'WITHDRAWN',
                  why: 'Withdrew in DR3',
                  layers: VALID_LAYERS,
                },
              ],
            }),
            finish_reason: 'stop',
          };
        }),
        3,
        [],
      );
      assert.ok(p5Calls.some(c => c.stage === 'BAD_TESTIMONY_P5_R3_GLM_LAYERS_SENDBACK'), 'P5 CLASS 1 NO VERSE must trigger send-back');
      assert.equal(resP5Drop.bad_testimony_dashboard?.phase2_ledger[0].status, 'OPEN', 'Unlayered P5 withdrawal must NOT change status');
      assert.equal(resP5Drop.bad_testimony_dashboard?.dropped_layer_decisions?.length, 2, 'Prior R2 dropped + new P5 dropped both preserved');
      assert.equal(resP5Drop.bad_testimony_dashboard?.dropped_layer_decisions?.[1].phase, 'P5_RESPONSE');
      assert.equal(resP5Drop.bad_testimony_dashboard?.dropped_layer_decisions?.[1].mark, 'WITHDRAWAL IGNORED: NO LAYERS');
      assert.equal(resP5Drop.bad_testimony_dashboard?.held_layer_decisions?.length, 1, 'Prior R2 held preserved across yieldToP1Step');
      assert.ok((resP5Drop.bad_testimony_dashboard?.phase2_reading_notes || []).some(n => n.includes('NOT COMPLETE')));

      // (b) buildAtomicFailCheckpoint preserves prior R2 dropped/held when P5 fails
      const resP5Fail = await stagePhase2ReadingsStep1(
        makeR3Cp(),
        makeMockTransports(() => {
          throw new Error('503 P5 down');
        }),
        3,
        [],
      );
      assert.equal(resP5Fail.bad_testimony_dashboard?.dropped_layer_decisions?.length, 1, 'Prior R2 dropped preserved on buildAtomicFailCheckpoint');
      assert.equal(resP5Fail.bad_testimony_dashboard?.held_layer_decisions?.length, 1, 'Prior R2 held preserved on buildAtomicFailCheckpoint');
    },
  );
});

test('C10-10 (#5868 Defect 5a/5b/5c): mergeStep2Decisions preserves REVISE/ACCEPT layers; operator page suppresses stood_without_objection when stood_no_layers_objection=true and prints R2+R3 P2 objection layers', () => {
  // 5a: mergeStep2Decisions preserves dec.layers on REVISE and mc.layers on ACCEPT
  const step1Entry: BadTestimonyValidatedEntry = {
    step1_idx: 0,
    run: 'ODV1-C10',
    side: 'DEFENDER',
    round: 'CR1',
    opened_round: 'CR1',
    quote: 'Defender CR1 quote.',
    class: 'CLASS 3',
    status_at_close: 'OPEN',
    curing_quote: null,
    card: {
      l1_verse: 'Romans 1:3',
      l2_lexicon: { strong: 'G4690', served_gloss_check: 'MISMATCH', served_gloss_snippet: 'seed' },
      l3_support: null,
      l4_footing: { tagged_l4: false, lower_layers_shown: 2, presupposes_final_answer: false, disputed_ground_used: null },
      establishment: 'Lexicon mismatch.',
    },
    reason: 'Lexicon mismatch.',
  };
  const merged = mergeStep2Decisions(
    [step1Entry],
    [
      {
        step1_idx: 0,
        action: 'REVISE',
        updated_entry: { side: 'DEFENDER', round: 'CR1', class: 'CLASS 3', quote: 'Defender CR1 quote.' } as never,
        reason: 'Revised with layers.',
        layers: VALID_LAYERS,
      },
    ],
    [
      {
        flag_id: 'MC1-0',
        action: 'ACCEPT',
        accepted_entry: { side: 'CHALLENGER', round: 'DR1', class: 'CLASS 1', quote: 'Challenger circular quote.' } as never,
        reason: 'Accepted with layers.',
        layers: VALID_LAYERS,
      },
    ],
  );
  assert.deepEqual(merged[0].layers, VALID_LAYERS, '5a: REVISE must preserve dec.layers');
  assert.deepEqual(merged[1].layers, VALID_LAYERS, '5a: ACCEPT must preserve mc.layers');

  // 5b + 5c: operator page suppresses stood_without_objection when stood_no_layers_objection=true, and prints P2 objection layers across R2 + R3
  const r2Flag: BadTestimonyBackupAuditFlag = {
    step1_idx: 0,
    flag_type: 'LEXICON_MATCHES_SHEET',
    reason_code: 'LEXICON_MATCHES_SHEET',
    evidence_quote: 'G4690 sperma',
    explanation: 'R2 objection on G4690.',
    evidence_verified: true,
    layers: VALID_LAYERS,
  };
  const r3Flag: BadTestimonyBackupAuditFlag = {
    step1_idx: 1,
    flag_type: 'INVALID_CLASS',
    reason_code: 'INVALID_CLASS',
    evidence_quote: 'CR3 quote',
    explanation: 'R3 objection on CR3.',
    evidence_verified: true,
    layers: VALID_LAYERS,
  };
  const dashMultiRound: BadTestimonyDashboardState = {
    enabled: true,
    zero_verdict_authority: true,
    prompts_status: 'LIVE',
    status: 'COMPLETED',
    config: { enabled: true, readingsEnabled: true } as never,
    keystone_grants_entries: [],
    admin_step1: null,
    backup_step1: null,
    admin_step1_validation: null,
    backup_step1_validation: null,
    missed_class1_candidates: [],
    step2_skipped_reason: null,
    backup_audit_step2: null,
    backup_audit_flags: [r3Flag],
    admin_sendback_step2: null,
    admin_sendback_decisions: [],
    admin_sendback_missed_class1_decisions: [],
    admin_step2_validation: null,
    final_entries: [],
    warnings: [],
    sign_offs: [],
    phase2_readings_by_round: {
      R2: { after_round: 2, p2_backup_flags: [r2Flag] },
      R3: { after_round: 3, p2_backup_flags: [r3Flag] },
    },
    phase2_ledger: [
      {
        num: 1,
        entered_after_round: 2,
        side: 'DEFENDER',
        round: 'CR1',
        link_id: 'D1',
        quote: 'Defender CR1 quote.',
        class: 'CLASS 3',
        card: step1Entry.card,
        status: 'OPEN',
        count: 1,
        laid_in_rounds: ['CR1'],
        laid_quotes: ['Defender CR1 quote.'],
        stood_without_objection: true,
        stood_no_layers_objection: true,
      },
    ],
    completed_at: new Date().toISOString(),
  };
  const opMd = renderBadTestimonyDashboardTranscriptSection(dashMultiRound, [], SYNTH_ROUNDS);
  assert.ok(opMd.includes('**STANDS: OBJECTION HAD NO LAYERS**'));
  assert.equal(opMd.includes('The second reader was shown it and did not object.'), false, '5b: must suppress contradictory did-not-object note');
  assert.ok(opMd.includes('### Backup Reader Objections & Layers (2)'), '5c: must collect P2 objection layers across R2 + R3');
  assert.ok(opMd.includes('[R2] Objection step1_idx=0'));
  assert.ok(opMd.includes('[R3] Objection step1_idx=1'));
});

test('C10-11 (WALL-17702 A.5, A.6 & E / #5950 P5 & P6 hardening): SIDE NOT READABLE, stray strings skipped, P5 fabricated quote & blank carries refused, P6 invalid side dropped & layerless/free-prose violations blocked', () => {
  // A.5: stray non-object strings are NOT sent back and NOT attributed to DEFENDER; unreadable side prints SIDE NOT READABLE
  const rawWithStrays = {
    entries: [
      'stray string 1 from Luna',
      { side: 'UNKNOWN_GARBAGE', round: 'CR1', class: 'CLASS 1', quote: 'Some quote.' },
      'stray string 2 from Luna',
    ],
  };
  const missingIds = listDecisionsWithoutLayers(rawWithStrays);
  assert.deepEqual(missingIds, ['entries[1]'], 'Stray strings must NOT be sent back');
  const p1Res = applyP1EntriesLayersConsequence(rawWithStrays.entries, {
    afterRound: 4,
    reader: 'LUNA',
    sendBackFailed: false,
  });
  assert.equal(p1Res.keptRawEntries.length, 0);
  assert.equal(p1Res.records.length, 1, 'Stray strings must NOT emit records against DEFENDER');
  assert.equal(p1Res.records[0].side, 'SIDE NOT READABLE');

  // E (#5950 #3 & #4): applyP5ResponseUpdates refuses fabricated prose containing a laid verse ref AND refuses blank/NOT LAID carries
  const openLedger = [
    {
      num: 1,
      side: 'DEFENDER' as const,
      round: 'CR1' as const,
      entered_after_round: 2 as const,
      line_pos_in_round: 1,
      link_id: 'D1',
      quote: 'Defender claim.',
      class: 'CLASS 1' as const,
      card: {
        l1_verse: 'Romans 1:3',
        l2_lexicon: { strong: null, served_gloss_check: 'NOT_AT_ISSUE' as const, served_gloss_snippet: null },
        l3_support: 'Acts 2:30',
        l4_footing: { tagged_l4: true, lower_layers_shown: 2, presupposes_final_answer: true, disputed_ground_used: 'x' },
        establishment: 'Test.',
      },
      status: 'OPEN' as const,
      count: 1,
      laid_in_rounds: ['CR1' as const],
      laid_quotes: ['Defender claim.'],
    },
  ];
  const fabricatedResp = [
    {
      num: 1,
      laid_again: 'NO' as const,
      laid_quote: null,
      response: 'ANSWERED' as const,
      response_quote: 'COMPLETELY FABRICATED QUOTE citing Romans 1:3',
      layers_round: 'CR1',
      carries: 'Romans 1:3 carries the Davidic seed directly.',
      why: 'Test',
    },
  ];
  const afterFab = applyP5ResponseUpdates(openLedger, fabricatedResp, fabricatedResp, 3, SYNTH_ROUNDS);
  assert.equal(afterFab[0].status, 'OPEN', 'Fabricated response_quote must NOT clear OPEN solely via verse ref');
  assert.equal(afterFab[0].count, 1);

  const blankCarriesResp = [
    {
      num: 1,
      laid_again: 'NO' as const,
      laid_quote: null,
      response: 'ANSWERED' as const,
      response_quote: 'Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh',
      layers_round: 'CR1',
      carries: 'NOT LAID',
      why: 'Test',
    },
  ];
  const afterBlankCarries = applyP5ResponseUpdates(openLedger, blankCarriesResp, blankCarriesResp, 3, SYNTH_ROUNDS);
  assert.equal(afterBlankCarries[0].status, 'OPEN', 'NOT LAID carries must NOT clear OPEN');
  assert.equal(afterBlankCarries[0].count, 1);

  // #5978 Defect 2a: bare verse reference ("Romans 1:3" / "Romans 1:3, Acts 2:30") must NOT clear OPEN
  const bareRefResp = [
    {
      num: 1,
      laid_again: 'NO' as const,
      laid_quote: null,
      response: 'ANSWERED' as const,
      response_quote: 'Romans 1:3, Acts 2:30',
      layers_round: 'CR1',
      carries: 'Romans 1:3 and Acts 2:30 carry the claim directly.',
      why: 'Test',
    },
  ];
  const afterBareRef = applyP5ResponseUpdates(openLedger, bareRefResp, bareRefResp, 3, SYNTH_ROUNDS);
  assert.equal(afterBareRef[0].status, 'OPEN', 'Bare verse reference without round quote must NOT clear OPEN');

  // #5978 Defect 2b & 2c: possessive apostrophe in response_quote must NOT break double-quoted verbatim match,
  // and substantive carries starting with "None of..." must NOT be coerced to NONE.
  const apostropheAndNoneProseResp = [
    {
      num: 1,
      laid_again: 'NO' as const,
      laid_quote: null,
      response: 'ANSWERED' as const,
      response_quote: "Defender's reply citing Romans 1:3 \"which was made of the seed of David according to the flesh\"",
      layers_round: 'CR1',
      carries: 'None of the challenger objections defeat Romans 1:3; it carries the claim.',
      why: 'Test',
    },
  ];
  const afterApostrophe = applyP5ResponseUpdates(
    openLedger,
    apostropheAndNoneProseResp,
    apostropheAndNoneProseResp,
    3,
    SYNTH_ROUNDS,
  );
  assert.equal(afterApostrophe[0].status, 'ANSWERED', 'Apostrophe + "None of..." prose carries must pass cleanly');
  assert.equal(afterApostrophe[0].count, 0);

  // #5978 Defect 3a & 3b: hasValidDecisionLayers accepts prose l4/links starting with "No verse..." or "None of...",
  // and requires links.l1 whenever l1 is NO VERSE even when l3 is also shown.
  assert.equal(
    hasValidDecisionLayers(
      {
        l1: 'NO VERSE. [CR2] "I grant that he is of David."',
        l2: 'NOT LAID',
        l3: '[DR1] "Davidic descent is stated in the opening."',
        links: {
          l1: 'No verse was cited by Defender; the quoted [CR2] line carries the narrowing.',
          l3: 'The [DR1] line sets the point being granted.',
        },
        l4: 'No verse was laid; [CR2] and [DR1] prove the narrowing.',
      },
      true,
    ),
    true,
    'Defect 3a: valid prose starting with "No verse..." must pass on l4 and links',
  );
  assert.equal(
    hasValidDecisionLayers(
      {
        ...VALID_LAYERS,
        l4: 'None of the challenger readings survive Romans 1:3 and Acts 2:30.',
      },
      true,
    ),
    true,
    'Defect 3a: valid prose starting with "None of..." must pass on l4',
  );
  assert.equal(
    hasValidDecisionLayers(
      {
        l1: 'NO VERSE. [CR2] "Quote"',
        l2: 'NOT LAID',
        l3: 'Acts 2:30 "fruit of his loins"',
        links: { l3: 'Acts 2:30 confirms it.' },
        l4: 'Stands.',
      },
      true,
    ),
    false,
    'Defect 3b: NO VERSE with l3 shown MUST still require links.l1',
  );
  assert.equal(
    hasValidDecisionLayers(
      {
        l1: 'NO VERSE. [CR2] "Quote"',
        l2: 'NOT LAID',
        l3: 'Acts 2:30 "fruit of his loins"',
        links: { l1: 'The [CR2] quote states the concession.', l3: 'Acts 2:30 confirms it.' },
        l4: 'Stands.',
      },
      true,
    ),
    true,
    'Defect 3b: NO VERSE with l3 shown passes when BOTH links.l1 and links.l3 are present',
  );

  // E (#5950 #5, #6, #7): parseP6AuditReply drops invalid side/point; matchDualP6Violations blocks layers:null (switch ON) and prose-only side misattribution
  const p6Parsed = parseP6AuditReply({
    items: [
      { side: 'UNKNOWN_GARBAGE', point: 'BOGUS_POINT', named: 'YES' },
      { side: 'DEFENDER', point: 'WEAKEST', named: 'YES' },
    ],
    unequal: 'NO',
    outside: 'NO',
    taken_as_given: 'NO',
    violations: [],
  });
  assert.equal(p6Parsed?.items.length, 1, 'Invalid side/point P6 item must be dropped, not defaulted to DEFENDER/WEAKEST');
  assert.equal(p6Parsed?.items[0].side, 'DEFENDER');

  withSwitches(
    { READERS_ENFORCERS_LAYERS_RULE_ENABLED: 'true', LEFT_OUT_LAYERS_CONSEQUENCE_ENABLED: 'true' },
    () => {
      const commitTxt = 'I will apply the exact same standard to both sides in every link.';
      const judgeTxt = 'Weakest link failed to rebut Defender claim.';
      const p6ReplyLayerless = parseP6AuditReply({
        items: [{ side: 'DEFENDER', point: 'WEAKEST', named: 'YES' }],
        unequal: 'YES',
        outside: 'NO',
        taken_as_given: 'NO',
        violations: [
          {
            kind: 'unequal',
            id: 'D1',
            commitment: 1,
            sentence: commitTxt,
            judge_words: judgeTxt,
            why: 'Unequal measure.',
            layers: null,
          },
          {
            kind: 'named',
            id: '',
            commitment: 1,
            sentence: commitTxt,
            judge_words: judgeTxt,
            why: 'Weakest link failed to rebut Defender claim.',
            layers: VALID_LAYERS,
          },
        ],
      });
      const matched = matchDualP6Violations({
        seat: 'spark',
        glm: p6ReplyLayerless,
        luna: p6ReplyLayerless,
        commitmentsText: commitTxt,
        judgeReplyText: judgeTxt,
      });
      assert.equal(matched.length, 0, 'Both layers:null violation and empty-id prose-only Defender violation must be blocked');
    },
  );
});

test('C10-12 (WALL-17702 A.6 & A.4 codeViols): P5 retry send-back failure marks ONLY retry items HELD while initial unlayered items stay NOT ENTERED; P6 codeViols survive p6Complete=false', async () => {
  await withSwitchesAsync(
    {
      READERS_ENFORCERS_LAYERS_RULE_ENABLED: 'true',
      LEFT_OUT_LAYERS_CONSEQUENCE_ENABLED: 'true',
    },
    async () => {
      const makeEntry = (num: number, quote: string) => ({
        num,
        entered_after_round: 2 as const,
        side: 'CHALLENGER' as const,
        round: 'DR1' as const,
        link_id: `C${num}`,
        quote,
        class: 'CLASS 1' as const,
        card: {
          l1_verse: 'Matthew 1:18',
          l2_lexicon: { strong: 'G4690', served_gloss_check: 'NOT_AT_ISSUE' as const, served_gloss_snippet: null },
          l3_support: 'Romans 1:3',
          l4_footing: { tagged_l4: true, lower_layers_shown: 2, presupposes_final_answer: true, disputed_ground_used: 'virgin' },
          establishment: 'Circular',
        },
        status: 'OPEN' as const,
        count: 1,
        laid_in_rounds: ['DR1' as const],
        laid_quotes: [quote],
      });

      const cp = makePhase2Cp();
      cp.bad_testimony_dashboard = {
        enabled: true,
        zero_verdict_authority: true,
        prompts_status: 'LIVE',
        status: 'PART_A_ONLY',
        config: cp.request.bad_testimony_dashboard as never,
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
        phase2_ledger: [makeEntry(1, 'Quote one.'), makeEntry(2, 'Quote two.')],
        phase2_reading_notes: [],
        dropped_layer_decisions: [],
        held_layer_decisions: [],
        completed_at: null,
      };

      const res = await stagePhase2ReadingsStep1(
        cp,
        makeMockTransports(req => {
          // Initial GLM P5 returns ONLY num=1 (missing layers); num=2 is omitted -> triggers retry!
          if (req.stage === 'BAD_TESTIMONY_P5_R3_GLM') {
            return {
              text: JSON.stringify({
                items: [{ num: 1, laid_again: 'NO', response: 'WITHDRAWN', why: 'Withdrew 1' }],
              }),
              finish_reason: 'stop',
            };
          }
          // Initial GLM send-back succeeds and returns NONE for num=1 -> NOT ENTERED / WITHDRAWAL IGNORED
          if (req.stage === 'BAD_TESTIMONY_P5_R3_GLM_LAYERS_SENDBACK') {
            return { text: JSON.stringify({ 'items[0]': 'NONE' }), finish_reason: 'stop' };
          }
          // Retry GLM P5 returns num=2 (missing layers)
          if (req.stage === 'BAD_TESTIMONY_P5_R3_GLM_MISSING') {
            return {
              text: JSON.stringify({
                items: [{ num: 2, laid_again: 'NO', response: 'WITHDRAWN', why: 'Withdrew 2' }],
              }),
              finish_reason: 'stop',
            };
          }
          // Retry GLM send-back FAILS -> ONLY num=2 should be HELD: SEND-BACK CALL FAILED!
          if (req.stage === 'BAD_TESTIMONY_P5_R3_GLM_MISSING_LAYERS_SENDBACK') {
            throw new Error('503 retry layers send-back down');
          }
          // Luna handles both cleanly with valid layers
          return {
            text: JSON.stringify({
              items: [
                { num: 1, laid_again: 'NO', response: 'WITHDRAWN', why: 'Withdrew 1', layers: VALID_LAYERS },
                { num: 2, laid_again: 'NO', response: 'WITHDRAWN', why: 'Withdrew 2', layers: VALID_LAYERS },
              ],
            }),
            finish_reason: 'stop',
          };
        }),
        3,
        [],
      );

      const dropped = res.bad_testimony_dashboard?.dropped_layer_decisions || [];
      const held = res.bad_testimony_dashboard?.held_layer_decisions || [];
      assert.equal(dropped.length, 1, 'Initial-call num=1 must stay dropped (not mislabeled HELD)');
      assert.equal(dropped[0].quote, 'Quote one.');
      assert.equal(dropped[0].mark, 'WITHDRAWAL IGNORED: NO LAYERS');
      assert.equal(held.length, 1, 'ONLY retry-call num=2 must be HELD: SEND-BACK CALL FAILED');
      assert.equal(held[0].quote, 'Quote two.');
      assert.equal(held[0].mark, 'HELD: SEND-BACK CALL FAILED');
    },
  );
});
