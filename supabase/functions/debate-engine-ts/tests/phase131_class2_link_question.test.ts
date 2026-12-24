import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  class2LinkQuestionEnabled,
  computeLowerLayersShown,
  computePhase2ConcedeCounts,
  formatDeterministicRefusalNote,
  mergeHeldLinkQuestions,
  validateCardsDeterministic,
} from '../core/bad_testimony_dashboard.ts';
import { createInitialCheckpoint } from '../orchestrator/runner.ts';
import {
  stagePhase2ReadingsStep1,
  stagePhase2ReadingsStep2,
} from '../orchestrator/stages_dashboard.ts';
import type { DebateCheckpoint, OrchestratorTransports } from '../orchestrator/types.ts';

const TEST_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(TEST_DIR, '..', '..', '..', '..');

function withEnv(
  vars: Record<string, string | undefined>,
  fn: () => void | Promise<void>,
): Promise<void> {
  const saved: Record<string, string | undefined> = {};
  for (const k of Object.keys(vars)) {
    saved[k] = process.env[k];
    if (vars[k] === undefined) delete process.env[k];
    else process.env[k] = vars[k];
  }
  const restore = () => {
    for (const k of Object.keys(vars)) {
      if (saved[k] === undefined) delete process.env[k];
      else process.env[k] = saved[k];
    }
  };
  try {
    const res = fn();
    if (res && typeof (res as Promise<void>).then === 'function') {
      return (res as Promise<void>).finally(restore);
    }
    restore();
    return Promise.resolve();
  } catch (err) {
    restore();
    throw err;
  }
}

function makeClass2Entry(opts: {
  side: 'DEFENDER' | 'CHALLENGER';
  round: 'CR2' | 'DR2';
  quote: string;
  status_at_close?: 'OPEN' | 'CURED';
  curing_quote?: string | null;
  reason?: string;
  establishment?: string;
}) {
  return {
    run: 'test-p131',
    side: opts.side,
    round: opts.round,
    quote: opts.quote,
    class: 'CLASS 2',
    opened_round: opts.round,
    status_at_close: opts.status_at_close ?? 'OPEN',
    curing_quote: opts.curing_quote ?? null,
    card: {
      l1_verse: 'Luke 1:32 "give unto him the throne of his father David"',
      l2_lexicon: {
        strong: 'G3962',
        served_gloss_check: 'NOT_AT_ISSUE',
        served_gloss_snippet: null,
      },
      l3_support: 'Romans 1:3, Matthew 1:16',
      l4_footing: {
        tagged_l4: true,
        lower_layers_shown: 2,
        presupposes_final_answer: false,
        disputed_ground_used: null,
      },
      establishment: opts.establishment ?? 'Fact relied on is not stated in quoted rows.',
    },
    reason: opts.reason ?? 'Relies on unstated fact.',
  };
}

function loadStoredCheckpoint(tsDir: string): DebateCheckpoint {
  const raw = JSON.parse(
    fs.readFileSync(path.join(REPO_ROOT, 'inputs', tsDir, 'checkpoint.json'), 'utf8'),
  );
  const first = Array.isArray(raw) ? raw[0] : raw;
  return (first?.checkpoint || first?.state || first) as DebateCheckpoint;
}

const DEFENDER_BLOCK_WITH_PLAIN_TAIL = [
  'LINK 1: Davidic line claim',
  '[L1] Luke 1:32 "And the Lord God shall give unto him the throne of his father David:"',
  '[L2] pater (G3962) means father or ancestor in the KJV lexicon.',
  '[L3] Romans 1:3 "made of the seed of David according to the flesh"',
  '[L4] Therefore the throne promise passes along the royal household.',
  '',
  'Kinship through one branch can stand with descent from David through another.',
].join('\n');

const CHALLENGER_BLOCK_WITH_HR_AND_HEADING = [
  'LINK 1: Reckoning claim',
  '[L1] Numbers 1:18 "they declared their pedigrees after their families, by the house of their fathers."',
  '[L2] bayith (H1004) means house or family lineage in the KJV lexicon.',
  '[L3] Matthew 1:16 "And Jacob begat Joseph the husband of Mary"',
  '[L4] Therefore pedigree runs through the named father of the house.',
  '---',
  'Unmarked plain line after horizontal rule must stay outside the inference block.',
  '**Closing Remark**',
  'Unmarked plain line after bold heading must stay outside the inference block.',
].join('\n');

const MULTILINE_NUMBERED_L4_BLOCK = [
  'LINK 2: Multi-line L4 inference',
  '[L1] Matthew 1:16 "And Jacob begat Joseph the husband of Mary, of whom was born Jesus, who is called Christ."',
  '[L2] gennao (G1080) appears active 39 times and passive once at Matthew 1:16.',
  '[L3] Romans 1:3 "made of the seed of David according to the flesh"',
  '**[L4]**',
  '1. The legal title passes publicly through the husband who receives the child.',
  '2. The line to David is complete when Mary descends from David.',
  '',
  'Plain trailing comment below blank line.',
].join('\n');

const SINGLE_LOWER_LAYER_L4_BLOCK = [
  'LINK 3: One lower layer only',
  '[L1] Luke 1:36 "And, behold, thy cousin Elisabeth, she hath also conceived a son in her old age"',
  '[L4] Therefore Mary belonged to the tribe of Judah through another parent.',
].join('\n');

test('P131-1: 7(e) stops [L4] at blank line, horizontal rule, and headings while preserving multi-line [L4] blocks', () => {
  const plainTailAudit = computeLowerLayersShown(
    DEFENDER_BLOCK_WITH_PLAIN_TAIL,
    'Kinship through one branch can stand with descent from David through another.',
  );
  assert.equal(plainTailAudit.computed_lower_layers, 3);
  assert.equal(plainTailAudit.block_has_l4, true);
  assert.equal(plainTailAudit.quote_in_l4_text, false);

  const insideL4Audit = computeLowerLayersShown(
    DEFENDER_BLOCK_WITH_PLAIN_TAIL,
    'Therefore the throne promise passes along the royal household.',
  );
  assert.equal(insideL4Audit.computed_lower_layers, 3);
  assert.equal(insideL4Audit.quote_in_l4_text, true);

  const afterHrAudit = computeLowerLayersShown(
    CHALLENGER_BLOCK_WITH_HR_AND_HEADING,
    'Unmarked plain line after horizontal rule must stay outside the inference block.',
  );
  assert.equal(afterHrAudit.quote_in_l4_text, false);

  const afterBoldAudit = computeLowerLayersShown(
    CHALLENGER_BLOCK_WITH_HR_AND_HEADING,
    'Unmarked plain line after bold heading must stay outside the inference block.',
  );
  assert.equal(afterBoldAudit.quote_in_l4_text, false);

  const multiLineInside = computeLowerLayersShown(
    MULTILINE_NUMBERED_L4_BLOCK,
    'The line to David is complete when Mary descends from David.',
  );
  assert.equal(multiLineInside.computed_lower_layers, 3);
  assert.equal(multiLineInside.quote_in_l4_text, true);

  const multiLineOutside = computeLowerLayersShown(
    MULTILINE_NUMBERED_L4_BLOCK,
    'Plain trailing comment below blank line.',
  );
  assert.equal(multiLineOutside.computed_lower_layers, 3);
  assert.equal(multiLineOutside.quote_in_l4_text, false);
});

test('P131-2: 7(a) switch OFF preserves exact live CLASS2_MARKED_L4_INF_GE2_LAYERS rejection', async () => {
  await withEnv({ CLASS2_LINK_QUESTION_ENABLED: undefined }, () => {
    assert.equal(class2LinkQuestionEnabled(), false);
    assert.equal(class2LinkQuestionEnabled({ CLASS2_LINK_QUESTION_ENABLED: 'false' }), false);
    assert.equal(class2LinkQuestionEnabled({ CLASS2_LINK_QUESTION_ENABLED: 'true' }), true);

    const rounds = {
      CR2: DEFENDER_BLOCK_WITH_PLAIN_TAIL,
      DR2: CHALLENGER_BLOCK_WITH_HR_AND_HEADING,
    };
    const res = validateCardsDeterministic(
      [
        makeClass2Entry({
          side: 'DEFENDER',
          round: 'CR2',
          quote: 'Therefore the throne promise passes along the royal household.',
        }),
        makeClass2Entry({
          side: 'DEFENDER',
          round: 'CR2',
          quote: 'Kinship through one branch can stand with descent from David through another.',
        }),
      ],
      rounds,
      new Map(),
    );
    assert.equal(res.held_link_question_count, 0);
    assert.equal(res.held_link_questions.length, 0);
    assert.equal(res.rejected_count, 1);
    assert.equal(res.rejected[0].reject_code, 'CLASS2_MARKED_L4_INF_GE2_LAYERS');
    assert.equal(res.kept_count, 1);
    assert.equal(
      res.kept[0].quote,
      'Kinship through one branch can stand with descent from David through another.',
    );
    const refusalNote = formatDeterministicRefusalNote(2, 'P1 admin', res);
    assert.ok(refusalNote && refusalNote.includes('CLASS2_MARKED_L4_INF_GE2_LAYERS (1)'));
  });
});

test('P131-3: 7(a) switch ON holds Class 2 two-layer [L4] blocks symmetrically as counts=0 held link questions while keeping non-L4 and other rejections intact', async () => {
  await withEnv({ CLASS2_LINK_QUESTION_ENABLED: 'true' }, () => {
    const rounds = {
      CR2: [
        DEFENDER_BLOCK_WITH_PLAIN_TAIL,
        '',
        SINGLE_LOWER_LAYER_L4_BLOCK,
        '',
        'LINK 4: Canon count inside L4',
        '[L1] Acts 6:1 "there arose a murmuring of the Grecians against the Hebrews"',
        '[L2] Hellenistes (G1675) occurs in the New Testament.',
        '[L3] Acts 9:29 "and disputed against the Grecians"',
        '[L4] Therefore 3 of 3 canon verses use Grecians for G1675.',
      ].join('\n'),
      DR2: CHALLENGER_BLOCK_WITH_HR_AND_HEADING,
    };

    const entries = [
      // 0: DEFENDER Class 2 inside [L4] with 3 lower layers -> HELD_LINK_QUESTION (counts 0)
      makeClass2Entry({
        side: 'DEFENDER',
        round: 'CR2',
        quote: 'Therefore the throne promise passes along the royal household.',
      }),
      // 1: CHALLENGER Class 2 inside [L4] with 3 lower layers -> HELD_LINK_QUESTION (counts 0)
      makeClass2Entry({
        side: 'CHALLENGER',
        round: 'DR2',
        quote: 'Therefore pedigree runs through the named father of the house.',
      }),
      // 2: DEFENDER plain line below [L4] -> KEPT via 7(e)
      makeClass2Entry({
        side: 'DEFENDER',
        round: 'CR2',
        quote: 'Kinship through one branch can stand with descent from David through another.',
      }),
      // 3: DEFENDER Class 2 inside [L4] with only 1 lower layer -> KEPT (not held!)
      makeClass2Entry({
        side: 'DEFENDER',
        round: 'CR2',
        quote: 'Therefore Mary belonged to the tribe of Judah through another parent.',
      }),
      // 4: DEFENDER canon count inside [L4] -> REJECTED as CLASS2_CANON_COUNT_TO_CODE (never held!)
      makeClass2Entry({
        side: 'DEFENDER',
        round: 'CR2',
        quote: 'Therefore 3 of 3 canon verses use Grecians for G1675.',
        reason: 'Canon count distribution is not enumerated across all 3 canon verses.',
        establishment: 'Distribution count across all 3 canon verses not quoted in full.',
      }),
      // 5: DEFENDER CURED without valid curing_quote inside [L4] -> REJECTED as CURED_WITHOUT_VALID_CURING_QUOTE
      makeClass2Entry({
        side: 'DEFENDER',
        round: 'CR2',
        quote: 'Therefore the throne promise passes along the royal household.',
        status_at_close: 'CURED',
        curing_quote: null,
      }),
    ];

    const res = validateCardsDeterministic(entries, rounds, new Map());
    assert.equal(res.raised_count, 6);
    assert.equal(res.held_link_question_count, 2);
    assert.equal(res.held_link_questions.length, 2);
    assert.equal(res.kept_count, 2);
    assert.equal(res.rejected_count, 2);

    // Symmetric DEFENDER + CHALLENGER held link questions, counts: 0, full enclosing_block
    assert.deepEqual(
      res.held_link_questions.map(h => ({
        side: h.entry.side,
        round: h.entry.round,
        hold_code: h.hold_code,
        counts: h.counts,
      })),
      [
        {
          side: 'DEFENDER',
          round: 'CR2',
          hold_code: 'CLASS2_HELD_LINK_QUESTION',
          counts: 0,
        },
        {
          side: 'CHALLENGER',
          round: 'DR2',
          hold_code: 'CLASS2_HELD_LINK_QUESTION',
          counts: 0,
        },
      ],
    );
    for (const h of res.held_link_questions) {
      assert.ok(h.enclosing_block.includes('[L1]'));
      assert.ok(h.enclosing_block.includes('[L4]'));
      assert.equal(h.counts, 0);
    }

    // Rejected codes contain NO CLASS2_MARKED_L4_INF_GE2_LAYERS
    const rejCodes = res.rejected.map(r => r.reject_code).sort();
    assert.deepEqual(rejCodes, [
      'CLASS2_CANON_COUNT_TO_CODE',
      'CURED_WITHOUT_VALID_CURING_QUOTE',
    ]);
    const refNote = formatDeterministicRefusalNote(2, 'P1 admin', res);
    assert.ok(refNote && !refNote.includes('CLASS2_MARKED_L4_INF_GE2_LAYERS'));
  });
});

test('P131-4: stagePhase2ReadingsStep1/Step2 persists class2_held_link_questions when switch ON with 0 impact on phase2_ledger or concedes, and stays undefined when switch OFF', async () => {
  const buildCp = (): DebateCheckpoint => {
    const base = createInitialCheckpoint({
      run_token: 'p131-stage-test',
      topic: 'Did Jesus have a biological human father?',
      bad_testimony_dashboard: {
        enabled: true,
        partAEnabled: true,
        partBEnabled: true,
        readingsEnabled: true,
        concedeByCountEnabled: true,
      },
    });
    return {
      ...base,
      rounds: {
        CR1: 'DEFENDER R1 opening.',
        DR1: 'CHALLENGER R1 opening.',
        CR2: DEFENDER_BLOCK_WITH_PLAIN_TAIL,
        DR2: CHALLENGER_BLOCK_WITH_HR_AND_HEADING,
      },
      debate_lexicon_sheet: 'G3962 pater: father\nH1004 bayith: house',
      reader_posture_exchanges: {
        btd_admin: { accepted: true, raw_reply: 'I ACCEPT', system_prompt: '', user_prompt: '' },
        btd_backup: { accepted: true, raw_reply: 'I ACCEPT', system_prompt: '', user_prompt: '' },
      },
    };
  };

  const p1ReplyJson = JSON.stringify({
    entries: [
      makeClass2Entry({
        side: 'DEFENDER',
        round: 'CR2',
        quote: 'Therefore the throne promise passes along the royal household.',
      }),
      makeClass2Entry({
        side: 'CHALLENGER',
        round: 'DR2',
        quote: 'Therefore pedigree runs through the named father of the house.',
      }),
    ],
  });

  const makeMockTransports = (): OrchestratorTransports => ({
    llm: {
      call: async () => ({
        ok: true,
        text: p1ReplyJson,
        finish_reason: 'stop',
        prompt_tokens: 100,
        completion_tokens: 50,
        call_cost: {
          stage: 'mock',
          model: 'mock',
          prompt_tokens: 100,
          completion_tokens: 50,
          cost_usd: 0,
        },
      }),
    },
  });

  const runRound2Reading = async (initial: DebateCheckpoint): Promise<DebateCheckpoint> => {
    const transports = makeMockTransports();
    let cur = await stagePhase2ReadingsStep1(initial, transports, 2, []);
    while (cur.stage_cursor === 'PHASE2_READINGS_R2_STEP1') {
      cur = await stagePhase2ReadingsStep1(cur, transports, 2, []);
    }
    cur = await stagePhase2ReadingsStep2(cur, transports, 2);
    while (cur.stage_cursor === 'PHASE2_READINGS_R2_STEP2') {
      cur = await stagePhase2ReadingsStep2(cur, transports, 2);
    }
    return cur;
  };

  // Switch OFF: class2_held_link_questions omitted; both rejected under CLASS2_MARKED_L4_INF_GE2_LAYERS
  await withEnv(
    {
      CLASS2_LINK_QUESTION_ENABLED: 'false',
      READERS_ENFORCERS_LAYERS_RULE_ENABLED: 'false',
      LEFT_OUT_LAYERS_CONSEQUENCE_ENABLED: 'false',
    },
    async () => {
      const s2 = await runRound2Reading(buildCp());
      const dash = s2.bad_testimony_dashboard!;
      assert.equal(dash.class2_held_link_questions, undefined);
      assert.equal((dash.phase2_ledger || []).length, 0);
      assert.equal(dash.admin_step1_validation?.rejected_count, 2);
      assert.equal(dash.admin_step1_validation?.held_link_question_count, 0);
    },
  );

  // Switch ON: class2_held_link_questions persisted (4 tagged entries: 2 GLM + 2 LUNA), 0 ledger entries, 0 concedes
  await withEnv(
    {
      CLASS2_LINK_QUESTION_ENABLED: 'true',
      READERS_ENFORCERS_LAYERS_RULE_ENABLED: 'false',
      LEFT_OUT_LAYERS_CONSEQUENCE_ENABLED: 'false',
    },
    async () => {
      const s2 = await runRound2Reading(buildCp());
      const dash = s2.bad_testimony_dashboard!;
      assert.equal(dash.admin_step1_validation?.rejected_count, 0);
      assert.equal(dash.admin_step1_validation?.held_link_question_count, 2);
      assert.equal(dash.backup_step1_validation?.held_link_question_count, 2);
      assert.ok(Array.isArray(dash.class2_held_link_questions));
      assert.equal(dash.class2_held_link_questions!.length, 4);
      assert.ok(dash.class2_held_link_questions!.every(h => h.counts === 0 && h.after_round === 2));
      assert.equal((dash.phase2_ledger || []).length, 0);
      const counts = computePhase2ConcedeCounts(dash.phase2_ledger || [], [], {
        concedeByCountEnabled: true,
        order7KeystoneConcedeEnabled: false,
      });
      assert.equal(counts.counts_by_side.DEFENDER, 0);
      assert.equal(counts.counts_by_side.CHALLENGER, 0);
      assert.equal(counts.entered_conceded_links.length, 0);

      // Dedup check via mergeHeldLinkQuestions
      const mergedAgain = mergeHeldLinkQuestions(
        dash.class2_held_link_questions,
        dash.class2_held_link_questions!,
      );
      assert.equal(mergedAgain.length, 4);
    },
  );
});

test('P131-5: Real stored Run 70, Run 73, and Run 74 round texts classify plain-line tails outside [L4] and multi-line [L4] inside [L4]', () => {
  const cp70 = loadStoredCheckpoint('ts70');
  const cp73 = loadStoredCheckpoint('ts73');
  const cp74 = loadStoredCheckpoint('ts74');

  const r73Audit = computeLowerLayersShown(
    String(cp73.rounds?.DR2 || ''),
    'As for Elisabeth being of Aaron, kin cross tribes.',
  );
  assert.equal(r73Audit.block_found, true);
  assert.equal(r73Audit.quote_in_l4_text, false);

  const r74Audit = computeLowerLayersShown(
    String(cp74.rounds?.CR2 || ''),
    'Kinship through one branch can stand with descent from David through another.',
  );
  assert.equal(r74Audit.block_found, true);
  assert.equal(r74Audit.quote_in_l4_text, false);

  const r70Audit = computeLowerLayersShown(
    String(cp70.rounds?.CR2 || ''),
    "The line to David is complete when Mary's flesh descends from David.",
  );
  assert.equal(r70Audit.block_found, true);
  assert.equal(r70Audit.computed_lower_layers >= 2, true);
  assert.equal(r70Audit.quote_in_l4_text, true);
});

test('P131-6 (WALL-18060 F1): Plain prose below an ended [L4] block mentioning [L2]/[L3] inline does NOT reopen [L2] or [L3]', () => {
  const roundWithInlineTagsAfterL4 = [
    'LINK 1: Only one lower layer laid.',
    '[L1] Luke 1:34 "Then said Mary unto the angel, How shall this be, seeing I know not a man?"',
    '[L4] Therefore Mary had no human husband at conception.',
    '',
    'Note: the other side cites [L2] sperma (G4690) and [L3] Romans 1:3 in its reply below.',
    'This plain sentence below the block should stay outside every layer bucket.',
  ].join('\n');

  const auditOnL4 = computeLowerLayersShown(
    roundWithInlineTagsAfterL4,
    'Therefore Mary had no human husband at conception.',
  );
  assert.equal(auditOnL4.block_found, true);
  assert.equal(auditOnL4.has_l1, true);
  assert.equal(auditOnL4.has_l2, false, 'Inline [L2] in prose after ended [L4] must NOT reopen [L2]');
  assert.equal(auditOnL4.has_l3, false, 'Inline [L3] in prose after ended [L4] must NOT reopen [L3]');
  assert.equal(auditOnL4.computed_lower_layers, 1);
  assert.equal(auditOnL4.quote_in_l4_text, true);

  const auditOnPlainTail = computeLowerLayersShown(
    roundWithInlineTagsAfterL4,
    'This plain sentence below the block should stay outside every layer bucket.',
  );
  assert.equal(auditOnPlainTail.quote_in_l4_text, false);
  assert.equal(auditOnPlainTail.has_l2, false);
  assert.equal(auditOnPlainTail.has_l3, false);

  // A genuine start-of-line [L3] after an ended [L4] still works as before
  const roundWithLineStartL3 = [
    'LINK 2: Start-of-line layer marker.',
    '[L1] Luke 1:34 "Then said Mary unto the angel, How shall this be, seeing I know not a man?"',
    '[L4] Therefore Mary spoke of her present state.',
    '',
    '[L3] Matthew 1:20 "Joseph, thou son of David, fear not to take unto thee Mary thy wife:"',
  ].join('\n');
  const auditLineStart = computeLowerLayersShown(
    roundWithLineStartL3,
    'Therefore Mary spoke of her present state.',
  );
  assert.equal(auditLineStart.has_l3, true, 'Start-of-line [L3] still opens [L3]');
  assert.equal(auditLineStart.computed_lower_layers, 2);
});

test('P131-7 (WALL-18060 limit a): [L2] NOT LAID sentinel (alone or with trailing prose) never counts as a shown lower layer', () => {
  const cases = [
    '[L2] NOT LAID, no word of the original is given',
    '[L2] NOT LAID -- no Greek or Hebrew word at issue here',
    '[L2] NOT LAID (no source-language word laid)',
    '[L2] NOT LAID no word of the original is given',
    '[L2] No lexical point at issue.',
  ];
  for (const l2Line of cases) {
    const roundText = [
      'LINK 1: Single lower layer plus NOT LAID.',
      '[L1] Luke 1:34 "Then said Mary unto the angel, How shall this be, seeing I know not a man?"',
      l2Line,
      '[L4] Therefore Mary belongs to Judah through another line.',
    ].join('\n');
    const audit = computeLowerLayersShown(
      roundText,
      'Therefore Mary belongs to Judah through another line.',
    );
    assert.equal(audit.has_l1, true);
    assert.equal(audit.has_l2, false, `Sentinel "${l2Line}" must NOT count as has_l2=true`);
    assert.equal(audit.has_l3, false);
    assert.equal(audit.computed_lower_layers, 1);
  }

  // Genuine [L2] lexical entry still counts as has_l2=true
  const genuineRound = [
    'LINK 2: Real L2 entry.',
    '[L1] Luke 1:34 "Then said Mary unto the angel, How shall this be, seeing I know not a man?"',
    '[L2] ginosko (G1097) present active indicative denotes present state.',
    '[L4] Therefore Mary spoke of her state at that moment.',
  ].join('\n');
  const genuineAudit = computeLowerLayersShown(
    genuineRound,
    'Therefore Mary spoke of her state at that moment.',
  );
  assert.equal(genuineAudit.has_l2, true);
  assert.equal(genuineAudit.computed_lower_layers, 2);
});
