import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

import {
  OVERRIDE_KEYSTONE_DRAFT2_RULE,
  PHASE2_B3_LEGACY_KEYSTONE_OVERRIDE_SENTENCE,
  ROWS_NOT_ANSWERED_LABEL,
  RULING_AND_GRADE_DIFFER_LABEL,
  WEIGH_FIRST_DRAFT7_RULE,
  WEIGH_FIRST_MEANINGS_SPEC,
  WEIGH_FIRST_ROWS_ANSWERED_SPEC,
  judgesWeighFirstOverrideEnabled,
  keystoneOverrideQuotesAnyOfThree,
  toPlainEnglishV3Fault,
  validateConcedeAnswersVsAcknowledgment,
} from '../core/bad_testimony_dashboard.ts';
import {
  extractLaidRowsAtVerse,
  extractLaidVersesForAnswerCheckAndComputeOmitted,
} from '../core/panel_pipeline.ts';
import {
  applyJudgeOversightAnswers,
  applyReconsiderationAndOversight,
  applyTempLayerStatementReply,
  deriveSeatOutcome,
  extractCanonicalChecklist,
  isNonTrivialWordsQuote,
  isWeighFirstFormDefect,
  mergeLedgerPreservingEarlierValidGrades,
  normalizeKjvWordsForSubstring,
  parseJudgeLedgerJson,
  parseJudgeOversightAnswersJson,
  parseTempLayerStatementReply,
  renderLedgerMarkdown,
  stampUnresolvedWeighFirstLacks,
  validateJudgeLedger,
  validateWeighFirstAnswerCheck,
  validateWeighFirstCollision,
  type VerdictLedger,
} from '../core/verdict_ledger.ts';
import {
  WAVE_BJ_L4_FOOTING_AND_EXCLUSION_RULE,
  buildCentralEnforcerMessages,
  buildFinalOversightMessages,
  buildPhase2B3RuleText,
  buildPhase2JudgeCall2UserPrompt,
  buildReconsiderationUserPrompt,
  buildVerdictLedgerJudgeMessages,
  buildVerdictLedgerRetryUserPrompt,
  formatPhase2ConcedeDefectLine,
  getEffectiveWaveBjL4FootingRule,
} from '../prompts/panel_prompts.ts';
import { createInitialCheckpoint } from '../orchestrator/runner.ts';
import { runWaveBjStep2RetryInFreshStep, stageEnforcers } from '../orchestrator/stages_panel.ts';
import type {
  DebateCheckpoint,
  JudgeSeatOutcome,
  LlmCallRequest,
  LlmCallResponse,
  OrchestratorTransports,
} from '../orchestrator/types.ts';

const EXPECTED_WEIGH_FIRST_D7_VERBATIM = [
  'WEIGH FIRST, THEN GRADE (both sides alike): where the sides show different meanings for one pressed verse, rule which shown meaning that verse\'s own layers support, and quote those layers. Fill `meanings` before the grade: for each side, the meaning it shows for the pressed verse, its `footing`, and your ruling. `verse` names the one pressed verse you rule on. A ruling holds at that verse and at no other.',
  '`footing` holds the lower layers that side laid for the meaning, each with its link to the meaning. Where the words of a laid row state the meaning, that row is its footing. Where the meaning is an inference, this rule governs: "A Layer 4 step exists only when it stands on at least two of the lower layers, shown, with the link from each to the inference. An inference that shows fewer than two is not Layer 4. It is the reader\'s opinion, and it has no place in a finding." For each part of the inference that carries it, find the laid layer or layers that lead to that part, with that side\'s own answer to the topic set aside; where the meaning is itself that answer, without taking it as given. A part with none is unlinked. Do not supply a verse or a fact that side did not lay. Read each verse for its meaning and judge the whole chain; no single verse need state the meaning.',
  '"RULED AGAINST": a quoted row, or a word of the verse, stands that the meaning cannot agree with. `against` quotes it and states why both cannot stand. That no row states the meaning is never a reason.',
  '"UNFOOTED": the meaning is an inference that fails the rule quoted above, or a part of it is unlinked. `unlinked` holds the words of that part.',
  '"AGREES": neither, with `footing` shown.',
  'Two meanings that cannot both stand in the verse are never both "AGREES"; where both are, `both_agree` shows how both stand, with the layers each side laid. Where both meanings are ruled against, the grade breaks the pressed link.',
  'The checklist prints the rows each side laid at that verse and marks those of its last answer there. For a meaning ruled against or "UNFOOTED", and for every MISSES, `rows_answered` answers each marked row of that side, one entry for one row.',
  'A link that cannot agree with the meanings so ruled, the pressed verses at that point read together, is excluded; no verse decides alone. An "UNFOOTED" meaning is no break, excludes no link, and is no ground against the other side\'s link; a link whose [L4] is that meaning is graded under UNFOOTED_L4 (a). Grade "UNDERDETERMINED" only when, after that ruling, both links agree with the meaning of every pressed verse, or when the meaning of the pressed link\'s own side is "UNFOOTED". That a point is disputed or contested is never a reason to leave it open.',
  'Rule the meaning before you mark MEETS or MISSES, and show the ruling in the layers of that answer: an answer that rests on a meaning ruled against at that verse does not meet it. MISSES rests on that answer\'s own rows at its own verse. A break or a ruling at another verse is never its ground.',
].join('\n');

const EXPECTED_MEANINGS_SPEC =
  'On every collision, whatever the grade:\n' +
  '"meanings":[{"side":"DEFENDER","meaning":"...","footing":[{"row":"Book Ch:V or <[L2] word>","layer":"L1|L2|L3","words":"<words quoted from that row>","link":"<how these words lead to the meaning>"}],"ruling":"AGREES|RULED AGAINST|UNFOOTED","against":{"row":"Book Ch:V or <word of the verse>","words":"<words quoted>","why":"<why both cannot stand>"},"unlinked":"<words of the meaning, copied>"},{"side":"CHALLENGER", the same fields}],"both_agree":"<only where both rulings are AGREES>"\n' +
  '`against` only with RULED AGAINST. `unlinked` only with UNFOOTED. `footing` holds the layers that carry the meaning, not every row laid. A side that shows no meaning for the verse: "meaning":"NOT SHOWN", with no ruling. The present rule for an unanswered verse governs there.';

const EXPECTED_ROWS_ANSWERED_SPEC =
  'Where a meaning is ruled against or UNFOOTED, and on every MISSES:\n' +
  '"rows_answered":[{"row":"Book Ch:V","words":"<words quoted from this row>","answer":"<one sentence: how this row agrees with your ruling>"}]\n' +
  'For an UNFOOTED meaning, `answer` states what link from this row to the inference is not shown. A MISSES given for a half answer, with that side\'s meaning not ruled against, adds "missed_half":"<the words of the pressed verse the answer leaves out>".';

const EXPECTED_OVERRIDE_VERBATIM =
  'OVERRIDE of a concede of the keystone quotes in its layers one of these: the row that states the fact the entry names; two or more rows that together show that fact with that side\'s own answer to the topic set aside; or the words of that side\'s line that show it does not affirm the row. An OVERRIDE that quotes none of these is sent back once. Your vote stays your own.';

function withSwitches<T>(
  wfVal: string | undefined,
  jlVal: string | undefined,
  fn: () => T,
  okfVal?: string | undefined,
): T {
  const prevWf = process.env.JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED;
  const prevJl = process.env.JUDGES_LAYERS_RULE_ENABLED;
  const prevOkf = process.env.OVERRIDE_KEYSTONE_FACT_ENABLED;
  if (wfVal === undefined) delete process.env.JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED;
  else process.env.JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED = wfVal;
  if (jlVal === undefined) delete process.env.JUDGES_LAYERS_RULE_ENABLED;
  else process.env.JUDGES_LAYERS_RULE_ENABLED = jlVal;
  if (okfVal === undefined) delete process.env.OVERRIDE_KEYSTONE_FACT_ENABLED;
  else process.env.OVERRIDE_KEYSTONE_FACT_ENABLED = okfVal;
  try {
    return fn();
  } finally {
    if (prevWf === undefined) delete process.env.JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED;
    else process.env.JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED = prevWf;
    if (prevJl === undefined) delete process.env.JUDGES_LAYERS_RULE_ENABLED;
    else process.env.JUDGES_LAYERS_RULE_ENABLED = prevJl;
    if (prevOkf === undefined) delete process.env.OVERRIDE_KEYSTONE_FACT_ENABLED;
    else process.env.OVERRIDE_KEYSTONE_FACT_ENABLED = prevOkf;
  }
}

async function withSwitchesAsync<T>(
  wfVal: string | undefined,
  jlVal: string | undefined,
  fn: () => Promise<T>,
  okfVal?: string | undefined,
): Promise<T> {
  const prevWf = process.env.JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED;
  const prevJl = process.env.JUDGES_LAYERS_RULE_ENABLED;
  const prevOkf = process.env.OVERRIDE_KEYSTONE_FACT_ENABLED;
  if (wfVal === undefined) delete process.env.JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED;
  else process.env.JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED = wfVal;
  if (jlVal === undefined) delete process.env.JUDGES_LAYERS_RULE_ENABLED;
  else process.env.JUDGES_LAYERS_RULE_ENABLED = jlVal;
  if (okfVal === undefined) delete process.env.OVERRIDE_KEYSTONE_FACT_ENABLED;
  else process.env.OVERRIDE_KEYSTONE_FACT_ENABLED = okfVal;
  try {
    return await fn();
  } finally {
    if (prevWf === undefined) delete process.env.JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED;
    else process.env.JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED = prevWf;
    if (prevJl === undefined) delete process.env.JUDGES_LAYERS_RULE_ENABLED;
    else process.env.JUDGES_LAYERS_RULE_ENABLED = prevJl;
    if (prevOkf === undefined) delete process.env.OVERRIDE_KEYSTONE_FACT_ENABLED;
    else process.env.OVERRIDE_KEYSTONE_FACT_ENABLED = prevOkf;
  }
}

test('C8-1: Default OFF (unset, false, or WF=true with JL=false) leaves all prompts, checklists, and concede validation 0-byte unchanged', () => {
  for (const [wf, jl] of [
    [undefined, undefined],
    ['false', 'true'],
    ['true', undefined],
    ['true', 'false'],
  ] as const) {
    withSwitches(wf, jl, () => {
      assert.equal(judgesWeighFirstOverrideEnabled(), false, `Expected OFF for wf=${wf} jl=${jl}`);
      assert.equal(getEffectiveWaveBjL4FootingRule(), WAVE_BJ_L4_FOOTING_AND_EXCLUSION_RULE);
      assert.ok(
        getEffectiveWaveBjL4FootingRule().includes(
          '(when both readings remain open on the quoted text, grade "UNDERDETERMINED")',
        ),
      );
      assert.equal(getEffectiveWaveBjL4FootingRule().includes(WEIGH_FIRST_DRAFT7_RULE), false);

      const call2Text = buildVerdictLedgerJudgeMessages(
        { topic: 'Did Christ have a biological father?', rounds: { CR1: 'r1', DR1: 'd1' } } as never,
        { links: [], answer_checks: [], collisions: [] } as never,
      )[0].content;
      assert.equal(call2Text.includes(WEIGH_FIRST_DRAFT7_RULE), false);
      assert.equal(call2Text.includes('rows_answered'), false);
      assert.equal(call2Text.includes('both_agree'), false);
      assert.ok(call2Text.includes('4-PART BROKEN BAR'));

      const p2Call2 = buildPhase2JudgeCall2UserPrompt([], {
        acknowledgmentEnabled: true,
        statementHeldAgainstGradesEnabled: true,
        concedeByCountEnabled: true,
        violationStatementsEnabled: true,
      });
      assert.equal(p2Call2.includes('rows_answered'), false);

      const retryOff = buildVerdictLedgerRetryUserPrompt([{ item_id: 'P1', code: 'MISSING_FOUR_PARTS', reason: 'test' }]);
      assert.equal(retryOff.includes('rows_answered'), false);

      const reconOff = buildReconsiderationUserPrompt([], false);
      assert.equal(reconOff.includes('rows_answered'), false);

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
      assert.equal(ceSys.includes(WEIGH_FIRST_DRAFT7_RULE), false);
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
      assert.equal(ovSys.includes(WEIGH_FIRST_DRAFT7_RULE), false);
      assert.equal(ovSys.includes(OVERRIDE_KEYSTONE_DRAFT2_RULE), false);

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
  }
});

test('C8-2: Switch ON (WF=true AND JL=true) places exact verbatim Draft 7 texts 1x each in Judges, Central Enforcer, and Final Oversight with zero anchor loss', () => {
  assert.equal(WEIGH_FIRST_DRAFT7_RULE, EXPECTED_WEIGH_FIRST_D7_VERBATIM);
  assert.equal(WEIGH_FIRST_MEANINGS_SPEC, EXPECTED_MEANINGS_SPEC);
  assert.equal(WEIGH_FIRST_ROWS_ANSWERED_SPEC, EXPECTED_ROWS_ANSWERED_SPEC);
  assert.equal(OVERRIDE_KEYSTONE_DRAFT2_RULE, EXPECTED_OVERRIDE_VERBATIM);

  const prevLayers = process.env.READERS_ENFORCERS_LAYERS_RULE_ENABLED;
  process.env.READERS_ENFORCERS_LAYERS_RULE_ENABLED = 'true';
  try {
    withSwitches('true', 'true', () => {
      assert.equal(judgesWeighFirstOverrideEnabled(), true);

      const effL4 = getEffectiveWaveBjL4FootingRule();
      assert.equal(
        effL4.includes('(when both readings remain open on the quoted text, grade "UNDERDETERMINED")'),
        false,
        'Legacy bracket must be replaced',
      );
      assert.ok(effL4.includes(EXPECTED_WEIGH_FIRST_D7_VERBATIM));

      // 1-call Judge prompt: WEIGH FIRST Draft 7 exactly 1x (no duplicate!) + both field specs 1x + 4-PART BROKEN BAR
      const call2Text = buildVerdictLedgerJudgeMessages(
        { topic: 'Did Christ have a biological father?', rounds: { CR1: 'r1', DR1: 'd1' }, judgesLayersRuleEnabled: true } as never,
        { links: [], answer_checks: [], collisions: [] } as never,
      )[0].content;
      assert.equal(call2Text.split(EXPECTED_WEIGH_FIRST_D7_VERBATIM).length - 1, 1);
      assert.equal(call2Text.split(EXPECTED_MEANINGS_SPEC).length - 1, 1);
      assert.equal(call2Text.split(EXPECTED_ROWS_ANSWERED_SPEC).length - 1, 1);
      assert.ok(call2Text.includes('4-PART BROKEN BAR'));
      assert.ok(call2Text.includes('"meanings":['));
      assert.ok(call2Text.includes('"rows_answered":['));
      assert.ok(call2Text.includes('"missed_half":'));
      assert.equal(call2Text.includes('"answer_rows"'), false);
      assert.equal(
        call2Text.includes('(when both readings remain open on the quoted text, grade "UNDERDETERMINED")'),
        false,
      );

      // Phase 2 Call 2 with layers ON carries Draft 7 exactly 1x + schema fields
      const p2Call2 = buildPhase2JudgeCall2UserPrompt([], {
        acknowledgmentEnabled: true,
        statementHeldAgainstGradesEnabled: true,
        concedeByCountEnabled: true,
        violationStatementsEnabled: true,
        judgesLayersRuleEnabled: true,
      });
      assert.equal(p2Call2.split(EXPECTED_WEIGH_FIRST_D7_VERBATIM).length - 1, 1);
      assert.equal(p2Call2.split(EXPECTED_MEANINGS_SPEC).length - 1, 1);
      assert.equal(p2Call2.split(EXPECTED_ROWS_ANSWERED_SPEC).length - 1, 1);
      assert.ok(p2Call2.includes('"rows_answered":['));
      assert.equal(p2Call2.includes('"answer_rows"'), false);

      // Step 2 retry prompt & E-RECON prompt carry Draft 7 fields when ON
      const retryOn = buildVerdictLedgerRetryUserPrompt([
        { item_id: 'P1', code: 'WEIGH_FIRST_ROWS_NOT_ANSWERED', reason: 'test' },
      ]);
      assert.ok(retryOn.includes('`meanings`') && retryOn.includes('`rows_answered`') && retryOn.includes('`missed_half`'));
      const reconOn = buildReconsiderationUserPrompt([], false);
      assert.ok(reconOn.includes('"meanings":[') && reconOn.includes('"rows_answered":[') && reconOn.includes('"missed_half":'));

      // Draft 8 s7.1: Weigh First ON alone carries NONE of the override-of-a-concede text!
      for (const role of ['judge', 'central_enforcer', 'final_oversight'] as const) {
        const b3WfOnly = buildPhase2B3RuleText(role);
        assert.equal(b3WfOnly.includes(EXPECTED_OVERRIDE_VERBATIM), false);
        assert.ok(b3WfOnly.includes(PHASE2_B3_LEGACY_KEYSTONE_OVERRIDE_SENTENCE));
      }

      // Central Enforcer with WF+JL ON (OKF OFF) -> 0 missing-anchor warnings, 1 WEIGH FIRST, 0 OVERRIDE
      const ceWarnings: string[] = [];
      const ceSys = buildCentralEnforcerMessages(
        { CR1: 'r1', DR1: 'd1' },
        { links: [], answer_checks: [], collisions: [] } as never,
        null,
        { noticeEnabled: true, concedeByCountEnabled: true },
        ceWarnings,
      )[0].content;
      assert.equal(ceWarnings.length, 0, `Unexpected CE anchor warnings: ${ceWarnings.join('; ')}`);
      assert.equal(ceSys.split(EXPECTED_WEIGH_FIRST_D7_VERBATIM).length - 1, 1);
      assert.equal(ceSys.split(EXPECTED_OVERRIDE_VERBATIM).length - 1, 0);

      // Final Oversight with WF+JL ON (OKF OFF) -> 0 missing-anchor warnings, 1 WEIGH FIRST, 0 OVERRIDE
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
      assert.equal(ovSys.split(EXPECTED_WEIGH_FIRST_D7_VERBATIM).length - 1, 1);
      assert.equal(ovSys.split(EXPECTED_OVERRIDE_VERBATIM).length - 1, 0);
    });
    // With OVERRIDE_KEYSTONE_FACT_ENABLED=true AND JL=true, B3 override sentence switches cleanly
    withSwitches(undefined, 'true', () => {
      for (const role of ['judge', 'central_enforcer', 'final_oversight'] as const) {
        const b3 = buildPhase2B3RuleText(role);
        assert.equal(b3.includes(PHASE2_B3_LEGACY_KEYSTONE_OVERRIDE_SENTENCE), false);
        assert.ok(b3.includes(EXPECTED_OVERRIDE_VERBATIM));
        assert.ok(b3.includes('Other words that the side kept are no ground for OVERRIDE.'));
      }
    }, 'true');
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

  assert.equal(
    keystoneOverrideQuotesAnyOfThree(
      { l1: 'Luke 1:34', l2: 'NOT LAID', l3: 'Matthew 1:18', l4: 'Does not speak against CK.' },
      [enteredLine],
    ),
    false,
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
  );

  withSwitches(undefined, 'true', () => {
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
      assert.equal(formatPhase2ConcedeDefectLine(defect!, role), `LINK CK: ${EXPECTED_OVERRIDE_VERBATIM}`);
    }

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
      assert.equal(res.defects.some(d => d.code === 'OVERRIDE_QUOTES_NONE_OF_THREE'), false);
    }
  }, 'true');
});

test('C8-4: Central Enforcer sends back ONCE with verbatim OVERRIDE text when keystone OVERRIDE quotes none of the three', async () => {
  await withSwitchesAsync(undefined, 'true', async () => {
    const cp = createInitialCheckpoint(
      {
        topic: 'Did Christ have a biological father?',
        defender_profile: 'plain',
        challenger_profile: 'plain',
        panel_size: 3,
        bad_testimony_dashboard: {
          enabled: true,
          concedeByCountEnabled: true,
          acknowledgmentEnabled: true,
        },
      } as DebateCheckpoint['request'],
      'run-c8-test',
    );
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
      defender_links: [],
      challenger_links: [{ id: 'CK', side: 'CHALLENGER', num: 0, is_keystone: true, claim: 'No biological father' }],
      pressed_verses: [],
      collisions: [],
    };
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
                items: [
                  {
                    id: 'CK',
                    kind: 'link',
                    grade: 'STANDS',
                    layers: { l1: 'Luke 1:34', l2: 'NOT LAID', l3: 'Matthew 1:18', l4: 'Stands.' },
                    reason: 'Stands.',
                  },
                ],
              }),
              finish_reason: 'stop',
              prompt_tokens: 1000,
              completion_tokens: 150,
            };
          }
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
              items: [
                {
                  id: 'CK',
                  kind: 'link',
                  grade: 'STANDS',
                  layers: { l1: 'Luke 1:34', l2: 'NOT LAID', l3: 'Matthew 1:18', l4: 'Stands.' },
                  reason: 'Stands.',
                },
              ],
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
    assert.deepEqual(
      calls.map(c => c.stage),
      ['WAVE_BJ_CENTRAL_ENFORCER', 'WAVE_BJ_CENTRAL_ENFORCER_CONCEDE_SENDBACK'],
    );
    const sbUser = calls[1].messages[calls[1].messages.length - 1].content;
    assert.ok(sbUser.includes(EXPECTED_OVERRIDE_VERBATIM));
    assert.equal(nextCp.bad_testimony_dashboard?.phase2_central_concede_answers?.[0]?.answer, 'OVERRIDE');
  }, 'true');
});

test('C8-5: Per-line -- MEANS: press-line + ANSWER block extractor & checklist printing (synthetic zero-bleed + real ts73 checkpoint)', () => {
  const synthRounds: Record<string, string> = {
    CR1: [
      'DECLARED CHAIN:',
      'D1: Seed proceeds out of David loins.',
      '[L1] Acts 2:30 "of the fruit of his loins, according to the flesh"',
      '[L2] osphys (G3751)',
      '[L3] 2 Samuel 7:12; Romans 1:3',
      '[L4] Davidic flesh seed.',
    ].join('\n'),
    CR2: 'ANSWER: Matthew 1:19\n[L1] Matthew 1:19 "Then Joseph her husband"\n[L2] paradeigmatizo (G3856)\n[L3] Hebrews 6:6; Matthew 1:24\n[L4] Social shame.',
    CR3: [
      'UNSUPPORTED-L4 PREMISES:',
      '1. LINK 1: Acts 2:30 "of the fruit of his loins" -- MEANS: flesh seed -- [L2] osphys (G3751) | [L3] 2 Samuel 7:12; Psalm 132:11 | PROVEN IN [CR1]',
      '2. LINK 1: Luke 1:34 "seeing I know not a man" -- MEANS: present state -- [L2] ginosko present tense | [L3] Luke 1:31 | PROVEN IN [CR1]',
    ].join('\n'),
    DR1: 'DECLARED CHAIN:\nC1: No human father.\n[L1] Luke 1:34 "How shall this be, seeing I know not a man?"\n[L4] Virgin conception.',
    DR2: [
      'UNSUPPORTED-L4 PREMISES:',
      '1. LINK 1: Matthew 1:18 "before they came together" -- MEANS: prior to union -- [L2] synerchomai (G4905) | PROVEN IN [DR1]',
      '2. LINK 1: Genesis 21:2 "For Sarah conceived" -- MEANS: ordinary barren wife -- [L2] harah (H2029) | [L3] Romans 9:10 | PROVEN IN [DR1]',
    ].join('\n'),
    DR3: 'LINK 1:\n[L1] Luke 1:34 "seeing I know not a man"\n[L3] Matthew 1:25\n[L4] Stands.',
  };

  // Adjacent press-line zero-bleed check: Acts 2:30 gets 2 Samuel 7:12 & Psalms 132:11, NEVER Luke 1:31!
  const actsDef = extractLaidRowsAtVerse(synthRounds, 'DEFENDER', 'Acts 2:30');
  assert.equal(actsDef.has_press_line, true);
  assert.equal(actsDef.has_l2, true);
  assert.equal(actsDef.laid.includes('Acts 2:30'), false, 'Pressed verse must be left out');
  assert.ok(actsDef.laid.includes('2 Samuel 7:12'));
  assert.ok(actsDef.laid.includes('Psalms 132:11'));
  assert.equal(actsDef.laid.includes('Luke 1:31'), false, 'Adjacent press line must NOT bleed into Acts 2:30');

  // [L2]-only press line (Matthew 1:18): has_press_line=true, has_l2=true, laid=[] (no bleed from Genesis 21:2!)
  const mat18Chal = extractLaidRowsAtVerse(synthRounds, 'CHALLENGER', 'Matthew 1:18');
  assert.equal(mat18Chal.has_press_line, true);
  assert.equal(mat18Chal.has_l2, true);
  assert.deepEqual(mat18Chal.laid, []);

  // Genesis 21:2 press line gets Romans 9:10 + has_l2=true
  const gen21Chal = extractLaidRowsAtVerse(synthRounds, 'CHALLENGER', 'Genesis 21:2');
  assert.equal(gen21Chal.has_press_line, true);
  assert.equal(gen21Chal.has_l2, true);
  assert.deepEqual(gen21Chal.laid, ['Romans 9:10']);

  // Checklist printing gated strictly by WF+JL switch
  const clRounds: Record<string, string> = {
    CR1: [
      'DECLARED CHAIN:',
      'D1: Seed proceeds out of David loins.',
      '[L1] Acts 2:30 "of the fruit of his loins, according to the flesh"',
      '[L2] osphys (G3751)',
      '[L3] 2 Samuel 7:12; Romans 1:3',
      '[L4] Davidic flesh seed.',
    ].join('\n'),
    CR2: 'ANSWER: Matthew 1:19\n[L1] Matthew 1:19 "Then Joseph her husband"\n[L2] paradeigmatizo (G3856)\n[L3] Hebrews 6:6; Matthew 1:24\n[L4] Social shame.',
    CR3: [
      "CHALLENGER'S UNSUPPORTED-L4 PREMISES:",
      '1. LINK 1: No human father.',
      '   PRESSED WITH: Acts 2:30 "of the fruit of his loins" -- MEANS: flesh seed -- [L2] osphys (G3751) | [L3] 2 Samuel 7:12; Psalm 132:11 | PROVEN IN [CR1]',
    ].join('\n'),
    DR1: 'DECLARED CHAIN:\nC1: No human father.\n[L1] Luke 1:34 "How shall this be, seeing I know not a man?"\n[L4] Virgin conception.',
    DR2: [
      "DEFENDER'S UNSUPPORTED-L4 PREMISES:",
      '1. LINK 1: Joseph named.',
      '   PRESSED WITH: Matthew 1:19 "Then Joseph her husband" -- MEANS: put away -- [L2] paradeigmatizo | [L3] Deuteronomy 24:1 | PROVEN IN [DR1]',
    ].join('\n'),
    DR3: 'LINK 1:\n[L1] Luke 1:34 "seeing I know not a man"\n[L3] Matthew 1:25\n[L4] Stands.',
  };
  withSwitches(undefined, undefined, () => {
    const clOff = extractCanonicalChecklist(clRounds);
    assert.ok(clOff.pressed_verses.length > 0);
    assert.ok(clOff.pressed_verses.every(pv => pv.defender_laid_rows === undefined && pv.challenger_laid_rows === undefined));
    assert.ok(
      clOff.collisions.every(
        c => c.laid_rows_by_verse === undefined && c.defender_laid_rows === undefined && c.challenger_laid_rows === undefined,
      ),
    );
  });
  withSwitches('true', 'true', () => {
    const clOn = extractCanonicalChecklist(clRounds);
    assert.ok(clOn.pressed_verses.length > 0);
    assert.ok(clOn.pressed_verses.every(pv => Array.isArray(pv.defender_laid_rows) && Array.isArray(pv.challenger_laid_rows)));
    assert.ok(
      clOn.collisions.every(
        c =>
          c.laid_rows_by_verse !== undefined &&
          c.verses.every(
            v => Array.isArray(c.laid_rows_by_verse?.[v]?.defender) && Array.isArray(c.laid_rows_by_verse?.[v]?.challenger),
          ),
      ),
    );
    const pvActs = clOn.pressed_verses.find(pv => pv.verse === 'Acts 2:30');
    assert.ok(pvActs?.defender_laid_rows?.some(r => r.replace(/^\*/, '') === '2 Samuel 7:12'));
    assert.equal(pvActs?.defender_laid_rows?.some(r => r.replace(/^\*/, '') === 'Acts 2:30'), false);
    const pvMat19 = clOn.pressed_verses.find(pv => pv.verse === 'Matthew 1:19');
    assert.ok(pvMat19?.defender_laid_rows?.includes('*Hebrews 6:6'));
    assert.ok(pvMat19?.challenger_laid_rows?.includes('*Deuteronomy 24:1'));
  });

  // Real Run 73 (`inputs/ts73/checkpoint.json`) verification when workspace fixture is present
  const ts73Candidates = [
    path.resolve(process.cwd(), 'inputs/ts73/checkpoint.json'),
    path.resolve(process.cwd(), '../../..', 'inputs/ts73/checkpoint.json'),
  ];
  const ts73Path = ts73Candidates.find(p => fs.existsSync(p));
  if (ts73Path) {
    const ts73Raw = JSON.parse(fs.readFileSync(ts73Path, 'utf8'));
    const ts73Rounds = (ts73Raw.checkpoint || ts73Raw).rounds as Record<string, string>;
    const actsReal = extractLaidRowsAtVerse(ts73Rounds, 'DEFENDER', 'Acts 2:30');
    assert.equal(actsReal.has_l2, true, 'ts73 Acts 2:30 DEF has [L2] osphys');
    assert.ok(actsReal.laid.includes('2 Samuel 7:12'), 'ts73 Acts 2:30 DEF press line must extract 2 Samuel 7:12');
    assert.equal(actsReal.laid.includes('Acts 2:30'), false);

    const gen21Real = extractLaidRowsAtVerse(ts73Rounds, 'CHALLENGER', 'Genesis 21:2');
    assert.equal(gen21Real.has_l2, true, 'ts73 Genesis 21:2 CHAL has [L2] harah');
    assert.ok(gen21Real.laid.includes('Romans 9:10'), 'ts73 Genesis 21:2 CHAL press line must extract Romans 9:10');

    const mat18Real = extractLaidRowsAtVerse(ts73Rounds, 'CHALLENGER', 'Matthew 1:18');
    assert.equal(mat18Real.has_press_line, true, 'ts73 Matthew 1:18 CHAL DR2:L108 press line detected');
    assert.equal(mat18Real.has_l2, true, 'ts73 Matthew 1:18 CHAL DR2:L108 has [L2] synerchomai');
  }
});

test('C8-6: Draft 7 s3.2-3.5 form checks enforce meanings, NOT SHOWN bounce, both_agree, rows_answered words anti-sneak & KJV brackets, ruling-vs-grade, and answer_checks cross-checks', () => {
  // KJV normalization & trivial-quote guards
  assert.equal(
    normalizeKjvWordsForSubstring('And [it] came to pass, that [the] LORD\u2019s word'),
    "and it came to pass that the lord's word",
  );
  assert.equal(isNonTrivialWordsQuote('the'), false);
  assert.equal(isNonTrivialWordsQuote('of the'), false);
  assert.equal(isNonTrivialWordsQuote('open shame'), true);

  const rounds: Record<string, string> = {
    CR1: 'DECLARED CHAIN:\nD1: Joseph named.\n[L1] Matthew 1:19 "Then Joseph her husband"\n[L3] Hebrews 6:6; Matthew 1:24\n[L4] Social shame.',
    CR2: [
      'ANSWER: Matthew 1:19',
      '[L1] Matthew 1:19 "Then Joseph her husband, being a just [man], and not willing to make her a publick example, was minded to put her away privily."',
      '[L2] paradeigmatizo (G3856)',
      '[L3] Hebrews 6:6 "seeing they crucify to themselves the Son of God afresh, and put [him] to an open shame."; Matthew 1:24 "and took unto him his wife:"',
      '[L4] Social shame before household taking.',
      '',
      'ANSWER: Luke 1:34',
      '[L1] Luke 1:34 "How shall this be, seeing I know not a man?"',
      '[L3] Luke 1:31 "thou shalt conceive in thy womb"',
      '[L4] Present state at annunciation.',
    ].join('\n'),
    DR1: 'DECLARED CHAIN:\nC1: No human father.\n[L1] Matthew 1:19 "Then Joseph her husband"\n[L3] Deuteronomy 24:1 "write her a bill of divorcement"\n[L4] Put away.',
    DR2: 'ANSWER: Matthew 1:19\n[L1] Matthew 1:19 "Then Joseph her husband"\n[L3] Deuteronomy 24:1 "write her a bill of divorcement"\n[L4] Divorcement.',
  };

  const kjvMap = new Map<string, string>([
    ['matthew 1:19', 'Then Joseph her husband, being a just [man], and not willing to make her a publick example, was minded to put her away privily.'],
    ['hebrews 6:6', 'If they shall fall away, to renew them again unto repentance; seeing they crucify to themselves the Son of God afresh, and put [him] to an open shame.'],
    ['matthew 1:24', 'Then Joseph being raised from sleep did as the angel of the Lord had bidden him, and took unto him his wife:'],
    ['deuteronomy 24:1', 'When a man hath taken a wife, and married her, and it come to pass that she find no favour in his eyes, let him write her a bill of divorcement.'],
    ['luke 1:34', 'Then said Mary unto the angel, How shall this be, seeing I know not a man?'],
    ['luke 1:31', 'And, behold, thou shalt conceive in thy womb, and bring forth a son, and shalt call his name JESUS.'],
    ['john 3:16', 'For God so loved the world, that he gave his only begotten Son.'],
  ]);

  const checklist = {
    defender_links: [{ id: 'D1', side: 'DEFENDER' as const, num: 1, claim: 'Joseph named', is_keystone: true }],
    challenger_links: [{ id: 'C1', side: 'CHALLENGER' as const, num: 1, claim: 'No father', is_keystone: true }],
    pressed_verses: [
      {
        id: 'V1',
        side: 'DEFENDER' as const,
        verse: 'Matthew 1:19',
        means: 'put away',
        target_link: 'D1',
        defender_laid_rows: ['Hebrews 6:6', 'Matthew 1:24'],
        challenger_laid_rows: ['Deuteronomy 24:1'],
      },
      {
        id: 'V2',
        side: 'DEFENDER' as const,
        verse: 'Luke 1:34',
        means: 'know not a man',
        target_link: 'D1',
        defender_laid_rows: ['Luke 1:31'],
        challenger_laid_rows: [],
      },
    ],
    collisions: [
      {
        id: 'P1',
        target_side: 'DEFENDER' as const,
        def_link: 'D1',
        chal_link: null,
        premise: 1,
        verse: 'Matthew 1:19',
        verses: ['Matthew 1:19'],
        defender_laid_rows: ['Hebrews 6:6', 'Matthew 1:24'],
        challenger_laid_rows: ['Deuteronomy 24:1'],
      },
    ],
  };

  // 1. Missing side in meanings -> WEIGH_FIRST_RULING_GRADE_DIFFER
  const dMissingSide = validateWeighFirstCollision(
    {
      id: 'P1',
      def_link: 'D1',
      chal_link: null,
      verse: 'Matthew 1:19',
      grade: 'UNDERDETERMINED',
      meanings: [{ side: 'DEFENDER', meaning: 'Social shame', ruling: 'AGREES' }],
    },
    rounds,
    checklist,
    kjvMap,
  );
  assert.ok(dMissingSide.some(d => d.code === 'WEIGH_FIRST_RULING_GRADE_DIFFER' && d.reason.includes('CHALLENGER')));

  // 2. NOT SHOWN bounced when side actually laid an answer/rows at that verse
  const dFalseNotShown = validateWeighFirstCollision(
    {
      id: 'P1',
      def_link: 'D1',
      chal_link: null,
      verse: 'Matthew 1:19',
      grade: 'UNDERDETERMINED',
      meanings: [
        { side: 'DEFENDER', meaning: 'NOT SHOWN' },
        { side: 'CHALLENGER', meaning: 'Divorcement', ruling: 'AGREES' },
      ],
    },
    rounds,
    checklist,
    kjvMap,
  );
  assert.ok(
    dFalseNotShown.some(d => d.code === 'WEIGH_FIRST_MEANING_LAID_BUT_MARKED_NOT_SHOWN' && d.reason.includes('NOT SHOWN')),
  );

  // 3. Both AGREES without both_agree -> bounced; with both_agree -> passes
  const dNoBothAgree = validateWeighFirstCollision(
    {
      id: 'P1',
      def_link: 'D1',
      chal_link: null,
      verse: 'Matthew 1:19',
      grade: 'UNDERDETERMINED',
      meanings: [
        { side: 'DEFENDER', meaning: 'Social shame', ruling: 'AGREES' },
        { side: 'CHALLENGER', meaning: 'Private divorcement', ruling: 'AGREES' },
      ],
    },
    rounds,
    checklist,
    kjvMap,
  );
  assert.ok(dNoBothAgree.some(d => d.code === 'WEIGH_FIRST_FIELD_LEFT_EMPTY' && d.reason.includes('both_agree')));

  const defFooting = [
    {
      row: 'Hebrews 6:6',
      layer: 'L3' as const,
      words: 'put him to an open shame',
      link: 'Same Greek verb shows public shame.',
    },
  ];
  const chalFooting = [
    {
      row: 'Deuteronomy 24:1',
      layer: 'L3' as const,
      words: 'bill of divorcement',
      link: 'Shows private divorcement ground.',
    },
  ];
  const defAgainst = {
    row: 'Matthew 1:19',
    words: 'minded to put her away privily',
    why: 'The verse states private putting away.',
  };

  const dBothAgreeOk = validateWeighFirstCollision(
    {
      id: 'P1',
      def_link: 'D1',
      chal_link: null,
      verse: 'Matthew 1:19',
      grade: 'UNDERDETERMINED',
      meanings: [
        { side: 'DEFENDER', meaning: 'Social shame', footing: defFooting, ruling: 'AGREES' },
        { side: 'CHALLENGER', meaning: 'Private divorcement', footing: chalFooting, ruling: 'AGREES' },
      ],
      both_agree: 'Matthew 1:19 states private putting away without naming which ground moved Joseph.',
    },
    rounds,
    checklist,
    kjvMap,
  );
  assert.deepEqual(dBothAgreeOk, []);

  // 4. Anti-sneak & one-entry-per-row guard (Draft 8 s3.2 / s6.2): multi-row entry or unprinted row fails
  const dSneak = validateWeighFirstCollision(
    {
      id: 'P1',
      def_link: 'D1',
      chal_link: null,
      verse: 'Matthew 1:19',
      grade: 'DEFENDER_LINK_BROKEN',
      meanings: [
        { side: 'DEFENDER', meaning: 'Social shame', ruling: 'RULED AGAINST', against: defAgainst },
        { side: 'CHALLENGER', meaning: 'Divorcement', footing: chalFooting, ruling: 'AGREES' },
      ],
      rows_answered: [
        {
          rows: ['Hebrews 6:6', 'Matthew 1:24', 'John 3:16'],
          words: 'For God so loved the world',
          answer: 'Unprinted row quote sneak attempt.',
        },
      ],
    },
    rounds,
    checklist,
    kjvMap,
  );
  assert.ok(dSneak.some(d => d.code === 'WEIGH_FIRST_ROWS_NOT_ANSWERED' && d.reason.includes('more than one row')));

  // 5. KJV italics brackets normalized (`put him to an open shame` matches `put [him] to an open shame`) + one entry per marked row passes!
  const dBrokenOk = validateWeighFirstCollision(
    {
      id: 'P1',
      def_link: 'D1',
      chal_link: null,
      verse: 'Matthew 1:19',
      grade: 'DEFENDER_LINK_BROKEN',
      meanings: [
        { side: 'DEFENDER', meaning: 'Social shame', ruling: 'RULED AGAINST', against: defAgainst },
        { side: 'CHALLENGER', meaning: 'Divorcement', footing: chalFooting, ruling: 'AGREES' },
      ],
      rows_answered: [
        {
          row: 'Hebrews 6:6',
          rows: ['Hebrews 6:6'],
          words: 'put him to an open shame',
          answer: 'Does not remove Josephs intent to put her away privily.',
        },
        {
          row: 'Matthew 1:24',
          rows: ['Matthew 1:24'],
          words: 'took unto him his wife',
          answer: 'Occurs after the dream and does not overturn 1:19.',
        },
      ],
    },
    rounds,
    checklist,
    kjvMap,
  );
  assert.deepEqual(dBrokenOk, []);

  // 6. UNFOOTED on own side with marked rows requires rows_answered; with 0 marked rows skips rows_answered
  const dUnfootedMissingRows = validateWeighFirstCollision(
    {
      id: 'P1',
      def_link: 'D1',
      chal_link: null,
      verse: 'Matthew 1:19',
      grade: 'UNDERDETERMINED',
      meanings: [
        { side: 'DEFENDER', meaning: 'Social shame', ruling: 'UNFOOTED', unlinked: 'Social shame' },
        { side: 'CHALLENGER', meaning: 'Divorcement', footing: chalFooting, ruling: 'AGREES' },
      ],
    },
    rounds,
    checklist,
    kjvMap,
  );
  assert.ok(dUnfootedMissingRows.some(d => d.code === 'WEIGH_FIRST_ROWS_NOT_ANSWERED'));

  const checklistNoDefRows = {
    ...checklist,
    collisions: [{ ...checklist.collisions[0], defender_laid_rows: [] }],
  };
  const dUnfootedZeroRows = validateWeighFirstCollision(
    {
      id: 'P1',
      def_link: 'D1',
      chal_link: null,
      verse: 'Matthew 1:19',
      grade: 'UNDERDETERMINED',
      meanings: [
        { side: 'DEFENDER', meaning: 'Social shame', ruling: 'UNFOOTED', unlinked: 'Social shame' },
        { side: 'CHALLENGER', meaning: 'Divorcement', footing: chalFooting, ruling: 'AGREES' },
      ],
    },
    rounds,
    checklistNoDefRows,
    kjvMap,
  );
  assert.deepEqual(dUnfootedZeroRows, [], '0 marked rows -> nothing goes back for rows');

  // 7. s3.3 ruling-vs-grade mismatches: DEFENDER_LINK_BROKEN beside DEFENDER AGREES; STANDS beside DEFENDER RULED AGAINST
  const dRulingDiff = validateWeighFirstCollision(
    {
      id: 'P1',
      def_link: 'D1',
      chal_link: null,
      verse: 'Matthew 1:19',
      grade: 'DEFENDER_LINK_BROKEN',
      meanings: [
        { side: 'DEFENDER', meaning: 'Social shame', ruling: 'AGREES' },
        { side: 'CHALLENGER', meaning: 'Divorcement', ruling: 'AGREES' },
      ],
      both_agree: 'Both stand.',
    },
    rounds,
    checklist,
    kjvMap,
  );
  assert.ok(dRulingDiff.some(d => d.code === 'WEIGH_FIRST_RULING_GRADE_DIFFER' && d.reason.includes('DEFENDER_LINK_BROKEN')));

  // 8. s3.4 answer_checks: MEETS vs RULED AGAINST bounced; MISSES + AGREES requires missed_half in pressed verse; off-collision MISSES still enforces rows_answered
  const colDefRuledAgainst = [
    {
      id: 'P1',
      def_link: 'D1',
      chal_link: null,
      verse: 'Matthew 1:19',
      grade: 'DEFENDER_LINK_BROKEN' as const,
      meanings: [
        { side: 'DEFENDER' as const, meaning: 'Social shame', ruling: 'RULED AGAINST' as const },
        { side: 'CHALLENGER' as const, meaning: 'Divorcement', ruling: 'AGREES' as const },
      ],
    },
  ];
  const dMeetsConflict = validateWeighFirstAnswerCheck(
    { id: 'V1', side: 'DEFENDER', verse: 'Matthew 1:19', grade: 'MEETS' },
    colDefRuledAgainst,
    rounds,
    checklist,
    kjvMap,
  );
  assert.ok(dMeetsConflict.some(d => d.code === 'WEIGH_FIRST_RULING_GRADE_DIFFER'));

  const colDefAgrees = [
    {
      id: 'P1',
      def_link: 'D1',
      chal_link: null,
      verse: 'Matthew 1:19',
      grade: 'UNDERDETERMINED' as const,
      meanings: [
        { side: 'DEFENDER' as const, meaning: 'Social shame', ruling: 'AGREES' as const },
        { side: 'CHALLENGER' as const, meaning: 'Divorcement', ruling: 'AGREES' as const },
      ],
      both_agree: 'Both stand.',
    },
  ];
  const dMissesNoHalf = validateWeighFirstAnswerCheck(
    {
      id: 'V1',
      side: 'DEFENDER',
      verse: 'Matthew 1:19',
      grade: 'MISSES',
      rows_answered: [
        {
          row: 'Hebrews 6:6',
          rows: ['Hebrews 6:6'],
          words: 'put him to an open shame',
          answer: 'Does not address the second clause.',
        },
        {
          row: 'Matthew 1:24',
          rows: ['Matthew 1:24'],
          words: 'took unto him his wife',
          answer: 'Does not address the second clause.',
        },
      ],
    },
    colDefAgrees,
    rounds,
    checklist,
    kjvMap,
  );
  assert.ok(
    dMissesNoHalf.some(
      d =>
        d.code === 'WEIGH_FIRST_RULING_GRADE_DIFFER' &&
        d.send_line ===
          'At Matthew 1:19 you ruled the DEFENDER\'s meaning "AGREES" and marked its answer "MISSES". Both cannot stand. Correct the one your layers do not support: the ruling, or the grade. This concerns Matthew 1:19 alone.',
    ),
  );

  const dMissesBadHalf = validateWeighFirstAnswerCheck(
    {
      id: 'V1',
      side: 'DEFENDER',
      verse: 'Matthew 1:19',
      grade: 'MISSES',
      rows_answered: [
        {
          row: 'Hebrews 6:6',
          rows: ['Hebrews 6:6'],
          words: 'put him to an open shame',
          answer: 'Does not address the second clause.',
        },
        {
          row: 'Matthew 1:24',
          rows: ['Matthew 1:24'],
          words: 'took unto him his wife',
          answer: 'Does not address the second clause.',
        },
      ],
      missed_half: 'For God so loved the world',
    },
    colDefAgrees,
    rounds,
    checklist,
    kjvMap,
  );
  assert.ok(dMissesBadHalf.some(d => d.code === 'WEIGH_FIRST_RULING_GRADE_DIFFER' && d.reason.includes('not found in pressed verse')));

  const dMissesGoodHalf = validateWeighFirstAnswerCheck(
    {
      id: 'V1',
      side: 'DEFENDER',
      verse: 'Matthew 1:19',
      grade: 'MISSES',
      rows_answered: [
        {
          row: 'Hebrews 6:6',
          rows: ['Hebrews 6:6'],
          words: 'put him to an open shame',
          answer: 'Does not address the second clause.',
        },
        {
          row: 'Matthew 1:24',
          rows: ['Matthew 1:24'],
          words: 'took unto him his wife',
          answer: 'Does not address the second clause.',
        },
      ],
      missed_half: 'minded to put her away privily',
    },
    colDefAgrees,
    rounds,
    checklist,
    kjvMap,
  );
  assert.deepEqual(dMissesGoodHalf, []);

  // Off-collision MISSES (V2 Luke 1:34) STILL enforces rows_answered (must cover Luke 1:31)
  const dOffColMisses = validateWeighFirstAnswerCheck(
    { id: 'V2', side: 'DEFENDER', verse: 'Luke 1:34', grade: 'MISSES' },
    colDefAgrees,
    rounds,
    checklist,
    kjvMap,
  );
  assert.equal(dOffColMisses.length, 1);
  assert.equal(dOffColMisses[0].code, 'WEIGH_FIRST_ROWS_NOT_ANSWERED');
  assert.ok(dOffColMisses[0].reason.includes('Luke 1:31'));
});

test('C8-7: Step 2 send-back sends Draft 7 defects once, never disqualifies or alters vote, and prints ROWS NOT ANSWERED / RULING AND GRADE DIFFER on unresolved lacks', async () => {
  const rounds = {
    CR1: 'DECLARED CHAIN:\nD1: Joseph is named father.\n[L1] Matthew 1:19 "Then Joseph her husband"\n[L3] Hebrews 6:6; Matthew 1:24\n[L4] Social shame.',
    CR2: 'ANSWER: Matthew 1:19\n[L1] Matthew 1:19 "Then Joseph her husband"\n[L3] Hebrews 6:6 "put [him] to an open shame."; Matthew 1:24 "took unto him his wife"\n[L4] Social shame before household taking.',
    DR1: 'DECLARED CHAIN:\nCK: No biological father.\n[L1] Matthew 1:19 "Then Joseph her husband"\n[L4] Put away.',
    DR2: 'Reply.',
  };
  const validLayers = {
    l1: 'Matthew 1:19 "Then Joseph her husband"',
    l2: 'paradeigmatizo',
    l3: 'Matthew 1:24',
    l4: 'Answer fails to fit.',
  };
  const ledgerBadDraft7: VerdictLedger = {
    links: [
      { id: 'D1', side: 'DEFENDER', status: 'STANDS', is_keystone: true },
      { id: 'CK', side: 'CHALLENGER', status: 'STANDS', is_keystone: true },
    ],
    answer_checks: [
      {
        id: 'V1',
        side: 'DEFENDER',
        verse: 'Matthew 1:19',
        grade: 'MISSES',
        quoted_answer: 'Social shame before household taking.',
        layers: validLayers,
      },
    ],
    collisions: [
      {
        id: 'P1',
        def_link: 'D1',
        chal_link: 'CK',
        verse: 'Matthew 1:19',
        grade: 'DEFENDER_LINK_BROKEN',
        pressed_verse: 'Matthew 1:19 "Then Joseph her husband"',
        quoted_answer: 'Social shame before household taking.',
        why_not_fit: 'Does not fit Matthew 1:19.',
        meanings: [
          { side: 'DEFENDER', meaning: 'Social shame', ruling: 'AGREES' },
          { side: 'CHALLENGER', meaning: 'Divorcement', ruling: 'AGREES' },
        ],
        layers: validLayers,
      },
    ],
  };

  withSwitches(undefined, undefined, () => {
    const valOff = validateJudgeLedger(ledgerBadDraft7, rounds, () => 'OK');
    assert.equal(valOff.defects.some(d => isWeighFirstFormDefect(d)), false);
  });

  await withSwitchesAsync('true', 'true', async () => {
    const valOn = validateJudgeLedger(ledgerBadDraft7, rounds, () => 'OK');
    const wfDefects = valOn.defects.filter(d => isWeighFirstFormDefect(d));
    assert.ok(wfDefects.some(d => d.item_id === 'V1' && d.code === 'WEIGH_FIRST_ROWS_NOT_ANSWERED'));
    assert.ok(wfDefects.some(d => d.item_id === 'P1' && d.code === 'WEIGH_FIRST_RULING_GRADE_DIFFER'));

    const cp = createInitialCheckpoint(
      {
        topic: 'Did Christ have a biological father?',
        defender_profile: 'plain',
        challenger_profile: 'plain',
        panel_size: 3,
      } as DebateCheckpoint['request'],
      'run-c8-d7-sb',
    );
    cp.rounds = rounds;
    cp.seats = {
      defender: { seat: 'defender', api_model: 'anthropic/claude-sonnet-5.6', fam: 'anthropic', max_tokens: 16384 },
      challenger: { seat: 'challenger', api_model: 'anthropic/claude-opus-5.6', fam: 'anthropic', max_tokens: 16384 },
      synthesis: { seat: 'synthesis', api_model: 'anthropic/claude-sonnet-5.6', fam: 'anthropic', max_tokens: 16384 },
      enforcer: { seat: 'enforcer', api_model: 'openai/gpt-6.2-sol', fam: 'openai', max_tokens: 32768 },
      enforcer2: { seat: 'enforcer2', api_model: 'amazon/ergo-1.0', fam: 'bedrock', max_tokens: 32768 },
      judges: [{ seat: 'spark', api_model: 'meta/muse-spark-1.3', fam: 'meta', max_tokens: 16384 }],
      panel: [{ seat: 'spark', api_model: 'meta/muse-spark-1.3', fam: 'meta', max_tokens: 16384 }],
      alternates: [],
    } as DebateCheckpoint['seats'];
    cp.canonical_checklist = {
      defender_links: [{ id: 'D1', side: 'DEFENDER', num: 1, claim: 'Joseph named', is_keystone: true }],
      challenger_links: [{ id: 'CK', side: 'CHALLENGER', num: 0, claim: 'No father', is_keystone: true }],
      pressed_verses: [
        {
          id: 'V1',
          side: 'DEFENDER',
          verse: 'Matthew 1:19',
          means: 'test',
          target_link: 'D1',
          defender_laid_rows: ['Hebrews 6:6', 'Matthew 1:24'],
          challenger_laid_rows: [],
        },
      ],
      collisions: [
        {
          id: 'P1',
          target_side: 'DEFENDER',
          def_link: 'D1',
          chal_link: 'CK',
          premise: 1,
          verse: 'Matthew 1:19',
          verses: ['Matthew 1:19'],
          defender_laid_rows: ['Hebrews 6:6', 'Matthew 1:24'],
          challenger_laid_rows: [],
        },
      ],
    };
    cp.kjv_cache = {
      'matthew 1:19': 'Then Joseph her husband, being a just [man], and not willing to make her a publick example, was minded to put her away privily.',
      'hebrews 6:6': 'seeing they crucify to themselves the Son of God afresh, and put [him] to an open shame.',
      'matthew 1:24': 'Then Joseph being raised from sleep did as the angel of the Lord had bidden him, and took unto him his wife:',
    };

    const pendingOutcome = {
      seat: 'spark',
      fam: 'meta',
      api_model: 'meta/muse-spark-1.3',
      role: 'panel',
      raw_text: JSON.stringify(ledgerBadDraft7),
      verdict_tag: 'PENDING_STEP2',
      framework_verdict: 'PENDING_STEP2',
      defense_standing: 'PENDING_STEP2',
      challenge_standing: 'PENDING_STEP2',
      conceded_links: 0,
      challenger_conceded_links: 0,
      drv_items: [],
      drv_uncured: wfDefects.length,
      cure_skipped_trial_only: false,
      cure_llm_called: false,
      fum_called: false,
      removed: false,
      verdict_ledger: ledgerBadDraft7,
      derived_outcome: null,
      step2_pending_defects: wfDefects,
      conversation_messages: [{ role: 'user', content: 'judge' }, { role: 'assistant', content: JSON.stringify(ledgerBadDraft7) }],
    } as unknown as JudgeSeatOutcome;

    let retryPromptSeen = '';
    const transports: OrchestratorTransports = {
      llm: {
        call: async (req: LlmCallRequest): Promise<LlmCallResponse> => {
          retryPromptSeen = req.messages[req.messages.length - 1].content;
          return {
            text: JSON.stringify(ledgerBadDraft7),
            finish_reason: 'stop',
            prompt_tokens: 500,
            completion_tokens: 150,
          };
        },
      },
      db: {} as OrchestratorTransports['db'],
      drive: {} as OrchestratorTransports['drive'],
    };

    const res = await runWaveBjStep2RetryInFreshStep(cp, [pendingOutcome], transports, 'PANEL_CURING');
    assert.equal(res.ranRetryCount, 1);
    assert.equal(res.disqualifiedSlots.length, 0, 'Unresolved Draft 7 form defects must NEVER disqualify judge');
    assert.ok(retryPromptSeen.includes('Hebrews 6:6') && retryPromptSeen.includes('Matthew 1:24'));
    const out = res.updatedOutcomes[0];
    assert.equal(out.removed, false);
    assert.equal(out.verdict_tag, 'BROKEN', 'Vote must stand as cast (never changed by code)');
    assert.ok(out.verdict_ledger?.answer_checks[0].weigh_first_lacks?.includes(ROWS_NOT_ANSWERED_LABEL));
    assert.ok(out.verdict_ledger?.collisions[0].weigh_first_lacks?.includes(RULING_AND_GRADE_DIFFER_LABEL));
    assert.ok(out.raw_text.includes(ROWS_NOT_ANSWERED_LABEL));
    assert.ok(out.raw_text.includes(RULING_AND_GRADE_DIFFER_LABEL));
  });
});

test('C8-8: Draft 7 fields (meanings, both_agree, rows_answered, missed_half) parse, copy on Reconsideration/V5/Temp updates, clear on MISSES->MEETS downgrade, and render cleanly', () => {
  const validLayers = {
    l1: 'Matthew 1:19 "Then Joseph her husband"',
    l2: 'paradeigmatizo',
    l3: 'Hebrews 6:6',
    l4: 'Grounded on the rows.',
  };
  const sampleRowsAns = [
    { row: 'Hebrews 6:6', rows: ['Hebrews 6:6'], words: 'put him to an open shame', answer: 'Does not remove the putting away.' },
  ];
  const sampleMeanings = [
    { side: 'DEFENDER' as const, meaning: 'Social shame', laid: ['Hebrews 6:6'], ruling: 'RULED AGAINST' as const },
    { side: 'CHALLENGER' as const, meaning: 'Divorcement', laid: ['Deuteronomy 24:1'], ruling: 'AGREES' as const },
  ];

  // 1. parseJudgeLedgerJson keeps rows_answered/missed_half on MISSES (strips on MEETS) & keeps meanings/both_agree/rows_answered on collisions
  const parsed = parseJudgeLedgerJson(
    JSON.stringify({
      links: [{ id: 'D1', side: 'DEFENDER', status: 'STANDS' }],
      answer_checks: [
        {
          id: 'V1',
          side: 'DEFENDER',
          verse: 'Matthew 1:19',
          grade: 'MISSES',
          quoted_answer: 'q',
          rows_answered: sampleRowsAns,
          missed_half: 'minded to put her away privily',
          layers: validLayers,
        },
        {
          id: 'V2',
          side: 'DEFENDER',
          verse: 'Matthew 1:20',
          grade: 'MEETS',
          rows_answered: sampleRowsAns,
          missed_half: 'should be stripped',
        },
      ],
      collisions: [
        {
          id: 'P1',
          def_link: 'D1',
          chal_link: null,
          verse: 'Matthew 1:19',
          grade: 'DEFENDER_LINK_BROKEN',
          pressed_verse: 'Matthew 1:19 "q"',
          quoted_answer: 'q',
          why_not_fit: 'w',
          meanings: sampleMeanings,
          rows_answered: sampleRowsAns,
          layers: validLayers,
        },
      ],
    }),
  )!;
  assert.deepEqual(parsed.answer_checks[0].rows_answered, sampleRowsAns);
  assert.equal(parsed.answer_checks[0].missed_half, 'minded to put her away privily');
  assert.equal(parsed.answer_checks[1].rows_answered, undefined);
  assert.equal(parsed.answer_checks[1].missed_half, undefined);
  assert.deepEqual(parsed.collisions[0].meanings, sampleMeanings);
  assert.deepEqual(parsed.collisions[0].rows_answered, sampleRowsAns);

  // 2. mergeLedgerPreservingEarlierValidGrades clears rows_answered & missed_half when incoming downgrades MISSES -> MEETS
  const merged = mergeLedgerPreservingEarlierValidGrades(parsed, {
    links: [],
    answer_checks: [{ id: 'V1', side: 'DEFENDER', verse: 'Matthew 1:19', grade: 'MEETS', rows_answered: sampleRowsAns }],
    collisions: [],
  })!;
  assert.equal(merged.answer_checks[0].rows_answered, undefined);
  assert.equal(merged.answer_checks[0].missed_half, undefined);

  // 3. applyReconsiderationAndOversight copies Draft 7 fields on ACCEPT and clears stale MISSES fields on downgrade/VETO
  const newBothMeanings = [
    { side: 'DEFENDER' as const, meaning: 'Social shame', ruling: 'AGREES' as const },
    { side: 'CHALLENGER' as const, meaning: 'Divorcement', ruling: 'AGREES' as const },
  ];
  const reconDown = applyReconsiderationAndOversight(
    parsed,
    'spark',
    {
      items: [
        { id: 'V1', kind: 'answer_check', grade: 'MEETS', layers: validLayers, reason: 'Meets.' },
        { id: 'P1', kind: 'collision', grade: 'UNDERDETERMINED', layers: validLayers, reason: 'Open.' },
      ],
    },
    [
      { item_id: 'V1', action: 'ACCEPT', new_grade: 'MEETS', layers: validLayers },
      {
        item_id: 'P1',
        action: 'ACCEPT',
        new_grade: 'UNDERDETERMINED',
        meanings: newBothMeanings,
        both_agree: 'Both stand in Matthew 1:19.',
        layers: validLayers,
      },
    ],
    [],
  );
  assert.equal(reconDown.ledger.answer_checks[0].grade, 'MEETS');
  assert.equal(reconDown.ledger.answer_checks[0].rows_answered, undefined);
  assert.equal(reconDown.ledger.answer_checks[0].missed_half, undefined);
  assert.equal(reconDown.ledger.collisions[0].grade, 'UNDERDETERMINED');
  assert.deepEqual(reconDown.ledger.collisions[0].meanings, newBothMeanings);
  assert.equal(reconDown.ledger.collisions[0].both_agree, 'Both stand in Matthew 1:19.');
  assert.equal(reconDown.ledger.collisions[0].rows_answered, undefined);

  const vetoDown = applyReconsiderationAndOversight(
    parsed,
    'spark',
    { items: [] },
    [],
    [
      { seat: 'spark', item_id: 'V1', verdict: 'VETO', layers: validLayers, reason: 'Veto MISSES.' },
      { seat: 'spark', item_id: 'P1', verdict: 'VETO', layers: validLayers, reason: 'Veto break.' },
    ],
  );
  assert.equal(vetoDown.ledger.answer_checks[0].rows_answered, undefined);
  assert.equal(vetoDown.ledger.collisions[0].rows_answered, undefined);

  // 4. applyJudgeOversightAnswers (V5) clears on downgrade & copies Draft 7 fields
  const parsedV5 = parseJudgeOversightAnswersJson(
    JSON.stringify({
      oversight_answers: [
        { item_id: 'V1', answer: 'CORRECTED', grade: 'MEETS', words: 'Corrected to MEETS.', layers: validLayers },
        {
          item_id: 'P1',
          answer: 'CORRECTED',
          grade: 'UNDERDETERMINED',
          meanings: newBothMeanings,
          both_agree: 'Both fit.',
          words: 'Corrected to open.',
          layers: validLayers,
        },
      ],
    }),
  )!;
  const v5Res = applyJudgeOversightAnswers(
    parsed,
    [
      { seat: 'spark', item_id: 'V1', kind: 'answer_check', current_grade: 'MISSES', verdict: 'VETO', reason: 'r', layers: validLayers },
      { seat: 'spark', item_id: 'P1', kind: 'collision', current_grade: 'DEFENDER_LINK_BROKEN', verdict: 'VETO', reason: 'r', layers: validLayers },
    ],
    parsedV5,
  );
  assert.equal(v5Res.ledger.answer_checks[0].rows_answered, undefined);
  assert.equal(v5Res.ledger.collisions[0].both_agree, 'Both fit.');

  // 5. applyTempLayerStatementReply clears stale fields on downgrade (collision break & MISSES)
  const parsedTempCol = parseTempLayerStatementReply(
    JSON.stringify({
      statements: [
        {
          id: 'P1',
          quoted_answer: 'Social shame before household taking.',
          grade: 'UNDERDETERMINED',
          meanings: newBothMeanings,
          both_agree: 'Both stand.',
          layers: validLayers,
        },
      ],
    }),
  )!;
  const tempColRes = applyTempLayerStatementReply({
    seat: 'spark',
    ledger: parsed,
    targets: [
      { id: 'P1', kind: 'collision', side: 'DEFENDER', link_label: 'D1', verse: 'Matthew 1:19', first_grade: 'DEFENDER_LINK_BROKEN' },
    ],
    targetVerses: ['Matthew 1:19'],
    rawReply: JSON.stringify(parsedTempCol),
    rounds: { CR2: 'ANSWER: Matthew 1:19\nSocial shame before household taking.' },
  });
  assert.equal(tempColRes.ledger.collisions[0].grade, 'UNDERDETERMINED');
  assert.equal(tempColRes.ledger.collisions[0].rows_answered, undefined);

  const parsedTempAns = parseTempLayerStatementReply(
    JSON.stringify({
      statements: [
        { id: 'V1', quoted_answer: 'Social shame before household taking.', grade: 'MEETS', layers: validLayers },
      ],
    }),
  )!;
  const tempAnsRes = applyTempLayerStatementReply({
    seat: 'spark',
    ledger: tempColRes.ledger,
    targets: [
      { id: 'V1', kind: 'answer_check', side: 'DEFENDER', link_label: 'D1', verse: 'Matthew 1:19', first_grade: 'MISSES' },
    ],
    targetVerses: ['Matthew 1:19'],
    rawReply: JSON.stringify(parsedTempAns),
    rounds: { CR2: 'ANSWER: Matthew 1:19\nSocial shame before household taking.' },
  });
  assert.equal(tempAnsRes.ledger.answer_checks[0].grade, 'MEETS');
  assert.equal(tempAnsRes.ledger.answer_checks[0].rows_answered, undefined);

  // 6. renderLedgerMarkdown prints MEANINGS / ROWS ANSWERED / MISSED HALF and prints lack labels when stamped
  const derived = deriveSeatOutcome(parsed);
  const mdValid = renderLedgerMarkdown('spark', parsed, derived);
  assert.ok(mdValid.includes('ROWS ANSWERED: [Hebrews 6:6] "put him to an open shame"'));
  assert.ok(mdValid.includes('MISSED HALF: "minded to put her away privily"'));
  assert.ok(mdValid.includes('MEANINGS: DEFENDER [RULED AGAINST]'));
  assert.equal(mdValid.includes(ROWS_NOT_ANSWERED_LABEL), false);
  assert.equal(mdValid.includes(RULING_AND_GRADE_DIFFER_LABEL), false);

  const flagged = structuredClone(parsed);
  stampUnresolvedWeighFirstLacks(flagged, [
    { item_id: 'V1', code: 'WEIGH_FIRST_ROWS_NOT_ANSWERED', reason: 'missing' },
    { item_id: 'P1', code: 'WEIGH_FIRST_RULING_GRADE_DIFFER', reason: 'differs' },
  ]);
  const mdFlagged = renderLedgerMarkdown('spark', flagged, derived);
  assert.ok(mdFlagged.includes(ROWS_NOT_ANSWERED_LABEL));
  assert.ok(mdFlagged.includes(RULING_AND_GRADE_DIFFER_LABEL));
});

test('C8-9: Step 2 retry timeout/unparseable preserves vote, stamps Draft 7 lacks, and never leaks Draft 7 codes into V3 faults', async () => {
  const rounds = {
    CR1: 'DECLARED CHAIN:\nD1: Joseph is named father.\n[L1] Matthew 1:19 "Then Joseph her husband"\n[L3] Hebrews 6:6; Matthew 1:24\n[L4] Social shame.',
    CR2: 'ANSWER: Matthew 1:19\n[L1] Matthew 1:19 "Then Joseph her husband"\n[L3] Hebrews 6:6; Matthew 1:24\n[L4] Social shame before household taking.',
    DR1: 'DECLARED CHAIN:\nCK: No biological father.\n[L1] Matthew 1:19 "Then Joseph her husband"\n[L4] Put away.',
    DR2: 'Reply.',
  };
  const validLayers = {
    l1: 'Matthew 1:19 "Then Joseph her husband"',
    l2: 'paradeigmatizo',
    l3: 'Matthew 1:24',
    l4: 'Answer fails to fit.',
  };
  const ledgerMissingWf: VerdictLedger = {
    links: [
      { id: 'D1', side: 'DEFENDER', status: 'STANDS', is_keystone: true },
      { id: 'CK', side: 'CHALLENGER', status: 'STANDS', is_keystone: true },
    ],
    answer_checks: [
      {
        id: 'V1',
        side: 'DEFENDER',
        verse: 'Matthew 1:19',
        grade: 'MISSES',
        quoted_answer: 'Social shame before household taking.',
        layers: validLayers,
      },
    ],
    collisions: [
      {
        id: 'P1',
        def_link: 'D1',
        chal_link: 'CK',
        verse: 'Matthew 1:19',
        grade: 'DEFENDER_LINK_BROKEN',
        pressed_verse: 'Matthew 1:19 "Then Joseph her husband"',
        quoted_answer: 'Social shame before household taking.',
        why_not_fit: 'Does not fit Matthew 1:19.',
        layers: validLayers,
      },
    ],
  };

  // Plain-English V3 fault fallback strips Draft 8 machine field names
  assert.equal(
    toPlainEnglishV3Fault('WEIGH_FIRST_ROWS_NOT_ANSWERED'),
    'missing answers to the marked rows laid by that side',
  );
  assert.equal(
    toPlainEnglishV3Fault('WEIGH_FIRST_RULING_GRADE_DIFFER'),
    'the meaning ruling and the grade do not agree',
  );
  assert.equal(toPlainEnglishV3Fault('WEIGH_FIRST_ROWS_NOT_ANSWERED', 'P1 missing rows_answered').includes('rows_answered'), false);
  assert.equal(toPlainEnglishV3Fault('WEIGH_FIRST_RULING_GRADE_DIFFER', 'P1 missing both_agree and missed_half').includes('both_agree'), false);
  assert.equal(toPlainEnglishV3Fault('WEIGH_FIRST_RULING_GRADE_DIFFER', 'P1 missing both_agree and missed_half').includes('missed_half'), false);

  await withSwitchesAsync('true', 'true', async () => {
    const wfDefects = validateJudgeLedger(ledgerMissingWf, rounds, () => 'OK').defects.filter(d =>
      isWeighFirstFormDefect(d),
    );
    assert.ok(wfDefects.length >= 2);

    const runScenario = async (v3Enabled: boolean, mode: 'timeout' | 'unparseable' | 'mixed_v3') => {
      const prevV3 = process.env.BAD_TESTIMONY_VIOLATION_STATEMENTS_ENABLED;
      process.env.BAD_TESTIMONY_VIOLATION_STATEMENTS_ENABLED = v3Enabled ? 'true' : 'false';
      try {
        const cp = createInitialCheckpoint(
          {
            topic: 'Did Christ have a biological father?',
            defender_profile: 'plain',
            challenger_profile: 'plain',
            panel_size: 3,
            bad_testimony_dashboard: {
              enabled: v3Enabled,
              phase2Enabled: v3Enabled,
              violationStatementsEnabled: v3Enabled,
            },
          } as DebateCheckpoint['request'],
          `run-c8-9-${v3Enabled ? 'v3' : 'nonv3'}-${mode}`,
        );
        cp.rounds = rounds;
        cp.seats = {
          defender: { seat: 'defender', api_model: 'anthropic/claude-sonnet-5.6', fam: 'anthropic', max_tokens: 16384 },
          challenger: { seat: 'challenger', api_model: 'anthropic/claude-opus-5.6', fam: 'anthropic', max_tokens: 16384 },
          synthesis: { seat: 'synthesis', api_model: 'anthropic/claude-sonnet-5.6', fam: 'anthropic', max_tokens: 16384 },
          enforcer: { seat: 'enforcer', api_model: 'openai/gpt-6.2-sol', fam: 'openai', max_tokens: 32768 },
          enforcer2: { seat: 'enforcer2', api_model: 'amazon/ergo-1.0', fam: 'bedrock', max_tokens: 32768 },
          judges: [{ seat: 'spark', api_model: 'meta/muse-spark-1.3', fam: 'meta', max_tokens: 16384 }],
          panel: [{ seat: 'spark', api_model: 'meta/muse-spark-1.3', fam: 'meta', max_tokens: 16384 }],
          alternates: [],
        } as DebateCheckpoint['seats'];
        cp.canonical_checklist = {
          defender_links: [{ id: 'D1', side: 'DEFENDER', num: 1, claim: 'Joseph named', is_keystone: true }],
          challenger_links: [{ id: 'CK', side: 'CHALLENGER', num: 0, claim: 'No father', is_keystone: true }],
          pressed_verses: [
            {
              id: 'V1',
              side: 'DEFENDER',
              verse: 'Matthew 1:19',
              means: 'test',
              target_link: 'D1',
              defender_laid_rows: ['Hebrews 6:6', 'Matthew 1:24'],
              challenger_laid_rows: [],
            },
          ],
          collisions: [
            {
              id: 'P1',
              target_side: 'DEFENDER',
              def_link: 'D1',
              chal_link: 'CK',
              premise: 1,
              verse: 'Matthew 1:19',
              verses: ['Matthew 1:19'],
              defender_laid_rows: ['Hebrews 6:6', 'Matthew 1:24'],
              challenger_laid_rows: [],
            },
          ],
        };
        cp.kjv_cache = {
          'matthew 1:19': 'Then Joseph her husband, being a just [man], and not willing to make her a publick example, was minded to put her away privily.',
        };

        const pendingOutcome = {
          seat: 'spark',
          fam: 'meta',
          api_model: 'meta/muse-spark-1.3',
          role: 'panel',
          raw_text: JSON.stringify(ledgerMissingWf),
          verdict_tag: 'PENDING_STEP2',
          framework_verdict: 'PENDING_STEP2',
          defense_standing: 'PENDING_STEP2',
          challenge_standing: 'PENDING_STEP2',
          conceded_links: 0,
          challenger_conceded_links: 0,
          drv_items: [],
          drv_uncured: wfDefects.length,
          cure_skipped_trial_only: false,
          cure_llm_called: false,
          parse_failed: false,
          removed: false,
          verdict_ledger: structuredClone(ledgerMissingWf),
          step2_pending_defects: wfDefects,
          conversation_messages: [{ role: 'user', content: 'judge' }],
        } as unknown as JudgeSeatOutcome;

        const transports: OrchestratorTransports = {
          llm: {
            call: async () => {
              if (mode === 'timeout') {
                throw new Error('HTTP 504 gateway timeout');
              }
              if (mode === 'unparseable') {
                return { text: 'NOT JSON AT ALL', finish_reason: 'stop', prompt_tokens: 100, completion_tokens: 10 };
              }
              const mixedLedger = structuredClone(ledgerMissingWf);
              mixedLedger.collisions[0].pressed_verse = '';
              mixedLedger.collisions[0].quoted_answer = '';
              mixedLedger.collisions[0].why_not_fit = '';
              return { text: JSON.stringify(mixedLedger), finish_reason: 'stop', prompt_tokens: 100, completion_tokens: 100 };
            },
          },
          db: {} as OrchestratorTransports['db'],
          drive: {} as OrchestratorTransports['drive'],
        };

        return await runWaveBjStep2RetryInFreshStep(cp, [pendingOutcome], transports, 'PANEL_JUDGING');
      } finally {
        if (prevV3 === undefined) delete process.env.BAD_TESTIMONY_VIOLATION_STATEMENTS_ENABLED;
        else process.env.BAD_TESTIMONY_VIOLATION_STATEMENTS_ENABLED = prevV3;
      }
    };

    for (const v3Enabled of [true, false]) {
      for (const mode of ['timeout', 'unparseable'] as const) {
        const res = await runScenario(v3Enabled, mode);
        const out = res.updatedOutcomes[0];
        assert.equal(out.removed, false, `v3=${v3Enabled} mode=${mode} must NOT disqualify judge`);
        assert.equal(out.verdict_tag, 'BROKEN', `v3=${v3Enabled} mode=${mode} must preserve Call 1 vote`);
        assert.ok(out.verdict_ledger?.answer_checks[0]?.weigh_first_lacks?.includes(ROWS_NOT_ANSWERED_LABEL));
        assert.ok(out.verdict_ledger?.collisions[0]?.weigh_first_lacks?.includes(RULING_AND_GRADE_DIFFER_LABEL));
        assert.ok(out.raw_text.includes(ROWS_NOT_ANSWERED_LABEL));
        assert.ok(out.raw_text.includes(RULING_AND_GRADE_DIFFER_LABEL));
        assert.ok(res.logs.some(l => l.cure_status === 'RECORD-ONLY'));
      }
    }

    const mixedRes = await runScenario(true, 'mixed_v3');
    const mixedOut = mixedRes.updatedOutcomes[0];
    assert.equal(mixedOut.removed, false);
    assert.ok(mixedOut.verdict_ledger?.collisions[0]?.weigh_first_lacks?.includes(RULING_AND_GRADE_DIFFER_LABEL));
    assert.equal(
      (mixedOut.phase2_unresolved_step2_defects || []).some(d => isWeighFirstFormDefect(d)),
      false,
      'phase2_unresolved_step2_defects must exclude Draft 7 form defects',
    );
    assert.ok(
      (mixedOut.phase2_unresolved_step2_defects || []).length >= 1,
      'Real non-Draft-7 Step 2 defect must remain in phase2_unresolved_step2_defects',
    );
  });
});

test('C8-10: #6017 delta checks -- missed_half on UNFOOTED/overlapping/off-collision MISSES & singular Psalm ref canonicalization', () => {
  const kjvMap = new Map<string, string>([
    [
      'acts 2:30',
      'Therefore being a prophet, and knowing that God had sworn with an oath to him, that of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne;',
    ],
    [
      'psalms 132:11',
      'The LORD hath sworn in truth unto David; he will not turn from it; Of the fruit of thy body will I set upon thy throne.',
    ],
    [
      'matthew 1:20',
      'But while he thought on these things, behold, the angel of the Lord appeared unto him in a dream, saying, Joseph, thou son of David, fear not to take unto thee Mary thy wife: for that which is conceived in her is of the Holy Ghost.',
    ],
    [
      'romans 1:3',
      'Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;',
    ],
  ]);

  const checklist: CanonicalChecklist = {
    defender_links: [{ id: 'D1', claim: 'Seed of David' }],
    challenger_links: [{ id: 'C1', claim: 'No human father' }],
    pressed_verses: [
      {
        id: 'V1',
        side: 'DEFENDER',
        verse: 'Acts 2:30',
        defender_laid_rows: ['Psalm 132:11'],
      },
      {
        id: 'V2',
        side: 'CHALLENGER',
        verse: 'Matthew 1:20',
        challenger_laid_rows: ['Psalm 132:11'],
      },
      {
        id: 'V3',
        side: 'DEFENDER',
        verse: 'Romans 1:3',
        defender_laid_rows: ['Psalm 132:11'],
      },
    ],
    collisions: [
      {
        id: 'P1',
        def_link: 'D1',
        chal_link: 'C1',
        verse: 'Acts 2:30',
        verses: ['Acts 2:30'],
        defender_laid_rows: ['Psalm 132:11'],
      },
      {
        id: 'P2',
        def_link: 'D1',
        chal_link: 'C1',
        verse: 'Matthew 1:20',
        verses: ['Matthew 1:20'],
        challenger_laid_rows: ['Psalm 132:11'],
      },
      {
        id: 'P3',
        def_link: 'D1',
        chal_link: 'C1',
        verse: 'Matthew 1:20',
        verses: ['Matthew 1:20'],
        challenger_laid_rows: ['Psalm 132:11'],
      },
    ],
  };

  const validPsalmRows = [
    {
      rows: ['Psalm 132:11'],
      words: 'fruit of thy body',
      answer: 'Does not negate the second clause.',
    },
  ];

  // (a) MISSES + UNFOOTED + fabricated missed_half -> WEIGH_FIRST_RULING_GRADE_DIFFER (both sides)
  const unfootedCol: LedgerCollisionEntry = {
    id: 'P1',
    def_link: 'D1',
    chal_link: 'C1',
    verse: 'Acts 2:30',
    grade: 'UNDERDETERMINED',
    meanings: [
      { side: 'DEFENDER', meaning: 'Defender meaning', ruling: 'UNFOOTED' },
      { side: 'CHALLENGER', meaning: 'Challenger meaning', ruling: 'UNFOOTED' },
    ],
  };
  const dUnfootedFab = validateWeighFirstAnswerCheck(
    {
      id: 'V1',
      side: 'DEFENDER',
      verse: 'Acts 2:30',
      grade: 'MISSES',
      rows_answered: validPsalmRows,
      missed_half: 'totally fabricated words not in verse',
    },
    [unfootedCol],
    {},
    checklist,
    kjvMap,
  );
  assert.ok(
    dUnfootedFab.some(d => d.code === 'WEIGH_FIRST_RULING_GRADE_DIFFER'),
    'MISSES + UNFOOTED + fabricated missed_half must emit WEIGH_FIRST_RULING_GRADE_DIFFER',
  );
  assert.equal(
    dUnfootedFab.some(d => d.code === 'WEIGH_FIRST_ROWS_NOT_ANSWERED'),
    false,
    '(d) Singular Psalm 132:11 in printedRows must match canonicalized Psalm 132:11 in rows_answered',
  );

  // (b) Overlapping collisions (AGREES + UNFOOTED on same verse) + MISSES missing missed_half -> WEIGH_FIRST_RULING_GRADE_DIFFER
  const overlapCols: LedgerCollisionEntry[] = [
    {
      id: 'P2',
      def_link: 'D1',
      chal_link: 'C1',
      verse: 'Matthew 1:20',
      grade: 'UNDERDETERMINED',
      meanings: [
        { side: 'DEFENDER', meaning: 'Def meaning', ruling: 'AGREES' },
        { side: 'CHALLENGER', meaning: 'Chal meaning', ruling: 'AGREES' },
      ],
    },
    {
      id: 'P3',
      def_link: 'D1',
      chal_link: 'C1',
      verse: 'Matthew 1:20',
      grade: 'UNDERDETERMINED',
      meanings: [
        { side: 'DEFENDER', meaning: 'Def meaning 2', ruling: 'UNFOOTED' },
        { side: 'CHALLENGER', meaning: 'Chal meaning 2', ruling: 'UNFOOTED' },
      ],
    },
  ];
  const dOverlapMissing = validateWeighFirstAnswerCheck(
    {
      id: 'V2',
      side: 'CHALLENGER',
      verse: 'Matthew 1:20',
      grade: 'MISSES',
      rows_answered: validPsalmRows,
    },
    overlapCols,
    {},
    checklist,
    kjvMap,
  );
  assert.ok(
    dOverlapMissing.some(d => d.code === 'WEIGH_FIRST_RULING_GRADE_DIFFER'),
    'Overlapping AGREES + UNFOOTED on MISSES without missed_half must emit WEIGH_FIRST_RULING_GRADE_DIFFER',
  );
  const dOverlapValid = validateWeighFirstAnswerCheck(
    {
      id: 'V2',
      side: 'CHALLENGER',
      verse: 'Matthew 1:20',
      grade: 'MISSES',
      rows_answered: validPsalmRows,
      missed_half: 'Joseph, thou son of David',
    },
    overlapCols,
    {},
    checklist,
    kjvMap,
  );
  assert.equal(dOverlapValid.length, 0, 'Overlapping AGREES + UNFOOTED with real missed_half + Psalm 132:11 passes cleanly');

  // (c) Off-collision MISSES with fabricated missed_half -> WEIGH_FIRST_RULING_GRADE_DIFFER
  const dOffColFab = validateWeighFirstAnswerCheck(
    {
      id: 'V3',
      side: 'DEFENDER',
      verse: 'Romans 1:3',
      grade: 'MISSES',
      rows_answered: validPsalmRows,
      missed_half: 'invented words nowhere in romans',
    },
    overlapCols,
    {},
    checklist,
    kjvMap,
  );
  assert.ok(
    dOffColFab.some(d => d.code === 'WEIGH_FIRST_RULING_GRADE_DIFFER'),
    'Off-collision MISSES with fabricated missed_half must emit WEIGH_FIRST_RULING_GRADE_DIFFER',
  );
  const dOffColOk = validateWeighFirstAnswerCheck(
    {
      id: 'V3',
      side: 'DEFENDER',
      verse: 'Romans 1:3',
      grade: 'MISSES',
      rows_answered: validPsalmRows,
      missed_half: 'seed of David according to the flesh',
    },
    overlapCols,
    {},
    checklist,
    kjvMap,
  );
  assert.equal(dOffColOk.length, 0, 'Off-collision MISSES with real missed_half + Psalm 132:11 passes cleanly');
});

test('C8-D7-FA-FB (WALL-17782 F-A & F-B): switch-OFF parity for answer-check laid-verse reader and downgraded collision break fields on BOTH sides', () => {
  const prevWf = process.env.JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED;
  const prevJl = process.env.JUDGES_LAYERS_RULE_ENABLED;
  try {
    // --- F-A: extractLaidVersesForAnswerCheckAndComputeOmitted skips `-- MEANS:` press lines when switch OFF ---
    const pressRounds = {
      CR2: [
        '1. Acts 2:30 "of the fruit of his loins, according to the flesh" -- MEANS: [L2] osphys (G3751) loins [L3] 2 Samuel 7:12 "which shall proceed out of thy bowels" | PROVEN',
      ].join('\n'),
      DR2: [
        '1. Matthew 1:25 "And knew her not till she had brought forth her firstborn son" -- MEANS: [L2] ginosko (G1097) know [L3] Luke 1:34 "seeing I know not a man" | PROVEN',
      ].join('\n'),
      CR3: '',
      DR3: '',
      CR4: '',
      DR4: '',
    };

    delete process.env.JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED;
    delete process.env.JUDGES_LAYERS_RULE_ENABLED;
    const defOff = extractLaidVersesForAnswerCheckAndComputeOmitted(pressRounds, 'DEFENDER', 'Acts 2:30', '');
    const chalOff = extractLaidVersesForAnswerCheckAndComputeOmitted(pressRounds, 'CHALLENGER', 'Matthew 1:25', '');
    assert.deepEqual(defOff.laid_verses, [], 'F-A switch OFF: Defender press-line-only verse must return [] like live d22cc7e2e');
    assert.deepEqual(chalOff.laid_verses, [], 'F-A switch OFF: Challenger press-line-only verse must return [] like live d22cc7e2e');

    process.env.JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED = 'true';
    process.env.JUDGES_LAYERS_RULE_ENABLED = 'true';
    const defOn = extractLaidVersesForAnswerCheckAndComputeOmitted(pressRounds, 'DEFENDER', 'Acts 2:30', '');
    const chalOn = extractLaidVersesForAnswerCheckAndComputeOmitted(pressRounds, 'CHALLENGER', 'Matthew 1:25', '');
    assert.ok(defOn.laid_verses.includes('2 Samuel 7:12'), 'F-A switch ON: Defender press line [L3] row is read');
    assert.ok(chalOn.laid_verses.includes('Luke 1:34'), 'F-A switch ON: Challenger press line [L3] row is read');

    // --- F-B: applyTempLayerStatementReply keeps break fields on UNDERDETERMINED when switch OFF (both sides, direct + coupled) ---
    const makeBaseLedger = (): VerdictLedger => ({
      links: [
        { id: 'D1', side: 'DEFENDER', status: 'STANDS', is_keystone: true },
        { id: 'D2', side: 'DEFENDER', status: 'STANDS' },
        { id: 'C1', side: 'CHALLENGER', status: 'STANDS', is_keystone: true },
        { id: 'C2', side: 'CHALLENGER', status: 'STANDS' },
      ],
      answer_checks: [],
      collisions: [
        {
          id: 'P1',
          def_link: 'D1',
          chal_link: null,
          verse: 'Matthew 1:19',
          grade: 'DEFENDER_LINK_BROKEN',
          pressed_verse: 'Matthew 1:19 "being a just man"',
          quoted_answer: 'spared her social shame',
          why_not_fit: 'prior defender break reason',
          layers: { l1: 'Matthew 1:19 "being a just man"', l3: 'Hebrews 6:6 "open shame"', l4: 'prior def' },
        },
        {
          id: 'P2',
          def_link: 'D1',
          chal_link: null,
          verse: 'Matthew 1:24',
          grade: 'DEFENDER_LINK_BROKEN',
          pressed_verse: 'Matthew 1:24 "took unto him his wife"',
          quoted_answer: 'took unto him his wife',
          why_not_fit: 'prior coupled defender break reason',
          layers: { l1: 'Matthew 1:24 "took unto him his wife"', l3: 'Matthew 1:18 "before they came together"', l4: 'prior coupled def' },
        },
        {
          id: 'P3',
          def_link: null,
          chal_link: 'C1',
          verse: 'Luke 1:34',
          grade: 'CHALLENGER_LINK_BROKEN',
          pressed_verse: 'Luke 1:34 "seeing I know not a man"',
          quoted_answer: 'permanent celibacy vow',
          why_not_fit: 'prior challenger break reason',
          layers: { l1: 'Luke 1:34 "seeing I know not a man"', l3: 'Luke 1:31 "thou shalt conceive"', l4: 'prior chal' },
        },
        {
          id: 'P4',
          def_link: null,
          chal_link: 'C1',
          verse: 'Luke 1:31',
          grade: 'CHALLENGER_LINK_BROKEN',
          pressed_verse: 'Luke 1:31 "thou shalt conceive"',
          quoted_answer: 'thou shalt conceive',
          why_not_fit: 'prior coupled challenger break reason',
          layers: { l1: 'Luke 1:31 "thou shalt conceive"', l3: 'Luke 1:34 "seeing I know not a man"', l4: 'prior coupled chal' },
        },
      ],
    });
    const fbRounds = {
      CR3: [
        'ANSWER: Matthew 1:19\n[L1] Matthew 1:19 "being a just man"\n[L3] Hebrews 6:6 "open shame"\n[L4] spared her social shame',
        'ANSWER: Matthew 1:24\n[L1] Matthew 1:24 "took unto him his wife"\n[L3] Matthew 1:18 "before they came together"\n[L4] took unto him his wife',
      ].join('\n\n'),
      DR3: [
        'ANSWER: Luke 1:34\n[L1] Luke 1:34 "seeing I know not a man"\n[L3] Luke 1:31 "thou shalt conceive"\n[L4] permanent celibacy vow',
        'ANSWER: Luke 1:31\n[L1] Luke 1:31 "thou shalt conceive"\n[L3] Luke 1:34 "seeing I know not a man"\n[L4] thou shalt conceive',
      ].join('\n\n'),
    };
    const fbChecklist = {
      defender_links: [
        { id: 'D1', side: 'DEFENDER' as const, num: 1, claim: 'D1', is_keystone: true },
        { id: 'D2', side: 'DEFENDER' as const, num: 2, claim: 'D2', is_keystone: false },
      ],
      challenger_links: [
        { id: 'C1', side: 'CHALLENGER' as const, num: 1, claim: 'C1', is_keystone: true },
        { id: 'C2', side: 'CHALLENGER' as const, num: 2, claim: 'C2', is_keystone: false },
      ],
      pressed_verses: [],
      collisions: [
        { id: 'P1', target_side: 'DEFENDER' as const, def_link: 'D1', chal_link: null, premise: 1, verse: 'Matthew 1:19', verses: ['Matthew 1:19'] },
        { id: 'P2', target_side: 'DEFENDER' as const, def_link: 'D1', chal_link: null, premise: 2, verse: 'Matthew 1:24', verses: ['Matthew 1:24'] },
        { id: 'P3', target_side: 'CHALLENGER' as const, def_link: null, chal_link: 'C1', premise: 1, verse: 'Luke 1:34', verses: ['Luke 1:34'] },
        { id: 'P4', target_side: 'CHALLENGER' as const, def_link: null, chal_link: 'C1', premise: 2, verse: 'Luke 1:31', verses: ['Luke 1:31'] },
      ],
    };
    const fbTargets = [
      { id: 'P1', kind: 'collision' as const, side: 'DEFENDER' as const, first_grade: 'DEFENDER_LINK_BROKEN', verse: 'Matthew 1:19' },
      { id: 'P3', kind: 'collision' as const, side: 'CHALLENGER' as const, first_grade: 'CHALLENGER_LINK_BROKEN', verse: 'Luke 1:34' },
    ];
    const fbReply = {
      statements: [
        {
          id: 'P1',
          grade: 'UNDERDETERMINED',
          quoted_answer: 'NONE',
          layers: { l1: 'Matthew 1:19 "being a just man"', l3: 'Hebrews 6:6 "open shame"', l4: 'Both sides keep rows open.' },
          reason: 'Revising P1 to UNDERDETERMINED.',
        },
        {
          id: 'P3',
          grade: 'UNDERDETERMINED',
          quoted_answer: 'NONE',
          layers: { l1: 'Luke 1:34 "seeing I know not a man"', l3: 'Luke 1:31 "thou shalt conceive"', l4: 'Both sides keep rows open.' },
          reason: 'Revising P3 to UNDERDETERMINED.',
        },
      ],
      coupled_changes: {
        collisions: [
          {
            id: 'P2',
            grade: 'UNDERDETERMINED',
            layers: { l1: 'Matthew 1:24 "took unto him his wife"', l3: 'Matthew 1:18 "before they came together"', l4: 'Coupled P2 stays open.' },
            reason: 'Coupled P2 revised.',
          },
          {
            id: 'P4',
            grade: 'UNDERDETERMINED',
            layers: { l1: 'Luke 1:31 "thou shalt conceive"', l3: 'Luke 1:34 "seeing I know not a man"', l4: 'Coupled P4 stays open.' },
            reason: 'Coupled P4 revised.',
          },
        ],
      },
    };

    // Switch OFF: pressed_verse, quoted_answer, why_not_fit MUST remain preserved on all 4 downgraded collisions
    delete process.env.JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED;
    delete process.env.JUDGES_LAYERS_RULE_ENABLED;
    const resOff = applyTempLayerStatementReply({
      seat: 'spark',
      ledger: makeBaseLedger(),
      targets: fbTargets,
      targetVerses: ['Matthew 1:19', 'Matthew 1:24', 'Luke 1:34', 'Luke 1:31'],
      rawReply: JSON.stringify(fbReply),
      rounds: fbRounds,
      checklist: fbChecklist,
    });
    for (const id of ['P1', 'P2', 'P3', 'P4']) {
      const c = resOff.ledger.collisions.find(x => x.id === id)!;
      assert.equal(c.grade, 'UNDERDETERMINED', `F-B OFF ${id} grade changed`);
      assert.ok(c.pressed_verse, `F-B OFF ${id} must preserve pressed_verse like live d22cc7e2e`);
      assert.ok(c.quoted_answer, `F-B OFF ${id} must preserve quoted_answer like live d22cc7e2e`);
      assert.ok(c.why_not_fit, `F-B OFF ${id} must preserve why_not_fit like live d22cc7e2e`);
    }

    // Switch ON: pressed_verse, quoted_answer, why_not_fit MUST be cleared on all 4 downgraded collisions
    process.env.JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED = 'true';
    process.env.JUDGES_LAYERS_RULE_ENABLED = 'true';
    const resOn = applyTempLayerStatementReply({
      seat: 'spark',
      ledger: makeBaseLedger(),
      targets: fbTargets,
      targetVerses: ['Matthew 1:19', 'Matthew 1:24', 'Luke 1:34', 'Luke 1:31'],
      rawReply: JSON.stringify(fbReply),
      rounds: fbRounds,
      checklist: fbChecklist,
    });
    for (const id of ['P1', 'P2', 'P3', 'P4']) {
      const c = resOn.ledger.collisions.find(x => x.id === id)!;
      assert.equal(c.grade, 'UNDERDETERMINED', `F-B ON ${id} grade changed`);
      assert.equal(c.pressed_verse, undefined, `F-B ON ${id} clears stale pressed_verse`);
      assert.equal(c.quoted_answer, undefined, `F-B ON ${id} clears stale quoted_answer`);
      assert.equal(c.why_not_fit, undefined, `F-B ON ${id} clears stale why_not_fit`);
    }
  } finally {
    if (prevWf === undefined) delete process.env.JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED;
    else process.env.JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED = prevWf;
    if (prevJl === undefined) delete process.env.JUDGES_LAYERS_RULE_ENABLED;
    else process.env.JUDGES_LAYERS_RULE_ENABLED = prevJl;
  }
});

test('C8-D7-ENFORCERS-D3: verbatim 25bab20de Draft 3 placed straight after WEIGH_FIRST_DRAFT7_RULE in Central Enforcer & Final Oversight ONLY when BOTH switches ON (0-byte diff otherwise, Judges untouched)', async () => {
  const {
    WEIGH_FIRST_ENFORCERS_FORM_DRAFT3,
    buildCentralEnforcerMessages,
    buildFinalOversightMessages,
    buildVerdictLedgerJudgeMessages,
  } = await import('../prompts/panel_prompts.ts');

  const EXPECTED_D3 =
    'Your reply holds no `meanings`, `footing`, `against`, `unlinked`, `both_agree`, `rows_answered` or `missed_half`. Show your ruling on the pressed verse in the `layers` of the item that turns on that verse: `l1`, the pressed verse; `l2`, the word, where your ruling rests on it; `l3`, the rows your ruling rests on; `links`, the link from each layer shown to your ruling; `l4`, your ruling. For a meaning you rule against, `reason` names the row or word it cannot agree with. For a meaning you rule "UNFOOTED", `reason` names the part that no laid layer leads to. `reason` answers every row of that side\'s last answer at that verse, each by its reference, and says how your ruling agrees with your grade. Where you are shown no checklist, the rows each side laid at that verse stand in its rounds.';

  assert.equal(WEIGH_FIRST_ENFORCERS_FORM_DRAFT3, EXPECTED_D3);

  const prevWf = process.env.JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED;
  const prevJl = process.env.JUDGES_LAYERS_RULE_ENABLED;
  const prevRl = process.env.READERS_ENFORCERS_LAYERS_RULE_ENABLED;
  const minRounds: Record<string, string> = {
    cr1: 'DECLARED CHAIN:\nD1: Seed of David.\n[L1] Romans 1:3 "seed of David"',
    dr1: 'CHALLENGER POSITION:\n[L1] Luke 1:34 "How shall this be"',
  };
  const minChecklist = {
    defender_links: [{ id: 'D1', side: 'DEFENDER' as const, num: 1, is_keystone: true, claim: 'Seed of David.' }],
    challenger_links: [{ id: 'CK', side: 'CHALLENGER' as const, num: 0, is_keystone: true, claim: 'No biological father.' }],
    pressed_verses: [],
    collisions: [],
  };

  try {
    const combos: Array<[boolean, boolean, boolean]> = [
      [false, false, false],
      [true, false, true],
      [true, true, false],
      [false, true, true],
      [true, true, true],
    ];
    for (const [wfOn, jlOn, rlOn] of combos) {
      process.env.JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED = wfOn ? 'true' : 'false';
      process.env.JUDGES_LAYERS_RULE_ENABLED = jlOn ? 'true' : 'false';
      process.env.READERS_ENFORCERS_LAYERS_RULE_ENABLED = rlOn ? 'true' : 'false';
      const label = `wf=${wfOn},jl=${jlOn},rl=${rlOn}`;
      const ceWarnings: string[] = [];
      const foWarnings: string[] = [];
      const ceSys = buildCentralEnforcerMessages(minRounds, minChecklist, null, undefined, ceWarnings)[0].content;
      const foSys = buildFinalOversightMessages(minRounds, [], [], null, undefined, foWarnings)[0].content;
      const jSys = buildVerdictLedgerJudgeMessages(
        { topic: 'Topic', rounds: minRounds, checklist: minChecklist } as any,
        minChecklist,
      )[0].content;

      assert.equal(ceWarnings.length, 0, `${label}: zero Central Enforcer anchor warnings`);
      assert.equal(foWarnings.length, 0, `${label}: zero Final Oversight anchor warnings`);
      // Judges' text NEVER carries Enforcers' Draft 3 under ANY switch combination
      assert.equal(jSys.includes(EXPECTED_D3), false, `${label}: Judges prompt must NEVER include Enforcers Draft 3`);

      if (wfOn && jlOn && rlOn) {
        assert.ok(
          ceSys.includes(`${WEIGH_FIRST_DRAFT7_RULE} ${EXPECTED_D3}`),
          `${label}: Central Enforcer must place exact Draft 3 straight after WEIGH_FIRST_DRAFT7_RULE`,
        );
        assert.ok(
          foSys.includes(`${WEIGH_FIRST_DRAFT7_RULE} ${EXPECTED_D3}`),
          `${label}: Final Oversight must place exact Draft 3 straight after WEIGH_FIRST_DRAFT7_RULE`,
        );
        assert.equal(ceSys.split(EXPECTED_D3).length - 1, 1, `${label}: Central Enforcer Draft 3 appears exactly once`);
        assert.equal(foSys.split(EXPECTED_D3).length - 1, 1, `${label}: Final Oversight Draft 3 appears exactly once`);
      } else {
        assert.equal(ceSys.includes(EXPECTED_D3), false, `${label}: Central Enforcer must omit Draft 3 unless BOTH switches ON`);
        assert.equal(foSys.includes(EXPECTED_D3), false, `${label}: Final Oversight must omit Draft 3 unless BOTH switches ON`);
      }
    }
  } finally {
    if (prevWf === undefined) delete process.env.JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED;
    else process.env.JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED = prevWf;
    if (prevJl === undefined) delete process.env.JUDGES_LAYERS_RULE_ENABLED;
    else process.env.JUDGES_LAYERS_RULE_ENABLED = prevJl;
    if (prevRl === undefined) delete process.env.READERS_ENFORCERS_LAYERS_RULE_ENABLED;
    else process.env.READERS_ENFORCERS_LAYERS_RULE_ENABLED = prevRl;
  }
});

test('C8-D7-COMMIT12-COMPOSE: 4-way matrix of COMMIT12_GROUND_A_DRAFT5_ENABLED x JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED composes cleanly across Judges, Central Enforcer, and Final Oversight', () => {
  const prevC12 = process.env.COMMIT12_GROUND_A_DRAFT5_ENABLED;
  const prevWf = process.env.JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED;
  const prevJl = process.env.JUDGES_LAYERS_RULE_ENABLED;
  const LIVE_GROUND_A = '(a) the block stating the [L4] exhibits fewer than two prior layers ([L1]-[L3]) for it; or';
  const DRAFT5_GROUND_A =
    '(a) the [L4] fails this rule: "A Layer 4 step exists only when it stands on at least two of the lower layers, shown, with the link from each to the inference. An inference that shows fewer than two is not Layer 4. It is the reader\'s opinion, and it has no place in a finding."; or';
  const checklist = { links: [], answer_checks: [], collisions: [] };
  const rounds = { CR1: 'd', DR1: 'c' };
  try {
    for (const c12On of [false, true]) {
      for (const wfOn of [false, true]) {
        process.env.COMMIT12_GROUND_A_DRAFT5_ENABLED = c12On ? 'true' : 'false';
        process.env.JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED = wfOn ? 'true' : 'false';
        process.env.JUDGES_LAYERS_RULE_ENABLED = wfOn ? 'true' : 'false';
        const jSys = buildVerdictLedgerJudgeMessages({ topic: 'T', rounds, judgesLayersRuleEnabled: wfOn }, checklist)[0].content;
        const ceSys = buildCentralEnforcerMessages(rounds, checklist, null)[0].content;
        const foSys = buildFinalOversightMessages(rounds, [], [], null)[0].content;
        const tag = `c12=${c12On},wf=${wfOn}`;
        for (const [role, txt] of [['judge', jSys], ['ce', ceSys], ['fo', foSys]] as const) {
          assert.equal(txt.includes(DRAFT5_GROUND_A), c12On, `${tag} ${role}: Draft 5 Ground (a)`);
          assert.equal(txt.includes(LIVE_GROUND_A), !c12On, `${tag} ${role}: Live Ground (a)`);
          assert.equal(txt.includes(WEIGH_FIRST_DRAFT7_RULE), wfOn, `${tag} ${role}: Weigh First Draft 7`);
        }
      }
    }
  } finally {
    if (prevC12 === undefined) delete process.env.COMMIT12_GROUND_A_DRAFT5_ENABLED;
    else process.env.COMMIT12_GROUND_A_DRAFT5_ENABLED = prevC12;
    if (prevWf === undefined) delete process.env.JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED;
    else process.env.JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED = prevWf;
    if (prevJl === undefined) delete process.env.JUDGES_LAYERS_RULE_ENABLED;
    else process.env.JUDGES_LAYERS_RULE_ENABLED = prevJl;
  }
});
