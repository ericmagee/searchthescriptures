import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  buildDashboardLexiconSheet,
  buildWordFormLinesFromOriginalWords,
  compareWordFormLines,
  circularClass1Rule,
  CIRCULAR_STEP_D5_CLASS2_3B_I,
  CIRCULAR_STEP_D5_CLASS2_3B_II,
  CIRCULAR_STEP_D5_P1_LINK_STEPS_RULE,
  CIRCULAR_STEP_D5_P2_CHECK_D,
  CIRCULAR_STEP_D5_WORD_FORMS_RULE,
  circularStepDraft5Enabled,
  extractWordFormTargets,
  parsePhase2LinkSteps,
  PENDING_APPROVAL_BAD_TESTIMONY_PROMPTS,
  renderBadTestimonyDashboardTranscriptSection,
  resolveBadTestimonyDashboardConfig,
  resolveBadTestimonyPrompts,
} from '../core/bad_testimony_dashboard.ts';
import { CIRCULAR_D3_P2_CHECK_D, circularDraft3Enabled } from '../core/circular_draft3.ts';
import { applyReadersLayersRule } from '../core/readers_layers_rule.ts';
import {
  resolveDashboardLexiconSheet,
  stagePhase2ReadingsStep1,
  stagePhase2ReadingsStep2,
} from '../orchestrator/stages_dashboard.ts';
import type { DebateCheckpoint, OrchestratorTransports } from '../orchestrator/types.ts';

// These cases hold the test of a circular line as it stands without the three checks and the declared act (phase159 and phase335 hold those).
for (const k of ['CIRCULAR_THREE_CHECKS_ENABLED', 'DECLARED_ACT_ENABLED']) process.env[k] = '';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '../../../..');

function withEnv<T>(vars: Record<string, string | undefined>, fn: () => T): T {
  const prev: Record<string, string | undefined> = {};
  for (const k of Object.keys(vars)) {
    prev[k] = process.env[k];
    if (vars[k] === undefined) delete process.env[k];
    else process.env[k] = vars[k];
  }
  try {
    return fn();
  } finally {
    for (const k of Object.keys(vars)) {
      if (prev[k] === undefined) delete process.env[k];
      else process.env[k] = prev[k];
    }
  }
}

async function withEnvAsync<T>(vars: Record<string, string | undefined>, fn: () => Promise<T>): Promise<T> {
  const prev: Record<string, string | undefined> = {};
  for (const k of Object.keys(vars)) {
    prev[k] = process.env[k];
    if (vars[k] === undefined) delete process.env[k];
    else process.env[k] = vars[k];
  }
  try {
    return await fn();
  } finally {
    for (const k of Object.keys(vars)) {
      if (prev[k] === undefined) delete process.env[k];
      else process.env[k] = prev[k];
    }
  }
}

function makeMinimalCheckpoint(rounds: Record<string, string>): DebateCheckpoint {
  return {
    run_token: 'ODV1-test-d5',
    stage_cursor: 'PHASE2_R2_STEP1',
    request: {
      topic: 'Did Christ have a biological human father?',
      bad_testimony_dashboard: {
        enabled: true,
        partAEnabled: true,
        partBEnabled: true,
        readingsEnabled: true,
      },
    },
    rounds,
    l2_sheets: {
      CR1: 'G4905 synerchomai: to convene, come together',
    },
    call_costs: [],
  } as unknown as DebateCheckpoint;
}

test('P137-1: Switch OFF guarantees 0-byte invariance across P1/P2/P3 prompts and lexicon sheet', async () => {
  await withEnvAsync({ CIRCULAR_STEP_DRAFT5_ENABLED: undefined }, async () => {
    assert.equal(circularStepDraft5Enabled(), false);
    const cfg = resolveBadTestimonyDashboardConfig({ enabled: true, readingsEnabled: true });
    const { prompts } = resolveBadTestimonyPrompts(cfg);
    assert.equal(prompts.step1SystemPrompt, PENDING_APPROVAL_BAD_TESTIMONY_PROMPTS.step1SystemPrompt);
    assert.equal(prompts.backupAuditSystemPrompt, PENDING_APPROVAL_BAD_TESTIMONY_PROMPTS.backupAuditSystemPrompt);
    assert.equal(prompts.adminSendBackSystemPrompt, PENDING_APPROVAL_BAD_TESTIMONY_PROMPTS.adminSendBackSystemPrompt);

    let readOwCalls = 0;
    const cp = makeMinimalCheckpoint({
      CR1: '[L1] Matthew 1:18 "before they came together"\n[L2] Matthew 1:18 synerchomai (G4905): "come together".',
      DR1: '[L1] Luke 1:34 "seeing I know not a man"\n[L2] Luke 1:34 ginosko (G1097): "to know".',
    });
    const cpWithStaleWf = {
      ...cp,
      bad_testimony_dashboard: { word_form_lines: ['Matthew 1:18 G4905: verb, second aorist, active, infinitive (V-2AAN)'] },
    } as unknown as DebateCheckpoint;
    const lexOff = buildDashboardLexiconSheet(cpWithStaleWf);
    assert.equal(lexOff.text.includes('WORD FORMS FROM original_words'), false);
    assert.equal(lexOff.wordFormLines, undefined);

    const resOff = await resolveDashboardLexiconSheet(cp, {
      db: {
        readOriginalWords: async () => {
          readOwCalls++;
          return [];
        },
      },
    } as unknown as OrchestratorTransports);
    assert.equal(readOwCalls, 0, 'Switch OFF must make 0 extra original_words calls when no unnumbered L2');
    assert.deepEqual(resOff.wordFormLines, []);
  });
});

test('P137-2: Switch ON injects verbatim 97926f155 s2/s3/s3A/s3B/s4 with 0 applyReadersLayersRule anchor warnings', () => {
  withEnv({ CIRCULAR_STEP_DRAFT5_ENABLED: 'true', READERS_ENFORCERS_LAYERS_RULE_ENABLED: 'true' }, () => {
    assert.equal(circularStepDraft5Enabled(), true);
    const cfg = resolveBadTestimonyDashboardConfig({ enabled: true, readingsEnabled: true });
    const { prompts } = resolveBadTestimonyPrompts(cfg);

    for (const [label, text] of [
      ['P1', prompts.step1SystemPrompt],
      ['P2', prompts.backupAuditSystemPrompt],
      ['P3', prompts.adminSendBackSystemPrompt],
    ] as const) {
      assert.ok(text.includes(circularClass1Rule()), `${label} must carry verbatim 97926f155 s2 CLASS 1`);
      assert.equal(
        text.includes("unless the block uses that person's thought itself as proof of that side's answer"),
        false,
        `${label} must NOT carry cut Draft 4 thought-exception clause`,
      );
      assert.ok(text.includes(CIRCULAR_STEP_D5_WORD_FORMS_RULE), `${label} must carry verbatim 97926f155 s3A WORD FORMS`);
      assert.ok(text.includes(CIRCULAR_STEP_D5_CLASS2_3B_I), `${label} must carry verbatim 97926f155 s3B(i)`);
      assert.ok(text.includes(CIRCULAR_STEP_D5_CLASS2_3B_II), `${label} must carry verbatim 97926f155 s3B(ii)`);

      const warnings: string[] = [];
      const layered = applyReadersLayersRule(text, label, undefined, warnings);
      assert.deepEqual(warnings, [], `${label} must produce 0 anchor warnings under READERS_ENFORCERS_LAYERS_RULE_ENABLED=true`);
      assert.ok(layered.includes('LAYERS ON EVERY DECISION:'), `${label} must still receive layers rule cleanly`);
    }

    const checkD = circularDraft3Enabled() ? CIRCULAR_D3_P2_CHECK_D : CIRCULAR_STEP_D5_P2_CHECK_D;
    assert.ok(prompts.backupAuditSystemPrompt.includes(checkD), 'P2 must carry verbatim s3 check (d)');
    assert.equal(prompts.step1SystemPrompt.includes(checkD), false, 'P1 must not carry P2 check (d)');
    assert.equal(prompts.adminSendBackSystemPrompt.includes(checkD), false, 'P3 must not carry P2 check (d)');

    // Draft 3 asks one question of the reason and has no list of link steps.
    const listed = !circularDraft3Enabled();
    assert.equal(prompts.step1SystemPrompt.includes(CIRCULAR_STEP_D5_P1_LINK_STEPS_RULE), listed, 'P1 must carry verbatim s4 link_steps rule');
    assert.equal(prompts.step1SystemPrompt.includes('"link_steps":[{"side":"DEFENDER|CHALLENGER"'), listed, 'P1 schema must include link_steps');
    assert.equal(prompts.backupAuditSystemPrompt.includes(CIRCULAR_STEP_D5_P1_LINK_STEPS_RULE), false);
    assert.equal(prompts.adminSendBackSystemPrompt.includes(CIRCULAR_STEP_D5_P1_LINK_STEPS_RULE), false);
  });
});

test('P137-3: s3A word-form extraction, decoding (Greek verb + Hebrew noun), and outside-40k-cap sheet appending on BOTH sides', async () => {
  await withEnvAsync({ CIRCULAR_STEP_DRAFT5_ENABLED: 'true' }, async () => {
    const rounds: Record<string, string> = {
      CR1: [
        '[L1] Matthew 1:18 "before they came together"',
        '[L2] Matthew 1:18 synerchomai (G4905): "come together".',
        '[L2] Matthew 1:18 "came together" is the aorist infinitive, the form at Acts 11:12 and Acts 21:22.',
        '[L1] 1 Corinthians 7:5 "and come together again"',
        '[L2] 1 Corinthians 7:5 synerchomai (G4905). Its form here is the form of 1 Corinthians 11:34 and 14:26.',
      ].join('\n'),
      DR1: [
        '[L1] Genesis 35:11 "kings shall come out of thy loins"',
        '[L2] Genesis 35:11 loins (H2504).',
        '[L1] Luke 1:34 "seeing I know not a man"',
        '[L2] Luke 1:34 ginosko (G1097): present active indicative.',
      ].join('\n'),
    };

    const targets = extractWordFormTargets(rounds, 2);
    const pairKeys = new Set(targets.pairs.map(p => `${p.ref.key}|${p.strongs_number}`));
    assert.ok(pairKeys.has('Matthew 1:18|G4905'));
    assert.ok(pairKeys.has('Acts 11:12|G4905'), 'Same-block follow-up [L2] line must inherit G4905 for Acts 11:12');
    assert.ok(pairKeys.has('Acts 21:22|G4905'), 'Same-block follow-up [L2] line must inherit G4905 for Acts 21:22');
    assert.ok(pairKeys.has('1 Corinthians 7:5|G4905'));
    assert.ok(pairKeys.has('1 Corinthians 11:34|G4905'));
    assert.ok(pairKeys.has('1 Corinthians 14:26|G4905'), 'Inherited-book comparison ref 14:26 must resolve to 1 Corinthians 14:26');
    assert.ok(pairKeys.has('Genesis 35:11|H2504'), 'Challenger Hebrew word must be extracted symmetrically');
    assert.ok(pairKeys.has('Luke 1:34|G1097'), 'Challenger Greek word must be extracted symmetrically');

    const owRows = [
      { book: 'Matthew', chapter: 1, verse: 18, strongs_number: 'G4905', morph: 'V-2AAN tvm=1' },
      { book: 'Acts', chapter: 11, verse: 12, strongs_number: 'G4905', morph: 'V-2AAN' },
      { book: '1 Corinthians', chapter: 14, verse: 26, strongs_number: 'G4905', morph: 'V-PNS-2P' },
      { book: 'Genesis', chapter: 35, verse: 11, strongs_number: 'H2504', morph: 'HR/Ncmdc/Sp2ms dstrong=H2504 hw=#17' },
      { book: 'Luke', chapter: 1, verse: 34, strongs_number: 'G1097', morph: 'V-PAI-1S' },
    ];
    const wfLines = buildWordFormLinesFromOriginalWords(targets.pairs, owRows);
    assert.ok(
      wfLines.includes('Matthew 1:18 G4905: verb, second aorist, active, infinitive (V-2AAN)'),
      `Expected exact 97926f155 s3A example line, got: ${JSON.stringify(wfLines)}`,
    );
    assert.ok(wfLines.some(l => l.startsWith('Acts 11:12 G4905: verb, second aorist, active, infinitive (V-2AAN)')));
    assert.ok(wfLines.some(l => l.startsWith('1 Corinthians 14:26 G4905:')));
    assert.ok(wfLines.some(l => l.startsWith('Genesis 35:11 H2504:') && l.includes('noun') && l.includes('dual')));
    assert.ok(wfLines.some(l => l.startsWith('Luke 1:34 G1097: verb, present, active, indicative, first person, singular (V-PAI-1S)')));

    let owReadCount = 0;
    const cp = makeMinimalCheckpoint(rounds);
    const resolved = await resolveDashboardLexiconSheet(
      cp,
      {
        db: {
          readOriginalWords: async () => {
            owReadCount++;
            return owRows;
          },
          readKjvWordMap: async () => [],
          readLexiconWords: async () => [],
        },
      } as unknown as OrchestratorTransports,
      2,
    );
    assert.equal(owReadCount, 1, 'Must fetch original_words in a single batched DB call');
    assert.equal(resolved.wordFormLines.length, 5);
    assert.ok(resolved.lex.text.includes('[L2] WORD FORMS FROM original_words (outside 40,000-char round sheet cap):'));
    assert.ok(resolved.lex.text.includes('Matthew 1:18 G4905: verb, second aorist, active, infinitive (V-2AAN)'));
  });
});

test('P137-4: s4 link_steps form-only parser (0 entries added, 0 count change), Step1->Step2 persistence, and transcript print', async () => {
  const parsed = parsePhase2LinkSteps(
    [
      {
        side: 'DEFENDER',
        link: 1,
        further_fact: 'NONE',
        shown_with_topic_open: 'NONE',
        shown_by: [],
        why_not: 'NONE',
      },
      {
        side: 'CHALLENGER',
        link: 2,
        further_fact: 'Mary was of David',
        shown_with_topic_open: 'NO',
        shown_by: [],
        why_not: 'NONE',
      },
      {
        side: 'CHALLENGER',
        link: 3,
        further_fact: 'Joseph named father',
        shown_with_topic_open: 'YES',
        shown_by: [],
        why_not: 'NONE',
      },
    ],
    [{ side: 'CHALLENGER', class: 'CLASS 1' }],
  );
  assert.equal(parsed.items.length, 3);
  assert.equal(parsed.items[0].form_issues, undefined);
  assert.equal(parsed.items[1].form_issues, undefined, 'NO with matching side CLASS 1 entry has no form issue');
  assert.deepEqual(parsed.items[2].form_issues, ['YES missing shown_by row']);
  assert.equal(parsed.form_warnings.length, 1);

  const missingWhy = parsePhase2LinkSteps(
    [{ side: 'DEFENDER', link: 2, further_fact: 'Some fact', shown_with_topic_open: 'NO', shown_by: [], why_not: 'NONE' }],
    [],
  );
  assert.deepEqual(missingWhy.items[0].form_issues, ['NO has neither CLASS 1 entry nor why_not']);

  // End-to-end Step 1 -> Step 2 with CIRCULAR_STEP_DRAFT5_ENABLED=true
  await withEnvAsync({ CIRCULAR_STEP_DRAFT5_ENABLED: 'true' }, async () => {
    const rounds = {
      CR1: 'DECLARED CHAIN:\nD1: Joseph is named father.\n[L1] Matthew 1:18 "before they came together"\n[L2] Matthew 1:18 synerchomai (G4905)\n[L4] Coming together is the taking.',
      DR1: 'DECLARED CHAIN:\nC1: No human father.\n[L1] Luke 1:34 "seeing I know not a man"\n[L2] Luke 1:34 ginosko (G1097)\n[L4] Mary knew no man.',
      CR2: 'Round 2 defense.',
      DR2: 'Round 2 challenge.',
    };
    const cp0 = makeMinimalCheckpoint(rounds);
    let owCalls = 0;
    const transports = {
      db: {
        readOriginalWords: async () => {
          owCalls++;
          return [
            { book: 'Matthew', chapter: 1, verse: 18, strongs_number: 'G4905', morph: 'V-2AAN' },
            { book: 'Luke', chapter: 1, verse: 34, strongs_number: 'G1097', morph: 'V-PAI-1S' },
          ];
        },
        readKjvWordMap: async () => [],
        readLexiconWords: async () => [],
      },
      llm: {
        call: async () => ({
          text: JSON.stringify({
            link_steps: [
              {
                side: 'DEFENDER',
                link: 1,
                further_fact: 'NONE',
                shown_with_topic_open: 'NONE',
                shown_by: [],
                why_not: 'NONE',
              },
              {
                side: 'CHALLENGER',
                link: 1,
                further_fact: 'NONE',
                shown_with_topic_open: 'NONE',
                shown_by: [],
                why_not: 'NONE',
              },
            ],
            entries: [],
          }),
          finish_reason: 'stop',
        }),
      },
    } as unknown as OrchestratorTransports;

    const cp1 = await stagePhase2ReadingsStep1(cp0, transports, 2, []);
    assert.equal(owCalls, 1);
    const d1 = cp1.bad_testimony_dashboard!;
    assert.equal(d1.word_form_lines?.length, 2);
    assert.equal(d1.admin_step1_link_steps?.length, 2);
    assert.equal(d1.backup_step1_link_steps?.length, 2);
    assert.equal(d1.phase2_readings_by_round?.R2?.p1_admin_link_steps?.length, 2);
    assert.equal(d1.phase2_ledger?.length ?? 0, 0, 'link_steps must never create entries or change counts');

    // Step 2 reuses cached word_form_lines when unnumbered_l2_added + word_form_lines are both present
    const cp1Cached = {
      ...cp1,
      bad_testimony_dashboard: { ...d1, unnumbered_l2_added: [] },
    } as DebateCheckpoint;
    const cp2 = await stagePhase2ReadingsStep2(cp1Cached, transports, 2);
    assert.equal(owCalls, 1, 'Step 2 cache hit must reuse persisted word_form_lines without re-querying original_words');
    const d2 = cp2.bad_testimony_dashboard!;
    assert.equal(d2.word_form_lines?.length, 2);
    assert.equal(d2.phase2_readings_by_round?.R2?.p1_admin_link_steps?.length, 2);

    const transcript = renderBadTestimonyDashboardTranscriptSection(d2);
    assert.ok(transcript.includes("### Word Forms Added to Readers' Lexicon Sheet"));
    assert.ok(transcript.includes('Matthew 1:18 G4905: verb, second aorist, active, infinitive (V-2AAN)'));
    assert.ok(transcript.includes('### Circular Step Check (link_steps)'));
    assert.ok(transcript.includes('After R2 (Admin P1):'));
    assert.ok(transcript.includes('DEFENDER LINK 1:'));
  });
});

test('P137-5: Real Run 73 checkpoint (import.meta.url) extracts symmetric [L2] word-form targets & compared verses', () => {
  const ts73Path = path.resolve(REPO_ROOT, 'inputs/ts73/checkpoint.json');
  if (!fs.existsSync(ts73Path)) return;
  const raw = JSON.parse(fs.readFileSync(ts73Path, 'utf8'));
  const rounds = (raw.checkpoint || raw).rounds as Record<string, string>;
  const targets = extractWordFormTargets(rounds, 4);
  const keys = new Set(targets.pairs.map(p => `${p.ref.key}|${p.strongs_number}`));
  assert.ok(keys.has('Matthew 1:18|G4905'), 'Run 73 Defender Matthew 1:18 G4905');
  assert.ok(keys.has('Acts 11:12|G4905'), 'Run 73 Defender compared verse Acts 11:12 G4905');
  assert.ok(keys.has('1 Corinthians 14:26|G4905'), 'Run 73 Defender inherited-book 1 Corinthians 14:26 G4905');
  assert.ok(keys.has('Luke 1:34|G1097'), 'Run 73 Challenger Luke 1:34 G1097');
  assert.ok(keys.has('Matthew 1:20|G1080'), 'Run 73 Challenger Matthew 1:20 G1080');
});

test('P137-W2: WALL-18242 a word that stands more than once in a verse prints each place, in verse order', async () => {
  const pair = (book: string, chapter: number, verse: number, sn: string) => ({
    ref: { book, chapter, verse, key: `${book} ${chapter}:${verse}` },
    strongs_number: sn,
  });
  // Rows copied from original_words on 2026-12-24.
  const mt = [
    { book: 'Matthew', chapter: 1, verse: 16, word_position: 11, transliteration: 'egennhqh', strongs_number: 'G1080', morph: 'V-API-3S tvm=5681' },
    { book: 'Matthew', chapter: 1, verse: 16, word_position: 3, transliteration: 'egennhsen', strongs_number: 'G1080', morph: 'V-AAI-3S tvm=5656' },
  ];
  const w3 = 'Matthew 1:16 G1080, word 3 (egennhsen): verb, aorist, active, indicative, third person, singular (V-AAI-3S)';
  const w11 = 'Matthew 1:16 G1080, word 11 (egennhqh): verb, aorist, passive, indicative, third person, singular (V-API-3S)';
  assert.deepEqual(buildWordFormLinesFromOriginalWords([pair('Matthew', 1, 16, 'G1080')], mt), [w3, w11]);
  assert.deepEqual([w11, w3].sort(compareWordFormLines), [w3, w11]);

  // Hebrew, same form at two places: two lines each, in verse order.
  const is = [2, 3, 4, 5].map(n => ({
    book: 'Isaiah', chapter: 28, verse: 10, word_position: n,
    transliteration: n % 2 ? 'la./Tzav' : 'tzav', strongs_number: 'H6673',
    morph: n % 2 ? `HR/Ncmsa dstrong=H9005/{H6673} hw=#0${n}` : `HNcmsa dstrong={H6673} hw=#0${n}`,
  }));
  const isLines = buildWordFormLinesFromOriginalWords([pair('Isaiah', 28, 10, 'H6673')], is);
  assert.deepEqual(
    isLines.map(l => l.split(': ')[0]),
    [
      'Isaiah 28:10 H6673, word 2 (tzav)',
      'Isaiah 28:10 H6673, word 3 (la./Tzav)',
      'Isaiah 28:10 H6673, word 4 (tzav)',
      'Isaiah 28:10 H6673, word 5 (la./Tzav)',
    ],
  );

  // One place only: the line stays as it was, with or without word_position in the row.
  const single = { book: 'Matthew', chapter: 1, verse: 18, strongs_number: 'G4905', morph: 'V-2AAN tvm=1' };
  const plain = ['Matthew 1:18 G4905: verb, second aorist, active, infinitive (V-2AAN)'];
  assert.deepEqual(buildWordFormLinesFromOriginalWords([pair('Matthew', 1, 18, 'G4905')], [single]), plain);
  assert.deepEqual(
    buildWordFormLinesFromOriginalWords([pair('Matthew', 1, 18, 'G4905')], [{ ...single, word_position: 13, transliteration: 'sunelqein' }]),
    plain,
  );
  // The same row served twice is one place, not two.
  const twice = { ...single, word_position: 13, transliteration: 'sunelqein' };
  assert.deepEqual(buildWordFormLinesFromOriginalWords([pair('Matthew', 1, 18, 'G4905')], [twice, twice]), plain);

  // The stage keeps the same order and both sides read the same lines.
  for (const round of ['CR1', 'DR1']) {
    await withEnvAsync({ CIRCULAR_STEP_DRAFT5_ENABLED: 'true' }, async () => {
      const rounds = { [round]: '[L1] Matthew 1:16 "And Jacob begat Joseph"\n[L2] Matthew 1:16 gennao (G1080): "begat".' };
      const resolved = await resolveDashboardLexiconSheet(
        makeMinimalCheckpoint(rounds),
        { db: { readOriginalWords: async () => mt, readKjvWordMap: async () => [], readLexiconWords: async () => [] } } as unknown as OrchestratorTransports,
        2,
      );
      assert.deepEqual(resolved.wordFormLines, [w3, w11]);
      assert.ok(resolved.lex.text.includes(`${w3}\n${w11}`));
    });
  }
});
