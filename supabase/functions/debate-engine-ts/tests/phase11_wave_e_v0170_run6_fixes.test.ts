import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

import { bnsRefuse, type BnsFactSpec } from '../core/gate.ts';
import { auditPostRecomputeContradictions } from '../core/panel_cure_audit.ts';
import {
  runAlternateMerge,
  runRereadAndGate,
  syncPostSendBackJudgmentLines,
} from '../core/panel_pipeline.ts';
import { auditDefenderNewVerses, stripStrongGlossParenRefs } from '../core/round_audit.ts';
import { syncKeystoneRulingCard } from '../core/sendback.ts';
import { stepDebate } from '../orchestrator/runner.ts';
import {
  auditSynthesisChecksSK,
  computeOraclePlyTelemetry,
  extractVerseRefsFromTexts,
  extractVersesForStrongTag,
  stageGrounding,
  stageSingleRoundRetry,
} from '../orchestrator/stages_rounds.ts';
import { stageAltAccept } from '../orchestrator/stages_panel.ts';
import type { DebateCheckpoint, ModelSeatConfig, OrchestratorTransports } from '../orchestrator/types.ts';

function makeSeat(seat: string, fam: string, api_model: string): ModelSeatConfig {
  return {
    seat,
    fam,
    family: fam,
    provider: fam === 'grok' ? 'xai' : fam,
    api_model,
    active: true,
    can_judge: true,
    can_enforce: seat === 'sol62' || seat === 'grok',
    max_tokens: 16000,
    jfl_move: false,
  };
}

function makeBaseCheckpoint(overrides: Partial<DebateCheckpoint> = {}): DebateCheckpoint {
  return {
    run_token: 'ODV1-wavee-run6test',
    debate_id: '00000000-0000-0000-0000-000000000e17',
    stage_cursor: 'GROUNDING',
    done: false,
    completed_stages: [],
    request: {
      topic: 'Who was the biological father of Jesus?',
      defender: { engine: 'minimax4', profile: 'oracle' },
      challenger: { engine: 'spark', profile: 'plain' },
      rulebook: 'live',
    },
    flags: {
      ply_resend: false,
      layb_resend: false,
      lazy_accept: true,
      skip_close_enforcer: false,
      skip_assume_check: false,
      assume_advisory_only: true,
    },
    catalog: [
      makeSeat('sol', 'openai', 'gpt-6.1-sol'),
      makeSeat('qwen4max', 'qwen', 'qwen4-max'),
      makeSeat('chatgpt', 'openai', 'gpt-6.1-terra'),
      makeSeat('sol62', 'openai', 'gpt-6.2-sol'),
      makeSeat('ergo', 'openrouter', 'amazon/ergo-1.0'),
      makeSeat('glm54', 'zai', 'z-ai/glm-5.4'),
      makeSeat('glm', 'zai', 'z-ai/glm-5.3'),
      makeSeat('neon', 'gemini', 'google/gemini-4-neon'),
    ],
    judge_order: ['sol', 'qwen4max', 'chatgpt'],
    judge_order_alternate: ['sol62', 'ergo', 'glm54', 'glm', 'neon'],
    seats: {
      defender: makeSeat('minimax4', 'openrouter', 'minimax/minimax-m4'),
      challenger: makeSeat('spark', 'meta', 'muse-spark-1.3'),
      judges: [
        makeSeat('sol', 'openai', 'gpt-6.1-sol'),
        makeSeat('qwen4max', 'qwen', 'qwen4-max'),
        makeSeat('chatgpt', 'openai', 'gpt-6.1-terra'),
      ],
      panel: [
        makeSeat('sol', 'openai', 'gpt-6.1-sol'),
        makeSeat('qwen4max', 'qwen', 'qwen4-max'),
        makeSeat('chatgpt', 'openai', 'gpt-6.1-terra'),
      ],
      alternates: [
        makeSeat('ergo', 'openrouter', 'amazon/ergo-1.0'),
        makeSeat('glm54', 'zai', 'z-ai/glm-5.4'),
        makeSeat('glm', 'zai', 'z-ai/glm-5.3'),
        makeSeat('neon', 'gemini', 'google/gemini-4-neon'),
      ],
      enforcer: makeSeat('sol62', 'openai', 'gpt-6.2-sol'),
      enforcer2: makeSeat('grok', 'grok', 'grok-4.7'),
    },
    rounds: { CR1: '', DR1: '', CR2: '', DR2: '', CR3: '', DR3: '', CR4: '', DR4: '' },
    round_records: [],
    synthesis: 'Summary of rounds.',
    panel_build: {
      jfl_block: '',
      served_labels_header: '',
      pressed_witness_ledger: '',
      grants_lists_block: '',
      pre_check_block: '',
    },
    verse_sheets: {},
    l2_sheets: {},
    conversation_history: { defender: [], challenger: [] },
    posture_exchanges: {},
    posture_accepted: {},
    panel_judgments: [],
    reserve_judgments: [],
    alt1_judgments: [],
    alt2_judgments: [],
    alt3_judgments: [],
    call_costs: [],
    enforcer_log: [],
    arsenal: {
      guards: [{ rule_num: 8, subject: 'DG-8', rule: 'Joseph named' }],
      conclusions: [{ id: 32, sight_number: 32, kind: 'SIGHT', status: 'SIGHT/HELD' }],
    },
    arsenal_raw: { served_labels: ['S-32', 'S-1826'], sight_links: [] },
    enforcer_state: {
      cec_log: [],
      jcc_log: [],
      acx_log: [],
      press_checks: [],
      m524_vq: [],
      sb_items: [],
      alt_tried: [],
      drv_removed: [],
      review_notes: [],
    },
    ...overrides,
  } as DebateCheckpoint;
}

// ============================================================================
// WE-R1: BUG-TS6-1 (bnsFactHit exact Run 6 sol 75336 & 75337 regression)
// ============================================================================
test('WE-R1 (BUG-TS6-1): bnsRefuse allows Run 6 sol 75337 (G1 KEEP, 0 Mary) & 75336 (S7 CHANGE TO, 0 descent) while blocking true Mary+David+descent reliance', () => {
  const bnsFacts: BnsFactSpec[] = [
    {
      side: 'CHALLENGER',
      n: 6,
      fact: "Mary's descent from David",
      names: ['Mary', 'David'],
    },
  ];

  // Exact Run 6 sol id=75337 original D6 vs C6 line (0 occurrences of "Mary"; has Romans 1:3 "seed of David" + "descent")
  const sol75337Original =
    'D6 vs C6 (Matthew 1:18,20,25; Luke 1:34-35): DEFENDER LINK BROKEN (Commitments 3, 7 and 13) -- ' +
    'the conclusion depends on the intercourse rejected at D4 -- POINT: P6 -- ' +
    'GROUND: [L1] Matthew 1:18 "before they came together, she was found with child of the Holy Ghost"; ' +
    '[L3] Romans 1:3 "made of the seed of David according to the flesh", Acts 2:30 "of the fruit of his loins" -- ' +
    'DECIDES [L4]: "The birth-specific exclusion of conjugal begetting defeats Joseph\'s biological paternity." -- ' +
    'MEETS: [CR4] "The promised seed is David\'s according to the flesh" -- ' +
    'WHY IT FAILS: The first two statements establish descent and naming, but the final temporal restriction fails.';

  // Run 6 sol S7 CHANGE TO line (has "Mary's question" + Romans 1:3 "seed of David", 0 "descent")
  const sol75336ChangeTo =
    'D6 vs C6 (Matthew 1:18,20,25; Luke 1:34-35): DEFENDER LINK BROKEN -- ' +
    'GROUND: [L1] Luke 1:34 "How shall this be, seeing I know not a man?"; [L3] Romans 1:3 "made of the seed of David according to the flesh" -- ' +
    'DECIDES [L4]: "Luke\'s answer to Mary\'s question in Luke 1:35 excludes marital begetting before the birth."';

  // True positives (WALL-14795 Item 6 / W4 F1): ALL FOUR restated reliance forms MUST be refused
  const w1w4RelianceCases = [
    'D6 vs C6: DEFENDER LINK BROKEN -- Mary is of the house of David.',
    'D6 vs C6: DEFENDER LINK BROKEN -- the seed of David must come through Mary herself.',
    "D6 vs C6: DEFENDER LINK BROKEN -- Mary's descent from David supplies the seed.",
    'D6 vs C6: DEFENDER LINK BROKEN -- her descent from David supplies the seed.',
  ];

  assert.equal(bnsRefuse(sol75337Original, bnsFacts), null, 'Run 6 sol 75337 (0 Mary) must NOT be refused');
  assert.equal(bnsRefuse(sol75336ChangeTo, bnsFacts), null, 'Run 6 sol 75336 (0 descent + KJV quote) must NOT be refused');
  for (const rc of w1w4RelianceCases) {
    assert.notEqual(bnsRefuse(rc, bnsFacts), null, `Restated BNS reliance MUST be refused: ${rc}`);
  }

  // Empirical check against verbatim Run 6 sol enforcer_log rows 75336 & 75337 when local snapshot is present
  const run6LogPath = 'inputs/run_ts6/enforcer_log.json';
  if (fs.existsSync(run6LogPath)) {
    const log = JSON.parse(fs.readFileSync(run6LogPath, 'utf8')) as Array<{
      id?: number;
      flagged_line?: string;
      full_reply?: string;
    }>;
    const r36 = log.find(r => r.id === 75336);
    const r37 = log.find(r => r.id === 75337);
    if (r37?.flagged_line) {
      assert.equal(bnsRefuse(r37.flagged_line, bnsFacts, 'D6 vs C6'), null, 'Verbatim Run 6 sol 75337 must NOT be refused');
    }
    if (r36?.full_reply) {
      const parsed36 = (JSON.parse(r36.full_reply) as { reasoning?: string }).reasoning || '';
      const s7Line = parsed36.split('\n').find(l => l.includes('SENDBACK: S7')) || '';
      assert.ok(s7Line.length > 0, 'Expected SENDBACK: S7 line in verbatim Run 6 sol 75336');
      assert.equal(bnsRefuse(s7Line, bnsFacts, 'D6 vs C6'), null, 'Verbatim Run 6 sol 75336 S7 must NOT be refused');
    }
  }
});

// ============================================================================
// WE-R2: BUG-TS6-2 (stageAltAccept captures ensureLazyPostureAccepted error)
// ============================================================================
test('WE-R2 (BUG-TS6-2): stageAltAccept records glm54 posture error into review_notes and alt_tried instead of silent catch', async () => {
  const cp = makeBaseCheckpoint({
    stage_cursor: 'ALTERNATE_PASS_2',
    panel_judgments: [
      { seat: 'qwen4max', removed: false } as DebateCheckpoint['panel_judgments'][number],
      { seat: 'chatgpt', removed: false } as DebateCheckpoint['panel_judgments'][number],
      { seat: 'sol', removed: true } as DebateCheckpoint['panel_judgments'][number],
    ],
    alt1_judgments: [
      { seat: 'ergo', removed: true } as DebateCheckpoint['alt1_judgments'][number],
    ],
    enforcer_state: {
      cec_log: [],
      jcc_log: [],
      acx_log: [],
      press_checks: [],
      m524_vq: [],
      sb_items: [],
      alt_tried: [{ seat: 'ergo', stage: 'ALTERNATE_PASS_1', reason: 'timeout' }],
      drv_removed: [{ seat: 'sol', verdict_word: 'BROKEN', why: 'gate uncured' }],
      review_notes: [],
    },
  });

  const transports: OrchestratorTransports = {
    llm: {
      async call(req) {
        if (req.seat === 'glm54') {
          throw new Error('HTTP 400 Bad Request: max_tokens 943718 exceeds model limit');
        }
        return {
          text: 'I ACCEPT THIS POSTURE.',
          usage: { input_tokens: 100, output_tokens: 10 },
        };
      },
    },
  };

  const next = await stageAltAccept(cp, transports, 2);
  assert.equal(next.stage_cursor, 'ALT_JUDGE');
  assert.equal(next.active_alt_pass?.pool[0]?.seat, 'glm');
  assert.ok(
    (next.enforcer_state?.alt_tried || []).some(
      entry => (entry as { seat?: unknown })?.seat === 'glm54',
    ),
    'glm54 must be recorded as structured entry in alt_tried',
  );
  const skipNote = (next.enforcer_state?.review_notes || []).find(n =>
    n.includes('ALT POSTURE SKIP') && n.includes('seat=glm54') && n.includes('max_tokens 943718'),
  );
  assert.ok(skipNote, `expected glm54 error in review_notes, got: ${JSON.stringify(next.enforcer_state?.review_notes)}`);
});

// ============================================================================
// WE-R3: BUG-TS6-3 (stageSingleRoundRetry re-runs ORACLE PLY TELEMETRY on D3B)
// ============================================================================
test('WE-R3 (BUG-TS6-3): stageSingleRoundRetry preserves ORACLE PLY TELEMETRY on retried ROUND_D3B', async () => {
  const retriedD3Text = [
    'ANSWER: Matthew 1:18 -- D4 --',
    '[L1] Matthew 1:18: "before they came together, she was found with child of the Holy Ghost."',
    '[L2] synerchomai (G4905) at Matthew 1:18.',
    '[L3] Matthew 1:24; Matthew 1:25.',
    '[L4] The remaining verse is 1 Corinthians 7:5.',
  ].join('\n');

  const cp = makeBaseCheckpoint({
    stage_cursor: 'ROUND_D3B',
    rounds: { CR1: 'r1', DR1: 'd1', CR2: 'r2', DR2: 'd2', CR3: '', DR3: '', CR4: '', DR4: '' },
    enforcer_state: {
      cec_log: [],
      jcc_log: [],
      acx_log: [],
      press_checks: [],
      m524_vq: [],
      sb_items: [],
      alt_tried: [],
      drv_removed: [],
      review_notes: ['[AUDIT: ORACLE PLY TELEMETRY (D3, list-only) -- req_missing=1; synerchomai_4b=0; matt118_spirit_blocks=0]'],
    },
    pending_round_retry: {
      round_key: 'D3',
      side: 'defender',
      map_key: 'CR3',
      next_stage: 'ROUND_C3',
      first_text: 'first draft',
      retry_user_msg: { role: 'user', content: 'fix' },
      call_messages: [{ role: 'system', content: 'sys' }],
      side_hist: [],
      user_prompt: 'prompt',
      resend_reasons: ['BAR'],
      lay_suppressed: false,
      lay_check: { flagged: false, items: [] },
      bar_check: { pass: true, hits: [] },
      pin_misses: [],
      sheet_rows: [],
    },
  });

  const transports: OrchestratorTransports = {
    llm: {
      async call() {
        return { text: retriedD3Text, usage: { input_tokens: 100, output_tokens: 50 } };
      },
    },
  };

  const next = await stageSingleRoundRetry(cp, transports, 'D3');
  const notes = next.enforcer_state?.review_notes || [];
  const plyNote = notes.find(n =>
    n.includes('ORACLE PLY TELEMETRY (D3B, post-retry, list-only)') && n.includes('sight32_span_missing=1'),
  );
  assert.ok(plyNote, `expected D3B post-retry ORACLE PLY TELEMETRY after ROUND_D3B retry, got: ${JSON.stringify(notes)}`);
  const supersededNote = notes.find(n =>
    n.includes('ORACLE PLY TELEMETRY (D3 initial, superseded by D3B, list-only)'),
  );
  assert.ok(supersededNote, `expected initial D3 telemetry relabeled as superseded by D3B, got: ${JSON.stringify(notes)}`);
});

// ============================================================================
// WE-R4: BUG-TS6-4 (S-I KJV bracket normalization & S-J balanced quote spans)
// ============================================================================
test('WE-R4 (BUG-TS6-4): runPostSynthesisChecks eliminates Run 6 S-I ([is] bracket) and S-J (>140-char inter-quote) false positives', () => {
  const defRaw =
    '[L1] Luke 1:42: "Blessed [art] thou among women, and blessed [is] the fruit of thy womb."';
  const chalRaw =
    '[L4] Luke 1:42 "blessed is the fruit of thy womb". ' +
    'David seed according to the flesh stands made of the woman with her seed named while sonship follows the Spirit work without a man begetting. ' +
    'Of the house of David attaches to Joseph espoused, while made of seed of David stands with made of a woman, so house naming does not add begetting.';

  const synthesis = [
    '- Luke 1:34 \u2014 the defender\'s own reading places the begetting after this hour and before Luke 1:42\'s "blessed is the fruit of thy womb"; the rows state neither the act nor its hour.',
    '- The challenger\'s own close: "**David seed according to the flesh stands made of the woman with her seed named while sonship follows the Spirit work without a man begetting**"; and its answer to the lineage charge keeps the link without a lineage row: "**Of the house of David attaches to Joseph espoused, while made of seed of David stands with made of a woman, so house naming does not add begetting**."',
  ].join('\n');

  const res = auditSynthesisChecksSK(
    synthesis,
    { CR1: defRaw, DR1: chalRaw, CR2: '', DR2: '', CR3: '', DR3: '', CR4: '', DR4: '' },
    'defender',
  );
  const siHits = res.checks.filter(c => c.includes('(S-I)'));
  const sjHits = res.checks.filter(c => c.includes('(S-J)'));
  assert.equal(siHits.length, 0, `unexpected S-I FP: ${siHits.join('; ')}`);
  assert.equal(sjHits.length, 0, `unexpected S-J FP: ${sjHits.join('; ')}`);
});

// ============================================================================
// WE-R5: BUG-TS6-5 (pkgSPC 39 OT books, extractVersesForStrongTag quote split, Strong's gloss ref strip)
// ============================================================================
test('WE-R5 (BUG-TS6-5): extractVersesForStrongTag splits closing-quote periods, stripStrongGlossParenRefs strips (Hosea 14:1), and pkgSPC recognizes Ruth as OT', async () => {
  // 1. Run 6 CR1:227 quote-boundary split: H2029 must bind to Ruth 4:13 ONLY, NOT Luke 1:24
  const cr1Line227 =
    '[L1] Ruth 4:13: "the LORD gave her conception, and she bare a son."\n' +
    '[L1] Luke 1:24: "And after those days his wife Elisabeth conceived"\n' +
    '[L2] harah (H2029), at Ruth 4:13: “a primitive root; to be (or become) pregnant, conceive (literally or figuratively); been, be with child, conceive, progenitor.” ' +
    'syllambano (G4815), at Luke 1:24: “from G4862 and G2983; to clasp, i.e. seize (arrest, capture); specially, to conceive (literally or figuratively).”';
  const h2029Verses = extractVersesForStrongTag(cr1Line227, 'H2029');
  assert.deepEqual(h2029Verses, ['Ruth 4:13'], `H2029 must not bleed into Luke 1:24, got ${JSON.stringify(h2029Verses)}`);
  const g4815Verses = extractVersesForStrongTag(cr1Line227, 'G4815');
  assert.deepEqual(g4815Verses, ['Luke 1:24']);

  // 2. Run 6 CR3:211 Strong's H2030 gloss parenthetical `(Hosea 14:1)` excluded from citedRefs & P6b
  const cr3Line211 =
    '[L2] hareh (H2030), at Genesis 38:24 and Genesis 38:25: “or הָרִי; (Hosea 14:1), from הָרָה; pregnant; (be, woman) with child, conceive, [idiom] great.”';
  assert.ok(!stripStrongGlossParenRefs(cr3Line211).includes('Hosea 14:1'));
  const refs = extractVerseRefsFromTexts([cr3Line211], 50).map(r => `${r.book} ${r.chapter}:${r.verse}`);
  assert.ok(refs.includes('Genesis 38:24') && refs.includes('Genesis 38:25'));
  assert.ok(!refs.includes('Hosea 14:1'), `Hosea 14:1 inside H2030 gloss must be excluded, got ${JSON.stringify(refs)}`);

  const p6b = auditDefenderNewVerses({ r1: 'Genesis 38:24 Genesis 38:25', r2: '', r3: cr3Line211, r4: '' });
  assert.equal(p6b.rounds.R3.new_count, 0, `P6b R3 must not count Hosea 14:1 from H2030 gloss: ${p6b.audit_line}`);

  // 3. pkgSPC recognizes Ruth (and all 39 OT books) as OT on mixed CR1:227 line
  const cp = makeBaseCheckpoint({
    rounds: { CR1: cr1Line227, DR1: '', CR2: '', DR2: '', CR3: '', DR3: '', CR4: '', DR4: '' },
  });
  const transports: OrchestratorTransports = {
    db: {
      async readKjvVerses() { return []; },
      async readOriginalWords() { return []; },
      async readLexiconWords() { return []; },
      async readStrongCounts() { return []; },
    },
  };
  const gNext = await stageGrounding(cp, transports);
  const l2Block = String(
    (gNext.grounding_full?.citation_check as { l2chk_block?: string } | undefined)?.l2chk_block || '',
  );
  assert.ok(l2Block.includes('L2 WORD CHECK'), `l2chk_block must be populated, got: ${l2Block}`);
  assert.ok(
    !l2Block.includes('Hebrew H-number on NT-only [L2] line'),
    `Ruth 4:13 must prevent false pkgSPC NT-only alert: ${l2Block}`,
  );
});

// ============================================================================
// WE-R6: BUG-TS6-6 (ALT_JUDGE_PASS_<N> stage_times + B2 spelled-out & block-level count claims)
// ============================================================================
test('WE-R6 (BUG-TS6-6): runner stamps ALT_JUDGE_PASS_<N> alongside ALT_JUDGE and B2 catches Run 6 CR1:35 "Thirty of the 32 KJV verses"', async () => {
  // Part A: runner.ts stamps ALT_JUDGE_PASS_1 and ALT_JUDGE_PASS_2 without overwriting earlier passes
  const cpAlt1 = makeBaseCheckpoint({
    stage_cursor: 'ALT_JUDGE',
    active_alt_pass: {
      pass_num: 1,
      role: 'alternate',
      stage_name: 'ALTERNATE_PASS_1',
      pool: [{ seat: 'ergo', pe: null }],
      outcomes: [],
      cure_prompts: {},
      fum_seats: [],
      pending_sb: [],
      pending_late: [],
      completed_sub_stages: ['ALT_ACCEPT'],
    },
  });
  const failTransports: OrchestratorTransports = {
    db: {
      async recordDebateError() {},
    },
    llm: {
      async call() {
        throw new Error('Provider openrouter/amazon/ergo-1.0 timed out after 540000ms');
      },
    },
  };
  const afterPass1 = await stepDebate(cpAlt1, failTransports);
  assert.ok(afterPass1.stage_times?.ALT_JUDGE, `ALT_JUDGE key must be stamped (err=${afterPass1.error})`);
  assert.ok(afterPass1.stage_times?.ALT_JUDGE_PASS_1, 'ALT_JUDGE_PASS_1 key must be stamped');

  const cpAlt2: DebateCheckpoint = {
    ...afterPass1,
    stage_cursor: 'ALT_JUDGE',
    active_alt_pass: {
      pass_num: 2,
      role: 'r2_alternate',
      stage_name: 'ALTERNATE_PASS_2',
      pool: [{ seat: 'glm', pe: null }],
      outcomes: [],
      cure_prompts: {},
      fum_seats: [],
      pending_sb: [],
      pending_late: [],
      completed_sub_stages: ['ALT_ACCEPT'],
    },
  };
  const afterPass2 = await stepDebate(cpAlt2, failTransports);
  assert.ok(afterPass2.stage_times?.ALT_JUDGE_PASS_1, 'ALT_JUDGE_PASS_1 must survive Pass 2');
  assert.ok(afterPass2.stage_times?.ALT_JUDGE_PASS_2, 'ALT_JUDGE_PASS_2 must be stamped');

  // Part B: B2 L2 COUNT CLAIMS catches Run 6 CR1:35 "Thirty of the 32 KJV verses using this word"
  const run6Cr1Block = [
    '### 3. THE FINDING BEFORE THE COMING TOGETHER',
    '[L1] Matthew 1:18: "before they came together, she was found with child of the Holy Ghost."',
    '[L2] synerchomai (G4905), at Matthew 1:18: "to come together, i.e. to convene."',
    '[L3] Acts 11:12; Acts 21:22; 1 Corinthians 11:34; 1 Corinthians 14:26; Mark 3:20.',
    '[L4] Thirty of the 32 KJV verses using this word speak of persons convening, accompanying or resorting.',
  ].join('\n');

  const cpB2 = makeBaseCheckpoint({
    rounds: { CR1: run6Cr1Block, DR1: '', CR2: '', DR2: '', CR3: '', DR3: '', CR4: '', DR4: '' },
  });
  const dbTransports: OrchestratorTransports = {
    db: {
      async readKjvVerses() { return []; },
      async readOriginalWords() {
        return [{ book: 'Matthew', chapter: 1, verse: 18, strongs_number: 'G4905', transliteration: 'synerchomai' }];
      },
      async readLexiconWords() {
        return [{ strongs_number: 'G4905', transliteration: 'synerchomai', definition: 'to come together' }];
      },
      async readStrongCounts() {
        return [{ strongs_number: 'G4905', verses: 32, tokens: 32 }];
      },
    },
  };
  const gB2 = await stageGrounding(cpB2, dbTransports);
  const l2Block = String(
    (gB2.grounding_full?.citation_check as { l2chk_block?: string } | undefined)?.l2chk_block || '',
  );
  assert.ok(
    l2Block.includes('L2 COUNT CLAIMS: 1 checked (0 DIFFERS)'),
    `Expected B2 to verify CR1:35 "Thirty of the 32 KJV verses" -> G4905=32, got:\n${l2Block}`,
  );

  // Part C (DEF-WE-1 adversarial regressions): zero false DIFFERS on TS4 CR1:37/221, TS5 CR3:191,
  // and generic `[L3] across these 2 verses`, while a genuine wrong count STILL fires DIFFERS.
  const fpTraps = [
    '### 1. TS4 & TS5 FALSE-POSITIVE TRAPS',
    '[L2] synerchomai (G4905), at Matthew 1:18: zero rows render cohabit.',
    '[L3] Matthew 1:18 and Matthew 1:24: across these 2 verses Joseph takes Mary.',
    '[L2] gennao (G1080), at John 3:6 and John 1:13, stands once in each verse; ek (G1537), at John 1:13, stands four times.',
    '[L2] pneuma (G4151), at John 3:6: John 1:13 has ek four times.',
  ].join('\n');
  const cpFp = makeBaseCheckpoint({
    rounds: { CR1: fpTraps, DR1: '', CR2: '', DR2: '', CR3: '', DR3: '', CR4: '', DR4: '' },
  });
  const dbFpTransports: OrchestratorTransports = {
    db: {
      async readKjvVerses() { return []; },
      async readOriginalWords() { return []; },
      async readLexiconWords() { return []; },
      async readStrongCounts() {
        return [
          { strongs_number: 'G4905', verses: 32, tokens: 32 },
          { strongs_number: 'G1080', verses: 97, tokens: 97 },
          { strongs_number: 'G1537', verses: 916, tokens: 916 },
          { strongs_number: 'G4151', verses: 385, tokens: 385 },
        ];
      },
    },
  };
  const gFp = await stageGrounding(cpFp, dbFpTransports);
  const fpBlock = String(
    (gFp.grounding_full?.citation_check as { l2chk_block?: string } | undefined)?.l2chk_block || '',
  );
  assert.ok(!fpBlock.includes('DIFFERS'), `DEF-WE-1 traps must produce 0 DIFFERS, got:\n${fpBlock}`);

  // True wrong-count DIFFERS still caught
  const wrongCountBlock = [
    '### 3. WRONG COUNT TEST',
    '[L2] synerchomai (G4905), at Matthew 1:18: "to come together."',
    '[L4] Thirty of the 99 KJV verses using this word speak of convening.',
  ].join('\n');
  const cpWrong = makeBaseCheckpoint({
    rounds: { CR1: wrongCountBlock, DR1: '', CR2: '', DR2: '', CR3: '', DR3: '', CR4: '', DR4: '' },
  });
  const gWrong = await stageGrounding(cpWrong, dbTransports);
  const wrongBlock = String(
    (gWrong.grounding_full?.citation_check as { l2chk_block?: string } | undefined)?.l2chk_block || '',
  );
  assert.ok(
    wrongBlock.includes('L2 COUNT CLAIMS: 1 checked (1 DIFFERS)') && wrongBlock.includes('claimed 99 verses, record has 32'),
    `True wrong-count DIFFERS must still fire, got:\n${wrongBlock}`,
  );
});

// ============================================================================
// WE-R7: WALL-14784 P5/B2 (exact uncured gate reason in removed_reason & drv_removed_payload)
// ============================================================================
test('WE-R7 (WALL-14784 P5/B2): runRereadAndGate & runAlternateMerge surface exact uncured gate reason/tag', () => {
  const bnsFacts: BnsFactSpec[] = [
    { side: 'CHALLENGER', n: 6, fact: "Mary's descent from David", names: ['Mary', 'David'] },
  ];
  const origText = [
    'FRAMEWORK VERDICT: BROKEN',
    'RESULT: CHALLENGER WINS',
    'DEFENSE STANDING: PROP-DEPENDENT',
    'CONCEDED LINKS: 1 (D6)',
    'CHALLENGE STANDING: SELF-SUPPORTED',
    'CHALLENGER CONCEDED LINKS: 0',
    'KEYSTONE: D6 -- BROKEN',
    'D6 vs C6: DEFENDER LINK BROKEN -- DECIDES [L4]: "Mary\'s descent from David supplies the seed without Joseph."',
  ].join('\n');

  const outcome = {
    seat: 'sol',
    role: 'panel' as const,
    api_model: 'gpt-6.1-sol',
    raw_text: origText,
    framework_verdict: 'BROKEN',
    defense_standing: 'PROP-DEPENDENT',
    challenge_standing: 'SELF-SUPPORTED',
    conceded_links: 1,
    challenger_conceded_links: 0,
    removed: false,
    removed_reason: null,
    drv_uncured: 0,
    drv_items: [],
    audit_marks: [],
    conversation_messages: [],
  };

  const citingLine =
    'D6 vs C6: DEFENDER LINK BROKEN -- DECIDES [L4]: "Mary\'s descent from David supplies the seed without Joseph."';
  const gateRes = runRereadAndGate(
    outcome,
    [{ sid: 'S7', rule: 'E-COL', line: citingLine }],
    `SENDBACK: S7 || CHANGE TO: ${citingLine} || keeping`,
    'GATE: G1 || KEEP || keeping line',
    bnsFacts,
    'ODV1-wavee-b2',
    'panel',
  );
  assert.equal(gateRes.outcome.removed, true);
  assert.ok(
    String(gateRes.outcome.removed_reason || '').includes('gate uncured [G1 ('),
    `expected exact uncured gate reason tag, got: ${gateRes.outcome.removed_reason}`,
  );
  assert.ok(
    String(gateRes.outcome.removed_reason || '').includes('pkgBNS'),
    `expected pkgBNS in removed_reason, got: ${gateRes.outcome.removed_reason}`,
  );

  const merged = runAlternateMerge(
    [gateRes.outcome],
    [{ ...outcome, seat: 'neon', role: 'alternate', removed: false, removed_reason: null }],
    [],
    [],
  );
  assert.equal(merged.drv_removed_payload.length, 1);
  assert.ok(
    String(merged.drv_removed_payload[0].removed_reason || '').includes('pkgBNS'),
    `drv_removed_payload must carry removed_reason: ${JSON.stringify(merged.drv_removed_payload[0])}`,
  );
  assert.ok(
    Array.isArray(merged.drv_removed_payload[0].uncured_reasons) &&
      merged.drv_removed_payload[0].uncured_reasons.length > 0,
    'drv_removed_payload must carry uncured_reasons',
  );
});

// ============================================================================
// WE-R8: WALL-14792 Item 4 / P5/B3 (prefix-marked APPLIED preserving original + idempotency + detector)
// ============================================================================
test('WE-R8 (WALL-14792 Item 4 / B3): syncPostSendBackJudgmentLines & syncKeystoneRulingCard prefix-mark APPLIED idempotently while preserving judge reasoning, and auditPostRecomputeContradictions catches Run 6 1382/1383/1384', () => {
  // 1. Sync prefix-marks pre-flip adverse APPLIED prose while preserving original judge reasoning
  const origKsBody = 'the cited rows do not establish the proposed beginning of withholding; so the premise and keystone fail.';
  const preFlipJudgment = [
    'FRAMEWORK VERDICT: HELD',
    'RESULT: DEFENDER WINS',
    'CONCEDED LINKS: 0',
    'CHALLENGER CONCEDED LINKS: 1 (C6)',
    'KEYSTONE: D6 -- STANDS',
    'D6 vs C6: UNDERDETERMINED',
    'RULING -- D6 -- BROKEN',
    `APPLIED: ${origKsBody}`,
  ].join('\n');

  const syncedKs = syncKeystoneRulingCard(preFlipJudgment, 'D6', 'STANDS');
  const expectedKsLine = `APPLIED [superseded after send-back recompute (pkgRCD): grade moved to STANDS]: ${origKsBody}`;
  assert.ok(
    syncedKs.includes(expectedKsLine),
    `syncKeystoneRulingCard must prefix-mark APPLIED while preserving original reasoning:\n${syncedKs}`,
  );
  assert.equal(auditPostRecomputeContradictions(syncedKs).contradictions.length, 0);
  // Idempotency: re-running never double-prefixes
  const syncedKsTwice = syncKeystoneRulingCard(
    syncedKs.replace('RULING -- D6 -- STANDS (derived by the engine from KEYSTONE)', 'RULING -- D6 -- BROKEN'),
    'D6',
    'STANDS',
  );
  assert.equal(
    (syncedKsTwice.match(/\[superseded after send-back recompute/g) || []).length,
    1,
    `syncKeystoneRulingCard must be idempotent (no double-prefix):\n${syncedKsTwice}`,
  );
  assert.ok(syncedKsTwice.includes(expectedKsLine));

  const origSbBody = 'the answer fixes a beginning not established by the cited rows; so UNEXHIBITED.';
  const syncedSb = syncPostSendBackJudgmentLines(
    [
      'FRAMEWORK VERDICT: HELD',
      'CONCEDED LINKS: 0',
      'CHALLENGER CONCEDED LINKS: 1 (C6)',
      'D4 vs C1: UNDERDETERMINED',
      'RULING -- Premise 4 (D4) -- UNEXHIBITED',
      `APPLIED: ${origSbBody}`,
    ].join('\n'),
    { movedPairs: [{ pair: 'D4 VS C1', old_grade: 'DEFENDER LINK BROKEN', new_grade: 'UNDERDETERMINED', sid: 'S1' }] },
  );
  assert.ok(
    syncedSb.text.includes(`APPLIED [superseded after send-back recompute (pkgRCD): grade moved to SPARED (D4)]: ${origSbBody}`),
    `syncPostSendBackJudgmentLines must prefix-mark APPLIED while preserving original reasoning:\n${syncedSb.text}`,
  );
  assert.equal(auditPostRecomputeContradictions(syncedSb.text).contradictions.length, 0);
  // Idempotency on double-run of syncPostSendBackJudgmentLines
  const syncedSbTwice = syncPostSendBackJudgmentLines(
    syncedSb.text.replace('RULING -- Premise 4 (D4) -- SPARED (pkgRCD)', 'RULING -- Premise 4 (D4) -- UNEXHIBITED'),
  );
  assert.equal(
    (syncedSbTwice.text.match(/\[superseded after send-back recompute/g) || []).length,
    1,
    `syncPostSendBackJudgmentLines must be idempotent (no double-prefix):\n${syncedSbTwice.text}`,
  );
  assert.ok(syncedSbTwice.text.includes(origSbBody));

  // 2. Verbatim Run 6 judgments 1382, 1383, 1384 all trigger auditPostRecomputeContradictions cleanly
  const run6Files = [
    'inputs/run_ts6/judgment_1382_qwen4max.txt',
    'inputs/run_ts6/judgment_1383_chatgpt.txt',
    'inputs/run_ts6/judgment_1384_neon.txt',
  ];
  for (const fp of run6Files) {
    if (!fs.existsSync(fp)) continue;
    const raw = fs.readFileSync(fp, 'utf8');
    const aud = auditPostRecomputeContradictions(raw);
    assert.ok(
      aud.contradictions.length > 0 && Boolean(aud.audit_mark),
      `Expected post-recompute contradiction detection on ${fp}, got 0`,
    );
  }
});

// ============================================================================
// WE-R9: WALL-14792 Item 5 / P3 & P5/B1 wiring in stages_rounds.ts
// ============================================================================
test('WE-R9 (WALL-14792 Item 5 / P3 & P5/B1): D4 close_new_verses telemetry; stageGrounding puts GLOSS ADDED ONLY in l2chkBlock and routes GLOSS TRIMMED list-only to review_notes', async () => {
  // 1. P3: D4 introduces Luke 3:22 not in CR1..DR3 -> list-only telemetry emits close_new_verses=1 [Luke 3:22]
  const cpD4 = makeBaseCheckpoint({
    rounds: {
      CR1: 'Matthew 1:18; Luke 3:23',
      DR1: 'Matthew 1:25',
      CR2: 'Matthew 1:20',
      DR2: 'Luke 1:34',
      CR3: 'Luke 1:35',
      DR3: 'Luke 1:35',
      CR4: '',
      DR4: '',
    },
  });
  const d4Text = '[L1] Luke 3:22: "And the Holy Ghost descended..."\n[L1] Luke 3:23: "as was supposed"';
  const ply = computeOraclePlyTelemetry(cpD4, 'D4', d4Text, true);
  assert.ok(
    String(ply.telemetryNote || '').includes('close_new_verses=1 [Luke 3:22]'),
    `Expected close_new_verses=1 [Luke 3:22] in D4 telemetry, got: ${ply.telemetryNote}`,
  );

  // 2. P5/B1: stageGrounding puts GLOSS ADDED (G4905) in l2chkBlock and GLOSS TRIMMED (G1080) ONLY in review_notes
  const cr1Gloss = [
    '[L2] synerchomai (G4905), at Matthew 1:18: "to come together, i.e. to convene (join in assembly); by implication, to cohabit (conjugally):--accompany, assemble (with), come (together), come (company, go) with, resort."',
    '[L2] gennao (G1080), at Matthew 1:20: "to procreate (properly, of the father, but by extension of the mother)"',
  ].join('\n');
  const cpG = makeBaseCheckpoint({
    rounds: { CR1: cr1Gloss, DR1: '', CR2: '', DR2: '', CR3: '', DR3: '', CR4: '', DR4: '' },
  });
  const gRes = await stageGrounding(cpG, {
    db: {
      async readKjvVerses() { return []; },
      async readOriginalWords() {
        return [
          { book: 'Matthew', chapter: 1, verse: 18, strongs_number: 'G4905', transliteration: 'synerchomai' },
          { book: 'Matthew', chapter: 1, verse: 20, strongs_number: 'G1080', transliteration: 'gennao' },
        ];
      },
      async readLexiconWords() {
        return [
          {
            strongs_number: 'G4905',
            transliteration: 'synerchomai',
            anchor_gloss:
              'from G4862 and G2064; to convene, depart in company with, associate with, or (specially), cohabit (conjugally):--accompany, assemble (with), come (together), come (company, go) with, resort.',
          },
          {
            strongs_number: 'G1080',
            transliteration: 'gennao',
            anchor_gloss:
              'from a variation of G1085; to procreate (properly, of the father, but by extension of the mother); figuratively, to regenerate:--bear, beget, be born, bring forth, conceive, be delivered of, gender, make, spring.',
          },
        ];
      },
      async readStrongCounts() {
        return [
          { strongs_number: 'G4905', verses: 32, tokens: 32 },
          { strongs_number: 'G1080', verses: 97, tokens: 97 },
        ];
      },
    },
  });
  const l2Obj = gRes.grounding_full?.l2 as {
    l2chk_block?: string;
    gloss?: Array<{ num?: string; status?: string }>;
    tags?: unknown[];
  };
  assert.ok(Array.isArray(l2Obj?.tags) && l2Obj.tags.length > 0, 'grounding_full.l2.tags must be populated');
  assert.ok(
    Array.isArray(l2Obj?.gloss) && l2Obj.gloss.some(g => g.num === 'G4905' && g.status === 'GLOSS ADDED'),
    `grounding_full.l2.gloss must flag G4905 GLOSS ADDED, got: ${JSON.stringify(l2Obj?.gloss)}`,
  );
  assert.ok(
    String(l2Obj?.l2chk_block || '').includes('L2 GLOSS CHECK (GLOSS ADDED):') &&
      String(l2Obj?.l2chk_block || '').includes('G4905'),
    `l2chk_block must include GLOSS ADDED lines, got:\n${l2Obj?.l2chk_block}`,
  );
  assert.ok(
    !String(l2Obj?.l2chk_block || '').includes('GLOSS TRIMMED'),
    `l2chk_block must NOT include GLOSS TRIMMED lines, got:\n${l2Obj?.l2chk_block}`,
  );
  const trimmedNote = (gRes.enforcer_state?.review_notes || []).find(n =>
    n.includes('[AUDIT: L2 GLOSS TRIMMED (list-only)') && n.includes('G1080'),
  );
  assert.ok(
    trimmedNote,
    `GLOSS TRIMMED must be routed list-only to enforcer_state.review_notes, got: ${JSON.stringify(gRes.enforcer_state?.review_notes)}`,
  );
});
