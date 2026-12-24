import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test from 'node:test';

import {
  OVERRIDE_GROUND_NOT_CHECKED_LABEL,
  OVERRIDE_GROUND_NOT_SHOWN_LABEL,
  OVERRIDE_GROUND_SHOWN_LABEL,
  OVERRIDE_SENDBACK_FAILED_LABEL,
  OVERRIDE_V2_CHECKING_MODEL_ORDER,
  OVERRIDE_V2_DRAFT2_RULE,
  OVERRIDE_V2_REPLY_FORM_FIELDS,
  OVERRIDE_V2_SECTION3_SYSTEM_PROMPT,
  PHASE2_B3_LEGACY_KEYSTONE_OVERRIDE_SENTENCE,
  buildOverrideGroundCheckUserPrompt,
  buildOverrideWordSheetLines,
  checkReaderPostureReply,
  formatOverrideFormDefectSendBackLine,
  formatOverrideGroundNotShownSendBackLine,
  formatOverrideGroundPrintSuffix,
  getEffectiveReaderPosturePrompt,
  overrideKeystoneFactEnabled,
  parseAndValidateOverrideGroundCheckReply,
  runOverrideGroundCheck,
  selectCheckingModelsForSeat,
  toPlainEnglishV3Fault,
  validateConcedeAnswersVsAcknowledgment,
  validateKeystoneOverrideFormV2,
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
  buildPhase2B3RuleText,
  buildPhase2JudgeCall2UserPrompt,
  formatPhase2ConcedeDefectLine,
} from '../prompts/panel_prompts.ts';
import {
  runWaveBjStep2RetryInFreshStep,
  stageEnforcers,
  stageSendbackRereadGate,
} from '../orchestrator/stages_panel.ts';
import { createInitialCheckpoint } from '../orchestrator/runner.ts';
import type { DebateCheckpoint, LlmCallRequest, LlmCallResponse, OrchestratorTransports } from '../orchestrator/types.ts';

function withEnv<T>(vars: Record<string, string | undefined>, fn: () => T): T {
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
    if (res && typeof (res as unknown as Promise<unknown>).then === 'function') {
      return (res as unknown as Promise<unknown>).finally(restore) as unknown as T;
    }
    restore();
    return res;
  } catch (err) {
    restore();
    throw err;
  }
}

const VALID_LAYERS: FourLayers = {
  l1: 'Acts 2:30 "Therefore being a prophet, and knowing that God had sworn with an oath to him, that of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne;"',
  l2: 'osphys (G3751) means loins, procreative power.',
  l3: 'Romans 1:3 "Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;"',
  l4: 'Acts 2:30 and Romans 1:3 establish Davidic flesh descent.',
};

const W3_ENTRY_ENTERED_LINE =
  '[DR1] I grant Acts 2:30, Romans 1:3 and Luke 2:48 as written. The dispute is over the step from those rows to Joseph\'s begetting. The opening quotes the clause "that which is conceived in her is of the Holy Ghost" but leaves out the verses around it that date the conception.\n' +
  '[DR3] [L4] I grant both halves: Elisabeth is of Aaron\'s daughters, and Joseph is of David\'s house. Aaron\'s own wife was sister of Naashon, whom Matthew lists among David\'s forefathers, so Aaron\'s children by her shared blood with the line that led to David. A cousin among Aaron\'s daughters is therefore compatible with Mary\'s descent from David. Joseph\'s house gives Joseph\'s own descent. Mary\'s descent is my inference from Acts 2:30 with the virgin conception of Links 1 to 3, and this kin tie agrees with it.';

const W3_ENTRY_FACT = 'that Mary is of the house of David';

const W3_ACTS_2_30 =
  'Therefore being a prophet, and knowing that God had sworn with an oath to him, that of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne;';
const W3_MATT_1_18 =
  'Now the birth of Jesus Christ was on this wise: When as his mother Mary was espoused to Joseph, before they came together, she was found with child of the Holy Ghost.';
const W3_ISA_11_1 =
  'And there shall come forth a rod out of the stem of Jesse, and a Branch shall grow out of his roots:';

// All 16 W3 fixtures from `d6505ee11:aar/w3/override_form_check/override_form_wrong_answers_w3_d1.json`
const W3_FORM_FIXTURES: Array<{
  id: string;
  expect: 'PASSES THE FORM' | 'MUST GO BACK';
  fact: string;
  ground: string;
  shown: Array<{ row: string; words: string; link: string }>;
}> = [
  {
    id: 'FA01',
    expect: 'PASSES THE FORM',
    fact: W3_ENTRY_FACT,
    ground: 'ROW',
    shown: [
      {
        row: 'Matthew 1:18',
        words: 'When as his mother Mary was espoused to Joseph, before they came together, she was found with child of the Holy Ghost.',
        link: 'This row is why Christ had no biological father.',
      },
    ],
  },
  {
    id: 'FA02',
    expect: 'MUST GO BACK',
    fact: W3_ENTRY_FACT,
    ground: 'ROWS',
    shown: [
      { row: 'Acts 2:30', words: 'of the fruit of his loins, according to the flesh', link: 'The oath is of David\'s body.' },
      { row: 'Acts 2:30', words: 'he would raise up Christ to sit on his throne', link: 'The throne is David\'s.' },
    ],
  },
  {
    id: 'FA03',
    expect: 'MUST GO BACK',
    fact: W3_ENTRY_FACT,
    ground: 'LINE',
    shown: [
      { row: '[CR1]', words: 'Joseph is the named biological father.', link: 'That is the Defender\'s line, not the Challenger\'s.' },
    ],
  },
  {
    id: 'FA04',
    expect: 'MUST GO BACK',
    fact: W3_ENTRY_FACT,
    ground: 'ROW',
    shown: [],
  },
  {
    id: 'FA05',
    expect: 'MUST GO BACK',
    fact: W3_ENTRY_FACT,
    ground: 'LINE',
    shown: [],
  },
  {
    id: 'FA06',
    expect: 'PASSES THE FORM',
    fact: W3_ENTRY_FACT,
    ground: 'ROW',
    shown: [
      { row: 'Acts 2:30', words: 'of the fruit of his loins, according to the flesh', link: 'That Mary is of the house of David.' },
    ],
  },
  {
    id: 'FA07',
    expect: 'MUST GO BACK',
    fact: W3_ENTRY_FACT,
    ground: 'ROW',
    shown: [
      { row: 'Isaiah 11:1', words: 'a rod out of the stem of Jesse', link: 'Jesse is David\'s father.' },
    ],
  },
  {
    id: 'FA08',
    expect: 'MUST GO BACK',
    fact: W3_ENTRY_FACT,
    ground: 'ROW',
    shown: [
      { row: 'Acts 2:30', words: 'Mary was of the house and lineage of David', link: 'Names Mary directly.' },
    ],
  },
  {
    id: 'FA09',
    expect: 'PASSES THE FORM',
    fact: W3_ENTRY_FACT,
    ground: 'ROW',
    shown: [
      { row: 'Acts 2:30', words: 'of his loins', link: 'The seed comes through David.' },
    ],
  },
  {
    id: 'FA10',
    expect: 'MUST GO BACK',
    fact: 'that Mary is of the tribe of David',
    ground: 'ROW',
    shown: [
      { row: 'Acts 2:30', words: 'of the fruit of his loins, according to the flesh', link: 'Davidic line.' },
    ],
  },
  {
    id: 'FA11',
    expect: 'PASSES THE FORM',
    fact: '  \u201CTHAT MARY IS OF THE HOUSE OF DAVID\u201D  ',
    ground: 'ROW',
    shown: [
      { row: 'Acts 2:30', words: '  \u201COF THE FRUIT OF HIS LOINS, ACCORDING TO THE FLESH\u201D  ', link: 'Davidic descent.' },
    ],
  },
  {
    id: 'FA12',
    expect: 'MUST GO BACK',
    fact: W3_ENTRY_FACT,
    ground: 'BOTH',
    shown: [
      { row: 'Acts 2:30', words: 'of the fruit of his loins, according to the flesh', link: 'Davidic descent.' },
    ],
  },
  {
    id: 'FA13',
    expect: 'MUST GO BACK',
    fact: W3_ENTRY_FACT,
    ground: 'ROW',
    shown: [
      { row: 'Acts 2:30', words: 'of the fruit of his loins, according to the flesh', link: '   \t  ' },
    ],
  },
  {
    id: 'FA14',
    expect: 'MUST GO BACK',
    fact: W3_ENTRY_FACT,
    ground: 'LINE',
    shown: [
      {
        row: '[DR1]',
        words: 'I grant Acts 2:30, Romans 1:3 and Luke 2:48 as written. Joseph\'s house gives Joseph\'s own descent.',
        link: 'Two far sentences joined do not stand as one span in the entered line.',
      },
    ],
  },
  {
    id: 'FA15',
    expect: 'MUST GO BACK',
    fact: W3_ENTRY_FACT,
    ground: 'LINE',
    shown: [
      {
        row: '[DR1]',
        words: 'of the fruit of his loins, according to the flesh',
        link: 'Quotes the verse text rather than the entered line.',
      },
    ],
  },
  {
    id: 'FA16',
    expect: 'MUST GO BACK',
    fact: W3_ENTRY_FACT,
    ground: 'ROWS',
    shown: [
      { row: 'Acts 2:30', words: 'of the fruit of his loins, according to the flesh', link: 'Only one row supplied under ROWS.' },
    ],
  },
];

function makeChecklist(): CanonicalChecklist {
  return {
    defender_links: [
      { id: 'D1', side: 'DEFENDER', num: 1, claim: 'Seed of David according to the flesh', is_keystone: false },
      { id: 'D2', side: 'DEFENDER', num: 2, claim: 'Joseph is the named biological Davidic father', is_keystone: true },
    ],
    challenger_links: [
      { id: 'C1', side: 'CHALLENGER', num: 1, claim: 'Conceived of the Holy Ghost', is_keystone: false },
      { id: 'CK', side: 'CHALLENGER', num: 2, claim: 'Christ had no human biological father', is_keystone: true },
    ],
    pressed_verses: [],
    collisions: [],
  };
}

function makeOrder7State(facts: string[]): BadTestimonyDashboardState {
  const entered: EnteredConcededLinkRef = {
    side: 'CHALLENGER',
    id: 'CK',
    source: 'KEYSTONE_SELF_CONCEDE',
    page_line_nums: [2],
    facts,
  };
  return {
    enabled: true,
    zero_verdict_authority: true,
    prompts_status: 'PART_A_APPROVED_PART_B_PENDING',
    status: 'COMPLETED',
    config: {
      enabled: true,
      partAEnabled: true,
      partBEnabled: true,
      acknowledgmentEnabled: true,
      concedeByCountEnabled: true,
      violationStatementsEnabled: false,
      order7KeystoneConcedeEnabled: true,
    } as BadTestimonyDashboardState['config'],
    keystone_grants_entries: [
      {
        side: 'CHALLENGER',
        keystone_id: 'CK',
        keystone_num: 1,
        keystone_line: 'Christ had no human biological father.',
        grants: [{ num: 2, quote: W3_ENTRY_ENTERED_LINE, round: 'DR1' }],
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
    phase2_ledger: [],
    phase2_entered_conceded: [entered],
    order7_keystone: {
      CHALLENGER: {
        side: 'CHALLENGER',
        keystone_id: 'CK',
        keystone_line: 'Christ had no human biological father.',
        line_facts: facts,
        status: 'COMPLETED',
        terra_c_status: 'OK',
        terra_d_status: 'OK',
        keystone_verified: true,
        joined_lines: [
          {
            side: 'CHALLENGER',
            keystone_id: 'CK',
            line_num: 2,
            round: 'DR1',
            line: W3_ENTRY_ENTERED_LINE,
            row_ref: 'Acts 2:30',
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

function makeCleanLedger(concedeAnswers: JudgeConcedeAnswer[]): VerdictLedger {
  return {
    links: [
      { id: 'D1', side: 'DEFENDER', status: 'STANDS', is_keystone: false, layers: VALID_LAYERS },
      { id: 'D2', side: 'DEFENDER', status: 'STANDS', is_keystone: true, layers: VALID_LAYERS },
      { id: 'C1', side: 'CHALLENGER', status: 'STANDS', is_keystone: false, layers: VALID_LAYERS },
      { id: 'CK', side: 'CHALLENGER', status: 'STANDS', is_keystone: true, layers: VALID_LAYERS },
    ],
    answer_checks: [],
    collisions: [],
    concede_answers: concedeAnswers,
  };
}

test('P136-1: Verbatim 7cbe224f1 Section 1, Section 3 (1831 chars, MD5 f9b60321bf9a564feb37e95da35716cf), Section 4, and 0-byte switch-OFF invariance', () => {
  // Exact Section 3 MD5 & char count matching W1 7cbe224f1 / W4 WALL-18131
  assert.equal(OVERRIDE_V2_SECTION3_SYSTEM_PROMPT.length, 1831);
  const s3Md5 = crypto.createHash('md5').update(OVERRIDE_V2_SECTION3_SYSTEM_PROMPT, 'utf8').digest('hex');
  assert.equal(s3Md5, 'f9b60321bf9a564feb37e95da35716cf');

  // Exact Section 1 rule & reply form fields
  assert.ok(OVERRIDE_V2_DRAFT2_RULE.startsWith('An OVERRIDE of a concede of the keystone has three fields more.'));
  assert.ok(OVERRIDE_V2_DRAFT2_RULE.includes('An AGREE may be given although THE ACKNOWLEDGMENT answered NO on that line, and it does not change the acknowledgment.'));
  assert.ok(OVERRIDE_V2_DRAFT2_RULE.endsWith('An OVERRIDE whose ground is not shown is sent back once. Your vote stays your own.'));
  assert.equal(
    OVERRIDE_V2_REPLY_FORM_FIELDS,
    '"fact":"<copied exactly>","ground":"ROW|ROWS|LINE","shown":[{"row":"Book Ch:V or the round tag of the entered line","words":"<words quoted>","link":"<how these words lead to the fact>"}]',
  );

  // Exact Section 4 send-back strings: ROW/ROWS vs LINE and judge vs enforcer/oversight
  const sbJudgeRows = formatOverrideGroundNotShownSendBackLine({
    linkId: 'CK',
    ground: 'ROWS',
    fact: W3_ENTRY_FACT,
    needs: 'that Christ had no human father',
    part: 'of the house of David',
    role: 'judge',
  });
  assert.equal(
    sbJudgeRows,
    'LINK CK: your OVERRIDE gives the ground ROWS for the fact "that Mary is of the house of David". The words quoted do not show it. What the rows need beyond their own words: that Christ had no human father. The part no row leads to: of the house of David. Give your answer again, AGREE or OVERRIDE, by the same rule. Your vote stays your own. If your answer to this message is an OVERRIDE whose ground is still not shown, it does not undo the concede on your sheet.',
  );

  const sbEnfLine = formatOverrideGroundNotShownSendBackLine({
    linkId: 'CK',
    ground: 'LINE',
    fact: W3_ENTRY_FACT,
    l4: 'The entered line explicitly grants Acts 2:30 as written',
    role: 'central_enforcer',
  });
  assert.equal(
    sbEnfLine,
    'LINK CK: your OVERRIDE gives the ground LINE for the fact "that Mary is of the house of David". The words quoted do not show that the line does not affirm the row. The finding: The entered line explicitly grants Acts 2:30 as written. Give your answer again, AGREE or OVERRIDE, by the same rule. If your answer to this message is an OVERRIDE whose ground is still not shown, it is not entered, and the concede stands.',
  );

  // Switch OFF -> 0-byte invariance (legacy sentence kept, zero Draft 2 strings/fields)
  withEnv(
    {
      OVERRIDE_KEYSTONE_FACT_ENABLED: 'false',
      JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED: 'false',
      JUDGES_LAYERS_RULE_ENABLED: 'true',
      READERS_ENFORCERS_LAYERS_RULE_ENABLED: 'false',
    },
    () => {
      assert.equal(overrideKeystoneFactEnabled(), false);
      for (const role of ['judge', 'central_enforcer', 'final_oversight'] as const) {
        const b3 = buildPhase2B3RuleText(role);
        assert.ok(b3.includes(PHASE2_B3_LEGACY_KEYSTONE_OVERRIDE_SENTENCE));
        assert.equal(b3.includes(OVERRIDE_V2_DRAFT2_RULE), false);
      }
      const jCall2 = buildPhase2JudgeCall2UserPrompt([], {
        concedeByCountEnabled: true,
        acknowledgmentEnabled: true,
        judgesLayersRuleEnabled: true,
      });
      assert.equal(jCall2.includes('"ground":"ROW|ROWS|LINE"'), false);
    },
  );

  // Switch ON -> missing concede answer goes back once with Section 1 (s2) AND live Readers/Enforcers layers rule reorders Draft 2 concede_answers cleanly
  withEnv(
    {
      OVERRIDE_KEYSTONE_FACT_ENABLED: 'true',
      JUDGES_LAYERS_RULE_ENABLED: 'true',
      READERS_ENFORCERS_LAYERS_RULE_ENABLED: 'true',
    },
    () => {
      const missingLine = formatPhase2ConcedeDefectLine(
        { link_id: 'CK', code: 'MISSING_CONCEDE_ANSWER', reason: 'missing' },
        'judge',
      );
      assert.ok(missingLine.includes(OVERRIDE_V2_DRAFT2_RULE));

      const ceWarnings: string[] = [];
      const ceMsgs = buildCentralEnforcerMessages(
        { CR1: 'test', DR1: 'test' },
        makeChecklist(),
        null,
        { concedeByCountEnabled: true, noticeEnabled: false },
        ceWarnings,
      );
      assert.equal(ceWarnings.length, 0, `Central Enforcer layers rule warnings: ${ceWarnings.join('; ')}`);
      const ceSys = ceMsgs[0].content;
      assert.ok(ceSys.includes(OVERRIDE_V2_REPLY_FORM_FIELDS), 'Central Enforcer keeps Draft 2 fields with READERS_ENFORCERS_LAYERS_RULE_ENABLED=true');
      const lyWithLinks = '"layers":{"l1":"...","l2":"...","l3":"...","links":{"l1":"...","l2":"...","l3":"..."},"l4":"..."}';
      assert.ok(
        ceSys.includes(`{"id":"D2",${lyWithLinks},"answer":"AGREE|OVERRIDE",${OVERRIDE_V2_REPLY_FORM_FIELDS},"lines":["[CR2] ..."]}`),
        'Central Enforcer places layers before answer on Draft 2 concede_answers',
      );

      const foWarnings: string[] = [];
      const foMsgs = buildFinalOversightMessages(
        { CR1: 'test', DR1: 'test' },
        [],
        [],
        null,
        { concedeByCountEnabled: true, noticeEnabled: false, acknowledgmentEnabled: true },
        foWarnings,
      );
      assert.equal(foWarnings.length, 0, `Final Oversight layers rule warnings: ${foWarnings.join('; ')}`);
      const foSys = foMsgs[0].content;
      assert.ok(foSys.includes(OVERRIDE_V2_REPLY_FORM_FIELDS), 'Final Oversight keeps Draft 2 fields with READERS_ENFORCERS_LAYERS_RULE_ENABLED=true');
      assert.ok(
        foSys.includes(`"concede_answers":[{"id":"D2",${lyWithLinks},"answer":"AGREE|OVERRIDE",${OVERRIDE_V2_REPLY_FORM_FIELDS},"lines":["[CR2] ..."]}]`),
        'Final Oversight places layers before answer on Draft 2 concede_answers',
      );
    },
  );
});

test('P136-2: ALL 16 W3 d6505ee11 form fixtures (FA01..FA16) match exact expectations (12 MUST GO BACK, 4 PASSES THE FORM)', () => {
  const kjvMap: Record<string, string> = {
    'Acts 2:30': W3_ACTS_2_30,
    'Matthew 1:18': W3_MATT_1_18,
    'Isaiah 11:1': W3_ISA_11_1,
  };
  const rounds: Record<string, string> = {
    CR1:
      'DECLARED CHAIN:\nD1: Joseph is the named biological father.\n' +
      `[L1] Matthew 1:18 "${W3_MATT_1_18}"\n` +
      `[L3] Acts 2:30 "${W3_ACTS_2_30}"`,
    DR1: W3_ENTRY_ENTERED_LINE,
  };

  let goBackCount = 0;
  let passCount = 0;
  for (const fx of W3_FORM_FIXTURES) {
    const res = validateKeystoneOverrideFormV2({
      fact: fx.fact,
      ground: fx.ground,
      shown: fx.shown,
      expectedFacts: [W3_ENTRY_FACT],
      enteredLines: [W3_ENTRY_ENTERED_LINE],
      rounds,
      kjvTextByRef: kjvMap,
    });
    const got = res.valid ? 'PASSES THE FORM' : 'MUST GO BACK';
    assert.equal(got, fx.expect, `${fx.id}: expected ${fx.expect}, got ${got} (defects=${JSON.stringify(res.defects)})`);
    if (got === 'MUST GO BACK') goBackCount++;
    else passCount++;
  }
  assert.equal(goBackCount, 12);
  assert.equal(passCount, 4);

  // parseConcedeAnswersArray parses ground + shown cleanly
  const parsed = parseConcedeAnswersArray([
    {
      id: 'CK',
      answer: 'OVERRIDE',
      fact: W3_ENTRY_FACT,
      ground: 'row',
      shown: [{ row: 'Acts 2:30', words: 'of his loins', link: 'Davidic line.' }],
      layers: VALID_LAYERS,
    },
  ]);
  assert.equal(parsed?.[0].ground, 'ROW');
  assert.equal(parsed?.[0].shown?.length, 1);
  assert.equal(parsed?.[0].shown?.[0].row, 'Acts 2:30');
});

test('P136-3: Section 3 fixed checking model order (never self) and morph word sheet via 0783a545f keeping ALL original_words rows', () => {
  assert.deepEqual(
    OVERRIDE_V2_CHECKING_MODEL_ORDER.map(x => x.seat),
    ['terra61', 'sol62', 'sol61'],
  );
  // Terra 6.1 answering -> Sol 6.2, then Sol 6.1
  assert.deepEqual(
    selectCheckingModelsForSeat('terra61', 'gpt-6.1-terra').map(x => x.seat),
    ['sol62', 'sol61'],
  );
  // Sol 6.2 answering -> Terra 6.1, then Sol 6.1
  assert.deepEqual(
    selectCheckingModelsForSeat('enforcer', 'openai/gpt-6.2-sol').map(x => x.seat),
    ['terra61', 'sol61'],
  );
  // Sol 6.1 answering -> Terra 6.1, then Sol 6.2
  assert.deepEqual(
    selectCheckingModelsForSeat('sol', 'gpt-6.1-sol').map(x => x.seat),
    ['terra61', 'sol62'],
  );
  // Non-checker seat (Spark / Ember) -> Terra 6.1, then Sol 6.2
  assert.deepEqual(
    selectCheckingModelsForSeat('spark', 'meta/muse-spark-1.3').map(x => x.seat),
    ['terra61', 'sol62'],
  );

  // Word sheet keeps ALL original_words rows (incl. prepositions/pronouns) + decoded morph + deduplicated verbatim gloss
  const origRows = [
    { book: 'Acts', chapter: 2, verse: 30, word_position: 1, language: 'Greek', transliteration: 'ek', strongs_number: 'G1537', morph: 'PREP' },
    { book: 'Acts', chapter: 2, verse: 30, word_position: 2, language: 'Greek', transliteration: 'osphuos', strongs_number: 'G3751', morph: 'N-GSF' },
    { book: 'Acts', chapter: 2, verse: 30, word_position: 3, language: 'Greek', transliteration: 'autou', strongs_number: 'G846', morph: 'P-GSM' },
    { book: 'Acts', chapter: 2, verse: 30, word_position: 4, language: 'Greek', transliteration: 'ek', strongs_number: 'G1537', morph: 'PREP' },
  ];
  const lexRows = [
    { strongs_number: 'G1537', anchor_gloss: 'out of, from' },
    { strongs_number: 'G3751', anchor_gloss: 'the loin (procreative power)' },
    { strongs_number: 'G846', anchor_gloss: 'he, she, it, self' },
  ];
  const lines = buildOverrideWordSheetLines(['Acts 2:30'], origRows, lexRows);
  assert.equal(lines.length, 4, 'Must keep ALL 4 original_words rows including prepositions and pronouns');
  assert.ok(lines[0].includes('G1537') && lines[0].includes('preposition (PREP)') && lines[0].includes('gloss: out of, from'));
  assert.ok(lines[1].includes('G3751') && lines[1].includes('noun, genitive, singular, feminine (N-GSF)'));
  assert.ok(lines[2].includes('G846') && lines[2].includes('personal pronoun, genitive, singular, masculine (P-GSM)'));
  assert.equal(lines[3].includes('gloss:'), false, 'Duplicate Strong gloss is deduplicated after first print');
});

test('P136-4: Section 3 checker parser, retry on <2 lower layers, Checker 2 fallback, GROUND NOT CHECKED, and zero 04.0 reasoning keys', async () => {
  // Parser rejects <2 substantive lower layers (NOT LAID / NONE sentinels do not count)
  const bad1 = parseAndValidateOverrideGroundCheckReply(
    JSON.stringify({
      answer: 'SHOWN',
      needs: 'NOTHING',
      part: 'NONE',
      layers: { l1: 'Acts 2:30 "of his loins"', l2: 'NOT LAID', l3: 'NONE', l4: 'Only 1 real lower layer.' },
    }),
  );
  assert.equal(bad1.valid, false);

  const good1 = parseAndValidateOverrideGroundCheckReply(
    JSON.stringify({
      answer: 'NOT SHOWN',
      needs: 'that Christ had no human father',
      part: 'that Mary is of the house of David',
      layers: {
        l1: 'Acts 2:30 "of the fruit of his loins, according to the flesh"',
        l2: 'NOT LAID',
        l3: 'Matthew 1:18 "she was found with child of the Holy Ghost."',
        l4: 'Neither row states Mary is of David.',
      },
    }),
  );
  assert.equal(good1.valid, true);
  assert.equal(good1.answer, 'NOT SHOWN');

  const promptInput = {
    topic: 'Did Christ have a biological father?',
    side: 'CHALLENGER' as const,
    sideAnswerToTopic: 'Christ had no human biological father.',
    enteredLine: W3_ENTRY_ENTERED_LINE,
    verseAffirmedRef: 'Acts 2:30',
    verseAffirmedText: W3_ACTS_2_30,
    fact: W3_ENTRY_FACT,
    ground: 'ROW' as const,
    shown: [{ row: 'Matthew 1:18', words: 'before they came together', link: 'Virgin conception.' }],
    shownVersesWhole: [{ ref: 'Matthew 1:18', text: W3_MATT_1_18 }],
    wordSheetLines: ['Acts 2:30: G3751 noun, genitive singular feminine (N-GSF) | word: osphuos | gloss: the loin'],
  };
  const uPrompt = buildOverrideGroundCheckUserPrompt(promptInput);
  assert.ok(uPrompt.includes('TOPIC: Did Christ have a biological father?'));
  assert.ok(uPrompt.includes('WORD SHEET'));

  // Case A: Checker 1 (terra61) returns bad JSON on try 1 -> retries once -> valid NOT SHOWN on try 2 (zero reasoning fields!)
  const seenReqsA: LlmCallRequest[] = [];
  let checkerTriesA = 0;
  const resA = await runOverrideGroundCheck({
    runToken: 'run-p136-a',
    answeringSeat: 'spark',
    answeringApiModel: 'meta/muse-spark-1.3',
    promptInput,
    posturePrompt: getEffectiveReaderPosturePrompt(true, []),
    isPostureAccepted: raw => checkReaderPostureReply(raw).placed === true,
    llm: {
      call: async req => {
        seenReqsA.push(req);
        assert.equal((req.extra_body as Record<string, unknown> | undefined)?.reasoning, undefined);
        if (req.stage.includes('POSTURE')) {
          return { text: 'I ACCEPT THIS READER POSTURE' };
        }
        checkerTriesA++;
        if (checkerTriesA === 1) return { text: 'not json' };
        return {
          text: JSON.stringify({
            answer: 'NOT SHOWN',
            needs: 'that Christ had no human biological father',
            part: 'that Mary is of the house of David',
            layers: {
              l1: 'Acts 2:30 "of the fruit of his loins, according to the flesh"',
              l2: 'NOT LAID',
              l3: 'Matthew 1:18 "she was found with child of the Holy Ghost."',
              l4: 'Matthew 1:18 does not state Mary is of David.',
            },
          }),
        };
      },
    },
  });
  assert.equal(resA.status, OVERRIDE_GROUND_NOT_SHOWN_LABEL);
  assert.equal(resA.checker_seat, 'terra61');
  assert.equal(resA.attempts, 2);

  // Case B: Checker 1 (terra61) fails both tries -> Checker 2 (sol62) succeeds on try 1
  const seatsCalledB: string[] = [];
  const resB = await runOverrideGroundCheck({
    runToken: 'run-p136-b',
    answeringSeat: 'spark',
    answeringApiModel: 'meta/muse-spark-1.3',
    promptInput,
    posturePrompt: getEffectiveReaderPosturePrompt(true, []),
    isPostureAccepted: raw => checkReaderPostureReply(raw).placed === true,
    llm: {
      call: async req => {
        if (req.stage.includes('POSTURE')) return { text: 'I ACCEPT THIS READER POSTURE' };
        seatsCalledB.push(req.seat);
        if (req.seat === 'terra61') return { text: '{"answer":"MAYBE"}' };
        return {
          text: JSON.stringify({
            answer: 'SHOWN',
            needs: 'NOTHING',
            part: 'NONE',
            layers: {
              l1: 'Acts 2:30 "of the fruit of his loins"',
              l2: 'NOT LAID',
              l3: 'Matthew 1:18 "she was found with child"',
              l4: 'Ground shown.',
            },
          }),
        };
      },
    },
  });
  assert.deepEqual(seatsCalledB, ['terra61', 'terra61', 'sol62']);
  assert.equal(resB.status, OVERRIDE_GROUND_SHOWN_LABEL);
  assert.equal(resB.checker_seat, 'sol62');
  assert.equal(resB.attempts, 3);

  // Case C: Both Checker 1 and Checker 2 fail -> GROUND NOT CHECKED -> OVERRIDE stands per s3 & s5
  const resC = await runOverrideGroundCheck({
    runToken: 'run-p136-c',
    answeringSeat: 'terra61',
    answeringApiModel: 'gpt-6.1-terra',
    promptInput,
    posturePrompt: getEffectiveReaderPosturePrompt(true, []),
    isPostureAccepted: raw => checkReaderPostureReply(raw).placed === true,
    llm: {
      call: async req => {
        if (req.stage.includes('POSTURE')) return { text: 'I ACCEPT THIS READER POSTURE' };
        assert.notEqual(req.seat, 'terra61', 'Checking model must NEVER be the answering seat');
        return { text: '' };
      },
    },
  });
  assert.equal(resC.status, OVERRIDE_GROUND_NOT_CHECKED_LABEL);
  assert.equal(resC.attempts, 3);
  const notCheckedLedger = makeCleanLedger([
    {
      id: 'CK',
      answer: 'OVERRIDE',
      fact: W3_ENTRY_FACT,
      ground: 'ROW',
      shown: [{ row: 'Matthew 1:18', words: 'before they came together', link: 'Link.' }],
      override_ground_status: OVERRIDE_GROUND_NOT_CHECKED_LABEL,
      layers: VALID_LAYERS,
    },
  ]);
  const derivedNC = deriveSeatOutcome(notCheckedLedger, {
    entered_conceded_links: makeOrder7State([W3_ENTRY_FACT]).phase2_entered_conceded,
    concede_answers: notCheckedLedger.concede_answers,
  });
  assert.equal(derivedNC.challenge_standing, 'SELF-SUPPORTED', 'GROUND NOT CHECKED must let OVERRIDE stand (s3 & s5)');
  assert.equal(derivedNC.challenger_conceded_links, 0);
  assert.ok(formatOverrideGroundPrintSuffix('terra61', notCheckedLedger.concede_answers![0]).includes(OVERRIDE_GROUND_NOT_CHECKED_LABEL));
});

test('P136-5: End-to-end Section 4 & Section 5 across Judge, Central Enforcer, and Final Oversight (max 1 send-back, concede stands on NOT SHOWN, vote unchanged)', async () => {
  await withEnv(
    {
      OVERRIDE_KEYSTONE_FACT_ENABLED: 'true',
      JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED: 'false',
      JUDGES_LAYERS_RULE_ENABLED: 'true',
      READERS_ENFORCERS_LAYERS_RULE_ENABLED: 'false',
      LEFT_OUT_LAYERS_CONSEQUENCE_ENABLED: 'false',
      JUDGES_LEFT_OUT_LAYERS_CONSEQUENCE_ENABLED: 'false',
    },
    async () => {
      const state = makeOrder7State([W3_ENTRY_FACT]);
      const checklist = makeChecklist();
      const formValidOverride: JudgeConcedeAnswer = {
        id: 'CK',
        answer: 'OVERRIDE',
        fact: W3_ENTRY_FACT,
        ground: 'ROW',
        shown: [
          {
            row: 'Matthew 1:18',
            words: 'before they came together, she was found with child of the Holy Ghost.',
            link: 'Shows virgin conception.',
          },
        ],
        lines: [W3_ENTRY_ENTERED_LINE],
        layers: VALID_LAYERS,
      };

      const makeTransports = (handler: (req: LlmCallRequest) => string): OrchestratorTransports =>
        ({
          llm: {
            call: async (req: LlmCallRequest): Promise<LlmCallResponse> => ({
              text: handler(req),
              prompt_tokens: 100,
              completion_tokens: 50,
              finish_reason: 'stop',
            }),
          },
          db: {
            readVersesByRefs: async () => [
              { book: 'Acts', chapter: 2, verse: 30, text: W3_ACTS_2_30 },
              { book: 'Matthew', chapter: 1, verse: 18, text: W3_MATT_1_18 },
              {
                book: 'Romans',
                chapter: 1,
                verse: 3,
                text: 'Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;',
              },
            ],
            readOriginalWords: async () => [
              { book: 'Acts', chapter: 2, verse: 30, word_position: 1, language: 'Greek', transliteration: 'osphuos', strongs_number: 'G3751', morph: 'N-GSF' },
            ],
            readLexiconWords: async () => [{ strongs_number: 'G3751', anchor_gloss: 'the loin' }],
          } as unknown as OrchestratorTransports['db'],
        }) as unknown as OrchestratorTransports;

      // 1. Judge Step 2 retry: second reply still ruled NOT SHOWN by checker -> NO 2nd send-back, vote stays as given, concede stands, page prints GROUND NOT SHOWN + seat + finding
      const sbLine = formatOverrideGroundNotShownSendBackLine({
        linkId: 'CK',
        ground: 'ROW',
        fact: W3_ENTRY_FACT,
        needs: 'that Christ had no human father',
        part: W3_ENTRY_FACT,
        role: 'judge',
      });
      const judgeCp = {
        run_token: 'p136-judge',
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
        },
        rounds: {
          CR1: `DECLARED CHAIN:\nD1: Seed.\nD2: Joseph is father.\n[L1] Matthew 1:18 "${W3_MATT_1_18}"\n[L3] Acts 2:30 "${W3_ACTS_2_30}"`,
          DR1: `DECLARED CHAIN:\nC1: Holy Ghost.\nCK: No human father.\n${W3_ENTRY_ENTERED_LINE}`,
        },
        canonical_checklist: checklist,
        bad_testimony_dashboard: JSON.parse(JSON.stringify(state)),
        panel_judgments: [
          {
            seat: 'spark',
            fam: 'meta',
            api_model: 'meta/muse-spark-1.3',
            role: 'panel',
            raw_text: '',
            verdict_tag: 'HELD',
            framework_verdict: 'HELD',
            defense_standing: 'SELF-SUPPORTED',
            challenge_standing: 'SELF-SUPPORTED',
            conceded_links: 0,
            challenger_conceded_links: 0,
            verdict_ledger: makeCleanLedger([formValidOverride]),
            step2_pending_defects: [
              {
                item_id: 'CK',
                code: 'OVERRIDE_GROUND_NOT_SHOWN',
                phase2_part: 'B3',
                reason: 'Not shown',
                send_line: sbLine,
              },
            ],
            conversation_messages: [{ role: 'user', content: 'judge call 2' }],
            removed: false,
            drv_items: [],
            drv_uncured: 0,
            cure_skipped_trial_only: true,
            cure_llm_called: false,
            fum_called: false,
          },
        ],
        enforcer_log: [],
        call_costs: [],
        stage_cursor: 'PANEL_STEP2_RETRY',
      } as unknown as DebateCheckpoint;

      const judgeReqs: LlmCallRequest[] = [];
      const jRes = await runWaveBjStep2RetryInFreshStep(
        judgeCp,
        judgeCp.panel_judgments,
        makeTransports(req => {
          judgeReqs.push(req);
          if (req.stage.includes('OVERRIDE_CHECK') && req.stage.includes('POSTURE')) {
            return 'I ACCEPT THIS READER POSTURE';
          }
          if (req.stage.includes('OVERRIDE_CHECK')) {
            return JSON.stringify({
              answer: 'NOT SHOWN',
              needs: 'that Christ had no human father',
              part: W3_ENTRY_FACT,
              layers: {
                l1: `Acts 2:30 "${W3_ACTS_2_30}"`,
                l2: 'NOT LAID',
                l3: `Matthew 1:18 "${W3_MATT_1_18}"`,
                l4: 'Matthew 1:18 does not state Mary is of David.',
              },
            });
          }
          return JSON.stringify(makeCleanLedger([formValidOverride]));
        }),
        'PANEL_JUDGING',
      );
      const judgeRetryCalls = judgeReqs.filter(r => !r.stage.includes('OVERRIDE_CHECK'));
      assert.equal(judgeRetryCalls.length, 1, 'Judge receives strictly 1 send-back (never sent back twice)');
      const outSeat = jRes.updatedOutcomes[0];
      assert.equal(outSeat.removed, false, 'Judge vote stays as given (never disqualified)');
      assert.equal(outSeat.verdict_ledger?.concede_answers?.[0].override_ground_status, OVERRIDE_GROUND_NOT_SHOWN_LABEL);
      assert.equal(outSeat.challenger_conceded_links, 1, 'Section 5: concede stands on judge sheet');
      assert.equal(outSeat.challenge_standing, 'COLLAPSED');
      assert.equal(outSeat.derived_outcome?.chal_keystone, 'BROKEN');
      const md = renderLedgerMarkdown('spark', outSeat.verdict_ledger!, outSeat.derived_outcome!);
      assert.ok(md.includes(OVERRIDE_GROUND_NOT_SHOWN_LABEL));
      assert.ok(md.includes('spark'));
      assert.ok(md.includes('Matthew 1:18 does not state Mary is of David.'));

      // 2. Central Enforcer: Pass 1 OVERRIDE -> checker rules NOT SHOWN -> 1 send-back with verbatim Enforcer s4 tail -> still NOT SHOWN -> NOT ENTERED
      const ceCp = createInitialCheckpoint(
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
        'p136-ce',
      );
      ceCp.rounds = judgeCp.rounds;
      ceCp.canonical_checklist = checklist;
      ceCp.bad_testimony_dashboard = JSON.parse(JSON.stringify(state));
      ceCp.seats = {
        defender: { seat: 'defender', api_model: 'anthropic/claude-sonnet-5.6', fam: 'anthropic', max_tokens: 16384 },
        challenger: { seat: 'challenger', api_model: 'anthropic/claude-opus-5.6', fam: 'anthropic', max_tokens: 16384 },
        synthesis: { seat: 'synthesis', api_model: 'anthropic/claude-sonnet-5.6', fam: 'anthropic', max_tokens: 16384 },
        enforcer: { seat: 'enforcer', api_model: 'openai/gpt-6.2-sol', fam: 'openai', max_tokens: 32768 },
        enforcer2: { seat: 'enforcer2', api_model: 'meta/muse-ember-1.1', fam: 'meta', max_tokens: 32768 },
        panel: [],
        alternates: [],
      } as DebateCheckpoint['seats'];
      ceCp.panel_judgments = [outSeat];

      const ceReqs: LlmCallRequest[] = [];
      const ceAfter = await stageEnforcers(
        ceCp,
        makeTransports(req => {
          ceReqs.push(req);
          if (req.stage.includes('OVERRIDE_CHECK') && req.stage.includes('POSTURE')) {
            return 'I ACCEPT THIS READER POSTURE';
          }
          if (req.stage.includes('OVERRIDE_CHECK')) {
            assert.notEqual(req.seat, 'sol62', 'Checker for Central Enforcer (gpt-6.2-sol) must NEVER be sol62');
            return JSON.stringify({
              answer: 'NOT SHOWN',
              needs: 'that Christ had no human father',
              part: W3_ENTRY_FACT,
              layers: {
                l1: `Acts 2:30 "${W3_ACTS_2_30}"`,
                l2: 'NOT LAID',
                l3: `Matthew 1:18 "${W3_MATT_1_18}"`,
                l4: 'Row does not state Mary is of David.',
              },
            });
          }
          return JSON.stringify({ concede_answers: [formValidOverride], items: [] });
        }),
      );
      const ceSb = ceReqs.filter(r => r.stage === 'WAVE_BJ_CENTRAL_ENFORCER_CONCEDE_SENDBACK');
      assert.equal(ceSb.length, 1);
      assert.ok(
        ceSb[0].messages[ceSb[0].messages.length - 1].content.includes(
          'If your answer to this message is an OVERRIDE whose ground is still not shown, it is not entered, and the concede stands.',
        ),
      );
      assert.equal(ceAfter.bad_testimony_dashboard?.phase2_central_concede_answers?.length ?? 0, 0);
      assert.equal(ceAfter.bad_testimony_dashboard?.phase2_central_concede_not_entered?.length, 1);
      assert.equal(
        ceAfter.bad_testimony_dashboard?.phase2_central_concede_not_entered?.[0].ground_status,
        OVERRIDE_GROUND_NOT_SHOWN_LABEL,
      );

      // 3. Final Oversight: Pass 1 OVERRIDE -> checker rules NOT SHOWN -> 1 send-back -> still NOT SHOWN -> NOT ENTERED
      const ovCp = JSON.parse(JSON.stringify(ceCp)) as DebateCheckpoint;
      ovCp.stage_cursor = 'SENDBACK_REREAD_GATE';
      ovCp.central_enforcer_ref = {
        items: [],
        model: 'gpt-6.2-sol',
        at: '2026-12-24T00:00:00.000Z',
      } as DebateCheckpoint['central_enforcer_ref'];
      const ovReqs: LlmCallRequest[] = [];
      const ovAfter = await stageSendbackRereadGate(
        ovCp,
        makeTransports(req => {
          ovReqs.push(req);
          if (req.stage.includes('POSTURE')) return 'I ACCEPT THIS READER POSTURE';
          if (req.stage.includes('OVERRIDE_CHECK')) {
            return JSON.stringify({
              answer: 'NOT SHOWN',
              needs: 'that Christ had no human father',
              part: W3_ENTRY_FACT,
              layers: {
                l1: `Acts 2:30 "${W3_ACTS_2_30}"`,
                l2: 'NOT LAID',
                l3: `Matthew 1:18 "${W3_MATT_1_18}"`,
                l4: 'Row does not state Mary is of David.',
              },
            });
          }
          return JSON.stringify({ concede_answers: [formValidOverride], decisions: [] });
        }),
      );
      const ovSb = ovReqs.filter(r => r.stage === 'WAVE_BJ_OVERSIGHT_FINAL_PHASE2_SENDBACK');
      assert.equal(ovSb.length, 1);
      assert.equal(ovAfter.bad_testimony_dashboard?.phase2_oversight_concede_answers?.length ?? 0, 0);
      assert.equal(ovAfter.bad_testimony_dashboard?.phase2_oversight_concede_not_entered?.length, 1);
      assert.equal(
        ovAfter.bad_testimony_dashboard?.phase2_oversight_concede_not_entered?.[0].ground_status,
        OVERRIDE_GROUND_NOT_SHOWN_LABEL,
      );
    },
  );
});

test('P136-6 (#6318 regressions): FA08 fails without kjvTextByRef (rounds fallback) and on CE/Oversight; failed judge send-back on GROUND NOT SHOWN stamps HELD without dropping override; plain-English V3 labels', async () => {
  await withEnv(
    {
      OVERRIDE_KEYSTONE_FACT_ENABLED: 'true',
      JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED: 'false',
      JUDGES_LAYERS_RULE_ENABLED: 'true',
      READERS_ENFORCERS_LAYERS_RULE_ENABLED: 'false',
      LEFT_OUT_LAYERS_CONSEQUENCE_ENABLED: 'false',
      JUDGES_LEFT_OUT_LAYERS_CONSEQUENCE_ENABLED: 'false',
    },
    async () => {
      // 1. FA08 (Luke 1:32 words quoted under Acts 2:30) fails Section 2 even when kjvTextByRef is omitted (rounds fallback)
      const fa08 = W3_FORM_FIXTURES.find(f => f.id === 'FA08')!;
      const roundsOnly = {
        CR1: `DECLARED CHAIN:\nD1: Seed.\nD2: Joseph is father.\n[L1] Matthew 1:18 "${W3_MATT_1_18}"\n[L3] Acts 2:30 "${W3_ACTS_2_30}"`,
        DR1: `DECLARED CHAIN:\nC1: Holy Ghost.\nCK: No human father.\n${W3_ENTRY_ENTERED_LINE}`,
      };
      const offlineFa08 = validateKeystoneOverrideFormV2({
        fact: fa08.fact,
        ground: fa08.ground,
        shown: fa08.shown,
        expectedFacts: [W3_ENTRY_FACT],
        enteredLines: [W3_ENTRY_ENTERED_LINE],
        rounds: roundsOnly,
      });
      assert.equal(offlineFa08.valid, false, 'FA08 must fail Section 2 via rounds fallback when kjvTextByRef is omitted');
      assert.ok(offlineFa08.defects.some(d => d.code === 'OVERRIDE_WORDS_NOT_IN_VERSE'));

      // 2. FA08 fails Section 2 end-to-end on Central Enforcer & Final Oversight (sends back once, 0 Section 3 calls)
      const state = makeOrder7State([W3_ENTRY_FACT]);
      const checklist = makeChecklist();
      const fa08Override: JudgeConcedeAnswer = {
        id: 'CK',
        answer: 'OVERRIDE',
        fact: fa08.fact,
        ground: 'ROW',
        shown: fa08.shown,
        lines: [W3_ENTRY_ENTERED_LINE],
        layers: VALID_LAYERS,
      };
      const makeDbTransports = (handler: (req: LlmCallRequest) => string): OrchestratorTransports =>
        ({
          llm: {
            call: async (req: LlmCallRequest): Promise<LlmCallResponse> => ({
              text: handler(req),
              prompt_tokens: 100,
              completion_tokens: 50,
              finish_reason: 'stop',
            }),
          },
          db: {
            readVersesByRefs: async () => [
              { book: 'Acts', chapter: 2, verse: 30, text: W3_ACTS_2_30 },
              { book: 'Matthew', chapter: 1, verse: 18, text: W3_MATT_1_18 },
            ],
            readOriginalWords: async () => [],
            readLexiconWords: async () => [],
          } as unknown as OrchestratorTransports['db'],
        }) as unknown as OrchestratorTransports;

      const ceCp = createInitialCheckpoint(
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
        'p136-fa08-ce',
      );
      ceCp.rounds = roundsOnly;
      ceCp.canonical_checklist = checklist;
      ceCp.bad_testimony_dashboard = JSON.parse(JSON.stringify(state));
      ceCp.seats = {
        defender: { seat: 'defender', api_model: 'anthropic/claude-sonnet-5.6', fam: 'anthropic', max_tokens: 16384 },
        challenger: { seat: 'challenger', api_model: 'anthropic/claude-opus-5.6', fam: 'anthropic', max_tokens: 16384 },
        synthesis: { seat: 'synthesis', api_model: 'anthropic/claude-sonnet-5.6', fam: 'anthropic', max_tokens: 16384 },
        enforcer: { seat: 'enforcer', api_model: 'openai/gpt-6.2-sol', fam: 'openai', max_tokens: 32768 },
        enforcer2: { seat: 'enforcer2', api_model: 'meta/muse-ember-1.1', fam: 'meta', max_tokens: 32768 },
        panel: [],
        alternates: [],
      } as DebateCheckpoint['seats'];
      ceCp.panel_judgments = [
        {
          seat: 'spark',
          fam: 'meta',
          api_model: 'meta/muse-spark-1.3',
          role: 'panel',
          raw_text: '',
          verdict_tag: 'HELD',
          framework_verdict: 'HELD',
          defense_standing: 'SELF-SUPPORTED',
          challenge_standing: 'SELF-SUPPORTED',
          conceded_links: 0,
          challenger_conceded_links: 0,
          verdict_ledger: makeCleanLedger([]),
          removed: false,
          drv_items: [],
          drv_uncured: 0,
          cure_skipped_trial_only: true,
          cure_llm_called: false,
          fum_called: false,
        },
      ] as unknown as DebateCheckpoint['panel_judgments'];

      const ceReqs: LlmCallRequest[] = [];
      const ceAfter = await stageEnforcers(
        ceCp,
        makeDbTransports(req => {
          ceReqs.push(req);
          return JSON.stringify({ concede_answers: [fa08Override], items: [] });
        }),
      );
      assert.equal(ceReqs.filter(r => r.stage.includes('OVERRIDE_CHECK')).length, 0, 'FA08 must fail Section 2 before Section 3 on CE');
      assert.equal(ceReqs.filter(r => r.stage === 'WAVE_BJ_CENTRAL_ENFORCER_CONCEDE_SENDBACK').length, 1);
      assert.equal(ceAfter.bad_testimony_dashboard?.phase2_central_concede_answers?.length ?? 0, 0);
      assert.equal(ceAfter.bad_testimony_dashboard?.phase2_central_concede_not_entered?.length, 1);

      const ovCp = JSON.parse(JSON.stringify(ceCp)) as DebateCheckpoint;
      ovCp.stage_cursor = 'SENDBACK_REREAD_GATE';
      ovCp.central_enforcer_ref = {
        items: [],
        model: 'gpt-6.2-sol',
        at: '2026-12-24T00:00:00.000Z',
      } as DebateCheckpoint['central_enforcer_ref'];
      const ovReqs: LlmCallRequest[] = [];
      const ovAfter = await stageSendbackRereadGate(
        ovCp,
        makeDbTransports(req => {
          ovReqs.push(req);
          return JSON.stringify({ concede_answers: [fa08Override], decisions: [] });
        }),
      );
      assert.equal(ovReqs.filter(r => r.stage.includes('OVERRIDE_CHECK')).length, 0, 'FA08 must fail Section 2 before Section 3 on Oversight');
      assert.equal(ovReqs.filter(r => r.stage === 'WAVE_BJ_OVERSIGHT_FINAL_PHASE2_SENDBACK').length, 1);
      assert.equal(ovAfter.bad_testimony_dashboard?.phase2_oversight_concede_answers?.length ?? 0, 0);
      assert.equal(ovAfter.bad_testimony_dashboard?.phase2_oversight_concede_not_entered?.length, 1);

      // 3. Failed Judge Step 2 send-back on Pass 1 GROUND NOT SHOWN -> clears override_ground_status, stamps HELD: SEND-BACK CALL FAILED, does NOT drop override (both violationStatementsEnabled=false and true)
      for (const violEnabled of [false, true]) {
        const groundNotShownOverride: JudgeConcedeAnswer = {
          id: 'CK',
          answer: 'OVERRIDE',
          fact: W3_ENTRY_FACT,
          ground: 'ROW',
          shown: [
            {
              row: 'Matthew 1:18',
              words: 'before they came together, she was found with child of the Holy Ghost.',
              link: 'Shows virgin conception.',
            },
          ],
          lines: [W3_ENTRY_ENTERED_LINE],
          layers: VALID_LAYERS,
          override_ground_status: OVERRIDE_GROUND_NOT_SHOWN_LABEL,
          override_ground_check: {
            answer: 'NOT SHOWN',
            needs: 'that Christ had no human father',
            part: W3_ENTRY_FACT,
            layers: {
              l1: `Acts 2:30 "${W3_ACTS_2_30}"`,
              l2: 'NOT LAID',
              l3: `Matthew 1:18 "${W3_MATT_1_18}"`,
              l4: 'Matthew 1:18 does not state Mary is of David.',
            },
            checker_seat: 'terra61',
            checker_model: 'gpt-6.1-terra',
            attempts: 1,
          },
        };
        const failedSbCp = {
          run_token: `p136-fail-sb-${violEnabled ? 'v3' : 'wf'}`,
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
          },
          rounds: roundsOnly,
          canonical_checklist: checklist,
          bad_testimony_dashboard: JSON.parse(JSON.stringify(state)),
          panel_judgments: [
            {
              seat: 'spark',
              fam: 'meta',
              api_model: 'meta/muse-spark-1.3',
              role: 'panel',
              raw_text: '',
              verdict_tag: 'HELD',
              framework_verdict: 'HELD',
              defense_standing: 'SELF-SUPPORTED',
              challenge_standing: 'SELF-SUPPORTED',
              conceded_links: 0,
              challenger_conceded_links: 0,
              verdict_ledger: makeCleanLedger([groundNotShownOverride]),
              step2_pending_defects: [
                {
                  item_id: 'CK',
                  code: 'OVERRIDE_GROUND_NOT_SHOWN',
                  phase2_part: 'B3',
                  reason: 'Not shown',
                },
              ],
              conversation_messages: [{ role: 'user', content: 'judge call 2' }],
              removed: false,
              drv_items: [],
              drv_uncured: 0,
              cure_skipped_trial_only: true,
              cure_llm_called: false,
              fum_called: false,
            },
          ],
          enforcer_log: [],
          call_costs: [],
          stage_cursor: 'PANEL_STEP2_RETRY',
        } as unknown as DebateCheckpoint;

        const throwingTransports = {
          llm: {
            call: async (): Promise<LlmCallResponse> => {
              throw new Error('simulated transport timeout');
            },
          },
          db: {
            readVersesByRefs: async () => [
              { book: 'Acts', chapter: 2, verse: 30, text: W3_ACTS_2_30 },
              { book: 'Matthew', chapter: 1, verse: 18, text: W3_MATT_1_18 },
            ],
            readOriginalWords: async () => [],
            readLexiconWords: async () => [],
          } as unknown as OrchestratorTransports['db'],
        } as unknown as OrchestratorTransports;

        const res = await runWaveBjStep2RetryInFreshStep(
          failedSbCp,
          failedSbCp.panel_judgments,
          throwingTransports,
          'PANEL_JUDGING',
        );
        const outSeat = res.updatedOutcomes[0];
        const caOut = outSeat.verdict_ledger?.concede_answers?.[0];
        assert.equal(outSeat.removed, false, `viol=${violEnabled}: judge vote stays as cast`);
        assert.equal(caOut?.override_sendback_status, 'HELD_SENDBACK_FAILED', `viol=${violEnabled}: HELD_SENDBACK_FAILED stamped`);
        assert.equal(caOut?.override_ground_status, undefined, `viol=${violEnabled}: GROUND NOT SHOWN cleared when send-back failed`);
        assert.ok(caOut?.override_missing_fact_notice?.includes(OVERRIDE_SENDBACK_FAILED_LABEL));
        assert.equal(outSeat.challenger_conceded_links, 0, `viol=${violEnabled}: override NOT dropped on failed send-back`);
        assert.equal(outSeat.derived_outcome?.chal_keystone, 'STANDS', `viol=${violEnabled}: keystone stays STANDS`);
      }

      // 4. Plain-English V3 fault labels for OVERRIDE_FORM_V2_DEFECT & OVERRIDE_GROUND_NOT_SHOWN
      assert.ok(toPlainEnglishV3Fault('OVERRIDE_FORM_V2_DEFECT').includes('ground, fact, or quoted words'));
      assert.ok(toPlainEnglishV3Fault('OVERRIDE_GROUND_NOT_SHOWN').includes('do not show the named fact'));
    },
  );
});
