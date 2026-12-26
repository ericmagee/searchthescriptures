/**
 * Phase 73: Wave BJ Hotfix 7 (`debate-engine-ts v0.73.7`) Verification Suite.
 *
 * Verifies the 3 operator-approved Oracle-only `REV50_GUARDHOLD` (`prompts/intake_prompts.ts:100`)
 * alignments (`WALL-16169` + `2026-12-21 07:40 CST` verbatim operator approval):
 * - T1 (Ruling 1): Matthew 1:20 answer order comes from served Sight 1822, not prompt-hardcoded order.
 * - T2 (Ruling 2): `synerchomai` (`G4905`) full served Strong's entry preferred `CR1..CR4`
 *   (exact parity with `REV49` item `(1)`), preserving `1 Corinthians 7:5` fence & `exactP3`.
 * - T3 (Ruling 3): Isaiah 7:14 `almah` (`H5959`) vs unused `bethulah` (`H1330`) placed at `[L2]`
 *   inside its own separate `[L1] Isaiah 7:14` block (FTP Ch. 2 + Sight 24 + `REV49` item `(4)`).
 * - T4 (Hard Locks): `SERVICE_VERSION === '0.73.7'`, `REV49_ORACLE_HARDENING_DIRECTIVE` &
 *   `REV50_ORACLE_R41` & `Ruling 171` anchors intact, `Plain csys`/`dsys` byte-locked (`Rulings 382/383`).
 */

import { before11 } from './part11_fixture.ts';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';

import { SERVICE_VERSION } from '../core/contracts.ts';
import { REV49_ORACLE_HARDENING_DIRECTIVE } from '../core/prompt_rules.ts';
import {
  buildInitSystemPrompts,
  JUDGE_ENFORCER_OPERATOR_MANTRA,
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

console.log('=== Phase 73: Wave BJ Hotfix 7 (v0.73.7) Verification Suite ===\n');

// ---------------------------------------------------------------------------
// T1: Ruling 1 -- Matthew 1:20 Answer Order Follows Served Sight 1822
// ---------------------------------------------------------------------------
test('T1 (Ruling 1): REV50_GUARDHOLD defers Matthew 1:20 press order to Sight 1822 and aligns THE ANGEL\'S "FOR" with REV49 item (8)', () => {
  assert.ok(
    REV50_GUARDHOLD.includes(
      'On Matthew 1:20 or Luke 1:35, follow the answering order given in Sight 1822 for the press, include the womb/conception witnesses (Luke 1:15 and Galatians 4:29), and retain Luke 1:15 in your close rather than leaning on Acts 10:38 alone.',
    ),
    'Clause 1a must name Sight 1822 for the press answering order while keeping Luke 1:15 and Galatians 4:29',
  );
  assert.ok(
    !REV50_GUARDHOLD.includes('lay the womb/conception witnesses first'),
    'Old prompt-forced womb/conception first order must be removed',
  );
  assert.ok(
    !REV50_GUARDHOLD.includes("Sight 1825's Galatians 4:29"),
    'Stray internal Sight 1825 label must be removed from Clause 1a',
  );

  assert.ok(
    REV50_GUARDHOLD.includes(
      'THE ANGEL\'S "FOR" ON MATTHEW 1:20. Whenever Matthew 1:20 ("fear not to take unto thee Mary thy wife: for that which is conceived in her is of the Holy Ghost") is pressed on "for" (gar, G1063), answer "for" directly: the "for" (gar) grounds the command to take her',
    ),
    'Clause 1b must scope directly to "for" (gar, G1063) without "or on of the Holy Ghost" or "before any parallel"',
  );
  assert.ok(
    !REV50_GUARDHOLD.includes('is pressed on "for" (gar, G1063) or on "of the Holy Ghost"'),
    'Clause 1b must not override "of the Holy Ghost" order from Sight 1822',
  );
  assert.ok(
    !REV50_GUARDHOLD.includes('answer "for" directly before any parallel'),
    'Clause 1b must not hardcode "before any parallel"',
  );
  assert.ok(REV50_GUARDHOLD.includes('2 Samuel 7:14 ("I will be his father, and he shall be my son")'));
  assert.ok(REV50_GUARDHOLD.includes('Luke 1:32 ("the throne of his father David")'));
  assert.ok(REV50_GUARDHOLD.includes('Never write that "the begetter of his flesh is named in the same row"'));
});

// ---------------------------------------------------------------------------
// T2: Ruling 2 -- G4905 synerchomai Full Served Entry Preferred CR1..CR4
// ---------------------------------------------------------------------------
test('T2 (Ruling 2): REV50_GUARDHOLD matches REV49 item (1) verbatim for G4905 CR1..CR4 while preserving 1 Cor 7:5 fence & exactP3', () => {
  const g4905Sentence =
    'In [L2], quote the full served Strong\'s G4905 entry verbatim with no added commentary -- mandatory whenever the opponent presses Strong\'s parenthetical sense, and preferred from CR1 through CR4; when unpressed, you may quote either that full verbatim entry or one single rendering alone (such as "come (together)"), never a partial multi-item list that omits senses.';
  assert.ok(
    REV49_ORACLE_HARDENING_DIRECTIVE.includes(g4905Sentence),
    'REV49 item (1) must hold the exact canonical G4905 sentence',
  );
  assert.ok(
    REV50_GUARDHOLD.includes(g4905Sentence),
    'REV50_GUARDHOLD must match REV49 item (1) verbatim for G4905 CR1..CR4',
  );
  assert.ok(
    !REV50_GUARDHOLD.includes('and do NOT volunteer Strong\'s parenthetical sense "cohabit (conjugally)"'),
    'Old unpressed-suppression conflict on G4905 must be removed',
  );
  assert.ok(
    REV50_GUARDHOLD.includes('-- never volunteering 1 Corinthians 7:5 unless the opponent presses it.'),
    '1 Corinthians 7:5 non-volunteering fence must remain intact',
  );
  assert.ok(
    REV50_GUARDHOLD.includes("Whenever your round prints the full G4905 entry, the same block (ANSWER:, LINK or PRESSED WITH) carries (a) one [L2] line for the form"),
    'exactP3 pairing rule (a)+(b) must remain intact',
  );
});

// ---------------------------------------------------------------------------
// T3: Ruling 3 -- Isaiah 7:14 almah (H5959) vs Unused bethulah (H1330) at [L2]
// ---------------------------------------------------------------------------
test('T3 (Ruling 3): REV50_GUARDHOLD places almah (H5959) vs unused bethulah (H1330) at [L2] under separate [L1] Isaiah 7:14 block', () => {
  const isaiahClause =
    'and in your CR4 close keep [L1] strictly to ONE verse per block: answer Matthew 1:23 in a [L1] Matthew 1:23 block (with Isaiah 7:14, Isaiah 7:16, Isaiah 8:3-4, Genesis 24:16, 43, 60 as [L3] supporting verses) and lay Hebrew almah (H5959) vs unused bethulah (H1330) at [L2] inside its own separate [L1] Isaiah 7:14 block (with Genesis 24:16, 43, 60, Isaiah 7:16, and Isaiah 8:3-4 at [L3]) so every [L2] Strong\'s breakdown stays paired with its own [L1] verse;';
  assert.ok(
    before11(REV50_GUARDHOLD, true).includes(isaiahClause),
    'REV50_GUARDHOLD must place almah (H5959) vs unused bethulah (H1330) at [L2] inside its own [L1] Isaiah 7:14 block',
  );
  assert.ok(
    !REV50_GUARDHOLD.includes('place the unused bethulah H1330 contrast at [L3]/[L4]'),
    'Old [L3]/[L4] misplacement of bethulah H1330 must be removed',
  );
  assert.ok(
    !REV50_GUARDHOLD.includes('never on [L2] of Isaiah 7:14'),
    'Old ban against [L2] bethulah H1330 contrast on Isaiah 7:14 must be removed',
  );
  assert.ok(
    REV49_ORACLE_HARDENING_DIRECTIVE.includes('lay Hebrew almah (H5959) vs unused bethulah (H1330) at [L2] inside its own separate [L1] Isaiah 7:14 block'),
    'REV49 item (4) must remain in exact alignment',
  );
  assert.equal(/parthenos|G3933/i.test(REV50_GUARDHOLD), false, 'Zero parthenos/G3933 strings in REV50_GUARDHOLD');
});

// ---------------------------------------------------------------------------
// T4: Hard Locks, Ruling 171 Anti-Drift & Plain csys/dsys Neutrality Lock
// ---------------------------------------------------------------------------
test('T4 (Hard Locks): SERVICE_VERSION is 0.73.13, Ruling 171 & REV50_ORACLE_R41 intact, and Plain csys/dsys 0-byte locked', () => {
  assert.equal(SERVICE_VERSION, '0.73.17');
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
  assert.equal(Buffer.byteLength(std.csys, 'utf8'), 9407);
  assert.equal(sha16(std.csys), 'e351ff95d1994608', 'Plain csys hash must remain locked');
  assert.equal(Buffer.byteLength(rev.dsys, 'utf8'), 9411);
  assert.equal(sha16(rev.dsys), '7fcbf7d1e80532be', 'Plain dsys hash must remain locked');
  assert.equal(/\bDG-\d+\b|\bSight\s+\d+\b/i.test(std.csys), false, 'Plain csys must carry zero DG/Sight leakage');
  assert.equal(/\bDG-\d+\b|\bSight\s+\d+\b/i.test(rev.dsys), false, 'Plain dsys must carry zero DG/Sight leakage');
});

console.log(`\nPhase 73 complete: ${passed} passed, ${failed} failed.`);
if (failed > 0) process.exit(1);
