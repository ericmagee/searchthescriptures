/**
 * Phase 249: Full Identifiable Model Names (`Ruling 248`, `WALL-18181`, `#6976 s2`)
 * and Any vs Any List-Page `result_word` / `UNPROVEN` Parity (`W2_TO_AG s2i`, `Ruling 261`, `#6954 s3`).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

import {
  displayModelName,
  displaySeatName,
} from '../core/model_display_names.ts';
import { modelName } from '../core/override_ground_checker.ts';
import { formatModelDisplayName, formatTranscriptSeat } from '../orchestrator/stages_persist.ts';
import {
  formatAcknowledgmentTranscriptSection,
  formatJudgeRecordS7,
  formatViolationStatementV1,
  renderBadTestimonyDashboardTranscriptSection,
  renderStudentBadTestimonyReportSection,
  type BadTestimonyDashboardState,
  type Phase2ViolationStatement,
} from '../core/bad_testimony_dashboard.ts';
import { buildRuling176SeatTrail } from '../core/panel_pipeline.ts';
import { deriveSeatOutcome, renderLedgerMarkdown, type VerdictLedger } from '../core/verdict_ledger.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '../../../..');

// ============================================================================
// FN-1: Canonical whole-key model & seat display lookup (Ruling 248)
// ============================================================================

test('FN-1: core/model_display_names.ts resolves exact keys without substring bleed', () => {
  assert.equal(displaySeatName('chatgpt'), 'Terra 6.1');
  assert.equal(displaySeatName('sol'), 'Sol 6.1');
  assert.equal(displaySeatName('sol62'), 'Sol 6.2');
  assert.equal(displaySeatName('spark'), 'Spark 1.3');
  assert.equal(displaySeatName('ember11'), 'Ember 1.1');
  assert.equal(displaySeatName('luna'), 'Luna 6');
  assert.equal(displaySeatName('glm'), 'GLM 5.3');
  assert.equal(displaySeatName('glm_legal'), 'GLM 5.3 FlashX Legal');
  assert.equal(displaySeatName('deepseek'), 'DeepSeek V4.1 Flash');
  assert.equal(displaySeatName('qwen4max'), 'Qwen 4 Max');
  assert.equal(displaySeatName('ergo'), 'Ergo 1.0');
  assert.equal(displaySeatName('minimax4'), 'MiniMax M4');
  assert.equal(displaySeatName('grok'), 'Grok 4.7');
  assert.equal(displaySeatName('helium'), 'Gemini Helium');
  assert.equal(displaySeatName('neon'), 'Gemini 4 Neon');
  assert.equal(displaySeatName('argon'), 'Gemini 4 Argon');
  assert.equal(displaySeatName('hydrogen'), 'Gemini 4 Hydrogen');
  assert.equal(displaySeatName('astra63'), 'Astra 6.3');

  // Exact-key only: unknown or prefixed-substring keys must NOT false-match
  assert.equal(displaySeatName('sol_custom_99'), 'sol_custom_99');
  assert.equal(displayModelName('unknown/custom-model'), 'unknown/custom-model');
  assert.equal(displaySeatName(null), '');

  // apiModel overrides generic seat alias cleanly
  assert.equal(displaySeatName('enforcer', 'openai/gpt-6.2-sol'), 'Sol 6.2');
  assert.equal(displaySeatName('btd_admin', 'z-ai/glm-5.3-flashx-legal'), 'GLM 5.3 FlashX Legal');
});

// ============================================================================
// FN-2: override_ground_checker.modelName unified across all models
// ============================================================================

test('FN-2: override_ground_checker.modelName preserves original 6 names and resolves full fleet', () => {
  assert.equal(modelName('openai/gpt-6.1-terra'), 'Terra 6.1');
  assert.equal(modelName('openai/gpt-6.1-sol'), 'Sol 6.1');
  assert.equal(modelName('openai/gpt-6.2-sol'), 'Sol 6.2');
  assert.equal(modelName('z-ai/glm-5.3-flashx-legal'), 'GLM 5.3 FlashX Legal');
  assert.equal(modelName('openai/gpt-6-luna'), 'Luna 6');
  assert.equal(modelName('meta/muse-ember-1.1'), 'Ember 1.1');

  // Newly unified fleet entries
  assert.equal(modelName('meta/muse-spark-1.3'), 'Spark 1.3');
  assert.equal(modelName('minimax/minimax-m4'), 'MiniMax M4');
  assert.equal(modelName('qwen/qwen4-max'), 'Qwen 4 Max');
  assert.equal(modelName('deepseek/deepseek-flash'), 'DeepSeek V4.1 Flash');
  assert.equal(modelName('x-ai/grok-4.7'), 'Grok 4.7');
  assert.equal(modelName('amazon/ergo-1.0'), 'Ergo 1.0');
  assert.equal(modelName('google/gemini-helium'), 'Gemini Helium');
  assert.equal(modelName('google/gemini-4-neon'), 'Gemini 4 Neon');
  assert.equal(modelName('google/gemini-4-argon'), 'Gemini 4 Argon');
});

// ============================================================================
// FN-3: stages_persist formatTranscriptSeat & formatModelDisplayName
// ============================================================================

test('FN-3: stages_persist formatTranscriptSeat & DISPLAY_FALLBACK render full identifiable names', () => {
  assert.equal(formatTranscriptSeat('chatgpt'), 'Terra 6.1');
  assert.equal(formatTranscriptSeat('sol'), 'Sol 6.1');
  assert.equal(formatTranscriptSeat('sol62'), 'Sol 6.2');
  assert.equal(formatTranscriptSeat('spark'), 'Spark 1.3');
  assert.equal(formatTranscriptSeat('ember11'), 'Ember 1.1');
  assert.equal(formatTranscriptSeat('glm'), 'GLM 5.3');
  assert.equal(formatTranscriptSeat('luna'), 'Luna 6');
  assert.equal(formatTranscriptSeat('deepseek'), 'DeepSeek V4.1 Flash');
  assert.equal(formatModelDisplayName('spark'), 'Spark 1.3');
  assert.equal(formatModelDisplayName('sol'), 'Sol 6.1');
  assert.equal(formatModelDisplayName('luna'), 'Luna 6');
  assert.equal(formatModelDisplayName('ergo'), 'Ergo 1.0');
});

// ============================================================================
// FN-4: bad_testimony_dashboard display surfaces print full identifiable names
// ============================================================================

test('FN-4: bad_testimony_dashboard renders full identifiable names while preserving stored seat keys', () => {
  const v: Phase2ViolationStatement = {
    num: 1,
    seat: 'chatgpt',
    source: 'CODE',
    kind: 'unanswered_ack_line',
    commitment: 9,
    commitment_sentence: 'I will answer every required line.',
    own_words: 'omitted line 1',
    what_it_did: 'left line 1 unanswered',
    why_breaks_rule: 'Sent back once and gave no answer.',
    judge_action: 'DID NOT ANSWER',
  };
  const vStr = formatViolationStatementV1(v);
  assert.ok(vStr.includes('VIOLATION 1: Terra 6.1'));
  assert.equal(v.seat, 'chatgpt', 'stored seat key must stay untouched');

  const rec = formatJudgeRecordS7('sol', [v], []);
  assert.ok(rec.includes("THE JUDGE'S RECORD: Sol 6.1"));
  assert.ok(rec.includes('VIOLATION 1: Terra 6.1'));

  // DEF-FN-1: formatAcknowledgmentTranscriptSection displays full seat name
  const ackSec = formatAcknowledgmentTranscriptSection('chatgpt', [], [1, 2], 'DID NOT ACKNOWLEDGE');
  assert.ok(ackSec.includes('DID NOT ACKNOWLEDGE (Terra 6.1): lines 1, 2'), `Expected Terra 6.1 in ackSec: ${ackSec}`);
  const ackNotReached = formatAcknowledgmentTranscriptSection('sol', [], [3], 'NOT REACHED');
  assert.ok(ackNotReached.includes('NOT REACHED (Sol 6.1): lines 3'), `Expected Sol 6.1 in ackNotReached: ${ackNotReached}`);

  // DEF-FN-2: renderLedgerMarkdown OVERRIDE by uses full seat name while [AUDIT v61] keeps raw DB seat key
  const ledger: VerdictLedger = {
    schema_version: '1.0',
    links: [
      { id: 'D1', side: 'DEFENDER', status: 'STANDS', is_keystone: true, reason: 'Holds.' },
      { id: 'C1', side: 'CHALLENGER', status: 'STANDS', is_keystone: false, reason: 'Holds.' },
    ],
    answer_checks: [],
    collisions: [],
    concede_answers: [
      {
        id: 'D1',
        answer: 'OVERRIDE',
        override_ground_status: 'SHOWN',
        override_ground_checked_by: 'sol62',
        override_ground_reason: 'Fact stands in text.',
      },
    ],
  } as unknown as VerdictLedger;
  const derived = deriveSeatOutcome(ledger);
  const ledgerMd = renderLedgerMarkdown('chatgpt', ledger, derived);
  assert.ok(ledgerMd.includes('- LINK D1, OVERRIDE by Terra 6.1:'), `Expected OVERRIDE by Terra 6.1 in ledgerMd:\n${ledgerMd}`);
  assert.ok(ledgerMd.includes('SEAT: chatgpt;'), 'SQL [AUDIT v61] SEAT line must preserve raw DB seat key');

  // DEF-FN-3 & DEF-FN-8: buildRuling176SeatTrail displays full seat name honoring api_model version
  const trail = buildRuling176SeatTrail({
    seat: 'chatgpt',
    raw_text: '',
    framework_verdict: 'HELD',
    defense_standing: 'SELF-SUPPORTED',
    challenge_standing: 'SELF-SUPPORTED',
    conceded_links: 0,
    challenger_conceded_links: 0,
    first_read_standing: {
      framework_verdict: 'HELD',
      defense_standing: 'SELF-SUPPORTED',
      challenge_standing: 'SELF-SUPPORTED',
      conceded_links: 0,
      challenger_conceded_links: 0,
    },
  });
  assert.ok(trail.startsWith('Terra 6.1: first-read '), `Expected Terra 6.1 prefix in trail: ${trail}`);
  const trailSonnet55 = buildRuling176SeatTrail({
    seat: 'sonnet',
    api_model: 'anthropic/claude-sonnet-5.5',
    raw_text: '',
    framework_verdict: 'HELD',
    defense_standing: 'SELF-SUPPORTED',
    challenge_standing: 'SELF-SUPPORTED',
    conceded_links: 0,
    challenger_conceded_links: 0,
    first_read_standing: {
      framework_verdict: 'HELD',
      defense_standing: 'SELF-SUPPORTED',
      challenge_standing: 'SELF-SUPPORTED',
      conceded_links: 0,
      challenger_conceded_links: 0,
    },
  });
  assert.ok(trailSonnet55.startsWith('Sonnet 5.5: first-read '), `Expected Sonnet 5.5 prefix in trail: ${trailSonnet55}`);

  const dashState = {
    enabled: true,
    config: {
      enabled: true,
      readingsEnabled: true,
      concedeByCountEnabled: false,
      acknowledgmentEnabled: false,
      statementEnabled: true,
      enforceSignOffRetry: false,
      studentViewEnabled: true,
    },
    admin_seat: 'glm',
    admin_model: 'glm-5.3-flashx-legal',
    backup_seat: 'luna',
    backup_model: 'gpt-6-luna',
    status: 'COMPLETE',
    prompts_status: 'LIVE',
    missed_class1_candidates: [],
    round_entries: [],
    backup_audit_flags: [
      {
        step1_idx: 0,
        flag_type: 'DISPUTE',
        reason_code: 'MISSING_PROOF',
        explanation: 'Objected.',
        layers: { l1: 'Luke 2:48', l2: 'pater', l3: 'John 6:42', l4: 'Stands on two layers.' },
      },
    ],
    admin_sendback_decisions: [],
    admin_sendback_missed_class1_decisions: [],
    final_entries: [],
    sign_offs: [
      {
        seat: 'chatgpt',
        role: 'judge',
        model: 'openai/gpt-6.1-terra',
        stage: 'PANEL_JUDGING',
        status: 'ACKNOWLEDGED',
        acknowledged_entry_ids: ['#1'],
        missing_entry_ids: [],
        passed_over_lines: [],
        note: 'All entries addressed.',
      },
    ],
    phase2_ledger: [
      {
        num: 1,
        side: 'DEFENDER',
        round: 'CR2',
        class: 'UNSTATED_FACT',
        link_id: 'D1',
        status: 'DISPUTED',
        count: 0,
        quote: 'Sample disputed line.',
        card: { l1: 'Matt 1:20', l2: 'gennao', l3: 'Luke 2:48', l4: 'Disputed fact.' },
        glm_layers: { l1: 'Matt 1:20', l2: 'gennao', l3: 'Luke 2:48', l4: 'GLM 5.3 check.' },
        luna_layers: { l1: 'Matt 1:20', l2: 'gennao', l3: 'Luke 2:48', l4: 'Luna 6 check.' },
        glm_reading: 'Admin reading.',
        luna_reading: 'Backup reading.',
      },
      {
        num: 2,
        side: 'DEFENDER',
        round: 'CR2',
        class: 'UNSTATED_FACT',
        link_id: 'D1',
        status: 'OPEN',
        count: 1,
        quote: 'Sample open line.',
        card: { l1: 'Matt 1:20', l2: 'gennao', l3: 'Luke 2:48', l4: 'Open fact.' },
      },
    ],
    warnings: [],
  } as unknown as BadTestimonyDashboardState;

  const md = renderBadTestimonyDashboardTranscriptSection(dashState, [], {});
  assert.ok(md.includes('- **Terra 6.1** (judge,'));
  assert.ok(md.includes('**GLM 5.3 reader layers:**'));
  assert.ok(md.includes('**Luna 6 reader layers:**'));
  assert.ok(md.includes('**GLM 5.3 reading:** Admin reading.'));
  assert.ok(md.includes('**Luna 6 reading:** Backup reading.'));
  assert.ok(md.includes('**Luna 6 objection layers:**'));

  const stuMd = renderStudentBadTestimonyReportSection(
    dashState,
    [
      {
        seat: 'chatgpt',
        verdict_ledger: {
          concede_answers: [{ id: 'D1', answer: 'AGREE', reason: 'Confirmed.' }],
        } as never,
      },
    ],
    {},
  );
  assert.ok(stuMd.includes('GLM 5.3 reading: Admin reading.'));
  assert.ok(stuMd.includes('Luna 6 reading: Backup reading.'));
  assert.ok(stuMd.includes('What the judges said: Terra 6.1: AGREE'));
});

// ============================================================================
// FN-5: vercel-dashboard/public/odv1.js full names + stored UNPROVEN preservation + list parity
// ============================================================================

test('FN-5: odv1.js renders full names, preserves stored UNPROVEN winners (WALL-20002 C 1), and aligns list split with odOpen', async () => {
  const odv1Src = fs.readFileSync(path.join(REPO_ROOT, 'vercel-dashboard', 'public', 'odv1.js'), 'utf8');
  let renderedListHtml = '';
  const sampleDebates = [
    {
      id: 'deb-1',
      topic: 'Any vs Any list result_word parity test',
      created_at: '2026-12-26T18:00:00Z',
      defender_engine: 'claude',
      defender_profile: 'oracle',
      defender_model: 'claude-sonnet-5.6',
      challenger_engine: 'spark',
      challenger_profile: 'plain',
      challenger_model: 'meta/muse-spark-1.3',
      outcome: 'DEFENDER PREVAILS',
      panel_verdict: 'HELD',
      panel_split: '3-0', // stale stored split to prove list computes Step 2 split like odOpen
      judges: [
        { seat: 'sol', model: 'openai/gpt-6.1-sol', verdict: 'HELD', result_word: 'DEFENDER WINS', defense_standing: 'SELF-SUPPORTED', challenge_standing: 'COLLAPSED' },
        { seat: 'chatgpt', model: 'openai/gpt-6.1-terra', verdict: 'HELD', result_word: 'DEFENDER WINS', defense_standing: 'UNPROVEN', challenge_standing: 'PROP-DEPENDENT' },
        { seat: 'ember11', model: 'meta/muse-ember-1.1', verdict: 'BROKEN', result_word: 'UNDERDETERMINED', defense_standing: 'COLLAPSED', challenge_standing: 'COLLAPSED' },
      ],
    },
  ];
  const ctx: Record<string, unknown> = {
    window: {},
    document: { getElementById: () => null },
    TABS: [['challenger', 'Challenger']],
    cur: 'odv1',
    setupCtl: () => {},
    loadTab: () => {},
    clrErr: () => {},
    empty: () => '<div class="empty">Nothing here.</div>',
    listHTML: (h: string) => { renderedListHtml = h; },
    fail: (e: unknown) => { throw e; },
    esc: (s: unknown) => String(s ?? '').replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c] || c)),
    rpc: async (name: string) => (name === 'odv1_debates' ? sampleDebates : null),
  };
  vm.createContext(ctx);
  vm.runInContext(odv1Src, ctx);

  const odEng = ctx.odEng as (e: string) => string;
  const odMName = ctx.odMName as (m: string) => string;
  const odJName = ctx.odJName as (e: string, m?: string) => string;
  const odJudgeWord = ctx.odJudgeWord as (j: Record<string, unknown>, r?: Record<string, unknown>) => string;
  const odOutcomeSplit = ctx.odOutcomeSplit as (js: Array<Record<string, unknown>>, fb: string, r?: Record<string, unknown>) => string;
  const loadOdv1List = ctx.loadOdv1List as (p: string) => Promise<unknown>;

  // Full names in ODV1_ENG / odMName / odJName (including live Kimi K3.2 Flash)
  assert.equal(odEng('spark'), 'Meta Muse Spark 1.3');
  assert.equal(odEng('glm'), 'GLM 5.3');
  assert.equal(odEng('luna'), 'Luna 6');
  assert.equal(odEng('deepseek'), 'DeepSeek V4.1 Flash');
  assert.equal(odEng('kimi32flash'), 'Kimi K3.2 Flash');
  assert.equal(odJName('deepseek', ''), 'DeepSeek V4.1 Flash');
  assert.equal(odMName('meta/muse-spark-1.3'), 'Meta Muse Spark 1.3');
  assert.equal(odMName('z-ai/glm-5.3-flashx-legal'), 'GLM 5.3 FlashX Legal');
  assert.equal(odMName('deepseek/deepseek-flash'), 'DeepSeek V4.1 Flash');
  assert.equal(odMName('moonshotai/kimi-k3.2-flash'), 'Kimi K3.2 Flash');

  // WALL-20002 C 1: stored UNPROVEN rows MUST preserve their winner (no old UNPROVEN -> UNDERDETERMINED override)
  const storedRow = { created_at: '2026-12-26T14:49:00Z' };
  assert.equal(odJudgeWord({ verdict: 'HELD', result_word: 'UNDERDETERMINED' }, storedRow), 'UNDERDETERMINED');
  assert.equal(
    odJudgeWord({ verdict: 'HELD', defense_standing: 'UNPROVEN', challenge_standing: 'PROP-DEPENDENT' }, storedRow),
    'DEFENDER WINS',
  );
  assert.equal(
    odJudgeWord({ verdict: 'BROKEN', defense_standing: 'COLLAPSED', challenge_standing: 'UNPROVEN' }, storedRow),
    'CHALLENGER WINS',
  );
  assert.equal(
    odJudgeWord(
      {
        verdict: 'HELD',
        verdict_raw:
          '[LEDGER DETAIL -- v0.73.17 | DEF UNPROVEN (breaks=0, unfooted=0, conceded=0, narrow_cap=0, KS=STANDS) | CHAL PROP-DEPENDENT (breaks=0, unfooted=0, conceded=1, narrow_cap=0)]',
      },
      storedRow,
    ),
    'DEFENDER WINS',
  );
  assert.equal(
    odJudgeWord(
      {
        verdict: 'BROKEN',
        verdict_raw:
          '[LEDGER DETAIL -- v0.73.17 | DEF COLLAPSED (breaks=1, unfooted=0, conceded=0, narrow_cap=0, KS=BROKEN) | CHAL UNPROVEN (breaks=0, unfooted=0, conceded=0, narrow_cap=0)]',
      },
      storedRow,
    ),
    'CHALLENGER WINS',
  );
  // 2 DEFENDER WINS + 1 UNDERDETERMINED -> split is 2-1
  assert.equal(odOutcomeSplit(sampleDebates[0].judges, '3-0', sampleDebates[0]), '2-1');

  // loadOdv1List uses odOutcomeSplit + odJLine with result_word
  await loadOdv1List('');
  assert.ok(renderedListHtml.includes('Panel: DEFENDER PREVAILS (2-1)'));
  assert.ok(renderedListHtml.includes('GPT-6.1 Sol DEFENDER WINS'));
  assert.ok(renderedListHtml.includes('GPT-6.1 Terra DEFENDER WINS'));
  assert.ok(renderedListHtml.includes('Meta Muse Ember 1.1 UNDERDETERMINED'));
  assert.ok(renderedListHtml.includes('Meta Muse Spark 1.3 challenges'));
});

// ============================================================================
// FN-6: Offline SQL candidate & revert + dashboard cache-busters
// ============================================================================

test('FN-6: dash_odv1_debates_result_word.sql matches live MD5, uses judgment_result_word(), preserves grants, and bumps cache-busters', () => {
  const applySql = fs.readFileSync(
    path.join(REPO_ROOT, 'candidate', 'full_names_and_odv1_list', 'dash_odv1_debates_result_word.sql'),
    'utf8',
  );
  const revertSql = fs.readFileSync(
    path.join(REPO_ROOT, 'candidate', 'full_names_and_odv1_list', 'revert_dash_odv1_debates_result_word.sql'),
    'utf8',
  );

  // Uses judgment_result_word(j.verdict_raw, j.judge_seat, j.challenge_standing), never non-existent j.result_word
  assert.ok(applySql.includes("'result_word', judgment_result_word(j.verdict_raw, j.judge_seat, j.challenge_standing)"));
  assert.equal(/\bj\.result_word\b/.test(applySql), false);

  // CRLF-safe md5 guards and exact body MD5 verification
  const extractBodyMd5 = (sql: string): string => {
    const norm = sql.replace(/\r\n/g, '\n');
    const m = norm.match(/AS \$function\$(\n[\s\S]*?)\$function\$;/);
    assert.ok(m, 'expected $function$ body');
    return crypto.createHash('md5').update(m[1]).digest('hex');
  };
  assert.equal(extractBodyMd5(applySql), '497e04a3af28644a2761c26e7247cb19');
  assert.equal(extractBodyMd5(revertSql), '5a69ca7727b5201d123ea5431c27c788');
  assert.ok(applySql.includes("IF v_cur_md5 IS DISTINCT FROM '5a69ca7727b5201d123ea5431c27c788'"));
  assert.ok(applySql.includes("IF v_new_md5 IS DISTINCT FROM '497e04a3af28644a2761c26e7247cb19'"));
  assert.ok(applySql.includes('REVOKE ALL ON FUNCTION public.dash_odv1_debates() FROM PUBLIC, anon, authenticated;'));
  assert.ok(applySql.includes('GRANT EXECUTE ON FUNCTION public.dash_odv1_debates() TO postgres, service_role, lab_seat;'));

  const patchJs = fs.readFileSync(path.join(REPO_ROOT, 'vercel-dashboard', 'public', 'patch.js'), 'utf8');
  const indexHtml = fs.readFileSync(path.join(REPO_ROOT, 'vercel-dashboard', 'public', 'index.html'), 'utf8');
  assert.ok(patchJs.includes('/odv1.js?v=20261231a'));
  assert.ok(indexHtml.includes('/patch.js?v=20261231a'));
});
