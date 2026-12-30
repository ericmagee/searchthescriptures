import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildStudentBadTestimonyReportJson,
  DEFAULT_BAD_TESTIMONY_DASHBOARD_CONFIG,
  formatDashboardPartABlock,
  formatDebaterOpenEntriesBlock,
  formatEntryLayersFromCard,
  renderBadTestimonyDashboardTranscriptSection,
  renderStudentBadTestimonyReportSection,
  type BadTestimonyClaimCard,
  type BadTestimonyDashboardState,
  type Phase2LedgerEntry,
} from '../core/bad_testimony_dashboard.ts';

const KJV_MAP: Record<string, string> = {
  'genesis 21:2':
    'For Sarah conceived, and bare Abraham a son in his old age, at the set time of which God had spoken to him.',
  'matthew 1:20':
    'But while he thought on these things, behold, the angel of the Lord appeared unto him in a dream, saying, Joseph, thou son of David, fear not to take unto thee Mary thy wife: for that which is conceived in her is of the Holy Ghost.',
  'matthew 1:21':
    'And she shall bring forth a son, and thou shalt call his name JESUS: for he shall save his people from their sins.',
  'luke 1:34':
    'Then said Mary unto the angel, How shall this be, seeing I know not a man?',
  'luke 1:35':
    'And the angel answered and said unto her, The Holy Ghost shall come upon thee, and the power of the Highest shall overshadow thee: therefore also that holy thing which shall be born of thee shall be called the Son of God.',
  'luke 2:4':
    'And Joseph also went up from Galilee, out of the city of Nazareth, into Judaea, unto the city of David, which is called Bethlehem; (because he was of the house and lineage of David:)',
  'luke 2:5':
    'To be taxed with Mary his espoused wife, being great with child.',
  'romans 1:3':
    'Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;',
};

const LEX_MAP: Record<string, string> = {
  h2029: 'H2029 harah (to conceive)',
  g1080: 'G1080 gennao (to beget)',
};

// Use Unicode escape so the test file itself contains zero literal em dashes.
const RUN90_LEDGER9_RAW = 'Genesis 21:2 \u2014 Sarah conceived, and bare Abraham a son';
const EXPECTED_GEN_21_2 =
  'Genesis 21:2: "For Sarah conceived, and bare Abraham a son in his old age, at the set time of which God had spoken to him."';

function makeCard(overrides: Partial<BadTestimonyClaimCard> = {}): BadTestimonyClaimCard {
  return {
    l1_verse: RUN90_LEDGER9_RAW,
    l2_lexicon: {
      strong: 'H2029',
      served_gloss_check: 'MATCHES_SHEET',
      served_gloss_snippet: 'to conceive',
    },
    l3_support: `${RUN90_LEDGER9_RAW}; Matthew 1:20, 21`,
    l4_footing: {
      tagged_l4: true,
      lower_layers_shown: 2,
      presupposes_final_answer: false,
      disputed_ground_used: null,
    },
    establishment: 'Conception in the KJV text follows the stated verse without adding unquoted tails.',
    ...overrides,
  };
}

function makeLedgerEntry(
  num: number,
  side: 'DEFENDER' | 'CHALLENGER',
  linkId: string,
  card: BadTestimonyClaimCard,
): Phase2LedgerEntry {
  return {
    num,
    side,
    round: side === 'DEFENDER' ? 'CR2' : 'DR2',
    entered_after_round: 2,
    line_pos_in_round: 10 + num,
    link_id: linkId,
    quote: `${side} claim on ${linkId} citing Genesis 21:2.`,
    class: 'CLASS 2',
    count: 1,
    status: 'OPEN',
    readers: ['GLM', 'LUNA'],
    card,
  };
}

function makeDashboardState(entries: Phase2LedgerEntry[]): BadTestimonyDashboardState {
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
    phase2_ledger: entries,
    phase2_entered_conceded: [],
    phase2_judge_acknowledgments: {},
  } as unknown as BadTestimonyDashboardState;
}

test('SRPL-1: Run 90 Ledger #9 unquoted paraphrase tail is stripped on BOTH [L1] and [L3] (BUG-TS90-8)', () => {
  const layers = formatEntryLayersFromCard(
    makeCard({
      l1_verse: RUN90_LEDGER9_RAW,
      l3_support: RUN90_LEDGER9_RAW,
    }),
    KJV_MAP,
    LEX_MAP,
  );
  assert.equal(layers.l1, EXPECTED_GEN_21_2);
  assert.equal(layers.l3, EXPECTED_GEN_21_2);
  assert.equal(layers.l1.includes('; and bare Abraham a son'), false);
  assert.equal(layers.l3.includes('; and bare Abraham a son'), false);
});

test('SRPL-2: Multi-verse [L3] with unquoted paraphrase + valid second ref expands all canonical verses with zero paraphrase leak', () => {
  const layers = formatEntryLayersFromCard(
    makeCard({
      l1_verse: 'As Paul writes, Romans 1:3',
      l3_support: `${RUN90_LEDGER9_RAW}; Matthew 1:20, 21`,
    }),
    KJV_MAP,
    LEX_MAP,
  );
  assert.equal(
    layers.l1,
    'Romans 1:3: "Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;"',
  );
  assert.equal(layers.l1.includes('As Paul writes'), false);

  assert.ok(layers.l3.includes(EXPECTED_GEN_21_2));
  assert.ok(layers.l3.includes('Matthew 1:20: "But while he thought on these things'));
  assert.ok(layers.l3.includes('Matthew 1:21: "And she shall bring forth a son'));
  assert.equal(layers.l3.includes('; and bare Abraham a son'), false);
  assert.equal(layers.l3.split('; ').length, 3);
});

test('SRPL-3: Right cases stay intact (comma-lists, ranges, chapter continuations, non-canonical Book 1:1, direct map hit, ref-less fallback, NONE)', () => {
  const commaAndRange = formatEntryLayersFromCard(
    makeCard({
      l1_verse: 'Matthew 1:20, 21',
      l3_support: 'Luke 1:34-35; 2:4-5',
    }),
    KJV_MAP,
    LEX_MAP,
  );
  assert.ok(commaAndRange.l1.includes('Matthew 1:20:'));
  assert.ok(commaAndRange.l1.includes('Matthew 1:21:'));
  assert.ok(commaAndRange.l3.includes('Luke 1:34:'));
  assert.ok(commaAndRange.l3.includes('Luke 1:35:'));
  assert.ok(commaAndRange.l3.includes('Luke 2:4:'));
  assert.ok(commaAndRange.l3.includes('Luke 2:5:'));

  const nonCanon = formatEntryLayersFromCard(
    makeCard({
      l1_verse: 'Book 1:1',
      l3_support: 'Genesis 21:2; Book 1:1',
    }),
    KJV_MAP,
    LEX_MAP,
  );
  assert.equal(nonCanon.l1, 'Book 1:1');
  assert.equal(nonCanon.l3, `${EXPECTED_GEN_21_2}; Book 1:1`);

  const refLess = formatEntryLayersFromCard(
    makeCard({
      l1_verse: 'Unreferenced claim with no chapter or verse',
      l3_support: 'NONE',
    }),
    KJV_MAP,
    LEX_MAP,
  );
  assert.equal(refLess.l1, 'Unreferenced claim with no chapter or verse');
  assert.equal(refLess.l3, 'NOT LAID');

  const directKey = formatEntryLayersFromCard(
    makeCard({
      l1_verse: 'custom key',
      l3_support: 'NOT LAID',
    }),
    { ...KJV_MAP, 'custom key': 'Direct map text.' },
    LEX_MAP,
  );
  assert.equal(directKey.l1, 'custom key: "Direct map text."');
  assert.equal(directKey.l3, 'NOT LAID');
});

test('SRPL-4: End-to-end student_report, debater open entries, and transcript dashboard strip paraphrase leak for BOTH Defender & Challenger (including keystones DK & CK)', () => {
  const entries: Phase2LedgerEntry[] = [
    makeLedgerEntry(1, 'DEFENDER', 'D1', makeCard()),
    makeLedgerEntry(2, 'DEFENDER', 'DK', makeCard({ l3_support: RUN90_LEDGER9_RAW })),
    makeLedgerEntry(3, 'CHALLENGER', 'C1', makeCard()),
    makeLedgerEntry(4, 'CHALLENGER', 'CK', makeCard({ l3_support: RUN90_LEDGER9_RAW })),
  ];
  const state = makeDashboardState(entries);

  const report = buildStudentBadTestimonyReportJson(state, [], {}, KJV_MAP, LEX_MAP);
  assert.ok(report, 'student_report payload must be produced');
  assert.equal(report.items.length, 4);
  for (const item of report.items) {
    assert.equal(item.scripture_layers.l1, EXPECTED_GEN_21_2, `item #${item.num} scripture_layers.l1 must equal expanded Genesis 21:2`);
    assert.ok(item.scripture_line.includes(EXPECTED_GEN_21_2), `item #${item.num} scripture_line must contain expanded Genesis 21:2`);
    assert.equal(
      item.scripture_line.includes('; and bare Abraham a son'),
      false,
      `item #${item.num} (${item.side}) must NOT leak paraphrase tail`,
    );
  }

  const studentMd = renderStudentBadTestimonyReportSection(state, [], {}, KJV_MAP, LEX_MAP);
  assert.ok(studentMd.includes(EXPECTED_GEN_21_2));
  assert.equal(studentMd.includes('; and bare Abraham a son'), false);

  const defBlock = formatDebaterOpenEntriesBlock(state, 'DEFENDER', 3, KJV_MAP, LEX_MAP);
  const chalBlock = formatDebaterOpenEntriesBlock(state, 'CHALLENGER', 3, KJV_MAP, LEX_MAP);
  assert.ok(defBlock.includes(EXPECTED_GEN_21_2));
  assert.ok(chalBlock.includes(EXPECTED_GEN_21_2));
  assert.equal(defBlock.includes('; and bare Abraham a son'), false);
  assert.equal(chalBlock.includes('; and bare Abraham a son'), false);

  const transcriptMd = renderBadTestimonyDashboardTranscriptSection(state, [], {}, KJV_MAP, LEX_MAP);
  assert.ok(transcriptMd.includes(EXPECTED_GEN_21_2));
  assert.equal(transcriptMd.includes('; and bare Abraham a son'), false);

  const judgesPage = formatDashboardPartABlock(state, 'judge', KJV_MAP, LEX_MAP);
  assert.ok(judgesPage.includes(EXPECTED_GEN_21_2));
  assert.equal(judgesPage.includes('; and bare Abraham a son'), false);
});
