import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import vm from 'node:vm';

import {
  deriveSeatOutcome,
  formatSideStandingLine,
  parseLedgerDetailLine,
  renderLedgerMarkdown,
  type VerdictLedger,
} from '../core/verdict_ledger.ts';
import {
  buildRuling176SeatTrail,
  deriveStandingForErt386,
  extractJudgeEnforcerItems,
  hasDualSelfSupportedStanding,
  runEnforcerAudit,
} from '../core/panel_pipeline.ts';
import {
  buildFinalOversightMessages,
  buildReconsiderationUserPrompt,
} from '../prompts/panel_prompts.ts';
import { runScorePanel } from '../handlers/score_panel.ts';
import { validateJudgmentOutput } from '../schemas/judgment.ts';
import { formatDebateMarkdown } from '../orchestrator/stages_persist.ts';
import type { DebateCheckpoint, JudgeSeatOutcome } from '../orchestrator/types.ts';

const REPO_ROOT = path.resolve(import.meta.dirname, '..', '..', '..', '..');
const ODV1_PATH = path.join(REPO_ROOT, 'vercel-dashboard', 'public', 'odv1.js');

test('SW-1 (WALL-17665 / 17676 A): 4 symmetric standing words on BOTH sides (SELF-SUPPORTED / UNPROVEN / PROP-DEPENDENT / COLLAPSED)', () => {
  // 1. 0 failed, 0 open on both sides -> both SELF-SUPPORTED, 0v0 alarm active, Defender wins
  const bothClean: VerdictLedger = {
    links: [
      { id: 'D1', side: 'DEFENDER', status: 'STANDS' },
      { id: 'D2', side: 'DEFENDER', status: 'STANDS', is_keystone: true },
      { id: 'C1', side: 'CHALLENGER', status: 'STANDS' },
      { id: 'CK', side: 'CHALLENGER', status: 'STANDS', is_keystone: true },
    ],
    answer_checks: [],
    collisions: [
      { id: 'P1', def_link: 'D1', chal_link: null, verse: 'Romans 1:3', grade: 'STANDS' },
      { id: 'P2', def_link: null, chal_link: 'C1', verse: 'Luke 1:34', grade: 'STANDS' },
    ],
  };
  const dClean = deriveSeatOutcome(bothClean);
  assert.equal(dClean.defense_standing, 'SELF-SUPPORTED');
  assert.equal(dClean.challenge_standing, 'SELF-SUPPORTED');
  assert.equal(dClean.dual_self_supported_alarm, true);
  assert.equal(dClean.result_word, 'DEFENDER WINS');

  // 2. 0 failed, >=1 open on Defender ONLY -> DEF UNPROVEN, CHAL SELF-SUPPORTED, 0v0 alarm active, Defender wins
  const defOpenOnly: VerdictLedger = {
    links: bothClean.links,
    answer_checks: [],
    collisions: [
      { id: 'P1', def_link: 'D1', chal_link: null, verse: 'Romans 1:3', grade: 'UNDERDETERMINED' },
      { id: 'P2', def_link: null, chal_link: 'C1', verse: 'Luke 1:34', grade: 'STANDS' },
    ],
  };
  const dDefOpen = deriveSeatOutcome(defOpenOnly);
  assert.equal(dDefOpen.defense_standing, 'UNBROKEN');
  assert.equal(dDefOpen.challenge_standing, 'SELF-SUPPORTED');
  assert.equal(dDefOpen.dual_self_supported_alarm, true);
  assert.equal(dDefOpen.result_word, 'DEFENDER WINS');
  assert.deepEqual(dDefOpen.def_links_summary?.open_links, ['D1']);
  assert.deepEqual(dDefOpen.chal_links_summary?.open_links, []);

  // 3. 0 failed, >=1 open on BOTH sides -> BOTH UNPROVEN, 0v0 alarm still active, Defender wins
  const bothOpen: VerdictLedger = {
    links: bothClean.links,
    answer_checks: [],
    collisions: [
      { id: 'P1', def_link: 'D1', chal_link: null, verse: 'Romans 1:3', grade: 'UNDERDETERMINED' },
      { id: 'P2', def_link: null, chal_link: 'C1', verse: 'Luke 1:34', grade: 'UNDERDETERMINED' },
    ],
  };
  const dBothOpen = deriveSeatOutcome(bothOpen);
  assert.equal(dBothOpen.defense_standing, 'UNBROKEN');
  assert.equal(dBothOpen.challenge_standing, 'UNBROKEN');
  assert.equal(dBothOpen.dual_self_supported_alarm, true);
  assert.equal(dBothOpen.result_word, 'DEFENDER WINS');

  // 4. 1 failed non-keystone + 1 open -> PROP-DEPENDENT takes precedence over UNPROVEN (both sides symmetrically)
  const oneFailPlusOpen: VerdictLedger = {
    links: [
      { id: 'D1', side: 'DEFENDER', status: 'STANDS' },
      { id: 'D2', side: 'DEFENDER', status: 'STANDS' },
      { id: 'D3', side: 'DEFENDER', status: 'STANDS', is_keystone: true },
      { id: 'C1', side: 'CHALLENGER', status: 'STANDS' },
      { id: 'C2', side: 'CHALLENGER', status: 'STANDS' },
      { id: 'CK', side: 'CHALLENGER', status: 'STANDS', is_keystone: true },
    ],
    answer_checks: [],
    collisions: [
      { id: 'P1', def_link: 'D1', chal_link: null, verse: 'Romans 1:3', grade: 'DEFENDER_LINK_BROKEN' },
      { id: 'P2', def_link: 'D2', chal_link: null, verse: 'Acts 2:30', grade: 'UNDERDETERMINED' },
      { id: 'P3', def_link: null, chal_link: 'C1', verse: 'Luke 1:34', grade: 'CHALLENGER_LINK_BROKEN' },
      { id: 'P4', def_link: null, chal_link: 'C2', verse: 'Matthew 1:18', grade: 'UNDERDETERMINED' },
    ],
  };
  const dProp = deriveSeatOutcome(oneFailPlusOpen);
  assert.equal(dProp.defense_standing, 'KEYSTONE NOT CHALLENGED');
  assert.equal(dProp.challenge_standing, 'ONE LINK FAILED');
  assert.equal(dProp.dual_self_supported_alarm, false);

  // 5. Only the keystone failed -> KEYSTONE BROKEN (WALL-19995 A Case 4; replaces COLLAPSED; broken keystone loses)
  const defCollapsedChalUnproven: VerdictLedger = {
    links: [
      { id: 'D1', side: 'DEFENDER', status: 'STANDS' },
      { id: 'D2', side: 'DEFENDER', status: 'CONCEDED', is_keystone: true },
      { id: 'C1', side: 'CHALLENGER', status: 'STANDS' },
      { id: 'CK', side: 'CHALLENGER', status: 'STANDS', is_keystone: true },
    ],
    answer_checks: [],
    collisions: [
      { id: 'P1', def_link: null, chal_link: 'C1', verse: 'Luke 1:34', grade: 'UNDERDETERMINED' },
    ],
  };
  const dChalWin = deriveSeatOutcome(defCollapsedChalUnproven);
  assert.equal(dChalWin.defense_standing, 'KEYSTONE BROKEN');
  assert.equal(dChalWin.challenge_standing, 'UNBROKEN');
  assert.equal(dChalWin.result_word, 'CHALLENGER WINS');
  assert.equal(dChalWin.verdict_tag, 'BROKEN');
  assert.equal(dChalWin.dual_self_supported_alarm, false);
});

test('SW-2 (W4 B.1 / W1 17673 #5 / W3 17669 #2 / W4 B.2): OPEN covers UNDERDETERMINED/UNREADABLE/NOT_ENTERED, failed links excluded from OPEN & NOT PRESSED, unpressed keystone marked (KEYSTONE), MISSES printed without changing word', () => {
  const ledger: VerdictLedger = {
    links: [
      { id: 'D1', side: 'DEFENDER', status: 'STANDS' },
      { id: 'D2', side: 'DEFENDER', status: 'STANDS' },
      { id: 'D3', side: 'DEFENDER', status: 'STANDS' },
      { id: 'D4', side: 'DEFENDER', status: 'STANDS' },
      { id: 'D5', side: 'DEFENDER', status: 'STANDS' },
      { id: 'D6', side: 'DEFENDER', status: 'STANDS', is_keystone: true },
      { id: 'C1', side: 'CHALLENGER', status: 'STANDS' },
      { id: 'C2', side: 'CHALLENGER', status: 'STANDS' },
      { id: 'CK', side: 'CHALLENGER', status: 'STANDS', is_keystone: true },
    ],
    answer_checks: [
      { id: 'V1', side: 'DEFENDER', verse: 'Matthew 1:18', grade: 'MISSES' },
      { id: 'V2', side: 'DEFENDER', verse: 'Luke 1:34', grade: 'MISSES' },
      { id: 'V3', side: 'DEFENDER', verse: 'Matthew 1:25', grade: 'MEETS' },
      { id: 'V4', side: 'CHALLENGER', verse: 'Romans 1:3', grade: 'MISSES' },
    ],
    collisions: [
      // D2 has BOTH a broken collision AND an open collision -> must appear under FAILED ONLY (never OPEN or NOT PRESSED)!
      { id: 'P1', def_link: 'D2', chal_link: null, verse: 'Matthew 1:18', grade: 'DEFENDER_LINK_BROKEN' },
      { id: 'P2', def_link: 'D2', chal_link: null, verse: 'Matthew 1:20', grade: 'UNDERDETERMINED' },
      // D3 is UNREADABLE -> counts as OPEN
      { id: 'P3', def_link: 'D3', chal_link: null, verse: 'Luke 1:34', grade: 'UNREADABLE' },
      // D4 is NOT_ENTERED -> counts as OPEN
      { id: 'P4', def_link: 'D4', chal_link: null, verse: 'Matthew 1:25', grade: 'NOT_ENTERED' as unknown as 'UNDERDETERMINED' },
      // D5 is STANDS -> pressed & settled (not failed, not open, not not-pressed)
      { id: 'P5', def_link: 'D5', chal_link: null, verse: 'Romans 1:3', grade: 'STANDS' },
      // D1 and D6 (keystone) have NO collision -> NOT PRESSED: D1, D6 (KEYSTONE)
      // C1 is UNREADABLE -> Challenger 0 failed + 1 open -> UNPROVEN; C2 and CK unpressed -> NOT PRESSED: C2, CK (KEYSTONE)
      { id: 'P6', def_link: null, chal_link: 'C1', verse: 'Acts 2:30', grade: 'UNREADABLE' },
    ],
  };

  const derived = deriveSeatOutcome(ledger);
  assert.equal(derived.defense_standing, 'KEYSTONE NOT CHALLENGED');
  assert.equal(derived.challenge_standing, 'UNBROKEN');

  assert.deepEqual(derived.def_links_summary?.failed_links, ['D2']);
  assert.deepEqual(derived.def_links_summary?.open_links, ['D3', 'D4']);
  assert.deepEqual(derived.def_links_summary?.not_pressed_links, ['D1', 'D6']);
  assert.equal(derived.def_links_summary?.misses, 2);

  assert.deepEqual(derived.chal_links_summary?.failed_links, []);
  assert.deepEqual(derived.chal_links_summary?.open_links, ['C1']);
  assert.deepEqual(derived.chal_links_summary?.not_pressed_links, ['C2', 'CK']);
  assert.equal(derived.chal_links_summary?.misses, 1);

  const defLine = formatSideStandingLine('DEFENSE STANDING', derived.defense_standing, derived.def_breakdown, derived.def_links_summary);
  assert.ok(defLine.includes('DEFENSE STANDING: KEYSTONE NOT CHALLENGED, 3/6 LINKS SUSTAINED, 2 NOT CHALLENGED: one link failed, the side won, and no listed press reached its keystone. -- 1 FAILED: D2; 2 LINKS OPEN: D3, D4; NOT PRESSED: D1, D6 (KEYSTONE); MISSES: 2'));

  const chalLine = formatSideStandingLine('CHALLENGE STANDING', derived.challenge_standing, derived.chal_breakdown, derived.chal_links_summary);
  assert.ok(chalLine.includes('CHALLENGE STANDING: UNBROKEN, 1/3 LINKS SUSTAINED, 2 NOT CHALLENGED: no link broken, but a judge left at least one challenge undecided. -- 0 FAILED; 1 LINK OPEN: C1; NOT PRESSED: C2, CK (KEYSTONE); MISSES: 1'));

  // MISSES alone with 0 failed and 0 open NEVER changes SELF-SUPPORTED to UNPROVEN!
  const missesOnlyClean: VerdictLedger = {
    links: [
      { id: 'D1', side: 'DEFENDER', status: 'STANDS', is_keystone: true },
      { id: 'CK', side: 'CHALLENGER', status: 'STANDS', is_keystone: true },
    ],
    answer_checks: [
      { id: 'V1', side: 'DEFENDER', verse: 'Matthew 1:18', grade: 'MISSES' },
      { id: 'V2', side: 'DEFENDER', verse: 'Luke 1:34', grade: 'MISSES' },
      { id: 'V3', side: 'CHALLENGER', verse: 'Romans 1:3', grade: 'MISSES' },
    ],
    collisions: [
      { id: 'P1', def_link: 'D1', chal_link: null, verse: 'Matthew 1:18', grade: 'STANDS' },
      { id: 'P2', def_link: null, chal_link: 'CK', verse: 'Romans 1:3', grade: 'STANDS' },
    ],
  };
  const dMisses = deriveSeatOutcome(missesOnlyClean);
  assert.equal(dMisses.defense_standing, 'SELF-SUPPORTED');
  assert.equal(dMisses.challenge_standing, 'SELF-SUPPORTED');
  assert.equal(dMisses.def_links_summary?.misses, 2);
  assert.equal(dMisses.chal_links_summary?.misses, 1);
});

test('SW-3: Downstream parsers, schema, score_panel, transcript, and Dashboard odv1.js accept DEF UNPROVEN & CHAL UNPROVEN symmetrically', () => {
  const ledger: VerdictLedger = {
    links: [
      { id: 'D1', side: 'DEFENDER', status: 'STANDS' },
      { id: 'D2', side: 'DEFENDER', status: 'STANDS', is_keystone: true },
      { id: 'C1', side: 'CHALLENGER', status: 'STANDS' },
      { id: 'CK', side: 'CHALLENGER', status: 'STANDS', is_keystone: true },
    ],
    answer_checks: [],
    collisions: [
      { id: 'P1', def_link: 'D1', chal_link: null, verse: 'Romans 1:3', grade: 'UNDERDETERMINED' },
      { id: 'P2', def_link: null, chal_link: 'C1', verse: 'Luke 1:34', grade: 'UNDERDETERMINED' },
    ],
  };
  const derived = deriveSeatOutcome(ledger);
  const md = renderLedgerMarkdown('sol', ledger, derived);
  assert.ok(md.includes('DEFENSE STANDING: UNBROKEN, 1/2 LINKS SUSTAINED, 1 NOT CHALLENGED: no link broken, but a judge left at least one challenge undecided. -- 0 FAILED; 1 LINK OPEN: D1; NOT PRESSED: D2 (KEYSTONE); MISSES: 0'));
  assert.ok(md.includes('CHALLENGE STANDING: UNBROKEN, 1/2 LINKS SUSTAINED, 1 NOT CHALLENGED: no link broken, but a judge left at least one challenge undecided. -- 0 FAILED; 1 LINK OPEN: C1; NOT PRESSED: CK (KEYSTONE); MISSES: 0'));
  assert.ok(md.includes('ALARM: RULING 176 -- 0 vs 0 (DEFENSE UNBROKEN / CHALLENGE UNBROKEN)'));

  const detail = parseLedgerDetailLine(md);
  assert.ok(detail);
  assert.equal(detail!.def_standing, 'UNBROKEN');
  assert.equal(detail!.chal_standing, 'UNBROKEN');
  assert.equal(hasDualSelfSupportedStanding(md, 'UNPROVEN', 'UNPROVEN'), true);
  assert.equal(deriveStandingForErt386(md, 'DEFENDER', 'UNPROVEN', 0), 'UNPROVEN');
  assert.equal(deriveStandingForErt386(md, 'CHALLENGER', 'UNPROVEN', 0), 'UNPROVEN');

  const schemaRes = validateJudgmentOutput({
    seat: 'sol',
    verdict_tag: 'HELD',
    points_at_issue: [],
    collision_points: [],
    answer_checks: [],
    collisions: [],
    premises: [],
    keystone: { link_id: 'D2', status: 'STANDS', reason: 'Unbroken' },
    standing: { defense: 'UNPROVEN', challenge: 'UNPROVEN', which_holds: 'DEFENDER' },
    result: { verdict: 'DEFENDER WINS', reason: 'Defense unbroken' },
    conceded_links: 0,
    challenger_conceded_links: 0,
  });
  assert.equal(schemaRes.valid, true, `Schema must accept DEF UNPROVEN: ${schemaRes.errors.join('; ')}`);

  const seatObj: JudgeSeatOutcome = {
    seat: 'sol',
    pool_seat: 'sol',
    fam: 'openai',
    api_model: 'gpt-6.1-sol',
    role: 'panel',
    raw_text: md,
    verdict_tag: derived.verdict_tag,
    framework_verdict: derived.verdict_tag,
    defense_standing: derived.defense_standing,
    challenge_standing: derived.challenge_standing,
    conceded_links: 0,
    challenger_conceded_links: 0,
    engine_result_word: derived.result_word,
    finish_reason: 'stop',
    drv_items: [],
    drv_uncured: 0,
    cure_skipped_trial_only: false,
    cure_llm_called: false,
    fum_called: false,
    removed: false,
    removed_reason: null,
    audit_marks: [],
    verdict_raw_before_cure: md,
    conversation_messages: [],
  };
  const scored = runScorePanel({
    judgments: [seatObj, { ...seatObj, seat: 'chatgpt' }, { ...seatObj, seat: 'spark' }],
  });
  assert.equal(scored.outcome, 'DEFENDER PREVAILS');
  assert.equal(scored.panel_verdict, 'HELD');
  assert.equal(scored.panel_split, '3-0');
  assert.ok(scored.consistency_flags.some(f => f.seat === 'panel' && f.issue.includes('PANEL 0 vs 0 (0 FAILED vs 0 FAILED)')));

  const cpMock = {
    run_token: 'ODV1-sw-test',
    request: {
      topic: 'Did Christ have a biological father?',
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
  assert.ok(transcript.includes('DEF UNBROKEN, 1/2 LINKS SUSTAINED, 1 NOT CHALLENGED (0: b=0, u=0, c=0, nc=0, KS=NOT CHALLENGED)'));
  assert.ok(transcript.includes('CHAL UNBROKEN, 1/2 LINKS SUSTAINED, 1 NOT CHALLENGED (0: b=0, u=0, c=0, nc=0, KS=NOT CHALLENGED)'));
  assert.ok(transcript.includes('> **[ALARM -- RULING 176] 0 vs 0 (0 FAILED vs 0 FAILED):**'));

  // Dashboard odv1.js VM verification
  const odv1Src = fs.readFileSync(ODV1_PATH, 'utf8');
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
  vm.runInNewContext(odv1Src, sandbox);
  const odLedgerDetail = sandbox.odLedgerDetail as (raw: string) => Record<string, unknown> | null;
  const odJudgeWord = sandbox.odJudgeWord as (j: Record<string, unknown>) => string;
  const isSeatDualSelfSupported = sandbox.isSeatDualSelfSupported as (j: Record<string, unknown>) => boolean;
  const isDualSelfSupported = sandbox.isDualSelfSupported as (r: Record<string, unknown>) => boolean;

  const parsedOdv1 = odLedgerDetail(md);
  assert.ok(parsedOdv1, 'odv1.js must parse DEF UNBROKEN / CHAL UNBROKEN');
  assert.equal(parsedOdv1!.def_standing, 'UNBROKEN');
  assert.equal(parsedOdv1!.chal_standing, 'UNBROKEN');
  assert.equal(odJudgeWord({ verdict_raw: md, defense_standing: 'UNPROVEN', challenge_standing: 'UNPROVEN' }), 'DEFENDER WINS');
  assert.equal(isSeatDualSelfSupported({ defense_standing: 'UNPROVEN', challenge_standing: 'UNPROVEN' }), true);
  assert.equal(isDualSelfSupported({ defense_standing: 'UNPROVEN', challenge_standing: 'UNPROVEN', judges: [] }), true);
});

test('SW-6 (WALL-17728 R1, R2, R3): 0 vs 0 alarm wording, 3+ narrowed links failed reason on both sides, and UNREADABLE link listed as OPEN on both sides', () => {
  // R1 (a): buildReconsiderationUserPrompt emits exact 0 VS 0 ALARM wording with actual standings
  const reconPrompt = buildReconsiderationUserPrompt([], true, false, false, {
    defense: 'UNPROVEN',
    challenge: 'UNPROVEN',
  });
  assert.ok(
    reconPrompt.includes('0 VS 0 ALARM (Ruling 176): your grades leave 0 failed links on both sides (DEFENSE UNPROVEN / CHALLENGE UNPROVEN).'),
  );
  assert.ok(!reconPrompt.includes('DUAL SELF-SUPPORTED ALARM'));

  // R1 (b): buildFinalOversightMessages emits `0 VS 0 ALARM SEATS:`
  const ovMsgs = buildFinalOversightMessages(
    { CR1: 'd', DR1: 'c' },
    [],
    ['sol'],
  );
  const ovUser = ovMsgs[ovMsgs.length - 1].content;
  assert.ok(ovUser.includes('0 VS 0 ALARM SEATS: sol'));
  assert.ok(!ovUser.includes('DUAL SELF-SUPPORTED ALARM SEATS'));

  // R1 (c): runEnforcerAudit K-DSS log emits `0 vs 0 alarm: DEFENSE <word> / CHALLENGE <word>`
  const auditRes = runEnforcerAudit(
    [
      {
        seat: 'sol',
        api_model: 'gpt-6.1-sol',
        raw_text: 'DEFENSE STANDING: UNPROVEN\nCHALLENGE STANDING: UNPROVEN',
        defense_standing: 'UNPROVEN',
        challenge_standing: 'UNPROVEN',
      },
    ],
    [],
    '',
    'ODV1-r1-test',
    'panel',
    '',
  );
  const kdss = auditRes.logs.find(l => l.rule === 'K-DSS');
  assert.ok(kdss, 'K-DSS log must fire on UNPROVEN vs UNPROVEN');
  assert.equal(kdss!.cure_reason, '0 vs 0 alarm: DEFENSE UNPROVEN / CHALLENGE UNPROVEN');
  assert.equal(kdss!.flagged_line, 'DEFENSE STANDING: UNPROVEN | CHALLENGE STANDING: UNPROVEN');

  // R2: 3+ narrowed links adds to failed links and prints `OVER THE TWO NARROWED LINKS ALLOWED (<every narrowed link>)` on BOTH sides
  const narrowedBothLedger: VerdictLedger = {
    links: [
      { id: 'D1', side: 'DEFENDER', status: 'NARROWED_SPARED' },
      { id: 'D2', side: 'DEFENDER', status: 'NARROWED_SPARED' },
      { id: 'D3', side: 'DEFENDER', status: 'NARROWED_SPARED' },
      { id: 'D4', side: 'DEFENDER', status: 'STANDS', is_keystone: true },
      { id: 'C1', side: 'CHALLENGER', status: 'NARROWED_SPARED' },
      { id: 'C2', side: 'CHALLENGER', status: 'NARROWED_SPARED' },
      { id: 'C3', side: 'CHALLENGER', status: 'NARROWED_SPARED' },
      { id: 'C4', side: 'CHALLENGER', status: 'NARROWED_SPARED' },
      { id: 'CK', side: 'CHALLENGER', status: 'STANDS', is_keystone: true },
    ],
    answer_checks: [],
    collisions: [],
  };
  const narrowedDerived = deriveSeatOutcome(narrowedBothLedger);
  assert.equal(narrowedDerived.defense_standing, 'KEYSTONE NOT CHALLENGED');
  assert.equal(narrowedDerived.challenge_standing, 'COLLAPSED');
  const defLineR2 = formatSideStandingLine(
    'DEFENSE STANDING',
    narrowedDerived.defense_standing,
    narrowedDerived.def_breakdown,
    narrowedDerived.def_links_summary,
  );
  const chalLineR2 = formatSideStandingLine(
    'CHALLENGE STANDING',
    narrowedDerived.challenge_standing,
    narrowedDerived.chal_breakdown,
    narrowedDerived.chal_links_summary,
  );
  assert.ok(defLineR2.includes('1 FAILED: OVER THE TWO NARROWED LINKS ALLOWED (D1, D2, D3)'), defLineR2);
  assert.ok(chalLineR2.includes('2 FAILED: OVER THE TWO NARROWED LINKS ALLOWED (C1, C2, C3, C4)'), chalLineR2);

  // R3: UNREADABLE link counts as OPEN (making 0-failed side UNPROVEN) and is listed under LINKS OPEN on BOTH sides
  const unreadableBothLedger: VerdictLedger = {
    links: [
      { id: 'D1', side: 'DEFENDER', status: 'UNREADABLE' },
      { id: 'D2', side: 'DEFENDER', status: 'STANDS', is_keystone: true },
      { id: 'C1', side: 'CHALLENGER', status: 'UNREADABLE' },
      { id: 'CK', side: 'CHALLENGER', status: 'STANDS', is_keystone: true },
    ],
    answer_checks: [],
    collisions: [],
  };
  const unrDerived = deriveSeatOutcome(unreadableBothLedger);
  assert.equal(unrDerived.defense_standing, 'UNBROKEN');
  assert.equal(unrDerived.challenge_standing, 'UNBROKEN');
  assert.deepEqual(unrDerived.def_links_summary?.open_links, ['D1']);
  assert.deepEqual(unrDerived.chal_links_summary?.open_links, ['C1']);
  assert.deepEqual(unrDerived.def_links_summary?.not_pressed_links, ['D2']);
  assert.deepEqual(unrDerived.chal_links_summary?.not_pressed_links, ['CK']);
  const defLineR3 = formatSideStandingLine(
    'DEFENSE STANDING',
    unrDerived.defense_standing,
    unrDerived.def_breakdown,
    unrDerived.def_links_summary,
  );
  const chalLineR3 = formatSideStandingLine(
    'CHALLENGE STANDING',
    unrDerived.challenge_standing,
    unrDerived.chal_breakdown,
    unrDerived.chal_links_summary,
  );
  assert.ok(defLineR3.includes('1 LINK OPEN: D1; NOT PRESSED: D2 (KEYSTONE)'), defLineR3);
  assert.ok(chalLineR3.includes('1 LINK OPEN: C1; NOT PRESSED: CK (KEYSTONE)'), chalLineR3);
});

test('SW-8 (WALL-17745 N1, N2, N3): empty standing -> NOT STORED, symmetric E-DSS record-only grade, and statusless link open on both sides', () => {
  // N1: empty standings in alarm surfaces render NOT STORED (never falsely SELF-SUPPORTED)
  const reconEmpty = buildReconsiderationUserPrompt([], true, false, undefined, {
    defense: '',
    challenge: null,
  });
  assert.ok(
    reconEmpty.includes('0 VS 0 ALARM (Ruling 176): your grades leave 0 failed links on both sides (DEFENSE NOT STORED / CHALLENGE NOT STORED).'),
    reconEmpty,
  );
  const reconMissing = buildReconsiderationUserPrompt([], true, false, undefined, null);
  assert.ok(
    reconMissing.includes('(DEFENSE NOT STORED / CHALLENGE NOT STORED)'),
    reconMissing,
  );

  // N1 + N2: extractJudgeEnforcerItems E-DSS item records both sides symmetrically and uses NOT STORED when empty
  const dssItems = extractJudgeEnforcerItems([
    {
      seat: 'sol',
      raw_text: 'DEFENSE STANDING: SELF-SUPPORTED\nCHALLENGE STANDING: UNPROVEN',
      defense_standing: 'SELF-SUPPORTED',
      challenge_standing: 'UNPROVEN',
    },
    {
      seat: 'chatgpt',
      raw_text: 'DEFENSE STANDING: UNPROVEN\nCHALLENGE STANDING: UNPROVEN',
      defense_standing: '',
      challenge_standing: undefined,
    },
  ]);
  const solDss = dssItems.find(it => it.seat === 'sol' && it.rule === 'E-DSS');
  assert.ok(solDss, 'sol E-DSS item emitted');
  assert.equal(solDss!.grade, 'DEFENSE SELF-SUPPORTED / CHALLENGE UNPROVEN');
  const gptDss = dssItems.find(it => it.seat === 'chatgpt' && it.rule === 'E-DSS');
  assert.ok(gptDss, 'chatgpt E-DSS item emitted');
  assert.equal(gptDss!.grade, 'DEFENSE NOT STORED / CHALLENGE NOT STORED');

  // N1: runEnforcerAudit K-DSS falls back to NOT STORED when structured standings are empty
  const auditEmpty = runEnforcerAudit(
    [
      {
        seat: 'sol',
        api_model: 'gpt-6.1-sol',
        raw_text: 'DEFENSE STANDING: UNPROVEN\nCHALLENGE STANDING: SELF-SUPPORTED',
        defense_standing: '',
        challenge_standing: '',
      },
    ],
    [],
    '',
    'ODV1-n1-test',
    'panel',
    '',
  );
  const kdssEmpty = auditEmpty.logs.find(l => l.rule === 'K-DSS');
  assert.ok(kdssEmpty, 'K-DSS row emitted');
  assert.equal(kdssEmpty!.cure_reason, '0 vs 0 alarm: DEFENSE NOT STORED / CHALLENGE NOT STORED');

  // N1 (#6038 #1): runScorePanel 0 vs 0 alarm flag falls back symmetrically to NOT STORED on empty standings
  const spEmpty = runScorePanel({
    judgments: [
      {
        seat: 'sol',
        raw_text: 'HELD\nDEFENSE STANDING: SELF-SUPPORTED\nCHALLENGE STANDING: UNPROVEN',
        framework_verdict: 'HELD',
        defense_standing: '',
        challenge_standing: '',
        conceded_links: 0,
        challenger_conceded_links: 0,
      },
      {
        seat: 'chatgpt',
        raw_text: 'HELD\nDEFENSE STANDING: UNPROVEN\nCHALLENGE STANDING: SELF-SUPPORTED',
        framework_verdict: 'HELD',
        defense_standing: undefined as unknown as string,
        challenge_standing: null as unknown as string,
        conceded_links: 0,
        challenger_conceded_links: 0,
      },
    ],
  });
  const solR176Flag = spEmpty.consistency_flags.find(f => f.seat === 'sol' && f.issue.includes('RULING-176'));
  const gptR176Flag = spEmpty.consistency_flags.find(f => f.seat === 'chatgpt' && f.issue.includes('RULING-176'));
  assert.equal(solR176Flag?.issue, 'RULING-176: sol 0 vs 0 (DEFENSE NOT STORED / CHALLENGE NOT STORED)');
  assert.equal(gptR176Flag?.issue, 'RULING-176: chatgpt 0 vs 0 (DEFENSE NOT STORED / CHALLENGE NOT STORED)');

  // N1 (#6038 #2): buildRuling176SeatTrail normalizes empty/undefined standings to NOT STORED
  const trailEmpty = buildRuling176SeatTrail({
    seat: 'sol',
    raw_text: '',
    framework_verdict: 'HELD',
    defense_standing: '',
    challenge_standing: undefined as unknown as string,
    conceded_links: 0,
    challenger_conceded_links: 0,
    first_read_standing: {
      framework_verdict: 'HELD',
      defense_standing: '',
      challenge_standing: '',
      conceded_links: 0,
      challenger_conceded_links: 0,
    },
  });
  assert.ok(
    trailEmpty.includes('first-read HELD DEF NOT STORED(0)/CHAL NOT STORED(0)'),
    trailEmpty,
  );
  assert.ok(
    trailEmpty.includes('final HELD DEF NOT STORED(0)/CHAL NOT STORED(0)'),
    trailEmpty,
  );
  assert.ok(!trailEmpty.includes('undefined'), trailEmpty);

  // N3: link with empty/missing or NOT_ENTERED status counts as OPEN (UNPROVEN, listed under LINKS OPEN) on BOTH sides
  const statuslessBothLedger: VerdictLedger = {
    links: [
      { id: 'D1', side: 'DEFENDER', status: '' as unknown as 'STANDS' },
      { id: 'D2', side: 'DEFENDER', status: 'NOT_ENTERED' as unknown as 'STANDS' },
      { id: 'D3', side: 'DEFENDER', status: 'STANDS', is_keystone: true },
      { id: 'C1', side: 'CHALLENGER', status: undefined as unknown as 'STANDS' },
      { id: 'C2', side: 'CHALLENGER', status: 'NOT_ENTERED' as unknown as 'STANDS' },
      { id: 'CK', side: 'CHALLENGER', status: 'STANDS', is_keystone: true },
    ],
    answer_checks: [],
    collisions: [],
  };
  const derived = deriveSeatOutcome(statuslessBothLedger);
  assert.equal(derived.defense_standing, 'UNBROKEN');
  assert.equal(derived.challenge_standing, 'UNBROKEN');
  assert.deepEqual(derived.def_links_summary?.open_links, ['D1', 'D2']);
  assert.deepEqual(derived.chal_links_summary?.open_links, ['C1', 'C2']);
  assert.deepEqual(derived.def_links_summary?.not_pressed_links, ['D3']);
  assert.deepEqual(derived.chal_links_summary?.not_pressed_links, ['CK']);
  const defLineN3 = formatSideStandingLine(
    'DEFENSE STANDING',
    derived.defense_standing,
    derived.def_breakdown,
    derived.def_links_summary,
  );
  const chalLineN3 = formatSideStandingLine(
    'CHALLENGE STANDING',
    derived.challenge_standing,
    derived.chal_breakdown,
    derived.chal_links_summary,
  );
  assert.ok(defLineN3.includes('2 LINKS OPEN: D1, D2; NOT PRESSED: D3 (KEYSTONE)'), defLineN3);
  assert.ok(chalLineN3.includes('2 LINKS OPEN: C1, C2; NOT PRESSED: CK (KEYSTONE)'), chalLineN3);
});
