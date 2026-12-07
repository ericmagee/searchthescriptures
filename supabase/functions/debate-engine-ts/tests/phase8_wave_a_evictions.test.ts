/**
 * Phase 8 Wave A (`v0.13.0`) Eviction Fixes, Checkpointed ALT_* Split & Reserve Fold-Back Suite
 * Owner: @forensics-code (strictly offline; ZERO live DB, Vercel, or n8n writes)
 *
 * Loads ONLY committed stored fixtures under:
 *   supabase/functions/debate-engine-ts/tests/fixtures/wave_a_evictions/
 *
 * Covers ALL Wave A (`#2003` / `#2009`) requirements + adversarial negative controls:
 *   1. BUG-A: `ENF_STATUS['K-K'] === 'TRIAL'`, `!enfLive({ rule: 'K-K' })`, `enfUncured === 0` (+ live control `K-F`)
 *   2. BUG-B: `runRechk2024` TRIAL hits log `RECORD-ONLY` and NEVER enter Gate (+ live control `K-G7` still enters Gate)
 *   3. BUG-C-SILENT: Cured Send-Back silence at Gate clears `finalUncured` (+ uncured/null-reply controls still evict)
 *   4. BUG-E: 100%-cured Late Gate clears deferred primary-Gate B7 failure credit (+ uncured Late Gate & unrelated-failure controls still evict)
 *   5. pkgEB7 negation / multi-press fix: `ts2_qwen4max_pkgeb7.json` & `ts3_qwen4max_pkgeb7.json` cure cleanly
 *      (+ `neg_pkgeb7_no_disclaimer`, `neg_pkgeb7_no_remaining_misses` with sbApply line alignment, & ungraded-phantom dodge still reject)
 *   6. FUM multi-line block capture: `ts3_grok_fum_multiline.json` cures `K-F (D4 vs C4)` + `K-K (KEYSTONE)`
 *      (+ `neg_fum_truly_empty` still fails closed)
 *   7. WALL-14621 N2: `formatUnsupportedSeatReason` surfaces unsupported-provider reason on skipped seats (e.g. `kimi` / `moonshot`)
 *   8. ALT_* 10-stage split + legacy `ALTERNATE_PASS_1` alias + `<= 1` judge LLM call per step + dedicated `ALT_FUM` step
 *      + W4 resume idempotency (`0` duplicate LLM calls) + `ASK 485` `seat_role='alternate'` parity
 *   9. Unused Reserve (`ergo`) fold-back before `alternates` + `'openrouter'` transport non-collision
 *      + `ASK 608` exclusions (primary Enforcer + dynamically promoted backup Enforcer via `enforcer_seats_used` & `call_costs`)
 *  10. `04.0 NO REASONING FIELD` + Rulings `382/383` isolation + Wave A file hygiene (`cr=0`, `em=0`, `en=0`)
 *
 * Run:
 *   node --experimental-strip-types supabase/functions/debate-engine-ts/tests/phase8_wave_a_evictions.test.ts
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { SERVICE_VERSION } from '../core/contracts.ts';
import {
  ENF_STATUS,
  b7HasRemainingMissesPress,
  b7SegClean,
  enfLive,
  enfStatus,
  enfUncured,
  evaluateCureReplySubstance,
  extractMultilineCureBlocks,
  type CureRuleItemLike,
} from '../core/cure.ts';
import { gateEvaluateReply, type GateItemSpec } from '../core/gate.ts';
import {
  runCureEvaluate,
  runLateGateEvaluate,
  runRereadAndGate,
} from '../core/panel_pipeline.ts';
import type { SendBackItemSpec } from '../core/sendback.ts';
import { stageResolveSeats } from '../orchestrator/stages_intake.ts';
import { createInitialCheckpoint, stepDebate } from '../orchestrator/runner.ts';
import {
  stageAltAccept,
  stageAltCure,
  stageAltJudge,
  stageEarlyAlternate,
} from '../orchestrator/stages_panel.ts';
import {
  createLiveDbTransport,
  createMockTransports,
  formatUnsupportedSeatReason,
} from '../orchestrator/transports.ts';
import type {
  DebateCheckpoint,
  JudgeSeatOutcome,
  LlmCallRequest,
  LlmCallResponse,
  ModelSeatConfig,
  OrchestratorTransports,
  StageId,
} from '../orchestrator/types.ts';

const THIS_DIR = path.dirname(fileURLToPath(import.meta.url));
const ENGINE_ROOT = path.resolve(THIS_DIR, '..');
const FIXTURE_DIR = path.join(THIS_DIR, 'fixtures/wave_a_evictions');

let passed = 0;
let failed = 0;

function check(id: string, label: string, cond: boolean, detail = ''): void {
  if (cond) {
    passed++;
    console.log(`  [PASS] ${id}: ${label}${detail ? ` (${detail})` : ''}`);
  } else {
    failed++;
    console.error(`  [FAIL] ${id}: ${label}${detail ? ` (${detail})` : ''}`);
  }
}

function loadFixture<T>(filename: string): T {
  const fullPath = path.join(FIXTURE_DIR, filename);
  return JSON.parse(fs.readFileSync(fullPath, 'utf8')) as T;
}

/**
 * Restores the exact pre-Gate lines stored in `gate_items[i].lines[0]` into the
 * fixture judgment text when the stored snapshot captured post-Gate `verdict_raw`.
 * Preserves every `ANSWER CHECK:` and surrounding line verbatim for real `sbApply` + `b7Scan`.
 */
function restorePreGateLines(rawText: string, gateItems: GateItemSpec[]): string {
  let out = rawText;
  const seen = new Set<string>();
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

function makeSeat(
  seat: string,
  fam: ModelSeatConfig['fam'],
  apiModel: string,
  family?: string,
): ModelSeatConfig {
  return {
    seat,
    fam,
    family: family ?? fam,
    api_model: apiModel,
    active: true,
    max_tokens: 32000,
    can_judge: true,
    can_enforce: true,
    can_debate: true,
  };
}

function makeOutcome(overrides: Partial<JudgeSeatOutcome> = {}): JudgeSeatOutcome {
  return {
    seat: 'qwen4max',
    fam: 'qwen',
    api_model: 'qwen/qwen4-max',
    role: 'panel',
    raw_text: 'LINE 1 VERDICT: HELD\nCLAUSE: HELD-1\nKEYSTONE: D1 -- STANDS -- [L1] Matthew 1:20\nCONCEDED LINKS: 0\nDEFENSE STANDING: SELF-SUPPORTED\nCHALLENGER CONCEDED LINKS: 0\nCHALLENGE STANDING: SELF-SUPPORTED\nRESULT: UNDERDETERMINED',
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

function hasForbiddenReasoningKey(obj: unknown): boolean {
  if (!obj || typeof obj !== 'object') return false;
  for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
    if (/^(reasoning|reasoning_effort|thinking|thinking_budget|budget_tokens)$/i.test(k)) {
      return true;
    }
    if (v && typeof v === 'object' && hasForbiddenReasoningKey(v)) {
      return true;
    }
  }
  return false;
}

function makeCleanAlternateVerdict(): string {
  return [
    'WHOLE POSITIONS',
    'DEFENDER POSITION: Joseph is the named Davidic father in the flesh.',
    'CHALLENGER POSITION: Mary conceived without a man.',
    'WHICH HOLDS: DEFENDER -- [L1] Romans 1:3 "made of the seed of David according to the flesh" and [L3] 2 Samuel 7:12 "which shall proceed out of thy bowels" stand unrefuted across the chain.',
    '',
    'POINTS AT ISSUE',
    'P1: D1 vs C1 -- DEFENDER: "seed of David" ([L1] Romans 1:3) -- CHALLENGER: "virgin" ([L1] Luke 1:27)',
    '',
    'COLLISION POINTS',
    'D1 vs C1: STANDS -- [L1] Romans 1:3 "made of the seed of David according to the flesh" holds with [L2] sperma (G4690) and [L3] 2 Samuel 7:12 "which shall proceed out of thy bowels"; [L4] footed on [L1] and [L3] confirms the link stands.',
    '',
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

function makeFumTriggerAlternateVerdict(): string {
  return [
    'WHOLE POSITIONS',
    'DEFENDER POSITION: Joseph is the named Davidic father in the flesh.',
    'CHALLENGER POSITION: Mary conceived without a man.',
    'WHICH HOLDS: CHALLENGER -- [L1] Luke 1:34 holds.',
    '',
    'COLLISION POINTS',
    'D1 vs C1: DEFENDER LINK BROKEN -- D1 fails without a FORCED line.',
    '',
    'CONCEDED LINKS: 0',
    'DEFENSE STANDING: SELF-SUPPORTED',
    'CHALLENGER CONCEDED LINKS: 0',
    'CHALLENGE STANDING: SELF-SUPPORTED',
    'KEYSTONE: D1 -- BROKEN -- D1 vs C1 [L1] Luke 1:34',
    'CLAUSE: BROKEN-1',
    'RESULT: CHALLENGER WINS',
    'VERDICT: BROKEN',
  ].join('\n');
}

function buildAltCheckpoint(overrides: Partial<DebateCheckpoint> = {}): DebateCheckpoint {
  const def = makeSeat('minimax', 'openrouter', 'minimax/minimax-m4', 'openrouter');
  const chal = makeSeat('spark', 'meta', 'muse-spark-1.3', 'meta');
  const j1 = makeSeat('qwen4max', 'qwen', 'qwen/qwen4-max', 'qwen');
  const j2 = makeSeat('sol', 'openai', 'gpt-6.1-sol', 'openai');
  const j3 = makeSeat('chatgpt', 'openai', 'gpt-6.1-terra', 'openai');
  const reserveErgo = makeSeat('ergo', 'openrouter', 'amazon/ergo-1.0', 'openrouter');
  const altGrok = makeSeat('grok', 'grok', 'grok-4.7', 'grok');
  const altNeon = makeSeat('neon', 'gemini', 'gemini-4-neon', 'gemini');
  const enfSol62 = makeSeat('sol62', 'openai', 'gpt-6.2-sol', 'openai');

  const base = createInitialCheckpoint({
    topic: 'Was Joseph the biological father of Jesus?',
    defender: { engine: 'minimax', profile: 'oracle' },
    challenger: { engine: 'spark', profile: 'plain' },
    run_token: 'ODV1-wave-a-test-run',
    flags: {
      cure_trial_resend: false,
      layb_resend: false,
      assume_enforce: false,
      ply_resend: false,
      close_enforcer_llm: false,
      lazy_accept: false,
      enable_qr: false,
      enableFactualAppeal: false,
      regrade: false,
      regrade_dry: false,
    },
  });

  return {
    ...base,
    stage_cursor: 'ALTERNATE_PASS_1',
    topic_gate_ok: true,
    model_catalog: [def, chal, j1, j2, j3, reserveErgo, altGrok, altNeon, enfSol62],
    judge_order: ['qwen4max', 'sol', 'chatgpt'],
    judge_order_panel: ['qwen4max', 'sol', 'chatgpt'],
    judge_order_alternate: ['sol62', 'ergo', 'grok', 'neon'],
    posture_accepted: {
      qwen4max: true,
      sol: true,
      chatgpt: true,
      ergo: true,
      grok: true,
      neon: true,
    },
    seats: {
      defender: def,
      challenger: chal,
      judges: [j1, j2, j3],
      reserve: reserveErgo,
      alternates: [altGrok, altNeon],
      enforcer: enfSol62,
      enforcer2: altGrok,
      single_judge: null,
    },
    rounds: {
      CR1: 'D1: Romans 1:3 states the Christ was made of the seed of David according to the flesh.',
      DR1: 'C1: Luke 1:27 states Mary was a virgin espoused to Joseph.',
      CR2: 'D1 stands on Romans 1:3 and 2 Samuel 7:12.',
      DR2: 'UNSUPPORTED-L4 PREMISES:\n1. LINK 1: Joseph knew Mary.',
      CR3: 'CHALLENGER UNSUPPORTED-L4 PREMISES:\n1. LINK 1: No human father was involved.',
      DR3: 'Answers on Luke 1:27.',
      CR4: 'I keep D1 as declared.',
      DR4: 'Closing statement.',
    },
    panel_prompts: [
      {
        seat: 'qwen4max',
        fam: 'qwen',
        api_model: 'qwen/qwen4-max',
        messages: [
          { role: 'system', content: 'You are an impartial debate panel judge.' },
          { role: 'user', content: 'Evaluate the debate transcript strictly on the four layers.' },
        ],
      },
    ],
    panel_judgments: [
      makeOutcome({ seat: 'qwen4max', removed: true, drv_uncured: 1, removed_reason: 'gate uncured' }),
      makeOutcome({ seat: 'sol', fam: 'openai', api_model: 'gpt-6.1-sol', removed: false, drv_uncured: 0 }),
      makeOutcome({ seat: 'chatgpt', fam: 'openai', api_model: 'gpt-6.1-terra', removed: false, drv_uncured: 0 }),
    ],
    ...overrides,
  };
}

interface StoredPkgeb7Fixture {
  fixture_id: string;
  source_run: string;
  seat: string;
  gate_items: GateItemSpec[];
  raw_text_post_sendback: string;
  gate_prompt: string;
  gate_reply: string;
  expected_wave_a: Record<string, unknown>;
}

interface StoredGrokFumFixture {
  fixture_id: string;
  source_run: string;
  seat: string;
  verdict_raw_before_cure: string;
  raw_text_after_cure: string;
  drv_items_kf_kk: CureRuleItemLike[];
  cure1_reply: string;
  fum_prompt: string;
  fum_reply: string;
  expected_wave_a: Record<string, unknown>;
  rounds_verbatim: { DR2: string; CR4: string };
}

interface NegativeControlsFixture {
  fixture_id: string;
  controls: {
    neg_pkgeb7_no_disclaimer: {
      gate_item: GateItemSpec;
      raw_text_post_sendback: string;
      gate_reply: string;
      expected: { cured: boolean; removed: boolean };
    };
    neg_pkgeb7_no_remaining_misses: {
      gate_item: GateItemSpec;
      raw_text_all_meets_for_p4: string;
      gate_reply: string;
      expected: { cured: boolean; removed: boolean };
    };
    neg_fum_truly_empty: {
      drv_items: CureRuleItemLike[];
      fum_reply: string;
      expected: { KF_D4_vs_C4_cured: boolean; drv_uncured_gte: number; removed: boolean };
    };
    neg_late_gate_uncured: {
      gate_item: GateItemSpec;
      late_gate_reply: string;
      expected: { late_gate_cured: boolean; drv_uncured_gte: number; removed: boolean };
    };
  };
}

async function main(): Promise<void> {
  console.log('\n=== Phase 8 Wave A (`v0.13.0`) Eviction, ALT_* Split & Reserve Fold-Back Suite ===\n');

  const ts2Fix = loadFixture<StoredPkgeb7Fixture>('ts2_qwen4max_pkgeb7.json');
  const ts3Fix = loadFixture<StoredPkgeb7Fixture>('ts3_qwen4max_pkgeb7.json');
  const grokFix = loadFixture<StoredGrokFumFixture>('ts3_grok_fum_multiline.json');
  const negFix = loadFixture<NegativeControlsFixture>('negative_controls.json');

  // ---------------------------------------------------------------------------
  // 1. SERVICE_VERSION & BUG-A (`ENF_STATUS['K-K'] === 'TRIAL'`)
  // ---------------------------------------------------------------------------
  console.log('1. SERVICE_VERSION & BUG-A (K-K -> TRIAL)');
  check('WA-01', 'SERVICE_VERSION bumped to 0.13.0', SERVICE_VERSION === '0.13.0', `got=${SERVICE_VERSION}`);
  check('WA-02', 'BUG-A: ENF_STATUS["K-K"] === "TRIAL"', ENF_STATUS['K-K'] === 'TRIAL', `got=${ENF_STATUS['K-K']}`);
  check(
    'WA-03',
    'BUG-A: enfStatus("K-K") === "TRIAL" and enfLive === false',
    enfStatus('K-K') === 'TRIAL' && !enfLive({ rule: 'K-K' }),
  );
  check(
    'WA-04',
    'BUG-A: uncured K-K contributes 0 to enfUncured (non-evicting)',
    enfUncured([{ rule: 'K-K', status: 'UNCURED', link: 'KEYSTONE', side: 'JUDGE' }]) === 0,
  );
  check(
    'WA-05',
    'BUG-A negative control: live rule K-F stays LIVE and contributes 1 to enfUncured',
    ENF_STATUS['K-F'] === 'LIVE' &&
      enfLive({ rule: 'K-F' }) &&
      enfUncured([{ rule: 'K-F', status: 'UNCURED', link: 'D4 vs C4', side: 'JUDGE' }]) === 1,
  );

  // ---------------------------------------------------------------------------
  // 2. BUG-B (`runRechk2024` TRIAL filter in `runRereadAndGate`)
  // ---------------------------------------------------------------------------
  console.log('\n2. BUG-B (runRechk2024 TRIAL filter -> RECORD-ONLY, never Gate-evicting)');
  {
    const tBefore = [
      'CONCEDED LINKS: 0',
      'DEFENSE STANDING: SELF-SUPPORTED',
      'KEYSTONE: D1 -- STANDS -- [L1] Romans 1:3 [CR1]',
      'VERDICT: HELD',
    ].join('\n');
    const sbItemTrial: SendBackItemSpec = {
      sid: 'S1',
      rule: 'E-ANS',
      item: 'KEYSTONE',
      why: 'Restate keystone line cleanly.',
      line: 'KEYSTONE: D1 -- STANDS -- [L1] Romans 1:3 [CR1]',
    };
    // Rewrite introduces NEW TRIAL K-K (reason >=3 words with no verse/round/link/layer/grounding word)
    const sbReplyTrial =
      'SENDBACK: S1 || CHANGE TO: KEYSTONE: D1 -- STANDS -- the overall thesis remains fully intact today || restated briefly';
    const rTrial = runRereadAndGate(
      makeOutcome({ raw_text: tBefore }),
      [sbItemTrial],
      sbReplyTrial,
      null,
      [],
      'ODV1-bug-b-trial',
      'panel',
    );
    const kkRecLog = rTrial.logs.find(
      l => l.rule === 'K-RECHK' && String(l.cure_reason || '').includes('(K-K, TRIAL)'),
    );
    const kkGateItem = rTrial.gate_items.find(g => g.src === 'E-RECHK' && String(g.key || '').includes('K-K'));
    check(
      'WA-06',
      'BUG-B: NEW TRIAL K-RECHK (K-K) logs RECORD-ONLY, never enters gate_items, and never evicts',
      Boolean(kkRecLog && kkRecLog.cure_status === 'RECORD-ONLY') &&
        !kkGateItem &&
        rTrial.gate_items.length === 0 &&
        rTrial.outcome.removed === false &&
        rTrial.outcome.drv_uncured === 0,
      `log=${kkRecLog?.cure_status || 'none'} gateItems=${rTrial.gate_items.length} removed=${rTrial.outcome.removed}`,
    );

    // Negative control: NEW LIVE K-RECHK (K-G7 standing mismatch) MUST still enter gate_items and evict
    const tBeforeLive = [
      'CONCEDED LINKS: 0',
      'DEFENSE STANDING: SELF-SUPPORTED',
      'KEYSTONE: D1 -- STANDS -- [L1] Romans 1:3',
      'VERDICT: HELD',
    ].join('\n');
    const sbItemLive: SendBackItemSpec = {
      sid: 'S1',
      rule: 'E-ANS',
      item: 'DEFENSE STANDING',
      why: 'Update conceded links count.',
      line: 'CONCEDED LINKS: 0',
    };
    const sbReplyLive =
      'SENDBACK: S1 || CHANGE TO: CONCEDED LINKS: 4 -- Premise 1: UNEXHIBITED. Premise 2: UNEXHIBITED. Premise 3: UNEXHIBITED. Premise 4: UNEXHIBITED. || counted 4 premises';
    const rLive = runRereadAndGate(
      makeOutcome({ raw_text: tBeforeLive }),
      [sbItemLive],
      sbReplyLive,
      null,
      [],
      'ODV1-bug-b-live',
      'panel',
      {
        rounds: {
          DR2: 'UNSUPPORTED-L4 PREMISES:\n1. LINK 1: A\n2. LINK 2: B\n3. LINK 3: C\n4. LINK 4: D',
        },
      },
    );
    const liveRechkGate = rLive.gate_items.find(
      g => g.src === 'E-RECHK' && g.live === true && /K-G[678]/.test(String(g.key || '')),
    );
    check(
      'WA-07',
      'BUG-B negative control: NEW LIVE K-RECHK (K-G7) still enters gate_items (live=true) and evicts when uncured',
      Boolean(liveRechkGate) && rLive.outcome.removed === true && rLive.outcome.drv_uncured >= 1,
      `key=${liveRechkGate?.key || 'none'} uncured=${rLive.outcome.drv_uncured} removed=${rLive.outcome.removed}`,
    );
  }

  // ---------------------------------------------------------------------------
  // 3. BUG-C-SILENT (Cured Send-Back silence at Gate clears finalUncured)
  // ---------------------------------------------------------------------------
  console.log('\n3. BUG-C-SILENT (Cured silent Send-Back item at Gate clears eviction)');
  {
    const tOrig = [
      'ANSWER CHECK: Luke 1:34 -- [CR4] -- MEANS: "Mary knows not a man" -- ANSWER: "Joseph is named" -- MISSES -- skips verb.',
      'CONCEDED LINKS: 0',
      'DEFENSE STANDING: SELF-SUPPORTED',
      'KEYSTONE: D1 -- STANDS -- [L1] Romans 1:3',
      'VERDICT: HELD',
    ].join('\n');
    const sbItem: SendBackItemSpec = {
      sid: 'S1',
      rule: 'E-ANS',
      item: 'Luke 1:34',
      why: 'Verify answer check wording.',
      line: 'ANSWER CHECK: Luke 1:34 -- [CR4] -- MEANS: "Mary knows not a man" -- ANSWER: "Joseph is named" -- MISSES -- skips verb.',
    };
    const sbReplySilent = 'No matching SENDBACK S1 line in this reply.';
    const gateReplyCures =
      'GATE: G1 || CHANGE TO: ANSWER CHECK: Luke 1:34 -- [CR4] -- MEANS: "Mary knows not a man" -- ANSWER: "Joseph is named" -- MEETS -- answers the verb directly. || corrected grading';
    const rCured = runRereadAndGate(
      makeOutcome({ raw_text: tOrig }),
      [sbItem],
      sbReplySilent,
      gateReplyCures,
      [],
      'ODV1-bug-c-cured',
      'panel',
    );
    check(
      'WA-08',
      'BUG-C-SILENT: Send-Back silent item cured at Gate -> drv_uncured=0, removed=false',
      rCured.gate_cured_count >= 1 &&
        rCured.gate_uncured_count === 0 &&
        rCured.outcome.drv_uncured === 0 &&
        rCured.outcome.removed === false,
      `gateCured=${rCured.gate_cured_count} uncured=${rCured.outcome.drv_uncured} removed=${rCured.outcome.removed}`,
    );

    const rStillSilent = runRereadAndGate(
      makeOutcome({ raw_text: tOrig }),
      [sbItem],
      sbReplySilent,
      'Still ignoring G1 completely.',
      [],
      'ODV1-bug-c-still-silent',
      'panel',
    );
    check(
      'WA-09',
      'BUG-C-SILENT negative control (a): Still silent at Gate -> drv_uncured>=1, removed=true',
      rStillSilent.outcome.drv_uncured >= 1 && rStillSilent.outcome.removed === true,
      `uncured=${rStillSilent.outcome.drv_uncured} removed=${rStillSilent.outcome.removed}`,
    );

    const rNoGate = runRereadAndGate(
      makeOutcome({ raw_text: tOrig }),
      [sbItem],
      sbReplySilent,
      null,
      [],
      'ODV1-bug-c-no-gate',
      'panel',
    );
    check(
      'WA-10',
      'BUG-C-SILENT negative control (b): null Gate reply -> drv_uncured>=1, removed=true',
      rNoGate.outcome.drv_uncured >= 1 && rNoGate.outcome.removed === true,
      `uncured=${rNoGate.outcome.drv_uncured} removed=${rNoGate.outcome.removed}`,
    );
  }

  // ---------------------------------------------------------------------------
  // 4. BUG-E (100%-cured Late Gate clears deferred primary-Gate B7 failure credit)
  // ---------------------------------------------------------------------------
  console.log('\n4. BUG-E (Deferred primary-Gate B7 cleared when Late Gate 100% cures)');
  {
    const baseText = [
      'CONCEDED LINKS: 1 -- Premise 1: UNEXHIBITED (Matthew 1:25 pressed and unanswered).',
      'ANSWER CHECK: Luke 1:27 -- [CR4] -- MEANS: "Mary is virgin espoused" -- ANSWER: "Joseph of David" -- MEETS -- affirmed.',
      'ANSWER CHECK: Matthew 1:25 -- [CR4] -- MEANS: "knew her not till" -- ANSWER: "bounded" -- MISSES -- unanswered.',
      'DEFENSE STANDING: PROP-DEPENDENT',
      'KEYSTONE: D1 -- STANDS -- [L1] Romans 1:3',
      'VERDICT: HELD',
    ].join('\n');
    const primaryItem: GateItemSpec = {
      gid: 'G1',
      key: 'NOT APPLIED|S1',
      src: 'E-APPLY S1',
      kind: 'NOT APPLIED',
      live: true,
      why: 'Apply S1 revision to CONCEDED LINKS.',
      lines: ['CONCEDED LINKS: 1 -- Premise 1: UNEXHIBITED (Matthew 1:25 pressed and unanswered).'],
    };
    // Primary Gate CHANGE TO introduces a brand-new post-Gate E-B7 on Luke 1:27 (MEETS)
    const primaryGateReply =
      'GATE: G1 || CHANGE TO: CONCEDED LINKS: 1 -- Premise 1: UNEXHIBITED (Luke 1:27 pressed and unanswered). || changed to Luke 1:27';
    const rPrim = runRereadAndGate(
      makeOutcome({ raw_text: baseText }),
      [],
      null,
      primaryGateReply,
      [],
      'ODV1-bug-e-prim',
      'panel',
      {
        extraGateItems: [primaryItem],
        rounds: {
          DR2: 'UNSUPPORTED-L4 PREMISES:\n1. LINK 1: Joseph knew Mary.\nPRESSED WITH:\nLuke 1:27 "To a virgin espoused"\nMatthew 1:25 "knew her not till"',
        },
      },
    );
    const deferredMark = (rPrim.outcome.gate_items || []).some(
      g => (g as Record<string, unknown>).deferred_to_late_gate === true,
    );
    check(
      'WA-11',
      'BUG-E primary Gate: fresh post-Gate B7 marks deferred_to_late_gate=true and queues late_gate_items',
      deferredMark &&
        rPrim.late_gate_items.length >= 1 &&
        rPrim.outcome.drv_uncured === 1 &&
        rPrim.outcome.removed === true,
      `deferred=${deferredMark} lateItems=${rPrim.late_gate_items.length} uncured=${rPrim.outcome.drv_uncured}`,
    );

    const lateReplyCures =
      'GATE: G1 || CHANGE TO: CONCEDED LINKS: 1 -- Premise 1: UNEXHIBITED (Matthew 1:25 pressed and unanswered; Luke 1:27 is answered and is no part of this count). || removed met Luke 1:27';
    const rLateCured = runLateGateEvaluate(
      rPrim.outcome,
      rPrim.late_gate_items,
      lateReplyCures,
      [],
      'ODV1-bug-e-late-ok',
      'panel',
      {
        DR2: 'UNSUPPORTED-L4 PREMISES:\n1. LINK 1: Joseph knew Mary.\nPRESSED WITH:\nLuke 1:27 "To a virgin espoused"\nMatthew 1:25 "knew her not till"',
      },
    );
    check(
      'WA-12',
      'BUG-E Late Gate 100% cured: clears deferred parent credit -> drv_uncured=0, removed=false, removed_reason=null',
      rLateCured.gate_uncured_count === 0 &&
        rLateCured.outcome.drv_uncured === 0 &&
        rLateCured.outcome.removed === false &&
        rLateCured.outcome.removed_reason === null,
      `lateUncured=${rLateCured.gate_uncured_count} drv_uncured=${rLateCured.outcome.drv_uncured} removed=${rLateCured.outcome.removed}`,
    );

    // Negative control (a): stored fixture `neg_late_gate_uncured` MUST stay removed=true
    const negLg = negFix.controls.neg_late_gate_uncured;
    const negLgOutcome = makeOutcome({
      raw_text: negFix.controls.neg_pkgeb7_no_disclaimer.raw_text_post_sendback,
      drv_uncured: 1,
      removed: true,
      gate_items: [{ gid: 'G1', key: 'NOT APPLIED|S1', cured: false, deferred_to_late_gate: true }],
    });
    const rLateUncured = runLateGateEvaluate(
      negLgOutcome,
      [negLg.gate_item],
      negLg.late_gate_reply.replace('GATE: L1', 'GATE: G1'),
      [],
      'ODV1-bug-e-late-fail',
      'panel',
    );
    check(
      'WA-13',
      'BUG-E negative control (a) [neg_late_gate_uncured]: uncured Late Gate stays drv_uncured>=1, removed=true',
      rLateUncured.outcome.drv_uncured >= negLg.expected.drv_uncured_gte &&
        rLateUncured.outcome.removed === negLg.expected.removed,
      `drv_uncured=${rLateUncured.outcome.drv_uncured} removed=${rLateUncured.outcome.removed}`,
    );

    // Negative control (b): unrelated non-deferred failure (drv_uncured=2 with only 1 deferred item) MUST STILL EVICT!
    const outcomeWithUnrelated: JudgeSeatOutcome = {
      ...rPrim.outcome,
      drv_uncured: 2,
      gate_items: [
        ...(rPrim.outcome.gate_items || []),
        { gid: 'G9', key: 'NOT APPLIED|S9', cured: false, deferred_to_late_gate: false },
      ],
    };
    const rLateWithUnrelated = runLateGateEvaluate(
      outcomeWithUnrelated,
      rPrim.late_gate_items,
      lateReplyCures,
      [],
      'ODV1-bug-e-unrelated',
      'panel',
      {
        DR2: 'UNSUPPORTED-L4 PREMISES:\n1. LINK 1: Joseph knew Mary.\nPRESSED WITH:\nLuke 1:27 "To a virgin espoused"\nMatthew 1:25 "knew her not till"',
      },
    );
    check(
      'WA-14',
      'BUG-E negative control (b): unrelated primary-Gate failure is NOT masked by cured Late Gate (drv_uncured=1, removed=true)',
      rLateWithUnrelated.outcome.drv_uncured === 1 && rLateWithUnrelated.outcome.removed === true,
      `drv_uncured=${rLateWithUnrelated.outcome.drv_uncured} removed=${rLateWithUnrelated.outcome.removed}`,
    );

    // W4 N4 / W1 N4: marker-only BUG-E (no syntheticLateCredit or prose-why fallback)
    const outcomeNoMarkerEmpty: JudgeSeatOutcome = {
      ...rPrim.outcome,
      drv_uncured: 1,
      gate_items: [],
    };
    const rNoMarkerEmpty = runLateGateEvaluate(
      outcomeNoMarkerEmpty,
      rPrim.late_gate_items,
      lateReplyCures,
      [],
      'ODV1-bug-e-nomarker-empty',
      'panel',
      {
        DR2: 'UNSUPPORTED-L4 PREMISES:\n1. LINK 1: Joseph knew Mary.\nPRESSED WITH:\nLuke 1:27 "To a virgin espoused"\nMatthew 1:25 "knew her not till"',
      },
    );
    const outcomeProseOnly: JudgeSeatOutcome = {
      ...rPrim.outcome,
      drv_uncured: 1,
      gate_items: [
        { gid: 'G1', key: 'NOT APPLIED|S1', cured: false, why: 'gate change introduced new post-gate E-GATE B7 item(s): E-B7|D|1' },
      ],
    };
    const rProseOnly = runLateGateEvaluate(
      outcomeProseOnly,
      rPrim.late_gate_items,
      lateReplyCures,
      [],
      'ODV1-bug-e-prose-only',
      'panel',
      {
        DR2: 'UNSUPPORTED-L4 PREMISES:\n1. LINK 1: Joseph knew Mary.\nPRESSED WITH:\nLuke 1:27 "To a virgin espoused"\nMatthew 1:25 "knew her not till"',
      },
    );
    check(
      'WA-14b',
      'W4 N4 marker-only BUG-E: empty gate_items and prose-only why without deferred_to_late_gate=true do NOT clear drv_uncured',
      rNoMarkerEmpty.outcome.drv_uncured === 1 &&
        rNoMarkerEmpty.outcome.removed === true &&
        rProseOnly.outcome.drv_uncured === 1 &&
        rProseOnly.outcome.removed === true,
      `emptyUncured=${rNoMarkerEmpty.outcome.drv_uncured} proseUncured=${rProseOnly.outcome.drv_uncured}`,
    );
  }

  // ---------------------------------------------------------------------------
  // 5. pkgEB7 Negation / Multi-Press Fix (Real Stored TS2 + TS3 Fixtures & Negatives)
  // ---------------------------------------------------------------------------
  console.log('\n5. pkgEB7 Negation / Multi-Press Fix (TS2 + TS3 Stored Fixtures & Negative Controls)');
  {
    check(
      'WA-15',
      'b7SegClean strips "Luke 1:27 is not part of this ground, its press being met" cleanly',
      !b7SegClean('Luke 1:27 is not part of this ground, its press being met; Matthew 1:25 unanswered')
        .toLowerCase()
        .includes('luke 1:27'),
    );

    const ts2Eval = gateEvaluateReply(
      restorePreGateLines(ts2Fix.raw_text_post_sendback, ts2Fix.gate_items),
      ts2Fix.gate_items,
      ts2Fix.gate_reply,
      {},
    );
    const ts2G1 = ts2Eval.res.find(r => r.gid === 'G1');
    const ts2G2 = ts2Eval.res.find(r => r.gid === 'G2');
    const ts2Uncured = ts2Eval.res.filter(r => !r.cured).length;
    const ts2Cured = ts2Eval.res.filter(r => r.cured).length;
    check(
      'WA-16',
      'Stored TS2 qwen4max (72591/72592): G1 & G2 cure cleanly (0 uncured, removed=false)',
      Boolean(ts2G1?.cured) &&
        Boolean(ts2G2?.cured) &&
        ts2Uncured === 0,
      `G1=${ts2G1?.cured} G2=${ts2G2?.cured} cured=${ts2Cured}/${ts2Eval.res.length} uncured=${ts2Uncured}`,
    );

    const ts3Eval = gateEvaluateReply(
      restorePreGateLines(ts3Fix.raw_text_post_sendback, ts3Fix.gate_items),
      ts3Fix.gate_items,
      ts3Fix.gate_reply,
      {},
    );
    const ts3G3 = ts3Eval.res.find(r => r.gid === 'G3');
    const ts3Uncured = ts3Eval.res.filter(r => !r.cured).length;
    const ts3Cured = ts3Eval.res.filter(r => r.cured).length;
    check(
      'WA-17',
      'Stored TS3 qwen4max (G3 Luke 1:27 disclaimer): G3 & all G1..G5 cure cleanly (0 uncured, removed=false)',
      Boolean(ts3G3?.cured) && ts3Uncured === 0,
      `G3=${ts3G3?.cured} cured=${ts3Cured}/${ts3Eval.res.length} uncured=${ts3Uncured}`,
    );

    // Negative control 5a: neg_pkgeb7_no_disclaimer
    const negNoDisc = negFix.controls.neg_pkgeb7_no_disclaimer;
    const negNoDiscEval = gateEvaluateReply(
      restorePreGateLines(negNoDisc.raw_text_post_sendback, [negNoDisc.gate_item]),
      [negNoDisc.gate_item],
      negNoDisc.gate_reply,
      {},
    );
    check(
      'WA-18',
      'pkgEB7 negative control [neg_pkgeb7_no_disclaimer]: blames met Luke 1:27 without disclaimer -> UNCURED/removed',
      negNoDiscEval.res[0]?.cured === false && negNoDiscEval.res.filter(r => !r.cured).length === 1,
      `why=${negNoDiscEval.res[0]?.why}`,
    );

    // Negative control 5b: neg_pkgeb7_no_remaining_misses (aligning gate_item.lines[0] per #2008 note so sbApply applies!)
    const negNoMiss = negFix.controls.neg_pkgeb7_no_remaining_misses;
    const firstLineP4 = negNoMiss.raw_text_all_meets_for_p4.split('\n')[0];
    const alignedGateItem: GateItemSpec = {
      ...negNoMiss.gate_item,
      lines: [firstLineP4, ...(negNoMiss.gate_item.lines || []).slice(1)],
    };
    const negNoMissEval = gateEvaluateReply(
      negNoMiss.raw_text_all_meets_for_p4,
      [alignedGateItem],
      negNoMiss.gate_reply,
      {},
    );
    check(
      'WA-19',
      'pkgEB7 negative control [neg_pkgeb7_no_remaining_misses]: disclaims Acts 1:8 with 0 remaining MISSES -> substantively REJECTED',
      negNoMissEval.res[0]?.cured === false &&
        negNoMissEval.res.filter(r => !r.cured).length === 1 &&
        !/not applied/i.test(String(negNoMissEval.res[0]?.why || '')),
      `why=${negNoMissEval.res[0]?.why}`,
    );

    // Negative control 5c: ungraded phantom verse dodge (no ANSWER CHECK row for cited remaining verse)
    const phantomReply =
      'GATE: G1 || CHANGE TO: CHALLENGER CONCEDED LINKS: 1 -- Premise 4 (LINK 4, C4): UNEXHIBITED (Malachi 3:6 unanswered; Acts 1:8 is answered and is no part of this count). || kept on Malachi 3:6';
    const phantomChk = b7HasRemainingMissesPress(negNoMiss.raw_text_all_meets_for_p4, 'CHALLENGER', ['malachi 3:6']);
    const phantomEval = gateEvaluateReply(
      negNoMiss.raw_text_all_meets_for_p4,
      [alignedGateItem],
      phantomReply,
      {},
    );
    check(
      'WA-20',
      'pkgEB7 negative control [ungraded phantom verse dodge]: disclaims Acts 1:8 + cites ungraded Malachi 3:6 -> REJECTED',
      phantomChk.hasSideAcs === true &&
        phantomChk.hasMisses === false &&
        phantomEval.res[0]?.cured === false &&
        /no remaining MISSES\/FAILS-graded pressed witness/i.test(String(phantomEval.res[0]?.why || '')),
      `why=${phantomEval.res[0]?.why}`,
    );

    // W4 N5 (a): fail closed when T2 has ZERO ANSWER CHECK lines for that side
    const noAcRaw = [
      'CHALLENGER CONCEDED LINKS: 1 -- Premise 4 (LINK 4, C4): UNEXHIBITED (Acts 1:8 passed over).',
      'CHALLENGE STANDING: PROP-DEPENDENT',
    ].join('\n');
    const noAcChk = b7HasRemainingMissesPress(noAcRaw, 'CHALLENGER', ['john 3:6']);
    const noAcGateItem: GateItemSpec = {
      ...alignedGateItem,
      lines: [noAcRaw.split('\n')[0]],
    };
    const noAcEval = gateEvaluateReply(
      noAcRaw,
      [noAcGateItem],
      'GATE: G1 || CHANGE TO: CHALLENGER CONCEDED LINKS: 1 -- Premise 4 (LINK 4, C4): UNEXHIBITED (John 3:6 unanswered; Acts 1:8 is answered and is no part of this count). || kept',
      {},
    );
    check(
      'WA-20b',
      'W4 N5 fail-closed missing ANSWER CHECK: 0 side ANSWER CHECKs -> hasMisses=false and gateEvaluateReply rejects',
      noAcChk.hasSideAcs === false &&
        noAcChk.hasMisses === false &&
        noAcEval.res[0]?.cured === false &&
        /no ANSWER CHECK lines|no remaining MISSES\/FAILS/i.test(String(noAcEval.res[0]?.why || '')),
      `hasSideAcs=${noAcChk.hasSideAcs} hasMisses=${noAcChk.hasMisses} why=${noAcEval.res[0]?.why}`,
    );

    // W4 N5 (b): b7SegClean preserves debater-omission phrases while stripping explicit scoped disclaimers
    const keepOmit1 = b7SegClean('Premise 3 fails by omitting Luke 1:27 in its answer').toLowerCase();
    const keepOmit2 = b7SegClean('Premise 4 fails by dropping Acts 1:8 from the chain').toLowerCase();
    const stripDisc = b7SegClean('Acts 1:8 dropped from this count; Matthew 1:25 unanswered').toLowerCase();
    check(
      'WA-20c',
      'W4 N5 b7SegClean scope: preserves debater-omission verses while stripping explicit scoped disclaimers',
      keepOmit1.includes('luke 1:27') &&
        keepOmit2.includes('acts 1:8') &&
        !stripDisc.includes('acts 1:8') &&
        stripDisc.includes('matthew 1:25'),
      `keep1=${keepOmit1.includes('luke 1:27')} keep2=${keepOmit2.includes('acts 1:8')} stripDisc=${!stripDisc.includes('acts 1:8')}`,
    );
  }

  // ---------------------------------------------------------------------------
  // 6. FUM Multi-Line Block Capture (Stored TS3 Grok Fixture & Empty Control)
  // ---------------------------------------------------------------------------
  console.log('\n6. FUM Multi-Line Block Capture (Stored TS3 Grok Fixture & Truly-Empty Negative Control)');
  {
    const blocks = extractMultilineCureBlocks(grokFix.fum_reply);
    const kfBlock = blocks.find(b => /K-F\s*\(D4 vs C4\)/i.test(b.header));
    const kkBlock = blocks.find(b => /K-K\s*\(KEYSTONE\)/i.test(b.header));
    check(
      'WA-21',
      'extractMultilineCureBlocks captures both K-F (D4 vs C4) and K-K (KEYSTONE) multi-line bodies from TS3 grok',
      Boolean(kfBlock && kfBlock.body.includes('FORCED: D4 vs C4') && kfBlock.body.includes('PRESSED:')) &&
        Boolean(kkBlock && kkBlock.body.includes('KEYSTONE: D6')),
      `blocks=${blocks.length} kfLen=${kfBlock?.body.length || 0} kkLen=${kkBlock?.body.length || 0}`,
    );

    const subGrok = evaluateCureReplySubstance(grokFix.drv_items_kf_kk, grokFix.fum_reply, {
      cureTrialResend: true,
      rounds: grokFix.rounds_verbatim,
    });
    const kfSub = subGrok.items.find(x => x.rule === 'K-F' && x.link === 'D4 vs C4');
    const kkSub = subGrok.items.find(x => x.rule === 'K-K' && x.link === 'KEYSTONE');
    check(
      'WA-22',
      'Stored TS3 grok FUM substance evaluation: K-F (D4 vs C4) CURED and K-K (KEYSTONE) CURED',
      kfSub?.status === 'CURED' && kkSub?.status === 'CURED',
      `KF=${kfSub?.status} (${kfSub?.why}) | KK=${kkSub?.status} (${kkSub?.why})`,
    );

    const grokOutcome = makeOutcome({
      seat: 'grok',
      fam: 'grok',
      api_model: 'grok-4.7',
      role: 'alternate',
      raw_text: grokFix.raw_text_after_cure,
      drv_items: grokFix.drv_items_kf_kk.filter(x => x.status !== 'CURED'),
      drv_uncured: 2,
      removed: true,
    });
    const rGrokCure = runCureEvaluate(
      grokOutcome,
      grokFix.fum_reply,
      { cure_trial_resend: false },
      grokFix.rounds_verbatim,
    );
    check(
      'WA-23',
      'Stored TS3 grok runCureEvaluate: drv_uncured=0, removed=false (full seat recovery)',
      rGrokCure.outcome.drv_uncured === 0 && rGrokCure.outcome.removed === false,
      `drv_uncured=${rGrokCure.outcome.drv_uncured} removed=${rGrokCure.outcome.removed}`,
    );

    // Negative control: neg_fum_truly_empty
    const negEmpty = negFix.controls.neg_fum_truly_empty;
    const emptyBlocks = extractMultilineCureBlocks(negEmpty.fum_reply);
    const emptyKfBlock = emptyBlocks.find(b => /K-F\s*\(D4 vs C4\)/i.test(b.header));
    const rEmptyCure = runCureEvaluate(
      makeOutcome({
        seat: 'grok',
        fam: 'grok',
        api_model: 'grok-4.7',
        role: 'alternate',
        raw_text: grokFix.raw_text_after_cure,
        drv_items: negEmpty.drv_items,
        drv_uncured: 1,
        removed: true,
      }),
      negEmpty.fum_reply,
      { cure_trial_resend: false },
      grokFix.rounds_verbatim,
    );
    const kfEmptyRes = rEmptyCure.outcome.drv_items.find(x => x.rule === 'K-F' && x.link === 'D4 vs C4');
    check(
      'WA-24',
      'FUM negative control [neg_fum_truly_empty]: empty header stays empty -> K-F UNCURED, drv_uncured>=1, removed=true',
      emptyKfBlock?.body === '' &&
        kfEmptyRes?.status === 'UNCURED' &&
        rEmptyCure.outcome.drv_uncured >= negEmpty.expected.drv_uncured_gte &&
        rEmptyCure.outcome.removed === negEmpty.expected.removed,
      `bodyLen=${emptyKfBlock?.body.length} status=${kfEmptyRes?.status} uncured=${rEmptyCure.outcome.drv_uncured}`,
    );
  }

  // ---------------------------------------------------------------------------
  // 7. WALL-14621 N2 (Unsupported-provider seat reason)
  // ---------------------------------------------------------------------------
  console.log('\n7. WALL-14621 N2 (Unsupported-provider seat reason)');
  {
    const mockFetch = async (_url: string, _init?: RequestInit): Promise<Response> =>
      new Response(
        JSON.stringify([
          {
            seat: 'sol',
            provider: 'openai',
            api_model: 'gpt-6.1-sol',
            active: true,
            can_judge: true,
            can_enforce: true,
            can_debate: true,
          },
          {
            seat: 'kimi',
            provider: 'moonshot',
            api_model: 'moonshot/kimi-k2',
            active: true,
            can_judge: true,
            can_enforce: false,
            can_debate: true,
          },
        ]),
        { status: 200, headers: { 'content-type': 'application/json' } },
      );

    const liveDb = createLiveDbTransport({
      supabaseUrl: 'https://offline-unit-test.invalid',
      anonKey: 'test-anon-key',
      serviceRoleKey: 'test-key',
      fetchImpl: mockFetch as unknown as typeof fetch,
    });
    const catalog = await liveDb.readActiveModels();
    const reason = formatUnsupportedSeatReason('kimi', catalog);
    check(
      'WA-25',
      'WALL-14621 N2: readActiveModels skips unsupported provider and formatUnsupportedSeatReason surfaces moonshot reason',
      catalog.some(m => m.seat === 'sol') &&
        !catalog.some(m => m.seat === 'kimi') &&
        Boolean(reason && /kimi/i.test(reason) && /moonshot/i.test(reason) && /unsupported/i.test(reason)),
      `reason=${reason}`,
    );

    let resolveErr = '';
    try {
      const cpKimi = createInitialCheckpoint({
        topic: 'Test topic',
        defender: { engine: 'kimi', profile: 'oracle' },
        challenger: { engine: 'sol', profile: 'plain' },
      });
      stageResolveSeats({
        ...cpKimi,
        stage_cursor: 'RESOLVE_SEATS',
        model_catalog: catalog,
        judge_order: ['sol'],
      });
    } catch (e) {
      resolveErr = e instanceof Error ? e.message : String(e);
    }
    check(
      'WA-25b',
      'WALL-14621 N2: stageResolveSeats fails closed with explicit moonshot unsupported-provider reason',
      /Resolve refused/i.test(resolveErr) && /kimi/i.test(resolveErr) && /moonshot/i.test(resolveErr) && /unsupported/i.test(resolveErr),
      `err=${resolveErr}`,
    );

    // W4 N6 / W1 N5: zero cross-catalog leak (WeakMap only, no LAST_SKIPPED_UNSUPPORTED fallback)
    const leakClone = formatUnsupportedSeatReason('kimi', [...catalog]);
    const leakEmpty = formatUnsupportedSeatReason('kimi', []);
    const leakNull = formatUnsupportedSeatReason('kimi', null);
    check(
      'WA-25c',
      'W4 N6 zero cross-catalog leak: cloned, empty, and null catalogs return null (WeakMap strictly scoped)',
      leakClone === null && leakEmpty === null && leakNull === null,
      `clone=${leakClone} empty=${leakEmpty} null=${leakNull}`,
    );
  }

  // ---------------------------------------------------------------------------
  // 8. ALT_* 10-Stage Checkpointed Split + W4 Idempotency + ASK 485 + 04.0/382-383
  // ---------------------------------------------------------------------------
  console.log('\n8. ALT_* 10-Stage Split, Legacy Alias, W4 Idempotency, ASK 485, 04.0 & Rulings 382/383');
  {
    const capturedRequests: Array<{ stage: StageId; req: LlmCallRequest }> = [];
    const baseMock = createMockTransports();
    let currentSteppingStage: StageId = 'ALTERNATE_PASS_1';
    const llmCallsPerStep: Array<{ stage: StageId; count: number; seats: string[] }> = [];

    const makeCountingTransports = (
      verdictText: string,
      opts?: { triggerFum?: boolean },
    ): OrchestratorTransports => {
      let stepCount = 0;
      let stepSeats: string[] = [];
      let cureCallNum = 0;
      return {
        ...baseMock,
        llm: {
          async call(req: LlmCallRequest): Promise<LlmCallResponse> {
            capturedRequests.push({ stage: currentSteppingStage, req });
            stepCount++;
            stepSeats.push(req.seat);
            let text = verdictText;
            if (currentSteppingStage === 'ALT_CURE') {
              cureCallNum++;
              if (opts?.triggerFum && cureCallNum === 1) {
                text = 'CURED K-F (D1 vs C1): incomplete cure missing required PRESSED/FORCED fields';
              } else {
                text = 'CURED K-F (D1 vs C1): RETRACTED -- D1 vs C1 regraded to UNDERDETERMINED';
              }
            } else if (currentSteppingStage === 'ALT_FUM') {
              text = [
                'CURED K-F (D1 vs C1):',
                'RETRACTED -- D1 vs C1 regraded to UNDERDETERMINED -- no forced line stands.',
              ].join('\n');
            } else if (currentSteppingStage === 'ALT_ENFORCE') {
              const allText = req.messages.map(m => String(m.content || '')).join('\n');
              const ids = [...new Set([...allText.matchAll(/\b([BVKYHZPRS]\d+\.\d+)\b/g)].map(m => m[1]))];
              text = ids.length
                ? ids.map(id => `ENFORCER: ${id} -- AGREE -- verified clean against transcript`).join('\n')
                : 'ENFORCER: H1.1 -- AGREE -- verified clean';
            } else if (currentSteppingStage === 'ALT_JUDGE_CONTRADICTION') {
              text = 'NONE';
            }
            return {
              text,
              raw: {},
              prompt_tokens: 100,
              completion_tokens: 50,
              cost_usd: 0.001,
              finish_reason: 'stop',
              model: req.api_model,
            };
          },
        },
        _resetStepCounter() {
          stepCount = 0;
          stepSeats = [];
        },
        _flushStepCounter(st: StageId) {
          llmCallsPerStep.push({ stage: st, count: stepCount, seats: [...stepSeats] });
        },
      } as OrchestratorTransports & {
        _resetStepCounter: () => void;
        _flushStepCounter: (st: StageId) => void;
      };
    };

    // 8a. Full clean granular traversal from legacy ALTERNATE_PASS_1 -> SCORE_PANEL
    const trClean = makeCountingTransports(makeCleanAlternateVerdict()) as OrchestratorTransports & {
      _resetStepCounter: () => void;
      _flushStepCounter: (st: StageId) => void;
    };
    let cp = buildAltCheckpoint();
    const visitedStages: StageId[] = [];
    for (let guard = 0; guard < 20; guard++) {
      if (cp.stage_cursor === 'SCORE_PANEL' || cp.stage_cursor === 'DONE' || cp.stage_cursor === 'FAILED') {
        break;
      }
      currentSteppingStage = cp.stage_cursor;
      visitedStages.push(currentSteppingStage);
      trClean._resetStepCounter();
      cp = await stepDebate(cp, trClean);
      trClean._flushStepCounter(currentSteppingStage);
    }

    const expectedPrefix: StageId[] = [
      'ALTERNATE_PASS_1',
      'ALT_JUDGE',
      'ALT_CURE',
      'ALT_ENFORCE',
      'ALT_SENDBACK',
      'ALT_FINALIZE',
    ];
    const traversedOk = expectedPrefix.every((st, idx) => visitedStages[idx] === st) && cp.stage_cursor === 'SCORE_PANEL';
    const maxJudgeCallsInOneStep = Math.max(
      ...llmCallsPerStep.filter(x => x.stage === 'ALT_JUDGE' || x.stage === 'ALT_CURE' || x.stage === 'ALT_FUM').map(x => x.count),
      0,
    );
    check(
      'WA-26',
      'Blocking F1: Legacy ALTERNATE_PASS_1 aliases through ALT_JUDGE -> ALT_CURE (0 ALT_JUDGE_CONTRADICTION) to SCORE_PANEL',
      traversedOk && !visitedStages.includes('ALT_JUDGE_CONTRADICTION' as StageId),
      `visited=${visitedStages.join(' -> ')} final=${cp.stage_cursor}`,
    );
    check(
      'WA-27',
      'Unused Reserve (ergo) folded back FIRST ahead of alternates (grok, neon) even with openrouter defender',
      cp.alt1_judgments.length === 1 && cp.alt1_judgments[0].seat === 'ergo' && cp.alt1_judgments[0].removed === false,
      `alt1=${cp.alt1_judgments.map(j => `${j.seat}(removed=${j.removed})`).join(',')}`,
    );
    check(
      'WA-28',
      'Granular step budget: <= 1 judge LLM call per HTTP step across ALT_JUDGE/ALT_CURE',
      maxJudgeCallsInOneStep <= 1,
      `perStep=${llmCallsPerStep.map(x => `${x.stage}:${x.count}`).join(', ')}`,
    );

    // 8b. Dedicated ALT_FUM step verification (separate step from ALT_CURE)
    const trFum = makeCountingTransports(makeFumTriggerAlternateVerdict(), { triggerFum: true }) as OrchestratorTransports & {
      _resetStepCounter: () => void;
      _flushStepCounter: (st: StageId) => void;
    };
    let cpFum = buildAltCheckpoint();
    const fumStages: StageId[] = [];
    for (let guard = 0; guard < 20; guard++) {
      if (cpFum.stage_cursor === 'SCORE_PANEL' || cpFum.stage_cursor === 'DONE' || cpFum.stage_cursor === 'FAILED') {
        break;
      }
      currentSteppingStage = cpFum.stage_cursor;
      fumStages.push(currentSteppingStage);
      trFum._resetStepCounter();
      cpFum = await stepDebate(cpFum, trFum);
      trFum._flushStepCounter(currentSteppingStage);
    }
    const altCureIdx = fumStages.indexOf('ALT_CURE');
    const altFumIdx = fumStages.indexOf('ALT_FUM');
    const altRoleLogs = cpFum.enforcer_log.filter(l => l.seat === 'ergo');
    const allAltLogsTagged = altRoleLogs.length > 0 && altRoleLogs.every(l => l.seat_role === 'alternate');
    check(
      'WA-29',
      'Dedicated ALT_FUM step executes in its own checkpointed HTTP step right after ALT_CURE',
      altCureIdx >= 0 && altFumIdx === altCureIdx + 1,
      `fumStages=${fumStages.join(' -> ')}`,
    );
    check(
      'WA-30',
      'ASK 485 parity: alternate enforcer logs carry seat_role === "alternate"',
      allAltLogsTagged,
      `altLogs=${altRoleLogs.length} roles=${[...new Set(altRoleLogs.map(l => l.seat_role))].join(',')}`,
    );

    // 8c. W4 Resume Idempotency (duplicate stageAltAccept / stageAltJudge / stageAltCure execute 0 extra LLM calls)
    let idempCalls = 0;
    const trIdemp: OrchestratorTransports = {
      ...baseMock,
      llm: {
        async call(req: LlmCallRequest): Promise<LlmCallResponse> {
          idempCalls++;
          return {
            text: makeCleanAlternateVerdict(),
            raw: {},
            prompt_tokens: 80,
            completion_tokens: 40,
            cost_usd: 0.001,
            finish_reason: 'stop',
            model: req.api_model,
          };
        },
      },
    };
    const cpInit = buildAltCheckpoint();
    const afterAccept1 = await stageAltAccept(cpInit, trIdemp, 1);
    const callsAfterAccept1 = idempCalls;
    const afterAccept2 = await stageAltAccept(afterAccept1, trIdemp, 1);
    const afterJudge1 = await stageAltJudge(afterAccept2, trIdemp);
    const callsAfterJudge1 = idempCalls;
    const afterJudge2 = await stageAltJudge(afterJudge1, trIdemp);
    const callsAfterJudge2 = idempCalls;
    const afterCure1 = await stageAltCure(
      { ...afterJudge2, stage_cursor: 'ALT_CURE' },
      trIdemp,
    );
    const callsAfterCure1 = idempCalls;
    const afterCure2 = await stageAltCure(
      { ...afterCure1, stage_cursor: 'ALT_CURE' },
      trIdemp,
    );
    const callsAfterCure2 = idempCalls;
    check(
      'WA-31',
      'W4 resume idempotency: duplicate ALT_ACCEPT / ALT_JUDGE / ALT_CURE execute 0 extra paid LLM calls',
      idempCalls === callsAfterAccept1 + 1 &&
        callsAfterJudge1 === callsAfterJudge2 &&
        callsAfterCure1 === callsAfterCure2 &&
        afterJudge2.stage_cursor === 'ALT_CURE',
      `accept1=${callsAfterAccept1} judge1=${callsAfterJudge1} judge2=${callsAfterJudge2} cure1=${callsAfterCure1} cure2=${callsAfterCure2} next=${afterJudge2.stage_cursor}`,
    );

    // 8d. 04.0 NO REASONING FIELD & Rulings 382/383 isolation on all captured ALT_* requests
    const anyReasoning = capturedRequests.some(x => hasForbiddenReasoningKey(x.req));
    const anyDgLeak = capturedRequests.some(x =>
      x.req.messages.some(m => /\bDG-\d+\b|DRIFT GUARD|ARSENAL|Sight\s+\d+/i.test(String(m.content || ''))),
    );
    check(
      'WA-32',
      '04.0 NO REASONING FIELD: 0 reasoning/thinking keys across all captured ALT_* LLM requests',
      capturedRequests.length > 0 && !anyReasoning,
      `captured=${capturedRequests.length}`,
    );
    check(
      'WA-33',
      'Rulings 382/383 isolation: 0 DG-<n>/Sight/Arsenal leaks across all captured ALT_* prompts',
      capturedRequests.length > 0 && !anyDgLeak,
      `captured=${capturedRequests.length}`,
    );
  }

  // ---------------------------------------------------------------------------
  // 9. Reserve Fold-Back Consumption & ASK 608 Dynamic Backup Enforcer Exclusions
  // ---------------------------------------------------------------------------
  console.log('\n9. Unused Reserve Fold-Back & ASK 608 Dynamic Enforcer Exclusions');
  {
    const baseMock = createMockTransports();

    // 9a. Reserve already consumed by PANEL_RESERVE_SUB -> must NOT re-pick ergo; picks grok next
    const cpReserveUsed = buildAltCheckpoint({
      panel_judgments: [
        makeOutcome({ seat: 'ergo', fam: 'openrouter', api_model: 'amazon/ergo-1.0', role: 'reserve', removed: true, drv_uncured: 1 }),
        makeOutcome({ seat: 'sol', fam: 'openai', api_model: 'gpt-6.1-sol', removed: false, drv_uncured: 0 }),
        makeOutcome({ seat: 'chatgpt', fam: 'openai', api_model: 'gpt-6.1-terra', removed: false, drv_uncured: 0 }),
      ],
    });
    const resUsed = await stageAltAccept(cpReserveUsed, baseMock, 1);
    check(
      'WA-34',
      'Reserve already consumed in panel_judgments is NOT re-picked (picks grok next)',
      resUsed.active_alt_pass?.pool.map(p => p.seat).join(',') === 'grok',
      `pool=${resUsed.active_alt_pass?.pool.map(p => p.seat).join(',')}`,
    );

    // 9b. ASK 608: primary enforcer (sol62) AND dynamically promoted backup enforcer (grok in enforcer_seats_used) excluded
    const cpDynEnf1 = buildAltCheckpoint({
      seats: {
        ...buildAltCheckpoint().seats!,
        reserve: null,
        alternates: [
          makeSeat('sol62', 'openai', 'gpt-6.2-sol', 'openai'),
          makeSeat('grok', 'grok', 'grok-4.7', 'grok'),
          makeSeat('neon', 'gemini', 'gemini-4-neon', 'gemini'),
        ],
      },
      enforcer_seats_used: ['sol62', 'grok'],
    });
    const resDyn1 = await stageAltAccept(cpDynEnf1, baseMock, 1);
    check(
      'WA-35',
      'ASK 608: primary enforcer (sol62) & dynamic backup enforcer (grok via enforcer_seats_used) excluded -> picks neon',
      resDyn1.active_alt_pass?.pool.map(p => p.seat).join(',') === 'neon',
      `pool=${resDyn1.active_alt_pass?.pool.map(p => p.seat).join(',')}`,
    );

    // 9c. ASK 608: backup enforcer detected via call_costs enforcer stage ALSO excluded even if enforcer_seats_used is empty
    const cpDynEnf2 = buildAltCheckpoint({
      seats: {
        ...buildAltCheckpoint().seats!,
        reserve: null,
        alternates: [
          makeSeat('grok', 'grok', 'grok-4.7', 'grok'),
          makeSeat('neon', 'gemini', 'gemini-4-neon', 'gemini'),
        ],
      },
      enforcer_seats_used: [],
      call_costs: [
        {
          stage: 'ENFORCERS_BACKUP',
          seat: 'grok',
          model: 'grok-4.7',
          prompt_tokens: 100,
          completion_tokens: 20,
          cost_usd: 0.001,
        },
      ],
    });
    const resDyn2 = await stageAltAccept(cpDynEnf2, baseMock, 1);
    check(
      'WA-36',
      'ASK 608: backup enforcer recorded in call_costs (ENFORCERS_BACKUP) excluded -> picks neon',
      resDyn2.active_alt_pass?.pool.map(p => p.seat).join(',') === 'neon',
      `pool=${resDyn2.active_alt_pass?.pool.map(p => p.seat).join(',')}`,
    );

    // 9d. Debater family collision still excludes same-family alternate (meta spark challenger vs meta alt)
    const cpFamCol = buildAltCheckpoint({
      seats: {
        ...buildAltCheckpoint().seats!,
        reserve: makeSeat('spark_alt', 'meta', 'muse-spark-1.4', 'meta'),
        alternates: [makeSeat('neon', 'gemini', 'gemini-4-neon', 'gemini')],
      },
      posture_accepted: { spark_alt: true, neon: true },
    });
    const resFamCol = await stageAltAccept(cpFamCol, baseMock, 1);
    check(
      'WA-37',
      'Debater family collision excludes meta reserve candidate and falls through to neon',
      resFamCol.active_alt_pass?.pool.map(p => p.seat).join(',') === 'neon',
      `pool=${resFamCol.active_alt_pass?.pool.map(p => p.seat).join(',')}`,
    );

    // W1 N3: stageEarlyAlternate must NEVER pull cp.seats.reserve (ergo); picks cp.seats.alternates[0] (grok) ONLY
    const earlyAltSeatsCalled: string[] = [];
    const trEarlyAlt: OrchestratorTransports = {
      ...baseMock,
      db: {
        ...(baseMock.db || ({} as OrchestratorTransports['db'])),
        getEarlyAlternate: async () => null,
        recordEarlyAlternate: async () => ({ ok: true }),
      },
      llm: {
        async call(req: LlmCallRequest): Promise<LlmCallResponse> {
          earlyAltSeatsCalled.push(req.seat);
          return {
            text: makeCleanAlternateVerdict(),
            raw: {},
            prompt_tokens: 50,
            completion_tokens: 30,
            cost_usd: 0.001,
            finish_reason: 'stop',
            model: req.api_model,
          };
        },
      },
    };
    const cpEarly = buildAltCheckpoint({
      stage_cursor: 'EARLY_ALTERNATE',
      panel_judgments: [],
    });
    const afterEarly = await stageEarlyAlternate(cpEarly, trEarlyAlt);
    check(
      'WA-40',
      'W1 N3: stageEarlyAlternate keeps reserve (ergo) untouched and calls alternates[0] (grok) only',
      earlyAltSeatsCalled.length === 1 &&
        earlyAltSeatsCalled[0] === 'grok' &&
        afterEarly.early_alternate?.seat === 'grok',
      `called=${earlyAltSeatsCalled.join(',')} recorded=${afterEarly.early_alternate?.seat}`,
    );

    // W4 N1: stageAltJudge caps catch-retry timeout to <= 740s - elapsedMs and skips retry when elapsedMs >= 300s
    const retryTimeouts: Array<number | undefined> = [];
    let attemptNum = 0;
    const origDateNow = Date.now;
    let fakeNow = 1_700_000_000_000;
    Date.now = () => fakeNow;
    try {
      // Case A: elapsed 250_000ms (< 300s) -> retry runs with timeout_ms === Math.min(540_000, 740_000 - 250_000) = 490_000
      const trCapA: OrchestratorTransports = {
        ...baseMock,
        llm: {
          async call(req: LlmCallRequest): Promise<LlmCallResponse> {
            attemptNum++;
            retryTimeouts.push(req.timeout_ms);
            if (attemptNum === 1) {
              fakeNow += 250_000;
              throw new Error('transient upstream 503');
            }
            return {
              text: makeCleanAlternateVerdict(),
              raw: {},
              prompt_tokens: 50,
              completion_tokens: 30,
              cost_usd: 0.001,
              finish_reason: 'stop',
              model: req.api_model,
            };
          },
        },
      };
      const cpCapA = await stageAltAccept(buildAltCheckpoint(), baseMock, 1);
      await stageAltJudge(cpCapA, trCapA);

      // Case B: elapsed 310_000ms (>= 300s) -> catch-retry SKIPPED (throws after 1 call)
      let callsB = 0;
      let threwB = false;
      const trCapB: OrchestratorTransports = {
        ...baseMock,
        llm: {
          async call(_req: LlmCallRequest): Promise<LlmCallResponse> {
            callsB++;
            fakeNow += 310_000;
            throw new Error('transient slow timeout');
          },
        },
      };
      const cpCapB = await stageAltAccept(buildAltCheckpoint(), baseMock, 1);
      try {
        await stageAltJudge(cpCapB, trCapB);
      } catch {
        threwB = true;
      }
      check(
        'WA-41',
        'W4 N1: stageAltJudge caps catch-retry timeout (490000ms at 250s elapsed) and skips retry when elapsed >= 300s',
        retryTimeouts.length === 2 &&
          retryTimeouts[1] === 490_000 &&
          callsB === 1 &&
          threwB === true,
        `retryTimeouts=${JSON.stringify(retryTimeouts)} callsB=${callsB} threwB=${threwB}`,
      );
    } finally {
      Date.now = origDateNow;
    }

    // Blocking F1 static removal assertion across types.ts, runner.ts, stages_panel.ts
    const f1LeakFiles = ['orchestrator/types.ts', 'orchestrator/runner.ts', 'orchestrator/stages_panel.ts'].filter(rel =>
      /ALT_JUDGE_CONTRADICTION|stageAltJudgeContradiction/.test(fs.readFileSync(path.join(ENGINE_ROOT, rel), 'utf8')),
    );
    check(
      'WA-42',
      'Blocking F1 static check: zero ALT_JUDGE_CONTRADICTION / stageAltJudgeContradiction symbols remain in runtime',
      f1LeakFiles.length === 0,
      f1LeakFiles.length ? `found=${f1LeakFiles.join(',')}` : '0 remaining symbols',
    );
  }

  // ---------------------------------------------------------------------------
  // 10. Static File Hygiene Check (LF-only, zero em/en dashes, zero untracked inputs/ refs)
  // ---------------------------------------------------------------------------
  console.log('\n10. Wave A Static Hygiene & Fixture Integrity');
  {
    const waveAFiles = [
      path.join(ENGINE_ROOT, 'core/cure.ts'),
      path.join(ENGINE_ROOT, 'core/gate.ts'),
      path.join(ENGINE_ROOT, 'core/panel_pipeline.ts'),
      path.join(ENGINE_ROOT, 'core/contracts.ts'),
      path.join(ENGINE_ROOT, 'orchestrator/types.ts'),
      path.join(ENGINE_ROOT, 'orchestrator/stages_panel.ts'),
      path.join(ENGINE_ROOT, 'orchestrator/runner.ts'),
      path.join(ENGINE_ROOT, 'orchestrator/transports.ts'),
      path.join(FIXTURE_DIR, 'ts2_qwen4max_pkgeb7.json'),
      path.join(FIXTURE_DIR, 'ts3_qwen4max_pkgeb7.json'),
      path.join(FIXTURE_DIR, 'ts3_grok_fum_multiline.json'),
      path.join(FIXTURE_DIR, 'negative_controls.json'),
    ];
    const crViolations: string[] = [];
    for (const fp of waveAFiles) {
      const raw = fs.readFileSync(fp, 'utf8');
      if (raw.includes('\r')) crViolations.push(path.basename(fp));
    }
    check(
      'WA-38',
      'All 12 Wave A source + fixture files are LF-only (cr=0)',
      crViolations.length === 0,
      crViolations.length ? `crlf=${crViolations.join(',')}` : '12/12 LF-only',
    );

    const selfSrc = fs.readFileSync(fileURLToPath(import.meta.url), 'utf8');
    const hasEmEn = /[\u2013\u2014]/.test(selfSrc);
    const hasInputsPath = /\binputs\/run_/.test(selfSrc);
    check(
      'WA-39',
      'phase8_wave_a_evictions.test.ts has zero em/en dashes and zero untracked inputs/ paths',
      !hasEmEn && !hasInputsPath,
      `emEn=${hasEmEn} inputsPath=${hasInputsPath}`,
    );
  }

  console.log(`\nSUMMARY: ${passed} passed, ${failed} failed (total ${passed + failed})`);
  if (failed > 0) {
    process.exit(1);
  }
}

main().catch(err => {
  console.error('FATAL:', err);
  process.exit(1);
});
