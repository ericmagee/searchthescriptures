import assert from 'node:assert/strict';
import test from 'node:test';

import { LAYERS_STRUCTURE_RULE } from '../core/original_words.ts';
import {
  matchDualReaderEntries,
  renderBadTestimonyDashboardTranscriptSection,
  resolveEffectiveCanonicalChecklist,
  type BadTestimonyDashboardState,
  type BadTestimonyEntry,
  type Phase2LedgerEntry,
} from '../core/bad_testimony_dashboard.ts';
import { CHAPTER2_LAYER4_RULE_VERBATIM } from '../core/prompt_rules.ts';
import { createInitialCheckpoint } from '../orchestrator/runner.ts';
import {
  stagePhase2ReadingsStep1,
  stagePhase2ReadingsStep2,
} from '../orchestrator/stages_dashboard.ts';
import { formatDebateMarkdown } from '../orchestrator/stages_persist.ts';
import type {
  DebateCheckpoint,
  LlmCallRequest,
  LlmCallResponse,
  ModelSeatConfig,
  OrchestratorTransports,
} from '../orchestrator/types.ts';

function withSwitches<T>(envPatch: Record<string, string | undefined>, fn: () => T): T {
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

const GLM_VALID_LAYERS = {
  l1: 'Romans 1:3 "Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;"',
  l2: 'G4690 sperma: seed, offspring.',
  l3: 'Acts 2:30 "that of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne;"',
  links: {
    l1: 'l1 names the seed of David according to the flesh.',
    l2: 'l2 defines sperma as seed or offspring.',
    l3: 'l3 joins fruit of loins according to the flesh.',
  },
  l4: 'GLM reader layer decision.',
};

const LUNA_VALID_LAYERS = {
  l1: 'Matthew 1:20 "Joseph, thou son of David, fear not to take unto thee Mary thy wife:"',
  l2: 'G1135 gyne: a woman, specially a wife.',
  l3: 'Luke 2:48 "thy father and I have sought thee sorrowing."',
  links: {
    l1: 'l1 names Joseph son of David and Mary thy wife.',
    l2: 'l2 defines gyne as wife.',
    l3: 'l3 shows Mary calling Joseph thy father.',
  },
  l4: 'Luna reader layer decision.',
};

const JOIN_ROUNDS: Record<string, string> = {
  CR1: [
    '## LINK 1: Davidic seed through Joseph',
    '[L1] Romans 1:3 "Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;"',
    '[L4] Because the seed passed through Joseph in natural union, Christ descended from David through Joseph as biological father in CR1.',
    '',
    '## LINK 2: Mary called wife',
    '[L1] Matthew 1:20 "Joseph, thou son of David, fear not to take unto thee Mary thy wife:"',
    '[L4] Because Mary was already espoused as wife before the household taking, their conjugal union preceded the public ceremony in CR1.',
    '',
    '## KEYSTONE',
    '[L4] Joseph was the biological father of Christ.',
  ].join('\n'),
  CR2: [
    '## LINK 1: Davidic seed through Joseph',
    '[L4] Defender link 1 restatement in CR2.',
  ].join('\n'),
  CR3: [
    '## LINK 1: Davidic seed through Joseph',
    '[L4] Defender link 1 later restatement in CR3.',
  ].join('\n'),
  DR1: [
    'DECLARED CHAIN:',
    '1. Mary conceived without a man.',
    '2. Mary Davidic flesh line.',
    '',
    '## LINK 1 (C1): Mary conceived without a man',
    '[L1] Matthew 1:18 "she was found with child of the Holy Ghost."',
    '[L4] Since he is David fruit and conceived without any human father, the Davidic line reached his flesh through Mary alone in DR1.',
    '',
    '## LINK 2 (C2): Mary Davidic flesh line',
    '[L1] Luke 1:35 "that holy thing which shall be born of thee shall be called the Son of God."',
    '[L4] Since the angel named the child holy before any union, the mother alone carried the royal flesh in DR1.',
    '',
    '## KEYSTONE',
    'No, Christ had no biological father.',
  ].join('\n'),
  DR2: [
    '## LINK 1 (C1): Mary conceived without a man',
    '[L4] Challenger link 1 restatement in DR2.',
  ].join('\n'),
  DR3: [
    '## LINK 1 (C1): Mary conceived without a man',
    '[L1] Matthew 1:18 "she was found with child of the Holy Ghost."',
    '[L4] Since he is David fruit and conceived without any human father, the Davidic line reached his flesh through Mary alone in DR1.',
    '[L4] Challenger link 1 later restatement in DR3.',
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
        {
          book: 'Matthew',
          chapter: 1,
          verse: 20,
          text: 'But while he thought on these things, behold, the angel of the Lord appeared unto him in a dream, saying, Joseph, thou son of David, fear not to take unto thee Mary thy wife: for that which is conceived in her is of the Holy Ghost.',
        },
        {
          book: 'Luke',
          chapter: 2,
          verse: 48,
          text: 'And when they saw him, they were amazed: and his mother said unto him, Son, why hast thou thus dealt with us? behold, thy father and I have sought thee sorrowing.',
        },
      ],
      readOriginalWords: async () => [],
      readLexiconWords: async () => [],
      readRegradeSource: async () => null,
      recordDebateRow: async () => ({ debate_id: 922, ok: true, recorded: true, id: 922 }),
      recordDebateRowTokens: async () => ({ run_cost_usd: 0.1 }),
      recordDebateJudgment: async () => ({ recorded: true, truncated: false, operation: 'inserted' }),
      recordPanelSubstitution: async () => ({ ok: true }),
      recordPanelAlternates: async () => ({ ok: true }),
      recordEnforcerLog: async () => ({ ok: true }),
      deriveDebateOutcome: async () => ({ panel_verdict: 'HELD', outcome: 'DEFENDER WINS', written: true }),
      recordReplayJudgments: async () => {},
    },
    drive: {
      createTextFile: async () => ({ fileId: 'drv-c122', name: 'Debate.md' }),
    },
  };
}

function makePhase2Cp(): DebateCheckpoint {
  const catalog = makeCatalog();
  const base = createInitialCheckpoint({
    topic: 'Did Christ have a biological father?',
    defender: { engine: 'claude', profile: 'plain' },
    challenger: { engine: 'opus', profile: 'plain' },
    run_token: 'ODV1-P122-JOIN',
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
    rounds: { ...JOIN_ROUNDS },
    l2_sheets: {
      D2: '[L2] LEXICAL LIST:\nG4690 sperma: seed, offspring.\nG1135 gyne: a woman, specially a wife.',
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

function mkEntry(
  overrides: Partial<BadTestimonyEntry> & {
    side: 'DEFENDER' | 'CHALLENGER';
    round: 'CR1' | 'CR2' | 'CR3' | 'CR4' | 'DR1' | 'DR2' | 'DR3' | 'DR4';
    quote: string;
    class: 'CLASS 1' | 'CLASS 2' | 'CLASS 3' | 'CLASS 4';
  },
): BadTestimonyEntry {
  return {
    run: 'ODV1-P122-JOIN',
    opened_round: overrides.round,
    status_at_close: 'OPEN',
    curing_quote: null,
    card: {
      l1_verse: 'Romans 1:3',
      l2_lexicon: {
        strong: 'G4690',
        served_gloss_check: 'NOT_AT_ISSUE',
        served_gloss_snippet: null,
      },
      l3_support: 'Acts 2:30',
      l4_footing: {
        tagged_l4: true,
        lower_layers_shown: 2,
        presupposes_final_answer: true,
        disputed_ground_used: '[DR1] disputed premise',
      },
      establishment: `${overrides.side} ${overrides.round} ${overrides.class} establishment.`,
    },
    reason: `${overrides.side} ${overrides.round} ${overrides.class} reason.`,
    ...overrides,
  };
}

test('W3-F1(a): stages_dashboard.ts:3196 excludes P2-held entries from glmBlindStep1 when Commit 9 + Commit 10 are both ON (DEFENDER & CHALLENGER)', async () => {
  await withSwitchesAsync(
    {
      READERS_ENFORCERS_LAYERS_RULE_ENABLED: 'true',
      LEFT_OUT_LAYERS_CONSEQUENCE_ENABLED: 'true',
      DUAL_READER_CROSS_ROUND_AGREEMENT_ENABLED: 'true',
    },
    async () => {
      const cases: Array<{
        side: 'DEFENDER' | 'CHALLENGER';
        round: 'CR1' | 'DR1';
        heldQuote: string;
        secondQuote: string;
        disputedGround1: string;
        disputedGround2: string;
      }> = [
        {
          side: 'DEFENDER',
          round: 'CR1',
          heldQuote:
            'Because the seed passed through Joseph in natural union, Christ descended from David through Joseph as biological father in CR1.',
          secondQuote:
            'Because Mary was already espoused as wife before the household taking, their conjugal union preceded the public ceremony in CR1.',
          disputedGround1: '[CR1] natural union',
          disputedGround2: '[CR1] conjugal union',
        },
        {
          side: 'CHALLENGER',
          round: 'DR1',
          heldQuote:
            'Since he is David fruit and conceived without any human father, the Davidic line reached his flesh through Mary alone in DR1.',
          secondQuote:
            'Since the angel named the child holy before any union, the mother alone carried the royal flesh in DR1.',
          disputedGround1: '[DR1] conceived without any human father',
          disputedGround2: '[DR1] before any union',
        },
      ];

      for (const c of cases) {
        const cp = makePhase2Cp();
        const rawHeldEntry = {
          run: 'ODV1-P122-JOIN',
          side: c.side,
          round: c.round,
          opened_round: c.round,
          quote: c.heldQuote,
          class: 'CLASS 1',
          status_at_close: 'OPEN',
          curing_quote: null,
          card: {
            l1_verse: 'Romans 1:3',
            l2_lexicon: { strong: 'G4690', served_gloss_check: 'NOT_AT_ISSUE', served_gloss_snippet: null },
            l3_support: 'Acts 2:30',
            l4_footing: {
              tagged_l4: true,
              lower_layers_shown: 2,
              presupposes_final_answer: true,
              disputed_ground_used: c.disputedGround1,
            },
            establishment: 'Circular step in Link 1.',
          },
          reason: 'Circular step.',
          layers: GLM_VALID_LAYERS,
        };
        const rawSecondEntry = {
          ...rawHeldEntry,
          quote: c.secondQuote,
          card: {
            ...rawHeldEntry.card,
            l4_footing: {
              ...rawHeldEntry.card.l4_footing,
              disputed_ground_used: c.disputedGround2,
            },
            establishment: 'Second step in Link 2.',
          },
          reason: 'Second step.',
        };

        const transports = makeMockTransports(req => {
          // P1 blind reading: BOTH GLM and Luna find rawHeldEntry; GLM also finds rawSecondEntry (so P3 runs)
          if (req.stage === 'BAD_TESTIMONY_P1_R2_GLM') {
            return {
              text: JSON.stringify({ entries: [rawHeldEntry, rawSecondEntry] }),
              finish_reason: 'stop',
            };
          }
          if (req.stage === 'BAD_TESTIMONY_P1_R2_LUNA') {
            return {
              text: JSON.stringify({
                entries: [{ ...rawHeldEntry, layers: LUNA_VALID_LAYERS }],
              }),
              finish_reason: 'stop',
            };
          }
          // P2 backup audit: Luna flags step1_idx 0 WITHOUT layers (triggers send-back) AND step1_idx 1 WITH layers (keeps P3 active)
          if (req.stage === 'BAD_TESTIMONY_P2_R2_LUNA') {
            return {
              text: JSON.stringify({
                flags: [
                  {
                    step1_idx: 0,
                    flag_type: 'FLAG_FALSE_POSITIVE',
                    reason_code: 'NOT_CIRCULAR',
                    evidence_quote: c.heldQuote,
                    explanation: 'Backup objection without layers on entry 0.',
                  },
                  {
                    step1_idx: 1,
                    flag_type: 'FLAG_CLASS_OR_CURE',
                    reason_code: 'WRONG_CLASS',
                    evidence_quote: c.secondQuote,
                    explanation: 'Backup objection with layers on entry 1.',
                    layers: LUNA_VALID_LAYERS,
                  },
                ],
              }),
              finish_reason: 'stop',
            };
          }
          // P2 layers send-back FAILS -> entry 0 is held in held_layer_decisions (`phase: 'P2_BACKUP', step1_idx: 0`)
          if (req.stage === 'BAD_TESTIMONY_P2_R2_LUNA_LAYERS_SENDBACK') {
            throw new Error('simulated P2 layers send-back failure');
          }
          // P3 admin send-back: GLM keeps entry 1 with valid layers
          if (req.stage === 'BAD_TESTIMONY_P3_R2_GLM') {
            return {
              text: JSON.stringify({
                decisions: [
                  {
                    step1_idx: 1,
                    action: 'KEEP',
                    rationale: 'Second entry stands.',
                    layers: GLM_VALID_LAYERS,
                  },
                ],
                missed_class1_decisions: [],
              }),
              finish_reason: 'stop',
            };
          }
          throw new Error(`Unexpected stage in W3-F1(a): ${req.stage}`);
        });

        const afterP1 = await stagePhase2ReadingsStep1(cp, transports, 2, []);
        assert.equal(afterP1.bad_testimony_dashboard?.phase2_pending_step?.step2_sub_phase, 'P2');

        const afterP2 = await stagePhase2ReadingsStep2(afterP1, transports, 2, []);
        assert.equal(
          afterP2.bad_testimony_dashboard?.phase2_pending_step?.step2_sub_phase,
          'P3',
          `${c.side}: P2 must yield to P3 because entry 1 has a verified layered flag`,
        );
        const heldP2 = (afterP2.bad_testimony_dashboard?.held_layer_decisions || []).filter(
          h => h.phase === 'P2_BACKUP' && h.step1_idx === 0,
        );
        assert.equal(
          heldP2.length,
          1,
          `${c.side}: failed P2 layers send-back must record step1_idx 0 in held_layer_decisions`,
        );

        const afterP3 = await stagePhase2ReadingsStep2(afterP2, transports, 2, []);
        const ledger = afterP3.bad_testimony_dashboard?.phase2_ledger || [];
        const heldLedgerRows = ledger.filter(e => e.side === c.side && e.quote === c.heldQuote);

        // Because stages_dashboard.ts:3196 strips p2HeldIdxsP3 from glmBlindStep1 too, Commit 9 Pass 2
        // MUST NOT resurrect the P2-held admin entry into OPEN (count 1) via dual-solo agreement.
        assert.equal(
          heldLedgerRows.some(e => e.status === 'OPEN' || e.count > 0),
          false,
          `${c.side}: P2-held entry must NOT be resurrected as OPEN/count>0 through glmBlindStep1 in P3`,
        );
        assert.equal(
          heldLedgerRows.length,
          1,
          `${c.side}: only Luna's unmatched blind entry should remain as DISPUTED/ENTRY_MISMATCH`,
        );
        assert.equal(heldLedgerRows[0].status, 'DISPUTED');
        assert.equal(heldLedgerRows[0].dispute_kind, 'ENTRY_MISMATCH');
        assert.equal(heldLedgerRows[0].glm_reading, 'NOT ENTERED');
      }
    },
  );
});

test('W3-F1(b): bad_testimony_dashboard.ts carries glm_layers and luna_layers onto cross-round repaired entries when Commit 9 + Commit 10 are both ON (DEFENDER & CHALLENGER)', () => {
  withSwitches(
    {
      READERS_ENFORCERS_LAYERS_RULE_ENABLED: 'true',
      LEFT_OUT_LAYERS_CONSEQUENCE_ENABLED: 'true',
      DUAL_READER_CROSS_ROUND_AGREEMENT_ENABLED: 'true',
    },
    () => {
      const checklist = resolveEffectiveCanonicalChecklist(JOIN_ROUNDS, undefined);
      const sides: Array<{
        side: 'DEFENDER' | 'CHALLENGER';
        r1: 'CR1' | 'DR1';
        r3: 'CR3' | 'DR3';
        r1Quote: string;
        r3Quote: string;
      }> = [
        {
          side: 'DEFENDER',
          r1: 'CR1',
          r3: 'CR3',
          r1Quote:
            'Because the seed passed through Joseph in natural union, Christ descended from David through Joseph as biological father in CR1.',
          r3Quote: 'Defender link 1 later restatement in CR3.',
        },
        {
          side: 'CHALLENGER',
          r1: 'DR1',
          r3: 'DR3',
          r1Quote:
            'Since he is David fruit and conceived without any human father, the Davidic line reached his flesh through Mary alone in DR1.',
          r3Quote: 'Challenger link 1 later restatement in DR3.',
        },
      ];

      for (const s of sides) {
        // Direction 1 (line 7535): Round 2 Luna-solo mismatch -> Round 3 GLM cross-round repairs it & attaches glm_layers
        const r2LunaSolo = matchDualReaderEntries(
          [],
          [mkEntry({ side: s.side, round: s.r1, quote: s.r1Quote, class: 'CLASS 1', layers: LUNA_VALID_LAYERS })],
          [],
          2,
          JOIN_ROUNDS,
          checklist,
        );
        assert.equal(r2LunaSolo.length, 1);
        assert.equal(r2LunaSolo[0].status, 'DISPUTED');
        assert.equal(r2LunaSolo[0].glm_layers, undefined);
        assert.deepEqual(r2LunaSolo[0].luna_layers, LUNA_VALID_LAYERS);

        const r3GlmRepaired = matchDualReaderEntries(
          [mkEntry({ side: s.side, round: s.r3, quote: s.r3Quote, class: 'CLASS 1', layers: GLM_VALID_LAYERS })],
          [],
          r2LunaSolo,
          3,
          JOIN_ROUNDS,
          checklist,
        );
        assert.equal(r3GlmRepaired.length, 1);
        assert.equal(r3GlmRepaired[0].status, 'OPEN');
        assert.equal(r3GlmRepaired[0].count, 1);
        assert.deepEqual(
          r3GlmRepaired[0].glm_layers,
          GLM_VALID_LAYERS,
          `${s.side}: cross-round GLM repair of prior Luna-solo mismatch must copy g.layers onto glm_layers`,
        );
        assert.deepEqual(r3GlmRepaired[0].luna_layers, LUNA_VALID_LAYERS);

        // Direction 2 (line 7772): Round 2 GLM-solo mismatch -> Round 3 Luna cross-round repairs it & attaches luna_layers
        const r2GlmSolo = matchDualReaderEntries(
          [mkEntry({ side: s.side, round: s.r1, quote: s.r1Quote, class: 'CLASS 1', layers: GLM_VALID_LAYERS })],
          [],
          [],
          2,
          JOIN_ROUNDS,
          checklist,
        );
        assert.equal(r2GlmSolo.length, 1);
        assert.equal(r2GlmSolo[0].status, 'DISPUTED');
        assert.deepEqual(r2GlmSolo[0].glm_layers, GLM_VALID_LAYERS);
        assert.equal(r2GlmSolo[0].luna_layers, undefined);

        const r3LunaRepaired = matchDualReaderEntries(
          [],
          [mkEntry({ side: s.side, round: s.r3, quote: s.r3Quote, class: 'CLASS 1', layers: LUNA_VALID_LAYERS })],
          r2GlmSolo,
          3,
          JOIN_ROUNDS,
          checklist,
        );
        assert.equal(r3LunaRepaired.length, 1);
        assert.equal(r3LunaRepaired[0].status, 'OPEN');
        assert.equal(r3LunaRepaired[0].count, 1);
        assert.deepEqual(r3LunaRepaired[0].glm_layers, GLM_VALID_LAYERS);
        assert.deepEqual(
          r3LunaRepaired[0].luna_layers,
          LUNA_VALID_LAYERS,
          `${s.side}: cross-round Luna repair of prior GLM-solo mismatch must copy l.layers onto luna_layers`,
        );

        // Verify operator transcript section prints BOTH carried reader layers on each repaired entry
        for (const repaired of [r3GlmRepaired, r3LunaRepaired] as Phase2LedgerEntry[][]) {
          const dashState = {
            enabled: true,
            status: 'COMPLETED',
            config: { enabled: true, readingsEnabled: true, concedeByCountEnabled: true },
            keystone_grants_entries: [],
            missed_class1_candidates: [],
            backup_audit_flags: [],
            admin_sendback_decisions: [],
            admin_sendback_missed_class1_decisions: [],
            final_entries: [],
            sign_offs: [],
            phase2_ledger: repaired,
            warnings: [],
          } as unknown as BadTestimonyDashboardState;
          const opMd = renderBadTestimonyDashboardTranscriptSection(dashState, [], JOIN_ROUNDS);
          assert.ok(opMd.includes('**GLM reader layers:**'), `${s.side}: operator page must render GLM reader layers`);
          assert.ok(opMd.includes('**Luna reader layers:**'), `${s.side}: operator page must render Luna reader layers`);
        }
      }
    },
  );
});

test('WALL-17841 #2: formatDebateMarkdown transcript guide line 846 follows commit12GroundADraft5Enabled (OFF = live d22cc7e2e, ON = Commit 12) while line 832 stays Commit 11 active', () => {
  const cp = makePhase2Cp();
  const liveOffLine =
    '- **UNFOOTED_L4 and unanswered pressed witnesses.** A link is graded UNFOOTED_L4 (and counts as a failed link) when it asserts a conclusion with no layer footing or fewer than two lower layers exhibited, or when a witness carried under PRESSED WITH: beside a numbered premise on the opposing list goes unanswered. Only a verse under PRESSED WITH: counts as a pressed witness; an incidental verse on a "cited in" line or mentioned in prose is not a witness and leaving it unanswered does not count.';
  const commit12OnLine =
    `- **UNFOOTED_L4 and unanswered pressed witnesses.** A link is graded UNFOOTED_L4 (and counts as a failed link) when its [L4] fails the Chapter 2 rule ("${CHAPTER2_LAYER4_RULE_VERBATIM}") or rests on circular footing, or when a witness carried under PRESSED WITH: beside a numbered premise on the opposing list goes unanswered. Only a verse under PRESSED WITH: counts as a pressed witness; an incidental verse on a "cited in" line or mentioned in prose is not a witness and leaving it unanswered does not count.`;
  const commit11Line832 = `- **[L4] Inference:** ${CHAPTER2_LAYER4_RULE_VERBATIM}`;

  withSwitches({ COMMIT12_GROUND_A_DRAFT5_ENABLED: undefined, LAYERS_DATA_INTEGRITY_ENABLED: undefined }, () => {
    const mdOff = formatDebateMarkdown(cp);
    assert.ok(mdOff.includes(commit11Line832), 'Switch OFF: line 832 Commit 11 book definition must remain active');
    assert.ok(mdOff.includes(liveOffLine), 'Switch OFF: line 846 must match exact live d22cc7e2e wording');
    assert.equal(mdOff.includes(commit12OnLine), false, 'Switch OFF: line 846 must NOT print Commit 12 wording');
  });

  withSwitches({ COMMIT12_GROUND_A_DRAFT5_ENABLED: 'true', LAYERS_DATA_INTEGRITY_ENABLED: undefined }, () => {
    const mdOn = formatDebateMarkdown(cp);
    assert.ok(mdOn.includes(commit11Line832), 'Switch ON: line 832 Commit 11 book definition must remain active');
    assert.ok(mdOn.includes(commit12OnLine), 'Switch ON: line 846 must print Commit 12 Draft 5 wording');
    assert.equal(mdOn.includes(liveOffLine), false, 'Switch ON: line 846 must NOT print old live wording');
  });

  // Data integrity: both lines say that no layer is skipped, before the rule of Chapter 2.
  withSwitches({ COMMIT12_GROUND_A_DRAFT5_ENABLED: 'true', FOUR_LAYERS_REQUIRED_ENABLED: 'true', LAYERS_DATA_INTEGRITY_ENABLED: 'true' }, () => {
    const md = formatDebateMarkdown(cp);
    const both = `${LAYERS_STRUCTURE_RULE} ${CHAPTER2_LAYER4_RULE_VERBATIM}`;
    assert.ok(md.includes(`- **[L4] Inference:** ${both}`));
    assert.ok(md.includes(`fails the Chapter 2 rule ("${both}")`));
  });
});
