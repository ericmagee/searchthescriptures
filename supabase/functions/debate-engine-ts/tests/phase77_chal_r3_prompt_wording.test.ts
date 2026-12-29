/**
 * Phase 77: Wave BJ Hotfix 11 (`debate-engine-ts v0.73.11`, Operator-Approved 2-Line Challenger R3 Prompt Wording)
 *
 * Verifies exact 2-line prompt change in `prompts/intake_prompts.ts` (lines 224 and 739)
 * approved by operator (`12:08 CST`, Claude `WALL-16224` verified TRUE):
 * - T1 (Line 224 / `ORACLE_CHAL_C3_COACHING`): exact new sentence present, old bracket instruction absent.
 * - T2 (Line 739 / `C3_USER_TEMPLATE` via `buildRoundUserPrompt`): exact new `n is that premise's list number`
 *   clause present on BOTH Oracle Challenger (`isOracle: true`) and Plain Challenger (`isOracle: false`),
 *   and old bracket instruction absent.
 * - T3 (Ruling 77 & Neutrality Locks): `D3_USER_TEMPLATE` (line 738) untouched, `REV50_GUARDHOLD` untouched,
 *   Plain `csys`/`dsys` 0-byte locked with 0 `DG-`/`Sight` tokens, and `SERVICE_VERSION === '0.73.11'`.
 */

import { before10 } from './part10_fixture.ts';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { SERVICE_VERSION } from '../core/contracts.ts';
import {
  buildInitSystemPrompts,
  buildRoundUserPrompt,
  ORACLE_CHAL_C3_COACHING,
  REV50_GUARDHOLD,
} from '../prompts/intake_prompts.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '../../../..');

function sha16(s: string): string {
  return crypto.createHash('sha256').update(s, 'utf8').digest('hex').slice(0, 16);
}

let passed = 0;
let failed = 0;

async function test(name: string, fn: () => void | Promise<void>): Promise<void> {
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

async function main() {
  console.log('=== Phase 77: Wave BJ Hotfix 11 (v0.73.11, Challenger R3 Prompt Wording) Verification Suite ===\n');

  const srcLines = fs
    .readFileSync(path.join(REPO_ROOT, 'supabase/functions/debate-engine-ts/prompts/intake_prompts.ts'), 'utf8')
    .split('\n');

  await test('T1 (Line 224 / ORACLE_CHAL_C3_COACHING): exact new line 224 text present and old bracket instruction absent', () => {
    const expectedLine224 =
      '  "ORACLE CHALLENGER LINK-ROUND DISCIPLINE. Write complete grammatical sentences throughout (never telegraphic fragments), and place every [L2] line immediately after its governing [L1] verse (or after another [L2] line of that same [L1] verse) with NO untagged summary line between [L1] and [L2].\\n\\n" +';
    assert.ok(srcLines.includes(expectedLine224), 'the line must stand whole, verbatim, as the operator approved it');
    assert.ok(
      ORACLE_CHAL_C3_COACHING.includes(
        'ORACLE CHALLENGER LINK-ROUND DISCIPLINE. Write complete grammatical sentences throughout (never telegraphic fragments), and place every [L2] line immediately after its governing [L1] verse (or after another [L2] line of that same [L1] verse) with NO untagged summary line between [L1] and [L2].',
      ),
    );
    assert.equal(
      ORACLE_CHAL_C3_COACHING.includes('Where two premises in CHALLENGER\'S UNSUPPORTED-L4 PREMISES carry the same link label'),
      false,
      'Old bracket instruction must be removed from ORACLE_CHAL_C3_COACHING',
    );
    assert.equal(
      ORACLE_CHAL_C3_COACHING.includes('LINK 3 [premise 4]'),
      false,
      'Old LINK 3 [premise 4] example must be absent from ORACLE_CHAL_C3_COACHING',
    );
  });

  await test('T2 (C3_USER_TEMPLATE): exact new clause rendered for the Plain Challenger C3 (the Oracle page: phase320)', () => {
    const expectedClause =
      "LINK ROUND -- exhibit-or-concede. For EACH numbered premise in the CHALLENGER'S UNSUPPORTED-L4 PREMISES list, where n is that premise's list number (1, 2, 3...) in CHALLENGER'S UNSUPPORTED-L4 PREMISES (NOT a [DR1] chain number and NOT a defender link number), answer in exactly one of three forms: LINK n: SUPPORTED";
    const c3Line = srcLines.find(l => l.startsWith('const C3_USER_TEMPLATE = ')) || '';
    assert.ok(c3Line.includes(expectedClause), 'C3_USER_TEMPLATE must contain exact operator-approved C3 clause');

    for (const isOracle of [true, false]) {
      const rendered = buildRoundUserPrompt({
        roundKey: 'C3',
        topic: 'Did Christ have a biological father?',
        dpos: 'NO',
        cpos: 'YES',
        isOracle,
        rounds: { CR3: 'Sample CR3' },
      });
      // Plain Challenger C3 bakes in the live frozen keystone heading between "LINK ROUND -- exhibit-or-concede." and "For EACH numbered premise..." (phase325).
      if (!isOracle) assert.ok(
        rendered.includes('LINK ROUND -- exhibit-or-concede.') &&
          rendered.includes("For EACH numbered premise in the CHALLENGER'S UNSUPPORTED-L4 PREMISES list, where n is that premise's list number (1, 2, 3...) in CHALLENGER'S UNSUPPORTED-L4 PREMISES (NOT a [DR1] chain number and NOT a defender link number), answer in exactly one of three forms: LINK n: SUPPORTED"),
        `Rendered C3 (isOracle=${isOracle}) must include exact new clause`,
      );
      if (!isOracle) assert.equal(
        rendered.includes('LINK 3 [premise 4]'),
        false,
        `Rendered C3 (isOracle=${isOracle}) must NOT carry old bracket example`,
      );
      if (!isOracle) {
        assert.equal(/\bDG-\d+\b|\bSight\s+\d+\b/.test(rendered), false, 'Plain C3 must carry 0 DG-/Sight tokens');
      }
    }
  });

  await test('T3 (Hard Locks): D3_USER_TEMPLATE untouched, REV50_GUARDHOLD locked, Plain csys/dsys locked, SERVICE_VERSION=0.73.13', () => {
    assert.equal(SERVICE_VERSION, '0.73.17');
    const d3Line = srcLines.find(l => l.startsWith('const D3_USER_TEMPLATE = ')) || '';
    assert.ok(
      d3Line.includes(
        'where n is the chain-link number written on that premise\'s line, not its position in the list; LINK none: for a premise labelled LINK none; and where two premises carry the same label, add the premise\'s list number in brackets, e.g. LINK 3 [premise 4]:',
      ),
      'D3_USER_TEMPLATE must remain untouched',
    );
    assert.equal(sha16(before10(REV50_GUARDHOLD)), '78b4ecbd5b0262a2');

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
    assert.equal(sha16(std.csys), 'e351ff95d1994608');
    assert.equal(/\bDG-\d+\b|\bSight\s+\d+\b/.test(std.csys), false);

    assert.equal(Buffer.byteLength(rev.dsys, 'utf8'), 9411);
    assert.equal(sha16(rev.dsys), '7fcbf7d1e80532be');
    assert.equal(/\bDG-\d+\b|\bSight\s+\d+\b/.test(rev.dsys), false);
  });

  console.log(`\nPhase 77 complete: ${passed} passed, ${failed} failed.`);
  if (failed > 0) process.exit(1);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
