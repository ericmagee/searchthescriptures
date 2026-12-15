/**
 * Phase 30 -- Wave X (`debate-engine-ts v0.33.0`, strictly offline Run 20 code & side-swap fixes).
 *
 * Verifies all 14 Wave X items (`BUG-TS20-1..11`, `WALL-15400 N1/T1`, `WALL-15406 B1`, `WALL-15406 B4-A1/A2`)
 * with 100% inline clean-checkout coverage (0 skips when `WAVE_X_SKIP_RUN20_FILES=1` or `inputs/run_ts20/`
 * is absent) PLUS full empirical replay over Run 20 & Run 19 artifacts when present locally:
 *   - `WX-0`: `SERVICE_VERSION === '0.33.0'`, `/api/debate/health` 200 OK, 44/44 Vercel mirror parity,
 *             standard-orientation byte-identity (`Plain csys 9419 B / 4ca698a297489964` and unchanged
 *             `Oracle dsys`), Rulings 382/383 zero-corpus isolation in BOTH orientations, `04.0`, hygiene.
 *   - `WX-1` (`BUG-TS20-1`): `stageSingleRoundRetry` & `computeOraclePlyTelemetry` side-awareness
 *             (Plain Defender `D3B`/`D4B` retries emit 0 `ORACLE PLY TELEMETRY`; Oracle Challenger `C1..C4`
 *             receives telemetry & `matt12425` retry without firing Defender-only `checkCr3PremiseOverreach`).
 *   - `WX-2` (`BUG-TS20-2`): `auditSynthesisChecksSK` `S-I` fix (`Answered [CR2]: "..."` -> 0 FP, while
 *             genuine DeepSeek Flash misattribution still fires `S-I`).
 *   - `WX-3` (`BUG-TS20-3`): `syncPostSendBackJudgmentLines` `RETRACTED: FORCED` on `D6 vs C5` moves ONLY
 *             `C5` (never un-broken `D6`), recomputes `RULING -- D6 vs C5`, and leaves `1426 L17` untouched.
 *   - `WX-4` (`BUG-TS20-4`): single-link keystone `RULING -- D6 -- BROKEN` resolves to `STANDS (pkgRCD)`
 *             when `KEYSTONE: D6 -- STANDS`, and normalizes legacy `D6 UNDERDETERMINED (pkgRCD)` -> `STANDS`.
 *   - `WX-5` (`BUG-TS20-5`): stale prose stamping on `1428 L23` (`FLOATING [L4]`), `1428 L103` (`CHAIN MARK`),
 *             and `1426 L20` (`CHALLENGE STANDING` stamping ONLY `C5`), with negation guards & idempotency.
 *   - `WX-6` (`WALL-15400 N1/T1`): Step 3d advisory-only `[NOTE (pkgRCD)]` on spared-linked `ANSWER CHECK`
 *             `MISSES`/`FAILS` lines (`grok 1423 L78`, `chatgpt 1428 L48`), never regrading to `MEETS`.
 *   - `WX-7` (`BUG-TS20-6` + `WALL-15406 B4-A1/A2`): contrast sub-clause scoping + verified unused `H1330`
 *             at `Isaiah 7:14` (`DR1`/`DR2`) AND coordinate-clause `G101` at `Luke 1:37` (`CR3`/`CR4`),
 *             with fail-closed negative controls for false unused claims & wrong-verse `G101` at `Luke 1:35`.
 *   - `WX-8` (`BUG-TS20-7`): `scanAndVerifyCitations` synthesis mode clears all 4 Run 20 gloss/ellipsis-grant
 *             FPs while catching genuine misquoted KJV words in synthesis.
 *   - `WX-9` (`BUG-TS20-8`): bold/italic markdown `[L1]`/`[L3]` footing (`K-LB` -> 0 on Run 20 `CR3`) AND
 *             canonical `E-SENDBACK item=REPLY` row persistence alongside `pkgECW keep3` `E-HOLD`/`E-COL` rows.
 *   - `WX-10` (`BUG-TS20-9..11`): side-swap Oracle Challenger `csys` anchor/directives/round-label adaptation,
 *             Oracle `C1..C4` directives + `DR4` `ORACLE LAYERS` audit, and Plain Defender `D1`/`D3`/`D4`
 *             served-sight stripping preserving all neutral close rules.
 *   - `WX-11` (`WALL-15406 B1`): `stripQuotesKeepingDecides` + `runDeterministicCureAudit` clears false
 *             `K-G4` on Run 20 `chatgpt 1428` row `80860` while preserving `K-G1` & all known-bad `K-G4` catches.
 *
 * Pure offline tests (zero network calls, zero live DB writes, zero raw em/en dashes, LF only).
 */

import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { SERVICE_VERSION } from '../core/contracts.ts';
import { buildL2WordCheckBlock } from '../core/panel_artifacts.ts';
import { runDeterministicCureAudit, stripQuotesKeepingDecides } from '../core/panel_cure_audit.ts';
import { checkKTally, syncPostSendBackJudgmentLines } from '../core/panel_pipeline.ts';
import { extractUnquotedLayerFooting } from '../core/round_audit.ts';
import { handleRequest } from '../index.ts';
import { stageRereadAndGate } from '../orchestrator/stages_panel.ts';
import { buildRecordDebateRowBody } from '../orchestrator/stages_persist.ts';
import {
  auditSynthesisChecksSK,
  computeOraclePlyTelemetry,
  extractContrastUnusedVersesForStrongTag,
  extractExplicitVersesForStrongTag,
  extractVersesForStrongTag,
  scanAndVerifyCitations,
  stageGrounding,
  stageSingleRoundRetry,
} from '../orchestrator/stages_rounds.ts';
import { stripForbidden04Keys } from '../orchestrator/transports.ts';
import type { DebateCheckpoint, OrchestratorTransports } from '../orchestrator/types.ts';
import {
  adaptOraclePromptForChallenger,
  buildInitSystemPrompts,
  buildRoundUserPrompt,
  ORACLE_CHAL_R2_NEW_SUPPORT_NOTE,
  ORACLE_CHAL_R3_NEW_SUPPORT_NOTE,
  ORACLE_CHAL_R4_CLOSE_RETENTION_NOTE,
  ORACLE_DEFENDER_OPERATOR_ANCHOR,
  ORACLE_OPERATOR_ANCHOR,
  ORACLE_R23_NEW_SUPPORT_NOTE,
  ORACLE_R4_CLOSE_RETENTION_NOTE,
  REV50_CHAL_DD_DISCIPLINE,
  REV50_DD_DISCIPLINE,
  REV50_DEF_R22,
} from '../prompts/intake_prompts.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ENGINE_ROOT = path.resolve(__dirname, '..');
const REPO_ROOT = path.resolve(ENGINE_ROOT, '..', '..', '..');
const VERCEL_ENGINE_ROOT = path.join(REPO_ROOT, 'vercel-dashboard', 'engine');
const RUN20_DIR = path.join(REPO_ROOT, 'inputs', 'run_ts20');
const RUN19_DIR = path.join(REPO_ROOT, 'inputs', 'run_ts19');

function sha256_16(s: string): string {
  return crypto.createHash('sha256').update(s, 'utf8').digest('hex').slice(0, 16);
}

function walkRuntimeTs(dir: string, relBase = ''): string[] {
  const out: string[] = [];
  for (const ent of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    if (ent.name === 'tests' || ent.name === 'node_modules' || ent.name.startsWith('.')) continue;
    const rel = relBase ? `${relBase}/${ent.name}` : ent.name;
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) out.push(...walkRuntimeTs(full, rel));
    else if (ent.isFile() && ent.name.endsWith('.ts')) out.push(rel);
  }
  return out;
}

function hasLocalRun20Files(): boolean {
  return (
    process.env.WAVE_X_SKIP_RUN20_FILES !== '1' &&
    fs.existsSync(path.join(RUN20_DIR, 'debate_result.json')) &&
    fs.existsSync(path.join(RUN20_DIR, 'synthesis.txt'))
  );
}

function hasLocalRun19Files(): boolean {
  return (
    process.env.WAVE_X_SKIP_RUN20_FILES !== '1' &&
    process.env.WAVE_T_SKIP_RUN17_FILES !== '1' &&
    fs.existsSync(path.join(RUN19_DIR, 'judgment_1423_grok.txt'))
  );
}

function readRun20(name: string): string {
  return fs.readFileSync(path.join(RUN20_DIR, name), 'utf8');
}

function makeBaseCheckpoint(overrides: Partial<DebateCheckpoint> = {}): DebateCheckpoint {
  return {
    run_token: 'ODV1-wave-x-test',
    stage_cursor: 'GROUNDING',
    created_at: '2026-12-12T00:00:00Z',
    updated_at: '2026-12-12T00:00:00Z',
    request: {
      topic: 'Did Jesus have a biological human father?',
      defender: { model: 'sonnet', profile: 'plain' },
      challenger: { model: 'spark', profile: 'oracle' },
      mode: 'debate',
    },
    flags: {
      ply_resend: true,
      c3g_resend: true,
      c4g_resend: true,
      assume_enforce: true,
      reread_enabled: false,
      panel_cure: true,
      panel_sendback: true,
      panel_alternates: true,
      shadow_mode: false,
    },
    arsenal: {
      oracle_side: 'challenger',
      guards: [{ rule_num: 8, subject: 'DG-8', rule: 'Joseph is the named biological Davidic father.' }],
      conclusions: [{ id: 32, kind: 'SIGHT', sight_number: 32, status: 'SIGHT/CONFIRMED', layer: 'L4', anchor_verse: 'Matthew 1:18', body: 'Sight 32 body' }],
      tensions: [],
    },
    rounds: {},
    verse_sheets: {},
    round_records: [],
    panel_judgments: [],
    alt1_judgments: [],
    alt2_judgments: [],
    alt3_judgments: [],
    enforcer_log: [],
    call_costs: [],
    conversation_history: { defender: [], challenger: [] },
    ...overrides,
  } as unknown as DebateCheckpoint;
}

// ============================================================================
// WX-0: Version 0.33.0, Health, 44/44 Mirror, Standard Byte-Identity, R382/383
// ============================================================================

test('WX-0: SERVICE_VERSION >= 0.33.0, health 200 OK, 44/44 Vercel mirror, standard byte-identity, Rulings 382/383 BOTH orientations, 04.0 & hygiene clean', async () => {
  const [maj, min] = SERVICE_VERSION.split('.').map(Number);
  assert.ok(maj > 0 || min >= 33, `expected SERVICE_VERSION >= 0.33.0, got ${SERVICE_VERSION}`);

  const res = await handleRequest(new Request('http://localhost/api/debate/health', { method: 'GET' }));
  assert.equal(res.status, 200);
  const body = (await res.json()) as Record<string, unknown>;
  assert.equal(body.ok, true);
  assert.equal(body.service_version, SERVICE_VERSION);
  assert.equal(res.headers.get('x-service-version'), SERVICE_VERSION);

  const srcFiles = walkRuntimeTs(ENGINE_ROOT);
  const dstFiles = walkRuntimeTs(VERCEL_ENGINE_ROOT);
  assert.equal(srcFiles.length, 44, `expected 44 runtime TS files, got ${srcFiles.length}`);
  assert.deepEqual(dstFiles, srcFiles);
  for (const rel of srcFiles) {
    const a = fs.readFileSync(path.join(ENGINE_ROOT, rel));
    const b = fs.readFileSync(path.join(VERCEL_ENGINE_ROOT, rel));
    assert.ok(a.equals(b), `Vercel mirror drifted on ${rel}`);
    const txt = a.toString('utf8');
    assert.ok(!txt.includes('\r\n'), `CRLF found in ${rel}`);
    assert.ok(!/[\u2013\u2014]/.test(txt), `raw em/en dash found in ${rel}`);
    assert.ok(!/from\s+['"]node:/.test(txt), `node:* import found in runtime file ${rel}`);
  }

  // Standard orientation (Defender=Oracle, Challenger=Plain): Plain csys exact lock + Rulings 382/383
  const std = buildInitSystemPrompts({
    topic: 'Did Jesus have a biological human father?',
    defenderProfile: 'oracle',
    challengerProfile: 'plain',
    guardsText: '\n\nACTIVE DRIFT GUARDS: DG-8 GUARD SENTINEL',
    conclusionsText: 'HELD CONCLUSIONS: SIGHT 32 SENTINEL',
    tensionsText: '\n\nOPEN TENSIONS:\n- TENSION SENTINEL',
  });
  assert.equal(Buffer.byteLength(std.csys, 'utf8'), 9419, 'Plain Challenger csys byte length must stay 9419');
  assert.equal(sha256_16(std.csys), '4ca698a297489964', 'Plain Challenger csys sha256_16 must stay 4ca698a297489964');
  assert.ok(!std.csys.includes('DG-8 GUARD SENTINEL'), 'Rulings 382/383: guards must not leak into Plain Challenger');
  assert.ok(!std.csys.includes('SIGHT 32 SENTINEL'), 'Rulings 382/383: sights must not leak into Plain Challenger');
  assert.ok(!std.csys.includes('TENSION SENTINEL'), 'Rulings 382/383: tensions must not leak into Plain Challenger');
  assert.ok(!std.csys.includes(ORACLE_OPERATOR_ANCHOR), 'Rulings 382/383: Oracle anchor must not leak into Plain Challenger');
  assert.ok(std.dsys.startsWith(ORACLE_DEFENDER_OPERATOR_ANCHOR), 'Oracle Defender dsys keeps operator anchor');
  assert.ok(std.dsys.includes('DG-8 GUARD SENTINEL') && std.dsys.includes('SIGHT 32 SENTINEL'));
  // Standard Oracle Defender dsys exact baseline hash check (with empty arsenal strings, standard defaults)
  const stdEmpty = buildInitSystemPrompts({
    topic: 'Did Jesus have a biological human father?',
    defenderProfile: 'oracle',
    challengerProfile: 'plain',
    guardsText: '\n\nDRIFT GUARDS',
    conclusionsText: 'HELD CONCLUSIONS',
    includeRev50SummaryTag: true,
  });
  assert.ok(stdEmpty.dsys.includes('CR1 through CR4'), 'Standard Oracle Defender keeps CR1..CR4 verbatim');
  assert.ok(stdEmpty.dsys.includes(REV50_DEF_R22.trim()), 'Standard Oracle Defender keeps REV50_DEF_R22');

  // Side-swap orientation (Defender=Plain, Challenger=Oracle): Rulings 382/383 zero-corpus isolation on Plain Defender!
  const swap = buildInitSystemPrompts({
    topic: 'Did Jesus have a biological human father?',
    defenderProfile: 'plain',
    challengerProfile: 'oracle',
    guardsText: '\n\nACTIVE DRIFT GUARDS: DG-8 GUARD SENTINEL',
    conclusionsText: 'HELD CONCLUSIONS: SIGHT 32 SENTINEL',
    tensionsText: '\n\nOPEN TENSIONS:\n- TENSION SENTINEL',
    includeRev50SummaryTag: true,
  });
  assert.ok(!swap.dsys.includes('DG-8 GUARD SENTINEL'), 'Rulings 382/383: guards must not leak into Plain Defender');
  assert.ok(!swap.dsys.includes('SIGHT 32 SENTINEL'), 'Rulings 382/383: sights must not leak into Plain Defender');
  assert.ok(!swap.dsys.includes('TENSION SENTINEL'), 'Rulings 382/383: tensions must not leak into Plain Defender');
  assert.ok(!swap.dsys.includes(ORACLE_OPERATOR_ANCHOR), 'Rulings 382/383: Oracle anchor must not leak into Plain Defender');
  assert.ok(swap.csys.startsWith(ORACLE_OPERATOR_ANCHOR) && swap.csys.endsWith(ORACLE_OPERATOR_ANCHOR));
  assert.ok(swap.csys.includes('DG-8 GUARD SENTINEL') && swap.csys.includes('SIGHT 32 SENTINEL'));

  // 04.0 NO REASONING FIELD lock
  const cleaned = stripForbidden04Keys({
    model: 'openai/gpt-6.1-terra',
    reasoning: { effort: 'high' },
    reasoning_effort: 'high',
    thinking: { type: 'enabled' },
    messages: [{ role: 'user', content: 'test' }],
  });
  assert.equal('reasoning' in cleaned, false);
  assert.equal('reasoning_effort' in cleaned, false);
  assert.equal('thinking' in cleaned, false);
});

// ============================================================================
// WX-1 (BUG-TS20-1): Side-aware retryIsOracle & computeOraclePlyTelemetry
// ============================================================================

test('WX-1 (BUG-TS20-1): Plain Defender retries emit 0 ORACLE PLY TELEMETRY while Oracle Challenger C1..C4 gets side-aware telemetry', async () => {
  const sampleAnsText =
    'ANSWER: Matthew 1:25 -- C1 --\n[L1] Matthew 1:25: "And knew her not till she had brought forth her firstborn son"\n[L4] Withholding runs from taking to birth.\n\n' +
    'CHALLENGER\'S UNSUPPORTED-L4 PREMISES\n1. Premise 1 -- PRESSED WITH: Matthew 1:25 "knew her not"';

  // 1. Plain Defender retry (`D3B` when `arsenal.oracle_side === 'challenger'`): MUST emit 0 ORACLE PLY TELEMETRY!
  const cpPlainDefRetry = makeBaseCheckpoint({
    stage_cursor: 'ROUND_D3B',
    seats: {
      defender: { seat: 'sonnet', fam: 'anthropic', api_model: 'claude-sonnet-5-5', max_tokens: 16000 },
      challenger: { seat: 'spark', fam: 'meta', api_model: 'meta/muse-spark-1.3', max_tokens: 16000 },
      enforcer: { seat: 'sol62', fam: 'openai', api_model: 'openai/gpt-6.2-sol', max_tokens: 16000 },
      judges: [],
      alternates: [],
    } as unknown as DebateCheckpoint['seats'],
    pending_round_retry: {
      round_key: 'D3',
      side: 'defender',
      map_key: 'CR3',
      next_stage: 'ROUND_C3',
      first_text: sampleAnsText,
      user_prompt: 'retry user prompt',
      retry_prompt: 'fix pin check',
      call_messages: [{ role: 'system', content: 'plain defender sys' }, { role: 'user', content: 'retry user prompt' }],
      resend_reasons: ['PIN'],
      lay_suppressed: false,
      lay_check: { flagged: false, missing_layers: false },
      bar_check: { pass: true, hits: [] },
      pin_misses: ['PROVEN IN [CR4]'],
      side_hist: [],
      sheet_rows: [],
      l2_sheet_text: '',
      system_prompt: 'plain defender sys',
    } as unknown as DebateCheckpoint['pending_round_retry'],
  });
  const fakeTransport = {
    llm: {
      call: async () => ({
        text: sampleAnsText,
        usage: { input_tokens: 100, output_tokens: 50, cache_read_tokens: 0, cache_write_tokens: 0 },
        cost_usd: 0.001,
        finish_reason: 'stop',
      }),
    },
  } as unknown as OrchestratorTransports;

  const afterPlainDefRetry = await stageSingleRoundRetry(cpPlainDefRetry, fakeTransport, 'D3');
  const plainDefNotes = afterPlainDefRetry.enforcer_state?.review_notes || [];
  assert.ok(
    plainDefNotes.some(n => n.includes('[AUDIT: ROUND RETRY (D3B) -- reasons=PIN]')),
    'D3B retry provenance note must still be logged',
  );
  assert.ok(
    !plainDefNotes.some(n => n.includes('ORACLE PLY TELEMETRY')),
    `Plain Defender D3B must NOT emit ORACLE PLY TELEMETRY, got: ${JSON.stringify(plainDefNotes)}`,
  );

  // 2. Oracle Challenger C3 telemetry: fires on C3 when isOracle=true, swaps oppRounds, omits Defender-only cr3_overreach
  const cpChalOracle = makeBaseCheckpoint({
    rounds: {
      CR1: 'Defender R1 presses Matthew 1:25.',
      CR2: 'Defender R2 presses Matthew 1:25.',
      CR3: 'CHALLENGER\'S UNSUPPORTED-L4 PREMISES\n1. C1\nPRESSED WITH:\nMatthew 1:25 "And knew her not till she had brought forth her firstborn son:" -- MEANS: denies prior union',
      DR1: 'Oracle Challenger R1',
      DR2: 'Oracle Challenger R2',
    },
  });
  const c3Ply = computeOraclePlyTelemetry(cpChalOracle, 'C3', sampleAnsText, true);
  assert.ok(c3Ply.telemetryNote, 'Oracle Challenger C3 must emit ORACLE PLY TELEMETRY');
  assert.ok(c3Ply.telemetryNote.includes('(C3,'), `expected (C3, label, got ${c3Ply.telemetryNote}`);
  assert.ok(
    c3Ply.telemetryNote.includes('1-retry Oracle C2-C4'),
    `expected Oracle C2-C4 matt12425 retry tag, got ${c3Ply.telemetryNote}`,
  );
  assert.equal(c3Ply.cr3OverreachFindings.length, 0, 'Defender-only checkCr3PremiseOverreach must NOT run on C3');

  // 3. Oracle Challenger C4 telemetry with Matt 1:24 already laid -> matt12425 retry eligible
  const cpChalR4 = makeBaseCheckpoint({
    rounds: {
      ...cpChalOracle.rounds,
      DR3: 'Matthew 1:24 "took unto him his wife:"',
    },
  });
  const c4Ply = computeOraclePlyTelemetry(cpChalR4, 'C4', sampleAnsText, true);
  assert.ok(c4Ply.telemetryNote && c4Ply.telemetryNote.includes('1-retry Oracle C2-C4'));

  // 4. Plain Defender telemetry call with isOracle=false -> null
  const plainPly = computeOraclePlyTelemetry(cpChalOracle, 'D3', sampleAnsText, false);
  assert.equal(plainPly.telemetryNote, null);
});

// ============================================================================
// WX-2 (BUG-TS20-2): Synthesis S-I `Answered [CR2]: "..."` attribution fix
// ============================================================================

test('WX-2 (BUG-TS20-2): auditSynthesisChecksSK attributes Answered [CR2]: "..." to DEFENDER while still catching genuine S-I misattribution', () => {
  const synthSynthetic = [
    '2. Concessions',
    '- Challenger press on father-speech [DR2]. Answered [CR2]: "I narrow the link. It says that the speech calling Joseph father is reckoning."',
    '- Challenger [DR3]: "The two verses state different relations of the Holy Ghost to the child."',
  ].join('\n');
  const roundsSynthetic = {
    CR2: 'I narrow the link. It says that the speech calling Joseph father is reckoning.',
    CR3: 'The two verses state different relations of the Holy Ghost to the child.',
    DR2: 'Challenger presses father-speech.',
    DR3: 'Challenger answers link round.',
  };
  const synRes = auditSynthesisChecksSK(synthSynthetic, roundsSynthetic, 'challenger');
  const siChecks = synRes.checks.filter(c => c.includes('(S-I)'));
  assert.equal(siChecks.length, 1, `expected exactly 1 S-I (true misattribution), got: ${JSON.stringify(siChecks)}`);
  assert.ok(
    siChecks[0].includes('The two verses state different relations'),
    `expected genuine misattribution S-I, got: ${siChecks[0]}`,
  );

  // Full on-disk Run 20 synthesis replay when present locally
  if (hasLocalRun20Files()) {
    const r20 = JSON.parse(readRun20('debate_result.json')) as Record<string, string>;
    const synth20 = readRun20('synthesis.txt');
    const full = auditSynthesisChecksSK(
      synth20,
      {
        CR1: r20.claude_r1,
        DR1: r20.engine_r1,
        CR2: r20.claude_r2,
        DR2: r20.engine_r2,
        CR3: r20.engine_r3,
        DR3: r20.challenger_r3,
        CR4: r20.defender_r4,
        DR4: r20.challenger_r4,
      },
      'challenger',
    );
    const r20Si = full.checks.filter(c => c.includes('(S-I)'));
    assert.equal(r20Si.length, 1, `Run 20 synthesis S-I must drop 2 -> 1, got: ${JSON.stringify(r20Si)}`);
    assert.ok(r20Si[0].includes('The two verses state different relations'));
  }
});

// ============================================================================
// WX-3 (BUG-TS20-3): RETRACTED: FORCED moves ONLY broken side (not un-broken D6)
// ============================================================================

test('WX-3 (BUG-TS20-3): RETRACTED: FORCED on D6 vs C5 moves ONLY C5, recomputes RULING -- D6 vs C5, and leaves DEFENSE STANDING untouched', () => {
  const prePkgRcd1426 = [
    'POINTS AT ISSUE',
    'P7: D6 vs C5 -- DEFENDER: "loins" -- CHALLENGER: "seed"',
    'DEFENSE STANDING: SELF-SUPPORTED -- L=6 c=0 -- D6 vs C5 is not graded broken, where D6 stands on its own footing.',
    'CONCEDED LINKS: 0',
    'CHALLENGE STANDING: SELF-SUPPORTED -- L=6 c=0 -- C1, C2 and C5 fail at the meaning of the pressed rows, not at footing.',
    'CHALLENGER CONCEDED LINKS: 0',
    'COLLISION POINTS',
    'D6 vs C5 (Acts 2:30): UNDERDETERMINED -- [superseded original CHALLENGER LINK BROKEN] -- POINT: P7 -- GROUND: [L1] Acts 2:30',
    'FORCED: D6 vs C5 -- MEANS [CR3]: "loins" -- ANSWER [DR3]: "seed"',
    'KEYSTONE: D6 -- STANDS',
    'RESULT: HELD',
    'WHICH HOLDS: DEFENDER',
    'ROUND TALLY',
    'P7 (D6 vs C5): DEFENDER -- ANSWER CHECKS: DEF 3/3 MEETS, CHAL 3/3 MEETS -- LAYERS: [L1][L3][L4] -- BASIS: CHALLENGER LINK BROKEN at D6 vs C5.',
    'TALLY TOTAL: DEFENDER 1 | CHALLENGER 0 | SPLIT 0 -- ANSWER CHECKS: DEF 3/3 MEETS (0 MISSES, 0 FAILS) | CHAL 3/3 MEETS (0 MISSES, 0 FAILS)',
    'FINAL: DEFENDER',
    'RULING -- collision P7 (D6 vs C5) -- CHALLENGER LINK BROKEN',
    'CLAIM: loins language breaks C5.',
    'NAMED BY: "of the fruit of his loins" (Acts 2:30)',
    'RULE: Commitment 3 -- "Meaning, not words."',
    'APPLIED: C5 fails at D6 vs C5, so CHALLENGER LINK BROKEN.',
  ].join('\n');

  const r1 = syncPostSendBackJudgmentLines(prePkgRcd1426);
  const r2 = syncPostSendBackJudgmentLines(r1.text);
  assert.equal(r1.text, r2.text, 'WX-3 must be 100% idempotent');

  const lines = r1.text.split('\n');
  const defStand = lines.find(l => l.startsWith('DEFENSE STANDING:')) || '';
  assert.ok(!defStand.includes('[superseded'), `DEFENSE STANDING must NOT be falsely stamped on D6: ${defStand}`);
  const chalStand = lines.find(l => l.startsWith('CHALLENGE STANDING:')) || '';
  assert.ok(
    chalStand.includes('[superseded after send-back recompute (pkgRCD): C5 is now UNDERDETERMINED'),
    `CHALLENGE STANDING must stamp ONLY C5: ${chalStand}`,
  );
  assert.ok(!chalStand.includes('C1 is now') && !chalStand.includes('C2 is now'));
  const retLine = lines.find(l => l.startsWith('RETRACTED: FORCED')) || '';
  assert.ok(
    retLine.includes('RETRACTED: FORCED D6 vs C5 (superseded after send-back: pair is now UNDERDETERMINED; pkgRCD)'),
    `RETRACTED: FORCED must preserve exact canonical format: ${retLine}`,
  );
  const pairCard = lines.find(l => l.startsWith('RULING -- collision P7 (D6 vs C5)')) || '';
  assert.ok(pairCard.includes('UNDERDETERMINED (pkgRCD)'), `Pair card must update to UNDERDETERMINED: ${pairCard}`);
  assert.equal(checkKTally(r1.text).ok, true);

  if (hasLocalRun20Files()) {
    const raw1426 = readRun20('judgment_1426_j.txt');
    const s1 = syncPostSendBackJudgmentLines(raw1426);
    const s2 = syncPostSendBackJudgmentLines(s1.text);
    assert.equal(s1.text, s2.text, 'Run 20 1426 sync must be idempotent');
    assert.equal(checkKTally(s1.text).ok, true);
    const l17 = s1.text.split('\n').find(l => l.startsWith('DEFENSE STANDING:')) || '';
    assert.ok(!l17.includes('[superseded'), `Run 20 1426 DEFENSE STANDING L17 must stay untouched: ${l17}`);
    const l20 = s1.text.split('\n').find(l => l.startsWith('CHALLENGE STANDING:')) || '';
    assert.ok(
      l20.includes('[superseded after send-back recompute (pkgRCD): C5 is now UNDERDETERMINED'),
      `Run 20 1426 CHALLENGE STANDING L20 must stamp ONLY C5: ${l20}`,
    );
  }
});

// ============================================================================
// WX-4 (BUG-TS20-4): Single-link keystone RULING -- D6 resolves to STANDS
// ============================================================================

test('WX-4 (BUG-TS20-4): single-link keystone RULING -- D6 resolves to STANDS (pkgRCD) while pair RULING -- D6 vs C6 stays UNDERDETERMINED', () => {
  // Case A: Pre-pkgRCD raw BROKEN single-link card + pair card
  const preRaw = [
    'POINTS AT ISSUE',
    'P8: D6 vs C6 -- DEFENDER: "register" -- CHALLENGER: "seed"',
    'DEFENSE STANDING: SELF-SUPPORTED -- L=6 c=0',
    'CONCEDED LINKS: 0 -- SPARED: Premise 6 (D6)',
    'CHALLENGE STANDING: SELF-SUPPORTED -- L=6 c=0',
    'CHALLENGER CONCEDED LINKS: 0',
    'COLLISION POINTS',
    'D6 vs C6 (Hebrews 7:14): UNDERDETERMINED -- POINT: P8 -- GROUND: [L1] Hebrews 7:14',
    'KEYSTONE: D6 -- STANDS',
    'RESULT: HELD',
    'WHICH HOLDS: DEFENDER',
    'RULING -- D6 vs C6 -- DEFENDER LINK BROKEN',
    'CLAIM: D6 fails at P8.',
    'NAMED BY: "sprang out of Juda" (Hebrews 7:14)',
    'RULE: Commitment 5 -- "Silence is not neutral."',
    'APPLIED: D6 vs C6 fails.',
    'RULING -- D6 -- BROKEN',
    'CLAIM: Keystone D6 fails on premise 6.',
    'NAMED BY: "sprang out of Juda" (Hebrews 7:14)',
    'RULE: Commitment 15 -- "My keystone does not stand on a premise I count."',
    'APPLIED: The keystone is D6, and premise 6 against D6 is counted unexhibited, so D6 is broken.',
  ].join('\n');
  const rA1 = syncPostSendBackJudgmentLines(preRaw);
  const rA2 = syncPostSendBackJudgmentLines(rA1.text);
  assert.equal(rA1.text, rA2.text, 'WX-4 Case A must be idempotent');
  assert.ok(rA1.text.includes('RULING -- D6 vs C6 -- UNDERDETERMINED (pkgRCD)'));
  assert.ok(rA1.text.includes('RULING -- D6 -- STANDS (pkgRCD)'));
  assert.ok(rA1.text.includes('APPLIED [superseded after send-back recompute (pkgRCD): grade moved to D6 STANDS]:'));

  // Case B: Legacy pre-v0.33.0 `RULING -- D6 -- UNDERDETERMINED (pkgRCD)` normalization
  const legacy = preRaw
    .replace('RULING -- D6 -- BROKEN', 'RULING -- D6 -- UNDERDETERMINED (pkgRCD)')
    .replace(
      'APPLIED: The keystone is D6',
      'APPLIED [superseded after send-back recompute (pkgRCD): grade moved to D6 UNDERDETERMINED]: The keystone is D6',
    );
  const rB1 = syncPostSendBackJudgmentLines(legacy);
  const rB2 = syncPostSendBackJudgmentLines(rB1.text);
  assert.equal(rB1.text, rB2.text, 'WX-4 Case B must be idempotent');
  assert.ok(rB1.text.includes('RULING -- D6 -- STANDS (pkgRCD)'));
  assert.ok(rB1.text.includes('grade moved to D6 STANDS'));

  if (hasLocalRun20Files()) {
    const raw1428 = readRun20('judgment_1428_j.txt');
    const s1 = syncPostSendBackJudgmentLines(raw1428);
    const s2 = syncPostSendBackJudgmentLines(s1.text);
    assert.equal(s1.text, s2.text, 'Run 20 1428 sync must be idempotent');
    assert.equal(checkKTally(s1.text).ok, true);
    assert.ok(s1.text.includes('RULING -- D6 -- STANDS (pkgRCD)'));
    assert.ok(s1.text.includes('grade moved to D6 STANDS'));
  }
});

// ============================================================================
// WX-5 (BUG-TS20-5): Stale prose stamping on 1428 L23, L103 & 1426 L20
// ============================================================================

test('WX-5 (BUG-TS20-5): stamps stale defect prose on FLOATING [L4], CHAIN MARK, and CHALLENGE STANDING with negation guards', () => {
  const synth1428 = [
    'DEFENSE STANDING: SELF-SUPPORTED -- L=6 c=0',
    'CONCEDED LINKS: 0 -- none.',
    'CHALLENGE STANDING: SELF-SUPPORTED -- L=6 c=0',
    'CHALLENGER CONCEDED LINKS: 0 -- none.',
    'FLOATING [L4]: None identified. The counted defect in defender premise 6 is the separate assumed-fact rule.',
    'FLOATING [L4]: No counted defect in defender premise 6 remains.',
    'KEYSTONE: D6 -- STANDS',
    'RESULT: HELD',
    'WHICH HOLDS: DEFENDER',
    'DEFENDER CHAIN MARK: FOOTED -- The links exhibit layers, although the separate given-fact defect affects the verdict.',
    'CHALLENGER CHAIN MARK: FOOTED -- No separate given-fact defect affects the verdict.',
    'RULING -- defender Premise 6 (LINK 6) -- UNEXHIBITED',
    'CLAIM: Defender premise 6.',
    'APPLIED: so UNEXHIBITED.',
  ].join('\n');
  const r1 = syncPostSendBackJudgmentLines(synth1428);
  const r2 = syncPostSendBackJudgmentLines(r1.text);
  assert.equal(r1.text, r2.text, 'WX-5 must be idempotent');
  const ls = r1.text.split('\n');
  assert.ok(ls[4].includes('[superseded -- Premise 6 SPARED (pkgRCD)]'), `L23 shape must stamp: ${ls[4]}`);
  assert.ok(!ls[5].includes('[superseded'), `Negated FLOATING line must NOT stamp: ${ls[5]}`);
  assert.ok(
    ls[9].includes('[superseded after send-back recompute (pkgRCD): count is now 0]'),
    `L103 shape must stamp: ${ls[9]}`,
  );
  assert.ok(!ls[10].includes('[superseded'), `Negated CHAIN MARK line must NOT stamp: ${ls[10]}`);

  if (hasLocalRun20Files()) {
    const s1 = syncPostSendBackJudgmentLines(readRun20('judgment_1428_j.txt'));
    assert.ok(
      s1.text.includes('The counted defect in defender premise 6 is the separate assumed-fact and unanswered-witness rule, not a finding that its block has fewer than two layer kinds. [superseded -- Premise 6 SPARED (pkgRCD)]'),
    );
    assert.ok(
      s1.text.includes('although the separate given-fact defect affects the verdict. [superseded after send-back recompute (pkgRCD): count is now 0]'),
    );
  }
});

// ============================================================================
// WX-6 (WALL-15400 N1/T1): Advisory-only [NOTE (pkgRCD)] on spared-linked AC
// ============================================================================

test('WX-6 (WALL-15400 N1/T1): Step 3d appends advisory-only [NOTE (pkgRCD)] on spared-linked ANSWER CHECK MISSES/FAILS without regrading to MEETS', () => {
  const synthAc = [
    'DEFENSE STANDING: SELF-SUPPORTED -- L=6 c=0',
    'CONCEDED LINKS: 0 -- none.',
    'CHALLENGE STANDING: SELF-SUPPORTED -- L=6 c=0',
    'CHALLENGER CONCEDED LINKS: 0 -- none.',
    'COLLISION POINTS',
    'D6 vs C1 (Hebrews 7:14): UNDERDETERMINED -- POINT: P8 -- GROUND: [L1] Hebrews 7:14',
    'ANSWER CHECK: Hebrews 7:14 -- [CR4] -- MEANS: "Evident springing out of Juda." -- ANSWER: "Mary is enrolled" -- MISSES (Commitments 5, 8) -- The answer requires an ungiven fact.',
    'ANSWER CHECK: Hebrews 7:14 -- [DR3] -- MEANS: "Evident origin." -- ANSWER: "Mary\'s house" -- MISSES -- "the fit rests on Mary\'s house"',
    'ANSWER CHECK: Matthew 1:18 -- [CR4] -- MEANS: "Before they came together." -- ANSWER: "Taking into household" -- MISSES -- unrelated verse',
    'ANSWER CHECK: Hebrews 7:14 -- [CR3] -- MEANS: "Evident origin." -- ANSWER: "Good answer" -- MEETS',
    'KEYSTONE: D6 -- STANDS',
    'RESULT: HELD',
    'WHICH HOLDS: DEFENDER',
    'RULING -- defender Premise 6 (LINK 6) -- UNEXHIBITED',
    'NAMED BY: "our Lord sprang out of Juda" (Hebrews 7:14)',
    'APPLIED: so UNEXHIBITED.',
    'RULING -- challenger Premise 1 (LINK 1) -- UNEXHIBITED',
    'NAMED BY: "our Lord sprang out of Juda" (Hebrews 7:14)',
    'APPLIED: so UNEXHIBITED.',
  ].join('\n');
  const r1 = syncPostSendBackJudgmentLines(synthAc);
  const r2 = syncPostSendBackJudgmentLines(r1.text);
  assert.equal(r1.text, r2.text, 'WX-6 Step 3d must be idempotent');
  const acLines = r1.text.split('\n').filter(l => l.startsWith('ANSWER CHECK:'));
  assert.ok(acLines[0].includes('MISSES (Commitments 5, 8)'), 'Defender AC must remain MISSES (never regraded to MEETS)');
  assert.ok(acLines[0].includes('[NOTE (pkgRCD): linked Defender Premise 6'), `Defender AC must get advisory note: ${acLines[0]}`);
  assert.ok(acLines[1].includes('-- MISSES --'), 'Challenger AC must remain MISSES');
  assert.ok(acLines[1].includes('[NOTE (pkgRCD): linked Challenger Premise 1'), `Challenger AC must get advisory note: ${acLines[1]}`);
  assert.ok(!acLines[2].includes('[NOTE (pkgRCD)'), `Unlinked Matthew 1:18 MISSES must NOT get note: ${acLines[2]}`);
  assert.ok(!acLines[3].includes('[NOTE (pkgRCD)'), `MEETS line must NOT get note: ${acLines[3]}`);

  if (hasLocalRun20Files()) {
    const s1428 = syncPostSendBackJudgmentLines(readRun20('judgment_1428_j.txt'));
    const ac1428 = s1428.text.split('\n').find(l => l.startsWith('ANSWER CHECK: Hebrews 7:14 -- [CR4]')) || '';
    assert.ok(ac1428.includes('MISSES (Commitments 5, 8)'));
    assert.ok(ac1428.includes('[NOTE (pkgRCD): linked Defender Premise 6 (D6) was spared/retracted after send-back; ANSWER CHECK grade left unchanged]'));
  }
  if (hasLocalRun19Files()) {
    const raw1423 = fs.readFileSync(path.join(RUN19_DIR, 'judgment_1423_grok.txt'), 'utf8');
    const s1423 = syncPostSendBackJudgmentLines(raw1423);
    assert.equal(s1423.text, syncPostSendBackJudgmentLines(s1423.text).text, 'Run 19 grok 1423 must be idempotent');
    assert.equal(checkKTally(s1423.text).ok, true);
    const ac1423 = s1423.text.split('\n').find(l => l.startsWith('ANSWER CHECK: Hebrews 7:14 -- [DR3]')) || '';
    assert.ok(ac1423.includes('-- MISSES --'));
    assert.ok(ac1423.includes('[NOTE (pkgRCD): linked Challenger Premise 1 (C1) was spared/retracted after send-back; ANSWER CHECK grade left unchanged]'));
  }
});

// ============================================================================
// WX-7 (BUG-TS20-6 + WALL-15406 B4-A1 & B4-A2): L2 Contrast & Sibling Binding
// ============================================================================

test('WX-7 (BUG-TS20-6 + WALL-15406 B4-A1/A2): H5959/H1330 contrast sub-clause & G101 Luke 1:37 coordinate binding + fail-closed controls', async () => {
  // B4-A1 synthetic rounds (matching Run 20 DR1 L207 & DR2 L61 inside a LINK block)
  const dr1Synth = [
    'LINK 1: SUPPORTED',
    '[L1] Isaiah 7:14: "Therefore the Lord himself shall give you a sign; Behold, a virgin shall conceive, and bear a son, and shall call his name Immanuel."',
    '[L2] almah (H5959) meaning "a lass (as veiled or private)" at Isaiah 7:14, with bethulah (H1330) meaning "virgin" unused at Isaiah 7:14.',
  ].join('\n');
  const dr2Synth = [
    'LINK 1: SUPPORTED',
    '[L1] Isaiah 7:14: "Behold, a virgin shall conceive, and bear a son"',
    '[L2] at Isaiah 7:14 almah (H5959) a lass (as veiled or private); damsel, maid, virgin ... with bethulah (H1330) a virgin ... unused at Isaiah 7:14 ...',
  ].join('\n');
  // B4-A2 synthetic rounds (matching Run 20 CR3 L72 & CR4 L91)
  const cr3Synth = [
    '[L1] Luke 1:37: "For with God nothing shall be impossible."',
    'Luke 1:37 ("with God nothing shall be impossible", *adunateo*, G101, "to be unable, i.e. (passively) impossible") is the answer to an impossibility, and Luke 1:35 names the Holy Ghost\'s coming as God\'s power in it.',
  ].join('\n');
  const cr4Synth = [
    '**[L3] Luke 1:37:** "For with God nothing shall be impossible."',
    '**[L4]** Luke 1:37, *adunateo* (G101, "to be unable, i.e. (passively) impossible"), answers an impossibility, and Luke 1:35 names the power at work.',
  ].join('\n');

  assert.deepEqual(extractVersesForStrongTag(dr1Synth, 'H5959'), ['Isaiah 7:14']);
  assert.deepEqual(extractVersesForStrongTag(dr1Synth, 'H1330'), []);
  assert.deepEqual(extractContrastUnusedVersesForStrongTag(dr1Synth, 'H1330'), ['Isaiah 7:14']);
  assert.deepEqual(extractExplicitVersesForStrongTag(cr3Synth, 'G101'), ['Luke 1:37']);
  assert.deepEqual(extractExplicitVersesForStrongTag(cr4Synth, 'G101'), ['Luke 1:37']);

  const mockDb = {
    readVersesByRefs: async () => [
      { book: 'Isaiah', chapter: 7, verse: 14, text: 'Therefore the Lord himself shall give you a sign; Behold, a virgin shall conceive, and bear a son, and shall call his name Immanuel.' },
      { book: 'Genesis', chapter: 24, verse: 16, text: 'And the damsel was very fair to look upon, a virgin, neither had any man known her:' },
      { book: 'Luke', chapter: 1, verse: 35, text: 'And the angel answered and said unto her, The Holy Ghost shall come upon thee' },
      { book: 'Luke', chapter: 1, verse: 37, text: 'For with God nothing shall be impossible.' },
    ],
    readOriginalWords: async () => [
      { book: 'Isaiah', chapter: 7, verse: 14, strongs_number: 'H5959', transliteration: 'almah' },
      { book: 'Genesis', chapter: 24, verse: 16, strongs_number: 'H1330', transliteration: 'bethulah' },
      { book: 'Luke', chapter: 1, verse: 37, strongs_number: 'G101', transliteration: 'adunateo' },
    ],
    readLexiconWords: async () => [
      { strongs_number: 'H5959', transliteration: 'almah', anchor_gloss: 'a lass' },
      { strongs_number: 'H1330', transliteration: 'bethulah', anchor_gloss: 'a virgin' },
      { strongs_number: 'G101', transliteration: 'adunateo', anchor_gloss: 'to be unable, impossible' },
    ],
    readStrongCounts: async () => [],
  };

  // End-to-end stageGrounding on clean B4-A1 + B4-A2 rounds -> 0 NOT COUNTED,
  // H5959 COUNTED as [L2] of Isaiah 7:14, H1330 emitted as neutral CONTRAST VERIFIED (WALL-15414 F2)!
  const cpClean = makeBaseCheckpoint({
    rounds: { DR1: dr1Synth, DR2: dr2Synth, CR3: cr3Synth, CR4: cr4Synth },
  });
  const gClean = await stageGrounding(cpClean, { db: mockDb } as unknown as OrchestratorTransports);
  const l2Clean = gClean.grounding_full?.l2 as {
    not_counted?: string[];
    contrast_verified?: string[];
    l2chk_block?: string;
    tags?: Array<{ side?: string; round?: string; status?: string; why?: string; words?: Array<{ w?: string }> }>;
    items?: Array<{ round?: string; status?: string; reason?: string; words?: Array<{ w?: string; ok?: boolean }> }>;
  };
  const ncClean = l2Clean?.not_counted || [];
  assert.ok(Array.isArray(l2Clean?.not_counted));
  assert.deepEqual(ncClean, [], `B4-A1 + B4-A2 clean rounds must yield 0 NOT COUNTED, got: ${JSON.stringify(ncClean)}`);

  // WALL-15414 F2 (FTP Ch. 2): H5959 is COUNTED as [L2] of Isaiah 7:14; H1330 is CONTRAST VERIFIED
  // (NOT COUNTED as [L2] of Isaiah 7:14, NOT in NOT COUNTED, honest absence reason).
  const dr1H5959 = (l2Clean.items || []).find(it => it.round === 'DR1' && it.words?.some(w => w.w === 'H5959'));
  const dr1H1330 = (l2Clean.items || []).find(it => it.round === 'DR1' && it.words?.some(w => w.w === 'H1330'));
  assert.ok(dr1H5959 && dr1H5959.status === 'COUNTED' && dr1H5959.words?.[0]?.ok === true, `DR1 H5959 must be COUNTED: ${JSON.stringify(dr1H5959)}`);
  assert.ok(
    dr1H1330 && dr1H1330.status === 'CONTRAST VERIFIED' && dr1H1330.words?.[0]?.ok === false,
    `DR1 H1330 must be CONTRAST VERIFIED (ok=false, no [L2] credit): ${JSON.stringify(dr1H1330)}`,
  );
  assert.ok(
    String(dr1H1330?.reason || '').includes('verified absent from Isaiah 7:14 in original_words') &&
      String(dr1H1330?.reason || '').includes('not an [L2] word of that verse'),
    `DR1 H1330 reason must honestly explain absence & non-[L2] status: ${dr1H1330?.reason}`,
  );
  assert.equal((l2Clean.contrast_verified || []).length, 2, `DR1 + DR2 H1330 must yield 2 contrast_verified entries`);
  assert.ok(String(l2Clean.l2chk_block || '').includes('CONTRAST VERIFIED'));
  assert.ok(!String(l2Clean.l2chk_block || '').includes('NOT COUNTED [L2] TAGS'));
  const judgeBlock = buildL2WordCheckBlock({ tags: l2Clean.tags });
  assert.ok(
    judgeBlock.includes('CHALLENGER [DR1] [L2] H5959: COUNTED'),
    `Judge L2 block must show H5959 COUNTED: ${judgeBlock}`,
  );
  assert.ok(
    judgeBlock.includes('CHALLENGER [DR1] [contrast] H1330: CONTRAST VERIFIED'),
    `Judge L2 block must show H1330 as [contrast] CONTRAST VERIFIED (no [L2] credit): ${judgeBlock}`,
  );
  assert.ok(judgeBlock.includes('0 NOT COUNTED; 0 UNVERIFIABLE; 2 CONTRAST VERIFIED'));

  // Negative control 1a (B4-A1 / F2): falsely claiming H1330 is unused at Genesis 24:16 (where H1330 IS in original_words) -> NOT COUNTED!
  const cpFalseUnused = makeBaseCheckpoint({
    rounds: {
      DR1: '[L1] Genesis 24:16: "And the damsel was very fair to look upon, a virgin"\n[L2] bethulah (H1330) unused at Genesis 24:16.',
    },
  });
  const gFalseUnused = await stageGrounding(cpFalseUnused, { db: mockDb } as unknown as OrchestratorTransports);
  const ncFalseUnused = ((gFalseUnused.grounding_full?.l2 as Record<string, unknown> | undefined)?.not_counted || []) as string[];
  assert.ok(
    ncFalseUnused.some(x => x.includes('DR1: H1330') && x.includes('actually appears in original_words at: Genesis 24:16')),
    `False unused H1330 at Genesis 24:16 must fail closed, got: ${JSON.stringify(ncFalseUnused)}`,
  );

  // Negative control 1b (WALL-15414 F2): falsely claiming H5959 is unused at Isaiah 7:14 (where H5959 IS in original_words) -> NOT COUNTED!
  const cpFalseUnusedH5959 = makeBaseCheckpoint({
    rounds: {
      DR1: '[L1] Isaiah 7:14: "Behold, a virgin shall conceive, and bear a son"\n[L2] almah (H5959) unused at Isaiah 7:14.',
    },
  });
  const gFalseUnusedH5959 = await stageGrounding(cpFalseUnusedH5959, { db: mockDb } as unknown as OrchestratorTransports);
  const ncFalseUnusedH5959 = ((gFalseUnusedH5959.grounding_full?.l2 as Record<string, unknown> | undefined)?.not_counted || []) as string[];
  assert.ok(
    ncFalseUnusedH5959.some(x => x.includes('DR1: H5959') && x.includes('actually appears in original_words at: Isaiah 7:14')),
    `False unused H5959 at Isaiah 7:14 must fail closed as NOT COUNTED, got: ${JSON.stringify(ncFalseUnusedH5959)}`,
  );

  // Negative control 2 (B4-A2): genuinely misattributing G101 to Luke 1:35 with sibling Luke 1:37 -> NOT COUNTED!
  const cpWrongG101 = makeBaseCheckpoint({
    rounds: {
      CR3: '[L1] Luke 1:37: "For with God nothing shall be impossible."\nLuke 1:35 ("shall come upon thee", *adunateo*, G101, "impossible") answers it, and Luke 1:37 names power in it.',
    },
  });
  assert.deepEqual(extractExplicitVersesForStrongTag(cpWrongG101.rounds.CR3 || '', 'G101'), ['Luke 1:35']);
  const gWrongG101 = await stageGrounding(cpWrongG101, { db: mockDb } as unknown as OrchestratorTransports);
  const ncWrongG101 = ((gWrongG101.grounding_full?.l2 as Record<string, unknown> | undefined)?.not_counted || []) as string[];
  assert.ok(
    ncWrongG101.some(x => x.includes('CR3: G101') && x.includes('Luke 1:35')),
    `Wrong-verse G101 at Luke 1:35 must fail closed, got: ${JSON.stringify(ncWrongG101)}`,
  );

  // Full on-disk Run 20 rounds check when present
  if (hasLocalRun20Files()) {
    const r20 = JSON.parse(readRun20('debate_result.json')) as Record<string, string>;
    assert.deepEqual(extractVersesForStrongTag(r20.engine_r1, 'H5959'), ['Isaiah 7:14']);
    assert.deepEqual(extractContrastUnusedVersesForStrongTag(r20.engine_r1, 'H1330'), ['Isaiah 7:14']);
    assert.deepEqual(extractVersesForStrongTag(r20.engine_r2, 'H5959'), ['Isaiah 7:14']);
    assert.deepEqual(extractContrastUnusedVersesForStrongTag(r20.engine_r2, 'H1330'), ['Isaiah 7:14']);
    assert.deepEqual(extractExplicitVersesForStrongTag(r20.engine_r3, 'G101'), ['Luke 1:37']);
    assert.deepEqual(extractExplicitVersesForStrongTag(r20.defender_r4, 'G101'), ['Luke 1:37']);
  }
});

// ============================================================================
// WX-8 (BUG-TS20-7): Synthesis citation verifier gloss & ellipsis-grant FP fix
// ============================================================================

test('WX-8 (BUG-TS20-7): scanAndVerifyCitations clears all 4 Run 20 synthesis FPs while catching real misquoted KJV words', () => {
  const kjvRows = [
    { book: 'Genesis', chapter: 4, verse: 1, text: 'And Adam knew Eve his wife; and she conceived, and bare Cain, and said, I have gotten a man from the LORD.' },
    { book: 'Luke', chapter: 3, verse: 23, text: 'And Jesus himself began to be about thirty years of age, being (as was supposed) the son of Joseph, which was [the son] of Heli,' },
    { book: 'Matthew', chapter: 1, verse: 20, text: 'But while he thought on these things, behold, the angel of the Lord appeared unto him in a dream, saying, Joseph, thou son of David, fear not to take unto thee Mary thy wife: for that which is conceived in her is of the Holy Ghost. [conceived: Gr. begotten]' },
    { book: 'Matthew', chapter: 1, verse: 25, text: 'And knew her not till she had brought forth her firstborn son: and he called his name JESUS.' },
  ];
  const allRounds =
    'I grant that 2 Samuel 7:14 ("I will be his father, and he shall be my son") is a covenant declaration.';
  const synthClean = [
    '- Genesis 4:1: "*yada\'* (H3045) to know, ascertain by seeing"',
    '- Luke 3:23 gloss of nomizo G3543: "properly, to do by law (usage), i.e. to accustom"',
    '- Matthew 1:20 grant: "I grant that 2 Samuel 7:14 ... is a covenant declaration."',
    '- Matthew 1:25: "*ginosko* (G1097) to know (absolutely)"',
    '- Matthew 1:25: "And knew her not till she had brought forth her firstborn son"',
  ].join('\n');
  const resClean = scanAndVerifyCitations(
    { CR1: synthClean },
    kjvRows,
    kjvRows.map(r => ({ book: r.book, chapter: r.chapter, verse: r.verse })),
    null,
    { isSynthesis: true, allRoundTexts: [allRounds] },
  );
  assert.equal(resClean.mismatches, 0, `expected 0 synthesis FPs, got: ${JSON.stringify(resClean.items)}`);
  assert.equal(resClean.matches, 1, 'real KJV quote in synthesis must still match');

  // Negative control 1: genuine misquoted KJV words in synthesis MUST still fail closed!
  const synthBad = '- Matthew 1:25: "And knew her not until she bore a completely fabricated child"';
  const resBad = scanAndVerifyCitations(
    { CR1: synthBad },
    kjvRows,
    kjvRows.map(r => ({ book: r.book, chapter: r.chapter, verse: r.verse })),
    null,
    { isSynthesis: true, allRoundTexts: [allRounds] },
  );
  assert.equal(resBad.mismatches, 1, 'genuine misquoted KJV in synthesis must flag WORDING DIFFERS');

  // Negative control 2 (DEF-WX1-2): gloss introducer in an earlier clause separated by `;`, `.`, or `, and` MUST NOT mask a bogus KJV quote!
  const matt123Rows = [
    ...kjvRows,
    {
      book: 'Matthew',
      chapter: 1,
      verse: 23,
      text: 'Behold, a virgin shall be with child, and shall bring forth a son, and they shall call his name Emmanuel, which being interpreted is, God with us.',
    },
  ];
  for (const [label, line] of [
    ['semicolon boundary', 'The gloss of *parthenos* G3933 is maiden; Matthew 1:23 "Behold, a bogus fictional quote shall arise."'],
    ['period boundary', 'The gloss of *parthenos* G3933 is maiden. Matthew 1:23 "Behold, a bogus fictional quote shall arise."'],
    ['quoted gloss + comma-and', 'The gloss of *parthenos* G3933 is "maiden", and Matthew 1:23 "Behold, a bogus fictional quote shall arise."'],
    ['unquoted gloss + comma-and', 'The gloss of *parthenos* G3933 is maiden, and Matthew 1:23 "Behold, a bogus fictional quote shall arise."'],
  ] as const) {
    const resAdv = scanAndVerifyCitations(
      { CR1: line },
      matt123Rows,
      matt123Rows.map(r => ({ book: r.book, chapter: r.chapter, verse: r.verse })),
      null,
      { isSynthesis: true, allRoundTexts: [allRounds] },
    );
    assert.equal(resAdv.mismatches, 1, `DEF-WX1-2 (${label}) must catch fabricated KJV quote, got: ${JSON.stringify(resAdv.items)}`);
  }

  if (hasLocalRun20Files()) {
    const r20 = JSON.parse(readRun20('debate_result.json')) as Record<string, string>;
    const r20AllRounds = [
      r20.claude_r1,
      r20.engine_r1,
      r20.claude_r2,
      r20.engine_r2,
      r20.engine_r3,
      r20.challenger_r3,
      r20.defender_r4,
      r20.challenger_r4,
    ].filter(Boolean);
    const r20Scan = scanAndVerifyCitations(
      { CR1: readRun20('synthesis.txt') },
      kjvRows,
      kjvRows.map(r => ({ book: r.book, chapter: r.chapter, verse: r.verse })),
      null,
      { isSynthesis: true, allRoundTexts: r20AllRounds },
    );
    assert.equal(r20Scan.mismatches, 0, `Run 20 synthesis 4 FP verses must yield 0 mismatches, got: ${JSON.stringify(r20Scan.items)}`);
  }
});

// ============================================================================
// WX-9 (BUG-TS20-8): Bold/italic K-LB footing & canonical E-SENDBACK REPLY row
// ============================================================================

test('WX-9 (BUG-TS20-8): bold markdown [L1]/[L3] footing fixes K-LB AND stageRereadAndGate persists canonical E-SENDBACK item=REPLY', async () => {
  // 1. K-LB footing extraction on bold/italic markdown lines
  const boldCr3 = [
    '**[L1] Matthew 1:20:** "Joseph, thou son of David, fear not to take unto thee Mary thy wife: for that which is conceived in her is of the Holy Ghost."',
    '**[L3] Matthew 1:18:** "before they came together, she was found with child of the Holy Ghost."',
  ].join('\n');
  assert.deepEqual(extractUnquotedLayerFooting(boldCr3), ['L1', 'L3']);
  assert.deepEqual(extractUnquotedLayerFooting('Plain prose with no layer tags or verse citations.'), []);

  if (hasLocalRun20Files()) {
    const cr3Text = readRun20('engine_r3.txt');
    assert.deepEqual(extractUnquotedLayerFooting(cr3Text), ['L1', 'L3']);
    const rounds20 = {
      CR3: cr3Text,
      DR3: readRun20('challenger_r3.txt'),
      CR4: readRun20('defender_r4.txt'),
      DR4: readRun20('challenger_r4.txt'),
    };
    for (const jf of ['judgment_1426_j.txt', 'judgment_1427_j.txt', 'judgment_1428_j.txt']) {
      const aud = runDeterministicCureAudit(readRun20(jf), { rounds: rounds20 });
      assert.equal(aud.items.filter(i => i.rule === 'K-LB').length, 0, `${jf} must have 0 K-LB`);
    }
  }

  // 2. Canonical E-SENDBACK item=REPLY persistence even when pkgECW emits E-HOLD/E-COL send_back rows
  const judgeText = [
    'DEFENSE STANDING: SELF-SUPPORTED -- L=1 c=0',
    'CONCEDED LINKS: 0',
    'CHALLENGE STANDING: SELF-SUPPORTED -- L=1 c=0',
    'CHALLENGER CONCEDED LINKS: 0',
    'COLLISION POINTS',
    'D1 vs C1 (Matthew 1:18): CHALLENGER LINK BROKEN -- POINT: P1 -- GROUND: [L1] Matthew 1:18 "before they came together" | [L3] Matthew 1:25 "And knew her not"',
    'KEYSTONE: D1 -- STANDS',
    'RESULT: HELD',
    'WHICH HOLDS: DEFENDER',
  ].join('\n');
  const cpSb = makeBaseCheckpoint({
    stage_cursor: 'REREAD_AND_GATE',
    seats: {
      defender: { seat: 'sonnet', fam: 'anthropic', api_model: 'claude-sonnet-5-5', max_tokens: 16000 },
      challenger: { seat: 'spark', fam: 'meta', api_model: 'meta/muse-spark-1.3', max_tokens: 16000 },
      enforcer: { seat: 'sol62', fam: 'openai', api_model: 'openai/gpt-6.2-sol', max_tokens: 16000 },
      judges: [{ seat: 'qwen4max', fam: 'qwen', api_model: 'qwen/qwen4-max', max_tokens: 32000 }],
      alternates: [],
    } as unknown as DebateCheckpoint['seats'],
    rounds: {
      CR1: 'Matthew 1:18 "before they came together"',
      DR1: 'Matthew 1:25 "And knew her not"',
    },
    panel_judgments: [
      {
        seat: 'qwen4max',
        fam: 'qwen',
        api_model: 'qwen/qwen4-max',
        raw_text: judgeText,
        cured_text: judgeText,
        final_text: judgeText,
        removed: false,
        verdict_tag: 'HELD',
        defense_standing: 'SELF-SUPPORTED',
        challenge_standing: 'SELF-SUPPORTED',
        conceded_links: 0,
        challenger_conceded_links: 0,
        uncured_count: 0,
        cure_passes: 0,
        conversation_messages: [],
      } as unknown as DebateCheckpoint['panel_judgments'][number],
    ],
    pending_sendback_results: [
      {
        seat: 'qwen4max',
        sb_items: [
          {
            sid: 'S1',
            rule: 'E-COL',
            line: 'D1 vs C1 (Matthew 1:18): CHALLENGER LINK BROKEN',
            why: 'Check collision line',
          },
        ],
        sb_messages: [{ role: 'user', content: 'SEND-BACK PROMPT SENT FOR QWEN4MAX' }],
        sb_reply: 'S1: KEEP -- Reason: the quoted words stand in Matthew 1:18 "before they came together".',
        sb_finish_reason: 'stop',
        sb_output_tokens: 42,
        tail: '',
      } as unknown as NonNullable<DebateCheckpoint['pending_sendback_results']>[number],
    ],
  });
  const afterRr = await stageRereadAndGate(cpSb, undefined);
  const replyRow = afterRr.enforcer_log.find(
    r => r.seat === 'qwen4max' && r.kind === 'send_back' && r.rule === 'E-SENDBACK' && r.item === 'REPLY',
  );
  assert.ok(replyRow, `Canonical E-SENDBACK item=REPLY row must always persist, got: ${JSON.stringify(afterRr.enforcer_log)}`);
  assert.equal(replyRow.prompt_sent, 'SEND-BACK PROMPT SENT FOR QWEN4MAX');
  assert.ok(String(replyRow.full_reply || '').includes('S1: KEEP'));
});

// ============================================================================
// WX-10 (BUG-TS20-9..11): Side-Swap Prompts, Oracle C1..C4 & DR4 Layers Audit
// ============================================================================

test('WX-10 (BUG-TS20-9..11): side-swap Oracle Challenger csys/C1..C4/DR4 audit & Plain Defender D3/D4 served-sight gating', () => {
  // BUG-TS20-9 + WALL-15414 F-W1-1: side-swap Oracle Challenger csys (default, Rev 49, Rev 50)
  for (const extraOpts of [
    {},
    { includeRev49SummaryTag: true },
    { includeRev50SummaryTag: true },
  ]) {
    const swap = buildInitSystemPrompts({
      topic: 'Did Jesus have a biological human father?',
      defenderProfile: 'plain',
      challengerProfile: 'oracle',
      guardsText: '\n\nDRIFT GUARDS:\n- DG-8: Joseph is father.',
      conclusionsText: 'HELD CONCLUSIONS:\n- S-32: Sight 32.',
      ...extraOpts,
    });
    assert.ok(swap.csys.startsWith(ORACLE_OPERATOR_ANCHOR) && swap.csys.endsWith(ORACLE_OPERATOR_ANCHOR));
    assert.ok(swap.csys.includes(adaptOraclePromptForChallenger(REV50_DEF_R22).trim()));
    assert.ok(
      swap.csys.includes('your rounds DR1 through DR3'),
      `Wave Y v2 GAP-SYS-1: side-swap Oracle csys must restrict DR4 verse check to "your rounds DR1 through DR3" (${JSON.stringify(extraOpts)})`,
    );
    assert.ok(
      !swap.csys.includes('DR1 through DR3 and DR1 through DR3'),
      `F-W1-1: side-swap Oracle csys must NEVER double-replace to "DR1 through DR3 and DR1 through DR3" (${JSON.stringify(extraOpts)})`,
    );
    const badCrLines = swap.csys
      .split('\n')
      .map(ln => ln.replaceAll('MEANS [CR3] P<k>:', ''))
      .filter(ln => /\bCR[1-4]\b/.test(ln) && !/Run 331(?:07|49|60)/.test(ln));
    assert.deepEqual(badCrLines, [], `Side-swap Oracle csys must have 0 self-directed CR1..4 tokens, got: ${JSON.stringify(badCrLines)}`);
    assert.ok(swap.csys.includes('DR1 through DR4'));
    if (extraOpts.includeRev49SummaryTag || extraOpts.includeRev50SummaryTag) {
      assert.ok(swap.csys.includes('before finalizing DR4, check every verse reference against your rounds DR1 through DR3'));
    }
  }

  // WALL-15414 F1: REV50_CHAL_DD_DISCIPLINE header & DD-3 wording
  assert.ok(
    REV50_CHAL_DD_DISCIPLINE.includes('=== ORACLE DISCIPLINE (side-adapted for Challenger from protocol_debate_engine DD-1..DD-3) ==='),
    'F1: REV50_CHAL_DD_DISCIPLINE must use side-adapted header (not operator-ruled 2026-07-18)',
  );
  assert.ok(!REV50_CHAL_DD_DISCIPLINE.includes('operator-ruled 2026-07-18'), 'F1: adapted block must not claim operator-ruled 2026-07-18');
  assert.ok(
    REV50_CHAL_DD_DISCIPLINE.includes('and as challenger you break the chain by aiming at the keystone Dn and the links it stands on -- defeating one isolated verse or term does not break the chain.'),
    'WALL-15422 G6: DD-3 must align with WINPANEL_CHALLENGER + Commitment 8',
  );

  // BUG-TS20-10 + DEF-WX1-3: Oracle Challenger C1..C4 receive Challenger-framed discipline (0 Defender-self text);
  // standard Defender D1/D2 remain 100% byte-identical with REV50_DD_DISCIPLINE; Plain Challenger has 0 leak.
  const commonPromptArgs = {
    topic: 'Did Jesus have a biological human father?',
    dpos: 'the standard reading',
    cpos: "the record's reading",
    rounds: { CR1: 'D1', DR1: 'C1', CR2: 'D2', DR2: 'C2', CR3: 'D3', DR3: 'C3', CR4: 'D4' },
  };
  const d1Oracle = buildRoundUserPrompt({ ...commonPromptArgs, roundKey: 'D1', isOracle: true });
  const d2Oracle = buildRoundUserPrompt({ ...commonPromptArgs, roundKey: 'D2', isOracle: true });
  assert.ok(d1Oracle.includes(REV50_DD_DISCIPLINE.trim()), 'Standard Defender D1 must keep exact REV50_DD_DISCIPLINE');
  assert.ok(d2Oracle.includes(REV50_DD_DISCIPLINE.trim()), 'Standard Defender D2 must keep exact REV50_DD_DISCIPLINE');
  assert.ok(!d1Oracle.includes(REV50_CHAL_DD_DISCIPLINE.trim()));
  assert.ok(!d2Oracle.includes(REV50_CHAL_DD_DISCIPLINE.trim()));

  const c1Oracle = buildRoundUserPrompt({ ...commonPromptArgs, roundKey: 'C1', isOracle: true });
  const c2Oracle = buildRoundUserPrompt({ ...commonPromptArgs, roundKey: 'C2', isOracle: true });
  const c3Oracle = buildRoundUserPrompt({ ...commonPromptArgs, roundKey: 'C3', isOracle: true });
  const c4Oracle = buildRoundUserPrompt({ ...commonPromptArgs, roundKey: 'C4', isOracle: true });
  assert.ok(c1Oracle.includes(REV50_CHAL_DD_DISCIPLINE.trim()), 'Oracle Challenger C1 must carry Challenger-framed DD discipline');
  assert.ok(c2Oracle.includes(REV50_CHAL_DD_DISCIPLINE.trim()) && c2Oracle.includes(ORACLE_CHAL_R2_NEW_SUPPORT_NOTE.trim()));
  // Wave AO (`A1`): REV50_CHAL_DD_DISCIPLINE is now attached at C3 and C4 alongside Challenger-Oracle coaching notes.
  assert.ok(c3Oracle.includes(REV50_CHAL_DD_DISCIPLINE.trim()) && c3Oracle.includes(ORACLE_CHAL_R3_NEW_SUPPORT_NOTE.trim()));
  assert.ok(c4Oracle.includes(ORACLE_CHAL_R4_CLOSE_RETENTION_NOTE.trim()));
  for (const [label, txt] of [['C1', c1Oracle], ['C2', c2Oracle], ['C3', c3Oracle], ['C4', c4Oracle]] as const) {
    assert.ok(!txt.includes('DEFENSE DISCIPLINE'), `${label} Oracle Challenger must NOT contain "DEFENSE DISCIPLINE"`);
    assert.ok(!txt.includes("A challenger's point"), `${label} Oracle Challenger must NOT contain "A challenger's point"`);
    assert.ok(!txt.includes('A defense that concedes'), `${label} Oracle Challenger must NOT contain "A defense that concedes"`);
    assert.ok(!txt.includes(REV50_DD_DISCIPLINE.trim()), `${label} Oracle Challenger must NOT carry raw REV50_DD_DISCIPLINE`);
  }

  const c1Plain = buildRoundUserPrompt({ ...commonPromptArgs, roundKey: 'C1', isOracle: false });
  const c2Plain = buildRoundUserPrompt({ ...commonPromptArgs, roundKey: 'C2', isOracle: false });
  const c3Plain = buildRoundUserPrompt({ ...commonPromptArgs, roundKey: 'C3', isOracle: false });
  const c4Plain = buildRoundUserPrompt({ ...commonPromptArgs, roundKey: 'C4', isOracle: false });
  assert.ok(!c1Plain.includes(REV50_DD_DISCIPLINE.trim()) && !c1Plain.includes(REV50_CHAL_DD_DISCIPLINE.trim()));
  assert.ok(
    !c2Plain.includes(REV50_DD_DISCIPLINE.trim()) &&
      !c2Plain.includes(REV50_CHAL_DD_DISCIPLINE.trim()) &&
      !c2Plain.includes(ORACLE_R23_NEW_SUPPORT_NOTE.trim()),
  );
  assert.ok(!c3Plain.includes(ORACLE_R23_NEW_SUPPORT_NOTE.trim()));
  assert.ok(!c4Plain.includes(ORACLE_R4_CLOSE_RETENTION_NOTE.trim()));

  // BUG-TS20-10: stages_persist DR4 Oracle layer audit when Challenger=Oracle
  const cpPersistSwap = makeBaseCheckpoint({
    rounds: {
      CR1: 'D1',
      DR1: 'C1',
      CR4: 'Plain Defender close without tags.',
      DR4: '[L1] Matthew 1:18: "before they came together"\n[L4] Oracle Challenger close.',
    },
  });
  const bodySwap = buildRecordDebateRowBody(cpPersistSwap);
  assert.ok(
    String(bodySwap.review_notes || '').includes('[AUDIT: ORACLE LAYERS (DR4) --'),
    `Side-swap Challenger=Oracle must emit ORACLE LAYERS (DR4), got: ${String(bodySwap.review_notes)}`,
  );
  assert.ok(!String(bodySwap.review_notes || '').includes('[AUDIT: ORACLE LAYERS (CR4) --'));

  // BUG-TS20-11: Plain Defender D3 & D4 strip served-sight instructions while keeping ALL neutral close rules
  const d3Plain = buildRoundUserPrompt({ ...commonPromptArgs, roundKey: 'D3', isOracle: false });
  const d4Plain = buildRoundUserPrompt({ ...commonPromptArgs, roundKey: 'D4', isOracle: false });
  assert.ok(!d3Plain.includes('REPEATED-PRESS FRESHNESS'), 'Plain Defender D3 must not carry REPEATED-PRESS FRESHNESS');
  assert.ok(!/served sights/i.test(d3Plain), 'Plain Defender D3 must not mention served sights');
  assert.ok(!/served sights/i.test(d4Plain), 'Plain Defender D4 must not mention served sights');
  assert.ok(!d4Plain.includes('ANSWER AT THE PRESSED VERSE.'), 'Plain Defender D4 must strip Oracle ANSWER AT THE PRESSED VERSE');
  assert.ok(d4Plain.includes('NO NEW VERSES IN CLOSE.'), 'Plain Defender D4 MUST preserve NO NEW VERSES IN CLOSE');
  assert.ok(d4Plain.includes('NARROWED TO:') && d4Plain.includes('CONCEDED'), 'Plain Defender D4 MUST preserve narrowing/concession rules');
  assert.ok(d4Plain.includes('GAPS LEFT OPEN'), 'Plain Defender D4 MUST preserve GAPS LEFT OPEN');

  // Standard Oracle Defender D3 & D4 retain their Oracle directives untouched
  const d3Oracle = buildRoundUserPrompt({ ...commonPromptArgs, roundKey: 'D3', isOracle: true });
  const d4Oracle = buildRoundUserPrompt({ ...commonPromptArgs, roundKey: 'D4', isOracle: true });
  assert.ok(d3Oracle.includes('REPEATED-PRESS FRESHNESS'));
  assert.ok(d4Oracle.includes('ANSWER AT THE PRESSED VERSE.') && d4Oracle.includes('NO NEW VERSES IN CLOSE.'));
});

// ============================================================================
// WX-11 (WALL-15406 B1): K-G4 must not strip valid unanswered grounds in DECIDES
// ============================================================================

test('WX-11 (WALL-15406 B1): stripQuotesKeepingDecides & runDeterministicCureAudit fix false K-G4 on row 80860 while preserving K-G1 & known-bad K-G4', () => {
  const verbatim80860 =
    'D6 vs C6 (Hebrews 7:14): DEFENDER LINK BROKEN (Commitments 5, 8) -- The answer to the listed reckoning press depends on an unexhibited given fact -- POINT: P8 -- GROUND: [L1] Hebrews 7:14 "our Lord sprang out of Juda" | [L3] Numbers 1:18 "they declared their pedigrees after their families, by the house of their fathers" | [L3] Luke 1:42 "blessed is the fruit of thy womb" | [L3] Romans 1:3 "made of the seed of David according to the flesh". PRESSED: D6 vs C6 | [DR2] | "Evident springing out of Juda stands with reckoning by fathers." -- DECIDES [L4]: "The answer leaves that press unanswered because its asserted agreement between Mary\'s fleshly tribe and the register is taken as given rather than established by its rows." -- FROM: [L1] Hebrews 7:14; [L3] Numbers 1:18, Luke 1:42 and Romans 1:3 -- MEETS: [CR4] "Mary is of the house in which she is enrolled, and the tribe of the flesh and the tribe of the register agree" -- WHY IT FAILS: the quoted layers give the child\'s descent and Mary\'s motherhood, but not the asserted agreement as a given fact.';

  let target80860 = verbatim80860;
  if (hasLocalRun20Files()) {
    const log = JSON.parse(readRun20('debate_enforcer_log.json')) as Array<{ id: number; flagged_line: string }>;
    const row = log.find(r => r.id === 80860);
    assert.ok(row && row.flagged_line, 'Run 20 debate_enforcer_log.json must contain row 80860');
    target80860 = row.flagged_line;
  }

  // 1. stripQuotesKeepingDecides preserves DECIDES text while stripping scripture, PRESSED, MEETS, and inner quotes
  const stripped = stripQuotesKeepingDecides(target80860);
  assert.ok(stripped.includes('leaves that press unanswered'), `DECIDES clause must remain visible: ${stripped}`);
  assert.ok(!stripped.includes('our Lord sprang out of Juda'), 'scripture quote must stay stripped');
  assert.ok(!stripped.includes('Mary is of the house'), 'MEETS quote must stay stripped');
  assert.ok(!stripped.includes('Evident springing out of Juda'), 'PRESSED quote must stay stripped');

  // 2. Real row 80860 with CONCEDED LINKS: 1 -> 0 K-G4 and 0 K-G1!
  const clean80860 = runDeterministicCureAudit(
    `CONCEDED LINKS: 1 -- Premise 6 (LINK 6) UNEXHIBITED\nCHALLENGER CONCEDED LINKS: 0\n${target80860}\n`,
  );
  assert.equal(clean80860.items.filter(x => x.rule === 'K-G4').length, 0, 'Row 80860 must NOT fire false K-G4');
  assert.equal(clean80860.items.filter(x => x.rule === 'K-G1').length, 0, 'Row 80860 with c=1 must NOT fire K-G1');

  // 3. Known-bad K-G1: c=0 while DECIDES claims press left unanswered -> MUST fire K-G1!
  const badKg1 = runDeterministicCureAudit(`CONCEDED LINKS: 0\nCHALLENGER CONCEDED LINKS: 0\n${target80860}\n`);
  assert.equal(badKg1.items.filter(x => x.rule === 'K-G1').length, 1, 'c=0 with DECIDES unanswered must fire K-G1');

  // 4. Known-bad K-G4: no FORCED line and no unanswered/conceded words in DECIDES -> MUST fire K-G4!
  const noUnansLine = target80860.replace('leaves that press unanswered', 'offers a weaker inference');
  const badKg4a = runDeterministicCureAudit(`CONCEDED LINKS: 1\nCHALLENGER CONCEDED LINKS: 0\n${noUnansLine}\n`);
  assert.equal(badKg4a.items.filter(x => x.rule === 'K-G4').length, 1, 'Missing unanswered/conceded ground must fire K-G4');

  // 5. Known-bad K-G4: "unanswered" ONLY inside MEETS or PRESSED debater quote -> MUST STILL fire K-G4!
  const onlyInMeets = noUnansLine.replace('Mary is of the house', 'This press is unanswered because Mary is of the house');
  const badKg4b = runDeterministicCureAudit(`CONCEDED LINKS: 1\nCHALLENGER CONCEDED LINKS: 0\n${onlyInMeets}\n`);
  assert.equal(badKg4b.items.filter(x => x.rule === 'K-G4').length, 1, '"unanswered" inside MEETS quote must STILL fire K-G4');

  const onlyInPressed = noUnansLine.replace('Evident springing out of Juda', 'Unanswered press on Juda');
  const badKg4c = runDeterministicCureAudit(`CONCEDED LINKS: 1\nCHALLENGER CONCEDED LINKS: 0\n${onlyInPressed}\n`);
  assert.equal(badKg4c.items.filter(x => x.rule === 'K-G4').length, 1, '"unanswered" inside PRESSED quote must STILL fire K-G4');

  // 6. DEF-WX1-1 Adversarial Repro A (Fail-closed K-G4 bypass prevention: two separate quoted spans inside DECIDES)
  const reproAStraight =
    'D6 vs C6 (Hebrews 7:14): DEFENDER LINK BROKEN -- DECIDES [L4]: "He quotes Matthew 1:18" and cites "the press is unanswered" -- POINT: P8';
  const strippedA = stripQuotesKeepingDecides(reproAStraight);
  assert.ok(
    !strippedA.includes('unanswered'),
    `DEF-WX1-1 Repro A (straight quotes) must NOT invert parity or expose quoted "unanswered", got: ${strippedA}`,
  );
  const badReproA = runDeterministicCureAudit(`CONCEDED LINKS: 1\nCHALLENGER CONCEDED LINKS: 0\n${reproAStraight}\n`);
  assert.equal(
    badReproA.items.filter(x => x.rule === 'K-G4').length,
    1,
    'DEF-WX1-1 Repro A (straight quotes) must STILL fire K-G4 (fail closed)',
  );

  const reproACurly =
    'D6 vs C6 (Hebrews 7:14): DEFENDER LINK BROKEN -- DECIDES [L4]: \u201cHe quotes Matthew 1:18\u201d and cites \u201cthe press is unanswered\u201d -- POINT: P8';
  const badReproACurly = runDeterministicCureAudit(`CONCEDED LINKS: 1\nCHALLENGER CONCEDED LINKS: 0\n${reproACurly}\n`);
  assert.equal(
    badReproACurly.items.filter(x => x.rule === 'K-G4').length,
    1,
    'DEF-WX1-1 Repro A (curly quotes) must STILL fire K-G4 (fail closed)',
  );

  // 7. DEF-WX1-1 Adversarial Repro B (Generalized trailing delimiter: `-- BASIS: Commitment 5`)
  const reproB =
    'D6 vs C6 (Hebrews 7:14): DEFENDER LINK BROKEN -- DECIDES [L4]: "The answer leaves that press unanswered." -- BASIS: Commitment 5';
  const strippedB = stripQuotesKeepingDecides(reproB);
  assert.ok(
    strippedB.includes('leaves that press unanswered'),
    `DEF-WX1-1 Repro B (-- BASIS:) must preserve single outer-quoted DECIDES clause, got: ${strippedB}`,
  );
  const cleanReproB = runDeterministicCureAudit(`CONCEDED LINKS: 1\nCHALLENGER CONCEDED LINKS: 0\n${reproB}\n`);
  assert.equal(
    cleanReproB.items.filter(x => x.rule === 'K-G4').length,
    0,
    'DEF-WX1-1 Repro B (-- BASIS:) must NOT fire false K-G4',
  );
});
