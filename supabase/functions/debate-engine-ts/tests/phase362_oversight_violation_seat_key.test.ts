/**
 * BUG-TS91-3: Normalize Final Oversight `violation_reviews[i].seat` display labels
 * ("Terra", "Terra 6.1", "GPT-6.1 Terra", "Spark", "Spark 1.3", "Sol", etc.) to internal
 * seat keys ("chatgpt", "spark", "sol", etc.) before `violMap` lookup so Final Oversight
 * UPHELD / NOT UPHELD verdicts apply cleanly to P6_DUAL_READER violations and Judge's Records
 * with ZERO grade changes.
 *
 * Run: node --experimental-strip-types --test supabase/functions/debate-engine-ts/tests/phase362_oversight_violation_seat_key.test.ts
 */
import test from 'node:test';
import assert from 'node:assert/strict';

import {
  formatJudgeRecordS7,
  type BadTestimonyDashboardState,
  type Phase2P6SeatAuditRecord,
  type Phase2ViolationStatement,
} from '../core/bad_testimony_dashboard.ts';
import { formatAuditAccount } from '../core/audit_account.ts';
import type { DebateCheckpoint, JudgeOutcome } from '../core/contracts.ts';
import {
  resolveOversightViolationSeatKey,
  stagePanelOversightAnswers,
  stageSendbackRereadGate,
} from '../orchestrator/stages_panel.ts';

const VALID_LAYERS = {
  l1: 'Romans 1:3 "Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;"',
  l2: 'sperma (G4690), genitive singular neuter: seed 40, seeds 3, issue 1.',
  l3: 'Luke 1:27 "To a virgin espoused to a man whose name was Joseph, of the house of David; and the virgin\'s name was Mary."; Matthew 1:16 "And Jacob begat Joseph the husband of Mary, of whom was born Jesus, who is called Christ."',
  links: {
    l1: 'David flesh seed is stated of Christ.',
    l2: 'Sperma carries seed in the flesh.',
    l3: 'Luke attaches David house to Joseph and Matthew names Mary in the birth.',
  },
  l4: 'The shown rows separate Davidic house attribution from the birth statement.',
};

const BASE_ROUNDS = {
  CR1: '[CR1] DECLARED CHAIN:\nD1: Matthew 1:18 states Mary was found with child of the Holy Ghost.\nD4: KEYSTONE: Romans 1:3 is carried without a biological human father.',
  DR1: '[DR1] DECLARED CHAIN:\nC1: Romans 1:3 states Jesus Christ was made of the seed of David according to the flesh.\nC5: KEYSTONE: Joseph is the biological Davidic father through whom David\'s seed reaches Jesus.',
  CR2: '[CR2] Defender presses C1 and C5 with Matthew 1:18 and Luke 1:34.',
  DR2: '[DR2] Challenger presses D1 and D4 with Romans 1:3 and Luke 1:27.',
  CR3: '[CR3] Defender answers Romans 1:3 and Luke 1:27.',
  DR3: '[DR3] Challenger answers Matthew 1:18 and Luke 1:34.',
  CR4: '[CR4] Defender closing restating D1 and D4.',
  DR4: '[DR4] Challenger closing restating C1 and C5.',
};

const BASE_CHECKLIST = {
  defender_links: [
    { id: 'D1', text: 'Matthew 1:18 states Mary was found with child of the Holy Ghost.', keystone: false },
    { id: 'D4', text: 'Romans 1:3 is carried without a biological human father.', keystone: true },
  ],
  challenger_links: [
    { id: 'C1', text: 'Romans 1:3 states Jesus Christ was made of the seed of David according to the flesh.', keystone: false },
    { id: 'C5', text: 'Joseph is the biological Davidic father through whom David\'s seed reaches Jesus.', keystone: true },
  ],
  answer_checks: [],
  collisions: [
    { id: 'P7', def_link: 'D4', chal_link: 'C5', verse: 'Matthew 1:25', summary: 'Withholding span vs conception.' },
  ],
};

function makeViolation(
  seat: string,
  num: number,
  source: 'CODE' | 'P6_DUAL_READER',
  itemId: string,
  judgeAction: Phase2ViolationStatement['judge_action'],
  extra: Partial<Phase2ViolationStatement> = {},
): Phase2ViolationStatement {
  return {
    num,
    seat,
    source,
    kind: source === 'CODE' ? 'statement_sendback' : 'unequal',
    commitment: source === 'CODE' ? 9 : 4,
    commitment_sentence:
      source === 'CODE'
        ? 'When an enforcer sends a line of mine back with its reason, I answer every item it sends.'
        : 'I apply the same standard to Defender and Challenger.',
    own_words: `Judge words on ${itemId}.`,
    what_it_did: `Violation #${num} on ${itemId}.`,
    why_breaks_rule: `Breaks rule on ${itemId}.`,
    layers: VALID_LAYERS,
    item_id: itemId,
    judge_action: judgeAction,
    judge_answer_words:
      judgeAction === 'TOOK BACK ITS POINT'
        ? `Taken back ${itemId} words`
        : judgeAction === 'ANSWERED'
          ? `Judge answered ${itemId}.`
          : undefined,
    ...extra,
  };
}

function makeJudgeOutcome(seat: string, apiModel: string, viols: Phase2ViolationStatement[] = []): JudgeOutcome {
  return {
    seat,
    role: 'panel',
    fam: 'openai',
    api_model: apiModel,
    removed: false,
    raw_text: '',
    verdict_tag: 'HELD',
    framework_verdict: 'HELD',
    defense_standing: 'SELF-SUPPORTED',
    challenge_standing: 'SELF-SUPPORTED',
    conceded_links: 0,
    challenger_conceded_links: 0,
    engine_result_word: 'DEFENDER WINS',
    verdict_ledger: {
      links: [
        { id: 'D1', side: 'DEFENDER', grade: 'STANDS', reason: 'Stands on L1-L3.', layers: VALID_LAYERS },
        { id: 'D4', side: 'DEFENDER', grade: 'STANDS', reason: 'Keystone stands on L1-L3.', layers: VALID_LAYERS },
        { id: 'C1', side: 'CHALLENGER', grade: 'STANDS', reason: 'Stands on L1-L3.', layers: VALID_LAYERS },
        { id: 'C5', side: 'CHALLENGER', grade: 'STANDS', reason: 'Keystone stands on L1-L3.', layers: VALID_LAYERS },
      ],
      answer_checks: [],
      collisions: [
        {
          id: 'P7',
          def_link: 'D4',
          chal_link: 'C5',
          verse: 'Matthew 1:25',
          grade: 'STANDS',
          reason: 'Neither side breaks on Matthew 1:25.',
          layers: VALID_LAYERS,
        },
      ],
    },
    conversation_messages: [{ role: 'system', content: 'judge sys' }],
    phase2_violations: viols,
  } as any;
}

function makeCheckpoint(
  outcomes: JudgeOutcome[],
  violMap: Record<string, Phase2ViolationStatement[]>,
  p6Records?: Record<string, Phase2P6SeatAuditRecord>,
): DebateCheckpoint {
  const dash: BadTestimonyDashboardState = {
    enabled: true,
    zero_verdict_authority: true,
    prompts_status: 'PART_A_APPROVED_PART_B_PENDING',
    config: {
      enabled: true,
      acknowledgmentEnabled: false,
      concedeByCountEnabled: false,
      violationStatementsEnabled: true,
      statementEnabled: true,
    } as any,
    status: 'COMPLETE',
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
    warnings: [],
    final_entries: [],
    sign_offs: [],
    completed_at: new Date().toISOString(),
    phase2_judge_violations: violMap,
    ...(p6Records ? { phase2_p6_audit_records: p6Records } : {}),
  } as any;

  return {
    run_token: 'ODV1-test-ts91-3',
    topic: 'Did Christ have a biological father?',
    stage_cursor: 'SENDBACK_REREAD_GATE',
    wave_bj_phase: 'RECON_DONE',
    wave_bj_recon_replies: {},
    wave_bj_blind_majority_disagreed: [],
    flags: { enableFactualAppeal: false },
    request: {
      bad_testimony_dashboard: {
        enabled: true,
        acknowledgmentEnabled: false,
        concedeByCountEnabled: false,
        violationStatementsEnabled: true,
        statementEnabled: true,
      },
    },
    seats: {
      enforcer: { seat: 'sol62', fam: 'openai', api_model: 'openai/gpt-6.2-sol' },
      enforcer2: { seat: 'ember11', fam: 'openrouter', api_model: 'meta/muse-ember-1.1' },
      judges: outcomes.map(o => ({ seat: o.seat, fam: o.fam, api_model: o.api_model })),
      alternates: [],
    },
    enforcer_posture_exchanges: {
      ember11: [
        { role: 'user', content: 'posture' },
        { role: 'assistant', content: 'I ACCEPT THIS ENFORCER POSTURE AND WILL BE HELD TO IT.' },
      ],
    },
    rounds: BASE_ROUNDS,
    canonical_checklist: BASE_CHECKLIST,
    central_enforcer_ref: { items: [] },
    panel_judgments: outcomes,
    bad_testimony_dashboard: dash,
    enforcer_log: [],
    call_costs: [],
  } as any;
}

// ============================================================================
// OVS-1: Unit coverage of resolveOversightViolationSeatKey (Right & Wrong)
// ============================================================================

test('OVS-1 (Rules 3 & 4): resolveOversightViolationSeatKey resolves all valid panel/alternate seat variants and refuses wrong/ambiguous names', () => {
  const violMap = {
    chatgpt: [],
    spark: [],
    sol: [],
    qwen4max: [],
    grok: [],
    neon: [],
    kimi32flash: [],
    minimax4: [],
    opus: [],
    x: [],
  };
  const apiModels = {
    chatgpt: 'openai/gpt-6.1-terra',
    spark: 'meta/muse-spark-1.3',
    sol: 'openai/gpt-6.1-sol',
    qwen4max: 'qwen/qwen-4-max',
    grok: 'xai/grok-4.7',
    neon: 'google/gemini-4-neon',
    kimi32flash: 'moonshot/kimi-k3.2-flash',
    minimax4: 'minimax/minimax-m4',
    opus: 'anthropic/claude-opus-5.6',
  };

  // RIGHT: exact keys, Run 91 short display names, full display names, vendor-prefixed names, API slugs, case variants
  const rightCases: Array<[string, string]> = [
    ['chatgpt', 'chatgpt'],
    ['ChatGPT', 'chatgpt'],
    ['CHATGPT', 'chatgpt'],
    ['Terra', 'chatgpt'],
    ['terra', 'chatgpt'],
    ['Terra 6.1', 'chatgpt'],
    ['GPT-6.1 Terra', 'chatgpt'],
    ['OpenAI GPT-6.1 Terra', 'chatgpt'],
    ['openai/gpt-6.1-terra', 'chatgpt'],
    ['gpt-6.1-terra', 'chatgpt'],
    ['Terra 6.1 (chatgpt)', 'chatgpt'],
    ['spark', 'spark'],
    ['Spark', 'spark'],
    ['SPARK', 'spark'],
    ['Spark 1.3', 'spark'],
    ['Meta Muse Spark', 'spark'],
    ['Meta Muse Spark 1.3', 'spark'],
    ['meta/muse-spark-1.3', 'spark'],
    ['sol', 'sol'],
    ['Sol', 'sol'],
    ['Sol 6.1', 'sol'],
    ['GPT-6.1 Sol', 'sol'],
    ['qwen4max', 'qwen4max'],
    ['Qwen', 'qwen4max'],
    ['Qwen 4 Max', 'qwen4max'],
    ['grok', 'grok'],
    ['Grok', 'grok'],
    ['Grok 4.7', 'grok'],
    ['neon', 'neon'],
    ['Neon', 'neon'],
    ['Gemini 4 Neon', 'neon'],
    ['Google Gemini 4 Neon', 'neon'],
    ['kimi32flash', 'kimi32flash'],
    ['Kimi', 'kimi32flash'],
    ['Kimi K3.2 Flash', 'kimi32flash'],
    ['minimax4', 'minimax4'],
    ['MiniMax', 'minimax4'],
    ['MiniMax M4', 'minimax4'],
    ['opus', 'opus'],
    ['Opus', 'opus'],
    ['Opus 5.6', 'opus'],
    ['Claude Opus 5.6', 'opus'],
    ['anthropic/claude-opus-5-6', 'opus'],
    ['x', 'x'],
    ['X', 'x'],
  ];
  for (const [input, expected] of rightCases) {
    assert.equal(
      resolveOversightViolationSeatKey(input, violMap, apiModels),
      expected,
      `expected "${input}" -> "${expected}"`,
    );
  }
  // Also resolves cleanly without apiModels map
  assert.equal(resolveOversightViolationSeatKey('Terra', { chatgpt: [], spark: [] }), 'chatgpt');
  assert.equal(resolveOversightViolationSeatKey('GPT-6.1 Terra', { chatgpt: [], spark: [] }), 'chatgpt');
  assert.equal(resolveOversightViolationSeatKey('openai/gpt-6.1-terra', { chatgpt: [], spark: [] }), 'chatgpt');
  assert.equal(resolveOversightViolationSeatKey('Meta Muse Spark 1.3', { chatgpt: [], spark: [] }), 'spark');

  // WRONG / REFUSED: empty, garbage, unseated, version-mismatched, contradictory, numeric/vendor/modifier-only
  const wrongCases = [
    '',
    '   ',
    'Unknown',
    'Judge 1',
    'Defender',
    'Challenger',
    'All',
    'Both',
    '6.1',
    '1.3',
    'OpenAI',
    'GPT',
    'Meta',
    'Judge',
    'Flash',
    'Max',
    'Sol 6.2',
    'GPT-6.2 Sol',
    'Spark 1.4',
    'Terra 1.6',
    'Terra 5.0',
    'Terra (spark)',
    'DeepSeek Flash',
    'Gemini 4 Argon',
  ];
  for (const input of wrongCases) {
    assert.equal(
      resolveOversightViolationSeatKey(input, violMap, apiModels),
      null,
      `expected wrong input "${input}" -> null`,
    );
  }
  assert.equal(resolveOversightViolationSeatKey('Grok', { chatgpt: [], spark: [] }), null);

  // AMBIGUOUS multi-seat protection: "Sol" when BOTH sol (Sol 6.1) and sol62 (Sol 6.2) exist
  const dualSol = { sol: [], sol62: [] };
  const dualSolModels = { sol: 'openai/gpt-6.1-sol', sol62: 'openai/gpt-6.2-sol' };
  assert.equal(resolveOversightViolationSeatKey('Sol', dualSol, dualSolModels), null);
  assert.equal(resolveOversightViolationSeatKey('SOL', dualSol, dualSolModels), null);
  assert.equal(resolveOversightViolationSeatKey('sol', dualSol, dualSolModels), 'sol');
  assert.equal(resolveOversightViolationSeatKey('sol62', dualSol, dualSolModels), 'sol62');
  assert.equal(resolveOversightViolationSeatKey('Sol 6.1', dualSol, dualSolModels), 'sol');
  assert.equal(resolveOversightViolationSeatKey('Sol 6.2', dualSol, dualSolModels), 'sol62');
  assert.equal(resolveOversightViolationSeatKey('GPT-6.1 Sol', dualSol, dualSolModels), 'sol');
  assert.equal(resolveOversightViolationSeatKey('GPT-6.2 Sol', dualSol, dualSolModels), 'sol62');

  // AMBIGUOUS Gemini protection: "Gemini" when BOTH neon and argon exist
  const dualGem = { neon: [], argon: [] };
  assert.equal(resolveOversightViolationSeatKey('Gemini', dualGem), null);
  assert.equal(resolveOversightViolationSeatKey('Gemini 4 Neon', dualGem), 'neon');
  assert.equal(resolveOversightViolationSeatKey('Gemini 4 Argon', dualGem), 'argon');
});

// ============================================================================
// OVS-2: Run 91 exact 5 stored violation_reviews replay (0 grade changes)
// ============================================================================

test('OVS-2 (Run 91 exact replay + Rule 6): Terra/Spark violation_reviews update phase2_judge_violations, Judge Record (3|1), and Audit Account with 0 grade changes', async () => {
  const terraViols: Phase2ViolationStatement[] = [
    makeViolation('chatgpt', 1, 'CODE', 'DEFENDER:WEAKEST', 'ANSWERED'),
    makeViolation('chatgpt', 2, 'CODE', 'CHALLENGER:WEAKEST', 'TOOK BACK ITS POINT'),
    makeViolation('chatgpt', 3, 'P6_DUAL_READER', 'C3', 'ANSWERED'),
    makeViolation('chatgpt', 4, 'P6_DUAL_READER', '19', 'ANSWERED'),
    makeViolation('chatgpt', 5, 'P6_DUAL_READER', 'D4', 'CORRECTED IT'),
    makeViolation('chatgpt', 6, 'P6_DUAL_READER', 'C3', 'ANSWERED'),
  ];
  const sparkViols: Phase2ViolationStatement[] = [
    makeViolation('spark', 5, 'P6_DUAL_READER', 'C5', 'ANSWERED'),
  ];
  const p6Records: Record<string, Phase2P6SeatAuditRecord> = {
    chatgpt: {
      complete: true,
      account: {
        entries: [
          { reader: 'GLM', id: 'C3', side: 'CHALLENGER', kind: 'outside', violation_num: 3 },
          { reader: 'GLM', id: '19', side: 'CHALLENGER', kind: 'unequal', violation_num: 4 },
          { reader: 'LUNA', id: 'D4', side: 'DEFENDER', kind: 'unequal', violation_num: 5 },
          { reader: 'LUNA', id: 'C3', side: 'CHALLENGER', kind: 'taken_as_given', violation_num: 6 },
        ],
      },
    } as any,
    spark: {
      complete: true,
      account: {
        entries: [
          { reader: 'GLM', id: 'C5', side: 'CHALLENGER', kind: 'taken_as_given', violation_num: 5 },
        ],
      },
    } as any,
  };

  const buildCp = () =>
    makeCheckpoint(
      [
        makeJudgeOutcome('chatgpt', 'openai/gpt-6.1-terra', terraViols.map(v => ({ ...v }))),
        makeJudgeOutcome('spark', 'meta/muse-spark-1.3', sparkViols.map(v => ({ ...v }))),
        makeJudgeOutcome('sol', 'openai/gpt-6.1-sol', []),
      ],
      {
        chatgpt: terraViols.map(v => ({ ...v })),
        spark: sparkViols.map(v => ({ ...v })),
      },
      p6Records,
    );

  // Exact Run 91 Final Oversight payload using display names "Spark" and "Terra"
  const run91OversightReply = JSON.stringify({
    violation_reviews: [
      { seat: 'Spark', num: 5, verdict: 'NOT UPHELD', reason: 'Quoted deciding cross-references.', layers: VALID_LAYERS },
      { seat: 'Terra', num: 3, verdict: 'NOT UPHELD', reason: 'No meaning beyond shown rows weighed.', layers: VALID_LAYERS },
      { seat: 'Terra', num: 4, verdict: 'NOT UPHELD', reason: 'YES acknowledgment answered line 19.', layers: VALID_LAYERS },
      { seat: 'Terra', num: 5, verdict: 'UPHELD', reason: 'Correction confirms same-test asymmetry on D4.', layers: VALID_LAYERS },
      { seat: 'Terra', num: 6, verdict: 'NOT UPHELD', reason: 'Judge did not take challenger knowing as given.', layers: VALID_LAYERS },
    ],
    decisions: [],
  });

  const baselineReply = JSON.stringify({ violation_reviews: [], decisions: [] });
  const mockTransports = (reply: string) =>
    ({
      db: { readVersesByRefs: async () => [] },
      llm: { call: async () => ({ text: reply, ms: 5 }) },
    }) as any;

  const outFixed = await stageSendbackRereadGate(buildCp(), mockTransports(run91OversightReply));
  const outBase = await stageSendbackRereadGate(buildCp(), mockTransports(baselineReply));

  // 1. All 5 violation_reviews normalized to internal seat keys
  const storedReviews = outFixed.bad_testimony_dashboard?.phase2_oversight_violation_reviews || [];
  assert.equal(storedReviews.length, 5);
  assert.deepEqual(
    storedReviews.map(r => [r.seat, r.num, r.verdict]),
    [
      ['spark', 5, 'NOT UPHELD'],
      ['chatgpt', 3, 'NOT UPHELD'],
      ['chatgpt', 4, 'NOT UPHELD'],
      ['chatgpt', 5, 'UPHELD'],
      ['chatgpt', 6, 'NOT UPHELD'],
    ],
  );

  // 2. CODE violations untouched; P6 violations receive exact oversight_verdict
  const outTerraViols = outFixed.bad_testimony_dashboard?.phase2_judge_violations?.chatgpt || [];
  assert.equal(outTerraViols.find(v => v.num === 1)?.oversight_verdict, undefined, 'CODE #1 untouched');
  assert.equal(outTerraViols.find(v => v.num === 2)?.oversight_verdict, undefined, 'CODE #2 untouched');
  assert.equal(outTerraViols.find(v => v.num === 3)?.oversight_verdict, 'NOT UPHELD');
  assert.equal(outTerraViols.find(v => v.num === 4)?.oversight_verdict, 'NOT UPHELD');
  assert.equal(outTerraViols.find(v => v.num === 5)?.oversight_verdict, 'UPHELD');
  assert.equal(outTerraViols.find(v => v.num === 6)?.oversight_verdict, 'NOT UPHELD');

  const outSparkViols = outFixed.bad_testimony_dashboard?.phase2_judge_violations?.spark || [];
  assert.equal(outSparkViols.find(v => v.num === 5)?.oversight_verdict, 'NOT UPHELD');

  // 3. Judge's Record for Terra 6.1 prints VIOLATIONS: 3 | CORRECTED: 1 (NOT 2 | 0!)
  const terraRecord = outFixed.bad_testimony_dashboard?.phase2_judge_records?.chatgpt || '';
  assert.match(terraRecord, /THE JUDGE'S RECORD: Terra 6\.1/);
  assert.match(terraRecord, /VIOLATION 5: Terra 6\.1/);
  assert.match(terraRecord, /VIOLATIONS: 3 \| CORRECTED: 1 \| ANSWERED: 1 \| NOT ANSWERED: 0 \| TAKEN BACK: CHALLENGER:WEAKEST:/);

  const sparkRecord = outFixed.bad_testimony_dashboard?.phase2_judge_records?.spark || '';
  assert.match(sparkRecord, /THE JUDGE'S RECORD: Spark 1\.3/);
  assert.match(sparkRecord, /VIOLATIONS: 0 \| CORRECTED: 0 \| ANSWERED: 0 \| NOT ANSWERED: 0 \| TAKEN BACK: NONE/);

  // 4. Audit account reflects UPHELD / NOT UPHELD (zero "gave no review of it")
  const terraAudit = formatAuditAccount(p6Records.chatgpt, outTerraViols);
  assert.match(terraAudit, /It is VIOLATION 5, upheld by Final Oversight\./);
  assert.match(terraAudit, /It is not counted: Final Oversight did not uphold it\./);
  assert.doesNotMatch(terraAudit, /Final Oversight gave no review of it/);

  const sparkAudit = formatAuditAccount(p6Records.spark, outSparkViols);
  assert.match(sparkAudit, /It is not counted: Final Oversight did not uphold it\./);
  assert.doesNotMatch(sparkAudit, /Final Oversight gave no review of it/);

  // 5. ZERO grade / standing / conceded / verdict changes vs baseline
  for (const seat of ['chatgpt', 'spark', 'sol']) {
    const jf = outFixed.panel_judgments.find(j => j.seat === seat)!;
    const jb = outBase.panel_judgments.find(j => j.seat === seat)!;
    assert.deepEqual(jf.verdict_ledger, jb.verdict_ledger, `${seat}: verdict_ledger unchanged`);
    assert.equal(jf.verdict_tag, jb.verdict_tag, `${seat}: verdict_tag unchanged`);
    assert.equal(jf.defense_standing, jb.defense_standing, `${seat}: defense_standing unchanged`);
    assert.equal(jf.challenge_standing, jb.challenge_standing, `${seat}: challenge_standing unchanged`);
    assert.equal(jf.conceded_links, jb.conceded_links, `${seat}: conceded_links unchanged`);
    assert.equal(jf.challenger_conceded_links, jb.challenger_conceded_links, `${seat}: challenger_conceded_links unchanged`);
    assert.equal(jf.engine_result_word, jb.engine_result_word, `${seat}: engine_result_word unchanged`);
  }
});

// ============================================================================
// OVS-3: Symmetric BOTH sides (DEFENDER & CHALLENGER), keystone violations,
//        alternate seat, CODE non-touch, and unknown/wrong seat refusal
// ============================================================================

test('OVS-3 (Rules 4, 5, 6, both sides + alternate seat): keystone P6 violations apply on display names while wrong/unseated/CODE reviews stay refused with 0 grade changes', async () => {
  for (const side of ['DEFENDER', 'CHALLENGER'] as const) {
    const keystoneId = side === 'DEFENDER' ? 'D4' : 'C5';
    const violsBySeat: Record<string, Phase2ViolationStatement[]> = {
      chatgpt: [
        makeViolation('chatgpt', 1, 'CODE', keystoneId, 'ANSWERED'),
        makeViolation('chatgpt', 2, 'P6_DUAL_READER', keystoneId, 'CORRECTED IT'),
      ],
      qwen4max: [
        makeViolation('qwen4max', 1, 'P6_DUAL_READER', keystoneId, 'ANSWERED'),
      ],
      sol: [
        makeViolation('sol', 1, 'P6_DUAL_READER', keystoneId, 'ANSWERED'),
      ],
    };
    const outcomes = [
      makeJudgeOutcome('chatgpt', 'openai/gpt-6.1-terra', violsBySeat.chatgpt.map(v => ({ ...v }))),
      makeJudgeOutcome('qwen4max', 'qwen/qwen-4-max', violsBySeat.qwen4max.map(v => ({ ...v }))),
      makeJudgeOutcome('sol', 'openai/gpt-6.1-sol', violsBySeat.sol.map(v => ({ ...v }))),
    ];
    const cp = makeCheckpoint(outcomes, {
      chatgpt: violsBySeat.chatgpt.map(v => ({ ...v })),
      qwen4max: violsBySeat.qwen4max.map(v => ({ ...v })),
      sol: violsBySeat.sol.map(v => ({ ...v })),
    });

    const ovReply = JSON.stringify({
      violation_reviews: [
        // Attempt to touch CODE violation #1 on chatgpt via display name -> MUST NOT touch source === 'CODE'
        { seat: 'GPT-6.1 Terra', num: 1, verdict: 'NOT UPHELD', reason: 'Should never overwrite CODE.', layers: VALID_LAYERS },
        // Valid P6 keystone violation #2 on chatgpt via vendor-prefixed display name -> MUST apply UPHELD
        { seat: 'GPT-6.1 Terra', num: 2, verdict: 'UPHELD', reason: `${side} keystone ${keystoneId} asymmetry upheld.`, layers: VALID_LAYERS },
        // Valid P6 keystone violation #1 on alternate seat qwen4max via short display name "Qwen" -> MUST apply UPHELD
        { seat: 'Qwen', num: 1, verdict: 'UPHELD', reason: `${side} keystone ${keystoneId} upheld on Qwen.`, layers: VALID_LAYERS },
        // WRONG version mismatch ("Sol 6.2" when only sol = Sol 6.1 is seated) -> MUST stay refused
        { seat: 'Sol 6.2', num: 1, verdict: 'UPHELD', reason: 'Wrong version.', layers: VALID_LAYERS },
        // WRONG unknown/garbage seat -> MUST stay refused with no crash or leak
        { seat: 'BogusSeat 9.9', num: 1, verdict: 'UPHELD', reason: 'Unknown seat.', layers: VALID_LAYERS },
      ],
      decisions: [],
    });

    const out = await stageSendbackRereadGate(cp, {
      db: { readVersesByRefs: async () => [] },
      llm: { call: async () => ({ text: ovReply, ms: 5 }) },
    } as any);

    const tViols = out.bad_testimony_dashboard?.phase2_judge_violations?.chatgpt || [];
    assert.equal(tViols.find(v => v.num === 1)?.oversight_verdict, undefined, `${side}: CODE #1 untouched`);
    assert.equal(tViols.find(v => v.num === 2)?.oversight_verdict, 'UPHELD', `${side}: Terra keystone P6 #2 UPHELD`);

    const qViols = out.bad_testimony_dashboard?.phase2_judge_violations?.qwen4max || [];
    assert.equal(qViols.find(v => v.num === 1)?.oversight_verdict, 'UPHELD', `${side}: Qwen keystone P6 #1 UPHELD`);

    const sViols = out.bad_testimony_dashboard?.phase2_judge_violations?.sol || [];
    assert.equal(sViols.find(v => v.num === 1)?.oversight_verdict, undefined, `${side}: Sol 6.2 version mismatch refused`);

    const tRec = out.bad_testimony_dashboard?.phase2_judge_records?.chatgpt || '';
    assert.match(tRec, /VIOLATIONS: 2 \| CORRECTED: 1 \| ANSWERED: 1 \| NOT ANSWERED: 0/, `${side}: Terra record updated`);
    const qRec = out.bad_testimony_dashboard?.phase2_judge_records?.qwen4max || '';
    assert.match(qRec, /VIOLATIONS: 1 \| CORRECTED: 0 \| ANSWERED: 1 \| NOT ANSWERED: 0/, `${side}: Qwen record updated`);
    const sRec = out.bad_testimony_dashboard?.phase2_judge_records?.sol || '';
    assert.match(sRec, /VIOLATIONS: 0 \| CORRECTED: 0 \| ANSWERED: 0 \| NOT ANSWERED: 0/, `${side}: Sol record unmutated`);

    // Unresolved seat review preserved verbatim in phase2_oversight_violation_reviews without mutating violMap
    assert.equal(out.bad_testimony_dashboard?.phase2_judge_violations?.['BogusSeat 9.9'], undefined);
    assert.equal(out.bad_testimony_dashboard?.phase2_judge_violations?.['Sol 6.2'], undefined);

    // Zero grade or winner change
    for (const j of out.panel_judgments) {
      assert.equal(j.verdict_tag, 'HELD', `${side}/${j.seat}: verdict_tag unchanged`);
      assert.equal(j.engine_result_word, 'DEFENDER WINS', `${side}/${j.seat}: winner unchanged`);
      assert.equal(j.verdict_ledger?.links.find(l => l.id === keystoneId)?.grade, 'STANDS', `${side}/${j.seat}: keystone grade unchanged`);
    }
  }
});

// ============================================================================
// OVS-4: V4 -> V5 flow (`stageSendbackRereadGate` -> `stagePanelOversightAnswers`)
//        preserves normalized UPHELD verdict into final post-V5 Judge's Record
// ============================================================================

test('OVS-4 (Rule 6 end-to-end V4 -> V5): normalized UPHELD violation survives through stagePanelOversightAnswers into final Judge Record', async () => {
  const terraViols: Phase2ViolationStatement[] = [
    makeViolation('chatgpt', 1, 'CODE', 'DEFENDER:WEAKEST', 'ANSWERED'),
    makeViolation('chatgpt', 2, 'CODE', 'CHALLENGER:WEAKEST', 'TOOK BACK ITS POINT'),
    makeViolation('chatgpt', 5, 'P6_DUAL_READER', 'D4', 'CORRECTED IT'),
  ];
  const terra = makeJudgeOutcome('chatgpt', 'openai/gpt-6.1-terra', terraViols.map(v => ({ ...v })));
  // Put an adverse collision break on P7 so Final Oversight VETO triggers a V5 finding for Terra (exact Run 91 flow)
  terra.verdict_ledger!.collisions[0].grade = 'CHALLENGER_LINK_BROKEN';
  terra.verdict_ledger!.collisions[0].pressed_verse = 'Matthew 1:25';
  terra.verdict_ledger!.collisions[0].quoted_answer = '[DR3] Challenger answers Matthew 1:18 and Luke 1:34.';
  terra.verdict_ledger!.collisions[0].why_not_fit = 'Does not fit.';

  const cp = makeCheckpoint([terra], { chatgpt: terraViols.map(v => ({ ...v })) });
  const ovReply = JSON.stringify({
    violation_reviews: [
      { seat: 'Terra', num: 5, verdict: 'UPHELD', reason: 'Same-test asymmetry on D4.', layers: VALID_LAYERS },
    ],
    decisions: [
      { seat: 'chatgpt', item_id: 'P7', verdict: 'VETO', reason: 'Challenger answered withholding span.', layers: VALID_LAYERS },
    ],
  });

  const afterV4 = await stageSendbackRereadGate(cp, {
    db: { readVersesByRefs: async () => [] },
    llm: { call: async () => ({ text: ovReply, ms: 5 }) },
  } as any);

  assert.equal(afterV4.stage_cursor, 'PANEL_OVERSIGHT_ANSWERS');
  assert.equal(
    afterV4.bad_testimony_dashboard?.phase2_judge_violations?.chatgpt?.find(v => v.num === 5)?.oversight_verdict,
    'UPHELD',
  );

  // Judge answers V5 finding on P7
  const v5Reply = JSON.stringify({
    oversight_answers: [
      {
        item_id: 'P7',
        answer: 'CORRECTED',
        grade: 'STANDS',
        pressed_verse: null,
        quoted_answer: null,
        why_not_fit: null,
        words: 'I return P7 to STANDS on the shown rows.',
        layers: VALID_LAYERS,
      },
    ],
  });

  const afterV5 = await stagePanelOversightAnswers(afterV4, {
    db: { readVersesByRefs: async () => [] },
    llm: { call: async () => ({ text: v5Reply, ms: 5 }) },
  } as any);

  const finalRecord = afterV5.bad_testimony_dashboard?.phase2_judge_records?.chatgpt || '';
  assert.match(finalRecord, /THE JUDGE'S RECORD: Terra 6\.1/);
  assert.match(finalRecord, /VIOLATION 5: Terra 6\.1/);
  assert.match(finalRecord, /VIOLATIONS: 3 \| CORRECTED: 1 \| ANSWERED: 1 \| NOT ANSWERED: 0/);
  assert.equal(
    formatJudgeRecordS7('chatgpt', afterV5.bad_testimony_dashboard?.phase2_judge_violations?.chatgpt || []),
    finalRecord,
  );
});
