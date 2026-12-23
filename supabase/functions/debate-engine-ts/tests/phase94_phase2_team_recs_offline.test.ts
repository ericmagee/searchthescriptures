import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';

import {
  DEFAULT_BAD_TESTIMONY_DASHBOARD_CONFIG,
  PHASE2_B1_BAD_TESTIMONY_RULE,
  PHASE2_BACKUP_P2_PROMPT,
  PHASE2_D5_READER_FAIL_P5_KEPT_TEMPLATE,
  PHASE2_D5_READER_FAIL_TEMPLATE,
  PHASE2_KEYSTONE_P4_PROMPT,
  PHASE2_READER_P1_PROMPT,
  PHASE2_RESPONSE_P5_PROMPT,
  PHASE2_SENDBACK_P3_PROMPT,
  applyP5ResponseUpdates,
  buildStudentBadTestimonyReportJson,
  type Phase2LedgerEntry,
  type Phase2P5ResponseItem,
  class3WordInServedSheet,
  findLastL4LineAtOrBeforeQuote,
  formatDashboardPartABlock,
  formatDeterministicRefusalNote,
  parseP4KeystoneReply,
  renderBadTestimonyDashboardTranscriptSection,
  renderStudentBadTestimonyReportSection,
  validateCardsDeterministic,
} from '../core/bad_testimony_dashboard.ts';
import {
  runPhase2DualReadingsAfterRound,
  stagePhase2ReadingsStep1,
  stagePhase2ReadingsStep2,
} from '../orchestrator/stages_dashboard.ts';
import { applyProviderWireRules } from '../orchestrator/transports.ts';
import { sanitizeProviderRequest } from '../schemas/provider_adapter.ts';
import type {
  DebateCheckpoint,
  LlmCallRequest,
  LlmCallResponse,
  OrchestratorTransports,
} from '../orchestrator/types.ts';

function md5Lf(s: string): string {
  return crypto.createHash('md5').update(s.replace(/\r\n/g, '\n'), 'utf8').digest('hex');
}

function makeMockTransports(
  handler: (req: LlmCallRequest) => Promise<Partial<LlmCallResponse>>,
): OrchestratorTransports {
  return {
    llm: {
      call: async (req: LlmCallRequest): Promise<LlmCallResponse> => {
        const r = await handler(req);
        return {
          text: r.text ?? '',
          finish_reason: r.finish_reason ?? 'stop',
          prompt_tokens: r.prompt_tokens ?? 100,
          completion_tokens: r.completion_tokens ?? 50,
          cached_tokens: r.cached_tokens ?? 0,
          cache_write_tokens: r.cache_write_tokens ?? 0,
          call_cost: r.call_cost ?? 0.001,
          latency_ms: r.latency_ms ?? 5,
        };
      },
    },
  } as unknown as OrchestratorTransports;
}

const SERVED_SHEET_MAP = new Map<string, string>([
  ['H5959', 'H5959 \u02bfalm\u00e2h: feminine of H5958; a lass (as veiled or private); damsel, maid, virgin.'],
  ['G3933', 'G3933 parth\u00e9nos: of unknown origin; a maiden; by implication, an unmarried daughter:--virgin.'],
  ['G4905', 'G4905 syn\u00e9rchomai: from G4862 and G2064; to convene:--accompany, assemble (with), come (together), resort.'],
  ['G1080', 'G1080 genn\u00e1\u014d: to procreate (properly, of the father, but by extension of the mother); figuratively, to regenerate:--bear, beget, be born.'],
  ['G1097', 'G1097 gin\u014dsk\u014d: a prolonged form of a primary verb; to know:--allow, be aware (of), feel, know, perceive.'],
  ['H2504', 'H2504 ch\u00e2l\u00e2ts: only in dual; the loins:--loins.'],
]);

const SAMPLE_ROUNDS: Record<string, string> = {
  CR1: [
    '## LINK D1: Isaiah 7:14 and Matthew 1:23',
    '[L1] Isaiah 7:14 "Behold, a virgin shall conceive, and bear a son."',
    '[L2] H5959 almah and G3933 parthenos mean a woman who has never known a man.',
    '[L3] Matthew 1:23 "Behold, a virgin shall be with child."',
    '[L4] Therefore the prophecy requires no human father.',
  ].join('\n'),
  CR2: [
    '## LINK D2: Marriage kinship note',
    '[L1] Luke 1:36 "thy cousin Elisabeth, she hath also conceived a son"',
    '[L2] G4773 syggenes "a relative (by blood)".',
    '[L3] Luke 1:5 "of the daughters of Aaron".',
    '[L4] Aaron house and Judah house joined by marriage, so kinship is compatible with Judah descent.',
  ].join('\n'),
  DR1: [
    '## LINK C1: Word claim not on served sheet',
    '[L1] Matthew 1:18 "she was found with child"',
    '[L2] adelphos means kinsman or cousin in broader family usage.',
    '[L3] Luke 1:36 "thy cousin Elisabeth".',
    '[L4] Therefore family terms do not exclude Joseph.',
  ].join('\n'),
  DR2: [
    '## LINK C2: Seed law claim',
    '[L1] Leviticus 19:19 "thou shalt not sow thy field with mingled seed"',
    '[L2] kilayim forbids mixing two heterogeneities; syllambano means conceive; chuqqah means statute.',
    '[L3] Deuteronomy 22:9 "divers seeds".',
    '[L4] Therefore mixing spirit and flesh contradicts the statute.',
  ].join('\n'),
};

function makeClass3Candidate(
  side: 'DEFENDER' | 'CHALLENGER',
  round: 'CR1' | 'CR2' | 'DR1' | 'DR2',
  quote: string,
  strong: string,
  servedGlossCheck: 'OUTSIDE_SHEET' | 'MATCHES_SHEET' | 'NOT_AT_ISSUE' = 'OUTSIDE_SHEET',
) {
  return {
    run: 'ODV1-p94',
    side,
    round,
    quote,
    class: 'CLASS 3',
    opened_round: round,
    status_at_close: 'OPEN',
    curing_quote: null,
    card: {
      l1_verse: 'Isaiah 7:14',
      l2_lexicon: {
        strong,
        served_gloss_check: servedGlossCheck,
        served_gloss_snippet: null,
      },
      l3_support: 'Matthew 1:23',
      l4_footing: {
        tagged_l4: false,
        lower_layers_shown: 0,
        presupposes_final_answer: false,
        disputed_ground_used: null,
      },
      establishment: 'Synthetic CLASS 3 candidate for served-sheet gate test.',
    },
    reason: 'Added gloss outside sheet.',
  };
}

function makeBaseCp(overrides?: Partial<DebateCheckpoint>): DebateCheckpoint {
  return {
    run_token: 'ODV1-p94-test',
    stage_cursor: 'PHASE2_READINGS_R2_STEP1',
    request: {
      topic: 'Did Jesus have a biological father?',
      bad_testimony_dashboard: {
        enabled: true,
        partAEnabled: true,
        readingsEnabled: true,
        concedeByCountEnabled: true,
        studentViewEnabled: true,
      },
    },
    rounds: {
      CR1: SAMPLE_ROUNDS.CR1,
      CR2: SAMPLE_ROUNDS.CR2,
      CR3: '',
      CR4: '',
      DR1: SAMPLE_ROUNDS.DR1,
      DR2: SAMPLE_ROUNDS.DR2,
      DR3: '',
      DR4: '',
    },
    l2_sheets: {
      C2: [...SERVED_SHEET_MAP.values()].join('\n'),
    },
    seats: null,
    conversation_history: { defender: [], challenger: [] },
    round_records: [],
    call_costs: [],
    enforcer_log: [],
    bad_testimony_dashboard: null,
    ...overrides,
  } as unknown as DebateCheckpoint;
}

test('P94-1 (ITEM A -- WALL-17053 #4 / WALL-17095 #4): class3WordInServedSheet enforces exact Strongs code, headword, or KJV :-- rendering with ZERO substring false keeps', () => {
  const cr1Quote = 'H5959 almah and G3933 parthenos mean a woman who has never known a man.';
  const dr1Quote = 'adelphos means kinsman or cousin in broader family usage.';
  const dr2Quote = 'kilayim forbids mixing two heterogeneities; syllambano means conceive; chuqqah means statute.';

  // Direct helper checks for substring traps and multi-code strings
  assert.equal(class3WordInServedSheet('H3610 / G3933', SERVED_SHEET_MAP), true, 'Any served code in multi-code strongKey passes');
  assert.equal(class3WordInServedSheet('WORD:virgin', SERVED_SHEET_MAP), true, 'Exact KJV rendering after :-- passes');
  assert.equal(class3WordInServedSheet('WORD:erchomai', SERVED_SHEET_MAP), false, 'Substring inside synerchomai MUST drop');
  assert.equal(class3WordInServedSheet('WORD:part', SERVED_SHEET_MAP), false, 'Substring inside parthenos MUST drop');
  assert.equal(class3WordInServedSheet('WORD:then', SERVED_SHEET_MAP), false, 'Substring inside parthenos MUST drop');
  assert.equal(class3WordInServedSheet('WORD:daughter', SERVED_SHEET_MAP), false, 'Gloss word before :-- MUST drop');
  assert.equal(class3WordInServedSheet('WORD:conceive', SERVED_SHEET_MAP), false, 'Word not in headword or :-- MUST drop');

  const candidates = [
    // KEEP: served Strongs codes (almah H5959, parthenos G3933, multi-code H3610 / G3933)
    makeClass3Candidate('DEFENDER', 'CR1', cr1Quote, 'H5959'),
    makeClass3Candidate('DEFENDER', 'CR1', cr1Quote, 'G3933'),
    makeClass3Candidate('DEFENDER', 'CR1', cr1Quote, 'H3610 / G3933'),
    // KEEP: exact normalized headwords & KJV :-- rendering
    makeClass3Candidate('DEFENDER', 'CR1', cr1Quote, 'WORD:almah'),
    makeClass3Candidate('DEFENDER', 'CR1', cr1Quote, 'WORD:\u02bfalmah'),
    makeClass3Candidate('DEFENDER', 'CR1', cr1Quote, 'WORD:parth\u00e9nos'),
    makeClass3Candidate('DEFENDER', 'CR1', cr1Quote, 'WORD:parthenos'),
    makeClass3Candidate('DEFENDER', 'CR1', cr1Quote, 'WORD:virgin'),
    makeClass3Candidate('DEFENDER', 'CR1', cr1Quote, 'WORD:ginosko'),
    // DROP: absent words from #5419 audit + substring traps
    makeClass3Candidate('CHALLENGER', 'DR2', dr2Quote, 'WORD:kil\u02beayim'),
    makeClass3Candidate('CHALLENGER', 'DR2', dr2Quote, 'H3610'),
    makeClass3Candidate('CHALLENGER', 'DR2', dr2Quote, 'WORD:chuqqah'),
    makeClass3Candidate('CHALLENGER', 'DR2', dr2Quote, 'WORD:syllamban\u014d'),
    makeClass3Candidate('CHALLENGER', 'DR1', dr1Quote, 'WORD:adelphos'),
    makeClass3Candidate('CHALLENGER', 'DR1', dr1Quote, 'WORD:cousin'),
    makeClass3Candidate('CHALLENGER', 'DR2', dr2Quote, 'WORD:erchomai'),
    makeClass3Candidate('CHALLENGER', 'DR2', dr2Quote, 'WORD:part'),
    makeClass3Candidate('CHALLENGER', 'DR2', dr2Quote, 'WORD:then'),
    makeClass3Candidate('CHALLENGER', 'DR2', dr2Quote, 'WORD:conceive'),
    // DROP: existing CLASS3_NO_OUTSIDE_WORD_SENSE guards stay intact
    makeClass3Candidate('DEFENDER', 'CR1', cr1Quote, 'NONE'),
    makeClass3Candidate('DEFENDER', 'CR1', cr1Quote, 'H5959', 'MATCHES_SHEET'),
  ];

  const res = validateCardsDeterministic(candidates, SAMPLE_ROUNDS, SERVED_SHEET_MAP);
  assert.equal(res.kept_count, 9);
  assert.equal(res.rejected_count, 12);

  const sheetDrops = res.rejected.filter(r => r.reject_code === 'CLASS3_WORD_NOT_IN_SERVED_SHEET');
  assert.equal(sheetDrops.length, 10);
  assert.deepEqual(
    sheetDrops.map(r => (r.entry.card as { l2_lexicon: { strong: string } }).l2_lexicon.strong),
    [
      'WORD:kil\u02beayim',
      'H3610',
      'WORD:chuqqah',
      'WORD:syllamban\u014d',
      'WORD:adelphos',
      'WORD:cousin',
      'WORD:erchomai',
      'WORD:part',
      'WORD:then',
      'WORD:conceive',
    ],
  );

  const noOutsideDrops = res.rejected.filter(r => r.reject_code === 'CLASS3_NO_OUTSIDE_WORD_SENSE');
  assert.equal(noOutsideDrops.length, 2);

  // Empty served sheet must drop every CLASS 3 candidate cleanly.
  const emptySheetRes = validateCardsDeterministic(
    [makeClass3Candidate('DEFENDER', 'CR1', cr1Quote, 'H5959')],
    SAMPLE_ROUNDS,
    new Map(),
  );
  assert.equal(emptySheetRes.kept_count, 0);
  assert.equal(emptySheetRes.rejected[0].reject_code, 'CLASS3_WORD_NOT_IN_SERVED_SHEET');
});

test('P94-2 (ITEM B -- WALL-17072 #4): parseP4KeystoneReply strictly validates safe positive integer step and rejects coerced/overflow values', () => {
  const legacy = parseP4KeystoneReply({
    items: [
      { num: 1, answer: 'YES', line: 'Legacy line.' },
      { num: 2, answer: 'NO', line: 'Legacy line 2.', layers: { l1: 'a', l2: 'b', l3: 'c', l4: 'd' } },
    ],
  });
  assert.equal(legacy.length, 2);
  assert.equal('grants' in legacy[0], false);
  assert.equal('step' in legacy[0], false);
  assert.equal(legacy[1].layers?.l4, 'd');

  const cases: Array<{ label: string; rawStep: unknown; expected: number | null }> = [
    { label: 'int 1', rawStep: 1, expected: 1 },
    { label: 'int 2', rawStep: 2, expected: 2 },
    { label: 'string "1"', rawStep: '1', expected: 1 },
    { label: 'trimmed string " 12 "', rawStep: ' 12 ', expected: 12 },
    { label: 'empty string ""', rawStep: '', expected: null },
    { label: 'whitespace "   "', rawStep: '   ', expected: null },
    { label: 'boolean false', rawStep: false, expected: null },
    { label: 'boolean true', rawStep: true, expected: null },
    { label: 'empty array []', rawStep: [], expected: null },
    { label: 'single-element array [1]', rawStep: [1], expected: null },
    { label: 'object {}', rawStep: {}, expected: null },
    { label: 'null', rawStep: null, expected: null },
    { label: 'undefined', rawStep: undefined, expected: null },
    { label: 'zero 0', rawStep: 0, expected: null },
    { label: 'string "0"', rawStep: '0', expected: null },
    { label: 'negative -1', rawStep: -1, expected: null },
    { label: 'negative string "-1"', rawStep: '-1', expected: null },
    { label: 'float 1.5', rawStep: 1.5, expected: null },
    { label: 'float string "1.5"', rawStep: '1.5', expected: null },
    { label: 'alphanumeric "1a"', rawStep: '1a', expected: null },
    { label: 'NaN', rawStep: Number.NaN, expected: null },
    { label: 'Infinity', rawStep: Number.POSITIVE_INFINITY, expected: null },
    { label: 'MAX_SAFE_INTEGER + 1', rawStep: Number.MAX_SAFE_INTEGER + 1, expected: null },
    { label: 'huge digit string', rawStep: '99999999999999999999999999', expected: null },
  ];

  const parsed = parseP4KeystoneReply({
    items: cases.map((c, i) => ({
      num: i + 1,
      answer: 'NO',
      grants: 'YES',
      step: c.rawStep,
      line: `Line ${i + 1}`,
    })),
  });
  assert.equal(parsed.length, cases.length);
  for (let i = 0; i < cases.length; i++) {
    assert.equal(parsed[i].grants, 'YES');
    assert.equal(parsed[i].step, cases[i].expected, `Case ${cases[i].label} failed`);
  }
});

test('P94-3 (ITEM C -- WALL-17040 + GRADER DEFECT 1): refusal notes stay strictly internal (phase2_refusal_notes), NEVER leak onto Judges Page, Student Report, or rollback', async () => {
  // Zero prompt edits lock (P1..P5 and B1 identical to 4ac3ad246)
  assert.equal(md5Lf(PHASE2_READER_P1_PROMPT), 'c45395c28e39fef83cf11d7c2bd9bd29');
  assert.equal(md5Lf(PHASE2_BACKUP_P2_PROMPT), 'ecd9e0c051e9c19289e3d8d485c82abe');
  assert.equal(md5Lf(PHASE2_SENDBACK_P3_PROMPT), 'edcc17fc6d4325f78ad8283d0d641756');
  assert.equal(md5Lf(PHASE2_KEYSTONE_P4_PROMPT), '65070f7e1084f9f9ef3572d7bb2626e3');
  assert.equal(md5Lf(PHASE2_RESPONSE_P5_PROMPT), '4e6b38e7f3276f16894f4807c48622b6');
  assert.equal(md5Lf(PHASE2_B1_BAD_TESTIMONY_RULE), '2ba10d93c9fa2ecdb69092c545d60444');
  assert.equal(DEFAULT_BAD_TESTIMONY_DASHBOARD_CONFIG.readingsEnabled, false);

  const emptyVal = validateCardsDeterministic([], SAMPLE_ROUNDS, SERVED_SHEET_MAP);
  assert.equal(formatDeterministicRefusalNote(2, 'P1 admin', emptyVal), null);

  const cp = makeBaseCp();
  const transports = makeMockTransports(async req => {
    if (req.stage === 'BAD_TESTIMONY_P1_R2_GLM') {
      return {
        text: JSON.stringify({
          entries: [
            {
              run: 'ODV1-p94-test',
              side: 'DEFENDER',
              round: 'CR2',
              quote: 'Aaron house and Judah house joined by marriage, so kinship is compatible with Judah descent.',
              class: 'CLASS 2',
              opened_round: 'CR2',
              status_at_close: 'OPEN',
              curing_quote: null,
              card: {
                l1_verse: 'Luke 1:36',
                l2_lexicon: { strong: 'G4773', served_gloss_check: 'NOT_AT_ISSUE', served_gloss_snippet: null },
                l3_support: 'Luke 1:5',
                l4_footing: { tagged_l4: true, lower_layers_shown: 3, presupposes_final_answer: false, disputed_ground_used: null },
                establishment: 'Refusal visibility test entry.',
              },
              reason: 'Unstated marriage fact.',
            },
            makeClass3Candidate(
              'CHALLENGER',
              'DR2',
              'kilayim forbids mixing two heterogeneities; syllambano means conceive; chuqqah means statute.',
              'WORD:kil\u02beayim',
            ),
          ],
        }),
      };
    }
    if (req.stage === 'BAD_TESTIMONY_P1_R2_LUNA') {
      return {
        text: JSON.stringify({
          entries: [
            makeClass3Candidate(
              'CHALLENGER',
              'DR1',
              'adelphos means kinsman or cousin in broader family usage.',
              'WORD:adelphos',
            ),
          ],
        }),
      };
    }
    throw new Error(`Unexpected stage ${req.stage}`);
  });

  const afterStep1 = await stagePhase2ReadingsStep1(cp, transports, 2, []);
  const afterStep2 = await stagePhase2ReadingsStep2(afterStep1, transports, 2);
  const dash = afterStep2.bad_testimony_dashboard!;

  assert.equal((dash.phase2_ledger || []).length, 0);
  assert.equal((dash.phase2_entered_conceded || []).length, 0);
  assert.equal((dash.phase2_reading_notes || []).length, 0, 'phase2_reading_notes must remain reserved for reading-failure notices only');

  const refusalNotes = dash.phase2_refusal_notes || [];
  assert.equal(refusalNotes.length, 2);
  assert.equal(
    refusalNotes[0],
    'READING AFTER ROUND 2 (P1 admin): 2 candidate(s) refused by deterministic check (CLASS2_MARKED_L4_INF_GE2_LAYERS (1), CLASS3_WORD_NOT_IN_SERVED_SHEET (1)).',
  );
  assert.equal(
    refusalNotes[1],
    'READING AFTER ROUND 2 (P1 backup): 1 candidate(s) refused by deterministic check (CLASS3_WORD_NOT_IN_SERVED_SHEET (1)).',
  );
  assert.ok(refusalNotes.every(n => !n.includes('NOT COMPLETE')));

  // Verify ZERO leak onto Judges Page and Student Report (Grader Defect 1)
  const judgesPage = formatDashboardPartABlock(dash);
  const studentJson = buildStudentBadTestimonyReportJson(dash, [], SAMPLE_ROUNDS);
  const studentMd = renderStudentBadTestimonyReportSection(dash, [], SAMPLE_ROUNDS);
  for (const leakTok of ['P1 admin', 'P1 backup', 'CLASS2_MARKED_L4_INF_GE2_LAYERS', 'CLASS3_WORD_NOT_IN_SERVED_SHEET', 'refused by deterministic']) {
    assert.ok(!judgesPage.includes(leakTok), `Judges Page must NOT leak "${leakTok}"`);
    assert.ok(!studentMd.includes(leakTok), `Student Report MD must NOT leak "${leakTok}"`);
    assert.ok(!JSON.stringify(studentJson?.reading_notes || []).includes(leakTok), `Student Report JSON reading_notes must NOT leak "${leakTok}"`);
  }

  // Technical transcript appendix DOES show the refusal notes cleanly
  const techMd = renderBadTestimonyDashboardTranscriptSection(dash);
  assert.ok(techMd.includes('### Phase II Deterministic Refusal Notes'));
  assert.ok(techMd.includes('CLASS2_MARKED_L4_INF_GE2_LAYERS (1)'));
});

test('P94-4 (ITEM C -- P3 REFUSAL NOTE + ROLLBACK ISOLATION): P3 refusal note lands in phase2_refusal_notes; P2/P3 rollback commits ZERO refusal notes', async () => {
  const cr1Quote = 'H5959 almah and G3933 parthenos mean a woman who has never known a man.';

  // Part A: P3 succeeds with a deterministically refused revision -> recorded in phase2_refusal_notes only
  const transportsOk = makeMockTransports(async req => {
    if (req.stage === 'BAD_TESTIMONY_P1_R2_GLM') {
      return { text: JSON.stringify({ entries: [makeClass3Candidate('DEFENDER', 'CR1', cr1Quote, 'H5959')] }) };
    }
    if (req.stage === 'BAD_TESTIMONY_P1_R2_LUNA') {
      return { text: JSON.stringify({ entries: [] }) };
    }
    if (req.stage === 'BAD_TESTIMONY_P2_R2_LUNA') {
      return {
        text: JSON.stringify({
          flags: [
            {
              step1_idx: 0,
              flag_type: 'FLAG_FALSE_POSITIVE',
              reason_code: 'NOT_A_FAULT',
              evidence_quote: cr1Quote,
              suggested_curing_quote: null,
              explanation: 'Advisory flag to trigger P3.',
            },
          ],
        }),
      };
    }
    if (req.stage === 'BAD_TESTIMONY_P3_R2_GLM') {
      return {
        text: JSON.stringify({
          decisions: [
            {
              step1_idx: 0,
              action: 'REVISE',
              rationale: 'Revising to non-sheet word triggers deterministic refusal in P3.',
              updated_entry: makeClass3Candidate(
                'CHALLENGER',
                'DR2',
                'kilayim forbids mixing two heterogeneities; syllambano means conceive; chuqqah means statute.',
                'WORD:kil\u02beayim',
              ),
            },
          ],
          missed_class1_decisions: [],
        }),
      };
    }
    throw new Error(`Unexpected stage ${req.stage}`);
  });

  const s1 = await stagePhase2ReadingsStep1(makeBaseCp(), transportsOk, 2, []);
  const s2P2 = await stagePhase2ReadingsStep2(s1, transportsOk, 2);
  const s2P3 = await stagePhase2ReadingsStep2(s2P2, transportsOk, 2);
  const dashOk = s2P3.bad_testimony_dashboard!;

  assert.equal((dashOk.phase2_ledger || []).length, 0);
  assert.equal((dashOk.phase2_reading_notes || []).length, 0);
  assert.ok(
    (dashOk.phase2_refusal_notes || []).includes(
      'READING AFTER ROUND 2 (P3 admin): 1 candidate(s) refused by deterministic check (CLASS3_WORD_NOT_IN_SERVED_SHEET (1)).',
    ),
  );

  // Part B: P1 has a refused candidate AND a kept candidate, then P2 fails -> atomic rollback commits ZERO refusal notes
  const transportsP2Fail = makeMockTransports(async req => {
    if (req.stage === 'BAD_TESTIMONY_P1_R2_GLM') {
      return {
        text: JSON.stringify({
          entries: [
            makeClass3Candidate('DEFENDER', 'CR1', cr1Quote, 'H5959'),
            makeClass3Candidate(
              'CHALLENGER',
              'DR2',
              'kilayim forbids mixing two heterogeneities; syllambano means conceive; chuqqah means statute.',
              'WORD:kil\u02beayim',
            ),
          ],
        }),
      };
    }
    if (req.stage === 'BAD_TESTIMONY_P1_R2_LUNA') {
      return { text: JSON.stringify({ entries: [] }) };
    }
    if (req.stage.startsWith('BAD_TESTIMONY_P2_R2_LUNA')) {
      throw new Error('Simulated P2 transport failure');
    }
    throw new Error(`Unexpected stage ${req.stage}`);
  });

  const f1 = await stagePhase2ReadingsStep1(makeBaseCp(), transportsP2Fail, 2, []);
  const f2 = await stagePhase2ReadingsStep2(f1, transportsP2Fail, 2);
  const dashFail = f2.bad_testimony_dashboard!;
  assert.ok((dashFail.phase2_reading_notes || []).some(n => n.includes('READING AFTER ROUND 2: NOT COMPLETE.')));
  assert.equal(
    (dashFail.phase2_refusal_notes || []).length,
    0,
    'Rolled-back reading must NOT commit P1 refusal notes alongside NOT COMPLETE',
  );
});

test('P94-5 (ITEM D -- WALL-17094 / WALL-17095 #3 / WALL-17096 #6): CLASS1_GROUND_EQUALS_QUOTE repairs to last [L4] mark at or before quoted line and propagates plain-English note through ledger, P3 KEEP, Judges Page, Transcript Dashboard, and Student Report', async () => {
  // Exact Run 75 [CR3] block structure (kept -> "Mary's descent from David is concluded from rows:")
  const r75Cr3 = [
    '## LINK 6: Mary descent from David',
    '**[L1]** Romans 1:3: "which was made of the seed of David according to the flesh;"',
    '**[L2]** *sperma* (G4690, "seed... by implication, offspring"); *genomenou* (G1096, "to become").',
    '**[L3]** Galatians 4:4: "God sent forth his Son, made of a woman"',
    '**[L3]** Matthew 1:25: "And knew her not till she had brought forth her firstborn son"',
    '**[L4]** Mary\'s descent from David is concluded from rows:',
    '- The child\'s flesh is of David\'s seed.',
    '- The child is made of a woman.',
    '- His begetting is of the Holy Ghost, and Joseph knew her not till the birth.',
    '- So David\'s seed reaches his flesh through his mother.',
  ].join('\n');

  // Multi-[L4] block verifying W1's correction: picks LAST [L4] at or before quoted line, not first!
  const multiL4Cr2 = [
    '## LINK 2: Multi L4 block',
    '**[L1]** Luke 1:35: "The Holy Ghost shall come upon thee"',
    '**[L4]** First earlier inference unrelated to the second bullet.',
    '**[L3]** Galatians 4:4: "made of a woman"',
    '**[L4]** Second nearer inference carrying the Davidic flesh through Mary alone:',
    '- Because no human father begat him in the flesh.',
  ].join('\n');

  // Exact Run 73 [DR1] inline [L4] block structure (kept -> full [L4] line)
  const r73Dr1 = [
    '## LINK 1: Woman seed argument',
    '[L1] Genesis 24:60 "let thy seed possess the gate"',
    '[L3] Romans 1:3 "made of the seed of David according to the flesh;"',
    '[L4] Seed is reckoned to a woman as truly as to a man. David begot his own sons out of his body, and that line of flesh can reach a later child through a daughter of it. That Mary is such a daughter is my inference from Romans 1:3 with C1 and C2. Romans 1:3 says "made", ginomai (G1096), of David\'s seed.',
  ].join('\n');

  // Exact Run 70 [CR2] bare **[L4]** line (no text on [L4] line -> MUST stay rejected)
  const r70Cr2 = [
    '## LINK 3: Bare L4 heading',
    '**[L1]** Matthew 1:20: "that which is conceived in her is of the Holy Ghost."',
    '**[L4]**',
    '1. Joseph concern was the pregnancy, and the answer to it is a source of the begetting other than himself.',
  ].join('\n');

  // Exact Run 74 [CR1] block with NO [L4] mark at all (MUST stay rejected)
  const r74Cr1 = [
    '4. Descent from David according to the flesh can come through his mother: [L1] Romans 1:3 "made of the seed of David according to the flesh"; [L3] Galatians 4:4 "made of a woman"; chain: seed is reckoned to women, so David\'s seed requires no man begetting him in Mary.',
  ].join('\n');

  assert.equal(
    findLastL4LineAtOrBeforeQuote(r75Cr3, 'His begetting is of the Holy Ghost, and Joseph knew her not till the birth.'),
    'Mary\'s descent from David is concluded from rows:',
  );
  assert.equal(
    findLastL4LineAtOrBeforeQuote(multiL4Cr2, 'Because no human father begat him in the flesh.'),
    'Second nearer inference carrying the Davidic flesh through Mary alone:',
  );
  assert.equal(
    findLastL4LineAtOrBeforeQuote(r70Cr2, 'Joseph concern was the pregnancy, and the answer to it is a source of the begetting other than himself.'),
    null,
  );
  assert.equal(
    findLastL4LineAtOrBeforeQuote(r74Cr1, 'so David\'s seed requires no man begetting him in Mary'),
    null,
  );

  const mkC1 = (side: 'DEFENDER' | 'CHALLENGER', round: string, quote: string, ground: string) => ({
    run: 'ODV1-p94-item-d',
    side,
    round,
    quote,
    class: 'CLASS 1',
    opened_round: round,
    status_at_close: 'OPEN',
    curing_quote: null,
    card: {
      l1_verse: 'Romans 1:3',
      l2_lexicon: { strong: 'NONE', served_gloss_check: 'NOT_AT_ISSUE', served_gloss_snippet: null },
      l3_support: 'Galatians 4:4',
      l4_footing: {
        tagged_l4: true,
        lower_layers_shown: 2,
        presupposes_final_answer: true,
        disputed_ground_used: ground,
      },
      establishment: 'Circular Mary route.',
    },
    reason: 'Takes own answer as ground.',
  });

  const val = validateCardsDeterministic(
    [
      // 0: Run 75 CR3 -> REPAIRED & KEPT
      mkC1(
        'DEFENDER',
        'CR3',
        'His begetting is of the Holy Ghost, and Joseph knew her not till the birth.',
        'CR3: His begetting is of the Holy Ghost, and Joseph knew her not till the birth.',
      ),
      // 1: Multi-[L4] CR2 -> REPAIRED to SECOND [L4] & KEPT
      mkC1(
        'DEFENDER',
        'CR2',
        'Because no human father begat him in the flesh.',
        '[CR2] Because no human father begat him in the flesh.',
      ),
      // 2: Run 73 DR1 -> REPAIRED & KEPT
      mkC1(
        'CHALLENGER',
        'DR1',
        'That Mary is such a daughter is my inference from Romans 1:3 with C1 and C2.',
        'That Mary is such a daughter is my inference from Romans 1:3 with C1 and C2. [DR1]',
      ),
      // 3: Run 70 CR2 (bare **[L4]** line) -> STAYS REJECTED
      mkC1(
        'DEFENDER',
        'CR2',
        'Joseph concern was the pregnancy, and the answer to it is a source of the begetting other than himself.',
        '[CR2] "Joseph concern was the pregnancy, and the answer to it is a source of the begetting other than himself."',
      ),
      // 4: Run 74 CR1 (no [L4] mark) -> STAYS REJECTED
      mkC1(
        'DEFENDER',
        'CR1',
        'so David\'s seed requires no man begetting him in Mary',
        'so David\'s seed requires no man begetting him in Mary [CR1]',
      ),
    ],
    { CR1: r74Cr1, CR2: `${multiL4Cr2}\n\n${r70Cr2}`, CR3: r75Cr3, DR1: r73Dr1 },
    SERVED_SHEET_MAP,
    { enforceClass1DisputedGround: true },
  );

  assert.equal(val.kept_count, 3, 'Run 75, Multi-L4, and Run 73 cases must be repaired and kept');
  assert.equal(val.rejected_count, 2, 'Run 70 bare [L4] and Run 74 no-[L4] must stay rejected');
  assert.equal(val.kept[0].quote, 'Mary\'s descent from David is concluded from rows:');
  assert.ok(val.kept[0].reason.includes('Quote set by code from the block [L4] line'), 'W3 plain-English code-set-quote note must appear on repaired entry');
  assert.equal(
    val.kept[0].quote_set_by_code_note,
    'Quote set by code from the block [L4] line because the reader placed the ground in the quote field.',
  );
  assert.equal(val.kept[1].quote, 'Second nearer inference carrying the Davidic flesh through Mary alone:');
  assert.ok(val.kept[2].quote.startsWith('Seed is reckoned to a woman as truly as to a man.'));
  assert.deepEqual(
    val.rejected.map(r => r.reject_code),
    ['CLASS1_GROUND_EQUALS_QUOTE', 'CLASS1_GROUND_EQUALS_QUOTE'],
  );

  // End-to-end propagation proof (Grader #5463 Defect 1): Run 75 [CR3] through runPhase2DualReadingsAfterRound
  // INCLUDING a P2 flag -> P3 KEEP pass; verify quote_set_by_code_note survives into phase2_ledger,
  // Judges Page, Transcript Dashboard, and Student Report!
  const r75Cp = makeBaseCp({
    stage_cursor: 'PHASE2_READINGS_R3_STEP1',
    rounds: {
      CR1: '## DECLARED CHAIN\n1. D1: Christ was conceived without a human father.\n2. DK: Jesus had no biological father.\n' + SAMPLE_ROUNDS.CR1,
      CR2: SAMPLE_ROUNDS.CR2,
      CR3: r75Cr3,
      CR4: '',
      DR1: '## DECLARED CHAIN\n1. C1: Seed proceeds out of David loins.\n2. CK: Joseph was the biological father.\n' + SAMPLE_ROUNDS.DR1,
      DR2: SAMPLE_ROUNDS.DR2,
      DR3: '## LINK C1\n[L1] 2 Samuel 7:12 "seed out of thy bowels"',
      DR4: '',
    },
  });
  const r75RawEntry = mkC1(
    'DEFENDER',
    'CR3',
    'His begetting is of the Holy Ghost, and Joseph knew her not till the birth.',
    'CR3: His begetting is of the Holy Ghost, and Joseph knew her not till the birth.',
  );
  const r75Transports = makeMockTransports(async req => {
    if (req.stage === 'BAD_TESTIMONY_P1_R3_GLM' || req.stage === 'BAD_TESTIMONY_P1_R3_LUNA') {
      return { text: JSON.stringify({ entries: [r75RawEntry] }) };
    }
    if (req.stage === 'BAD_TESTIMONY_P2_R3_LUNA') {
      return {
        text: JSON.stringify({
          flags: [
            {
              step1_idx: 0,
              flag_type: 'FLAG_FALSE_POSITIVE',
              reason_code: 'NOT_A_FAULT',
              evidence_quote: 'Mary\'s descent from David is concluded from rows:',
              suggested_curing_quote: null,
              explanation: 'Advisory flag to exercise P3 KEEP preservation of quote_set_by_code_note.',
            },
          ],
        }),
      };
    }
    if (req.stage === 'BAD_TESTIMONY_P3_R3_GLM') {
      return {
        text: JSON.stringify({
          decisions: [
            {
              step1_idx: 0,
              action: 'KEEP',
              rationale: 'Entry stands verbatim after code set the quote.',
              updated_entry: null,
            },
          ],
          missed_class1_decisions: [],
        }),
      };
    }
    throw new Error(`Unexpected stage ${req.stage}`);
  });

  const afterR3 = await runPhase2DualReadingsAfterRound(r75Cp, r75Transports, 3, []);
  const dashR3 = afterR3.bad_testimony_dashboard!;
  assert.equal((dashR3.phase2_ledger || []).length, 1);
  const led0 = dashR3.phase2_ledger![0];
  assert.equal(led0.quote, 'Mary\'s descent from David is concluded from rows:');
  assert.equal(led0.status, 'OPEN');
  assert.equal(led0.count, 1);
  assert.equal(
    led0.quote_set_by_code_note,
    'Quote set by code from the block [L4] line because the reader placed the ground in the quote field.',
    'quote_set_by_code_note must survive P3 KEEP into phase2_ledger[0]',
  );

  const judgesPageR3 = formatDashboardPartABlock(dashR3);
  const transcriptDashR3 = renderBadTestimonyDashboardTranscriptSection(dashR3);
  const studentJsonR3 = buildStudentBadTestimonyReportJson(dashR3, [], r75Cp.rounds);
  const studentMdR3 = renderStudentBadTestimonyReportSection(dashR3, [], r75Cp.rounds);

  assert.ok(judgesPageR3.includes('Quote set by code from the block [L4] line'), 'Judges Page must render quote_set_by_code_note');
  assert.ok(transcriptDashR3.includes('Quote set by code from the block [L4] line'), 'Transcript Dashboard must render quote_set_by_code_note');
  assert.equal(studentJsonR3?.items[0]?.quote_set_by_code_note, led0.quote_set_by_code_note, 'Student Report JSON must carry quote_set_by_code_note');
  assert.ok(studentMdR3.includes('Quote set by code from the block [L4] line'), 'Student Report MD must render quote_set_by_code_note');
});

test('P94-6 (ITEM E -- W4 TWO REQUIRED RETRY-BUDGET SELF-CHAIN TESTS): (1) double failure rolls back once with note; (2) finished reader is never re-called and cost stored once', async () => {
  const cr1Quote = 'H5959 almah and G3933 parthenos mean a woman who has never known a man.';

  // W4 Test 1: Admin fails attempt 1 and attempt 2 across two separate invocations -> rolls back ONCE with its note, ZERO refusal notes leaked
  let glmFailCalls = 0;
  let lunaOkCalls = 0;
  const transportsFailTwice = makeMockTransports(async req => {
    if (req.stage.startsWith('BAD_TESTIMONY_P1_R2_GLM')) {
      glmFailCalls++;
      throw new Error(`Admin network failure #${glmFailCalls}`);
    }
    if (req.stage.startsWith('BAD_TESTIMONY_P1_R2_LUNA')) {
      lunaOkCalls++;
      return {
        text: JSON.stringify({
          entries: [
            makeClass3Candidate(
              'CHALLENGER',
              'DR1',
              'adelphos means kinsman or cousin in broader family usage.',
              'WORD:adelphos',
            ),
          ],
        }),
      };
    }
    throw new Error(`Unexpected stage ${req.stage}`);
  });

  const inv1Fail = await stagePhase2ReadingsStep1(makeBaseCp(), transportsFailTwice, 2, []);
  assert.equal(inv1Fail.stage_cursor, 'PHASE2_READINGS_R2_STEP1', 'Attempt 1 failure must yield back to step1Stage for a fresh 700s retry invocation');
  assert.equal(glmFailCalls, 1);
  assert.equal(lunaOkCalls, 1);
  assert.equal((inv1Fail.bad_testimony_dashboard?.phase2_reading_notes || []).length, 0, 'Must NOT roll back or add NOT COMPLETE on attempt 1');

  const inv2Fail = await stagePhase2ReadingsStep1(inv1Fail, transportsFailTwice, 2, []);
  assert.equal(inv2Fail.stage_cursor, 'ROUND_D3', 'After attempt 2 failure, reading must roll back and advance to ROUND_D3');
  assert.equal(glmFailCalls, 2, 'Admin must run attempt 2 on second invocation');
  assert.equal(lunaOkCalls, 1, 'Finished Backup must NOT be re-called during Admin retry invocation');
  const failNotes = inv2Fail.bad_testimony_dashboard?.phase2_reading_notes || [];
  assert.equal(failNotes.filter(n => n.includes('READING AFTER ROUND 2: NOT COMPLETE.')).length, 1, 'Must roll back ONCE with its NOT COMPLETE note');
  assert.equal((inv2Fail.bad_testimony_dashboard?.phase2_refusal_notes || []).length, 0, 'Rolled-back reading must commit ZERO refusal notes');
  assert.equal(inv2Fail.bad_testimony_dashboard?.admin_step1?.attempts.length, 2, 'Both admin attempts must be preserved');

  // W4 Test 2: Backup finishes on invocation 1 while Admin fails attempt 1 and succeeds on attempt 2 ->
  // Backup is NEVER re-called, its cost is stored ONCE in call_costs, and Admin attempt 2 runs as _RETRY!
  const stagesSeen: string[] = [];
  let glmCalls = 0;
  let lunaCalls = 0;
  const transportsRetryPass = makeMockTransports(async req => {
    stagesSeen.push(req.stage);
    if (req.stage.startsWith('BAD_TESTIMONY_P1_R2_GLM')) {
      glmCalls++;
      if (glmCalls === 1) throw new Error('Simulated 412s network drop on attempt 1');
      return {
        text: JSON.stringify({ entries: [makeClass3Candidate('DEFENDER', 'CR1', cr1Quote, 'H5959')] }),
        call_cost: 0.015,
      };
    }
    if (req.stage.startsWith('BAD_TESTIMONY_P1_R2_LUNA')) {
      lunaCalls++;
      return {
        text: JSON.stringify({ entries: [makeClass3Candidate('DEFENDER', 'CR1', cr1Quote, 'H5959')] }),
        call_cost: 0.004,
      };
    }
    throw new Error(`Unexpected stage ${req.stage}`);
  });

  const passInv1 = await stagePhase2ReadingsStep1(makeBaseCp(), transportsRetryPass, 2, []);
  assert.equal(passInv1.stage_cursor, 'PHASE2_READINGS_R2_STEP1', 'Invocation 1 yields for Admin retry');
  assert.equal(glmCalls, 1);
  assert.equal(lunaCalls, 1);

  const passInv2 = await stagePhase2ReadingsStep1(passInv1, transportsRetryPass, 2, []);
  assert.equal(passInv2.stage_cursor, 'PHASE2_READINGS_R2_STEP2', 'Invocation 2 succeeds and advances to Step 2');
  assert.equal(glmCalls, 2);
  assert.equal(lunaCalls, 1, 'Finished Backup must NOT be re-called on invocation 2');
  assert.deepEqual(stagesSeen, [
    'BAD_TESTIMONY_P1_R2_GLM',
    'BAD_TESTIMONY_P1_R2_LUNA',
    'BAD_TESTIMONY_P1_R2_GLM_RETRY',
  ]);
  const lunaCostRows = passInv2.call_costs.filter(c => c.stage.includes('P1_R2_LUNA'));
  assert.equal(lunaCostRows.length, 1, 'Finished reader cost must be stored ONCE');
  const glmCostRows = passInv2.call_costs.filter(c => c.stage.includes('P1_R2_GLM'));
  assert.equal(glmCostRows.length, 2, 'Retried reader records both attempt 1 (failed) and attempt 2 (OK) cost rows');
  assert.equal(passInv2.bad_testimony_dashboard?.admin_step1?.attempts.length, 2);
  assert.equal(passInv2.bad_testimony_dashboard?.admin_step1?.attempts[0].status, 'FAILED');
  assert.equal(passInv2.bad_testimony_dashboard?.admin_step1?.attempts[1].status, 'OK');
  assert.equal(passInv2.bad_testimony_dashboard?.admin_step1_validation?.kept_count, 1);
  assert.equal(passInv2.bad_testimony_dashboard?.backup_step1_validation?.kept_count, 1);
});

test('P94-7 (ITEM F -- WALL-17102 #3): mixed P5 cure forms (WITHDRAWN / NARROWED / LAYERS SHOWN) take admin form without changing count; NONE/OPEN stays OPEN', () => {
  const mkLedgerEntry = (num: number): Phase2LedgerEntry => ({
    num,
    side: 'DEFENDER',
    round: 'CR1',
    entered_after_round: 2,
    line_pos_in_round: 10,
    link_id: 'D1',
    quote: 'The word parthenos means a virgin who has never known a man.',
    class: 'CLASS 3',
    card: {
      l1_verse: 'Isaiah 7:14',
      l2_lexicon: { strong: 'G3933', served_gloss_check: 'OUTSIDE_SHEET', served_gloss_snippet: null },
      l3_support: 'Matthew 1:23',
      l4_footing: { tagged_l4: false, lower_layers_shown: 0, presupposes_final_answer: false, disputed_ground_used: null },
      establishment: 'Added gloss outside sheet.',
    },
    status: 'OPEN',
    dispute_kind: null,
    count: 1,
    laid_in_rounds: ['CR1'],
    laid_quotes: ['The word parthenos means a virgin who has never known a man.'],
    laid_line_positions: [10],
    glm_reading: 'CLASS 3: Added gloss.',
    luna_reading: 'CLASS 3: Added gloss.',
    dispute_note: null,
    response_round: null,
    response_quote: null,
    response_layers_round: null,
    response_carries: null,
  });

  const mkResp = (
    num: number,
    response: Phase2P5ResponseItem['response'],
    carries: string | null = null,
  ): Phase2P5ResponseItem => ({
    num,
    laid_again: 'NO',
    laid_quote: null,
    response,
    layers_round: null,
    response_quote: response === 'NONE' ? null : 'I withdraw the added phrase and hold only the served gloss.',
    carries,
    why: 'Test response.',
  });

  const ledger: Phase2LedgerEntry[] = [1, 2, 3, 4, 5, 6].map(mkLedgerEntry);
  // 1: Run 77 entry 1 after R4 (admin=NARROWED, backup=WITHDRAWN) -> NARROWED, count=1
  // 2: Reverse mixed (admin=WITHDRAWN, backup=NARROWED) -> WITHDRAWN, count=1
  // 3: Mixed with LAYERS SHOWN (admin=LAYERS SHOWN, backup=NARROWED) -> LAYERS_SHOWN, count=1
  // 4: Negative (admin=NARROWED, backup=NONE) -> stays OPEN, count=1
  // 5: Negative (admin=NONE, backup=WITHDRAWN) -> stays OPEN, count=1
  // 6: Negative (admin=LAYERS SHOWN + NOT CARRIED, backup=WITHDRAWN) -> stays OPEN, count=1
  const glmResps: Phase2P5ResponseItem[] = [
    mkResp(1, 'NARROWED'),
    mkResp(2, 'WITHDRAWN'),
    mkResp(3, 'LAYERS SHOWN', 'Both L1 and L2 carry the claim.'),
    mkResp(4, 'NARROWED'),
    mkResp(5, 'NONE'),
    mkResp(6, 'LAYERS SHOWN', 'NOT CARRIED'),
  ];
  const lunaResps: Phase2P5ResponseItem[] = [
    mkResp(1, 'WITHDRAWN'),
    mkResp(2, 'NARROWED'),
    mkResp(3, 'NARROWED'),
    mkResp(4, 'NONE'),
    mkResp(5, 'WITHDRAWN'),
    mkResp(6, 'WITHDRAWN'),
  ];

  const updated = applyP5ResponseUpdates(ledger, glmResps, lunaResps, 4, {
    CR4: 'I withdraw the added phrase and hold only the served gloss.',
  });

  assert.equal(updated[0].status, 'NARROWED', 'Run 77 case: admin NARROWED + backup WITHDRAWN -> NARROWED');
  assert.equal(updated[0].count, 1);
  assert.equal(updated[0].response_round, 'CR4');
  assert.equal(updated[1].status, 'WITHDRAWN', 'admin WITHDRAWN + backup NARROWED -> WITHDRAWN');
  assert.equal(updated[1].count, 1);
  assert.equal(updated[2].status, 'LAYERS_SHOWN', 'admin LAYERS SHOWN + backup NARROWED -> LAYERS_SHOWN');
  assert.equal(updated[2].count, 1);
  assert.equal(updated[2].response_carries, 'Both L1 and L2 carry the claim.');
  assert.equal(updated[3].status, 'OPEN', 'admin NARROWED + backup NONE must stay OPEN');
  assert.equal(updated[3].count, 1);
  assert.equal(updated[4].status, 'OPEN', 'admin NONE + backup WITHDRAWN must stay OPEN');
  assert.equal(updated[4].count, 1);
  assert.equal(updated[5].status, 'OPEN', 'admin LAYERS SHOWN (NOT CARRIED -> NONE) + backup WITHDRAWN must stay OPEN');
  assert.equal(updated[5].count, 1);
});

test('P94-8 (ITEM G -- WALL-17109 #2(a)/(b)/(c) + WALL-17111 #2): finished P5 ledger kept on P1/P2/P3 failure with exact notice; P5 fail or no P5 target keeps present sentence', async () => {
  const mkSeededEntry = (overrides: Partial<Phase2LedgerEntry> = {}): Phase2LedgerEntry => ({
    num: 1,
    side: 'DEFENDER',
    round: 'CR1',
    entered_after_round: 2,
    line_pos_in_round: 10,
    link_id: 'D1',
    quote: 'H5959 almah and G3933 parthenos mean a woman who has never known a man.',
    class: 'CLASS 3',
    card: {
      l1_verse: 'Isaiah 7:14',
      l2_lexicon: { strong: 'G3933', served_gloss_check: 'OUTSIDE_SHEET', served_gloss_snippet: null },
      l3_support: 'Matthew 1:23',
      l4_footing: { tagged_l4: false, lower_layers_shown: 0, presupposes_final_answer: false, disputed_ground_used: null },
      establishment: 'Added gloss outside sheet.',
    },
    status: 'OPEN',
    dispute_kind: null,
    count: 1,
    laid_in_rounds: ['CR1'],
    laid_quotes: ['H5959 almah and G3933 parthenos mean a woman who has never known a man.'],
    laid_line_positions: [10],
    glm_reading: 'CLASS 3: Added gloss.',
    luna_reading: 'CLASS 3: Added gloss.',
    dispute_note: null,
    response_round: null,
    response_quote: null,
    response_layers_round: null,
    response_carries: null,
    ...overrides,
  });

  const makeSeededCp = (
    afterRound: 3 | 4,
    seededLedger: Phase2LedgerEntry[],
  ): DebateCheckpoint => {
    const cr1 =
      '## DECLARED CHAIN\n1. D1: Isaiah 7:14 uses parthenos.\n2. DK: Jesus had no biological father.\n' +
      SAMPLE_ROUNDS.CR1;
    const dr1 =
      '## DECLARED CHAIN\n1. C1: Seed proceeds out of David loins.\n2. CK: Joseph was the biological father.\n' +
      SAMPLE_ROUNDS.DR1;
    const base = makeBaseCp({
      stage_cursor: afterRound === 3 ? 'PHASE2_READINGS_R3_STEP1' : 'BAD_TESTIMONY_DASHBOARD',
      rounds: {
        CR1: cr1,
        CR2: SAMPLE_ROUNDS.CR2 + '\nI grant that Joseph is called husband in Matthew 1:19.',
        CR3: '## LINK D1\nI narrow the earlier gloss on parthenos and rest strictly on the served lexicon sheet.\nH5959 almah and G3933 parthenos mean a woman who has never known a man.',
        CR4: '## LINK D1\nI narrow the earlier gloss on parthenos and rest strictly on the served lexicon sheet.\nH5959 almah and G3933 parthenos mean a woman who has never known a man.',
        DR1: dr1,
        DR2: SAMPLE_ROUNDS.DR2,
        DR3: '## LINK C1\n[L1] 2 Samuel 7:12 "seed out of thy bowels"',
        DR4: '## LINK C1\n[L1] 2 Samuel 7:12 "seed out of thy bowels"',
      },
      request: {
        topic: 'Did Jesus have a biological father?',
        bad_testimony_dashboard: {
          enabled: true,
          partAEnabled: true,
          readingsEnabled: true,
          concedeByCountEnabled: true,
        },
      },
    });
    return {
      ...base,
      bad_testimony_dashboard: {
        enabled: true,
        zero_verdict_authority: true,
        prompts_status: 'PART_A_APPROVED_PART_B_PENDING',
        status: 'PART_A_ONLY',
        config: {
          ...DEFAULT_BAD_TESTIMONY_DASHBOARD_CONFIG,
          enabled: true,
          partAEnabled: true,
          readingsEnabled: true,
          concedeByCountEnabled: true,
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
        phase2_ledger: seededLedger,
        phase2_entered_conceded: [],
        phase2_reading_notes: [],
        phase2_refusal_notes: [],
        phase2_pending_step: null,
        completed_at: null,
      },
    };
  };

  const p5NarrowedJson = JSON.stringify({
    items: [
      {
        num: 1,
        laid_again: 'NO',
        laid_quote: null,
        response: 'NARROWED',
        layers_round: null,
        response_quote: 'I narrow the earlier gloss on parthenos and rest strictly on the served lexicon sheet.',
        carries: null,
        why: 'Defender narrowed the gloss.',
      },
    ],
  });

  const p5LaidAgainJson = JSON.stringify({
    items: [
      {
        num: 1,
        laid_again: 'YES',
        laid_quote: 'H5959 almah and G3933 parthenos mean a woman who has never known a man.',
        response: 'NONE',
        layers_round: null,
        response_quote: null,
        carries: null,
        why: 'Defender laid the exact same gloss again.',
      },
    ],
  });

  const validP1Entry = makeClass3Candidate(
    'DEFENDER',
    'CR1',
    'H5959 almah and G3933 parthenos mean a woman who has never known a man.',
    'G3933',
  );
  const rejectedP1Entry = makeClass3Candidate(
    'CHALLENGER',
    'DR1',
    'adelphos means kinsman or cousin in broader family usage.',
    'WORD:adelphos',
  );

  // Case 1 (WALL-17109 #2(c)): P1 lost after Round 3 (Run 77, both NARROWED: heading NARROWED, count 1)
  const tCase1 = makeMockTransports(async req => {
    if (req.stage.includes('_P5_R3_')) return { text: p5NarrowedJson };
    if (req.stage.includes('_P1_R3_GLM')) throw new Error('Simulated GLM timeout at R3 P1');
    if (req.stage.includes('_P1_R3_LUNA')) return { text: JSON.stringify({ entries: [validP1Entry] }) };
    throw new Error(`Unexpected stage ${req.stage}`);
  });
  const resCase1 = await runPhase2DualReadingsAfterRound(makeSeededCp(3, [mkSeededEntry()]), tCase1, 3, []);
  const d1 = resCase1.bad_testimony_dashboard!;
  assert.equal(d1.phase2_ledger?.length, 1, 'Case 1: no new line entered when P1 fails');
  assert.equal(d1.phase2_ledger?.[0].status, 'NARROWED', 'Case 1: Run 77 both-NARROWED heading must be kept');
  assert.equal(d1.phase2_ledger?.[0].count, 1, 'Case 1: count must stay 1');
  assert.equal(d1.phase2_ledger?.[0].response_round, 'CR3');
  assert.deepEqual(d1.phase2_reading_notes, [
    PHASE2_D5_READER_FAIL_P5_KEPT_TEMPLATE.replace('<n>', '3'),
  ]);

  // Case 2 (WALL-17109 #2(c)): P1 lost after Round 4 -> keystone question (P4) STILL asked AND P5 heading/count kept
  const makeCompleteP4NoReply = (req: LlmCallRequest): string => {
    const userMsg = req.messages.find(m => m.role === 'user')?.content || '';
    const items = [...userMsg.matchAll(/^(\d+)\.\s+\[[CD]R\d\]\s+"(.+)"$/gm)].map(m => ({
      num: Number(m[1]),
      answer: 'NO',
      line: m[2],
    }));
    return JSON.stringify({ items });
  };
  let sawP4InCase2 = false;
  const tCase2 = makeMockTransports(async req => {
    if (req.stage.includes('_P5_R4_')) return { text: p5NarrowedJson };
    if (req.stage.includes('_P1_R4_GLM')) throw new Error('Simulated GLM drop at R4 P1');
    if (req.stage.includes('_P1_R4_LUNA')) return { text: JSON.stringify({ entries: [validP1Entry] }) };
    if (req.stage.includes('_P4_')) {
      sawP4InCase2 = true;
      return { text: makeCompleteP4NoReply(req) };
    }
    throw new Error(`Unexpected stage ${req.stage}`);
  });
  const resCase2 = await runPhase2DualReadingsAfterRound(makeSeededCp(4, [mkSeededEntry()]), tCase2, 4, []);
  const d2 = resCase2.bad_testimony_dashboard!;
  assert.equal(sawP4InCase2, true, 'Case 2: P4 keystone question must still run after R4 P1 failure');
  assert.equal(d2.phase2_ledger?.length, 1, 'Case 2: no new line entered when R4 P1 fails');
  assert.equal(d2.phase2_ledger?.[0].status, 'NARROWED', 'Case 2: P5 NARROWED heading must survive R4 P1 failure + P4');
  assert.equal(d2.phase2_ledger?.[0].count, 1, 'Case 2: count must stay 1');
  assert.deepEqual(d2.phase2_reading_notes, [
    PHASE2_D5_READER_FAIL_P5_KEPT_TEMPLATE.replace('<n>', '4'),
  ]);

  // Case 2b: R4 P5 laid_again raises count from 2 -> 3 and P1 fails -> computePhase2ConcedeCounts uses post-P5 ledger!
  const tCase2b = makeMockTransports(async req => {
    if (req.stage.includes('_P5_R4_')) return { text: p5LaidAgainJson };
    if (req.stage.includes('_P1_R4_GLM')) throw new Error('Simulated GLM drop at R4 P1');
    if (req.stage.includes('_P1_R4_LUNA')) return { text: JSON.stringify({ entries: [] }) };
    if (req.stage.includes('_P4_')) return { text: makeCompleteP4NoReply(req) };
    throw new Error(`Unexpected stage ${req.stage}`);
  });
  const resCase2b = await runPhase2DualReadingsAfterRound(
    makeSeededCp(4, [mkSeededEntry({ count: 2, laid_in_rounds: ['CR1', 'CR3'] })]),
    tCase2b,
    4,
    [],
  );
  const d2b = resCase2b.bad_testimony_dashboard!;
  assert.equal(d2b.phase2_ledger?.[0].count, 3, 'Case 2b: post-P5 count=3 kept across R4 P1 fail + P4');
  assert.ok(
    (d2b.phase2_entered_conceded || []).some(c => c.side === 'DEFENDER' && c.id === 'D1'),
    'Case 2b: computePhase2ConcedeCounts must use post-P5 ledger (count=3 -> ENTERED CONCEDED)',
  );

  // Case 3 (WALL-17109 #2(c)): P2 lost after P5 finished (and P3 lost after P5 finished)
  for (const failStep2 of ['P2', 'P3'] as const) {
    let p2Ran = false;
    let p3Ran = false;
    const tCase3 = makeMockTransports(async req => {
      if (req.stage.includes('_P5_R3_')) return { text: p5NarrowedJson };
      if (req.stage.includes('_P1_R3_')) return { text: JSON.stringify({ entries: [validP1Entry, rejectedP1Entry] }) };
      if (req.stage.includes('_P2_R3_')) {
        p2Ran = true;
        if (failStep2 === 'P2') throw new Error('Simulated Luna P2 outage');
        return {
          text: JSON.stringify({
            flags: [
              {
                step1_idx: 0,
                flag_type: 'FLAG_FALSE_POSITIVE',
                reason_code: 'NOT_A_FAULT',
                evidence_quote: 'H5959 almah and G3933 parthenos mean a woman who has never known a man.',
                suggested_curing_quote: null,
                explanation: 'Trigger P3.',
              },
            ],
          }),
        };
      }
      if (req.stage.includes('_P3_R3_')) {
        p3Ran = true;
        throw new Error('Simulated GLM P3 outage');
      }
      throw new Error(`Unexpected stage ${req.stage}`);
    });
    const resCase3 = await runPhase2DualReadingsAfterRound(makeSeededCp(3, [mkSeededEntry()]), tCase3, 3, []);
    const d3 = resCase3.bad_testimony_dashboard!;
    assert.equal(p2Ran, true, `Case 3 (${failStep2}): P2 must run`);
    if (failStep2 === 'P3') assert.equal(p3Ran, true, 'Case 3 (P3): P3 must run');
    assert.equal(d3.phase2_ledger?.length, 1, `Case 3 (${failStep2}): 0 new entries entered`);
    assert.equal(d3.phase2_ledger?.[0].status, 'NARROWED', `Case 3 (${failStep2}): finished P5 NARROWED heading kept`);
    assert.equal(d3.phase2_ledger?.[0].count, 1, `Case 3 (${failStep2}): count stays 1`);
    assert.deepEqual(d3.phase2_reading_notes, [
      PHASE2_D5_READER_FAIL_P5_KEPT_TEMPLATE.replace('<n>', '3'),
    ]);
    assert.equal((d3.phase2_refusal_notes || []).length, 0, `Case 3 (${failStep2}): buffered P1 refusal notes dropped on rollback`);
  }

  // Case 4 (WALL-17109 #2(c)): P5 lost -> nothing changes, present sentence stays
  let sawP1AfterP5Fail = false;
  const tCase4 = makeMockTransports(async req => {
    if (req.stage.includes('_P5_R3_GLM')) throw new Error('Simulated GLM P5 failure');
    if (req.stage.includes('_P5_R3_LUNA')) return { text: p5NarrowedJson };
    if (req.stage.includes('_P1_R3_')) {
      sawP1AfterP5Fail = true;
      return { text: JSON.stringify({ entries: [] }) };
    }
    throw new Error(`Unexpected stage ${req.stage}`);
  });
  const resCase4 = await runPhase2DualReadingsAfterRound(makeSeededCp(3, [mkSeededEntry()]), tCase4, 3, []);
  const d4 = resCase4.bad_testimony_dashboard!;
  assert.equal(sawP1AfterP5Fail, false, 'Case 4: P1 must not run when P5 fails');
  assert.equal(d4.phase2_ledger?.length, 1);
  assert.equal(d4.phase2_ledger?.[0].status, 'OPEN', 'Case 4: status must remain OPEN when P5 fails');
  assert.equal(d4.phase2_ledger?.[0].count, 1, 'Case 4: count must remain 1 when P5 fails');
  assert.deepEqual(d4.phase2_reading_notes, [
    PHASE2_D5_READER_FAIL_TEMPLATE.replace('<n>', '3'),
  ]);

  // Case 4b (WALL-17109 #2(b)): no earlier entry due for P5 + P1 lost -> present sentence stays
  const tCase4b = makeMockTransports(async req => {
    if (req.stage.includes('_P1_R3_GLM')) throw new Error('Simulated GLM P1 fail with 0 P5 targets');
    if (req.stage.includes('_P1_R3_LUNA')) return { text: JSON.stringify({ entries: [] }) };
    throw new Error(`Unexpected stage ${req.stage}`);
  });
  const resCase4b = await runPhase2DualReadingsAfterRound(makeSeededCp(3, []), tCase4b, 3, []);
  assert.deepEqual(resCase4b.bad_testimony_dashboard?.phase2_reading_notes, [
    PHASE2_D5_READER_FAIL_TEMPLATE.replace('<n>', '3'),
  ]);

  // Case 5 (WALL-17109 #2(c)): a line laid again with P1 lost (across P1 self-chain retry) -> count raised ONCE (1 -> 2), NOT twice
  let p5CallCount = 0;
  let p1GlmAttempts = 0;
  const tCase5 = makeMockTransports(async req => {
    if (req.stage.includes('_P5_R3_')) {
      p5CallCount++;
      return { text: p5LaidAgainJson };
    }
    if (req.stage.includes('_P1_R3_GLM')) {
      p1GlmAttempts++;
      throw new Error(`Simulated GLM P1 failure #${p1GlmAttempts}`);
    }
    if (req.stage.includes('_P1_R3_LUNA')) return { text: JSON.stringify({ entries: [validP1Entry] }) };
    throw new Error(`Unexpected stage ${req.stage}`);
  });
  const resCase5 = await runPhase2DualReadingsAfterRound(makeSeededCp(3, [mkSeededEntry()]), tCase5, 3, []);
  const d5 = resCase5.bad_testimony_dashboard!;
  assert.equal(p5CallCount, 2, 'Case 5: P5 must run exactly once (1 GLM + 1 Luna), never re-run during P1 retry');
  assert.equal(p1GlmAttempts, 2, 'Case 5: GLM P1 must run both attempts before failing');
  assert.equal(d5.phase2_ledger?.length, 1, 'Case 5: no new line entered when P1 fails');
  assert.equal(d5.phase2_ledger?.[0].count, 2, 'Case 5: count must be raised ONCE (1 -> 2), NOT twice');
  assert.deepEqual(d5.phase2_ledger?.[0].laid_in_rounds, ['CR1', 'CR3'], 'Case 5: CR3 added once');
  assert.deepEqual(d5.phase2_reading_notes, [
    PHASE2_D5_READER_FAIL_P5_KEPT_TEMPLATE.replace('<n>', '3'),
  ]);
});

test('P94-9 (OpenAI 128k output clamp -- WALL-17124 #2 / WALL-17125 #5): OpenAI max_completion_tokens clamps >128000 to 128000 while preserving <=128000 and zai 131072', () => {
  // 1. Direct max_tokens: 131_072 for OpenAI -> clamped to 128_000, max_tokens & temperature omitted
  const oaFromMt = applyProviderWireRules('openai', 'gpt-6.1-terra', {
    model: 'gpt-6.1-terra',
    max_tokens: 131_072,
    temperature: 0,
    messages: [{ role: 'user', content: 'hi' }],
  });
  assert.equal(oaFromMt.max_completion_tokens, 128_000);
  assert.equal('max_tokens' in oaFromMt, false);
  assert.equal('temperature' in oaFromMt, false);
  assert.equal('reasoning_effort' in oaFromMt, false);

  // 2. Live transport path: sanitizeProviderRequest copies max_tokens -> max_completion_tokens=131_072,
  //    then applyProviderWireRules clamps max_completion_tokens to 128_000!
  const prepared = sanitizeProviderRequest({
    fam: 'openai',
    model: 'gpt-6.1-terra',
    body: {
      model: 'gpt-6.1-terra',
      max_tokens: 131_072,
      messages: [{ role: 'user', content: 'hi' }],
    },
    stage: 'BAD_TESTIMONY_P1_R2_GLM',
    conv_id: 'test:btd:admin',
    cache_key: 'test:btd:admin:1',
  });
  const oaLiveClean = applyProviderWireRules('openai', 'gpt-6.1-terra', prepared.req_body);
  assert.equal(oaLiveClean.max_completion_tokens, 128_000);
  assert.equal('temperature' in oaLiveClean, false);
  assert.equal('reasoning_effort' in oaLiveClean, false);

  // 3. Lower value (8_192) stays intact for OpenAI
  const oaSmall = applyProviderWireRules('openai', 'gpt-6.1-terra', {
    model: 'gpt-6.1-terra',
    max_completion_tokens: 8_192,
    messages: [{ role: 'user', content: 'hi' }],
  });
  assert.equal(oaSmall.max_completion_tokens, 8_192);

  // 4. Z.AI keeps 131_072 intact
  const zaiWire = applyProviderWireRules('zai', 'glm-5.3-flashx-legal', {
    model: 'glm-5.3-flashx-legal',
    max_tokens: 131_072,
    temperature: 0,
    messages: [{ role: 'user', content: 'hi' }],
  });
  assert.equal(zaiWire.max_tokens, 131_072);
  assert.equal(zaiWire.temperature, 0);
});

test('P94-10 (ITEM H -- WALL-17128 #5 / WALL-17130 #6): P4 and P5 missing-number single retry merges cleanly without overwrite and records still-missing numbers as not read', async () => {
  // Build 20 distinct Defender grant lines (matching Run 72 6-of-20 partial reply scenario)
  const grantLines = Array.from(
    { length: 20 },
    (_, idx) => `I grant that witness point number ${idx + 1} stands in the record.`,
  );
  const makeP4Cp = (): DebateCheckpoint => {
    const cr1 = [
      '## DECLARED CHAIN',
      '1. D1: Christ was conceived without a human father.',
      '2. DK: Jesus had no biological father.',
      ...grantLines.slice(0, 10),
    ].join('\n');
    const cr2 = grantLines.slice(10, 20).join('\n');
    const dr1 = [
      '## DECLARED CHAIN',
      '1. C1: Seed proceeds out of David loins.',
      '2. CK: Joseph was the biological father.',
      'No grants made here.',
    ].join('\n');
    const base = makeBaseCp({
      stage_cursor: 'BAD_TESTIMONY_DASHBOARD_STEP2',
      rounds: {
        CR1: cr1,
        CR2: cr2,
        CR3: '## LINK D1\nStanding on declared chain.',
        CR4: '## LINK D1\nClosing summary.',
        DR1: dr1,
        DR2: '## LINK C1\nStanding on seed rows.',
        DR3: '## LINK C1\nStanding on seed rows.',
        DR4: '## LINK C1\nClosing summary.',
      },
    });
    return {
      ...base,
      bad_testimony_dashboard: {
        enabled: true,
        zero_verdict_authority: true,
        prompts_status: 'PART_A_APPROVED_PART_B_PENDING',
        status: 'STEP1_COMPLETE',
        config: {
          ...DEFAULT_BAD_TESTIMONY_DASHBOARD_CONFIG,
          enabled: true,
          partAEnabled: true,
          readingsEnabled: true,
          concedeByCountEnabled: true,
        },
        keystone_grants_entries: [
          {
            side: 'DEFENDER',
            keystone_id: 'DK',
            keystone_round: 'CR1',
            keystone_line: 'Jesus had no biological father.',
            grants: grantLines.map((quote, idx) => ({
              num: idx + 1,
              round: idx < 10 ? 'CR1' : 'CR2',
              quote,
            })),
            other_side_called_grants: [],
            later_restated_keystone_lines: [],
            contradiction_charges: [],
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
        phase2_entered_conceded: [],
        phase2_reading_notes: [],
        phase2_refusal_notes: [],
        phase2_pending_step: {
          after_round: 4,
          p1_admin_validation: null,
          p1_backup_validation: null,
          missed_class1_candidates: [],
          pre_reading_ledger: [],
          skip_p2_p3_match: true,
          step2_sub_phase: 'P4',
        },
        completed_at: null,
      },
    };
  };

  const mkP4Items = (nums: number[], yesSet: Set<number> = new Set()) =>
    nums.map(num => ({
      num,
      answer: yesSet.has(num) ? 'YES' : 'NO',
      line: grantLines[num - 1],
    }));

  // 1. P4 partial reply (6 of 20 returned by Luna, matching Run 72) -> exactly ONE retry for 14 missing numbers;
  //    retry answers all 14 (and attempts to overwrite num 1) -> all 20 merged without overwriting num 1, 0 not-read notes.
  const p4Case1Stages: string[] = [];
  let p4Case1RetryPrompt = '';
  const tP4Case1 = makeMockTransports(async req => {
    p4Case1Stages.push(req.stage);
    const userMsg = req.messages.find(m => m.role === 'user')?.content || '';
    if (req.stage === 'BAD_TESTIMONY_P4_DEFENDER_GLM') {
      // GLM returns all 20, marking line 1 and line 15 as YES (line 1 should stay NO because Luna answered NO on first call!)
      return {
        text: JSON.stringify({
          items: mkP4Items(Array.from({ length: 20 }, (_, i) => i + 1), new Set([1, 15])),
        }),
      };
    }
    if (req.stage === 'BAD_TESTIMONY_P4_DEFENDER_LUNA') {
      // Luna returns only 1..6 (all NO), omitting 7..20
      return { text: JSON.stringify({ items: mkP4Items([1, 2, 3, 4, 5, 6]) }) };
    }
    if (req.stage === 'BAD_TESTIMONY_P4_DEFENDER_LUNA_MISSING') {
      p4Case1RetryPrompt = userMsg;
      // Retry answers 7..20 (with line 15 YES) AND tries to overwrite num 1 as YES (must NOT overwrite initial NO!)
      return {
        text: JSON.stringify({
          items: mkP4Items([1, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20], new Set([1, 15])),
        }),
      };
    }
    throw new Error(`Unexpected stage ${req.stage}`);
  });

  const resP4Case1 = await stagePhase2ReadingsStep2(makeP4Cp(), tP4Case1, 4);
  const dashP4Case1 = resP4Case1.bad_testimony_dashboard!;
  assert.equal(p4Case1Stages.filter(s => s === 'BAD_TESTIMONY_P4_DEFENDER_LUNA_MISSING').length, 1, 'Case 1: exactly ONE retry for Luna missing numbers');
  assert.equal(p4Case1Stages.filter(s => s === 'BAD_TESTIMONY_P4_DEFENDER_GLM_MISSING').length, 0, 'Case 1: ZERO retries for complete GLM reply');
  assert.ok(p4Case1RetryPrompt.includes('7. [CR1]'), 'Case 1: retry prompt must include missing line 7');
  assert.ok(p4Case1RetryPrompt.includes('20. [CR2]'), 'Case 1: retry prompt must include missing line 20');
  assert.equal(p4Case1RetryPrompt.includes('1. [CR1]'), false, 'Case 1: retry prompt must NOT resend already-answered line 1');
  assert.equal(p4Case1RetryPrompt.includes('6. [CR1]'), false, 'Case 1: retry prompt must NOT resend already-answered line 6');
  assert.equal((dashP4Case1.phase2_reading_notes || []).length, 0, 'Case 1: 0 not-read notes when retry completes all 20');
  assert.equal((dashP4Case1.phase2_entered_conceded || []).length, 1, 'Case 1: merged line 15 YES enters keystone concede');
  assert.deepEqual(
    dashP4Case1.phase2_entered_conceded![0].page_line_nums,
    [15],
    'Case 1: line 15 entered and already-answered line 1 (NO) must NOT be overwritten by retry',
  );

  // 2. P4 retry still leaves numbers unanswered -> exact missing numbers recorded as not read in phase2_reading_notes;
  //    also verify retry error/unparseable still records exact missing numbers with bounded 1 retry.
  const p4Case2Stages: string[] = [];
  const tP4Case2 = makeMockTransports(async req => {
    p4Case2Stages.push(req.stage);
    if (req.stage === 'BAD_TESTIMONY_P4_DEFENDER_GLM') {
      return {
        text: JSON.stringify({
          items: mkP4Items(Array.from({ length: 20 }, (_, i) => i + 1), new Set([15])),
        }),
      };
    }
    if (req.stage === 'BAD_TESTIMONY_P4_DEFENDER_LUNA') {
      return { text: JSON.stringify({ items: mkP4Items([1, 2, 3, 4, 5, 6]) }) };
    }
    if (req.stage === 'BAD_TESTIMONY_P4_DEFENDER_LUNA_MISSING') {
      // Retry answers 7..17 (including 15 YES) but still omits 18, 19, 20
      return {
        text: JSON.stringify({
          items: mkP4Items([7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17], new Set([15])),
        }),
      };
    }
    throw new Error(`Unexpected stage ${req.stage}`);
  });

  const resP4Case2 = await stagePhase2ReadingsStep2(makeP4Cp(), tP4Case2, 4);
  const dashP4Case2 = resP4Case2.bad_testimony_dashboard!;
  assert.equal(p4Case2Stages.filter(s => s === 'BAD_TESTIMONY_P4_DEFENDER_LUNA_MISSING').length, 1, 'Case 2: bounded to ONE retry');
  assert.deepEqual(dashP4Case2.phase2_reading_notes, [
    'KEYSTONE CHECK AFTER ROUND 4 (DEFENDER): 17 of 20 numbered line(s) read; line(s) 18, 19, 20 not read after retry.',
  ]);
  assert.equal((dashP4Case2.phase2_entered_conceded || []).length, 1, 'Case 2: answered line 15 still merges cleanly');

  // Case 2b: P4 retry throws transport error -> bounded 1 attempt, exact missing numbers recorded as not read
  let p4Case2bRetries = 0;
  const tP4Case2b = makeMockTransports(async req => {
    if (req.stage === 'BAD_TESTIMONY_P4_DEFENDER_GLM') {
      return { text: JSON.stringify({ items: mkP4Items(Array.from({ length: 20 }, (_, i) => i + 1)) }) };
    }
    if (req.stage === 'BAD_TESTIMONY_P4_DEFENDER_LUNA') {
      return { text: JSON.stringify({ items: mkP4Items(Array.from({ length: 17 }, (_, i) => i + 1)) }) };
    }
    if (req.stage === 'BAD_TESTIMONY_P4_DEFENDER_LUNA_MISSING') {
      p4Case2bRetries++;
      throw new Error('Simulated retry timeout');
    }
    throw new Error(`Unexpected stage ${req.stage}`);
  });
  const resP4Case2b = await stagePhase2ReadingsStep2(makeP4Cp(), tP4Case2b, 4);
  assert.equal(p4Case2bRetries, 1, 'Case 2b: retry respects maxAttempts: 1 even on error');
  assert.deepEqual(resP4Case2b.bad_testimony_dashboard?.phase2_reading_notes, [
    'KEYSTONE CHECK AFTER ROUND 4 (DEFENDER): 17 of 20 numbered line(s) read; line(s) 18, 19, 20 not read after retry.',
  ]);

  // Helper for P5 cases 3, 4, and 5 (4 earlier ledger entries)
  const mkP5Entry = (num: number): Phase2LedgerEntry => ({
    num,
    side: 'DEFENDER',
    round: 'CR1',
    entered_after_round: 2,
    line_pos_in_round: 10 + num,
    link_id: 'D1',
    quote: `Entry ${num} bad testimony quote.`,
    class: 'CLASS 3',
    card: {
      l1_verse: 'Isaiah 7:14',
      l2_lexicon: { strong: 'G3933', served_gloss_check: 'OUTSIDE_SHEET', served_gloss_snippet: null },
      l3_support: 'Matthew 1:23',
      l4_footing: { tagged_l4: false, lower_layers_shown: 0, presupposes_final_answer: false, disputed_ground_used: null },
      establishment: `Entry ${num} establishment.`,
    },
    status: 'OPEN',
    dispute_kind: null,
    count: 1,
    laid_in_rounds: ['CR1'],
    laid_quotes: [`Entry ${num} bad testimony quote.`],
    laid_line_positions: [10 + num],
    glm_reading: 'CLASS 3.',
    luna_reading: 'CLASS 3.',
    dispute_note: null,
    response_round: null,
    response_quote: null,
    response_layers_round: null,
    response_carries: null,
  });

  const makeP5Cp = (): DebateCheckpoint => {
    const base = makeBaseCp({
      stage_cursor: 'PHASE2_READINGS_R3_STEP1',
      rounds: {
        CR1: SAMPLE_ROUNDS.CR1,
        CR2: SAMPLE_ROUNDS.CR2,
        CR3: 'I narrow entries 1 through 4 and rest strictly on the served sheet.',
        CR4: '',
        DR1: SAMPLE_ROUNDS.DR1,
        DR2: SAMPLE_ROUNDS.DR2,
        DR3: 'Challenger Round 3.',
        DR4: '',
      },
    });
    return {
      ...base,
      bad_testimony_dashboard: {
        enabled: true,
        zero_verdict_authority: true,
        prompts_status: 'PART_A_APPROVED_PART_B_PENDING',
        status: 'PART_A_ONLY',
        config: {
          ...DEFAULT_BAD_TESTIMONY_DASHBOARD_CONFIG,
          enabled: true,
          partAEnabled: true,
          readingsEnabled: true,
          concedeByCountEnabled: true,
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
        phase2_ledger: [1, 2, 3, 4].map(mkP5Entry),
        phase2_entered_conceded: [],
        phase2_reading_notes: [],
        phase2_refusal_notes: [],
        phase2_pending_step: null,
        completed_at: null,
      },
    };
  };

  const mkP5Items = (
    nums: number[],
    respByNum: Record<number, Phase2P5ResponseItem['response']> = {},
  ) =>
    nums.map(num => {
      const response = respByNum[num] || 'NARROWED';
      return {
        num,
        laid_again: 'NO',
        laid_quote: null,
        response,
        layers_round: null,
        response_quote:
          response === 'NONE' ? null : 'I narrow entries 1 through 4 and rest strictly on the served sheet.',
        carries: null,
        why: `Reader evaluated entry ${num}.`,
      };
    });

  // 3. P5 partial reply (GLM returns 1, 2; omits 3, 4; Luna returns all 4) ->
  //    exactly ONE retry for GLM requesting ONLY 3, 4; retry answers 3, 4 (and tries to overwrite 1 -> blocked);
  //    all 4 merge cleanly and 0 not-read notes.
  const p5Case3Stages: string[] = [];
  let p5Case3RetryPrompt = '';
  const tP5Case3 = makeMockTransports(async req => {
    p5Case3Stages.push(req.stage);
    const userMsg = req.messages.find(m => m.role === 'user')?.content || '';
    if (req.stage === 'BAD_TESTIMONY_P5_R3_GLM') {
      return { text: JSON.stringify({ items: mkP5Items([1, 2], { 1: 'WITHDRAWN', 2: 'NARROWED' }) }) };
    }
    if (req.stage === 'BAD_TESTIMONY_P5_R3_GLM_MISSING') {
      p5Case3RetryPrompt = userMsg;
      // Tries to overwrite num 1 as NONE while answering 3 and 4 as NARROWED
      return { text: JSON.stringify({ items: mkP5Items([1, 3, 4], { 1: 'NONE', 3: 'NARROWED', 4: 'NARROWED' }) }) };
    }
    if (req.stage === 'BAD_TESTIMONY_P5_R3_LUNA') {
      return { text: JSON.stringify({ items: mkP5Items([1, 2, 3, 4], { 1: 'WITHDRAWN', 2: 'NARROWED', 3: 'NARROWED', 4: 'NARROWED' }) }) };
    }
    throw new Error(`Unexpected stage ${req.stage}`);
  });

  const resP5Case3 = await stagePhase2ReadingsStep1(makeP5Cp(), tP5Case3, 3, []);
  const dashP5Case3 = resP5Case3.bad_testimony_dashboard!;
  assert.equal(p5Case3Stages.filter(s => s === 'BAD_TESTIMONY_P5_R3_GLM_MISSING').length, 1, 'Case 3: exactly ONE retry for GLM P5');
  assert.equal(p5Case3Stages.filter(s => s === 'BAD_TESTIMONY_P5_R3_LUNA_MISSING').length, 0, 'Case 3: ZERO retries for complete Luna P5');
  assert.ok(p5Case3RetryPrompt.includes('ENTRY #3') && p5Case3RetryPrompt.includes('ENTRY #4'), 'Case 3: retry prompt asks for missing entries 3 and 4');
  assert.equal(p5Case3RetryPrompt.includes('ENTRY #1'), false, 'Case 3: retry prompt must NOT resend answered ENTRY #1');
  assert.equal(p5Case3RetryPrompt.includes('ENTRY #2'), false, 'Case 3: retry prompt must NOT resend answered ENTRY #2');
  assert.deepEqual(
    dashP5Case3.phase2_ledger?.map(e => e.status),
    ['WITHDRAWN', 'NARROWED', 'NARROWED', 'NARROWED'],
    'Case 3: all 4 entries merged cleanly and initial entry 1 WITHDRAWN was NOT overwritten',
  );
  assert.equal((dashP5Case3.phase2_reading_notes || []).length, 0, 'Case 3: 0 not-read notes after complete merge');

  // 4. P5 retry still leaves entry 4 unanswered -> entries 1..3 update cleanly, entry 4 stays untouched,
  //    and entry 4 is explicitly recorded as not read in phase2_reading_notes.
  const p5Case4Stages: string[] = [];
  const tP5Case4 = makeMockTransports(async req => {
    p5Case4Stages.push(req.stage);
    if (req.stage === 'BAD_TESTIMONY_P5_R3_GLM') {
      return { text: JSON.stringify({ items: mkP5Items([1, 2, 3, 4]) }) };
    }
    if (req.stage === 'BAD_TESTIMONY_P5_R3_LUNA') {
      return { text: JSON.stringify({ items: mkP5Items([1, 2]) }) };
    }
    if (req.stage === 'BAD_TESTIMONY_P5_R3_LUNA_MISSING') {
      // Retry answers 3 but still omits 4
      return { text: JSON.stringify({ items: mkP5Items([3]) }) };
    }
    throw new Error(`Unexpected stage ${req.stage}`);
  });

  const resP5Case4 = await stagePhase2ReadingsStep1(makeP5Cp(), tP5Case4, 3, []);
  const dashP5Case4 = resP5Case4.bad_testimony_dashboard!;
  assert.equal(p5Case4Stages.filter(s => s === 'BAD_TESTIMONY_P5_R3_LUNA_MISSING').length, 1, 'Case 4: bounded to ONE retry');
  assert.deepEqual(
    dashP5Case4.phase2_ledger?.map(e => e.status),
    ['NARROWED', 'NARROWED', 'NARROWED', 'OPEN'],
    'Case 4: entries 1..3 updated cleanly; unread entry 4 remains OPEN',
  );
  assert.deepEqual(dashP5Case4.phase2_reading_notes, [
    'RESPONSE CHECK AFTER ROUND 3: 3 of 4 earlier entry number(s) read; entry number(s) 4 not read after retry.',
  ]);

  // 5. Complete P4 and P5 replies -> ZERO retries and ZERO not-read notes
  const p4CompleteStages: string[] = [];
  const tP4Complete = makeMockTransports(async req => {
    p4CompleteStages.push(req.stage);
    return { text: JSON.stringify({ items: mkP4Items(Array.from({ length: 20 }, (_, i) => i + 1)) }) };
  });
  const resP4Complete = await stagePhase2ReadingsStep2(makeP4Cp(), tP4Complete, 4);
  assert.equal(p4CompleteStages.filter(s => s.endsWith('_MISSING')).length, 0, 'Case 5 (P4): ZERO retries when complete');
  assert.equal((resP4Complete.bad_testimony_dashboard?.phase2_reading_notes || []).length, 0, 'Case 5 (P4): ZERO not-read notes');

  const p5CompleteStages: string[] = [];
  const tP5Complete = makeMockTransports(async req => {
    p5CompleteStages.push(req.stage);
    return { text: JSON.stringify({ items: mkP5Items([1, 2, 3, 4]) }) };
  });
  const resP5Complete = await stagePhase2ReadingsStep1(makeP5Cp(), tP5Complete, 3, []);
  assert.equal(p5CompleteStages.filter(s => s.endsWith('_MISSING')).length, 0, 'Case 5 (P5): ZERO retries when complete');
  assert.equal((resP5Complete.bad_testimony_dashboard?.phase2_reading_notes || []).length, 0, 'Case 5 (P5): ZERO not-read notes');
});

test('P94-11 (ITEM M1 -- WALL-17186 #2 / WALL-17190 / WALL-17192 #5): P4 failure after completed entry reading emits full kept-entries notice; when entry reading also failed omits kept-entries sentence', async () => {
  const grantQuote = 'I grant that Joseph is called husband in Matthew 1:19.';
  const makeM1Cp = (priorNotes: string[], enteredLedger: Phase2LedgerEntry[]): DebateCheckpoint => {
    const cr1 =
      '## DECLARED CHAIN\n1. D1: Isaiah 7:14 uses parthenos.\n2. DK: Jesus had no biological father.\n' +
      SAMPLE_ROUNDS.CR1;
    const dr1 =
      '## DECLARED CHAIN\n1. C1: Seed proceeds out of David loins.\n2. CK: Joseph was the biological father.\n' +
      SAMPLE_ROUNDS.DR1;
    const base = makeBaseCp({
      stage_cursor: 'BAD_TESTIMONY_DASHBOARD_STEP2',
      rounds: {
        CR1: cr1,
        CR2: `${SAMPLE_ROUNDS.CR2}\n${grantQuote}`,
        CR3: '## LINK D1\nStanding on declared chain.',
        CR4: '## LINK D1\nDefender Round 4.',
        DR1: dr1,
        DR2: '## LINK C1\nStanding on seed rows.',
        DR3: '## LINK C1\nStanding on seed rows.',
        DR4: '## LINK C1\nChallenger Round 4.',
      },
    });
    return {
      ...base,
      bad_testimony_dashboard: {
        enabled: true,
        zero_verdict_authority: true,
        prompts_status: 'PART_A_APPROVED_PART_B_PENDING',
        status: 'STEP1_COMPLETE',
        config: {
          ...DEFAULT_BAD_TESTIMONY_DASHBOARD_CONFIG,
          enabled: true,
          partAEnabled: true,
          readingsEnabled: true,
          concedeByCountEnabled: true,
        },
        keystone_grants_entries: [
          {
            side: 'DEFENDER',
            keystone_id: 'DK',
            keystone_round: 'CR1',
            keystone_line: 'Jesus had no biological father.',
            grants: [
              { num: 1, round: 'CR2', quote: grantQuote },
            ],
            other_side_called_grants: [],
            later_restated_keystone_lines: [],
            contradiction_charges: [],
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
        phase2_ledger: enteredLedger,
        phase2_entered_conceded: [],
        phase2_reading_notes: priorNotes,
        phase2_refusal_notes: [],
        phase2_pending_step: {
          after_round: 4,
          p1_admin_validation: null,
          p1_backup_validation: null,
          missed_class1_candidates: [],
          pre_reading_ledger: [],
          skip_p2_p3_match: true,
          step2_sub_phase: 'P4',
        },
        completed_at: null,
      },
    };
  };

  const enteredEntry: Phase2LedgerEntry = {
    num: 1,
    side: 'DEFENDER',
    round: 'CR4',
    entered_after_round: 4,
    line_pos_in_round: 10,
    link_id: 'D1',
    quote: 'Defender Round 4.',
    class: 'CLASS 3',
    card: {
      l1_verse: 'Isaiah 7:14',
      l2_lexicon: { strong: 'G3933', served_gloss_check: 'OUTSIDE_SHEET', served_gloss_snippet: null },
      l3_support: 'Matthew 1:23',
      l4_footing: { tagged_l4: false, lower_layers_shown: 0, presupposes_final_answer: false, disputed_ground_used: null },
      establishment: 'Entered after Round 4.',
    },
    status: 'OPEN',
    dispute_kind: null,
    count: 1,
    laid_in_rounds: ['CR4'],
    laid_quotes: ['Defender Round 4.'],
    laid_line_positions: [10],
    glm_reading: 'CLASS 3.',
    luna_reading: 'CLASS 3.',
    dispute_note: null,
    response_round: null,
    response_quote: null,
    response_layers_round: null,
    response_carries: null,
  };

  const failingP4Transport = makeMockTransports(async req => {
    if (req.stage.startsWith('BAD_TESTIMONY_P4_DEFENDER_GLM')) {
      throw new Error('Simulated P4 GLM failure');
    }
    return {
      text: JSON.stringify({
        items: [{ num: 1, line: 'I grant that Joseph is called husband in Matthew 1:19.', answer: 'NO', why: 'Does not concede keystone.' }],
      }),
    };
  });

  // Case 1: ONLY the Round 4 keystone check failed (entry reading completed cleanly)
  const resOnlyP4 = await stagePhase2ReadingsStep2(makeM1Cp([], [enteredEntry]), failingP4Transport, 4);
  const notesOnlyP4 = resOnlyP4.bad_testimony_dashboard?.phase2_reading_notes || [];
  assert.deepEqual(notesOnlyP4, [
    'KEYSTONE CHECK AFTER ROUND 4 (DEFENDER): NOT COMPLETE. Nothing is conceded from it. The entries of that reading were entered, and their headings and counts include them.',
  ]);
  assert.equal(
    notesOnlyP4.some(n => n.includes('Nothing is entered or counted from it')),
    false,
    'Case 1: must NOT emit false "Nothing is entered or counted from it" when entries were entered',
  );
  assert.equal(resOnlyP4.bad_testimony_dashboard?.phase2_ledger?.length, 1, 'Case 1: entered entry stays in ledger');
  assert.equal(resOnlyP4.bad_testimony_dashboard?.phase2_entered_conceded?.length, 0, 'Case 1: nothing conceded from failed P4');

  // Case 2: Entry reading ALSO failed before P4 failed -> must NOT claim entries of that reading were entered
  const priorEntryFail = 'READING AFTER ROUND 4: NOT COMPLETE. Nothing is entered or counted from it.';
  const resBothFailed = await stagePhase2ReadingsStep2(makeM1Cp([priorEntryFail], []), failingP4Transport, 4);
  const notesBothFailed = resBothFailed.bad_testimony_dashboard?.phase2_reading_notes || [];
  assert.deepEqual(notesBothFailed, [
    priorEntryFail,
    'KEYSTONE CHECK AFTER ROUND 4 (DEFENDER): NOT COMPLETE. Nothing is conceded from it.',
  ]);
  assert.equal(
    notesBothFailed.some(n => n.includes('The entries of that reading were entered')),
    false,
    'Case 2: must NOT claim entries were entered when entry reading also failed',
  );
  assert.equal(resBothFailed.bad_testimony_dashboard?.phase2_entered_conceded?.length, 0, 'Case 2: nothing conceded from failed P4');
});
