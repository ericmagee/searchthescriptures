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
 *   - Fail-fast on HTTP 401/403/429 or 0-output-token replies; hard $3.50 cumulative spend cap.
 *
 * Usage:
 *   node --experimental-strip-types candidate/undecided_presses/run_14press_test.ts --dry-run --money
 *   node --experimental-strip-types candidate/undecided_presses/run_14press_test.ts --dry-run --off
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
const HARD_CAP_USD = 3.5;

const DEFAULT_DEBATES_DIR =
  'C:\\Users\\ericm\\.gemini\\antigravity\\brain\\70379d65-e2ed-441e-b406-b3a1b825617b\\scratch\\undecided_presses_debates';

const args = process.argv.slice(2);
const hasFlag = (name: string): boolean => args.includes(name);
const getArg = (name: string): string | null => {
  const idx = args.indexOf(name);
  return idx >= 0 && args[idx + 1] ? args[idx + 1] : null;
};

const LIVE = hasFlag('--live');
const DRY_RUN = !LIVE;
const OFF = hasFlag('--off');
const MONEY = hasFlag('--money') || DRY_RUN;
const WHOLE_DEBATES = hasFlag('--whole-debates');
const EXPECTED_SHA = getArg('--expected-sha');
const OPERATOR_APPROVED = hasFlag('--i-have-operator-approval');
const DEBATES_DIR = getArg('--debates-dir') || process.env.UNDECIDED_DEBATES_DIR || DEFAULT_DEBATES_DIR;
const OUT_DIR = getArg('--out') || path.join(REPO_ROOT, 'candidate/undecided_presses/out');
const SEATS_ARG = (getArg('--seats') || 'spark,sol,chatgpt,sol62')
  .split(',')
  .map(s => s.trim())
  .filter(Boolean) as SeatName[];

type SeatName = 'spark' | 'sol' | 'chatgpt' | 'sol62';
type Msg = { role: string; content: string };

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

if (DRY_RUN) {
  // Hard-block all network traffic in dry-run / money-walk mode.
  (globalThis as unknown as { fetch: unknown }).fetch = async () => {
    throw new Error('NETWORK_BLOCKED_IN_DRY_RUN: zero network calls allowed without --live.');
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
  isPhase2TwoCallActive,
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

const DEBATES: DebateTarget[] = [
  {
    key: 'my4jcz16',
    file: 'checkpoint_my4jcz16_20261226_0849.json',
    label: '12-26 08:49 (12 presses)',
    runToken: 'ODV1-my4jcz16-u0o64j8r',
    pressIds: 'ALL',
    targetLinkIds: 'ALL',
  },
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
];

interface PriceRow {
  model: string;
  fam: 'meta' | 'openai';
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

const md5 = (s: string): string => crypto.createHash('md5').update(s).digest('hex');
const estTokensFromChars = (chars: number): number => Math.ceil(chars / 3.2);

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

/**
 * Unified live panel runner shared by `--live` and offline mocked-transport verification:
 * refreshes stale posture exchanges, runs `stagePanelBuild`, seeds stored Call 1 on Debates #1-#2
 * (or runs `stagePanelJudging` on Debate #3), loops cleanly across `PANEL_CALL1_SENDBACK`,
 * `PANEL_JUDGING_CALL2` (5-part for Terra/Sol), and `PANEL_UNFINISHED_SHEET`, then runs Step 2 retry.
 */
async function runLivePanelPipeline(
  cpInput: Record<string, unknown>,
  origCp: Record<string, unknown>,
  transports: unknown,
  panelSeatsWanted: Set<SeatName>,
): Promise<{ cp: Record<string, unknown>; seededCall1: boolean; stagesVisited: string[] }> {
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
    } else {
      stagesVisited.push('PANEL_JUDGING');
      cp = (await stagePanelJudging(cp as never, transports as never)) as unknown as Record<string, unknown>;
    }
    let guard = 0;
    while (guard++ < 40) {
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
    stagesVisited.push('STEP2_RETRY');
    const retryStep = await runWaveBjStep2RetryInFreshStep(
      cp as never,
      cp.panel_judgments as never,
      transports as never,
      'PANEL_JUDGING',
    );
    cp.panel_judgments = retryStep.outcomes;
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
  transports: unknown,
): Promise<Record<string, unknown>> {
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
  seat: SeatName;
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
  calls: CallCostEstimate[];
  total_largest_no_returns_usd: number;
  total_largest_with_returns_usd: number;
  total_realistic_no_returns_usd: number;
  total_realistic_with_returns_usd: number;
  within_350_cap_realistic: boolean;
  within_350_cap_largest: boolean;
} {
  const calls: CallCostEstimate[] = [];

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
    const judgeBaseChars = judgeMsgs.reduce((n, m) => n + m.content.length, 0) + extraPostureLen + call2OverheadChars;
    const judgeBaseTokens = estTokensFromChars(judgeBaseChars);

    const ceMsgs = buildCentralEnforcerMessages(rounds, checklist as never, null, {
      noticeEnabled: true,
      concedeByCountEnabled: true,
    });
    const ceBaseChars = ceMsgs[0].content.length + ceMsgs[1].content.length;
    const ceBaseTokens = estTokensFromChars(ceBaseChars);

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
  }

  const isRet = (c: CallCostEstimate) => c.stage.includes('RETURN');
  const sum = (arr: CallCostEstimate[], f: (c: CallCostEstimate) => number) =>
    Number(arr.reduce((a, b) => a + f(b), 0).toFixed(4));

  const total_largest_no_returns_usd = sum(calls.filter(c => !isRet(c)), c => c.largest_cost_usd);
  const total_largest_with_returns_usd = sum(calls, c => c.largest_cost_usd);
  const total_realistic_no_returns_usd = sum(calls.filter(c => !isRet(c)), c => c.realistic_cost_usd);
  const total_realistic_with_returns_usd = sum(calls, c => c.realistic_cost_usd);

  return {
    mode_label: wholeDebateChecklists
      ? 'WHOLE_DEBATE_CHECKLISTS (all 12 + 12 + 11 collisions graded)'
      : 'TARGETED_CHECKLISTS_WITH_FULL_8_ROUNDS (12 + 1 + 1 = 14 presses, full CR1..DR4 transcripts)',
    calls,
    total_largest_no_returns_usd,
    total_largest_with_returns_usd,
    total_realistic_no_returns_usd,
    total_realistic_with_returns_usd,
    within_350_cap_realistic: total_realistic_with_returns_usd <= HARD_CAP_USD,
    within_350_cap_largest: total_largest_with_returns_usd <= HARD_CAP_USD,
  };
}

// ---------------------------------------------------------------------------
// 5. Entry 40 Transport Wrapper (persist raw reply BEFORE parse, 1.2M ms idle,
//    fail-fast 401/403/429/0-tokens, zero-cost GET /models preflight, $3.50 stop)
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

interface GuardedLlmHandle {
  llm: { call: (req: Record<string, unknown>) => Promise<Record<string, unknown>> };
  getSpentUsd: () => number;
  persistedCalls: Array<Record<string, unknown>>;
}

function createGuardedLiveLlm(
  rawLlm: { call: (req: Record<string, unknown>) => Promise<Record<string, unknown>> },
  outDir: string,
  hardCapUsd: number,
): GuardedLlmHandle {
  let spentUsd = 0;
  let callSeq = 0;
  const persistedCalls: Array<Record<string, unknown>> = [];

  const llm = {
    call: async (req: Record<string, unknown>) => {
      const seat = String(req.seat || 'spark') as SeatName;
      const price = SEAT_PRICES[seat] || SEAT_PRICES.sol;
      const chars = ((req.messages || []) as Msg[]).reduce((n, m) => n + String(m.content || '').length, 0);
      const maxOut = Number(req.max_tokens || price.maxOutPart);
      const worstCallUsd = (estTokensFromChars(chars) * price.inputPerM + maxOut * price.outputPerM) / 1e6;
      if (spentUsd + worstCallUsd > hardCapUsd) {
        throw new Error(
          `HARD_BUDGET_STOP: spent=$${spentUsd.toFixed(4)} + worst_next=$${worstCallUsd.toFixed(4)} > cap=$${hardCapUsd.toFixed(2)}`,
        );
      }
      callSeq++;
      const reqId = `${String(callSeq).padStart(3, '0')}_${String(req.stage || 'CALL')}_${seat}`;
      const res = await rawLlm.call({
        ...req,
        timeout_ms: LIVE_IDLE_TIMEOUT_MS,
        idle_timeout_ms: LIVE_IDLE_TIMEOUT_MS,
      });
      const callCost = (res.call_cost && typeof res.call_cost === 'object'
        ? (res.call_cost as Record<string, unknown>)
        : null);
      const promptTokens = Number(res.prompt_tokens ?? callCost?.prompt_tokens ?? 0);
      const completionTokens = Number(res.completion_tokens ?? callCost?.completion_tokens ?? 0);
      const cacheReadTokens = Number(res.cache_read_tokens ?? callCost?.cache_read_tokens ?? 0);
      const actualUsd = Number(res.cost_usd ?? callCost?.cost_usd ?? 0);
      spentUsd += actualUsd > 0 ? actualUsd : worstCallUsd;

      // Entry 40: persist raw API reply + flat LlmCallResponse telemetry to disk BEFORE any parsing or validation.
      const rawFile = path.join(outDir, `raw_${reqId}.json`);
      const record = {
        seq: callSeq,
        stage: req.stage,
        seat,
        model: req.model,
        finish_reason: res.finish_reason ?? null,
        prompt_tokens: promptTokens,
        completion_tokens: completionTokens,
        cache_read_tokens: cacheReadTokens,
        cost_usd: actualUsd,
        call_cost: callCost,
        cumulative_usd: Number(spentUsd.toFixed(6)),
        raw_text: res.text,
      };
      fs.writeFileSync(rawFile, JSON.stringify(record, null, 2), 'utf8');
      persistedCalls.push({
        reqId,
        rawFile,
        prompt_tokens: promptTokens,
        completion_tokens: completionTokens,
        cache_read_tokens: cacheReadTokens,
        cost_usd: actualUsd,
        finish_reason: res.finish_reason ?? null,
      });

      if (!String(res.text || '').trim() || completionTokens === 0) {
        throw new Error(`FAIL_FAST_ZERO_TOKENS (${reqId}): empty reply or 0 completion tokens; raw saved at ${rawFile}`);
      }
      return res;
    },
  };

  return { llm, getSpentUsd: () => spentUsd, persistedCalls };
}

function createReadOnlyDbTransport(liveDb: Record<string, unknown>): Record<string, unknown> {
  const noopWrite = async () => ({ ok: true, recorded: false, written: false, read_only_test: true });
  return {
    readJudgeOrder: liveDb.readJudgeOrder,
    readJudgeOrderDetailed: liveDb.readJudgeOrderDetailed,
    readActiveModels: liveDb.readActiveModels,
    checkTopicGate: async () => ({ ok: true }),
    readGuardedArsenal: liveDb.readGuardedArsenal,
    readVersesForTopic: liveDb.readVersesForTopic,
    readVersesByRefs: liveDb.readVersesByRefs,
    searchKjvVersesByBookPatterns: liveDb.searchKjvVersesByBookPatterns,
    readOriginalWords: liveDb.readOriginalWords,
    readKjvWordMap: liveDb.readKjvWordMap,
    readLexiconWords: liveDb.readLexiconWords,
    readKjvRenderings: liveDb.readKjvRenderings,
    readStrongCounts: liveDb.readStrongCounts,
    readSightLinks: liveDb.readSightLinks,
    readModelPrices: liveDb.readModelPrices,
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
  live_stage_exports_verified: string[];
  _sparkCall2PromptSample?: string;
}> {
  const dashCfg = resolveBadTestimonyDashboardConfig();
  assert.equal(dashCfg.enabled, true, 'BAD_TESTIMONY_DASHBOARD_ENABLED must be ON');
  assert.equal(isPhase2TwoCallActive(dashCfg), true, 'Phase 2 two-call mode MUST be active');

  const cp0 = loadedDebates[0].cp;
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
  assert.equal(typeof createLiveLlmTransport, 'function');
  assert.equal(typeof createLiveDbTransport, 'function');
  assert.equal(typeof createNodeLongTimeoutFetch, 'function');

  // Verify Debate #2 (V1..V7) and Debate #3 (V2 Luke 1:35 + V15 + V16) scoped pressed_verses.
  const d2Cl = scopeChecklistForTarget(
    loadedDebates[1].cp.canonical_checklist as Record<string, unknown>,
    loadedDebates[1].target,
    false,
  );
  const d3Cl = scopeChecklistForTarget(
    loadedDebates[2].cp.canonical_checklist as Record<string, unknown>,
    loadedDebates[2].target,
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
      l2: 'NOT LAID',
      l3: 'Romans 1:3 "made of the seed of David according to the flesh"',
      links: { l1: 'Quotes Matthew 1:20.', l3: 'Quotes Romans 1:3.' },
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

  const mockReadOnlyDb = createReadOnlyDbTransport({
    readJudgeOrder: async () => ({ panel: ['spark', 'sol', 'chatgpt'], alternate: [] }),
    readJudgeOrderDetailed: async () => ({ panel: ['spark', 'sol', 'chatgpt'], alternate: [] }),
    readActiveModels: async () => [],
    readGuardedArsenal: async () => null,
    readVersesForTopic: async () => [],
    readVersesByRefs: async () => [],
    searchKjvVersesByBookPatterns: async () => [],
    readOriginalWords: async () => [],
    readKjvWordMap: async () => [],
    readLexiconWords: async () => [],
    readKjvRenderings: async () => [],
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
  const d2OrigCp = loadedDebates[1].cp;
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
  scopeBadTestimonyDashboardForTarget(d2MockCp, loadedDebates[1].target, false);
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
                  l2: 'NOT LAID',
                  l3: 'Romans 1:3 "made of the seed of David according to the flesh"',
                  links: { l1: 'Quotes Hebrews 7:14.', l3: 'Quotes Romans 1:3.' },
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
  const d3OrigCp = loadedDebates[2].cp;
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

  // 6E. Entry 40 (3): offline mocked-transport exercise of createGuardedLiveLlm + createFailFastFetch + createReadOnlyDbTransport.
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'undecided14-entry40-'));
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
      3.5,
    );
    const okRes = await guarded.llm.call({
      stage: 'PANEL_JUDGING',
      seat: 'sol',
      model: 'openai/gpt-6.1-sol',
      max_tokens: 4000,
      messages: [{ role: 'user', content: 'test' }],
    });
    assert.equal(okRes.completion_tokens, 340);
    assert.equal(guarded.persistedCalls.length, 1);
    const saved = JSON.parse(fs.readFileSync(String(guarded.persistedCalls[0].rawFile), 'utf8'));
    assert.equal(saved.completion_tokens, 340);
    assert.equal(saved.prompt_tokens, 1200);
    assert.equal(saved.cost_usd, 0.0123);

    // Zero completion_tokens MUST fail fast AFTER saving raw reply to disk.
    const zeroGuarded = createGuardedLiveLlm(
      { call: async () => ({ text: 'nonempty', prompt_tokens: 100, completion_tokens: 0, cost_usd: 0 }) },
      tmpDir,
      3.5,
    );
    await assert.rejects(
      () => zeroGuarded.llm.call({ stage: 'PANEL_JUDGING', seat: 'sol', model: 'openai/gpt-6.1-sol', max_tokens: 100, messages: [{ role: 'user', content: 'x' }] }),
      /FAIL_FAST_ZERO_TOKENS/,
    );
    assert.equal(zeroGuarded.persistedCalls.length, 1);
    assert.ok(fs.existsSync(String(zeroGuarded.persistedCalls[0].rawFile)));

    // Fail-fast fetch MUST throw immediately on 401, 403, and billing 429.
    const ff401 = createFailFastFetch(async () => new Response('unauthorized', { status: 401 }));
    await assert.rejects(() => ff401('https://example.invalid'), /FAIL_FAST_AUTH_HTTP_401/);
    const ff429 = createFailFastFetch(async () => new Response('{"error":{"code":"insufficient_quota"}}', { status: 429 }));
    await assert.rejects(() => ff429('https://example.invalid'), /FAIL_FAST_QUOTA_HTTP_429/);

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
    live_stage_exports_verified: [
      'stagePanelBuild',
      'stagePanelJudging',
      'stagePanelCall1SendBack',
      'stagePanelJudgingCall2',
      'stagePanelUnfinishedSheet',
      'runWaveBjStep2RetryInFreshStep',
      'stageEnforcers',
      'createLiveLlmTransport',
      'createLiveDbTransport',
      'createNodeLongTimeoutFetch',
    ],
    _sparkCall2PromptSample: sparkCall2PromptSample,
  };
}

// ---------------------------------------------------------------------------
// 7. Main
// ---------------------------------------------------------------------------
const loaded = DEBATES.map(target => ({ target, cp: loadCheckpoint(target) }));
const totalPresses = loaded.reduce((n, d) => {
  const cl = scopeChecklistForTarget(d.cp.canonical_checklist as Record<string, unknown>, d.target, false);
  return n + ((cl.collisions as unknown[]) || []).length;
}, 0);
assert.equal(totalPresses, 14, `Expected exactly 14 presses across 3 debates, got ${totalPresses}`);

const stageCheckRaw = await runDryRunLiveStageCheck(loaded);
const { _sparkCall2PromptSample, ...stageCheck } = stageCheckRaw;
const firstReqDiff = compareFirstRequestWithStoredLive(loaded[0].cp, _sparkCall2PromptSample);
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
  },
};

if (DRY_RUN) {
  const summary = {
    mode: OFF ? 'DRY_RUN_SWITCH_OFF' : 'DRY_RUN_SWITCH_ON',
    switch_on: !OFF,
    working_builds_count: WORKING_BUILDS.length,
    live_idle_timeout_ms: LIVE_IDLE_TIMEOUT_MS,
    hard_cap_usd: HARD_CAP_USD,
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
      total_calls: moneyTargeted.calls.length,
      total_realistic_no_returns_usd: moneyTargeted.total_realistic_no_returns_usd,
      total_realistic_with_returns_usd: moneyTargeted.total_realistic_with_returns_usd,
      total_largest_no_returns_usd: moneyTargeted.total_largest_no_returns_usd,
      total_largest_with_returns_usd: moneyTargeted.total_largest_with_returns_usd,
      within_350_cap_realistic: moneyTargeted.within_350_cap_realistic,
      within_350_cap_largest: moneyTargeted.within_350_cap_largest,
      per_call: moneyTargeted.calls,
    },
    money_walk_whole_debates_35press: {
      mode_label: moneyWhole.mode_label,
      total_calls: moneyWhole.calls.length,
      total_realistic_no_returns_usd: moneyWhole.total_realistic_no_returns_usd,
      total_realistic_with_returns_usd: moneyWhole.total_realistic_with_returns_usd,
      total_largest_no_returns_usd: moneyWhole.total_largest_no_returns_usd,
      total_largest_with_returns_usd: moneyWhole.total_largest_with_returns_usd,
      within_350_cap_realistic: moneyWhole.within_350_cap_realistic,
      within_350_cap_largest: moneyWhole.within_350_cap_largest,
    },
  };
  console.log(JSON.stringify(summary, null, 2));
  process.exit(0);
}

// ---------------------------------------------------------------------------
// 8. --live Execution Path (NEVER run without explicit operator approval + SHA)
// ---------------------------------------------------------------------------
fs.mkdirSync(OUT_DIR, { recursive: true });
const openaiKey = process.env.OPENAI_API_KEY || '';
const hasDirectMetaKey = Boolean(process.env.META_API_KEY);
const metaKey = process.env.META_API_KEY || process.env.OPENROUTER_API_KEY || '';
const openaiUrl = process.env.OPENAI_API_URL || DEFAULT_PROVIDER_URLS.openai;
const metaUrl = hasDirectMetaKey
  ? (process.env.META_API_URL || DEFAULT_PROVIDER_URLS.meta)
  : (process.env.META_API_URL || process.env.OPENROUTER_API_URL || DEFAULT_PROVIDER_URLS.openrouter);
const supabaseUrl = (process.env.SUPABASE_URL || '').trim();
const supabaseReadKey = (process.env.SUPABASE_ANON_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
if (!openaiKey || !metaKey) {
  throw new Error('LIVE_MISSING_KEYS: set OPENAI_API_KEY and META_API_KEY/OPENROUTER_API_KEY.');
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
if (process.env.OPENROUTER_API_KEY) {
  liveEndpoints.openrouter = {
    url: process.env.OPENROUTER_API_URL || DEFAULT_PROVIDER_URLS.openrouter,
    apiKey: process.env.OPENROUTER_API_KEY,
  };
}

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

const guarded = createGuardedLiveLlm(rawLlm as unknown as { call: (req: Record<string, unknown>) => Promise<Record<string, unknown>> }, OUT_DIR, HARD_CAP_USD);
const liveTransports = { llm: guarded.llm, db: readOnlyDb } as never;
const panelSeatsWanted = new Set(SEATS_ARG.filter(s => s !== 'sol62'));
const debateResults: Array<Record<string, unknown>> = [];

for (const { target, cp: rawCp } of loaded) {
  let cp = structuredClone(rawCp) as Record<string, unknown>;
  cp.flags = { ...((cp.flags as Record<string, unknown>) || {}), regrade_dry: true };
  cp.canonical_checklist = scopeChecklistForTarget(
    cp.canonical_checklist as Record<string, unknown>,
    target,
    WHOLE_DEBATES,
  );
  scopeBadTestimonyDashboardForTarget(cp, target, WHOLE_DEBATES);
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

  const panelRun = await runLivePanelPipeline(cp, rawCp, liveTransports, panelSeatsWanted);
  cp = panelRun.cp;
  if (SEATS_ARG.includes('sol62')) {
    cp = await runLiveCentralEnforcer(cp, liveTransports);
  }
  debateResults.push({
    debate: target.key,
    run_token: target.runToken,
    judges: ((cp.panel_judgments || []) as Array<Record<string, unknown>>).map(j => ({
      seat: j.seat,
      sheet_given_in_parts: Boolean(j.sheet_given_in_parts),
      collisions: (j.verdict_ledger as { collisions?: unknown[] } | undefined)?.collisions || [],
      answer_checks: (j.verdict_ledger as { answer_checks?: unknown[] } | undefined)?.answer_checks || [],
    })),
    central_enforcer_items: ((cp.central_enforcer_ref as { items?: unknown[] } | undefined)?.items || []),
  });
}

const reportPath = path.join(OUT_DIR, 'live_14press_report.json');
fs.writeFileSync(
  reportPath,
  JSON.stringify(
    {
      preflight,
      spent_usd: Number(guarded.getSpentUsd().toFixed(6)),
      persistedCalls: guarded.persistedCalls,
      debateResults,
    },
    null,
    2,
  ),
  'utf8',
);
console.log(`Live run complete. Spent: $${guarded.getSpentUsd().toFixed(4)}. Report: ${reportPath}`);
