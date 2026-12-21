/**
 * Phase 76: Wave BJ Hotfix 10 (`debate-engine-ts v0.73.10`, `BUG-TS70-1` / `WALL-16210(a)`) Verification Suite.
 *
 * Verifies the code-only offline link-head parser fix in `core/verdict_ledger.ts`:
 * - T1 (Run 70 `inputs/ts70/checkpoint.json`): `DR3` mixed/duplicate `[premise m]` headers
 *   (`LINK 1 [premise 1]`, `LINK 3 [premise 2]`, `LINK 3 [premise 3]`, `LINK 6 [premise 4]`,
 *   `LINK 4 [premise 5]`, `LINK 5 [premise 6]`) parse into all `6/6` Challenger links `C1..C6`
 *   with `0` `skipped_unlinked`, `6/6` properly paired Challenger collisions `P7..P12`, exact
 *   per-premise substantive claims, and `6/6` Defender links/collisions untouched.
 * - T2 (Run 49 `inputs/ts49/r3_fixture.json`): `DR3` duplicate `LINK 2 (block a, the seed)` +
 *   `LINK 2 (block b, the knowing and the order)` without `[premise m]` keeps BOTH blocks merged
 *   onto `C2` (`5/5` Challenger links `C1..C5`, `0` dropped blocks, both `[L4]` claims preserved).
 * - T3 (Runs 67 & 69 + Adversarial Edge Cases): parenthesized `(premise m)` regression checks on
 *   Runs 67 and 69, multi-annotation `(the seed) [premise 2]`, Defender `CR3` fallback keying on
 *   `LINK n` (merging duplicate `LINK 1 [premise 1/2]` onto `D1` without colliding with `D2`), and
 *   `## ANSWERS TO THE PRESSES` section boundary.
 * - T4 (Scope Lock & Ruling 77): `SERVICE_VERSION === '0.73.10'`, `prompts/intake_prompts.ts`
 *   0-byte unchanged (`md5 b3b8d2e4cf721006b61af288b5228a3f`), `REV50_GUARDHOLD` & Plain `csys`/`dsys` locked.
 */

import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { SERVICE_VERSION } from '../core/contracts.ts';
import { extractCanonicalChecklist } from '../core/verdict_ledger.ts';
import { buildInitSystemPrompts, REV50_GUARDHOLD } from '../prompts/intake_prompts.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '../../../..');

function sha16(s: string): string {
  return crypto.createHash('sha256').update(s, 'utf8').digest('hex').slice(0, 16);
}

function md5File(rel: string): string {
  return crypto.createHash('md5').update(fs.readFileSync(path.join(REPO_ROOT, rel))).digest('hex');
}

function loadCheckpointRounds(rel: string): Record<string, string> {
  const raw = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, rel), 'utf8'));
  const row = Array.isArray(raw) ? raw[0] : raw;
  const cp = row.checkpoint ?? row;
  return (cp.rounds || {}) as Record<string, string>;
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
  console.log('=== Phase 76: Wave BJ Hotfix 10 (v0.73.10, BUG-TS70-1 Link-Head Parser) Verification Suite ===\n');

  // -------------------------------------------------------------------------
  // T1: Run 70 (`inputs/ts70/checkpoint.json`) Mixed/Duplicate `[premise m]` DR3 Heads
  // -------------------------------------------------------------------------
  await test('T1 (Run 70 DR3): mixed/duplicate [premise 1..6] heads produce C1..C6, 0 skipped_unlinked, and 6/6 accurately paired Challenger collisions', () => {
    const rounds = loadCheckpointRounds('inputs/ts70/checkpoint.json');
    const cl = extractCanonicalChecklist(rounds);

    // Defender side untouched: D1..D6 + 6 Defender collisions
    assert.deepEqual(
      cl.defender_links.map(l => l.id),
      ['D1', 'D2', 'D3', 'D4', 'D5', 'D6'],
      'Defender links must remain D1..D6',
    );
    const defCols = cl.collisions.filter(c => c.target_side === 'DEFENDER');
    assert.equal(defCols.length, 6, 'Defender must retain 6 intact collisions');

    // Challenger side repaired: C1..C6 (C2 no longer dropped!), 0 skipped_unlinked, 6 Challenger collisions
    assert.deepEqual(
      cl.challenger_links.map(l => l.id),
      ['C1', 'C2', 'C3', 'C4', 'C5', 'C6'],
      `Expected C1..C6; got ${cl.challenger_links.map(l => l.id).join(', ')}`,
    );
    assert.deepEqual(cl.skipped_unlinked || [], [], `Expected 0 skipped_unlinked; got ${JSON.stringify(cl.skipped_unlinked)}`);

    const byId = Object.fromEntries(cl.challenger_links.map(l => [l.id, l.claim]));
    assert.ok(/2 Samuel 7:12|seed rows/i.test(byId.C1), `C1 must hold premise 1 (LINK 1) claim; got: ${byId.C1}`);
    assert.ok(/Luke 1:31|Luke 1:34/i.test(byId.C2), `C2 must hold premise 2 (first LINK 3) claim; got: ${byId.C2}`);
    assert.ok(/Four steps|Matthew 1:19|Christos/i.test(byId.C3), `C3 must hold premise 3 (second LINK 3) claim; got: ${byId.C3}`);
    assert.ok(/60 rows|conceive/i.test(byId.C4), `C4 must hold premise 4 (LINK 6) claim; got: ${byId.C4}`);
    assert.ok(/four registers|Luke 2:48/i.test(byId.C5), `C5 must hold premise 5 (LINK 4) claim; got: ${byId.C5}`);
    assert.ok(/Wherefore|Hebrews 2:14/i.test(byId.C6), `C6 must hold premise 6 (LINK 5) claim; got: ${byId.C6}`);

    // All 6 Challenger collisions paired 1-to-1 with CR3 premises 1..6 -> C1..C6
    const chalCols = cl.collisions.filter(c => c.target_side === 'CHALLENGER');
    assert.equal(chalCols.length, 6, `Expected 6 Challenger collisions; got ${chalCols.length}`);
    for (let k = 1; k <= 6; k++) {
      const col = chalCols.find(c => c.premise === k);
      assert.ok(col, `Missing Challenger collision for CR3 premise ${k}`);
      assert.equal(col.chal_link, `C${k}`, `CR3 premise ${k} must target C${k}, got ${col.chal_link}`);
    }
    // Verify zero UNLINKED_C pressed verses remain
    const unlinkedC = cl.pressed_verses.filter(v => v.target_link === 'UNLINKED_C');
    assert.equal(unlinkedC.length, 0, `Expected 0 UNLINKED_C pressed verses; got ${unlinkedC.length}`);
  });

  // -------------------------------------------------------------------------
  // T2: Run 49 (`inputs/ts49/r3_fixture.json`) Duplicate `LINK 2 (block a / block b)`
  // -------------------------------------------------------------------------
  await test('T2 (Run 49 DR3): duplicate LINK 2 (block a, the seed) + LINK 2 (block b, the knowing and the order) keeps BOTH blocks merged on C2 with 0 dropped blocks', () => {
    assert.equal(
      md5File('inputs/ts49/r3_fixture.json'),
      '839d0a24029b7c716281aa1102093f5b',
      'Run 49 fixture MD5 must match committed inputs/ts49/r3_fixture.json',
    );
    const fix49 = JSON.parse(
      fs.readFileSync(path.join(REPO_ROOT, 'inputs/ts49/r3_fixture.json'), 'utf8'),
    ) as { run_token: string; engine_r3: string; challenger_r3: string };
    assert.equal(fix49.run_token, 'ODV1-mxs6q64i-h4c8aevm');

    const cl = extractCanonicalChecklist({
      CR1: '',
      DR1: '',
      CR2: '',
      DR2: '',
      CR3: fix49.engine_r3,
      DR3: fix49.challenger_r3,
      CR4: '',
      DR4: '',
    });

    assert.deepEqual(
      cl.challenger_links.map(l => l.id),
      ['C1', 'C2', 'C3', 'C4', 'C5'],
      `Expected C1..C5 on Run 49 DR3; got ${cl.challenger_links.map(l => l.id).join(', ')}`,
    );
    const c2 = cl.challenger_links.find(l => l.id === 'C2');
    assert.ok(c2, 'C2 must exist on Run 49');
    assert.ok(
      /seed rows require seed out of a man's body/i.test(c2.claim),
      `C2 must preserve block a [L4] claim; got: ${c2.claim}`,
    );
    assert.ok(
      /stated means of begetting is a husband knowing his wife/i.test(c2.claim),
      `C2 must preserve block b [L4] claim (zero drop); got: ${c2.claim}`,
    );
    const chalSkipped = (cl.skipped_unlinked || []).filter(s => s.includes('CR3 premise'));
    assert.deepEqual(chalSkipped, [], `Expected 0 Challenger skipped_unlinked on Run 49; got ${JSON.stringify(chalSkipped)}`);

    const chalCols = cl.collisions.filter(c => c.target_side === 'CHALLENGER');
    assert.equal(chalCols.length, 5, `Expected 5 Challenger collisions for Run 49 CR3 premises 1..5; got ${chalCols.length}`);
    for (let k = 1; k <= 5; k++) {
      const col = chalCols.find(c => c.premise === k);
      assert.ok(col && col.chal_link === `C${k}`, `Run 49 CR3 premise ${k} must target C${k}`);
    }
  });

  // -------------------------------------------------------------------------
  // T3: Runs 67 & 69 Regression + Multi-Annotation, Defender CR3 Fallback, & Boundary Edges
  // -------------------------------------------------------------------------
  await test('T3 (Regressions & Edges): Runs 67 & 69 intact; multi-annotation (the seed) [premise 2], Defender CR3 duplicate LINK 1 merge, and ANSWERS TO THE PRESSES boundary clean', () => {
    // Run 67 regression: parenthesized `(premise k)` heads -> C1..C6, 0 skipped
    const cl67 = extractCanonicalChecklist(loadCheckpointRounds('inputs/ts67/checkpoint.json'));
    assert.deepEqual(cl67.challenger_links.map(l => l.id), ['C1', 'C2', 'C3', 'C4', 'C5', 'C6']);
    assert.deepEqual(cl67.skipped_unlinked || [], []);
    assert.equal(cl67.collisions.filter(c => c.target_side === 'CHALLENGER').length, 6);

    // Run 69 regression: parenthesized `(premise k)` heads -> C1..C6, 6 Challenger collisions
    const cl69 = extractCanonicalChecklist(loadCheckpointRounds('inputs/ts69/checkpoint.json'));
    assert.deepEqual(cl69.challenger_links.map(l => l.id), ['C1', 'C2', 'C3', 'C4', 'C5', 'C6']);
    assert.equal(cl69.collisions.filter(c => c.target_side === 'CHALLENGER').length, 6);
    assert.deepEqual(
      (cl69.skipped_unlinked || []).filter(s => s.includes('CR3 premise')),
      [],
      'Run 69 must have 0 Challenger skipped_unlinked',
    );

    // Synthetic edge cases:
    // 1. Multi-annotation `## LINK 3 (the seed) [premise 2]: SUPPORTED` -> C2
    // 2. Duplicate same-key `[premise 2]` -> both claims preserved on C2
    // 3. `## ANSWERS TO THE PRESSES` after last LINK block -> does NOT bleed into C2 claim
    // 4. Defender CR3 fallback (CR1 empty): `LINK 1 [premise 1]` + `LINK 1 [premise 2]` merge on D1, D2 untouched
    const synth = extractCanonicalChecklist({
      CR1: '',
      DR1: '',
      CR2: '',
      DR2: '',
      CR3: [
        '## LINK 1 [premise 1]: SUPPORTED',
        '[L4] Defender link one limb A.',
        '## LINK 1 [premise 2]: SUPPORTED',
        '[L4] Defender link one limb B.',
        '## LINK 2: SUPPORTED',
        '[L4] Defender link two intact.',
      ].join('\n'),
      DR3: [
        '## LINK 3 (the seed) [premise 2]: SUPPORTED',
        '**[L4]** First part of premise 2.',
        '## LINK 4 [premise 2]: SUPPORTED',
        '[L4] Second part of premise 2.',
        '## LINK 1 [premise 1]: SUPPORTED',
        '## ANSWERS TO THE PRESSES',
        '[L4] Trailing press answer must NOT bleed into LINK 1.',
      ].join('\n'),
      CR4: '',
      DR4: '',
    });

    assert.deepEqual(synth.defender_links.map(l => l.id), ['D1', 'D2']);
    assert.ok(synth.defender_links[0].claim.includes('Defender link one limb A.'));
    assert.ok(synth.defender_links[0].claim.includes('Defender link one limb B.'));
    assert.equal(synth.defender_links[1].claim, 'Defender link two intact.');

    assert.deepEqual(synth.challenger_links.map(l => l.id), ['C1', 'C2']);
    assert.equal(synth.challenger_links[0].claim.includes('must NOT bleed'), false);
    assert.ok(synth.challenger_links[1].claim.includes('First part of premise 2.'));
    assert.ok(synth.challenger_links[1].claim.includes('Second part of premise 2.'));
  });

  // -------------------------------------------------------------------------
  // T4: Scope Lock & Ruling 77 (0-Byte Prompt Lock)
  // -------------------------------------------------------------------------
  await test('T4 (Scope Lock): SERVICE_VERSION is 0.73.10, prompts/intake_prompts.ts 0-byte unchanged (Ruling 77), REV50_GUARDHOLD & Plain csys/dsys locked', () => {
    assert.equal(SERVICE_VERSION, '0.73.10');
    assert.equal(
      md5File('supabase/functions/debate-engine-ts/prompts/intake_prompts.ts'),
      'b3b8d2e4cf721006b61af288b5228a3f',
      'Ruling 77: prompts/intake_prompts.ts must remain 0-byte unchanged',
    );
    assert.equal(sha16(REV50_GUARDHOLD), '3ce082e96b53f02a');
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
    assert.equal(sha16(std.csys), 'dccd71ee307d4073');
    assert.equal(Buffer.byteLength(rev.dsys, 'utf8'), 9388);
    assert.equal(sha16(rev.dsys), '7f5ad0ecb993c91f');
  });

  console.log(`\nPhase 76 complete: ${passed} passed, ${failed} failed.`);
  if (failed > 0) process.exit(1);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
