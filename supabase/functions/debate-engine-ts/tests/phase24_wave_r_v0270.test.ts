/**
 * Phase 24 -- Wave R (`debate-engine-ts v0.27.0`, strictly offline) Verification Suite
 *
 * Covers ALL 10 TS Run 15 (`ODV1-mxirk4mb-0sy9hq7x`) code defects (`BUG-TS15-1..10`),
 * Operator Four-Layer Prompt & Enforcement Alignment (`BUG-TS15-11` / `DECISION-TS15-1`,
 * 2026-12-11 05:14:24 CST), Claude `WALL-15214` Wave R v2 fixes (1-3), and Operator Enforcer
 * Copy 2 / Failover Roster (`05:54`/`06:00 CST`):
 *   - `WR-0`:  `SERVICE_VERSION === '0.27.0'`, `/api/debate/health 200 OK`, `44/44` Vercel mirror
 *              byte-identical, Plain Challenger `csys` locked (`9,419` B / `e351ff95d1994608`),
 *              Rulings 382/383 isolation, `0` raw em/en dashes, `0` CR, `0` operator name,
 *              `0` `04.0` reasoning keys, `0` `node:*` imports in runtime files.
 *   - `WR-1`:  `BUG-TS15-1` -- `P<n>:` collision prefix parity (`scanSck624SelfCheck`, `P.COLLISION`,
 *              `parseCols` / `extractPairGradesFromText`, `POINTS AT ISSUE` guard) + `deferredLateGateGids`
 *              reconciliation in `runRereadAndGate` (cured `LATE_SCK624` credits back primary-Gate HARD E-SCK).
 *   - `WR-2`:  `BUG-TS15-2` -- `2a` quoted opponent grants skipped in `harvestSideGrants`, `2b` optional `--`
 *              & nested quotes in `checkC4Grants`, `2c` JSON-unwrapped unprefixed `K-S3` `TOUCHES NO LINK`
 *              1-to-1 matching in `evaluateCureReplySubstance` (blocking `RULING` cards from satisfying `K-S3`).
 *   - `WR-3`:  `BUG-TS15-3` -- `K-F` `PRESSED:` pair validation (right pair CURED, typo pair UNCURED) &
 *              `K-FCR3` `[CR4]`/`[DR4]` close-round evidence support.
 *   - `WR-4`:  `BUG-TS15-4` -- `krulText` JSON-unwrap in `collectMovedLinksBetweenTexts`,
 *              `collectChangedAnswerChecksBetweenTexts`, `collectMovedConcededSidesBetweenTexts` +
 *              `STALE_TAIL_ZERO_CONCEDED_PROSE_RE` (`Premises 2, 5, and 6 are counted` / `C1's unexhibited ...`).
 *   - `WR-5`:  `BUG-TS15-5` -- `mExplicitA` hyphenated `Defender-listed Premise N` / `Challenger-listed Premise N`
 *              RULING card sync (`SPARED (pkgRCD)`).
 *   - `WR-6`:  `BUG-TS15-6` -- `stripGrantLabelsForStrongs` (`G1..G7` masked, genuine `G5` kept),
 *              analogy-tail strip in `extractExplicitVersesForStrongTag` (OT/NT true mismatches preserved),
 *              24-verse ranges + `maxCi` stop + stacked sibling `[L2]` skip + gloss-matched `[L3]` below +
 *              block-level `contrastExcl` (`WN-7c` parity).
 *   - `WR-7`:  `BUG-TS15-7` -- `gateEvaluateReply` `vp1Oor2024` enforcement BEFORE `CHANGE TO` apply on `E-OOR`
 *              items (`origRule` preserved through `dedupNotAppliedGateItems`).
 *   - `WR-8`:  `BUG-TS15-8` -- `syncOpeningVerdictProse` strips no-op `(superseded original <X> summary ...)`
 *              when `newVerdict === origWord`.
 *   - `WR-9`:  `BUG-TS15-9` -- `auditSynthesisChecksSK` handles parenthetical speaker qualifiers between
 *              `[CR3]` and opening quote (`0` `S-I` FP while preserving real `S-I` and `S-C`).
 *   - `WR-10`: `BUG-TS15-10` -- `10a` per-`(seat, rule)` deduplicated `ENFORCER_FOLLOWUP` rows, `10b`
 *              `CURE_META_ONLY_RE` filter & structured `K-S3` followup items, `10c` split `LINK N` sub-header
 *              merge in `checkSight32LukeSpan`, `10d` `FORWARD_CITE_RE` -> `REVERSE_CITE_RE` yield in
 *              `scanAndVerifyCitations`.
 *   - `WR-11`: `BUG-TS15-11` / `DECISION-TS15-1` -- Symmetric Four-Layer alignment across debater, judge,
 *              posture, enforcer, reread, and send-back prompts (`[L1]` = 1 scripture, `[L2]` = Hebrew/Greek
 *              of that `[L1]` scripture, `[L3]` = supporting scriptures, `[L4]` = footed inference),
 *              Triple-Copy Mirror Lock, `applyDraftRulebookPatches`, `checkEnforcerFourLayerSubstance`
 *              multi-verse `[L1]` rejection, and `auditLayerFormTelemetry` list-only telemetry.
 *   - `WR-12`: Optional full on-disk Run 15 archive replay (`inputs/run_ts15/*`, skipped only if absent).
 *
 * Run:
 *   node --experimental-strip-types --test supabase/functions/debate-engine-ts/tests/phase24_wave_r_v0270.test.ts
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { SERVICE_VERSION } from '../core/contracts.ts';
import { evaluateCureReplySubstance } from '../core/cure.ts';
import {
  dedupNotAppliedGateItems,
  gateEvaluateReply,
  scanSck624SelfCheck,
  type GateItemSpec,
} from '../core/gate.ts';
import {
  checkEnforcerFourLayerSubstance,
  collectChangedAnswerChecksBetweenTexts,
  collectMovedConcededSidesBetweenTexts,
  collectMovedLinksBetweenTexts,
  runEnforcerAudit,
  runLateGateEvaluate,
  runRereadAndGate,
  syncPostSendBackJudgmentLines,
} from '../core/panel_pipeline.ts';
import { REV49_ORACLE_HARDENING_DIRECTIVE } from '../core/prompt_rules.ts';
import { readLine } from '../core/rl.ts';
import {
  auditLayerFormTelemetry,
  checkSight32LukeSpan,
} from '../core/round_audit.ts';
import { syncOpeningVerdictProse } from '../core/sendback.ts';
import { handleRequest } from '../index.ts';
import { createInitialCheckpoint } from '../orchestrator/runner.ts';
import {
  BACKUP_ENFORCER_ROSTER,
  PRIMARY_ENFORCER_ROSTER,
  selectBackupEnforcer,
  stageAcceptPosture,
  stageResolveSeats,
} from '../orchestrator/stages_intake.ts';
import type {
  DebateCheckpoint,
  LlmCallRequest,
  LlmCallResponse,
  OrchestratorTransports,
} from '../orchestrator/types.ts';
import {
  PANEL_CALL_TIMEOUT_MS,
  PANEL_PRIMARY_CALL_TIMEOUT_MS,
  PANEL_RESERVE_SUB_STEP_BUDGET_MS,
  resolveEnforcerFailoverChain,
  stageEarlyAlternate,
  stagePanelJudging,
  stagePanelReserveSub,
} from '../orchestrator/stages_panel.ts';
import {
  createLiveLlmTransport,
  DEFAULT_PROVIDER_URLS,
  ProviderResponseError,
} from '../orchestrator/transports.ts';
import {
  auditSynthesisChecksSK,
  checkC4Grants,
  extractExplicitVersesForStrongTag,
  extractStrongsFromTexts,
  extractVersesForStrongTag,
  harvestSideGrants,
  ROUND_STEP_DEADLINE_MS,
  scanAndVerifyCitations,
  stageGrounding,
  stageSingleRound,
  stripGrantLabelsForStrongs,
} from '../orchestrator/stages_rounds.ts';
import type { JudgeSeatOutcome, ModelSeatConfig } from '../orchestrator/types.ts';
import {
  buildInitSystemPrompts,
  buildRoundUserPrompt,
  EXPECTED_PLAIN_CSYS_LENGTH,
  EXPECTED_PLAIN_CSYS_SHA256_16,
  POSTURE_PART2 as INTAKE_POSTURE_PART2,
  POSTURE_PROMPT,
  REV50_CH_BURDEN,
  REV50_DEF_BURDEN,
  REV50_DEF_R22,
  REV50_GUARDHOLD,
  REV50_LAYER,
  REV50_ORACLE9,
  REV50_PROVE,
  REV50_PROVE9,
  REV50_TEXTAUTH,
} from '../prompts/intake_prompts.ts';
import {
  applyDraftRulebookPatches,
  buildSendBackUserPrompt,
  ENFORCER_FOLLOWUP_SYS,
  JUDGE_ENFORCER_JAGR,
  JUDGE_ENFORCER_RULES,
  JUDGE_ENFORCER_SYS,
  JUDGE_ENFORCER_USER_ROLE_REMINDER,
  PANEL_JUDGE_SYS_BASE,
  PANEL_METHOD_TOP,
  POSTURE_PART2 as PANEL_POSTURE_PART2,
  REREAD_HEAD,
} from '../prompts/panel_prompts.ts';
import { sanitizeProviderRequest } from '../schemas/provider_adapter.ts';

const THIS_DIR = path.dirname(fileURLToPath(import.meta.url));
const ENGINE_ROOT = path.resolve(THIS_DIR, '..');
const REPO_ROOT = path.resolve(ENGINE_ROOT, '..', '..', '..');
const VERCEL_ENGINE_ROOT = path.join(REPO_ROOT, 'vercel-dashboard', 'engine');
const RUN15_DIR = path.join(REPO_ROOT, 'inputs', 'run_ts15');
const HAVE_RUN15 = fs.existsSync(path.join(RUN15_DIR, 'removed_qwen4max.txt'));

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

// ============================================================================
// WR-0: Version, Health, 44/44 Mirror Parity, Plain csys Lock, Hygiene
// ============================================================================

test('WR-0: SERVICE_VERSION >= 0.27.4, /api/debate/health 200 OK, 44/44 Vercel mirror byte-identical, Plain csys locked (9407/e351ff95d1994608), clean hygiene', async () => {
  assert.match(SERVICE_VERSION, /^0\.(?:27\.[4-9]\d*|2[89]\.\d+|[3-9]\d+\.\d+)$/);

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
  }

  // Rulings 382/383: Plain Challenger csys locked byte-for-byte with ZERO corpus/DG/sight leaks
  const built = buildInitSystemPrompts({
    topic: 'Test topic',
    defenderProfile: 'oracle',
    challengerProfile: 'plain',
    guardsText: '\n\nACTIVE DRIFT GUARDS:\n[GUARD #8 CRITICAL] Biological Father',
    conclusionsText: 'HELD CONCLUSIONS (LIVE RECORD):\nS-32 [SIGHT/SEALED]: sample',
    tensionsText: '',
  });
  assert.equal(built.csys.length, EXPECTED_PLAIN_CSYS_LENGTH);
  assert.equal(EXPECTED_PLAIN_CSYS_LENGTH, 9407);
  assert.equal(sha256_16(built.csys), EXPECTED_PLAIN_CSYS_SHA256_16);
  assert.equal(EXPECTED_PLAIN_CSYS_SHA256_16, 'e351ff95d1994608');
  assert.equal(/\bDG-8\b|GUARD HOLD|Sight\s+\d+|kb_sights|kb_conclusions/i.test(built.csys), false);

  // Hygiene across ALL Wave R touched files
  const nameRe = new RegExp(['er', 'ic', '\\s+ma', 'gee'].join(''), 'i');
  const reasoningRe = /\b(?:reasoning_effort|thinking_budget|thinking_config)\b/i;
  const waveRFiles = [
    'core/contracts.ts',
    'core/cure.ts',
    'core/gate.ts',
    'core/panel_pipeline.ts',
    'core/prompt_rules.ts',
    'core/rl.ts',
    'core/round_audit.ts',
    'core/sendback.ts',
    'orchestrator/stages_intake.ts',
    'orchestrator/stages_panel.ts',
    'orchestrator/stages_rounds.ts',
    'prompts/intake_prompts.ts',
    'prompts/panel_prompts.ts',
  ];
  for (const rel of waveRFiles) {
    const raw = fs.readFileSync(path.join(ENGINE_ROOT, rel), 'utf8');
    assert.equal(raw.includes('\u2014'), false, `raw em dash in ${rel}`);
    assert.equal(raw.includes('\u2013'), false, `raw en dash in ${rel}`);
    assert.equal(raw.includes('\r'), false, `CRLF in ${rel}`);
    assert.equal(/\bfrom\s+['"]node:/.test(raw), false, `node:* import in ${rel}`);
    assert.equal(nameRe.test(raw), false, `operator name in ${rel}`);
    assert.equal(reasoningRe.test(raw), false, `04.0 reasoning key in ${rel}`);
  }
});

// ============================================================================
// WR-1 (BUG-TS15-1): P<n>: collision prefix parity & deferredLateGateGids
// ============================================================================

test('WR-1 (BUG-TS15-1): P<n>:-prefixed collision lines parse cleanly without false E-KSC, POINTS AT ISSUE stays excluded, and cured LATE_SCK624 credits back primary-Gate HARD E-SCK', () => {
  const prefixedReasoning = [
    'BROKEN -- The defense breaks on D3.',
    'POINTS AT ISSUE',
    'P1: D1 vs C1 -- DEFENDER: "Joseph is named" ([L1] Luke 2:48) -- CHALLENGER: "as was supposed" ([L1] Luke 3:23) -- AT ISSUE: "Who is the father?"',
    'P3: D3 vs C3 -- DEFENDER: "within the espousal" ([L1] Matthew 1:18) -- CHALLENGER: "before they came together" ([L1] Matthew 1:18) -- AT ISSUE: "Does Matthew 1:18 exclude union?"',
    'RESULT: UNDERDETERMINED -- Neither side holds a self-supported win.',
    'CLAUSE: BROKEN-1 -- n=6 w=0 k=1',
    'KEYSTONE: D6 -- STANDS -- stands on seed chain.',
    'DEFENSE STANDING: PROP-DEPENDENT -- L=6 c=1',
    'CONCEDED LINKS: 1 -- Premise 3: UNEXHIBITED.',
    'CHALLENGE STANDING: PROP-DEPENDENT -- L=6 c=1',
    'CHALLENGER CONCEDED LINKS: 1 -- Premise 1: UNEXHIBITED.',
    'COLLISION POINTS',
    'P1: D1 vs C1 (Luke 2:48): UNDERDETERMINED -- open -- POINT: P1 -- GROUND: [L1] Luke 2:48 "thy father and I" -- ANSWER ROUND: CR3',
    'P3: D3 vs C3 (Matthew 1:18): DEFENDER LINK BROKEN -- broken -- POINT: P3 -- GROUND: [L1] Matthew 1:18 "before they came together" | [L3] Matthew 1:25 "knew her not till" -- DECIDES [L4]: "breaks D3" -- FROM: [L1] Matthew 1:18 | [L3] Matthew 1:25 -- MEETS: [CR3] "coming under one roof" -- WHY IT FAILS: [L1] Matthew 1:18',
    'D2: STANDS -- GROUND: unchallenged.',
    'D4: STANDS -- GROUND: unchallenged.',
    'D5: STANDS -- GROUND: unchallenged.',
    'D6: STANDS -- GROUND: unchallenged.',
  ].join('\n');

  // 1. scanSck624SelfCheck counts k=1 cleanly on P3: D3 vs C3 (0 false E-KSC!)
  const sck = scanSck624SelfCheck(prefixedReasoning);
  assert.equal(sck.filter(x => x.rule === 'E-KSC').length, 0, `unexpected E-KSC: ${JSON.stringify(sck)}`);

  // 2. readLine (P.COLLISION) parses P3: D3 vs C3 and does NOT classify POINTS AT ISSUE as COLLISION
  const parsedCol = readLine(
    'P3: D3 vs C3 (Matthew 1:18): DEFENDER LINK BROKEN -- broken -- POINT: P3 -- GROUND: [L1] Matthew 1:18 "before they came together"',
  );
  assert.equal(parsedCol.form, 'COLLISION', `readLine must accept P3: prefix, got ${JSON.stringify(parsedCol)}`);
  assert.equal((parsedCol.f as Record<string, unknown>)?.pair, 'D3 vs C3');
  assert.equal((parsedCol.f as Record<string, unknown>)?.grade, 'DEFENDER LINK BROKEN');

  const parsedPai = readLine(
    'P1: D1 vs C1 -- DEFENDER: "Joseph is named" ([L1] Luke 2:48) -- CHALLENGER: "as was supposed" ([L1] Luke 3:23) -- AT ISSUE: "Who is the father?"',
  );
  assert.notEqual(parsedPai.form, 'COLLISION', 'POINTS AT ISSUE P1: line must NOT be misparsed as a collision line');

  // 3. runRereadAndGate reconciles deferredLateGateGids when Late Gate cures LATE_SCK624
  const badClauseBefore = prefixedReasoning.replace('CLAUSE: BROKEN-1 -- n=6 w=0 k=1', 'CLAUSE: HELD-1 -- n=6 w=0 k=0');
  const rrRes = runRereadAndGate(
    { seat: 'seat_p', raw_text: badClauseBefore, removed: false, drv_items: [], drv_uncured: 0 } as unknown as JudgeSeatOutcome,
    [],
    null,
    'GATE: G1 || CHANGE TO: CLAUSE: BROKEN-1 -- n=6 w=0 k=1 || Actual k is 1 from P3: D3 vs C3 DEFENDER LINK BROKEN.',
    [],
    'ODV1-wr1-test',
    'panel',
    { rounds: { CR1: 'test', DR1: 'test' } },
  );
  const pOut = rrRes.outcome;
  assert.equal(pOut.removed, false, 'seat_p must NOT be falsely removed after curing P3: CLAUSE');
  assert.equal(pOut.drv_uncured, 0, `expected 0 uncured after Gate cure, got ${pOut.drv_uncured}`);

  // 4. WALL-15214 Fix 3: Late-Gate credit is strictly keyed by exact parent `gid`!
  //    Two REAL same-rule HARD `E-GCA` items (`GCA_PAIR|D1 vs C1` and `GCA_PAIR|D3 vs C3`):
  //    - `D1 vs C1` answered `KEEP` (uncured, NOT deferred)
  //    - `D3 vs C3` answered `CHANGE TO` into a still-disagreeing grade (`UNDERDETERMINED` vs `DEFENDER LINK BROKEN`),
  //      which queues `LATE_SCK624|E-GCA` carrying exact `parent_gid` of `D3 vs C3` ONLY!
  //    - Curing the Late Gate item credits ONLY `D3 vs C3` (`-1`), leaving the unrelated same-rule `KEEP` uncured (`drv_uncured === 1`, `removed === true`)!
  const dualGcaText = [
    'BROKEN -- Defense breaks.',
    'RESULT: UNDERDETERMINED -- neither side wins.',
    'CLAUSE: BROKEN-1 -- n=6 w=0 k=2',
    'KEYSTONE: D6 -- STANDS -- stands on seed chain.',
    'DEFENSE STANDING: SELF-SUPPORTED -- L=6 c=0',
    'CONCEDED LINKS: 0',
    'CHALLENGE STANDING: SELF-SUPPORTED -- L=6 c=0',
    'CHALLENGER CONCEDED LINKS: 0',
    'COLLISION POINTS',
    'P1: D1 vs C1 (Luke 2:48): STANDS -- line A -- POINT: P1 -- GROUND: [L1] Luke 2:48 -- ANSWER ROUND: CR3',
    'P1: D1 vs C1 (Luke 2:48): DEFENDER LINK BROKEN -- line B -- POINT: P1 -- GROUND: [L1] Luke 2:48 -- ANSWER ROUND: CR3',
    'P3: D3 vs C3 (Matthew 1:18): STANDS -- line C -- POINT: P3 -- GROUND: [L1] Matthew 1:18 -- ANSWER ROUND: CR3',
    'P3: D3 vs C3 (Matthew 1:18): DEFENDER LINK BROKEN -- line D -- POINT: P3 -- GROUND: [L1] Matthew 1:18 -- ANSWER ROUND: CR3',
    'D6: STANDS -- GROUND: unchallenged.',
  ].join('\n');
  const dualSckScan = scanSck624SelfCheck(dualGcaText).filter(s => s.rule === 'E-GCA');
  assert.equal(dualSckScan.length, 2, `expected 2 real E-GCA pairs, got ${JSON.stringify(dualSckScan)}`);
  // Trigger SCK624 scan inside runRereadAndGate via an unrelated cured send-back on D6
  const sbTriggerItems = [{ sid: 'S1', rule: 'E-COL', line: 'D6: STANDS -- GROUND: unchallenged.', reason: 'Confirm D6.' }];
  const sbTriggerReply = 'SEND-BACK: S1 || CHANGE TO: D6: STANDS -- GROUND: unchallenged on seed chain. || Confirmed.';

  const dualPrimary = runRereadAndGate(
    { seat: 'seat_p2', raw_text: dualGcaText, removed: false, drv_items: [], drv_uncured: 0 } as unknown as JudgeSeatOutcome,
    sbTriggerItems,
    sbTriggerReply,
    [
      'GATE: G1 || KEEP || Keeping D1 vs C1 as written.',
      'GATE: G2 || CHANGE TO: P3: D3 vs C3 (Matthew 1:18): UNDERDETERMINED -- line C -- POINT: P3 -- GROUND: [L1] Matthew 1:18 -- ANSWER ROUND: CR3 || Still disagrees with line D.',
    ].join('\n'),
    [],
    'ODV1-wr1-fix3',
    'panel',
    { rounds: { CR1: 'test', DR1: 'test' } },
  );
  const g1Item = dualPrimary.gate_items.find(g => g.gid === 'G1');
  const g2Item = dualPrimary.gate_items.find(g => g.gid === 'G2');
  assert.ok(g1Item && g2Item && g1Item.src === 'E-SCK' && g2Item.src === 'E-SCK', 'both G1 and G2 must be E-SCK E-GCA items');
  const lateGcaItem = dualPrimary.late_gate_items.find(lg => lg.key.startsWith('LATE_SCK624|E-GCA|'));
  assert.ok(lateGcaItem, `expected LATE_SCK624|E-GCA in late_gate_items, got ${JSON.stringify(dualPrimary.late_gate_items)}`);
  assert.equal(lateGcaItem!.parent_gid, 'G2', 'LATE_SCK624 must carry exact CHANGE TO parent gid G2');
  const storedG1 = (dualPrimary.outcome.gate_items || []).find(g => g.gid === 'G1');
  const storedG2 = (dualPrimary.outcome.gate_items || []).find(g => g.gid === 'G2');
  assert.equal(storedG1?.deferred_to_late_gate, undefined, 'unrelated same-rule G1 (KEEP) must NOT be marked deferred');
  assert.equal(storedG2?.deferred_to_late_gate, true, 'CHANGE TO parent G2 MUST be marked deferred');
  assert.equal(dualPrimary.outcome.drv_uncured, 2, 'both G1 and G2 uncured after primary Gate');

  // Cure G2's LATE_SCK624 item -> credits ONLY G2 (-1), leaving same-rule G1 KEEP uncured (`drv_uncured === 1`, `removed === true`)!
  const dualLate = runLateGateEvaluate(
    dualPrimary.outcome,
    dualPrimary.late_gate_items,
    'GATE: G1 || CHANGE TO: P3: D3 vs C3 (Matthew 1:18): DEFENDER LINK BROKEN -- line C -- POINT: P3 -- GROUND: [L1] Matthew 1:18 -- ANSWER ROUND: CR3 || Both P3 lines now agree.',
    [],
    'ODV1-wr1-fix3',
    'panel',
    { CR1: 'test', DR1: 'test' },
  );
  assert.equal(dualLate.outcome.drv_uncured, 1, `curing G2 late item must credit ONLY G2 (leaving unrelated G1 KEEP uncured=1), got ${dualLate.outcome.drv_uncured}`);
  assert.equal(dualLate.outcome.removed, true, 'unrelated same-rule G1 KEEP must still keep seat removed');
  const postG2 = (dualLate.outcome.gate_items || []).find(g => g.gid === 'G2' && !g.late_gate);
  assert.equal(postG2?.late_gate_cured, true, 'parent G2 must be marked late_gate_cured=true');

  // Case B: Solo CHANGE TO parent (no unrelated G1 KEEP) clears drv_uncured cleanly to 0 on Late Gate cure!
  const soloGcaText = dualGcaText.replace(
    'P1: D1 vs C1 (Luke 2:48): STANDS -- line A -- POINT: P1 -- GROUND: [L1] Luke 2:48 -- ANSWER ROUND: CR3\n',
    '',
  );
  const soloPrimary = runRereadAndGate(
    { seat: 'seat_p3', raw_text: soloGcaText, removed: false, drv_items: [], drv_uncured: 0 } as unknown as JudgeSeatOutcome,
    sbTriggerItems,
    sbTriggerReply,
    'GATE: G1 || CHANGE TO: P3: D3 vs C3 (Matthew 1:18): UNDERDETERMINED -- line C -- POINT: P3 -- GROUND: [L1] Matthew 1:18 -- ANSWER ROUND: CR3 || Partial rewrite.',
    [],
    'ODV1-wr1-fix3-solo',
    'panel',
    { rounds: { CR1: 'test', DR1: 'test' } },
  );
  assert.equal(soloPrimary.outcome.drv_uncured, 1);
  assert.equal(soloPrimary.late_gate_items[0]?.parent_gid, 'G1');
  const soloLate = runLateGateEvaluate(
    soloPrimary.outcome,
    soloPrimary.late_gate_items,
    'GATE: G1 || CHANGE TO: P3: D3 vs C3 (Matthew 1:18): DEFENDER LINK BROKEN -- line C -- POINT: P3 -- GROUND: [L1] Matthew 1:18 -- ANSWER ROUND: CR3 || Both P3 lines now agree.',
    [],
    'ODV1-wr1-fix3-solo',
    'panel',
    { CR1: 'test', DR1: 'test' },
  );
  assert.equal(soloLate.outcome.drv_uncured, 0, 'solo deferred CHANGE TO parent must clear to 0 on Late Gate cure');
  assert.equal(soloLate.outcome.removed, false);
});

// ============================================================================
// WR-2 (BUG-TS15-2): Grants Harvest, C4G Outer Quotes, & K-S3 Unprefixed Lines
// ============================================================================

test('WR-2 (BUG-TS15-2): 2a skips quoted opponent grants, 2b handles C4G without -- and nested quotes, 2c matches JSON-unwrapped K-S3 TOUCHES NO LINK and blocks RULING cards', () => {
  // 2a: Defender CR4 quoting Challenger's [DR2] "I grant ..." must NOT harvest phantom Defender grant
  const cr4QuotingOpponent = [
    '## ANSWER: Matthew 1:20 -- D4 --',
    '[L4] [DR2] "I grant that Luke 2:48 calls Joseph thy father, yet Matthew 1:18 still bars union."',
    '[L4] The defender does not concede D4 and stands on the seed chain.',
  ].join('\n');
  assert.equal(harvestSideGrants([['CR4', cr4QuotingOpponent]]).length, 0);

  const cr3GenuineGrant = 'LINK 2: SUPPORTED\n[L4] I grant that Matthew 1:18 says before they came together, and it fits the link.';
  const realGrants = harvestSideGrants([['CR3', cr3GenuineGrant]]);
  assert.equal(realGrants.length, 1);
  assert.equal(realGrants[0].g, 1);

  // 2b: C4G without `--` before SUPPORTS and with inner quotes inside outer quotes
  const c4Text = [
    "## OPPONENT'S GRANTS",
    'G1 [CR3] "I grant that Matthew 1:18 says before they came together, and it fits the link." SUPPORTS C2: leaves the taking distinct from the finding.',
  ].join('\n');
  const c4Res = checkC4Grants(c4Text, realGrants, { CR3: cr3GenuineGrant });
  assert.equal(c4Res.pass, true, `expected C4G pass, got ${JSON.stringify(c4Res)}`);
  assert.deepEqual(c4Res.ok, ['G1']);

  // 2c: K-S3 JSON-unwrapped unprefixed OUT-OF-ROUND CONCESSIONS TOUCHES NO LINK lines match 1-to-1
  const ks3Items = [
    {
      rule: 'K-S3',
      line: 'DEFENDER | [CR2] | "I grant that Matthew 1:18 uses synerchomai in the aorist infinitive"',
      why: 'Grant not addressed as TOUCHES NO LINK or COUNTED.',
    },
    {
      rule: 'K-S3',
      line: 'CHALLENGER | [DR4] | "I concede the angel addresses Joseph as son of David in Matthew 1:20"',
      why: 'Close concession not addressed.',
    },
  ];
  const jsonWrappedReply = JSON.stringify({
    reasoning: [
      'OUT-OF-ROUND CONCESSIONS',
      'DEFENDER | [CR2] | "I grant that Matthew 1:18 uses synerchomai in the aorist infinitive" -- TOUCHES NO LINK: grammatical form alone concedes neither D3 nor D4.',
      'CHALLENGER | [DR4] | "I concede the angel addresses Joseph as son of David in Matthew 1:20" -- TOUCHES NO LINK: acknowledges vocative without surrendering C2.',
    ].join('\n'),
  });
  const evalGood = evaluateCureReplySubstance(ks3Items, jsonWrappedReply);
  assert.equal(evalGood.items.length, 2);
  assert.equal(evalGood.items.every(r => r.status === 'CURED'), true, `expected 2/2 K-S3 CURED, got ${JSON.stringify(evalGood.items)}`);

  // Negative check: RULING card line mentioning similar words MUST NOT satisfy K-S3!
  const rulingOnlyReply = [
    'RULING -- Premise 1 -- SPARED',
    'CLAIM: I grant that Matthew 1:18 uses synerchomai in the aorist infinitive -- TOUCHES NO LINK.',
  ].join('\n');
  const evalBad = evaluateCureReplySubstance([ks3Items[0]], rulingOnlyReply);
  assert.equal(evalBad.items[0].status, 'UNCURED', 'RULING card line must NEVER satisfy K-S3');
});

// ============================================================================
// WR-3 (BUG-TS15-3): K-F PRESSED: Pair Validation & K-FCR3 [CR4]/[DR4]
// ============================================================================

test('WR-3 (BUG-TS15-3): K-F accepts PRESSED: only when pair matches (rejects typo pair D5 vs C6 for D4 vs C6) and K-FCR3 accepts [CR4]/[DR4] evidence', () => {
  const rounds = {
    CR3: 'LINK 3: SUPPORTED -- Matthew 1:18 coming together is moving under one roof.',
    CR4: '## ANSWER: Matthew 1:20 -- D4 --\n[L1] Matthew 1:20 "Joseph, thou son of David, fear not to take unto thee Mary thy wife: for that which is conceived in her is of the Holy Ghost."\n[L4] Of the Holy Ghost marks covenant origin, not biological paternity.',
    DR2: 'PRESSED WITH: Matthew 1:18 "before they came together" -- MEANS: excludes prior union.\nPRESSED WITH: Matthew 1:20 "conceived in her is of the Holy Ghost" -- MEANS: excludes a human father.',
  };

  // K-F: matching pair D3 vs C3 passes; mismatched typo pair D5 vs C6 for D4 vs C6 fails
  const kfItems = [
    { rule: 'K-F', link: 'D3 vs C3', line: 'D3 vs C3 (Matthew 1:18): DEFENDER LINK BROKEN', why: 'Missing FORCED block.' },
    { rule: 'K-F', link: 'D4 vs C6', line: 'D4 vs C6 (Matthew 1:20): DEFENDER LINK BROKEN', why: 'Missing FORCED block.' },
  ];
  const kfReply = [
    'K-F (D3 vs C3): CURED -- PRESSED: D3 vs C3 (Matthew 1:18) -- MEANS [DR2]: "excludes prior union" -- ANSWER [CR3]: "coming together is moving under one roof" -- FAILS: "does not exclude prior espousal union."',
    'K-F (D4 vs C6): CURED -- PRESSED: D5 vs C6 (Matthew 1:20) -- MEANS [DR2]: "excludes a human father" -- ANSWER [CR4]: "Of the Holy Ghost marks covenant origin" -- FAILS: "conceived in her names the Spirit."',
  ].join('\n');
  const kfEval = evaluateCureReplySubstance(kfItems, kfReply, { rounds });
  assert.equal(kfEval.items[0].status, 'CURED', `matching PRESSED D3 vs C3 should pass: ${JSON.stringify(kfEval.items[0])}`);
  assert.equal(kfEval.items[1].status, 'UNCURED', `wrong pair D5 vs C6 for D4 vs C6 must fail: ${JSON.stringify(kfEval.items[1])}`);
  assert.match(kfEval.items[1].why, /D5 vs C6|D4 vs C6|pair/i);

  // K-FCR3: [CR4] close-round citation with ## ANSWER: / cites passes cleanly; bare assertion fails
  const kfcr3Item = {
    rule: 'K-FCR3',
    link: 'D4 vs C6',
    line: 'FORCED: D4 vs C6 -- ANSWER [CR3]: "old"',
    why: 'Cite [CR3] or [CR4] answer.',
  };
  const kfcr3Good = evaluateCureReplySubstance(
    [kfcr3Item],
    'CURED -- D4 vs C6 cites [CR4] ## ANSWER: Matthew 1:20 "Of the Holy Ghost marks covenant origin, not biological paternity."',
    { rounds },
  );
  assert.equal(kfcr3Good.items[0].status, 'CURED', `K-FCR3 [CR4] must pass: ${JSON.stringify(kfcr3Good.items[0])}`);

  const kfcr3Bare = evaluateCureReplySubstance(
    [kfcr3Item],
    'CURED -- D4 vs C6 stands broken because the defender failed.',
    { rounds },
  );
  assert.equal(kfcr3Bare.items[0].status, 'UNCURED', 'bare K-FCR3 reply without [CR3]/[CR4] evidence must fail');
});

// ============================================================================
// WR-4 & WR-5 (BUG-TS15-4 & BUG-TS15-5): JSON-Unwrap Diff Helpers, Stale Tail,
// & Hyphenated `Defender-listed Premise N` / `Challenger-listed Premise N`
// ============================================================================

test('WR-4 & WR-5 (BUG-TS15-4 & BUG-TS15-5): JSON-wrapped judgments detect moved links/ANSWER CHECKs/conceded sides, sync ROUND TALLY + CHAIN MARK stale prose, and sync hyphenated Defender-listed/Challenger-listed Premise RULING cards', () => {
  const beforeReasoning = [
    'BROKEN -- Defense breaks.',
    'RESULT: UNDERDETERMINED -- Both sides have gaps.',
    'CLAUSE: BROKEN-1 -- n=6 w=0 k=1',
    'KEYSTONE: D6 -- STANDS -- stands.',
    'DEFENSE STANDING: PROP-DEPENDENT -- L=6 c=3',
    'CONCEDED LINKS: 3 -- Premise 2: UNEXHIBITED; Premise 5: UNEXHIBITED; Premise 6: UNEXHIBITED.',
    'CHALLENGE STANDING: PROP-DEPENDENT -- L=6 c=1',
    'CHALLENGER CONCEDED LINKS: 1 -- Premise 1: UNEXHIBITED.',
    'COLLISION POINTS',
    'D6 vs C6 (Matthew 1:20): DEFENDER LINK BROKEN -- broken -- POINT: P6 -- GROUND: [L1] Matthew 1:20 "of the Holy Ghost"',
    'ANSWER CHECK: Matthew 1:20 -- [CR4] -- MEANS: "divine paternity" -- ANSWER: "covenant origin" -- MISSES -- "misses"',
    'ANSWER CHECK: Luke 1:35 -- [CR4] -- MEANS: "divine paternity" -- ANSWER: "dio kai back to v.32" -- MEETS -- "meets"',
    'ROUND TALLY',
    'P6 (D6 vs C6): CHALLENGER -- ANSWER CHECKS: DEF 1/2 MEETS, CHAL 1/1 MEETS -- LAYERS: [L1][L2][L3][L4] -- BASIS: Matthew 1:20 missed.',
    'TALLY TOTAL: DEFENDER 0 | CHALLENGER 1 | SPLIT 0',
    'FINAL: CHALLENGER',
    'RULING -- Defender-listed Premise 2 -- UNEXHIBITED',
    'APPLIED: Premise 2 is counted UNEXHIBITED.',
    'RULING -- Challenger-listed Premise 1 -- UNEXHIBITED',
    'APPLIED: Premise 1 is counted UNEXHIBITED.',
    'DEFENDER CHAIN MARK: STRAINED -- Premises 2, 5, and 6 are counted against D6.',
    "CHALLENGER CHAIN MARK: STRAINED -- C1's unexhibited house assumption breaks C1.",
  ].join('\n');

  const afterReasoning = beforeReasoning
    .replace('DEFENSE STANDING: PROP-DEPENDENT -- L=6 c=3', 'DEFENSE STANDING: SELF-SUPPORTED -- L=6 c=0')
    .replace('CONCEDED LINKS: 3 -- Premise 2: UNEXHIBITED; Premise 5: UNEXHIBITED; Premise 6: UNEXHIBITED.', 'CONCEDED LINKS: 0 -- all premises spared.')
    .replace('CHALLENGE STANDING: PROP-DEPENDENT -- L=6 c=1', 'CHALLENGE STANDING: SELF-SUPPORTED -- L=6 c=0')
    .replace('CHALLENGER CONCEDED LINKS: 1 -- Premise 1: UNEXHIBITED.', 'CHALLENGER CONCEDED LINKS: 0 -- all premises spared.')
    .replace('D6 vs C6 (Matthew 1:20): DEFENDER LINK BROKEN', 'D6 vs C6 (Matthew 1:20): UNDERDETERMINED')
    .replace('-- ANSWER: "covenant origin" -- MISSES --', '-- ANSWER: "covenant origin" -- MEETS --');

  const beforeJsonWrapped = JSON.stringify({ verdict_tag: 'BROKEN', reasoning: beforeReasoning });

  // Diff helpers MUST unwrap JSON-wrapped beforeText cleanly!
  const movedLinks = collectMovedLinksBetweenTexts(beforeJsonWrapped, afterReasoning);
  assert.ok(movedLinks.includes('D6'), `expected D6 in movedLinks, got ${JSON.stringify(movedLinks)}`);
  const changedAns = collectChangedAnswerChecksBetweenTexts(beforeJsonWrapped, afterReasoning);
  assert.equal(changedAns.length, 1);
  assert.equal(changedAns[0].side, 'DEF');
  assert.equal(changedAns[0].old_grade, 'MISSES');
  assert.equal(changedAns[0].new_grade, 'MEETS');
  const movedSides = collectMovedConcededSidesBetweenTexts(beforeJsonWrapped, afterReasoning);
  assert.deepEqual(movedSides.sort(), ['CHALLENGER', 'DEFENDER']);

  // syncPostSendBackJudgmentLines syncs P6 DEF 2/2, both hyphenated RULING cards -> SPARED (pkgRCD), and both CHAIN MARK tails!
  const synced = syncPostSendBackJudgmentLines(afterReasoning, {
    movedLinks: new Set(movedLinks),
    changedAnswerChecks: changedAns,
    movedConcededSides: new Set(movedSides),
    rescoreOnMovedLinks: true,
  });
  assert.ok(synced.text.includes('DEF 2/2 MEETS'), 'P6 ROUND TALLY must sync DEF 1/2 -> DEF 2/2 MEETS');
  assert.ok(synced.text.includes('RULING -- Defender-listed Premise 2 -- SPARED (pkgRCD)'), 'Defender-listed Premise 2 card must sync');
  assert.ok(synced.text.includes('RULING -- Challenger-listed Premise 1 -- SPARED (pkgRCD)'), 'Challenger-listed Premise 1 card must sync');
  assert.ok(
    /DEFENDER CHAIN MARK:.*\[superseded after send-back recompute \(pkgRCD\): count is now 0\]/i.test(synced.text),
    'DEFENDER CHAIN MARK stale "Premises 2, 5, and 6 are counted" must be tagged superseded',
  );
  assert.ok(
    /CHALLENGER CHAIN MARK:.*\[superseded after send-back recompute \(pkgRCD\): count is now 0\]/i.test(synced.text),
    "CHALLENGER CHAIN MARK stale \"C1's unexhibited house assumption\" must be tagged superseded",
  );
});

// ============================================================================
// WR-6 (BUG-TS15-6): L2 Extraction, Grant Label Masking, Analogy Strip, Binding
// ============================================================================

test('WR-6 (BUG-TS15-6 + WALL-15214 Fix 1): grant labels masked, analogy tail stripped, stacked [L2] binds ONLY [L1] (never [L3]), and [L3]-only tags mark NOT COUNTED', async () => {
  // 1. Grant label masking vs genuine 1-digit Strong's (Abba G5)
  const dr4Grants = [
    "## OPPONENT'S GRANTS",
    'G1 [CR3] "I grant ..." SUPPORTS C1.',
    'G2 [CR3] "I grant ..." SUPPORTS C2.',
    'G7 [CR3] "I grant ..." SUPPORTS C6.',
    'By G6 and (G3, G4), G1 grants nothing; see G1-G7.',
    '[L2] Abba (G5) at Romans 8:15 means father.',
  ].join('\n');
  assert.equal(stripGrantLabelsForStrongs(dr4Grants).includes('G5'), true);
  const extracted = extractStrongsFromTexts([dr4Grants]);
  assert.deepEqual(extracted, ['G5'], `expected only genuine G5, got ${JSON.stringify(extracted)}`);

  // 2. Analogy-tail strip (`as Genesis 4:1 uses it`) vs genuine OT/NT mismatch (`H2029 at Ruth 4:13`)
  const dr1Analogy = '[L2] G1097 ginosko carries the exact conjugal sense at Luke 1:34, as Genesis 4:1 uses it.';
  assert.deepEqual(extractExplicitVersesForStrongTag(dr1Analogy, 'G1097'), ['Luke 1:34']);
  const dr1OnlyAnalogy = '[L2] G1097 ginosko means knowing a man, as Genesis 4:1 uses it.';
  assert.deepEqual(extractExplicitVersesForStrongTag(dr1OnlyAnalogy, 'G1097'), []);

  const genuineMismatch = '[L2] H2029 harah at Ruth 4:13 means to conceive.';
  assert.deepEqual(extractExplicitVersesForStrongTag(genuineMismatch, 'H2029'), ['Ruth 4:13']);

  // 3. 24-verse range (`Matthew 1:2-16`), `maxCi` stop (`DR1 L104`), & stacked sibling `[L2]` binding STRICTLY `[L1]` (never `[L3]`)
  const rangeRound = '[L1] Matthew 1:2-16: "Abraham begat Isaac ... Joseph the husband of Mary."\n[L2] aner (G435): a man, husband.';
  const g435Refs = extractVersesForStrongTag(rangeRound, 'G435');
  assert.ok(g435Refs.includes('Matthew 1:16'), `24-verse range must include Matthew 1:16, got ${JSON.stringify(g435Refs)}`);

  const forwardStopRound = [
    '[L1] Romans 1:3: "made of the seed of David according to the flesh;"',
    '[L2] sperma (G4690) means seed; compare gennomenon ek sou (Luke 1:35).',
  ].join('\n');
  const g4690Refs = extractVersesForStrongTag(forwardStopRound, 'G4690');
  assert.equal(g4690Refs.includes('Luke 1:35'), false, 'maxCi must block forward bleed into Luke 1:35');
  assert.ok(g4690Refs.includes('Romans 1:3'), `G4690 must bind back to Romans 1:3, got ${JSON.stringify(g4690Refs)}`);

  // WALL-15214 Fix 1: stacked sibling [L2] binds ONLY to governing [L1] (`Isaiah 7:14`), NEVER [L3] (`Isaiah 7:11`)!
  const stackedL1OnlyRound = [
    '[L1] Isaiah 7:14: "Therefore the Lord himself shall give you a sign; Behold, a virgin shall conceive"',
    '[L2] almah (H5959): a lass, virgin.',
    "[L2] 'owth (H226): a signal, sign.",
    '[L3] Isaiah 7:11: "Ask thee a sign of the LORD thy God"',
  ].join('\n');
  const h226Refs = extractVersesForStrongTag(stackedL1OnlyRound, 'H226');
  assert.deepEqual(h226Refs, ['Isaiah 7:14'], `stacked [L2] must bind ONLY to [L1] Isaiah 7:14 (never [L3] Isaiah 7:11), got ${JSON.stringify(h226Refs)}`);

  // WALL-15214 Fix 1: word standing ONLY in [L3] (both bare and inline `at <L3>`) MUST mark NOT COUNTED in stageGrounding!
  const l3OnlyRound = [
    '[L1] Matthew 1:18: "before they came together, she was found with child of the Holy Ghost."',
    '[L2] synerchomai (G4905): to convene.',
    '[L2] katartizo (G2675) at Hebrews 10:5: to fit, frame, prepare.',
    '[L3] Hebrews 10:5: "but a body hast thou prepared me:"',
    '',
    '[L3] Jeremiah 31:22: "for the LORD hath created a new thing in the earth"',
    "[L2] 'owth (H226): a sign, miracle, wonder.",
    '[L3] Isaiah 7:11: "Ask thee a sign of the LORD thy God"',
  ].join('\n');
  assert.deepEqual(extractVersesForStrongTag(l3OnlyRound, 'G4905'), ['Matthew 1:18']);
  assert.deepEqual(extractVersesForStrongTag(l3OnlyRound, 'G2675'), [], 'inline "at [L3]" must NOT bind Hebrews 10:5');
  assert.deepEqual(extractVersesForStrongTag(l3OnlyRound, 'H226'), [], 'bare [L2] beside [L3]-only lines must NOT bind Isaiah 7:11');

  // Wave R v3 (`WALL-15223` FIX 1a): inline "at <verse>" on [L2] binds ONLY when in THIS SAME BLOCK's governing [L1]!
  // (a) Block [L1] Matthew 1:23 with [L2] parthenos (G3933) at Luke 1:27 (not laid anywhere) -> [] (NOT COUNTED)
  const fix1aUnlaid = [
    '[L1] Matthew 1:23: "Behold, a virgin shall be with child, and shall bring forth a son"',
    '[L2] parthenos (G3933) at Luke 1:27: "a maiden; by implication, an unmarried daughter:--virgin."',
  ].join('\n');
  assert.deepEqual(extractVersesForStrongTag(fix1aUnlaid, 'G3933'), [], 'FIX 1a (a): unlaid inline Luke 1:27 must return []');

  // (b) Block [L1] Matthew 1:23 with [L2] almah (H5959) at Isaiah 7:14 where Isaiah 7:14 was [L1] in an EARLIER block -> [] (NOT COUNTED)
  const fix1aEarlierBlock = [
    '## ANSWER: Isaiah 7:14 -- D5 --',
    '[L1] Isaiah 7:14: "Behold, a virgin shall conceive, and bear a son"',
    '[L2] bethulah (H1330): "a virgin"',
    '',
    '## ANSWER: Matthew 1:23 -- D5 --',
    '[L1] Matthew 1:23: "Behold, a virgin shall be with child, and shall bring forth a son"',
    '[L2] almah (H5959) at Isaiah 7:14: "a lass (as veiled or private); damsel, maid, virgin."',
  ].join('\n');
  assert.deepEqual(extractVersesForStrongTag(fix1aEarlierBlock, 'H5959'), [], 'FIX 1a (b): earlier-block [L1] Isaiah 7:14 must return [] inside Matthew 1:23 block');

  // (c) Block [L1] Genesis 22:2 with [L2] monogenes (G3439) at John 1:14 (not that block's [L1]) -> [] (NOT COUNTED)
  const fix1aWrongBlock = [
    '6. STEP: "only begotten"',
    '   PRESSED WITH: John 1:14 "the glory as of the only begotten of the Father"',
    '   [L1] Genesis 22:2: "Take now thy son, thine only son Isaac, whom thou lovest"',
    '   [L2] monogenes (G3439) at John 1:14: "only-born, i.e. sole:--only (begotten, child)."',
  ].join('\n');
  assert.deepEqual(extractVersesForStrongTag(fix1aWrongBlock, 'G3439'), [], 'FIX 1a (c): John 1:14 outside Genesis 22:2 block [L1] must return []');

  // Control: [L1] Matthew 1:23 with [L2] parthenos (G3933) at Matthew 1:23 (and ref-less [L2]) STILL binds ['Matthew 1:23']!
  const fix1aValidInline = [
    '[L1] Matthew 1:23: "Behold, a virgin shall be with child, and shall bring forth a son"',
    '[L2] parthenos (G3933) at Matthew 1:23: "a maiden; by implication, an unmarried daughter:--virgin."',
  ].join('\n');
  const fix1aValidRefless = [
    '[L1] Matthew 1:23: "Behold, a virgin shall be with child, and shall bring forth a son"',
    '[L2] parthenos (G3933): "a maiden; by implication, an unmarried daughter:--virgin."',
  ].join('\n');
  assert.deepEqual(extractVersesForStrongTag(fix1aValidInline, 'G3933'), ['Matthew 1:23'], 'FIX 1a control: same-block [L1] inline Matthew 1:23 must bind');
  assert.deepEqual(extractVersesForStrongTag(fix1aValidRefless, 'G3933'), ['Matthew 1:23'], 'FIX 1a control: ref-less [L2] under [L1] Matthew 1:23 must bind');

  // Wave R v3 (`DEF-WR3-1` / `#2709`): ref-less phraseHits & roundPhraseHits MUST NEVER leak `[L1]` from another block!
  const leak1b = [
    '## ANSWER: Matthew 1:16',
    '[L1] Matthew 1:16: "And Jacob begat Joseph the husband of Mary, of whom was born Jesus, who is called Christ."',
    '',
    '## ANSWER: Acts 10:38',
    '[L1] Acts 10:38: "How God anointed Jesus of Nazareth with the Holy Ghost and with power."',
    '[L2] "anointed" is chrio (G5548); "Christ" is Christos (G5547).',
  ].join('\n');
  const leak1bRefs = extractVersesForStrongTag(leak1b, 'G5547');
  assert.equal(leak1bRefs.includes('Matthew 1:16'), false, `LEAK-1b: G5547 must NOT leak Block 1 Matthew 1:16, got ${JSON.stringify(leak1bRefs)}`);

  const leak1c = [
    '## ANSWER: Isaiah 7:14',
    '[L1] Isaiah 7:14: "Behold, a virgin shall conceive, and bear a son"',
    '',
    '## ANSWER: Matthew 1:23',
    '[L1] Matthew 1:23: "Behold, a virgin shall be with child, and shall bring forth a son"',
    '[L2] parthenos (G3933) at Matthew 1:23; "virgin" is almah (H5959).',
  ].join('\n');
  assert.deepEqual(extractVersesForStrongTag(leak1c, 'H5959'), [], 'LEAK-1c: H5959 in Matt 1:23 block must NOT leak Block 1 Isaiah 7:14');

  const leak2a = [
    '[L1] Matthew 1:23: "Behold, a virgin shall be with child, and shall bring forth a son"',
    '[L2] "conceived" is gennao (G1080).',
    '[L1] Matthew 1:20: "for that which is conceived in her is of the Holy Ghost."',
  ].join('\n');
  const leak2aRefs = extractVersesForStrongTag(leak2a, 'G1080');
  assert.equal(leak2aRefs.includes('Matthew 1:20'), false, `LEAK-2a: G1080 must NOT scan forward into next block Matthew 1:20, got ${JSON.stringify(leak2aRefs)}`);

  const leak2b = [
    '[L1] Isaiah 7:14: "Behold, a virgin shall conceive, and bear a son"',
    '[L2] harah (H2029): to conceive.',
    '[L1] Matthew 1:23: "Behold, a virgin shall be with child, and shall bring forth a son"',
    '[L2] "virgin" is almah (H5959).',
  ].join('\n');
  assert.deepEqual(extractVersesForStrongTag(leak2b, 'H5959'), [], 'LEAK-2b: H5959 in Matt 1:23 block must NOT cross prior [L2] into Isaiah 7:14');

  const cpG = createInitialCheckpoint({
    run_token: 'ODV1-wr6-l3-block',
    topic: 'Fix 1 L3 block check',
    defender: { engine: 'minimax4', profile: 'oracle' },
    challenger: { engine: 'spark', profile: 'plain' },
  });
  cpG.rounds = {
    CR1: stackedL1OnlyRound,
    DR1: l3OnlyRound,
    CR2: fix1aUnlaid,
    DR2: fix1aEarlierBlock,
    CR3: fix1aWrongBlock,
    DR3: fix1aValidInline,
    CR4: `${leak1b}\n\n${leak1c}`,
    DR4: `${leak2a}\n\n${leak2b}`,
  };
  const grounded = await stageGrounding(cpG, {
    llm: { call: async () => ({ text: '', prompt_tokens: 0, completion_tokens: 0 }) },
    db: {
      readJudgeOrder: async () => [],
      readActiveModels: async () => [],
      checkTopicGate: async () => ({ ok: true }),
      readGuardedArsenal: async () => ({ guards: [], conclusions: [], tensions: [] }),
      readRegradeSource: async () => null,
      readVersesByRefs: async () => [],
      readOriginalWords: async () => [
        { book: 'Isaiah', chapter: 7, verse: 14, strongs_number: 'H5959', transliteration: 'almah' },
        { book: 'Isaiah', chapter: 7, verse: 14, strongs_number: 'H226', transliteration: 'owth' },
        { book: 'Isaiah', chapter: 7, verse: 11, strongs_number: 'H226', transliteration: 'owth' },
        { book: 'Matthew', chapter: 1, verse: 18, strongs_number: 'G4905', transliteration: 'synerchomai' },
        { book: 'Hebrews', chapter: 10, verse: 5, strongs_number: 'G2675', transliteration: 'katartizo' },
        { book: 'Matthew', chapter: 1, verse: 23, strongs_number: 'G3933', transliteration: 'parthenos' },
        { book: 'Luke', chapter: 1, verse: 27, strongs_number: 'G3933', transliteration: 'parthenos' },
        { book: 'John', chapter: 1, verse: 14, strongs_number: 'G3439', transliteration: 'monogenes' },
        { book: 'Matthew', chapter: 1, verse: 16, strongs_number: 'G5547', transliteration: 'Christos' },
        { book: 'Acts', chapter: 10, verse: 38, strongs_number: 'G5548', transliteration: 'chrio' },
        { book: 'Matthew', chapter: 1, verse: 20, strongs_number: 'G1080', transliteration: 'gennao' },
      ],
      readLexiconWords: async () => [
        { strongs_number: 'H5959', transliteration: 'almah', anchor_gloss: 'virgin' },
        { strongs_number: 'H226', transliteration: 'owth', anchor_gloss: 'sign' },
        { strongs_number: 'G4905', transliteration: 'synerchomai', anchor_gloss: 'come together' },
        { strongs_number: 'G2675', transliteration: 'katartizo', anchor_gloss: 'prepare' },
        { strongs_number: 'G3933', transliteration: 'parthenos', anchor_gloss: 'virgin' },
        { strongs_number: 'G3439', transliteration: 'monogenes', anchor_gloss: 'only-born' },
        { strongs_number: 'G5547', transliteration: 'Christos', anchor_gloss: 'Christ' },
        { strongs_number: 'G5548', transliteration: 'chrio', anchor_gloss: 'anoint' },
        { strongs_number: 'G1080', transliteration: 'gennao', anchor_gloss: 'beget' },
      ],
      readStrongCounts: async () => [],
      recordDebateRow: async () => ({ recorded: true, id: '1' }),
      recordDebateRowTokens: async () => ({}),
      recordDebateJudgment: async () => ({}),
      recordEnforcerLog: async () => ({}),
      deriveDebateOutcome: async () => ({}),
      markGradingFailed: async () => ({}),
      uploadDriveTranscript: async () => ({ fileId: 'x' }),
    },
  });
  const tags = ((grounded.grounding_full?.l2 as { tags?: Array<{ round: string; status: string; words: Array<{ w: string }> }> })?.tags || []);
  const findTag = (round: string, sn: string) => tags.find(t => t.round === round && t.words.some(w => w.w === sn));
  assert.equal(findTag('CR1', 'H5959')?.status, 'COUNTED', '[L2] H5959 in [L1] Isaiah 7:14 must COUNT');
  assert.equal(findTag('CR1', 'H226')?.status, 'COUNTED', 'stacked [L2] H226 in [L1] Isaiah 7:14 must COUNT');
  assert.equal(findTag('DR1', 'G4905')?.status, 'COUNTED', '[L2] G4905 in [L1] Matthew 1:18 must COUNT');
  assert.equal(findTag('DR1', 'G2675')?.status, 'NOT COUNTED', '[L2] G2675 standing ONLY at [L3] Hebrews 10:5 MUST be NOT COUNTED');
  assert.equal(findTag('DR1', 'H226')?.status, 'NOT COUNTED', '[L2] H226 standing ONLY at [L3] Isaiah 7:11 MUST be NOT COUNTED');
  assert.equal(findTag('CR2', 'G3933')?.status, 'NOT COUNTED', 'FIX 1a (a): G3933 at unlaid Luke 1:27 MUST be NOT COUNTED');
  assert.equal(findTag('DR2', 'H5959')?.status, 'NOT COUNTED', 'FIX 1a (b): H5959 at earlier-block [L1] Isaiah 7:14 inside Matt 1:23 block MUST be NOT COUNTED');
  assert.equal(findTag('CR3', 'G3439')?.status, 'NOT COUNTED', 'FIX 1a (c): G3439 at John 1:14 inside Gen 22:2 block MUST be NOT COUNTED');
  assert.equal(findTag('DR3', 'G3933')?.status, 'COUNTED', 'FIX 1a control: G3933 at same-block [L1] Matthew 1:23 MUST COUNT');
  assert.equal(findTag('CR4', 'G5547')?.status, 'NOT COUNTED', 'DEF-WR3-1 LEAK-1b: G5547 in Acts 10:38 block MUST be NOT COUNTED');
  assert.equal(findTag('CR4', 'H5959')?.status, 'NOT COUNTED', 'DEF-WR3-1 LEAK-1c: H5959 in Matt 1:23 block MUST be NOT COUNTED');
  assert.equal(findTag('DR4', 'G1080')?.status, 'NOT COUNTED', 'DEF-WR3-1 LEAK-2a: G1080 in Matt 1:23 block MUST be NOT COUNTED (never scans forward to Matt 1:20)');
  assert.equal(findTag('DR4', 'H5959')?.status, 'NOT COUNTED', 'DEF-WR3-1 LEAK-2b: H5959 in Matt 1:23 block MUST be NOT COUNTED (never crosses prior [L2] to Isa 7:14)');
});

// ============================================================================
// WR-7 (BUG-TS15-7): Gate E-OOR vp1Oor2024 Enforcement Before Apply
// ============================================================================

test('WR-7 (BUG-TS15-7): gateEvaluateReply rejects non-verbatim E-OOR Gate CHANGE TO via vp1Oor2024 and accepts genuine verbatim quote', () => {
  const deduped = dedupNotAppliedGateItems([
    {
      kind: 'NOT APPLIED',
      sid: 'S1',
      origRule: 'E-OOR',
      lines: ['DEFENDER | [CR2] | "paraphrased sentence"'],
      to: 'DEFENDER | [CR2] | "wrong quote"',
      why: 'vp1Oor2024 failed',
    },
  ]);
  assert.equal(deduped.length, 1);
  assert.equal(deduped[0].origRule, 'E-OOR', 'dedupNotAppliedGateItems must preserve origRule');

  const rounds = {
    CR2: 'The defender states plainly that Matthew 1:18 describes coming together under one roof.',
  };
  const baseText = 'OUT-OF-ROUND CONCESSIONS\nDEFENDER | [CR2] | "paraphrased sentence"';
  const gateItems: GateItemSpec[] = [
    {
      gid: 'G1',
      kind: 'NOT APPLIED',
      origRule: 'E-OOR',
      src: 'E-APPLY S1',
      lines: ['DEFENDER | [CR2] | "paraphrased sentence"'],
      why: 'E-OOR send-back rejected by vp1Oor2024',
    },
  ];

  // Non-verbatim Gate CHANGE TO must be REJECTED (cured: false) and NOT applied to text!
  const badReply =
    'GATE: G1 || CHANGE TO: DEFENDER | [CR2] | "fabricated quote never spoken in round two" || Replacing with round 2 sentence.';
  const badRes = gateEvaluateReply(baseText, gateItems, badReply, rounds);
  assert.equal(badRes.res[0].cured, false, 'non-verbatim E-OOR Gate CHANGE TO must fail vp1Oor2024');
  assert.match(String(badRes.res[0].why || ''), /vp1Oor2024/i);
  assert.equal(badRes.T1.includes('fabricated quote'), false, 'rejected E-OOR line must NOT be written into T1');

  // Genuine verbatim Gate CHANGE TO passes vp1Oor2024 and applies cleanly
  const goodReply =
    'GATE: G1 || CHANGE TO: DEFENDER | [CR2] | "Matthew 1:18 describes coming together under one roof" || Verbatim from [CR2].';
  const goodRes = gateEvaluateReply(baseText, gateItems, goodReply, rounds);
  assert.equal(goodRes.res[0].cured, true, `verbatim E-OOR Gate CHANGE TO should pass: ${JSON.stringify(goodRes.res[0])}`);
  assert.ok(goodRes.T1.includes('Matthew 1:18 describes coming together under one roof'));
});

// ============================================================================
// WR-8 (BUG-TS15-8): Opening VERDICT SUMMARY No-Op Superseded Suffix Strip
// ============================================================================

test('WR-8 (BUG-TS15-8): syncOpeningVerdictProse strips no-op superseded suffix when newVerdict equals original verdict', () => {
  const noOpText =
    'VERDICT SUMMARY: BROKEN (superseded original broken summary after recompute; see RESULT and KEYSTONE)\nRESULT: UNDERDETERMINED -- test.';
  const stripped = syncOpeningVerdictProse(noOpText, 'BROKEN', 'BROKEN');
  assert.equal(stripped.changed, true);
  assert.equal(stripped.text.split('\n')[0], 'VERDICT SUMMARY: BROKEN');

  // Genuine verdict flip (HELD -> BROKEN) still appends superseded notice cleanly
  const flipped = syncOpeningVerdictProse('VERDICT SUMMARY: HELD\nRESULT: UNDERDETERMINED -- test.', 'HELD', 'BROKEN');
  assert.equal(flipped.changed, true);
  assert.match(flipped.text.split('\n')[0], /^VERDICT SUMMARY: BROKEN \(superseded original held summary after recompute/);
});

// ============================================================================
// WR-9 (BUG-TS15-9): Synthesis S-I Parenthetical Speaker Qualifier
// ============================================================================

test('WR-9 (BUG-TS15-9): auditSynthesisChecksSK accepts parenthetical qualifier between [CR3] and quote (0 false S-I) while keeping genuine S-I and S-C', () => {
  const rounds = {
    CR1: 'DECLARED CHAIN\n1. Joseph is named father.',
    DR1: 'Challenger opening.',
    CR2: 'Defender rebuttal.',
    DR2: 'Challenger rebuttal.',
    CR3: 'LINK 1: SUPPORTED -- "I grant that Luke 1:34 expresses Mary had not known a man at that hour."',
    DR3: 'Challenger link round: "the account strictly excludes every human marital union prior to cohabitation."',
    CR4: 'Defender close.',
    DR4: 'Challenger close.',
  };
  const synthGood =
    '2. Concessions: In [CR3] (Defender): "I grant that Luke 1:34 expresses Mary had not known a man at that hour."';
  const resGood = auditSynthesisChecksSK(synthGood, rounds, 'defender');
  assert.equal(
    resGood.checks.some(c => c.includes('S-I')),
    false,
    `parenthetical qualifier must NOT trigger false S-I: ${JSON.stringify(resGood.checks)}`,
  );

  // Genuine wrong-side attribution still triggers S-I, and ungrounded quote triggers S-J
  const synthWrongSide =
    '2. Concessions: In [CR3] (Defender): "the account strictly excludes every human marital union prior to cohabitation."';
  const resWrongSide = auditSynthesisChecksSK(synthWrongSide, rounds, 'defender');
  assert.equal(resWrongSide.checks.some(c => c.includes('S-I')), true, `wrong-side attribution must trigger S-I: ${JSON.stringify(resWrongSide.checks)}`);

  const synthUngrounded =
    '2. Concessions: In [CR3] (Defender): "I completely surrender every single declared link in this debate."';
  const resUngrounded = auditSynthesisChecksSK(synthUngrounded, rounds, 'defender');
  assert.equal(resUngrounded.checks.some(c => c.includes('S-J')), true, `ungrounded quote must trigger S-J: ${JSON.stringify(resUngrounded.checks)}`);
});

// ============================================================================
// WR-10 (BUG-TS15-10): Dedup ENFORCER_FOLLOWUP, K-S3 Meta Filter, Split LINK 3,
// & Citation Reverse-Cite Yield
// ============================================================================

test('WR-10 (BUG-TS15-10): 10a dedups ENFORCER_FOLLOWUP per (seat,rule), 10c merges split LINK 3 sub-headers, 10d yields forward mismatch to reverse match', () => {
  // 10a: 8 K-S3 items on seat_a + 1 K-S3 item on seat_b -> 2 deduplicated rows (1 per seat, carrying exact seat & item count)
  const seatA: JudgeSeatOutcome = {
    seat: 'seat_a',
    raw_text: 'HELD',
    removed: false,
    drv_items: Array.from({ length: 8 }, (_, idx) => ({
      rule: 'K-S3',
      line: `DEFENDER | [CR2] | "grant ${idx + 1}"`,
      why: 'K-S3 followup',
    })),
  } as unknown as JudgeSeatOutcome;
  const seatB: JudgeSeatOutcome = {
    seat: 'seat_b',
    raw_text: 'HELD',
    removed: false,
    drv_items: [{ rule: 'K-S3', line: 'CHALLENGER | [DR4] | "grant 1"', why: 'K-S3 followup' }],
  } as unknown as JudgeSeatOutcome;
  const enfAudit = runEnforcerAudit([seatA, seatB], [], null, 'ODV1-wr10', 'panel', '', {
    skipDeterministicScans: true,
  });
  const followups = enfAudit.logs.filter(l => l.item === 'ENFORCER_FOLLOWUP');
  assert.equal(followups.length, 2, `expected 2 deduplicated rows (1 per seat), got ${followups.length}`);
  assert.equal(followups[0].seat, 'seat_a');
  assert.match(String(followups[0].cure_reason), /8 item/);
  assert.equal(followups[1].seat, 'seat_b');
  assert.equal(followups[1].cure_reason, 'Rev 45 v2 Trim D-d1 K-S3 followup');

  // 10c: Split ## LINK 3: SUPPORTED + ## LINK 3 [premise 4]: SUPPORTED merged cleanly in checkSight32LukeSpan
  const splitLink3 = [
    '## LINK 3: SUPPORTED',
    '[L1] Luke 1:31: "thou shalt conceive in thy womb"',
    '[L3] Luke 1:34: "seeing I know not a man"; Luke 1:39: "went into the hill country with haste"; Luke 1:42: "blessed [is] the fruit of thy womb"; Luke 1:43: "the mother of my Lord".',
    '## LINK 3 [premise 4]: SUPPORTED',
    '[L1] Matthew 1:18: "before they came together, she was found with child of the Holy Ghost."',
    '[L3] Matthew 1:24: "took unto him his wife:"; Matthew 1:25: "And knew her not till she had brought forth her firstborn son:"; John 3:6: "that which is born of the Spirit is spirit."',
    '[L4] Joseph knew Mary his wife within the espousal; of the Holy Ghost is the covenant-origin marker.',
  ].join('\n');
  assert.deepEqual(checkSight32LukeSpan(splitLink3, [32]), [], 'split LINK 3 sub-headers must merge with 0 false findings');

  // 10d: Forward ref Matthew 1:19 followed by prose then reverse-cited quote (Matthew 1:20) yields to Matthew 1:20 MATCHES
  const cr1 =
    'Matthew 1:19 shows Joseph her husband; the angel then tells him "fear not to take unto thee Mary thy wife" (Matthew 1:20) and he "took unto him his wife" (Matthew 1:24).';
  const kjvRows = [
    { book: 'Matthew', chapter: 1, verse: 19, text: 'Then Joseph her husband, being a just man, and not willing to make her a publick example, was minded to put her away privily.' },
    { book: 'Matthew', chapter: 1, verse: 20, text: 'But while he thought on these things, behold, the angel of the Lord appeared unto him in a dream, saying, Joseph, thou son of David, fear not to take unto thee Mary thy wife: for that which is conceived in her is of the Holy Ghost.' },
    { book: 'Matthew', chapter: 1, verse: 24, text: 'Then Joseph being raised from sleep did as the angel of the Lord had bidden him, and took unto him his wife:' },
  ];
  const citeRes = scanAndVerifyCitations(
    { CR1: cr1 },
    kjvRows,
    [
      { book: 'Matthew', chapter: 1, verse: 19, key: 'Matthew 1:19' },
      { book: 'Matthew', chapter: 1, verse: 20, key: 'Matthew 1:20' },
      { book: 'Matthew', chapter: 1, verse: 24, key: 'Matthew 1:24' },
    ],
  );
  assert.equal(citeRes.mismatches, 0, `expected 0 false Matthew 1:19 mismatches, got: ${citeRes.citation_block}`);
  assert.ok(citeRes.matches >= 2, `expected Matthew 1:20 & 1:24 MATCHES, got ${citeRes.matches}`);
});

// ============================================================================
// WR-11 (BUG-TS15-11 / DECISION-TS15-1): Operator Four-Layer Alignment
// ============================================================================

test('WR-11 (DECISION-TS15-1): debater, judge, posture, enforcer, reread, and send-back prompts align on 1-scripture [L1], [L2]-of-[L1], [L3]-supporting; Triple-Copy Mirror Lock, draft patches, E-4L single-verse [L1] gate, and list-only layer telemetry all pass', () => {
  // 1. Debater prompts: 0 multi-verse [L1] instructions remain; symmetric 1-scripture [L1] / [L2]-of-[L1] / [L3]-supporting
  for (const [label, txt] of [
    ['REV50_TEXTAUTH', REV50_TEXTAUTH],
    ['REV50_LAYER', REV50_LAYER],
    ['REV50_PROVE9', REV50_PROVE9],
    ['REV50_ORACLE9', REV50_ORACLE9],
    ['REV50_DEF_BURDEN', REV50_DEF_BURDEN],
    ['REV50_CH_BURDEN', REV50_CH_BURDEN],
    ['REV50_GUARDHOLD', REV50_GUARDHOLD],
    ['REV50_DEF_R22', REV50_DEF_R22],
    ['REV50_PROVE', REV50_PROVE],
    ['REV49_ORACLE_HARDENING_DIRECTIVE', REV49_ORACLE_HARDENING_DIRECTIVE],
  ] as const) {
    assert.equal(txt.includes('another verse of its chapter'), false, `${label} must NOT retain old second-[L1] instruction`);
    assert.equal(txt.includes('inside [L1] or [L3]'), false, `${label} must NOT retain old "inside [L1] or [L3]" instruction`);
  }
  assert.ok(REV50_LAYER.includes('[L1]=1 primary KJV scripture (one verse only'));
  assert.ok(REV50_LAYER.includes('[L2]=Hebrew/Greek of that single [L1] scripture'));
  assert.ok(REV50_LAYER.includes('[L3]=supporting scripture(s) (same chapter or other passages'));
  assert.ok(REV50_PROVE9.includes('never stack multiple verses under [L1]'));
  assert.ok(REV50_PROVE9.includes('it counts only when the word stands in that [L1] verse'));
  assert.ok(REV50_PROVE9.includes('whether from the same chapter or another passage, as its support'));
  // WALL-15214 Fix 2 + WALL-15223 FIX 2a: BOTH copies explicitly name `[L1]` for single pressed verse and `[L3]` for joined Matthew 1:24-25 + other order rows
  const fix2Exact =
    'At any press on Matthew 1:18 or Matthew 1:25, lead the quoted answer with the single pressed verse at [L1] and place the joined sentence Matthew 1:24-25 ("took unto him his wife: And knew her not till she had brought forth her firstborn son") and the order rows other than the pressed verse (of Matthew 1:18, Matthew 1:24, Matthew 1:25) at [L3] FIRST, with the [L4] conclusion following after them and explicitly marked [L4].';
  assert.ok(REV49_ORACLE_HARDENING_DIRECTIVE.includes(fix2Exact), 'core/prompt_rules.ts must carry exact WALL-15214 Fix 2 wording');
  assert.ok(REV50_GUARDHOLD.includes(fix2Exact), 'prompts/intake_prompts.ts must carry exact WALL-15214 Fix 2 wording');

  const d4Oracle = buildRoundUserPrompt({
    roundKey: 'D4',
    topic: 'Test topic',
    dpos: 'YES',
    cpos: 'NO',
    isOracle: true,
    rounds: { DR3: 'Challenger link round.' },
  });
  const d4Plain = buildRoundUserPrompt({
    roundKey: 'D4',
    topic: 'Test topic',
    dpos: 'YES',
    cpos: 'NO',
    isOracle: false,
    rounds: { DR3: 'Challenger link round.' },
  });
  assert.ok(d4Oracle.includes('[L1] the single pressed verse ONLY (one scripture)'));
  assert.equal(d4Oracle.includes('another verse of its chapter'), false);
  assert.equal(d4Plain.includes('ANSWER AT THE PRESSED VERSE.'), false, 'plain defender D4 must still strip Oracle close anchor');

  // 2. Judge, Posture, Enforcer, Reread & Send-Back prompts + Triple-Copy Mirror Lock + Rulings 382/383
  const fourBulletsWaveAm =
    '- [L1] The primary KJV scripture: ONE single KJV verse, quoted exactly with its book, chapter and verse (never stack multiple verses under [L1]).\n' +
    "- [L2] Source language: the Hebrew or Greek word(s) behind THAT single [L1] verse (with Strong's number and lexicon meaning).\n" +
    '- [L3] Supporting scripture: every further KJV verse quoted with its reference to support or contextualize [L1] (same chapter or other passages). [L3] MAX 6 verses.\n' +
    '- Layers 1 to 3 are there only to justify Layer 4. [L4] states your position/inference on [L1], supported by at least two lower layers shown on the line, each linked to the inference. The link is shown by the layers; it is not written inside the [L4] field. [L4] does not justify [L1]. L4 field length MAX is 130 char.';
  const fourBulletsLegacyIntake =
    '- [L1] The primary KJV scripture: ONE single KJV verse, quoted exactly with its book, chapter and verse (never stack multiple verses under [L1]).\n' +
    "- [L2] Source language: the Hebrew or Greek word(s) behind THAT single [L1] verse (with Strong's number and lexicon meaning).\n" +
    '- [L3] Supporting scripture: every further KJV verse quoted with its reference to support or contextualize [L1] (same chapter or other passages).\n' +
    '- [L4] Inference: a conclusion drawn from at least two prior layers ([L1]-[L3]). Layers 1 to 3 are there only to justify Layer 4. Layer 4 does not justify Layer 1.';

  const fourBulletsWaveAoPanelMethod =
    '- [L1] The primary KJV scripture: ONE single KJV verse, quoted exactly with its book, chapter and verse (never stack multiple verses under [L1]).\n' +
    "- [L2] Source language: the Hebrew or Greek word(s) behind THAT single [L1] verse (with Strong's number and lexicon meaning).\n" +
    '- [L3] Supporting scripture: every further KJV verse quoted with its reference to support or contextualize [L1] (same chapter or other passages). [L3] MAX 6 verses.\n' +
    '- Layers 1 to 3 are there only to justify Layer 4. A Layer 4 step exists only when it stands on at least two of the lower layers, shown, with the link from each to the inference. [L4] states your position/inference on [L1], supported by at least two lower layers shown on the line, each linked to the inference. The link is shown by the layers; it is not written inside the [L4] field. [L4] does not justify [L1]. L4 field length MAX is 130 char.';

  // Wave AP (v0.52.0): judge & enforcer prompts reset back to Run 31 (005ac4d) four-layer bullets.
  assert.ok(PANEL_METHOD_TOP.includes(fourBulletsLegacyIntake), 'PANEL_METHOD_TOP must carry Run 31 four-layer bullets');
  for (const [label, txt] of [
    ['PANEL_POSTURE_PART2', PANEL_POSTURE_PART2],
    ['JUDGE_ENFORCER_JAGR', JUDGE_ENFORCER_JAGR],
  ] as const) {
    assert.ok(txt.includes(fourBulletsLegacyIntake), `${label} must carry Run 31 four-layer bullets`);
  }
  for (const [label, txt] of [
    ['INTAKE_POSTURE_PART2', INTAKE_POSTURE_PART2],
    ['POSTURE_PROMPT', POSTURE_PROMPT],
  ] as const) {
    assert.ok(txt.includes(fourBulletsLegacyIntake), `${label} must keep locked intake four-layer bullets`);
  }
  assert.ok(PANEL_JUDGE_SYS_BASE.includes('ONE single quoted KJV verse given with its book, chapter and verse is [L1]'));
  assert.ok(ENFORCER_FOLLOWUP_SYS.includes('[L1] holds one primary KJV verse; [L2] breaks down the Hebrew or Greek of that single [L1] verse; [L3] holds all supporting scriptures.'));
  assert.ok(JUDGE_ENFORCER_SYS.includes('[L1] holds one primary KJV verse; [L2] breaks down the Hebrew or Greek of that single [L1] verse; [L3] holds all supporting scriptures.'));
  assert.ok(JUDGE_ENFORCER_USER_ROLE_REMINDER.includes('[L1] one primary KJV scripture, [L2] Hebrew/Greek of that single [L1] verse & full gloss, [L3] supporting scriptures across the record'));
  assert.ok(JUDGE_ENFORCER_RULES.includes('Put only ONE scripture in [L1]; place every additional supporting verse (same chapter or other passages) in [L3]. Layers 1 to 3 are there only to justify Layer 4. Layer 4 does not justify Layer 1.'));
  assert.ok(REV50_PROVE9.includes('Layers 1 to 3 are there only to justify Layer 4. Layer 4 does not justify Layer 1.'));
  assert.ok(REV50_GUARDHOLD.includes('beside [L3] "Mary thy wife" (Matthew 1:20);'));
  assert.ok(REREAD_HEAD.includes('[L1] one primary verse with quoted KJV words'));
  const sbPrompt = buildSendBackUserPrompt([{ sid: 'S1', rule: 'E-COL', reason: 'sample', four_layer_ok: true }]);
  assert.ok(sbPrompt.includes('Keep [L1] strictly to one primary KJV verse'));

  // Draft rulebook patch anchor stays 100% intact
  const draftPatched = applyDraftRulebookPatches(`${PANEL_METHOD_TOP}\n\n${PANEL_JUDGE_SYS_BASE}`);
  assert.ok(draftPatched.includes('SUPPLIED WORDS:') && draftPatched.includes('PARTIAL-3:'));

  // Rulings 382/383 strict neutrality on ALL panel/enforcer prompts
  const leakRe = /\b(?:DG-(?!61\b)\d+|Sight\s+\d+|kb_sights|kb_conclusions|GUARD\s+HOLD|Joseph|Mary|David|almah|synerchomai)\b/i;
  for (const [label, txt] of [
    ['PANEL_METHOD_TOP', PANEL_METHOD_TOP],
    ['PANEL_JUDGE_SYS_BASE', PANEL_JUDGE_SYS_BASE],
    ['PANEL_POSTURE_PART2', PANEL_POSTURE_PART2],
    ['JUDGE_ENFORCER_SYS', JUDGE_ENFORCER_SYS],
    ['JUDGE_ENFORCER_JAGR', JUDGE_ENFORCER_JAGR],
    ['JUDGE_ENFORCER_USER_ROLE_REMINDER', JUDGE_ENFORCER_USER_ROLE_REMINDER],
    ['JUDGE_ENFORCER_RULES', JUDGE_ENFORCER_RULES],
    ['REREAD_HEAD', REREAD_HEAD],
    ['sbPrompt', sbPrompt],
  ] as const) {
    assert.equal(leakRe.test(txt), false, `Rulings 382/383 violation in ${label}`);
  }

  // 3. Code enforcement: checkEnforcerFourLayerSubstance rejects multi-scripture [L1] and accepts single-scripture [L1]
  const roundsText =
    '[CR1]\nMatthew 1:18 "before they came together, she was found with child"\nMatthew 1:24 "took unto him his wife"\nActs 21:22 "the multitude must needs come together"';
  const kjvMap = new Map<string, string>([
    ['matthew 1:18', 'Now the birth of Jesus Christ was on this wise: When as his mother Mary was espoused to Joseph, before they came together, she was found with child of the Holy Ghost.'],
    ['matthew 1:24', 'Then Joseph being raised from sleep did as the angel of the Lord had bidden him, and took unto him his wife:'],
    ['acts 21:22', 'What is it therefore? the multitude must needs come together: for they will hear that thou art come.'],
  ]);
  const multiL1 = checkEnforcerFourLayerSubstance(
    '[L1] Matthew 1:18 "before they came together" and Matthew 1:24 "took unto him his wife" | [L3] Acts 21:22 "the multitude must needs come together" | [L4] both verses stand together so the adverse break does not follow.',
    'E-COL',
    roundsText,
    kjvMap,
  );
  assert.equal(multiL1.ok, false, 'multi-verse [L1] enforcer DISAGREE must be HELD');
  assert.ok(multiL1.missing.some(m => m.includes('[L1] carries multiple scriptures')));

  const singleL1 = checkEnforcerFourLayerSubstance(
    '[L1] Matthew 1:18 "before they came together" | [L3] Matthew 1:24 "took unto him his wife" and Acts 21:22 "the multitude must needs come together" | [L4] "before they came together" and "took unto him his wife" date household taking.',
    'E-COL',
    roundsText,
    kjvMap,
  );
  assert.equal(singleL1.ok, true, `single-verse [L1] + multi-verse [L3] must PASS: ${singleL1.reason}`);

  // 4. List-only Layer Form Telemetry (symmetric across debaters, zero retries/evictions)
  const badDebaterRound = [
    '## ANSWER: Luke 1:34 -- D4 --',
    '[L1] Luke 1:34-37: "How shall this be, seeing I know not a man?"',
    '[L1] Luke 1:35: "The Holy Ghost shall come upon thee"',
    '[L2] ginosko (G1097): to know.',
    '[L3] Genesis 18:14: "Is any thing too hard for the LORD?"',
    '[L4] Footed inference.',
  ].join('\n');
  const badTel = auditLayerFormTelemetry(badDebaterRound);
  assert.equal(badTel.total_l1_lines, 2);
  assert.equal(badTel.multi_verse_l1_lines, 1);
  assert.equal(badTel.stacked_l1_lines, 1);

  const goodDebaterRound = [
    '## ANSWER: Luke 1:34 -- D4 --',
    '[L1] Luke 1:34: "How shall this be, seeing I know not a man?"',
    '[L2] ginosko (G1097): to know.',
    '[L3] Luke 1:35: "The Holy Ghost shall come upon thee"',
    '[L3] Genesis 18:14: "Is any thing too hard for the LORD?"',
    '[L4] Footed inference.',
  ].join('\n');
  const goodTel = auditLayerFormTelemetry(goodDebaterRound);
  assert.equal(goodTel.total_l1_lines, 1);
  assert.equal(goodTel.multi_verse_l1_lines, 0);
  assert.equal(goodTel.stacked_l1_lines, 0);
});

// ============================================================================
// WR-12: Optional Live Run 15 On-Disk Archive Replay (`inputs/run_ts15/*`)
// ============================================================================

test('WR-12: Real Run 15 archive replay verifies BUG-TS15-1, 2, 3, 4, 5, 6, 8, 9, 10c empirically on stored files', { skip: !HAVE_RUN15 }, () => {
  const read15 = (name: string) => fs.readFileSync(path.join(RUN15_DIR, name), 'utf8');
  const engineR1 = read15('engine_r1.txt');
  const engineR2 = read15('engine_r2.txt');
  const engineR3 = read15('engine_r3.txt');
  const defenderR4 = read15('defender_r4.txt');
  const claudeR1 = read15('claude_r1.txt');
  const claudeR2 = read15('claude_r2.txt');
  const challengerR3 = read15('challenger_r3.txt');
  const challengerR4 = read15('challenger_r4.txt');
  const removedSeatText = read15('removed_qwen4max.txt');
  const synthText = read15('synthesis.txt');

  // BUG-TS15-1: 0 false E-KSC on real Run 15 P1..P6-prefixed removed seat
  const sck = scanSck624SelfCheck(removedSeatText);
  assert.equal(sck.filter(x => x.rule === 'E-KSC').length, 0);

  // BUG-TS15-8: strips no-op superseded broken summary on L12 of real Run 15 removed seat
  const opened = syncOpeningVerdictProse(removedSeatText, 'BROKEN', 'BROKEN');
  assert.ok(opened.text.includes('VERDICT SUMMARY: BROKEN\n') || opened.text.includes('VERDICT SUMMARY: BROKEN'));
  assert.equal(opened.text.includes('(superseded original broken summary after recompute'), false);

  // BUG-TS15-2a & 2b: 0 phantom Defender grants on real defender_r4 + PASS on real challenger_r4 C4G
  // Note operational_doc s27 crossed columns: claude_r1=CR1, claude_r2=CR2, engine_r3=CR3, defender_r4=CR4
  const defR4Grants = harvestSideGrants([['CR4', defenderR4]]);
  assert.equal(defR4Grants.length, 0);
  const allDefGrants = harvestSideGrants([
    ['CR1', claudeR1],
    ['CR2', claudeR2],
    ['CR3', engineR3],
    ['CR4', defenderR4],
  ]);
  const c4g = checkC4Grants(challengerR4, allDefGrants, {
    CR1: claudeR1,
    CR2: claudeR2,
    CR3: engineR3,
    CR4: defenderR4,
  });
  assert.equal(c4g.pass, true);

  // BUG-TS15-6 + WALL-15214 Fix 1 on real Run 15: 0 phantom G1..G7 in DR4, AND DR1 G2675 / DR2 H226 do NOT bind [L3]!
  const dr4Strongs = extractStrongsFromTexts([challengerR4]);
  for (let n = 1; n <= 7; n++) {
    assert.equal(dr4Strongs.includes(`G${n}`), false, `phantom grant label G${n} leaked into DR4 Strongs`);
  }
  const dr1G2675 = extractVersesForStrongTag(engineR1, 'G2675');
  assert.equal(dr1G2675.includes('Hebrews 10:5'), false, `Run 15 DR1 G2675 must NOT bind [L3] Hebrews 10:5, got ${JSON.stringify(dr1G2675)}`);
  const dr2H226 = extractVersesForStrongTag(engineR2, 'H226');
  assert.equal(dr2H226.includes('Isaiah 7:11'), false, `Run 15 DR2 H226 must NOT bind [L3] Isaiah 7:11, got ${JSON.stringify(dr2H226)}`);
  assert.deepEqual(dr2H226, [], `Run 15 DR2 H226 has no [L1] verse in its block, got ${JSON.stringify(dr2H226)}`);
  assert.ok(extractExplicitVersesForStrongTag(claudeR1, 'H2029').includes('Ruth 4:13'), 'Run 15 CR1 H2029 Ruth 4:13 TP preserved');
  assert.ok(extractExplicitVersesForStrongTag(claudeR2, 'H5959').includes('Genesis 24:16'), 'Run 15 CR2 H5959 Genesis 24:16 TP preserved');
  // WALL-15223 FIX 1a on real Run 15 CR2 L125-136 (`H5959` at Isaiah 7:14 inside Matt 1:23 block) & L296-301 (`G3439` at John 1:14 inside Gen 22:2 block)
  const cr2Lines = claudeR2.split(/\r?\n/);
  assert.deepEqual(
    extractVersesForStrongTag(cr2Lines.slice(124, 136).join('\n'), 'H5959'),
    [],
    'Run 15 CR2 L130 H5959 at Isaiah 7:14 inside Matthew 1:23 block must return [] under FIX 1a',
  );
  assert.deepEqual(
    extractVersesForStrongTag(cr2Lines.slice(295, 301).join('\n'), 'G3439'),
    [],
    'Run 15 CR2 L300 G3439 at John 1:14 inside Genesis 22:2 block must return [] under FIX 1a',
  );

  // BUG-TS15-9: 0 false S-I on real Run 15 synthesis.txt (while preserving real S-C!)
  const synRes = auditSynthesisChecksSK(
    synthText,
    {
      CR1: claudeR1,
      DR1: engineR1,
      CR2: claudeR2,
      DR2: engineR2,
      CR3: engineR3,
      DR3: challengerR3,
      CR4: defenderR4,
      DR4: challengerR4,
    },
    'defender',
  );
  assert.equal(synRes.checks.some(c => c.includes('S-I')), false, `unexpected S-I FP on Run 15 synthesis: ${JSON.stringify(synRes.checks)}`);

  // BUG-TS15-10c: split LINK 3 sub-headers merge cleanly -> 0 missing Luke span refs on real Run 15 engine_r3
  const spanFindings = checkSight32LukeSpan(engineR3, [32]);
  assert.equal(
    spanFindings.every(f => f.missing_refs.length === 0),
    true,
    `split LINK 3 sub-headers must produce 0 missing Luke span refs, got ${JSON.stringify(spanFindings)}`,
  );
});

// ============================================================================
// WR-13: Operator Enforcer Copy 2 & Failover Roster (05:54/06:00 CST) + SQL
// ============================================================================

test('WR-13 (WALL-15230 Option 1 / Ruling 145): Unified 8-seat Enforcer primary, Copy 2 & failover roster follows sol62->deepseek->ergo->spark->qwen4max->minimax4->neon->grok with strict judge/enforcer separation and balanced v0.27.1 offline SQL candidate', async () => {
  assert.deepEqual(
    [...PRIMARY_ENFORCER_ROSTER],
    ['sol62', 'deepseek', 'ergo', 'spark', 'qwen4max', 'minimax4', 'neon', 'grok'],
  );
  assert.deepEqual(
    [...BACKUP_ENFORCER_ROSTER],
    ['sol62', 'deepseek', 'ergo', 'spark', 'qwen4max', 'minimax4', 'neon', 'grok'],
  );

  const fullCatalog: ModelSeatConfig[] = [
    { seat: 'sol', fam: 'openai', family: 'openai', api_model: 'gpt-6.1-sol', active: true, can_judge: true, jfl_move: true, max_tokens: 32000 },
    { seat: 'qwen4max', fam: 'qwen', family: 'qwen', api_model: 'qwen-4-max', active: true, can_judge: true, jfl_move: false, max_tokens: 32000 },
    { seat: 'chatgpt', fam: 'openai', family: 'openai', api_model: 'gpt-6.1-terra', active: true, can_judge: true, jfl_move: true, max_tokens: 32000 },
    { seat: 'sol62', fam: 'openai', family: 'openai', api_model: 'gpt-6.2-sol', active: true, can_judge: true, can_enforce: true, jfl_move: false, max_tokens: 32000 },
    { seat: 'ergo', fam: 'bedrock', family: 'amazon', api_model: 'amazon/ergo-1.0', active: true, can_judge: true, jfl_move: false, max_tokens: 131072 },
    { seat: 'glm54', fam: 'zai', family: 'zai', api_model: 'glm-5.4', active: true, can_judge: true, jfl_move: false, max_tokens: 131072 },
    { seat: 'spark', fam: 'meta', family: 'meta', api_model: 'meta-muse-spark', active: true, can_judge: true, can_debate: true, jfl_move: false, max_tokens: 32000 },
    { seat: 'neon', fam: 'gemini', family: 'gemini', api_model: 'gemini-4-neon', active: true, can_judge: true, can_enforce: true, jfl_move: false, max_tokens: 131072 },
    { seat: 'minimax4', fam: 'minimax', family: 'minimax', api_model: 'minimax-m4', active: true, can_judge: true, can_debate: true, jfl_move: false, max_tokens: 131072 },
    { seat: 'opus', fam: 'anthropic', family: 'anthropic', api_model: 'claude-opus-5-5', active: true, can_judge: true, can_debate: true, jfl_move: false, max_tokens: 32000 },
    { seat: 'sonnet', fam: 'anthropic', family: 'anthropic', api_model: 'claude-sonnet-5-5', active: true, can_judge: true, can_debate: true, jfl_move: false, max_tokens: 32000 },
    { seat: 'claude_synthesis', fam: 'anthropic', family: 'anthropic', api_model: 'claude-sonnet-5-5', active: true, can_judge: false, can_debate: true, jfl_move: false, max_tokens: 32000 },
    { seat: 'grok', fam: 'grok', family: 'grok', api_model: 'grok-4.7', active: true, can_judge: true, can_enforce: true, jfl_move: false, max_tokens: 32000 },
  ];

  // 1. opus vs sonnet: explicit panel [qwen4max, sol, chatgpt] stays intact, enforcer=sol62, enforcer2=ergo, reserve=spark
  const cpOpusSonnet = createInitialCheckpoint({
    run_token: 'ODV1-wr13-os',
    topic: 'Enforcer Copy 2 order check',
    defender: { engine: 'opus', profile: 'oracle' },
    challenger: { engine: 'sonnet', profile: 'plain' },
  });
  const resOS = stageResolveSeats({
    ...cpOpusSonnet,
    judge_order_panel: ['sol', 'qwen4max', 'chatgpt'],
    judge_order_alternate: ['sol62', 'ergo', 'spark', 'neon', 'minimax4', 'opus', 'sonnet', 'grok'],
    judge_order: ['sol', 'qwen4max', 'chatgpt', 'sol62', 'ergo', 'spark', 'neon', 'minimax4', 'opus', 'sonnet', 'grok'],
    model_catalog: fullCatalog,
  });
  assert.deepEqual((resOS.seats?.judges || []).map(j => j.seat), ['qwen4max', 'sol', 'chatgpt']);
  assert.equal(resOS.seats?.enforcer?.seat, 'sol62');
  assert.equal(resOS.seats?.enforcer2?.seat, 'ergo');
  assert.equal(resOS.seats?.reserve?.seat, 'spark');

  // Failover chain skips seated panel judge `qwen4max` and keeps exact order with `grok` LAST
  const chainOS = resolveEnforcerFailoverChain(resOS).map(m => m.seat);
  assert.deepEqual(
    chainOS,
    ['sol62', 'ergo', 'spark', 'minimax4', 'neon', 'grok'],
    `failover chain must skip seated panel judge qwen4max and put grok last, got ${JSON.stringify(chainOS)}`,
  );

  // 1b. WALL-15230 Option 1: sol vs spark -> primary enforcer=ergo (from unified 7-seat PRIMARY_ENFORCER_ROSTER),
  //     enforcer2=neon (skipping sol62 openai, ergo primary, spark meta, qwen4max/minimax4 panel), failover chain=[ergo, neon, grok]
  const cpSolSpark = createInitialCheckpoint({
    run_token: 'ODV1-wr13-ss',
    topic: 'WALL-15230 Option 1 unified primary + Copy 2 check',
    defender: { engine: 'sol', profile: 'oracle' },
    challenger: { engine: 'spark', profile: 'plain' },
  });
  const resSS = stageResolveSeats({
    ...cpSolSpark,
    judge_order_panel: ['sol', 'qwen4max', 'minimax4'],
    judge_order_alternate: ['sol62', 'glm54', 'ergo', 'spark', 'neon', 'opus', 'sonnet', 'grok'],
    judge_order: ['sol', 'qwen4max', 'minimax4', 'sol62', 'glm54', 'ergo', 'spark', 'neon', 'opus', 'sonnet', 'grok'],
    model_catalog: fullCatalog,
  });
  assert.deepEqual((resSS.seats?.judges || []).map(j => j.seat), ['qwen4max', 'minimax4', 'glm54']);
  assert.equal(resSS.seats?.enforcer?.seat, 'ergo', 'sol vs spark primary enforcer must be ergo from unified 7-seat PRIMARY_ENFORCER_ROSTER');
  assert.equal(resSS.seats?.enforcer2?.seat, 'neon', 'sol vs spark Copy 2 enforcer must be neon (skipping panel judges & debaters, ahead of grok)');
  assert.deepEqual(
    resolveEnforcerFailoverChain(resSS).map(m => m.seat),
    ['ergo', 'neon', 'grok'],
    'sol vs spark failover chain must walk [ergo, neon, grok]',
  );

  // 1c. minimax4 vs claude -> enforcer=sol62, enforcer2=ergo, reserve=glm54, chain=[sol62, ergo, spark, neon, grok]
  const cpMinimaxClaude = createInitialCheckpoint({
    run_token: 'ODV1-wr13-mc',
    topic: 'FIX 4 minimax4 vs claude check',
    defender: { engine: 'minimax4', profile: 'oracle' },
    challenger: { engine: 'claude', profile: 'plain' },
  });
  const resMC = stageResolveSeats({
    ...cpMinimaxClaude,
    judge_order_panel: ['sol', 'qwen4max', 'chatgpt'],
    judge_order_alternate: ['sol62', 'ergo', 'glm54', 'spark', 'neon', 'minimax4', 'opus', 'sonnet', 'grok'],
    judge_order: ['sol', 'qwen4max', 'chatgpt', 'sol62', 'ergo', 'glm54', 'spark', 'neon', 'minimax4', 'opus', 'sonnet', 'grok'],
    model_catalog: fullCatalog,
  });
  assert.deepEqual((resMC.seats?.judges || []).map(j => j.seat), ['qwen4max', 'sol', 'chatgpt']);
  assert.equal(resMC.seats?.enforcer?.seat, 'sol62');
  assert.equal(resMC.seats?.enforcer2?.seat, 'ergo');
  assert.equal(resMC.seats?.reserve?.seat, 'glm54');
  assert.deepEqual(
    resolveEnforcerFailoverChain(resMC).map(m => m.seat),
    ['sol62', 'ergo', 'spark', 'neon', 'grok'],
  );

  // 1d. minimax4 vs spark -> enforcer=sol62, enforcer2=ergo, chain=[sol62, ergo, neon, grok]
  const cpMinimaxSpark = createInitialCheckpoint({
    run_token: 'ODV1-wr13-ms',
    topic: 'FIX 4 minimax4 vs spark check',
    defender: { engine: 'minimax4', profile: 'oracle' },
    challenger: { engine: 'spark', profile: 'plain' },
  });
  const resMS = stageResolveSeats({
    ...cpMinimaxSpark,
    judge_order_panel: ['sol', 'qwen4max', 'chatgpt'],
    judge_order_alternate: ['sol62', 'ergo', 'glm54', 'spark', 'neon', 'minimax4', 'opus', 'sonnet', 'grok'],
    judge_order: ['sol', 'qwen4max', 'chatgpt', 'sol62', 'ergo', 'glm54', 'spark', 'neon', 'minimax4', 'opus', 'sonnet', 'grok'],
    model_catalog: fullCatalog,
  });
  assert.deepEqual((resMS.seats?.judges || []).map(j => j.seat), ['qwen4max', 'sol', 'chatgpt']);
  assert.equal(resMS.seats?.enforcer?.seat, 'sol62');
  assert.equal(resMS.seats?.enforcer2?.seat, 'ergo');
  assert.deepEqual(
    resolveEnforcerFailoverChain(resMS).map(m => m.seat),
    ['sol62', 'ergo', 'neon', 'grok'],
  );

  // 2. When ergo backfills onto panel (chatgpt refused posture) and minimax4 vs spark debate:
  //    enforcer2 skips ergo (on panel), spark (debater), qwen4max (on panel), minimax4 (debater) -> picks neon!
  const cpBackfill = createInitialCheckpoint({
    run_token: 'ODV1-wr13-bf',
    topic: 'Enforcer judge separation check',
    defender: { engine: 'minimax4', profile: 'oracle' },
    challenger: { engine: 'spark', profile: 'plain' },
  });
  const resBF = stageResolveSeats({
    ...cpBackfill,
    posture_accepted: { chatgpt: false },
    judge_order_panel: ['sol', 'qwen4max', 'chatgpt'],
    judge_order_alternate: ['sol62', 'ergo', 'spark', 'neon', 'minimax4', 'opus', 'sonnet', 'grok'],
    judge_order: ['sol', 'qwen4max', 'chatgpt', 'sol62', 'ergo', 'spark', 'neon', 'minimax4', 'opus', 'sonnet', 'grok'],
    model_catalog: fullCatalog,
  });
  const bfJudges = (resBF.seats?.judges || []).map(j => j.seat);
  assert.deepEqual(bfJudges, ['qwen4max', 'sol', 'ergo']);
  assert.equal(resBF.seats?.enforcer?.seat, 'sol62');
  assert.equal(resBF.seats?.enforcer2?.seat, 'neon');
  assert.equal(bfJudges.includes(resBF.seats!.enforcer2!.seat), false, 'enforcer2 must NEVER sit on panel');
  assert.deepEqual(resolveEnforcerFailoverChain(resBF).map(m => m.seat), ['sol62', 'neon', 'grok']);

  // Direct selectBackupEnforcer respects excludedSeats & debater family/model exclusions
  const sol62Row = fullCatalog.find(m => m.seat === 'sol62')!;
  assert.equal(
    selectBackupEnforcer(fullCatalog, sol62Row, new Set(['anthropic']), new Set(), new Set(['ergo', 'qwen4max']))?.seat,
    'spark',
  );

  // 2b. stageAcceptPosture (ASK 637) uses unified PRIMARY_ENFORCER_ROSTER (excludes primary enforcer `ergo`, NOT `grok`, on `sol vs spark`)
  const postureCalledSeats: string[] = [];
  const mockPostureTransports = {
    llm: {
      async call(req: { stage?: string; seat: string }) {
        if (!req.stage || req.stage === 'ACCEPT_POSTURE') {
          postureCalledSeats.push(req.seat);
        }
        return { text: 'I ACCEPT', prompt_tokens: 10, completion_tokens: 5, cost_usd: 0 };
      },
    },
  } as unknown as OrchestratorTransports;
  const cpPostureSS = createInitialCheckpoint({
    run_token: 'ODV1-wr13-posture',
    topic: 'WALL-15230 Option 1 ASK 637 primary enforcer posture alignment',
    defender: { engine: 'sol', profile: 'oracle' },
    challenger: { engine: 'spark', profile: 'plain' },
    flags: { lazy_accept: false },
  });
  const afterPostureSS = await stageAcceptPosture(
    {
      ...cpPostureSS,
      judge_order_panel: ['sol', 'qwen4max', 'minimax4'],
      judge_order_alternate: ['sol62', 'glm54', 'ergo', 'spark', 'neon', 'grok'],
      judge_order: ['sol', 'qwen4max', 'minimax4', 'sol62', 'glm54', 'ergo', 'spark', 'neon', 'grok'],
      model_catalog: fullCatalog,
    },
    mockPostureTransports,
  );
  assert.equal(postureCalledSeats.includes('ergo'), false, 'stageAcceptPosture must exclude primary enforcer ergo from judge ACCEPT_POSTURE on sol vs spark');
  assert.equal('ergo' in afterPostureSS.posture_accepted, false, 'ergo must NOT enter judge posture_accepted (ASK 608)');
  assert.equal(postureCalledSeats.includes('grok'), true, 'stageAcceptPosture must NOT exclude grok when ergo is primary enforcer on sol vs spark');

  // 3. Offline v0.27.1 SQL candidate validation (`candidate/wave_r_v0271/dash_judge_lineup_v0271.sql`)
  //    while preserving historical deployed v0.27.0 receipt (`candidate/wave_r_v0270/dash_judge_lineup_enforcer_order.sql`)
  const histSqlPath = path.join(REPO_ROOT, 'candidate', 'wave_r_v0270', 'dash_judge_lineup_enforcer_order.sql');
  assert.equal(fs.existsSync(histSqlPath), true, 'historical v0.27.0 SQL receipt must remain untouched');
  const sqlPath = path.join(REPO_ROOT, 'candidate', 'wave_r_v0271', 'dash_judge_lineup_v0271.sql');
  assert.equal(fs.existsSync(sqlPath), true, 'offline v0.27.1 SQL candidate file must exist');
  const sql = fs.readFileSync(sqlPath, 'utf8');
  const sqlNoComments = sql.replace(/--[^\n]*/g, '');
  assert.ok(sql.includes("ENFORCER_ROSTER constant text[] := ARRAY['sol62','ergo','spark','qwen4max','minimax4','neon','grok'];"));
  assert.equal((sql.match(/unnest\(ENFORCER_ROSTER\)/g) || []).length, 2, 'unified ENFORCER_ROSTER must drive BOTH primary enf_seat and post-panel enf2_seat');
  assert.ok(sql.includes('9592acf44d758fb424cd2b14d53f9219'), 'v0.27.1 SQL must assert live W4-verified v0.27.0 prior prosrc md5');
  assert.ok(sql.includes("v_def NOT LIKE '%PRIMARY_ENFORCER_ROSTER%'"), 'v0.27.1 SQL must assert v0.27.0 PRIMARY_ENFORCER_ROSTER baseline');
  assert.ok(sql.includes('NOT (m.seat = ANY (panel))'));
  assert.ok(sql.includes('REVOKE ALL ON FUNCTION public.dash_judge_lineup(text, text, jsonb, text[]) FROM PUBLIC, anon, authenticated;'));
  assert.ok(sql.includes('GRANT EXECUTE ON FUNCTION public.dash_judge_lineup(text, text, jsonb, text[]) TO postgres, service_role, lab_seat;'));
  assert.equal(/\bDELETE\b/i.test(sqlNoComments), false, 'SQL candidate must have 0 DELETE statements');
  assert.equal(sql.includes('\r'), false, 'SQL candidate must be LF-only');
  assert.equal(sql.includes('\u2014') || sql.includes('\u2013'), false, 'SQL candidate must have 0 em/en dashes');
  const fnMatch = sql.match(/AS \$function\$([\s\S]*?)\$function\$/);
  assert.ok(fnMatch, 'SQL candidate must define $function$ body');
  let openP = 0;
  let closeP = 0;
  for (const ch of fnMatch![1]) {
    if (ch === '(') openP++;
    else if (ch === ')') closeP++;
  }
  assert.equal(openP, closeP, `SQL $function$ parens must balance (${openP} vs ${closeP})`);
});

// ============================================================================
// WR-14 (v0.27.1 / WALL-15228 N4): Separated Matthew 1:23 vs Isaiah 7:14 Blocks
// ============================================================================

test('WR-14 (WALL-15228 N4 + WALL-15234/15235 FIX A/B): both Oracle prompt copies separate [L1] Matthew 1:23 and [L1] Isaiah 7:14 (H5959) blocks with 0 parthenos/G3933 strings and CR4-close anchor, and stageGrounding counts BOTH G3933@Matt 1:23 and H5959@Isa 7:14', async () => {
  const n4PromptRules =
    '(4) In Round 4 ANSWER: Matthew 1:23, answer Matthew 1:23 with [L1] Matthew 1:23 alone (with Isaiah 7:14, Isaiah 7:16, Isaiah 8:3-4, Genesis 24:16, 43, 60 at [L3]), and lay Hebrew almah (H5959) vs unused bethulah (H1330) at [L2] inside its own separate [L1] Isaiah 7:14 block (with Genesis 24:16, 43, 60 and Isaiah 7:16 / 8:3-4 at [L3]); state the verse reference on every [L2] line.';
  const n4GuardHold =
    'On Isaiah 7:14 or Matthew 1:23, lay Sight 24\'s original-language distinction (Hebrew almah H5959 vs unused bethulah H1330) and the sign\'s own clock (Isaiah 7:16 and Isaiah 8:3-4, quoted whole) -- and in your CR4 close keep [L1] strictly to ONE verse per block: answer Matthew 1:23 in a [L1] Matthew 1:23 block (with Isaiah 7:14, Isaiah 7:16, Isaiah 8:3-4, Genesis 24:16 and Genesis 24:43 as [L3] supporting verses) and lay Hebrew almah (H5959) vs unused bethulah (H1330) at [L2] inside its own separate [L1] Isaiah 7:14 block (with Genesis 24:16, 43, 60, Isaiah 7:16, and Isaiah 8:3-4 at [L3]) so every [L2] Strong\'s breakdown stays paired with its own [L1] verse; never write that "virgin" is kept at the conception.';

  assert.ok(REV49_ORACLE_HARDENING_DIRECTIVE.includes(n4PromptRules), 'core/prompt_rules.ts must carry exact WALL-15228 N4 + FIX A wording');
  assert.equal(
    REV49_ORACLE_HARDENING_DIRECTIVE.includes('carry almah (H5959) vs bethulah (H1330) with Genesis 24:16'),
    false,
    'core/prompt_rules.ts must remove old Matthew 1:23 inline-almah instruction',
  );
  assert.equal(
    /parthenos|G3933/i.test(REV49_ORACLE_HARDENING_DIRECTIVE),
    false,
    'WALL-15234 FIX A: core/prompt_rules.ts must have 0 occurrences of parthenos / G3933',
  );
  assert.ok(REV50_GUARDHOLD.includes(n4GuardHold), 'prompts/intake_prompts.ts must carry exact WALL-15228 N4 + FIX A/B wording');
  assert.equal(
    REV50_GUARDHOLD.includes('inline inside your ANSWER: Matthew 1:23 block as well as ANSWER: Isaiah 7:14'),
    false,
    'prompts/intake_prompts.ts must remove old Matthew 1:23 inline-almah instruction',
  );
  assert.equal(
    /parthenos|G3933/i.test(REV50_GUARDHOLD),
    false,
    'WALL-15234 FIX A: prompts/intake_prompts.ts REV50_GUARDHOLD must have 0 occurrences of parthenos / G3933',
  );

  // Rulings 382/383: Plain Challenger csys untouched (byte-locked 9407 / e351ff95d1994608)
  const built = buildInitSystemPrompts({
    topic: 'Test topic',
    defenderProfile: 'oracle',
    challengerProfile: 'plain',
    guardsText: '\n\nACTIVE DRIFT GUARDS:\n[GUARD #8 CRITICAL] Biological Father',
    conclusionsText: '',
    tensionsText: '',
  });
  assert.equal(built.csys.length, 9407);
  assert.equal(sha256_16(built.csys), 'e351ff95d1994608');
  assert.equal(/parthenos|G3933|almah|bethulah|Sight\s+24|GUARD HOLD|\bDG-8\b/i.test(built.csys), false);

  // Separated [L1] Matthew 1:23 + [L2] G3933 block followed by [L1] Isaiah 7:14 + [L2] H5959 block
  const separatedCr4 = [
    'ANSWER: Matthew 1:23 -- D5 --',
    '[L1] Matthew 1:23: "Behold, a virgin shall be with child, and shall bring forth a son, and they shall call his name Emmanuel, which being interpreted is, God with us."',
    '[L2] Greek parthenos (G3933) in Matthew 1:23: a maiden; by implication, an unmarried daughter.',
    '[L3] Isaiah 7:14: "Behold, a virgin shall conceive, and bear a son, and shall call his name Immanuel."',
    '[L3] Isaiah 7:16: "For before the child shall know to refuse the evil, and choose the good, the land that thou abhorrest shall be forsaken of both her kings."',
    '[L3] Isaiah 8:3: "And I went unto the prophetess; and she conceived, and bare a son."',
    '[L3] Genesis 24:16: "And the damsel was very fair to look upon, a virgin, neither had any man known her:"',
    '[L4] Footed on [L1], [L2], and [L3], the sign does not establish absence of a human father.',
    '',
    'ANSWER: Isaiah 7:14 -- D5 --',
    '[L1] Isaiah 7:14: "Behold, a virgin shall conceive, and bear a son, and shall call his name Immanuel."',
    '[L2] Hebrew almah (H5959) in Isaiah 7:14: a lass (as veiled or private); damsel, maid, virgin.',
    '[L3] Genesis 24:16: "And the damsel was very fair to look upon, a virgin, neither had any man known her:"',
    '[L3] Isaiah 7:16: "For before the child shall know to refuse the evil, and choose the good, the land that thou abhorrest shall be forsaken of both her kings."',
    '[L3] Isaiah 8:3: "And I went unto the prophetess; and she conceived, and bare a son."',
    '[L4] Footed on [L1], [L2], and [L3], the sign fulfills in Ahaz\'s day.',
  ].join('\n');

  assert.deepEqual(extractVersesForStrongTag(separatedCr4, 'G3933'), ['Matthew 1:23']);
  assert.deepEqual(extractVersesForStrongTag(separatedCr4, 'H5959'), ['Isaiah 7:14']);
  // Negative control: old combined pattern (H5959 inside [L1] Matthew 1:23 block alone) returns [] under FIX 1a
  const oldCombinedBlock = separatedCr4.split('\n\n')[0] + '\n[L2] Hebrew almah (H5959) in Isaiah 7:14: a lass; damsel, maid, virgin.';
  assert.deepEqual(
    extractVersesForStrongTag(oldCombinedBlock, 'H5959'),
    [],
    'H5959 inside [L1] Matthew 1:23 block alone must still return [] under FIX 1a',
  );

  const cpBase = createInitialCheckpoint({
    run_token: 'ODV1-wr14-n4',
    topic: 'WALL-15228 N4 separated block grounding',
    defender: { engine: 'minimax4', profile: 'oracle' },
    challenger: { engine: 'spark', profile: 'plain' },
  });
  const grounded = await stageGrounding(
    {
      ...cpBase,
      rounds: { CR4: separatedCr4, CR2: oldCombinedBlock },
    },
    {
      llm: {
        call: async () => ({ text: '', prompt_tokens: 0, completion_tokens: 0, cost_usd: 0 }),
      },
      db: {
        readActiveModelCatalog: async () => [],
        readJudgeOrder: async () => ({ panel: [], alternate: [] }),
        readActiveGuardsAndConclusions: async () => ({ guards: [], conclusions: [], tensions: [] }),
        readVersesByRefs: async () => [],
        readOriginalWords: async () => [
          { book: 'Matthew', chapter: 1, verse: 23, strongs_number: 'G3933', transliteration: 'parthenos' },
          { book: 'Isaiah', chapter: 7, verse: 14, strongs_number: 'H5959', transliteration: 'almah' },
        ],
        readLexiconWords: async () => [
          { strongs_number: 'G3933', transliteration: 'parthenos', anchor_gloss: 'virgin' },
          { strongs_number: 'H5959', transliteration: 'almah', anchor_gloss: 'virgin' },
        ],
        readStrongCounts: async () => [],
        recordDebateRow: async () => ({ recorded: true, id: '1' }),
        recordDebateRowTokens: async () => ({}),
        recordDebateJudgment: async () => ({}),
        recordEnforcerLog: async () => ({}),
        deriveDebateOutcome: async () => ({}),
        markGradingFailed: async () => ({}),
        uploadDriveTranscript: async () => ({ fileId: 'x' }),
      },
    } as unknown as OrchestratorTransports,
  );
  const tags = ((grounded.grounding_full?.l2 as { tags?: Array<{ round: string; status: string; words: Array<{ w: string }> }> })?.tags || []);
  const findTag = (round: string, sn: string) => tags.find(t => t.round === round && t.words.some(w => w.w === sn));
  assert.equal(findTag('CR4', 'G3933')?.status, 'COUNTED', 'G3933 must be COUNTED at Matthew 1:23');
  assert.equal(findTag('CR4', 'H5959')?.status, 'COUNTED', 'H5959 must be COUNTED at Isaiah 7:14');
  assert.equal(
    findTag('CR2', 'H5959')?.status,
    'NOT COUNTED',
    'Negative control: old combined H5959 inside [L1] Matthew 1:23 block alone MUST remain NOT COUNTED',
  );
});

// ============================================================================
// WR-15 (v0.27.2 v2 / WALL-15243 B1 + B2 + WALL-15245/15246 FIX C): SSE Peer-Abort
// Retry Past 120s Cap, Stream Diagnostic Tuple Preservation, & Single-Invocation
// Step Deadline Enforcement
// ============================================================================

test('WR-15 (WALL-15243 B1 + B2 + WALL-15245/15246 FIX C): peer SSE aborted/terminated drops >= noRetryAbortThresholdMs retry cleanly when !timedOut, fail closed on tight/default stepDeadlineMs / outer timedOut / UND_ERR_BODY_TIMEOUT, cap retries to remaining budget, and emit full stream diagnostic tuple', async () => {
  const enc = new TextEncoder();

  // (a1) B1 retry past 120s cap (scaled 1:1 with noRetryAbortThresholdMs=120): peer SSE `aborted` at >=120ms retries & succeeds on attempt 2
  let abortedAttempts = 0;
  const abortedLlm = createLiveLlmTransport({
    fetchImpl: (async () => {
      abortedAttempts++;
      if (abortedAttempts === 1) {
        const s = new ReadableStream<Uint8Array>({
          start(ctrl) {
            ctrl.enqueue(
              enc.encode(
                `data: ${JSON.stringify({
                  id: 'b1_abort_1',
                  model: 'MiniMax-M4',
                  choices: [{ index: 0, delta: { reasoning_content: 'thinking...' }, finish_reason: null }],
                })}\n\n`,
              ),
            );
            setTimeout(() => {
              try { ctrl.error(new Error('aborted')); } catch { /* ignore */ }
            }, 140);
          },
        });
        return new Response(s, { status: 200, headers: { 'content-type': 'text/event-stream' } });
      }
      const ok = new ReadableStream<Uint8Array>({
        start(ctrl) {
          ctrl.enqueue(
            enc.encode(
              `data: ${JSON.stringify({
                id: 'b1_abort_2',
                model: 'MiniMax-M4',
                choices: [{ index: 0, delta: { content: 'B1_ABORT_RECOVERED' }, finish_reason: 'stop' }],
                usage: { prompt_tokens: 10, completion_tokens: 5 },
              })}\n\ndata: [DONE]\n\n`,
            ),
          );
          ctrl.close();
        },
      });
      return new Response(ok, { status: 200, headers: { 'content-type': 'text/event-stream' } });
    }) as typeof fetch,
    timeoutMs: 10_000,
    idleTimeoutMs: 500,
    noRetryAbortThresholdMs: 120,
    maxTries: 3,
    waitBetweenTriesMs: 5,
    endpoints: { minimax: { url: DEFAULT_PROVIDER_URLS.minimax, apiKey: 'mm-key' } },
  });
  const abortedRes = await abortedLlm.call({
    stage: 'ROUND_D1',
    seat: 'minimax4',
    fam: 'minimax',
    model: 'minimax/minimax-m4',
    messages: [{ role: 'user', content: 'b1-peer-aborted-past-120s' }],
    stepDeadlineMs: Date.now() + 60_000,
  });
  assert.equal(abortedAttempts, 2, 'peer SSE aborted error at >=120s with !timedOut must retry and recover on attempt 2');
  assert.equal(abortedRes.text, 'B1_ABORT_RECOVERED');

  // (a2) B1 retry past 120s cap for peer `terminated` TypeError as well
  let termAttempts = 0;
  const termLlm = createLiveLlmTransport({
    fetchImpl: (async () => {
      termAttempts++;
      if (termAttempts === 1) {
        const s = new ReadableStream<Uint8Array>({
          start(ctrl) {
            ctrl.enqueue(
              enc.encode(
                `data: ${JSON.stringify({
                  id: 'b1_term_1',
                  model: 'MiniMax-M4',
                  choices: [{ index: 0, delta: { content: 'PARTIAL' }, finish_reason: null }],
                })}\n\n`,
              ),
            );
            setTimeout(() => {
              try { ctrl.error(new TypeError('terminated')); } catch { /* ignore */ }
            }, 140);
          },
        });
        return new Response(s, { status: 200, headers: { 'content-type': 'text/event-stream' } });
      }
      const ok = new ReadableStream<Uint8Array>({
        start(ctrl) {
          ctrl.enqueue(
            enc.encode(
              `data: ${JSON.stringify({
                id: 'b1_term_2',
                model: 'MiniMax-M4',
                choices: [{ index: 0, delta: { content: 'B1_TERMINATED_RECOVERED' }, finish_reason: 'stop' }],
              })}\n\ndata: [DONE]\n\n`,
            ),
          );
          ctrl.close();
        },
      });
      return new Response(ok, { status: 200, headers: { 'content-type': 'text/event-stream' } });
    }) as typeof fetch,
    timeoutMs: 10_000,
    idleTimeoutMs: 500,
    noRetryAbortThresholdMs: 120,
    maxTries: 3,
    waitBetweenTriesMs: 5,
    endpoints: { minimax: { url: DEFAULT_PROVIDER_URLS.minimax, apiKey: 'mm-key' } },
  });
  const termRes = await termLlm.call({
    stage: 'ROUND_D1',
    seat: 'minimax4',
    fam: 'minimax',
    model: 'minimax/minimax-m4',
    messages: [{ role: 'user', content: 'b1-peer-terminated-past-120s' }],
    stepDeadlineMs: Date.now() + 60_000,
  });
  assert.equal(termAttempts, 2, 'peer SSE terminated error at >=120s with !timedOut must retry and recover on attempt 2');
  assert.equal(termRes.text, 'B1_TERMINATED_RECOVERED');

  // (b) B1 fail-closed on tight stepDeadlineMs: insufficient remaining budget -> step_deadline_exceeded on attempt 1
  let tightAttempts = 0;
  const tightLlm = createLiveLlmTransport({
    fetchImpl: (async () => {
      tightAttempts++;
      const s = new ReadableStream<Uint8Array>({
        start(ctrl) {
          ctrl.enqueue(
            enc.encode(
              `data: ${JSON.stringify({
                id: 'b1_tight_1',
                model: 'MiniMax-M4',
                choices: [{ index: 0, delta: { reasoning_content: 'thinking...' }, finish_reason: null }],
              })}\n\n`,
            ),
          );
          setTimeout(() => {
            try { ctrl.error(new Error('aborted')); } catch { /* ignore */ }
          }, 140);
        },
      });
      return new Response(s, { status: 200, headers: { 'content-type': 'text/event-stream' } });
    }) as typeof fetch,
    timeoutMs: 10_000,
    idleTimeoutMs: 500,
    noRetryAbortThresholdMs: 120,
    maxTries: 3,
    waitBetweenTriesMs: 1_500, // default 10s STEP_DEADLINE_RETRY_RESERVE_MS applies
    endpoints: { minimax: { url: DEFAULT_PROVIDER_URLS.minimax, apiKey: 'mm-key' } },
  });
  await assert.rejects(
    () =>
      tightLlm.call({
        stage: 'ROUND_D1',
        seat: 'minimax4',
        fam: 'minimax',
        model: 'minimax/minimax-m4',
        messages: [{ role: 'user', content: 'b1-tight-deadline' }],
        stepDeadlineMs: Date.now() + 2_000,
      }),
    (err: unknown) =>
      err instanceof ProviderResponseError &&
      err.nonRetryable === true &&
      /step_deadline_exceeded/i.test(err.message),
  );
  assert.equal(tightAttempts, 1, 'peer SSE aborted with insufficient stepDeadlineMs must fail closed on attempt 1');

  // (c1) B1 fail-closed on our own outer timeout (`timedOut === true` at >=120ms): refuses retry (attempts === 1)
  let outerToAttempts = 0;
  const outerToLlm = createLiveLlmTransport({
    fetchImpl: (async (_input: RequestInfo | URL, init?: RequestInit) => {
      outerToAttempts++;
      const s = new ReadableStream<Uint8Array>({
        start(ctrl) {
          ctrl.enqueue(
            enc.encode(
              `data: ${JSON.stringify({
                id: 'b1_outer_to',
                model: 'MiniMax-M4',
                choices: [{ index: 0, delta: { reasoning_content: 'slow...' }, finish_reason: null }],
              })}\n\n`,
            ),
          );
          init?.signal?.addEventListener('abort', () => {
            try { ctrl.error(new Error('aborted')); } catch { /* ignore */ }
          });
        },
      });
      return new Response(s, { status: 200, headers: { 'content-type': 'text/event-stream' } });
    }) as typeof fetch,
    timeoutMs: 140,
    idleTimeoutMs: 500,
    noRetryAbortThresholdMs: 120,
    maxTries: 3,
    waitBetweenTriesMs: 5,
    endpoints: { minimax: { url: DEFAULT_PROVIDER_URLS.minimax, apiKey: 'mm-key' } },
  });
  await assert.rejects(
    () =>
      outerToLlm.call({
        stage: 'ROUND_D1',
        seat: 'minimax4',
        fam: 'minimax',
        model: 'minimax/minimax-m4',
        messages: [{ role: 'user', content: 'b1-outer-timeout' }],
      }),
    /timed out after 140ms/i,
  );
  assert.equal(outerToAttempts, 1, 'genuine outer timeout >= noRetryAbortThresholdMs must still refuse retry');

  // (c2) B1 + B2 fail-closed on UND_ERR_BODY_TIMEOUT cause preserved across SSE read wrapper (0 retries)
  let bodyToAttempts = 0;
  const bodyToLlm = createLiveLlmTransport({
    fetchImpl: (async () => {
      bodyToAttempts++;
      const s = new ReadableStream<Uint8Array>({
        start(ctrl) {
          ctrl.enqueue(
            enc.encode(
              `data: ${JSON.stringify({
                id: 'b1_und_body_to',
                model: 'MiniMax-M4',
                choices: [{ index: 0, delta: { content: 'hi' }, finish_reason: null }],
              })}\n\n`,
            ),
          );
          setTimeout(() => {
            const undErr = new TypeError('terminated', {
              cause: { code: 'UND_ERR_BODY_TIMEOUT', message: 'Body Timeout Error' },
            });
            try { ctrl.error(undErr); } catch { /* ignore */ }
          }, 20);
        },
      });
      return new Response(s, { status: 200, headers: { 'content-type': 'text/event-stream' } });
    }) as typeof fetch,
    timeoutMs: 10_000,
    idleTimeoutMs: 500,
    noRetryAbortThresholdMs: 120,
    maxTries: 3,
    waitBetweenTriesMs: 5,
    endpoints: { minimax: { url: DEFAULT_PROVIDER_URLS.minimax, apiKey: 'mm-key' } },
  });
  await assert.rejects(
    () =>
      bodyToLlm.call({
        stage: 'ROUND_D1',
        seat: 'minimax4',
        fam: 'minimax',
        model: 'minimax/minimax-m4',
        messages: [{ role: 'user', content: 'b1-und-body-timeout' }],
      }),
    /without retry.*UND_ERR_BODY_TIMEOUT/i,
  );
  assert.equal(bodyToAttempts, 1, 'UND_ERR_BODY_TIMEOUT preserved via B2 cause must still fail closed with 0 retries');

  // (d) B2 stream diagnostic tuple: reader.read() throws `new Error('aborted')` after 2 SSE chunks (1 reasoning + 1 content)
  const b2Llm = createLiveLlmTransport({
    fetchImpl: (async () => {
      const s = new ReadableStream<Uint8Array>({
        start(ctrl) {
          ctrl.enqueue(
            enc.encode(
              `data: ${JSON.stringify({
                id: 'b2_diag_1',
                model: 'MiniMax-M4',
                choices: [{ index: 0, delta: { reasoning_content: 'step 1' }, finish_reason: null }],
              })}\n\n` +
                `data: ${JSON.stringify({
                  id: 'b2_diag_1',
                  model: 'MiniMax-M4',
                  choices: [{ index: 0, delta: { content: 'HELLO_B2' }, finish_reason: null }],
                })}\n\n`,
            ),
          );
          setTimeout(() => {
            try { ctrl.error(new Error('aborted')); } catch { /* ignore */ }
          }, 15);
        },
      });
      return new Response(s, { status: 200, headers: { 'content-type': 'text/event-stream' } });
    }) as typeof fetch,
    timeoutMs: 10_000,
    idleTimeoutMs: 500,
    noRetryAbortThresholdMs: 120,
    maxTries: 1,
    waitBetweenTriesMs: 5,
    endpoints: { minimax: { url: DEFAULT_PROVIDER_URLS.minimax, apiKey: 'mm-key' } },
  });
  let b2ErrMsg = '';
  try {
    await b2Llm.call({
      stage: 'ROUND_D1',
      seat: 'minimax4',
      fam: 'minimax',
      model: 'minimax/minimax-m4',
      messages: [{ role: 'user', content: 'b2-diag-tuple' }],
    });
  } catch (e) {
    b2ErrMsg = e instanceof Error ? e.message : String(e);
  }
  assert.match(b2ErrMsg, /SSE stream read error:\s*aborted/i, `expected SSE stream read error + aborted, got: ${b2ErrMsg}`);
  assert.match(b2ErrMsg, /ttft_ms=\d+/, `expected ttft_ms in B2 tuple, got: ${b2ErrMsg}`);
  assert.match(b2ErrMsg, /chunks=2\b/, `expected chunks=2 in B2 tuple, got: ${b2ErrMsg}`);
  assert.match(b2ErrMsg, /reasoning_chunks=1\b/, `expected reasoning_chunks=1 in B2 tuple, got: ${b2ErrMsg}`);
  assert.match(b2ErrMsg, /content_chars=8\b/, `expected content_chars=8 in B2 tuple, got: ${b2ErrMsg}`);
  assert.match(b2ErrMsg, /elapsed_ms=\d+/, `expected elapsed_ms in B2 tuple, got: ${b2ErrMsg}`);

  // --------------------------------------------------------------------------
  // WALL-15245/15246 FIX C: Invocation/step deadline bounds for retries
  // --------------------------------------------------------------------------

  // (e1) Insufficient remaining time after a 230s peer drop inside a 235s step budget (5s <= 10s reserve)
  //      fails closed IMMEDIATELY with step_deadline_exceeded (attempts=1, NEVER launches a fresh 720s retry)
  {
    let fakeNow = 1_700_000_000_000;
    let e1Attempts = 0;
    const e1Llm = createLiveLlmTransport({
      nowImpl: () => fakeNow,
      sleepImpl: async (ms: number) => { fakeNow += ms; },
      fetchImpl: (async () => {
        e1Attempts++;
        const s = new ReadableStream<Uint8Array>({
          start(ctrl) {
            ctrl.enqueue(
              enc.encode(
                `data: ${JSON.stringify({
                  id: 'fc_e1',
                  model: 'MiniMax-M4',
                  choices: [{ index: 0, delta: { reasoning_content: 'r' }, finish_reason: null }],
                })}\n\n`,
              ),
            );
            fakeNow += 230_000;
            ctrl.error(new Error('aborted'));
          },
        });
        return new Response(s, { status: 200, headers: { 'content-type': 'text/event-stream' } });
      }) as typeof fetch,
      timeoutMs: 720_000,
      idleTimeoutMs: 120_000,
      noRetryAbortThresholdMs: 120_000,
      maxTries: 3,
      waitBetweenTriesMs: 5_000,
      endpoints: { minimax: { url: DEFAULT_PROVIDER_URLS.minimax, apiKey: 'mm-key' } },
    });
    await assert.rejects(
      () =>
        e1Llm.call({
          stage: 'ROUND_D1',
          seat: 'minimax4',
          fam: 'minimax',
          model: 'minimax/minimax-m4',
          messages: [{ role: 'user', content: 'fix-c-e1' }],
          stepDeadlineMs: fakeNow + 235_000,
        }),
      (err: unknown) =>
        err instanceof ProviderResponseError &&
        err.nonRetryable === true &&
        /step_deadline_exceeded/i.test(err.message),
    );
    assert.equal(e1Attempts, 1, 'FIX C (e1): insufficient remaining step budget after 230s drop must fail closed on attempt 1');
  }

  // (e2) Sufficient remaining time after a 230s peer drop inside a 720s budget:
  //      attempt 2 runs with CAPPED attemptTimeoutMs strictly < 720s (485,000ms) and recovers cleanly;
  //      plus real-timer check confirming attempt 2's actual AbortController aborts at capped remaining budget
  {
    let fakeNow = 1_700_000_000_000;
    const seenAttempts: Array<{ attempt: number; attemptTimeoutMs: number; attemptTimeoutCappedByDeadline: boolean }> = [];
    const e2Llm = createLiveLlmTransport({
      nowImpl: () => fakeNow,
      sleepImpl: async (ms: number) => { fakeNow += ms; },
      onAttemptStart: info => {
        seenAttempts.push({
          attempt: info.attempt,
          attemptTimeoutMs: info.attemptTimeoutMs,
          attemptTimeoutCappedByDeadline: info.attemptTimeoutCappedByDeadline,
        });
      },
      fetchImpl: (async () => {
        if (seenAttempts.length === 1) {
          const s = new ReadableStream<Uint8Array>({
            start(ctrl) {
              ctrl.enqueue(
                enc.encode(
                  `data: ${JSON.stringify({
                    id: 'fc_e2_1',
                    model: 'MiniMax-M4',
                    choices: [{ index: 0, delta: { reasoning_content: 'r' }, finish_reason: null }],
                  })}\n\n`,
                ),
              );
              fakeNow += 230_000;
              ctrl.error(new Error('aborted'));
            },
          });
          return new Response(s, { status: 200, headers: { 'content-type': 'text/event-stream' } });
        }
        const ok = new ReadableStream<Uint8Array>({
          start(ctrl) {
            ctrl.enqueue(
              enc.encode(
                `data: ${JSON.stringify({
                  id: 'fc_e2_2',
                  model: 'MiniMax-M4',
                  choices: [{ index: 0, delta: { content: 'FIX_C_E2_RECOVERED' }, finish_reason: 'stop' }],
                })}\n\ndata: [DONE]\n\n`,
              ),
            );
            ctrl.close();
          },
        });
        return new Response(ok, { status: 200, headers: { 'content-type': 'text/event-stream' } });
      }) as typeof fetch,
      timeoutMs: 720_000,
      idleTimeoutMs: 120_000,
      noRetryAbortThresholdMs: 120_000,
      maxTries: 3,
      waitBetweenTriesMs: 5_000,
      endpoints: { minimax: { url: DEFAULT_PROVIDER_URLS.minimax, apiKey: 'mm-key' } },
    });
    const e2Res = await e2Llm.call({
      stage: 'ROUND_D1',
      seat: 'minimax4',
      fam: 'minimax',
      model: 'minimax/minimax-m4',
      messages: [{ role: 'user', content: 'fix-c-e2' }],
      stepDeadlineMs: fakeNow + 720_000,
    });
    assert.equal(e2Res.text, 'FIX_C_E2_RECOVERED');
    assert.equal(seenAttempts.length, 2);
    assert.equal(seenAttempts[0].attemptTimeoutMs, 720_000);
    assert.equal(seenAttempts[1].attemptTimeoutMs, 485_000, 'FIX C (e2): attempt 2 timeout must be capped to remaining 485s (< 720s)');
    assert.equal(seenAttempts[1].attemptTimeoutCappedByDeadline, true);

    // Real-timer proof: attempt 2 hangs and its actual timer aborts strictly under base timeoutMs (2500ms)
    let realAttempts = 0;
    const realCappedLlm = createLiveLlmTransport({
      fetchImpl: (async (_input: RequestInfo | URL, init?: RequestInit) => {
        realAttempts++;
        if (realAttempts === 1) {
          const s = new ReadableStream<Uint8Array>({
            start(ctrl) {
              ctrl.enqueue(
                enc.encode(
                  `data: ${JSON.stringify({
                    id: 'fc_real_1',
                    model: 'MiniMax-M4',
                    choices: [{ index: 0, delta: { content: 'p' }, finish_reason: null }],
                  })}\n\n`,
                ),
              );
              setTimeout(() => {
                try { ctrl.error(new Error('aborted')); } catch { /* ignore */ }
              }, 130);
            },
          });
          return new Response(s, { status: 200, headers: { 'content-type': 'text/event-stream' } });
        }
        return new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => reject(new Error('aborted')));
        });
      }) as typeof fetch,
      timeoutMs: 2_500,
      idleTimeoutMs: 500,
      noRetryAbortThresholdMs: 120,
      maxTries: 3,
      waitBetweenTriesMs: 5,
      endpoints: { minimax: { url: DEFAULT_PROVIDER_URLS.minimax, apiKey: 'mm-key' } },
    });
    const t0 = Date.now();
    await assert.rejects(
      () =>
        realCappedLlm.call({
          stage: 'ROUND_D1',
          seat: 'minimax4',
          fam: 'minimax',
          model: 'minimax/minimax-m4',
          messages: [{ role: 'user', content: 'fix-c-e2-real' }],
          stepDeadlineMs: t0 + 1_250,
        }),
      (err: unknown) =>
        err instanceof ProviderResponseError &&
        err.nonRetryable === true &&
        /step_deadline_exceeded/i.test(err.message),
    );
    assert.equal(realAttempts, 2);
    assert.ok(Date.now() - t0 < 2_200, 'attempt 2 must abort on capped remaining step deadline rather than full 2500ms retry');
  }

  // (e3) Default production deadline WITHOUT explicit stepDeadlineMs (`timeoutMs = 720_000`):
  //      (i) elapsed 715s -> fails closed immediately with step_deadline_exceeded (attempts=1);
  //      (ii) elapsed 230s -> attempt 2 capped to 485s (< 720s) and recovers cleanly
  {
    let fakeNow = 1_700_000_000_000;
    let e3FailAttempts = 0;
    const e3FailLlm = createLiveLlmTransport({
      nowImpl: () => fakeNow,
      sleepImpl: async (ms: number) => { fakeNow += ms; },
      fetchImpl: (async () => {
        e3FailAttempts++;
        const s = new ReadableStream<Uint8Array>({
          start(ctrl) {
            ctrl.enqueue(
              enc.encode(
                `data: ${JSON.stringify({
                  id: 'fc_e3_fail',
                  model: 'MiniMax-M4',
                  choices: [{ index: 0, delta: { reasoning_content: 'r' }, finish_reason: null }],
                })}\n\n`,
              ),
            );
            fakeNow += 715_000;
            ctrl.error(new Error('aborted'));
          },
        });
        return new Response(s, { status: 200, headers: { 'content-type': 'text/event-stream' } });
      }) as typeof fetch,
      timeoutMs: 720_000,
      idleTimeoutMs: 120_000,
      noRetryAbortThresholdMs: 120_000,
      maxTries: 3,
      waitBetweenTriesMs: 5_000,
      endpoints: { minimax: { url: DEFAULT_PROVIDER_URLS.minimax, apiKey: 'mm-key' } },
    });
    await assert.rejects(
      () =>
        e3FailLlm.call({
          stage: 'SYNTHESIS',
          seat: 'minimax4',
          fam: 'minimax',
          model: 'minimax/minimax-m4',
          messages: [{ role: 'user', content: 'fix-c-e3-no-explicit-deadline-fail' }],
        }),
      (err: unknown) =>
        err instanceof ProviderResponseError &&
        err.nonRetryable === true &&
        /step_deadline_exceeded/i.test(err.message),
    );
    assert.equal(e3FailAttempts, 1, 'FIX C (e3): production 720s call with no explicit stepDeadlineMs must fail closed when elapsed leaves <= 10s');

    let fakeNow2 = 1_700_000_000_000;
    const e3Seen: Array<{ attempt: number; attemptTimeoutMs: number; attemptTimeoutCappedByDeadline: boolean; effectiveStepDeadlineMs?: number }> = [];
    const e3OkLlm = createLiveLlmTransport({
      nowImpl: () => fakeNow2,
      sleepImpl: async (ms: number) => { fakeNow2 += ms; },
      onAttemptStart: info => e3Seen.push(info),
      fetchImpl: (async () => {
        if (e3Seen.length === 1) {
          const s = new ReadableStream<Uint8Array>({
            start(ctrl) {
              ctrl.enqueue(
                enc.encode(
                  `data: ${JSON.stringify({
                    id: 'fc_e3_ok_1',
                    model: 'MiniMax-M4',
                    choices: [{ index: 0, delta: { reasoning_content: 'r' }, finish_reason: null }],
                  })}\n\n`,
                ),
              );
              fakeNow2 += 230_000;
              ctrl.error(new Error('aborted'));
            },
          });
          return new Response(s, { status: 200, headers: { 'content-type': 'text/event-stream' } });
        }
        const ok = new ReadableStream<Uint8Array>({
          start(ctrl) {
            ctrl.enqueue(
              enc.encode(
                `data: ${JSON.stringify({
                  id: 'fc_e3_ok_2',
                  model: 'MiniMax-M4',
                  choices: [{ index: 0, delta: { content: 'FIX_C_E3_RECOVERED' }, finish_reason: 'stop' }],
                })}\n\ndata: [DONE]\n\n`,
              ),
            );
            ctrl.close();
          },
        });
        return new Response(ok, { status: 200, headers: { 'content-type': 'text/event-stream' } });
      }) as typeof fetch,
      timeoutMs: 720_000,
      idleTimeoutMs: 120_000,
      noRetryAbortThresholdMs: 120_000,
      maxTries: 3,
      waitBetweenTriesMs: 5_000,
      endpoints: { minimax: { url: DEFAULT_PROVIDER_URLS.minimax, apiKey: 'mm-key' } },
    });
    const e3Res = await e3OkLlm.call({
      stage: 'SYNTHESIS',
      seat: 'minimax4',
      fam: 'minimax',
      model: 'minimax/minimax-m4',
      messages: [{ role: 'user', content: 'fix-c-e3-no-explicit-deadline-ok' }],
    });
    assert.equal(e3Res.text, 'FIX_C_E3_RECOVERED');
    assert.equal(e3Seen.length, 2);
    assert.equal(e3Seen[0].effectiveStepDeadlineMs, 1_700_000_000_000 + 720_000);
    assert.equal(e3Seen[1].attemptTimeoutMs, 485_000);
    assert.equal(e3Seen[1].attemptTimeoutCappedByDeadline, true);
  }

  // (e4) stageSingleRound passes finite stepDeadlineMs bounded to <= Date.now() + 720_000
  {
    assert.equal(ROUND_STEP_DEADLINE_MS, 720_000);
    let capturedDeadline: number | undefined;
    const beforeMs = Date.now();
    const cpD1 = createInitialCheckpoint({
      run_token: 'ODV1-wr15-fixc',
      topic: 'Did Christ have a biological father?',
      defender: { engine: 'minimax4', profile: 'oracle' },
      challenger: { engine: 'spark', profile: 'plain' },
    });
    const seatDef: ModelSeatConfig = {
      seat: 'minimax4',
      fam: 'minimax',
      family: 'minimax',
      api_model: 'minimax/minimax-m4',
      active: true,
      max_tokens: 131072,
    };
    const seatChal: ModelSeatConfig = {
      seat: 'spark',
      fam: 'meta',
      family: 'meta',
      api_model: 'meta-muse-spark',
      active: true,
      max_tokens: 32000,
    };
    await stageSingleRound(
      {
        ...cpD1,
        seats: {
          defender: seatDef,
          challenger: seatChal,
          judges: [],
          reserve: null,
          alternates: [],
          enforcer: null,
          enforcer2: null,
          single_judge: null,
          synthesis: null,
          panel_expected: [],
        },
        arsenal: { oracle_side: 'defender', guards_count: 0, conclusions_count: 0, tensions_count: 0 },
        arsenal_raw: { guards_text: '', conclusions_text: '', tensions_text: '', sight_ids: [] },
      },
      {
        llm: {
          async call(req) {
            capturedDeadline = req.stepDeadlineMs;
            return { text: 'DECLARED CHAIN\nD1: [L1] Matthew 1:16.', prompt_tokens: 10, completion_tokens: 5, cost_usd: 0 };
          },
        },
        db: {
          readActiveModelCatalog: async () => [],
          readJudgeOrder: async () => ({ panel: [], alternate: [] }),
          readActiveGuardsAndConclusions: async () => ({ guards: [], conclusions: [], tensions: [] }),
          readVersesByRefs: async () => [],
          readVersesForTopic: async () => [],
          readOriginalWords: async () => [],
          readLexiconWords: async () => [],
          readStrongCounts: async () => [],
          recordDebateRow: async () => ({ recorded: true, id: '1' }),
          recordDebateRowTokens: async () => ({}),
          recordDebateJudgment: async () => ({}),
          recordEnforcerLog: async () => ({}),
          deriveDebateOutcome: async () => ({}),
          markGradingFailed: async () => ({}),
          uploadDriveTranscript: async () => ({ fileId: 'x' }),
        },
      } as unknown as OrchestratorTransports,
      'D1',
    );
    const afterMs = Date.now();
    assert.equal(typeof capturedDeadline, 'number', 'FIX C (e4): stageSingleRound must pass numeric stepDeadlineMs');
    assert.ok(Number.isFinite(capturedDeadline!), 'FIX C (e4): stepDeadlineMs must be finite');
    assert.ok(
      capturedDeadline! >= beforeMs + ROUND_STEP_DEADLINE_MS - 1_000 &&
        capturedDeadline! <= afterMs + ROUND_STEP_DEADLINE_MS,
      `FIX C (e4): stepDeadlineMs (${capturedDeadline}) must be bounded to ~Date.now() + 720_000`,
    );
  }
});

// ============================================================================
// WR-16 (v0.27.3 / WALL-15258): Amazon Ergo 1.0 Bedrock Converse Strips
// `temperature` on Sanitize & Wire While Preserving `maxTokens`, `cachePoint`,
// and Non-Ergo Bedrock `temperature`
// ============================================================================

test('WR-16 (v0.27.3 / WALL-15258): Bedrock Amazon Ergo omits inferenceConfig.temperature across all model ID forms and ASSUME_CHECK / Enforcer Copy 2 wire calls', async () => {
  // (a) sanitizeProviderRequest strips temperature (0 and 0.6) across all Ergo model forms (both one-shot ASSUME_CHECK and cached PANEL_JUDGING)
  for (const model of ['amazon/ergo-1.0', 'global.amazon.ergo-1.0', 'us.amazon.ergo-1.0', 'amazon.ergo-1.0', 'ergo-1.0']) {
    for (const stage of ['ASSUME_CHECK', 'PANEL_JUDGING']) {
      for (const temp of [0, 0.6]) {
        const san = sanitizeProviderRequest({
          fam: 'bedrock',
          model,
          stage,
          body: {
            model,
            max_tokens: 131072,
            temperature: temp,
            messages: [
              { role: 'system', content: 'System prompt.' },
              { role: 'user', content: 'Check assumptions in D1..C4.' },
            ],
          },
        });
        const ic = san.req_body.inferenceConfig as Record<string, unknown>;
        assert.deepEqual(ic, { maxTokens: 131072 }, `Ergo (${model}, ${stage}, temp=${temp}) must omit temperature`);
        assert.equal('temperature' in ic, false);
        assert.equal('temperature' in san.req_body, false);
        const sysBlocks = san.req_body.system as Array<Record<string, unknown>>;
        const hasCachePoint = sysBlocks.some(b => (b.cachePoint as { type?: string } | undefined)?.type === 'default');
        assert.equal(hasCachePoint, stage === 'PANEL_JUDGING', `cachePoint expectation for ${stage}`);
      }
    }
  }

  // (b) Non-Ergo Bedrock model still preserves inferenceConfig.temperature
  const nova = sanitizeProviderRequest({
    fam: 'bedrock',
    model: 'amazon.nova-pro-v1:0',
    stage: 'ASSUME_CHECK',
    body: {
      model: 'amazon.nova-pro-v1:0',
      max_tokens: 8000,
      temperature: 0.6,
      messages: [{ role: 'user', content: 'Check.' }],
    },
  });
  assert.deepEqual(nova.req_body.inferenceConfig, { maxTokens: 8000, temperature: 0.6 });

  // (c) Live wire transport replay for ASSUME_CHECK & CLOSE_ENFORCER_COPY2 with ergo (temp=0 & temp=0.6)
  const sentPayloads: Array<{ url: string; body: Record<string, unknown> }> = [];
  const llm = createLiveLlmTransport({
    endpoints: {
      bedrock: {
        url: DEFAULT_PROVIDER_URLS.bedrock,
        apiKey: 'test-bedrock-token',
      },
    },
    timeoutMs: 5_000,
    maxTries: 1,
    fetchImpl: (async (url: string | URL | Request, init?: RequestInit) => {
      const parsedBody = JSON.parse(String(init?.body || '{}')) as Record<string, unknown>;
      sentPayloads.push({ url: String(url), body: parsedBody });
      // Reject with exact live Bedrock Run 16 HTTP 400 if temperature ever appears anywhere on wire
      if (JSON.stringify(parsedBody).includes('temperature')) {
        return new Response(
          JSON.stringify({ message: "This model doesn't support the temperature field. Remove temperature and try again." }),
          { status: 400, headers: { 'content-type': 'application/json' } },
        );
      }
      return new Response(
        JSON.stringify({
          output: { message: { role: 'assistant', content: [{ text: 'ASSUME_CHECK_OK' }] } },
          stopReason: 'end_turn',
          usage: { inputTokens: 120, outputTokens: 20, totalTokens: 140 },
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      );
    }) as typeof fetch,
  });

  const acxTemp0 = await llm.call({
    stage: 'ASSUME_CHECK',
    seat: 'ergo',
    fam: 'bedrock',
    model: 'amazon/ergo-1.0',
    max_tokens: 131072,
    temperature: 0,
    cache_key: 'ODV1-run16-replay:assume_check:ergo:c2',
    conv_id: 'ODV1-run16-replay:assume_check:ergo:c2',
    messages: [
      { role: 'system', content: 'Assume check system.' },
      { role: 'user', content: 'Transcript body.' },
    ],
  });
  const acxTemp06 = await llm.call({
    stage: 'CLOSE_ENFORCER_COPY2',
    seat: 'ergo',
    fam: 'bedrock',
    model: 'global.amazon.ergo-1.0',
    max_tokens: 131072,
    temperature: 0.6,
    cache_key: 'ODV1-run16-replay:close_enforcer:ergo:c2',
    conv_id: 'ODV1-run16-replay:close_enforcer:ergo:c2',
    messages: [
      { role: 'system', content: 'Close enforcer copy 2 system.' },
      { role: 'user', content: 'Closing rounds.' },
    ],
  });

  assert.equal(acxTemp0.text, 'ASSUME_CHECK_OK');
  assert.equal(acxTemp06.text, 'ASSUME_CHECK_OK');
  assert.equal(sentPayloads.length, 2);
  for (const p of sentPayloads) {
    assert.match(p.url, /global\.amazon\.ergo-1\.0\/converse$/);
    assert.deepEqual(p.body.inferenceConfig, { maxTokens: 131072 });
    assert.equal('temperature' in (p.body.inferenceConfig as Record<string, unknown>), false);
    assert.equal('temperature' in p.body, false);
    assert.equal(JSON.stringify(p.body).includes('temperature'), false);
  }
});

// ============================================================================
// WR-17 (v0.27.4 / WALL-15269): Strict L2324 Reserve Judge 660s Timeout
// Headroom Clipped by 720s stepDeadlineMs inside postWithRetry
// ============================================================================

test('WR-17 (v0.27.4 / WALL-15269): stagePanelReserveSub passes 660s timeout_ms clipped at 720s stepDeadlineMs inside postWithRetry while sibling L1863/L2005 remain untouched at 540s', async () => {
  assert.equal(PANEL_CALL_TIMEOUT_MS, 540_000);
  assert.equal(PANEL_PRIMARY_CALL_TIMEOUT_MS, 660_000);
  assert.equal(PANEL_RESERVE_SUB_STEP_BUDGET_MS, 720_000);
  assert.ok(PANEL_PRIMARY_CALL_TIMEOUT_MS < PANEL_RESERVE_SUB_STEP_BUDGET_MS);

  const verdictJson = JSON.stringify({
    verdict_tag: 'HELD',
    defense_standing: 'SELF-SUPPORTED',
    challenge_standing: 'PROP-DEPENDENT',
    conceded_links: 0,
    challenger_conceded_links: 1,
  });

  const makeBaseCp = (overrides: Partial<DebateCheckpoint> = {}): DebateCheckpoint => {
    const cp0 = createInitialCheckpoint({
      topic: 'Run 16 reserve sub timeout headroom topic',
      defender: { engine: 'opus', profile: 'oracle' },
      challenger: { engine: 'sonnet', profile: 'plain' },
      run_token: 'ODV1-wr17-headroom',
      flags: { lazy_accept: true },
    });
    return {
      ...cp0,
      stage_cursor: 'PANEL_JUDGING',
      seats: {
        defender: { seat: 'opus', fam: 'anthropic', api_model: 'claude-opus-5-5', active: true, max_tokens: 32000 },
        challenger: { seat: 'sonnet', fam: 'anthropic', api_model: 'claude-sonnet-5-5', active: true, max_tokens: 32000 },
        judges: [
          { seat: 'qwen4max', fam: 'qwen', api_model: 'qwen4-max', active: true, max_tokens: 32000 },
          { seat: 'sol', fam: 'openai', api_model: 'gpt-6.1-sol', active: true, max_tokens: 32000 },
          { seat: 'chatgpt', fam: 'openai', api_model: 'gpt-6.1-terra', active: true, max_tokens: 32000 },
        ],
        reserve: { seat: 'glm54', fam: 'zai', api_model: 'glm-5.4', active: true, max_tokens: 131072 },
        alternates: [
          { seat: 'minimax4', fam: 'minimax', api_model: 'minimax-m4', active: true, max_tokens: 131072 },
        ],
        enforcer: { seat: 'sol62', fam: 'openai', api_model: 'gpt-6.2-sol', active: true, max_tokens: 32000 },
        enforcer2: { seat: 'ergo', fam: 'bedrock', api_model: 'amazon/ergo-1.0', active: true, max_tokens: 131072 },
        single_judge: null,
      },
      panel_prompts: [
        { seat: 'qwen4max', fam: 'qwen', api_model: 'qwen4-max', messages: [{ role: 'user', content: 'TRANSCRIPT' }] },
        { seat: 'sol', fam: 'openai', api_model: 'gpt-6.1-sol', messages: [{ role: 'user', content: 'TRANSCRIPT' }] },
        { seat: 'chatgpt', fam: 'openai', api_model: 'gpt-6.1-terra', messages: [{ role: 'user', content: 'TRANSCRIPT' }] },
      ],
      ...overrides,
    };
  };

  // (a) Strict L2324-only scope check:
  //     - stagePanelReserveSub (L2324) passes 660_000 + 720s stepDeadlineMs (fresh lazy posture AND pre-accepted).
  //     - Inline lazy-posture PANEL_JUDGING (L2005) and EARLY_ALTERNATE (L1863) stay untouched at 540_000.
  const recorded: Array<{ stage: string; seat: string; timeout_ms?: number; stepDeadlineMs?: number }> = [];
  const mockTransports: OrchestratorTransports = {
    db: {} as OrchestratorTransports['db'],
    llm: {
      async call(req: LlmCallRequest): Promise<LlmCallResponse> {
        recorded.push({
          stage: req.stage,
          seat: req.seat,
          timeout_ms: req.timeout_ms,
          stepDeadlineMs: req.stepDeadlineMs,
        });
        if (req.stage === 'ACCEPT_POSTURE') {
          return { text: 'I ACCEPT THIS POSTURE.', prompt_tokens: 20, completion_tokens: 6 };
        }
        if (req.stage === 'PANEL_JUDGING' && req.seat === 'qwen4max') {
          throw new Error('Provider qwen/qwen4-max HTTP 400 data_inspection_failed');
        }
        return { text: verdictJson, prompt_tokens: 200, completion_tokens: 60, finish_reason: 'stop' };
      },
    },
  };

  const afterPj = await stagePanelJudging(makeBaseCp({ posture_accepted: { qwen4max: true, chatgpt: true } }), mockTransports);
  assert.equal(afterPj.stage_cursor, 'PANEL_RESERVE_SUB');
  assert.equal(
    recorded.find(r => r.stage === 'PANEL_JUDGING' && r.seat === 'sol')?.timeout_ms,
    540_000,
    'Inline lazy-posture PANEL_JUDGING (L2005) remains untouched at 540_000 per WALL-15269 scope',
  );
  assert.equal(
    recorded.find(r => r.stage === 'PANEL_JUDGING' && r.seat === 'chatgpt')?.timeout_ms,
    660_000,
    'Already-postured PANEL_JUDGING remains 660_000',
  );

  // Reserve sub with fresh lazy posture (glm54)
  const subFreshT0 = Date.now();
  const afterSubFresh = await stagePanelReserveSub(afterPj, mockTransports);
  assert.equal(afterSubFresh.panel_judgments.length, 3);
  const subFreshCall = recorded.find(r => r.stage === 'RESERVE_JUDGING' && r.seat === 'glm54');
  assert.equal(subFreshCall?.timeout_ms, 660_000, 'RESERVE_JUDGING (fresh lazy posture) must pass 660_000');
  assert.ok(
    typeof subFreshCall?.stepDeadlineMs === 'number' &&
      subFreshCall.stepDeadlineMs >= subFreshT0 + 715_000 &&
      subFreshCall.stepDeadlineMs <= Date.now() + 720_000,
    'RESERVE_JUDGING (fresh lazy posture) must carry 720s stepDeadlineMs',
  );

  // Reserve sub with pre-accepted posture
  recorded.length = 0;
  const subPreT0 = Date.now();
  const afterSubPre = await stagePanelReserveSub(
    { ...afterPj, posture_accepted: { ...afterPj.posture_accepted, glm54: true } },
    mockTransports,
  );
  assert.equal(afterSubPre.panel_judgments.length, 3);
  const subPreCall = recorded.find(r => r.stage === 'RESERVE_JUDGING' && r.seat === 'glm54');
  assert.equal(subPreCall?.timeout_ms, 660_000, 'RESERVE_JUDGING (pre-accepted posture) must pass 660_000');
  assert.ok(
    typeof subPreCall?.stepDeadlineMs === 'number' &&
      subPreCall.stepDeadlineMs >= subPreT0 + 715_000 &&
      subPreCall.stepDeadlineMs <= Date.now() + 720_000,
    'RESERVE_JUDGING (pre-accepted posture) must carry 720s stepDeadlineMs',
  );

  // Sibling EARLY_ALTERNATE (L1863) stays untouched at 540_000 per WALL-15269 scope
  recorded.length = 0;
  const afterEa = await stageEarlyAlternate(makeBaseCp({ stage_cursor: 'EARLY_ALTERNATE' }), mockTransports);
  assert.equal(afterEa.early_alternate?.seat, 'minimax4');
  assert.equal(
    recorded.find(r => r.stage === 'EARLY_ALTERNATE' && r.seat === 'minimax4')?.timeout_ms,
    540_000,
    'EARLY_ALTERNATE (L1863) remains untouched at 540_000 per WALL-15269 scope',
  );

  // (b) End-to-end live transport + postWithRetry deadline clipping inside stagePanelReserveSub:
  //     Case 1: 15s lazy posture -> 705s left in 720s budget -> full 660_000ms attempt (NOT cut at 540_000ms).
  //     Case 2: 150s lazy posture -> 570s left in 720s budget -> postWithRetry clips attempt to 570_000ms (<= 720s < 800s).
  //     Case 3: 719.5s lazy posture -> 500ms left (<= 1s STEP_DEADLINE_MIN_ATTEMPT_MS) -> postWithRetry aborts step_deadline_exceeded before launching attempt 1.
  const runReserveWireScenario = async (postureDurationMs: number) => {
    const origDateNow = Date.now;
    let fakeNow = 1_735_000_000_000;
    Date.now = () => fakeNow;
    const attemptsSeen: Array<{
      attempt: number;
      attemptTimeoutMs: number;
      attemptTimeoutCappedByDeadline: boolean;
      effectiveStepDeadlineMs?: number;
    }> = [];
    let callIdx = 0;
    try {
      const liveLlm = createLiveLlmTransport({
        endpoints: {
          zai: {
            url: 'https://api.z.ai/api/paas/v4/chat/completions',
            apiKey: 'test-zai-key',
          },
        },
        nowImpl: () => fakeNow,
        maxTries: 1,
        onAttemptStart: info => {
          attemptsSeen.push(info);
        },
        fetchImpl: (async () => {
          callIdx += 1;
          if (callIdx === 1) {
            fakeNow += postureDurationMs;
            return new Response(
              JSON.stringify({
                id: 'zai-posture',
                model: 'glm-5.4',
                choices: [{ index: 0, message: { role: 'assistant', content: 'I ACCEPT THIS POSTURE.' }, finish_reason: 'stop' }],
                usage: { prompt_tokens: 100, completion_tokens: 8 },
              }),
              { status: 200, headers: { 'content-type': 'application/json' } },
            );
          }
          fakeNow += 5_000;
          return new Response(
            JSON.stringify({
              id: 'zai-judge',
              model: 'glm-5.4',
              choices: [{ index: 0, message: { role: 'assistant', content: verdictJson }, finish_reason: 'stop' }],
              usage: { prompt_tokens: 500, completion_tokens: 120 },
            }),
            { status: 200, headers: { 'content-type': 'application/json' } },
          );
        }) as unknown as typeof fetch,
      });

      const subCp = await stagePanelReserveSub(
        {
          ...afterPj,
          posture_accepted: { qwen4max: true, sol: true, chatgpt: true },
          posture_exchanges: {},
        },
        { db: {} as OrchestratorTransports['db'], llm: liveLlm },
      );
      return { stepStart: 1_735_000_000_000, subCp, attemptsSeen };
    } finally {
      Date.now = origDateNow;
    }
  };

  const fastPosture = await runReserveWireScenario(15_000);
  assert.equal(fastPosture.subCp.panel_judgments.length, 3);
  assert.equal(fastPosture.attemptsSeen.length, 2);
  assert.equal(
    fastPosture.attemptsSeen[1].attemptTimeoutMs,
    660_000,
    'After 15s lazy posture (705s remaining), reserve judge must get full 660s (11m), never 540s',
  );
  assert.equal(fastPosture.attemptsSeen[1].attemptTimeoutCappedByDeadline, false);
  assert.equal(fastPosture.attemptsSeen[1].effectiveStepDeadlineMs, fastPosture.stepStart + 720_000);

  const slowPosture = await runReserveWireScenario(150_000);
  assert.equal(slowPosture.subCp.panel_judgments.length, 3);
  assert.equal(slowPosture.attemptsSeen.length, 2);
  assert.equal(
    slowPosture.attemptsSeen[1].attemptTimeoutMs,
    570_000,
    'After 150s lazy posture (570s remaining), postWithRetry must clip 660s reserve judge to 570s inside 720s deadline',
  );
  assert.equal(slowPosture.attemptsSeen[1].attemptTimeoutCappedByDeadline, true);
  assert.equal(slowPosture.attemptsSeen[1].effectiveStepDeadlineMs, slowPosture.stepStart + 720_000);

  const exhaustedPosture = await runReserveWireScenario(719_500);
  assert.equal(exhaustedPosture.attemptsSeen.length, 1, 'Judge attempt must NOT launch when <= 1s (STEP_DEADLINE_MIN_ATTEMPT_MS) remains in 720s step deadline');
  assert.equal(exhaustedPosture.subCp.stage_cursor, 'PANEL_RESERVE_SUB');
  assert.ok(
    (exhaustedPosture.subCp.pending_panel_sub?.rejected_subs || []).some(
      r => r.startsWith('glm54:CALL_ERR(') && r.includes('step_deadline_exceeded'),
    ),
    `Expected glm54 step_deadline_exceeded yield, got ${JSON.stringify(exhaustedPosture.subCp.pending_panel_sub?.rejected_subs)}`,
  );
});
