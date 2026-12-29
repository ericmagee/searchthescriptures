import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import vm from 'node:vm';

import {
  applyP5ResponseUpdates,
  buildCheckpointKjvAndLexiconMaps,
  buildKeystoneVsGrantsEntries,
  buildStudentBadTestimonyReportJson,
  collectPageNumberedItems,
  DEFAULT_BAD_TESTIMONY_DASHBOARD_CONFIG,
  formatDashboardPartABlock,
  formatEntryLayersFromCard,
  matchDualReaderEntries,
  PHASE2_A1_ACKNOWLEDGMENT_RULE,
  PHASE2_A2_QUESTION,
  PHASE2_A2_REASON_NEW,
  PHASE2_A3_COMPACTNESS_NEW,
  PHASE2_A4_SEND_BACK_TAIL,
  PHASE2_A5_RECORD_NOTE,
  PHASE2_B1_BAD_TESTIMONY_RULE,
  PHASE2_B2_KEYSTONE_CONCEDE_RULE,
  PHASE2_B3_CONCEDE_ANSWERS_RULE,
  PHASE2_BACKUP_P2_PROMPT,
  PHASE2_C1_DEBATERS_ADD,
  PHASE2_C2_OPEN_ENTRIES_TEMPLATE,
  PHASE2_C3_ORACLE_ONLY,
  PHASE2_D1_JUDGES_PAGE_TEMPLATE,
  PHASE2_D3_STUDENT_REPORT_TEMPLATE,
  PHASE2_D4_JUDGES_PAGE_HEADER,
  PHASE2_D4_READERS_HEADER,
  PHASE2_D5_READER_FAIL_TEMPLATE,
  PHASE2_KEYSTONE_P4_PROMPT,
  PHASE2_N1_APPROVED_NOTICE,
  PHASE2_N4_PAGE_LINE,
  PHASE2_N5_INSPECTION_ADDITION,
  PHASE2_P6_AUDIT_PROMPT,
  PHASE2_READER_P1_PROMPT,
  PHASE2_RESPONSE_P5_PROMPT,
  PHASE2_S1_STATEMENT_ADDITION,
  PHASE2_S2_LAST_SENTENCE_NEW,
  PHASE2_S3_SEALED_ECHO,
  PHASE2_S4_STATEMENT_ANSWERS_RULE,
  PHASE2_S6_COMMITMENT4_ADD,
  PHASE2_S7_JUDGES_RECORD_FORM,
  PHASE2_SENDBACK_P3_PROMPT,
  PHASE2_V1_CODE_PROVED_FIXED,
  PHASE2_V1_FORM,
  PHASE2_V2_SENDBACK_TEMPLATE,
  PHASE2_V3_STEP2_CODE_VIOLATION,
  PHASE2_V5_FINDING_PROMPT,
  PHASE2_V5_OVERSIGHT_EDITS,
  renderBadTestimonyDashboardTranscriptSection,
  renderStudentBadTestimonyReportSection,
  toPlainEnglishV3Fault,
  validateConcedeAnswersVsAcknowledgment,
  validateJudgeAcknowledgment,
  type BadTestimonyClaimCard,
  type BadTestimonyDashboardState,
  type BadTestimonyEntry,
  type Phase2LedgerEntry,
} from '../core/bad_testimony_dashboard.ts';
import { handleRequest } from '../index.ts';
import { stageEnforcers, stageSendbackRereadGate } from '../orchestrator/stages_panel.ts';
import {
  buildStudentBadTestimonyReportForCheckpoint,
  formatDebateMarkdown,
} from '../orchestrator/stages_persist.ts';
import {
  extractSynthesisGiveGroundClaims,
  extractSynthesisGiveGroundClaimsWithMeta,
} from '../orchestrator/stages_rounds.ts';
import type { DebateCheckpoint, JudgeSeatOutcome, OrchestratorTransports } from '../orchestrator/types.ts';
import {
  PHASE2_A6_COMMITMENT15_ADD,
  PHASE2_A6_COMMITMENT1_ADD,
  PHASE2_A6_COMMITMENT9_NEW,
} from '../prompts/panel_prompts.ts';
import { applyJudgeOversightAnswers } from '../core/verdict_ledger.ts';

const REPO_ROOT = path.resolve(import.meta.dirname, '..', '..', '..', '..');
const LIVE_INPUTS_ROOT = REPO_ROOT;

function md5Lf(text: string): string {
  return createHash('md5').update(text.replace(/\r\n/g, '\n'), 'utf8').digest('hex');
}

function makeCard(overrides: Partial<BadTestimonyClaimCard> = {}): BadTestimonyClaimCard {
  return {
    l1_verse: 'Matthew 1:20',
    l2_lexicon: {
      strong: 'G1080',
      served_gloss_check: 'MATCHES_SHEET',
      served_gloss_snippet: 'to procreate',
    },
    l3_support: 'Luke 1:35; Romans 1:3',
    l4_footing: {
      tagged_l4: true,
      lower_layers_shown: 2,
      presupposes_final_answer: true,
      disputed_ground_used: '[CR1] "taking the disputed answer as given"',
    },
    establishment: 'Takes the matter in dispute as given.',
    ...overrides,
  };
}

function makeEntry(overrides: Partial<Phase2LedgerEntry> = {}): Phase2LedgerEntry {
  return {
    num: 1,
    side: 'DEFENDER',
    round: 'CR2',
    entered_after_round: 2,
    line_pos_in_round: 10,
    link_id: 'D1',
    quote: 'Defender circular claim in round 2.',
    class: 'CLASS 1',
    card: makeCard(),
    status: 'OPEN',
    dispute_kind: null,
    count: 1,
    laid_in_rounds: ['CR2'],
    laid_quotes: ['Defender circular claim in round 2.'],
    laid_line_positions: [10],
    ...overrides,
  };
}

function makeMinimalCheckpoint(
  dash: BadTestimonyDashboardState | undefined,
  judgments: JudgeSeatOutcome[] = [],
): DebateCheckpoint {
  return {
    run_token: 'ODV1-slice-d-test',
    created_at: '2026-12-23T00:00:00.000Z',
    stage_cursor: 'DONE',
    done: true,
    request: {
      topic: 'Did Christ have a biological father?',
      defender: { engine: 'minimax4', profile: 'oracle' },
      challenger: { engine: 'spark', profile: 'plain' },
      defender_position: 'Joseph is the biological father.',
      challenger_position: 'No man begat Christ.',
      bad_testimony_dashboard: dash?.config,
    },
    flags: { regrade_dry: false },
    seats: {
      defender: { seat: 'minimax4', fam: 'openrouter', api_model: 'minimax/minimax-m4' },
      challenger: { seat: 'spark', fam: 'openrouter', api_model: 'meta-llama/muse-spark' },
      judges: [],
      alternates: [],
      panel_expected: [],
    },
    rounds: {
      CR1: 'DECLARED CHAIN:\nD1: Joseph is named father.\n[L1] Matthew 1:20 "for that which is conceived in her is of the Holy Ghost."',
      DR1: [
        'DECLARED CHAIN:',
        'C1: No man begat Christ.',
        '[L1] Matthew 1:20 "for that which is conceived in her is of the Holy Ghost."',
        '[L2] gennao (G1080) to procreate.',
        '[L3] Luke 1:35 "The Holy Ghost shall come upon thee" and Romans 1:3 "made of the seed of David according to the flesh;"',
        '[L4] The conception is marked by Matthew 1:20 and Luke 1:35.',
      ].join('\n'),
      CR2: 'Defender circular claim in round 2.',
      DR2: 'Challenger rebuttal line.',
      CR3: 'LINK 1: STANDS.',
      DR3: 'LINK 1: STANDS.',
      CR4: 'Defender close.',
      DR4: 'Challenger close.',
    },
    verse_sheets: {
      CR1: [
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
        {
          book: 'Romans',
          chapter: 1,
          verse: 3,
          text: 'Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;',
        },
      ],
    },
    l2_sheets: {
      D2: '[L2] SERVED LEXICON SHEET\nG1080 (gennao): to procreate (properly, of the father, but by extension of the mother); figuratively, to regenerate.',
    },
    synthesis: 'Summary text.',
    panel_judgments: judgments,
    alt1_judgments: [],
    alt2_judgments: [],
    alt3_judgments: [],
    call_costs: [],
    enforcer_log: [],
    round_records: [],
    bad_testimony_dashboard: dash,
  } as unknown as DebateCheckpoint;
}

// ============================================================================
// T1: ALL 41/41 Draft 11 PART TWO verbatim constants MD5-locked + all 7 switches OFF
// ============================================================================
test('Slice (d) T1: all 41/41 Draft 11 PART TWO manifest constants match LF MD5 byte-for-byte & all 7 switches default OFF', () => {
  const all41: Array<[string, string, string]> = [
    // Slice (a) -- 7
    ['P1', PHASE2_READER_P1_PROMPT, 'b726782283b3518c3d4ce00da26c6c5f'],
    ['P2', PHASE2_BACKUP_P2_PROMPT, 'a37a3930cdeb6381899d8aa2d2862808'],
    ['P3', PHASE2_SENDBACK_P3_PROMPT, 'bd8fb940a0c18f325bff91db5b38342d'],
    ['P4', PHASE2_KEYSTONE_P4_PROMPT, '65070f7e1084f9f9ef3572d7bb2626e3'],
    ['P5', PHASE2_RESPONSE_P5_PROMPT, '4e6b38e7f3276f16894f4807c48622b6'],
    ['D4_READERS_HEADER', PHASE2_D4_READERS_HEADER, '77d2f35e672e7c7818febf6101e6382c'],
    ['D5_READER_FAIL', PHASE2_D5_READER_FAIL_TEMPLATE, '6fc6396b52a0b8a20bf0782f6e18bd85'],
    // Slice (b) -- 22
    ['A1', PHASE2_A1_ACKNOWLEDGMENT_RULE, 'c4dd52a2f7d62c3452e2b3bc12c1f518'],
    ['A2_QUESTION', PHASE2_A2_QUESTION, 'a2b342138f93e583b29efaa699931e30'],
    ['A2_REASON_NEW', PHASE2_A2_REASON_NEW, 'b34c2c488436e348b0f82bce2515951b'],
    ['A3_COMPACTNESS_NEW', PHASE2_A3_COMPACTNESS_NEW, '9f7f95e746a4ae7b31806ae7cd5e1708'],
    ['A4_SEND_BACK_TAIL', PHASE2_A4_SEND_BACK_TAIL, 'aea79d3fade7fc252584f2f688ec5c5b'],
    ['A5_RECORD_NOTE', PHASE2_A5_RECORD_NOTE, '16fe7fee9d53415bb639ec803df6caf8'],
    ['S1', PHASE2_S1_STATEMENT_ADDITION, '4dfdd545144f74242c97f4d151243ba2'],
    ['S2_LAST_SENTENCE_NEW', PHASE2_S2_LAST_SENTENCE_NEW, '80e53de506e2196d9ed7a095e8cd9a84'],
    ['S3_SEALED_ECHO', PHASE2_S3_SEALED_ECHO, '2394429eb44239f44684c52f978a729f'],
    ['S4', PHASE2_S4_STATEMENT_ANSWERS_RULE, '461eec185192b13252c88aa00061291e'],
    ['S6_COMMITMENT4_ADD', PHASE2_S6_COMMITMENT4_ADD, 'a23244ffe21f607961b72a512d3539e6'],
    ['S7_JUDGES_RECORD_FORM', PHASE2_S7_JUDGES_RECORD_FORM, 'd1aecb27496cac58cdf0583196e0a7df'],
    ['V1_FORM', PHASE2_V1_FORM, '46cd27e15c4d176523b3490fdb8e4b9d'],
    ['V1_CODE_PROVED_FIXED', PHASE2_V1_CODE_PROVED_FIXED, '5cfad94477f3863e1862ec9ca12f686e'],
    ['V2', PHASE2_V2_SENDBACK_TEMPLATE, 'ebab217d78974151baef4f62562a3e12'],
    ['V3_STEP2_CODE_VIOLATION', PHASE2_V3_STEP2_CODE_VIOLATION, '8ca3df783dfb13da2c000cfe3d501b0d'],
    ['V5_FINDING_PROMPT', PHASE2_V5_FINDING_PROMPT, '86721ac38c527f7c37ab05a6349ef590'],
    ['V5_OVERSIGHT_EDITS', PHASE2_V5_OVERSIGHT_EDITS, 'ca7ac59bca3287282fc500717c67091c'],
    ['N1_APPROVED_NOTICE', PHASE2_N1_APPROVED_NOTICE, '0333faca0610f231fe50d8a5fcf37476'],
    ['N5_PHASE2_ADDITION', PHASE2_N5_INSPECTION_ADDITION, '8e689eeeab8ad1162471b1fea88234ae'],
    ['B3', PHASE2_B3_CONCEDE_ANSWERS_RULE, 'cb892cfcb99a9d6e75e44c8d12a1b603'],
    ['P6', PHASE2_P6_AUDIT_PROMPT, '173740effb11845d810781d8b3e67115'],
    // Slice (c) -- 8
    ['B1', PHASE2_B1_BAD_TESTIMONY_RULE, '2ba10d93c9fa2ecdb69092c545d60444'],
    ['B2', PHASE2_B2_KEYSTONE_CONCEDE_RULE, '1771f2e50d1f4c8fc359674e61df35f3'],
    ['C1_DEBATERS_ADD', PHASE2_C1_DEBATERS_ADD, '5ebe87db0524f983aaaa4b174d40cf4f'],
    ['C2_OPEN_ENTRIES', PHASE2_C2_OPEN_ENTRIES_TEMPLATE, '879fca1c81cafbddd415ae6d096ce31e'],
    ['C3_ORACLE_ONLY', PHASE2_C3_ORACLE_ONLY, 'd72c7f45665807bca8d7e57e00421bd8'],
    ['A6_COMMITMENT1_ADD', PHASE2_A6_COMMITMENT1_ADD, 'e2214ca6a1d70bab66cd17abf1d04fc0'],
    ['A6_COMMITMENT9_NEW', PHASE2_A6_COMMITMENT9_NEW, '170e9ff4c722ccba58069410b3e6d69d'],
    ['A6_COMMITMENT15_ADD', PHASE2_A6_COMMITMENT15_ADD, '29ed061dd79a351d44a046c0098d6188'],
    // Slice (d) -- 4
    ['N4_PAGE_LINE', PHASE2_N4_PAGE_LINE, '168fa33650e94c503fb9edb7bbd9361d'],
    ['D1_JUDGES_PAGE', PHASE2_D1_JUDGES_PAGE_TEMPLATE, 'b7d3c2422fb7fa7f45cbfb9e39dcb417'],
    ['D3_STUDENT_REPORT', PHASE2_D3_STUDENT_REPORT_TEMPLATE, 'ffa0e64381c9cdf4922617ab823b954d'],
    ['D4_JUDGES_PAGE_HEADER', PHASE2_D4_JUDGES_PAGE_HEADER, 'e23e673d24213393c942efcd0c8925a8'],
  ];

  assert.equal(all41.length, 41, 'must lock all 41/41 Draft 11 PART TWO constants');
  for (const [id, text, expectedMd5] of all41) {
    assert.equal(md5Lf(text), expectedMd5, `${id} LF MD5 mismatch`);
    assert.equal(text.includes('\r'), false, `${id} must not contain CR`);
  }

  // Exact byte lengths for the 4 Slice (d) constants
  assert.equal(Buffer.byteLength(PHASE2_N4_PAGE_LINE, 'utf8'), 58);
  assert.equal(Buffer.byteLength(PHASE2_D1_JUDGES_PAGE_TEMPLATE, 'utf8'), 471);
  assert.equal(Buffer.byteLength(PHASE2_D3_STUDENT_REPORT_TEMPLATE, 'utf8'), 934);
  assert.equal(Buffer.byteLength(PHASE2_D4_JUDGES_PAGE_HEADER, 'utf8'), 176);

  // All 7 Phase II switches default OFF
  assert.equal(DEFAULT_BAD_TESTIMONY_DASHBOARD_CONFIG.acknowledgmentEnabled, false);
  assert.equal(DEFAULT_BAD_TESTIMONY_DASHBOARD_CONFIG.statementHeldAgainstGradesEnabled, false);
  assert.equal(DEFAULT_BAD_TESTIMONY_DASHBOARD_CONFIG.violationStatementsEnabled, false);
  assert.equal(DEFAULT_BAD_TESTIMONY_DASHBOARD_CONFIG.readingsEnabled, false);
  assert.equal(DEFAULT_BAD_TESTIMONY_DASHBOARD_CONFIG.concedeByCountEnabled, false);
  assert.equal(DEFAULT_BAD_TESTIMONY_DASHBOARD_CONFIG.debatersEntriesEnabled, false);
  assert.equal(DEFAULT_BAD_TESTIMONY_DASHBOARD_CONFIG.studentViewEnabled, false);
});

// ============================================================================
// T2: Judges' Page N4 + D1 (hydrated KJV/L2) + D2 dual readings + D4 + D5 (0-byte diff OFF)
// ============================================================================
test('Slice (d) T2: Judges Page emits N4, hydrated D1 layers, D4 verbatim header, D5 reading notes, and preserves glm_reading/luna_reading on DISPUTED', () => {
  const cpBase = makeMinimalCheckpoint(undefined);
  const { kjvMap, lexiconMap } = buildCheckpointKjvAndLexiconMaps(cpBase);

  const keystoneEntries = buildKeystoneVsGrantsEntries(cpBase.rounds);
  const baseStateOff: BadTestimonyDashboardState = {
    enabled: true,
    zero_verdict_authority: true,
    prompts_status: 'READY',
    status: 'PART_A_ONLY',
    config: {
      ...DEFAULT_BAD_TESTIMONY_DASHBOARD_CONFIG,
      enabled: true,
      partAEnabled: true,
    },
    keystone_grants_entries: keystoneEntries,
    final_entries: [],
    sign_offs: [],
    missed_class1_candidates: [],
    backup_audit_flags: [],
    admin_sendback_decisions: [],
    admin_sendback_missed_class1_decisions: [],
    warnings: [],
    phase2_ledger: [makeEntry()],
    facts_marked_not_stated: ['DEFENDER: Mary was from Bethlehem by birth.'],
    phase2_reading_notes: ['READING AFTER ROUND 3: NOT COMPLETE. Nothing is entered or counted from it, and earlier entries stay as they were.'],
  };

  // Phase II switches OFF -> NO N4, NO D1, NO D4, NO D5
  const pageOff = formatDashboardPartABlock(baseStateOff, 'judge', kjvMap, lexiconMap);
  assert.ok(!pageOff.includes(PHASE2_N4_PAGE_LINE), 'N4 must NOT appear when Phase II switches are OFF');
  assert.ok(!pageOff.includes(PHASE2_D4_JUDGES_PAGE_HEADER), 'D4 must NOT appear when Phase II switches are OFF');
  assert.ok(!pageOff.includes('READING AFTER ROUND 3: NOT COMPLETE'), 'D5 must NOT appear when Phase II switches are OFF');

  // Phase II switches ON -> N4 + hydrated D1 + verbatim D4 + D5
  const stateOn: BadTestimonyDashboardState = {
    ...baseStateOff,
    config: {
      ...baseStateOff.config,
      readingsEnabled: true,
      acknowledgmentEnabled: true,
      concedeByCountEnabled: true,
    },
  };
  const pageOn = formatDashboardPartABlock(stateOn, 'judge', kjvMap, lexiconMap);
  assert.ok(pageOn.includes(PHASE2_N4_PAGE_LINE), 'N4_PAGE_LINE must stand under THE POSITIONS when Phase II active');
  assert.ok(pageOn.includes(PHASE2_D4_JUDGES_PAGE_HEADER), 'D4_JUDGES_PAGE_HEADER must be verbatim when facts_marked_not_stated present');
  assert.ok(pageOn.includes('READING AFTER ROUND 3: NOT COMPLETE'), 'D5 reading note must render on Judges Page');
  assert.ok(
    pageOn.includes('fear not to take unto thee Mary thy wife'),
    'Trap #1 fix: D1 [L1] must resolve full KJV verse text from hydrated kjvMap',
  );
  assert.ok(
    pageOn.includes('to procreate (properly, of the father'),
    'Trap #1 fix: D1 [L2] must resolve served lexicon entry from hydrated lexiconMap',
  );

  // D2 (#5291 Trap #3): glm_reading and luna_reading stored verbatim in matchDualReaderEntries & applyP5ResponseUpdates
  const glmEntry: BadTestimonyEntry = {
    run: 'test',
    side: 'DEFENDER',
    round: 'CR2',
    quote: 'Defender circular claim in round 2.',
    class: 'CLASS 1',
    opened_round: 'CR2',
    status_at_close: 'OPEN',
    curing_quote: null,
    card: makeCard({ establishment: 'GLM says circular because it borrows its own answer.' }),
    reason: 'GLM reading: circular footing.',
  };
  const lunaEntry: BadTestimonyEntry = {
    ...glmEntry,
    class: 'CLASS 2',
    card: makeCard({ establishment: 'Luna says unstated fact because no verse states it.' }),
    reason: 'Luna reading: unstated fact.',
  };
  const matchedConflict = matchDualReaderEntries(
    [glmEntry],
    [lunaEntry],
    [],
    2,
    cpBase.rounds,
  );
  assert.equal(matchedConflict.length, 1);
  assert.equal(matchedConflict[0].status, 'DISPUTED');
  assert.ok(matchedConflict[0].glm_reading?.includes('CLASS 1'), 'glm_reading stored on ENTRY_MISMATCH DISPUTED');
  assert.ok(matchedConflict[0].luna_reading?.includes('CLASS 2'), 'luna_reading stored on ENTRY_MISMATCH DISPUTED');

  // ANSWER_DISPUTED via applyP5ResponseUpdates
  const openLedger = [makeEntry({ num: 1, status: 'OPEN', count: 1 })];
  const p5Disputed = applyP5ResponseUpdates(
    openLedger,
    [
      {
        num: 1,
        laid_again: 'NO',
        laid_quote: null,
        response: 'ANSWERED',
        layers_round: 'CR1',
        response_quote: 'Matthew 1:20',
        carries: 'Both layers carry the line.',
        why: 'GLM finds it answered from CR1.',
      },
    ],
    [
      {
        num: 1,
        laid_again: 'NO',
        laid_quote: null,
        response: 'NONE',
        layers_round: null,
        response_quote: null,
        carries: null,
        why: 'Luna finds CR1 does not carry the line.',
      },
    ],
    3,
    cpBase.rounds,
  );
  assert.equal(p5Disputed[0].status, 'DISPUTED');
  assert.equal(p5Disputed[0].dispute_kind, 'ANSWER_DISPUTED');
  assert.ok(p5Disputed[0].glm_reading?.includes('ANSWERED'), 'glm_reading stored on ANSWER_DISPUTED');
  assert.ok(p5Disputed[0].luna_reading?.includes('NONE'), 'luna_reading stored on ANSWER_DISPUTED');

  // Transcript dashboard section surfaces hydrated layers, DISPUTED dual readings, CORRECTED BY THE SIDE ITSELF, and D5 notes
  const correctedEntry = makeEntry({
    num: 2,
    side: 'CHALLENGER',
    round: 'DR2',
    quote: 'Challenger self-corrected claim.',
    class: 'CLASS 3',
    status: 'CORRECTED_BY_SIDE',
    count: 0,
    response_quote: 'I withdraw my gloss on G1080.',
  });
  const transcriptDash = renderBadTestimonyDashboardTranscriptSection(
    {
      ...stateOn,
      phase2_ledger: [p5Disputed[0], correctedEntry],
    },
    [],
    cpBase.rounds,
    kjvMap,
    lexiconMap,
  );
  assert.ok(transcriptDash.includes('**GLM 5.3 reading:**'), 'Transcript Dashboard must show GLM 5.3 reading on DISPUTED');
  assert.ok(transcriptDash.includes('**Luna 6 reading:**'), 'Transcript Dashboard must show Luna 6 reading on DISPUTED');
  assert.ok(transcriptDash.includes('CORRECTED BY THE SIDE ITSELF'), 'Transcript Dashboard must show CORRECTED BY THE SIDE ITSELF');
  assert.ok(transcriptDash.includes('### Phase II Reading Notices'), 'Transcript Dashboard must show D5 reading notices');
  assert.ok(transcriptDash.includes('fear not to take unto thee Mary thy wife'), 'Transcript Dashboard must hydrate KJV verses');
});

// ============================================================================
// T3: D3 Student Report JSON + Markdown + End-of-Transcript Placement + 0-byte diff OFF
// ============================================================================
test('Slice (d) T3: D3 Student Report covers all 4 classes, ANSWERED no-fault, majority-NO & OVERRIDE overrides, DISPUTED dual readings, end-of-transcript placement, and 0-byte diff when OFF', () => {
  const entries: Phase2LedgerEntry[] = [
    // #1: CLASS 1 OPEN, laid again in CR3 & CR4, judges majority YES
    makeEntry({
      num: 1,
      side: 'DEFENDER',
      round: 'CR2',
      link_id: 'D1',
      quote: 'Defender circular line.',
      class: 'CLASS 1',
      status: 'OPEN',
      count: 3,
      laid_in_rounds: ['CR2', 'CR3', 'CR4'],
    }),
    // #2: CLASS 2 ANSWERED -> names NO fault, pulls full [L1]/[L2]/[L3] from rounds[DR1] (G4) even when response_quote names only one verse!
    makeEntry({
      num: 2,
      side: 'CHALLENGER',
      round: 'DR2',
      link_id: 'C1',
      quote: 'Challenger answered line.',
      class: 'CLASS 2',
      status: 'ANSWERED',
      count: 0,
      response_round: 'DR3',
      response_layers_round: 'DR1',
      response_quote: 'C1: No man begat Christ. (Matthew 1:20)',
      response_carries: 'The DR1 block carries the line directly.',
    }),
    // #3: CLASS 3 WITHDRAWN, majority NO from judges -> "It was entered as ... The judges did not agree."
    makeEntry({
      num: 3,
      side: 'DEFENDER',
      round: 'CR3',
      link_id: 'D2',
      quote: 'Defender withdrawn gloss.',
      class: 'CLASS 3',
      status: 'WITHDRAWN',
      count: 1,
      response_quote: 'I withdraw that gloss.',
    }),
    // #4: CLASS 4 DISPUTED (ANSWER_DISPUTED) -> NEVER on Judges Page; stays in transcript & student report with dual readings
    makeEntry({
      num: 4,
      side: 'CHALLENGER',
      round: 'DR3',
      link_id: 'C2',
      quote: 'Challenger silent drop.',
      class: 'CLASS 4',
      status: 'DISPUTED',
      dispute_kind: 'ANSWER_DISPUTED',
      count: 0,
      glm_reading: 'GLM: ANSWERED from DR1.',
      luna_reading: 'Luna: NONE -- silent drop.',
    }),
    // #5: CORRECTED_BY_SIDE
    makeEntry({
      num: 5,
      side: 'DEFENDER',
      round: 'CR3',
      link_id: 'D3',
      quote: 'Defender corrected itself.',
      class: 'CLASS 2',
      status: 'CORRECTED_BY_SIDE',
      count: 0,
      response_quote: 'I withdraw this on my own.',
    }),
    // #6: Countable CLASS 4 OPEN on C2 with COUNT concede (line_nums: [6]) -> OVERRIDE majority triggers judges_disagreed
    makeEntry({
      num: 6,
      side: 'CHALLENGER',
      round: 'DR3',
      link_id: 'C2',
      quote: 'Challenger countable silent drop on C2.',
      class: 'CLASS 4',
      status: 'OPEN',
      count: 2,
      laid_in_rounds: ['DR2', 'DR3'],
    }),
    // #7: NOT_SHOWN on the SAME link C2 -> MUST NOT pick up concede_answers or judges_disagreed!
    makeEntry({
      num: 7,
      side: 'CHALLENGER',
      round: 'DR3',
      link_id: 'C2',
      quote: 'Challenger not shown claim on C2.',
      class: 'CLASS 2',
      status: 'NOT_SHOWN',
      count: 0,
    }),
  ];

  const dashBase: BadTestimonyDashboardState = {
    enabled: true,
    zero_verdict_authority: true,
    prompts_status: 'READY',
    status: 'PART_A_ONLY',
    config: {
      ...DEFAULT_BAD_TESTIMONY_DASHBOARD_CONFIG,
      enabled: true,
      partAEnabled: true,
      readingsEnabled: true,
      acknowledgmentEnabled: true,
      concedeByCountEnabled: true,
      studentViewEnabled: false,
    },
    keystone_grants_entries: [],
    final_entries: [],
    sign_offs: [],
    missed_class1_candidates: [],
    backup_audit_flags: [],
    admin_sendback_decisions: [],
    admin_sendback_missed_class1_decisions: [],
    warnings: [],
    phase2_ledger: entries,
    phase2_entered_conceded: [
      { side: 'CHALLENGER', id: 'C2', source: 'COUNT', line_nums: [6] },
    ],
    // bt page numbers (skipping ANSWERED #2, DISPUTED #4, CORRECTED_BY_SIDE #5):
    // DEFENDER: #1 -> page 1, #3 -> page 2; CHALLENGER: #6 -> page 3, #7 -> page 4
    phase2_judge_acknowledgments: {
      grok: [
        { num: 1, against: 'YES', reason: 'circular' },
        { num: 2, against: 'NO', reason: 'in sheet' },
        { num: 3, against: 'YES', reason: 'dropped' },
        { num: 4, against: 'YES', reason: 'not shown' },
      ],
      qwen: [
        { num: 1, against: 'YES', reason: 'circular' },
        { num: 2, against: 'NO', reason: 'in sheet' },
        { num: 3, against: 'YES', reason: 'dropped' },
        { num: 4, against: 'YES', reason: 'not shown' },
      ],
      gemini: [
        { num: 1, against: 'NO', reason: 'stands' },
        { num: 2, against: 'YES', reason: 'outside' },
        { num: 3, against: 'YES', reason: 'dropped' },
        { num: 4, against: 'YES', reason: 'not shown' },
      ],
    },
    phase2_reading_notes: [
      'READING AFTER ROUND 4: NOT COMPLETE. Nothing is entered or counted from it, and earlier entries stay as they were.',
    ],
  };

  const outcomes: JudgeSeatOutcome[] = [
    {
      seat: 'grok',
      role: 'panel',
      api_model: 'grok-4.7',
      raw_text: 'RESULT: DEFENDER WINS',
      verdict_ledger: {
        links: [],
        collisions: [],
        concede_answers: [{ id: 'C2', answer: 'OVERRIDE', override_ground_status: 'GROUND SHOWN', lines: ['[DR3] "Challenger silent drop."'], layers: { l1: 'a', l2: 'b', l3: 'c', l4: 'd' } }],
      },
    } as unknown as JudgeSeatOutcome,
    {
      seat: 'qwen',
      role: 'panel',
      api_model: 'qwen-4-max',
      raw_text: 'RESULT: DEFENDER WINS',
      verdict_ledger: {
        links: [],
        collisions: [],
        concede_answers: [{ id: 'C2', answer: 'OVERRIDE', override_ground_status: 'GROUND SHOWN', lines: ['[DR3] "Challenger silent drop."'], layers: { l1: 'a', l2: 'b', l3: 'c', l4: 'd' } }],
      },
    } as unknown as JudgeSeatOutcome,
    {
      seat: 'gemini',
      role: 'panel',
      api_model: 'gemini-4-neon',
      raw_text: 'RESULT: DEFENDER WINS',
      verdict_ledger: {
        links: [],
        collisions: [],
        concede_answers: [{ id: 'C2', answer: 'AGREE', lines: ['[DR3] "Challenger silent drop."'], layers: { l1: 'a', l2: 'b', l3: 'c', l4: 'd' } }],
      },
    } as unknown as JudgeSeatOutcome,
  ];

  // OFF check: 0-byte diff in formatDebateMarkdown & null JSON payload
  const cpOff = makeMinimalCheckpoint(dashBase, outcomes);
  assert.equal(buildStudentBadTestimonyReportForCheckpoint(cpOff, outcomes), null);
  assert.equal(renderStudentBadTestimonyReportSection(dashBase, outcomes), '');
  const mdOff = formatDebateMarkdown(cpOff);
  assert.ok(!mdOff.includes('## BAD TESTIMONY REPORT'), 'student report must NOT render when studentViewEnabled is OFF');

  // ON check
  const dashOn: BadTestimonyDashboardState = {
    ...dashBase,
    config: { ...dashBase.config, studentViewEnabled: true },
  };
  const cpOn = makeMinimalCheckpoint(dashOn, outcomes);
  const jsonRep = buildStudentBadTestimonyReportForCheckpoint(cpOn, outcomes);
  assert.ok(jsonRep && jsonRep.enabled === true && jsonRep.heading === 'BAD TESTIMONY REPORT');
  assert.equal(jsonRep!.items.length, 7);

  // Item #1 (CLASS 1 OPEN, laid again in Rounds 3, 4)
  assert.equal(jsonRep!.items[0].second_line, 'What is wrong with it: It takes its own answer as its proof.');
  assert.equal(jsonRep!.items[0].side_action, 'laid it again in Rounds 3, 4');
  assert.ok(jsonRep!.items[0].scripture_line.includes('fear not to take unto thee Mary thy wife'));
  assert.ok(jsonRep!.items[0].scripture_line.includes('to procreate (properly, of the father'));

  // Item #2 (ANSWERED -> NO fault named & ZERO card.establishment leak; G4 extracts [L1]/[L2]/[L3] from rounds[DR1]!)
  assert.equal(jsonRep!.items[1].answered, true);
  assert.equal(jsonRep!.items[1].fault_line, null);
  assert.ok(
    jsonRep!.items[1].second_line.startsWith('This line was questioned. It stands, on these layers: [L1]'),
    `ANSWERED item must use verbatim no-fault line, got: ${jsonRep!.items[1].second_line}`,
  );
  assert.ok(!jsonRep!.items[1].second_line.includes('What is wrong with it:'));
  assert.ok(
    !jsonRep!.items[1].second_line.includes('Takes the matter in dispute as given'),
    'DEFECT-SLICE-D-2: ANSWERED item must NEVER leak reader fault card.establishment',
  );
  assert.ok(
    jsonRep!.items[1].second_line.includes('fear not to take unto thee Mary thy wife'),
    'G4: ANSWERED item must hydrate [L1] KJV verse from rounds[DR1]',
  );
  assert.ok(
    jsonRep!.items[1].second_line.includes('to procreate (properly, of the father'),
    'G4: ANSWERED item must hydrate [L2] lexicon gloss from rounds[DR1] (not NOT LAID)',
  );
  assert.ok(
    jsonRep!.items[1].second_line.includes('The Holy Ghost shall come upon thee'),
    'G4: ANSWERED item must hydrate [L3] supporting verse from rounds[DR1] (not NOT LAID)',
  );
  assert.ok(
    jsonRep!.items[1].second_line.includes('[DR1] The DR1 block carries the line directly.'),
    'DEFECT-SLICE-D-2: ANSWERED item [L4] must carry response_layers_round + response_carries',
  );
  assert.equal(jsonRep!.items[1].response_layers_round, 'DR1');
  assert.equal(jsonRep!.items[1].response_carries, 'The DR1 block carries the line directly.');

  // Item #3 (CLASS 3 WITHDRAWN + majority NO from judges -> G7 colon + quotes!)
  assert.equal(jsonRep!.items[2].judges_disagreed, true);
  assert.equal(
    jsonRep!.items[2].second_line,
    'It was entered as: "It gives a word a sense that its entry does not hold." The judges did not agree.',
  );
  assert.ok(jsonRep!.items[2].side_action.startsWith('withdrew it'));

  // Item #4 (CLASS 4 ANSWER_DISPUTED -> G2 headed DISPUTED, no fault line, carries dual readings)
  assert.equal(jsonRep!.items[3].disputed, true);
  assert.equal(jsonRep!.items[3].second_line, 'DISPUTED');
  assert.equal(jsonRep!.items[3].fault_line, null);
  assert.equal(jsonRep!.items[3].judges_disagreed, false);
  assert.equal(jsonRep!.items[3].glm_reading, 'GLM: ANSWERED from DR1.');
  assert.equal(jsonRep!.items[3].luna_reading, 'Luna: NONE -- silent drop.');

  // Item #5 (CORRECTED_BY_SIDE)
  assert.ok(jsonRep!.items[4].side_action.startsWith('CORRECTED BY THE SIDE ITSELF'));
  assert.equal(
    jsonRep!.items[4].second_line,
    'What is wrong with it: It relies on a fact that no quoted verse states.',
  );

  // Item #6 (Countable CLASS 4 OPEN on C2 matched via real `line_nums: [6]` + concede OVERRIDE majority -> G7!)
  assert.equal(jsonRep!.items[5].judges_disagreed, true, 'DEFECT-SLICE-D-1: countable entry in line_nums must pick up OVERRIDE majority');
  assert.equal(
    jsonRep!.items[5].second_line,
    'It was entered as: "It changed or dropped part of its case without saying so." The judges did not agree.',
  );
  assert.ok(jsonRep!.items[5].judges_said_line.includes('OVERRIDE'));

  // Item #7 (NOT_SHOWN on SAME link C2 -> G6 side_action='NOT SHOWN' + MUST NOT inherit concede override!)
  assert.equal(jsonRep!.items[6].side_action, 'NOT SHOWN', 'G6: NOT_SHOWN entry must print NOT SHOWN for What the side did about it');
  assert.equal(jsonRep!.items[6].judges_disagreed, false, 'DEFECT-SLICE-D-1: NOT_SHOWN entry on C2 must NOT inherit COUNT concede OVERRIDE');
  assert.ok(!jsonRep!.items[6].judges_said_line.includes('OVERRIDE'), 'DEFECT-SLICE-D-1: NOT_SHOWN entry must have no concede override');

  // Transcript dashboard section for ANSWERED #2 surfaces response_layers_round & response_carries
  const { kjvMap: kjvOn, lexiconMap: lexOn } = buildCheckpointKjvAndLexiconMaps(cpOn);
  const dashTranscriptOn = renderBadTestimonyDashboardTranscriptSection(dashOn, outcomes, cpOn.rounds, kjvOn, lexOn);
  assert.ok(
    dashTranscriptOn.includes('**Answer (DR3, layers from DR1):**'),
    'DEFECT-SLICE-D-2: transcript dashboard must print response_round and response_layers_round for ANSWERED',
  );
  assert.ok(
    dashTranscriptOn.includes('**How its layers carry the line:** The DR1 block carries the line directly.'),
    'DEFECT-SLICE-D-2: transcript dashboard must print response_carries for ANSWERED',
  );

  // Full transcript check: ## BAD TESTIMONY REPORT sits at the VERY END (after ## Cost of this run!)
  const mdOn = formatDebateMarkdown(cpOn);
  const costIdx = mdOn.indexOf('## Cost of this run');
  const repIdx = mdOn.indexOf('## BAD TESTIMONY REPORT');
  assert.ok(costIdx > 0 && repIdx > costIdx, '## BAD TESTIMONY REPORT must be placed at the END of the transcript after ## Cost of this run');
  const studentTail = mdOn.slice(repIdx);
  assert.ok(studentTail.includes('\nDISPUTED\nGLM 5.3 reading: GLM: ANSWERED from DR1.\nLuna 6 reading: Luna: NONE -- silent drop.'), 'G2: DISPUTED heading + both readings without fault line');
  assert.ok(studentTail.includes('\nANSWERED\nThis line was questioned. It stands, on these layers:'), 'G3: ANSWERED heading in transcript report');
  assert.ok(studentTail.includes('What the side did about it: NOT SHOWN'), 'G6: NOT SHOWN in transcript report');
  assert.ok(studentTail.includes('Reading notices:'));
  // Zero corpus / DG / sight leakage in student report
  assert.ok(!/\bDG-\d+\b|\bSight\s+\d+\b|\bConclusion\s+#?\d+\b/i.test(studentTail), 'zero corpus/DG/sight leakage in student report');
});

// ============================================================================
// T4: vercel-dashboard/public/odv1.js Student Report Card (G1 odPoll/odOpen + G2 + G3 + G6 + G7 + XSS)
// ============================================================================
test('Slice (d) T4: vercel-dashboard/public/odv1.js renders DISPUTED (G2), ANSWERED (G3), XSS-safe card, and works through real rpc() in BOTH odPoll (running) & odOpen (completed) (G1)', async () => {
  const odv1Path = path.join(REPO_ROOT, 'vercel-dashboard', 'public', 'odv1.js');
  const odv1Src = fs.readFileSync(odv1Path, 'utf8');
  assert.ok(odv1Src.includes('function renderBadTestimonyStudentReportCard'), 'odv1.js must define renderBadTestimonyStudentReportCard');
  assert.ok(odv1Src.includes('d.bad_testimony_student_report'), 'odOpen must check d.bad_testimony_student_report');
  assert.ok(odv1Src.includes("'odv1_live_report'"), 'odPoll must fetch odv1_live_report while running');

  // Execute renderBadTestimonyStudentReportCard + odPoll + odOpen in an isolated VM sandbox using real rpc() shape
  const cardMatch = odv1Src.match(/function renderBadTestimonyStudentReportCard\(rep\)\{[\s\S]*?\n\}/);
  const pollMatch = odv1Src.match(/function odPoll\(\)\{[\s\S]*?\n\}/);
  const openMatch = odv1Src.match(/function odOpen\(id\)\{[\s\S]*?\n\}/);
  const keystoneMatch = odv1Src.match(/function odBrokenKeystones\(J\)\{[\s\S]*?\n\}[\s\S]*?function odNullKeystones\(J\)\{[\s\S]*?\n\}/);
  assert.ok(cardMatch && pollMatch && openMatch && keystoneMatch, 'extract renderBadTestimonyStudentReportCard, odPoll, odOpen, odBrokenKeystones');

  const sheetEl = { innerHTML: '' };
  const ovEl = { classList: { add: () => {} } };
  let lastListHtml = '';
  let liveReportReply: unknown = null;
  let byIdReply: unknown = null;
  const rpcCalls: Array<{ action: string; arg: unknown }> = [];

  const sandbox: Record<string, unknown> = {
    cur: 'odv1',
    window: { __odtok: 'ODV1-live-test', __odn: 0, __odpoll: null },
    document: {
      getElementById: (id: string) => (id === 'sheet' ? sheetEl : id === 'ov' ? ovEl : null),
    },
    listHTML: (h: string) => {
      lastListHtml = h;
    },
    odStop: () => {},
    odBtn: () => {},
    showErr: () => {},
    loadOdv1List: () => {},
    sheetFail: () => {},
    odSide: () => 'Model',
    odPanelDisp: () => 'DEFENDER PREVAILS',
    odOutcomeSplit: () => '3-0',
    isDualSelfSupported: () => false,
    isSeatDualSelfSupported: () => false,
    odTagCls: () => 't-green',
    odCT: () => 'Dec 23',
    odDur: () => '2m',
    odVSideT: () => 'Defender',
    odRName: () => 'Model',
    odJLine: () => 'grok',
    odJName: () => 'Grok',
    odJudgeWord: () => 'HELD',
    odLedgerDetail: () => null,
    odSAN: (s: unknown) => String(s || ''),
    turn: () => '',
    esc: (s: unknown) =>
      String(s ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;'),
    rpc: async (action: string, arg?: unknown) => {
      rpcCalls.push({ action, arg });
      if (action === 'odv1_debates') return [];
      if (action === 'odv1_live_report') return liveReportReply;
      if (action === 'odv1_by_id') return byIdReply;
      return null;
    },
  };
  vm.createContext(sandbox);
  vm.runInContext(`${cardMatch![0]}\n${pollMatch![0]}\n${keystoneMatch![0]}\n${openMatch![0]}`, sandbox);
  const renderCard = sandbox.renderBadTestimonyStudentReportCard as (rep: unknown) => string;
  const odPoll = sandbox.odPoll as () => Promise<void>;
  const odOpen = sandbox.odOpen as (id: string) => void;

  // OFF / null -> ''
  assert.equal(renderCard(null), '');
  assert.equal(renderCard(undefined), '');
  assert.equal(renderCard({ enabled: false, items: [] }), '');

  // ON with DISPUTED (G2) + ANSWERED (G3) + XSS payload
  const sampleReport = {
    enabled: true,
    heading: 'BAD TESTIMONY REPORT',
    items: [
      {
        quote: 'Line <script>alert(1)</script>',
        side_label: 'Defender',
        round_num: 2,
        answered: false,
        disputed: true,
        second_line: 'DISPUTED',
        scripture_line: '[L1] Matthew 1:20',
        side_action: 'NOT SHOWN',
        judges_said_line: 'none',
        glm_reading: 'GLM: circular',
        luna_reading: 'Luna: unstated',
      },
      {
        quote: 'Answered line in R2.',
        side_label: 'Challenger',
        round_num: 2,
        answered: true,
        disputed: false,
        second_line: 'This line was questioned. It stands, on these layers: [L1] Matthew 1:20',
        scripture_line: '[L1] Matthew 1:20',
        side_action: 'answered it from earlier rounds (DR1)',
        judges_said_line: 'none',
        response_round: 'DR3',
        response_layers_round: 'DR1',
        response_quote: 'Matthew 1:20 in DR1',
        response_carries: 'DR1 carries it.',
      },
    ],
    reading_notes: ['READING AFTER ROUND 3: NOT COMPLETE.'],
  };
  const html = renderCard(sampleReport);
  assert.ok(html.includes('Bad Testimony Report'));
  assert.ok(!html.includes('<script>'), 'XSS must be HTML-escaped via esc()');
  assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
  // G2: DISPUTED heading, both readings, NO "What is wrong with it:" and NO "What the scripture shows:" on disputed item
  assert.ok(html.includes('>DISPUTED<'));
  assert.ok(!html.includes('What is wrong with it:'));
  assert.ok(!html.includes('What the scripture shows:'));
  assert.ok(html.includes('GLM 5.3 reading: GLM: circular'));
  assert.ok(html.includes('Luna 6 reading: Luna: unstated'));
  // G3: ANSWERED heading + side's answer + carries in app card
  assert.ok(html.includes('>ANSWERED<'));
  assert.ok(html.includes('Answer (DR3, layers from DR1): &ldquo;Matthew 1:20 in DR1&rdquo;'));
  assert.ok(html.includes('How its layers carry the line: DR1 carries it.'));
  assert.ok(html.includes('What the side did about it: NOT SHOWN'));
  assert.ok(html.includes('Reading notices:'));

  // G1 mid-run test via odPoll: after R2 shows open item; after R3 updates when answered
  liveReportReply = {
    enabled: true,
    heading: 'BAD TESTIMONY REPORT',
    items: [{ ...sampleReport.items[1], answered: false, second_line: 'What is wrong with it: It relies on a fact that no quoted verse states.', side_action: 'said nothing' }],
    reading_notes: [],
  };
  await odPoll();
  assert.ok(rpcCalls.some(c => c.action === 'odv1_live_report'), 'G1: odPoll must call odv1_live_report');
  assert.ok(lastListHtml.includes('Bad Testimony Report') && lastListHtml.includes('What is wrong with it:'), 'G1: odPoll renders live student report mid-run');

  liveReportReply = sampleReport;
  await odPoll();
  assert.ok(lastListHtml.includes('>ANSWERED<') && lastListHtml.includes('Answer (DR3, layers from DR1):'), 'G1: odPoll updates live card when side answers');

  // G1 completed test via odOpen reading odv1_by_id
  byIdReply = {
    id: '00000000-0000-0000-0000-000000000001',
    topic: 'Test topic',
    defender_engine: 'minimax4',
    challenger_engine: 'spark',
    judges: [],
    bad_testimony_student_report: sampleReport,
  };
  odOpen('00000000-0000-0000-0000-000000000001');
  await new Promise(r => setTimeout(r, 10));
  assert.ok(sheetEl.innerHTML.includes('Bad Testimony Report') && sheetEl.innerHTML.includes('>ANSWERED<'), 'G1: odOpen renders completed student report from odv1_by_id');
});

// ============================================================================
// T5: Agreed W4/W1 3-Point E-SYN Fix + G5 (Runs 69, 72, 77) -- 100% PORTABLE on clean git archive!
// ============================================================================
test('Slice (d) T5: W4/W1 3-point E-SYN fix + G5 handles Run 69/72/77 heading forms, resolves leading quote before -- referring to, raises cap past 20, and passes cleanly on a clean archive', () => {
  // 1) Portable embedded Run 69 form (`**Defender statements recorded**`, bullets `- Defender [CR2]: ...` + non-grant exclusions)
  const syn69Embedded = [
    '## 3. Agreements, Grants, Narrowings, and Withdrawals',
    '',
    '**Defender statements recorded**',
    '- Defender [CR2]: "I grant that ek names an origin, and it names the origin of what the verse calls spirit."',
    '- Defender [CR4]: "No link is narrowed or conceded."',
    '- Defender [CR4]: "I grant that the passive names Mary."',
    '',
    '**Challenger statements recorded**',
    '- Challenger [DR3]: "I grant that the line is reckoned by the father\'s house."',
    '- Challenger [DR4]: "I restore no dropped limb and contradict none of my grants."',
  ].join('\n');
  const rounds69Embedded = {
    CR1: '',
    CR2: 'I grant that ek names an origin, and it names the origin of what the verse calls spirit.',
    CR3: '',
    CR4: 'No link is narrowed or conceded.\nI grant that the passive names Mary.',
    DR1: '',
    DR2: '',
    DR3: "I grant that the line is reckoned by the father's house.",
    DR4: 'I restore no dropped limb and contradict none of my grants.',
  };
  const items69Emb = extractSynthesisGiveGroundClaims(syn69Embedded, rounds69Embedded);
  assert.equal(items69Emb.length, 3, `G5 Run 69 form must emit 3 real grants (skipping 2 non-grant bullets), got ${items69Emb.length}`);
  assert.equal(items69Emb.filter(x => x.side === 'DEFENDER').length, 2);
  assert.equal(items69Emb.filter(x => x.side === 'CHALLENGER').length, 1);
  for (const it of items69Emb) assert.notEqual(it.own_give_ground, '(none found)');

  // 2) Portable embedded Run 72 form (`### Defender` / `### Challenger` under `## 3. Agreements, Grants, Narrowings, and Withdrawals`)
  const syn72Embedded = [
    '## 3. Agreements, Grants, Narrowings, and Withdrawals',
    '',
    '### Defender',
    '- [CR2] "Granted: they are called husband and wife." -- on Matthew 1:19 and Matthew 1:20.',
    '- [CR2] "I grant that the not-knowing of verse 25 starts from the taking." -- on Matthew 1:25.',
    '',
    '### Challenger',
    '- [DR3] "The conception is future at Luke 1:31 and present by Luke 1:42, and the defender says so too." -- on Luke 1:31.',
  ].join('\n');
  const rounds72Embedded = {
    CR1: '',
    CR2: 'Granted: they are called husband and wife.\nI grant that the not-knowing of verse 25 starts from the taking.',
    CR3: '',
    CR4: '',
    DR1: '',
    DR2: '',
    DR3: 'The conception is future at Luke 1:31 and present by Luke 1:42, and the defender says so too.',
    DR4: '',
  };
  const items72Emb = extractSynthesisGiveGroundClaims(syn72Embedded, rounds72Embedded);
  assert.equal(items72Emb.length, 3, `G5 Run 72 form must emit 2 Defender + 1 Challenger items, got ${items72Emb.length}`);
  assert.equal(items72Emb.filter(x => x.side === 'DEFENDER').length, 2);
  assert.equal(items72Emb.filter(x => x.side === 'CHALLENGER').length, 1);
  for (const it of items72Emb) assert.notEqual(it.own_give_ground, '(none found)');

  // 3) Portable embedded Run 77 form (22 bullets > old 20 cap + "That is my point." anti-hijack + inner quotes)
  const syn77EmbeddedBullets = Array.from(
    { length: 17 },
    (_, i) => `- [CR2] "I grant Genesis 4:1 joins "knew" with "conceived" in point ${i + 1}." -- referring to Genesis 4:1, "And Adam knew Eve his wife; and she conceived, and bare Cain."`,
  );
  const syn77Embedded = [
    '**DEFENDER grants, narrowings, and withdrawals**',
    ...syn77EmbeddedBullets,
    '',
    '**CHALLENGER grants, narrowings, and withdrawals**',
    '- [DR2] "That is my point." -- referring to John 3:6, "That which is born of the flesh is flesh; and that which is born of the Spirit is spirit."',
    '- [DR2] "I grant Joseph is called husband in Matthew 1:19."',
    '- [DR3] "I grant Mary says thy father in Luke 2:48."',
    '- [DR3] "I narrow C2 to the narrative timing."',
    '- [DR4] "My grant on Matthew 1:25 stands."',
  ].join('\n');
  const rounds77Embedded = {
    CR1: '',
    CR2: Array.from(
      { length: 17 },
      (_, i) => `I grant Genesis 4:1 joins "knew" with "conceived" in point ${i + 1}.`,
    ).join('\n'),
    CR3: '',
    CR4: '',
    DR1: '',
    DR2: 'John 3:6 says "That which is born of the flesh is flesh; and that which is born of the Spirit is spirit."\nThat is my point.\nI grant Joseph is called husband in Matthew 1:19.',
    DR3: 'I grant Mary says thy father in Luke 2:48.\nI narrow C2 to the narrative timing.',
    DR4: 'My grant on Matthew 1:25 stands.',
  };
  const items77Emb = extractSynthesisGiveGroundClaims(syn77Embedded, rounds77Embedded);
  assert.equal(items77Emb.length, 22, 'Embedded Run 77 form must emit all 22 items (> old 20 cap)');
  const ptEmb = items77Emb.find(x => x.sentence.includes('"That is my point."'));
  assert.ok(ptEmb && ptEmb.own_give_ground.split('\n')[0].includes('That is my point.'), 'Short leading quote must NOT be hijacked by longer John 3:6 KJV quote');
  const gen41Emb = items77Emb.find(x => x.sentence.includes('joins "knew" with "conceived" in point 1.'));
  assert.ok(gen41Emb && gen41Emb.own_give_ground.includes('joins "knew" with "conceived" in point 1.'));

  // 4) Optional full local Run 69/72/77 verification when local inputs/ exist (visible skip on clean archive!)
  const syn77Path = path.join(LIVE_INPUTS_ROOT, 'inputs', 'ts77', 'synthesis.txt');
  const cp77Path = path.join(LIVE_INPUTS_ROOT, 'inputs', 'ts77', 'checkpoint.json');
  if (fs.existsSync(syn77Path) && fs.existsSync(cp77Path)) {
    const syn77 = fs.readFileSync(syn77Path, 'utf8');
    const raw77 = JSON.parse(fs.readFileSync(cp77Path, 'utf8')) as unknown;
    const obj77 = (Array.isArray(raw77) ? raw77[0] : raw77) as { checkpoint?: DebateCheckpoint } & DebateCheckpoint;
    const cp77 = obj77.checkpoint || obj77;

    const items77 = extractSynthesisGiveGroundClaims(syn77, cp77.rounds);
    assert.ok(items77.length >= 23, `Run 77 must emit >= 23 E-SYN items, got ${items77.length}`);
    const defBullets77 = items77.filter(x => x.side === 'DEFENDER' && x.sentence.includes('**DEFENDER grants, narrowings, and withdrawals**'));
    const chalBullets77 = items77.filter(x => x.side === 'CHALLENGER' && x.sentence.includes('**CHALLENGER grants, narrowings, and withdrawals**'));
    assert.equal(defBullets77.length, 16);
    assert.equal(chalBullets77.length, 5);
    const thatIsMyPoint = chalBullets77.find(x => x.sentence.includes('"That is my point."'));
    assert.ok(thatIsMyPoint && (thatIsMyPoint.own_give_ground.split('\n')[0] || '').includes('That is my point.'));
  } else {
    console.log('[SKIP] Slice (d) T5 optional local inputs/ts77 check skipped (not in clean archive); portable Run 69/72/77 fixtures passed.');
  }

  for (const runTag of ['ts69', 'ts72'] as const) {
    const p = path.join(LIVE_INPUTS_ROOT, 'inputs', runTag, 'checkpoint.json');
    if (fs.existsSync(p)) {
      const raw = JSON.parse(fs.readFileSync(p, 'utf8')) as unknown;
      const obj = (Array.isArray(raw) ? raw[0] : raw) as { checkpoint?: DebateCheckpoint } & DebateCheckpoint;
      const cp = obj.checkpoint || obj;
      const items = extractSynthesisGiveGroundClaims(cp.synthesis, cp.rounds);
      assert.ok(items.length >= 25, `G5 real ${runTag} must emit >= 25 items, got ${items.length}`);
      assert.equal(items.filter(x => x.own_give_ground === '(none found)').length, 0, `G5 real ${runTag} must have 0 (none found)`);
    }
  }

  // All 4 #5298 Guardrails + anti-hijack fabricated-quote test:
  const guardrailSyn = [
    '**DEFENDER grants, narrowings, and withdrawals**',
    '- NONE',
    '- No grants recorded.',
    '- [CR2] "I grant Genesis 4:1 stands." -- referring to Genesis 4:1, "And Adam knew Eve his wife; and she conceived, and bare Cain."',
    '- [CR2] "I grant Genesis 4:1 stands." -- referring to Genesis 4:1, "And Adam knew Eve his wife; and she conceived, and bare Cain."',
    '- [CR2] "I completely surrender my entire case today." -- referring to Genesis 4:1, "And Adam knew Eve his wife; and she conceived, and bare Cain."',
    '',
    '**CITED-WITH-FOOTING grants summary**',
    '- [CR2] "I grant Genesis 4:1 stands."',
    '',
    '**CHALLENGER made no concessions or withdrawals**',
    '- [DR2] "Challenger held every link."',
  ].join('\n');
  const guardrailRounds = {
    CR1: '',
    CR2: 'Genesis 4:1: "And Adam knew Eve his wife; and she conceived, and bare Cain."\nI grant Genesis 4:1 stands.',
    CR3: '',
    CR4: '',
    DR1: '',
    DR2: 'Challenger held every link.',
    DR3: '',
    DR4: '',
  };
  const gItems = extractSynthesisGiveGroundClaims(guardrailSyn, guardrailRounds);
  // Expect EXACTLY 2 items: 1 deduped real bullet + 1 fabricated bullet (NONE skipped, duplicate skipped, CITED-WITH-FOOTING excluded, negated heading excluded!)
  assert.equal(gItems.length, 2, `Guardrails must emit exactly 2 bullets (skip NONE, dedup repeat, exclude CITED-WITH-FOOTING & negated heading), got ${gItems.length}`);
  assert.ok(gItems[0].own_give_ground.includes('I grant Genesis 4:1 stands.'), 'real bullet matches CR2');
  // Anti-hijack on fabricated quote: trailing `-- referring to Genesis 4:1, "<KJV>"` must NOT match CR2 as if the fabricated words were found!
  const fabFirstLine = gItems[1].own_give_ground.split('\n')[0] || '';
  assert.ok(
    !fabFirstLine.includes('And Adam knew Eve his wife'),
    `Fabricated leading quote must NOT fall through to trailing KJV verse after -- referring to; got: ${fabFirstLine}`,
  );
});

// ============================================================================
// T6: Regression proofs for @grader #5329 DEFECT-SLICE-D-3, D-4, D-5, and D-6
// ============================================================================
test('Slice (d) T6: ANSWER_DISPUTED excluded from Judges Page (D-3), /v1/debate/status wires student report (D-4), D1 formatting clean (D-5), and >80 E-SYN cap warns explicitly (D-6)', async () => {
  // D-3 + D-5: Judges Page formatting & DISPUTED exclusion
  const cpBase = makeMinimalCheckpoint(undefined);
  const { kjvMap, lexiconMap } = buildCheckpointKjvAndLexiconMaps(cpBase);
  const pageState: BadTestimonyDashboardState = {
    enabled: true,
    zero_verdict_authority: true,
    prompts_status: 'READY',
    status: 'PART_A_ONLY',
    config: {
      ...DEFAULT_BAD_TESTIMONY_DASHBOARD_CONFIG,
      enabled: true,
      partAEnabled: true,
      readingsEnabled: true,
      acknowledgmentEnabled: true,
      concedeByCountEnabled: true,
      studentViewEnabled: true,
    },
    keystone_grants_entries: buildKeystoneVsGrantsEntries(cpBase.rounds),
    final_entries: [],
    sign_offs: [],
    missed_class1_candidates: [],
    backup_audit_flags: [],
    admin_sendback_decisions: [],
    admin_sendback_missed_class1_decisions: [],
    warnings: [],
    phase2_ledger: [
      makeEntry({
        num: 1,
        side: 'DEFENDER',
        round: 'CR2',
        link_id: null,
        quote: 'Defender unlinked not shown claim.',
        class: 'CLASS 2',
        status: 'NOT_SHOWN',
        count: 0,
      }),
      makeEntry({
        num: 2,
        side: 'DEFENDER',
        round: 'CR2',
        link_id: 'D1',
        quote: 'Defender layers shown claim.',
        class: 'CLASS 2',
        status: 'LAYERS_SHOWN',
        count: 1,
        response_round: 'CR3',
        response_quote: 'Matthew 1:20 and Romans 1:3',
      }),
      makeEntry({
        num: 3,
        side: 'CHALLENGER',
        round: 'DR2',
        link_id: 'C1',
        quote: 'Challenger answer disputed claim.',
        class: 'CLASS 4',
        status: 'DISPUTED',
        dispute_kind: 'ANSWER_DISPUTED',
        count: 0,
        glm_reading: 'GLM: ANSWERED',
        luna_reading: 'Luna: NONE',
      }),
      makeEntry({
        num: 4,
        side: 'CHALLENGER',
        round: 'DR2',
        link_id: 'C1',
        quote: 'Challenger entry mismatch claim.',
        class: 'CLASS 1',
        status: 'DISPUTED',
        dispute_kind: 'ENTRY_MISMATCH',
        count: 0,
        glm_reading: 'GLM: CLASS 1',
        luna_reading: 'Luna: CLASS 2',
      }),
      makeEntry({
        num: 5,
        side: 'DEFENDER',
        round: 'CR2',
        link_id: null,
        quote: 'Defender unlinked open claim.',
        class: 'CLASS 2',
        status: 'OPEN',
        count: 1,
      }),
    ],
  };

  const judgesPage = formatDashboardPartABlock(pageState, 'judge', kjvMap, lexiconMap);
  const pageItems = collectPageNumberedItems(pageState);

  // D-3: NEITHER ANSWER_DISPUTED nor ENTRY_MISMATCH may appear on Judges Page or required acks
  assert.ok(!judgesPage.includes('Challenger answer disputed claim.'), 'DEFECT-SLICE-D-3: ANSWER_DISPUTED must NOT appear on Judges Page');
  assert.ok(!judgesPage.includes('Challenger entry mismatch claim.'), 'DEFECT-SLICE-D-3: ENTRY_MISMATCH must NOT appear on Judges Page');
  assert.ok(
    !pageItems.required_for_judges.some(it => it.text.includes('disputed claim') || it.text.includes('mismatch claim')),
    'DEFECT-SLICE-D-3: DISPUTED entries must NOT be required judge ack items',
  );

  // D-5: clean D1 labels (LAYERS SHOWN, NO LINK, counts nothing without duplicate (NOT SHOWN))
  assert.ok(judgesPage.includes('NO LINK'), 'DEFECT-SLICE-D-5: null link_id must render as NO LINK');
  assert.ok(!judgesPage.includes('LINK UNLINKED'), 'DEFECT-SLICE-D-5: must NOT print LINK UNLINKED');
  // Wall 18839: a line questioned after the last round is left off the page (it was printed as NOT SHOWN | counts nothing).
  assert.ok(!judgesPage.includes('Defender unlinked not shown claim.') && !judgesPage.includes('counts nothing'), 'NOT_SHOWN must NOT appear on Judges Page');
  assert.ok(!judgesPage.includes('counts nothing (NOT SHOWN)'), 'DEFECT-SLICE-D-5: must NOT duplicate (NOT SHOWN)');
  assert.ok(judgesPage.includes('LAYERS SHOWN in [CR3]'), 'DEFECT-SLICE-D-5: LAYERS_SHOWN must render as LAYERS SHOWN');
  assert.ok(!judgesPage.includes('LAYERS_SHOWN'), 'DEFECT-SLICE-D-5: raw underscore LAYERS_SHOWN must NOT appear on Judges Page');

  // D-4: /v1/debate/status via handleRequest omits bad_testimony_student_report when OFF and populates it when ON
  const cpStatusOff = makeMinimalCheckpoint({
    ...pageState,
    config: { ...pageState.config, studentViewEnabled: false },
  });
  const cpStatusOn = makeMinimalCheckpoint(pageState);
  const makeStatusTransport = (cp: DebateCheckpoint): OrchestratorTransports =>
    ({
      checkpoints: {
        load: async () => cp,
        save: async () => {},
      },
    }) as unknown as OrchestratorTransports;

  const resOff = await handleRequest(
    new Request('https://example.test/v1/debate/status?run_token=ODV1-slice-d-test', { method: 'GET' }),
    { allowUnauthenticated: true, transports: makeStatusTransport(cpStatusOff) },
  );
  assert.equal(resOff.status, 200);
  const bodyOff = (await resOff.json()) as Record<string, unknown>;
  assert.equal(
    'bad_testimony_student_report' in bodyOff,
    false,
    'DEFECT-SLICE-D-4: /v1/debate/status must omit bad_testimony_student_report when studentViewEnabled is OFF',
  );

  const resOn = await handleRequest(
    new Request('https://example.test/v1/debate/status?run_token=ODV1-slice-d-test', { method: 'GET' }),
    { allowUnauthenticated: true, transports: makeStatusTransport(cpStatusOn) },
  );
  assert.equal(resOn.status, 200);
  const bodyOn = (await resOn.json()) as { bad_testimony_student_report?: { enabled?: boolean; items?: unknown[] } };
  assert.equal(bodyOn.bad_testimony_student_report?.enabled, true, 'DEFECT-SLICE-D-4: /v1/debate/status must include bad_testimony_student_report when ON');
  assert.equal(bodyOn.bad_testimony_student_report?.items?.length, 5);

  // D-6: >80 E-SYN claims reports exact truncatedCount and logs explicit console.warn (no silent drop!)
  const bullets85 = Array.from({ length: 85 }, (_, i) => `- [CR2] "I grant point number ${i + 1} stands in this debate."`).join('\n');
  const syn85 = `**DEFENDER grants, narrowings, and withdrawals**\n${bullets85}`;
  const rounds85 = {
    CR1: '',
    CR2: Array.from({ length: 85 }, (_, i) => `I grant point number ${i + 1} stands in this debate.`).join('\n'),
    CR3: '',
    CR4: '',
    DR1: '',
    DR2: '',
    DR3: '',
    DR4: '',
  };
  const warned: string[] = [];
  const origWarn = console.warn;
  console.warn = (...args: unknown[]) => {
    warned.push(args.map(String).join(' '));
  };
  try {
    const meta85 = extractSynthesisGiveGroundClaimsWithMeta(syn85, rounds85);
    assert.equal(meta85.cap, 80);
    assert.equal(meta85.items.length, 80, 'DEFECT-SLICE-D-6: caps emitted items at 80');
    assert.equal(meta85.truncatedCount, 5, 'DEFECT-SLICE-D-6: counts all 5 claims above cap explicitly');
    assert.ok(
      warned.some(w => w.includes('[E-SYN CAP]') && w.includes('truncatedCount=5')),
      'DEFECT-SLICE-D-6: must emit explicit console.warn on cap truncation',
    );
  } finally {
    console.warn = origWarn;
  }
});

// ============================================================================
// T7: WALL-16963 B1 (reviewer send-backs & transcript), B2 (plain-English V3/A4), & G1 SQL migration
// ============================================================================
test('Slice (d) T7: B1 reviewer answers checked/sent back once/printed whole, B2 zero code terms in fault reasons, and G1 SQL migration structure', async () => {
  // B2: zero internal code tokens in plain-English fault reasons
  const sampleAck = validateJudgeAcknowledgment(
    [
      {
        num: 1,
        against: 'YES',
        line: '[CR2] "Defender circular claim in round 2."',
        ground: 'NONE STATED',
        layers: { l1: 'Matthew 1:20', l2: 'NOT LAID', l3: 'Luke 1:35', l4: 'x'.repeat(245) },
      },
    ],
    {
      enabled: true,
      zero_verdict_authority: true,
      prompts_status: 'READY' as unknown as BadTestimonyDashboardState['prompts_status'],
      status: 'PART_A_ONLY',
      config: { ...DEFAULT_BAD_TESTIMONY_DASHBOARD_CONFIG, enabled: true, partAEnabled: true, acknowledgmentEnabled: true },
      keystone_grants_entries: [],
      final_entries: [],
      sign_offs: [],
      missed_class1_candidates: [],
      backup_audit_flags: [],
      admin_sendback_decisions: [],
      admin_sendback_missed_class1_decisions: [],
      warnings: [],
      phase2_ledger: [makeEntry({ num: 1, status: 'OPEN', count: 1 })],
    } as unknown as BadTestimonyDashboardState,
    undefined,
    [1],
  );
  assert.equal(sampleAck.valid, false);
  for (const d of sampleAck.defects) {
    assert.ok(!/layers\.l[1-4]|concede_answers|statement_answers|dashboard_acknowledgment|same_test|passed_over|\bchars\b/i.test(d.reason), `B2: code term leaked in ack defect: ${d.reason}`);
  }
  const sampleConcede = validateConcedeAnswersVsAcknowledgment(
    [{ id: 'D1', answer: 'OVERRIDE', lines: [], layers: { l1: '', l2: '', l3: '', l4: 'short' } }],
    null,
    [{ side: 'DEFENDER', id: 'D1', source: 'COUNT', line_nums: [1] }],
    [makeEntry()],
    null,
    'central_enforcer',
  );
  assert.equal(sampleConcede.valid, false);
  for (const d of sampleConcede.defects) {
    assert.ok(!/concede_answers|layers\.l[1-4]|l1\.\.l4|>=2|<=130/i.test(d.reason), `B2: code term leaked in concede defect: ${d.reason}`);
  }
  const cleaned = toPlainEnglishV3Fault('L4_TOO_LONG', 'Line 3: layers.l4 is 145 chars in concede_answers entry for same_test.why');
  assert.ok(!/layers\.l4|concede_answers|same_test\.why|\bchars\b/i.test(cleaned), `B2: toPlainEnglishV3Fault must scrub all code terms, got: ${cleaned}`);

  // B1: Central Enforcer & Final Oversight answers printed whole in transcript when switches ON (0-byte diff when OFF)
  const b1DashBase: BadTestimonyDashboardState = {
    enabled: true,
    zero_verdict_authority: true,
    prompts_status: 'PART_A_APPROVED_PART_B_PENDING',
    status: 'PART_A_ONLY',
    config: {
      ...DEFAULT_BAD_TESTIMONY_DASHBOARD_CONFIG,
      enabled: true,
      partAEnabled: true,
      acknowledgmentEnabled: false,
      concedeByCountEnabled: false,
    },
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
    phase2_central_concede_answers: [
      {
        id: 'D1',
        answer: 'AGREE',
        lines: ['[CR2] "Defender circular claim in round 2."'],
        layers: { l1: 'Matthew 1:20', l2: 'NOT LAID', l3: 'Luke 1:35', l4: 'Both counts stand.' },
      },
    ],
    phase2_oversight_ack: [{ num: 1, against: 'YES', reason: 'Confirmed against Defender.' }],
    phase2_oversight_concede_answers: [
      {
        id: 'D1',
        answer: 'AGREE',
        lines: ['[CR2] "Defender circular claim in round 2."'],
        layers: { l1: 'Matthew 1:20', l2: 'NOT LAID', l3: 'Luke 1:35', l4: 'Oversight agrees.' },
      },
    ],
    phase2_oversight_ack_missing: [2],
    completed_at: null,
  };
  const dashOffTxt = renderBadTestimonyDashboardTranscriptSection(b1DashBase);
  assert.ok(!dashOffTxt.includes('Central Enforcer Concede Answers'), 'B1: reviewer answers must NOT print when switches OFF');
  assert.ok(!dashOffTxt.includes('Final Oversight Acknowledgment & Concede Answers'), 'B1: oversight answers must NOT print when switches OFF');

  const dashOnTxt = renderBadTestimonyDashboardTranscriptSection({
    ...b1DashBase,
    config: { ...b1DashBase.config, acknowledgmentEnabled: true, concedeByCountEnabled: true },
  });
  assert.ok(dashOnTxt.includes('### Central Enforcer Concede Answers') && dashOnTxt.includes('LINK D1: AGREE'), 'B1: Central Enforcer concede answers printed whole');
  assert.ok(dashOnTxt.includes('### Final Oversight Acknowledgment & Concede Answers') && dashOnTxt.includes('DID NOT ACKNOWLEDGE (final_oversight): lines 2'), 'B1: Final Oversight ack + concede answers printed whole');

  // B1 live stage check: Central Enforcer missing concede_answers triggers 1x send-back in its own form & merges answer
  const ceStages: string[] = [];
  const ceCp = makeMinimalCheckpoint({
    ...b1DashBase,
    config: { ...b1DashBase.config, acknowledgmentEnabled: true, concedeByCountEnabled: true },
    phase2_entered_conceded: [{ side: 'DEFENDER', id: 'D1', source: 'COUNT', line_nums: [1] }],
    phase2_central_concede_answers: undefined,
    phase2_oversight_ack: undefined,
    phase2_oversight_concede_answers: undefined,
    phase2_oversight_ack_missing: undefined,
  });
  ceCp.canonical_checklist = {
    defender_links: [{ id: 'D1', side: 'DEFENDER', claim: 'Defender claim D1', is_keystone: true }],
    challenger_links: [{ id: 'C1', side: 'CHALLENGER', claim: 'Challenger claim C1', is_keystone: false }],
    answer_checks: [],
    collisions: [],
  } as unknown as DebateCheckpoint['canonical_checklist'];
  ceCp.seats = {
    ...ceCp.seats,
    enforcer: { seat: 'gemini_enf', fam: 'google', api_model: 'gemini-3-flash' },
    judges: [{ seat: 'grok', fam: 'xai', api_model: 'grok-4.7' }],
    alternates: [],
    panel_expected: ['grok'],
  } as unknown as DebateCheckpoint['seats'];
  ceCp.panel_judgments = [
    {
      seat: 'grok',
      role: 'panel',
      api_model: 'grok-4.7',
      raw_text: 'RESULT: DEFENDER WINS',
      framework_verdict: 'HELD',
      defense_standing: 'SELF-SUPPORTED',
      challenge_standing: 'COLLAPSED',
      verdict_ledger: {
        links: [{ id: 'D1', side: 'DEFENDER', status: 'STANDS', reason: 'r' }],
        answer_checks: [],
        collisions: [],
      },
    } as unknown as JudgeSeatOutcome,
  ];
  const ceTransport: OrchestratorTransports = {
    llm: {
      call: async req => {
        ceStages.push(req.stage);
        if (req.stage === 'WAVE_BJ_CENTRAL_ENFORCER') {
          return {
            text: JSON.stringify({ items: [], concede_answers: [] }),
            usage: { input_tokens: 10, output_tokens: 10, cache_read_tokens: 0, cache_write_tokens: 0 },
            elapsed_ms: 5,
            model: req.model,
            finish_reason: 'stop',
          };
        }
        return {
          text: JSON.stringify({
            concede_answers: [
              {
                id: 'LINK D1',
                answer: 'AGREE',
                lines: ['[CR2] "Defender circular claim in round 2."'],
                layers: { l1: 'Matthew 1:20', l2: 'NOT LAID', l3: 'Luke 1:35', l4: 'Entered conceded stands.' },
              },
            ],
          }),
          usage: { input_tokens: 10, output_tokens: 10, cache_read_tokens: 0, cache_write_tokens: 0 },
          elapsed_ms: 5,
          model: req.model,
          finish_reason: 'stop',
        };
      },
    },
  } as unknown as OrchestratorTransports;
  const afterCe = await stageEnforcers(ceCp, ceTransport);
  assert.ok(ceStages.includes('WAVE_BJ_CENTRAL_ENFORCER_CONCEDE_SENDBACK'), 'B1: Central Enforcer missing concede_answers must trigger 1x send-back');
  assert.equal(afterCe.bad_testimony_dashboard?.phase2_central_concede_answers?.length, 1, 'B1: merged Central Enforcer concede answer persisted');
  assert.equal(afterCe.bad_testimony_dashboard?.phase2_central_concede_answers?.[0].id, 'D1', 'DEFECT-FINAL-3: "LINK D1" normalized to "D1"');
  assert.equal(afterCe.bad_testimony_dashboard?.phase2_central_concede_answers?.[0].answer, 'AGREE');
  assert.deepEqual(afterCe.bad_testimony_dashboard?.phase2_central_concede_missing || [], [], 'DEFECT-FINAL-3: normalized LINK D1 clears missing concede');

  // B1 live stage check + WALL-16965 L1 check: Final Oversight missing dashboard_acknowledgment & concede_answers
  // triggers 1x send-back & merges both; AND judge with phase2_call1_sendback_pass=0 renders NOT REACHED
  // while judge with phase2_call1_sendback_pass=2 renders DID NOT ACKNOWLEDGE!
  const ovStages: string[] = [];
  const ovCp = makeMinimalCheckpoint({
    ...b1DashBase,
    config: { ...b1DashBase.config, acknowledgmentEnabled: true, concedeByCountEnabled: true },
    phase2_ledger: [makeEntry({ num: 1, status: 'OPEN', count: 1 })],
    phase2_entered_conceded: [{ side: 'DEFENDER', id: 'D1', source: 'COUNT', line_nums: [1] }],
    phase2_judge_acknowledgments: {
      grok: [{ num: 1, against: 'YES', line: '[CR2] "Defender circular claim in round 2."', ground: 'NONE STATED', layers: { l1: 'Matthew 1:20', l2: 'NOT LAID', l3: 'Luke 1:35', l4: 'Circular.' } }],
      qwen: [{ num: 1, against: 'NO', line: '[CR2] "Defender circular claim in round 2."', ground: 'NONE STATED', layers: { l1: 'Matthew 1:20', l2: 'NOT LAID', l3: 'Luke 1:35', l4: 'Not circular.' } }],
    },
    phase2_judge_ack_missing: {
      grok: [2],
      qwen: [2],
    },
    phase2_central_concede_answers: undefined,
    phase2_oversight_ack: undefined,
    phase2_oversight_concede_answers: undefined,
    phase2_oversight_ack_missing: undefined,
  });
  ovCp.stage_cursor = 'SENDBACK_REREAD_GATE' as DebateCheckpoint['stage_cursor'];
  ovCp.wave_bj_phase = 'RECON_DONE';
  ovCp.canonical_checklist = {
    defender_links: [{ id: 'D1', side: 'DEFENDER', claim: 'Defender claim D1', is_keystone: true }],
    challenger_links: [{ id: 'C1', side: 'CHALLENGER', claim: 'Challenger claim C1', is_keystone: false }],
    answer_checks: [],
    collisions: [],
  } as unknown as DebateCheckpoint['canonical_checklist'];
  ovCp.seats = {
    ...ovCp.seats,
    enforcer: { seat: 'gemini_enf', fam: 'google', api_model: 'gemini-3-flash' },
    enforcer2: { seat: 'opus_ov', fam: 'anthropic', api_model: 'claude-opus-4-6' },
    judges: [
      { seat: 'grok', fam: 'xai', api_model: 'grok-4.7' },
      { seat: 'qwen', fam: 'alibaba', api_model: 'qwen-4-max' },
    ],
    alternates: [],
    panel_expected: ['grok', 'qwen'],
  } as unknown as DebateCheckpoint['seats'];
  ovCp.panel_judgments = [
    {
      seat: 'grok',
      role: 'panel',
      api_model: 'grok-4.7',
      raw_text: 'RESULT: DEFENDER WINS',
      framework_verdict: 'HELD',
      defense_standing: 'SELF-SUPPORTED',
      challenge_standing: 'COLLAPSED',
      phase2_call1_sendback_pass: 0,
      verdict_ledger: { links: [{ id: 'D1', side: 'DEFENDER', status: 'CONCEDED', reason: 'r' }], answer_checks: [], collisions: [] },
    } as unknown as JudgeSeatOutcome,
    {
      seat: 'qwen',
      role: 'panel',
      api_model: 'qwen-4-max',
      raw_text: 'RESULT: DEFENDER WINS',
      framework_verdict: 'HELD',
      defense_standing: 'SELF-SUPPORTED',
      challenge_standing: 'COLLAPSED',
      phase2_call1_sendback_pass: 2,
      verdict_ledger: { links: [{ id: 'D1', side: 'DEFENDER', status: 'CONCEDED', reason: 'r' }], answer_checks: [], collisions: [] },
    } as unknown as JudgeSeatOutcome,
  ];
  const ovTransport: OrchestratorTransports = {
    llm: {
      call: async req => {
        ovStages.push(req.stage);
        if (req.stage === 'WAVE_BJ_OVERSIGHT_FINAL') {
          return {
            text: JSON.stringify({ decisions: [], dashboard_acknowledgment: [], concede_answers: [] }),
            usage: { input_tokens: 10, output_tokens: 10, cache_read_tokens: 0, cache_write_tokens: 0 },
            elapsed_ms: 5,
            model: req.model,
            finish_reason: 'stop',
          };
        }
        return {
          text: JSON.stringify({
            dashboard_acknowledgment: [
              {
                num: 1,
                against: 'YES',
                line: '[CR2] "Defender circular claim in round 2."',
                ground: 'NONE STATED',
                layers: { l1: 'Matthew 1:20', l2: 'NOT LAID', l3: 'Luke 1:35', l4: 'Oversight confirms.' },
              },
            ],
            concede_answers: [
              {
                id: 'D1',
                answer: 'AGREE',
                lines: ['[CR2] "Defender circular claim in round 2."'],
                layers: { l1: 'Matthew 1:20', l2: 'NOT LAID', l3: 'Luke 1:35', l4: 'Oversight agrees.' },
              },
            ],
          }),
          usage: { input_tokens: 10, output_tokens: 10, cache_read_tokens: 0, cache_write_tokens: 0 },
          elapsed_ms: 5,
          model: req.model,
          finish_reason: 'stop',
        };
      },
    },
  } as unknown as OrchestratorTransports;
  const afterOv = await stageSendbackRereadGate(ovCp, ovTransport);
  assert.ok(ovStages.includes('WAVE_BJ_OVERSIGHT_FINAL_PHASE2_SENDBACK'), 'B1: Final Oversight missing ack/concede must trigger 1x send-back');
  assert.equal(afterOv.bad_testimony_dashboard?.phase2_oversight_ack?.length, 1, 'B1: merged Final Oversight ack persisted');
  assert.equal(afterOv.bad_testimony_dashboard?.phase2_oversight_concede_answers?.length, 1, 'B1: merged Final Oversight concede answer persisted');
  const grokRendered = afterOv.panel_judgments.find(j => j.seat === 'grok')?.raw_text || '';
  const qwenRendered = afterOv.panel_judgments.find(j => j.seat === 'qwen')?.raw_text || '';
  assert.ok(
    grokRendered.includes('NOT REACHED (Grok 4.7): lines 2') && !grokRendered.includes('DID NOT ACKNOWLEDGE (Grok 4.7)'),
    'WALL-16965 L1: judge with phase2_call1_sendback_pass=0 must print NOT REACHED with missing numbers',
  );
  assert.ok(
    qwenRendered.includes('DID NOT ACKNOWLEDGE (qwen): lines 2') && !qwenRendered.includes('NOT REACHED (qwen)'),
    'WALL-16965 L1: judge with phase2_call1_sendback_pass=2 must keep DID NOT ACKNOWLEDGE with missing numbers',
  );

  // G1 SQL migration verification (zero DROP statements, exact functions & grants)
  const sqlPath = path.join(REPO_ROOT, 'supabase', 'migrations', '20261223_phase2_student_report_rpc.sql');
  assert.ok(fs.existsSync(sqlPath), 'G1 SQL migration must exist');
  const sqlText = fs.readFileSync(sqlPath, 'utf8');
  assert.ok(!/\bDROP\s+(?:FUNCTION|TRIGGER|TABLE|VIEW)\b/i.test(sqlText), 'Entry 36: SQL migration must contain ZERO DROP statements');
  assert.ok(sqlText.includes('CREATE OR REPLACE FUNCTION public.dash_odv1_by_id'), 'G1: updates dash_odv1_by_id');
  assert.ok(sqlText.includes("as bad_testimony_student_report"), 'G1: exposes bad_testimony_student_report from checkpoint');
  assert.ok(sqlText.includes('CREATE OR REPLACE FUNCTION public.dash_odv1_live_report'), 'G1: defines dash_odv1_live_report');
  assert.ok(sqlText.includes("WHEN 'odv1_live_report' THEN dash_odv1_live_report"), 'G1: wires odv1_live_report in dash_api');
  assert.ok(sqlText.includes('REVOKE ALL ON FUNCTION public.dash_odv1_live_report(text) FROM PUBLIC, anon, authenticated;'), 'G1: revokes public/anon/authenticated execute');
  assert.ok(sqlText.includes('GRANT EXECUTE ON FUNCTION public.dash_odv1_live_report(text) TO service_role, postgres;'), 'G1: grants execute to service_role, postgres');

  // DEFECT-FINAL-1 (G4): Blank-line-separated Run 77 CR2-style block (**[L1]**\n\n**[L2]**\n\n**[L3]**\n- ...)
  const cr2BlankLineRounds: Record<string, string> = {
    CR2: [
      '### LINK D1: UNRELATED OPENING BLOCK',
      '',
      '**[L1]**',
      'Genesis 1:1: "In the beginning God created the heaven and the earth."',
      '',
      '**[L4]**',
      'Unrelated opening conclusion.',
      '',
      '### LINK D3: COMING TOGETHER',
      '',
      '**[L1]**',
      'Matthew 1:18: "before they came together, she was found with child of the Holy Ghost."',
      '',
      '**[L2]**',
      'synerchomai (G4905) carries convening in thirty of thirty-two New Testament verses.',
      '',
      '**[L3]**',
      '- Luke 1:27: "To a virgin espoused to a man whose name was Joseph, of the house of David."',
      '- Luke 1:38: "And Mary said, Behold the handmaid of the Lord; be it unto me according to thy word."',
      '',
      '**[L4]**',
      'Therefore the verse names household union rather than denial of the father.',
      '',
      '### LINK D4: NEXT BLOCK',
      '',
      '**[L1]**',
      'John 1:1: "In the beginning was the Word."',
    ].join('\n'),
  };
  const g4Kjv = new Map<string, string>([
    ['matthew 1:18', 'Now the birth of Jesus Christ was on this wise: When as his mother Mary was espoused to Joseph, before they came together, she was found with child of the Holy Ghost.'],
    ['luke 1:27', 'To a virgin espoused to a man whose name was Joseph, of the house of David; and the virgin\'s name was Mary.'],
    ['luke 1:38', 'And Mary said, Behold the handmaid of the Lord; be it unto me according to thy word. And the angel departed from her.'],
  ]);
  const g4Lex = new Map<string, string>([
    ['G4905', 'synerchomai: to convene, depart in company with, associate with'],
  ]);
  const g4EntryFromL4 = makeEntry({
    num: 7,
    side: 'DEFENDER',
    link_id: 'D3',
    status: 'ANSWERED',
    response_round: 'CR2',
    response_layers_round: 'CR2',
    response_quote: 'Therefore the verse names household union rather than denial of the father.',
    response_carries: 'Household union stands on Matthew 1:18.',
  });
  const g4Dash: BadTestimonyDashboardState = {
    ...b1DashBase,
    config: { ...b1DashBase.config, readingsEnabled: true, pageEnabled: true, studentViewEnabled: true },
    phase2_ledger: [g4EntryFromL4],
  };
  const g4Student = buildStudentBadTestimonyReportJson(g4Dash, undefined, cr2BlankLineRounds, g4Kjv, g4Lex);
  const g4Layers = g4Student?.items[0]?.scripture_line || '';
  const g4DashTx = renderBadTestimonyDashboardTranscriptSection(g4Dash, undefined, cr2BlankLineRounds, g4Kjv, g4Lex);
  assert.ok(g4Layers.includes('Matthew 1:18') && g4DashTx.includes('Matthew 1:18'), 'DEFECT-FINAL-1: G4 walks backward from [L4] to [L1] across blank lines');
  assert.ok(g4Layers.includes('synerchomai') && !g4Layers.includes('[L2] NOT LAID'), 'DEFECT-FINAL-1: G4 extracts and hydrates blank-line-separated [L2] G4905');
  assert.ok(
    g4Layers.includes('Luke 1:27') && g4Layers.includes('Luke 1:38') && !g4Layers.includes('[L3] NOT LAID'),
    'DEFECT-FINAL-1: G4 extracts multi-line bulleted [L3] verses across blank lines',
  );
  assert.ok(!g4Layers.includes('Genesis 1:1') && !g4Layers.includes('John 1:1'), 'DEFECT-FINAL-1: G4 stops cleanly at adjacent section boundaries');

  // DEFECT-FINAL-2 (B2): applyJudgeOversightAnswers uses clean plain English (0 raw field names)
  const ovVal = applyJudgeOversightAnswers(
    {
      links: [{ id: 'D1', side: 'DEFENDER', status: 'STANDS', reason: 'r' }],
      answer_checks: [],
      collisions: [{ id: 'COL1', side: 'DEFENDER', target_link: 'D1', grade: 'STANDS', reason: 'r' }],
    },
    [
      { item_id: 'D1', kind: 'link', finding: 'f', oversight_verdict: 'VETO', oversight_reason: 'r' },
      { item_id: 'COL1', kind: 'collision', finding: 'f', oversight_verdict: 'VETO', oversight_reason: 'r' },
    ],
    [
      { item_id: 'D1', answer: 'KEPT', words: 'kept', layers: { l1: 'Matthew 1:20', l4: 'only one lower layer' } },
      {
        item_id: 'COL1',
        answer: 'CORRECTED',
        grade: 'DEFENDER_LINK_BROKEN',
        words: 'fixed',
        layers: { l1: 'Matthew 1:20', l2: 'NOT LAID', l3: 'Luke 1:35', l4: 'two lower layers' },
      },
    ],
  );
  assert.equal(ovVal.form_invalid_items.length, 2, 'DEFECT-FINAL-2: both invalid oversight answers flagged');
  for (const fi of ovVal.form_invalid_items) {
    assert.ok(
      !/\b(?:layers\.l[1-4]|pressed_verse|quoted_answer|why_not_fit|statement_answers|concede_answers)\b/i.test(fi.reason),
      `DEFECT-FINAL-2: Oversight answer fault must not leak code field names: ${fi.reason}`,
    );
  }

  // DEFECT-FINAL-3: odv1.js odPoll tab-switch guard prevents overwriting listHTML after switching away from odv1
  const odv1JsPath = path.join(REPO_ROOT, 'vercel-dashboard', 'public', 'odv1.js');
  const odv1Src = fs.readFileSync(odv1JsPath, 'utf8');
  const tabPollMatch = odv1Src.match(/function odPoll\([\s\S]*?\n\}/);
  const tabCardMatch = odv1Src.match(/function renderBadTestimonyStudentReportCard\([\s\S]*?\n\}/);
  assert.ok(tabPollMatch && tabCardMatch, 'DEFECT-FINAL-3: odPoll and renderBadTestimonyStudentReportCard must exist in odv1.js');
  let resolveLiveReport: ((v: unknown) => void) | null = null;
  const tabWrites: string[] = [];
  const tabSandbox: Record<string, unknown> = {
    cur: 'odv1',
    window: { __odtok: 'ODV1-tab-test', __odn: 0, __odreq: 1 },
    document: { getElementById: () => null },
    esc: (s: unknown) => String(s ?? ''),
    odStop: () => {},
    odBtn: () => {},
    odOpen: () => {},
    loadOdv1List: () => {},
    showErr: () => {},
    listHTML: (h: string) => {
      tabWrites.push(h);
    },
    rpc: (name: string) => {
      if (name === 'odv1_debates') return Promise.resolve([]);
      if (name === 'odv1_live_report') {
        return new Promise(res => {
          resolveLiveReport = res;
        });
      }
      return Promise.resolve(null);
    },
  };
  vm.createContext(tabSandbox);
  vm.runInContext(`${tabCardMatch![0]}\n${tabPollMatch![0]}`, tabSandbox);
  const pollPromise = (tabSandbox.odPoll as () => Promise<unknown>)();
  await new Promise(r => setImmediate(r));
  tabSandbox.cur = 'queue';
  if (resolveLiveReport) (resolveLiveReport as (v: unknown) => void)({ enabled: true, items: [], reading_notes: [] });
  await pollPromise;
  assert.equal(tabWrites.length, 0, 'DEFECT-FINAL-3: odPoll must NOT overwrite listHTML when user switched tabs while odv1_live_report was in flight');
});
