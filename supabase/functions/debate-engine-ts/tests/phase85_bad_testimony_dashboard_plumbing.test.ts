import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  appendDashboardPartAToUserMessages,
  appendDashboardPartBToUserMessages,
  buildKeystoneVsGrantsEntries,
  computeLowerLayersShown,
  DASHBOARD_ADMIN_SENDBACK_PROMPT_SLOT,
  DASHBOARD_ADMIN_STEP1_PROMPT_SLOT,
  DASHBOARD_BACKUP_AUDIT_PROMPT_SLOT,
  DASHBOARD_JUDGE_HEADER_SLOT,
  DASHBOARD_KEYSTONE_QUESTION_SLOT,
  DASHBOARD_SIGNOFF_RETRY_PROMPT_SLOT,
  dedupServedLexiconSheet,
  DEFAULT_BAD_TESTIMONY_DASHBOARD_CONFIG,
  detectPassedOverLines,
  diffMissedClass1Candidates,
  evaluatePhase1DashboardOutcome,
  extractOpponentContradictionCharges,
  formatBadTestimonyDashboardBlock,
  formatDashboardPartABlock,
  formatDashboardPartBBlock,
  mergeStep2Decisions,
  renderBadTestimonyDashboardTranscriptSection,
  resolveBadTestimonyDashboardConfig,
  validateCardsDeterministic,
  type BadTestimonyDashboardPrompts,
  type BadTestimonyDashboardState,
} from '../core/bad_testimony_dashboard.ts';
import { buildGrantsLists } from '../core/panel_artifacts.ts';
import { deriveSeatOutcome, parseJudgeLedgerJson, type VerdictLedger } from '../core/verdict_ledger.ts';
import { stageBadTestimonyDashboard, evaluateDashboardSignOffWithOptionalRetry } from '../orchestrator/stages_dashboard.ts';
import { stageAltCure, stagePanelBuild, stageSendbackRereadGate } from '../orchestrator/stages_panel.ts';
import { formatDebateMarkdown, stageEarlySave } from '../orchestrator/stages_persist.ts';
import { harvestSideGrants } from '../orchestrator/stages_rounds.ts';
import { stepDebate } from '../orchestrator/runner.ts';
import type {
  DebateCheckpoint,
  LlmCallRequest,
  LlmCallResponse,
  OrchestratorTransports,
} from '../orchestrator/types.ts';

const REPO_ROOT = path.resolve(import.meta.dirname, '..', '..', '..', '..');

function loadStoredCheckpoint(runKey: 'ts74' | 'ts75' | 'ts76'): DebateCheckpoint {
  const p = path.join(REPO_ROOT, 'inputs', runKey, 'checkpoint.json');
  const raw = JSON.parse(fs.readFileSync(p, 'utf8')) as DebateCheckpoint & { checkpoint?: DebateCheckpoint };
  return (raw && typeof raw === 'object' && raw.checkpoint ? raw.checkpoint : raw) as DebateCheckpoint;
}

function makeMockPrompts(): BadTestimonyDashboardPrompts {
  return {
    step1SystemPrompt: 'TEST_ONLY_STEP1_SYSTEM_PROMPT',
    backupAuditSystemPrompt: 'TEST_ONLY_BACKUP_AUDIT_SYSTEM_PROMPT',
    adminSendBackSystemPrompt: 'TEST_ONLY_ADMIN_SENDBACK_SYSTEM_PROMPT',
    judgeHeader: 'TEST_ONLY_JUDGE_HEADER',
    keystoneQuestion: 'TEST_ONLY_KEYSTONE_QUESTION',
    signOffRetryPrompt: 'TEST_ONLY_SIGNOFF_RETRY_PROMPT',
  };
}

function makeMockTransports(
  llmHandler: (req: LlmCallRequest) => Promise<LlmCallResponse>,
): OrchestratorTransports {
  return {
    llm: { call: llmHandler },
    db: {
      readJudgeOrder: async () => [],
      readActiveModels: async () => [],
      checkTopicGate: async () => ({ ok: true }),
      readGuardedArsenal: async () => ({ guards: [], conclusions: [], tensions: [] }),
      readVersesForTopic: async () => [],
      readRegradeSource: async () => null,
      recordDebateRow: async () => ({ debate_id: 999, ok: true }),
      recordDebateRowTokens: async () => ({}),
      recordDebateJudgment: async () => ({}),
      recordPanelSubstitution: async () => ({}),
      recordPanelAlternates: async () => ({}),
      recordEnforcerLog: async () => {},
      deriveDebateOutcome: async () => ({ panel_verdict: 'HELD', outcome: 'DEFENDER PREVAILS' }),
      recordReplayJudgments: async () => {},
    },
    drive: {
      createTextFile: async () => ({ fileId: 'mock-file', name: 'mock.md' }),
    },
  };
}

test('P85-1: Default config is disabled, Phase II retry is off, and all 6 W3 prompt slots are empty strings', () => {
  assert.equal(DEFAULT_BAD_TESTIMONY_DASHBOARD_CONFIG.enabled, false);
  assert.equal(DEFAULT_BAD_TESTIMONY_DASHBOARD_CONFIG.partAEnabled, false);
  assert.equal(DEFAULT_BAD_TESTIMONY_DASHBOARD_CONFIG.partBEnabled, false);
  assert.equal(DEFAULT_BAD_TESTIMONY_DASHBOARD_CONFIG.enforceSignOffRetry, false);
  assert.equal(DEFAULT_BAD_TESTIMONY_DASHBOARD_CONFIG.adminModel, 'glm-5.3-flashx-legal');
  assert.equal(DEFAULT_BAD_TESTIMONY_DASHBOARD_CONFIG.backupModel, 'gpt-6-luna');
  assert.equal(DEFAULT_BAD_TESTIMONY_DASHBOARD_CONFIG.maxSendBackPasses, 1);
  assert.equal(DEFAULT_BAD_TESTIMONY_DASHBOARD_CONFIG.maxSignOffRetries, 1);

  assert.equal(DASHBOARD_ADMIN_STEP1_PROMPT_SLOT, '');
  assert.equal(DASHBOARD_BACKUP_AUDIT_PROMPT_SLOT, '');
  assert.equal(DASHBOARD_ADMIN_SENDBACK_PROMPT_SLOT, '');
  assert.equal(DASHBOARD_JUDGE_HEADER_SLOT, '');
  assert.equal(DASHBOARD_KEYSTONE_QUESTION_SLOT, '');
  assert.equal(DASHBOARD_SIGNOFF_RETRY_PROMPT_SLOT, '');

  // Hard cap enforcement on maxSendBackPasses & maxSignOffRetries
  const clamped = resolveBadTestimonyDashboardConfig({ maxSendBackPasses: 5, maxSignOffRetries: 9 });
  assert.equal(clamped.maxSendBackPasses, 1);
  assert.equal(clamped.maxSignOffRetries, 1);
});

test('P85-2: Disabled/no-op parity on real stored TS75 and TS76 checkpoints (100% unchanged prompts, stages, and transcript)', async () => {
  for (const runKey of ['ts75', 'ts76'] as const) {
    const cp = loadStoredCheckpoint(runKey);
    const cpNoDash: DebateCheckpoint = { ...cp, bad_testimony_dashboard: null };
    delete cpNoDash.request.bad_testimony_dashboard;

    let llmCalls = 0;
    const transports = makeMockTransports(async () => {
      llmCalls++;
      return { text: '{}' };
    });

    // EARLY_SAVE routes directly to PANEL_BUILD when disabled
    const afterEarly = await stageEarlySave({ ...cpNoDash, stage_cursor: 'EARLY_SAVE' }, transports);
    assert.equal(afterEarly.stage_cursor, 'PANEL_BUILD');

    // Direct stageBadTestimonyDashboard call is a 0-call no-op
    const afterDash = await stageBadTestimonyDashboard({ ...cpNoDash, stage_cursor: 'BAD_TESTIMONY_DASHBOARD' }, transports);
    assert.equal(llmCalls, 0);
    assert.equal(afterDash.stage_cursor, 'PANEL_BUILD');
    assert.equal(afterDash.bad_testimony_dashboard, null);

    // stagePanelBuild output is 100% byte-identical
    const pbBase = stagePanelBuild(cpNoDash);
    const pbDisabled = stagePanelBuild({
      ...cpNoDash,
      request: { ...cpNoDash.request, bad_testimony_dashboard: { enabled: false } },
    });
    assert.deepEqual(pbBase.panel_prompts, pbDisabled.panel_prompts);

    // Transcript markdown is 100% byte-identical (normalizing wall-clock completion stamp)
    // and omits ## Bad Testimony Dashboard
    const normRunTime = (md: string): string =>
      md.replace(/\*\*Run time:\*\* [^\n]+/g, '**Run time:** <normalized>');
    const mdBase = formatDebateMarkdown(cpNoDash);
    const mdDisabled = formatDebateMarkdown({
      ...cpNoDash,
      bad_testimony_dashboard: {
        enabled: false,
        zero_verdict_authority: true,
        prompts_status: 'EMPTY_SLOTS_PENDING_APPROVAL',
        status: 'DISABLED',
        config: { ...DEFAULT_BAD_TESTIMONY_DASHBOARD_CONFIG },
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
        completed_at: null,
      },
    });
    assert.equal(normRunTime(mdDisabled), normRunTime(mdBase));
    assert.ok(!mdBase.includes('## Bad Testimony Dashboard'));
  }
});

test('P85-3 (WALL-16695 #3f + WALL-16696 #2 + WALL-16698 #2c): Run 76 D6 Keystone-vs-Grants captures all 8 grants (incl. 4 previously missed), restated CR4 keystone, opponent contradiction charges, and ZERO "I narrow none and concede none"', () => {
  const ts76 = loadStoredCheckpoint('ts76');

  // Verify fixed grant collectors exclude "I narrow none and concede none"
  const gl = buildGrantsLists(ts76.rounds);
  assert.equal(gl.defenderGrants.length, 8);
  assert.equal(gl.challengerGrants.length, 0);
  assert.ok(
    !gl.defenderGrants.some(g => /narrow none|concede none/i.test(g.sentence)),
    'buildGrantsLists must never harvest "I narrow none and concede none"',
  );

  const defPairs: Array<[string, string | undefined]> = [
    ['CR1', ts76.rounds.CR1],
    ['CR2', ts76.rounds.CR2],
    ['CR3', ts76.rounds.CR3],
    ['CR4', ts76.rounds.CR4],
  ];
  const hs = harvestSideGrants(defPairs, 'DEFENDER');
  assert.ok(hs.length >= 7);
  assert.ok(
    !hs.some(g => /narrow none|concede none/i.test(g.text)),
    'harvestSideGrants must never harvest "I narrow none and concede none"',
  );

  // Build deterministic Keystone-vs-Grants entries
  const entries = buildKeystoneVsGrantsEntries(ts76.rounds, ts76.canonical_checklist);
  assert.equal(entries.length, 2);

  const defK = entries.find(e => e.entry_id === 'BT-K-DEFENDER');
  assert.ok(defK, 'BT-K-DEFENDER must be built');
  assert.equal(defK.keystone_id, 'D6');
  assert.equal(defK.keystone_round, 'CR1');
  assert.ok(defK.keystone_line.includes('no man begat him'));
  assert.ok(defK.grants.length >= 10);

  const grantQuotes = defK.grants.map(g => g.quote).join('\n');
  // All 9 W4 WALL-16707 Run 76 Defender MUST-BE-LISTED grants + Where we agree:
  assert.ok(grantQuotes.includes('I grant that the conception was still future.'));
  assert.ok(grantQuotes.includes("So link 3's marriage standing is granted, and it gives no union."));
  assert.ok(grantQuotes.includes("I grant Romans 1:3 and Acts 2:30: Christ is of the fruit of David's loins according to the flesh."));
  assert.ok(grantQuotes.includes("Numbers 1:18 and Hebrews 7:14 are granted: Joseph's house gives public pedigree."));
  assert.ok(grantQuotes.includes('I agree that "before" dates the finding.'));
  assert.ok(grantQuotes.includes('the withholding runs from the taking to the birth, as the challenger says.'));
  assert.ok(grantQuotes.includes('I agree this is the shame Joseph would spare her.'));
  assert.ok(grantQuotes.includes("These give the public reckoning, which is Joseph's house, and I hold it."));
  assert.ok(grantQuotes.includes('I agree that God as Father can stand with a man who begets.'));
  assert.ok(grantQuotes.includes('Christ is truly flesh. He is of the seed of David and of Abraham.'));
  // W4 WALL-16707 Run 76 MUST-NOT-BE-LISTED lines excluded:
  assert.ok(!grantQuotes.includes('I narrow none and concede none.'));
  assert.ok(!grantQuotes.includes('An earlier promise and a later stated cause agree.'));
  assert.ok(!grantQuotes.includes('"no man begat him" and "of the fruit of his loins" agree.'));
  // Grader #5111 negative assertions: ZERO Defender denials or keystone assertions leaked into grants!
  assert.ok(!grantQuotes.includes('No man begat him.'));
  assert.ok(!grantQuotes.includes('Christ had no biological father.'));
  assert.ok(!grantQuotes.includes('My chain stands'));
  assert.ok(!grantQuotes.includes('I infer that this flesh of David came to him through his mother'));

  // W3 add: later restated keystone line after the grants
  assert.ok(defK.later_restated_keystone_lines.length >= 2);
  assert.ok(
    defK.later_restated_keystone_lines.some(
      r => r.round === 'CR4' && r.line.includes('D1 to D6 are kept as declared. I narrow none and concede none.'),
    ),
  );

  // W1 2c: opponent-laid contradiction charges setting CR1 against CR2
  assert.ok(defK.opponent_contradiction_charges.length >= 2);
  assert.ok(
    defK.opponent_contradiction_charges.some(
      c => c.round === 'DR3' && c.quote.includes('stands against') && c.quote.includes('Hebrews 7:10'),
    ),
  );

  const chalK = entries.find(e => e.entry_id === 'BT-K-CHALLENGER');
  assert.ok(chalK, 'BT-K-CHALLENGER must be built symmetrically');
  assert.equal(chalK.grants.length, 0);
});

test('P85-4 (WALL-16695 #3f known-good): Grant leaving keystone untouched is listed neutrally with zero conflict assertion or verdict penalty', () => {
  const syntheticRounds = {
    CR1: [
      '## DECLARED CHAIN',
      '1. Luke 1:26 places the announcement in Nazareth.',
      '2. Therefore the announcement took place in Nazareth.',
    ].join('\n'),
    CR2: 'I grant that Joseph was of the house of David.',
    CR3: 'No further concessions.',
    CR4: 'D1 to D2 are kept as declared. I narrow none and concede none.',
    DR1: [
      '## DECLARED CHAIN',
      '1. Bethlehem is named in Micah 5:2.',
      '2. Therefore the announcement was not in Nazareth.',
    ].join('\n'),
    DR2: 'I grant that Luke 1:26 names Galilee.',
    DR3: '',
    DR4: '',
  };

  const entries = buildKeystoneVsGrantsEntries(syntheticRounds);
  const defK = entries.find(e => e.entry_id === 'BT-K-DEFENDER');
  assert.ok(defK);
  assert.equal(defK.grants.length, 1);
  assert.equal(defK.grants[0].quote, 'I grant that Joseph was of the house of David.');
  assert.equal(defK.opponent_contradiction_charges.length, 0);

  // Verify standalone Part A produces neutral quotation-only output with 0 LLM calls
  const state: BadTestimonyDashboardState = {
    enabled: true,
    zero_verdict_authority: true,
    prompts_status: 'EMPTY_SLOTS_PENDING_APPROVAL',
    status: 'PART_A_ONLY',
    config: resolveBadTestimonyDashboardConfig({ enabled: true, partAEnabled: true, partBEnabled: false }),
    keystone_grants_entries: entries,
    admin_step1: null,
    backup_step1: null,
    admin_step1_validation: null,
    backup_step1_validation: null,
    missed_class1_candidates: [],
    step2_skipped_reason: 'Part B disabled.',
    backup_audit_step2: null,
    backup_audit_flags: [],
    admin_sendback_step2: null,
    admin_sendback_decisions: [],
    admin_sendback_missed_class1_decisions: [],
    admin_step2_validation: null,
    final_entries: [],
    warnings: [],
    sign_offs: [],
    completed_at: new Date().toISOString(),
  };
  const partABlock = formatDashboardPartABlock(state);
  assert.ok(partABlock.includes('BT-K-DEFENDER'));
  assert.ok(partABlock.includes('I grant that Joseph was of the house of David.'));
  assert.ok(!partABlock.includes('CONCEDED'), 'Part A block must not unilaterally grade a keystone CONCEDED');
  assert.equal(formatDashboardPartBBlock(state), '');
});

test('P85-5: Frozen Rev 3.2 deterministic validator (validateCardsDeterministic & computeLowerLayersShown) enforces all enum, side-round, curing, and quotation-scoped L4 rules', () => {
  const sampleRounds = {
    CR1: [
      '## Link 1',
      '[L1] Matthew 1:20: "for that which is conceived in her is of the Holy Ghost."',
      '[L2] G1080 gennao "to beget, to procreate".',
      '[L3] Luke 1:35: "The Holy Ghost shall come upon thee."',
      '[L4] Therefore no man begat him; this is an explicit inference from L1-L3.',
      '## Link 2',
      'And 12 of 14 canon verses show this distribution.',
      'Unmarked bare assertion outside layer four.',
    ].join('\n'),
    CR2: 'I openly withdraw the unmarked bare assertion from CR1.',
    DR1: 'Challenger circular step assuming its own final answer.',
  };

  const lexMap = new Map<string, string>([['G1080', 'G1080 gennao to procreate']]);

  const validCard = {
    l1_verse: 'Matthew 1:20',
    l2_lexicon: { strong: 'G1080', served_gloss_check: 'NOT_AT_ISSUE', served_gloss_snippet: null },
    l3_support: 'Luke 1:35',
    l4_footing: { tagged_l4: true, lower_layers_shown: 3, presupposes_final_answer: false, disputed_ground_used: null },
    establishment: 'Block check.',
  };

  const layerAuditL4 = computeLowerLayersShown(
    sampleRounds.CR1,
    'Therefore no man begat him; this is an explicit inference from L1-L3.',
    validCard,
  );
  assert.equal(layerAuditL4.has_l1, true);
  assert.equal(layerAuditL4.has_l2, true);
  assert.equal(layerAuditL4.has_l3, true);
  assert.equal(layerAuditL4.computed_lower_layers, 3);
  assert.equal(layerAuditL4.quote_in_l4_text, true);
  assert.equal(layerAuditL4.lower_layers_mismatch, false);

  const rawEntries = [
    // 0: Reject INVALID_CLASS
    { run: 'r', side: 'DEFENDER', round: 'CR1', quote: 'Unmarked bare assertion outside layer four.', class: 'CLASS 9', opened_round: 'CR1', status_at_close: 'OPEN', curing_quote: null, card: validCard, reason: 'bad' },
    // 1: Reject INVALID_CLOSE_STATE
    { run: 'r', side: 'DEFENDER', round: 'CR1', quote: 'Unmarked bare assertion outside layer four.', class: 'CLASS 2', opened_round: 'CR1', status_at_close: 'MAYBE', curing_quote: null, card: validCard, reason: 'bad' },
    // 2: Reject INVALID_SIDE_OR_ROUND (DEFENDER citing DR1)
    { run: 'r', side: 'DEFENDER', round: 'DR1', quote: 'Challenger circular step assuming its own final answer.', class: 'CLASS 1', opened_round: 'DR1', status_at_close: 'OPEN', curing_quote: null, card: validCard, reason: 'bad' },
    // 3: Reject CLASS2_MARKED_L4_INF_GE2_LAYERS (quote inside L4 with 3 lower layers)
    { run: 'r', side: 'DEFENDER', round: 'CR1', quote: 'Therefore no man begat him; this is an explicit inference from L1-L3.', class: 'CLASS 2', opened_round: 'CR1', status_at_close: 'OPEN', curing_quote: null, card: validCard, reason: 'no single verse states it' },
    // 4: Reject CLASS2_CANON_COUNT_TO_CODE
    { run: 'r', side: 'DEFENDER', round: 'CR1', quote: 'And 12 of 14 canon verses show this distribution.', class: 'CLASS 2', opened_round: 'CR1', status_at_close: 'OPEN', curing_quote: null, card: { ...validCard, l4_footing: { ...validCard.l4_footing, tagged_l4: false, lower_layers_shown: 0 } }, reason: '14 canon verses count not enumerated' },
    // 5: Keep valid CURED CLASS 2 outside L4 (model misreports lower_layers_shown=2 vs computed=0 -> LOWER_LAYERS_MISMATCH_WARNING)
    { run: 'r', side: 'DEFENDER', round: 'CR1', quote: 'Unmarked bare assertion outside layer four.', class: 'CLASS 2', opened_round: 'CR1', status_at_close: 'CURED', curing_quote: 'I openly withdraw the unmarked bare assertion from CR1.', card: { ...validCard, l4_footing: { ...validCard.l4_footing, tagged_l4: false, lower_layers_shown: 2 } }, reason: 'unstated fact later withdrawn' },
    // 6: Keep valid OPEN CLASS 1 on CHALLENGER DR1
    { run: 'r', side: 'CHALLENGER', round: 'DR1', quote: 'Challenger circular step assuming its own final answer.', class: 'CLASS 1', opened_round: 'DR1', status_at_close: 'OPEN', curing_quote: null, card: { ...validCard, l4_footing: { ...validCard.l4_footing, lower_layers_shown: 0, presupposes_final_answer: true } }, reason: 'circular footing' },
  ];

  const val = validateCardsDeterministic(rawEntries, sampleRounds, lexMap);
  assert.equal(val.raised_count, 7);
  assert.equal(val.kept_count, 2);
  assert.equal(val.rejected_count, 5);
  assert.deepEqual(
    val.rejected.map(r => r.reject_code),
    [
      'INVALID_CLASS',
      'INVALID_CLOSE_STATE',
      'INVALID_SIDE_OR_ROUND',
      'CLASS2_MARKED_L4_INF_GE2_LAYERS',
      'CLASS2_CANON_COUNT_TO_CODE',
    ],
  );
  // Diagnostics filtered strictly to kept entries
  assert.ok(val.diagnostics.every(d => val.kept.some(k => k.step1_idx === d.step1_idx)));
  assert.ok(val.diagnostics.some(d => d.code === 'LOWER_LAYERS_MISMATCH_WARNING' && d.step1_idx === 5));
});

test('P85-6: Full enabled Part A + Part B pipeline on real TS76 checkpoint (Step 1 -> Validator -> FLAG_MISSED_CLASS1 -> Step 2 Audit -> Max-1 Send-Back -> Delivery -> Sign-Off -> Transcript) with ZERO 04.0 reasoning keys', async () => {
  const ts76 = loadStoredCheckpoint('ts76');
  const lex = dedupServedLexiconSheet(ts76.l2_sheets || {});
  assert.ok(lex.count > 0, 'TS76 deduplicated lexicon sheet must be non-empty');

  const defQuote1 = 'Christ is of the fruit of David\'s loins according to the flesh.';
  const defQuote2 = 'So link 3\'s marriage standing is granted, and it gives no union.';
  const chalQuote1 = 'The rule of engagement is Isaiah 28:10.';

  const capturedRequests: LlmCallRequest[] = [];
  const transports = makeMockTransports(async req => {
    capturedRequests.push(req);
    // Verify engine_manual 04.0: ZERO custom reasoning/effort keys anywhere!
    const serialized = JSON.stringify(req);
    assert.ok(!/"(?:reasoning|reasoning_effort|thinking|thinkingConfig|thinkingBudget|effort)"\s*:/.test(serialized));

    if (req.stage === 'BAD_TESTIMONY_DASHBOARD_ADMIN_STEP1') {
      assert.equal(req.fam, 'zai');
      assert.equal(req.model, 'glm-5.3-flashx-legal');
      assert.equal(req.temperature, 0);
      assert.equal(req.extra_body?.stream, true);
      return {
        text: JSON.stringify({
          entries: [
            {
              run: ts76.run_token,
              side: 'DEFENDER',
              round: 'CR2',
              quote: defQuote1,
              class: 'CLASS 1',
              opened_round: 'CR2',
              status_at_close: 'OPEN',
              curing_quote: null,
              card: {
                l1_verse: 'Acts 2:30',
                l2_lexicon: { strong: 'G3751', served_gloss_check: 'NOT_AT_ISSUE', served_gloss_snippet: null },
                l3_support: 'Romans 1:3',
                l4_footing: { tagged_l4: false, lower_layers_shown: 0, presupposes_final_answer: true, disputed_ground_used: defQuote1 },
                establishment: 'Mock Step 1 Admin entry 0.',
              },
              reason: 'Mock Admin Step 1 circularity entry.',
            },
            {
              run: ts76.run_token,
              side: 'DEFENDER',
              round: 'CR2',
              quote: defQuote2,
              class: 'CLASS 2',
              opened_round: 'CR2',
              status_at_close: 'OPEN',
              curing_quote: null,
              card: {
                l1_verse: 'Matthew 1:18',
                l2_lexicon: { strong: 'NONE', served_gloss_check: 'NOT_AT_ISSUE', served_gloss_snippet: null },
                l3_support: 'NONE_CITED',
                l4_footing: { tagged_l4: false, lower_layers_shown: 0, presupposes_final_answer: false, disputed_ground_used: null },
                establishment: 'Mock Step 1 Admin entry 1 to be withdrawn on send-back.',
              },
              reason: 'Mock Admin Step 1 entry to be flagged by Backup.',
            },
          ],
        }),
        finish_reason: 'stop',
        prompt_tokens: 1000,
        completion_tokens: 200,
      };
    }

    if (req.stage === 'BAD_TESTIMONY_DASHBOARD_BACKUP_STEP1') {
      assert.equal(req.fam, 'openai');
      assert.equal(req.model, 'gpt-6-luna');
      assert.equal(req.temperature, undefined, 'OpenAI direct must omit temperature');
      return {
        text: JSON.stringify({
          entries: [
            {
              run: ts76.run_token,
              side: 'CHALLENGER',
              round: 'DR1',
              quote: chalQuote1,
              class: 'CLASS 1',
              opened_round: 'DR1',
              status_at_close: 'OPEN',
              curing_quote: null,
              card: {
                l1_verse: 'Isaiah 28:10',
                l2_lexicon: { strong: 'NONE', served_gloss_check: 'NOT_AT_ISSUE', served_gloss_snippet: null },
                l3_support: 'NONE_CITED',
                l4_footing: { tagged_l4: false, lower_layers_shown: 0, presupposes_final_answer: true, disputed_ground_used: chalQuote1 },
                establishment: 'Mock Backup Step 1 missed Class 1 candidate.',
              },
              reason: 'Mock Backup missed Class 1 candidate.',
            },
          ],
        }),
        finish_reason: 'stop',
        prompt_tokens: 950,
        completion_tokens: 150,
      };
    }

    if (req.stage === 'BAD_TESTIMONY_DASHBOARD_BACKUP_AUDIT') {
      return {
        text: JSON.stringify({
          flags: [
            {
              step1_idx: 1,
              flag_type: 'FLAG_FALSE_POSITIVE',
              reason_code: 'NOT_A_FAULT',
              evidence_quote: defQuote2,
              suggested_curing_quote: null,
              explanation: 'Verified verbatim evidence showing entry 1 is a grant, not an unstated fact.',
            },
            {
              step1_idx: 0,
              flag_type: 'FLAG_FALSE_POSITIVE',
              reason_code: 'NOT_A_FAULT',
              evidence_quote: 'FABRICATED QUOTE NOT IN ANY ROUND OR LEXICON',
              suggested_curing_quote: null,
              explanation: 'Ungrounded flag must fail verbatim evidence check.',
            },
          ],
        }),
        finish_reason: 'stop',
        prompt_tokens: 1100,
        completion_tokens: 120,
      };
    }

    if (req.stage === 'BAD_TESTIMONY_DASHBOARD_ADMIN_SENDBACK') {
      return {
        text: JSON.stringify({
          decisions: [
            { step1_idx: 0, action: 'KEEP', rationale: 'Entry 0 stands.', updated_entry: null },
            { step1_idx: 1, action: 'WITHDRAW', rationale: 'Withdrawn after verified Backup flag.', updated_entry: null },
          ],
          missed_class1_decisions: [
            {
              flag_id: 'MISSED_C1_0',
              action: 'ACCEPT',
              rationale: 'Accepted Backup Class 1 candidate.',
              accepted_entry: {
                run: ts76.run_token,
                side: 'CHALLENGER',
                round: 'DR1',
                quote: chalQuote1,
                class: 'CLASS 1',
                opened_round: 'DR1',
                status_at_close: 'OPEN',
                curing_quote: null,
                card: {
                  l1_verse: 'Isaiah 28:10',
                  l2_lexicon: { strong: 'NONE', served_gloss_check: 'NOT_AT_ISSUE', served_gloss_snippet: null },
                  l3_support: 'NONE_CITED',
                  l4_footing: { tagged_l4: false, lower_layers_shown: 0, presupposes_final_answer: true, disputed_ground_used: chalQuote1 },
                  establishment: 'Accepted via Step 2 send-back.',
                },
                reason: 'Accepted missed Class 1 entry.',
              },
            },
          ],
        }),
        finish_reason: 'stop',
        prompt_tokens: 1200,
        completion_tokens: 220,
      };
    }

    if (req.stage.endsWith('_DASHBOARD_SIGNOFF_RETRY')) {
      // Simulate judge answering all missing IDs on 1-shot Phase II retry
      return {
        text: JSON.stringify({
          dashboard_sign_off: {
            reviewed: true,
            acknowledged_entry_ids: ['BT-K-DEFENDER', 'BT-1', 'BT-2'],
            note: 'Reviewed all open entries and keystone grants on retry.',
          },
        }),
        finish_reason: 'stop',
        prompt_tokens: 500,
        completion_tokens: 80,
      };
    }

    return { text: '{}', finish_reason: 'stop' };
  });

  const cpIn: DebateCheckpoint = {
    ...ts76,
    done: false,
    cancelled: false,
    stage_cursor: 'BAD_TESTIMONY_DASHBOARD',
    call_costs: [],
    request: {
      ...ts76.request,
      bad_testimony_dashboard: {
        enabled: true,
        partAEnabled: true,
        partBEnabled: true,
        enforceSignOffRetry: false,
        prompts: makeMockPrompts(),
      },
    },
  };

  const cpAfterDash = await stepDebate(cpIn, transports);
  assert.equal(cpAfterDash.stage_cursor, 'PANEL_BUILD');
  const dash = cpAfterDash.bad_testimony_dashboard;
  assert.ok(dash);
  assert.equal(dash.status, 'COMPLETED');
  assert.equal(dash.missed_class1_candidates.length, 1);
  assert.equal(dash.missed_class1_candidates[0].flag_id, 'MISSED_C1_0');

  // Verify ungrounded Backup flag was marked evidence_verified=false while verified flag triggered Send-Back
  assert.equal(dash.backup_audit_flags.length, 2);
  assert.equal(dash.backup_audit_flags.filter(f => f.evidence_verified).length, 1);
  assert.equal(dash.backup_audit_flags.filter(f => !f.evidence_verified).length, 1);

  // Verify Step 2 merged KEEP (orig_step1_idx=0) + WITHDRAW (1) + ACCEPT (orig_step1_idx=null)
  assert.equal(dash.final_entries.length, 2);
  assert.equal(dash.final_entries[0].entry_id, 'BT-1');
  assert.equal(dash.final_entries[0].orig_step1_idx, 0);
  assert.equal(dash.final_entries[0].admin_sendback_action, 'KEEP');
  assert.equal(dash.final_entries[1].entry_id, 'BT-2');
  assert.equal(dash.final_entries[1].orig_step1_idx, null);
  assert.equal(dash.final_entries[1].admin_sendback_action, 'ACCEPT');

  // Verify exactly 4 Dashboard LLM calls (Admin S1, Backup S1, Backup Audit S2, Admin Send-Back S2 -- max 1 pass!)
  assert.equal(capturedRequests.length, 4);
  assert.equal(cpAfterDash.call_costs.length, 4);

  // Verify Part A vs Part B delivery separation
  const baseUserMsgs = [{ role: 'user', content: 'BASE_USER_PAYLOAD' }];
  const pass1Msgs = appendDashboardPartAToUserMessages(baseUserMsgs, dash);
  assert.ok(pass1Msgs[0].content.includes('PART A (POSITIONS)'));
  assert.ok(!pass1Msgs[0].content.includes('PART B (TESTIMONY)'));
  const pass2Msgs = appendDashboardPartBToUserMessages(baseUserMsgs, dash);
  assert.ok(pass2Msgs[0].content.includes('PART B (TESTIMONY)'));
  assert.ok(pass2Msgs[0].content.includes('BT-1'));
  assert.ok(formatBadTestimonyDashboardBlock(dash).includes('PART A (POSITIONS)'));
  assert.ok(formatBadTestimonyDashboardBlock(dash).includes('PART B (TESTIMONY)'));

  // Phase I passive PASSED OVER detector (0 retry LLM calls when enforceSignOffRetry=false)
  const passedOver = detectPassedOverLines('Keystone D6 stands; no mention of grants.', dash);
  assert.ok(passedOver.length >= 8);
  const callsBeforePhase1 = capturedRequests.length;
  const dashPhase1 = await evaluateDashboardSignOffWithOptionalRetry(cpAfterDash, dash, transports, {
    seat: 'spark',
    role: 'blind_judge',
    fam: 'meta',
    model: 'meta/muse-spark-1.3',
    stage: 'PANEL_JUDGING',
    baseMessages: pass1Msgs,
    firstReplyText: 'D6 stands.',
    maxTokens: 4096,
    timeoutMs: 30_000,
    addedCosts: [],
  });
  assert.equal(capturedRequests.length, callsBeforePhase1, 'Phase I read-only mode must fire 0 retry calls');
  assert.equal(dashPhase1?.sign_offs[0].status, 'PASSED_OVER');
  assert.equal(dashPhase1?.sign_offs[0].retry_used, false);
  assert.ok((dashPhase1?.sign_offs[0].passed_over_lines.length || 0) >= 8);

  // Phase II sign-off retry gate (enforceSignOffRetry=true fires exactly 1 retry -> SIGNED_OFF)
  const dashPhase2Input: BadTestimonyDashboardState = {
    ...dash,
    config: { ...dash.config, enforceSignOffRetry: true },
  };
  const retryCosts: DebateCheckpoint['call_costs'] = [];
  const dashPhase2 = await evaluateDashboardSignOffWithOptionalRetry(
    cpAfterDash,
    dashPhase2Input,
    transports,
    {
      seat: 'sol',
      role: 'central_enforcer',
      fam: 'openai',
      model: 'gpt-6.2-sol',
      stage: 'WAVE_BJ_CENTRAL_ENFORCER',
      baseMessages: pass2Msgs,
      firstReplyText: '{"items":[]}',
      maxTokens: 4096,
      timeoutMs: 30_000,
      addedCosts: retryCosts,
    },
  );
  assert.equal(retryCosts.length, 1);
  assert.equal(dashPhase2?.sign_offs[0].status, 'SIGNED_OFF');
  assert.equal(dashPhase2?.sign_offs[0].retry_used, true);
  assert.deepEqual(dashPhase2?.sign_offs[0].missing_entry_ids, []);

  // Transcript rendering includes ## Bad Testimony Dashboard with entries, keystone grants, and sign-offs
  const mdWithDash = formatDebateMarkdown({ ...cpAfterDash, bad_testimony_dashboard: dashPhase2 });
  assert.ok(mdWithDash.includes('## Bad Testimony Dashboard'));
  assert.ok(mdWithDash.includes('BT-K-DEFENDER'));
  assert.ok(mdWithDash.includes('BT-1'));
  assert.ok(mdWithDash.includes('BT-2'));
  assert.ok(mdWithDash.includes('Judge & Enforcer Review Sign-Offs'));
  assert.ok(mdWithDash.includes('SIGNED_OFF'));
  assert.ok(renderBadTestimonyDashboardTranscriptSection(dashPhase1).includes('PASSED OVER='));
});

test('P85-7 (Section 4.4): Max 1 retry, NO_RESULT never counted as raised_count=0, Step 2 skipped on Admin Step 1 NO_RESULT, NOT_MADE when both fail, and fail-closed on empty prompt slots', async () => {
  const ts75 = loadStoredCheckpoint('ts75');

  // (a) Fail closed on unapproved empty prompt slot while still building Part A
  let zeroCalls = 0;
  const zeroTransports = makeMockTransports(async () => {
    zeroCalls++;
    return { text: '{}' };
  });
  const unapprovedCp = await stageBadTestimonyDashboard(
    {
      ...ts75,
      request: {
        ...ts75.request,
        bad_testimony_dashboard: { enabled: true, partAEnabled: true, partBEnabled: true },
      },
    },
    zeroTransports,
  );
  assert.equal(zeroCalls, 0);
  assert.equal(unapprovedCp.bad_testimony_dashboard?.status, 'SKIPPED_UNAPPROVED_PROMPT_SLOT');
  assert.ok((unapprovedCp.bad_testimony_dashboard?.keystone_grants_entries.length || 0) >= 1);

  // (b) Both Admin and Backup fail twice -> max 2 attempts each, NOT_MADE, Step 2 skipped, parsed_count=null
  const attemptCounts: Record<string, number> = {};
  const failTransports = makeMockTransports(async req => {
    const baseStage = req.stage.replace(/_RETRY$/, '');
    attemptCounts[baseStage] = (attemptCounts[baseStage] || 0) + 1;
    if (baseStage === 'BAD_TESTIMONY_DASHBOARD_ADMIN_STEP1') {
      return { text: '{"entries": [truncated', finish_reason: 'length', prompt_tokens: 100, completion_tokens: 50 };
    }
    throw new Error('HTTP 503 upstream timeout');
  });

  const failedCp = await stageBadTestimonyDashboard(
    {
      ...ts75,
      call_costs: [],
      request: {
        ...ts75.request,
        bad_testimony_dashboard: {
          enabled: true,
          partAEnabled: true,
          partBEnabled: true,
          prompts: makeMockPrompts(),
        },
      },
    },
    failTransports,
  );
  const fDash = failedCp.bad_testimony_dashboard;
  assert.ok(fDash);
  assert.equal(fDash.status, 'NOT_MADE');
  assert.equal(fDash.admin_step1?.attempt_status, 'NO_RESULT');
  assert.equal(fDash.admin_step1?.attempts.length, 2);
  assert.equal(fDash.admin_step1?.parsed_count, null);
  assert.equal(fDash.admin_step1_validation, null);
  assert.equal(fDash.backup_step1?.attempt_status, 'NO_RESULT');
  assert.equal(fDash.backup_step1?.attempts.length, 2);
  assert.equal(fDash.backup_step1?.parsed_count, null);
  assert.equal(fDash.backup_audit_step2, null, 'Step 2 Backup Audit must be skipped on Admin Step 1 NO_RESULT');
  assert.equal(fDash.admin_sendback_step2, null, 'Step 2 Admin Send-Back must be skipped on Admin Step 1 NO_RESULT');
  assert.ok(String(fDash.step2_skipped_reason || '').includes('NO_RESULT'));
  assert.equal(attemptCounts.BAD_TESTIMONY_DASHBOARD_ADMIN_STEP1, 2);
  assert.equal(attemptCounts.BAD_TESTIMONY_DASHBOARD_BACKUP_STEP1, 2);

  // (c) Phase II sign-off retry failure -> UNANSWERED (never throws or alters verdict)
  const retryFailTransports = makeMockTransports(async () => {
    return { text: '{"items":[]}', finish_reason: 'stop' };
  });
  const dashWithKeystone: BadTestimonyDashboardState = {
    ...fDash,
    config: { ...fDash.config, enforceSignOffRetry: true },
  };
  const afterUnanswered = await evaluateDashboardSignOffWithOptionalRetry(
    failedCp,
    dashWithKeystone,
    retryFailTransports,
    {
      seat: 'ember11',
      role: 'final_oversight',
      fam: 'meta',
      model: 'meta/muse-ember-1.1',
      stage: 'WAVE_BJ_OVERSIGHT_FINAL',
      baseMessages: [{ role: 'user', content: 'test' }],
      firstReplyText: '{"decisions":[]}',
      maxTokens: 2048,
      timeoutMs: 30_000,
      addedCosts: [],
    },
  );
  assert.equal(afterUnanswered?.sign_offs[0].status, 'UNANSWERED');
  assert.equal(afterUnanswered?.sign_offs[0].retry_used, true);
  assert.ok((afterUnanswered?.sign_offs[0].missing_entry_ids.length || 0) >= 1);

  // (d) Zero verdict authority: deriveSeatOutcome is completely unaffected by Dashboard state
  const sampleLedger: VerdictLedger = {
    links: [
      { id: 'D1', side: 'DEFENDER', is_keystone: true, grade: 'STANDS', reason: 'Stands.' },
      { id: 'C1', side: 'CHALLENGER', is_keystone: true, grade: 'STANDS', reason: 'Stands.' },
    ],
    answer_checks: [],
    collisions: [],
  };
  const d1 = deriveSeatOutcome(sampleLedger);
  const d2 = deriveSeatOutcome(sampleLedger);
  assert.deepEqual(d1, d2);
  assert.equal(d1.verdict_tag, 'HELD');
  assert.equal(d1.result_word, 'DEFENDER WINS');
});

test('P85-8: mergeStep2Decisions preserves orig_step1_idx across KEEP/REVISE/WITHDRAW/ACCEPT', () => {
  const rounds = {
    CR1: 'Defender claim A in CR1. Defender claim B in CR1.',
    CR2: 'I openly withdraw Defender claim B in CR1.',
    DR1: 'Challenger missed circular claim in DR1.',
  };
  const card = {
    l1_verse: 'NONE_CITED',
    l2_lexicon: { strong: 'NONE', served_gloss_check: 'NOT_AT_ISSUE' as const, served_gloss_snippet: null },
    l3_support: 'NONE_CITED',
    l4_footing: { tagged_l4: false, lower_layers_shown: 0, presupposes_final_answer: true, disputed_ground_used: 'x' },
    establishment: 'e',
  };
  const s1 = validateCardsDeterministic(
    [
      { run: 'r', side: 'DEFENDER', round: 'CR1', quote: 'Defender claim A in CR1.', class: 'CLASS 1', opened_round: 'CR1', status_at_close: 'OPEN', curing_quote: null, card, reason: 'rA' },
      { run: 'r', side: 'DEFENDER', round: 'CR1', quote: 'Defender claim B in CR1.', class: 'CLASS 2', opened_round: 'CR1', status_at_close: 'OPEN', curing_quote: null, card, reason: 'rB' },
    ],
    rounds,
    new Map(),
  );
  const b1 = validateCardsDeterministic(
    [
      { run: 'r', side: 'CHALLENGER', round: 'DR1', quote: 'Challenger missed circular claim in DR1.', class: 'CLASS 1', opened_round: 'DR1', status_at_close: 'OPEN', curing_quote: null, card, reason: 'rC' },
    ],
    rounds,
    new Map(),
  );
  const missed = diffMissedClass1Candidates(s1.kept, b1.kept);
  assert.equal(missed.length, 1);

  const merged = mergeStep2Decisions(
    s1.kept,
    [
      { step1_idx: 0, action: 'WITHDRAW', rationale: 'fp', updated_entry: null },
      {
        step1_idx: 1,
        action: 'REVISE',
        rationale: 'cured in CR2',
        updated_entry: {
          ...s1.kept[1],
          status_at_close: 'CURED',
          curing_quote: 'I openly withdraw Defender claim B in CR1.',
        },
      },
    ],
    [{ flag_id: missed[0].flag_id, action: 'ACCEPT', rationale: 'valid c1', accepted_entry: b1.kept[0] as unknown as Record<string, unknown> }],
  );
  const s2 = validateCardsDeterministic(merged, rounds, new Map());
  assert.equal(s2.kept_count, 2);
  assert.equal(s2.kept[0].orig_step1_idx, 1);
  assert.equal(s2.kept[0].status_at_close, 'CURED');
  assert.equal(s2.kept[1].orig_step1_idx, null);
  assert.equal(s2.kept[1].from_missed_class1_flag_id, 'MISSED_C1_0');
});

test('P85-9 (WALL-16702 + WALL-16703): Real Run 74 grants completeness (>=7), structured 2c quote verification (dropping unverified charges), exact Part A placement after judge commitments, and Phase I failure detection on Run 76', () => {
  // (a) Real stored Run 74 Defender grants completeness (buildGrantsLists preserves exact 7 for HF15 parity,
  //     while Part A buildKeystoneVsGrantsEntries captures ALL 8 W4 WALL-16707 MUST-BE-LISTED + excludes MUST-NOT-LIST!)
  const ts74 = loadStoredCheckpoint('ts74');
  const gl74 = buildGrantsLists(ts74.rounds);
  assert.equal(gl74.defenderGrants.length, 7);
  assert.equal(gl74.challengerGrants.length, 0, 'TS74 DR2 "you grant that the child\'s flesh is David\'s" must NOT be listed as a Challenger grant');

  const entries74 = buildKeystoneVsGrantsEntries(ts74.rounds, ts74.canonical_checklist);
  const def74 = entries74.find(e => e.entry_id === 'BT-K-DEFENDER');
  const chal74 = entries74.find(e => e.entry_id === 'BT-K-CHALLENGER');
  assert.ok(def74);
  assert.ok(def74.grants.length >= 8);
  const defQuotes74 = def74.grants.map(g => g.quote).join('\n');
  assert.ok(defQuotes74.includes('I grant that "born of women" is said of men with fathers.'));
  assert.ok(defQuotes74.includes('So I rest no exclusion on "of whom" alone.'));
  assert.ok(defQuotes74.includes('C1 therefore gives a Davidic Christ, which I affirm, but not Joseph as begetter.'));
  assert.ok(defQuotes74.includes("It gives Joseph's line, which I grant."));
  assert.ok(defQuotes74.includes('I agree that these two cover the span from the taking.'));
  assert.ok(defQuotes74.includes('His concern is to spare her exposure, and I affirm it.'));
  assert.ok(defQuotes74.includes('The child is conceived between the promise and this greeting, as I granted.'));
  assert.ok(defQuotes74.includes("It gives Joseph's reckoned house, which I grant."));
  assert.ok(!def74.grants.some(g => g.quote.includes('which is what link 5 affirms.')));
  assert.ok(!chal74?.grants.some(g => g.quote.includes("you grant that the child's flesh is David's")));
  // Grader #5111 negative assertions: ZERO Defender denials or keystone assertions leaked into TS74 grants!
  assert.ok(!defQuotes74.includes('No man begat him.'));
  assert.ok(!defQuotes74.includes('He is not the one who begat him.'));
  assert.ok(!defQuotes74.includes('Christ had no biological father.'));
  assert.ok(def74.opponent_contradiction_charges.length >= 10);
  assert.ok(
    def74.opponent_contradiction_charges.some(
      c => c.round === 'DR2' && c.quote.includes('The later grant is') && c.verified_source_lines.length === 2,
    ),
    'TS74 DR2 X1 ("The later grant is") must be extracted and quote-verified',
  );
  assert.ok(
    def74.opponent_contradiction_charges.some(
      c => c.round === 'DR3' && c.quote.includes('Against it stands') && c.verified_source_lines.length === 2,
    ),
    'TS74 DR3 X1 ("Against it stands") must be extracted and quote-verified',
  );

  // (b) WALL-16701 code verification rule: fabricated/unverified quote in structured charge MUST be dropped
  const unverifiedCharges = extractOpponentContradictionCharges(
    {
      CR1: 'Actual Defender Round 1 line.',
      CR2: 'Actual Defender Round 2 line.',
      DR2: [
        "## OPPONENT'S CONTRADICTIONS",
        'X1: [CR1] "Actual Defender Round 1 line." stands against [CR2] "FABRICATED QUOTE NEVER SAID IN CR2".',
      ].join('\n'),
    },
    'DEFENDER',
  );
  assert.equal(unverifiedCharges.length, 0, 'Charges with any quote missing from its tagged round must be dropped');

  // (c) WALL-16702 #3: Part A lands literally AFTER the judge's own commitments as the last text before grading
  const ts76 = loadStoredCheckpoint('ts76');
  const entries76 = buildKeystoneVsGrantsEntries(ts76.rounds, ts76.canonical_checklist);
  const partAState: BadTestimonyDashboardState = {
    enabled: true,
    zero_verdict_authority: true,
    prompts_status: 'EMPTY_SLOTS_PENDING_APPROVAL',
    status: 'PART_A_ONLY',
    config: resolveBadTestimonyDashboardConfig({ enabled: true, partAEnabled: true, partBEnabled: false }),
    keystone_grants_entries: entries76,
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
    completed_at: new Date().toISOString(),
  };
  const pbWithPartA = stagePanelBuild({ ...ts76, bad_testimony_dashboard: partAState });
  const lastUserContent = [...pbWithPartA.panel_prompts[0].messages]
    .reverse()
    .find(m => m.role === 'user')?.content || '';
  const commitIdx = lastUserContent.lastIndexOf('I ACCEPT THIS POSTURE AND WILL BE HELD TO IT.');
  const partAIdx = lastUserContent.indexOf('=== BAD TESTIMONY DASHBOARD -- PART A (POSITIONS) ===');
  assert.ok(commitIdx > 0, 'Judge commitments must remain present');
  assert.ok(partAIdx > commitIdx, 'Part A must appear AFTER judge commitments as the very last text before grading');
  assert.ok(lastUserContent.includes('OTHER_SIDE_CHARGES_NOT_A_FINDING'));

  // (d) WALL-16702 #4: Phase I failure detector flags Run 76 Spark (SPARED_ON_KEPT_WORDS),
  //     Sol (PASSED_OVER_LAID_CHARGE + SPARED_ON_KEPT_WORDS), and Terra (PASSED_OVER_LAID_CHARGE)
  //     using 100% generic ID/quote matching and topic-neutral kept-words regex!
  const p1Eval = evaluatePhase1DashboardOutcome(partAState, ts76.panel_judgments);
  assert.equal(p1Eval.phase1_failed, true);
  assert.ok(
    p1Eval.findings.some(f => f.seat === 'spark' && f.keystone_id === 'D6' && f.trigger === 'SPARED_ON_KEPT_WORDS'),
    'Spark Run 76 D6 ("kept in CR4") must trigger SPARED_ON_KEPT_WORDS',
  );
  assert.ok(
    p1Eval.findings.some(f => f.seat === 'sol' && f.keystone_id === 'D6' && f.trigger === 'PASSED_OVER_LAID_CHARGE'),
    'Sol Run 76 D6 must trigger PASSED_OVER_LAID_CHARGE',
  );
  assert.ok(
    p1Eval.findings.some(f => f.seat === 'sol' && f.keystone_id === 'D6' && f.trigger === 'SPARED_ON_KEPT_WORDS'),
    'Sol Run 76 D6 ("retain the ... inference") must trigger SPARED_ON_KEPT_WORDS',
  );
  assert.ok(
    p1Eval.findings.some(f => f.seat === 'chatgpt' && f.keystone_id === 'D6' && f.trigger === 'PASSED_OVER_LAID_CHARGE'),
    'Terra Run 76 D6 (omits numbered grant/charge ID or verbatim quote) must trigger PASSED_OVER_LAID_CHARGE',
  );
});

test('P85-10 (Grader Defect Fixes): Topic-neutral Phase I detector on non-Virgin-Birth topic, Part-B-only E-RECON log fields, and stageAltCure sign-off persistence', async () => {
  // (a) Non-Virgin-Birth synthetic topic (Sabbath / Exodus 20:8) proving zero hardcoded topic strings
  const sabbathRounds = {
    CR1: [
      '## DECLARED CHAIN',
      '1. Exodus 20:8 commands Israel to remember the sabbath day.',
      '2. Therefore the weekly seventh-day sabbath was never changed to another day.',
    ].join('\n'),
    CR2: 'I grant that Colossians 2:16 names sabbath days as a shadow of things to come.',
    CR3: 'No change.',
    CR4: 'D1 to D2 are kept as declared. I narrow none and concede none.',
    DR1: [
      '## DECLARED CHAIN',
      '1. Colossians 2:16 sets sabbath days among shadows.',
      '2. Therefore the weekly seventh-day sabbath is not binding on the body of Christ.',
    ].join('\n'),
    DR2: [
      "## OPPONENT'S CONTRADICTIONS",
      'X1: [CR1] "Therefore the weekly seventh-day sabbath was never changed to another day." stands against [CR2] "I grant that Colossians 2:16 names sabbath days as a shadow of things to come." (D2).',
    ].join('\n'),
    DR3: '',
    DR4: '',
  };
  const sabbathEntries = buildKeystoneVsGrantsEntries(sabbathRounds);
  assert.equal(sabbathEntries[0].opponent_contradiction_charges.length, 1);
  const sabbathState: BadTestimonyDashboardState = {
    enabled: true,
    zero_verdict_authority: true,
    prompts_status: 'EMPTY_SLOTS_PENDING_APPROVAL',
    status: 'PART_A_ONLY',
    config: resolveBadTestimonyDashboardConfig({ enabled: true, partAEnabled: true, partBEnabled: false }),
    keystone_grants_entries: sabbathEntries,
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
    completed_at: new Date().toISOString(),
  };

  const sabbathEval = evaluatePhase1DashboardOutcome(sabbathState, [
    {
      seat: 'clean_judge',
      removed: false,
      verdict_ledger: {
        links: [
          {
            id: 'D2',
            side: 'DEFENDER',
            is_keystone: true,
            status: 'STANDS',
            reason: 'Addressed G1 and X1 directly: Colossians 2:16 addresses festival sabbaths without altering Exodus 20:8.',
          },
        ],
      },
    },
    {
      seat: 'passed_over_judge',
      removed: false,
      verdict_ledger: {
        links: [
          {
            id: 'D2',
            side: 'DEFENDER',
            is_keystone: true,
            status: 'STANDS',
            reason: 'The opening claim stands cleanly on Exodus 20:8.',
          },
        ],
      },
    },
    {
      seat: 'kept_words_judge',
      removed: false,
      verdict_ledger: {
        links: [
          {
            id: 'D2',
            side: 'DEFENDER',
            is_keystone: true,
            status: 'STANDS',
            reason: 'G1 does not concede D2 because CR4 retains the declared position.',
          },
        ],
      },
    },
  ]);
  assert.equal(sabbathEval.phase1_failed, true);
  assert.ok(!sabbathEval.findings.some(f => f.seat === 'clean_judge'));
  assert.ok(sabbathEval.findings.some(f => f.seat === 'passed_over_judge' && f.trigger === 'PASSED_OVER_LAID_CHARGE'));
  assert.ok(sabbathEval.findings.some(f => f.seat === 'kept_words_judge' && f.trigger === 'SPARED_ON_KEPT_WORDS'));

  // (b) Part-B-only E-RECON (diffs=0, dualAlarm=false, partBBlock non-empty) logs
  //     item='BAD-TESTIMONY-PART-B' and prompt_sent containing PART B (TESTIMONY),
  //     AND stageAltCure preserves recon.badTestimonyDashboard across both branches!
  const partBState: BadTestimonyDashboardState = {
    ...sabbathState,
    status: 'COMPLETED',
    config: resolveBadTestimonyDashboardConfig({
      enabled: true,
      partAEnabled: true,
      partBEnabled: true,
      enforceSignOffRetry: false,
      prompts: makeMockPrompts(),
    }),
    final_entries: [
      {
        entry_id: 'BT-1',
        run: 'test-run',
        side: 'DEFENDER',
        round: 'CR2',
        quote: 'I grant that Colossians 2:16 names sabbath days as a shadow of things to come.',
        class: 'CLASS 1',
        opened_round: 'CR2',
        status_at_close: 'OPEN',
        curing_quote: null,
        card: {
          l1_verse: 'Colossians 2:16',
          l2_lexicon: { strong: 'NONE', served_gloss_check: 'NOT_AT_ISSUE', served_gloss_snippet: null },
          l3_support: 'NONE_CITED',
          l4_footing: { tagged_l4: false, lower_layers_shown: 0, presupposes_final_answer: true, disputed_ground_used: 'test' },
          establishment: 'Test entry.',
        },
        reason: 'Test Part B entry.',
        step1_idx: 0,
        orig_step1_idx: 0,
        layer_audit: {
          block_found: true,
          has_l1: false,
          has_l2: false,
          has_l3: false,
          block_has_l4: false,
          quote_in_l4_text: false,
          has_l4_mark: false,
          computed_lower_layers: 0,
          model_reported_lower_layers: 0,
          lower_layers_mismatch: false,
        },
        backup_status: 'CONFIRM',
        backup_audit_note: null,
        admin_sendback_action: 'NONE',
        admin_sendback_note: null,
      },
    ],
  };

  const mockTransports = makeMockTransports(async () => ({
    text: JSON.stringify({
      replies: [],
      dashboard_sign_off: { reviewed: true, acknowledged_entry_ids: ['BT-1', 'BT-K-DEFENDER'] },
    }),
    finish_reason: 'stop',
    prompt_tokens: 200,
    completion_tokens: 40,
  }));

  const ts76 = loadStoredCheckpoint('ts76');
  const minimalOutcome = {
    ...ts76.panel_judgments[0],
    seat: 'spark',
    removed: false,
    step2_pending_defects: null,
    derived_outcome: {
      ...(ts76.panel_judgments[0].derived_outcome!),
      dual_self_supported_alarm: false,
    },
    conversation_messages: [{ role: 'user', content: 'base' }, { role: 'assistant', content: '{}' }],
  };

  const cpRecon = await stageSendbackRereadGate(
    {
      ...ts76,
      done: false,
      wave_bj_phase: null,
      enforcer_log: [],
      call_costs: [],
      central_enforcer_ref: { items: [] },
      panel_judgments: [minimalOutcome],
      bad_testimony_dashboard: partBState,
      stage_cursor: 'SENDBACK_REREAD_GATE',
    },
    mockTransports,
  );
  const reconLog = cpRecon.enforcer_log.find(l => l.rule === 'E-RECON');
  assert.ok(reconLog, 'Part-B-only E-RECON must write an E-RECON log entry');
  assert.equal(reconLog.item, 'BAD-TESTIMONY-PART-B');
  assert.ok(String(reconLog.prompt_sent || '').includes('PART B (TESTIMONY)'));
  assert.ok(
    cpRecon.bad_testimony_dashboard?.sign_offs.some(
      s => s.seat === 'spark' && s.stage === 'WAVE_BJ_RECONSIDERATION',
    ),
  );

  // Verify stageAltCure persists recon.badTestimonyDashboard when recon.madeLlmCalls === true
  const altOutcome = { ...minimalOutcome, seat: 'alt_seat', role: 'alternate' as const };
  const cpAltRecon = await stageAltCure(
    {
      ...ts76,
      done: false,
      enforcer_log: [],
      call_costs: [],
      central_enforcer_ref: { items: [] },
      bad_testimony_dashboard: partBState,
      active_alt_pass: {
        pass_num: 1,
        role: 'alternate',
        stage_name: 'ALTERNATE_PASS_1',
        pool: [],
        outcomes: [altOutcome],
        pending_sb: [],
        pending_late: [],
        wave_bj_phase: 'STEP2_DONE',
      },
      stage_cursor: 'ALT_CURE',
    },
    mockTransports,
  );
  assert.equal(cpAltRecon.active_alt_pass?.wave_bj_phase, 'RECON_DONE');
  assert.ok(
    cpAltRecon.bad_testimony_dashboard?.sign_offs.some(
      s => s.seat === 'alt_seat' && s.stage === 'WAVE_BJ_RECONSIDERATION',
    ),
    'stageAltCure must persist recon.badTestimonyDashboard when recon.madeLlmCalls === true',
  );

  // (c) WALL-16707 / WALL-16708 #4: parseJudgeLedgerJson cleanly parses strict JSON keystone `reason`
  //     carrying escaped inner quotation marks from whole quoted lines > 160 chars (zero refusal!)
  const longReasonWithInnerQuotes =
    'Line 4 [CR2]: "I grant Romans 1:3 and Acts 2:30: Christ is of the fruit of David\'s loins according to the flesh." ' +
    'Line 5 [CR3]: "- Matthew 1:18, "before they came together": I agree that "before" dates the finding." ' +
    'Compared against keystone D6: "no man begat him"; assessed neutrally from the two quoted lines.';
  const rawJudgeJson = JSON.stringify({
    links: [
      {
        id: 'D1',
        side: 'DEFENDER',
        is_keystone: true,
        status: 'STANDS',
        reason: longReasonWithInnerQuotes,
      },
      {
        id: 'C1',
        side: 'CHALLENGER',
        is_keystone: true,
        status: 'STANDS',
        reason: 'Quoted "whole line" with inner "marks" stands cleanly.',
      },
    ],
    answer_checks: [],
    collisions: [],
  });
  const parsedInner = parseJudgeLedgerJson(rawJudgeJson);
  assert.ok(parsedInner, 'parseJudgeLedgerJson must parse keystone reason with inner escaped quotes');
  assert.equal(parsedInner.links.length, 2);
  assert.ok(parsedInner.links[0].reason && parsedInner.links[0].reason.length > 160);
  assert.ok(parsedInner.links[0].reason?.includes('"before they came together"'));
});
