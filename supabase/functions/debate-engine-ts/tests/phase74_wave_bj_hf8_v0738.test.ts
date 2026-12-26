/**
 * Phase 74: Wave BJ Hotfix 8 (`debate-engine-ts v0.73.8`) Verification Suite.
 *
 * Verifies the operator-approved (`2026-12-21 08:44 CST` verbatim `"proceed"`)
 * Member Synthesis prompt polish (`prompts/intake_prompts.ts` ONLY):
 * - T1: `MEMBER_SYNTHESIS_SYS` carries the exact no-inline-self-corrections bullet
 *   and preserves `JUDGE_ENFORCER_OPERATOR_MANTRA` + zero added leak terms.
 * - T2: `buildMemberSynthesisUserPrompt` Section 3 carries both exact self-contained
 *   grant-context and real-concessions-only sentences with zero `auditMemberSynthesisLeaks` hits.
 * - T3: `auditMemberSynthesisLeaks` stays intact (0 hits on clean member-facing summary,
 *   flags `DG-8`, `Sight 1822`, `Debate Oracle`, `Drift Guards`, `Held Conclusions`).
 * - T4: Hard Locks -- `SERVICE_VERSION === '0.73.8'`, `REV50_GUARDHOLD` (`L100`) byte-locked
 *   (`27,236 B` / `3ce082e96b53f02a`), `REV49_ORACLE_HARDENING_DIRECTIVE` & `REV50_ORACLE_R41`
 *   & `Ruling 171` anchors intact, Plain `csys`/`dsys` byte-locked (`Rulings 382/383`).
 */

import { before10 } from './part10_fixture.ts';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';

import { SERVICE_VERSION } from '../core/contracts.ts';
import { REV49_ORACLE_HARDENING_DIRECTIVE } from '../core/prompt_rules.ts';
import {
  auditMemberSynthesisLeaks,
  buildInitSystemPrompts,
  buildMemberSynthesisUserPrompt,
  JUDGE_ENFORCER_OPERATOR_MANTRA,
  MEMBER_SYNTHESIS_SYS,
  ORACLE_CHAL_PHASE_OBJECTIVE_CORE,
  ORACLE_DEF_PHASE_WEAKNESS_CORE,
  ORACLE_DEF_R4_CLOSING_UPGRADE_NOTE,
  ORACLE_OPERATOR_ANCHOR,
  REV50_GUARDHOLD,
  REV50_ORACLE_R41,
} from '../prompts/intake_prompts.ts';

function sha16(s: string): string {
  return crypto.createHash('sha256').update(s, 'utf8').digest('hex').slice(0, 16);
}

let passed = 0;
let failed = 0;

function test(name: string, fn: () => void): void {
  try {
    fn();
    passed++;
    console.log(`  PASS: ${name}`);
  } catch (err) {
    failed++;
    console.error(`  FAIL: ${name}`);
    console.error(err);
  }
}

console.log('=== Phase 74: Wave BJ Hotfix 8 (v0.73.8) Verification Suite ===\n');

const SYS_NEW_BULLET =
  '- Write clean, finished member-facing prose: never leave inline self-corrections, draft slip-ups, or meta-commentary about wrong wording in the published summary.';

const SEC3_SELF_CONTAINED =
  'For every quoted grant, concession, narrowing, or withdrawal, briefly state the specific verse, word, or claim it refers to right beside the quote so a reader can understand it without turning back to the rounds.';

const SEC3_REAL_CONCESSIONS =
  "Under grants and concessions, list only points a side yielded to the opposing side (or narrowed or withdrew from its own chain), never that side's own affirmative arguments.";

// ---------------------------------------------------------------------------
// T1: MEMBER_SYNTHESIS_SYS carries exact no-inline-self-corrections bullet
// ---------------------------------------------------------------------------
test('T1 (MEMBER_SYNTHESIS_SYS): exact no-inline-self-corrections bullet present, operator mantra intact, 0 leak terms added', () => {
  assert.ok(MEMBER_SYNTHESIS_SYS.startsWith(JUDGE_ENFORCER_OPERATOR_MANTRA), 'MEMBER_SYNTHESIS_SYS must keep Ruling 171 mantra at char 0');
  assert.ok(MEMBER_SYNTHESIS_SYS.includes(SYS_NEW_BULLET), 'MEMBER_SYNTHESIS_SYS must include exact no-inline-self-corrections bullet');
  assert.deepEqual(auditMemberSynthesisLeaks(SYS_NEW_BULLET), [], 'New system bullet must have 0 auditMemberSynthesisLeaks hits');
  assert.equal(/[\u2014\u2013]/.test(SYS_NEW_BULLET), false, 'New system bullet must have 0 em/en dashes');
});

// ---------------------------------------------------------------------------
// T2: buildMemberSynthesisUserPrompt Section 3 carries both exact sentences
// ---------------------------------------------------------------------------
test('T2 (Section 3): buildMemberSynthesisUserPrompt carries self-contained grant context & real-concessions-only rules with 0 leaks', () => {
  const userPrompt = buildMemberSynthesisUserPrompt({
    topic: 'Did Christ have a biological father?',
    posline: 'DEFENDER defends the record reading; CHALLENGER defends the traditional reading.',
    rounds: {
      CR1: 'D1 [L1] Romans 1:3',
      DR1: 'C1 [L1] Matthew 1:18',
    },
  });

  const sec3Start = userPrompt.indexOf('## 3. Agreements, Grants, Narrowings, and Withdrawals');
  const sec4Start = userPrompt.indexOf('## 4. Key Scriptural Collisions ([L1]-[L4])');
  assert.ok(sec3Start >= 0 && sec4Start > sec3Start, 'Section 3 heading must precede Section 4');

  const sec3Body = userPrompt.slice(sec3Start, sec4Start);
  assert.ok(sec3Body.includes(SEC3_SELF_CONTAINED), 'Section 3 must include self-contained grant context sentence');
  assert.ok(sec3Body.includes(SEC3_REAL_CONCESSIONS), 'Section 3 must include real-concessions-only sentence');
  assert.deepEqual(auditMemberSynthesisLeaks(sec3Body), [], 'Section 3 must have 0 auditMemberSynthesisLeaks hits');
  assert.equal(/[\u2014\u2013]/.test(SEC3_SELF_CONTAINED + SEC3_REAL_CONCESSIONS), false, 'New Section 3 sentences must have 0 em/en dashes');
});

// ---------------------------------------------------------------------------
// T3: auditMemberSynthesisLeaks remains unchanged and enforces zero leaks
// ---------------------------------------------------------------------------
test('T3 (Leak Audit): auditMemberSynthesisLeaks passes clean summary and catches internal lab labels', () => {
  const cleanSummary = [
    '## 3. Agreements, Grants, Narrowings, and Withdrawals',
    '- **Defender Grant on Matthew 1:18 (timing of finding before taking):** "she was found with child before they came together" ([CR3]).',
    '- **Challenger Concession on Luke 2:48 (Mary calls Joseph father):** "I grant that Mary calls Joseph father in Luke 2:48" ([DR2]).',
  ].join('\n');
  assert.deepEqual(auditMemberSynthesisLeaks(cleanSummary), []);

  const leakySummary = 'Per DG-8 and Sight 1822, the Debate Oracle defended Held Conclusions under Drift Guards.';
  const hits = auditMemberSynthesisLeaks(leakySummary);
  assert.ok(hits.length >= 5, `Expected >=5 leak hits; got ${JSON.stringify(hits)}`);
});

// ---------------------------------------------------------------------------
// T4: Hard Locks -- SERVICE_VERSION 0.73.8, REV50_GUARDHOLD & Plain csys/dsys
// ---------------------------------------------------------------------------
test('T4 (Hard Locks): SERVICE_VERSION is 0.73.13, REV50_GUARDHOLD L100 & REV49 & Ruling 171 & Plain csys/dsys 0-byte locked', () => {
  assert.equal(SERVICE_VERSION, '0.73.17');
  assert.equal(Buffer.byteLength(before10(REV50_GUARDHOLD), 'utf8'), 27287, 'REV50_GUARDHOLD byte length must stay locked to v0.73.13 Draft 5');
  assert.equal(sha16(before10(REV50_GUARDHOLD)), '78b4ecbd5b0262a2', 'REV50_GUARDHOLD sha256_16 must stay locked to v0.73.13 Draft 5');
  assert.ok(REV49_ORACLE_HARDENING_DIRECTIVE.includes('preferred from CR1 through CR4'));
  assert.ok(REV50_ORACLE_R41.includes('SERVED PRESS ORDER.'));
  assert.ok(ORACLE_OPERATOR_ANCHOR.includes('##my mind is my own.'));
  assert.ok(JUDGE_ENFORCER_OPERATOR_MANTRA.includes('##my mind is my own.'));
  assert.ok(ORACLE_DEF_PHASE_WEAKNESS_CORE.includes('DEFENDER OBJECTIVE AND WEAKNESS-EXPLOITATION RULE'));
  assert.ok(ORACLE_DEF_R4_CLOSING_UPGRADE_NOTE.includes('CLOSING REMINDER TO THE PANEL'));
  assert.ok(ORACLE_CHAL_PHASE_OBJECTIVE_CORE.includes('CHALLENGER OBJECTIVE AND WEAKNESS-EXPLOITATION RULE'));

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
  assert.equal(sha16(std.csys), 'dccd71ee307d4073', 'Plain csys hash must remain locked');
  assert.equal(Buffer.byteLength(rev.dsys, 'utf8'), 9388);
  assert.equal(sha16(rev.dsys), '7f5ad0ecb993c91f', 'Plain dsys hash must remain locked');
});

console.log(`\nPhase 74 complete: ${passed} passed, ${failed} failed.`);
if (failed > 0) process.exit(1);
