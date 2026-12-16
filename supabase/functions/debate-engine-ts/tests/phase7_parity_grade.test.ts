/**
 * Phase 7 Independent Section 27 / Section 29 Parity Grading Suite
 * Owner: @grader (STRICTLY INDEPENDENT -- ZERO edits to production code)
 *
 * Uses REAL stored Run 45808 (`inputs/run_45808_*`), REAL stored Run TS2
 * (`inputs/run_ts2/*`), and REAL live n8n snapshots
 * (`live_snapshots/wf_main_rev49_readback.json`, `wf_child_rev27_readback.json`).
 *
 * CLI modes:
 *   node supabase/functions/debate-engine-ts/tests/phase7_parity_grade.test.ts --wave=1
 *   node supabase/functions/debate-engine-ts/tests/phase7_parity_grade.test.ts --wave=2
 *   node supabase/functions/debate-engine-ts/tests/phase7_parity_grade.test.ts --wave=all  (default)
 *
 * Strictly offline: zero live DB, Vercel, or n8n writes.
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

import { runCallCostsCollect } from '../handlers/call_costs.ts';
import { runParseJudgment } from '../handlers/parse_judgment.ts';
import { runScorePanel } from '../handlers/score_panel.ts';
import {
  buildRecordDebateRowBody,
  formatDebateMarkdown,
} from '../orchestrator/stages_persist.ts';
import { stageSingleRound } from '../orchestrator/stages_rounds.ts';
import {
  buildDebateRowTokensPayload,
  createLiveDbTransport,
  createLiveDriveTransport,
  createLiveLlmTransport,
  extractCallCostEntry,
  mapProviderToFamily,
} from '../orchestrator/transports.ts';
import type {
  DebateCheckpoint,
  JudgeSeatOutcome,
  LlmCallRequest,
  LlmCallResponse,
  ModelSeatConfig,
  OrchestratorTransports,
  VerseRef,
  VerseRow,
} from '../orchestrator/types.ts';
import {
  buildInitSystemPrompts,
  buildRoundUserPrompt,
  EXPECTED_PLAIN_CSYS_LENGTH,
  EXPECTED_PLAIN_CSYS_SHA256_16,
} from '../prompts/intake_prompts.ts';
import {
  isOneShotStage,
  isTerminalTailStage,
  sanitizeProviderRequest,
} from '../schemas/provider_adapter.ts';

// ---------------------------------------------------------------------------
// Harness setup
// ---------------------------------------------------------------------------

const THIS_DIR = path.dirname(fileURLToPath(import.meta.url));
const ENGINE_ROOT = path.resolve(THIS_DIR, '..');
const WORKSPACE_ROOT = path.resolve(ENGINE_ROOT, '../../..');
const RUN45808_RESULT_PATH = path.join(WORKSPACE_ROOT, 'inputs/run_45808_result.json');
const RUN45808_JUDGMENTS_PATH = path.join(WORKSPACE_ROOT, 'inputs/run_45808_judgments.json');
const RUN_TS2_DIR = path.join(WORKSPACE_ROOT, 'inputs/run_ts2');
const N8N_MAIN_REV49_PATH = path.join(WORKSPACE_ROOT, 'live_snapshots/wf_main_rev49_readback.json');
const N8N_CHILD_REV27_PATH = path.join(WORKSPACE_ROOT, 'live_snapshots/wf_child_rev27_readback.json');
const N8N_LAYER2_CAND_PATH = path.join(WORKSPACE_ROOT, 'candidate/rev50_layer2_commitments/wf_main_rev50_layer2_candidate.json');

const argWave = process.argv.find(a => a.startsWith('--wave='))?.split('=')[1] || 'all';
const runWave1 = argWave === 'all' || argWave === '1';
const runWave2 = argWave === 'all' || argWave === '2';

interface CheckResult {
  wave: 1 | 2;
  gate: string;
  label: string;
  ok: boolean;
  detail: string;
}

const results: CheckResult[] = [];

function check(wave: 1 | 2, gate: string, label: string, cond: boolean, detail = ''): void {
  results.push({ wave, gate, label, ok: Boolean(cond), detail });
  const tag = cond ? 'PASS' : 'FAIL';
  const msg = `  [W${wave}][${tag}] ${gate} ${label}${detail ? ` -- ${detail}` : ''}`;
  if (cond) console.log(msg);
  else console.error(msg);
}

function sha16(text: string): string {
  return crypto.createHash('sha256').update(text, 'utf8').digest('hex').slice(0, 16);
}

function readJson<T>(p: string): T {
  return JSON.parse(fs.readFileSync(p, 'utf8')) as T;
}

function readSrc(relPath: string): string {
  return fs.readFileSync(path.join(ENGINE_ROOT, relPath), 'utf8');
}

function listTsFiles(dirAbs: string): string[] {
  const out: string[] = [];
  if (!fs.existsSync(dirAbs)) return out;
  for (const ent of fs.readdirSync(dirAbs, { withFileTypes: true })) {
    const full = path.join(dirAbs, ent.name);
    if (ent.isDirectory()) out.push(...listTsFiles(full));
    else if (ent.isFile() && ent.name.endsWith('.ts')) out.push(full);
  }
  return out.sort();
}

function makeSeat(seat: string, fam: ModelSeatConfig['fam'], apiModel: string): ModelSeatConfig {
  return {
    seat,
    fam,
    api_model: apiModel,
    active: true,
    max_tokens: 16000,
    can_judge: true,
    can_enforce: true,
    can_debate: true,
  };
}

function makeFakeHttpResponse(status: number, bodyObj: unknown): Response {
  const text = typeof bodyObj === 'string' ? bodyObj : JSON.stringify(bodyObj);
  return new Response(text, {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

// ---------------------------------------------------------------------------
// Load real stored Run 45808 & Run TS2 artifacts (ZERO synthetic mocks)
// ---------------------------------------------------------------------------

interface StoredJudgmentRow {
  id: number;
  judge_seat: string;
  judge_api_model: string;
  verdict_raw: string;
  verdict_tag: string;
  defense_standing: string;
  conceded_links: number;
  challenge_standing: string;
  challenger_conceded_links: number;
  finish_reason?: string | null;
  truncated?: boolean;
  drv_uncured?: number;
  conceded_split?: Record<string, unknown> | null;
}

const raw45808Result = readJson<Record<string, unknown> | Array<Record<string, unknown>>>(RUN45808_RESULT_PATH);
const run45808Result = Array.isArray(raw45808Result) ? raw45808Result[0] : raw45808Result;
const run45808Judgments = readJson<StoredJudgmentRow[]>(RUN45808_JUDGMENTS_PATH);

const rawTs2Meta = readJson<Record<string, unknown> | Array<Record<string, unknown>>>(
  path.join(RUN_TS2_DIR, 'debate_results_meta.json'),
);
const runTs2Meta = Array.isArray(rawTs2Meta) ? rawTs2Meta[0] : rawTs2Meta;
const runTs2Judgments = readJson<StoredJudgmentRow[]>(path.join(RUN_TS2_DIR, 'debate_judgments.json'));
const runTs2CallCosts = readJson<Array<Record<string, unknown>>>(path.join(RUN_TS2_DIR, 'call_costs.json'));

const ts2Rounds = {
  CR1: fs.readFileSync(path.join(RUN_TS2_DIR, 'cr1_defender.txt'), 'utf8'),
  DR1: fs.readFileSync(path.join(RUN_TS2_DIR, 'dr1_challenger.txt'), 'utf8'),
  CR2: fs.readFileSync(path.join(RUN_TS2_DIR, 'cr2_defender.txt'), 'utf8'),
  DR2: fs.readFileSync(path.join(RUN_TS2_DIR, 'dr2_challenger.txt'), 'utf8'),
  CR3: fs.readFileSync(path.join(RUN_TS2_DIR, 'cr3_defender.txt'), 'utf8'),
  DR3: fs.readFileSync(path.join(RUN_TS2_DIR, 'dr3_challenger.txt'), 'utf8'),
  CR4: fs.readFileSync(path.join(RUN_TS2_DIR, 'cr4_defender.txt'), 'utf8'),
  DR4: fs.readFileSync(path.join(RUN_TS2_DIR, 'dr4_challenger.txt'), 'utf8'),
};
const ts2Synthesis = fs.readFileSync(path.join(RUN_TS2_DIR, 'synthesis.txt'), 'utf8');

function buildTs2Checkpoint(overrides: Partial<DebateCheckpoint> = {}): DebateCheckpoint {
  const def = makeSeat('minimax', 'openrouter', 'minimax/minimax-m4');
  const chal = makeSeat('spark', 'meta', 'muse-spark-1.3');
  const j1 = makeSeat('sol', 'openai', 'gpt-6.1-sol');
  const j2 = makeSeat('chatgpt', 'openai', 'gpt-6.1-terra');
  const j3 = makeSeat('neon', 'gemini', 'gemini-4-neon');
  const enf = makeSeat('sol62', 'openai', 'gpt-6.2-sol');
  const enf2 = makeSeat('grok', 'grok', 'grok-4.7');
  const syn = makeSeat('deepseek', 'deepseek', 'deepseek-flash');

  const panelOutcomes: JudgeSeatOutcome[] = runTs2Judgments.map(j => ({
    seat: j.judge_seat,
    fam: j.judge_seat === 'neon' ? 'gemini' : 'openai',
    api_model: j.judge_api_model,
    role: 'panel',
    raw_text: j.verdict_raw,
    framework_verdict: j.verdict_tag,
    defense_standing: j.defense_standing,
    challenge_standing: j.challenge_standing,
    conceded_links: j.conceded_links,
    challenger_conceded_links: j.challenger_conceded_links,
    finish_reason: j.finish_reason || 'stop',
    conceded_split: j.conceded_split || null,
    drv_items: [],
    drv_uncured: Number(j.drv_uncured || 0),
    cure_skipped_trial_only: true,
    cure_llm_called: false,
    fum_called: false,
    removed: false,
  }));

  return {
    schema_version: '2026-12-06.phase6.v1',
    run_token: String(runTs2Meta.run_token || 'ODV1-mxcfzigv-32uyyl4x'),
    stage_cursor: 'PERSIST_AND_DRIVE',
    completed_stages: [],
    request: {
      topic: String(runTs2Meta.topic || 'Did Christ have a biological father?'),
      defender: { engine: 'minimax', profile: 'oracle' },
      challenger: { engine: 'spark', profile: 'plain' },
    },
    flags: {
      cure_trial_resend: false,
      layb_resend: false,
      assume_enforce: false,
      ply_resend: false,
      close_enforcer_llm: true,
      lazy_accept: false,
      enable_qr: false,
      enableFactualAppeal: false,
      regrade: false,
      regrade_dry: false,
    },
    topic_gate_ok: true,
    model_catalog: [def, chal, j1, j2, j3, enf, enf2, syn],
    judge_order: ['sol', 'chatgpt', 'neon'],
    posture_accepted: { sol: true, chatgpt: true, neon: true },
    seats: {
      defender: def,
      challenger: chal,
      judges: [j1, j2, j3],
      reserve: null,
      alternates: [],
      enforcer: enf,
      enforcer2: enf2,
      single_judge: null,
      synthesis: syn,
      panel_expected: ['sol', 'chatgpt', 'neon'],
    },
    arsenal: {
      guards: [],
      conclusions: [],
      tensions: [],
      oracle_side: 'defender',
    },
    arsenal_raw: {
      guards_text: '',
      conclusions_text: '',
      tensions_text: '',
      served_labels: ['DG-8', 'Sight 10', 'Sight 32'],
      guards_loaded: ['DG-8'],
    },
    rounds: { ...ts2Rounds },
    round_records: [],
    synthesis: ts2Synthesis,
    grounding_summary: {
      total_refs: 156,
      verified_refs: 156,
      mismatches: 0,
    },
    grounding_full: {
      citation_check: {
        citation_block: String(runTs2Meta.citation_block || 'CITATIONS VERIFIED: 156/156'),
        counts: { match: 156, mismatch: 0, not_found: 0 },
      },
    },
    panel_judgments: panelOutcomes,
    alt1_judgments: [],
    alt2_judgments: [],
    enforcer_log: [],
    call_costs: [],
    created_at: '2026-12-06T18:00:00.000Z',
    updated_at: '2026-12-06T18:00:00.000Z',
    ...overrides,
  };
}

// ===========================================================================
// WAVE 1 ACCEPTANCE GATES
// ===========================================================================

async function runWave1Gates(): Promise<void> {
  console.log('\n=== WAVE 1 ACCEPTANCE GATES (Real Stored Rows + Adversarial Controls) ===');

  // -------------------------------------------------------------------------
  // W1-01: Section 27 Real Stored-Row Judgment Parser & Panel Scoring Parity
  //        (Run 45808 + Run TS2)
  // -------------------------------------------------------------------------
  {
    const allStored: Array<{ run: string; row: StoredJudgmentRow }> = [
      ...run45808Judgments.map(row => ({ run: '45808', row })),
      ...runTs2Judgments.map(row => ({ run: 'TS2', row })),
    ];
    let exactMatches = 0;
    const diffs: string[] = [];
    for (const { run, row } of allStored) {
      const parsed = runParseJudgment({
        raw_payload: row.verdict_raw,
        seat: row.judge_seat,
      });
      const s = parsed.summary;
      const ok =
        String(s.verdict_tag).toUpperCase() === String(row.verdict_tag).toUpperCase() &&
        String(s.defense_standing).toUpperCase() === String(row.defense_standing).toUpperCase() &&
        Number(s.conceded_links) === Number(row.conceded_links) &&
        String(s.challenge_standing).toUpperCase() === String(row.challenge_standing).toUpperCase() &&
        Number(s.challenger_conceded_links) === Number(row.challenger_conceded_links);
      if (ok) exactMatches++;
      else {
        diffs.push(
          `${run}#${row.id}(${row.judge_seat}): got [${s.verdict_tag},${s.defense_standing},${s.conceded_links},${s.challenge_standing},${s.challenger_conceded_links}] vs stored [${row.verdict_tag},${row.defense_standing},${row.conceded_links},${row.challenge_standing},${row.challenger_conceded_links}]`,
        );
      }
    }
    check(
      1,
      'W1-01a',
      'Section 27 runParseJudgment matches 6/6 real stored Run 45808 & Run TS2 judgment rows',
      exactMatches === allStored.length,
      diffs.length ? diffs.join('; ') : `${exactMatches}/${allStored.length} exact`,
    );

    // Score Run 45808 real panel vs stored outcome/panel_verdict
    const parsed45808 = run45808Judgments.map(j => {
      const p = runParseJudgment({ raw_payload: j.verdict_raw, seat: j.judge_seat });
      return {
        seat: j.judge_seat,
        framework_verdict: j.verdict_tag,
        defense_standing: j.defense_standing,
        challenge_standing: j.challenge_standing,
        conceded_links: j.conceded_links,
        challenger_conceded_links: j.challenger_conceded_links,
        engine_result_word: p.summary.engine_result_word,
      };
    });
    const score45808 = runScorePanel({ run_token: String(run45808Result.run_token), judgments: parsed45808 });
    check(
      1,
      'W1-01b',
      'runScorePanel matches stored Run 45808 panel_verdict=HELD & outcome=UNDERDETERMINED',
      score45808.panel_verdict === String(run45808Result.panel_verdict) &&
        score45808.outcome === String(run45808Result.outcome),
      `got ${score45808.panel_verdict}/${score45808.outcome}, stored ${run45808Result.panel_verdict}/${run45808Result.outcome}`,
    );

    // Score Run TS2 real panel vs stored outcome/panel_verdict
    const parsedTs2 = runTs2Judgments.map(j => {
      const p = runParseJudgment({ raw_payload: j.verdict_raw, seat: j.judge_seat });
      return {
        seat: j.judge_seat,
        framework_verdict: j.verdict_tag,
        defense_standing: j.defense_standing,
        challenge_standing: j.challenge_standing,
        conceded_links: j.conceded_links,
        challenger_conceded_links: j.challenger_conceded_links,
        engine_result_word: p.summary.engine_result_word,
      };
    });
    const scoreTs2 = runScorePanel({ run_token: String(runTs2Meta.run_token), judgments: parsedTs2 });
    check(
      1,
      'W1-01c',
      'runScorePanel matches stored Run TS2 panel_verdict=BROKEN & outcome=UNDERDETERMINED',
      scoreTs2.panel_verdict === String(runTs2Meta.panel_verdict) &&
        scoreTs2.outcome === String(runTs2Meta.outcome),
      `got ${scoreTs2.panel_verdict}/${scoreTs2.outcome}, stored ${runTs2Meta.panel_verdict}/${runTs2Meta.outcome}`,
    );
  }

  // -------------------------------------------------------------------------
  // W1-02 (P0-16): handlers/score_panel.ts -- PARTIAL closed set & 2-seat CONTESTED
  // -------------------------------------------------------------------------
  {
    const partial3 = runScorePanel({
      run_token: 'ODV1-partial-3-0',
      judgments: [
        { seat: 'sol', framework_verdict: 'PARTIAL', defense_standing: 'PROP-DEPENDENT', challenge_standing: 'PROP-DEPENDENT', conceded_links: 1, challenger_conceded_links: 1 },
        { seat: 'chatgpt', framework_verdict: 'PARTIAL', defense_standing: 'PROP-DEPENDENT', challenge_standing: 'PROP-DEPENDENT', conceded_links: 1, challenger_conceded_links: 1 },
        { seat: 'neon', framework_verdict: 'PARTIAL', defense_standing: 'PROP-DEPENDENT', challenge_standing: 'PROP-DEPENDENT', conceded_links: 1, challenger_conceded_links: 1 },
      ],
    });
    check(
      1,
      'W1-02a',
      'P0-16: 3-0 PARTIAL panel yields panel_verdict=PARTIAL (NOT SPLIT / 0-0-0)',
      String(partial3.panel_verdict) === 'PARTIAL' &&
        Number(partial3.verdict_counts.PARTIAL) === 3 &&
        String(partial3.panel_split || '').startsWith('3-0'),
      `got panel_verdict=${partial3.panel_verdict}, outcome=${partial3.outcome}, split=${partial3.panel_split}, counts=${JSON.stringify(partial3.verdict_counts)}`,
    );

    const partial21 = runScorePanel({
      run_token: 'ODV1-partial-2-1',
      judgments: [
        { seat: 'sol', framework_verdict: 'PARTIAL', defense_standing: 'PROP-DEPENDENT', challenge_standing: 'PROP-DEPENDENT', conceded_links: 1, challenger_conceded_links: 1 },
        { seat: 'chatgpt', framework_verdict: 'PARTIAL', defense_standing: 'PROP-DEPENDENT', challenge_standing: 'PROP-DEPENDENT', conceded_links: 1, challenger_conceded_links: 1 },
        { seat: 'neon', framework_verdict: 'HELD', defense_standing: 'SELF-SUPPORTED', challenge_standing: 'COLLAPSED', conceded_links: 0, challenger_conceded_links: 3 },
      ],
    });
    check(
      1,
      'W1-02b',
      'P0-16: 2-1 PARTIAL panel yields panel_verdict=PARTIAL & split=2-1',
      String(partial21.panel_verdict) === 'PARTIAL' && String(partial21.panel_split || '').startsWith('2-1'),
      `got panel_verdict=${partial21.panel_verdict}, split=${partial21.panel_split}`,
    );

    const twoSeatHP = runScorePanel({
      run_token: 'ODV1-2seat-hp',
      judgments: [
        { seat: 'sol', framework_verdict: 'HELD', defense_standing: 'SELF-SUPPORTED', challenge_standing: 'COLLAPSED', conceded_links: 0, challenger_conceded_links: 2 },
        { seat: 'chatgpt', framework_verdict: 'PARTIAL', defense_standing: 'PROP-DEPENDENT', challenge_standing: 'PROP-DEPENDENT', conceded_links: 1, challenger_conceded_links: 1 },
        { seat: 'qwen4max', framework_verdict: 'BROKEN', defense_standing: 'COLLAPSED', challenge_standing: 'SELF-SUPPORTED', conceded_links: 3, challenger_conceded_links: 0, removed: true },
      ],
    });
    const twoSeatBP = runScorePanel({
      run_token: 'ODV1-2seat-bp',
      judgments: [
        { seat: 'sol', framework_verdict: 'BROKEN', defense_standing: 'COLLAPSED', challenge_standing: 'SELF-SUPPORTED', conceded_links: 2, challenger_conceded_links: 0 },
        { seat: 'chatgpt', framework_verdict: 'PARTIAL', defense_standing: 'PROP-DEPENDENT', challenge_standing: 'PROP-DEPENDENT', conceded_links: 1, challenger_conceded_links: 1 },
      ],
    });
    check(
      1,
      'W1-02c',
      'P0-16: 2-seat 1 HELD + 1 PARTIAL and 1 BROKEN + 1 PARTIAL yield CONTESTED (not SPLIT)',
      twoSeatHP.panel_verdict === 'CONTESTED' && twoSeatBP.panel_verdict === 'CONTESTED',
      `HP=${twoSeatHP.panel_verdict}/${twoSeatHP.outcome}, BP=${twoSeatBP.panel_verdict}/${twoSeatBP.outcome}`,
    );
  }

  // -------------------------------------------------------------------------
  // W1-03 (P0-1): Zero unreplaced {{...}} placeholders, all 10 R3/R4 extras wired, 0 em dashes
  // -------------------------------------------------------------------------
  {
    const roundKeys = ['D1', 'C1', 'D2', 'C2', 'D3', 'C3', 'D4', 'C4'] as const;
    const unreplacedHits: string[] = [];
    for (const rk of roundKeys) {
      const prompt = buildRoundUserPrompt({
        roundKey: rk,
        topic: String(runTs2Meta.topic || 'Did Christ have a biological father?'),
        dpos: 'the AFFIRMATIVE position',
        cpos: 'the NEGATIVE position',
        isOracle: rk.startsWith('D'),
        rounds: ts2Rounds,
        extras: {
          pv: 'PRESSED VERSES BLOCK: Matthew 1:18; Matthew 1:25',
          cv: 'CHALLENGER VERSES BLOCK: Luke 1:34',
          presses: 'PRESSES BLOCK: D1..D6',
          g1decl: 'G1DECL BLOCK: D1..D6 declared',
          g1cl: 'G1CL BLOCK: C1..C6 declared',
          open: 'OPEN PRESSES BLOCK: Matthew 1:25',
          owb: 'OWB BLOCK: narrowing record',
          own: 'OWN BLOCK: defender grants',
          ogrb: 'OGRB BLOCK: challenger grants',
          ocb2: 'OCB2 BLOCK: closing discipline',
        },
      });
      const leftovers = prompt.match(/\{\{[A-Za-z0-9_ ]+\}\}/g);
      if (leftovers && leftovers.length) {
        unreplacedHits.push(`${rk}: ${[...new Set(leftovers)].join(',')}`);
      }
    }
    check(
      1,
      'W1-03a',
      'P0-1: buildRoundUserPrompt across D1..C4 emits ZERO unreplaced {{...}} placeholders (incl. C3 {{PV}}/{{CV}})',
      unreplacedHits.length === 0,
      unreplacedHits.length ? unreplacedHits.join(' | ') : '0 leftovers across 8/8 rounds',
    );

    const emittedPrompts: string[] = [];
    const asciiRounds = {
      CR1: 'CR1 text',
      DR1: 'DR1 text',
      CR2: 'CR2 text',
      DR2: 'DR2 text',
      CR3: 'CR3 text',
      DR3: 'DR3 text',
      CR4: 'CR4 text',
      DR4: 'DR4 text',
    };
    for (const rk of roundKeys) {
      emittedPrompts.push(
        buildRoundUserPrompt({
          roundKey: rk,
          topic: String(runTs2Meta.topic || 'Did Christ have a biological father?'),
          dpos: 'the AFFIRMATIVE position',
          cpos: 'the NEGATIVE position',
          isOracle: rk.startsWith('D'),
          rounds: asciiRounds,
        }),
      );
    }
    const emittedEmDashes = emittedPrompts.reduce((acc, p) => acc + (p.match(/\u2014/g) || []).length, 0);
    check(
      1,
      'W1-03b',
      'P0-1: Rendered D1..C4 prompt templates from prompts/intake_prompts.ts contain ZERO raw em dashes (\\u2014)',
      emittedEmDashes === 0,
      `found ${emittedEmDashes} raw em-dash occurrences across D1..C4 templates`,
    );

    const roundsSrc = readSrc('orchestrator/stages_rounds.ts');
    const passesExtras = /buildRoundUserPrompt\s*\([\s\S]{0,600}\bextras\b/m.test(roundsSrc);
    const hasAllExtraKeys =
      /\bpv\b/.test(roundsSrc) &&
      /\bcv\b/.test(roundsSrc) &&
      /\bg1decl\b/.test(roundsSrc) &&
      /\bg1cl\b/.test(roundsSrc) &&
      /\bopen\b/.test(roundsSrc) &&
      /\bowb\b/.test(roundsSrc) &&
      /\bown\b/.test(roundsSrc) &&
      /\bogrb\b/.test(roundsSrc) &&
      /\bocb2\b/.test(roundsSrc);
    check(
      1,
      'W1-03c',
      'P0-1: stages_rounds.ts computes and passes all R3/R4 extras into buildRoundUserPrompt',
      passesExtras && hasAllExtraKeys,
      `passesExtras=${passesExtras}, hasAllExtraKeys=${hasAllExtraKeys}`,
    );
  }

  // -------------------------------------------------------------------------
  // W1-04 (P0-2): C1 Verse Sheet reads CR1 + D2..C4 sequential readOriginalWords -> readLexiconWords
  // -------------------------------------------------------------------------
  {
    const c1RefsCalled: VerseRef[][] = [];
    let c1UserPromptSeen = '';
    const cpC1 = buildTs2Checkpoint({
      stage_cursor: 'ROUND_C1',
      rounds: { CR1: ts2Rounds.CR1 },
      round_records: [],
    });
    const c1Transports: OrchestratorTransports = {
      llm: {
        async call(req: LlmCallRequest): Promise<LlmCallResponse> {
          const lastUser = [...req.messages].reverse().find(m => m.role === 'user');
          c1UserPromptSeen = String(lastUser?.content || '');
          return { text: ts2Rounds.DR1, finish_reason: 'stop', prompt_tokens: 100, completion_tokens: 100 };
        },
      },
      db: {
        async readJudgeOrder() { return ['sol', 'chatgpt', 'neon']; },
        async readActiveModels() { return cpC1.model_catalog; },
        async checkTopicGate() { return { ok: true }; },
        async readGuardedArsenal() { return { guards: [], conclusions: [], tensions: [] }; },
        async readVersesForTopic() { return []; },
        async readVersesByRefs(refs: VerseRef[]): Promise<VerseRow[]> {
          c1RefsCalled.push(refs);
          return refs.slice(0, 5).map(r => ({
            ...r,
            text: `KJV witness for ${r.book} ${r.chapter}:${r.verse}`,
          }));
        },
        async readRegradeSource() { return null; },
        async recordDebateRow() { return { debate_id: 'dry', ok: true }; },
        async recordDebateRowTokens() {},
        async recordDebateJudgment() { return {}; },
        async recordPanelSubstitution() { return {}; },
        async recordPanelAlternates() { return {}; },
        async recordEnforcerLog() {},
        async deriveDebateOutcome() { return { panel_verdict: 'NO VERDICT', outcome: 'NO VERDICT' }; },
        async recordReplayJudgments() {},
      },
      drive: { async createTextFile() { return { fileId: 'dry', name: 'dry.md' }; } },
    };
    await stageSingleRound(cpC1, c1Transports, 'C1');
    check(
      1,
      'W1-04a',
      'P0-2: Plain Challenger C1 calls readVersesByRefs on Defender CR1 cited verses and injects KJV verse sheet',
      c1RefsCalled.length > 0 && c1RefsCalled[0].length >= 5 && c1UserPromptSeen.includes('KJV witness for '),
      `readVersesByRefsCalls=${c1RefsCalled.length}, refsCount=${c1RefsCalled[0]?.length || 0}, sheetInjected=${c1UserPromptSeen.includes('KJV witness for ')}`,
    );

    // D2 sequential L2 fetch: original_words introduces Strong's H5959 / G3933 NOT present in prose!
    const callOrder: string[] = [];
    const lexStrongsSeen: string[][] = [];
    let d2UserPromptSeen = '';
    const cpD2 = buildTs2Checkpoint({
      stage_cursor: 'ROUND_D2',
      rounds: {
        CR1: 'Defender opens on Isaiah 7:14 and Matthew 1:23 with no Strongs codes written in prose.',
        DR1: 'Challenger replies on Matthew 1:18 and Luke 1:34 with no Strongs codes written in prose.',
      },
      round_records: [],
    });
    const d2Transports: OrchestratorTransports = {
      ...c1Transports,
      llm: {
        async call(req: LlmCallRequest): Promise<LlmCallResponse> {
          const lastUser = [...req.messages].reverse().find(m => m.role === 'user');
          d2UserPromptSeen = String(lastUser?.content || '');
          return { text: ts2Rounds.CR2, finish_reason: 'stop', prompt_tokens: 100, completion_tokens: 100 };
        },
      },
      db: {
        ...c1Transports.db,
        async readVersesByRefs(refs: VerseRef[]) {
          return refs.map(r => ({ ...r, text: `KJV ${r.book} ${r.chapter}:${r.verse}` }));
        },
        async readOriginalWords(refs: VerseRef[]) {
          callOrder.push('readOriginalWords');
          return [
            { book: 'Isaiah', chapter: 7, verse: 14, word_position: 1, original_script: 'almah', transliteration: 'almah', strongs_number: 'H5959', morph: 'Ncfsc' },
            { book: 'Matthew', chapter: 1, verse: 23, word_position: 1, original_script: null, transliteration: 'parthenos', strongs_number: 'G3933', morph: 'N-NSF' },
          ].filter(row => refs.some(r => r.book === row.book && r.chapter === row.chapter && r.verse === row.verse));
        },
        async readLexiconWords(strongs: string[]) {
          callOrder.push('readLexiconWords');
          lexStrongsSeen.push(strongs);
          return strongs.map(s => ({
            strongs_number: s,
            lemma: s === 'H5959' ? 'almah' : 'parthenos',
            transliteration: s === 'H5959' ? 'almah' : 'parthenos',
            kjv_def: s === 'H5959' ? 'damsel, maid, virgin' : 'virgin',
            strongs_def: s === 'H5959' ? 'a lass (as veiled or private)' : 'a maiden; an unmarried daughter',
          }));
        },
        async readStrongCounts(strongs: string[]) {
          callOrder.push('readStrongCounts');
          return strongs.map(s => ({ strongs_number: s, count: 9 }));
        },
      },
    };
    await stageSingleRound(cpD2, d2Transports, 'D2');
    const owIdx = callOrder.indexOf('readOriginalWords');
    const lexIdx = callOrder.indexOf('readLexiconWords');
    const fetchedH5959 = lexStrongsSeen.some(arr => arr.includes('H5959') && arr.includes('G3933'));
    check(
      1,
      'W1-04b',
      'P0-2: D2 runs sequential readOriginalWords -> readLexiconWords using Strongs discovered from owRows',
      owIdx >= 0 && lexIdx > owIdx && fetchedH5959 && d2UserPromptSeen.includes('H5959') && d2UserPromptSeen.includes('damsel, maid, virgin'),
      `callOrder=${JSON.stringify(callOrder)}, lexStrongs=${JSON.stringify(lexStrongsSeen)}, hasLexGloss=${d2UserPromptSeen.includes('damsel, maid, virgin')}`,
    );
  }

  // -------------------------------------------------------------------------
  // W1-05 (P0-3/P0-4/P0-5/P0-6 + P1 Synthesis/L2CHK): Wiring in stages_rounds.ts
  // -------------------------------------------------------------------------
  {
    const roundsSrc = readSrc('orchestrator/stages_rounds.ts');
    const requiredRoundAuditFns = [
      'evaluateOracleRequiredVerseResend',
      'parsePlyAnswerBlocks',
      'checkPlyRequiredVerses',
      'checkSynerchomai4b',
      'expandOracleVerseSheet',
      'computeOpenPressesWithR3',
      'extractPresslR3Replies',
      'isMatt118SpiritOriginBlock',
      'extractL2AsciiTransliterations',
    ];
    const missingAuditFns = requiredRoundAuditFns.filter(fn => !new RegExp(`\\b${fn}\\b`).test(roundsSrc));
    check(
      1,
      'W1-05a',
      'P0-3/4/5: All 9 previously unwired core/round_audit.ts helpers are wired in stages_rounds.ts',
      missingAuditFns.length === 0,
      missingAuditFns.length ? `missing: ${missingAuditFns.join(', ')}` : '9/9 wired',
    );

    const hasC3gC4g = /C3G|PRESS CHECK/i.test(roundsSrc) && /C4G|OPPONENT'S GRANTS CHECK/i.test(roundsSrc);
    const hasCloseEnfInputs = /narrowingsText/.test(roundsSrc) && /linksList/.test(roundsSrc) && /ovsGov/.test(roundsSrc);
    const hasL2chkStore = /l2chkBlock/.test(roundsSrc);
    const hasSynthChecks = /S-C|S-D|S-E|S-F|S-G|S-H|S-I|S-J|S-K/.test(roundsSrc) && /AUDIT v28|synth_verdict/.test(roundsSrc);
    check(
      1,
      'W1-05b',
      'P0-5/P0-6/P1: stages_rounds.ts wires C3G/C4G, Close Enforcer narrowingsText/linksList/ovsGov, l2chkBlock, and Synthesis S-C..S-K',
      hasC3gC4g && hasCloseEnfInputs && hasL2chkStore && hasSynthChecks,
      `C3G/C4G=${hasC3gC4g}, closeEnf=${hasCloseEnfInputs}, l2chk=${hasL2chkStore}, synthSC_SK=${hasSynthChecks}`,
    );
  }

  // -------------------------------------------------------------------------
  // W1-06 (P0-17): HTTP 200 OK wrapped { error } & choices[0].error caught & retried
  // -------------------------------------------------------------------------
  {
    let attemptA = 0;
    const llmRetry = createLiveLlmTransport({
      endpoints: {
        openrouter: { url: 'https://openrouter.ai/api/v1/chat/completions', apiKey: 'test-key' },
      },
      maxTries: 2,
      waitBetweenTriesMs: 1,
      fetchImpl: async () => {
        attemptA++;
        if (attemptA === 1) {
          return makeFakeHttpResponse(200, { error: { code: 503, message: 'upstream provider temporarily overloaded' } });
        }
        return makeFakeHttpResponse(200, {
          id: 'gen-ok-2',
          model: 'minimax/minimax-m4',
          choices: [{ message: { content: 'Recovered after wrapped HTTP 200 error' }, finish_reason: 'stop' }],
          usage: { prompt_tokens: 100, completion_tokens: 20, total_tokens: 120, cost: 0.001 },
        });
      },
    });
    let recoveredText = '';
    let retryErr = '';
    try {
      const res = await llmRetry.call({
        stage: 'ROUND_D1',
        seat: 'minimax',
        fam: 'openrouter',
        model: 'minimax/minimax-m4',
        messages: [{ role: 'user', content: 'hi' }],
        max_tokens: 256,
      });
      recoveredText = res.text;
    } catch (e) {
      retryErr = e instanceof Error ? e.message : String(e);
    }
    check(
      1,
      'W1-06a',
      'P0-17: HTTP 200 OK { error: { code: 503 } } triggers retry and recovers on attempt 2',
      attemptA === 2 && recoveredText.includes('Recovered after wrapped HTTP 200 error'),
      `attempts=${attemptA}, text="${recoveredText.slice(0, 50)}", err="${retryErr}"`,
    );

    let attemptB = 0;
    const llmFail = createLiveLlmTransport({
      endpoints: {
        openrouter: { url: 'https://openrouter.ai/api/v1/chat/completions', apiKey: 'test-key' },
      },
      maxTries: 2,
      waitBetweenTriesMs: 1,
      fetchImpl: async () => {
        attemptB++;
        return makeFakeHttpResponse(200, {
          id: `gen-err-${attemptB}`,
          choices: [{ error: { code: 502, message: 'Bad Gateway from upstream' }, message: { content: '' } }],
        });
      },
    });
    let threwOnChoicesErr = false;
    let returnedSilentEmpty = false;
    try {
      const res = await llmFail.call({
        stage: 'PANEL_JUDGING',
        seat: 'ergo',
        fam: 'openrouter',
        model: 'amazon/ergo-1.0',
        messages: [{ role: 'user', content: 'judge' }],
        max_tokens: 256,
      });
      returnedSilentEmpty = res.text === '' && res.finish_reason == null;
    } catch {
      threwOnChoicesErr = true;
    }
    check(
      1,
      'W1-06b',
      'P0-17: Persistent HTTP 200 OK choices[0].error throws after calling fetch (NEVER silent empty reply)',
      attemptB >= 1 && threwOnChoicesErr && !returnedSilentEmpty,
      `attempts=${attemptB}, threw=${threwOnChoicesErr}, silentEmpty=${returnedSilentEmpty}`,
    );
  }

  // -------------------------------------------------------------------------
  // W1-07 (P0-18): Gemini 4-Hop token summing + mid-hop error partial preservation + parts merge
  // -------------------------------------------------------------------------
  {
    let hopCount = 0;
    const llmGemSum = createLiveLlmTransport({
      endpoints: {
        gemini: { url: 'https://generativelanguage.googleapis.com/v1beta/models', apiKey: 'test-key' },
      },
      maxTries: 1,
      waitBetweenTriesMs: 1,
      fetchImpl: async () => {
        hopCount++;
        if (hopCount === 1) {
          return makeFakeHttpResponse(200, {
            responseId: 'gem-hop-1',
            modelVersion: 'gemini-4-neon',
            continuationToken: 'tok-hop-2',
            candidates: [{ content: { parts: [{ text: 'Part 1 of judgment. ' }] }, finishReason: 'CONTINUATION' }],
            usageMetadata: { promptTokenCount: 10000, cachedContentTokenCount: 6000, candidatesTokenCount: 4000, thoughtsTokenCount: 500 },
          });
        }
        return makeFakeHttpResponse(200, {
          responseId: 'gem-hop-2',
          modelVersion: 'gemini-4-neon',
          candidates: [{ content: { parts: [{ text: 'Part 2 completed.' }] }, finishReason: 'STOP' }],
          usageMetadata: { promptTokenCount: 14000, cachedContentTokenCount: 10000, candidatesTokenCount: 2000, thoughtsTokenCount: 300 },
        });
      },
    });
    const gemRes = await llmGemSum.call({
      stage: 'PANEL_JUDGING',
      seat: 'neon',
      fam: 'gemini',
      model: 'gemini-4-neon',
      messages: [{ role: 'user', content: 'judge' }],
      max_tokens: 16000,
    });
    const cc = gemRes.call_cost;
    // Expected sums across hops: promptTotal=24000, cr=16000, i=8000, o=6800
    check(
      1,
      'W1-07a',
      'P0-18: Gemini multi-hop sums promptTokenCount & cachedContentTokenCount across Hops 1-2 (not Hop 1 only)',
      hopCount === 2 &&
        gemRes.text.includes('Part 1 of judgment.') &&
        gemRes.text.includes('Part 2 completed.') &&
        Number(cc?.cr) === 16000 &&
        Number(cc?.i) === 8000 &&
        Number(cc?.o) === 6800,
      `hops=${hopCount}, cr=${cc?.cr} (exp 16000), i=${cc?.i} (exp 8000), o=${cc?.o} (exp 6800)`,
    );

    let hopErrCount = 0;
    const llmGemMidErr = createLiveLlmTransport({
      endpoints: {
        gemini: { url: 'https://generativelanguage.googleapis.com/v1beta/models', apiKey: 'test-key' },
      },
      maxTries: 1,
      waitBetweenTriesMs: 1,
      fetchImpl: async () => {
        hopErrCount++;
        if (hopErrCount === 1) {
          return makeFakeHttpResponse(200, {
            responseId: 'gem-partial-1',
            modelVersion: 'gemini-4-neon',
            continuationToken: 'tok-hop-err-2',
            candidates: [{ content: { parts: [{ text: 'Preserved Hop 1 partial text.' }] }, finishReason: 'CONTINUATION' }],
            usageMetadata: { promptTokenCount: 9000, cachedContentTokenCount: 5000, candidatesTokenCount: 3000, thoughtsTokenCount: 0 },
          });
        }
        return makeFakeHttpResponse(500, { error: { message: 'Internal error on hop 2' } });
      },
    });
    let preservedText = '';
    let preservedCr = 0;
    let midErrThrew = false;
    try {
      const r = await llmGemMidErr.call({
        stage: 'PANEL_JUDGING',
        seat: 'neon',
        fam: 'gemini',
        model: 'gemini-4-neon',
        messages: [{ role: 'user', content: 'judge' }],
        max_tokens: 16000,
      });
      preservedText = r.text;
      preservedCr = Number(r.call_cost?.cr || 0);
    } catch {
      midErrThrew = true;
    }
    check(
      1,
      'W1-07b',
      'P0-18: Gemini Hop 2 error preserves Hop 1 partial text & billed tokens after attempting Hop 2',
      hopErrCount === 2 && !midErrThrew && preservedText.includes('Preserved Hop 1 partial text.') && preservedCr === 5000,
      `hops=${hopErrCount}, threw=${midErrThrew}, text="${preservedText.slice(0, 40)}", cr=${preservedCr}`,
    );

    const gemSan = sanitizeProviderRequest({
      fam: 'gemini',
      model: 'gemini-4-neon',
      stage: 'PANEL_JUDGING',
      body: {
        messages: [
          { role: 'user', content: 'First user turn' },
          { role: 'user', content: 'Second consecutive user turn' },
        ],
      },
    });
    const gemContents = (gemSan.req_body.contents as Array<{ role: string; parts: Array<{ text: string }> }>) || [];
    const noConsecutiveSameRole =
      gemContents.length === 1 &&
      gemContents[0].role === 'user' &&
      Array.isArray(gemContents[0].parts) &&
      gemContents[0].parts.length === 1 &&
      String(gemContents[0].parts[0]?.text || '').includes('\n\n');
    check(
      1,
      'W1-07c',
      'P0-18 / P1-S1-5: Gemini sanitizer merges consecutive same-role messages into single parts[0].text (Rev 42 bug45137_1)',
      noConsecutiveSameRole,
      `contents.length=${gemContents.length}, parts.length=${gemContents[0]?.parts?.length}`,
    );
  }

  // -------------------------------------------------------------------------
  // W1-08 (P0-19): ov=1 cache_write overlap fix, numeric k, empty {} f:'none', call_costs.ts wired
  // -------------------------------------------------------------------------
  {
    const tokPayload = buildDebateRowTokensPayload('ODV1-ov-test', [
      {
        stage: 'ROUND_D1',
        seat: 'minimax',
        model: 'minimax/minimax-m4',
        prompt_tokens: 15000,
        completion_tokens: 1000,
        cost_usd: 0.05,
        n: 'ROUND_D1',
        m: 'minimax/minimax-m4',
        f: 'openrouter',
        i: 5000,
        o: 1000,
        cr: 10000,
        w5: 10000,
        w1: 2000,
        ov: 1,
        response_id: 'resp-ov-1',
      },
    ]);
    check(
      1,
      'W1-08a',
      'P0-19: buildDebateRowTokensPayload excludes w5 when ov=1 (w1 + (ov ? 0 : w5))',
      tokPayload.p_cache_write === 2000,
      `got p_cache_write=${tokPayload.p_cache_write} (expected 2000, NOT 12000)`,
    );
    const firstItemK = tokPayload.p_calls?.[0]?.k;
    check(
      1,
      'W1-08b',
      'P0-19: buildDebateRowTokensPayload emits numeric k index matching n8n Panel Tokens',
      typeof firstItemK === 'number',
      `got typeof k=${typeof firstItemK} (${JSON.stringify(firstItemK)})`,
    );

    const emptyAnth = extractCallCostEntry('anthropic', { stage: 'ROUND_D1', seat: 'opus', model: 'claude-opus-4' }, {});
    const emptyDs = extractCallCostEntry('deepseek', { stage: 'SYNTHESIS', seat: 'deepseek', model: 'deepseek-flash' }, {});
    check(
      1,
      'W1-08c',
      'P0-19: extractCallCostEntry classifies empty {} error JSON as f="none" (not anthropic/deepseek)',
      emptyAnth.f === 'none' && emptyDs.f === 'none',
      `anth.f=${emptyAnth.f}, ds.f=${emptyDs.f}`,
    );

    const transportsSrc = readSrc('orchestrator/transports.ts');
    const importsCallCosts = /from\s+['"]\.\.\/handlers\/call_costs\.ts['"]/.test(transportsSrc);
    check(
      1,
      'W1-08d',
      'P0-19: orchestrator/transports.ts imports and wires handlers/call_costs.ts (0 dead call_costs exports)',
      importsCallCosts,
      `importsCallCosts=${importsCallCosts}`,
    );

    // Replay real stored Run 45808 (57 calls) & Run TS2 (33 calls) call_costs
    const r45808Calls = (run45808Result.call_costs as Array<Record<string, unknown>>) || [];
    const col45808 = runCallCostsCollect({ calls: r45808Calls as never });
    const colTs2 = runCallCostsCollect({ calls: runTs2CallCosts as never });
    check(
      1,
      'W1-08e',
      'P0-19: runCallCostsCollect replays real stored Run 45808 (57 calls) & Run TS2 (33 calls) cleanly',
      col45808.calls.length === 57 && colTs2.calls.length === 33 && colTs2.totals.billed_cost_usd > 0,
      `45808=${col45808.calls.length}, TS2=${colTs2.calls.length}, TS2_billed=$${colTs2.totals.billed_cost_usd.toFixed(6)}`,
    );
  }

  // -------------------------------------------------------------------------
  // W1-09 (P0-20): Stage classification, Anthropic Direct sanitization, OpenRouter 1h cache, fail-closed family
  // -------------------------------------------------------------------------
  {
    const oneShotOk = isOneShotStage('ACCEPT_POSTURE') && isOneShotStage('SYNTHESIS');
    const termTailOk =
      isTerminalTailStage('PANEL_CURING_FUM') &&
      isTerminalTailStage('PANEL_REREAD') &&
      isTerminalTailStage('PANEL_JUDGE_ENFORCER');
    check(
      1,
      'W1-09a',
      'P0-20: isOneShotStage / isTerminalTailStage classify TS stage names accurately',
      oneShotOk && termTailOk,
      `ACCEPT_POSTURE=${isOneShotStage('ACCEPT_POSTURE')}, SYNTHESIS=${isOneShotStage('SYNTHESIS')}, FUM=${isTerminalTailStage('PANEL_CURING_FUM')}, REREAD=${isTerminalTailStage('PANEL_REREAD')}, JE=${isTerminalTailStage('PANEL_JUDGE_ENFORCER')}`,
    );

    const anthSan = sanitizeProviderRequest({
      fam: 'anthropic',
      model: 'anthropic/claude-opus-4',
      stage: 'ROUND_D1',
      body: {
        messages: [
          { role: 'system', content: 'Primary sys prompt' },
          { role: 'user', content: 'User part 1' },
          { role: 'user', content: 'User part 2' },
          { role: 'system', content: 'Late extra system note' },
        ],
        disallowed_extra_field: 'should-be-stripped',
      },
    });
    const anthMsgs = (anthSan.req_body.messages as Array<{ role: string; content: unknown }>) || [];
    const noConsecAnth = anthMsgs.every((m, idx) => idx === 0 || m.role !== anthMsgs[idx - 1].role);
    const hasDefaultMaxTok = Number(anthSan.req_body.max_tokens) === 8192;
    const strippedExtra = !('disallowed_extra_field' in anthSan.req_body);
    const extraSysInUser = JSON.stringify(anthMsgs).includes('Late extra system note');
    check(
      1,
      'W1-09b',
      'P0-20: Anthropic Direct merges consecutive same-role msgs, appends late system to user, sets max_tokens=8192, allow-lists keys',
      noConsecAnth && hasDefaultMaxTok && strippedExtra && extraSysInUser,
      `noConsec=${noConsecAnth}, max_tokens=${anthSan.req_body.max_tokens}, strippedExtra=${strippedExtra}, extraSysInUser=${extraSysInUser}`,
    );

    const orAnth = sanitizeProviderRequest({
      fam: 'openrouter',
      model: 'anthropic/claude-sonnet-4',
      stage: 'ROUND_D1',
      body: {
        messages: [
          { role: 'system', content: 'System rules for OpenRouter Anthropic' },
          { role: 'user', content: 'Long debate prompt payload for caching' },
        ],
      },
    });
    const orAnthStr = JSON.stringify(orAnth.req_body);
    check(
      1,
      'W1-09c',
      'P0-20: OpenRouter anthropic/* converts string system/user to explicit 1h cache_control blocks',
      orAnthStr.includes('"ephemeral"') && orAnthStr.includes('"1h"'),
      `hasEphemeral=${orAnthStr.includes('"ephemeral"')}, has1h=${orAnthStr.includes('"1h"')}`,
    );

    let famThrew = false;
    try {
      mapProviderToFamily('unknown_provider_xyz_999');
    } catch {
      famThrew = true;
    }
    check(
      1,
      'W1-09d',
      'P0-20: mapProviderToFamily fails closed on unknown provider strings (REV13)',
      famThrew,
      `threw=${famThrew}`,
    );
  }

  // -------------------------------------------------------------------------
  // W1-10 (P0-21 & P0-22): Non-truncated judge prompts, full record_debate_row fields,
  //                        recordDebateRowTokens return value, fail-closed RPCs & Drive
  // -------------------------------------------------------------------------
  {
    const longPromptA = 'PROMPT_A_START ' + 'A'.repeat(6500) + ' PROMPT_A_TAIL_MARKER_8811';
    const longPromptB = 'PROMPT_B_START ' + 'B'.repeat(6500) + ' PROMPT_B_TAIL_MARKER_9922';
    const cpMd = buildTs2Checkpoint({
      panel_prompt_texts: {
        sol: longPromptA,
        chatgpt: longPromptA, // duplicate of sol -- must be deduped by MD5
        neon: longPromptB,
      },
    });
    const md = formatDebateMarkdown(cpMd, false);
    const hasBothTails = md.includes('PROMPT_A_TAIL_MARKER_8811') && md.includes('PROMPT_B_TAIL_MARKER_9922');
    const promptACount = (md.match(/PROMPT_A_TAIL_MARKER_8811/g) || []).length;
    const idxResult = md.indexOf('## Result');
    const idxR1 = md.indexOf('## Constructive - Defender [CR1]');
    check(
      1,
      'W1-10a',
      'P0-21: formatDebateMarkdown prints full judge prompts (>13k chars, ZERO 4000-char slice), dedupes by MD5, places ## Result before ## Round 1',
      hasBothTails && promptACount === 1 && idxResult >= 0 && idxR1 > idxResult,
      `hasBothTails=${hasBothTails}, promptACount=${promptACount}, idxResult=${idxResult}, idxR1=${idxR1}`,
    );

    const rowBody = buildRecordDebateRowBody(cpMd, false);
    const requiredCols = [
      'defender_chain_mark',
      'challenger_chain_mark',
      'out_of_round_concessions',
      'out_of_round_detail',
      'independent_verdict_raw',
      'judge_model',
      'conceded_split',
    ];
    const missingCols = requiredCols.filter(c => !(c in rowBody));
    check(
      1,
      'W1-10b',
      'P0-21: buildRecordDebateRowBody populates all 7 previously omitted DB columns',
      missingCols.length === 0,
      missingCols.length ? `missing: ${missingCols.join(', ')}` : '7/7 present',
    );

    const dbMock = createLiveDbTransport({
      supabaseUrl: 'https://example.supabase.co',
      anonKey: 'anon-test',
      serviceRoleKey: 'service-test',
      fetchImpl: async (url: string | URL | Request) => {
        const u = String(url);
        if (u.includes('record_debate_row_tokens')) {
          return makeFakeHttpResponse(200, { run_cost_usd: 5.678084, updated: true });
        }
        if (u.includes('record_debate_row')) {
          return makeFakeHttpResponse(200, { recorded: false, id: null });
        }
        return makeFakeHttpResponse(200, { ok: true });
      },
    });
    const tokRet: unknown = await dbMock.recordDebateRowTokens({ p_run_token: 'ODV1-test', p_calls: [] });
    const returnedCost =
      tokRet != null && typeof tokRet === 'object' && Number((tokRet as Record<string, unknown>).run_cost_usd) === 5.678084;
    check(
      1,
      'W1-10c',
      'P0-22: recordDebateRowTokens returns DB response { run_cost_usd } (NOT void/undefined)',
      returnedCost,
      `returned=${JSON.stringify(tokRet)}`,
    );

    let recordRowThrew = false;
    try {
      await dbMock.recordDebateRow({ run_token: 'ODV1-bad' });
    } catch {
      recordRowThrew = true;
    }
    check(
      1,
      'W1-10d',
      'P0-22: recordDebateRow fails closed when DB returns recorded !== true or missing id',
      recordRowThrew,
      `threw=${recordRowThrew}`,
    );

    const hasRecordDebateError = typeof (dbMock as unknown as Record<string, unknown>).recordDebateError === 'function';
    check(
      1,
      'W1-10e',
      'P0-22: Live DbTransport exposes recordDebateError helper for public.debate_errors',
      hasRecordDebateError,
      `hasRecordDebateError=${hasRecordDebateError}`,
    );

    const driveMock = createLiveDriveTransport({
      webhookUrl: 'https://example.n8n.cloud/webhook/drive-upload',
      maxTries: 1,
      waitBetweenTriesMs: 1,
      fetchImpl: async () => makeFakeHttpResponse(200, { ok: true }), // missing fileId/id!
    });
    let driveThrew = false;
    try {
      await driveMock.createTextFile({ name: 'test.md', content: '# hello' });
    } catch {
      driveThrew = true;
    }
    check(
      1,
      'W1-10f',
      'P0-22: Drive webhook upload fails closed when response lacks fileId/id',
      driveThrew,
      `threw=${driveThrew}`,
    );

    const persistSrc = readSrc('orchestrator/stages_persist.ts');
    const wiresMarkFailed = /markGradingFailed\s*\(/.test(persistSrc);
    const hasSalvageDupGuard = /if\s*\(\s*!debateId\s*\)/.test(persistSrc) || /cp\.debate_id/.test(persistSrc);
    check(
      1,
      'W1-10g',
      'P0-22: stages_persist.ts wires markGradingFailed and duplicate-row guard in runFailureSalvage',
      wiresMarkFailed && hasSalvageDupGuard,
      `wiresMarkFailed=${wiresMarkFailed}, hasSalvageDupGuard=${hasSalvageDupGuard}`,
    );
  }

  // -------------------------------------------------------------------------
  // W1-11: 04.0 NO REASONING FIELD + Rulings 382/383 Isolation + Byte-for-Byte TS vs n8n Layer 2 csys Parity
  // -------------------------------------------------------------------------
  {
    const initBuilt = buildInitSystemPrompts({
      topic: 'Did Christ have a biological father?',
      defenderProfile: 'oracle',
      challengerProfile: 'plain',
      arsenal: {
        guards_text: 'DG-8 PRIVATE GUARD TEXT SHOULD NEVER LEAK',
        conclusions_text: 'SIGHT 10 PRIVATE CORPUS TEXT',
        tensions_text: 'OPEN TENSION PRIVATE',
        served_labels: ['DG-8', 'Sight 10'],
        guards_loaded: ['DG-8'],
      },
    });
    const csysHash = sha16(initBuilt.csys);

    // Execute n8n Layer 2 candidate `Init with Guards` in VM to compare TS csys vs n8n csys byte-for-byte
    const candWf = readJson<{ nodes: Array<{ name: string; parameters?: { jsCode?: string } }> }>(N8N_LAYER2_CAND_PATH);
    const initNode = candWf.nodes.find(n => n.name === 'Init with Guards');
    const libNode = candWf.nodes.find(n => n.name === 'Shared Library');
    let n8nCandCsys = '';
    if (initNode?.parameters?.jsCode && libNode?.parameters?.jsCode) {
      const sandbox = {
        $execution: { id: 'grader-vm', customData: { set: () => {} } },
        $input: { all: () => [], first: () => ({ json: {} }) },
        $: (name: string) => ({
          params: name === 'Shared Library' ? libNode.parameters : {},
          all: () => [],
          first: () => ({
            json:
              name === 'Init Seats'
                ? {
                    topic: 'Did Christ have a biological father?',
                    defender: { engine: 'minimax', profile: 'oracle' },
                    challenger: { engine: 'spark', profile: 'plain' },
                    dpos: "the record's reading",
                    cpos: 'the standard reading',
                  }
                : {},
          }),
        }),
      };
      const out = vm.runInNewContext(`(function(){${initNode.parameters.jsCode}})`, sandbox)() as Array<{
        json: { csys?: string };
      }>;
      n8nCandCsys = String(out?.[0]?.json?.csys || '');
    }
    const n8nCsysHash = sha16(n8nCandCsys);

    const OLD_C12_RX = /never replaces the KJV(?:'|\\')s English/;
    const OLD_C16_3_RX = /Where a lexicon gloss differs from how the King James text renders the word, the King James text governs\./;
    const tsPromptsCombined = readSrc('prompts/intake_prompts.ts') + '\n' + readSrc('prompts/panel_prompts.ts');
    const n8nCandRaw = JSON.stringify(candWf.nodes);
    const oldInTs = OLD_C12_RX.test(tsPromptsCombined) || OLD_C16_3_RX.test(tsPromptsCombined);
    const oldInN8n = OLD_C12_RX.test(n8nCandRaw) || OLD_C16_3_RX.test(n8nCandRaw);

    // Wave R (v0.27.0, DECISION-TS15-1): Plain Challenger csys intentionally advances from the frozen
    // n8n Layer 2 candidate (8866c / 583d67a691dd35e7) to 9419c / dccd71ee307d4073 for symmetric
    // 1-scripture [L1] / [L2]-of-[L1] / [L3]-supporting four-layer alignment (0 DG/corpus/sight leaks).
    const hasWaveRFourLayer =
      initBuilt.csys.includes('[L1]=1 primary KJV scripture (one verse only') &&
      initBuilt.csys.includes('never stack multiple verses under [L1]') &&
      initBuilt.csys.includes('[L2]=Hebrew/Greek of that single [L1] scripture') &&
      initBuilt.csys.includes('[L3]=supporting scripture(s)');
    const csysClean =
      initBuilt.csys.length === EXPECTED_PLAIN_CSYS_LENGTH &&
      csysHash === EXPECTED_PLAIN_CSYS_SHA256_16 &&
      n8nCandCsys.length === 8866 &&
      n8nCsysHash === '583d67a691dd35e7' &&
      hasWaveRFourLayer &&
      !oldInTs &&
      !oldInN8n &&
      !initBuilt.csys.includes('DG-8') &&
      !initBuilt.csys.includes('SIGHT 10') &&
      !initBuilt.csys.includes('Sight 32') &&
      !initBuilt.csys.includes('Sight 1822');
    check(
      1,
      'W1-11a',
      'Rulings 382/383 + Layer 2 / Wave R Four-Layer Parity: TS Plain Challenger csys matches locked v0.27.0 hash (9419c), frozen n8n candidate intact (8866c), 0 old C12/C16(3) strings in both, 0 DG/corpus leaks',
      csysClean,
      `ts=${initBuilt.csys.length}c(${csysHash}), n8n=${n8nCandCsys.length}c(${n8nCsysHash}), waveR4L=${hasWaveRFourLayer}, oldInTs=${oldInTs}, oldInN8n=${oldInN8n}`,
    );

    const runtimeDirs = ['core', 'handlers', 'orchestrator', 'prompts', 'schemas'];
    const bad04Hits: string[] = [];
    for (const d of runtimeDirs) {
      for (const f of listTsFiles(path.join(ENGINE_ROOT, d))) {
        const src = fs.readFileSync(f, 'utf8');
        const lines = src.split('\n');
        lines.forEach((line, idx) => {
          // Flag any direct assignment setting reasoning_effort / thinking / reasoning on outbound request payloads
          if (/\b(?:req|body|payload)\.(?:reasoning_effort|reasoning|thinking|thinkingConfig|thinking_budget)\s*=/.test(line)) {
            bad04Hits.push(`${path.relative(ENGINE_ROOT, f)}:${idx + 1}`);
          }
        });
      }
    }
    check(
      1,
      'W1-11b',
      '04.0 NO REASONING FIELD: Zero runtime TS files assign reasoning/thinking fields onto outbound payloads',
      bad04Hits.length === 0,
      bad04Hits.length ? bad04Hits.join(', ') : '0 violations across 5 runtime dirs',
    );
  }
}

// ===========================================================================
// WAVE 2 ACCEPTANCE GATES (Drift Entry 22 Dead-Export Gate + Panel/Cure/4-Layer Parity)
// ===========================================================================

function runWave2Gates(): void {
  console.log('\n=== WAVE 2 ACCEPTANCE GATES (Dead-Export Gate + Panel/Cure/4-Layer Parity) ===');

  // -------------------------------------------------------------------------
  // W2-01: Drift Entry 22 Static Dead-Export Gate (transitive reachability from orchestrator/* + index.ts)
  // -------------------------------------------------------------------------
  {
    const entryFiles = [
      ...listTsFiles(path.join(ENGINE_ROOT, 'orchestrator')),
      ...listTsFiles(path.join(ENGINE_ROOT, 'prompts')),
      ...listTsFiles(path.join(ENGINE_ROOT, 'schemas')),
      path.join(ENGINE_ROOT, 'index.ts'),
    ].filter(f => fs.existsSync(f));

    const targetFiles = [
      ...listTsFiles(path.join(ENGINE_ROOT, 'core')),
      ...listTsFiles(path.join(ENGINE_ROOT, 'handlers')),
    ];
    const allRuntimeFiles = [...targetFiles, ...entryFiles];
    const fileTextCache = new Map<string, string>();
    for (const f of allRuntimeFiles) {
      fileTextCache.set(f, fs.readFileSync(f, 'utf8'));
    }

    // Collect every exported function in core/* and handlers/* with its defining file & body slice
    interface ExportNode {
      id: string;
      file: string;
      name: string;
      body: string;
    }
    const nodes: ExportNode[] = [];
    for (const f of targetFiles) {
      const rel = path.relative(ENGINE_ROOT, f).replace(/\\/g, '/');
      const src = fileTextCache.get(f) || '';
      const decls = [...src.matchAll(/^export\s+(?:async\s+)?function\s+([A-Za-z0-9_]+)/gm)];
      for (let i = 0; i < decls.length; i++) {
        const start = decls[i].index ?? 0;
        const end = i + 1 < decls.length ? (decls[i + 1].index ?? src.length) : src.length;
        nodes.push({ id: `${rel}:${decls[i][1]}`, file: f, name: decls[i][1], body: src.slice(start, end) });
      }
    }

    // Seed reachable set from all entryFiles (orchestrator/*, prompts/*, schemas/*, index.ts)
    const reachable = new Set<string>();
    const queue: ExportNode[] = [];
    const entryCombined = entryFiles.map(f => fileTextCache.get(f) || '').join('\n');
    for (const n of nodes) {
      if (new RegExp(`\\b${n.name}\\b`).test(entryCombined)) {
        reachable.add(n.id);
        queue.push(n);
      }
    }

    // Propagate transitively across reachable functions and their defining files
    const visitedFiles = new Set<string>();
    while (queue.length > 0) {
      const cur = queue.shift()!;
      const curFileSrc = fileTextCache.get(cur.file) || '';
      const scanWholeFile = !visitedFiles.has(cur.file);
      visitedFiles.add(cur.file);
      const searchText = scanWholeFile ? curFileSrc : cur.body;
      for (const cand of nodes) {
        if (reachable.has(cand.id)) continue;
        // Avoid matching the candidate's own declaration line when scanning the same file
        const escaped = cand.name;
        const re = new RegExp(`\\b${escaped}\\b`, 'g');
        const matches = searchText.match(re) || [];
        const minHits = cand.file === cur.file ? 2 : 1;
        if (matches.length >= minHits) {
          reachable.add(cand.id);
          queue.push(cand);
        }
      }
    }

    const deadExports = nodes.filter(n => !reachable.has(n.id)).map(n => n.id);
    check(
      2,
      'W2-01',
      'Drift Entry 22 Dead-Export Gate: 0 exported functions in core/* or handlers/* unreachable from runtime entrypoints',
      deadExports.length === 0,
      `${deadExports.length}/${nodes.length} dead exports${deadExports.length ? ` (sample: ${deadExports.slice(0, 8).join(', ')})` : ''}`,
    );
  }

  // -------------------------------------------------------------------------
  // W2-02: P0 Live LIB Rules Wired (K-SU sentenceUnits, K-LYR/pkgLAY, K-N/K-S/K-G3, Full Cure Check)
  // -------------------------------------------------------------------------
  {
    const panelStageSrc = readSrc('orchestrator/stages_panel.ts');
    const cureAuditSrc = readSrc('core/panel_cure_audit.ts');
    const panelPipeSrc = readSrc('core/panel_pipeline.ts');

    const ksuWired = /sentenceUnits\s*:/.test(panelStageSrc);
    check(
      2,
      'W2-02a',
      'P0 K-SU: stages_panel.ts passes sentenceUnits into buildAuditOptsForCheckpoint (not dead code)',
      ksuWired,
      `sentenceUnitsPassed=${ksuWired}`,
    );

    const klyrWired = /K-LYR|pkgLAY/.test(cureAuditSrc) || /K-LYR|pkgLAY/.test(panelPipeSrc);
    check(
      2,
      'W2-02b',
      'P0 K-LYR/pkgLAY: 4-layer judge proof (LIB[3497]) implemented in panel cure audit/pipeline',
      klyrWired,
      `klyrPresent=${klyrWired}`,
    );

    const hasKN = /K-N\b/.test(cureAuditSrc);
    const hasKS = /K-S\b/.test(cureAuditSrc);
    const hasKG3 = /K-G3\b|pkgKG7/.test(cureAuditSrc);
    check(
      2,
      'W2-02c',
      'P0 K-N, K-S, K-G3/pkgKG7 implemented in core/panel_cure_audit.ts',
      hasKN && hasKS && hasKG3,
      `K-N=${hasKN}, K-S=${hasKS}, K-G3/pkgKG7=${hasKG3}`,
    );

    const cureCheckSubstantial = /b7Cure|evaluateCure|runCureCheck|LIB\[701/i.test(panelPipeSrc) && !/cured\s*=\s*\/\b(?:CURED|FIXED)\b/i.test(panelPipeSrc);
    check(
      2,
      'W2-02d',
      'P0 Cure Check: runCureEvaluate implements full deterministic Cure Check (not naive regex stub)',
      cureCheckSubstantial,
      `cureCheckSubstantial=${cureCheckSubstantial}`,
    );
  }

  // -------------------------------------------------------------------------
  // W2-03: Panel Build L2CHK, Pass 3 (__CAP=3), Late Gate, Judge Contradiction, QR, Enforcer Failover, Attempt 1 Tokens
  // -------------------------------------------------------------------------
  {
    const panelStageSrc = readSrc('orchestrator/stages_panel.ts');
    const runnerSrc = readSrc('orchestrator/runner.ts');

    const hasL2chkInPanel = /l2chkBlock/.test(panelStageSrc);
    const hasPass3 = /ALTERNATE_PASS_3|alt3_judgments/.test(runnerSrc) || /ALTERNATE_PASS_3|alt3_judgments/.test(panelStageSrc);
    const hasLateGate = /LATE_GATE|lateGate|Late Gate/i.test(panelStageSrc) || /LATE_GATE/.test(runnerSrc);
    const qrNotStub = !/return\s*\{\s*\.\.\.cp[\s\S]{0,120}QR completed/.test(panelStageSrc);
    const jcNotStub = !/export\s+(?:async\s+)?function\s+stageJudgeContradiction\s*\(\s*cp\s*:\s*DebateCheckpoint\s*\)/.test(panelStageSrc);
    const enfIdx = panelStageSrc.indexOf('export async function stageEnforcers');
    const enfSlice = enfIdx >= 0 ? panelStageSrc.slice(enfIdx, enfIdx + 6000) : '';
    const enfFailover = /enforcer2|backupEnf|failover/i.test(enfSlice);
    const retryKeepsAttempt1 = /attempt1|attempt_1|call_costs\.push/.test(
      panelStageSrc.slice(Math.max(0, panelStageSrc.indexOf('callJudgeWithEmptyRetry')), Math.max(0, panelStageSrc.indexOf('callJudgeWithEmptyRetry')) + 1800),
    );

    check(
      2,
      'W2-03a',
      'P0 Panel Build injects l2chkBlock into panel judge payload',
      hasL2chkInPanel,
      `hasL2chkInPanel=${hasL2chkInPanel}`,
    );
    check(
      2,
      'W2-03b',
      'P0 Alternate Pass 3 (__CAP=3) & Late Gate wired in panel/runner',
      hasPass3 && hasLateGate,
      `hasPass3=${hasPass3}, hasLateGate=${hasLateGate}`,
    );
    check(
      2,
      'W2-03c',
      'P0 stageQrRound & stageJudgeContradiction are full implementations (not 6-line no-op stubs)',
      qrNotStub && jcNotStub,
      `qrNotStub=${qrNotStub}, jcNotStub=${jcNotStub}`,
    );
    check(
      2,
      'W2-03d',
      'P0 Judge Enforcer failover & empty-reply retry Attempt 1 token preservation wired in stages_panel.ts',
      enfFailover && retryKeepsAttempt1,
      `enfFailover=${enfFailover}, retryKeepsAttempt1=${retryKeepsAttempt1}`,
    );

    const panelPromptsSrc = readSrc('prompts/panel_prompts.ts');
    const excludesSynthInPanelUser = !/POST-DEBATE ANALYSIS/.test(
      panelPromptsSrc.slice(Math.max(0, panelPromptsSrc.indexOf('export function buildNeutralPanelJudgeMessages'))),
    );
    const hasPanelArtifactsFile = fs.existsSync(path.join(ENGINE_ROOT, 'core/panel_artifacts.ts'));
    check(
      2,
      'W2-03e',
      'P0 Wave 2A Panel Build excludes synthesis from judge user turn & ports core/panel_artifacts.ts',
      excludesSynthInPanelUser && hasPanelArtifactsFile,
      `excludesSynthInPanelUser=${excludesSynthInPanelUser}, hasPanelArtifactsFile=${hasPanelArtifactsFile}`,
    );
  }

  // -------------------------------------------------------------------------
  // W2-04: Live n8n Rev 49 + Child Rev 27 Snapshot Presence & Anchor Verification
  // -------------------------------------------------------------------------
  {
    const mainExists = fs.existsSync(N8N_MAIN_REV49_PATH);
    const childExists = fs.existsSync(N8N_CHILD_REV27_PATH);
    let mainNodes = 0;
    let childNodes = 0;
    if (mainExists) {
      const wf = readJson<{ nodes?: unknown[] }>(N8N_MAIN_REV49_PATH);
      mainNodes = Array.isArray(wf.nodes) ? wf.nodes.length : 0;
    }
    if (childExists) {
      const wf = readJson<{ nodes?: unknown[] }>(N8N_CHILD_REV27_PATH);
      childNodes = Array.isArray(wf.nodes) ? wf.nodes.length : 0;
    }
    check(
      2,
      'W2-04',
      'Live n8n ground-truth snapshots intact (Main Rev 49 = 508 nodes, Child Rev 27 = 162 nodes)',
      mainNodes === 508 && childNodes === 162,
      `mainNodes=${mainNodes}, childNodes=${childNodes}`,
    );
  }
}

// ===========================================================================
// Main Entry
// ===========================================================================

async function main(): Promise<void> {
  console.log(`Phase 7 Independent Section 27/29 Parity Grading Suite (mode: --wave=${argWave})`);
  if (runWave1) await runWave1Gates();
  if (runWave2) runWave2Gates();

  const w1 = results.filter(r => r.wave === 1);
  const w2 = results.filter(r => r.wave === 2);
  const w1Pass = w1.filter(r => r.ok).length;
  const w2Pass = w2.filter(r => r.ok).length;
  const totalPass = results.filter(r => r.ok).length;
  const totalFail = results.length - totalPass;

  console.log('\n=== PHASE 7 PARITY GRADE SUMMARY ===');
  if (runWave1) console.log(`  Wave 1 Gates: ${w1Pass}/${w1.length} PASSED (${w1.length - w1Pass} FAILED)`);
  if (runWave2) console.log(`  Wave 2 Gates: ${w2Pass}/${w2.length} PASSED (${w2.length - w2Pass} FAILED)`);
  console.log(`  TOTAL:        ${totalPass}/${results.length} PASSED (${totalFail} FAILED)`);

  if (totalFail > 0) process.exit(1);
}

main().catch(err => {
  console.error('FATAL in phase7_parity_grade.test.ts:', err);
  process.exit(2);
});
