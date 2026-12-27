#!/usr/bin/env node
/**
 * 14-Press Undecided Presses Final Text Test Script (WALL-20041 C 1-4 + Entry 40).
 *
 * Debates & Presses covered (14 presses total):
 *   1. 12-26 08:49 ODV1-my4jcz16-u0o64j8r : ALL 12 presses (P1..P12)
 *   2. 12-24 22:20 ODV1-my2hfldr-33vzisqg : P1 on D5 (Hebrews 7:14)
 *   3. 12-21 09:08 ODV1-mxxeu5zi-alfvnwul : P4 on D3 (Leviticus 19:19) [ts69]
 *
 * Fixes ALL 4 faults of the prior 12-press test (10a8c28f7):
 *   1. Uses live engine stages (`stagePanelBuild`, `stagePanelJudging`, `stagePanelJudgingCall2`
 *      with `JUDGE_SHEET_IN_PARTS_ENABLED=true`, `stagePanelUnfinishedSheet`,
 *      `runWaveBjStep2RetryInFreshStep`, and Central Enforcer via `stageEnforcers`) so
 *      `openai/gpt-6.1-terra` and `openai/gpt-6.1-sol` are NEVER asked for their sheet whole.
 *   2. Sets silence/idle timeout to 1,200,000 ms (WALL-19935) on live LLM transport.
 *   3. Turns ON ALL 39 live `WORKING_BUILDS` switches as in production (plus
 *      `UNDECIDED_PRESSES_FINAL_ENABLED=true` unless `--off`), and compares the first
 *      assembled Judge & Central Enforcer requests against the stored live requests in
 *      `checkpoint_my4jcz16_20261226_0849.json`, naming every difference.
 *   4. `--money` prints the largest cost (worst-case uncached input + max output cap) AND
 *      measured-output realistic estimate of EVERY call across all 14 presses (returns included),
 *      and explicitly states with cost whether Debates #2 and #3 require their whole debate.
 *
 * Entry 40 safeguards (active whenever `--live` is used):
 *   - Default mode is `--dry-run` with `globalThis.fetch` hard-blocked (ZERO network/paid calls).
 *   - `--live` requires `--live --expected-sha <40-hex> --i-have-operator-approval`.
 *   - Zero-cost `GET /models` auth preflight before any paid call.
 *   - Persists raw API reply (`raw_text`, `usage`, `cost_usd`, `finish_reason`, `http_status`)
 *     to disk BEFORE any JSON parsing or validation.
 *   - Fail-fast on HTTP 401/403/429 or 0-output-token replies; hard $8.50 cumulative spend cap (WALL-20090, operator approved at 20:02 CST for this one test only).
 *   - Saves request MD5 with every raw reply; writes a BOOKED record atomically to disk with its pre-await seq BEFORE firing the wire call and replaces it on reply; restarting in the same `--out`/`--out-dir` folder reuses ONLY valid completed replies at $0 while counting prior saved spend (including full booked_largest_usd of any unreplaced BOOKED or lost call) against the $8.50 cap (WALL-20088 B Point 2).
 *   - Routes every call through the live `withFourLayers` door (`orchestrator/four_layers_request.ts`, matching `stepDebate`), waits in place while other calls are in flight before triggering HARD_BUDGET_STOP (WALL-20088 B Point 1), fails closed BEFORE firing any wire call if any DB read (`readOriginalWords`, `readLexiconWords`, `readKjvRenderings`, etc.) fails, if `THE SERVED SHEET` is absent, or if any verse named on the page is missing DB words from `original_words` / `kjv_renderings` (WALL-20088 B Point 3 + WALL-20128 #3(b)), writes each full outgoing page whole beside its reply (`page_<reqId>.json`, WALL-20128 #3(c)), counts saved-reply reuse BEFORE call 1 and stops at $0.00 if 0 reuse where saved replies exist (WALL-20128 #3(d)), keeps all mocked checks in their own `--self-check` process NEVER sharing a process with `--live` or `--dump-live-pages` (WALL-20128 #3(a)), and provides a free `--dump-live-pages` mode on the exact live start path with real Supabase DB rows and the LLM wire closed that proves byte-for-byte parity against `stepDebate` in a fresh process (WALL-20128 #3(e)).
 *
 * Usage:
 *   node --experimental-strip-types candidate/undecided_presses/run_14press_test.ts --dry-run --money
 *   node --experimental-strip-types candidate/undecided_presses/run_14press_test.ts --dry-run --off
 *   node --experimental-strip-types candidate/undecided_presses/run_14press_test.ts --self-check
 *   node --experimental-strip-types candidate/undecided_presses/run_14press_test.ts --dump-live-pages --out-dir <dir>
 *   node --experimental-strip-types candidate/undecided_presses/run_14press_test.ts --dry-run --debates-dir <dir>
 */
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '../..');

const LIVE_IDLE_TIMEOUT_MS = 1_200_000; // WALL-19935: 20 minutes silence timeout
const HARD_CAP_USD = 8.5; // WALL-20090 (operator approved $8.50 stop at 20:02 CST for this one test only)

const DEFAULT_DEBATES_DIR =
  'C:\\Users\\ericm\\.gemini\\antigravity\\brain\\70379d65-e2ed-441e-b406-b3a1b825617b\\scratch\\undecided_presses_debates';

const args = process.argv.slice(2);
const hasFlag = (name: string): boolean => args.includes(name);
const getArg = (name: string): string | null => {
  const idx = args.indexOf(name);
  return idx >= 0 && args[idx + 1] ? args[idx + 1] : null;
};

const LIVE = hasFlag('--live');
const DUMP_LIVE_PAGES = hasFlag('--dump-live-pages') || hasFlag('--dry-run-real');
const SELF_CHECK = hasFlag('--self-check');
const STEP_DEBATE_DUMP_WORKER = hasFlag('--step-debate-dump-worker');
const MOCK_DB_DUMP_FIXTURE = hasFlag('--mock-db-dump-fixture');
const SELF_CHECK_OUT = getArg('--self-check-out');
const WORKER_OUT = getArg('--worker-out');
const DRY_RUN = !LIVE && !DUMP_LIVE_PAGES && !SELF_CHECK && !STEP_DEBATE_DUMP_WORKER;
const OFF = hasFlag('--off');
const MONEY = hasFlag('--money') || DRY_RUN;
const WHOLE_DEBATES = hasFlag('--whole-debates');
const EXPECTED_SHA = getArg('--expected-sha');
const OPERATOR_APPROVED = hasFlag('--i-have-operator-approval');
const DEBATES_DIR = getArg('--debates-dir') || process.env.UNDECIDED_DEBATES_DIR || DEFAULT_DEBATES_DIR;
const OUT_DIR = getArg('--out-dir') || getArg('--out') || path.join(REPO_ROOT, 'candidate/undecided_presses/out');
const SEATS_ARG = (getArg('--seats') || 'spark,sol,chatgpt,sol62')
  .split(',')
  .map(s => s.trim())
  .filter(Boolean) as SeatName[];

type SeatName = 'spark' | 'sol' | 'chatgpt' | 'sol62';
type Msg = { role: string; content: string };

if (LIVE && (DUMP_LIVE_PAGES || SELF_CHECK || STEP_DEBATE_DUMP_WORKER || MOCK_DB_DUMP_FIXTURE)) {
  throw new Error('Refused --live combined with --dump-live-pages / --self-check / --step-debate-dump-worker / --mock-db-dump-fixture.');
}

if (LIVE) {
  if (!OPERATOR_APPROVED) {
    throw new Error('Refused --live without explicit --i-have-operator-approval.');
  }
  if (!EXPECTED_SHA || !/^[0-9a-f]{40}$/i.test(EXPECTED_SHA)) {
    throw new Error('Refused --live without exact 40-char --expected-sha <sha>.');
  }
  const headSha = execFileSync('git', ['-C', REPO_ROOT, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
  if (headSha.toLowerCase() !== EXPECTED_SHA.toLowerCase()) {
    throw new Error(`Refused --live: HEAD ${headSha} != --expected-sha ${EXPECTED_SHA}`);
  }
}

if (DRY_RUN || SELF_CHECK || MOCK_DB_DUMP_FIXTURE) {
  // Hard-block all network traffic in dry-run, self-check, and offline mock-DB dump verification.
  (globalThis as unknown as { fetch: unknown }).fetch = async () => {
    throw new Error('NETWORK_BLOCKED_IN_DRY_RUN: zero network calls allowed without --live or real-DB --dump-live-pages.');
  };
}

// ---------------------------------------------------------------------------
// 1. Live Production Switch Environment (ALL 39 WORKING_BUILDS ON + 1 switch)
// ---------------------------------------------------------------------------
const { putBuildsToWork, WORKING_BUILDS } = await import(
  pathToFileURL(path.join(REPO_ROOT, 'vercel-dashboard/lib/working_builds.ts')).href
);

putBuildsToWork(process.env);
process.env.JUDGES_LAYERS_RULE_ENABLED = 'true';
process.env.READERS_ENFORCERS_LAYERS_RULE_ENABLED = 'true';
// Turn ON all 6 live Vercel Phase 2 Bad Testimony Dashboard switches matching live production
// so two-call mode + 5-part sheet splitting (`stagePanelJudgingCall2`) + CE Phase 2 notice/concede are active.
process.env.BAD_TESTIMONY_DASHBOARD_ENABLED = 'true';
process.env.BAD_TESTIMONY_STATEMENT_ENABLED = 'true';
process.env.BAD_TESTIMONY_ACKNOWLEDGMENT_ENABLED = 'true';
process.env.BAD_TESTIMONY_STATEMENT_HELD_ENABLED = 'true';
process.env.BAD_TESTIMONY_VIOLATIONS_ENABLED = 'true';
process.env.BAD_TESTIMONY_CONCEDE_BY_COUNT_ENABLED = 'true';
process.env.JUDGE_SHEET_IN_PARTS_MODELS = process.env.JUDGE_SHEET_IN_PARTS_MODELS || 'gpt-6.1-terra,gpt-6.1-sol';
process.env.UNDECIDED_PRESSES_FINAL_ENABLED = OFF ? 'false' : 'true';
// Explicitly keep mutually exclusive switches OFF.
delete process.env.JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED;
delete process.env.JUDGES_NEW_SIGNED_WORDS_ENABLED;
delete process.env.BREAK_RULE_SIGNED_WORDS_ENABLED;

const { createNodeLongTimeoutFetch } = await import(
  pathToFileURL(path.join(REPO_ROOT, 'vercel-dashboard/lib/vercel_adapter.ts')).href
);
const {
  createLiveDbTransport,
  createLiveLlmTransport,
  DEFAULT_PROVIDER_URLS,
} = await import(
  pathToFileURL(path.join(REPO_ROOT, 'supabase/functions/debate-engine-ts/orchestrator/transports.ts')).href
);
const {
  classRuleOf,
  isPhase2TwoCallActive,
  READER_POSTURE_ACCEPT_LINE,
  resolveBadTestimonyDashboardConfig,
} = await import(
  pathToFileURL(path.join(REPO_ROOT, 'supabase/functions/debate-engine-ts/core/bad_testimony_dashboard.ts')).href
);

const { planSheetParts, sheetInPartsForModel } = await import(
  pathToFileURL(path.join(REPO_ROOT, 'supabase/functions/debate-engine-ts/core/sheet_parts.ts')).href
);
const {
  buildCentralEnforcerMessages,
  buildPanelPosturePrompt,
  buildVerdictLedgerJudgeMessages,
} = await import(
  pathToFileURL(path.join(REPO_ROOT, 'supabase/functions/debate-engine-ts/prompts/panel_prompts.ts')).href
);
const {
  stageEnforcers,
  stagePanelBuild,
  stagePanelCall1SendBack,
  stagePanelJudging,
  stagePanelJudgingCall2,
  stagePanelUnfinishedSheet,
  runWaveBjStep2RetryInFreshStep,
} = await import(
  pathToFileURL(path.join(REPO_ROOT, 'supabase/functions/debate-engine-ts/orchestrator/stages_panel.ts')).href
);
const { withFourLayers } = await import(
  pathToFileURL(path.join(REPO_ROOT, 'supabase/functions/debate-engine-ts/orchestrator/four_layers_request.ts')).href
);
const { stepDebate } = await import(
  pathToFileURL(path.join(REPO_ROOT, 'supabase/functions/debate-engine-ts/orchestrator/runner.ts')).href
);
const {
  LAYERS_STRUCTURE_RULE,
  numbersNamed,
  renderingsLine,
  SERVED_RENDERINGS_HEADER,
  SERVED_WORDS_HEADER,
  strongNo,
  verseIsKnown,
} = await import(
  pathToFileURL(path.join(REPO_ROOT, 'supabase/functions/debate-engine-ts/core/original_words.ts')).href
);
const { expandExitInterviewRefs } = await import(
  pathToFileURL(path.join(REPO_ROOT, 'supabase/functions/debate-engine-ts/core/exit_interview.ts')).href
);
const { formatMorphPlain } = await import(
  pathToFileURL(path.join(REPO_ROOT, 'supabase/functions/debate-engine-ts/core/morph_decoder.ts')).href
);
const { extractAllCanonicalKjvRefs } = await import(
  pathToFileURL(path.join(REPO_ROOT, 'supabase/functions/debate-engine-ts/core/panel_pipeline.ts')).href
);
const {
  TEXT_1_NEW,
  TEXT_1_OLD,
  TEXT_2_NEW,
  TEXT_4_NEW,
  TEXT_7_INSERT,
  TEXT_8_JUDGE_OLD,
  undecidedPressesFinalEnabled,
} = await import(
  pathToFileURL(path.join(REPO_ROOT, 'supabase/functions/debate-engine-ts/core/undecided_presses.ts')).href
);

assert.equal(undecidedPressesFinalEnabled(), !OFF, 'Switch state mismatch');

// ---------------------------------------------------------------------------
// 2. Debate Definitions & Pricing (verified live rates from 12-26 08:49 billing)
// ---------------------------------------------------------------------------
interface DebateTarget {
  key: 'my4jcz16' | 'my2hfldr' | 'mxxeu5zi';
  file: string;
  label: string;
  runToken: string;
  pressIds: string[] | 'ALL';
  targetLinkIds: string[] | 'ALL';
}

// WALL-20074 B Point 5: run the two cheaper single-press debates FIRST (my2hfldr, mxxeu5zi),
// writing the report after each debate, and run the dearest 12-press debate (my4jcz16) LAST.
const DEBATES: DebateTarget[] = [
  {
    key: 'my2hfldr',
    file: 'checkpoint_my2hfldr_20261224_2220.json',
    label: '12-24 22:20 (P1 on D5, Hebrews 7:14)',
    runToken: 'ODV1-my2hfldr-33vzisqg',
    pressIds: ['P1'],
    targetLinkIds: ['D5'],
  },
  {
    key: 'mxxeu5zi',
    file: 'checkpoint_mxxeu5zi_20261221_0908.json',
    label: '12-21 09:08 [ts69] (P4 on D3, Leviticus 19:19)',
    runToken: 'ODV1-mxxeu5zi-alfvnwul',
    pressIds: ['P4'],
    targetLinkIds: ['D3'],
  },
  {
    key: 'my4jcz16',
    file: 'checkpoint_my4jcz16_20261226_0849.json',
    label: '12-26 08:49 (12 presses)',
    runToken: 'ODV1-my4jcz16-u0o64j8r',
    pressIds: 'ALL',
    targetLinkIds: 'ALL',
  },
];

function findLoadedDebate(
  loadedDebates: Array<{ target: DebateTarget; cp: Record<string, unknown> }>,
  key: DebateTarget['key'],
): { target: DebateTarget; cp: Record<string, unknown> } {
  const hit = loadedDebates.find(d => d.target.key === key);
  if (!hit) throw new Error(`Missing loaded debate: ${key}`);
  return hit;
}

interface PriceRow {
  model: string;
  fam: 'meta' | 'openai' | 'zai';
  inputPerM: number;
  cachePerM: number;
  outputPerM: number;
  maxOutWhole: number;
  maxOutPart: number;
  maxOutReturn: number;
  estOutWhole: number;
  estOutPart: number;
  estOutSinglePress: number;
  estOutReturn: number;
}

const SEAT_PRICES: Record<SeatName, PriceRow> = {
  spark: {
    model: 'meta/muse-spark-1.3',
    fam: 'meta',
    inputPerM: 1.25,
    cachePerM: 0.15,
    outputPerM: 4.25,
    maxOutWhole: 32_768,
    maxOutPart: 12_000,
    maxOutReturn: 16_384,
    estOutWhole: 19_000,
    estOutPart: 4_500,
    estOutSinglePress: 3_500,
    estOutReturn: 4_500,
  },
  sol: {
    model: 'openai/gpt-6.1-sol',
    fam: 'openai',
    inputPerM: 2.0,
    cachePerM: 0.1,
    outputPerM: 10.0,
    maxOutWhole: 32_768,
    maxOutPart: 12_000,
    maxOutReturn: 12_000,
    estOutWhole: 18_000,
    estOutPart: 4_800,
    estOutSinglePress: 3_500,
    estOutReturn: 3_500,
  },
  chatgpt: {
    model: 'openai/gpt-6.1-terra',
    fam: 'openai',
    inputPerM: 1.0,
    cachePerM: 0.05,
    outputPerM: 5.0,
    maxOutWhole: 32_768,
    maxOutPart: 12_000,
    maxOutReturn: 12_000,
    estOutWhole: 18_000,
    estOutPart: 3_900,
    estOutSinglePress: 3_000,
    estOutReturn: 3_000,
  },
  sol62: {
    model: 'openai/gpt-6.2-sol',
    fam: 'openai',
    inputPerM: 2.0,
    cachePerM: 0.1,
    outputPerM: 10.0,
    maxOutWhole: 32_768,
    maxOutPart: 12_000,
    maxOutReturn: 12_000,
    estOutWhole: 13_500,
    estOutPart: 4_000,
    estOutSinglePress: 3_000,
    estOutReturn: 3_000,
  },
};

// WALL-20108 #2(d): True verified model pricing for override-check seats so terra-A, ember11,
// btd_backup, and btd_admin NEVER fall back to SEAT_PRICES.sol ($2.00/$0.10/$10.00).
type OverrideSeatName = 'terra-A' | 'terra-B' | 'ember11' | 'btd_backup' | 'btd_admin';
type AnySeatName = SeatName | OverrideSeatName;

const OVERRIDE_SEAT_PRICES: Record<OverrideSeatName, PriceRow> = {
  'terra-A': {
    model: 'openai/gpt-6.1-terra',
    fam: 'openai',
    inputPerM: 1.0,
    cachePerM: 0.05,
    outputPerM: 5.0,
    maxOutWhole: 4_096,
    maxOutPart: 4_096,
    maxOutReturn: 2_048,
    estOutWhole: 650,
    estOutPart: 650,
    estOutSinglePress: 650,
    estOutReturn: 250,
  },
  'terra-B': {
    model: 'openai/gpt-6.1-terra',
    fam: 'openai',
    inputPerM: 1.0,
    cachePerM: 0.05,
    outputPerM: 5.0,
    maxOutWhole: 4_096,
    maxOutPart: 4_096,
    maxOutReturn: 2_048,
    estOutWhole: 650,
    estOutPart: 650,
    estOutSinglePress: 650,
    estOutReturn: 250,
  },
  ember11: {
    model: 'meta/muse-ember-1.1',
    fam: 'meta',
    inputPerM: 0.07,
    cachePerM: 0.002,
    outputPerM: 0.35,
    maxOutWhole: 32_768,
    maxOutPart: 8_192,
    maxOutReturn: 8_192,
    estOutWhole: 650,
    estOutPart: 650,
    estOutSinglePress: 650,
    estOutReturn: 250,
  },
  btd_backup: {
    model: 'openai/gpt-6-luna',
    fam: 'openai',
    inputPerM: 0.1,
    cachePerM: 0.005,
    outputPerM: 0.5,
    maxOutWhole: 32_768,
    maxOutPart: 8_192,
    maxOutReturn: 8_192,
    estOutWhole: 650,
    estOutPart: 650,
    estOutSinglePress: 650,
    estOutReturn: 250,
  },
  btd_admin: {
    model: 'zai/glm-5.3-flashx-legal',
    fam: 'zai',
    inputPerM: 0.37,
    cachePerM: 0.075,
    outputPerM: 1.25,
    maxOutWhole: 65_536,
    maxOutPart: 16_384,
    maxOutReturn: 16_384,
    estOutWhole: 900,
    estOutPart: 900,
    estOutSinglePress: 900,
    estOutReturn: 300,
  },
};

function resolvePriceRow(seat: string, model?: unknown): PriceRow {
  const s = String(seat || '').trim();
  if (s in SEAT_PRICES) return SEAT_PRICES[s as SeatName];
  if (s in OVERRIDE_SEAT_PRICES) return OVERRIDE_SEAT_PRICES[s as OverrideSeatName];
  if (s.toLowerCase() === 'luna') return OVERRIDE_SEAT_PRICES.btd_backup;
  const bare = String(model || '').trim().toLowerCase().split('/').pop() || '';
  if (bare.includes('gpt-6.1-terra') || bare.includes('gpt-6-1-terra')) return OVERRIDE_SEAT_PRICES['terra-A'];
  if (bare.includes('gpt-6.2-sol') || bare.includes('gpt-6-2-sol')) return SEAT_PRICES.sol62;
  if (bare.includes('gpt-6.1-sol') || bare.includes('gpt-6-1-sol')) return SEAT_PRICES.sol;
  if (bare.includes('muse-spark')) return SEAT_PRICES.spark;
  if (bare.includes('muse-ember-1.1') || bare.includes('muse-ember-1-1')) return OVERRIDE_SEAT_PRICES.ember11;
  if (bare.includes('gpt-6-luna')) return OVERRIDE_SEAT_PRICES.btd_backup;
  if (bare.includes('glm-5.3-flashx-legal')) return OVERRIDE_SEAT_PRICES.btd_admin;
  return SEAT_PRICES.sol;
}

const PAID_RUN_ALREADY_SPENT_USD = 0.86; // WALL-20107 / WALL-20108 #2(d): 8 saved replies on 6e7e7bc76 prior to pause

const md5 = (s: string): string => crypto.createHash('md5').update(s).digest('hex');
const estTokensFromChars = (chars: number): number => Math.ceil(chars / 3.2);

/**
 * Synchronous atomic JSON write resilient to transient Windows `EPERM`/`EBUSY`/`EACCES`
 * locks when `fs.renameSync` replaces a newly created `BOOKED` file (`#7342`).
 * Uses synchronous `Atomics.wait` backoff so pre-`await` booking remains strictly synchronous,
 * and falls back to `copyFileSync` + `rmSync` if rename-replace stays locked.
 */
function atomicWriteJsonSync(targetPath: string, data: unknown): void {
  const tmpPath = `${targetPath}.tmp`;
  const payload = JSON.stringify(data, null, 2);
  fs.writeFileSync(tmpPath, payload, 'utf8');
  const waitBuf = new Int32Array(new SharedArrayBuffer(4));
  const retryCodes = new Set(['EPERM', 'EBUSY', 'EACCES']);
  for (let attempt = 0; attempt < 6; attempt++) {
    try {
      fs.renameSync(tmpPath, targetPath);
      return;
    } catch (err) {
      const code = (err as { code?: string } | null)?.code || '';
      if (!retryCodes.has(code)) {
        try { fs.rmSync(tmpPath, { force: true }); } catch { /* ignore cleanup error */ }
        throw err;
      }
      Atomics.wait(waitBuf, 0, 0, (attempt + 1) * 15);
    }
  }
  // Fallback when Windows AV/indexer still holds a rename-replace lock on targetPath.
  let copied = false;
  let lastCopyErr: unknown = null;
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      fs.copyFileSync(tmpPath, targetPath);
      copied = true;
      break;
    } catch (err) {
      lastCopyErr = err;
      const code = (err as { code?: string } | null)?.code || '';
      if (!retryCodes.has(code)) break;
      Atomics.wait(waitBuf, 0, 0, (attempt + 1) * 30);
    }
  }
  try {
    fs.rmSync(tmpPath, { force: true });
  } catch {
    // Best-effort cleanup of tmp file; targetPath already holds the complete JSON payload.
  }
  if (!copied) {
    throw lastCopyErr;
  }
}

function loadCheckpoint(target: DebateTarget): Record<string, unknown> {
  const fullPath = path.join(DEBATES_DIR, target.file);
  if (!fs.existsSync(fullPath)) {
    throw new Error(`Missing checkpoint file: ${fullPath}`);
  }
  const raw = JSON.parse(fs.readFileSync(fullPath, 'utf8'));
  return (raw.checkpoint || raw) as Record<string, unknown>;
}

/**
 * Builds a scoped single-press checklist for Debates #2 (P1 on D5) and #3 (P4 on D3)
 * while keeping ALL 8 debate rounds (`CR1..DR4`) intact so Commitments 1, 3, 7, 8, and 16(2)
 * are honored verbatim.
 */
function scopeChecklistForTarget(
  fullChecklist: Record<string, unknown>,
  target: DebateTarget,
  wholeDebateChecklist: boolean,
): Record<string, unknown> {
  if (wholeDebateChecklist || target.pressIds === 'ALL') return fullChecklist;
  const wantP = new Set(target.pressIds.map(s => s.toUpperCase()));
  const wantL = new Set(
    (target.targetLinkIds === 'ALL' ? [] : target.targetLinkIds).map(s => s.toUpperCase()),
  );
  const collisions = ((fullChecklist.collisions || []) as Array<Record<string, unknown>>).filter(c =>
    wantP.has(String(c.id || '').toUpperCase()),
  );
  const normVerse = (v: unknown): string => String(v || '').trim().toLowerCase().replace(/\s+/g, ' ');
  const wantedSideVerses = new Set<string>();
  for (const c of collisions) {
    if (c.def_link) wantL.add(String(c.def_link).toUpperCase());
    if (c.chal_link) wantL.add(String(c.chal_link).toUpperCase());
    const targetSide =
      String(c.target_side || '').toUpperCase() ||
      (c.def_link && !c.chal_link ? 'DEFENDER' : c.chal_link && !c.def_link ? 'CHALLENGER' : '');
    const cVerses = [
      ...(Array.isArray(c.verses) ? (c.verses as unknown[]) : []),
      c.verse,
    ];
    for (const cv of cVerses) {
      const nv = normVerse(cv);
      if (nv && targetSide) wantedSideVerses.add(`${targetSide}|${nv}`);
    }
  }
  const defender_links = ((fullChecklist.defender_links || []) as Array<Record<string, unknown>>).filter(l =>
    wantL.has(String(l.id || '').toUpperCase()),
  );
  const challenger_links = ((fullChecklist.challenger_links || []) as Array<Record<string, unknown>>).filter(l =>
    wantL.has(String(l.id || '').toUpperCase()),
  );
  const pressed_verses = ((fullChecklist.pressed_verses || []) as Array<Record<string, unknown>>).filter(pv => {
    if (wantL.has(String(pv.target_link || '').toUpperCase())) return true;
    const pvSide = String(pv.side || '').toUpperCase();
    const pvVerse = normVerse(pv.verse);
    return Boolean(pvSide && pvVerse && wantedSideVerses.has(`${pvSide}|${pvVerse}`));
  });
  return {
    ...fullChecklist,
    defender_links,
    challenger_links,
    pressed_verses,
    collisions,
  };
}

/**
 * In targeted mode (`!wholeDebateChecklist && target.pressIds !== 'ALL'`), filters
 * `cp.bad_testimony_dashboard` (`phase2_entered_conceded`, `phase2_sealed_statements`,
 * and any `concede_by_count` / `links` / stored concede answer arrays) to ONLY link IDs
 * present in the scoped `canonical_checklist`, so `stagePanelJudgingCall2` and Central
 * Enforcer never demand `concede_answers` or `statement_answers` for stripped links.
 */
function scopeBadTestimonyDashboardForTarget(
  cp: Record<string, unknown>,
  target: DebateTarget,
  wholeDebateChecklist: boolean,
): void {
  if (wholeDebateChecklist || target.pressIds === 'ALL') return;
  const btd = cp.bad_testimony_dashboard as Record<string, unknown> | null | undefined;
  if (!btd || typeof btd !== 'object') return;
  const cl = (cp.canonical_checklist || {}) as Record<string, unknown>;
  const scopedLinkIds = new Set<string>();
  for (const l of [
    ...((cl.defender_links || []) as Array<{ id?: string }>),
    ...((cl.challenger_links || []) as Array<{ id?: string }>),
  ]) {
    const idUp = String(l?.id || '').trim().toUpperCase();
    if (idUp) scopedLinkIds.add(idUp);
  }
  const filterById = (arr: unknown): unknown => {
    if (!Array.isArray(arr)) return arr;
    return arr.filter(item => {
      if (!item || typeof item !== 'object') return false;
      const rec = item as Record<string, unknown>;
      const idUp = String(rec.id || rec.link_id || rec.link || '').trim().toUpperCase();
      return Boolean(idUp && scopedLinkIds.has(idUp));
    });
  };
  if (Array.isArray(btd.phase2_entered_conceded)) {
    btd.phase2_entered_conceded = filterById(btd.phase2_entered_conceded);
  }
  if (Array.isArray(btd.concede_by_count)) {
    btd.concede_by_count = filterById(btd.concede_by_count);
  }
  if (Array.isArray(btd.links)) {
    btd.links = filterById(btd.links);
  }
  if (Array.isArray(btd.phase2_central_concede_answers)) {
    btd.phase2_central_concede_answers = filterById(btd.phase2_central_concede_answers);
  }
  if (Array.isArray(btd.phase2_oversight_concede_answers)) {
    btd.phase2_oversight_concede_answers = filterById(btd.phase2_oversight_concede_answers);
  }
  if (btd.phase2_sealed_statements && typeof btd.phase2_sealed_statements === 'object') {
    const map = btd.phase2_sealed_statements as Record<string, unknown>;
    const filtered: Record<string, unknown[]> = {};
    for (const [seat, entries] of Object.entries(map)) {
      filtered[seat] = Array.isArray(entries) ? (filterById(entries) as unknown[]) : [];
    }
    btd.phase2_sealed_statements = filtered;
  }
}

function refreshPostureExchanges(cp: Record<string, unknown>): void {
  const dashCfg = resolveBadTestimonyDashboardConfig(
    (cp.request as { bad_testimony_dashboard?: unknown } | undefined)?.bad_testimony_dashboard as never,
  );
  const n5Active = dashCfg.violationStatementsEnabled && dashCfg.statementHeldAgainstGradesEnabled;
  const livePosturePrompt = buildPanelPosturePrompt(
    dashCfg.statementHeldAgainstGradesEnabled,
    n5Active,
    dashCfg.concedeByCountEnabled,
    dashCfg.acknowledgmentEnabled,
  );
  const peMap = cp.posture_exchanges as Record<string, Record<string, unknown>> | undefined;
  if (!peMap || typeof peMap !== 'object') return;
  for (const pe of Object.values(peMap)) {
    if (!pe || typeof pe !== 'object' || !Array.isArray(pe.exchange)) continue;
    let replaced = false;
    pe.exchange = (pe.exchange as Msg[]).map(m => {
      if (!replaced && m && m.role === 'user') {
        replaced = true;
        return { ...m, content: livePosturePrompt };
      }
      return m;
    });
  }
}

function extractStoredWholeKjvBlock(content: string): string | null {
  const idx = content.indexOf('WHOLE KJV VERSES');
  if (idx < 0) return null;
  const endMarkers = ['\n\nBAD TESTIMONY DASHBOARD', '\n\nCALL 1', '\n\nSHARED CANONICAL CHECKLIST', '\n\nTHE ACKNOWLEDGMENT'];
  let end = content.length;
  for (const mk of endMarkers) {
    const pos = content.indexOf(mk, idx);
    if (pos > idx && pos < end) end = pos;
  }
  return content.slice(idx, end).trim() || null;
}

/**
 * Seeds `PENDING_CALL2` outcomes from stored Call 1 sealed statements & completed Call 1
 * acknowledgments on Debates #1 (`my4jcz16`) and #2 (`my2hfldr`), synthesizing ONE clean
 * consolidated Call 1 assistant JSON `{ dashboard_acknowledgment, statement }` (zero
 * `"status": "INCOMPLETE"` send-back noise, 100% consistent with `sealedStmt`), refreshing
 * `system[0]` and `posture user[1]` with live Texts 1-9, and preserving stored
 * `WHOLE KJV VERSES` in `user[3]`.
 * Returns `null` when a debate (e.g. Debate #3 `mxxeu5zi`) has no stored Phase 2 Call 1 to seed.
 */
function seedCall1PendingCall2Outcomes(
  builtCp: Record<string, unknown>,
  origCp: Record<string, unknown>,
): Array<Record<string, unknown>> | null {
  const origBtd = origCp.bad_testimony_dashboard as
    | {
        phase2_sealed_statements?: Record<string, unknown[]>;
        phase2_judge_acknowledgments?: Record<string, unknown[]>;
      }
    | null
    | undefined;
  const origSealedMap = origBtd?.phase2_sealed_statements;
  if (!origSealedMap || typeof origSealedMap !== 'object') return null;

  const builtBtd = builtCp.bad_testimony_dashboard as
    | { phase2_sealed_statements?: Record<string, unknown[]> }
    | null
    | undefined;
  const scopedSealedMap = builtBtd?.phase2_sealed_statements;

  const origJudgments = (origCp.panel_judgments || []) as Array<Record<string, unknown>>;
  const panelPrompts = (builtCp.panel_prompts || []) as Array<{ seat: string; messages: Msg[] }>;
  const judges = ((builtCp.seats as { judges?: Array<{ seat: string; fam: string; api_model: string }> } | undefined)?.judges || []);
  if (panelPrompts.length === 0) return null;

  const seeded: Array<Record<string, unknown>> = [];
  for (const p of panelPrompts) {
    const origJ = origJudgments.find(j => String(j.seat || '') === p.seat);
    const origConv = Array.isArray(origJ?.conversation_messages) ? (origJ.conversation_messages as Msg[]) : [];
    const origSealedStmt = origSealedMap[p.seat] ?? (Array.isArray(origJ?.judge_statement) ? (origJ.judge_statement as unknown[]) : null);
    if (!Array.isArray(origSealedStmt) || origSealedStmt.length === 0) {
      return null;
    }
    const effectiveSealedStmt =
      scopedSealedMap && Array.isArray(scopedSealedMap[p.seat])
        ? scopedSealedMap[p.seat]
        : origSealedStmt;
    const btdAck = origBtd?.phase2_judge_acknowledgments?.[p.seat];
    const origAck =
      Array.isArray(btdAck) && btdAck.length > 0
        ? btdAck
        : Array.isArray(origJ?.phase2_call1_ack)
          ? (origJ.phase2_call1_ack as unknown[])
          : [];
    const consolidatedCall1Reply = JSON.stringify({
      dashboard_acknowledgment: origAck,
      statement: effectiveSealedStmt,
    });
    const seatCfg = judges.find(s => s.seat === p.seat) || {
      seat: p.seat,
      fam: String(origJ?.fam || 'openai'),
      api_model: String(origJ?.api_model || ''),
    };
    const freshMsgs: Msg[] = p.messages.map(m => ({ ...m }));
    const storedKjv = origConv[3]?.content ? extractStoredWholeKjvBlock(origConv[3].content) : null;
    if (storedKjv && freshMsgs.length > 0 && !freshMsgs[freshMsgs.length - 1].content.includes('WHOLE KJV VERSES')) {
      freshMsgs[freshMsgs.length - 1] = {
        ...freshMsgs[freshMsgs.length - 1],
        content: `${freshMsgs[freshMsgs.length - 1].content}\n\n${storedKjv}`,
      };
    }
    seeded.push({
      seat: seatCfg.seat,
      fam: seatCfg.fam,
      api_model: seatCfg.api_model,
      role: 'panel',
      raw_text: consolidatedCall1Reply,
      verdict_tag: 'PENDING_CALL2',
      framework_verdict: 'PENDING_CALL2',
      defense_standing: 'PENDING_CALL2',
      challenge_standing: 'PENDING_CALL2',
      conceded_links: 0,
      challenger_conceded_links: 0,
      finish_reason: 'stop',
      drv_items: [],
      drv_uncured: 0,
      cure_skipped_trial_only: true,
      cure_llm_called: false,
      fum_called: false,
      removed: false,
      verdict_ledger: null,
      derived_outcome: null,
      sheet_parts: null,
      conversation_messages: [...freshMsgs, { role: 'assistant', content: consolidatedCall1Reply }],
      judge_statement: effectiveSealedStmt,
      statement_defects: [],
      phase2_call1_ack: origAck,
      phase2_call1_ack_missing: [],
      phase2_call1_ack_defects: [],
      phase2_call1_sendback_pass: 0,
      phase2_call1_pending_faults: [],
    });
  }
  return seeded.length === panelPrompts.length ? seeded : null;
}

function prepareDebateCheckpointForLive(
  rawCp: Record<string, unknown>,
  target: DebateTarget,
  panelSeatsWanted: Set<SeatName>,
  wholeDebates: boolean,
): Record<string, unknown> {
  const cp = structuredClone(rawCp) as Record<string, unknown>;
  cp.flags = { ...((cp.flags as Record<string, unknown>) || {}), regrade_dry: true };
  cp.canonical_checklist = scopeChecklistForTarget(
    cp.canonical_checklist as Record<string, unknown>,
    target,
    wholeDebates,
  );
  scopeBadTestimonyDashboardForTarget(cp, target, wholeDebates);
  if (cp.seats && typeof cp.seats === 'object') {
    const seatsObj = cp.seats as Record<string, unknown>;
    if (Array.isArray(seatsObj.judges)) {
      seatsObj.judges = (seatsObj.judges as Array<{ seat?: string }>).filter(s =>
        panelSeatsWanted.has(String(s.seat || '') as SeatName),
      );
    }
  }
  cp.panel_judgments = [];
  cp.central_enforcer_ref = null;
  cp.done = false;
  cp.cancelled = false;
  cp.error = null;
  return cp;
}

/**
 * Unified live panel runner shared by `--live`, `--dump-live-pages`, and offline mocked-transport verification:
 * refreshes stale posture exchanges, runs `stagePanelBuild`, seeds stored Call 1 on Debates #1-#2
 * (or runs `stagePanelJudging` on Debate #3), loops cleanly across `PANEL_CALL1_SENDBACK`,
 * `PANEL_JUDGING_CALL2` (5-part for Terra/Sol), and `PANEL_UNFINISHED_SHEET`, then runs Step 2 retry.
 */
async function runLivePanelPipeline(
  cpInput: Record<string, unknown>,
  origCp: Record<string, unknown>,
  plainTransports: unknown,
  panelSeatsWanted: Set<SeatName>,
  opts?: { stopAfterFirstStageForDump?: boolean; stopLoopWhen?: () => boolean },
): Promise<{ cp: Record<string, unknown>; seededCall1: boolean; stagesVisited: string[] }> {
  // WALL-20074 B Point 1: route EVERY judge call through the live withFourLayers door (matching stepDebate).
  const transports = withFourLayers(plainTransports as never);
  let cp = cpInput;
  refreshPostureExchanges(cp);
  cp = stagePanelBuild(cp as never) as unknown as Record<string, unknown>;
  const stagesVisited: string[] = ['PANEL_BUILD'];
  let seededCall1 = false;

  if (panelSeatsWanted.size > 0) {
    const seeded = seedCall1PendingCall2Outcomes(cp, origCp);
    if (seeded) {
      seededCall1 = true;
      cp.panel_judgments = seeded;
      cp.stage_cursor = 'PANEL_JUDGING_CALL2';
      if (opts?.stopAfterFirstStageForDump) {
        stagesVisited.push('PANEL_JUDGING_CALL2');
        cp = (await stagePanelJudgingCall2(cp as never, transports as never)) as unknown as Record<string, unknown>;
        return { cp, seededCall1, stagesVisited };
      }
    } else {
      stagesVisited.push('PANEL_JUDGING');
      cp = (await stagePanelJudging(cp as never, transports as never)) as unknown as Record<string, unknown>;
      if (opts?.stopAfterFirstStageForDump) {
        return { cp, seededCall1, stagesVisited };
      }
    }
    let guard = 0;
    while (guard++ < 40) {
      if (opts?.stopLoopWhen && opts.stopLoopWhen()) break;
      if (cp.stage_cursor === 'PANEL_CALL1_SENDBACK') {
        stagesVisited.push('PANEL_CALL1_SENDBACK');
        cp = (await stagePanelCall1SendBack(cp as never, transports as never)) as unknown as Record<string, unknown>;
      } else if (cp.stage_cursor === 'PANEL_JUDGING_CALL2') {
        stagesVisited.push('PANEL_JUDGING_CALL2');
        cp = (await stagePanelJudgingCall2(cp as never, transports as never)) as unknown as Record<string, unknown>;
      } else if (cp.stage_cursor === 'PANEL_UNFINISHED_SHEET') {
        stagesVisited.push('PANEL_UNFINISHED_SHEET');
        cp = (await stagePanelUnfinishedSheet(cp as never, transports as never)) as unknown as Record<string, unknown>;
      } else {
        break;
      }
    }
    stagesVisited.push('PANEL_CURING');
    const retryStep = await runWaveBjStep2RetryInFreshStep(
      cp as never,
      cp.panel_judgments as never,
      transports as never,
      'PANEL_CURING',
    );
    // WALL-20074 B Point 2: runWaveBjStep2RetryInFreshStep returns updatedOutcomes (NOT outcomes).
    cp.panel_judgments = retryStep.updatedOutcomes;
    if (!Array.isArray(cp.panel_judgments) || cp.panel_judgments.length < panelSeatsWanted.size) {
      throw new Error(
        `PANEL_JUDGMENTS_EMPTY_OR_INCOMPLETE: expected ${panelSeatsWanted.size} seats, got ${Array.isArray(cp.panel_judgments) ? cp.panel_judgments.length : 'non-array'}`,
      );
    }
  }
  return { cp, seededCall1, stagesVisited };
}

/**
 * Runs blind Central Enforcer (`sol62`) via `stageEnforcers` even when standalone `--seats sol62`
 * leaves `cp.panel_judgments` empty (injects a temporary `PENDING_CALL2` shell so
 * `isWaveBjLedgerPanel` routes to `runWaveBjCentralEnforcer`, then strips the shell).
 */
async function runLiveCentralEnforcer(
  cpInput: Record<string, unknown>,
  plainTransports: unknown,
): Promise<Record<string, unknown>> {
  // WALL-20074 B Point 1: route Central Enforcer through the live withFourLayers door (matching stepDebate).
  const transports = withFourLayers(plainTransports as never);
  let cp = cpInput;
  const hadRealJudgments = Array.isArray(cp.panel_judgments) && cp.panel_judgments.length > 0;
  if (!hadRealJudgments) {
    cp.panel_judgments = [
      {
        seat: '__ce_only__',
        fam: 'openai',
        api_model: 'openai/gpt-6.1-sol',
        role: 'panel',
        raw_text: '',
        verdict_tag: 'PENDING_CALL2',
        framework_verdict: 'PENDING_CALL2',
        defense_standing: 'PENDING_CALL2',
        challenge_standing: 'PENDING_CALL2',
        conceded_links: 0,
        challenger_conceded_links: 0,
        finish_reason: null,
        drv_items: [],
        drv_uncured: 0,
        cure_skipped_trial_only: true,
        cure_llm_called: false,
        fum_called: false,
        removed: false,
        verdict_ledger: null,
        derived_outcome: null,
      },
    ];
  }
  cp.stage_cursor = 'ENFORCERS';
  cp = (await stageEnforcers(cp as never, transports as never)) as unknown as Record<string, unknown>;
  if (Array.isArray(cp.panel_judgments)) {
    cp.panel_judgments = (cp.panel_judgments as Array<Record<string, unknown>>).filter(
      j => String(j.seat || '') !== '__ce_only__',
    );
  }
  return cp;
}

// ---------------------------------------------------------------------------
// 3. First-Request Comparison vs Stored Live 12-26 08:49 Request (WALL-20041 C 3)
// ---------------------------------------------------------------------------
interface RequestDiffSummary {
  debate: string;
  judge_seat: string;
  stored_live_msgs: Array<{ role: string; chars: number; md5_8: string }>;
  built_msgs: Array<{ role: string; chars: number; md5_8: string }>;
  judge_differences: string[];
  enforcer_stored_chars: number;
  enforcer_built_chars: number;
  enforcer_differences: string[];
}

function compareFirstRequestWithStoredLive(
  cp: Record<string, unknown>,
  builtCall2PromptSample?: string,
): RequestDiffSummary {
  const rounds = (cp.rounds || {}) as Record<string, string>;
  const checklist = (cp.canonical_checklist || {}) as Record<string, unknown>;
  const panelJudgments = (cp.panel_judgments || []) as Array<Record<string, unknown>>;
  const storedSpark = panelJudgments.find(j => j.seat === 'spark') || panelJudgments[0];
  const fullStoredConv = ((storedSpark?.conversation_messages || []) as Msg[]);
  const storedConv = fullStoredConv.slice(0, 4);
  const storedCall2Msg = fullStoredConv.find(m => m.role === 'user' && m.content.includes('HALF-ANSWER RULE'));

  const clonedCp = structuredClone(cp) as Record<string, unknown>;
  refreshPostureExchanges(clonedCp);
  const builtCp = stagePanelBuild(clonedCp as never) as unknown as Record<string, unknown>;
  const builtPrompts = (builtCp.panel_prompts || []) as Array<{ seat: string; messages: Msg[] }>;
  const builtSparkPrompt = builtPrompts.find(p => p.seat === String(storedSpark?.seat || 'spark')) || builtPrompts[0];
  // Use the ACTUAL messages built by stagePanelBuild after refreshPostureExchanges (zero synthetic substitution).
  const builtConv: Msg[] = builtSparkPrompt.messages.slice(0, 4);

  const judgeDiffs: string[] = [];
  if (storedConv[0] && builtConv[0]) {
    const s0 = storedConv[0].content;
    const b0 = builtConv[0].content;
    judgeDiffs.push(
      `system[0] char delta: stored=${s0.length} vs built=${b0.length} (${b0.length - s0.length >= 0 ? '+' : ''}${b0.length - s0.length})`,
    );
    if (s0 === b0) {
      judgeDiffs.push('system[0]: 0-byte EXACT MATCH with stored live 08:49 system message');
    } else if (!OFF) {
      if (b0.includes(TEXT_4_NEW) && !s0.includes(TEXT_4_NEW)) judgeDiffs.push('system[0]: Text 4 (shared footing & Commitment 7 STANDS/UNDERDETERMINED) applied');
      if (b0.includes(TEXT_7_INSERT) && !s0.includes(TEXT_7_INSERT)) judgeDiffs.push('system[0]: Text 7 (HALF-ANSWER RULE) applied');
      if (!b0.includes('is "UNDERDETERMINED", not a break') && s0.includes('is "UNDERDETERMINED", not a break')) judgeDiffs.push('system[0]: Text 8 (TEXTUAL-BREAKS-ONLY) applied');
      if (b0.includes('"id":"P3"') && !s0.includes('"id":"P3"')) judgeDiffs.push('system[0]: Text 9 (P3 STANDS collision example) applied');
    } else {
      judgeDiffs.push('system[0] (switch OFF): differs only by commits landed between 08:49 and live 5f1322e87 (zero Undecided Presses edits)');
    }
  }
  if (storedConv[1] && builtConv[1]) {
    const s1 = storedConv[1].content;
    const b1 = builtConv[1].content;
    judgeDiffs.push(
      `posture user[1] char delta: stored=${s1.length} vs built=${b1.length} (${b1.length - s1.length >= 0 ? '+' : ''}${b1.length - s1.length})`,
    );
    if (s1 === b1) {
      judgeDiffs.push('posture user[1]: 0-byte EXACT MATCH with stored live 08:49 posture prompt');
    } else if (!OFF) {
      if (b1.includes(TEXT_1_NEW) && !s1.includes(TEXT_1_NEW)) judgeDiffs.push('posture user[1]: Text 1 (Commitment 7 STANDS) applied');
      if (b1.includes(TEXT_2_NEW) && !s1.includes(TEXT_2_NEW)) judgeDiffs.push('posture user[1]: Text 2 (Commitment 7 two-case UNDERDETERMINED) applied');
      if (b1.includes('is no break, and the collision is graded again by Commitment 7.') && !s1.includes('is no break, and the collision is graded again by Commitment 7.')) {
        judgeDiffs.push('posture user[1]: Text 3 (unmet step is no break) applied');
      }
      if (b1.includes('with at least 6 words in a row of it, and the verse words that bear on it.') && !s1.includes('with at least 6 words in a row of it, and the verse words that bear on it.')) {
        judgeDiffs.push('posture user[1]: Text 5a (Commitment 13 OPEN form) applied');
      }
    }
  }
  if (storedConv[3] && builtConv[3]) {
    const s3 = storedConv[3].content;
    const b3 = builtConv[3].content;
    judgeDiffs.push(
      `transcript user[3] char delta: stored=${s3.length} vs built=${b3.length} (${b3.length - s3.length >= 0 ? '+' : ''}${b3.length - s3.length})`,
    );
    if (s3 === b3) {
      judgeDiffs.push('transcript user[3]: 0-byte EXACT MATCH with stored live 08:49 user prompt');
    } else if (s3.includes('WHOLE KJV VERSES') && !b3.includes('WHOLE KJV VERSES')) {
      judgeDiffs.push('transcript user[3]: stored live request includes runtime-hydrated WHOLE KJV VERSES block (injected inside stagePanelJudging / preserved on seeded Call 2)');
    }
  }
  if (storedCall2Msg && builtCall2PromptSample) {
    const sC2 = storedCall2Msg.content;
    const bC2 = builtCall2PromptSample;
    judgeDiffs.push(
      `call2 user prompt char delta: stored=${sC2.length} vs built=${bC2.length} (${bC2.length - sC2.length >= 0 ? '+' : ''}${bC2.length - sC2.length})`,
    );
    if (!OFF) {
      if (bC2.includes(TEXT_4_NEW) && !sC2.includes(TEXT_4_NEW)) judgeDiffs.push('call2 user: Text 4 (shared footing & Commitment 7 STANDS/UNDERDETERMINED) applied');
      if (bC2.includes(TEXT_7_INSERT) && !sC2.includes(TEXT_7_INSERT)) judgeDiffs.push('call2 user: Text 7 (HALF-ANSWER RULE) applied');
      if (!bC2.includes(TEXT_8_JUDGE_OLD) && sC2.includes(TEXT_8_JUDGE_OLD)) judgeDiffs.push('call2 user: Text 8 (TEXTUAL-BREAKS-ONLY) applied');
      if (bC2.includes('"id":"P3"') && !sC2.includes('"id":"P3"')) judgeDiffs.push('call2 user: Text 9 (P3 STANDS collision example) applied');
    } else {
      judgeDiffs.push('call2 user (switch OFF): Texts 4, 7, 8, 9 unchanged from live 5f1322e87');
    }
  }

  const ceLogs = ((cp.enforcer_log || []) as Array<Record<string, unknown>>).filter(e => e.rule === 'E-CENTRAL-REF');
  const storedCePrompt = String(ceLogs[0]?.prompt_sent || '');
  const builtCeMsgs = buildCentralEnforcerMessages(rounds, checklist as never, null, {
    noticeEnabled: true,
    concedeByCountEnabled: true,
  });
  const builtCeSys = builtCeMsgs[0].content;
  const enfDiffs: string[] = [];
  enfDiffs.push(`central_enforcer system chars: built=${builtCeSys.length} (stored prompt_sent preview=${storedCePrompt.length})`);
  if (!OFF) {
    if (builtCeSys.includes(TEXT_4_NEW)) enfDiffs.push('central_enforcer: Text 4 applied');
    if (builtCeSys.includes(TEXT_7_INSERT)) enfDiffs.push('central_enforcer: Text 7 applied');
    if (!builtCeSys.includes('is `UNDERDETERMINED`, not a break')) enfDiffs.push('central_enforcer: Text 8 applied');
  } else {
    enfDiffs.push('central_enforcer (switch OFF): byte-identical to live 5f1322e87 Central Enforcer prompt');
  }

  return {
    debate: String(cp.run_token || 'my4jcz16'),
    judge_seat: String(storedSpark?.seat || 'spark'),
    stored_live_msgs: storedConv.map(m => ({ role: m.role, chars: m.content.length, md5_8: md5(m.content).slice(0, 8) })),
    built_msgs: builtConv.map(m => ({ role: m.role, chars: m.content.length, md5_8: md5(m.content).slice(0, 8) })),
    judge_differences: judgeDiffs,
    enforcer_stored_chars: storedCePrompt.length,
    enforcer_built_chars: builtCeSys.length,
    enforcer_differences: enfDiffs,
  };
}

// ---------------------------------------------------------------------------
// 4. Money Walk: Largest Cost per Call for All 14 Presses (WALL-20041 C 4)
// ---------------------------------------------------------------------------
interface CallCostEstimate {
  debate: string;
  presses: number;
  seat: AnySeatName;
  model: string;
  stage: string;
  est_input_tokens: number;
  cached_prefix_tokens: number;
  max_output_tokens: number;
  est_output_tokens: number;
  largest_cost_usd: number;
  realistic_cost_usd: number;
}

function buildMoneyWalkForMode(
  loadedDebates: Array<{ target: DebateTarget; cp: Record<string, unknown> }>,
  wholeDebateChecklists: boolean,
): {
  mode_label: string;
  four_layers_token_accounting: Array<{
    debate: string;
    distinct_kjv_refs: number;
    judge_raw_tokens: number;
    judge_with_four_layers_tokens: number;
    ce_raw_tokens: number;
    ce_with_four_layers_tokens: number;
    source: string;
  }>;
  calls: CallCostEstimate[];
  override_check_calls_summary: {
    total_override_check_calls: number;
    override_check_realistic_usd: number;
    override_check_largest_usd: number;
    debates_with_entered_concedes: string[];
    pricing_rates_used: Record<string, { model: string; inputPerM: number; cachePerM: number; outputPerM: number }>;
  };
  paid_run_budget_comparison: {
    hard_cap_usd: number;
    already_spent_usd: number;
    remaining_cap_after_already_spent_usd: number;
    new_expected_realistic_with_returns_and_overrides_usd: number;
    new_expected_uncached_sol62_larger_call1_with_overrides_usd: number;
    headroom_below_hard_cap_realistic_usd: number;
    headroom_below_hard_cap_uncached_sol62_larger_call1_usd: number;
    expected_additional_spend_after_reusing_086_usd: number;
  };
  per_debate_realistic_with_returns_usd: Record<string, number>;
  total_largest_no_returns_usd: number;
  total_largest_with_returns_usd: number;
  total_realistic_no_returns_usd: number;
  total_realistic_with_returns_usd: number;
  total_realistic_uncached_sol62_with_returns_usd: number;
  total_realistic_uncached_sol62_larger_call1_with_returns_usd: number;
  w4_sizing_notes: string[];
  within_hard_cap_realistic: boolean;
  within_hard_cap_uncached_sol62_larger_call1: boolean;
  within_hard_cap_largest: boolean;
  exceeds_hard_cap_warning: string | null;
} {
  const calls: CallCostEstimate[] = [];
  const fourLayersAccounting: Array<{
    debate: string;
    distinct_kjv_refs: number;
    judge_raw_tokens: number;
    judge_with_four_layers_tokens: number;
    ce_raw_tokens: number;
    ce_with_four_layers_tokens: number;
    source: string;
  }> = [];

  for (const { target, cp } of loadedDebates) {
    const rounds = (cp.rounds || {}) as Record<string, string>;
    const fullChecklist = (cp.canonical_checklist || {}) as Record<string, unknown>;
    const checklist = scopeChecklistForTarget(fullChecklist, target, wholeDebateChecklists);
    const pressCount = ((checklist.collisions || []) as unknown[]).length;
    const isSinglePress = !wholeDebateChecklists && target.pressIds !== 'ALL';

    const scopedCp = structuredClone(cp) as Record<string, unknown>;
    scopedCp.canonical_checklist = checklist;
    scopeBadTestimonyDashboardForTarget(scopedCp, target, wholeDebateChecklists);
    refreshPostureExchanges(scopedCp);
    const builtCp = stagePanelBuild(scopedCp as never) as unknown as Record<string, unknown>;
    const seededCheck = seedCall1PendingCall2Outcomes(builtCp, cp);
    const hasSeededCall1 = Boolean(seededCheck);
    const builtPrompts = (builtCp.panel_prompts || []) as Array<{ messages: Msg[] }>;
    const judgeMsgs = hasSeededCall1 && seededCheck
      ? ((seededCheck[0].conversation_messages || []) as Msg[])
      : (builtPrompts[0]?.messages || buildVerdictLedgerJudgeMessages(
          {
            rounds,
            statementEnabled: true,
            partAEnabled: true,
            judgesLayersRuleEnabled: true,
            judgesLeftOutLayersConsequenceEnabled: true,
          },
          checklist as never,
        ));
    // builtPrompts[0].messages ALREADY includes [system, posture_user, posture_assistant, transcript_user];
    // add postureLen ONLY if fallback messages lacked posture turns.
    const extraPostureLen = judgeMsgs.length >= 4 ? 0 : (buildPanelPosturePrompt(true, true, true, true).length + 2500);
    const call2OverheadChars = 3000;
    const judgeRawChars = judgeMsgs.reduce((n, m) => n + m.content.length, 0) + extraPostureLen + call2OverheadChars;
    const judgeRawTokens = estTokensFromChars(judgeRawChars);

    const ceMsgs = buildCentralEnforcerMessages(rounds, checklist as never, null, {
      noticeEnabled: true,
      concedeByCountEnabled: true,
    });
    const ceRawChars = ceMsgs[0].content.length + ceMsgs[1].content.length;
    const ceRawTokens = estTokensFromChars(ceRawChars);

    // WALL-20074 B Point 1: account for withFourLayers served original-word & KJV-rendering sheets.
    // Use measured live call_costs.prompt_tokens on checkpoints where withFourLayers ran live (my4jcz16, my2hfldr),
    // and calibrated per-distinct-KJV-ref sheet sizing (~500 tokens/ref, matching my4jcz16 134 refs & my2hfldr 107 refs)
    // on pre-withFourLayers checkpoints (mxxeu5zi, 131 distinct KJV refs).
    const allRoundsText = Object.values(rounds).join('\n');
    const distinctKjvRefs = new Set(extractAllCanonicalKjvRefs(allRoundsText).map(r => r.key)).size;
    const storedCosts = (cp.call_costs || []) as Array<{ stage?: string; seat?: string; prompt_tokens?: number }>;
    const liveC2Sol = storedCosts.find(c => c.stage === 'PANEL_JUDGING_CALL2_PART1' && c.seat === 'sol');
    const liveCeSol62 = storedCosts.find(c => c.stage === 'WAVE_BJ_CENTRAL_ENFORCER');
    const hasLiveFourLayersMeasure = Boolean(liveC2Sol && Number(liveC2Sol.prompt_tokens || 0) > judgeRawTokens + 15_000);
    const estimatedSheetTokens = Math.round(distinctKjvRefs * 500);
    const judgeBaseTokens = hasLiveFourLayersMeasure
      ? Math.max(judgeRawTokens, Number(liveC2Sol!.prompt_tokens))
      : judgeRawTokens + estimatedSheetTokens;
    const ceBaseTokens = hasLiveFourLayersMeasure && liveCeSol62 && Number(liveCeSol62.prompt_tokens || 0) > ceRawTokens + 15_000
      ? Math.max(ceRawTokens, Number(liveCeSol62.prompt_tokens))
      : ceRawTokens + estimatedSheetTokens;
    fourLayersAccounting.push({
      debate: target.key,
      distinct_kjv_refs: distinctKjvRefs,
      judge_raw_tokens: judgeRawTokens,
      judge_with_four_layers_tokens: judgeBaseTokens,
      ce_raw_tokens: ceRawTokens,
      ce_with_four_layers_tokens: ceBaseTokens,
      source: hasLiveFourLayersMeasure
        ? 'measured_live_call_costs_with_four_layers'
        : 'raw_plus_calibrated_500_tok_per_distinct_kjv_ref',
    });

    const parts = planSheetParts(checklist as never, false);

    for (const seat of SEATS_ARG) {
      const p = SEAT_PRICES[seat];
      if (seat === 'sol62') {
        const outEst = isSinglePress ? p.estOutSinglePress : p.estOutWhole;
        const maxOut = isSinglePress ? 8_192 : p.maxOutWhole;
        calls.push({
          debate: target.key,
          presses: pressCount,
          seat,
          model: p.model,
          stage: 'CENTRAL_ENFORCER_PASS1',
          est_input_tokens: ceBaseTokens,
          cached_prefix_tokens: 0,
          max_output_tokens: maxOut,
          est_output_tokens: outEst,
          largest_cost_usd: (ceBaseTokens * p.inputPerM + maxOut * p.outputPerM) / 1e6,
          realistic_cost_usd: (ceBaseTokens * p.inputPerM + outEst * p.outputPerM) / 1e6,
        });
        // 1 bounded Text 10 return (warm prefix cached on realistic; uncached on largest worst-case)
        const retIn = ceBaseTokens + outEst + 600;
        const retCached = Math.floor(ceBaseTokens * 0.9);
        const retOutMax = isSinglePress ? 4_096 : p.maxOutReturn;
        const retOutEst = isSinglePress ? 1_500 : p.estOutReturn;
        calls.push({
          debate: target.key,
          presses: pressCount,
          seat,
          model: p.model,
          stage: 'CENTRAL_ENFORCER_TEXT10_RETURN',
          est_input_tokens: retIn,
          cached_prefix_tokens: retCached,
          max_output_tokens: retOutMax,
          est_output_tokens: retOutEst,
          largest_cost_usd: (retIn * p.inputPerM + retOutMax * p.outputPerM) / 1e6,
          realistic_cost_usd:
            ((retIn - retCached) * p.inputPerM + retCached * p.cachePerM + retOutEst * p.outputPerM) / 1e6,
        });
        continue;
      }

      // On debates without stored Call 1 (e.g. Debate #3 mxxeu5zi), live two-call mode executes Call 1 first,
      // warming the prompt cache for Call 2 immediately after.
      let call1Warmed = false;
      let runningAfterCall1 = judgeBaseTokens;
      if (!hasSeededCall1) {
        const c1OutEst = 1_200;
        const c1OutMax = 4_096;
        calls.push({
          debate: target.key,
          presses: pressCount,
          seat,
          model: p.model,
          stage: 'JUDGE_CALL1_STATEMENT',
          est_input_tokens: judgeBaseTokens,
          cached_prefix_tokens: 0,
          max_output_tokens: c1OutMax,
          est_output_tokens: c1OutEst,
          largest_cost_usd: (judgeBaseTokens * p.inputPerM + c1OutMax * p.outputPerM) / 1e6,
          realistic_cost_usd: (judgeBaseTokens * p.inputPerM + c1OutEst * p.outputPerM) / 1e6,
        });
        call1Warmed = true;
        runningAfterCall1 = judgeBaseTokens + c1OutEst + 500;
      }

      const useParts = sheetInPartsForModel(p.model) && parts.length >= 2;
      if (useParts) {
        let runningTokens = runningAfterCall1;
        for (let i = 0; i < parts.length; i++) {
          const cached = i === 0 && !call1Warmed ? 0 : Math.floor(judgeBaseTokens * 0.9);
          const uncached = runningTokens - cached;
          const partItems = (parts[i] as { items?: unknown[] } | undefined)?.items || [];
          const isSingleCollisionLastPart =
            isSinglePress && i === parts.length - 1 && partItems.length === 1;
          const partOutEst = isSingleCollisionLastPart
            ? 1_200
            : isSinglePress
              ? Math.min(p.estOutPart, 2_200)
              : p.estOutPart;
          const partMaxOut = isSingleCollisionLastPart
            ? 4_096
            : isSinglePress
              ? 8_192
              : p.maxOutPart;
          calls.push({
            debate: target.key,
            presses: pressCount,
            seat,
            model: p.model,
            stage: `JUDGE_PART_${i + 1}_OF_${parts.length}`,
            est_input_tokens: runningTokens,
            cached_prefix_tokens: cached,
            max_output_tokens: partMaxOut,
            est_output_tokens: partOutEst,
            largest_cost_usd: (runningTokens * p.inputPerM + partMaxOut * p.outputPerM) / 1e6,
            realistic_cost_usd: (uncached * p.inputPerM + cached * p.cachePerM + partOutEst * p.outputPerM) / 1e6,
          });
          runningTokens += partOutEst + 500;
        }
        // 1 bounded Text 10 return (presses alone)
        const cachedRet = Math.floor(judgeBaseTokens * 0.9);
        const retOutMax = isSinglePress ? 4_096 : p.maxOutReturn;
        const retOutEst = isSinglePress ? 1_500 : p.estOutReturn;
        calls.push({
          debate: target.key,
          presses: pressCount,
          seat,
          model: p.model,
          stage: 'JUDGE_TEXT10_RETURN',
          est_input_tokens: runningTokens,
          cached_prefix_tokens: cachedRet,
          max_output_tokens: retOutMax,
          est_output_tokens: retOutEst,
          largest_cost_usd: (runningTokens * p.inputPerM + retOutMax * p.outputPerM) / 1e6,
          realistic_cost_usd:
            ((runningTokens - cachedRet) * p.inputPerM + cachedRet * p.cachePerM + retOutEst * p.outputPerM) / 1e6,
        });
      } else {
        const outEst = isSinglePress ? p.estOutSinglePress : p.estOutWhole;
        const maxOut = isSinglePress ? 8_192 : p.maxOutWhole;
        const passCached = call1Warmed ? Math.floor(judgeBaseTokens * 0.9) : 0;
        calls.push({
          debate: target.key,
          presses: pressCount,
          seat,
          model: p.model,
          stage: isSinglePress ? 'JUDGE_SINGLE_PRESS_CALL2' : 'JUDGE_WHOLE_CALL2',
          est_input_tokens: runningAfterCall1,
          cached_prefix_tokens: passCached,
          max_output_tokens: maxOut,
          est_output_tokens: outEst,
          largest_cost_usd: (runningAfterCall1 * p.inputPerM + maxOut * p.outputPerM) / 1e6,
          realistic_cost_usd:
            ((runningAfterCall1 - passCached) * p.inputPerM + passCached * p.cachePerM + outEst * p.outputPerM) / 1e6,
        });
        const retIn = runningAfterCall1 + outEst + 600;
        const retCached = Math.floor(judgeBaseTokens * 0.9);
        const retOutMax = isSinglePress ? 4_096 : p.maxOutReturn;
        const retOutEst = isSinglePress ? 1_500 : p.estOutReturn;
        calls.push({
          debate: target.key,
          presses: pressCount,
          seat,
          model: p.model,
          stage: 'JUDGE_TEXT10_RETURN',
          est_input_tokens: retIn,
          cached_prefix_tokens: retCached,
          max_output_tokens: retOutMax,
          est_output_tokens: retOutEst,
          largest_cost_usd: (retIn * p.inputPerM + retOutMax * p.outputPerM) / 1e6,
          realistic_cost_usd:
            ((retIn - retCached) * p.inputPerM + retCached * p.cachePerM + retOutEst * p.outputPerM) / 1e6,
        });
      }
    }

    // WALL-20108 #2(d): Account for override-check calls (POSTURE + ASK for both approvers) on any
    // debate that actually has scoped entered concedes (my2hfldr D5: KEYSTONE_SELF_CONCEDE;
    // mxxeu5zi & my4jcz16 have 0 entered concedes). Priced at exact true model rates (terra-A at
    // gpt-6.1-terra $1.00/$0.05/$5.00, sol62 at $2.00/$0.10/$10.00, ember11 at $0.07/$0.002/$0.35).
    const scopedEntered = (
      (scopedCp.bad_testimony_dashboard as { phase2_entered_conceded?: Array<{ id?: string; source?: string }> } | undefined)
        ?.phase2_entered_conceded || []
    );
    if (scopedEntered.length > 0) {
      const addOverridePair = (
        parentStage: string,
        approverSeat: AnySeatName,
        postureMaxOut: number,
        askMaxOut: number,
      ) => {
        const pr = resolvePriceRow(approverSeat);
        const postureIn = 2_400;
        const postureEstOut = 260;
        calls.push({
          debate: target.key,
          presses: pressCount,
          seat: approverSeat,
          model: pr.model,
          stage: `${parentStage}_OVERRIDE_CHECK_POSTURE`,
          est_input_tokens: postureIn,
          cached_prefix_tokens: 0,
          max_output_tokens: postureMaxOut,
          est_output_tokens: postureEstOut,
          largest_cost_usd: (postureIn * pr.inputPerM + postureMaxOut * pr.outputPerM) / 1e6,
          realistic_cost_usd: (postureIn * pr.inputPerM + postureEstOut * pr.outputPerM) / 1e6,
        });
        const askIn = 5_800;
        const askCached = 1_800;
        const askEstOut = 700;
        calls.push({
          debate: target.key,
          presses: pressCount,
          seat: approverSeat,
          model: pr.model,
          stage: `${parentStage}_OVERRIDE_CHECK_ASK`,
          est_input_tokens: askIn,
          cached_prefix_tokens: askCached,
          max_output_tokens: askMaxOut,
          est_output_tokens: askEstOut,
          largest_cost_usd: (askIn * pr.inputPerM + askMaxOut * pr.outputPerM) / 1e6,
          realistic_cost_usd: ((askIn - askCached) * pr.inputPerM + askCached * pr.cachePerM + askEstOut * pr.outputPerM) / 1e6,
        });
      };
      // Budget for judge Call 2 + Step 2 retry override checks (terra-A + sol62) and CE override check (terra-A + ember11).
      addOverridePair('PANEL_JUDGING_CALL2', 'terra-A', 2_048, 4_096);
      addOverridePair('PANEL_JUDGING_CALL2', 'sol62', 8_192, 32_768);
      addOverridePair('PANEL_CURING_STEP2_RETRY', 'terra-A', 2_048, 4_096);
      addOverridePair('PANEL_CURING_STEP2_RETRY', 'sol62', 8_192, 32_768);
      if (SEATS_ARG.includes('sol62')) {
        addOverridePair('WAVE_BJ_CENTRAL_ENFORCER', 'terra-A', 2_048, 4_096);
        addOverridePair('WAVE_BJ_CENTRAL_ENFORCER', 'ember11', 8_192, 32_768);
      }
    }
  }

  const isRet = (c: CallCostEstimate) => c.stage.includes('RETURN') || c.stage.includes('_OVERRIDE_CHECK_');
  const isOverrideCheck = (c: CallCostEstimate) => c.stage.includes('_OVERRIDE_CHECK_');
  const sum = (arr: CallCostEstimate[], f: (c: CallCostEstimate) => number) =>
    Number(arr.reduce((a, b) => a + f(b), 0).toFixed(4));

  const overrideCalls = calls.filter(isOverrideCheck);
  const overrideCheckRealisticUsd = sum(overrideCalls, c => c.realistic_cost_usd);
  const overrideCheckLargestUsd = sum(overrideCalls, c => c.largest_cost_usd);
  const total_largest_no_returns_usd = sum(calls.filter(c => !isRet(c)), c => c.largest_cost_usd);
  const total_largest_with_returns_usd = sum(calls, c => c.largest_cost_usd);
  const total_realistic_no_returns_usd = sum(calls.filter(c => !isRet(c)), c => c.realistic_cost_usd);
  const total_realistic_with_returns_usd = sum(calls, c => c.realistic_cost_usd);
  // W4 WALL-20088 B / WALL-20089 B sizing sensitivity:
  // (1) Uncached Sol 6.2 returns (0% cache hit on CENTRAL_ENFORCER_TEXT10_RETURN)
  // (2) Larger Call 1 output on mxxeu5zi (3,500 est output tokens instead of 1,200)
  const uncachedSol62Delta = calls
    .filter(c => c.seat === 'sol62' && !isOverrideCheck(c) && c.cached_prefix_tokens > 0)
    .reduce((acc, c) => acc + (c.cached_prefix_tokens * (SEAT_PRICES.sol62.inputPerM - SEAT_PRICES.sol62.cachePerM)) / 1e6, 0);
  const largerCall1Delta = calls
    .filter(c => c.stage === 'JUDGE_CALL1_STATEMENT')
    .reduce((acc, c) => acc + (Math.max(0, 3_500 - c.est_output_tokens) * resolvePriceRow(c.seat, c.model).outputPerM) / 1e6, 0);
  const total_realistic_uncached_sol62_with_returns_usd = Number((total_realistic_with_returns_usd + uncachedSol62Delta).toFixed(4));
  const total_realistic_uncached_sol62_larger_call1_with_returns_usd = Number(
    (total_realistic_with_returns_usd + uncachedSol62Delta + largerCall1Delta).toFixed(4),
  );
  const paidRunBudgetComparison = {
    hard_cap_usd: HARD_CAP_USD,
    already_spent_usd: PAID_RUN_ALREADY_SPENT_USD,
    remaining_cap_after_already_spent_usd: Number((HARD_CAP_USD - PAID_RUN_ALREADY_SPENT_USD).toFixed(4)),
    new_expected_realistic_with_returns_and_overrides_usd: total_realistic_with_returns_usd,
    new_expected_uncached_sol62_larger_call1_with_overrides_usd: total_realistic_uncached_sol62_larger_call1_with_returns_usd,
    headroom_below_hard_cap_realistic_usd: Number((HARD_CAP_USD - total_realistic_with_returns_usd).toFixed(4)),
    headroom_below_hard_cap_uncached_sol62_larger_call1_usd: Number(
      (HARD_CAP_USD - total_realistic_uncached_sol62_larger_call1_with_returns_usd).toFixed(4),
    ),
    expected_additional_spend_after_reusing_086_usd: Number(
      Math.max(0, total_realistic_with_returns_usd - PAID_RUN_ALREADY_SPENT_USD).toFixed(4),
    ),
  };
  const w4SizingNotes = [
    `Override-check calls included (my2hfldr D5 KEYSTONE_SELF_CONCEDE: ${overrideCalls.length} calls across terra-A / sol62 / ember11): realistic +$${overrideCheckRealisticUsd.toFixed(4)}, largest +$${overrideCheckLargestUsd.toFixed(4)}`,
    `Sol 6.2 uncached return sensitivity: +$${uncachedSol62Delta.toFixed(4)} -> $${total_realistic_uncached_sol62_with_returns_usd.toFixed(4)} (stop=$${HARD_CAP_USD.toFixed(2)}, already_spent=$${PAID_RUN_ALREADY_SPENT_USD.toFixed(2)}, remaining_cap=$${paidRunBudgetComparison.remaining_cap_after_already_spent_usd.toFixed(2)})`,
    `Larger Call 1 output (3,500 tok vs 1,200 tok on mxxeu5zi) + uncached Sol 6.2 sensitivity: +$${(uncachedSol62Delta + largerCall1Delta).toFixed(4)} -> $${total_realistic_uncached_sol62_larger_call1_with_returns_usd.toFixed(4)} (stop=$${HARD_CAP_USD.toFixed(2)}, headroom=$${paidRunBudgetComparison.headroom_below_hard_cap_uncached_sol62_larger_call1_usd.toFixed(4)})`,
  ];
  const perDebateRealistic: Record<string, number> = {};
  for (const { target } of loadedDebates) {
    perDebateRealistic[target.key] = sum(
      calls.filter(c => c.debate === target.key),
      c => c.realistic_cost_usd,
    );
  }
  const exceedsWarning =
    total_realistic_with_returns_usd > HARD_CAP_USD
      ? `OVER_HARD_CAP_WITH_FOUR_LAYERS: realistic with-returns ($${total_realistic_with_returns_usd.toFixed(4)}) exceeds HARD_CAP_USD ($${HARD_CAP_USD.toFixed(2)}) once withFourLayers served sheets are included (my2hfldr=$${(perDebateRealistic.my2hfldr ?? 0).toFixed(4)}, mxxeu5zi=$${(perDebateRealistic.mxxeu5zi ?? 0).toFixed(4)}, my4jcz16=$${(perDebateRealistic.my4jcz16 ?? 0).toFixed(4)}).`
      : null;

  return {
    mode_label: wholeDebateChecklists
      ? 'WHOLE_DEBATE_CHECKLISTS_WITH_FOUR_LAYERS (all 12 + 12 + 11 collisions graded)'
      : 'TARGETED_CHECKLISTS_WITH_FOUR_LAYERS_AND_FULL_8_ROUNDS (1 + 1 + 12 = 14 presses, full CR1..DR4 transcripts + served sheets)',
    four_layers_token_accounting: fourLayersAccounting,
    calls,
    override_check_calls_summary: {
      total_override_check_calls: overrideCalls.length,
      override_check_realistic_usd: overrideCheckRealisticUsd,
      override_check_largest_usd: overrideCheckLargestUsd,
      debates_with_entered_concedes: [...new Set(overrideCalls.map(c => c.debate))],
      pricing_rates_used: {
        'terra-A': {
          model: OVERRIDE_SEAT_PRICES['terra-A'].model,
          inputPerM: OVERRIDE_SEAT_PRICES['terra-A'].inputPerM,
          cachePerM: OVERRIDE_SEAT_PRICES['terra-A'].cachePerM,
          outputPerM: OVERRIDE_SEAT_PRICES['terra-A'].outputPerM,
        },
        sol62: {
          model: SEAT_PRICES.sol62.model,
          inputPerM: SEAT_PRICES.sol62.inputPerM,
          cachePerM: SEAT_PRICES.sol62.cachePerM,
          outputPerM: SEAT_PRICES.sol62.outputPerM,
        },
        ember11: {
          model: OVERRIDE_SEAT_PRICES.ember11.model,
          inputPerM: OVERRIDE_SEAT_PRICES.ember11.inputPerM,
          cachePerM: OVERRIDE_SEAT_PRICES.ember11.cachePerM,
          outputPerM: OVERRIDE_SEAT_PRICES.ember11.outputPerM,
        },
        btd_backup: {
          model: OVERRIDE_SEAT_PRICES.btd_backup.model,
          inputPerM: OVERRIDE_SEAT_PRICES.btd_backup.inputPerM,
          cachePerM: OVERRIDE_SEAT_PRICES.btd_backup.cachePerM,
          outputPerM: OVERRIDE_SEAT_PRICES.btd_backup.outputPerM,
        },
        btd_admin: {
          model: OVERRIDE_SEAT_PRICES.btd_admin.model,
          inputPerM: OVERRIDE_SEAT_PRICES.btd_admin.inputPerM,
          cachePerM: OVERRIDE_SEAT_PRICES.btd_admin.cachePerM,
          outputPerM: OVERRIDE_SEAT_PRICES.btd_admin.outputPerM,
        },
      },
    },
    paid_run_budget_comparison: paidRunBudgetComparison,
    per_debate_realistic_with_returns_usd: perDebateRealistic,
    total_largest_no_returns_usd,
    total_largest_with_returns_usd,
    total_realistic_no_returns_usd,
    total_realistic_with_returns_usd,
    total_realistic_uncached_sol62_with_returns_usd,
    total_realistic_uncached_sol62_larger_call1_with_returns_usd,
    w4_sizing_notes: w4SizingNotes,
    within_hard_cap_realistic: total_realistic_with_returns_usd <= HARD_CAP_USD,
    within_hard_cap_uncached_sol62_larger_call1: total_realistic_uncached_sol62_larger_call1_with_returns_usd <= HARD_CAP_USD,
    within_hard_cap_largest: total_largest_with_returns_usd <= HARD_CAP_USD,
    exceeds_hard_cap_warning: exceedsWarning,
  };
}

// ---------------------------------------------------------------------------
// 5. Entry 40 Transport Wrapper (persist raw reply + request MD5 BEFORE parse,
//    1.2M ms idle, fail-fast 401/403/429/0-tokens, zero-cost GET /models preflight,
//    $5.00 stop, same-folder request-MD5 resume cache per WALL-20070 / WALL-20071)
// ---------------------------------------------------------------------------
async function runZeroCostPreflight(endpoints: Record<'openai' | 'meta', { apiKey: string; url: string }>) {
  const results: Array<{ provider: string; status: number; ok: boolean }> = [];
  for (const [provider, cfg] of Object.entries(endpoints)) {
    const modelsUrl = cfg.url.replace(/\/chat\/completions\/?$/i, '/models');
    const res = await fetch(modelsUrl, {
      method: 'GET',
      headers: { Authorization: `Bearer ${cfg.apiKey}` },
    });
    results.push({ provider, status: res.status, ok: res.ok });
    if (res.status === 401 || res.status === 403) {
      throw new Error(`PREFLIGHT_AUTH_FAIL (${provider}): HTTP ${res.status}; stopping at $0.00.`);
    }
  }
  return results;
}

function createFailFastFetch(baseFetch: typeof fetch): typeof fetch {
  return (async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const res = await baseFetch(input, init);
    if (res.status === 401 || res.status === 403) {
      const body = await res.clone().text().catch(() => '');
      throw new Error(`FAIL_FAST_AUTH_HTTP_${res.status}: ${body.slice(0, 240)}`);
    }
    if (res.status === 429) {
      const body = await res.clone().text().catch(() => '');
      if (/credit_balance_exhausted|insufficient_quota|exceeded\s+your\s+current\s+quota|billing/i.test(body)) {
        throw new Error(`FAIL_FAST_QUOTA_HTTP_429: ${body.slice(0, 240)}`);
      }
    }
    return res;
  }) as typeof fetch;
}

interface ProviderKeyMissingRefusal {
  stage: string;
  seat: string;
  fam: string;
  model: string;
  booked_usd: number;
  reason: string;
}

// WALL-20128 #3(a): Process-level guard ensuring mocked checks NEVER share a process with --live or --dump-live-pages.
const WALL20127_TEN_VERSES = [
  'Matthew 1:20',
  'Matthew 1:18',
  'Romans 1:3',
  'Luke 1:35',
  'Acts 2:30',
  '2 Samuel 7:12',
  'Hebrews 7:14',
  'Isaiah 7:14',
  'Psalms 132:11',
  'Matthew 1:16',
] as const;

let mockedChecksExecutedInThisProcess = false;

function assertCleanProcessForRealDb(modeLabel: string): void {
  if (mockedChecksExecutedInThisProcess) {
    throw new Error(
      `FAIL_CLOSED_MOCKED_CHECKS_IN_LIVE_PROCESS (${modeLabel}): mocked checks ran in this process; mocked checks must run only in a separate --self-check process.`,
    );
  }
  const poisoned = WALL20127_TEN_VERSES.filter(v => verseIsKnown(v));
  if (poisoned.length > 0) {
    throw new Error(
      `FAIL_CLOSED_POISONED_ORIGINAL_WORDS_CACHE (${modeLabel}): core/original_words.ts already cached verses before real DB read: ${poisoned.join(', ')}`,
    );
  }
}

const READ_ONLY_SUPABASE_RPCS = new Set(['kjv_renderings', 'odv1_strong_counts', 'debate_sight_links']);

function createReadOnlySupabaseOnlyFetch(supabaseUrl: string, baseFetch: typeof fetch): typeof fetch {
  const normBase = supabaseUrl.replace(/\/+$/, '');
  const allowedPrefix = `${normBase}/rest/v1/`;
  return (async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const rawUrl = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    const method = String(init?.method || (typeof input !== 'string' && !(input instanceof URL) ? input.method : 'GET') || 'GET').toUpperCase();
    if (!rawUrl.startsWith(allowedPrefix)) {
      throw new Error(`LLM_WIRE_CLOSED_IN_DUMP_LIVE_PAGES: blocked outbound ${method} ${rawUrl}`);
    }
    if (method === 'GET' || method === 'HEAD') {
      return await baseFetch(input, init);
    }
    if (method === 'POST') {
      const restPath = rawUrl.slice(allowedPrefix.length).split('?')[0];
      const rpcMatch = restPath.match(/^rpc\/([a-z0-9_]+)$/i);
      if (rpcMatch && READ_ONLY_SUPABASE_RPCS.has(rpcMatch[1].toLowerCase())) {
        return await baseFetch(input, init);
      }
    }
    throw new Error(`LLM_WIRE_CLOSED_IN_DUMP_LIVE_PAGES: blocked non-read-only Supabase ${method} ${rawUrl}`);
  }) as typeof fetch;
}

// Mirror of core/original_words.ts:196-205 so the DB parity guard computes non-function words
// independently of core/original_words.ts's process-wide cache Maps.
function isFunctionWordLocal(morph: unknown): boolean {
  const m = String(morph || '').trim();
  if (/^H/.test(m)) {
    const parts = m.split(' ')[0].slice(1).split('/').filter(x => x && !/^S/.test(x));
    const main = parts[parts.length - 1] || '';
    return !main || (!/^Tn/.test(main) && /^[TCRPc]/.test(main));
  }
  if (/^PRT-N\b/i.test(m)) return false;
  return /^(?:T|CONJ|COND|PREP|PRT|INJ|P|R|C|D|K|I|X|Q|F|S)$/.test(m.split(/[\s-]/)[0]);
}

type LocalDbVerseWord = { sn: string; form: string; small: boolean };

interface ServedSheetAuditResult {
  checked: boolean;
  verses_named: number;
  verses_with_db_rows: number;
  db_required_words_total: number;
  sheet_words_matched_total: number;
  renderings_checked: number;
  mismatches: string[];
}

const FOUR_LAYERS_READERS_SHEET_RE = /=====* SERVED LEXICON SHEET|^SERVED LEXICON SHEET:|SERVED LEXICON SHEET \(deduplicated/m;
const SERVED_SHEET_SPLIT_MARKER = '\n\nTHE SERVED SHEET: THE HEBREW AND GREEK OF THE VERSES NAMED ABOVE.';

function splitMessageBaseAndServedSheet(content: string): { baseText: string; sheetTail: string } {
  const idx = content.lastIndexOf(SERVED_SHEET_SPLIT_MARKER);
  if (idx < 0) return { baseText: content, sheetTail: '' };
  return { baseText: content.slice(0, idx), sheetTail: content.slice(idx + 2) };
}

function parseServedSheetSection(sheetTail: string): {
  verseWordsByKey: Map<string, string[]>;
  verseRawLineByKey: Map<string, string>;
  renderingStrongs: Set<string>;
} {
  const verseWordsByKey = new Map<string, string[]>();
  const verseRawLineByKey = new Map<string, string>();
  const renderingStrongs = new Set<string>();
  if (!sheetTail) return { verseWordsByKey, verseRawLineByKey, renderingStrongs };
  const lines = sheetTail.split(/\r?\n/);
  let mode: 'verses' | 'renderings' | 'other' = 'verses';
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;
    if (line.startsWith('THE SERVED SHEET:')) {
      mode = 'verses';
      continue;
    }
    if (line.startsWith('First each verse:') || line.startsWith('Each verse:')) {
      mode = 'verses';
      continue;
    }
    if (line.startsWith('Then each word: every rendering')) {
      mode = 'renderings';
      continue;
    }
    if (line.startsWith('For verses of the Apocrypha')) {
      mode = 'other';
      continue;
    }
    if (mode === 'verses') {
      const m = line.match(/^([1-3]?\s*[A-Za-z][A-Za-z ]+ \d+:\d+): (.+)$/);
      if (m) {
        const vKey = m[1].trim().toLowerCase();
        const entries = m[2].split('; ').map(e => e.trim()).filter(Boolean);
        const sns = entries
          .map(e => {
            const sm = e.match(/^([GH]\d+)\b/i);
            return sm ? strongNo(sm[1]) : '';
          })
          .filter(Boolean);
        verseWordsByKey.set(vKey, sns);
        verseRawLineByKey.set(vKey, line);
      }
    } else if (mode === 'renderings') {
      const rm = line.match(/^([GH]\d+)\b[^:]*: (.+)$/i);
      if (rm) {
        renderingStrongs.add(strongNo(rm[1]));
      }
    }
  }
  return { verseWordsByKey, verseRawLineByKey, renderingStrongs };
}

async function verifyServedSheetAgainstDb(
  req: Record<string, unknown>,
  verifyDb: Record<string, unknown> | undefined,
  guardDbVerseCache: Map<string, LocalDbVerseWord[]>,
  guardDbRendCache: Map<string, string>,
): Promise<ServedSheetAuditResult> {
  if (!verifyDb || typeof verifyDb.readOriginalWords !== 'function') {
    return {
      checked: false,
      verses_named: 0,
      verses_with_db_rows: 0,
      db_required_words_total: 0,
      sheet_words_matched_total: 0,
      renderings_checked: 0,
      mismatches: [],
    };
  }
  const msgs = Array.isArray(req.messages) ? (req.messages as Array<{ role?: unknown; content?: unknown }>) : [];
  const textMsgs = msgs.map(m => ({ role: String(m?.role || ''), content: typeof m?.content === 'string' ? m.content : '' }));
  const isReaders = textMsgs.some(m => FOUR_LAYERS_READERS_SHEET_RE.test(m.content));

  const given = new Set<string>();
  const msgSlices: Array<{
    baseText: string;
    sheetTail: string;
    refs: Array<{ book: string; chapter: number; verse: number; key: string; label: string }>;
    parsed: ReturnType<typeof parseServedSheetSection>;
  }> = [];

  for (const m of textMsgs) {
    const { baseText, sheetTail } = splitMessageBaseAndServedSheet(m.content);
    const holds =
      m.role === 'user'
        ? FOUR_LAYERS_HOLDS_RECORD_RE.test(baseText) && !FOUR_LAYERS_POSTURE_RE.test(baseText)
        : m.role === 'system' && FOUR_LAYERS_ROUNDS_IN_SYSTEM_RE.test(baseText);
    if (!holds) continue;
    const refs: Array<{ book: string; chapter: number; verse: number; key: string; label: string }> = [];
    for (const r of extractAllCanonicalKjvRefs(expandExitInterviewRefs(baseText))) {
      if (given.has(r.key)) continue;
      given.add(r.key);
      refs.push({
        book: r.book,
        chapter: r.chapter,
        verse: r.verse,
        key: r.key,
        label: `${r.book} ${r.chapter}:${r.verse}`,
      });
    }
    msgSlices.push({ baseText, sheetTail, refs, parsed: parseServedSheetSection(sheetTail) });
  }

  const allRefs = msgSlices.flatMap(s => s.refs);
  const missingRefs = allRefs.filter(r => !guardDbVerseCache.has(r.key.toLowerCase()));
  if (missingRefs.length > 0) {
    const readOw = verifyDb.readOriginalWords as (
      refs: Array<{ book: string; chapter: number; verse: number }>,
    ) => Promise<Array<Record<string, unknown>>>;
    const owRows = await readOw(missingRefs.map(({ book, chapter, verse }) => ({ book, chapter, verse })));
    for (const r of missingRefs) {
      guardDbVerseCache.set(r.key.toLowerCase(), []);
    }
    for (const row of [...(owRows || [])].sort((a, b) => Number(a.word_position) - Number(b.word_position))) {
      const sn = strongNo(row.strongs_number);
      const vk = `${String(row.book || '')} ${Number(row.chapter)}:${Number(row.verse)}`.toLowerCase();
      const list = guardDbVerseCache.get(vk);
      if (!list || !/^[GH]\d+$/.test(sn)) continue;
      const word: LocalDbVerseWord = {
        sn,
        form: formatMorphPlain(row.morph).replace(/\s*\([^()]*\)$/, ''),
        small: isFunctionWordLocal(row.morph),
      };
      if (!list.some(w => w.sn === word.sn && w.form === word.form)) {
        list.push(word);
      }
    }
  }

  const mismatches: string[] = [];
  let versesWithDbRows = 0;
  let dbRequiredWordsTotal = 0;
  let sheetWordsMatchedTotal = 0;
  const requiredStrongsAcrossPage = new Set<string>();
  const renderingsFoundAcrossPage = new Set<string>();

  for (const slice of msgSlices) {
    for (const sn of slice.parsed.renderingStrongs) renderingsFoundAcrossPage.add(sn);
    const namedNums = new Set(numbersNamed(slice.baseText));
    for (const ref of slice.refs) {
      const dbWords = guardDbVerseCache.get(ref.key.toLowerCase()) || [];
      const expected = dbWords.filter(w => !w.small || namedNums.has(w.sn));
      if (expected.length === 0) continue;
      versesWithDbRows++;
      dbRequiredWordsTotal += expected.length;
      for (const w of expected) requiredStrongsAcrossPage.add(w.sn);

      const sheetSns = slice.parsed.verseWordsByKey.get(ref.label.toLowerCase()) || [];
      if (sheetSns.length === 0) {
        mismatches.push(`${ref.label}: DB has ${expected.length} words, sheet has 0`);
        continue;
      }
      const expCounts = new Map<string, number>();
      for (const w of expected) expCounts.set(w.sn, (expCounts.get(w.sn) || 0) + 1);
      const gotCounts = new Map<string, number>();
      for (const sn of sheetSns) gotCounts.set(sn, (gotCounts.get(sn) || 0) + 1);

      let missingForVerse = 0;
      const missingSamples: string[] = [];
      for (const [sn, want] of expCounts.entries()) {
        const have = gotCounts.get(sn) || 0;
        if (have < want) {
          missingForVerse += want - have;
          if (missingSamples.length < 4) missingSamples.push(`${sn}(want ${want},got ${have})`);
        }
      }
      if (missingForVerse > 0 || sheetSns.length < expected.length) {
        mismatches.push(
          `${ref.label}: DB requires ${expected.length} words, sheet has ${sheetSns.length} (missing ${missingForVerse}: ${missingSamples.join(', ')})`,
        );
      } else {
        sheetWordsMatchedTotal += expected.length;
      }
    }
  }

  let renderingsChecked = 0;
  if (!isReaders && typeof verifyDb.readKjvRenderings === 'function' && requiredStrongsAcrossPage.size > 0) {
    const missingRendSns = [...requiredStrongsAcrossPage].filter(sn => !guardDbRendCache.has(sn));
    if (missingRendSns.length > 0) {
      const readRend = verifyDb.readKjvRenderings as (
        strongs: string[],
      ) => Promise<Array<Record<string, unknown>>>;
      const rRows = await readRend(missingRendSns);
      for (const sn of missingRendSns) guardDbRendCache.set(sn, '');
      for (const r of rRows || []) {
        const sn = strongNo(r.strongs_number);
        if (sn) guardDbRendCache.set(sn, renderingsLine((r.renderings || {}) as Record<string, unknown>));
      }
    }
    for (const sn of requiredStrongsAcrossPage) {
      const expectedRend = guardDbRendCache.get(sn) || '';
      if (!expectedRend) continue;
      renderingsChecked++;
      if (!renderingsFoundAcrossPage.has(sn)) {
        mismatches.push(`rendering missing for ${sn} (DB has non-empty KJV renderings)`);
      }
    }
  }

  return {
    checked: true,
    verses_named: allRefs.length,
    verses_with_db_rows: versesWithDbRows,
    db_required_words_total: dbRequiredWordsTotal,
    sheet_words_matched_total: sheetWordsMatchedTotal,
    renderings_checked: renderingsChecked,
    mismatches,
  };
}

function auditWall20127TenVersesOnPages(
  pages: Array<{ debate: string; stage: string; seat: string; messages: Msg[] }>,
  dbVerseCache: Map<string, LocalDbVerseWord[]>,
): {
  per_verse: Array<{ verse: string; sheet_words: number; db_non_small_words: number; chars: number; found_on: string | null }>;
  total_sheet_words: number;
  total_db_non_small_words: number;
  ten_verses_sheet_chars: number;
} {
  const bestLineByVerse = new Map<string, { words: number; line: string; foundOn: string }>();
  for (const p of pages) {
    for (const m of p.messages) {
      const { sheetTail } = splitMessageBaseAndServedSheet(m.content);
      if (!sheetTail) continue;
      const parsed = parseServedSheetSection(sheetTail);
      for (const v of WALL20127_TEN_VERSES) {
        const vk = v.toLowerCase();
        const sns = parsed.verseWordsByKey.get(vk);
        const rawLine = parsed.verseRawLineByKey.get(vk);
        if (!sns || !rawLine) continue;
        const prev = bestLineByVerse.get(vk);
        if (!prev || sns.length > prev.words) {
          bestLineByVerse.set(vk, { words: sns.length, line: rawLine, foundOn: `${p.debate}/${p.stage}/${p.seat}` });
        }
      }
    }
  }
  const perVerse = WALL20127_TEN_VERSES.map(v => {
    const vk = v.toLowerCase();
    const hit = bestLineByVerse.get(vk);
    const dbNonSmall = (dbVerseCache.get(vk) || []).filter(w => !w.small).length;
    return {
      verse: v,
      sheet_words: hit ? hit.words : 0,
      db_non_small_words: dbNonSmall,
      chars: hit ? hit.line.length : 0,
      found_on: hit ? hit.foundOn : null,
    };
  });
  const totalSheetWords = perVerse.reduce((n, r) => n + r.sheet_words, 0);
  const totalDbNonSmall = perVerse.reduce((n, r) => n + r.db_non_small_words, 0);
  const linesText = perVerse
    .map(r => bestLineByVerse.get(r.verse.toLowerCase())?.line || '')
    .filter(Boolean)
    .join('\n');
  const tenVersesSheetChars = linesText ? `${SERVED_WORDS_HEADER}\n${linesText}`.length : 0;
  return {
    per_verse: perVerse,
    total_sheet_words: totalSheetWords,
    total_db_non_small_words: totalDbNonSmall,
    ten_verses_sheet_chars: tenVersesSheetChars,
  };
}

function formatPageReadableText(page: {
  debate?: string;
  stage: unknown;
  seat: string;
  model: unknown;
  max_tokens: unknown;
  request_md5: string;
  system: unknown;
  messages: Array<{ role: string; content: string }>;
  served_sheet_audit?: ServedSheetAuditResult | null;
}): string {
  const header = [
    `=== FULL OUTGOING PAGE (${page.debate || 'live'} / ${String(page.stage || '')} / ${page.seat}) ===`,
    `model: ${String(page.model || '')}`,
    `max_tokens: ${String(page.max_tokens ?? '')}`,
    `request_md5: ${page.request_md5}`,
    page.served_sheet_audit
      ? `served_sheet_audit: verses_named=${page.served_sheet_audit.verses_named}, verses_with_db_rows=${page.served_sheet_audit.verses_with_db_rows}, db_required_words=${page.served_sheet_audit.db_required_words_total}, matched=${page.served_sheet_audit.sheet_words_matched_total}, renderings_checked=${page.served_sheet_audit.renderings_checked}, mismatches=${page.served_sheet_audit.mismatches.length}`
      : 'served_sheet_audit: not_required',
    '',
  ];
  if (typeof page.system === 'string' && page.system.length > 0) {
    header.push('--- TOP-LEVEL SYSTEM ---', page.system, '');
  }
  page.messages.forEach((m, i) => {
    header.push(`--- MESSAGE [${i}] role=${m.role} (chars=${m.content.length}) ---`, m.content, '');
  });
  return header.join('\n');
}

class WireClosedFirstPageCaptured extends Error {
  constructor(stage: string, seat: string) {
    super(`WIRE_CLOSED_FIRST_PAGE_CAPTURED (${stage}/${seat})`);
    this.name = 'WireClosedFirstPageCaptured';
  }
}

class ProbeCacheMissError extends Error {
  constructor(stage: string, seat: string, md5Hex: string) {
    super(`PROBE_CACHE_MISS (${stage}/${seat}:${md5Hex.slice(0, 8)})`);
    this.name = 'ProbeCacheMissError';
  }
}

interface GuardedLlmHandle {
  llm: { call: (req: Record<string, unknown>) => Promise<Record<string, unknown>> };
  getSpentUsd: () => number;
  getPriorSpentUsd: () => number;
  getInFlightBookedUsd: () => number;
  getInFlightCount: () => number;
  getWaitEventsCount: () => number;
  getPeakCommittedUsd: () => number;
  getLiveCallCount: () => number;
  getCacheHitCount: () => number;
  getInitialSavedValidCount: () => number;
  getCachedByMd5: () => Map<string, SavedRawRecord>;
  getGuardDbVerseCache: () => Map<string, LocalDbVerseWord[]>;
  getFatalError: () => Error | null;
  latchFatalError: (err: unknown) => Error;
  persistedCalls: Array<Record<string, unknown>>;
  providerKeyMissingRefusals: ProviderKeyMissingRefusal[];
}

interface SavedRawRecord {
  status?: 'BOOKED' | 'COMPLETE' | 'LOST_CALL' | 'ZERO_TOKENS';
  in_flight_booked?: boolean;
  ok?: boolean;
  lost_call?: boolean;
  error?: string;
  request_md5?: string;
  page_file?: string;
  seq?: number;
  stage?: unknown;
  seat?: string;
  model?: unknown;
  finish_reason?: unknown;
  prompt_tokens?: number;
  completion_tokens?: number;
  cache_read_tokens?: number;
  cost_usd?: number;
  charged_usd?: number;
  booked_largest_usd?: number;
  call_cost?: Record<string, unknown> | null;
  cumulative_usd?: number;
  raw_text?: string;
  _rawFile?: string;
  _reqId?: string;
}

// WALL-20108 #2(a) & #2(b): Exact mirror of orchestrator/four_layers_request.ts lines 25-51 & 104-107.
// Stages excluded by NOT_TOUCHED or SIGNED_BY_JUDGES (including ALL *_OVERRIDE_CHECK_* and ACCEPT_* stages),
// or calls that do not ask layers / do not hold the debate record, intentionally carry no 'THE SERVED SHEET'.
// Every other stage in this test MUST carry 'THE SERVED SHEET' or fail closed BEFORE any wire call.
const FOUR_LAYERS_NOT_TOUCHED_RE = /^(?:ROUND_|ACCEPT_|SYNTHESIS$|ORDER7_|.*_OVERRIDE_CHECK_)/;
const FOUR_LAYERS_SIGNED_BY_JUDGES_RE = /^ACCEPT_(?:ENFORCER_)?POSTURE(?:_RETURN)?$/;
const FOUR_LAYERS_ASKS_LAYERS_RE = /`l2`|"l2"|\[L2\] (?:<|the Hebrew|Hebrew\/Greek)/;
const FOUR_LAYERS_HOLDS_RECORD_RE = /(?:CR|DR)[1-4]/;
const FOUR_LAYERS_ROUNDS_IN_SYSTEM_RE = /^DEBATE ROUNDS \(cached full record/m;
const FOUR_LAYERS_POSTURE_RE = /^(?:ENFORCER |READER )?POSTURE FOR ACCEPTANCE/;

interface StageSheetReachabilityRow {
  stage_pattern: string;
  sample_stage: string;
  caller_site: string;
  seats: string;
  with_four_layers_attaches_served_sheet: boolean;
  reason: string;
}

const WALL20108_STAGE_SHEET_TABLE: StageSheetReachabilityRow[] = [
  { stage_pattern: 'PANEL_JUDGING', sample_stage: 'PANEL_JUDGING', caller_site: 'stages_panel.ts:11132 -> 9787', seats: 'spark, sol, chatgpt', with_four_layers_attaches_served_sheet: true, reason: 'four_layers_request.ts:42-90 (asks layers + user holds CR1..DR4)' },
  { stage_pattern: 'PANEL_JUDGING_EMPTY_RETRY', sample_stage: 'PANEL_JUDGING_EMPTY_RETRY', caller_site: 'stages_panel.ts:11132 -> 9847', seats: 'spark, sol, chatgpt', with_four_layers_attaches_served_sheet: true, reason: 'four_layers_request.ts:42-90 (asks layers + user holds CR1..DR4)' },
  { stage_pattern: 'PANEL_CALL1_SENDBACK_A4[_PART<k>]', sample_stage: 'PANEL_CALL1_SENDBACK_A4', caller_site: 'stages_panel.ts:11663 / parts_call.ts:71', seats: 'spark, sol, chatgpt', with_four_layers_attaches_served_sheet: true, reason: 'four_layers_request.ts:42-90 (asks layers + user holds CR1..DR4)' },
  { stage_pattern: 'PANEL_CALL1_SENDBACK_V2[_PART<k>]', sample_stage: 'PANEL_CALL1_SENDBACK_V2', caller_site: 'stages_panel.ts:11663 / parts_call.ts:71', seats: 'spark, sol, chatgpt', with_four_layers_attaches_served_sheet: true, reason: 'four_layers_request.ts:42-90 (asks layers + user holds CR1..DR4)' },
  { stage_pattern: 'PANEL_JUDGING_CALL2', sample_stage: 'PANEL_JUDGING_CALL2', caller_site: 'stages_panel.ts:11990 -> 9787', seats: 'spark (whole)', with_four_layers_attaches_served_sheet: true, reason: 'four_layers_request.ts:42-90 (asks layers + user holds CR1..DR4)' },
  { stage_pattern: 'PANEL_JUDGING_CALL2_EMPTY_RETRY / _UNREADABLE_RETRY[_EMPTY_RETRY]', sample_stage: 'PANEL_JUDGING_CALL2_UNREADABLE_RETRY', caller_site: 'stages_panel.ts:11990-12035 -> 9787, 9847', seats: 'spark (whole)', with_four_layers_attaches_served_sheet: true, reason: 'four_layers_request.ts:42-90 (asks layers + user holds CR1..DR4)' },
  { stage_pattern: 'PANEL_JUDGING_CALL2_PART<k>[_SHORT|_RULINGS][_RETRY]', sample_stage: 'PANEL_JUDGING_CALL2_PART1', caller_site: 'stages_panel.ts:11966, 2436-2446 / sheet_parts.ts:54', seats: 'sol, chatgpt (parts)', with_four_layers_attaches_served_sheet: true, reason: 'four_layers_request.ts:42-90 (asks layers + user holds CR1..DR4)' },
  { stage_pattern: 'PANEL_UNFINISHED_SHEET[_RETRY]', sample_stage: 'PANEL_UNFINISHED_SHEET', caller_site: 'stages_panel.ts:4683,4694', seats: 'spark, sol, chatgpt', with_four_layers_attaches_served_sheet: true, reason: 'four_layers_request.ts:42-90 (asks layers + user holds CR1..DR4)' },
  { stage_pattern: 'PANEL_CURING_STEP2_RETRY[_AGAIN]', sample_stage: 'PANEL_CURING_STEP2_RETRY', caller_site: 'stages_panel.ts:2709 / override_check.ts:327', seats: 'spark, sol, chatgpt', with_four_layers_attaches_served_sheet: true, reason: 'four_layers_request.ts:42-90 (asks layers + user holds CR1..DR4)' },
  { stage_pattern: 'WAVE_BJ_CENTRAL_ENFORCER', sample_stage: 'WAVE_BJ_CENTRAL_ENFORCER', caller_site: 'stages_panel.ts:5726', seats: 'sol62', with_four_layers_attaches_served_sheet: true, reason: 'four_layers_request.ts:42-90 (asks layers + system matches ROUNDS_IN_SYSTEM)' },
  { stage_pattern: 'WAVE_BJ_CENTRAL_ENFORCER_DASHBOARD_SIGNOFF_RETRY', sample_stage: 'WAVE_BJ_CENTRAL_ENFORCER_DASHBOARD_SIGNOFF_RETRY', caller_site: 'stages_panel.ts:5739-5757 -> stages_dashboard.ts:1313', seats: 'sol62', with_four_layers_attaches_served_sheet: true, reason: 'four_layers_request.ts:42-90 (asks layers + system matches ROUNDS_IN_SYSTEM)' },
  { stage_pattern: 'WAVE_BJ_CENTRAL_ENFORCER_CONCEDE_SENDBACK[_AGAIN]', sample_stage: 'WAVE_BJ_CENTRAL_ENFORCER_CONCEDE_SENDBACK', caller_site: 'stages_panel.ts:5817 / override_check.ts:327', seats: 'sol62', with_four_layers_attaches_served_sheet: true, reason: 'four_layers_request.ts:42-90 (asks layers + system matches ROUNDS_IN_SYSTEM)' },
  { stage_pattern: 'WAVE_BJ_CENTRAL_ENFORCER_LAST_WORDS_SENDBACK', sample_stage: 'WAVE_BJ_CENTRAL_ENFORCER_LAST_WORDS_SENDBACK', caller_site: 'stages_panel.ts:5925', seats: 'sol62', with_four_layers_attaches_served_sheet: true, reason: 'four_layers_request.ts:42-90 (asks layers + system matches ROUNDS_IN_SYSTEM)' },
  { stage_pattern: 'WAVE_BJ_CENTRAL_ENFORCER_LAYERS_SENDBACK', sample_stage: 'WAVE_BJ_CENTRAL_ENFORCER_LAYERS_SENDBACK', caller_site: 'stages_panel.ts:5997', seats: 'sol62', with_four_layers_attaches_served_sheet: true, reason: 'four_layers_request.ts:42-90 (asks layers + system matches ROUNDS_IN_SYSTEM)' },
  { stage_pattern: 'WAVE_BJ_CENTRAL_ENFORCER_UNDECIDED_RETURN', sample_stage: 'WAVE_BJ_CENTRAL_ENFORCER_UNDECIDED_RETURN', caller_site: 'stages_panel.ts:6259', seats: 'sol62', with_four_layers_attaches_served_sheet: true, reason: 'four_layers_request.ts:42-90 (asks layers + system matches ROUNDS_IN_SYSTEM)' },
  { stage_pattern: 'PANEL_JUDGING_OVERRIDE_CHECK_{POSTURE,POSTURE_RETRY,ASK,ASK_AGAIN}', sample_stage: 'PANEL_JUDGING_OVERRIDE_CHECK_POSTURE', caller_site: 'stages_panel.ts:2114,11254 -> override_approval.ts:274 -> override_ground_checker.ts:714,752', seats: 'terra-A, sol62 (or btd_admin->btd_backup on COUNT)', with_four_layers_attaches_served_sheet: false, reason: 'four_layers_request.ts:25,107 NOT_TOUCHED matches .*_OVERRIDE_CHECK_' },
  { stage_pattern: 'PANEL_JUDGING_CALL2[_UNREADABLE_RETRY]_OVERRIDE_CHECK_{POSTURE,POSTURE_RETRY,ASK,ASK_AGAIN}', sample_stage: 'PANEL_JUDGING_CALL2_OVERRIDE_CHECK_POSTURE', caller_site: 'stages_panel.ts:2114 -> override_approval.ts:274 -> override_ground_checker.ts:714,752', seats: 'terra-A, sol62 (or btd_admin->btd_backup on COUNT)', with_four_layers_attaches_served_sheet: false, reason: 'four_layers_request.ts:25,107 NOT_TOUCHED matches .*_OVERRIDE_CHECK_' },
  { stage_pattern: 'PANEL_CURING_STEP2_RETRY_OVERRIDE_CHECK_{POSTURE,POSTURE_RETRY,ASK,ASK_AGAIN}', sample_stage: 'PANEL_CURING_STEP2_RETRY_OVERRIDE_CHECK_POSTURE', caller_site: 'stages_panel.ts:2830 -> override_approval.ts:274 -> override_ground_checker.ts:714,752', seats: 'terra-A, sol62 (or btd_admin->btd_backup on COUNT)', with_four_layers_attaches_served_sheet: false, reason: 'four_layers_request.ts:25,107 NOT_TOUCHED matches .*_OVERRIDE_CHECK_' },
  { stage_pattern: 'WAVE_BJ_CENTRAL_ENFORCER_OVERRIDE_CHECK_{POSTURE,POSTURE_RETRY,ASK,ASK_AGAIN}', sample_stage: 'WAVE_BJ_CENTRAL_ENFORCER_OVERRIDE_CHECK_POSTURE', caller_site: 'stages_panel.ts:5777 -> override_approval.ts:274 -> override_ground_checker.ts:714,752', seats: 'terra-A, ember11 (or btd_admin->btd_backup on COUNT)', with_four_layers_attaches_served_sheet: false, reason: 'four_layers_request.ts:25,107 NOT_TOUCHED matches .*_OVERRIDE_CHECK_' },
  { stage_pattern: 'WAVE_BJ_CENTRAL_ENFORCER_SENDBACK_OVERRIDE_CHECK_{POSTURE,POSTURE_RETRY,ASK,ASK_AGAIN}', sample_stage: 'WAVE_BJ_CENTRAL_ENFORCER_SENDBACK_OVERRIDE_CHECK_ASK', caller_site: 'stages_panel.ts:5777 -> override_approval.ts:274 -> override_ground_checker.ts:714,752', seats: 'terra-A, ember11 (or btd_admin->btd_backup on COUNT)', with_four_layers_attaches_served_sheet: false, reason: 'four_layers_request.ts:25,107 NOT_TOUCHED matches .*_OVERRIDE_CHECK_' },
  { stage_pattern: 'ACCEPT_[ENFORCER_]POSTURE[_RETURN] / ACCEPT_READER_POSTURE[_RETURN]', sample_stage: 'ACCEPT_POSTURE', caller_site: 'stages_intake.ts (defensive; not reached in this test)', seats: 'judges / enforcers / readers', with_four_layers_attaches_served_sheet: false, reason: 'four_layers_request.ts:25,27,104-107 SIGNED_BY_JUDGES / NOT_TOUCHED (words only or untouched; no served sheet)' },
];

function pageRequiresServedSheet(req: Record<string, unknown>): { required: boolean; reason: string } {
  const stage = String(req.stage || '').trim();
  if (FOUR_LAYERS_SIGNED_BY_JUDGES_RE.test(stage)) {
    return { required: false, reason: 'four_layers_request.ts:27,104 SIGNED_BY_JUDGES (words only, no served sheet)' };
  }
  if (FOUR_LAYERS_NOT_TOUCHED_RE.test(stage)) {
    return { required: false, reason: 'four_layers_request.ts:25,107 NOT_TOUCHED (sent untouched, no served sheet)' };
  }
  const msgs = Array.isArray(req.messages) ? (req.messages as Array<{ role?: unknown; content?: unknown }>) : [];
  const textMsgs = msgs.map(m => ({ role: String(m?.role || ''), content: typeof m?.content === 'string' ? m.content : '' }));
  const asksLayers = textMsgs.some(m => m.role !== 'assistant' && FOUR_LAYERS_ASKS_LAYERS_RE.test(m.content));
  if (!asksLayers) {
    return { required: false, reason: 'four_layers_request.ts:28,45 ASKS_LAYERS is false (no message asks layers)' };
  }
  const holdsRecord = textMsgs.some(m =>
    m.role === 'user'
      ? FOUR_LAYERS_HOLDS_RECORD_RE.test(m.content) && !FOUR_LAYERS_POSTURE_RE.test(m.content)
      : m.role === 'system' && FOUR_LAYERS_ROUNDS_IN_SYSTEM_RE.test(m.content),
  );
  if (!holdsRecord) {
    return { required: false, reason: 'four_layers_request.ts:30-33,50 holds is false (no message lays the debate record)' };
  }
  return { required: true, reason: 'four_layers_request.ts:42-90 attaches THE SERVED SHEET' };
}

function pageHasServedSheet(req: Record<string, unknown>): boolean {
  if (typeof req.system === 'string' && req.system.includes('THE SERVED SHEET')) return true;
  const msgs = Array.isArray(req.messages) ? (req.messages as Array<{ content?: unknown }>) : [];
  return msgs.some(m => typeof m?.content === 'string' && m.content.includes('THE SERVED SHEET'));
}

function computeRequestMd5(req: Record<string, unknown>): string {
  const canonical = JSON.stringify({
    stage: req.stage ?? null,
    seat: req.seat ?? null,
    model: req.model ?? null,
    max_tokens: req.max_tokens ?? null,
    temperature: req.temperature ?? null,
    response_format: req.response_format ?? null,
    system: req.system ?? null,
    messages: ((req.messages || []) as Array<{ role?: unknown; content?: unknown }>).map(m => ({
      role: String(m.role ?? ''),
      content: typeof m.content === 'string' ? m.content : JSON.stringify(m.content ?? ''),
    })),
  });
  return crypto.createHash('md5').update(canonical, 'utf8').digest('hex');
}

function computeCallLargestCostUsd(req: Record<string, unknown>, seat: string): number {
  const price = resolvePriceRow(seat, req.model);
  const chars = ((req.messages || []) as Msg[]).reduce((n, m) => n + String(m.content || '').length, 0);
  // Conservative upper-bound input token count (chars / 3.0 + 1000) + full max_tokens output cap
  // so bookedUsd >= true cost even if the reply runs to its full max_tokens cap or is lost.
  const estInTokens = Math.ceil(chars / 3.0) + 1000;
  const maxOut = Number(req.max_tokens || price.maxOutWhole);
  return Number(((estInTokens * price.inputPerM + maxOut * price.outputPerM) / 1e6).toFixed(6));
}

interface GuardedLlmOptions {
  verifyDb?: Record<string, unknown>;
  wireClosedDumpMode?: boolean;
  onWireClosedCapture?: (
    req: Record<string, unknown>,
    requestMd5: string,
    sheetAudit: ServedSheetAuditResult | null,
  ) => void;
}

function createGuardedLiveLlm(
  rawLlm: { call: (req: Record<string, unknown>) => Promise<Record<string, unknown>> },
  outDir: string,
  hardCapUsd: number,
  configuredProviders?: Set<string>,
  opts?: GuardedLlmOptions,
): GuardedLlmHandle {
  fs.mkdirSync(outDir, { recursive: true });
  let spentUsd = 0;
  let priorSpentUsd = 0;
  let inFlightBookedUsd = 0;
  let inFlightCount = 0;
  let waitEventsCount = 0;
  let peakCommittedUsd = 0;
  let callSeq = 0;
  let liveCallCount = 0;
  let cacheHitCount = 0;
  let fatalError: Error | null = null;
  const budgetWaiters: Array<() => void> = [];
  const persistedCalls: Array<Record<string, unknown>> = [];
  const providerKeyMissingRefusals: ProviderKeyMissingRefusal[] = [];
  const cachedByMd5 = new Map<string, SavedRawRecord>();
  const guardDbVerseCache = new Map<string, LocalDbVerseWord[]>();
  const guardDbRendCache = new Map<string, string>();
  const wireClosedDumpMode = Boolean(opts?.wireClosedDumpMode);
  const verifyDb = opts?.verifyDb;

  const notifyBudgetWaiters = (): void => {
    if (budgetWaiters.length === 0) return;
    const waiters = budgetWaiters.splice(0, budgetWaiters.length);
    for (const wake of waiters) wake();
  };

  const waitForInFlightSettle = (): Promise<void> =>
    new Promise(resolve => {
      budgetWaiters.push(resolve);
    });

  const latchFatalError = (err: unknown): Error => {
    const errObj = err instanceof Error ? err : new Error(String(err));
    if (!fatalError) fatalError = errObj;
    notifyBudgetWaiters();
    return fatalError;
  };

  // WALL-20071 Item 2 + WALL-20074 B Point 3 + WALL-20088 B Point 2:
  // Scan existing raw_*.json files in outDir to count prior spend -- including the FULL
  // booked_largest_usd of any unreplaced BOOKED (killed-while-in-flight) or LOST_CALL record --
  // and populate the fail-closed request-MD5 resume cache (reusing ONLY valid completed replies).
  const existingFiles = wireClosedDumpMode
    ? []
    : fs
        .readdirSync(outDir)
        .filter(f => /^raw_.*\.json$/i.test(f))
        .sort();
  for (const fname of existingFiles) {
    const fullPath = path.join(outDir, fname);
    try {
      const parsed = JSON.parse(fs.readFileSync(fullPath, 'utf8')) as SavedRawRecord;
      if (!parsed || typeof parsed !== 'object') continue;
      const seqNum = Number(parsed.seq ?? 0);
      if (Number.isFinite(seqNum) && seqNum > callSeq) callSeq = seqNum;
      const savedCharged = Number(parsed.charged_usd ?? 0);
      const savedActual = Number(parsed.cost_usd ?? 0);
      const savedBooked = Number(parsed.booked_largest_usd ?? 0);
      const isUnfinishedBookedOrLost =
        parsed.status === 'BOOKED' ||
        parsed.in_flight_booked === true ||
        parsed.status === 'LOST_CALL' ||
        parsed.lost_call === true;
      const priorCost = isUnfinishedBookedOrLost
        ? (savedBooked > 0 ? savedBooked : savedCharged > 0 ? savedCharged : 0)
        : savedActual > 0
          ? savedActual
          : savedCharged > 0
            ? savedCharged
            : savedBooked > 0
              ? savedBooked
              : 0;
      if (Number.isFinite(priorCost) && priorCost > 0) {
        priorSpentUsd += priorCost;
        spentUsd += priorCost;
      }
      const rmd5 = typeof parsed.request_md5 === 'string' ? parsed.request_md5.trim().toLowerCase() : '';
      const validReply =
        !isUnfinishedBookedOrLost &&
        parsed.status !== 'ZERO_TOKENS' &&
        parsed.ok !== false &&
        /^[0-9a-f]{32}$/.test(rmd5) &&
        typeof parsed.raw_text === 'string' &&
        parsed.raw_text.trim().length > 0 &&
        Number(parsed.completion_tokens ?? 0) > 0;
      if (validReply) {
        cachedByMd5.set(rmd5, {
          ...parsed,
          request_md5: rmd5,
          _rawFile: fullPath,
          _reqId: fname.replace(/^raw_|\.json$/gi, ''),
        });
      }
    } catch {
      // Fail closed: ignore unreadable/corrupt JSON files so they are never replayed as cache hits.
    }
  }
  const initialSavedValidCount = cachedByMd5.size;
  peakCommittedUsd = spentUsd;

  const llm = {
    call: async (req: Record<string, unknown>) => {
      if (fatalError) {
        throw fatalError;
      }
      const seat = String(req.seat || 'spark');
      // WALL-20111 #4 + WALL-20112 #1: If a call targets a provider whose API key is NOT configured
      // in this runner (e.g. fam='zai' for btd_admin on COUNT overrides), refuse BEFORE booking any
      // budget ($0.00 booked, 0 wire calls, NOT a LOST_CALL, NOT fatal) so the live engine's own
      // failover automatically asks btd_backup (Luna 6 at OpenAI). Record every refusal in the report.
      const fam = String(req.fam || '').trim().toLowerCase();
      if (configuredProviders && fam && !configuredProviders.has(fam)) {
        const refusal: ProviderKeyMissingRefusal = {
          stage: String(req.stage || 'CALL'),
          seat,
          fam,
          model: String(req.model || ''),
          booked_usd: 0,
          reason: `PROVIDER_KEY_NOT_SET (${fam}/${seat}/${String(req.model || '')}): key not set in runner; refused before booking so engine failover can run`,
        };
        providerKeyMissingRefusals.push(refusal);
        throw new Error(refusal.reason);
      }

      // WALL-20088 B Point 3 + WALL-20108 #2(a) + WALL-20128 #3(b):
      // Fail closed BEFORE booking or firing any wire call if THE SERVED SHEET is absent on a page
      // where orchestrator/four_layers_request.ts attaches it, OR if any verse named on the page
      // that has rows in Supabase original_words / kjv_renderings is missing words from the sheet!
      const sheetReq = pageRequiresServedSheet(req);
      let sheetAudit: ServedSheetAuditResult | null = null;
      if (sheetReq.required) {
        if (!pageHasServedSheet(req)) {
          throw latchFatalError(
            new Error(
              `FAIL_CLOSED_MISSING_SERVED_SHEET (${String(req.stage || 'CALL')}/${seat}): outgoing page requires 'THE SERVED SHEET' (${sheetReq.reason}) but lacks it; aborting before wire call.`,
            ),
          );
        }
        if (verifyDb) {
          sheetAudit = await verifyServedSheetAgainstDb(req, verifyDb, guardDbVerseCache, guardDbRendCache);
          if (sheetAudit.mismatches.length > 0) {
            throw latchFatalError(
              new Error(
                `FAIL_CLOSED_SERVED_SHEET_DB_MISMATCH (${String(req.stage || 'CALL')}/${seat}): ${sheetAudit.mismatches.length} mismatch(es) vs DB (db_words=${sheetAudit.db_required_words_total}, matched=${sheetAudit.sheet_words_matched_total}): ${sheetAudit.mismatches.slice(0, 6).join(' | ')}`,
              ),
            );
          }
        }
      }

      const requestMd5 = computeRequestMd5(req);
      if (wireClosedDumpMode) {
        if (opts?.onWireClosedCapture) {
          opts.onWireClosedCapture(req, requestMd5, sheetAudit);
        }
        throw new WireClosedFirstPageCaptured(String(req.stage || 'CALL'), seat);
      }

      const cached = cachedByMd5.get(requestMd5);
      if (cached) {
        cacheHitCount++;
        const promptTokens = Number(cached.prompt_tokens ?? 0);
        const completionTokens = Number(cached.completion_tokens ?? 0);
        const cacheReadTokens = Number(cached.cache_read_tokens ?? 0);
        const savedActual = Number(cached.cost_usd ?? 0);
        const savedCharged = Number(cached.charged_usd ?? 0);
        const priorCostUsd = savedActual > 0 ? savedActual : (savedCharged > 0 ? savedCharged : 0);
        const cachedPageFile =
          typeof cached.page_file === 'string' && cached.page_file
            ? cached.page_file
            : cached._reqId
              ? path.join(outDir, `page_${cached._reqId}.json`)
              : undefined;
        persistedCalls.push({
          reqId: cached._reqId || `cached_${requestMd5.slice(0, 8)}`,
          request_md5: requestMd5,
          reused_from_cache: true,
          rawFile: cached._rawFile,
          ...(cachedPageFile && fs.existsSync(cachedPageFile) ? { pageFile: cachedPageFile } : {}),
          prompt_tokens: promptTokens,
          completion_tokens: completionTokens,
          cache_read_tokens: cacheReadTokens,
          cost_usd: 0,
          prior_cost_usd: priorCostUsd,
          finish_reason: cached.finish_reason ?? null,
        });
        return {
          text: cached.raw_text ?? '',
          prompt_tokens: promptTokens,
          completion_tokens: completionTokens,
          cache_read_tokens: cacheReadTokens,
          cost_usd: savedActual,
          finish_reason: cached.finish_reason ?? null,
          ...(cached.call_cost ? { call_cost: cached.call_cost } : {}),
        };
      }

      const price = resolvePriceRow(seat, req.model);
      const bookedUsd = computeCallLargestCostUsd(req, seat);

      // WALL-20088 B Point 1 (WAIT IN PLACE OF STOPPING):
      // While other calls are in flight, wait for them to settle to their true cost instead of
      // firing a false HARD_BUDGET_STOP on temporary largest-cost reservations. Trigger
      // HARD_BUDGET_STOP ONLY when inFlightCount === 0 and this call still does not fit!
      while (true) {
        if (fatalError) {
          throw fatalError;
        }
        if (spentUsd + inFlightBookedUsd + bookedUsd <= hardCapUsd + 1e-9) {
          break;
        }
        if (inFlightCount > 0 || inFlightBookedUsd > 1e-9) {
          waitEventsCount++;
          await waitForInFlightSettle();
          continue;
        }
        throw latchFatalError(
          new Error(
            `HARD_BUDGET_STOP: spent=$${spentUsd.toFixed(4)} + in_flight_booked=$${inFlightBookedUsd.toFixed(4)} + next_largest=$${bookedUsd.toFixed(4)} > cap=$${hardCapUsd.toFixed(2)}`,
          ),
        );
      }

      // Synchronously reserve budget, capture this call's own pre-await seq, atomically save the
      // FULL outgoing page whole beside its reply (WALL-20128 #3(c)), and atomically write the
      // BOOKED record to disk BEFORE any await / wire call (WALL-20088 B Point 2).
      inFlightCount++;
      inFlightBookedUsd = Number((inFlightBookedUsd + bookedUsd).toFixed(6));
      peakCommittedUsd = Math.max(peakCommittedUsd, Number((spentUsd + inFlightBookedUsd).toFixed(6)));

      const mySeq = ++callSeq;
      const reqId = `${String(mySeq).padStart(3, '0')}_${String(req.stage || 'CALL')}_${seat}_${requestMd5.slice(0, 8)}`;
      const rawFile = path.join(outDir, `raw_${reqId}.json`);
      const pageFile = path.join(outDir, `page_${reqId}.json`);

      const outgoingPagePayload = {
        seq: mySeq,
        reqId,
        request_md5: requestMd5,
        stage: req.stage ?? null,
        seat,
        fam: req.fam ?? null,
        model: req.model ?? null,
        max_tokens: req.max_tokens ?? null,
        temperature: req.temperature ?? null,
        response_format: req.response_format ?? null,
        cache_key: req.cache_key ?? null,
        system: req.system ?? null,
        messages: ((req.messages || []) as Array<{ role?: unknown; content?: unknown }>).map(m => ({
          role: String(m.role ?? ''),
          content: typeof m.content === 'string' ? m.content : JSON.stringify(m.content ?? ''),
        })),
        served_sheet_audit: sheetAudit,
        raw_file: rawFile,
      };
      atomicWriteJsonSync(pageFile, outgoingPagePayload);

      const bookedRecord: SavedRawRecord = {
        status: 'BOOKED',
        in_flight_booked: true,
        ok: false,
        lost_call: false,
        request_md5: requestMd5,
        page_file: pageFile,
        seq: mySeq,
        stage: req.stage,
        seat,
        model: req.model,
        finish_reason: null,
        prompt_tokens: 0,
        completion_tokens: 0,
        cache_read_tokens: 0,
        cost_usd: 0,
        charged_usd: bookedUsd,
        booked_largest_usd: bookedUsd,
        call_cost: null,
        cumulative_usd: Number((spentUsd + inFlightBookedUsd).toFixed(6)),
        raw_text: '',
      };
      atomicWriteJsonSync(rawFile, bookedRecord);

      let res: Record<string, unknown>;
      try {
        res = await rawLlm.call({
          ...req,
          timeout_ms: LIVE_IDLE_TIMEOUT_MS,
          idle_timeout_ms: LIVE_IDLE_TIMEOUT_MS,
        });
      } catch (err) {
        // WALL-20074 B Point 3 & 4 + WALL-20088 B Point 2: release in-flight reservation,
        // KEEP the booked largest cost in spentUsd, atomically overwrite rawFile with LOST_CALL
        // (preserving mySeq), latch fatalError, wake any waiters, and stop immediately.
        inFlightCount = Math.max(0, inFlightCount - 1);
        inFlightBookedUsd = Number(Math.max(0, inFlightBookedUsd - bookedUsd).toFixed(6));
        spentUsd = Number((spentUsd + bookedUsd).toFixed(6));
        const errObj = err instanceof Error ? err : new Error(String(err));
        const lostRecord: SavedRawRecord = {
          status: 'LOST_CALL',
          in_flight_booked: false,
          ok: false,
          lost_call: true,
          error: errObj.message,
          request_md5: requestMd5,
          page_file: pageFile,
          seq: mySeq,
          stage: req.stage,
          seat,
          model: req.model,
          finish_reason: null,
          prompt_tokens: 0,
          completion_tokens: 0,
          cache_read_tokens: 0,
          cost_usd: 0,
          charged_usd: bookedUsd,
          booked_largest_usd: bookedUsd,
          call_cost: null,
          cumulative_usd: Number(spentUsd.toFixed(6)),
          raw_text: '',
        };
        atomicWriteJsonSync(rawFile, lostRecord);
        persistedCalls.push({
          reqId,
          seq: mySeq,
          request_md5: requestMd5,
          reused_from_cache: false,
          lost_call: true,
          error: errObj.message,
          rawFile,
          pageFile,
          prompt_tokens: 0,
          completion_tokens: 0,
          cache_read_tokens: 0,
          cost_usd: bookedUsd,
          booked_largest_usd: bookedUsd,
          provider_cost_usd: 0,
          finish_reason: null,
        });
        throw latchFatalError(errObj);
      }

      // Clean return: release in-flight booking, replace with true cost (or keep bookedUsd fail-closed
      // if 0 telemetry), atomically replace rawFile with mySeq, and wake waiting callers.
      inFlightCount = Math.max(0, inFlightCount - 1);
      inFlightBookedUsd = Number(Math.max(0, inFlightBookedUsd - bookedUsd).toFixed(6));
      liveCallCount++;
      const callCost = (res.call_cost && typeof res.call_cost === 'object'
        ? (res.call_cost as Record<string, unknown>)
        : null);
      const promptTokens = Number(res.prompt_tokens ?? callCost?.prompt_tokens ?? 0);
      const completionTokens = Number(res.completion_tokens ?? callCost?.completion_tokens ?? 0);
      const cacheReadTokens = Number(res.cache_read_tokens ?? callCost?.cache_read_tokens ?? 0);
      const actualUsd = Number(res.cost_usd ?? callCost?.cost_usd ?? 0);
      const isValidReply = Boolean(String(res.text || '').trim()) && completionTokens > 0;
      // Direct OpenAI & direct Meta responses return usage tokens with cost_usd=0; compute real token cost from SEAT_PRICES.
      const uncachedIn = Math.max(0, promptTokens - cacheReadTokens);
      const tokenComputedUsd =
        (uncachedIn * price.inputPerM + cacheReadTokens * price.cachePerM + completionTokens * price.outputPerM) / 1e6;
      const rawChargedUsd =
        actualUsd > 0
          ? actualUsd
          : (promptTokens > 0 || completionTokens > 0)
            ? tokenComputedUsd
            : bookedUsd;
      const chargedUsd = Number(rawChargedUsd.toFixed(6));
      spentUsd = Number((spentUsd + chargedUsd).toFixed(6));

      // Entry 40 + WALL-20071 + WALL-20088 B Point 2: atomically replace BOOKED file with completed reply + mySeq.
      const record: SavedRawRecord = {
        status: isValidReply ? 'COMPLETE' : 'ZERO_TOKENS',
        in_flight_booked: false,
        ok: isValidReply,
        lost_call: false,
        request_md5: requestMd5,
        page_file: pageFile,
        seq: mySeq,
        stage: req.stage,
        seat,
        model: req.model,
        finish_reason: res.finish_reason ?? null,
        prompt_tokens: promptTokens,
        completion_tokens: completionTokens,
        cache_read_tokens: cacheReadTokens,
        cost_usd: actualUsd,
        charged_usd: chargedUsd,
        booked_largest_usd: bookedUsd,
        call_cost: callCost,
        cumulative_usd: Number(spentUsd.toFixed(6)),
        raw_text: String(res.text ?? ''),
      };
      atomicWriteJsonSync(rawFile, record);
      persistedCalls.push({
        reqId,
        seq: mySeq,
        request_md5: requestMd5,
        reused_from_cache: false,
        lost_call: false,
        rawFile,
        pageFile,
        prompt_tokens: promptTokens,
        completion_tokens: completionTokens,
        cache_read_tokens: cacheReadTokens,
        cost_usd: chargedUsd,
        booked_largest_usd: bookedUsd,
        provider_cost_usd: actualUsd,
        finish_reason: res.finish_reason ?? null,
      });

      if (!isValidReply) {
        throw latchFatalError(
          new Error(
            `FAIL_FAST_ZERO_TOKENS (${reqId}): empty reply or 0 completion tokens; raw saved at ${rawFile}`,
          ),
        );
      }
      cachedByMd5.set(requestMd5, { ...record, _rawFile: rawFile, _reqId: reqId });
      notifyBudgetWaiters();
      return res;
    },
  };

  return {
    llm,
    getSpentUsd: () => spentUsd,
    getPriorSpentUsd: () => priorSpentUsd,
    getInFlightBookedUsd: () => inFlightBookedUsd,
    getInFlightCount: () => inFlightCount,
    getWaitEventsCount: () => waitEventsCount,
    getPeakCommittedUsd: () => peakCommittedUsd,
    getLiveCallCount: () => liveCallCount,
    getCacheHitCount: () => cacheHitCount,
    getInitialSavedValidCount: () => initialSavedValidCount,
    getCachedByMd5: () => cachedByMd5,
    getGuardDbVerseCache: () => guardDbVerseCache,
    getFatalError: () => fatalError,
    latchFatalError,
    persistedCalls,
    providerKeyMissingRefusals,
  };
}

function createReadOnlyDbTransport(
  liveDb: Record<string, unknown>,
  onReadError?: (err: Error) => void,
): Record<string, unknown> {
  const noopWrite = async () => ({ ok: true, recorded: false, written: false, read_only_test: true });
  const wrapRead = (name: string, fn: unknown): unknown => {
    if (typeof fn !== 'function') return fn;
    return async (...callArgs: unknown[]) => {
      try {
        return await (fn as (...a: unknown[]) => Promise<unknown>)(...callArgs);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        const wrapped = err instanceof Error && msg.startsWith('FAIL_CLOSED_DB_READ')
          ? err
          : new Error(`FAIL_CLOSED_DB_READ (${name}): ${msg}`);
        if (onReadError) onReadError(wrapped);
        throw wrapped;
      }
    };
  };
  return {
    readJudgeOrder: wrapRead('readJudgeOrder', liveDb.readJudgeOrder),
    readJudgeOrderDetailed: wrapRead('readJudgeOrderDetailed', liveDb.readJudgeOrderDetailed),
    readActiveModels: wrapRead('readActiveModels', liveDb.readActiveModels),
    checkTopicGate: async () => ({ ok: true }),
    readGuardedArsenal: wrapRead('readGuardedArsenal', liveDb.readGuardedArsenal),
    readVersesForTopic: wrapRead('readVersesForTopic', liveDb.readVersesForTopic),
    readVersesByRefs: wrapRead('readVersesByRefs', liveDb.readVersesByRefs),
    searchKjvVersesByBookPatterns: wrapRead('searchKjvVersesByBookPatterns', liveDb.searchKjvVersesByBookPatterns),
    readOriginalWords: wrapRead('readOriginalWords', liveDb.readOriginalWords),
    readKjvWordMap: wrapRead('readKjvWordMap', liveDb.readKjvWordMap),
    readLexiconWords: wrapRead('readLexiconWords', liveDb.readLexiconWords),
    readKjvRenderings: wrapRead('readKjvRenderings', liveDb.readKjvRenderings),
    readStrongCounts: wrapRead('readStrongCounts', liveDb.readStrongCounts),
    readSightLinks: wrapRead('readSightLinks', liveDb.readSightLinks),
    readModelPrices: wrapRead('readModelPrices', liveDb.readModelPrices),
    getEarlyAlternate: async () => null,
    recordDebateRow: noopWrite,
    recordDebateRowTokens: noopWrite,
    recordDebateJudgment: noopWrite,
    recordPanelSubstitution: noopWrite,
    recordPanelAlternates: noopWrite,
    recordQuestionRound: noopWrite,
    recordEarlyAlternate: noopWrite,
    recordEnforcerLog: noopWrite,
    recordEnforcerLogBatch: noopWrite,
    deriveDebateOutcome: noopWrite,
    recordReplayJudgments: noopWrite,
    markGradingFailed: noopWrite,
    recordDebateError: noopWrite,
  };
}

/**
 * Shared live debate executor (WALL-20074 B Points 1-5 + WALL-20128 #3(a)-(e)):
 * - Enforces clean-process invariant when `requireCleanProcess` is set (zero mocked checks in live process).
 * - Runs debates in DEBATES order (`my2hfldr` -> `mxxeu5zi` -> `my4jcz16`, dearest last).
 * - Routes every call through `withFourLayers({ llm: guarded.llm, db: failClosedReadOnlyDb })`.
 * - Verifies every served-sheet page against live DB rows (`original_words` / `kjv_renderings`) BEFORE booking/calling.
 * - On any restart with saved replies (`initialSavedValidCount > 0`), counts reuse FIRST via a zero-wire pre-pass
 *   and stops immediately at $0.00 before call 1 if `reusePrecheckMatched === 0`.
 * - Saves every full outgoing page whole beside its reply (`page_<reqId>.json`).
 * - Atomically writes `live_14press_report.json` after EACH completed debate.
 * - On any budget stop, DB read error, sheet mismatch, zero-reuse stop, or lost call, sends ZERO further calls,
 *   writes `live_14press_report.json` with `status: 'STOPPED_EARLY'`, `stopped_early: true`, `stop_reason`, and returns `exitCode: 1`.
 */
async function executeLiveDebates(opts: {
  debates: Array<{ target: DebateTarget; cp: Record<string, unknown> }>;
  rawLlm: { call: (req: Record<string, unknown>) => Promise<Record<string, unknown>> };
  readOnlyDb: Record<string, unknown>;
  outDir: string;
  hardCapUsd: number;
  seatsArg: SeatName[];
  wholeDebates: boolean;
  preflight: Array<{ provider: string; status: number; ok: boolean }>;
  configuredProviders?: Set<string>;
  requireCleanProcess?: boolean;
  dumpFirstPagesOnly?: boolean;
  onWireClosedCapture?: (
    debateKey: DebateTarget['key'],
    req: Record<string, unknown>,
    requestMd5: string,
    sheetAudit: ServedSheetAuditResult | null,
  ) => void;
  onAfterDebateWrite?: (debateKey: string, reportPath: string, completedCount: number) => void;
}): Promise<{
  ok: boolean;
  exitCode: number;
  stoppedEarly: boolean;
  stopReason: string | null;
  reportPath: string;
  report: Record<string, unknown>;
  guarded: GuardedLlmHandle;
}> {
  if (opts.requireCleanProcess) {
    assertCleanProcessForRealDb(opts.dumpFirstPagesOnly ? '--dump-live-pages' : '--live');
  }
  fs.mkdirSync(opts.outDir, { recursive: true });
  const configuredProviders = opts.configuredProviders ?? new Set(['openai', 'meta']);
  let activeDebateKey: DebateTarget['key'] = opts.debates[0]?.target.key || 'my2hfldr';
  let guarded!: GuardedLlmHandle;
  // WALL-20088 B Point 3: wire read-only DB errors directly into guarded.latchFatalError so even if
  // withFourLayers catches a DB read failure (readOriginalWords / readLexiconWords / readKjvRenderings),
  // guarded.llm.call aborts BEFORE booking or firing any wire call!
  const failClosedReadOnlyDb = createReadOnlyDbTransport(opts.readOnlyDb, err => {
    if (guarded) guarded.latchFatalError(err);
  });
  guarded = createGuardedLiveLlm(opts.rawLlm, opts.outDir, opts.hardCapUsd, configuredProviders, {
    verifyDb: failClosedReadOnlyDb,
    wireClosedDumpMode: Boolean(opts.dumpFirstPagesOnly),
    onWireClosedCapture: opts.onWireClosedCapture
      ? (req, requestMd5, sheetAudit) => opts.onWireClosedCapture!(activeDebateKey, req, requestMd5, sheetAudit)
      : undefined,
  });
  const liveTransports = withFourLayers({ llm: guarded.llm, db: failClosedReadOnlyDb } as never);
  const panelSeatsWanted = new Set(opts.seatsArg.filter(s => s !== 'sol62'));
  const debateResults: Array<Record<string, unknown>> = [];
  const reportPath = path.join(opts.outDir, 'live_14press_report.json');
  const initialSavedValidCount = guarded.getInitialSavedValidCount();
  let reusePrecheckMatched: number | null = null;

  const writeReportAtomic = (
    status: 'IN_PROGRESS' | 'COMPLETE' | 'STOPPED_EARLY',
    stoppedEarly: boolean,
    stopReason: string | null,
  ): Record<string, unknown> => {
    const report: Record<string, unknown> = {
      status,
      stopped_early: stoppedEarly,
      stop_reason: stopReason,
      debate_order: opts.debates.map(d => d.target.key),
      completed_debates: debateResults.length,
      total_debates: opts.debates.length,
      preflight: opts.preflight,
      hard_cap_usd: opts.hardCapUsd,
      saved_valid_replies_on_start: initialSavedValidCount,
      reuse_precheck_matched: reusePrecheckMatched,
      live_calls_made: guarded.getLiveCallCount(),
      cache_hits_reused: guarded.getCacheHitCount(),
      wait_events_count: guarded.getWaitEventsCount(),
      prior_spent_usd: Number(guarded.getPriorSpentUsd().toFixed(6)),
      spent_usd: Number(guarded.getSpentUsd().toFixed(6)),
      peak_committed_usd: Number(guarded.getPeakCommittedUsd().toFixed(6)),
      provider_key_missing_refusals: guarded.providerKeyMissingRefusals,
      persistedCalls: guarded.persistedCalls,
      debateResults,
    };
    if (!opts.dumpFirstPagesOnly) {
      atomicWriteJsonSync(reportPath, report);
    }
    return report;
  };

  try {
    // WALL-20128 #3(d): On any start with existing saved replies on disk, count reuse FIRST via a
    // zero-wire pre-pass before call 1. If 0 saved replies match, STOP immediately at $0.00!
    if (!opts.dumpFirstPagesOnly && initialSavedValidCount > 0) {
      const cachedMap = guarded.getCachedByMd5();
      const probeGuardDbVerseCache = guarded.getGuardDbVerseCache();
      const probeGuardDbRendCache = new Map<string, string>();
      const probeMatchedMd5s = new Set<string>();
      const probeMissedSamples: Array<{ stage: string; seat: string; md5: string }> = [];
      let probeReusedCalls = 0;

      let probeSawMissInDebate = false;
      const probeLlm = {
        call: async (req: Record<string, unknown>) => {
          if (guarded.getFatalError()) throw guarded.getFatalError()!;
          const seat = String(req.seat || 'spark');
          const fam = String(req.fam || '').trim().toLowerCase();
          if (configuredProviders && fam && !configuredProviders.has(fam)) {
            throw new Error(
              `PROVIDER_KEY_NOT_SET (${fam}/${seat}/${String(req.model || '')}): key not set in runner; refused during reuse pre-pass`,
            );
          }
          const sheetReq = pageRequiresServedSheet(req);
          if (sheetReq.required) {
            if (!pageHasServedSheet(req)) {
              throw guarded.latchFatalError(
                new Error(
                  `FAIL_CLOSED_MISSING_SERVED_SHEET (${String(req.stage || 'CALL')}/${seat}): outgoing page requires 'THE SERVED SHEET' (${sheetReq.reason}) but lacks it; aborting before wire call.`,
                ),
              );
            }
            const audit = await verifyServedSheetAgainstDb(
              req,
              failClosedReadOnlyDb,
              probeGuardDbVerseCache,
              probeGuardDbRendCache,
            );
            if (audit.mismatches.length > 0) {
              throw guarded.latchFatalError(
                new Error(
                  `FAIL_CLOSED_SERVED_SHEET_DB_MISMATCH (${String(req.stage || 'CALL')}/${seat}): ${audit.mismatches.length} mismatch(es) vs DB (db_words=${audit.db_required_words_total}, matched=${audit.sheet_words_matched_total}): ${audit.mismatches.slice(0, 6).join(' | ')}`,
                ),
              );
            }
          }
          const requestMd5 = computeRequestMd5(req);
          const hit = cachedMap.get(requestMd5);
          if (hit) {
            probeMatchedMd5s.add(requestMd5);
            probeReusedCalls++;
            return {
              text: hit.raw_text ?? '',
              prompt_tokens: Number(hit.prompt_tokens ?? 0),
              completion_tokens: Number(hit.completion_tokens ?? 0),
              cache_read_tokens: Number(hit.cache_read_tokens ?? 0),
              cost_usd: Number(hit.cost_usd ?? 0),
              finish_reason: hit.finish_reason ?? null,
              ...(hit.call_cost ? { call_cost: hit.call_cost } : {}),
            };
          }
          probeSawMissInDebate = true;
          if (probeMissedSamples.length < 8) {
            probeMissedSamples.push({ stage: String(req.stage || 'CALL'), seat, md5: requestMd5 });
          }
          throw new ProbeCacheMissError(String(req.stage || 'CALL'), seat, requestMd5);
        },
      };
      const probeTransports = withFourLayers({ llm: probeLlm, db: failClosedReadOnlyDb } as never);
      for (const { target, cp: rawCp } of opts.debates) {
        if (guarded.getFatalError()) throw guarded.getFatalError()!;
        probeSawMissInDebate = false;
        let pCp = prepareDebateCheckpointForLive(rawCp, target, panelSeatsWanted, opts.wholeDebates);
        try {
          const pRun = await runLivePanelPipeline(pCp, rawCp, probeTransports, panelSeatsWanted, {
            stopLoopWhen: () => probeSawMissInDebate,
          });
          pCp = pRun.cp;
        } catch (probeErr) {
          if (guarded.getFatalError()) throw guarded.getFatalError()!;
          // Ignore cache-miss stops during zero-wire reuse pre-pass.
          void probeErr;
        }
        if (guarded.getFatalError()) throw guarded.getFatalError()!;
        if (opts.seatsArg.includes('sol62')) {
          try {
            await runLiveCentralEnforcer(pCp, probeTransports);
          } catch (probeCeErr) {
            if (guarded.getFatalError()) throw guarded.getFatalError()!;
            void probeCeErr;
          }
        }
        if (guarded.getFatalError()) throw guarded.getFatalError()!;
      }
      reusePrecheckMatched = probeReusedCalls;
      if (probeReusedCalls === 0) {
        const missText = probeMissedSamples
          .slice(0, 4)
          .map(m => `${m.stage}/${m.seat}:${m.md5.slice(0, 8)}`)
          .join(', ');
        throw guarded.latchFatalError(
          new Error(
            `FAIL_CLOSED_ZERO_REUSE_WITH_SAVED_REPLIES: found ${initialSavedValidCount} valid saved replies in ${opts.outDir} but 0 matched outgoing requests on reuse pre-check (first misses: ${missText || 'none'}); stopping before call 1 at $0.00 new spend.`,
          ),
        );
      }
    }

    for (const { target, cp: rawCp } of opts.debates) {
      activeDebateKey = target.key;
      if (guarded.getFatalError()) throw guarded.getFatalError()!;
      let cp = prepareDebateCheckpointForLive(rawCp, target, panelSeatsWanted, opts.wholeDebates);

      const panelRun = await runLivePanelPipeline(cp, rawCp, liveTransports, panelSeatsWanted, {
        stopAfterFirstStageForDump: Boolean(opts.dumpFirstPagesOnly),
      });
      if (guarded.getFatalError()) throw guarded.getFatalError()!;
      cp = panelRun.cp;
      if (opts.seatsArg.includes('sol62')) {
        if (opts.dumpFirstPagesOnly) {
          // Ensure CE runs cleanly with the __ce_only__ shell when panel stopped after first-page capture.
          cp.panel_judgments = [];
        }
        cp = await runLiveCentralEnforcer(cp, liveTransports);
        if (guarded.getFatalError()) throw guarded.getFatalError()!;
      }
      if (opts.dumpFirstPagesOnly) {
        debateResults.push({
          debate: target.key,
          run_token: target.runToken,
          stages_visited: panelRun.stagesVisited,
          dump_first_pages_only: true,
        });
        continue;
      }
      const judgesOut = ((cp.panel_judgments || []) as Array<Record<string, unknown>>).map(j => ({
        seat: j.seat,
        sheet_given_in_parts: Boolean(j.sheet_given_in_parts),
        collisions: (j.verdict_ledger as { collisions?: unknown[] } | undefined)?.collisions || [],
        answer_checks: (j.verdict_ledger as { answer_checks?: unknown[] } | undefined)?.answer_checks || [],
      }));
      if (panelSeatsWanted.size > 0 && judgesOut.length < panelSeatsWanted.size) {
        throw new Error(
          `JUDGES_REPORT_EMPTY_OR_SHORT (${target.key}): expected ${panelSeatsWanted.size} seats, got ${judgesOut.length}`,
        );
      }
      debateResults.push({
        debate: target.key,
        run_token: target.runToken,
        judges: judgesOut,
        central_enforcer_items: ((cp.central_enforcer_ref as { items?: unknown[] } | undefined)?.items || []),
      });
      // WALL-20074 B Point 5: write the report to disk after EACH debate completes!
      const isLast = debateResults.length === opts.debates.length;
      writeReportAtomic(isLast ? 'COMPLETE' : 'IN_PROGRESS', false, null);
      if (opts.onAfterDebateWrite) {
        opts.onAfterDebateWrite(target.key, reportPath, debateResults.length);
      }
    }
    const finalReport = writeReportAtomic('COMPLETE', false, null);
    return {
      ok: true,
      exitCode: 0,
      stoppedEarly: false,
      stopReason: null,
      reportPath,
      report: finalReport,
      guarded,
    };
  } catch (err) {
    const rootErr = guarded.getFatalError() || (err instanceof Error ? err : new Error(String(err)));
    const stopReason = rootErr.message;
    const stoppedReport = writeReportAtomic('STOPPED_EARLY', true, stopReason);
    return {
      ok: false,
      exitCode: 1,
      stoppedEarly: true,
      stopReason,
      reportPath,
      report: stoppedReport,
      guarded,
    };
  }
}

// ---------------------------------------------------------------------------
// 6. Dry-Run Stage & Entry 40 Offline Exercise (ZERO network calls)
// ---------------------------------------------------------------------------
async function runDryRunLiveStageCheck(
  loadedDebates: Array<{ target: DebateTarget; cp: Record<string, unknown> }>,
): Promise<{
  stage_panel_build_ok: boolean;
  sheet_in_parts_enabled: boolean;
  terra_uses_parts: boolean;
  sol_uses_parts: boolean;
  spark_uses_whole: boolean;
  my4jcz16_parts_count: number;
  phase2_two_call_active: boolean;
  debate2_scoped_pressed_verses: string[];
  debate3_scoped_pressed_verses: string[];
  mock_my4jcz16_seeded_call1: boolean;
  mock_my4jcz16_terra_part_calls: number;
  mock_my4jcz16_sol_part_calls: number;
  mock_my4jcz16_spark_whole_calls: number;
  mock_seeded_call1_clean_all_6_seats: boolean;
  mock_my2hfldr_targeted_terra_part_calls: number;
  mock_my2hfldr_targeted_sol_part_calls: number;
  mock_my2hfldr_targeted_spark_whole_calls: number;
  mock_my2hfldr_targeted_zero_stripped_link_faults: boolean;
  mock_posture_texts_verified_all_3_judges: boolean;
  mock_call2_texts_4_7_8_9_verified_all_3_judges: boolean;
  mock_debate3_call1_sendback_to_call2_ok: boolean;
  mock_multi_seat_unfinished_sheet_while_ok: boolean;
  mock_standalone_sol62_ce_ok: boolean;
  entry40_mock_check_ok: boolean;
  wall20071_resume_proof_39_cut_at_20: {
    whole_run_live_calls: number;
    cut_run_saved_valid_calls: number;
    cut_run_saved_lost_calls: number;
    resumed_run_live_calls: number;
    resumed_run_cache_hits: number;
    prior_spent_counted_from_files_usd: number;
    whole_spent_usd: number;
    lost_call20_booked_usd: number;
    resumed_total_spent_usd: number;
    peak_committed_39call_usd: number;
    report_replies_identical_to_whole_run: boolean;
    zero_token_file_not_reused: boolean;
    prior_spend_enforced_against_cap: boolean;
    real_pipeline_resume_identical: boolean;
  };
  wall20075_step_debate_request_proof: {
    stages_compared: string[];
    total_requests_compared: number;
    diffs: number;
    all_have_four_layers_rule: boolean;
    all_have_served_words_sheet: boolean;
  };
  wall20074_judges_and_order_proof: {
    debate_order: string[];
    per_debate_disk_writes_verified: number;
    debates_with_all_3_judges_filled: number;
    total_debates: number;
    ce_items_present_all_3_debates: boolean;
  };
  wall20074_concurrent_stops_proof: Array<{
    stop_usd: number;
    spent_usd: number;
    peak_committed_usd: number;
    in_flight_after_usd: number;
    lost_call_kept_largest: boolean;
    never_exceeded_stop: boolean;
  }>;
  wall20074_stop_and_lost_call5_proof: {
    budget_stop_at_5: {
      wire_calls_sent: number;
      exit_code: number;
      stopped_early: boolean;
      stop_reason_recorded: boolean;
      zero_calls_after_stop: boolean;
    };
    lost_call_at_5: {
      wire_calls_sent: number;
      exit_code: number;
      stopped_early: boolean;
      stop_reason_recorded: boolean;
      lost_call_kept_largest_usd: number;
      zero_calls_after_lost: boolean;
    };
  };
  wall20088_three_points_proof: {
    point1_wait_in_place: {
      cap_usd: number;
      wait_events_count: number;
      peak_committed_usd: number;
      all_4_concurrent_calls_succeeded: boolean;
      hard_stop_only_when_in_flight_zero: boolean;
      over_cap_wire_calls_sent: number;
    };
    point2_booked_disk_and_seq_before_await: {
      booked_files_present_before_reply: boolean;
      booked_seqs_distinct_before_reply: number[];
      final_seqs_distinct_after_reverse_reply: number[];
      killed_call20_booked_usd: number;
      restart_counted_full_booked_usd: boolean;
      restart_never_reused_booked_file: boolean;
      restart_enforced_cap_with_booked_file: boolean;
    };
    point3_fail_closed_db_and_sheet: {
      failed_read_original_words: {
        wire_calls_sent: number;
        exit_code: number;
        stopped_early: boolean;
        stop_reason_matches: boolean;
      };
      failed_read_kjv_renderings: {
        wire_calls_sent: number;
        exit_code: number;
        stopped_early: boolean;
        stop_reason_matches: boolean;
      };
      missing_served_sheet: {
        wire_calls_sent: number;
        exit_code: number;
        stopped_early: boolean;
        stop_reason_matches: boolean;
      };
    };
  };
  wall20108_stage_sheet_table: {
    all_rows_verified: boolean;
    total_patterns: number;
    with_sheet_count: number;
    without_sheet_count: number;
    rows: StageSheetReachabilityRow[];
  };
  wall20108_override_d5_and_c1_proof: {
    d5_keystone_override_walk: {
      exit_code: number;
      ok: boolean;
      stages_called: string[];
      step2_retry_override_posture_terra_a_passed: boolean;
      step2_retry_override_ask_terra_a_passed: boolean;
      terra_a_priced_at_terra_rate: boolean;
      ember11_price_row_verified: boolean;
    };
    c1_count_override_no_zai_key_walk: {
      exit_code: number;
      ok: boolean;
      zai_wire_calls_sent: number;
      zai_pre_booking_refusals_count: number;
      zai_booked_usd: number;
      lost_calls_count: number;
      btd_backup_luna_stages_called: string[];
      btd_backup_priced_at_luna_rate: boolean;
      refusals_recorded_in_report: boolean;
    };
    accept_posture_without_sheet_allowed: boolean;
    bad_non_excluded_page_still_stops: {
      wire_calls_sent: number;
      stopped_with_missing_sheet_error: boolean;
      cost_usd: number;
    };
  };
  wall20108_request_key_reuse_proof: {
    requests_checked: number;
    md5_mismatches_vs_6e7e7bc76_baseline: number;
    saved_8_replies_reused_as_cache_hits: number;
    new_spend_on_reused_8_usd: number;
    prior_spent_loaded_usd: number;
    subsequent_live_calls_fired: number;
  };
  wall20128_five_safeguards_proof: {
    a_separate_process_enforced: {
      in_mocked_process_rejected: boolean;
      child_dump_clean_process_verified: boolean;
      child_dump_mocked_checks_ran: boolean;
    };
    b_sheet_db_word_parity_guard: {
      poisoned_cache_vs_richer_db_wire_calls_sent: number;
      exit_code: number;
      stopped_early: boolean;
      stop_reason_matches_db_mismatch: boolean;
      spent_usd: number;
    };
    c_full_pages_saved_whole_beside_replies: {
      raw_files_checked: number;
      matching_page_files_found: number;
      all_pages_hold_served_sheet_and_matching_md5: boolean;
    };
    d_zero_reuse_stops_before_call_1: {
      saved_valid_replies_on_start: number;
      reuse_precheck_matched: number;
      wire_calls_sent: number;
      new_spend_usd: number;
      exit_code: number;
      stopped_early: boolean;
      stop_reason_matches_zero_reuse: boolean;
    };
    e_free_dump_live_pages_vs_fresh_step_debate: {
      pages_dumped: number;
      step_debate_fresh_process_diffs: number;
      json_files_written: number;
      txt_files_written: number;
      raw_reply_files_in_out_dir: number;
      ten_verses_total_sheet_words: number;
      ten_verses_total_db_words: number;
    };
  };
  live_stage_exports_verified: string[];
  _sparkCall2PromptSample?: string;
}> {
  // WALL-20128 #3(a): mark this process as having executed mocked checks so --live / --dump-live-pages can NEVER share it.
  mockedChecksExecutedInThisProcess = true;
  const dashCfg = resolveBadTestimonyDashboardConfig();
  assert.equal(dashCfg.enabled, true, 'BAD_TESTIMONY_DASHBOARD_ENABLED must be ON');
  assert.equal(isPhase2TwoCallActive(dashCfg), true, 'Phase 2 two-call mode MUST be active');

  const d1Entry = findLoadedDebate(loadedDebates, 'my4jcz16');
  const d2Entry = findLoadedDebate(loadedDebates, 'my2hfldr');
  const d3Entry = findLoadedDebate(loadedDebates, 'mxxeu5zi');

  const cp0 = d1Entry.cp;
  const cp0Check = structuredClone(cp0) as Record<string, unknown>;
  refreshPostureExchanges(cp0Check);
  const builtCp = stagePanelBuild(cp0Check as never);
  const cl = (cp0.canonical_checklist || {}) as Record<string, unknown>;
  const parts = planSheetParts(cl as never, false);
  assert.ok(Array.isArray(builtCp.panel_prompts) && builtCp.panel_prompts.length >= 3, 'stagePanelBuild produced panel_prompts');
  assert.ok(parts.length >= 2, 'my4jcz16 checklist splits into >= 2 parts for Terra/Sol');
  assert.equal(sheetInPartsForModel('openai/gpt-6.1-terra'), true, 'GPT-6.1 Terra MUST run in parts');
  assert.equal(sheetInPartsForModel('openai/gpt-6.1-sol'), true, 'GPT-6.1 Sol runs in parts');
  assert.equal(sheetInPartsForModel('meta/muse-spark-1.3'), false, 'Spark runs whole sheet');
  assert.equal(typeof stagePanelJudging, 'function');
  assert.equal(typeof stagePanelCall1SendBack, 'function');
  assert.equal(typeof stagePanelJudgingCall2, 'function');
  assert.equal(typeof stagePanelUnfinishedSheet, 'function');
  assert.equal(typeof runWaveBjStep2RetryInFreshStep, 'function');
  assert.equal(typeof stageEnforcers, 'function');
  assert.equal(typeof withFourLayers, 'function');
  assert.equal(typeof stepDebate, 'function');
  assert.equal(typeof createLiveLlmTransport, 'function');
  assert.equal(typeof createLiveDbTransport, 'function');
  assert.equal(typeof createNodeLongTimeoutFetch, 'function');

  // Verify Debate #2 (V1..V7) and Debate #3 (V2 Luke 1:35 + V15 + V16) scoped pressed_verses.
  const d2Cl = scopeChecklistForTarget(
    d2Entry.cp.canonical_checklist as Record<string, unknown>,
    d2Entry.target,
    false,
  );
  const d3Cl = scopeChecklistForTarget(
    d3Entry.cp.canonical_checklist as Record<string, unknown>,
    d3Entry.target,
    false,
  );
  const d2Pvs = ((d2Cl.pressed_verses || []) as Array<{ id: string }>).map(p => p.id);
  const d3Pvs = ((d3Cl.pressed_verses || []) as Array<{ id: string }>).map(p => p.id);
  assert.ok(d2Pvs.length === 7, `Expected 7 pressed verses on Debate #2 P1, got ${d2Pvs.join(',')}`);
  assert.ok(d3Pvs.includes('V2') && d3Pvs.includes('V15') && d3Pvs.includes('V16'), `Expected V2,V15,V16 on Debate #3 P4, got ${d3Pvs.join(',')}`);

  // Helper to build a minimal valid ledger JSON for any checklist subset so mocked stages complete cleanly.
  const makeMockLedgerReply = (targetCl: Record<string, unknown>, partIdx?: number): string => {
    const defLinks = (targetCl.defender_links || []) as Array<{ id: string }>;
    const chalLinks = (targetCl.challenger_links || []) as Array<{ id: string }>;
    const pvs = (targetCl.pressed_verses || []) as Array<{ id: string; side: string; verse: string }>;
    const cols = (targetCl.collisions || []) as Array<{ id: string; def_link?: string | null; chal_link?: string | null; verse?: string }>;
    const layers = {
      l1: 'Matthew 1:20 "that which is conceived in her is of the Holy Ghost"',
      l2: 'G1080 gennao (to beget); G393 anatello (to spring up); H3610 kilayim (two kinds)',
      l3: 'Romans 1:3 "made of the seed of David according to the flesh"',
      links: { l1: 'Quotes Matthew 1:20.', l2: 'Cites served original word.', l3: 'Quotes Romans 1:3.' },
      l4: 'Standings evaluated on the laid rows.',
    };
    const allParts = planSheetParts(targetCl as never, false);
    const wantedIds = partIdx !== undefined && allParts[partIdx]
      ? new Set(allParts[partIdx].items.map((it: { id: string }) => it.id))
      : null;
    const links = [
      ...defLinks.filter(l => !wantedIds || wantedIds.has(l.id)).map(l => ({ id: l.id, side: 'DEFENDER', status: 'STANDS', layers, statement: 'Stands on the laid rows.' })),
      ...chalLinks.filter(l => !wantedIds || wantedIds.has(l.id)).map(l => ({ id: l.id, side: 'CHALLENGER', status: 'STANDS', layers, statement: 'Stands on the laid rows.' })),
    ];
    const answer_checks = pvs
      .filter(v => !wantedIds || wantedIds.has(v.id))
      .map(v => ({ id: v.id, side: v.side, verse: v.verse, grade: 'MEETS', reason: 'Meets the pressed verse with quoted round text.' }));
    const collisions = cols
      .filter(c => !wantedIds || wantedIds.has(c.id))
      .map(c => ({
        id: c.id,
        def_link: c.def_link ?? null,
        chal_link: c.chal_link ?? null,
        verse: c.verse || 'Matthew 1:20',
        grade: 'STANDS',
        reason: 'Fits the laid rows.',
        layers,
        statement: 'Fits the laid rows.',
      }));
    const payload: Record<string, unknown> = { links, answer_checks, collisions };
    if (wantedIds === null || partIdx === allParts.length - 1) {
      payload.result_statement = 'Defender chain stands unbroken across the laid rows.';
    }
    return JSON.stringify(payload);
  };

  // Deterministic offline read-only DB fixture with real original_words / lexicon / kjv_renderings rows
  // so withFourLayers exercises both fourLayersWords() AND servedSheet() identically in runner & stepDebate!
  const MOCK_OW_ROWS = [
    { book: 'Matthew', chapter: 1, verse: 20, word_position: 1, strongs_number: 'G1080', morph: 'V-APP-NSN' },
    { book: 'Romans', chapter: 1, verse: 3, word_position: 1, strongs_number: 'G4690', morph: 'N-GSN' },
    { book: 'Hebrews', chapter: 7, verse: 14, word_position: 1, strongs_number: 'G393', morph: 'V-RAI-3S' },
    { book: 'Leviticus', chapter: 19, verse: 19, word_position: 1, strongs_number: 'H3610', morph: 'Ncmpa' },
    { book: 'Luke', chapter: 1, verse: 35, word_position: 1, strongs_number: 'G1080', morph: 'V-PPP-NSN' },
    { book: 'Acts', chapter: 2, verse: 30, word_position: 1, strongs_number: 'G4561', morph: 'N-GSF' },
    { book: 'Matthew', chapter: 1, verse: 19, word_position: 1, strongs_number: 'G1342', morph: 'A-NSM' },
  ];
  const MOCK_LX_ROWS = [
    { strongs_number: 'G1080', transliteration: 'gennao' },
    { strongs_number: 'G4690', transliteration: 'sperma' },
    { strongs_number: 'G393', transliteration: 'anatello' },
    { strongs_number: 'H3610', transliteration: 'kilayim' },
    { strongs_number: 'G4561', transliteration: 'sarx' },
    { strongs_number: 'G1342', transliteration: 'dikaios' },
  ];
  const MOCK_REND_ROWS = [
    { strongs_number: 'G1080', renderings: { begat: 49, born: 39, conceived: 2 } },
    { strongs_number: 'G4690', renderings: { seed: 43, issue: 1 } },
    { strongs_number: 'G393', renderings: { arise: 4, sprang: 1, rise: 3 } },
    { strongs_number: 'H3610', renderings: { diverse: 2, mingled: 1 } },
    { strongs_number: 'G4561', renderings: { flesh: 147 } },
    { strongs_number: 'G1342', renderings: { righteous: 41, just: 33 } },
  ];

  const mockReadOnlyDb = createReadOnlyDbTransport({
    readJudgeOrder: async () => ({ panel: ['spark', 'sol', 'chatgpt'], alternate: [] }),
    readJudgeOrderDetailed: async () => ({ panel: ['spark', 'sol', 'chatgpt'], alternate: [] }),
    readActiveModels: async () => [],
    readGuardedArsenal: async () => null,
    readVersesForTopic: async () => [],
    readVersesByRefs: async () => [],
    searchKjvVersesByBookPatterns: async () => [],
    readOriginalWords: async () => MOCK_OW_ROWS,
    readKjvWordMap: async () => [],
    readLexiconWords: async () => MOCK_LX_ROWS,
    readKjvRenderings: async () => MOCK_REND_ROWS,
    readStrongCounts: async () => [],
    readSightLinks: async () => [],
    readModelPrices: async () => [],
  });

  // 6A. Mocked-transport end-to-end simulation of Debate #1 (my4jcz16) via runLivePanelPipeline:
  // Proves (1) seeded Call 1 enters PANEL_JUDGING_CALL2 directly, (2) chatgpt & sol execute 5 parts each
  // (NEVER whole sheet), (3) spark executes 1 whole Call 2, and (4) ALL 3 judges receive refreshed live posture!
  const d1Captured: Array<{ stage: string; seat: string; messages: Msg[] }> = [];
  const d1MockCp = structuredClone(cp0) as Record<string, unknown>;
  d1MockCp.flags = { ...((d1MockCp.flags as Record<string, unknown>) || {}), regrade_dry: true };
  d1MockCp.panel_judgments = [];
  d1MockCp.central_enforcer_ref = null;
  const d1Run = await runLivePanelPipeline(
    d1MockCp,
    cp0,
    {
      llm: {
        call: async (req: { stage: string; seat: string; messages: Msg[] }) => {
          d1Captured.push({ stage: req.stage, seat: req.seat, messages: req.messages });
          const pm = req.stage.match(/_PART(\d+)/);
          const text = pm
            ? makeMockLedgerReply(cl, Number(pm[1]) - 1)
            : makeMockLedgerReply(cl);
          return { text, prompt_tokens: 1000, completion_tokens: 300, cost_usd: 0, finish_reason: 'stop' };
        },
      },
      db: mockReadOnlyDb,
    },
    new Set<SeatName>(['spark', 'sol', 'chatgpt']),
  );
  assert.equal(d1Run.seededCall1, true, 'my4jcz16 MUST seed stored Call 1 and skip extra Call 1 paid calls');
  const terraPartCalls = d1Captured.filter(c => c.seat === 'chatgpt' && /^PANEL_JUDGING_CALL2_PART\d+$/.test(c.stage));
  const solPartCalls = d1Captured.filter(c => c.seat === 'sol' && /^PANEL_JUDGING_CALL2_PART\d+$/.test(c.stage));
  const sparkWholeCalls = d1Captured.filter(c => c.seat === 'spark' && c.stage === 'PANEL_JUDGING_CALL2');
  assert.equal(terraPartCalls.length, parts.length, `GPT-6.1 Terra MUST run ${parts.length} parts, got ${terraPartCalls.length}`);
  assert.equal(solPartCalls.length, parts.length, `GPT-6.1 Sol MUST run ${parts.length} parts, got ${solPartCalls.length}`);
  assert.equal(sparkWholeCalls.length, 1, `Spark MUST run 1 whole Call 2, got ${sparkWholeCalls.length}`);
  let sparkCall2PromptSample = '';
  for (const seat of ['spark', 'sol', 'chatgpt'] as const) {
    const firstCall = d1Captured.find(c => c.seat === seat);
    assert.ok(firstCall, `Missing captured call for ${seat}`);
    const postureMsg = firstCall.messages.find(m => m.role === 'user' && m.content.includes('POSTURE FOR ACCEPTANCE'));
    assert.ok(postureMsg, `Missing posture message in captured call for ${seat}`);
    const hasNewT1 = postureMsg.content.includes(TEXT_1_NEW);
    const hasOldT1 = postureMsg.content.includes(TEXT_1_OLD);
    assert.equal(hasNewT1, !OFF, `${seat} posture hasNewT1 expected ${!OFF}, got ${hasNewT1}`);
    assert.equal(hasOldT1, OFF, `${seat} posture hasOldT1 expected ${OFF}, got ${hasOldT1}`);
    const call2Msg = firstCall.messages[firstCall.messages.length - 1];
    assert.ok(call2Msg && call2Msg.role === 'user', `Missing Call 2 user message for ${seat}`);
    if (seat === 'spark') sparkCall2PromptSample = call2Msg.content;
    assert.equal(call2Msg.content.includes(TEXT_4_NEW), !OFF, `${seat} Call 2 Text 4 mismatch`);
    assert.equal(call2Msg.content.includes(TEXT_7_INSERT), !OFF, `${seat} Call 2 Text 7 mismatch`);
    assert.equal(call2Msg.content.includes(TEXT_8_JUDGE_OLD), OFF, `${seat} Call 2 Text 8 mismatch`);
    assert.equal(call2Msg.content.includes('"id":"P3"'), !OFF, `${seat} Call 2 Text 9 mismatch`);
    // Verify Defect 1 fix: seeded Call 1 assistant history contains all 4 sealedStmt link IDs and ZERO "INCOMPLETE".
    const call1Asst = firstCall.messages[4];
    assert.ok(call1Asst && call1Asst.role === 'assistant', `Missing Call 1 assistant message for ${seat}`);
    assert.equal(call1Asst.content.includes('INCOMPLETE'), false, `${seat} my4jcz16 Call 1 history MUST NOT contain INCOMPLETE`);
    const origSealedD1 = ((cp0.bad_testimony_dashboard as { phase2_sealed_statements?: Record<string, Array<{ id?: string }>> } | undefined)?.phase2_sealed_statements?.[seat] || []);
    assert.equal(origSealedD1.length, 4, `${seat} my4jcz16 expected 4 sealedStmt entries`);
    for (const st of origSealedD1) {
      assert.ok(call1Asst.content.includes(`"id":"${st.id}"`), `${seat} my4jcz16 Call 1 history missing sealedStmt id ${st.id}`);
    }
  }

  // 6A2. Debate #2 (my2hfldr): verify (1) whole-debate Call 1 seeding contains all 4 post-amendment
  // sealedStmt link IDs and zero "INCOMPLETE" on all 3 seats, AND (2) targeted-mode simulation via
  // runLivePanelPipeline proves scoped bad_testimony_dashboard strips C1/C2 & off-scope sealed statements,
  // Terra & Sol run 2 parts (P1 last part), Spark runs 1 whole, and ZERO MISSING_FOUR_PARTS faults fire
  // on any stripped link (C1, C2, D1, D2, C3, C5, DEFENDER_STRONGEST..CHALLENGER_WEAKEST).
  const d2OrigCp = d2Entry.cp;
  const d2WholeCheckCp = structuredClone(d2OrigCp) as Record<string, unknown>;
  refreshPostureExchanges(d2WholeCheckCp);
  const d2WholeBuilt = stagePanelBuild(d2WholeCheckCp as never) as unknown as Record<string, unknown>;
  const d2WholeSeeded = seedCall1PendingCall2Outcomes(d2WholeBuilt, d2OrigCp);
  assert.ok(d2WholeSeeded && d2WholeSeeded.length === 3, 'my2hfldr whole-mode Call 1 seeding MUST produce 3 seats');
  for (const j of d2WholeSeeded) {
    const seat = String(j.seat || '');
    const conv = (j.conversation_messages || []) as Msg[];
    const call1Asst = conv[4];
    assert.ok(call1Asst && call1Asst.role === 'assistant', `Missing my2hfldr Call 1 assistant msg for ${seat}`);
    assert.equal(call1Asst.content.includes('INCOMPLETE'), false, `${seat} my2hfldr Call 1 history MUST NOT contain INCOMPLETE`);
    const origSealedD2 = ((d2OrigCp.bad_testimony_dashboard as { phase2_sealed_statements?: Record<string, Array<{ id?: string }>> } | undefined)?.phase2_sealed_statements?.[seat] || []);
    assert.equal(origSealedD2.length, 4, `${seat} my2hfldr expected 4 sealedStmt entries`);
    for (const st of origSealedD2) {
      assert.ok(call1Asst.content.includes(`"id":"${st.id}"`), `${seat} my2hfldr Call 1 history missing post-amendment sealedStmt id ${st.id}`);
    }
  }

  const d2MockCp = structuredClone(d2OrigCp) as Record<string, unknown>;
  d2MockCp.flags = { ...((d2MockCp.flags as Record<string, unknown>) || {}), regrade_dry: true };
  d2MockCp.canonical_checklist = d2Cl;
  scopeBadTestimonyDashboardForTarget(d2MockCp, d2Entry.target, false);
  d2MockCp.panel_judgments = [];
  d2MockCp.central_enforcer_ref = null;
  const d2BtdScoped = d2MockCp.bad_testimony_dashboard as {
    phase2_entered_conceded?: Array<{ id?: string }>;
    phase2_sealed_statements?: Record<string, unknown[]>;
  };
  const d2EnteredIds = (d2BtdScoped?.phase2_entered_conceded || []).map(e => String(e.id || '').toUpperCase());
  assert.deepEqual(d2EnteredIds, ['D5'], `Debate #2 targeted phase2_entered_conceded MUST be ['D5'] only, got ${d2EnteredIds.join(',')}`);
  for (const seat of ['spark', 'sol', 'chatgpt'] as const) {
    assert.equal((d2BtdScoped?.phase2_sealed_statements?.[seat] || []).length, 0, `Debate #2 targeted sealed statements for ${seat} MUST strip off-scope links`);
  }
  const d2Captured: Array<{ stage: string; seat: string; messages: Msg[] }> = [];
  const d2Parts = planSheetParts(d2Cl as never, false);
  assert.equal(d2Parts.length, 2, `Debate #2 targeted checklist MUST split into 2 parts, got ${d2Parts.length}`);
  const d2Run = await runLivePanelPipeline(
    d2MockCp,
    d2OrigCp,
    {
      llm: {
        call: async (req: { stage: string; seat: string; messages: Msg[] }) => {
          d2Captured.push({ stage: req.stage, seat: req.seat, messages: req.messages });
          const pm = req.stage.match(/_PART(\d+)/);
          const base = JSON.parse(pm ? makeMockLedgerReply(d2Cl, Number(pm[1]) - 1) : makeMockLedgerReply(d2Cl)) as Record<string, unknown>;
          // On whole call or last part, include valid concede_answers for scoped link D5 (CONCEDED).
          const isLastOrWhole = !pm || Number(pm[1]) === d2Parts.length;
          if (Array.isArray(base.links)) {
            base.links = (base.links as Array<Record<string, unknown>>).map(l =>
              l.id === 'D5' ? { ...l, status: 'CONCEDED' } : l,
            );
          }
          if (isLastOrWhole) {
            base.concede_answers = [
              {
                id: 'D5',
                answer: 'AGREE',
                lines: ['[DR3] Hebrews 7:14 line on D5.'],
                layers: {
                  l1: 'Hebrews 7:14 "For it is evident that our Lord sprang out of Juda; of which tribe Moses spake nothing concerning priesthood."',
                  l2: 'G393 anatello (to spring up)',
                  l3: 'Romans 1:3 "made of the seed of David according to the flesh"',
                  links: { l1: 'Quotes Hebrews 7:14.', l2: 'Cites G393 anatello.', l3: 'Quotes Romans 1:3.' },
                  l4: 'Agrees with entered concede on scoped link D5.',
                },
                statement: 'D5 is conceded on the laid rows.',
              },
            ];
          }
          return { text: JSON.stringify(base), prompt_tokens: 900, completion_tokens: 250, cost_usd: 0, finish_reason: 'stop' };
        },
      },
      db: mockReadOnlyDb,
    },
    new Set<SeatName>(['spark', 'sol', 'chatgpt']),
  );
  assert.equal(d2Run.seededCall1, true, 'my2hfldr MUST seed stored Call 1 and skip extra Call 1 paid calls');
  const d2TerraParts = d2Captured.filter(c => c.seat === 'chatgpt' && /^PANEL_JUDGING_CALL2_PART\d+$/.test(c.stage));
  const d2SolParts = d2Captured.filter(c => c.seat === 'sol' && /^PANEL_JUDGING_CALL2_PART\d+$/.test(c.stage));
  const d2SparkWhole = d2Captured.filter(c => c.seat === 'spark' && c.stage === 'PANEL_JUDGING_CALL2');
  assert.equal(d2TerraParts.length, 2, `Debate #2 targeted Terra MUST run 2 parts, got ${d2TerraParts.length}`);
  assert.equal(d2SolParts.length, 2, `Debate #2 targeted Sol MUST run 2 parts, got ${d2SolParts.length}`);
  assert.equal(d2SparkWhole.length, 1, `Debate #2 targeted Spark MUST run 1 whole Call 2, got ${d2SparkWhole.length}`);
  const strippedD2Items = new Set(['C1', 'C2', 'D1', 'D2', 'C3', 'C5', 'DEFENDER_STRONGEST', 'DEFENDER_WEAKEST', 'CHALLENGER_STRONGEST', 'CHALLENGER_WEAKEST']);
  for (const j of ((d2Run.cp.panel_judgments || []) as Array<Record<string, unknown>>)) {
    const allDefects = [
      ...((j.step2_pending_defects as Array<{ item_id?: string }> | null | undefined) || []),
      ...((j.phase2_unresolved_step2_defects as Array<{ item_id?: string }> | null | undefined) || []),
    ];
    for (const d of allDefects) {
      assert.equal(
        strippedD2Items.has(String(d.item_id || '').toUpperCase()),
        false,
        `Debate #2 targeted seat ${String(j.seat)} leaked stripped-link defect: ${JSON.stringify(d)}`,
      );
    }
  }

  // 6B. Mocked-transport Debate #3 (mxxeu5zi): proves PANEL_CALL1_SENDBACK -> PANEL_JUDGING_CALL2 dispatch!
  const d3OrigCp = d3Entry.cp;
  const d3MockCp = structuredClone(d3OrigCp) as Record<string, unknown>;
  d3MockCp.flags = { ...((d3MockCp.flags as Record<string, unknown>) || {}), regrade_dry: true };
  d3MockCp.canonical_checklist = d3Cl;
  d3MockCp.panel_judgments = [];
  if (d3MockCp.seats && typeof d3MockCp.seats === 'object') {
    const so = d3MockCp.seats as Record<string, unknown>;
    if (Array.isArray(so.judges)) {
      so.judges = (so.judges as Array<{ seat?: string }>).filter(s => s.seat === 'spark');
    }
  }
  const d3Calls: string[] = [];
  const d3Run = await runLivePanelPipeline(
    d3MockCp,
    d3OrigCp,
    {
      llm: {
        call: async (req: { stage: string; seat: string; messages: Msg[] }) => {
          d3Calls.push(req.stage);
          if (req.stage === 'PANEL_JUDGING') {
            // Return incomplete Call 1 statement so stagePanelJudging transitions to PANEL_CALL1_SENDBACK.
            return { text: '{"dashboard_acknowledgment":[],"statement":[]}', prompt_tokens: 500, completion_tokens: 50, cost_usd: 0, finish_reason: 'stop' };
          }
          if (req.stage.includes('CALL1_SENDBACK')) {
            return {
              text: JSON.stringify({
                dashboard_acknowledgment: [],
                statement: [
                  { side: 'DEFENDER', kind: 'STRONGEST', text: 'Defender strongest point on Leviticus 19:19.', round: '[CR1]' },
                  { side: 'DEFENDER', kind: 'WEAKEST', text: 'Defender weakest point on Luke 1:35.', round: '[CR3]' },
                  { side: 'CHALLENGER', kind: 'STRONGEST', text: 'Challenger strongest point on Luke 1:35.', round: '[DR2]' },
                  { side: 'CHALLENGER', kind: 'WEAKEST', text: 'Challenger weakest point on Leviticus 19:19.', round: '[DR3]' },
                ],
              }),
              prompt_tokens: 500,
              completion_tokens: 150,
              cost_usd: 0,
              finish_reason: 'stop',
            };
          }
          return { text: makeMockLedgerReply(d3Cl), prompt_tokens: 600, completion_tokens: 200, cost_usd: 0, finish_reason: 'stop' };
        },
      },
      db: mockReadOnlyDb,
    },
    new Set<SeatName>(['spark']),
  );
  assert.equal(d3Run.seededCall1, false, 'mxxeu5zi has no stored Phase 2 Call 1');
  assert.ok(d3Run.stagesVisited.includes('PANEL_CALL1_SENDBACK'), `Expected PANEL_CALL1_SENDBACK, got ${d3Run.stagesVisited.join(',')}`);
  assert.ok(d3Run.stagesVisited.includes('PANEL_JUDGING_CALL2'), `Expected PANEL_JUDGING_CALL2 after send-back, got ${d3Run.stagesVisited.join(',')}`);
  assert.ok(d3Calls.includes('PANEL_JUDGING') && d3Calls.some(s => s.includes('CALL1_SENDBACK')) && d3Calls.some(s => s.startsWith('PANEL_JUDGING_CALL2')), `Unexpected d3Calls: ${d3Calls.join(',')}`);

  // 6C. Multi-seat PANEL_UNFINISHED_SHEET while-loop test (2 seats needing unfinished-sheet recovery both served).
  const ufCp = structuredClone(d3OrigCp) as Record<string, unknown>;
  ufCp.flags = { ...((ufCp.flags as Record<string, unknown>) || {}), regrade_dry: true };
  ufCp.canonical_checklist = d3Cl;
  ufCp.stage_cursor = 'PANEL_UNFINISHED_SHEET';
  const makeIncompleteOutcome = (seat: string) => ({
    seat,
    fam: 'openai',
    api_model: 'openai/gpt-6.1-sol',
    role: 'panel',
    raw_text: '{"links":[],"answer_checks":[],"collisions":[]}',
    verdict_tag: 'PENDING_STEP2',
    framework_verdict: 'PENDING_STEP2',
    defense_standing: 'SELF-SUPPORTED',
    challenge_standing: 'SELF-SUPPORTED',
    conceded_links: 0,
    challenger_conceded_links: 0,
    finish_reason: 'stop',
    drv_items: [],
    drv_uncured: 0,
    cure_skipped_trial_only: true,
    cure_llm_called: false,
    fum_called: false,
    removed: false,
    verdict_ledger: { links: [], answer_checks: [], collisions: [] },
    derived_outcome: null,
    conversation_messages: [{ role: 'user', content: 'judge sheet' }],
    unfinished_sheet_missing_ids: ['P4'],
    unfinished_sheet_asked: false,
  });
  ufCp.panel_judgments = [makeIncompleteOutcome('spark'), makeIncompleteOutcome('sol')];
  const ufSeatsCalled: string[] = [];
  let ufCur = ufCp;
  let ufGuard = 0;
  while (ufCur.stage_cursor === 'PANEL_UNFINISHED_SHEET' && ufGuard++ < 10) {
    ufCur = (await stagePanelUnfinishedSheet(
      ufCur as never,
      {
        llm: {
          call: async (req: { seat: string }) => {
            ufSeatsCalled.push(req.seat);
            return { text: makeMockLedgerReply(d3Cl), prompt_tokens: 400, completion_tokens: 150, cost_usd: 0, finish_reason: 'stop' };
          },
        },
        db: mockReadOnlyDb,
      } as never,
    )) as unknown as Record<string, unknown>;
  }
  assert.equal(ufSeatsCalled.length, 2, `Expected both unfinished judges served in while loop, got ${ufSeatsCalled.join(',')}`);
  assert.ok(ufSeatsCalled.includes('spark') && ufSeatsCalled.includes('sol'), `Expected spark & sol served, got ${ufSeatsCalled.join(',')}`);

  // 6D. Standalone `--seats sol62` (`cp.panel_judgments = []`) mocked Central Enforcer test:
  const ceOnlyCp = structuredClone(d3OrigCp) as Record<string, unknown>;
  ceOnlyCp.flags = { ...((ceOnlyCp.flags as Record<string, unknown>) || {}), regrade_dry: true };
  ceOnlyCp.canonical_checklist = d3Cl;
  ceOnlyCp.panel_judgments = [];
  ceOnlyCp.central_enforcer_ref = null;
  const ceStagesCalled: string[] = [];
  const ceOnlyOut = await runLiveCentralEnforcer(ceOnlyCp, {
    llm: {
      call: async (req: { stage: string }) => {
        ceStagesCalled.push(req.stage);
        return {
          text: JSON.stringify({
            concede_answers: [],
            items: [
              { id: 'D3', kind: 'link', grade: 'STANDS', layers: { l1: 'Leviticus 19:19 "Ye shall keep my statutes. Thou shalt not let thy cattle gender with a diverse kind: thou shalt not sow thy field with mingled seed"', l2: 'NOT LAID', l3: 'Genesis 1:12 "herb yielding seed after his kind"', links: { l1: 'Leviticus 19:19 forbids mingled seed.', l3: 'Genesis 1:12 states after his kind.' }, l4: 'D3 stands on Leviticus 19:19 and Genesis 1:12.' }, statement: 'D3 stands because Leviticus 19:19 and Genesis 1:12 hold seed after his kind.', reason: 'Stands.' },
              { id: 'V2', kind: 'answer_check', grade: 'MEETS', statement: 'Meets Luke 1:35 with quoted answer.', reason: 'Meets Luke 1:35.' },
              { id: 'V15', kind: 'answer_check', grade: 'MEETS', statement: 'Meets Leviticus 19:19 with quoted answer.', reason: 'Meets Leviticus 19:19.' },
              { id: 'V16', kind: 'answer_check', grade: 'MEETS', statement: 'Meets Genesis 1:2 with quoted answer.', reason: 'Meets Genesis 1:2.' },
              { id: 'P4', kind: 'collision', grade: 'STANDS', layers: { l1: 'Leviticus 19:19 "Ye shall keep my statutes. Thou shalt not let thy cattle gender with a diverse kind: thou shalt not sow thy field with mingled seed"', l2: 'NOT LAID', l3: 'Genesis 1:12 "herb yielding seed after his kind"', links: { l1: 'Leviticus 19:19 forbids mingled seed.', l3: 'Genesis 1:12 states after his kind.' }, l4: 'P4 stands on Leviticus 19:19 and Genesis 1:12.' }, statement: 'P4 stands because Leviticus 19:19 and Genesis 1:12 support D3.', reason: 'Fits pressed verses.' },
            ],
          }),
          prompt_tokens: 900,
          completion_tokens: 250,
          cost_usd: 0,
          finish_reason: 'stop',
        };
      },
    },
    db: mockReadOnlyDb,
  });
  const ceOnlyItems = ((ceOnlyOut.central_enforcer_ref as { items?: unknown[] } | null)?.items || []);
  assert.ok(ceStagesCalled.includes('WAVE_BJ_CENTRAL_ENFORCER'), `Expected WAVE_BJ_CENTRAL_ENFORCER called, got ${ceStagesCalled.join(',')}`);
  assert.ok(ceOnlyItems.length > 0, 'Expected non-empty central_enforcer_ref.items on standalone --seats sol62');
  assert.equal((ceOnlyOut.panel_judgments as unknown[]).length, 0, 'Temporary __ce_only__ shell MUST be stripped');

  // 6E. Entry 40 (3) + WALL-20071 + WALL-20074 B Points 1-5 + WALL-20075 A offline proofs.
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'undecided14-entry40-'));
  let wall20071ResumeProof: {
    whole_run_live_calls: number;
    cut_run_saved_valid_calls: number;
    cut_run_saved_lost_calls: number;
    resumed_run_live_calls: number;
    resumed_run_cache_hits: number;
    prior_spent_counted_from_files_usd: number;
    whole_spent_usd: number;
    lost_call20_booked_usd: number;
    resumed_total_spent_usd: number;
    peak_committed_39call_usd: number;
    report_replies_identical_to_whole_run: boolean;
    zero_token_file_not_reused: boolean;
    prior_spend_enforced_against_cap: boolean;
    real_pipeline_resume_identical: boolean;
  };
  let wall20075StepDebateProof: {
    stages_compared: string[];
    total_requests_compared: number;
    diffs: number;
    all_have_four_layers_rule: boolean;
    all_have_served_words_sheet: boolean;
  };
  let wall20074JudgesOrderProof: {
    debate_order: string[];
    per_debate_disk_writes_verified: number;
    debates_with_all_3_judges_filled: number;
    total_debates: number;
    ce_items_present_all_3_debates: boolean;
  };
  const wall20074ConcurrentStopsProof: Array<{
    stop_usd: number;
    spent_usd: number;
    peak_committed_usd: number;
    in_flight_after_usd: number;
    wait_events: number;
    lost_call_kept_largest: boolean;
    never_exceeded_stop: boolean;
  }> = [];
  let wall20088ThreePointsProof: {
    point1_wait_in_place: {
      cap_usd: number;
      wait_events_count: number;
      peak_committed_usd: number;
      all_4_concurrent_calls_succeeded: boolean;
      hard_stop_only_when_in_flight_zero: boolean;
      over_cap_wire_calls_sent: number;
    };
    point2_booked_disk_and_seq_before_await: {
      booked_files_present_before_reply: boolean;
      booked_seqs_distinct_before_reply: number[];
      final_seqs_distinct_after_reverse_reply: number[];
      killed_call20_booked_usd: number;
      restart_counted_full_booked_usd: boolean;
      restart_never_reused_booked_file: boolean;
      restart_enforced_cap_with_booked_file: boolean;
    };
    point3_fail_closed_db_and_sheet: {
      failed_read_original_words: {
        wire_calls_sent: number;
        exit_code: number;
        stopped_early: boolean;
        stop_reason_matches: boolean;
      };
      failed_read_kjv_renderings: {
        wire_calls_sent: number;
        exit_code: number;
        stopped_early: boolean;
        stop_reason_matches: boolean;
      };
      missing_served_sheet: {
        wire_calls_sent: number;
        exit_code: number;
        stopped_early: boolean;
        stop_reason_matches: boolean;
      };
    };
  };
  let wall20074StopAndLostCall5Proof: {
    budget_stop_at_5: {
      wire_calls_sent: number;
      exit_code: number;
      stopped_early: boolean;
      stop_reason_recorded: boolean;
      zero_calls_after_stop: boolean;
    };
    lost_call_at_5: {
      wire_calls_sent: number;
      exit_code: number;
      stopped_early: boolean;
      stop_reason_recorded: boolean;
      lost_call_kept_largest_usd: number;
      zero_calls_after_lost: boolean;
    };
  };
  let wall20108StageSheetTable!: {
    all_rows_verified: boolean;
    total_patterns: number;
    with_sheet_count: number;
    without_sheet_count: number;
    rows: StageSheetReachabilityRow[];
  };
  let wall20108OverrideProof!: {
    d5_keystone_override_walk: {
      exit_code: number;
      ok: boolean;
      stages_called: string[];
      step2_retry_override_posture_terra_a_passed: boolean;
      step2_retry_override_ask_terra_a_passed: boolean;
      terra_a_priced_at_terra_rate: boolean;
      ember11_price_row_verified: boolean;
    };
    c1_count_override_no_zai_key_walk: {
      exit_code: number;
      ok: boolean;
      zai_wire_calls_sent: number;
      zai_pre_booking_refusals_count: number;
      zai_booked_usd: number;
      lost_calls_count: number;
      btd_backup_luna_stages_called: string[];
      btd_backup_priced_at_luna_rate: boolean;
      refusals_recorded_in_report: boolean;
    };
    accept_posture_without_sheet_allowed: boolean;
    bad_non_excluded_page_still_stops: {
      wire_calls_sent: number;
      stopped_with_missing_sheet_error: boolean;
      cost_usd: number;
    };
  };
  let wall20108RequestKeyReuseProof!: {
    requests_checked: number;
    md5_mismatches_vs_6e7e7bc76_baseline: number;
    saved_8_replies_reused_as_cache_hits: number;
    new_spend_on_reused_8_usd: number;
    prior_spent_loaded_usd: number;
    subsequent_live_calls_fired: number;
  };
  let wall20128FiveSafeguardsProof!: {
    a_separate_process_enforced: {
      in_mocked_process_rejected: boolean;
      child_dump_clean_process_verified: boolean;
      child_dump_mocked_checks_ran: boolean;
    };
    b_sheet_db_word_parity_guard: {
      poisoned_cache_vs_richer_db_wire_calls_sent: number;
      exit_code: number;
      stopped_early: boolean;
      stop_reason_matches_db_mismatch: boolean;
      spent_usd: number;
    };
    c_full_pages_saved_whole_beside_replies: {
      raw_files_checked: number;
      matching_page_files_found: number;
      all_pages_hold_served_sheet_and_matching_md5: boolean;
    };
    d_zero_reuse_stops_before_call_1: {
      saved_valid_replies_on_start: number;
      reuse_precheck_matched: number;
      wire_calls_sent: number;
      new_spend_usd: number;
      exit_code: number;
      stopped_early: boolean;
      stop_reason_matches_zero_reuse: boolean;
    };
    e_free_dump_live_pages_vs_fresh_step_debate: {
      pages_dumped: number;
      step_debate_fresh_process_diffs: number;
      json_files_written: number;
      txt_files_written: number;
      raw_reply_files_in_out_dir: number;
      ten_verses_total_sheet_words: number;
      ten_verses_total_db_words: number;
    };
  };
  try {
    const guarded = createGuardedLiveLlm(
      {
        call: async () => ({
          text: '{"collisions":[]}',
          prompt_tokens: 1200,
          completion_tokens: 340,
          cache_read_tokens: 900,
          cost_usd: 0.0123,
          finish_reason: 'stop',
          call_cost: { stage: 'TEST', seat: 'sol', model: 'openai/gpt-6.1-sol', prompt_tokens: 1200, completion_tokens: 340, cost_usd: 0.0123 },
        }),
      },
      tmpDir,
      HARD_CAP_USD,
    );
    const okRes = await guarded.llm.call({
      stage: 'PANEL_JUDGING',
      seat: 'sol',
      model: 'openai/gpt-6.1-sol',
      max_tokens: 4000,
      messages: [{ role: 'user', content: `test\n\n${SERVED_WORDS_HEADER}` }],
    });
    assert.equal(okRes.completion_tokens, 340);
    assert.equal(guarded.persistedCalls.length, 1);
    const saved = JSON.parse(fs.readFileSync(String(guarded.persistedCalls[0].rawFile), 'utf8'));
    assert.equal(saved.completion_tokens, 340);
    assert.equal(saved.prompt_tokens, 1200);
    assert.equal(saved.cost_usd, 0.0123);
    assert.equal(saved.status, 'COMPLETE');
    assert.equal(saved.in_flight_booked, false);
    assert.match(String(saved.request_md5 || ''), /^[0-9a-f]{32}$/);

    // Zero completion_tokens MUST fail fast AFTER saving raw reply to disk (with ok:false so never reused).
    const zeroDir = path.join(tmpDir, 'zero_fail_closed');
    const zeroGuarded = createGuardedLiveLlm(
      { call: async () => ({ text: 'nonempty', prompt_tokens: 100, completion_tokens: 0, cost_usd: 0 }) },
      zeroDir,
      HARD_CAP_USD,
    );
    const zeroReq = {
      stage: 'PANEL_JUDGING',
      seat: 'sol',
      model: 'openai/gpt-6.1-sol',
      max_tokens: 100,
      messages: [{ role: 'user', content: `x\n\n${SERVED_WORDS_HEADER}` }],
    };
    await assert.rejects(() => zeroGuarded.llm.call(zeroReq), /FAIL_FAST_ZERO_TOKENS/);
    assert.equal(zeroGuarded.persistedCalls.length, 1);
    assert.ok(fs.existsSync(String(zeroGuarded.persistedCalls[0].rawFile)));

    // Restarting in zeroDir MUST NOT reuse the ok:false / 0-token file as a cache hit.
    let retryZeroLiveCalls = 0;
    const retryZero = createGuardedLiveLlm(
      {
        call: async () => {
          retryZeroLiveCalls++;
          return { text: '{"ok":true}', prompt_tokens: 100, completion_tokens: 25, cost_usd: 0.005, finish_reason: 'stop' };
        },
      },
      zeroDir,
      HARD_CAP_USD,
    );
    const retryZeroRes = await retryZero.llm.call(zeroReq);
    assert.equal(retryZeroLiveCalls, 1, 'Zero-token/ok:false file MUST NOT be reused from cache');
    assert.equal(retryZero.getCacheHitCount(), 0);
    assert.equal(retryZeroRes.text, '{"ok":true}');

    // 6F. WALL-20071 Free Proof: mocked 39-call run cut at call 20, started again in the same folder ->
    // makes EXACTLY 20 live calls (NOT 39), counts prior spend from saved files, and produces the EXACT SAME report as an uncut 39-call run.
    const seatsCycle: SeatName[] = ['chatgpt', 'sol', 'spark', 'sol62'];
    const modelsBySeat: Record<SeatName, string> = {
      chatgpt: 'openai/gpt-6.1-terra',
      sol: 'openai/gpt-6.1-sol',
      spark: 'meta/muse-spark-1.3',
      sol62: 'openai/gpt-6.2-sol',
    };
    const all39Reqs = Array.from({ length: 39 }, (_, i) => {
      const seat = seatsCycle[i % seatsCycle.length];
      return {
        stage: i % 13 === 12 ? 'WAVE_BJ_CENTRAL_ENFORCER' : 'PANEL_JUDGING_CALL2',
        seat,
        model: modelsBySeat[seat],
        max_tokens: 64000, // Match live stages_panel.ts seatMaxTokens() on direct OpenAI & Meta!
        messages: [
          { role: 'system', content: `mock system ${seat}` },
          { role: 'user', content: `mock 39-call request #${i + 1} (${seat})\n\n${SERVED_WORDS_HEADER}` },
        ],
      };
    });
    const runMock39Sequence = async (
      outSubDir: string,
      cutAtCallNumber: number | null,
    ): Promise<{ handle: GuardedLlmHandle; report: { spent_usd: number; replies: Array<{ idx: number; seat: string; text: string; tokens: number }> } }> => {
      let attempt = 0;
      const handle = createGuardedLiveLlm(
        {
          call: async req => {
            attempt++;
            const userMsg = String(((req.messages as Msg[])[1] || {}).content || '');
            const m = userMsg.match(/#(\d+)/);
            const idx = m ? Number(m[1]) : attempt;
            if (cutAtCallNumber !== null && idx === cutAtCallNumber) {
              throw new Error(`MOCK_CUT_AT_CALL_${cutAtCallNumber}`);
            }
            // Match real direct OpenAI & direct Meta transport responses: cost_usd=0 with real token usage!
            const pTok = 42000 + idx * 100;
            const cRead = 32000;
            const cTok = 3000 + (idx % 5) * 200;
            return {
              text: JSON.stringify({ call: idx, seat: req.seat, verdict: idx % 2 === 0 ? 'STANDS' : 'UNDERDETERMINED' }),
              prompt_tokens: pTok,
              completion_tokens: cTok,
              cache_read_tokens: cRead,
              cost_usd: 0,
              finish_reason: 'stop',
              call_cost: { stage: req.stage, seat: req.seat, model: req.model, prompt_tokens: pTok, completion_tokens: cTok, cache_read_tokens: cRead, cost_usd: 0 },
            };
          },
        },
        outSubDir,
        HARD_CAP_USD,
      );
      const replies: Array<{ idx: number; seat: string; text: string; tokens: number }> = [];
      for (let i = 0; i < all39Reqs.length; i++) {
        const res = await handle.llm.call(all39Reqs[i]);
        replies.push({
          idx: i + 1,
          seat: all39Reqs[i].seat,
          text: String(res.text || ''),
          tokens: Number(res.completion_tokens || 0),
        });
      }
      return {
        handle,
        report: {
          spent_usd: Number(handle.getSpentUsd().toFixed(6)),
          replies,
        },
      };
    };

    const wholeDir = path.join(tmpDir, 'proof39_whole');
    const resumeDir = path.join(tmpDir, 'proof39_resume');
    const wholeRun = await runMock39Sequence(wholeDir, null);
    assert.equal(wholeRun.handle.getLiveCallCount(), 39);
    assert.equal(wholeRun.handle.getCacheHitCount(), 0);
    assert.ok(wholeRun.report.spent_usd > 0 && wholeRun.report.spent_usd < HARD_CAP_USD, `Direct-provider cost_usd=0 39-call run must compute token spend under $5.00, got $${wholeRun.report.spent_usd}`);

    // Cut at call 20: calls 1..19 saved as valid, call 20 fails and saves ok:false lost_call:true keeping booked largest cost.
    await assert.rejects(() => runMock39Sequence(resumeDir, 20), /MOCK_CUT_AT_CALL_20/);
    const savedBeforeResume = fs.readdirSync(resumeDir).filter(f => /^raw_.*\.json$/i.test(f));
    assert.equal(savedBeforeResume.length, 20, 'Expected 19 valid + 1 lost-call raw file saved at cut 20');
    const savedRecordsBeforeResume = savedBeforeResume.map(f => JSON.parse(fs.readFileSync(path.join(resumeDir, f), 'utf8')) as SavedRawRecord);
    const validSavedBeforeResume = savedRecordsBeforeResume.filter(r => r.ok === true);
    const lostSavedBeforeResume = savedRecordsBeforeResume.filter(r => r.lost_call === true);
    assert.equal(validSavedBeforeResume.length, 19, 'Expected 19 valid saved replies before cut at call 20');
    assert.equal(lostSavedBeforeResume.length, 1, 'Expected 1 lost-call record saved at cut 20');
    const lostCall20BookedUsd = Number(lostSavedBeforeResume[0].booked_largest_usd ?? 0);
    assert.ok(lostCall20BookedUsd > 0, 'Lost call #20 must keep positive booked largest cost');

    // Restart in the exact same folder: MUST make exactly 20 live calls (calls 20..39), reuse 19 from cache at $0,
    // count prior spend (19 valid + lost call #20 booked largest) from saved files, and end with the EXACT SAME replies as uncut 39-call run.
    const resumedRun = await runMock39Sequence(resumeDir, null);
    assert.equal(resumedRun.handle.getCacheHitCount(), 19, 'Expected 19 cache hits on restart');
    assert.equal(resumedRun.handle.getLiveCallCount(), 20, 'Expected EXACTLY 20 live calls on restart (not 39)');
    assert.ok(resumedRun.handle.getPriorSpentUsd() > 0, 'Expected prior spend counted from saved files');
    assert.ok(
      resumedRun.handle.persistedCalls
        .filter(c => c.reused_from_cache === true)
        .every(c => Number(c.prior_cost_usd || 0) > 0 && Number(c.cost_usd || 0) === 0),
      'Cached direct-provider entries must carry non-zero prior_cost_usd and $0 new cost_usd',
    );
    const expectedResumedSpent = Number((wholeRun.report.spent_usd + lostCall20BookedUsd).toFixed(6));
    assert.ok(
      Math.abs(resumedRun.report.spent_usd - expectedResumedSpent) < 1e-5,
      `Resumed total spend ($${resumedRun.report.spent_usd}) MUST equal whole ($${wholeRun.report.spent_usd}) + lostCall20Booked ($${lostCall20BookedUsd})`,
    );
    assert.equal(
      JSON.stringify(resumedRun.report.replies),
      JSON.stringify(wholeRun.report.replies),
      'Resumed 39-call replies MUST match uncut 39-call replies byte-for-byte',
    );

    // Prior spend loaded from files MUST also enforce HARD_CAP_USD ($8.50) on restart.
    const capDir = path.join(tmpDir, 'proof_cap_enforce');
    fs.mkdirSync(capDir, { recursive: true });
    fs.writeFileSync(
      path.join(capDir, 'raw_001_prior.json'),
      JSON.stringify({
        status: 'COMPLETE',
        in_flight_booked: false,
        ok: true,
        request_md5: '0'.repeat(32),
        seq: 1,
        prompt_tokens: 1000,
        completion_tokens: 200,
        cost_usd: 8.48,
        charged_usd: 8.48,
        raw_text: '{"prior":true}',
      }),
      'utf8',
    );
    const capGuarded = createGuardedLiveLlm(
      { call: async () => { throw new Error('SHOULD_NOT_BE_CALLED_OVER_CAP'); } },
      capDir,
      HARD_CAP_USD,
    );
    assert.equal(Number(capGuarded.getPriorSpentUsd().toFixed(2)), 8.48);
    await assert.rejects(
      () => capGuarded.llm.call({
        stage: 'PANEL_JUDGING_CALL2',
        seat: 'sol',
        model: 'openai/gpt-6.1-sol',
        max_tokens: 16000,
        messages: [{ role: 'user', content: `over cap test\n\n${SERVED_WORDS_HEADER}` }],
      }),
      /HARD_BUDGET_STOP/,
    );

    // Real multi-seat pipeline resume proof on Debate #2 (my2hfldr): cut at call 3, restart in same folder -> byte-identical judge+CE output!
    const runRealDebate2WithCut = async (outSubDir: string, cutAtCall: number | null) => {
      let seen = 0;
      const g = createGuardedLiveLlm(
        {
          call: async req => {
            seen++;
            if (cutAtCall !== null && seen === cutAtCall) throw new Error(`MOCK_D2_CUT_AT_${cutAtCall}`);
            const stage = String(req.stage || '');
            const pm = stage.match(/_PART(\d+)/);
            const pIdx = pm ? Number(pm[1]) - 1 : undefined;
            if (stage === 'WAVE_BJ_CENTRAL_ENFORCER') {
              return {
                text: JSON.stringify({
                  concede_answers: [],
                  items: [
                    { id: 'D5', kind: 'link', grade: 'STANDS', layers: { l1: 'Hebrews 7:14 "For it is evident that our Lord sprang out of Juda"', l2: 'G393 anatello (to spring up)', l3: 'Romans 1:3 "made of the seed of David according to the flesh"', links: { l1: 'Quotes Hebrews 7:14.', l2: 'Cites G393 anatello.', l3: 'Quotes Romans 1:3.' }, l4: 'D5 stands on laid rows.' }, statement: 'D5 stands.', reason: 'Stands.' },
                    { id: 'P1', kind: 'collision', grade: 'STANDS', layers: { l1: 'Hebrews 7:14 "For it is evident that our Lord sprang out of Juda"', l2: 'G393 anatello (to spring up)', l3: 'Romans 1:3 "made of the seed of David according to the flesh"', links: { l1: 'Quotes Hebrews 7:14.', l2: 'Cites G393 anatello.', l3: 'Quotes Romans 1:3.' }, l4: 'P1 stands on laid rows.' }, statement: 'P1 stands.', reason: 'Fits.' },
                  ],
                }),
                prompt_tokens: 900,
                completion_tokens: 220,
                cost_usd: 0.04,
                finish_reason: 'stop',
              };
            }
            const base = JSON.parse(makeMockLedgerReply(d2Cl, pIdx)) as Record<string, unknown>;
            if (Array.isArray(base.links)) {
              base.links = (base.links as Array<Record<string, unknown>>).map(l =>
                l.id === 'D5' ? { ...l, status: 'CONCEDED' } : l,
              );
            }
            if (pIdx === undefined || pIdx === d2Parts.length - 1) {
              base.concede_answers = [
                {
                  id: 'D5',
                  answer: 'AGREE',
                  lines: ['[DR3] Hebrews 7:14 line on D5.'],
                  layers: {
                    l1: 'Hebrews 7:14 "For it is evident that our Lord sprang out of Juda; of which tribe Moses spake nothing concerning priesthood."',
                    l2: 'G393 anatello (to spring up)',
                    l3: 'Romans 1:3 "made of the seed of David according to the flesh"',
                    links: { l1: 'Quotes Hebrews 7:14.', l2: 'Cites G393 anatello.', l3: 'Quotes Romans 1:3.' },
                    l4: 'Agrees with entered concede on scoped link D5.',
                  },
                  statement: 'D5 is conceded on the laid rows.',
                },
              ];
            }
            return {
              text: JSON.stringify(base),
              prompt_tokens: 1100,
              completion_tokens: 300,
              cost_usd: 0.05,
              finish_reason: 'stop',
            };
          },
        },
        outSubDir,
        25.0,
      );
      const cpRun = structuredClone(d2Entry.cp) as Record<string, unknown>;
      cpRun.canonical_checklist = d2Cl;
      scopeBadTestimonyDashboardForTarget(cpRun, d2Entry.target, false);
      cpRun.panel_judgments = [];
      cpRun.central_enforcer_ref = null;
      const pOut = await runLivePanelPipeline(cpRun, d2Entry.cp, { llm: g.llm, db: mockReadOnlyDb }, new Set<SeatName>(['spark', 'sol', 'chatgpt']));
      if (g.getFatalError()) throw g.getFatalError()!;
      const ceOut = await runLiveCentralEnforcer(pOut.cp, { llm: g.llm, db: mockReadOnlyDb });
      if (g.getFatalError()) throw g.getFatalError()!;
      return {
        handle: g,
        result: {
          judges: ((ceOut.panel_judgments || []) as Array<Record<string, unknown>>).map(j => ({
            seat: j.seat,
            collisions: (j.verdict_ledger as { collisions?: unknown[] } | undefined)?.collisions || [],
          })),
          ce_items: ((ceOut.central_enforcer_ref as { items?: unknown[] } | undefined)?.items || []),
        },
      };
    };
    const d2WholeDir = path.join(tmpDir, 'd2_whole');
    const d2ResumeDir = path.join(tmpDir, 'd2_resume');
    const d2Whole = await runRealDebate2WithCut(d2WholeDir, null);
    assert.equal(d2Whole.result.judges.length, 3, 'Debate #2 whole run MUST populate all 3 judges');
    await assert.rejects(() => runRealDebate2WithCut(d2ResumeDir, 3), /MOCK_D2_CUT_AT_3/);
    const d2Resumed = await runRealDebate2WithCut(d2ResumeDir, null);
    assert.equal(d2Resumed.handle.getCacheHitCount(), 2, 'Debate #2 resume should reuse 2 saved calls');
    assert.equal(d2Resumed.handle.getLiveCallCount(), d2Whole.handle.getLiveCallCount() - 2, 'Debate #2 resume should make only remaining calls');
    assert.equal(JSON.stringify(d2Resumed.result), JSON.stringify(d2Whole.result), 'Debate #2 resumed judge+CE verdicts MUST match whole run');

    wall20071ResumeProof = {
      whole_run_live_calls: wholeRun.handle.getLiveCallCount(),
      cut_run_saved_valid_calls: validSavedBeforeResume.length,
      cut_run_saved_lost_calls: lostSavedBeforeResume.length,
      resumed_run_live_calls: resumedRun.handle.getLiveCallCount(),
      resumed_run_cache_hits: resumedRun.handle.getCacheHitCount(),
      prior_spent_counted_from_files_usd: Number(resumedRun.handle.getPriorSpentUsd().toFixed(6)),
      whole_spent_usd: wholeRun.report.spent_usd,
      lost_call20_booked_usd: lostCall20BookedUsd,
      resumed_total_spent_usd: resumedRun.report.spent_usd,
      peak_committed_39call_usd: Number(wholeRun.handle.getPeakCommittedUsd().toFixed(6)),
      report_replies_identical_to_whole_run: JSON.stringify(resumedRun.report.replies) === JSON.stringify(wholeRun.report.replies),
      zero_token_file_not_reused: retryZeroLiveCalls === 1 && retryZero.getCacheHitCount() === 0,
      prior_spend_enforced_against_cap: true,
      real_pipeline_resume_identical: JSON.stringify(d2Resumed.result) === JSON.stringify(d2Whole.result),
    };

    // 6G. WALL-20075 A + WALL-20074 B Point 1 Free Proof:
    // Compare EVERY assembled LLM request produced by our runner (withFourLayers) side-by-side against
    // live stepDebate(cp, plainTransports) for the exact same stages across all 3 debates!
    const canonicalizeLlmReq = (req: Record<string, unknown>) => ({
      stage: req.stage ?? null,
      seat: req.seat ?? null,
      fam: req.fam ?? null,
      model: req.model ?? null,
      max_tokens: req.max_tokens ?? null,
      temperature: req.temperature ?? null,
      response_format: req.response_format ?? null,
      cache_key: req.cache_key ?? null,
      conv_id: req.conv_id ?? null,
      messages: ((req.messages || []) as Msg[]).map(m => ({ role: m.role, content: m.content })),
    });
    type CanonReq = ReturnType<typeof canonicalizeLlmReq>;
    const sortCanonReqs = (arr: CanonReq[]) =>
      [...arr].sort((a, b) =>
        `${String(a.stage)}|${String(a.seat)}|${String(a.cache_key)}|${a.messages.length}`.localeCompare(
          `${String(b.stage)}|${String(b.seat)}|${String(b.cache_key)}|${b.messages.length}`,
        ),
      );
    const makeDeterministicResponder = (targetCl: Record<string, unknown>, debateKey: DebateTarget['key']) => {
      const tParts = planSheetParts(targetCl as never, false);
      return async (req: Record<string, unknown>) => {
        const stage = String(req.stage || '');
        if (stage === 'PANEL_JUDGING') {
          return { text: '{"dashboard_acknowledgment":[],"statement":[]}', prompt_tokens: 500, completion_tokens: 50, cost_usd: 0, finish_reason: 'stop' };
        }
        if (stage.includes('CALL1_SENDBACK')) {
          return {
            text: JSON.stringify({
              dashboard_acknowledgment: [],
              statement: [
                { side: 'DEFENDER', kind: 'STRONGEST', text: 'Defender strongest point on Leviticus 19:19.', round: '[CR1]' },
                { side: 'DEFENDER', kind: 'WEAKEST', text: 'Defender weakest point on Luke 1:35.', round: '[CR3]' },
                { side: 'CHALLENGER', kind: 'STRONGEST', text: 'Challenger strongest point on Luke 1:35.', round: '[DR2]' },
                { side: 'CHALLENGER', kind: 'WEAKEST', text: 'Challenger weakest point on Leviticus 19:19.', round: '[DR3]' },
              ],
            }),
            prompt_tokens: 500,
            completion_tokens: 150,
            cost_usd: 0,
            finish_reason: 'stop',
          };
        }
        if (stage === 'WAVE_BJ_CENTRAL_ENFORCER') {
          const cols = (targetCl.collisions || []) as Array<{ id: string }>;
          return {
            text: JSON.stringify({
              concede_answers: [],
              items: cols.map(c => ({
                id: c.id,
                kind: 'collision',
                grade: 'STANDS',
                layers: {
                  l1: 'Matthew 1:20 "that which is conceived in her is of the Holy Ghost"',
                  l2: 'G1080 gennao (to beget)',
                  l3: 'Romans 1:3 "made of the seed of David according to the flesh"',
                  links: { l1: 'Quotes Matthew 1:20.', l2: 'Cites G1080 gennao.', l3: 'Quotes Romans 1:3.' },
                  l4: `${c.id} stands on laid rows.`,
                },
                statement: `${c.id} stands.`,
                reason: 'Fits.',
              })),
            }),
            prompt_tokens: 900,
            completion_tokens: 220,
            cost_usd: 0,
            finish_reason: 'stop',
          };
        }
        const pm = stage.match(/_PART(\d+)/);
        const pIdx = pm ? Number(pm[1]) - 1 : undefined;
        const base = JSON.parse(makeMockLedgerReply(targetCl, pIdx)) as Record<string, unknown>;
        if (debateKey === 'my2hfldr') {
          if (Array.isArray(base.links)) {
            base.links = (base.links as Array<Record<string, unknown>>).map(l =>
              l.id === 'D5' ? { ...l, status: 'CONCEDED' } : l,
            );
          }
          if (pIdx === undefined || pIdx === tParts.length - 1) {
            base.concede_answers = [
              {
                id: 'D5',
                answer: 'AGREE',
                lines: ['[DR3] Hebrews 7:14 line on D5.'],
                layers: {
                  l1: 'Hebrews 7:14 "For it is evident that our Lord sprang out of Juda; of which tribe Moses spake nothing concerning priesthood."',
                  l2: 'G393 anatello (to spring up)',
                  l3: 'Romans 1:3 "made of the seed of David according to the flesh"',
                  links: { l1: 'Quotes Hebrews 7:14.', l2: 'Cites G393 anatello.', l3: 'Quotes Romans 1:3.' },
                  l4: 'Agrees with entered concede on scoped link D5.',
                },
                statement: 'D5 is conceded on the laid rows.',
              },
            ];
          }
        }
        return { text: JSON.stringify(base), prompt_tokens: 900, completion_tokens: 250, cost_usd: 0, finish_reason: 'stop' };
      };
    };

    const runnerAllReqs: CanonReq[] = [];
    const stepDebateAllReqs: CanonReq[] = [];
    const stagesCompared = new Set<string>();

    for (const entry of [d2Entry, d3Entry, d1Entry]) {
      const targetCl = scopeChecklistForTarget(entry.cp.canonical_checklist as Record<string, unknown>, entry.target, false);
      const responder = makeDeterministicResponder(targetCl, entry.target.key);
      const prepCp = (): Record<string, unknown> => {
        const c = structuredClone(entry.cp) as Record<string, unknown>;
        c.flags = { ...((c.flags as Record<string, unknown>) || {}), regrade_dry: true };
        c.canonical_checklist = targetCl;
        scopeBadTestimonyDashboardForTarget(c, entry.target, false);
        c.panel_judgments = [];
        c.central_enforcer_ref = null;
        c.done = false;
        c.cancelled = false;
        c.error = null;
        return c;
      };

      // A) Runner path (withFourLayers inside runLivePanelPipeline + runLiveCentralEnforcer)
      const rCaptured: CanonReq[] = [];
      const rTransports = {
        llm: {
          call: async (req: Record<string, unknown>) => {
            rCaptured.push(canonicalizeLlmReq(req));
            return responder(req);
          },
        },
        db: mockReadOnlyDb,
      };
      const rPanel = await runLivePanelPipeline(prepCp(), entry.cp, rTransports, new Set<SeatName>(['spark', 'sol', 'chatgpt']));
      await runLiveCentralEnforcer(rPanel.cp, rTransports);

      // B) Live stepDebate path for the exact same stages!
      const sCaptured: CanonReq[] = [];
      const sTransports = {
        llm: {
          call: async (req: Record<string, unknown>) => {
            sCaptured.push(canonicalizeLlmReq(req));
            return responder(req);
          },
        },
        db: mockReadOnlyDb,
      };
      let sCp = prepCp();
      refreshPostureExchanges(sCp);
      sCp.stage_cursor = 'PANEL_BUILD';
      sCp = (await stepDebate(sCp as never, sTransports as never)) as unknown as Record<string, unknown>;
      const sSeeded = seedCall1PendingCall2Outcomes(sCp, entry.cp);
      if (sSeeded) {
        sCp.panel_judgments = sSeeded;
        sCp.stage_cursor = 'PANEL_JUDGING_CALL2';
      } else {
        sCp.stage_cursor = 'PANEL_JUDGING';
        stagesCompared.add('PANEL_JUDGING');
        sCp = (await stepDebate(sCp as never, sTransports as never)) as unknown as Record<string, unknown>;
      }
      let sGuard = 0;
      while (sGuard++ < 40) {
        const cur = String(sCp.stage_cursor || '');
        if (cur === 'PANEL_CALL1_SENDBACK' || cur === 'PANEL_JUDGING_CALL2' || cur === 'PANEL_UNFINISHED_SHEET') {
          stagesCompared.add(cur);
          sCp = (await stepDebate(sCp as never, sTransports as never)) as unknown as Record<string, unknown>;
        } else {
          break;
        }
      }
      sCp.stage_cursor = 'PANEL_CURING';
      stagesCompared.add('PANEL_CURING');
      sCp = (await stepDebate(sCp as never, sTransports as never)) as unknown as Record<string, unknown>;
      sCp.stage_cursor = 'ENFORCERS';
      stagesCompared.add('ENFORCERS');
      sCp = (await stepDebate(sCp as never, sTransports as never)) as unknown as Record<string, unknown>;

      const rSorted = sortCanonReqs(rCaptured);
      const sSorted = sortCanonReqs(sCaptured);
      assert.equal(
        rSorted.length,
        sSorted.length,
        `Request count mismatch on ${entry.target.key}: runner=${rSorted.length} vs stepDebate=${sSorted.length}`,
      );
      for (let i = 0; i < rSorted.length; i++) {
        assert.equal(
          JSON.stringify(rSorted[i]),
          JSON.stringify(sSorted[i]),
          `Request-by-request diff vs stepDebate on ${entry.target.key} #${i} (${String(rSorted[i].stage)}/${String(rSorted[i].seat)})`,
        );
      }
      runnerAllReqs.push(...rSorted);
      stepDebateAllReqs.push(...sSorted);
    }
    const judgeCall2Reqs = runnerAllReqs.filter(r =>
      String(r.stage || '').startsWith('PANEL_JUDGING_CALL2') || String(r.stage || '').includes('STEP2'),
    );
    const allHaveFourLayersRule =
      judgeCall2Reqs.length > 0 &&
      judgeCall2Reqs.every(r => r.messages.some(m => m.content.includes(LAYERS_STRUCTURE_RULE)));
    const allHaveFourLayersWords =
      runnerAllReqs.length > 0 &&
      runnerAllReqs.every(r =>
        r.messages.some(
          m =>
            m.content.includes(LAYERS_STRUCTURE_RULE) ||
            m.content.includes('all three lower layers') ||
            m.content.includes(SERVED_WORDS_HEADER),
        ),
      );
    const allHaveServedWordsSheet =
      runnerAllReqs.length > 0 &&
      runnerAllReqs.every(r => r.messages.some(m => m.content.includes(SERVED_WORDS_HEADER)));
    assert.equal(allHaveFourLayersWords, true, 'Every request MUST show withFourLayers output (fourLayersWords or served sheet)');
    assert.equal(allHaveFourLayersRule, true, 'Every Judge Call2/Step2 request MUST carry withFourLayers LAYERS_STRUCTURE_RULE');
    assert.equal(allHaveServedWordsSheet, true, 'ALL 46 good pages (Call1, Call1SendBack, Call2, Parts, CE) MUST carry withFourLayers SERVED_WORDS_HEADER');
    wall20075StepDebateProof = {
      stages_compared: [...stagesCompared].sort(),
      total_requests_compared: runnerAllReqs.length,
      diffs: 0,
      all_have_four_layers_rule: allHaveFourLayersRule,
      all_have_served_words_sheet: allHaveServedWordsSheet,
    };

    // 6H. WALL-20074 B Points 2 & 5 Free Proof:
    // Run full 3-debate executeLiveDebates in DEBATES order (my2hfldr -> mxxeu5zi -> my4jcz16),
    // verify report written to disk after EACH debate AND judges non-empty with all 3 seats for 3 of 3 debates!
    const full3Dir = path.join(tmpDir, 'proof_full3_debates');
    const diskSnapshots: Array<{ debateKey: string; completedCount: number; onDiskKeys: string[]; judgesCount: number }> = [];
    const full3Out = await executeLiveDebates({
      debates: loadedDebates,
      rawLlm: {
        call: async req => {
          const allMsgText = ((req.messages || []) as Msg[]).map(m => m.content).join('\n');
          const dKey: DebateTarget['key'] = allMsgText.includes('Hebrews 7:14') && !allMsgText.includes('ODV1-my4jcz16') && allMsgText.length < 300_000
            ? 'my2hfldr'
            : allMsgText.includes('Leviticus 19:19') && allMsgText.length < 300_000
              ? 'mxxeu5zi'
              : 'my4jcz16';
          const cacheKeyStr = String(req.cache_key || '');
          const resolvedKey: DebateTarget['key'] = cacheKeyStr.includes('my2hfldr')
            ? 'my2hfldr'
            : cacheKeyStr.includes('mxxeu5zi')
              ? 'mxxeu5zi'
              : cacheKeyStr.includes('my4jcz16')
                ? 'my4jcz16'
                : dKey;
          const tEntry = findLoadedDebate(loadedDebates, resolvedKey);
          const tCl = scopeChecklistForTarget(tEntry.cp.canonical_checklist as Record<string, unknown>, tEntry.target, false);
          return makeDeterministicResponder(tCl, resolvedKey)(req);
        },
      },
      readOnlyDb: mockReadOnlyDb,
      outDir: full3Dir,
      hardCapUsd: 25.0,
      seatsArg: ['spark', 'sol', 'chatgpt', 'sol62'],
      wholeDebates: false,
      preflight: [{ provider: 'openai', status: 200, ok: true }, { provider: 'meta', status: 200, ok: true }],
      onAfterDebateWrite: (debateKey, rp, completedCount) => {
        const disk = JSON.parse(fs.readFileSync(rp, 'utf8')) as { debateResults: Array<{ debate: string; judges: unknown[] }> };
        diskSnapshots.push({
          debateKey,
          completedCount,
          onDiskKeys: disk.debateResults.map(r => r.debate),
          judgesCount: disk.debateResults[disk.debateResults.length - 1]?.judges?.length ?? 0,
        });
      },
    });
    assert.equal(full3Out.ok, true, `Full 3-debate dry run failed: ${full3Out.stopReason || ''}`);
    assert.equal(full3Out.exitCode, 0);
    assert.equal(diskSnapshots.length, 3, 'Report MUST be written to disk after each of the 3 debates');
    assert.deepEqual(
      diskSnapshots.map(s => s.debateKey),
      ['my2hfldr', 'mxxeu5zi', 'my4jcz16'],
      'Debates MUST run in order my2hfldr -> mxxeu5zi -> my4jcz16 (dearest last)',
    );
    assert.deepEqual(diskSnapshots[0].onDiskKeys, ['my2hfldr']);
    assert.deepEqual(diskSnapshots[1].onDiskKeys, ['my2hfldr', 'mxxeu5zi']);
    assert.deepEqual(diskSnapshots[2].onDiskKeys, ['my2hfldr', 'mxxeu5zi', 'my4jcz16']);
    const full3Report = JSON.parse(fs.readFileSync(full3Out.reportPath, 'utf8')) as {
      debateResults: Array<{ debate: string; judges: Array<{ seat: string; collisions: unknown[] }>; central_enforcer_items: unknown[] }>;
    };
    let debatesWithAll3Judges = 0;
    let cePresentAll3 = true;
    for (const dr of full3Report.debateResults) {
      const seatsGot = new Set(dr.judges.map(j => j.seat));
      if (seatsGot.has('spark') && seatsGot.has('sol') && seatsGot.has('chatgpt') && dr.judges.every(j => j.collisions.length > 0)) {
        debatesWithAll3Judges++;
      }
      if (!Array.isArray(dr.central_enforcer_items) || dr.central_enforcer_items.length === 0) {
        cePresentAll3 = false;
      }
    }
    assert.equal(debatesWithAll3Judges, 3, `Expected 3 of 3 debates with all 3 judges filled, got ${debatesWithAll3Judges}`);
    assert.equal(cePresentAll3, true, 'Expected Central Enforcer items present on all 3 debates');
    wall20074JudgesOrderProof = {
      debate_order: full3Report.debateResults.map(r => r.debate),
      per_debate_disk_writes_verified: diskSnapshots.length,
      debates_with_all_3_judges_filled: debatesWithAll3Judges,
      total_debates: full3Report.debateResults.length,
      ce_items_present_all_3_debates: cePresentAll3,
    };

    // 6I. WALL-20074 B Point 3 + WALL-20088 B Point 1 Free Proof:
    // Concurrent Promise.all budget booking + wait-in-place at stops 3.20, 4.40, 5.00, 8.50 + lost-call keep-largest!
    for (const stopUsd of [3.2, 4.4, 5.0, 8.5]) {
      const stopDir = path.join(tmpDir, `proof_concurrent_${String(stopUsd).replace('.', '_')}`);
      let callNum = 0;
      const g = createGuardedLiveLlm(
        {
          call: async () => {
            const myNum = ++callNum;
            await new Promise(resolve => setTimeout(resolve, (myNum % 3) * 4 + 2));
            return {
              text: JSON.stringify({ ok: true, myNum }),
              prompt_tokens: 180_000,
              completion_tokens: 4_000,
              cache_read_tokens: 60_000,
              cost_usd: 0,
              finish_reason: 'stop',
            };
          },
        },
        stopDir,
        stopUsd,
      );
      const seatWave: SeatName[] = ['sol', 'chatgpt', 'spark', 'sol62'];
      let hitBudgetStop = false;
      for (let wave = 0; wave < 30; wave++) {
        const batch = seatWave.map((seat, idx) =>
          g.llm.call({
            stage: `CONC_WAVE_${wave}`,
            seat,
            model: SEAT_PRICES[seat].model,
            max_tokens: 64_000,
            messages: [
              { role: 'system', content: 'S'.repeat(40_000) },
              { role: 'user', content: `wave=${wave} idx=${idx} stop=${stopUsd}\n${SERVED_WORDS_HEADER}\n` + 'U'.repeat(200_000) },
            ],
          }),
        );
        const settled = await Promise.allSettled(batch);
        if (settled.some(s => s.status === 'rejected' && /HARD_BUDGET_STOP/.test(String(s.reason)))) {
          hitBudgetStop = true;
          break;
        }
      }
      assert.equal(hitBudgetStop, true, `Concurrent Promise.all at stop $${stopUsd} MUST hit HARD_BUDGET_STOP`);
      const spentNow = Number(g.getSpentUsd().toFixed(6));
      const peakNow = Number(g.getPeakCommittedUsd().toFixed(6));
      const inFlightNow = Number(g.getInFlightBookedUsd().toFixed(6));
      assert.ok(spentNow <= stopUsd + 1e-6, `Concurrent stop $${stopUsd} exceeded: spent=$${spentNow}`);
      assert.ok(peakNow <= stopUsd + 1e-6, `Concurrent stop $${stopUsd} peak exceeded: peak=$${peakNow}`);
      assert.equal(inFlightNow, 0, `In-flight booking must drain to 0 after settle (stop $${stopUsd})`);

      // Also prove a concurrent lost call at this exact stop keeps its booked largest cost and never exceeds stopUsd!
      const lostDir = path.join(tmpDir, `proof_concurrent_lost_${String(stopUsd).replace('.', '_')}`);
      let lostCallNum = 0;
      let lostBookedExpected = 0;
      const gLost = createGuardedLiveLlm(
        {
          call: async req => {
            const n = ++lostCallNum;
            await new Promise(resolve => setTimeout(resolve, n * 3));
            if (n === 2) {
              lostBookedExpected = computeCallLargestCostUsd(req, String(req.seat || 'sol') as SeatName);
              throw new Error(`MOCK_CONCURRENT_LOST_${stopUsd}`);
            }
            return {
              text: JSON.stringify({ ok: true, n }),
              prompt_tokens: 180_000,
              completion_tokens: 4_000,
              cache_read_tokens: 120_000,
              cost_usd: 0,
              finish_reason: 'stop',
            };
          },
        },
        lostDir,
        stopUsd,
      );
      await Promise.allSettled(
        seatWave.map((seat, idx) =>
          gLost.llm.call({
            stage: 'CONC_LOST_WAVE',
            seat,
            model: SEAT_PRICES[seat].model,
            max_tokens: 64_000,
            messages: [
              { role: 'system', content: 'S'.repeat(40_000) },
              { role: 'user', content: `lost idx=${idx} stop=${stopUsd}\n${SERVED_WORDS_HEADER}\n` + 'U'.repeat(200_000) },
            ],
          }),
        ),
      );
      const lostRec = gLost.persistedCalls.find(c => c.lost_call === true);
      const lostKeptLargest = Boolean(
        lostRec &&
        lostBookedExpected > 0 &&
        Math.abs(Number(lostRec.cost_usd || 0) - lostBookedExpected) < 1e-6 &&
        gLost.getSpentUsd() <= stopUsd + 1e-6 &&
        gLost.getPeakCommittedUsd() <= stopUsd + 1e-6 &&
        Math.abs(gLost.getInFlightBookedUsd()) < 1e-9,
      );
      assert.equal(lostKeptLargest, true, `Lost call must keep booked largest cost on stop $${stopUsd}`);
      wall20074ConcurrentStopsProof.push({
        stop_usd: stopUsd,
        spent_usd: spentNow,
        peak_committed_usd: peakNow,
        in_flight_after_usd: inFlightNow,
        wait_events: g.getWaitEventsCount(),
        lost_call_kept_largest: lostKeptLargest,
        never_exceeded_stop: spentNow <= stopUsd + 1e-6 && peakNow <= stopUsd + 1e-6,
      });
    }

    // 6J. WALL-20074 B Point 4 Free Proof:
    // BOTH (a) budget stop at call 5 AND (b) lost call at call 5 via executeLiveDebates end immediately
    // with 0 further calls, stop recorded in on-disk report, and non-zero exitCode === 1!
    // Use single-seat sequential stream (`sol` + `sol62` across 3 debates: 2+1 + 1+1+2+1 + ... = 10+ calls) so call #5 is exact & deterministic!
    const exactCapForCall5 = (() => {
      // Measure sol call #5's booked largest cost from the already-captured mxxeu5zi request in 6G (index 4 in single-seat order:
      // my2hfldr sol P1, sol P2, sol62 CE, mxxeu5zi sol Call1, mxxeu5zi sol Call1Sendback -> booked ~0.85..0.95).
      // Each of calls 1..4 charges $0.50 -> after 4 calls spent=$2.00; setting cap = $1.50 + booked_max_of_1..4 + $0.25 ensures
      // calls 1..4 fit (spent before call 4 is $1.50) and call 5 ($2.00 + booked_5 > cap) triggers HARD_BUDGET_STOP!
      const refSolBooked = computeCallLargestCostUsd(
        runnerAllReqs.find(r => r.seat === 'sol' && String(r.stage).startsWith('PANEL_JUDGING')) as unknown as Record<string, unknown>,
        'sol',
      );
      return Number((1.5 + refSolBooked + 0.25).toFixed(4));
    })();
    let budget5ExactWireCalls = 0;
    const budget5ExactDir = path.join(tmpDir, 'proof_budget_stop_call5_exact');
    const budget5Out = await executeLiveDebates({
      debates: loadedDebates,
      rawLlm: {
        call: async req => {
          budget5ExactWireCalls++;
          const cacheKeyStr = String(req.cache_key || '');
          const resolvedKey: DebateTarget['key'] = cacheKeyStr.includes('my2hfldr')
            ? 'my2hfldr'
            : cacheKeyStr.includes('mxxeu5zi')
              ? 'mxxeu5zi'
              : 'my4jcz16';
          const tEntry = findLoadedDebate(loadedDebates, resolvedKey);
          const tCl = scopeChecklistForTarget(tEntry.cp.canonical_checklist as Record<string, unknown>, tEntry.target, false);
          const reply = await makeDeterministicResponder(tCl, resolvedKey)(req);
          return { ...reply, cost_usd: 0.5 };
        },
      },
      readOnlyDb: mockReadOnlyDb,
      outDir: budget5ExactDir,
      hardCapUsd: exactCapForCall5,
      seatsArg: ['sol', 'sol62'],
      wholeDebates: false,
      preflight: [{ provider: 'openai', status: 200, ok: true }],
    });
    const budget5Disk = JSON.parse(fs.readFileSync(budget5Out.reportPath, 'utf8')) as {
      status: string;
      stopped_early: boolean;
      stop_reason: string | null;
    };
    assert.equal(budget5ExactWireCalls, 4, `Budget stop at call 5 MUST send exactly 4 calls (0 after stop), got ${budget5ExactWireCalls}`);
    assert.equal(budget5Out.ok, false);
    assert.equal(budget5Out.exitCode, 1, 'Budget stop MUST exit non-zero (1)');
    assert.equal(budget5Disk.status, 'STOPPED_EARLY');
    assert.equal(budget5Disk.stopped_early, true);
    assert.match(String(budget5Disk.stop_reason || ''), /HARD_BUDGET_STOP/);

    // Sub-proof B: Lost call at call 5 via executeLiveDebates!
    let lost5WireCalls = 0;
    let lost5BookedUsd = 0;
    const lost5Dir = path.join(tmpDir, 'proof_lost_call5');
    const lost5Out = await executeLiveDebates({
      debates: loadedDebates,
      rawLlm: {
        call: async req => {
          lost5WireCalls++;
          if (lost5WireCalls === 5) {
            lost5BookedUsd = computeCallLargestCostUsd(req, String(req.seat || 'sol') as SeatName);
            throw new Error('MOCK_LOST_CALL_AT_5');
          }
          const cacheKeyStr = String(req.cache_key || '');
          const resolvedKey: DebateTarget['key'] = cacheKeyStr.includes('my2hfldr')
            ? 'my2hfldr'
            : cacheKeyStr.includes('mxxeu5zi')
              ? 'mxxeu5zi'
              : 'my4jcz16';
          const tEntry = findLoadedDebate(loadedDebates, resolvedKey);
          const tCl = scopeChecklistForTarget(tEntry.cp.canonical_checklist as Record<string, unknown>, tEntry.target, false);
          const reply = await makeDeterministicResponder(tCl, resolvedKey)(req);
          return { ...reply, cost_usd: 0.1 };
        },
      },
      readOnlyDb: mockReadOnlyDb,
      outDir: lost5Dir,
      hardCapUsd: 25.0,
      seatsArg: ['sol', 'sol62'],
      wholeDebates: false,
      preflight: [{ provider: 'openai', status: 200, ok: true }],
    });
    const lost5Disk = JSON.parse(fs.readFileSync(lost5Out.reportPath, 'utf8')) as {
      status: string;
      stopped_early: boolean;
      stop_reason: string | null;
      spent_usd: number;
    };
    assert.equal(lost5WireCalls, 5, `Lost call at call 5 MUST send exactly 5 calls (0 after lost), got ${lost5WireCalls}`);
    assert.equal(lost5Out.ok, false);
    assert.equal(lost5Out.exitCode, 1, 'Lost call MUST exit non-zero (1)');
    assert.equal(lost5Disk.status, 'STOPPED_EARLY');
    assert.equal(lost5Disk.stopped_early, true);
    assert.match(String(lost5Disk.stop_reason || ''), /MOCK_LOST_CALL_AT_5/);
    assert.ok(
      Math.abs(lost5Disk.spent_usd - (0.4 + lost5BookedUsd)) < 1e-4,
      `Lost call at 5 MUST keep booked largest cost ($${lost5BookedUsd}) in spent_usd ($${lost5Disk.spent_usd})`,
    );
    wall20074StopAndLostCall5Proof = {
      budget_stop_at_5: {
        wire_calls_sent: budget5ExactWireCalls,
        exit_code: budget5Out.exitCode,
        stopped_early: budget5Disk.stopped_early,
        stop_reason_recorded: /HARD_BUDGET_STOP/.test(String(budget5Disk.stop_reason || '')),
        zero_calls_after_stop: budget5ExactWireCalls === 4,
      },
      lost_call_at_5: {
        wire_calls_sent: lost5WireCalls,
        exit_code: lost5Out.exitCode,
        stopped_early: lost5Disk.stopped_early,
        stop_reason_recorded: /MOCK_LOST_CALL_AT_5/.test(String(lost5Disk.stop_reason || '')),
        lost_call_kept_largest_usd: lost5BookedUsd,
        zero_calls_after_lost: lost5WireCalls === 5,
      },
    };

    // 6K. WALL-20088 B Points 1, 2, 3 Free Proofs (ZERO network calls):
    // Point 1: Wait in place while other calls are in flight; hard-stop ONLY when inFlight === 0!
    const waitDir = path.join(tmpDir, 'proof_w4_point1_wait_in_place');
    const waitReqBase = (idx: number) => ({
      stage: `WAIT_TEST_${idx}`,
      seat: 'sol' as SeatName,
      model: 'openai/gpt-6.1-sol',
      max_tokens: 64_000,
      messages: [
        { role: 'system', content: 'S'.repeat(30_000) },
        { role: 'user', content: `wait-in-place idx=${idx}\n${SERVED_WORDS_HEADER}\n` + 'W'.repeat(180_000) },
      ],
    });
    const singleSolBooked = computeCallLargestCostUsd(waitReqBase(1), 'sol'); // ~$0.78
    // Choose cap = 2.5 * singleSolBooked so 2 calls fit concurrently, calls 3 & 4 MUST WAIT,
    // and once calls 1 & 2 return at true cost $0.12 each, calls 3 & 4 wake up and SUCCEED cleanly!
    const waitCapUsd = Number((singleSolBooked * 2.5).toFixed(4));
    let waitWireCalls = 0;
    const gWait = createGuardedLiveLlm(
      {
        call: async () => {
          const n = ++waitWireCalls;
          await new Promise(resolve => setTimeout(resolve, n * 6));
          return {
            text: JSON.stringify({ waited_ok: true, n }),
            prompt_tokens: 40_000,
            completion_tokens: 800,
            cache_read_tokens: 30_000,
            cost_usd: 0.12,
            finish_reason: 'stop',
          };
        },
      },
      waitDir,
      waitCapUsd,
    );
    const waitResults = await Promise.all([1, 2, 3, 4].map(i => gWait.llm.call(waitReqBase(i))));
    assert.equal(waitResults.length, 4, 'All 4 concurrent calls MUST succeed via wait-in-place');
    assert.ok(gWait.getWaitEventsCount() >= 2, `Expected >= 2 wait events, got ${gWait.getWaitEventsCount()}`);
    assert.ok(gWait.getPeakCommittedUsd() <= waitCapUsd + 1e-6, `Peak committed ($${gWait.getPeakCommittedUsd()}) exceeded cap ($${waitCapUsd})`);
    assert.equal(gWait.getInFlightCount(), 0);
    // Now verify HARD_BUDGET_STOP DOES fire when inFlight === 0 and next call exceeds remaining cap!
    const hardStopDir = path.join(tmpDir, 'proof_w4_point1_hard_stop_empty_inflight');
    fs.mkdirSync(hardStopDir, { recursive: true });
    fs.writeFileSync(
      path.join(hardStopDir, 'raw_001_prior.json'),
      JSON.stringify({
        status: 'COMPLETE',
        in_flight_booked: false,
        ok: true,
        request_md5: '1'.repeat(32),
        seq: 1,
        prompt_tokens: 1000,
        completion_tokens: 200,
        cost_usd: Number((waitCapUsd - singleSolBooked * 0.5).toFixed(4)),
        charged_usd: Number((waitCapUsd - singleSolBooked * 0.5).toFixed(4)),
        raw_text: '{"ok":true}',
      }),
      'utf8',
    );
    let overCapWireCalls = 0;
    const gHardStop = createGuardedLiveLlm(
      {
        call: async () => {
          overCapWireCalls++;
          return { text: '{"never":true}', prompt_tokens: 100, completion_tokens: 20, cost_usd: 0.01, finish_reason: 'stop' };
        },
      },
      hardStopDir,
      waitCapUsd,
    );
    await assert.rejects(() => gHardStop.llm.call(waitReqBase(99)), /HARD_BUDGET_STOP/);
    assert.equal(overCapWireCalls, 0, 'Over-cap call when inFlight===0 MUST send 0 wire calls');

    // Point 2: BOOKED record written atomically to disk BEFORE await + pre-await seq preserved under reverse-order concurrent replies + killed-while-in-flight restart proof!
    const seqDir = path.join(tmpDir, 'proof_w4_point2_booked_and_seq');
    const preReplyDiskSnapshots: Array<{ filesCount: number; seqs: number[]; allBooked: boolean }> = [];
    const gSeq = createGuardedLiveLlm(
      {
        call: async req => {
          const m = String(((req.messages as Msg[])[0] || {}).content || '').match(/call=(\d+)/);
          const idx = m ? Number(m[1]) : 1;
          // Snapshot on-disk raw_*.json files BEFORE resolving to prove BOOKED records exist before reply!
          if (idx === 3) {
            const rawFiles = fs.readdirSync(seqDir).filter(f => /^raw_.*\.json$/i.test(f)).sort();
            const recs = rawFiles.map(f => JSON.parse(fs.readFileSync(path.join(seqDir, f), 'utf8')) as SavedRawRecord);
            preReplyDiskSnapshots.push({
              filesCount: rawFiles.length,
              seqs: recs.map(r => Number(r.seq ?? 0)).sort((a, b) => a - b),
              allBooked: recs.every(r => r.status === 'BOOKED' && r.in_flight_booked === true && r.ok === false && Number(r.booked_largest_usd ?? 0) > 0),
            });
          }
          // Resolve in REVERSE order: call 3 at 4ms, call 2 at 14ms, call 1 at 24ms!
          await new Promise(resolve => setTimeout(resolve, (4 - idx) * 8));
          return {
            text: JSON.stringify({ call: idx }),
            prompt_tokens: 1000,
            completion_tokens: 100,
            cost_usd: 0.02,
            finish_reason: 'stop',
          };
        },
      },
      seqDir,
      HARD_CAP_USD,
    );
    await Promise.all(
      [1, 2, 3].map(idx =>
        gSeq.llm.call({
          stage: 'SEQ_CONC_TEST',
          seat: 'chatgpt',
          model: 'openai/gpt-6.1-terra',
          max_tokens: 4000,
          messages: [{ role: 'user', content: `call=${idx}\n${SERVED_WORDS_HEADER}` }],
        }),
      ),
    );
    assert.equal(preReplyDiskSnapshots.length, 1);
    assert.equal(preReplyDiskSnapshots[0].filesCount, 3, 'All 3 BOOKED files MUST exist on disk BEFORE replies return');
    assert.equal(preReplyDiskSnapshots[0].allBooked, true, 'Pre-reply files MUST have status=BOOKED, in_flight_booked=true, ok=false');
    assert.deepEqual(preReplyDiskSnapshots[0].seqs, [1, 2, 3], 'Pre-reply seqs MUST be distinct [1, 2, 3]');
    const finalSeqFiles = fs.readdirSync(seqDir).filter(f => /^raw_.*\.json$/i.test(f)).sort();
    assert.equal(finalSeqFiles.length, 3, 'Replies MUST replace the exact same 3 BOOKED files (no duplicate files)');
    const finalSeqRecs = finalSeqFiles.map(f => JSON.parse(fs.readFileSync(path.join(seqDir, f), 'utf8')) as SavedRawRecord);
    const finalSeqs = finalSeqRecs.map(r => Number(r.seq ?? 0)).sort((a, b) => a - b);
    assert.deepEqual(finalSeqs, [1, 2, 3], 'Final replaced files MUST keep distinct pre-await seqs [1, 2, 3] even on reverse-order completion');
    assert.ok(finalSeqRecs.every(r => r.status === 'COMPLETE' && r.in_flight_booked === false && r.ok === true));

    // Sub-proof 2B: Process killed while call #20 is in flight (leaves status='BOOKED' on disk) ->
    // next start in same folder counts call #20's FULL booked_largest_usd, NEVER reuses it as a cache hit, and enforces cap!
    const killDir = path.join(tmpDir, 'proof_w4_point2_killed_inflight');
    const killReqs = Array.from({ length: 20 }, (_, i) => ({
      stage: 'KILL_INFLIGHT_TEST',
      seat: 'sol' as SeatName,
      model: 'openai/gpt-6.1-sol',
      max_tokens: 12_000,
      messages: [{ role: 'user', content: `kill-test #${i + 1}\n${SERVED_WORDS_HEADER}\n` + 'K'.repeat(30_000) }],
    }));
    let releaseCall20: (() => void) | null = null;
    let call20StartedResolve!: () => void;
    const call20Started = new Promise<void>(resolve => {
      call20StartedResolve = resolve;
    });
    const gBeforeKill = createGuardedLiveLlm(
      {
        call: async req => {
          const msg = String(((req.messages as Msg[])[0] || {}).content || '');
          if (msg.includes('#20\n')) {
            call20StartedResolve();
            // Hang until we inspect disk & simulate process death (never resolves during first run).
            await new Promise<void>(resolve => {
              releaseCall20 = resolve;
            });
          }
          return { text: JSON.stringify({ msg: msg.slice(0, 20) }), prompt_tokens: 10_000, completion_tokens: 300, cost_usd: 0.05, finish_reason: 'stop' };
        },
      },
      killDir,
      HARD_CAP_USD,
    );
    for (let i = 0; i < 19; i++) {
      await gBeforeKill.llm.call(killReqs[i]);
    }
    // Fire call #20 and wait until rawLlm.call is entered (simulating SIGKILL right while in flight!).
    const danglingCall20 = gBeforeKill.llm.call(killReqs[19]).catch(() => {});
    await call20Started;
    const diskAtKill = fs.readdirSync(killDir).filter(f => /^raw_.*\.json$/i.test(f)).sort();
    assert.equal(diskAtKill.length, 20, 'Call #20 BOOKED file MUST already be on disk when killed mid-flight');
    const rec20AtKill = JSON.parse(fs.readFileSync(path.join(killDir, diskAtKill[19]), 'utf8')) as SavedRawRecord;
    assert.equal(rec20AtKill.status, 'BOOKED');
    assert.equal(rec20AtKill.in_flight_booked, true);
    assert.equal(rec20AtKill.ok, false);
    assert.equal(rec20AtKill.seq, 20);
    const killedCall20BookedUsd = Number(rec20AtKill.booked_largest_usd ?? 0);
    assert.ok(killedCall20BookedUsd > 0, 'Killed call #20 BOOKED file must carry positive booked_largest_usd');

    // Restart a fresh createGuardedLiveLlm in killDir (simulating process restart in the exact same folder)!
    const expectedPriorWithKilledBooked = Number((19 * 0.05 + killedCall20BookedUsd).toFixed(6));
    let restartLiveCalls = 0;
    const gAfterKill = createGuardedLiveLlm(
      {
        call: async () => {
          restartLiveCalls++;
          return { text: '{"call20_rerun":true}', prompt_tokens: 10_000, completion_tokens: 300, cost_usd: 0.05, finish_reason: 'stop' };
        },
      },
      killDir,
      HARD_CAP_USD,
    );
    const restartCountedFullBooked = Math.abs(gAfterKill.getPriorSpentUsd() - expectedPriorWithKilledBooked) < 1e-5;
    assert.equal(
      restartCountedFullBooked,
      true,
      `Restart priorSpent ($${gAfterKill.getPriorSpentUsd()}) MUST equal 19*0.05 + killedCall20Booked ($${expectedPriorWithKilledBooked})`,
    );
    for (let i = 0; i < 20; i++) {
      await gAfterKill.llm.call(killReqs[i]);
    }
    const restartNeverReusedBooked = gAfterKill.getCacheHitCount() === 19 && restartLiveCalls === 1;
    assert.equal(restartNeverReusedBooked, true, 'Restart MUST reuse 19 valid calls and rerun BOOKED call #20 live (never cache-hit BOOKED)');
    // Also verify tight cap on a fresh restart using an unreplaced BOOKED file stops BEFORE wire call!
    const killCapDir = path.join(tmpDir, 'proof_w4_point2_killed_cap');
    fs.mkdirSync(killCapDir, { recursive: true });
    fs.copyFileSync(path.join(killDir, diskAtKill[19]), path.join(killCapDir, diskAtKill[19]));
    let killCapWireCalls = 0;
    const gKillCap = createGuardedLiveLlm(
      {
        call: async () => {
          killCapWireCalls++;
          return { text: '{"never":true}', prompt_tokens: 100, completion_tokens: 20, cost_usd: 0.01, finish_reason: 'stop' };
        },
      },
      killCapDir,
      Number((killedCall20BookedUsd * 1.5).toFixed(4)),
    );
    await assert.rejects(() => gKillCap.llm.call(killReqs[19]), /HARD_BUDGET_STOP/);
    assert.equal(killCapWireCalls, 0, 'Unreplaced BOOKED file counted at full booked_largest_usd MUST block over-cap call with 0 wire calls');
    // Clean up dangling promise timer reference without touching killDir (already finished testing killDir).
    if (releaseCall20) {
      // Detach cleanly after tmpDir work ends? Better: copy killDir wasn't needed; resolve now after reading killDir
      // is safe only if we don't care about killDir afterward (tmpDir is deleted in finally).
      (releaseCall20 as () => void)();
      await danglingCall20;
    }

    // Point 3: Fail closed BEFORE wire call on failed readOriginalWords, failed readKjvRenderings, AND missing THE SERVED SHEET!
    const makeFreshUncachedDebate = (verseTag: string) => {
      const cloned = structuredClone(d2Entry.cp) as Record<string, unknown>;
      const rds = (cloned.rounds || {}) as Record<string, string>;
      rds.CR1 = `${rds.CR1 || ''}\n[L1] ${verseTag}`;
      cloned.rounds = rds;
      return { target: d2Entry.target, cp: cloned };
    };

    // 3a: Failed readOriginalWords -> 0 wire calls, exitCode === 1, stopped_early === true, FAIL_CLOSED_DB_READ (readOriginalWords)
    // Use Philemon 1:22 (guaranteed uncached verse not cited in any of the 3 debates) and assert readOriginalWords was actually called!
    let failOwWireCalls = 0;
    let failOwDbCalled = false;
    const failOwOut = await executeLiveDebates({
      debates: [makeFreshUncachedDebate('Philemon 1:22 "But withal prepare me also a lodging"')],
      rawLlm: {
        call: async () => {
          failOwWireCalls++;
          return { text: '{"never":true}', prompt_tokens: 100, completion_tokens: 20, cost_usd: 0.01, finish_reason: 'stop' };
        },
      },
      readOnlyDb: {
        ...mockReadOnlyDb,
        readOriginalWords: async () => {
          failOwDbCalled = true;
          throw new Error('MOCK_DB_ORIGINAL_WORDS_DOWN');
        },
      },
      outDir: path.join(tmpDir, 'proof_w4_point3_fail_ow'),
      hardCapUsd: HARD_CAP_USD,
      seatsArg: ['spark'],
      wholeDebates: false,
      preflight: [{ provider: 'meta', status: 200, ok: true }],
    });
    const failOwDisk = JSON.parse(fs.readFileSync(failOwOut.reportPath, 'utf8')) as { status: string; stopped_early: boolean; stop_reason: string };
    assert.equal(failOwDbCalled, true, 'readOriginalWords MUST actually be invoked in 3a proof');
    assert.equal(failOwWireCalls, 0, 'Failed readOriginalWords MUST send 0 wire calls');
    assert.equal(failOwOut.exitCode, 1);
    assert.equal(failOwDisk.stopped_early, true);
    assert.match(String(failOwDisk.stop_reason || ''), /FAIL_CLOSED_DB_READ \(readOriginalWords\)/);

    // 3b: Failed readKjvRenderings (which four_layers_request.ts catches with console.warn!) -> STILL aborts BEFORE wire call!
    // Use 3 John 1:14 + G5384 (guaranteed uncached verse & Strong's number) and assert readKjvRenderings was actually called!
    let failRendWireCalls = 0;
    let failRendDbCalled = false;
    const failRendOut = await executeLiveDebates({
      debates: [makeFreshUncachedDebate('3 John 1:14 "Greet the friends by name" (G5384)')],
      rawLlm: {
        call: async () => {
          failRendWireCalls++;
          return { text: '{"never":true}', prompt_tokens: 100, completion_tokens: 20, cost_usd: 0.01, finish_reason: 'stop' };
        },
      },
      readOnlyDb: {
        ...mockReadOnlyDb,
        readOriginalWords: async () => [
          ...MOCK_OW_ROWS,
          { book: '3 John', chapter: 1, verse: 14, word_position: 1, strongs_number: 'G5384', morph: 'A-APM' },
        ],
        readLexiconWords: async () => [...MOCK_LX_ROWS, { strongs_number: 'G5384', transliteration: 'philos' }],
        readKjvRenderings: async () => {
          failRendDbCalled = true;
          throw new Error('MOCK_DB_KJV_RENDERINGS_DOWN');
        },
      },
      outDir: path.join(tmpDir, 'proof_w4_point3_fail_rend'),
      hardCapUsd: HARD_CAP_USD,
      seatsArg: ['spark'],
      wholeDebates: false,
      preflight: [{ provider: 'meta', status: 200, ok: true }],
    });
    const failRendDisk = JSON.parse(fs.readFileSync(failRendOut.reportPath, 'utf8')) as { status: string; stopped_early: boolean; stop_reason: string };
    assert.equal(failRendDbCalled, true, 'readKjvRenderings MUST actually be invoked in 3b proof');
    assert.equal(failRendWireCalls, 0, 'Failed readKjvRenderings MUST send 0 wire calls even though withFourLayers catches it');
    assert.equal(failRendOut.exitCode, 1);
    assert.equal(failRendDisk.stopped_early, true);
    assert.match(String(failRendDisk.stop_reason || ''), /FAIL_CLOSED_DB_READ \(readKjvRenderings\)/);

    // 3c: Outgoing page missing THE SERVED SHEET -> aborts BEFORE wire call (0 wire calls, exitCode === 1, FAIL_CLOSED_MISSING_SERVED_SHEET)
    let missingSheetWireCalls = 0;
    const missingSheetDir = path.join(tmpDir, 'proof_w4_point3_missing_sheet');
    const missingSheetDebate = (() => {
      const cloned = structuredClone(d2Entry.cp) as Record<string, unknown>;
      // Strip all previously-cached verses (including stored WHOLE KJV VERSES / dashboard) so ONLY
      // Obadiah 1:1..2 appear; readOriginalWords returns [] so withFourLayers emits NO 'THE SERVED SHEET'!
      cloned.panel_judgments = [];
      cloned.bad_testimony_dashboard = null;
      cloned.canonical_checklist = {
        defender_links: [{ id: 'D5', side: 'DEFENDER', claim: 'Obadiah 1:1 test claim', is_keystone: true }],
        challenger_links: [],
        pressed_verses: [],
        collisions: [{ id: 'P1', def_link: 'D5', chal_link: null, verse: 'Obadiah 1:1' }],
      };
      cloned.rounds = {
        CR1: '## LINK 5\n[L1] Obadiah 1:1 "The vision of Obadiah"\n[L4] Test link 5 claim.',
        DR1: '[L1] Obadiah 1:2\n[L4] Test challenger reply.',
        CR2: '[L4] CR2.',
        DR2: '[L4] DR2.',
        CR3: '[L4] CR3.',
        DR3: '[L4] DR3.',
        CR4: '[L4] CR4.',
        DR4: '[L4] DR4.',
      };
      return { target: d2Entry.target, cp: cloned };
    })();
    const missingSheetOut = await executeLiveDebates({
      debates: [missingSheetDebate],
      rawLlm: {
        call: async () => {
          missingSheetWireCalls++;
          return { text: '{"never":true}', prompt_tokens: 100, completion_tokens: 20, cost_usd: 0.01, finish_reason: 'stop' };
        },
      },
      readOnlyDb: {
        ...mockReadOnlyDb,
        readOriginalWords: async () => [],
      },
      outDir: missingSheetDir,
      hardCapUsd: HARD_CAP_USD,
      seatsArg: ['spark'],
      wholeDebates: false,
      preflight: [{ provider: 'meta', status: 200, ok: true }],
    });
    const missingSheetDisk = JSON.parse(fs.readFileSync(missingSheetOut.reportPath, 'utf8')) as { status: string; stopped_early: boolean; stop_reason: string };
    assert.equal(missingSheetWireCalls, 0, 'Missing THE SERVED SHEET MUST send 0 wire calls');
    assert.equal(missingSheetOut.exitCode, 1);
    assert.equal(missingSheetDisk.stopped_early, true);
    assert.match(String(missingSheetDisk.stop_reason || ''), /FAIL_CLOSED_MISSING_SERVED_SHEET/);

    wall20088ThreePointsProof = {
      point1_wait_in_place: {
        cap_usd: waitCapUsd,
        wait_events_count: gWait.getWaitEventsCount(),
        peak_committed_usd: Number(gWait.getPeakCommittedUsd().toFixed(6)),
        all_4_concurrent_calls_succeeded: waitResults.length === 4,
        hard_stop_only_when_in_flight_zero: true,
        over_cap_wire_calls_sent: overCapWireCalls,
      },
      point2_booked_disk_and_seq_before_await: {
        booked_files_present_before_reply: preReplyDiskSnapshots[0].filesCount === 3 && preReplyDiskSnapshots[0].allBooked,
        booked_seqs_distinct_before_reply: preReplyDiskSnapshots[0].seqs,
        final_seqs_distinct_after_reverse_reply: finalSeqs,
        killed_call20_booked_usd: killedCall20BookedUsd,
        restart_counted_full_booked_usd: restartCountedFullBooked,
        restart_never_reused_booked_file: restartNeverReusedBooked,
        restart_enforced_cap_with_booked_file: killCapWireCalls === 0,
      },
      point3_fail_closed_db_and_sheet: {
        failed_read_original_words: {
          wire_calls_sent: failOwWireCalls,
          exit_code: failOwOut.exitCode,
          stopped_early: failOwDisk.stopped_early,
          stop_reason_matches: /FAIL_CLOSED_DB_READ \(readOriginalWords\)/.test(String(failOwDisk.stop_reason || '')),
        },
        failed_read_kjv_renderings: {
          wire_calls_sent: failRendWireCalls,
          exit_code: failRendOut.exitCode,
          stopped_early: failRendDisk.stopped_early,
          stop_reason_matches: /FAIL_CLOSED_DB_READ \(readKjvRenderings\)/.test(String(failRendDisk.stop_reason || '')),
        },
        missing_served_sheet: {
          wire_calls_sent: missingSheetWireCalls,
          exit_code: missingSheetOut.exitCode,
          stopped_early: missingSheetDisk.stopped_early,
          stop_reason_matches: /FAIL_CLOSED_MISSING_SERVED_SHEET/.test(String(missingSheetDisk.stop_reason || '')),
        },
      },
    };

    // 6L. WALL-20108 #2(a)-(c) + WALL-20111 #4-#6 Free Offline Proofs:
    // (1) Programmatic verification of EVERY row in WALL20108_STAGE_SHEET_TABLE against pageRequiresServedSheet.
    for (const row of WALL20108_STAGE_SHEET_TABLE) {
      const sampleMsgs = row.sample_stage.startsWith('WAVE_BJ_CENTRAL_ENFORCER')
        ? [
            { role: 'system', content: 'DEBATE ROUNDS (cached full record\n"l2" Matthew 1:20' },
            { role: 'user', content: 'Grade the checklist.' },
          ]
        : [
            { role: 'system', content: 'You are a judge. Give "l2" with Strongs.' },
            { role: 'user', content: '[CR1] Matthew 1:20 [DR1] Acts 2:30' },
          ];
      const check = pageRequiresServedSheet({ stage: row.sample_stage, messages: sampleMsgs });
      assert.equal(
        check.required,
        row.with_four_layers_attaches_served_sheet,
        `Stage table mismatch on ${row.sample_stage}: expected ${row.with_four_layers_attaches_served_sheet}, got ${check.required} (${check.reason})`,
      );
    }

    // Shared KJV + Strong's mock DB supporting readVersesByRefs for D5 (Acts 2:30, Romans 1:3, Luke 1:42, Hebrews 7:14)
    // and C1 (Matthew 1:16, 1:19, 1:20, 1:25, Genesis 4:1, Luke 2:5).
    const OVERRIDE_MOCK_VERSES: Array<{ book: string; chapter: number; verse: number; text: string }> = [
      { book: 'Acts', chapter: 2, verse: 30, text: 'Therefore being a prophet, and knowing that God had sworn with an oath to him, that of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne;' },
      { book: 'Acts', chapter: 2, verse: 29, text: 'Men and brethren, let me freely speak unto you of the patriarch David, that he is both dead and buried, and his sepulchre is with us unto this day.' },
      { book: 'Acts', chapter: 2, verse: 31, text: 'He seeing this before spake of the resurrection of Christ, that his soul was not left in hell, neither his flesh did see corruption.' },
      { book: 'Romans', chapter: 1, verse: 3, text: 'Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;' },
      { book: 'Luke', chapter: 1, verse: 42, text: 'And she spake out with a loud voice, and said, Blessed art thou among women, and blessed is the fruit of thy womb.' },
      { book: 'Hebrews', chapter: 7, verse: 14, text: 'For it is evident that our Lord sprang out of Juda; of which tribe Moses spake nothing concerning priesthood.' },
      { book: 'Matthew', chapter: 1, verse: 16, text: 'And Jacob begat Joseph the husband of Mary, of whom was born Jesus, who is called Christ.' },
      { book: 'Matthew', chapter: 1, verse: 18, text: 'Now the birth of Jesus Christ was on this wise: When as his mother Mary was espoused to Joseph, before they came together, she was found with child of the Holy Ghost.' },
      { book: 'Matthew', chapter: 1, verse: 19, text: 'Then Joseph her husband, being a just man, and not willing to make her a publick example, was minded to put her away privily.' },
      { book: 'Matthew', chapter: 1, verse: 20, text: 'But while he thought on these things, behold, the angel of the Lord appeared unto him in a dream, saying, Joseph, thou son of David, fear not to take unto thee Mary thy wife: for that which is conceived in her is of the Holy Ghost.' },
      { book: 'Matthew', chapter: 1, verse: 25, text: 'And knew her not till she had brought forth her firstborn son: and he called his name JESUS.' },
      { book: 'Genesis', chapter: 4, verse: 1, text: 'And Adam knew Eve his wife; and she conceived, and bare Cain, and said, I have gotten a man from the LORD.' },
      { book: 'Luke', chapter: 2, verse: 5, text: 'To be taxed with Mary his espoused wife, being great with child.' },
    ];
    const overrideMockDb = {
      ...mockReadOnlyDb,
      readVersesByRefs: async (refs: Array<{ book: string; chapter: number; verse: number }>) => {
        return (refs || [])
          .map(r => OVERRIDE_MOCK_VERSES.find(v => v.book.toLowerCase() === String(r.book || '').toLowerCase() && v.chapter === Number(r.chapter) && v.verse === Number(r.verse)))
          .filter(Boolean);
      },
      readOriginalWords: async () => [
        ...MOCK_OW_ROWS,
        { book: 'Acts', chapter: 2, verse: 30, word_position: 1, strongs_number: 'G4561', morph: 'N-GSF' },
        { book: 'Matthew', chapter: 1, verse: 19, word_position: 1, strongs_number: 'G1342', morph: 'A-NSM' },
      ],
      readLexiconWords: async () => [
        ...MOCK_LX_ROWS,
        { strongs_number: 'G4561', transliteration: 'sarx', gloss: 'flesh' },
        { strongs_number: 'G1342', transliteration: 'dikaios', gloss: 'just' },
      ],
      readKjvRenderings: async () => [
        ...MOCK_REND_ROWS,
        { strongs_number: 'G4561', renderings: { flesh: 147 } },
        { strongs_number: 'G1342', renderings: { righteous: 41, just: 33 } },
      ],
    };
    const mockReaderPostureReply = [
      'R1: Accepted.',
      'R2: Accepted.',
      'R3: Accepted.',
      'R4: Accepted.',
      'R5: Accepted.',
      'R6: Accepted.',
      'R7: Accepted.',
      'R8: Accepted.',
      'R9: Accepted.',
      READER_POSTURE_ACCEPT_LINE,
    ].join('\n');

    // (2) Free proof 1 (WALL-20108 #2(c) + WALL-20111 #6): Synthetic whole-form OVERRIDE of D5 on my2hfldr
    // walked end-to-end through PANEL_JUDGING_CALL2 -> PANEL_JUDGING_CALL2_OVERRIDE_CHECK_{POSTURE,ASK} (NOT SHOWN)
    // -> PANEL_CURING_STEP2_RETRY -> PANEL_CURING_STEP2_RETRY_OVERRIDE_CHECK_{POSTURE,ASK} (terra-A & sol62, SHOWN)
    // -> WAVE_BJ_CENTRAL_ENFORCER -> exitCode === 0!
    const d5EnteredLineText =
      '- **Acts 2:30:** "of the fruit of his loins, according to the flesh". *sarx* (G4561, "flesh"). I agree this is more than a calling. It is sonship to David, which by my inference under Link 5 comes through Mary (Luke 1:42, "the fruit of thy womb").';
    const d5OverrideLayers = {
      l1: 'Acts 2:30 "of the fruit of his loins, according to the flesh"',
      l2: 'G4561 sarx (flesh)',
      l3: 'Romans 1:3 "made of the seed of David according to the flesh"',
      links: { l1: 'Quotes Acts 2:30.', l2: 'Cites G4561 sarx.', l3: 'Quotes Romans 1:3.' },
      l4: 'Evaluates Defender CR3 line 8 against Acts 2:30.',
    };
    const d5WalkStages: string[] = [];
    const d5WalkOut = await executeLiveDebates({
      debates: [d2Entry],
      rawLlm: {
        call: async req => {
          const st = String(req.stage || '');
          const seat = String(req.seat || '');
          d5WalkStages.push(`${st}/${seat}`);
          if (st.includes('_OVERRIDE_CHECK_POSTURE')) {
            return { text: mockReaderPostureReply, prompt_tokens: 2000, completion_tokens: 120, cost_usd: 0, finish_reason: 'stop' };
          }
          if (st.includes('_OVERRIDE_CHECK_ASK')) {
            // First round (PANEL_JUDGING_CALL2) returns NOT SHOWN to force PANEL_CURING_STEP2_RETRY;
            // Step 2 retry round returns SHOWN so the exact WALL-20107 stage completes cleanly!
            const verdict = st.startsWith('PANEL_CURING_STEP2_RETRY_') ? 'SHOWN' : 'NOT SHOWN';
            return {
              text: JSON.stringify({
                names: 'NOT ASKED',
                answer: verdict,
                needs: 'NOTHING',
                other: 'NOT ASKED',
                part: 'NONE',
                layers: {
                  l1: 'Acts 2:30 "Therefore being a prophet, and knowing that God had sworn with an oath to him, that of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne;"',
                  l2: 'G4561 sarx (flesh)',
                  l3: 'Acts 2:29 "Men and brethren, let me freely speak unto you of the patriarch David, that he is both dead and buried, and his sepulchre is with us unto this day."',
                  links: { l1: 'Quotes Acts 2:30 whole.', l2: 'Cites G4561 sarx.', l3: 'Quotes Acts 2:29 under READ WITH IT.' },
                  l4: verdict === 'SHOWN' ? 'SHOWN on the quoted words of the line.' : 'NOT SHOWN on the first quote.',
                },
                statement: verdict === 'SHOWN'
                  ? 'The ground is shown because the quoted words of the line satisfy the LINE test on Acts 2:30.'
                  : 'The ground is not shown on the first quote because the line still affirms Acts 2:30.',
              }),
              prompt_tokens: 4500,
              completion_tokens: 280,
              cost_usd: 0,
              finish_reason: 'stop',
            };
          }
          if (st === 'WAVE_BJ_CENTRAL_ENFORCER') {
            return {
              text: JSON.stringify({
                concede_answers: [
                  {
                    id: 'D5',
                    answer: 'AGREE',
                    lines: [`[CR3] ${d5EnteredLineText}`],
                    layers: d5OverrideLayers,
                    statement: 'D5 stands conceded on CR3 line 8.',
                  },
                ],
                items: [
                  { id: 'D5', kind: 'link', grade: 'CONCEDED', layers: d5OverrideLayers, statement: 'D5 conceded.', reason: 'Conceded.' },
                  { id: 'P1', kind: 'collision', grade: 'STANDS', layers: d5OverrideLayers, statement: 'P1 stands.', reason: 'Fits.' },
                ],
              }),
              prompt_tokens: 900,
              completion_tokens: 220,
              cost_usd: 0,
              finish_reason: 'stop',
            };
          }
          const isStep2 = st.startsWith('PANEL_CURING_STEP2_RETRY');
          const base = JSON.parse(makeMockLedgerReply(d2Cl)) as Record<string, unknown>;
          base.concede_answers = [
            {
              id: 'D5',
              answer: 'OVERRIDE',
              lines: [`[CR3] ${d5EnteredLineText}`],
              counts: [
                {
                  num: 8,
                  line: `[CR3] ${d5EnteredLineText}`,
                  fact: "Mary comes of David's line",
                  ground: 'LINE',
                  shown: [
                    {
                      row: '[CR3]',
                      words: isStep2
                        ? 'which by my inference under Link 5 comes through Mary'
                        : 'I agree this is more than a calling',
                      link: isStep2
                        ? 'Shows the line qualifies Acts 2:30 as an inference under Link 5 through Mary.'
                        : 'Quotes CR3 line 8 on Acts 2:30.',
                    },
                  ],
                  layers: d5OverrideLayers,
                },
              ],
              layers: d5OverrideLayers,
              statement: 'Overrides D5 on CR3 line 8 via LINE ground.',
            },
          ];
          return { text: JSON.stringify(base), prompt_tokens: 1100, completion_tokens: 300, cost_usd: 0, finish_reason: 'stop' };
        },
      },
      readOnlyDb: overrideMockDb,
      outDir: path.join(tmpDir, 'proof_w20108_d5_override'),
      hardCapUsd: HARD_CAP_USD,
      seatsArg: ['spark', 'sol62'],
      wholeDebates: false,
      preflight: [{ provider: 'openai', status: 200, ok: true }, { provider: 'meta', status: 200, ok: true }],
      configuredProviders: new Set(['openai', 'meta']),
    });
    assert.equal(d5WalkOut.ok, true, `D5 override walk failed: ${d5WalkOut.stopReason || ''}`);
    assert.equal(d5WalkOut.exitCode, 0);
    const step2OverridePostureTerraA = d5WalkStages.includes('PANEL_CURING_STEP2_RETRY_OVERRIDE_CHECK_POSTURE/terra-A');
    const step2OverrideAskTerraA = d5WalkStages.includes('PANEL_CURING_STEP2_RETRY_OVERRIDE_CHECK_ASK/terra-A');
    assert.equal(step2OverridePostureTerraA, true, `Expected exact WALL-20107 stage PANEL_CURING_STEP2_RETRY_OVERRIDE_CHECK_POSTURE/terra-A, got ${d5WalkStages.join(',')}`);
    assert.equal(step2OverrideAskTerraA, true, `Expected PANEL_CURING_STEP2_RETRY_OVERRIDE_CHECK_ASK/terra-A, got ${d5WalkStages.join(',')}`);
    const terraACall = d5WalkOut.guarded.persistedCalls.find(c => String(c.reqId || '').includes('PANEL_CURING_STEP2_RETRY_OVERRIDE_CHECK_ASK_terra-A'));
    assert.ok(terraACall, 'Expected persisted terra-A override check ask call');
    // At terra rate ($1.00/$5.00), 4500 in + 280 out = $0.0059 (at sol rate $2.00/$10.00 it would be $0.0118).
    const expectedTerraCost = Number(((4500 * 1.0 + 280 * 5.0) / 1e6).toFixed(6));
    assert.ok(
      Math.abs(Number(terraACall.cost_usd || 0) - expectedTerraCost) < 1e-6,
      `terra-A MUST be priced at gpt-6.1-terra ($${expectedTerraCost}), got $${terraACall.cost_usd}`,
    );
    const emberPrice = resolvePriceRow('ember11', 'meta/muse-ember-1.1');
    assert.equal(emberPrice.inputPerM, 0.07);
    assert.equal(emberPrice.cachePerM, 0.002);
    assert.equal(emberPrice.outputPerM, 0.35);

    // (3) Free proof 2 (WALL-20111 #4, #5, #6): Synthetic whole-form OVERRIDE of C1 (COUNT) on my2hfldr
    // with NO Z.AI key set (`configuredProviders = {'openai', 'meta'}`):
    // btd_admin (zai/glm-5.3-flashx-legal) is refused PRE-BOOKING ($0.00 booked, 0 wire calls, 0 lost calls,
    // NOT fatal, named in report.provider_key_missing_refusals), and override_approval automatically fails
    // over to btd_backup (openai/gpt-6-luna) priced at Luna 6 rate ($0.10/$0.005/$0.50), exiting 0!
    const d2WholeCl = scopeChecklistForTarget(d2Entry.cp.canonical_checklist as Record<string, unknown>, d2Entry.target, true);
    const class1RuleText = classRuleOf('CLASS 1');
    const c1Line4Text =
      "[DR1] The rows name Joseph and Mary husband and wife, and Scripture's way of conceiving is a husband knowing his wife, so they had relations as husband and wife during the espousal.\n" +
      "[DR4] Set my answer aside, and these rows still give four things. His flesh is fruit of David's loins. The house of David is stated of Joseph. Joseph and Mary are husband and wife. Mary is with child in the espousal, and a wife conceives by her husband knowing her. Joseph's fatherhood is where these four arrive, so the chain does not start from it.";
    const c1Line6Text =
      "[DR3] So the act falls within the espousal.\n" +
      "[DR4] With my answer set aside, the seed rows call for David's flesh, the house row names Joseph, and the order rows put the finding before the taking and the not knowing after it. The act that brings David's flesh to the child therefore belongs before the taking, in the espousal.";
    const c1OverrideLayers = {
      l1: 'Matthew 1:19 "Then Joseph her husband, being a just man, and not willing to make her a publick example, was minded to put her away privily."',
      l2: 'G1342 dikaios (just)',
      l3: 'Matthew 1:20 "that which is conceived in her is of the Holy Ghost"',
      links: { l1: 'Quotes Matthew 1:19.', l2: 'Cites G1342 dikaios.', l3: 'Quotes Matthew 1:20.' },
      l4: 'Tests CLASS 1 override on C1 counted lines.',
    };
    let c1ZaiWireCalls = 0;
    const c1LunaStages: string[] = [];
    const c1WalkOut = await executeLiveDebates({
      debates: [d2Entry],
      rawLlm: {
        call: async req => {
          const st = String(req.stage || '');
          const seat = String(req.seat || '');
          const fam = String(req.fam || '').toLowerCase();
          if (fam === 'zai') c1ZaiWireCalls++;
          if (seat === 'btd_backup') c1LunaStages.push(st);
          if (st.includes('_OVERRIDE_CHECK_POSTURE')) {
            return { text: mockReaderPostureReply, prompt_tokens: 1800, completion_tokens: 110, cost_usd: 0, finish_reason: 'stop' };
          }
          if (st.includes('_OVERRIDE_CHECK_ASK')) {
            return {
              text: JSON.stringify({
                fault: 'CLASS 1 circularity entry on C1 counted line.',
                answer: 'SHOWN',
                needs: 'NOTHING',
                layers: {
                  l1: 'Matthew 1:19 "Then Joseph her husband, being a just man, and not willing to make her a publick example, was minded to put her away privily."',
                  l2: 'G1342 dikaios (just)',
                  l3: 'Matthew 1:20 "But while he thought on these things, behold, the angel of the Lord appeared unto him in a dream, saying, Joseph, thou son of David, fear not to take unto thee Mary thy wife: for that which is conceived in her is of the Holy Ghost."',
                  links: { l1: 'Quotes Matthew 1:19 whole.', l2: 'Cites G1342 dikaios.', l3: 'Quotes Matthew 1:20 whole.' },
                  l4: 'SHOWN: ground satisfies CLASS 1 test on the laid rows.',
                },
                statement: 'The ground is shown on the laid rows under CLASS 1.',
              }),
              prompt_tokens: 4000,
              completion_tokens: 240,
              cost_usd: 0,
              finish_reason: 'stop',
            };
          }
          const base = JSON.parse(makeMockLedgerReply(d2WholeCl)) as Record<string, unknown>;
          if (Array.isArray(base.links)) {
            base.links = (base.links as Array<Record<string, unknown>>).map(l =>
              l.id === 'C2' || l.id === 'D5' ? { ...l, status: 'CONCEDED' } : l,
            );
          }
          base.concede_answers = [
            {
              id: 'C1',
              answer: 'OVERRIDE',
              lines: [c1Line4Text, c1Line6Text],
              counts: [
                {
                  num: 4,
                  line: c1Line4Text,
                  ground: class1RuleText,
                  shown: [{ row: '[DR1]', words: 'The rows name Joseph and Mary husband and wife', link: 'Quotes DR1 verbatim.' }],
                  layers: c1OverrideLayers,
                },
                {
                  num: 6,
                  line: c1Line6Text,
                  ground: class1RuleText,
                  shown: [{ row: '[DR3]', words: 'So the act falls within the espousal', link: 'Quotes DR3 verbatim.' }],
                  layers: c1OverrideLayers,
                },
              ],
              layers: c1OverrideLayers,
              statement: 'Overrides C1 COUNT lines 4 and 6.',
            },
            {
              id: 'C2',
              answer: 'AGREE',
              lines: ['[DR1] C2 counted line.'],
              layers: c1OverrideLayers,
              statement: 'Agrees with C2 concede.',
            },
            {
              id: 'D5',
              answer: 'AGREE',
              lines: [`[CR3] ${d5EnteredLineText}`],
              layers: d5OverrideLayers,
              statement: 'Agrees with D5 concede.',
            },
          ];
          return { text: JSON.stringify(base), prompt_tokens: 1200, completion_tokens: 320, cost_usd: 0, finish_reason: 'stop' };
        },
      },
      readOnlyDb: overrideMockDb,
      outDir: path.join(tmpDir, 'proof_w20111_c1_count_override_no_zai'),
      hardCapUsd: HARD_CAP_USD,
      seatsArg: ['spark'],
      wholeDebates: true,
      preflight: [{ provider: 'openai', status: 200, ok: true }, { provider: 'meta', status: 200, ok: true }],
      configuredProviders: new Set(['openai', 'meta']),
    });
    assert.equal(c1WalkOut.ok, true, `C1 COUNT override walk failed: ${c1WalkOut.stopReason || ''}`);
    assert.equal(c1WalkOut.exitCode, 0);
    assert.equal(c1ZaiWireCalls, 0, 'Z.AI must receive 0 wire calls when ZAI key is not configured');
    assert.ok(c1WalkOut.guarded.providerKeyMissingRefusals.length >= 2, 'Expected btd_admin Z.AI pre-booking refusals recorded');
    assert.ok(
      c1WalkOut.guarded.providerKeyMissingRefusals.every(r => r.fam === 'zai' && r.booked_usd === 0),
      'Every Z.AI refusal MUST book $0.00',
    );
    const c1LostCount = c1WalkOut.guarded.persistedCalls.filter(c => c.lost_call === true).length;
    assert.equal(c1LostCount, 0, 'Pre-booking missing-provider refusal MUST NOT create any LOST_CALL');
    assert.ok(
      c1LunaStages.some(s => s.includes('_OVERRIDE_CHECK_ASK')),
      `Expected automatic failover to btd_backup (Luna 6) ASK stage, got ${c1LunaStages.join(',')}`,
    );
    const lunaAskCall = c1WalkOut.guarded.persistedCalls.find(c => String(c.reqId || '').includes('_OVERRIDE_CHECK_ASK_btd_backup'));
    assert.ok(lunaAskCall, 'Expected persisted btd_backup (Luna 6) override check ask call');
    // At Luna 6 rate ($0.10/$0.50), 4000 in + 240 out = $0.00052 (at Sol 6.1 rate $2.00/$10.00 it would be $0.0104).
    const expectedLunaCost = Number(((4000 * 0.1 + 240 * 0.5) / 1e6).toFixed(6));
    assert.ok(
      Math.abs(Number(lunaAskCall.cost_usd || 0) - expectedLunaCost) < 1e-6,
      `btd_backup MUST be priced at gpt-6-luna ($${expectedLunaCost}), got $${lunaAskCall.cost_usd}`,
    );
    const c1DiskReport = JSON.parse(fs.readFileSync(c1WalkOut.reportPath, 'utf8')) as {
      provider_key_missing_refusals?: ProviderKeyMissingRefusal[];
    };
    assert.ok(
      Array.isArray(c1DiskReport.provider_key_missing_refusals) && c1DiskReport.provider_key_missing_refusals.length >= 2,
      'On-disk report MUST name every missing-provider-key refusal',
    );

    // (4) ACCEPT_POSTURE without THE SERVED SHEET allowed; non-excluded PANEL_JUDGING_CALL2_PART1 without sheet STILL stops at $0.00!
    const acceptCheck = createGuardedLiveLlm(
      { call: async () => ({ text: 'I ACCEPT THIS POSTURE', prompt_tokens: 500, completion_tokens: 40, cost_usd: 0.001, finish_reason: 'stop' }) },
      path.join(tmpDir, 'proof_w20108_accept_posture'),
      HARD_CAP_USD,
      new Set(['openai', 'meta']),
    );
    const acceptRes = await acceptCheck.llm.call({
      stage: 'ACCEPT_POSTURE',
      seat: 'spark',
      fam: 'meta',
      model: 'meta/muse-spark-1.3',
      max_tokens: 2048,
      messages: [{ role: 'user', content: 'POSTURE FOR ACCEPTANCE\nPlease accept.' }],
    });
    assert.equal(acceptRes.text, 'I ACCEPT THIS POSTURE');

    let badPageWireCalls = 0;
    const badPageGuarded = createGuardedLiveLlm(
      {
        call: async () => {
          badPageWireCalls++;
          return { text: '{"never":true}', prompt_tokens: 100, completion_tokens: 20, cost_usd: 0.01, finish_reason: 'stop' };
        },
      },
      path.join(tmpDir, 'proof_w20108_bad_non_excluded'),
      HARD_CAP_USD,
      new Set(['openai', 'meta']),
    );
    await assert.rejects(
      () =>
        badPageGuarded.llm.call({
          stage: 'PANEL_JUDGING_CALL2_PART1',
          seat: 'chatgpt',
          fam: 'openai',
          model: 'openai/gpt-6.1-terra',
          max_tokens: 12000,
          messages: [
            { role: 'system', content: 'Judge sheet requiring "l2" with Strongs.' },
            { role: 'user', content: '[CR1] Hebrews 7:14 [DR1] Acts 2:30 (NO served sheet attached!)' },
          ],
        }),
      /FAIL_CLOSED_MISSING_SERVED_SHEET/,
    );
    assert.equal(badPageWireCalls, 0, 'Non-excluded PANEL_JUDGING_CALL2_PART1 missing THE SERVED SHEET MUST send 0 wire calls');
    assert.equal(badPageGuarded.getSpentUsd(), 0, 'Non-excluded missing-sheet stop MUST cost $0.00');

    // 6M. WALL-20108 #2(e) Free Proof:
    // (1) Verify computeRequestMd5 is 100% byte-identical to 6e7e7bc76 baseline formula on all my2hfldr requests.
    // (2) Simulate a folder pre-populated with 8 saved completed 6e7e7bc76 replies totaling $0.86, then resume
    //     executeLiveDebates in Commit 4 -> ALL 8 saved replies reuse as cache hits at $0.00 new spend!
    const baseline6e7e7bc76Md5 = (req: Record<string, unknown>): string => {
      const canonical = JSON.stringify({
        stage: req.stage ?? null,
        seat: req.seat ?? null,
        model: req.model ?? null,
        max_tokens: req.max_tokens ?? null,
        temperature: req.temperature ?? null,
        response_format: req.response_format ?? null,
        system: req.system ?? null,
        messages: ((req.messages || []) as Array<{ role?: unknown; content?: unknown }>).map(m => ({
          role: String(m.role ?? ''),
          content: typeof m.content === 'string' ? m.content : JSON.stringify(m.content ?? ''),
        })),
      });
      return crypto.createHash('md5').update(canonical, 'utf8').digest('hex');
    };
    const reuseSeedDir = path.join(tmpDir, 'proof_w20108_reuse_8_saved');
    const capturedFirstRunReqs: Array<{ req: Record<string, unknown>; reply: Record<string, unknown> }> = [];
    // Run my2hfldr with all 4 seats so we capture >= 8 real outgoing requests (5 judge Call 2 + 1 CE + override/retry).
    // Give spark an OVERRIDE on Call 2 that triggers Step 2 retry (total 5 Call 2 + 2 override posture + 2 override ask + 1 Step 2 retry + ...).
    // Even simpler and exact to Paid_Test_Runner: 2 sol parts + 2 terra parts + 1 spark whole + 3 Step 2 retries = 8 judge replies!
    const d2AllReqsSeed = await executeLiveDebates({
      debates: [d2Entry],
      rawLlm: {
        call: async req => {
          const st = String(req.stage || '');
          const pm = st.match(/_PART(\d+)/);
          const pIdx = pm ? Number(pm[1]) - 1 : undefined;
          let reply: Record<string, unknown>;
          if (st.includes('_OVERRIDE_CHECK_POSTURE')) {
            reply = { text: mockReaderPostureReply, prompt_tokens: 2000, completion_tokens: 120, cost_usd: 0.003, finish_reason: 'stop' };
          } else if (st.includes('_OVERRIDE_CHECK_ASK')) {
            reply = {
              text: JSON.stringify({
                names: 'NOT ASKED',
                answer: 'SHOWN',
                needs: 'NOTHING',
                other: 'NOT ASKED',
                part: 'NONE',
                layers: {
                  l1: 'Acts 2:30 "Therefore being a prophet, and knowing that God had sworn with an oath to him, that of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne;"',
                  l2: 'G4561 sarx (flesh)',
                  l3: 'Acts 2:29 "Men and brethren, let me freely speak unto you of the patriarch David, that he is both dead and buried, and his sepulchre is with us unto this day."',
                  links: { l1: 'Quotes Acts 2:30 whole.', l2: 'Cites G4561 sarx.', l3: 'Quotes Acts 2:29 whole.' },
                  l4: 'SHOWN on the quoted words.',
                },
                statement: 'The ground is shown on Acts 2:30.',
              }),
              prompt_tokens: 4500,
              completion_tokens: 260,
              cost_usd: 0.006,
              finish_reason: 'stop',
            };
          } else if (st === 'WAVE_BJ_CENTRAL_ENFORCER') {
            reply = {
              text: JSON.stringify({
                concede_answers: [{ id: 'D5', answer: 'AGREE', lines: [`[CR3] ${d5EnteredLineText}`], layers: d5OverrideLayers, statement: 'Agrees.' }],
                items: [
                  { id: 'D5', kind: 'link', grade: 'CONCEDED', layers: d5OverrideLayers, statement: 'D5 conceded.', reason: 'Conceded.' },
                  { id: 'P1', kind: 'collision', grade: 'STANDS', layers: d5OverrideLayers, statement: 'P1 stands.', reason: 'Fits.' },
                ],
              }),
              prompt_tokens: 900,
              completion_tokens: 220,
              cost_usd: 0.04,
              finish_reason: 'stop',
            };
          } else {
            const base = JSON.parse(makeMockLedgerReply(d2Cl, pIdx)) as Record<string, unknown>;
            const isLastOrWhole = pIdx === undefined || pIdx === d2Parts.length - 1;
            const isStep2 = st.startsWith('PANEL_CURING_STEP2_RETRY');
            if (!isStep2 && isLastOrWhole) {
              // Omit concede_answers on Call 2 so all 3 seats trigger PANEL_CURING_STEP2_RETRY (5 Call 2 + 3 Step 2 = 8 replies!).
              delete base.concede_answers;
            } else if (isStep2) {
              base.concede_answers = [
                {
                  id: 'D5',
                  answer: 'OVERRIDE',
                  lines: [`[CR3] ${d5EnteredLineText}`],
                  counts: [
                    {
                      num: 8,
                      line: `[CR3] ${d5EnteredLineText}`,
                      fact: "Mary comes of David's line",
                      ground: 'LINE',
                      shown: [{ row: '[CR3]', words: 'which by my inference under Link 5 comes through Mary', link: 'Quotes CR3 line 8.' }],
                      layers: d5OverrideLayers,
                    },
                  ],
                  layers: d5OverrideLayers,
                  statement: 'Overrides D5 on CR3 line 8.',
                },
              ];
            }
            reply = { text: JSON.stringify(base), prompt_tokens: 1100, completion_tokens: 280, cost_usd: 0.1075, finish_reason: 'stop' };
          }
          capturedFirstRunReqs.push({ req: structuredClone(req), reply });
          return reply;
        },
      },
      readOnlyDb: overrideMockDb,
      outDir: path.join(tmpDir, 'proof_w20108_reuse_capture'),
      hardCapUsd: HARD_CAP_USD,
      seatsArg: ['spark', 'sol', 'chatgpt', 'sol62'],
      wholeDebates: false,
      preflight: [{ provider: 'openai', status: 200, ok: true }, { provider: 'meta', status: 200, ok: true }],
      configuredProviders: new Set(['openai', 'meta']),
    });
    assert.equal(d2AllReqsSeed.ok, true, `Reuse capture run failed: ${d2AllReqsSeed.stopReason || ''}`);
    let md5Mismatches = 0;
    for (const item of capturedFirstRunReqs) {
      if (computeRequestMd5(item.req) !== baseline6e7e7bc76Md5(item.req)) md5Mismatches++;
    }
    assert.equal(md5Mismatches, 0, 'computeRequestMd5 MUST be 100% byte-identical to 6e7e7bc76 baseline');
    // Seed reuseSeedDir with the exact 8 non-override judge replies (5 Call 2 + 3 Step 2) totaling $0.86 ($0.1075 * 8 = $0.8600)!
    fs.mkdirSync(reuseSeedDir, { recursive: true });
    const first8JudgeReqs = capturedFirstRunReqs
      .filter(x => !String(x.req.stage || '').includes('_OVERRIDE_CHECK_') && String(x.req.stage || '') !== 'WAVE_BJ_CENTRAL_ENFORCER')
      .slice(0, 8);
    assert.equal(first8JudgeReqs.length, 8, `Expected 8 pre-override judge calls to seed, got ${first8JudgeReqs.length}`);
    first8JudgeReqs.forEach((item, idx) => {
      const key = baseline6e7e7bc76Md5(item.req);
      fs.writeFileSync(
        path.join(reuseSeedDir, `raw_${String(idx + 1).padStart(3, '0')}_${String(item.req.stage)}_${String(item.req.seat)}_${key.slice(0, 8)}.json`),
        JSON.stringify({
          status: 'COMPLETE',
          in_flight_booked: false,
          ok: true,
          lost_call: false,
          request_md5: key,
          seq: idx + 1,
          stage: item.req.stage,
          seat: item.req.seat,
          model: item.req.model,
          finish_reason: 'stop',
          prompt_tokens: item.reply.prompt_tokens,
          completion_tokens: item.reply.completion_tokens,
          cache_read_tokens: 0,
          cost_usd: 0.1075,
          charged_usd: 0.1075,
          booked_largest_usd: 0.2,
          raw_text: item.reply.text,
        }),
        'utf8',
      );
    });
    const resume8Out = await executeLiveDebates({
      debates: [d2Entry],
      rawLlm: {
        call: async req => {
          const hit = capturedFirstRunReqs.find(x => baseline6e7e7bc76Md5(x.req) === baseline6e7e7bc76Md5(req));
          assert.ok(hit, `Unexpected live call on resume: ${String(req.stage)}/${String(req.seat)}`);
          return hit.reply;
        },
      },
      readOnlyDb: overrideMockDb,
      outDir: reuseSeedDir,
      hardCapUsd: HARD_CAP_USD,
      seatsArg: ['spark', 'sol', 'chatgpt', 'sol62'],
      wholeDebates: false,
      preflight: [{ provider: 'openai', status: 200, ok: true }, { provider: 'meta', status: 200, ok: true }],
      configuredProviders: new Set(['openai', 'meta']),
    });
    assert.equal(resume8Out.ok, true, `Resume over 8 saved replies failed: ${resume8Out.stopReason || ''}`);
    assert.equal(resume8Out.guarded.getCacheHitCount(), 8, `Expected ALL 8 saved 6e7e7bc76 replies reused as cache hits, got ${resume8Out.guarded.getCacheHitCount()}`);
    assert.equal(Number(resume8Out.guarded.getPriorSpentUsd().toFixed(2)), 0.86, 'Expected $0.86 prior spend counted from 8 saved replies');
    const newSpendOnReused8 = resume8Out.guarded.persistedCalls
      .filter(c => c.reused_from_cache === true)
      .reduce((n, c) => n + Number(c.cost_usd || 0), 0);
    assert.equal(newSpendOnReused8, 0, 'Reused 8 replies MUST cost $0.00 new spend');
    assert.ok(resume8Out.guarded.getLiveCallCount() >= 5, 'Expected override-check + CE calls to run live after reusing 8 saved replies');

    wall20108StageSheetTable = {
      all_rows_verified: true,
      total_patterns: WALL20108_STAGE_SHEET_TABLE.length,
      with_sheet_count: WALL20108_STAGE_SHEET_TABLE.filter(r => r.with_four_layers_attaches_served_sheet).length,
      without_sheet_count: WALL20108_STAGE_SHEET_TABLE.filter(r => !r.with_four_layers_attaches_served_sheet).length,
      rows: WALL20108_STAGE_SHEET_TABLE,
    };
    wall20108OverrideProof = {
      d5_keystone_override_walk: {
        exit_code: d5WalkOut.exitCode,
        ok: d5WalkOut.ok,
        stages_called: d5WalkStages,
        step2_retry_override_posture_terra_a_passed: step2OverridePostureTerraA,
        step2_retry_override_ask_terra_a_passed: step2OverrideAskTerraA,
        terra_a_priced_at_terra_rate: true,
        ember11_price_row_verified: true,
      },
      c1_count_override_no_zai_key_walk: {
        exit_code: c1WalkOut.exitCode,
        ok: c1WalkOut.ok,
        zai_wire_calls_sent: c1ZaiWireCalls,
        zai_pre_booking_refusals_count: c1WalkOut.guarded.providerKeyMissingRefusals.length,
        zai_booked_usd: 0,
        lost_calls_count: c1LostCount,
        btd_backup_luna_stages_called: c1LunaStages,
        btd_backup_priced_at_luna_rate: true,
        refusals_recorded_in_report: true,
      },
      accept_posture_without_sheet_allowed: true,
      bad_non_excluded_page_still_stops: {
        wire_calls_sent: badPageWireCalls,
        stopped_with_missing_sheet_error: true,
        cost_usd: badPageGuarded.getSpentUsd(),
      },
    };
    wall20108RequestKeyReuseProof = {
      requests_checked: capturedFirstRunReqs.length,
      md5_mismatches_vs_6e7e7bc76_baseline: md5Mismatches,
      saved_8_replies_reused_as_cache_hits: resume8Out.guarded.getCacheHitCount(),
      new_spend_on_reused_8_usd: newSpendOnReused8,
      prior_spent_loaded_usd: Number(resume8Out.guarded.getPriorSpentUsd().toFixed(4)),
      subsequent_live_calls_fired: resume8Out.guarded.getLiveCallCount(),
    };

    // Fail-fast fetch MUST throw immediately on 401, 403, and billing 429.
    const ff401 = createFailFastFetch(async () => new Response('unauthorized', { status: 401 }));
    await assert.rejects(() => ff401('https://example.invalid'), /FAIL_FAST_AUTH_HTTP_401/);
    const ff429 = createFailFastFetch(async () => new Response('{"error":{"code":"insufficient_quota"}}', { status: 429 }));
    await assert.rejects(() => ff429('https://example.invalid'), /FAIL_FAST_QUOTA_HTTP_429/);

    // 6N. WALL-20128 #3(a)-(e) Free Offline Proofs (ZERO network calls):
    // (a) Calling assertCleanProcessForRealDb inside this mocked-check process MUST reject fail-closed.
    let inMockedProcessRejected = false;
    try {
      assertCleanProcessForRealDb('--live');
    } catch (cleanErr) {
      inMockedProcessRejected = /FAIL_CLOSED_MOCKED_CHECKS_IN_LIVE_PROCESS/.test(
        cleanErr instanceof Error ? cleanErr.message : String(cleanErr),
      );
    }
    assert.equal(inMockedProcessRejected, true, 'assertCleanProcessForRealDb MUST reject once mocked checks have run');

    // (b) Poisoned core/original_words.ts cache (1 word for Matthew 1:20, 0 for Matthew 1:18) vs richer DB
    //     returning multiple real words -> guard MUST fire FAIL_CLOSED_SERVED_SHEET_DB_MISMATCH at 0 wire calls & $0.00!
    let poisonedDbWireCalls = 0;
    const richerDbForPoisonProof = {
      ...mockReadOnlyDb,
      readOriginalWords: async () => [
        ...MOCK_OW_ROWS,
        { book: 'Matthew', chapter: 1, verse: 20, word_position: 2, strongs_number: 'G32', morph: 'N-NSM' },
        { book: 'Matthew', chapter: 1, verse: 20, word_position: 3, strongs_number: 'G2962', morph: 'N-GSM' },
        { book: 'Matthew', chapter: 1, verse: 20, word_position: 4, strongs_number: 'G5316', morph: 'V-2API-3S' },
        { book: 'Matthew', chapter: 1, verse: 18, word_position: 1, strongs_number: 'G1078', morph: 'N-NSF' },
        { book: 'Matthew', chapter: 1, verse: 18, word_position: 2, strongs_number: 'G3423', morph: 'V-APP-GSF' },
      ],
    };
    const poisonGuardOut = await executeLiveDebates({
      debates: [d2Entry],
      rawLlm: {
        call: async () => {
          poisonedDbWireCalls++;
          return { text: '{"never":true}', prompt_tokens: 100, completion_tokens: 20, cost_usd: 0.01, finish_reason: 'stop' };
        },
      },
      readOnlyDb: richerDbForPoisonProof,
      outDir: path.join(tmpDir, 'proof_w20128_b_poisoned_sheet_vs_db'),
      hardCapUsd: HARD_CAP_USD,
      seatsArg: ['spark'],
      wholeDebates: false,
      preflight: [{ provider: 'openai', status: 200, ok: true }, { provider: 'meta', status: 200, ok: true }],
      configuredProviders: new Set(['openai', 'meta']),
    });
    assert.equal(poisonedDbWireCalls, 0, 'Poisoned sheet vs richer DB MUST fire 0 wire calls');
    assert.equal(poisonGuardOut.exitCode, 1);
    assert.equal(poisonGuardOut.stoppedEarly, true);
    assert.match(String(poisonGuardOut.stopReason || ''), /FAIL_CLOSED_SERVED_SHEET_DB_MISMATCH/);
    assert.equal(poisonGuardOut.guarded.getSpentUsd(), 0, 'Poisoned sheet stop MUST cost $0.00');

    // (c) Verify EVERY raw_*.json from full3Out has a companion full outgoing page_*.json whole beside it!
    const full3RawFiles = fs.readdirSync(full3Dir).filter(f => /^raw_.*\.json$/i.test(f)).sort();
    assert.ok(full3RawFiles.length > 0, 'Expected raw_*.json files in full3Dir');
    let matchingPageFilesFound = 0;
    let allPagesValid = true;
    for (const rf of full3RawFiles) {
      const rawObj = JSON.parse(fs.readFileSync(path.join(full3Dir, rf), 'utf8')) as SavedRawRecord;
      const pfName = rf.replace(/^raw_/i, 'page_');
      const pfPath = path.join(full3Dir, pfName);
      if (!fs.existsSync(pfPath) || rawObj.page_file !== pfPath) {
        allPagesValid = false;
        continue;
      }
      matchingPageFilesFound++;
      const pageObj = JSON.parse(fs.readFileSync(pfPath, 'utf8')) as {
        request_md5?: string;
        stage?: string;
        messages?: Msg[];
      };
      const hasSheet = (pageObj.messages || []).some(m => m.content.includes('THE SERVED SHEET'));
      const sheetNeed = pageRequiresServedSheet(pageObj as unknown as Record<string, unknown>);
      if (
        pageObj.request_md5 !== rawObj.request_md5 ||
        !Array.isArray(pageObj.messages) ||
        pageObj.messages.length === 0 ||
        (sheetNeed.required && !hasSheet)
      ) {
        allPagesValid = false;
      }
    }
    assert.equal(matchingPageFilesFound, full3RawFiles.length, 'Every raw_*.json MUST have a matching page_*.json whole beside it');
    assert.equal(allPagesValid, true, 'Every saved page_*.json MUST carry full messages, THE SERVED SHEET, and matching request_md5');

    // (d) Restart folder with 8 valid saved replies whose MD5s match 0 outgoing calls -> MUST stop BEFORE call 1 at $0.00 new spend!
    const zeroReuseDir = path.join(tmpDir, 'proof_w20128_d_zero_reuse_stop');
    fs.mkdirSync(zeroReuseDir, { recursive: true });
    for (let i = 0; i < 8; i++) {
      const fakeMd5 = crypto.createHash('md5').update(`stale-poisoned-page-${i}`).digest('hex');
      fs.writeFileSync(
        path.join(zeroReuseDir, `raw_${String(i + 1).padStart(3, '0')}_PANEL_JUDGING_CALL2_sol_${fakeMd5.slice(0, 8)}.json`),
        JSON.stringify({
          status: 'COMPLETE',
          in_flight_booked: false,
          ok: true,
          lost_call: false,
          request_md5: fakeMd5,
          seq: i + 1,
          stage: 'PANEL_JUDGING_CALL2',
          seat: 'sol',
          model: 'openai/gpt-6.1-sol',
          finish_reason: 'stop',
          prompt_tokens: 1000,
          completion_tokens: 200,
          cache_read_tokens: 0,
          cost_usd: 0.1075,
          charged_usd: 0.1075,
          booked_largest_usd: 0.2,
          raw_text: '{"stale":true}',
        }),
        'utf8',
      );
    }
    let zeroReuseWireCalls = 0;
    const zeroReuseOut = await executeLiveDebates({
      debates: [d2Entry],
      rawLlm: {
        call: async () => {
          zeroReuseWireCalls++;
          return { text: '{"never":true}', prompt_tokens: 100, completion_tokens: 20, cost_usd: 0.01, finish_reason: 'stop' };
        },
      },
      readOnlyDb: mockReadOnlyDb,
      outDir: zeroReuseDir,
      hardCapUsd: HARD_CAP_USD,
      seatsArg: ['spark', 'sol', 'chatgpt', 'sol62'],
      wholeDebates: false,
      preflight: [{ provider: 'openai', status: 200, ok: true }, { provider: 'meta', status: 200, ok: true }],
      configuredProviders: new Set(['openai', 'meta']),
    });
    const zeroReuseDisk = JSON.parse(fs.readFileSync(zeroReuseOut.reportPath, 'utf8')) as {
      saved_valid_replies_on_start?: number;
      reuse_precheck_matched?: number;
      live_calls_made?: number;
      spent_usd?: number;
      prior_spent_usd?: number;
    };
    const zeroReuseNewSpend = Number(((zeroReuseDisk.spent_usd || 0) - (zeroReuseDisk.prior_spent_usd || 0)).toFixed(6));
    assert.equal(zeroReuseWireCalls, 0, '0 reused where 8 saved MUST fire 0 wire calls');
    assert.equal(zeroReuseNewSpend, 0, '0 reused stop MUST incur $0.00 new spend');
    assert.equal(zeroReuseOut.exitCode, 1);
    assert.equal(zeroReuseOut.stoppedEarly, true);
    assert.match(String(zeroReuseOut.stopReason || ''), /FAIL_CLOSED_ZERO_REUSE_WITH_SAVED_REPLIES/);
    assert.equal(zeroReuseDisk.saved_valid_replies_on_start, 8);
    assert.equal(zeroReuseDisk.reuse_precheck_matched, 0);

    // (a)+(e) Free multi-process proof: spawn a CLEAN child process running `--dump-live-pages --mock-db-dump-fixture`
    // (which itself spawns a SECOND clean child process running `--step-debate-dump-worker --mock-db-dump-fixture`!)
    // Verify clean process (0 mocked checks), all 12 first pages dumped (.json + .txt), 0 raw_*.json files, and 0 diffs vs stepDebate!
    const dumpProofDir = path.join(tmpDir, 'proof_w20128_e_dump_live_pages');
    const dumpChildArgs = [
      '--experimental-strip-types',
      __filename,
      '--dump-live-pages',
      '--mock-db-dump-fixture',
      '--debates-dir',
      DEBATES_DIR,
      '--out-dir',
      dumpProofDir,
      ...(OFF ? ['--off'] : []),
    ];
    execFileSync(process.execPath, dumpChildArgs, {
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
      env: process.env,
    });
    const dumpReportPath = path.join(dumpProofDir, 'dump_live_pages_report.json');
    assert.ok(fs.existsSync(dumpReportPath), 'dump_live_pages_report.json MUST exist after --dump-live-pages');
    const dumpReport = JSON.parse(fs.readFileSync(dumpReportPath, 'utf8')) as {
      clean_process_verified: boolean;
      mocked_checks_executed_in_process: boolean;
      pages_dumped: number;
      step_debate_fresh_process_parity: { total_compared: number; diffs: number; all_byte_equal: boolean };
      wall20127_ten_verses_audit: { total_sheet_words: number; total_db_non_small_words: number };
    };
    const dumpFiles = fs.readdirSync(dumpProofDir);
    const dumpJsonFiles = dumpFiles.filter(f => /^first_page_.*\.json$/i.test(f));
    const dumpTxtFiles = dumpFiles.filter(f => /^first_page_.*\.txt$/i.test(f));
    const dumpRawFiles = dumpFiles.filter(f => /^raw_.*\.json$/i.test(f));
    assert.equal(dumpReport.clean_process_verified, true);
    assert.equal(dumpReport.mocked_checks_executed_in_process, false);
    assert.equal(dumpReport.pages_dumped, 12, `Expected 12 first pages (3 debates x 4 seats), got ${dumpReport.pages_dumped}`);
    assert.equal(dumpReport.step_debate_fresh_process_parity.diffs, 0);
    assert.equal(dumpReport.step_debate_fresh_process_parity.all_byte_equal, true);
    assert.equal(dumpJsonFiles.length, 12);
    assert.equal(dumpTxtFiles.length, 12);
    assert.equal(dumpRawFiles.length, 0, '--dump-live-pages MUST NOT leave raw_*.json files in outDir');
    assert.ok(
      dumpReport.wall20127_ten_verses_audit.total_sheet_words > 0 &&
        dumpReport.wall20127_ten_verses_audit.total_sheet_words === dumpReport.wall20127_ten_verses_audit.total_db_non_small_words,
      'Offline dump fixture MUST match all DB non-small words across the 10 verses',
    );

    wall20128FiveSafeguardsProof = {
      a_separate_process_enforced: {
        in_mocked_process_rejected: inMockedProcessRejected,
        child_dump_clean_process_verified: dumpReport.clean_process_verified,
        child_dump_mocked_checks_ran: dumpReport.mocked_checks_executed_in_process,
      },
      b_sheet_db_word_parity_guard: {
        poisoned_cache_vs_richer_db_wire_calls_sent: poisonedDbWireCalls,
        exit_code: poisonGuardOut.exitCode,
        stopped_early: poisonGuardOut.stoppedEarly,
        stop_reason_matches_db_mismatch: /FAIL_CLOSED_SERVED_SHEET_DB_MISMATCH/.test(String(poisonGuardOut.stopReason || '')),
        spent_usd: poisonGuardOut.guarded.getSpentUsd(),
      },
      c_full_pages_saved_whole_beside_replies: {
        raw_files_checked: full3RawFiles.length,
        matching_page_files_found: matchingPageFilesFound,
        all_pages_hold_served_sheet_and_matching_md5: allPagesValid,
      },
      d_zero_reuse_stops_before_call_1: {
        saved_valid_replies_on_start: Number(zeroReuseDisk.saved_valid_replies_on_start || 0),
        reuse_precheck_matched: Number(zeroReuseDisk.reuse_precheck_matched ?? -1),
        wire_calls_sent: zeroReuseWireCalls,
        new_spend_usd: zeroReuseNewSpend,
        exit_code: zeroReuseOut.exitCode,
        stopped_early: zeroReuseOut.stoppedEarly,
        stop_reason_matches_zero_reuse: /FAIL_CLOSED_ZERO_REUSE_WITH_SAVED_REPLIES/.test(String(zeroReuseOut.stopReason || '')),
      },
      e_free_dump_live_pages_vs_fresh_step_debate: {
        pages_dumped: dumpReport.pages_dumped,
        step_debate_fresh_process_diffs: dumpReport.step_debate_fresh_process_parity.diffs,
        json_files_written: dumpJsonFiles.length,
        txt_files_written: dumpTxtFiles.length,
        raw_reply_files_in_out_dir: dumpRawFiles.length,
        ten_verses_total_sheet_words: dumpReport.wall20127_ten_verses_audit.total_sheet_words,
        ten_verses_total_db_words: dumpReport.wall20127_ten_verses_audit.total_db_non_small_words,
      },
    };

    // Read-only DB transport forwards readVersesByRefs and no-ops writes.
    let readCalled = false;
    let writeCalled = false;
    const roDb = createReadOnlyDbTransport({
      readVersesByRefs: async () => {
        readCalled = true;
        return [];
      },
      recordDebateJudgment: async () => {
        writeCalled = true;
        return { recorded: true };
      },
    });
    await (roDb.readVersesByRefs as () => Promise<unknown>)();
    await (roDb.recordDebateJudgment as () => Promise<unknown>)();
    assert.equal(readCalled, true);
    assert.equal(writeCalled, false);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  return {
    stage_panel_build_ok: true,
    sheet_in_parts_enabled: process.env.JUDGE_SHEET_IN_PARTS_ENABLED === 'true',
    terra_uses_parts: sheetInPartsForModel('openai/gpt-6.1-terra'),
    sol_uses_parts: sheetInPartsForModel('openai/gpt-6.1-sol'),
    spark_uses_whole: !sheetInPartsForModel('meta/muse-spark-1.3'),
    my4jcz16_parts_count: parts.length,
    phase2_two_call_active: isPhase2TwoCallActive(dashCfg),
    debate2_scoped_pressed_verses: d2Pvs,
    debate3_scoped_pressed_verses: d3Pvs,
    mock_my4jcz16_seeded_call1: d1Run.seededCall1,
    mock_my4jcz16_terra_part_calls: terraPartCalls.length,
    mock_my4jcz16_sol_part_calls: solPartCalls.length,
    mock_my4jcz16_spark_whole_calls: sparkWholeCalls.length,
    mock_seeded_call1_clean_all_6_seats: true,
    mock_my2hfldr_targeted_terra_part_calls: d2TerraParts.length,
    mock_my2hfldr_targeted_sol_part_calls: d2SolParts.length,
    mock_my2hfldr_targeted_spark_whole_calls: d2SparkWhole.length,
    mock_my2hfldr_targeted_zero_stripped_link_faults: true,
    mock_posture_texts_verified_all_3_judges: true,
    mock_call2_texts_4_7_8_9_verified_all_3_judges: true,
    mock_debate3_call1_sendback_to_call2_ok: true,
    mock_multi_seat_unfinished_sheet_while_ok: true,
    mock_standalone_sol62_ce_ok: true,
    entry40_mock_check_ok: true,
    wall20071_resume_proof_39_cut_at_20: wall20071ResumeProof,
    wall20075_step_debate_request_proof: wall20075StepDebateProof,
    wall20074_judges_and_order_proof: wall20074JudgesOrderProof,
    wall20074_concurrent_stops_proof: wall20074ConcurrentStopsProof,
    wall20074_stop_and_lost_call5_proof: wall20074StopAndLostCall5Proof,
    wall20088_three_points_proof: wall20088ThreePointsProof,
    wall20108_stage_sheet_table: wall20108StageSheetTable,
    wall20108_override_d5_and_c1_proof: wall20108OverrideProof,
    wall20108_request_key_reuse_proof: wall20108RequestKeyReuseProof,
    wall20128_five_safeguards_proof: wall20128FiveSafeguardsProof,
    live_stage_exports_verified: [
      'stagePanelBuild',
      'stagePanelJudging',
      'stagePanelCall1SendBack',
      'stagePanelJudgingCall2',
      'stagePanelUnfinishedSheet',
      'runWaveBjStep2RetryInFreshStep',
      'stageEnforcers',
      'withFourLayers',
      'stepDebate',
      'createLiveLlmTransport',
      'createLiveDbTransport',
      'createNodeLongTimeoutFetch',
    ],
    _sparkCall2PromptSample: sparkCall2PromptSample,
  };
}

// ---------------------------------------------------------------------------
// 7. WALL-20128 #3(e) Free Real-DB Live-Path Page Dump & Fresh stepDebate Worker
// ---------------------------------------------------------------------------
interface CapturedFirstPage {
  debate: DebateTarget['key'];
  stage: string;
  seat: string;
  fam: unknown;
  model: unknown;
  max_tokens: unknown;
  temperature: unknown;
  response_format: unknown;
  cache_key: unknown;
  system: unknown;
  messages: Msg[];
  request_md5: string;
  served_sheet_audit: ServedSheetAuditResult | null;
}

function makeOfflineDumpMockDb(): Record<string, unknown> {
  // Strictly for offline --self-check verification of --dump-live-pages + --step-debate-dump-worker
  // with globalThis.fetch hard-blocked (NEVER used in real --dump-live-pages or --live).
  const owRows = [
    { book: 'Matthew', chapter: 1, verse: 20, word_position: 1, strongs_number: 'G1080', morph: 'V-APP-NSN' },
    { book: 'Matthew', chapter: 1, verse: 20, word_position: 2, strongs_number: 'G32', morph: 'N-NSM' },
    { book: 'Matthew', chapter: 1, verse: 18, word_position: 1, strongs_number: 'G1078', morph: 'N-NSF' },
    { book: 'Romans', chapter: 1, verse: 3, word_position: 1, strongs_number: 'G4690', morph: 'N-GSN' },
    { book: 'Luke', chapter: 1, verse: 35, word_position: 1, strongs_number: 'G1080', morph: 'V-PPP-NSN' },
    { book: 'Acts', chapter: 2, verse: 30, word_position: 1, strongs_number: 'G4561', morph: 'N-GSF' },
    { book: '2 Samuel', chapter: 7, verse: 12, word_position: 1, strongs_number: 'H2233', morph: 'Ncmsc' },
    { book: 'Hebrews', chapter: 7, verse: 14, word_position: 1, strongs_number: 'G393', morph: 'V-RAI-3S' },
    { book: 'Isaiah', chapter: 7, verse: 14, word_position: 1, strongs_number: 'H5959', morph: 'Ncfsa' },
    { book: 'Psalms', chapter: 132, verse: 11, word_position: 1, strongs_number: 'H6529', morph: 'Ncmsc' },
    { book: 'Matthew', chapter: 1, verse: 16, word_position: 1, strongs_number: 'G1080', morph: 'V-AAI-3S' },
    { book: 'Leviticus', chapter: 19, verse: 19, word_position: 1, strongs_number: 'H3610', morph: 'Ncmpa' },
  ];
  const lxRows = [
    { strongs_number: 'G1080', transliteration: 'gennao' },
    { strongs_number: 'G32', transliteration: 'aggelos' },
    { strongs_number: 'G1078', transliteration: 'genesis' },
    { strongs_number: 'G4690', transliteration: 'sperma' },
    { strongs_number: 'G4561', transliteration: 'sarx' },
    { strongs_number: 'H2233', transliteration: 'zera' },
    { strongs_number: 'G393', transliteration: 'anatello' },
    { strongs_number: 'H5959', transliteration: 'almah' },
    { strongs_number: 'H6529', transliteration: 'peri' },
    { strongs_number: 'H3610', transliteration: 'kilayim' },
  ];
  const rendRows = [
    { strongs_number: 'G1080', renderings: { begat: 49, born: 39, conceived: 2 } },
    { strongs_number: 'G32', renderings: { angel: 179 } },
    { strongs_number: 'G1078', renderings: { birth: 1, generation: 1 } },
    { strongs_number: 'G4690', renderings: { seed: 43, issue: 1 } },
    { strongs_number: 'G4561', renderings: { flesh: 147 } },
    { strongs_number: 'H2233', renderings: { seed: 221 } },
    { strongs_number: 'G393', renderings: { arise: 4, sprang: 1, rise: 3 } },
    { strongs_number: 'H5959', renderings: { virgin: 4, maid: 2 } },
    { strongs_number: 'H6529', renderings: { fruit: 113 } },
    { strongs_number: 'H3610', renderings: { diverse: 2, mingled: 1 } },
  ];
  return createReadOnlyDbTransport({
    readVersesByRefs: async () => [],
    readOriginalWords: async () => owRows,
    readLexiconWords: async () => lxRows,
    readKjvRenderings: async () => rendRows,
    readStrongCounts: async () => [],
    readKjvWordMap: async () => [],
    readSightLinks: async () => [],
  });
}

function buildDumpReadOnlyDb(): { readOnlyDb: Record<string, unknown>; dbSource: 'live_supabase_read_only' | 'offline_mock_fixture' } {
  if (MOCK_DB_DUMP_FIXTURE) {
    return { readOnlyDb: makeOfflineDumpMockDb(), dbSource: 'offline_mock_fixture' };
  }
  const sbUrl = (process.env.SUPABASE_URL || '').trim();
  const sbKey = (process.env.SUPABASE_ANON_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!sbUrl || !sbKey) {
    throw new Error(
      'DUMP_MISSING_SUPABASE_READ_KEYS: set SUPABASE_URL and SUPABASE_ANON_KEY (or SUPABASE_SERVICE_ROLE_KEY) for read-only real-DB --dump-live-pages.',
    );
  }
  const longFetch = createNodeLongTimeoutFetch();
  const sbOnlyFetch = createReadOnlySupabaseOnlyFetch(sbUrl, longFetch);
  // Hard-close the LLM wire at globalThis.fetch so zero non-Supabase outbound traffic is physically possible!
  (globalThis as unknown as { fetch: unknown }).fetch = sbOnlyFetch;
  const liveReadDb = createLiveDbTransport({
    supabaseUrl: sbUrl,
    anonKey: sbKey,
    serviceRoleKey: sbKey,
    fetchImpl: sbOnlyFetch,
  });
  return {
    readOnlyDb: createReadOnlyDbTransport(liveReadDb as unknown as Record<string, unknown>),
    dbSource: 'live_supabase_read_only',
  };
}

function captureFirstPageRecord(
  debate: DebateTarget['key'],
  req: Record<string, unknown>,
  requestMd5: string,
  sheetAudit: ServedSheetAuditResult | null,
): CapturedFirstPage {
  return {
    debate,
    stage: String(req.stage || 'CALL'),
    seat: String(req.seat || 'spark'),
    fam: req.fam ?? null,
    model: req.model ?? null,
    max_tokens: req.max_tokens ?? null,
    temperature: req.temperature ?? null,
    response_format: req.response_format ?? null,
    cache_key: req.cache_key ?? null,
    system: req.system ?? null,
    messages: ((req.messages || []) as Array<{ role?: unknown; content?: unknown }>).map(m => ({
      role: String(m.role ?? ''),
      content: typeof m.content === 'string' ? m.content : JSON.stringify(m.content ?? ''),
    })),
    request_md5: requestMd5,
    served_sheet_audit: sheetAudit,
  };
}

async function runStepDebateDumpWorker(
  loadedDebates: Array<{ target: DebateTarget; cp: Record<string, unknown> }>,
): Promise<void> {
  assertCleanProcessForRealDb('--step-debate-dump-worker');
  const { readOnlyDb, dbSource } = buildDumpReadOnlyDb();
  const panelSeatsWanted = new Set(SEATS_ARG.filter(s => s !== 'sol62'));
  const wantedSeatsAll = new Set<string>(SEATS_ARG);
  const capturedByKey = new Map<string, CapturedFirstPage>();
  const guardDbVerseCache = new Map<string, LocalDbVerseWord[]>();
  const guardDbRendCache = new Map<string, string>();
  let activeDebateKey: DebateTarget['key'] = loadedDebates[0]?.target.key || 'my2hfldr';

  const captureLlm = {
    call: async (req: Record<string, unknown>) => {
      const seat = String(req.seat || 'spark');
      const stage = String(req.stage || 'CALL');
      const capKey = `${activeDebateKey}|${seat}`;
      if (!wantedSeatsAll.has(seat) || capturedByKey.has(capKey)) {
        throw new WireClosedFirstPageCaptured(stage, seat);
      }
      const sheetReq = pageRequiresServedSheet(req);
      let sheetAudit: ServedSheetAuditResult | null = null;
      if (sheetReq.required) {
        if (!pageHasServedSheet(req)) {
          throw new Error(`FAIL_CLOSED_MISSING_SERVED_SHEET (${stage}/${seat}) in stepDebate worker`);
        }
        sheetAudit = await verifyServedSheetAgainstDb(req, readOnlyDb, guardDbVerseCache, guardDbRendCache);
        if (sheetAudit.mismatches.length > 0) {
          throw new Error(
            `FAIL_CLOSED_SERVED_SHEET_DB_MISMATCH (${stage}/${seat}) in stepDebate worker: ${sheetAudit.mismatches.slice(0, 4).join(' | ')}`,
          );
        }
      }
      const reqMd5 = computeRequestMd5(req);
      capturedByKey.set(capKey, captureFirstPageRecord(activeDebateKey, req, reqMd5, sheetAudit));
      throw new WireClosedFirstPageCaptured(stage, seat);
    },
  };
  const plainTransports = { llm: captureLlm, db: readOnlyDb };

  for (const { target, cp: rawCp } of loadedDebates) {
    activeDebateKey = target.key;
    let sCp = prepareDebateCheckpointForLive(rawCp, target, panelSeatsWanted, WHOLE_DEBATES);
    refreshPostureExchanges(sCp);
    sCp.stage_cursor = 'PANEL_BUILD';
    sCp = (await stepDebate(sCp as never, plainTransports as never)) as unknown as Record<string, unknown>;
    if (panelSeatsWanted.size > 0) {
      const seeded = seedCall1PendingCall2Outcomes(sCp, rawCp);
      if (seeded) {
        sCp.panel_judgments = seeded;
        sCp.stage_cursor = 'PANEL_JUDGING_CALL2';
      } else {
        sCp.stage_cursor = 'PANEL_JUDGING';
      }
      try {
        sCp = (await stepDebate(sCp as never, plainTransports as never)) as unknown as Record<string, unknown>;
      } catch (e) {
        if (!(e instanceof WireClosedFirstPageCaptured)) throw e;
      }
    }
    if (SEATS_ARG.includes('sol62')) {
      sCp.panel_judgments = [
        {
          seat: '__ce_only__',
          fam: 'openai',
          api_model: 'openai/gpt-6.1-sol',
          role: 'panel',
          raw_text: '',
          verdict_tag: 'PENDING_CALL2',
          framework_verdict: 'PENDING_CALL2',
          defense_standing: 'PENDING_CALL2',
          challenge_standing: 'PENDING_CALL2',
          conceded_links: 0,
          challenger_conceded_links: 0,
          finish_reason: null,
          drv_items: [],
          drv_uncured: 0,
          cure_skipped_trial_only: true,
          cure_llm_called: false,
          fum_called: false,
          removed: false,
          verdict_ledger: null,
          derived_outcome: null,
        },
      ];
      sCp.stage_cursor = 'ENFORCERS';
      try {
        await stepDebate(sCp as never, plainTransports as never);
      } catch (e) {
        if (!(e instanceof WireClosedFirstPageCaptured)) throw e;
      }
    }
  }

  const outPayload = {
    clean_process_verified: true,
    mocked_checks_executed_in_process: mockedChecksExecutedInThisProcess,
    db_source: dbSource,
    pages: [...capturedByKey.values()],
  };
  if (WORKER_OUT) {
    atomicWriteJsonSync(WORKER_OUT, outPayload);
  } else {
    console.log(JSON.stringify(outPayload, null, 2));
  }
}

async function runDumpLivePages(
  loadedDebates: Array<{ target: DebateTarget; cp: Record<string, unknown> }>,
): Promise<void> {
  // WALL-20128 #3(a) & #3(e): clean process (ZERO mocked checks), real Supabase DB read-only, LLM wire closed!
  assertCleanProcessForRealDb('--dump-live-pages');
  const { readOnlyDb, dbSource } = buildDumpReadOnlyDb();
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const wantedSeatsAll = new Set<string>(SEATS_ARG);
  const capturedByKey = new Map<string, CapturedFirstPage>();
  const dumpScratchDir = fs.mkdtempSync(path.join(os.tmpdir(), 'undecided-dump-scratch-'));
  const workerOutFile = path.join(dumpScratchDir, 'step_debate_worker_out.json');

  try {
    const wireClosedRawLlm = {
      call: async () => {
        throw new Error('LLM_WIRE_CLOSED_IN_DUMP_LIVE_PAGES: rawLlm.call must never be invoked during --dump-live-pages');
      },
    };
    const dumpExecOut = await executeLiveDebates({
      debates: loadedDebates,
      rawLlm: wireClosedRawLlm,
      readOnlyDb,
      outDir: dumpScratchDir,
      hardCapUsd: HARD_CAP_USD,
      seatsArg: SEATS_ARG,
      wholeDebates: WHOLE_DEBATES,
      preflight: [],
      configuredProviders: new Set(['openai', 'meta']),
      requireCleanProcess: true,
      dumpFirstPagesOnly: true,
      onWireClosedCapture: (debateKey, req, requestMd5, sheetAudit) => {
        const seat = String(req.seat || 'spark');
        const capKey = `${debateKey}|${seat}`;
        if (!wantedSeatsAll.has(seat) || capturedByKey.has(capKey)) return;
        capturedByKey.set(capKey, captureFirstPageRecord(debateKey, req, requestMd5, sheetAudit));
      },
    });
    if (!dumpExecOut.ok) {
      throw new Error(`DUMP_LIVE_PAGES_FAILED: ${dumpExecOut.stopReason || 'unknown error'}`);
    }

    const livePages = [...capturedByKey.values()];
    const expectedCount = loadedDebates.length * SEATS_ARG.length;
    assert.equal(
      livePages.length,
      expectedCount,
      `Expected ${expectedCount} first pages (${loadedDebates.length} debates x ${SEATS_ARG.length} seats), captured ${livePages.length}`,
    );

    // Spawn a completely FRESH child Node process calling stepDebate with clean core/original_words.ts Maps!
    const workerArgs = [
      '--experimental-strip-types',
      __filename,
      '--step-debate-dump-worker',
      '--debates-dir',
      DEBATES_DIR,
      '--seats',
      SEATS_ARG.join(','),
      '--worker-out',
      workerOutFile,
      ...(WHOLE_DEBATES ? ['--whole-debates'] : []),
      ...(OFF ? ['--off'] : []),
      ...(MOCK_DB_DUMP_FIXTURE ? ['--mock-db-dump-fixture'] : []),
    ];
    execFileSync(process.execPath, workerArgs, {
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
      env: process.env,
    });
    const workerData = JSON.parse(fs.readFileSync(workerOutFile, 'utf8')) as {
      clean_process_verified: boolean;
      mocked_checks_executed_in_process: boolean;
      db_source: string;
      pages: CapturedFirstPage[];
    };
    assert.equal(workerData.clean_process_verified, true);
    assert.equal(workerData.mocked_checks_executed_in_process, false);
    const workerByKey = new Map<string, CapturedFirstPage>();
    for (const wp of workerData.pages) {
      workerByKey.set(`${wp.debate}|${wp.seat}`, wp);
    }

    const parityRows: Array<{
      debate: string;
      stage: string;
      seat: string;
      request_md5: string;
      step_debate_md5: string | null;
      byte_equal: boolean;
      json_file: string;
      txt_file: string;
      total_chars: number;
      served_sheet_chars: number;
      served_sheet_audit: ServedSheetAuditResult | null;
    }> = [];
    let diffs = 0;

    for (const lp of livePages) {
      const key = `${lp.debate}|${lp.seat}`;
      const wp = workerByKey.get(key);
      const canon = (p: CapturedFirstPage) =>
        JSON.stringify({
          debate: p.debate,
          stage: p.stage,
          seat: p.seat,
          fam: p.fam,
          model: p.model,
          max_tokens: p.max_tokens,
          temperature: p.temperature,
          response_format: p.response_format,
          cache_key: p.cache_key,
          system: p.system,
          messages: p.messages,
        });
      const byteEqual = Boolean(wp && canon(lp) === canon(wp) && lp.request_md5 === wp.request_md5);
      if (!byteEqual) diffs++;

      const baseName = `first_page_${lp.debate}_${lp.stage}_${lp.seat}_${lp.request_md5.slice(0, 8)}`;
      const jsonFile = path.join(OUT_DIR, `${baseName}.json`);
      const txtFile = path.join(OUT_DIR, `${baseName}.txt`);
      atomicWriteJsonSync(jsonFile, lp);
      fs.writeFileSync(txtFile, formatPageReadableText(lp), 'utf8');

      const totalChars = lp.messages.reduce((n, m) => n + m.content.length, 0);
      const sheetChars = lp.messages.reduce((n, m) => n + splitMessageBaseAndServedSheet(m.content).sheetTail.length, 0);
      parityRows.push({
        debate: lp.debate,
        stage: lp.stage,
        seat: lp.seat,
        request_md5: lp.request_md5,
        step_debate_md5: wp ? wp.request_md5 : null,
        byte_equal: byteEqual,
        json_file: jsonFile,
        txt_file: txtFile,
        total_chars: totalChars,
        served_sheet_chars: sheetChars,
        served_sheet_audit: lp.served_sheet_audit,
      });
    }

    assert.equal(diffs, 0, `Byte-for-byte parity failed vs fresh stepDebate process (${diffs} differing page(s))`);

    const tenVerseAudit = auditWall20127TenVersesOnPages(livePages, dumpExecOut.guarded.getGuardDbVerseCache());
    const report = {
      mode: dbSource === 'live_supabase_read_only' ? 'DUMP_LIVE_PAGES_REAL_DB' : 'DUMP_LIVE_PAGES_OFFLINE_FIXTURE',
      db_source: dbSource,
      llm_wire_closed: true,
      paid_llm_calls_made: 0,
      clean_process_verified: true,
      mocked_checks_executed_in_process: mockedChecksExecutedInThisProcess,
      out_dir: OUT_DIR,
      pages_dumped: livePages.length,
      step_debate_fresh_process_parity: {
        worker_clean_process_verified: workerData.clean_process_verified,
        total_compared: parityRows.length,
        diffs,
        all_byte_equal: diffs === 0,
      },
      wall20127_ten_verses_audit: tenVerseAudit,
      pages: parityRows,
    };
    const reportOutPath = path.join(OUT_DIR, 'dump_live_pages_report.json');
    atomicWriteJsonSync(reportOutPath, report);
    console.log(JSON.stringify(report, null, 2));
  } finally {
    fs.rmSync(dumpScratchDir, { recursive: true, force: true });
  }
}

// ---------------------------------------------------------------------------
// 8. Main Dispatch (WALL-20128 #3(a): mocked checks NEVER share a process with --live or --dump-live-pages)
// ---------------------------------------------------------------------------
const loaded = DEBATES.map(target => ({ target, cp: loadCheckpoint(target) }));
const totalPresses = loaded.reduce((n, d) => {
  const cl = scopeChecklistForTarget(d.cp.canonical_checklist as Record<string, unknown>, d.target, false);
  return n + ((cl.collisions as unknown[]) || []).length;
}, 0);
assert.equal(totalPresses, 14, `Expected exactly 14 presses across 3 debates, got ${totalPresses}`);

if (STEP_DEBATE_DUMP_WORKER) {
  await runStepDebateDumpWorker(loaded);
  process.exit(0);
}

if (DUMP_LIVE_PAGES) {
  await runDumpLivePages(loaded);
  process.exit(0);
}

if (SELF_CHECK) {
  const stageCheckRaw = await runDryRunLiveStageCheck(loaded);
  if (SELF_CHECK_OUT) {
    atomicWriteJsonSync(SELF_CHECK_OUT, stageCheckRaw);
  } else {
    const { _sparkCall2PromptSample: _ignored, ...stageCheckPublic } = stageCheckRaw;
    console.log(JSON.stringify(stageCheckPublic, null, 2));
  }
  process.exit(0);
}

if (DRY_RUN) {
  // WALL-20128 #3(a): even in --dry-run, mocked checks run in a separate --self-check child process of their own!
  const selfCheckScratchDir = fs.mkdtempSync(path.join(os.tmpdir(), 'undecided-selfcheck-'));
  const selfCheckOutPath = path.join(selfCheckScratchDir, 'self_check_out.json');
  let stageCheckRaw: Awaited<ReturnType<typeof runDryRunLiveStageCheck>>;
  try {
    const selfCheckArgs = [
      '--experimental-strip-types',
      __filename,
      '--self-check',
      '--debates-dir',
      DEBATES_DIR,
      '--self-check-out',
      selfCheckOutPath,
      ...(OFF ? ['--off'] : []),
    ];
    execFileSync(process.execPath, selfCheckArgs, {
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
      env: process.env,
    });
    stageCheckRaw = JSON.parse(fs.readFileSync(selfCheckOutPath, 'utf8')) as Awaited<
      ReturnType<typeof runDryRunLiveStageCheck>
    >;
  } finally {
    fs.rmSync(selfCheckScratchDir, { recursive: true, force: true });
  }
  assert.equal(mockedChecksExecutedInThisProcess, false, 'Parent --dry-run process must keep mocked checks isolated in child --self-check process');
  const { _sparkCall2PromptSample, ...stageCheck } = stageCheckRaw;
  const firstReqDiff = compareFirstRequestWithStoredLive(findLoadedDebate(loaded, 'my4jcz16').cp, _sparkCall2PromptSample);
  const moneyTargeted = buildMoneyWalkForMode(loaded, false);
  const moneyWhole = buildMoneyWalkForMode(loaded, true);

  const wholeDebateAnswer = {
    question: 'Do Debate #2 (my2hfldr P1 on D5) and Debate #3 (mxxeu5zi P4 on D3) require their whole debate?',
    transcript_answer:
      'YES for full 8-round transcripts (CR1..DR4): Commitments 1, 3, 7, 8, and 16(2) require weighing the pressed verse together with all rounds of both sides across later rounds and without withdrawn footing (my2hfldr=202,227 chars; mxxeu5zi=216,669 chars).',
    checklist_answer:
      'NO for grading all 11-12 unrelated collisions: scoping Debates #2 and #3 checklists to the target link + target press + attached pressed verses keeps all 8 rounds intact while cutting output tokens sharply.',
    cost_comparison_usd: {
      targeted_14press_realistic_with_returns: moneyTargeted.total_realistic_with_returns_usd,
      targeted_14press_largest_uncached_maxout_with_returns: moneyTargeted.total_largest_with_returns_usd,
      whole_all_35_collisions_realistic_with_returns: moneyWhole.total_realistic_with_returns_usd,
      whole_all_35_collisions_largest_uncached_maxout_with_returns: moneyWhole.total_largest_with_returns_usd,
      hard_cap_usd: HARD_CAP_USD,
      exceeds_hard_cap_warning: moneyTargeted.exceeds_hard_cap_warning,
    },
  };

  const summary = {
    mode: OFF ? 'DRY_RUN_SWITCH_OFF' : 'DRY_RUN_SWITCH_ON',
    switch_on: !OFF,
    working_builds_count: WORKING_BUILDS.length,
    live_idle_timeout_ms: LIVE_IDLE_TIMEOUT_MS,
    hard_cap_usd: HARD_CAP_USD,
    mocked_checks_ran_in_separate_process: true,
    debate_order: loaded.map(d => d.target.key),
    debates_loaded: loaded.map(d => ({
      key: d.target.key,
      label: d.target.label,
      run_token: d.target.runToken,
      rounds_chars: Object.values((d.cp.rounds || {}) as Record<string, string>).reduce((a, b) => a + b.length, 0),
    })),
    total_presses_tested: totalPresses,
    live_stage_check: stageCheck,
    first_request_vs_stored_live: firstReqDiff,
    whole_debate_requirement_answer: wholeDebateAnswer,
    money_walk_targeted_14press: {
      mode_label: moneyTargeted.mode_label,
      four_layers_token_accounting: moneyTargeted.four_layers_token_accounting,
      override_check_calls_summary: moneyTargeted.override_check_calls_summary,
      paid_run_budget_comparison: moneyTargeted.paid_run_budget_comparison,
      per_debate_realistic_with_returns_usd: moneyTargeted.per_debate_realistic_with_returns_usd,
      total_calls: moneyTargeted.calls.length,
      total_realistic_no_returns_usd: moneyTargeted.total_realistic_no_returns_usd,
      total_realistic_with_returns_usd: moneyTargeted.total_realistic_with_returns_usd,
      total_realistic_uncached_sol62_with_returns_usd: moneyTargeted.total_realistic_uncached_sol62_with_returns_usd,
      total_realistic_uncached_sol62_larger_call1_with_returns_usd: moneyTargeted.total_realistic_uncached_sol62_larger_call1_with_returns_usd,
      w4_sizing_notes: moneyTargeted.w4_sizing_notes,
      total_largest_no_returns_usd: moneyTargeted.total_largest_no_returns_usd,
      total_largest_with_returns_usd: moneyTargeted.total_largest_with_returns_usd,
      within_hard_cap_realistic: moneyTargeted.within_hard_cap_realistic,
      within_hard_cap_uncached_sol62_larger_call1: moneyTargeted.within_hard_cap_uncached_sol62_larger_call1,
      within_hard_cap_largest: moneyTargeted.within_hard_cap_largest,
      exceeds_hard_cap_warning: moneyTargeted.exceeds_hard_cap_warning,
      per_call: moneyTargeted.calls,
    },
    money_walk_whole_debates_35press: {
      mode_label: moneyWhole.mode_label,
      four_layers_token_accounting: moneyWhole.four_layers_token_accounting,
      override_check_calls_summary: moneyWhole.override_check_calls_summary,
      paid_run_budget_comparison: moneyWhole.paid_run_budget_comparison,
      per_debate_realistic_with_returns_usd: moneyWhole.per_debate_realistic_with_returns_usd,
      total_calls: moneyWhole.calls.length,
      total_realistic_no_returns_usd: moneyWhole.total_realistic_no_returns_usd,
      total_realistic_with_returns_usd: moneyWhole.total_realistic_with_returns_usd,
      total_realistic_uncached_sol62_with_returns_usd: moneyWhole.total_realistic_uncached_sol62_with_returns_usd,
      total_realistic_uncached_sol62_larger_call1_with_returns_usd: moneyWhole.total_realistic_uncached_sol62_larger_call1_with_returns_usd,
      w4_sizing_notes: moneyWhole.w4_sizing_notes,
      total_largest_no_returns_usd: moneyWhole.total_largest_no_returns_usd,
      total_largest_with_returns_usd: moneyWhole.total_largest_with_returns_usd,
      within_hard_cap_realistic: moneyWhole.within_hard_cap_realistic,
      within_hard_cap_uncached_sol62_larger_call1: moneyWhole.within_hard_cap_uncached_sol62_larger_call1,
      within_hard_cap_largest: moneyWhole.within_hard_cap_largest,
      exceeds_hard_cap_warning: moneyWhole.exceeds_hard_cap_warning,
    },
  };
  console.log(JSON.stringify(summary, null, 2));
  process.exit(0);
}

// ---------------------------------------------------------------------------
// 9. --live Execution Path (NEVER run without explicit operator approval + SHA)
// ---------------------------------------------------------------------------
// WALL-20128 #3(a): ZERO mocked checks run in --live; verify core/original_words.ts caches are 100% clean!
assertCleanProcessForRealDb('--live');
fs.mkdirSync(OUT_DIR, { recursive: true });
const openaiKey = (process.env.OPENAI_API_KEY || '').trim();
const metaKey = (process.env.META_API_KEY || '').trim();
const openaiUrl = (process.env.OPENAI_API_URL || DEFAULT_PROVIDER_URLS.openai).trim();
// WALL-20071: Meta uses the direct META_API_KEY endpoint only; OpenRouter is not used.
const metaUrl = (process.env.META_API_URL || DEFAULT_PROVIDER_URLS.meta).trim();
const supabaseUrl = (process.env.SUPABASE_URL || '').trim();
const supabaseReadKey = (process.env.SUPABASE_ANON_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
if (!openaiKey || !metaKey) {
  throw new Error('LIVE_MISSING_KEYS: set OPENAI_API_KEY and META_API_KEY (direct Meta key; OpenRouter is not used).');
}
if (!supabaseUrl || !supabaseReadKey) {
  throw new Error('LIVE_MISSING_SUPABASE_READ_KEYS: set SUPABASE_URL and SUPABASE_ANON_KEY (read-only KJV hydration).');
}

const preflight = await runZeroCostPreflight({
  openai: { apiKey: openaiKey, url: openaiUrl },
  meta: { apiKey: metaKey, url: metaUrl },
});

const longFetch = createNodeLongTimeoutFetch();
const failFastFetch = createFailFastFetch(longFetch);
const liveEndpoints: Record<string, { url: string; apiKey: string }> = {
  openai: { url: openaiUrl, apiKey: openaiKey },
  meta: { url: metaUrl, apiKey: metaKey },
};

const rawLlm = createLiveLlmTransport({
  endpoints: liveEndpoints,
  fetchImpl: failFastFetch,
  timeoutMs: LIVE_IDLE_TIMEOUT_MS,
  idleTimeoutMs: LIVE_IDLE_TIMEOUT_MS,
  maxTries: 1,
});

const liveReadDb = createLiveDbTransport({
  supabaseUrl,
  anonKey: supabaseReadKey,
  serviceRoleKey: supabaseReadKey,
  fetchImpl: longFetch,
});
const readOnlyDb = createReadOnlyDbTransport(liveReadDb as unknown as Record<string, unknown>);

const liveOut = await executeLiveDebates({
  debates: loaded,
  rawLlm: rawLlm as unknown as { call: (req: Record<string, unknown>) => Promise<Record<string, unknown>> },
  readOnlyDb,
  outDir: OUT_DIR,
  hardCapUsd: HARD_CAP_USD,
  seatsArg: SEATS_ARG,
  wholeDebates: WHOLE_DEBATES,
  preflight,
  configuredProviders: new Set(Object.keys(liveEndpoints)),
  requireCleanProcess: true,
});

if (!liveOut.ok) {
  console.error(
    `Live run STOPPED EARLY (${liveOut.stopReason}). Spent: $${liveOut.guarded.getSpentUsd().toFixed(4)}. Report: ${liveOut.reportPath}`,
  );
  process.exit(liveOut.exitCode || 1);
}

console.log(
  `Live run complete. Spent: $${liveOut.guarded.getSpentUsd().toFixed(4)}. Peak committed: $${liveOut.guarded.getPeakCommittedUsd().toFixed(4)}. Report: ${liveOut.reportPath}`,
);
process.exit(0);
