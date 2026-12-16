/**
 * Phase 8 Wave B (v0.14.0) Comprehensive Unit & Regression Test Suite
 *
 * Self-contained inline fixtures ONLY (ZERO untracked inputs/ paths).
 * Covers all Wave B deliverables (a)-(g) + WALL-14679 (B):
 *   - BUG-TS4-4: rd386 / ert386 n8n LIB[1286] byte-exact parity + AUDIT v61 stamped on raw_text
 *   - L_eff = L_raw - void_count denominator across cure.ts, panel_cure_audit.ts, gate.ts
 *   - BUG-TS4-5: K-V side detection, UNSUPPORTED-L4 PREMISES slice, quote-stripped withdrewVoid
 *   - WALL-14668: pkgRCD side-aware FORCED retraction + multi-token / bare RULING sync
 *   - WALL-14653 W1 (a)-(c): Hard/Soft eviction split (K-G6, E-SCK, Send-Back) + ENF_STATUS['K-U']='LIVE'
 *   - WALL-14658 (a): Distinct failed_stage on post-parse alternate provider failures (parse_failed=false)
 *   - BUG-TS4-7: L2CHK PostgREST >1,000-row pagination + per-tag verse binding + raw count aggregation
 *   - WALL-14679 (B): C3G checkC3Presses full-round MEANS [CR3] Pn fallback
 *   - BUG-TS4-8 & BUG-TS4-9: Post-panel debate_results update + review_notes regexes + K-RECHK RECORD-ONLY
 *   - Offline SQL migration hygiene: candidate/wave_b_v0140/enforcer_log_idempotent.sql
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { SERVICE_VERSION } from '../core/contracts.ts';
import {
  computeEffectivePremiseDenominator,
  countVoidPremisesForSide,
  ENF_STATUS,
  enfLive,
  enfUncured,
  evaluateCureReplySubstance,
  filterCurePromptItems,
  isSoftCureQuestion,
  SOFT_CURE_QUESTION_RULES,
} from '../core/cure.ts';
import { isHardSck624Item, scanSck624SelfCheck } from '../core/gate.ts';
import {
  runDeterministicCureAudit,
  checkStandingCountSync,
  expectedStandingForCount,
} from '../core/panel_cure_audit.ts';
import {
  ert386,
  rd386,
  runRereadAndGate,
  syncPostSendBackJudgmentLines,
} from '../core/panel_pipeline.ts';
import { classifySendBackEvictionTier } from '../core/sendback.ts';
import {
  applyErt386AndCpdSync,
  stagePanelCuring,
  stageAltAccept,
  stageAltCure,
  stageAltEnforce,
  stageAltFum,
  stageAltJudge,
  stageAltLateGate,
  stageAltRereadGate,
  stageAltSendback,
  stageScorePanel,
} from '../orchestrator/stages_panel.ts';
import {
  buildRecordDebateRowBody,
  formatDebateMarkdown,
  stagePersistAndDrive,
} from '../orchestrator/stages_persist.ts';
import {
  KJV_CANONICAL_BOOKS,
  checkC3Presses,
  extractVerseRefsFromTexts,
  extractVersesForStrongTag,
  harvestPressesWithMeans,
  normalizeCanonicalKjvBook,
  resolveMissingVerseStatus,
  scanAndVerifyCitations,
  stageGrounding,
} from '../orchestrator/stages_rounds.ts';
import { createLiveDbTransport } from '../orchestrator/transports.ts';
import type {
  DebateCheckpoint,
  JudgeSeatOutcome,
  LlmCallRequest,
  LlmCallResponse,
  OrchestratorTransports,
  SeatSpec,
} from '../orchestrator/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '../../../..');

let passed = 0;
let failed = 0;

function check(id: string, desc: string, cond: boolean, detail = ''): void {
  if (cond) {
    passed++;
    console.log(`  [PASS] ${id}: ${desc}${detail ? ` (${detail})` : ''}`);
  } else {
    failed++;
    console.error(`  [FAIL] ${id}: ${desc}${detail ? ` (${detail})` : ''}`);
  }
}

function makeSeat(seat: string, provider: string, api_model: string, fam: string): SeatSpec {
  return {
    seat,
    provider,
    api_model,
    fam,
    family_group: fam,
    max_tokens: 65536,
    base_url: 'https://example.invalid',
  };
}

function makeOutcome(overrides: Partial<JudgeSeatOutcome> = {}): JudgeSeatOutcome {
  return {
    seat: 'sol',
    fam: 'openai',
    api_model: 'gpt-6.1-sol',
    role: 'panel',
    raw_text: '',
    framework_verdict: 'HELD',
    defense_standing: 'PROP-DEPENDENT',
    challenge_standing: 'COLLAPSED',
    conceded_links: 0,
    challenger_conceded_links: 3,
    engine_result_word: null,
    drv_items: [],
    drv_uncured: 0,
    drv_enforced_live: false,
    removed: false,
    removed_reason: null,
    parse_failed: false,
    failed_stage: null,
    truncated: false,
    sb_items: [],
    sb_reply: null,
    gate_items: [],
    gate_reply: null,
    ...overrides,
  };
}

function makeBaseCheckpoint(overrides: Partial<DebateCheckpoint> = {}): DebateCheckpoint {
  return {
    run_token: 'ODV1-wave-b-test',
    debate_id: '00000000-0000-4000-8000-000000000001',
    created_at: '2026-12-07T18:00:00.000Z',
    updated_at: '2026-12-07T18:00:00.000Z',
    stage_cursor: 'SCORE_PANEL',
    status: 'running',
    error: null,
    request: {
      topic: 'Did Joseph father Jesus according to the flesh?',
      defender: { engine: 'opus', profile: 'oracle' },
      challenger: { engine: 'sonnet', profile: 'plain' },
    },
    flags: {
      shadow_mode: false,
      dry_run: false,
      enforce_drv: true,
      skip_drive: true,
      skip_db: false,
      regrade: false,
      lazy_accept: false,
    },
    seats: {
      defender: makeSeat('opus', 'anthropic', 'claude-opus-5-5', 'anthropic'),
      challenger: makeSeat('sonnet', 'anthropic', 'claude-sonnet-5-5', 'anthropic'),
      judges: [
        makeSeat('qwen4max', 'qwen', 'qwen4-max', 'qwen'),
        makeSeat('sol', 'openai', 'gpt-6.1-sol', 'openai'),
        makeSeat('chatgpt', 'openai', 'gpt-6.1-terra', 'openai'),
      ],
      panel_expected: ['qwen4max', 'sol', 'chatgpt'],
      reserve: makeSeat('ergo', 'openrouter', 'amazon/ergo-1.0', 'amazon'),
      alternates: [
        makeSeat('glm54', 'zai', 'glm-5.4', 'zai'),
        makeSeat('neon', 'gemini', 'gemini-4-neon', 'gemini'),
      ],
      enforcer: makeSeat('sol62', 'openai', 'gpt-6.2-sol', 'openai'),
      backup_enforcers: [makeSeat('grok', 'xai', 'grok-4.7', 'xai')],
      judge_order_version: 20,
    },
    arsenal: {
      oracle_side: 'defender',
      sights: [],
      conclusions: [],
      guards: [],
      prompt_blocks: {},
    },
    rounds: {
      CR1: '1. D1: Joseph is the named Davidic father.\n[L1] Romans 1:3 "seed of David according to the flesh".',
      DR1: '1. C1: Matthew 1:25 excludes union.\n[L1] Matthew 1:25 "knew her not till".',
      CR2: 'UNSUPPORTED-L4 PREMISES:\n1. LINK 1: Mary had no man.\nPREMISE COUNT: 1',
      DR2: 'UNSUPPORTED-L4 PREMISES:\n1. LINK 1: Joseph knew Mary.\nPREMISE COUNT: 1',
      CR3: 'LINK 1: SUPPORTED -- [L1] Romans 1:3\nCHALLENGER\'S UNSUPPORTED-L4 PREMISES:\n1. LINK 1: Mary had no man.\nPREMISE COUNT: 1',
      DR3: 'LINK 1: SUPPORTED -- [L1] Matthew 1:25',
      CR4: '## ANSWER: Matthew 1:25 -- D1 --\n[L1] Matthew 1:25 bounds abstinence.',
      DR4: '## ANSWER: Romans 1:3 -- C1 --\n[L1] Romans 1:3 is legal descent.',
    },
    round_records: [],
    synthesis: 'Synthesis text.',
    grounding_summary: {},
    grounding_full: {
      citation_block: 'CITATION CHECK: 10 of 10 verified (0 mismatches).',
      citation_check: {
        checked: 10,
        bad: 0,
        exact: 10,
        citation_block: 'CITATION CHECK: 10 of 10 verified (0 mismatches).',
      },
    },
    posture_accepted: { qwen4max: true, sol: true, chatgpt: true, ergo: true, glm54: true, neon: true },
    posture_exchanges: {
      ergo: { seat: 'ergo', status: 'ACCEPT', placed: true, first_reply: 'I ACCEPT', exchange: [] },
    },
    panel_prompts: [],
    panel_judgments: [],
    alt1_judgments: [],
    alt2_judgments: [],
    alt3_judgments: [],
    enforcer_log: [],
    call_costs: [],
    enforcer_state: { review_notes: [], sb_items: [], gate_items: [] },
    panel_meta: {},
    ...overrides,
  };
}

function makeMockTransports(overrides: Partial<OrchestratorTransports> = {}): OrchestratorTransports {
  const base: OrchestratorTransports = {
    llm: {
      async call(req: LlmCallRequest): Promise<LlmCallResponse> {
        return {
          text: 'VERDICT: HELD',
          raw: {},
          prompt_tokens: 100,
          completion_tokens: 40,
          cost_usd: 0.001,
          finish_reason: 'stop',
          model: req.model,
        };
      },
    },
    db: {
      async loadCheckpoint() { return null; },
      async saveCheckpoint() {},
      async loadJudgeLineup() { return {}; },
      async loadModelConfigs() { return []; },
      async loadArsenal() { return { sights: [], conclusions: [], guards: [] }; },
      async loadModelPrices() { return []; },
      async readKjvVerses() { return []; },
      async readOriginalWords() { return []; },
      async readStrongCounts() { return []; },
      async recordDebateRow() { return { id: '00000000-0000-4000-8000-000000000001', recorded: true }; },
      async recordDebateRowTokens() { return { run_cost_usd: 0.1 }; },
      async recordDebateJudgment() { return { ok: true, id: 1400, recorded: true, truncated: false, operation: 'inserted' }; },
      async recordEnforcerLog() { return { ok: true, written: 1 }; },
      async recordPanelSubstitution() { return { ok: true }; },
      async recordPanelAlternates() { return { ok: true, written: true }; },
      async deriveDebateOutcome() { return { ok: true, written: true, outcome: 'DEFENDER WINS', panel_verdict: 'HELD 2-0' }; },
      async readRegradeSource() { return null; },
      async recordDebateError() {},
      async updateDebateRowPostPanel() { return { ok: true, updated: true }; },
    },
    drive: {
      async createTextFile() { return { id: 'drive-file-1', fileId: 'drive-file-1', url: 'https://drive.invalid/1' }; },
      async uploadMarkdown() { return { id: 'drive-file-1', fileId: 'drive-file-1', url: 'https://drive.invalid/1' }; },
    },
  };
  return {
    llm: overrides.llm || base.llm,
    db: { ...base.db, ...(overrides.db || {}) },
    drive: overrides.drive || base.drive,
  };
}

async function main(): Promise<void> {
  console.log(`=== Phase 8 Wave B (v${SERVICE_VERSION}) Comprehensive Unit Suite ===\n`);

  // ---------------------------------------------------------------------------
  // 1. Version & Explicit ENF_STATUS Contracts
  // ---------------------------------------------------------------------------
  console.log('1. Version & Explicit ENF_STATUS Contracts');
  check(
    'WB-01',
    'SERVICE_VERSION >= 0.14.0 (0.15.0), ENF_STATUS[K-U] === LIVE, K-G6 === LIVE (soft), K-K === TRIAL',
    /^0\.(?:1[4-9]|[2-9]\d+)\.\d+$/.test(SERVICE_VERSION) &&
      ENF_STATUS['K-U'] === 'LIVE' &&
      ENF_STATUS['K-G6'] === 'LIVE' &&
      ENF_STATUS['K-K'] === 'TRIAL' &&
      enfLive({ rule: 'K-U' }) === true &&
      SOFT_CURE_QUESTION_RULES.has('K-G6'),
    `ver=${SERVICE_VERSION} K-U=${ENF_STATUS['K-U']} K-G6=${ENF_STATUS['K-G6']} K-K=${ENF_STATUS['K-K']}`,
  );

  // ---------------------------------------------------------------------------
  // 2. BUG-TS4-4: rd386 / ert386 n8n LIB[1286] Parity & AUDIT v61 Stamp
  // ---------------------------------------------------------------------------
  console.log('\n2. BUG-TS4-4: rd386 / ert386 n8n LIB[1286] Parity & AUDIT v61 Stamp');
  {
    const rawDefWins = [
      '## RULING ON EACH LINK',
      'D1 vs C1: STANDS',
      'D2 vs C2: CHALLENGER LINK BROKEN',
      'CONCEDED LINKS: 0',
      'CHALLENGER CONCEDED LINKS: 3',
      'DEFENSE STANDING: PROP-DEPENDENT',
      'CHALLENGE STANDING: COLLAPSED',
      'KEYSTONE: D1 -- STANDS -- [L1] Romans 1:3',
      'VERDICT: HELD',
      'RESULT: UNDERDETERMINED',
    ].join('\n');
    const rDef = ert386(rawDefWins, 'sol', {
      verdict_tag: 'HELD',
      defense_standing: 'PROP-DEPENDENT',
      challenge_standing: 'COLLAPSED',
      conceded_links: 0,
      challenger_conceded_links: 3,
    });

    const rawHeld0v0 = [
      'D1 vs C1: STANDS',
      'CONCEDED LINKS: 0',
      'CHALLENGER CONCEDED LINKS: 0',
      'DEFENSE STANDING: SELF-SUPPORTED',
      'CHALLENGE STANDING: SELF-SUPPORTED',
      'KEYSTONE: D1 -- STANDS -- [L1] Romans 1:3',
      'VERDICT: HELD',
      'RESULT: DEFENDER WINS',
    ].join('\n');
    const r0v0 = ert386(rawHeld0v0, 'grok', {
      verdict_tag: 'HELD',
      defense_standing: 'SELF-SUPPORTED',
      challenge_standing: 'SELF-SUPPORTED',
      conceded_links: 0,
      challenger_conceded_links: 0,
    });

    const rawHeldCollapsed = [
      'D1 vs C1: STANDS',
      'CONCEDED LINKS: 2',
      'CHALLENGER CONCEDED LINKS: 0',
      'DEFENSE STANDING: COLLAPSED',
      'CHALLENGE STANDING: SELF-SUPPORTED',
      'KEYSTONE: D1 -- STANDS -- [L1] Romans 1:3',
      'VERDICT: HELD',
      'RESULT: DEFENDER WINS',
    ].join('\n');
    const rHeldCollapsed = ert386(rawHeldCollapsed, 'grok', {
      verdict_tag: 'HELD',
      defense_standing: 'COLLAPSED',
      challenge_standing: 'SELF-SUPPORTED',
      conceded_links: 2,
      challenger_conceded_links: 0,
    });

    check(
      'WB-02',
      'rd386/ert386 Clause A (HELD, Wave AT Ruling 122): 0v3 and 0v0 surviving Defender -> DEFENDER WINS; COLLAPSED Defender vs surviving Challenger -> CHALLENGER WINS',
      rDef.word === 'DEFENDER WINS' &&
        r0v0.word === 'DEFENDER WINS' &&
        rHeldCollapsed.word === 'CHALLENGER WINS',
      `0v3=${rDef.word} 0v0=${r0v0.word} collapsed=${rHeldCollapsed.word}`,
    );

    const rawBrokenChalOnly = [
      'D1 vs C1: STANDS',
      'D2 vs C2: CHALLENGER LINK BROKEN',
      'CONCEDED LINKS: 0',
      'CHALLENGER CONCEDED LINKS: 4',
      'DEFENSE STANDING: SELF-SUPPORTED',
      'CHALLENGE STANDING: COLLAPSED',
      'KEYSTONE: D1 -- STANDS -- [L1] Romans 1:3',
      'VERDICT: BROKEN',
      'RESULT: DEFENDER WINS',
    ].join('\n');
    const rChalOnly = ert386(rawBrokenChalOnly, 'sol', {
      verdict_tag: 'BROKEN',
      defense_standing: 'SELF-SUPPORTED',
      challenge_standing: 'COLLAPSED',
      conceded_links: 0,
      challenger_conceded_links: 4,
    });

    const rawBrokenCloseCon = [
      'D1 vs C1: STANDS',
      'D2 vs C2: STANDS',
      'CONCEDED LINKS: 0',
      'CHALLENGER CONCEDED LINKS: 0',
      'DEFENSE STANDING: SELF-SUPPORTED',
      'CHALLENGE STANDING: SELF-SUPPORTED',
      'KEYSTONE: D1 -- BROKEN -- [L1] Matthew 1:25',
      'VERDICT: BROKEN',
      'RESULT: CHALLENGER WINS',
    ].join('\n');
    const rCloseCon = ert386(
      rawBrokenCloseCon,
      'qwen4max',
      {
        verdict_tag: 'BROKEN',
        defense_standing: 'SELF-SUPPORTED',
        challenge_standing: 'SELF-SUPPORTED',
        conceded_links: 0,
        challenger_conceded_links: 0,
      },
      [{ side: 'challenger', link: 3 }],
    );

    const rawBrokenDefLost = [
      'D1 vs C1: DEFENDER LINK BROKEN',
      'D2 vs C2: DEFENDER LINK BROKEN',
      'CONCEDED LINKS: 3',
      'CHALLENGER CONCEDED LINKS: 0',
      'DEFENSE STANDING: COLLAPSED',
      'CHALLENGE STANDING: SELF-SUPPORTED',
      'KEYSTONE: D1 -- BROKEN -- [L1] Matthew 1:25',
      'VERDICT: BROKEN',
      'RESULT: CHALLENGER WINS',
    ].join('\n');
    const rDefLost = ert386(rawBrokenDefLost, 'sol', {
      verdict_tag: 'BROKEN',
      defense_standing: 'COLLAPSED',
      challenge_standing: 'SELF-SUPPORTED',
      conceded_links: 3,
      challenger_conceded_links: 0,
    });

    check(
      'WB-03',
      'rd386/ert386 Clause B (Wave AT Ruling 122 tag-agnostic Option 1): chal-only break with surviving Defender -> DEFENDER WINS; confirmed challenger close-contradiction -> UNDERDETERMINED; genuine defender break + broken keystone -> CHALLENGER WINS',
      rChalOnly.word === 'DEFENDER WINS' &&
        rCloseCon.word === 'UNDERDETERMINED' &&
        rDefLost.word === 'CHALLENGER WINS',
      `chalOnly=${rChalOnly.word} closeCon=${rCloseCon.word} defLost=${rDefLost.word}`,
    );

    const rawKeystoneStands = [
      'D1 vs C1: DEFENDER LINK BROKEN',
      'D2 vs C2: DEFENDER LINK BROKEN',
      'CONCEDED LINKS: 3',
      'CHALLENGER CONCEDED LINKS: 0',
      'DEFENSE STANDING: COLLAPSED',
      'CHALLENGE STANDING: SELF-SUPPORTED',
      'KEYSTONE: D1 -- STANDS -- [L1] Romans 1:3',
      'VERDICT: BROKEN',
      'RESULT: CHALLENGER WINS',
    ].join('\n');
    const rKsStands = ert386(rawKeystoneStands, 'grok', {
      verdict_tag: 'BROKEN',
      defense_standing: 'COLLAPSED',
      challenge_standing: 'SELF-SUPPORTED',
      conceded_links: 3,
      challenger_conceded_links: 0,
    });
    const rawKeystoneStandsNonCollapsed = [
      'D1 vs C1: DEFENDER LINK BROKEN',
      'CONCEDED LINKS: 1',
      'CHALLENGER CONCEDED LINKS: 0',
      'DEFENSE STANDING: PROP-DEPENDENT',
      'CHALLENGE STANDING: SELF-SUPPORTED',
      'KEYSTONE: D1 -- STANDS -- [L1] Romans 1:3',
      'VERDICT: BROKEN',
      'RESULT: CHALLENGER WINS',
    ].join('\n');
    const rKsStandsNonCollapsed = ert386(rawKeystoneStandsNonCollapsed, 'grok', {
      verdict_tag: 'BROKEN',
      defense_standing: 'PROP-DEPENDENT',
      challenge_standing: 'SELF-SUPPORTED',
      conceded_links: 1,
      challenger_conceded_links: 0,
    });
    check(
      'WB-04',
      'rd386/ert386 Clause C (Wave AT Ruling 122): COLLAPSED defender + surviving challenger -> CHALLENGER WINS even with KEYSTONE STANDS; non-collapsed defender with KEYSTONE STANDS + DEFENDER LINK BROKEN -> UNDERDETERMINED',
      rKsStands.word === 'CHALLENGER WINS' &&
        rKsStandsNonCollapsed.word === 'UNDERDETERMINED' &&
        /DEFENDER LINK BROKEN|KEYSTONE/i.test(String(rKsStandsNonCollapsed.why || '')) &&
        rDefLost.word === 'CHALLENGER WINS',
      `ksStandsCol=${rKsStands.word} ksStandsProp=${rKsStandsNonCollapsed.word}/${rKsStandsNonCollapsed.why}`,
    );

    // Wave AR (Ruling 112): 1v1 PROP-DEPENDENT HELD (1 strike survives) -> DEFENDER WINS; 2v2 COLLAPSED HELD -> UNDERDETERMINED
    const rSurv1v1 = rd386({
      verdict: 'HELD',
      dst: 'PROP-DEPENDENT',
      cst: 'PROP-DEPENDENT',
      cd: 1,
      cc: 1,
      col: [{ link: 'D1 vs C1', grade: 'STANDS' }],
      retracted: [],
      key: 'KEYSTONE: D1 -- STANDS',
    });
    const rCol2v2 = rd386({
      verdict: 'HELD',
      dst: 'COLLAPSED',
      cst: 'COLLAPSED',
      cd: 2,
      cc: 2,
      col: [{ link: 'D1 vs C1', grade: 'STANDS' }],
      retracted: [],
      key: 'KEYSTONE: D1 -- STANDS',
    });
    check(
      'WB-05',
      'rd386 Clause D (Wave AR Ruling 112): HELD PROP-DEPENDENT 1v1 -> DEFENDER WINS; COLLAPSED 2v2 -> UNDERDETERMINED',
      rSurv1v1.word === 'DEFENDER WINS' && rSurv1v1.tie === false && rCol2v2.word === 'UNDERDETERMINED',
      `surv1v1=${rSurv1v1.word}/tie=${rSurv1v1.tie} col2v2=${rCol2v2.word}`,
    );

    // WB-06: ert386 stamps [AUDIT v61: ENGINE RESULT ...] idempotently + stageScorePanel sweep + formatDebateMarkdown strips AUDIT v61
    const e1 = ert386(
      rawDefWins,
      'sol',
      {
        verdict_tag: 'HELD',
        defense_standing: 'PROP-DEPENDENT',
        challenge_standing: 'COLLAPSED',
        conceded_links: 0,
        challenger_conceded_links: 3,
      },
      [],
      { skipIfIdentical: true },
    );
    const e2 = ert386(
      e1.updatedRaw,
      'sol',
      {
        verdict_tag: 'HELD',
        defense_standing: 'PROP-DEPENDENT',
        challenge_standing: 'COLLAPSED',
        conceded_links: 0,
        challenger_conceded_links: 3,
      },
      [],
      { skipIfIdentical: true },
    );
    const auditMatches = (e2.updatedRaw.match(/\[AUDIT v61: ENGINE RESULT/g) || []).length;

    const zeroSbOutcome = applyErt386AndCpdSync(
      makeOutcome({
        seat: 'sol',
        raw_text: rawDefWins,
        engine_result_word: null,
      }),
      null,
      [],
    );

    const cpScoreIn = makeBaseCheckpoint({
      panel_judgments: [
        makeOutcome({ seat: 'sol', raw_text: rawDefWins, engine_result_word: null }),
        makeOutcome({ seat: 'chatgpt', raw_text: rawDefWins, engine_result_word: null }),
      ],
    });
    const cpScored = stageScorePanel(cpScoreIn);
    const md = formatDebateMarkdown({
      ...cpScored,
      panel_judgments: cpScored.panel_judgments.map(j => ({
        ...j,
        raw_text: `${j.raw_text}\n(AUDIT v61: synthetic paren marker)\n`,
      })),
    });

    check(
      'WB-06',
      'ert386 stamps [AUDIT v61: ENGINE RESULT] idempotently onto raw_text, stageScorePanel sweeps 0-sendback seats, and formatDebateMarkdown strips [AUDIT v61] & (AUDIT v61:',
      e1.updatedRaw !== rawDefWins &&
        e1.word === 'DEFENDER WINS' &&
        e1.updatedRaw.includes('[AUDIT v61: ENGINE RESULT') &&
        e1.updatedRaw.includes('WORD: DEFENDER WINS') &&
        e2.updatedRaw === e1.updatedRaw &&
        auditMatches === 1 &&
        zeroSbOutcome.engine_result_word === 'DEFENDER WINS' &&
        zeroSbOutcome.raw_text.includes('[AUDIT v61: ENGINE RESULT') &&
        cpScored.panel_judgments.every(
          j => j.engine_result_word === 'DEFENDER WINS' && j.raw_text.includes('[AUDIT v61: ENGINE RESULT'),
        ) &&
        !md.includes('[AUDIT v61:') &&
        !md.includes('(AUDIT v61:'),
      `e1Word=${e1.word} auditMatches=${auditMatches} scoreWords=${cpScored.panel_judgments.map(j => j.engine_result_word).join(',')}`,
    );
  }

  // ---------------------------------------------------------------------------
  // 3. L = L_raw - void_count Effective Premise Denominator
  // ---------------------------------------------------------------------------
  console.log('\n3. L = L_raw - void_count Effective Premise Denominator');
  {
    const neonLikeText = [
      'CHALLENGER CONCEDED LINKS: 3',
      'RULING -- Challenger Premise 1 -- UNEXHIBITED',
      'RULING -- Challenger Premise 2 -- UNEXHIBITED',
      'RULING -- Challenger Premise 3 -- UNEXHIBITED',
      'RULING -- Challenger Premise 4 -- VOID',
      'RULING -- Challenger Premise 5 -- SPARED',
      'RULING -- Challenger Premise 6 -- VOID',
      'DEFENSE STANDING: SELF-SUPPORTED (L=6, c=0)',
      'CHALLENGE STANDING: COLLAPSED (L=4, c=3)',
      'CONCEDED LINKS: 0',
      'KEYSTONE: D1 -- STANDS -- [L1] Romans 1:3',
      'VERDICT: HELD',
    ].join('\n');
    const { voidCount: voidCnt, maxPremise: maxPrem } = countVoidPremisesForSide(
      neonLikeText.split('\n'),
      'CHALLENGER',
    );
    const lEffSub = computeEffectivePremiseDenominator(4, voidCnt, maxPrem);
    const lEffRaw = computeEffectivePremiseDenominator(6, voidCnt, maxPrem);
    const stand6v2 = expectedStandingForCount(3, 6, 2);
    const stand4v0 = expectedStandingForCount(3, 4, 0);

    check(
      'WB-07',
      'countVoidPremisesForSide=2 & computeEffectivePremiseDenominator avoids double-subtraction (L=4 -> 4, L=6 -> 4, both COLLAPSED at c=3)',
      voidCnt === 2 &&
        lEffSub === 4 &&
        lEffRaw === 4 &&
        stand6v2 === 'COLLAPSED' &&
        stand4v0 === 'COLLAPSED',
      `voidCnt=${voidCnt} lEff(4)=${lEffSub} lEff(6)=${lEffRaw} stand=${stand6v2}`,
    );

    const kcsNeon = checkStandingCountSync(neonLikeText);
    const kcsRaw6 = checkStandingCountSync(neonLikeText.replace('CHALLENGE STANDING: COLLAPSED (L=4, c=3)', 'CHALLENGE STANDING: COLLAPSED (L=6, c=3)'));
    const badStandingText = [
      'CONCEDED LINKS: 1',
      'CHALLENGER CONCEDED LINKS: 0',
      'DEFENSE STANDING: COLLAPSED (L=6, c=1)',
      'CHALLENGE STANDING: SELF-SUPPORTED (L=6, c=0)',
      'VERDICT: BROKEN',
    ].join('\n');
    const kcsBad = checkStandingCountSync(badStandingText);
    const sckNeon = scanSck624SelfCheck(neonLikeText, 0, 3);

    check(
      'WB-08',
      'checkStandingCountSync & scanSck624SelfCheck accept L=4/c=3 and L=6/c=3 (2 VOIDs) as COLLAPSED, while flagging bogus L=6/c=1 (0 VOIDs) -> COLLAPSED',
      kcsNeon.length === 0 &&
        kcsRaw6.length === 0 &&
        kcsBad.length >= 1 &&
        !sckNeon.some(it => it.rule === 'E-SCK' && /CHALLENGER/i.test(it.key)),
      `kcsNeon=${kcsNeon.length} kcsRaw6=${kcsRaw6.length} kcsBad=${kcsBad.length} sckNeon=${sckNeon.length}`,
    );
  }

  // ---------------------------------------------------------------------------
  // 4. BUG-TS4-5: K-V side detection, UNSUPPORTED-L4 PREMISES slice, withdrewVoid
  // ---------------------------------------------------------------------------
  console.log('\n4. BUG-TS4-5: K-V side detection, UNSUPPORTED-L4 PREMISES slice, withdrewVoid');
  {
    const cr3WithPriorList = [
      'LINK 1: SUPPORTED -- [L1] Romans 1:3',
      '1. Joseph is called "thy father" by Mary at Luke 2:48.',
      '2. Joseph is called husband at Matthew 1:19.',
      '3. Matthew 1:16 is passive.',
      '4. Earlier numbered item mentioning "thy father" and "biological paternity".',
      '',
      "CHALLENGER'S UNSUPPORTED-L4 PREMISES:",
      '1. LINK 1: Mary had no man at conception.',
      '2. LINK 2: The Holy Ghost begat flesh.',
      '3. LINK 3: Legal adoption transmits seed.',
      '4. LINK 4: The genealogy in Matthew skips paternity.',
      '5. LINK 5: Espousal excludes union.',
      '6. LINK 6: Silence on union proves non-union.',
      'PREMISE COUNT: 6',
    ].join('\n');

    const dr2Empty = 'UNSUPPORTED-L4 PREMISES:\n1. LINK 1: Joseph knew Mary within espousal.\nPREMISE COUNT: 1';

    // Ergo-style bulleted VOID under CHALLENGER CONCEDED LINKS + Neon-style RULING -- Challenger Premise 4 -- VOID
    const neonCleanJudge = [
      'CONCEDED LINKS: 0',
      'CHALLENGER CONCEDED LINKS: 1',
      'RULING -- Challenger Premise 4 -- VOID -- CLAIM: "her father word" -- NAMED BY: Defender in CR3.',
      'VERDICT: HELD',
    ].join('\n');
    const ergoBulletedJudge = [
      'CONCEDED LINKS: 0',
      'CHALLENGER CONCEDED LINKS: 2',
      '- Premise 4: VOID (claimed "genealogy" was not stated). Premise 6: VOID (claimed "non-union" was not stated).',
      'VERDICT: HELD',
    ].join('\n');

    const auditNeon = runDeterministicCureAudit(neonCleanJudge, {
      rounds: { CR3: cr3WithPriorList, DR2: dr2Empty },
    });
    const kvNeon = auditNeon.items.filter(it => it.rule === 'K-V');

    const auditErgo = runDeterministicCureAudit(ergoBulletedJudge, {
      rounds: { CR3: cr3WithPriorList, DR2: dr2Empty },
    });
    const kvErgo = auditErgo.items.filter(it => it.rule === 'K-V');

    check(
      'WB-09',
      'BUG-TS4-5 K-V audit detects CHALLENGER side on both RULING card and bulleted multi-premise lines, with 0 false K-V on absent phrase',
      kvNeon.length === 0 &&
        kvErgo.length === 2 &&
        kvErgo.every(it => it.side === 'CHALLENGER'),
      `kvNeon=${kvNeon.length} kvErgo=${kvErgo.length} sides=${kvErgo.map(it => it.side).join(',')}`,
    );

    // WB-10: Cure verification slices CR3 to CHALLENGER'S UNSUPPORTED-L4 PREMISES & passes verbatim quote
    const kvItem = {
      rule: 'K-V',
      link: 'Premise 4',
      side: 'CHALLENGER',
      line: 'RULING -- Challenger Premise 4 -- VOID',
      why: 'Verify Challenger Premise 4 verbatim from CR3.',
      status: 'UNCURED' as const,
      live: true,
    };
    const kvGoodReply =
      'CURE 1: Premise 4 -- Verbatim from CR3 CHALLENGER\'S UNSUPPORTED-L4 PREMISES: "The genealogy in Matthew skips paternity." That charge goes beyond the quote, so the VOID ruling stands.';
    const evGood = evaluateCureReplySubstance(
      [kvItem],
      kvGoodReply,
      { rounds: { CR3: cr3WithPriorList, DR2: dr2Empty } },
    );
    check(
      'WB-10',
      'BUG-TS4-5 K-V cure slices CHALLENGER UNSUPPORTED-L4 PREMISES (ignoring earlier numbered 4.) and passes verbatim Premise 4 quote',
      evGood.items[0]?.status === 'CURED',
      `status=${evGood.items[0]?.status} reason=${evGood.items[0]?.cure_reason}`,
    );

    // WB-11: Negative control -- fabricated quote containing "her father word stands" + unquoted "VOID ruling stands" MUST stay UNCURED
    const kvFabricatedReply =
      'CURE 1: Premise 4 -- Challenger Premise 4 says "her father word stands in Matthew 1" and therefore the VOID ruling stands without withdrawal.';
    const evBad = evaluateCureReplySubstance(
      [kvItem],
      kvFabricatedReply,
      { rounds: { CR3: cr3WithPriorList, DR2: dr2Empty } },
    );
    check(
      'WB-11',
      'BUG-TS4-5 K-V negative control: fabricated quote containing "stands" + unquoted "VOID ruling stands" MUST stay UNCURED',
      evBad.items[0]?.status === 'UNCURED',
      `status=${evBad.items[0]?.status} reason=${evBad.items[0]?.cure_reason}`,
    );
  }

  // ---------------------------------------------------------------------------
  // 5. WALL-14668: pkgRCD syncPostSendBackJudgmentLines
  // ---------------------------------------------------------------------------
  console.log('\n5. WALL-14668: pkgRCD syncPostSendBackJudgmentLines');
  {
    const rawForcedBoth = [
      'D1 vs C1: CHALLENGER LINK BROKEN -- Challenger failed to answer Romans 1:3.',
      'FORCED: D1 vs C1 -- MEANS [DR1]: "no human father" -- ANSWER [CR1]: "Romans 1:3" -- Defender forced on seed.',
      'FORCED: D1 vs C1 -- MEANS [CR1]: "seed of David" -- ANSWER [DR1]: "Matthew 1:25" -- Challenger forced on knowing.',
      'RULING -- defender premise 6 and D6 -- UNEXHIBITED AND BROKEN',
      'RULING -- defender premise 5 and D5 -- SPARED (pkgRCD) AND BROKEN',
      'RULING -- D1 -- BROKEN',
      'APPLIED: D1 was pressed without answer; so D1 BROKEN.',
      'CONCEDED LINKS: 0',
      'CHALLENGER CONCEDED LINKS: 1',
      'DEFENSE STANDING: SELF-SUPPORTED',
      'CHALLENGE STANDING: PROP-DEPENDENT',
      'VERDICT: HELD',
    ].join('\n');

    const syncedA = syncPostSendBackJudgmentLines(rawForcedBoth);
    const txtA = syncedA.text;

    // Reverse check: DEFENDER LINK BROKEN should retract Challenger-side FORCED ([CR1]) and preserve Defender-side FORCED ([DR1])
    const rawForcedRev = [
      'D1 vs C1: DEFENDER LINK BROKEN -- Defender failed.',
      'FORCED: D1 vs C1 -- MEANS [DR1]: "no human father" -- ANSWER [CR1]: "Romans 1:3" -- Defender forced.',
      'FORCED: D1 vs C1 -- MEANS [CR1]: "seed of David" -- ANSWER [DR1]: "Matthew 1:25" -- Challenger forced.',
      'VERDICT: BROKEN',
    ].join('\n');
    const syncedB = syncPostSendBackJudgmentLines(rawForcedRev);
    const txtB = syncedB.text;

    check(
      'WB-12',
      'WALL-14668 side-aware FORCED retraction: CHALLENGER LINK BROKEN retracts Defender FORCED ([DR1]) & preserves Challenger FORCED ([CR1]); DEFENDER LINK BROKEN does exact inverse',
      syncedA.retracted_forced === 1 &&
        /RETRACTED: FORCED D1 vs C1.*CHALLENGER LINK BROKEN.*pkgRCD/i.test(txtA) &&
        !/MEANS \[DR1\]/i.test(txtA) &&
        /^FORCED: D1 vs C1 -- MEANS \[CR1\]/im.test(txtA) &&
        syncedB.retracted_forced === 1 &&
        /RETRACTED: FORCED D1 vs C1.*DEFENDER LINK BROKEN.*pkgRCD/i.test(txtB) &&
        /^FORCED: D1 vs C1 -- MEANS \[DR1\]/im.test(txtB) &&
        !/MEANS \[CR1\]/i.test(txtB),
      `retractedA=${syncedA.retracted_forced} retractedB=${syncedB.retracted_forced}`,
    );

    const rawMultiCard = [
      'D1 vs C1: CHALLENGER LINK BROKEN -- D1 stands.',
      'D5 vs C5: UNDERDETERMINED -- neither proved.',
      'D6 vs C6: UNDERDETERMINED -- neither proved.',
      'RULING -- defender premise 6 and D6 -- UNEXHIBITED AND BROKEN',
      'RULING -- defender premise 5 and D5 -- SPARED (pkgRCD) AND BROKEN',
      'RULING -- D1 -- BROKEN',
      'APPLIED: D1 was pressed without answer; so D1 BROKEN.',
      'CONCEDED LINKS: 0',
      'VERDICT: HELD',
    ].join('\n');
    const syncedC = syncPostSendBackJudgmentLines(rawMultiCard);
    const txtC = syncedC.text;
    check(
      'WB-13',
      'WALL-14668 multi-token premise/link cards + bare RULING -- D1 -- BROKEN + APPLIED sync cleanly to STANDS/UNDERDETERMINED (pkgRCD)',
      /RULING -- defender premise 6 and D6 -- SPARED \(pkgRCD\) AND UNDERDETERMINED \(pkgRCD\)/.test(txtC) &&
        /RULING -- defender premise 5 and D5 -- SPARED \(pkgRCD\) AND UNDERDETERMINED \(pkgRCD\)/.test(txtC) &&
        /RULING -- D1 -- STANDS \(pkgRCD\)/.test(txtC) &&
        /APPLIED \[superseded after send-back recompute \(pkgRCD\): grade moved to D1 STANDS\]: D1 was pressed without answer; so D1 BROKEN\./.test(txtC),
      `updatedCards=${syncedC.updated_cards}`,
    );
  }

  // ---------------------------------------------------------------------------
  // 6. WALL-14653 W1 (a)-(c) Hard/Soft Eviction Split + WALL-14658 (a) failed_stage
  // ---------------------------------------------------------------------------
  console.log('\n6. WALL-14653 W1 (a)-(c) Hard/Soft Split + WALL-14658 (a) failed_stage');
  {
    const kg6Item = {
      rule: 'K-G6',
      link: 'D1',
      side: 'DEFENDER',
      line: 'D1: generic summary',
      why: 'Name the specific verse text.',
      status: 'UNCURED' as const,
      live: true,
      four_layer_ok: true,
    };
    const kfItem = {
      rule: 'K-F',
      link: 'D2',
      side: 'DEFENDER',
      line: 'D2: DEFENDER LINK BROKEN',
      why: 'Missing witness.',
      status: 'UNCURED' as const,
      live: true,
      four_layer_ok: true,
    };
    const promptItems = filterCurePromptItems([kg6Item]);
    let cureCalls = 0;
    const cpKg6 = makeBaseCheckpoint({
      stage_cursor: 'PANEL_CURING',
      panel_prompts: [
        { seat: 'sol', fam: 'openai', api_model: 'gpt-6.1-sol', messages: [{ role: 'user', content: 'judge' }] },
      ],
      panel_judgments: [
        makeOutcome({
          seat: 'sol',
          raw_text: 'D1 vs C1: STANDS\nCONCEDED LINKS: 0\nCHALLENGER CONCEDED LINKS: 0\nDEFENSE STANDING: SELF-SUPPORTED\nCHALLENGE STANDING: SELF-SUPPORTED\nVERDICT: HELD',
          drv_items: [kg6Item],
          drv_uncured: 0,
        }),
      ],
    });
    const trKg6 = makeMockTransports({
      llm: {
        async call(req: LlmCallRequest): Promise<LlmCallResponse> {
          cureCalls++;
          return {
            text: 'No change to my generic summary.',
            raw: {},
            prompt_tokens: 50,
            completion_tokens: 10,
            cost_usd: 0.0005,
            finish_reason: 'stop',
            model: req.model,
          };
        },
      },
    });
    const afterKg6 = await stagePanelCuring(cpKg6, trKg6);
    const kg6Out = afterKg6.panel_judgments[0];
    const kg6Log = afterKg6.enforcer_log.find(l => l.seat === 'sol' && l.kind === 'cure' && l.rule === 'K-G6');
    check(
      'WB-14',
      'WALL-14653 W1(a) K-G6 soft 1-time cure: sent once in Cure (no FUM call), enfUncured=0, removed=false, logged as RECORD-ONLY (while K-F stays HARD)',
      isSoftCureQuestion(kg6Item) === true &&
        isSoftCureQuestion(kfItem) === false &&
        promptItems.liveItems.length === 1 &&
        enfUncured([kg6Item]) === 0 &&
        enfUncured([kfItem]) === 1 &&
        cureCalls === 1 &&
        kg6Out.removed === false &&
        kg6Out.drv_uncured === 0 &&
        kg6Log?.cure_status === 'RECORD-ONLY',
      `cureCalls=${cureCalls} removed=${kg6Out.removed} uncured=${kg6Out.drv_uncured} logStatus=${kg6Log?.cure_status}`,
    );

    // WB-14b: Mixed [hard K-F uncured + soft K-G6 uncured] omits K-G6 from BOTH primary FUM & alternate stageAltFum prompts (WB-1)
    let primFumPrompt = '';
    const cpMixedPrim = makeBaseCheckpoint({
      stage_cursor: 'PANEL_CURING',
      panel_prompts: [
        { seat: 'sol', fam: 'openai', api_model: 'gpt-6.1-sol', messages: [{ role: 'user', content: 'judge' }] },
      ],
      panel_judgments: [
        makeOutcome({
          seat: 'sol',
          raw_text: 'D2 vs C2: DEFENDER LINK BROKEN\nCONCEDED LINKS: 0\nCHALLENGER CONCEDED LINKS: 0\nDEFENSE STANDING: SELF-SUPPORTED\nCHALLENGE STANDING: SELF-SUPPORTED\nVERDICT: HELD',
          drv_items: [kfItem, kg6Item],
          drv_uncured: 1,
        }),
      ],
    });
    const trMixedPrim = makeMockTransports({
      llm: {
        async call(req: LlmCallRequest): Promise<LlmCallResponse> {
          if (req.stage.endsWith('_FUM')) {
            primFumPrompt = String(req.messages[req.messages.length - 1]?.content || '');
          }
          return {
            text: 'No change to my lines.',
            raw: {},
            prompt_tokens: 50,
            completion_tokens: 10,
            cost_usd: 0.0005,
            finish_reason: 'stop',
            model: req.model,
          };
        },
      },
    });
    await stagePanelCuring(cpMixedPrim, trMixedPrim);

    let altFumPrompt = '';
    const trMixedAlt = makeMockTransports({
      llm: {
        async call(req: LlmCallRequest): Promise<LlmCallResponse> {
          if (req.stage.endsWith('_FUM')) {
            altFumPrompt = String(req.messages[req.messages.length - 1]?.content || '');
          }
          return {
            text: 'No change.',
            raw: {},
            prompt_tokens: 50,
            completion_tokens: 10,
            cost_usd: 0.0005,
            finish_reason: 'stop',
            model: req.model,
          };
        },
      },
    });
    const accMixed = await stageAltAccept(
      makeBaseCheckpoint({
        stage_cursor: 'ALTERNATE_PASS_1',
        panel_judgments: [
          makeOutcome({ seat: 'qwen4max', removed: true, drv_uncured: 1 }),
          makeOutcome({ seat: 'sol', removed: false }),
          makeOutcome({ seat: 'chatgpt', removed: false }),
        ],
      }),
      trMixedAlt,
      1,
    );
    const mixedAltOutcome = makeOutcome({
      seat: 'ergo',
      fam: 'openrouter',
      api_model: 'amazon/ergo-1.0',
      role: 'alternate',
      raw_text: 'D2 vs C2: DEFENDER LINK BROKEN\nVERDICT: HELD',
      drv_items: [kfItem, kg6Item],
      drv_uncured: 1,
      conversation_messages: [{ role: 'user', content: 'judge' }, { role: 'assistant', content: 'verdict' }],
    });
    await stageAltFum(
      {
        ...accMixed,
        stage_cursor: 'ALT_FUM',
        active_alt_pass: {
          ...accMixed.active_alt_pass!,
          outcomes: [mixedAltOutcome],
          fum_seats: ['ergo'],
          cure_prompts: { ergo: 'CURE PROMPT' },
        },
      },
      trMixedAlt,
    );
    const primFumItems = primFumPrompt.split('FLAGGED ITEMS:')[1] || primFumPrompt;
    const altFumItems = altFumPrompt.split('FLAGGED ITEMS:')[1] || altFumPrompt;
    check(
      'WB-14b',
      'WALL-14653 W1(a) mixed [hard K-F + soft K-G6] omits K-G6 from BOTH primary FUM and alternate stageAltFum prompts while keeping K-F',
      primFumItems.includes('K-F') &&
        !primFumItems.includes('K-G6') &&
        altFumItems.includes('K-F') &&
        !altFumItems.includes('K-G6'),
      `primHasKF=${primFumItems.includes('K-F')} primHasKG6=${primFumItems.includes('K-G6')} altHasKF=${altFumItems.includes('K-F')} altHasKG6=${altFumItems.includes('K-G6')}`,
    );

    // WB-15: E-SCK Hard vs Soft split
    const softSckRaw = [
      'D1 vs C1: STANDS',
      'CONCEDED LINKS: 0',
      'CHALLENGER CONCEDED LINKS: 0',
      'DEFENSE STANDING: PROP-DEPENDENT',
      'CHALLENGE STANDING: SELF-SUPPORTED',
      'KEYSTONE: D1 -- STANDS -- [L1] Romans 1:3',
      'VERDICT: HELD',
      'RESULT: DEFENDER WINS',
    ].join('\n');
    const softRun = runRereadAndGate(
      makeOutcome({ seat: 'sol', raw_text: softSckRaw, removed: false }),
      [{ sid: 'S1', rule: 'E-ANS', item: 'D1', line: 'D1 vs C1: STANDS', why: 'Check D1.' }],
      'SENDBACK: S1 || KEEP || D1 stands.',
      'GATE: G1 || KEEP || no change to standing.', // uncured SOFT E-SCK standing mismatch
      [],
      'ODV1-wave-b-sck-soft',
      'panel',
    );
    const hardSckOutcome = makeOutcome({ seat: 'sol', raw_text: softSckRaw, removed: false });
    const hardRun = runRereadAndGate(
      hardSckOutcome,
      [],
      null,
      'GATE: G1 || KEEP || refusing to fix.', // uncured HARD E-SCK (E-WHL)
      [],
      'ODV1-wave-b-sck-hard',
      'panel',
      {
        extraGateItems: [
          {
            gid: 'G1',
            key: 'WHL|D1',
            src: 'E-WHL',
            kind: 'E-WHL',
            live: true,
            eviction_tier: 'HARD',
            why: 'Which-holds mismatch.',
            lines: ['D1 vs C1: STANDS'],
          },
        ],
      },
    );
    check(
      'WB-15',
      'WALL-14653 W1(b) E-SCK split: SOFT E-SCK (standing/GCA(b)/RTL non-retract/RESULT) logs RECORD-ONLY, never evicts, never Late-Gates; HARD (GCA(a)/RTL retract/E-WHL/E-KSC) still evicts',
      isHardSck624Item({ rule: 'E-GCA', key: 'GCA_PAIR|D1', item: 'D1', why: '', lines: [] }) === true &&
        isHardSck624Item({ rule: 'E-GCA', key: 'GCA_STAND|DEF', item: 'DEF', why: '', lines: [] }) === false &&
        isHardSck624Item({ rule: 'E-RTL', key: 'RTL_RETRACT|D1', item: 'D1', why: '', lines: [] }) === true &&
        isHardSck624Item({ rule: 'E-RTL', key: 'RTL_RESULT_MISMATCH', item: 'RES', why: '', lines: [] }) === false &&
        isHardSck624Item({ rule: 'E-SCK', key: 'DEFENDER', item: 'DEF', why: '', lines: [] }) === false &&
        isHardSck624Item({ rule: 'E-WHL', key: 'WHL|D1', item: 'D1', why: '', lines: [] }) === true &&
        isHardSck624Item({ rule: 'E-KSC', key: 'KSC|D1', item: 'D1', why: '', lines: [] }) === true &&
        softRun.outcome.removed === false &&
        softRun.late_gate_items.length === 0 &&
        softRun.logs.some(l => (l.rule === 'E-GATE' || l.rule === 'E-SCK') && l.cure_status === 'RECORD-ONLY') &&
        hardRun.outcome.removed === true &&
        hardRun.logs.some(l => l.rule === 'E-GATE' && l.cure_status === 'UNCURED'),
      `softRem=${softRun.outcome.removed} softLate=${softRun.late_gate_items.length} hardRem=${hardRun.outcome.removed}`,
    );

    // WB-16: SOFT Send-Back silence vs HARD Send-Back silence
    const cleanRaw = [
      'D1 vs C1: STANDS',
      'CONCEDED LINKS: 0',
      'CHALLENGER CONCEDED LINKS: 0',
      'DEFENSE STANDING: SELF-SUPPORTED',
      'CHALLENGE STANDING: SELF-SUPPORTED',
      'KEYSTONE: D1 -- STANDS -- [L1] Romans 1:3',
      'VERDICT: HELD',
      'RESULT: UNDERDETERMINED',
    ].join('\n');
    const sbSoftSilent = runRereadAndGate(
      makeOutcome({ seat: 'sol', raw_text: cleanRaw, removed: false }),
      [{ sid: 'S1', rule: 'E-RES', item: 'RESULT', line: 'RESULT: UNDERDETERMINED', why: 'Soft result check.' }],
      'NO SENDBACK REPLY', // silent on S1
      null,
      [],
      'ODV1-wave-b-sb-soft',
      'panel',
    );
    const sbHardSilent = runRereadAndGate(
      makeOutcome({ seat: 'sol', raw_text: cleanRaw, removed: false }),
      [{ sid: 'S1', rule: 'E-PREM', item: 'D1', line: 'D1 vs C1: STANDS', why: 'Hard premise error.' }],
      'NO SENDBACK REPLY', // silent on S1
      '', // also silent at Gate
      [],
      'ODV1-wave-b-sb-hard',
      'panel',
    );
    check(
      'WB-16',
      'WALL-14653 W1(c) Send-Back split: SOFT silence (E-RES/E-CHAIN) logs RECORD-ONLY & never evicts; HARD silence (E-PREM) gates & evicts',
      classifySendBackEvictionTier({ sid: 'S1', rule: 'E-RES', line: '' }, false) === 'SOFT' &&
        classifySendBackEvictionTier({ sid: 'S1', rule: 'E-CHAIN', line: '' }, false) === 'SOFT' &&
        classifySendBackEvictionTier({ sid: 'S1', rule: 'E-PREM', line: '' }, false) === 'HARD' &&
        sbSoftSilent.outcome.removed === false &&
        sbSoftSilent.logs.some(l => l.kind === 'send_back' && l.cure_status === 'RECORD-ONLY') &&
        sbHardSilent.outcome.removed === true,
      `softRem=${sbSoftSilent.outcome.removed} hardRem=${sbHardSilent.outcome.removed}`,
    );

    // WB-17: WALL-14658 (a) failed_stage across ALT_JUDGE vs post-parse stages
    const trFailAll = makeMockTransports({
      llm: {
        async call(req: LlmCallRequest): Promise<LlmCallResponse> {
          if (req.stage.includes('_OVERSIGHT')) {
            return {
              text: 'OVERSIGHT: O1.1 -- APPROVE -- [L1] Isaiah 28:10 "precept must be upon precept" | [L3] Malachi 3:6 "For I am the LORD, I change not" | [L4] "precept upon precept" and "I change not" confirm Gate review on this line.',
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
              text: 'ENFORCER: S1.1 -- DISAGREE -- RIGHT: UNDERDETERMINED -- [L1] Isaiah 28:10 "precept must be upon precept" | [L3] Malachi 3:6 "For I am the LORD, I change not" | [L4] "precept upon precept" and "I change not" require Gate review on this line.',
              raw: {},
              prompt_tokens: 50,
              completion_tokens: 20,
              cost_usd: 0.0005,
              finish_reason: 'stop',
              model: req.model,
            };
          }
          throw new Error('simulated timeout');
        },
      },
    });
    const cpAltBase = makeBaseCheckpoint({
      stage_cursor: 'ALTERNATE_PASS_1',
      rounds: {
        D1: 'Isaiah 28:10 "precept must be upon precept" and Malachi 3:6 "For I am the LORD, I change not"',
      },
      verse_sheets: {
        D1: [
          { book: 'Isaiah', chapter: 28, verse: 10, text: 'For precept must be upon precept, precept upon precept; line upon line, line upon line; here a little, and there a little:' },
          { book: 'Malachi', chapter: 3, verse: 6, text: 'For I am the LORD, I change not; therefore ye sons of Jacob are not consumed.' },
        ],
      },
      panel_judgments: [
        makeOutcome({ seat: 'qwen4max', removed: true, drv_uncured: 1 }),
        makeOutcome({ seat: 'sol', removed: false }),
        makeOutcome({ seat: 'chatgpt', removed: false }),
      ],
    });
    cpAltBase.seats.enforcer2 = makeSeat('grok', 'xai', 'grok-4.7', 'xai');
    const acc1 = await stageAltAccept(cpAltBase, trFailAll, 1);
    const jFail = await stageAltJudge(acc1, trFailAll);
    const outJ = jFail.active_alt_pass?.outcomes?.[0];

    const parsedAlt = makeOutcome({
      seat: 'ergo',
      fam: 'openrouter',
      api_model: 'amazon/ergo-1.0',
      role: 'alternate',
      raw_text: cleanRaw,
      parse_failed: false,
      drv_items: [{ rule: 'K-F', link: 'D1', line: 'D1', why: 'w', status: 'UNCURED', live: true, four_layer_ok: true }],
      drv_uncured: 1,
      sb_items: [{ sid: 'S1', rule: 'E-ANS', line: 'D1', why: 'w', four_layer_ok: true }],
    });
    const cFail = await stageAltCure(
      { ...acc1, stage_cursor: 'ALT_CURE', active_alt_pass: { ...acc1.active_alt_pass!, outcomes: [parsedAlt] } },
      trFailAll,
    );
    const fFail = await stageAltFum(
      {
        ...acc1,
        stage_cursor: 'ALT_FUM',
        active_alt_pass: { ...acc1.active_alt_pass!, outcomes: [parsedAlt], fum_seats: ['ergo'], cure_prompts: { ergo: 'P' } },
      },
      trFailAll,
    );
    const eFail = await stageAltEnforce(
      {
        ...acc1,
        stage_cursor: 'ALT_ENFORCE',
        active_alt_pass: { ...acc1.active_alt_pass!, outcomes: [{ ...parsedAlt, drv_uncured: 0, drv_items: [] }] },
      },
      trFailAll,
    );
    const sFail = await stageAltSendback(
      { ...acc1, stage_cursor: 'ALT_SENDBACK', active_alt_pass: { ...acc1.active_alt_pass!, outcomes: [parsedAlt] } },
      trFailAll,
    );
    const rFail = await stageAltRereadGate(
      {
        ...acc1,
        stage_cursor: 'ALT_REREAD_GATE',
        active_alt_pass: {
          ...acc1.active_alt_pass!,
          outcomes: [parsedAlt],
          pending_sb: [{ seat: 'ergo', sb_items: [{ sid: 'S1', rule: 'E-ANS', line: 'MISSING', why: 'w', four_layer_ok: true }], sb_reply: 'SENDBACK: S1 || CHANGE TO: X || y', sb_messages: [], tail: '' }],
        },
      },
      trFailAll,
    );
    const lFail = await stageAltLateGate(
      {
        ...acc1,
        stage_cursor: 'ALT_LATE_GATE',
        active_alt_pass: {
          ...acc1.active_alt_pass!,
          outcomes: [parsedAlt],
          pending_late: [{ seat: 'ergo', role: 'alternate', stage_prefix: 'ALTERNATE_PASS_1', tail: '', late_items: [{ gid: 'G1', key: 'K', src: 'E-APPLY', kind: 'NOT APPLIED', live: true, why: 'w', lines: ['X'], four_layer_ok: true }] }],
        },
      },
      trFailAll,
    );
    const stagesCheck =
      outJ?.parse_failed === true &&
      outJ?.failed_stage === 'ALT_JUDGE' &&
      cFail.active_alt_pass?.outcomes?.[0]?.parse_failed === false &&
      cFail.active_alt_pass?.outcomes?.[0]?.failed_stage === 'ALT_CURE' &&
      fFail.active_alt_pass?.outcomes?.[0]?.parse_failed === false &&
      fFail.active_alt_pass?.outcomes?.[0]?.failed_stage === 'ALT_FUM' &&
      eFail.active_alt_pass?.outcomes?.[0]?.parse_failed === false &&
      eFail.active_alt_pass?.outcomes?.[0]?.failed_stage === 'ALT_ENFORCE' &&
      sFail.active_alt_pass?.outcomes?.[0]?.parse_failed === false &&
      sFail.active_alt_pass?.outcomes?.[0]?.failed_stage === 'ALT_SENDBACK' &&
      rFail.active_alt_pass?.outcomes?.[0]?.parse_failed === false &&
      rFail.active_alt_pass?.outcomes?.[0]?.failed_stage === 'ALT_REREAD_GATE' &&
      lFail.active_alt_pass?.outcomes?.[0]?.parse_failed === false &&
      lFail.active_alt_pass?.outcomes?.[0]?.failed_stage === 'ALT_LATE_GATE';
    check(
      'WB-17',
      'WALL-14658 (a): ALT_JUDGE sets parse_failed=true/failed_stage=ALT_JUDGE; all 6 post-parse stages preserve parse_failed=false with exact failed_stage',
      stagesCheck,
      `J=${outJ?.failed_stage}/${outJ?.parse_failed} C=${cFail.active_alt_pass?.outcomes?.[0]?.failed_stage} E=${eFail.active_alt_pass?.outcomes?.[0]?.failed_stage} LG=${lFail.active_alt_pass?.outcomes?.[0]?.failed_stage}`,
    );
  }

  // ---------------------------------------------------------------------------
  // 7. BUG-TS4-7 (L2CHK Pagination & Per-Tag Verse Binding) + WALL-14679 (B) (C3G)
  // ---------------------------------------------------------------------------
  console.log('\n7. BUG-TS4-7 (L2CHK Pagination & Binding) + WALL-14679 (B) (C3G)');
  {
    const seenUrls: string[] = [];
    const seenHeaders: Array<Record<string, string>> = [];
    let strongRpcMode: 'live' | '404' = 'live';
    const origFetch = globalThis.fetch;
    globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      seenUrls.push(url);
      const hdrs: Record<string, string> = {};
      if (init?.headers && typeof init.headers === 'object') {
        for (const [k, v] of Object.entries(init.headers as Record<string, string>)) {
          hdrs[k.toLowerCase()] = String(v);
        }
      }
      seenHeaders.push(hdrs);
      const offMatch = url.match(/offset=(\d+)/);
      const offset = offMatch ? Number(offMatch[1]) : 0;
      if (url.includes('/rpc/odv1_strong_counts')) {
        if (strongRpcMode === '404') {
          return new Response(JSON.stringify({ code: 'PGRST202', message: 'Could not find function odv1_strong_counts' }), {
            status: 404,
            headers: { 'Content-Type': 'application/json' },
          });
        }
        return new Response(
          JSON.stringify([
            { strongs_number: 'G1080', tokens: 96, verses: 64 },
            { strongs_number: 'G3588', tokens: 20417, verses: 7052 },
            { strongs_number: 'H853', tokens: 10936, verses: 6752 },
          ]),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url.includes('strongs_number=eq.')) {
        if (url.includes('G3588')) {
          return new Response(JSON.stringify([{ strongs_number: 'G3588' }]), {
            status: 206,
            headers: { 'Content-Type': 'application/json', 'Content-Range': '0-0/20417' },
          });
        }
        if (url.includes('H853')) {
          return new Response(JSON.stringify([{ strongs_number: 'H853' }]), {
            status: 206,
            headers: { 'Content-Type': 'application/json', 'Content-Range': '0-0/10936' },
          });
        }
        if (url.includes('G99999')) {
          return new Response('', {
            status: 416,
            headers: { 'Content-Range': '*/0' },
          });
        }
        // Fail-closed test: missing numeric Content-Range
        return new Response(JSON.stringify([]), {
          status: 200,
          headers: { 'Content-Type': 'application/json', 'Content-Range': '*/*' },
        });
      }
      if (url.includes('original_words')) {
        // Simulate 2,350 total rows for a single batch across 3 pages (1000, 1000, 350)
        const total = url.includes('chapter.eq.1') ? 2350 : 120;
        const count = Math.max(0, Math.min(1000, total - offset));
        const rows = Array.from({ length: count }, (_, idx) => ({
          book: 'Matthew',
          chapter: 1,
          verse: 18,
          word_position: offset + idx + 1,
          word: 'word',
          strongs_number: 'G1080',
        }));
        return new Response(JSON.stringify(rows), { status: 200, headers: { 'Content-Type': 'application/json' } });
      }
      return new Response(JSON.stringify([]), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }) as typeof fetch;

    const origWarn18 = console.warn;
    console.warn = () => {};
    try {
      const liveDb = createLiveDbTransport({
        supabaseUrl: 'https://mock.supabase.co',
        anonKey: 'anon-key',
        serviceRoleKey: 'service-key',
      });
      // Pass 25 verses so batching splits into 20 + 5 (<=20 per batch) AND batch 1 paginates 2,350 rows
      const twentyFiveVerses = Array.from({ length: 25 }, (_, i) => ({
        book: 'Matthew',
        chapter: i < 20 ? 1 : 2,
        verse: i + 1,
      }));
      const owRows = await liveDb.readOriginalWords!(twentyFiveVerses);
      // Primary path: odv1_strong_counts RPC returns BOTH exact tokens & distinct verses
      strongRpcMode = 'live';
      const rpcRows = await liveDb.readStrongCounts!(['G1080', 'G3588', 'H853', 'G99999']);
      const rG1080 = rpcRows.find(r => r.strongs_number === 'G1080');
      const rG3588 = rpcRows.find(r => r.strongs_number === 'G3588');
      const rH853 = rpcRows.find(r => r.strongs_number === 'H853');
      const rZero = rpcRows.find(r => r.strongs_number === 'G99999');

      // Fallback path: HTTP 404 on odv1_strong_counts falls back to Prefer:count=exact (tokens only, verses=null)
      strongRpcMode = '404';
      const scRows = await liveDb.readStrongCounts!(['G3588', 'H853', 'G99999']);
      let failClosedThrew = false;
      try {
        await liveDb.readStrongCounts!(['G77777']);
      } catch (err) {
        if (/FAIL-CLOSED readStrongCounts/.test(String(err))) failClosedThrew = true;
      }
      const owUrls = seenUrls.filter(u => u.includes('original_words') && u.includes('or='));
      const scHdrs = seenHeaders.filter(h => h.prefer === 'count=exact' && h.range === '0-0');
      const g3588 = scRows.find(r => r.strongs_number === 'G3588');
      const h853 = scRows.find(r => r.strongs_number === 'H853');
      const g99999 = scRows.find(r => r.strongs_number === 'G99999');
      check(
        'WB-18',
        'WALL-14695 (b) readStrongCounts calls odv1_strong_counts first (exact tokens+verses: G1080 96/64, G3588 20417/7052, H853 10936/6752, G99999 0/0), falls back on 404 to Prefer:count=exact (verses=null) & fails closed on missing total',
        owRows.length === 2470 &&
          owUrls.some(u => u.includes('offset=1000')) &&
          owUrls.some(u => u.includes('offset=2000')) &&
          owUrls.every(u => u.includes('order=book.asc,chapter.asc,verse.asc,word_position.asc')) &&
          rG1080?.tokens === 96 &&
          rG1080?.verses === 64 &&
          rG3588?.tokens === 20417 &&
          rG3588?.verses === 7052 &&
          rH853?.tokens === 10936 &&
          rH853?.verses === 6752 &&
          rZero?.tokens === 0 &&
          rZero?.verses === 0 &&
          g3588?.tokens === 20417 &&
          g3588?.verses === null &&
          h853?.tokens === 10936 &&
          h853?.verses === null &&
          g99999?.tokens === 0 &&
          g99999?.verses === null &&
          scHdrs.length >= 4 &&
          failClosedThrew === true,
        `ow=${owRows.length} rpcG1080=${rG1080?.tokens}/${rG1080?.verses} fbG3588=${g3588?.tokens}/${String(g3588?.verses)} failClosed=${failClosedThrew}`,
      );
    } finally {
      globalThis.fetch = origFetch;
      console.warn = origWarn18;
    }

    // WB-19: extractVersesForStrongTag binds each [L2] Strong's tag to its OWN local verse + per-tag local verse testing (wrong-verse H3045 on Matt 1:25 -> NOT COUNTED even though H3045 is in Gen 4:1!)
    const multiTagRound = [
      '[L1] Genesis 4:1 "And Adam knew Eve his wife; and she conceived." Genesis 4:1 repeats Genesis 4:1.',
      '[L2] Genesis 4:1 Hebrew yada (H3045) means sexual knowing.',
      '',
      '[L1] Matthew 1:18 "before they came together, she was found with child."',
      '[L2] Matthew 1:18 Greek synerchomai (G4905) means coming together under one roof.',
      '',
      '[L1] Matthew 1:25 "And knew her not till she had brought forth her firstborn son."',
      '[L2] Matthew 1:25 Greek ginosko (G1097) is the union verb (G1097 occurs 99 verses and G1097 99 tokens).',
    ].join('\n');
    const wrongVerseRound =
      '[L1] Matthew 1:25 "And knew her not till she had brought forth her firstborn son."\n' +
      '[L2] Matthew 1:25 Hebrew yada (H3045) cited wrongly on NT verse Matthew 1:25.';
    const vH3045 = extractVersesForStrongTag(multiTagRound, 'H3045');
    const vG4905 = extractVersesForStrongTag(multiTagRound, 'G4905');
    const vG1097 = extractVersesForStrongTag(multiTagRound, 'G1097');

    const cpGround = makeBaseCheckpoint({
      stage_cursor: 'GROUNDING',
      rounds: { CR1: multiTagRound, CR2: wrongVerseRound },
    });
    const trGround = makeMockTransports({
      db: {
        async readVersesByRefs() {
          return [
            { book: 'Genesis', chapter: 4, verse: 1, text: 'And Adam knew Eve his wife; and she conceived.' },
            { book: 'Matthew', chapter: 1, verse: 18, text: 'before they came together, she was found with child.' },
            { book: 'Matthew', chapter: 1, verse: 25, text: 'And knew her not till she had brought forth her firstborn son.' },
          ];
        },
        async readOriginalWords() {
          return [
            { book: 'Genesis', chapter: 4, verse: 1, word_position: 2, word: 'yada', strongs_number: 'H3045', gloss: 'know' },
            { book: 'Matthew', chapter: 1, verse: 18, word_position: 5, word: 'synerchomai', strongs_number: 'G4905', gloss: 'come together' },
            { book: 'Matthew', chapter: 1, verse: 25, word_position: 2, word: 'ginosko', strongs_number: 'G1097', gloss: 'know' },
          ];
        },
        async readStrongCounts() {
          // Raw row format returned by PostgREST pagination (2 tokens in 1 verse + 1 token in another verse)
          return [
            { book: 'Matthew', chapter: 1, verse: 25, strongs_number: 'G1097' },
            { book: 'Matthew', chapter: 1, verse: 25, strongs_number: 'G1097' },
            { book: 'Luke', chapter: 1, verse: 34, strongs_number: 'G1097' },
          ];
        },
      },
    });
    const afterGround = await stageGrounding(cpGround, trGround);
    const l2chk = String((afterGround.grounding_full?.citation_check as Record<string, unknown>)?.l2chk_block || '');
    const l2Items = (afterGround.grounding_full?.l2?.items || []) as Array<{
      round?: string;
      status?: string;
      words?: Array<{ w?: string }>;
      verses?: string[];
    }>;
    const itemH3045Cr1 = l2Items.find(it => it.round === 'CR1' && it.words?.some(w => w.w === 'H3045'));
    const itemH3045Cr2Wrong = l2Items.find(it => it.round === 'CR2' && it.words?.some(w => w.w === 'H3045'));
    const itemG4905 = l2Items.find(it => it.words?.some(w => w.w === 'G4905'));
    const itemG1097 = l2Items.find(it => it.words?.some(w => w.w === 'G1097'));
    check(
      'WB-19',
      'WALL-14689 (b) per-tag local verse testing: H3045 at Gen 4:1 COUNTED while H3045 wrongly on Matt 1:25 is NOT COUNTED (never borrows Gen 4:1 across rounds!) + raw count agg',
      vH3045.join(',') === 'Genesis 4:1' &&
        vG4905.join(',') === 'Matthew 1:18' &&
        vG1097.join(',') === 'Matthew 1:25' &&
        itemH3045Cr1?.status === 'COUNTED' &&
        itemH3045Cr1?.verses?.join(',') === 'Genesis 4:1' &&
        itemH3045Cr2Wrong?.status === 'NOT COUNTED' &&
        itemH3045Cr2Wrong?.verses?.join(',') === 'Matthew 1:25' &&
        itemG4905?.status === 'COUNTED' &&
        itemG4905?.verses?.join(',') === 'Matthew 1:18' &&
        itemG1097?.status === 'COUNTED' &&
        itemG1097?.verses?.join(',') === 'Matthew 1:25' &&
        l2chk.includes('G1097: claimed 99 verses, record has 2 (DIFFERS)') &&
        l2chk.includes('G1097: claimed 99 tokens, record has 3 (DIFFERS)'),
      `H3045(CR1)=${itemH3045Cr1?.status} H3045(CR2@Matt1:25)=${itemH3045Cr2Wrong?.status} agg2=${l2chk.includes('record has 2')} agg3=${l2chk.includes('record has 3')}`,
    );

    // WB-20: WALL-14679 (B) C3G checkC3Presses consolidated MEANS [CR3] P1..P4 block after LINK 2 + negative control
    const cr3PressesText = [
      "CHALLENGER'S UNSUPPORTED-L4 PREMISES:",
      '1. LINK 1: Mary had no man.',
      'PRESSED WITH: Romans 1:3 "seed of David according to the flesh" -- MEANS: flesh seed requires a human father.',
      'PRESSED WITH: Luke 2:48 "thy father and I have sought thee" -- MEANS: Mary calls Joseph father.',
      '2. LINK 2: The Holy Ghost begat flesh.',
      'PRESSED WITH: Acts 2:30 "fruit of his loins" -- MEANS: literal bodily descent from David.',
      'PREMISE COUNT: 2',
    ].join('\n');
    const presses = harvestPressesWithMeans(cr3PressesText);
    const consolidatedDr3 = [
      'LINK 1: SUPPORTED -- [L1] Matthew 1:18 proves the virgin conception.',
      'LINK 2: SUPPORTED -- [L1] Luke 1:35 proves Holy Ghost paternity.',
      '',
      'CONSOLIDATED PRESS ANSWERS:',
      'MEANS [CR3] P1 (Romans 1:3): [L1] Matthew 1:16 answers legal Davidic lineage through Joseph.',
      'MEANS [CR3] P2 (Luke 2:48): [L2] pater (G3962) carries guardian/legal father sense.',
      'MEANS [CR3] P3 (Acts 2:30): [L3] Galatians 4:4 "made of a woman" answers the flesh descent.',
    ].join('\n');
    const missingDr3 = [
      'LINK 1: SUPPORTED -- [L1] Matthew 1:18.',
      'LINK 2: SUPPORTED -- [L1] Luke 1:35.',
      'MEANS [CR3] P1 (Romans 1:3): [L1] Matthew 1:16 answers legal lineage.',
    ].join('\n');
    const c3Pass = checkC3Presses(consolidatedDr3, presses);
    const c3Fail = checkC3Presses(missingDr3, presses);
    check(
      'WB-20',
      'WALL-14679 (B) C3G checkC3Presses passes consolidated MEANS [CR3] P1..P3 block after LINK 2 while still failing genuinely missing P2/P3',
      presses.length === 3 &&
        c3Pass.pass === true &&
        c3Pass.ok.length === 3 &&
        c3Fail.pass === false &&
        c3Fail.missing.includes('P2') &&
        c3Fail.missing.includes('P3'),
      `presses=${presses.length} passOk=${c3Pass.ok.length} failMissing=${c3Fail.missing.join(',')}`,
    );
  }

  // ---------------------------------------------------------------------------
  // 8. BUG-TS4-8, BUG-TS4-9 & Offline SQL Migration Hygiene
  // ---------------------------------------------------------------------------
  console.log('\n8. BUG-TS4-8, BUG-TS4-9 & Offline SQL Migration Hygiene');
  {
    const cpReview = makeBaseCheckpoint({
      rounds: {
        CR1: [
          '## OPENING ACCOUNT',
          '1. D1: Joseph is the named father.',
          '2. D2: Romans 1:3 requires flesh seed.',
          '3. D3: Acts 2:30 confirms fruit of loins.',
          '4. D4: Matthew 1:18 coming together is taking under one roof.',
          '5. D5: Matthew 1:25 bounds abstinence after taking.',
          '6. D6: Luke 1:35 is covenant anointing.',
        ].join('\n'),
        CR2: 'Plain R2 cross-examination with zero LINK N headings (must NOT trigger LRF!).',
        DR2: 'Plain DR2 cross-examination with zero LINK N headings (must NOT trigger LRF!).',
        CR3: 'LINK 1: SUPPORTED -- [L1] Romans 1:3\nLINK 2: SUPPORTED -- [L1] Acts 2:30',
        DR3: 'LINK 1: SUPPORTED -- [L1] Matthew 1:25',
        CR4: [
          '## ANSWER: Matthew 1:25 -- D1 --\n[L1] Matthew 1:25',
          '### ANSWER: Luke 1:34 -- D2 --\n[L1] Luke 1:34',
          'ANSWER: Isaiah 7:14 -- D3 --\n[L2] H5959 almah',
        ].join('\n\n'),
        DR4: 'ANSWER: Romans 1:3 -- C1 --\n[L1] Romans 1:3',
      },
    });
    const rowBody = buildRecordDebateRowBody(cpReview, false);
    const notes = String(rowBody.review_notes || '');

    // K-RECHK detector log row must be RECORD-ONLY while E-GATE still evicts uncured HARD live K-RECHK (K-S3)
    const krechkRaw = [
      'D1 vs C1: STANDS',
      'CONCEDED LINKS: 0',
      'CHALLENGER CONCEDED LINKS: 0',
      'DEFENSE STANDING: SELF-SUPPORTED',
      'CHALLENGE STANDING: SELF-SUPPORTED',
      'KEYSTONE: D1 -- STANDS -- [L1] Romans 1:3',
      'OUT-OF-ROUND CONCESSIONS',
      'NONE',
      'VERDICT: HELD',
      'RESULT: UNDERDETERMINED',
    ].join('\n');
    const krechkRun = runRereadAndGate(
      makeOutcome({ seat: 'sol', raw_text: krechkRaw, removed: false }),
      [{ sid: 'S1', rule: 'E-OOR', item: 'OUT-OF-ROUND CONCESSIONS', line: 'NONE', why: 'Record CR4 closing concession.' }],
      'SENDBACK: S1 || CHANGE TO: DEFENDER | CR4 | "Romans 1:3 made of the seed of David." || [L1] Romans 1:3 "made of the seed of David according to the flesh" | [L3] Acts 2:30 "of the fruit of his loins, according to the flesh" | [L4] "seed of David" and "fruit of his loins" belong in OUT-OF-ROUND CONCESSIONS.',
      'GATE: G1 || KEEP || no change.', // uncured HARD LIVE K-S3 at Gate so E-GATE evicts
      [],
      'ODV1-wave-b-krechk',
      'panel',
      {
        rounds: {
          CR1: '1. D1: Romans 1:3 "made of the seed of David according to the flesh" and Acts 2:30 "of the fruit of his loins, according to the flesh".',
          CR4: 'Romans 1:3 made of the seed of David.',
          DR1: '1. C1: No man.',
        },
        kjvMap: new Map<string, string>([
          ['romans 1:3', 'Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;'],
          ['acts 2:30', 'Therefore being a prophet, and knowing that God had sworn with an oath to him, that of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne;'],
        ]),
      },
    );
    const krechkDetRow = krechkRun.logs.find(l => l.rule === 'K-RECHK');
    const krechkGateRow = krechkRun.logs.find(l => l.rule === 'E-GATE');
    check(
      'WB-21',
      'BUG-TS4-9: review_notes skips CR2/DR2 in LRF, counts ## ANSWER: (3) in CR4 and 1. D1..6. D6 (6) in CR1; K-RECHK logs RECORD-ONLY while E-GATE still evicts',
      !/LRF[^;\n]*\b(?:CR2|DR2)\b/i.test(notes) &&
        /CLOSE PRESS LIST \(CR4\) -- answers=3\b/.test(notes) &&
        /CR1 CHECK \(record-only\) -- declared_links=6\b/.test(notes) &&
        krechkDetRow?.cure_status === 'RECORD-ONLY' &&
        krechkGateRow?.cure_status === 'UNCURED' &&
        krechkRun.outcome.removed === true,
      `notesHasAnswers3=${/answers=3/.test(notes)} decl6=${/declared_links=6/.test(notes)} detStatus=${krechkDetRow?.cure_status ?? 'none'} gateStatus=${krechkGateRow?.cure_status ?? 'none'}`,
    );

    // WB-22: BUG-TS4-8 stagePersistAndDrive calls updateDebateRowPostPanel + live 404 PGRST202 graceful degradation
    let postPanelPayload: Record<string, unknown> | null = null;
    const rawWon = [
      'D1 vs C1: CHALLENGER LINK BROKEN',
      'CONCEDED LINKS: 0',
      'CHALLENGER CONCEDED LINKS: 3',
      'DEFENSE STANDING: PROP-DEPENDENT',
      'CHALLENGE STANDING: COLLAPSED',
      'KEYSTONE: D1 -- STANDS -- [L1] Romans 1:3',
      'VERDICT: HELD',
      'RESULT: DEFENDER WINS',
    ].join('\n');
    const cpPersist = makeBaseCheckpoint({
      stage_cursor: 'PERSIST_AND_DRIVE',
      panel_judgments: [
        makeOutcome({ seat: 'sol', raw_text: rawWon, engine_result_word: 'DEFENDER WINS', conceded_links: 0, challenger_conceded_links: 3 }),
        makeOutcome({ seat: 'chatgpt', raw_text: rawWon, engine_result_word: 'DEFENDER WINS', conceded_links: 0, challenger_conceded_links: 3 }),
      ],
      score_result: {
        outcome: 'DEFENDER WINS',
        panel_verdict: 'HELD 2-0',
        panel_split: 'HELD 2-0 (sol, chatgpt)',
        conceded_split: '0v3, 0v3',
        defender_chain_mark: 'PROP-DEPENDENT',
        challenger_chain_mark: 'COLLAPSED',
        underdetermined_seats: [],
        seated_count: 2,
      } as unknown as DebateCheckpoint['score_result'],
    });
    const trPersist = makeMockTransports({
      db: {
        async updateDebateRowPostPanel(payload) {
          postPanelPayload = payload as unknown as Record<string, unknown>;
          return { ok: true, updated: true };
        },
      },
    });
    const afterPersist = await stagePersistAndDrive(cpPersist, trPersist);

    // Test HTTP 404 PGRST202 graceful fallback in createLiveDbTransport
    const origFetch2 = globalThis.fetch;
    let fallbackWarned = false;
    const origWarn = console.warn;
    console.warn = (...args: unknown[]) => {
      if (args.map(String).join(' ').includes('odv1_update_debate_row_post_panel')) fallbackWarned = true;
    };
    globalThis.fetch = (async (): Promise<Response> => {
      return new Response(JSON.stringify({ code: 'PGRST202', message: 'Could not find the function' }), {
        status: 404,
        headers: { 'Content-Type': 'application/json' },
      });
    }) as typeof fetch;
    let live404Res: Record<string, unknown> | null = null;
    try {
      const liveDb = createLiveDbTransport({
        supabaseUrl: 'https://mock.supabase.co',
        supabaseAnonKey: 'anon',
        supabaseServiceKey: 'srv',
      });
      live404Res = await liveDb.updateDebateRowPostPanel!({
        p_debate_id: '00000000-0000-4000-8000-000000000001',
        p_defender_chain_mark: 'PROP-DEPENDENT',
        p_challenger_chain_mark: 'COLLAPSED',
        p_conceded_split: { defender_total: 0, challenger_total: 3 },
        p_independent_verdict_raw: rawWon,
        p_judge_model: 'gpt-6.1-sol',
        p_review_notes: 'notes',
      });
    } finally {
      globalThis.fetch = origFetch2;
      console.warn = origWarn;
    }

    // W4 N2: non-404 ok:false return from updateDebateRowPostPanel fails closed!
    let n2Threw = false;
    try {
      await stagePersistAndDrive(
        cpPersist,
        makeMockTransports({
          db: {
            async updateDebateRowPostPanel() {
              return { ok: false, written: false, updated: 0 };
            },
          },
        }),
      );
    } catch (err) {
      if (/FAIL-CLOSED: odv1_update_debate_row_post_panel/.test(String(err))) n2Threw = true;
    }

    check(
      'WB-22',
      'BUG-TS4-8 + WALL-14689 (c) + W4 N2: stagePersistAndDrive updates 6 post-panel cols (NO p_citation_block!), fails closed on ok:false, and degrades gracefully on HTTP 404 PGRST202',
      afterPersist.stage_cursor === 'DONE' &&
        postPanelPayload != null &&
        postPanelPayload.p_debate_id === '00000000-0000-4000-8000-000000000001' &&
        !('p_citation_block' in postPanelPayload) &&
        postPanelPayload.p_conceded_split != null &&
        typeof postPanelPayload.p_judge_model === 'string' &&
        typeof postPanelPayload.p_independent_verdict_raw === 'string' &&
        live404Res?.ok === false &&
        live404Res?.skipped === 'rpc_not_found' &&
        fallbackWarned === true &&
        n2Threw === true,
      `cursor=${afterPersist.stage_cursor} keys=${postPanelPayload ? Object.keys(postPanelPayload).length : 0} n2Threw=${n2Threw} fallback=${live404Res?.skipped}`,
    );

    // WB-23: Offline SQL migration candidate/wave_b_v0140/enforcer_log_idempotent.sql structural integrity
    const sqlPath = path.join(ROOT, 'candidate', 'wave_b_v0140', 'enforcer_log_idempotent.sql');
    const sqlExists = fs.existsSync(sqlPath);
    const sqlText = sqlExists ? fs.readFileSync(sqlPath, 'utf8') : '';
    const sqlCr = sqlText.includes('\r');
    const sqlEmEn = /[\u2013\u2014]/.test(sqlText);
    const doBlocks = (sqlText.match(/DO\s+\$\$/g) || []).length;
    const endDollar = (sqlText.match(/\$\$/g) || []).length;
    let parenBal = 0;
    let parenMin = 0;
    for (const ch of sqlText) {
      if (ch === '(') parenBal++;
      else if (ch === ')') {
        parenBal--;
        if (parenBal < parenMin) parenMin = parenBal;
      }
    }
    check(
      'WB-23',
      'Offline SQL candidate/wave_b_v0140/enforcer_log_idempotent.sql is LF-only, balanced, live record_enforcer_log parity, 6 post-panel cols, odv1_strong_counts(text[]) & ASK 494 A2 grants',
      sqlExists &&
        !sqlCr &&
        !sqlEmEn &&
        doBlocks >= 2 &&
        endDollar % 2 === 0 &&
        parenBal === 0 &&
        parenMin === 0 &&
        sqlText.includes("SET LOCAL truth.session_id = 'Anti_Neon_C1'") &&
        sqlText.includes("'3ab3c3bdbf3775216d462248b52093fc'") &&
        sqlText.includes("RAISE EXCEPTION 'record_enforcer_log: p_run_token required'") &&
        sqlText.includes("RAISE EXCEPTION 'record_enforcer_log: p_rows must be a json array'") &&
        sqlText.includes('jsonb_array_length(p_rows) = 0') &&
        sqlText.includes("COALESCE(r->>'kind','cure')") &&
        sqlText.includes("public.enforcer_status_stored(r->>'cure_status', r->>'cure_reason')") &&
        sqlText.includes("'rows', v_inserted") &&
        sqlText.includes('DELETE FROM public.debate_enforcer_log') &&
        sqlText.includes('odv1_update_debate_row_post_panel') &&
        !sqlText.includes('p_citation_block') &&
        sqlText.includes('REVOKE ALL ON FUNCTION public.odv1_update_debate_row_post_panel(uuid, text, text, jsonb, text, text, text) FROM PUBLIC, anon, authenticated') &&
        sqlText.includes('GRANT EXECUTE ON FUNCTION public.odv1_update_debate_row_post_panel(uuid, text, text, jsonb, text, text, text) TO service_role, lab_seat') &&
        sqlText.includes('CREATE OR REPLACE FUNCTION public.odv1_strong_counts(') &&
        sqlText.includes('count(DISTINCT (ow.book, ow.chapter, ow.verse))::int AS verses') &&
        sqlText.includes('REVOKE ALL ON FUNCTION public.odv1_strong_counts(text[]) FROM PUBLIC, anon, authenticated') &&
        sqlText.includes('GRANT EXECUTE ON FUNCTION public.odv1_strong_counts(text[]) TO service_role, lab_seat') &&
        sqlText.includes('v_sc_ok') &&
        sqlText.includes('TO service_role, lab_seat'),
      `bytes=${sqlText.length} doBlocks=${doBlocks} parensBalanced=${parenBal === 0 && parenMin === 0}`,
    );

    // -------------------------------------------------------------------------
    // 9. Wave B v2 Claude Cross-Lab Findings ((a) row 1354, (c) citation_check.items, N3/N4)
    // -------------------------------------------------------------------------
    console.log('\n9. Wave B v2 Findings: (a) Row 1354 Count-Derived Standing, (c) citation_check.items, W4 N3/N4');

    // WB-25: WALL-14689 (a) Row 1354 (sol) stale CHALLENGE STANDING: SELF-SUPPORTED (L=6 c=0) vs 5 conceded -> COLLAPSED -> UNDERDETERMINED
    const raw1354Like = [
      'D6 vs C4: DEFENDER LINK BROKEN -- Virgin-conception witnesses defeat Joseph begetting.',
      'KEYSTONE: D6 -- BROKEN -- [L1] Matthew 1:23',
      'DEFENSE STANDING: SELF-SUPPORTED -- L=6 c=0',
      'CONCEDED LINKS: 0',
      'CHALLENGE STANDING: SELF-SUPPORTED -- L=6 c=0',
      'CHALLENGER CONCEDED LINKS: 5 -- Premises 2, 3, 4, 5, and 6 are UNEXHIBITED.',
      'VERDICT: BROKEN',
      'RESULT: UNDERDETERMINED',
    ].join('\n');
    const out1354Synced = applyErt386AndCpdSync(
      makeOutcome({
        seat: 'sol',
        raw_text: raw1354Like,
        framework_verdict: 'BROKEN',
        defense_standing: 'SELF-SUPPORTED',
        challenge_standing: 'SELF-SUPPORTED',
        conceded_links: 0,
        challenger_conceded_links: 5,
      }),
      null,
      [],
    );
    const direct1354 = ert386(raw1354Like, 'sol', {
      verdict_tag: 'BROKEN',
      defense_standing: 'SELF-SUPPORTED',
      challenge_standing: 'SELF-SUPPORTED',
      conceded_links: 0,
      challenger_conceded_links: 5,
    });
    check(
      'WB-25',
      'WALL-14689 (a) Row 1354 stale CHALLENGE STANDING SELF-SUPPORTED (L=6 c=0) vs 5 conceded derives COLLAPSED before ert386 -> UNDERDETERMINED (never CHALLENGER WINS)',
      out1354Synced.challenge_standing === 'COLLAPSED' &&
        out1354Synced.engine_result_word === 'UNDERDETERMINED' &&
        out1354Synced.raw_text.includes('CHALLENGE STANDING COLLAPSED') &&
        direct1354.word === 'UNDERDETERMINED',
      `syncedChal=${out1354Synced.challenge_standing} syncedWord=${out1354Synced.engine_result_word} directWord=${direct1354.word}`,
    );

    // WB-26: WALL-14689 (c) + WALL-14695 (c) + WALL-14696: exact live n8n citation statuses
    // (`MATCHES`, `WORDING NOT FOUND IN <book>`, `WORDS ARE AT <ref>`, `WORDING DIFFERS FROM <ref>`, `CITED VERSE DOES NOT EXIST`)
    // persisted in `citation_check.items` with live `derive_debate_outcome` schema & top-level `citation_block === null`
    const citeKjv = [
      { book: 'Romans', chapter: 1, verse: 3, text: 'Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh,' },
      { book: 'Matthew', chapter: 1, verse: 25, text: 'And knew her not till she had brought forth her firstborn son: and he called his name JESUS.' },
      { book: 'Luke', chapter: 2, verse: 48, text: 'And when they saw him, they were amazed: and his mother said unto him, Son, why hast thou thus dealt with us? behold, thy father and I have sought thee sorrowing.' },
    ];
    const citeBookSearchRows = [
      { book: 'Matthew', chapter: 1, verse: 18, text: 'Now the birth of Jesus Christ was on this wise: When as his mother Mary was espoused to Joseph, before they came together, she was found with child of the Holy Ghost.' },
    ];
    const citeRounds = {
      CR1: '[L1] Romans 1:3 "made of the seed of David according to the flesh"',
      CR3: [
        'LINK 2: SUPPORTED',
        '[L1] Romans 1:3 "made of the seed of David according to the flesh"',
        '[L1] Matthew 1:25 "fabricated non-KJV wording never in verse"',
        '[L1] Matthew 1:25 "before they came together, she was found with child of the Holy Ghost"',
        '[L1] Matthew 1:25 "And knew her not until she brought forth her firstborn son"',
        '[L1] Genesis 99:99 "In the beginning God created the heaven and the earth"',
        'LINK 3: CONCEDED',
        '[L1] Luke 2:48 "thy father and I have sought thee sorrowing"',
        "CHALLENGER'S UNSUPPORTED-L4 PREMISES:",
        '1. LINK 1: [L1] Luke 2:48 "thy father and I have sought thee sorrowing"',
      ].join('\n'),
    };
    let bookSearchCalled = false;
    const cpCiteGround = makeBaseCheckpoint({
      stage_cursor: 'GROUNDING',
      rounds: citeRounds,
    });
    const afterCiteGround = await stageGrounding(
      cpCiteGround,
      makeMockTransports({
        db: {
          async readVersesByRefs() {
            return citeKjv;
          },
          async searchKjvVersesByBookPatterns(queries) {
            bookSearchCalled = queries.length > 0;
            return citeBookSearchRows;
          },
        },
      }),
    );
    const ccObj = afterCiteGround.grounding_full?.citation_check as Record<string, unknown>;
    const stageItems = (Array.isArray(ccObj?.items) ? ccObj.items : []) as Array<Record<string, unknown>>;
    const lbMatch = stageItems.find(it => it.round === 'R3' && it.ref === 'Romans 1:3');
    const lbNotFound = stageItems.find(
      it => it.round === 'R3' && it.ref === 'Matthew 1:25' && String(it.quote || '').includes('fabricated'),
    );
    const lbMoved = stageItems.find(
      it => it.round === 'R3' && it.ref === 'Matthew 1:25' && String(it.quote || '').includes('before they came together'),
    );
    const lbDiffers = stageItems.find(
      it => it.round === 'R3' && it.ref === 'Matthew 1:25' && String(it.quote || '').includes('until she brought forth'),
    );
    const lbMissing = stageItems.find(it => it.round === 'R3' && it.ref === 'Genesis 99:99');
    const concededItem = stageItems.find(it => it.round === 'R3' && it.ref === 'Luke 2:48' && it.link === 3);
    const bodyCite = buildRecordDebateRowBody(afterCiteGround, false);
    check(
      'WB-26',
      'WALL-14695 (c) + WALL-14696: exact live n8n citation statuses (MATCHES, WORDING NOT FOUND IN Matthew, WORDS ARE AT Matthew 1:18, WORDING DIFFERS FROM Matthew 1:25, CITED VERSE DOES NOT EXIST) with load_bearing & top-level citation_block === null',
      bookSearchCalled === true &&
        lbMatch?.side === 'DEFENDER' &&
        lbMatch?.round === 'R3' &&
        lbMatch?.link === 2 &&
        lbMatch?.load_bearing === true &&
        lbMatch?.status === 'MATCHES' &&
        lbNotFound?.link === 2 &&
        lbNotFound?.load_bearing === true &&
        lbNotFound?.status === 'WORDING NOT FOUND IN Matthew' &&
        lbMoved?.link === 2 &&
        lbMoved?.load_bearing === true &&
        lbMoved?.status === 'WORDS ARE AT Matthew 1:18' &&
        lbDiffers?.link === 2 &&
        lbDiffers?.load_bearing === true &&
        lbDiffers?.status === 'WORDING DIFFERS FROM Matthew 1:25' &&
        lbMissing?.link === 2 &&
        lbMissing?.load_bearing === true &&
        lbMissing?.status === 'CITED VERSE DOES NOT EXIST' &&
        concededItem?.load_bearing === false &&
        bodyCite.citation_block === null &&
        Array.isArray((bodyCite.citation_check as Record<string, unknown>)?.items),
      `items=${stageItems.length} notFound=${String(lbNotFound?.status)} moved=${String(lbMoved?.status)} differs=${String(lbDiffers?.status)} missing=${String(lbMissing?.status)} topBlock=${String(bodyCite.citation_block)}`,
    );

    // WB-28: WALL-14695 (b) exact Strong's verses vs tokens (G1080: 96 tokens / 64 verses) & skip verses claim when verses===null
    const g1080Round =
      '[L2] Matthew 1:16 Greek gennao (G1080) occurs 64 verses and G1080 appears 96 occurrences across the NT; bogus claim G1080 70 verses.';
    const cpG1080 = makeBaseCheckpoint({ stage_cursor: 'GROUNDING', rounds: { CR1: g1080Round } });
    const afterG1080Exact = await stageGrounding(
      cpG1080,
      makeMockTransports({
        db: {
          async readVersesByRefs() {
            return [{ book: 'Matthew', chapter: 1, verse: 16, text: 'And Jacob begat Joseph the husband of Mary, of whom was born Jesus, who is called Christ.' }];
          },
          async readOriginalWords() {
            return [{ book: 'Matthew', chapter: 1, verse: 16, word_position: 3, strongs_number: 'G1080', transliteration: 'gennao' }];
          },
          async readStrongCounts() {
            return [{ strongs_number: 'G1080', tokens: 96, verses: 64 }];
          },
        },
      }),
    );
    const l2Exact = String((afterG1080Exact.grounding_full?.citation_check as Record<string, unknown>)?.l2chk_block || '');
    const cpG1080NullV = makeBaseCheckpoint({
      stage_cursor: 'GROUNDING',
      rounds: { CR1: '[L2] Matthew 1:16 G1080 occurs 64 verses and G1080 appears 99 tokens.' },
    });
    const afterG1080NullV = await stageGrounding(
      cpG1080NullV,
      makeMockTransports({
        db: {
          async readVersesByRefs() {
            return [{ book: 'Matthew', chapter: 1, verse: 16, text: 'And Jacob begat Joseph the husband of Mary.' }];
          },
          async readOriginalWords() {
            return [{ book: 'Matthew', chapter: 1, verse: 16, word_position: 3, strongs_number: 'G1080', transliteration: 'gennao' }];
          },
          async readStrongCounts() {
            // 404 fallback returns exact tokens only, verses: null
            return [{ strongs_number: 'G1080', tokens: 96, verses: null }];
          },
        },
      }),
    );
    const l2NullV = String((afterG1080NullV.grounding_full?.citation_check as Record<string, unknown>)?.l2chk_block || '');
    check(
      'WB-28',
      'WALL-14695 (b): G1080 64 verses matches verses=64 (never compared to tokens=96), 70 verses -> DIFFERS record has 64, and verses=null skips verses claims cleanly while still checking tokens',
      !l2Exact.includes('claimed 64 verses') &&
        !l2Exact.includes('claimed 96 tokens') &&
        l2Exact.includes('G1080: claimed 70 verses, record has 64 (DIFFERS)') &&
        !l2NullV.includes('claimed 64 verses') &&
        l2NullV.includes('G1080: claimed 99 tokens, record has 96 (DIFFERS)'),
      `exactHas64Diff=${l2Exact.includes('claimed 64 verses')} exactHas70Diff=${l2Exact.includes('record has 64')} nullVSkips64=${!l2NullV.includes('claimed 64 verses')} nullVChecks99Tok=${l2NullV.includes('record has 96')}`,
    );

    // WB-29: WALL-14696 N5 (owFetchError / scFetchError / kjvFetchError -> NOT CHECKED, never NOT COUNTED / DIFFERS / DOES NOT EXIST)
    //        & N6 (local verse outside 200-verse fetched set -> NOT CHECKED, never NOT COUNTED)
    const cpN5 = makeBaseCheckpoint({
      stage_cursor: 'GROUNDING',
      rounds: {
        CR3: [
          'LINK 1: SUPPORTED',
          '[L1] Genesis 1:1 "In the beginning God created the heaven and the earth."',
          '[L2] Genesis 1:1 Hebrew bara (H1254) occurs 99 verses.',
        ].join('\n'),
      },
    });
    const afterN5 = await stageGrounding(
      cpN5,
      makeMockTransports({
        db: {
          async readVersesByRefs() {
            throw new Error('kjv_verses 503 timeout');
          },
          async readOriginalWords() {
            throw new Error('original_words 503 timeout');
          },
          async readStrongCounts() {
            throw new Error('odv1_strong_counts 500 error');
          },
        },
      }),
    );
    const n5L2Items = (afterN5.grounding_full?.l2?.items || []) as Array<Record<string, unknown>>;
    const n5Cc = afterN5.grounding_full?.citation_check as Record<string, unknown>;
    const n5L2Block = String(n5Cc?.l2chk_block || '');
    const n5CiteBlock = String(n5Cc?.citation_block || '');
    const n5NotCounted = (n5Cc?.not_counted_l2 || []) as string[];

    // N6: 202 distinct verses where verse #202 (Malachi 4:6) carries [L2] H7725 (outside 200-verse cap)
    //     while verse #1 (Genesis 1:1) carries bogus [L2] H99999 (inside fetched set -> NOT COUNTED)
    const manyVersesLines: string[] = [
      '[L1] Genesis 1:1 "In the beginning God created the heaven and the earth."',
      '[L2] Genesis 1:1 bogus (H99999) inside fetched set.',
    ];
    let vCount = 1;
    for (let ch = 1; ch <= 8 && vCount < 201; ch++) {
      for (let v = 1; v <= 30 && vCount < 201; v++) {
        if (ch === 1 && v === 1) continue;
        manyVersesLines.push(`See Psalms ${ch}:${v}.`);
        vCount++;
      }
    }
    manyVersesLines.push('[L1] Malachi 4:6 "And he shall turn the heart of the fathers to the children."');
    manyVersesLines.push('[L2] Malachi 4:6 Hebrew shuv (H7725) past the 200-verse cap.');
    const cpN6 = makeBaseCheckpoint({
      stage_cursor: 'GROUNDING',
      rounds: { CR1: manyVersesLines.join('\n') },
    });
    const afterN6 = await stageGrounding(
      cpN6,
      makeMockTransports({
        db: {
          async readVersesByRefs() {
            return [{ book: 'Genesis', chapter: 1, verse: 1, text: 'In the beginning God created the heaven and the earth.' }];
          },
          async readOriginalWords() {
            return [{ book: 'Genesis', chapter: 1, verse: 1, word_position: 2, strongs_number: 'H1254', transliteration: 'bara' }];
          },
        },
      }),
    );
    const n6Items = (afterN6.grounding_full?.l2?.items || []) as Array<Record<string, unknown>>;
    const n6FetchedMiss = n6Items.find(it => (it.words as Array<{ w?: string }>)?.some(w => w.w === 'H99999'));
    const n6Unfetched = n6Items.find(it => (it.words as Array<{ w?: string }>)?.some(w => w.w === 'H7725'));

    // WB3-1: searchKjvVersesByBookPatterns failure MUST NOT emit false `WORDING NOT FOUND IN <book>`;
    // falls back to `WORDING DIFFERS FROM <ref>`, appends BOOK SEARCH failure notice, and records `book_search_error`.
    const origWarnN5 = console.warn;
    console.warn = () => {};
    let afterBookFail: DebateCheckpoint;
    try {
      afterBookFail = await stageGrounding(
        makeBaseCheckpoint({
          stage_cursor: 'GROUNDING',
          rounds: {
            CR3: 'LINK 1: SUPPORTED\n[L1] Matthew 1:25 "before they came together, she was found with child of the Holy Ghost"',
          },
        }),
        makeMockTransports({
          db: {
            async readVersesByRefs() {
              return [{ book: 'Matthew', chapter: 1, verse: 25, text: 'And knew her not till she had brought forth her firstborn son: and he called his name JESUS.' }];
            },
            async searchKjvVersesByBookPatterns() {
              throw new Error('book search 503 timeout');
            },
          },
        }),
      );
    } finally {
      console.warn = origWarnN5;
    }
    const bfCc = afterBookFail.grounding_full?.citation_check as Record<string, unknown>;
    const bfItem = ((bfCc?.items || []) as Array<Record<string, unknown>>)[0];
    const bfBlock = String(bfCc?.citation_block || '');

    check(
      'WB-29',
      'WALL-14696 N5+N6 + WB3-1: fetch errors mark tags/counts/citations NOT CHECKED, bookSearchError yields WORDING DIFFERS FROM <ref> (never WORDING NOT FOUND IN <book>) + records book_search_error, and unfetched verse past 200-cap marks tag NOT CHECKED',
      n5L2Items.length === 1 &&
        n5L2Items[0].status === 'NOT CHECKED' &&
        n5NotCounted.length === 0 &&
        n5L2Block.includes('L2 WORD CHECK: NOT CHECKED (readOriginalWords fetch failed:') &&
        n5L2Block.includes('L2 COUNT CLAIMS: NOT CHECKED (readStrongCounts fetch failed:') &&
        !n5L2Block.includes('DIFFERS') &&
        n5CiteBlock.includes('NOT CHECKED (readVersesByRefs fetch failed:') &&
        (n5Cc?.items as unknown[]).length === 0 &&
        n6FetchedMiss?.status === 'NOT COUNTED' &&
        n6Unfetched?.status === 'NOT CHECKED' &&
        String(n6Unfetched?.reason || '').includes('Malachi 4:6') &&
        bfItem?.status === 'WORDING DIFFERS FROM Matthew 1:25' &&
        bfBlock.includes('BOOK SEARCH: NOT CHECKED (searchKjvVersesByBookPatterns fetch failed:') &&
        String(bfCc?.book_search_error || '').includes('book search 503 timeout'),
      `n5Tag=${String(n5L2Items[0]?.status)} n6Unfetched=${String(n6Unfetched?.status)} bfStatus=${String(bfItem?.status)} bfErr=${String(bfCc?.book_search_error || 'none')}`,
    );

    // WB-30: WALL-14700 F1 (`BB-6833` / `derive_debate_outcome` lines 226-228):
    // Both failed KJV read AND failed book search set `citation_check.unavailable === true` + `unavailable_reason`,
    // persisted cleanly by `buildRecordDebateRowBody`, forcing `derive_debate_outcome` to `UNGRADED / citation check unavailable`.
    const derivePredicateSim = (cc: Record<string, unknown> | null | undefined, side: string | null) => {
      const isUnavail = Boolean(cc && side && cc.unavailable === true);
      return isUnavail
        ? { block: 'citation check unavailable', outcome: 'UNGRADED -- REVIEW' }
        : { block: null, outcome: 'DEFENDER PREVAILS' };
    };
    const bodyKjvFail = buildRecordDebateRowBody(afterN5, false);
    const bodyBookFail = buildRecordDebateRowBody(afterBookFail, false);
    const bodyHealthy = buildRecordDebateRowBody(afterCiteGround, false);
    const kjvFailCc = bodyKjvFail.citation_check as Record<string, unknown>;
    const bookFailCc = bodyBookFail.citation_check as Record<string, unknown>;
    const healthyCc = bodyHealthy.citation_check as Record<string, unknown>;
    const simKjv = derivePredicateSim(kjvFailCc, 'DEFENDER');
    const simBook = derivePredicateSim(bookFailCc, 'DEFENDER');
    const simOk = derivePredicateSim(healthyCc, 'DEFENDER');
    check(
      'WB-30',
      'WALL-14700 F1 (BB-6833): failed KJV read AND failed book search both set citation_check.unavailable=true + unavailable_reason (healthy omits it), triggering derive_debate_outcome review block',
      kjvFailCc?.unavailable === true &&
        String(kjvFailCc?.unavailable_reason || '').includes('kjv_verses 503 timeout') &&
        bookFailCc?.unavailable === true &&
        String(bookFailCc?.unavailable_reason || '').includes('book search 503 timeout') &&
        healthyCc?.unavailable !== true &&
        simKjv.block === 'citation check unavailable' &&
        simKjv.outcome === 'UNGRADED -- REVIEW' &&
        simBook.block === 'citation check unavailable' &&
        simBook.outcome === 'UNGRADED -- REVIEW' &&
        simOk.block === null &&
        simOk.outcome === 'DEFENDER PREVAILS',
      `kjvUnavail=${String(kjvFailCc?.unavailable)} bookUnavail=${String(bookFailCc?.unavailable)} healthyUnavail=${String(healthyCc?.unavailable)}`,
    );

    // WB-31: WALL-14700 F2 (81-book KJV_CANONICAL_BOOKS guard + numeral-safe extractor + defense-in-depth NOT CHECKED)
    const f2Input = [
      '1 Matthew 1:18 "before they came together, she was found with child of the Holy Ghost."',
      '2 Matthew 1:19 "Then Joseph her husband, being a just man"',
      '2 Matthew 1:20 "Joseph, thou son of David, fear not to take unto thee Mary thy wife"',
      '3 Luke 1:36 "And, behold, thy cousin Elisabeth, she hath also conceived a son in her old age"',
      '1 Corinthians 15:38 "But God giveth it a body as it hath pleased him, and to every seed his own body."',
      '1 Corinthians 15:39 "All flesh is not the same flesh"',
      'Bare fragment without numeral: Corinthians 15:38 "But God giveth it a body" and Corinthians 15:39 "All flesh is not the same flesh".',
      'Numbered John: 3 John 1:4 "I have no greater joy than to hear that my children walk in truth."',
    ].join('\n');
    const f2Refs = extractVerseRefsFromTexts([f2Input], 50);
    const f2Keys = f2Refs.map(r => `${r.book} ${r.chapter}:${r.verse}`);
    const f2KjvRows = [
      { book: 'Matthew', chapter: 1, verse: 18, text: 'Now the birth of Jesus Christ was on this wise: When as his mother Mary was espoused to Joseph, before they came together, she was found with child of the Holy Ghost.' },
      { book: 'Matthew', chapter: 1, verse: 19, text: 'Then Joseph her husband, being a just man, and not willing to make her a publick example, was minded to put her away privily.' },
      { book: 'Matthew', chapter: 1, verse: 20, text: 'But while he thought on these things, behold, the angel of the Lord appeared unto him in a dream, saying, Joseph, thou son of David, fear not to take unto thee Mary thy wife: for that which is conceived in her is of the Holy Ghost.' },
      { book: 'Luke', chapter: 1, verse: 36, text: 'And, behold, thy cousin Elisabeth, she hath also conceived a son in her old age: and this is the sixth month with her, who was called barren.' },
      { book: '1 Corinthians', chapter: 15, verse: 38, text: 'But God giveth it a body as it hath pleased him, and to every seed his own body.' },
      { book: '1 Corinthians', chapter: 15, verse: 39, text: 'All flesh is not the same flesh: but there is one kind of flesh of men, another flesh of beasts, another of fishes, and another of birds.' },
      { book: '3 John', chapter: 1, verse: 4, text: 'I have no greater joy than to hear that my children walk in truth.' },
    ];
    const f2Scan = scanAndVerifyCitations({ CR3: `LINK 1: SUPPORTED\n[L1] ${f2Input}` }, f2KjvRows, f2Refs);
    const f2HasFalseNonExist = f2Scan.items.some(it => it.status === 'CITED VERSE DOES NOT EXIST');
    const f2InvalidStatuses = [
      resolveMissingVerseStatus('1 Matthew'),
      resolveMissingVerseStatus('2 Matthew'),
      resolveMissingVerseStatus('3 Luke'),
      resolveMissingVerseStatus('Corinthians'),
      resolveMissingVerseStatus('Hezekiah'),
    ];
    const f2ValidMissingStatus = resolveMissingVerseStatus('Genesis');
    check(
      'WB-31',
      'WALL-14700 F2: 81-book KJV_CANONICAL_BOOKS, 6 W1/W4 cases (1 Matthew 1:18..3 Luke 1:36 -> unnumbered, 1 Corinthians 15:38/39 preserved, bare Corinthians rejected) & non-81-book defense-in-depth -> NOT CHECKED (never CITED VERSE DOES NOT EXIST)',
      KJV_CANONICAL_BOOKS.size === 81 &&
        f2Keys.includes('Matthew 1:18') &&
        f2Keys.includes('Matthew 1:19') &&
        f2Keys.includes('Matthew 1:20') &&
        f2Keys.includes('Luke 1:36') &&
        f2Keys.includes('1 Corinthians 15:38') &&
        f2Keys.includes('1 Corinthians 15:39') &&
        f2Keys.includes('3 John 1:4') &&
        !f2Keys.some(k => /^(?:1 Matthew|2 Matthew|3 Luke|Corinthians)\b/.test(k)) &&
        !f2HasFalseNonExist &&
        normalizeCanonicalKjvBook('1 Matthew') === null &&
        normalizeCanonicalKjvBook('Corinthians') === null &&
        normalizeCanonicalKjvBook('1 Corinthians') === '1 Corinthians' &&
        normalizeCanonicalKjvBook('Sirach') === 'Sirach (Ecclesiasticus)' &&
        f2InvalidStatuses.every(st => st === 'NOT CHECKED') &&
        f2ValidMissingStatus === 'CITED VERSE DOES NOT EXIST',
      `canonSize=${KJV_CANONICAL_BOOKS.size} keys=${f2Keys.join(',')} falseNonExist=${f2HasFalseNonExist} invalidSt=${f2InvalidStatuses.join(',')}`,
    );

    // WB-32: WALL-14700 N11 (`#2114`/`#2115`):
    // 1. Post-verify opp_words/opp_short keeps Challenger verbatim KJV quotes even when Defender quoted the exact same verse in CR1,
    //    while STILL suppressing false mismatches when Challenger quotes Defender's non-KJV prose.
    // 2. Non-`isExplicitVerseLine` reverse quotes ("quote" (Ref)) are captured on plain Challenger rounds.
    // 3. `says` gap verb ("Matthew 1:18 says \"...\"") is accepted cleanly.
    const n11Kjv = [
      { book: 'Matthew', chapter: 1, verse: 18, text: 'Now the birth of Jesus Christ was on this wise: When as his mother Mary was espoused to Joseph, before they came together, she was found with child of the Holy Ghost.' },
      { book: 'Romans', chapter: 1, verse: 3, text: 'Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh,' },
    ];
    const n11Scan = scanAndVerifyCitations(
      {
        CR1: [
          '[L1] Matthew 1:18 "before they came together, she was found with child of the Holy Ghost."',
          '[L1] Romans 1:3 "made of the seed of David according to the flesh"',
          'Defender argued that Joseph knew Mary privately within the espousal before taking her home.',
        ].join('\n'),
        DR2: [
          'Matthew 1:18 says "before they came together, she was found with child of the Holy Ghost."',
          'Plain reverse quote without layer tag: "made of the seed of David according to the flesh" (Romans 1:3).',
          'Opponent prose critique: Matthew 1:18 "Joseph knew Mary privately within the espousal before taking her home" is unstated.',
        ].join('\n'),
        DR3: [
          'LINK 1: SUPPORTED',
          '[L1] Matthew 1:18 "before they came together, she was found with child of the Holy Ghost."',
          '[L1] Romans 1:3 "fabricated non-KJV text never written by defender"',
        ].join('\n'),
      },
      n11Kjv,
      [
        { book: 'Matthew', chapter: 1, verse: 18 },
        { book: 'Romans', chapter: 1, verse: 3 },
      ],
    );
    const dr2Matt = n11Scan.items.find(it => it.side === 'CHALLENGER' && it.round === 'R2' && it.ref === 'Matthew 1:18' && it.status === 'MATCHES');
    const dr2RomRev = n11Scan.items.find(it => it.side === 'CHALLENGER' && it.round === 'R2' && it.ref === 'Romans 1:3' && it.status === 'MATCHES');
    const dr2OppProseFalseMismatch = n11Scan.items.find(it => it.side === 'CHALLENGER' && it.round === 'R2' && String(it.quote || '').includes('privately within the espousal'));
    const dr3Matt = n11Scan.items.find(it => it.side === 'CHALLENGER' && it.round === 'R3' && it.ref === 'Matthew 1:18' && it.status === 'MATCHES');
    const dr3Fab = n11Scan.items.find(it => it.side === 'CHALLENGER' && it.round === 'R3' && it.ref === 'Romans 1:3' && it.status === 'WORDING NOT FOUND IN Romans');
    check(
      'WB-32',
      'WALL-14700 N11: Challenger verbatim KJV quotes repeated after CR1 are kept (DR2 says + plain reverse quote + DR3), opponent prose critique stays suppressed, and genuine DR3 load-bearing misquote is caught',
      Boolean(dr2Matt) &&
        Boolean(dr2RomRev) &&
        !dr2OppProseFalseMismatch &&
        Boolean(dr3Matt) &&
        dr3Matt?.load_bearing === true &&
        Boolean(dr3Fab) &&
        dr3Fab?.load_bearing === true,
      `dr2Matt=${Boolean(dr2Matt)} dr2Rev=${Boolean(dr2RomRev)} oppProseSuppressed=${!dr2OppProseFalseMismatch} dr3Matt=${Boolean(dr3Matt)} dr3Fab=${Boolean(dr3Fab)}`,
    );

    // WB-27: W4 N3 (quote-stripped K-V side detection) & W4 N4 (computeEffectivePremiseDenominator double-subtraction clamp)
    const defVoidQuotingChal = [
      'CONCEDED LINKS: 0',
      'Premise 2: VOID -- quoted "the challenger denies biological descent" without naming kind.',
      'VERDICT: HELD',
    ].join('\n');
    const n3Audit = runDeterministicCureAudit(defVoidQuotingChal, { rounds: {} });
    const n3Kv = n3Audit.items.find(it => it.rule === 'K-V');
    const n4Raw6 = computeEffectivePremiseDenominator(6, 2, 6);
    const n4Post4 = computeEffectivePremiseDenominator(4, 2, 6);
    const n4Partial5 = computeEffectivePremiseDenominator(5, 2, 6);
    check(
      'WB-27',
      'W4 N3 quote-stripped K-V side detection keeps DEFENDER when quote mentions "challenger"; W4 N4 computeEffectivePremiseDenominator prevents double-subtraction (6->4, 4->4, 5->4)',
      n3Kv?.side === 'DEFENDER' &&
        n4Raw6 === 4 &&
        n4Post4 === 4 &&
        n4Partial5 === 4,
      `n3Side=${n3Kv?.side} n4(6,4,5)=${n4Raw6},${n4Post4},${n4Partial5}`,
    );

    // WB-24: Static hygiene check on this test file & touched Wave B runtime files
    const selfText = fs.readFileSync(__filename, 'utf8');
    const selfClean =
      !selfText.includes('\r') &&
      !/[\u2013\u2014]/.test(selfText) &&
      !/['"`]inputs\//.test(selfText);
    const waveBRuntimeFiles = [
      'core/contracts.ts',
      'core/cure.ts',
      'core/gate.ts',
      'core/panel_cure_audit.ts',
      'core/panel_pipeline.ts',
      'core/sendback.ts',
      'orchestrator/stages_panel.ts',
      'orchestrator/stages_persist.ts',
      'orchestrator/stages_rounds.ts',
      'orchestrator/transports.ts',
      'orchestrator/types.ts',
    ];
    let badRuntime = '';
    for (const rel of waveBRuntimeFiles) {
      const t = fs.readFileSync(path.join(ROOT, 'supabase', 'functions', 'debate-engine-ts', rel), 'utf8');
      if (t.includes('\r') || /[\u2013\u2014]/.test(t) || /from\s+['"]node:/.test(t) || /\bDG-\d+\b/.test(t)) {
        badRuntime = rel;
        break;
      }
    }
    check(
      'WB-24',
      'Wave B static hygiene: phase8_wave_b_v0140.test.ts has 0 CR, 0 em/en, 0 inputs/ paths; 11/11 touched runtime TS files have 0 CR, 0 em/en, 0 node:*, 0 DG-<n>',
      selfClean && badRuntime === '',
      `selfClean=${selfClean} badRuntime=${badRuntime || 'none'}`,
    );
  }

  console.log(`\nSUMMARY: ${passed} passed, ${failed} failed (total ${passed + failed})`);
  if (failed > 0) process.exit(1);
}

main().catch(err => {
  console.error('FATAL:', err);
  process.exit(1);
});
