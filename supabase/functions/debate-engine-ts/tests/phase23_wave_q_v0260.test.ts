/**
 * Phase 23 -- Wave Q (`debate-engine-ts v0.26.0`, strictly offline) Verification Suite
 *
 * AG Run 14 Forensic Audit + Claude Debate Team One-Voice Report (`WALL-15175`, `#2642` + `#2643`).
 * 100% self-contained (WQ-0..WQ-11 run cleanly on a pure Git checkout with zero `inputs/` dependency;
 * WQ-12 additionally replays the full local `inputs/run_ts14/` archive when present on disk).
 *
 * Covers:
 *   - `WQ-0`: `SERVICE_VERSION === '0.26.0'`, `/api/debate/health 200 OK`, `44/44` Vercel mirror byte parity,
 *             hygiene (`0` raw em/en dashes, `0` CRLF, `0` `04.0` reasoning keys, Plain Challenger `csys` locked).
 *   - `WQ-1` (`BUG-TS14-1`): `collapseDuplicateGroundMarkers`, `sweepDuplicateGroundMarkersInText`,
 *             `applyCureReplyEdits`, `syncPostSendBackJudgmentLines`, and `applyErt386AndCpdSync` eliminate
 *             raw pass-1 / `K-SU` duplicate `. GROUND:` markers (`sol 1407 L25/27/28/29`) while preserving
 *             100% of prose verbatim and remaining 100% idempotent.
 *   - `WQ-2` (`BUG-TS14-2` + `WALL-15175 2c/2d`): Step `5c` `BASIS:` supersession (`chatgpt 1408 L108`),
 *             `CHALLENGER CHAIN MARK` zero-conceded stale tails (`qwen4max 1406 L146`, `chatgpt 1408 L135`),
 *             per-point `ANSWER CHECKS:` sync (`qwen4max 1406 P4..P6`, `chatgpt 1408 P8`), and
 *             recomputed `RULING` card `CLAIM:` / defensive `APPLIED:` supersession (`1406 L131`, `1408 L127`).
 *   - `WQ-3` (`BUG-TS14-3`): `auditSynthesisChecksSK` eliminates all `7` Run 14 `S-I`/`S-J` false positives
 *             (`SYN L22`, `L35/37/40`, `L66`, `L76/80`) while preserving genuine `S-I`/`S-J` detection.
 *   - `WQ-4` (`BUG-TS14-4`): Step `5c` omits no-op `[superseded original TALLY TOTAL DEFENDER 0 | CHALLENGER 0 | SPLIT 8]`
 *             on `sol 1407 L126`, emits `[superseded original ANSWER CHECKS ...]` when only AC counts move,
 *             and emits `[superseded original TALLY TOTAL ...]` only when `DEFENDER | CHALLENGER | SPLIT` changes.
 *   - `WQ-5` (`BUG-TS14-5`): `extractScopedVerseKeys` & `auditDefenderNewVerses` resolve spelled-out ordinals
 *             (`Second Samuel 7:12` -> `2 Samuel 7:12`, `First Kings`, `Third John`) and prevent `REFP_SENT`
 *             lookahead starvation across periods (`0` phantom `Genesis 7:12` on Run 14 `CR3 L155`).
 *   - `WQ-6` (`BUG-TS14-6`): `auditL2VerseBinding` clears all `3` Run 14 `CR2` false positives (`L21`/`L305`
 *             `[L2] (theirs) -- fails:` under `## ANSWER:` after `[L4]`, and `L449` `Failed layers: [L2] and [L4].`
 *             before `PRESSED WITH:`) while catching genuine unbound `[L2]` claims.
 *   - `WQ-7` (`BUG-TS14-7`): `extractSynthesisGiveGroundClaims` centers the excerpt around the matched quote
 *             instead of `c.slice(0, 260)` so Run 14 `challenger_r3.txt L73` (`Y2.1`) and 1,200-char lines
 *             never amputate `"while the house of David is given to Joseph"`.
 *   - `WQ-8` (`BUG-TS14-8`): `stagePrePanelCloseChal` unconditionally rejects intra-round `[CR4]`-vs-`[CR4]`
 *             and `[DR4]`-vs-`[DR4]` pairs even with distinct quotes (`78228`/`78229`), while keeping genuine
 *             cross-round `[CR1]`-vs-`[CR4]` contradictions confirmed.
 *   - `WQ-9` (`BUG-TS14-9` + `WALL-15175 2b`): `extractExplicitVersesForStrongTag` + `stageGrounding` catch BOTH
 *             `H2029 (Ruth 4:13)` (`CR1 L333` & `CR4 L475`) AND `H5959 (Genesis 24:16)` (`CR3 L403`) even when
 *             valid occurrences stand in the same round, while preserving valid `COUNTED`, `T4(b)` contrasts,
 *             mixed multi-tag lines, and `N6` unfetched-verse safety.
 *   - `WQ-10` (`BUG-TS14-10`): `scanAndVerifyCitations` grades Run 14 `CR4 L131` `Hebrews 2:16` (1611 margin wording
 *             + valid `[key: alt]` bracket) as `MATCHES (MARGIN)` while rejecting altered margin wording,
 *             altered brackets, and genuine Run 14 `CR1` wording diffs (`1 Samuel 2:20`, `Luke 1:42`).
 *   - `WQ-11` (`BUG-TS14-11`): `evaluateTrialSkippedCureItem`, `evaluateCureReplySubstance`, and `runCureEvaluate`
 *             report the actual enforced K- defect count on that seat instead of hardcoding `0 enforced K- defects`.
 *   - `WQ-12`: Optional full on-disk replay of `inputs/run_ts14/` when present locally.
 *
 * Run:
 *   node --experimental-strip-types --test supabase/functions/debate-engine-ts/tests/phase23_wave_q_v0260.test.ts
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { SERVICE_VERSION } from '../core/contracts.ts';
import { handleRequest } from '../index.ts';
import {
  checkKTally,
  evaluateCureReplySubstance,
  evaluateTrialSkippedCureItem,
  filterCurePromptItems,
} from '../core/cure.ts';
import { applyCureReplyEdits } from '../core/panel_cure_audit.ts';
import {
  collectChangedAnswerChecksBetweenTexts,
  runCureEvaluate,
  syncPostSendBackJudgmentLines,
} from '../core/panel_pipeline.ts';
import {
  auditDefenderNewVerses,
  auditL2VerseBinding,
  extractScopedVerseKeys,
} from '../core/round_audit.ts';
import {
  collapseDuplicateGroundMarkers,
  sweepDuplicateGroundMarkersInText,
} from '../core/sendback.ts';
import { createInitialCheckpoint } from '../orchestrator/runner.ts';
import { applyErt386AndCpdSync } from '../orchestrator/stages_panel.ts';
import {
  auditSynthesisChecksSK,
  extractExplicitVersesForStrongTag,
  extractStrongsFromTexts,
  extractSynthesisGiveGroundClaims,
  scanAndVerifyCitations,
  stageGrounding,
  stagePrePanelCloseChal,
  stagePrePanelCloseDef,
} from '../orchestrator/stages_rounds.ts';
import {
  buildInitSystemPrompts,
  EXPECTED_PLAIN_CSYS_LENGTH,
  EXPECTED_PLAIN_CSYS_SHA256_16,
} from '../prompts/intake_prompts.ts';
import type { JudgeSeatOutcome } from '../core/panel_pipeline.ts';
import type { OrchestratorTransports } from '../orchestrator/transports.ts';

const THIS_DIR = path.dirname(fileURLToPath(import.meta.url));
const ENGINE_ROOT = path.resolve(THIS_DIR, '..');
const REPO_ROOT = path.resolve(ENGINE_ROOT, '..', '..', '..');
const VERCEL_ENGINE_ROOT = path.join(REPO_ROOT, 'vercel-dashboard', 'engine');

function walkRuntimeTs(dir: string, base = dir): string[] {
  const out: string[] = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    if (e.isDirectory()) {
      if (e.name === 'tests' || e.name === 'node_modules' || e.name.startsWith('.')) continue;
      out.push(...walkRuntimeTs(path.join(dir, e.name), base));
    } else if (e.isFile() && e.name.endsWith('.ts')) {
      out.push(path.relative(base, path.join(dir, e.name)).replace(/\\/g, '/'));
    }
  }
  return out;
}

function sha256_16(text: string): string {
  return crypto.createHash('sha256').update(text, 'utf8').digest('hex').slice(0, 16);
}

// ============================================================================
// WQ-0: Version, Health, 44/44 Vercel Mirror Parity, Rulings 382/383, Hygiene
// ============================================================================

test('WQ-0: SERVICE_VERSION >= 0.26.0, /api/debate/health 200 OK, 44/44 Vercel mirror byte-identical, Plain csys locked, clean hygiene', async () => {
  const [maj, min] = SERVICE_VERSION.split('.').map(Number);
  assert.ok(maj > 0 || (maj === 0 && min >= 26), `expected SERVICE_VERSION >= 0.26.0, got ${SERVICE_VERSION}`);

  const res = await handleRequest(new Request('http://localhost/api/debate/health', { method: 'GET' }));
  assert.equal(res.status, 200);
  const body = (await res.json()) as Record<string, unknown>;
  assert.equal(body.ok, true);
  assert.equal(body.service_version, SERVICE_VERSION);
  assert.equal(res.headers.get('x-service-version'), SERVICE_VERSION);

  const srcFiles = walkRuntimeTs(ENGINE_ROOT);
  const dstFiles = walkRuntimeTs(VERCEL_ENGINE_ROOT);
  assert.equal(srcFiles.length, 44, `expected 44 runtime TS files, got ${srcFiles.length}`);
  assert.deepEqual(dstFiles, srcFiles, 'Vercel mirror runtime TS file list must match source');
  for (const rel of srcFiles) {
    const a = fs.readFileSync(path.join(ENGINE_ROOT, rel));
    const b = fs.readFileSync(path.join(VERCEL_ENGINE_ROOT, rel));
    assert.ok(a.equals(b), `Vercel mirror drifted on ${rel}`);
  }

  // Rulings 382/383: Plain Challenger csys locked unchanged
  const prompts = buildInitSystemPrompts({
    topic: 'Test topic',
    defender_profile: 'oracle',
    challenger_profile: 'plain',
    arsenal: {
      sights: [],
      conclusions: [],
      guards: [],
      tensions: [],
      retrieval_error: null,
    },
  });
  assert.equal(prompts.csys.length, EXPECTED_PLAIN_CSYS_LENGTH);
  assert.equal(sha256_16(prompts.csys), EXPECTED_PLAIN_CSYS_SHA256_16);

  // Hygiene across Wave Q touched files: 0 raw em/en dashes, 0 CR, 0 operator name, 0 04.0 reasoning keys
  const nameRe = new RegExp(['er', 'ic', '\\s+ma', 'gee'].join(''), 'i');
  const reasoningRe = /\b(?:reasoning_effort|thinking_budget|thinking_config)\b/i;
  const waveQFiles = [
    path.join(ENGINE_ROOT, 'core', 'contracts.ts'),
    path.join(ENGINE_ROOT, 'core', 'sendback.ts'),
    path.join(ENGINE_ROOT, 'core', 'cure.ts'),
    path.join(ENGINE_ROOT, 'core', 'panel_cure_audit.ts'),
    path.join(ENGINE_ROOT, 'core', 'panel_pipeline.ts'),
    path.join(ENGINE_ROOT, 'core', 'round_audit.ts'),
    path.join(ENGINE_ROOT, 'orchestrator', 'stages_panel.ts'),
    path.join(ENGINE_ROOT, 'orchestrator', 'stages_rounds.ts'),
    path.join(THIS_DIR, 'phase23_wave_q_v0260.test.ts'),
  ];
  for (const abs of waveQFiles) {
    const raw = fs.readFileSync(abs, 'utf8');
    const rel = path.relative(REPO_ROOT, abs);
    assert.equal(raw.includes('\u2014'), false, `raw em dash found in ${rel}`);
    assert.equal(raw.includes('\u2013'), false, `raw en dash found in ${rel}`);
    assert.equal(raw.includes('\r'), false, `CRLF found in ${rel}`);
    assert.equal(nameRe.test(raw), false, `operator name found in ${rel}`);
    // Exclude this test file's own regex literal when checking for 04.0 reasoning keys
    if (!rel.endsWith('phase23_wave_q_v0260.test.ts')) {
      assert.equal(reasoningRe.test(raw), false, `04.0 reasoning key found in ${rel}`);
    }
  }
});

// ============================================================================
// WQ-1 (BUG-TS14-1): Pass-1 / K-SU Duplicate GROUND: Sweep (`sol 1407 L25/27/28/29`)
// ============================================================================

test('WQ-1 (BUG-TS14-1): sweepDuplicateGroundMarkersInText, Cure, Send-Back sync, and applyErt386AndCpdSync eliminate raw pass-1 duplicate GROUND: markers idempotently', () => {
  const solL25 =
    'D2 vs C6 (Acts 2:30; Romans 1:3; Galatians 4:4; Genesis 3:15): UNDERDETERMINED -- Davidic flesh does not by itself settle immediate paternity -- POINT: P2 -- GROUND: [L1] Romans 1:3 "made of the seed of David according to the flesh"; [L2] sperma (G4690, seed and offspring) includes "by implication, offspring" [CR3; DR3]; [L3] Acts 2:30 "of the fruit of his loins, according to the flesh" and Galatians 4:4 "made of a woman". DEFENDER [CR3]: "The woman-side rows therefore stand with named fathers"; CHALLENGER [DR3]: "while the house of David is given to Joseph". CR3 answers the mother-side and seed witnesses, and DR3 answers the Davidic-line witnesses. GROUND: Both acknowledge Davidic bodily descent while disputing the inferred route to Christ.';
  const solL27 =
    'D4 vs C2 (Matthew 1:18; Matthew 1:25; Genesis 4:1): UNDERDETERMINED -- the chronology is shared -- POINT: P4 -- GROUND: [L1] Matthew 1:18 "before they came together, she was found with child of the Holy Ghost". CR3 and CR4 answer the three witnesses; DR3 answers all eight counter-witnesses. GROUND: The full lexical range admits both readings.';
  const boldQuotedDup =
    'D5 vs C3 (Matthew 1:20): UNDERDETERMINED -- POINT: P6 -- GROUND: [L1] Matthew 1:20 "is of the Holy Ghost." **GROUND:** Both accept the source clause.';
  const singleGround =
    'D1 vs C6 (Genesis 35:11): UNDERDETERMINED -- POINT: P1 -- GROUND: [L1] Genesis 35:11 "kings shall come out of thy loins." Both readings stand.';
  const auditLine = '[AUDIT v21: D2 vs C6 GROUND: kept GROUND: untouched]';

  const collapsed25 = collapseDuplicateGroundMarkers(solL25);
  assert.equal((collapsed25.match(/\bGROUND\s*:/gi) || []).length, 1);
  assert.ok(
    collapsed25.includes('DR3 answers the Davidic-line witnesses. Both acknowledge Davidic bodily descent'),
    'prose must be preserved verbatim with single space after period',
  );
  assert.equal(collapseDuplicateGroundMarkers(collapsed25), collapsed25, 'must be idempotent');

  const collapsedBold = collapseDuplicateGroundMarkers(boldQuotedDup);
  assert.equal((collapsedBold.match(/\bGROUND\s*:/gi) || []).length, 1);
  assert.ok(collapsedBold.includes('"is of the Holy Ghost." Both accept the source clause.'));

  assert.equal(collapseDuplicateGroundMarkers(singleGround), singleGround, 'single GROUND: untouched');

  const doc = [
    'VERDICT SUMMARY: HELD',
    'WHICH HOLDS: DEFENDER',
    'KEYSTONE: D6 -- STANDS',
    'DEFENSE STANDING: SELF-SUPPORTED',
    'CHALLENGE STANDING: SELF-SUPPORTED',
    'CONCEDED LINKS: 0',
    'CHALLENGER CONCEDED LINKS: 0',
    'RESULT: DEFENDER WINS',
    singleGround,
    solL25,
    solL27,
    auditLine,
  ].join('\n');

  const swept = sweepDuplicateGroundMarkersInText(doc);
  assert.equal(
    swept
      .split('\n')
      .filter(l => !l.startsWith('[AUDIT') && (l.match(/\bGROUND\s*:/gi) || []).length > 1).length,
    0,
  );
  assert.ok(swept.includes(auditLine), '[AUDIT lines must stay untouched');
  assert.equal(sweepDuplicateGroundMarkersInText(swept), swept, 'sweep must be idempotent');

  // Non-CHANGE-TO K-SU cure still sweeps untouched pass-1 duplicate GROUND: lines
  const cureRes = applyCureReplyEdits(
    doc,
    'ITEM 1 (K-SU): The answer [CR1] reads Romans 1:3 and Romans 1:4 together.',
    [{ rule: 'K-SU', link: 'D2 vs C6', line: solL25 }],
  );
  assert.equal(
    cureRes.text
      .split('\n')
      .filter(l => !l.startsWith('[AUDIT') && (l.match(/\bGROUND\s*:/gi) || []).length > 1).length,
    0,
    'applyCureReplyEdits must sweep untouched pass-1 duplicate GROUND: lines',
  );

  // Clean seat with 0 cures & 0 send-backs still swept inside applyErt386AndCpdSync
  const cleanOutcome: JudgeSeatOutcome = {
    seat: 'sol',
    api_model: 'gpt-6.1-sol',
    raw_text: doc,
    framework_verdict: 'HELD',
    defense_standing: 'SELF-SUPPORTED',
    challenge_standing: 'SELF-SUPPORTED',
    conceded_links: 0,
    challenger_conceded_links: 0,
    drv_items: [],
    drv_uncured: 0,
    removed: false,
    removed_reason: null,
    truncated: false,
    audit_marks: [],
  };
  const finalSeat = applyErt386AndCpdSync(cleanOutcome);
  assert.equal(
    finalSeat.raw_text
      .split('\n')
      .filter(l => !l.startsWith('[AUDIT') && (l.match(/\bGROUND\s*:/gi) || []).length > 1).length,
    0,
    'applyErt386AndCpdSync must sweep untouched pass-1 duplicate GROUND: lines before persist',
  );
});

// ============================================================================
// WQ-2 (BUG-TS14-2 + WALL-15175 2c/2d): 5c BASIS:, CHALLENGER CHAIN MARK,
// Per-Point ANSWER CHECKS:, and RULING CLAIM:/APPLIED: Supersession
// ============================================================================

test('WQ-2 (BUG-TS14-2 + WALL-15175 2c/2d): Step 5c BASIS:, CHAIN MARK c=0, per-point ANSWER CHECKS:, and RULING CLAIM:/APPLIED: sync cleanly & idempotently', () => {
  // 2a + 2b + 2c + 2d on Run 14 chatgpt 1408 structure
  const chatgptBefore = [
    'VERDICT SUMMARY: HELD',
    'P1: D1 vs C6 -- DEFENDER: "seed" (Genesis 35:11) -- CHALLENGER: "woman" (Galatians 4:4)',
    'P8: D6 vs C5 -- DEFENDER: "Joseph" (Matthew 1:19) -- CHALLENGER: "virgin" (Matthew 1:23; Isaiah 7:14)',
    'WHICH HOLDS: DEFENDER',
    'KEYSTONE: D6 -- STANDS',
    'DEFENSE STANDING: SELF-SUPPORTED',
    'CHALLENGE STANDING: SELF-SUPPORTED',
    'CONCEDED LINKS: 0',
    'CHALLENGER CONCEDED LINKS: 0',
    'RESULT: DEFENDER WINS',
    'D1 vs C6 (Genesis 35:11): UNDERDETERMINED -- POINT: P1 -- GROUND: [L1] Genesis 35:11.',
    'D6 vs C5 (Matthew 1:23): UNDERDETERMINED -- POINT: P8 -- GROUND: [L1] Matthew 1:23; [L3] Isaiah 7:14.',
    'ANSWER CHECK: Genesis 35:11 -- [CR4] -- MEANS: "a" -- ANSWER: "b" -- MEETS -- ok.',
    'ANSWER CHECK: Matthew 1:23 -- [CR4] -- MEANS: "Virgin with child" -- ANSWER: "word range" -- MISSES -- old.',
    'ANSWER CHECK: Isaiah 7:14 -- [CR4] -- MEANS: "Virgin shall conceive" -- ANSWER: "clock" -- MISSES -- old.',
    'ANSWER CHECK: Luke 1:34 -- [CR4] -- MEANS: "know not" -- ANSWER: "present" -- MEETS -- ok.',
    'ANSWER CHECK: Luke 1:35 -- [CR4] -- MEANS: "come upon" -- ANSWER: "title" -- MEETS -- ok.',
    'ROUND TALLY',
    'P1 (D1 vs C6): SPLIT -- ANSWER CHECKS: DEF 1/1 MEETS, CHAL 0/0 MEETS -- LAYERS: [L1][L3][L4] -- BASIS: The descriptions coexist.',
    'P8 (D6 vs C5): CHALLENGER -- ANSWER CHECKS: DEF 2/4 MEETS, CHAL 5/8 MEETS -- LAYERS: [L1][L2][L3][L4] -- BASIS: The defender\'s proposed relation does not fit the sign as answered.',
    'TALLY TOTAL: DEFENDER 0 | CHALLENGER 1 | SPLIT 1 -- ANSWER CHECKS: DEF 3/5 MEETS (2 MISSES, 0 FAILS) | CHAL 0/0 MEETS (0 MISSES, 0 FAILS)',
    'FINAL: CHALLENGER',
    'RULING -- D6 vs C5 and keystone D6 -- UNDERDETERMINED (pkgRCD)',
    'CLAIM: The proposed prior relation is not fitted to the sign\'s virgin conceiving and being with child.',
    'APPLIED: The rule requires the answer to fit the sign; so D6 is broken.',
    'CHALLENGER CHAIN MARK: FOOTED -- Its constructed reading exhibits text and supporting layers, though two listed premises are unexhibited under the answer and given-fact rules.',
  ].join('\n');

  const chatgptAfterSb = chatgptBefore
    .replace('ANSWER CHECK: Matthew 1:23 -- [CR4] -- MEANS: "Virgin with child" -- ANSWER: "word range" -- MISSES -- old.', 'ANSWER CHECK: Matthew 1:23 -- [CR4] -- MEANS: "Virgin with child" -- ANSWER: "word range" -- MEETS -- fixed.')
    .replace('ANSWER CHECK: Isaiah 7:14 -- [CR4] -- MEANS: "Virgin shall conceive" -- ANSWER: "clock" -- MISSES -- old.', 'ANSWER CHECK: Isaiah 7:14 -- [CR4] -- MEANS: "Virgin shall conceive" -- ANSWER: "clock" -- MEETS -- fixed.');

  const acDeltas = collectChangedAnswerChecksBetweenTexts(chatgptBefore, chatgptAfterSb);
  assert.equal(acDeltas.length, 2, 'must detect both E-ANS MISSES->MEETS flips');
  assert.equal(acDeltas[0].side, 'DEF');
  assert.equal(acDeltas[0].verse, 'Matthew 1:23');
  assert.equal(acDeltas[1].verse, 'Isaiah 7:14');

  const synced1 = syncPostSendBackJudgmentLines(chatgptAfterSb, {
    movedLinks: ['D6', 'C5', 'C6'],
    movedConcededSides: ['DEFENDER', 'CHALLENGER'],
    whichHoldsChanged: true,
    changedAnswerChecks: acDeltas,
  });

  const p8Line = synced1.text.split('\n').find(l => l.startsWith('P8 (D6 vs C5):'))!;
  assert.ok(p8Line.includes('SPLIT -- [superseded original CHALLENGER'), 'P8 award flipped to SPLIT');
  assert.ok(p8Line.includes('DEF 4/4 MEETS'), `P8 per-point DEF AC must sync 2/4 -> 4/4, got: ${p8Line}`);
  assert.ok(
    p8Line.includes('[superseded original DEF 2/4 MEETS after send-back recompute (pkgRCD)]'),
    `Wave Q v2 FIX 2: P8 must carry original DEF 2/4 superseded tag (not intermediate 3/4), got: ${p8Line}`,
  );
  assert.equal(
    (p8Line.match(/\[superseded original DEF \d+\/\d+ MEETS after send-back recompute \(pkgRCD\)\]/g) || []).length,
    1,
    'Wave Q v2 FIX 2: multi-flip DEF update must emit exactly one original DEF tag',
  );
  assert.equal(
    p8Line.includes('[superseded original CHAL '),
    false,
    'Wave Q v2 FIX 2: unchanged CHAL count on P8 must NOT emit a CHAL superseded tag',
  );
  assert.ok(
    p8Line.includes(
      "BASIS: The defender's proposed relation does not fit the sign as answered. [superseded after send-back recompute (pkgRCD): D6 vs C5 is now UNDERDETERMINED]",
    ),
    `P8 BASIS must be superseded verbatim, got: ${p8Line}`,
  );
  const p1Line = synced1.text.split('\n').find(l => l.startsWith('P1 (D1 vs C6):'))!;
  assert.equal(p1Line.includes('superseded'), false, 'untouched SPLIT P1 must stay untouched');

  // Wave Q v2 FIX 2: both DEF and CHAL changed on same P<n> line, staged multi-pass preservation,
  // and net-zero reversal stripping
  const bothSidesDoc = [
    'WHICH HOLDS: DEFENDER',
    'D1 vs C6 (Genesis 35:11): UNDERDETERMINED -- POINT: P1 -- GROUND: [L1] Genesis 35:11.',
    'D5 vs C3 (Matthew 1:20; Luke 1:35): UNDERDETERMINED -- POINT: P5 -- GROUND: [L1] Matthew 1:20; Luke 1:35.',
    'ANSWER CHECK: Matthew 1:20 -- [CR4] -- MEANS: "a" -- ANSWER: "b" -- MEETS -- ok.',
    'ANSWER CHECK: Luke 1:35 -- [DR4] -- MEANS: "c" -- ANSWER: "d" -- MISSES -- fixed.',
    'ROUND TALLY',
    'P1 (D1 vs C6): SPLIT -- ANSWER CHECKS: DEF 3/3 MEETS, CHAL 1/1 MEETS -- LAYERS: [L1][L3] -- BASIS: Both stand.',
    'P5 (D5 vs C3): SPLIT -- ANSWER CHECKS: DEF 1/4 MEETS, CHAL 8/8 MEETS -- LAYERS: [L1][L2][L3][L4] -- BASIS: Both stand.',
    'TALLY TOTAL: DEFENDER 0 | CHALLENGER 0 | SPLIT 2',
    'FINAL: DEFENDER',
  ].join('\n');
  const bothPass1 = syncPostSendBackJudgmentLines(bothSidesDoc, {
    movedLinks: ['D5', 'C3'],
    changedAnswerChecks: [
      { side: 'DEF', verse: 'Matthew 1:20', from_grade: 'MISSES', to_grade: 'MEETS', delta_meets: 1 },
      { side: 'CHAL', verse: 'Luke 1:35', from_grade: 'MEETS', to_grade: 'MISSES', delta_meets: -1 },
    ],
  });
  const p5Pass1 = bothPass1.text.split('\n').find(l => l.startsWith('P5 (D5 vs C3):'))!;
  assert.ok(p5Pass1.includes('DEF 2/4 MEETS, CHAL 7/8 MEETS'), `P5 pass 1 counts updated, got: ${p5Pass1}`);
  assert.ok(
    p5Pass1.includes('[superseded original DEF 1/4 MEETS after send-back recompute (pkgRCD)]'),
    `P5 must record original DEF 1/4 tag, got: ${p5Pass1}`,
  );
  assert.ok(
    p5Pass1.includes('[superseded original CHAL 8/8 MEETS after send-back recompute (pkgRCD)]'),
    `P5 must record original CHAL 8/8 tag, got: ${p5Pass1}`,
  );
  const p1Unchanged = bothPass1.text.split('\n').find(l => l.startsWith('P1 (D1 vs C6):'))!;
  assert.equal(p1Unchanged.includes('[superseded'), false, 'unchanged P1 must carry zero superseded tags');
  // Second stage flips DEF again (2/4 -> 3/4): must preserve original DEF 1/4 without duplication
  const bothPass2 = syncPostSendBackJudgmentLines(bothPass1.text, {
    movedLinks: ['D5', 'C3'],
    changedAnswerChecks: [
      { side: 'DEF', verse: 'Matthew 1:20', from_grade: 'MISSES', to_grade: 'MEETS', delta_meets: 1 },
    ],
  });
  const p5Pass2 = bothPass2.text.split('\n').find(l => l.startsWith('P5 (D5 vs C3):'))!;
  assert.ok(p5Pass2.includes('DEF 3/4 MEETS, CHAL 7/8 MEETS'), `P5 pass 2 DEF 2/4 -> 3/4, got: ${p5Pass2}`);
  assert.equal(
    (p5Pass2.match(/\[superseded original DEF 1\/4 MEETS after send-back recompute \(pkgRCD\)\]/g) || []).length,
    1,
    'second-stage DEF flip must retain original DEF 1/4 tag exactly once',
  );
  assert.equal(
    (p5Pass2.match(/\[superseded original CHAL 8\/8 MEETS after send-back recompute \(pkgRCD\)\]/g) || []).length,
    1,
    'CHAL 8/8 tag must remain intact exactly once',
  );
  // Idempotent re-run without changedAnswerChecks
  assert.equal(
    syncPostSendBackJudgmentLines(bothPass2.text, { movedLinks: ['D5', 'C3'] }).text,
    bothPass2.text,
    'both-sides P5 sync must be 100% idempotent',
  );
  assert.equal(checkKTally(bothPass2.text, { allowMissingForLegacy: false }).ok, true);
  // Reversing CHAL back to 8/8 strips the CHAL superseded tag cleanly (no bogus no-op tag)
  const bothReverted = syncPostSendBackJudgmentLines(bothPass2.text, {
    movedLinks: ['D5', 'C3'],
    changedAnswerChecks: [
      { side: 'CHAL', verse: 'Luke 1:35', from_grade: 'MISSES', to_grade: 'MEETS', delta_meets: 1 },
    ],
  });
  const p5Reverted = bothReverted.text.split('\n').find(l => l.startsWith('P5 (D5 vs C3):'))!;
  assert.ok(p5Reverted.includes('CHAL 8/8 MEETS'), `CHAL reverted to 8/8, got: ${p5Reverted}`);
  assert.equal(
    p5Reverted.includes('[superseded original CHAL '),
    false,
    `reverted CHAL 8/8 must strip no-op CHAL superseded tag, got: ${p5Reverted}`,
  );
  assert.ok(
    p5Reverted.includes('[superseded original DEF 1/4 MEETS after send-back recompute (pkgRCD)]'),
    'DEF 1/4 tag must stay intact when only CHAL reverts',
  );

  const claimLine = synced1.text.split('\n').find(l => l.startsWith('CLAIM:'))!;
  assert.ok(
    claimLine.includes('[superseded after send-back recompute (pkgRCD): D6 is now UNDERDETERMINED'),
    `compound keystone CLAIM must be superseded, got: ${claimLine}`,
  );
  const appliedLine = synced1.text.split('\n').find(l => l.startsWith('APPLIED'))!;
  assert.equal(
    appliedLine,
    'APPLIED [superseded after send-back recompute (pkgRCD): grade moved to UNDERDETERMINED]: The rule requires the answer to fit the sign; so D6 is broken.',
    'defensive pass must prefix-mark missing APPLIED [superseded ...] while preserving verbatim judge prose',
  );
  const chalChainLine = synced1.text.split('\n').find(l => l.startsWith('CHALLENGER CHAIN MARK:'))!;
  assert.ok(
    chalChainLine.includes('[superseded after send-back recompute (pkgRCD): count is now 0]'),
    `chatgpt CHALLENGER CHAIN MARK predicate count must be superseded, got: ${chalChainLine}`,
  );
  assert.equal(checkKTally(synced1.text, { allowMissingForLegacy: false }).ok, true, 'checkKTally must pass');

  // Idempotency on second pass (without re-passing changedAnswerChecks)
  const synced2 = syncPostSendBackJudgmentLines(synced1.text, {
    movedLinks: ['D6', 'C5', 'C6'],
    movedConcededSides: ['DEFENDER', 'CHALLENGER'],
  });
  assert.equal(synced2.text, synced1.text, 'second sync pass must be 100% idempotent');

  // qwen4max 1406 L130-134 + L146 (`C6's routing step is unexhibited` & `and both fail.`)
  const qwenDoc = [
    'KEYSTONE: D6 -- STANDS',
    'CONCEDED LINKS: 0',
    'CHALLENGER CONCEDED LINKS: 0',
    'D6 vs C5 (Luke 1:35): UNDERDETERMINED -- POINT: P6 -- GROUND: [L1] Luke 1:35.',
    'RULING -- keystone D6 -- BROKEN',
    'CLAIM: the conclusion of a biological father rests on the espousal knowing and on reading the sign down, and both fail.',
    'APPLIED: the rule requires the keystone state to match; so KEYSTONE reads BROKEN.',
    'CHALLENGER CHAIN MARK: FOOTED -- C2, C3 and C5 stand on Matthew 1:18, though C6\'s routing step is unexhibited and its answers lean on absence.',
  ].join('\n');
  const qSynced = syncPostSendBackJudgmentLines(qwenDoc, {
    movedLinks: ['D6', 'C6'],
    movedConcededSides: ['CHALLENGER'],
  });
  assert.ok(
    qSynced.text.includes('RULING -- keystone D6 -- STANDS (derived by the engine from KEYSTONE)'),
    'keystone RULING header synced to STANDS',
  );
  assert.ok(
    qSynced.text.includes(
      'CLAIM: the conclusion of a biological father rests on the espousal knowing and on reading the sign down, and both fail. [superseded after send-back recompute (pkgRCD): D6 is now UNDERDETERMINED; prior failure note no longer stands]',
    ),
    'keystone CLAIM ("and both fail.") superseded on first pass',
  );
  assert.ok(
    qSynced.text.includes(
      'APPLIED [superseded after send-back recompute (pkgRCD): grade moved to STANDS]: the rule requires the keystone state to match; so KEYSTONE reads BROKEN.',
    ),
    'keystone APPLIED prefix-marked cleanly',
  );
  assert.ok(
    qSynced.text.includes(
      "though C6's routing step is unexhibited and its answers lean on absence. [superseded after send-back recompute (pkgRCD): count is now 0]",
    ),
    'qwen4max CHALLENGER CHAIN MARK ("C6\'s routing step is unexhibited") superseded',
  );

  // Wrong-if / WALL-14956 N1: negated line and unmoved raw seat must NEVER be stamped
  const negatedUnmoved = [
    'CONCEDED LINKS: 0',
    'CHALLENGER CONCEDED LINKS: 0',
    'CHALLENGER CHAIN MARK: FOOTED -- no listed premise is unexhibited and zero links are conceded.',
  ].join('\n');
  assert.equal(
    syncPostSendBackJudgmentLines(negatedUnmoved, { movedConcededSides: ['CHALLENGER'] }).text.includes('superseded'),
    false,
    'negated CHAIN MARK must never be stamped',
  );
  const rawUnmoved = [
    'CONCEDED LINKS: 0',
    'CHALLENGER CONCEDED LINKS: 0',
    'CHALLENGER CHAIN MARK: FOOTED -- though two listed premises are unexhibited.',
  ].join('\n');
  assert.equal(
    syncPostSendBackJudgmentLines(rawUnmoved, {}).text.includes('superseded'),
    false,
    'WALL-14956 N1: unmoved raw judge self-contradiction must never be masked',
  );
});

// ============================================================================
// WQ-3 (BUG-TS14-3): Synthesis S-I / S-J 7 False Positives Cleared
// ============================================================================

test('WQ-3 (BUG-TS14-3): auditSynthesisChecksSK clears all 7 Run 14 S-I/S-J false positives while catching genuine S-I and S-J defects', () => {
  const rounds = {
    CR1: 'Defender R1 base text.',
    DR1:
      'Because Matthew 1:20 says conceived of the Holy Ghost, the conception is assigned to the Holy Ghost, not to Joseph. ' +
      'Because Luke 1:34 says I know not a man, the conception is told without a man knowing her. ' +
      'Because Galatians 4:4 says made of a woman, Davidic flesh is told through the woman, requiring no begetting by Joseph.',
    CR2: 'Defender R2 base text.',
    DR2:
      'Kings out of loins states posterity language for Jacob. ' +
      'the found child precedes that coming together and the stated non-knowing spans to birth. ' +
      'the KJV English states virgin conception.',
    CR3:
      'The next verse names that posterity "thy seed after thee." ' +
      '[DR2] the found child precedes that coming together and the stated non-knowing spans to birth. ' +
      '[DR2] the KJV English states virgin conception.',
    DR3: 'Davidic flesh stands of the woman, of her seed, while the house of David is given to Joseph.',
    CR4: 'the step placing the beginning of the withholding at the espousal is not carried by those rows; the account places the taking before the stated withholding.',
    DR4: 'the stated non-knowing follows the taking and runs to birth.',
  };

  const run14SynLines = [
    '- **D1 (biological descent = seed out of a man\'s loins): CITED-WITH-FOOTING.** [CR3] exhibits Genesis 35:11-12. Charged at [DR2] ("Kings out of loins states posterity language for Jacob"); answered in the same link with "The next verse names that posterity \'thy seed after thee.\'"',
    '- **[DR1] 3 -> [DR3] LINK 3: NARROWED-BY-ITS-OWN-SIDE.** [DR1] claimed "the conception is assigned to the Holy Ghost, **not to Joseph**."',
    '- **[DR1] 5 -> [DR4] C5: NARROWED-BY-ITS-OWN-SIDE.** [DR1] claimed "the conception is told **without a man knowing her**."',
    '- **[DR1] 8 -> [DR3]/[DR4] LINK 6: NARROWED-BY-ITS-OWN-SIDE.** [DR1] claimed "Davidic flesh is told through the woman, **requiring no begetting by Joseph**."',
    '**Placeholder defect.** No stand-in sentence of the type "Noted. Not conceding here. Goes to review." appears anywhere in this transcript; each defender round is a full block.',
    '**(a) The span of the "till."** Against it, the challenger\'s standing form: "[DR2] the found child precedes that coming together and the stated non-knowing spans to birth"; "[DR4] the stated non-knowing follows the taking and runs to birth."',
    '**(c) The sign\'s word.** Its [DR4] records the challenger\'s disposition of that premise at the level of the English: "[DR2] the KJV English states virgin conception."',
  ].join('\n');

  const res = auditSynthesisChecksSK(run14SynLines, rounds);
  const siSj = res.checks.filter(c => c.includes('(S-I)') || c.includes('(S-J)'));
  assert.deepEqual(siSj, [], `expected 0 S-I/S-J FPs on Run 14 lines, got: ${JSON.stringify(siSj)}`);

  // Wrong-If: genuine S-I (wrong side attribution, even with leading [DR2] tag) and genuine S-J MUST still fire
  const badSyn = [
    'The challenger claimed in [DR2]: "[DR2] the account places the taking before the stated withholding."',
    'The defender asserted: "Joseph departed to Damascus before the decree went out."',
  ].join('\n');
  const badRes = auditSynthesisChecksSK(badSyn, rounds);
  assert.ok(badRes.checks.some(c => c.includes('(S-I)')), 'genuine S-I wrong-side attribution must still fire');
  assert.ok(badRes.checks.some(c => c.includes('(S-J)')), 'genuine S-J fabricated quote must still fire');
});

// ============================================================================
// WQ-4 (BUG-TS14-4): TALLY TOTAL No-Op Superseded Tag Guard (`sol 1407 L126`)
// ============================================================================

test('WQ-4 (BUG-TS14-4): Step 5c never emits no-op [superseded original TALLY TOTAL 0 | 0 | 8] when tally and AC counts are unchanged', () => {
  const makeDoc = (totalLine: string, p1Award = 'SPLIT', ac1Grade = 'MEETS') =>
    [
      'WHICH HOLDS: DEFENDER',
      'D1 vs C6 (Genesis 35:11): UNDERDETERMINED -- POINT: P1 -- GROUND: [L1] Genesis 35:11.',
      `ANSWER CHECK: Genesis 35:11 -- [CR3] -- MEANS: "a" -- ANSWER: "b" -- ${ac1Grade} -- ok.`,
      'ANSWER CHECK: Matthew 1:16 -- [DR3] -- MEANS: "c" -- ANSWER: "d" -- MEETS -- ok.',
      'ROUND TALLY',
      `P1 (D1 vs C6): ${p1Award} -- ANSWER CHECKS: DEF 1/1 MEETS, CHAL 1/1 MEETS -- LAYERS: [L1][L3] -- BASIS: UNDERDETERMINED.`,
      totalLine,
      'FINAL: DEFENDER',
    ].join('\n');

  // Case 1 (`sol 1407 L126`): 0|0|1 AND 1/1, 1/1 unchanged, only punctuation/verbosity differs -> NO rewrite, NO no-op tag!
  const unchangedDoc = makeDoc(
    'TALLY TOTAL: DEFENDER 0 | CHALLENGER 0 | SPLIT 1 -- ANSWER CHECKS: DEF 1/1 MEETS, CHAL 1/1 MEETS',
  );
  const res1 = syncPostSendBackJudgmentLines(unchangedDoc, { movedLinks: ['D1'] });
  const tot1 = res1.text.split('\n').find(l => l.startsWith('TALLY TOTAL:'))!;
  assert.equal(tot1.includes('[superseded'), false, `must not emit no-op superseded tag, got: ${tot1}`);

  // Case 2: 0|0|1 unchanged, ONLY ANSWER CHECKS numbers changed (0/1 -> 1/1) -> updates AC without bogus TALLY TOTAL tag!
  const acOnlyDoc = makeDoc(
    'TALLY TOTAL: DEFENDER 0 | CHALLENGER 0 | SPLIT 1 -- ANSWER CHECKS: DEF 0/1 MEETS (1 MISSES, 0 FAILS) | CHAL 1/1 MEETS (0 MISSES, 0 FAILS)',
  );
  const res2 = syncPostSendBackJudgmentLines(acOnlyDoc, { movedLinks: ['D1'] });
  const tot2 = res2.text.split('\n').find(l => l.startsWith('TALLY TOTAL:'))!;
  assert.ok(tot2.includes('DEF 1/1 MEETS (0 MISSES, 0 FAILS)'), `must update AC summary, got: ${tot2}`);
  assert.ok(tot2.includes('[superseded original ANSWER CHECKS'), `must tag ANSWER CHECKS only, got: ${tot2}`);
  assert.equal(tot2.includes('superseded original TALLY TOTAL'), false, 'must NOT tag unchanged TALLY TOTAL');

  // Case 3: tally numbers actually changed (0|1|0 -> 0|0|1) -> emits [superseded original TALLY TOTAL DEFENDER 0 | CHALLENGER 1 | SPLIT 0]
  const tallyChangedDoc = makeDoc(
    'TALLY TOTAL: DEFENDER 0 | CHALLENGER 1 | SPLIT 0 -- ANSWER CHECKS: DEF 1/1 MEETS (0 MISSES, 0 FAILS) | CHAL 1/1 MEETS (0 MISSES, 0 FAILS)',
    'CHALLENGER',
  );
  const res3 = syncPostSendBackJudgmentLines(tallyChangedDoc, { movedLinks: ['D1'] });
  const tot3 = res3.text.split('\n').find(l => l.startsWith('TALLY TOTAL:'))!;
  assert.ok(
    tot3.includes('DEFENDER 0 | CHALLENGER 0 | SPLIT 1') &&
      tot3.includes('[superseded original TALLY TOTAL DEFENDER 0 | CHALLENGER 1 | SPLIT 0'),
    `must emit TALLY TOTAL superseded tag when counts actually changed, got: ${tot3}`,
  );
});

// ============================================================================
// WQ-5 (BUG-TS14-5): Spelled-Out Ordinals & REFP_SENT Boundary (`Genesis 7:12`)
// ============================================================================

test('WQ-5 (BUG-TS14-5): extractScopedVerseKeys resolves spelled-out ordinals and prevents cross-sentence lastBook bleed (0 phantom Genesis 7:12)', () => {
  const cr3L155 =
    '[L4] Genesis 35:11 calls the kings who come out of Jacob\'s loins the company promised in Genesis 35:12 as "thy seed after thee." Second Samuel 7:12 calls the seed "which shall proceed out of thy bowels," and 1 Kings 8:19 and 2 Chronicles 6:9 call the son the one who "shall come forth out of thy loins."';
  const keys = extractScopedVerseKeys(cr3L155, 12);
  assert.ok(keys.includes('2 Samuel 7:12'), `must resolve Second Samuel 7:12 -> 2 Samuel 7:12, got: ${JSON.stringify(keys)}`);
  assert.equal(keys.includes('Genesis 7:12'), false, `must NEVER emit phantom Genesis 7:12, got: ${JSON.stringify(keys)}`);

  // Additional spelled-out ordinals
  const ordKeys = extractScopedVerseKeys(
    'First Kings 8:19, Second Chronicles 6:9, First Corinthians 11:34, Second Timothy 2:8, First Peter 1:1, Second John 1:7, Third John 1:4.',
    12,
  );
  assert.deepEqual(ordKeys, [
    '1 Kings 8:19',
    '2 Chronicles 6:9',
    '1 Corinthians 11:34',
    '2 Timothy 2:8',
    '1 Peter 1:1',
    '2 John 1:7',
    '3 John 1:4',
  ]);

  // Sentence-boundary guard: unrecognized capitalized word after period must NOT inherit Genesis
  const unknownAfterPeriod = 'Genesis 35:12 says "thy seed after thee." UnknownBook 7:12 says something else.';
  const unkKeys = extractScopedVerseKeys(unknownAfterPeriod, 12);
  assert.deepEqual(unkKeys, ['Genesis 35:12'], `must not bleed Genesis across period, got: ${JSON.stringify(unkKeys)}`);

  // Same-sentence bare ch:v and dotted abbreviations still work
  const sameSent = extractScopedVerseKeys('Matthew 1:18 and 1:25; Gen. 35:12 and 35:13.', 12);
  assert.deepEqual(sameSent, ['Matthew 1:18', 'Matthew 1:25', 'Genesis 35:12', 'Genesis 35:13']);

  // auditDefenderNewVerses on CR1 (has 2 Sam 7:12) + CR3 (has Second Samuel 7:12) -> 0 phantom new verse
  const p6b = auditDefenderNewVerses({
    r1: 'Genesis 35:11-12; 2 Samuel 7:12; 1 Kings 8:19; 2 Chronicles 6:9.',
    r2: 'Matthew 1:18.',
    r3: cr3L155 + ' Genesis 24:15.',
    r4: 'Matthew 1:18.',
  });
  assert.deepEqual(p6b.rounds.R3.new_verses, ['Genesis 24:15']);
});

// ============================================================================
// WQ-6 (BUG-TS14-6): CR2 Unbound [L2] False Positives Cleared
// ============================================================================

test('WQ-6 (BUG-TS14-6): auditL2VerseBinding binds [L2] (theirs) under ## ANSWER: after [L4] and Failed layers: before PRESSED WITH:, while catching genuine unbound [L2]', () => {
  const cr2Excerpt = [
    '## ANSWER: Matthew 1:16 -- D3 --',
    '',
    '[L1] Matthew 1:16: "And Jacob begat Joseph the husband of Mary, of whom was born Jesus."',
    '',
    '[L4] Matthew 1:16 uses the one verb of Jacob\'s begetting and of Mary\'s bearing.',
    '',
    '**Layer test of [DR1] premise 1**',
    '',
    '[L1] (theirs) -- holds: the verse\'s words say what they quote.',
    '',
    '[L2] (theirs) -- fails: the sheet\'s row for G1080 reads "to procreate (properly, of the father, but by extension of the mother)".',
    '',
    '## ANSWER: Matthew 1:20 -- D5 --',
    '',
    '[L4] The clause "is of the Holy Ghost" tells where the child is from.',
    '',
    '**Layer test of [DR1] premise 3 and their answer**',
    '',
    '[L1] (theirs) -- holds: the row names Joseph and Mary.',
    '',
    '[L2] (theirs) -- fails: the sheet\'s ek carries "origin" and "by (the means of)".',
    '',
    '## UNSUPPORTED-L4 PREMISES',
    '',
    '**1.** [DR1] "the row assigns begetting to Jacob toward Joseph"',
    '',
    'Failed layers: [L2] and [L4].',
    '',
    'PRESSED WITH: Matthew 1:16; Matthew 1:18.',
  ].join('\n');

  const okAudit = auditL2VerseBinding(cr2Excerpt);
  assert.equal(okAudit.total_l2_tags, 3);
  assert.equal(okAudit.bound_count, 3);
  assert.equal(okAudit.unbound_count, 0, `expected 0 unbound FPs, got: ${JSON.stringify(okAudit.unbound_samples)}`);

  // Wrong-If: genuine unbound [L2] claims MUST still be caught
  const genuineUnbound = [
    '## ANSWER: Matthew 1:16 -- D3 --',
    '',
    '[L4] Inference paragraph with no verse ref.',
    '',
    '[L2] gennao means procreate without naming any verse.',
    '',
    '## UNSUPPORTED-L4 PREMISES',
    '',
    '[L2] (theirs) -- fails: outside any ANSWER heading and no verse ref.',
    '',
    'Failed layers: [L2] and [L4].',
    '',
    'No pressed-with line follows this summary.',
  ].join('\n');
  const badAudit = auditL2VerseBinding(genuineUnbound);
  assert.equal(badAudit.unbound_count, 3, `all 3 genuine unbound [L2] cases must fail, got ${badAudit.unbound_count}`);
});

// ============================================================================
// WQ-7 (BUG-TS14-7): E-SYN Centered Excerpt Window (`Y2.1` `78220`)
// ============================================================================

test('WQ-7 (BUG-TS14-7): extractSynthesisGiveGroundClaims centers excerpt around matched quote on long lines (never amputating Y2.1)', () => {
  const dr3L73 =
    '[L4] Because Romans 1:3 states made of the seed of David according to the flesh with sperma meaning seed [L1] [L2], Galatians 4:4 states made of a woman [L3], Genesis 3:15 names her seed [L3], Hebrews 7:14 states our Lord sprang out of Juda [L3], Numbers 1:2 and Numbers 1:18 declare pedigrees by the house of their fathers [L3], and Luke 1:27 and Luke 2:4 give of the house of David to Joseph [L3], Davidic flesh stands of the woman, of her seed, while the house of David is given to Joseph. [L4]';
  const synY2 =
    'The challenger concedes the house-of-David flank in [DR3]: "while the house of David is given to Joseph."';

  const items = extractSynthesisGiveGroundClaims(synY2, { DR3: dr3L73 });
  assert.equal(items.length, 1);
  assert.ok(
    items[0].own_give_ground.includes('while the house of David is given to Joseph'),
    `Y2.1 excerpt must include full matched quote, got: ${items[0].own_give_ground}`,
  );

  // Stress test on a 1,200-char line with matched quote near char 1,120
  const veryLongLine =
    '[L4] ' +
    'Genesis 35:11 and surrounding context repeated cleanly across the opening clauses of the block. '.repeat(12) +
    'Finally, while the house of David is given to Joseph, the maternal line stands separately. [L4]';
  assert.ok(veryLongLine.length > 1100);
  const longItems = extractSynthesisGiveGroundClaims(synY2, { DR3: veryLongLine });
  assert.equal(longItems.length, 1);
  assert.ok(
    longItems[0].own_give_ground.includes('while the house of David is given to Joseph'),
    'must center excerpt around matched quote even past char 1,100',
  );
  assert.ok(longItems[0].own_give_ground.startsWith('[DR3] ... '), 'long centered excerpt should carry leading ellipsis');
});

// ============================================================================
// WQ-8 (BUG-TS14-8): E-CLOSECON Intra-Round [CR4]-vs-[CR4] Unconditional Rejection
// ============================================================================

test('WQ-8 (BUG-TS14-8): stagePrePanelCloseChal unconditionally rejects intra-round [CR4]-vs-[CR4] pairs even with distinct quotes while preserving genuine cross-round contradictions', async () => {
  const cp = createInitialCheckpoint({
    run_token: 'ODV1-wq8-test',
    topic: 'Test topic',
    defender_profile: 'oracle',
    challenger_profile: 'plain',
  });
  cp.flags.regrade = true;
  cp.rounds = {
    CR1:
      'LINK 4: Joseph begat the child during the espousal before the taking. ' +
      'Matthew 1:20 "Joseph, thou son of David, fear not to take unto thee Mary thy wife" ' +
      'Luke 2:48 "thy father and I have sought thee sorrowing."',
    CR2: 'DEFENDER R2 answer.',
    CR3: 'LINK 3: Matthew 1:16 uses the seed and espousal rows for Joseph paternity.',
    CR4:
      'LINK 3: The Matthew 1:16 block uses the seed and espousal rows for Joseph paternity. ' +
      'The further exclusion of Joseph is supplied by the seed and espousal rows, not by this sentence. ' +
      'LINK 4: Joseph did not beget the child at all in this closing rewrite.',
    DR1: 'Challenger R1.',
    DR2: 'Challenger R2.',
    DR3: 'LINK 1: Challenger R3.',
    DR4: 'LINK 1: Challenger close first sentence. Challenger close second sentence.',
  };
  cp.verse_sheets = {
    D1: [
      {
        book: 'Matthew',
        chapter: 1,
        verse: 20,
        text: 'But while he thought on these things, behold, the angel of the Lord appeared unto him in a dream, saying, Joseph, thou son of David, fear not to take unto thee Mary thy wife: for that which is conceived in her is of the Holy Ghost.',
      },
      {
        book: 'Luke',
        chapter: 2,
        verse: 48,
        text: 'And when they saw him, they were amazed: and his mother said unto him, Son, why hast thou thus dealt with us? behold, thy father and I have sought thee sorrowing.',
      },
    ],
  };
  cp.seats = {
    defender: { seat: 'minimax4', api_model: 'MiniMax-M4', provider: 'minimax', fam: 'minimax' },
    challenger: { seat: 'spark', api_model: 'meta/spark', provider: 'openrouter', fam: 'meta' },
    enforcer: { seat: 'sol62', api_model: 'gpt-6.2-sol', provider: 'openai', fam: 'openai' },
    enforcer2: { seat: 'grok', api_model: 'grok-4.7', provider: 'grok', fam: 'grok' },
    panel: [],
    alternates: [],
  } as typeof cp.seats;

  const defReply = [
    // Intra-round [CR4] vs [CR4] with DIFFERENT quotes (Run 14 rows 78228/78229) -> MUST BE REJECTED!
    'CLOSE-CONTRADICTION: NEW -- DEFENDER -- LINK 3 -- CONFIRMED -- EARLIER [CR4] "The Matthew 1:16 block uses the seed and espousal rows for Joseph paternity." -- CLOSING [CR4] "The further exclusion of Joseph is supplied by the seed and espousal rows, not by this sentence." -- Intra-round wording clash.',
    // Genuine cross-round [CR1] vs [CR4] with substantive four-layer proof -> MUST STAY CONFIRMED!
    'CLOSE-CONTRADICTION: NEW -- DEFENDER -- LINK 4 -- CONFIRMED -- EARLIER [CR1] "Joseph begat the child during the espousal before the taking." -- CLOSING [CR4] "Joseph did not beget the child at all in this closing rewrite." -- [L1] Matthew 1:20 "Joseph, thou son of David, fear not to take unto thee Mary thy wife" | [L3] Luke 2:48 "thy father and I have sought thee sorrowing." | [L4] Reading Matthew 1:20 alongside Luke 2:48, CR1 affirms Joseph begat the child while CR4 flatly denies Joseph begat the child.',
  ].join('\n');
  const chalReply =
    'CLOSE-CONTRADICTION: NEW -- CHALLENGER -- LINK 1 -- CONFIRMED -- EARLIER [DR4] "Challenger close first sentence." -- CLOSING [DR4] "Challenger close second sentence." -- Intra-round challenger pair.';

  const mockTransports: OrchestratorTransports = {
    llm: {
      call: async req => {
        const isChal = /CHAL/i.test(req.stage);
        return {
          text: isChal ? chalReply : defReply,
          prompt_tokens: 100,
          completion_tokens: 40,
          cost_usd: 0.01,
        };
      },
    },
  };

  const afterDef = await stagePrePanelCloseDef(cp, mockTransports);
  const afterChal = await stagePrePanelCloseChal(afterDef, mockTransports, {
    grokSettleDelayMs: 0,
    sleepFn: async () => {},
  });

  const confirmed = (afterChal.close_enforcer?.confirmed || []) as Array<{ side: string; link: string }>;
  assert.equal(confirmed.length, 1, `only genuine CR1-vs-CR4 contradiction should survive, got: ${JSON.stringify(confirmed)}`);
  assert.equal(confirmed[0].side, 'DEFENDER');
  assert.equal(confirmed[0].link, '4');

  const cecLogs = afterChal.enforcer_log.filter(e => e.rule === 'E-CLOSECON');
  const intraDefLogs = cecLogs.filter(e => e.item === 'DEFENDER NEW LINK 3');
  const intraChalLogs = cecLogs.filter(e => e.item === 'CHALLENGER NEW LINK 1');
  assert.equal(intraDefLogs.length, 2, 'both copies logged for intra-round DEFENDER CR4-vs-CR4');
  assert.ok(
    intraDefLogs.every(e => e.cure_status === 'NOT A CONTRADICTION' && String(e.cure_reason).includes('intra-round CR4 vs CR4')),
    `intra-round CR4 vs CR4 must be rejected with Check B note, got: ${JSON.stringify(intraDefLogs)}`,
  );
  assert.equal(intraChalLogs.length, 2, 'both copies logged for intra-round CHALLENGER DR4-vs-DR4');
  assert.ok(
    intraChalLogs.every(e => e.cure_status === 'NOT A CONTRADICTION' && String(e.cure_reason).includes('intra-round DR4 vs DR4')),
    `intra-round DR4 vs DR4 must be rejected with Check B note, got: ${JSON.stringify(intraChalLogs)}`,
  );
});

// ============================================================================
// WQ-9 (BUG-TS14-9 + WALL-15175 2b): Per-Verse Strong's Audit (H2029 Ruth 4:13 & H5959 Gen 24:16)
// ============================================================================

test('WQ-9 (BUG-TS14-9 + WALL-15175 2b): extractExplicitVersesForStrongTag & stageGrounding catch H2029 (Ruth 4:13) and H5959 (Genesis 24:16) despite valid round occurrences', async () => {
  const cr1 = [
    '[L1] Genesis 4:1: "And Adam knew Eve his wife; and she conceived"',
    '[L1] Ruth 4:13: "the LORD gave her conception"; Genesis 21:2: "Sarah conceived"; Genesis 25:21: "Rebekah his wife conceived"; Genesis 29:32: "Leah conceived"',
    '[L2] At Genesis 4:1, "conceived" is harah (H2029), "to be (or become) pregnant, conceive."',
    '[L2] At Ruth 4:13, Genesis 21:2, Genesis 25:21 and Genesis 29:32, "conceived" is harah (H2029), "to be (or become) pregnant, conceive."',
  ].join('\n');
  const cr3 = [
    '[L1] Isaiah 7:14: "Behold, a virgin shall conceive"; Genesis 24:16: "And the damsel was very fair to look upon, a virgin"; Genesis 24:43: "when the virgin cometh forth"',
    '[L2] almah (H5959), at Isaiah 7:14, at "damsel" in Genesis 24:16, and at "virgin" in Genesis 24:43: "a lass; damsel, maid, virgin."',
    '[L2] bethulah (H1330), at "virgin" in Genesis 24:16: "a virgin"; Isaiah 7:14 uses almah (not bethulah).',
  ].join('\n');
  const cr4 = [
    '[L1] Genesis 4:1: "she conceived"; Ruth 4:13: "the LORD gave her conception"',
    '[L2] harah (H2029), at Genesis 4:1: "to be pregnant, conceive."',
    '[L2] harah (H2029), at Ruth 4:13: "to be (or become) pregnant, conceive."',
  ].join('\n');
  const dr1 =
    '[L1] Luke 1:34: "How shall this be, seeing I know not a man?"; Luke 1:35: "The Holy Ghost shall come upon thee"\n' +
    '[L2] ginosko (G1097) meaning to know stands in know in Luke 1:34 in present state, and eperchomai (G1904) meaning to come upon stands in shall come upon in Luke 1:35. [L2]';

  assert.deepEqual(extractExplicitVersesForStrongTag(cr1, 'H2029'), [
    'Genesis 4:1',
    'Ruth 4:13',
    'Genesis 21:2',
    'Genesis 25:21',
    'Genesis 29:32',
  ]);
  assert.deepEqual(extractExplicitVersesForStrongTag(cr3, 'H5959'), [
    'Isaiah 7:14',
    'Genesis 24:16',
    'Genesis 24:43',
  ]);
  assert.deepEqual(extractExplicitVersesForStrongTag(cr3, 'H1330'), ['Genesis 24:16']);
  assert.deepEqual(extractExplicitVersesForStrongTag(cr4, 'H2029'), ['Genesis 4:1', 'Ruth 4:13']);
  assert.deepEqual(extractExplicitVersesForStrongTag(dr1, 'G1097'), [], 'mixed multi-tag clause skipped safely');

  const cp = createInitialCheckpoint({
    run_token: 'ODV1-wq9-test',
    topic: 'Test topic',
    defender_profile: 'oracle',
    challenger_profile: 'plain',
  });
  cp.rounds = {
    CR1: cr1,
    CR2: '',
    CR3: cr3,
    CR4: cr4,
    DR1: dr1,
    DR2: '',
    DR3: '[L1] Ruth 4:13: "the LORD gave her conception"\n[L2] harah (H2029) is implied in conception in Ruth 4:13.',
    DR4: '',
  };

  const mockDbTransports: OrchestratorTransports = {
    llm: {
      call: async () => ({ text: '', prompt_tokens: 0, completion_tokens: 0, cost_usd: 0 }),
    },
    db: {
      readVersesByRefs: async () => [],
      readOriginalWords: async () => [
        { book: 'Genesis', chapter: 4, verse: 1, strongs_number: 'H2029', transliteration: 'harah' },
        { book: 'Genesis', chapter: 21, verse: 2, strongs_number: 'H2029', transliteration: 'harah' },
        { book: 'Genesis', chapter: 25, verse: 21, strongs_number: 'H2029', transliteration: 'harah' },
        { book: 'Genesis', chapter: 29, verse: 32, strongs_number: 'H2029', transliteration: 'harah' },
        { book: 'Ruth', chapter: 4, verse: 13, strongs_number: 'H2032', transliteration: 'herayon' },
        { book: 'Isaiah', chapter: 7, verse: 14, strongs_number: 'H5959', transliteration: 'almah' },
        { book: 'Genesis', chapter: 24, verse: 16, strongs_number: 'H5291', transliteration: 'naarah' },
        { book: 'Genesis', chapter: 24, verse: 16, strongs_number: 'H1330', transliteration: 'bethulah' },
        { book: 'Genesis', chapter: 24, verse: 43, strongs_number: 'H5959', transliteration: 'almah' },
        { book: 'Luke', chapter: 1, verse: 34, strongs_number: 'G1097', transliteration: 'ginosko' },
        { book: 'Luke', chapter: 1, verse: 35, strongs_number: 'G1904', transliteration: 'eperchomai' },
      ],
      readLexiconWords: async () => [
        { strongs_number: 'H2029', transliteration: 'harah', anchor_gloss: 'to be pregnant, conceive' },
        { strongs_number: 'H5959', transliteration: 'almah', anchor_gloss: 'a lass; damsel, maid, virgin' },
        { strongs_number: 'H1330', transliteration: 'bethulah', anchor_gloss: 'a virgin' },
        { strongs_number: 'G1097', transliteration: 'ginosko', anchor_gloss: 'to know' },
        { strongs_number: 'G1904', transliteration: 'eperchomai', anchor_gloss: 'to come upon' },
      ],
      readStrongCounts: async () => [],
    },
  };

  const out = await stageGrounding(cp, mockDbTransports);
  const l2Obj = (out.grounding_full?.l2 as Record<string, unknown> | undefined) || {};
  const blk = String(l2Obj.l2chk_block || '');
  const l2Tags = (l2Obj.tags as Array<{ round: string; status: string; words: Array<{ w: string }> }>) || [];

  // Wave Q v2 FIX 1: exact 7 unique (round, Strong's) pairs (NOT inflated to 10!),
  // 3 COUNTED (CR3:H1330, DR1:G1097, DR1:G1904) and 4 NOT COUNTED (CR1:H2029, CR3:H5959, CR4:H2029, DR3:H2029).
  assert.ok(
    blk.includes('7 tags checked (3 COUNTED, 4 NOT COUNTED;'),
    `Wave Q v2 FIX 1: header must report exact 7 tags checked (3 COUNTED, 4 NOT COUNTED), got:\n${blk}`,
  );
  assert.equal(l2Tags.length, 7, 'l2.tags must contain exactly 7 unique (round, Strong) entries');
  assert.equal(l2Tags.filter(t => t.status === 'COUNTED').length, 3, 'exact 3 COUNTED tags (0 wrong tags left in COUNTED)');
  assert.equal(l2Tags.filter(t => t.status === 'NOT COUNTED').length, 4, 'exact 4 NOT COUNTED tags');
  const pairKeys = l2Tags.map(t => `${t.round}:${t.words.map(w => w.w).join(',')}`);
  assert.equal(new Set(pairKeys).size, pairKeys.length, `zero duplicate (round, Strong) entries allowed, got: ${JSON.stringify(pairKeys)}`);
  for (const badPair of ['CR1:H2029', 'CR3:H5959', 'CR4:H2029', 'DR3:H2029']) {
    const matches = l2Tags.filter(t => `${t.round}:${t.words.map(w => w.w).join(',')}` === badPair);
    assert.equal(matches.length, 1, `${badPair} must appear exactly once in l2.tags`);
    assert.equal(matches[0].status, 'NOT COUNTED', `${badPair} must be NOT COUNTED (never left in COUNTED)`);
  }

  assert.ok(blk.includes('CR1: H2029 (Ruth 4:13)'), `CR1 H2029 (Ruth 4:13) must be NOT COUNTED, got:\n${blk}`);
  assert.ok(blk.includes('CR4: H2029 (Ruth 4:13)'), `CR4 H2029 (Ruth 4:13) must be NOT COUNTED, got:\n${blk}`);
  assert.ok(blk.includes('DR3: H2029 (Ruth 4:13)'), `DR3 H2029 (Ruth 4:13) must stay NOT COUNTED, got:\n${blk}`);
  assert.ok(blk.includes('CR3: H5959 (Genesis 24:16)'), `WALL-15175 2b: CR3 H5959 (Genesis 24:16) must be NOT COUNTED, got:\n${blk}`);
  assert.equal(blk.includes('H1330'), false, `contrast-excluded H1330 must NOT be flagged, got:\n${blk}`);
  assert.equal(blk.includes('G1097'), false, `mixed DR1 G1097 must NOT be flagged, got:\n${blk}`);
  assert.equal(blk.includes('G1904'), false, `mixed DR1 G1904 must NOT be flagged, got:\n${blk}`);
  // DR3 H2029 must NOT be duplicated
  assert.equal((blk.match(/DR3: H2029/g) || []).length, 1, 'DR3 H2029 must appear exactly once');
});

// ============================================================================
// WQ-10 (BUG-TS14-10): Hebrews 2:16 1611 Margin Bracket Matching
// ============================================================================

test('WQ-10 (BUG-TS14-10): scanAndVerifyCitations grades Hebrews 2:16 margin quote + valid bracket as MATCHES (MARGIN) while catching altered text/brackets and genuine CR1 diffs', () => {
  const kjvRows = [
    {
      book: 'Hebrews',
      chapter: 2,
      verse: 16,
      text: 'For verily he took not on [him the nature of] angels; but he took on [him] the seed of Abraham. [took not...: Gr. taketh not hold of angels, but of the seed of Abraham he taketh hold]',
    },
    {
      book: '1 Samuel',
      chapter: 2,
      verse: 20,
      text: 'And Eli blessed Elkanah and his wife, and said, The LORD give thee seed of this woman for the loan which is lent to the LORD. And they went unto their own home.',
    },
    {
      book: 'Luke',
      chapter: 1,
      verse: 42,
      text: 'And she spake out with a loud voice, and said, Blessed art thou among women, and blessed is the fruit of thy womb.',
    },
  ];
  const refs = kjvRows.map(r => ({ book: r.book, chapter: r.chapter, verse: r.verse }));

  // 1. Run 14 CR4 L131 valid 1611 margin wording + exact margin bracket -> MATCHES (MARGIN)
  const okMargin = scanAndVerifyCitations(
    {
      CR4: '[L3] Hebrews 2:16: "of the seed of Abraham he taketh hold. [took not...: Gr. taketh not hold of angels, but of the seed of Abraham he taketh hold]"',
    },
    kjvRows,
    refs,
    '',
  );
  assert.equal(okMargin.mismatches, 0);
  assert.equal(okMargin.items[0].status, 'MATCHES (MARGIN)');

  // 2. Wrong-If: altered margin wording before valid bracket -> WORDING DIFFERS
  const badWording = scanAndVerifyCitations(
    {
      CR4: '[L3] Hebrews 2:16: "of the seed of Joseph he taketh hold. [took not...: Gr. taketh not hold of angels, but of the seed of Abraham he taketh hold]"',
    },
    kjvRows,
    refs,
    '',
  );
  assert.equal(badWording.mismatches, 1);
  assert.ok(String(badWording.items[0].status).startsWith('WORDING DIFFERS'));

  // 3. Wrong-If: valid margin wording before altered/fabricated bracket -> WORDING DIFFERS
  const badBracket = scanAndVerifyCitations(
    {
      CR4: '[L3] Hebrews 2:16: "of the seed of Abraham he taketh hold. [took not...: Gr. fabricated marginal wording]"',
    },
    kjvRows,
    refs,
    '',
  );
  assert.equal(badBracket.mismatches, 1);
  assert.ok(String(badBracket.items[0].status).startsWith('WORDING DIFFERS'));

  // 4. Genuine Run 14 CR1 slips remain WORDING DIFFERS
  const genuineSlips = scanAndVerifyCitations(
    {
      CR1:
        '[L3] 1 Samuel 2:20: "for the loan which she lent to the LORD."\n' +
        '[L3] Luke 1:42: "Elisabeth was filled with the Holy Ghost."',
    },
    kjvRows,
    refs,
    '',
  );
  assert.equal(genuineSlips.mismatches, 2);
  assert.equal(genuineSlips.items[0].status, 'WORDING DIFFERS FROM 1 Samuel 2:20');
  assert.equal(genuineSlips.items[1].status, 'WORDING NOT FOUND IN Luke');
});

// ============================================================================
// WQ-11 (BUG-TS14-11): Trial-Cure Telemetry Reports Actual Enforced K- Count
// ============================================================================

test('WQ-11 (BUG-TS14-11): evaluateTrialSkippedCureItem, evaluateCureReplySubstance, and runCureEvaluate report actual enforced K- defect count', () => {
  // Direct unit checks
  const trialOnly = evaluateTrialSkippedCureItem({ rule: 'K-SU-AC', trial_skipped: true }, false, 0);
  assert.equal(trialOnly.why, 'skipped LLM cure under cure_trial_resend=false (0 enforced K- defects)');

  const oneLive = evaluateTrialSkippedCureItem({ rule: 'K-SU-AC', trial_skipped: true }, false, 1);
  assert.equal(oneLive.why, 'skipped LLM cure under cure_trial_resend=false (1 enforced K- defect on seat)');

  const fiveLive = evaluateTrialSkippedCureItem({ rule: 'K-SU-AC', trial_skipped: true }, false, 5);
  assert.equal(fiveLive.why, 'skipped LLM cure under cure_trial_resend=false (5 enforced K- defects on seat)');

  const omitted = evaluateTrialSkippedCureItem({ rule: 'K-SU-AC', trial_skipped: true }, false);
  assert.equal(omitted.why, 'skipped LLM cure under cure_trial_resend=false (trial item excluded)');

  // Mixed seat (`5` enforced `K-SU` + `2` trial `K-SU-AC`/`K-W` like Run 14 `sol`) via evaluateCureReplySubstance
  const mixedItems = [
    { rule: 'K-SU', link: 'WHICH HOLDS' },
    { rule: 'K-SU', link: 'D1 vs C6' },
    { rule: 'K-SU', link: 'D2 vs C6' },
    { rule: 'K-SU', link: 'D3 vs C1' },
    { rule: 'K-SU', link: 'D6 vs C5' },
    { rule: 'K-SU-AC', link: 'RESULT' },
    { rule: 'K-W', link: 'WITHDRAWAL' },
  ];
  const filtered = filterCurePromptItems(mixedItems, false);
  assert.equal(filtered.liveItems.length, 5);
  const sub = evaluateCureReplySubstance(filtered.allItems, 'No changes.', { cureTrialResend: false });
  const skippedSub = sub.items.filter(it => it.trial_skipped);
  assert.equal(skippedSub.length, 2);
  assert.ok(
    skippedSub.every(it => it.why === 'skipped LLM cure under cure_trial_resend=false (5 enforced K- defects on seat)'),
    `mixed seat trial items must report 5 enforced K- defects, got: ${JSON.stringify(skippedSub.map(s => s.why))}`,
  );

  // Pure trial-only seat via runCureEvaluate still reports `0 enforced K- defects`
  const trialSeatOutcome: JudgeSeatOutcome = {
    seat: 'sol',
    api_model: 'gpt-6.1-sol',
    raw_text: 'VERDICT SUMMARY: HELD',
    framework_verdict: 'HELD',
    defense_standing: 'SELF-SUPPORTED',
    challenge_standing: 'SELF-SUPPORTED',
    conceded_links: 0,
    challenger_conceded_links: 0,
    drv_items: [{ rule: 'K-W', link: 'WITHDRAWAL' }],
    drv_uncured: 0,
    removed: false,
    removed_reason: null,
    truncated: false,
    audit_marks: [],
  };
  const evalTrialOnly = runCureEvaluate(trialSeatOutcome, null, { cure_trial_resend: false });
  assert.equal(
    evalTrialOnly.outcome.drv_items[0].why,
    'skipped LLM cure under cure_trial_resend=false (0 enforced K- defects)',
  );
});

// ============================================================================
// WQ-12: Full Real Run 14 Disk Replay (Runs Automatically When inputs/run_ts14 Exists)
// ============================================================================

test('WQ-12: Full Run 14 on-disk artifact replay (when inputs/run_ts14/ is present locally)', async t => {
  const run14Dir = path.join(REPO_ROOT, 'inputs', 'run_ts14');
  if (!fs.existsSync(path.join(run14Dir, 'synthesis.txt'))) {
    t.skip('inputs/run_ts14/ is local-only and absent in clean Git checkout');
    return;
  }
  const r = (f: string) => fs.readFileSync(path.join(run14Dir, f), 'utf8');
  const rounds = {
    CR1: r('claude_r1.txt'),
    DR1: r('engine_r1.txt'),
    CR2: r('claude_r2.txt'),
    DR2: r('engine_r2.txt'),
    CR3: r('engine_r3.txt'),
    DR3: r('challenger_r3.txt'),
    CR4: r('defender_r4.txt'),
    DR4: r('challenger_r4.txt'),
  };

  // 1. sol 1407 duplicate GROUND: 4 -> 0
  const solSwept = sweepDuplicateGroundMarkersInText(r('judgment_1407_sol.txt'));
  assert.equal(
    solSwept.split('\n').filter(l => (l.match(/\bGROUND\s*:/gi) || []).length > 1).length,
    0,
  );

  // 2. synthesis S-I / S-J: 7 -> 0
  const synRes = auditSynthesisChecksSK(r('synthesis.txt'), rounds);
  assert.equal(
    synRes.checks.filter(c => c.includes('(S-I)') || c.includes('(S-J)')).length,
    0,
  );

  // 3. DEFENDER NEW VERSES: R3 4 -> 3 (no phantom Genesis 7:12), UNIQUE 151 -> 150
  const p6b = auditDefenderNewVerses({ r1: rounds.CR1, r2: rounds.CR2, r3: rounds.CR3, r4: rounds.CR4 });
  assert.deepEqual(p6b.rounds.R3.new_verses, ['Genesis 24:15', 'Genesis 24:45', 'Genesis 24:67']);
  assert.equal(p6b.unique_total, 150);

  // 4. CR2 unbound [L2]: 3 -> 0
  assert.equal(auditL2VerseBinding(rounds.CR2).unbound_count, 0);

  // 5. E-SYN Y2.1 preserves "while the house of David is given to Joseph"
  const esyn = extractSynthesisGiveGroundClaims(r('synthesis.txt'), rounds);
  const y2 = esyn.find(x => x.id === 'Y2.1');
  assert.ok(y2 && y2.own_give_ground.includes('while the house of David is given to Joseph'));

  // 6. Explicit H2029 (Ruth 4:13) and H5959 (Genesis 24:16) extracted cleanly + Wave Q v2 FIX 1 header counts
  assert.ok(extractExplicitVersesForStrongTag(rounds.CR1, 'H2029').includes('Ruth 4:13'));
  assert.ok(extractExplicitVersesForStrongTag(rounds.CR4, 'H2029').includes('Ruth 4:13'));
  assert.ok(extractExplicitVersesForStrongTag(rounds.CR2, 'H5959').includes('Genesis 24:16'));
  assert.ok(extractExplicitVersesForStrongTag(rounds.CR3, 'H5959').includes('Genesis 24:16'));

  const cpR14 = createInitialCheckpoint({
    run_token: 'ODV1-wq12-r14',
    topic: 'Run 14 replay',
    defender_profile: 'oracle',
    challenger_profile: 'plain',
  });
  cpR14.rounds = rounds;
  const allR14Strongs = extractStrongsFromTexts(Object.values(rounds));
  const groundedR14 = await stageGrounding(cpR14, {
    llm: { call: async () => ({ text: '', prompt_tokens: 0, completion_tokens: 0, cost_usd: 0 }) },
    db: {
      readVersesByRefs: async () => [],
      readOriginalWords: async refs => {
        const rows: Array<{ book: string; chapter: number; verse: number; strongs_number: string; transliteration: string }> = [];
        for (const ref of refs) {
          const vk = `${ref.book} ${ref.chapter}:${ref.verse}`;
          for (const sn of allR14Strongs) {
            if (vk === 'Ruth 4:13' && sn === 'H2029') continue;
            if (vk === 'Genesis 24:16' && sn === 'H5959') continue;
            rows.push({
              book: ref.book,
              chapter: ref.chapter,
              verse: ref.verse,
              strongs_number: sn,
              transliteration: sn === 'H2029' ? 'harah' : sn === 'H5959' ? 'almah' : sn.toLowerCase(),
            });
          }
          if (vk === 'Ruth 4:13') {
            rows.push({ book: ref.book, chapter: ref.chapter, verse: ref.verse, strongs_number: 'H2032', transliteration: 'herayon' });
          }
        }
        return rows;
      },
      readLexiconWords: async strongs =>
        strongs.map(sn => ({
          strongs_number: sn,
          transliteration: sn === 'H2029' ? 'harah' : sn === 'H5959' ? 'almah' : sn.toLowerCase(),
          anchor_gloss: 'gloss',
        })),
      readStrongCounts: async () => [],
    },
  });
  const r14L2 = (groundedR14.grounding_full?.l2 as Record<string, unknown> | undefined) || {};
  const r14Blk = String(r14L2.l2chk_block || '');
  const r14Tags = (r14L2.tags as Array<{ round: string; status: string; words: Array<{ w: string }> }>) || [];
  // Run 14 has exactly 192 unique (round, Strong's) pairs (0 duplicates).
  // Under Wave Q v2 FIX 1 + Wave R v2 (`WALL-15214` Fix 1 `[L1]`-only `[L2]` binding):
  // 192 tags checked (177 COUNTED, 15 NOT COUNTED: 5 prior wrong-verse TPs incl. H2029 Ruth 4:13
  // & H5959 Genesis 24:16 + 10 `[L3]`-only `[L2]` tags).
  assert.ok(
    r14Blk.includes('192 tags checked (177 COUNTED, 15 NOT COUNTED;'),
    `Wave Q v2 + Wave R v2 Run 14 header mismatch, got:\n${r14Blk.slice(0, 400)}`,
  );
  assert.equal(r14Tags.length, 192);
  assert.equal(r14Tags.filter(x => x.status === 'COUNTED').length, 177);
  assert.equal(r14Tags.filter(x => x.status === 'NOT COUNTED').length, 15);
  const r14Keys = r14Tags.map(x => `${x.round}:${x.words.map(w => w.w).join(',')}`);
  assert.equal(new Set(r14Keys).size, 192, 'Run 14 l2.tags must have zero duplicate (round, Strong) entries');

  // 7. Wave Q v2 FIX 2 on real Run 14 chatgpt 1408 P8 (2 DEF flips -> 4/4 + original DEF 2/4 tag; P1..P7 untouched)
  const s1408 = syncPostSendBackJudgmentLines(r('judgment_1408_chatgpt.txt'), {
    movedLinks: ['D6', 'C5', 'C6'],
    movedConcededSides: ['DEFENDER', 'CHALLENGER'],
    changedAnswerChecks: [
      { side: 'DEF', verse: 'Matthew 1:23', from_grade: 'MISSES', to_grade: 'MEETS', delta_meets: 1 },
      { side: 'DEF', verse: 'Isaiah 7:14', from_grade: 'MISSES', to_grade: 'MEETS', delta_meets: 1 },
    ],
  });
  const r14P8 = s1408.text.split('\n').find(l => l.startsWith('P8 (D6 vs C5):'))!;
  assert.ok(r14P8.includes('DEF 4/4 MEETS'), `Run 14 1408 P8 must update DEF 2/4 -> 4/4, got: ${r14P8}`);
  assert.ok(
    r14P8.includes('[superseded original DEF 2/4 MEETS after send-back recompute (pkgRCD)]'),
    `Run 14 1408 P8 must carry original DEF 2/4 superseded tag, got: ${r14P8}`,
  );
  for (let pn = 1; pn <= 7; pn++) {
    const pLn = s1408.text.split('\n').find(l => l.startsWith(`P${pn} (`))!;
    assert.equal(pLn.includes('[superseded original DEF '), false, `Run 14 1408 P${pn} must not carry DEF superseded tag`);
    assert.equal(pLn.includes('[superseded original CHAL '), false, `Run 14 1408 P${pn} must not carry CHAL superseded tag`);
  }
  assert.equal(checkKTally(s1408.text, { allowMissingForLegacy: false }).ok, true);
  assert.equal(
    syncPostSendBackJudgmentLines(s1408.text, {
      movedLinks: ['D6', 'C5', 'C6'],
      movedConcededSides: ['DEFENDER', 'CHALLENGER'],
    }).text,
    s1408.text,
    'Run 14 1408 sync must be 100% idempotent',
  );
});
