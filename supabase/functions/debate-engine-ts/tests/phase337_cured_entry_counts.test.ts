import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildStudentBadTestimonyReportJson,
  classRulesOfCounts,
  collectPageNumberedItems,
  computePhase2ConcedeCounts,
  countedLinesOf,
  CURED_THIRD_ENTRY_CONCEDES_LINK,
  curedEntryCountsEnabled,
  curedThirdEntryConcedesLink,
  DEFAULT_BAD_TESTIMONY_DASHBOARD_CONFIG,
  effectiveEntryCount,
  formatDashboardPartABlock,
  formatDebaterOpenEntriesBlock,
  renderBadTestimonyDashboardTranscriptSection,
  validateConcedeAnswersVsAcknowledgment,
  type BadTestimonyDashboardState,
  type BadTestimonySide,
  type Phase2LedgerEntry,
} from '../core/bad_testimony_dashboard.ts';

function withEnv<T>(vars: Record<string, string | undefined>, fn: () => T): T {
  const saved: Record<string, string | undefined> = {};
  for (const k of Object.keys(vars)) {
    saved[k] = process.env[k];
    if (vars[k] === undefined) delete process.env[k];
    else process.env[k] = vars[k];
  }
  try {
    return fn();
  } finally {
    for (const k of Object.keys(vars)) {
      if (saved[k] === undefined) delete process.env[k];
      else process.env[k] = saved[k];
    }
  }
}

function mkEntry(
  num: number,
  side: BadTestimonySide,
  round: string,
  pos: number,
  linkId: string | null,
  status: Phase2LedgerEntry['status'],
  count: number,
  cls: Phase2LedgerEntry['class'] = 'CLASS 1',
): Phase2LedgerEntry {
  return {
    num,
    side,
    round,
    entered_after_round: Number(round.replace(/\D/g, '')) || 1,
    line_pos_in_round: pos,
    link_id: linkId,
    quote: `${side} entry #${num} (${status}) on ${linkId || 'NO LINK'}.`,
    class: cls,
    count,
    status,
    readers: ['GLM', 'LUNA'],
    laid_in_rounds: [round],
    laid_line_positions: [pos],
    laid_quotes: [`${side} entry #${num} (${status}) on ${linkId || 'NO LINK'}.`],
    card: {
      l1_verse: 'Romans 1:3',
      l2_lexicon: { strong: 'G4690', served_gloss_check: 'MATCHES_SHEET', served_gloss_snippet: 'seed' },
      l3_support: 'Acts 2:30',
      l4_footing: {
        tagged_l4: true,
        lower_layers_shown: 2,
        presupposes_final_answer: false,
        disputed_ground_used: null,
      },
      establishment: `Test card for #${num}.`,
    },
  };
}

function mkState(
  ledger: Phase2LedgerEntry[],
  enteredConceded: ReturnType<typeof computePhase2ConcedeCounts>['entered_conceded_links'],
  extra: Partial<BadTestimonyDashboardState> = {},
): BadTestimonyDashboardState {
  return {
    enabled: true,
    status: 'COMPLETED',
    prompts_status: 'LOADED',
    config: {
      ...DEFAULT_BAD_TESTIMONY_DASHBOARD_CONFIG,
      enabled: true,
      partAEnabled: true,
      debatersEntriesEnabled: true,
      readingsEnabled: true,
      concedeByCountEnabled: true,
      acknowledgmentEnabled: true,
      studentViewEnabled: true,
      prompts: {
        ...DEFAULT_BAD_TESTIMONY_DASHBOARD_CONFIG.prompts,
        judgeHeader: 'THE POSITIONS',
      },
    },
    keystone_grants_entries: [
      {
        side: 'DEFENDER',
        keystone_num: 1,
        keystone_round: 'DR1',
        keystone_line: 'Defender keystone line.',
        grants: [],
        other_side_called_grants: [],
        later_restated_keystone_lines: [],
        opponent_contradiction_charges: [],
      },
      {
        side: 'CHALLENGER',
        keystone_num: 2,
        keystone_round: 'CR1',
        keystone_line: 'Challenger keystone line.',
        grants: [],
        other_side_called_grants: [],
        later_restated_keystone_lines: [],
        opponent_contradiction_charges: [],
      },
    ],
    final_entries: [],
    missed_class1_candidates: [],
    backup_audit_flags: [],
    admin_sendback_decisions: [],
    admin_sendback_missed_class1_decisions: [],
    warnings: [],
    sign_offs: [],
    phase2_ledger: ledger,
    phase2_entered_conceded: enteredConceded,
    phase2_judge_acknowledgments: {},
    ...extra,
  } as unknown as BadTestimonyDashboardState;
}

const KJV_MAP: Record<string, string> = {
  'romans 1:3': 'Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;',
  'acts 2:30': 'Therefore being a prophet, and knowing that God had sworn with an oath to him, that of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne;',
};

test('CEC-1: Per-seat switches default OFF and isolate DEFENDER vs CHALLENGER cleanly', () => {
  const ledger = [
    mkEntry(1, 'DEFENDER', 'CR1', 100, 'D1', 'CORRECTED_BY_SIDE', 0, 'CLASS 3'),
    mkEntry(2, 'DEFENDER', 'CR2', 200, 'D2', 'CORRECTED_BY_SIDE', 0, 'CLASS 1'),
    mkEntry(3, 'DEFENDER', 'CR3', 300, 'D4', 'OPEN', 1, 'CLASS 1'),
    mkEntry(4, 'CHALLENGER', 'DR1', 100, 'C1', 'CORRECTED_BY_SIDE', 0, 'CLASS 3'),
    mkEntry(5, 'CHALLENGER', 'DR2', 200, 'C2', 'CORRECTED_BY_SIDE', 0, 'CLASS 1'),
    mkEntry(6, 'CHALLENGER', 'DR3', 300, 'C4', 'OPEN', 1, 'CLASS 1'),
  ];

  withEnv(
    {
      CURED_ENTRY_COUNTS_DEFENDER_ENABLED: undefined,
      CURED_ENTRY_COUNTS_CHALLENGER_ENABLED: undefined,
      CURED_THIRD_ENTRY_CONCEDES_LINK: undefined,
    },
    () => {
      assert.equal(curedEntryCountsEnabled('DEFENDER'), false);
      assert.equal(curedEntryCountsEnabled('CHALLENGER'), false);
      assert.equal(CURED_THIRD_ENTRY_CONCEDES_LINK, true);
      assert.equal(curedThirdEntryConcedesLink(), true);
      const res = computePhase2ConcedeCounts(ledger, [], { concedeByCountEnabled: true });
      assert.deepEqual(res.counts_by_side, { DEFENDER: 1, CHALLENGER: 1 });
      assert.deepEqual(res.entered_conceded_links, []);
    },
  );

  // Only DEFENDER switch ON -> Defender reaches 3 and concedes D4; Challenger stays at 1 with 0 concedes.
  withEnv(
    {
      CURED_ENTRY_COUNTS_DEFENDER_ENABLED: 'true',
      CURED_ENTRY_COUNTS_CHALLENGER_ENABLED: 'false',
      CURED_THIRD_ENTRY_CONCEDES_LINK: undefined,
    },
    () => {
      assert.equal(curedEntryCountsEnabled('DEFENDER'), true);
      assert.equal(curedEntryCountsEnabled('CHALLENGER'), false);
      const res = computePhase2ConcedeCounts(ledger, [], { concedeByCountEnabled: true });
      assert.deepEqual(res.counts_by_side, { DEFENDER: 3, CHALLENGER: 1 });
      assert.deepEqual(res.entered_conceded_links, [
        { side: 'DEFENDER', id: 'D4', source: 'COUNT', line_nums: [3] },
      ]);
    },
  );

  // Only CHALLENGER switch ON -> Challenger reaches 3 and concedes C4; Defender stays at 1 with 0 concedes.
  withEnv(
    {
      CURED_ENTRY_COUNTS_DEFENDER_ENABLED: 'false',
      CURED_ENTRY_COUNTS_CHALLENGER_ENABLED: 'true',
      CURED_THIRD_ENTRY_CONCEDES_LINK: undefined,
    },
    () => {
      assert.equal(curedEntryCountsEnabled('DEFENDER'), false);
      assert.equal(curedEntryCountsEnabled('CHALLENGER'), true);
      const res = computePhase2ConcedeCounts(ledger, [], { concedeByCountEnabled: true });
      assert.deepEqual(res.counts_by_side, { DEFENDER: 1, CHALLENGER: 3 });
      assert.deepEqual(res.entered_conceded_links, [
        { side: 'CHALLENGER', id: 'C4', source: 'COUNT', line_nums: [6] },
      ]);
    },
  );
});

test('CEC-2: 2 CURED + 1 OPEN concedes 3rd link for non-keystone (D4/C2) and keystone (D5/CK) separately on both sides', () => {
  const cases: Array<{ side: BadTestimonySide; linkId: string; kind: string }> = [
    { side: 'DEFENDER', linkId: 'D4', kind: 'non-keystone' },
    { side: 'DEFENDER', linkId: 'D5', kind: 'keystone' },
    { side: 'CHALLENGER', linkId: 'C2', kind: 'non-keystone' },
    { side: 'CHALLENGER', linkId: 'CK', kind: 'keystone' },
  ];

  withEnv(
    {
      CURED_ENTRY_COUNTS_DEFENDER_ENABLED: 'true',
      CURED_ENTRY_COUNTS_CHALLENGER_ENABLED: 'true',
      CURED_THIRD_ENTRY_CONCEDES_LINK: undefined,
    },
    () => {
      for (const tc of cases) {
        const rd = tc.side === 'DEFENDER' ? 'CR' : 'DR';
        const ledger = [
          mkEntry(1, tc.side, `${rd}1`, 100, tc.side === 'DEFENDER' ? 'D1' : 'C1', 'CORRECTED_BY_SIDE', 0, 'CLASS 3'),
          mkEntry(2, tc.side, `${rd}2`, 200, tc.side === 'DEFENDER' ? 'D2' : 'C3', 'CORRECTED_BY_SIDE', 0, 'CLASS 2'),
          mkEntry(3, tc.side, `${rd}3`, 300, tc.linkId, 'OPEN', 1, 'CLASS 1'),
        ];
        const res = computePhase2ConcedeCounts(ledger, [], { concedeByCountEnabled: true });
        assert.equal(res.counts_by_side[tc.side], 3, `${tc.side} ${tc.kind} count must be 3`);
        assert.deepEqual(res.entered_conceded_links, [
          { side: tc.side, id: tc.linkId, source: 'COUNT', line_nums: [3] },
        ]);
      }
    },
  );
});

test('CEC-3: Exact 12-28 21:24 shape (1 CURED + 1 NARROWED + 1 CURED on keystone) respects CURED_THIRD_ENTRY_CONCEDES_LINK true vs false on both sides', () => {
  for (const [side, firstLink, ksLink, rd] of [
    ['DEFENDER', 'D4', 'D5', 'CR'],
    ['CHALLENGER', 'C2', 'CK', 'DR'],
  ] as const) {
    const ledger = [
      mkEntry(2, side, `${rd}1`, 3184, firstLink, 'CORRECTED_BY_SIDE', 0, 'CLASS 3'),
      mkEntry(4, side, `${rd}3`, 2003, ksLink, 'NARROWED', 1, 'CLASS 1'),
      mkEntry(8, side, `${rd}3`, 3995, ksLink, 'CORRECTED_BY_SIDE', 0, 'CLASS 1'),
    ];

    // Default / true: 3rd cured entry concedes its link (D5 / CK)
    withEnv(
      {
        CURED_ENTRY_COUNTS_DEFENDER_ENABLED: 'true',
        CURED_ENTRY_COUNTS_CHALLENGER_ENABLED: 'true',
        CURED_THIRD_ENTRY_CONCEDES_LINK: 'true',
      },
      () => {
        const res = computePhase2ConcedeCounts(ledger, [], { concedeByCountEnabled: true });
        assert.equal(res.counts_by_side[side], 3);
        assert.deepEqual(res.entered_conceded_links, [
          { side, id: ksLink, source: 'COUNT', line_nums: [8] },
        ]);
      },
    );

    // Flipped to false: 3rd cured entry raises count to 3 without conceding its link;
    // a subsequent 4th OPEN entry still concedes its link.
    withEnv(
      {
        CURED_ENTRY_COUNTS_DEFENDER_ENABLED: 'true',
        CURED_ENTRY_COUNTS_CHALLENGER_ENABLED: 'true',
        CURED_THIRD_ENTRY_CONCEDES_LINK: 'false',
      },
      () => {
        assert.equal(curedThirdEntryConcedesLink(), false);
        const res3 = computePhase2ConcedeCounts(ledger, [], { concedeByCountEnabled: true });
        assert.equal(res3.counts_by_side[side], 3);
        assert.deepEqual(res3.entered_conceded_links, []);

        const withFourthOpen = [
          ...ledger,
          mkEntry(9, side, `${rd}4`, 100, ksLink, 'OPEN', 1, 'CLASS 2'),
        ];
        const res4 = computePhase2ConcedeCounts(withFourthOpen, [], { concedeByCountEnabled: true });
        assert.equal(res4.counts_by_side[side], 4);
        assert.deepEqual(res4.entered_conceded_links, [
          { side, id: ksLink, source: 'COUNT', line_nums: [9] },
        ]);
      },
    );
  }
});

test('CEC-4: All 7 coupled consumers stay consistent on the 12-28 21:24 shape (page, classRules, ack validation, open entries, student report, transcript)', () => {
  for (const [side, firstLink, ksLink, rd] of [
    ['DEFENDER', 'D4', 'D5', 'CR'],
    ['CHALLENGER', 'C2', 'CK', 'DR'],
  ] as const) {
    const ledger = [
      mkEntry(2, side, `${rd}1`, 3184, firstLink, 'CORRECTED_BY_SIDE', 0, 'CLASS 3'),
      mkEntry(4, side, `${rd}3`, 2003, ksLink, 'NARROWED', 1, 'CLASS 1'),
      mkEntry(8, side, `${rd}3`, 3995, ksLink, 'CORRECTED_BY_SIDE', 0, 'CLASS 1'),
    ];

    withEnv(
      {
        CURED_ENTRY_COUNTS_DEFENDER_ENABLED: 'true',
        CURED_ENTRY_COUNTS_CHALLENGER_ENABLED: 'true',
        CURED_THIRD_ENTRY_CONCEDES_LINK: 'true',
      },
      () => {
        const { counts_by_side, entered_conceded_links } = computePhase2ConcedeCounts(ledger, [], {
          concedeByCountEnabled: true,
        });
        assert.equal(counts_by_side[side], 3);
        const state = mkState(ledger, entered_conceded_links);

        // 1) collectPageNumberedItems (via computePhase2PageExtras) maps all 3 entries (including both CORRECTED_BY_SIDE rows)
        const pageItems = collectPageNumberedItems(state);
        const p2 = pageItems.bt_page_num_by_ledger_num?.get(2);
        const p4 = pageItems.bt_page_num_by_ledger_num?.get(4);
        const p8 = pageItems.bt_page_num_by_ledger_num?.get(8);
        assert.ok(p2 && p4 && p8, `${side} page numbers must exist for all 3 counted entries`);

        // 2) formatDashboardPartABlock prints counts 1, COUNT: 3 of 2 allowed, and non-empty by lines
        const page = formatDashboardPartABlock(state, 'judge', KJV_MAP);
        assert.ok(page.includes('COUNT: 3 of 2 allowed'), `${side} page must print COUNT: 3 of 2 allowed`);
        assert.ok(
          page.includes(`ENTERED CONCEDED: LINK ${ksLink}, by lines ${p8}`),
          `${side} page must print non-empty page num ${p8}; got:\n${page}`,
        );
        assert.ok(page.includes('CORRECTED BY SIDE | counts 1'), `${side} page must print counts 1 for cured entries`);

        // 3) countedLinesOf + classRulesOfCounts includes BOTH CLASS 3 and CLASS 1
        assert.equal(countedLinesOf(ledger, side).length, 3);
        const rulesBlock = classRulesOfCounts(entered_conceded_links, ledger);
        assert.ok(rulesBlock.includes('CLASS 1'), `${side} classRulesOfCounts must include CLASS 1`);
        assert.ok(rulesBlock.includes('CLASS 3'), `${side} classRulesOfCounts must include CLASS 3`);

        // 4) validateConcedeAnswersVsAcknowledgment enforces YES/NO using effectiveEntryCount
        const validLayers = {
          l1: 'Romans 1:3: "made of the seed of David according to the flesh"',
          l2: 'G4690 (sperma, "seed")',
          l3: 'Acts 2:30: "of the fruit of his loins, according to the flesh"',
          l4: 'All three counted entries stand on the record.',
          links: {
            l1: 'Romans 1:3 grounds the seed.',
            l2: 'sperma grounds the lexical term.',
            l3: 'Acts 2:30 confirms the line.',
          },
        };
        const allYesAcks = [
          { num: p2!, against: 'YES' as const },
          { num: p4!, against: 'YES' as const },
          { num: p8!, against: 'YES' as const },
        ];
        const agreeAllYes = validateConcedeAnswersVsAcknowledgment(
          [{ id: ksLink, answer: 'AGREE', reason: 'All three entries stand.', layers: validLayers }],
          allYesAcks,
          entered_conceded_links,
          ledger,
          state,
          'judge',
          true,
        );
        assert.equal(agreeAllYes.valid, true, `${side} AGREE with 3 YES must pass; defects=${JSON.stringify(agreeAllYes.defects)}`);

        const overrideAllYes = validateConcedeAnswersVsAcknowledgment(
          [{ id: ksLink, answer: 'OVERRIDE', reason: 'Overriding despite YES.', layers: validLayers }],
          allYesAcks,
          entered_conceded_links,
          ledger,
          state,
          'judge',
          true,
        );
        assert.equal(overrideAllYes.valid, false);
        assert.ok(
          overrideAllYes.defects.some(d => d.code === 'OVERRIDE_CONFLICTS_WITH_ACK_YES'),
          `${side} OVERRIDE with all-YES must trigger OVERRIDE_CONFLICTS_WITH_ACK_YES`,
        );

        const noOnCuredFirst = [
          { num: p2!, against: 'NO' as const },
          { num: p4!, against: 'YES' as const },
          { num: p8!, against: 'YES' as const },
        ];
        const agreeWithNo = validateConcedeAnswersVsAcknowledgment(
          [{ id: ksLink, answer: 'AGREE', reason: 'Agreeing even though NO lowered count to 2.', layers: validLayers }],
          noOnCuredFirst,
          entered_conceded_links,
          ledger,
          state,
          'judge',
          true,
        );
        assert.equal(agreeWithNo.valid, false);
        assert.ok(
          agreeWithNo.defects.some(d => d.code === 'AGREE_CONFLICTS_WITH_ACK_NO_COUNT_LE2'),
          `${side} AGREE when NO on cured entry brings count to 2 must trigger AGREE_CONFLICTS_WITH_ACK_NO_COUNT_LE2`,
        );

        // 5) formatDebaterOpenEntriesBlock shows COUNT: 2 of 2 allowed with 1 cured + 1 open
        const openLedger = [
          mkEntry(2, side, `${rd}1`, 100, firstLink, 'CORRECTED_BY_SIDE', 0, 'CLASS 3'),
          mkEntry(5, side, `${rd}2`, 200, ksLink, 'OPEN', 1, 'CLASS 1'),
        ];
        const openState = mkState(openLedger, []);
        const openBlock = formatDebaterOpenEntriesBlock(openState, side, 3, KJV_MAP);
        assert.ok(openBlock.includes('COUNT: 2 of 2 allowed'), `${side} YOUR OPEN ENTRIES must reflect cured entry in count`);

        // 6) buildStudentBadTestimonyReportJson matches matchingConcedeRef for cured #8
        const stateWithAck = mkState(ledger, entered_conceded_links, {
          phase2_judge_acknowledgments: { sol62: allYesAcks },
        });
        const seatOutcomes = [
          {
            seat: 'sol62',
            removed: false,
            verdict_ledger: {
              concede_answers: [{ id: ksLink, answer: 'AGREE' as const, reason: 'Agreed.' }],
            },
          },
        ] as any;
        const report = buildStudentBadTestimonyReportJson(stateWithAck, seatOutcomes, {}, KJV_MAP);
        assert.ok(report);
        const item8 = report.items.find(it => it.num === 8);
        assert.ok(item8);
        assert.equal(item8.judges_said.some(js => js.concede === 'AGREE'), true, `${side} student report must attach concede answer on cured #8`);

        // 7) renderBadTestimonyDashboardTranscriptSection displays count=1 and counts cured entries in held summary
        const stateWithHeld = mkState(ledger, entered_conceded_links, {
          held_layer_decisions: [{ kind: 'P1', side, round: `${rd}3`, reason: 'test held' } as any],
        });
        const transcriptMd = renderBadTestimonyDashboardTranscriptSection(stateWithHeld, [], {}, KJV_MAP);
        assert.ok(transcriptMd.includes('CORRECTED_BY_SIDE, count=1'), `${side} transcript must show count=1 for cured entry`);
        assert.ok(
          transcriptMd.includes(`${side}=3 of 2 allowed`),
          `${side} transcript CONCEDE COUNT SUMMARY must sum cured entries`,
        );
      },
    );
  }
});

test('CEC-5: Control statuses (ANSWERED, DISPUTED, NOT_SHOWN) still count 0 even when both switches are ON', () => {
  const ledger = [
    mkEntry(1, 'DEFENDER', 'CR1', 100, 'D1', 'ANSWERED', 0),
    mkEntry(2, 'DEFENDER', 'CR2', 200, 'D2', 'DISPUTED', 1),
    mkEntry(3, 'DEFENDER', 'CR3', 300, 'D3', 'NOT_SHOWN', 1),
    mkEntry(4, 'CHALLENGER', 'DR1', 100, 'C1', 'ANSWERED', 0),
    mkEntry(5, 'CHALLENGER', 'DR2', 200, 'C2', 'DISPUTED', 1),
    mkEntry(6, 'CHALLENGER', 'DR3', 300, 'C3', 'NOT_SHOWN', 1),
  ];

  withEnv(
    {
      CURED_ENTRY_COUNTS_DEFENDER_ENABLED: 'true',
      CURED_ENTRY_COUNTS_CHALLENGER_ENABLED: 'true',
    },
    () => {
      for (const e of ledger) {
        assert.equal(effectiveEntryCount(e), 0, `${e.status} must always have effectiveEntryCount === 0`);
      }
      const res = computePhase2ConcedeCounts(ledger, [], { concedeByCountEnabled: true });
      assert.deepEqual(res.counts_by_side, { DEFENDER: 0, CHALLENGER: 0 });
      assert.deepEqual(res.entered_conceded_links, []);
    },
  );
});
