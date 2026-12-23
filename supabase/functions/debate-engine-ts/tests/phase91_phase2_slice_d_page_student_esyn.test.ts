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
  type BadTestimonyClaimCard,
  type BadTestimonyDashboardState,
  type BadTestimonyEntry,
  type Phase2LedgerEntry,
} from '../core/bad_testimony_dashboard.ts';
import { handleRequest } from '../index.ts';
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

const REPO_ROOT = path.resolve(import.meta.dirname, '..', '..', '..', '..');
const LIVE_INPUTS_ROOT = fs.existsSync(path.join(REPO_ROOT, 'inputs', 'ts77', 'synthesis.txt'))
  ? REPO_ROOT
  : 'c:/Users/ericm/My Drive/Claude.ai/Debate_Engine';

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
      DR1: 'DECLARED CHAIN:\nC1: No man begat Christ.',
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
    ['P1', PHASE2_READER_P1_PROMPT, '258df02bc371d363c89980624ed1fe65'],
    ['P2', PHASE2_BACKUP_P2_PROMPT, '7d444b4e8889fbdcf3a065642bd3576e'],
    ['P3', PHASE2_SENDBACK_P3_PROMPT, '2e728672af846d695980d3c99988cad5'],
    ['P4', PHASE2_KEYSTONE_P4_PROMPT, '45355e45247ed69e41fa237f93c4f716'],
    ['P5', PHASE2_RESPONSE_P5_PROMPT, '4e6b38e7f3276f16894f4807c48622b6'],
    ['D4_READERS_HEADER', PHASE2_D4_READERS_HEADER, '77d2f35e672e7c7818febf6101e6382c'],
    ['D5_READER_FAIL', PHASE2_D5_READER_FAIL_TEMPLATE, '6fc6396b52a0b8a20bf0782f6e18bd85'],
    // Slice (b) -- 22
    ['A1', PHASE2_A1_ACKNOWLEDGMENT_RULE, '92acae043f19c0bcba065608f43036d8'],
    ['A2_QUESTION', PHASE2_A2_QUESTION, 'a2b342138f93e583b29efaa699931e30'],
    ['A2_REASON_NEW', PHASE2_A2_REASON_NEW, 'b34c2c488436e348b0f82bce2515951b'],
    ['A3_COMPACTNESS_NEW', PHASE2_A3_COMPACTNESS_NEW, '9f7f95e746a4ae7b31806ae7cd5e1708'],
    ['A4_SEND_BACK_TAIL', PHASE2_A4_SEND_BACK_TAIL, 'aea79d3fade7fc252584f2f688ec5c5b'],
    ['A5_RECORD_NOTE', PHASE2_A5_RECORD_NOTE, '16fe7fee9d53415bb639ec803df6caf8'],
    ['S1', PHASE2_S1_STATEMENT_ADDITION, '4dfdd545144f74242c97f4d151243ba2'],
    ['S2_LAST_SENTENCE_NEW', PHASE2_S2_LAST_SENTENCE_NEW, '80e53de506e2196d9ed7a095e8cd9a84'],
    ['S3_SEALED_ECHO', PHASE2_S3_SEALED_ECHO, '2394429eb44239f44684c52f978a729f'],
    ['S4', PHASE2_S4_STATEMENT_ANSWERS_RULE, '5e64e23af234bc68fccda62d36145637'],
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
  assert.ok(transcriptDash.includes('**GLM reading:**'), 'Transcript Dashboard must show GLM reading on DISPUTED');
  assert.ok(transcriptDash.includes('**Luna reading:**'), 'Transcript Dashboard must show Luna reading on DISPUTED');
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
    // #2: CLASS 2 ANSWERED -> names NO fault and displays ONLY winning answer layers (never card.establishment)!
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
      response_quote: 'Matthew 1:20 (G1080) and Luke 1:35',
      response_carries: 'Matthew 1:20, G1080, and Luke 1:35 carry the line directly.',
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
        concede_answers: [{ id: 'C2', answer: 'OVERRIDE', lines: ['[DR3] "Challenger silent drop."'], layers: { l1: 'a', l2: 'b', l3: 'c', l4: 'd' } }],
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
        concede_answers: [{ id: 'C2', answer: 'OVERRIDE', lines: ['[DR3] "Challenger silent drop."'], layers: { l1: 'a', l2: 'b', l3: 'c', l4: 'd' } }],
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

  // Item #2 (ANSWERED -> NO fault named & ZERO card.establishment leak; winning answer layers hydrated!)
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
    'DEFECT-SLICE-D-2: ANSWERED item must hydrate KJV verse from response_quote',
  );
  assert.ok(
    jsonRep!.items[1].second_line.includes('to procreate (properly, of the father'),
    'DEFECT-SLICE-D-2: ANSWERED item must hydrate lexicon gloss from response_quote',
  );
  assert.ok(
    jsonRep!.items[1].second_line.includes('[DR1] Matthew 1:20, G1080, and Luke 1:35 carry the line directly.'),
    'DEFECT-SLICE-D-2: ANSWERED item [L4] must carry response_layers_round + response_carries',
  );

  // Item #3 (CLASS 3 WITHDRAWN + majority NO from judges -> judges did not agree)
  assert.equal(jsonRep!.items[2].judges_disagreed, true);
  assert.equal(
    jsonRep!.items[2].second_line,
    'It was entered as It gives a word a sense that its entry does not hold. The judges did not agree.',
  );
  assert.ok(jsonRep!.items[2].side_action.startsWith('withdrew it'));

  // Item #4 (CLASS 4 ANSWER_DISPUTED -> NOT on Judges Page, carries dual readings, does NOT match COUNT concede)
  assert.equal(jsonRep!.items[3].disputed, true);
  assert.equal(jsonRep!.items[3].judges_disagreed, false);
  assert.equal(jsonRep!.items[3].glm_reading, 'GLM: ANSWERED from DR1.');
  assert.equal(jsonRep!.items[3].luna_reading, 'Luna: NONE -- silent drop.');

  // Item #5 (CORRECTED_BY_SIDE)
  assert.ok(jsonRep!.items[4].side_action.startsWith('CORRECTED BY THE SIDE ITSELF'));
  assert.equal(
    jsonRep!.items[4].second_line,
    'What is wrong with it: It relies on a fact that no quoted verse states.',
  );

  // Item #6 (Countable CLASS 4 OPEN on C2 matched via real `line_nums: [6]` + concede OVERRIDE majority -> judges did not agree)
  assert.equal(jsonRep!.items[5].judges_disagreed, true, 'DEFECT-SLICE-D-1: countable entry in line_nums must pick up OVERRIDE majority');
  assert.equal(
    jsonRep!.items[5].second_line,
    'It was entered as It changed or dropped part of its case without saying so. The judges did not agree.',
  );
  assert.ok(jsonRep!.items[5].judges_said_line.includes('OVERRIDE'));

  // Item #7 (NOT_SHOWN on SAME link C2 -> MUST NOT pick up concede_answers or judges_disagreed!)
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
    dashTranscriptOn.includes('**How its layers carry the line:** Matthew 1:20, G1080, and Luke 1:35 carry the line directly.'),
    'DEFECT-SLICE-D-2: transcript dashboard must print response_carries for ANSWERED',
  );

  // Full transcript check: ## BAD TESTIMONY REPORT sits at the VERY END (after ## Cost of this run!)
  const mdOn = formatDebateMarkdown(cpOn);
  const costIdx = mdOn.indexOf('## Cost of this run');
  const repIdx = mdOn.indexOf('## BAD TESTIMONY REPORT');
  assert.ok(costIdx > 0 && repIdx > costIdx, '## BAD TESTIMONY REPORT must be placed at the END of the transcript after ## Cost of this run');
  assert.ok(mdOn.includes('Status: DISPUTED'));
  assert.ok(mdOn.includes('GLM reading: GLM: ANSWERED from DR1.'));
  assert.ok(mdOn.includes('Luna reading: Luna: NONE -- silent drop.'));
  assert.ok(mdOn.includes('Reading notices:'));
  // Zero corpus / DG / sight leakage in student report
  const studentTail = mdOn.slice(repIdx);
  assert.ok(!/\bDG-\d+\b|\bSight\s+\d+\b|\bConclusion\s+#?\d+\b/i.test(studentTail), 'zero corpus/DG/sight leakage in student report');
});

// ============================================================================
// T4: vercel-dashboard/public/odv1.js Student Report Card rendering + XSS escaping + OFF empty
// ============================================================================
test('Slice (d) T4: vercel-dashboard/public/odv1.js renderBadTestimonyStudentReportCard renders gated card safely and returns empty when OFF', () => {
  const odv1Path = path.join(REPO_ROOT, 'vercel-dashboard', 'public', 'odv1.js');
  const odv1Src = fs.readFileSync(odv1Path, 'utf8');
  assert.ok(odv1Src.includes('function renderBadTestimonyStudentReportCard'), 'odv1.js must define renderBadTestimonyStudentReportCard');
  assert.ok(odv1Src.includes('d.bad_testimony_student_report'), 'odOpen must check d.bad_testimony_student_report');

  // Execute renderBadTestimonyStudentReportCard in an isolated VM sandbox
  const fnMatch = odv1Src.match(/function renderBadTestimonyStudentReportCard\(rep\)\{[\s\S]*?\n\}/);
  assert.ok(fnMatch, 'extract renderBadTestimonyStudentReportCard body');
  const sandbox: Record<string, unknown> = {
    esc: (s: unknown) =>
      String(s ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;'),
  };
  vm.createContext(sandbox);
  vm.runInContext(fnMatch![0], sandbox);
  const renderCard = sandbox.renderBadTestimonyStudentReportCard as (rep: unknown) => string;

  // OFF / null -> ''
  assert.equal(renderCard(null), '');
  assert.equal(renderCard(undefined), '');
  assert.equal(renderCard({ enabled: false, items: [] }), '');

  // ON with DISPUTED + XSS payload -> escaped cleanly
  const html = renderCard({
    enabled: true,
    heading: 'BAD TESTIMONY REPORT',
    items: [
      {
        quote: 'Line <script>alert(1)</script>',
        side_label: 'Defender',
        round_num: 2,
        answered: false,
        disputed: true,
        second_line: 'What is wrong with it: It takes its own answer as its proof.',
        scripture_line: '[L1] Matthew 1:20',
        side_action: 'said nothing',
        judges_said_line: 'grok: YES, qwen: YES',
        glm_reading: 'GLM: circular',
        luna_reading: 'Luna: unstated',
      },
    ],
    reading_notes: ['READING AFTER ROUND 3: NOT COMPLETE.'],
  });
  assert.ok(html.includes('Bad Testimony Report'));
  assert.ok(!html.includes('<script>'), 'XSS must be HTML-escaped via esc()');
  assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
  assert.ok(html.includes('Status: DISPUTED'));
  assert.ok(html.includes('GLM reading: GLM: circular'));
  assert.ok(html.includes('Luna reading: Luna: unstated'));
  assert.ok(html.includes('Reading notices:'));
});

// ============================================================================
// T5: Agreed W4/W1 3-Point E-SYN Fix verified against real stored Run 77 + all 4 #5298 guardrails
// ============================================================================
test('Slice (d) T5: W4/W1 3-point E-SYN fix emits all 21 Run 77 bullets individually, resolves leading quote before -- referring to, raises cap past 20, and enforces all 4 #5298 guardrails', () => {
  const syn77Path = path.join(LIVE_INPUTS_ROOT, 'inputs', 'ts77', 'synthesis.txt');
  const cp77Path = path.join(LIVE_INPUTS_ROOT, 'inputs', 'ts77', 'checkpoint.json');
  assert.ok(fs.existsSync(syn77Path) && fs.existsSync(cp77Path), 'Run 77 synthesis.txt and checkpoint.json must exist');

  const syn77 = fs.readFileSync(syn77Path, 'utf8');
  const raw77 = JSON.parse(fs.readFileSync(cp77Path, 'utf8')) as unknown;
  const obj77 = (Array.isArray(raw77) ? raw77[0] : raw77) as { checkpoint?: DebateCheckpoint } & DebateCheckpoint;
  const cp77 = obj77.checkpoint || obj77;

  const items77 = extractSynthesisGiveGroundClaims(syn77, cp77.rounds);
  // 16 Defender bullets + 5 Challenger bullets + Section 4 prose items >= 21 (proves cap > 20!)
  assert.ok(items77.length >= 23, `Run 77 must emit >= 23 E-SYN items (16 Def + 5 Chal + prose), got ${items77.length}`);
  const defBullets77 = items77.filter(x => x.side === 'DEFENDER' && x.sentence.includes('**DEFENDER grants, narrowings, and withdrawals**'));
  const chalBullets77 = items77.filter(x => x.side === 'CHALLENGER' && x.sentence.includes('**CHALLENGER grants, narrowings, and withdrawals**'));
  assert.equal(defBullets77.length, 16, `Run 77 must emit all 16 Defender bullets individually, got ${defBullets77.length}`);
  assert.equal(chalBullets77.length, 5, `Run 77 must emit all 5 Challenger bullets individually, got ${chalBullets77.length}`);

  // Every single one of the 21 bullets must resolve to its cited round and NOT '(none found)'
  for (const it of [...defBullets77, ...chalBullets77]) {
    assert.notEqual(it.own_give_ground, '(none found)', `${it.id} must resolve its round line`);
    const tagM = it.sentence.match(/--\s*-\s*\[(CR[1-4]|DR[1-4])\]/);
    assert.ok(tagM, `${it.id} must preserve its cited round tag in sentence`);
    const firstResolved = it.own_give_ground.split('\n')[0] || '';
    assert.ok(
      firstResolved.startsWith(`[${tagM![1]}]`),
      `${it.id} must resolve FIRST to cited round [${tagM![1]}], got: ${firstResolved.slice(0, 100)}`,
    );
  }

  // Point 2 specific hijack proof: Run 77 Challenger bullet 2 (`- [DR2] "That is my point." -- referring to John 3:6, "<longer KJV>"`)
  const thatIsMyPoint = chalBullets77.find(x => x.sentence.includes('"That is my point."'));
  assert.ok(thatIsMyPoint, 'Run 77 [DR2] "That is my point." bullet must be emitted');
  const firstHit = thatIsMyPoint!.own_give_ground.split('\n')[0] || '';
  assert.ok(
    firstHit.includes('That is my point.'),
    `Leading short quote "That is my point." must match its own [DR2] line and NOT be hijacked by longer John 3:6 KJV verse; got: ${firstHit}`,
  );

  // Inner double quotes inside leading quote (`- [CR2] "I grant that Genesis 4:1 joins "knew" with "conceived"." -- referring to Genesis 4:1...`)
  const gen41Bullet = defBullets77.find(x => x.sentence.includes('I grant that Genesis 4:1 joins'));
  assert.ok(gen41Bullet && gen41Bullet.own_give_ground.includes('joins "knew" with "conceived"'));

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
  assert.ok(judgesPage.includes('NOT SHOWN | counts nothing'), 'DEFECT-SLICE-D-5: NOT_SHOWN must render as NOT SHOWN | counts nothing');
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
  assert.equal(bodyOn.bad_testimony_student_report?.items?.length, 4);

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
