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
  applyDefenderClearedByBothReaders,
  defenderClearedByBothEntries,
  isDefenderClearedByBoth,
  normalizeDefenderLineForExactClearMatch,
} from '../core/cleared_by_both_defender.ts';
import type { FourLayers } from '../core/verdict_ledger.ts';
import { stagePhase2ReadingsStep2 } from '../orchestrator/stages_dashboard.ts';
import type { DebateCheckpoint, OrchestratorTransports } from '../orchestrator/types.ts';

function validLayers(l4: string): FourLayers {
  return {
    l1: 'Matthew 1:19: "Then Joseph her husband, being a just [man], and not willing to make her a publick example, was minded to put her away privily."',
    l2: 'G435 aner: a man, husband.',
    l3: 'Genesis 4:1: "And Adam knew Eve his wife; and she conceived, and bare Cain." | Matthew 1:24: "Then Joseph being raised from sleep did as the angel of the Lord had bidden him, and took unto him his wife:"',
    links: {
      l1: 'Matthew 1:19 names Joseph her husband on the served row.',
      l2: 'G435 aner carries husband on the served lexicon sheet.',
      l3: 'Genesis 4:1 and Matthew 1:24 supply the stated rows cited in the block.',
    },
    l4,
  };
}

function invalidNoVerseLayers(l4: string): FourLayers {
  return {
    l1: 'NO VERSE [CR1] "So Joseph knew Mary his wife."',
    l2: 'NOT LAID',
    l3: '[CR1] "Genesis 4:1 gives the means."',
    links: {
      l1: 'The line cites the record directly.',
      l3: 'The supporting line stands in CR1.',
    },
    l4,
  };
}

function makeLedgerEntry(overrides: Partial<Phase2LedgerEntry> = {}): Phase2LedgerEntry {
  const side: BadTestimonySide = overrides.side || 'DEFENDER';
  const round = overrides.round || (side === 'DEFENDER' ? 'CR1' : 'DR1');
  const quote =
    overrides.quote ||
    'So Joseph knew Mary his wife within the espousal, before the withholding that begins at the taking.';
  return {
    num: 1,
    side,
    round,
    entered_after_round: 2,
    line_pos_in_round: 100,
    link_id: side === 'DEFENDER' ? 'D3' : 'C3',
    quote,
    class: 'CLASS 1',
    card: {
      l1_verse: 'Matthew 1:18 "before they came together, she was found with child of the Holy Ghost"',
      l2_lexicon: {
        strong: 'G4905',
        served_gloss_check: 'MATCHES_SHEET',
        served_gloss_snippet: 'to convene, come together',
      },
      l3_support: 'Matthew 1:25, Genesis 4:1',
      l4_footing: {
        tagged_l4: true,
        lower_layers_shown: 3,
        disputed_ground_used: '[CR1] Genesis 4:1 gives the means.',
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
  const side: BadTestimonySide = overrides.side || 'DEFENDER';
  const round = overrides.round || (side === 'DEFENDER' ? 'CR1' : 'DR1');
  const quote =
    overrides.quote ||
    'So Joseph knew Mary his wife within the espousal, before the withholding that begins at the taking.';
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
      l1_verse: 'Matthew 1:18',
      l2_lexicon: { strong: 'G4905', served_gloss_check: 'MATCHES_SHEET', served_gloss_snippet: 'come together' },
      l3_support: 'Matthew 1:25',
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
    evidence_quote: 'Matthew 1:19 names Joseph her husband.',
    suggested_curing_quote: null,
    explanation: 'The Defender line rests on quoted rows without assuming the topic answer.',
    evidence_verified: true,
    layers: validLayers('Backup clears Defender line on Matthew 1:19, G435, and Genesis 4:1.'),
    ...overrides,
  };
}

function makeDecision(overrides: Partial<BadTestimonySendBackDecision> = {}): BadTestimonySendBackDecision {
  return {
    step1_idx: 0,
    action: 'WITHDRAW',
    rationale: 'Admin agrees and withdraws the circularity charge on the served rows.',
    updated_entry: null,
    layers: validLayers('Admin clears Defender line because the quoted verses stand without circularity.'),
    ...overrides,
  };
}

describe('phase317 Defender cleared-by-both readers (Ruling 326 Defender-only)', () => {
  it('1. clears OPEN and ANSWER_DISPUTED Defender entries, preserves both statements/layers, counts 0 across all downstream callers, and leaves Challenger untouched', () => {
    const defOpen = makeLedgerEntry({ num: 1, side: 'DEFENDER', round: 'CR1', link_id: 'D3', status: 'OPEN', count: 1 });
    const defDisp = makeLedgerEntry({
      num: 2,
      side: 'DEFENDER',
      round: 'CR2',
      link_id: 'D4',
      quote: 'Davidic seed requires real descent from David according to the flesh.',
      status: 'DISPUTED',
      dispute_kind: 'ANSWER_DISPUTED',
      count: 1,
    });
    const chalOpen = makeLedgerEntry({
      num: 3,
      side: 'CHALLENGER',
      round: 'DR1',
      link_id: 'C3',
      quote: 'The passive verb in Matthew 1:16 excludes Joseph as biological father.',
      status: 'OPEN',
      count: 1,
    });
    const defExtra1 = makeLedgerEntry({ num: 4, side: 'DEFENDER', round: 'CR2', link_id: 'D1', quote: 'Other open fault one.', status: 'OPEN', count: 1 });
    const defExtra2 = makeLedgerEntry({ num: 5, side: 'DEFENDER', round: 'CR3', link_id: 'D2', quote: 'Other open fault two.', status: 'OPEN', count: 1 });

    const step1 = [
      makeStep1Entry({ step1_idx: 0, side: 'DEFENDER', round: 'CR1', quote: defOpen.quote }),
      makeStep1Entry({ step1_idx: 1, side: 'DEFENDER', round: 'CR2', quote: defDisp.quote }),
      makeStep1Entry({ step1_idx: 2, side: 'CHALLENGER', round: 'DR1', quote: chalOpen.quote }),
    ];
    const flags = [makeFlag({ step1_idx: 0 }), makeFlag({ step1_idx: 1 }), makeFlag({ step1_idx: 2 })];
    const decs = [makeDecision({ step1_idx: 0 }), makeDecision({ step1_idx: 1 }), makeDecision({ step1_idx: 2 })];

    const res = applyDefenderClearedByBothReaders({
      ledger: [defOpen, defDisp, chalOpen, defExtra1, defExtra2],
      adminStep1Kept: step1,
      p2Flags: flags,
      p3Decisions: decs,
      afterRound: 3,
    });

    assert.deepEqual(res.clearedNums, [1, 2], 'Only DEFENDER entries clear in Commit 1');
    assert.equal(res.ledger[0].status, 'CLEARED_BY_BOTH_DASHBOARD_ADMINS');
    assert.equal(res.ledger[0].count, 0);
    assert.ok(isDefenderClearedByBoth(res.ledger[0]));
    assert.ok(res.ledger[0].cleared_by_both?.admin_statement.includes('withdraws'));
    assert.ok(res.ledger[0].cleared_by_both?.backup_statement.includes('quoted rows'));
    assert.equal(res.ledger[1].status, 'CLEARED_BY_BOTH_DASHBOARD_ADMINS');
    assert.equal(res.ledger[1].dispute_kind, null);
    assert.equal(res.ledger[1].count, 0);
    // Ruling 326 Challenger seat isolation: Challenger P2+P3 pair MUST NOT clear Challenger entry in Commit 1!
    assert.equal(res.ledger[2].status, 'OPEN', 'Commit 1 (DEFENDER ONLY) MUST leave Challenger entry OPEN');
    assert.equal(res.ledger[2].count, 1);
    assert.equal(defenderClearedByBothEntries(res.ledger).length, 2);

    // Downstream callers: computePhase2ConcedeCounts, countedLinesOf, applyP5ResponseUpdates, page extras, Part A, transcript, student report, concede validation
    const counts = computePhase2ConcedeCounts(res.ledger, [], { concedeByCountEnabled: true });
    assert.equal(counts.counts_by_side.DEFENDER, 2, 'Cleared Defender rows count 0 (only 2 remaining OPEN count -> no 3rd-strike concede)');
    assert.equal(counts.counts_by_side.CHALLENGER, 1, 'Challenger count stays 1 untouched');
    assert.equal(counts.entered_conceded_links.length, 0);
    assert.deepEqual(countedLinesOf(res.ledger, 'DEFENDER').map(e => e.num), [4, 5]);
    assert.deepEqual(countedLinesOf(res.ledger, 'CHALLENGER').map(e => e.num), [3]);

    // applyP5ResponseUpdates skips cleared Defender rows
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
      held_layer_decisions: [{ side: 'DEFENDER', reason: 'test' }],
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
    assert.equal(btPageItems.filter(x => x.side === 'DEFENDER').length, 2, 'Cleared Defender entries do NOT consume BAD TESTIMONY page numbers');
    assert.equal(btPageItems.filter(x => x.side === 'CHALLENGER').length, 1);

    const partA = formatDashboardPartABlock(dashState);
    assert.ok(partA.includes('CLEARED BY BOTH DASHBOARD ADMINS | counts 0'));
    assert.ok(partA.includes('First Dashboard admin: Admin agrees'));
    assert.ok(partA.includes('Second Dashboard admin: The Defender line rests'));
    assert.ok(partA.includes('COUNT: 2 of 2 allowed'));

    const transcript = renderBadTestimonyDashboardTranscriptSection(dashState);
    assert.ok(transcript.includes('CLEARED BY BOTH DASHBOARD ADMINS (counts 0)'));
    assert.ok(transcript.includes('First Dashboard admin clearing layers:'));
    assert.ok(transcript.includes('Second Dashboard admin clearing layers:'));
    assert.ok(!transcript.includes('[object Object]'));

    const student = buildStudentBadTestimonyReportJson(dashState, [], {}, new Map(), new Map());
    assert.ok(student);
    const clearedItem = student!.items.find(x => x.quote === defOpen.quote);
    assert.ok(clearedItem);
    assert.equal(clearedItem!.side_action, 'CLEARED BY BOTH DASHBOARD ADMINS');
    assert.ok(clearedItem!.second_line.includes('CLEARED BY BOTH DASHBOARD ADMINS'));
    assert.equal(clearedItem!.fault_line, null);

    // validateConcedeAnswersVsAcknowledgment excludes cleared Defender lines from active counted lines
    const ackCheck = validateConcedeAnswersVsAcknowledgment([], [], [], res.ledger, dashState);
    assert.equal(ackCheck.valid, true);
    assert.deepEqual(ackCheck.defects, []);
  });

  it('2. matches CLASS 1 quotes word-for-word after stripping leading [L4] and rejects non-exact quotes', () => {
    const raw = 'So Joseph knew Mary his wife within the espousal.';
    assert.equal(
      normalizeDefenderLineForExactClearMatch(`[L4] ${raw}`, 'CLASS 1'),
      normalizeDefenderLineForExactClearMatch(raw, 'CLASS 1'),
    );
    assert.notEqual(
      normalizeDefenderLineForExactClearMatch(`[L4] ${raw}`, 'CLASS 2'),
      normalizeDefenderLineForExactClearMatch(raw, 'CLASS 2'),
      'Only CLASS 1 strips leading [L4]',
    );

    const ex = makeLedgerEntry({ num: 1, side: 'DEFENDER', class: 'CLASS 1', quote: `[L4] ${raw}` });
    const exactRes = applyDefenderClearedByBothReaders({
      ledger: [ex],
      adminStep1Kept: [makeStep1Entry({ step1_idx: 0, side: 'DEFENDER', class: 'CLASS 1', quote: raw })],
      p2Flags: [makeFlag({ step1_idx: 0 })],
      p3Decisions: [makeDecision({ step1_idx: 0 })],
      afterRound: 2,
    });
    assert.deepEqual(exactRes.clearedNums, [1]);

    const partialRes = applyDefenderClearedByBothReaders({
      ledger: [ex],
      adminStep1Kept: [makeStep1Entry({ step1_idx: 0, side: 'DEFENDER', class: 'CLASS 1', quote: 'So Joseph knew Mary his wife' })],
      p2Flags: [makeFlag({ step1_idx: 0 })],
      p3Decisions: [makeDecision({ step1_idx: 0 })],
      afterRound: 2,
    });
    assert.deepEqual(partialRes.clearedNums, [], 'Non-exact substring quote must be refused');
    assert.equal(partialRes.ledger[0].status, 'OPEN');
  });

  it('3. enforces SAME CLASS ONLY and NEVER touches cured, ANSWERED, NOT_SHOWN, or ENTRY_MISMATCH Defender entries', () => {
    const quote = 'The seed of David proceeds from his body according to the flesh.';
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
    const ledger = statuses.map(s => makeLedgerEntry({ side: 'DEFENDER', quote, class: 'CLASS 1', ...s }));
    const res = applyDefenderClearedByBothReaders({
      ledger,
      adminStep1Kept: [makeStep1Entry({ step1_idx: 0, side: 'DEFENDER', class: 'CLASS 1', quote })],
      p2Flags: [makeFlag({ step1_idx: 0 })],
      p3Decisions: [makeDecision({ step1_idx: 0 })],
      afterRound: 3,
    });
    assert.deepEqual(res.clearedNums, [], 'Cured, ANSWERED, NOT_SHOWN, ENTRY_MISMATCH, and different-class rows must NOT clear');
    assert.equal(res.ledger[7].status, 'OPEN', 'CLASS 2 entry must NOT clear on CLASS 1 withdrawal');
  });

  it('4. requires BOTH valid layers AND valid statement on BOTH readers, enforces CLASS 1 NO VERSE ban, and refuses one reader alone', () => {
    const ex = makeLedgerEntry({ num: 1, side: 'DEFENDER', class: 'CLASS 1' });
    const step1 = [makeStep1Entry({ step1_idx: 0, side: 'DEFENDER', class: 'CLASS 1' })];

    // Wrong case A: backup only (no admin WITHDRAW)
    assert.deepEqual(
      applyDefenderClearedByBothReaders({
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
      applyDefenderClearedByBothReaders({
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
      applyDefenderClearedByBothReaders({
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
      applyDefenderClearedByBothReaders({
        ledger: [ex],
        adminStep1Kept: step1,
        p2Flags: [makeFlag({ step1_idx: 0, explanation: 'ok' })],
        p3Decisions: [makeDecision({ step1_idx: 0 })],
        afterRound: 3,
      }).clearedNums,
      [],
    );
    assert.deepEqual(
      applyDefenderClearedByBothReaders({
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
      applyDefenderClearedByBothReaders({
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
    const exC2 = makeLedgerEntry({ num: 2, side: 'DEFENDER', class: 'CLASS 2' });
    const step1C2 = [makeStep1Entry({ step1_idx: 0, side: 'DEFENDER', class: 'CLASS 2' })];
    const okC2Full = applyDefenderClearedByBothReaders({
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
        l1: 'NO VERSE [CR1] "So Joseph knew Mary his wife."',
        l2: 'G435 aner: a man, husband.',
        l3: '[CR1] "Genesis 4:1 gives the means."',
        links: {
          l1: 'The line cites the record directly in CR1.',
          l2: 'G435 aner carries husband on the served lexicon sheet.',
          l3: 'The supporting line stands in CR1.',
        },
        l4: 'NO VERSE valid on CLASS 2 with two lower layers shown.',
      };
      const okC2NoVerse = applyDefenderClearedByBothReaders({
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

  it('5. Rule 5 keystone test: Defender keystone link (D5) clears to count=0 when valid and stays conceded when layers missing', () => {
    const d1 = makeLedgerEntry({ num: 1, side: 'DEFENDER', round: 'CR1', link_id: 'D1', quote: 'First Defender fault.' });
    const d2 = makeLedgerEntry({ num: 2, side: 'DEFENDER', round: 'CR2', link_id: 'D2', quote: 'Second Defender fault.' });
    const ks = makeLedgerEntry({ num: 3, side: 'DEFENDER', round: 'CR3', link_id: 'D5', quote: 'Defender keystone fault line.' });

    // Before clearing: 3 strikes concedes keystone D5
    const beforeCounts = computePhase2ConcedeCounts([d1, d2, ks], [], { concedeByCountEnabled: true });
    assert.ok(beforeCounts.entered_conceded_links.some(ec => ec.side === 'DEFENDER' && ec.id === 'D5'));

    // Wrong case: missing layers on keystone withdrawal leaves D5 conceded
    const badKs = applyDefenderClearedByBothReaders({
      ledger: [d1, d2, ks],
      adminStep1Kept: [makeStep1Entry({ step1_idx: 0, side: 'DEFENDER', round: 'CR3', quote: ks.quote })],
      p2Flags: [makeFlag({ step1_idx: 0 })],
      p3Decisions: [makeDecision({ step1_idx: 0, layers: null })],
      afterRound: 3,
    });
    assert.deepEqual(badKs.clearedNums, []);
    assert.ok(
      computePhase2ConcedeCounts(badKs.ledger, [], { concedeByCountEnabled: true }).entered_conceded_links.some(
        ec => ec.side === 'DEFENDER' && ec.id === 'D5',
      ),
    );

    // Right case: valid layers + statements clear D5 entry -> count drops from 3 to 2 -> D5 NOT conceded by count
    const goodKs = applyDefenderClearedByBothReaders({
      ledger: [d1, d2, ks],
      adminStep1Kept: [makeStep1Entry({ step1_idx: 0, side: 'DEFENDER', round: 'CR3', quote: ks.quote })],
      p2Flags: [makeFlag({ step1_idx: 0 })],
      p3Decisions: [makeDecision({ step1_idx: 0 })],
      afterRound: 3,
    });
    assert.deepEqual(goodKs.clearedNums, [3]);
    const afterCounts = computePhase2ConcedeCounts(goodKs.ledger, [], { concedeByCountEnabled: true });
    assert.equal(afterCounts.counts_by_side.DEFENDER, 2);
    assert.equal(afterCounts.entered_conceded_links.length, 0);
  });

  it('6. WALL-20860 B Form 1 & Form 2: multi-line [A, B] or duplicate admin card held in adminStep2Kept blocks clearing Defender entry', () => {
    const lineA = 'So Joseph knew Mary his wife within the espousal period.';
    const lineB = 'Therefore the Davidic seed passed through Joseph in the flesh.';
    const multi = makeLedgerEntry({
      num: 1,
      side: 'DEFENDER',
      round: 'CR1',
      quote: lineA,
      count: 2,
      laid_in_rounds: ['CR1', 'CR2'],
      laid_quotes: [lineA, lineB],
    });
    const step1 = [makeStep1Entry({ step1_idx: 0, side: 'DEFENDER', round: 'CR1', quote: lineA })];

    // Form 1 blocked when lineB is held in adminStep2Kept
    const blocked1 = applyDefenderClearedByBothReaders({
      ledger: [multi],
      adminStep1Kept: step1,
      adminStep2Kept: [makeStep1Entry({ step1_idx: 1, side: 'DEFENDER', round: 'CR2', quote: lineB })],
      p2Flags: [makeFlag({ step1_idx: 0 })],
      p3Decisions: [makeDecision({ step1_idx: 0 })],
      afterRound: 3,
    });
    assert.deepEqual(blocked1.clearedNums, []);
    assert.equal(blocked1.ledger[0].count, 2);

    // Form 2 blocked when duplicate card on lineA is held in adminStep2Kept
    const blocked2 = applyDefenderClearedByBothReaders({
      ledger: [multi],
      adminStep1Kept: step1,
      adminStep2Kept: [makeStep1Entry({ step1_idx: 1, side: 'DEFENDER', round: 'CR1', quote: lineA })],
      p2Flags: [makeFlag({ step1_idx: 0 })],
      p3Decisions: [makeDecision({ step1_idx: 0 })],
      afterRound: 3,
    });
    assert.deepEqual(blocked2.clearedNums, []);

    // Clears cleanly to 0 when adminStep2Kept has no same-side same-class card overlapping A or B
    const cleared = applyDefenderClearedByBothReaders({
      ledger: [multi],
      adminStep1Kept: step1,
      adminStep2Kept: [makeStep1Entry({ step1_idx: 1, side: 'DEFENDER', round: 'CR2', class: 'CLASS 3', quote: lineB })],
      p2Flags: [makeFlag({ step1_idx: 0 })],
      p3Decisions: [makeDecision({ step1_idx: 0 })],
      afterRound: 3,
    });
    assert.deepEqual(cleared.clearedNums, [1]);
    assert.equal(cleared.ledger[0].count, 0);
  });

  it('7. WALL-20889 A & ONE_STEP_COUNTS_ONCE: cleared Defender CLASS 1 allows re-entry in CLASS 2/3/4 + Class 2 link question while same-class CLASS 1 stays closed, and withOneStepCountedOnce never mutates cleared row', () => {
    const prevOnce = process.env.ONE_STEP_COUNTS_ONCE_ENABLED;
    const prevCirc = process.env.CIRCULAR_CHECKS_ENABLED;
    process.env.ONE_STEP_COUNTS_ONCE_ENABLED = '1';
    process.env.CIRCULAR_CHECKS_ENABLED = '1';
    try {
      const quote = 'So Joseph knew Mary his wife within the espousal before the taking.';
      const rounds = {
        CR1: `DECLARED CHAIN\nD5: KEYSTONE: Joseph was his biological father.\n[L4] ${quote}`,
        DR1: 'DECLARED CHAIN\nC5: KEYSTONE: No man begot him.',
      };
      const clearedDef = makeLedgerEntry({
        num: 1,
        side: 'DEFENDER',
        round: 'CR1',
        link_id: 'D5',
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
      const glmC1 = makeStep1Entry({ step1_idx: 0, side: 'DEFENDER', round: 'CR1', class: 'CLASS 1', quote });
      const sameClass = matchDualReaderEntries([glmC1], [glmC1], [clearedDef], 3, rounds);
      assert.equal(sameClass.length, 1, 'Same-class CLASS 1 re-charge stays closed');
      assert.equal(sameClass[0].status, 'CLEARED_BY_BOTH_DASHBOARD_ADMINS');
      assert.equal(sameClass[0].glm_circular_checks, undefined);

      // Different-class CLASS 3 charge on same line enters cleanly
      const glmC3 = makeStep1Entry({ step1_idx: 0, side: 'DEFENDER', round: 'CR1', class: 'CLASS 3', quote });
      const diffClass = matchDualReaderEntries([glmC3], [glmC3], [clearedDef], 3, rounds);
      assert.equal(diffClass.length, 2, 'Different-class CLASS 3 enters on Defender line cleared of CLASS 1');
      assert.equal(diffClass[1].class, 'CLASS 3');
      assert.equal(diffClass[1].count, 1);

      // Class 2 link question decision on same line (cleared of CLASS 1) enters as CLASS 2
      const c2Held = {
        entry: makeStep1Entry({ step1_idx: 0, side: 'DEFENDER', round: 'CR1', class: 'CLASS 2', quote }),
        reason: 'Needs Class 2 link check.',
      } as unknown as Parameters<typeof applyClass2LinkQuestionDecisionsToLedger>[0]['confirmed'][number]['held'];
      const c2Decision = {
        step1_idx: 0,
        side: 'DEFENDER' as const,
        round: 'CR1' as const,
        quote,
        outcome: 'CONFIRMED_NO_LINK_SHOWN' as const,
        answer: 'NO LINK SHOWN' as const,
        unlinked_part: 'within the espousal',
        layers: validLayers('CLASS 2 link question confirmed unlinked part.'),
        reason_held: null,
      } as unknown as Parameters<typeof applyClass2LinkQuestionDecisionsToLedger>[0]['confirmed'][number]['decision'];
      const afterLq = applyClass2LinkQuestionDecisionsToLedger({
        existingLedger: [clearedDef],
        confirmed: [{ held: c2Held, decision: c2Decision }],
        afterRound: 3,
        rounds,
      });
      assert.equal(afterLq.length, 2, 'CLASS 2 link question enters on Defender line cleared of CLASS 1');
      assert.equal(afterLq[1].class, 'CLASS 2');

      const clearedDefC2: Phase2LedgerEntry = { ...clearedDef, class: 'CLASS 2' };
      const afterLqSame = applyClass2LinkQuestionDecisionsToLedger({
        existingLedger: [clearedDefC2],
        confirmed: [{ held: c2Held, decision: c2Decision }],
        afterRound: 3,
        rounds,
      });
      assert.equal(afterLqSame.length, 1, 'CLASS 2 link question stays closed on Defender line cleared of CLASS 2');
    } finally {
      if (prevOnce === undefined) delete process.env.ONE_STEP_COUNTS_ONCE_ENABLED;
      else process.env.ONE_STEP_COUNTS_ONCE_ENABLED = prevOnce;
      if (prevCirc === undefined) delete process.env.CIRCULAR_CHECKS_ENABLED;
      else process.env.CIRCULAR_CHECKS_ENABLED = prevCirc;
    }
  });

  it('8. E2E stagePhase2ReadingsStep2 (P3): clears Defender entry in same reading, holds other-class entry, and leaves Challenger entry untouched', async () => {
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
      debate_id: 'p317-e2e',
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
                action: 'WITHDRAW',
                rationale: 'Admin withdraws Defender circularity charge on served rows.',
                updated_entry: null,
                layers: validLayers('Admin clears Defender line on Matthew 1:19, G435, and Genesis 4:1.'),
              },
              {
                step1_idx: 1,
                action: 'KEEP',
                rationale: 'Admin keeps Challenger circularity charge on served rows.',
                updated_entry: null,
                layers: validLayers('Admin keeps Challenger line on Matthew 1:16, G1080, and Luke 1:34.'),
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
    assert.equal(outDef.status, 'CLEARED_BY_BOTH_DASHBOARD_ADMINS', 'E2E P3 clears DEFENDER entry cleanly');
    assert.equal(outDef.count, 0);
    assert.equal(outChal.status, 'OPEN', 'E2E P3 leaves un-withdrawn CHALLENGER entry OPEN');
    assert.equal(outChal.count, 1);
  });
});
