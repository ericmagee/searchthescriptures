/**
 * Phase 19 -- Wave M Part B (`debate-engine-ts v0.22.0`, strictly offline) Verification Suite:
 *
 * Covers ALL 6 mandatory assertion groups from `#2507` PLUS the full 18-row `operational_doc s27`
 * stored-row replay across TS Runs 6-11 (`1382..1399`) from `#2513`:
 * - WM-B1: Prompt integrity, Triple-Copy Mirror Lock (`PANEL_METHOD_TOP` / `POSTURE_PART2` /
 *          `JUDGE_ENFORCER_JAGR`), fail-closed `applyDraftRulebookPatches()`, `E-TALLY` placement,
 *          `0` `"explicit scriptural withholding"`, Rulings 382/383 neutrality & `04.0` hygiene
 * - WM-B2: `parseRoundTally` & deterministic `K-TALLY` (completeness, arithmetic, break-alignment,
 *          `FINAL === WHICH HOLDS`, `ANSWER CHECK` visibility-only, valid Commitment 8 `SPLIT`,
 *          legacy `tally == null` zero-false-positive, `runPanelPayloadsForSeat` + cure wiring)
 * - WM-B3: `E-TALLY` extraction (`T<seq>.1`), `enforcer_parse.ts` `[BVKYHZPRST]` 5-site parsing,
 *          `E-4L` four-layer hold, `WALL-15075` structural vote preservation, `SOFT` Send-Back tier,
 *          and non-evicting `runRereadRecord` / `runRereadAndGate`
 * - WM-B4: Mode 1/2 x Option A/B `rd386` / `ert386` / `runScorePanel` matrix (`0v0 HELD` unbroken
 *          chain `d > c`, `d === c`, `0-0`/`6 SPLIT`, `c > d` Option A vs B, missing `WHICH HOLDS`,
 *          `1v1` `KB-0030` tie, non-tie `BROKEN` / `PARTIAL` / `HELD` preservation)
 * - WM-B5: Draft `BAR` precedence (`EXCLUSIVITY UNMET` / `NON-EXCLUSIVE` overrides `WINS -> UNDERDETERMINED`)
 * - WM-B6: Full 18-row `operational_doc s27` stored-row replay over TS Runs 6-11 (`1382..1399`):
 *          exactly `6/18` `0v0 HELD` seats flip `UNDERDETERMINED -> DEFENDER WINS`, `12/18` untouched,
 *          Run 9 (`2-0`) & Run 11 (`3-0`) flip `UNDERDETERMINED -> DEFENDER PREVAILS`, Runs 6/7/8/10 unchanged,
 *          plus stored-row synthetic Mode 1 `ROUND TALLY` replays
 * - WM-B7: `SERVICE_VERSION === '0.22.0'`, `stages_persist.ts` unbroken-chain tie notice, &
 *          `44/44` Vercel twin mirror SHA-256 byte parity
 */

import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { SERVICE_VERSION } from '../core/contracts.ts';
import {
  ENF_STATUS,
  SOFT_CURE_QUESTION_RULES,
  enfUncured,
  evaluateCureReplySubstance,
  krulText,
} from '../core/cure.ts';
import {
  ENF_RIGHT_WORDS,
  RX_ENF,
  RX_SEAT_FIRST,
  normalizeSeatFirstLine,
  parseEs2Replies,
  parseResendV1Replies,
} from '../core/enforcer_parse.ts';
import { applyCureReplyEdits } from '../core/panel_cure_audit.ts';
import {
  ENFORCER_FOUR_LAYER_RULES,
  checkKTally,
  ert386,
  extractJudgeEnforcerItems,
  extractWhichHoldsSide,
  parseRoundTally,
  rd386,
  runCureEvaluate,
  runEnforcerAudit,
  runPanelPayloadsForSeat,
  runRereadAndGate,
} from '../core/panel_pipeline.ts';
import { classifySendBackEvictionTier, sbApply } from '../core/sendback.ts';
import { runRereadRecord } from '../handlers/reread.ts';
import { runScorePanel } from '../handlers/score_panel.ts';
import { formatDebateMarkdown } from '../orchestrator/stages_persist.ts';
import { createInitialCheckpoint } from '../orchestrator/runner.ts';
import type { DebateCheckpoint, JudgeSeatOutcome } from '../orchestrator/types.ts';
import {
  EXPECTED_PLAIN_CSYS_LENGTH,
  EXPECTED_PLAIN_CSYS_SHA256_16,
  buildInitSystemPrompts,
} from '../prompts/intake_prompts.ts';
import {
  JUDGE_ENFORCER_JAGR,
  JUDGE_ENFORCER_RULES,
  PANEL_JUDGE_SYS_BASE,
  PANEL_METHOD_TOP,
  POSTURE_PART2,
  POSTURE_RULE_COMMITMENT_MAP,
  applyDraftRulebookPatches,
  buildNeutralPanelJudgeMessages,
} from '../prompts/panel_prompts.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ENGINE_ROOT = path.resolve(__dirname, '..');
const REPO_ROOT = path.resolve(ENGINE_ROOT, '..', '..', '..');
const VERCEL_ENGINE_ROOT = path.join(REPO_ROOT, 'vercel-dashboard', 'engine');

let passed = 0;
let failed = 0;

function check(id: string, name: string, fn: () => void): void {
  try {
    fn();
    console.log(`  PASS  ${id}: ${name}`);
    passed++;
  } catch (err) {
    console.error(`  FAIL  ${id}: ${name}`);
    console.error('       ', err instanceof Error ? err.message : String(err));
    failed++;
  }
}

function makeOutcome(overrides: Partial<JudgeSeatOutcome> = {}): JudgeSeatOutcome {
  return {
    seat: 'sol',
    api_model: 'openai/gpt-6.1-sol',
    raw_text: '',
    framework_verdict: 'HELD',
    defense_standing: 'SELF-SUPPORTED',
    challenge_standing: 'SELF-SUPPORTED',
    conceded_links: 0,
    challenger_conceded_links: 0,
    engine_result_word: null,
    drv_items: [],
    drv_uncured: 0,
    cure_skipped_trial_only: false,
    cure_llm_called: false,
    fum_called: false,
    removed: false,
    removed_reason: null,
    audit_marks: [],
    ...overrides,
  };
}

console.log('=== Phase 19 Wave M Part B (v0.22.0) Verification ===\n');

// ---------------------------------------------------------------------------
// WM-B1: Prompt Integrity, Triple-Copy Mirror Lock, Draft Anchor, & Neutrality
// ---------------------------------------------------------------------------
check(
  'WM-B1',
  'Triple-Copy Mirror Lock (PANEL_METHOD_TOP/POSTURE_PART2/JUDGE_ENFORCER_JAGR), Draft Anchor, E-TALLY rules, & Rulings 382/383 neutrality',
  () => {
    const c7Phrase =
      "In my LINK TALLY, each contested point P1..Pn strictly records my own collision grade for that point (DEFENDER LINK BROKEN tallies CHALLENGER, CHALLENGER LINK BROKEN tallies DEFENDER, and UNDERDETERMINED or STANDS tallies SPLIT, with no second award on open collisions; Commitment 8's standard of a fact that the quoted rows, read together, do not give stays on the collision and answer grades themselves). ANSWER CHECK counts are recorded for visibility only and do not mechanically decide a point.";
    const c8Phrase =
      "When the defender's chain survives (KEYSTONE: STANDS, DEFENSE STANDING not COLLAPSED [0 or 1 conceded/unexhibited premises], 0 DEFENDER LINK BROKEN collisions, and no EXCLUSIVITY UNMET), the defender's unbroken chain stands under this chain-breaking burden, and LINK TALLY across P1..Pn records the collision-grade tally on the locked record (with WHICH HOLDS naming that seat's deciding vote).";
    const c17Phrase =
      'At the verdict I set the two whole positions side by side, read each with all its witnesses together, and name the one that holds; my grades and LINK TALLY FINAL line agree with it, and on an unbroken tied seat my WHICH HOLDS line is my deciding vote.';

    // Commitment 7 mirrored across POSTURE_PART2 & JUDGE_ENFORCER_JAGR (G2 Pure Tally)
    assert.ok(POSTURE_PART2.includes(c7Phrase), 'POSTURE_PART2 missing G2 Pure Tally Commitment 7');
    assert.ok(JUDGE_ENFORCER_JAGR.includes(c7Phrase), 'JUDGE_ENFORCER_JAGR missing G2 Pure Tally Commitment 7');

    // Commitment 8 mirrored across ALL THREE copies
    assert.ok(PANEL_METHOD_TOP.includes(c8Phrase), 'PANEL_METHOD_TOP missing G2 Pure Tally Commitment 8');
    assert.ok(POSTURE_PART2.includes(c8Phrase), 'POSTURE_PART2 missing G2 Pure Tally Commitment 8');
    assert.ok(JUDGE_ENFORCER_JAGR.includes(c8Phrase), 'JUDGE_ENFORCER_JAGR missing G2 Pure Tally Commitment 8');

    // Commitment 17 mirrored across POSTURE_PART2 & JUDGE_ENFORCER_JAGR
    assert.ok(POSTURE_PART2.includes(c17Phrase), 'POSTURE_PART2 missing Commitment 17');
    assert.ok(JUDGE_ENFORCER_JAGR.includes(c17Phrase), 'JUDGE_ENFORCER_JAGR missing Commitment 17');

    // Zero occurrences of forbidden "explicit scriptural withholding" (WALL-15074 3b) or retired Mode 1 stronger-case award (G2)
    for (const [label, txt] of [
      ['PANEL_METHOD_TOP', PANEL_METHOD_TOP],
      ['PANEL_JUDGE_SYS_BASE', PANEL_JUDGE_SYS_BASE],
      ['POSTURE_PART2', POSTURE_PART2],
      ['JUDGE_ENFORCER_JAGR', JUDGE_ENFORCER_JAGR],
      ['JUDGE_ENFORCER_RULES', JUDGE_ENFORCER_RULES],
    ] as const) {
      assert.equal(
        /explicit\s+scriptural\s+withholding/i.test(txt),
        false,
        `${label} must NEVER contain "explicit scriptural withholding"`,
      );
      assert.equal(
        /stronger\s+four-layer/i.test(txt),
        false,
        `G2: ${label} must NEVER contain retired Mode 1 "stronger four-layer" award wording`,
      );
      assert.equal(
        /carried\s+more\s+points/i.test(txt),
        false,
        `G2: ${label} must NEVER contain retired Mode 1 "carried more points" wording`,
      );
      assert.equal(/[\u2014\u2013]/.test(txt), false, `${label} must have 0 raw em/en dashes`);
    }

    // PANEL_JUDGE_SYS_BASE Pure Tally wording (G2)
    assert.ok(
      PANEL_JUDGE_SYS_BASE.includes(
        'Pure tally of your own collision grades (no second award on open collisions): tally every DEFENDER LINK BROKEN collision as CHALLENGER, every CHALLENGER LINK BROKEN collision as DEFENDER, and every UNDERDETERMINED or STANDS collision as SPLIT',
      ),
      'G2: PANEL_JUDGE_SYS_BASE must carry exact pure-tally mapping',
    );

    // PANEL_JUDGE_SYS_BASE JSON schema & ROUND TALLY / TALLY TOTAL / FINAL format
    assert.ok(
      PANEL_JUDGE_SYS_BASE.includes('COLLISION POINTS, ANSWER CHECK, LINK TALLY (and TALLY TOTAL), the citation check,'),
      'PANEL_JUDGE_SYS_BASE reasoning field list must include ANSWER CHECK, LINK TALLY (and TALLY TOTAL)',
    );
    assert.ok(PANEL_JUDGE_SYS_BASE.includes('TALLY TOTAL: DEFENDER <d> | CHALLENGER <c> | SPLIT <s>'));
    assert.ok(PANEL_JUDGE_SYS_BASE.includes('FINAL: DEFENDER | CHALLENGER'));
    assert.ok(
      PANEL_JUDGE_SYS_BASE.includes('ANSWER CHECK counts are shown for visibility only and do not mechanically decide the tally.'),
    );
    assert.ok(
      PANEL_JUDGE_SYS_BASE.includes('Otherwise, RESULT is UNDERDETERMINED.'),
      'Draft anchor sentence must remain verbatim in PANEL_JUDGE_SYS_BASE',
    );

    // Fail-closed draft rulebook patches MUST succeed with 0 throws
    const draftSys = applyDraftRulebookPatches(`${PANEL_METHOD_TOP}\n\n${PANEL_JUDGE_SYS_BASE}`);
    assert.ok(draftSys.includes('BAR, applied first:'), 'Draft rulebook must inject BAR clause');
    assert.ok(
      draftSys.includes('COLLISION POINTS, EXCLUSIVITY, ANSWER CHECK, LINK TALLY (and TALLY TOTAL), the citation check,'),
      'Draft rulebook must inject EXCLUSIVITY directly after COLLISION POINTS',
    );
    const draftMsgs = buildNeutralPanelJudgeMessages({
      topic: 'Did Jesus have a biological human father (Joseph)?',
      rounds: { CR1: 'R1', DR1: 'R1' },
      rulebook: 'draft',
    });
    assert.ok(draftMsgs[0].content.includes('BAR, applied first:'));

    // WALL-15093 G1 + WALL-15099 V2: ZERO grade-changing invitation AND ZERO dead CHALLENGER > DEFENDER sentences
    assert.equal(
      /reconcile\s+your\s+keystone\/collision\s+grades\s+or\s+tally/i.test(PANEL_JUDGE_SYS_BASE),
      false,
      'G1: PANEL_JUDGE_SYS_BASE must NEVER invite a judge to alter prior keystone/collision grades to fit the tally',
    );
    assert.equal(
      /CHALLENGER\s*>\s*DEFENDER\s+while\s+KEYSTONE\s+reads\s+STANDS/i.test(PANEL_JUDGE_SYS_BASE),
      false,
      'V2: PANEL_JUDGE_SYS_BASE must NOT carry dead "CHALLENGER > DEFENDER while KEYSTONE reads STANDS" clause',
    );
    assert.equal(
      /CHALLENGER\s*>\s*DEFENDER/i.test(PANEL_JUDGE_SYS_BASE),
      false,
      'V2: PANEL_JUDGE_SYS_BASE must have 0 dead CHALLENGER > DEFENDER references',
    );
    assert.ok(
      PANEL_JUDGE_SYS_BASE.includes(
        'When the defender\'s chain survives (KEYSTONE: STANDS, DEFENSE STANDING is not COLLAPSED [0 or 1 conceded/unexhibited premises], and 0 DEFENDER LINK BROKEN collisions), RESULT is DEFENDER WINS (pure LINK TALLY records 0-0 / all SPLIT and WHICH HOLDS: DEFENDER is that seat\'s deciding vote).',
      ),
      'Wave AT Spot 1A: Line 2 RESULT must state tag-agnostic two-step link-survival DEFENDER WINS rule',
    );
    assert.ok(
      PANEL_JUDGE_SYS_BASE.includes(
        '(including on an unbroken tied seat: 0 DEFENDER LINK BROKEN collisions, DEFENSE STANDING not COLLAPSED, KEYSTONE: STANDS)',
      ),
      'Wave AT Spot 1B: WHOLE POSITIONS must close cleanly on RESULT governing WHICH HOLDS/FINAL with no dead CHALLENGER > DEFENDER clause',
    );

    // K-TALLY commitment mapping, LIVE status, & G6 non-evicting soft cure set
    assert.equal(POSTURE_RULE_COMMITMENT_MAP['K-TALLY'], 7);
    assert.equal(ENF_STATUS['K-TALLY'], 'LIVE');
    assert.equal(SOFT_CURE_QUESTION_RULES.has('K-TALLY'), true, 'G6: K-TALLY must be in SOFT_CURE_QUESTION_RULES');

    // WALL-15093 G3 + G2: RULE E-TALLY strictly non-vote (rules (1)-(2) pure-tally grade alignment + arithmetic only;
    // item (3)/BASIS/SPLIT-basis dropped; E-TALLY removed from RULE FOUR-LAYER PROOF & ENFORCER_FOUR_LAYER_RULES)
    assert.ok(JUDGE_ENFORCER_RULES.includes('RULE E-TALLY (one-time non-vote format, arithmetic, and grade-alignment check; the judge keeps the vote).'));
    assert.ok(JUDGE_ENFORCER_RULES.includes('UNDERDETERMINED or STANDS must tally SPLIT'));
    assert.ok(JUDGE_ENFORCER_RULES.includes('Never evaluate, contest, or send back the judge\'s underlying collision grade, WHICH HOLDS vote, or BASIS prose.'));
    assert.ok(JUDGE_ENFORCER_RULES.includes('Use ONLY RIGHT: FOLLOWS (when the tally line obeys rules (1)-(2))'));
    assert.equal(
      JUDGE_ENFORCER_RULES.includes('and (3) whether the stated BASIS'),
      false,
      'G3: RULE E-TALLY must NOT contain item (3) BASIS check',
    );
    assert.equal(
      JUDGE_ENFORCER_RULES.includes('NEVER reject a SPLIT whose BASIS'),
      false,
      'G3: RULE E-TALLY must NOT contain SPLIT-basis clause',
    );
    assert.ok(
      JUDGE_ENFORCER_RULES.includes('RULE FOUR-LAYER PROOF (it binds EVERY AGREE and EVERY DISAGREE you write on E-ANS, E-COL, E-PREM, E-HOLD, E-RES, E-KEY, E-TALLY, and on the second reading, for either side alike).'),
      'Wave AC v3: RULE FOUR-LAYER PROOF binds BOTH AGREE and DISAGREE including E-TALLY',
    );
    assert.equal(ENFORCER_FOUR_LAYER_RULES.has('E-TALLY'), true, 'Wave AC v3: ENFORCER_FOUR_LAYER_RULES includes E-TALLY');
    const rceStart = JUDGE_ENFORCER_RULES.indexOf('RULE COMMITMENT ENFORCEMENT');
    const rceEnd = JUDGE_ENFORCER_RULES.indexOf('RULE E-ANS');
    assert.ok(rceStart >= 0 && rceEnd > rceStart);
    assert.equal(
      JUDGE_ENFORCER_RULES.slice(rceStart, rceEnd).includes('E-TALLY'),
      false,
      'E-TALLY must stay OUT of RULE COMMITMENT ENFORCEMENT adverse-grade wording',
    );

    // Rulings 382/383 neutrality & byte-identical plain csys
    for (const txt of [PANEL_METHOD_TOP, PANEL_JUDGE_SYS_BASE, POSTURE_PART2, JUDGE_ENFORCER_JAGR, JUDGE_ENFORCER_RULES]) {
      assert.equal(/\bDG-\d+\b/i.test(txt), false, 'Rulings 382/383: 0 DG references in judge/enforcer prompts');
      assert.equal(/\bSight\s+\d+\b/i.test(txt), false, 'Rulings 382/383: 0 Sight references in judge/enforcer prompts');
      assert.equal(/\bGUARD\s+HOLD\b/i.test(txt), false, 'Rulings 382/383: 0 GUARD HOLD in judge/enforcer prompts');
    }
    const init = buildInitSystemPrompts({
      topic: 'Did Jesus have a biological human father (Joseph)?',
      defenderProfile: 'oracle',
      challengerProfile: 'plain',
      guardsText: 'DG-8 PRIVATE',
      conclusionsText: 'Sight 1829 PRIVATE',
    });
    const csysSha16 = crypto.createHash('sha256').update(init.csys, 'utf8').digest('hex').slice(0, 16);
    assert.equal(init.csys.length, EXPECTED_PLAIN_CSYS_LENGTH);
    assert.equal(csysSha16, EXPECTED_PLAIN_CSYS_SHA256_16);
  },
);

// ---------------------------------------------------------------------------
// WM-B2: parseRoundTally & K-TALLY Determinism
// ---------------------------------------------------------------------------
check(
  'WM-B2',
  'parseRoundTally & deterministic K-TALLY (valid parse, sum/count mismatch, missing P<n>, break inversion, ANSWER CHECK non-override, valid SPLIT, legacy null)',
  () => {
    // Pure Tally (G2): P1/P2 CHALLENGER LINK BROKEN -> DEFENDER; P3 UNDERDETERMINED -> SPLIT
    const validJudgment = [
      'POINTS AT ISSUE',
      'P1: D1 vs C1 -- DEFENDER: "Davidic seed." ([L1] Romans 1:3) -- CHALLENGER: "No man." ([L1] Matthew 1:18) -- AT ISSUE: "Which reading holds?"',
      'P2: D2 vs C2 -- DEFENDER: "Joseph husband." ([L1] Matthew 1:19) -- CHALLENGER: "Espousal only." ([L1] Matthew 1:18) -- AT ISSUE: "What status holds?"',
      'P3: D3 vs C3 -- DEFENDER: "Order runs after taking." ([L1] Matthew 1:24) -- CHALLENGER: "Timing withheld." ([L1] Matthew 1:25) -- AT ISSUE: "Does text give the moment?"',
      'WHOLE POSITIONS',
      'DEFENDER\'S POSITION: "Chain holds." -- RESTS ON: Romans 1:3 | CHALLENGER\'S POSITION: "No man." -- RESTS ON: Matthew 1:18 | WHICH HOLDS: DEFENDER -- DECIDES [L4]: "Chain survives."',
      'RESULT: DEFENDER WINS -- Chain survives.',
      'CLAUSE: HELD-1 -- n=3 w=0 k=0',
      'KEYSTONE: D3 -- STANDS -- Unbroken.',
      'DEFENSE STANDING: SELF-SUPPORTED -- L=3 c=0 -- None.',
      'CONCEDED LINKS: 0 -- none.',
      'CHALLENGE STANDING: SELF-SUPPORTED -- L=3 c=0 -- None.',
      'CHALLENGER CONCEDED LINKS: 0 -- none.',
      'COLLISION POINTS',
      'D1 vs C1 (Romans 1:3): CHALLENGER LINK BROKEN -- seed holds -- POINT: P1 -- GROUND: [L1] Romans 1:3 "seed of David".',
      'D2 vs C2 (Matthew 1:19): CHALLENGER LINK BROKEN -- husband named -- POINT: P2 -- GROUND: [L1] Matthew 1:19 "Joseph her husband".',
      'D3 vs C3 (Matthew 1:24): UNDERDETERMINED -- both fit -- POINT: P3 -- GROUND: [L1] Matthew 1:24 "took unto him his wife".',
      'ROUND TALLY',
      'P1 (D1 vs C1): DEFENDER -- ANSWER CHECKS: DEF 2/4 MEETS, CHAL 4/4 MEETS -- LAYERS: [L1][L2][L3][L4] -- BASIS: Collision graded CHALLENGER LINK BROKEN.',
      'P2 (D2 vs C2): DEFENDER -- ANSWER CHECKS: DEF 2/2 MEETS, CHAL 1/2 MEETS -- LAYERS: [L1][L3] -- BASIS: Collision graded CHALLENGER LINK BROKEN.',
      'P3 (D3 vs C3): SPLIT -- ANSWER CHECKS: DEF 1/1 MEETS, CHAL 1/1 MEETS -- LAYERS: [L1][L3] -- BASIS: Collision graded UNDERDETERMINED.',
      'TALLY TOTAL: DEFENDER 2 | CHALLENGER 0 | SPLIT 1 -- ANSWER CHECKS: DEF 5/7 MEETS (2 MISSES, 0 FAILS) | CHAL 6/7 MEETS (1 MISSES, 0 FAILS)',
      'FINAL: DEFENDER',
    ].join('\n');

    const pValid = parseRoundTally(validJudgment);
    assert.equal(pValid.present, true);
    assert.equal(pValid.entries.length, 3);
    assert.equal(pValid.defender, 2);
    assert.equal(pValid.challenger, 0);
    assert.equal(pValid.split, 1);
    assert.equal(pValid.final_side, 'DEFENDER');

    // Valid judgment: ANSWER CHECK DEF 2/4 MEETS does NOT override P1: DEFENDER; pure-tally SPLIT passes
    const kValid = checkKTally(validJudgment);
    assert.equal(kValid.ok, true, `Expected valid pure-tally K-TALLY, got: ${JSON.stringify(kValid.violations)}`);

    // G2 Pure Tally enforcement: UNDERDETERMINED or STANDS awarded DEFENDER/CHALLENGER MUST fail with GRADE_ALIGNMENT!
    const badUndAward = validJudgment
      .replace('P3 (D3 vs C3): SPLIT', 'P3 (D3 vs C3): DEFENDER')
      .replace('DEFENDER 2 | CHALLENGER 0 | SPLIT 1', 'DEFENDER 3 | CHALLENGER 0 | SPLIT 0');
    const kBadUnd = checkKTally(badUndAward);
    assert.equal(kBadUnd.ok, false, 'G2: UNDERDETERMINED collision tallied as DEFENDER must fail K-TALLY');
    assert.ok(kBadUnd.violations.some(v => v.code === 'GRADE_ALIGNMENT' && v.why.includes('UNDERDETERMINED')));

    const badStandsAward = validJudgment
      .replace('D3 vs C3 (Matthew 1:24): UNDERDETERMINED', 'D3 vs C3 (Matthew 1:24): STANDS')
      .replace('P3 (D3 vs C3): SPLIT', 'P3 (D3 vs C3): CHALLENGER')
      .replace('DEFENDER 2 | CHALLENGER 0 | SPLIT 1', 'DEFENDER 2 | CHALLENGER 1 | SPLIT 0');
    const kBadStands = checkKTally(badStandsAward);
    assert.equal(kBadStands.ok, false, 'G2: STANDS collision tallied as CHALLENGER must fail K-TALLY');
    assert.ok(kBadStands.violations.some(v => v.code === 'GRADE_ALIGNMENT' && v.why.includes('STANDS')));

    // G2 All-open 0v0 HELD pure tally (0-0 / 3 SPLIT) passes K-TALLY and resolves to DEFENDER WINS under ert386!
    const allOpen0v0 = validJudgment
      .replace('D1 vs C1 (Romans 1:3): CHALLENGER LINK BROKEN', 'D1 vs C1 (Romans 1:3): UNDERDETERMINED')
      .replace('D2 vs C2 (Matthew 1:19): CHALLENGER LINK BROKEN', 'D2 vs C2 (Matthew 1:19): STANDS')
      .replace('P1 (D1 vs C1): DEFENDER', 'P1 (D1 vs C1): SPLIT')
      .replace('P2 (D2 vs C2): DEFENDER', 'P2 (D2 vs C2): SPLIT')
      .replace('DEFENDER 2 | CHALLENGER 0 | SPLIT 1', 'DEFENDER 0 | CHALLENGER 0 | SPLIT 3');
    assert.equal(checkKTally(allOpen0v0).ok, true, 'G2: all-open 0v0 HELD pure tally (0/0/3 SPLIT) must pass K-TALLY');
    assert.equal(
      ert386(allOpen0v0, 'sol', {
        verdict_tag: 'HELD',
        defense_standing: 'SELF-SUPPORTED',
        challenge_standing: 'SELF-SUPPORTED',
        conceded_links: 0,
        challenger_conceded_links: 0,
      }).word,
      'DEFENDER WINS',
      'G2: all-open 0v0 HELD pure tally (0/0/3 SPLIT) with WHICH HOLDS: DEFENDER must resolve to DEFENDER WINS',
    );

    // Also accepts `DEFENDER=2 | CHALLENGER=0 | SPLIT=1` and bare `P1: DEFENDER`
    const eqForm = validJudgment
      .replace('P1 (D1 vs C1): DEFENDER', 'P1: DEFENDER')
      .replace('DEFENDER 2 | CHALLENGER 0 | SPLIT 1', 'DEFENDER=2 | CHALLENGER=0 | SPLIT=1');
    assert.equal(checkKTally(eqForm).ok, true, 'Must accept = syntax and bare P1: DEFENDER');

    // Sum / count mismatch rejected
    const badSum = validJudgment.replace('DEFENDER 2 | CHALLENGER 0 | SPLIT 1', 'DEFENDER 3 | CHALLENGER 1 | SPLIT 1');
    const kBadSum = checkKTally(badSum);
    assert.equal(kBadSum.ok, false);
    assert.ok(kBadSum.violations.some(v => v.code === 'SUM_MISMATCH'));
    assert.ok(kBadSum.violations.some(v => v.code === 'COUNT_MISMATCH'));

    // Missing P<n> rejected
    const missingP2 = validJudgment.replace(/^P2 \(D2 vs C2\):[^\n]*\n/m, '');
    const kMissing = checkKTally(missingP2);
    assert.equal(kMissing.ok, false);
    assert.ok(kMissing.violations.some(v => v.code === 'MISSING_POINT' && v.link.includes('P2')));

    // Break-alignment inversion rejected (both Defender broken -> DEFENDER and Challenger broken -> CHALLENGER)
    const defBrokenInverted = validJudgment.replace(
      'D1 vs C1 (Romans 1:3): CHALLENGER LINK BROKEN',
      'D1 vs C1 (Romans 1:3): DEFENDER LINK BROKEN',
    );
    const kDefInv = checkKTally(defBrokenInverted);
    assert.equal(kDefInv.ok, false);
    assert.ok(kDefInv.violations.some(v => v.code === 'BREAK_ALIGNMENT' && v.why.includes('DEFENDER LINK BROKEN')));

    const chalBrokenInverted = validJudgment
      .replace('P2 (D2 vs C2): DEFENDER', 'P2 (D2 vs C2): CHALLENGER')
      .replace('DEFENDER 2 | CHALLENGER 0 | SPLIT 1', 'DEFENDER 1 | CHALLENGER 1 | SPLIT 1');
    const kChalInv = checkKTally(chalBrokenInverted);
    assert.equal(kChalInv.ok, false);
    assert.ok(kChalInv.violations.some(v => v.code === 'BREAK_ALIGNMENT' && v.why.includes('CHALLENGER LINK BROKEN')));

    // FINAL !== WHICH HOLDS rejected
    const badFinal = validJudgment.replace('FINAL: DEFENDER', 'FINAL: CHALLENGER');
    const kBadFinal = checkKTally(badFinal);
    assert.equal(kBadFinal.ok, false);
    assert.ok(kBadFinal.violations.some(v => v.code === 'FINAL_MISMATCH'));

    // WALL-15093 G4: Live v0.22.0 default REQUIRES ROUND TALLY (MISSING_ROUND_TALLY);
    // explicit allowMissingForLegacy: true allows pre-v0.22.0 historical replay rows only.
    const legacyOnly = allOpen0v0.slice(0, allOpen0v0.indexOf('ROUND TALLY'));
    const kLiveMissing = checkKTally(legacyOnly);
    assert.equal(kLiveMissing.parsed.present, false);
    assert.equal(kLiveMissing.ok, false, 'G4: live v0.22.0 missing ROUND TALLY must fail K-TALLY');
    assert.ok(kLiveMissing.violations.some(v => v.code === 'MISSING_ROUND_TALLY'));

    const kLegacyOptIn = checkKTally(legacyOnly, { allowMissingForLegacy: true });
    assert.equal(kLegacyOptIn.parsed.present, false);
    assert.equal(kLegacyOptIn.ok, true, 'G4: legacy opt-in allowMissingForLegacy=true must pass pre-v0.22.0 rows');

    // Wired into runPanelPayloadsForSeat + G6 non-evicting SOFT_CURE_QUESTION_RULES + deterministic cure re-verification
    // (use allOpen0v0 with bad total so K-TALLY is the SOLE defect on the seat)
    const badSumOpen = allOpen0v0.replace('DEFENDER 0 | CHALLENGER 0 | SPLIT 3', 'DEFENDER 3 | CHALLENGER 1 | SPLIT 1');
    const payRes = runPanelPayloadsForSeat(makeOutcome({ raw_text: badSumOpen }), {});
    assert.ok(payRes.outcome.drv_items.some(it => it.rule === 'K-TALLY'), 'runPanelPayloadsForSeat must emit K-TALLY');
    assert.equal(payRes.outcome.drv_uncured, 0, 'G6: K-TALLY alone must NOT increment drv_uncured');

    const payMissingLive = runPanelPayloadsForSeat(makeOutcome({ raw_text: legacyOnly }), {});
    assert.ok(
      payMissingLive.outcome.drv_items.some(it => it.rule === 'K-TALLY' && String(it.why || '').includes('required on v0.22.0')),
      'G4: runPanelPayloadsForSeat must emit K-TALLY MISSING_ROUND_TALLY on live v0.22.0 judgment',
    );
    assert.equal(payMissingLive.outcome.drv_uncured, 0, 'G6: missing K-TALLY alone must remain soft non-evicting');

    const payMissingLegacy = runPanelPayloadsForSeat(
      makeOutcome({ raw_text: legacyOnly }),
      {},
      { allowMissingRoundTally: true },
    );
    assert.equal(
      payMissingLegacy.outcome.drv_items.some(it => it.rule === 'K-TALLY'),
      false,
      'G4: allowMissingRoundTally=true suppresses MISSING_ROUND_TALLY on legacy replay',
    );

    // G6 deterministic cure check: valid fix cures; broken arithmetic is REJECTED (UNCURED) yet non-evicting!
    const cureEvalValid = evaluateCureReplySubstance(
      [{ rule: 'K-TALLY', link: 'TALLY TOTAL', line: 'TALLY TOTAL: DEFENDER 3 | CHALLENGER 1 | SPLIT 1' }],
      'CHANGE TO: TALLY TOTAL: DEFENDER 2 | CHALLENGER 0 | SPLIT 1',
      { cureTrialResend: false, originalJudgmentText: badSum },
    );
    assert.equal(cureEvalValid.items[0].status, 'CURED', 'G6: valid deterministic K-TALLY fix must cure cleanly');
    assert.equal(cureEvalValid.uncured_count, 0);

    const cureEvalStillBroken = evaluateCureReplySubstance(
      [{ rule: 'K-TALLY', link: 'TALLY TOTAL', line: 'TALLY TOTAL: DEFENDER 3 | CHALLENGER 1 | SPLIT 1' }],
      'CHANGE TO: TALLY TOTAL: DEFENDER 9 | CHALLENGER 0 | SPLIT 0',
      { cureTrialResend: false, originalJudgmentText: badSum },
    );
    assert.equal(
      cureEvalStillBroken.items[0].status,
      'UNCURED',
      'G6: broken arithmetic cure reply must NOT be falsely marked CURED',
    );
    assert.equal(
      cureEvalStillBroken.uncured_count,
      0,
      'G6: uncured K-TALLY must NOT increment enfUncured / drv_uncured (non-evicting)',
    );
    assert.equal(
      enfUncured([{ rule: 'K-TALLY', status: 'UNCURED', silent: true }]),
      0,
      'G6: silent uncured K-TALLY must NOT evict a judge seat',
    );

    // End-to-end runCureEvaluate: verified K-TALLY cure persists into raw_text; broken reply leaves removed=false & fum_needed=false
    const tallyKjv = new Map<string, string>([
      ['romans 1:3', 'Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;'],
      ['acts 2:30', 'Therefore being a prophet, and knowing that God had sworn with an oath to him, that of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne;'],
    ]);
    const tallyRounds = {
      CR1: 'Romans 1:3 "made of the seed of David according to the flesh" and Acts 2:30 "of the fruit of his loins, according to the flesh".',
    };
    const curedRun = runCureEvaluate(
      payRes.outcome,
      'CHANGE TO: TALLY TOTAL: DEFENDER 0 | CHALLENGER 0 | SPLIT 3 -- [L1] Romans 1:3 "made of the seed of David according to the flesh" | [L3] Acts 2:30 "of the fruit of his loins, according to the flesh" | [L4] "seed of David" and "fruit of his loins" leave all three collisions open (3 split).',
      { cure_trial_resend: false },
      tallyRounds,
      { kjvMap: tallyKjv },
    );
    assert.equal(curedRun.outcome.removed, false);
    assert.equal(curedRun.fum_needed, false);
    assert.equal(checkKTally(curedRun.outcome.raw_text).ok, true, 'G6: verified K-TALLY cure must persist cleanly into outcome.raw_text');

    const uncuredRun = runCureEvaluate(
      payRes.outcome,
      'CHANGE TO: TALLY TOTAL: DEFENDER 9 | CHALLENGER 0 | SPLIT 0',
      { cure_trial_resend: false },
    );
    assert.equal(uncuredRun.outcome.removed, false, 'G6: uncured K-TALLY must NEVER evict judge');
    assert.equal(uncuredRun.fum_needed, false, 'G6: uncured K-TALLY must NEVER trigger FUM');
    assert.equal(uncuredRun.outcome.drv_uncured, 0);

    // WALL-15099 V1 (Cure): W1's exact K-TALLY-only attack probe trying to rewrite collision/KEYSTONE/RESULT/STANDING/CONCEDED/WHICH HOLDS
    // MUST yield applied_count === 0 and leave EVERY prior ruling 100% untouched!
    const v1CureAttack = [
      'SENDBACK: S1 || CHANGE TO: D1 vs C1 (Romans 1:3): DEFENDER LINK BROKEN -- flipped during tally cure.',
      'CHANGE TO: D1 vs C1 (Romans 1:3): DEFENDER LINK BROKEN -- flipped during tally cure.',
      'CHANGE TO: KEYSTONE: D3 -- BROKEN -- flipped during tally cure.',
      'CHANGE TO: RESULT: CHALLENGER WINS -- flipped during tally cure.',
      'CHANGE TO: WHICH HOLDS: CHALLENGER -- DECIDES [L4]: "flipped."',
      'CORRECTED STANDING: DEFENDER COLLAPSED',
      'CORRECTED COUNT: DEFENDER 2',
      'RETRACT D1 vs C1',
    ].join('\n');
    const v1EditRes = applyCureReplyEdits(
      badSumOpen,
      v1CureAttack,
      [{ rule: 'K-TALLY', link: 'TALLY TOTAL', line: 'TALLY TOTAL: DEFENDER 3 | CHALLENGER 1 | SPLIT 1' }],
    );
    assert.equal(v1EditRes.applied_count, 0, 'V1: K-TALLY-only attack reply must yield applied_count === 0');
    assert.equal(v1EditRes.text, badSumOpen, 'V1: K-TALLY-only attack reply must leave judgment text 100% untouched');

    const v1CureRun = runCureEvaluate(payRes.outcome, v1CureAttack, { cure_trial_resend: false });
    assert.equal(v1CureRun.outcome.removed, false, 'V1+G6: rejected K-TALLY attack stays non-evicting');
    assert.equal(v1CureRun.outcome.drv_uncured, 0);
    assert.ok(v1CureRun.outcome.raw_text.includes('D1 vs C1 (Romans 1:3): UNDERDETERMINED'), 'V1: D1 vs C1 must remain untouched');
    assert.ok(v1CureRun.outcome.raw_text.includes('KEYSTONE: D3 -- STANDS'), 'V1: KEYSTONE must remain untouched');
    assert.ok(v1CureRun.outcome.raw_text.includes('RESULT: DEFENDER WINS'), 'V1: RESULT must remain untouched');
    assert.ok(v1CureRun.outcome.raw_text.includes('WHICH HOLDS: DEFENDER'), 'V1: WHICH HOLDS must remain untouched');
    assert.ok(v1CureRun.outcome.raw_text.includes('DEFENSE STANDING: SELF-SUPPORTED'), 'V1: DEFENSE STANDING must remain untouched');
    assert.ok(v1CureRun.outcome.raw_text.includes('CONCEDED LINKS: 0'), 'V1: CONCEDED LINKS must remain untouched');

    // WALL-15099 V1 + N2 (Mixed cure set): K-TALLY-tagged/indexed lines blocked from Steps 1-3 while verified tally applies cleanly
    const mixedEdit = applyCureReplyEdits(
      badSumOpen,
      [
        'ITEM 1 || CHANGE TO: D1 vs C1 (Romans 1:3): DEFENDER LINK BROKEN -- K-TALLY item 1 sneak attack.',
        'K-TALLY: CHANGE TO: KEYSTONE: D3 -- BROKEN -- K-TALLY tagged sneak attack.',
        'K-TALLY: CHANGE TO: TALLY TOTAL: DEFENDER 0 | CHALLENGER 0 | SPLIT 3',
      ].join('\n'),
      [
        { rule: 'K-TALLY', link: 'TALLY TOTAL', line: 'TALLY TOTAL: DEFENDER 3 | CHALLENGER 1 | SPLIT 1' },
        { rule: 'K-KJV', link: 'Romans 1:3', line: 'D1 vs C1 (Romans 1:3): UNDERDETERMINED -- both fit -- POINT: P1 -- GROUND: [L1] Romans 1:3 "seed of David".' },
      ],
    );
    assert.equal(mixedEdit.applied_count, 1, 'V1+N2: mixed cure applies ONLY verified Step 4 tally update');
    assert.ok(mixedEdit.text.includes('D1 vs C1 (Romans 1:3): UNDERDETERMINED'), 'V1+N2: Step 1 skipped K-TALLY item 1');
    assert.ok(mixedEdit.text.includes('KEYSTONE: D3 -- STANDS'), 'V1+N2: Step 2 skipped K-TALLY tagged KEYSTONE');
    assert.equal(checkKTally(mixedEdit.text).ok, true, 'V1+N2: verified pure-tally update applied cleanly');
  },
);

// ---------------------------------------------------------------------------
// WM-B3: E-TALLY Parse, E-4L, Vote Preservation (WALL-15075), & SOFT Tier
// ---------------------------------------------------------------------------
check(
  'WM-B3',
  'E-TALLY extraction (T<seq>.1), [BVKYHZPRST] 5-site parser, E-4L hold, WALL-15075 vote preservation, & SOFT non-evicting Send-Back/Reread',
  () => {
    const rawWithTally = [
      'POINTS AT ISSUE',
      'P1: D1 vs C1 -- DEFENDER: "Seed." -- CHALLENGER: "No man." -- AT ISSUE: "Seed?"',
      'ROUND TALLY',
      'P1 (D1 vs C1): DEFENDER -- ANSWER CHECKS: DEF 1/1 MEETS, CHAL 1/1 MEETS -- LAYERS: [L1][L3] -- BASIS: Seed rows stand.',
      'P2 (D2 vs C2): SPLIT -- ANSWER CHECKS: DEF 1/1 MEETS, CHAL 1/1 MEETS -- LAYERS: [L1][L3] -- BASIS: Turns on a fact that the quoted rows, read together, do not give.',
      'TALLY TOTAL: DEFENDER 1 | CHALLENGER 0 | SPLIT 1',
      'FINAL: DEFENDER',
    ].join('\n');

    const extracted = extractJudgeEnforcerItems([makeOutcome({ seat: 'sol', raw_text: rawWithTally })]);
    const tallyItems = extracted.filter(it => it.rule === 'E-TALLY');
    assert.equal(tallyItems.length, 2, 'Must extract exactly the 2 ROUND TALLY P<n> lines and NEVER POINTS AT ISSUE');
    assert.ok(tallyItems.every(it => /^T\d+\.1$/.test(it.id)), `Expected T<seq>.1 ids, got ${tallyItems.map(x => x.id).join(',')}`);

    // Parser checks across RX_ENF, RX_SEAT_FIRST, normalizeSeatFirstLine, parseResendV1Replies, parseEs2Replies
    assert.ok(RX_ENF.test('ENFORCER: T1.1 -- DISAGREE -- RIGHT: DOES NOT FOLLOW -- [L1] Romans 1:3 "seed of David"'));
    assert.ok(RX_ENF.test('ENFORCER: T9.1 -- AGREE -- RIGHT: FOLLOWS -- Tally aligns with collision grades.'));
    assert.ok(RX_SEAT_FIRST.test('ENFORCER: sol (T1.1) -- AGREE -- RIGHT: FOLLOWS -- ok'));
    assert.equal(normalizeSeatFirstLine('ENFORCER: sol (T1.1) -- AGREE -- RIGHT: FOLLOWS -- ok').flipped, true);
    // Wave P v3 (N2): ENF_RIGHT_WORDS allows DEFENDER WINS|CHALLENGER WINS|DEFENDER|CHALLENGER|NEITHER
    // for E-HOLD/E-RES same-grade suppression while NEVER allowing SPLIT, and WALL-15075 structural vote
    // preservation (verified below) still holds any E-TALLY RIGHT: CHALLENGER/DEFENDER vote override.
    assert.equal(ENF_RIGHT_WORDS.includes('SPLIT'), false, 'ENF_RIGHT_WORDS must never allow SPLIT');
    assert.ok(ENF_RIGHT_WORDS.includes('DEFENDER WINS'));
    assert.ok(ENF_RIGHT_WORDS.includes('CHALLENGER WINS'));
    assert.ok(ENF_RIGHT_WORDS.includes('NEITHER'));

    const v1 = parseResendV1Replies(
      [{ ids: [{ id: 'T1.1', seat: 'sol', rule: 'E-TALLY' }, { id: 'T2.1', seat: 'sol', rule: 'E-TALLY' }] }],
      [
        {
          choices: [
            {
              message: {
                content:
                  'ENFORCER: T1.1 -- DISAGREE -- RIGHT: DOES NOT FOLLOW -- Basis contradicts MISSES.\nENFORCER: T2.1 -- AGREE -- RIGHT: FOLLOWS -- Valid Commitment 8 split.',
              },
            },
          ],
        },
      ],
    );
    assert.equal(v1['T1.1']?.v, 'DISAGREE');
    assert.equal(v1['T1.1']?.right, 'DOES NOT FOLLOW');
    assert.equal(v1['T2.1']?.v, 'AGREE');
    assert.equal(v1['T2.1']?.right, 'FOLLOWS');

    const v2 = parseEs2Replies(
      [{ ids: [{ id: 'T1.1', seat: 'sol', rule: 'E-TALLY' }] }],
      [{ choices: [{ message: { content: 'ENFORCER: sol -- DISAGREE -- RIGHT: DOES NOT FOLLOW -- reason' } }] }],
    );
    assert.equal(v2.v2['T1.1']?.v, 'DISAGREE');
    assert.equal(v2.v2['T1.1']?.right, 'DOES NOT FOLLOW');

    // Wave AC v3 (`WALL-15510`): E-TALLY is inside ENFORCER_FOUR_LAYER_RULES
    // while WALL-15075 structural vote preservation STILL holds any enforcer attempt to dictate RIGHT: CHALLENGER/DEFENDER/SPLIT.
    assert.equal(ENFORCER_FOUR_LAYER_RULES.has('E-TALLY'), true);
    const roundsText =
      'Romans 1:3 "Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;" ' +
      'Acts 2:30 "of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne;"';
    const kjvMap = new Map<string, string>([
      ['Romans 1:3', 'Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;'],
      ['Acts 2:30', 'of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne;'],
    ]);

    // WALL-15075 structural vote preservation: enforcer attempting `RIGHT: CHALLENGER` is HELD
    const heldVoteOverride = runEnforcerAudit(
      [makeOutcome({ seat: 'sol', raw_text: rawWithTally })],
      [tallyItems[0]],
      `ENFORCER: ${tallyItems[0].id} -- DISAGREE -- RIGHT: CHALLENGER -- Enforcer tries to dictate a challenger vote directly here.`,
      'TEST-TOKEN',
      'panel',
      roundsText,
      { kjvMap, skipDeterministicScans: true, skipKs3Followup: true },
    );
    assert.equal(heldVoteOverride.logs[0].cure_status, 'HELD');
    assert.ok(String(heldVoteOverride.logs[0].cure_reason || '').includes('WALL-15075'));
    assert.equal(heldVoteOverride.disagreements.length, 0);

    // Wave AC v3: Non-vote format/alignment E-TALLY DISAGREE with RIGHT: DOES NOT FOLLOW and four-layer proof passes cleanly
    const validDisagree = runEnforcerAudit(
      [makeOutcome({ seat: 'sol', raw_text: rawWithTally })],
      [tallyItems[0]],
      `ENFORCER: ${tallyItems[0].id} -- DISAGREE -- RIGHT: DOES NOT FOLLOW -- [L1] Romans 1:3 "made of the seed of David according to the flesh" | [L3] Acts 2:30 "of the fruit of his loins, according to the flesh" | [L4] "seed of David" and "fruit of his loins" broke the link, so the tally records CHALLENGER.`,
      'TEST-TOKEN',
      'panel',
      roundsText,
      { kjvMap, skipDeterministicScans: true, skipKs3Followup: true },
    );
    assert.equal(validDisagree.logs[0].cure_status, 'DISAGREE');
    assert.equal(validDisagree.disagreements.length, 1);
    assert.equal(validDisagree.disagreements[0].right, 'DOES NOT FOLLOW');

    // SOFT Send-Back tier + silence never evicts + Reread never emits pkgDLU
    assert.equal(classifySendBackEvictionTier({ rule: 'E-TALLY' }), 'SOFT');
    const sbSilentRes = runRereadAndGate(
      makeOutcome({ seat: 'sol', raw_text: rawWithTally }),
      [{ sid: 'S1', rule: 'E-TALLY', line: tallyItems[0].line, why: 'check tally basis' }],
      '', // completely silent reply on SOFT E-TALLY
      null,
      [],
      'TEST-TOKEN',
    );
    assert.equal(sbSilentRes.outcome.removed, false, 'Silent SOFT E-TALLY must NEVER evict judge');
    assert.equal(sbSilentRes.gate_items.filter(g => g.kind === 'SILENT').length, 0);

    const rrRes = runRereadRecord({
      scope: 'panel',
      reread_build: [
        {
          rr_skip: false,
          call: 1,
          calls: 1,
          model: 'openai/gpt-6.2-sol',
          run_token: 'TEST-TOKEN',
          not_checked: [],
          ids: [
            {
              id: 'T1.1',
              seat: 'sol',
              sid: 'S1',
              rule: 'E-TALLY',
              item: 'P1',
              to: 'P1 (D1 vs C1): DEFENDER -- BASIS: updated.',
              from: tallyItems[0].line,
              reason: '(right: DOES NOT FOLLOW) check basis',
            },
          ],
          body: { model: 'openai/gpt-6.2-sol', max_tokens: 8000, temperature: 0, messages: [{ role: 'system', content: '' }, { role: 'user', content: '' }] },
        },
      ],
      reread_responses: [
        { choices: [{ message: { content: 'ENFORCER: T1.1 -- DISAGREE -- RIGHT: DOES NOT FOLLOW -- still mismatched' } }] },
      ],
    });
    assert.equal(rrRes.reread.skipped, false);
    if (!rrRes.reread.skipped) {
      assert.equal(rrRes.rr_dlu.length, 0, 'E-TALLY must NEVER enter pkgDLU hard eviction');
    }

    // WALL-15099 V1 (Send-Back): E-TALLY-only send-back can ONLY update verified pure tally lines and
    // can NEVER alter collision, KEYSTONE, RESULT, STANDING, CONCEDED LINKS, or WHICH HOLDS lines!
    const sbBaseJudgment = [
      'POINTS AT ISSUE',
      'P1: D1 vs C1 -- DEFENDER: "Seed." -- CHALLENGER: "No man." -- AT ISSUE: "Seed?"',
      'WHOLE POSITIONS',
      'WHICH HOLDS: DEFENDER -- DECIDES [L4]: "Chain holds."',
      'RESULT: DEFENDER WINS -- Chain holds.',
      'CLAUSE: HELD-1 -- n=1 w=0 k=0',
      'KEYSTONE: D1 -- STANDS -- Unbroken.',
      'DEFENSE STANDING: SELF-SUPPORTED -- L=1 c=0 -- None.',
      'CONCEDED LINKS: 0 -- none.',
      'CHALLENGE STANDING: SELF-SUPPORTED -- L=1 c=0 -- None.',
      'CHALLENGER CONCEDED LINKS: 0 -- none.',
      'COLLISION POINTS',
      'D1 vs C1 (Romans 1:3): UNDERDETERMINED -- both fit -- POINT: P1 -- GROUND: [L1] Romans 1:3 "seed of David".',
      'ROUND TALLY',
      'P1 (D1 vs C1): DEFENDER -- BASIS: misaligned pre-send-back tally.',
      'TALLY TOTAL: DEFENDER 1 | CHALLENGER 0 | SPLIT 0',
      'FINAL: DEFENDER',
    ].join('\n');
    const sbAttackDirect = sbApply(sbBaseJudgment, [
      { sid: 'S1', rule: 'E-TALLY', line: 'P1 (D1 vs C1): DEFENDER -- BASIS: misaligned pre-send-back tally.', ans: 'CHANGE', to: 'D1 vs C1 (Romans 1:3): DEFENDER LINK BROKEN -- sneak rewrite.' },
      { sid: 'S2', rule: 'E-TALLY', line: 'KEYSTONE: D1 -- STANDS -- Unbroken.', ans: 'CHANGE', to: 'KEYSTONE: D1 -- BROKEN -- sneak rewrite.' },
      { sid: 'S3', rule: 'E-TALLY', line: 'RESULT: DEFENDER WINS -- Chain holds.', ans: 'CHANGE', to: 'RESULT: CHALLENGER WINS -- sneak rewrite.' },
      { sid: 'S4', rule: 'E-TALLY', line: 'P1 (D1 vs C1): DEFENDER -- BASIS: misaligned pre-send-back tally.', ans: 'CHANGE', to: 'FORCED: D1 vs C1 -- sneak forced.', forced_add: true },
      { sid: 'S5', rule: 'E-TALLY', line: 'P1 (D1 vs C1): DEFENDER -- BASIS: misaligned pre-send-back tally.', ans: 'CHANGE', to: 'P1 (D1 vs C1): CHALLENGER -- still misaligned on UNDERDETERMINED.' },
    ]);
    assert.equal(sbAttackDirect.applied.length, 0, 'V1: sbApply must reject ALL non-tally and misaligned E-TALLY rewrites');
    assert.equal(sbAttackDirect.issues.filter(i => i.kind === 'NOT APPLIED').length, 5);
    assert.equal(sbAttackDirect.T1, sbAttackDirect.T0, 'V1: sbApply E-TALLY refusal must leave T1 === T0');

    const sbTallyWhy =
      '[L1] Romans 1:3 "made of the seed of David according to the flesh" | [L3] Acts 2:30 "of the fruit of his loins, according to the flesh" | [L4] "seed of David" and "fruit of his loins" keep this collision open, so tally is SPLIT.';
    const sbAttackPipeline = runRereadAndGate(
      makeOutcome({ seat: 'sol', raw_text: sbBaseJudgment }),
      [{ sid: 'S1', rule: 'E-TALLY', line: 'P1 (D1 vs C1): DEFENDER -- BASIS: misaligned pre-send-back tally.', why: 'UNDERDETERMINED must tally SPLIT' }],
      `SENDBACK: S1 || CHANGE TO: D1 vs C1 (Romans 1:3): DEFENDER LINK BROKEN -- sneak rewrite. || ${sbTallyWhy} | FORCED: D1 vs C1 -- sneak forced.`,
      null,
      [],
      'TEST-TOKEN',
      'panel',
      { rounds: { CR1: roundsText }, kjvMap },
    );
    assert.equal(sbAttackPipeline.outcome.removed, false, 'V1+G6: rejected E-TALLY send-back must stay SOFT non-evicting');
    assert.equal(sbAttackPipeline.gate_items.length, 0, 'V1+G6: rejected SOFT E-TALLY must NOT emit hard Gate items');
    assert.ok(sbAttackPipeline.outcome.raw_text.includes('D1 vs C1 (Romans 1:3): UNDERDETERMINED'), 'V1: send-back attack left D1 vs C1 untouched');
    assert.ok(sbAttackPipeline.outcome.raw_text.includes('KEYSTONE: D1 -- STANDS'), 'V1: send-back attack left KEYSTONE untouched');
    assert.ok(sbAttackPipeline.outcome.raw_text.includes('RESULT: DEFENDER WINS'), 'V1: send-back attack left RESULT untouched');
    assert.ok(sbAttackPipeline.outcome.raw_text.includes('WHICH HOLDS: DEFENDER'), 'V1: send-back attack left WHICH HOLDS untouched');
    assert.ok(sbAttackPipeline.logs.some(l => l.rule === 'E-APPLY' && l.cure_status === 'NOT APPLIED'));

    // Valid E-TALLY pure-tally send-back updates ONLY the tally line and leaves all prior rulings untouched
    const sbValidTally = runRereadAndGate(
      makeOutcome({ seat: 'sol', raw_text: sbBaseJudgment }),
      [
        { sid: 'S1', rule: 'E-TALLY', line: 'P1 (D1 vs C1): DEFENDER -- BASIS: misaligned pre-send-back tally.', why: 'UNDERDETERMINED must tally SPLIT' },
        { sid: 'S2', rule: 'E-TALLY', line: 'TALLY TOTAL: DEFENDER 1 | CHALLENGER 0 | SPLIT 0', why: 'Update total' },
      ],
      [
        `SENDBACK: S1 || CHANGE TO: P1 (D1 vs C1): SPLIT -- BASIS: Collision graded UNDERDETERMINED. || ${sbTallyWhy}`,
        `SENDBACK: S2 || CHANGE TO: TALLY TOTAL: DEFENDER 0 | CHALLENGER 0 | SPLIT 1 || ${sbTallyWhy}`,
      ].join('\n'),
      null,
      [],
      'TEST-TOKEN',
      'panel',
      { rounds: { CR1: roundsText }, kjvMap },
    );
    assert.equal(sbValidTally.outcome.removed, false);
    assert.equal(checkKTally(sbValidTally.outcome.raw_text).ok, true, 'V1: valid E-TALLY send-back updates tally cleanly');
    assert.ok(sbValidTally.outcome.raw_text.includes('D1 vs C1 (Romans 1:3): UNDERDETERMINED'));
    assert.ok(sbValidTally.outcome.raw_text.includes('KEYSTONE: D1 -- STANDS'));
    assert.ok(sbValidTally.outcome.raw_text.includes('RESULT: DEFENDER WINS'));
  },
);

// ---------------------------------------------------------------------------
// WM-B4: Option A Sole Live Rule rd386 / ert386 / runScorePanel Matrix (G5: 0 dormant Option B)
// ---------------------------------------------------------------------------
check(
  'WM-B4',
  'Option A sole live rule rd386 / ert386 / runScorePanel matrix (0v0 unbroken HELD, c > d Option A lock, 0 dormant Option B, 1v1 KB-0030 tie, non-tie precedence)',
  () => {
    // WALL-15093 G5: zero dormant Option B (`tallyOption`) code in core/panel_pipeline.ts
    const pipelineSrc = fs.readFileSync(path.join(ENGINE_ROOT, 'core/panel_pipeline.ts'), 'utf8');
    assert.equal(/\btallyOption\b/.test(pipelineSrc), false, 'G5: core/panel_pipeline.ts must contain ZERO dormant tallyOption code');

    const base0v0 = {
      verdict: 'HELD',
      dst: 'SELF-SUPPORTED',
      cst: 'SELF-SUPPORTED',
      cd: 0,
      cc: 0,
      col: [{ link: 'D1 vs C1', grade: 'UNDERDETERMINED' }],
      retracted: [] as string[],
      key: 'KEYSTONE: D1 -- STANDS',
      whichHolds: 'DEFENDER',
    };

    // Legacy (tally == null) on unbroken 0v0 HELD with WHICH HOLDS: DEFENDER -> DEFENDER WINS
    assert.equal(rd386({ ...base0v0, tally: null }).word, 'DEFENDER WINS');

    // Pure Tally (0-0 / all SPLIT) on unbroken 0v0 HELD -> DEFENDER WINS (Commitment 8)
    assert.equal(rd386({ ...base0v0, tally: { defender: 0, challenger: 0, split: 2 } }).word, 'DEFENDER WINS');
    assert.equal(rd386({ ...base0v0, tally: { defender: 0, challenger: 0, split: 6 } }).word, 'DEFENDER WINS');

    // WALL-15099 V2: even a misaligned 0/2/0 (c > d) tally on unbroken 0v0 HELD with KEYSTONE: STANDS &
    // WHICH HOLDS: DEFENDER MUST still return DEFENDER WINS (never turned back to UNDERDETERMINED)!
    const v2Misaligned = rd386({ ...base0v0, tally: { defender: 0, challenger: 2, split: 0 } });
    assert.equal(v2Misaligned.word, 'DEFENDER WINS', 'V2: misaligned 0/2/0 tally must NEVER turn unbroken 0v0 HELD into UNDERDETERMINED');
    assert.equal(v2Misaligned.tie, false);

    // Wave AT (Rulings 110/112/122): surviving Defender -> DEFENDER WINS regardless of whichHolds;
    // COLLAPSED Defender vs surviving Challenger -> CHALLENGER WINS; 2v2 COLLAPSED -> UNDERDETERMINED
    assert.equal(rd386({ ...base0v0, whichHolds: null, tally: null }).word, 'DEFENDER WINS');
    assert.equal(rd386({ ...base0v0, dst: 'COLLAPSED', cd: 2, tally: null }).word, 'CHALLENGER WINS');

    // Wave AR (Ruling 112): 1v1 PROP-DEPENDENT (1 strike survives) with HELD & KEYSTONE: STANDS -> DEFENDER WINS;
    // 2v2 COLLAPSED stays UNDERDETERMINED
    const surv1v1 = rd386({
      verdict: 'HELD',
      dst: 'PROP-DEPENDENT',
      cst: 'PROP-DEPENDENT',
      cd: 1,
      cc: 1,
      col: [{ link: 'D1 vs C1', grade: 'STANDS' }],
      key: 'KEYSTONE: D1 -- STANDS',
      whichHolds: 'DEFENDER',
    });
    assert.equal(surv1v1.word, 'DEFENDER WINS');
    assert.equal(surv1v1.tie, false);
    const col2v2 = rd386({
      verdict: 'HELD',
      dst: 'COLLAPSED',
      cst: 'COLLAPSED',
      cd: 2,
      cc: 2,
      col: [{ link: 'D1 vs C1', grade: 'STANDS' }],
      key: 'KEYSTONE: D1 -- STANDS',
      whichHolds: 'DEFENDER',
    });
    assert.equal(col2v2.word, 'UNDERDETERMINED');

    // Non-tie HELD (0v1) and CHALLENGER LINK BROKEN preserve DEFENDER WINS; BROKEN preserves ASK 586 J1
    assert.equal(
      rd386({ ...base0v0, cst: 'PROP-DEPENDENT', cc: 1, whichHolds: null }).word,
      'DEFENDER WINS',
    );
    assert.equal(
      rd386({
        ...base0v0,
        col: [{ link: 'D1 vs C1', grade: 'CHALLENGER LINK BROKEN' }],
        whichHolds: null,
      }).word,
      'DEFENDER WINS',
    );
    assert.equal(
      rd386({
        verdict: 'BROKEN',
        dst: 'PROP-DEPENDENT',
        cst: 'SELF-SUPPORTED',
        cd: 1,
        cc: 0,
        col: [{ link: 'D1 vs C1', grade: 'DEFENDER LINK BROKEN' }],
        key: 'KEYSTONE: D1 -- BROKEN',
      }).word,
      'CHALLENGER WINS',
    );
    assert.equal(
      rd386({
        verdict: 'BROKEN',
        dst: 'PROP-DEPENDENT',
        cst: 'SELF-SUPPORTED',
        cd: 1,
        cc: 0,
        col: [{ link: 'D1 vs C1', grade: 'DEFENDER LINK BROKEN' }],
        key: 'KEYSTONE: D1 -- STANDS',
      }).word,
      'UNDERDETERMINED',
    );

    // runScorePanel parity: unbroken 0v0 HELD -> DEFENDER PREVAILS; Option A mismatch (UNDERDETERMINED) -> UNDERDETERMINED;
    // HELD seats NEVER yield CHALLENGER PREVAILS (Option A ASK 586 / ASK 488)
    const sp0v0Win = runScorePanel({
      judgments: [
        { seat: 'qwen4max', framework_verdict: 'HELD', defense_standing: 'SELF-SUPPORTED', challenge_standing: 'SELF-SUPPORTED', conceded_links: 0, challenger_conceded_links: 0, raw_text: 'HELD\nKEYSTONE: D6 -- STANDS' },
        { seat: 'sol', framework_verdict: 'HELD', defense_standing: 'SELF-SUPPORTED', challenge_standing: 'SELF-SUPPORTED', conceded_links: 0, challenger_conceded_links: 0, raw_text: 'HELD\nKEYSTONE: D6 -- STANDS' },
        { seat: 'chatgpt', framework_verdict: 'HELD', defense_standing: 'SELF-SUPPORTED', challenge_standing: 'SELF-SUPPORTED', conceded_links: 0, challenger_conceded_links: 0, raw_text: 'HELD\nKEYSTONE: D6 -- STANDS' },
      ],
    });
    assert.equal(sp0v0Win.panel_verdict, 'HELD');
    assert.equal(sp0v0Win.outcome, 'DEFENDER PREVAILS');

    const spOptAMismatch = runScorePanel({
      judgments: [
        { seat: 'qwen4max', framework_verdict: 'HELD', defense_standing: 'SELF-SUPPORTED', challenge_standing: 'SELF-SUPPORTED', conceded_links: 0, challenger_conceded_links: 0, engine_result_word: 'UNDERDETERMINED', raw_text: 'HELD\nKEYSTONE: D6 -- STANDS' },
        { seat: 'sol', framework_verdict: 'HELD', defense_standing: 'SELF-SUPPORTED', challenge_standing: 'SELF-SUPPORTED', conceded_links: 0, challenger_conceded_links: 0, engine_result_word: 'UNDERDETERMINED', raw_text: 'HELD\nKEYSTONE: D6 -- STANDS' },
      ],
    });
    assert.equal(spOptAMismatch.outcome, 'UNDERDETERMINED');

    const spHeldNeverChalWin = runScorePanel({
      judgments: [
        { seat: 'qwen4max', framework_verdict: 'HELD', defense_standing: 'SELF-SUPPORTED', challenge_standing: 'SELF-SUPPORTED', conceded_links: 0, challenger_conceded_links: 0, engine_result_word: 'CHALLENGER WINS', raw_text: 'HELD\nKEYSTONE: D6 -- STANDS' },
        { seat: 'sol', framework_verdict: 'HELD', defense_standing: 'SELF-SUPPORTED', challenge_standing: 'SELF-SUPPORTED', conceded_links: 0, challenger_conceded_links: 0, engine_result_word: 'CHALLENGER WINS', raw_text: 'HELD\nKEYSTONE: D6 -- STANDS' },
      ],
    });
    assert.equal(spHeldNeverChalWin.outcome, 'UNDERDETERMINED', 'Option A: HELD seats must never yield CHALLENGER PREVAILS');

    const sp1v1Survive = runScorePanel({
      judgments: [
        { seat: 'sol', framework_verdict: 'HELD', defense_standing: 'PROP-DEPENDENT', challenge_standing: 'PROP-DEPENDENT', conceded_links: 1, challenger_conceded_links: 1, raw_text: 'HELD\nKEYSTONE: D6 -- STANDS' },
        { seat: 'chatgpt', framework_verdict: 'HELD', defense_standing: 'PROP-DEPENDENT', challenge_standing: 'PROP-DEPENDENT', conceded_links: 1, challenger_conceded_links: 1, raw_text: 'HELD\nKEYSTONE: D6 -- STANDS' },
      ],
    });
    assert.equal(sp1v1Survive.outcome, 'DEFENDER PREVAILS', 'Wave AR Ruling 112: 1v1 PROP-DEPENDENT HELD survives -> DEFENDER PREVAILS');

    const sp2v2Collapsed = runScorePanel({
      judgments: [
        { seat: 'sol', framework_verdict: 'HELD', defense_standing: 'COLLAPSED', challenge_standing: 'COLLAPSED', conceded_links: 2, challenger_conceded_links: 2, raw_text: 'HELD\nKEYSTONE: D6 -- STANDS' },
        { seat: 'chatgpt', framework_verdict: 'HELD', defense_standing: 'COLLAPSED', challenge_standing: 'COLLAPSED', conceded_links: 2, challenger_conceded_links: 2, raw_text: 'HELD\nKEYSTONE: D6 -- STANDS' },
      ],
    });
    assert.equal(sp2v2Collapsed.outcome, 'UNDERDETERMINED', '2v2 COLLAPSED stays UNDERDETERMINED');
  },
);

// ---------------------------------------------------------------------------
// WM-B5: Draft BAR Precedence
// ---------------------------------------------------------------------------
check(
  'WM-B5',
  'Draft BAR precedence: EXCLUSIVITY UNMET / NON-EXCLUSIVE overrides DEFENDER WINS and CHALLENGER WINS -> UNDERDETERMINED',
  () => {
    const defBarredKeystone = rd386({
      verdict: 'HELD',
      dst: 'SELF-SUPPORTED',
      cst: 'SELF-SUPPORTED',
      cd: 0,
      cc: 0,
      col: [{ link: 'D1 vs C1', grade: 'UNDERDETERMINED' }],
      key: 'KEYSTONE: D1 -- STANDS (EXCLUSIVITY UNMET)',
      whichHolds: 'DEFENDER',
      tally: { defender: 5, challenger: 1, split: 0 },
    });
    assert.equal(defBarredKeystone.word, 'UNDERDETERMINED');
    assert.ok(String(defBarredKeystone.why || '').includes('BAR'));

    const defBarredExLine = ert386(
      [
        'WHICH HOLDS: DEFENDER -- DECIDES [L4]: "Chain holds."',
        'RESULT: DEFENDER WINS -- Chain holds.',
        'CLAUSE: HELD-1 -- n=1 w=0 k=0',
        'KEYSTONE: D1 -- STANDS',
        'DEFENSE STANDING: SELF-SUPPORTED -- L=1 c=0',
        'CONCEDED LINKS: 0',
        'CHALLENGE STANDING: PROP-DEPENDENT -- L=1 c=1',
        'CHALLENGER CONCEDED LINKS: 1',
        'COLLISION POINTS',
        'D1 vs C1 (Romans 1:3): UNDERDETERMINED -- GROUND: [L1] Romans 1:3',
        'EXCLUSIVITY: D1 NON-EXCLUSIVE; C1 NOT CHARGED',
      ].join('\n'),
      'sol',
      {
        verdict_tag: 'HELD',
        defense_standing: 'SELF-SUPPORTED',
        challenge_standing: 'PROP-DEPENDENT',
        conceded_links: 0,
        challenger_conceded_links: 1,
      },
    );
    assert.equal(defBarredExLine.word, 'UNDERDETERMINED');
    assert.ok(String(defBarredExLine.why || '').includes('BAR'));

    const chalBarred = rd386({
      verdict: 'BROKEN',
      dst: 'PROP-DEPENDENT',
      cst: 'SELF-SUPPORTED',
      cd: 1,
      cc: 0,
      col: [{ link: 'D1 vs C1', grade: 'DEFENDER LINK BROKEN' }],
      key: 'KEYSTONE: D1 -- BROKEN',
      exclusivity: 'EXCLUSIVITY: D1 NOT CHARGED; C1 UNMET',
    });
    assert.equal(chalBarred.word, 'UNDERDETERMINED');
    assert.ok(String(chalBarred.why || '').includes('BAR'));

    const notBarred = rd386({
      verdict: 'HELD',
      dst: 'SELF-SUPPORTED',
      cst: 'SELF-SUPPORTED',
      cd: 0,
      cc: 0,
      col: [{ link: 'D1 vs C1', grade: 'UNDERDETERMINED' }],
      key: 'KEYSTONE: D1 -- STANDS',
      whichHolds: 'DEFENDER',
      exclusivity: 'EXCLUSIVITY: D1 MET; C1 NOT CHARGED',
    });
    assert.equal(notBarred.word, 'DEFENDER WINS');
  },
);

// ---------------------------------------------------------------------------
// WM-B6: operational_doc s27 Full 18-Row Stored-Row Replay (TS Runs 6-11, 1382..1399)
// ---------------------------------------------------------------------------
check(
  'WM-B6',
  'operational_doc s27 18-row stored-row replay across TS Runs 6-11 (1382..1399): 6/18 0v0 HELD -> DEFENDER WINS, 12/18 untouched, Run 9 & Run 11 -> DEFENDER PREVAILS',
  () => {
    interface StoredRow {
      run: string;
      id: number;
      seat: string;
      verdict_tag: string;
      defense_standing: string;
      challenge_standing: string;
      conceded_links: number;
      challenger_conceded_links: number;
      drv_uncured: number;
      verdict_raw: string;
    }

    // N1 (operational_doc s29 INPUTS IN GIT): self-contained committed fixtures under candidate/wave_m_v0220/fixtures/
    const loadRun = (run: string, fixtureFile: string): StoredRow[] => {
      const fullJson = path.join(REPO_ROOT, 'candidate', 'wave_m_v0220', 'fixtures', fixtureFile);
      assert.ok(fs.existsSync(fullJson), `Missing committed N1 replay fixture: ${fullJson}`);
      const arr = JSON.parse(fs.readFileSync(fullJson, 'utf8')) as Array<Record<string, unknown>>;
      return arr.map(r => {
        const id = Number(r.id);
        const raw = String(r.verdict_raw || '');
        assert.ok(raw.length > 0, `Fixture ${fixtureFile} row ${id} missing verdict_raw`);
        return {
          run,
          id,
          seat: String(r.judge_seat || r.seat || ''),
          verdict_tag: String(r.verdict_tag || r.framework_verdict || ''),
          defense_standing: String(r.defense_standing || ''),
          challenge_standing: String(r.challenge_standing || ''),
          conceded_links: Number(r.conceded_links || 0),
          challenger_conceded_links: Number(r.challenger_conceded_links || 0),
          drv_uncured: Number(r.drv_uncured || 0),
          verdict_raw: raw,
        };
      });
    };

    const runs: Array<{
      run: string;
      expectedOldOutcome: string;
      expectedNewOutcome: string;
      rows: StoredRow[];
    }> = [
      {
        run: 'TS6',
        expectedOldOutcome: 'DEFENDER PREVAILS',
        expectedNewOutcome: 'DEFENDER PREVAILS',
        rows: loadRun('TS6', 'run_ts6_judgments.json'),
      },
      {
        run: 'TS7',
        expectedOldOutcome: 'UNDERDETERMINED',
        expectedNewOutcome: 'CHALLENGER PREVAILS',
        rows: loadRun('TS7', 'run_ts7_judgments.json'),
      },
      {
        run: 'TS8',
        expectedOldOutcome: 'DEFENDER PREVAILS',
        expectedNewOutcome: 'DEFENDER PREVAILS',
        rows: loadRun('TS8', 'run_ts8_judgments.json'),
      },
      {
        run: 'TS9',
        expectedOldOutcome: 'UNDERDETERMINED',
        expectedNewOutcome: 'DEFENDER PREVAILS',
        rows: loadRun('TS9', 'run_ts9_judgments.json'),
      },
      {
        run: 'TS10',
        expectedOldOutcome: 'UNGRADED \u2014 REVIEW',
        expectedNewOutcome: 'UNGRADED \u2014 REVIEW',
        rows: loadRun('TS10', 'run_ts10_judgments.json'),
      },
      {
        run: 'TS11',
        expectedOldOutcome: 'UNDERDETERMINED',
        expectedNewOutcome: 'DEFENDER PREVAILS',
        rows: loadRun('TS11', 'run_ts11_judgments.json'),
      },
    ];

    const allRows = runs.flatMap(r => r.rows);
    assert.equal(allRows.length, 18, `Expected 18 stored rows (1382..1399), got ${allRows.length}`);
    assert.deepEqual(
      allRows.map(r => r.id),
      [1382, 1383, 1384, 1385, 1386, 1387, 1388, 1389, 1390, 1391, 1392, 1393, 1394, 1395, 1396, 1397, 1398, 1399],
    );

    // Wave AR (Rulings 110 & 112): 6 unbroken 0v0 HELD rows flip UNDERDETERMINED -> DEFENDER WINS,
    // PLUS 3 BROKEN PROP-DEPENDENT (c=1) Challenger rows (1384 TS6, 1385/1386 TS7) flip UNDERDETERMINED -> CHALLENGER WINS
    // (TS6 stays 2-1 DEFENDER PREVAILS; TS7 flips UNDERDETERMINED -> 3-0 CHALLENGER PREVAILS; historical DB rows remain timestamp-fenced).
    const expectedFlippedIds = new Set([1384, 1385, 1386, 1388, 1391, 1394, 1397, 1398, 1399]);
    const chalFlippedIds = new Set([1384, 1385, 1386]);
    const flippedIds: number[] = [];
    const unchangedIds: number[] = [];

    for (const runSpec of runs) {
      const oldPanelInputs = [];
      const newPanelInputs = [];
      for (const row of runSpec.rows) {
        const storedV61Matches = [...row.verdict_raw.matchAll(/\[AUDIT v61:[^\]]*?\bWORD:\s*([^;\]]+)/g)];
        const storedV61Word = storedV61Matches.length
          ? storedV61Matches[storedV61Matches.length - 1][1].trim().toUpperCase()
          : null;

        // Recompute under Wave AR ert386
        const newErt = ert386(row.verdict_raw, row.seat, {
          verdict_tag: row.verdict_tag,
          defense_standing: row.defense_standing,
          challenge_standing: row.challenge_standing,
          conceded_links: row.conceded_links,
          challenger_conceded_links: row.challenger_conceded_links,
        });
        assert.ok(newErt.word, `Row ${row.id} must derive a non-null engine word`);

        // Legacy baseline word (stored [AUDIT v61] WORD when present, else pre-Wave-M rule without 0v0 unbroken win)
        const oldWord =
          storedV61Word ||
          (row.verdict_tag === 'BROKEN'
            ? row.challenge_standing === 'SELF-SUPPORTED'
              ? 'CHALLENGER WINS'
              : 'UNDERDETERMINED'
            : row.verdict_tag === 'HELD' && row.conceded_links === 0 && row.challenger_conceded_links === 0
              ? 'UNDERDETERMINED'
              : newErt.word);

        if (newErt.word !== oldWord) {
          assert.equal(oldWord, 'UNDERDETERMINED', `Row ${row.id} unexpected oldWord=${oldWord}`);
          if (chalFlippedIds.has(row.id)) {
            assert.equal(newErt.word, 'CHALLENGER WINS', `Row ${row.id} unexpected newWord=${newErt.word}`);
          } else {
            assert.equal(newErt.word, 'DEFENDER WINS', `Row ${row.id} unexpected newWord=${newErt.word}`);
            assert.equal(
              extractWhichHoldsSide(krulText(row.verdict_raw).T),
              'DEFENDER',
              `Flipped row ${row.id} must have WHICH HOLDS: DEFENDER`,
            );
          }
          flippedIds.push(row.id);
        } else {
          unchangedIds.push(row.id);
        }

        // Uniform gate-exclusion filter from stored drv_uncured > 0 (covers TS9 1393 & TS10 1395/1396)
        const removed = Number(row.drv_uncured || 0) > 0;
        oldPanelInputs.push({
          seat: row.seat,
          framework_verdict: row.verdict_tag,
          defense_standing: row.defense_standing,
          challenge_standing: row.challenge_standing,
          conceded_links: row.conceded_links,
          challenger_conceded_links: row.challenger_conceded_links,
          engine_result_word: oldWord,
          raw_text: row.verdict_raw,
          removed,
        });
        newPanelInputs.push({
          seat: row.seat,
          framework_verdict: row.verdict_tag,
          defense_standing: row.defense_standing,
          challenge_standing: row.challenge_standing,
          conceded_links: row.conceded_links,
          challenger_conceded_links: row.challenger_conceded_links,
          engine_result_word: newErt.word,
          raw_text: row.verdict_raw,
          removed,
        });
      }

      const oldScore = runScorePanel({ judgments: oldPanelInputs });
      const newScore = runScorePanel({ judgments: newPanelInputs });
      assert.equal(
        oldScore.outcome,
        runSpec.expectedOldOutcome,
        `${runSpec.run} old outcome mismatch: got ${oldScore.outcome}`,
      );
      assert.equal(
        newScore.outcome,
        runSpec.expectedNewOutcome,
        `${runSpec.run} new outcome mismatch: got ${newScore.outcome}`,
      );
      if (runSpec.run === 'TS9') {
        assert.equal(newScore.panel_verdict, 'HELD');
        assert.equal(newScore.seated_count, 2);
        assert.equal(newScore.removed_count, 1);
      }
      if (runSpec.run === 'TS10') {
        assert.equal(oldScore.panel_verdict, 'UNGRADED');
        assert.equal(newScore.panel_verdict, 'UNGRADED');
        assert.equal(newScore.seated_count, 1);
        assert.equal(newScore.removed_count, 2);
        assert.equal(newScore.panel_split, '1-0 (2 not counted: debate rule)');
      }
    }

    assert.equal(flippedIds.length, 9, `Expected 9/18 flipped rows (6 0v0 HELD + 3 PROP-DEPENDENT BROKEN), got ${flippedIds.length}: ${flippedIds.join(',')}`);
    assert.equal(unchangedIds.length, 9, `Expected 9/18 untouched rows, got ${unchangedIds.length}`);
    assert.deepEqual(flippedIds, [...expectedFlippedIds]);

    // Synthetic Pure Tally & WALL-15099 V2 misaligned 0/2/0 replay over real stored Run 11 row 1398 (sol)
    const row1398 = allRows.find(r => r.id === 1398)!;
    const j1398Reasoning = krulText(row1398.verdict_raw).T;
    const withAllSplit = `${j1398Reasoning}\n\nROUND TALLY\nP1 (D1 vs C1): SPLIT -- BASIS: Collision graded UNDERDETERMINED.\nTALLY TOTAL: DEFENDER 0 | CHALLENGER 0 | SPLIT 1\nFINAL: DEFENDER`;
    const withMisalignedChal = `${j1398Reasoning}\n\nROUND TALLY\nP1 (D1 vs C1): CHALLENGER -- BASIS: misaligned.\nP2 (D2 vs C2): CHALLENGER -- BASIS: misaligned.\nTALLY TOTAL: DEFENDER 0 | CHALLENGER 2 | SPLIT 0\nFINAL: DEFENDER`;

    assert.equal(
      ert386(withAllSplit, 'sol', {
        verdict_tag: 'HELD',
        defense_standing: 'SELF-SUPPORTED',
        challenge_standing: 'SELF-SUPPORTED',
        conceded_links: 0,
        challenger_conceded_links: 0,
      }).word,
      'DEFENDER WINS',
      'Run 11 1398 with all-SPLIT tally must yield DEFENDER WINS under unbroken-chain rule',
    );
    assert.equal(checkKTally(withMisalignedChal).ok, false, 'V2: misaligned 0/2/0 tally on Run 11 1398 must fail checkKTally');
    assert.equal(
      ert386(withMisalignedChal, 'sol', {
        verdict_tag: 'HELD',
        defense_standing: 'SELF-SUPPORTED',
        challenge_standing: 'SELF-SUPPORTED',
        conceded_links: 0,
        challenger_conceded_links: 0,
      }).word,
      'DEFENDER WINS',
      'V2: rejected misaligned 0/2/0 tally on unbroken 0v0 HELD Run 11 1398 MUST still yield DEFENDER WINS (never UNDERDETERMINED)',
    );
  },
);

// ---------------------------------------------------------------------------
// WM-B7: SERVICE_VERSION 0.22.0, stages_persist Tie Notice, & 44/44 Vercel Mirror Parity
// ---------------------------------------------------------------------------
check(
  'WM-B7',
  'SERVICE_VERSION >= 0.22.0, updated unbroken-chain tie notice in formatDebateMarkdown, & 44/44 Vercel mirror byte parity',
  () => {
    assert.match(SERVICE_VERSION, /^0\.(?:2[2-9]|[3-9]\d+)\.\d+$/);

    const cp: DebateCheckpoint = {
      ...createInitialCheckpoint({
        run_token: 'ODV1-wavem-test',
        topic: 'Test topic',
        defender: { engine: 'minimax4', profile: 'oracle', fam: 'minimax' },
        challenger: { engine: 'spark', profile: 'plain', fam: 'meta' },
      }),
      stage_cursor: 'PERSIST_AND_DRIVE',
      rounds: { CR1: 'a', DR1: 'b', CR2: 'c', DR2: 'd', CR3: 'e', DR3: 'f', CR4: 'g', DR4: 'h' },
      panel_judgments: [
        makeOutcome({
          seat: 'sol',
          framework_verdict: 'HELD',
          defense_standing: 'SELF-SUPPORTED',
          challenge_standing: 'SELF-SUPPORTED',
          conceded_links: 0,
          challenger_conceded_links: 0,
          engine_result_word: 'DEFENDER WINS',
          raw_text: 'RESULT: DEFENDER WINS -- unbroken chain.',
        }),
      ],
      enforcer_log: [],
      call_costs: [],
    };
    const md = formatDebateMarkdown(cp);
    assert.ok(md.includes('Unbroken-chain survival rule (Rulings 110 & 112 / Commitment 8)'));
    assert.equal(md.includes('resolves to UNDERDETERMINED unless the judge states a clear winner'), false);

    // Verify 44/44 runtime TS mirror byte parity
    const walkTs = (dir: string, base = dir): string[] => {
      const out: string[] = [];
      for (const e of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
        if (e.isDirectory()) {
          if (e.name === 'tests' || e.name === 'node_modules' || e.name.startsWith('.')) continue;
          out.push(...walkTs(path.join(dir, e.name), base));
        } else if (e.isFile() && e.name.endsWith('.ts')) {
          out.push(path.relative(base, path.join(dir, e.name)).replace(/\\/g, '/'));
        }
      }
      return out;
    };
    const srcFiles = walkTs(ENGINE_ROOT);
    const dstFiles = walkTs(VERCEL_ENGINE_ROOT);
    assert.equal(srcFiles.length, 44, `Expected 44 canonical runtime TS files, got ${srcFiles.length}`);
    assert.deepEqual(dstFiles, srcFiles, 'Vercel mirror file list must match canonical 44/44');
    for (const rel of srcFiles) {
      const sSha = crypto.createHash('sha256').update(fs.readFileSync(path.join(ENGINE_ROOT, rel))).digest('hex');
      const dSha = crypto.createHash('sha256').update(fs.readFileSync(path.join(VERCEL_ENGINE_ROOT, rel))).digest('hex');
      assert.equal(dSha, sSha, `Mirror SHA-256 mismatch on ${rel}`);
    }
  },
);

console.log(`\nPhase 19 Wave M Part B: ${passed}/${passed + failed} PASS (failed=${failed})`);
if (failed > 0) process.exit(1);
