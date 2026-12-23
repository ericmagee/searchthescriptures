import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  buildAdminSendBackUserPrompt,
  buildBackupAuditUserPrompt,
  buildCheckpointKjvAndLexiconMaps,
  buildDashboardLexiconSheet,
  buildStudentBadTestimonyReportJson,
  buildUserPromptStep1,
  CLASS3_WORD_ADDED_UNNUMBERED_HOLD,
  DEFAULT_BAD_TESTIMONY_DASHBOARD_CONFIG,
  extractUnnumberedL2Candidates,
  formatDeterministicRefusalNote,
  matchUnnumberedL2Candidates,
  renderBadTestimonyDashboardTranscriptSection,
  renderStudentBadTestimonyReportSection,
  validateCardsDeterministic,
  type BadTestimonyDashboardState,
  type UnnumberedL2AddedWord,
} from '../core/bad_testimony_dashboard.ts';
import {
  resolveDashboardLexiconSheet,
  stagePhase2ReadingsStep1,
} from '../orchestrator/stages_dashboard.ts';
import type { DebateCheckpoint, OrchestratorTransports } from '../orchestrator/types.ts';

function makeMockLexRows() {
  return [
    {
      strongs_number: 'H3610',
      language: 'hebrew',
      original_script: '\u05db\u05bc\u05b4\u05dc\u05b0\u05d0\u05b7\u05d9\u05b4\u05dd',
      transliteration: "kil'ayim",
      anchor_gloss:
        'dual of H3608 in the original sense of separation; two heterogeneities:--divers seeds (-e kinds), mingled (seed).',
    },
    {
      strongs_number: 'H7250',
      language: 'hebrew',
      original_script: '\u05e8\u05b8\u05d1\u05b7\u05e2',
      transliteration: 'raba',
      anchor_gloss: 'a primitive root; to squat or lie out flat, i.e. (specifically) in copulation:--let gender.',
    },
    {
      strongs_number: 'G4773',
      language: 'greek',
      original_script: '\u03c3\u03c5\u03b3\u03b3\u03b5\u03bd\u03ae\u03c2',
      transliteration: 'syngenes',
      anchor_gloss: 'from G4862 and G1085; a relative (by blood); by extension, a fellow countryman:--cousin, kin(-sfolk, -sman).',
    },
    {
      strongs_number: 'G3933',
      language: 'greek',
      original_script: '\u03c0\u03b1\u03c1\u03b8\u03ad\u03bd\u03bf\u03c2',
      transliteration: 'parthenos',
      anchor_gloss: 'of unknown origin; a maiden; by implication, an unmarried daughter:--virgin.',
    },
    {
      strongs_number: 'G5207',
      language: 'greek',
      original_script: '\u03c5\u1f31\u03cc\u03c2',
      transliteration: 'huios',
      anchor_gloss: 'apparently a primary word; a "son" (sometimes of animals), used very widely of immediate, remote or figuratively, kinship:--child, son.',
    },
  ];
}

function makeMockOwRows() {
  return [
    {
      book: 'Leviticus',
      chapter: 19,
      verse: 19,
      word_position: 4,
      language: 'hebrew',
      original_script: '\u05db\u05bc\u05b4\u05dc\u05b0\u05d0\u05b7\u05d9\u05b4\u05dd',
      transliteration: "kil./'a.yim",
      strongs_number: 'H3610',
      morph: 'HNcmpa',
    },
    {
      book: 'Leviticus',
      chapter: 19,
      verse: 19,
      word_position: 3,
      language: 'hebrew',
      original_script: '\u05e8\u05b8\u05d1\u05b7\u05e2',
      transliteration: 'ra.ba',
      strongs_number: 'H7250',
      morph: 'HVhi2ms',
    },
    {
      book: 'Luke',
      chapter: 1,
      verse: 36,
      word_position: 4,
      language: 'greek',
      original_script: '\u03c3\u03c5\u03b3\u03b3\u03b5\u03bd\u03ae\u03c2',
      transliteration: 'suggenes',
      strongs_number: 'G4773',
      morph: 'A-NSF',
    },
    {
      book: 'Luke',
      chapter: 1,
      verse: 36,
      word_position: 9,
      language: 'greek',
      original_script: '\u03c5\u1f31\u03cc\u03c2',
      transliteration: 'huios',
      strongs_number: 'G5207',
      morph: 'N-ASM',
    },
  ];
}

function makeMockKjvWordMapRows() {
  return [
    { book: 'Luke', chapter: 1, verse: 36, word_position: 3, kjv_word: 'thy', strongs_number: 'G4771' },
    { book: 'Luke', chapter: 1, verse: 36, word_position: 4, kjv_word: 'cousin', strongs_number: 'G4773' },
    { book: 'Luke', chapter: 1, verse: 36, word_position: 10, kjv_word: 'son', strongs_number: 'G5207' },
    { book: 'Leviticus', chapter: 19, verse: 19, word_position: 6, kjv_word: 'diverse', strongs_number: 'H3610' },
  ];
}

function makeClass3Entry(params: {
  side: 'DEFENDER' | 'CHALLENGER';
  round: 'CR1' | 'DR1' | 'CR2' | 'DR2' | 'CR3' | 'DR3' | 'CR4' | 'DR4';
  quote: string;
  strong: string;
  l1: string;
}) {
  return {
    side: params.side,
    round: params.round,
    opened_round: params.round,
    class: 'CLASS 3',
    status_at_close: 'OPEN',
    quote: params.quote,
    reason: 'Gloss outside sheet.',
    card: {
      l1_verse: params.l1,
      l2_lexicon: {
        strong: params.strong,
        served_gloss_check: 'OUTSIDE_SHEET',
        note: 'Not on served sheet.',
      },
      l3_support: 'Leviticus 19:19 and Luke 1:36.',
      l4_footing: {
        tagged_l4: false,
        lower_layers_shown: 2,
        presupposes_final_answer: false,
      },
      establishment: 'Claims a lexical gloss beyond the lexicon entry.',
    },
  };
}

test('UW-1: Run 72 kilayim (H3610 by spelling) and Run 77 Cousin (G4773 by kjv_word) match narrowly with NO whole-verse fallback', () => {
  const rounds = {
    DR1:
      '[L1] Luke 1:36 "And, behold, thy cousin Elisabeth, she hath also conceived a son in her old age"\n' +
      '[L2] "Cousin" names a kinswoman in the text.\n' +
      '[L1] Luke 1:36 "thy cousin Elisabeth"\n' +
      '[L2] The verse itself has no named word here and only says so.\n',
    DR2:
      '[L1] Leviticus 19:19 "Thou shalt not let thy cattle gender with a diverse kind: thou shalt not sow thy field with mingled seed"\n' +
      '[L2] "Diverse kind" and "mingled" are kilayim (two heterogeneities; divers seeds, mingled seed).\n',
    CR3:
      '[L1] Leviticus 19:19 "neither shall a garment mingled of linen and woollen come upon thee."\n' +
      '[L2] kilayim (two kinds) applies to cattle, seed, and garments.\n' +
      '[L1] Matthew 1:23 "Behold, a virgin shall be with child"\n' +
      '[L2] parthenos (G3933) is already numbered so this line is skipped.\n',
  };

  const cands = extractUnnumberedL2Candidates(rounds);
  assert.equal(cands.length, 4, 'Numbered [L2] line with G3933 must be excluded');

  const servedMap = new Map<string, string>([
    ['G3933', 'G3933 parthenos: a maiden; by implication, an unmarried daughter:--virgin.'],
  ]);
  const added = matchUnnumberedL2Candidates(
    cands,
    servedMap,
    makeMockOwRows(),
    makeMockKjvWordMapRows(),
    makeMockLexRows(),
  );

  // Must find G4773 (DR1 kjv_word), H3610 (DR2 spelling), H3610 (CR3 spelling).
  // Must NOT pull H7250 or G5207 (no whole-verse fallback on unmatched lines or other verse words!).
  assert.equal(added.length, 3);
  assert.deepEqual(
    added.map(a => [a.round, a.side, a.strongs_number, a.match_method]),
    [
      ['DR1', 'CHALLENGER', 'G4773', 'kjv_word'],
      ['DR2', 'CHALLENGER', 'H3610', 'spelling'],
      ['CR3', 'DEFENDER', 'H3610', 'spelling'],
    ],
  );
  assert.ok(added[0].l2_words.includes('"Cousin"'));
  assert.ok(added[1].l2_words.includes('kilayim'));
  assert.ok(added[2].l2_words.includes('kilayim'));
  assert.ok(!added.some(a => a.strongs_number === 'H7250' || a.strongs_number === 'G5207'));
});

test('UW-2: buildDashboardLexiconSheet appends added entries AFTER served entries and OUTSIDE 40,000-char cap across all 4 core callers', () => {
  // Construct a served sheet larger than 40,000 chars to prove added entries sit strictly outside the 40k cap.
  const servedLines: string[] = [];
  for (let i = 1; i <= 260; i++) {
    servedLines.push(`G${i} word${i}: ${'gloss '.repeat(28)}end${i}.`);
  }
  const bigSheet = servedLines.join('\n');
  assert.ok(bigSheet.length > 40_000, 'Fixture served sheet must exceed 40,000 chars');

  const addedEntries: UnnumberedL2AddedWord[] = [
    {
      strongs_number: 'H3610',
      line: "H3610 kil'ayim: two heterogeneities:--divers seeds (-e kinds), mingled (seed).",
      round: 'DR2',
      side: 'CHALLENGER',
      l2_words: 'kilayim (two heterogeneities)',
      match_method: 'spelling',
    },
    {
      strongs_number: 'G4773',
      line: 'G4773 syngenes: a relative (by blood):--cousin, kin(-sfolk, -sman).',
      round: 'DR1',
      side: 'CHALLENGER',
      l2_words: '"Cousin" names a kinswoman',
      match_method: 'kjv_word',
    },
  ];

  const cp = {
    run_token: 'ODV1-test-uw2',
    request: { topic: 'Test topic' },
    rounds: {
      CR1: 'Defender R1',
      DR1: 'Challenger R1',
    },
    l2_sheets: { C2: bigSheet },
    bad_testimony_dashboard: {
      unnumbered_l2_added: addedEntries,
    },
  };

  const lex = buildDashboardLexiconSheet(cp);
  assert.equal(lex.servedMap.size, 260);
  assert.equal(lex.addedMap.size, 2);
  assert.equal(lex.count, 262);
  assert.ok(lex.addedCodes.has('H3610') && lex.addedCodes.has('G4773'));
  assert.ok(!lex.servedMap.has('H3610') && !lex.servedMap.has('G4773'));

  const idxLastServed = lex.text.indexOf('G260 word260:');
  const idxAddedHeader = lex.text.indexOf('[L2] ADDED FROM UNNUMBERED [L2] WORDS');
  const idxG4773 = lex.text.indexOf('G4773 syngenes:');
  const idxH3610 = lex.text.indexOf("H3610 kil'ayim:");
  assert.ok(idxLastServed > 40_000);
  assert.ok(idxAddedHeader > idxLastServed, 'Added header must appear AFTER all served entries');
  assert.ok(idxG4773 > idxAddedHeader && idxH3610 > idxAddedHeader, 'Added entries must sit outside 40k cap');

  // Verify all 4 pure callers in core/bad_testimony_dashboard.ts include the enlarged sheet:
  const p1 = buildUserPromptStep1(cp);
  assert.ok(p1.includes("H3610 kil'ayim:") && p1.includes('G4773 syngenes:'));
  const p2 = buildBackupAuditUserPrompt(cp, []);
  assert.ok(p2.includes("H3610 kil'ayim:") && p2.includes('G4773 syngenes:'));
  const p3 = buildAdminSendBackUserPrompt(cp, [], [], [], []);
  assert.ok(p3.includes("H3610 kil'ayim:") && p3.includes('G4773 syngenes:'));
  const { lexiconMap } = buildCheckpointKjvAndLexiconMaps(cp);
  assert.ok(lexiconMap.has('H3610') && lexiconMap.has('G4773'));
});

test('UW-3: WALL-17440 #1 built-in CLASS 3 refusal fires CLASS3_WORD_ADDED_UNNUMBERED_HOLD by number, spelling, and KJV word while served words pass', () => {
  const rounds = {
    DR1: 'Luke 1:36 "Cousin" is a kinswoman.',
    DR2: 'Leviticus 19:19 kilayim means two heterogeneities.',
    CR3: 'Leviticus 19:19 kilayim (two kinds) applies to cattle.',
    CR1: 'Matthew 1:23 parthenos (G3933) means virgin.',
  };

  const servedMap = new Map<string, string>([
    ['G3933', 'G3933 parthenos: a maiden; by implication, an unmarried daughter:--virgin.'],
  ]);
  const addedMap = new Map<string, string>([
    ['H3610', "H3610 kil'ayim: dual of H3608; two heterogeneities:--divers seeds (-e kinds), mingled (seed)."],
    ['G4773', 'G4773 syngenes: a relative (by blood):--cousin, kin(-sfolk, -sman).'],
  ]);

  const entries = [
    // 1. Added word named by Strong's number (Challenger) -> CLASS3_WORD_ADDED_UNNUMBERED_HOLD
    makeClass3Entry({
      side: 'CHALLENGER',
      round: 'DR2',
      quote: 'Leviticus 19:19 kilayim means two heterogeneities.',
      strong: 'H3610',
      l1: 'Leviticus 19:19',
    }),
    // 2. Added word named by spelling (Defender) -> CLASS3_WORD_ADDED_UNNUMBERED_HOLD
    makeClass3Entry({
      side: 'DEFENDER',
      round: 'CR3',
      quote: 'Leviticus 19:19 kilayim (two kinds) applies to cattle.',
      strong: 'WORD: kilayim (two kinds)',
      l1: 'Leviticus 19:19',
    }),
    // 3. Added word named by KJV English rendering (Challenger) -> CLASS3_WORD_ADDED_UNNUMBERED_HOLD
    makeClass3Entry({
      side: 'CHALLENGER',
      round: 'DR1',
      quote: 'Luke 1:36 "Cousin" is a kinswoman.',
      strong: 'WORD: Cousin',
      l1: 'Luke 1:36',
    }),
    // 4. Normally served word (Defender) -> KEPT
    makeClass3Entry({
      side: 'DEFENDER',
      round: 'CR1',
      quote: 'Matthew 1:23 parthenos (G3933) means virgin.',
      strong: 'G3933',
      l1: 'Matthew 1:23',
    }),
    // 5. Compound Strong's mixing added H3610 with served H2233 -> CLASS3_WORD_ADDED_UNNUMBERED_HOLD (WALL-17475 G)
    makeClass3Entry({
      side: 'CHALLENGER',
      round: 'DR2',
      quote: 'Leviticus 19:19 kilayim means two heterogeneities.',
      strong: 'H3610 / H2233',
      l1: 'Leviticus 19:19',
    }),
    // 6. Word on NEITHER served nor added sheet -> CLASS3_WORD_NOT_IN_SERVED_SHEET
    makeClass3Entry({
      side: 'DEFENDER',
      round: 'CR1',
      quote: 'Matthew 1:23 parthenos (G3933) means virgin.',
      strong: 'H9999',
      l1: 'Matthew 1:23',
    }),
  ];

  const servedWithH2233 = new Map<string, string>([
    ...servedMap.entries(),
    ['H2233', "H2233 zera': seed; fruit, posterity."],
  ]);
  const res = validateCardsDeterministic(entries, rounds, servedWithH2233, {
    addedSheetMap: addedMap,
  });

  assert.equal(res.kept_count, 1, 'Only normally served G3933 entry should pass');
  assert.equal(res.kept[0].card.l2_lexicon.strong, 'G3933');
  assert.equal(res.rejected_count, 5);
  assert.deepEqual(
    res.rejected.map(r => r.reject_code),
    [
      CLASS3_WORD_ADDED_UNNUMBERED_HOLD,
      CLASS3_WORD_ADDED_UNNUMBERED_HOLD,
      CLASS3_WORD_ADDED_UNNUMBERED_HOLD,
      CLASS3_WORD_ADDED_UNNUMBERED_HOLD,
      'CLASS3_WORD_NOT_IN_SERVED_SHEET',
    ],
  );

  const note = formatDeterministicRefusalNote(4, 'P1 admin', res);
  assert.ok(note && note.includes(`${CLASS3_WORD_ADDED_UNNUMBERED_HOLD} (4)`));
  assert.ok(note && note.includes('CLASS3_WORD_NOT_IN_SERVED_SHEET (1)'));
});

test('UW-4: Condition 1(b) log renders on Dashboard transcript section and Student Report only when non-empty', () => {
  const addedEntries: UnnumberedL2AddedWord[] = [
    {
      strongs_number: 'G4773',
      line: 'G4773 syngenes: a relative (by blood):--cousin, kin(-sfolk, -sman).',
      round: 'DR1',
      side: 'CHALLENGER',
      l2_words: '"Cousin" names a kinswoman in the text.',
      match_method: 'kjv_word',
    },
    {
      strongs_number: 'H3610',
      line: "H3610 kil'ayim: two heterogeneities:--divers seeds (-e kinds), mingled (seed).",
      round: 'DR2',
      side: 'CHALLENGER',
      l2_words: '"Diverse kind" and "mingled" are kilayim.',
      match_method: 'spelling',
    },
  ];

  const baseState: BadTestimonyDashboardState = {
    enabled: true,
    zero_verdict_authority: true,
    prompts_status: 'CUSTOM_OVERRIDE',
    status: 'COMPLETED',
    config: {
      ...DEFAULT_BAD_TESTIMONY_DASHBOARD_CONFIG,
      enabled: true,
      readingsEnabled: true,
      studentViewEnabled: true,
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
    phase2_ledger: [],
    phase2_entered_conceded: [],
    phase2_reading_notes: [],
    phase2_refusal_notes: [],
    unnumbered_l2_added: addedEntries,
    completed_at: new Date().toISOString(),
  };

  const md = renderBadTestimonyDashboardTranscriptSection(baseState, [], {});
  assert.ok(md.includes("### Unnumbered [L2] Words Added to Readers' Lexicon Sheet"));
  assert.ok(md.includes('[DR1] CHALLENGER: G4773 (kjv_word) -- ""Cousin" names a kinswoman in the text."'));
  assert.ok(md.includes('[DR2] CHALLENGER: H3610 (spelling)'));

  const srJson = buildStudentBadTestimonyReportJson(baseState, [], {});
  assert.ok(srJson && Array.isArray(srJson.unnumbered_l2_added) && srJson.unnumbered_l2_added.length === 2);
  const srText = renderStudentBadTestimonyReportSection(baseState, [], {});
  assert.ok(srText.includes('Lexicon entries added for unnumbered [L2] words:'));
  assert.ok(srText.includes('[DR1] CHALLENGER: G4773 (kjv_word)'));

  // Empty/absent unnumbered_l2_added produces zero section and omits field from Student Report JSON.
  const emptyState: BadTestimonyDashboardState = { ...baseState, unnumbered_l2_added: [] };
  const emptySrJson = buildStudentBadTestimonyReportJson(emptyState, [], {});
  assert.ok(emptySrJson && !('unnumbered_l2_added' in emptySrJson));
  const emptyMd = renderBadTestimonyDashboardTranscriptSection(emptyState, [], {});
  assert.ok(!emptyMd.includes("Unnumbered [L2] Words Added to Readers' Lexicon Sheet"));
});

test('UW-5: End-to-end resolveDashboardLexiconSheet + stagePhase2ReadingsStep1 feeds enlarged sheet to readers and holds back CLASS 3 on added words; stages_rounds.ts untouched', async () => {
  const seenPrompts: string[] = [];
  const mockTransports = {
    db: {
      async readOriginalWords() {
        return makeMockOwRows();
      },
      async readKjvWordMap() {
        return makeMockKjvWordMapRows();
      },
      async readLexiconWords() {
        return makeMockLexRows();
      },
    },
    llm: {
      async call(req: { messages: Array<{ role: string; content: string }> }) {
        const userMsg = req.messages.find(m => m.role === 'user')?.content || '';
        seenPrompts.push(userMsg);
        return {
          text: JSON.stringify({
            entries: [
              makeClass3Entry({
                side: 'CHALLENGER',
                round: 'DR2',
                quote: '[L2] "Diverse kind" and "mingled" are kilayim (two heterogeneities).',
                strong: 'H3610',
                l1: 'Leviticus 19:19',
              }),
            ],
          }),
          finish_reason: 'stop',
          prompt_tokens: 100,
          completion_tokens: 50,
          call_cost: 0.001,
        };
      },
    },
  } as unknown as OrchestratorTransports;

  const cp = {
    run_token: 'ODV1-test-uw5',
    created_at: new Date().toISOString(),
    stage_cursor: 'PHASE2_READINGS_R2_STEP1',
    request: {
      topic: 'Test topic',
      bad_testimony_dashboard: {
        enabled: true,
        readingsEnabled: true,
        adminStep1Prompt: 'SYS P1',
      },
    },
    rounds: {
      CR1: '[L1] Matthew 1:23 "Behold, a virgin shall be with child"\n[L2] parthenos (G3933).',
      DR1: '[L1] Luke 1:36 "thy cousin Elisabeth"\n[L2] "Cousin" names a kinswoman.',
      CR2: '[L1] Matthew 1:23 "virgin"',
      DR2:
        '[L1] Leviticus 19:19 "Thou shalt not let thy cattle gender with a diverse kind"\n' +
        '[L2] "Diverse kind" and "mingled" are kilayim (two heterogeneities).',
    },
    l2_sheets: {
      C2: 'G3933 parthenos: a maiden; by implication, an unmarried daughter:--virgin.',
    },
    call_costs: [],
  } as unknown as DebateCheckpoint;

  const resolved = await resolveDashboardLexiconSheet(cp, mockTransports, 2);
  assert.equal(resolved.unnumberedAdded.length, 2);
  assert.ok(resolved.lex.addedCodes.has('H3610') && resolved.lex.addedCodes.has('G4773'));

  const outCp = await stagePhase2ReadingsStep1(cp, mockTransports, 2, []);
  assert.equal(seenPrompts.length, 2, 'Both GLM and Luna P1 readers must be called');
  for (const prompt of seenPrompts) {
    assert.ok(prompt.includes("H3610 kil'ayim:"), 'Readers must receive added H3610 on enlarged sheet');
    assert.ok(prompt.includes('G4773 syngenes:'), 'Readers must receive added G4773 on enlarged sheet');
  }
  assert.equal(outCp.bad_testimony_dashboard?.unnumbered_l2_added?.length, 2);
  assert.equal(outCp.bad_testimony_dashboard?.admin_step1_validation?.kept_count, 0);
  assert.equal(
    outCp.bad_testimony_dashboard?.admin_step1_validation?.rejected[0]?.reject_code,
    CLASS3_WORD_ADDED_UNNUMBERED_HOLD,
  );
  assert.ok(
    (outCp.bad_testimony_dashboard?.phase2_pending_step?.p1_refusal_notes || []).some(n =>
      n.includes(`${CLASS3_WORD_ADDED_UNNUMBERED_HOLD} (1)`),
    ),
  );

  // Verify 9th caller in orchestrator/stages_rounds.ts stays untouched (calls dedupServedLexiconSheet directly).
  const roundsSrc = fs.readFileSync(
    path.resolve(import.meta.dirname, '../orchestrator/stages_rounds.ts'),
    'utf8',
  );
  assert.ok(roundsSrc.includes('const lexMap = dedupServedLexiconSheet(mergedL2Sheets).map;'));
  assert.ok(!roundsSrc.includes('buildDashboardLexiconSheet'));
  assert.ok(!roundsSrc.includes('resolveDashboardLexiconSheet'));
});
