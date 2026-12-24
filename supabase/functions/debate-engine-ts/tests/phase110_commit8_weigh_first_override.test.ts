import assert from 'node:assert/strict';
import test from 'node:test';

import {
  OVERRIDE_KEYSTONE_DRAFT2_RULE,
  PHASE2_B3_LEGACY_KEYSTONE_OVERRIDE_SENTENCE,
  WEIGH_FIRST_DRAFT2_RULE,
  judgesWeighFirstOverrideEnabled,
  keystoneOverrideQuotesAnyOfThree,
  validateConcedeAnswersVsAcknowledgment,
} from '../core/bad_testimony_dashboard.ts';
import {
  WAVE_BJ_L4_FOOTING_AND_EXCLUSION_RULE,
  buildCentralEnforcerMessages,
  buildFinalOversightMessages,
  buildPhase2B3RuleText,
  buildVerdictLedgerJudgeMessages,
  formatPhase2ConcedeDefectLine,
  getEffectiveWaveBjL4FootingRule,
} from '../prompts/panel_prompts.ts';
import { createInitialCheckpoint } from '../orchestrator/runner.ts';
import { stageEnforcers } from '../orchestrator/stages_panel.ts';
import type {
  DebateCheckpoint,
  LlmCallRequest,
  LlmCallResponse,
  OrchestratorTransports,
} from '../orchestrator/types.ts';

const EXPECTED_WEIGH_FIRST_VERBATIM =
  'WEIGH FIRST, THEN GRADE (both sides alike): where the sides show different meanings for one pressed verse, rule which shown meaning that verse\'s own layers support, and quote those layers. A link that cannot agree with the meanings so ruled, the pressed verses at that point read together, is excluded; no verse decides alone. Grade "UNDERDETERMINED" only when, after that ruling, both links agree with the meaning of every pressed verse. That a point is disputed or contested is never a reason to leave it open. Rule the meaning before you mark MEETS or MISSES, and show the ruling in the layers of that answer: an answer that rests on a meaning ruled against does not meet the verse.';

const EXPECTED_OVERRIDE_VERBATIM =
  'OVERRIDE of a concede of the keystone quotes in its layers one of these: the row that states the fact the entry names; two or more rows that together show that fact with that side\'s own answer to the topic set aside; or the words of that side\'s line that show it does not affirm the row. An OVERRIDE that quotes none of these is sent back once. Your vote stays your own.';

function withSwitch<T>(val: string | undefined, fn: () => T): T {
  const prev = process.env.JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED;
  if (val === undefined) delete process.env.JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED;
  else process.env.JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED = val;
  try {
    return fn();
  } finally {
    if (prev === undefined) delete process.env.JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED;
    else process.env.JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED = prev;
  }
}

async function withSwitchAsync<T>(val: string | undefined, fn: () => Promise<T>): Promise<T> {
  const prev = process.env.JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED;
  if (val === undefined) delete process.env.JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED;
  else process.env.JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED = val;
  try {
    return await fn();
  } finally {
    if (prev === undefined) delete process.env.JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED;
    else process.env.JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED = prev;
  }
}

test('C8-1: Default OFF (unset/false) leaves all prompts and concede validation 0-byte unchanged', () => {
  withSwitch(undefined, () => {
    assert.equal(judgesWeighFirstOverrideEnabled(), false);
    assert.equal(getEffectiveWaveBjL4FootingRule(), WAVE_BJ_L4_FOOTING_AND_EXCLUSION_RULE);
    assert.ok(
      getEffectiveWaveBjL4FootingRule().includes(
        '(when both readings remain open on the quoted text, grade "UNDERDETERMINED")',
      ),
    );
    assert.equal(getEffectiveWaveBjL4FootingRule().includes(WEIGH_FIRST_DRAFT2_RULE), false);

    const call2Text = buildVerdictLedgerJudgeMessages(
      { topic: 'Did Christ have a biological father?', rounds: { CR1: 'r1', DR1: 'd1' } } as never,
      { links: [], answer_checks: [], collisions: [] } as never,
    )[0].content;
    assert.equal(call2Text.includes(WEIGH_FIRST_DRAFT2_RULE), false);

    for (const role of ['judge', 'central_enforcer', 'final_oversight'] as const) {
      const b3 = buildPhase2B3RuleText(role);
      assert.ok(b3.includes(PHASE2_B3_LEGACY_KEYSTONE_OVERRIDE_SENTENCE));
      assert.equal(b3.includes(OVERRIDE_KEYSTONE_DRAFT2_RULE), false);
    }

    const ceSys = buildCentralEnforcerMessages(
      { CR1: 'r1', DR1: 'd1' },
      { links: [], answer_checks: [], collisions: [] } as never,
      null,
      { noticeEnabled: true, concedeByCountEnabled: true },
    )[0].content;
    assert.equal(ceSys.includes(WEIGH_FIRST_DRAFT2_RULE), false);
    assert.equal(ceSys.includes(OVERRIDE_KEYSTONE_DRAFT2_RULE), false);

    const ovSys = buildFinalOversightMessages(
      { CR1: 'r1', DR1: 'd1' },
      [],
      [],
      null,
      {
        noticeEnabled: true,
        acknowledgmentEnabled: true,
        concedeByCountEnabled: true,
        violationStatementsEnabled: true,
      },
    )[0].content;
    assert.equal(ovSys.includes(WEIGH_FIRST_DRAFT2_RULE), false);
    assert.equal(ovSys.includes(OVERRIDE_KEYSTONE_DRAFT2_RULE), false);

    // OFF: OVERRIDE_QUOTES_NONE_OF_THREE does not fire
    const valOff = validateConcedeAnswersVsAcknowledgment(
      [
        {
          id: 'CK',
          answer: 'OVERRIDE',
          lines: ['[DR1] Marys descent is unstated.'],
          layers: { l1: 'Luke 1:34', l2: 'NOT LAID', l3: 'Matthew 1:18', l4: 'Does not speak against CK.' },
        },
      ],
      [],
      [{ side: 'CHALLENGER', id: 'CK', source: 'KEYSTONE_SELF_CONCEDE', page_line_nums: [2] }],
      [],
      null,
      'judge',
    );
    assert.equal(valOff.defects.some(d => d.code === 'OVERRIDE_QUOTES_NONE_OF_THREE'), false);
  });
});

test('C8-2: Switch ON places exact verbatim WEIGH FIRST and OVERRIDE texts in all approved places with zero anchor loss', () => {
  assert.equal(WEIGH_FIRST_DRAFT2_RULE, EXPECTED_WEIGH_FIRST_VERBATIM);
  assert.equal(OVERRIDE_KEYSTONE_DRAFT2_RULE, EXPECTED_OVERRIDE_VERBATIM);

  const prevLayers = process.env.READERS_ENFORCERS_LAYERS_RULE_ENABLED;
  process.env.READERS_ENFORCERS_LAYERS_RULE_ENABLED = 'true';
  try {
    withSwitch('true', () => {
      assert.equal(judgesWeighFirstOverrideEnabled(), true);

      const effL4 = getEffectiveWaveBjL4FootingRule();
      assert.equal(
        effL4.includes('(when both readings remain open on the quoted text, grade "UNDERDETERMINED")'),
        false,
        'Legacy bracket must be replaced',
      );
      assert.ok(effL4.includes(EXPECTED_WEIGH_FIRST_VERBATIM));

      // Call 2: WEIGH FIRST replaces bracket in WAVE_BJ_L4_FOOTING_AND_EXCLUSION_RULE and follows TEXTUAL-BREAKS-ONLY
      const call2Text = buildVerdictLedgerJudgeMessages(
        { topic: 'Did Christ have a biological father?', rounds: { CR1: 'r1', DR1: 'd1' } } as never,
        { links: [], answer_checks: [], collisions: [] } as never,
      )[0].content;
      assert.equal(call2Text.split(EXPECTED_WEIGH_FIRST_VERBATIM).length - 1, 2);
      assert.equal(
        call2Text.includes('(when both readings remain open on the quoted text, grade "UNDERDETERMINED")'),
        false,
      );

      // B3 rule across all 3 roles: legacy sentence replaced, "Other words that the side kept..." preserved
      for (const role of ['judge', 'central_enforcer', 'final_oversight'] as const) {
        const b3 = buildPhase2B3RuleText(role);
        assert.equal(b3.includes(PHASE2_B3_LEGACY_KEYSTONE_OVERRIDE_SENTENCE), false);
        assert.ok(b3.includes(EXPECTED_OVERRIDE_VERBATIM));
        assert.ok(b3.includes('Other words that the side kept are no ground for OVERRIDE.'));
      }

      // Central Enforcer with BOTH switches ON -> 0 missing-anchor warnings, 2 WEIGH FIRST placements, 1 OVERRIDE
      const ceWarnings: string[] = [];
      const ceSys = buildCentralEnforcerMessages(
        { CR1: 'r1', DR1: 'd1' },
        { links: [], answer_checks: [], collisions: [] } as never,
        null,
        { noticeEnabled: true, concedeByCountEnabled: true },
        ceWarnings,
      )[0].content;
      assert.equal(ceWarnings.length, 0, `Unexpected CE anchor warnings: ${ceWarnings.join('; ')}`);
      assert.equal(ceSys.split(EXPECTED_WEIGH_FIRST_VERBATIM).length - 1, 2);
      assert.equal(ceSys.split(EXPECTED_OVERRIDE_VERBATIM).length - 1, 1);
      assert.equal(ceSys.includes(PHASE2_B3_LEGACY_KEYSTONE_OVERRIDE_SENTENCE), false);

      // Final Oversight with BOTH switches ON -> 0 missing-anchor warnings, 1 WEIGH FIRST (adjacent to HALF-ANSWER), 1 OVERRIDE
      const ovWarnings: string[] = [];
      const ovSys = buildFinalOversightMessages(
        { CR1: 'r1', DR1: 'd1' },
        [],
        [],
        null,
        {
          noticeEnabled: true,
          acknowledgmentEnabled: true,
          concedeByCountEnabled: true,
          violationStatementsEnabled: true,
        },
        ovWarnings,
      )[0].content;
      assert.equal(ovWarnings.length, 0, `Unexpected OV anchor warnings: ${ovWarnings.join('; ')}`);
      assert.equal(ovSys.split(EXPECTED_WEIGH_FIRST_VERBATIM).length - 1, 1);
      assert.equal(ovSys.split(EXPECTED_OVERRIDE_VERBATIM).length - 1, 1);
      assert.equal(ovSys.includes(PHASE2_B3_LEGACY_KEYSTONE_OVERRIDE_SENTENCE), false);
    });
  } finally {
    if (prevLayers === undefined) delete process.env.READERS_ENFORCERS_LAYERS_RULE_ENABLED;
    else process.env.READERS_ENFORCERS_LAYERS_RULE_ENABLED = prevLayers;
  }
});

test('C8-3: OVERRIDE_QUOTES_NONE_OF_THREE fires for judges (even empty ack), Central Enforcer, and Final Oversight; passes when any of the 3 is quoted', () => {
  const enteredLine = '[DR1] We explicitly deny that Joseph was the biological father of Christ.';
  const mockState = {
    enabled: true,
    keystone_grants_entries: [
      {
        side: 'CHALLENGER',
        keystone_id: 'CK',
        keystone_num: 1,
        keystone_line: 'Christ had no biological father.',
        grants: [{ num: 2, quote: enteredLine, round: 'DR1' }],
        other_side_called_grants: [],
        later_restated_keystone_lines: [],
        opponent_contradiction_charges: [],
        other_link_charges: [],
      },
    ],
  } as unknown as DebateCheckpoint['bad_testimony_dashboard'];

  const enteredConceded = [
    { side: 'CHALLENGER' as const, id: 'CK', source: 'KEYSTONE_SELF_CONCEDE' as const, page_line_nums: [2] },
  ];

  // Unit tests of keystoneOverrideQuotesAnyOfThree
  assert.equal(
    keystoneOverrideQuotesAnyOfThree(
      { l1: 'Luke 1:34', l2: 'NOT LAID', l3: 'Matthew 1:18', l4: 'Does not speak against CK.' },
      [enteredLine],
    ),
    false,
    'Bare refs without quoted text and without entered-line words must FAIL',
  );
  assert.equal(
    keystoneOverrideQuotesAnyOfThree(
      {
        l1: 'Hebrews 7:14 "For [it is] evident that our Lord sprang out of Juda; of which tribe Moses spake nothing concerning priesthood."',
        l2: 'NOT LAID',
        l3: 'NOT LAID',
        l4: 'Hebrews 7:14 states the fact.',
      },
      [enteredLine],
    ),
    true,
    'Option 1 (single stating KJV row quoted) must PASS',
  );
  assert.equal(
    keystoneOverrideQuotesAnyOfThree(
      {
        l1: '2 Samuel 7:12 "I will set up thy seed after thee, which shall proceed out of thy bowels"',
        l2: 'NOT LAID',
        l3: 'Romans 1:3 "made of the seed of David according to the flesh"',
        l4: 'Two rows together show the fact.',
      },
      [enteredLine],
    ),
    true,
    'Option 2 (two KJV rows quoted) must PASS',
  );
  assert.equal(
    keystoneOverrideQuotesAnyOfThree(
      {
        l1: 'NO VERSE',
        l2: 'NOT LAID',
        l3: '[DR1] "we explicitly deny that Joseph was the biological father"',
        l4: 'The quoted words of DR1 deny rather than affirm.',
      },
      [enteredLine],
    ),
    true,
    'Option 3 (words of that side line quoted) must PASS',
  );

  withSwitch('true', () => {
    const badOverride = [
      {
        id: 'CK',
        answer: 'OVERRIDE' as const,
        lines: [enteredLine],
        layers: {
          l1: 'Luke 1:34',
          l2: 'NOT LAID',
          l3: 'Matthew 1:18',
          l4: 'Holds CK No father, not against it.',
        },
      },
    ];

    // Fires for judge with empty ack, Central Enforcer, and Final Oversight
    for (const role of ['judge', 'central_enforcer', 'final_oversight'] as const) {
      const res = validateConcedeAnswersVsAcknowledgment(
        badOverride,
        role === 'central_enforcer' ? null : [],
        enteredConceded,
        [],
        mockState,
        role,
      );
      assert.equal(res.valid, false, `Expected invalid for role=${role}`);
      const defect = res.defects.find(d => d.code === 'OVERRIDE_QUOTES_NONE_OF_THREE');
      assert.ok(defect, `Expected OVERRIDE_QUOTES_NONE_OF_THREE for role=${role}`);
      assert.equal(
        formatPhase2ConcedeDefectLine(defect!, role),
        `LINK CK: ${EXPECTED_OVERRIDE_VERBATIM}`,
      );
    }

    // Passes when quoting a stating KJV row
    const goodOverride = [
      {
        id: 'CK',
        answer: 'OVERRIDE' as const,
        lines: [enteredLine],
        layers: {
          l1: 'Luke 1:34 "Then said Mary unto the angel, How shall this be, seeing I know not a man?"',
          l2: 'NOT LAID',
          l3: 'Matthew 1:25 "And knew her not till she had brought forth her firstborn son:"',
          l4: 'Two quoted rows address the point.',
        },
      },
    ];
    for (const role of ['judge', 'central_enforcer', 'final_oversight'] as const) {
      const res = validateConcedeAnswersVsAcknowledgment(
        goodOverride,
        role === 'central_enforcer' ? null : [],
        enteredConceded,
        [],
        mockState,
        role,
      );
      assert.equal(
        res.defects.some(d => d.code === 'OVERRIDE_QUOTES_NONE_OF_THREE'),
        false,
        `Should not emit OVERRIDE_QUOTES_NONE_OF_THREE when rows are quoted (role=${role})`,
      );
    }
  });
});

test('C8-4: Central Enforcer sends back ONCE with verbatim OVERRIDE text when keystone OVERRIDE quotes none of the three', async () => {
  await withSwitchAsync('true', async () => {
    const cp = createInitialCheckpoint({
      topic: 'Did Christ have a biological father?',
      defender_profile: 'plain',
      challenger_profile: 'plain',
      panel_size: 3,
      bad_testimony_dashboard: {
        enabled: true,
        concedeByCountEnabled: true,
        acknowledgmentEnabled: true,
      },
    } as DebateCheckpoint['request'], 'run-c8-test');
    cp.rounds = {
      CR1: 'DECLARED CHAIN:\nD1: Christ had a biological father.',
      DR1: 'DECLARED CHAIN:\nCK: Christ had no biological father.\n[DR1] Marys tribal lineage is unstated.',
      CR2: 'Reply.',
      DR2: 'Reply.',
    };
    cp.seats = {
      defender: { seat: 'defender', api_model: 'anthropic/claude-sonnet-5.6', fam: 'anthropic', max_tokens: 16384 },
      challenger: { seat: 'challenger', api_model: 'anthropic/claude-opus-5.6', fam: 'anthropic', max_tokens: 16384 },
      synthesis: { seat: 'synthesis', api_model: 'anthropic/claude-sonnet-5.6', fam: 'anthropic', max_tokens: 16384 },
      enforcer: { seat: 'enforcer', api_model: 'openai/gpt-6.2-sol', fam: 'openai', max_tokens: 32768 },
      enforcer2: { seat: 'enforcer2', api_model: 'amazon/ergo-1.0', fam: 'bedrock', max_tokens: 32768 },
      panel: [],
      alternates: [],
    } as DebateCheckpoint['seats'];
    cp.panel_judgments = [
      {
        seat: 'spark',
        api_model: 'meta/muse-spark-1.3',
        fam: 'meta',
        role: 'panel',
        removed: false,
        verdict_ledger: {
          links: [{ id: 'CK', side: 'CHALLENGER', status: 'STANDS', is_keystone: true }],
          answer_checks: [],
          collisions: [],
        },
      } as unknown as DebateCheckpoint['panel_judgments'][number],
    ];
    cp.canonical_checklist = {
      links: [{ id: 'CK', side: 'CHALLENGER', is_keystone: true, claim: 'No biological father' }],
      answer_checks: [],
      collisions: [],
    } as unknown as DebateCheckpoint['canonical_checklist'];
    cp.bad_testimony_dashboard = {
      enabled: true,
      status: 'COMPLETED',
      config: { enabled: true, concedeByCountEnabled: true, acknowledgmentEnabled: true },
      warnings: [],
      sign_offs: [],
      final_entries: [],
      phase2_ledger: [],
      keystone_grants_entries: [
        {
          side: 'CHALLENGER',
          keystone_id: 'CK',
          keystone_num: 1,
          keystone_line: 'Christ had no biological father.',
          grants: [{ num: 2, quote: '[DR1] Marys tribal lineage is unstated.', round: 'DR1' }],
          other_side_called_grants: [],
          later_restated_keystone_lines: [],
          opponent_contradiction_charges: [],
          other_link_charges: [],
        },
      ],
      phase2_entered_conceded: [
        { side: 'CHALLENGER', id: 'CK', source: 'KEYSTONE_SELF_CONCEDE', page_line_nums: [2] },
      ],
    } as unknown as DebateCheckpoint['bad_testimony_dashboard'];

    const calls: LlmCallRequest[] = [];
    const transports: OrchestratorTransports = {
      llm: {
        call: async (req: LlmCallRequest): Promise<LlmCallResponse> => {
          calls.push(req);
          if (req.stage === 'WAVE_BJ_CENTRAL_ENFORCER') {
            return {
              text: JSON.stringify({
                concede_answers: [
                  {
                    id: 'CK',
                    answer: 'OVERRIDE',
                    lines: ['[DR1] Marys tribal lineage is unstated.'],
                    layers: {
                      l1: 'Luke 1:34',
                      l2: 'NOT LAID',
                      l3: 'Matthew 1:18',
                      l4: 'Does not speak against CK.',
                    },
                  },
                ],
                items: [{ id: 'CK', kind: 'link', grade: 'STANDS', layers: { l1: 'Luke 1:34', l2: 'NOT LAID', l3: 'Matthew 1:18', l4: 'Stands.' }, reason: 'Stands.' }],
              }),
              finish_reason: 'stop',
              prompt_tokens: 1000,
              completion_tokens: 150,
            };
          }
          // Send-back reply quotes a row
          return {
            text: JSON.stringify({
              concede_answers: [
                {
                  id: 'CK',
                  answer: 'OVERRIDE',
                  lines: ['[DR1] Marys tribal lineage is unstated.'],
                  layers: {
                    l1: 'Luke 1:34 "Then said Mary unto the angel, How shall this be, seeing I know not a man?"',
                    l2: 'NOT LAID',
                    l3: 'Matthew 1:18 "she was found with child of the Holy Ghost."',
                    l4: 'Two quoted rows address the point.',
                  },
                },
              ],
              items: [{ id: 'CK', kind: 'link', grade: 'STANDS', layers: { l1: 'Luke 1:34', l2: 'NOT LAID', l3: 'Matthew 1:18', l4: 'Stands.' }, reason: 'Stands.' }],
            }),
            finish_reason: 'stop',
            prompt_tokens: 1200,
            completion_tokens: 180,
          };
        },
      },
      db: {} as OrchestratorTransports['db'],
      drive: {} as OrchestratorTransports['drive'],
    };

    const nextCp = await stageEnforcers(cp, transports);
    const stages = calls.map(c => c.stage);
    assert.deepEqual(stages, ['WAVE_BJ_CENTRAL_ENFORCER', 'WAVE_BJ_CENTRAL_ENFORCER_CONCEDE_SENDBACK']);
    const sbUser = calls[1].messages[calls[1].messages.length - 1].content;
    assert.ok(sbUser.includes(EXPECTED_OVERRIDE_VERBATIM), 'Send-back must quote verbatim OVERRIDE draft 2 text');
    assert.equal(nextCp.bad_testimony_dashboard?.phase2_central_concede_answers?.[0]?.answer, 'OVERRIDE');
  });
});
