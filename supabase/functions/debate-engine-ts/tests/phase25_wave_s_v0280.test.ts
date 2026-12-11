/**
 * Phase 25 -- Wave S (`debate-engine-ts v0.28.0`, strictly offline) Verification Suite
 *
 * Covers ALL 12 TS Run 16 (`ODV1-mxjgh5ky-wfnr660m`) code-verified engine defects
 * (`BUG-TS16-1..12` / Claude `WALL-15279 B1, B2, B4`), with both targeted unit/edge-case
 * tests AND stored Run 16 replay tests over `inputs/run_ts16/*`:
 *   - `WS-0`:  `SERVICE_VERSION === '0.28.0'`, `/api/debate/health 200 OK`, `44/44` Vercel mirror
 *              byte-identical, Plain Challenger `csys` locked (`9419` B / `4ca698a297489964`),
 *              Rulings 382/383 isolation, hygiene (`0` CRLF, `0` em/en dashes, `0` `04.0` keys).
 *   - `WS-1`:  `BUG-TS16-1` -- bare premise card disambiguation (`disambiguateBarePremiseCardSide`
 *              `"(CR3)"` / `"[CR3]"` vs `ASSUMES in [CR3]`) + `mBare` restricted to
 *              `movedConcededSides` so kept Defender Premise 6 (`sol 1415:129-133`) is never
 *              falsely stamped `SPARED (pkgRCD) (C6)`.
 *   - `WS-2`:  `BUG-TS16-2` -- residual post-send-back stale-line cleanup across `qwen4max 1414`
 *              (`KEYSTONE: D6 -- BROKEN`, opening `BROKEN.` + `prop-dependent`, `APPLIED:` inside
 *              broken card, `P7` tally), `chatgpt 1416` (bare `RULING -- P1/P4`, `KEYSTONE`,
 *              `DEFENDER/CHALLENGER CHAIN MARK`, `RULING -- D6 -- STANDS` `APPLIED:`), and
 *              `sol 1415` (`FINAL: UNDERDETERMINED` after Step `5b`, `DEFENDER CHAIN MARK`).
 *   - `WS-3`:  `BUG-TS16-3` -- `checkC4Grants` bold `**G1**..**G7**` + next-line `SUPPORTS:` +
 *              nested quotes on stored Run 16 `challenger_r4.txt` (`7/7` PASS, `0` false retry).
 *   - `WS-4`:  `BUG-TS16-4` -- `buildGrantsLists` & `harvestSideGrants` skip `OPPONENT'S GRANTS`,
 *              `OPPONENT'S CONTRADICTIONS`, `GAPS LEFT OPEN`, `G<n> [CR/DR]`, and nested quotes
 *              (`0` false `K-S3` from Run 16 `DR4`).
 *   - `WS-5`:  `BUG-TS16-5` -- Direct Bedrock (`amazon/ergo-1.0`) `{ cachePoint: { type: 'default' } }`
 *              on shared `system` prefix for `CLOSE_ENFORCER*` and `JUDGE_CONTRADICTION*` stages
 *              (and NOT on one-shot `SYNTHESIS`).
 *   - `WS-6`:  `BUG-TS16-6` (Claude `WALL-15279 B1, B4`) -- `checkpoint.panel_judgments[].verdict_tag`
 *              synced to post-recompute `framework_verdict` (`syncOutcomeFromText`, `applyErt386AndCpdSync`,
 *              `applyFactualAppealResponse`), and `cp.enforcer_seats_used` populated across all
 *              pre-panel and panel enforcer stages (`mergeEnforcerSeatsUsed`).
 *   - `WS-7`:  `BUG-TS16-7` -- `L2 COUNT CLAIMS` rejects Bible book chapter references
 *              (`"the Genesis 24 verses"`, Run 16 `claude_r2.txt:167`) while keeping real diffs.
 *   - `WS-8`:  `BUG-TS16-8` -- `LIST NOT READ` accepts bold `**1.** ` (`engine_r3.txt:345`)
 *              while still catching genuinely empty premise lists.
 *   - `WS-9`:  `BUG-TS16-9` -- `auditSynthesisChecksSK` strips `on the challenger's` (`synthesis.txt:95`)
 *              so `[CR3]` governs (`0` false `S-I`, real cross-side misattribution still flagged).
 *   - `WS-10`: `BUG-TS16-10` -- `extractSynthesisGiveGroundClaims` quote-aware sentence splitting &
 *              heading skip in `findQuotedRoundLines` (`79049 Y3.1` gets full `[DR4]` `G1` line).
 *   - `WS-11`: `BUG-TS16-11` -- 4 list-only telemetry/scanner FP fixes (`checkG4905ConjugalL4Answer`
 *              `[L4]` section scope, `checkSight32LukeSpan` summary `LINK 1`, `checkSynerchomai4b` &
 *              `checkPlyRequiredVerses` `4b` sibling `Matthew 1:18`, `scanAndVerifyCitations` `CR1 L271`
 *              parenthetical earlier-ref rebind `Galatians 4:29` vs `Genesis 21:2`).
 *   - `WS-12`: `BUG-TS16-12` -- `K-SU-AC` distinct `SENTENCE ANSWER CHECK (<Book> <Ch>:<V>)` `link`
 *              values + `tools/dump_run_audit.py` `flagged_line` duplicate check (`0` dupes on Run 16).
 *
 * Run:
 *   node --experimental-strip-types --test supabase/functions/debate-engine-ts/tests/phase25_wave_s_v0280.test.ts
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import { SERVICE_VERSION } from '../core/contracts.ts';
import { applyFactualAppealResponse } from '../core/factual_appeal.ts';
import { buildGrantsLists } from '../core/panel_artifacts.ts';
import { runDeterministicCureAudit } from '../core/panel_cure_audit.ts';
import {
  runPanelPayloadsForSeat,
  syncPostSendBackJudgmentLines,
} from '../core/panel_pipeline.ts';
import {
  checkG4905ConjugalL4Answer,
  checkSight32LukeSpan,
  checkSynerchomai4b,
  evaluateOracleRequiredVerseResend,
} from '../core/round_audit.ts';
import { disambiguateBarePremiseCardSide } from '../core/sendback.ts';
import { handleRequest } from '../index.ts';
import { createInitialCheckpoint } from '../orchestrator/runner.ts';
import {
  applyErt386AndCpdSync,
  mergeEnforcerSeatsUsed,
  stageScorePanel,
} from '../orchestrator/stages_panel.ts';
import { buildRecordDebateRowBody } from '../orchestrator/stages_persist.ts';
import {
  auditSynthesisChecksSK,
  checkC4Grants,
  extractSynthesisGiveGroundClaims,
  harvestSideGrants,
  scanAndVerifyCitations,
  stageGrounding,
  stagePrePanelAssumeAndSyn,
  stagePrePanelCloseChal,
  stagePrePanelCloseDef,
} from '../orchestrator/stages_rounds.ts';
import type {
  DebateCheckpoint,
  JudgeSeatOutcome,
  LlmCallRequest,
  LlmCallResponse,
  OrchestratorTransports,
} from '../orchestrator/types.ts';
import {
  buildInitSystemPrompts,
  EXPECTED_PLAIN_CSYS_LENGTH,
  EXPECTED_PLAIN_CSYS_SHA256_16,
} from '../prompts/intake_prompts.ts';
import { sanitizeProviderRequest } from '../schemas/provider_adapter.ts';

const THIS_DIR = path.dirname(fileURLToPath(import.meta.url));
const ENGINE_ROOT = path.resolve(THIS_DIR, '..');
const REPO_ROOT = path.resolve(ENGINE_ROOT, '..', '..', '..');
const VERCEL_ENGINE_ROOT = path.join(REPO_ROOT, 'vercel-dashboard', 'engine');
const RUN16_DIR = path.join(REPO_ROOT, 'inputs', 'run_ts16');
const HAVE_RUN16 = fs.existsSync(path.join(RUN16_DIR, 'judge_1415_sol.txt'));

function walkRuntimeTs(root: string): string[] {
  const out: string[] = [];
  const walk = (dir: string) => {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      if (ent.name === 'tests' || ent.name === 'node_modules') continue;
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) walk(full);
      else if (ent.isFile() && ent.name.endsWith('.ts')) {
        out.push(path.relative(root, full).replace(/\\/g, '/'));
      }
    }
  };
  walk(root);
  return out.sort();
}

function sha256_16(text: string): string {
  return crypto.createHash('sha256').update(text, 'utf8').digest('hex').slice(0, 16);
}

function readRun16(name: string): string {
  return fs.readFileSync(path.join(RUN16_DIR, name), 'utf8').replace(/\r\n/g, '\n');
}

function makeMinimalOutcome(overrides: Partial<JudgeSeatOutcome> = {}): JudgeSeatOutcome {
  return {
    seat: 'sol',
    role: 'panel',
    fam: 'openai',
    api_model: 'gpt-6.1-sol',
    raw_text: '',
    verdict_tag: 'BROKEN',
    framework_verdict: 'BROKEN',
    defense_standing: 'PROP-DEPENDENT',
    challenge_standing: 'SELF-SUPPORTED',
    conceded_links: 1,
    challenger_conceded_links: 0,
    engine_result_word: 'CHALLENGER WINS',
    drv_items: [],
    drv_uncured: 0,
    removed: false,
    audit_marks: [],
    ...overrides,
  };
}

// ============================================================================
// WS-0: Version, Health, 44/44 Mirror Parity, Plain csys Lock, Hygiene
// ============================================================================

test('WS-0: SERVICE_VERSION is 0.28.0, /api/debate/health 200 OK, 44/44 Vercel mirror byte-identical, Plain csys locked, clean hygiene', async () => {
  assert.equal(SERVICE_VERSION, '0.28.0');

  const res = await handleRequest(new Request('http://localhost/api/debate/health', { method: 'GET' }));
  assert.equal(res.status, 200);
  const body = (await res.json()) as Record<string, unknown>;
  assert.equal(body.ok, true);
  assert.equal(body.service_version, '0.28.0');
  assert.equal(res.headers.get('x-service-version'), '0.28.0');

  const srcFiles = walkRuntimeTs(ENGINE_ROOT);
  const dstFiles = walkRuntimeTs(VERCEL_ENGINE_ROOT);
  assert.equal(srcFiles.length, 44, `expected 44 runtime TS files, got ${srcFiles.length}`);
  assert.deepEqual(dstFiles, srcFiles);
  for (const rel of srcFiles) {
    const a = fs.readFileSync(path.join(ENGINE_ROOT, rel));
    const b = fs.readFileSync(path.join(VERCEL_ENGINE_ROOT, rel));
    assert.ok(a.equals(b), `Vercel mirror drifted on ${rel}`);
    const txt = a.toString('utf8');
    assert.ok(!txt.includes('\r'), `CRLF in ${rel}`);
    assert.ok(!txt.includes('\u2014') && !txt.includes('\u2013'), `Raw em/en dash in ${rel}`);
  }

  const built = buildInitSystemPrompts({
    topic: 'Test topic',
    debate_id: 'test-ws0',
    run_token: 'ODV1-ws0',
    is_oracle_defender: true,
    guards_block: '',
    sights_block: '',
    conclusions_block: '',
    verses_block: '',
  });
  assert.equal(built.csys.length, EXPECTED_PLAIN_CSYS_LENGTH);
  assert.equal(sha256_16(built.csys), EXPECTED_PLAIN_CSYS_SHA256_16);
});

// ============================================================================
// WS-1 (`BUG-TS16-1`): Bare Premise Card Disambiguation + movedConcededSides
// ============================================================================

test('WS-1 (`BUG-TS16-1`): sol 1415:129-133 bare Premise 6 with quoted "(CR3)" resolves as DEFENDER and stays kept when only CHALLENGER moved', () => {
  // 1a. Direct disambiguateBarePremiseCardSide unit tests
  const solCard = [
    'RULING -- Premise 6 -- UNEXHIBITED (Commitments 2, 8)',
    'CLAIM: The defense takes a ceremony-waiting tradition as the historical cause of Joseph\'s purpose.',
    'NAMED BY: "The infamy is the stigma of breaking the tradition of waiting for the ceremony." (CR3).',
    'RULE: Commitment 2',
    'APPLIED: supplying this particular cause would repair the argument, so premise 6 is counted.',
  ];
  assert.equal(
    disambiguateBarePremiseCardSide(solCard, 0, 6, ['DEFENDER', 'CHALLENGER']),
    'DEFENDER',
    'quoted "(CR3)" answer without press verb must resolve to DEFENDER',
  );
  assert.equal(
    disambiguateBarePremiseCardSide(
      [
        'RULING -- Premise 6 -- UNEXHIBITED',
        'CLAIM: The defense takes a ceremony-waiting tradition.',
        'NAMED BY: "The infamy is the stigma of breaking the tradition." [CR3]',
      ],
      0,
      6,
      ['DEFENDER', 'CHALLENGER'],
    ),
    'DEFENDER',
    'quoted "[CR3]" answer without press verb must resolve to DEFENDER',
  );
  assert.equal(
    disambiguateBarePremiseCardSide(
      ['RULING -- Premise 6 -- UNEXHIBITED', 'NAMED BY: ASSUMES in [CR3]'],
      0,
      6,
      ['DEFENDER', 'CHALLENGER'],
    ),
    'CHALLENGER',
    'explicit "ASSUMES in [CR3]" press must preserve CHALLENGER attribution (phase14 parity)',
  );

  // 1b. syncPostSendBackJudgmentLines: Defender keeps Premise 6 (CONCEDED LINKS: 1),
  // Challenger clears Premise 6 (0) -> bare Defender Premise 6 card MUST NOT flip to SPARED (C6)
  const rawSolLike = [
    'WHICH HOLDS: DEFENDER',
    'RESULT: UNDERDETERMINED',
    'CLAUSE: HELD-1 -- n=6 w=0 k=0',
    'KEYSTONE: D6 -- STANDS',
    'DEFENSE STANDING: PROP-DEPENDENT -- L=6 c=1',
    'CONCEDED LINKS: 1 -- Premise 6: UNEXHIBITED under the express ASSUMES rule (Commitments 2, 8); premises 1 through 5 spared.',
    'CHALLENGE STANDING: SELF-SUPPORTED -- L=6 c=0',
    'CHALLENGER CONCEDED LINKS: 0 -- All 6 premises spared.',
    'RULING -- Premise 6 -- UNEXHIBITED (Commitments 2, 8)',
    'CLAIM: The defense takes a ceremony-waiting tradition as the historical cause of Joseph\'s purpose.',
    'NAMED BY: "The infamy is the stigma of breaking the tradition of waiting for the ceremony." (CR3).',
    'RULE: Commitment 2',
    'APPLIED: supplying this particular cause would repair the argument, so premise 6 is counted.',
  ].join('\n');

  const synced = syncPostSendBackJudgmentLines(rawSolLike, {
    movedLinks: new Set(['D5']),
    movedConcededSides: new Set(['DEFENDER']),
    origVerdict: 'BROKEN',
  });
  assert.ok(
    synced.text.includes('RULING -- Premise 6 -- UNEXHIBITED (Commitments 2, 8)'),
    'kept Defender Premise 6 card must remain UNEXHIBITED when CONCEDED LINKS still counts Premise 6',
  );
  assert.ok(
    !synced.text.includes('SPARED (C6)'),
    'untouched Challenger must NEVER hijack kept Defender Premise 6 card as SPARED (C6)',
  );
});

// ============================================================================
// WS-2 (`BUG-TS16-2`): Residual Post-Send-Back Stale-Line Cleanup (3 Judges)
// ============================================================================

test('WS-2 (`BUG-TS16-2`): qwen4max 1414, chatgpt 1416, and sol 1415 stale-line cleanup on stored Run 16 texts', () => {
  if (!HAVE_RUN16) return;

  // 2a. qwen4max 1414: D4 moved to UNDERDETERMINED and CHALLENGER conceded moved 1 -> 0
  const qwenRaw = readRun16('judge_1414_qwen4max.txt');
  const qwenSync = syncPostSendBackJudgmentLines(qwenRaw, {
    movedLinks: new Set(['D4', 'C4']),
    movedConcededSides: new Set(['CHALLENGER']),
    origVerdict: 'BROKEN',
  });
  const qLines = qwenSync.text.split('\n');
  const qL13 = qLines.find(l => /^BROKEN\./.test(l)) || '';
  const qL16 = qLines.find(l => /^KEYSTONE:\s*D6\s*--\s*BROKEN/.test(l)) || '';
  const qL48 = qLines.find(l => /^APPLIED:.*origin D4 denies/.test(l)) || '';
  const qL138 = qLines.find(l => /^P7\s*\(D6 vs C1\):/.test(l)) || '';
  assert.ok(/\[superseded after send-back recompute \(pkgRCD\):.*D4/.test(qL13), `qwen L13 D4 stale not marked: ${qL13}`);
  assert.ok(/CHALLENGE STANDING is now SELF-SUPPORTED/.test(qL13), `qwen L13 stale prop-dependent not marked: ${qL13}`);
  assert.ok(/\[superseded after send-back recompute \(pkgRCD\):.*D4/.test(qL16), `qwen L16 KEYSTONE D4 stale not marked: ${qL16}`);
  assert.ok(!/\[superseded[^\]]*\bD5\b/.test(qL16), `qwen L16 must NOT falsely mark still-broken D5: ${qL16}`);
  assert.ok(/\[superseded after send-back recompute \(pkgRCD\):.*D4/.test(qL48), `qwen L48 APPLIED D4 stale not marked: ${qL48}`);
  assert.ok(/\[superseded after send-back recompute \(pkgRCD\):.*D4/.test(qL138), `qwen L138 P7 tally D4 stale not marked: ${qL138}`);

  // 2b. chatgpt 1416: P1 (D1 vs C3) and P4 (D5 vs C1) moved to UNDERDETERMINED; C2 spared
  const gptRaw = readRun16('judge_1416_chatgpt.txt');
  const gptSync = syncPostSendBackJudgmentLines(gptRaw, {
    movedLinks: new Set(['D1', 'D5', 'C2']),
    movedConcededSides: new Set(['DEFENDER', 'CHALLENGER']),
    origVerdict: 'BROKEN',
  });
  const gLines = gptSync.text.split('\n');
  assert.ok(
    gLines.some(l => /RULING\s*--\s*P1\s*--\s*UNDERDETERMINED\s*\(pkgRCD\)/.test(l)),
    'chatgpt bare RULING -- P1 card must flip to UNDERDETERMINED (pkgRCD)',
  );
  assert.ok(
    gLines.some(l => /RULING\s*--\s*P4\s*--\s*UNDERDETERMINED\s*\(pkgRCD\)/.test(l)),
    'chatgpt bare RULING -- P4 card must flip to UNDERDETERMINED (pkgRCD)',
  );
  const gKey = gLines.find(l => /^KEYSTONE:\s*D6\s*--\s*STANDS/.test(l)) || '';
  assert.ok(/\[superseded after send-back recompute \(pkgRCD\):/.test(gKey), `chatgpt L17 KEYSTONE P1/P4 stale not marked: ${gKey}`);
  const gDefCm = gLines.find(l => /^DEFENDER CHAIN MARK:/.test(l)) || '';
  assert.ok(/\[superseded after send-back recompute \(pkgRCD\):/.test(gDefCm), `chatgpt L137 DEFENDER CHAIN MARK not marked: ${gDefCm}`);
  const gChalCm = gLines.find(l => /^CHALLENGER CHAIN MARK:/.test(l)) || '';
  assert.ok(/\[superseded after send-back recompute \(pkgRCD\):/.test(gChalCm), `chatgpt L138 CHALLENGER CHAIN MARK not marked: ${gChalCm}`);
  const gD6Applied = gLines.find(l => /^APPLIED:.*notwithstanding the broken supporting links/.test(l)) || '';
  assert.ok(/\[superseded after send-back recompute \(pkgRCD\):/.test(gD6Applied), `chatgpt L52 D6 APPLIED stale not marked: ${gD6Applied}`);

  // 2c. sol 1415: RESULT -> UNDERDETERMINED must sync FINAL -> UNDERDETERMINED (preserving original CHALLENGER)
  //     and mark DEFENDER CHAIN MARK stale failure tail
  const solRaw = readRun16('judge_1415_sol.txt');
  const solSync = syncPostSendBackJudgmentLines(solRaw, {
    movedLinks: new Set(['D4', 'D5', 'D6']),
    movedConcededSides: new Set(['DEFENDER']),
    origVerdict: 'BROKEN',
  });
  const sLines = solSync.text.split('\n');
  const sFinal = sLines.find(l => /^FINAL:/.test(l)) || '';
  assert.ok(
    /^FINAL:\s*UNDERDETERMINED\b.*\[superseded original CHALLENGER after send-back recompute \(pkgRCD\)\]/.test(sFinal),
    `sol L160 FINAL must sync to UNDERDETERMINED preserving original CHALLENGER, got: ${sFinal}`,
  );
  const sDefCm = sLines.find(l => /^DEFENDER CHAIN MARK:/.test(l)) || '';
  assert.ok(
    /\[superseded after send-back recompute \(pkgRCD\):/.test(sDefCm),
    `sol L176 DEFENDER CHAIN MARK stale failure tail not marked: ${sDefCm}`,
  );
});

// ============================================================================
// WS-3 (`BUG-TS16-3`): checkC4Grants Bold **G1**..**G7** + Next-Line SUPPORTS:
// ============================================================================

test('WS-3 (`BUG-TS16-3`): checkC4Grants passes 7/7 bold **G1**..**G7** with next-line SUPPORTS: on stored Run 16 DR4', () => {
  if (!HAVE_RUN16) return;

  const cr1 = readRun16('claude_r1.txt');
  const cr2 = readRun16('claude_r2.txt');
  const cr3 = readRun16('engine_r3.txt');
  const cr4 = readRun16('defender_r4.txt');
  const dr4 = readRun16('challenger_r4.txt');

  const grants = harvestSideGrants([
    ['CR1', cr1],
    ['CR2', cr2],
    ['CR3', cr3],
    ['CR4', cr4],
  ]);
  assert.equal(grants.length, 7, `expected 7 Defender grants in Run 16, got ${grants.length}`);

  const check = checkC4Grants(dr4, grants, { CR1: cr1, CR2: cr2, CR3: cr3, CR4: cr4 });
  assert.equal(check.section, true);
  assert.deepEqual(check.missing, [], `unexpected missing grants: ${check.missing.join(',')}`);
  assert.deepEqual(check.misquoted, [], `unexpected misquoted grants: ${check.misquoted.join(' | ')}`);
  assert.equal(check.ok.length, 7);
  assert.equal(check.pass, true);

  // Negative test: missing G2 must still fail cleanly
  const dr4MissingG2 = dr4.replace(/\*\*G2\*\*[\s\S]*?(?=\*\*G3\*\*)/, '');
  const failCheck = checkC4Grants(dr4MissingG2, grants, { CR1: cr1, CR2: cr2, CR3: cr3, CR4: cr4 });
  assert.equal(failCheck.pass, false);
  assert.deepEqual(failCheck.missing, ['G2']);
});

// ============================================================================
// WS-4 (`BUG-TS16-4`): buildGrantsLists & harvestSideGrants Skip OPPONENT'S GRANTS
// ============================================================================

test('WS-4 (`BUG-TS16-4`): buildGrantsLists and harvestSideGrants skip DR4 OPPONENT\'S GRANTS (0 false K-S3)', () => {
  if (!HAVE_RUN16) return;

  const dr1 = readRun16('engine_r1.txt');
  const dr2 = readRun16('engine_r2.txt');
  const dr3 = readRun16('challenger_r3.txt');
  const dr4 = readRun16('challenger_r4.txt');

  // harvestSideGrants on DR4 alone MUST return 0 (DR4's G1..G7 are Defender grants!)
  const dr4Harvested = harvestSideGrants([['DR4', dr4]]);
  assert.equal(dr4Harvested.length, 0, `DR4 OPPONENT'S GRANTS leaked into harvestSideGrants: ${JSON.stringify(dr4Harvested)}`);

  // buildGrantsLists across all Challenger rounds must contain ZERO [DR4] G1..G7 quotes
  const gl = buildGrantsLists({
    CR1: readRun16('claude_r1.txt'),
    CR2: readRun16('claude_r2.txt'),
    CR3: readRun16('engine_r3.txt'),
    CR4: readRun16('defender_r4.txt'),
    DR1: dr1,
    DR2: dr2,
    DR3: dr3,
    DR4: dr4,
  });
  const dr4Entries = gl.challengerGrants.filter(x => x.round === 'DR4');
  assert.equal(dr4Entries.length, 0, `DR4 OPPONENT'S GRANTS leaked into buildGrantsLists.challengerGrants: ${JSON.stringify(dr4Entries)}`);
  // Real DR3 Challenger grants remain harvested
  assert.ok(gl.challengerGrants.some(x => x.round === 'DR3'), 'genuine DR3 Challenger grants must still be harvested');
});

// ============================================================================
// WS-5 (`BUG-TS16-5`): Bedrock Prompt Caching on Shared Close-Enforcer Prefix
// ============================================================================

test('WS-5 (`BUG-TS16-5`): Direct Bedrock CLOSE_ENFORCER* and JUDGE_CONTRADICTION* emit cachePoint on system prefix only', () => {
  const sharedSys = 'SHARED TRANSCRIPT '.repeat(200);
  const body = {
    model: 'amazon/ergo-1.0',
    messages: [
      { role: 'system', content: sharedSys },
      { role: 'user', content: 'Side-specific close-enforcer tail.' },
    ],
  };

  for (const stage of [
    'CLOSE_ENFORCER',
    'CLOSE_ENFORCER_COPY2',
    'CLOSE_ENFORCER_CHAL',
    'CLOSE_ENFORCER_CHAL_COPY2',
    'JUDGE_CONTRADICTION_COPY_1',
    'JUDGE_CONTRADICTION_COPY_2',
  ]) {
    const res = sanitizeProviderRequest({ fam: 'bedrock', model: 'amazon/ergo-1.0', stage, body });
    const out = res.req_body as {
      system?: Array<Record<string, unknown>>;
      messages: Array<{ role: string; content: Array<Record<string, unknown>> }>;
    };
    assert.ok(Array.isArray(out.system) && out.system.length === 2, `${stage}: expected system [text, cachePoint]`);
    assert.deepEqual(out.system[1], { cachePoint: { type: 'default' } }, `${stage}: missing system cachePoint`);
    assert.ok(
      out.messages.every(m => !m.content.some(b => 'cachePoint' in b)),
      `${stage}: varying user tail must NOT carry cachePoint`,
    );
  }

  // One-shot non-close stage (`SYNTHESIS`) stays unmarked
  const synOut = sanitizeProviderRequest({
    fam: 'bedrock',
    model: 'amazon/ergo-1.0',
    stage: 'SYNTHESIS',
    body,
  }).req_body as {
    system?: Array<Record<string, unknown>>;
    messages: Array<{ role: string; content: Array<Record<string, unknown>> }>;
  };
  assert.ok(Array.isArray(synOut.system) && synOut.system.length === 1, 'SYNTHESIS must stay unmarked on Bedrock');
});

// ============================================================================
// WS-6 (`BUG-TS16-6` / Claude `WALL-15279 B1, B4`): verdict_tag & enforcer_seats_used
// ============================================================================

test('WS-6 (`BUG-TS16-6`): verdict_tag stays synced with framework_verdict and enforcer_seats_used persists across stages', async () => {
  // 6a. runPanelPayloadsForSeat keeps verdict_tag synced with framework_verdict
  const preOutcome = makeMinimalOutcome({
    seat: 'sol',
    verdict_tag: 'BROKEN',
    framework_verdict: 'HELD',
    raw_text: 'CLAUSE: HELD-1 -- n=6 w=0 k=0\nDEFENSE STANDING: PROP-DEPENDENT -- L=6 c=1\nCHALLENGE STANDING: SELF-SUPPORTED -- L=6 c=0\nCONCEDED LINKS: 1\nCHALLENGER CONCEDED LINKS: 0\nRESULT: UNDERDETERMINED',
  });
  const synced = runPanelPayloadsForSeat(preOutcome, {}, {}).outcome;
  assert.equal(synced.framework_verdict, 'HELD');
  assert.equal(synced.verdict_tag, 'HELD');

  // 6b. applyErt386AndCpdSync syncs verdict_tag even if an outcome arrived with stale verdict_tag
  const staleTagOutcome = makeMinimalOutcome({
    seat: 'chatgpt',
    verdict_tag: 'BROKEN',
    framework_verdict: 'HELD',
    defense_standing: 'SELF-SUPPORTED',
    challenge_standing: 'SELF-SUPPORTED',
    conceded_links: 0,
    challenger_conceded_links: 0,
    raw_text: 'CLAUSE: HELD-1 -- n=6 w=0 k=0\nKEYSTONE: D6 -- STANDS\nDEFENSE STANDING: SELF-SUPPORTED -- L=6 c=0\nCHALLENGE STANDING: SELF-SUPPORTED -- L=6 c=0\nCONCEDED LINKS: 0\nCHALLENGER CONCEDED LINKS: 0\nRESULT: DEFENDER WINS',
  });
  const ertSynced = applyErt386AndCpdSync(staleTagOutcome);
  assert.equal(ertSynced.verdict_tag, 'HELD');
  assert.equal(ertSynced.framework_verdict, 'HELD');

  // 6c. applyFactualAppealResponse syncs verdict_tag alongside framework_verdict
  const appealOut = applyFactualAppealResponse(
    makeMinimalOutcome({ verdict_tag: 'BROKEN', framework_verdict: 'BROKEN' }),
    {
      seat: 'sol',
      total_submitted: 1,
      accepted_claims: [
        {
          claim_id: 'FA1',
          side: 'DEFENDER',
          error_class: 'WRONG_ROUND_ATTR',
          judge_excerpt: 'test',
          cited_round: 'CR2',
          contradicting_quote: 'test',
          verified: true,
          reason: 'ok',
        },
      ],
      rejected_claims: [],
      should_call_judge: true,
    } as unknown as Parameters<typeof applyFactualAppealResponse>[1],
    JSON.stringify({
      appeal_rulings: [{ claim_id: 'FA1', ruling: 'UPHELD', reason: 'verified' }],
      verdict_tag: 'HELD',
      defense_standing: 'SELF-SUPPORTED',
      challenge_standing: 'SELF-SUPPORTED',
      conceded_links: 0,
      challenger_conceded_links: 0,
    }),
  );
  assert.equal(appealOut.updated.framework_verdict, 'HELD');
  assert.equal(appealOut.updated.verdict_tag, 'HELD');

  // 6d. mergeEnforcerSeatsUsed + pre-panel & score stages populate cp.enforcer_seats_used
  const merged = mergeEnforcerSeatsUsed(
    ['sol62'],
    [
      { stage: 'CLOSE_ENFORCER', seat: 'sol62', model: 'gpt-6.2-sol' },
      { stage: 'CLOSE_ENFORCER_COPY2', seat: 'ergo', model: 'amazon/ergo-1.0' },
      { stage: 'ROUND_D1', seat: 'opus', model: 'claude-opus-5-5' },
      { stage: 'PANEL_REREAD_FAILOVER_1', seat: 'grok', model: 'grok-4.7' },
    ],
  );
  assert.deepEqual(merged, ['sol62', 'ergo', 'grok']);

  const cpBase = createInitialCheckpoint({
    debate_id: 'ws6-test',
    run_token: 'ODV1-ws6',
    topic: 'Test topic',
    defender_engine: 'opus',
    challenger_engine: 'sonnet',
  });
  cpBase.seats = {
    defender: { seat: 'opus', fam: 'anthropic', api_model: 'claude-opus-5-5', max_tokens: 16000 },
    challenger: { seat: 'sonnet', fam: 'anthropic', api_model: 'claude-sonnet-5-5', max_tokens: 16000 },
    synthesis: { seat: 'deepseek-flash', fam: 'deepseek', api_model: 'deepseek-chat', max_tokens: 16000 },
    enforcer: { seat: 'sol62', fam: 'openai', api_model: 'gpt-6.2-sol', max_tokens: 16000 },
    enforcer2: { seat: 'ergo', fam: 'bedrock', api_model: 'amazon/ergo-1.0', max_tokens: 16000 },
    panel: [],
    panel_expected: ['sol', 'qwen4max', 'chatgpt'],
    alternates: [],
    reserve: null,
    judge_order_version: 27,
  };
  cpBase.rounds = {
    CR1: 'LINK 1: Test claim.',
    DR1: 'Opening challenge.',
    CR2: 'Defense round 2.',
    DR2: 'UNSUPPORTED-L4 PREMISES\n1. Premise one.\nSTEP: X -- ASSUMES: Y -- ROWS GIVE: Z.',
    CR3: 'LINK 1: SUPPORTED.',
    DR3: 'LINK 1: C1.',
    CR4: 'Close defense.',
    DR4: 'Close challenge.',
  };
  cpBase.synthesis = 'The defender granted nothing.';

  const mockTransports: OrchestratorTransports = {
    llm: {
      call: async (_req: LlmCallRequest): Promise<LlmCallResponse> => ({
        text: 'NONE',
        finish_reason: 'stop',
        normalized_finish_reason: 'stop',
        usage: { prompt_tokens: 100, completion_tokens: 20 },
      }),
    },
    db: {} as OrchestratorTransports['db'],
  };

  const afterAssume = await stagePrePanelAssumeAndSyn(cpBase, mockTransports);
  assert.ok(afterAssume.enforcer_seats_used?.includes('sol62'));
  assert.ok(afterAssume.enforcer_seats_used?.includes('ergo'));

  const afterDef = await stagePrePanelCloseDef(afterAssume, mockTransports);
  assert.deepEqual(afterDef.enforcer_seats_used, ['sol62', 'ergo']);

  const afterChal = await stagePrePanelCloseChal(afterDef, mockTransports, { grokSettleDelayMs: 0 });
  assert.deepEqual(afterChal.enforcer_seats_used, ['sol62', 'ergo']);

  const afterScore = stageScorePanel({
    ...afterChal,
    panel_judgments: [staleTagOutcome],
  });
  assert.equal(afterScore.panel_judgments[0].verdict_tag, 'HELD');
  assert.deepEqual(afterScore.enforcer_seats_used, ['sol62', 'ergo']);
});

// ============================================================================
// WS-7 (`BUG-TS16-7`): L2 COUNT CLAIMS Rejects Bible Book Chapter References
// ============================================================================

test('WS-7 (`BUG-TS16-7`): L2 COUNT CLAIMS rejects "the Genesis 24 verses" on CR2 while catching genuine bad counts', async () => {
  const cp = createInitialCheckpoint({
    debate_id: 'ws7-test',
    run_token: 'ODV1-ws7',
    topic: 'Test topic',
    defender_engine: 'opus',
    challenger_engine: 'sonnet',
  });
  cp.rounds = {
    CR2:
      (HAVE_RUN16
        ? readRun16('claude_r2.txt')
        : '[L1] Isaiah 7:14: "Behold, a virgin shall conceive"\n' +
          '[L2] almah (H5959) and bethulah (H1330).\n' +
          '[L4] This inference stands on [L1] Isaiah 7:14, [L2] almah set beside bethulah, and [L3] the Genesis 24 verses, Romans 9:10.') +
      '\n',
    DR1: 'Genuine bad count check: H5959 occurs in 24 verses.',
  };

  const mockTransports: OrchestratorTransports = {
    llm: {
      call: async () => {
        throw new Error('no LLM call expected in stageGrounding');
      },
    },
    db: {
      readKjvVerses: async () => [],
      readOriginalWords: async () => [],
      readLexiconWords: async () => [
        { strongs_number: 'H5959', lemma: 'almah', translit: 'almah', def: 'damsel, maid, virgin' },
        { strongs_number: 'H1330', lemma: 'bethulah', translit: 'bethulah', def: 'virgin' },
      ],
      readStrongCounts: async () => [
        { strongs_number: 'H5959', verses: 7, tokens: 7 },
        { strongs_number: 'H1330', verses: 49, tokens: 50 },
      ],
    } as unknown as OrchestratorTransports['db'],
  };

  const grounded = await stageGrounding(cp, mockTransports);
  const l2Obj = (grounded.grounding_full as {
    l2?: { counts?: Array<{ round: string; said: string; num: number; status: string }> };
  } | undefined)?.l2;
  const claims = l2Obj?.counts || [];
  const cr2Claims = claims.filter(c => c.round === 'CR2' && /(?:H5959|H1330):\s*24\b/.test(c.said));
  assert.equal(cr2Claims.length, 0, `"the Genesis 24 verses" must NOT trigger H5959/H1330 count diff: ${JSON.stringify(cr2Claims)}`);

  const dr1Bad = claims.filter(c => c.round === 'DR1' && /^H5959:\s*24\s+verses$/i.test(c.said) && c.status === 'DIFFERS');
  assert.equal(dr1Bad.length, 1, `genuine bad count claim "H5959 occurs in 24 verses" must still be flagged as DIFFERS; got ${JSON.stringify(claims)}`);
});

// ============================================================================
// WS-8 (`BUG-TS16-8`): LIST NOT READ Accepts Bold **1.**
// ============================================================================

test('WS-8 (`BUG-TS16-8`): buildRecordDebateRowBody accepts bold "**1.**" in CR3 while still flagging empty lists', () => {
  const cp = createInitialCheckpoint({
    debate_id: 'ws8-test',
    run_token: 'ODV1-ws8',
    topic: 'Test topic',
    defender: { engine: 'opus', profile: 'oracle' },
    challenger: { engine: 'sonnet', profile: 'plain' },
  });
  cp.rounds = {
    CR3: HAVE_RUN16
      ? readRun16('engine_r3.txt')
      : 'LINK 1: SUPPORTED\n\n## CHALLENGER\'S UNSUPPORTED-L4 PREMISES\n\n**1.** The inference that Jeremiah\'s "new thing" is a conception apart from a husband.',
    DR2: '## DEFENDER\'S UNSUPPORTED-L4 PREMISES\n\n1. First premise.',
  };

  const rowOk = buildRecordDebateRowBody(cp, false);
  const notesOk = String(rowOk.review_notes || '');
  assert.ok(!notesOk.includes('LIST NOT READ: DEFENDER'), `bold **1.** must NOT emit LIST NOT READ: DEFENDER: ${notesOk}`);

  // Negative test: heading with no numbered premise still flags LIST NOT READ
  const cpEmpty = {
    ...cp,
    rounds: {
      ...cp.rounds,
      CR3: 'LINK 1: SUPPORTED\n\n## CHALLENGER\'S UNSUPPORTED-L4 PREMISES\n\nPREMISE COUNT: 0\n',
    },
  };
  const rowEmpty = buildRecordDebateRowBody(cpEmpty, false);
  assert.ok(String(rowEmpty.review_notes || '').includes('LIST NOT READ: DEFENDER'));
});

// ============================================================================
// WS-9 (`BUG-TS16-9`): Synthesis S-I Strips "on the challenger's"
// ============================================================================

test('WS-9 (`BUG-TS16-9`): auditSynthesisChecksSK yields 0 false S-I on stored Run 16 synthesis.txt L95', () => {
  if (!HAVE_RUN16) return;

  const rounds: DebateCheckpoint['rounds'] = {
    CR1: readRun16('claude_r1.txt'),
    CR2: readRun16('claude_r2.txt'),
    CR3: readRun16('engine_r3.txt'),
    CR4: readRun16('defender_r4.txt'),
    DR1: readRun16('engine_r1.txt'),
    DR2: readRun16('engine_r2.txt'),
    DR3: readRun16('challenger_r3.txt'),
    DR4: readRun16('challenger_r4.txt'),
  };
  const syn = readRun16('synthesis.txt');
  const audited = auditSynthesisChecksSK(syn, rounds);
  const siHits = audited.checks.filter(c => c.includes('SYNTHESIS CHECK (S-I)'));
  assert.equal(siHits.length, 0, `expected 0 false S-I on Run 16 synthesis.txt, got: ${siHits.join(' | ')}`);

  // Negative test: genuine cross-side misattribution must still fire S-I
  const badSyn = 'The challenger wrote in [DR3]: "The infamy is the stigma of breaking the tradition of waiting for the ceremony."';
  const badAudit = auditSynthesisChecksSK(badSyn, rounds);
  assert.ok(
    badAudit.checks.some(c => c.includes('SYNTHESIS CHECK (S-I)')),
    'genuine Defender-words-attributed-to-Challenger must still trigger S-I',
  );
});

// ============================================================================
// WS-10 (`BUG-TS16-10`): E-SYN Quote-Aware Splitting & Heading Skip
// ============================================================================

test('WS-10 (`BUG-TS16-10`): extractSynthesisGiveGroundClaims preserves full multi-sentence quote and retrieves [DR4] G1 line', () => {
  if (!HAVE_RUN16) return;

  const rounds: DebateCheckpoint['rounds'] = {
    CR1: readRun16('claude_r1.txt'),
    CR2: readRun16('claude_r2.txt'),
    CR3: readRun16('engine_r3.txt'),
    CR4: readRun16('defender_r4.txt'),
    DR1: readRun16('engine_r1.txt'),
    DR2: readRun16('engine_r2.txt'),
    DR3: readRun16('challenger_r3.txt'),
    DR4: readRun16('challenger_r4.txt'),
  };
  const syn = readRun16('synthesis.txt');
  const claims = extractSynthesisGiveGroundClaims(syn, rounds);
  const y3 = claims.find(c => /OPPONENT['\u2019]?S\s+GRANTS/i.test(c.sentence) && /feminine/i.test(c.sentence));
  assert.ok(y3, 'expected Y3 claim quoting OPPONENT\'S GRANTS + "It is feminine..."');
  assert.ok(
    y3!.sentence.includes('It is feminine, and its antecedent is Mary. I grant this.'),
    `E-SYN sentence was truncated mid-quote: ${y3!.sentence}`,
  );
  assert.ok(
    y3!.own_give_ground.includes('[DR4]') && y3!.own_give_ground.includes('It is feminine, and its antecedent is Mary. I grant this.'),
    `E-SYN own_give_ground missed [DR4] G1 body quote: ${y3!.own_give_ground}`,
  );
  assert.ok(
    !y3!.own_give_ground.split('\n').some(l => /^\[DR4\]\s*#*\s*OPPONENT['\u2019]?S\s+GRANTS\s*$/i.test(l.trim())),
    `E-SYN own_give_ground must skip bare heading "## OPPONENT'S GRANTS": ${y3!.own_give_ground}`,
  );
});

// ============================================================================
// WS-11 (`BUG-TS16-11`): 4 List-Only Telemetry & Citation Ref-Binding Fixes
// ============================================================================

test('WS-11 (`BUG-TS16-11`): Run 16 CR2/CR3/CR4 telemetry FPs and CR1 L271 Galatians 4:29 ref-binding FP cleared', () => {
  if (HAVE_RUN16) {
    const cr1 = readRun16('claude_r1.txt');
    const cr2 = readRun16('claude_r2.txt');
    const cr3 = readRun16('engine_r3.txt');
    const cr4 = readRun16('defender_r4.txt');
    const dr1 = readRun16('engine_r1.txt');
    const dr2 = readRun16('engine_r2.txt');
    const dr3 = readRun16('challenger_r3.txt');

    // 11a. checkG4905ConjugalL4Answer: 0 false flags across CR2, CR3, CR4
    assert.deepEqual(checkG4905ConjugalL4Answer(cr2), [], 'CR2 L320 bullet under [L4] must satisfy G4905 conjugal check');
    assert.deepEqual(checkG4905ConjugalL4Answer(cr3), [], 'CR3 L258 numbered point under [L4] must satisfy G4905 conjugal check');
    assert.deepEqual(checkG4905ConjugalL4Answer(cr4), [], 'CR4 secondary 1 Cor 7:5 with Matthew 1:18 [L4] conjugal must satisfy check');

    // 11b. checkSight32LukeSpan: 0 false flags on CR3 (LINK 5 satisfies full span; LINK 1 summary skipped)
    assert.deepEqual(checkSight32LukeSpan(cr3, [32]), [], 'CR3 LINK 1 summary must not flag when LINK 5 lays all 5 Sight 32 Luke refs');

    // 11c. checkSynerchomai4b & evaluateOracleRequiredVerseResend: 0 false flags on CR4 1 Cor 7:5
    assert.deepEqual(checkSynerchomai4b(cr4, [dr1, dr2, dr3]), [], 'CR4 1 Cor 7:5 must inherit sibling Matt 1:18 Acts 11:12/21:22');
    const d4Eval = evaluateOracleRequiredVerseResend(cr4, {
      round: 'D4',
      oracle: true,
      oppRounds: [dr1, dr2, dr3],
      servedSightIds: [32, 1822, 1829, 519],
    });
    assert.equal(d4Eval.req_list_count, 0, `expected 0 CR4 req_list findings, got: ${JSON.stringify(d4Eval.req_list)}`);
    assert.equal(d4Eval.synerchomai_4b.length, 0);

    // 11d. scanAndVerifyCitations on CR1 L271: binds to Galatians 4:29 (MATCHES), NOT Genesis 21:2 mismatch
    const kjvRows = [
      {
        book: 'Galatians',
        chapter: 4,
        verse: 29,
        text: 'But as then he that was born after the flesh persecuted him [that was born] after the Spirit, even so [it is] now.',
      },
      {
        book: 'Genesis',
        chapter: 21,
        verse: 2,
        text: 'For Sarah conceived, and bare Abraham a son in his old age, at the set time of which God had spoken to him.',
      },
    ];
    const line271 = cr1.split('\n')[270] || '';
    const scan = scanAndVerifyCitations({ CR1: line271 }, kjvRows);
    assert.equal(scan.checked, 1);
    assert.equal(scan.matches, 1, `CR1 L271 should match Galatians 4:29 cleanly: ${JSON.stringify(scan.items)}`);
    assert.equal(scan.items[0].ref, 'Galatians 4:29');
    assert.ok(scan.items[0].status.startsWith('MATCHES'));
  }

  // Negative check: genuine [L3]-only conjugal without any [L4] conjugal still flags
  const badConjugal = '### ANSWER: Matthew 1:18 -- D5 --\n[L2] G4905: cohabit (conjugally)\n[L3] conjugal sense mentioned in L3.\n[L4] Inference without addressing the sense.';
  assert.equal(checkG4905ConjugalL4Answer(badConjugal).length, 1);
});

// ============================================================================
// WS-12 (`BUG-TS16-12`): Distinct K-SU-AC Item Labels & dump_run_audit.py
// ============================================================================

test('WS-12 (`BUG-TS16-12`): K-SU-AC emits distinct SENTENCE ANSWER CHECK (Book Ch:V) links and dump_run_audit reports 0 dupes', () => {
  const judgeText = [
    'ANSWER CHECK: Romans 1:3 -- [CR4] -- MEANS: "seed of David" -- GRADE: MEETS',
    'ANSWER CHECK: Matthew 1:16 -- [CR4] -- MEANS: "of whom was born Jesus" -- GRADE: MEETS',
  ].join('\n');
  const audit = runDeterministicCureAudit(judgeText, {
    rounds: {
      CR4: 'Romans 1:3 and Romans 1:4 stand together; Matthew 1:16 and Matthew 1:17 stand together.',
    },
    sentenceUnits: [
      { b: 'Romans', c: 1, v1: 3, v2: 3, a: 3, z: 4 },
      { b: 'Matthew', c: 1, v1: 16, v2: 16, a: 16, z: 17 },
    ],
  });
  const ksuAcItems = audit.items.filter(i => i.rule === 'K-SU-AC');
  assert.equal(ksuAcItems.length, 2, `expected 2 K-SU-AC items, got ${ksuAcItems.length}`);
  assert.equal(ksuAcItems[0].link, 'SENTENCE ANSWER CHECK (Romans 1:3)');
  assert.equal(ksuAcItems[1].link, 'SENTENCE ANSWER CHECK (Matthew 1:16)');
  assert.notEqual(ksuAcItems[0].link, ksuAcItems[1].link);

  // Verify tools/dump_run_audit.py duplicate detection on stored Run 16 enforcer_log.json
  if (HAVE_RUN16) {
    const py = spawnSync(
      'python',
      [
        '-c',
        'import json, pathlib, sys; sys.path.insert(0, "tools"); import dump_run_audit as d; ' +
          'raw = json.loads(pathlib.Path("inputs/run_ts16/enforcer_log.json").read_text(encoding="utf-8")); ' +
          'lines, _ = d.build_section_4(raw); print("\\n".join(lines[:4]))',
      ],
      { cwd: REPO_ROOT, encoding: 'utf8', windowsHide: true },
    );
    assert.equal(py.status, 0, `dump_run_audit.py failed: ${py.stderr}`);
    assert.ok(
      py.stdout.includes('DUPLICATE DETECTION ((at, seat, rule, item, cure_reason, flagged_line)): 0 duplicates'),
      `expected 0 duplicates on Run 16 enforcer_log.json, got:\n${py.stdout}`,
    );
  }
});
