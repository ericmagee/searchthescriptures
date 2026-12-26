/**
 * Phase 253: Settled 6-Case Standing Labels + Shorter Count (WALL-19995 A + B, WALL-20000)
 *
 * Verifies:
 *   - All 6 settled standing cases symmetrically on BOTH Defender and Challenger:
 *       1. SELF-SUPPORTED (0 failed, 0 undecided)
 *       2. UNBROKEN (0 failed, >=1 undecided/unfinished)
 *       3. KEYSTONE HELD / KEYSTONE NOT CHALLENGED (1 non-keystone failed & side WINS)
 *       4. KEYSTONE BROKEN (only the keystone failed -- replaces COLLAPSED; still loses)
 *       5. COLLAPSED (2+ failed links or forfeit)
 *       6. ONE LINK FAILED (1 non-keystone failed & side does not win, or no keystone named)
 *   - Shorter link count: `<pressed_standing>/<total> LINKS SUSTAINED[, <not_challenged> NOT CHALLENGED]`
 *     (omitted when 0; conceded/failed link never counts as NOT CHALLENGED).
 *   - Every failure-chain reader handles BOTH `COLLAPSED` and `KEYSTONE BROKEN` identically:
 *     verdict_ledger.ts, contracts.ts, factual_appeal.ts, score_panel.ts, judgment.ts,
 *     stages_persist.ts, and vercel-dashboard/public/odv1.js.
 *   - Search-trap hygiene (`KEYSTONE BROKEN` vs `BROKEN`, `UNBROKEN` vs `BROKEN`).
 *   - SQL candidate files (`apply_standing_sql.sql`, `revert_standing_sql.sql`) include
 *     `'KEYSTONE BROKEN'` and pass structural/LF checks.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as crypto from 'node:crypto';
import * as vm from 'node:vm';

import {
  deriveSeatOutcome,
  renderLedgerMarkdown,
  parseLedgerDetailLine,
  formatStandingDisplay,
  resolveStandingForResult,
  isFailedChainStandingLabel,
  STANDING_KEYSTONE_BROKEN,
  type VerdictLedger,
} from '../core/verdict_ledger.ts';
import { evaluateOption1ChainSurvival } from '../core/contracts.ts';
import { scanSck624SelfCheck } from '../core/gate.ts';
import { checkStandingCountSync } from '../core/panel_cure_audit.ts';
import { runScorePanel } from '../handlers/score_panel.ts';
import { validateJudgmentOutput } from '../schemas/judgment.ts';
import { formatDebateMarkdown } from '../orchestrator/stages_persist.ts';
import type { DebateCheckpoint, JudgeSeatOutcome } from '../types.ts';

const REPO_ROOT = path.resolve(import.meta.dirname, '..', '..', '..', '..');
const ODV1_PATH = path.join(REPO_ROOT, 'vercel-dashboard', 'public', 'odv1.js');
const SQL_APPLY_PATH = path.join(REPO_ROOT, 'candidate', 'four_standing_labels', 'apply_standing_sql.sql');
const SQL_REVERT_PATH = path.join(REPO_ROOT, 'candidate', 'four_standing_labels', 'revert_standing_sql.sql');

function loadOdv1Vm() {
  const src = fs.readFileSync(ODV1_PATH, 'utf8');
  const sandbox: Record<string, unknown> = {
    TABS: [['challenger', 'Challenger']],
    setupCtl: () => {},
    loadTab: () => {},
    cur: 'odv1',
    clrErr: () => {},
    esc: (s: unknown) => String(s ?? ''),
    window: {},
    document: { getElementById: () => null },
  };
  vm.runInNewContext(src, sandbox);
  return {
    odLedgerDetail: sandbox.odLedgerDetail as (raw: string) => Record<string, unknown> | null,
    odJudgeWord: sandbox.odJudgeWord as (j: Record<string, unknown>) => string,
    odResolveKs: sandbox.odResolveKs as (ks: string | null, sideWon: boolean) => string,
    odResolveStand: sandbox.odResolveStand as (st: string | null, sideWon: boolean, ks?: string | null) => string,
    odFormatStand: sandbox.odFormatStand as (
      stand: string,
      sust: number | null,
      tot: number | null,
      ks: string | null,
      won: boolean,
      incDef: boolean,
      notChal?: number | null,
    ) => string,
  };
}

test('SSL-1: All 6 settled standing cases symmetrically on BOTH Defender and Challenger', () => {
  // Case 1: SELF-SUPPORTED (0 failed, 0 undecided) on both sides (including 1 unpressed link on DEF)
  const case1: VerdictLedger = {
    links: [
      { id: 'D1', side: 'DEFENDER', status: 'STANDS' },
      { id: 'D2', side: 'DEFENDER', status: 'STANDS', is_keystone: true },
      { id: 'D3', side: 'DEFENDER', status: 'STANDS' },
      { id: 'C1', side: 'CHALLENGER', status: 'STANDS' },
      { id: 'CK', side: 'CHALLENGER', status: 'STANDS', is_keystone: true },
    ],
    answer_checks: [],
    collisions: [
      { id: 'P1', def_link: 'D1', chal_link: null, verse: 'Matthew 1:18', grade: 'MEETS' },
      { id: 'P2', def_link: 'D2', chal_link: null, verse: 'Matthew 1:20', grade: 'MEETS' },
      { id: 'P3', def_link: null, chal_link: 'C1', verse: 'Romans 1:3', grade: 'MEETS' },
      { id: 'P4', def_link: null, chal_link: 'CK', verse: 'Acts 2:30', grade: 'MEETS' },
    ],
  };
  const d1 = deriveSeatOutcome(case1);
  assert.equal(d1.defense_standing, 'SELF-SUPPORTED');
  assert.equal(d1.challenge_standing, 'SELF-SUPPORTED');
  assert.equal(d1.def_links_summary?.sustained_links, 2);
  assert.equal(d1.def_links_summary?.not_challenged_links, 1);
  assert.equal(d1.chal_links_summary?.sustained_links, 2);
  assert.equal(d1.chal_links_summary?.not_challenged_links, 0);
  const md1 = renderLedgerMarkdown('sol', case1, d1);
  assert.ok(md1.includes('DEFENSE STANDING: SELF-SUPPORTED, 2/3 LINKS SUSTAINED, 1 NOT CHALLENGED:'));
  assert.ok(md1.includes('CHALLENGE STANDING: SELF-SUPPORTED, 2/2 LINKS SUSTAINED:'));
  assert.ok(!md1.includes('CHALLENGE STANDING: SELF-SUPPORTED, 2/2 LINKS SUSTAINED, 0 NOT CHALLENGED'));

  // Case 2: UNBROKEN (0 failed, >=1 undecided) on both sides
  const case2: VerdictLedger = {
    links: [
      { id: 'D1', side: 'DEFENDER', status: 'STANDS' },
      { id: 'D2', side: 'DEFENDER', status: 'STANDS', is_keystone: true },
      { id: 'C1', side: 'CHALLENGER', status: 'STANDS' },
      { id: 'CK', side: 'CHALLENGER', status: 'STANDS', is_keystone: true },
    ],
    answer_checks: [],
    collisions: [
      { id: 'P1', def_link: 'D1', chal_link: null, verse: 'Matthew 1:18', grade: 'UNDERDETERMINED' },
      { id: 'P2', def_link: null, chal_link: 'C1', verse: 'Romans 1:3', grade: 'UNDERDETERMINED' },
    ],
  };
  const d2 = deriveSeatOutcome(case2);
  assert.equal(d2.defense_standing, 'UNBROKEN');
  assert.equal(d2.challenge_standing, 'UNBROKEN');
  assert.equal(d2.def_links_summary?.sustained_links, 1);
  assert.equal(d2.def_links_summary?.not_challenged_links, 1);

  // Case 3a & 4 (DEF wins via CHAL keystone broken; DEF has 1 non-keystone failed + pressed keystone -> KEYSTONE HELD)
  const case3a4: VerdictLedger = {
    links: [
      { id: 'D1', side: 'DEFENDER', status: 'CONCEDED' },
      { id: 'D2', side: 'DEFENDER', status: 'STANDS', is_keystone: true },
      { id: 'C1', side: 'CHALLENGER', status: 'STANDS' },
      { id: 'C2', side: 'CHALLENGER', status: 'STANDS' },
      { id: 'CK', side: 'CHALLENGER', status: 'CONCEDED', is_keystone: true },
    ],
    answer_checks: [],
    collisions: [
      { id: 'P1', def_link: 'D2', chal_link: null, verse: 'Matthew 1:20', grade: 'MEETS' },
      { id: 'P2', def_link: null, chal_link: 'C1', verse: 'Romans 1:3', grade: 'MEETS' },
      // C2 is unpressed; CK is self-conceded with NO collision -> must NOT count as NOT CHALLENGED!
    ],
  };
  const d3a4 = deriveSeatOutcome(case3a4);
  assert.equal(d3a4.result_word, 'DEFENDER WINS');
  assert.equal(d3a4.verdict_tag, 'HELD');
  assert.equal(d3a4.defense_standing, 'KEYSTONE HELD');
  assert.equal(d3a4.challenge_standing, 'KEYSTONE BROKEN');
  assert.equal(d3a4.chal_keystone, 'BROKEN');
  assert.equal(d3a4.chal_keystone_status, 'BROKEN');
  assert.equal(d3a4.chal_links_summary?.sustained_links, 1);
  assert.equal(d3a4.chal_links_summary?.not_challenged_links, 1); // ONLY C2, NOT self-conceded CK!
  const md3a4 = renderLedgerMarkdown('sol', case3a4, d3a4);
  assert.ok(md3a4.includes('DEFENSE STANDING: KEYSTONE HELD, 1/2 LINKS SUSTAINED:'));
  assert.ok(md3a4.includes('CHALLENGE STANDING: KEYSTONE BROKEN, 1/3 LINKS SUSTAINED, 1 NOT CHALLENGED:'));
  assert.ok(md3a4.includes('CHALLENGER KEYSTONE: CK -- BROKEN'));
  assert.ok(!md3a4.includes('NOT PRESSED: CK'));

  // Case 3b & 4 mirror (CHAL wins via DEF keystone broken; CHAL has 1 non-keystone failed + UNPRESSED keystone -> KEYSTONE NOT CHALLENGED)
  const case3b4: VerdictLedger = {
    links: [
      { id: 'D1', side: 'DEFENDER', status: 'STANDS' },
      { id: 'D2', side: 'DEFENDER', status: 'CONCEDED', is_keystone: true },
      { id: 'C1', side: 'CHALLENGER', status: 'CONCEDED' },
      { id: 'C2', side: 'CHALLENGER', status: 'STANDS' },
      { id: 'CK', side: 'CHALLENGER', status: 'STANDS', is_keystone: true },
    ],
    answer_checks: [],
    collisions: [
      { id: 'P1', def_link: 'D1', chal_link: null, verse: 'Matthew 1:18', grade: 'MEETS' },
      { id: 'P2', def_link: null, chal_link: 'C2', verse: 'Romans 1:3', grade: 'MEETS' },
    ],
  };
  const d3b4 = deriveSeatOutcome(case3b4);
  assert.equal(d3b4.result_word, 'CHALLENGER WINS');
  assert.equal(d3b4.verdict_tag, 'BROKEN');
  assert.equal(d3b4.defense_standing, 'KEYSTONE BROKEN');
  assert.equal(d3b4.keystone, 'BROKEN');
  assert.equal(d3b4.challenge_standing, 'KEYSTONE NOT CHALLENGED');
  assert.equal(d3b4.chal_links_summary?.sustained_links, 1);
  assert.equal(d3b4.chal_links_summary?.not_challenged_links, 1);

  // Case 5: COLLAPSED (2+ failed links) on both sides -> UNDERDETERMINED
  const case5: VerdictLedger = {
    links: [
      { id: 'D1', side: 'DEFENDER', status: 'CONCEDED' },
      { id: 'D2', side: 'DEFENDER', status: 'CONCEDED', is_keystone: true },
      { id: 'D3', side: 'DEFENDER', status: 'STANDS' },
      { id: 'C1', side: 'CHALLENGER', status: 'CONCEDED' },
      { id: 'C2', side: 'CHALLENGER', status: 'UNFOOTED_L4' },
      { id: 'CK', side: 'CHALLENGER', status: 'STANDS', is_keystone: true },
    ],
    answer_checks: [],
    collisions: [
      { id: 'P1', def_link: 'D3', chal_link: null, verse: 'Matthew 1:18', grade: 'MEETS' },
    ],
  };
  const d5 = deriveSeatOutcome(case5);
  assert.equal(d5.defense_standing, 'COLLAPSED');
  assert.equal(d5.keystone, 'BROKEN');
  assert.equal(d5.challenge_standing, 'COLLAPSED');
  assert.equal(d5.chal_keystone_status, 'NOT CHALLENGED');
  assert.equal(d5.result_word, 'UNDERDETERMINED');
  const md5 = renderLedgerMarkdown('sol', case5, d5);
  // COLLAPSED must NOT duplicate "(KEYSTONE BROKEN)" on the standing header; keystone line carries KS=BROKEN
  assert.ok(md5.includes('DEFENSE STANDING: COLLAPSED, 1/3 LINKS SUSTAINED:'));
  assert.ok(!md5.includes('COLLAPSED, 1/3 LINKS SUSTAINED (KEYSTONE BROKEN)'));
  assert.ok(md5.includes('KEYSTONE: D2 -- BROKEN'));
  assert.ok(md5.includes('CHALLENGE STANDING: COLLAPSED, 0/3 LINKS SUSTAINED, 1 NOT CHALLENGED:'));

  // Case 6: ONE LINK FAILED (1 non-keystone failed & side does NOT win; never prints HELD on losing side)
  const case6DefWins: VerdictLedger = {
    links: [
      { id: 'D1', side: 'DEFENDER', status: 'STANDS' },
      { id: 'D2', side: 'DEFENDER', status: 'STANDS', is_keystone: true },
      { id: 'C1', side: 'CHALLENGER', status: 'CONCEDED' },
      { id: 'CK', side: 'CHALLENGER', status: 'STANDS', is_keystone: true },
    ],
    answer_checks: [],
    collisions: [
      { id: 'P1', def_link: 'D1', chal_link: null, verse: 'Matthew 1:18', grade: 'MEETS' },
      { id: 'P2', def_link: 'D2', chal_link: null, verse: 'Matthew 1:20', grade: 'MEETS' },
      { id: 'P3', def_link: null, chal_link: 'CK', verse: 'Acts 2:30', grade: 'MEETS' },
    ],
  };
  const d6a = deriveSeatOutcome(case6DefWins);
  assert.equal(d6a.result_word, 'DEFENDER WINS');
  assert.equal(d6a.challenge_standing, 'ONE LINK FAILED');
  assert.equal(d6a.chal_keystone_status, 'challenged, not broken');

  // Case 6 on Defender: 1 non-keystone failed and NO keystone named -> ONE LINK FAILED (no keystone to declare HELD)
  const case6DefNoKs: VerdictLedger = {
    links: [
      { id: 'D1', side: 'DEFENDER', status: 'CONCEDED' },
      { id: 'D2', side: 'DEFENDER', status: 'STANDS' },
      { id: 'C1', side: 'CHALLENGER', status: 'STANDS' },
      { id: 'CK', side: 'CHALLENGER', status: 'STANDS', is_keystone: true },
    ],
    answer_checks: [],
    collisions: [
      { id: 'P1', def_link: 'D2', chal_link: null, verse: 'Matthew 1:20', grade: 'MEETS' },
      { id: 'P2', def_link: null, chal_link: 'C1', verse: 'Romans 1:3', grade: 'MEETS' },
      { id: 'P3', def_link: null, chal_link: 'CK', verse: 'Acts 2:30', grade: 'MEETS' },
    ],
  };
  const d6b = deriveSeatOutcome(case6DefNoKs);
  assert.equal(d6b.result_word, 'DEFENDER WINS');
  assert.equal(d6b.defense_standing, 'ONE LINK FAILED');
  assert.equal(d6b.def_links_summary?.no_keystone_named, true);
  assert.equal(d6b.challenge_standing, 'SELF-SUPPORTED');

  // Case 6 on losing Challenger with 1 non-keystone failed while Defender also has 1 non-keystone failed (Defender wins under Ruling 185)
  const case6OneEach: VerdictLedger = {
    links: [
      { id: 'D1', side: 'DEFENDER', status: 'CONCEDED' },
      { id: 'D2', side: 'DEFENDER', status: 'STANDS', is_keystone: true },
      { id: 'C1', side: 'CHALLENGER', status: 'CONCEDED' },
      { id: 'CK', side: 'CHALLENGER', status: 'STANDS', is_keystone: true },
    ],
    answer_checks: [],
    collisions: [
      { id: 'P1', def_link: 'D2', chal_link: null, verse: 'Matthew 1:20', grade: 'MEETS' },
      { id: 'P2', def_link: null, chal_link: 'CK', verse: 'Acts 2:30', grade: 'MEETS' },
    ],
  };
  const d6c = deriveSeatOutcome(case6OneEach);
  assert.equal(d6c.result_word, 'DEFENDER WINS');
  assert.equal(d6c.defense_standing, 'KEYSTONE HELD');
  assert.equal(d6c.challenge_standing, 'ONE LINK FAILED');
  assert.equal(d6c.chal_keystone_status, 'challenged, not broken');
});

test('SSL-2: KEYSTONE BROKEN treated identically to COLLAPSED across every downstream reader + odv1.js + transcript', () => {
  assert.equal(STANDING_KEYSTONE_BROKEN, 'KEYSTONE BROKEN');
  assert.equal(isFailedChainStandingLabel('COLLAPSED'), true);
  assert.equal(isFailedChainStandingLabel('KEYSTONE BROKEN'), true);
  assert.equal(isFailedChainStandingLabel('UNBROKEN'), false);
  assert.equal(isFailedChainStandingLabel('ONE LINK FAILED'), false);

  // Build two real rendered ledgers: DEF KEYSTONE BROKEN (CHAL WINS) and CHAL KEYSTONE BROKEN (DEF WINS)
  const defKsBrokenLedger: VerdictLedger = {
    links: [
      { id: 'D1', side: 'DEFENDER', status: 'STANDS' },
      { id: 'D2', side: 'DEFENDER', status: 'CONCEDED', is_keystone: true },
      { id: 'C1', side: 'CHALLENGER', status: 'STANDS' },
      { id: 'CK', side: 'CHALLENGER', status: 'STANDS', is_keystone: true },
    ],
    answer_checks: [],
    collisions: [
      { id: 'P1', def_link: 'D1', chal_link: null, verse: 'Matthew 1:18', grade: 'MEETS' },
      { id: 'P2', def_link: null, chal_link: 'C1', verse: 'Romans 1:3', grade: 'MEETS' },
    ],
  };
  const dDefKb = deriveSeatOutcome(defKsBrokenLedger);
  const mdDefKb = renderLedgerMarkdown('sol', defKsBrokenLedger, dDefKb);

  // parseLedgerDetailLine round-trip
  const parsed = parseLedgerDetailLine(mdDefKb);
  assert.ok(parsed);
  assert.equal(parsed!.def_standing, 'KEYSTONE BROKEN');
  assert.equal(parsed!.keystone, 'BROKEN');
  assert.equal(parsed!.def_sustained_links, 1);
  assert.equal(parsed!.def_total_links, 2);
  assert.equal(parsed!.def_not_challenged_links, undefined);
  assert.equal(parsed!.chal_standing, 'SELF-SUPPORTED');
  assert.equal(parsed!.chal_sustained_links, 1);
  assert.equal(parsed!.chal_total_links, 2);
  assert.equal(parsed!.chal_not_challenged_links, 1);

  // Schema validator accepts KEYSTONE BROKEN on both sides
  const sc1 = validateJudgmentOutput({
    seat: 'sol',
    verdict_tag: 'BROKEN',
    points_at_issue: [],
    collision_points: [],
    answer_checks: [],
    collisions: [],
    premises: [],
    keystone: { link_id: 'D2', status: 'BROKEN', reason: 'Keystone conceded' },
    standing: { defense: 'KEYSTONE BROKEN', challenge: 'SELF-SUPPORTED', which_holds: 'CHALLENGER' },
    result: { verdict: 'CHALLENGER WINS', reason: 'Defender keystone broken' },
    conceded_links: 1,
    challenger_conceded_links: 0,
  });
  assert.equal(sc1.valid, true, `Schema must accept KEYSTONE BROKEN: ${sc1.errors.join('; ')}`);

  // contracts.ts evaluateOption1ChainSurvival treats KEYSTONE BROKEN identically to COLLAPSED
  const cohDefKb = evaluateOption1ChainSurvival({
    verdict: 'BROKEN',
    defenseStanding: 'KEYSTONE BROKEN',
    challengeStanding: 'SELF-SUPPORTED',
    defenderConceded: 1,
    challengerConceded: 0,
    keyState: 'BROKEN',
  });
  assert.equal(cohDefKb.defCollapsed, true);
  assert.equal(cohDefKb.chalCollapsed, false);
  assert.equal(cohDefKb.word, 'CHALLENGER WINS');
  const cohChalKb = evaluateOption1ChainSurvival({
    verdict: 'HELD',
    defenseStanding: 'SELF-SUPPORTED',
    challengeStanding: 'KEYSTONE BROKEN',
    defenderConceded: 0,
    challengerConceded: 1,
    keyState: 'STANDS',
  });
  assert.equal(cohChalKb.defCollapsed, false);
  assert.equal(cohChalKb.chalCollapsed, true);
  assert.equal(cohChalKb.word, 'DEFENDER WINS');

  // score_panel.ts scores DEF KEYSTONE BROKEN -> CHALLENGER PREVAILS 3-0
  const seatObj: JudgeSeatOutcome = {
    seat: 'sol',
    pool_seat: 'sol',
    fam: 'openai',
    api_model: 'gpt-6.1-sol',
    role: 'panel',
    raw_text: mdDefKb,
    verdict_tag: dDefKb.verdict_tag,
    framework_verdict: dDefKb.verdict_tag,
    defense_standing: dDefKb.defense_standing,
    challenge_standing: dDefKb.challenge_standing,
    conceded_links: dDefKb.def_breakdown.total,
    challenger_conceded_links: dDefKb.chal_breakdown.total,
    engine_result_word: dDefKb.result_word,
    derived_outcome: dDefKb,
    finish_reason: 'stop',
    drv_items: [],
    drv_uncured: 0,
    cure_skipped_trial_only: false,
    cure_llm_called: false,
    fum_called: false,
    removed: false,
    removed_reason: null,
    audit_marks: [],
    verdict_raw_before_cure: mdDefKb,
    conversation_messages: [],
  };
  const scored = runScorePanel({
    judgments: [seatObj, { ...seatObj, seat: 'chatgpt' }, { ...seatObj, seat: 'spark' }],
  });
  assert.equal(scored.outcome, 'CHALLENGER PREVAILS');
  assert.equal(scored.panel_verdict, 'BROKEN');
  assert.equal(scored.panel_split, '3-0');

  // stages_persist.ts renders KEYSTONE BROKEN, ", 1 NOT CHALLENGED", and updated 6-case reader note
  const cpMock = {
    run_token: 'ODV1-ssl-test',
    request: {
      topic: 'Test topic',
      defender: { engine: 'sonnet', profile: 'oracle', api_model: 'claude-sonnet-5-6' },
      challenger: { engine: 'sonnet', profile: 'plain', api_model: 'claude-sonnet-5-6' },
    },
    rounds: { CR1: 'd1', DR1: 'c1', CR2: 'd2', DR2: 'c2', CR3: 'd3', DR3: 'c3', CR4: 'd4', DR4: 'c4' },
    panel_judgments: [seatObj, { ...seatObj, seat: 'chatgpt' }, { ...seatObj, seat: 'spark' }],
    alt1_judgments: [],
    alt2_judgments: [],
    alt3_judgments: [],
    enforcer_log: [],
    score_result: scored,
    grounding_summary: { citations_found: 0, l2_words_checked: 0 },
  } as unknown as DebateCheckpoint;
  const transcript = formatDebateMarkdown(cpMock);
  assert.ok(transcript.includes('DEF KEYSTONE BROKEN, 1/2 LINKS SUSTAINED'));
  assert.ok(transcript.includes('CHAL SELF-SUPPORTED, 1/2 LINKS SUSTAINED, 1 NOT CHALLENGED'));
  assert.ok(transcript.includes('**KEYSTONE BROKEN:**'));
  assert.ok(transcript.includes('**ONE LINK FAILED:**'));
  assert.ok(transcript.includes('NOT CHALLENGED'));

  // Dashboard odv1.js VM parity
  const { odLedgerDetail, odJudgeWord, odFormatStand } = loadOdv1Vm();
  const odv1Detail = odLedgerDetail(mdDefKb);
  assert.ok(odv1Detail);
  assert.equal(odv1Detail!.def_standing, 'KEYSTONE BROKEN');
  assert.equal(odv1Detail!.def_sustained_links, 1);
  assert.equal(odv1Detail!.def_total_links, 2);
  assert.equal(odv1Detail!.def_not_challenged_links, null);
  assert.equal(odv1Detail!.chal_not_challenged_links, 1);
  assert.equal(
    odJudgeWord({
      verdict_raw: mdDefKb,
      verdict_tag: 'BROKEN',
      defense_standing: 'KEYSTONE BROKEN',
      challenge_standing: 'SELF-SUPPORTED',
      conceded_links: 1,
      challenger_conceded_links: 0,
    }),
    'CHALLENGER WINS',
  );
  // Both sides KEYSTONE BROKEN -> UNDERDETERMINED
  assert.equal(
    odJudgeWord({
      verdict_raw: '',
      verdict_tag: 'BROKEN',
      defense_standing: 'KEYSTONE BROKEN',
      challenge_standing: 'KEYSTONE BROKEN',
      conceded_links: 1,
      challenger_conceded_links: 1,
    }),
    'UNDERDETERMINED',
  );
  // Legacy stored UNPROVEN row preserves winner (NO old UNPROVEN -> UNDERDETERMINED override)
  assert.equal(
    odJudgeWord({
      verdict_raw: 'RESULT: DEFENDER WINS\n[LEDGER DETAIL -- v0.73.0 | DEF UNPROVEN (breaks=0, unfooted=0, conceded=0, narrow_cap=0, KS=STANDS) | CHAL PROP-DEPENDENT (breaks=0, unfooted=0, conceded=1, narrow_cap=0)]',
      verdict_tag: 'HELD',
      defense_standing: 'UNPROVEN',
      challenge_standing: 'PROP-DEPENDENT',
      conceded_links: 0,
      challenger_conceded_links: 1,
    }),
    'DEFENDER WINS',
  );
  assert.equal(
    odFormatStand('KEYSTONE BROKEN', 4, 5, 'BROKEN', false, false, 0),
    'KEYSTONE BROKEN, 4/5 LINKS SUSTAINED',
  );
  assert.equal(
    odFormatStand('UNBROKEN', 4, 5, 'HELD', true, false, 1),
    'UNBROKEN, 4/5 LINKS SUSTAINED, 1 NOT CHALLENGED',
  );
  assert.equal(
    odFormatStand('KEYSTONE BROKEN', 4, 5, 'BROKEN', false, true, 0),
    'KEYSTONE BROKEN, 4/5 LINKS SUSTAINED: only the keystone failed.',
  );
});

test('SSL-3: formatStandingDisplay and SQL candidate files hygiene', () => {
  assert.equal(
    formatStandingDisplay('KEYSTONE BROKEN', { sustainedLinks: 4, totalLinks: 5, notChallengedLinks: 0, keystoneFailed: true, includeDefinition: false }),
    'KEYSTONE BROKEN, 4/5 LINKS SUSTAINED',
  );
  assert.equal(
    formatStandingDisplay('KEYSTONE BROKEN', { sustainedLinks: 4, totalLinks: 5, notChallengedLinks: 0, keystoneFailed: true, includeDefinition: true }),
    'KEYSTONE BROKEN, 4/5 LINKS SUSTAINED: only the keystone failed.',
  );
  assert.equal(
    formatStandingDisplay('KEYSTONE BROKEN', { sustainedLinks: 3, totalLinks: 5, notChallengedLinks: 1, keystoneFailed: true, includeDefinition: false }),
    'KEYSTONE BROKEN, 3/5 LINKS SUSTAINED, 1 NOT CHALLENGED',
  );
  assert.equal(
    formatStandingDisplay('COLLAPSED', { sustainedLinks: 3, totalLinks: 5, notChallengedLinks: 0, keystoneFailed: true, includeDefinition: false }),
    'COLLAPSED, 3/5 LINKS SUSTAINED',
  );

  const applySql = fs.readFileSync(SQL_APPLY_PATH, 'utf8');
  const revertSql = fs.readFileSync(SQL_REVERT_PATH, 'utf8');
  assert.ok(!applySql.includes('\r'), 'apply_standing_sql.sql must be LF-only');
  assert.ok(!revertSql.includes('\r'), 'revert_standing_sql.sql must be LF-only');
  assert.ok(!/[\u2014\u2013]/.test(applySql), 'apply_standing_sql.sql must have zero em/en dashes');
  assert.ok(!/[\u2014\u2013]/.test(revertSql), 'revert_standing_sql.sql must have zero em/en dashes');
  const kbMatches = applySql.match(/'KEYSTONE BROKEN'/g) ?? [];
  assert.ok(kbMatches.length >= 8, `apply_standing_sql.sql must list 'KEYSTONE BROKEN' in all 8 standing IN lists (found ${kbMatches.length})`);

  // Programmatic LF prosrc MD5 readback verification for both apply and revert SQL files
  const extractBodies = (sql: string): Record<string, string> => {
    const out: Record<string, string> = {};
    const norm = sql.replace(/\r\n/g, '\n');
    const re = /CREATE OR REPLACE FUNCTION public\.([a-z0-9_]+)\([\s\S]*?AS \$function\$(\n[\s\S]*?)\$function\$;/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(norm)) !== null) {
      out[m[1]] = crypto.createHash('md5').update(m[2]).digest('hex');
    }
    return out;
  };
  const applyMd5s = extractBodies(applySql);
  assert.equal(applyMd5s.aggregate_debate_panel, '2813ad6b7e6f1492f945e1d4050a142d');
  assert.equal(applyMd5s.judge_seat_parse_history, 'a405fbb8a7e8c6066f755f433362672b');
  assert.ok(applySql.includes(`-- Expected aggregate_debate_panel prosrc_md5_lf: ${applyMd5s.aggregate_debate_panel}`));
  assert.ok(applySql.includes(`-- Expected judge_seat_parse_history prosrc_md5_lf: ${applyMd5s.judge_seat_parse_history}`));

  const revertMd5s = extractBodies(revertSql);
  assert.equal(revertMd5s.aggregate_debate_panel, '7ad9a15a6c1eea1211e2b9a2bb41937f');
  assert.equal(revertMd5s.judge_seat_parse_history, '3b66b0d73806af3ac013572e8e42b2cb');
});

test('SSL-4: Regression locks for null/omitted ks, 1-link KEYSTONE BROKEN gate/audit, and excess-narrowing/unpressed-unfinished partitions', () => {
  // Defect 1 (odv1.js): null/omitted ks preserves winning KEYSTONE HELD / KEYSTONE NOT CHALLENGED; explicit 'NONE' downgrades to ONE LINK FAILED
  const { odFormatStand } = loadOdv1Vm();
  assert.equal(odFormatStand('KEYSTONE HELD', null, null, null, true, false), 'KEYSTONE HELD');
  assert.equal(odFormatStand('KEYSTONE NOT CHALLENGED', null, null, null, true, false), 'KEYSTONE NOT CHALLENGED');
  assert.equal(odFormatStand('KEYSTONE HELD', null, null, 'NONE', true, false), 'ONE LINK FAILED');
  assert.equal(odFormatStand('KEYSTONE HELD', null, null, null, false, false), 'ONE LINK FAILED');

  // Defect 2 (verdict_ledger.ts + stages_persist.ts): winning seat without [LEDGER DETAIL] / derived_outcome preserves KEYSTONE HELD
  assert.equal(resolveStandingForResult('KEYSTONE HELD', true, null), 'KEYSTONE HELD');
  assert.equal(resolveStandingForResult('KEYSTONE NOT CHALLENGED', true, undefined), 'KEYSTONE NOT CHALLENGED');
  assert.equal(resolveStandingForResult('KEYSTONE HELD', true, 'NONE'), 'ONE LINK FAILED');
  const bareWinSeat: JudgeSeatOutcome = {
    seat: 'sol',
    pool_seat: 'sol',
    fam: 'openai',
    api_model: 'gpt-6.1-sol',
    role: 'panel',
    raw_text: 'RESULT: DEFENDER WINS',
    verdict_tag: 'HELD',
    framework_verdict: 'HELD',
    defense_standing: 'KEYSTONE HELD',
    challenge_standing: 'COLLAPSED',
    conceded_links: 1,
    challenger_conceded_links: 2,
    engine_result_word: 'DEFENDER WINS',
    finish_reason: 'stop',
    drv_items: [],
    drv_uncured: 0,
    cure_skipped_trial_only: false,
    cure_llm_called: false,
    fum_called: false,
    removed: false,
    removed_reason: null,
    audit_marks: [],
    verdict_raw_before_cure: 'RESULT: DEFENDER WINS',
    conversation_messages: [],
  };
  const bareScored = runScorePanel({
    judgments: [bareWinSeat, { ...bareWinSeat, seat: 'chatgpt' }, { ...bareWinSeat, seat: 'spark' }],
  });
  const bareCp = {
    run_token: 'ODV1-bare-ks',
    request: {
      topic: 'Bare winning seat test',
      defender: { engine: 'sonnet', profile: 'oracle', api_model: 'claude-sonnet-5-6' },
      challenger: { engine: 'sonnet', profile: 'plain', api_model: 'claude-sonnet-5-6' },
    },
    rounds: { CR1: 'd1', DR1: 'c1', CR2: 'd2', DR2: 'c2', CR3: 'd3', DR3: 'c3', CR4: 'd4', DR4: 'c4' },
    panel_judgments: [bareWinSeat, { ...bareWinSeat, seat: 'chatgpt' }, { ...bareWinSeat, seat: 'spark' }],
    alt1_judgments: [],
    alt2_judgments: [],
    alt3_judgments: [],
    enforcer_log: [],
    score_result: bareScored,
    grounding_summary: { citations_found: 0, l2_words_checked: 0 },
  } as unknown as DebateCheckpoint;
  const bareMd = formatDebateMarkdown(bareCp);
  assert.ok(bareMd.includes('DEF KEYSTONE HELD'), 'formatDebateMarkdown must preserve KEYSTONE HELD when ks metadata is omitted');
  assert.ok(!bareMd.includes('DEF ONE LINK FAILED'), 'formatDebateMarkdown must not downgrade winning KEYSTONE HELD to ONE LINK FAILED');

  // Defect 4 (gate.ts + panel_cure_audit.ts): 1-link chain (L=1, c=1) with KEYSTONE BROKEN produces 0 false E-GCA mismatches
  const oneLinkText = [
    'VERDICT: BROKEN',
    'RESULT: CHALLENGER WINS',
    'KEYSTONE: D1 -- BROKEN',
    'CONCEDED LINKS: 1',
    'DEFENSE STANDING: KEYSTONE BROKEN (L=1 c=1)',
    'CHALLENGER CONCEDED LINKS: 0',
    'CHALLENGE STANDING: SELF-SUPPORTED (L=1 c=0)',
  ].join('\n');
  assert.equal(checkStandingCountSync(oneLinkText).length, 0, 'panel_cure_audit.ts checkStandingCountSync must accept KEYSTONE BROKEN on L=1 c=1');
  const sckGca = scanSck624SelfCheck(oneLinkText).filter(x => x.rule === 'E-GCA');
  assert.equal(sckGca.length, 0, `gate.ts scanSck624SelfCheck must emit 0 E-GCA mismatches on KEYSTONE BROKEN L=1 c=1 (got ${JSON.stringify(sckGca)})`);

  // Defect 5a: 5 unpressed NARROWED_SPARED links -> bd.total=3, not_challenged=2, sustained=0 (exact partition: 0+3+2=5)
  const fiveUnpressedNarrow: VerdictLedger = {
    links: [
      { id: 'D1', side: 'DEFENDER', status: 'NARROWED_SPARED' },
      { id: 'D2', side: 'DEFENDER', status: 'NARROWED_SPARED' },
      { id: 'D3', side: 'DEFENDER', status: 'NARROWED_SPARED' },
      { id: 'D4', side: 'DEFENDER', status: 'NARROWED_SPARED' },
      { id: 'D5', side: 'DEFENDER', status: 'NARROWED_SPARED', is_keystone: true },
      { id: 'C1', side: 'CHALLENGER', status: 'STANDS', is_keystone: true },
    ],
    answer_checks: [],
    collisions: [],
  };
  const d5a = deriveSeatOutcome(fiveUnpressedNarrow);
  assert.equal(d5a.def_breakdown.narrow_cap, 3);
  assert.equal(d5a.def_breakdown.total, 3);
  assert.equal(d5a.def_links_summary?.total_links, 5);
  assert.equal(d5a.def_links_summary?.not_challenged_links, 2);
  assert.equal(d5a.def_links_summary?.sustained_links, 0);

  // Defect 5a-2: 3 narrowed links (2 pressed, 1 unpressed) + 2 standing pressed -> exact partition sustained + bd.total + nc === 5
  const threeNarrowMixed: VerdictLedger = {
    links: [
      { id: 'D1', side: 'DEFENDER', status: 'NARROWED_SPARED' },
      { id: 'D2', side: 'DEFENDER', status: 'NARROWED_SPARED' },
      { id: 'D3', side: 'DEFENDER', status: 'NARROWED_SPARED' },
      { id: 'D4', side: 'DEFENDER', status: 'STANDS' },
      { id: 'D5', side: 'DEFENDER', status: 'STANDS', is_keystone: true },
      { id: 'C1', side: 'CHALLENGER', status: 'STANDS', is_keystone: true },
    ],
    answer_checks: [],
    collisions: [
      { id: 'P1', def_link: 'D1', chal_link: null, verse: 'Matthew 1:18', grade: 'MEETS' },
      { id: 'P2', def_link: 'D2', chal_link: null, verse: 'Matthew 1:19', grade: 'MEETS' },
      { id: 'P3', def_link: 'D4', chal_link: null, verse: 'Matthew 1:20', grade: 'MEETS' },
      { id: 'P4', def_link: 'D5', chal_link: null, verse: 'Luke 1:35', grade: 'MEETS' },
    ],
  };
  const d5a2 = deriveSeatOutcome(threeNarrowMixed);
  assert.equal(d5a2.def_breakdown.narrow_cap, 1);
  assert.equal(d5a2.def_links_summary?.not_challenged_links, 0);
  assert.equal(d5a2.def_links_summary?.sustained_links, 4);
  assert.equal(
    (d5a2.def_links_summary?.sustained_links ?? 0) + d5a2.def_breakdown.total + (d5a2.def_links_summary?.not_challenged_links ?? 0),
    d5a2.def_links_summary?.total_links,
  );

  // Defect 5b: unpressed UNREADABLE link D2 alongside pressed D1, D3 -> open=['D2'], not_pressed=[] (disjoint for display per WALL-17728 R3), nc=1, sustained=2
  const unpressedUnreadable: VerdictLedger = {
    links: [
      { id: 'D1', side: 'DEFENDER', status: 'STANDS' },
      { id: 'D2', side: 'DEFENDER', status: 'UNREADABLE' as any },
      { id: 'D3', side: 'DEFENDER', status: 'STANDS', is_keystone: true },
      { id: 'C1', side: 'CHALLENGER', status: 'STANDS', is_keystone: true },
    ],
    answer_checks: [],
    collisions: [
      { id: 'P1', def_link: 'D1', chal_link: null, verse: 'Matthew 1:18', grade: 'MEETS' },
      { id: 'P2', def_link: 'D3', chal_link: null, verse: 'Matthew 1:20', grade: 'MEETS' },
    ],
  };
  const d5b = deriveSeatOutcome(unpressedUnreadable);
  assert.deepEqual(d5b.def_links_summary?.open_links, ['D2']);
  assert.deepEqual(d5b.def_links_summary?.not_pressed_links, []);
  assert.equal(d5b.def_links_summary?.not_challenged_links, 1);
  assert.equal(d5b.def_links_summary?.sustained_links, 2);
});

test('SSL-5: WALL-20042 mends (B: keystone UNFOOTED_L4 / 3rd narrowing -> ONE LINK FAILED + NO FOOTING / NARROWED (EXCESS); D1: last-Defender fallback; D2: winning Challenger no-keystone omits losing definition)', () => {
  const { odFormatStand, odLedgerDetail, odResolveKs, odResolveStand, odJudgeWord } = loadOdv1Vm();

  // B1: Defender keystone D5 is the ONLY failed link via UNFOOTED_L4 (pressed) -> ONE LINK FAILED + NO FOOTING, never KEYSTONE HELD, no false definition
  const defKsUnfootedPressed: VerdictLedger = {
    links: [
      { id: 'D1', side: 'DEFENDER', status: 'STANDS' },
      { id: 'D2', side: 'DEFENDER', status: 'STANDS' },
      { id: 'D5', side: 'DEFENDER', status: 'UNFOOTED_L4', is_keystone: true },
      { id: 'C1', side: 'CHALLENGER', status: 'STANDS', is_keystone: true },
    ],
    answer_checks: [],
    collisions: [
      { id: 'P1', def_link: 'D1', chal_link: null, verse: 'Matthew 1:18', grade: 'MEETS' },
      { id: 'P2', def_link: 'D2', chal_link: null, verse: 'Matthew 1:19', grade: 'MEETS' },
      { id: 'P3', def_link: 'D5', chal_link: null, verse: 'Matthew 1:20', grade: 'MEETS' },
      { id: 'P4', def_link: null, chal_link: 'C1', verse: 'Romans 1:3', grade: 'MEETS' },
    ],
  };
  const dB1 = deriveSeatOutcome(defKsUnfootedPressed);
  assert.equal(dB1.result_word, 'DEFENDER WINS');
  assert.equal(dB1.defense_standing, 'ONE LINK FAILED');
  assert.equal(dB1.keystone_status, 'NO FOOTING');
  const mdB1 = renderLedgerMarkdown('sol', defKsUnfootedPressed, dB1);
  assert.ok(mdB1.includes('KEYSTONE: D5 -- NO FOOTING'));
  assert.ok(mdB1.includes('DEFENSE STANDING: ONE LINK FAILED, 2/3 LINKS SUSTAINED -- 1 FAILED: D5'));
  assert.ok(!mdB1.includes('KEYSTONE HELD'));
  assert.ok(!mdB1.includes('not the keystone'));
  assert.ok(!mdB1.includes('and the side did not win'));
  const ldB1 = parseLedgerDetailLine(mdB1);
  assert.equal(ldB1?.keystone, 'NO FOOTING');
  assert.equal(ldB1?.def_standing, 'ONE LINK FAILED');
  const odvLdB1 = odLedgerDetail(mdB1);
  assert.equal(odvLdB1?.keystone, 'NO FOOTING');
  assert.equal(odResolveKs('NO FOOTING', true), 'NO FOOTING');
  assert.equal(odResolveStand('ONE LINK FAILED', true, 'NO FOOTING'), 'ONE LINK FAILED');
  assert.equal(odResolveStand('KEYSTONE HELD', true, 'NO FOOTING'), 'ONE LINK FAILED');
  assert.equal(odFormatStand('ONE LINK FAILED', 2, 3, 'NO FOOTING', true, true, 0), 'ONE LINK FAILED, 2/3 LINKS SUSTAINED');
  assert.equal(odJudgeWord({ verdict_raw: mdB1 }), 'DEFENDER WINS');

  // B2: Defender keystone D5 is the ONLY failed link via UNFOOTED_L4 (unpressed) -> ONE LINK FAILED + NO FOOTING, never KEYSTONE NOT CHALLENGED
  const defKsUnfootedUnpressed: VerdictLedger = {
    links: [
      { id: 'D1', side: 'DEFENDER', status: 'STANDS' },
      { id: 'D5', side: 'DEFENDER', status: 'UNFOOTED_L4', is_keystone: true },
      { id: 'C1', side: 'CHALLENGER', status: 'STANDS', is_keystone: true },
    ],
    answer_checks: [],
    collisions: [
      { id: 'P1', def_link: 'D1', chal_link: null, verse: 'Matthew 1:18', grade: 'MEETS' },
      { id: 'P2', def_link: null, chal_link: 'C1', verse: 'Romans 1:3', grade: 'MEETS' },
    ],
  };
  const dB2 = deriveSeatOutcome(defKsUnfootedUnpressed);
  assert.equal(dB2.result_word, 'DEFENDER WINS');
  assert.equal(dB2.defense_standing, 'ONE LINK FAILED');
  assert.equal(dB2.keystone_status, 'NO FOOTING');
  const mdB2 = renderLedgerMarkdown('sol', defKsUnfootedUnpressed, dB2);
  assert.ok(mdB2.includes('KEYSTONE: D5 -- NO FOOTING'));
  assert.ok(!mdB2.includes('KEYSTONE NOT CHALLENGED'));
  assert.ok(!mdB2.includes('not the keystone'));

  // B3: Defender keystone D5 is the 3rd narrowing (D1, D2, D5 NARROWED_SPARED) -> ONE LINK FAILED + NARROWED (EXCESS), never KEYSTONE HELD/NOT CHALLENGED
  const defKsThirdNarrowing: VerdictLedger = {
    links: [
      { id: 'D1', side: 'DEFENDER', status: 'NARROWED_SPARED' },
      { id: 'D2', side: 'DEFENDER', status: 'NARROWED_SPARED' },
      { id: 'D5', side: 'DEFENDER', status: 'NARROWED_SPARED', is_keystone: true },
      { id: 'C1', side: 'CHALLENGER', status: 'STANDS', is_keystone: true },
    ],
    answer_checks: [],
    collisions: [
      { id: 'P1', def_link: 'D1', chal_link: null, verse: 'Matthew 1:18', grade: 'MEETS' },
      { id: 'P2', def_link: 'D2', chal_link: null, verse: 'Matthew 1:19', grade: 'MEETS' },
      { id: 'P3', def_link: 'D5', chal_link: null, verse: 'Matthew 1:20', grade: 'MEETS' },
      { id: 'P4', def_link: null, chal_link: 'C1', verse: 'Romans 1:3', grade: 'MEETS' },
    ],
  };
  const dB3 = deriveSeatOutcome(defKsThirdNarrowing);
  assert.equal(dB3.result_word, 'DEFENDER WINS');
  assert.equal(dB3.defense_standing, 'ONE LINK FAILED');
  assert.equal(dB3.keystone_status, 'NARROWED (EXCESS)');
  const mdB3 = renderLedgerMarkdown('sol', defKsThirdNarrowing, dB3);
  assert.ok(mdB3.includes('KEYSTONE: D5 -- NARROWED (EXCESS)'));
  assert.ok(!mdB3.includes('KEYSTONE HELD'));
  assert.ok(!mdB3.includes('KEYSTONE NOT CHALLENGED'));
  assert.ok(!mdB3.includes('not the keystone'));
  assert.equal(parseLedgerDetailLine(mdB3)?.keystone, 'NARROWED (EXCESS)');
  assert.equal(odLedgerDetail(mdB3)?.keystone, 'NARROWED (EXCESS)');
  assert.equal(odFormatStand('ONE LINK FAILED', 2, 3, 'NARROWED (EXCESS)', true, true, 0), 'ONE LINK FAILED, 2/3 LINKS SUSTAINED');

  // B4: Symmetric Challenger keystone CK UNFOOTED_L4 alone (losing Challenger) -> ONE LINK FAILED + NO FOOTING, no "not the keystone"
  const chalKsUnfooted: VerdictLedger = {
    links: [
      { id: 'D1', side: 'DEFENDER', status: 'STANDS', is_keystone: true },
      { id: 'C1', side: 'CHALLENGER', status: 'STANDS' },
      { id: 'CK', side: 'CHALLENGER', status: 'UNFOOTED_L4', is_keystone: true },
    ],
    answer_checks: [],
    collisions: [
      { id: 'P1', def_link: 'D1', chal_link: null, verse: 'Matthew 1:20', grade: 'MEETS' },
      { id: 'P2', def_link: null, chal_link: 'C1', verse: 'Romans 1:3', grade: 'MEETS' },
    ],
  };
  const dB4 = deriveSeatOutcome(chalKsUnfooted);
  assert.equal(dB4.result_word, 'DEFENDER WINS');
  assert.equal(dB4.challenge_standing, 'ONE LINK FAILED');
  assert.equal(dB4.chal_keystone_status, 'NO FOOTING');
  const mdB4 = renderLedgerMarkdown('sol', chalKsUnfooted, dB4);
  assert.ok(mdB4.includes('CHALLENGER KEYSTONE: CK -- NO FOOTING'));
  assert.ok(!mdB4.includes('not the keystone'));
  assert.equal(odFormatStand('ONE LINK FAILED', 1, 2, 'NO FOOTING', false, true, 0), 'ONE LINK FAILED, 1/2 LINKS SUSTAINED');

  // D1: Old fallback taking the last Defender link as keystone for RESULT when no link is marked is_keystone
  const defNoMarkLastBreaks: VerdictLedger = {
    links: [
      { id: 'D1', side: 'DEFENDER', status: 'STANDS' },
      { id: 'D2', side: 'DEFENDER', status: 'STANDS' },
      { id: 'D3', side: 'DEFENDER', status: 'CONCEDED' },
      { id: 'C1', side: 'CHALLENGER', status: 'STANDS', is_keystone: true },
    ],
    answer_checks: [],
    collisions: [
      { id: 'P1', def_link: 'D1', chal_link: null, verse: 'Matthew 1:18', grade: 'MEETS' },
      { id: 'P2', def_link: null, chal_link: 'C1', verse: 'Romans 1:3', grade: 'MEETS' },
    ],
  };
  const dD1 = deriveSeatOutcome(defNoMarkLastBreaks);
  assert.equal(dD1.keystone, 'BROKEN', 'Last Defender link D3 must break Defender keystone for result when no is_keystone mark exists');
  assert.equal(dD1.def_chain_failed, true);
  assert.equal(dD1.result_word, 'CHALLENGER WINS');
  assert.equal(dD1.defense_standing, 'KEYSTONE BROKEN');

  // D2: Winning Challenger with no keystone named prints ONE LINK FAILED WITHOUT "and the side did not win"
  const chalWinsNoKs: VerdictLedger = {
    links: [
      { id: 'D1', side: 'DEFENDER', status: 'STANDS' },
      { id: 'D2', side: 'DEFENDER', status: 'CONCEDED', is_keystone: true },
      { id: 'C1', side: 'CHALLENGER', status: 'CONCEDED' },
      { id: 'C2', side: 'CHALLENGER', status: 'STANDS' },
    ],
    answer_checks: [],
    collisions: [
      { id: 'P1', def_link: 'D1', chal_link: null, verse: 'Matthew 1:18', grade: 'MEETS' },
      { id: 'P2', def_link: null, chal_link: 'C2', verse: 'Romans 1:3', grade: 'MEETS' },
    ],
  };
  const dD2 = deriveSeatOutcome(chalWinsNoKs);
  assert.equal(dD2.result_word, 'CHALLENGER WINS');
  assert.equal(dD2.challenge_standing, 'ONE LINK FAILED');
  assert.equal(dD2.chal_keystone_status, 'NONE');
  assert.equal(dD2.chal_links_summary?.no_keystone_named, true);
  const mdD2 = renderLedgerMarkdown('sol', chalWinsNoKs, dD2);
  assert.ok(mdD2.includes('CHALLENGE STANDING: ONE LINK FAILED, 1/2 LINKS SUSTAINED (no keystone named) -- 1 FAILED: C1'));
  assert.ok(!mdD2.includes('and the side did not win'), 'Winning Challenger with no keystone named must omit "and the side did not win"');
  assert.equal(odFormatStand('ONE LINK FAILED', 1, 2, 'NONE', true, true, 0), 'ONE LINK FAILED, 1/2 LINKS SUSTAINED');
  // Contrast: losing Challenger with non-keystone failure STILL prints the ONE LINK FAILED definition
  assert.equal(
    odFormatStand('ONE LINK FAILED', 1, 2, 'NOT CHALLENGED', false, true, 0),
    'ONE LINK FAILED, 1/2 LINKS SUSTAINED: one link failed, not the keystone, and the side did not win.',
  );
});
