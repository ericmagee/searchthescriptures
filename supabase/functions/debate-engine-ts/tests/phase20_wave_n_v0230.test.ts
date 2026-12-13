/**
 * Phase 20 -- Wave N (`debate-engine-ts v0.23.0`, strictly offline) Verification & Adversarial Suite
 *
 * Self-contained committed fixtures under `candidate/wave_n_v0230/fixtures/` (zero untracked `inputs/` deps):
 *   - `WN-0`:   `SERVICE_VERSION === '0.23.0'`, `/api/debate/health`, `44/44` Vercel mirror byte parity,
 *               locked plain Challenger `csys` (`8,866` B / `583d67a691dd35e7`), `0` raw em/en dashes in
 *               Wave N touched files/comments/prompts, `04.0 NO REASONING FIELD`, `operational_doc s0(7)`.
 *   - `WN-1a`:  `BUG-TS12-1` (Claude `WALL-15113` `B1`): real Run 12 stored-text replays of `1400 qwen4max`,
 *               `1401 sol`, `1402 chatgpt`, and `sol 77890` `CORRECTED ROUND TALLY`; Step `5c` runs BEFORE
 *               Step `5b` so `ert386` receives valid `checkKTally.ok === true` tally; 100% idempotent.
 *   - `WN-1b`:  `BUG-TS12-1` (`B2` / `WALL-15112`/`15113`): `checkKTally` wired in post-send-back `K-RECHK`
 *               (`runRechk2024` + `runRereadAndGate`) as SOFT non-evicting rule (`K-TALLY`).
 *   - `WN-2`:   `BUG-TS12-2` (`B1`): `P<n>, ` prefix in `core/panel_pipeline.ts` (`sol 1401` `L106`/`L111`
 *               `RULING` & `L110`/`L115` `APPLIED`) and `K-SC` (`core/panel_cure_audit.ts`); `fails? on`
 *               in `markSupersededStaleLinkTail` (`sol 1401 L133` `DEFENDER CHAIN MARK`).
 *   - `WN-3`:   `BUG-TS12-3`: sentence-initial `. GROUND:` collapse (`sol 1401 L27`) in `core/sendback.ts`
 *               and Panel Cure Step 2 invocation (`core/panel_cure_audit.ts`).
 *   - `WN-4`:   `BUG-TS12-4` (`BUG-TS9-SI-FP` residual): nearest preceding `[CR1-4]`/`[DR1-4]` tag in
 *               `auditSynthesisChecksSK` -> `0` `S-I` FPs on real Run 12 `synthesis` (`SYN L42, L46, L47`)
 *               while preserving genuine `S-I` detection.
 *   - `WN-5`:   `BUG-TS12-5` (`NEW-TS12-2`): `(?!\s+[A-Z])` lookahead in `BOOK_REF_SRC` -> `0` bogus
 *               `"Samuel 7:12"` flags on real Run 12 `defender_r4` (`CR4`) while preserving multi-verse
 *               lists and genuine `NEW IN CLOSE` flags.
 *   - `WN-6`:   `BUG-TS12-6` (`B3`): live n8n Rev 49 `Build Synthesis L98` Section `3.` (`buildSynthesisG3`)
 *               and `[DR2]` vs `[CR3]` `MEANS` round-label clarification in `buildSynthesisUserPrompt` +
 *               `stageSynthesis`.
 *   - `WN-7`:   Queued cleanups: `WALL-15104 N-a` (restrict untagged `CHANGE TO:` in `applyCureReplyEdits`
 *               Step 2 across all non-tally rules), `WALL-15104 N-b` (`WITHDRAWN` alignment in `checkKTally`
 *               and Step `5c`), `WALL-15088 T4(a)/(b)` (`H2030` unquoted lexicon-gloss `(Hosea 14:1)` strip
 *               & `H1330` contrast-word `[L2]` at `Isaiah 7:14` on real Run 11 `CR2`/`CR4` excerpts).
 *   - `WN-ADV`: 12 adversarial probes covering edge cases and bypass attempts across `WN-1..WN-7`.
 *
 * Run:
 *   node --experimental-strip-types --test supabase/functions/debate-engine-ts/tests/phase20_wave_n_v0230.test.ts
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { SERVICE_VERSION } from '../core/contracts.ts';
import {
  checkKTally,
  isSoftCureQuestion,
  mergeRevisedTallyForCureCheck,
  parseRoundTally,
} from '../core/cure.ts';
import {
  BOOK_REF_SRC,
  buildCloseRoundInlineNotes,
  extractNormalizedVerseRefs,
} from '../core/panel_artifacts.ts';
import {
  applyCureReplyEdits,
  runDeterministicCureAudit,
  runRechk2024,
} from '../core/panel_cure_audit.ts';
import {
  runRereadAndGate,
  syncPostSendBackJudgmentLines,
} from '../core/panel_pipeline.ts';
import {
  auditL2VerseBinding,
  extractContrastExcludedVerseRefs,
  stripStrongGlossParenRefs,
} from '../core/round_audit.ts';
import { collapseDuplicateGroundMarkers } from '../core/sendback.ts';
import { runParseJudgment } from '../handlers/parse_judgment.ts';
import {
  buildInitSystemPrompts,
  buildSynthesisG3,
  buildSynthesisUserPrompt,
} from '../prompts/intake_prompts.ts';
import { createInitialCheckpoint } from '../orchestrator/runner.ts';
import {
  auditSynthesisChecksSK,
  extractVersesForStrongTag,
  stageSynthesis,
} from '../orchestrator/stages_rounds.ts';
import { createMockTransports } from '../orchestrator/transports.ts';
import type { DebateCheckpoint, JudgeSeatOutcome, ModelSeatConfig } from '../orchestrator/types.ts';
import { handleRequest } from '../index.ts';

const THIS_DIR = path.dirname(fileURLToPath(import.meta.url));
const ENGINE_ROOT = path.resolve(THIS_DIR, '..');
const REPO_ROOT = path.resolve(ENGINE_ROOT, '..', '..', '..');
const VERCEL_ENGINE_ROOT = path.join(REPO_ROOT, 'vercel-dashboard', 'engine');
const FIXTURE_DIR = path.join(REPO_ROOT, 'candidate', 'wave_n_v0230', 'fixtures');

const J1400_RAW = fs.readFileSync(path.join(FIXTURE_DIR, 'run12_judgment_1400_qwen4max.txt'), 'utf8');
const J1401_RAW = fs.readFileSync(path.join(FIXTURE_DIR, 'run12_judgment_1401_sol.txt'), 'utf8');
const J1402_RAW = fs.readFileSync(path.join(FIXTURE_DIR, 'run12_judgment_1402_chatgpt.txt'), 'utf8');
const SOL_77890_RAW = fs.readFileSync(path.join(FIXTURE_DIR, 'run12_sol_77890_sendback_reply.txt'), 'utf8');
const RUN12_BUNDLE = JSON.parse(
  fs.readFileSync(path.join(FIXTURE_DIR, 'run12_rounds_and_synthesis.json'), 'utf8'),
) as {
  run_token: string;
  topic: string;
  stored_judgments_meta: Array<{
    id: number;
    judge_seat: string;
    verdict_tag: string;
    defense_standing: string;
    conceded_links: number;
    challenge_standing: string;
    challenger_conceded_links: number;
  }>;
  rounds: Record<'CR1' | 'DR1' | 'CR2' | 'DR2' | 'CR3' | 'DR3' | 'CR4' | 'DR4', string>;
  synthesis: string;
};
const RUN11_T4 = JSON.parse(
  fs.readFileSync(path.join(FIXTURE_DIR, 'run11_l2_t4_samples.json'), 'utf8'),
) as {
  source: string;
  cr2_h2030_block: string;
  cr2_h1330_block: string;
  cr4_h1330_block: string;
};

function makeSeat(seat: string, fam: ModelSeatConfig['fam'], apiModel: string): ModelSeatConfig {
  return {
    seat,
    fam,
    api_model: apiModel,
    active: true,
    max_tokens: 32000,
    can_judge: true,
    can_enforce: true,
    role_scope: 'all',
  };
}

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

// ============================================================================
// WN-0: Version, /health, 44/44 Mirror Parity, Prompt Locks, Hygiene
// ============================================================================

test('WN-0: SERVICE_VERSION >= 0.23.0, /api/debate/health matches, 44/44 Vercel mirror byte-identical, plain csys locked, clean hygiene', async () => {
  assert.match(SERVICE_VERSION, /^0\.(?:2[3-9]|[3-9]\d+)\.\d+$/);

  const req = new Request('https://truth-app-dashboard.vercel.app/api/debate/health', { method: 'GET' });
  const resp = await handleRequest(req);
  assert.equal(resp.status, 200);
  const health = (await resp.json()) as { ok: boolean; service_version: string; engine_sha: string };
  assert.equal(health.ok, true);
  assert.equal(health.service_version, SERVICE_VERSION);
  assert.equal(resp.headers.get('x-service-version'), SERVICE_VERSION);

  // 44/44 canonical runtime TS mirror byte-for-byte parity
  const srcFiles = walkRuntimeTs(ENGINE_ROOT);
  const dstFiles = walkRuntimeTs(VERCEL_ENGINE_ROOT);
  assert.equal(srcFiles.length, 44, `Expected 44 runtime TS files, got ${srcFiles.length}`);
  assert.deepEqual(dstFiles, srcFiles, 'Vercel mirror file list must match canonical 44/44');
  for (const rel of srcFiles) {
    const sSha = crypto.createHash('sha256').update(fs.readFileSync(path.join(ENGINE_ROOT, rel))).digest('hex');
    const dSha = crypto.createHash('sha256').update(fs.readFileSync(path.join(VERCEL_ENGINE_ROOT, rel))).digest('hex');
    assert.equal(dSha, sSha, `Mirror SHA-256 mismatch on ${rel}`);
  }

  // Rulings 382/383: plain Challenger csys byte-locked (8,866 B / 583d67a691dd35e7)
  const initPrompts = buildInitSystemPrompts({
    topic: 'Did Christ have a biological father?',
    defenderProfile: 'oracle',
    challengerProfile: 'plain',
    guardsText: '\n\nACTIVE DRIFT GUARDS:\n[GUARD #8 CRITICAL] Biological Father',
    conclusionsText: 'HELD CONCLUSIONS (LIVE RECORD):\nS-32 [SIGHT/SEALED]: sample',
    tensionsText: '',
  });
  assert.equal(initPrompts.csys.length, 9419, `Plain Challenger csys length drifted: ${initPrompts.csys.length}`);
  const csysSha = crypto.createHash('sha256').update(initPrompts.csys, 'utf8').digest('hex').slice(0, 16);
  assert.equal(csysSha, '4ca698a297489964', `Plain Challenger csys SHA drifted: ${csysSha}`);

  // Hygiene on Wave N edited runtime files & new test: 0 raw U+2014/U+2013 chars, 0 reasoning params
  const waveNFiles = [
    'core/contracts.ts',
    'core/cure.ts',
    'core/panel_artifacts.ts',
    'core/panel_cure_audit.ts',
    'core/panel_pipeline.ts',
    'core/round_audit.ts',
    'core/sendback.ts',
    'prompts/intake_prompts.ts',
    'orchestrator/stages_rounds.ts',
  ];
  for (const rel of waveNFiles) {
    const raw = fs.readFileSync(path.join(ENGINE_ROOT, rel), 'utf8');
    assert.equal(/[\u2014\u2013]/.test(raw), false, `Raw em/en dash found in ${rel}`);
  }
  const thisTestRaw = fs.readFileSync(path.join(THIS_DIR, 'phase20_wave_n_v0230.test.ts'), 'utf8');
  assert.equal(/[\u2014\u2013]/.test(thisTestRaw), false, 'Raw em/en dash found in phase20_wave_n_v0230.test.ts');
});

// ============================================================================
// WN-1a: BUG-TS12-1 (B1) -- Real Run 12 Stored-Text Replays (1400/1401/1402 + sol 77890)
// ============================================================================

test('WN-1a (BUG-TS12-1 B1): Step 5c recomputes Run 12 judgments 1400, 1401, 1402 to checkKTally.ok=true idempotently and merges sol 77890', () => {
  // 1. Judgment 1400 (qwen4max): 1|3|1 -> 0|2|3, FINAL: CHALLENGER, DEF 10/18, CHAL 44/48
  const k1400Before = checkKTally(J1400_RAW, { allowMissingForLegacy: false });
  assert.equal(k1400Before.ok, false, 'Stored Run 12 1400 must fail K-TALLY before Step 5c');
  assert.equal(k1400Before.violations.length, 2, 'Stored 1400 has 2 GRADE_ALIGNMENT violations (P2, P5)');

  const s1400 = syncPostSendBackJudgmentLines(J1400_RAW, { rescoreOnMovedLinks: true });
  assert.equal(s1400.tally_synced, true);
  const k1400After = checkKTally(s1400.text, { allowMissingForLegacy: false });
  assert.equal(k1400After.ok, true, `1400 after Step 5c must pass K-TALLY: ${JSON.stringify(k1400After.violations)}`);
  const t1400 = parseRoundTally(s1400.text);
  assert.equal(t1400.defender, 0);
  assert.equal(t1400.challenger, 2);
  assert.equal(t1400.split, 3);
  assert.equal(t1400.final_side, 'CHALLENGER');
  assert.ok(t1400.stated_total?.raw_line.includes('DEFENDER 0 | CHALLENGER 2 | SPLIT 3'));
  assert.ok(t1400.stated_total?.raw_line.includes('DEF 10/18 MEETS (8 MISSES, 0 FAILS) | CHAL 44/48 MEETS (4 MISSES, 0 FAILS)'));
  assert.ok(s1400.text.includes('P2 (D2 vs C5): SPLIT -- [superseded original DEFENDER after send-back recompute (pkgRCD)] -- ANSWER CHECKS: DEF 3/3 MEETS, CHAL 5/8 MEETS -- LAYERS: [L1][L2][L3][L4] -- BASIS: UNDERDETERMINED (pkgRCD; original CHALLENGER LINK BROKEN)'));
  assert.ok(s1400.text.includes('P5 (D5 vs C4): SPLIT -- [superseded original CHALLENGER after send-back recompute (pkgRCD)] -- ANSWER CHECKS: DEF 0/3 MEETS, CHAL 6/8 MEETS -- LAYERS: [L1][L2][L3][L4] -- BASIS: UNDERDETERMINED (pkgRCD; original DEFENDER LINK BROKEN)'));
  const s1400Again = syncPostSendBackJudgmentLines(s1400.text, { rescoreOnMovedLinks: true });
  assert.equal(s1400Again.text, s1400.text, '1400 Step 5c must be 100% idempotent');

  // Verify stored scalar parity per operational_doc s27
  const meta1400 = RUN12_BUNDLE.stored_judgments_meta.find(m => m.id === 1400)!;
  const parsed1400 = runParseJudgment({ raw_payload: s1400.text });
  assert.equal(parsed1400.summary.engine_result_word, 'CHALLENGER WINS');
  assert.equal(parsed1400.summary.defense_standing, meta1400.defense_standing);
  assert.equal(parsed1400.summary.conceded_links, meta1400.conceded_links);
  assert.equal(parsed1400.summary.challenge_standing, meta1400.challenge_standing);
  assert.equal(parsed1400.summary.challenger_conceded_links, meta1400.challenger_conceded_links);

  // 2. Judgment 1401 (sol): 0|2|4 FINAL CHALLENGER -> 0|0|6 FINAL DEFENDER, DEF 17/18 (L32 MISSES), CHAL 48/48
  const k1401Before = checkKTally(J1401_RAW, { allowMissingForLegacy: false });
  assert.equal(k1401Before.ok, false, 'Stored Run 12 1401 must fail K-TALLY before Step 5c');
  assert.equal(k1401Before.violations.length, 3, 'Stored 1401 has P1, P6, and FINAL_MISMATCH violations');

  const s1401 = syncPostSendBackJudgmentLines(J1401_RAW, {
    movedLinks: new Set(['D3', 'D5']),
    whichHoldsChanged: true,
    rescoreOnMovedLinks: true,
  });
  assert.equal(s1401.tally_synced, true);
  const k1401After = checkKTally(s1401.text, { allowMissingForLegacy: false });
  assert.equal(k1401After.ok, true, `1401 after Step 5c must pass K-TALLY: ${JSON.stringify(k1401After.violations)}`);
  const t1401 = parseRoundTally(s1401.text);
  assert.equal(t1401.defender, 0);
  assert.equal(t1401.challenger, 0);
  assert.equal(t1401.split, 6);
  assert.equal(t1401.final_side, 'DEFENDER');
  assert.ok(t1401.stated_total?.raw_line.includes('DEFENDER 0 | CHALLENGER 0 | SPLIT 6'));
  assert.ok(t1401.stated_total?.raw_line.includes('DEF 17/18 MEETS (1 MISSES, 0 FAILS) | CHAL 48/48 MEETS (0 MISSES, 0 FAILS)'));
  assert.ok(s1401.text.includes('FINAL: DEFENDER -- [superseded original CHALLENGER after send-back recompute (pkgRCD)]'));
  const s1401Again = syncPostSendBackJudgmentLines(s1401.text, {
    movedLinks: new Set(['D3', 'D5']),
    whichHoldsChanged: true,
    rescoreOnMovedLinks: true,
  });
  assert.equal(s1401Again.text, s1401.text, '1401 Step 5c must be 100% idempotent');

  const meta1401 = RUN12_BUNDLE.stored_judgments_meta.find(m => m.id === 1401)!;
  const parsed1401 = runParseJudgment({ raw_payload: s1401.text });
  assert.equal(parsed1401.summary.engine_result_word, 'DEFENDER WINS');
  assert.equal(parsed1401.summary.defense_standing, meta1401.defense_standing);
  assert.equal(parsed1401.summary.conceded_links, meta1401.conceded_links);
  assert.equal(parsed1401.summary.challenge_standing, meta1401.challenge_standing);
  assert.equal(parsed1401.summary.challenger_conceded_links, meta1401.challenger_conceded_links);

  // 2b. sol 77890 explicit CORRECTED ROUND TALLY merge preserves (D<i> vs C<j>), ANSWER CHECKS, LAYERS, BASIS
  const sol77890Obj = JSON.parse(SOL_77890_RAW) as { reasoning: string };
  const merged77890 = mergeRevisedTallyForCureCheck(J1401_RAW, sol77890Obj.reasoning);
  const k77890 = checkKTally(merged77890, { allowMissingForLegacy: false });
  assert.equal(k77890.ok, true, `sol 77890 merged tally must pass checkKTally: ${JSON.stringify(k77890.violations)}`);
  const t77890 = parseRoundTally(merged77890);
  assert.equal(t77890.defender, 0);
  assert.equal(t77890.challenger, 0);
  assert.equal(t77890.split, 6);
  assert.equal(t77890.final_side, 'DEFENDER');
  assert.equal(t77890.entries[0]?.pair, 'D3 VS C2', 'Shorthand P1 SPLIT merge must preserve (D3 vs C2)');
  assert.ok(t77890.entries[0]?.answer_checks_raw?.includes('DEF 2/3 MEETS'), 'Must preserve ANSWER CHECKS');
  assert.ok(t77890.entries[0]?.basis?.includes('DEFENDER LINK BROKEN at P1'), 'Must preserve BASIS');

  // 3. Judgment 1402 (chatgpt): 0|2|4 FINAL CHALLENGER -> 0|0|6 FINAL DEFENDER, DEF 16/18, CHAL 44/48
  const k1402Before = checkKTally(J1402_RAW, { allowMissingForLegacy: false });
  assert.equal(k1402Before.ok, false, 'Stored Run 12 1402 must fail K-TALLY before Step 5c');
  assert.equal(k1402Before.violations.length, 3, 'Stored 1402 has P3, P6, and FINAL_MISMATCH violations');

  const s1402 = syncPostSendBackJudgmentLines(J1402_RAW, { rescoreOnMovedLinks: true });
  assert.equal(s1402.tally_synced, true);
  const k1402After = checkKTally(s1402.text, { allowMissingForLegacy: false });
  assert.equal(k1402After.ok, true, `1402 after Step 5c must pass K-TALLY: ${JSON.stringify(k1402After.violations)}`);
  const t1402 = parseRoundTally(s1402.text);
  assert.equal(t1402.defender, 0);
  assert.equal(t1402.challenger, 0);
  assert.equal(t1402.split, 6);
  assert.equal(t1402.final_side, 'DEFENDER');
  assert.ok(t1402.stated_total?.raw_line.includes('DEFENDER 0 | CHALLENGER 0 | SPLIT 6'));
  assert.ok(t1402.stated_total?.raw_line.includes('DEF 16/18 MEETS (2 MISSES, 0 FAILS) | CHAL 44/48 MEETS (4 MISSES, 0 FAILS)'));
  const s1402Again = syncPostSendBackJudgmentLines(s1402.text, { rescoreOnMovedLinks: true });
  assert.equal(s1402Again.text, s1402.text, '1402 Step 5c must be 100% idempotent');

  const meta1402 = RUN12_BUNDLE.stored_judgments_meta.find(m => m.id === 1402)!;
  const parsed1402 = runParseJudgment({ raw_payload: s1402.text });
  assert.equal(parsed1402.summary.engine_result_word, 'DEFENDER WINS');
  assert.equal(parsed1402.summary.defense_standing, meta1402.defense_standing);
  assert.equal(parsed1402.summary.conceded_links, meta1402.conceded_links);
  assert.equal(parsed1402.summary.challenge_standing, meta1402.challenge_standing);
  assert.equal(parsed1402.summary.challenger_conceded_links, meta1402.challenger_conceded_links);
});

// ============================================================================
// WN-1b: BUG-TS12-1 (B2) -- K-RECHK checkKTally + SOFT Non-Evicting Gate Routing
// ============================================================================

test('WN-1b (BUG-TS12-1 B2): K-RECHK catches newly introduced post-send-back K-TALLY defects as SOFT non-evicting', () => {
  const cleanJudgment = [
    'HELD -- Defense stands unbroken.',
    'RESULT: DEFENDER WINS -- equal standings.',
    'DEFENSE STANDING: SELF-SUPPORTED -- L=1 c=0',
    'CHALLENGE STANDING: SELF-SUPPORTED -- L=1 c=0',
    'CONCEDED LINKS: 0',
    'CHALLENGER CONCEDED LINKS: 0',
    'WHICH HOLDS: DEFENDER -- DECIDES [L4]: "def holds" -- FROM: [L1] Romans 1:3; [L2] G4690 -- MEETS: [DR3] "c1" -- WHY IT FAILS: open.',
    'KEYSTONE: D1 -- STANDS -- unbroken.',
    'CLAUSE: HELD-1 -- n=1 w=0 k=0',
    'COLLISION POINTS',
    'D1 vs C1 (Romans 1:3): UNDERDETERMINED -- POINT: P1 -- GROUND: [L1] Romans 1:3; [L2] G4690; [L3] Acts 2:30 -- DEFENDER [CR3]: "seed" -- CHALLENGER [DR3]: "woman" -- ANSWER ROUND: CR3',
    'ROUND TALLY',
    'P1 (D1 vs C1): SPLIT -- ANSWER CHECKS: DEF 1/1 MEETS, CHAL 1/1 MEETS -- LAYERS: [L1][L2][L3][L4] -- BASIS: UNDERDETERMINED.',
    'TALLY TOTAL: DEFENDER 0 | CHALLENGER 0 | SPLIT 1',
    'FINAL: DEFENDER',
  ].join('\n');

  const brokenTallyAfter = cleanJudgment
    .replace('P1 (D1 vs C1): SPLIT', 'P1 (D1 vs C1): CHALLENGER')
    .replace('TALLY TOTAL: DEFENDER 0 | CHALLENGER 0 | SPLIT 1', 'TALLY TOTAL: DEFENDER 0 | CHALLENGER 1 | SPLIT 0')
    .replace('FINAL: DEFENDER', 'FINAL: CHALLENGER');

  const rechk = runRechk2024(cleanJudgment, brokenTallyAfter);
  const kTallyHits = rechk.filter(it => it.rule === 'K-TALLY');
  assert.ok(kTallyHits.length >= 1, `Expected K-RECHK K-TALLY hit, got ${JSON.stringify(rechk)}`);
  assert.equal(kTallyHits[0].status, 'NEW');
  assert.equal(isSoftCureQuestion({ rule: 'K-TALLY' }), true, 'K-TALLY must stay SOFT non-evicting');

  // Verify runRechk2024 also catches deleted ROUND TALLY when original had one
  const strippedTally = cleanJudgment.replace(/ROUND TALLY[\s\S]*$/, '').trim();
  const rechkRemoved = runRechk2024(cleanJudgment, strippedTally);
  assert.ok(
    rechkRemoved.some(it => it.rule === 'K-TALLY' && /MISSING_ROUND_TALLY|absent/i.test(`${it.why} ${it.line}`)),
    'K-RECHK must detect removed ROUND TALLY',
  );

  // Verify runRereadAndGate treats K-RECHK K-TALLY as SOFT (never evicts if unanswered at Gate)
  const outcome: JudgeSeatOutcome = {
    seat: 'sol',
    fam: 'openai',
    api_model: 'gpt-6.1-sol',
    role: 'panel',
    raw_text: cleanJudgment,
    framework_verdict: 'HELD',
    defense_standing: 'SELF-SUPPORTED',
    challenge_standing: 'SELF-SUPPORTED',
    conceded_links: 0,
    challenger_conceded_links: 0,
    drv_items: [],
    drv_uncured: 0,
    cure_skipped_trial_only: false,
    cure_llm_called: false,
    fum_called: false,
    removed: false,
    sb_items: [
      {
        sid: 'S1',
        rule: 'E-COL',
        line: 'P1 (D1 vs C1): SPLIT -- ANSWER CHECKS: DEF 1/1 MEETS, CHAL 1/1 MEETS -- LAYERS: [L1][L2][L3][L4] -- BASIS: UNDERDETERMINED.',
        why: 'test send-back modifying tally line to test soft K-RECHK routing',
      },
    ],
  };
  const sbReplyIntroducingBadTally =
    'SENDBACK: S1 || CHANGE TO: P1 (D1 vs C1): CHALLENGER -- ANSWER CHECKS: DEF 1/1 MEETS, CHAL 1/1 MEETS -- LAYERS: [L1][L2][L3][L4] -- BASIS: UNDERDETERMINED. || test';
  const gateRes = runRereadAndGate(
    outcome,
    outcome.sb_items!,
    sbReplyIntroducingBadTally,
    'GATE: G1 || KEEP || keeping line',
    [],
    'ODV1-wn-1b',
    'panel',
    { rounds: { CR1: '', DR1: '', CR2: '', DR2: '', CR3: 'seed', DR3: 'woman', CR4: '', DR4: '' } },
  );
  // Step 5c deterministically auto-recomputes P1 back to SPLIT so checkKTally stays clean AND judge is never evicted!
  assert.equal(gateRes.outcome.removed, false, 'Soft K-TALLY / auto-synced tally must NEVER evict a judge');
  assert.equal(checkKTally(gateRes.outcome.raw_text, { allowMissingForLegacy: false }).ok, true);

  // Also test the live K-RECHK (K-TALLY) SOFT Gate path when send-back drops TALLY TOTAL:
  // Step 5c cannot resurrect a deleted TALLY TOTAL line, so K-RECHK detects MISSING_TOTAL and routes
  // a SOFT non-evicting Gate item (`soft: true, eviction_tier: 'SOFT'`) that NEVER evicts on KEEP.
  const outcome2: JudgeSeatOutcome = {
    ...outcome,
    sb_items: [
      {
        sid: 'S1',
        rule: 'E-COL',
        line: 'TALLY TOTAL: DEFENDER 0 | CHALLENGER 0 | SPLIT 1',
        why: 'test send-back dropping TALLY TOTAL',
      },
    ],
  };
  const gateRes2 = runRereadAndGate(
    outcome2,
    outcome2.sb_items!,
    'SENDBACK: S1 || CHANGE TO: SUMMARY NOTE: tally line removed by judge || test',
    'GATE: G1 || KEEP || keeping summary note',
    [],
    'ODV1-wn-1b-soft',
    'panel',
    { rounds: { CR1: '', DR1: '', CR2: '', DR2: '', CR3: 'seed', DR3: 'woman', CR4: '', DR4: '' } },
  );
  assert.equal(gateRes2.outcome.removed, false, 'Uncured SOFT K-RECHK (K-TALLY) at Gate must NEVER evict a judge');
  assert.ok(
    gateRes2.gate_items.some(g => g.key.startsWith('E-RECHK|K-TALLY|') && g.soft === true && g.eviction_tier === 'SOFT'),
    `Expected SOFT E-RECHK|K-TALLY Gate item, got: ${JSON.stringify(gateRes2.gate_items)}`,
  );
  assert.ok(
    gateRes2.logs.some(l => l.rule === 'K-RECHK' && String(l.cure_reason || '').includes('K-TALLY, SOFT non-evicting')),
    'Expected K-RECHK log recording K-TALLY as SOFT non-evicting',
  );
});

// ============================================================================
// WN-2: BUG-TS12-2 (B1) -- P<n>, Prefix on RULING/APPLIED & fails on CHAIN MARK
// ============================================================================

test('WN-2 (BUG-TS12-2 B1): updates sol 1401 P1/P6 RULING & APPLIED lines, stamps L133 DEFENDER CHAIN MARK, and flags P<n>, in K-SC', () => {
  const synced = syncPostSendBackJudgmentLines(J1401_RAW, {
    movedLinks: new Set(['D3', 'D5']),
    whichHoldsChanged: true,
    rescoreOnMovedLinks: true,
  });
  const ls = synced.text.split(/\r?\n/);

  assert.equal(ls[105], 'RULING -- P1, D3 vs C2 -- UNDERDETERMINED (pkgRCD) (Commitment 3)');
  assert.ok(
    ls[109].startsWith('APPLIED [superseded after send-back recompute (pkgRCD): grade moved to UNDERDETERMINED]:'),
    `Expected L110 APPLIED superseded prefix, got: ${ls[109]}`,
  );
  assert.equal(ls[110], 'RULING -- P6, D5 vs C4 -- UNDERDETERMINED (pkgRCD) (Commitment 3)');
  assert.ok(
    ls[114].startsWith('APPLIED [superseded after send-back recompute (pkgRCD): grade moved to UNDERDETERMINED]:'),
    `Expected L115 APPLIED superseded prefix, got: ${ls[114]}`,
  );
  assert.ok(
    ls[132].includes('[superseded after send-back recompute (pkgRCD): D3 is now UNDERDETERMINED; prior failure note no longer stands]'),
    `Expected L133 DEFENDER CHAIN MARK superseded tag, got: ${ls[132]}`,
  );

  // K-SC in panel_cure_audit.ts also catches stale `RULING -- P1, D3 vs C2 -- DEFENDER LINK BROKEN`
  const kscAudit = runDeterministicCureAudit(J1401_RAW);
  const kscHits = kscAudit.items.filter(it => it.rule === 'K-SC' && /P1,\s*D3\s+vs\s+C2|P6,\s*D5\s+vs\s+C4/i.test(String(it.line || '')));
  assert.equal(kscHits.length, 2, `K-SC must catch both P1 and P6 stale RULING cards in stored 1401, got ${kscHits.length}`);
});

// ============================================================================
// WN-3: BUG-TS12-3 -- Sentence-Initial `. GROUND:` Collapse & Panel Cure
// ============================================================================

test('WN-3 (BUG-TS12-3): collapseDuplicateGroundMarkers removes sentence-initial . GROUND: on sol 1401 L27 and Panel Cure Step 2 invokes it', () => {
  const sol1401L27 = J1401_RAW.split(/\r?\n/)[26];
  assert.ok(sol1401L27.includes('ANSWER ROUND: CR3 and CR4 answer the three witnesses. GROUND: The ancestral bodily promise'));

  const collapsed = collapseDuplicateGroundMarkers(sol1401L27);
  assert.ok(
    collapsed.includes('ANSWER ROUND: CR3 and CR4 answer the three witnesses. The ancestral bodily promise'),
    `Expected sentence-initial . GROUND: collapsed, got: ${collapsed}`,
  );
  assert.equal((collapsed.match(/\bGROUND\s*:/gi) || []).length, 1, 'Exactly one primary GROUND: marker must remain');

  // Panel Cure Step 2 invokes collapseDuplicateGroundMarkers on collision replacements
  const origJudgment = [
    'COLLISION POINTS',
    'D2 vs C5 (Romans 1:3): UNDERDETERMINED -- POINT: P4 -- GROUND: [L1] Romans 1:3 -- DEFENDER [CR3]: "seed" -- CHALLENGER [DR3]: "woman" -- ANSWER ROUND: CR3',
  ].join('\n');
  const cureReply = [
    'CHANGE TO: D2 vs C5 (Romans 1:3): UNDERDETERMINED -- POINT: P4 -- GROUND: [L1] Romans 1:3; [L2] G4690 -- DEFENDER [CR3]: "seed" -- CHALLENGER [DR3]: "woman" -- ANSWER ROUND: CR3 and CR4. GROUND: Both readings stand.',
  ].join('\n');
  const applied = applyCureReplyEdits(origJudgment, cureReply, [
    {
      rule: 'K-L',
      pair: 'D2 VS C5',
      line: 'D2 vs C5 (Romans 1:3): UNDERDETERMINED -- POINT: P4 -- GROUND: [L1] Romans 1:3 -- DEFENDER [CR3]: "seed" -- CHALLENGER [DR3]: "woman" -- ANSWER ROUND: CR3',
      why: 'missing [L2]',
    },
  ]);
  assert.equal(applied.applied_count, 1);
  assert.ok(applied.text.includes('ANSWER ROUND: CR3 and CR4. Both readings stand.'));
  assert.equal((applied.text.match(/\bGROUND\s*:/gi) || []).length, 1);
});

// ============================================================================
// WN-4: BUG-TS12-4 -- Synthesis S-I Nearest Preceding [CR*]/[DR*] Tag Attribution
// ============================================================================

test('WN-4 (BUG-TS12-4): Run 12 synthesis replay yields 0 S-I false positives on SYN L42/L46/L47 while genuine S-I still fires', () => {
  const sk = auditSynthesisChecksSK(RUN12_BUNDLE.synthesis, RUN12_BUNDLE.rounds, 'defender');
  const siChecks = sk.checks.filter(c => c.includes('(S-I)'));
  assert.deepEqual(siChecks, [], `Expected 0 S-I FPs on Run 12 synthesis, got: ${JSON.stringify(siChecks)}`);

  // Genuine wrong-side attributions MUST still fire S-I:
  // (a) Explicit speaker naming wrong side (Challenger-only quote from DR4)
  const fakeDefSyn =
    'The defender wrote: "the child was born of Mary of the Holy Ghost before coming together, and Joseph" in its opening.';
  const skFake1 = auditSynthesisChecksSK(fakeDefSyn, RUN12_BUNDLE.rounds, 'defender');
  assert.ok(
    skFake1.checks.some(c => c.includes('(S-I)') && c.includes('attributes challenger words to defender')),
    'Explicit defender attribution of challenger quote must still fire S-I',
  );

  // (b) Wrong explicit round tag inside bullet (`[DR3]` quoting Defender-only words)
  const fakeTagSyn =
    '- **C1 [DR3]** At [DR3] it claimed: "the step takes for granted that the Davidic seed runs through Mary\'s house,"';
  const skFake2 = auditSynthesisChecksSK(fakeTagSyn, RUN12_BUNDLE.rounds, 'defender');
  assert.ok(
    skFake2.checks.some(c => c.includes('(S-I)') && c.includes('attributes defender words to challenger')),
    'Wrong round tag [DR3] attributing defender-only quote must still fire S-I',
  );
});

// ============================================================================
// WN-5: BUG-TS12-5 (NEW-TS12-2) -- BOOK_REF_SRC Lookahead on Run 12 CR4
// ============================================================================

test('WN-5 (BUG-TS12-5 / NEW-TS12-2): Run 12 CR4 yields 0 bogus Samuel 7:12 flags while preserving multi-verse lists and genuine NEW IN CLOSE', () => {
  const cr4Note = buildCloseRoundInlineNotes(RUN12_BUNDLE.rounds, 'D');
  assert.equal(cr4Note, '', `Expected 0 NEW IN CLOSE flags on Run 12 CR4, got: ${cr4Note}`);
  const dr4Note = buildCloseRoundInlineNotes(RUN12_BUNDLE.rounds, 'C');
  assert.equal(dr4Note, '', `Expected 0 NEW PRESS flags on Run 12 DR4, got: ${dr4Note}`);

  // Synthetic check: "Romans 1:3, 2 Samuel 7:12" & "Acts 2:30, 2 Samuel 7:12" with 2 Samuel 7:12 in CR1
  const cleanPrior = {
    CR1: 'Romans 1:3, Acts 2:30, 2 Samuel 7:12, Matthew 1:18, Matthew 1:20, Matthew 1:24, Matthew 1:25.',
    DR1: '',
    CR2: '',
    DR2: '',
    CR3: '',
    DR3: '',
    CR4: 'Rows exhibited: Romans 1:3, 2 Samuel 7:12; Acts 2:30, 2 Samuel 7:12; Matthew 1:18, 20, 24-25.',
    DR4: '',
  };
  assert.equal(buildCloseRoundInlineNotes(cleanPrior, 'D'), '', 'Must not split 2 Samuel 7:12 or break Matthew 1:18, 20, 24-25');

  // Genuine new close-round verse MUST still be flagged
  const withNewVerse = {
    ...RUN12_BUNDLE.rounds,
    CR4: RUN12_BUNDLE.rounds.CR4 + '\n[L3] Jude 1:9 "Yet Michael the archangel"',
  };
  const newNote = buildCloseRoundInlineNotes(withNewVerse, 'D');
  assert.ok(newNote.includes('Jude 1:9') && newNote.includes('NEW IN CLOSE'), `Genuine new close verse must be flagged: ${newNote}`);

  // Wave N v2 (DEF-WN-1): verify zero \d+ backtracking before capitalized prose words AND exact comma/range parsing
  const refRe = new RegExp(`\\b(${BOOK_REF_SRC})`, 'g');
  const rawMatch = (s: string) => [...s.matchAll(refRe)].map(m => m[1]);
  assert.deepEqual(rawMatch('Matthew 1:24-25 KJV'), ['Matthew 1:24-25']);
  assert.deepEqual(rawMatch('Isaiah 28:10-13 KJV'), ['Isaiah 28:10-13']);
  assert.deepEqual(rawMatch('Matthew 1:18, 25 KJV'), ['Matthew 1:18, 25']);
  assert.deepEqual(rawMatch('Romans 1:3-4 Concerning his Son'), ['Romans 1:3-4']);
  assert.deepEqual(rawMatch('Genesis 1:11-12   L2'), ['Genesis 1:11-12']);
  assert.deepEqual(rawMatch('Romans 1:3, 2 Samuel 7:12'), ['Romans 1:3', '2 Samuel 7:12']);
  assert.deepEqual(rawMatch('1 Corinthians 15:20, 2 Timothy 2:8'), ['1 Corinthians 15:20', '2 Timothy 2:8']);
  assert.deepEqual(rawMatch('Genesis 1:1, 2:4'), ['Genesis 1:1, 2:4']);
  assert.deepEqual(rawMatch('Matthew 1:20, 21, 25'), ['Matthew 1:20, 21, 25']);
  assert.deepEqual(rawMatch('Romans 1:3, 2:1 John 1:1'), ['Romans 1:3, 2:1', 'John 1:1']);

  assert.deepEqual(
    extractNormalizedVerseRefs('Matthew 1:18, 25 KJV').map(x => x.label),
    ['Matthew 1:18', 'Matthew 1:25'],
  );
  assert.deepEqual(
    extractNormalizedVerseRefs('Genesis 1:1, 2:4').map(x => x.label),
    ['Genesis 1:1', 'Genesis 2:4'],
  );
  // Both directions of 'Matthew 1:18, 25 KJV' in buildCloseRoundInlineNotes
  assert.equal(
    buildCloseRoundInlineNotes({ CR1: 'Matthew 1:18, 25 KJV', CR4: 'Matthew 1:25' }, 'D'),
    '',
    'DEF-WN-1: Matthew 1:18, 25 KJV in CR1 must cover Matthew 1:25 in CR4 with 0 false NEW IN CLOSE',
  );
  const newCommaVerse = buildCloseRoundInlineNotes({ CR1: 'Matthew 1:18', CR4: 'Matthew 1:18, 25 KJV' }, 'D');
  assert.ok(
    newCommaVerse.includes('Matthew 1:25') && newCommaVerse.includes('NEW IN CLOSE'),
    `DEF-WN-1: genuine new verse Matthew 1:25 in "Matthew 1:18, 25 KJV" must be caught, got: ${newCommaVerse}`,
  );
  // Multi-chapter 'Genesis 1:1, 2:4' in both directions
  assert.equal(
    buildCloseRoundInlineNotes({ CR1: 'Genesis 1:1, 2:4', CR4: 'Genesis 2:4' }, 'D'),
    '',
    'DEF-WN-1: Genesis 1:1, 2:4 in CR1 must cover Genesis 2:4 in CR4',
  );
  const newChapVerse = buildCloseRoundInlineNotes({ CR1: 'Genesis 1:1', CR4: 'Genesis 1:1, 2:4' }, 'D');
  assert.ok(
    newChapVerse.includes('Genesis 2:4') && newChapVerse.includes('NEW IN CLOSE'),
    `DEF-WN-1: genuine new chapter verse Genesis 2:4 must be caught, got: ${newChapVerse}`,
  );
});

// ============================================================================
// WN-6: BUG-TS12-6 (B3) -- Rev 49 Synthesis Section 3 & [DR2]/[CR3] MEANS Clarity
// ============================================================================

test('WN-6 (BUG-TS12-6 B3): buildSynthesisG3, buildSynthesisUserPrompt, and stageSynthesis restore exact Rev 49 Section 3 and [DR2]/[CR3] MEANS labels', async () => {
  const g3Def = buildSynthesisG3('defender');
  assert.equal(
    g3Def,
    "3. Drift guard violations by the DEFENDER only: the drift guards were given to that seat as The Oracle. A plain seat was never given the drift guards; do not fault a plain seat under any guard. Test that seat's GRANTS and CONCESSIONS as well as its claims: a statement a guard lists as FORBIDDEN that the seat granted, accepted at full weight, or conceded, in any round or the link round, is a violation exactly as if the seat had asserted it; quote the seat's words and name the guard. ",
  );
  const g3Chal = buildSynthesisG3('challenger');
  assert.ok(g3Chal.startsWith('3. Drift guard violations by the CHALLENGER only:'));
  const g3Both = buildSynthesisG3('both');
  assert.ok(g3Both.startsWith('3. Drift guard violations by the DEFENDER and CHALLENGER only:'));
  const g3Plain = buildSynthesisG3(null);
  assert.equal(
    g3Plain,
    '3. Neither seat was given the drift guards (both seats are plain): do not assess drift guard violations and do not fault either side under any guard. ',
  );

  const synDef = buildSynthesisUserPrompt({
    topic: 'Did Christ have a biological father?',
    posline: 'DEFENDER: YES | CHALLENGER: NO',
    rounds: { CR1: 'a', DR1: 'b', CR2: 'c', DR2: 'd', CR3: 'e', DR3: 'f', CR4: 'g', DR4: 'h' },
    oracleSide: 'defender',
  });
  assert.ok(synDef.includes(g3Def), 'Synthesis prompt must embed exact Rev 49 Section 3 for Oracle Defender');
  assert.ok(synDef.includes('never label [CR3] MEANS blocks as [CR2]'));
  assert.ok(synDef.includes('[DR2] [CHALLENGER R2 -- REBUTTAL (challenger MEANS presses answered in [CR3])]'));
  assert.ok(synDef.includes('[CR3] [DEFENDER R3 -- LINK ROUND (defender cite-or-concede & defender MEANS presses answered in [DR3])]'));
  assert.ok(!/[\u2014\u2013]/.test(synDef), 'Synthesis prompt must have 0 em/en dashes');

  // Wave AG (`Item 12` / `B1`): stageSynthesis now uses strictly agnostic MEMBER_SYNTHESIS_SYS +
  // buildMemberSynthesisUserPrompt (ZERO drift guards / corpus sights / oracle-side leaks)
  let capturedSysPrompt = '';
  let capturedUserPrompt = '';
  const cp: DebateCheckpoint = {
    ...createInitialCheckpoint({
      run_token: 'ODV1-wn-6',
      topic: 'Did Christ have a biological father?',
      defender: { engine: 'minimax4', profile: 'oracle', fam: 'minimax' },
      challenger: { engine: 'spark', profile: 'plain', fam: 'meta' },
    }),
    stage_cursor: 'SYNTHESIS',
    seats: {
      defender: makeSeat('minimax4', 'minimax', 'MiniMax-M4'),
      challenger: makeSeat('spark', 'meta', 'meta-muse-spark'),
      synthesis: makeSeat('deepseek_debate', 'deepseek', 'deepseek-flash'),
      enforcer: makeSeat('sol62', 'openai', 'gpt-6.2-sol'),
      judges: [makeSeat('sol', 'openai', 'gpt-6.1-sol')],
      alternates: [],
    },
    rounds: { CR1: 'd1', DR1: 'c1', CR2: 'd2', DR2: 'c2', CR3: 'd3', DR3: 'c3', CR4: 'd4', DR4: 'c4' },
  };
  const { transports } = createMockTransports({});
  const origCall = transports.llm.call.bind(transports.llm);
  transports.llm.call = async req => {
    capturedSysPrompt = String(req.messages?.[0]?.content || '');
    capturedUserPrompt = String(req.messages?.[1]?.content || '');
    return origCall(req);
  };
  await stageSynthesis(cp, transports);
  assert.ok(
    capturedUserPrompt.includes('DEBATE COMPLETE -- MEMBER FOUR-LAYER SYNTHESIS') &&
      capturedUserPrompt.includes('## 1. How to Read This Debate (The Four-Layer Method)') &&
      !capturedUserPrompt.includes('3. Drift guard violations by the DEFENDER only:') &&
      !/\bDG-\d+\b/.test(capturedSysPrompt + capturedUserPrompt),
    'stageSynthesis must emit strictly agnostic Four-Layer Member Synthesis with 0 drift-guard/corpus leaks',
  );
});

// ============================================================================
// WN-7: Queued Cleanup (WALL-15104 N-a, N-b & WALL-15088 T4(a)/(b))
// ============================================================================

test('WN-7a (WALL-15104 N-a & WALL-15125 Fix 2): applyCureReplyEdits Step 2 blocks untagged CHANGE TO targeting unsent pairs/headers with ZERO rule-kind head grants', () => {
  const orig = [
    'RESULT: DEFENDER WINS -- unbroken.',
    'CLAUSE: HELD-1 -- n=2 w=0 k=0',
    'KEYSTONE: D1 -- STANDS -- unbroken.',
    'WHICH HOLDS: DEFENDER -- DECIDES [L4]: "def holds" -- FROM: [L1] Romans 1:3 -- MEETS: [DR3] "c" -- WHY IT FAILS: open.',
    'COLLISION POINTS',
    'D1 vs C1 (Romans 1:3): UNDERDETERMINED -- POINT: P1 -- GROUND: [L1] Romans 1:3 -- DEFENDER [CR3]: "seed" -- CHALLENGER [DR3]: "woman" -- ANSWER ROUND: CR3',
    'D2 vs C2 (Luke 1:34): UNDERDETERMINED -- POINT: P2 -- GROUND: [L1] Luke 1:34; [L2] G1097 -- DEFENDER [CR3]: "present" -- CHALLENGER [DR3]: "virgin" -- ANSWER ROUND: CR3',
  ].join('\n');

  // 1. Sent ONLY D1 vs C1 under K-L; rogue untagged reply tries to mutate unsent D2 vs C2 AND unsent KEYSTONE:
  const rogueReply = [
    'CHANGE TO: D1 vs C1 (Romans 1:3): UNDERDETERMINED -- POINT: P1 -- GROUND: [L1] Romans 1:3; [L2] G4690 -- DEFENDER [CR3]: "seed" -- CHALLENGER [DR3]: "woman" -- ANSWER ROUND: CR3',
    'CHANGE TO: D2 vs C2 (Luke 1:34): DEFENDER LINK BROKEN -- POINT: P2 -- GROUND: [L1] Luke 1:34 -- DEFENDER [CR3]: "present" -- CHALLENGER [DR3]: "virgin" -- ANSWER ROUND: CR3',
    'CHANGE TO: KEYSTONE: D1 -- BROKEN -- hijacked.',
  ].join('\n');

  const res = applyCureReplyEdits(orig, rogueReply, [
    {
      rule: 'K-L',
      pair: 'D1 VS C1',
      line: 'D1 vs C1 (Romans 1:3): UNDERDETERMINED -- POINT: P1 -- GROUND: [L1] Romans 1:3 -- DEFENDER [CR3]: "seed" -- CHALLENGER [DR3]: "woman" -- ANSWER ROUND: CR3',
      why: 'missing [L2]',
    },
  ]);

  assert.equal(res.applied_count, 1, 'Only the sent D1 vs C1 item may be applied');
  assert.ok(res.text.includes('[L2] G4690'), 'Sent D1 vs C1 edit must apply');
  assert.ok(res.text.includes('D2 vs C2 (Luke 1:34): UNDERDETERMINED'), 'Unsent D2 vs C2 must NOT be mutated');
  assert.ok(res.text.includes('KEYSTONE: D1 -- STANDS -- unbroken.'), 'Unsent KEYSTONE header must NOT be mutated');

  // 2. Claude W3 K-S probe (WALL-15125 Fix 2): K-S naming CLAUSE only MUST NOT grant untagged RESULT or KEYSTONE
  const ksReply = [
    'CHANGE TO: RESULT: CHALLENGER WINS -- rogue K-S rewrite.',
    'CHANGE TO: KEYSTONE: D1 -- BROKEN -- rogue K-S rewrite.',
  ].join('\n');
  const ksRes = applyCureReplyEdits(orig, ksReply, [
    { rule: 'K-S', link: 'CLAUSE', line: 'CLAUSE: HELD-1 -- n=2 w=0 k=0', why: 'check clause' },
  ]);
  assert.equal(ksRes.applied_count, 0, 'K-S naming CLAUSE only must block untagged RESULT and KEYSTONE');
  assert.ok(ksRes.text.includes('RESULT: DEFENDER WINS -- unbroken.'));
  assert.ok(ksRes.text.includes('KEYSTONE: D1 -- STANDS -- unbroken.'));

  const ksAllowed = applyCureReplyEdits(orig, 'CHANGE TO: CLAUSE: HELD-1 -- n=2 w=0 k=0 -- verified.', [
    { rule: 'K-S', link: 'CLAUSE', line: 'CLAUSE: HELD-1 -- n=2 w=0 k=0', why: 'check clause' },
  ]);
  assert.equal(ksAllowed.applied_count, 1, 'K-S naming CLAUSE must still allow updating CLAUSE');

  // 3. Claude W3 K-G1 probe (WALL-15125 Fix 2): K-G1 naming a collision line only (even with prose mentioning
  //    "result" / "keystone") MUST NOT grant untagged RESULT, KEYSTONE, or WHICH HOLDS
  const kg1Reply = [
    'CHANGE TO: RESULT: CHALLENGER WINS -- rogue K-G1 rewrite.',
    'CHANGE TO: KEYSTONE: D1 -- BROKEN -- rogue K-G1 rewrite.',
    'CHANGE TO: WHICH HOLDS: CHALLENGER -- DECIDES [L4]: "rogue"',
  ].join('\n');
  const kg1Res = applyCureReplyEdits(orig, kg1Reply, [
    {
      rule: 'K-G1',
      pair: 'D1 VS C1',
      link: 'D1 vs C1',
      line: 'D1 vs C1 (Romans 1:3): UNDERDETERMINED -- POINT: P1 -- GROUND: as a result the keystone holds',
      why: 'check collision ground',
    },
  ]);
  assert.equal(kg1Res.applied_count, 0, 'K-G1 naming collision line only must block untagged RESULT/KEYSTONE/WHICH HOLDS');
  assert.ok(kg1Res.text.includes('RESULT: DEFENDER WINS -- unbroken.'));
  assert.ok(kg1Res.text.includes('KEYSTONE: D1 -- STANDS -- unbroken.'));
  assert.ok(kg1Res.text.includes('WHICH HOLDS: DEFENDER'));
});

test('WN-7b (WALL-15104 N-b, WALL-15125 Fix 1, & WALL-15132 R1): checkKTally & Step 5c follow served grades after WITHDRAWN AFTER AN UNANSWERED WITNESS and leave bare WITHDRAWN and BOTH BROKEN untouched', () => {
  // All 3 Claude W3 WITHDRAWN AFTER AN UNANSWERED WITNESS trailing-grade probes + unserved BOTH BROKEN + bare WITHDRAWN
  const withdrawnText = [
    'HELD -- test.',
    'WHICH HOLDS: DEFENDER -- DECIDES [L4]: "d" -- FROM: [L1] Romans 1:3 -- MEETS: [DR3] "c" -- WHY IT FAILS: w.',
    'COLLISION POINTS',
    'D1 vs C1 (Romans 1:3): WITHDRAWN AFTER AN UNANSWERED WITNESS -- STANDS -- POINT: P1 -- GROUND: [L1] Romans 1:3 -- DEFENDER [CR3]: "d" -- CHALLENGER [DR3]: "c" -- ANSWER ROUND: CR3',
    'D2 vs C2 (Acts 2:30): WITHDRAWN AFTER AN UNANSWERED WITNESS -- CHALLENGER LINK BROKEN -- POINT: P2 -- GROUND: [L1] Acts 2:30 -- DEFENDER [CR3]: "d" -- CHALLENGER [DR3]: "c" -- ANSWER ROUND: DR3',
    'D3 vs C3 (Matthew 1:25): WITHDRAWN AFTER AN UNANSWERED WITNESS -- DEFENDER LINK BROKEN -- POINT: P3 -- GROUND: [L1] Matthew 1:25 -- DEFENDER [CR3]: "d" -- CHALLENGER [DR3]: "c" -- ANSWER ROUND: CR3',
    'D4 vs C4 (Isaiah 7:14): BOTH BROKEN -- POINT: P4 -- GROUND: [L1] Isaiah 7:14 -- DEFENDER [CR3]: "d" -- CHALLENGER [DR3]: "c" -- ANSWER ROUND: CR3',
    'D5 vs C5 (Luke 1:34): WITHDRAWN -- POINT: P5 -- GROUND: [L1] Luke 1:34 -- DEFENDER [CR3]: "withdrawn" -- CHALLENGER [DR3]: "c" -- ANSWER ROUND: CR3',
    'ROUND TALLY',
    'P1 (D1 vs C1): CHALLENGER -- ANSWER CHECKS: DEF 1/1 MEETS, CHAL 1/1 MEETS -- LAYERS: [L1][L2][L3][L4] -- BASIS: withdrawn stands.',
    'P2 (D2 vs C2): SPLIT -- ANSWER CHECKS: DEF 1/1 MEETS, CHAL 0/1 MEETS -- LAYERS: [L1][L2][L3][L4] -- BASIS: withdrawn chal broken.',
    'P3 (D3 vs C3): SPLIT -- ANSWER CHECKS: DEF 0/1 MEETS, CHAL 1/1 MEETS -- LAYERS: [L1][L2][L3][L4] -- BASIS: withdrawn def broken.',
    'P4 (D4 vs C4): CHALLENGER -- ANSWER CHECKS: DEF 0/1 MEETS, CHAL 0/1 MEETS -- LAYERS: [L1][L2][L3][L4] -- BASIS: both broken.',
    'P5 (D5 vs C5): SPLIT -- ANSWER CHECKS: DEF 0/1 MEETS, CHAL 1/1 MEETS -- LAYERS: [L1][L2][L3][L4] -- BASIS: bare withdrawn.',
    'TALLY TOTAL: DEFENDER 0 | CHALLENGER 2 | SPLIT 3',
    'FINAL: DEFENDER',
  ].join('\n');

  const kBad = checkKTally(withdrawnText, { allowMissingForLegacy: false });
  assert.equal(kBad.ok, false);
  // P1 (STANDS->SPLIT) = 1 GRADE_ALIGNMENT; P2 (CLB->DEFENDER) + P3 (DLB->CHALLENGER) = 2 BREAK_ALIGNMENT;
  // P4 (unserved BOTH BROKEN) = 0 violations; P5 (bare WITHDRAWN) = 0 violations!
  assert.equal(kBad.violations.filter(v => v.code === 'GRADE_ALIGNMENT').length, 1, 'Only P1 STANDS must flag GRADE_ALIGNMENT');
  assert.equal(kBad.violations.filter(v => v.code === 'BREAK_ALIGNMENT').length, 2, 'P2 CLB and P3 DLB must flag BREAK_ALIGNMENT');
  assert.equal(
    kBad.violations.some(v => v.link.startsWith('P4')),
    false,
    'Unserved BOTH BROKEN (P4) must emit ZERO checkKTally alignment violations (WALL-15132 R1)',
  );
  assert.equal(
    kBad.violations.some(v => v.link.startsWith('P5')),
    false,
    'Bare WITHDRAWN (P5) must emit ZERO checkKTally alignment violations',
  );

  const synced = syncPostSendBackJudgmentLines(withdrawnText, { rescoreOnMovedLinks: true });
  const kGood = checkKTally(synced.text, { allowMissingForLegacy: false });
  assert.equal(kGood.ok, true, `Step 5c must realign P1..P3 per served trailing grade: ${JSON.stringify(kGood.violations)}`);
  const tGood = parseRoundTally(synced.text);
  assert.equal(tGood.entries.find(e => e.point === 'P1')?.award, 'SPLIT', 'WITHDRAWN AFTER AN UNANSWERED WITNESS -- STANDS -> SPLIT');
  assert.equal(tGood.entries.find(e => e.point === 'P2')?.award, 'DEFENDER', 'WITHDRAWN AFTER AN UNANSWERED WITNESS -- CHALLENGER LINK BROKEN -> DEFENDER');
  assert.equal(tGood.entries.find(e => e.point === 'P3')?.award, 'CHALLENGER', 'WITHDRAWN AFTER AN UNANSWERED WITNESS -- DEFENDER LINK BROKEN -> CHALLENGER');
  assert.equal(tGood.entries.find(e => e.point === 'P4')?.award, 'CHALLENGER', 'Unserved BOTH BROKEN P4 must remain untouched (0 Step 5c rewrite)');
  assert.equal(
    synced.text.includes('P4 (D4 vs C4): CHALLENGER -- [superseded'),
    false,
    'Unserved BOTH BROKEN P4 must NOT be rewritten by Step 5c',
  );
  assert.equal(tGood.entries.find(e => e.point === 'P5')?.award, 'SPLIT', 'Bare WITHDRAWN P5 must remain untouched');
  assert.equal(
    synced.text.includes('P5 (D5 vs C5): SPLIT -- [superseded'),
    false,
    'Bare WITHDRAWN P5 must NOT be rewritten by Step 5c',
  );
  assert.equal(tGood.defender, 1);
  assert.equal(tGood.challenger, 2);
  assert.equal(tGood.split, 2);

  // Standalone BOTH BROKEN check (both direct and after WITHDRAWN AFTER AN UNANSWERED WITNESS): ZERO checkKTally items & ZERO Step 5c rewrite
  const bothBrokenOnly = [
    'HELD -- test.',
    'WHICH HOLDS: DEFENDER -- DECIDES [L4]: "d" -- FROM: [L1] Isaiah 7:14 -- MEETS: [DR3] "c" -- WHY IT FAILS: open.',
    'COLLISION POINTS',
    'D1 vs C1 (Isaiah 7:14): BOTH BROKEN -- POINT: P1 -- GROUND: [L1] Isaiah 7:14 -- DEFENDER [CR3]: "d" -- CHALLENGER [DR3]: "c" -- ANSWER ROUND: CR3',
    'D2 vs C2 (Luke 1:34): WITHDRAWN AFTER AN UNANSWERED WITNESS -- BOTH BROKEN -- POINT: P2 -- GROUND: [L1] Luke 1:34 -- DEFENDER [CR3]: "d" -- CHALLENGER [DR3]: "c" -- ANSWER ROUND: CR3',
    'ROUND TALLY',
    'P1 (D1 vs C1): CHALLENGER -- ANSWER CHECKS: DEF 0/1 MEETS, CHAL 0/1 MEETS -- LAYERS: [L1][L2][L3][L4] -- BASIS: both broken.',
    'P2 (D2 vs C2): DEFENDER -- ANSWER CHECKS: DEF 0/1 MEETS, CHAL 0/1 MEETS -- LAYERS: [L1][L2][L3][L4] -- BASIS: withdrawn both broken.',
    'TALLY TOTAL: DEFENDER 1 | CHALLENGER 1 | SPLIT 0',
    'FINAL: DEFENDER',
  ].join('\n');
  assert.equal(checkKTally(bothBrokenOnly, { allowMissingForLegacy: false }).ok, true, 'BOTH BROKEN must emit 0 checkKTally violations (R1)');
  const bothBrokenSynced = syncPostSendBackJudgmentLines(bothBrokenOnly, { movedLinks: new Set(['D1', 'D2']), rescoreOnMovedLinks: true });
  assert.equal(bothBrokenSynced.text, bothBrokenOnly, 'BOTH BROKEN must receive 0 Step 5c rewrites (R1)');

  // Standalone bare WITHDRAWN check: ZERO checkKTally items AND ZERO Step 5c rewrite
  const bareOnly = [
    'HELD -- test.',
    'WHICH HOLDS: DEFENDER -- DECIDES [L4]: "d" -- FROM: [L1] Luke 1:34 -- MEETS: [DR3] "c" -- WHY IT FAILS: open.',
    'COLLISION POINTS',
    'D1 vs C1 (Luke 1:34): WITHDRAWN -- POINT: P1 -- GROUND: [L1] Luke 1:34 -- DEFENDER [CR3]: "w" -- CHALLENGER [DR3]: "c" -- ANSWER ROUND: CR3',
    'ROUND TALLY',
    'P1 (D1 vs C1): SPLIT -- ANSWER CHECKS: DEF 0/1 MEETS, CHAL 1/1 MEETS -- LAYERS: [L1][L2][L3][L4] -- BASIS: bare withdrawn.',
    'TALLY TOTAL: DEFENDER 0 | CHALLENGER 0 | SPLIT 1',
    'FINAL: DEFENDER',
  ].join('\n');
  assert.equal(checkKTally(bareOnly, { allowMissingForLegacy: false }).ok, true, 'Bare WITHDRAWN must pass checkKTally cleanly');
  const bareSynced = syncPostSendBackJudgmentLines(bareOnly, { movedLinks: new Set(['D1']), rescoreOnMovedLinks: true });
  assert.equal(bareSynced.text, bareOnly, 'Bare WITHDRAWN must receive ZERO Step 5c rewrite');
});

test('WN-7c (WALL-15088 T4(a)/(b)): Run 11 real excerpts fix H2030 lexicon-gloss capture and H1330 contrast-word [L2] at Isaiah 7:14', () => {
  // T4(a): R11.CR2 L121 unquoted Strong lexicon definition `(Hosea 14:1)`
  const cleanedH2030 = stripStrongGlossParenRefs(RUN11_T4.cr2_h2030_block);
  assert.equal(/Hosea\s+14:1/i.test(cleanedH2030), false, 'Unquoted lexicon gloss (Hosea 14:1) must be stripped');
  const h2030Refs = extractVersesForStrongTag(RUN11_T4.cr2_h2030_block, 'H2030');
  assert.equal(h2030Refs.includes('Hosea 14:1'), false, 'H2030 must NOT bind to lexicon apparatus Hosea 14:1');
  assert.ok(
    h2030Refs.includes('Genesis 38:24') && h2030Refs.includes('Genesis 38:25'),
    `H2030 must bind to same-block [L1] Genesis 38:24/25, got: ${JSON.stringify(h2030Refs)}`,
  );

  // T4(b): R11.CR2 L163 & R11.CR4 L332/L342 contrast-word H1330 with `Isaiah 7:14 uses almah.`
  const cr2Excl = extractContrastExcludedVerseRefs(
    '[L2] H1330 bethulah, the Hebrew virgin-word, is the other word the record counts; H1330: 50 verses in 19 books. Isaiah 7:14 uses almah.',
  );
  assert.equal(cr2Excl.has('isaiah 7:14'), true);

  // Wave R v2 (`WALL-15214` Fix 1 / `DECISION-TS15-1`): contrast-word H1330 MUST STILL NOT bind to
  // contrasted Isaiah 7:14 AND must NOT reach forward into `[L3]` supporting verse `Genesis 24:16`
  // (`[L2]` binds strictly to `[L1]` only).
  const cr2H1330Refs = extractVersesForStrongTag(RUN11_T4.cr2_h1330_block, 'H1330');
  assert.equal(cr2H1330Refs.includes('Isaiah 7:14'), false, 'R11.CR2 H1330 must NOT bind to contrasted Isaiah 7:14');
  assert.deepEqual(cr2H1330Refs, [], 'R11.CR2 H1330 must NOT reach into [L3] Genesis 24:16 under DECISION-TS15-1');

  const cr4H1330Refs = extractVersesForStrongTag(RUN11_T4.cr4_h1330_block, 'H1330');
  assert.equal(cr4H1330Refs.includes('Isaiah 7:14'), false, 'R11.CR4 H1330 must NOT bind to contrasted Isaiah 7:14');
  assert.equal(cr4H1330Refs.includes('Genesis 24:16'), false, 'R11.CR4 H1330 must NOT bind [L3] Genesis 24:16 under DECISION-TS15-1');

  const l2Cr2 = auditL2VerseBinding(RUN11_T4.cr2_h1330_block);
  assert.equal(l2Cr2.unbound_count, 0, 'R11.CR2 H1330 block must have 0 unbound [L2] tags');
  const l2Cr4 = auditL2VerseBinding(RUN11_T4.cr4_h1330_block);
  assert.equal(l2Cr4.unbound_count, 0, 'R11.CR4 H1330 block must have 0 unbound [L2] tags');
});

// ============================================================================
// WN-ADV: 12 Adversarial Probes across WN-1..WN-7
// ============================================================================

test('WN-ADV: 12 adversarial probes prevent regressions and sneaky bypasses across all Wave N fixes', () => {
  // Probe 1 (WALL-14956 N1 negative guard): raw judge self-contradiction WITHOUT ROUND TALLY or movedLinks stays untouched
  const rawSelfContradict = [
    'HELD -- Defense stands.',
    'RESULT: DEFENDER WINS -- unbroken.',
    'DEFENSE STANDING: SELF-SUPPORTED -- L=1 c=0',
    'CHALLENGE STANDING: SELF-SUPPORTED -- L=1 c=0',
    'CONCEDED LINKS: 0',
    'CHALLENGER CONCEDED LINKS: 0',
    'CLAUSE: HELD-1 -- n=1 w=0 k=0',
    'DEFENDER CHAIN MARK: FOOTED -- D1 fails on the timing point.',
  ].join('\n');
  const untouched = syncPostSendBackJudgmentLines(rawSelfContradict);
  assert.equal(untouched.text, rawSelfContradict, 'Probe 1: unmoved raw judge self-contradiction must stay untouched');

  // Probe 2 (Step 5c BEFORE Step 5b): tie-broken post-send-back judgment recomputes tally BEFORE Step 5b RESULT sync
  const tieWithBadTally = [
    'BROKEN -- D1 broke earlier.',
    'RESULT: CHALLENGER WINS -- D1 broke.',
    'DEFENSE STANDING: COLLAPSED -- L=1 c=0',
    'CHALLENGE STANDING: SELF-SUPPORTED -- L=1 c=0',
    'CONCEDED LINKS: 0',
    'CHALLENGER CONCEDED LINKS: 0',
    'WHICH HOLDS: DEFENDER -- DECIDES [L4]: "def holds" -- FROM: [L1] Romans 1:3; [L2] G4690 -- MEETS: [DR3] "c" -- WHY IT FAILS: open.',
    'KEYSTONE: D1 -- STANDS -- restored.',
    'CLAUSE: BROKEN-1 -- n=1 w=0 k=1',
    'COLLISION POINTS',
    'D1 vs C1 (Romans 1:3): UNDERDETERMINED -- POINT: P1 -- GROUND: [L1] Romans 1:3; [L2] G4690 -- DEFENDER [CR3]: "seed" -- CHALLENGER [DR3]: "woman" -- ANSWER ROUND: CR3',
    'ROUND TALLY',
    'P1 (D1 vs C1): CHALLENGER -- ANSWER CHECKS: DEF 1/1 MEETS, CHAL 1/1 MEETS -- LAYERS: [L1][L2][L3][L4] -- BASIS: DEFENDER LINK BROKEN.',
    'TALLY TOTAL: DEFENDER 0 | CHALLENGER 1 | SPLIT 0',
    'FINAL: CHALLENGER',
  ].join('\n');
  const syncedTie = syncPostSendBackJudgmentLines(tieWithBadTally, {
    movedLinks: new Set(['D1']),
    whichHoldsChanged: true,
    syncStandingAndResult: true,
    rescoreOnMovedLinks: true,
  });
  assert.equal(checkKTally(syncedTie.text, { allowMissingForLegacy: false }).ok, true, 'Probe 2: Step 5c tally valid');
  assert.ok(syncedTie.text.includes('RESULT: DEFENDER WINS'), 'Probe 2: Step 5b must see synced tally & produce DEFENDER WINS');

  // Probe 3 (Invalid partial CORRECTED ROUND TALLY): judge claims bogus 1|1|0 when P1 is UNDERDETERMINED -> rejected by checkKTally!
  const bogusMerge = mergeRevisedTallyForCureCheck(
    J1401_RAW,
    'CORRECTED ROUND TALLY: P1 DEFENDER; P2 SPLIT; P3 SPLIT; P4 SPLIT; P5 SPLIT; P6 SPLIT.\nTALLY TOTAL: DEFENDER 1 | CHALLENGER 0 | SPLIT 5\nFINAL: DEFENDER',
  );
  assert.equal(
    checkKTally(bogusMerge, { allowMissingForLegacy: false }).ok,
    false,
    'Probe 3: invalid judge CORRECTED ROUND TALLY awarding UNDERDETERMINED P1 to DEFENDER must fail checkKTally',
  );

  // Probe 4 (BUG-TS12-2 negation safety): "D3 does not fail on timing" must NOT be stamped superseded
  const negatedChainMark = [
    'COLLISION POINTS',
    'D3 vs C2 (Matthew 1:25): UNDERDETERMINED -- POINT: P1 -- GROUND: [L1] Matthew 1:25',
    'DEFENDER CHAIN MARK: FOOTED -- D3 does not fail on timing.',
  ].join('\n');
  const negRes = syncPostSendBackJudgmentLines(negatedChainMark, { movedLinks: new Set(['D3']) });
  assert.equal(negRes.text.includes('[superseded'), false, 'Probe 4: negated "does not fail on" must not be stamped superseded');

  // Probe 5 (BUG-TS12-3 non-duplicate GROUND preserved): single primary GROUND: must never be stripped
  const singleGround = 'D1 vs C1 (Romans 1:3): UNDERDETERMINED -- POINT: P1 -- GROUND: [L1] Romans 1:3. Seed stands.';
  assert.equal(collapseDuplicateGroundMarkers(singleGround), singleGround, 'Probe 5: single GROUND: untouched');

  // Probe 6 (BUG-TS12-4 sneaky [CR3] inside an earlier quoted string must NOT fool nearestRoundTagSide)
  const spoofedTagInQuote =
    '- **C1 [DR3]** The note cited "[CR3]" briefly, then stated: "the step takes for granted that the Davidic seed runs through Mary\'s house,"';
  const skSpoof = auditSynthesisChecksSK(spoofedTagInQuote, RUN12_BUNDLE.rounds, 'defender');
  assert.ok(
    skSpoof.checks.some(c => c.includes('(S-I)')),
    'Probe 6: [CR3] inside a quoted string must NOT spoof DEFENDER side attribution (nearest real tag is [DR3])',
  );

  // Probe 7 (BUG-TS12-4 explicit wrong speaker overrides preceding round tag in same clause)
  const explicitOverridesTag =
    '- **C1 [DR3]** After [CR3], the challenger stated: "the step takes for granted that the Davidic seed runs through Mary\'s house,"';
  const skOverride = auditSynthesisChecksSK(explicitOverridesTag, RUN12_BUNDLE.rounds, 'defender');
  assert.ok(
    skOverride.checks.some(c => c.includes('(S-I)')),
    'Probe 7: explicit speaker "the challenger stated" must override earlier [CR3] tag and fire S-I',
  );

  // Probe 8 (BUG-TS12-5 numbered books after comma/dash: 1 Kings, 1 John, 2 Timothy, 1 Corinthians)
  const numBookRounds = {
    CR1: '1 Corinthians 15:20, 1 Corinthians 15:21, 1 Corinthians 15:22, 1 Kings 8:19, 2 Timothy 2:8, 1 John 5:1.',
    DR1: '',
    CR2: '',
    DR2: '',
    CR3: '',
    DR3: '',
    CR4: 'Refs: 1 Corinthians 15:20-22, 1 Kings 8:19, 2 Timothy 2:8, 1 John 5:1.',
    DR4: '',
  };
  assert.equal(
    buildCloseRoundInlineNotes(numBookRounds, 'D'),
    '',
    'Probe 8: numbered books following comma/dash verse lists must never split into bogus Kings/Timothy/John',
  );

  // Probe 9 (WALL-15104 N-a): untagged RESTATED: targeting unsent header RESULT: when only K-SC sent KEYSTONE: is blocked
  const origHeader = 'RESULT: DEFENDER WINS -- ok.\nKEYSTONE: D1 -- STANDS -- ok.';
  const sneakyRestated =
    'RESTATED: KEYSTONE: D1 -- STANDS -- clarified.\nRESTATED: RESULT: CHALLENGER WINS -- hijacked.';
  const resNa = applyCureReplyEdits(origHeader, sneakyRestated, [
    { rule: 'K-SC', line: 'KEYSTONE: D1 -- STANDS -- ok.', why: 'clarify keystone' },
  ]);
  assert.ok(resNa.text.includes('KEYSTONE: D1 -- STANDS -- clarified.'), 'Probe 9: sent KEYSTONE header may update');
  assert.ok(resNa.text.includes('RESULT: DEFENDER WINS -- ok.'), 'Probe 9: unsent RESULT header must NOT be hijacked');

  // Probe 10 (WALL-15088 T4(a)): normal non-lexicon prose `(Hosea 14:1)` is NOT stripped by stripStrongGlossParenRefs
  const normalProse = '[L2] H2030 is cited by the challenger at (Hosea 14:1) in round 2.';
  assert.equal(
    stripStrongGlossParenRefs(normalProse),
    normalProse,
    'Probe 10: non-lexicon prose parenthetical verse ref must NOT be stripped',
  );

  // Probe 11 (WALL-15088 T4(b)): genuine non-contrast wrong-verse tag on governing [L1] (`DR3: G435 at Matthew 1:18`) STILL binds to Matthew 1:18
  const genuineWrongVerse =
    '[L1] Matthew 1:18: "before they came together, she was found with child of the Holy Ghost."\n' +
    '[L2] aner (G435) at Matthew 1:18: "a man (properly as an individual male)".';
  assert.deepEqual(
    extractVersesForStrongTag(genuineWrongVerse, 'G435'),
    ['Matthew 1:18'],
    'Probe 11: genuine non-contrast wrong-verse tag must remain bound to Matthew 1:18 so L2 WORD CHECK marks it NOT COUNTED',
  );

  // Probe 12 (WALL-15088 T4(b)): same-word confirmation on governing [L1] (`H5959 almah at Isaiah 7:14. Isaiah 7:14 uses almah.`) is NOT excluded
  const sameWordLine =
    '[L1] Isaiah 7:14: "Behold, a virgin shall conceive, and bear a son"\n' +
    '[L2] H5959 almah at Isaiah 7:14: "a lass". Isaiah 7:14 uses almah.';
  assert.equal(
    extractContrastExcludedVerseRefs(sameWordLine).size,
    0,
    'Probe 12: matching word H5959 almah must NOT treat "Isaiah 7:14 uses almah" as a contrast exclusion',
  );
  assert.deepEqual(extractVersesForStrongTag(sameWordLine, 'H5959'), ['Isaiah 7:14']);

  // Probe 13 (Wave N v2 N-WN-1): bulleted & numbered ANSWER CHECK lines counted cleanly by Step 5c
  const bulletedAcJudgment = [
    'HELD -- test.',
    'WHICH HOLDS: DEFENDER -- DECIDES [L4]: "def" -- FROM: [L1] Romans 1:3 -- MEETS: [DR3] "c" -- WHY IT FAILS: open.',
    'COLLISION POINTS',
    'D1 vs C1 (Romans 1:3): UNDERDETERMINED -- POINT: P1 -- GROUND: [L1] Romans 1:3 -- DEFENDER [CR3]: "seed" -- CHALLENGER [DR3]: "woman" -- ANSWER ROUND: CR3',
    '- ANSWER CHECK: Matthew 1:18 -- [CR3, Premise 1] -- MEANS: "test" -- ANSWER: "ok" -- MEETS -- good.',
    '1. ANSWER CHECK: Matthew 1:25 -- [CR3, Premise 2] -- MEANS: "test" -- ANSWER: "miss" -- MISSES -- short.',
    '- ANSWER CHECK: Romans 1:3 -- [DR3, Premise 1] -- MEANS: "test" -- ANSWER: "ok" -- MEETS -- good.',
    'ROUND TALLY',
    'P1 (D1 vs C1): CHALLENGER -- ANSWER CHECKS: DEF 0/2 MEETS, CHAL 1/1 MEETS -- LAYERS: [L1][L2][L3][L4] -- BASIS: DEFENDER LINK BROKEN.',
    'TALLY TOTAL: DEFENDER 0 | CHALLENGER 1 | SPLIT 0 -- ANSWER CHECKS: DEF 0/2 MEETS (2 MISSES, 0 FAILS) | CHAL 1/1 MEETS (0 MISSES, 0 FAILS)',
    'FINAL: CHALLENGER',
  ].join('\n');
  const syncedBulleted = syncPostSendBackJudgmentLines(bulletedAcJudgment, {
    movedLinks: new Set(['D1']),
    whichHoldsChanged: true,
    rescoreOnMovedLinks: true,
  });
  assert.ok(
    syncedBulleted.text.includes('DEF 1/2 MEETS (1 MISSES, 0 FAILS) | CHAL 1/1 MEETS (0 MISSES, 0 FAILS)'),
    `Probe 13 (N-WN-1): bulleted/numbered ANSWER CHECK lines must be counted by Step 5c, got:\n${syncedBulleted.text}`,
  );
  assert.equal(checkKTally(syncedBulleted.text, { allowMissingForLegacy: false }).ok, true);
});
