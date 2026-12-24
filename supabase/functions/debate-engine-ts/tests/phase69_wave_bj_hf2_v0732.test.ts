/**
 * Phase 69 -- Wave BJ Hotfix 2 (`debate-engine-ts v0.73.2`, Run 60 & Run 61 fixes,
 * `WALL-16046 / 16047 / 16052 / 16054 / 16057 / 16058`).
 *
 * Self-contained unit & behavioral verification suite (ZERO `inputs/` reads, LF, zero em/en dashes).
 * Covers ALL 7 locked scope items of `v0.73.2`:
 * - T0: SERVICE_VERSION='0.73.2', Plain csys/dsys 0-byte parity, N1 wording alignment, L937/L944/E-RECON/Oversight prompts
 * - T1: Item 1 -- E-CENTRAL-REF enum-by-kind & NARROWED_SPARED/BROKEN self-contradiction filter + un-truncated full_reply
 * - T2: Item 2a -- B3 whole-ledger diff-restricted fallback, PARTIAL_REPLY (missing=[...]), UNPARSEABLE, un-truncated E-RECON full_reply
 * - T3: Item 2b -- ACCEPT new_grade === ref_grade (WALL-16058), zero synthetic quoted_answer, per-item validateJudgeLedger (ergo P8 & D4/P4),
 *       narrow bare-MEETS half-answer guard, full Oversight context (pressed_verse/quoted_answer/why_not_fit/recon_status) + VETOS=[...] + un-truncated full_reply
 * - T4: Item 4 -- PANEL_RESERVE_SUB synced seats.judges & panel_meta.panel_expected + tried_seats
 * - T5: Item 5 -- formatL2Sheet preserves G3933 parthenos on BOTH Luke 1:27 AND Matthew 1:23 (WALL-16057 #4, zero LEFT OFF:)
 * - T6: Item 6 -- 4-surface panel_split === '0-0-3' on unanimous UNDERDETERMINED (verdict_ledger, score_panel, odv1.js VM, SQL migration)
 * - T7: Item 7 -- E-CLOSECON 'SINGLE-COPY' & runner.ts SENDBACK_REREAD_GATE_STEP_1 / STEP_2 stage_times
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

import { SERVICE_VERSION } from '../core/contracts.ts';
import {
  aggregatePanelOutcomes,
  applyReconsiderationAndOversight,
  deriveSeatOutcome,
  extractWholeLedgerReconFallback,
  filterCentralEnforcerReference,
  hasBareMeetsWithoutRefutation,
  normalizeWaveBjGradeByKind,
  resolveValidatedReconAcceptGrade,
  validateJudgeLedger,
  type CanonicalChecklist,
  type EnforcerReferenceTable,
  type ReconsiderationReply,
  type VerdictLedger,
} from '../core/verdict_ledger.ts';
import { runScorePanel } from '../handlers/score_panel.ts';
import { createInitialCheckpoint, stepDebate } from '../orchestrator/runner.ts';
import { stageEnforcers, stagePanelReserveSub, stageSendbackRereadGate } from '../orchestrator/stages_panel.ts';
import { stagePrePanelCloseChal } from '../orchestrator/stages_rounds.ts';
import type { DebateCheckpoint, ModelSeatConfig, OrchestratorTransports } from '../orchestrator/types.ts';
import {
  buildInitSystemPrompts,
  formatL2Sheet,
} from '../prompts/intake_prompts.ts';
import {
  buildCentralEnforcerMessages,
  buildFinalOversightMessages,
  buildReconsiderationUserPrompt,
  buildVerdictLedgerJudgeMessages,
} from '../prompts/panel_prompts.ts';
import crypto from 'node:crypto';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '../../../..');

let passed = 0;
async function test(name: string, fn: () => void | Promise<void>): Promise<void> {
  try {
    await fn();
    passed++;
    console.log(`  [PASS] ${name}`);
  } catch (err) {
    console.error(`  [FAIL] ${name}`);
    throw err;
  }
}

const SAMPLE_ROUNDS: Record<string, string> = {
  CR1: 'DECLARED CHAIN\nLINK 1: Joseph is named father.\nLINK 4: Of the Holy Ghost marks origin.\n[L1] Matthew 1:20 "But while he thought on these things, behold, the angel of the Lord appeared unto him in a dream, saying, Joseph, thou son of David, fear not to take unto thee Mary thy wife: for that which is conceived in her is of the Holy Ghost."',
  CR2: 'ANSWER: Matthew 1:20 -- D4 --\n[L1] Matthew 1:20 "But while he thought on these things, behold, the angel of the Lord appeared unto him in a dream, saying, Joseph, thou son of David, fear not to take unto thee Mary thy wife: for that which is conceived in her is of the Holy Ghost."\n[L3] John 3:6 "That which is born of the flesh is flesh; and that which is born of the Spirit is spirit."',
  CR3: 'LINK 4: SUPPORTED -- origin and anointing',
  CR4: 'ANSWER: Matthew 1:20 -- D4 --\nEk states origin and John 3:6 distinguishes flesh from Spirit.',
  DR1: 'LINK 2: Mary alone carries the Davidic seed.\n[L1] Hebrews 7:14 "For [it is] evident that our Lord sprang out of Juda; of which tribe Moses spake nothing concerning priesthood."',
  DR2: 'ANSWER: Hebrews 7:14 -- C2 --\nMade of a woman carries the flesh through Mary.',
  DR3: 'LINK 2: SUPPORTED -- Davidic flesh through Mary',
  DR4: 'ANSWER: Hebrews 7:14 -- C2 --\nGalatians 4:4 made of a woman affirms maternity.',
};

const SAMPLE_CHECKLIST: CanonicalChecklist = {
  defender_links: [
    { id: 'D1', side: 'DEFENDER', num: 1, claim: 'Joseph is named father', is_keystone: false },
    { id: 'D4', side: 'DEFENDER', num: 4, claim: 'Of the Holy Ghost marks origin', is_keystone: true },
  ],
  challenger_links: [
    { id: 'C2', side: 'CHALLENGER', num: 2, claim: 'Davidic flesh through Mary', is_keystone: false },
  ],
  pressed_verses: [
    { id: 'V1', side: 'DEFENDER', verse: 'Matthew 1:20', means: 'gennao ek', target_link: 'D4' },
    { id: 'V2', side: 'DEFENDER', verse: 'Matthew 1:25', means: 'heos', target_link: 'D1' },
    { id: 'V8', side: 'CHALLENGER', verse: 'Hebrews 7:14', means: 'tribe of Judah', target_link: 'C2' },
  ],
  collisions: [
    { id: 'P4', target_side: 'DEFENDER', def_link: 'D4', chal_link: null, premise: 1, verse: 'Matthew 1:20', verses: ['Matthew 1:20'] },
    { id: 'P8', target_side: 'CHALLENGER', def_link: null, chal_link: 'C2', premise: 2, verse: 'Hebrews 7:14', verses: ['Hebrews 7:14'] },
  ],
};

const GOOD_4L_MT20 = {
  l1: 'Matthew 1:20 "But while he thought on these things, behold, the angel of the Lord appeared unto him in a dream, saying, Joseph, thou son of David, fear not to take unto thee Mary thy wife: for that which is conceived in her is of the Holy Ghost."',
  l2: 'gennao (G1080) with ek (G1537)',
  l3: 'John 3:6 "That which is born of the flesh is flesh; and that which is born of the Spirit is spirit."',
  l4: 'Matthew 1:20 states origin of the Holy Ghost.',
};

const GOOD_4L_HEB714 = {
  l1: 'Hebrews 7:14 "For [it is] evident that our Lord sprang out of Juda; of which tribe Moses spake nothing concerning priesthood."',
  l2: 'prodelos (G4271) plain before all men',
  l3: 'Numbers 1:18 "by the house of their fathers"',
  l4: 'No row states Mary is of Judah.',
};

const KJV_CHECK_OK = (ref: string, quoted: string): 'OK' | 'MISMATCH' => {
  const q = quoted.toLowerCase();
  if (/matthew\s+1:20/i.test(ref)) return q.includes('joseph, thou son of david') ? 'OK' : 'MISMATCH';
  if (/hebrews\s+7:14/i.test(ref)) return q.includes('our lord sprang out of juda') ? 'OK' : 'MISMATCH';
  return 'OK';
};

function makeSeat(seat: string, fam: ModelSeatConfig['fam'], api_model: string): ModelSeatConfig {
  return { seat, fam, api_model, max_tokens: 16384 };
}

function makeBaseCp(): DebateCheckpoint {
  const cp = createInitialCheckpoint({
    run_token: 'ODV1-hf2-test-0001',
    topic: 'Did Christ have a biological father?',
    defender_model: 'meta/muse-spark-1.3',
    challenger_model: 'meta/muse-spark-1.3',
  });
  cp.rounds = { ...SAMPLE_ROUNDS };
  cp.canonical_checklist = SAMPLE_CHECKLIST;
  cp.seats = {
    defender: makeSeat('spark', 'meta', 'meta/muse-spark-1.3'),
    challenger: makeSeat('spark', 'meta', 'meta/muse-spark-1.3'),
    synthesis: makeSeat('deepseek', 'deepseek', 'deepseek-flash'),
    judges: [
      makeSeat('sol', 'openai', 'gpt-6.1-sol'),
      makeSeat('chatgpt', 'openai', 'gpt-6.1-terra'),
      makeSeat('minimax4', 'minimax', 'minimax/minimax-m4'),
    ],
    reserve: makeSeat('ergo', 'bedrock', 'amazon/ergo-1.0'),
    alternates: [makeSeat('glm54', 'zai', 'glm-5.4')],
    enforcer: makeSeat('sol62', 'openai', 'gpt-6.2-sol'),
    enforcer2: makeSeat('deepseek', 'deepseek', 'deepseek-flash'),
    judge_order_version: 58,
  };
  return cp;
}

async function main(): Promise<void> {
  console.log('=== Phase 69: Wave BJ Hotfix 2 (v0.73.2) Verification Suite ===\n');

  // -------------------------------------------------------------------------
  // T0: Version, Plain 0-byte parity, N1 alignment & prompt checks
  // -------------------------------------------------------------------------
  await test('T0: SERVICE_VERSION=0.73.16, Plain csys/dsys 0-byte diff, N1 wording alignment & Hotfix 2/3 prompts', () => {
    assert.equal(SERVICE_VERSION, '0.73.17');
    const std = buildInitSystemPrompts({
      topic: 'Did Christ have a biological father?',
      defenderProfile: 'oracle',
      challengerProfile: 'plain',
      guardsText: 'GUARD',
    });
    const rev = buildInitSystemPrompts({
      topic: 'Did Christ have a biological father?',
      defenderProfile: 'plain',
      challengerProfile: 'oracle',
      guardsText: 'GUARD',
    });
    assert.equal(Buffer.byteLength(std.csys, 'utf8'), 9384);
    assert.equal(
      crypto.createHash('sha256').update(std.csys, 'utf8').digest('hex').slice(0, 16),
      'dccd71ee307d4073',
    );
    assert.equal(Buffer.byteLength(rev.dsys, 'utf8'), 9388);
    assert.equal(
      crypto.createHash('sha256').update(rev.dsys, 'utf8').digest('hex').slice(0, 16),
      '7f5ad0ecb993c91f',
    );

    const judgeSys = buildVerdictLedgerJudgeMessages({
      topic: 'Did Christ have a biological father?',
      rounds: SAMPLE_ROUNDS,
      checklist: SAMPLE_CHECKLIST,
    })[0].content;
    const enfSys = buildCentralEnforcerMessages(SAMPLE_ROUNDS, SAMPLE_CHECKLIST)[0].content;
    assert.ok(judgeSys.includes('whose deciding [L1] verse you graded'), 'Judge prompt carries deciding [L1] verse');
    assert.ok(
      enfSys.includes('whose deciding `[L1]` verse you graded') || enfSys.includes('whose deciding [L1] verse you graded'),
      'Central Enforcer prompt aligns verbatim on deciding [L1] verse (N1)',
    );
    assert.ok(
      enfSys.includes('apply ONLY to YOUR own JSON output') &&
        enfSys.includes('NEVER penalize or mark any combatant'),
      'Central Enforcer clarifies length/L3 caps are Enforcer-only',
    );
    assert.ok(
      enfSys.includes('NEVER emit `UNDERDETERMINED` on an `answer_check`'),
      'Central Enforcer splits allowed enums by kind',
    );

    const reconPrompt = buildReconsiderationUserPrompt([], false);
    assert.ok(reconPrompt.includes('EXACTLY ONE reply'), 'E-RECON requires EXACTLY ONE reply per item');
    assert.ok(reconPrompt.includes('NEVER re-emit the full `{links, answer_checks, collisions}` ledger'), 'E-RECON bans full ledger');
    assert.ok(reconPrompt.includes('pressed_verse') && reconPrompt.includes('quoted_answer') && reconPrompt.includes('why_not_fit'));

    const ovSys = buildFinalOversightMessages(SAMPLE_ROUNDS, [], [])[0].content;
    assert.ok(ovSys.includes('MEETS:') && ovSys.includes('recon_status === "OMITTED"'));
  });

  // -------------------------------------------------------------------------
  // T0b: Wave BJ Hotfix 3 (`v0.73.3`, `PROMPT-TS63-1`) -- UNFOOTED_L4 anti-stating-verse
  //      boundary + textual-exclusion bar across all 3 active Wave BJ prompt builders
  // -------------------------------------------------------------------------
  await test('T0b (Hotfix 3 v0.73.3 PROMPT-TS63-1): All 3 active Wave BJ builders carry UNFOOTED_L4 & textual-exclusion boundary with zero DG/Sight leakage', () => {
    const judgeSys = buildVerdictLedgerJudgeMessages({
      topic: 'Did Christ have a biological father?',
      rounds: SAMPLE_ROUNDS,
      checklist: SAMPLE_CHECKLIST,
    })[0].content;
    const enfSys = buildCentralEnforcerMessages(SAMPLE_ROUNDS, SAMPLE_CHECKLIST)[0].content;
    const ovSys = buildFinalOversightMessages(SAMPLE_ROUNDS, [], [])[0].content;

    assert.ok(judgeSys.includes('ATOMIC VERDICT LEDGER RULES (Wave BJ v0.73.3):'), 'Judge prompt header bumped to v0.73.3');

    for (const [label, txt] of [
      ['buildVerdictLedgerJudgeMessages', judgeSys],
      ['buildCentralEnforcerMessages', enfSys],
      ['buildFinalOversightMessages', ovSys],
    ] as const) {
      assert.ok(
        txt.includes('UNFOOTED_L4 & TEXTUAL-EXCLUSION BOUNDARY (symmetric both sides):'),
        `${label} includes shared symmetric boundary header`,
      );
      assert.ok(
        txt.includes('(a) the [L4] fails this rule: "A Layer 4 step exists only when it stands on at least two of the lower layers, shown, with the link from each to the inference. An inference that shows fewer than two is not Layer 4. It is the reader\'s opinion, and it has no place in a finding."; or') &&
          txt.includes('These tests apply to the defender and the challenger alike.'),
        `${label} enforces symmetric <2 prior layers (a) and circular-footing (b) UNFOOTED_L4 tests (A1 + Phase 1B)`,
      );
      assert.ok(
        txt.includes('That no quoted row states an [L4] is never a reason to grade it "UNFOOTED_L4": an [L4] is an inference by definition, and demanding a verse that states it is the retired stating-verse test.'),
        `${label} restores exact L180 retired stating-verse ban (F1)`,
      );
      assert.ok(
        !txt.includes('no single quoted verse') &&
          !txt.includes('single-verse') &&
          !txt.includes('fails to show how'),
        `${label} excludes narrowed F1 ("single") and widened A1 ("fails to show how") wording`,
      );
      assert.ok(
        txt.includes('actually contradict or exclude the link') &&
          txt.includes('grade "UNDERDETERMINED"'),
        `${label} enforces textual-exclusion bar vs UNDERDETERMINED`,
      );
      assert.ok(
        !/\bDG-\d+\b|\bSight\s*#?\d+\b|\bConclusion\s*#\d+\b|\bdrift\s+guard/i.test(txt),
        `${label} obeys Rulings 382/383 (ZERO DG/Sight/Conclusion leakage)`,
      );
      assert.ok(!/[\u2013\u2014]/.test(txt), `${label} contains zero em/en dashes`);
    }

    assert.ok(
      ovSys.includes('VETO any "UNFOOTED_L4" that applies the retired stating-verse test when the [L4] meets the rule quoted in (a) and no circular step under (b) is quoted,') &&
        ovSys.includes('VETO any "DEFENDER_LINK_BROKEN" or "CHALLENGER_LINK_BROKEN" that relies on mere non-statement rather than proved textual exclusion') &&
        !ovSys.includes('and shows the link'),
      'Final Oversight explicitly instructs VETO on retired stating-verse UNFOOTED_L4 (meets rule (a), non-circular) and non-statement breaks (F1+A1+Phase 1B+Draft 5)',
    );
  });

  // -------------------------------------------------------------------------
  // T1: Item 1 -- E-CENTRAL-REF enum-by-kind & self-contradiction filter + full_reply
  // -------------------------------------------------------------------------
  await test('T1 (Item 1 & Item 3): E-CENTRAL-REF drops Run 61 answer_check UNDERDETERMINED & Run 60 D4/P4 contradiction + stores full_reply > 4000 chars', async () => {
    assert.equal(normalizeWaveBjGradeByKind('answer_check', 'UNDERDETERMINED'), null);
    assert.equal(normalizeWaveBjGradeByKind('answer_check', 'FAILS (half-answer)'), 'MISSES');
    assert.equal(normalizeWaveBjGradeByKind('link', 'NARROWED (spared)'), 'NARROWED_SPARED');
    assert.equal(normalizeWaveBjGradeByKind('collision', 'DEFENDER_LINK_BROKEN'), 'DEFENDER_LINK_BROKEN');

    const filtered = filterCentralEnforcerReference(
      [
        { id: 'D1', kind: 'link', grade: 'STANDS', layers: GOOD_4L_MT20, reason: 'ok' },
        { id: 'D4', kind: 'link', grade: 'NARROWED_SPARED', layers: GOOD_4L_MT20, reason: 'narrowed' },
        { id: 'V1', kind: 'answer_check', grade: 'UNDERDETERMINED', layers: GOOD_4L_MT20, reason: 'illegal enum' },
        { id: 'V2', kind: 'answer_check', grade: 'MEETS', layers: GOOD_4L_MT20, reason: 'valid' },
        { id: 'P4', kind: 'collision', grade: 'DEFENDER_LINK_BROKEN', layers: GOOD_4L_MT20, reason: 'breaks D4' },
        { id: 'P8', kind: 'collision', grade: 'CHALLENGER_LINK_BROKEN', layers: GOOD_4L_HEB714, reason: 'breaks C2' },
      ],
      SAMPLE_CHECKLIST,
    );
    assert.equal(filtered.droppedInvalidEnums.length, 1);
    assert.ok(filtered.droppedInvalidEnums[0].includes('V1:answer_check:UNDERDETERMINED'));
    assert.equal(filtered.droppedContradictions.length, 1);
    assert.ok(filtered.droppedContradictions[0].includes('D4=NARROWED_SPARED+P4=DEFENDER_LINK_BROKEN'));
    assert.deepEqual(
      filtered.items.map(x => x.id),
      ['D1', 'V2', 'P8'],
    );

    // End-to-end stageEnforcers: verify >4000 char full_reply is NOT sliced
    const cp = makeBaseCp();
    const validBlind: VerdictLedger = {
      links: [
        { id: 'D1', side: 'DEFENDER', status: 'STANDS' },
        { id: 'D4', side: 'DEFENDER', status: 'STANDS', is_keystone: true },
        { id: 'C2', side: 'CHALLENGER', status: 'STANDS' },
      ],
      answer_checks: [
        { id: 'V1', side: 'DEFENDER', verse: 'Matthew 1:20', grade: 'MEETS' },
        { id: 'V2', side: 'DEFENDER', verse: 'Matthew 1:25', grade: 'MEETS' },
        { id: 'V8', side: 'CHALLENGER', verse: 'Hebrews 7:14', grade: 'MEETS' },
      ],
      collisions: [
        { id: 'P4', def_link: 'D4', chal_link: null, verse: 'Matthew 1:20', grade: 'UNDERDETERMINED' },
        { id: 'P8', def_link: null, chal_link: 'C2', verse: 'Hebrews 7:14', grade: 'UNDERDETERMINED' },
      ],
    };
    cp.panel_judgments = [
      {
        seat: 'sol',
        fam: 'openai',
        api_model: 'gpt-6.1-sol',
        role: 'panel',
        raw_text: '',
        removed: false,
        drv_uncured: 0,
        verdict_ledger: validBlind,
        derived_outcome: deriveSeatOutcome(validBlind),
      } as never,
    ];
    const longPad = 'x'.repeat(4500);
    const mockCentralReply = JSON.stringify({
      items: [
        { id: 'V1', kind: 'answer_check', grade: 'UNDERDETERMINED', layers: GOOD_4L_MT20, reason: longPad },
        { id: 'D4', kind: 'link', grade: 'NARROWED_SPARED', layers: GOOD_4L_MT20, reason: 'narrow' },
        { id: 'P4', kind: 'collision', grade: 'DEFENDER_LINK_BROKEN', layers: GOOD_4L_MT20, reason: 'break' },
        { id: 'V8', kind: 'answer_check', grade: 'MISSES', layers: GOOD_4L_HEB714, reason: 'misses' },
      ],
    });
    const transports = {
      llm: {
        call: async () => ({
          text: mockCentralReply,
          usage: { i: 100, o: 100, cr: 0, w5: 0, w1: 0, r: 0 },
          elapsed_ms: 50,
          finish_reason: 'stop',
        }),
      },
    } as unknown as OrchestratorTransports;
    const afterEnf = await stageEnforcers(cp, transports);
    assert.deepEqual((afterEnf.central_enforcer_ref?.items || []).map(x => x.id), ['V8']);
    const enfLog = afterEnf.enforcer_log.find(e => e.rule === 'E-CENTRAL-REF');
    assert.ok(enfLog && (enfLog.full_reply || '').length > 4500, 'E-CENTRAL-REF full_reply must not truncate at 4000');
    assert.ok(enfLog?.cure_reason?.includes('dropped_invalid_enums=[V1:answer_check:UNDERDETERMINED]'));
    assert.ok(enfLog?.cure_reason?.includes('dropped_contradictions=[D4=NARROWED_SPARED+P4=DEFENDER_LINK_BROKEN]'));
  });

  // -------------------------------------------------------------------------
  // T2: Item 2a -- B3 whole-ledger diff-restricted fallback, PARTIAL_REPLY, UNPARSEABLE
  // -------------------------------------------------------------------------
  await test('T2 (Item 2a & Item 3): B3 whole-ledger diff-restricted fallback + PARTIAL_REPLY (missing=[...]) + UNPARSEABLE + un-truncated E-RECON full_reply', async () => {
    const diffs = [
      { item_id: 'C2', kind: 'link' as const, judge_grade: 'STANDS', enforcer_grade: 'UNFOOTED_L4', ref: { id: 'C2', kind: 'link' as const, grade: 'UNFOOTED_L4', layers: GOOD_4L_HEB714, reason: 'no row' } },
      { item_id: 'D4', kind: 'link' as const, judge_grade: 'STANDS', enforcer_grade: 'NARROWED_SPARED', ref: { id: 'D4', kind: 'link' as const, grade: 'NARROWED_SPARED', layers: GOOD_4L_MT20, reason: 'narrow' } },
    ];
    // Run 60 chatgpt pattern: full ledger JSON where C2 changed WITH 4L, D4 changed WITHOUT 4L (compactness rule), D1 (not in diffs!) changed WITH 4L
    const wholeLedger = {
      links: [
        { id: 'D1', side: 'DEFENDER', status: 'UNFOOTED_L4', layers: GOOD_4L_MT20, reason: 'not in diffs' },
        { id: 'D4', side: 'DEFENDER', status: 'NARROWED_SPARED' }, // no 4L -> must NOT be extracted
        { id: 'C2', side: 'CHALLENGER', status: 'UNFOOTED_L4', layers: GOOD_4L_HEB714, reason: 'no Mary tribe row' },
      ],
      answer_checks: [],
      collisions: [],
    };
    const extracted = extractWholeLedgerReconFallback(wholeLedger, diffs, SAMPLE_CHECKLIST);
    assert.equal(extracted.length, 1, 'Strictly extracts ONLY sent diffs carrying valid 4-layer objects');
    assert.equal(extracted[0].item_id, 'C2');
    assert.equal(extracted[0].new_grade, 'UNFOOTED_L4');

    // Now exercise stageSendbackRereadGate Step 1 with 3 seats: sol (PARTIAL_REPLY 1/2), chatgpt (B3 whole-ledger), ergo (UNPARSEABLE)
    const cp = makeBaseCp();
    const blind: VerdictLedger = {
      links: [
        { id: 'D1', side: 'DEFENDER', status: 'STANDS' },
        { id: 'D4', side: 'DEFENDER', status: 'STANDS', is_keystone: true },
        { id: 'C2', side: 'CHALLENGER', status: 'STANDS' },
      ],
      answer_checks: [
        { id: 'V1', side: 'DEFENDER', verse: 'Matthew 1:20', grade: 'MEETS' },
        { id: 'V8', side: 'CHALLENGER', verse: 'Hebrews 7:14', grade: 'MEETS' },
      ],
      collisions: [
        { id: 'P4', def_link: 'D4', chal_link: null, verse: 'Matthew 1:20', grade: 'UNDERDETERMINED' },
        { id: 'P8', def_link: null, chal_link: 'C2', verse: 'Hebrews 7:14', grade: 'UNDERDETERMINED' },
      ],
    };
    cp.central_enforcer_ref = {
      items: [
        { id: 'C2', kind: 'link', grade: 'UNFOOTED_L4', layers: GOOD_4L_HEB714, reason: 'unfooted' },
        { id: 'V8', kind: 'answer_check', grade: 'MISSES', layers: GOOD_4L_HEB714, reason: 'misses' },
      ],
    };
    cp.panel_judgments = ['sol', 'chatgpt', 'ergo'].map(seat => {
      // HF16: seed 1/3 blind MISSES on ergo so V8 passes the 0/3-blind MISSES guard to sol & chatgpt
      const seatBlind: VerdictLedger =
        seat === 'ergo'
          ? {
              ...blind,
              answer_checks: blind.answer_checks.map(a =>
                a.id === 'V8' ? { ...a, grade: 'MISSES' as const } : a,
              ),
            }
          : blind;
      return {
        seat,
        fam: seat === 'ergo' ? 'bedrock' : 'openai',
        api_model: seat,
        role: 'panel',
        raw_text: '',
        removed: false,
        drv_uncured: 0,
        verdict_ledger: seatBlind,
        derived_outcome: deriveSeatOutcome(seatBlind),
        conversation_messages: [{ role: 'user', content: 'judge' }],
      };
    }) as never;

    const longReason = 'r'.repeat(4300);
    const transports = {
      llm: {
        call: async (req: { seat: string }) => {
          if (req.seat === 'sol') {
            return {
              text: JSON.stringify({
                replies: [{ item_id: 'C2', action: 'ACCEPT', new_grade: 'UNFOOTED_L4', layers: GOOD_4L_HEB714, reason: longReason }],
              }),
              usage: { i: 50, o: 50, cr: 0, w5: 0, w1: 0, r: 0 },
              elapsed_ms: 20,
              finish_reason: 'stop',
            };
          }
          if (req.seat === 'chatgpt') {
            return {
              text: JSON.stringify({
                links: [
                  { id: 'D1', side: 'DEFENDER', status: 'STANDS' },
                  { id: 'D4', side: 'DEFENDER', status: 'STANDS' },
                  { id: 'C2', side: 'CHALLENGER', status: 'UNFOOTED_L4', layers: GOOD_4L_HEB714, reason: 'b3 fallback' },
                ],
                answer_checks: [
                  { id: 'V1', side: 'DEFENDER', verse: 'Matthew 1:20', grade: 'MEETS' },
                  { id: 'V8', side: 'CHALLENGER', verse: 'Hebrews 7:14', grade: 'MISSES', quoted_answer: 'Made of a woman carries the flesh through Mary.', layers: GOOD_4L_HEB714 },
                ],
                collisions: blind.collisions,
              }),
              usage: { i: 50, o: 50, cr: 0, w5: 0, w1: 0, r: 0 },
              elapsed_ms: 20,
              finish_reason: 'stop',
            };
          }
          return {
            text: 'Not valid JSON at all',
            usage: { i: 50, o: 10, cr: 0, w5: 0, w1: 0, r: 0 },
            elapsed_ms: 20,
            finish_reason: 'stop',
          };
        },
      },
    } as unknown as OrchestratorTransports;

    const afterRecon = await stageSendbackRereadGate(cp, transports);
    assert.equal(afterRecon.wave_bj_phase, 'RECON_DONE');
    const solLog = afterRecon.enforcer_log.find(e => e.rule === 'E-RECON' && e.seat === 'sol');
    const cgLog = afterRecon.enforcer_log.find(e => e.rule === 'E-RECON' && e.seat === 'chatgpt');
    const ergoLog = afterRecon.enforcer_log.find(e => e.rule === 'E-RECON' && e.seat === 'ergo');
    assert.equal(solLog?.cure_status, 'PARTIAL_REPLY');
    assert.ok(solLog?.cure_reason?.includes('missing=[V8]'));
    assert.ok((solLog?.full_reply || '').length > 4300, 'E-RECON full_reply must not truncate at 4000');
    assert.equal(cgLog?.cure_status, 'REPLIED');
    assert.ok(cgLog?.cure_reason?.includes('B3 whole-ledger diff-restricted fallback'));
    assert.equal((afterRecon.wave_bj_recon_replies?.chatgpt || []).length, 2);
    assert.equal(ergoLog?.cure_status, 'UNPARSEABLE', '0 parsed replies must NEVER log REPLIED');
  });

  // -------------------------------------------------------------------------
  // T3: Item 2b -- ACCEPT === ref_grade, zero synthetic quoted_answer, per-item validateJudgeLedger,
  //     narrow MEETS guard, full Oversight context & un-truncated VETO log
  // -------------------------------------------------------------------------
  await test('T3 (Item 2b & Item 3): ACCEPT === ref_grade, zero fabricated quoted_answer, per-item validateJudgeLedger (ergo P8 & D4/P4), narrow MEETS guard, full Oversight context + VETOS', async () => {
    // Narrow MEETS half-answer guard
    assert.equal(
      hasBareMeetsWithoutRefutation('MEETS: [CR4] the Isaiah-day clock, account-order and seed-row steps.'),
      true,
      'Bare MEETS: with zero refutation clause is rejected',
    );
    assert.equal(
      hasBareMeetsWithoutRefutation('MEETS: [CR4] cites John 3:6. WHY IT FAILS: spiritual rebirth does not negate gennao in Matthew 1:20.'),
      false,
      'Substantive WHY IT FAILS after MEETS: is not false-rejected mechanically',
    );

    // Base valid ledger (Run 60 ergo state after Step 2 retry: D4=UNFOOTED_L4, P4=DEFENDER_LINK_BROKEN, P8=STANDS)
    const ergoBase: VerdictLedger = {
      links: [
        { id: 'D1', side: 'DEFENDER', status: 'STANDS' },
        { id: 'D4', side: 'DEFENDER', status: 'UNFOOTED_L4', layers: GOOD_4L_MT20, reason: 'unfooted' },
        { id: 'C2', side: 'CHALLENGER', status: 'STANDS' },
      ],
      answer_checks: [
        { id: 'V1', side: 'DEFENDER', verse: 'Matthew 1:20', grade: 'MISSES', quoted_answer: 'Ek states origin', layers: GOOD_4L_MT20 },
        { id: 'V2', side: 'DEFENDER', verse: 'Matthew 1:25', grade: 'MISSES', quoted_answer: 'not till', layers: GOOD_4L_MT20 },
        { id: 'V8', side: 'CHALLENGER', verse: 'Hebrews 7:14', grade: 'MEETS' },
      ],
      collisions: [
        {
          id: 'P4',
          target_side: 'DEFENDER',
          def_link: 'D4',
          chal_link: null,
          verse: 'Matthew 1:20',
          grade: 'DEFENDER_LINK_BROKEN',
          pressed_verse: 'Matthew 1:20 "Joseph, thou son of David"',
          quoted_answer: 'Ek states origin',
          why_not_fit: 'Does not negate gennao ek pneumatos hagiou.',
          layers: GOOD_4L_MT20,
        },
        { id: 'P8', target_side: 'CHALLENGER', def_link: null, chal_link: 'C2', verse: 'Hebrews 7:14', grade: 'STANDS' },
      ],
    };
    const baseCheck = validateJudgeLedger(ergoBase, SAMPLE_ROUNDS, KJV_CHECK_OK, SAMPLE_CHECKLIST);
    assert.equal(baseCheck.valid, true, `Base ledger must be valid: ${JSON.stringify(baseCheck.defects)}`);

    const ref: EnforcerReferenceTable = {
      items: [
        { id: 'D4', kind: 'link', grade: 'NARROWED_SPARED', layers: GOOD_4L_MT20, reason: 'narrowed' },
        { id: 'P8', kind: 'collision', grade: 'CHALLENGER_LINK_BROKEN', layers: GOOD_4L_HEB714, reason: 'breaks C2' },
        { id: 'V2', kind: 'answer_check', grade: 'UNDERDETERMINED', layers: GOOD_4L_MT20, reason: 'bad ref' },
        { id: 'V8', kind: 'answer_check', grade: 'MISSES', layers: GOOD_4L_HEB714, reason: 'misses Heb 7:14' },
      ],
    };
    const replies: ReconsiderationReply[] = [
      // Run 60 ergo D4 -> NARROWED_SPARED while P4 breaks D4 -> MUST BE REFUSED (NARROWED_BROKEN_CONTRADICTION)
      { item_id: 'D4', action: 'ACCEPT', new_grade: 'NARROWED_SPARED', layers: GOOD_4L_MT20, reason: 'narrowed' },
      // Run 60 ergo P8 -> CHALLENGER_LINK_BROKEN WITHOUT quoted_answer or KJV pressed_verse -> MUST BE REFUSED (no fabricated quoted_answer!)
      { item_id: 'P8', action: 'ACCEPT', new_grade: 'CHALLENGER_LINK_BROKEN', layers: GOOD_4L_HEB714, reason: 'no tribe row' },
      // Run 61 WALL-16058: ACCEPT new_grade="MEETS" when ref_grade="UNDERDETERMINED" -> MUST BE REFUSED
      { item_id: 'V2', action: 'ACCEPT', new_grade: 'MEETS', layers: GOOD_4L_MT20, reason: 'mismatched grade' },
      // Valid Run 61 ACCEPT -> MISSES carrying real quoted_answer -> MUST APPLY & KEEP quoted_answer
      { item_id: 'V8', action: 'ACCEPT', new_grade: 'MISSES', quoted_answer: 'Made of a woman carries the flesh through Mary.', layers: GOOD_4L_HEB714, reason: 'no Judah row' },
    ];

    const applied = applyReconsiderationAndOversight(
      ergoBase,
      'ergo',
      ref,
      replies,
      [],
      undefined,
      { rounds: SAMPLE_ROUNDS, checklist: SAMPLE_CHECKLIST, kjvCheckFn: KJV_CHECK_OK },
    );
    assert.equal(applied.ledger.links.find(l => l.id === 'D4')?.status, 'UNFOOTED_L4', 'D4 NARROWED_BROKEN_CONTRADICTION refused');
    assert.equal(applied.ledger.collisions.find(c => c.id === 'P8')?.grade, 'STANDS', 'P8 missing quote refused (never fabricated)');
    assert.equal(applied.ledger.collisions.find(c => c.id === 'P8')?.quoted_answer, undefined, 'Zero fabricated quoted_answer');
    assert.equal(applied.ledger.answer_checks.find(a => a.id === 'V2')?.grade, 'MISSES', 'ACCEPT new_grade !== ref_grade refused');
    const v8 = applied.ledger.answer_checks.find(a => a.id === 'V8');
    assert.equal(v8?.grade, 'MISSES', 'Valid V8 ACCEPT applied');
    assert.equal(v8?.quoted_answer, 'Made of a woman carries the flesh through Mary.', 'quoted_answer preserved on ACCEPT -> MISSES');
    const postVal = validateJudgeLedger(applied.ledger, SAMPLE_ROUNDS, KJV_CHECK_OK, SAMPLE_CHECKLIST);
    assert.equal(postVal.valid, true, 'Final ledger remains 100% valid after per-item guard');

    // Full Phase 4 Oversight pass: verify full context sent + un-truncated full_reply + VETOS=[sol:V2]
    const cp = makeBaseCp();
    cp.wave_bj_phase = 'RECON_DONE';
    cp.central_enforcer_ref = {
      items: [{ id: 'V2', kind: 'answer_check', grade: 'MEETS', layers: GOOD_4L_MT20, reason: 'meets' }],
    };
    cp.wave_bj_recon_replies = { sol: [] }; // sol omitted V2!
    cp.wave_bj_blind_majority_disagreed = [];
    cp.panel_judgments = [
      {
        seat: 'sol',
        fam: 'openai',
        api_model: 'gpt-6.1-sol',
        role: 'panel',
        raw_text: '',
        removed: false,
        drv_uncured: 0,
        verdict_ledger: ergoBase,
        derived_outcome: deriveSeatOutcome(ergoBase),
      } as never,
    ];
    let capturedOversightUserMsg = '';
    const longFiller = 'y'.repeat(4400);
    const transports = {
      llm: {
        call: async (req: { messages: Array<{ role: string; content: string }> }) => {
          capturedOversightUserMsg = req.messages[req.messages.length - 1].content;
          return {
            text: JSON.stringify({
              decisions: [
                { seat: 'sol', item_id: 'P4', verdict: 'APPROVE', layers: GOOD_4L_MT20, reason: longFiller },
                { seat: 'sol', item_id: 'V2', verdict: 'VETO', layers: GOOD_4L_MT20, reason: 'Run 61 late V2 veto past 4000 chars' },
              ],
            }),
            usage: { i: 100, o: 100, cr: 0, w5: 0, w1: 0, r: 0 },
            elapsed_ms: 40,
            finish_reason: 'stop',
          };
        },
      },
      db: {
        readVersesByRefs: async () => [
          { book: 'Matthew', chapter: 1, verse: 20, text: 'But while he thought on these things, behold, the angel of the Lord appeared unto him in a dream, saying, Joseph, thou son of David, fear not to take unto thee Mary thy wife: for that which is conceived in her is of the Holy Ghost.' },
        ],
      },
    } as unknown as OrchestratorTransports;
    const afterOv = await stageSendbackRereadGate(cp, transports);
    assert.ok(capturedOversightUserMsg.includes('"pressed_verse":'), 'Oversight receives pressed_verse');
    assert.ok(capturedOversightUserMsg.includes('"quoted_answer":'), 'Oversight receives quoted_answer');
    assert.ok(capturedOversightUserMsg.includes('"why_not_fit":'), 'Oversight receives why_not_fit');
    assert.ok(capturedOversightUserMsg.includes('"recon_status": "OMITTED"'), 'Oversight sees omitted E-RECON status');
    const ovLog = afterOv.enforcer_log.find(e => e.rule === 'E-OVERSIGHT-FINAL');
    assert.ok((ovLog?.full_reply || '').length > 4400, 'E-OVERSIGHT-FINAL full_reply is un-truncated');
    assert.ok(ovLog?.cure_reason?.includes('VETOS=[sol:V2]'), 'E-OVERSIGHT-FINAL cure_reason lists VETOS=[sol:V2]');
    assert.equal(afterOv.panel_judgments[0].verdict_ledger?.answer_checks.find(a => a.id === 'V2')?.grade, 'MEETS');
  });

  // -------------------------------------------------------------------------
  // T4: Item 4 -- PANEL_RESERVE_SUB syncs seats.judges & panel_meta.panel_expected
  // -------------------------------------------------------------------------
  await test('T4 (Item 4): PANEL_RESERVE_SUB replaces failed minimax4 with ergo in seats.judges & panel_meta.panel_expected', async () => {
    const cp = makeBaseCp();
    cp.panel_meta = {
      prompts_sent: [
        { seat: 'sol', stage: 'PANEL_JUDGING', text: 'p1' },
        { seat: 'chatgpt', stage: 'PANEL_JUDGING', text: 'p2' },
        { seat: 'minimax4', stage: 'PANEL_JUDGING', text: 'p3' },
      ],
      panel_effective: [],
      panel_expected: ['sol', 'chatgpt', 'minimax4'],
      pass_count: 1,
      alt_needed: false,
      panel_failed: null,
      derived_outcome: null,
    };
    const okLedger: VerdictLedger = {
      links: [
        { id: 'D1', side: 'DEFENDER', status: 'STANDS' },
        { id: 'D4', side: 'DEFENDER', status: 'STANDS', is_keystone: true },
        { id: 'C2', side: 'CHALLENGER', status: 'STANDS' },
      ],
      answer_checks: [
        { id: 'V1', side: 'DEFENDER', verse: 'Matthew 1:20', grade: 'MEETS' },
        { id: 'V2', side: 'DEFENDER', verse: 'Matthew 1:25', grade: 'MEETS' },
        { id: 'V8', side: 'CHALLENGER', verse: 'Hebrews 7:14', grade: 'MEETS' },
      ],
      collisions: [
        { id: 'P4', def_link: 'D4', chal_link: null, verse: 'Matthew 1:20', grade: 'UNDERDETERMINED' },
        { id: 'P8', def_link: null, chal_link: 'C2', verse: 'Hebrews 7:14', grade: 'UNDERDETERMINED' },
      ],
    };
    const mkOutcome = (seat: string) => ({
      seat,
      fam: 'openai' as const,
      api_model: seat,
      role: 'panel' as const,
      raw_text: '',
      removed: false,
      drv_uncured: 0,
      verdict_ledger: okLedger,
      derived_outcome: deriveSeatOutcome(okLedger),
    });
    cp.pending_panel_sub = {
      failed_slot_idx: 2,
      failed_seat: 'minimax4',
      failed_reason: 'timeout 660100ms',
      succeeded_outcomes: [mkOutcome('sol'), mkOutcome('chatgpt')] as never,
      slot_outcomes: [mkOutcome('sol'), mkOutcome('chatgpt'), null] as never,
      remaining_failed_slots: [],
      tried_seats: ['minimax4'],
    };
    cp.posture_accepted = { sol: true, chatgpt: true, ergo: true };
    const transports = {
      llm: {
        call: async () => ({
          text: JSON.stringify(okLedger),
          usage: { i: 100, o: 100, cr: 0, w5: 0, w1: 0, r: 0 },
          elapsed_ms: 40,
          finish_reason: 'end_turn',
        }),
      },
      db: { readVersesByRefs: async () => [] },
    } as unknown as OrchestratorTransports;
    const afterSub = await stagePanelReserveSub(cp, transports);
    assert.deepEqual(
      (afterSub.seats?.judges || []).map(j => j.seat),
      ['sol', 'chatgpt', 'ergo'],
      'syncedSeats.judges replaces minimax4 with ergo at slot 2',
    );
    assert.equal(afterSub.seats?.reserve, null);
    assert.deepEqual(afterSub.panel_meta?.panel_expected, ['sol', 'chatgpt', 'ergo']);
    assert.ok(!(afterSub.panel_meta?.panel_expected || []).includes('minimax4'));
  });

  // -------------------------------------------------------------------------
  // T5: Item 5 -- formatL2Sheet preserves G3933 parthenos on BOTH Luke 1:27 AND Matthew 1:23
  // -------------------------------------------------------------------------
  await test('T5 (Item 5): formatL2Sheet keeps G3933 parthenos visible on BOTH Luke 1:27 AND Matthew 1:23 without repeating long glosses or emitting LEFT OFF:', () => {
    const owRows = [
      { book: 'Luke', chapter: 1, verse: 27, transliteration: 'parthenos', strongs_number: 'G3933', morph: 'N-ASF' },
      { book: 'Matthew', chapter: 1, verse: 23, transliteration: 'idou', strongs_number: 'G3708', morph: 'V-2AAM-2S' },
      { book: 'Matthew', chapter: 1, verse: 23, transliteration: 'parthenos', strongs_number: 'G3933', morph: 'N-NSF' },
      { book: 'Matthew', chapter: 1, verse: 23, transliteration: 'gaster', strongs_number: 'G1064', morph: 'N-DSF' },
    ];
    const lxRows = [
      { strongs_number: 'G3933', transliteration: 'parthenos', anchor_gloss: 'a maiden; by implication, an unmarried daughter:--virgin.' },
      { strongs_number: 'G3708', transliteration: 'horao', anchor_gloss: 'to stare at, i.e. discern clearly:--behold, see.' },
      { strongs_number: 'G1064', transliteration: 'gaster', anchor_gloss: 'the stomach; by analogy, the matrix:--belly, with child, womb.' },
    ];
    // Case A: without keepStrongs (Luke 1:27 hits G3933 first -> Matthew 1:23 must STILL list G3933 parthenos!)
    const sheetA = formatL2Sheet(owRows, lxRows, []);
    assert.ok(!sheetA.includes('LEFT OFF:'), 'Ruling 180 Item 13 preserved (no LEFT OFF:)');
    const mt23LinesA = sheetA.split('\n').filter(l => l.startsWith('Matthew 1:23 -- '));
    assert.ok(mt23LinesA.some(l => l.includes('G3933 parthenos')), `Matthew 1:23 must include G3933 parthenos: ${mt23LinesA.join(' | ')}`);
    const glossMatchesA = sheetA.match(/an unmarried daughter:--virgin/g) || [];
    assert.equal(glossMatchesA.length, 1, 'Full gloss emitted ONCE (compact cross-ref avoids cap bloat)');

    // Case B: with keepStrongs=['G3933'] (Tier 1 emits G3933 at top -> BOTH Luke 1:27 AND Matthew 1:23 get cross-ref!)
    const sheetB = formatL2Sheet(owRows, lxRows, ['G3933']);
    assert.ok(sheetB.split('\n').some(l => l.startsWith('Luke 1:27 -- ') && l.includes('G3933 parthenos')));
    assert.ok(sheetB.split('\n').some(l => l.startsWith('Matthew 1:23 -- ') && l.includes('G3933 parthenos')));
  });

  // -------------------------------------------------------------------------
  // T6: Item 6 -- 4-surface panel_split === '0-0-3' on unanimous UNDERDETERMINED
  // -------------------------------------------------------------------------
  await test('T6 (Item 6): 4-surface panel_split === "0-0-3" on unanimous UNDERDETERMINED (verdict_ledger, score_panel, odv1.js, SQL migration)', () => {
    const undLedger: VerdictLedger = {
      links: [
        { id: 'D1', side: 'DEFENDER', status: 'UNFOOTED_L4', layers: GOOD_4L_MT20 },
        { id: 'D4', side: 'DEFENDER', status: 'UNFOOTED_L4', is_keystone: true, layers: GOOD_4L_MT20 },
        { id: 'C2', side: 'CHALLENGER', status: 'UNFOOTED_L4', layers: GOOD_4L_HEB714 },
        { id: 'C3', side: 'CHALLENGER', status: 'UNFOOTED_L4', layers: GOOD_4L_HEB714 },
      ],
      answer_checks: [],
      collisions: [],
    };
    const undDerived = deriveSeatOutcome(undLedger);
    assert.equal(undDerived.result_word, 'UNDERDETERMINED');

    // Surface 1: core/verdict_ledger.ts
    const agg = aggregatePanelOutcomes([
      { seat: 'sol', derived: undDerived, removed: false },
      { seat: 'chatgpt', derived: undDerived, removed: false },
      { seat: 'ergo', derived: undDerived, removed: false },
    ]);
    assert.equal(agg.outcome, 'UNDERDETERMINED');
    assert.equal(agg.panel_split, '0-0-3');

    // Surface 2: handlers/score_panel.ts
    const scored = runScorePanel({
      judgments: ['sol', 'chatgpt', 'ergo'].map(seat => ({
        seat,
        framework_verdict: 'BROKEN',
        defense_standing: 'COLLAPSED',
        challenge_standing: 'COLLAPSED',
        conceded_links: 3,
        challenger_conceded_links: 3,
        engine_result_word: 'UNDERDETERMINED',
        removed: false,
      })),
    });
    assert.equal(scored.outcome, 'UNDERDETERMINED');
    assert.equal(scored.panel_split, '0-0-3');

    // Surface 3: vercel-dashboard/public/odv1.js
    const odv1Src = fs.readFileSync(path.join(REPO_ROOT, 'vercel-dashboard/public/odv1.js'), 'utf8');
    const fnStart = odv1Src.indexOf('function odJudgeWord');
    const fnEnd = odv1Src.indexOf('function odPanelDisp');
    assert.ok(fnStart >= 0 && fnEnd > fnStart);
    const sandbox: Record<string, unknown> = {};
    vm.runInNewContext(odv1Src.slice(fnStart, fnEnd), sandbox);
    const odOutcomeSplit = sandbox.odOutcomeSplit as (js: unknown[], fallback: string, row: unknown) => string;
    const uiSplit = odOutcomeSplit(
      [
        { seat: 'sol', verdict: 'BROKEN', defense_standing: 'COLLAPSED', challenge_standing: 'COLLAPSED' },
        { seat: 'chatgpt', verdict: 'BROKEN', defense_standing: 'COLLAPSED', challenge_standing: 'COLLAPSED' },
        { seat: 'ergo', verdict: 'BROKEN', defense_standing: 'COLLAPSED', challenge_standing: 'COLLAPSED' },
      ],
      '3-0',
      {},
    );
    assert.equal(uiSplit, '0-0-3');

    // Surface 4: SQL migration file
    const sqlPath = path.join(REPO_ROOT, 'candidate/wave_bj_hf2_v0732/fix_derive_debate_outcome_split_003.sql');
    const sql = fs.readFileSync(sqlPath, 'utf8');
    assert.ok(sql.includes("43c6c1041b11e3fac0f02c07ccef820c"), 'SQL migration checks exact prior prosrc_md5');
    assert.ok(sql.includes("f7854ff372ee15c3180c006d9fb9a819"), 'SQL migration asserts exact new prosrc_md5');
    assert.ok(sql.includes("v_split := v_dw::text || '-' || v_cw::text || '-' || v_uw::text || v_split_suffix;"));
    assert.ok(sql.includes('REVOKE ALL ON FUNCTION public.derive_debate_outcome(uuid) FROM PUBLIC, anon, authenticated;'));
    assert.ok(sql.includes('GRANT EXECUTE ON FUNCTION public.derive_debate_outcome(uuid) TO postgres, service_role, lab_seat;'));
  });

  // -------------------------------------------------------------------------
  // T7: Item 7 -- E-CLOSECON 'SINGLE-COPY' & SENDBACK_REREAD_GATE_STEP_1 / STEP_2 timing
  // -------------------------------------------------------------------------
  await test('T7 (Item 7): E-CLOSECON logs SINGLE-COPY on 1-of-2 candidate & runner.ts preserves SENDBACK_REREAD_GATE_STEP_1 / STEP_2', async () => {
    // 7a: E-CLOSECON single-copy candidate -> cure_status === 'SINGLE-COPY' (NOT 'CONFIRMED')
    const cpClose = makeBaseCp();
    cpClose.rounds = {
      ...SAMPLE_ROUNDS,
      CR4: 'CLOSE\nD1: Joseph named father.',
      DR3: 'LINK 3: SUPPORTED -- Davidic flesh through Mary (prodelos G4271).\n[L1] Hebrews 7:14 "For [it is] evident that our Lord sprang out of Juda; of which tribe Moses spake nothing concerning priesthood."',
      DR4: 'CLOSE\nC1: Mary alone carried seed.\nC3: New closing claim contradicting DR3.\n[L1] Galatians 4:4 "But when the fulness of the time was come, God sent forth his Son, made of a woman, made under the law,"',
    };
    let closeCallIdx = 0;
    const closeTransports = {
      llm: {
        call: async (req: { stage: string }) => {
          if (req.stage.includes('FORFEIT')) {
            return {
              text: 'DEFENDER: NO FORFEIT\nCHALLENGER: NO FORFEIT',
              usage: { i: 20, o: 10, cr: 0, w5: 0, w1: 0, r: 0 },
              elapsed_ms: 10,
              finish_reason: 'stop',
            };
          }
          closeCallIdx++;
          // Copy 1 emits CONFIRMED on CHALLENGER X1 LINK 3; Copy 2 emits NOT A CONTRADICTION -> 1-of-2 SINGLE-COPY!
          const text =
            closeCallIdx === 1
              ? 'CLOSE-CONTRADICTION: X1 -- CHALLENGER -- LINK 3 -- CONFIRMED -- EARLIER [DR3] "Davidic flesh through Mary" -- CLOSING [DR4] "New closing claim contradicting DR3" -- [L1] Hebrews 7:14 "For [it is] evident that our Lord sprang out of Juda; of which tribe Moses spake nothing concerning priesthood." | [L2] prodelos (G4271) | [L3] Galatians 4:4 "made of a woman" | [L4] Copy 1 alone flagged a contradiction.'
              : 'CLOSE-CONTRADICTION: X1 -- CHALLENGER -- LINK 3 -- NOT A CONTRADICTION -- EARLIER [DR3] "Davidic flesh through Mary" -- CLOSING [DR4] "New closing claim contradicting DR3" -- [L1] Hebrews 7:14 "For [it is] evident that our Lord sprang out of Juda; of which tribe Moses spake nothing concerning priesthood." | [L2] prodelos (G4271) | [L3] Galatians 4:4 "made of a woman" | [L4] Copy 2 saw no contradiction.';
          return {
            text,
            usage: { i: 20, o: 20, cr: 0, w5: 0, w1: 0, r: 0 },
            elapsed_ms: 10,
            finish_reason: 'stop',
          };
        },
      },
      db: {
        readKjvVerses: async () => [
          {
            book: 'Hebrews',
            chapter: 7,
            verse: 14,
            text: 'For [it is] evident that our Lord sprang out of Juda; of which tribe Moses spake nothing concerning priesthood.',
          },
          {
            book: 'Galatians',
            chapter: 4,
            verse: 4,
            text: 'But when the fulness of the time was come, God sent forth his Son, made of a woman, made under the law,',
          },
        ],
      },
    } as unknown as OrchestratorTransports;
    const cpWithPartial = {
      ...cpClose,
      close_enforcer_partial: {
        def_r1_text: 'NONE',
        def_r2_text: 'NONE',
        cands: [
          {
            id: 'X1',
            side: 'CHALLENGER',
            link: '3',
            earlier_round: 'DR3',
            earlier_quote: 'Davidic flesh through Mary',
            closing_round: 'DR4',
            closing_quote: 'New closing claim contradicting DR3',
          },
        ],
      },
    } as DebateCheckpoint;
    const afterClose = await stagePrePanelCloseChal(cpWithPartial, closeTransports);
    const c1Row = afterClose.enforcer_log.find(
      e => e.rule === 'E-CLOSECON' && e.cure_reason?.includes('1-of-2 SINGLE-COPY CANDIDATE'),
    );
    const c2Row = afterClose.enforcer_log.find(
      e => e.rule === 'E-CLOSECON' && e.cure_status === 'NOT A CONTRADICTION',
    );
    assert.ok(c1Row, `Copy 1 single-copy candidate row must exist; got=${JSON.stringify(afterClose.enforcer_log.map(e => ({ rule: e.rule, status: e.cure_status, reason: e.cure_reason })))}`);
    assert.equal(c1Row?.cure_status, 'SINGLE-COPY', 'Unconfirmed 1-of-2 candidate MUST log cure_status=SINGLE-COPY');
    assert.ok(c2Row, 'NOT A CONTRADICTION rows stay NOT A CONTRADICTION');

    // 7b: runner.ts stepDebate preserves SENDBACK_REREAD_GATE_STEP_1 AND SENDBACK_REREAD_GATE_STEP_2
    const cpStep = makeBaseCp();
    cpStep.stage_cursor = 'SENDBACK_REREAD_GATE';
    const blind: VerdictLedger = {
      links: [
        { id: 'D1', side: 'DEFENDER', status: 'STANDS' },
        { id: 'D4', side: 'DEFENDER', status: 'STANDS', is_keystone: true },
        { id: 'C2', side: 'CHALLENGER', status: 'STANDS' },
      ],
      answer_checks: [
        { id: 'V1', side: 'DEFENDER', verse: 'Matthew 1:20', grade: 'MEETS' },
        { id: 'V8', side: 'CHALLENGER', verse: 'Hebrews 7:14', grade: 'MEETS' },
      ],
      collisions: [
        { id: 'P4', def_link: 'D4', chal_link: null, verse: 'Matthew 1:20', grade: 'UNDERDETERMINED' },
        { id: 'P8', def_link: null, chal_link: 'C2', verse: 'Hebrews 7:14', grade: 'UNDERDETERMINED' },
      ],
    };
    cpStep.central_enforcer_ref = {
      items: [{ id: 'C2', kind: 'link', grade: 'UNFOOTED_L4', layers: GOOD_4L_HEB714, reason: 'unfooted' }],
    };
    cpStep.panel_judgments = [
      {
        seat: 'sol',
        fam: 'openai',
        api_model: 'gpt-6.1-sol',
        role: 'panel',
        raw_text: '',
        removed: false,
        drv_uncured: 0,
        verdict_ledger: blind,
        derived_outcome: deriveSeatOutcome(blind),
        conversation_messages: [{ role: 'user', content: 'judge' }],
      } as never,
    ];
    const stepTransports = {
      llm: {
        call: async (req: { stage: string }) => {
          if (req.stage === 'WAVE_BJ_RECONSIDERATION') {
            return {
              text: JSON.stringify({
                replies: [{ item_id: 'C2', action: 'ACCEPT', new_grade: 'UNFOOTED_L4', layers: GOOD_4L_HEB714, reason: 'accept' }],
              }),
              usage: { i: 20, o: 20, cr: 0, w5: 0, w1: 0, r: 0 },
              elapsed_ms: 15,
              finish_reason: 'stop',
            };
          }
          return {
            text: JSON.stringify({
              decisions: [{ seat: 'sol', item_id: 'C2', verdict: 'APPROVE', layers: GOOD_4L_HEB714, reason: 'ok' }],
            }),
            usage: { i: 20, o: 20, cr: 0, w5: 0, w1: 0, r: 0 },
            elapsed_ms: 15,
            finish_reason: 'stop',
          };
        },
      },
      db: { readVersesByRefs: async () => [] },
    } as unknown as OrchestratorTransports;
    const s1 = await stepDebate(cpStep, stepTransports);
    assert.equal(s1.stage_cursor, 'SENDBACK_REREAD_GATE');
    assert.ok(s1.stage_times?.SENDBACK_REREAD_GATE_STEP_1, 'Step 1 recorded SENDBACK_REREAD_GATE_STEP_1');
    const s2 = await stepDebate(s1, stepTransports);
    assert.ok(s2.stage_times?.SENDBACK_REREAD_GATE_STEP_1, 'Step 1 timing preserved after Step 2');
    assert.ok(s2.stage_times?.SENDBACK_REREAD_GATE_STEP_2, 'Step 2 recorded SENDBACK_REREAD_GATE_STEP_2');
  });

  // -------------------------------------------------------------------------
  // T8: DEF-HF2-1..3 Adversarial Regressions (87-verse L2, paired E-RECON, Oversight/KJV lockstep)
  // -------------------------------------------------------------------------
  await test('T8 (DEF-HF2-1..3): 87-verse L2 keeps G3933 parthenos on Matthew 1:23 (keepStrongs=[]), paired E-RECON commits order-independently, and Oversight+KJV stay lockstep with resolveValidatedReconAcceptGrade', async () => {
    // DEF-HF2-1: Realistic 87-verse alphabetical sheet (1 Chronicles..Romans) with keepStrongs=[]
    const books87: Array<{ book: string; chapter: number; verse: number }> = [];
    for (let i = 1; i <= 75; i++) {
      books87.push({ book: i <= 35 ? '1 Chronicles' : 'Exodus', chapter: 1, verse: i });
    }
    books87.push({ book: 'Luke', chapter: 1, verse: 27 }); // verse #76
    books87.push({ book: 'Matthew', chapter: 1, verse: 23 }); // verse #77
    for (let i = 1; i <= 10; i++) {
      books87.push({ book: 'Romans', chapter: 1, verse: i });
    }
    const commonSns = ['G2316', 'G2962', 'G3056', 'G444', 'G5207'];
    const ow87: Array<Record<string, unknown>> = [];
    const lx87: Array<Record<string, unknown>> = [
      { strongs_number: 'G3933', transliteration: 'parthenos', gloss: 'a virgin, unmarried maiden; of marriageable age' },
      { strongs_number: 'G3708', transliteration: 'idou', gloss: 'behold, lo, see' },
    ];
    for (const csn of commonSns) {
      lx87.push({
        strongs_number: csn,
        transliteration: `common_${csn}`,
        gloss: `common lexical entry ${csn} `.repeat(10).trim(),
      });
    }
    let uniqCounter = 6000;
    for (const v of books87) {
      for (const csn of commonSns) {
        ow87.push({ book: v.book, chapter: v.chapter, verse: v.verse, strongs_number: csn, transliteration: `common_${csn}`, pos: 'N' });
      }
      if ((v.book === 'Luke' && v.chapter === 1 && v.verse === 27) || (v.book === 'Matthew' && v.chapter === 1 && v.verse === 23)) {
        ow87.push({ book: v.book, chapter: v.chapter, verse: v.verse, strongs_number: 'G3933', transliteration: 'parthenos', pos: 'N' });
        ow87.push({ book: v.book, chapter: v.chapter, verse: v.verse, strongs_number: 'G3708', transliteration: 'idou', pos: 'V' });
      }
      for (let k = 0; k < 4; k++) {
        const sn = `G${uniqCounter++}`;
        ow87.push({ book: v.book, chapter: v.chapter, verse: v.verse, strongs_number: sn, transliteration: `word_${sn}`, pos: 'N' });
        lx87.push({
          strongs_number: sn,
          transliteration: `word_${sn}`,
          gloss: `substantive gloss definition for ${sn} covering semantic range `.repeat(3).trim(),
        });
      }
    }
    const sheet87 = formatL2Sheet(ow87, lx87, [], 40000);
    const body87 = sheet87.slice(sheet87.indexOf('\n') + 1);
    assert.ok(body87.length <= 40000, `87-verse sheet body stayed <= 40000 chars (got ${body87.length})`);
    assert.ok(!sheet87.includes('LEFT OFF:'), 'Zero LEFT OFF: bloat (Ruling 180 Item 13)');
    const mt23Lines = sheet87.split('\n').filter(l => l.startsWith('Matthew 1:23 --'));
    assert.ok(
      mt23Lines.some(l => l.includes('G3933') && l.includes('parthenos')),
      `Matthew 1:23 MUST carry G3933 parthenos on 87-verse sheet with keepStrongs=[]; got=${JSON.stringify(mt23Lines)}`,
    );

    // DEF-HF2-2: Paired E-RECON updates [D4 -> NARROWED_SPARED, V1 -> MEETS, P4 -> UNDERDETERMINED] commit order-independently
    const pairedBase: VerdictLedger = {
      links: [
        { id: 'D1', side: 'DEFENDER', status: 'STANDS' },
        { id: 'D4', side: 'DEFENDER', status: 'UNFOOTED_L4', layers: GOOD_4L_MT20, reason: 'unfooted' },
        { id: 'C2', side: 'CHALLENGER', status: 'STANDS' },
      ],
      answer_checks: [
        { id: 'V1', side: 'DEFENDER', verse: 'Matthew 1:20', grade: 'MISSES', quoted_answer: 'Ek states origin', layers: GOOD_4L_MT20 },
        { id: 'V2', side: 'DEFENDER', verse: 'Matthew 1:25', grade: 'MEETS' },
        { id: 'V8', side: 'CHALLENGER', verse: 'Hebrews 7:14', grade: 'MEETS' },
      ],
      collisions: [
        {
          id: 'P4',
          target_side: 'DEFENDER',
          def_link: 'D4',
          chal_link: null,
          verse: 'Matthew 1:20',
          grade: 'DEFENDER_LINK_BROKEN',
          pressed_verse: 'Matthew 1:20 "Joseph, thou son of David"',
          quoted_answer: 'Ek states origin',
          why_not_fit: 'Does not negate gennao ek.',
          layers: GOOD_4L_MT20,
        },
        { id: 'P8', target_side: 'CHALLENGER', def_link: null, chal_link: 'C2', verse: 'Hebrews 7:14', grade: 'STANDS' },
      ],
    };
    const pairedRef: EnforcerReferenceTable = {
      items: [
        { id: 'D4', kind: 'link', grade: 'NARROWED_SPARED', layers: GOOD_4L_MT20, reason: 'narrowed' },
        { id: 'V1', kind: 'answer_check', grade: 'MEETS', layers: GOOD_4L_MT20, reason: 'meets' },
        { id: 'P4', kind: 'collision', grade: 'UNDERDETERMINED', layers: GOOD_4L_MT20, reason: 'undetermined' },
      ],
    };
    const pairedReplies: ReconsiderationReply[] = [
      { item_id: 'D4', action: 'ACCEPT', new_grade: 'NARROWED_SPARED', layers: GOOD_4L_MT20, reason: 'narrowed' },
      { item_id: 'V1', action: 'ACCEPT', new_grade: 'MEETS', layers: GOOD_4L_MT20, reason: 'meets' },
      { item_id: 'P4', action: 'ACCEPT', new_grade: 'UNDERDETERMINED', layers: GOOD_4L_MT20, reason: 'downgraded' },
    ];
    const pairedApplied = applyReconsiderationAndOversight(
      pairedBase,
      'sol',
      pairedRef,
      pairedReplies,
      [],
      undefined,
      { rounds: SAMPLE_ROUNDS, checklist: SAMPLE_CHECKLIST, kjvCheckFn: KJV_CHECK_OK },
    );
    assert.equal(pairedApplied.applied, 3, 'All 3 paired ACCEPTs applied via bounded retry pass');
    assert.equal(pairedApplied.refused, 0, 'Zero false refusals on valid paired updates');
    assert.equal(pairedApplied.ledger.links.find(l => l.id === 'D4')?.status, 'NARROWED_SPARED');
    assert.equal(pairedApplied.ledger.answer_checks.find(a => a.id === 'V1')?.grade, 'MEETS');
    assert.equal(pairedApplied.ledger.collisions.find(c => c.id === 'P4')?.grade, 'UNDERDETERMINED');
    assert.equal(validateJudgeLedger(pairedApplied.ledger, SAMPLE_ROUNDS, KJV_CHECK_OK, SAMPLE_CHECKLIST).valid, true);

    // DEF-HF2-3: Shared helper + 3B (invalid ACCEPT cannot bypass Oversight) + 3C (omitted new_grade ACCEPT triggers BOTH Oversight AND KJV hydration)
    assert.equal(
      resolveValidatedReconAcceptGrade(
        { item_id: 'V1', action: 'ACCEPT', new_grade: 'MEETS', layers: GOOD_4L_MT20 },
        { id: 'V1', kind: 'answer_check', grade: 'UNANSWERED', layers: GOOD_4L_MT20, reason: 'unans' },
      ),
      null,
      'Mismatched new_grade returns null',
    );
    assert.equal(
      resolveValidatedReconAcceptGrade(
        { item_id: 'P4', action: 'ACCEPT', layers: GOOD_4L_MT20 },
        { id: 'P4', kind: 'collision', grade: 'DEFENDER_LINK_BROKEN', layers: GOOD_4L_MT20, reason: 'breaks' },
      ),
      'DEFENDER_LINK_BROKEN',
      'Valid 4L ACCEPT omitting new_grade resolves to refItem.grade',
    );

    const cp3 = makeBaseCp();
    cp3.wave_bj_phase = 'RECON_DONE';
    cp3.central_enforcer_ref = {
      items: [
        { id: 'V1', kind: 'answer_check', grade: 'UNANSWERED', layers: GOOD_4L_MT20, reason: 'unanswered' },
        { id: 'P4', kind: 'collision', grade: 'DEFENDER_LINK_BROKEN', layers: GOOD_4L_MT20, reason: 'breaks D4' },
      ],
    };
    const blind3: VerdictLedger = {
      links: [
        { id: 'D1', side: 'DEFENDER', status: 'STANDS' },
        { id: 'D4', side: 'DEFENDER', status: 'STANDS', is_keystone: true },
        { id: 'C2', side: 'CHALLENGER', status: 'STANDS' },
      ],
      answer_checks: [
        { id: 'V1', side: 'DEFENDER', verse: 'Matthew 1:20', grade: 'MISSES', quoted_answer: 'Ek states origin', layers: GOOD_4L_MT20 },
        { id: 'V2', side: 'DEFENDER', verse: 'Matthew 1:25', grade: 'MEETS' },
        { id: 'V8', side: 'CHALLENGER', verse: 'Hebrews 7:14', grade: 'MEETS' },
      ],
      collisions: [
        { id: 'P4', target_side: 'DEFENDER', def_link: 'D4', chal_link: null, verse: 'Matthew 1:20', grade: 'UNDERDETERMINED' },
        { id: 'P8', target_side: 'CHALLENGER', def_link: null, chal_link: 'C2', verse: 'Hebrews 7:14', grade: 'STANDS' },
      ],
    };
    cp3.wave_bj_recon_replies = {
      sol: [
        // 3B: illegal new_grade='MEETS' when ref='UNANSWERED' -> MUST NOT hide V1 from Oversight!
        { item_id: 'V1', action: 'ACCEPT', new_grade: 'MEETS', layers: GOOD_4L_MT20, reason: 'illegal' },
        // 3C: valid ACCEPT omitting new_grade -> MUST appear in Oversight AND hydrate KJV!
        {
          item_id: 'P4',
          action: 'ACCEPT',
          pressed_verse: 'Matthew 1:20 "Joseph, thou son of David"',
          quoted_answer: 'Ek states origin',
          why_not_fit: 'Does not negate gennao ek.',
          layers: GOOD_4L_MT20,
          reason: 'breaks D4',
        },
      ],
    };
    cp3.wave_bj_blind_majority_disagreed = [];
    cp3.panel_judgments = [
      {
        seat: 'sol',
        fam: 'openai',
        api_model: 'gpt-6.1-sol',
        role: 'panel',
        raw_text: '',
        removed: false,
        drv_uncured: 0,
        verdict_ledger: blind3,
        derived_outcome: deriveSeatOutcome(blind3),
        conversation_messages: [{ role: 'user', content: 'judge' }],
      } as never,
    ];
    let ovPromptText = '';
    const hydratedRefsSeen: string[] = [];
    const t3 = {
      llm: {
        call: async (req: { stage: string; messages: Array<{ role: string; content: string }> }) => {
          if (req.stage === 'WAVE_BJ_OVERSIGHT_FINAL') {
            ovPromptText = req.messages.map(m => m.content).join('\n');
          }
          return {
            text: JSON.stringify({
              decisions: [
                { seat: 'sol', item_id: 'V1', verdict: 'APPROVE', layers: GOOD_4L_MT20, reason: 'ok' },
                { seat: 'sol', item_id: 'P4', verdict: 'APPROVE', layers: GOOD_4L_MT20, reason: 'ok' },
              ],
            }),
            usage: { i: 20, o: 20, cr: 0, w5: 0, w1: 0, r: 0 },
            elapsed_ms: 15,
            finish_reason: 'stop',
          };
        },
      },
      db: {
        readVersesByRefs: async (refs: Array<{ book: string; chapter: number; verse: number }>) => {
          for (const rf of refs || []) hydratedRefsSeen.push(`${rf.book} ${rf.chapter}:${rf.verse}`);
          return [
            {
              book: 'Matthew',
              chapter: 1,
              verse: 20,
              text: 'But while he thought on these things, behold, the angel of the Lord appeared unto him in a dream, saying, Joseph, thou son of David, fear not to take unto thee Mary thy wife: for that which is conceived in her is of the Holy Ghost.',
            },
          ];
        },
      },
    } as unknown as OrchestratorTransports;
    const after3 = await stageSendbackRereadGate(cp3, t3);
    assert.ok(ovPromptText.includes('"item_id": "V1"') && ovPromptText.includes('"final_grade": "MISSES"'), '3B: rejected ACCEPT cannot hide blind MISSES V1 from Final Oversight');
    assert.ok(ovPromptText.includes('"item_id": "P4"') && ovPromptText.includes('"final_grade": "DEFENDER_LINK_BROKEN"'), '3C: valid ACCEPT omitting new_grade IS included in Final Oversight');
    assert.ok(hydratedRefsSeen.some(r => r.toLowerCase() === 'matthew 1:20'), `3C: valid ACCEPT omitting new_grade triggers KJV hydration; saw=${JSON.stringify(hydratedRefsSeen)}`);
    const solFinal3 = after3.panel_judgments[0].verdict_ledger!;
    assert.equal(solFinal3.answer_checks.find(a => a.id === 'V1')?.grade, 'MISSES', '3B: illegal V1 ACCEPT stays MISSES');
    assert.equal(solFinal3.collisions.find(c => c.id === 'P4')?.grade, 'DEFENDER_LINK_BROKEN', '3C: valid omitted-new_grade P4 ACCEPT commits after KJV+Oversight');
  });

  console.log(`\nALL ${passed} WAVE BJ HOTFIX 2 (v0.73.2) TESTS PASSED!`);
}

main().catch(err => {
  console.error('FATAL:', err);
  process.exit(1);
});
