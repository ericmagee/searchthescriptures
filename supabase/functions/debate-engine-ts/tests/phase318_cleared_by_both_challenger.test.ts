import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  applyClass2LinkQuestionDecisionsToLedger,
  applyP5ResponseUpdates,
  buildStudentBadTestimonyReportJson,
  collectPageNumberedItems,
  computePhase2ConcedeCounts,
  countedLinesOf,
  formatDashboardPartABlock,
  matchDualReaderEntries,
  renderBadTestimonyDashboardTranscriptSection,
  resolveBadTestimonyDashboardConfig,
  validateConcedeAnswersVsAcknowledgment,
  type BadTestimonyBackupAuditFlag,
  type BadTestimonyDashboardState,
  type BadTestimonySendBackDecision,
  type BadTestimonySide,
  type BadTestimonyValidatedEntry,
  type Phase2LedgerEntry,
} from '../core/bad_testimony_dashboard.ts';
import {
  applyChallengerClearedByBothReaders,
  challengerClearedByBothEntries,
  isChallengerClearedByBoth,
  normalizeChallengerLineForExactClearMatch,
} from '../core/cleared_by_both_challenger.ts';
import type { FourLayers } from '../core/verdict_ledger.ts';
import { stagePhase2ReadingsStep2 } from '../orchestrator/stages_dashboard.ts';
import type { DebateCheckpoint, OrchestratorTransports } from '../orchestrator/types.ts';

function validLayers(l4: string): FourLayers {
  return {
    l1: 'Matthew 1:16: "And Jacob begat Joseph the husband of Mary, of whom was born Jesus, who is called Christ."',
    l2: 'G1080 gennao: passive aorist egennethe (was born).',
    l3: 'Luke 1:34: "Then said Mary unto the angel, How shall this be, seeing I know not a man?" | Matthew 1:18: "Now the birth of Jesus Christ was on this wise: When as his mother Mary was espoused to Joseph, before they came together, she was found with child of the Holy Ghost."',
    links: {
      l1: 'Matthew 1:16 gives the passive verb on the served row.',
      l2: 'G1080 gennao carries passive aorist egennethe on the served lexicon sheet.',
      l3: 'Luke 1:34 and Matthew 1:18 supply the stated rows cited in the block.',
    },
    l4,
  };
}

function invalidNoVerseLayers(l4: string): FourLayers {
  return {
    l1: 'NO VERSE [DR1] "The passive verb excludes Joseph."',
    l2: 'NOT LAID',
    l3: '[DR1] "Luke 1:34 gives Marys words."',
    links: {
      l1: 'The line cites the record directly.',
      l3: 'The supporting line stands in DR1.',
    },
    l4,
  };
}

function makeLedgerEntry(overrides: Partial<Phase2LedgerEntry> = {}): Phase2LedgerEntry {
  const side: BadTestimonySide = overrides.side || 'CHALLENGER';
  const round = overrides.round || (side === 'CHALLENGER' ? 'DR1' : 'CR1');
  const quote =
    overrides.quote ||
    'The passive verb in Matthew 1:16 leaves no biological father named in that clause.';
  return {
    num: 1,
    side,
    round,
    entered_after_round: 2,
    line_pos_in_round: 100,
    link_id: side === 'CHALLENGER' ? 'C3' : 'D3',
    quote,
    class: 'CLASS 1',
    card: {
      l1_verse: 'Matthew 1:16 "And Jacob begat Joseph the husband of Mary, of whom was born Jesus, who is called Christ."',
      l2_lexicon: {
        strong: 'G1080',
        served_gloss_check: 'MATCHES_SHEET',
        served_gloss_snippet: 'to beget, be born',
      },
      l3_support: 'Luke 1:34, Matthew 1:18',
      l4_footing: {
        tagged_l4: true,
        lower_layers_shown: 3,
        disputed_ground_used: '[DR1] Matthew 1:16 passive verb.',
        presupposes_final_answer: true,
      },
      establishment: 'The charged line was opened as circular.',
    },
    status: 'OPEN',
    dispute_kind: null,
    count: 1,
    laid_in_rounds: [round],
    laid_quotes: [quote],
    ...overrides,
  };
}

function makeStep1Entry(overrides: Partial<BadTestimonyValidatedEntry> = {}): BadTestimonyValidatedEntry {
  const side: BadTestimonySide = overrides.side || 'CHALLENGER';
  const round = overrides.round || (side === 'CHALLENGER' ? 'DR1' : 'CR1');
  const quote =
    overrides.quote ||
    'The passive verb in Matthew 1:16 leaves no biological father named in that clause.';
  return {
    step1_idx: 0,
    side,
    round,
    quote,
    class: 'CLASS 1',
    opened_round: round,
    status_at_close: 'OPEN',
    curing_quote: null,
    card: {
      l1_verse: 'Matthew 1:16',
      l2_lexicon: { strong: 'G1080', served_gloss_check: 'MATCHES_SHEET', served_gloss_snippet: 'beget, be born' },
      l3_support: 'Luke 1:34',
      l4_footing: { tagged_l4: true, lower_layers_shown: 3, presuppose_flag: true } as unknown as BadTestimonyValidatedEntry['card']['l4_footing'],
      establishment: 'Opened in P1.',
    },
    reason: 'Opened in P1.',
    layer_audit: {
      l1_present: true,
      l2_present: true,
      l3_present: true,
      l4_present: true,
      l2_matches_served_sheet: true,
      l4_len: 40,
    },
    ...overrides,
  };
}

function makeFlag(overrides: Partial<BadTestimonyBackupAuditFlag> = {}): BadTestimonyBackupAuditFlag {
  return {
    step1_idx: 0,
    flag_type: 'FLAG_FALSE_POSITIVE',
    reason_code: 'NOT_CIRCULAR',
    evidence_quote: 'Matthew 1:16 uses passive egennethe.',
    suggested_curing_quote: null,
    explanation: 'The Challenger line rests on quoted rows without assuming the topic answer.',
    evidence_verified: true,
    layers: validLayers('Backup clears Challenger line on Matthew 1:16, G1080, and Luke 1:34.'),
    ...overrides,
  };
}

function makeDecision(overrides: Partial<BadTestimonySendBackDecision> = {}): BadTestimonySendBackDecision {
  return {
    step1_idx: 0,
    action: 'WITHDRAW',
    rationale: 'Admin agrees and withdraws the circularity charge on the served rows.',
    updated_entry: null,
    layers: validLayers('Admin clears Challenger line because the quoted verses stand without circularity.'),
    ...overrides,
  };
}

describe('phase318 Challenger cleared-by-both readers (Ruling 326 Challenger-only)', () => {
  it('1. clears OPEN and ANSWER_DISPUTED Challenger entries, preserves both statements/layers, counts 0 across all downstream callers, and leaves Defender untouched', () => {
    const chalOpen = makeLedgerEntry({ num: 1, side: 'CHALLENGER', round: 'DR1', link_id: 'C3', status: 'OPEN', count: 1 });
    const chalDisp = makeLedgerEntry({
      num: 2,
      side: 'CHALLENGER',
      round: 'DR2',
      link_id: 'C4',
      quote: 'Luke 1:34 records Mary asking how this shall be seeing she knows not a man.',
      status: 'DISPUTED',
      dispute_kind: 'ANSWER_DISPUTED',
      count: 1,
    });
    const defOpen = makeLedgerEntry({
      num: 3,
      side: 'DEFENDER',
      round: 'CR1',
      link_id: 'D3',
      quote: 'So Joseph knew Mary his wife within the espousal before the taking.',
      status: 'OPEN',
      count: 1,
    });
    const chalExtra1 = makeLedgerEntry({ num: 4, side: 'CHALLENGER', round: 'DR2', link_id: 'C1', quote: 'Other open Challenger fault one.', status: 'OPEN', count: 1 });
    const chalExtra2 = makeLedgerEntry({ num: 5, side: 'CHALLENGER', round: 'DR3', link_id: 'C2', quote: 'Other open Challenger fault two.', status: 'OPEN', count: 1 });

    const step1 = [
      makeStep1Entry({ step1_idx: 0, side: 'CHALLENGER', round: 'DR1', quote: chalOpen.quote }),
      makeStep1Entry({ step1_idx: 1, side: 'CHALLENGER', round: 'DR2', quote: chalDisp.quote }),
      makeStep1Entry({ step1_idx: 2, side: 'DEFENDER', round: 'CR1', quote: defOpen.quote }),
    ];
    const flags = [makeFlag({ step1_idx: 0 }), makeFlag({ step1_idx: 1 }), makeFlag({ step1_idx: 2 })];
    const decs = [makeDecision({ step1_idx: 0 }), makeDecision({ step1_idx: 1 }), makeDecision({ step1_idx: 2 })];

    const res = applyChallengerClearedByBothReaders({
      ledger: [chalOpen, chalDisp, defOpen, chalExtra1, chalExtra2],
      adminStep1Kept: step1,
      p2Flags: flags,
      p3Decisions: decs,
      afterRound: 3,
    });

    assert.deepEqual(res.clearedNums, [1, 2], 'Only CHALLENGER entries clear via applyChallengerClearedByBothReaders');
    assert.equal(res.ledger[0].status, 'CLEARED_BY_BOTH_DASHBOARD_ADMINS');
    assert.equal(res.ledger[0].count, 0);
    assert.ok(isChallengerClearedByBoth(res.ledger[0]));
    assert.ok(res.ledger[0].cleared_by_both?.admin_statement.includes('withdraws'));
    assert.ok(res.ledger[0].cleared_by_both?.backup_statement.includes('quoted rows'));
    assert.equal(res.ledger[1].status, 'CLEARED_BY_BOTH_DASHBOARD_ADMINS');
    assert.equal(res.ledger[1].dispute_kind, null);
    assert.equal(res.ledger[1].count, 0);
    // Ruling 326 Defender seat isolation: applyChallengerClearedByBothReaders MUST NEVER touch Defender entries!
    assert.equal(res.ledger[2].status, 'OPEN', 'applyChallengerClearedByBothReaders MUST leave Defender entry OPEN');
    assert.equal(res.ledger[2].count, 1);
    assert.equal(challengerClearedByBothEntries(res.ledger).length, 2);

    // Downstream callers: computePhase2ConcedeCounts, countedLinesOf, applyP5ResponseUpdates, page extras, Part A, transcript, student report, concede validation
    const counts = computePhase2ConcedeCounts(res.ledger, [], { concedeByCountEnabled: true });
    assert.equal(counts.counts_by_side.CHALLENGER, 2, 'Cleared Challenger rows count 0 (only 2 remaining OPEN count -> no 3rd-strike concede)');
    assert.equal(counts.counts_by_side.DEFENDER, 1, 'Defender count stays 1 untouched');
    assert.equal(counts.entered_conceded_links.length, 0);
    assert.deepEqual(countedLinesOf(res.ledger, 'CHALLENGER').map(e => e.num), [4, 5]);
    assert.deepEqual(countedLinesOf(res.ledger, 'DEFENDER').map(e => e.num), [3]);

    // applyP5ResponseUpdates skips cleared Challenger rows
    const afterP5 = applyP5ResponseUpdates(
      res.ledger,
      [{ num: 1, laid_again: true, response: 'NONE', layers_round: null, response_quote: null, carries: null, why: 'test' }],
      [{ num: 1, laid_again: true, response: 'NONE', layers_round: null, response_quote: null, carries: null, why: 'test' }],
      4,
      {},
    );
    assert.equal(afterP5[0].status, 'CLEARED_BY_BOTH_DASHBOARD_ADMINS');
    assert.equal(afterP5[0].count, 0);

    // Rendered page (Part A), collectPageNumberedItems, transcript, and student report
    const cfg = resolveBadTestimonyDashboardConfig({
      enabled: true,
      readingsEnabled: true,
      concedeByCountEnabled: true,
      studentViewEnabled: true,
    });
    const dashState = {
      enabled: true,
      config: cfg,
      keystone_grants_entries: [
        {
          side: 'DEFENDER',
          keystone_id: 'D5',
          keystone_round: 'CR1',
          keystone_line: 'D5: KEYSTONE: Joseph was his biological father.',
          grants: [],
          other_side_called_grants: [],
          later_restated_keystone_lines: [],
          opponent_contradiction_charges: [],
        },
        {
          side: 'CHALLENGER',
          keystone_id: 'C5',
          keystone_round: 'DR1',
          keystone_line: 'C5: KEYSTONE: No man begot him.',
          grants: [],
          other_side_called_grants: [],
          later_restated_keystone_lines: [],
          opponent_contradiction_charges: [],
        },
      ],
      phase2_ledger: res.ledger,
      facts_marked_not_stated: [],
      phase2_entered_conceded: counts.entered_conceded_links,
      held_layer_decisions: [{ side: 'CHALLENGER', reason: 'test' }],
      missed_class1_candidates: [],
      backup_audit_flags: [],
      admin_sendback_decisions: [],
      admin_sendback_missed_class1_decisions: [],
      warnings: [],
      entries: [],
      final_entries: [],
      sign_offs: [],
      sign_off_records: [],
      phase2_reading_notes: [],
    } as unknown as BadTestimonyDashboardState;

    const pageItems = collectPageNumberedItems(dashState).all_items;
    const btPageItems = pageItems.filter(x => x.kind === 'BAD_TESTIMONY');
    assert.equal(btPageItems.filter(x => x.side === 'CHALLENGER').length, 2, 'Cleared Challenger entries do NOT consume BAD TESTIMONY page numbers');
    assert.equal(btPageItems.filter(x => x.side === 'DEFENDER').length, 1);

    const partA = formatDashboardPartABlock(dashState);
    assert.ok(partA.includes('CLEARED BY BOTH DASHBOARD ADMINS | counts 0'));
    assert.ok(partA.includes('First Dashboard admin: Admin agrees'));
    assert.ok(partA.includes('Second Dashboard admin: The Challenger line rests'));
    assert.ok(partA.includes('COUNT: 2 of 2 allowed'));

    const transcript = renderBadTestimonyDashboardTranscriptSection(dashState);
    assert.ok(transcript.includes('CLEARED BY BOTH DASHBOARD ADMINS (counts 0)'));
    assert.ok(transcript.includes('First Dashboard admin clearing layers:'));
    assert.ok(transcript.includes('Second Dashboard admin clearing layers:'));
    assert.ok(!transcript.includes('[object Object]'));

    const student = buildStudentBadTestimonyReportJson(dashState, [], {}, new Map(), new Map());
    assert.ok(student);
    const clearedItem = student!.items.find(x => x.quote === chalOpen.quote);
    assert.ok(clearedItem);
    assert.equal(clearedItem!.side_action, 'CLEARED BY BOTH DASHBOARD ADMINS');
    assert.ok(clearedItem!.second_line.includes('CLEARED BY BOTH DASHBOARD ADMINS'));
    assert.equal(clearedItem!.fault_line, null);

    // validateConcedeAnswersVsAcknowledgment excludes cleared Challenger lines from active counted lines
    const ackCheck = validateConcedeAnswersVsAcknowledgment([], [], [], res.ledger, dashState);
    assert.equal(ackCheck.valid, true);
    assert.deepEqual(ackCheck.defects, []);
  });

  it('2. matches CLASS 1 quotes word-for-word after stripping leading [L4] and rejects non-exact quotes', () => {
    const raw = 'The passive verb in Matthew 1:16 leaves no biological father named.';
    assert.equal(
      normalizeChallengerLineForExactClearMatch(`[L4] ${raw}`, 'CLASS 1'),
      normalizeChallengerLineForExactClearMatch(raw, 'CLASS 1'),
    );
    assert.notEqual(
      normalizeChallengerLineForExactClearMatch(`[L4] ${raw}`, 'CLASS 2'),
      normalizeChallengerLineForExactClearMatch(raw, 'CLASS 2'),
      'Only CLASS 1 strips leading [L4]',
    );

    const ex = makeLedgerEntry({ num: 1, side: 'CHALLENGER', class: 'CLASS 1', quote: `[L4] ${raw}` });
    const exactRes = applyChallengerClearedByBothReaders({
      ledger: [ex],
      adminStep1Kept: [makeStep1Entry({ step1_idx: 0, side: 'CHALLENGER', class: 'CLASS 1', quote: raw })],
      p2Flags: [makeFlag({ step1_idx: 0 })],
      p3Decisions: [makeDecision({ step1_idx: 0 })],
      afterRound: 2,
    });
    assert.deepEqual(exactRes.clearedNums, [1]);

    const partialRes = applyChallengerClearedByBothReaders({
      ledger: [ex],
      adminStep1Kept: [makeStep1Entry({ step1_idx: 0, side: 'CHALLENGER', class: 'CLASS 1', quote: 'The passive verb in Matthew 1:16' })],
      p2Flags: [makeFlag({ step1_idx: 0 })],
      p3Decisions: [makeDecision({ step1_idx: 0 })],
      afterRound: 2,
    });
    assert.deepEqual(partialRes.clearedNums, [], 'Non-exact substring quote must be refused');
    assert.equal(partialRes.ledger[0].status, 'OPEN');
  });

  it('3. enforces SAME CLASS ONLY and NEVER touches cured, ANSWERED, NOT_SHOWN, or ENTRY_MISMATCH Challenger entries', () => {
    const quote = 'The passive verb in Matthew 1:16 leaves no active begetting verb for Joseph.';
    const statuses: Array<Partial<Phase2LedgerEntry>> = [
      { num: 1, status: 'WITHDRAWN', count: 1 },
      { num: 2, status: 'NARROWED', count: 1 },
      { num: 3, status: 'LAYERS_SHOWN', count: 1 },
      { num: 4, status: 'CORRECTED_BY_SIDE', count: 0 },
      { num: 5, status: 'ANSWERED', count: 0 },
      { num: 6, status: 'NOT_SHOWN', count: 0 },
      { num: 7, status: 'DISPUTED', dispute_kind: 'ENTRY_MISMATCH', count: 0 },
      { num: 8, status: 'OPEN', class: 'CLASS 2', count: 1 },
    ];
    const ledger = statuses.map(s => makeLedgerEntry({ side: 'CHALLENGER', quote, class: 'CLASS 1', ...s }));
    const res = applyChallengerClearedByBothReaders({
      ledger,
      adminStep1Kept: [makeStep1Entry({ step1_idx: 0, side: 'CHALLENGER', class: 'CLASS 1', quote })],
      p2Flags: [makeFlag({ step1_idx: 0 })],
      p3Decisions: [makeDecision({ step1_idx: 0 })],
      afterRound: 3,
    });
    assert.deepEqual(res.clearedNums, [], 'Cured, ANSWERED, NOT_SHOWN, ENTRY_MISMATCH, and different-class rows must NOT clear');
    assert.equal(res.ledger[7].status, 'OPEN', 'CLASS 2 entry must NOT clear on CLASS 1 withdrawal');
  });

  it('4. requires BOTH valid layers AND valid statement on BOTH readers, enforces CLASS 1 NO VERSE ban, and refuses one reader alone', () => {
    const ex = makeLedgerEntry({ num: 1, side: 'CHALLENGER', class: 'CLASS 1' });
    const step1 = [makeStep1Entry({ step1_idx: 0, side: 'CHALLENGER', class: 'CLASS 1' })];

    // Wrong case A: backup only (no admin WITHDRAW)
    assert.deepEqual(
      applyChallengerClearedByBothReaders({
        ledger: [ex],
        adminStep1Kept: step1,
        p2Flags: [makeFlag({ step1_idx: 0 })],
        p3Decisions: [makeDecision({ step1_idx: 0, action: 'KEEP' })],
        afterRound: 3,
      }).clearedNums,
      [],
    );

    // Wrong case B: admin WITHDRAW only (no backup FLAG_FALSE_POSITIVE)
    assert.deepEqual(
      applyChallengerClearedByBothReaders({
        ledger: [ex],
        adminStep1Kept: step1,
        p2Flags: [makeFlag({ step1_idx: 0, flag_type: 'FLAG_CLASS_OR_CURE' })],
        p3Decisions: [makeDecision({ step1_idx: 0 })],
        afterRound: 3,
      }).clearedNums,
      [],
    );

    // Wrong case C: unverified backup evidence
    assert.deepEqual(
      applyChallengerClearedByBothReaders({
        ledger: [ex],
        adminStep1Kept: step1,
        p2Flags: [makeFlag({ step1_idx: 0, evidence_verified: false })],
        p3Decisions: [makeDecision({ step1_idx: 0 })],
        afterRound: 3,
      }).clearedNums,
      [],
    );

    // Wrong case D: missing multi-word statement on admin or backup
    assert.deepEqual(
      applyChallengerClearedByBothReaders({
        ledger: [ex],
        adminStep1Kept: step1,
        p2Flags: [makeFlag({ step1_idx: 0, explanation: 'ok' })],
        p3Decisions: [makeDecision({ step1_idx: 0 })],
        afterRound: 3,
      }).clearedNums,
      [],
    );
    assert.deepEqual(
      applyChallengerClearedByBothReaders({
        ledger: [ex],
        adminStep1Kept: step1,
        p2Flags: [makeFlag({ step1_idx: 0 })],
        p3Decisions: [makeDecision({ step1_idx: 0, rationale: '' })],
        afterRound: 3,
      }).clearedNums,
      [],
    );

    // Wrong case E: CLASS 1 NO VERSE layers refused
    assert.deepEqual(
      applyChallengerClearedByBothReaders({
        ledger: [ex],
        adminStep1Kept: step1,
        p2Flags: [makeFlag({ step1_idx: 0, layers: invalidNoVerseLayers('NO VERSE invalid on CLASS 1.') })],
        p3Decisions: [makeDecision({ step1_idx: 0 })],
        afterRound: 3,
      }).clearedNums,
      [],
    );

    // Right case: CLASS 2 clears with full validLayers under BOTH OFF and LIVE_ON;
    // and with FOUR_LAYERS_REQUIRED_ENABLED=false, CLASS 2 also allows NO VERSE (unlike CLASS 1).
    const exC2 = makeLedgerEntry({ num: 2, side: 'CHALLENGER', class: 'CLASS 2' });
    const step1C2 = [makeStep1Entry({ step1_idx: 0, side: 'CHALLENGER', class: 'CLASS 2' })];
    const okC2Full = applyChallengerClearedByBothReaders({
      ledger: [exC2],
      adminStep1Kept: step1C2,
      p2Flags: [makeFlag({ step1_idx: 0 })],
      p3Decisions: [makeDecision({ step1_idx: 0 })],
      afterRound: 3,
    });
    assert.deepEqual(okC2Full.clearedNums, [2]);

    const prev4L = process.env.FOUR_LAYERS_REQUIRED_ENABLED;
    process.env.FOUR_LAYERS_REQUIRED_ENABLED = 'false';
    try {
      const validClass2NoVerse: FourLayers = {
        l1: 'NO VERSE [DR1] "The passive verb excludes Joseph."',
        l2: 'G1080 gennao: passive aorist egennethe (was born).',
        l3: '[DR1] "Luke 1:34 gives Marys words."',
        links: {
          l1: 'The line cites the record directly in DR1.',
          l2: 'G1080 gennao carries passive aorist on the served lexicon sheet.',
          l3: 'The supporting line stands in DR1.',
        },
        l4: 'NO VERSE valid on CLASS 2 with two lower layers shown.',
      };
      const okC2NoVerse = applyChallengerClearedByBothReaders({
        ledger: [exC2],
        adminStep1Kept: step1C2,
        p2Flags: [makeFlag({ step1_idx: 0, layers: validClass2NoVerse })],
        p3Decisions: [makeDecision({ step1_idx: 0, layers: validClass2NoVerse })],
        afterRound: 3,
      });
      assert.deepEqual(okC2NoVerse.clearedNums, [2]);
    } finally {
      if (prev4L === undefined) delete process.env.FOUR_LAYERS_REQUIRED_ENABLED;
      else process.env.FOUR_LAYERS_REQUIRED_ENABLED = prev4L;
    }
  });

  it('5. Rule 5 keystone test: Challenger keystone link (C5) clears to count=0 when valid and stays conceded when layers missing', () => {
    const c1 = makeLedgerEntry({ num: 1, side: 'CHALLENGER', round: 'DR1', link_id: 'C1', quote: 'First Challenger fault.' });
    const c2 = makeLedgerEntry({ num: 2, side: 'CHALLENGER', round: 'DR2', link_id: 'C2', quote: 'Second Challenger fault.' });
    const ks = makeLedgerEntry({ num: 3, side: 'CHALLENGER', round: 'DR3', link_id: 'C5', quote: 'Challenger keystone fault line.' });

    // Before clearing: 3 strikes concedes keystone C5
    const beforeCounts = computePhase2ConcedeCounts([c1, c2, ks], [], { concedeByCountEnabled: true });
    assert.ok(beforeCounts.entered_conceded_links.some(ec => ec.side === 'CHALLENGER' && ec.id === 'C5'));

    // Wrong case: missing layers on keystone withdrawal leaves C5 conceded
    const badKs = applyChallengerClearedByBothReaders({
      ledger: [c1, c2, ks],
      adminStep1Kept: [makeStep1Entry({ step1_idx: 0, side: 'CHALLENGER', round: 'DR3', quote: ks.quote })],
      p2Flags: [makeFlag({ step1_idx: 0 })],
      p3Decisions: [makeDecision({ step1_idx: 0, layers: null })],
      afterRound: 3,
    });
    assert.deepEqual(badKs.clearedNums, []);
    assert.ok(
      computePhase2ConcedeCounts(badKs.ledger, [], { concedeByCountEnabled: true }).entered_conceded_links.some(
        ec => ec.side === 'CHALLENGER' && ec.id === 'C5',
      ),
    );

    // Right case: valid layers + statements clear C5 entry -> count drops from 3 to 2 -> C5 NOT conceded by count
    const goodKs = applyChallengerClearedByBothReaders({
      ledger: [c1, c2, ks],
      adminStep1Kept: [makeStep1Entry({ step1_idx: 0, side: 'CHALLENGER', round: 'DR3', quote: ks.quote })],
      p2Flags: [makeFlag({ step1_idx: 0 })],
      p3Decisions: [makeDecision({ step1_idx: 0 })],
      afterRound: 3,
    });
    assert.deepEqual(goodKs.clearedNums, [3]);
    const afterCounts = computePhase2ConcedeCounts(goodKs.ledger, [], { concedeByCountEnabled: true });
    assert.equal(afterCounts.counts_by_side.CHALLENGER, 2);
    assert.equal(afterCounts.entered_conceded_links.length, 0);
  });

  it('6. WALL-20860 B Form 1 & Form 2: multi-line [A, B] or duplicate admin card held in adminStep2Kept blocks clearing Challenger entry', () => {
    const lineA = 'The passive verb in Matthew 1:16 names Mary alone in that clause.';
    const lineB = 'Therefore Luke 1:34 confirms Mary knew no man when Gabriel spoke.';
    const multi = makeLedgerEntry({
      num: 1,
      side: 'CHALLENGER',
      round: 'DR1',
      quote: lineA,
      count: 2,
      laid_in_rounds: ['DR1', 'DR2'],
      laid_quotes: [lineA, lineB],
    });
    const step1 = [makeStep1Entry({ step1_idx: 0, side: 'CHALLENGER', round: 'DR1', quote: lineA })];

    // Form 1 blocked when lineB is held in adminStep2Kept
    const blocked1 = applyChallengerClearedByBothReaders({
      ledger: [multi],
      adminStep1Kept: step1,
      adminStep2Kept: [makeStep1Entry({ step1_idx: 1, side: 'CHALLENGER', round: 'DR2', quote: lineB })],
      p2Flags: [makeFlag({ step1_idx: 0 })],
      p3Decisions: [makeDecision({ step1_idx: 0 })],
      afterRound: 3,
    });
    assert.deepEqual(blocked1.clearedNums, []);
    assert.equal(blocked1.ledger[0].count, 2);

    // Form 2 blocked when duplicate card on lineA is held in adminStep2Kept
    const blocked2 = applyChallengerClearedByBothReaders({
      ledger: [multi],
      adminStep1Kept: step1,
      adminStep2Kept: [makeStep1Entry({ step1_idx: 1, side: 'CHALLENGER', round: 'DR1', quote: lineA })],
      p2Flags: [makeFlag({ step1_idx: 0 })],
      p3Decisions: [makeDecision({ step1_idx: 0 })],
      afterRound: 3,
    });
    assert.deepEqual(blocked2.clearedNums, []);

    // Clears cleanly to 0 when adminStep2Kept has no same-side same-class card overlapping A or B
    const cleared = applyChallengerClearedByBothReaders({
      ledger: [multi],
      adminStep1Kept: step1,
      adminStep2Kept: [makeStep1Entry({ step1_idx: 1, side: 'CHALLENGER', round: 'DR2', class: 'CLASS 3', quote: lineB })],
      p2Flags: [makeFlag({ step1_idx: 0 })],
      p3Decisions: [makeDecision({ step1_idx: 0 })],
      afterRound: 3,
    });
    assert.deepEqual(cleared.clearedNums, [1]);
    assert.equal(cleared.ledger[0].count, 0);
  });

  it('7. WALL-20889 A & ONE_STEP_COUNTS_ONCE: cleared Challenger CLASS 1 allows re-entry in CLASS 2/3/4 + Class 2 link question while same-class CLASS 1 stays closed, and withOneStepCountedOnce never mutates cleared row', () => {
    const prevOnce = process.env.ONE_STEP_COUNTS_ONCE_ENABLED;
    const prevCirc = process.env.CIRCULAR_CHECKS_ENABLED;
    process.env.ONE_STEP_COUNTS_ONCE_ENABLED = '1';
    process.env.CIRCULAR_CHECKS_ENABLED = '1';
    try {
      const quote = 'The passive verb in Matthew 1:16 leaves no biological father named in that clause.';
      const rounds = {
        CR1: 'DECLARED CHAIN\nD5: KEYSTONE: Joseph was his biological father.',
        DR1: `DECLARED CHAIN\nC5: KEYSTONE: No man begot him.\n[L4] ${quote}`,
      };
      const clearedChal = makeLedgerEntry({
        num: 1,
        side: 'CHALLENGER',
        round: 'DR1',
        link_id: 'C5',
        class: 'CLASS 1',
        quote,
        status: 'CLEARED_BY_BOTH_DASHBOARD_ADMINS',
        count: 0,
        cleared_by_both: {
          after_round: 2,
          reason_code: 'NOT_CIRCULAR',
          backup_statement: 'Backup cleared CLASS 1.',
          admin_statement: 'Admin cleared CLASS 1.',
          backup_layers: validLayers('Backup clears CLASS 1.'),
          admin_layers: validLayers('Admin clears CLASS 1.'),
        },
      });

      // Same-class CLASS 1 re-charge stays closed AND does NOT mutate circular_checks onto cleared row
      const glmC1 = makeStep1Entry({ step1_idx: 0, side: 'CHALLENGER', round: 'DR1', class: 'CLASS 1', quote });
      const sameClass = matchDualReaderEntries([glmC1], [glmC1], [clearedChal], 3, rounds);
      assert.equal(sameClass.length, 1, 'Same-class CLASS 1 re-charge stays closed');
      assert.equal(sameClass[0].status, 'CLEARED_BY_BOTH_DASHBOARD_ADMINS');
      assert.equal(sameClass[0].glm_circular_checks, undefined);

      // Different-class CLASS 3 charge on same line enters cleanly
      const glmC3 = makeStep1Entry({ step1_idx: 0, side: 'CHALLENGER', round: 'DR1', class: 'CLASS 3', quote });
      const diffClass = matchDualReaderEntries([glmC3], [glmC3], [clearedChal], 3, rounds);
      assert.equal(diffClass.length, 2, 'Different-class CLASS 3 enters on Challenger line cleared of CLASS 1');
      assert.equal(diffClass[1].class, 'CLASS 3');
      assert.equal(diffClass[1].count, 1);

      // Class 2 link question decision on same line (cleared of CLASS 1) enters as CLASS 2
      const c2Held = {
        entry: makeStep1Entry({ step1_idx: 0, side: 'CHALLENGER', round: 'DR1', class: 'CLASS 2', quote }),
        reason: 'Needs Class 2 link check.',
      } as unknown as Parameters<typeof applyClass2LinkQuestionDecisionsToLedger>[0]['confirmed'][number]['held'];
      const c2Decision = {
        step1_idx: 0,
        side: 'CHALLENGER' as const,
        round: 'DR1' as const,
        quote,
        outcome: 'CONFIRMED_NO_LINK_SHOWN' as const,
        answer: 'NO LINK SHOWN' as const,
        unlinked_part: 'no biological father',
        layers: validLayers('CLASS 2 link question confirmed unlinked part.'),
        reason_held: null,
      } as unknown as Parameters<typeof applyClass2LinkQuestionDecisionsToLedger>[0]['confirmed'][number]['decision'];
      const afterLq = applyClass2LinkQuestionDecisionsToLedger({
        existingLedger: [clearedChal],
        confirmed: [{ held: c2Held, decision: c2Decision }],
        afterRound: 3,
        rounds,
      });
      assert.equal(afterLq.length, 2, 'CLASS 2 link question enters on Challenger line cleared of CLASS 1');
      assert.equal(afterLq[1].class, 'CLASS 2');

      const clearedChalC2: Phase2LedgerEntry = { ...clearedChal, class: 'CLASS 2' };
      const afterLqSame = applyClass2LinkQuestionDecisionsToLedger({
        existingLedger: [clearedChalC2],
        confirmed: [{ held: c2Held, decision: c2Decision }],
        afterRound: 3,
        rounds,
      });
      assert.equal(afterLqSame.length, 1, 'CLASS 2 link question stays closed on Challenger line cleared of CLASS 2');
    } finally {
      if (prevOnce === undefined) delete process.env.ONE_STEP_COUNTS_ONCE_ENABLED;
      else process.env.ONE_STEP_COUNTS_ONCE_ENABLED = prevOnce;
      if (prevCirc === undefined) delete process.env.CIRCULAR_CHECKS_ENABLED;
      else process.env.CIRCULAR_CHECKS_ENABLED = prevCirc;
    }
  });

  it('8. E2E stagePhase2ReadingsStep2 (P3): clears Challenger entry in same reading and leaves un-withdrawn Defender entry OPEN', async () => {
    const defQuote = 'So Joseph knew Mary his wife within the espousal period.';
    const chalQuote = 'Therefore the passive verb in Matthew 1:16 excludes Joseph.';
    const rounds = {
      CR1: `DECLARED CHAIN\nD1: Joseph was of David. [L1] Matthew 1:19\nD5: KEYSTONE: Joseph was his biological father.\n[L1] Matthew 1:19: "Then Joseph her husband, being a just [man], and not willing to make her a publick example, was minded to put her away privily."\n[L4] ${defQuote}`,
      DR1: `DECLARED CHAIN\nC1: Mary bore Jesus. [L1] Matthew 1:16\nC5: KEYSTONE: No man begot him.\n[L1] Matthew 1:16: "And Jacob begat Joseph the husband of Mary, of whom was born Jesus, who is called Christ."\n[L4] ${chalQuote}`,
      CR2: 'Defender Round 2 continues the defense.',
      DR2: 'Challenger Round 2 continues the challenge.',
    };
    const defEntry = makeLedgerEntry({ num: 1, side: 'DEFENDER', round: 'CR1', link_id: 'D1', class: 'CLASS 1', quote: defQuote });
    const chalEntry = makeLedgerEntry({ num: 2, side: 'CHALLENGER', round: 'DR1', link_id: 'C1', class: 'CLASS 1', quote: chalQuote });
    const cfg = resolveBadTestimonyDashboardConfig({
      enabled: true,
      readingsEnabled: true,
      concedeByCountEnabled: true,
      partAEnabled: false,
      order7KeystoneConcedeEnabled: false,
      layersEnforcementEnabled: false,
    });
    const p1Def = makeStep1Entry({ step1_idx: 0, side: 'DEFENDER', round: 'CR1', class: 'CLASS 1', quote: defQuote });
    const p1Chal = makeStep1Entry({ step1_idx: 1, side: 'CHALLENGER', round: 'DR1', class: 'CLASS 1', quote: chalQuote });
    const p2Flags = [
      makeFlag({ step1_idx: 0, evidence_quote: 'Matthew 1:19' }),
      makeFlag({ step1_idx: 1, evidence_quote: 'Matthew 1:16' }),
    ];

    const cp = {
      debate_id: 'p318-e2e',
      topic: 'Did Christ have a biological father?',
      rounds,
      canonical_checklist: { defender: [], challenger: [] },
      assume_check: { skipped: true, both_not_stated: [] },
      call_costs: [],
      bad_testimony_dashboard: {
        enabled: true,
        config: cfg,
        status: 'IN_PROGRESS',
        keystone_grants_entries: [],
        phase2_ledger: [defEntry, chalEntry],
        phase2_readings_by_round: {
          R2: {
            after_round: 2,
            p2_backup_audit: { attempt_status: 'OK', raw_text: '', error: null, elapsed_ms: 1 },
          },
        },
        phase2_pending_step: {
          after_round: 2,
          pre_reading_ledger: [defEntry, chalEntry],
          step2_sub_phase: 'P3',
          p1_admin_validation: {
            raised_count: 2,
            kept_count: 2,
            rejected_count: 0,
            held_link_question_count: 0,
            kept: [p1Def, p1Chal],
            rejected: [],
            held_link_questions: [],
            diagnostics: [],
          },
          p1_backup_validation: {
            raised_count: 0,
            kept_count: 0,
            rejected_count: 0,
            held_link_question_count: 0,
            kept: [],
            rejected: [],
            held_link_questions: [],
            diagnostics: [],
          },
          missed_class1_candidates: [],
          p2_record: {
            role: 'BACKUP_AUDIT_STEP2',
            stage: 'BAD_TESTIMONY_P2_R2_LUNA',
            model: 'moonshotai/kimi-k2.5',
            attempt_status: 'OK',
            attempts: [],
            parsed_count: 2,
            error: null,
          },
          p2_flags: p2Flags,
          facts_marked_not_stated: [],
        },
        warnings: [],
        phase2_reading_notes: [],
        unnumbered_l2_added: [],
        word_form_lines: [],
      },
    } as unknown as DebateCheckpoint;

    const transports = {
      db: {
        readVersesByRefs: async (refs: Array<{ book: string; chapter: number; verse: number }>) =>
          refs.map(r => ({ ...r, text: `KJV ${r.book} ${r.chapter}:${r.verse}` })),
      },
      llm: {
        call: async () => ({
          text: JSON.stringify({
            decisions: [
              {
                step1_idx: 0,
                action: 'KEEP',
                rationale: 'Admin keeps Defender circularity charge on served rows.',
                updated_entry: null,
                layers: validLayers('Admin keeps Defender line on Matthew 1:19, G435, and Genesis 4:1.'),
              },
              {
                step1_idx: 1,
                action: 'WITHDRAW',
                rationale: 'Admin withdraws Challenger circularity charge on served rows.',
                updated_entry: null,
                layers: validLayers('Admin clears Challenger line on Matthew 1:16, G1080, and Luke 1:34.'),
              },
            ],
            missed_class1_decisions: [],
          }),
          usage: {},
          cost_usd: 0,
        }),
      },
    } as unknown as OrchestratorTransports;

    const outCp = await stagePhase2ReadingsStep2(cp, transports, 2);
    const outLedger = outCp.bad_testimony_dashboard!.phase2_ledger;
    const outDef = outLedger.find(e => e.num === 1)!;
    const outChal = outLedger.find(e => e.num === 2)!;
    assert.equal(outChal.status, 'CLEARED_BY_BOTH_DASHBOARD_ADMINS', 'E2E P3 clears CHALLENGER entry cleanly');
    assert.equal(outChal.count, 0);
    assert.equal(outDef.status, 'OPEN', 'E2E P3 leaves un-withdrawn DEFENDER entry OPEN');
    assert.equal(outDef.count, 1);
  });
});
