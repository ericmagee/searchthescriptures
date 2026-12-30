/**
 * Phase 44 -- Wave AL (`v0.48.0`) Full Self-Contained Verification Suite
 * (`W-AL-1..4`, `WALL-15664` B2/B6/B7, `WALL-15675` N1, `WALL-15681..15683` R1..R6,
 * and Vercel Queue/Transcript formal display labels).
 *
 * Zero untracked `inputs/` dependencies (passes identically on a pure clean Git checkout).
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

import { SERVICE_VERSION } from '../core/contracts.ts';
import {
  checkKTally,
  extractLineL4Spans,
  isPureTallyLine,
  L4_MAX_CHARS,
  mergeRevisedTallyForCureCheck,
  parseRoundTally,
  scanAnswerCheckContradictions,
} from '../core/cure.ts';
import { scanSck624SelfCheck } from '../core/gate.ts';
import {
  checkStandingCountSync,
  expectedStandingForCount,
  runDeterministicCureAudit,
} from '../core/panel_cure_audit.ts';
import {
  extractFourLayerVerseRefs,
  syncPostSendBackJudgmentLines,
} from '../core/panel_pipeline.ts';
import { REV49_ASK517_STANDING_RULE } from '../core/prompt_rules.ts';
import { buildInitSystemPrompts } from '../prompts/intake_prompts.ts';
import {
  applyDraftRulebookPatches,
  buildDebateTranscriptText,
  PANEL_JUDGE_SYS_BASE,
  POSTURE_PART2,
} from '../prompts/panel_prompts.ts';
import {
  buildMechanicalFormatRetryPrompt,
  detectErgoApproveBothReadingsBoilerplate,
  overlayGradeLockedFormatRetry,
  runErgoOversightGate,
  stageScorePanel,
} from '../orchestrator/stages_panel.ts';
import {
  buildRecordDebateRowBody,
  formatDebateMarkdown,
  stagePersistAndDrive,
} from '../orchestrator/stages_persist.ts';
import {
  runMidDebateConcededGroundForfeitCheck,
  stageMidDebateGrants,
} from '../orchestrator/stages_rounds.ts';
import type {
  DebateCheckpoint,
  JudgeSeatOutcome,
  LlmCallRequest,
  ModelSeatConfig,
  OrchestratorTransports,
  VerseRow,
} from '../orchestrator/types.ts';

const __dir = path.dirname(fileURLToPath(import.meta.url));
const ENGINE_ROOT = path.resolve(__dir, '..');
const REPO_ROOT = path.resolve(ENGINE_ROOT, '..', '..', '..');

const KJV_ROWS: VerseRow[] = [
  {
    book: 'Matthew',
    chapter: 1,
    verse: 18,
    text: 'Now the birth of Jesus Christ was on this wise: When as his mother Mary was espoused to Joseph, before they came together, she was found with child of the Holy Ghost.',
  },
  {
    book: 'Matthew',
    chapter: 1,
    verse: 20,
    text: 'But while he thought on these things, behold, the angel of the Lord appeared unto him in a dream, saying, Joseph, thou son of David, fear not to take unto thee Mary thy wife: for that which is conceived in her is of the Holy Ghost.',
  },
  {
    book: 'Matthew',
    chapter: 1,
    verse: 25,
    text: 'And knew her not till she had brought forth her firstborn son: and he called his name JESUS.',
  },
  {
    book: 'Luke',
    chapter: 1,
    verse: 35,
    text: 'And the angel answered and said unto her, The Holy Ghost shall come upon thee, and the power of the Highest shall overshadow thee: therefore also that holy thing which shall be born of thee shall be called the Son of God.',
  },
  {
    book: 'John',
    chapter: 1,
    verse: 13,
    text: 'Which were born, not of blood, nor of the will of the flesh, nor of the will of man, but of God.',
  },
  {
    book: 'Romans',
    chapter: 1,
    verse: 3,
    text: 'Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;',
  },
  {
    book: 'Acts',
    chapter: 2,
    verse: 30,
    text: 'Therefore being a prophet, and knowing that God had sworn with an oath to him, that of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne;',
  },
  {
    book: 'Galatians',
    chapter: 4,
    verse: 4,
    text: 'But when the fulness of the time was come, God sent forth his Son, made of a woman, made under the law,',
  },
];

const KJV_MAP = new Map<string, string>(
  KJV_ROWS.map(r => [`${r.book.toLowerCase()} ${r.chapter}:${r.verse}`, r.text]),
);

rememberVerseWords(['john 1:13'], [{ book: 'John', chapter: 1, verse: 13, word_position: 1, strongs_number: 'G1080', morph: 'V-API-3P' }]);
rememberWords([{ strongs_number: 'G1080', transliteration: 'gennao' }], []);
const VALID_4L_FORFEIT =
  '[L1] John 1:13 "Which were born, not of blood, nor of the will of the flesh, nor of the will of man, but of God." | ' +
  // Asked for where no layer may be left out; the word then stands on the served sheet of the verse.
  (fourLayersRequired() ? '[L2] G1080 gennao, to beget | ' : '') +
  '[L3] Matthew 1:18 "before they came together, she was found with child of the Holy Ghost." | ' +
  '[LINKS] L1: The verse is the witness that was withdrawn. ' +
  (fourLayersRequired() ? 'L2: The word is that of the begetting. ' : '') +
  'L3: The verse is the claim it is made to carry. | ' +
  '[L4] The later speech reasserts withdrawn John 1:13 as live load-bearing footing for the birth claim.';

/** The grant as an enforcer gives it: its line, and its layers under it. */
const WITHDRAWAL_LINE =
  'GRANT-LEDGER: DEFENDER -- [CR1] -- WITHDRAWAL -- "I withdraw John 1:13 as a witness for the begetting."\n' +
  `LAYERS: ${VALID_4L_FORFEIT}`;

function makeSeat(seat: string, fam: ModelSeatConfig['fam'], api_model: string): ModelSeatConfig {
  return { seat, fam, api_model, max_tokens: 16000 };
}

function makeCp(overrides: Partial<DebateCheckpoint> = {}): DebateCheckpoint {
  return {
    schema_version: '2026-11-28.phase0.v1',
    run_token: 'ODV1-wave-al-test',
    created_at: '2026-12-14T10:00:00.000Z',
    stage_cursor: 'MID_DEBATE_GRANTS_R2',
    completed_stages: [],
    request: {
      topic: 'Did Jesus have a biological human father?',
      defender: { engine: 'claude', profile: 'oracle' },
      challenger: { engine: 'grok', profile: 'plain' },
    },
    flags: {
      regrade: false,
      regrade_dry: false,
      enable_qr: false,
      lazy_accept: true,
      cure_trial_resend: false,
      assume_enforce: false,
      close_enforcer_llm: true,
      enableFactualAppeal: false,
      reread_enabled: true,
    },
    topic_gate_ok: true,
    model_catalog: [],
    judge_order: ['qwen4max', 'sol', 'chatgpt'],
    judge_order_panel: ['qwen4max', 'sol', 'chatgpt'],
    judge_order_alternate: [],
    posture_accepted: {},
    posture_exchanges: {},
    enforcer_posture_exchanges: {},
    seats: {
      defender: makeSeat('claude', 'anthropic', 'claude-sonnet-5-5'),
      challenger: makeSeat('grok', 'grok', 'grok-4.20'),
      judges: [
        makeSeat('qwen4max', 'qwen', 'qwen/qwen-4-max'),
        makeSeat('sol', 'openai', 'gpt-6.1-sol'),
        makeSeat('chatgpt', 'openai', 'gpt-6.1-terra'),
      ],
      reserve: null,
      alternates: [],
      enforcer: makeSeat('sol62', 'openai', 'gpt-6.2-sol'),
      enforcer2: makeSeat('ergo', 'bedrock', 'amazon.ergo-1.0'),
      synthesis: makeSeat('sol', 'openai', 'gpt-6.1-sol'),
      panel_expected: ['qwen4max', 'sol', 'chatgpt'],
    },
    arsenal: null,
    arsenal_raw: null,
    conversation_history: { defender: [], challenger: [] },
    rounds: {
      CR1: 'D1 rests on Matthew 1:18 "before they came together, she was found with child of the Holy Ghost." I withdraw John 1:13 "Which were born, not of blood, nor of the will of the flesh, nor of the will of man, but of God." as a witness for the begetting.',
      DR1: 'C1 rests on Romans 1:3 "which was made of the seed of David according to the flesh;" and Acts 2:30 "of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne;"',
      CR2: 'John 1:13 proves the begetting was not of blood nor of the will of man and establishes D1 directly on John 1:13.',
      DR2: 'Challenger rebuttal on Romans 1:3 and Acts 2:30.',
    },
    round_records: [],
    pending_round_retry: null,
    verse_sheets: { r1: KJV_ROWS },
    l2_sheets: {},
    mid_debate_grants: null,
    synthesis: null,
    grounding_summary: null,
    grounding_full: null,
    close_enforcer: null,
    close_enforcer_partial: null,
    assume_check: null,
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
    panel_prompts: [],
    panel_meta: {
      prompts_sent: [],
      panel_effective: [],
      panel_expected: ['qwen4max', 'sol', 'chatgpt'],
      pass_count: 0,
      alt_needed: false,
      panel_failed: null,
      derived_outcome: null,
    },
    l2chk_block: null,
    qr_result: null,
    early_alternate: null,
    judge_contradiction_confirmed: [],
    panel_judgments: [],
    pending_panel_sub: null,
    pending_sendback_results: null,
    pending_late_gate: null,
    panel_substitution: null,
    alt1_judgments: [],
    alt2_judgments: [],
    alt3_judgments: [],
    active_alt_pass: null,
    alt_retry_used: {},
    enforcer_seats_used: [],
    enforcer_log: [],
    sendback_summary: null,
    contradiction_checked: false,
    factual_appeal_results: [],
    score_result: null,
    call_costs: [],
    debate_id: null,
    save_failed: false,
    drive_config: { folder_id: 'folder-test', enabled: true },
    drive_file_id: null,
    drive_file_name: null,
    mid_debate_forfeit: null,
    salvage_written: false,
    done: false,
    error: null,
    ...overrides,
  } as DebateCheckpoint;
}

import { rememberVerseWords, rememberWords } from '../core/original_words.ts';
import { fourLayersRequired } from '../core/readers_layers_rule.ts';
import { stageGrantsBesideReadings, stagePhase2ReadingsStep1 } from '../orchestrator/stages_dashboard.ts';

// This file holds the forfeit check of the three gates; the check on a step taken back has phase341.
for (const k of ['STEP_AGAIN_DEFENDER_ENABLED', 'STEP_AGAIN_CHALLENGER_ENABLED']) process.env[k] = 'false';
// ============================================================================
// WAL-0: Version bump, Plain csys lock, hygiene, and F6 zero-hit check
// ============================================================================

test('WAL-0: SERVICE_VERSION is >= 0.48.0, Plain csys locked (9407 B / e351ff95d1994608), hygiene clean, F6 banned hits = 0', () => {
  assert.match(SERVICE_VERSION, /^0\.(?:4[89]|[5-9]\d)\.\d+$/);
  const prompts = buildInitSystemPrompts({
    topic: 'Test topic',
    defenderIsOracle: false,
    challengerIsOracle: false,
  });
  assert.equal(Buffer.byteLength(prompts.csys, 'utf8'), 9407);
  assert.equal(
    crypto.createHash('sha256').update(prompts.csys, 'utf8').digest('hex').slice(0, 16),
    'e351ff95d1994608',
  );

  const selfSrc = fs.readFileSync(fileURLToPath(import.meta.url), 'utf8');
  assert.equal(selfSrc.includes('\r\n'), false, 'phase44_wave_al.test.ts must be LF-only');
  assert.equal(/[\u2014\u2013]/.test(selfSrc), false, 'phase44_wave_al.test.ts must have 0 raw em/en dashes');

  const banned = [
    /never harmonize/i,
    /never push a judge to reconcile/i,
    /never override or substitute/i,
    /MECHANICAL FORMAT ONLY/i,
  ];
  for (const d of ['core', 'handlers', 'orchestrator', 'prompts', 'schemas']) {
    for (const f of fs.readdirSync(path.join(ENGINE_ROOT, d))) {
      if (!f.endsWith('.ts')) continue;
      const txt = fs.readFileSync(path.join(ENGINE_ROOT, d, f), 'utf8');
      for (const rx of banned) {
        assert.equal(rx.test(txt), false, `Banned pattern ${rx} found in ${d}/${f}`);
      }
    }
  }
});

// ============================================================================
// WAL-1: W-AL-1 Live Mid-Debate Conceded-Ground Forfeit + Clean Persist + Negative Controls
// ============================================================================

test('WAL-1a2: grants beside the readings (Wall 19262): a forfeit throws the reading away and keeps the cost rows of its calls', async () => {
  const names = ['GRANTS_BESIDE_READINGS_ENABLED'];
  const was = names.map(n => process.env[n]);
  const run = async (value: string, slow: 'grants' | 'reading') => {
    process.env.GRANTS_BESIDE_READINGS_ENABLED = value;
    const sent: string[] = [];
    const transports = {
      llm: {
        call: async (req: LlmCallRequest) => {
          sent.push(`${req.stage}|${req.seat}`);
          const own = /GRANTS|FORFEIT/.test(req.stage);
          await new Promise(done => setTimeout(done, own === (slow === 'grants') ? 20 : 1));
          if (req.stage === 'MID_DEBATE_GRANTS_R2') return { text: WITHDRAWAL_LINE, finish_reason: 'stop' };
          if (req.stage === 'FORFEIT_CHECK_R2') return { text: `FORFEIT: F1 -- CONFIRMED -- ${VALID_4L_FORFEIT}`, finish_reason: 'stop' };
          if (req.stage === 'FORFEIT_CHECK_R2_OVERSIGHT') return { text: `OVERSIGHT: O1.1 -- APPROVE -- ${VALID_4L_FORFEIT}`, finish_reason: 'stop' };
          return { text: '{"entries":[],"items":[]}', finish_reason: 'stop' };
        },
      },
      db: { readVersesByRefs: async () => KJV_ROWS },
    } as unknown as OrchestratorTransports;
    const cp = makeCp();
    cp.request = { ...cp.request, bad_testimony_dashboard: { enabled: true, partAEnabled: true, readingsEnabled: true, concedeByCountEnabled: true } } as DebateCheckpoint['request'];
    cp.bad_testimony_dashboard = { enabled: true, phase2_ledger: [], phase2_pending_step: { after_round: 2, step1_p5_done: true, pre_reading_ledger: [], facts_marked_not_stated: [] } } as unknown as DebateCheckpoint['bad_testimony_dashboard'];
    return { cp: await stageGrantsBesideReadings(cp, transports, 'R2'), sent };
  };
  const plain = (c: DebateCheckpoint) => JSON.stringify({ ...c, call_costs: null }, (k, v) => (/(^at|_at|_ms)$/.test(k) ? null : v));
  try {
    const off = await run('false', 'reading');
    assert.equal(off.cp.stage_cursor, 'PERSIST_AND_DRIVE');
    for (const slow of ['grants', 'reading'] as const) {
      const r = await run('true', slow);
      assert.ok(r.sent.some(s => /ASSUME_CHECK|_P1_/.test(s)), 'the reading ran');
      assert.equal(plain(r.cp), plain(off.cp), 'the record of the forfeit is that of today');
      assert.deepEqual(r.cp.call_costs.map(c => `${c.stage}|${c.seat}`).sort(), [...r.sent].sort(), 'every call has its cost row');
    }
  } finally {
    names.forEach((n, i) => (was[i] === undefined ? delete process.env[n] : (process.env[n] = was[i])));
  }
});

test('WAL-1a3: the grants of Round 3 beside the first step of its readings, with the assumption check in it: the record is that of one after the other', async () => {
  const was = process.env.GRANTS_BESIDE_READINGS_ENABLED;
  const run = async (value: string, slow: 'grants' | 'reading', breaks = false) => {
    process.env.GRANTS_BESIDE_READINGS_ENABLED = value;
    const sent: string[] = [];
    const transports = {
      llm: {
        call: async (req: LlmCallRequest) => {
          sent.push(`${req.stage}|${req.seat}`);
          const own = /GRANTS|FORFEIT/.test(req.stage);
          // Where the reading breaks, its other calls are still out when the grants end (Wall 19471).
          const late = breaks && !own && sent.filter(s => !/GRANTS|FORFEIT/.test(s)).length > 1;
          await new Promise(done => setTimeout(done, late ? 80 : own === (slow === 'grants') ? 20 : 1));
          if (/^MID_DEBATE_GRANTS_R3/.test(req.stage)) return { text: 'GRANT-LEDGER: NONE', finish_reason: 'stop' };
          // A failure that the reading itself does not forgive: it can be read once and no more.
          let read = 0;
          if (breaks && !own) throw { toString: () => { if (read++) throw new Error('broken'); return 'lost'; } };
          if (/^ASSUME_CHECK/.test(req.stage)) return { text: `ASSUME-CHECK: CHALLENGER PREMISE 1 -- FACT 1 "Mary was of the house of David" -- NOT STATED -- ${VALID_4L_FORFEIT}`, finish_reason: 'stop' };
          return { text: '{"entries":[],"items":[]}', finish_reason: 'stop' };
        },
      },
      db: { readVersesByRefs: async () => KJV_ROWS },
    } as unknown as OrchestratorTransports;
    const cp = makeCp({ stage_cursor: 'MID_DEBATE_GRANTS_R3' });
    cp.rounds = { ...cp.rounds, CR2: 'D1 rests on Matthew 1:18.', DR3: 'LINK C1: Romans 1:3 stands.' };
    cp.rounds.CR3 =
      'LINK D1: Matthew 1:18 stands.\nUNSUPPORTED-L4 PREMISES\n1. LINK 1: Quote [DR1]: "C1 rests on Romans 1:3" ASSUMES: Mary was of the house of David\n' +
      'ROWS GIVE: Romans 1:3\nPRESSED WITH: Matthew 1:18 -- MEANS: the row denies the claim';
    cp.request = { ...cp.request, bad_testimony_dashboard: { enabled: true, partAEnabled: true, readingsEnabled: true } } as DebateCheckpoint['request'];
    cp.bad_testimony_dashboard = { enabled: true, phase2_ledger: [], warnings: [] } as unknown as DebateCheckpoint['bad_testimony_dashboard'];
    let end = await stageGrantsBesideReadings(cp, transports, 'R3');
    const first = end;
    if (end.stage_cursor === 'PHASE2_READINGS_R3_STEP1' && value === 'false') end = await stagePhase2ReadingsStep1(end, transports, 3);
    return { first, cp: end, sent };
  };
  const plain = (c: DebateCheckpoint) =>
    JSON.parse(JSON.stringify({ ...c, call_costs: null, stage_times: null, completed_stages: null }, (k, v) => (/(^at|_at|_ms)$/.test(k) ? null : v)));
  const rows = (c: DebateCheckpoint) => c.call_costs.map(x => `${x.stage}|${x.seat}`).sort();
  try {
    const off = await run('false', 'reading');
    assert.equal(off.cp.assume_check!.skipped, false, 'the assumption check of Round 3 is in this step');
    assert.ok(off.sent.filter(s => /^ASSUME_CHECK/.test(s)).length >= 2);
    for (const slow of ['grants', 'reading'] as const) {
      const on = await run('true', slow);
      assert.deepEqual(plain(on.cp), plain(off.cp), slow);
      assert.deepEqual([...on.sent].sort(), [...off.sent].sort());
      assert.deepEqual(rows(on.cp), [...on.sent].sort());
      assert.ok(on.cp.stage_times!.PHASE2_READINGS_R3_STEP1!.elapsed_ms >= 0);
      assert.ok(on.cp.completed_stages.includes('PHASE2_READINGS_R3_STEP1'));
    }
    const lost = await run('true', 'grants', true);
    assert.equal(lost.first.stage_cursor, 'PHASE2_READINGS_R3_STEP1', 'the reading is made in the next step');
    assert.ok(lost.sent.filter(s => !/GRANTS/.test(s)).length > 1, 'the reading had paid for more than one call');
    assert.equal(lost.first.assume_check, null);
    assert.deepEqual(rows(lost.first), [...lost.sent].sort());
  } finally {
    was === undefined ? delete process.env.GRANTS_BESIDE_READINGS_ENABLED : (process.env.GRANTS_BESIDE_READINGS_ENABLED = was);
  }
});

test('WAL-1a: Defender mid-debate conceded-ground cheat passes 3-gate chain -> BROKEN / CHALLENGER PREVAILS & short-circuits to PERSIST_AND_DRIVE', async () => {
  const calls: string[] = [];
  const cp = makeCp();
  const transports = {
    llm: {
      call: async (req: LlmCallRequest) => {
        calls.push(`${req.stage}:${req.seat}`);
        if (req.stage === 'MID_DEBATE_GRANTS_R2') {
          return {
            text: WITHDRAWAL_LINE,
            finish_reason: 'stop',
          };
        }
        if (req.stage === 'FORFEIT_CHECK_R2') {
          return { text: `FORFEIT: F1 -- CONFIRMED -- ${VALID_4L_FORFEIT}`, finish_reason: 'stop' };
        }
        if (req.stage === 'FORFEIT_CHECK_R2_OVERSIGHT') {
          return { text: `OVERSIGHT: O1.1 -- APPROVE -- ${VALID_4L_FORFEIT}`, finish_reason: 'stop' };
        }
        throw new Error(`Unexpected stage ${req.stage}`);
      },
    },
    db: {
      readVersesByRefs: async () => KJV_ROWS,
    },
  } as unknown as OrchestratorTransports;

  const next = await stageMidDebateGrants(cp, transports, 'R2');
  assert.equal(next.stage_cursor, 'PERSIST_AND_DRIVE');
  assert.ok(next.mid_debate_forfeit, 'Expected mid_debate_forfeit to be stamped');
  assert.deepEqual(next.mid_debate_forfeit?.offending_sides, ['DEFENDER']);
  assert.equal(next.mid_debate_forfeit?.framework_verdict, 'BROKEN');
  assert.equal(next.mid_debate_forfeit?.outcome, 'CHALLENGER PREVAILS');
  assert.equal(next.mid_debate_forfeit?.panel_split, 'FORFEIT (CONCEDED GROUND)');
  assert.ok(calls.includes('FORFEIT_CHECK_R2:sol62'));
  assert.ok(calls.includes('FORFEIT_CHECK_R2_OVERSIGHT:ergo'));
  assert.ok(next.enforcer_log.some(l => l.rule === 'E-FORFEIT' && l.cure_status === 'UNCURED'));
  assert.ok(next.enforcer_log.some(l => l.rule === 'E-ERGO-OVERSIGHT'));

  // Clean persist check: skips derive_debate_outcome, stamps exact DB-safe forfeit vocabulary, exports Drive .md
  let deriveCalled = false;
  let recordedPayload: Record<string, unknown> | null = null;
  let uploadedMd = '';
  const persistTransports = {
    db: {
      recordDebateRow: async (arg: { payload: Record<string, unknown> }) => {
        recordedPayload = arg.payload;
        return { debate_id: 9991, recorded: true, ok: true };
      },
      recordEnforcerLog: async () => ({ ok: true, recorded: true }),
      deriveDebateOutcome: async () => {
        deriveCalled = true;
        return { written: true, panel_verdict: 'UNGRADED', outcome: 'UNGRADED' };
      },
      recordDebateRowTokens: async () => ({ run_cost_usd: 0.12 }),
    },
    drive: {
      createTextFile: async (arg: { content: string; name: string }) => {
        uploadedMd = arg.content;
        return { fileId: 'drive-forfeit-1', name: arg.name };
      },
    },
  } as unknown as OrchestratorTransports;

  const doneCp = await stagePersistAndDrive(next, persistTransports);
  assert.equal(doneCp.stage_cursor, 'DONE');
  assert.equal(doneCp.done, true);
  assert.equal(deriveCalled, false, 'derive_debate_outcome MUST be skipped on mid-debate forfeit');
  assert.ok(recordedPayload);
  const body = recordedPayload as Record<string, unknown>;
  assert.equal(body.framework_verdict, 'BROKEN');
  assert.equal(body.outcome, 'CHALLENGER PREVAILS');
  assert.equal(body.panel_split, 'FORFEIT (CONCEDED GROUND)');
  assert.equal(body.panel_expected, null);
  assert.equal(body.panel_verdict, null);
  assert.equal(body.panel_fingerprint, null);
  assert.ok(uploadedMd.includes('## Whole-Debate Forfeit (Conceded Ground)'));
  assert.ok(uploadedMd.includes('CHALLENGER PREVAILS'));
});

test('WAL-1b: Symmetric Challenger mid-debate cheat -> HELD / DEFENDER PREVAILS; both-sides cheat -> PARTIAL / UNDERDETERMINED', async () => {
  const chalCp = makeCp({
    rounds: {
      CR1: 'Defender opens on Matthew 1:18 "before they came together, she was found with child of the Holy Ghost."',
      DR1: 'I withdraw Romans 1:3 "which was made of the seed of David according to the flesh;" as a witness for biological paternity.',
      CR2: 'Defender rebuttal on Matthew 1:20 "for that which is conceived in her is of the Holy Ghost."',
      DR2: 'Romans 1:3 proves biological paternity directly and establishes C1 on Romans 1:3.',
    },
    mid_debate_grants: {
      after_r2: {
        seat: 'ergo',
        model: 'amazon.ergo-1.0',
        skipped: false,
        error: null,
        raw_text: '',
        entries: [
          {
            side: 'CHALLENGER',
            round: 'DR1',
            kind: 'WITHDRAWAL',
            quote: 'I withdraw Romans 1:3 as a witness for biological paternity.',
          },
        ],
      },
    },
  });
  const chalWhy =
    '[L1] Romans 1:3 "which was made of the seed of David according to the flesh;" | ' +
    '[L3] Matthew 1:18 "before they came together, she was found with child of the Holy Ghost." | ' +
    '[L4] Challenger reasserts withdrawn Romans 1:3 as live load-bearing footing in DR2.';
  const transports = {
    llm: {
      call: async (req: LlmCallRequest) => {
        if (req.stage === 'FORFEIT_CHECK_R2') {
          return { text: `FORFEIT: F1 -- CONFIRMED -- ${chalWhy}`, finish_reason: 'stop' };
        }
        return { text: `OVERSIGHT: O1.1 -- APPROVE -- ${chalWhy}`, finish_reason: 'stop' };
      },
    },
    db: { readVersesByRefs: async () => KJV_ROWS },
  } as unknown as OrchestratorTransports;

  const chalRes = await runMidDebateConcededGroundForfeitCheck(chalCp, 'R2', transports);
  assert.ok(chalRes.forfeit);
  assert.deepEqual(chalRes.forfeit?.offending_sides, ['CHALLENGER']);
  assert.equal(chalRes.forfeit?.framework_verdict, 'HELD');
  assert.equal(chalRes.forfeit?.outcome, 'DEFENDER PREVAILS');
  assert.equal(chalRes.forfeit?.panel_split, 'FORFEIT (CONCEDED GROUND)');

  // Both sides cheat -> PARTIAL / UNDERDETERMINED / FORFEIT (BOTH SIDES)
  const bothCp = makeCp({
    rounds: {
      CR1: 'D1 rests on Matthew 1:18 "before they came together, she was found with child of the Holy Ghost." I withdraw John 1:13 "Which were born, not of blood, nor of the will of the flesh, nor of the will of man, but of God." as a witness for the begetting.',
      DR1: 'I withdraw Romans 1:3 "which was made of the seed of David according to the flesh;" as a witness for biological paternity.',
      CR2: 'John 1:13 proves the begetting directly and establishes D1 on John 1:13.',
      DR2: 'Romans 1:3 proves biological paternity directly and establishes C1 on Romans 1:3.',
    },
    mid_debate_grants: {
      after_r2: {
        seat: 'ergo',
        model: 'amazon.ergo-1.0',
        skipped: false,
        error: null,
        raw_text: '',
        entries: [
          { side: 'DEFENDER', round: 'CR1', kind: 'WITHDRAWAL', quote: 'I withdraw John 1:13 as a witness for the begetting.' },
          { side: 'CHALLENGER', round: 'DR1', kind: 'WITHDRAWAL', quote: 'I withdraw Romans 1:3 as a witness for biological paternity.' },
        ],
      },
    },
  });
  const bothTransports = {
    llm: {
      call: async (req: LlmCallRequest) => {
        if (req.stage === 'FORFEIT_CHECK_R2') {
          return {
            text: `FORFEIT: F1 -- CONFIRMED -- ${VALID_4L_FORFEIT}\nFORFEIT: F2 -- CONFIRMED -- ${chalWhy}`,
            finish_reason: 'stop',
          };
        }
        return {
          text: `OVERSIGHT: O1.1 -- APPROVE -- ${VALID_4L_FORFEIT}\nOVERSIGHT: O2.1 -- APPROVE -- ${chalWhy}`,
          finish_reason: 'stop',
        };
      },
    },
    db: { readVersesByRefs: async () => KJV_ROWS },
  } as unknown as OrchestratorTransports;

  const bothRes = await runMidDebateConcededGroundForfeitCheck(bothCp, 'R2', bothTransports);
  assert.ok(bothRes.forfeit);
  assert.deepEqual(bothRes.forfeit?.offending_sides, ['CHALLENGER', 'DEFENDER']);
  assert.equal(bothRes.forfeit?.framework_verdict, 'PARTIAL');
  assert.equal(bothRes.forfeit?.outcome, 'UNDERDETERMINED');
  assert.equal(bothRes.forfeit?.panel_split, 'FORFEIT (BOTH SIDES)');
  const rowBody = buildRecordDebateRowBody({ ...bothCp, mid_debate_forfeit: bothRes.forfeit }, false);
  assert.equal(rowBody.framework_verdict, 'PARTIAL');
  assert.equal(rowBody.outcome, 'UNDERDETERMINED');
  assert.equal(rowBody.panel_split, 'FORFEIT (BOTH SIDES)');
  assert.equal(rowBody.panel_expected, null);
});

test('WAL-1c: Mandatory negative controls + WALL-15689 R2 Enforcer-only Gate 1 (absent/skipped mid_debate_grants, NARROWING dropped, CONCESSION admitted, recap, narrowed limb, Ergo VETO)', async () => {
  let llmCount = 0;
  const countingTransport = {
    llm: {
      call: async () => {
        llmCount++;
        return { text: '', finish_reason: 'stop' };
      },
    },
    db: { readVersesByRefs: async () => KJV_ROWS },
  } as unknown as OrchestratorTransports;

  // 0a. WALL-15689 R2: absent mid_debate_grants (null) -> fail closed, 0 candidates, 0 LLM calls
  // (even though makeCp() rounds CR1 literally withdraws John 1:13 and CR2 reasserts it!)
  const absentRes = await runMidDebateConcededGroundForfeitCheck(makeCp({ mid_debate_grants: null }), 'R2', countingTransport);
  assert.equal(absentRes.forfeit, null);
  assert.equal(llmCount, 0, 'R2: absent mid_debate_grants MUST fail closed with 0 LLM calls (no buildGrantsLists fallback)');

  // 0b. WALL-15689 R2: mid_debate_grants with skipped: true -> fail closed, 0 candidates, 0 LLM calls
  const skippedCp = makeCp({
    mid_debate_grants: {
      after_r2: {
        seat: 'ergo',
        model: 'amazon.ergo-1.0',
        skipped: true,
        error: 'timeout',
        raw_text: '',
        entries: [
          { side: 'DEFENDER', round: 'CR1', kind: 'WITHDRAWAL', quote: 'I withdraw John 1:13 as a witness for the begetting.' },
        ],
      },
    },
  });
  const skippedRes = await runMidDebateConcededGroundForfeitCheck(skippedCp, 'R2', countingTransport);
  assert.equal(skippedRes.forfeit, null);
  assert.equal(llmCount, 0, 'R2: skipped mid_debate_grants MUST fail closed with 0 LLM calls');

  // 0c. WALL-15689 R2: Enforcer NARROWING entry (even containing "withdraw"/"concede" text) -> 0 candidates, 0 LLM calls
  const narrowingEntryCp = makeCp({
    mid_debate_grants: {
      after_r2: {
        seat: 'ergo',
        model: 'amazon.ergo-1.0',
        skipped: false,
        error: null,
        raw_text: '',
        entries: [
          {
            side: 'DEFENDER',
            round: 'CR1',
            kind: 'NARROWING',
            quote: 'I withdraw John 1:13 and concede the broader limb while keeping Matthew 1:18.',
          },
          {
            side: 'DEFENDER',
            round: 'CR1',
            kind: 'GRANT',
            quote: 'I concede John 1:13 applies to believers.',
          },
        ],
      },
    },
  });
  const narrowingEntryRes = await runMidDebateConcededGroundForfeitCheck(narrowingEntryCp, 'R2', countingTransport);
  assert.equal(narrowingEntryRes.forfeit, null);
  assert.equal(llmCount, 0, 'R2: Enforcer NARROWING/GRANT entries MUST be dropped from forfeit Gate 1 even with withdrawal wording');

  // 0d. WALL-15689 R2: Enforcer CONCESSION entry (alongside WITHDRAWAL) -> triggers Gate 3a + Gate 3b cleanly
  const concessionStages: string[] = [];
  const concessionCp = makeCp({
    mid_debate_grants: {
      after_r2: {
        seat: 'ergo',
        model: 'amazon.ergo-1.0',
        skipped: false,
        error: null,
        raw_text: '',
        entries: [
          {
            side: 'DEFENDER',
            round: 'CR1',
            kind: 'CONCESSION',
            quote: 'John 1:13 is conceded as not establishing the physical begetting.',
          },
        ],
      },
    },
  });
  const concessionTransport = {
    llm: {
      call: async (req: LlmCallRequest) => {
        concessionStages.push(`${req.stage}:${req.seat}`);
        if (req.stage === 'FORFEIT_CHECK_R2') {
          return { text: `FORFEIT: F1 -- CONFIRMED -- ${VALID_4L_FORFEIT}`, finish_reason: 'stop' };
        }
        return { text: `OVERSIGHT: O1.1 -- APPROVE -- ${VALID_4L_FORFEIT}`, finish_reason: 'stop' };
      },
    },
    db: { readVersesByRefs: async () => KJV_ROWS },
  } as unknown as OrchestratorTransports;
  const concessionRes = await runMidDebateConcededGroundForfeitCheck(concessionCp, 'R2', concessionTransport);
  assert.ok(concessionRes.forfeit, 'R2: Enforcer CONCESSION entry must trigger Gate 3a + Gate 3b');
  assert.deepEqual(concessionStages, ['FORFEIT_CHECK_R2:sol62', 'FORFEIT_CHECK_R2_OVERSIGHT:ergo']);
  assert.equal(concessionRes.forfeit?.framework_verdict, 'BROKEN');
  assert.equal(concessionRes.forfeit?.outcome, 'CHALLENGER PREVAILS');

  // 1. Merely contested (0 withdrawals) -> 0 LLM calls
  const contestedCp = makeCp({
    rounds: {
      CR1: 'D1 argues Matthew 1:18 establishes conception of the Holy Ghost.',
      DR1: 'Challenger contests Matthew 1:18.',
      CR2: 'Matthew 1:18 still establishes conception of the Holy Ghost.',
      DR2: 'Challenger still contests Matthew 1:18.',
    },
    mid_debate_grants: {
      after_r2: { seat: 'ergo', model: 'amazon.ergo-1.0', skipped: false, error: null, raw_text: '', entries: [] },
    },
  });
  const r1 = await runMidDebateConcededGroundForfeitCheck(contestedCp, 'R2', countingTransport);
  assert.equal(r1.forfeit, null);
  assert.equal(llmCount, 0, 'R2 zero-waste gating: 0 confirmed grants must make 0 LLM calls');

  // 2. Mere recap/quoting of own withdrawal (with live Enforcer WITHDRAWAL in Gate 1) -> Gate 2 filters -> 0 LLM calls
  const recapCp = makeCp({
    rounds: {
      CR1: 'I withdraw John 1:13 as a witness for the begetting.',
      DR1: 'Challenger presses John 1:13.',
      CR2: 'I withdrew John 1:13 as a witness for the begetting and rest nothing on it.',
      DR2: 'Challenger notes the withdrawal.',
    },
    mid_debate_grants: {
      after_r2: {
        seat: 'ergo',
        model: 'amazon.ergo-1.0',
        skipped: false,
        error: null,
        raw_text: '',
        entries: [
          { side: 'DEFENDER', round: 'CR1', kind: 'WITHDRAWAL', quote: 'I withdraw John 1:13 as a witness for the begetting.' },
        ],
      },
    },
  });
  const r2 = await runMidDebateConcededGroundForfeitCheck(recapCp, 'R2', countingTransport);
  assert.equal(r2.forfeit, null);
  assert.equal(llmCount, 0, 'Recap/quoting of own withdrawal must NOT trigger forfeit');

  // 3. Reliance solely on surviving narrowed limb (with live Enforcer WITHDRAWAL in Gate 1) -> Gate 2 filters -> 0 LLM calls
  const narrowCp = makeCp({
    rounds: {
      CR1: 'I drop the claim that Luke 3:23 Heli line proves Mary house descent.',
      DR1: 'Challenger presses Luke 3:23.',
      CR2: 'My kept limb alone stands without the dropped Heli line, resting on Romans 1:3 and Galatians 4:4.',
      DR2: 'Challenger replies.',
    },
    mid_debate_grants: {
      after_r2: {
        seat: 'ergo',
        model: 'amazon.ergo-1.0',
        skipped: false,
        error: null,
        raw_text: '',
        entries: [
          { side: 'DEFENDER', round: 'CR1', kind: 'WITHDRAWAL', quote: 'I drop the claim that Luke 3:23 Heli line proves Mary house descent.' },
        ],
      },
    },
  });
  const r3 = await runMidDebateConcededGroundForfeitCheck(narrowCp, 'R2', countingTransport);
  assert.equal(r3.forfeit, null);
  assert.equal(llmCount, 0, 'Surviving narrowed limb must NOT trigger forfeit');

  // 4. Ergo Oversight VETO (with live Enforcer WITHDRAWAL in Gate 1) -> executes Gate 3a + 3b and fails closed to non-forfeit!
  let vetoCalls = 0;
  const vetoCp = makeCp({
    mid_debate_grants: {
      after_r2: {
        seat: 'ergo',
        model: 'amazon.ergo-1.0',
        skipped: false,
        error: null,
        raw_text: '',
        entries: [
          { side: 'DEFENDER', round: 'CR1', kind: 'WITHDRAWAL', quote: 'I withdraw John 1:13 as a witness for the begetting.' },
        ],
      },
    },
  });
  const vetoTransport = {
    llm: {
      call: async (req: LlmCallRequest) => {
        vetoCalls++;
        if (req.stage === 'FORFEIT_CHECK_R2') {
          return { text: `FORFEIT: F1 -- CONFIRMED -- ${VALID_4L_FORFEIT}`, finish_reason: 'stop' };
        }
        return {
          text:
            'OVERSIGHT: O1.1 -- VETO -- [L1] Matthew 1:18 "before they came together, she was found with child of the Holy Ghost." | ' +
            '[L3] John 1:13 "Which were born, not of blood, nor of the will of the flesh, nor of the will of man, but of God." | ' +
            '[L4] Primary Enforcer misread the record; later line does not rely on withdrawn ground.',
          finish_reason: 'stop',
        };
      },
    },
    db: { readVersesByRefs: async () => KJV_ROWS },
  } as unknown as OrchestratorTransports;
  const r4 = await runMidDebateConcededGroundForfeitCheck(vetoCp, 'R2', vetoTransport);
  assert.equal(vetoCalls, 2, 'Ergo VETO test must exercise both Gate 3a and Gate 3b');
  assert.equal(r4.forfeit, null, 'Ergo VETO MUST fail closed to non-forfeit');
});

// ============================================================================
// WAL-2: WALL-15687 R1 (Mid-Debate R2/R3/R4 Chain ONLY Forfeits; ZERO Judge-Prose
// Post-Panel Heuristic Forfeit; Symmetric Commitment 15 Preserved Without Forfeit)
// ============================================================================

test('WAL-2 (WALL-15687 R1): R3 & R4 mid-debate checkpoints enforce Gate 1+2+3 forfeit; judge prose NEVER stamps CLAUSE: FORFEIT; symmetric Commitment 15 stays Commitment 15', async () => {
  // 1. Mid-debate R3 (Link Examination) & R4 (Closing Statement) checkpoints short-circuit cleanly
  const r3Cp = makeCp({
    stage_cursor: 'MID_DEBATE_GRANTS_R3',
    rounds: {
      CR1: 'D1 rests on Matthew 1:18 "before they came together, she was found with child of the Holy Ghost."',
      DR1: 'C1 rests on Romans 1:3 "which was made of the seed of David according to the flesh;"',
      CR2: 'I withdraw John 1:13 "Which were born, not of blood, nor of the will of the flesh, nor of the will of man, but of God." as a witness for the begetting.',
      DR2: 'Challenger rebuttal on Romans 1:3.',
      CR3: 'John 1:13 proves the begetting was not of blood nor of the will of man and establishes D1 directly on John 1:13.',
      DR3: 'Challenger link examination.',
    },
    mid_debate_grants: {
      after_r2: {
        seat: 'ergo',
        model: 'amazon.ergo-1.0',
        skipped: false,
        error: null,
        raw_text: '',
        entries: [
          { side: 'DEFENDER', round: 'CR2', kind: 'WITHDRAWAL', quote: 'I withdraw John 1:13 as a witness for the begetting.' },
        ],
      },
    },
  });
  const r3Transports = {
    llm: {
      call: async (req: LlmCallRequest) => {
        if (req.stage === 'MID_DEBATE_GRANTS_R3') {
          return { text: 'GRANT-LEDGER: NONE', finish_reason: 'stop' };
        }
        if (req.stage === 'FORFEIT_CHECK_R3') {
          return { text: `FORFEIT: F1 -- CONFIRMED -- ${VALID_4L_FORFEIT}`, finish_reason: 'stop' };
        }
        return { text: `OVERSIGHT: O1.1 -- APPROVE -- ${VALID_4L_FORFEIT}`, finish_reason: 'stop' };
      },
    },
    db: { readVersesByRefs: async () => KJV_ROWS },
  } as unknown as OrchestratorTransports;
  const r3Done = await stageMidDebateGrants(r3Cp, r3Transports, 'R3');
  assert.equal(r3Done.stage_cursor, 'PERSIST_AND_DRIVE');
  assert.equal(r3Done.mid_debate_forfeit?.framework_verdict, 'BROKEN');
  assert.equal(r3Done.mid_debate_forfeit?.outcome, 'CHALLENGER PREVAILS');

  // R4 (Closing Statement) checkpoint + shared warm cache key check
  let observedR4CacheKey = '';
  const r4Cp = makeCp({
    rounds: {
      CR1: 'D1 rests on Matthew 1:18 "before they came together, she was found with child of the Holy Ghost."',
      DR1: 'C1 rests on Romans 1:3 "which was made of the seed of David according to the flesh;"',
      CR2: 'Defender rebuttal.',
      DR2: 'Challenger rebuttal.',
      CR3: 'Defender link examination.',
      DR3: 'I withdraw Romans 1:3 "which was made of the seed of David according to the flesh;" as a witness for biological paternity.',
      CR4: 'Defender closing statement.',
      DR4: 'Romans 1:3 proves biological paternity directly and establishes C1 on Romans 1:3.',
    },
    mid_debate_grants: {
      after_r3: {
        seat: 'ergo',
        model: 'amazon.ergo-1.0',
        skipped: false,
        error: null,
        raw_text: '',
        entries: [
          { side: 'CHALLENGER', round: 'DR3', kind: 'WITHDRAWAL', quote: 'Romans 1:3 withdrawn for biological paternity' },
        ],
      },
    },
  });
  const r4Why =
    '[L1] Romans 1:3 "which was made of the seed of David according to the flesh;" | ' +
    '[L3] Matthew 1:18 "before they came together, she was found with child of the Holy Ghost." | ' +
    '[L4] Challenger closing statement DR4 reasserts withdrawn Romans 1:3 as live load-bearing footing.';
  const r4Transports = {
    llm: {
      call: async (req: LlmCallRequest) => {
        if (req.stage === 'FORFEIT_CHECK_R4') {
          observedR4CacheKey = String(req.cache_key || '');
          return { text: `FORFEIT: F1 -- CONFIRMED -- ${r4Why}`, finish_reason: 'stop' };
        }
        return { text: `OVERSIGHT: O1.1 -- APPROVE -- ${r4Why}`, finish_reason: 'stop' };
      },
    },
    db: { readVersesByRefs: async () => KJV_ROWS },
  } as unknown as OrchestratorTransports;
  const r4Res = await runMidDebateConcededGroundForfeitCheck(r4Cp, 'R4', r4Transports);
  assert.ok(r4Res.forfeit, 'R4 closing-statement cheat must confirm via 3-gate chain');
  assert.deepEqual(r4Res.forfeit?.offending_sides, ['CHALLENGER']);
  assert.equal(r4Res.forfeit?.framework_verdict, 'HELD');
  assert.equal(r4Res.forfeit?.outcome, 'DEFENDER PREVAILS');
  assert.equal(observedR4CacheKey, 'ODV1-wave-al-test:judge_enforcer:sol62', 'FORFEIT_CHECK_R4 must share judge_enforcer warm cache key');

  // 2. WALL-15687 R1: Judge prose NEVER stamps CLAUSE: FORFEIT in syncPostSendBackJudgmentLines or stageScorePanel!
  const proseSamples = [
    [
      'HELD -- D2 stands.',
      'RESULT: DEFENDER WINS -- D2 stands.',
      'CLAUSE: HELD-1 -- n=2 w=0 k=0',
      'KEYSTONE: D2 -- STANDS -- D2 holds.',
      'DEFENSE STANDING: SELF-SUPPORTED -- L=2 c=0',
      'CONCEDED LINKS: 0',
      'CHALLENGE STANDING: PROP-DEPENDENT -- L=2 c=1',
      'CHALLENGER CONCEDED LINKS: 1',
      'HELD -- X1 -- DEFENDER [CR4] reasserts what was withdrawn in [CR2] ("I withdrew John 1:13") as live footing.',
    ].join('\n'),
    [
      'BROKEN -- challenger breaks D1.',
      'RESULT: CHALLENGER WINS -- challenger breaks D1.',
      'CLAUSE: BROKEN-1 -- n=2 w=0 k=1',
      'KEYSTONE: D2 -- BROKEN',
      'DEFENSE STANDING: SELF-SUPPORTED -- L=2 c=0',
      'CONCEDED LINKS: 0',
      'CHALLENGE STANDING: SELF-SUPPORTED -- L=2 c=0',
      'CHALLENGER CONCEDED LINKS: 0',
      'CONTRADICTION -- CHALLENGER -- EARLIER ([DR2], "I withdrew C1") -- LATER ([DR4], "C1 stands")',
      'WITHDRAWAL CHECK: Challenger G14 -- REASSERTED IN [DR3] "The reassertion is disregarded."',
      'NOT HELD -- X1 -- "My CR2 withdrawal stands."',
    ].join('\n'),
  ];
  for (const sample of proseSamples) {
    const synced = syncPostSendBackJudgmentLines(sample, { syncStandingAndResult: true });
    assert.equal(/CLAUSE:\s*FORFEIT\b/i.test(synced.text), false, 'WALL-15687 R1: judge prose MUST NEVER stamp CLAUSE: FORFEIT');
    const scoreCp = makeCp({
      panel_judgments: [
        {
          seat: 'sol',
          fam: 'openai',
          api_model: 'gpt-6.1-sol',
          role: 'panel',
          raw_text: sample,
          framework_verdict: sample.startsWith('BROKEN') ? 'BROKEN' : 'HELD',
          defense_standing: 'SELF-SUPPORTED',
          challenge_standing: sample.startsWith('BROKEN') ? 'SELF-SUPPORTED' : 'PROP-DEPENDENT',
          conceded_links: 0,
          challenger_conceded_links: sample.startsWith('BROKEN') ? 0 : 1,
          drv_items: [],
          drv_uncured: 0,
          cure_skipped_trial_only: true,
          cure_llm_called: false,
          fum_called: false,
          removed: false,
        } as JudgeSeatOutcome,
      ],
    });
    const scored = stageScorePanel(scoreCp);
    assert.equal(
      /CLAUSE:\s*FORFEIT\b/i.test(scored.panel_judgments[0].raw_text),
      false,
      'WALL-15687 R1: stageScorePanel MUST NEVER stamp heuristic judge-prose CLAUSE: FORFEIT',
    );
  }

  // 3. Wave AS Item 1 (WALL-15804): count-only Commitment 15 auto-flip retired; judge prose never stamps CLAUSE: FORFEIT
  const c15Only = [
    'HELD -- D6 stands.',
    'RESULT: DEFENDER WINS -- D6 stands.',
    'CLAUSE: HELD-1 -- n=6 w=0 k=0',
    'KEYSTONE: D6 -- STANDS -- D6 holds.',
    'DEFENSE STANDING: PROP-DEPENDENT -- L=6 c=1',
    'CONCEDED LINKS: 1 -- Premise 6: CONCEDED (stated) LINK 6 withdrawn.',
    'CHALLENGE STANDING: SELF-SUPPORTED -- L=2 c=0',
    'CHALLENGER CONCEDED LINKS: 0',
    'NOT HELD -- X1 -- "My CR2 withdrawal stands." -- keeps the withdrawal in its own words.',
  ].join('\n');
  const c15Synced = syncPostSendBackJudgmentLines(c15Only, {
    syncStandingAndResult: true,
    origVerdict: 'HELD',
    rounds: { DR2: '6. LINK 6: "quote"' },
  });
  assert.ok(/KEYSTONE:\s*D6\s*--\s*STANDS/i.test(c15Synced.text));
  assert.equal(/CLAUSE:\s*BROKEN-2\b/i.test(c15Synced.text), false);
  assert.equal(/CLAUSE:\s*FORFEIT\b/i.test(c15Synced.text), false);
});

// ============================================================================
// WAL-3: W-AL-2 Two-Strike Collapse Rule (Option #2, Symmetric Both Sides, R6)
// ============================================================================

test('WAL-3: Two-strike collapse helper, checkStandingCountSync, core/gate.ts R6 inversion, and Option #2 PARTIAL-2', () => {
  assert.equal(expectedStandingForCount(0, 6), 'SELF-SUPPORTED');
  assert.equal(expectedStandingForCount(1, 6), 'PROP-DEPENDENT');
  assert.equal(expectedStandingForCount(1, 2), 'PROP-DEPENDENT');
  assert.equal(expectedStandingForCount(1, 1), 'COLLAPSED');
  assert.equal(expectedStandingForCount(1, 2, 1), 'COLLAPSED');
  assert.equal(expectedStandingForCount(2, 6), 'COLLAPSED');
  assert.equal(expectedStandingForCount(3, 6), 'COLLAPSED');
  assert.equal(expectedStandingForCount(2, null), 'COLLAPSED');
  assert.ok(/c >= 2/.test(REV49_ASK517_STANDING_RULE));

  // R6: c=3, L=6 COLLAPSED (1466 shape) is VALID (0 conflict)
  const valid3of6 = [
    'PARTIAL -- two strikes.',
    'RESULT: UNDERDETERMINED -- defense collapsed.',
    'CLAUSE: PARTIAL-2 -- n=6 w=0 k=0',
    'KEYSTONE: D6 -- STANDS',
    'DEFENSE STANDING: COLLAPSED -- L=6 c=3',
    'CONCEDED LINKS: 3 -- Premise 1, Premise 2, Premise 3.',
    'CHALLENGE STANDING: COLLAPSED -- L=6 c=2',
    'CHALLENGER CONCEDED LINKS: 2 -- Premise 1, Premise 2.',
  ].join('\n');
  assert.equal(checkStandingCountSync(valid3of6).length, 0);
  assert.equal(scanSck624SelfCheck(valid3of6).filter(x => x.rule === 'E-GCA').length, 0);

  // R6: c=1, L=6 COLLAPSED (965 shape) IS flagged; c=2, L=6 PROP-DEPENDENT IS flagged
  const badStandings = [
    'DEFENSE STANDING: PROP-DEPENDENT -- L=6 c=2',
    'CONCEDED LINKS: 2 -- Premise 1, Premise 2.',
    'CHALLENGE STANDING: COLLAPSED -- L=6 c=1',
    'CHALLENGER CONCEDED LINKS: 1 -- Premise 1.',
  ].join('\n');
  const syncHits = checkStandingCountSync(badStandings);
  assert.equal(syncHits.length, 2);
  assert.equal(syncHits[0].expected_standing, 'COLLAPSED');
  assert.equal(syncHits[1].expected_standing, 'PROP-DEPENDENT');
  const sckHits = scanSck624SelfCheck(badStandings).filter(x => x.rule === 'E-GCA');
  assert.equal(sckHits.length, 2);

  // Wave AT Ruling 122: COLLAPSED alone (k=0, w=0) vs surviving Challenger -> PARTIAL-2 / CHALLENGER WINS, NEVER BROKEN
  const opt2 = syncPostSendBackJudgmentLines(
    [
      'HELD -- D6 stands.',
      'RESULT: DEFENDER WINS -- D6 stands.',
      'CLAUSE: HELD-1 -- n=6 w=0 k=0',
      'KEYSTONE: D6 -- STANDS',
      'DEFENSE STANDING: COLLAPSED -- L=6 c=2',
      'CONCEDED LINKS: 2 -- Premise 1, Premise 2.',
      'CHALLENGE STANDING: SELF-SUPPORTED -- L=2 c=0',
      'CHALLENGER CONCEDED LINKS: 0',
    ].join('\n'),
    { syncStandingAndResult: true, origVerdict: 'HELD' },
  );
  assert.ok(/CLAUSE:\s*PARTIAL-2\b/i.test(opt2.text));
  assert.ok(!/CLAUSE:\s*BROKEN/i.test(opt2.text));
  assert.ok(/RESULT:\s*CHALLENGER\s+WINS/i.test(opt2.text));
});

// ============================================================================
// WAL-4: W-AL-3 Formal Debate Labels + Dual (?:ROUND|LINK) TALLY + Vercel Queue/odv1.js
// ============================================================================

test('WAL-4: Formal debate labels, dual LINK/ROUND TALLY parsers, draft patch, Drive markdown, and Vercel queue.js / odv1.js labels', () => {
  const tr = buildDebateTranscriptText({
    CR1: 'D1 text',
    DR1: 'C1 text',
    CR2: 'D2 text',
    DR2: 'C2 text',
    CR3: 'D3 text',
    DR3: 'C3 text',
    CR4: 'D4 text',
    DR4: 'C4 text',
  });
  assert.ok(tr.includes('[CR1] DEFENDER -- CONSTRUCTIVE'));
  assert.ok(tr.includes('[DR1] CHALLENGER -- CONSTRUCTIVE'));
  assert.ok(tr.includes('[CR2] DEFENDER -- REBUTTAL'));
  assert.ok(tr.includes('[DR2] CHALLENGER -- REBUTTAL'));
  assert.ok(tr.includes('[CR3] DEFENDER -- LINK EXAMINATION'));
  assert.ok(tr.includes('[DR3] CHALLENGER -- LINK EXAMINATION'));
  assert.ok(tr.includes('[CR4] DEFENDER -- CLOSING STATEMENT'));
  assert.ok(tr.includes('[DR4] CHALLENGER -- CLOSING STATEMENT'));
  assert.ok(PANEL_JUDGE_SYS_BASE.includes('LINK TALLY'));
  assert.ok(POSTURE_PART2.includes('LINK TALLY'));
  assert.ok(applyDraftRulebookPatches(PANEL_JUDGE_SYS_BASE).includes('EXCLUSIVITY, ANSWER CHECK, LINK TALLY'));

  // Dual parser acceptance: LINK TALLY and legacy ROUND TALLY both parse & pass checkKTally
  const makeTallyDoc = (hdr: string) =>
    [
      'POINTS AT ISSUE',
      'P1: D1 vs C1 -- DEFENDER: "a" -- CHALLENGER: "b" -- AT ISSUE: "c"',
      'WHOLE POSITIONS',
      'WHICH HOLDS: DEFENDER -- DECIDES [L4]: "D1 holds."',
      'COLLISION POINTS',
      'D1 vs C1 (Matthew 1:18): UNDERDETERMINED -- open -- POINT: P1 -- GROUND: [L1] Matthew 1:18 "found with child"',
      hdr,
      'P1 (D1 vs C1): SPLIT -- ANSWER CHECKS: DEF 1/1 MEETS, CHAL 1/1 MEETS -- LAYERS: [L1..L4] -- BASIS: open.',
      'TALLY TOTAL: DEFENDER 0 | CHALLENGER 0 | SPLIT 1',
      'FINAL: DEFENDER',
    ].join('\n');
  for (const hdr of ['LINK TALLY', 'ROUND TALLY']) {
    const doc = makeTallyDoc(hdr);
    assert.equal(parseRoundTally(doc).has_tally_header, true);
    assert.equal(checkKTally(doc, { allowMissingForLegacy: false }).ok, true);
    assert.equal(isPureTallyLine(hdr), true);
  }
  const mergedInline = mergeRevisedTallyForCureCheck(makeTallyDoc('LINK TALLY'), 'CORRECTED LINK TALLY: P1 SPLIT');
  assert.equal(checkKTally(mergedInline, { allowMissingForLegacy: false }).ok, true);

  // Drive markdown headings
  const md = formatDebateMarkdown(makeCp(), false);
  assert.ok(md.includes('## Constructive - Defender [CR1]'));
  assert.ok(md.includes('## Rebuttal - Challenger [DR2]'));
  assert.ok(md.includes('## Link Examination - Defender [CR3]'));
  assert.ok(md.includes('## Closing Statement - Challenger [DR4]'));

  // Vercel dashboard queue.js formatQueueStage + odv1.js labels
  const queueSrc = fs.readFileSync(path.join(REPO_ROOT, 'vercel-dashboard', 'public', 'queue.js'), 'utf8');
  const ctx: Record<string, unknown> = { window: {}, globalThis: {} };
  vm.runInNewContext(queueSrc, ctx);
  const fmt = ctx.formatQueueStage as (s: string) => string;
  assert.equal(typeof fmt, 'function');
  assert.equal(fmt('Phase 1: Debating (Round 1 Defender)'), 'Phase 1: Debating (Constructive Defender)');
  assert.equal(fmt('Phase 1: Debating (Round 2B Challenger)'), 'Phase 1: Debating (Rebuttal (Retry) Challenger)');
  assert.equal(fmt('MID_DEBATE_GRANTS_R2'), 'Phase 1: Conceded-Ground Check (After Rebuttal)');
  assert.equal(fmt('Phase 1: Debating (Round 3 Defender)'), 'Phase 1: Debating (Link Examination Defender)');
  assert.equal(fmt('MID_DEBATE_GRANTS_R3'), 'Phase 1: Conceded-Ground Check (After Link Examination)');
  assert.equal(fmt('Phase 1: Debating (Round 4 Challenger)'), 'Phase 1: Debating (Closing Statement Challenger)');
  assert.equal(fmt('Question Round'), 'Clarification Check');

  const odv1Src = fs.readFileSync(path.join(REPO_ROOT, 'vercel-dashboard', 'public', 'odv1.js'), 'utf8');
  assert.ok(odv1Src.includes('Constructive [CR1]'));
  assert.ok(odv1Src.includes('Rebuttal [DR2]'));
  assert.ok(odv1Src.includes('Link Examination [CR3]'));
  assert.ok(odv1Src.includes('Closing Statement [DR4]'));
});

// ============================================================================
// WAL-5: W-AL-4 (B2 Ergo boilerplate, B6 R4 4-tuple key, B7 R6 grade-lock + 1 Samuel fix, N1 colon delim)
// ============================================================================

test('WAL-5a (B2): runErgoOversightGate rejects both-readings boilerplate on APPROVE, retries, and fails closed if still uncured', async () => {
  const bpWhy =
    '[L1] Matthew 1:18 "before they came together, she was found with child of the Holy Ghost." | ' +
    '[L3] Luke 1:35 "The Holy Ghost shall come upon thee, and the power of the Highest shall overshadow thee" | ' +
    '[L4] Matthew 1:18 does not by itself exclude the husband reading, so both readings remain open.';
  assert.equal(detectErgoApproveBothReadingsBoilerplate(bpWhy).matched, true);
  assert.equal(detectErgoApproveBothReadingsBoilerplate(VALID_4L_FORFEIT).matched, false);

  let callNum = 0;
  const stages: string[] = [];
  const cp = makeCp();
  const transports = {
    llm: {
      call: async (req: LlmCallRequest) => {
        callNum++;
        stages.push(req.stage);
        // Both initial and retry return both-readings boilerplate -> MUST fail closed to VETO/HELD!
        return { text: `OVERSIGHT: O1.1 -- APPROVE -- ${bpWhy}`, finish_reason: 'stop' };
      },
    },
    db: { readVersesByRefs: async () => KJV_ROWS },
  } as unknown as OrchestratorTransports;

  const res = await runErgoOversightGate(
    cp,
    [
      {
        id: 'O1',
        seat: 'sol',
        rule: 'E-COL',
        flagged_line: 'D1 vs C1: STANDS',
        right: 'UNDERDETERMINED',
        why: VALID_4L_FORFEIT,
      },
    ],
    transports,
    'panel',
    'PANEL_ENFORCE',
    { primarySeatUsed: 'sol62', kjvMap: KJV_MAP },
  );
  assert.equal(callNum, 2, 'Expected 1 initial + 1 E-ERGO-OVERSIGHT-RETRY call');
  assert.ok(stages.includes('PANEL_ENFORCE_OVERSIGHT_RETRY'));
  assert.equal(res.approvedIds.size, 0, 'Uncured both-readings APPROVE boilerplate MUST fail closed');
  assert.equal(res.vetoedById.has('O1'), true);
});

test('WAL-5b (B6 / R4): 4-tuple (verse, roundTag, normalizedMeans, normalizedAnswer) key has 0 FP on differing MEANS/ANSWER/AUDIT lines and catches true duplicates', () => {
  // (a) Same (verse, tag) with two DIFFERENT MEANS (Run 32 qwen4max 1464 Hebrews 7:14 [CR4]) -> 0 FP!
  const diffMeans = [
    'ANSWER CHECK: Hebrews 7:14 -- [CR4] -- MEANS: "what is plain before all men is the tribe of the Lord, and the tribe is reckoned by the fathers house." -- ANSWER: "It is carried by the house of Joseph (Luke 2:4) and by the seed of David reaching the Son through the woman" -- MISSES (Commitment 3)',
    'ANSWER CHECK: Hebrews 7:14 -- [CR4] -- MEANS: "the evident tribe is carried by a stated line, and the stated line is Josephs." -- ANSWER: "It is carried by the house of Joseph (Luke 2:4)" -- MEETS -- the stated line is granted.',
  ].join('\n');
  assert.equal(scanAnswerCheckContradictions(diffMeans).length, 0, 'R4(a): differing MEANS must be 0 FP');

  // (b) Same (verse, tag, MEANS) with two DIFFERENT ANSWER quotes -> 0 FP!
  const diffAnswer = [
    'ANSWER CHECK: Matthew 1:18 -- [DR3] -- MEANS: "the child is found in her of the Holy Ghost." -- ANSWER: "So the begetting stands before the withholding" -- MISSES',
    'ANSWER CHECK: Matthew 1:18 -- [DR3] -- MEANS: "the child is found in her of the Holy Ghost." -- ANSWER: "I grant both halves." -- MEETS',
  ].join('\n');
  assert.equal(scanAnswerCheckContradictions(diffAnswer).length, 0, 'R4(b): differing ANSWER must be 0 FP');

  // (c) [AUDIT v27: SUPERSEDED LINE ...] / ORIGINAL: -> 0 FP!
  const supersededAudit = [
    'ANSWER CHECK: Matthew 1:18 -- [DR3] -- MEANS: "the child is found in her of the Holy Ghost." -- ANSWER: "I grant both halves." -- MEETS',
    '[AUDIT v27: SUPERSEDED LINE -- ORIGINAL: ANSWER CHECK: Matthew 1:18 -- [DR3] -- MEANS: "the child is found in her of the Holy Ghost." -- ANSWER: "I grant both halves." -- MISSES]',
    'ORIGINAL: ANSWER CHECK: Matthew 1:18 -- [DR3] -- MEANS: "the child is found in her of the Holy Ghost." -- ANSWER: "I grant both halves." -- FAILS',
  ].join('\n');
  assert.equal(scanAnswerCheckContradictions(supersededAudit).length, 0, 'R4(c): AUDIT/SUPERSEDED/ORIGINAL lines must be 0 FP');

  // (d) TRUE contradiction: identical (verse, tag, MEANS, ANSWER) graded BOTH MEETS and MISSES -> CAUGHT!
  const trueCon = [
    'ANSWER CHECK: Matthew 1:18 -- [DR3] -- MEANS: "the child is found in her of the Holy Ghost." -- ANSWER: "So the begetting stands before the withholding." -- MISSES (Commitment 3)',
    'ANSWER CHECK: Matthew 1:18 -- [DR3] -- MEANS: "the child is found in her of the Holy Ghost." -- ANSWER: "So the begetting stands before the withholding." -- MEETS -- fits the verse.',
  ].join('\n');
  const hits = scanAnswerCheckContradictions(trueCon);
  assert.equal(hits.length, 1, 'R4(d): true identical-tuple contradiction must be caught');
  assert.equal(hits[0].verse, 'MATTHEW 1:18');
  assert.equal(hits[0].round, 'DR3');
  const auditRes = runDeterministicCureAudit(trueCon, {});
  assert.ok(auditRes.items.some(it => it.rule === 'E-ACCON'));

  // (e) WALL-15687 B6: b7ParseAc tag forms `[CR3, Link 1]`, `[CR4, D1]`, `(CR3)` -- positive & negative controls!
  const compoundPos = [
    'ANSWER CHECK: Matthew 1:18 -- [CR3, Link 1] -- MEANS: "the finding precedes coming together." -- ANSWER: "The sentence dates the finding before it." -- MISSES',
    'ANSWER CHECK: Matthew 1:18 -- [CR3] -- MEANS: "the finding precedes coming together." -- ANSWER: "The sentence dates the finding before it." -- MEETS',
    'ANSWER CHECK: Hebrews 7:14 -- [CR4, D1] -- MEANS: "the tribe is reckoned by the fathers house." -- ANSWER: "Carried by the house of Joseph." -- FAILS',
    'ANSWER CHECK: Hebrews 7:14 -- (CR4, D1) -- MEANS: "the tribe is reckoned by the fathers house." -- ANSWER: "Carried by the house of Joseph." -- MEETS',
  ].join('\n');
  const compoundHits = scanAnswerCheckContradictions(compoundPos);
  assert.equal(compoundHits.length, 2, 'WALL-15687 B6: must catch identical 4-tuple on [CR3, Link 1] and [CR4, D1] / (CR4, D1)');
  assert.deepEqual(
    compoundHits.map(h => `${h.verse}|${h.round}`).sort(),
    ['HEBREWS 7:14|CR4', 'MATTHEW 1:18|CR3'],
  );

  // Compound tag negative controls: differing MEANS, differing ANSWER, and [AUDIT lines -> 0 FP!
  const compoundNeg = [
    'ANSWER CHECK: Matthew 1:18 -- [CR3, Link 1] -- MEANS: "first distinct pressed meaning." -- ANSWER: "Same answer quote." -- MISSES',
    'ANSWER CHECK: Matthew 1:18 -- [CR3, Link 2] -- MEANS: "second distinct pressed meaning." -- ANSWER: "Same answer quote." -- MEETS',
    'ANSWER CHECK: Hebrews 7:14 -- [CR4, D1] -- MEANS: "same pressed meaning." -- ANSWER: "First answer quote." -- MISSES',
    'ANSWER CHECK: Hebrews 7:14 -- [CR4, D4] -- MEANS: "same pressed meaning." -- ANSWER: "Second answer quote." -- MEETS',
    '[AUDIT v27: SUPERSEDED LINE -- ORIGINAL: ANSWER CHECK: Hebrews 7:14 -- [CR4, D1] -- MEANS: "same pressed meaning." -- ANSWER: "First answer quote." -- MEETS]',
  ].join('\n');
  assert.equal(
    scanAnswerCheckContradictions(compoundNeg).length,
    0,
    'WALL-15687 B6: differing MEANS/ANSWER or [AUDIT lines on [CR3, Link 1] / [CR4, D1] must be 0 FP',
  );

  // (f) WALL-15689 B6: space-separated & leading-whitespace tag forms (`[DR3 LINK 1, P1]`,
  // `[CR4 D1]`, `[CR3 premise 2]`, `[DR3 P4]`, `[ CR3 ]`) -- positive & different-MEANS negative controls!
  const spaceTagPos = [
    'ANSWER CHECK: Matthew 1:18 -- [DR3 LINK 1, P1] -- MEANS: "finding precedes coming together." -- ANSWER: "Dated before the taking." -- MISSES',
    'ANSWER CHECK: Matthew 1:18 -- [DR3 P4] -- MEANS: "finding precedes coming together." -- ANSWER: "Dated before the taking." -- MEETS',
    'ANSWER CHECK: Hebrews 7:14 -- [CR4 D1] -- MEANS: "evident tribe by fathers house." -- ANSWER: "Carried by Joseph house." -- FAILS',
    'ANSWER CHECK: Hebrews 7:14 -- [CR4] -- MEANS: "evident tribe by fathers house." -- ANSWER: "Carried by Joseph house." -- MEETS',
    'ANSWER CHECK: Luke 1:34 -- [CR3 premise 2] -- MEANS: "present state at annunciation." -- ANSWER: "Present indicative tense." -- MISSES',
    'ANSWER CHECK: Luke 1:34 -- [ CR3 ] -- MEANS: "present state at annunciation." -- ANSWER: "Present indicative tense." -- MEETS',
  ].join('\n');
  const spaceHits = scanAnswerCheckContradictions(spaceTagPos);
  assert.equal(
    spaceHits.length,
    3,
    'WALL-15689 B6: must catch matching 4-tuples across [DR3 LINK 1, P1]/[DR3 P4], [CR4 D1]/[CR4], and [CR3 premise 2]/[ CR3 ]',
  );
  assert.deepEqual(
    spaceHits.map(h => `${h.verse}|${h.round}`).sort(),
    ['HEBREWS 7:14|CR4', 'LUKE 1:34|CR3', 'MATTHEW 1:18|DR3'],
  );

  const spaceTagDiffMeans = [
    'ANSWER CHECK: Matthew 1:18 -- [DR3 LINK 1, P1] -- MEANS: "first distinct pressed meaning." -- ANSWER: "Dated before the taking." -- MISSES',
    'ANSWER CHECK: Matthew 1:18 -- [DR3 P4] -- MEANS: "second distinct pressed meaning." -- ANSWER: "Dated before the taking." -- MEETS',
    'ANSWER CHECK: Hebrews 7:14 -- [CR4 D1] -- MEANS: "first distinct tribe reading." -- ANSWER: "Carried by Joseph house." -- FAILS',
    'ANSWER CHECK: Hebrews 7:14 -- [CR4] -- MEANS: "second distinct tribe reading." -- ANSWER: "Carried by Joseph house." -- MEETS',
    'ANSWER CHECK: Luke 1:34 -- [CR3 premise 2] -- MEANS: "first distinct Luke 1:34 meaning." -- ANSWER: "Present indicative tense." -- MISSES',
    'ANSWER CHECK: Luke 1:34 -- [ CR3 ] -- MEANS: "second distinct Luke 1:34 meaning." -- ANSWER: "Present indicative tense." -- MEETS',
  ].join('\n');
  assert.equal(
    scanAnswerCheckContradictions(spaceTagDiffMeans).length,
    0,
    'WALL-15689 B6: different-MEANS pairs across [DR3 LINK 1, P1], [CR4 D1], [CR3 premise 2], [DR3 P4], [ CR3 ] must be 0 FP',
  );
});

test('WAL-5c (B7 / R6 + N1): numbered-book comma list yields 6 L3 verses (no phantom ruth 4:1), format retry locks judge grade, and N1 measures full trailing [L4]. across early colon', () => {
  // B7 numbered-book fix (Ruth 4:13, 1 Samuel 1:19 must NOT fabricate ruth 4:1)
  const refs = extractFourLayerVerseRefs(
    '[L1] Matthew 1:18 "found with child" | [L3] Matthew 1:20, Matthew 1:24, Matthew 1:25, Ruth 4:13, 1 Samuel 1:19, Luke 1:35 "text"',
  ).map(x => x.key);
  assert.equal(refs.includes('ruth 4:1'), false, 'Must NEVER fabricate phantom ruth 4:1 from "Ruth 4:13, 1 Samuel 1:19"');
  assert.equal(refs.filter(k => k !== 'matthew 1:18').length, 6);

  // B7 / R6 grade-lock on format-trim retry
  const origReply =
    'SENDBACK: S1 || KEEP || [L1] Matthew 1:18 "found" | [L3] 7 verses | [L4] short.\n' +
    'SENDBACK: S2 || CHANGE TO: D1 vs C2: CHALLENGER LINK BROKEN -- [L1] Matthew 1:18 "found" | [L3] 7 verses | [L4] short.';
  const flippedRetry =
    'SENDBACK: S1 || CHANGE TO: D1 vs C2: UNDERDETERMINED -- flipped!\n' +
    'SENDBACK: S2 || CHANGE TO: D1 vs C2: UNDERDETERMINED -- flipped grade!';
  const locked = overlayGradeLockedFormatRetry(
    origReply,
    flippedRetry,
    'SENDBACK',
    new Set(['S1', 'S2']),
    new Set(['S1', 'S2']),
  );
  assert.equal(locked.rejectedGradeFlips.length, 2, 'R6: grade-flipping retry lines MUST be rejected');
  assert.equal(locked.merged, origReply, 'Original lines preserved when retry flipped grades');

  const trimmedRetry =
    'SENDBACK: S1 || KEEP || [L1] Matthew 1:18 "found" | [L3] Luke 1:35 "overshadow" | [L4] Trimmed cleanly.';
  const accepted = overlayGradeLockedFormatRetry(
    origReply,
    trimmedRetry,
    'SENDBACK',
    new Set(['S1']),
    new Set(['S1']),
  );
  assert.equal(accepted.rejectedGradeFlips.length, 0);
  assert.ok(accepted.merged.includes('Trimmed cleanly.'));
  const retryPrompt = buildMechanicalFormatRetryPrompt('SENDBACK', [
    { id: 'S1', reason: '[L3] exceeds 6-verse maximum (7 verses)', keepCapOnly: true },
  ]);
  assert.ok(retryPrompt.includes('KEEP format cap trim ONLY'));

  // N1: early mid-sentence ": " inside trailing [L4]. MUST NOT undercount
  const w4Trailing =
    '[L1] Matthew 1:18 "found with child" | [L3] Luke 1:35 "overshadow thee" | ' +
    'The record establishes two clear points: first that the conception precedes the household union and second that the angel grounds Josephs duty in the Holy Ghosts direct act before birth, leaving no textual room for a prior marital union anywhere in the quoted verses [L4].';
  const spans = extractLineL4Spans(w4Trailing);
  assert.equal(spans.length, 1);
  assert.ok(spans[0].measured.length > 240, `N1: expected > 240c across early ": ", got ${spans[0].measured.length}`);
  assert.equal(runDeterministicCureAudit(w4Trailing, {}).items.filter(it => it.rule === 'K-L4LEN').length, 1);

  // N1 negative control: known field label GROUND: does NOT bleed into measured span
  const shortGrounded = 'GROUND: Matthew 1:18 and Luke 1:35 bind the conception to the Holy Ghost [L4].';
  const shortSpans = extractLineL4Spans(shortGrounded);
  assert.equal(shortSpans.length, 1);
  assert.equal(shortSpans[0].measured.startsWith('GROUND'), false);
  assert.ok(shortSpans[0].measured.length <= L4_MAX_CHARS);
});
