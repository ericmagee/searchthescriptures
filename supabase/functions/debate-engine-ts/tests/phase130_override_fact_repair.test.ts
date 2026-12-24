import test from 'node:test';
import assert from 'node:assert/strict';

import {
  applyEnforcerOverrideFactConsequence,
  computePhase2ConcedeCounts,
  extractExpectedKeystoneFacts,
  judgesWeighFirstOverrideEnabled,
  normalizeOverrideFact,
  OVERRIDE_DOES_NOT_STATE_FACT_LABEL,
  OVERRIDE_GROUND_NOT_SHOWN_LABEL,
  OVERRIDE_KEYSTONE_DRAFT2_RULE,
  OVERRIDE_KEYSTONE_FACT_FIRST_ASK,
  OVERRIDE_KEYSTONE_TWO_FACTS_RULE,
  OVERRIDE_SENDBACK_FAILED_LABEL,
  OVERRIDE_V2_DRAFT2_RULE,
  OVERRIDE_V2_REPLY_FORM_FIELDS,
  overrideFactMatchesEntryFacts,
  overrideKeystoneFactEnabled,
  PHASE2_B3_LEGACY_KEYSTONE_OVERRIDE_SENTENCE,
  renderBadTestimonyDashboardTranscriptSection,
  stampJudgeOverrideMissingFactNotices,
  validateConcedeAnswersVsAcknowledgment,
  WEIGH_FIRST_DRAFT7_RULE,
  type BadTestimonyDashboardState,
} from '../core/bad_testimony_dashboard.ts';
import {
  deriveSeatOutcome,
  parseConcedeAnswersArray,
  renderLedgerMarkdown,
  type CanonicalChecklist,
  type EnteredConcededLinkRef,
  type FourLayers,
  type JudgeConcedeAnswer,
  type VerdictLedger,
} from '../core/verdict_ledger.ts';
import {
  buildCentralEnforcerMessages,
  buildFinalOversightMessages,
  buildKeystoneOverrideMissingFactSendBackLine,
  buildPhase2B3RuleText,
  buildPhase2JudgeCall2UserPrompt,
  buildVerdictLedgerJudgeMessages,
  formatPhase2ConcedeDefectLine,
} from '../prompts/panel_prompts.ts';
import {
  runWaveBjStep2RetryInFreshStep,
  stageEnforcers,
  stageSendbackRereadGate,
} from '../orchestrator/stages_panel.ts';
import { createInitialCheckpoint } from '../orchestrator/runner.ts';
import type { DebateCheckpoint, LlmCallRequest, LlmCallResponse, OrchestratorTransports } from '../orchestrator/types.ts';

function withEnv(vars: Record<string, string | undefined>, fn: () => void | Promise<void>): void | Promise<void> {
  const prev: Record<string, string | undefined> = {};
  for (const k of Object.keys(vars)) {
    prev[k] = process.env[k];
    if (vars[k] === undefined) delete process.env[k];
    else process.env[k] = vars[k];
  }
  const restore = () => {
    for (const k of Object.keys(vars)) {
      if (prev[k] === undefined) delete process.env[k];
      else process.env[k] = prev[k];
    }
  };
  try {
    const res = fn();
    if (res && typeof (res as Promise<void>).then === 'function') {
      return (res as Promise<void>).finally(restore);
    }
    restore();
    return res;
  } catch (err) {
    restore();
    throw err;
  }
}

const VALID_LAYERS: FourLayers = {
  l1: 'Acts 2:30 "of the fruit of his loins, according to the flesh"',
  l2: 'osphys (G3751) loins',
  l3: 'Romans 1:3 "made of the seed of David according to the flesh"',
  links: {
    l1: 'Acts 2:30 names the fruit of David\'s loins according to the flesh.',
    l2: 'osphys names procreative loins.',
    l3: 'Romans 1:3 repeats seed of David according to the flesh.',
  },
  l4: 'Both Acts 2:30 and Romans 1:3 hold the Davidic flesh line as laid in the record.',
};

const VALID_LAYERS_DEF: FourLayers = {
  l1: 'Matthew 1:20 "that which is conceived in her is of the Holy Ghost"',
  l2: 'gennao (G1080) begotten',
  l3: 'Luke 1:35 "The Holy Ghost shall come upon thee"',
  links: {
    l1: 'Matthew 1:20 names the conception of the Holy Ghost.',
    l2: 'gennao is the verb used at Matthew 1:20.',
    l3: 'Luke 1:35 names the Spirit coming upon Mary.',
  },
  l4: 'Matthew 1:20 and Luke 1:35 both appear in the record for this keystone step.',
};

function makeChecklist(): CanonicalChecklist {
  return {
    defender_links: [
      { id: 'D1', side: 'DEFENDER', num: 1, claim: 'Seed of David according to the flesh', is_keystone: false },
      { id: 'D2', side: 'DEFENDER', num: 2, claim: 'Joseph is the named Davidic father', is_keystone: true },
    ],
    challenger_links: [
      { id: 'C1', side: 'CHALLENGER', num: 1, claim: 'Conceived of the Holy Ghost', is_keystone: false },
      { id: 'CK', side: 'CHALLENGER', num: 2, claim: 'Christ had no human biological father', is_keystone: true },
    ],
    pressed_verses: [],
    collisions: [],
  };
}

function makeCleanLedger(concedeAnswers?: JudgeConcedeAnswer[]): VerdictLedger {
  return {
    links: [
      { id: 'D1', side: 'DEFENDER', status: 'STANDS', layers: VALID_LAYERS },
      { id: 'D2', side: 'DEFENDER', status: 'STANDS', layers: VALID_LAYERS },
      { id: 'C1', side: 'CHALLENGER', status: 'STANDS', layers: VALID_LAYERS_DEF },
      { id: 'CK', side: 'CHALLENGER', status: 'STANDS', layers: VALID_LAYERS_DEF },
    ],
    answer_checks: [],
    collisions: [],
    ...(concedeAnswers ? { concede_answers: concedeAnswers } : {}),
  };
}

function makeOrder7State(side: 'DEFENDER' | 'CHALLENGER', keystoneId: string, facts: string[]): BadTestimonyDashboardState {
  const lineText =
    side === 'CHALLENGER'
      ? '[DR2] We affirm Acts 2:30 that Christ is of the fruit of David\'s loins according to the flesh.'
      : '[CR2] We affirm Matthew 1:20 that the child conceived in Mary is of the Holy Ghost.';
  const entered: EnteredConcededLinkRef = {
    side,
    id: keystoneId,
    source: 'KEYSTONE_SELF_CONCEDE',
    page_line_nums: [2],
    facts,
  };
  return {
    enabled: true,
    status: 'COMPLETED',
    config: {
      enabled: true,
      partAEnabled: true,
      partBEnabled: true,
      statementEnabled: true,
      enforceSignOffRetry: false,
      acknowledgmentEnabled: true,
      statementHeldAgainstGradesEnabled: false,
      violationStatementsEnabled: false,
      readingsEnabled: true,
      concedeByCountEnabled: true,
      debatersEntriesEnabled: false,
      studentViewEnabled: false,
      order7KeystoneConcedeEnabled: true,
      order7LayersEnforcementEnabled: true,
    } as BadTestimonyDashboardState['config'],
    keystone_grants_entries: [
      {
        entry_id: side === 'DEFENDER' ? 'BT-K-DEFENDER' : 'BT-K-CHALLENGER',
        side,
        keystone_num: 1,
        keystone_id: keystoneId,
        keystone_round: side === 'DEFENDER' ? 'CR1' : 'DR1',
        keystone_line: side === 'DEFENDER' ? 'Joseph is the named Davidic father.' : 'Christ had no human biological father.',
        grants: [{ num: 2, round: side === 'DEFENDER' ? 'CR2' : 'DR2', quote: lineText }],
        other_side_called_grants: [],
        later_restated_keystone_lines: [],
        opponent_contradiction_charges: [],
        other_link_charges: [],
      },
    ],
    admin_step1: null,
    backup_step1: null,
    admin_step1_validation: null,
    backup_step1_validation: null,
    missed_class1_candidates: [],
    backup_audit_step2: null,
    backup_audit_flags: [],
    admin_sendback_step2: null,
    admin_sendback_decisions: [],
    admin_sendback_missed_class1_decisions: [],
    admin_step2_validation: null,
    final_entries: [],
    warnings: [],
    sign_offs: [],
    phase2_ledger: [],
    phase2_entered_conceded: [entered],
    order7_keystone: {
      [side]: {
        side,
        keystone_id: keystoneId,
        line_facts: facts,
        status: 'COMPLETED',
        terra_c_status: 'OK',
        terra_d_status: 'OK',
        keystone_verified: true,
        joined_lines: [
          {
            side,
            keystone_id: keystoneId,
            line_num: 2,
            round: side === 'DEFENDER' ? 'CR2' : 'DR2',
            line: lineText,
            row_ref: side === 'CHALLENGER' ? 'Acts 2:30' : 'Matthew 1:20',
            facts,
            terra_c_fact: facts[0] || '',
            terra_d_fact: facts[facts.length - 1] || facts[0] || '',
            terra_c_layers: { l1: 'Acts 2:30', l2: 'NOT LAID', l3: 'Romans 1:3', l4: 'Joins.' },
            terra_d_layers: { l1: 'Acts 2:30', l2: 'NOT LAID', l3: 'Romans 1:3', l4: 'Joins.' },
          },
        ],
        disputed_lines: [],
      },
    },
    completed_at: '2026-12-24T00:00:00.000Z',
  };
}

function makeMockTransports(handler: (req: LlmCallRequest) => string): OrchestratorTransports {
  const mockVerses = [
    {
      book: 'Acts',
      chapter: 2,
      verse: 30,
      text: 'Therefore being a prophet, and knowing that God had sworn with an oath to him, that of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne;',
    },
    {
      book: 'Romans',
      chapter: 1,
      verse: 3,
      text: 'Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;',
    },
    {
      book: 'Matthew',
      chapter: 1,
      verse: 20,
      text: 'But while he thought on these things, behold, the angel of the Lord appeared unto him in a dream, saying, Joseph, thou son of David, fear not to take unto thee Mary thy wife: for that which is conceived in her is of the Holy Ghost.',
    },
    {
      book: 'Luke',
      chapter: 1,
      verse: 35,
      text: 'And the angel answered and said unto her, The Holy Ghost shall come upon thee, and the power of the Highest shall overshadow thee: therefore also that holy thing which shall be born of thee shall be called the Son of God.',
    },
  ];
  return {
    llm: {
      call: async (req: LlmCallRequest): Promise<LlmCallResponse> => ({
        text: handler(req),
        prompt_tokens: 100,
        completion_tokens: 50,
        cached_tokens: 0,
        call_cost: 0.001,
        elapsed_ms: 10,
        finish_reason: 'stop',
      }),
    },
    db: {
      readVersesByRefs: async () => mockVerses,
    } as unknown as OrchestratorTransports['db'],
  } as unknown as OrchestratorTransports;
}

test('OFR-1 (WALL-17979 A #3, WALL-18053 #1): Switch OFF is 100% invariant (no fact prompt, no fact send-back, no enforcer drop, no Option 1 block)', () => {
  withEnv(
    {
      OVERRIDE_KEYSTONE_FACT_ENABLED: 'false',
      JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED: 'false',
      JUDGES_LAYERS_RULE_ENABLED: 'true',
      READERS_ENFORCERS_LAYERS_RULE_ENABLED: 'true',
      JUDGES_LEFT_OUT_LAYERS_CONSEQUENCE_ENABLED: 'false',
    },
    () => {
      for (const role of ['judge', 'central_enforcer', 'final_oversight'] as const) {
        const b3 = buildPhase2B3RuleText(role);
        assert.ok(b3.includes(PHASE2_B3_LEGACY_KEYSTONE_OVERRIDE_SENTENCE));
        assert.equal(b3.includes(OVERRIDE_KEYSTONE_FACT_FIRST_ASK), false);
        assert.equal(b3.includes(OVERRIDE_KEYSTONE_TWO_FACTS_RULE), false);
      }

      const jCall2 = buildPhase2JudgeCall2UserPrompt([], {
        concedeByCountEnabled: true,
        acknowledgmentEnabled: true,
        judgesLayersRuleEnabled: true,
      });
      assert.equal(jCall2.includes('"fact":"..."'), false);

      const ceWarn: string[] = [];
      const ceSys = buildCentralEnforcerMessages(
        { CR1: 'r1', DR1: 'd1' },
        makeChecklist(),
        null,
        { noticeEnabled: true, concedeByCountEnabled: true },
        ceWarn,
      )[0].content;
      assert.equal(ceWarn.length, 0);
      assert.equal(ceSys.includes('"fact":"..."'), false);

      const ovWarn: string[] = [];
      const ovSys = buildFinalOversightMessages(
        { CR1: 'r1', DR1: 'd1' },
        [],
        [],
        null,
        { noticeEnabled: true, acknowledgmentEnabled: true, concedeByCountEnabled: true, violationStatementsEnabled: false },
        ovWarn,
      )[0].content;
      assert.equal(ovWarn.length, 0);
      assert.equal(ovSys.includes('"fact":"..."'), false);

      const state = makeOrder7State('CHALLENGER', 'CK', ['that Mary is of the house of David']);
      const ansWithoutFact: JudgeConcedeAnswer = {
        id: 'CK',
        answer: 'OVERRIDE',
        lines: ['[DR2] We affirm Acts 2:30'],
        layers: VALID_LAYERS,
      };
      for (const role of ['judge', 'central_enforcer', 'final_oversight'] as const) {
        const chk = validateConcedeAnswersVsAcknowledgment(
          [ansWithoutFact],
          [],
          state.phase2_entered_conceded!,
          [],
          state,
          role,
        );
        assert.equal(chk.defects.some(d => d.code === 'OVERRIDE_MISSING_FACT'), false);
      }

      const enfConseq = applyEnforcerOverrideFactConsequence(
        [ansWithoutFact],
        [{ link_id: 'CK', code: 'OVERRIDE_MISSING_FACT', reason: 'test', expected_facts: ['that Mary is of the house of David'] }],
        'central_enforcer',
        true,
      );
      assert.equal(enfConseq.entered.length, 1);
      assert.equal(enfConseq.not_entered.length, 0);

      const ledger = makeCleanLedger([ansWithoutFact]);
      const derived = deriveSeatOutcome(ledger, {
        entered_conceded_links: state.phase2_entered_conceded,
        concede_answers: ledger.concede_answers,
      });
      assert.equal(derived.challenge_standing, 'SELF-SUPPORTED');
      assert.equal(derived.challenger_conceded_links, 0);

      const md = renderLedgerMarkdown('sol', ledger, derived);
      assert.equal(md.includes('CONCEDE ANSWERS'), false);
    },
  );
});

test('OFR-2 (WALL-17972 #3, WALL-17978, WALL-18027 #1 Draft 3): Switch ON places exact verbatim first-ask, two-facts, reply forms (0 anchor warnings), and Draft 3 send-back sentences', () => {
  assert.equal(
    OVERRIDE_KEYSTONE_FACT_FIRST_ASK,
    'An OVERRIDE of a concede of the keystone has one field more, `fact`: the fact the entry names, copied exactly.',
  );
  assert.equal(
    OVERRIDE_KEYSTONE_TWO_FACTS_RULE,
    'Where the entry names two facts, `fact` holds both, and your layers answer each.',
  );

  for (const layersRuleOn of ['false', 'true'] as const) {
    for (const conseqOn of ['false', 'true'] as const) {
      withEnv(
        {
          OVERRIDE_KEYSTONE_FACT_ENABLED: 'true',
          JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED: 'false',
          JUDGES_LAYERS_RULE_ENABLED: 'true',
          READERS_ENFORCERS_LAYERS_RULE_ENABLED: layersRuleOn,
          JUDGES_LEFT_OUT_LAYERS_CONSEQUENCE_ENABLED: conseqOn,
        },
        () => {
          for (const role of ['judge', 'central_enforcer', 'final_oversight'] as const) {
            const b3 = buildPhase2B3RuleText(role);
            assert.ok(b3.includes(OVERRIDE_V2_DRAFT2_RULE));
          }

          const jCall2 = buildPhase2JudgeCall2UserPrompt([], {
            concedeByCountEnabled: true,
            acknowledgmentEnabled: true,
            judgesLayersRuleEnabled: true,
          });
          assert.ok(jCall2.includes(`"answer":"AGREE|OVERRIDE",${OVERRIDE_V2_REPLY_FORM_FIELDS}`));

          const ceWarn: string[] = [];
          const ceSys = buildCentralEnforcerMessages(
            { CR1: 'r1', DR1: 'd1' },
            makeChecklist(),
            null,
            { noticeEnabled: true, concedeByCountEnabled: true },
            ceWarn,
          )[0].content;
          assert.equal(ceWarn.length, 0, `CE anchor warnings (layers=${layersRuleOn}, conseq=${conseqOn}): ${ceWarn.join('; ')}`);
          assert.ok(ceSys.includes(`"answer":"AGREE|OVERRIDE",${OVERRIDE_V2_REPLY_FORM_FIELDS}`));

          const ovWarn: string[] = [];
          const ovSys = buildFinalOversightMessages(
            { CR1: 'r1', DR1: 'd1' },
            [],
            [],
            null,
            { noticeEnabled: true, acknowledgmentEnabled: true, concedeByCountEnabled: true, violationStatementsEnabled: false },
            ovWarn,
          )[0].content;
          assert.equal(ovWarn.length, 0, `OV anchor warnings (layers=${layersRuleOn}, conseq=${conseqOn}): ${ovWarn.join('; ')}`);
          assert.ok(ovSys.includes(`"answer":"AGREE|OVERRIDE",${OVERRIDE_V2_REPLY_FORM_FIELDS}`));
        },
      );
    }
  }

  const fact1 = 'that Mary is of the house of David';
  const expectedJudge1 =
    `LINK CK: the entry names this fact: "${fact1}". Your OVERRIDE does not state it. ` +
    'Give your answer again, AGREE or OVERRIDE. An OVERRIDE has `fact`, the fact copied exactly, ' +
    'and quotes in its layers one of these: the row that states the fact the entry names; ' +
    'two or more rows that together show that fact with that side\'s own answer to the topic set aside; ' +
    'or the words of that side\'s line that show it does not affirm the row. ' +
    'Your vote stays your own. If your answer to this message is an OVERRIDE that still does not state the fact, it does not undo the concede on your sheet.';
  assert.equal(buildKeystoneOverrideMissingFactSendBackLine('CK', [fact1], 'judge'), expectedJudge1);

  const expectedEnf1 =
    `LINK CK: the entry names this fact: "${fact1}". Your OVERRIDE does not state it. ` +
    'Give your answer again, AGREE or OVERRIDE. An OVERRIDE has `fact`, the fact copied exactly, ' +
    'and quotes in its layers one of these: the row that states the fact the entry names; ' +
    'two or more rows that together show that fact with that side\'s own answer to the topic set aside; ' +
    'or the words of that side\'s line that show it does not affirm the row. ' +
    'If your answer to this message is an OVERRIDE that still does not state the fact, it is not entered, and the concede stands.';
  assert.equal(buildKeystoneOverrideMissingFactSendBackLine('CK', [fact1], 'central_enforcer'), expectedEnf1);
  assert.equal(buildKeystoneOverrideMissingFactSendBackLine('CK', [fact1], 'final_oversight'), expectedEnf1);

  const judge2 = formatPhase2ConcedeDefectLine(
    {
      link_id: 'D2',
      code: 'OVERRIDE_MISSING_FACT',
      reason: 'missing',
      expected_facts: ['that Mary is of the house of David', 'that Luke 3 is Mary\'s line'],
    },
    'judge',
  );
  assert.ok(
    judge2.startsWith(
      'LINK D2: the entry names these facts: "that Mary is of the house of David" and "that Luke 3 is Mary\'s line". Your OVERRIDE does not state both. ',
    ),
    `Expected WALL-18053 #2 N2 two-facts wording, got: ${judge2}`,
  );
  assert.ok(judge2.includes(OVERRIDE_KEYSTONE_TWO_FACTS_RULE));
  assert.ok(
    judge2.endsWith(
      'Your vote stays your own. If your answer to this message is an OVERRIDE that still does not state the fact, it does not undo the concede on your sheet.',
    ),
  );
});

test('OFR-3 (Pass Mark iv & Two-Facts): Normalization ignores case, straight/curly quotes, edge/internal spaces, trailing period; rejects missing/wrong/partial', () => {
  const f1 = "that Mary's lineage is of the \"house of David\"";
  assert.equal(normalizeOverrideFact(`  THAT MARY\u2019S   LINEAGE IS OF THE \u201CHOUSE OF DAVID\u201D...  `), normalizeOverrideFact(f1));
  assert.equal(overrideFactMatchesEntryFacts(`  That Mary\u2019s lineage is of the \u201Chouse of David\u201D. `, [f1]), true);
  assert.equal(overrideFactMatchesEntryFacts('that Mary is of the house of David', ['that Mary is of the house of David.']), true);
  assert.equal(overrideFactMatchesEntryFacts('  "THAT MARY IS OF THE HOUSE OF DAVID."  ', ['that Mary is of the house of David']), true);
  // WALL-18050 F1: outer curly quotes and trailing period outside closing quote must match cleanly
  assert.equal(overrideFactMatchesEntryFacts('\u201Cthat Mary is of the house of David\u201D', ['that Mary is of the house of David']), true);
  assert.equal(overrideFactMatchesEntryFacts('\u201Cthat Mary is of the house of David.\u201D', ['that Mary is of the house of David']), true);
  assert.equal(overrideFactMatchesEntryFacts('"that Mary is of the house of David".', ['that Mary is of the house of David']), true);
  assert.equal(overrideFactMatchesEntryFacts('\u201Cthat Mary is of the house of David\u201D.', ['that Mary is of the house of David']), true);
  assert.equal(overrideFactMatchesEntryFacts('\u2018that Mary is of the house of David\u2019.', ['that Mary is of the house of David']), true);
  assert.equal(overrideFactMatchesEntryFacts('\u201Cthat Mary is of David\u201D', ['that Mary is of the house of David']), false);

  // Negated, wrong, or missing facts MUST fail
  assert.equal(overrideFactMatchesEntryFacts(undefined, ['that Mary is of the house of David']), false);
  assert.equal(overrideFactMatchesEntryFacts('', ['that Mary is of the house of David']), false);
  assert.equal(overrideFactMatchesEntryFacts('that Mary is NOT of the house of David', ['that Mary is of the house of David']), false);
  assert.equal(overrideFactMatchesEntryFacts('Acts 2:30', ['that Mary is of the house of David']), false);

  // Two-facts entry: both required, each checked independently (string[] or joined string)
  const twoFacts = ['that Mary is of the house and lineage of David', "that Luke 3 is Mary's genealogy"];
  assert.equal(
    overrideFactMatchesEntryFacts(
      ['  That Mary is of the house and lineage of David. ', 'THAT LUKE 3 IS MARY\u2019S GENEALOGY.'],
      twoFacts,
    ),
    true,
  );
  assert.equal(
    overrideFactMatchesEntryFacts(
      'That Mary is of the house and lineage of David; that Luke 3 is Mary\u2019s genealogy.',
      twoFacts,
    ),
    true,
  );
  assert.equal(
    overrideFactMatchesEntryFacts(
      '"That Mary is of the house and lineage of David" and "that Luke 3 is Mary\'s genealogy"',
      twoFacts,
    ),
    true,
  );
  // Missing one of two facts -> FAIL
  assert.equal(overrideFactMatchesEntryFacts(['that Mary is of the house and lineage of David'], twoFacts), false);
  assert.equal(overrideFactMatchesEntryFacts('that Mary is of the house and lineage of David', twoFacts), false);
  assert.equal(
    overrideFactMatchesEntryFacts(
      'I reject that Mary is of the house and lineage of David and that Luke 3 is Mary\'s genealogy',
      twoFacts,
    ),
    false,
  );

  // parseConcedeAnswersArray preserves both string and string[] `fact`
  const parsed = parseConcedeAnswersArray([
    { id: 'CK', answer: 'OVERRIDE', fact: 'that Mary is of the house of David', layers: VALID_LAYERS },
    { id: 'D2', answer: 'OVERRIDE', fact: twoFacts, layers: VALID_LAYERS_DEF },
  ]);
  assert.equal(parsed?.length, 2);
  assert.equal(parsed?.[0].fact, 'that Mary is of the house of David');
  assert.deepEqual(parsed?.[1].fact, twoFacts);
});

test('OFR-4 (Pass Marks i, iii, vii): Central Enforcer & Final Oversight send back max 1x, NEVER on AGREE, and drop unresolved OVERRIDE as NOT ENTERED', async () => {
  await withEnv(
    {
      OVERRIDE_KEYSTONE_FACT_ENABLED: 'true',
      JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED: 'false',
      JUDGES_LAYERS_RULE_ENABLED: 'true',
      READERS_ENFORCERS_LAYERS_RULE_ENABLED: 'false',
      LEFT_OUT_LAYERS_CONSEQUENCE_ENABLED: 'false',
    },
    async () => {
      const fact = 'that Mary is of the house of David';
      const baseState = makeOrder7State('CHALLENGER', 'CK', [fact]);
      const makeEnfCp = (): DebateCheckpoint => {
        const cp = createInitialCheckpoint(
          {
            topic: 'Did Christ have a biological father?',
            defender_profile: 'plain',
            challenger_profile: 'plain',
            panel_size: 3,
            bad_testimony_dashboard: {
              enabled: true,
              partAEnabled: true,
              partBEnabled: true,
              acknowledgmentEnabled: true,
              concedeByCountEnabled: true,
              violationStatementsEnabled: false,
              order7KeystoneConcedeEnabled: true,
            },
          } as DebateCheckpoint['request'],
          'test-ofr-4',
        );
        cp.rounds = {
          CR1: 'DECLARED CHAIN:\nD1: Seed of David.\nD2: Joseph is the named Davidic father.',
          DR1: 'DECLARED CHAIN:\nC1: Conceived of Holy Ghost.\nCK: Christ had no human biological father.',
          DR2: '[DR2] We affirm Acts 2:30 that Christ is of the fruit of David\'s loins according to the flesh.',
        };
        cp.seats = {
          defender: { seat: 'defender', api_model: 'anthropic/claude-sonnet-5.6', fam: 'anthropic', max_tokens: 16384 },
          challenger: { seat: 'challenger', api_model: 'anthropic/claude-opus-5.6', fam: 'anthropic', max_tokens: 16384 },
          synthesis: { seat: 'synthesis', api_model: 'anthropic/claude-sonnet-5.6', fam: 'anthropic', max_tokens: 16384 },
          enforcer: { seat: 'enforcer', api_model: 'openai/gpt-6.2-sol', fam: 'openai', max_tokens: 32768 },
          enforcer2: { seat: 'enforcer2', api_model: 'meta/muse-ember-1.1', fam: 'meta', max_tokens: 32768 },
          panel: [],
          alternates: [],
        } as DebateCheckpoint['seats'];
        cp.canonical_checklist = makeChecklist();
        cp.bad_testimony_dashboard = JSON.parse(JSON.stringify(baseState));
        cp.panel_judgments = [
          {
            seat: 'sol',
            fam: 'openai',
            api_model: 'gpt-6.1-sol',
            role: 'panel',
            raw_text: '',
            verdict_tag: 'HELD',
            framework_verdict: 'HELD',
            defense_standing: 'SELF-SUPPORTED',
            challenge_standing: 'COLLAPSED',
            conceded_links: 0,
            challenger_conceded_links: 1,
            engine_result_word: 'DEFENDER WINS',
            verdict_ledger: makeCleanLedger([{ id: 'CK', answer: 'AGREE', layers: VALID_LAYERS }]),
            removed: false,
            drv_items: [],
            drv_uncured: 0,
            cure_skipped_trial_only: true,
            cure_llm_called: false,
            fum_called: false,
          } as unknown as DebateCheckpoint['panel_judgments'][number],
        ];
        return cp;
      };

      // Sub-case A: Central Enforcer omits `fact` on initial AND on 1 send-back -> NOT ENTERED, max 1 send-back
      const ceCallsA: LlmCallRequest[] = [];
      const cpCeA = await stageEnforcers(
        makeEnfCp(),
        makeMockTransports(req => {
          ceCallsA.push(req);
          return JSON.stringify({
            concede_answers: [{ id: 'CK', answer: 'OVERRIDE', lines: ['[DR2] We affirm Acts 2:30'], layers: VALID_LAYERS }],
            items: [],
          });
        }),
      );
      assert.equal(ceCallsA.length, 2, 'Central Enforcer must run 1 initial + max 1 send-back');
      assert.equal(ceCallsA[1].stage, 'WAVE_BJ_CENTRAL_ENFORCER_CONCEDE_SENDBACK');
      assert.ok(ceCallsA[1].messages[ceCallsA[1].messages.length - 1].content.includes(`Expected fact: "${fact}"`));
      assert.ok(ceCallsA[1].messages[ceCallsA[1].messages.length - 1].content.includes('If your answer to this message is an OVERRIDE whose ground is still not shown, it is not entered, and the concede stands.'));
      assert.equal(cpCeA.bad_testimony_dashboard?.phase2_central_concede_answers?.length ?? 0, 0, 'Unresolved enforcer OVERRIDE must NOT be entered');
      assert.equal(cpCeA.bad_testimony_dashboard?.phase2_central_concede_not_entered?.length, 1);
      assert.equal(cpCeA.bad_testimony_dashboard?.phase2_central_concede_not_entered?.[0].id, 'CK');
      const dashMdA = renderBadTestimonyDashboardTranscriptSection(cpCeA.bad_testimony_dashboard!);
      assert.ok(dashMdA.includes(`NOT ENTERED: ${OVERRIDE_DOES_NOT_STATE_FACT_LABEL}`));

      // Sub-case B: Central Enforcer copies `fact` + valid `ground`/`shown` on send-back & checker rules SHOWN -> ENTERED
      const ceCallsB: LlmCallRequest[] = [];
      const cpCeB = await stageEnforcers(
        makeEnfCp(),
        makeMockTransports(req => {
          ceCallsB.push(req);
          if (req.stage.includes('OVERRIDE_CHECK') && req.stage.includes('POSTURE')) {
            return 'I ACCEPT THIS READER POSTURE';
          }
          if (req.stage.includes('OVERRIDE_CHECK')) {
            return JSON.stringify({
              answer: 'SHOWN',
              needs: 'NOTHING',
              part: 'NONE',
              layers: {
                l1: 'Acts 2:30 "of the fruit of his loins, according to the flesh"',
                l2: 'NOT LAID',
                l3: 'Romans 1:3 "made of the seed of David according to the flesh"',
                l4: 'Ground shown by entered line.',
              },
            });
          }
          if (ceCallsB.length === 1) {
            return JSON.stringify({
              concede_answers: [{ id: 'CK', answer: 'OVERRIDE', lines: ['[DR2] We affirm Acts 2:30'], layers: VALID_LAYERS }],
              items: [],
            });
          }
          return JSON.stringify({
            concede_answers: [
              {
                id: 'CK',
                answer: 'OVERRIDE',
                fact: '  That Mary is of the house of David. ',
                ground: 'LINE',
                shown: [
                  {
                    row: '[DR2]',
                    words: 'We affirm Acts 2:30',
                    link: 'Shows scope of the entered line.',
                  },
                ],
                lines: ['[DR2] We affirm Acts 2:30'],
                layers: VALID_LAYERS,
              },
            ],
            items: [],
          });
        }),
      );
      assert.equal(ceCallsB.filter(c => c.stage.startsWith('WAVE_BJ_CENTRAL_ENFORCER')).length, 2);
      assert.equal(cpCeB.bad_testimony_dashboard?.phase2_central_concede_answers?.length, 1);
      assert.equal(cpCeB.bad_testimony_dashboard?.phase2_central_concede_answers?.[0].fact, 'That Mary is of the house of David.');
      assert.equal(cpCeB.bad_testimony_dashboard?.phase2_central_concede_not_entered?.length ?? 0, 0);

      // Sub-case C: Central Enforcer answers AGREE without `fact` -> 0 send-backs (Pass Mark vii)
      const ceCallsC: LlmCallRequest[] = [];
      const cpCeC = await stageEnforcers(
        makeEnfCp(),
        makeMockTransports(req => {
          ceCallsC.push(req);
          return JSON.stringify({
            concede_answers: [{ id: 'CK', answer: 'AGREE', lines: ['[DR2] We affirm Acts 2:30'], layers: VALID_LAYERS }],
            items: [],
          });
        }),
      );
      assert.equal(ceCallsC.length, 1, 'AGREE must NEVER trigger a send-back for fact');
      assert.equal(cpCeC.bad_testimony_dashboard?.phase2_central_concede_answers?.[0].answer, 'AGREE');

      // Sub-case D: Final Oversight omits `fact` on initial AND on 1 send-back -> NOT ENTERED, max 1 send-back
      const ovCp = makeEnfCp();
      ovCp.stage_cursor = 'SENDBACK_REREAD_GATE';
      ovCp.central_enforcer_ref = {
        items: [],
        model: 'gpt-6.2-sol',
        at: '2026-12-24T00:00:00.000Z',
      } as DebateCheckpoint['central_enforcer_ref'];
      const ovCalls: LlmCallRequest[] = [];
      const cpOv = await stageSendbackRereadGate(
        ovCp,
        makeMockTransports(req => {
          ovCalls.push(req);
          if (req.stage.includes('POSTURE')) return 'I ACCEPT.';
          return JSON.stringify({
            concede_answers: [{ id: 'CK', answer: 'OVERRIDE', lines: ['[DR2] We affirm Acts 2:30'], layers: VALID_LAYERS }],
            decisions: [],
          });
        }),
      );
      const ovSbCalls = ovCalls.filter(c => c.stage === 'WAVE_BJ_OVERSIGHT_FINAL_PHASE2_SENDBACK');
      assert.equal(ovSbCalls.length, 1, `Final Oversight must run max 1 Phase 2 concede send-back (got ${ovCalls.map(c => c.stage).join(', ')})`);
      assert.ok(ovSbCalls[0].messages[ovSbCalls[0].messages.length - 1].content.includes('If your answer to this message is an OVERRIDE whose ground is still not shown, it is not entered, and the concede stands.'));
      assert.equal(cpOv.bad_testimony_dashboard?.phase2_oversight_concede_answers?.length ?? 0, 0);
      assert.equal(cpOv.bad_testimony_dashboard?.phase2_oversight_concede_not_entered?.length, 1);
      assert.equal(cpOv.bad_testimony_dashboard?.phase2_oversight_concede_not_entered?.[0].role, 'final_oversight');
    },
  );
});

test('OFR-5 (Pass Marks iii, vi, vii, viii -- Judge Option 1): Judge OVERRIDE without fact sends back 1x, stays printed with notice, and does NOT undo concede; valid fact undoes concede', async () => {
  await withEnv(
    {
      OVERRIDE_KEYSTONE_FACT_ENABLED: 'true',
      JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED: 'false',
      JUDGES_LAYERS_RULE_ENABLED: 'true',
      JUDGES_LEFT_OUT_LAYERS_CONSEQUENCE_ENABLED: 'false',
    },
    async () => {
      const fact = 'that Mary is of the house of David';
      const state = makeOrder7State('CHALLENGER', 'CK', [fact]);
      const checklist = makeChecklist();
      const missingFactAns: JudgeConcedeAnswer = {
        id: 'CK',
        answer: 'OVERRIDE',
        lines: ['[DR2] We affirm Acts 2:30'],
        layers: VALID_LAYERS,
      };
      const initialLedger = makeCleanLedger([missingFactAns]);
      const initChk = validateConcedeAnswersVsAcknowledgment(
        initialLedger.concede_answers,
        [],
        state.phase2_entered_conceded!,
        [],
        state,
        'judge',
      );
      assert.equal(initChk.valid, false);
      const mfDef = initChk.defects.find(d => d.code === 'OVERRIDE_MISSING_FACT' || d.code === 'OVERRIDE_FORM_V2_DEFECT');
      assert.ok(mfDef);
      const sendLine = formatPhase2ConcedeDefectLine(mfDef!, 'judge');

      const cp: DebateCheckpoint = {
        run_token: 'test-ofr-5',
        topic: 'Did Christ have a biological father?',
        request: {
          bad_testimony_dashboard: {
            enabled: true,
            partAEnabled: true,
            partBEnabled: true,
            acknowledgmentEnabled: true,
            concedeByCountEnabled: true,
            violationStatementsEnabled: false,
            order7KeystoneConcedeEnabled: true,
          },
        } as DebateCheckpoint['request'],
        rounds: {
          CR1: 'D1: Seed of David. D2: Joseph is the named Davidic father.',
          DR1: 'C1: Conceived of Holy Ghost. CK: Christ had no human biological father.',
          DR2: '[DR2] We affirm Acts 2:30 that Christ is of the fruit of David\'s loins according to the flesh.',
        },
        canonical_checklist: checklist,
        bad_testimony_dashboard: state,
        panel_judgments: [
          {
            seat: 'sol',
            fam: 'openai',
            api_model: 'gpt-6.1-sol',
            role: 'panel',
            raw_text: '',
            verdict_tag: 'HELD',
            framework_verdict: 'HELD',
            defense_standing: 'SELF-SUPPORTED',
            challenge_standing: 'SELF-SUPPORTED',
            conceded_links: 0,
            challenger_conceded_links: 0,
            engine_result_word: 'UNDERDETERMINED',
            verdict_ledger: initialLedger,
            step2_pending_defects: [
              {
                item_id: 'CK',
                code: 'OVERRIDE_MISSING_FACT',
                phase2_part: 'B3',
                reason: mfDef!.reason,
                send_line: sendLine,
              },
            ],
            conversation_messages: [{ role: 'user', content: 'judge call 2' }],
            removed: false,
            drv_items: [],
            drv_uncured: 0,
            cure_skipped_trial_only: true,
            cure_llm_called: false,
            fum_called: false,
          } as unknown as DebateCheckpoint['panel_judgments'][number],
        ],
        enforcer_log: [],
        call_costs: [],
        stage_cursor: 'PANEL_STEP2_RETRY',
      } as unknown as DebateCheckpoint;

      // Case A: Judge still omits `fact` on 1 send-back -> NOT disqualified, OVERRIDE stays printed with notice, concede STANDS (Option 1)
      const callsA: LlmCallRequest[] = [];
      const resA = await runWaveBjStep2RetryInFreshStep(
        cp,
        cp.panel_judgments,
        makeMockTransports(req => {
          callsA.push(req);
          return JSON.stringify(makeCleanLedger([missingFactAns]));
        }),
        'PANEL_JUDGING',
      );
      assert.equal(callsA.length, 1);
      assert.ok(callsA[0].messages[callsA[0].messages.length - 1].content.includes(sendLine));
      const seatA = resA.updatedOutcomes[0];
      assert.equal(seatA.removed, false, 'Judge must NEVER be disqualified for unresolved OVERRIDE_MISSING_FACT');
      const caA = seatA.verdict_ledger?.concede_answers?.[0];
      assert.equal(caA?.answer, 'OVERRIDE', 'Judge answer stays OVERRIDE');
      assert.equal(caA?.override_missing_fact, true);
      assert.ok(caA?.override_missing_fact_notice?.includes(OVERRIDE_GROUND_NOT_SHOWN_LABEL));
      assert.ok(caA?.override_missing_fact_notice?.includes('sol'));
      // Option 1 / Section 5: concede stands on sol's sheet -> CHALLENGER COLLAPSED, DEFENDER WINS!
      assert.equal(seatA.challenger_conceded_links, 1);
      assert.equal(seatA.challenge_standing, 'COLLAPSED');
      assert.equal(seatA.defense_standing, 'SELF-SUPPORTED');
      assert.equal(seatA.derived_outcome?.chal_keystone, 'BROKEN');
      assert.ok(seatA.raw_text.includes('CONCEDE ANSWERS'));
      assert.ok(seatA.raw_text.includes('- LINK CK: OVERRIDE'));
      assert.ok(seatA.raw_text.includes(`${OVERRIDE_GROUND_NOT_SHOWN_LABEL} (sol)`));

      // Case B: Judge supplies matching `fact` + valid `ground`/`shown` on 1 send-back & checker rules SHOWN -> notice cleared, concede UNDONE on sol's sheet
      const resB = await runWaveBjStep2RetryInFreshStep(
        cp,
        cp.panel_judgments,
        makeMockTransports(req => {
          if (req.stage.includes('OVERRIDE_CHECK') && req.stage.includes('POSTURE')) {
            return 'I ACCEPT THIS READER POSTURE';
          }
          if (req.stage.includes('OVERRIDE_CHECK')) {
            return JSON.stringify({
              answer: 'SHOWN',
              needs: 'NOTHING',
              part: 'NONE',
              layers: {
                l1: 'Acts 2:30 "of the fruit of his loins, according to the flesh"',
                l2: 'NOT LAID',
                l3: 'Romans 1:3 "made of the seed of David according to the flesh"',
                l4: 'Ground shown by entered line.',
              },
            });
          }
          return JSON.stringify(
            makeCleanLedger([
              {
                id: 'CK',
                answer: 'OVERRIDE',
                fact: 'That Mary is of the house of David.',
                ground: 'LINE',
                shown: [
                  {
                    row: '[DR2]',
                    words: 'We affirm Acts 2:30',
                    link: 'Shows scope of the entered line.',
                  },
                ],
                lines: ['[DR2] We affirm Acts 2:30'],
                layers: VALID_LAYERS,
              },
            ]),
          );
        }),
        'PANEL_JUDGING',
      );
      const seatB = resB.updatedOutcomes[0];
      assert.equal(seatB.removed, false);
      assert.equal(seatB.verdict_ledger?.concede_answers?.[0].override_missing_fact, undefined);
      assert.equal(seatB.challenger_conceded_links, 0);
      assert.equal(seatB.challenge_standing, 'SELF-SUPPORTED');
      assert.equal(seatB.derived_outcome?.chal_keystone, 'STANDS');
      assert.ok(seatB.raw_text.includes('FACT: "That Mary is of the house of David."'));
      assert.equal(seatB.raw_text.includes(OVERRIDE_GROUND_NOT_SHOWN_LABEL), false);

      // Case C: Judge switches to AGREE on send-back -> no fact defect, concede stands cleanly
      const resC = await runWaveBjStep2RetryInFreshStep(
        cp,
        cp.panel_judgments,
        makeMockTransports(() =>
          JSON.stringify(makeCleanLedger([{ id: 'CK', answer: 'AGREE', lines: ['[DR2] We affirm Acts 2:30'], layers: VALID_LAYERS }])),
        ),
        'PANEL_JUDGING',
      );
      const seatC = resC.updatedOutcomes[0];
      assert.equal(seatC.verdict_ledger?.concede_answers?.[0].answer, 'AGREE');
      assert.equal(seatC.challenger_conceded_links, 1);
      assert.equal(seatC.challenge_standing, 'COLLAPSED');
      assert.equal(seatC.raw_text.includes(OVERRIDE_DOES_NOT_STATE_FACT_LABEL), false);
    },
  );
});

test('OFR-6 (Pass Mark v -- Defender & Challenger Symmetry + Two-Facts): Same code gives identical result on DEFENDER keystone D2 and CHALLENGER keystone CK', () => {
  withEnv(
    {
      OVERRIDE_KEYSTONE_FACT_ENABLED: 'true',
      JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED: 'false',
      JUDGES_LAYERS_RULE_ENABLED: 'true',
    },
    () => {
      const scenarios: Array<{ side: 'DEFENDER' | 'CHALLENGER'; id: string; facts: string[]; layers: FourLayers }> = [
        { side: 'DEFENDER', id: 'D2', facts: ['that Joseph begat Christ in the flesh'], layers: VALID_LAYERS_DEF },
        { side: 'CHALLENGER', id: 'CK', facts: ['that Mary is of the house of David'], layers: VALID_LAYERS },
        {
          side: 'DEFENDER',
          id: 'D2',
          facts: ['that Joseph begat Christ in the flesh', 'that Matthew 1:18 is after union'],
          layers: VALID_LAYERS_DEF,
        },
        {
          side: 'CHALLENGER',
          id: 'CK',
          facts: ['that Mary is of the house of David', "that Luke 3 is Mary's genealogy"],
          layers: VALID_LAYERS,
        },
      ];

      for (const sc of scenarios) {
        const state = makeOrder7State(sc.side, sc.id, sc.facts);
        const ec = state.phase2_entered_conceded![0];

        // 1. Missing fact (with valid LINE ground/shown) -> OVERRIDE_MISSING_FACT for all 3 roles
        const lineQuote = sc.side === 'DEFENDER' ? 'We affirm Matthew 1:20' : 'We affirm Acts 2:30';
        const badAns: JudgeConcedeAnswer = {
          id: sc.id,
          answer: 'OVERRIDE',
          fact: sc.facts.length > 1 ? sc.facts[0] : 'wrong unrelated fact',
          ground: 'LINE',
          shown: [{ row: sc.side === 'DEFENDER' ? '[CR2]' : '[DR2]', words: lineQuote, link: 'Does not affirm.' }],
          layers: sc.layers,
        };
        for (const role of ['judge', 'central_enforcer', 'final_oversight'] as const) {
          const chk = validateConcedeAnswersVsAcknowledgment([badAns], [], [ec], [], state, role);
          const def = chk.defects.find(d => d.code === 'OVERRIDE_MISSING_FACT');
          assert.ok(def, `Expected OVERRIDE_MISSING_FACT for ${sc.side} ${sc.id} (${sc.facts.length} facts) role=${role}`);
          assert.deepEqual(def!.expected_facts, sc.facts);
          const sbLine = formatPhase2ConcedeDefectLine(def!, role);
          assert.ok(sbLine.startsWith(`LINK ${sc.id}:`));
          assert.ok(sbLine.includes(OVERRIDE_V2_DRAFT2_RULE));
        }

        // 2. Enforcer post-send-back -> NOT ENTERED
        const enf = applyEnforcerOverrideFactConsequence(
          [badAns],
          [{ link_id: sc.id, code: 'OVERRIDE_MISSING_FACT', reason: 'missing', expected_facts: sc.facts }],
          'central_enforcer',
          true,
        );
        assert.equal(enf.entered.length, 0);
        assert.equal(enf.not_entered.length, 1);

        // 3. Judge Option 1 -> concede stands on that side's keystone; with matching fact -> undone!
        const badLedger = makeCleanLedger([{ ...badAns }]);
        stampJudgeOverrideMissingFactNotices(badLedger, 'terra', [
          { link_id: sc.id, code: 'OVERRIDE_MISSING_FACT', reason: 'missing', expected_facts: sc.facts },
        ]);
        const dBad = deriveSeatOutcome(badLedger, { entered_conceded_links: [ec], concede_answers: badLedger.concede_answers });
        if (sc.side === 'DEFENDER') {
          assert.equal(dBad.defense_standing, 'COLLAPSED');
          assert.equal(dBad.keystone, 'BROKEN');
        } else {
          assert.equal(dBad.challenge_standing, 'COLLAPSED');
          assert.equal(dBad.chal_keystone, 'BROKEN');
        }

        const goodAns: JudgeConcedeAnswer = {
          id: sc.id,
          answer: 'OVERRIDE',
          fact: sc.facts.length > 1 ? sc.facts.map(f => ` ${f.toUpperCase()}. `) : `  ${sc.facts[0].toUpperCase()}.  `,
          layers: sc.layers,
        };
        const goodChk = validateConcedeAnswersVsAcknowledgment([goodAns], [], [ec], [], state, 'judge');
        assert.equal(goodChk.defects.some(d => d.code === 'OVERRIDE_MISSING_FACT'), false);
        const goodLedger = makeCleanLedger([goodAns]);
        const dGood = deriveSeatOutcome(goodLedger, { entered_conceded_links: [ec], concede_answers: goodLedger.concede_answers });
        if (sc.side === 'DEFENDER') {
          assert.equal(dGood.defense_standing, 'SELF-SUPPORTED');
          assert.equal(dGood.keystone, 'STANDS');
        } else {
          assert.equal(dGood.challenge_standing, 'SELF-SUPPORTED');
          assert.equal(dGood.chal_keystone, 'STANDS');
        }

        // 4. AGREE without `fact` -> NEVER flagged for OVERRIDE_MISSING_FACT
        const agreeChk = validateConcedeAnswersVsAcknowledgment(
          [{ id: sc.id, answer: 'AGREE', layers: sc.layers }],
          [],
          [ec],
          [],
          state,
          'judge',
        );
        assert.equal(agreeChk.defects.some(d => d.code === 'OVERRIDE_MISSING_FACT'), false);
      }
    },
  );
});

test('OFR-7: Stored Run 78 checkpoint shape (ec.facts absent) extracts expected fact from state.order7_keystone and computePhase2ConcedeCounts propagates facts', () => {
  withEnv(
    {
      OVERRIDE_KEYSTONE_FACT_ENABLED: 'true',
      JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED: 'false',
      JUDGES_LAYERS_RULE_ENABLED: 'true',
    },
    () => {
      const fact = 'that Mary is of the house of David';
      const state = makeOrder7State('CHALLENGER', 'CK', [fact]);
      // Strip `ec.facts` to simulate a pre-repair stored Run 78 checkpoint
      const legacyEc: EnteredConcededLinkRef = {
        side: 'CHALLENGER',
        id: 'CK',
        source: 'KEYSTONE_SELF_CONCEDE',
        page_line_nums: [2],
      };
      assert.deepEqual(extractExpectedKeystoneFacts(legacyEc, state), [fact]);

      const chk = validateConcedeAnswersVsAcknowledgment(
        [{ id: 'CK', answer: 'OVERRIDE', lines: ['[DR2] We affirm Acts 2:30'], layers: VALID_LAYERS }],
        [],
        [legacyEc],
        [],
        state,
        'judge',
      );
      assert.equal(chk.defects.some(d => d.code === 'OVERRIDE_MISSING_FACT' || d.code === 'OVERRIDE_FORM_V2_DEFECT'), true);

      const { entered_conceded_links } = computePhase2ConcedeCounts(
        [],
        [
          {
            side: 'CHALLENGER',
            keystone_id: 'CK',
            line_nums: [8, 17],
            facts: [fact],
            glm_yes: true,
            luna_yes: true,
            line_verified_in_rounds: true,
            keystone_verified_in_rounds: true,
          },
        ],
        { concedeByCountEnabled: true, order7KeystoneConcedeEnabled: true },
      );
      assert.deepEqual(entered_conceded_links[0].facts, [fact]);
    },
  );
});

test('OFR-8 (WALL-18053 #1 Switch Split): OVERRIDE_KEYSTONE_FACT_ENABLED and JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED are strictly independent and both require JUDGES_LAYERS_RULE_ENABLED', () => {
  const fact = 'that Mary is of the house of David';
  const state = makeOrder7State('CHALLENGER', 'CK', [fact]);
  const ansNoFact: JudgeConcedeAnswer = {
    id: 'CK',
    answer: 'OVERRIDE',
    lines: ['[DR2] We affirm Acts 2:30'],
    layers: { l1: 'Luke 1:34', l2: 'NOT LAID', l3: 'Matthew 1:18', l4: 'No quoted row or line words.' },
  };

  // (a) OVERRIDE_KEYSTONE_FACT_ENABLED=true + JUDGES_LAYERS_RULE_ENABLED=false -> OFF
  withEnv(
    {
      OVERRIDE_KEYSTONE_FACT_ENABLED: 'true',
      JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED: 'false',
      JUDGES_LAYERS_RULE_ENABLED: 'false',
    },
    () => {
      assert.equal(overrideKeystoneFactEnabled(), false);
      assert.equal(judgesWeighFirstOverrideEnabled(), false);
      assert.ok(buildPhase2B3RuleText('judge').includes(PHASE2_B3_LEGACY_KEYSTONE_OVERRIDE_SENTENCE));
      assert.equal(buildPhase2B3RuleText('judge').includes(OVERRIDE_KEYSTONE_DRAFT2_RULE), false);
    },
  );

  // (b) OVERRIDE_KEYSTONE_FACT_ENABLED=true + JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED=false + JL=true:
  //     override rule + 3-grounds + fact + Option 1 + NOT ENTERED ON, with ZERO Weigh First rule/fields!
  withEnv(
    {
      OVERRIDE_KEYSTONE_FACT_ENABLED: 'true',
      JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED: 'false',
      JUDGES_LAYERS_RULE_ENABLED: 'true',
    },
    () => {
      assert.equal(overrideKeystoneFactEnabled(), true);
      assert.equal(judgesWeighFirstOverrideEnabled(), false);

      const jSys = buildVerdictLedgerJudgeMessages(
        { topic: 'Did Christ have a biological father?', rounds: { CR1: 'r1', DR1: 'd1' }, judgesLayersRuleEnabled: true } as never,
        makeChecklist(),
      )[0].content;
      assert.equal(jSys.includes(WEIGH_FIRST_DRAFT7_RULE), false, 'Weigh First rule must be ABSENT when WF=false');
      assert.equal(jSys.includes('"meanings"'), false, 'Weigh First meanings field must be ABSENT when WF=false');
      assert.equal(jSys.includes('"rows_answered"'), false, 'Weigh First rows_answered field must be ABSENT when WF=false');

      const p2Call2 = buildPhase2JudgeCall2UserPrompt([], {
        concedeByCountEnabled: true,
        acknowledgmentEnabled: true,
        judgesLayersRuleEnabled: true,
      });
      assert.ok(p2Call2.includes(OVERRIDE_V2_DRAFT2_RULE));
      assert.ok(p2Call2.includes(OVERRIDE_V2_REPLY_FORM_FIELDS));
      assert.equal(p2Call2.includes(WEIGH_FIRST_DRAFT7_RULE), false);
      assert.equal(p2Call2.includes('"rows_answered"'), false);

      const chk = validateConcedeAnswersVsAcknowledgment([ansNoFact], [], state.phase2_entered_conceded!, [], state, 'judge');
      assert.equal(chk.defects.some(d => d.code === 'OVERRIDE_MISSING_FACT' || d.code === 'OVERRIDE_FORM_V2_DEFECT'), true);
      const chk3 = validateConcedeAnswersVsAcknowledgment(
        [{ ...ansNoFact, fact }],
        [],
        state.phase2_entered_conceded!,
        [],
        state,
        'judge',
      );
      assert.equal(chk3.defects.some(d => d.code === 'OVERRIDE_FORM_V2_DEFECT'), true);
    },
  );

  // (c) JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED=true + OVERRIDE_KEYSTONE_FACT_ENABLED=false + JL=true:
  //     Weigh First ON, with ZERO override rule / 3-grounds / fact / Option 1 / NOT ENTERED!
  withEnv(
    {
      OVERRIDE_KEYSTONE_FACT_ENABLED: 'false',
      JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED: 'true',
      JUDGES_LAYERS_RULE_ENABLED: 'true',
    },
    () => {
      assert.equal(overrideKeystoneFactEnabled(), false);
      assert.equal(judgesWeighFirstOverrideEnabled(), true);

      const jSys = buildVerdictLedgerJudgeMessages(
        { topic: 'Did Christ have a biological father?', rounds: { CR1: 'r1', DR1: 'd1' }, judgesLayersRuleEnabled: true } as never,
        makeChecklist(),
      )[0].content;
      assert.ok(jSys.includes(WEIGH_FIRST_DRAFT7_RULE), 'Weigh First rule must be PRESENT when WF=true');
      assert.ok(jSys.includes('"meanings"'));
      assert.ok(jSys.includes('"rows_answered"'));

      for (const role of ['judge', 'central_enforcer', 'final_oversight'] as const) {
        const b3 = buildPhase2B3RuleText(role);
        assert.ok(b3.includes(PHASE2_B3_LEGACY_KEYSTONE_OVERRIDE_SENTENCE));
        assert.equal(b3.includes(OVERRIDE_KEYSTONE_DRAFT2_RULE), false);
        assert.equal(b3.includes(OVERRIDE_KEYSTONE_FACT_FIRST_ASK), false);
      }

      const p2Call2 = buildPhase2JudgeCall2UserPrompt([], {
        concedeByCountEnabled: true,
        acknowledgmentEnabled: true,
        judgesLayersRuleEnabled: true,
      });
      assert.equal(p2Call2.includes('"fact":"..."'), false);

      const chk = validateConcedeAnswersVsAcknowledgment([ansNoFact], [], state.phase2_entered_conceded!, [], state, 'judge');
      assert.equal(chk.defects.some(d => d.code === 'OVERRIDE_MISSING_FACT'), false);
      assert.equal(chk.defects.some(d => d.code === 'OVERRIDE_QUOTES_NONE_OF_THREE'), false);

      const enf = applyEnforcerOverrideFactConsequence(
        [ansNoFact],
        [{ link_id: 'CK', code: 'OVERRIDE_MISSING_FACT', reason: 'missing', expected_facts: [fact] }],
        'central_enforcer',
        true,
      );
      assert.equal(enf.entered.length, 1);
      assert.equal(enf.not_entered.length, 0);

      const ledger = makeCleanLedger([{ ...ansNoFact, layers: VALID_LAYERS, override_missing_fact: true }]);
      const derived = deriveSeatOutcome(ledger, {
        entered_conceded_links: state.phase2_entered_conceded,
        concede_answers: ledger.concede_answers,
      });
      assert.equal(derived.challenge_standing, 'SELF-SUPPORTED', 'WF=true with OKF=false must not block judge override');
    },
  );
});

test('OFR-9 (WALL-18053 #2 N1): Failed/timed-out Enforcer send-back call omits unverified OVERRIDE and prints HELD: SEND-BACK CALL FAILED apart', async () => {
  await withEnv(
    {
      OVERRIDE_KEYSTONE_FACT_ENABLED: 'true',
      JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED: 'false',
      JUDGES_LAYERS_RULE_ENABLED: 'true',
      READERS_ENFORCERS_LAYERS_RULE_ENABLED: 'false',
      LEFT_OUT_LAYERS_CONSEQUENCE_ENABLED: 'false',
    },
    async () => {
      const fact = 'that Mary is of the house of David';
      const baseState = makeOrder7State('CHALLENGER', 'CK', [fact]);
      const makeEnfCp = (): DebateCheckpoint => {
        const cp = createInitialCheckpoint(
          {
            topic: 'Did Christ have a biological father?',
            defender_profile: 'plain',
            challenger_profile: 'plain',
            panel_size: 3,
            bad_testimony_dashboard: {
              enabled: true,
              partAEnabled: true,
              partBEnabled: true,
              acknowledgmentEnabled: true,
              concedeByCountEnabled: true,
              violationStatementsEnabled: false,
              order7KeystoneConcedeEnabled: true,
            },
          } as DebateCheckpoint['request'],
          'test-ofr-9',
        );
        cp.rounds = {
          CR1: 'DECLARED CHAIN:\nD1: Seed of David.\nD2: Joseph is the named Davidic father.',
          DR1: 'DECLARED CHAIN:\nC1: Conceived of Holy Ghost.\nCK: Christ had no human biological father.',
          DR2: '[DR2] We affirm Acts 2:30 that Christ is of the fruit of David\'s loins according to the flesh.',
        };
        cp.seats = {
          defender: { seat: 'defender', api_model: 'anthropic/claude-sonnet-5.6', fam: 'anthropic', max_tokens: 16384 },
          challenger: { seat: 'challenger', api_model: 'anthropic/claude-opus-5.6', fam: 'anthropic', max_tokens: 16384 },
          synthesis: { seat: 'synthesis', api_model: 'anthropic/claude-sonnet-5.6', fam: 'anthropic', max_tokens: 16384 },
          enforcer: { seat: 'enforcer', api_model: 'openai/gpt-6.2-sol', fam: 'openai', max_tokens: 32768 },
          enforcer2: { seat: 'enforcer2', api_model: 'meta/muse-ember-1.1', fam: 'meta', max_tokens: 32768 },
          panel: [],
          alternates: [],
        } as DebateCheckpoint['seats'];
        cp.canonical_checklist = makeChecklist();
        cp.bad_testimony_dashboard = JSON.parse(JSON.stringify(baseState));
        cp.panel_judgments = [
          {
            seat: 'sol',
            fam: 'openai',
            api_model: 'gpt-6.1-sol',
            role: 'panel',
            raw_text: '',
            verdict_tag: 'HELD',
            framework_verdict: 'HELD',
            defense_standing: 'SELF-SUPPORTED',
            challenge_standing: 'COLLAPSED',
            conceded_links: 0,
            challenger_conceded_links: 1,
            engine_result_word: 'DEFENDER WINS',
            verdict_ledger: makeCleanLedger([{ id: 'CK', answer: 'AGREE', layers: VALID_LAYERS }]),
            removed: false,
            drv_items: [],
            drv_uncured: 0,
            cure_skipped_trial_only: true,
            cure_llm_called: false,
            fum_called: false,
          } as unknown as DebateCheckpoint['panel_judgments'][number],
        ];
        return cp;
      };

      // Central Enforcer send-back throws timeout -> omitted from entered, recorded apart as HELD: SEND-BACK CALL FAILED
      const cpCe = await stageEnforcers(
        makeEnfCp(),
        makeMockTransports(req => {
          if (req.stage === 'WAVE_BJ_CENTRAL_ENFORCER_CONCEDE_SENDBACK') {
            throw new Error('HTTP 504 timeout during send-back');
          }
          return JSON.stringify({
            concede_answers: [{ id: 'CK', answer: 'OVERRIDE', lines: ['[DR2] We affirm Acts 2:30'], layers: VALID_LAYERS }],
            items: [],
          });
        }),
      );
      assert.equal(cpCe.bad_testimony_dashboard?.phase2_central_concede_answers?.length ?? 0, 0);
      assert.equal(cpCe.bad_testimony_dashboard?.phase2_central_concede_not_entered?.length, 1);
      assert.equal(cpCe.bad_testimony_dashboard?.phase2_central_concede_not_entered?.[0].status, 'HELD_SENDBACK_FAILED');
      assert.equal(cpCe.bad_testimony_dashboard?.phase2_central_concede_not_entered?.[0].reason, OVERRIDE_SENDBACK_FAILED_LABEL);
      const ceMd = renderBadTestimonyDashboardTranscriptSection(cpCe.bad_testimony_dashboard!);
      assert.ok(ceMd.includes(`- LINK CK: OVERRIDE [${OVERRIDE_SENDBACK_FAILED_LABEL}`));
      assert.equal(ceMd.includes('NOT ENTERED: OVERRIDE DOES NOT STATE THE FACT'), false);

      // Final Oversight send-back throws timeout -> omitted from entered, recorded apart as HELD: SEND-BACK CALL FAILED
      const ovCp = makeEnfCp();
      ovCp.stage_cursor = 'SENDBACK_REREAD_GATE';
      ovCp.central_enforcer_ref = {
        items: [],
        model: 'gpt-6.2-sol',
        at: '2026-12-24T00:00:00.000Z',
      } as DebateCheckpoint['central_enforcer_ref'];
      const cpOv = await stageSendbackRereadGate(
        ovCp,
        makeMockTransports(req => {
          if (req.stage.includes('POSTURE')) return 'I ACCEPT.';
          if (req.stage === 'WAVE_BJ_OVERSIGHT_FINAL_PHASE2_SENDBACK') {
            throw new Error('HTTP 504 timeout during oversight send-back');
          }
          return JSON.stringify({
            concede_answers: [{ id: 'CK', answer: 'OVERRIDE', lines: ['[DR2] We affirm Acts 2:30'], layers: VALID_LAYERS }],
            decisions: [],
          });
        }),
      );
      assert.equal(cpOv.bad_testimony_dashboard?.phase2_oversight_concede_answers?.length ?? 0, 0);
      assert.equal(cpOv.bad_testimony_dashboard?.phase2_oversight_concede_not_entered?.length, 1);
      assert.equal(cpOv.bad_testimony_dashboard?.phase2_oversight_concede_not_entered?.[0].status, 'HELD_SENDBACK_FAILED');
      assert.equal(cpOv.bad_testimony_dashboard?.phase2_oversight_concede_not_entered?.[0].reason, OVERRIDE_SENDBACK_FAILED_LABEL);
      const ovMd = renderBadTestimonyDashboardTranscriptSection(cpOv.bad_testimony_dashboard!);
      assert.ok(ovMd.includes(`- LINK CK: OVERRIDE [${OVERRIDE_SENDBACK_FAILED_LABEL}`));
    },
  );
});

test('OFR-10 (WALL-18055 #2a & #2b): Multi-answer-per-link Set semantics preserved (OFF & ON) AND failed Judge send-back records HELD: SEND-BACK CALL FAILED without dropping override', async () => {
  const fact = 'that Mary is of the house of David';
  const state = makeOrder7State('CHALLENGER', 'CK', [fact]);
  const ec = state.phase2_entered_conceded![0];
  const validOverrideNoFact: JudgeConcedeAnswer = {
    id: 'CK',
    answer: 'OVERRIDE',
    lines: ['[DR2] We affirm Acts 2:30'],
    layers: VALID_LAYERS,
  };
  const validOverrideWithFact: JudgeConcedeAnswer = {
    id: 'CK',
    answer: 'OVERRIDE',
    fact,
    lines: ['[DR2] We affirm Acts 2:30'],
    layers: VALID_LAYERS,
  };
  const secondAnswerAgree: JudgeConcedeAnswer = {
    id: 'CK',
    answer: 'AGREE',
    lines: ['[DR2] We affirm Acts 2:30'],
    layers: VALID_LAYERS,
  };

  // #2(a) Switch OFF: valid OVERRIDE followed by a second answer on the same link STILL keeps the OVERRIDE (exact live Set)
  withEnv(
    {
      OVERRIDE_KEYSTONE_FACT_ENABLED: 'false',
      JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED: 'false',
      JUDGES_LAYERS_RULE_ENABLED: 'true',
    },
    () => {
      const ledger = makeCleanLedger([validOverrideNoFact, secondAnswerAgree]);
      const d = deriveSeatOutcome(ledger, { entered_conceded_links: [ec], concede_answers: ledger.concede_answers });
      assert.equal(d.challenger_conceded_links, 0, 'Switch OFF must preserve live Set semantics across multiple entries per link');
      assert.equal(d.challenge_standing, 'SELF-SUPPORTED');
    },
  );

  // #2(a) Switch ON: valid OVERRIDE with fact followed by a second entry STILL keeps the OVERRIDE;
  //       whereas an OVERRIDE without fact stamped after completed send-back is excluded
  withEnv(
    {
      OVERRIDE_KEYSTONE_FACT_ENABLED: 'true',
      JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED: 'false',
      JUDGES_LAYERS_RULE_ENABLED: 'true',
    },
    () => {
      const ledgerGood = makeCleanLedger([validOverrideWithFact, secondAnswerAgree]);
      const dGood = deriveSeatOutcome(ledgerGood, { entered_conceded_links: [ec], concede_answers: ledgerGood.concede_answers });
      assert.equal(dGood.challenger_conceded_links, 0);
      assert.equal(dGood.challenge_standing, 'SELF-SUPPORTED');

      // Direct pre-send-back call (no completed send-back stamp) must NOT drop override before send-back
      const ledgerPreSb = makeCleanLedger([validOverrideNoFact]);
      const dPreSb = deriveSeatOutcome(ledgerPreSb, { entered_conceded_links: [ec], concede_answers: ledgerPreSb.concede_answers });
      assert.equal(dPreSb.challenger_conceded_links, 0, 'deriveSeatOutcome must NOT drop override before a completed send-back');
      assert.equal(dPreSb.challenge_standing, 'SELF-SUPPORTED');

      // After completed send-back: stamped override_missing_fact blocks bad OVERRIDE
      const ledgerPostSb = makeCleanLedger([{ ...validOverrideNoFact }]);
      stampJudgeOverrideMissingFactNotices(
        ledgerPostSb,
        'sol',
        [{ link_id: 'CK', code: 'OVERRIDE_MISSING_FACT', reason: 'missing', expected_facts: [fact] }],
        true,
      );
      const dPostSb = deriveSeatOutcome(ledgerPostSb, { entered_conceded_links: [ec], concede_answers: ledgerPostSb.concede_answers });
      assert.equal(dPostSb.challenger_conceded_links, 1);
      assert.equal(dPostSb.challenge_standing, 'COLLAPSED');
    },
  );

  // #2(b) Failed/timed-out Judge Step-2 send-back call (BOTH violationStatementsEnabled=false and =true):
  //       records HELD: SEND-BACK CALL FAILED apart on the judge's sheet AND does NOT drop the judge's override!
  await withEnv(
    {
      OVERRIDE_KEYSTONE_FACT_ENABLED: 'true',
      JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED: 'false',
      JUDGES_LAYERS_RULE_ENABLED: 'true',
      JUDGES_LEFT_OUT_LAYERS_CONSEQUENCE_ENABLED: 'false',
    },
    async () => {
      for (const violEnabled of [false, true]) {
        const initialLedger = makeCleanLedger([validOverrideNoFact]);
        const sendLine = buildKeystoneOverrideMissingFactSendBackLine('CK', [fact], 'judge');
        const cp: DebateCheckpoint = {
          run_token: `test-ofr-10-${violEnabled}`,
          topic: 'Did Christ have a biological father?',
          request: {
            bad_testimony_dashboard: {
              enabled: true,
              partAEnabled: true,
              partBEnabled: true,
              acknowledgmentEnabled: true,
              concedeByCountEnabled: true,
              violationStatementsEnabled: violEnabled,
              order7KeystoneConcedeEnabled: true,
            },
          } as DebateCheckpoint['request'],
          rounds: {
            CR1: 'D1: Seed of David. D2: Joseph is the named Davidic father.',
            DR1: 'C1: Conceived of Holy Ghost. CK: Christ had no human biological father.',
            DR2: '[DR2] We affirm Acts 2:30 that Christ is of the fruit of David\'s loins according to the flesh.',
          },
          canonical_checklist: makeChecklist(),
          bad_testimony_dashboard: JSON.parse(JSON.stringify(state)),
          panel_judgments: [
            {
              seat: 'sol',
              fam: 'openai',
              api_model: 'gpt-6.1-sol',
              role: 'panel',
              raw_text: '',
              verdict_tag: 'HELD',
              framework_verdict: 'HELD',
              defense_standing: 'SELF-SUPPORTED',
              challenge_standing: 'SELF-SUPPORTED',
              conceded_links: 0,
              challenger_conceded_links: 0,
              engine_result_word: 'UNDERDETERMINED',
              verdict_ledger: initialLedger,
              step2_pending_defects: [
                {
                  item_id: 'CK',
                  code: 'OVERRIDE_MISSING_FACT',
                  phase2_part: 'B3',
                  reason: 'missing fact',
                  send_line: sendLine,
                },
              ],
              conversation_messages: [{ role: 'user', content: 'judge call 2' }],
              removed: false,
              drv_items: [],
              drv_uncured: 0,
              cure_skipped_trial_only: true,
              cure_llm_called: false,
              fum_called: false,
            } as unknown as DebateCheckpoint['panel_judgments'][number],
          ],
          enforcer_log: [],
          call_costs: [],
          stage_cursor: 'PANEL_STEP2_RETRY',
        } as unknown as DebateCheckpoint;

        const res = await runWaveBjStep2RetryInFreshStep(
          cp,
          cp.panel_judgments,
          makeMockTransports(() => {
            throw new Error('HTTP 504 timeout on judge Step-2 send-back');
          }),
          'PANEL_JUDGING',
        );
        const seat = res.updatedOutcomes[0];
        assert.equal(seat.removed, false, `violEnabled=${violEnabled}: judge must not be disqualified on failed send-back`);
        const ca = seat.verdict_ledger?.concede_answers?.[0];
        assert.equal(ca?.override_sendback_status, 'HELD_SENDBACK_FAILED');
        assert.equal(ca?.override_missing_fact, undefined, 'Failed send-back must NOT stamp override_missing_fact');
        assert.ok(ca?.override_missing_fact_notice?.includes(`${OVERRIDE_SENDBACK_FAILED_LABEL} (sol)`));
        // Override NOT dropped on failed send-back -> challenger keystone STANDS on sol's sheet!
        assert.equal(seat.challenger_conceded_links, 0, `violEnabled=${violEnabled}: failed send-back must NOT drop judge override`);
        assert.equal(seat.challenge_standing, 'SELF-SUPPORTED');
        assert.equal(seat.derived_outcome?.chal_keystone, 'STANDS');
        assert.ok(seat.raw_text.includes('CONCEDE ANSWERS'));
        assert.ok(seat.raw_text.includes(`${OVERRIDE_SENDBACK_FAILED_LABEL} (sol)`));
        assert.equal(seat.raw_text.includes(OVERRIDE_DOES_NOT_STATE_FACT_LABEL), false);
      }
    },
  );
});
