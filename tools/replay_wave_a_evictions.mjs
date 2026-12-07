#!/usr/bin/env node
/**
 * Standalone Offline Wave A (`v0.13.0`) Stored-Fixture Eviction & ALT_* Replay Harness.
 *
 * Loads ONLY committed stored fixtures from:
 *   supabase/functions/debate-engine-ts/tests/fixtures/wave_a_evictions/
 *
 * Verifies:
 *   1. Real stored Run TS2 `qwen4max` (`72591`/`72592`) pkgEB7 eviction -> NOW CURED (`0` uncured, `removed=false`).
 *   2. Real stored Run TS3 `qwen4max` (`G3` Luke 1:27 disclaimer) pkgEB7 eviction -> NOW CURED (`0` uncured, `removed=false`).
 *   3. Real stored Run TS3 `grok` (alt 1) FUM multi-line `K-F (D4 vs C4)` + `K-K (KEYSTONE)` -> NOW CURED (`0` uncured, `removed=false`).
 *   4. All 4 committed negative controls (`neg_pkgeb7_no_disclaimer`, `neg_pkgeb7_no_remaining_misses`,
 *      `neg_fum_truly_empty`, `neg_late_gate_uncured`) + ungraded-phantom dodge -> ALL STILL EVICT (`removed=true`).
 *   5. `BUG-A` (`K-K` TRIAL), `BUG-B` (`K-RECHK` TRIAL -> `RECORD-ONLY`), `BUG-C-SILENT` (cured at Gate -> seats),
 *      `BUG-E` (100%-cured Late Gate -> seats), unused reserve (`ergo`) fold-back, `ASK 608` dynamic enforcer exclusion,
 *      and granular checkpointed `ALT_*` traversal with W4 idempotency.
 *
 * Strictly offline: zero network calls, zero DB writes, zero untracked paths.
 *
 * Run:
 *   node --experimental-strip-types tools/replay_wave_a_evictions.mjs
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { SERVICE_VERSION } from '../supabase/functions/debate-engine-ts/core/contracts.ts';
import {
  ENF_STATUS,
  b7HasRemainingMissesPress,
  enfLive,
  enfUncured,
  evaluateCureReplySubstance,
  extractMultilineCureBlocks,
} from '../supabase/functions/debate-engine-ts/core/cure.ts';
import { gateEvaluateReply } from '../supabase/functions/debate-engine-ts/core/gate.ts';
import {
  runCureEvaluate,
  runLateGateEvaluate,
  runRereadAndGate,
} from '../supabase/functions/debate-engine-ts/core/panel_pipeline.ts';
import { createInitialCheckpoint, stepDebate } from '../supabase/functions/debate-engine-ts/orchestrator/runner.ts';
import { stageAltAccept, stageEarlyAlternate } from '../supabase/functions/debate-engine-ts/orchestrator/stages_panel.ts';
import { createMockTransports, formatUnsupportedSeatReason } from '../supabase/functions/debate-engine-ts/orchestrator/transports.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');
const FIXTURE_DIR = path.join(
  REPO_ROOT,
  'supabase/functions/debate-engine-ts/tests/fixtures/wave_a_evictions',
);

const failures = [];
let checksPassed = 0;

function sha16(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex').slice(0, 16);
}

function assertTrue(label, cond, detail = '') {
  if (cond) {
    checksPassed++;
    console.log(`  [PASS] ${label}${detail ? ` (${detail})` : ''}`);
  } else {
    failures.push(`${label}${detail ? `: ${detail}` : ''}`);
    console.error(`  [FAIL] ${label}${detail ? ` (${detail})` : ''}`);
  }
}

function makeOutcome(overrides = {}) {
  return {
    seat: 'qwen4max',
    fam: 'qwen',
    api_model: 'qwen/qwen4-max',
    role: 'panel',
    raw_text: 'CONCEDED LINKS: 0\nDEFENSE STANDING: SELF-SUPPORTED\nKEYSTONE: D1 -- STANDS -- [L1] Romans 1:3\nVERDICT: HELD',
    framework_verdict: 'HELD',
    defense_standing: 'SELF-SUPPORTED',
    challenge_standing: 'SELF-SUPPORTED',
    conceded_links: 0,
    challenger_conceded_links: 0,
    drv_items: [],
    drv_uncured: 0,
    cure_skipped_trial_only: false,
    cure_llm_called: false,
    fum_called: false,
    removed: false,
    removed_reason: null,
    audit_marks: [],
    ...overrides,
  };
}

function makeSeat(seat, fam, apiModel) {
  return {
    seat,
    fam,
    family: fam,
    api_model: apiModel,
    active: true,
    max_tokens: 32000,
    can_judge: true,
    can_enforce: true,
    can_debate: true,
  };
}

function restorePreGateLines(rawText, gateItems) {
  let out = rawText;
  const seen = new Set();
  for (const g of gateItems) {
    const preLine = g.lines && g.lines[0];
    if (!preLine || seen.has(preLine) || out.includes(preLine)) continue;
    seen.add(preLine);
    const prefixMatch = preLine.match(
      /^(CHALLENGER CONCEDED LINKS|CONCEDED LINKS|DEFENSE STANDING|CHALLENGE STANDING|D\d+\s+vs\.?\s+C\d+[^:]*):/i,
    );
    if (prefixMatch) {
      const esc = prefixMatch[1].replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const re = new RegExp(`^.*${esc}:.*$`, 'm');
      if (re.test(out)) {
        out = out.replace(re, () => preLine);
        continue;
      }
    }
    out = `${out}\n${preLine}`;
  }
  return out;
}

async function main() {
  console.log('# Wave A (`v0.13.0`) Stored-Fixture Eviction & ALT_* Replay Receipt\n');

  const fixtureNames = [
    'ts2_qwen4max_pkgeb7.json',
    'ts3_qwen4max_pkgeb7.json',
    'ts3_grok_fum_multiline.json',
    'negative_controls.json',
  ];

  const fixtures = {};
  console.log('## 1. Committed Fixture Checksums (LF-only)');
  for (const name of fixtureNames) {
    const fp = path.join(FIXTURE_DIR, name);
    const rawBuf = fs.readFileSync(fp);
    const rawStr = rawBuf.toString('utf8');
    const hasCr = rawStr.includes('\r');
    const hash = sha16(rawBuf);
    fixtures[name] = JSON.parse(rawStr);
    console.log(`- ${name}: bytes=${rawBuf.length}, sha16=${hash}, cr=${hasCr ? 1 : 0}`);
    assertTrue(`Fixture ${name} LF-only`, !hasCr, `cr=${hasCr}`);
  }

  console.log('\n## 2. Real Stored Evictions -> Recovered Under Wave A');
  const ts2 = fixtures['ts2_qwen4max_pkgeb7.json'];
  const ts2Eval = gateEvaluateReply(
    restorePreGateLines(ts2.raw_text_post_sendback, ts2.gate_items),
    ts2.gate_items,
    ts2.gate_reply,
    {},
  );
  const ts2G1 = ts2Eval.res.find(r => r.gid === 'G1');
  const ts2G2 = ts2Eval.res.find(r => r.gid === 'G2');
  const ts2Uncured = ts2Eval.res.filter(r => !r.cured).length;
  assertTrue(
    'TS2 qwen4max (72591/72592) G1/G2 pkgEB7 recovered',
    Boolean(ts2G1?.cured) && Boolean(ts2G2?.cured) && ts2Uncured === 0,
    `G1=${ts2G1?.cured} G2=${ts2G2?.cured} uncured=${ts2Uncured}`,
  );

  const ts3 = fixtures['ts3_qwen4max_pkgeb7.json'];
  const ts3Eval = gateEvaluateReply(
    restorePreGateLines(ts3.raw_text_post_sendback, ts3.gate_items),
    ts3.gate_items,
    ts3.gate_reply,
    {},
  );
  const ts3G3 = ts3Eval.res.find(r => r.gid === 'G3');
  const ts3Uncured = ts3Eval.res.filter(r => !r.cured).length;
  const ts3Cured = ts3Eval.res.filter(r => r.cured).length;
  assertTrue(
    'TS3 qwen4max (G3 Luke 1:27 disclaimer) pkgEB7 recovered',
    Boolean(ts3G3?.cured) && ts3Uncured === 0,
    `G3=${ts3G3?.cured} cured=${ts3Cured}/${ts3Eval.res.length} uncured=${ts3Uncured}`,
  );

  const grok = fixtures['ts3_grok_fum_multiline.json'];
  const grokBlocks = extractMultilineCureBlocks(grok.fum_reply);
  const grokSub = evaluateCureReplySubstance(grok.drv_items_kf_kk, grok.fum_reply, {
    cureTrialResend: true,
    rounds: grok.rounds_verbatim,
  });
  const grokCure = runCureEvaluate(
    makeOutcome({
      seat: 'grok',
      fam: 'grok',
      api_model: 'grok-4.7',
      role: 'alternate',
      raw_text: grok.raw_text_after_cure,
      drv_items: grok.drv_items_kf_kk.filter(x => x.status !== 'CURED'),
      drv_uncured: 2,
      removed: true,
    }),
    grok.fum_reply,
    { cure_trial_resend: false },
    grok.rounds_verbatim,
  );
  const kfSub = grokSub.items.find(x => x.rule === 'K-F' && x.link === 'D4 vs C4');
  const kkSub = grokSub.items.find(x => x.rule === 'K-K' && x.link === 'KEYSTONE');
  assertTrue(
    'TS3 grok (alt 1) FUM multi-line K-F + K-K recovered',
    grokBlocks.length === 2 &&
      kfSub?.status === 'CURED' &&
      kkSub?.status === 'CURED' &&
      grokCure.outcome.drv_uncured === 0 &&
      grokCure.outcome.removed === false,
    `blocks=${grokBlocks.length} KF=${kfSub?.status} KK=${kkSub?.status} uncured=${grokCure.outcome.drv_uncured}`,
  );

  console.log('\n## 3. Committed Negative Controls -> Must Still Evict');
  const neg = fixtures['negative_controls.json'].controls;

  const n1 = neg.neg_pkgeb7_no_disclaimer;
  const n1Eval = gateEvaluateReply(
    restorePreGateLines(n1.raw_text_post_sendback, [n1.gate_item]),
    [n1.gate_item],
    n1.gate_reply,
    {},
  );
  assertTrue(
    'Control 1 [neg_pkgeb7_no_disclaimer] still rejects',
    n1Eval.res[0]?.cured === false && n1Eval.res.filter(r => !r.cured).length === 1,
    `why=${n1Eval.res[0]?.why}`,
  );

  const n2 = neg.neg_pkgeb7_no_remaining_misses;
  const n2Aligned = {
    ...n2.gate_item,
    lines: [n2.raw_text_all_meets_for_p4.split('\n')[0], ...(n2.gate_item.lines || []).slice(1)],
  };
  const n2Eval = gateEvaluateReply(n2.raw_text_all_meets_for_p4, [n2Aligned], n2.gate_reply, {});
  assertTrue(
    'Control 2 [neg_pkgeb7_no_remaining_misses] still rejects substantively',
    n2Eval.res[0]?.cured === false &&
      n2Eval.res.filter(r => !r.cured).length === 1 &&
      !/not applied/i.test(String(n2Eval.res[0]?.why || '')),
    `why=${n2Eval.res[0]?.why}`,
  );

  const n2bChk = b7HasRemainingMissesPress(n2.raw_text_all_meets_for_p4, 'CHALLENGER', ['malachi 3:6']);
  const n2bEval = gateEvaluateReply(
    n2.raw_text_all_meets_for_p4,
    [n2Aligned],
    'GATE: G1 || CHANGE TO: CHALLENGER CONCEDED LINKS: 1 -- Premise 4 (LINK 4, C4): UNEXHIBITED (Malachi 3:6 unanswered; Acts 1:8 is answered and is no part of this count). || kept',
    {},
  );
  assertTrue(
    'Control 2b [ungraded phantom verse dodge] still rejects',
    n2bChk.hasSideAcs && !n2bChk.hasMisses && n2bEval.res[0]?.cured === false,
    `why=${n2bEval.res[0]?.why}`,
  );

  const n3 = neg.neg_fum_truly_empty;
  const n3Cure = runCureEvaluate(
    makeOutcome({
      seat: 'grok',
      fam: 'grok',
      api_model: 'grok-4.7',
      role: 'alternate',
      raw_text: grok.raw_text_after_cure,
      drv_items: n3.drv_items,
      drv_uncured: 1,
      removed: true,
    }),
    n3.fum_reply,
    { cure_trial_resend: false },
    grok.rounds_verbatim,
  );
  assertTrue(
    'Control 3 [neg_fum_truly_empty] still evicts',
    n3Cure.outcome.drv_uncured >= 1 && n3Cure.outcome.removed === true,
    `uncured=${n3Cure.outcome.drv_uncured} removed=${n3Cure.outcome.removed}`,
  );

  const n4 = neg.neg_late_gate_uncured;
  const n4Eval = runLateGateEvaluate(
    makeOutcome({
      raw_text: n1.raw_text_post_sendback,
      drv_uncured: 1,
      removed: true,
      gate_items: [{ gid: 'G1', key: 'NOT APPLIED|S1', cured: false, deferred_to_late_gate: true }],
    }),
    [n4.gate_item],
    n4.late_gate_reply.replace('GATE: L1', 'GATE: G1'),
    [],
    'ODV1-replay-neg-lg',
    'panel',
  );
  assertTrue(
    'Control 4 [neg_late_gate_uncured] still evicts',
    n4Eval.outcome.drv_uncured >= 1 && n4Eval.outcome.removed === true,
    `uncured=${n4Eval.outcome.drv_uncured} removed=${n4Eval.outcome.removed}`,
  );

  console.log('\n## 4. BUG-A / BUG-B / BUG-C-SILENT / BUG-E & ALT_* Reserve Fold-Back Replay');
  assertTrue(
    'SERVICE_VERSION >= 0.14.0 (0.15.0) and BUG-A K-K === TRIAL',
    /^0\.(?:1[4-9]|[2-9]\d+)\.\d+$/.test(SERVICE_VERSION) &&
      ENF_STATUS['K-K'] === 'TRIAL' &&
      !enfLive({ rule: 'K-K' }) &&
      enfUncured([{ rule: 'K-K', status: 'UNCURED', link: 'KEYSTONE', side: 'JUDGE' }]) === 0,
  );

  // BUG-B TRIAL filter
  const rBugB = runRereadAndGate(
    makeOutcome({
      raw_text: 'CONCEDED LINKS: 0\nDEFENSE STANDING: SELF-SUPPORTED\nKEYSTONE: D1 -- STANDS -- [L1] Romans 1:3 [CR1]\nVERDICT: HELD',
    }),
    [
      {
        sid: 'S1',
        rule: 'E-ANS',
        item: 'KEYSTONE',
        why: 'Restate keystone.',
        line: 'KEYSTONE: D1 -- STANDS -- [L1] Romans 1:3 [CR1]',
      },
    ],
    'SENDBACK: S1 || CHANGE TO: KEYSTONE: D1 -- STANDS -- the overall thesis remains fully intact today || updated',
    null,
    [],
    'ODV1-replay-bug-b',
    'panel',
  );
  assertTrue(
    'BUG-B TRIAL K-RECHK (K-K) logs RECORD-ONLY and never evicts',
    rBugB.gate_items.length === 0 &&
      rBugB.outcome.removed === false &&
      rBugB.logs.some(l => l.rule === 'K-RECHK' && l.cure_status === 'RECORD-ONLY' && String(l.cure_reason || '').includes('(K-K, TRIAL)')),
  );

  // BUG-C-SILENT cured at Gate
  const rBugC = runRereadAndGate(
    makeOutcome({
      raw_text:
        'ANSWER CHECK: Luke 1:34 -- [CR4] -- MEANS: "knows not a man" -- ANSWER: "Joseph" -- MISSES -- skips.\nCONCEDED LINKS: 0\nDEFENSE STANDING: SELF-SUPPORTED\nKEYSTONE: D1 -- STANDS -- [L1] Romans 1:3\nVERDICT: HELD',
    }),
    [
      {
        sid: 'S1',
        rule: 'E-ANS',
        item: 'Luke 1:34',
        why: 'Review line.',
        line: 'ANSWER CHECK: Luke 1:34 -- [CR4] -- MEANS: "knows not a man" -- ANSWER: "Joseph" -- MISSES -- skips.',
      },
    ],
    'Missing S1 answer.',
    'GATE: G1 || CHANGE TO: ANSWER CHECK: Luke 1:34 -- [CR4] -- MEANS: "knows not a man" -- ANSWER: "Joseph" -- MEETS -- answers. || fixed',
    [],
    'ODV1-replay-bug-c',
    'panel',
  );
  assertTrue(
    'BUG-C-SILENT cured at Gate -> drv_uncured=0, removed=false',
    rBugC.outcome.drv_uncured === 0 && rBugC.outcome.removed === false,
  );

  // BUG-E 100%-cured Late Gate
  const bugERounds = {
    DR2: 'UNSUPPORTED-L4 PREMISES:\n1. LINK 1: Joseph knew Mary.\nPRESSED WITH:\nLuke 1:27 "virgin"\nMatthew 1:25 "knew her not till"',
  };
  const rPrimE = runRereadAndGate(
    makeOutcome({
      raw_text: [
        'CONCEDED LINKS: 1 -- Premise 1: UNEXHIBITED (Matthew 1:25 pressed and unanswered).',
        'ANSWER CHECK: Luke 1:27 -- [CR4] -- MEANS: "virgin" -- ANSWER: "affirmed" -- MEETS -- affirmed.',
        'ANSWER CHECK: Matthew 1:25 -- [CR4] -- MEANS: "knew her not till" -- ANSWER: "bounded" -- MISSES -- unanswered.',
        'DEFENSE STANDING: PROP-DEPENDENT',
        'KEYSTONE: D1 -- STANDS -- [L1] Romans 1:3',
        'VERDICT: HELD',
      ].join('\n'),
    }),
    [],
    null,
    'GATE: G1 || CHANGE TO: CONCEDED LINKS: 1 -- Premise 1: UNEXHIBITED (Luke 1:27 pressed and unanswered). || changed',
    [],
    'ODV1-replay-bug-e-prim',
    'panel',
    {
      extraGateItems: [
        {
          gid: 'G1',
          key: 'NOT APPLIED|S1',
          src: 'E-APPLY S1',
          kind: 'NOT APPLIED',
          live: true,
          why: 'Apply S1.',
          lines: ['CONCEDED LINKS: 1 -- Premise 1: UNEXHIBITED (Matthew 1:25 pressed and unanswered).'],
        },
      ],
      rounds: bugERounds,
    },
  );
  const rLateE = runLateGateEvaluate(
    rPrimE.outcome,
    rPrimE.late_gate_items,
    'GATE: G1 || CHANGE TO: CONCEDED LINKS: 1 -- Premise 1: UNEXHIBITED (Matthew 1:25 pressed and unanswered; Luke 1:27 is answered and is no part of this count). || fixed',
    [],
    'ODV1-replay-bug-e-late',
    'panel',
    bugERounds,
  );
  assertTrue(
    'BUG-E 100%-cured Late Gate clears deferred primary failure -> drv_uncured=0, removed=false',
    rPrimE.late_gate_items.length >= 1 && rLateE.outcome.drv_uncured === 0 && rLateE.outcome.removed === false,
  );

  // ALT_* Checkpointed Split + ergo reserve fold-back + ASK 608
  const def = makeSeat('minimax', 'openrouter', 'minimax/minimax-m4');
  const chal = makeSeat('spark', 'meta', 'muse-spark-1.3');
  const ergo = makeSeat('ergo', 'openrouter', 'amazon/ergo-1.0');
  const grokSeat = makeSeat('grok', 'grok', 'grok-4.7');
  const neon = makeSeat('neon', 'gemini', 'gemini-4-neon');
  const sol62 = makeSeat('sol62', 'openai', 'gpt-6.2-sol');
  const baseCp = {
    ...createInitialCheckpoint({
      topic: 'Was Joseph the biological father of Jesus?',
      defender: { engine: 'minimax', profile: 'oracle' },
      challenger: { engine: 'spark', profile: 'plain' },
      run_token: 'ODV1-replay-alt',
    }),
    stage_cursor: 'ALTERNATE_PASS_1',
    topic_gate_ok: true,
    posture_accepted: { ergo: true, grok: true, neon: true },
    seats: {
      defender: def,
      challenger: chal,
      judges: [makeSeat('qwen4max', 'qwen', 'qwen/qwen4-max'), makeSeat('sol', 'openai', 'gpt-6.1-sol'), makeSeat('chatgpt', 'openai', 'gpt-6.1-terra')],
      reserve: ergo,
      alternates: [grokSeat, neon],
      enforcer: sol62,
      enforcer2: grokSeat,
      single_judge: null,
    },
    rounds: { CR1: 'D1: Romans 1:3', DR1: 'C1: Luke 1:27', CR2: 'D1', DR2: '', CR3: '', DR3: '', CR4: '', DR4: '' },
    panel_prompts: [
      {
        seat: 'qwen4max',
        fam: 'qwen',
        api_model: 'qwen/qwen4-max',
        messages: [
          { role: 'system', content: 'You are an impartial debate panel judge.' },
          { role: 'user', content: 'Evaluate the debate transcript.' },
        ],
      },
    ],
    panel_judgments: [
      makeOutcome({ seat: 'qwen4max', removed: true, drv_uncured: 1 }),
      makeOutcome({ seat: 'sol', removed: false, drv_uncured: 0 }),
      makeOutcome({ seat: 'chatgpt', removed: false, drv_uncured: 0 }),
    ],
  };

  const mock = createMockTransports();
  const tr = {
    ...mock,
    llm: {
      async call(req) {
        let text;
        if (req.seat === 'sol62') {
          const allText = req.messages.map(m => String(m.content || '')).join('\n');
          const ids = [...new Set([...allText.matchAll(/\b([BVKYHZPRS]\d+\.\d+)\b/g)].map(m => m[1]))];
          text = ids.length
            ? ids.map(id => `ENFORCER: ${id} -- AGREE -- verified clean`).join('\n')
            : 'ENFORCER: H1.1 -- AGREE -- verified clean';
        } else {
          text = [
            'WHOLE POSITIONS',
            'WHICH HOLDS: DEFENDER -- [L1] Romans 1:3 "made of the seed of David according to the flesh" stands.',
            'D1 vs C1: STANDS -- [L1] Romans 1:3 "made of the seed of David according to the flesh" stands.',
            'CONCEDED LINKS: 0',
            'DEFENSE STANDING: SELF-SUPPORTED',
            'CHALLENGER CONCEDED LINKS: 0',
            'CHALLENGE STANDING: SELF-SUPPORTED',
            'KEYSTONE: D1 -- STANDS -- D1 vs C1 -- [L1] Romans 1:3 "made of the seed of David according to the flesh" [CR1]',
            'CLAUSE: HELD-1',
            'RESULT: UNDERDETERMINED -- D1 vs C1 -- [L1] Romans 1:3 "made of the seed of David according to the flesh" and [L1] Luke 1:27 "To a virgin espoused to a man" leave both sides standing at 0v0.',
            'VERDICT: HELD',
          ].join('\n');
        }
        return {
          text,
          raw: {},
          prompt_tokens: 100,
          completion_tokens: 40,
          cost_usd: 0.001,
          finish_reason: 'stop',
          model: req.api_model,
        };
      },
    },
  };

  let cur = baseCp;
  const trace = [];
  for (let i = 0; i < 15 && cur.stage_cursor !== 'SCORE_PANEL'; i++) {
    trace.push(cur.stage_cursor);
    cur = await stepDebate(cur, tr);
  }
  assertTrue(
    'ALT_* checkpointed split (F1: ALT_JUDGE -> ALT_CURE, 0 ALT_JUDGE_CONTRADICTION) + ergo reserve fold-back reaches SCORE_PANEL',
    cur.stage_cursor === 'SCORE_PANEL' &&
      trace.includes('ALT_JUDGE') &&
      !trace.includes('ALT_JUDGE_CONTRADICTION') &&
      trace.indexOf('ALT_CURE') === trace.indexOf('ALT_JUDGE') + 1 &&
      trace.includes('ALT_ENFORCE') &&
      trace.includes('ALT_FINALIZE') &&
      cur.alt1_judgments[0]?.seat === 'ergo',
    `trace=${trace.join('->')} alt1=${cur.alt1_judgments[0]?.seat}`,
  );

  // W1 N3: stageEarlyAlternate keeps reserve (ergo) untouched -> calls grok
  const earlyRes = await stageEarlyAlternate(
    { ...baseCp, stage_cursor: 'EARLY_ALTERNATE', panel_judgments: [] },
    {
      ...tr,
      db: {
        ...(tr.db || {}),
        getEarlyAlternate: async () => null,
        recordEarlyAlternate: async () => ({ ok: true }),
      },
    },
  );
  assertTrue(
    'W1 N3: stageEarlyAlternate keeps reserve (ergo) untouched -> picks alternates[0] (grok)',
    earlyRes.early_alternate?.seat === 'grok',
    `early_seat=${earlyRes.early_alternate?.seat}`,
  );

  // W4 N4 + W4 N5 + W4 N6 replay assertions
  const rNoMarker = runLateGateEvaluate(
    { ...rPrimE.outcome, drv_uncured: 1, gate_items: [] },
    rPrimE.late_gate_items,
    'GATE: G1 || CHANGE TO: CONCEDED LINKS: 1 -- Premise 1: UNEXHIBITED (Matthew 1:25 pressed and unanswered; Luke 1:27 is answered and is no part of this count). || fixed',
    [],
    'ODV1-replay-w4n4',
    'panel',
    bugERounds,
  );
  const w4n5Chk = b7HasRemainingMissesPress('CHALLENGER CONCEDED LINKS: 1 -- Premise 4: UNEXHIBITED (John 3:6).', 'CHALLENGER', ['john 3:6']);
  const w4n6Leak = formatUnsupportedSeatReason('kimi', []);
  assertTrue(
    'W4 N4/N5/N6 hardening: marker-only BUG-E, fail-closed 0-AC b7HasRemainingMissesPress, zero cross-catalog leak',
    rNoMarker.outcome.drv_uncured === 1 &&
      rNoMarker.outcome.removed === true &&
      w4n5Chk.hasSideAcs === false &&
      w4n5Chk.hasMisses === false &&
      w4n6Leak === null,
    `n4=${rNoMarker.outcome.drv_uncured} n5=${w4n5Chk.hasMisses} n6=${w4n6Leak}`,
  );

  const ask608Res = await stageAltAccept(
    {
      ...baseCp,
      seats: { ...baseCp.seats, reserve: null, alternates: [sol62, grokSeat, neon] },
      enforcer_seats_used: ['sol62', 'grok'],
    },
    mock,
    1,
  );
  assertTrue(
    'ASK 608 excludes primary (sol62) + dynamic backup (grok) enforcer -> picks neon',
    ask608Res.active_alt_pass?.pool[0]?.seat === 'neon',
    `picked=${ask608Res.active_alt_pass?.pool[0]?.seat}`,
  );

  console.log('\n## 5. Overall Wave A Replay Verdict');
  if (failures.length === 0) {
    console.log(`OVERALL WAVE A REPLAY STATUS: PASS (${checksPassed}/${checksPassed} checks verified, 0 failures)`);
    process.exit(0);
  } else {
    console.error(`OVERALL WAVE A REPLAY STATUS: FAIL (${failures.length} failures)`);
    for (const f of failures) console.error(`  - ${f}`);
    process.exit(1);
  }
}

main().catch(err => {
  console.error('FATAL:', err);
  process.exit(1);
});
