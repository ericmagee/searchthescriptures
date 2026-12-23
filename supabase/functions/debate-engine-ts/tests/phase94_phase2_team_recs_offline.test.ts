import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';

import {
  DEFAULT_BAD_TESTIMONY_DASHBOARD_CONFIG,
  PHASE2_B1_BAD_TESTIMONY_RULE,
  PHASE2_BACKUP_P2_PROMPT,
  PHASE2_KEYSTONE_P4_PROMPT,
  PHASE2_READER_P1_PROMPT,
  PHASE2_RESPONSE_P5_PROMPT,
  PHASE2_SENDBACK_P3_PROMPT,
  formatDeterministicRefusalNote,
  parseP4KeystoneReply,
  validateCardsDeterministic,
} from '../core/bad_testimony_dashboard.ts';
import {
  stagePhase2ReadingsStep1,
  stagePhase2ReadingsStep2,
} from '../orchestrator/stages_dashboard.ts';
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
  ['H5959', 'H5959 almah: feminine of young man; a lass (as veiled or private); damsel, maid, virgin.'],
  ['G3933', 'G3933 parth\u00e9nos: of unknown origin; a maiden; by implication, an unmarried daughter:--virgin.'],
  ['G1080', 'G1080 genn\u00e1\u014d: to procreate (properly, of the father, but by extension of the mother); conceive, beget, bear.'],
  ['G1097', 'G1097 gin\u014dsk\u014d: a prolonged form of a primary verb; to know.'],
  ['H2504', 'H2504 chalats: only in dual; the loins.'],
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

test('P94-1 (ITEM A -- WALL-17053 #4): validateCardsDeterministic enforces CLASS 3 served-sheet presence by Strongs code or transliteration', () => {
  const cr1Quote = 'H5959 almah and G3933 parthenos mean a woman who has never known a man.';
  const dr1Quote = 'adelphos means kinsman or cousin in broader family usage.';
  const dr2Quote = 'kilayim forbids mixing two heterogeneities; syllambano means conceive; chuqqah means statute.';

  const candidates = [
    // KEEP: served Strongs codes (almah H5959, parthenos G3933)
    makeClass3Candidate('DEFENDER', 'CR1', cr1Quote, 'H5959'),
    makeClass3Candidate('DEFENDER', 'CR1', cr1Quote, 'G3933'),
    // KEEP: served transliteration terms (with diacritics / Hebrew aleph / ayin normalized)
    makeClass3Candidate('DEFENDER', 'CR1', cr1Quote, 'WORD:almah'),
    makeClass3Candidate('DEFENDER', 'CR1', cr1Quote, 'WORD:\u02bfalmah'),
    makeClass3Candidate('DEFENDER', 'CR1', cr1Quote, 'WORD:parth\u00e9nos'),
    makeClass3Candidate('DEFENDER', 'CR1', cr1Quote, 'WORD:parthenos'),
    makeClass3Candidate('DEFENDER', 'CR1', cr1Quote, 'WORD:ginosko'),
    // DROP: absent words from #5419 audit (kilayim, chuqqah, syllambano, adelphos, cousin)
    makeClass3Candidate('CHALLENGER', 'DR2', dr2Quote, 'WORD:kil\u02beayim'),
    makeClass3Candidate('CHALLENGER', 'DR2', dr2Quote, 'H3610'),
    makeClass3Candidate('CHALLENGER', 'DR2', dr2Quote, 'WORD:chuqqah'),
    makeClass3Candidate('CHALLENGER', 'DR2', dr2Quote, 'WORD:syllamban\u014d'),
    makeClass3Candidate('CHALLENGER', 'DR1', dr1Quote, 'WORD:adelphos'),
    makeClass3Candidate('CHALLENGER', 'DR1', dr1Quote, 'WORD:cousin'),
    // DROP: English word appearing inside another entry gloss ("conceive" inside G1080) must NOT match headword
    makeClass3Candidate('CHALLENGER', 'DR2', dr2Quote, 'WORD:conceive'),
    // DROP: existing CLASS3_NO_OUTSIDE_WORD_SENSE guards stay intact
    makeClass3Candidate('DEFENDER', 'CR1', cr1Quote, 'NONE'),
    makeClass3Candidate('DEFENDER', 'CR1', cr1Quote, 'H5959', 'MATCHES_SHEET'),
  ];

  const res = validateCardsDeterministic(candidates, SAMPLE_ROUNDS, SERVED_SHEET_MAP);
  assert.equal(res.kept_count, 7, 'All 7 served-sheet CLASS 3 entries (codes + transliterations) must stay kept');
  assert.equal(res.rejected_count, 9, 'All 7 non-sheet entries + 2 no-outside-sense entries must be rejected');

  const sheetDrops = res.rejected.filter(r => r.reject_code === 'CLASS3_STRONG_NOT_ON_SERVED_SHEET');
  assert.equal(sheetDrops.length, 7);
  assert.deepEqual(
    sheetDrops.map(r => (r.entry.card as { l2_lexicon: { strong: string } }).l2_lexicon.strong),
    ['WORD:kil\u02beayim', 'H3610', 'WORD:chuqqah', 'WORD:syllamban\u014d', 'WORD:adelphos', 'WORD:cousin', 'WORD:conceive'],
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
  assert.equal(emptySheetRes.rejected[0].reject_code, 'CLASS3_STRONG_NOT_ON_SERVED_SHEET');
});

test('P94-2 (ITEM B -- WALL-17072 #4): parseP4KeystoneReply strictly validates positive integer step and rejects coerced values', () => {
  // Backward compatibility: legacy items without grants/step do not gain spurious keys.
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

  // Strict step parsing across valid positive integers and JS coercion traps.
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

test('P94-3 (ITEM C -- WALL-17040): deterministic refusals append concise visibility reading notes without changing counts or prompts', async () => {
  // Zero prompt edits lock (P1..P5 and B1 identical to 4ac3ad246)
  assert.equal(md5Lf(PHASE2_READER_P1_PROMPT), 'c45395c28e39fef83cf11d7c2bd9bd29');
  assert.equal(md5Lf(PHASE2_BACKUP_P2_PROMPT), 'ecd9e0c051e9c19289e3d8d485c82abe');
  assert.equal(md5Lf(PHASE2_SENDBACK_P3_PROMPT), 'edcc17fc6d4325f78ad8283d0d641756');
  assert.equal(md5Lf(PHASE2_KEYSTONE_P4_PROMPT), '65070f7e1084f9f9ef3572d7bb2626e3');
  assert.equal(md5Lf(PHASE2_RESPONSE_P5_PROMPT), '4e6b38e7f3276f16894f4807c48622b6');
  assert.equal(md5Lf(PHASE2_B1_BAD_TESTIMONY_RULE), '9d6d5c9dd757b4b28ce8ab1b793529ac');
  assert.equal(DEFAULT_BAD_TESTIMONY_DASHBOARD_CONFIG.readingsEnabled, false);

  // Helper returns null when 0 rejected.
  const emptyVal = validateCardsDeterministic([], SAMPLE_ROUNDS, SERVED_SHEET_MAP);
  assert.equal(formatDeterministicRefusalNote(2, 'P1 admin', emptyVal), null);

  // Stage-level check: P1 admin emits Run 77-style CLASS2_MARKED_L4_INF_GE2_LAYERS + kilayim CLASS3_STRONG_NOT_ON_SERVED_SHEET,
  // P1 backup emits empty, P2 is skipped (0 kept open entries), ledger remains empty with 0 count, and phase2_reading_notes records both refusal codes.
  const cp = {
    run_token: 'ODV1-p94-refusal-note',
    stage_cursor: 'PHASE2_READINGS_R2_STEP1',
    request: {
      topic: 'Did Jesus have a biological father?',
      bad_testimony_dashboard: {
        enabled: true,
        partAEnabled: true,
        readingsEnabled: true,
        concedeByCountEnabled: true,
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
  } as unknown as DebateCheckpoint;

  const transports = makeMockTransports(async req => {
    if (req.stage === 'BAD_TESTIMONY_P1_R2_GLM') {
      return {
        text: JSON.stringify({
          entries: [
            // Refused by CLASS2_MARKED_L4_INF_GE2_LAYERS (WALL-17040 exact pattern)
            {
              run: 'ODV1-p94-refusal-note',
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
            // Refused by CLASS3_STRONG_NOT_ON_SERVED_SHEET (WALL-17053 #4 exact pattern)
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

  assert.equal((dash.phase2_ledger || []).length, 0, 'Refused entries must never enter the ledger');
  assert.equal((dash.phase2_entered_conceded || []).length, 0, 'Refused entries must change zero concede counts');
  const notes = dash.phase2_reading_notes || [];
  assert.equal(notes.length, 2);
  assert.equal(
    notes[0],
    'READING AFTER ROUND 2 (P1 admin): 2 candidate(s) refused by deterministic check (CLASS2_MARKED_L4_INF_GE2_LAYERS (1), CLASS3_STRONG_NOT_ON_SERVED_SHEET (1)).',
  );
  assert.equal(
    notes[1],
    'READING AFTER ROUND 2 (P1 backup): 1 candidate(s) refused by deterministic check (CLASS3_STRONG_NOT_ON_SERVED_SHEET (1)).',
  );
  assert.ok(notes.every(n => !n.includes('NOT COMPLETE')), 'Refusal visibility notes must never trigger Entry 41 NOT COMPLETE checks');
});

test('P94-4 (ITEM C -- P3 REFUSAL NOTE): P3 deterministic refusal appends P3 admin visibility note without changing counts', async () => {
  const cr1Quote = 'H5959 almah and G3933 parthenos mean a woman who has never known a man.';
  const cp = {
    run_token: 'ODV1-p94-p3-refusal-note',
    stage_cursor: 'PHASE2_READINGS_R2_STEP1',
    request: {
      topic: 'Did Jesus have a biological father?',
      bad_testimony_dashboard: {
        enabled: true,
        partAEnabled: true,
        readingsEnabled: true,
        concedeByCountEnabled: true,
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
  } as unknown as DebateCheckpoint;

  const transports = makeMockTransports(async req => {
    if (req.stage === 'BAD_TESTIMONY_P1_R2_GLM') {
      return {
        text: JSON.stringify({
          entries: [makeClass3Candidate('DEFENDER', 'CR1', cr1Quote, 'H5959')],
        }),
      };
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
              rationale: 'Revising to non-sheet strongs code triggers deterministic refusal in P3.',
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

  const s1 = await stagePhase2ReadingsStep1(cp, transports, 2, []);
  const s2P2 = await stagePhase2ReadingsStep2(s1, transports, 2);
  const s2P3 = await stagePhase2ReadingsStep2(s2P2, transports, 2);
  const dash = s2P3.bad_testimony_dashboard!;

  assert.equal((dash.phase2_ledger || []).length, 0);
  const notes = dash.phase2_reading_notes || [];
  assert.ok(
    notes.includes(
      'READING AFTER ROUND 2 (P3 admin): 1 candidate(s) refused by deterministic check (CLASS3_STRONG_NOT_ON_SERVED_SHEET (1)).',
    ),
    `Expected P3 admin refusal note, got: ${JSON.stringify(notes)}`,
  );
});
