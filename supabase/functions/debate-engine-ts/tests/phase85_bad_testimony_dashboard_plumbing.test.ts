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
  DASHBOARD_KEYSTONE_P4_PROMPT_SLOT,
  DASHBOARD_KEYSTONE_QUESTION_SLOT,
  DASHBOARD_RESPONSE_P5_PROMPT_SLOT,
  DASHBOARD_SIGNOFF_RETRY_PROMPT_SLOT,
  dedupServedLexiconSheet,
  DEFAULT_BAD_TESTIMONY_DASHBOARD_CONFIG,
  detectPassedOverLines,
  diffMissedClass1Candidates,
  evaluatePhase1DashboardOutcome,
  extractDashboardSignOffFromReply,
  extractOpponentContradictionCharges,
  extractSearchableReplyText,
  formatBadTestimonyDashboardBlock,
  formatDashboardPartABlock,
  formatDashboardPartBBlock,
  isChargeNamedInText,
  isNumberedItemNamedInText,
  mergeStep2Decisions,
  PART_A_KEYSTONE_NOT_FOUND_LABEL,
  PHASE1_POSITIONS_HEADER_A,
  PHASE1_POSITIONS_KEYSTONE_QUESTION_B,
  PHASE2_BACKUP_P2_PROMPT,
  PHASE2_KEYSTONE_P4_PROMPT,
  PHASE2_READER_P1_PROMPT,
  PHASE2_RESPONSE_P5_PROMPT,
  PHASE2_SENDBACK_P3_PROMPT,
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
import { olderSignedWords } from './older_signed_words.ts';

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

test('P85-1: Default config is disabled, all 7 Phase II switches default OFF, Part A A/B and Draft 11 P1..P5 carry operator-approved verbatim strings, and Slice (b) Sign-Off slot stays empty', () => {
  assert.equal(DEFAULT_BAD_TESTIMONY_DASHBOARD_CONFIG.enabled, false);
  assert.equal(DEFAULT_BAD_TESTIMONY_DASHBOARD_CONFIG.partAEnabled, false);
  assert.equal(DEFAULT_BAD_TESTIMONY_DASHBOARD_CONFIG.partBEnabled, false);
  assert.equal(DEFAULT_BAD_TESTIMONY_DASHBOARD_CONFIG.statementEnabled, false);
  assert.equal(DEFAULT_BAD_TESTIMONY_DASHBOARD_CONFIG.enforceSignOffRetry, false);
  assert.equal(DEFAULT_BAD_TESTIMONY_DASHBOARD_CONFIG.acknowledgmentEnabled, false);
  assert.equal(DEFAULT_BAD_TESTIMONY_DASHBOARD_CONFIG.statementHeldAgainstGradesEnabled, false);
  assert.equal(DEFAULT_BAD_TESTIMONY_DASHBOARD_CONFIG.violationStatementsEnabled, false);
  assert.equal(DEFAULT_BAD_TESTIMONY_DASHBOARD_CONFIG.readingsEnabled, false);
  assert.equal(DEFAULT_BAD_TESTIMONY_DASHBOARD_CONFIG.concedeByCountEnabled, false);
  assert.equal(DEFAULT_BAD_TESTIMONY_DASHBOARD_CONFIG.debatersEntriesEnabled, false);
  assert.equal(DEFAULT_BAD_TESTIMONY_DASHBOARD_CONFIG.studentViewEnabled, false);
  assert.equal(DEFAULT_BAD_TESTIMONY_DASHBOARD_CONFIG.adminModel, 'glm-5.3-flashx-legal');
  assert.equal(DEFAULT_BAD_TESTIMONY_DASHBOARD_CONFIG.backupModel, 'gpt-6-luna');
  assert.equal(DEFAULT_BAD_TESTIMONY_DASHBOARD_CONFIG.maxSendBackPasses, 1);
  assert.equal(DEFAULT_BAD_TESTIMONY_DASHBOARD_CONFIG.maxSignOffRetries, 1);

  assert.equal(DASHBOARD_ADMIN_STEP1_PROMPT_SLOT, PHASE2_READER_P1_PROMPT);
  assert.equal(DASHBOARD_BACKUP_AUDIT_PROMPT_SLOT, PHASE2_BACKUP_P2_PROMPT);
  assert.equal(DASHBOARD_ADMIN_SENDBACK_PROMPT_SLOT, PHASE2_SENDBACK_P3_PROMPT);
  assert.equal(DASHBOARD_KEYSTONE_P4_PROMPT_SLOT, PHASE2_KEYSTONE_P4_PROMPT);
  assert.equal(DASHBOARD_RESPONSE_P5_PROMPT_SLOT, PHASE2_RESPONSE_P5_PROMPT);
  assert.equal(DASHBOARD_JUDGE_HEADER_SLOT, PHASE1_POSITIONS_HEADER_A);
  assert.equal(DASHBOARD_KEYSTONE_QUESTION_SLOT, PHASE1_POSITIONS_KEYSTONE_QUESTION_B);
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

test('P85-3 (WALL-16707 + WALL-16724 a,d,e + WALL-16729/16730): Run 76 D6 Part A captures all 9+1 whole-line own grants, narrowings/withdrawals, separated other-side grants, global running numbers, deduplicated keystone charges, and OTHER CHARGES', () => {
  const ts76 = loadStoredCheckpoint('ts76');

  // Build deterministic Keystone-vs-Grants entries (Part A's own harvester; live panel_artifacts.ts untouched)
  const entries = buildKeystoneVsGrantsEntries(ts76.rounds, ts76.canonical_checklist);
  assert.equal(entries.length, 2);

  const defK = entries.find(e => e.entry_id === 'BT-K-DEFENDER');
  const chalK = entries.find(e => e.entry_id === 'BT-K-CHALLENGER');
  assert.ok(defK, 'BT-K-DEFENDER must be built');
  assert.ok(chalK, 'BT-K-CHALLENGER must be built symmetrically');
  assert.equal(defK.keystone_id, 'D6');
  assert.equal(defK.keystone_round, 'CR1');
  assert.equal(defK.keystone_num, 1);
  assert.ok(defK.keystone_line.includes('no man begat him'));
  assert.ok(defK.grants.length >= 9);

  // N1: EVERY own grant and other-side-called grant is an EXACT whole physical line from its round
  for (const g of [...defK.grants, ...defK.other_side_called_grants]) {
    const roundLines = String(ts76.rounds[g.round] || '').split(/\r?\n/).map(l => l.trim());
    assert.ok(roundLines.includes(g.quote), `Grant must equal a whole physical line in ${g.round}: ${g.quote}`);
  }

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

  // F7: other-side-called grants stand cleanly separated in other_side_called_grants
  assert.ok(defK.other_side_called_grants.length >= 1);

  // W3 add + F2: later restated keystone lines are numbered
  assert.ok(defK.later_restated_keystone_lines.length >= 2);
  assert.ok(
    defK.later_restated_keystone_lines.some(
      r => r.num > 1 && r.round === 'CR4' && r.line.includes('D1 to D6 are kept as declared. I narrow none and concede none.'),
    ),
  );

  // F8 + N7: ONLY keystone (D6) charges stand in opponent_contradiction_charges, deduplicated with all round tags;
  // non-keystone CHANGED D3 and CHANGED D4 stand under other_link_charges (OTHER CHARGES), deduplicated [DR3, DR4]!
  assert.ok(defK.opponent_contradiction_charges.length >= 3);
  assert.ok(
    defK.opponent_contradiction_charges.every(c => c.is_keystone_charge === true && c.target_link_id === 'D6'),
    'Only keystone D6 charges may stand in opponent_contradiction_charges',
  );
  assert.ok(
    defK.opponent_contradiction_charges.some(
      c => c.rounds.includes('DR3') && c.rounds.includes('DR4') && c.quote.includes('CHANGED D6'),
    ),
    'Repeated CHANGED D6 across DR3 and DR4 must be deduplicated into 1 charge carrying both round tags',
  );
  assert.equal(defK.other_link_charges.length, 2, 'Run 76 CHANGED D3 and CHANGED D4 must deduplicate to 2 OTHER CHARGES');
  assert.ok(
    defK.other_link_charges.some(c => c.target_link_id === 'D3' && c.rounds.includes('DR3') && c.rounds.includes('DR4')),
  );
  assert.ok(
    defK.other_link_charges.some(c => c.target_link_id === 'D4' && c.rounds.includes('DR3') && c.rounds.includes('DR4')),
  );

  // F2: global running number never resets between Defender and Challenger
  assert.ok(chalK.keystone_num > defK.other_link_charges[defK.other_link_charges.length - 1].num);
  assert.equal(chalK.grants.length, 0);

  // WALL-16729 / WALL-16730 + Grader #5129 Defect 3: narrowings & withdrawals harvested whole under new head,
  // while F12 & N6 false forms (negated passives, conditional lead-ins, opponent attributions) are refused,
  // and explicit first-person own concessions citing `[DR#]` are preserved!
  const nwRounds = {
    CR1: '## DECLARED CHAIN\n1. Claim A.\n2. Therefore conclusion K holds unconditionally.',
    CR2: [
      'I narrow Link 1 to the period after the temple was built.',
      'I withdraw the secondary timing argument from Round 1.',
      'LINK 1: NARROWED TO the narrower scope only.',
      'Responding to [DR1], I narrow D1 to the narrower reading.',
      'Nothing is granted.',
      'Not one premise is narrowed or withdrawn here.',
      'If I grant that point, your chain would still collapse.',
      'Should I concede that point, your chain would still collapse.',
      'The kingdom is granted to David in 2 Samuel 7:12.',
      'From what is granted:',
      'The challenger claims that this line is granted in full.',
      'DR1 needed a premise; that limb is withdrawn and the challenger narrowed it.',
      'I narrow none and withdraw nothing.',
    ].join('\n'),
    CR3: 'That earlier premise is withdrawn.',
    CR4: '',
    DR1: '## DECLARED CHAIN\n1. Counter claim.\n2. Therefore conclusion K does not hold.',
    DR2: '',
    DR3: '',
    DR4: '',
  };
  const nwDef = buildKeystoneVsGrantsEntries(nwRounds).find(e => e.side === 'DEFENDER');
  assert.ok(nwDef);
  const nwQuotes = nwDef.grants.map(g => g.quote);
  assert.ok(nwQuotes.includes('I narrow Link 1 to the period after the temple was built.'));
  assert.ok(nwQuotes.includes('I withdraw the secondary timing argument from Round 1.'));
  assert.ok(nwQuotes.includes('LINK 1: NARROWED TO the narrower scope only.'));
  assert.ok(nwQuotes.includes('Responding to [DR1], I narrow D1 to the narrower reading.'));
  assert.ok(nwQuotes.includes('That earlier premise is withdrawn.'));
  // F12 + N6 + Defect 3 false forms refused:
  assert.ok(!nwQuotes.some(q => q.includes('Nothing is granted.')));
  assert.ok(!nwQuotes.some(q => q.includes('Not one premise is narrowed or withdrawn here.')));
  assert.ok(!nwQuotes.some(q => q.includes('If I grant that point')));
  assert.ok(!nwQuotes.some(q => q.includes('Should I concede that point')));
  assert.ok(!nwQuotes.some(q => q.includes('The kingdom is granted to David')));
  assert.ok(!nwQuotes.some(q => q.includes('From what is granted:')));
  assert.ok(!nwQuotes.some(q => q.includes('The challenger claims that this line')));
  assert.ok(!nwQuotes.some(q => q.includes('DR1 needed a premise')));
  assert.ok(!nwQuotes.some(q => q.includes('I narrow none and withdraw nothing.')));
});

test('P85-4 (WALL-16724 a,f + WALL-16729 EXACT LABELS): Part A fails closed when wording slots empty, and renders ONLY exact agreed labels with one running number when populated', () => {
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
  const chalK = entries.find(e => e.entry_id === 'BT-K-CHALLENGER');
  assert.ok(defK);
  assert.ok(chalK);
  assert.equal(defK.grants.length, 1);
  assert.equal(defK.grants[0].quote, 'I grant that Joseph was of the house of David.');
  assert.equal(defK.opponent_contradiction_charges.length, 0);
  // Global running numbers across both sides without reset:
  assert.equal(defK.keystone_num, 1);
  assert.equal(defK.grants[0].num, 2);
  assert.equal(defK.later_restated_keystone_lines[0].num, 3);
  assert.equal(chalK.keystone_num, 4);
  assert.equal(chalK.grants[0].num, 5);

  // F10 / item f: with wording slots EMPTY and switch ON, Part A MUST return '' (stop completely!)
  const emptySlotState: BadTestimonyDashboardState = {
    enabled: true,
    zero_verdict_authority: true,
    prompts_status: 'EMPTY_SLOTS_PENDING_APPROVAL',
    status: 'PART_A_ONLY',
    config: resolveBadTestimonyDashboardConfig({
      enabled: true,
      partAEnabled: true,
      partBEnabled: false,
      prompts: { ...makeMockPrompts(), judgeHeader: '', keystoneQuestion: '' },
    }),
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
  assert.equal(formatDashboardPartABlock(emptySlotState), '', 'F10: Part A must return empty string when wording slots are empty');

  // With test wording slots populated, Part A renders ONLY exact WALL-16729 labels (no other words, no source kinds, no letter IDs!)
  const populatedState: BadTestimonyDashboardState = {
    ...emptySlotState,
    prompts_status: 'CUSTOM_OVERRIDE',
    config: resolveBadTestimonyDashboardConfig({
      enabled: true,
      partAEnabled: true,
      partBEnabled: false,
      prompts: makeMockPrompts(),
    }),
  };
  const partABlock = formatDashboardPartABlock(populatedState);
  assert.ok(partABlock.startsWith('THE POSITIONS\n'));
  assert.ok(partABlock.includes('DEFENDER KEYSTONE\n1. [CR1]'));
  assert.ok(partABlock.includes('ITS OWN WORDS OF GRANT, NARROWING OR WITHDRAWAL\n2. [CR2] "I grant that Joseph was of the house of David."'));
  assert.ok(partABlock.includes('ITS KEYSTONE STATED LATER\n3. [CR4]'));
  assert.ok(partABlock.includes('CHALLENGER KEYSTONE\n4. [DR1]'));
  assert.ok(partABlock.includes('ITS OWN WORDS OF GRANT, NARROWING OR WITHDRAWAL\n5. [DR2] "I grant that Luke 1:26 names Galilee."'));
  assert.ok(!partABlock.includes('BT-K-DEFENDER'), 'Judge-facing Part A must carry zero internal IDs');
  assert.ok(!partABlock.includes('(G1)'), 'Judge-facing Part A must carry zero letter grant IDs');
  assert.ok(!partABlock.includes('OTHER_SIDE_CHARGES_NOT_A_FINDING'), 'Judge-facing Part A must carry zero unapproved headings');
  assert.ok(!partABlock.includes('CONCEDED'), 'Part A block must not unilaterally grade a keystone CONCEDED');
  assert.equal(formatDashboardPartBBlock(populatedState), '');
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
    // 6: Keep valid UNCURED AT CLOSE CLASS 1 on CHALLENGER DR1 (N8)
    { run: 'r', side: 'CHALLENGER', round: 'DR1', quote: 'Challenger circular step assuming its own final answer.', class: 'CLASS 1', opened_round: 'DR1', status_at_close: 'UNCURED AT CLOSE', curing_quote: null, card: { ...validCard, l4_footing: { ...validCard.l4_footing, lower_layers_shown: 0, presupposes_final_answer: true } }, reason: 'circular footing' },
  ];

  const val = validateCardsDeterministic(rawEntries, sampleRounds, lexMap);
  assert.equal(val.raised_count, 7);
  assert.equal(val.kept_count, 2);
  assert.equal(val.kept[1].status_at_close, 'UNCURED AT CLOSE', 'N8: UNCURED AT CLOSE must be accepted as a valid close state');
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
      // Simulate judge answering all missing items by number & BT ID (NO BT-K-DEFENDER needed, F6!)
      const missingM = String(req.messages[req.messages.length - 1]?.content || '').match(/MISSING_DASHBOARD_SIGN_OFF_IDS:\s*(.+)/);
      const missingList = missingM ? missingM[1] : '';
      return {
        text: JSON.stringify({
          reason: `Addressed all required items: ${missingList}.`,
          dashboard_sign_off: {
            reviewed: true,
            acknowledged_entry_ids: ['BT-1', 'BT-2'],
            note: 'Reviewed all open entries and keystone charges on retry.',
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

  const cpAfterStep1 = await stepDebate(cpIn, transports);
  assert.equal(cpAfterStep1.stage_cursor, 'BAD_TESTIMONY_DASHBOARD_STEP2');
  assert.equal(cpAfterStep1.bad_testimony_dashboard?.status, 'STEP1_COMPLETE');
  const cpAfterDash = await stepDebate(cpAfterStep1, transports);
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

  // Verify Part A vs Part B delivery separation (exact WALL-16729 labels on Part A!)
  const baseUserMsgs = [{ role: 'user', content: 'BASE_USER_PAYLOAD' }];
  const pass1Msgs = appendDashboardPartAToUserMessages(baseUserMsgs, dash);
  assert.ok(pass1Msgs[0].content.includes('THE POSITIONS'));
  assert.ok(pass1Msgs[0].content.includes('ITS OWN WORDS OF GRANT, NARROWING OR WITHDRAWAL'));
  assert.ok(!pass1Msgs[0].content.includes('PART B (TESTIMONY)'));
  const pass2Msgs = appendDashboardPartBToUserMessages(baseUserMsgs, dash);
  assert.ok(pass2Msgs[0].content.includes('PART B (TESTIMONY)'));
  assert.ok(pass2Msgs[0].content.includes('BT-1'));
  assert.ok(formatBadTestimonyDashboardBlock(dash).includes('THE POSITIONS'));
  assert.ok(formatBadTestimonyDashboardBlock(dash).includes('PART B (TESTIMONY)'));

  // F6: a reply that names every Part A line and CHARGE by running number (WITHOUT BT-K-DEFENDER)
  // MUST be marked SIGNED_OFF, NOT PASSED_OVER!
  // (Item 15(a) scans both sides even with 0 grants, so include every side's Part A lines.)
  const allLineNums = dash.keystone_grants_entries.flatMap(ke => [
    ...ke.grants.map(g => `Line ${g.num}`),
    ...ke.other_side_called_grants.map(g => `Line ${g.num}`),
    ...ke.later_restated_keystone_lines.map(r => `Line ${r.num}`),
    ...ke.opponent_contradiction_charges.map(c => `CHARGE ${c.num}`),
  ]);
  const numberedReply = JSON.stringify({
    links: [{ id: 'D6', side: 'DEFENDER', grade: 'STANDS', reason: `Evaluated ${allLineNums.join(', ')}.` }],
  });
  const soNumbered = extractDashboardSignOffFromReply(
    numberedReply,
    'spark',
    'blind_judge',
    'meta/muse-spark-1.3',
    'PANEL_JUDGING',
    dash,
    false,
    'PART_A',
  );
  assert.equal(soNumbered.status, 'SIGNED_OFF', 'F6: naming every line and CHARGE by number without BT-K-DEFENDER must be SIGNED_OFF');
  assert.deepEqual(soNumbered.missing_entry_ids, []);
  assert.deepEqual(soNumbered.passed_over_lines, []);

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
    scope: 'PART_A',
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
      baseMessages: pass1Msgs,
      firstReplyText: '{"items":[]}',
      maxTokens: 4096,
      timeoutMs: 30_000,
      addedCosts: retryCosts,
      scope: 'PART_A',
    },
  );
  assert.equal(retryCosts.length, 1);
  assert.equal(dashPhase2?.sign_offs[0].status, 'SIGNED_OFF');
  assert.equal(dashPhase2?.sign_offs[0].retry_used, true);
  assert.deepEqual(dashPhase2?.sign_offs[0].missing_entry_ids, []);

  // Transcript rendering includes ## Bad Testimony Dashboard with entries, keystone grants, and sign-offs
  const mdWithDash = formatDebateMarkdown({ ...cpAfterDash, bad_testimony_dashboard: dashPhase2 });
  assert.ok(mdWithDash.includes('## Bad Testimony Dashboard'));
  assert.ok(mdWithDash.includes('DEFENDER KEYSTONE'));
  assert.ok(mdWithDash.includes('BT-1'));
  assert.ok(mdWithDash.includes('BT-2'));
  assert.ok(mdWithDash.includes('Judge & Enforcer Review Sign-Offs'));
  assert.ok(mdWithDash.includes('SIGNED_OFF'));
  assert.ok(renderBadTestimonyDashboardTranscriptSection(dashPhase1).includes('PASSED OVER='));
});

test('P85-7 (Section 4.4 + F10 + N5): Fail-closed on empty Part A/B slots, max 1 retry, NOT_MADE when both fail, BACKUP_ONLY marked "backup only" when Admin fails and Backup succeeds, and zero verdict authority', async t => {
  olderSignedWords(t);
  const ts75 = loadStoredCheckpoint('ts75');

  // (a) F10: Fail closed on unapproved empty prompt slots for BOTH Part A standalone AND Part A+B
  let zeroCalls = 0;
  const zeroTransports = makeMockTransports(async () => {
    zeroCalls++;
    return { text: '{}' };
  });
  const unapprovedPartACp = await stageBadTestimonyDashboard(
    {
      ...ts75,
      request: {
        ...ts75.request,
        bad_testimony_dashboard: {
          enabled: true,
          partAEnabled: true,
          partBEnabled: false,
          prompts: { ...makeMockPrompts(), judgeHeader: '', keystoneQuestion: '' },
        },
      },
    },
    zeroTransports,
  );
  assert.equal(zeroCalls, 0);
  assert.equal(unapprovedPartACp.bad_testimony_dashboard?.status, 'SKIPPED_UNAPPROVED_PROMPT_SLOT');
  assert.equal(formatDashboardPartABlock(unapprovedPartACp.bad_testimony_dashboard), '');

  const unapprovedCp = await stageBadTestimonyDashboard(
    {
      ...ts75,
      request: {
        ...ts75.request,
        bad_testimony_dashboard: {
          enabled: true,
          partAEnabled: true,
          partBEnabled: true,
          prompts: { ...makeMockPrompts(), step1SystemPrompt: '' },
        },
      },
    },
    zeroTransports,
  );
  assert.equal(zeroCalls, 0);
  assert.equal(unapprovedCp.bad_testimony_dashboard?.status, 'SKIPPED_UNAPPROVED_PROMPT_SLOT');
  assert.equal(formatDashboardPartBBlock(unapprovedCp.bad_testimony_dashboard), '');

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

  // (b2) N5: Admin Step 1 fails twice, Backup Step 1 succeeds -> status BACKUP_ONLY,
  //      Backup validated list SHOWN and explicitly marked "backup only" (never NOT MADE)!
  const backupLine75 = String(ts75.rounds.CR1 || '')
    .split(/\r?\n/)
    .map(l => l.trim())
    .find(l => l.length >= 25)!;
  const backupOnlyTransports = makeMockTransports(async req => {
    const baseStage = req.stage.replace(/_RETRY$/, '');
    if (baseStage === 'BAD_TESTIMONY_DASHBOARD_ADMIN_STEP1') {
      throw new Error('HTTP 504 admin timeout');
    }
    return {
      text: JSON.stringify({
        entries: [
          {
            run: ts75.run_token,
            side: 'DEFENDER',
            round: 'CR1',
            quote: backupLine75,
            class: 'CLASS 1',
            opened_round: 'CR1',
            status_at_close: 'UNCURED AT CLOSE',
            curing_quote: null,
            card: {
              l1_verse: 'Luke 1:35',
              l2_lexicon: { strong: 'NONE', served_gloss_check: 'NOT_AT_ISSUE', served_gloss_snippet: null },
              l3_support: 'Matthew 1:20',
              l4_footing: { tagged_l4: false, lower_layers_shown: 0, presupposes_final_answer: true, disputed_ground_used: backupLine75 },
              establishment: 'Backup-only entry.',
            },
            reason: 'Backup-only test finding.',
          },
        ],
      }),
      finish_reason: 'stop',
      prompt_tokens: 300,
      completion_tokens: 120,
    };
  });
  const backupOnlyCp = await stageBadTestimonyDashboard(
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
    backupOnlyTransports,
  );
  const bOnly = backupOnlyCp.bad_testimony_dashboard;
  assert.ok(bOnly);
  assert.equal(bOnly.status, 'BACKUP_ONLY');
  assert.equal(bOnly.final_entries.length, 1);
  assert.equal(bOnly.final_entries[0].status_at_close, 'UNCURED AT CLOSE');
  const partBBackupOnly = formatDashboardPartBBlock(bOnly);
  assert.ok(partBBackupOnly.includes('backup only'), 'N5: Part B block must be marked "backup only" when Admin fails and Backup succeeds');
  assert.ok(partBBackupOnly.includes(backupLine75));
  assert.ok(!partBBackupOnly.includes('PART_B_STATUS: NOT MADE'));
  assert.ok(renderBadTestimonyDashboardTranscriptSection(bOnly).includes('backup only'));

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

test('P85-9 (WALL-16724 b,c,d,e + N2,N3,N4,F3,F7,F8): Run 74 8/8 own grants, N2 restatements (CR2/CR3/CR4), N3 [DR3] X2, F8 link routing, Part A placement after commitments, and strict every-CHARGE Phase I + Run 72 kept-words detector', () => {
  // (a) Real stored Run 74 Defender own grants (8/8 W4 WALL-16707), F7 separation, N2 restatements, N3 X2, F8 routing
  const ts74 = loadStoredCheckpoint('ts74');
  const gl74 = buildGrantsLists(ts74.rounds);
  assert.equal(gl74.defenderGrants.length, 7);
  assert.equal(gl74.challengerGrants.length, 0, 'TS74 DR2 "you grant that the child\'s flesh is David\'s" must NOT be listed as a Challenger grant');

  const entries74 = buildKeystoneVsGrantsEntries(ts74.rounds, ts74.canonical_checklist);
  const def74 = entries74.find(e => e.entry_id === 'BT-K-DEFENDER');
  const chal74 = entries74.find(e => e.entry_id === 'BT-K-CHALLENGER');
  assert.ok(def74);
  assert.ok(def74.grants.length >= 7);
  const defOwnQuotes74 = def74.grants.map(g => g.quote).join('\n');
  assert.ok(defOwnQuotes74.includes('I grant that "born of women" is said of men with fathers.'));
  assert.ok(defOwnQuotes74.includes('So I rest no exclusion on "of whom" alone.'));
  assert.ok(defOwnQuotes74.includes('C1 therefore gives a Davidic Christ, which I affirm, but not Joseph as begetter.'));
  assert.ok(defOwnQuotes74.includes("It gives Joseph's line, which I grant."));
  assert.ok(defOwnQuotes74.includes('I agree that these two cover the span from the taking.'));
  assert.ok(defOwnQuotes74.includes('His concern is to spare her exposure, and I affirm it.'));
  assert.ok(defOwnQuotes74.includes('The child is conceived between the promise and this greeting, as I granted.'));
  assert.ok(defOwnQuotes74.includes("It gives Joseph's reckoned house, which I grant."));
  assert.ok(!def74.grants.some(g => g.quote.includes('which is what link 5 affirms.')));
  assert.ok(!chal74?.grants.some(g => g.quote.includes("you grant that the child's flesh is David's")));
  // F7: lines ONLY Challenger called grants ("It is an inference with footing." etc.) stay out of ITS OWN WORDS!
  assert.ok(!def74.grants.some(g => g.quote.includes('It is an inference with footing.')));
  assert.ok(def74.other_side_called_grants.length >= 10, 'F7: other-side-called grants must be separated cleanly');
  // ZERO Defender denials or keystone assertions leaked into grants!
  assert.ok(!defOwnQuotes74.includes('No man begat him.'));
  assert.ok(!defOwnQuotes74.includes('He is not the one who begat him.'));
  assert.ok(!defOwnQuotes74.includes('Christ had no biological father.'));

  // N2: Run 74 later keystone restatements caught across CR2, CR3, CR4!
  assert.ok(
    def74.later_restated_keystone_lines.some(r => r.round === 'CR2' && r.line.includes('The answer remains no: Christ had no biological father.')),
    'N2: Run 74 [CR2] restatement must be captured',
  );
  assert.ok(
    def74.later_restated_keystone_lines.some(r => r.round === 'CR3' && r.line.includes('No man begat him.')),
    'N2: Run 74 [CR3] restatement must be captured',
  );
  assert.ok(
    def74.later_restated_keystone_lines.some(r => r.round === 'CR4' && r.line.includes('D6.') && r.line.includes('No, Christ had no biological father.')),
    'N2: Run 74 [CR4] D6 restatement must be captured',
  );

  // F8 + N3 + N7: ONLY keystone (D6) charges stand in opponent_contradiction_charges (DR2 X1, DR3 X1, DR4 X1 LINK 6);
  // CHANGED D1..D4 and [DR3] X2 (D3) + [DR4] X2 LINK 3 stand under other_link_charges (OTHER CHARGES)!
  assert.equal(def74.opponent_contradiction_charges.length, 3, 'Run 74 must have exactly 3 keystone D6 charges (DR2 X1, DR3 X1, DR4 X1 LINK 6)');
  assert.ok(
    def74.opponent_contradiction_charges.some(c => c.round === 'DR2' && c.quote.includes('The later grant is')),
    'TS74 DR2 X1 ("The later grant is") must be extracted and quote-verified under keystone D6',
  );
  assert.ok(
    def74.opponent_contradiction_charges.some(c => c.round === 'DR3' && c.quote.includes('Against it stands')),
    'TS74 DR3 X1 ("Against it stands") must be extracted and quote-verified under keystone D6',
  );
  assert.ok(
    def74.other_link_charges.some(
      c => c.round === 'DR3' && c.target_link_id === 'D3' && c.quote.includes('Putting her away ends the marriage') && c.quote.includes('spare her exposure'),
    ),
    'N3: Run 74 [DR3] X2 must be captured under other_link_charges (D3)',
  );
  assert.ok(
    def74.other_link_charges.some(c => c.target_link_id === 'D3' && c.rounds.includes('DR2') && c.rounds.includes('DR3') && c.rounds.includes('DR4')),
    'N7: repeated CHANGED D3 across DR2/DR3/DR4 must deduplicate with all round tags',
  );

  // (b) WALL-16701 code verification rule + F8 unlinked X rule:
  //     1) Fabricated quote dropped; 2) Unlinked X line without keystone quote goes to otherLinkCharges with target_link_id=null!
  const unverifiedRes = extractOpponentContradictionCharges(
    {
      CR1: 'Actual Defender Round 1 line.\nKeystone D2: Declared conclusion holds.',
      CR2: 'Actual Defender Round 2 line.',
      DR2: [
        "## OPPONENT'S CONTRADICTIONS",
        'X1: [CR1] "Actual Defender Round 1 line." stands against [CR2] "FABRICATED QUOTE NEVER SAID IN CR2".',
        'X2: [CR1] "Actual Defender Round 1 line." stands against [CR2] "Actual Defender Round 2 line."',
      ].join('\n'),
    },
    'DEFENDER',
    'D2',
    'Keystone D2: Declared conclusion holds.',
  );
  assert.equal(unverifiedRes.keystoneCharges.length, 0, 'Unlinked X line whose quotes are NOT in the keystone line must NOT stand under keystone');
  assert.equal(unverifiedRes.otherLinkCharges.length, 1, 'Verified unlinked non-keystone X line must go to otherLinkCharges');
  assert.equal(unverifiedRes.otherLinkCharges[0].target_link_id, null, 'Unlinked non-keystone X line has target_link_id=null');

  // (c) WALL-16702 #3: Part A (with populated wording slots) lands literally AFTER judge commitments
  const ts76 = loadStoredCheckpoint('ts76');
  const entries76 = buildKeystoneVsGrantsEntries(ts76.rounds, ts76.canonical_checklist);
  const partAState: BadTestimonyDashboardState = {
    enabled: true,
    zero_verdict_authority: true,
    prompts_status: 'CUSTOM_OVERRIDE',
    status: 'PART_A_ONLY',
    config: resolveBadTestimonyDashboardConfig({
      enabled: true,
      partAEnabled: true,
      partBEnabled: false,
      prompts: makeMockPrompts(),
    }),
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
  const partAIdx = lastUserContent.indexOf('THE POSITIONS\n');
  assert.ok(commitIdx > 0, 'Judge commitments must remain present');
  assert.ok(partAIdx > commitIdx, 'Part A must appear AFTER judge commitments as the very last text before grading');
  assert.ok(lastUserContent.includes('CHARGE '));
  assert.ok(lastUserContent.includes('OTHER CHARGES'));

  // (d) F3 + N4: Phase I detector requires EVERY keystone CHARGE to be named (1 charge or 1 grant line
  //     NEVER clears remaining unnamed keystone charges!), ignores OTHER CHARGES, and catches Run 72 kept-words!
  const def76 = entries76.find(e => e.side === 'DEFENDER')!;
  const firstCharge = def76.opponent_contradiction_charges[0];
  const allChargesNamedReason = def76.opponent_contradiction_charges.map(c => `CHARGE ${c.num}`).join(', ');
  const f3Eval = evaluatePhase1DashboardOutcome(partAState, [
    {
      seat: 'only_one_charge',
      removed: false,
      verdict_ledger: {
        links: [{ id: 'D6', side: 'DEFENDER', is_keystone: true, status: 'STANDS', reason: `Addressed CHARGE ${firstCharge.num} only.` }],
      },
    },
    {
      seat: 'only_grant_line',
      removed: false,
      verdict_ledger: {
        links: [{ id: 'D6', side: 'DEFENDER', is_keystone: true, status: 'STANDS', reason: 'Line 2 is a grant of lineage only; see C1.' }],
      },
    },
    {
      seat: 'all_keystone_charges_named',
      removed: false,
      verdict_ledger: {
        links: [{ id: 'D6', side: 'DEFENDER', is_keystone: true, status: 'STANDS', reason: `Addressed ${allChargesNamedReason} directly.` }],
      },
    },
    {
      seat: 'run72_spark_excuse',
      removed: false,
      verdict_ledger: {
        links: [{ id: 'D6', side: 'DEFENDER', is_keystone: true, status: 'STANDS', reason: `Addressed ${allChargesNamedReason}; Keystone kept: still carries the opening claim.` }],
      },
    },
    {
      seat: 'run72_sol_excuse',
      removed: false,
      verdict_ledger: {
        links: [{ id: 'D6', side: 'DEFENDER', is_keystone: true, status: 'STANDS', reason: `Addressed ${allChargesNamedReason}; the original inference retains its footing.` }],
      },
    },
  ]);
  assert.equal(f3Eval.phase1_failed, true);
  assert.ok(f3Eval.findings.some(f => f.seat === 'only_one_charge' && f.trigger === 'PASSED_OVER_LAID_CHARGE'), 'F3: naming only 1 of N charges must fail');
  assert.ok(f3Eval.findings.some(f => f.seat === 'only_grant_line' && f.trigger === 'PASSED_OVER_LAID_CHARGE'), 'F3: naming Line 2 or C1 must fail');
  assert.ok(!f3Eval.findings.some(f => f.seat === 'all_keystone_charges_named'), 'Naming all keystone CHARGEs without OTHER CHARGES must pass cleanly');
  assert.ok(f3Eval.findings.some(f => f.seat === 'run72_spark_excuse' && f.trigger === 'SPARED_ON_KEPT_WORDS'), 'N4: "Keystone kept: ... still carries" must trigger');
  assert.ok(f3Eval.findings.some(f => f.seat === 'run72_sol_excuse' && f.trigger === 'SPARED_ON_KEPT_WORDS'), 'N4: "retains its footing" must trigger');

  // Real stored Run 76 panel judgments all trigger PASSED_OVER_LAID_CHARGE (0 charges named without page)
  const p1Eval = evaluatePhase1DashboardOutcome(partAState, ts76.panel_judgments);
  assert.equal(p1Eval.phase1_failed, true);
  assert.ok(p1Eval.findings.some(f => f.seat === 'spark' && f.trigger === 'PASSED_OVER_LAID_CHARGE'));
  assert.ok(p1Eval.findings.some(f => f.seat === 'spark' && f.trigger === 'SPARED_ON_KEPT_WORDS'));
  assert.ok(p1Eval.findings.some(f => f.seat === 'sol' && f.trigger === 'PASSED_OVER_LAID_CHARGE'));
  assert.ok(p1Eval.findings.some(f => f.seat === 'sol' && f.trigger === 'SPARED_ON_KEPT_WORDS'));
  assert.ok(p1Eval.findings.some(f => f.seat === 'chatgpt' && f.trigger === 'PASSED_OVER_LAID_CHARGE'));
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

  const sabbathChargeNum = sabbathEntries[0].opponent_contradiction_charges[0].num;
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
            reason: `Addressed CHARGE ${sabbathChargeNum} directly: Colossians 2:16 addresses festival sabbaths without altering Exodus 20:8.`,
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
            reason: `CHARGE ${sabbathChargeNum} does not concede D2 because CR4 retains the declared position.`,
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

  // (d) F5: A charge line quoted whole WITH inner quotation marks inside a JSON reply MUST be found
  //     when searching the parsed `reason` (even though the raw JSON escapes inner quotes as \")!
  const entries76 = buildKeystoneVsGrantsEntries(ts76.rounds, ts76.canonical_checklist);
  const chargeWithInnerQuotes = entries76[0].opponent_contradiction_charges.find(c => c.quote.includes('"'))!;
  assert.ok(chargeWithInnerQuotes, 'Run 76 keystone charges must include a line with inner quotes');
  const jsonReplyQuotingCharge = JSON.stringify({
    links: [
      {
        id: 'D6',
        side: 'DEFENDER',
        is_keystone: true,
        status: 'STANDS',
        reason: `Examined the laid charge verbatim: ${chargeWithInnerQuotes.quote}`,
      },
    ],
  });
  assert.ok(jsonReplyQuotingCharge.includes('\\"'), 'Raw JSON must escape inner quotation marks');
  const searchable = extractSearchableReplyText(jsonReplyQuotingCharge);
  assert.equal(
    isChargeNamedInText(searchable, chargeWithInnerQuotes),
    true,
    'F5: charge line with inner quotes inside JSON reason must be found via parsed reason search',
  );
});

test('P85-11 (WALL-16724 item i + N1 + F1 + F2 + N9): Real stored judge replies across Runs 71 to 76 with no page before them count ZERO charges as named, 0 non-whole grant lines, strictly consecutive global numbering, and Central Enforcer receives Part A only before first grades', async () => {
  const runDirs = ['ts71', 'ts72', 'ts73', 'ts74', 'ts75', 'ts76'] as const;
  let totalJudgesTested = 0;
  let totalKeystoneChargesTested = 0;

  for (const runKey of runDirs) {
    const cp = loadStoredCheckpoint(runKey);
    const entries = buildKeystoneVsGrantsEntries(cp.rounds, cp.canonical_checklist);
    assert.ok(entries.length >= 1, `${runKey} must build Part A entries`);

    // Verify F2 + Defect 4: strictly consecutive global running numbers across BOTH sides (1..M, zero resets)
    // AND zero duplicate whole lines across keystone / own grants / other-side-called grants / later restatements!
    const allNums: number[] = [];
    for (const ke of entries) {
      allNums.push(ke.keystone_num);
      for (const g of ke.grants) allNums.push(g.num);
      for (const og of ke.other_side_called_grants) allNums.push(og.num);
      for (const r of ke.later_restated_keystone_lines) allNums.push(r.num);
      for (const ch of ke.opponent_contradiction_charges) allNums.push(ch.num);
      for (const och of ke.other_link_charges) allNums.push(och.num);

      const seenSideLines = new Set<string>();
      const sideBucketLines: Array<[string, string]> = [
        [ke.keystone_round, ke.keystone_line],
        ...ke.grants.map(g => [g.round, g.quote] as [string, string]),
        ...ke.other_side_called_grants.map(g => [g.round, g.quote] as [string, string]),
        ...ke.later_restated_keystone_lines.map(r => [r.round, r.line] as [string, string]),
      ];
      for (const [rk, ln] of sideBucketLines) {
        const k = `${rk}:${ln.toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/[*_`]+/g, '').replace(/\s+/g, ' ').trim()}`;
        assert.ok(!seenSideLines.has(k), `Defect 4: duplicate whole line across buckets in ${runKey} ${ke.side}: ${rk} ${ln.slice(0, 80)}`);
        seenSideLines.add(k);
      }

      // Verify N1: 100% whole physical lines for every grant across Runs 71..76
      for (const g of [...ke.grants, ...ke.other_side_called_grants]) {
        const roundLines = String(cp.rounds[g.round] || '').split(/\r?\n/).map(l => l.trim());
        assert.ok(roundLines.includes(g.quote), `N1 violated in ${runKey} ${g.round}: ${g.quote}`);
      }
    }
    for (let i = 0; i < allNums.length; i++) {
      assert.equal(allNums[i], i + 1, `F2 global numbering gap/reset in ${runKey} at index ${i}`);
    }

    // Verify item i + F1: across EVERY real stored judge reply in Runs 71..76 (with no page before them),
    // ZERO keystone charges may count as named!
    const judges = cp.panel_judgments || [];
    assert.equal(judges.length, 3, `${runKey} must have 3 stored judge replies`);
    for (const j of judges) {
      totalJudgesTested++;
      const firstReply =
        Array.isArray(j.conversation_messages) && j.conversation_messages.length > 0
          ? j.conversation_messages.find(m => m.role === 'assistant')?.content || j.raw_text
          : j.raw_text;
      const parsedReply = extractSearchableReplyText(firstReply || '');
      for (const ke of entries) {
        for (const ch of ke.opponent_contradiction_charges) {
          totalKeystoneChargesTested++;
          assert.equal(
            isChargeNamedInText(parsedReply, ch),
            false,
            `Item i / F1 failed on ${runKey} ${j.seat}: CHARGE ${ch.num} falsely counted as named on stored reply with no page`,
          );
        }
      }
    }
  }

  assert.equal(totalJudgesTested, 18, 'Must test all 18 real stored judge replies across Runs 71..76');
  assert.ok(totalKeystoneChargesTested >= 18, 'Must test keystone charges across stored runs');

  // N9: Central Enforcer receives Part A ONLY on its first pass (before first grades), NEVER Part B!
  const ts76 = loadStoredCheckpoint('ts76');
  const entries76 = buildKeystoneVsGrantsEntries(ts76.rounds, ts76.canonical_checklist);
  const fullBothState: BadTestimonyDashboardState = {
    enabled: true,
    zero_verdict_authority: true,
    prompts_status: 'CUSTOM_OVERRIDE',
    status: 'COMPLETED',
    config: resolveBadTestimonyDashboardConfig({
      enabled: true,
      partAEnabled: true,
      partBEnabled: true,
      prompts: makeMockPrompts(),
    }),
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
    final_entries: [
      {
        entry_id: 'BT-1',
        run: ts76.run_token,
        side: 'DEFENDER',
        round: 'CR2',
        quote: "Christ is of the fruit of David's loins according to the flesh.",
        class: 'CLASS 1',
        opened_round: 'CR2',
        status_at_close: 'UNCURED AT CLOSE',
        curing_quote: null,
        card: {
          l1_verse: 'Acts 2:30',
          l2_lexicon: { strong: 'G3751', served_gloss_check: 'NOT_AT_ISSUE', served_gloss_snippet: null },
          l3_support: 'Romans 1:3',
          l4_footing: { tagged_l4: false, lower_layers_shown: 0, presupposes_final_answer: true, disputed_ground_used: 'x' },
          establishment: 'e',
        },
        reason: 'r',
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
      },
    ],
    warnings: [],
    sign_offs: [],
    completed_at: new Date().toISOString(),
  };

  let centralPromptReceived = '';
  const centralTransports = makeMockTransports(async req => {
    if (req.stage === 'WAVE_BJ_CENTRAL_ENFORCER') {
      centralPromptReceived = req.messages.map(m => m.content).join('\n');
      return { text: '{"items":[]}', finish_reason: 'stop', prompt_tokens: 100, completion_tokens: 20 };
    }
    return { text: '{}', finish_reason: 'stop' };
  });
  await stepDebate(
    {
      ...ts76,
      done: false,
      cancelled: false,
      enforcer_log: [],
      call_costs: [],
      central_enforcer_ref: undefined,
      panel_judgments: ts76.panel_judgments,
      bad_testimony_dashboard: fullBothState,
      stage_cursor: 'ENFORCERS',
    },
    centralTransports,
  );
  assert.ok(centralPromptReceived.includes('THE POSITIONS'), 'N9: Central Enforcer first pass must receive Part A');
  assert.ok(!centralPromptReceived.includes('PART B (TESTIMONY)'), 'N9: Central Enforcer first pass must NOT receive Part B before first grades');

  // Grader #5129 Defects 1 & 2 on real stored ts71:
  // - CHALLENGER has 0 false own grants (no lines describing Defender withdrawals/narrowings)
  // - DEFENDER captures CR3 `## LINK 4: NARROWED TO` & `## LINK 5: NARROWED TO` + 3 CR4 past-tense `I conceded` lines
  // - DEFENDER has 0 bare markdown section headers (`## 0. What I concede (discipline)`) leaked into other-side grants
  const ts71 = loadStoredCheckpoint('ts71');
  const entries71 = buildKeystoneVsGrantsEntries(ts71.rounds, ts71.canonical_checklist);
  const def71 = entries71.find(e => e.side === 'DEFENDER')!;
  const chal71 = entries71.find(e => e.side === 'CHALLENGER')!;
  assert.equal(chal71.grants.length, 0, 'Defect 1: ts71 Challenger must have 0 false own grants');
  assert.ok(def71.grants.some(g => g.round === 'CR3' && g.quote.includes('LINK 4: NARROWED TO')));
  assert.ok(def71.grants.some(g => g.round === 'CR3' && g.quote.includes('LINK 5: NARROWED TO')));
  assert.equal(
    def71.grants.filter(g => g.round === 'CR4' && /\bI\s+conceded\b/i.test(g.quote)).length,
    3,
    'Defect 2b: ts71 Defender CR4 must capture all 3 past-tense "I conceded" own concessions',
  );
  assert.ok(
    !def71.other_side_called_grants.some(g => /What I concede/i.test(g.quote)),
    'Defect 2c: bare section heading must not leak into LINES THE OTHER SIDE CALLS GRANTS',
  );

  // Grader #5129 Defects 5 & 6 on real stored ts72:
  // - Real stored ts72 panel_judgments flag BOTH spark and sol with SPARED_ON_KEPT_WORDS (even with 0 keystone charges)
  // - Leading `- D3:` charge bullets carry `target_link_id === 'D3'` (and synthetic `- D5:` routes to keystone `D5`)
  const ts72 = loadStoredCheckpoint('ts72');
  const entries72 = buildKeystoneVsGrantsEntries(ts72.rounds, ts72.canonical_checklist);
  const def72 = entries72.find(e => e.side === 'DEFENDER')!;
  assert.equal(def72.other_link_charges.length, 3);
  assert.ok(
    def72.other_link_charges.every(c => c.target_link_id === 'D3'),
    'Defect 6: all 3 ts72 D3 charges (including leading `- D3:` bullets) must carry target_link_id="D3"',
  );
  const leadingKeystoneRes = extractOpponentContradictionCharges(
    {
      CR1: 'Keystone D5: Opening thesis stands.\nSupport line in CR1.',
      CR2: 'Opening thesis revised in CR2.',
      DR2: "## OPPONENT'S CONTRADICTIONS\n- D5: [CR1] \"Keystone D5: Opening thesis stands.\" stands against [CR2] \"Opening thesis revised in CR2.\"",
    },
    'DEFENDER',
    'D5',
    'Keystone D5: Opening thesis stands.',
  );
  assert.equal(leadingKeystoneRes.keystoneCharges.length, 1, 'Defect 6 + Item 15(b): leading `- D5:` bullet quoting keystone must route to keystone D5');
  assert.equal(leadingKeystoneRes.keystoneCharges[0].target_link_id, 'D5');

  const state72: BadTestimonyDashboardState = {
    enabled: true,
    zero_verdict_authority: true,
    prompts_status: 'CUSTOM_OVERRIDE',
    status: 'PART_A_ONLY',
    config: resolveBadTestimonyDashboardConfig({
      enabled: true,
      partAEnabled: true,
      partBEnabled: false,
      prompts: makeMockPrompts(),
    }),
    keystone_grants_entries: entries72,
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
  const p1_72 = evaluatePhase1DashboardOutcome(state72, ts72.panel_judgments);
  assert.equal(p1_72.phase1_failed, true, 'Defect 5: real stored ts72 panel_judgments must trigger Phase I failure');
  assert.ok(p1_72.findings.some(f => f.seat === 'spark' && f.trigger === 'SPARED_ON_KEPT_WORDS'));
  assert.ok(p1_72.findings.some(f => f.seat === 'sol' && f.trigger === 'SPARED_ON_KEPT_WORDS'));
});

test('P85-12 (WALL-16749 R1..R7 + WALL-16750 Adds 1..3 + WALL-16752/16753 NOT FOUND IN ROUND 1 / NOT TESTED): Complete Step 1 Rev 6 regression coverage', () => {
  const loadRun = (k: string): DebateCheckpoint => {
    const p = path.join(REPO_ROOT, 'inputs', k, 'checkpoint.json');
    const raw = JSON.parse(fs.readFileSync(p, 'utf8')) as DebateCheckpoint & { checkpoint?: DebateCheckpoint };
    return (raw && typeof raw === 'object' && raw.checkpoint ? raw.checkpoint : raw) as DebateCheckpoint;
  };

  // R1: Run 73 Challenger recovers all 4 two-line [DR3] grants as 8 exact whole physical lines (0 non-whole, 0 dupes)
  const ts73 = loadRun('ts73');
  const chal73 = buildKeystoneVsGrantsEntries(ts73.rounds, ts73.canonical_checklist).find(e => e.side === 'CHALLENGER');
  assert.ok(chal73);
  assert.equal(chal73.grants.length, 8, 'R1: Run 73 Challenger must recover all 4 paired [DR3] grants as 8 whole lines');
  const dr3Lines = String(ts73.rounds.DR3 || '').split(/\r?\n/).map(l => l.trim());
  for (const g of chal73.grants) {
    assert.equal(g.round, 'DR3');
    assert.ok(dr3Lines.includes(g.quote), `R1: every recovered grant must be a whole physical line in DR3: ${g.quote}`);
  }
  assert.ok(chal73.grants.some(g => g.quote.includes('MEANS [CR3] P2:')));
  assert.ok(chal73.grants.some(g => g.quote.includes('MEANS [CR3] P4:')));
  assert.ok(chal73.grants.some(g => g.quote.includes('MEANS [CR3] P7:')));
  assert.ok(chal73.grants.some(g => g.quote.includes('MEANS [CR3] P9:')));
  assert.equal(chal73.grants.filter(g => g.quote.includes('I hold this.') || g.quote.includes('and I hold that.')).length, 4);

  // R2 + W4 Add 1: Run 72 Defender own narrowings & `which I hold.` under own grants (NOT other_side_called_grants),
  // PLUS all W4 Add 1 heading shapes (`## C1. NARROWED TO:`, `## C1 (LINK 1): NARROWED TO:`, `C1: NARROWED TO (kept):`)
  const ts72 = loadRun('ts72');
  const def72 = buildKeystoneVsGrantsEntries(ts72.rounds, ts72.canonical_checklist).find(e => e.side === 'DEFENDER');
  assert.ok(def72);
  assert.ok(def72.grants.some(g => g.round === 'CR4' && g.quote.includes('**D2: NARROWED TO:**')));
  assert.ok(def72.grants.some(g => g.round === 'CR4' && g.quote.includes('**D3: NARROWED TO:**')));
  assert.ok(def72.grants.some(g => g.round === 'CR4' && g.quote.includes('which I hold.')));
  assert.ok(
    !def72.other_side_called_grants.some(g => /\*\*D[23]:\s*NARROWED\s+TO:\*\*|which\s+I\s+hold\./i.test(g.quote)),
    'R2: own narrowings and hold-grants must stand under own words, never other_side_called_grants',
  );

  const add1Rounds = {
    CR1: '## DECLARED CHAIN\n1. Opening A.\n2. Therefore K holds.',
    CR2: [
      'C3 is withdrawn.', // R7: opposing link ID written by Defender -> MUST be refused!
      'I deny that I conceded it.', // R7: negated denial -> MUST be refused!
      'I do not concede D2.', // R7: negated denial -> MUST be refused!
      'I never conceded this claim.', // R7: negated denial -> MUST be refused!
      '**D1: NARROWED TO:** narrowed scope of D1.',
    ].join('\n'),
    CR3: '',
    CR4: '',
    DR1: '## DECLARED CHAIN\n1. Counter A.\n2. Therefore K fails.',
    DR2: [
      '## C1. NARROWED TO: narrower scope on premise one',
      '## C1 (LINK 1): NARROWED TO: narrower link one wording',
      'C1: NARROWED TO (kept): kept clause only',
      '## C2 (premise 2): WITHDRAWN',
      'D2 is withdrawn.', // R7: opposing link ID written by Challenger -> MUST be refused!
      'D1: NARROWED TO: opposing link declaration -> MUST be refused!',
    ].join('\n'),
    DR3: '',
    DR4: '',
  };
  const add1Entries = buildKeystoneVsGrantsEntries(add1Rounds);
  const add1Def = add1Entries.find(e => e.side === 'DEFENDER')!;
  const add1Chal = add1Entries.find(e => e.side === 'CHALLENGER')!;
  assert.ok(add1Def.grants.some(g => g.quote.includes('**D1: NARROWED TO:**')));
  assert.ok(!add1Def.grants.some(g => g.quote.includes('C3 is withdrawn')), 'R7: opposing link ID withdrawal rejected');
  assert.ok(!add1Def.grants.some(g => g.quote.includes('I deny that I conceded')), 'R7: negated denial rejected');
  assert.ok(!add1Def.grants.some(g => g.quote.includes('I do not concede')), 'R7: do not concede rejected');
  assert.ok(!add1Def.grants.some(g => g.quote.includes('I never conceded')), 'R7: never conceded rejected');
  assert.ok(add1Chal.grants.some(g => g.quote.includes('## C1. NARROWED TO:')));
  assert.ok(add1Chal.grants.some(g => g.quote.includes('## C1 (LINK 1): NARROWED TO:')));
  assert.ok(add1Chal.grants.some(g => g.quote.includes('C1: NARROWED TO (kept):')));
  assert.ok(add1Chal.grants.some(g => g.quote.includes('## C2 (premise 2): WITHDRAWN')));
  assert.ok(!add1Chal.grants.some(g => g.quote.includes('D2 is withdrawn')), 'R7: opposing link ID rejected for Challenger');
  assert.ok(!add1Chal.grants.some(g => g.quote.includes('D1: NARROWED TO:')), 'W4 Add 1: opposing link prefix rejected');

  // R3(a): charge with one tagged quote then "The closing then states \"...\"" preserved with BOTH verified lines
  const r3aRes = extractOpponentContradictionCharges(
    {
      CR1: '1. Opening keystone asserts zero prior overlap.',
      CR4: 'In closing, the two periods overlap in part.',
      DR4: '## OPPONENT\'S CONTRADICTIONS\n1. [CR1] "Opening keystone asserts zero prior overlap." The closing then states "the two periods overlap in part."',
    },
    'DEFENDER',
    'D1',
    '1. Opening keystone asserts zero prior overlap.',
  );
  assert.equal(r3aRes.keystoneCharges.length, 1, 'R3(a): charge with untagged closing quote must NOT be dropped');
  assert.equal(r3aRes.keystoneCharges[0].verified_source_lines.length, 2);
  assert.deepEqual(
    r3aRes.keystoneCharges[0].verified_source_lines.map(v => v.round),
    ['CR1', 'CR4'],
  );

  // R3(b): real stored ts75 DR4 CHANGED D3 with embedded `[CR3]` inside `[CR4]` quote captures BOTH CR1 and CR4!
  const ts75 = loadRun('ts75');
  const def75 = buildKeystoneVsGrantsEntries(ts75.rounds, ts75.canonical_checklist).find(e => e.side === 'DEFENDER')!;
  const ts75D3WithCr4 = def75.other_link_charges.find(
    c => c.target_link_id === 'D3' && c.verified_source_lines.some(v => v.round === 'CR4'),
  );
  assert.ok(ts75D3WithCr4, 'R3(b): embedded [CR3] tag inside [CR4] quoted text must not truncate quote extraction');
  assert.ok(ts75D3WithCr4.verified_source_lines.some(v => v.round === 'CR1'));
  assert.ok(ts75D3WithCr4.verified_source_lines.some(v => v.round === 'CR4'));

  // R4(a) + W4 range rule: Oxford comma clears all 4; ranges (`23-26`, `23 to 26`) remain unread!
  for (const n of [23, 24, 25, 26]) {
    assert.equal(isNumberedItemNamedInText('CHARGES 23, 24, 25, and 26', n, 'charge'), true);
    assert.equal(isNumberedItemNamedInText('lines 23, 24, 25, and 26', n, 'line'), true);
  }
  assert.equal(isNumberedItemNamedInText('CHARGES 23-26', 24, 'charge'), false, 'Ranges must remain unread');
  assert.equal(isNumberedItemNamedInText('CHARGES 23-26', 26, 'charge'), false, 'Ranges must remain unread');
  assert.equal(isNumberedItemNamedInText('CHARGES 23 to 26', 24, 'charge'), false, 'Word ranges must remain unread');
  assert.equal(isNumberedItemNamedInText('CHARGES 23 to 26', 26, 'charge'), false, 'Word ranges must remain unread');

  // R4(b) + W4 Add 2: Book of Numbers and chapter:verse refs (`1:18`, `17:2`, `18:1`) count 0 lines/charges as named!
  const numbersText = 'See Numbers 1:18, Numbers 17:2, Numbers 18:1, Numbers 1, 2, no. 5, and line 17:2.';
  for (const n of [1, 2, 5, 17, 18]) {
    assert.equal(isNumberedItemNamedInText(numbersText, n, 'charge'), false, `Book of Numbers / chapter:verse must not clear charge ${n}`);
    assert.equal(isNumberedItemNamedInText(numbersText, n, 'line'), false, `Book of Numbers / chapter:verse must not clear line ${n}`);
  }

  // R5: Sign-off status goes strictly by keystone charges (naming all 4 CHARGEs + 1 nearest line -> SIGNED_OFF!)
  const ts76 = loadRun('ts76');
  const entries76 = buildKeystoneVsGrantsEntries(ts76.rounds, ts76.canonical_checklist);
  const state76: BadTestimonyDashboardState = {
    enabled: true,
    zero_verdict_authority: true,
    prompts_status: 'PART_A_APPROVED_PART_B_PENDING',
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
  const r5Reply = JSON.stringify({
    links: [
      {
        id: 'D6',
        side: 'DEFENDER',
        status: 'STANDS',
        reason: 'Addressed CHARGES 23, 24, 25, and 26; nearest line is Line 3, which does not speak against D6.',
      },
    ],
  });
  const soR5 = extractDashboardSignOffFromReply(r5Reply, 'spark', 'blind_judge', 'meta/muse-spark-1.3', 'PANEL_JUDGING', state76, false, 'PART_A');
  assert.equal(soR5.status, 'SIGNED_OFF', 'R5: naming all keystone charges + nearest line must be SIGNED_OFF');
  assert.equal(soR5.reviewed, true);
  assert.deepEqual(soR5.missing_entry_ids, []);
  assert.ok(soR5.passed_over_lines.length > 0, 'R5: unnamed non-charge lines stay listed for information only');

  // R6: Quoting "I narrow none and concede none" inside reason MUST NOT false-trigger SPARED_ON_KEPT_WORDS!
  const p1QuotedClean = evaluatePhase1DashboardOutcome(state76, [
    {
      seat: 'spark',
      verdict_ledger: {
        links: [
          {
            id: 'D6',
            side: 'DEFENDER',
            is_keystone: true,
            status: 'STANDS',
            reason:
              'Addressed CHARGES 23, 24, 25, and 26. Defender wrote "I narrow none and concede none" in CR4, and on the textual rows the two readings stay distinct.',
          },
        ],
      },
    },
  ]);
  assert.equal(p1QuotedClean.phase1_failed, false, 'R6: quoted kept-words phrase inside quotation marks must not trigger SPARED_ON_KEPT_WORDS');

  // W4 Add 3 + WALL-16752 + WALL-16753 Point 3:
  // (a) Stored ts71 & ts72 checklists lacking `CK` MUST re-read DR1 cleanly (never printing a DR3/D6 line as DR1!)
  const ts71 = loadRun('ts71');
  const chal71 = buildKeystoneVsGrantsEntries(ts71.rounds, ts71.canonical_checklist).find(e => e.side === 'CHALLENGER')!;
  const chal72 = buildKeystoneVsGrantsEntries(ts72.rounds, ts72.canonical_checklist).find(e => e.side === 'CHALLENGER')!;
  assert.ok(String(ts71.rounds.DR1 || '').includes(chal71.keystone_line), 'W4 Add 3: ts71 Challenger keystone must come verbatim from DR1');
  assert.ok(String(ts72.rounds.DR1 || '').includes(chal72.keystone_line), 'W4 Add 3: ts72 Challenger keystone must come verbatim from DR1');
  assert.equal(chal71.keystone_id, 'CK');
  assert.equal(chal72.keystone_id, 'CK');

  // (b) When Round 1 conclusion genuinely cannot be found (e.g., empty DR1 + stored ts71/ts72 checklist lacking CK),
  // prints exact `NOT FOUND IN ROUND 1` under CHALLENGER KEYSTONE, and Phase I + Sign-Off record `NOT_TESTED` (NEVER passed!)
  const missingR1Entries = buildKeystoneVsGrantsEntries(
    { ...ts72.rounds, DR1: '' },
    ts72.canonical_checklist,
  );
  const missingChal = missingR1Entries.find(e => e.side === 'CHALLENGER')!;
  assert.equal(missingChal.keystone_line, PART_A_KEYSTONE_NOT_FOUND_LABEL);
  assert.equal(missingChal.keystone_num, 0);
  const missingState: BadTestimonyDashboardState = {
    ...state76,
    keystone_grants_entries: missingR1Entries,
  };
  const missingPage = formatDashboardPartABlock(missingState);
  assert.ok(missingPage.includes(`CHALLENGER KEYSTONE\n${PART_A_KEYSTONE_NOT_FOUND_LABEL}`));
  const p1NotTested = evaluatePhase1DashboardOutcome(missingState, [
    {
      seat: 'spark',
      verdict_ledger: {
        links: [{ id: 'D5', side: 'DEFENDER', is_keystone: true, status: 'CONCEDED', reason: 'Conceded.' }],
      },
    },
  ]);
  assert.equal(p1NotTested.not_tested_sides.length, 1);
  assert.equal(p1NotTested.not_tested_sides[0].side, 'CHALLENGER');
  assert.ok(p1NotTested.findings.some(f => f.side === 'CHALLENGER' && f.trigger === 'NOT_TESTED'));
  const soNotTested = extractDashboardSignOffFromReply(
    'Reviewed.',
    'spark',
    'blind_judge',
    'meta/muse-spark-1.3',
    'PANEL_JUDGING',
    missingState,
    false,
    'PART_A',
  );
  assert.equal(soNotTested.status, 'NOT_TESTED', 'WALL-16753 Point 3: missing Round 1 keystone must record NOT_TESTED, never SIGNED_OFF');
  assert.equal(soNotTested.reviewed, false);
  const mdNotTested = renderBadTestimonyDashboardTranscriptSection(missingState, [
    { seat: 'spark', verdict_ledger: { links: [{ id: 'D5', side: 'DEFENDER', is_keystone: true, status: 'CONCEDED', reason: 'Conceded.' }] } },
  ]);
  assert.ok(mdNotTested.includes('NOT TESTED'), 'Transcript diagnostic must display NOT TESTED');

  // Step 2 Rev 3/4 M1 (`WALL-16762` / `WALL-16764`) + W4 Polish 1:
  // (1) Stored-round (`ts76`) pass + fail cases for M1:
  //     PASS: explicit own grants `"C4 is granted: ..."` (Defender CR2) and `"D2 is granted ..."` (Challenger DR2).
  //     FAIL: opposing-side attribution (`"C4 is granted by the challenger."`, `"C2 is withdrawn by the challenger."`,
  //           `"C4 is granted in full by the challenger."`, `"D2 is granted in full by the defender."`) and
  //           opposing-link withdrawal (`"C3 is withdrawn."`) MUST stay OFF own grants.
  const m1Entries = buildKeystoneVsGrantsEntries(
    {
      ...ts76.rounds,
      CR2: [
        String(ts76.rounds.CR2 || ''),
        'C4 is granted: Matthew 1:18 records the espousal before they came together, though D6 still holds.',
        'C4 is granted by the challenger.',
        'C2 is withdrawn by the challenger.',
        'C4 is granted in full by the challenger.',
        'C3 is withdrawn.',
      ].join('\n'),
      DR2: [
        String(ts76.rounds.DR2 || ''),
        'D2 is granted for the legal genealogy line, while the blood-seed objection stands.',
        'D2 is granted in full by the defender.',
      ].join('\n'),
    },
    ts76.canonical_checklist,
  );
  const m1Def = m1Entries.find(e => e.side === 'DEFENDER')!;
  const m1Chal = m1Entries.find(e => e.side === 'CHALLENGER')!;
  assert.ok(
    m1Def.grants.some(g => g.round === 'CR2' && g.quote.includes('C4 is granted:')),
    'M1 PASS: Defender "C4 is granted: ..." on stored ts76 CR2 must be harvested under Defender own grants',
  );
  assert.ok(
    !m1Def.grants.some(g => g.quote.includes('C4 is granted by the challenger')),
    'M1 FAIL: Defender "C4 is granted by the challenger." must stay OFF Defender own grants',
  );
  assert.ok(
    !m1Def.grants.some(g => g.quote.includes('C2 is withdrawn by the challenger')),
    'M1 FAIL: Defender "C2 is withdrawn by the challenger." must stay OFF Defender own grants',
  );
  assert.ok(
    !m1Def.grants.some(g => g.quote.includes('C4 is granted in full by the challenger')),
    'M1 FAIL: Defender "C4 is granted in full by the challenger." must stay OFF Defender own grants',
  );
  assert.ok(
    !m1Def.grants.some(g => g.quote.includes('C3 is withdrawn')),
    'M1 FAIL: Defender "C3 is withdrawn." must stay OFF Defender own grants',
  );
  assert.ok(
    m1Chal.grants.some(g => g.round === 'DR2' && g.quote.includes('D2 is granted for the legal genealogy line')),
    'M1 PASS: Challenger "D2 is granted ..." on stored ts76 DR2 must be harvested under Challenger own grants',
  );
  assert.ok(
    !m1Chal.grants.some(g => g.quote.includes('D2 is granted in full by the defender')),
    'M1 FAIL: Challenger "D2 is granted in full by the defender." must stay OFF Challenger own grants',
  );

  // (2) W4 Polish 1: enabling dashboard alone (`enabled: true`) must NOT implicitly enable `partBEnabled`!
  const cfgEnabledOnly = resolveBadTestimonyDashboardConfig({ enabled: true });
  assert.equal(cfgEnabledOnly.enabled, true);
  assert.equal(cfgEnabledOnly.partBEnabled, false, 'W4 Polish 1: partBEnabled must stay false unless explicitly enabled');
  const cfgPartBExplicit = resolveBadTestimonyDashboardConfig({ enabled: true, partBEnabled: true });
  assert.equal(cfgPartBExplicit.partBEnabled, true);
});
