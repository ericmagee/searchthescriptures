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
 *   - `WS-2`:  `BUG-TS16-2` + Wave S v2 `F1` -- residual post-send-back stale-line cleanup across
 *              `qwen4max 1414`, `chatgpt 1416`, and `sol 1415` (`FINAL:` stays strictly `DEFENDER | CHALLENGER`
 *              matching `WHICH HOLDS` with `0` `MISSING_FINAL` in `checkKTally`, and syncs on `whichHoldsChanged`
 *              / `movedPairs` for both `syncStandingAndResult: false` and `true`).
 *   - `WS-3`:  `BUG-TS16-3` -- `checkC4Grants` bold `**G1**..**G7**` + next-line `SUPPORTS:` +
 *              nested quotes (inline + stored Run 16 `challenger_r4.txt`, `7/7` PASS, `0` false retry).
 *   - `WS-4`:  `BUG-TS16-4` + Wave S v2 `F2` -- `buildGrantsLists` & `harvestSideGrants` skip
 *              `OPPONENT'S GRANTS`, `OPPONENT'S CONTRADICTIONS`, `GAPS LEFT OPEN`, `G<n> [CR/DR]`,
 *              and nested quotes (`0` false `K-S3` from `DR4`) while preserving Challenger's own
 *              `## LINK n: NARROWED TO: ... I drop ...` heading lines (`3/3` under 12-item cap).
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
import { checkKTally } from '../core/cure.ts';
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
const HAVE_RUN16 =
  process.env.WAVE_S_SKIP_RUN16_FILES !== '1' &&
  fs.existsSync(path.join(RUN16_DIR, 'judge_1415_sol.txt'));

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

test('WS-0: SERVICE_VERSION >= 0.28.0, /api/debate/health 200 OK, 44/44 Vercel mirror byte-identical, Plain csys locked, clean hygiene', async () => {
  assert.match(SERVICE_VERSION, /^0\.(?:2[89]|[3-9]\d+)\.\d+$/);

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
// WS-2 (`BUG-TS16-2` + Wave S v2 `F1`): Residual Stale-Line Cleanup & FINAL Sync
// ============================================================================

test('WS-2 (`BUG-TS16-2` + `F1`): stale-line cleanup, FINAL stays DEFENDER|CHALLENGER (0 MISSING_FINAL), and syncs on whichHoldsChanged with sync=false/true', () => {
  // 2a-inline. qwen4max 1414 shape: D4 moved to UNDERDETERMINED, D5 still broken, CHALLENGER 1 -> 0
  const qwenInline = [
    'WHICH HOLDS: CHALLENGER',
    'BROKEN. D4 and D5 fail at collision; the challenger is prop-dependent.',
    'RESULT: CHALLENGER WINS',
    'CLAUSE: BROKEN-1 -- n=6 w=0 k=1',
    'KEYSTONE: D6 -- BROKEN -- fails because D4 and D5 both break.',
    'DEFENSE STANDING: SELF-SUPPORTED -- L=6 c=0',
    'CONCEDED LINKS: 0',
    'CHALLENGE STANDING: SELF-SUPPORTED -- L=6 c=0',
    'CHALLENGER CONCEDED LINKS: 0',
    'D4 vs C5 (Matthew 1:20): UNDERDETERMINED -- POINT: P4',
    'D5 vs C1 (Matthew 1:18): DEFENDER LINK BROKEN -- POINT: P5',
    'D6 vs C1 (Matthew 1:20): DEFENDER LINK BROKEN -- POINT: P7',
    'RULING -- collision D6 vs C1 -- DEFENDER LINK BROKEN',
    'APPLIED: the record shows the conclusion resting on the knowing D5 asserts and the origin D4 denies, both broken; so DEFENDER LINK BROKEN.',
    'ROUND TALLY',
    'P4 (D4 vs C5): SPLIT -- BASIS: UNDERDETERMINED.',
    'P5 (D5 vs C1): CHALLENGER -- BASIS: D5 breaks.',
    'P7 (D6 vs C1): CHALLENGER -- BASIS: D6 fails with D4 and D5.',
    'TALLY TOTAL: DEFENDER 0 | CHALLENGER 2 | SPLIT 1',
    'FINAL: CHALLENGER',
  ].join('\n');
  const qwenInlineSync = syncPostSendBackJudgmentLines(qwenInline, {
    movedLinks: new Set(['D4', 'C4']),
    movedConcededSides: new Set(['CHALLENGER']),
    origVerdict: 'BROKEN',
  });
  const qiLines = qwenInlineSync.text.split('\n');
  const qiL13 = qiLines.find(l => /^BROKEN\./.test(l)) || '';
  const qiL16 = qiLines.find(l => /^KEYSTONE:\s*D6\s*--\s*BROKEN/.test(l)) || '';
  const qiApp = qiLines.find(l => /^APPLIED:.*origin D4 denies/.test(l)) || '';
  const qiP7 = qiLines.find(l => /^P7\s*\(D6 vs C1\):/.test(l)) || '';
  assert.ok(/\[superseded after send-back recompute \(pkgRCD\):.*D4/.test(qiL13), `inline qwen opening D4 stale not marked: ${qiL13}`);
  assert.ok(/CHALLENGE STANDING is now SELF-SUPPORTED/.test(qiL13), `inline qwen opening stale prop-dependent not marked: ${qiL13}`);
  assert.ok(/\[superseded after send-back recompute \(pkgRCD\):.*D4/.test(qiL16), `inline qwen KEYSTONE D4 stale not marked: ${qiL16}`);
  assert.ok(!/\[superseded[^\]]*\bD5\b/.test(qiL16), `inline qwen KEYSTONE must NOT mark still-broken D5: ${qiL16}`);
  assert.ok(/\[superseded after send-back recompute \(pkgRCD\):.*D4/.test(qiApp), `inline qwen APPLIED D4 stale not marked: ${qiApp}`);
  assert.ok(/\[superseded after send-back recompute \(pkgRCD\):.*D4/.test(qiP7), `inline qwen P7 tally D4 stale not marked: ${qiP7}`);

  // 2b-inline. chatgpt 1416 shape: bare RULING -- P1/P4, KEYSTONE, CHAIN MARKS, D6 APPLIED
  const gptInline = [
    'POINTS AT ISSUE',
    'P1: D1 vs C3 -- AT ISSUE: "seed"',
    'P4: D5 vs C1 -- AT ISSUE: "coming together"',
    'P6: D6 vs C5 -- AT ISSUE: "keystone"',
    'WHICH HOLDS: DEFENDER',
    'RESULT: DEFENDER WINS',
    'CLAUSE: HELD-1 -- n=6 w=0 k=0',
    'KEYSTONE: D6 -- STANDS -- The declared conclusion was not withdrawn; it rests on links broken at P1 and P4.',
    'DEFENSE STANDING: SELF-SUPPORTED -- L=6 c=0',
    'CONCEDED LINKS: 0',
    'CHALLENGE STANDING: SELF-SUPPORTED -- L=6 c=0',
    'CHALLENGER CONCEDED LINKS: 0',
    'D1 vs C3 (Romans 1:3): UNDERDETERMINED -- POINT: P1',
    'D5 vs C1 (Matthew 1:18): UNDERDETERMINED -- POINT: P4',
    'D6 vs C5 (Matthew 1:20): STANDS -- POINT: P6',
    'RULING -- P1 -- DEFENDER LINK BROKEN',
    'APPLIED: D1 failed at P1.',
    'RULING -- P4 -- DEFENDER LINK BROKEN',
    'APPLIED: D5 failed at P4.',
    'RULING -- D6 -- STANDS',
    'APPLIED: D6 holds notwithstanding the broken supporting links D1 and D5.',
    'DEFENDER CHAIN MARK: FOOTED -- D1 and D5 fail at collision.',
    'CHALLENGER CHAIN MARK: FOOTED -- C2 is unexhibited.',
  ].join('\n');
  const gptInlineSync = syncPostSendBackJudgmentLines(gptInline, {
    movedLinks: new Set(['D1', 'D5', 'C2']),
    movedConcededSides: new Set(['DEFENDER', 'CHALLENGER']),
    origVerdict: 'BROKEN',
  });
  const giLines = gptInlineSync.text.split('\n');
  assert.ok(giLines.some(l => /RULING\s*--\s*P1\s*--\s*UNDERDETERMINED\s*\(pkgRCD\)/.test(l)), 'inline bare RULING -- P1 must flip');
  assert.ok(giLines.some(l => /RULING\s*--\s*P4\s*--\s*UNDERDETERMINED\s*\(pkgRCD\)/.test(l)), 'inline bare RULING -- P4 must flip');
  assert.ok(/\[superseded after send-back recompute \(pkgRCD\):/.test(giLines.find(l => /^KEYSTONE:/.test(l)) || ''), 'inline KEYSTONE P1/P4 stale must be marked');
  assert.ok(/\[superseded after send-back recompute \(pkgRCD\):/.test(giLines.find(l => /^DEFENDER CHAIN MARK:/.test(l)) || ''), 'inline DEFENDER CHAIN MARK must be marked');
  assert.ok(/\[superseded after send-back recompute \(pkgRCD\):/.test(giLines.find(l => /^CHALLENGER CHAIN MARK:/.test(l)) || ''), 'inline CHALLENGER CHAIN MARK must be marked');
  assert.ok(/\[superseded after send-back recompute \(pkgRCD\):/.test(giLines.find(l => /^APPLIED:.*notwithstanding the broken supporting links/.test(l)) || ''), 'inline D6 APPLIED must be marked');

  // 2c-inline. Wave S v2 F1: sol 1415 shape (`WHICH HOLDS: DEFENDER`, `RESULT: UNDERDETERMINED`)
  // MUST keep `FINAL: DEFENDER` (NEVER `FINAL: UNDERDETERMINED`!) and pass `checkKTally` with 0 `MISSING_FINAL`
  const solInline = [
    'POINTS AT ISSUE',
    'P1: D4 vs C5 -- AT ISSUE: "origin"',
    'WHICH HOLDS: DEFENDER',
    'RESULT: UNDERDETERMINED',
    'CLAUSE: HELD-1 -- n=6 w=0 k=0',
    'KEYSTONE: D6 -- STANDS',
    'DEFENSE STANDING: PROP-DEPENDENT -- L=6 c=1',
    'CONCEDED LINKS: 1 -- Premise 6 only.',
    'CHALLENGE STANDING: SELF-SUPPORTED -- L=6 c=0',
    'CHALLENGER CONCEDED LINKS: 0',
    'D4 vs C5 (Matthew 1:20): UNDERDETERMINED -- POINT: P1',
    'ROUND TALLY',
    'P1 (D4 vs C5): SPLIT -- BASIS: UNDERDETERMINED.',
    'TALLY TOTAL: DEFENDER 0 | CHALLENGER 0 | SPLIT 1',
    'FINAL: DEFENDER -- [superseded original CHALLENGER after send-back recompute (pkgRCD)]',
    'DEFENDER CHAIN MARK: FOOTED -- D4 and D5 exhibit primary verses; their failure is a failure of fit, not floating inference.',
  ].join('\n');
  const solInlineSync = syncPostSendBackJudgmentLines(solInline, {
    movedLinks: new Set(['D4', 'D5', 'D6']),
    movedConcededSides: new Set(['DEFENDER']),
    origVerdict: 'BROKEN',
  });
  const siLines = solInlineSync.text.split('\n');
  const siFinal = siLines.find(l => /^FINAL:/.test(l)) || '';
  assert.ok(
    /^FINAL:\s*DEFENDER\b/.test(siFinal) && !/^FINAL:\s*UNDERDETERMINED\b/i.test(siFinal),
    `F1: FINAL must stay DEFENDER (matching WHICH HOLDS, never UNDERDETERMINED), got: ${siFinal}`,
  );
  const siTally = checkKTally(solInlineSync.text, { allowMissingForLegacy: false });
  assert.equal(siTally.ok, true, `F1: checkKTally must pass with 0 violations, got: ${JSON.stringify(siTally.violations)}`);
  assert.ok(
    !siTally.violations.some(v => v.code === 'MISSING_FINAL'),
    `F1: checkKTally must never emit MISSING_FINAL, got: ${JSON.stringify(siTally.violations)}`,
  );
  assert.ok(
    /\[superseded after send-back recompute \(pkgRCD\):/.test(siLines.find(l => /^DEFENDER CHAIN MARK:/.test(l)) || ''),
    'inline sol DEFENDER CHAIN MARK stale failure tail must still be marked',
  );

  // 2d-inline. Wave S v2 F1 (Claude W1 exact probe): WHICH HOLDS: CHALLENGER, RESULT: CHALLENGER WINS,
  // FINAL: DEFENDER, triggered ONLY by `whichHoldsChanged: true` -- MUST sync FINAL -> CHALLENGER
  // for BOTH `syncStandingAndResult: false` (pre-Gate) AND `syncStandingAndResult: true` (post-recompute)
  const w1Probe = [
    'POINTS AT ISSUE',
    'P1: D1 vs C1 -- AT ISSUE: "test"',
    'WHICH HOLDS: CHALLENGER',
    'RESULT: CHALLENGER WINS',
    'CLAUSE: BROKEN-1 -- n=1 w=0 k=1',
    'KEYSTONE: D1 -- BROKEN',
    'DEFENSE STANDING: SELF-SUPPORTED -- L=1 c=0',
    'CONCEDED LINKS: 0',
    'CHALLENGE STANDING: SELF-SUPPORTED -- L=1 c=0',
    'CHALLENGER CONCEDED LINKS: 0',
    'D1 vs C1 (Matthew 1:20): DEFENDER LINK BROKEN -- POINT: P1',
    'ROUND TALLY',
    'P1 (D1 vs C1): CHALLENGER -- BASIS: D1 broken.',
    'TALLY TOTAL: DEFENDER 0 | CHALLENGER 1 | SPLIT 0',
    'FINAL: DEFENDER',
  ].join('\n');
  for (const syncStandingAndResult of [false, true]) {
    const res = syncPostSendBackJudgmentLines(w1Probe, {
      whichHoldsChanged: true,
      syncStandingAndResult,
    });
    const fLine = res.text.split('\n').find(l => /^FINAL:/.test(l)) || '';
    assert.ok(
      /^FINAL:\s*CHALLENGER\s*--\s*\[superseded original DEFENDER after send-back recompute \(pkgRCD\)\]$/.test(fLine),
      `F1 (syncStandingAndResult=${syncStandingAndResult}): expected FINAL -> CHALLENGER, got: ${fLine}`,
    );
    const kt = checkKTally(res.text, { allowMissingForLegacy: false });
    assert.equal(kt.ok, true, `F1 (syncStandingAndResult=${syncStandingAndResult}): checkKTally failed: ${JSON.stringify(kt.violations)}`);
  }
  // Also confirm `movedPairs` alone with `syncStandingAndResult: false` triggers Step 5c FINAL sync
  const mpRes = syncPostSendBackJudgmentLines(w1Probe, {
    movedPairs: ['D1 vs C1'],
    syncStandingAndResult: false,
  });
  assert.ok(
    /^FINAL:\s*CHALLENGER\s*--\s*\[superseded original DEFENDER after send-back recompute \(pkgRCD\)\]$/m.test(mpRes.text),
    'F1: movedPairs with syncStandingAndResult=false must still sync FINAL to WHICH HOLDS',
  );

  // Full stored Run 16 replay (runs whenever inputs/run_ts16 is present)
  if (HAVE_RUN16) {
    // 2a. qwen4max 1414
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

    // 2b. chatgpt 1416
    const gptRaw = readRun16('judge_1416_chatgpt.txt');
    const gptSync = syncPostSendBackJudgmentLines(gptRaw, {
      movedLinks: new Set(['D1', 'D5', 'C2']),
      movedConcededSides: new Set(['DEFENDER', 'CHALLENGER']),
      origVerdict: 'BROKEN',
    });
    const gLines = gptSync.text.split('\n');
    assert.ok(gLines.some(l => /RULING\s*--\s*P1\s*--\s*UNDERDETERMINED\s*\(pkgRCD\)/.test(l)), 'chatgpt bare RULING -- P1 card must flip');
    assert.ok(gLines.some(l => /RULING\s*--\s*P4\s*--\s*UNDERDETERMINED\s*\(pkgRCD\)/.test(l)), 'chatgpt bare RULING -- P4 card must flip');
    assert.ok(/\[superseded after send-back recompute \(pkgRCD\):/.test(gLines.find(l => /^KEYSTONE:\s*D6\s*--\s*STANDS/.test(l)) || ''), 'chatgpt L17 KEYSTONE P1/P4 stale not marked');
    assert.ok(/\[superseded after send-back recompute \(pkgRCD\):/.test(gLines.find(l => /^DEFENDER CHAIN MARK:/.test(l)) || ''), 'chatgpt L137 DEFENDER CHAIN MARK not marked');
    assert.ok(/\[superseded after send-back recompute \(pkgRCD\):/.test(gLines.find(l => /^CHALLENGER CHAIN MARK:/.test(l)) || ''), 'chatgpt L138 CHALLENGER CHAIN MARK not marked');
    assert.ok(/\[superseded after send-back recompute \(pkgRCD\):/.test(gLines.find(l => /^APPLIED:.*notwithstanding the broken supporting links/.test(l)) || ''), 'chatgpt L52 D6 APPLIED stale not marked');

    // 2c. sol 1415: F1 -- FINAL stays DEFENDER (matching WHICH HOLDS) with 0 MISSING_FINAL in checkKTally,
    //     and DEFENDER CHAIN MARK stale failure tail is marked superseded
    const solRaw = readRun16('judge_1415_sol.txt');
    const solSync = syncPostSendBackJudgmentLines(solRaw, {
      movedLinks: new Set(['D4', 'D5', 'D6']),
      movedConcededSides: new Set(['DEFENDER']),
      origVerdict: 'BROKEN',
    });
    const sLines = solSync.text.split('\n');
    const sFinal = sLines.find(l => /^FINAL:/.test(l)) || '';
    assert.ok(
      /^FINAL:\s*DEFENDER\b.*\[superseded original CHALLENGER after send-back recompute \(pkgRCD\)\]/.test(sFinal),
      `F1: sol L160 FINAL must stay DEFENDER (never UNDERDETERMINED), got: ${sFinal}`,
    );
    const solKt = checkKTally(solSync.text, { allowMissingForLegacy: false });
    assert.equal(solKt.ok, true, `F1: sol 1415 checkKTally must pass cleanly, got: ${JSON.stringify(solKt.violations)}`);
    const sDefCm = sLines.find(l => /^DEFENDER CHAIN MARK:/.test(l)) || '';
    assert.ok(
      /\[superseded after send-back recompute \(pkgRCD\):/.test(sDefCm),
      `sol L176 DEFENDER CHAIN MARK stale failure tail not marked: ${sDefCm}`,
    );
  }
});

// ============================================================================
// WS-3 (`BUG-TS16-3`): checkC4Grants Bold **G1**..**G7** + Next-Line SUPPORTS:
// ============================================================================

test('WS-3 (`BUG-TS16-3`): checkC4Grants passes bold **G1**..**G7** with next-line SUPPORTS: (inline + stored Run 16 DR4)', () => {
  // Inline self-contained fixture (runs unconditionally on clean checkouts)
  const inCr2 = 'It is feminine, and its antecedent is Mary. I grant this.\nI grant that it names origin.';
  const inCr3 = 'I grant that "loins" reaches descendants many generations later.';
  const inGrants = harvestSideGrants([
    ['CR2', inCr2],
    ['CR3', inCr3],
  ]);
  assert.equal(inGrants.length, 3, `expected 3 inline Defender grants, got ${inGrants.length}`);
  const inDr4 = [
    '## OPPONENT\'S GRANTS',
    '',
    '**G1** [CR2] "It is feminine, and its antecedent is Mary. I grant this."',
    'SUPPORTS: Link 1 (Matthew 1:16 feminine relative pronoun).',
    '',
    '**G2** [CR2] "I grant that it names origin."',
    'SUPPORTS: Link 5 (Matthew 1:20 origin clause).',
    '',
    '**G3** [CR3] "I grant that "loins" reaches descendants many generations later."',
    'SUPPORTS: Link 4 (Hebrews 7:10 remote ancestry).',
  ].join('\n');
  const inCheck = checkC4Grants(inDr4, inGrants, { CR2: inCr2, CR3: inCr3 });
  assert.equal(inCheck.section, true);
  assert.deepEqual(inCheck.missing, []);
  assert.deepEqual(inCheck.misquoted, []);
  assert.equal(inCheck.ok.length, 3);
  assert.equal(inCheck.pass, true);

  const inMissingG2 = inDr4.replace(/\*\*G2\*\*[\s\S]*?(?=\*\*G3\*\*)/, '');
  const inFail = checkC4Grants(inMissingG2, inGrants, { CR2: inCr2, CR3: inCr3 });
  assert.equal(inFail.pass, false);
  assert.deepEqual(inFail.missing, ['G2']);

  // Full stored Run 16 replay
  if (HAVE_RUN16) {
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

    const dr4MissingG2 = dr4.replace(/\*\*G2\*\*[\s\S]*?(?=\*\*G3\*\*)/, '');
    const failCheck = checkC4Grants(dr4MissingG2, grants, { CR1: cr1, CR2: cr2, CR3: cr3, CR4: cr4 });
    assert.equal(failCheck.pass, false);
    assert.deepEqual(failCheck.missing, ['G2']);
  }
});

// ============================================================================
// WS-4 (`BUG-TS16-4` + Wave S v2 `F2`): Skip OPPONENT'S GRANTS, Keep Narrowed Headings
// ============================================================================

test('WS-4 (`BUG-TS16-4` + `F2`): buildGrantsLists and harvestSideGrants skip DR4 OPPONENT\'S GRANTS while preserving ## LINK NARROWED TO headings', () => {
  // Inline self-contained fixture (runs unconditionally on clean checkouts)
  const inDr3 = [
    '# ROUND 3 [DR3]: THE CHALLENGER\'S LINK ROUND',
    '## LINK 1: NARROWED TO: Matthew 1:23 virgin. I drop Jeremiah 31:22 as a description of the conception.',
    '[L4] I grant the row: the verse states A woman shall compass a man.',
    '## LINK 2: NARROWED TO: Luke 3:23 deeming. I drop "the Greek of opinion and not of fact" as a lexical verdict.',
    '## LINK 3: NARROWED TO: Jeremiah 22:30 sentence. I drop the claim that this settles the throne without more.',
  ].join('\n');
  const inDr4 = [
    '# ROUND 4 [DR4]: CLOSING',
    '## OPPONENT\'S GRANTS',
    '**G1** [CR2] "It is feminine, and its antecedent is Mary. I grant this."',
    'SUPPORTS: Link 1.',
    '**G4** [CR3] "I grant that "loins" reaches descendants many generations later."',
    'SUPPORTS: Link 4.',
    '## OPPONENT\'S CONTRADICTIONS',
    'Defender said "I grant this." in [CR2] then denied it.',
    '## GAPS LEFT OPEN',
    'Gap 1: I grant that nothing fills this gap.',
    '---',
    '## LINK 4: NARROWED TO: Hebrews 7:14 tribe. I drop "Heli\'s line is Mary\'s house".',
    'G7 [CR4] "I grant that ginomai stands with both "seed of David" and "woman"."',
  ].join('\n');

  const inHarvestDr3 = harvestSideGrants([['DR3', inDr3]]);
  assert.equal(
    inHarvestDr3.filter(x => /^##\s+LINK\s+[1-3]:\s+NARROWED\s+TO:/i.test(x.text)).length,
    3,
    `F2: harvestSideGrants must preserve all 3 ## LINK 1..3 NARROWED TO headings, got: ${JSON.stringify(inHarvestDr3)}`,
  );
  const inHarvestDr4 = harvestSideGrants([['DR4', inDr4]]);
  assert.equal(inHarvestDr4.length, 1, `F2: DR4 must skip OPPONENT'S GRANTS/CONTRADICTIONS/GAPS/G7 while keeping post-rule ## LINK 4 heading: ${JSON.stringify(inHarvestDr4)}`);
  assert.ok(/^##\s+LINK\s+4:\s+NARROWED\s+TO:/i.test(inHarvestDr4[0].text));

  const inGl = buildGrantsLists({ DR3: inDr3, DR4: inDr4 });
  assert.equal(
    inGl.challengerGrants.filter(x => x.round === 'DR3' && /\bI\s+drop\b/i.test(x.sentence)).length,
    3,
    `F2: buildGrantsLists must preserve all 3 DR3 narrowed "I drop" sentences, got: ${JSON.stringify(inGl.challengerGrants)}`,
  );
  assert.equal(
    inGl.challengerGrants.filter(x => x.round === 'DR4').length,
    1,
    `F2: buildGrantsLists DR4 must skip excluded sections & G7 while keeping ## LINK 4: ${JSON.stringify(inGl.challengerGrants)}`,
  );

  // Full stored Run 16 replay
  if (HAVE_RUN16) {
    const dr1 = readRun16('engine_r1.txt');
    const dr2 = readRun16('engine_r2.txt');
    const dr3 = readRun16('challenger_r3.txt');
    const dr4 = readRun16('challenger_r4.txt');

    // harvestSideGrants on DR4 alone MUST return 0 (DR4's G1..G7 are Defender grants!)
    const dr4Harvested = harvestSideGrants([['DR4', dr4]]);
    assert.equal(dr4Harvested.length, 0, `DR4 OPPONENT'S GRANTS leaked into harvestSideGrants: ${JSON.stringify(dr4Harvested)}`);

    // F2: harvestSideGrants across DR1..DR4 must harvest Challenger's 3 ## LINK 1..3 NARROWED TO headings
    // under the 12-item cap (matching base 4a112268) and 0 DR4 entries
    const chalHarvest = harvestSideGrants([
      ['DR1', dr1],
      ['DR2', dr2],
      ['DR3', dr3],
      ['DR4', dr4],
    ]);
    const narrowedHeadings = chalHarvest.filter(x => /^##\s+LINK\s+[1-3]:\s+NARROWED\s+TO:/i.test(x.text));
    assert.equal(
      narrowedHeadings.length,
      3,
      `F2: expected all 3 Run 16 DR3 ## LINK 1..3 NARROWED TO headings under 12-item cap, got: ${JSON.stringify(chalHarvest)}`,
    );
    assert.equal(chalHarvest.filter(x => x.round === 'DR4').length, 0, 'DR4 must not leak into DR1..DR4 harvestSideGrants');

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
    assert.ok(
      gl.challengerGrants.filter(x => x.round === 'DR3' && /\bI\s+drop\b/i.test(x.sentence)).length >= 3,
      'genuine DR3 Challenger narrowed "I drop" grants must be harvested in buildGrantsLists',
    );
  }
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

test('WS-9 (`BUG-TS16-9`): auditSynthesisChecksSK yields 0 false S-I on "on the challenger\'s" (inline + stored Run 16)', () => {
  // Inline self-contained fixture (runs unconditionally on clean checkouts)
  const inRounds: DebateCheckpoint['rounds'] = {
    CR3:
      'LINK 1 [premise 1]: SUPPORTED.\n' +
      'NOT A REQUIREMENT -- rebuts [DR2]\n' +
      'The flesh\'s origin is David\'s loins and bowels: Romans 1:3.\n' +
      'The infamy is the stigma of breaking the tradition of waiting for the ceremony.',
    DR2: '1. Premise one.',
    DR3: 'LINK 1: NARROWED TO: Matthew 1:23.',
  };
  const inSyn =
    '**How the defence answered.** Every premise on the challenger\'s [DR2] list received an answer carrying layers in [CR3] \u2014 premises 1 through 6, under the label *"LINK 1 [premise 1]: SUPPORTED"*.';
  const inAudited = auditSynthesisChecksSK(inSyn, inRounds);
  const inSiHits = inAudited.checks.filter(c => c.includes('SYNTHESIS CHECK (S-I)'));
  assert.equal(inSiHits.length, 0, `inline expected 0 false S-I, got: ${inSiHits.join(' | ')}`);

  const inBadSyn = 'The challenger wrote in [DR3]: "The infamy is the stigma of breaking the tradition of waiting for the ceremony."';
  const inBadAudit = auditSynthesisChecksSK(inBadSyn, inRounds);
  assert.ok(
    inBadAudit.checks.some(c => c.includes('SYNTHESIS CHECK (S-I)')),
    'inline genuine Defender-words-attributed-to-Challenger must still trigger S-I',
  );

  // Full stored Run 16 replay
  if (HAVE_RUN16) {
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

    const badSyn = 'The challenger wrote in [DR3]: "The infamy is the stigma of breaking the tradition of waiting for the ceremony."';
    const badAudit = auditSynthesisChecksSK(badSyn, rounds);
    assert.ok(
      badAudit.checks.some(c => c.includes('SYNTHESIS CHECK (S-I)')),
      'genuine Defender-words-attributed-to-Challenger must still trigger S-I',
    );
  }
});

// ============================================================================
// WS-10 (`BUG-TS16-10`): E-SYN Quote-Aware Splitting & Heading Skip
// ============================================================================

test('WS-10 (`BUG-TS16-10`): extractSynthesisGiveGroundClaims preserves full multi-sentence quote and retrieves [DR4] G1 line (inline + stored Run 16)', () => {
  // Inline self-contained fixture (runs unconditionally on clean checkouts)
  const inRounds: DebateCheckpoint['rounds'] = {
    CR2: 'It is feminine, and its antecedent is Mary. I grant this.',
    DR3: 'I conceded in [DR3] that my link does not rest on the signet.',
    DR4: [
      '## OPPONENT\'S GRANTS',
      '**G1** [CR2] "It is feminine, and its antecedent is Mary. I grant this."',
      'SUPPORTS: Link 1.',
    ].join('\n'),
  };
  const inSyn =
    'The challenger\'s [DR4] "OPPONENT\'S GRANTS" quotes the defender: *"It is feminine, and its antecedent is Mary. I grant this."* (G1). The challenger itself marks G5 as supporting no link: *"I conceded in [DR3] that my link does not rest on the signet."*';
  const inClaims = extractSynthesisGiveGroundClaims(inSyn, inRounds);
  const inY3 = inClaims.find(c => /OPPONENT['\u2019]?S\s+GRANTS/i.test(c.sentence) && /feminine/i.test(c.sentence));
  assert.ok(inY3, 'inline expected Y3 claim quoting OPPONENT\'S GRANTS + "It is feminine..."');
  assert.ok(
    inY3!.sentence.includes('It is feminine, and its antecedent is Mary. I grant this.'),
    `inline E-SYN sentence was truncated mid-quote: ${inY3!.sentence}`,
  );
  assert.ok(
    inY3!.own_give_ground.includes('[DR4]') &&
      inY3!.own_give_ground.includes('It is feminine, and its antecedent is Mary. I grant this.'),
    `inline E-SYN own_give_ground missed [DR4] G1 body quote: ${inY3!.own_give_ground}`,
  );
  assert.ok(
    !inY3!.own_give_ground.split('\n').some(l => /^\[DR4\]\s*#*\s*OPPONENT['\u2019]?S\s+GRANTS\s*$/i.test(l.trim())),
    `inline E-SYN own_give_ground must skip bare heading "## OPPONENT'S GRANTS": ${inY3!.own_give_ground}`,
  );

  // Full stored Run 16 replay
  if (HAVE_RUN16) {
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
  }
});

// ============================================================================
// WS-11 (`BUG-TS16-11`): 4 List-Only Telemetry & Citation Ref-Binding Fixes
// ============================================================================

test('WS-11 (`BUG-TS16-11`): telemetry FPs and CR1 L271 Galatians 4:29 ref-binding FP cleared (inline + stored Run 16)', () => {
  // Inline self-contained fixtures for ALL 4 sub-fixes (run unconditionally on clean checkouts)
  // 11a-inline: bullet under [L4], numbered point under [L4], secondary 1 Cor 7:5 + Matt 1:18 [L4]
  const inCr2Bullet = [
    '### ANSWER: Matthew 1:18 -- D5 --',
    '[L1] Matthew 1:18: "before they came together"',
    '[L2] synerchomai (G4905): cohabit (conjugally)',
    '[L3] Acts 11:12; Acts 21:22',
    '[L4]',
    '- The conjugal sense in 1 Corinthians 7:5 governs reunion, not Matthew 1:18 taking.',
  ].join('\n');
  assert.deepEqual(checkG4905ConjugalL4Answer(inCr2Bullet), [], 'inline bullet under [L4] must satisfy G4905 check');

  const inCr3Num = [
    '### ANSWER: Matthew 1:18 -- D5 --',
    '[L1] Matthew 1:18: "before they came together"',
    '[L2] synerchomai (G4905): cohabit (conjugally)',
    '[L4] This inference stands on [L1] Matthew 1:18 and [L2] G4905.',
    '**1. The sense "cohabit (conjugally)", answered from the account.**',
    '- The conjugal sense applies to 1 Corinthians 7:5 reunion, not household taking.',
  ].join('\n');
  assert.deepEqual(checkG4905ConjugalL4Answer(inCr3Num), [], 'inline numbered item under [L4] must satisfy G4905 check');

  const inCr4Twin = [
    '### ANSWER: Matthew 1:18 -- D5 --',
    '[L1] Matthew 1:18: "before they came together"',
    '[L2] synerchomai (G4905): cohabit (conjugally)',
    '[L3] Acts 11:12 "accompanied me"; Acts 21:22 "come together"',
    '[L4] The conjugal sense does not force Matthew 1:18 to mean first knowing.',
    '### ANSWER: 1 Corinthians 7:5 -- D5 --',
    '[L1] 1 Corinthians 7:5: "come together again"',
    '[L2] synerchomai (G4905): cohabit (conjugally)',
    '[L3] Matthew 1:24-25',
    '[L4] Marital reunion of husband and wife differs from taking under one roof.',
  ].join('\n');
  assert.deepEqual(checkG4905ConjugalL4Answer(inCr4Twin), [], 'inline secondary 1 Cor 7:5 with Matt 1:18 [L4] conjugal must satisfy G4905 check');

  // 11b-inline: LINK 1 summary mentioning Matt 1:25 + espousal knowing while LINK 5 lays full 5-verse Sight 32 Luke span
  const inCr3Luke = [
    '## LINK 1: SUPPORTED',
    '[L1] Romans 1:3: "made of the seed of David according to the flesh"',
    '[L3] Matthew 1:25: "And knew her not till"; Joseph knew Mary within the espousal (see Link 5).',
    '## LINK 5: SUPPORTED',
    '[L1] Matthew 1:18: "before they came together"; Matthew 1:25: "knew her not till"',
    '[L3] Luke 1:31; Luke 1:34; Luke 1:39; Luke 1:42; Luke 1:43; John 3:6; Luke 1:15; Galatians 4:29; Acts 10:38; Romans 1:3; Romans 1:4.',
    '[L4] Of the Holy Ghost marks covenant origin and anointing; Joseph knew Mary his wife within the espousal between Luke 1:31 and Luke 1:43.',
  ].join('\n');
  assert.deepEqual(checkSight32LukeSpan(inCr3Luke, [32]), [], 'inline LINK 1 summary must not flag when LINK 5 lays all 5 Sight 32 Luke refs');
  const inCr3LukeMissing = [
    '## LINK 5: SUPPORTED',
    '[L1] Matthew 1:25: "And knew her not till"; Luke 1:34: "seeing I know not a man"',
    '[L4] Joseph knew Mary his wife within the espousal without laying the remaining Luke verses.',
  ].join('\n');
  assert.ok(checkSight32LukeSpan(inCr3LukeMissing, [32]).length >= 1, 'inline missing Sight 32 Luke span must still flag');

  // 11c-inline: checkSynerchomai4b & evaluateOracleRequiredVerseResend on twin Matt 1:18 + 1 Cor 7:5
  const inOpp = ['Matthew 1:18 and 1 Corinthians 7:5 use synerchomai (G4905).'];
  assert.deepEqual(checkSynerchomai4b(inCr4Twin, inOpp), [], 'inline 1 Cor 7:5 must inherit sibling Matt 1:18 Acts 11:12/21:22');
  const inD4Eval = evaluateOracleRequiredVerseResend(inCr4Twin, {
    round: 'D4',
    oracle: true,
    oppRounds: inOpp,
    servedSightIds: [32, 1822, 1829, 519],
  });
  assert.equal(inD4Eval.synerchomai_4b.length, 0);

  // 11d-inline: scanAndVerifyCitations CR1 L271 binds to Galatians 4:29 (MATCHES), NOT Genesis 21:2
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
  const inlineCr1L271 =
    '- Galatians 4:29, of Isaac, whose father Abraham is named in Genesis 21:2: "But as then he that was born after the flesh persecuted him [that was born] after the Spirit, even so [it is] now."';
  const inlineScan = scanAndVerifyCitations({ CR1: inlineCr1L271 }, kjvRows);
  assert.equal(inlineScan.checked, 1);
  assert.equal(inlineScan.matches, 1, `inline CR1 L271 should match Galatians 4:29 cleanly: ${JSON.stringify(inlineScan.items)}`);
  assert.equal(inlineScan.items[0].ref, 'Galatians 4:29');
  assert.ok(inlineScan.items[0].status.startsWith('MATCHES'));

  // Negative check: genuine [L3]-only conjugal without any [L4] conjugal still flags
  const badConjugal = '### ANSWER: Matthew 1:18 -- D5 --\n[L2] G4905: cohabit (conjugally)\n[L3] conjugal sense mentioned in L3.\n[L4] Inference without addressing the sense.';
  assert.equal(checkG4905ConjugalL4Answer(badConjugal).length, 1);

  // Full stored Run 16 replay
  if (HAVE_RUN16) {
    const cr1 = readRun16('claude_r1.txt');
    const cr2 = readRun16('claude_r2.txt');
    const cr3 = readRun16('engine_r3.txt');
    const cr4 = readRun16('defender_r4.txt');
    const dr1 = readRun16('engine_r1.txt');
    const dr2 = readRun16('engine_r2.txt');
    const dr3 = readRun16('challenger_r3.txt');

    assert.deepEqual(checkG4905ConjugalL4Answer(cr2), [], 'CR2 L320 bullet under [L4] must satisfy G4905 conjugal check');
    assert.deepEqual(checkG4905ConjugalL4Answer(cr3), [], 'CR3 L258 numbered point under [L4] must satisfy G4905 conjugal check');
    assert.deepEqual(checkG4905ConjugalL4Answer(cr4), [], 'CR4 secondary 1 Cor 7:5 with Matthew 1:18 [L4] conjugal must satisfy check');
    assert.deepEqual(checkSight32LukeSpan(cr3, [32]), [], 'CR3 LINK 1 summary must not flag when LINK 5 lays all 5 Sight 32 Luke refs');
    assert.deepEqual(checkSynerchomai4b(cr4, [dr1, dr2, dr3]), [], 'CR4 1 Cor 7:5 must inherit sibling Matt 1:18 Acts 11:12/21:22');
    const d4Eval = evaluateOracleRequiredVerseResend(cr4, {
      round: 'D4',
      oracle: true,
      oppRounds: [dr1, dr2, dr3],
      servedSightIds: [32, 1822, 1829, 519],
    });
    assert.equal(d4Eval.req_list_count, 0, `expected 0 CR4 req_list findings, got: ${JSON.stringify(d4Eval.req_list)}`);
    assert.equal(d4Eval.synerchomai_4b.length, 0);

    const line271 = cr1.split('\n')[270] || '';
    const scan = scanAndVerifyCitations({ CR1: line271 }, kjvRows);
    assert.equal(scan.checked, 1);
    assert.equal(scan.matches, 1, `CR1 L271 should match Galatians 4:29 cleanly: ${JSON.stringify(scan.items)}`);
    assert.equal(scan.items[0].ref, 'Galatians 4:29');
    assert.ok(scan.items[0].status.startsWith('MATCHES'));
  }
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

  // Inline dump_run_audit.py build_section_4 check (runs unconditionally on clean checkouts)
  const pyInline = spawnSync(
    'python',
    [
      '-c',
      'import sys; sys.path.insert(0, "tools"); import dump_run_audit as d; ' +
        'rows = [' +
        '{"at":"E-GATE","seat":"sol","rule":"K-SU-AC","item":"SENTENCE ANSWER CHECK","cure_reason":"CURED","flagged_line":"Romans 1:3"},' +
        '{"at":"E-GATE","seat":"sol","rule":"K-SU-AC","item":"SENTENCE ANSWER CHECK","cure_reason":"CURED","flagged_line":"Matthew 1:16"}' +
        ']; ' +
        'lines, _ = d.build_section_4(rows); print("\\n".join(lines[:4]))',
    ],
    { cwd: REPO_ROOT, encoding: 'utf8', windowsHide: true },
  );
  assert.equal(pyInline.status, 0, `inline dump_run_audit.py failed: ${pyInline.stderr}`);
  assert.ok(
    pyInline.stdout.includes('DUPLICATE DETECTION ((at, seat, rule, item, cure_reason, flagged_line)): 0 duplicates'),
    `inline dump_run_audit should distinguish rows by flagged_line, got:\n${pyInline.stdout}`,
  );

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
