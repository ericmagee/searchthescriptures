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
import { ENF_STATUS, evaluateCureReplySubstance, krulText } from '../core/cure.ts';
import {
  ENF_RIGHT_WORDS,
  RX_ENF,
  RX_SEAT_FIRST,
  normalizeSeatFirstLine,
  parseEs2Replies,
  parseResendV1Replies,
} from '../core/enforcer_parse.ts';
import {
  ENFORCER_FOUR_LAYER_RULES,
  checkKTally,
  ert386,
  extractJudgeEnforcerItems,
  extractWhichHoldsSide,
  parseRoundTally,
  rd386,
  runEnforcerAudit,
  runPanelPayloadsForSeat,
  runRereadAndGate,
} from '../core/panel_pipeline.ts';
import { classifySendBackEvictionTier } from '../core/sendback.ts';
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
      'In my ROUND TALLY, I award each contested point P1..Pn to the side that established the stronger four-layer ([L1]-[L4]) case on the locked record, reserving SPLIT strictly for a point that turns on a fact that the quoted rows, read together, do not give (Commitment 8). ANSWER CHECK counts are recorded for visibility only and do not mechanically decide a point.';
    const c8Phrase =
      "When neither chain breaks and both standings and conceded counts are equal, the defender's unbroken chain stands under this chain-breaking burden, and ROUND TALLY across P1..Pn records which side carried more points on the locked four-layer record (with WHICH HOLDS naming that seat's deciding vote).";
    const c17Phrase =
      'At the verdict I set the two whole positions side by side, read each with all its witnesses together, and name the one that holds; my grades and ROUND TALLY FINAL line agree with it, and on an unbroken tied seat my WHICH HOLDS line is my deciding vote.';

    // Commitment 7 mirrored across POSTURE_PART2 & JUDGE_ENFORCER_JAGR
    assert.ok(POSTURE_PART2.includes(c7Phrase), 'POSTURE_PART2 missing Mode 1 Commitment 7');
    assert.ok(JUDGE_ENFORCER_JAGR.includes(c7Phrase), 'JUDGE_ENFORCER_JAGR missing Mode 1 Commitment 7');

    // Commitment 8 mirrored across ALL THREE copies
    assert.ok(PANEL_METHOD_TOP.includes(c8Phrase), 'PANEL_METHOD_TOP missing Mode 1 Commitment 8');
    assert.ok(POSTURE_PART2.includes(c8Phrase), 'POSTURE_PART2 missing Mode 1 Commitment 8');
    assert.ok(JUDGE_ENFORCER_JAGR.includes(c8Phrase), 'JUDGE_ENFORCER_JAGR missing Mode 1 Commitment 8');

    // Commitment 17 mirrored across POSTURE_PART2 & JUDGE_ENFORCER_JAGR
    assert.ok(POSTURE_PART2.includes(c17Phrase), 'POSTURE_PART2 missing Mode 1 Commitment 17');
    assert.ok(JUDGE_ENFORCER_JAGR.includes(c17Phrase), 'JUDGE_ENFORCER_JAGR missing Mode 1 Commitment 17');

    // Zero occurrences of forbidden "explicit scriptural withholding" phrase (WALL-15074 3b)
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
      assert.equal(/[\u2014\u2013]/.test(txt), false, `${label} must have 0 raw em/en dashes`);
    }

    // PANEL_JUDGE_SYS_BASE JSON schema & ROUND TALLY / TALLY TOTAL / FINAL format
    assert.ok(
      PANEL_JUDGE_SYS_BASE.includes('COLLISION POINTS, ANSWER CHECK, ROUND TALLY (and TALLY TOTAL), the citation check,'),
      'PANEL_JUDGE_SYS_BASE reasoning field list must include ANSWER CHECK, ROUND TALLY (and TALLY TOTAL)',
    );
    assert.ok(PANEL_JUDGE_SYS_BASE.includes('TALLY TOTAL: DEFENDER <d> | CHALLENGER <c> | SPLIT <s>'));
    assert.ok(PANEL_JUDGE_SYS_BASE.includes('FINAL: DEFENDER | CHALLENGER'));
    assert.ok(
      PANEL_JUDGE_SYS_BASE.includes('ANSWER CHECK counts are shown for visibility only and do not mechanically decide the tally.'),
    );
    assert.ok(
      PANEL_JUDGE_SYS_BASE.includes('UNDERDETERMINED when, read together, they leave the topic open.'),
      'Draft anchor sentence must remain verbatim in PANEL_JUDGE_SYS_BASE',
    );

    // Fail-closed draft rulebook patches MUST succeed with 0 throws
    const draftSys = applyDraftRulebookPatches(`${PANEL_METHOD_TOP}\n\n${PANEL_JUDGE_SYS_BASE}`);
    assert.ok(draftSys.includes('BAR, applied first:'), 'Draft rulebook must inject BAR clause');
    assert.ok(
      draftSys.includes('COLLISION POINTS, EXCLUSIVITY, ANSWER CHECK, ROUND TALLY (and TALLY TOTAL), the citation check,'),
      'Draft rulebook must inject EXCLUSIVITY directly after COLLISION POINTS',
    );
    const draftMsgs = buildNeutralPanelJudgeMessages({
      topic: 'Did Jesus have a biological human father (Joseph)?',
      rounds: { CR1: 'R1', DR1: 'R1' },
      rulebook: 'draft',
    });
    assert.ok(draftMsgs[0].content.includes('BAR, applied first:'));

    // K-TALLY commitment mapping & LIVE status
    assert.equal(POSTURE_RULE_COMMITMENT_MAP['K-TALLY'], 7);
    assert.equal(ENF_STATUS['K-TALLY'], 'LIVE');

    // E-TALLY in RULE FOUR-LAYER PROOF & RULE E-TALLY, strictly OUT of RULE COMMITMENT ENFORCEMENT
    assert.ok(JUDGE_ENFORCER_RULES.includes('RULE E-TALLY'));
    assert.ok(JUDGE_ENFORCER_RULES.includes('Use ONLY RIGHT: FOLLOWS'));
    assert.ok(JUDGE_ENFORCER_RULES.includes('E-ANS, E-COL, E-PREM, E-HOLD, E-RES, E-KEY and E-TALLY'));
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
      'D1 vs C1 (Romans 1:3): UNDERDETERMINED -- both fit -- POINT: P1 -- GROUND: [L1] Romans 1:3 "seed of David".',
      'D2 vs C2 (Matthew 1:19): UNDERDETERMINED -- both fit -- POINT: P2 -- GROUND: [L1] Matthew 1:19 "Joseph her husband".',
      'D3 vs C3 (Matthew 1:24): UNDERDETERMINED -- both fit -- POINT: P3 -- GROUND: [L1] Matthew 1:24 "took unto him his wife".',
      'ROUND TALLY',
      'P1 (D1 vs C1): DEFENDER -- ANSWER CHECKS: DEF 2/4 MEETS, CHAL 4/4 MEETS -- LAYERS: [L1][L2][L3][L4] -- BASIS: Four-layer seed chain carries stronger footing.',
      'P2 (D2 vs C2): DEFENDER -- ANSWER CHECKS: DEF 2/2 MEETS, CHAL 1/2 MEETS -- LAYERS: [L1][L3] -- BASIS: Named husband rows stand together.',
      'P3 (D3 vs C3): SPLIT -- ANSWER CHECKS: DEF 1/1 MEETS, CHAL 1/1 MEETS -- LAYERS: [L1][L3] -- BASIS: Turns on a fact that the quoted rows, read together, do not give.',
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

    // Valid judgment: ANSWER CHECK DEF 2/4 MEETS does NOT override P1: DEFENDER; valid Commitment 8 SPLIT passes
    const kValid = checkKTally(validJudgment);
    assert.equal(kValid.ok, true, `Expected valid K-TALLY, got: ${JSON.stringify(kValid.violations)}`);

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
      'D1 vs C1 (Romans 1:3): UNDERDETERMINED',
      'D1 vs C1 (Romans 1:3): DEFENDER LINK BROKEN',
    );
    const kDefInv = checkKTally(defBrokenInverted);
    assert.equal(kDefInv.ok, false);
    assert.ok(kDefInv.violations.some(v => v.code === 'BREAK_ALIGNMENT' && v.why.includes('DEFENDER LINK BROKEN')));

    const chalBrokenInverted = validJudgment
      .replace('D2 vs C2 (Matthew 1:19): UNDERDETERMINED', 'D2 vs C2 (Matthew 1:19): CHALLENGER LINK BROKEN')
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

    // Legacy judgment (no ROUND TALLY) -> present=false, ok=true, 0 false K-TALLY items
    const legacyOnly = validJudgment.slice(0, validJudgment.indexOf('ROUND TALLY'));
    const kLegacy = checkKTally(legacyOnly);
    assert.equal(kLegacy.parsed.present, false);
    assert.equal(kLegacy.ok, true);

    // Wired into runPanelPayloadsForSeat + evaluateCureReplySubstance
    const payRes = runPanelPayloadsForSeat(makeOutcome({ raw_text: badSum }), {});
    assert.ok(payRes.outcome.drv_items.some(it => it.rule === 'K-TALLY'), 'runPanelPayloadsForSeat must emit K-TALLY');
    const cureEval = evaluateCureReplySubstance(
      [{ rule: 'K-TALLY', link: 'TALLY TOTAL', line: 'TALLY TOTAL: DEFENDER 3 | CHALLENGER 1 | SPLIT 1' }],
      'CHANGE TO: TALLY TOTAL: DEFENDER 2 | CHALLENGER 0 | SPLIT 1',
      { cureTrialResend: false },
    );
    assert.equal(cureEval.items[0].status, 'CURED', 'K-TALLY cure reply with corrected TALLY TOTAL must cure cleanly');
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
    assert.equal(ENF_RIGHT_WORDS.includes('DEFENDER'), false, 'ENF_RIGHT_WORDS must never allow DEFENDER/CHALLENGER/SPLIT');
    assert.equal(ENF_RIGHT_WORDS.includes('CHALLENGER'), false);
    assert.equal(ENF_RIGHT_WORDS.includes('SPLIT'), false);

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

    // E-4L holds E-TALLY DISAGREE missing [L1]+[L3]+[L4]
    assert.equal(ENFORCER_FOUR_LAYER_RULES.has('E-TALLY'), true);
    const roundsText =
      'Romans 1:3 "Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;" ' +
      'Acts 2:30 "of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne;"';
    const kjvMap = new Map<string, string>([
      ['Romans 1:3', 'Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;'],
      ['Acts 2:30', 'of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne;'],
    ]);

    const heldNo4L = runEnforcerAudit(
      [makeOutcome({ seat: 'sol', raw_text: rawWithTally })],
      [tallyItems[0]],
      `ENFORCER: ${tallyItems[0].id} -- DISAGREE -- RIGHT: DOES NOT FOLLOW -- Plain English objection with no layers.`,
      'TEST-TOKEN',
      'panel',
      roundsText,
      { kjvMap, skipDeterministicScans: true, skipKs3Followup: true },
    );
    assert.equal(heldNo4L.logs[0].cure_status, 'HELD');
    assert.equal(heldNo4L.disagreements.length, 0);

    // WALL-15075 structural vote preservation: enforcer attempting `RIGHT: CHALLENGER` is HELD
    const heldVoteOverride = runEnforcerAudit(
      [makeOutcome({ seat: 'sol', raw_text: rawWithTally })],
      [tallyItems[0]],
      `ENFORCER: ${tallyItems[0].id} -- DISAGREE -- RIGHT: CHALLENGER -- [L1] Romans 1:3 "made of the seed of David according to the flesh" | [L3] Acts 2:30 "fruit of his loins, according to the flesh" | [L4] Enforcer tries to dictate a challenger vote directly here.`,
      'TEST-TOKEN',
      'panel',
      roundsText,
      { kjvMap, skipDeterministicScans: true, skipKs3Followup: true },
    );
    assert.equal(heldVoteOverride.logs[0].cure_status, 'HELD');
    assert.ok(String(heldVoteOverride.logs[0].cure_reason || '').includes('WALL-15075'));
    assert.equal(heldVoteOverride.disagreements.length, 0);

    // Valid four-layer E-TALLY DISAGREE with RIGHT: DOES NOT FOLLOW passes through
    const validDisagree = runEnforcerAudit(
      [makeOutcome({ seat: 'sol', raw_text: rawWithTally })],
      [tallyItems[0]],
      `ENFORCER: ${tallyItems[0].id} -- DISAGREE -- RIGHT: DOES NOT FOLLOW -- [L1] Romans 1:3 "made of the seed of David according to the flesh" | [L3] Acts 2:30 "fruit of his loins, according to the flesh" | [L4] The stated basis cites a verse absent from the judge line and contradicts its own answer grade.`,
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
  },
);

// ---------------------------------------------------------------------------
// WM-B4: Mode 1/2 x Option A/B rd386 / ert386 / runScorePanel Matrix
// ---------------------------------------------------------------------------
check(
  'WM-B4',
  'Mode 1/2 x Option A/B rd386 / ert386 / runScorePanel matrix (0v0 unbroken HELD, c > d Option A vs B, 1v1 KB-0030 tie, non-tie precedence)',
  () => {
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

    // Mode 1 d > c -> DEFENDER WINS (Option A & B)
    assert.equal(rd386({ ...base0v0, tally: { defender: 4, challenger: 2, split: 0 }, tallyOption: 'A' }).word, 'DEFENDER WINS');
    assert.equal(rd386({ ...base0v0, tally: { defender: 4, challenger: 2, split: 0 }, tallyOption: 'B' }).word, 'DEFENDER WINS');

    // Mode 1 d === c (3-3) & Run 11 all-SPLIT (0-0 / 6 SPLIT) -> DEFENDER WINS (unbroken chain, Commitment 8)
    assert.equal(rd386({ ...base0v0, tally: { defender: 3, challenger: 3, split: 0 }, tallyOption: 'A' }).word, 'DEFENDER WINS');
    assert.equal(rd386({ ...base0v0, tally: { defender: 0, challenger: 0, split: 6 }, tallyOption: 'A' }).word, 'DEFENDER WINS');

    // Mode 1 c > d: Option A -> UNDERDETERMINED (ASK 586 J1 + Commitment 17 mismatch); Option B -> CHALLENGER WINS
    const optAChalMore = rd386({ ...base0v0, tally: { defender: 2, challenger: 4, split: 0 }, tallyOption: 'A' });
    assert.equal(optAChalMore.word, 'UNDERDETERMINED');
    assert.equal(optAChalMore.tie, true);
    assert.ok(String(optAChalMore.why || '').includes('Commitment 17'));

    const optBChalMore = rd386({ ...base0v0, tally: { defender: 2, challenger: 4, split: 0 }, tallyOption: 'B' });
    assert.equal(optBChalMore.word, 'CHALLENGER WINS');

    // Missing WHICH HOLDS: DEFENDER on 0v0 HELD stays UNDERDETERMINED
    assert.equal(rd386({ ...base0v0, whichHolds: null, tally: null }).word, 'UNDERDETERMINED');
    assert.equal(rd386({ ...base0v0, whichHolds: 'CHALLENGER', tally: null }).word, 'UNDERDETERMINED');

    // 1v1 PROP-DEPENDENT symmetric tie stays UNDERDETERMINED (KB-0030 preserved)
    const tie1v1 = rd386({
      verdict: 'HELD',
      dst: 'PROP-DEPENDENT',
      cst: 'PROP-DEPENDENT',
      cd: 1,
      cc: 1,
      col: [{ link: 'D1 vs C1', grade: 'STANDS' }],
      key: 'KEYSTONE: D1 -- STANDS',
      whichHolds: 'DEFENDER',
    });
    assert.equal(tie1v1.word, 'UNDERDETERMINED');
    assert.equal(tie1v1.tie, true);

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
        { seat: 'qwen4max', framework_verdict: 'HELD', defense_standing: 'SELF-SUPPORTED', challenge_standing: 'SELF-SUPPORTED', conceded_links: 0, challenger_conceded_links: 0 },
        { seat: 'sol', framework_verdict: 'HELD', defense_standing: 'SELF-SUPPORTED', challenge_standing: 'SELF-SUPPORTED', conceded_links: 0, challenger_conceded_links: 0 },
        { seat: 'chatgpt', framework_verdict: 'HELD', defense_standing: 'SELF-SUPPORTED', challenge_standing: 'SELF-SUPPORTED', conceded_links: 0, challenger_conceded_links: 0 },
      ],
    });
    assert.equal(sp0v0Win.panel_verdict, 'HELD');
    assert.equal(sp0v0Win.outcome, 'DEFENDER PREVAILS');

    const spOptAMismatch = runScorePanel({
      judgments: [
        { seat: 'qwen4max', framework_verdict: 'HELD', defense_standing: 'SELF-SUPPORTED', challenge_standing: 'SELF-SUPPORTED', conceded_links: 0, challenger_conceded_links: 0, engine_result_word: 'UNDERDETERMINED' },
        { seat: 'sol', framework_verdict: 'HELD', defense_standing: 'SELF-SUPPORTED', challenge_standing: 'SELF-SUPPORTED', conceded_links: 0, challenger_conceded_links: 0, engine_result_word: 'UNDERDETERMINED' },
      ],
    });
    assert.equal(spOptAMismatch.outcome, 'UNDERDETERMINED');

    const spHeldNeverChalWin = runScorePanel({
      judgments: [
        { seat: 'qwen4max', framework_verdict: 'HELD', defense_standing: 'SELF-SUPPORTED', challenge_standing: 'SELF-SUPPORTED', conceded_links: 0, challenger_conceded_links: 0, engine_result_word: 'CHALLENGER WINS' },
        { seat: 'sol', framework_verdict: 'HELD', defense_standing: 'SELF-SUPPORTED', challenge_standing: 'SELF-SUPPORTED', conceded_links: 0, challenger_conceded_links: 0, engine_result_word: 'CHALLENGER WINS' },
      ],
    });
    assert.equal(spHeldNeverChalWin.outcome, 'UNDERDETERMINED', 'Option A: HELD seats must never yield CHALLENGER PREVAILS');

    const sp1v1Tie = runScorePanel({
      judgments: [
        { seat: 'sol', framework_verdict: 'HELD', defense_standing: 'PROP-DEPENDENT', challenge_standing: 'PROP-DEPENDENT', conceded_links: 1, challenger_conceded_links: 1 },
        { seat: 'chatgpt', framework_verdict: 'HELD', defense_standing: 'PROP-DEPENDENT', challenge_standing: 'PROP-DEPENDENT', conceded_links: 1, challenger_conceded_links: 1 },
      ],
    });
    assert.equal(sp1v1Tie.outcome, 'UNDERDETERMINED', '1v1 PROP-DEPENDENT tie stays UNDERDETERMINED');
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

    const loadRun = (run: string, jsonRel: string, rawFiles?: Record<number, string>): StoredRow[] => {
      const fullJson = path.join(REPO_ROOT, jsonRel);
      assert.ok(fs.existsSync(fullJson), `Missing replay fixture: ${fullJson}`);
      const arr = JSON.parse(fs.readFileSync(fullJson, 'utf8')) as Array<Record<string, unknown>>;
      return arr.map(r => {
        const id = Number(r.id);
        let raw = String(r.verdict_raw || '');
        if (!raw && rawFiles && rawFiles[id]) {
          raw = fs.readFileSync(path.join(REPO_ROOT, rawFiles[id]), 'utf8');
        }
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
        rows: loadRun('TS6', 'inputs/run_ts6/debate_judgments.json', {
          1382: 'inputs/run_ts6/judgment_1382_qwen4max.txt',
          1383: 'inputs/run_ts6/judgment_1383_chatgpt.txt',
          1384: 'inputs/run_ts6/judgment_1384_neon.txt',
        }),
      },
      {
        run: 'TS7',
        expectedOldOutcome: 'UNDERDETERMINED',
        expectedNewOutcome: 'UNDERDETERMINED',
        rows: loadRun('TS7', 'inputs/run_ts7/judgments.json'),
      },
      {
        run: 'TS8',
        expectedOldOutcome: 'DEFENDER PREVAILS',
        expectedNewOutcome: 'DEFENDER PREVAILS',
        rows: loadRun('TS8', 'inputs/run_ts8/debate_judgments.json'),
      },
      {
        run: 'TS9',
        expectedOldOutcome: 'UNDERDETERMINED',
        expectedNewOutcome: 'DEFENDER PREVAILS',
        rows: loadRun('TS9', 'inputs/run_ts9/debate_judgments.json'),
      },
      {
        run: 'TS10',
        expectedOldOutcome: 'UNGRADED \u2014 REVIEW',
        expectedNewOutcome: 'UNGRADED \u2014 REVIEW',
        rows: loadRun('TS10', 'inputs/run_ts10/judgments.json'),
      },
      {
        run: 'TS11',
        expectedOldOutcome: 'UNDERDETERMINED',
        expectedNewOutcome: 'DEFENDER PREVAILS',
        rows: loadRun('TS11', 'inputs/run_ts11/judgments.json'),
      },
    ];

    const allRows = runs.flatMap(r => r.rows);
    assert.equal(allRows.length, 18, `Expected 18 stored rows (1382..1399), got ${allRows.length}`);
    assert.deepEqual(
      allRows.map(r => r.id),
      [1382, 1383, 1384, 1385, 1386, 1387, 1388, 1389, 1390, 1391, 1392, 1393, 1394, 1395, 1396, 1397, 1398, 1399],
    );

    const expectedFlippedIds = new Set([1388, 1391, 1394, 1397, 1398, 1399]);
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

        // Recompute under Wave M Part B ert386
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
          assert.equal(newErt.word, 'DEFENDER WINS', `Row ${row.id} unexpected newWord=${newErt.word}`);
          assert.equal(
            extractWhichHoldsSide(krulText(row.verdict_raw).T),
            'DEFENDER',
            `Flipped row ${row.id} must have WHICH HOLDS: DEFENDER`,
          );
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

    assert.equal(flippedIds.length, 6, `Expected 6/18 flipped rows, got ${flippedIds.length}: ${flippedIds.join(',')}`);
    assert.equal(unchangedIds.length, 12, `Expected 12/18 untouched rows, got ${unchangedIds.length}`);
    assert.deepEqual(flippedIds, [...expectedFlippedIds]);

    // Synthetic Mode 1 ROUND TALLY replay over real stored Run 11 row 1398 (sol)
    const row1398 = allRows.find(r => r.id === 1398)!;
    const j1398Reasoning = krulText(row1398.verdict_raw).T;
    const withAllSplit = `${j1398Reasoning}\n\nROUND TALLY\nP1 (D1 vs C1): SPLIT -- BASIS: a fact that the quoted rows, read together, do not give.\nTALLY TOTAL: DEFENDER 0 | CHALLENGER 0 | SPLIT 1\nFINAL: DEFENDER`;
    const withChalMore = `${j1398Reasoning}\n\nROUND TALLY\nP1 (D1 vs C1): CHALLENGER -- BASIS: stronger.\nP2 (D2 vs C2): CHALLENGER -- BASIS: stronger.\nP3 (D3 vs C3): DEFENDER -- BASIS: stronger.\nTALLY TOTAL: DEFENDER 1 | CHALLENGER 2 | SPLIT 0\nFINAL: DEFENDER`;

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
    assert.equal(
      ert386(withChalMore, 'sol', {
        verdict_tag: 'HELD',
        defense_standing: 'SELF-SUPPORTED',
        challenge_standing: 'SELF-SUPPORTED',
        conceded_links: 0,
        challenger_conceded_links: 0,
      }).word,
      'UNDERDETERMINED',
      'Run 11 1398 with c > d tally on 0v0 HELD KEYSTONE STANDS must yield UNDERDETERMINED under Option A',
    );
  },
);

// ---------------------------------------------------------------------------
// WM-B7: SERVICE_VERSION 0.22.0, stages_persist Tie Notice, & 44/44 Vercel Mirror Parity
// ---------------------------------------------------------------------------
check(
  'WM-B7',
  'SERVICE_VERSION === 0.22.0, updated unbroken-chain tie notice in formatDebateMarkdown, & 44/44 Vercel mirror byte parity',
  () => {
    assert.equal(SERVICE_VERSION, '0.22.0');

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
    assert.ok(md.includes('Unbroken-chain tie rule (Wave M / Commitment 8)'));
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
