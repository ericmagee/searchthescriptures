/**
 * Phase 80 Verification Suite: Unified Wave BJ Hotfix 13 (`v0.73.13`, Two-Team Freeze Draft 5 + Part 4 Companion Code)
 *
 * Covers every requirement in the unified `v0.73.13` build:
 * 1. Symmetric keystone collapse (`D5 CONCEDED` -> CHALLENGER WINS; `CK CONCEDED` -> DEFENDER WINS; both -> UNDERDETERMINED).
 * 2. Challenger keystone `CK` checklist extraction + closed-enum guard (`STANDS|CONCEDED` only in validator, Central Enforcer filter, Recon).
 * 3. Oversight unconditional routing (both keystones + every `NARROWED_SPARED` link) & dual-proof `ENFORCE_CONCEDED`
 *    (Block G keystone requires >=2 quotes + 4 layers; `A3` non-keystone `NARROWED_SPARED` requires >=1 quote without 4 layers).
 * 4. DG-8 topic gate (`resolveBioFatherTopicGate`): DG-8 sights serve `E15` (after `adaptOraclePromptForChallenger`) + `Block C`;
 *    non-DG-8 omits both; empty sights fail-open and log deduped `TOPIC_GATE_UNRESOLVED`.
 * 5. Exact Draft 5 verbatim fidelity (Part 1 Blocks D/F/A/B/C/E15 in exact order D, F, A, B, C; Part 2 L100 + E1..E14c;
 *    Part 3 G1..G6b + P2a/b + A3a..d) and `SERVICE_VERSION === '0.73.13'`.
 * 6. 10/10 Plain Defender & Plain Challenger prompts (`PLAIN_DSYS`, `PLAIN_CSYS`, `PLAIN_D1..D4`, `PLAIN_C1..C4`) 0-byte locked vs `d09147f94`.
 * 7. Legacy `KEYSTONE:` readers (`K-SC` exemption in `panel_cure_audit.ts`, `rl.ts`, `ks586`, `contracts.ts`, `gate.ts`, `sendback.ts`, `factual_appeal.ts`).
 */
import { before11 } from './part11_fixture.ts';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { evaluateOption1ChainSurvival, SERVICE_VERSION } from '../core/contracts.ts';
import { inspectJudgeInternalConsistency } from '../core/factual_appeal.ts';
import { scanSck624SelfCheck } from '../core/gate.ts';
import { runDeterministicCureAudit } from '../core/panel_cure_audit.ts';
import { ks586 } from '../core/panel_pipeline.ts';
import { REV42_ORACLE_PROMPT_RULES, REV49_ORACLE_HARDENING_DIRECTIVE } from '../core/prompt_rules.ts';
import { readLine } from '../core/rl.ts';
import { classifySendBackEvictionTier } from '../core/sendback.ts';
import {
  applyReconsiderationAndOversight,
  deriveSeatOutcome,
  extractCanonicalChecklist,
  extractDeclaredNarrowedLinkIds,
  filterCentralEnforcerReference,
  parseJudgeLedgerJson,
  validateJudgeLedger,
  type CanonicalChecklist,
  type OversightFinalDecision,
  type VerdictLedger,
} from '../core/verdict_ledger.ts';
import { stageSendbackRereadGate } from '../orchestrator/stages_panel.ts';
import { formatDebateMarkdown } from '../orchestrator/stages_persist.ts';
import {
  GUARD8_CORE_SIGHT_IDS,
  resolveBioFatherTopicGate,
  stageSingleRound,
} from '../orchestrator/stages_rounds.ts';
import type { DebateCheckpoint, OrchestratorTransports } from '../orchestrator/types.ts';
import {
  buildInitSystemPrompts,
  buildRoundUserPrompt,
  EXPECTED_PLAIN_CSYS_LENGTH,
  EXPECTED_PLAIN_CSYS_SHA256_16,
  ORACLE_BLOCK_A_LINK_CHANGES,
  ORACLE_BLOCK_B_BREAK_UNFOOTED_PREMISE,
  ORACLE_BLOCK_C_DAVIDIC_SEED_PRESS,
  ORACLE_BLOCK_D_CONCLUSION_GRANTS,
  ORACLE_BLOCK_E15_WHOLE_ROWS,
  ORACLE_BLOCK_F_CONCLUSION_CONTRADICTION,
  POSTURE_PART2 as INTAKE_POSTURE_PART2,
  POSTURE_PROMPT as INTAKE_POSTURE_PROMPT,
  REV50_DEF_R22,
  REV50_GUARDHOLD,
  REV50_ORACLE_R41,
  REV50_WINPANEL_CHALLENGER,
  REV50_WINPANEL_DEFENDER,
} from '../prompts/intake_prompts.ts';
import {
  buildCentralEnforcerMessages,
  buildFinalOversightMessages,
  buildReconsiderationUserPrompt,
  buildVerdictLedgerJudgeMessages,
  JUDGE_ENFORCER_JAGR,
  POSTURE_PART2 as PANEL_POSTURE_PART2,
} from '../prompts/panel_prompts.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '../../../..');

function sha16(s: string): string {
  return crypto.createHash('sha256').update(s, 'utf8').digest('hex').slice(0, 16);
}

let passed = 0;
let failed = 0;

async function test(name: string, fn: () => void | Promise<void>) {
  try {
    await fn();
    passed++;
    console.log(`  PASS: ${name}`);
  } catch (err) {
    failed++;
    console.error(`  FAIL: ${name}`);
    console.error(err);
  }
}

const VALID_4L = {
  l1: 'Romans 1:3 "Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;"',
  l2: 'sperma (G4690, seed, seeds, issue)',
  l3: '2 Samuel 7:12 "which shall proceed out of thy bowels"; Numbers 1:18 "by the house of their fathers"',
  l4: 'Seed of David according to the flesh contradicts non-human paternity.',
};

console.log('=== Phase 80: Unified Wave BJ Hotfix 13 (v0.73.13, Draft 5 + Part 4) ===\n');

// ---------------------------------------------------------------------------
// T1: Symmetric Keystone Collapse (`D5 CONCEDED` vs `CK CONCEDED` vs Both)
// ---------------------------------------------------------------------------
await test('T1 (WALL-16382): Conceded Defender keystone collapses Defender (CHALLENGER WINS); conceded Challenger keystone CK collapses Challenger (DEFENDER WINS); both -> UNDERDETERMINED', () => {
  const mkLedger = (d5Status: 'STANDS' | 'CONCEDED', ckStatus: 'STANDS' | 'CONCEDED'): VerdictLedger => ({
    links: [
      { id: 'D1', side: 'DEFENDER', status: 'STANDS' },
      { id: 'D5', side: 'DEFENDER', status: d5Status, is_keystone: true },
      { id: 'C1', side: 'CHALLENGER', status: 'STANDS' },
      { id: 'CK', side: 'CHALLENGER', status: ckStatus, is_keystone: true },
    ],
    answer_checks: [],
    collisions: [],
  });

  // (a) Defender keystone D5 CONCEDED alone -> KEYSTONE BROKEN (WALL-19995 A Case 4), CHALLENGER WINS
  const defDown = deriveSeatOutcome(mkLedger('CONCEDED', 'STANDS'));
  assert.equal(defDown.keystone, 'BROKEN');
  assert.equal(defDown.defense_standing, 'KEYSTONE BROKEN');
  assert.equal(defDown.challenge_standing, 'SELF-SUPPORTED');
  assert.equal(defDown.def_chain_failed, true);
  assert.equal(defDown.chal_chain_failed, false);
  assert.equal(defDown.verdict_tag, 'BROKEN');
  assert.equal(defDown.result_word, 'CHALLENGER WINS');

  // (b) Challenger keystone CK CONCEDED alone -> KEYSTONE BROKEN (WALL-19995 A Case 4), DEFENDER WINS
  const chalDown = deriveSeatOutcome(mkLedger('STANDS', 'CONCEDED'));
  assert.equal(chalDown.keystone, 'STANDS');
  assert.equal(chalDown.defense_standing, 'SELF-SUPPORTED');
  assert.equal(chalDown.challenge_standing, 'KEYSTONE BROKEN');
  assert.equal(chalDown.def_chain_failed, false);
  assert.equal(chalDown.chal_chain_failed, true);
  assert.equal(chalDown.verdict_tag, 'HELD');
  assert.equal(chalDown.result_word, 'DEFENDER WINS');

  // (c) Both keystones CONCEDED alone -> both KEYSTONE BROKEN -> UNDERDETERMINED
  const bothDown = deriveSeatOutcome(mkLedger('CONCEDED', 'CONCEDED'));
  assert.equal(bothDown.defense_standing, 'KEYSTONE BROKEN');
  assert.equal(bothDown.challenge_standing, 'KEYSTONE BROKEN');
  assert.equal(bothDown.def_chain_failed, true);
  assert.equal(bothDown.chal_chain_failed, true);
  assert.equal(bothDown.verdict_tag, 'BROKEN');
  assert.equal(bothDown.result_word, 'UNDERDETERMINED');

  // (d) Neither conceded (0 vs 0, 0 open collisions) -> DEFENDER WINS + symmetric SELF-SUPPORTED + dual alarm intact
  const zeroZero = deriveSeatOutcome(mkLedger('STANDS', 'STANDS'));
  assert.equal(zeroZero.verdict_tag, 'HELD');
  assert.equal(zeroZero.result_word, 'DEFENDER WINS');
  assert.equal(zeroZero.defense_standing, 'SELF-SUPPORTED');
  assert.equal(zeroZero.challenge_standing, 'SELF-SUPPORTED');
  assert.equal(zeroZero.dual_self_supported_alarm, true);
});

// ---------------------------------------------------------------------------
// T2: Challenger Keystone `CK` Extraction + Closed-Enum Validation
// ---------------------------------------------------------------------------
await test('T2 (Part 4 Item 1 + WALL-19974 C / 19997 C / 19070 B): symmetric DR1 Challenger chain + fallback CK + symmetric link grades on CK', () => {
  const roundsWithChain = {
    CR1: 'DECLARED CHAIN\n1. Premise one.\n2. Defender conclusion keystone.',
    DR1: 'Opening prose.\nDECLARED CHAIN\n1. Davidic seed is according to the flesh.\n2. Joseph is the biological father of Jesus.',
    CR3: 'LINK 1: SUPPORTED\nCHALLENGER\'S UNSUPPORTED-L4 PREMISES\n1. "Davidic seed is according to the flesh." PRESSED WITH: none',
    DR3: 'LINK 1: SUPPORTED -- Davidic seed stands on Romans 1:3 and 2 Samuel 7:12.',
  };
  const cl = extractCanonicalChecklist(roundsWithChain);
  assert.deepEqual(cl.defender_links.map(l => l.id), ['D1', 'D2']);
  assert.equal(cl.defender_links[1].is_keystone, true);
  assert.deepEqual(cl.challenger_links.map(l => l.id), ['C1', 'C2']);
  const cKs = cl.challenger_links.find(l => l.is_keystone)!;
  assert.equal(cKs.id, 'C2');
  assert.equal(cKs.claim, 'Joseph is the biological father of Jesus.');
  assert.equal(cl.challenger_links.find(l => l.id === 'C1')!.is_keystone, false);

  // Fallback when DR1 has no DECLARED CHAIN heading
  const clNoChain = extractCanonicalChecklist({
    CR1: 'DECLARED CHAIN\n1. D1\n2. D2',
    DR1: '[L1] Romans 1:3 "made of the seed of David according to the flesh"\n[L4] Therefore Joseph is the father.',
    DR3: 'LINK 1: SUPPORTED -- Romans 1:3 holds.',
  });
  const ckFallback = clNoChain.challenger_links.find(l => l.id === 'CK')!;
  assert.ok(ckFallback && ckFallback.is_keystone === true);
  assert.ok(ckFallback.claim.includes('Joseph is the father'));

  // parseJudgeLedgerJson preserves is_keystone on C2 and CK
  const parsed = parseJudgeLedgerJson(
    JSON.stringify({
      links: [
        { id: 'D1', side: 'DEFENDER', status: 'STANDS' },
        { id: 'D2', side: 'DEFENDER', status: 'STANDS' },
        { id: 'C1', side: 'CHALLENGER', status: 'STANDS' },
        { id: 'C2', side: 'CHALLENGER', status: 'STANDS' },
      ],
      answer_checks: [],
      collisions: [],
    }),
    cl,
  )!;
  assert.equal(parsed.links.find(l => l.id === 'D2')?.is_keystone, true);
  assert.equal(parsed.links.find(l => l.id === 'C2')?.is_keystone, true);

  // WALL-19070 B: validateJudgeLedger accepts NARROWED_SPARED and guarded UNFOOTED_L4 on CK symmetrically with Defender keystone
  const valNarrowCk = validateJudgeLedger(
    {
      links: [
        { id: 'D2', side: 'DEFENDER', status: 'STANDS', is_keystone: true },
        { id: 'CK', side: 'CHALLENGER', status: 'NARROWED_SPARED', is_keystone: true },
      ],
      answer_checks: [],
      collisions: [],
    },
    roundsWithChain,
    undefined,
    clNoChain,
  );
  assert.equal(valNarrowCk.defects.filter(d => d.item_id === 'CK' && d.code === 'INVALID_ENUM').length, 0);

  // filterCentralEnforcerReference infers kind='link' for CK and accepts all 4 link statuses symmetrically
  const filtered = filterCentralEnforcerReference(
    [
      { id: 'CK', kind: '' as 'link', grade: 'NARROWED_SPARED', layers: VALID_4L, reason: 'ok' },
      { id: 'D2', kind: 'link', grade: 'CONCEDED', layers: VALID_4L, reason: 'ok' },
    ],
    clNoChain,
  );
  assert.equal(filtered.items.length, 2);
  assert.equal(filtered.items[0].id, 'CK');
  assert.equal(filtered.items[0].kind, 'link');
  assert.equal(filtered.items[0].grade, 'NARROWED_SPARED');

  const filteredOk = filterCentralEnforcerReference(
    [{ id: 'CK', kind: '' as 'link', grade: 'CONCEDED', layers: VALID_4L, reason: 'ok' }],
    clNoChain,
  );
  assert.equal(filteredOk.items.length, 1);
  assert.equal(filteredOk.items[0].kind, 'link');
  assert.equal(filteredOk.items[0].grade, 'CONCEDED');
});

// ---------------------------------------------------------------------------
// T3: Oversight Unconditional Routing + Dual-Proof ENFORCE_CONCEDED
// ---------------------------------------------------------------------------
await test('T3 (Part 4 Item 2): Dual-proof ENFORCE_CONCEDED (Block G requires >=2 quotes + 4 layers; A3 NARROWED_SPARED requires >=1 quote, no layers) & unconditional Oversight routing', async () => {
  const baseLedger: VerdictLedger = {
    links: [
      { id: 'D1', side: 'DEFENDER', status: 'STANDS' },
      { id: 'D2', side: 'DEFENDER', status: 'NARROWED_SPARED', reason: '[CR1] "orig" -> [CR3] "narrow"' },
      { id: 'D5', side: 'DEFENDER', status: 'STANDS', is_keystone: true },
      { id: 'C1', side: 'CHALLENGER', status: 'NARROWED_SPARED', reason: '[DR1] "orig" -> [DR3] "narrow"' },
      { id: 'CK', side: 'CHALLENGER', status: 'STANDS', is_keystone: true },
    ],
    answer_checks: [],
    collisions: [],
  };

  // (a) Block G keystone D5 missing layers -> REFUSED
  const badKsNoLayers = applyReconsiderationAndOversight(
    baseLedger,
    'judge1',
    { items: [] },
    [],
    [
      {
        seat: 'judge1',
        item_id: 'D5',
        verdict: 'ENFORCE_CONCEDED',
        reason: '[CR1] "Jesus had no human father" contradicted by [CR3] "made of the seed of David according to the flesh"',
      },
    ],
  );
  assert.equal(badKsNoLayers.ledger.links.find(l => l.id === 'D5')!.status, 'STANDS');
  assert.ok(badKsNoLayers.refused_reasons?.includes('D5:ENFORCE_CONCEDED_KEYSTONE_PROOF_MISSING'));

  // (b) Block G keystone D5 with only 1 quote (even with layers) -> REFUSED
  const badKsOneQuote = applyReconsiderationAndOversight(
    baseLedger,
    'judge1',
    { items: [] },
    [],
    [
      {
        seat: 'judge1',
        item_id: 'D5',
        verdict: 'ENFORCE_CONCEDED',
        layers: VALID_4L,
        reason: '[CR1] "Jesus had no human father" was contradicted.',
      },
    ],
  );
  assert.equal(badKsOneQuote.ledger.links.find(l => l.id === 'D5')!.status, 'STANDS');
  assert.ok(badKsOneQuote.refused_reasons?.includes('D5:ENFORCE_CONCEDED_KEYSTONE_PROOF_MISSING'));

  // (c) Block G keystone D5 with 2 quotes + valid 4 layers -> ENFORCED -> COLLAPSED / CHALLENGER WINS!
  const goodKs = applyReconsiderationAndOversight(
    baseLedger,
    'judge1',
    { items: [] },
    [],
    [
      {
        seat: 'judge1',
        item_id: 'D5',
        verdict: 'ENFORCE_CONCEDED',
        layers: VALID_4L,
        reason: '[CR1] "Jesus had no human father" vs [CR3] "granted seed of David according to the flesh"',
      },
    ],
  );
  assert.equal(goodKs.ledger.links.find(l => l.id === 'D5')!.status, 'CONCEDED');
  assert.equal(deriveSeatOutcome(goodKs.ledger).result_word, 'CHALLENGER WINS');

  // (d) A3 non-keystone NARROWED_SPARED D2 with quoted Round 1 sentence and NO layers -> ENFORCED!
  const goodA3NoLayers = applyReconsiderationAndOversight(
    baseLedger,
    'judge1',
    { items: [] },
    [],
    [
      {
        seat: 'judge1',
        item_id: 'D2',
        verdict: 'ENFORCE_CONCEDED',
        reason: 'Changed two sentences: [CR1] "Joseph never knew Mary before birth" -> [CR3] "withholding runs from taking" and dropped [CR1] "came together means conjugal union".',
      },
    ],
  );
  assert.equal(goodA3NoLayers.ledger.links.find(l => l.id === 'D2')!.status, 'CONCEDED');

  // (e) A3 non-keystone NARROWED_SPARED with ZERO quotes -> REFUSED
  const badA3NoQuotes = applyReconsiderationAndOversight(
    baseLedger,
    'judge1',
    { items: [] },
    [],
    [
      {
        seat: 'judge1',
        item_id: 'D2',
        verdict: 'ENFORCE_CONCEDED',
        reason: 'Too many changes without quoting Round 1 sentences.',
      },
    ],
  );
  assert.equal(badA3NoQuotes.ledger.links.find(l => l.id === 'D2')!.status, 'NARROWED_SPARED');
  assert.ok(badA3NoQuotes.refused_reasons?.includes('D2:ENFORCE_CONCEDED_QUOTES_MISSING'));

  // (f) Non-keystone STANDS link D1 cannot be ENFORCE_CONCEDED -> REFUSED
  const badStands = applyReconsiderationAndOversight(
    baseLedger,
    'judge1',
    { items: [] },
    [],
    [
      {
        seat: 'judge1',
        item_id: 'D1',
        verdict: 'ENFORCE_CONCEDED',
        layers: VALID_4L,
        reason: '[CR1] "claim one" vs [CR3] "claim two"',
      },
    ],
  );
  assert.equal(badStands.ledger.links.find(l => l.id === 'D1')!.status, 'STANDS');
  assert.ok(badStands.refused_reasons?.includes('D1:ENFORCE_CONCEDED_NON_NARROWED'));

  // (g) End-to-end stageSendbackRereadGate unconditional Oversight routing for D5, CK, D2, C1
  let capturedOvUserPrompt = '';
  const mockCp = {
    run_token: 'ODV1-phase80-ov',
    stage_cursor: 'SENDBACK_REREAD_GATE',
    request: { topic: 'Test topic', defender: { profile: 'oracle' }, challenger: { profile: 'plain' } },
    flags: {},
    seats: {
      judges: [
        { seat: 'j1', fam: 'openai', api_model: 'm1' },
        { seat: 'j2', fam: 'anthropic', api_model: 'm2' },
      ],
      alternates: [],
      enforcer: { seat: 'enf1', fam: 'openai', api_model: 'gpt-test' },
      enforcer2: { seat: 'enf2', fam: 'anthropic', api_model: 'claude-test' },
    },
    rounds: {
      CR1: 'DECLARED CHAIN\n1. D1\n2. D2\n5. Defender keystone claim.',
      DR1: 'DECLARED CHAIN\n1. C1\n2. Challenger keystone claim.',
      CR2: '', DR2: '', CR3: '', DR3: '', CR4: '', DR4: '',
    },
    canonical_checklist: {
      defender_links: [
        { id: 'D1', side: 'DEFENDER', num: 1, claim: 'D1', is_keystone: false },
        { id: 'D2', side: 'DEFENDER', num: 2, claim: 'D2', is_keystone: false },
        { id: 'D5', side: 'DEFENDER', num: 5, claim: 'Defender keystone claim.', is_keystone: true },
      ],
      challenger_links: [
        { id: 'C1', side: 'CHALLENGER', num: 1, claim: 'C1', is_keystone: false },
        { id: 'CK', side: 'CHALLENGER', num: 0, claim: 'Challenger keystone claim.', is_keystone: true },
      ],
      pressed_verses: [],
      collisions: [],
    } as CanonicalChecklist,
    central_enforcer_ref: { items: [] },
    panel_judgments: [
      {
        seat: 'j1',
        model: 'm1',
        verdict_tag: 'HELD',
        verdict_raw: 'ok',
        removed: false,
        verdict_ledger: structuredClone(baseLedger),
        derived_outcome: deriveSeatOutcome(baseLedger),
      },
      {
        seat: 'j2',
        model: 'm2',
        verdict_tag: 'HELD',
        verdict_raw: 'ok',
        removed: false,
        verdict_ledger: structuredClone(baseLedger),
        derived_outcome: deriveSeatOutcome(baseLedger),
      },
    ],
    enforcer_log: [],
    call_costs: [],
  } as unknown as DebateCheckpoint;

  const mockTransports = {
    llm: {
      call: async (req: { stage: string; messages: Array<{ role: string; content: string }> }) => {
        if (req.stage === 'WAVE_BJ_OVERSIGHT_FINAL') {
          capturedOvUserPrompt = req.messages[req.messages.length - 1].content;
          return {
            text: JSON.stringify({
              decisions: [
                {
                  seat: 'j1',
                  item_id: 'CK',
                  verdict: 'ENFORCE_CONCEDED',
                  layers: VALID_4L,
                  reason: '[DR1] "Challenger keystone claim." contradicted by [DR3] "Defender keystone stands"',
                },
                {
                  seat: 'j1',
                  item_id: 'D2',
                  verdict: 'ENFORCE_CONCEDED',
                  reason: 'Rewrite: [CR1] "first sentence" -> [CR3] "second sentence" and dropped [CR1] "third step".',
                },
                { seat: 'j1', item_id: 'D5', verdict: 'APPROVE', layers: VALID_4L, reason: 'Stands.' },
              ],
            }),
            usage: { input_tokens: 10, output_tokens: 10 },
          };
        }
        return { text: '{"replies":[]}', usage: { input_tokens: 1, output_tokens: 1 } };
      },
    },
  } as unknown as OrchestratorTransports;

  let afterGate = await stageSendbackRereadGate(mockCp, mockTransports);
  if (afterGate.stage_cursor === 'SENDBACK_REREAD_GATE') {
    afterGate = await stageSendbackRereadGate(afterGate, mockTransports);
  }
  assert.ok(capturedOvUserPrompt.includes('"item_id": "D5"'), 'Oversight must unconditionally receive Defender keystone D5');
  assert.ok(capturedOvUserPrompt.includes('"item_id": "CK"'), 'Oversight must unconditionally receive Challenger keystone CK');
  assert.ok(capturedOvUserPrompt.includes('"item_id": "D2"'), 'Oversight must unconditionally receive NARROWED_SPARED D2');
  assert.ok(capturedOvUserPrompt.includes('"item_id": "C1"'), 'Oversight must unconditionally receive NARROWED_SPARED C1');
  assert.ok(!capturedOvUserPrompt.includes('"item_id": "D1"'), 'Non-keystone STANDS D1 must NOT be routed to Oversight');

  const j1After = afterGate.panel_judgments.find(j => j.seat === 'j1')!;
  assert.equal(j1After.verdict_ledger!.links.find(l => l.id === 'CK')!.status, 'CONCEDED');
  assert.equal(j1After.verdict_ledger!.links.find(l => l.id === 'D2')!.status, 'CONCEDED');
  assert.equal(j1After.derived_outcome!.challenge_standing, 'KEYSTONE BROKEN');
  assert.equal(j1After.derived_outcome!.result_word, 'DEFENDER WINS');
  const ovLog = afterGate.enforcer_log.find(e => e.rule === 'E-OVERSIGHT-FINAL')!;
  assert.ok(ovLog.cure_reason?.includes('ENFORCE_CONCEDED=[j1:CK,j1:D2]'), `Expected ENFORCE_CONCEDED log; got: ${ovLog.cure_reason}`);
});

// ---------------------------------------------------------------------------
// T4: Topic Gate (`resolveBioFatherTopicGate`, E15 after Challenger regexes, Block C gating, Fail-Open)
// ---------------------------------------------------------------------------
await test('T4 (WALL-16378/16380): DG-8 serves E15 (post-regex) + Block C; non-DG-8 omits both; empty sights fail-open and log TOPIC_GATE_UNRESOLVED once', async () => {
  assert.deepEqual([...GUARD8_CORE_SIGHT_IDS], [32, 1822, 266, 519]);

  // (a) DG-8 sights -> serve: true, unresolved: false
  const dg8Gate = resolveBioFatherTopicGate({
    arsenal: { oracle_side: 'challenger', conclusions: [{ id: 1, kind: 'SIGHT', sight_number: 32 }] } as DebateCheckpoint['arsenal'],
    arsenal_raw: undefined,
  });
  assert.equal(dg8Gate.serve, true);
  assert.equal(dg8Gate.unresolved, false);
  assert.deepEqual(dg8Gate.matchedSightIds, [32]);

  // (b) Non-DG-8 sights -> serve: false, unresolved: false
  const otherGate = resolveBioFatherTopicGate({
    arsenal: { oracle_side: 'defender', conclusions: [{ id: 901, kind: 'SIGHT', sight_number: 901 }] } as DebateCheckpoint['arsenal'],
    arsenal_raw: { served_labels: ['S-901'] } as DebateCheckpoint['arsenal_raw'],
  });
  assert.equal(otherGate.serve, false);
  assert.equal(otherGate.unresolved, false);

  // (c) Empty sights -> fail-open serve: true, unresolved: true
  const emptyGate = resolveBioFatherTopicGate({ arsenal: undefined, arsenal_raw: undefined });
  assert.equal(emptyGate.serve, true);
  assert.equal(emptyGate.unresolved, true);

  // (d) E15 appended AFTER adaptOraclePromptForChallenger -> zero regex mangling on KJV verses in Oracle Challenger csys
  const initDg8 = buildInitSystemPrompts({
    topic: 'Who is the biological father of Christ?',
    defenderProfile: 'plain',
    challengerProfile: 'oracle',
    guardsText: 'DG-8',
    isBioFatherTopic: true,
  });
  assert.ok(initDg8.csys.includes(ORACLE_BLOCK_E15_WHOLE_ROWS.trim()), 'Oracle Challenger csys must carry verbatim E15 intact');
  assert.ok(
    initDg8.csys.includes('Matthew 1:20 "But while he thought on these things, behold, the angel of the Lord appeared unto him in a dream, saying, Joseph, thou son of David, fear not to take unto thee Mary thy wife: for that which is conceived in her is of the Holy Ghost. [conceived: Gr. begotten]"'),
    'E15 KJV verses must not be mangled by adaptOraclePromptForChallenger',
  );
  assert.ok(!initDg8.dsys.includes('THE ROWS NAMED IN YOUR INSTRUCTIONS, WHOLE.'), 'Plain Defender must never receive E15');

  const initNonDg8 = buildInitSystemPrompts({
    topic: 'Sabbath observance',
    defenderProfile: 'oracle',
    challengerProfile: 'oracle',
    guardsText: 'DG-99',
    isBioFatherTopic: false,
  });
  assert.ok(!initNonDg8.dsys.includes('THE ROWS NAMED IN YOUR INSTRUCTIONS, WHOLE.'), 'Non-DG-8 Oracle Defender omits E15');
  assert.ok(!initNonDg8.csys.includes('THE ROWS NAMED IN YOUR INSTRUCTIONS, WHOLE.'), 'Non-DG-8 Oracle Challenger omits E15');

  // (e) Block C served ONLY on Oracle Challenger C1..C4 when isBioFatherTopic !== false; never on Defender or non-DG-8
  for (const rk of ['C1', 'C2', 'C3', 'C4'] as const) {
    const dg8C = buildRoundUserPrompt({ roundKey: rk, topic: 'T', dpos: 'D', cpos: 'C', isOracle: true, isBioFatherTopic: true, rounds: {} });
    const nonDg8C = buildRoundUserPrompt({ roundKey: rk, topic: 'T', dpos: 'D', cpos: 'C', isOracle: true, isBioFatherTopic: false, rounds: {} });
    assert.ok(dg8C.includes('DAVIDIC SEED PRESS (REQUIRED.'), `${rk} DG-8 Oracle Challenger must include Block C`);
    assert.ok(!nonDg8C.includes('DAVIDIC SEED PRESS (REQUIRED.'), `${rk} non-DG-8 Oracle Challenger must omit Block C`);
  }
  for (const rk of ['D1', 'D2', 'D3', 'D4'] as const) {
    const dg8D = buildRoundUserPrompt({ roundKey: rk, topic: 'T', dpos: 'D', cpos: 'C', isOracle: true, isBioFatherTopic: true, rounds: {} });
    assert.ok(!dg8D.includes('DAVIDIC SEED PRESS (REQUIRED.'), `${rk} Oracle Defender must NEVER include Block C`);
  }

  // (f) stageSingleRound fail-open logs TOPIC_GATE_UNRESOLVED once on empty sights
  let capturedSys = '';
  let capturedUser = '';
  const emptySightCp = {
    run_token: 'ODV1-phase80-failopen',
    stage_cursor: 'ROUND_C1',
    request: {
      topic: 'Who is the biological father of Christ?',
      defender: { profile: 'plain', model: 'm1' },
      challenger: { profile: 'oracle', model: 'm2' },
    },
    flags: { ply_resend: false, layb_resend: false },
    seats: {
      defender: { seat: 'def', fam: 'openai', api_model: 'gpt-test' },
      challenger: { seat: 'chal', fam: 'anthropic', api_model: 'claude-test' },
    },
    arsenal: { oracle_side: 'challenger', conclusions: [] },
    arsenal_raw: { guards_text: 'DG-8', conclusions_text: '', tensions_text: '', sight_links: [], served_labels: [] },
    rounds: { CR1: 'DECLARED CHAIN\n1. D1\n2. D2' },
    verse_sheets: {},
    l2_sheets: {},
    round_records: [],
    conversation_history: { defender: [], challenger: [] },
    enforcer_log: [],
    call_costs: [],
  } as unknown as DebateCheckpoint;

  const roundTransports = {
    db: {
      readVersesByRefs: async () => [],
      readVersesForTopic: async () => [],
      readOriginalWords: async () => [],
      readLexiconWords: async () => [],
    },
    llm: {
      call: async (req: { messages: Array<{ role: string; content: string }> }) => {
        capturedSys = req.messages[0].content;
        capturedUser = req.messages[req.messages.length - 1].content;
        return { text: '[L1] Romans 1:3 "seed of David"\n[L4] Test reply.', usage: { input_tokens: 1, output_tokens: 1 } };
      },
    },
  } as unknown as OrchestratorTransports;

  const afterC1 = await stageSingleRound(emptySightCp, roundTransports, 'C1');
  assert.ok(capturedSys.includes('THE ROWS NAMED IN YOUR INSTRUCTIONS, WHOLE.'), 'Fail-open must serve E15');
  assert.ok(capturedUser.includes('DAVIDIC SEED PRESS (REQUIRED.'), 'Fail-open must serve Block C');
  const tgLogs = afterC1.enforcer_log.filter(e => e.rule === 'TOPIC_GATE_UNRESOLVED');
  assert.equal(tgLogs.length, 1, 'TOPIC_GATE_UNRESOLVED must be logged once');
  assert.equal(tgLogs[0].cure_status, 'FAIL_OPEN');
});

// ---------------------------------------------------------------------------
// T5: 10/10 Plain Defender & Challenger Prompts 0-Byte Locked vs Live `d09147f94`
// ---------------------------------------------------------------------------
await test('T5 (Rulings 382/383 + 120): All 10 Plain prompts match d09147f94 byte-for-byte with zero Draft 5 / DG / Sight leakage', () => {
  const stdPlainChal = buildInitSystemPrompts({
    topic: 'Did Christ have a biological father?',
    defenderProfile: 'oracle',
    challengerProfile: 'plain',
    guardsText: 'DG-8 PRIVATE GUARD',
  });
  const revPlainDef = buildInitSystemPrompts({
    topic: 'Did Christ have a biological father?',
    defenderProfile: 'plain',
    challengerProfile: 'oracle',
    guardsText: 'DG-8 PRIVATE GUARD',
  });
  assert.equal(Buffer.byteLength(stdPlainChal.csys, 'utf8'), EXPECTED_PLAIN_CSYS_LENGTH);
  assert.equal(sha16(stdPlainChal.csys), EXPECTED_PLAIN_CSYS_SHA256_16);
  assert.equal(Buffer.byteLength(revPlainDef.dsys, 'utf8'), 9411);
  assert.equal(sha16(revPlainDef.dsys), '7fcbf7d1e80532be');

  const roundChecks: Array<[Parameters<typeof buildRoundUserPrompt>[0]['roundKey'], number, string]> = [
    ['D1', 2685, '74ef0bae7b2ca04f'],
    ['D2', 1697, '057b6c6522b64907'],
    ['D3', 8302, '44183dc4eece80d1'],
    ['D4', 6335, '5df1ec9ec3380f19'],
    ['C1', 1697, '7d52ee3c5bde7209'],
    ['C2', 6122, 'be5d3e08f0186f07'],
    ['C3', 3963, '63457560a05de873'],
    ['C4', 4188, '6a235778e12c806e'],
  ];
  for (const [rk, expLen, expHash] of roundChecks) {
    const out = buildRoundUserPrompt({
      roundKey: rk,
      topic: 'Did Christ have a biological father?',
      dpos: "the record's reading",
      cpos: 'the standard reading',
      isOracle: false,
      isBioFatherTopic: true,
      rounds: {},
    });
    const older = before11(out); // The locks are of the page before Part 11 (Wall 19827 A); phase241 holds the words of today.
    assert.equal(Buffer.byteLength(older, 'utf8'), expLen, `Plain ${rk} byte length must stay locked to d09147f94`);
    assert.equal(sha16(older), expHash, `Plain ${rk} sha256_16 must stay locked to d09147f94`);
    assert.ok(!out.includes('DAVIDIC SEED PRESS'), `Plain ${rk} must never include Block C`);
    assert.ok(!out.includes('OPPONENT LINK CHANGES'), `Plain ${rk} must never include Block A`);
    assert.ok(!out.includes('BREAK A PREMISE WITH NO FOOTING'), `Plain ${rk} must never include Block B`);
    assert.ok(!out.includes('MY CONCLUSION AND MY OPPONENT'), `Plain ${rk} must never include Block D`);
    assert.ok(!out.includes('A GRANT THAT GOES AGAINST YOUR OPPONENT'), `Plain ${rk} must never include Block F`);
  }
});

// ---------------------------------------------------------------------------
// T6: Draft 5 Exact Verbatim Fidelity, Block Order (D, F, A, B, C), Hygiene & SERVICE_VERSION
// ---------------------------------------------------------------------------
await test('T6 (Ruling 77): SERVICE_VERSION=0.73.13, Draft 5 Part 1/2/3 verbatim fidelity, block order D-F-A-B-C, E12/E14c Oracle-only D4, 0 em/en dashes', () => {
  assert.equal(SERVICE_VERSION, '0.73.17');

  // Block order in Oracle C2/C3/C4: D < F < A < B < C; in D2/D3/D4: D < F < A < B; in D1: B; in C1: B < C
  for (const rk of ['C2', 'C3', 'C4'] as const) {
    const p = buildRoundUserPrompt({ roundKey: rk, topic: 'T', dpos: 'D', cpos: 'C', isOracle: true, isBioFatherTopic: true, rounds: {} });
    const iD = p.indexOf('MY CONCLUSION AND MY OPPONENT\'S GRANTS OF IT');
    const iF = p.indexOf('A GRANT THAT GOES AGAINST YOUR OPPONENT\'S OWN CONCLUSION');
    const iA = p.indexOf('OPPONENT LINK CHANGES (REQUIRED IN EVERY ROUND FROM ROUND 2 THROUGH CLOSE).');
    const iB = p.indexOf('BREAK A PREMISE WITH NO FOOTING');
    const iC = p.indexOf('DAVIDIC SEED PRESS (REQUIRED.');
    assert.ok(iD > 0 && iD < iF && iF < iA && iA < iB && iB < iC, `${rk} Oracle order must be D < F < A < B < C`);
  }
  for (const rk of ['D2', 'D3', 'D4'] as const) {
    const p = buildRoundUserPrompt({ roundKey: rk, topic: 'T', dpos: 'D', cpos: 'C', isOracle: true, isBioFatherTopic: true, rounds: {} });
    const iD = p.indexOf('MY CONCLUSION AND MY OPPONENT\'S GRANTS OF IT');
    const iF = p.indexOf('A GRANT THAT GOES AGAINST YOUR OPPONENT\'S OWN CONCLUSION');
    const iA = p.indexOf('OPPONENT LINK CHANGES (REQUIRED IN EVERY ROUND FROM ROUND 2 THROUGH CLOSE).');
    const iB = p.indexOf('BREAK A PREMISE WITH NO FOOTING');
    assert.ok(iD > 0 && iD < iF && iF < iA && iA < iB, `${rk} Oracle order must be D < F < A < B`);
  }
  const d1Oracle = buildRoundUserPrompt({ roundKey: 'D1', topic: 'T', dpos: 'D', cpos: 'C', isOracle: true, rounds: {} });
  assert.ok(d1Oracle.includes('BREAK A PREMISE WITH NO FOOTING') && !d1Oracle.includes('OPPONENT LINK CHANGES'));
  const c1Oracle = buildRoundUserPrompt({ roundKey: 'C1', topic: 'T', dpos: 'D', cpos: 'C', isOracle: true, isBioFatherTopic: true, rounds: {} });
  assert.ok(
    c1Oracle.indexOf('BREAK A PREMISE WITH NO FOOTING') > 0 &&
      c1Oracle.indexOf('BREAK A PREMISE WITH NO FOOTING') < c1Oracle.indexOf('DAVIDIC SEED PRESS (REQUIRED.'),
  );

  // Part 2 edits: L100, E1..E14c
  assert.ok(REV50_GUARDHOLD.includes('John 3:6 "That which is born of the flesh is flesh; and that which is born of the Spirit is spirit."'));
  assert.ok(!REV50_GUARDHOLD.includes('each verse\'s short exact operative KJV phrase verbatim'));
  assert.ok(REV50_GUARDHOLD.includes('the whole-verse rule'));
  assert.ok(REV50_WINPANEL_DEFENDER.includes('write each verse you rely on whole in the KJV, word for word from the verse sheet, every time you lay it'));
  assert.ok(REV50_WINPANEL_CHALLENGER.includes('write each verse you rely on whole in the KJV, word for word from the verse sheet, every time you lay it'));
  assert.ok(REV50_ORACLE_R41.includes('write each verse whole in the KJV every time you lay it in that round'));
  assert.ok(REV50_ORACLE_R41.includes('(this does not bar a whole verse, a quoted grant or contradiction, or any line these instructions order in every round)'));
  assert.ok(REV42_ORACLE_PROMPT_RULES.ORACLE_R41.includes('write each verse whole in the KJV every time you lay it in that round'));
  assert.ok(REV42_ORACLE_PROMPT_RULES.ORACLE_R41.includes('(this does not bar a whole verse, a quoted grant or contradiction, or any line these instructions order in every round)'));
  assert.ok(REV50_DEF_R22.includes('Write each verse whole every time you lay it, in every round, copying it from the verse sheet word for word'));
  assert.ok(REV50_DEF_R22.includes('write the verse whole in the KJV inline inside [L3] of that same ANSWER block'));
  assert.ok(REV49_ORACLE_HARDENING_DIRECTIVE.includes('retain them, each verse whole in the KJV, inline in CR3 LINK 4'));

  // E12 & E14c in Oracle D4 ONLY (never Plain D4)
  const d4Oracle = buildRoundUserPrompt({ roundKey: 'D4', topic: 'T', dpos: 'D', cpos: 'C', isOracle: true, rounds: {} });
  const d4Plain = buildRoundUserPrompt({ roundKey: 'D4', topic: 'T', dpos: 'D', cpos: 'C', isOracle: false, rounds: {} });
  assert.ok(d4Oracle.includes('write the verse whole in the KJV inline inside [L3] of that same ANSWER block'));
  assert.ok(d4Oracle.includes('Do not repeat round 3 sentences word-for-word (this does not bar a whole verse, a quoted grant or contradiction, or any line these instructions order in every round)'));
  assert.ok(before11(d4Plain).includes('quote its short exact operative KJV phrase verbatim inline inside [L3] of that same ANSWER block'));
  assert.ok(!d4Plain.includes('(this does not bar a whole verse'));

  // Part 3 edits: G1, G2/P2, P2a, P2b, G3, G4/A3, G5, A3a..d, G6/G6b
  const dummyChecklist: CanonicalChecklist = {
    defender_links: [{ id: 'D1', side: 'DEFENDER', num: 1, claim: 'D1', is_keystone: true }],
    challenger_links: [{ id: 'CK', side: 'CHALLENGER', num: 0, claim: 'CK', is_keystone: true }],
    pressed_verses: [],
    collisions: [],
  };
  const blindSys = buildVerdictLedgerJudgeMessages({
    topic: 'T',
    rounds: { CR1: 'x', DR1: 'y' },
    checklist: dummyChecklist,
  })[0].content;
  assert.ok(blindSys.includes('KEYSTONE CONCEDE RULE (both sides):'));
  assert.ok(blindSys.includes('On a keystone graded "CONCEDED" under the KEYSTONE CONCEDE RULE the two quotes are given whole.'));
  assert.ok(blindSys.includes('a dropped Round 1 step counts as a changed sentence; count each once.'));

  const ceSys = buildCentralEnforcerMessages({ CR1: 'x', DR1: 'y' }, dummyChecklist)[0].content;
  assert.ok(ceSys.includes('5c. Enforce the KEYSTONE CONCEDE RULE (both sides):'));

  const reconTxt = buildReconsiderationUserPrompt([], false);
  assert.ok(reconTxt.includes('- KEYSTONE CONCEDE RULE (both sides): a side whose own words, in any round, speak against its own keystone'));

  const ovSys = buildFinalOversightMessages({ CR1: 'x', DR1: 'y' }, [], [])[0].content;
  assert.ok(ovSys.includes('every "NARROWED_SPARED" link, and each side\'s keystone'));
  assert.ok(ovSys.includes('- KEYSTONE CONCEDE CHECK (both sides):'));
  assert.ok(ovSys.includes('"verdict":"APPROVE|VETO|ENFORCE_CONCEDED"'));

  for (const postureText of [PANEL_POSTURE_PART2, JUDGE_ENFORCER_JAGR, INTAKE_POSTURE_PART2, INTAKE_POSTURE_PROMPT]) {
    assert.ok(postureText.includes('when the keystone itself is left without footing (UNFOOTED_L4 / UNEXHIBITED), and STANDS otherwise. A keystone graded CONCEDED, WITHDRAWN or BROKEN has failed, and a side whose keystone has failed does not win.'));
    assert.ok(postureText.includes('One ground is automatic: a side whose own words, in any round, speak against its own keystone'));
  }

  // Zero em/en dashes or CR across all 6 new Draft 5 blocks
  for (const blk of [
    ORACLE_BLOCK_D_CONCLUSION_GRANTS,
    ORACLE_BLOCK_F_CONCLUSION_CONTRADICTION,
    ORACLE_BLOCK_A_LINK_CHANGES,
    ORACLE_BLOCK_B_BREAK_UNFOOTED_PREMISE,
    ORACLE_BLOCK_C_DAVIDIC_SEED_PRESS,
    ORACLE_BLOCK_E15_WHOLE_ROWS,
  ]) {
    assert.ok(!blk.includes('\u2014') && !blk.includes('\u2013') && !blk.includes('\r'));
  }

  // Optional byte-exact check against local Draft 5 file when present
  const d5Path = path.join(REPO_ROOT, 'inputs/prompts_one_text_w1_d5.md');
  if (fs.existsSync(d5Path)) {
    const md = fs.readFileSync(d5Path, 'utf8').replace(/\r\n/g, '\n');
    const extractMdBlock = (heading: string): string => {
      const m = md.match(new RegExp(`## ${heading}[\\s\\S]*?\`\`\`\\n([\\s\\S]*?)\\n\`\`\``));
      assert.ok(m, `Missing heading ${heading} in Draft 5`);
      return '\n\n' + m[1];
    };
    assert.equal(ORACLE_BLOCK_D_CONCLUSION_GRANTS, extractMdBlock('Block D'));
    assert.equal(ORACLE_BLOCK_F_CONCLUSION_CONTRADICTION, extractMdBlock('Block F'));
    assert.equal(ORACLE_BLOCK_A_LINK_CHANGES, extractMdBlock('Block A'));
    assert.equal(ORACLE_BLOCK_B_BREAK_UNFOOTED_PREMISE, extractMdBlock('Block B'));
    assert.equal(ORACLE_BLOCK_C_DAVIDIC_SEED_PRESS, extractMdBlock('Block C'));
    assert.equal(ORACLE_BLOCK_E15_WHOLE_ROWS, extractMdBlock('Block E15'));
  }
});

// ---------------------------------------------------------------------------
// T7: Legacy KEYSTONE Readers & Part 4 Item 3 (`K-SC` Exemption)
// ---------------------------------------------------------------------------
await test('T7 (Part 4 Item 3 + Legacy Readers): K-SC exempts KEYSTONE: D5 -- CONCEDED; rl/ks586/contracts/gate/sendback/factual_appeal accept CONCEDED', () => {
  // (a) panel_cure_audit K-SC does NOT flag KEYSTONE: D5 -- CONCEDED
  const legacyJudgment = [
    'BROKEN -- [L1] Romans 1:3 "made of the seed of David according to the flesh" [L4] Defender conceded its own keystone.',
    'RESULT: CHALLENGER WINS -- Defender keystone D5 was automatically conceded.',
    'CLAUSE: BROKEN-2 -- n=5 w=1 k=0',
    'KEYSTONE: D5 -- CONCEDED -- [CR1] "no human father" contradicted by [CR3] "seed of David according to the flesh" [L1] Romans 1:3.',
    'DEFENSE STANDING: COLLAPSED -- L=2 c=1 -- Keystone conceded.',
    'CONCEDED LINKS: 1 -- D5 CONCEDED.',
    'CHALLENGE STANDING: SELF-SUPPORTED -- L=1 c=0 -- Challenge stands.',
    'CHALLENGER CONCEDED LINKS: 0 -- none.',
  ].join('\n');

  const audit = runDeterministicCureAudit(legacyJudgment, {
    rounds: { CR1: 'DECLARED CHAIN\n1. A\n5. no human father', CR3: 'seed of David according to the flesh', CR4: '' },
  });
  assert.equal(
    audit.items.some(it => it.rule === 'K-SC'),
    false,
    `K-SC must NOT flag KEYSTONE: D5 -- CONCEDED; got: ${JSON.stringify(audit.items.filter(i => i.rule === 'K-SC'))}`,
  );

  // (b) rl.ts P.KEYSTONE accepts CONCEDED
  const rlParsed = readLine('KEYSTONE: D5 -- CONCEDED -- conceded in CR3');
  assert.equal(rlParsed.form, 'KEYSTONE');
  assert.equal((rlParsed.f as { grade?: string })?.grade, 'CONCEDED');

  // (c) ks586 accepts CONCEDED
  assert.equal(ks586('KEYSTONE: D5 -- CONCEDED -- conceded in CR3'), 'CONCEDED');

  // (d) contracts.ts evaluateOption1ChainSurvival treats CONCEDED as keystoneFailedPositively -> CHALLENGER WINS
  const opt1 = evaluateOption1ChainSurvival({
    verdict: 'BROKEN',
    defenseStanding: 'PROP-DEPENDENT',
    challengeStanding: 'SELF-SUPPORTED',
    defenderConceded: 1,
    challengerConceded: 0,
    defenderBrokenLinks: 0,
    challengerBrokenLinks: 0,
    keyState: 'CONCEDED',
  });
  assert.equal(opt1.keystoneFailedPositively, true);
  assert.equal(opt1.word, 'CHALLENGER WINS');

  // (e) gate.ts scanSck624SelfCheck accepts CONCEDED without false E-KSC / E-RTL mismatch
  const sck = scanSck624SelfCheck(legacyJudgment);
  assert.equal(sck.some(e => e.rule === 'E-KSC' || e.key === 'RTL_RESULT_BROKEN'), false);

  // (f) sendback.ts classifySendBackEvictionTier recognizes CONCEDED as HARD on E-LAY KEYSTONE
  assert.equal(
    classifySendBackEvictionTier({
      rule: 'E-LAY',
      lay: { kind: 'KEYSTONE' },
      line: 'KEYSTONE: D5 -- CONCEDED -- reason',
    }),
    'HARD',
  );

  // (g) factual_appeal.ts inspectJudgeInternalConsistency parses CONCEDED as BROKEN keystone
  const metrics = inspectJudgeInternalConsistency(legacyJudgment);
  assert.equal(metrics.keystone_status, 'BROKEN');

  // (h) formatDebateMarkdown carries updated automatic-concede, G1 KEYSTONE, and ADD 3 two-strike lines
  const md = formatDebateMarkdown({
    run_token: 'ODV1-phase80-md',
    request: { topic: 'Test topic', defender: { profile: 'oracle' }, challenger: { profile: 'plain' } },
    rounds: { CR1: 'a', DR1: 'b', CR2: 'c', DR2: 'd', CR3: 'e', DR3: 'f', CR4: 'g', DR4: 'h' },
    panel_judgments: [],
    alt1_judgments: [],
    alt2_judgments: [],
    enforcer_log: [],
    call_costs: [],
  } as unknown as DebateCheckpoint);
  assert.ok(md.includes('or contradicted or agreed against by that side\'s own words in any round (automatic concede)'));
  assert.ok(md.includes('Each side\'s keystone line (KEYSTONE: for Defender, CHALLENGER KEYSTONE: for Challenger) prints HELD'));
  assert.ok(md.includes('One failed non-keystone link leaves a winning side KEYSTONE HELD (when its keystone was challenged and held) or KEYSTONE NOT CHALLENGED (when no listed press reached its keystone), and leaves a non-winning side ONE LINK FAILED'));
  assert.ok(!md.includes('A chain breaks in one of two ways: the challenger shows from the text that a link cannot agree'));
});

// ============================================================================
// T8: Hotfix 13 Rev 2 Item K1 (+ ADD 1 + #4838 edges) on ALL stored fixtures + Runs 66/67/69/72
// ============================================================================
await test('T8 (WALL-16406 K1 + ADD 1 + #4838): Challenger CK extraction across all 6 stored fixtures, Runs 66/67/69/72, and edge cases', () => {
  const fixturesPath = path.join(REPO_ROOT, 'inputs', 'hf13_k1_n1_fixtures.json');
  const fixtures = JSON.parse(fs.readFileSync(fixturesPath, 'utf8')) as Record<
    string,
    { rounds: Record<string, string> }
  >;

  // (a) ADD 1a: ODV1-mxtmotid-6mivg8gw has "## PRESSES ON THE DECLARED CHAIN" BEFORE "## DECLARED CHAIN"
  //     and uses "**C7** (em-dash) Therefore Christ had no biological father..."
  const clMotid = extractCanonicalChecklist(fixtures['ODV1-mxtmotid-6mivg8gw'].rounds);
  const ckMotid = clMotid.challenger_links.find(l => l.is_keystone);
  assert.ok(ckMotid && ckMotid.is_keystone, 'ODV1-mxtmotid-6mivg8gw must emit Challenger keystone');
  assert.ok(
    ckMotid.claim.startsWith('Therefore Christ had no biological father:'),
    `ODV1-mxtmotid-6mivg8gw keystone must extract C7 (not presses/beasts [L4]); got: ${ckMotid.claim}`,
  );
  assert.ok(!/coupling of beasts/i.test(ckMotid.claim), 'ODV1-mxtmotid-6mivg8gw keystone must NOT pick beasts [L4]');
  assert.equal(clMotid.defender_links.length, 6, 'ODV1-mxtmotid-6mivg8gw Defender chain stays D1..D6');
  assert.equal(clMotid.defender_links[5].is_keystone, true);

  // (b) ADD 1b (Run 64 / ODV1-mxw9b270-ybclnm8o): has "### DECLARED CHAIN" (titles only) AND
  //     "### DECLARED CHAIN RESTATED" (full line 6 ending in "[L4] Davidic flesh without Joseph begetting, therefore no biological father.")
  const clRun64 = extractCanonicalChecklist(fixtures['ODV1-mxw9b270-ybclnm8o'].rounds);
  const ckRun64 = clRun64.challenger_links.find(l => l.is_keystone);
  assert.ok(ckRun64 && ckRun64.is_keystone, 'Run 64 must emit Challenger keystone');
  assert.ok(
    ckRun64.claim.includes('[L4] Davidic flesh without Joseph begetting, therefore no biological father.'),
    `Run 64 keystone must carry full restated line 6 including topic answer; got: ${ckRun64.claim}`,
  );
  assert.equal(clRun64.defender_links.length, 6, 'Run 64 Defender chain stays D1..D6');

  // (c) Other 4 runs in inputs/hf13_k1_n1_fixtures.json
  const ckMxt6 = extractCanonicalChecklist(fixtures['ODV1-mxt6j1a2-to85867j'].rounds).challenger_links.find(l => l.is_keystone);
  assert.ok(ckMxt6?.claim.includes('C8. Therefore: No.'), `ODV1-mxt6j1a2 keystone mismatch: ${ckMxt6?.claim}`);
  const ckRun62 = extractCanonicalChecklist(fixtures['ODV1-mxw15nzo-m201sbeu'].rounds).challenger_links.find(l => l.is_keystone);
  assert.ok(ckRun62?.claim.includes('Therefore Christ had no biological father'), `ODV1-mxw15nzo keystone mismatch: ${ckRun62?.claim}`);
  const ckRun63 = extractCanonicalChecklist(fixtures['ODV1-mxw3kdvn-3g7caeed'].rounds).challenger_links.find(l => l.is_keystone);
  assert.ok(ckRun63?.claim.includes('No, Christ had no biological father'), `ODV1-mxw3kdvn keystone mismatch: ${ckRun63?.claim}`);
  const ckRun65 = extractCanonicalChecklist(fixtures['ODV1-mxwdhsn3-cv3ljxo3'].rounds).challenger_links.find(l => l.is_keystone);
  assert.ok(ckRun65?.claim.includes('Made of seed of David according to flesh'), `ODV1-mxwdhsn3 keystone mismatch: ${ckRun65?.claim}`);

  // (d) Run 66 (ts66): "## MY DECLARED CHAIN" with numbered lines 1..8 followed by closing "[L4] Christ had no biological father..."
  const loadCpRounds = (dir: string): Record<string, string> => {
    const raw = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'inputs', dir, 'checkpoint.json'), 'utf8'));
    const obj = Array.isArray(raw) ? raw[0] : raw;
    return (obj.checkpoint || obj).rounds;
  };
  const clRun66 = extractCanonicalChecklist(loadCpRounds('ts66'));
  const ckRun66 = clRun66.challenger_links.find(l => l.is_keystone);
  assert.ok(
    ckRun66?.claim.startsWith('[L4] Christ had no biological father.'),
    `Run 66 keystone must capture closing [L4] line under line 8; got: ${ckRun66?.claim}`,
  );
  assert.equal(clRun66.defender_links.length, 6, 'Run 66 Defender chain stays D1..D6');

  // (e) Run 67 (ts67): NO own declared chain ("## SUMMARY AGAINST THE DECLARED CHAIN" is opponent-chain heading);
  //     must pick closing topic answer line ("Christ had no human biological father"), NOT earlier Point 10 [L4] on Matthew 1:22!
  const clRun67 = extractCanonicalChecklist(loadCpRounds('ts67'));
  const ckRun67 = clRun67.challenger_links.find(l => l.is_keystone);
  assert.ok(
    ckRun67?.claim.includes('Christ had no human biological father'),
    `Run 67 keystone must extract closing conclusion (not Matthew 1:22 [L4]); got: ${ckRun67?.claim}`,
  );
  assert.ok(!/Matthew 1:22 ties/i.test(ckRun67?.claim || ''), 'Run 67 keystone must NOT pick earlier Matthew 1:22 [L4]');

  // (f) Run 69 (ts69) + Run 72 (ts72)
  const clRun69 = extractCanonicalChecklist(loadCpRounds('ts69'));
  const ckRun69 = clRun69.challenger_links.find(l => l.is_keystone);
  assert.ok(
    ckRun69?.claim.includes('Christ had no biological father. His Father is God.'),
    `Run 69 keystone must capture trailing **Conclusion.** line; got: ${ckRun69?.claim}`,
  );
  const clRun72 = extractCanonicalChecklist(loadCpRounds('ts72'));
  const ckRun72 = clRun72.challenger_links.find(l => l.is_keystone);
  assert.ok(
    ckRun72?.claim.includes('Yes, Christ had a biological father, Joseph'),
    `Run 72 keystone must continue extracting C6 cleanly; got: ${ckRun72?.claim}`,
  );
  assert.equal(clRun72.defender_links.length, 5, 'Run 72 Defender chain stays D1..D5');

  // (g) #4838 Edges: **C1:** / **C2**: bold before delimiter, non-# ALL-CAPS section break, bare CONCLUSION: header
  const clBold = extractCanonicalChecklist({
    CR1: '## DECLARED CHAIN\n**D1:** First claim.\n**D2**: Final defender keystone.\nEVIDENCE SUMMARY\n7. Trailing note that must not overwrite D2.',
    DR1: '## DECLARED CHAIN\n**C1:** Mary was espoused.\n**C2**: Joseph knew her not.\nEVIDENCE SUMMARY\n8. Trailing note that must not overwrite C2.',
    DR3: 'LINK 1: SUPPORTED -- premise one.',
  });
  assert.equal(clBold.defender_links.length, 2, 'Non-# EVIDENCE SUMMARY must stop Defender chain before item 7');
  assert.equal(clBold.defender_links[0].claim, 'First claim.');
  assert.equal(clBold.defender_links[1].claim, 'Final defender keystone.');
  assert.equal(clBold.challenger_links.find(l => l.is_keystone)?.claim, 'Joseph knew her not.');

  const clBareLabel = extractCanonicalChecklist({
    CR1: '## DECLARED CHAIN\n1. Def claim.',
    DR1: '## POINT 1\n[L4] Earlier point on Matthew 1:22.\n\n## FINAL ANSWER\nCONCLUSION:\nChrist had no biological father.',
    DR3: 'LINK 1: SUPPORTED -- premise one.',
  });
  assert.equal(
    clBareLabel.challenger_links.find(l => l.id === 'CK')?.claim,
    'Christ had no biological father.',
    'Bare CONCLUSION: label header must be skipped in no-chain fallback',
  );
});

// ============================================================================
// T9: Hotfix 13 Rev 2 Item N1 (+ ADD 2 + #4838 edges) on real ODV1-mxt6j1a2 & symmetric edges
// ============================================================================
await test('T9 (WALL-16406 N1 + ADD 2 + #4838): extractDeclaredNarrowedLinkIds keys Challenger on [premise m], excludes DR2, supports multi-annot & --', () => {
  const fixturesPath = path.join(REPO_ROOT, 'inputs', 'hf13_k1_n1_fixtures.json');
  const fixtures = JSON.parse(fs.readFileSync(fixturesPath, 'utf8')) as Record<
    string,
    { rounds: Record<string, string> }
  >;

  // (a) Real stored fixture ODV1-mxt6j1a2-to85867j:
  //     WALL-20120 #2c: under live C3_USER_TEMPLATE + WALL-20101 B, DR3 `LINK 2: NARROWED TO` answers CR3
  //     premise 2 (LINK 6 -> C6), `LINK 6: NARROWED TO` answers premise 6 (LINK 3 -> C3), `LINK 4 [premise 4]` -> C4,
  //     and `LINK 3 [premise 5/6]` -> C3, so the narrowed declared links are C3, C4, C6 (premise 1 on C2 had no DR3 block).
  //     When DR1 declares no chain, legacy [premise m] fallback keys on premise (C2, C4, C5, C6).
  const chalNarrowedReal = [...extractDeclaredNarrowedLinkIds(fixtures['ODV1-mxt6j1a2-to85867j'].rounds, 'CHALLENGER')].sort();
  assert.deepEqual(
    chalNarrowedReal,
    ['C3', 'C4', 'C6'],
    `ODV1-mxt6j1a2 CHAL narrowed (DR1 chain declared, live C3_USER_TEMPLATE premise mapping) must be C3/C4/C6; got: ${JSON.stringify(chalNarrowedReal)}`,
  );
  const chalNarrowedLegacy = [
    ...extractDeclaredNarrowedLinkIds(
      { ...fixtures['ODV1-mxt6j1a2-to85867j'].rounds, DR1: 'Conclusion: No human biological father.' },
      'CHALLENGER',
    ),
  ].sort();
  assert.deepEqual(
    chalNarrowedLegacy,
    ['C2', 'C4', 'C5', 'C6'],
    `ODV1-mxt6j1a2 CHAL narrowed (no DR1 chain fallback) must key on [premise m]: C2/C4/C5/C6; got: ${JSON.stringify(chalNarrowedLegacy)}`,
  );

  // (b) ADD 2: When DR1 has NO declared chain, leave [DR2] OUT and key on [premise m]; when DR1 declares a chain, include DR2 symmetrically!
  const roundsWithDr2 = {
    CR1: '## DECLARED CHAIN\n1. Def 1.\n2. Def 2.',
    CR2: 'LINK 1: NARROWED TO: defender narrowed own link 1 in CR2.',
    CR3: 'LINK 2 [premise 5]: NARROWED TO: defender link 2 keeps linkNum D2 (not premise 5).',
    DR1: 'Conclusion: Chal conclusion without declared chain.',
    DR2: 'LINK 1: NARROWED TO: challenger own chain item in DR2 must be ignored when no DR1 chain.\nC2: NARROWED TO: also ignored in DR2.',
    DR3: [
      'LINK 3 (point a) [premise 2]: NARROWED TO: multi-annotation maps to C2.',
      'LINK 4 -- NARROWED TO: double-dash delimiter maps to C4.',
      'C5 \u2014 NARROWED TO: em-dash delimiter maps to C5.',
    ].join('\n'),
    DR4: '',
  };
  assert.deepEqual(
    [...extractDeclaredNarrowedLinkIds(roundsWithDr2, 'DEFENDER')].sort(),
    ['D1', 'D2'],
    'Defender keeps CR2/CR3 and keys on linkNum (D2, not D5)',
  );
  assert.deepEqual(
    [...extractDeclaredNarrowedLinkIds(roundsWithDr2, 'CHALLENGER')].sort(),
    ['C2', 'C4', 'C5'],
    'Challenger without DR1 chain ignores DR2, keys on [premise 2] -> C2 across multi-annotations, and parses -- and em-dash delimiters',
  );

  // (c) Validate end-to-end with validateJudgeLedger: C2=STANDS fires UNREPORTED_NARROWING on C2 (not C3!)
  const val = validateJudgeLedger(
    {
      links: [
        { id: 'D1', side: 'DEFENDER', status: 'NARROWED_SPARED' },
        { id: 'D2', side: 'DEFENDER', status: 'NARROWED_SPARED' },
        { id: 'C2', side: 'CHALLENGER', status: 'STANDS' },
        { id: 'C4', side: 'CHALLENGER', status: 'NARROWED_SPARED' },
        { id: 'C5', side: 'CHALLENGER', status: 'NARROWED_SPARED' },
        { id: 'CK', side: 'CHALLENGER', status: 'STANDS', is_keystone: true },
      ],
      answer_checks: [],
      collisions: [],
    },
    roundsWithDr2,
  );
  const unrep = val.defects.filter(d => d.code === 'UNREPORTED_NARROWING');
  assert.equal(unrep.length, 1);
  assert.equal(unrep[0].item_id, 'C2');
});

// ============================================================================
// T10: Hotfix 13 Rev 3 (WALL-16412): 8 December runs (Ask a, b, c) + symmetric Defender & negative guards
// ============================================================================
await test('T10 (WALL-16412 K1 Rev 3): All 8 December runs, ODV1-45081 C5 vs trailing [L4], labelled position fallback, and symmetric heading guards', () => {
  const fixturesPath = path.join(REPO_ROOT, 'inputs', 'hf13_k1_n1_fixtures.json');
  const fixtures = JSON.parse(fs.readFileSync(fixturesPath, 'utf8')) as Record<
    string,
    { rounds: Record<string, string> }
  >;

  const assertRunCk = (token: string, expectedSubstr: string, expectedDefCount: number, forbiddenSubstr?: string) => {
    const cl = extractCanonicalChecklist(fixtures[token].rounds);
    const ck = cl.challenger_links.find(l => l.is_keystone);
    assert.ok(ck && ck.is_keystone, `${token} must emit Challenger keystone (C<last> or CK)`);
    assert.ok(
      ck.claim.includes(expectedSubstr),
      `${token} CK expected to include "${expectedSubstr}"; got: ${ck.claim}`,
    );
    if (forbiddenSubstr) {
      assert.ok(
        !ck.claim.includes(forbiddenSubstr),
        `${token} CK must NOT include "${forbiddenSubstr}"; got: ${ck.claim}`,
      );
    }
    assert.equal(cl.defender_links.length, expectedDefCount, `${token} Defender chain count`);
    assert.equal(cl.defender_links[expectedDefCount - 1].is_keystone, true, `${token} Defender keystone`);
  };

  // Ask (a): 6 December runs with own chain headings
  assertRunCk('ODV1-mxxdmggj-3ozeht5u', 'Therefore Christ had no biological father.', 6, 'Where the defender');
  assertRunCk('ODV1-mxjnh2sx-si1bq4m4', 'Conclusion: Christ had no biological father.', 6);
  assertRunCk('ODV1-45417-k2lrw0mk', 'No. Christ had no biological father.', 5, 'Charge.');
  assertRunCk('ODV1-45270-nuu5vtv7', 'No. Christ had no biological father, if "biological" means a man\'s seed', 6);
  assertRunCk(
    'ODV1-45081-mxrfhs7m',
    'No. Christ had no human biological father; the flesh is of the woman by the Holy Ghost',
    5,
    '[L4] Because [L1] Romans 1:3 affirms',
  );
  assertRunCk('ODV1-44708-0v78mnlv', 'No. Jesus had no begetter in the flesh', 5);

  // Ask (b): 2 December runs with no own declared chain -> labelled own position line anywhere in DR1
  assertRunCk(
    'ODV1-mxtam82p-k6c4yh2y',
    'Standard reading (challenger):** Christ was conceived in Mary by the Holy Ghost.',
    6,
    'For the defender\'s final round',
  );
  assertRunCk(
    'ODV1-45733-ilqbvhqw',
    'Position.** The standard reading is that Christ had no human biological father.',
    6,
    'The defender\'s D1 and D6 depend',
  );

  // W4 WALL-16414 ADD 1 & ADD 2: 5 additional December runs ("FOR ..." headings + trailing [L1]/[L2]/[L3]/PRESSED WITH stop)
  assertRunCk('ODV1-44109-81fsx3wp', 'therefore Jesus had no biological father; Joseph was husband by taking', 6);
  assertRunCk('ODV1-mxe0b7d9-st4t2onq', 'Joseph is husband by taking, not begetter by seed, and the child has no biological father.', 6);
  assertRunCk(
    'ODV1-45137-u7aepg9c',
    'Christ had not a begetting by man, the flesh is of Mary, the begetting cause is the Holy Ghost',
    6,
    'Leviticus 19:19',
  );
  assertRunCk(
    'ODV1-43666-cfpmfh6q',
    'Therefore Christ had no biological human father, being of the Holy Ghost of the virgin Mary',
    6,
  );
  assertRunCk('ODV1-45685-1x7u8879', 'C6. CONCLUSION: No. Christ had no biological father.', 6);

  // Symmetric Defender own headings + negative refusals (AGAINST, ON, other side's name, W1 WALL-16409 test line)
  const clSym = extractCanonicalChecklist({
    CR1: [
      '## CHALLENGER\'S CHAIN',
      '1. Wrong side item that Defender must refuse.',
      '## DECLARED CHAIN AGAINST THE CHALLENGER',
      '1. Against heading that Defender must refuse.',
      '## D. DEFENDER\'S CHAIN',
      '1. D1: First defender premise.',
      '2. D2: Final defender keystone.',
    ].join('\n'),
    DR1: [
      '## DEFENDER\'S CHAIN',
      '1. D1: Defender link that Challenger must refuse.',
      '## SUMMARY AGAINST THE DECLARED CHAIN',
      '2. D2: Joseph is the biological father, fails.',
      '## DECLARED CHAIN ON THE DEFENDER',
      '3. D3: Chain-on heading that Challenger must refuse.',
      '## FINAL ANSWER',
      'The standard reading stands: Christ had no human biological father.',
    ].join('\n'),
    DR3: 'LINK 1: SUPPORTED -- premise one.',
  });
  assert.equal(clSym.defender_links.length, 2, 'Defender matches ## D. DEFENDER\'S CHAIN and refuses CHALLENGER/AGAINST');
  assert.equal(clSym.defender_links[1].claim, 'D2: Final defender keystone.');
  assert.equal(
    clSym.challenger_links.find(l => l.id === 'CK')?.claim,
    'The standard reading stands: Christ had no human biological father.',
    'Challenger refuses DEFENDER\'S CHAIN, SUMMARY AGAINST THE DECLARED CHAIN (2. D2: ...), and DECLARED CHAIN ON',
  );
});

console.log(`\nPhase 80 summary: ${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
