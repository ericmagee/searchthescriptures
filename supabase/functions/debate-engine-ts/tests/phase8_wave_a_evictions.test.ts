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
  runAlternateMerge,
  runCureEvaluate,
  runLateGateEvaluate,
  runRereadAndGate,
} from '../core/panel_pipeline.ts';
import type { SendBackItemSpec } from '../core/sendback.ts';
import { POSTURE_HEADS, POSTURE_LINE } from '../prompts/intake_prompts.ts';
import { stageResolveSeats } from '../orchestrator/stages_intake.ts';
import { createInitialCheckpoint, stepDebate } from '../orchestrator/runner.ts';
import {
  stageAltAccept,
  stageAltCure,
  stageAltEnforce,
  stageAltFinalize,
  stageAltFum,
  stageAltJudge,
  stageAltLateGate,
  stageAltRereadGate,
  stageAltSendback,
  stageEarlyAlternate,
  stagePanelJudging,
} from '../orchestrator/stages_panel.ts';
import {
  DEFAULT_PROVIDER_URLS,
  createLiveDbTransport,
  createLiveTransportsFromEnv,
  createMockTransports,
  extractCallCostEntry,
  formatUnsupportedSeatReason,
  mapProviderToFamily,
} from '../orchestrator/transports.ts';
import {
  resolveCallCostUsd,
  runFailureSalvage,
  stagePersistAndDrive,
} from '../orchestrator/stages_persist.ts';
import {
  sanitizeProviderRequest,
  stripDirectModelPrefix,
} from '../schemas/provider_adapter.ts';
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
    'ROUND TALLY',
    'P1 (D1 vs C1): SPLIT -- LAYERS: [L1][L2][L3][L4] -- BASIS: Collision graded STANDS.',
    'TALLY TOTAL: DEFENDER 0 | CHALLENGER 0 | SPLIT 1',
    'FINAL: DEFENDER',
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
  check('WA-01', 'SERVICE_VERSION >= 0.14.0 (0.15.0)', /^0\.(?:1[4-9]|[2-9]\d+)\.\d+$/.test(SERVICE_VERSION), `got=${SERVICE_VERSION}`);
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
    const waBugBKjv = new Map<string, string>([
      ['romans 1:3', 'Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;'],
      ['acts 2:30', 'Therefore being a prophet, and knowing that God had sworn with an oath to him, that of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne;'],
    ]);
    const waBugBWhy =
      '[L1] Romans 1:3 "made of the seed of David according to the flesh" | [L3] Acts 2:30 "of the fruit of his loins, according to the flesh" | [L4] "seed of David" and "fruit of his loins" ground the restated line cleanly.';
    // Rewrite introduces NEW TRIAL K-K (reason >=3 words with no verse/round/link/layer/grounding word)
    const sbReplyTrial =
      `SENDBACK: S1 || CHANGE TO: KEYSTONE: D1 -- STANDS -- the overall thesis remains fully intact today || ${waBugBWhy}`;
    const rTrial = runRereadAndGate(
      makeOutcome({ raw_text: tBefore }),
      [sbItemTrial],
      sbReplyTrial,
      null,
      [],
      'ODV1-bug-b-trial',
      'panel',
      {
        rounds: {
          CR1: 'Romans 1:3 "made of the seed of David according to the flesh" and Acts 2:30 "of the fruit of his loins, according to the flesh".',
        },
        kjvMap: waBugBKjv,
      },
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

    // Negative control: NEW LIVE HARD K-RECHK (K-SC ungrounded KEYSTONE BROKEN with k=0) MUST still enter gate_items and evict
    const tBeforeLive = [
      'CONCEDED LINKS: 0',
      'DEFENSE STANDING: SELF-SUPPORTED',
      'KEYSTONE: D1 -- STANDS -- [L1] Romans 1:3',
      'VERDICT: HELD',
    ].join('\n');
    const sbItemLive: SendBackItemSpec = {
      sid: 'S1',
      rule: 'E-ANS',
      item: 'KEYSTONE',
      why: 'Verify keystone line.',
      line: 'KEYSTONE: D1 -- STANDS -- [L1] Romans 1:3',
    };
    const sbReplyLive =
      `SENDBACK: S1 || CHANGE TO: KEYSTONE: D1 -- BROKEN -- D1 counted unexhibited with no broken collision. || ${waBugBWhy}`;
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
          CR1: 'Romans 1:3 "made of the seed of David according to the flesh" and Acts 2:30 "of the fruit of his loins, according to the flesh".',
          DR2: 'UNSUPPORTED-L4 PREMISES:\n1. LINK 1: A\n2. LINK 2: B\n3. LINK 3: C\n4. LINK 4: D',
        },
        kjvMap: waBugBKjv,
      },
    );
    const liveRechkGate = rLive.gate_items.find(
      g => g.src === 'E-RECHK' && g.live === true && /K-SC|K-G[678]/.test(String(g.key || '')),
    );
    check(
      'WA-07',
      'BUG-B negative control: NEW LIVE HARD K-RECHK (K-SC) still enters gate_items (live=true) and evicts when uncured',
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
      'GATE: G1 || CHANGE TO: ANSWER CHECK: Luke 1:34 -- [CR4] -- MEANS: "Mary knows not a man" -- ANSWER: "Joseph is named" -- MEETS -- [L1] Luke 1:34 "seeing I know not a man" | [L2] ginosko (G1097) | [L3] Luke 2:48 "thy father and I have sought thee sorrowing" | [L4] "know not a man" (G1097) and "thy father and I" show the answer engages the verb. || corrected grading';
    const rCured = runRereadAndGate(
      makeOutcome({ raw_text: tOrig }),
      [sbItem],
      sbReplySilent,
      gateReplyCures,
      [],
      'ODV1-bug-c-cured',
      'panel',
      {
        rounds: {
          CR4: 'Luke 1:34 "seeing I know not a man" ginosko (G1097) and Luke 2:48 "thy father and I have sought thee sorrowing".',
        },
        kjvMap: new Map<string, string>([
          ['luke 1:34', 'Then said Mary unto the angel, How shall this be, seeing I know not a man?'],
          ['luke 2:48', 'And when they saw him, they were amazed: and his mother said unto him, Son, why hast thou thus dealt with us? behold, thy father and I have sought thee sorrowing.'],
        ]),
      },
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
    const wa4lWhy =
      ' [L1] Isaiah 28:10 "precept must be upon precept" | [L2] tsav (H6673) | [L3] Malachi 3:6 "For I am the LORD, I change not" | [L4] "precept upon precept" (H6673) and "I change not" uphold the revised line.';
    const wa4lKjv = new Map<string, string>([
      ['isaiah 28:10', 'For precept must be upon precept, precept upon precept; line upon line, line upon line; here a little, and there a little:'],
      ['malachi 3:6', 'For I am the LORD, I change not; therefore ye sons of Jacob are not consumed.'],
    ]);
    // Primary Gate CHANGE TO introduces a brand-new post-Gate E-B7 on Luke 1:27 (MEETS)
    const primaryGateReply =
      `GATE: G1 || CHANGE TO: CONCEDED LINKS: 1 -- Premise 1: UNEXHIBITED (Luke 1:27 pressed and unanswered). || changed to Luke 1:27.${wa4lWhy}`;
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
        kjvMap: wa4lKjv,
        rounds: {
          DR2: 'UNSUPPORTED-L4 PREMISES:\n1. LINK 1: Joseph knew Mary.\nPRESSED WITH:\nLuke 1:27 "To a virgin espoused"\nMatthew 1:25 "knew her not till"\nIsaiah 28:10 "precept must be upon precept" tsav (H6673)\nMalachi 3:6 "For I am the LORD, I change not"',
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
      `GATE: G1 || CHANGE TO: CONCEDED LINKS: 1 -- Premise 1: UNEXHIBITED (Matthew 1:25 pressed and unanswered; Luke 1:27 is answered and is no part of this count). || removed met Luke 1:27.${wa4lWhy}`;
    const rLateCured = runLateGateEvaluate(
      rPrim.outcome,
      rPrim.late_gate_items,
      lateReplyCures,
      [],
      'ODV1-bug-e-late-ok',
      'panel',
      {
        DR2: 'UNSUPPORTED-L4 PREMISES:\n1. LINK 1: Joseph knew Mary.\nPRESSED WITH:\nLuke 1:27 "To a virgin espoused"\nMatthew 1:25 "knew her not till"\nIsaiah 28:10 "precept must be upon precept" tsav (H6673)\nMalachi 3:6 "For I am the LORD, I change not"',
      },
      wa4lKjv,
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
        DR2: 'UNSUPPORTED-L4 PREMISES:\n1. LINK 1: Joseph knew Mary.\nPRESSED WITH:\nLuke 1:27 "To a virgin espoused"\nMatthew 1:25 "knew her not till"\nIsaiah 28:10 "precept must be upon precept" tsav (H6673)\nMalachi 3:6 "For I am the LORD, I change not"',
      },
      wa4lKjv,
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
        DR2: 'UNSUPPORTED-L4 PREMISES:\n1. LINK 1: Joseph knew Mary.\nPRESSED WITH:\nLuke 1:27 "To a virgin espoused"\nMatthew 1:25 "knew her not till"\nIsaiah 28:10 "precept must be upon precept" tsav (H6673)\nMalachi 3:6 "For I am the LORD, I change not"',
      },
      wa4lKjv,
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
        DR2: 'UNSUPPORTED-L4 PREMISES:\n1. LINK 1: Joseph knew Mary.\nPRESSED WITH:\nLuke 1:27 "To a virgin espoused"\nMatthew 1:25 "knew her not till"\nIsaiah 28:10 "precept must be upon precept" tsav (H6673)\nMalachi 3:6 "For I am the LORD, I change not"',
      },
      wa4lKjv,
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

    const wa5Why =
      ' [L1] Isaiah 28:10 "precept must be upon precept" | [L2] tsav (H6673) | [L3] Malachi 3:6 "For I am the LORD, I change not" | [L4] "precept upon precept" (H6673) and "I change not" uphold the revised line.';
    const wa5Kjv = new Map<string, string>([
      ['isaiah 28:10', 'For precept must be upon precept, precept upon precept; line upon line, line upon line; here a little, and there a little:'],
      ['malachi 3:6', 'For I am the LORD, I change not; therefore ye sons of Jacob are not consumed.'],
      ['luke 1:34', 'Then said Mary unto the angel, How shall this be, seeing I know not a man?'],
      ['luke 1:35', 'And the angel answered and said unto her, The Holy Ghost shall come upon thee, and the power of the Highest shall overshadow thee: therefore also that holy thing which shall be born of thee shall be called the Son of God.'],
    ]);
    const addWa5Why = (reply: string): string =>
      reply
        .split('\n')
        .map(ln => {
          if (!/^GATE:\s*G\d+\s*\|\|\s*CHANGE TO:/i.test(ln)) return ln;
          const shortened = ln.replace(
            /--\s*DECIDES\s*\[L4\]\s*:\s*"[^"]+"/gi,
            '-- DECIDES [L4]: "Luke 1:34-35 places conception after the angel message, so the link breaks."',
          );
          return `${shortened} |${wa5Why}`;
        })
        .join('\n');

    const ts2Eval = gateEvaluateReply(
      restorePreGateLines(ts2Fix.raw_text_post_sendback, ts2Fix.gate_items),
      ts2Fix.gate_items,
      addWa5Why(ts2Fix.gate_reply),
      {},
      [],
      wa5Kjv,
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
      addWa5Why(ts3Fix.gate_reply),
      {},
      [],
      wa5Kjv,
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
      addWa5Why(negNoMiss.gate_reply),
      {},
      [],
      wa5Kjv,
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
      `GATE: G1 || CHANGE TO: CHALLENGER CONCEDED LINKS: 1 -- Premise 4 (LINK 4, C4): UNEXHIBITED (Malachi 3:6 unanswered; Acts 1:8 is answered and is no part of this count). || kept on Malachi 3:6.${wa5Why}`;
    const phantomChk = b7HasRemainingMissesPress(negNoMiss.raw_text_all_meets_for_p4, 'CHALLENGER', ['malachi 3:6']);
    const phantomEval = gateEvaluateReply(
      negNoMiss.raw_text_all_meets_for_p4,
      [alignedGateItem],
      phantomReply,
      {},
      [],
      wa5Kjv,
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
      `GATE: G1 || CHANGE TO: CHALLENGER CONCEDED LINKS: 1 -- Premise 4 (LINK 4, C4): UNEXHIBITED (John 3:6 unanswered; Acts 1:8 is answered and is no part of this count). || kept.${wa5Why}`,
      {},
      [],
      wa5Kjv,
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
            seat: 'bogus_seat',
            provider: 'bogus_vendor',
            api_model: 'bogus/model-1',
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
    const reason = formatUnsupportedSeatReason('bogus_seat', catalog);
    check(
      'WA-25',
      'WALL-14621 N2: readActiveModels skips unsupported provider and formatUnsupportedSeatReason surfaces unsupported vendor reason',
      catalog.some(m => m.seat === 'sol') &&
        !catalog.some(m => m.seat === 'bogus_seat') &&
        Boolean(reason && /bogus_seat/i.test(reason) && /bogus_vendor/i.test(reason) && /unsupported/i.test(reason)),
      `reason=${reason}`,
    );

    let resolveErr = '';
    try {
      const cpBogus = createInitialCheckpoint({
        topic: 'Test topic',
        defender: { engine: 'bogus_seat', profile: 'oracle' },
        challenger: { engine: 'sol', profile: 'plain' },
      });
      stageResolveSeats({
        ...cpBogus,
        stage_cursor: 'RESOLVE_SEATS',
        model_catalog: catalog,
        judge_order: ['sol'],
      });
    } catch (e) {
      resolveErr = e instanceof Error ? e.message : String(e);
    }
    check(
      'WA-25b',
      'WALL-14621 N2: stageResolveSeats fails closed with explicit unsupported-provider reason',
      /Resolve refused/i.test(resolveErr) && /bogus_seat/i.test(resolveErr) && /bogus_vendor/i.test(resolveErr) && /unsupported/i.test(resolveErr),
      `err=${resolveErr}`,
    );

    // W4 N6 / W1 N5: zero cross-catalog leak (WeakMap only, no LAST_SKIPPED_UNSUPPORTED fallback)
    const leakClone = formatUnsupportedSeatReason('bogus_seat', [...catalog]);
    const leakEmpty = formatUnsupportedSeatReason('bogus_seat', []);
    const leakNull = formatUnsupportedSeatReason('bogus_seat', null);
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
            if (req.stage.includes('_OVERSIGHT')) {
              const allText = req.messages.map(m => String(m.content || '')).join('\n');
              const ids = [...new Set([...allText.matchAll(/REPLY LINE DUE FOR THIS ITEM:\s*(O\d+\.\d+)/g)].map(m => m[1]))];
              text = (ids.length ? ids : ['O1.1'])
                .map(
                  id =>
                    `OVERSIGHT: ${id} -- APPROVE -- [L1] Romans 1:3 "made of the seed of David according to the flesh" | [L3] 2 Samuel 7:12 "I will set up thy seed after thee, which shall proceed out of thy bowels" | [L4] "seed of David" and "proceed out of thy bowels" confirm this Cure line.`,
                )
                .join('\n');
            } else if (req.stage.endsWith('_GROUND')) {
              const allText = req.messages.map(m => String(m.content || '')).join('\n');
              const ids = [...new Set([...allText.matchAll(/\b(S\d+\.\d+)\b/g)].map(m => m[1]))];
              text = (ids.length ? ids : ['S1.1'])
                .map(
                  id =>
                    `ENFORCER: ${id} -- DISAGREE -- RIGHT: UNDERDETERMINED -- [L1] Romans 1:3 "made of the seed of David according to the flesh" | [L3] 2 Samuel 7:12 "I will set up thy seed after thee, which shall proceed out of thy bowels" | [L4] "seed of David" and "proceed out of thy bowels" require sending this Cure line back.`,
                )
                .join('\n');
            } else if (currentSteppingStage === 'ALT_CURE') {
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
    let cpFum = buildAltCheckpoint({
      rounds: {
        CR1: 'D1: Romans 1:3 "made of the seed of David according to the flesh" and 2 Samuel 7:12 "I will set up thy seed after thee, which shall proceed out of thy bowels".',
        DR1: 'C1: Luke 1:27 states Mary was a virgin espoused to Joseph.',
        CR2: 'D1 stands on Romans 1:3 and 2 Samuel 7:12.',
        DR2: 'UNSUPPORTED-L4 PREMISES:\n1. LINK 1: Joseph knew Mary.',
        CR3: 'CHALLENGER UNSUPPORTED-L4 PREMISES:\n1. LINK 1: No human father was involved.',
        DR3: 'Answers on Luke 1:27.',
        CR4: 'I keep D1 as declared.',
        DR4: 'Closing statement.',
      },
      verse_sheets: {
        CR1: [
          { book: 'Romans', chapter: 1, verse: 3, text: 'Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;' },
          { book: '2 Samuel', chapter: 7, verse: 12, text: 'And when thy days be fulfilled, and thou shalt sleep with thy fathers, I will set up thy seed after thee, which shall proceed out of thy bowels, and I will establish his kingdom.' },
        ],
      },
    });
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

      // Case B: elapsed 310_000ms (>= 300s) -> catch-retry SKIPPED and fail-soft seat removal to ALT_FINALIZE (v0.13.1)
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
      let outCapB: DebateCheckpoint | null = null;
      try {
        outCapB = await stageAltJudge(cpCapB, trCapB);
      } catch {
        threwB = true;
      }
      const capBOutcome = outCapB?.active_alt_pass?.outcomes?.[0];
      check(
        'WA-41',
        'W4 N1 + v0.13.1: stageAltJudge caps catch-retry timeout (490000ms at 250s) and skips retry + fail-soft removes at >= 300s',
        retryTimeouts.length === 2 &&
          retryTimeouts[1] === 490_000 &&
          callsB === 1 &&
          threwB === false &&
          outCapB?.stage_cursor === 'ALT_FINALIZE' &&
          capBOutcome?.removed === true &&
          capBOutcome?.parse_failed === true &&
          /^ALT_JUDGE_PROVIDER_ERROR:/.test(String(capBOutcome?.removed_reason || '')),
        `retryTimeouts=${JSON.stringify(retryTimeouts)} callsB=${callsB} threwB=${threwB} cursor=${outCapB?.stage_cursor} reason=${capBOutcome?.removed_reason}`,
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
  // 9b. v0.13.1 Fail-Soft Alternate Provider Timeout / Transport Error Recovery
  // ---------------------------------------------------------------------------
  console.log('\n9b. v0.13.1 Fail-Soft ALT_* Provider Timeout / Transport Error Recovery & W4 N1/N7');
  {
    const baseMock = createMockTransports();
    const origDateNow = Date.now;
    const origLog = console.log;

    // WA-43: Exact Run 4 Scenario -- Pass 2 glm54 540s timeout -> fail-soft removal -> ALT_FINALIZE -> ALTERNATE_PASS_3 -> seats neon
    {
      let fakeNow = 1_710_000_000_000;
      const capturedLogs: string[] = [];
      let glm54Calls = 0;
      let neonCalls = 0;
      Date.now = () => fakeNow;
      console.log = (...args: unknown[]) => {
        capturedLogs.push(args.map(String).join(' '));
      };
      try {
        const cpPass2 = buildAltCheckpoint({
          stage_cursor: 'ALTERNATE_PASS_2',
          seats: {
            ...buildAltCheckpoint().seats!,
            reserve: null,
            alternates: [
              makeSeat('ergo', 'openrouter', 'amazon/ergo-1.0', 'amazon'),
              makeSeat('glm54', 'openrouter', 'z-ai/glm-5.4', 'z-ai'),
              makeSeat('neon', 'gemini', 'gemini-4-neon', 'gemini'),
            ],
          },
          posture_accepted: { ergo: true, glm54: true, neon: true },
          alt1_judgments: [
            makeOutcome({
              seat: 'ergo',
              fam: 'openrouter',
              api_model: 'amazon/ergo-1.0',
              role: 'alternate',
              removed: true,
              drv_uncured: 1,
              removed_reason: 'gate uncured',
            }),
          ],
        });
        const trRun4: OrchestratorTransports = {
          ...baseMock,
          llm: {
            async call(req: LlmCallRequest): Promise<LlmCallResponse> {
              if (req.seat === 'glm54') {
                glm54Calls++;
                fakeNow += 540_000;
                throw new Error('Provider openrouter/z-ai/glm-5.4 timed out after 540000ms (This operation was aborted)');
              }
              if (req.seat === 'neon') {
                neonCalls++;
                return {
                  text: makeCleanAlternateVerdict(),
                  raw: {},
                  prompt_tokens: 120,
                  completion_tokens: 80,
                  cost_usd: 0.002,
                  finish_reason: 'stop',
                  model: req.model,
                };
              }
              return {
                text: 'ENFORCER: P1.1 -- AGREE -- clean',
                raw: {},
                prompt_tokens: 40,
                completion_tokens: 10,
                cost_usd: 0.0005,
                finish_reason: 'stop',
                model: req.model,
              };
            },
          },
        };
        let cur = cpPass2;
        const trace: StageId[] = [];
        for (let i = 0; i < 20; i++) {
          if (cur.stage_cursor === 'SCORE_PANEL' || cur.stage_cursor === 'DONE' || cur.stage_cursor === 'FAILED') {
            break;
          }
          trace.push(cur.stage_cursor);
          cur = await stepDebate(cur, trRun4);
        }
        const glmOut = cur.alt2_judgments.find(j => j.seat === 'glm54');
        const neonOut = (cur.alt3_judgments || []).find(j => j.seat === 'neon');
        const loggedErr = capturedLogs.some(
          l => l.includes('stage=ALTERNATE_PASS_2') && l.includes('seat=glm54') && l.includes('ok=false'),
        );
        console.log = origLog;
        check(
          'WA-43',
          'v0.13.1 Run 4 scenario: Pass 2 glm54 540s timeout -> fail-soft removed -> ALT_FINALIZE -> ALTERNATE_PASS_3 seats neon',
          cur.stage_cursor === 'SCORE_PANEL' &&
            cur.error === null &&
            glm54Calls === 1 &&
            neonCalls >= 1 &&
            glmOut?.removed === true &&
            glmOut?.parse_failed === true &&
            glmOut?.failed_stage === 'ALT_JUDGE' &&
            /^ALT_JUDGE_PROVIDER_ERROR:/.test(String(glmOut?.removed_reason || '')) &&
            loggedErr &&
            neonOut?.removed === false &&
            trace.includes('ALT_FINALIZE') &&
            trace.includes('ALTERNATE_PASS_3'),
          `cursor=${cur.stage_cursor} glmCalls=${glm54Calls} neonCalls=${neonCalls} trace=${trace.join('->')} glmReason=${glmOut?.removed_reason}`,
        );
      } finally {
        Date.now = origDateNow;
        console.log = origLog;
      }
    }

    // WA-44: ALT_JUDGE catch-retry failure + Attempt 1 empty-retry partial call_cost preservation
    {
      let fakeNow = 1_710_100_000_000;
      let calls = 0;
      const timeoutsSeen: Array<number | undefined> = [];
      Date.now = () => fakeNow;
      try {
        const trRetryFail: OrchestratorTransports = {
          ...baseMock,
          llm: {
            async call(req: LlmCallRequest): Promise<LlmCallResponse> {
              calls++;
              timeoutsSeen.push(req.timeout_ms);
              if (calls === 1) {
                fakeNow += 50_000;
                return {
                  text: '',
                  raw: { choices: [{ message: { content: '' }, finish_reason: 'stop' }] },
                  prompt_tokens: 999,
                  completion_tokens: 0,
                  cost_usd: 0.0123,
                  finish_reason: 'stop',
                  model: req.model,
                };
              }
              if (calls === 2) {
                fakeNow += 70_000;
                throw new Error('HTTP 503 empty retry failed');
              }
              fakeNow += 80_000;
              throw new Error('HTTP 502 catch retry failed');
            },
          },
        };
        const cpAcc = await stageAltAccept(buildAltCheckpoint(), baseMock, 1);
        const afterJ = await stageAltJudge(cpAcc, trRetryFail);
        const out0 = afterJ.active_alt_pass?.outcomes?.[0];
        const preservedCost = afterJ.call_costs.some(c => c.seat === 'ergo' && c.prompt_tokens === 999);
        check(
          'WA-44',
          'v0.13.1 ALT_JUDGE retry failure -> fail-soft seat removal to ALT_FINALIZE with Attempt 1 call_cost preserved',
          calls === 3 &&
            afterJ.stage_cursor === 'ALT_FINALIZE' &&
            out0?.removed === true &&
            out0?.parse_failed === true &&
            out0?.failed_stage === 'ALT_JUDGE' &&
            /^ALT_JUDGE_PROVIDER_ERROR: retry failed:/.test(String(out0?.removed_reason || '')) &&
            preservedCost &&
            timeoutsSeen[2] === 540_000,
          `calls=${calls} cursor=${afterJ.stage_cursor} costPreserved=${preservedCost} reason=${out0?.removed_reason} timeouts=${JSON.stringify(timeoutsSeen)}`,
        );
      } finally {
        Date.now = origDateNow;
      }
    }

    // WA-45: W4 N1 stepStartMs suppresses stacked empty retry after slow catch-retry AND after slow lazy posture in PANEL_JUDGING
    {
      let fakeNow = 1_710_200_000_000;
      Date.now = () => fakeNow;
      try {
        // Part A: ALT_JUDGE Attempt 1 throws at 250s -> catch-retry returns empty after 60s (total 310s >= 300s) -> NO 3rd empty retry!
        let altCalls = 0;
        const trStepA: OrchestratorTransports = {
          ...baseMock,
          llm: {
            async call(req: LlmCallRequest): Promise<LlmCallResponse> {
              altCalls++;
              if (altCalls === 1) {
                fakeNow += 250_000;
                throw new Error('HTTP 502 upstream');
              }
              fakeNow += 60_000;
              return {
                text: '',
                raw: { choices: [{ message: { content: '' }, finish_reason: 'stop' }] },
                prompt_tokens: 100,
                completion_tokens: 0,
                cost_usd: 0.001,
                finish_reason: 'stop',
                model: req.model,
              };
            },
          },
        };
        const cpStepA = await stageAltAccept(buildAltCheckpoint(), baseMock, 1);
        const resStepA = await stageAltJudge(cpStepA, trStepA);

        // Part B: PANEL_JUDGING lazy posture takes 220s (accepted!) + judge Attempt 1 returns empty after 90s (total 310s >= 300s) -> NO empty retry!
        let pjJudgeCalls = 0;
        let pjEmptyRetryCalled = false;
        const validPostureReply =
          POSTURE_HEADS.map((h, i) => `**${h}**\nI commit to rule ${i + 1} strictly on the record.`).join('\n\n') +
          `\n\n${POSTURE_LINE}`;
        const cpPanelBase = buildAltCheckpoint({
          flags: { ...buildAltCheckpoint().flags, lazy_accept: true },
          posture_accepted: { sol: true, chatgpt: true },
          posture_exchanges: {
            sol: { seat: 'sol', status: 'ACCEPT', placed: true, first_reply: 'I ACCEPT', exchange: [] },
            chatgpt: { seat: 'chatgpt', status: 'ACCEPT', placed: true, first_reply: 'I ACCEPT', exchange: [] },
          },
          panel_prompts: [
            { seat: 'qwen4max', fam: 'qwen', api_model: 'qwen4-max', messages: [{ role: 'user', content: 'judge' }] },
            { seat: 'sol', fam: 'openai', api_model: 'gpt-6.1-sol', messages: [{ role: 'user', content: 'judge' }] },
            { seat: 'chatgpt', fam: 'openai', api_model: 'gpt-6.1-terra', messages: [{ role: 'user', content: 'judge' }] },
          ],
        });
        const trStepB: OrchestratorTransports = {
          ...baseMock,
          llm: {
            async call(req: LlmCallRequest): Promise<LlmCallResponse> {
              if (req.stage === 'ACCEPT_POSTURE') {
                fakeNow += 220_000;
                return {
                  text: validPostureReply,
                  raw: {},
                  prompt_tokens: 50,
                  completion_tokens: 50,
                  cost_usd: 0.001,
                  finish_reason: 'stop',
                  model: req.model,
                };
              }
              if (req.seat === 'qwen4max' && req.stage === 'PANEL_JUDGING_EMPTY_RETRY') {
                pjEmptyRetryCalled = true;
                pjJudgeCalls++;
              } else if (req.seat === 'qwen4max' && req.stage === 'PANEL_JUDGING') {
                pjJudgeCalls++;
                fakeNow += 90_000;
                return {
                  text: '',
                  raw: { choices: [{ message: { content: '' }, finish_reason: 'stop' }] },
                  prompt_tokens: 100,
                  completion_tokens: 0,
                  cost_usd: 0.001,
                  finish_reason: 'stop',
                  model: req.model,
                };
              }
              return {
                text: makeCleanAlternateVerdict(),
                raw: {},
                prompt_tokens: 100,
                completion_tokens: 50,
                cost_usd: 0.001,
                finish_reason: 'stop',
                model: req.model,
              };
            },
          },
        };
        const resStepB = await stagePanelJudging(cpPanelBase, trStepB);
        check(
          'WA-45',
          'W4 N1 stepStartMs suppresses stacked empty retry in ALT_JUDGE catch-retry AND post-lazy-posture PANEL_JUDGING',
          altCalls === 2 &&
            resStepA.stage_cursor === 'ALT_FINALIZE' &&
            resStepB.posture_accepted.qwen4max === true &&
            pjJudgeCalls === 1 &&
            pjEmptyRetryCalled === false &&
            resStepB.stage_cursor === 'PANEL_RESERVE_SUB',
          `altCalls=${altCalls} altCursor=${resStepA.stage_cursor} postureOk=${resStepB.posture_accepted.qwen4max} pjJudgeCalls=${pjJudgeCalls} emptyRetry=${pjEmptyRetryCalled} pjCursor=${resStepB.stage_cursor}`,
        );
      } finally {
        Date.now = origDateNow;
      }
    }

    // WA-46: W4 N7 + 2-seat alternate pass partial failure (ergo succeeds, glm54 times out -> ergo cures & seats, glm54 skipped & removed, advances to ALTERNATE_PASS_2)
    {
      let fakeNow = 1_710_300_000_000;
      const cureSeatsCalled: string[] = [];
      Date.now = () => fakeNow;
      try {
        const cpTwoRemoved = buildAltCheckpoint({
          panel_judgments: [
            makeOutcome({ seat: 'qwen4max', fam: 'qwen', api_model: 'qwen4-max', removed: true, drv_uncured: 1 }),
            makeOutcome({ seat: 'sol', fam: 'openai', api_model: 'gpt-6.1-sol', removed: true, drv_uncured: 1 }),
            makeOutcome({ seat: 'chatgpt', fam: 'openai', api_model: 'gpt-6.1-terra', removed: false, drv_uncured: 0 }),
          ],
          seats: {
            ...buildAltCheckpoint().seats!,
            reserve: makeSeat('ergo', 'openrouter', 'amazon/ergo-1.0', 'amazon'),
            alternates: [
              makeSeat('glm54', 'openrouter', 'z-ai/glm-5.4', 'z-ai'),
              makeSeat('neon', 'gemini', 'gemini-4-neon', 'gemini'),
            ],
          },
          posture_accepted: { ergo: true, glm54: true, neon: true },
        });
        const trTwo: OrchestratorTransports = {
          ...baseMock,
          llm: {
            async call(req: LlmCallRequest): Promise<LlmCallResponse> {
              if (req.stage.includes('_CURE')) cureSeatsCalled.push(req.seat);
              if (req.seat === 'glm54') {
                fakeNow += 540_000;
                throw new Error('Provider openrouter/z-ai/glm-5.4 timed out after 540000ms');
              }
              if (req.seat === 'ergo' || req.seat === 'neon') {
                return {
                  text: makeCleanAlternateVerdict(),
                  raw: {},
                  prompt_tokens: 100,
                  completion_tokens: 50,
                  cost_usd: 0.001,
                  finish_reason: 'stop',
                  model: req.model,
                };
              }
              return {
                text: 'ENFORCER: P1.1 -- AGREE -- clean',
                raw: {},
                prompt_tokens: 40,
                completion_tokens: 10,
                cost_usd: 0.0005,
                finish_reason: 'stop',
                model: req.model,
              };
            },
          },
        };
        const afterAcc = await stageAltAccept(cpTwoRemoved, trTwo, 1);
        const afterJ = await stageAltJudge(afterAcc, trTwo);
        let cur = afterJ;
        for (let i = 0; i < 10 && cur.active_alt_pass != null; i++) {
          cur = await stepDebate(cur, trTwo);
        }
        const ergoRes = cur.alt1_judgments.find(j => j.seat === 'ergo');
        const glmRes = cur.alt1_judgments.find(j => j.seat === 'glm54');
        check(
          'WA-46',
          'W4 N7 + 2-seat ALT_JUDGE partial timeout: ergo proceeds to ALT_CURE & seats, glm54 removed with 0 Cure calls, advances to ALTERNATE_PASS_2',
          afterJ.stage_cursor === 'ALT_CURE' &&
            ergoRes?.removed === false &&
            glmRes?.removed === true &&
            glmRes?.parse_failed === true &&
            glmRes?.failed_stage === 'ALT_JUDGE' &&
            !cureSeatsCalled.includes('glm54') &&
            cur.stage_cursor === 'ALTERNATE_PASS_2',
          `afterJ=${afterJ.stage_cursor} ergoRemoved=${ergoRes?.removed} glmRemoved=${glmRes?.removed} nextCursor=${cur.stage_cursor}`,
        );
      } finally {
        Date.now = origDateNow;
      }
    }

    // WA-47: ALT_CURE and ALT_FUM provider timeouts fail soft per seat -> ALT_FINALIZE (preserving Cure 1 logs)
    {
      const trThrow: OrchestratorTransports = {
        ...baseMock,
        llm: {
          async call(): Promise<LlmCallResponse> {
            throw new Error('Provider cure/fum timed out after 540000ms');
          },
        },
      };
      const baseAlt = await stageAltAccept(buildAltCheckpoint(), baseMock, 1);
      const outcomeWithLiveDrv = makeOutcome({
        seat: 'ergo',
        fam: 'openrouter',
        api_model: 'amazon/ergo-1.0',
        role: 'alternate',
        removed: false,
        drv_items: [{ rule: 'K-F', link: 'D4 vs C4', line: 'D4 vs C4: DEFENDER LINK BROKEN', why: 'missing witness', status: 'UNCURED', live: true, four_layer_ok: true }],
        drv_uncured: 1,
      });
      const cpCureIn: DebateCheckpoint = {
        ...baseAlt,
        stage_cursor: 'ALT_CURE',
        active_alt_pass: {
          ...baseAlt.active_alt_pass!,
          outcomes: [outcomeWithLiveDrv],
          completed_sub_stages: ['ALT_ACCEPT', 'ALT_JUDGE'],
        },
      };
      const afterCureErr = await stageAltCure(cpCureIn, trThrow);
      const cureOut = afterCureErr.active_alt_pass?.outcomes?.[0];

      const cpFumIn: DebateCheckpoint = {
        ...baseAlt,
        stage_cursor: 'ALT_FUM',
        active_alt_pass: {
          ...baseAlt.active_alt_pass!,
          outcomes: [outcomeWithLiveDrv],
          cure_prompts: { ergo: 'CURE PROMPT' },
          fum_seats: ['ergo'],
          completed_sub_stages: ['ALT_ACCEPT', 'ALT_JUDGE', 'ALT_CURE'],
        },
      };
      const afterFumErr = await stageAltFum(cpFumIn, trThrow);
      const fumOut = afterFumErr.active_alt_pass?.outcomes?.[0];
      check(
        'WA-47',
        'v0.13.1 ALT_CURE & ALT_FUM provider timeouts fail soft to ALT_FINALIZE with removed_reason & Cure logs preserved',
        afterCureErr.stage_cursor === 'ALT_FINALIZE' &&
          cureOut?.removed === true &&
          cureOut?.parse_failed === false &&
          cureOut?.failed_stage === 'ALT_CURE' &&
          /^ALT_CURE_PROVIDER_ERROR:/.test(String(cureOut?.removed_reason || '')) &&
          afterFumErr.stage_cursor === 'ALT_FINALIZE' &&
          fumOut?.removed === true &&
          fumOut?.parse_failed === false &&
          fumOut?.failed_stage === 'ALT_FUM' &&
          /^ALT_FUM_PROVIDER_ERROR:/.test(String(fumOut?.removed_reason || '')) &&
          afterFumErr.enforcer_log.some(l => l.seat === 'ergo' && l.kind === 'cure'),
        `cureCursor=${afterCureErr.stage_cursor} cureReason=${cureOut?.removed_reason} fumCursor=${afterFumErr.stage_cursor} fumReason=${fumOut?.removed_reason}`,
      );
    }

    // WA-48: ALT_ENFORCE all-enforcers-down fails closed (removed=true, NEVER seats raw alternate, advances to ALT_FINALIZE)
    {
      const trEnfDown: OrchestratorTransports = {
        ...baseMock,
        llm: {
          async call(req: LlmCallRequest): Promise<LlmCallResponse> {
            if (req.seat === 'sol62') {
              return {
                text: '',
                raw: {},
                prompt_tokens: 555,
                completion_tokens: 0,
                cost_usd: 0.005,
                finish_reason: 'stop',
                model: req.model,
              };
            }
            throw new Error('all backup enforcers timed out');
          },
        },
      };
      const baseAlt = await stageAltAccept(buildAltCheckpoint(), baseMock, 1);
      const cleanOutcome = makeOutcome({
        seat: 'ergo',
        fam: 'openrouter',
        api_model: 'amazon/ergo-1.0',
        role: 'alternate',
        raw_text: makeCleanAlternateVerdict(),
        removed: false,
        drv_uncured: 0,
      });
      const cpEnfIn: DebateCheckpoint = {
        ...baseAlt,
        stage_cursor: 'ALT_ENFORCE',
        active_alt_pass: {
          ...baseAlt.active_alt_pass!,
          outcomes: [cleanOutcome],
          completed_sub_stages: ['ALT_ACCEPT', 'ALT_JUDGE', 'ALT_CURE'],
        },
      };
      const afterEnfErr = await stageAltEnforce(cpEnfIn, trEnfDown);
      const enfOut = afterEnfErr.active_alt_pass?.outcomes?.[0];
      const preservedSol62Cost = afterEnfErr.call_costs.some(c => c.seat === 'sol62' && c.prompt_tokens === 555);
      check(
        'WA-48',
        'v0.13.1 ALT_ENFORCE all-enforcers-down fails closed (removed=true, never seats raw alt) and preserves partial enforcer cost',
        afterEnfErr.stage_cursor === 'ALT_FINALIZE' &&
          enfOut?.removed === true &&
          enfOut?.parse_failed === false &&
          enfOut?.failed_stage === 'ALT_ENFORCE' &&
          /^ALT_ENFORCE_PROVIDER_ERROR:/.test(String(enfOut?.removed_reason || '')) &&
          preservedSol62Cost,
        `cursor=${afterEnfErr.stage_cursor} removed=${enfOut?.removed} costPreserved=${preservedSol62Cost} reason=${enfOut?.removed_reason}`,
      );
    }

    // WA-49: ALT_SENDBACK, ALT_REREAD_GATE, and ALT_LATE_GATE provider timeouts fail soft -> ALT_FINALIZE
    {
      const wa49Why =
        ' [L1] Isaiah 28:10 "precept must be upon precept" | [L2] tsav (H6673) | [L3] Malachi 3:6 "For I am the LORD, I change not" | [L4] "precept upon precept" (H6673) and "I change not" uphold the revised line.';
      const wa49Kjv = new Map<string, string>([
        ['isaiah 28:10', 'For precept must be upon precept, precept upon precept; line upon line, line upon line; here a little, and there a little:'],
        ['malachi 3:6', 'For I am the LORD, I change not; therefore ye sons of Jacob are not consumed.'],
      ]);
      const trThrow: OrchestratorTransports = {
        ...baseMock,
        llm: {
          async call(req: LlmCallRequest): Promise<LlmCallResponse> {
            if (req.stage.includes('_OVERSIGHT')) {
              return {
                text: `OVERSIGHT: O1.1 -- APPROVE --${wa49Why}`,
                raw: {},
                prompt_tokens: 50,
                completion_tokens: 20,
                cost_usd: 0.0005,
                finish_reason: 'stop',
                model: req.model,
              };
            }
            if (req.stage.includes('GATE_GROUND')) {
              return {
                text: `ENFORCER: S1.1 -- DISAGREE -- RIGHT: UNDERDETERMINED --${wa49Why}`,
                raw: {},
                prompt_tokens: 50,
                completion_tokens: 20,
                cost_usd: 0.0005,
                finish_reason: 'stop',
                model: req.model,
              };
            }
            throw new Error('Provider sendback/gate timed out after 540000ms');
          },
        },
      };
      const baseAltRaw = await stageAltAccept(buildAltCheckpoint(), baseMock, 1);
      const baseAlt: DebateCheckpoint = {
        ...baseAltRaw,
        rounds: {
          ...baseAltRaw.rounds,
          D1: 'Isaiah 28:10 "precept must be upon precept" tsav (H6673) and Malachi 3:6 "For I am the LORD, I change not"',
        },
        verse_sheets: {
          ...baseAltRaw.verse_sheets,
          D1: [
            { book: 'Isaiah', chapter: 28, verse: 10, text: 'For precept must be upon precept, precept upon precept; line upon line, line upon line; here a little, and there a little:' },
            { book: 'Malachi', chapter: 3, verse: 6, text: 'For I am the LORD, I change not; therefore ye sons of Jacob are not consumed.' },
          ],
        },
      };
      const outcomeWithSb = makeOutcome({
        seat: 'ergo',
        fam: 'openrouter',
        api_model: 'amazon/ergo-1.0',
        role: 'alternate',
        raw_text: makeCleanAlternateVerdict(),
        removed: false,
        sb_items: [{ sid: 'S1', rule: 'E-ANS', line: 'D1 vs C1: STANDS', why: 'recheck', four_layer_ok: true }],
      });
      const cpSbIn: DebateCheckpoint = {
        ...baseAlt,
        stage_cursor: 'ALT_SENDBACK',
        active_alt_pass: {
          ...baseAlt.active_alt_pass!,
          outcomes: [outcomeWithSb],
          completed_sub_stages: ['ALT_ACCEPT', 'ALT_JUDGE', 'ALT_CURE', 'ALT_ENFORCE'],
        },
      };
      const afterSbErr = await stageAltSendback(cpSbIn, trThrow);
      const sbOut = afterSbErr.active_alt_pass?.outcomes?.[0];

      const cpRgIn: DebateCheckpoint = {
        ...baseAlt,
        stage_cursor: 'ALT_REREAD_GATE',
        active_alt_pass: {
          ...baseAlt.active_alt_pass!,
          outcomes: [outcomeWithSb],
          pending_sb: [
            {
              seat: 'ergo',
              sb_items: [{ sid: 'S1', rule: 'E-ANS', line: 'NON_EXISTENT_LINE_FOR_GATE', why: 'forces gate', four_layer_ok: true }],
              sb_reply: 'SENDBACK: S1 || CHANGE TO: D1 vs C1: DEFENDER LINK BROKEN || updated',
              sb_messages: [],
              tail: '',
            },
          ],
          completed_sub_stages: ['ALT_ACCEPT', 'ALT_JUDGE', 'ALT_CURE', 'ALT_ENFORCE', 'ALT_SENDBACK'],
        },
      };
      const afterRgErr = await stageAltRereadGate(cpRgIn, trThrow);
      const rgOut = afterRgErr.active_alt_pass?.outcomes?.[0];

      // Realistic BUG-E deferred alternate outcome entering ALT_LATE_GATE with removed: true, parse_failed: false
      const bugERounds = {
        DR2: 'UNSUPPORTED-L4 PREMISES:\n1. LINK 1: Joseph knew Mary.\nPRESSED WITH:\nLuke 1:27 "To a virgin espoused"\nMatthew 1:25 "knew her not till"\nIsaiah 28:10 "precept must be upon precept" tsav (H6673)\nMalachi 3:6 "For I am the LORD, I change not"',
      };
      const bugEBaseText = [
        'CONCEDED LINKS: 1 -- Premise 1: UNEXHIBITED (Matthew 1:25 pressed and unanswered).',
        'ANSWER CHECK: Luke 1:27 -- [CR4] -- MEANS: "Mary is virgin espoused" -- ANSWER: "Joseph of David" -- MEETS -- affirmed.',
        'ANSWER CHECK: Matthew 1:25 -- [CR4] -- MEANS: "knew her not till" -- ANSWER: "bounded" -- MISSES -- unanswered.',
        'DEFENSE STANDING: PROP-DEPENDENT',
        'KEYSTONE: D1 -- STANDS -- [L1] Romans 1:3',
        'VERDICT: HELD',
      ].join('\n');
      const bugEPrim = runRereadAndGate(
        makeOutcome({
          seat: 'ergo',
          fam: 'openrouter',
          api_model: 'amazon/ergo-1.0',
          role: 'alternate',
          raw_text: bugEBaseText,
        }),
        [],
        null,
        `GATE: G1 || CHANGE TO: CONCEDED LINKS: 1 -- Premise 1: UNEXHIBITED (Luke 1:27 pressed and unanswered). || changed to Luke 1:27.${wa49Why}`,
        [],
        'ODV1-alt-bug-e',
        'alternate',
        {
          extraGateItems: [
            {
              gid: 'G1',
              key: 'NOT APPLIED|S1',
              src: 'E-APPLY S1',
              kind: 'NOT APPLIED',
              live: true,
              why: 'Apply S1 revision to CONCEDED LINKS.',
              lines: ['CONCEDED LINKS: 1 -- Premise 1: UNEXHIBITED (Matthew 1:25 pressed and unanswered).'],
            },
          ],
          kjvMap: wa49Kjv,
          rounds: bugERounds,
        },
      );
      let lgTimeoutCalls = 0;
      const trLgThrow: OrchestratorTransports = {
        ...baseMock,
        llm: {
          async call(): Promise<LlmCallResponse> {
            lgTimeoutCalls++;
            throw new Error('Provider sendback/gate timed out after 540000ms');
          },
        },
      };
      const cpLgIn: DebateCheckpoint = {
        ...baseAlt,
        rounds: { ...baseAlt.rounds, ...bugERounds },
        stage_cursor: 'ALT_LATE_GATE',
        active_alt_pass: {
          ...baseAlt.active_alt_pass!,
          outcomes: [bugEPrim.outcome],
          pending_late: [
            {
              seat: 'ergo',
              role: 'alternate',
              stage_prefix: 'ALTERNATE_PASS_1',
              tail: '',
              late_items: bugEPrim.late_gate_items.map(it => ({ ...it, four_layer_ok: true })) as unknown as Array<Record<string, unknown>>,
            },
          ],
          completed_sub_stages: ['ALT_ACCEPT', 'ALT_JUDGE', 'ALT_CURE', 'ALT_ENFORCE', 'ALT_SENDBACK', 'ALT_REREAD_GATE'],
        },
      };
      const afterLgErr = await stageAltLateGate(cpLgIn, trLgThrow);
      const lgOut = afterLgErr.active_alt_pass?.outcomes?.[0];
      check(
        'WA-49',
        'v0.13.1 ALT_SENDBACK, ALT_REREAD_GATE, and ALT_LATE_GATE (on deferred removed=true alt) provider timeouts all fail soft to ALT_FINALIZE',
        afterSbErr.stage_cursor === 'ALT_FINALIZE' &&
          sbOut?.removed === true &&
          sbOut?.parse_failed === false &&
          sbOut?.failed_stage === 'ALT_SENDBACK' &&
          /^ALT_SENDBACK_PROVIDER_ERROR:/.test(String(sbOut?.removed_reason || '')) &&
          afterRgErr.stage_cursor === 'ALT_FINALIZE' &&
          rgOut?.removed === true &&
          rgOut?.parse_failed === false &&
          rgOut?.failed_stage === 'ALT_REREAD_GATE' &&
          /^ALT_REREAD_GATE_PROVIDER_ERROR:/.test(String(rgOut?.removed_reason || '')) &&
          bugEPrim.outcome.removed === true &&
          lgTimeoutCalls === 1 &&
          afterLgErr.stage_cursor === 'ALT_FINALIZE' &&
          lgOut?.removed === true &&
          lgOut?.parse_failed === false &&
          lgOut?.failed_stage === 'ALT_LATE_GATE' &&
          /^ALT_LATE_GATE_PROVIDER_ERROR:/.test(String(lgOut?.removed_reason || '')),
        `sb=${afterSbErr.stage_cursor}/${sbOut?.removed_reason?.slice(0, 30)} rg=${afterRgErr.stage_cursor}/${rgOut?.removed_reason?.slice(0, 30)} lgCalls=${lgTimeoutCalls} lg=${afterLgErr.stage_cursor}/${lgOut?.removed_reason?.slice(0, 30)}`,
      );

      // WA-49b: BUG-E Late Gate recovery for realistic deferred removed=true alternate outcome (LLM runs and cures to removed=false)
      let lgCureCalls = 0;
      const trLgCure: OrchestratorTransports = {
        ...baseMock,
        llm: {
          async call(req: LlmCallRequest): Promise<LlmCallResponse> {
            lgCureCalls++;
            return {
              text: `GATE: G1 || CHANGE TO: CONCEDED LINKS: 1 -- Premise 1: UNEXHIBITED (Matthew 1:25 pressed and unanswered; Luke 1:27 is answered and is no part of this count). || removed met Luke 1:27.${wa49Why}`,
              raw: {},
              prompt_tokens: 100,
              completion_tokens: 40,
              cost_usd: 0.001,
              finish_reason: 'stop',
              model: req.model,
            };
          },
        },
      };
      const afterLgCured = await stageAltLateGate(cpLgIn, trLgCure);
      const lgCuredOut = afterLgCured.active_alt_pass?.outcomes?.[0];
      check(
        'WA-49b',
        'v0.13.1 BUG-E alternate Late Gate recovery: deferred removed=true alt runs Late Gate LLM and cures cleanly to removed=false, drv_uncured=0',
        bugEPrim.outcome.removed === true &&
          lgCureCalls === 1 &&
          afterLgCured.stage_cursor === 'ALT_FINALIZE' &&
          lgCuredOut?.removed === false &&
          lgCuredOut?.drv_uncured === 0 &&
          lgCuredOut?.removed_reason === null,
        `calls=${lgCureCalls} cursor=${afterLgCured.stage_cursor} removed=${lgCuredOut?.removed} uncured=${lgCuredOut?.drv_uncured}`,
      );
    }

    // WA-50: Pass 3 final alternate timeout preserves 2 cleanly seated panel judges (sol & chatgpt) through SCORE_PANEL
    {
      let fakeNow = 1_710_400_000_000;
      Date.now = () => fakeNow;
      try {
        const cpPass3 = buildAltCheckpoint({
          stage_cursor: 'ALTERNATE_PASS_3',
          seats: {
            ...buildAltCheckpoint().seats!,
            reserve: null,
            alternates: [makeSeat('neon', 'gemini', 'gemini-4-neon', 'gemini')],
          },
          posture_accepted: { neon: true },
          alt1_judgments: [makeOutcome({ seat: 'ergo', fam: 'openrouter', api_model: 'amazon/ergo-1.0', role: 'alternate', removed: true, drv_uncured: 1 })],
          alt2_judgments: [makeOutcome({ seat: 'glm54', fam: 'openrouter', api_model: 'z-ai/glm-5.4', role: 'r2_alternate', removed: true, drv_uncured: 1 })],
        });
        const trPass3Timeout: OrchestratorTransports = {
          ...baseMock,
          llm: {
            async call(): Promise<LlmCallResponse> {
              fakeNow += 540_000;
              throw new Error('Provider gemini/gemini-4-neon timed out after 540000ms');
            },
          },
        };
        const p3Acc = await stageAltAccept(cpPass3, trPass3Timeout, 3);
        const p3J = await stageAltJudge(p3Acc, trPass3Timeout);
        const p3Fin = stageAltFinalize(p3J);
        const seatedAfter = [...p3Fin.panel_judgments, ...p3Fin.alt1_judgments, ...p3Fin.alt2_judgments, ...(p3Fin.alt3_judgments || [])].filter(
          j => !j.removed,
        );
        check(
          'WA-50',
          'v0.13.1 Pass 3 timeout still advances cleanly to SCORE_PANEL preserving 2 seated panel judges (sol, chatgpt)',
          p3J.stage_cursor === 'ALT_FINALIZE' &&
            p3Fin.stage_cursor === 'SCORE_PANEL' &&
            p3Fin.error === null &&
            seatedAfter.map(j => j.seat).join(',') === 'sol,chatgpt' &&
            p3Fin.alt3_judgments?.[0]?.removed === true,
          `p3J=${p3J.stage_cursor} p3Fin=${p3Fin.stage_cursor} seated=${seatedAfter.map(j => j.seat).join(',')}`,
        );
      } finally {
        Date.now = origDateNow;
      }
    }
  }

  // ---------------------------------------------------------------------------
  // 9c. v0.13.2 Direct Z.AI Provider Support & Context Caching (glm54 + glm)
  // ---------------------------------------------------------------------------
  console.log('\n9c. v0.13.2 Direct Z.AI Provider Routing, Z_ai_API_KEY Env, Caching & Offline SQL');
  {
    // WA-51: mapProviderToFamily maps zai / z-ai / z.ai / zhipu and rawModel glm-5.4 / glm-5.3 -> 'zai' (moonshot still fails closed)
    let unknownThrew = false;
    try {
      mapProviderToFamily('bogus-vendor', 'kimi-k3');
    } catch {
      unknownThrew = true;
    }
    check(
      'WA-51',
      'v0.13.2 mapProviderToFamily maps zai/z-ai/z.ai/zhipu and glm-5.4/glm-5.3 raw models to zai (unknown provider still fails closed)',
      mapProviderToFamily('zai') === 'zai' &&
        mapProviderToFamily('z-ai') === 'zai' &&
        mapProviderToFamily('z.ai') === 'zai' &&
        mapProviderToFamily('zhipu') === 'zai' &&
        mapProviderToFamily('', 'z-ai/glm-5.4') === 'zai' &&
        mapProviderToFamily('', 'z-ai/glm-5.3') === 'zai' &&
        mapProviderToFamily('', 'glm-5.4') === 'zai' &&
        mapProviderToFamily('', 'glm-5.3') === 'zai' &&
        DEFAULT_PROVIDER_URLS.zai === 'https://api.z.ai/api/paas/v4/chat/completions' &&
        unknownThrew === true,
      `url=${DEFAULT_PROVIDER_URLS.zai} unknownFailClosed=${unknownThrew}`,
    );

    // WA-52: stripDirectModelPrefix strips z-ai/ zai/ zhipu/ cleanly for glm-5.4 & glm-5.3
    check(
      'WA-52',
      'v0.13.2 stripDirectModelPrefix strips z-ai/zai/zhipu prefix for glm-5.4 and glm-5.3',
      stripDirectModelPrefix('zai', 'z-ai/glm-5.4') === 'glm-5.4' &&
        stripDirectModelPrefix('zai', 'z-ai/glm-5.3') === 'glm-5.3' &&
        stripDirectModelPrefix('zai', 'zai/glm-5.4') === 'glm-5.4' &&
        stripDirectModelPrefix('zai', 'zhipu/glm-5.3') === 'glm-5.3' &&
        stripDirectModelPrefix('zai', 'glm-5.4') === 'glm-5.4',
    );

    // WA-53: sanitizeProviderRequest for zai emits clean direct OpenAI-compatible payload for implicit Context Caching
    const zaiSanitized = sanitizeProviderRequest({
      fam: 'zai',
      model: 'z-ai/glm-5.4',
      stage: 'ALTERNATE_PASS_2',
      cache_key: 'ODV1-test:judge:glm54',
      conv_id: 'odv1-test',
      body: {
        model: 'z-ai/glm-5.4',
        max_tokens: 943718,
        session_id: 'should-be-stripped',
        provider: { order: ['z-ai'], allow_fallbacks: false },
        reasoning: { effort: 'high' },
        thinking: { type: 'enabled' },
        messages: [
          { role: 'system', content: [{ type: 'text', text: 'STABLE SYSTEM RULES', cache_control: { type: 'ephemeral' } }] },
          { role: 'user', content: 'TURN 1 PROMPT' },
          { role: 'assistant', content: 'TURN 1 REPLY' },
          { role: 'user', content: 'TURN 2 FOLLOWUP' },
        ],
      },
    });
    const zaiBody = zaiSanitized.req_body;
    const zaiMsgs = zaiBody.messages as Array<{ role: string; content: unknown }>;
    check(
      'WA-53',
      'v0.19.1 sanitizeProviderRequest(zai) emits model=glm-5.4, max_tokens clamped to 131072, stable string messages, 0 provider/cache_control/04.0 keys',
      zaiSanitized.model === 'glm-5.4' &&
        zaiBody.model === 'glm-5.4' &&
        zaiBody.max_tokens === 131072 &&
        !('provider' in zaiBody) &&
        !('session_id' in zaiBody) &&
        !('prompt_cache_key' in zaiBody) &&
        !('cache_control' in zaiBody) &&
        !hasForbiddenReasoningKey(zaiBody) &&
        !zaiSanitized.headers?.['x-grok-conv-id'] &&
        Array.isArray(zaiMsgs) &&
        zaiMsgs.length === 4 &&
        zaiMsgs[0].role === 'system' &&
        zaiMsgs[0].content === 'STABLE SYSTEM RULES' &&
        zaiMsgs.every(m => typeof m.content === 'string'),
      `keys=${Object.keys(zaiBody).join(',')} model=${zaiBody.model} max_tokens=${zaiBody.max_tokens}`,
    );

    // WA-54: createLiveTransportsFromEnv resolves Z_ai_API_KEY FIRST (exact Vercel mixed casing), sends Bearer auth & clean payload
    const capturedFetches: Array<{ url: string; headers: Record<string, string>; body: Record<string, unknown> }> = [];
    const fakeZaiFetch = (async (input: string | URL | Request, init?: RequestInit) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      const headers = (init?.headers || {}) as Record<string, string>;
      const body = init?.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : {};
      capturedFetches.push({ url, headers, body });
      return new Response(
        JSON.stringify({
          id: 'zai-resp-1',
          model: 'glm-5.4',
          choices: [{ index: 0, message: { role: 'assistant', content: 'VERDICT: HELD' }, finish_reason: 'stop' }],
          usage: {
            prompt_tokens: 2000,
            completion_tokens: 500,
            total_tokens: 2500,
            prompt_tokens_details: { cached_tokens: 1200 },
          },
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      );
    }) as typeof fetch;

    const liveMixed = createLiveTransportsFromEnv({
      env: {
        SUPABASE_URL: 'https://example.supabase.co',
        SUPABASE_SERVICE_ROLE_KEY: 'srv-key',
        Z_ai_API_KEY: 'zai-mixed-primary',
        Z_AI_API_KEY: 'zai-upper-fallback',
        ZAI_API_KEY: 'zai-compact-fallback',
      },
      fetchImpl: fakeZaiFetch,
    });
    const zaiLiveRes = await liveMixed.llm.call({
      stage: 'ALTERNATE_PASS_2',
      seat: 'glm54',
      fam: 'zai',
      model: 'z-ai/glm-5.4',
      max_tokens: 943718,
      conv_id: 'odv1-run4',
      extra_body: { session_id: 'strip-me' },
      messages: [
        { role: 'system', content: 'NEUTRAL RULES' },
        { role: 'user', content: 'DEBATE TRANSCRIPT' },
      ],
    });
    const liveFallback = createLiveTransportsFromEnv({
      env: {
        SUPABASE_URL: 'https://example.supabase.co',
        SUPABASE_SERVICE_ROLE_KEY: 'srv-key',
        Z_ai_API_KEY: '',
        Z_AI_API_KEY: 'zai-upper-fallback',
        ZAI_API_URL: 'https://custom.z.ai/v4/chat/completions',
      },
      fetchImpl: fakeZaiFetch,
    });
    await liveFallback.llm.call({
      stage: 'ALTERNATE_PASS_3',
      seat: 'glm',
      fam: 'zai',
      model: 'z-ai/glm-5.3',
      max_tokens: 131072,
      messages: [{ role: 'user', content: 'TEST' }],
    });
    const f0 = capturedFetches[0];
    const f1 = capturedFetches[1];
    check(
      'WA-54',
      'v0.13.2 Z_ai_API_KEY resolves first (with Z_AI_API_KEY/ZAI_API_URL fallback), calls Z.AI direct with Bearer auth & clean glm-5.4/glm-5.3 wire body',
      f0?.url === 'https://api.z.ai/api/paas/v4/chat/completions' &&
        f0?.headers?.authorization === 'Bearer zai-mixed-primary' &&
        !f0?.headers?.['x-grok-conv-id'] &&
        !f0?.headers?.['x-api-key'] &&
        f0?.body?.model === 'glm-5.4' &&
        f0?.body?.max_tokens === 131072 &&
        !('provider' in (f0?.body || {})) &&
        !('session_id' in (f0?.body || {})) &&
        zaiLiveRes.text === 'VERDICT: HELD' &&
        zaiLiveRes.cache_read_tokens === 1200 &&
        f1?.url === 'https://custom.z.ai/v4/chat/completions' &&
        f1?.headers?.authorization === 'Bearer zai-upper-fallback' &&
        f1?.body?.model === 'glm-5.3',
      `url0=${f0?.url} auth0=${f0?.headers?.authorization} model0=${f0?.body?.model} url1=${f1?.url} model1=${f1?.body?.model}`,
    );

    // WA-55: extractCallCostEntry('zai') parses Z.AI cache.md billing example -> i=800, cr=1200, o=500, w5=0 & prices cleanly
    const zaiCost = extractCallCostEntry(
      'zai',
      { stage: 'ALTERNATE_PASS_2', seat: 'glm54', model: 'z-ai/glm-5.4' },
      {
        id: 'zai-bill-1',
        model: 'glm-5.4',
        usage: {
          prompt_tokens: 2000,
          completion_tokens: 500,
          total_tokens: 2500,
          prompt_tokens_details: { cached_tokens: 1200 },
        },
      },
    );
    const priced = resolveCallCostUsd(zaiCost, [
      { model: 'glm-5.4', input_per_m: 1.4, cache_read_per_m: 0.26, output_per_m: 4.4 },
    ]);
    const expectedUsd = (800 * 1.4 + 1200 * 0.26 + 500 * 4.4) / 1_000_000;
    check(
      'WA-55',
      'v0.13.2 extractCallCostEntry(zai) maps {prompt:2000, completion:500, cached:1200} -> i=800, cr=1200, o=500, w5=0 and prices cleanly',
      zaiCost.i === 800 &&
        zaiCost.cr === 1200 &&
        zaiCost.o === 500 &&
        zaiCost.w5 === 0 &&
        zaiCost.prompt_tokens === 2000 &&
        zaiCost.completion_tokens === 500 &&
        zaiCost.m === 'glm-5.4' &&
        priced.src === 'price list' &&
        priced.usd != null &&
        Math.abs(priced.usd - expectedUsd) < 1e-9,
      `i=${zaiCost.i} cr=${zaiCost.cr} o=${zaiCost.o} w5=${zaiCost.w5} m=${zaiCost.m} usd=${priced.usd}`,
    );

    // WA-56: Offline SQL script candidate/zai_direct/update_glm54_zai.sql syntax/hygiene/transaction contract check
    const zaiSqlPath = path.resolve(ENGINE_ROOT, '../../../candidate/zai_direct/update_glm54_zai.sql');
    const zaiSql = fs.readFileSync(zaiSqlPath, 'utf8');
    const doBlocks = [...zaiSql.matchAll(/DO\s+\$\$([\s\S]*?)\$\$;/g)];
    const parensBalanced =
      doBlocks.length >= 2 &&
      doBlocks.every(m => {
        const body = m[1];
        const opens = (body.match(/\(/g) || []).length;
        const closes = (body.match(/\)/g) || []).length;
        return opens === closes;
      });
    const trimmedSql = zaiSql.trim();
    check(
      'WA-56',
      'v0.13.2 candidate/zai_direct/update_glm54_zai.sql covers glm54+glm, model_prices glm-5.4+glm-5.3, balanced DO $$ parens, no trailing SELECT, LF-only',
      !zaiSql.includes('\r') &&
        !/[\u2013\u2014]/.test(zaiSql) &&
        /\bBEGIN;/.test(zaiSql) &&
        /SET\s+LOCAL\s+truth\.session_id\s*=\s*'Anti_Neon_C1';/.test(zaiSql) &&
        /COMMIT;\s*$/.test(trimmedSql) &&
        zaiSql.includes("seat = 'glm54'") &&
        zaiSql.includes("seat = 'glm'") &&
        zaiSql.includes("'z-ai/glm-5.4'") &&
        zaiSql.includes("'z-ai/glm-5.3'") &&
        zaiSql.includes('943718') &&
        zaiSql.includes('131072') &&
        zaiSql.includes("'https://api.z.ai/api/paas/v4/chat/completions'") &&
        zaiSql.includes("'glm-5.4'") &&
        zaiSql.includes("'glm-5.3'") &&
        zaiSql.includes('1.4') &&
        zaiSql.includes('0.26') &&
        zaiSql.includes('4.4') &&
        parensBalanced,
      `bytes=${Buffer.byteLength(zaiSql, 'utf8')} doBlocks=${doBlocks.length} parensBalanced=${parensBalanced}`,
    );
  }

  // ---------------------------------------------------------------------------
  // 9d. v0.13.3 Persist & Salvage Unreplaced / Partial Replacement Parity
  // ---------------------------------------------------------------------------
  console.log('\n9d. v0.13.3 Persist Unreplaced 2-0 / Partial 2-1 & Salvage FENCE 4 Safety');
  {
    const makePersistCp = (runToken: string): DebateCheckpoint => {
      const base = createInitialCheckpoint({
        run_token: runToken,
        topic: 'Test v0.13.3 persist parity',
        defender: { engine: 'minimax4', profile: 'oracle' },
        challenger: { engine: 'spark', profile: 'plain' },
      });
      base.debate_id = '00000000-0000-4000-8000-000000000133';
      base.stage_cursor = 'PERSIST_AND_DRIVE';
      base.seats = {
        defender: makeSeat('minimax4', 'openrouter', 'minimax/minimax-m4', 'minimax'),
        challenger: makeSeat('spark', 'meta', 'meta/muse-spark', 'meta'),
        judges: [
          makeSeat('chatgpt', 'openai', 'gpt-6.1-terra', 'openai'),
          makeSeat('qwen4max', 'qwen', 'qwen/qwen4-max', 'qwen'),
          makeSeat('sol', 'openai', 'gpt-6.1-sol', 'openai'),
        ],
        reserve: makeSeat('ergo', 'openrouter', 'amazon/ergo-1.0', 'amazon'),
        alternates: [
          makeSeat('glm54', 'zai', 'z-ai/glm-5.4', 'zhipu'),
          makeSeat('neon', 'gemini', 'gemini-4-neon', 'google'),
        ],
        enforcer: makeSeat('sol62', 'openai', 'gpt-6.2-sol', 'openai'),
        enforcer_chain: [makeSeat('sol62', 'openai', 'gpt-6.2-sol', 'openai')],
        synthesis: makeSeat('deepseek_synth', 'openrouter', 'deepseek/deepseek-v3.2', 'deepseek'),
        panel_expected: ['chatgpt', 'qwen4max', 'sol'],
      };
      base.panel_meta = {
        prompts_sent: [],
        panel_effective: ['chatgpt', 'qwen4max', 'sol'],
        panel_expected: ['chatgpt', 'qwen4max', 'sol'],
        pass_count: 3,
        alt_needed: true,
        panel_failed: null,
        derived_outcome: null,
      };
      base.rounds = {
        CR1: 'D1: Romans 1:3 seed of David.',
        DR1: 'C1: Matthew 1:16 passive.',
        CR2: 'LINK 1: D1 stands.',
        DR2: 'LINK 1: C1 challenges.',
        CR3: 'LINK 1: D1 exhibited.',
        DR3: 'LINK 1: C1 exhibited.',
        CR4: 'Defender closing.',
        DR4: 'Challenger closing.',
      };
      base.synthesis = 'Synthesis text.';
      base.score_result = {
        run_token: runToken,
        seated_count: 2,
        removed_count: 4,
        verdict_counts: { HELD: 2 },
        panel_verdict: 'HELD',
        outcome: 'DEFENDER PREVAILS',
        panel_split: '2-0',
        defender_conceded_total: 0,
        challenger_conceded_total: 2,
        consistency_flags: [],
      };
      return base;
    };

    // WA-57: Live Run 4 shape (2-0 unreplaced panel: 1 primary removed, 3 alts all failed -> altSeated=0)
    {
      const cp = makePersistCp('ODV1-wa57-unreplaced20');
      cp.panel_judgments = [
        makeOutcome({ seat: 'sol', fam: 'openai', api_model: 'gpt-6.1-sol', removed: false, drv_uncured: 0 }),
        makeOutcome({ seat: 'chatgpt', fam: 'openai', api_model: 'gpt-6.1-terra', removed: false, drv_uncured: 0 }),
        makeOutcome({
          seat: 'qwen4max',
          fam: 'qwen',
          api_model: 'qwen/qwen4-max',
          removed: true,
          removed_reason: 'E-GATE uncured',
          drv_uncured: 0, // intentionally 0 to verify Math.max(1, ...) enforcement!
        }),
      ];
      cp.alt1_judgments = [
        makeOutcome({ seat: 'ergo', fam: 'openrouter', api_model: 'amazon/ergo-1.0', role: 'alternate', removed: true, removed_reason: 'ALT_JUDGE_PROVIDER_ERROR', drv_uncured: 1 }),
      ];
      cp.alt2_judgments = [
        makeOutcome({ seat: 'glm54', fam: 'zai', api_model: 'z-ai/glm-5.4', role: 'alternate', removed: true, removed_reason: 'E-GATE uncured', drv_uncured: 1 }),
      ];
      cp.alt3_judgments = [
        makeOutcome({ seat: 'neon', fam: 'gemini', api_model: 'gemini-4-neon', role: 'alternate', removed: true, removed_reason: 'E-GATE uncured', drv_uncured: 1 }),
      ];

      let capturedAlt: Record<string, unknown> | null = null;
      const writtenJudgments: Array<Record<string, unknown>> = [];
      let deriveCalled = false;
      const { transports } = createMockTransports();
      transports.db.recordPanelAlternates = async (params: any) => {
        capturedAlt = { ...params };
        // Exact live Postgres return when p_alternates is []
        return { ok: true, written: false };
      };
      transports.db.recordDebateJudgment = async (arg: any) => {
        writtenJudgments.push({ ...(arg?.payload || arg) });
        return { recorded: true, operation: 'inserted', truncated: false, id: 5700 + writtenJudgments.length };
      };
      transports.db.deriveDebateOutcome = async () => {
        deriveCalled = true;
        return {
          written: true,
          ok: true,
          panel_verdict: 'HELD',
          outcome: 'DEFENDER PREVAILS',
          panel_split: '2-0 (1 not counted: debate rule)',
          judged_by: ['chatgpt', 'qwen4max', 'sol'],
        };
      };

      const doneCp = await stagePersistAndDrive(cp, transports);
      const seatsWritten = writtenJudgments.map(j => String(j.judge_seat)).sort();
      const qwenRow = writtenJudgments.find(j => j.judge_seat === 'qwen4max');
      const noUnseatedAltsWritten = !seatsWritten.some(s => s === 'ergo' || s === 'glm54' || s === 'neon');

      // Negative control: ok:false MUST still throw even when altSeated.length === 0
      const { transports: tNeg } = createMockTransports();
      tNeg.db.recordPanelAlternates = async () => ({ ok: false, written: false } as any);
      let threwOnOkFalse = false;
      try {
        await stagePersistAndDrive(cp, tNeg);
      } catch {
        threwOnOkFalse = true;
      }

      check(
        'WA-57',
        'v0.13.3 2-0 unreplaced panel accepts {ok:true,written:false} for p_alternates=[], writes 2 seated + unreplaced primary (drv_uncured>=1), matches judged_by, rejects ok:false',
        doneCp.stage_cursor === 'DONE' &&
          doneCp.done === true &&
          deriveCalled &&
          Array.isArray(capturedAlt?.p_alternates) &&
          (capturedAlt?.p_alternates as unknown[]).length === 0 &&
          Array.isArray(capturedAlt?.p_drv_removed) &&
          (capturedAlt?.p_drv_removed as unknown[]).length === 0 &&
          seatsWritten.join(',') === 'chatgpt,qwen4max,sol' &&
          Number(qwenRow?.drv_uncured) >= 1 &&
          noUnseatedAltsWritten &&
          threwOnOkFalse,
        `seats=${seatsWritten.join(',')} qwenDrv=${qwenRow?.drv_uncured} altLen=${(capturedAlt?.p_alternates as unknown[] | undefined)?.length} drvLen=${(capturedAlt?.p_drv_removed as unknown[] | undefined)?.length} negThrew=${threwOnOkFalse}`,
      );
    }

    // WA-58: 2-1 partial replacement (2 primary removed, 1 failed alt + 1 seated alt -> p_alternates.length === p_drv_removed.length === 1)
    {
      const cp = makePersistCp('ODV1-wa58-partial21');
      cp.panel_judgments = [
        makeOutcome({ seat: 'chatgpt', fam: 'openai', api_model: 'gpt-6.1-terra', removed: false, drv_uncured: 0 }),
        makeOutcome({ seat: 'qwen4max', fam: 'qwen', api_model: 'qwen/qwen4-max', removed: true, removed_reason: 'cure uncured', drv_uncured: 1 }),
        makeOutcome({ seat: 'sol', fam: 'openai', api_model: 'gpt-6.1-sol', removed: true, removed_reason: 'gate uncured', drv_uncured: 0 }),
      ];
      cp.alt1_judgments = [
        makeOutcome({ seat: 'ergo', fam: 'openrouter', api_model: 'amazon/ergo-1.0', role: 'alternate', removed: true, removed_reason: 'alt failed', drv_uncured: 1 }),
      ];
      cp.alt2_judgments = [
        makeOutcome({ seat: 'glm54', fam: 'zai', api_model: 'z-ai/glm-5.4', role: 'alternate', removed: false, drv_uncured: 0 }),
      ];

      let capturedAlt: any = null;
      const writtenJudgments: Array<Record<string, unknown>> = [];
      const { transports } = createMockTransports();
      transports.db.recordPanelAlternates = async (params: any) => {
        capturedAlt = { ...params };
        return { ok: true, written: true, panel_expected: ['chatgpt', 'glm54', 'sol'] };
      };
      transports.db.recordDebateJudgment = async (arg: any) => {
        writtenJudgments.push({ ...(arg?.payload || arg) });
        return { recorded: true, operation: 'inserted', truncated: false, id: 5800 + writtenJudgments.length };
      };
      transports.db.deriveDebateOutcome = async () => ({
        written: true,
        ok: true,
        panel_verdict: 'HELD',
        outcome: 'DEFENDER PREVAILS',
        panel_split: '2-0 (1 not counted: debate rule)',
        judged_by: ['chatgpt', 'glm54', 'sol'],
      });

      const doneCp = await stagePersistAndDrive(cp, transports);
      const seatsWritten = writtenJudgments.map(j => String(j.judge_seat)).sort();
      const solRow = writtenJudgments.find(j => j.judge_seat === 'sol');
      const pAlt = capturedAlt?.p_alternates || [];
      const pDrv = capturedAlt?.p_drv_removed || [];

      check(
        'WA-58',
        'v0.13.3 2-1 partial replacement sends p_alternates.length === p_drv_removed.length === 1 (primary only) and writes 2 seated + unreplaced primary (drv_uncured>=1)',
        doneCp.stage_cursor === 'DONE' &&
          pAlt.length === 1 &&
          pDrv.length === 1 &&
          pAlt[0].removed_seat === 'qwen4max' &&
          pAlt[0].alternate_seat === 'glm54' &&
          pDrv[0].seat === 'qwen4max' &&
          pDrv[0].replaced_by === 'glm54' &&
          seatsWritten.join(',') === 'chatgpt,glm54,sol' &&
          Number(solRow?.drv_uncured) >= 1 &&
          !seatsWritten.includes('ergo') &&
          !seatsWritten.includes('qwen4max'),
        `pAlt=${JSON.stringify(pAlt.map((x: any) => `${x.removed_seat}->${x.alternate_seat}`))} pDrv=${JSON.stringify(pDrv.map((x: any) => `${x.seat}->${x.replaced_by}`))} written=${seatsWritten.join(',')} solDrv=${solRow?.drv_uncured}`,
      );
    }

    // WA-59: Full 3-0 replacement after 2 failed earlier alts (p_drv_removed must NOT include failed alts, AND written!==true fails closed!)
    {
      const cp = makePersistCp('ODV1-wa59-alt3seated');
      cp.panel_judgments = [
        makeOutcome({ seat: 'chatgpt', fam: 'openai', api_model: 'gpt-6.1-terra', removed: false, drv_uncured: 0 }),
        makeOutcome({ seat: 'sol', fam: 'openai', api_model: 'gpt-6.1-sol', removed: false, drv_uncured: 0 }),
        makeOutcome({ seat: 'qwen4max', fam: 'qwen', api_model: 'qwen/qwen4-max', removed: true, removed_reason: 'gate uncured', drv_uncured: 1 }),
      ];
      cp.alt1_judgments = [
        makeOutcome({ seat: 'ergo', fam: 'openrouter', api_model: 'amazon/ergo-1.0', role: 'alternate', removed: true, removed_reason: 'alt1 failed', drv_uncured: 1 }),
      ];
      cp.alt2_judgments = [
        makeOutcome({ seat: 'glm54', fam: 'zai', api_model: 'z-ai/glm-5.4', role: 'alternate', removed: true, removed_reason: 'alt2 failed', drv_uncured: 1 }),
      ];
      cp.alt3_judgments = [
        makeOutcome({ seat: 'neon', fam: 'gemini', api_model: 'gemini-4-neon', role: 'alternate', removed: false, drv_uncured: 0 }),
      ];

      let capturedAlt: any = null;
      const writtenJudgments: Array<Record<string, unknown>> = [];
      const { transports } = createMockTransports();
      transports.db.recordPanelAlternates = async (params: any) => {
        capturedAlt = { ...params };
        return { ok: true, written: true, panel_expected: ['chatgpt', 'neon', 'sol'] };
      };
      transports.db.recordDebateJudgment = async (arg: any) => {
        writtenJudgments.push({ ...(arg?.payload || arg) });
        return { recorded: true, operation: 'inserted', truncated: false, id: 5900 + writtenJudgments.length };
      };
      transports.db.deriveDebateOutcome = async () => ({
        written: true,
        ok: true,
        panel_verdict: 'HELD',
        outcome: 'DEFENDER PREVAILS',
        panel_split: '3-0',
        judged_by: ['chatgpt', 'neon', 'sol'],
      });

      const doneCp = await stagePersistAndDrive(cp, transports);
      const seatsWritten = writtenJudgments.map(j => String(j.judge_seat)).sort();

      // Negative control: when altSeated.length > 0, {ok:true, written:false} MUST fail closed!
      const { transports: tFailClosed } = createMockTransports();
      tFailClosed.db.recordPanelAlternates = async () => ({ ok: true, written: false } as any);
      let threwOnUnwrittenSeatedAlt = false;
      try {
        await stagePersistAndDrive(cp, tFailClosed);
      } catch {
        threwOnUnwrittenSeatedAlt = true;
      }

      check(
        'WA-59',
        'v0.13.3 Alt-3 seated after 2 failed alts sends 1:1 p_alternates/p_drv_removed (no failed alts in p_drv_removed), writes [chatgpt,neon,sol], and fails closed if written!==true',
        doneCp.stage_cursor === 'DONE' &&
          capturedAlt?.p_alternates?.length === 1 &&
          capturedAlt?.p_drv_removed?.length === 1 &&
          capturedAlt.p_alternates[0].removed_seat === 'qwen4max' &&
          capturedAlt.p_alternates[0].alternate_seat === 'neon' &&
          capturedAlt.p_drv_removed[0].seat === 'qwen4max' &&
          seatsWritten.join(',') === 'chatgpt,neon,sol' &&
          threwOnUnwrittenSeatedAlt,
        `pAlt=${capturedAlt?.p_alternates?.length} pDrv=${capturedAlt?.p_drv_removed?.length} written=${seatsWritten.join(',')} negThrew=${threwOnUnwrittenSeatedAlt}`,
      );
    }

    // WA-60: runFailureSalvage skips unseated/unpersisted alternate seats in debate_judgments (FENCE 4 safety) while preserving full alternate texts in Salvage Drive MD
    {
      const cp = makePersistCp('ODV1-wa60-salvage-fence4');
      cp.panel_judgments = [
        makeOutcome({ seat: 'sol', fam: 'openai', api_model: 'gpt-6.1-sol', removed: false, drv_uncured: 0 }),
        makeOutcome({ seat: 'chatgpt', fam: 'openai', api_model: 'gpt-6.1-terra', removed: false, drv_uncured: 0 }),
        makeOutcome({ seat: 'qwen4max', fam: 'qwen', api_model: 'qwen/qwen4-max', removed: true, removed_reason: 'gate uncured', drv_uncured: 0 }),
      ];
      cp.alt1_judgments = [
        makeOutcome({
          seat: 'ergo',
          fam: 'openrouter',
          api_model: 'amazon/ergo-1.0',
          role: 'alternate',
          raw_text: 'ERGO_UNIQUE_SALVAGE_TEXT_MARKER',
          removed: true,
          removed_reason: 'alt1 failed',
          drv_uncured: 1,
        }),
      ];
      cp.alt2_judgments = [
        makeOutcome({
          seat: 'glm54',
          fam: 'zai',
          api_model: 'z-ai/glm-5.4',
          role: 'alternate',
          raw_text: 'GLM54_UNIQUE_SALVAGE_TEXT_MARKER',
          removed: true,
          removed_reason: 'alt2 failed',
          drv_uncured: 1,
        }),
      ];
      cp.alt3_judgments = [
        makeOutcome({
          seat: 'neon',
          fam: 'gemini',
          api_model: 'gemini-4-neon',
          role: 'alternate',
          raw_text: 'NEON_UNIQUE_SALVAGE_TEXT_MARKER',
          removed: false, // even a seated alt not yet written into panel_expected must NOT pollute debate_judgments!
          drv_uncured: 0,
        }),
      ];

      const salvageWritten: Array<Record<string, unknown>> = [];
      let salvageMd = '';
      const { transports } = createMockTransports();
      transports.db.recordDebateJudgment = async (arg: any) => {
        salvageWritten.push({ ...(arg?.payload || arg) });
        return { recorded: true, operation: 'inserted', truncated: false, id: 6000 + salvageWritten.length };
      };
      transports.drive.createTextFile = async (opts: any) => {
        salvageMd = String(opts?.content || '');
        return { fileId: 'salvage-wa60', name: opts?.name || 'salvage.md' };
      };

      const salvaged = await runFailureSalvage(cp, 'simulated failure before persist', transports);
      const writtenSeats = salvageWritten.map(j => String(j.judge_seat)).sort();
      const qwenRow = salvageWritten.find(j => j.judge_seat === 'qwen4max');
      const mdHasAllAlts =
        salvageMd.includes('ERGO_UNIQUE_SALVAGE_TEXT_MARKER') &&
        salvageMd.includes('GLM54_UNIQUE_SALVAGE_TEXT_MARKER') &&
        salvageMd.includes('NEON_UNIQUE_SALVAGE_TEXT_MARKER');

      check(
        'WA-60',
        'v0.13.3 runFailureSalvage writes ONLY active panel_expected seats to debate_judgments (zero alt seats -> zero FENCE 4 pollution) while preserving all alt texts in Salvage Drive MD',
        salvaged.stage_cursor === 'FAILED' &&
          writtenSeats.join(',') === 'chatgpt,qwen4max,sol' &&
          Number(qwenRow?.drv_uncured) >= 1 &&
          !writtenSeats.some(s => s === 'ergo' || s === 'glm54' || s === 'neon') &&
          mdHasAllAlts,
        `writtenSeats=${writtenSeats.join(',')} qwenDrv=${qwenRow?.drv_uncured} mdHasAllAlts=${mdHasAllAlts}`,
      );
    }

    // WA-61: runAlternateMerge aligns alternates_payload, drv_removed_payload (1:1 primary only), and panel_effective (includes unreplaced primary)
    {
      const m20 = runAlternateMerge(
        [
          makeOutcome({ seat: 'sol', removed: false }),
          makeOutcome({ seat: 'chatgpt', removed: false }),
          makeOutcome({ seat: 'qwen4max', removed: true, drv_uncured: 1 }),
        ],
        [makeOutcome({ seat: 'ergo', role: 'alternate', removed: true, drv_uncured: 1 })],
        [makeOutcome({ seat: 'glm54', role: 'alternate', removed: true, drv_uncured: 1 })],
        [],
        [makeOutcome({ seat: 'neon', role: 'alternate', removed: true, drv_uncured: 1 })],
      );
      const m21 = runAlternateMerge(
        [
          makeOutcome({ seat: 'chatgpt', removed: false }),
          makeOutcome({ seat: 'qwen4max', removed: true, drv_uncured: 1 }),
          makeOutcome({ seat: 'sol', removed: true, drv_uncured: 1 }),
        ],
        [makeOutcome({ seat: 'ergo', role: 'alternate', removed: true, drv_uncured: 1 })],
        [makeOutcome({ seat: 'glm54', role: 'alternate', api_model: 'z-ai/glm-5.4', removed: false })],
        [],
        [],
      );
      check(
        'WA-61',
        'v0.13.3 runAlternateMerge keeps alternates_payload/drv_removed_payload 1:1 on replaced primary seats and preserves unreplaced primary in panel_effective',
        m20.alternates_payload.length === 0 &&
          m20.drv_removed_payload.length === 0 &&
          [...m20.panel_effective].sort().join(',') === 'chatgpt,qwen4max,sol' &&
          m21.alternates_payload.length === 1 &&
          m21.drv_removed_payload.length === 1 &&
          m21.alternates_payload[0].removed_seat === 'qwen4max' &&
          m21.drv_removed_payload[0].seat === 'qwen4max' &&
          [...m21.panel_effective].sort().join(',') === 'chatgpt,glm54,sol',
        `m20=${m20.panel_effective.join(',')} m21=${m21.panel_effective.join(',')}`,
      );
    }

    // WA-62: v0.13.4 live Postgres record_debate_judgment operation==='replaced' passes cleanly through PERSIST_AND_DRIVE -> DONE (and 'rejected' still fails closed)
    {
      const cp = makePersistCp('ODV1-wa62-op-replaced');
      cp.panel_judgments = [
        makeOutcome({ seat: 'sol', fam: 'openai', api_model: 'gpt-6.1-sol', removed: false, drv_uncured: 0 }),
        makeOutcome({ seat: 'chatgpt', fam: 'openai', api_model: 'gpt-6.1-terra', removed: false, drv_uncured: 0 }),
        makeOutcome({ seat: 'qwen4max', fam: 'qwen', api_model: 'qwen/qwen4-max', removed: true, removed_reason: 'E-GATE uncured', drv_uncured: 1 }),
      ];

      let deriveCalled = false;
      const { transports } = createMockTransports();
      transports.db.recordPanelAlternates = async () => ({ ok: true, written: false });
      transports.db.recordDebateJudgment = async () => ({
        id: 1363,
        recorded: true,
        operation: 'replaced',
        truncated: false,
      });
      transports.db.deriveDebateOutcome = async () => {
        deriveCalled = true;
        return {
          written: true,
          ok: true,
          panel_verdict: 'HELD',
          outcome: 'DEFENDER PREVAILS',
          panel_split: '2-0 (1 not counted: debate rule)',
          judged_by: ['chatgpt', 'qwen4max', 'sol'],
        };
      };

      const doneCp = await stagePersistAndDrive(cp, transports);

      // Negative control: operation: 'rejected' MUST still fail closed!
      const { transports: tNeg } = createMockTransports();
      tNeg.db.recordPanelAlternates = async () => ({ ok: true, written: false });
      tNeg.db.recordDebateJudgment = async () => ({
        id: 1363,
        recorded: true,
        operation: 'rejected',
        truncated: false,
      });
      let threwOnRejected = false;
      try {
        await stagePersistAndDrive(cp, tNeg);
      } catch {
        threwOnRejected = true;
      }

      check(
        'WA-62',
        'v0.13.4 record_debate_judgment operation==="replaced" passes PERSIST_AND_DRIVE -> derive_debate_outcome -> DONE, while operation==="rejected" fails closed',
        doneCp.stage_cursor === 'DONE' &&
          doneCp.done === true &&
          deriveCalled &&
          threwOnRejected,
        `cursor=${doneCp.stage_cursor} deriveCalled=${deriveCalled} threwOnRejected=${threwOnRejected}`,
      );
    }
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
      path.join(ENGINE_ROOT, 'orchestrator/stages_persist.ts'),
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
      'All 13 Wave A source + fixture files are LF-only (cr=0)',
      crViolations.length === 0,
      crViolations.length ? `crlf=${crViolations.join(',')}` : '13/13 LF-only',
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
