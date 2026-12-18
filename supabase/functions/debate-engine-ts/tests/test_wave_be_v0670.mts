/**
 * Wave BE (`debate-engine-ts v0.67.0`) Verification Suite (`Ruling 129` fast targeted suite)
 *
 * Covers all 4 Live Debate 52 (`ODV1-mxtam82p-k6c4yh2y`) code-only bugs against real stored
 * `inputs/run_ts52/` fixtures:
 *  1. `BE-1`: `SERVICE_VERSION === '0.67.0'` + `44/44` Vercel mirrors byte-identical.
 *  2. `BE-2` (`BUG-TS52-1`): `unwrapJudgeTextForDisplay` + `formatDebateMarkdown` unwraps real
 *     stored TS52 `1522 sol` JSON-wrapped payload (`{"verdict_tag":"HELD",...,"reasoning":"..."}\n[AUDIT v61:...]`)
 *     into clean readable prose with 0 raw JSON / escaped `\n` / `\"`, preserving `Result: DEFENDER WINS`
 *     and plain-prose seats (`1521 qwen4max`, `1523 terra`).
 *  3. `BE-3` (`BUG-TS52-2`): `extractPairGradesFromText` & `colPairRe5c` accept `--` separator
 *     on real stored TS52 `1523 chatgpt` (`D3 vs C5 -- UNDERDETERMINED;`, `D5 vs C3 -- UNDERDETERMINED;`),
 *     updating `P2`/`P4` -> `SPLIT`, `TALLY TOTAL` -> `DEFENDER 0 | CHALLENGER 0 | SPLIT 4`, and
 *     `RULING -- D3 vs C5` / `D5 vs C3` -> `UNDERDETERMINED (pkgRCD)`, idempotently.
 *  4. `BE-4` (`BUG-TS52-3`): `extractLineL4Spans`, `runDeterministicCureAudit`, and `applyCureReplyEdits`
 *     exclude `RULE:` citation lines (real TS52 `enforcer_log #96090` `RULE: Commitment 13` on `1521 qwen4max`)
 *     from `K-L4LEN` detection & splicing while still catching real `>130c` `[L4]` lines (`#96136`).
 *  5. `BE-5` (`BUG-TS52-4`): `resolveCallCostUsd` per-call `round(6)` + `formatDebateMarkdown` on all
 *     61 calls of real TS52 `call_costs.json` matches stored `debate_results.run_cost_usd` (`$9.275917`)
 *     and every per-model row with `$0.000000` drift; `stagePersist` calls `readRunCostUsd` when
 *     `record_debate_row_tokens` returns integer `1` (live Postgres signature).
 */

import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { SERVICE_VERSION } from '../core/contracts.ts';
import { extractLineL4Spans } from '../core/cure.ts';
import { applyCureReplyEdits, runDeterministicCureAudit } from '../core/panel_cure_audit.ts';
import { runEnforcerAudit, syncPostSendBackJudgmentLines } from '../core/panel_pipeline.ts';
import { createInitialCheckpoint } from '../orchestrator/runner.ts';
import {
  BACKUP_ENFORCER_ROSTER,
  PRIMARY_ENFORCER_ROSTER,
  stageAcceptPosture,
  stageResolveSeats,
} from '../orchestrator/stages_intake.ts';
import { resolveEnforcerFailoverChain, stageEnforcers } from '../orchestrator/stages_panel.ts';
import {
  formatDebateMarkdown,
  resolveCallCostUsd,
  stagePersistAndDrive,
  unwrapJudgeTextForDisplay,
} from '../orchestrator/stages_persist.ts';
import { scanAndVerifyCitations } from '../orchestrator/stages_rounds.ts';
import { mapProviderToFamily } from '../orchestrator/transports.ts';
import type { CallCostEntry, DebateCheckpoint, ModelSeatConfig, OrchestratorTransports, VerseRef, VerseRow } from '../orchestrator/types.ts';
import { closeEnforcerLayoutForSeat, POSTURE_HEADS } from '../prompts/intake_prompts.ts';
import { sanitizeProviderRequest, stripDirectModelPrefix } from '../schemas/provider_adapter.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '../../../..');
const TS52_DIR = path.join(ROOT, 'inputs', 'run_ts52');

let passed = 0;
async function runTest(name: string, fn: () => void | Promise<void>): Promise<void> {
  await fn();
  passed++;
  console.log(`PASS [${passed}]: ${name}`);
}

const sol1522 = fs.readFileSync(path.join(TS52_DIR, 'judgment_1522_sol.txt'), 'utf8');
const terra1523 = fs.readFileSync(path.join(TS52_DIR, 'judgment_1523_chatgpt.txt'), 'utf8');
const qwen1521 = fs.readFileSync(path.join(TS52_DIR, 'judgment_1521_qwen4max.txt'), 'utf8');
const enforcerLog = JSON.parse(fs.readFileSync(path.join(TS52_DIR, 'enforcer_log.json'), 'utf8')) as Array<
  Record<string, unknown>
>;
const debateResult = JSON.parse(fs.readFileSync(path.join(TS52_DIR, 'debate_result.json'), 'utf8')) as Record<
  string,
  unknown
>;
const callCosts = JSON.parse(fs.readFileSync(path.join(TS52_DIR, 'call_costs.json'), 'utf8')) as Array<
  Record<string, unknown>
>;

const TS52_MODEL_PRICES: Array<Record<string, unknown>> = [
  { model: 'qwen4-max', input_per_m: 1.5, cache_read_per_m: 0.3, output_per_m: 4.5 },
  { model: 'gpt-6.1-sol', input_per_m: 2.0, cache_read_per_m: 0.2, output_per_m: 10.0 },
  { model: 'gpt-6.1-terra', input_per_m: 1.0, cache_read_per_m: 0.05, output_per_m: 5.0 },
  { model: 'gpt-6.2-sol', input_per_m: 2.0, cache_read_per_m: 0.1, output_per_m: 10.0 },
  { model: 'deepseek-flash', input_per_m: 0.15, cache_read_per_m: 0.003, output_per_m: 0.6 },
  { model: 'claude-sonnet-5-5', input_per_m: 2.0, cache_read_per_m: 0.1, cache_write_5m_per_m: 2.5, cache_write_1h_per_m: 4.0, output_per_m: 10.0 },
];

function makeBaseCheckpoint(overrides?: Partial<DebateCheckpoint>): DebateCheckpoint {
  return {
    run_token: 'ODV1-mxtam82p-k6c4yh2y',
    stage_cursor: 'PERSIST_AND_DRIVE',
    done: false,
    created_at: '2026-12-18T17:59:39.707Z',
    request: {
      topic: 'Did Christ have a biological father?',
      defender: { engine: 'claude', profile: 'oracle' },
      challenger: { engine: 'claude', profile: 'plain' },
    },
    flags: {
      regrade_dry: false,
      regrade_run_token: null,
      rev50: true,
      rev45_v2: true,
    } as DebateCheckpoint['flags'],
    seats: {
      defender: { seat: 'claude', api_model: 'anthropic/claude-sonnet-5.5', fam: 'anthropic', max_tokens: 64000 },
      challenger: { seat: 'claude', api_model: 'anthropic/claude-sonnet-5.5', fam: 'anthropic', max_tokens: 64000 },
      synthesis: { seat: 'deepseek_debate', api_model: 'deepseek/deepseek-flash', fam: 'deepseek', max_tokens: 384000 },
      panel_expected: ['chatgpt', 'qwen4max', 'sol'],
      panel_models: [],
      reserve_seat: null,
      alternates: [],
      enforcer: null,
      enforcer2: null,
    } as unknown as DebateCheckpoint['seats'],
    rounds: {
      CR1: 'CR1 text',
      DR1: 'DR1 text',
      CR2: 'CR2 text',
      DR2: 'DR2 text',
      CR3: 'CR3 text',
      DR3: 'DR3 text',
      CR4: 'CR4 text',
      DR4: 'DR4 text',
    },
    synthesis: 'Synthesis body',
    panel_judgments: [
      {
        seat: 'qwen4max',
        fam: 'qwen',
        api_model: 'qwen/qwen4-max',
        role: 'panel',
        raw_text: qwen1521,
        framework_verdict: 'BROKEN',
        defense_standing: 'COLLAPSED',
        challenge_standing: 'COLLAPSED',
        conceded_links: 3,
        challenger_conceded_links: 4,
        removed: false,
      },
      {
        seat: 'sol',
        fam: 'openai',
        api_model: 'openai/gpt-6.1-sol',
        role: 'panel',
        raw_text: sol1522,
        framework_verdict: 'HELD',
        defense_standing: 'SELF-SUPPORTED',
        challenge_standing: 'COLLAPSED',
        conceded_links: 0,
        challenger_conceded_links: 4,
        removed: false,
      },
      {
        seat: 'chatgpt',
        fam: 'openai',
        api_model: 'openai/gpt-6.1-terra',
        role: 'panel',
        raw_text: terra1523,
        framework_verdict: 'HELD',
        defense_standing: 'PROP-DEPENDENT',
        challenge_standing: 'COLLAPSED',
        conceded_links: 1,
        challenger_conceded_links: 5,
        removed: false,
      },
    ],
    alt1_judgments: [],
    alt2_judgments: [],
    alt3_judgments: [],
    enforcer_log: [],
    enforcer_state: { review_notes: [], sb_items: [] } as unknown as DebateCheckpoint['enforcer_state'],
    score_result: {
      outcome: 'DEFENDER PREVAILS',
      panel_verdict: 'HELD',
      panel_split: '2-1',
    } as unknown as DebateCheckpoint['score_result'],
    call_costs: [],
    stage_times: {},
    ...overrides,
  } as DebateCheckpoint;
}

await runTest('BE-1 (SERVICE_VERSION === 0.67.0 + 44/44 Vercel mirrors byte-identical)', () => {
  assert.equal(SERVICE_VERSION, '0.67.0');
  const out = execFileSync(process.execPath, [path.join(ROOT, 'tools', 'sync_vercel_engine.mjs'), '--check'], {
    encoding: 'utf8',
  });
  assert.match(out, /SYNC CHECK PASS: 44 runtime TS files byte-identical/);
});

await runTest('BE-2 (BUG-TS52-1: real TS52 1522 sol JSON-wrapped payload unwraps to clean readable prose in Drive markdown)', () => {
  assert.ok(sol1522.trimStart().startsWith('{'), 'fixture 1522 sol should start with JSON brace');
  const unwrapped = unwrapJudgeTextForDisplay(sol1522);
  assert.ok(unwrapped.startsWith('POINTS AT ISSUE\n'), `expected unwrapped sol prose, got head: ${unwrapped.slice(0, 80)}`);
  assert.ok(!unwrapped.includes('"verdict_tag"'), 'unwrapped text must not contain raw JSON key verdict_tag');
  assert.ok(!unwrapped.includes('\\n'), 'unwrapped text must not contain literal escaped newlines');
  // Plain prose stays untouched
  assert.equal(unwrapJudgeTextForDisplay(terra1523), terra1523);

  const cp = makeBaseCheckpoint();
  const md = formatDebateMarkdown(cp, false, { modelPrices: TS52_MODEL_PRICES, runCostUsd: 9.275917 });
  const solHdrIdx = md.indexOf('## Panel judge 2 (sol -- openai/gpt-6.1-sol)');
  const terraHdrIdx = md.indexOf('## Panel judge 3 (terra -- openai/gpt-6.1-terra)');
  assert.ok(solHdrIdx > 0 && terraHdrIdx > solHdrIdx, 'both judge 2 and judge 3 sections must render');
  const solSection = md.slice(solHdrIdx, terraHdrIdx);
  assert.match(solSection, /\*\*Result:\*\* DEFENDER WINS \| \*\*Defense Standing:\*\* SELF-SUPPORTED \(0\)/);
  assert.ok(solSection.includes('\nPOINTS AT ISSUE\n'), 'sol section must contain formatted POINTS AT ISSUE prose');
  assert.ok(!solSection.includes('"verdict_tag"'), 'sol section must NOT dump raw JSON verdict_tag');
  assert.ok(!solSection.includes('"reasoning":'), 'sol section must NOT dump raw JSON reasoning key');
});

await runTest('BE-3 (BUG-TS52-2: real TS52 1523 terra D3 vs C5 -- UNDERDETERMINED & D5 vs C3 -- UNDERDETERMINED sync LINK TALLY and RULING cards)', () => {
  assert.match(terra1523, /^D3 vs C5 -- UNDERDETERMINED;/m);
  assert.match(terra1523, /^D5 vs C3 -- UNDERDETERMINED;/m);
  assert.match(terra1523, /^TALLY TOTAL: DEFENDER 0 \| CHALLENGER 2 \| SPLIT 2/m);
  assert.match(terra1523, /^RULING -- D3 vs C5 -- DEFENDER LINK BROKEN$/m);
  assert.match(terra1523, /^RULING -- D5 vs C3 -- DEFENDER LINK BROKEN$/m);

  const movedPairs = [
    { pair: 'D3 VS C5', old_grade: 'DEFENDER LINK BROKEN', new_grade: 'UNDERDETERMINED' },
    { pair: 'D5 VS C3', old_grade: 'DEFENDER LINK BROKEN', new_grade: 'UNDERDETERMINED' },
  ];
  const res1 = syncPostSendBackJudgmentLines(terra1523, {
    recomputeContext: 'send-back',
    movedPairs,
  });
  assert.ok(res1.tally_synced && res1.updated_cards >= 2, 'syncPostSendBackJudgmentLines must update stale Terra tally & RULING cards');
  assert.match(
    res1.text,
    /^P2 \(D3 vs C5\): SPLIT -- \[superseded original CHALLENGER after send-back recompute \(pkgRCD\)\]/m,
  );
  assert.match(
    res1.text,
    /^P4 \(D5 vs C3\): SPLIT -- \[superseded original CHALLENGER after send-back recompute \(pkgRCD\)\]/m,
  );
  assert.match(
    res1.text,
    /^TALLY TOTAL: DEFENDER 0 \| CHALLENGER 0 \| SPLIT 4 -- ANSWER CHECKS: DEF 24\/25 MEETS \(0 MISSES, 1 FAILS\) \| CHAL 31\/31 MEETS \(0 MISSES, 0 FAILS\)/m,
  );
  assert.match(res1.text, /^RULING -- D3 vs C5 -- UNDERDETERMINED \(pkgRCD\)/m);
  assert.match(res1.text, /^RULING -- D5 vs C3 -- UNDERDETERMINED \(pkgRCD\)/m);
  assert.ok(!/^RULING -- D3 vs C5 -- DEFENDER LINK BROKEN$/m.test(res1.text));
  assert.ok(!/^RULING -- D5 vs C3 -- DEFENDER LINK BROKEN$/m.test(res1.text));

  // Idempotency check
  const res2 = syncPostSendBackJudgmentLines(res1.text, {
    recomputeContext: 'send-back',
    movedPairs,
  });
  assert.equal(res2.text, res1.text, 'second pass of syncPostSendBackJudgmentLines must be idempotent');
});

await runTest('BE-4 (BUG-TS52-3: RULE: lines excluded from K-L4LEN detection & splicing on real TS52 1521 qwen4max #96090)', () => {
  const row96090 = enforcerLog.find(r => r.id === 96090);
  const row96136 = enforcerLog.find(r => r.id === 96136);
  assert.ok(row96090 && typeof row96090.flagged_line === 'string', 'fixture enforcer_log #96090 must exist');
  assert.ok(row96136 && typeof row96136.flagged_line === 'string', 'fixture enforcer_log #96136 must exist');

  const ruleLine = String(row96090.flagged_line);
  assert.ok(ruleLine.startsWith('RULE: Commitment 13'), 'fixture #96090 must be RULE: Commitment 13');
  assert.deepEqual(extractLineL4Spans(ruleLine), [], 'extractLineL4Spans must return [] for RULE: citation lines');

  // Genuine >130c [L4] line from real TS52 #96136 (1523 terra) is still caught
  const realL4Line = String(row96136.flagged_line);
  const realSpans = extractLineL4Spans(realL4Line);
  assert.ok(
    realSpans.some(sp => sp.measured.length > 130),
    `genuine >130c [L4] line #96136 must still be extracted (>130c), got ${JSON.stringify(realSpans)}`,
  );

  // Restore original uncorrupted RULE: Commitment 13 into qwen1521 and run deterministic cure audit
  const qwenPreCure = qwen1521.replace(/^RULE: Commitment 13 -- .*$/m, ruleLine);
  const audit = runDeterministicCureAudit({
    judge_text: qwenPreCure,
    seat: 'qwen4max',
    rounds: {},
    kjv_map: {},
    cite_verdict: null,
  });
  const ruleL4Flags = audit.items.filter(
    it => it.rule === 'K-L4LEN' && /^\s*RULE\s*:/i.test(String(it.line || '')),
  );
  assert.equal(ruleL4Flags.length, 0, `expected 0 K-L4LEN flags on RULE: lines, got ${JSON.stringify(ruleL4Flags)}`);

  // applyCureReplyEdits must NEVER splice a K-L4LEN reply into a RULE: line
  const edited = applyCureReplyEdits(
    qwenPreCure,
    [
      {
        rule: 'K-L4LEN',
        status: 'CURED',
        link: '[L4] line #1',
        line: ruleLine,
        response_line: 'K-L4LEN: [L4] Shortened replacement that must never enter RULE: Commitment 13.',
      },
    ] as unknown as Parameters<typeof applyCureReplyEdits>[1],
  );
  assert.ok(edited.text.includes(ruleLine), 'applyCureReplyEdits must leave RULE: Commitment 13 100% untouched');
  assert.ok(!edited.text.includes('Shortened replacement that must never enter RULE: Commitment 13.'));
});

await runTest('BE-5 (BUG-TS52-4: TS52 61-call cost table matches DB $9.275917 & per-model sums 1:1 + stagePersist readRunCostUsd)', async () => {
  const expectedDbTotal = Number(debateResult.run_cost_usd);
  assert.equal(expectedDbTotal, 9.275917);

  // Strip stored `usd` so resolveCallCostUsd computes every single call from TS52_MODEL_PRICES
  const strippedCalls: CallCostEntry[] = callCosts.map(c => ({
    stage: String(c.n || ''),
    seat: String(c.m || ''),
    model: String(c.m || ''),
    n: String(c.n || ''),
    m: String(c.m || ''),
    f: (c.f as CallCostEntry['f']) || 'other',
    i: Number(c.i ?? 0),
    cr: Number(c.cr ?? 0),
    w5: Number(c.w5 ?? 0),
    w1: Number(c.w1 ?? 0),
    o: Number(c.o ?? 0),
    prompt_tokens: Number(c.i ?? 0),
    completion_tokens: Number(c.o ?? 0),
  }));

  let computedSum = 0;
  for (let idx = 0; idx < strippedCalls.length; idx++) {
    const est = resolveCallCostUsd(strippedCalls[idx], TS52_MODEL_PRICES);
    assert.equal(est.src, 'price list');
    assert.equal(
      est.usd,
      Number(callCosts[idx].usd),
      `call[${idx}] (${callCosts[idx].m} ${callCosts[idx].n}) usd mismatch: got ${est.usd}, db ${callCosts[idx].usd}`,
    );
    computedSum += est.usd || 0;
  }
  assert.equal(computedSum.toFixed(6), '9.275917');

  // Render markdown without passing runCostUsd -> fallback sum must ALREADY equal $9.275917
  const cp = makeBaseCheckpoint({ call_costs: strippedCalls });
  const md = formatDebateMarkdown(cp, false, { modelPrices: TS52_MODEL_PRICES });
  assert.ok(md.includes('Total recorded USD: $9.275917 across 61 call(s) (price list $9.275917).'));
  assert.ok(md.includes('| qwen4-max | 5 | 164616 | 402944 | 0 | 70840 | $0.686588 | price list |'));
  assert.ok(md.includes('| gpt-6.1-sol | 2 | 116680 | 0 | 0 | 17115 | $0.404510 | price list |'));
  assert.ok(md.includes('| gpt-6.1-terra | 5 | 134231 | 357462 | 0 | 14300 | $0.223604 | price list |'));
  assert.ok(md.includes('| gpt-6.2-sol | 20 | 449509 | 1142505 | 0 | 99613 | $2.009399 | price list |'));
  assert.ok(md.includes('| deepseek-flash | 17 | 417803 | 887419 | 0 | 201468 | $0.186213 | price list |'));
  assert.ok(md.includes('| claude-sonnet-5-5 | 12 | 48 | 1472939 | 613813 | 316296 | $5.765603 | price list |'));

  // Verify stagePersist calls readRunCostUsd when recordDebateRowTokens returns integer `1` (live Postgres)
  let readCostCalledWith: string | null = null;
  let uploadedMd = '';
  const mockTransports: OrchestratorTransports = {
    llm: {} as OrchestratorTransports['llm'],
    drive: {
      async createTextFile(args) {
        uploadedMd = args.content;
        return { fileId: 'drive-test-id', name: args.name };
      },
    },
    db: {
      async recordDebateRow() {
        return { debate_id: 'debate-uuid-52', ok: true };
      },
      async recordDebateJudgment() {
        return { recorded: true, operation: 'inserted', truncated: false };
      },
      async recordPanelSubstitution() {
        return { ok: true };
      },
      async recordPanelAlternates() {
        return { ok: true };
      },
      async recordEnforcerLog() {},
      async deriveDebateOutcome() {
        return { written: true, outcome: 'DEFENDER PREVAILS', panel_split: '2-1', judged_by: ['chatgpt', 'qwen4max', 'sol'] };
      },
      async recordDebateRowTokens() {
        // Live Postgres record_debate_row_tokens RETURNS integer (updated row count)
        return 1 as unknown as Record<string, unknown>;
      },
      async readModelPrices() {
        return [];
      },
      async readRunCostUsd(runToken: string) {
        readCostCalledWith = runToken;
        return 9.275917;
      },
    } as unknown as OrchestratorTransports['db'],
  };
  await stagePersistAndDrive(cp, mockTransports);
  assert.equal(readCostCalledWith, 'ODV1-mxtam82p-k6c4yh2y', 'stagePersist must query readRunCostUsd on integer tokenRes');
  assert.ok(
    uploadedMd.includes('Total recorded USD: $9.275917 across 61 call(s)'),
    'Drive markdown uploaded by stagePersist must display exact stored run_cost_usd $9.275917',
  );
});

await runTest('BE-6 (Ruling 163/164): ember11 primary enforcer, sol62 backup/oversight, qwen4max debater-only, Meta direct routing & SQL candidate', async () => {
  // 1. Unified 7-seat enforcer roster (ember11 #1, sol62 #2; qwen4max & deepseek excluded)
  assert.deepEqual(
    [...PRIMARY_ENFORCER_ROSTER],
    ['ember11', 'sol62', 'ergo', 'spark', 'minimax4', 'neon', 'grok'],
  );
  assert.deepEqual([...BACKUP_ENFORCER_ROSTER], [...PRIMARY_ENFORCER_ROSTER]);
  assert.equal((PRIMARY_ENFORCER_ROSTER as readonly string[]).includes('qwen4max'), false);
  assert.equal((PRIMARY_ENFORCER_ROSTER as readonly string[]).includes('deepseek'), false);

  const liveR164Catalog: ModelSeatConfig[] = [
    { seat: 'claude_synthesis', fam: 'anthropic', family: 'anthropic', api_model: 'claude-sonnet-5-5', active: true, can_judge: false, can_debate: true, jfl_move: false, max_tokens: 64000 },
    { seat: 'qwen4max', fam: 'qwen', family: 'qwen', api_model: 'qwen/qwen4-max', active: true, can_judge: true, can_debate: true, jfl_move: false, max_tokens: 32000 },
    { seat: 'sol', fam: 'openai', family: 'openai', api_model: 'openai/gpt-6.1-sol', active: true, can_judge: true, can_debate: true, jfl_move: true, max_tokens: 32000 },
    { seat: 'ergo', fam: 'bedrock', family: 'amazon', api_model: 'global.amazon.ergo-1.0', active: true, can_judge: true, can_debate: true, jfl_move: false, max_tokens: 131072 },
    { seat: 'chatgpt', fam: 'openai', family: 'openai', api_model: 'openai/gpt-6.1-terra', active: true, can_judge: true, can_debate: true, jfl_move: true, max_tokens: 32000 },
    { seat: 'grok', fam: 'grok', family: 'grok', api_model: 'x-ai/grok-4.7', active: true, can_judge: true, can_debate: true, jfl_move: false, max_tokens: 32000 },
    { seat: 'ember11', fam: 'meta', family: 'meta', api_model: 'meta/muse-ember-1.1', active: true, can_judge: true, can_debate: true, can_enforce: true, jfl_move: false, max_tokens: 64000 },
    { seat: 'helium', fam: 'gemini', family: 'gemini', api_model: 'google/gemini-helium', active: true, can_judge: true, can_debate: true, jfl_move: false, max_tokens: 65536 },
    { seat: 'spark', fam: 'meta', family: 'meta', api_model: 'meta/muse-spark', active: true, can_judge: true, can_debate: true, jfl_move: false, max_tokens: 64000 },
    { seat: 'minimax4', fam: 'minimax', family: 'minimax', api_model: 'minimax/minimax-m4', active: true, can_judge: true, can_debate: true, jfl_move: false, max_tokens: 131072 },
    { seat: 'glm54', fam: 'zai', family: 'zai', api_model: 'z-ai/glm-5.4', active: true, can_judge: true, jfl_move: false, max_tokens: 131072 },
    { seat: 'glm', fam: 'zai', family: 'zai', api_model: 'z-ai/glm-5', active: true, can_judge: true, jfl_move: false, max_tokens: 131072 },
    { seat: 'astra63', fam: 'openai', family: 'openai', api_model: 'openai/gpt-6.3-astra', active: true, can_judge: true, jfl_move: false, max_tokens: 32000 },
    { seat: 'sol62', fam: 'openai', family: 'openai', api_model: 'openai/gpt-6.2-sol', active: true, can_judge: true, can_debate: true, can_enforce: true, jfl_move: false, max_tokens: 32000 },
    { seat: 'deepseek', fam: 'deepseek', family: 'deepseek', api_model: 'deepseek/deepseek-flash', active: true, can_judge: true, jfl_move: false, max_tokens: 384000 },
    { seat: 'neon', fam: 'gemini', family: 'gemini', api_model: 'google/gemini-4-neon', active: true, can_judge: true, can_enforce: true, jfl_move: false, max_tokens: 131072 },
  ];
  const r164Panel = ['sol', 'ergo', 'chatgpt'];
  const r164Alt = ['grok', 'ember11', 'helium', 'spark', 'minimax4', 'glm54', 'glm', 'astra63', 'sol62', 'deepseek'];

  const enforcerPostureSeats: string[] = [];
  const postureTransports: OrchestratorTransports = {
    llm: {
      async call(req) {
        if (req.stage === 'ACCEPT_ENFORCER_POSTURE') {
          enforcerPostureSeats.push(req.seat);
          return {
            text: 'Commitment E1: record.\nCommitment E2: KJV.\nCommitment E3: 4L.\nCommitment E4: tensions.\nCommitment E5: equal.\nCommitment E6: format.\nI ACCEPT THIS ENFORCER POSTURE AND WILL BE HELD TO IT.',
            finish_reason: 'stop',
          };
        }
        const cLines = POSTURE_HEADS.map(
          (h, idx) => `${h} I commit to uphold commitment ${idx + 1} strictly from the quoted 1611 KJV record.`,
        ).join('\n');
        return {
          text: `${cLines}\nI ACCEPT THIS POSTURE AND WILL BE HELD TO IT.`,
          finish_reason: 'stop',
        };
      },
    },
    db: { async rpc() { return {}; } } as unknown as OrchestratorTransports['db'],
    drive: { async createTextFile() { return { fileId: 'x', name: 'x' }; } },
    checkpoints: { async load() { return null; }, async save() {} },
  };

  // 2. claude vs claude: ember11 Primary Enforcer, sol62 Backup/Oversight Enforcer, panel {ergo, sol, chatgpt}, qwen4max excluded from judging
  const cpCC = createInitialCheckpoint({
    run_token: 'ODV1-r164-cc',
    topic: 'Ruling 163/164 seating check',
    defender: { engine: 'claude', profile: 'oracle' },
    challenger: { engine: 'claude', profile: 'plain' },
  });
  const cpCCPosture = await stageAcceptPosture(
    {
      ...cpCC,
      judge_order_panel: r164Panel,
      judge_order_alternate: r164Alt,
      judge_order: [...r164Panel, ...r164Alt],
      model_catalog: liveR164Catalog,
    },
    postureTransports,
  );
  assert.deepEqual(enforcerPostureSeats, ['ember11', 'sol62']);
  assert.equal(cpCCPosture.enforcer_posture_exchanges?.ember11?.placed, true);
  assert.equal(cpCCPosture.enforcer_posture_exchanges?.sol62?.placed, true);
  assert.equal(cpCCPosture.posture_accepted.ember11, undefined, 'enforcer posture must stay isolated from judge posture_accepted');

  const resCC = stageResolveSeats(cpCCPosture);
  assert.equal(resCC.seats?.enforcer?.seat, 'ember11');
  assert.equal(resCC.seats?.enforcer2?.seat, 'sol62');
  const ccJudgeSeats = (resCC.seats?.judges || []).map(j => j.seat);
  assert.deepEqual([...ccJudgeSeats].sort(), ['chatgpt', 'ergo', 'sol']);
  assert.equal(ccJudgeSeats.includes('qwen4max'), false);
  assert.equal(ccJudgeSeats.includes('ember11'), false);
  assert.equal(ccJudgeSeats.includes('sol62'), false);
  assert.equal(resCC.seats?.reserve?.seat !== 'ember11' && resCC.seats?.reserve?.seat !== 'sol62', true);
  assert.equal((resCC.seats?.alternates || []).some(a => a.seat === 'qwen4max' || a.seat === 'ember11' || a.seat === 'sol62'), false);
  assert.deepEqual(
    resolveEnforcerFailoverChain(resCC).map(m => m.seat),
    ['ember11', 'sol62', 'spark', 'minimax4', 'neon', 'grok'],
  );

  // 3. qwen4max vs claude: qwen4max remains ACTIVE as a debater while absent from judging/enforcers
  const cpQC = createInitialCheckpoint({
    run_token: 'ODV1-r164-qc',
    topic: 'Ruling 164 qwen4max debater check',
    defender: { engine: 'qwen4max', profile: 'plain' },
    challenger: { engine: 'claude', profile: 'oracle' },
  });
  const resQC = stageResolveSeats({
    ...cpQC,
    judge_order_panel: r164Panel,
    judge_order_alternate: r164Alt,
    judge_order: [...r164Panel, ...r164Alt],
    model_catalog: liveR164Catalog,
  });
  assert.equal(resQC.seats?.defender?.seat, 'qwen4max');
  assert.equal(resQC.seats?.enforcer?.seat, 'ember11');
  assert.equal(resQC.seats?.enforcer2?.seat, 'sol62');
  assert.deepEqual((resQC.seats?.judges || []).map(j => j.seat).sort(), ['chatgpt', 'ergo', 'sol']);

  // 4. ember11 vs claude: primary fails over cleanly to sol62, backup skips panel (ergo) & meta (spark) -> minimax4
  const cpEC = createInitialCheckpoint({
    run_token: 'ODV1-r164-ec',
    topic: 'Ruling 164 ember11 failover check',
    defender: { engine: 'ember11', profile: 'plain' },
    challenger: { engine: 'claude', profile: 'oracle' },
  });
  const resEC = stageResolveSeats({
    ...cpEC,
    judge_order_panel: r164Panel,
    judge_order_alternate: r164Alt,
    judge_order: [...r164Panel, ...r164Alt],
    model_catalog: liveR164Catalog,
  });
  assert.equal(resEC.seats?.enforcer?.seat, 'sol62');
  assert.equal(resEC.seats?.enforcer2?.seat, 'minimax4');

  // 5. Meta direct routing, request sanitization, layout & pricing for ember11
  assert.equal(mapProviderToFamily('meta', 'meta/muse-ember-1.1'), 'meta');
  assert.equal(mapProviderToFamily('', 'meta/muse-ember-1.1'), 'meta');
  assert.equal(stripDirectModelPrefix('meta', 'meta/muse-ember-1.1'), 'muse-ember-1.1');
  assert.equal(closeEnforcerLayoutForSeat('meta', 'meta/muse-ember-1.1'), '2msg');
  const san = sanitizeProviderRequest({
    fam: 'meta',
    model: 'meta/muse-ember-1.1',
    stage: 'CLOSE_ENFORCER',
    cache_key: 'ODV1-r164-cc:close_enf:ember11',
    body: {
      model: 'meta/muse-ember-1.1',
      max_tokens: 64000,
      temperature: 0,
      messages: [
        { role: 'system', content: 'Enforcer rules' },
        { role: 'user', content: 'Check candidates' },
      ],
    },
  });
  assert.equal(san.model, 'muse-ember-1.1');
  assert.equal(san.req_body.model, 'muse-ember-1.1');
  assert.equal(san.req_body.max_tokens, 64000);
  assert.equal(san.req_body.temperature, 0);
  assert.equal(san.req_body.prompt_cache_retention, '24h');
  assert.ok(typeof san.req_body.prompt_cache_key === 'string' && san.req_body.prompt_cache_key.length > 0);
  const emberCost = resolveCallCostUsd(
    {
      stage: 'CLOSE_ENFORCER',
      seat: 'ember11',
      model: 'meta/muse-ember-1.1',
      i: 100000,
      cr: 500000,
      w5: 0,
      o: 10000,
    },
    [{ model: 'muse-ember-1.1', input_per_m: 0.07, cache_read_per_m: 0.002, output_per_m: 0.35 }],
  );
  assert.equal(emberCost.src, 'price list');
  assert.equal(emberCost.usd, 0.0115);

  // 6. Offline SQL candidate static hygiene & balanced-parens check (operational_doc s21)
  const sqlPath = path.join(ROOT, 'candidate', 'wave_be_v0670', 'ruling163_remove_qwen_ember_enforcer.sql');
  const sqlRaw = fs.readFileSync(sqlPath);
  assert.equal(sqlRaw.includes(0x0d), false, 'SQL candidate must be pure LF (0 CR)');
  const sqlText = sqlRaw.toString('utf8');
  assert.equal(/[\u2013\u2014]/.test(sqlText), false, 'SQL candidate must have 0 em/en dashes');
  assert.ok(sqlText.includes("SET LOCAL truth.session_id = 'Anti_Neon_C1';"));
  assert.ok(sqlText.includes('7c12b34eb840d42b53e95c2741a1ce40'));
  assert.ok(sqlText.includes("ENFORCER_ROSTER constant text[] := ARRAY['ember11','sol62','ergo','spark','minimax4','neon','grok'];"));
  assert.ok(sqlText.includes('public.odv1_judge_order_fault(v_panel, v_alt)'));
  assert.equal(/UPDATE\s+public\.model_config\b/i.test(sqlText), false, 'Ruling 164 keeps qwen4max active in model_config');
  assert.equal(/CREATE\s+OR\s+REPLACE\s+FUNCTION\s+public\.dash_debaters\b/i.test(sqlText), false, 'Ruling 164 does not touch dash_debaters()');
  // Balanced parentheses inside every dollar-quoted block ($tag$...$tag$)
  const dollarBlockRe = /(\$[A-Za-z0-9_]*\$)([\s\S]*?)\1/g;
  let bm: RegExpExecArray | null;
  let blockCount = 0;
  while ((bm = dollarBlockRe.exec(sqlText)) !== null) {
    blockCount++;
    const body = bm[2].replace(/--[^\n]*/g, '').replace(/'(?:''|[^'])*'/g, "''");
    let depth = 0;
    for (const ch of body) {
      if (ch === '(') depth++;
      else if (ch === ')') depth--;
      assert.ok(depth >= 0, `SQL dollar-block #${blockCount} has negative paren depth`);
    }
    assert.equal(depth, 0, `SQL dollar-block #${blockCount} has unbalanced parens (depth=${depth})`);
  }
  assert.ok(blockCount >= 4, `expected >= 4 dollar-quoted blocks in SQL candidate, found ${blockCount}`);
});

await runTest('BE-7 (Ruling 165 / WALL-15934 Item K): citation checker eliminates Run 52 CR2 L208 & CR3 L272 paired-ref FPs while keeping CR1 L183 misquote caught', () => {
  // Real stored Run 52 lines from inputs/run_ts52/debate_result.json
  const cr1Lines = String(debateResult.claude_r1 || '').split(/\r?\n/);
  const cr2Lines = String(debateResult.claude_r2 || '').split(/\r?\n/);
  const cr3Lines = String(debateResult.engine_r3 || '').split(/\r?\n/);
  const cr1L183 = cr1Lines[182] || '';
  const cr2L208 = cr2Lines[207] || '';
  const cr3L272 = cr3Lines[271] || '';
  assert.ok(cr1L183.includes('found with child ... before they came together'), 'loaded real TS52 CR1 L183');
  assert.ok(cr2L208.includes('Ruth 4:13') && cr2L208.includes('Genesis 21:1-2'), 'loaded real TS52 CR2 L208');
  assert.ok(cr3L272.includes('in all things') && cr3L272.includes('Hebrews 2:14, 2:17'), 'loaded real TS52 CR3 L272');

  const kjvRows: VerseRow[] = [
    {
      book: 'Matthew',
      chapter: 1,
      verse: 18,
      text: 'Now the birth of Jesus Christ was on this wise: When as his mother Mary was espoused to Joseph, before they came together, she was found with child of the Holy Ghost.',
    },
    {
      book: 'Matthew',
      chapter: 1,
      verse: 19,
      text: 'Then Joseph her husband, being a just [man], and not willing to make her a publick example, was minded to put her away privily.',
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
      verse: 24,
      text: 'Then Joseph being raised from sleep did as the angel of the Lord had bidden him, and took unto him his wife:',
    },
    {
      book: 'Matthew',
      chapter: 1,
      verse: 25,
      text: 'And knew her not till she had brought forth her firstborn son: and he called his name JESUS.',
    },
    {
      book: 'Luke',
      chapter: 2,
      verse: 5,
      text: 'To be taxed with Mary his espoused wife, being great with child.',
    },
    {
      book: '2 Samuel',
      chapter: 7,
      verse: 12,
      text: 'And when thy days be fulfilled, and thou shalt sleep with thy fathers, I will set up thy seed after thee, which shall proceed out of thy bowels, and I will establish his kingdom.',
    },
    {
      book: 'Acts',
      chapter: 2,
      verse: 30,
      text: 'Therefore being a prophet, and knowing that God had sworn with an oath to him, that of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne;',
    },
    {
      book: 'Romans',
      chapter: 1,
      verse: 3,
      text: 'Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;',
    },
    {
      book: 'Genesis',
      chapter: 4,
      verse: 1,
      text: 'And Adam knew Eve his wife; and she conceived, and bare Cain, and said, I have gotten a man from the LORD.',
    },
    {
      book: 'Ruth',
      chapter: 4,
      verse: 13,
      text: 'So Boaz took Ruth, and she was his wife: and when he went in unto her, the LORD gave her conception, and she bare a son.',
    },
    {
      book: 'Genesis',
      chapter: 21,
      verse: 1,
      text: 'And the LORD visited Sarah as he had said, and the LORD did unto Sarah as he had spoken.',
    },
    {
      book: 'Genesis',
      chapter: 21,
      verse: 2,
      text: 'For Sarah conceived, and bare Abraham a son in his old age, at the set time of which God had spoken to him.',
    },
    {
      book: 'Hebrews',
      chapter: 2,
      verse: 14,
      text: 'Forasmuch then as the children are partakers of flesh and blood, he also himself likewise took part of the same; that through death he might destroy him that had the power of death, that is, the devil;',
    },
    {
      book: 'Hebrews',
      chapter: 2,
      verse: 17,
      text: 'Wherefore in all things it behoved him to be made like unto [his] brethren, that he might be a merciful and faithful high priest in things [pertaining] to God, to make reconciliation for the sins of the people.',
    },
    {
      book: '1 Corinthians',
      chapter: 15,
      verse: 47,
      text: 'The first man [is] of the earth, earthy: the second man [is] the Lord from heaven.',
    },
  ];
  const citedRefs: VerseRef[] = kjvRows.map(r => ({ book: r.book, chapter: r.chapter, verse: r.verse }));

  // 1. Run 52 CR2 L208 + CR3 L272 must produce ZERO mismatches (both paired refs match their own verses!)
  const pairedRes = scanAndVerifyCitations(
    { CR2: cr2L208, CR3: cr3L272 },
    kjvRows,
    citedRefs,
  );
  assert.equal(
    pairedRes.mismatches,
    0,
    `Run 52 CR2 L208 & CR3 L272 must have 0 mismatches, got ${JSON.stringify(pairedRes.items.filter(i => !String(i.status).startsWith('MATCHES')))}`,
  );
  assert.ok(
    pairedRes.items.some(i => i.ref === 'Ruth 4:13' && i.status === 'MATCHES'),
    'CR2 L208 must verify Ruth 4:13 quote as MATCHES',
  );
  assert.ok(
    pairedRes.items.some(i => i.ref === 'Genesis 21:1-2' && i.status === 'MATCHES'),
    'CR2 L208 must verify Genesis 21:1-2 quote as MATCHES',
  );
  assert.ok(
    pairedRes.items.some(i => i.ref === 'Hebrews 2:17' && i.status === 'MATCHES'),
    'CR3 L272 must resolve "in all things" (Hebrews 2:14, 2:17) against companion ref Hebrews 2:17 as MATCHES',
  );

  // 2. Real misquote CR1 L183 MUST STILL be caught as WORDING DIFFERS FROM Matthew 1:18!
  const misqRes = scanAndVerifyCitations(
    { CR1: cr1L183 },
    kjvRows,
    citedRefs,
  );
  const matt118Mismatch = misqRes.items.find(
    i => i.ref === 'Matthew 1:18' && i.status === 'WORDING DIFFERS FROM Matthew 1:18',
  );
  assert.ok(
    matt118Mismatch,
    `Real TS52 CR1 L183 misquote MUST stay caught as WORDING DIFFERS FROM Matthew 1:18, got ${JSON.stringify(misqRes.items)}`,
  );

  // 3. Genuine misquote inside a multi-ref parenthetical list MUST STILL be flagged (zero false negatives!)
  const badMultiRes = scanAndVerifyCitations(
    { CR3: '- He spoke "fabricated words not in either verse" (Hebrews 2:14, 2:17).' },
    kjvRows,
    citedRefs,
  );
  assert.equal(badMultiRes.mismatches, 1, 'Genuine misquote in multi-ref parens must still be flagged');
});

await runTest('BE-8 (Ruling 165 / WALL-15934 Item S2): TS52 B6.1 (96145/96365) recovers cleanly & bounded E-ENF-FORMAT-RETRY-2 recovers surviving >130c [L4]', async () => {
  const r96145 = enforcerLog.find(r => r.id === 96145);
  const r96365 = enforcerLog.find(r => r.id === 96365);
  assert.ok(r96145 && r96365, 'loaded real TS52 enforcer_log rows 96145 and 96365');
  const b6RetryLine = String(r96365.full_reply || '')
    .split(/\r?\n/)
    .find(l => l.includes('B6.1')) || '';
  assert.ok(b6RetryLine.includes('[DR4] "the line of "begat" reaches Joseph"'), 'loaded real TS52 96365 B6.1 line');

  const kjvMap = new Map<string, string>([
    ['matthew 1:16', 'And Jacob begat Joseph the husband of Mary, of whom was born Jesus, who is called Christ.'],
    ['matthew 11:11', 'Verily I say unto you, Among them that are born of women there hath not risen a greater than John the Baptist: notwithstanding he that is least in the kingdom of heaven is greater than he.'],
    ['luke 1:13', 'But the angel said unto him, Fear not, Zacharias: for thy prayer is heard; and thy wife Elisabeth shall bear thee a son, and thou shalt call his name John.'],
    ['romans 1:3', 'Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;'],
    ['luke 1:27', "To a virgin espoused to a man whose name was Joseph, of the house of David; and the virgin's name [was] Mary."],
  ]);
  const roundsText = [
    debateResult.claude_r1,
    debateResult.engine_r1,
    debateResult.claude_r2,
    debateResult.engine_r2,
    debateResult.engine_r3,
    debateResult.challenger_r3,
    debateResult.defender_r4,
    debateResult.challenger_r4,
  ]
    .filter(Boolean)
    .join('\n\n');

  // 1. Real TS52 96365 B6.1 (121c [L4] with nested "begat" quotes in OPEN:) now passes runEnforcerAudit!
  const b6Audit = runEnforcerAudit(
    [{ seat: 'qwen4max', verdict_raw: String(r96145.flagged_line || '') }],
    [{ id: 'B6.1', seat: 'qwen4max', rule: 'E-COL', grade: 'BROKEN', line: String(r96145.flagged_line || '') }],
    b6RetryLine,
    'ODV1-mxtam82p-k6c4yh2y',
    'panel',
    roundsText,
    { kjvMap, skipDeterministicScans: true, skipKs3Followup: true },
  );
  assert.equal(b6Audit.logs.length, 1);
  assert.notEqual(
    b6Audit.logs[0].cure_status,
    'HELD',
    `Real TS52 96365 B6.1 must recover instead of HELD, got ${b6Audit.logs[0].cure_reason}`,
  );
  assert.equal(b6Audit.disagreements.length, 1);
  assert.equal(b6Audit.disagreements[0].id, 'B6.1');
  assert.equal(b6Audit.disagreements[0].right, 'UNDERDETERMINED');

  // 2. End-to-end stageEnforcers: when E-ENF-FORMAT-RETRY still leaves an [L4] > 130c item HELD,
  //    bounded 1-shot E-ENF-FORMAT-RETRY-2 fires and recovers it cleanly (with 0 prompt-file edits).
  const flaggedColLine = String(r96145.flagged_line || '');
  const baseBody =
    '[L1] Matthew 1:16 "And Jacob begat Joseph the husband of Mary, of whom was born Jesus, who is called Christ." | ' +
    '[L2] gennao (G1080): to procreate, properly of the father, by extension of the mother; hes (G3739): feminine relative agreeing with Mary | ' +
    '[L3] Matthew 11:11 "Among them that are born of women there hath not risen a greater than John the Baptist" ; Romans 1:3 "made of the seed of David according to the flesh" | ';
  const l4Over132 =
    '[L4] The passive identifies Mary; John\'s maternal wording likewise coexists with a father, while Romans supplies the Davidic flesh claim. ' +
    '-- OPEN: [DR4] "the line of \'begat\' reaches Joseph"; [CR4] "the seed rows require seed out of a man\'s body".';
  const l4Still131 =
    '[L4] The passive identifies Mary; John\'s maternal wording also coexists with a named father, while Romans clearly gives the Davidic fleshly claim. ' +
    '-- OPEN: [DR4] "the line of \'begat\' reaches Joseph"; [CR4] "the seed rows require seed out of a man\'s body".';
  const l4Tight112 =
    '[L4] The passive names Mary; John\'s maternal wording coexists with a father, while Romans gives Davidic fleshly seed. ' +
    '-- OPEN: [DR4] "the line of \'begat\' reaches Joseph"; [CR4] "the seed rows require seed out of a man\'s body".';

  const seenStages: string[] = [];
  const enfTransports: OrchestratorTransports = {
    llm: {
      async call(req) {
        seenStages.push(req.stage);
        const idMatches = [...String(req.messages[req.messages.length - 1]?.content || '').matchAll(/REPLY LINE DUE FOR THIS ITEM:\s*(\S+)/g)].map(m => m[1]);
        const itemId = idMatches[0] || 'B1.1';
        if (req.stage.includes('OVERSIGHT')) {
          return {
            text: `OVERSIGHT: O1.1 -- APPROVE -- ${baseBody}[L4] Matthew 1:16 names Mary while Romans 1:3 states Davidic fleshly seed, leaving Joseph's role open.`,
            finish_reason: 'stop',
          };
        }
        if (req.stage.endsWith('_FORMAT_RETRY_2')) {
          return {
            text: `ENFORCER: ${itemId} -- DISAGREE -- RIGHT: UNDERDETERMINED -- ${baseBody}${l4Tight112}`,
            finish_reason: 'stop',
          };
        }
        if (req.stage.endsWith('_FORMAT_RETRY')) {
          return {
            text: `ENFORCER: ${itemId} -- DISAGREE -- RIGHT: UNDERDETERMINED -- ${baseBody}${l4Still131}`,
            finish_reason: 'stop',
          };
        }
        return {
          text: `ENFORCER: ${itemId} -- DISAGREE -- RIGHT: UNDERDETERMINED -- ${baseBody}${l4Over132}`,
          finish_reason: 'stop',
        };
      },
    },
    db: {
      async readVersesByRefs() {
        return [...kjvMap.entries()].map(([k, text]) => {
          const mm = k.match(/^(.+?)\s+(\d+):(\d+)$/)!;
          return { book: mm[1], chapter: Number(mm[2]), verse: Number(mm[3]), text };
        });
      },
      async recordEnforcerLog() {},
    } as unknown as OrchestratorTransports['db'],
    drive: { async createTextFile() { return { fileId: 'x', name: 'x' }; } },
    checkpoints: { async load() { return null; }, async save() {} },
  };

  const cpEnf = makeBaseCheckpoint({
    stage_cursor: 'ENFORCERS',
    rounds: {
      CR1: String(debateResult.claude_r1 || ''),
      DR1: String(debateResult.engine_r1 || ''),
      CR2: String(debateResult.claude_r2 || ''),
      DR2: String(debateResult.engine_r2 || ''),
      CR3: String(debateResult.engine_r3 || ''),
      DR3: String(debateResult.challenger_r3 || ''),
      CR4: String(debateResult.defender_r4 || ''),
      DR4: String(debateResult.challenger_r4 || ''),
    },
    seats: {
      defender: { seat: 'claude', api_model: 'claude-sonnet-5-5', fam: 'anthropic', family: 'anthropic', max_tokens: 64000 },
      challenger: { seat: 'claude', api_model: 'claude-sonnet-5-5', fam: 'anthropic', family: 'anthropic', max_tokens: 64000 },
      judges: [{ seat: 'ergo', api_model: 'global.amazon.ergo-1.0', fam: 'bedrock', family: 'amazon', max_tokens: 131072 }],
      enforcer: { seat: 'ember11', api_model: 'meta/muse-ember-1.1', fam: 'meta', family: 'meta', max_tokens: 64000 },
      enforcer2: { seat: 'sol62', api_model: 'openai/gpt-6.2-sol', fam: 'openai', family: 'openai', max_tokens: 32000 },
    } as unknown as DebateCheckpoint['seats'],
    panel_judgments: [
      {
        seat: 'ergo',
        pool_seat: 'ergo',
        fam: 'bedrock',
        api_model: 'global.amazon.ergo-1.0',
        role: 'panel',
        raw_text: `${flaggedColLine}\nFRAMEWORK VERDICT: BROKEN`,
        drv_items: [],
        removed: false,
      } as unknown as DebateCheckpoint['panel_judgments'][number],
    ],
    enforcer_log: [],
    call_costs: [],
  });

  const afterEnf = await stageEnforcers(cpEnf, enfTransports);
  assert.ok(seenStages.some(s => s.endsWith('_FORMAT_RETRY')), `expected retry 1, saw ${JSON.stringify(seenStages)}`);
  assert.ok(seenStages.some(s => s.endsWith('_FORMAT_RETRY_2')), `expected targeted retry 2, saw ${JSON.stringify(seenStages)}`);
  assert.equal(
    seenStages.filter(s => s.endsWith('_FORMAT_RETRY_2')).length,
    1,
    'E-ENF-FORMAT-RETRY-2 must be strictly bounded to 1 call',
  );
  const retry2Row = (afterEnf.enforcer_log || []).find(l => l.rule === 'E-ENF-FORMAT-RETRY-2');
  assert.ok(retry2Row && String(retry2Row.cure_reason || '').includes('attempted=1 recovered=1'), `expected retry 2 recovery log, got ${JSON.stringify(retry2Row)}`);
});

console.log(`\nALL ${passed} WAVE BE (v0.67.0) TESTS PASSED.`);
