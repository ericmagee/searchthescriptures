import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  applyClearedByBothReaders,
  applyP5ResponseUpdates,
  buildStudentBadTestimonyReportJson,
  buildUserPromptStep1,
  collectPageNumberedItems,
  computePhase2ConcedeCounts,
  countedLinesOf,
  formatDashboardPartABlock,
  formatDebaterOpenEntriesBlock,
  matchDualReaderEntries,
  normalizeLineForExactClearMatch,
  renderBadTestimonyDashboardTranscriptSection,
  resolveBadTestimonyDashboardConfig,
  type BadTestimonyBackupAuditFlag,
  type BadTestimonyDashboardState,
  type BadTestimonySendBackDecision,
  type BadTestimonySide,
  type BadTestimonyValidatedEntry,
  type Phase2LedgerEntry,
} from '../core/bad_testimony_dashboard.ts';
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
    link_id: side === 'DEFENDER' ? 'D5' : 'C4',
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
      quote_verified_verbatim: true,
      quote_in_l4_block: true,
      lower_layers_count_deterministic: 3,
      lower_layers_count_reported: 3,
      lower_layers_mismatch: false,
      strong_verified_against_sheet: true,
      curing_quote_verified: false,
    },
    ...overrides,
  };
}

function makeP2Flag(overrides: Partial<BadTestimonyBackupAuditFlag> = {}): BadTestimonyBackupAuditFlag {
  return {
    step1_idx: 0,
    flag_type: 'FLAG_FALSE_POSITIVE',
    reason_code: 'NOT_A_FAULT',
    evidence_quote: 'Genesis 4:1 gives the means: a husband knows his wife and she conceives.',
    suggested_curing_quote: null,
    explanation: 'The quoted grounds for the step are rows, not the side answer itself.',
    evidence_verified: true,
    layers: validLayers('The block gives row-based grounds, so circular footing is not shown under Class 1.'),
    ...overrides,
  };
}

function makeP3Withdraw(overrides: Partial<BadTestimonySendBackDecision> = {}): BadTestimonySendBackDecision {
  return {
    step1_idx: 0,
    action: 'WITHDRAW',
    rationale: 'FLAG_FALSE_POSITIVE is right. The words given as reason are rows, so no CLASS 1 fault existed.',
    updated_entry: null,
    layers: validLayers('Not CLASS 1: the reason given is rows, not the answer.'),
    ...overrides,
  };
}

function makeDashboardState(ledger: Phase2LedgerEntry[]): BadTestimonyDashboardState {
  const cfg = resolveBadTestimonyDashboardConfig({
    enabled: true,
    partAEnabled: true,
    readingsEnabled: true,
    concedeByCountEnabled: true,
    acknowledgmentEnabled: true,
    studentViewEnabled: true,
  });
  return {
    enabled: true,
    config: cfg,
    keystone_grants_entries: [
      {
        entry_id: 'BT-K-DEFENDER',
        side: 'DEFENDER',
        keystone_num: 1,
        keystone_id: 'D1',
        keystone_round: 'CR1',
        keystone_line: 'Joseph was the biological father of Jesus.',
        grants: [],
        other_side_called_grants: [],
        later_restated_keystone_lines: [],
        opponent_contradiction_charges: [],
        other_link_charges: [],
      },
      {
        entry_id: 'BT-K-CHALLENGER',
        side: 'CHALLENGER',
        keystone_num: 2,
        keystone_id: 'C1',
        keystone_round: 'DR1',
        keystone_line: 'Joseph was not the biological father of Jesus.',
        grants: [],
        other_side_called_grants: [],
        later_restated_keystone_lines: [],
        opponent_contradiction_charges: [],
        other_link_charges: [],
      },
    ],
    phase2_ledger: ledger,
    phase2_entered_conceded: [],
    final_entries: [],
    missed_class1_candidates: [],
    backup_audit_flags: [],
    admin_sendback_decisions: [],
    admin_sendback_missed_class1_decisions: [],
    sign_offs: [],
    warnings: [],
  } as unknown as BadTestimonyDashboardState;
}

describe('Phase 302: WALL-20828 D / 20838 #1 / 20840 -- A Line Cleared By Both Dashboard Readers', () => {
  it('clears OPEN and ANSWER_DISPUTED entries on BOTH sides alike, preserves record + both statements, and counts 0', () => {
    for (const side of ['DEFENDER', 'CHALLENGER'] as const) {
      for (const init of [
        { status: 'OPEN' as const, dispute_kind: null, count: 2 },
        { status: 'DISPUTED' as const, dispute_kind: 'ANSWER_DISPUTED' as const, count: 0 },
      ]) {
        const quote =
          side === 'DEFENDER'
            ? 'So Joseph knew Mary his wife within the espousal, before the withholding that begins at the taking.'
            : 'With the begetting in her being of the Holy Ghost, the flesh line stands on the stated rows.';
        const entry = makeLedgerEntry({
          num: 1,
          side,
          quote,
          status: init.status,
          dispute_kind: init.dispute_kind,
          dispute_note: init.status === 'DISPUTED' ? 'Prior answer dispute.' : null,
          count: init.count,
        });
        const res = applyClearedByBothReaders({
          ledger: [entry],
          adminStep1Kept: [makeStep1Entry({ side, quote })],
          p2Flags: [makeP2Flag()],
          p3Decisions: [makeP3Withdraw()],
          afterRound: 4,
        });

        assert.deepEqual(res.clearedNums, [1]);
        assert.equal(res.ledger.length, 1, 'entry must NOT be removed from phase2_ledger');
        const cleared = res.ledger[0];
        assert.equal(cleared.status, 'CLEARED_BY_BOTH_DASHBOARD_ADMINS');
        assert.equal(cleared.count, 0);
        assert.equal(cleared.dispute_kind, null);
        assert.equal(cleared.dispute_note, null);
        assert.ok(cleared.cleared_by_both);
        assert.equal(cleared.cleared_by_both!.after_round, 4);
        assert.equal(
          cleared.cleared_by_both!.backup_statement,
          'The quoted grounds for the step are rows, not the side answer itself.',
        );
        assert.equal(
          cleared.cleared_by_both!.admin_statement,
          'FLAG_FALSE_POSITIVE is right. The words given as reason are rows, so no CLASS 1 fault existed.',
        );

        // Counts 0 across every counting helper
        const counts = computePhase2ConcedeCounts(res.ledger);
        assert.equal(counts.counts_by_side[side], 0);
        assert.equal(counts.entered_conceded_links.length, 0);
        assert.equal(countedLinesOf(res.ledger, side).length, 0);

        // Not shown as open to debater
        const openBlk = formatDebaterOpenEntriesBlock(res.ledger, side, 4);
        assert.equal(openBlk, 'YOUR OPEN ENTRIES: NONE.');

        // P5 response updates never touch a cleared entry
        const afterP5 = applyP5ResponseUpdates(
          res.ledger,
          [{ num: 1, laid_again: true, response: 'NONE', layers_round: null, response_quote: null, carries: null, why: 'test' }],
          [{ num: 1, laid_again: true, response: 'NONE', layers_round: null, response_quote: null, carries: null, why: 'test' }],
          4,
          {},
        );
        assert.equal(afterP5[0].status, 'CLEARED_BY_BOTH_DASHBOARD_ADMINS');
        assert.equal(afterP5[0].count, 0);

        // matchDualReaderEntries never re-enters a cleared entry
        const afterMatch = matchDualReaderEntries(
          [makeStep1Entry({ side, quote })],
          [makeStep1Entry({ side, quote })],
          res.ledger,
          4,
          {},
          [],
        );
        assert.equal(afterMatch.length, 1);
        assert.equal(afterMatch[0].status, 'CLEARED_BY_BOTH_DASHBOARD_ADMINS');
        assert.equal(afterMatch[0].count, 0);

        // Judges' page (THE POSITIONS) prints exact CLEARED BY BOTH DASHBOARD ADMINS + both statements + counts 0
        // and does NOT number it for judge YES/NO acknowledgment (WALL-20848 A)
        const state = makeDashboardState(res.ledger);
        const page = formatDashboardPartABlock(state);
        assert.ok(
          page.includes('CLEARED BY BOTH DASHBOARD ADMINS'),
          `THE POSITIONS must print CLEARED BY BOTH DASHBOARD ADMINS for ${side}`,
        );
        assert.ok(!page.includes('CLEARED BY BOTH READERS'));
        assert.ok(page.includes(quote), `THE POSITIONS must preserve the entry quote for ${side}`);
        assert.ok(page.includes('counts 0'));
        assert.ok(
          page.includes(
            'First Dashboard admin: FLAG_FALSE_POSITIVE is right. The words given as reason are rows, so no CLASS 1 fault existed.',
          ),
        );
        assert.ok(
          page.includes(
            'Second Dashboard admin: The quoted grounds for the step are rows, not the side answer itself.',
          ),
        );
        assert.ok(page.includes('COUNT: 0 of 2 allowed'));

        const numbered = collectPageNumberedItems(state);
        assert.equal(
          numbered.all_items.filter(it => it.section === 'BAD_TESTIMONY').length,
          0,
          'CLEARED BY BOTH DASHBOARD ADMINS must NOT become a numbered BAD_TESTIMONY acknowledgment item',
        );

        // Transcript & student report preserve it with CLEARED BY BOTH DASHBOARD ADMINS, zero [object Object], and fault_line = null
        const transcript = renderBadTestimonyDashboardTranscriptSection(state);
        assert.ok(transcript.includes('CLEARED BY BOTH DASHBOARD ADMINS'));
        assert.ok(!transcript.includes('CLEARED BY BOTH READERS'));
        assert.ok(transcript.includes('First Dashboard admin:'));
        assert.ok(transcript.includes('Second Dashboard admin:'));
        assert.ok(transcript.includes('First Dashboard admin clearing layers:'));
        assert.ok(transcript.includes('Second Dashboard admin clearing layers:'));
        assert.ok(!transcript.includes('[object Object]'), 'clearing layers [LINKS] must never print [object Object]');
        assert.ok(transcript.includes('[LINKS] L1:'));

        const studentJson = buildStudentBadTestimonyReportJson(state, [], {});
        assert.ok(studentJson);
        assert.equal(studentJson!.items.length, 1);
        assert.equal(studentJson!.items[0].status, 'CLEARED_BY_BOTH_DASHBOARD_ADMINS');
        assert.equal(studentJson!.items[0].fault_line, null);
        assert.ok(studentJson!.items[0].second_line.includes('CLEARED BY BOTH DASHBOARD ADMINS'));
        assert.ok(!studentJson!.items[0].second_line.includes('CLEARED BY BOTH READERS'));
        assert.ok(studentJson!.items[0].second_line.includes('First Dashboard admin:'));
        assert.ok(studentJson!.items[0].second_line.includes('Second Dashboard admin:'));
      }
    }
  });

  it('matches CLASS 1 quotes word-for-word after stripping leading [L4] (20829 C, 20836 A) and rejects non-exact quotes', () => {
    const bareQuote = 'So Joseph knew Mary his wife within the espousal, before the withholding that begins at the taking.';
    const taggedQuote = `[L4] ${bareQuote}`;

    assert.equal(
      normalizeLineForExactClearMatch(taggedQuote, 'CLASS 1'),
      normalizeLineForExactClearMatch(bareQuote, 'CLASS 1'),
    );

    // Leading [L4] on P1 quote clears bare entered quote
    const res1 = applyClearedByBothReaders({
      ledger: [makeLedgerEntry({ quote: bareQuote, class: 'CLASS 1' })],
      adminStep1Kept: [makeStep1Entry({ quote: taggedQuote, class: 'CLASS 1' })],
      p2Flags: [makeP2Flag()],
      p3Decisions: [makeP3Withdraw()],
      afterRound: 4,
    });
    assert.deepEqual(res1.clearedNums, [1]);
    assert.equal(res1.ledger[0].status, 'CLEARED_BY_BOTH_DASHBOARD_ADMINS');

    // One-word difference (even with high overlap) MUST NOT clear
    const alteredQuote = 'So Joseph knew Mary his wife within the espousal, before the withholding at the taking.';
    const resDiff = applyClearedByBothReaders({
      ledger: [makeLedgerEntry({ quote: bareQuote, class: 'CLASS 1' })],
      adminStep1Kept: [makeStep1Entry({ quote: alteredQuote, class: 'CLASS 1' })],
      p2Flags: [makeP2Flag()],
      p3Decisions: [makeP3Withdraw()],
      afterRound: 4,
    });
    assert.deepEqual(resDiff.clearedNums, []);
    assert.equal(resDiff.ledger[0].status, 'OPEN');
    assert.equal(resDiff.ledger[0].count, 1);
  });

  it('enforces SAME CLASS ONLY and NEVER touches cured entries (W4 20830 B)', () => {
    const quote = 'So Joseph knew Mary his wife within the espousal, before the withholding that begins at the taking.';

    // Wrong class: entered as CLASS 2, cleared as CLASS 1 -> untouched
    const wrongClass = applyClearedByBothReaders({
      ledger: [makeLedgerEntry({ class: 'CLASS 2', quote, count: 1 })],
      adminStep1Kept: [makeStep1Entry({ class: 'CLASS 1', quote })],
      p2Flags: [makeP2Flag()],
      p3Decisions: [makeP3Withdraw()],
      afterRound: 4,
    });
    assert.deepEqual(wrongClass.clearedNums, []);
    assert.equal(wrongClass.ledger[0].status, 'OPEN');
    assert.equal(wrongClass.ledger[0].count, 1);

    // Every cured / non-eligible status stays completely untouched (and cured entries keep their count!)
    for (const status of [
      'WITHDRAWN',
      'NARROWED',
      'LAYERS_SHOWN',
      'CORRECTED_BY_SIDE',
      'ANSWERED',
      'NOT_SHOWN',
    ] as const) {
      const initCount = status === 'WITHDRAWN' || status === 'NARROWED' || status === 'LAYERS_SHOWN' ? 1 : 0;
      const res = applyClearedByBothReaders({
        ledger: [makeLedgerEntry({ status, quote, count: initCount })],
        adminStep1Kept: [makeStep1Entry({ quote })],
        p2Flags: [makeP2Flag()],
        p3Decisions: [makeP3Withdraw()],
        afterRound: 4,
      });
      assert.deepEqual(res.clearedNums, [], `status ${status} must NOT be touched`);
      assert.equal(res.ledger[0].status, status);
      assert.equal(res.ledger[0].count, initCount);
    }

    // Never-entered ENTRY_MISMATCH stays untouched
    const mismatchRes = applyClearedByBothReaders({
      ledger: [makeLedgerEntry({ status: 'DISPUTED', dispute_kind: 'ENTRY_MISMATCH', quote, count: 0 })],
      adminStep1Kept: [makeStep1Entry({ quote })],
      p2Flags: [makeP2Flag()],
      p3Decisions: [makeP3Withdraw()],
      afterRound: 4,
    });
    assert.deepEqual(mismatchRes.clearedNums, []);
    assert.equal(mismatchRes.ledger[0].status, 'DISPUTED');
    assert.equal(mismatchRes.ledger[0].dispute_kind, 'ENTRY_MISMATCH');
  });

  it('requires BOTH valid layers AND valid statement on BOTH answers, and never clears on one reader alone (20838 #1 a, c & 20840 #2)', () => {
    for (const side of ['DEFENDER', 'CHALLENGER'] as const) {
      const entry = makeLedgerEntry({ side, status: 'OPEN', count: 1 });
      const step1 = makeStep1Entry({ side, quote: entry.quote });

      // 1. Backup clears WITHOUT layers + admin withdraws WITH layers -> clears NOTHING (20840 #2)
      const noBackupLayers = applyClearedByBothReaders({
        ledger: [entry],
        adminStep1Kept: [step1],
        p2Flags: [makeP2Flag({ layers: null })],
        p3Decisions: [makeP3Withdraw()],
        afterRound: 4,
      });
      assert.deepEqual(noBackupLayers.clearedNums, []);
      assert.equal(noBackupLayers.ledger[0].status, 'OPEN');

      // 2. Admin withdraws WITHOUT layers + backup clears WITH layers -> clears NOTHING
      const noAdminLayers = applyClearedByBothReaders({
        ledger: [entry],
        adminStep1Kept: [step1],
        p2Flags: [makeP2Flag()],
        p3Decisions: [makeP3Withdraw({ layers: null })],
        afterRound: 4,
      });
      assert.deepEqual(noAdminLayers.clearedNums, []);
      assert.equal(noAdminLayers.ledger[0].status, 'OPEN');

      // 3. CLASS 1 NO VERSE layers rejected on either answer -> clears NOTHING
      const noVerseBackup = applyClearedByBothReaders({
        ledger: [entry],
        adminStep1Kept: [step1],
        p2Flags: [makeP2Flag({ layers: invalidNoVerseLayers('Not circular.') })],
        p3Decisions: [makeP3Withdraw()],
        afterRound: 4,
      });
      assert.deepEqual(noVerseBackup.clearedNums, []);
      assert.equal(noVerseBackup.ledger[0].status, 'OPEN');

      // 4. Backup missing statement (empty or single word) -> clears NOTHING
      const noBackupStmt = applyClearedByBothReaders({
        ledger: [entry],
        adminStep1Kept: [step1],
        p2Flags: [makeP2Flag({ explanation: 'ok' })],
        p3Decisions: [makeP3Withdraw()],
        afterRound: 4,
      });
      assert.deepEqual(noBackupStmt.clearedNums, []);
      assert.equal(noBackupStmt.ledger[0].status, 'OPEN');

      // 5. Admin missing statement (empty or single word) -> clears NOTHING
      const noAdminStmt = applyClearedByBothReaders({
        ledger: [entry],
        adminStep1Kept: [step1],
        p2Flags: [makeP2Flag()],
        p3Decisions: [makeP3Withdraw({ rationale: '' })],
        afterRound: 4,
      });
      assert.deepEqual(noAdminStmt.clearedNums, []);
      assert.equal(noAdminStmt.ledger[0].status, 'OPEN');

      // 6. One reader alone: backup FLAG_FALSE_POSITIVE + admin KEEP -> clears NOTHING
      const adminKeep = applyClearedByBothReaders({
        ledger: [entry],
        adminStep1Kept: [step1],
        p2Flags: [makeP2Flag()],
        p3Decisions: [makeP3Withdraw({ action: 'KEEP' })],
        afterRound: 4,
      });
      assert.deepEqual(adminKeep.clearedNums, []);
      assert.equal(adminKeep.ledger[0].status, 'OPEN');

      // 7. One reader alone: backup FLAG_CLASS_OR_CURE + admin WITHDRAW -> clears NOTHING
      const wrongFlagType = applyClearedByBothReaders({
        ledger: [entry],
        adminStep1Kept: [step1],
        p2Flags: [makeP2Flag({ flag_type: 'FLAG_CLASS_OR_CURE' })],
        p3Decisions: [makeP3Withdraw()],
        afterRound: 4,
      });
      assert.deepEqual(wrongFlagType.clearedNums, []);
      assert.equal(wrongFlagType.ledger[0].status, 'OPEN');

      // 8. One reader alone: admin WITHDRAW with NO backup flag -> clears NOTHING
      const adminOnly = applyClearedByBothReaders({
        ledger: [entry],
        adminStep1Kept: [step1],
        p2Flags: [],
        p3Decisions: [makeP3Withdraw()],
        afterRound: 4,
      });
      assert.deepEqual(adminOnly.clearedNums, []);
      assert.equal(adminOnly.ledger[0].status, 'OPEN');
    }
  });

  it('handles keystone-linked entries symmetrically (both sides) and rejects missing layers on keystone', () => {
    for (const [side, ksId] of [['DEFENDER', 'D1'], ['CHALLENGER', 'C1']] as const) {
      const ksEntry = makeLedgerEntry({
        num: 9,
        side,
        link_id: ksId,
        quote: `Keystone inference line for ${side}.`,
        status: 'OPEN',
        count: 1,
      });
      const step1 = makeStep1Entry({ side, quote: ksEntry.quote });

      const cleared = applyClearedByBothReaders({
        ledger: [ksEntry],
        adminStep1Kept: [step1],
        p2Flags: [makeP2Flag()],
        p3Decisions: [makeP3Withdraw()],
        afterRound: 4,
      });
      assert.deepEqual(cleared.clearedNums, [9]);
      assert.equal(cleared.ledger[0].status, 'CLEARED_BY_BOTH_DASHBOARD_ADMINS');
      assert.equal(cleared.ledger[0].count, 0);

      const blocked = applyClearedByBothReaders({
        ledger: [ksEntry],
        adminStep1Kept: [step1],
        p2Flags: [makeP2Flag({ layers: null })],
        p3Decisions: [makeP3Withdraw()],
        afterRound: 4,
      });
      assert.deepEqual(blocked.clearedNums, []);
      assert.equal(blocked.ledger[0].status, 'OPEN');
      assert.equal(blocked.ledger[0].count, 1);
    }
  });

  it('wires end-to-end through stagePhase2ReadingsStep2 (P3) and enforces same-reading isolation', async () => {
    const quoteD5 =
      'So Joseph knew Mary his wife within the espousal, before the withholding that begins at the taking.';
    const quoteD3 = 'Read with D1, "father" here is near and literal.';
    const entryD5 = makeLedgerEntry({
      num: 1,
      side: 'DEFENDER',
      link_id: 'D5',
      quote: quoteD5,
      status: 'DISPUTED',
      dispute_kind: 'ANSWER_DISPUTED',
      count: 0,
    });
    const entryD3 = makeLedgerEntry({
      num: 4,
      side: 'DEFENDER',
      link_id: 'D3',
      quote: quoteD3,
      status: 'OPEN',
      count: 1,
    });
    const step1Kept = [makeStep1Entry({ step1_idx: 0, side: 'DEFENDER', quote: quoteD5 })];
    const p2Flag = makeP2Flag({ step1_idx: 0 });
    const p3Payload = JSON.stringify({
      decisions: [
        {
          step1_idx: 0,
          action: 'WITHDRAW',
          rationale:
            'FLAG_FALSE_POSITIVE is right. The charged CR1 line cites stated rows, so no CLASS 1 fault existed.',
          updated_entry: null,
          layers: validLayers('Not CLASS 1: the reason given is rows, not the answer.'),
        },
      ],
      missed_class1_decisions: [],
    });

    const makeTransports = (): OrchestratorTransports =>
      ({
        llm: {
          call: async () => ({
            text: p3Payload,
            httpStatus: 200,
            finishReason: 'stop',
            usage: { promptTokens: 100, completionTokens: 80, totalTokens: 180 },
            costUsd: 0,
          }),
        },
      }) as unknown as OrchestratorTransports;

    const baseDash = makeDashboardState([entryD5, entryD3]);
    const cpSameReading: DebateCheckpoint = {
      debate_id: 'test-p302-same-reading',
      stage_cursor: 'BAD_TESTIMONY_PHASE2_R4_STEP2',
      call_costs: [],
      rounds: {
        CR1: `[L4] ${quoteD5}\n[L4] ${quoteD3}`,
        DR1: 'Challenger opening.',
        CR2: 'Defender rebuttal.',
        DR2: 'Challenger rebuttal.',
        CR3: 'Defender press.',
        DR3: 'Challenger press.',
        CR4: 'Defender close.',
        DR4: 'Challenger close.',
      },
      verse_sheets: {},
      l2_sheets: {},
      bad_testimony_dashboard: {
        ...baseDash,
        unnumbered_l2_added: [],
        word_form_lines: [],
        phase2_pending_step: {
          after_round: 4,
          step2_sub_phase: 'P3',
          p1_admin_validation: {
            raised_count: 1,
            kept_count: 1,
            rejected_count: 0,
            held_link_question_count: 0,
            kept: step1Kept,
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
            stage: 'BAD_TESTIMONY_P2_R4_LUNA',
            model: 'moonshotai/kimi-k2.5',
            attempt_status: 'OK',
            attempts: [],
            parsed_count: 1,
            error: null,
          },
          p2_flags: [p2Flag],
        },
        phase2_readings_by_round: {
          R4: {
            after_round: 4,
            status: 'IN_PROGRESS',
            p2_backup_audit: {
              role: 'BACKUP_AUDIT_STEP2',
              stage: 'BAD_TESTIMONY_P2_R4_LUNA',
              model: 'moonshotai/kimi-k2.5',
              attempt_status: 'OK',
              attempts: [],
              parsed_count: 1,
              error: null,
            },
            p2_backup_flags: [p2Flag],
          },
        },
      },
    } as unknown as DebateCheckpoint;

    const out = await stagePhase2ReadingsStep2(cpSameReading, makeTransports(), 4);
    const outLedger = out.bad_testimony_dashboard?.phase2_ledger || [];
    const outD5 = outLedger.find(e => e.num === 1);
    const outD3 = outLedger.find(e => e.num === 4);
    assert.ok(outD5);
    assert.equal(outD5!.status, 'CLEARED_BY_BOTH_DASHBOARD_ADMINS');
    assert.equal(outD5!.count, 0);
    assert.ok(outD5!.cleared_by_both?.backup_statement);
    assert.ok(outD5!.cleared_by_both?.admin_statement);
    assert.ok(outD3);
    assert.equal(outD3!.status, 'OPEN');
    assert.equal(outD3!.count, 1);

    const page = formatDashboardPartABlock(out.bad_testimony_dashboard);
    assert.ok(page.includes('CLEARED BY BOTH DASHBOARD ADMINS'));
    assert.ok(!page.includes('CLEARED BY BOTH READERS'));
    assert.ok(page.includes('First Dashboard admin:'));
    assert.ok(page.includes('Second Dashboard admin:'));
    assert.ok(page.includes('COUNT: 1 of 2 allowed'));

    // Same-reading guard: if P2 flag only exists as stale prevDash.backup_audit_flags from an earlier round
    // (NOT in this reading's pending.p2_flags / R4 p2_backup_audit), P3 WITHDRAW must NOT clear Entry #1!
    const cpStaleP2: DebateCheckpoint = {
      ...cpSameReading,
      bad_testimony_dashboard: {
        ...cpSameReading.bad_testimony_dashboard!,
        backup_audit_step2: {
          role: 'BACKUP_AUDIT_STEP2',
          stage: 'BAD_TESTIMONY_P2_R3_LUNA',
          model: 'moonshotai/kimi-k2.5',
          attempt_status: 'OK',
          attempts: [],
          parsed_count: 1,
          error: null,
        },
        backup_audit_flags: [p2Flag],
        phase2_pending_step: {
          ...cpSameReading.bad_testimony_dashboard!.phase2_pending_step!,
          p2_record: null,
          p2_flags: undefined,
        },
        phase2_readings_by_round: {
          R4: {
            after_round: 4,
            status: 'IN_PROGRESS',
          },
        },
      },
    };

    const outStale = await stagePhase2ReadingsStep2(cpStaleP2, makeTransports(), 4);
    const staleD5 = (outStale.bad_testimony_dashboard?.phase2_ledger || []).find(e => e.num === 1);
    assert.ok(staleD5);
    assert.equal(staleD5!.status, 'DISPUTED', 'stale P2 flag from an earlier round must NEVER clear in R4');
  });

  it('excludes CLEARED_BY_BOTH_DASHBOARD_ADMINS from enteredByBoth under ONE_STEP_COUNTS_ONCE_ENABLED=1 (Defender and Challenger)', () => {
    const prevOneStep = process.env.ONE_STEP_COUNTS_ONCE_ENABLED;
    process.env.ONE_STEP_COUNTS_ONCE_ENABLED = '1';
    try {
      for (const side of ['DEFENDER', 'CHALLENGER'] as const) {
        const round1 = side === 'DEFENDER' ? 'CR1' : 'DR1';
        const round3 = side === 'DEFENDER' ? 'CR3' : 'DR3';
        const clearedQuote =
          'So Joseph knew Mary his wife within the espousal, before the withholding that begins at the taking.';
        const laterDistinctQuote =
          'Therefore the verse proves the opponent claim without showing any lower layers at all.';

        const clearedLedger = applyClearedByBothReaders({
          ledger: [makeLedgerEntry({ num: 1, side, round: round1, quote: clearedQuote, status: 'OPEN', count: 1 })],
          adminStep1Kept: [makeStep1Entry({ side, round: round1, quote: clearedQuote })],
          p2Flags: [makeP2Flag()],
          p3Decisions: [makeP3Withdraw()],
          afterRound: 2,
        }).ledger;
        assert.equal(clearedLedger[0].status, 'CLEARED_BY_BOTH_DASHBOARD_ADMINS');

        // 1. Later P1 user prompt must NOT list the cleared entry under ENTRIES OF EARLIER READINGS
        const p1Prompt = buildUserPromptStep1(
          {
            run_token: 'test-one-step',
            request: { topic: 'Did Christ have a biological father?' },
            rounds: {
              [round1]: `[L4] ${clearedQuote}`,
              [round3]: `[L4] ${laterDistinctQuote}`,
            },
            l2_sheets: {},
          },
          { maxRound: 3, ledger: clearedLedger },
        );
        assert.ok(
          !p1Prompt.includes('ENTRIES OF EARLIER READINGS'),
          `cleared entry must NOT be listed under ENTRIES OF EARLIER READINGS for ${side}`,
        );

        // 2. withOneStepCountedOnce must NOT absorb a distinct later violation with repeats: 1 into the count=0 cleared row
        const laterEntry = {
          ...makeStep1Entry({ side, round: round3, quote: laterDistinctQuote }),
          repeats: 1,
        } as BadTestimonyValidatedEntry;
        const afterMatch = matchDualReaderEntries(
          [laterEntry],
          [laterEntry],
          clearedLedger,
          3,
          { [round1]: `[L4] ${clearedQuote}`, [round3]: `[L4] ${laterDistinctQuote}` },
          [],
        );
        assert.equal(
          afterMatch.length,
          2,
          `later distinct violation with repeats=1 must remain a separate OPEN entry (not swallowed into cleared #1) for ${side}`,
        );
        assert.equal(afterMatch[0].status, 'CLEARED_BY_BOTH_DASHBOARD_ADMINS');
        assert.equal(afterMatch[0].count, 0);
        assert.deepEqual(afterMatch[0].laid_in_rounds, [round1]);
        assert.equal(afterMatch[1].status, 'OPEN');
        assert.equal(afterMatch[1].count, 1);
        assert.equal(afterMatch[1].quote, laterDistinctQuote);

        // 3. Exact same-line re-entry of the cleared line still stays blocked by isAlreadyEntered
        const sameLineAgain = matchDualReaderEntries(
          [makeStep1Entry({ side, round: round3, quote: clearedQuote })],
          [makeStep1Entry({ side, round: round3, quote: clearedQuote })],
          clearedLedger,
          3,
          { [round1]: `[L4] ${clearedQuote}`, [round3]: `[L4] ${clearedQuote}` },
          [],
        );
        assert.equal(sameLineAgain.length, 1);
        assert.equal(sameLineAgain[0].status, 'CLEARED_BY_BOTH_DASHBOARD_ADMINS');
        assert.equal(sameLineAgain[0].count, 0);
      }
    } finally {
      if (prevOneStep === undefined) delete process.env.ONE_STEP_COUNTS_ONCE_ENABLED;
      else process.env.ONE_STEP_COUNTS_ONCE_ENABLED = prevOneStep;
    }
  });

  it('WALL-20860 B Form 1: multi-line count=2 entry [A, B] stays OPEN count=2 when B is held in adminStep2Kept, and clears to 0 when B is not held (Defender & Challenger, switches OFF & ON)', () => {
    const prevOneStep = process.env.ONE_STEP_COUNTS_ONCE_ENABLED;
    const prevCirc = process.env.CIRCULAR_THREE_CHECKS_ENABLED;
    try {
      for (const switchesOn of [false, true]) {
        if (switchesOn) {
          process.env.ONE_STEP_COUNTS_ONCE_ENABLED = '1';
          process.env.CIRCULAR_THREE_CHECKS_ENABLED = '1';
        } else {
          delete process.env.ONE_STEP_COUNTS_ONCE_ENABLED;
          delete process.env.CIRCULAR_THREE_CHECKS_ENABLED;
        }
        for (const side of ['DEFENDER', 'CHALLENGER'] as const) {
          const otherSide = side === 'DEFENDER' ? 'CHALLENGER' : 'DEFENDER';
          const round1 = side === 'DEFENDER' ? 'CR1' : 'DR1';
          const round2 = side === 'DEFENDER' ? 'CR2' : 'DR2';
          const round3 = side === 'DEFENDER' ? 'CR3' : 'DR3';
          const lineA =
            'The Davidic seed promise stands through the named house without setting aside any quoted witness.';
          const lineB =
            'Therefore the opposing answer is refuted solely by assuming our side conclusion at the start.';
          const lineC =
            'An unrelated third sentence standing in another link block altogether.';
          const rounds = {
            [round1]: `[L4] ${lineA}`,
            [round2]: `[L4] ${lineB}\n[L4] ${lineC}`,
            [round3]: `[L4] ${lineB}`,
          };

          const baseCount2Entry = makeLedgerEntry({
            num: 1,
            side,
            round: round1,
            quote: lineA,
            laid_in_rounds: [round1, round2],
            laid_quotes: [lineA, lineB],
            status: 'OPEN',
            count: 2,
          });
          const cardA = makeStep1Entry({ step1_idx: 0, side, class: 'CLASS 1', round: round1, quote: lineA });
          const cardB = makeStep1Entry({ step1_idx: 1, side, class: 'CLASS 1', round: round2, quote: lineB });
          const p2FlagA = makeP2Flag({ step1_idx: 0 });
          const p3WithdrawA = makeP3Withdraw({ step1_idx: 0 });

          // 1. B HELD in adminStep2Kept (same side & class): entry MUST STAY OPEN, count=2
          const afterMatchHeld = matchDualReaderEntries(
            [cardB],
            [cardB],
            [baseCount2Entry],
            2,
            rounds,
            [],
          );
          assert.equal(afterMatchHeld[0].status, 'OPEN');
          assert.equal(afterMatchHeld[0].count, 2);

          const resHeld = applyClearedByBothReaders({
            ledger: afterMatchHeld,
            adminStep1Kept: [cardA, cardB],
            adminStep2Kept: [cardB],
            p2Flags: [p2FlagA],
            p3Decisions: [p3WithdrawA],
            afterRound: 2,
          });
          assert.deepEqual(resHeld.clearedNums, [], `B held must block clear (${side}, switchesOn=${switchesOn})`);
          assert.equal(resHeld.ledger[0].status, 'OPEN');
          assert.equal(resHeld.ledger[0].count, 2);
          assert.equal(resHeld.ledger[0].cleared_by_both, undefined);

          // Next reading charging B again still keeps it OPEN (never stuck at count=0)
          const cardBR3 = makeStep1Entry({ step1_idx: 0, side, class: 'CLASS 1', round: round3, quote: lineB });
          const afterNextReading = matchDualReaderEntries(
            [cardBR3],
            [cardBR3],
            resHeld.ledger,
            3,
            rounds,
            [],
          );
          assert.equal(afterNextReading[0].status, 'OPEN');
          assert.ok(afterNextReading[0].count >= 2, `subsequent charge on B must remain active (${side})`);

          // 2. B NOT HELD in adminStep2Kept (empty, OR only different side / different class / unrelated line C):
          //    count=2 entry clears whole to CLEARED_BY_BOTH_DASHBOARD_ADMINS, count=0.
          const nonBlockingKept: BadTestimonyValidatedEntry[] = [
            makeStep1Entry({ step1_idx: 2, side: otherSide, class: 'CLASS 1', round: round2, quote: lineB }),
            makeStep1Entry({ step1_idx: 3, side, class: 'CLASS 2', round: round2, quote: lineB }),
            makeStep1Entry({ step1_idx: 4, side, class: 'CLASS 1', round: round2, quote: lineC }),
          ];
          for (const keptList of [[], nonBlockingKept]) {
            const afterMatchUnheld = matchDualReaderEntries(
              [],
              [],
              [baseCount2Entry],
              2,
              rounds,
              [],
            );
            const resCleared = applyClearedByBothReaders({
              ledger: afterMatchUnheld,
              adminStep1Kept: [cardA],
              adminStep2Kept: keptList,
              p2Flags: [p2FlagA],
              p3Decisions: [p3WithdrawA],
              afterRound: 2,
            });
            assert.deepEqual(
              resCleared.clearedNums,
              [1],
              `B not held must still clear count=2 entry whole (${side}, switchesOn=${switchesOn}, kept=${keptList.length})`,
            );
            assert.equal(resCleared.ledger[0].status, 'CLEARED_BY_BOTH_DASHBOARD_ADMINS');
            assert.equal(resCleared.ledger[0].count, 0);
            assert.ok(resCleared.ledger[0].cleared_by_both);
          }
        }
      }
    } finally {
      if (prevOneStep === undefined) delete process.env.ONE_STEP_COUNTS_ONCE_ENABLED;
      else process.env.ONE_STEP_COUNTS_ONCE_ENABLED = prevOneStep;
      if (prevCirc === undefined) delete process.env.CIRCULAR_THREE_CHECKS_ENABLED;
      else process.env.CIRCULAR_THREE_CHECKS_ENABLED = prevCirc;
    }
  });

  it('WALL-20860 A Form 2: duplicate admin cards on line A (one withdrawn, one kept in Step 2) never clear the entry (direct & stagePhase2ReadingsStep2 E2E, Defender & Challenger)', async () => {
    for (const side of ['DEFENDER', 'CHALLENGER'] as const) {
      const round1 = side === 'DEFENDER' ? 'CR1' : 'DR1';
      const linkId = side === 'DEFENDER' ? 'D5' : 'C5';
      const groundLine = 'Because the child must come from a human father, this verse cannot deny the union.';
      const lineA =
        'So Joseph knew Mary his wife within the espousal before the taking of Matthew 1:24.';
      const blockText = [
        `[L1] Matthew 1:19: "Then Joseph her husband, being a just [man], and not willing to make her a publick example, was minded to put her away privily."`,
        `[L2] G435 aner: a man, husband.`,
        `[L3] Genesis 4:1: "And Adam knew Eve his wife; and she conceived, and bare Cain." | Matthew 1:24: "Then Joseph being raised from sleep did as the angel of the Lord had bidden him, and took unto him his wife:"`,
        groundLine,
        `[L4] ${lineA}`,
      ].join('\n');

      const entryA = makeLedgerEntry({
        num: 1,
        side,
        round: round1,
        link_id: linkId,
        quote: lineA,
        laid_in_rounds: [round1],
        laid_quotes: [lineA],
        status: 'OPEN',
        count: 1,
      });
      const validCardBase = {
        l1_verse: 'Matthew 1:19',
        l2_lexicon: { strong: 'G435', served_gloss_check: 'MATCHES_SHEET' as const, served_gloss_snippet: 'a man, husband' },
        l3_support: 'Genesis 4:1; Matthew 1:24',
        l4_footing: {
          tagged_l4: true,
          lower_layers_shown: 3,
          disputed_ground_used: `[${round1}] ${groundLine}`,
          presupposes_final_answer: true,
        },
        establishment: 'Opened in P1 on circular ground.',
      };
      const dupCard0 = makeStep1Entry({
        step1_idx: 0,
        side,
        class: 'CLASS 1',
        round: round1,
        quote: lineA,
        card: validCardBase,
        layers: validLayers('Circular ground card 0.'),
      });
      const dupCard1 = makeStep1Entry({
        step1_idx: 1,
        side,
        class: 'CLASS 1',
        round: round1,
        quote: lineA,
        card: validCardBase,
        layers: validLayers('Circular ground card 1 remains open on the charged line.'),
      });
      const p2Flag0 = makeP2Flag({ step1_idx: 0 });
      const p3Withdraw0 = makeP3Withdraw({ step1_idx: 0 });

      // Direct check: card 0 withdrawn, card 1 still kept in adminStep2Kept on line A
      const directRes = applyClearedByBothReaders({
        ledger: [entryA],
        adminStep1Kept: [dupCard0, dupCard1],
        adminStep2Kept: [dupCard1],
        p2Flags: [p2Flag0],
        p3Decisions: [p3Withdraw0],
        afterRound: 2,
      });
      assert.deepEqual(directRes.clearedNums, [], `duplicate kept card on A must block clear (${side})`);
      assert.equal(directRes.ledger[0].status, 'OPEN');
      assert.equal(directRes.ledger[0].count, 1);

      // End-to-end stagePhase2ReadingsStep2 check: P3 withdraws step1_idx=0 and keeps step1_idx=1
      const p3Payload = JSON.stringify({
        decisions: [
          {
            step1_idx: 0,
            action: 'WITHDRAW',
            rationale:
              'FLAG_FALSE_POSITIVE on card 0 is accepted; withdrawing duplicate card 0 while keeping card 1.',
            updated_entry: null,
            layers: validLayers('Withdrawing card 0 only; card 1 remains open on the same line.'),
          },
          {
            step1_idx: 1,
            action: 'KEEP',
            rationale: 'Card 1 remains held against the charged line.',
            updated_entry: null,
            layers: validLayers('Card 1 stands against the charged line.'),
          },
        ],
        missed_class1_decisions: [],
      });
      const transports: OrchestratorTransports = {
        llm: {
          call: async () => ({
            text: p3Payload,
            httpStatus: 200,
            finishReason: 'stop',
            usage: { promptTokens: 100, completionTokens: 80, totalTokens: 180 },
            costUsd: 0,
          }),
        },
      } as unknown as OrchestratorTransports;

      const baseDash = makeDashboardState([entryA]);
      const cpDup: DebateCheckpoint = {
        debate_id: `test-p302-dup-${side.toLowerCase()}`,
        stage_cursor: 'BAD_TESTIMONY_PHASE2_R3_STEP2',
        call_costs: [],
        rounds: {
          CR1: side === 'DEFENDER' ? blockText : 'Defender opening.',
          DR1: side === 'CHALLENGER' ? blockText : 'Challenger opening.',
          CR2: 'Defender rebuttal.',
          DR2: 'Challenger rebuttal.',
          CR3: 'Defender press.',
          DR3: 'Challenger press.',
        },
        verse_sheets: {},
        l2_sheets: {},
        bad_testimony_dashboard: {
          ...baseDash,
          unnumbered_l2_added: [],
          word_form_lines: [],
          phase2_pending_step: {
            after_round: 3,
            step2_sub_phase: 'P3',
            p1_admin_validation: {
              raised_count: 2,
              kept_count: 2,
              rejected_count: 0,
              kept: [dupCard0, dupCard1],
              diagnostics: [],
              held_link_questions: [],
            },
            p1_backup_validation: {
              raised_count: 1,
              kept_count: 1,
              rejected_count: 0,
              kept: [dupCard1],
              diagnostics: [],
              held_link_questions: [],
            },
            missed_class1: [],
            p2_record: {
              role: 'BACKUP_AUDIT_STEP2',
              stage: 'BAD_TESTIMONY_P2_R3_LUNA',
              model: 'moonshotai/kimi-k2.5',
              attempt_status: 'OK',
              attempts: [],
              parsed_count: 1,
              error: null,
            },
            p2_flags: [p2Flag0],
            pre_reading_ledger: [entryA],
          },
        },
      };
      const out = await stagePhase2ReadingsStep2(cpDup, transports, 3);
      assert.equal(
        out.bad_testimony_dashboard?.admin_step2_validation?.kept.length,
        1,
        `card 1 must stand in adminStep2Validation.kept (${side})`,
      );
      const outEntry = (out.bad_testimony_dashboard?.phase2_ledger || []).find(e => e.num === 1);
      assert.ok(outEntry);
      assert.equal(outEntry!.status, 'OPEN', `stagePhase2ReadingsStep2 must NOT clear when card 1 stays in adminStep2Validation.kept (${side})`);
      assert.equal(outEntry!.count, 1);
    }
  });
});
