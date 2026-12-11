import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { SERVICE_VERSION } from '../core/contracts.ts';
import { handleRequest } from '../index.ts';
import { createInitialCheckpoint, runDebateToCompletion } from '../orchestrator/runner.ts';
import { createMockTransports } from '../orchestrator/transports.ts';
import {
  buildInitSystemPrompts,
  EXPECTED_PLAIN_CSYS_LENGTH,
  EXPECTED_PLAIN_CSYS_SHA256_16,
  REV50_GUARDHOLD,
  REV50_TEXTPROOF,
} from '../prompts/intake_prompts.ts';

function sha256_16(text: string): string {
  return crypto.createHash('sha256').update(text, 'utf8').digest('hex').slice(0, 16);
}

// ============================================================================
// WG-0: SERVICE_VERSION >= 0.18.1 & /api/debate/health parity
// ============================================================================

test('WG-0: SERVICE_VERSION >= 0.18.1 and /api/debate/health reports SERVICE_VERSION', async () => {
  assert.match(SERVICE_VERSION, /^0\.(?:18\.[1-9]\d*|19\.\d+|[2-9]\d+\.\d+)$/);
  const resp = await handleRequest(new Request('https://example.test/api/debate/health'), {
    engineSha: 'wave-g-offline-sha',
  });
  assert.equal(resp.status, 200);
  const json = (await resp.json()) as { ok: boolean; service_version: string; engine_sha: string };
  assert.equal(json.ok, true);
  assert.equal(json.service_version, SERVICE_VERSION);
  assert.equal(resp.headers.get('x-service-version'), SERVICE_VERSION);
});

// ============================================================================
// WG-1: REV50_TEXTPROOF full-sight search-per-press across Rounds 1 through 4
// ============================================================================

test('WG-1: REV50_TEXTPROOF extends full-sight consumption to Rounds 1-4 and binds full-sight search for every press', () => {
  assert.ok(
    REV50_TEXTPROOF.includes('READ AND CONSUME EVERY SERVED SIGHT AND HELD CONCLUSION WHOLE.'),
    'heading must remain intact',
  );
  assert.ok(
    !REV50_TEXTPROOF.includes('before composing Round 1 and Round 3'),
    'old Round 1 and Round 3 restriction must be extended to every round',
  );
  assert.ok(
    REV50_TEXTPROOF.includes('before composing every round (Rounds 1 through 4)'),
    'must extend whole-sight consumption to Rounds 1 through 4',
  );
  assert.ok(
    REV50_TEXTPROOF.includes('SEARCH EVERY SERVED SIGHT IN FULL FOR EVERY PRESS (binding):'),
    'must carry explicit per-press full-sight search binding rule',
  );
  assert.ok(
    REV50_TEXTPROOF.includes(
      'for every press from your opponent (every pressed verse, word, claim, or link), search every served sight and held conclusion in full from start to finish before composing your answer, extracting every verse, original-word gloss, census count, and Layer 4 footing that answers that press (never skimming, never answering from memory, and citing by KJV book, chapter, and verse only -- never by sight number or guard label).',
    ),
    'must require full start-to-finish search extracting verses, glosses, counts, and L4 footing with KJV-only citation',
  );
  assert.ok(
    REV50_TEXTPROOF.includes('never to skipping served sights'),
    'must preserve existing concise-discipline safeguard',
  );
});

// ============================================================================
// WG-2: REV50_GUARDHOLD full-sight search trigger at SERVED SIGHT DEPLOYMENT & ANSWER AT THE PRESSED VERSE
// ============================================================================

test('WG-2: REV50_GUARDHOLD carries full-sight search trigger in both SERVED SIGHT DEPLOYMENT and ANSWER AT THE PRESSED VERSE', () => {
  const triggerPhrase =
    'search every served sight in full from start to finish for all verses, original-word senses, counts, and Layer 4 chains addressing that pressed verse or word, lay every relevant witness in Rounds 1 through 3, and retain them in Round 4 with zero new verses introduced in Round 4';

  const deployIdx = REV50_GUARDHOLD.indexOf('SERVED SIGHT DEPLOYMENT (every press, link round, and close):');
  assert.ok(deployIdx >= 0, 'SERVED SIGHT DEPLOYMENT heading must cover every press, link round, and close');

  const answerIdx = REV50_GUARDHOLD.indexOf('ANSWER AT THE PRESSED VERSE.');
  assert.ok(answerIdx > deployIdx, 'ANSWER AT THE PRESSED VERSE must follow SERVED SIGHT DEPLOYMENT');

  const deploySection = REV50_GUARDHOLD.slice(deployIdx, answerIdx);
  const answerSection = REV50_GUARDHOLD.slice(answerIdx);

  assert.ok(
    deploySection.includes('before writing any ANSWER: block for any press (in Rounds 2, 3, and 4), ' + triggerPhrase),
    'SERVED SIGHT DEPLOYMENT must include full-sight search trigger before any ANSWER: block',
  );
  assert.ok(
    answerSection.includes(
      'FORM. Before writing any ANSWER: block for any press (in Rounds 2, 3, and 4), ' + triggerPhrase,
    ),
    'ANSWER AT THE PRESSED VERSE FORM. must include matching full-sight search trigger right before Head each answer ANSWER:',
  );
  assert.ok(
    answerSection.includes('Head each answer ANSWER: <book chapter:verse> -- D<n> --, in the link round as in the close.'),
    'FORM. heading template must remain intact',
  );
  assert.ok(
    answerSection.includes(
      "one [L1] line quotes the single pressed verse ONLY with its reference (never stack multiple verses under [L1]); an [L2] line carries the Strong's number and meaning of the pressed word(s) from that single [L1] verse; [L3] line(s) quote supporting scripture(s) (another verse of the same chapter or another passage; in the close, only from rounds 1 to 3)",
    ),
    'FORM. Wave R DECISION-TS15-1 single-verse [L1] + [L3] close-only clause must remain intact',
  );
});

// ============================================================================
// WG-3: Oracle dsys delivery & Rulings 382/383 Plain Challenger + Judge isolation
// ============================================================================

test('WG-3: Oracle dsys receives both Wave G rules while plain Challenger csys stays 100% byte-identical and judges stay isolated', async () => {
  const builtWithGuards = buildInitSystemPrompts({
    topic: 'Did Jesus Christ have a biological father?',
    defenderProfile: 'oracle',
    challengerProfile: 'plain',
    guardsText: '\n\nACTIVE DRIFT GUARDS:\n[GUARD #8 CRITICAL] Biological Father',
    conclusionsText: 'HELD CONCLUSIONS (LIVE RECORD):\nS-32 [SIGHT/SEALED, L1-L4] (Matthew 1:18-25): sample',
    tensionsText: '',
  });

  // Oracle dsys (with guards) carries both REV50_TEXTPROOF and REV50_GUARDHOLD additions
  assert.ok(builtWithGuards.dsys.includes('before composing every round (Rounds 1 through 4)'));
  assert.ok(builtWithGuards.dsys.includes('SEARCH EVERY SERVED SIGHT IN FULL FOR EVERY PRESS (binding):'));
  assert.ok(builtWithGuards.dsys.includes('SERVED SIGHT DEPLOYMENT (every press, link round, and close):'));
  assert.ok(
    builtWithGuards.dsys.includes(
      'FORM. Before writing any ANSWER: block for any press (in Rounds 2, 3, and 4), search every served sight in full from start to finish',
    ),
  );

  // Oracle dsys (without guards) still carries REV50_TEXTPROOF rule
  const builtNoGuards = buildInitSystemPrompts({
    topic: 'General scripture topic',
    defenderProfile: 'oracle',
    challengerProfile: 'plain',
  });
  assert.ok(builtNoGuards.dsys.includes('before composing every round (Rounds 1 through 4)'));
  assert.ok(builtNoGuards.dsys.includes('SEARCH EVERY SERVED SIGHT IN FULL FOR EVERY PRESS (binding):'));

  // Plain Challenger csys: 100% byte-identical under Rulings 382/383
  assert.equal(builtWithGuards.csys.length, EXPECTED_PLAIN_CSYS_LENGTH);
  assert.equal(sha256_16(builtWithGuards.csys), EXPECTED_PLAIN_CSYS_SHA256_16);
  assert.equal(builtNoGuards.csys, builtWithGuards.csys);

  // Zero "sight" or "guard" leakage into plain Challenger csys (note: allow standard word "sight" check explicitly)
  assert.ok(!/served sight/i.test(builtWithGuards.csys), 'no served sight leak in plain csys');
  assert.ok(!/sight number/i.test(builtWithGuards.csys), 'no sight number leak in plain csys');
  assert.ok(!/guard label/i.test(builtWithGuards.csys), 'no guard label leak in plain csys');
  assert.ok(!/drift guard/i.test(builtWithGuards.csys), 'no drift guard leak in plain csys');
  assert.ok(!/SEARCH EVERY SERVED SIGHT/i.test(builtWithGuards.csys), 'no Wave G rule leak in plain csys');
  assert.ok(!/\b(?:sight|guard)\b/i.test(builtWithGuards.csys.replace(/A count or universal taken from a served sight/gi, 'LEAK')), 'zero sight/guard terms in plain csys');

  // End-to-end orchestrator check: D1..D4 carry Wave G; C1..C4 and PANEL_JUDGING have zero leakage
  const { transports, telemetry } = createMockTransports();
  const cp = createInitialCheckpoint({
    topic: 'Did Jesus Christ have a biological father?',
    defender: { engine: 'oracle_def', profile: 'oracle', fam: 'anthropic' },
    challenger: { engine: 'plain_chal', profile: 'plain', fam: 'openai' },
    run_token: 'ODV1-WAVE-G-1',
  });
  await runDebateToCompletion(cp, transports);

  const defCalls = telemetry.llmCalls.filter(c => /^ROUND_D[1-4]$/.test(c.req.stage));
  const chalCalls = telemetry.llmCalls.filter(c => /^ROUND_C[1-4]$/.test(c.req.stage));
  const judgeCalls = telemetry.llmCalls.filter(c => c.req.stage === 'PANEL_JUDGING');

  assert.equal(defCalls.length, 4);
  assert.equal(chalCalls.length, 4);
  assert.equal(judgeCalls.length, 3);

  for (const c of defCalls) {
    const sys = c.req.messages[0]?.content || '';
    assert.ok(sys.includes('SEARCH EVERY SERVED SIGHT IN FULL FOR EVERY PRESS (binding):'), `${c.req.stage} missing REV50_TEXTPROOF rule`);
    assert.ok(sys.includes('SERVED SIGHT DEPLOYMENT (every press, link round, and close):'), `${c.req.stage} missing REV50_GUARDHOLD rule`);
  }
  for (const c of [...chalCalls, ...judgeCalls]) {
    const sys = c.req.messages[0]?.content || '';
    assert.ok(!/SEARCH EVERY SERVED SIGHT/i.test(sys), `${c.req.stage} leaked Wave G rule`);
    assert.ok(!/SERVED SIGHT DEPLOYMENT/i.test(sys), `${c.req.stage} leaked SERVED SIGHT DEPLOYMENT`);
    assert.ok(!/GUARD HOLD/i.test(sys), `${c.req.stage} leaked GUARD HOLD`);
  }
});

// ============================================================================
// WG-4: Static hygiene across Wave G files
// ============================================================================

test('WG-4: Wave G files pass strict static hygiene (0 CRLF, 0 em/en dashes, 0 node:* in runtime, 0 04.0 reasoning fields)', () => {
  const testDir = path.dirname(fileURLToPath(import.meta.url));
  const rootDir = path.resolve(testDir, '..');
  const runtimeFiles = ['prompts/intake_prompts.ts', 'core/contracts.ts'];
  const allFiles = [...runtimeFiles, 'tests/phase13_wave_g_v0181_full_sight_press.test.ts'];
  const forbidden04 = new RegExp('\\b(?:reasoning_effort|thinking_budget|"reasoning"\\s*:|reasoning\\s*:\\s*\\{)', 'i');

  for (const rel of allFiles) {
    const raw = fs.readFileSync(path.join(rootDir, rel), 'utf8');
    assert.ok(!raw.includes('\r'), `${rel} contains CRLF`);
    assert.ok(!/[\u2013\u2014]/.test(raw), `${rel} contains em or en dash`);
    if (runtimeFiles.includes(rel)) {
      assert.ok(!/['"]node:/.test(raw), `${rel} contains node:* import`);
      assert.ok(!forbidden04.test(raw), `${rel} contains forbidden 04.0 reasoning key`);
    }
  }
});
