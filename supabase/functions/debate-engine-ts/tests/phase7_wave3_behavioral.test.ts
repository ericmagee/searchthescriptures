/**
 * Phase 7 Wave 3 Zero-Shortcut Behavioral Regression Suite
 * Owner: @grader (STRICTLY INDEPENDENT -- ZERO edits to production code)
 *
 * Adversarial negative + positive behavioral assertions grounded in real stored
 * Run 45808 (`inputs/run_45808_*`), Run TS2 (`inputs/run_ts2/*`), and exact live
 * n8n Rev 49 / Child Rev 27 contracts (`#1891` + `#1898`).
 *
 * Design rule ("THE CHECK IS THE FIRST SUSPECT"):
 *   - Every check MUST FAIL on the pre-Wave-3 20-line shortcut/stub/bug
 *   - Every check MUST PASS on the exact n8n Rev 49 behavioral port
 *   - Zero live network, zero live DB/n8n/Vercel writes.
 *
 * Run:
 *   node --experimental-strip-types supabase/functions/debate-engine-ts/tests/phase7_wave3_behavioral.test.ts
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  evaluateCureReplySubstance,
} from '../core/cure.ts';
import {
  evaluateSck624Reply,
  scanSck624SelfCheck,
} from '../core/gate.ts';
import {
  runDeterministicCureAudit,
  scanPkgLayFourLayerProof,
} from '../core/panel_cure_audit.ts';
import {
  runEnforcerAudit,
  runRereadAndGate,
  runSendBackBuild,
} from '../core/panel_pipeline.ts';
import {
  evaluateHoldUnaUnd,
  scanEChainFootedMark,
  scanPkgOorCloseConcessions,
} from '../core/sendback.ts';
import { runProviderRoute } from '../handlers/provider_route.ts';
import { createInitialCheckpoint } from '../orchestrator/runner.ts';
import {
  selectBackupEnforcer,
  stageAcceptPosture,
  stageResolveSeats,
} from '../orchestrator/stages_intake.ts';
import {
  buildSentenceUnitsFromVerseSheets,
  stagePanelBuild,
  stagePanelJudging,
  stageQrRound,
} from '../orchestrator/stages_panel.ts';
import {
  buildRecordDebateRowBody,
  expandPlainRuleLines,
  countPlainRuleCodesLeft,
  formatDebateMarkdown,
  resolveCallCostUsd,
  stagePersistAndDrive,
} from '../orchestrator/stages_persist.ts';
import {
  auditChallengerCloseC4P,
  checkC3Presses,
  checkC4Grants,
  parseAssumeAndPressReply,
  scanAndVerifyCitations,
} from '../orchestrator/stages_rounds.ts';
import {
  createLiveDbTransport,
  createMockTransports,
} from '../orchestrator/transports.ts';
import type {
  DebateCheckpoint,
  JudgeSeatOutcome,
  LlmCallRequest,
  ModelSeatConfig,
  OrchestratorTransports,
  VerseRow,
} from '../orchestrator/types.ts';
import {
  isOneShotStage,
  isTerminalTailStage,
  reduceGeminiHops,
  sanitizeProviderRequest,
} from '../schemas/provider_adapter.ts';

const THIS_DIR = path.dirname(fileURLToPath(import.meta.url));
const ENGINE_ROOT = path.resolve(THIS_DIR, '..');
const WORKSPACE_ROOT = path.resolve(ENGINE_ROOT, '../../..');
const RUN_TS2_DIR = path.join(WORKSPACE_ROOT, 'inputs/run_ts2');

interface GateResult {
  group: 'A' | 'B' | 'C' | 'D';
  id: string;
  label: string;
  ok: boolean;
  detail: string;
}

const results: GateResult[] = [];

function check(group: 'A' | 'B' | 'C' | 'D', id: string, label: string, cond: boolean, detail = ''): void {
  const ok = Boolean(cond);
  results.push({ group, id, label, ok, detail });
  const tag = ok ? 'PASS' : 'FAIL';
  const line = `  [${group}][${tag}] ${id}: ${label}${detail ? ` -- ${detail}` : ''}`;
  if (ok) console.log(line);
  else console.error(line);
}

function readSrc(relPathFromWorkspace: string): string {
  return fs.readFileSync(path.join(WORKSPACE_ROOT, relPathFromWorkspace), 'utf8');
}

function makeSeat(seat: string, fam: ModelSeatConfig['fam'], apiModel: string, maxTokens = 65536): ModelSeatConfig {
  return {
    seat,
    fam,
    provider: fam,
    api_model: apiModel,
    family: fam,
    max_tokens: maxTokens,
    can_judge: true,
    active: true,
  };
}

function makeBaseCheckpoint(): DebateCheckpoint {
  const cp = createInitialCheckpoint({
    run_token: 'ODV1-W3-BEHAVIORAL-001',
    topic: 'Did Jesus have a biological human father (Joseph) according to the 1611 KJV?',
    defender: { engine: 'minimax4', profile: 'oracle' },
    challenger: { engine: 'spark', profile: 'plain' },
    flags: {
      lazy_accept: true,
      enable_qr: true,
      close_enforcer_llm: true,
      cure_trial_resend: false,
    },
  });
  cp.model_catalog = [
    makeSeat('minimax4', 'openrouter', 'minimax/minimax-m4'),
    makeSeat('spark', 'openrouter', 'meta-llama/muse-spark'),
    makeSeat('sol', 'openai', 'gpt-6.1-sol'),
    makeSeat('qwen4max', 'qwen', 'qwen-4-max'),
    makeSeat('chatgpt', 'openai', 'gpt-6.1-terra'),
    makeSeat('ergo', 'openrouter', 'amazon/ergo-1.0', 131072),
    makeSeat('neon', 'gemini', 'gemini-4-neon', 131072),
    makeSeat('grok', 'grok', 'grok-4.7'),
    makeSeat('sol62', 'openai', 'gpt-6.2-sol'),
    makeSeat('sonnet', 'anthropic', 'claude-sonnet-5-5'),
  ];
  cp.judge_order = ['sol', 'qwen4max', 'chatgpt', 'ergo', 'neon', 'grok', 'sol62'];
  cp.judge_order_panel = ['sol', 'qwen4max', 'chatgpt'];
  cp.judge_order_alternate = ['ergo', 'neon', 'grok', 'sol62'];
  cp.seats = {
    defender: makeSeat('minimax4', 'openrouter', 'minimax/minimax-m4'),
    challenger: makeSeat('spark', 'openrouter', 'meta-llama/muse-spark'),
    judges: [
      makeSeat('sol', 'openai', 'gpt-6.1-sol'),
      makeSeat('qwen4max', 'qwen', 'qwen-4-max'),
      makeSeat('chatgpt', 'openai', 'gpt-6.1-terra'),
    ],
    reserve: makeSeat('ergo', 'openrouter', 'amazon/ergo-1.0', 131072),
    enforcer: makeSeat('sol62', 'openai', 'gpt-6.2-sol'),
    backup_enforcer: makeSeat('grok', 'grok', 'grok-4.7'),
    single_judge: null,
    panel_expected: ['sol', 'qwen4max', 'chatgpt'],
    alternates: [
      makeSeat('neon', 'gemini', 'gemini-4-neon', 131072),
      makeSeat('grok', 'grok', 'grok-4.7'),
    ],
    judge_order_version: 18,
  };
  cp.rounds = {
    CR1: fs.readFileSync(path.join(RUN_TS2_DIR, 'cr1_defender.txt'), 'utf8'),
    DR1: fs.readFileSync(path.join(RUN_TS2_DIR, 'dr1_challenger.txt'), 'utf8'),
    CR2: fs.readFileSync(path.join(RUN_TS2_DIR, 'cr2_defender.txt'), 'utf8'),
    DR2: fs.readFileSync(path.join(RUN_TS2_DIR, 'dr2_challenger.txt'), 'utf8'),
    CR3: fs.readFileSync(path.join(RUN_TS2_DIR, 'cr3_defender.txt'), 'utf8'),
    DR3: fs.readFileSync(path.join(RUN_TS2_DIR, 'dr3_challenger.txt'), 'utf8'),
    CR4: fs.readFileSync(path.join(RUN_TS2_DIR, 'cr4_defender.txt'), 'utf8'),
    DR4: fs.readFileSync(path.join(RUN_TS2_DIR, 'dr4_challenger.txt'), 'utf8'),
  };
  cp.synthesis = fs.readFileSync(path.join(RUN_TS2_DIR, 'synthesis.txt'), 'utf8');
  return cp;
}

const KJV_MAP: Record<string, string> = {
  'Matthew 1:18': 'Now the birth of Jesus Christ was on this wise: When as his mother Mary was espoused to Joseph, before they came together, she was found with child of the Holy Ghost.',
  'Matthew 1:25': 'And knew her not till she had brought forth her firstborn son: and he called his name JESUS.',
  'Romans 1:3': 'Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;',
  'Acts 2:30': 'Therefore being a prophet, and knowing that God had sworn with an oath to him, that of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne;',
  'Luke 1:34': 'Then said Mary unto the angel, How shall this be, seeing I know not a man?',
  'Isaiah 7:14': 'Therefore the Lord himself shall give you a sign; Behold, a virgin shall conceive, and bear a son, and shall call his name Immanuel.',
};

// ============================================================================
// GROUP A: @forensics-judges (core/panel_cure_audit.ts, core/cure.ts)
// ============================================================================

async function runGroupA(): Promise<void> {
  console.log('\n--- Group A: @forensics-judges (K-LYR / pkgLAY, Cure Check, K-* rules) ---');

  // W3-A1: pkgLAY covers ADVERSE-PREM, KEYSTONE, RESULT, and real kjvMap quote verification
  const layJudgeText = [
    'BROKEN -- The defender chain fails.',
    'RESULT: CHALLENGER WINS -- The plain sense of Matthew favors no human father.',
    'KEYSTONE: D1 -- BROKEN -- The seed chain does not hold against the virgin birth.',
    'Premise 1 (LINK 1): UNEXHIBITED -- Defender failed to establish a human begetting.',
    'D1 vs C1 (Matthew 1:18): STANDS -- GROUND: [L1] Matthew 1:18 "completely fabricated verse wording not in KJV"',
  ].join('\n');
  const layHits = scanPkgLayFourLayerProof(layJudgeText, KJV_MAP);
  const layKinds = new Set(layHits.map(h => String(h.kind || '').toUpperCase()));
  const hasPremOrKeystoneOrResult =
    layHits.some(h => /PREM|KEYSTONE|RESULT|RULING|KJV|QUOTE/i.test(`${h.kind} ${h.why}`));
  const catchesBadKjvQuote = layHits.some(
    h => /Matthew 1:18|D1 vs C1|KJV|quote|mismatch/i.test(`${h.link || ''} ${h.line || ''} ${h.why || ''}`),
  );
  check(
    'A',
    'W3-A1',
    'pkgLAY (K-LYR) checks ADVERSE-PREM / KEYSTONE / RESULT + verifies quotes against kjvMap (not 4-regex stub)',
    layHits.length >= 2 && hasPremOrKeystoneOrResult && catchesBadKjvQuote,
    `hits=${layHits.length} kinds=[${[...layKinds].join(',')}] hasPremKeyRes=${hasPremOrKeystoneOrResult} catchesBadKjv=${catchesBadKjvQuote}`,
  );

  // W3-A2: Cure Check MUST reject blanket >=16-char lazy RESTATED fallback
  const lazyCureItems = [
    {
      rule: 'K-B',
      link: 'D1 vs C1',
      line: 'D1 vs C1 (Matthew 1:18): DEFENDER LINK BROKEN -- Because tradition says so.',
      why: 'lacks [L1] verse quote and two-layer footing',
    },
    {
      rule: 'K-C',
      link: 'CONCEDED LINKS',
      line: 'CONCEDED LINKS: 0',
      why: 'conceded links count disagrees with listed concessions',
    },
  ];
  const lazyReply = [
    'RESTATED (K-B): D1 vs C1 (Matthew 1:18): DEFENDER LINK BROKEN -- I still believe tradition is right here.',
    'RESTATED (K-C): CONCEDED LINKS: 0 -- keeping my original wording without any corrected count.',
  ].join('\n');
  const lazyEval = evaluateCureReplySubstance(lazyCureItems, lazyReply, {
    rounds: {
      CR1: 'Romans 1:3 "made of the seed of David according to the flesh"',
      CR3: 'LINK 1: [L1] Romans 1:3 "made of the seed of David according to the flesh"',
      DR3: 'LINK 1: [L1] Matthew 1:18 "before they came together"',
    },
  });
  check(
    'A',
    'W3-A2',
    'Cure Check REJECTS hollow >=16c RESTATED lines that do not cure the cited rule (no blanket fallback)',
    lazyEval.uncured_count >= 2 && lazyEval.items.every(r => r.status === 'UNCURED'),
    `uncured=${lazyEval.uncured_count}/${lazyEval.items.length} statuses=[${lazyEval.items.map(r => `${r.rule}:${r.status}`).join(',')}]`,
  );

  // W3-A3: Cure Check ACTUALLY enforces K-V (parseVoidPremiseEntry) and K-KJV quote verification
  const kvItems = [
    {
      rule: 'K-V',
      link: 'Premise 1',
      line: 'Premise 1 (LINK 1): UNEXHIBITED -- "fabricated quote never spoken by defender"',
      why: 'quoted premise does not match opponent link entry',
    },
    {
      rule: 'K-KJV',
      link: 'D2 vs C2',
      line: 'D2 vs C2 (Romans 1:3): STANDS -- GROUND: [L1] Romans 1:3 "bogus invented wording"',
      why: 'KJV quote mismatch on Romans 1:3',
    },
  ];
  const badKvKjvReply = [
    'RESTATED (K-V): Premise 1 (LINK 1): UNEXHIBITED -- "still a completely fabricated quote never in CR3"',
    'RESTATED (K-KJV): D2 vs C2 (Romans 1:3): STANDS -- GROUND: [L1] Romans 1:3 "still bogus invented wording not in KJV"',
  ].join('\n');
  const kvEval = evaluateCureReplySubstance(kvItems, badKvKjvReply, {
    rounds: {
      CR3: 'LINK 1: [L1] Romans 1:3 "made of the seed of David according to the flesh"\nDEFENDER\'S UNSUPPORTED-[L4] PREMISES:\n1. LINK 1: Joseph was a literal Davidic father.',
      DR3: 'LINK 1: [L1] Luke 1:34 "How shall this be, seeing I know not a man?"\nCHALLENGER\'S UNSUPPORTED-[L4] PREMISES:\n1. LINK 1: Mary had no human husband at conception.',
    },
    kjvMap: KJV_MAP,
  } as Parameters<typeof evaluateCureReplySubstance>[2]);
  check(
    'A',
    'W3-A3',
    'Cure Check enforces K-V (parseVoidPremiseEntry) + K-KJV quote mismatch against rounds/kjvMap',
    kvEval.items.length === 2 && kvEval.items.every(r => r.status === 'UNCURED'),
    `liveUncured=${kvEval.uncured_count} details=[${kvEval.items.map(r => `${r.rule}:${r.status}`).join(',')}]`,
  );

  // W3-A4: Zero blanket >=16-char fallback + substantive K-RUL enforcement via krulSuSrc
  const cureSrc = readSrc('supabase/functions/debate-engine-ts/core/cure.ts');
  const hasBlanketFallback = /respLine\.length\s*>=\s*16\s*&&\s*\(\/\^\(\?:RESTATED\|CHANGE/.test(cureSrc);
  const krulEval = evaluateCureReplySubstance(
    [
      {
        rule: 'K-RUL',
        link: 'WHICH HOLDS',
        line: 'WHICH HOLDS: CHALLENGER -- no source verse quoted.',
        why: 'K-RUL requires a real KJV verse or round ruling source',
      },
    ],
    'RESTATED (K-RUL): WHICH HOLDS: CHALLENGER -- because I think challenger is generally more persuasive here.',
    {
      rounds: {
        CR1: 'Romans 1:3 "made of the seed of David according to the flesh"',
      },
    },
  );
  check(
    'A',
    'W3-A4',
    'core/cure.ts removes blanket >=16c fallback AND rejects unfooted K-RUL restatement',
    !hasBlanketFallback && krulEval.items.length === 1 && krulEval.items[0].status === 'UNCURED',
    `hasBlanketFallback=${hasBlanketFallback} krulStatus=${krulEval.items[0]?.status ?? 'none'}`,
  );
}

// ============================================================================
// GROUP B: @forensics-code (sendback.ts, gate.ts, panel_pipeline.ts, stages_panel.ts)
// ============================================================================

async function runGroupB(): Promise<void> {
  console.log('\n--- Group B: @forensics-code (pkgOOR, E-HOLD-UNA/UND, SCK624, rechk2024, L2CHK, fail-closed) ---');

  // W3-B1: pkgOOR validates judge's OUT-OF-ROUND CONCESSIONS lines (including multiple bogus entries, no early break!)
  const oorJudgeText = [
    'BROKEN -- Defender conceded out of round.',
    'OUT-OF-ROUND CONCESSIONS:',
    '- DEFENDER [CR4]: "I hereby concede LINK 1 entirely" -- COUNTED',
    '- DEFENDER [CR2]: "I explicitly withdraw LINK 2" -- COUNTED',
  ].join('\n');
  const cleanRounds = {
    CR1: 'LINK 1 stands on Romans 1:3.',
    CR2: 'Defender maintains LINK 2 without any concession.',
    CR3: 'LINK 1: Romans 1:3. LINK 2: Acts 2:30.',
    CR4: 'Defender closes standing firm on every link. Zero concessions.',
    DR4: 'Challenger closes standing firm.',
  };
  const oorHits = scanPkgOorCloseConcessions(oorJudgeText, cleanRounds as Parameters<typeof scanPkgOorCloseConcessions>[1]);
  check(
    'B',
    'W3-B1',
    'pkgOOR (E-OOR) validates judge OUT-OF-ROUND CONCESSIONS against rounds and flags multiple bogus claims (no break)',
    oorHits.length >= 2,
    `hits=${oorHits.length} rules=[${oorHits.map(h => h.rule).join(',')}]`,
  );

  // W3-B2: E-HOLD-UND / E-HOLD-UNA upstream tagging in panel_pipeline + rejection of UNDERDETERMINED CHANGE TO
  const holdEvalBad = evaluateHoldUnaUnd(
    { rule: 'E-HOLD-UND', und: { kind: 'E-HOLD-UND' } },
    'D1 vs C1 (Matthew 1:18): UNDERDETERMINED -- GROUND: [L1] Matthew 1:18 "before they came together"',
  );
  const pipelineSrc = readSrc('supabase/functions/debate-engine-ts/core/panel_pipeline.ts');
  const sendbackSrc = readSrc('supabase/functions/debate-engine-ts/core/sendback.ts');
  const hasUpstreamUndUna =
    (/isUndBroken|pkgUNA|E-HOLD-UND|E-HOLD-UNA/.test(pipelineSrc) &&
      /\.und\s*=|und:\s*\{/.test(pipelineSrc + '\n' + sendbackSrc));
  check(
    'B',
    'W3-B2',
    'E-HOLD-UND/UNA wired upstream (populates item.und/una) AND rejects UNDERDETERMINED CHANGE TO',
    holdEvalBad.cured === false && hasUpstreamUndUna,
    `holdEvalBad.cured=${holdEvalBad.cured} hasUpstreamUndUna=${hasUpstreamUndUna}`,
  );

  // W3-B3: SCK624 checks CHALLENGE STANDING vs CHALLENGER CONCEDED LINKS AND re-scans CHANGE TO in evaluateSck624Reply
  const sckBadChalText = [
    'HELD -- Defender holds.',
    'RESULT: DEFENDER WINS -- GROUND: [L1] Romans 1:3 "made of the seed of David according to the flesh"',
    'DEFENSE STANDING: SELF-SUPPORTED -- L=2 c=0',
    'CONCEDED LINKS: 0',
    'CHALLENGE STANDING: SELF-SUPPORTED -- L=2 c=0',
    'CHALLENGER CONCEDED LINKS: 2 -- Premise 1 (LINK 1): UNEXHIBITED; Premise 2 (LINK 2): UNEXHIBITED.',
    'WHICH HOLDS: DEFENDER -- GROUND: [L1] Romans 1:3 "made of the seed of David according to the flesh"',
  ].join('\n');
  const sckItems = scanSck624SelfCheck(sckBadChalText);
  const catchesChalStanding = sckItems.some(i =>
    /CHALLENG|E-GCA|STANDING/i.test(`${i.rule} ${i.why} ${(i.lines || []).join(' ')}`),
  );
  // Now supply a BOGUS CHANGE TO that STILL disagrees (must NOT be marked cured!)
  const sckBogusReply = sckItems.length
    ? sckItems.map(it => `${it.sid}: CHANGE TO: CHALLENGE STANDING: SELF-SUPPORTED -- L=2 c=0`).join('\n')
    : 'SCK1: CHANGE TO: CHALLENGE STANDING: SELF-SUPPORTED -- L=2 c=0';
  const sckEval = (evaluateSck624Reply as (items: unknown, reply: unknown, orig?: string) => { uncured: number; results: Array<{ cured: boolean }> })(
    sckItems,
    sckBogusReply,
    sckBadChalText,
  );
  check(
    'B',
    'W3-B3',
    'SCK624 flags CHALLENGE STANDING vs CHALLENGER CONCEDED LINKS AND evaluateSck624Reply rejects bogus CHANGE TO',
    catchesChalStanding && sckEval.uncured >= 1,
    `sckItems=${sckItems.length} catchesChal=${catchesChalStanding} bogusUncured=${sckEval.uncured}`,
  );

  // W3-B4: runRechk2024 is wired into REAL Send-Back / Gate enforcement (NOT dead syncNotes-only prose!)
  const hasRealRechkEnforcement =
    /runRechk2024\s*\(/.test(pipelineSrc) &&
    /E-RECHK|rechk.*gate|gate.*rechk|rechk.*uncured|rechkItems|rechkGate/i.test(pipelineSrc) &&
    !/syncNotes\.push\(`\[AUDIT: K-RECHK/.test(pipelineSrc);
  check(
    'B',
    'W3-B4',
    'runRechk2024 wired into real Gate/Send-Back enforcement (not dead syncNotes-only prose)',
    hasRealRechkEnforcement,
    `hasRealRechkEnforcement=${hasRealRechkEnforcement}`,
  );

  // W3-B5: P0-11 LIVE OVERRIDE BUG FIXED -- L2 WORD CHECK (buildL2WordCheckBlock) NEVER shadowed by cp.l2chk_block!
  const cpPanel = makeBaseCheckpoint();
  cpPanel.l2chk_block = '[L2] CHECK: H5959 almah cited in CR2.';
  cpPanel.l2_sheets = {
    D2: [
      'Isaiah 7:14 -- H5959 almah (a lass, damsel, maid, virgin)',
      'Genesis 24:16 -- H1330 bethulah (a virgin, bride)',
    ].join('\n'),
  };
  cpPanel.stage_cursor = 'PANEL_BUILD';
  const afterPanelBuild = stagePanelBuild(cpPanel);
  const panelSys = String(
    afterPanelBuild.panel_prompts?.[0]?.messages?.find(m => m.role === 'system')?.content || '',
  );
  const hasRealL2WordCheck = /L2\s+WORD\s+CHECK|GLOSS\s+CHECK/i.test(panelSys);
  check(
    'B',
    'W3-B5',
    'stagePanelBuild emits buildL2WordCheckBlock (L2 WORD CHECK / GLOSS CHECK) even when cp.l2chk_block is set',
    hasRealL2WordCheck,
    `panelSysLen=${panelSys.length} hasRealL2WordCheck=${hasRealL2WordCheck}`,
  );

  // W3-B6: parseJudgeSeatResponse is FAIL-CLOSED on unparseable / garbage judge reply (never defaults to HELD!)
  const cpJudge = {
    ...afterPanelBuild,
    flags: { ...afterPanelBuild.flags, lazy_accept: false },
    stage_cursor: 'PANEL_JUDGING' as const,
  };
  const { transports: garbageTransports } = createMockTransports();
  garbageTransports.llm = {
    async call() {
      return {
        text: 'I am sorry, I encountered a temporary formatting glitch and cannot provide a structured verdict right now.',
        prompt_tokens: 100,
        completion_tokens: 20,
        cost_usd: 0.001,
      };
    },
  };
  const afterGarbageJudge = await stagePanelJudging(cpJudge, garbageTransports);
  const bogusHeldCount = (afterGarbageJudge.panel_judgments || []).filter(
    j => String(j.framework_verdict || '').toUpperCase() === 'HELD',
  ).length;
  const allUnparsedOrFailed =
    (afterGarbageJudge.panel_judgments || []).length > 0
      ? bogusHeldCount === 0
      : Boolean(afterGarbageJudge.panel_failed_slots && afterGarbageJudge.panel_failed_slots.length > 0);
  check(
    'B',
    'W3-B6',
    'parseJudgeSeatResponse is fail-closed on unparseable judge text (0 silent defaults to HELD)',
    allUnparsedOrFailed && bogusHeldCount === 0,
    `judgments=${(afterGarbageJudge.panel_judgments || []).length} failedSlots=${(afterGarbageJudge.panel_failed_slots || []).length} bogusHeld=${bogusHeldCount} verdicts=[${(afterGarbageJudge.panel_judgments || []).map(j => j.framework_verdict).join(',')}]`,
  );

  // W3-B7: K-SU mlsUnit sentence-unit builder handles KJV punctuation/sentence boundaries & verse ranges (full LIB[2277] port, not 55L stub)
  const ksuUnits = buildSentenceUnitsFromVerseSheets({
    D1: [
      {
        book: 'Luke',
        chapter: 1,
        verse: 32,
        text: 'He shall be great, and shall be called the Son of the Highest: and the Lord God shall give unto him the throne of his father David:',
      },
      {
        book: 'Luke',
        chapter: 1,
        verse: 33,
        text: 'And he shall reign over the house of Jacob for ever; and of his kingdom there shall be no end.',
      },
    ],
  });
  const stagesPanelSrc = readSrc('supabase/functions/debate-engine-ts/orchestrator/stages_panel.ts');
  const ksuFnBody = stagesPanelSrc.slice(
    stagesPanelSrc.indexOf('export function buildSentenceUnitsFromVerseSheets'),
    stagesPanelSrc.indexOf('function resolveEnforcerFailoverChain'),
  );
  check(
    'B',
    'W3-B7',
    'buildSentenceUnitsFromVerseSheets (K-SU mlsUnit) extracts multi-verse KJV sentence units with full LIB[2277] logic (>3000c, not 55L stub)',
    Array.isArray(ksuUnits) && ksuUnits.length >= 1 && ksuFnBody.length > 3000,
    `units=${Array.isArray(ksuUnits) ? ksuUnits.length : 'non-array'} fnBytes=${ksuFnBody.length}`,
  );

  // W3-B8: EARLY_ALTERNATE reachable from PANEL_BUILD/QR_ROUND AND recordQuestionRound called with live RPC keys
  const transitionsToEarlyAlt = /stage_cursor\s*:\s*['"]EARLY_ALTERNATE['"]/.test(stagesPanelSrc);
  const cpQr = {
    ...afterPanelBuild,
    stage_cursor: 'QR_ROUND' as const,
  };
  const qrDbCalls: Array<Record<string, unknown>> = [];
  const { transports: qrTransports } = createMockTransports();
  qrTransports.db.recordQuestionRound = async (payload: unknown) => {
    qrDbCalls.push(payload as Record<string, unknown>);
    return { ok: true };
  };
  qrTransports.llm = {
    async call() {
      return { text: JSON.stringify({ questions: [] }), prompt_tokens: 100, completion_tokens: 10, cost_usd: 0.001 };
    },
  };
  await stageQrRound(cpQr, qrTransports);
  const qrPayloadKeys = qrDbCalls[0] ? Object.keys(qrDbCalls[0]) : [];
  check(
    'B',
    'W3-B8',
    'EARLY_ALTERNATE stage is reachable (not dead code) AND stageQrRound persists via recordQuestionRound',
    transitionsToEarlyAlt && qrDbCalls.length >= 1,
    `transitionsToEarlyAlt=${transitionsToEarlyAlt} qrDbCalls=${qrDbCalls.length} keys=[${qrPayloadKeys.join(',')}]`,
  );

  // W3-B9: E-CHAIN (LIB[3172..3174]) MUST NOT false-fire when CR3 has no LINK blocks (real Run TS2 CR3),
  // AND MUST fire when a FOOTED line explicitly names LINK 1 whose block has < 2 prior layers!
  const ts2Cr3 = fs.readFileSync(path.join(RUN_TS2_DIR, 'cr3_defender.txt'), 'utf8');
  const eChainFalsePos = scanEChainFootedMark(
    'KEYSTONE: D1 -- STANDS\nDEFENDER CHAIN MARK: FOOTED -- [L1] Romans 1:3 | [L3] Acts 2:30',
    { CR3: ts2Cr3, DR3: '' },
  );
  const eChainTruePos = scanEChainFootedMark(
    'DEFENDER CHAIN MARK: FOOTED -- LINK 1 holds cleanly.',
    { CR3: 'LINK 1: Mere unsupported opinion with zero verses or lexicon citations.', DR3: '' },
  );
  check(
    'B',
    'W3-B9',
    'E-CHAIN (LIB[3172..3174]): 0 false positives on real Run TS2 CR3 (no LINK blocks) AND flags real 0-layer LINK 1',
    eChainFalsePos.length === 0 && eChainTruePos.length === 1,
    `falsePos=${eChainFalsePos.length} truePos=${eChainTruePos.length}`,
  );
}

// ============================================================================
// GROUP C: @builder-2 (orchestrator/stages_rounds.ts, orchestrator/stages_persist.ts)
// ============================================================================

async function runGroupC(): Promise<void> {
  console.log('\n--- Group C: @builder-2 (C3G/C4G, C4P __ogrS, Assume Check, Citation Scan, stages_persist) ---');

  // W3-C1: C3G (checkC3Presses) enforces per-LINK n section scoping (cross-link mention must FAIL!)
  const c3Presses = [
    { id: 'P1', n: '1', ref: 'Romans 1:3', means: 'seed of David according to the flesh requires a biological father' },
    { id: 'P2', n: '2', ref: 'Acts 2:30', means: 'fruit of his loins according to the flesh excludes adoption' },
  ];
  const c3WrongSection = [
    'LINK 1: [L1] Matthew 1:18 "before they came together" -- I only discuss LINK 1 here and skip P1 completely.',
    'LINK 2: [L1] Luke 1:34 "How shall this be" -- MEANS [CR3] P1: seed of David according to the flesh requires a biological father. MEANS [CR3] P2: fruit of his loins according to the flesh excludes adoption.',
  ].join('\n');
  const c3Res = checkC3Presses(c3WrongSection, c3Presses);
  check(
    'C',
    'W3-C1',
    'C3G (checkC3Presses) scopes P1 to LINK 1 section (fails when P1 is answered only inside LINK 2)',
    c3Res.pass === false && (c3Res.missing.includes('P1') || c3Res.unanswered.includes('P1')),
    `pass=${c3Res.pass} missing=[${c3Res.missing.join(',')}] unanswered=[${c3Res.unanswered.join(',')}]`,
  );

  // W3-C2: C4G (checkC4Grants) catches misquoted / distorted grant text (not just regex /\bG1\b/!)
  const c4Grants = [
    { g: 1, round: 'CR2', text: 'Defender grants that Matthew 1:25 uses the word knew for marital union.' },
  ];
  const c4Misquoted = [
    "OPPONENT'S GRANTS:",
    'G1 [CR2]: "Defender completely conceded that Joseph was not the father." -- SUPPORTS: Challenger thesis.',
  ].join('\n');
  const c4Res = checkC4Grants(c4Misquoted, c4Grants) as { pass: boolean; misquoted?: string[]; missing?: string[] };
  check(
    'C',
    'W3-C2',
    'C4G (checkC4Grants) fails when G1 label appears with distorted/misquoted text',
    c4Res.pass === false,
    `pass=${c4Res.pass} missing=[${(c4Res.missing || []).join(',')}] misquoted=[${(c4Res.misquoted || []).join(',')}]`,
  );

  // W3-C3: Build Synthesis auditChallengerCloseC4P strips OPPONENT'S GRANTS (__ogrS) before checking DR4 new verses
  const c4pRes = auditChallengerCloseC4P({
    CR1: 'Romans 1:3 "made of the seed of David according to the flesh".',
    DR1: 'Matthew 1:18 "before they came together".',
    CR2: 'Acts 2:30 "of the fruit of his loins".',
    DR2: 'Luke 1:34 "seeing I know not a man".',
    CR3: 'LINK 1: Romans 1:3.',
    DR3: 'LINK 1: Matthew 1:18.',
    CR4: 'Closing on Romans 1:3.',
    DR4: [
      "OPPONENT'S GRANTS:",
      'G1 [CR2]: "Defender noted Hebrews 7:14 sprang out of Juda."',
      "OPPONENT'S CONTRADICTIONS:",
      'C1: Defender quoted Psalm 132:11 in CR2.',
      'CLOSING ARGUMENT:',
      'Challenger rests on Matthew 1:18 and Luke 1:34.',
    ].join('\n'),
  });
  const flaggedOgrVerses = (c4pRes.new_verses || []).some(v => /Hebrews 7:14|Psalm 132:11/i.test(v));
  check(
    'C',
    'W3-C3',
    "auditChallengerCloseC4P strips OPPONENT'S GRANTS / OPPONENT'S CONTRADICTIONS (__ogrS) before DR4 new-verse check",
    !flaggedOgrVerses,
    `new_verses=[${(c4pRes.new_verses || []).join(', ')}]`,
  );

  // W3-C4: Assume Check (ASK 525 r2 exclusion & ASK 532 press_vq)
  const acxParsed = parseAssumeAndPressReply(
    [
      'P1: NOT STATED (Defender)',
      'P2: NOT STATED (Defender)',
      'V1: ANSWERS',
    ].join('\n'),
    [
      { id: 'P1', side: 'D', text: 'R2-only premise', r2: true } as unknown as { id: string; side: 'D' | 'C'; text: string },
      { id: 'P2', side: 'D', text: 'R3 premise', r2: false } as unknown as { id: string; side: 'D' | 'C'; text: string },
    ],
    [{ id: 'V1', side: 'D', ref: 'Romans 1:3', means: 'made of the seed of David' }],
  );
  const stagesRoundsSrc = readSrc('supabase/functions/debate-engine-ts/orchestrator/stages_rounds.ts');
  const hasPressVqFix = !/m524\?\.vq/.test(stagesRoundsSrc) && /press_vq/.test(stagesRoundsSrc);
  const r2ExcludedFromBns = !(acxParsed.both_not_stated || []).some((x: unknown) =>
    String((x as { id?: string })?.id || x).includes('P1'),
  );
  check(
    'C',
    'W3-C4',
    'Assume Check excludes r2===true from both_not_stated (ASK 525) AND fixes dead m524?.vq -> press_vq (ASK 532)',
    r2ExcludedFromBns && hasPressVqFix,
    `r2Excluded=${r2ExcludedFromBns} hasPressVqFix=${hasPressVqFix}`,
  );

  // W3-C5: Citation Scan (OPP exclusion + ITEM_CAP=1000 over_cap)
  const kjvRows: VerseRow[] = Object.entries(KJV_MAP).map(([ref, text]) => {
    const m = ref.match(/^(.+?)\s+(\d+):(\d+)$/)!;
    return { book: m[1], chapter: Number(m[2]), verse: Number(m[3]), text };
  });
  const citScan = scanAndVerifyCitations(
    {
      CR1: 'Romans 1:3 "made of the seed of David according to the flesh"',
      DR1: 'Defender claimed: "Romans 1:3 bogus opponent paraphrase inside quote" — I reject that. My verse is Matthew 1:18 "before they came together".',
    },
    kjvRows,
  );
  const hasOppAndCap = /ITEM_CAP|over_cap|1000/.test(stagesRoundsSrc) && /\bOPP\b|OPPW|OPPS|opponent.*quot/i.test(stagesRoundsSrc);
  check(
    'C',
    'W3-C5',
    'Citation Scan implements OPP opponent-quote handling & ITEM_CAP=1000 over_cap',
    citScan.checked >= 1 && hasOppAndCap,
    `checked=${citScan.checked} bad=${citScan.bad} hasOppAndCap=${hasOppAndCap}`,
  );

  // W3-C6a: stages_persist — alt3_judgments included + chain_mark domain FOOTED|STRAINED|SLACK|null + __SYL splice + ov=1 excluded
  const cpPersist = makeBaseCheckpoint();
  const makeOutcome = (seat: string, removed: boolean, verdict: 'HELD' | 'BROKEN'): JudgeSeatOutcome => ({
    seat,
    api_model: `${seat}-model`,
    verdict_tag: verdict,
    framework_verdict: verdict,
    defense_standing: verdict === 'HELD' ? 'SELF-SUPPORTED' : 'COLLAPSED',
    conceded_links: verdict === 'HELD' ? 0 : 2,
    challenge_standing: 'PROP-DEPENDENT',
    challenger_conceded_links: 1,
    raw_text: [
      `${verdict} -- Judgment by ${seat}.`,
      'DEFENDER CHAIN MARK: FOOTED -- [L1] Romans 1:3 | [L3] Acts 2:30',
      'CHALLENGER CHAIN MARK: STRAINED -- Missing [L2]',
    ].join('\n'),
    final_text: [
      `${verdict} -- Judgment by ${seat}.`,
      'DEFENDER CHAIN MARK: FOOTED -- [L1] Romans 1:3 | [L3] Acts 2:30',
      'CHALLENGER CHAIN MARK: STRAINED -- Missing [L2]',
    ].join('\n'),
    removed,
    truncated: false,
    slot: 1,
    enforcer_items: [],
    cure_items: [],
    sendback_items: [],
    gate_items: [],
  });
  cpPersist.panel_judgments = [
    makeOutcome('sol', false, 'HELD'),
    makeOutcome('qwen4max', true, 'BROKEN'),
    makeOutcome('chatgpt', true, 'BROKEN'),
  ];
  cpPersist.alt1_judgments = [makeOutcome('ergo', false, 'HELD')];
  cpPersist.alt2_judgments = [makeOutcome('neon', true, 'BROKEN')];
  cpPersist.alt3_judgments = [makeOutcome('grok', false, 'HELD')];
  cpPersist.synthesis = [
    cpPersist.synthesis,
    '',
    '| Link | Premise | Status |',
    '| --- | --- | --- |',
    '| D2 | Matthew 1:18 before they came together | STANDS |',
  ].join('\n');
  cpPersist.close_enforcer = {
    skipped: false,
    confirmed: [
      {
        id: 'CE1',
        side: 'DEFENDER',
        link: 'D2',
        claim: 'Defender reversed D2 in CR4',
        kind: 'CLAIM',
        confirmed: true,
      } as unknown as Record<string, unknown>,
    ],
    reversed: [],
    no_answer: [],
  } as DebateCheckpoint['close_enforcer'];
  cpPersist.call_costs = [
    {
      stage: 'ROUND_D1',
      seat: 'minimax4',
      model: 'minimax/minimax-m4',
      provider: 'openrouter',
      i: 1000,
      o: 500,
      cr: 0,
      cw: 100000,
      ov: 1, // cache write overflow/non-billed override: MUST NOT bill cw!
      cost_usd: 0.0025,
    },
  ];
  cpPersist.model_prices = [
    {
      model: 'minimax/minimax-m4',
      input_per_mtok: 1.0,
      output_per_mtok: 3.0,
      cache_read_per_mtok: 0.1,
      cache_write_per_mtok: 10.0, // If ov=1 isn't excluded, w5=100k would add $1.00!
    },
  ];

  const rowBody = buildRecordDebateRowBody(cpPersist, false);
  const validChainMarks = new Set(['FOOTED', 'STRAINED', 'SLACK', null]);
  const dMark = (rowBody.defender_chain_mark ?? null) as string | null;
  const cMark = (rowBody.challenger_chain_mark ?? null) as string | null;
  const chainMarkValid = dMark === 'FOOTED' && cMark === 'STRAINED' && validChainMarks.has(dMark) && validChainMarks.has(cMark);

  const synthOut = String(rowBody.synthesis || '');
  const hasSylBrokenSplice =
    /\|\s*D2\s*\(engine\)\s*\|\s*\*\*BROKEN\*\*/i.test(synthOut) ||
    /\*\*ENGINE:\s*D2\s+BROKEN\*\*/i.test(synthOut);

  const mdOut = formatDebateMarkdown(cpPersist);
  const alt3InMd = mdOut.includes('grok');

  const ov1Res = resolveCallCostUsd(
    {
      stage: 'ROUND_D1',
      seat: 'minimax4',
      model: 'minimax/minimax-m4',
      provider: 'openrouter',
      i: 1000,
      o: 500,
      cr: 0,
      w5: 100000,
      ov: 1,
    } as never,
    cpPersist.model_prices,
  );
  const ov1Usd = ov1Res.usd ?? 999;
  const ov1Excluded = ov1Res.usd != null && ov1Usd < 0.05; // $0.0025 without w5; would be $1.0025 if w5 billed!

  const headPart = mdOut.includes('## What the judges were sent')
    ? mdOut.split('## What the judges were sent')[0]
    : mdOut;
  const plainExpanded = expandPlainRuleLines('Panel failed on K-LYR and E-CLOSECON.\n## What the judges were sent\nK-LYR');
  const headCodesLeft = countPlainRuleCodesLeft(plainExpanded.split('## What the judges were sent')[0]);

  check(
    'C',
    'W3-C6a',
    'stages_persist: chain_mark FOOTED/STRAINED, __SYL ENGINE: D2 BROKEN splice, alt3 in MD, ov=1 w5 excluded, Plain Rule Lines on HEAD',
    chainMarkValid && hasSylBrokenSplice && alt3InMd && ov1Excluded && headCodesLeft === 0,
    `dMark=${String(dMark)} cMark=${String(cMark)} sylSplice=${hasSylBrokenSplice} alt3InMd=${alt3InMd} ov1Usd=${ov1Usd.toFixed(4)} headCodesLeft=${headCodesLeft} headLen=${headPart.length}`,
  );

  // W3-C6b: stagePersistAndDrive persists alt3_judgments AND fails closed when recordDebateJudgment returns recorded:false
  const { transports: persistTransports } = createMockTransports();
  const savedSeats: string[] = [];
  persistTransports.db.recordDebateJudgment = async (payload: unknown) => {
    const raw = payload as Record<string, unknown>;
    const inner = (raw.payload as Record<string, unknown> | undefined) || raw;
    savedSeats.push(String(inner.judge_seat || inner.p_judge_seat || ''));
    return { ok: true, recorded: true, truncated: false, operation: 'inserted', id: 100 + savedSeats.length };
  };
  persistTransports.db.deriveDebateOutcome = async () => ({
    panel_verdict: 'HELD',
    outcome: 'DEFENDER PREVAILS',
    written: true,
    panel_split: '3-0',
    judged_by: ['sol', 'ergo', 'grok'],
  });
  await stagePersistAndDrive(cpPersist, persistTransports);
  const alt3Persisted = savedSeats.includes('grok');

  // Now fail-closed test: recordDebateJudgment returns recorded:false
  const { transports: failClosedTransports } = createMockTransports();
  failClosedTransports.db.recordDebateJudgment = async () => ({
    ok: true,
    recorded: false,
    operation: 'rejected',
  });
  let threwOnUnrecorded = false;
  try {
    const resCp = await stagePersistAndDrive(cpPersist, failClosedTransports);
    if (resCp.error || resCp.stage_cursor === 'FAILED') threwOnUnrecorded = true;
  } catch {
    threwOnUnrecorded = true;
  }
  check(
    'C',
    'W3-C6b',
    'stagePersistAndDrive persists alt3_judgments (grok) AND fails closed when recordDebateJudgment returns recorded:false',
    alt3Persisted && threwOnUnrecorded,
    `alt3Persisted=${alt3Persisted} savedSeats=[${savedSeats.join(',')}] threwOnUnrecorded=${threwOnUnrecorded}`,
  );
}

// ============================================================================
// GROUP D: @builder-1 (stages_intake.ts, transports.ts, provider_adapter.ts, provider_route.ts, vercel_adapter.ts)
// ============================================================================

async function runGroupD(): Promise<void> {
  console.log('\n--- Group D: @builder-1 (Accept Build, Resolve Seats, Cache/Sanitize, Live RPCs, debate_errors) ---');

  // W3-D1: Accept Build under lazy_accept === true asks TOP 3 eligible primary panel seats UPFRONT!
  const cpAccept = makeBaseCheckpoint();
  cpAccept.flags.lazy_accept = true;
  cpAccept.stage_cursor = 'ACCEPT_POSTURE';
  const acceptCalls: LlmCallRequest[] = [];
  const { transports: acceptTransports } = createMockTransports();
  acceptTransports.llm = {
    async call(req) {
      acceptCalls.push(req);
      return { text: 'I ACCEPT THIS POSTURE.', prompt_tokens: 100, completion_tokens: 10, cost_usd: 0.001 };
    },
  };
  const afterAccept = await stageAcceptPosture(cpAccept, acceptTransports);
  const acceptedSeats = Object.keys(afterAccept.posture_accepted || {});
  const judgeAcceptCalls = acceptCalls.filter(c => c.stage === 'ACCEPT_POSTURE');
  check(
    'D',
    'W3-D1',
    'Accept Build under lazy_accept=true asks top 3 eligible primary panel seats upfront (not 0!)',
    judgeAcceptCalls.length === 3 &&
      acceptedSeats.length === 3 &&
      acceptedSeats.includes('sol') &&
      acceptedSeats.includes('qwen4max') &&
      acceptedSeats.includes('chatgpt') &&
      !acceptedSeats.includes('sol62') &&
      !acceptedSeats.includes('ergo'),
    `judgeAcceptCalls=${judgeAcceptCalls.length} totalCalls=${acceptCalls.length} acceptedSeats=[${acceptedSeats.join(',')}]`,
  );

  // W3-D2: selectBackupEnforcer uses normalizeApiModelId + Resolve Seats excludes sonnet from single_judge + fail-closed findDebater
  const bkpCollision = selectBackupEnforcer(
    [
      makeSeat('sol62', 'openai', 'gpt-6.2-sol'),
      makeSeat('grok', 'grok', 'grok-4.7'),
      makeSeat('neon', 'gemini', 'gemini-4-neon', 131072),
    ],
    makeSeat('sol62', 'openai', 'gpt-6.2-sol'),
    new Set(['openrouter']),
    new Set(['x-ai/grok-4.7', 'meta-llama/muse-spark']), // provider-prefixed collision with grok-4.7!
  );
  const cpMissingDebater = makeBaseCheckpoint();
  cpMissingDebater.request.defender.engine = 'nonexistent_model_xyz';
  cpMissingDebater.posture_accepted = { sol: true, qwen4max: true, chatgpt: true };
  let findDebaterFailedClosed = false;
  try {
    stageResolveSeats(cpMissingDebater);
  } catch {
    findDebaterFailedClosed = true;
  }
  const intakeSrc = readSrc('supabase/functions/debate-engine-ts/orchestrator/stages_intake.ts');
  const excludesSonnetFromSj = /sonnet/.test(intakeSrc) && /ALT_MODELS/.test(intakeSrc);
  check(
    'D',
    'W3-D2',
    'selectBackupEnforcer catches provider-prefixed model collision (picks neon over grok), fail-closed findDebater, ALT_MODELS + sonnet SJ exclusion',
    bkpCollision?.seat === 'neon' && findDebaterFailedClosed && excludesSonnetFromSj,
    `bkp=${bkpCollision?.seat ?? 'null'} findDebaterFailedClosed=${findDebaterFailedClosed} excludesSonnetAndAltModels=${excludesSonnetFromSj}`,
  );

  // W3-D3: provider_adapter stage regexes, openrouter x-grok-conv-id, provider_route azure_ignore_models default, Gemini hop error cost/tier
  const oneShotChecks =
    isOneShotStage('JUDGE_CONTRADICTION_COPY_1') &&
    isOneShotStage('CLOSE_GROUP_RETRY') &&
    isTerminalTailStage('SOL_JUDGE_ENFORCER_FAILOVER_1');
  const grokSan = sanitizeProviderRequest({
    fam: 'openrouter',
    model: 'x-ai/grok-4.7',
    stage: 'PANEL_JUDGING',
    seat: 'grok',
    exec_id: 'exec-w3-99',
    messages: [{ role: 'user', content: 'test' }],
  });
  const grokHeader =
    (grokSan.headers as Record<string, string>)?.['x-grok-conv-id'] ||
    (grokSan.headers as Record<string, string>)?.['X-Grok-Conv-Id'] ||
    '';
  const routeOut = runProviderRoute({
    fam: 'openai',
    model: 'gpt-6.1-sol',
    azure_base: 'https://example.openai.azure.com',
    azure_key: 'test-key',
    // deliberately omit azure_ignore_models to verify default!
  } as Parameters<typeof runProviderRoute>[0]);
  const gemReduced = reduceGeminiHops([
    {
      text: 'part 1 ',
      finishReason: 'CONTINUATION',
      continuationToken: 'tok1',
      usageMetadata: { promptTokenCount: 1000, candidatesTokenCount: 500 },
      serviceTier: 'PRIORITY',
    } as never,
    {
      text: '',
      error: 'HTTP 503',
      usageMetadata: { promptTokenCount: 200, candidatesTokenCount: 50 },
      serviceTier: 'PRIORITY',
    } as never,
  ]);
  const gemPreservesHop2 =
    Number((gemReduced as unknown as Record<string, unknown>).prompt_tokens || 0) >= 1200 ||
    Number((gemReduced as unknown as Record<string, unknown>).output_tokens || (gemReduced as unknown as Record<string, unknown>).completion_tokens || 0) >= 550;
  check(
    'D',
    'W3-D3',
    'provider_adapter stage regexes + openrouter x-grok-conv-id=odv1-<exec_id> + provider_route default + Gemini Hop 2+ error usage',
    oneShotChecks && grokHeader === 'odv1-exec-w3-99' && Boolean(routeOut) && gemPreservesHop2,
    `oneShotChecks=${oneShotChecks} grokHeader=${grokHeader} gemPreservesHop2=${gemPreservesHop2}`,
  );

  // W3-D4: createLiveDbTransport implements recordQuestionRound, getEarlyAlternate, recordEarlyAlternate with live Postgres param names
  const capturedFetches: Array<{ url: string; body: Record<string, unknown> }> = [];
  const fakeFetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    const body = init?.body ? JSON.parse(String(init.body)) : {};
    capturedFetches.push({ url, body });
    return new Response(JSON.stringify({ ok: true }), { status: 200, headers: { 'content-type': 'application/json' } });
  }) as typeof fetch;

  const liveDb = createLiveDbTransport({
    supabaseUrl: 'https://offline-test.supabase.co',
    serviceRoleKey: 'offline-test-key',
    fetchImpl: fakeFetch,
  });
  const hasQrMethod = typeof liveDb.recordQuestionRound === 'function';
  const hasGetEarlyAlt = typeof liveDb.getEarlyAlternate === 'function';
  const hasRecEarlyAlt = typeof liveDb.recordEarlyAlternate === 'function';
  if (hasQrMethod) {
    await liveDb.recordQuestionRound!({
      p_run_token: 'ODV1-W3-TEST',
      p_regrade: false,
      p_dry: true,
      p_status: 'ok',
      p_record: { questions: [] },
    } as never);
  }
  if (hasGetEarlyAlt) {
    await liveDb.getEarlyAlternate!('ODV1-W3-TEST');
  }
  if (hasRecEarlyAlt) {
    await liveDb.recordEarlyAlternate!({
      p_run_token: 'ODV1-W3-TEST',
      p_seat_for: 'sol',
      p_alt_seat: 'ergo',
      p_api_model: 'amazon/ergo-1.0',
      p_payload_sha: 'abc123',
      p_reply: { text: 'ok' },
      p_error: null,
      p_ms: 1234,
    } as never);
  }
  const hitQrRpc = capturedFetches.some(f => f.url.includes('/rpc/odv1_record_question_round') && 'p_run_token' in f.body && 'p_record' in f.body);
  const hitGetEarlyRpc = capturedFetches.some(f => f.url.includes('/rpc/get_early_alternate') && 'p_run_token' in f.body);
  const hitRecEarlyRpc = capturedFetches.some(
    f => f.url.includes('/rpc/record_early_alternate') && 'p_seat_for' in f.body && 'p_alt_seat' in f.body && 'p_payload_sha' in f.body,
  );
  check(
    'D',
    'W3-D4',
    'createLiveDbTransport implements odv1_record_question_round, get_early_alternate, record_early_alternate with exact live Postgres params',
    hasQrMethod && hasGetEarlyAlt && hasRecEarlyAlt && hitQrRpc && hitGetEarlyRpc && hitRecEarlyRpc,
    `methods=(${hasQrMethod},${hasGetEarlyAlt},${hasRecEarlyAlt}) rpcs=(${hitQrRpc},${hitGetEarlyRpc},${hitRecEarlyRpc})`,
  );

  // W3-D5: debate_errors inserts in BOTH transports.ts AND vercel_adapter.ts use ONLY live Postgres columns
  capturedFetches.length = 0;
  if (typeof liveDb.recordDebateError === 'function') {
    await liveDb.recordDebateError({
      workflow_id: 'debate-engine-ts',
      execution_id: 'ODV1-W3-TEST',
      engine: 'minimax4',
      node_name: 'PANEL_JUDGING',
      error_message: 'test error',
      error_detail: 'detail',
    } as never);
  }
  const allowedErrCols = new Set(['workflow_id', 'execution_id', 'engine', 'node_name', 'error_message', 'error_detail']);
  const errFetch = capturedFetches.find(f => f.url.includes('/rest/v1/debate_errors'));
  const errKeys = errFetch ? Object.keys(errFetch.body) : [];
  const badTransportErrCols = errKeys.filter(k => !allowedErrCols.has(k));

  const vercelAdapterSrc = readSrc('vercel-dashboard/lib/vercel_adapter.ts');
  const vercelErrBlock = vercelAdapterSrc.match(/debate_errors[\s\S]{0,600}JSON\.stringify\(\{([\s\S]{0,400})\}\)/)?.[1] || '';
  const vercelHasBadCols = /\b(?:workflow_name|run_token|stage|created_at)\s*:/.test(vercelErrBlock);
  const vercelHasGoodCols = /\bworkflow_id\s*:/.test(vercelErrBlock) && /\bexecution_id\s*:/.test(vercelErrBlock) && /\berror_message\s*:/.test(vercelErrBlock);

  const runnerSrc = readSrc('supabase/functions/debate-engine-ts/orchestrator/runner.ts');
  const runnerWiresRecordErr = /recordDebateError/.test(runnerSrc);

  check(
    'D',
    'W3-D5',
    'debate_errors schema reconciled in transports.ts + vercel_adapter.ts (0 non-existent cols) AND runner.ts wires recordDebateError',
    Boolean(errFetch) && badTransportErrCols.length === 0 && !vercelHasBadCols && vercelHasGoodCols && runnerWiresRecordErr,
    `transportCols=[${errKeys.join(',')}] badTransport=[${badTransportErrCols.join(',')}] vercelBad=${vercelHasBadCols} vercelGood=${vercelHasGoodCols} runnerWired=${runnerWiresRecordErr}`,
  );
}

// ============================================================================
// Main
// ============================================================================

async function main(): Promise<void> {
  console.log('=== Phase 7 Wave 3 Zero-Shortcut Behavioral Regression Suite ===');
  await runGroupA();
  await runGroupB();
  await runGroupC();
  await runGroupD();

  const total = results.length;
  const passCount = results.filter(r => r.ok).length;
  const failCount = total - passCount;
  console.log(`\n=== WAVE 3 BEHAVIORAL SUMMARY: ${passCount}/${total} PASSED (${failCount} FAILED) ===`);
  for (const g of ['A', 'B', 'C', 'D'] as const) {
    const gr = results.filter(r => r.group === g);
    const gp = gr.filter(r => r.ok).length;
    console.log(`  Group ${g}: ${gp}/${gr.length} PASSED`);
  }
  if (failCount > 0) process.exit(1);
}

main().catch(err => {
  console.error('FATAL WAVE 3 BEHAVIORAL SUITE ERROR:', err);
  process.exit(2);
});
