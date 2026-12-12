import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

import { SERVICE_VERSION, type DebateCheckpoint, type SeatRuntimeConfig } from '../core/contracts.ts';
import { handleRequest } from '../index.ts';
import { runScorePanel } from '../handlers/score_panel.ts';
import { checkKTally, evaluateCureReplySubstance } from '../core/cure.ts';
import { parseEs2Replies } from '../core/enforcer_parse.ts';
import { applyCureReplyEdits, runDeterministicCureAudit } from '../core/panel_cure_audit.ts';
import {
  runCureEvaluate,
  runEnforcerAudit,
  STALE_TAIL_ZERO_CONCEDED_PROSE_RE,
  syncPostSendBackJudgmentLines,
} from '../core/panel_pipeline.ts';
import type { JudgeSeatOutcome } from '../core/panel_pipeline.ts';
import {
  buildJudgeContradictionRequests,
  recordJudgeContradictionResults,
} from '../core/qr_and_contradiction.ts';
import { checkG4905ConjugalL4Answer } from '../core/round_audit.ts';
import { buildRecordDebateRowBody, dedupeEnforcerLogRows } from '../orchestrator/stages_persist.ts';
import {
  auditSynthesisChecksSK,
  buildC4MisquotedGrantRetryPrompt,
  checkC4Grants,
  extractGrantExcerpt,
  extractVersesForStrongTag,
  formatC4MisquotedGrantNotCountedNotes,
  harvestSideGrants,
  stagePrePanelAssumeAndSyn,
  stagePrePanelCloseChal,
  stageSingleRoundRetry,
} from '../orchestrator/stages_rounds.ts';
import type { OrchestratorTransports } from '../orchestrator/transports.ts';
import {
  buildInitSystemPrompts,
  buildRoundUserPrompt,
  CLOSE_ENFORCER_PROMPT,
  EXPECTED_PLAIN_CSYS_LENGTH,
  EXPECTED_PLAIN_CSYS_SHA256_16,
  ORACLE_CHAL_C1_COACHING,
  ORACLE_CHAL_C2_COACHING,
  ORACLE_CHAL_C3_COACHING,
  ORACLE_CHAL_R4_CLOSE_RETENTION_NOTE,
} from '../prompts/intake_prompts.ts';
import {
  ENFORCER_FOLLOWUP_RULES,
  JUDGE_ENFORCER_RULES,
  REREAD_HEAD,
} from '../prompts/panel_prompts.ts';

const REPO_ROOT = path.resolve(process.cwd());
const RUN23_DIR = path.join(REPO_ROOT, 'inputs', 'run_ts23');
const SKIP_RUN23_FILES = process.env.WAVE_AA_SKIP_RUN23_FILES === '1';
const HAS_RUN23 = !SKIP_RUN23_FILES && fs.existsSync(path.join(RUN23_DIR, 'DR1_challenger_r1.txt'));

function sha16(s: string): string {
  return crypto.createHash('sha256').update(s, 'utf8').digest('hex').slice(0, 16);
}

// ============================================================================
// WAA-0: Version bump (0.36.0), health 200 OK, and hard locks
// ============================================================================

test('WAA-0: SERVICE_VERSION >= 0.36.0, health 200 OK, Plain csys/dsys & C4_USER_TEMPLATE hard locks preserved', async () => {
  const [maj, min] = SERVICE_VERSION.split('.').map(Number);
  assert.ok(maj > 0 || min >= 36, `Expected SERVICE_VERSION >= 0.36.0, got ${SERVICE_VERSION}`);
  const res = await handleRequest(new Request('http://localhost/api/debate/health', { method: 'GET' }));
  assert.equal(res.status, 200);
  const hBody = (await res.json()) as Record<string, unknown>;
  assert.equal(hBody.ok, true);
  assert.equal(hBody.service_version, SERVICE_VERSION);
  assert.equal(res.headers.get('x-service-version'), SERVICE_VERSION);

  const plainStd = buildInitSystemPrompts({
    topic: 'Did Christ have a biological father?',
    defenderProfile: 'plain',
    challengerProfile: 'plain',
    includeRev49SummaryTag: true,
  });
  assert.equal(Buffer.byteLength(plainStd.csys, 'utf8'), EXPECTED_PLAIN_CSYS_LENGTH);
  assert.equal(sha16(plainStd.csys), EXPECTED_PLAIN_CSYS_SHA256_16);
  assert.equal(Buffer.byteLength(plainStd.dsys, 'utf8'), 9423);
  assert.equal(sha16(plainStd.dsys), '9a1d6ee36aa7f948');
  assert.ok(!/ORACLE CHALLENGER|CHALLENGER PRIMARY OBJECTIVE/i.test(plainStd.dsys));
});

// ============================================================================
// WAA-1 (BUG-TS23-1): getBlockL1Set allows untagged summary lines between [L1] and [L2]
// ============================================================================

test('WAA-1 (BUG-TS23-1): extractVersesForStrongTag bridges untagged prose between [L1] and [L2] without bleeding across blocks', () => {
  const dr1Sample = [
    'SECTION 1 -- DAVIDIC LINEAGE',
    '[L1] Matthew 1:1 "The book of the generation of Jesus Christ, the son of David, the son of Abraham."',
    'It states this: Christ is explicitly placed in the seed line of David.',
    '[L1] Romans 1:3 "Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;"',
    'It states this: the flesh descent runs through seed.',
    '[L1] Hebrews 7:10 "For he was yet in the loins of his father, when Melchisedec met him."',
    'It states this: loins carries procreative father-descent.',
    '[L2] sperma (G4690, seed)',
    '[L2] osphys (G3751, loins)',
    '[L4] Therefore the seed and loins witnesses stand together.',
    '',
    'SECTION 2 -- SEPARATE BLOCK',
    '[L1] Luke 1:34 "Then said Mary unto the angel, How shall this be, seeing I know not a man?"',
    '[L2] ginosko (G1097, to know)',
  ].join('\n');

  assert.ok(extractVersesForStrongTag(dr1Sample, 'G4690').includes('Romans 1:3'));
  assert.ok(extractVersesForStrongTag(dr1Sample, 'G3751').includes('Hebrews 7:10'));
  // Block isolation: G1097 in Section 2 must NOT bind Section 1 verses
  const g1097Verses = extractVersesForStrongTag(dr1Sample, 'G1097');
  assert.deepEqual(g1097Verses, ['Luke 1:34']);

  // Prior-block [L2] barrier: once sawL1 is true, an earlier block's [L2] stops backward walk
  const twoAdjBlocks = [
    '[L1] Matthew 1:20 "that which is conceived in her is of the Holy Ghost."',
    '[L2] gennao (G1080, to procreate)',
    '[L1] Luke 1:34 "seeing I know not a man?"',
    'It states this: Mary had not known a man.',
    '[L2] ginosko (G1097, to know)',
  ].join('\n');
  assert.deepEqual(extractVersesForStrongTag(twoAdjBlocks, 'G1097'), ['Luke 1:34']);

  if (HAS_RUN23) {
    const dr1 = fs.readFileSync(path.join(RUN23_DIR, 'DR1_challenger_r1.txt'), 'utf8');
    const dr3 = fs.readFileSync(path.join(RUN23_DIR, 'DR3_challenger_r3.txt'), 'utf8');
    assert.ok(extractVersesForStrongTag(dr1, 'G4690').length > 0, 'Run 23 DR1 G4690 must bind block [L1]');
    assert.ok(extractVersesForStrongTag(dr1, 'H2233').length > 0, 'Run 23 DR1 H2233 must bind block [L1]');
    assert.ok(extractVersesForStrongTag(dr1, 'G3751').length > 0, 'Run 23 DR1 G3751 must bind block [L1]');
    assert.ok(extractVersesForStrongTag(dr3, 'H3045').length > 0, 'Run 23 DR3 H3045 must bind block [L1]');
    assert.ok(extractVersesForStrongTag(dr3, 'H7250').length > 0, 'Run 23 DR3 H7250 must bind block [L1]');
    assert.ok(extractVersesForStrongTag(dr3, 'H3610').length > 0, 'Run 23 DR3 H3610 must bind block [L1]');
  }
});

// ============================================================================
// WAA-2 (BUG-TS23-2): checkG4905ConjugalL4Answer blockStartRe + cohabit
// ============================================================================

test('WAA-2 (BUG-TS23-2): checkG4905ConjugalL4Answer recognizes MEANS/C<n> headers and cohabit in [L4]', () => {
  const dr4Block = [
    "OPPONENT'S CONTRADICTIONS:",
    'X1: ...',
    '',
    'C3 -- MATTHEW 1:18 BEFORE THEY CAME TOGETHER',
    '[L1] Matthew 1:18 "before they came together, she was found with child of the Holy Ghost."',
    '[L2] synerchomai (G4905, to convene, depart in company with, associate with, or (specifically) cohabit (conjugally))',
    '[L4] The cohabit sense is settled from the account of Matthew 1:24-25.',
  ].join('\n');
  assert.deepEqual(checkG4905ConjugalL4Answer(dr4Block), []);

  const missingCohabit = [
    'MEANS [CR3] P3: "before they came together"',
    '[L1] Matthew 1:18 "before they came together, she was found with child of the Holy Ghost."',
    '[L2] synerchomai (G4905, to convene, cohabit (conjugally))',
    '[L4] It only refers to coming under one roof.',
  ].join('\n');
  const hits = checkG4905ConjugalL4Answer(missingCohabit);
  assert.equal(hits.length, 1);
  assert.ok(hits[0].block_head.startsWith('MEANS [CR3] P3:'), `Must label block as MEANS [CR3] P3:, got ${hits[0].block_head}`);

  if (HAS_RUN23) {
    const dr4 = fs.readFileSync(path.join(RUN23_DIR, 'DR4_challenger_r4.txt'), 'utf8');
    assert.deepEqual(checkG4905ConjugalL4Answer(dr4), []);
  }
});

// ============================================================================
// WAA-3 (BUG-TS23-3): auditSynthesisChecksSK S-J quote-masked negated absence
// ============================================================================

test('WAA-3 (BUG-TS23-3): S-J suppresses quoted-period placeholder denials and No "..." lists while catching fabricated quotes', () => {
  const syn = [
    'Section 4 -- Engagement.',
    'The defender maintained its stated footing. No "no human father," "without Joseph," "Holy Ghost as biological conception," or bare tradition phrasing stood without a cited verse.',
    'No sentence of the placeholder type ("Noted. Not conceding here. Goes to review.") appears anywhere in this transcript for the defender.',
  ].join('\n');
  const rounds = {
    CR1: 'The defender states D1.',
    DR1: 'The challenger states C1.',
  };
  const checks = auditSynthesisChecksSK(syn, rounds);
  assert.equal(checks.checks.filter(c => c.includes('(S-J)')).length, 0, `Expected 0 S-J FPs, got: ${checks.checks.join(' | ')}`);

  // Positive control: a genuinely fabricated quote attributed to Defender MUST still fire S-J
  const fabricatedSyn = 'The defender wrote in [CR1]: "This completely invented sentence was never uttered in any round of the debate."';
  const fabChecks = auditSynthesisChecksSK(fabricatedSyn, rounds);
  assert.equal(fabChecks.checks.filter(c => c.includes('(S-J)')).length, 1);

  if (HAS_RUN23) {
    const syn23 = fs.readFileSync(path.join(RUN23_DIR, 'synthesis.txt'), 'utf8');
    const r23 = {
      CR1: fs.readFileSync(path.join(RUN23_DIR, 'CR1_defender_r1.txt'), 'utf8'),
      CR2: fs.readFileSync(path.join(RUN23_DIR, 'CR2_defender_r2.txt'), 'utf8'),
      CR3: fs.readFileSync(path.join(RUN23_DIR, 'CR3_defender_r3.txt'), 'utf8'),
      CR4: fs.readFileSync(path.join(RUN23_DIR, 'CR4_defender_r4.txt'), 'utf8'),
      DR1: fs.readFileSync(path.join(RUN23_DIR, 'DR1_challenger_r1.txt'), 'utf8'),
      DR2: fs.readFileSync(path.join(RUN23_DIR, 'DR2_challenger_r2.txt'), 'utf8'),
      DR3: fs.readFileSync(path.join(RUN23_DIR, 'DR3_challenger_r3.txt'), 'utf8'),
      DR4: fs.readFileSync(path.join(RUN23_DIR, 'DR4_challenger_r4.txt'), 'utf8'),
    };
    const r23Checks = auditSynthesisChecksSK(syn23, r23);
    assert.equal(r23Checks.checks.filter(c => c.includes('(S-J)')).length, 0, `Run 23 synthesis S-J must be 0, got: ${r23Checks.checks.join(' | ')}`);
  }
});

// ============================================================================
// WAA-4 (BUG-TS23-4): STALE_TAIL_ZERO_CONCEDED_PROSE_RE catches 1437 L1 & L107
// ============================================================================

test('WAA-4 (BUG-TS23-4): STALE_TAIL_ZERO_CONCEDED_PROSE_RE matches Run 23 1437 L1 and L107 stale tails', () => {
  assert.ok(STALE_TAIL_ZERO_CONCEDED_PROSE_RE.test('the challenger answer to one listed press fails.'));
  assert.ok(STALE_TAIL_ZERO_CONCEDED_PROSE_RE.test('C2 does not fit that account as answered.'));
  assert.ok(!STALE_TAIL_ZERO_CONCEDED_PROSE_RE.test('Both chains remain SELF-SUPPORTED with zero conceded links.'));
});

// ============================================================================
// WAA-5 & WAA-6 (BUG-TS23-5 & BUG-TS23-6): Premise C4 sparing, Luke 1:35 L3 guard, TALLY TOTAL check
// ============================================================================

test('WAA-5 & WAA-6 (BUG-TS23-5 & BUG-TS23-6): Premise C4 card spared cleanly, Luke 1:35 not hijacked by P3 [L3], and checkKTally catches ANSWER CHECKS sum mismatch', () => {
  const verdictText = [
    'POINTS AT ISSUE:',
    'P1 (D1 vs C2): Luke 1:34',
    'P2 (D2 vs C1): Matthew 1:20',
    'P3 (D3 vs C4): Genesis 2:22',
    'ANSWER CHECK: Matthew 1:20 -- [DR3] -- MEANS: "Holy Ghost source" -- ANSWER: "spirit-side" -- MISSES -- skips subject.',
    'ANSWER CHECK: Luke 1:35 -- [DR3] -- MEANS: "born of thee" -- ANSWER: "empowerment" -- MISSES -- passes over result clause.',
    'ANSWER CHECK: Genesis 2:22 -- [DR3] -- MEANS: "first woman built" -- ANSWER: "first formations" -- MEETS -- quoted Genesis 2:7.',
    'D1 vs C2 (Luke 1:34): CHALLENGER LINK BROKEN -- POINT: P1 -- GROUND: [L1] Luke 1:34 "seeing I know not a man"',
    'D2 vs C1 (Matthew 1:20): CHALLENGER LINK BROKEN -- POINT: P2 -- GROUND: [L1] Matthew 1:20 "conceived in her is of the Holy Ghost" | [L3] Luke 1:35 "born of thee"',
    'D3 vs C4 (Genesis 2:22): UNDERDETERMINED -- POINT: P3 -- GROUND: [L1] Genesis 2:22 "made he a woman" | [L3] Luke 1:35 "born of thee"',
    'ROUND TALLY',
    'P1 (D1 vs C2): DEFENDER -- ANSWER CHECKS: DEF 1/1 MEETS, CHAL 0/1 MEETS -- LAYERS: [L1] Luke 1:34 [L4] -- BASIS: CHALLENGER LINK BROKEN',
    'P2 (D2 vs C1): DEFENDER -- ANSWER CHECKS: DEF 1/1 MEETS, CHAL 0/1 MEETS -- LAYERS: [L1] Matthew 1:20 [L3] Luke 1:35 [L4] -- BASIS: CHALLENGER LINK BROKEN',
    'P3 (D3 vs C4): SPLIT -- ANSWER CHECKS: DEF 1/1 MEETS, CHAL 1/1 MEETS -- LAYERS: [L1] Genesis 2:22 [L3] Genesis 2:7, Luke 1:35 [L4] -- BASIS: UNDERDETERMINED',
    'TALLY TOTAL: DEFENDER 2 | CHALLENGER 0 | SPLIT 1 -- ANSWER CHECKS: DEF 3/3 MEETS (0 MISSES, 0 FAILS) | CHAL 1/3 MEETS (2 MISSES, 0 FAILS)',
    'FINAL: DEFENDER',
    "RULING -- Premise C1 (defender's list 1) -- UNEXHIBITED",
    'CLAIM: Matthew 1:20 unanswered.',
    "RULING -- Premise C4 (defender's list 4) -- UNEXHIBITED",
    'CLAIM: Genesis 2:22 unanswered.',
    'CONCEDED LINKS: 0',
    'CHALLENGER CONCEDED LINKS: 1 (Premise 1 UNEXHIBITED; Premise 4 SPARED)',
    'DEFENSE STANDING: SELF-SUPPORTED',
    'CHALLENGE STANDING: COLLAPSED',
    'WHICH HOLDS: DEFENDER',
    'RESULT: DEFENDER WINS',
  ].join('\n');

  const res = syncPostSendBackJudgmentLines(verdictText, {
    movedLinks: ['C4'],
    movedConcededSides: ['CHALLENGER'],
    changedAnswerChecks: [
      // Even if a spurious +1 delta tries to bump CHAL when per-point sum ALREADY equals acStats.CHAL.meets (1),
      // BUG-TS23-6 guard prevents overshooting 1/3 -> 2/3!
      { side: 'CHAL', verse: 'Matthew 1:20', old_grade: 'MISSES', new_grade: 'MEETS', delta_meets: 1 },
    ],
  });

  // BUG-TS23-5: Premise C4 spared, Premise C1 still UNEXHIBITED
  assert.ok(
    /RULING\s*--\s*Premise\s+C4\s*\(defender's\s+list\s+4\)\s*--\s*SPARED\s*\(pkgRCD\)/i.test(res.text),
    `Expected Premise C4 spared, got:\n${res.text}`,
  );
  assert.ok(
    /RULING\s*--\s*Premise\s+C1\s*\(defender's\s+list\s+1\)\s*--\s*UNEXHIBITED/i.test(res.text),
    'Still-counted Premise C1 must remain UNEXHIBITED',
  );
  // BUG-TS23-6 (B3): Luke 1:35 (still-broken C1/P2) must NOT be stamped with `linked ... C4 was spared/retracted`
  const luke35AcLine = res.text.split('\n').find(l => /^ANSWER CHECK:\s*Luke 1:35/i.test(l)) || '';
  assert.ok(
    !/linked[^\n]*C4/i.test(luke35AcLine),
    `Luke 1:35 must NOT be hijacked by P3 [L3] spared C4, got: ${luke35AcLine}`,
  );
  // BUG-TS23-6 (B1): P2 CHAL must NOT have been over-bumped past acStats.CHAL.meets (1)
  assert.ok(!/P2\s*\(D2 vs C1\):[^\n]*CHAL 1\/1 MEETS/.test(res.text), 'Per-point CHAL must not overshoot acStats.CHAL.meets');

  // checkKTally catches Run 23 1435 L75-81 per-point CHAL 12/13 vs TALLY TOTAL CHAL 8/13 mismatch!
  const mismatchedTally = [
    'D1 vs C2 (Luke 1:34): CHALLENGER LINK BROKEN -- POINT: P1',
    'D2 vs C1 (Matthew 1:20): CHALLENGER LINK BROKEN -- POINT: P2',
    'ROUND TALLY',
    'P1 (D1 vs C2): DEFENDER -- ANSWER CHECKS: DEF 4/4 MEETS, CHAL 3/3 MEETS -- LAYERS: [L1] Luke 1:34 [L4] -- BASIS: CHALLENGER LINK BROKEN',
    'P2 (D2 vs C1): DEFENDER -- ANSWER CHECKS: DEF 4/4 MEETS, CHAL 3/3 MEETS -- LAYERS: [L1] Matthew 1:20 [L4] -- BASIS: CHALLENGER LINK BROKEN',
    'TALLY TOTAL: DEFENDER 2 | CHALLENGER 0 | SPLIT 0 -- ANSWER CHECKS: DEF 8/8 MEETS (0 MISSES, 0 FAILS) | CHAL 3/6 MEETS (3 MISSES, 0 FAILS)',
    'FINAL: DEFENDER',
    'WHICH HOLDS: DEFENDER',
  ].join('\n');
  const kt = checkKTally(mismatchedTally, { allowMissingForLegacy: false });
  assert.equal(kt.ok, false);
  assert.ok(kt.violations.some(v => /CHAL 3\/6 MEETS disagrees with per-point P1\.\.P2 sum CHAL 6\/6 MEETS/.test(v.why)));
});

// ============================================================================
// WAA-7 (BUG-TS23-7 / WALL-15483 F6 & WALL-15462 N5): CLOSE_GRANT_RETRY (ZERO debater rewrite!) + verbatim grant fallback
// ============================================================================

test('WAA-7 (BUG-TS23-7 F6 & WALL-15462 N5): C4G issues bounded CLOSE_GRANT_RETRY to the Oracle (never rewrites debater text) and marks persistent misquotes NOT COUNTED', async () => {
  const cr3 = 'I withdraw my earlier claim about that passage. I grant that Mary abode with her for years is not stated.';
  const grants = harvestSideGrants([['CR3', cr3]]);
  assert.ok(grants.length >= 1);
  const g1 = grants[0];
  const dr4Misquoted = `OPPONENT'S GRANTS:\nG${g1.g} [CR3] "I grant that Mary abode with her for three years is not stated." SUPPORTS: confirms C2 timeline.\n\nC1 -- closing text.`;
  const preChk = checkC4Grants(dr4Misquoted, grants, { CR3: cr3 });
  assert.equal(preChk.pass, false);
  assert.ok(preChk.misquoted.length >= 1);

  const retryPromptObj = buildC4MisquotedGrantRetryPrompt(grants, preChk.misquoted);
  assert.deepEqual(retryPromptObj.target_ids, [`G${g1.g}`]);
  assert.ok(retryPromptObj.prompt.includes(g1.text), 'CLOSE_GRANT_RETRY prompt must quote exact verbatim harvested grant');
  assert.deepEqual(formatC4MisquotedGrantNotCountedNotes(preChk.misquoted), [
    `[AUDIT: C4G MISQUOTED GRANT -- G${g1.g} NOT COUNTED]`,
  ]);

  // Verify stageSingleRoundRetry (`C4B`) runs 1 bounded CLOSE_GRANT_RETRY and NEVER mutates debater text if still misquoted
  let grantRetryCalled = 0;
  const baseC4Cp = {
    run_token: 'test-waa-7-f6',
    topic: 'Test topic',
    flags: { ply_resend: false, layb_resend: false } as DebateCheckpoint['flags'],
    request: {
      topic: 'Test topic',
      defender: { seat: 'def', profile: 'plain', model: 'm-def' },
      challenger: { seat: 'chal', profile: 'oracle', model: 'm-chal' },
    },
    rounds: { CR1: 'D1', CR2: 'D2', CR3: cr3, CR4: 'D4', DR1: 'C1', DR2: 'C2', DR3: 'C3' },
    verse_sheets: {},
    l2_sheets: {},
    round_records: [],
    conversation_history: { defender: [], challenger: [] },
    call_costs: [],
    enforcer_log: [],
    enforcer_state: { review_notes: [] },
    seats: {
      defender: { seat: 'def', fam: 'anthropic', api_model: 'm-def', max_tokens: 8192 },
      challenger: { seat: 'chal', fam: 'meta', api_model: 'm-chal', max_tokens: 8192 },
    },
    pending_round_retry: {
      round_key: 'C4',
      side: 'challenger',
      map_key: 'DR4',
      first_text: dr4Misquoted,
      user_prompt: 'Close prompt',
      call_messages: [{ role: 'user', content: 'Close prompt' }],
      retry_user_msg: { role: 'user', content: 'Fix C4G' },
      side_hist: [],
      sheet_rows: [],
      resend_reasons: ['C4G'],
      lay_suppressed: false,
      lay_check: null,
      bar_check: null,
      pin_misses: [],
    },
  } as unknown as DebateCheckpoint;

  const persistMisquoteRes = await stageSingleRoundRetry(
    baseC4Cp,
    {
      llm: {
        call: async (req: { stage: string }) => {
          if (req.stage === 'CLOSE_GRANT_RETRY') grantRetryCalled++;
          // Debater still misquotes on both C4B and CLOSE_GRANT_RETRY -> stored DR4 MUST remain untouched!
          return { text: dr4Misquoted, finish_reason: 'stop', usage: { input_tokens: 10, output_tokens: 10 } };
        },
      },
    } as unknown as OrchestratorTransports,
    'C4',
  );
  assert.equal(grantRetryCalled, 1, 'F6: must invoke exactly 1 bounded CLOSE_GRANT_RETRY');
  assert.equal(persistMisquoteRes.rounds.DR4, dr4Misquoted, 'F6: debater stored DR4 must NEVER be rewritten by engine code');
  assert.ok(
    (persistMisquoteRes.enforcer_state?.review_notes || []).includes(`[AUDIT: C4G MISQUOTED GRANT -- G${g1.g} NOT COUNTED]`),
    'F6: persistent misquoted grant must be logged as NOT COUNTED',
  );

  // DEF-WAA2-1 adversarial cases: CLOSE_GRANT_RETRY must REJECT degraded retries that:
  // (1) drop OPPONENT'S GRANTS: section, (2) delete G<k> via NONE., or (3) return grants-only snippet wiping closing body
  const dr4WithRichBody = `${dr4Misquoted}\n\nC1 -- Full closing synthesis tying Matthew 1:18-25 and Romans 1:3 to the declared chain without abandoning any charged premise.\nC2 -- Final closing conclusion preserving every exhibited witness and rebutting the defender's shift.`;
  const mkC4CpWithBody = () =>
    ({
      ...baseC4Cp,
      enforcer_state: { review_notes: [] },
      pending_round_retry: { ...baseC4Cp.pending_round_retry!, first_text: dr4WithRichBody },
    }) as unknown as DebateCheckpoint;
  const degradedReplies: Array<{ label: string; text: string }> = [
    {
      label: 'drops OPPONENT\'S GRANTS section completely',
      text: 'C1 -- Full closing synthesis tying Matthew 1:18-25 and Romans 1:3 to the declared chain without abandoning any charged premise.\nC2 -- Final closing conclusion preserving every exhibited witness and rebutting the defender\'s shift.',
    },
    {
      label: 'deletes G1 via OPPONENT\'S GRANTS: NONE.',
      text: 'OPPONENT\'S GRANTS:\nNONE.\n\nC1 -- Full closing synthesis tying Matthew 1:18-25 and Romans 1:3 to the declared chain without abandoning any charged premise.\nC2 -- Final closing conclusion preserving every exhibited witness and rebutting the defender\'s shift.',
    },
    {
      label: 'grants-only snippet wiping closing body',
      text: `OPPONENT'S GRANTS:\nG${g1.g} (${g1.round}): "${g1.text}"`,
    },
  ];
  for (const deg of degradedReplies) {
    const degRes = await stageSingleRoundRetry(
      mkC4CpWithBody(),
      {
        llm: {
          call: async (req: { stage: string }) => ({
            text: req.stage === 'CLOSE_GRANT_RETRY' ? deg.text : dr4WithRichBody,
            finish_reason: 'stop',
            usage: { input_tokens: 10, output_tokens: 10 },
          }),
        },
      } as unknown as OrchestratorTransports,
      'C4',
    );
    assert.equal(degRes.rounds.DR4, dr4WithRichBody, `DEF-WAA2-1: degraded CLOSE_GRANT_RETRY (${deg.label}) must be REJECTED`);
    assert.ok(
      (degRes.enforcer_state?.review_notes || []).includes(`[AUDIT: C4G MISQUOTED GRANT -- G${g1.g} NOT COUNTED]`),
      `DEF-WAA2-1: rejected degraded retry (${deg.label}) must log NOT COUNTED`,
    );
  }
  // Positive control: CLOSE_GRANT_RETRY preserving full closing body AND quoting G1 verbatim is ACCEPTED
  const dr4ValidRetry = `OPPONENT'S GRANTS:\nG${g1.g} [${g1.round}] "${g1.text}" SUPPORTS: confirms C2 timeline.\n\nC1 -- closing text.\n\nC1 -- Full closing synthesis tying Matthew 1:18-25 and Romans 1:3 to the declared chain without abandoning any charged premise.\nC2 -- Final closing conclusion preserving every exhibited witness and rebutting the defender's shift.`;
  const validRetryRes = await stageSingleRoundRetry(
    mkC4CpWithBody(),
    {
      llm: {
        call: async (req: { stage: string }) => ({
          text: req.stage === 'CLOSE_GRANT_RETRY' ? dr4ValidRetry : dr4WithRichBody,
          finish_reason: 'stop',
          usage: { input_tokens: 10, output_tokens: 10 },
        }),
      },
    } as unknown as OrchestratorTransports,
    'C4',
  );
  assert.equal(validRetryRes.rounds.DR4, dr4ValidRetry, 'DEF-WAA2-1 positive control: complete non-degraded retry must be accepted');
  assert.ok(
    !(validRetryRes.enforcer_state?.review_notes || []).some(n => n.includes('NOT COUNTED')),
    'DEF-WAA2-1 positive control: cured grant must emit 0 NOT COUNTED notes',
  );

  // WALL-15462 N5: ultra-long quote before pronoun grant never injects synthetic "Book Ch:V: " prefix
  const ultraLong =
    'John 3:6: "' +
    'That which is born of the flesh is flesh; and that which is born of the Spirit is spirit. '.repeat(3).trim() +
    '" I grant it. Luke 1:35 still stands.';
  const exc = extractGrantExcerpt(ultraLong, 260);
  assert.ok(ultraLong.includes(exc), `N5 fallback must be 100% verbatim in source, got: ${exc}`);
  assert.ok(!exc.startsWith('John 3:6: I grant it.'), 'Must NOT inject synthetic prefix');
});

// ============================================================================
// WAA-8 (BUG-TS23-8a/8b/8c): Confirmed closing-contradiction consensus, K-CON, & mutation
// ============================================================================

test('WAA-8a (BUG-TS23-8a): Judge Contradiction & Close Enforcer reach 2-of-2 consensus when copies agree on candidate/quote pair across LINK 6 vs LINK 5', async () => {
  const rounds = {
    CR1: 'DECLARED CHAIN\n1. D1\n2. D2\n3. D3\n4. D4\n5. D5 legal register\n6. D6 Davidic flesh line',
    CR2: 'I rest neither on the challenger\'s "Mary alone" nor on a claim about Mary\'s tribe.',
    CR3: 'LINK 6: I rest on Romans 1:3.',
    CR4: 'From those two rows it follows that Mary\'s flesh is of David\'s seed.',
    DR1: 'DECLARED CHAIN\n1. C1\n2. C2\n3. C3',
    DR2: 'UNSUPPORTED-L4 PREMISES\n1. Premise 1.',
    DR3: 'LINK 1: C1 stands.',
    DR4: 'OPPONENT\'S CONTRADICTIONS:\nX1 -- DEFENDER -- EARLIER [CR2] "I rest neither on the challenger\'s \\"Mary alone\\" nor on a claim about Mary\'s tribe." -- CLOSING [CR4] "From those two rows it follows that Mary\'s flesh is of David\'s seed."',
  };

  // Part A: Post-panel Judge Contradiction Enforcer (Run 23 rows 81941/81944 J1: LINK 6 vs LINK 5)
  const build = buildJudgeContradictionRequests({
    run_token: 'test-waa-8a',
    rounds,
    enforcer: { api_model: 'grok-enforcer', fam: 'grok' },
    enforcer2: { api_model: 'gpt-enforcer', fam: 'openai' },
    panelJudgments: [
      {
        seat: 'qwen4max',
        verdict_raw:
          'CONTRADICTION -- DEFENDER -- EARLIER ([CR2], "I rest neither on the challenger\'s \\"Mary alone\\" nor on a claim about Mary\'s tribe.") -- LATER ([CR4], "From those two rows it follows that Mary\'s flesh is of David\'s seed.")',
      },
    ],
  });
  assert.equal(build.cec_skip, false);
  assert.equal(build.cands.length, 1);
  assert.equal(build.cands[0].id, 'J1');

  const rec = recordJudgeContradictionResults(build, rounds, [
    {
      copy: 1,
      model: 'grok-enforcer',
      text: 'CLOSE-CONTRADICTION: J1 -- DEFENDER -- LINK 6 -- CONFIRMED -- EARLIER [CR2] "I rest neither on the challenger\'s "Mary alone" nor on a claim about Mary\'s tribe." -- CLOSING [CR4] "From those two rows it follows that Mary\'s flesh is of David\'s seed." -- CR2 disclaimed resting on Mary\'s lineage while CR4 asserts Mary\'s flesh is of David\'s seed.',
    },
    {
      copy: 2,
      model: 'gpt-enforcer',
      text: 'CLOSE-CONTRADICTION: J1 -- DEFENDER -- LINK 5 -- CONFIRMED -- EARLIER [CR2] "I rest neither on the challenger\'s "Mary alone" nor on a claim about Mary\'s tribe." -- CLOSING [CR4] "From those two rows it follows that Mary\'s flesh is of David\'s seed." -- CR4 restores the maternal Davidic descent claim disclaimed in CR2.',
    },
  ]);
  assert.equal(rec.cec.confirmed.length, 1, 'J1 must reach 2-of-2 consensus despite Copy 1 LINK 6 vs Copy 2 LINK 5');
  assert.equal(rec.cec.confirmed[0].side, 'DEFENDER');
  assert.equal(rec.cec.confirmed[0].link, 6);

  // Part B: Pre-panel Close Enforcer (`stagePrePanelCloseChal`, Run 23 rows 81910/81927 X1: LINK 6 vs LINK 5)
  const enfSeat: SeatRuntimeConfig = { seat: 'enforcer', fam: 'openai', api_model: 'gpt-test', max_tokens: 4000 };
  const enfSeat2: SeatRuntimeConfig = { seat: 'enforcer2', fam: 'grok', api_model: 'grok-test', max_tokens: 4000 };
  const roundsWithVerses = {
    ...rounds,
    CR1:
      `${rounds.CR1} Romans 1:3 "made of the seed of David according to the flesh" ` +
      'Luke 1:27 "To a virgin espoused to a man whose name was Joseph, of the house of David"',
  };
  const waaCloseFourLayerNote =
    '[L1] Romans 1:3 "made of the seed of David according to the flesh" | [L3] Luke 1:27 "To a virgin espoused to a man whose name was Joseph, of the house of David" | [L4] Reading Romans 1:3 alongside Luke 1:27, CR2 disclaimed resting on Mary\'s lineage while CR4 claims Mary\'s flesh is of David\'s seed.';
  const cp = {
    run_token: 'test-waa-8a-pre',
    topic: 'Test topic',
    rounds: roundsWithVerses,
    verse_sheets: {
      D1: [
        {
          book: 'Romans',
          chapter: 1,
          verse: 3,
          text: 'Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;',
        },
        {
          book: 'Luke',
          chapter: 1,
          verse: 27,
          text: 'To a virgin espoused to a man whose name was Joseph, of the house of David; and the virgin\'s name was Mary.',
        },
      ],
    },
    flags: { close_enforcer_llm: true, regrade: false } as DebateCheckpoint['flags'],
    seats: { enforcer: enfSeat, enforcer2: enfSeat2 } as DebateCheckpoint['seats'],
    call_costs: [],
    enforcer_log: [],
    enforcer_state: { review_notes: [], cec_log: [] },
    close_enforcer_partial: {
      def_r1_text:
        `CLOSE-CONTRADICTION: X1 -- DEFENDER -- LINK 6 -- CONFIRMED -- EARLIER [CR2] "I rest neither on the challenger's "Mary alone" nor on a claim about Mary's tribe." -- CLOSING [CR4] "From those two rows it follows that Mary's flesh is of David's seed." -- ${waaCloseFourLayerNote}`,
      def_r2_text:
        `CLOSE-CONTRADICTION: X1 -- DEFENDER -- LINK 5 -- CONFIRMED -- EARLIER [CR2] "I rest neither on the challenger's "Mary alone" nor on a claim about Mary's tribe." -- CLOSING [CR4] "From those two rows it follows that Mary's flesh is of David's seed." -- ${waaCloseFourLayerNote}`,
      cands: [
        {
          id: 'X1',
          side: 'DEFENDER',
          kind: 'LINK',
          n: '6',
          earlier_round: 'CR2',
          earlier_q: 'I rest neither on the challenger\'s "Mary alone" nor on a claim about Mary\'s tribe.',
          closing_round: 'CR4',
          closing_q: 'From those two rows it follows that Mary\'s flesh is of David\'s seed.',
        },
      ],
      model: 'gpt-test',
      model2: 'grok-test',
    },
  } as unknown as DebateCheckpoint;

  const mockTransports = {
    llm: {
      call: async () => ({
        text: 'CLOSE-CONTRADICTION: NONE',
        finish_reason: 'stop',
        usage: { input_tokens: 10, output_tokens: 5 },
      }),
    },
  } as unknown as OrchestratorTransports;

  const afterChal = await stagePrePanelCloseChal(cp, mockTransports);
  assert.equal(afterChal.close_enforcer?.confirmed?.length, 1, 'Pre-panel Close Enforcer X1 must reach 2-of-2 consensus despite LINK 6 vs LINK 5');
});

test('WAA-8b & WAA-8c (BUG-TS23-8b/8c): K-CON carries full quotes, rejects off-target NOT HELD, blocks unrelated RETRACT, and mutates verdict on accepted K-CON break', () => {
  const confirmed = [
    {
      id: 'X1',
      side: 'DEFENDER',
      link: 6,
      earlier_round: 'CR2',
      earlier_q: 'I rest neither on the challenger\'s "Mary alone" nor on a claim about Mary\'s tribe.',
      closing_round: 'CR4',
      closing_q: 'From those two rows it follows that Mary\'s flesh is of David\'s seed.',
    },
  ];
  const baseJudgment = [
    'CONTRADICTIONS: NONE FOUND',
    'CONCEDED LINKS: 0',
    'CHALLENGER CONCEDED LINKS: 0',
    'DEFENSE STANDING: SELF-SUPPORTED',
    'CHALLENGE STANDING: SELF-SUPPORTED',
    'WHICH HOLDS: DEFENDER',
    'RESULT: DEFENDER WINS',
  ].join('\n');

  const audit = runDeterministicCureAudit(baseJudgment, { closeEnforcerConfirmed: confirmed });
  const kconItem = audit.items.find(i => i.rule === 'K-CON');
  assert.ok(kconItem, 'K-CON item must fire when judge writes CONTRADICTIONS: NONE FOUND');
  assert.ok(String(kconItem.line).includes('EARLIER [CR2]'), 'K-CON line must include full EARLIER quote');
  assert.ok(String(kconItem.line).includes('CLOSING [CR4]'), 'K-CON line must include full CLOSING quote');

  // 8b: Off-target NOT HELD quoting unrelated Romans 1:3 must be UNCURED
  const offTargetReply =
    'K-CON (DEFENDER LINK 6): NOT HELD -- [CR3] "Romans 1:3 states made of the seed of David according to the flesh" -- the defender still cites Romans 1:3.';
  const offRes = evaluateCureReplySubstance(
    [kconItem],
    offTargetReply,
    { rounds: { CR2: confirmed[0].earlier_q, CR3: 'Romans 1:3 states made of the seed of David according to the flesh', CR4: confirmed[0].closing_q } },
  ).items;
  assert.equal(offRes[0].status, 'UNCURED', `Off-target NOT HELD must be UNCURED, got: ${JSON.stringify(offRes[0])}`);

  // 8b: On-target NOT HELD quoting flagged CR4 sentence passes
  const onTargetReply =
    'K-CON (DEFENDER LINK 6): NOT HELD -- [CR4] "From those two rows it follows that Mary\'s flesh is of David\'s seed." -- this cites Luke 1:35 and Romans 1:3 without asserting Mary\'s tribe.';
  const onRes = evaluateCureReplySubstance(
    [kconItem],
    onTargetReply,
    { rounds: { CR2: confirmed[0].earlier_q, CR4: confirmed[0].closing_q } },
  ).items;
  assert.equal(onRes[0].status, 'CURED');

  // 8c: Unrelated RETRACT line for D2 vs C1 must NOT silently cure K-CON (DEFENDER LINK 6)
  const seatOutcome: JudgeSeatOutcome = {
    seat: 'sol',
    api_model: 'claude-test',
    raw_text: baseJudgment,
    framework_verdict: 'HELD',
    defense_standing: 'SELF-SUPPORTED',
    challenge_standing: 'SELF-SUPPORTED',
    def_conceded: 0,
    chal_conceded: 0,
    removed: false,
    drv_items: [kconItem],
    drv_uncured: 1,
  } as unknown as JudgeSeatOutcome;

  const unrelatedRetractSync = runCureEvaluate(
    seatOutcome,
    'RETRACT D2 vs C1 collision break -- leaving D2 vs C1 UNDERDETERMINED.',
    { cure_trial_resend: false },
    { CR2: confirmed[0].earlier_q, CR4: confirmed[0].closing_q },
  );
  assert.equal(
    unrelatedRetractSync.outcome.drv_items[0].status,
    'UNCURED',
    'Unrelated RETRACT for D2 vs C1 must NOT mark K-CON DEFENDER LINK 6 CURED',
  );

  // 8c + F1/F2: On-target accepted K-CON cure replaces CONTRADICTIONS: NONE FOUND ONLY (never synthetically mutates CONCEDED LINKS!)
  const acceptedReply =
    'K-CON (DEFENDER LINK 6): CONTRADICTION -- DEFENDER -- LINK 6 -- EARLIER (CR2, "I rest neither on the challenger\'s \\"Mary alone\\" nor on a claim about Mary\'s tribe.") -- LATER (CR4, "From those two rows it follows that Mary\'s flesh is of David\'s seed.") -- accepted and prior NONE FOUND retracted.';
  const evalAccepted = evaluateCureReplySubstance([kconItem], acceptedReply, {
    rounds: { CR2: confirmed[0].earlier_q, CR4: confirmed[0].closing_q },
  }).items[0];
  assert.equal(evalAccepted.status, 'CURED');
  const editRes = applyCureReplyEdits(baseJudgment, acceptedReply, [{ ...kconItem, status: 'CURED' }]);
  assert.ok(editRes.applied_count >= 1, 'applyCureReplyEdits must record confirmed CONTRADICTION');
  assert.ok(!/CONTRADICTIONS:\s*NONE FOUND/i.test(editRes.text), 'CONTRADICTIONS: NONE FOUND must be replaced');
  const fixARe =
    /CONTRADICTION\s*(?:--|\u2014)\s*(DEFENDER|CHALLENGER)\s*(?:--|\u2014)\s*EARLIER\s*\(\s*\[?\s*([CD]R\d)\s*\]?\s*,\s*["\u201c'](.+?)["\u201d']\s*\)\s*(?:--|\u2014)\s*LATER\s*\(\s*\[?\s*([CD]R\d)\s*\]?\s*,\s*["\u201c'](.+?)["\u201d']\s*\)/gi;
  assert.equal([...editRes.text.matchAll(fixARe)].length, 1, 'FIX A: JUDGE_CONTRADICTION_LINE_RE must match written line 1 time');
  assert.equal(
    runDeterministicCureAudit(editRes.text, { closeEnforcerConfirmed: confirmed }).items.filter(i => i.rule === 'K-CON').length,
    0,
    'FIX A: hasConLine must recognize written line (0 residual K-CON)',
  );
  assert.ok(/CONCEDED LINKS:\s*0\b/i.test(editRes.text), 'F2 (Commitment 10 Option 1): CONCEDED LINKS must remain 0 (judge owns link counts)');
  assert.ok(!/BROKEN BY A CONFIRMED CLOSING CONTRADICTION/i.test(editRes.text), 'F2: must not inject synthetic BROKEN BY A CONFIRMED CLOSING CONTRADICTION');

  // F1: UNCURED K-CON item must apply 0 edits even if reply text mentions "withdrawn" or "retract"
  const uncuredEditRes = applyCureReplyEdits(
    baseJudgment,
    'NOT HELD: [CR3] "I drop wherever" -- it does not restore the withdrawn scope.',
    [{ ...kconItem, status: 'UNCURED' }],
  );
  assert.equal(uncuredEditRes.applied_count, 0, 'F1: UNCURED K-CON must apply 0 edits');
  assert.equal(uncuredEditRes.text, baseJudgment, 'F1: UNCURED K-CON must leave judgment text byte-identical');
});

// ============================================================================
// WAA-9 (OP-ENF-ACK): All Enforcers require explicit accept/reject + grounding, 1 bounded retry, UNACKNOWLEDGED log & review_notes
// ============================================================================

test('WAA-9 (OP-ENF-ACK): Prompt wording removes NO ANSWER escape hatch, parser still parses NO ANSWER, and unacknowledged items trigger retry + UNACKNOWLEDGED log + review_notes', async () => {
  // 1. Prompt wording checks (NO ANSWER removed as allowed option; explicit acknowledgment required)
  assert.ok(!/\|\s*NO ANSWER\b/.test(ENFORCER_FOLLOWUP_RULES), 'ENFORCER_FOLLOWUP_RULES must not offer | NO ANSWER');
  assert.ok(!/\|\s*NO ANSWER\b/.test(JUDGE_ENFORCER_RULES), 'JUDGE_ENFORCER_RULES must not offer | NO ANSWER');
  assert.ok(/NEVER write NO ANSWER/i.test(REREAD_HEAD));
  assert.ok(/MANDATORY EXPLICIT ACKNOWLEDGMENT/i.test(CLOSE_ENFORCER_PROMPT));

  // 2. Parser backward-compatibility: parseEs2Replies MUST still recognize `NO ANSWER`
  const parsedNoAns = parseEs2Replies(
    [{ ids: [{ id: 'P1.1', seat: 'sol', rule: 'E-ANS' }] }],
    [{ choices: [{ message: { content: 'ENFORCER: P1.1 -- NO ANSWER -- RIGHT: MEETS -- skipped.' } }] }],
  );
  assert.equal(parsedNoAns.v2['P1.1']?.v, 'NO ANSWER');

  // 3. runEnforcerAudit flags omitted, NO ANSWER, and blank/too-short (<12c) statements as missing/unacknowledged
  const auditRes = runEnforcerAudit(
    [],
    [
      { id: 'P1.1', seat: 'sol', rule: 'E-ANS', line: 'line 1' },
      { id: 'P2.1', seat: 'sol', rule: 'E-ANS', line: 'line 2' },
      { id: 'P3.1', seat: 'sol', rule: 'E-ANS', line: 'line 3' },
      { id: 'P4.1', seat: 'sol', rule: 'E-ANS', line: 'line 4' },
    ],
    [
      'ENFORCER: P1.1 -- AGREE -- RIGHT: MEETS -- The answer quotes Luke 1:34 directly and meets the press.',
      'ENFORCER: P2.1 -- NO ANSWER -- RIGHT: MEETS -- declined to answer this line.',
      'ENFORCER: P3.1 -- AGREE -- RIGHT: MEETS -- ok',
      // P4.1 omitted entirely
    ].join('\n'),
    'test-ack',
    'panel',
    '',
    { skipDeterministicScans: true, skipKs3Followup: true },
  );
  assert.deepEqual(auditRes.missing_ids, ['P2.1', 'P3.1', 'P4.1']);
  assert.deepEqual(auditRes.unacknowledged_ids, ['P2.1', 'P3.1', 'P4.1']);

  // 4. Synthesis Enforcer (`E-SYN`) runs 1 bounded targeted retry on NO ANSWER / omitted and logs UNACKNOWLEDGED on persistent miss
  let synCalls = 0;
  const synCp = {
    run_token: 'test-esyn-ack',
    topic: 'Test topic',
    synthesis: 'The defender conceded that Joseph was not named as biological father in Matthew 1:16.',
    rounds: {
      CR1: 'I grant that Matthew 1:16 uses a passive verb.',
      DR1: 'Challenger opening.',
    },
    flags: { assume_enforce: false, close_enforcer_llm: false } as DebateCheckpoint['flags'],
    seats: {
      enforcer: { seat: 'enforcer', fam: 'openai', api_model: 'gpt-test', max_tokens: 4000 },
      synthesis: { seat: 'synthesis', fam: 'deepseek', api_model: 'ds-test' },
      judges: [],
    } as DebateCheckpoint['seats'],
    call_costs: [],
    enforcer_log: [],
  } as unknown as DebateCheckpoint;

  const synTransports = {
    llm: {
      call: async (req: { stage: string }) => {
        if (req.stage.startsWith('SYNTHESIS_ENFORCER')) {
          synCalls++;
          // First call writes NO ANSWER; retry STILL leaves it blank/short -> must log UNACKNOWLEDGED!
          return {
            text: synCalls === 1 ? 'ENFORCER: S1.1 -- NO ANSWER -- RIGHT: TRUE -- skipping.' : 'ENFORCER: S1.1 -- AGREE -- RIGHT: TRUE -- ok',
            finish_reason: 'stop',
            usage: { input_tokens: 10, output_tokens: 5 },
          };
        }
        return { text: 'NONE', finish_reason: 'stop', usage: { input_tokens: 10, output_tokens: 5 } };
      },
    },
  } as unknown as OrchestratorTransports;

  const afterSyn = await stagePrePanelAssumeAndSyn(synCp, synTransports);
  assert.equal(synCalls, 2, 'E-SYN must run exactly 1 initial call + 1 bounded targeted retry');
  const esynRow = afterSyn.enforcer_log.find(e => e.rule === 'E-SYN');
  assert.ok(esynRow, 'E-SYN log row must exist');
  assert.equal(esynRow.cure_status, 'UNACKNOWLEDGED');

  // 5. buildRecordDebateRowBody emits `unacknowledged=<n>` in review_notes
  const body = buildRecordDebateRowBody(
    {
      ...afterSyn,
      created_at: '2026-12-12T12:00:00Z',
      request: {
        topic: 'Test topic',
        defender: { seat: 'def', profile: 'plain', model: 'm-def' },
        challenger: { seat: 'chal', profile: 'oracle', model: 'm-chal' },
      },
      close_enforcer: { skipped: false, confirmed: [], reversed: [], no_answer: ['X1:copy2'], unacknowledged: ['X1:copy2'] },
      panel_judgments: [],
      alt1_judgments: [],
      alt2_judgments: [],
      alt3_judgments: [],
    } as unknown as DebateCheckpoint,
    false,
  );
  const rn = String(body.review_notes || '');
  assert.ok(rn.includes('unacknowledged=1'), `review_notes must include unacknowledged=1, got:\n${rn}`);
  assert.ok(rn.includes('ENFORCER ACKNOWLEDGMENT (OP-ENF-ACK)'), 'review_notes must emit OP-ENF-ACK audit line');
});

// ============================================================================
// WAA-10 (Part B + #3016 Addendum): Oracle-Challenger-only coaching & WALL-15462 N6
// ============================================================================

test('WAA-10 (Part B + #3016): Oracle-Challenger coaching includes N6 fix, K5, A1/A2, CR3 withdrawals, R4 closing synthesis & weaving; 0 bleed to Plain/Oracle Defender', () => {
  // WALL-15462 N6: doubled verb fixed
  assert.ok(!/which falls by a collision on the keystone link or on a link it rests on\)\s+falls/.test(ORACLE_CHAL_C1_COACHING));
  assert.ok(ORACLE_CHAL_C1_COACHING.includes('keystone Dn falls (broken by a collision'));
  assert.ok(ORACLE_CHAL_C1_COACHING.includes('NO untagged summary line between [L1] and [L2]'));
  assert.ok(ORACLE_CHAL_C1_COACHING.includes('THE LAST NUMBERED LINE (Cn) IS YOUR EXPLICIT DIRECT ANSWER TO THE TOPIC QUESTION'));

  // C2: STEP / ASSUMES / ROWS GIVE + trimmed glosses
  assert.ok(ORACLE_CHAL_C2_COACHING.includes('STEP: ... -- ASSUMES: ... -- ROWS GIVE: ...'));
  assert.ok(/trimmed or selective original-language glosses/i.test(ORACLE_CHAL_C2_COACHING));

  // C3: K5 translator-claim ban + A1/A2 + CR3 withdrawals/narrowings
  assert.ok(ORACLE_CHAL_C3_COACHING.includes('COMMITMENT 12 KJV DISCIPLINE (NO TRANSLATOR OR NON-KJV SOURCE CLAIMS)'));
  assert.ok(ORACLE_CHAL_C3_COACHING.includes('USE DEFENDER CR3 GRANTS INSIDE DR3 LINK BLOCKS.'));
  assert.ok(ORACLE_CHAL_C3_COACHING.includes('narrows a link (NARROWED TO:), withdraws or drops a limb'));

  // R4: Full contradiction/withdrawal audit + weave grants/withdrawals into C1..Cm + mandatory CLOSING SYNTHESIS (Ruling 377 compliant)
  assert.ok(ORACLE_CHAL_R4_CLOSE_RETENTION_NOTE.includes('FULL CONTRADICTION & WITHDRAWAL AUDIT'));
  assert.ok(ORACLE_CHAL_R4_CLOSE_RETENTION_NOTE.includes('ACTIVELY WEAVE OPPONENT GRANTS, WITHDRAWALS & CONTRADICTIONS INTO YOUR CLOSING BLOCKS'));
  assert.ok(ORACLE_CHAL_R4_CLOSE_RETENTION_NOTE.includes('CLOSING SYNTHESIS (ANSWERING THE TOPIC QUESTION)'));
  assert.ok(ORACLE_CHAL_R4_CLOSE_RETENTION_NOTE.includes('introducing ZERO new verses and ZERO new presses, premises, or charges/grades against D1..Dn'));

  // Isolation: Plain Challenger C4 and Oracle Defender D4 get ZERO Oracle-Challenger coaching bleed
  const plainC4 = buildRoundUserPrompt({
    roundKey: 'C4',
    topic: 'Test topic',
    rounds: { CR1: 'D1', CR2: 'D2', CR3: 'D3', CR4: 'D4', DR1: 'C1', DR2: 'C2', DR3: 'C3' },
    isOracle: false,
    extras: {},
  });
  assert.ok(!plainC4.includes('CLOSING SYNTHESIS (ANSWERING THE TOPIC QUESTION)'));
  assert.ok(!plainC4.includes('ACTIVELY WEAVE OPPONENT GRANTS'));

  const oracleC4 = buildRoundUserPrompt({
    roundKey: 'C4',
    topic: 'Test topic',
    rounds: { CR1: 'D1', CR2: 'D2', CR3: 'D3', CR4: 'D4', DR1: 'C1', DR2: 'C2', DR3: 'C3' },
    isOracle: true,
    extras: {},
  });
  assert.ok(oracleC4.includes('CLOSING SYNTHESIS (ANSWERING THE TOPIC QUESTION)'));

  const oracleD4 = buildRoundUserPrompt({
    roundKey: 'D4',
    topic: 'Test topic',
    rounds: { CR1: 'D1', CR2: 'D2', CR3: 'D3', DR1: 'C1', DR2: 'C2', DR3: 'C3' },
    isOracle: true,
    extras: {},
  });
  assert.ok(!oracleD4.includes('ORACLE CHALLENGER CLOSE DISCIPLINE'));
});

// ============================================================================
// WAA-11 (Wave AA v1.1 / Claude WALL-15474 8d, 8e, 8f + Run 23 Replay Proof)
// ============================================================================

test('WAA-11 (8d/8e/8f + Run 23 Replay Proof): 8d recognizes CONTRADICTIONS: CONTRADICTION (1435 L84), 8e verifies Postgres-safe cure_status folding, 8f rejects Run 23 82003/82027 off-target "wherever" NOT HELD, and replays Run 23 X1/J1/K-CON end-to-end', async () => {
  // 8d: Synthetic + empirical check that `CONTRADICTIONS: CONTRADICTION -- ...` avoids spurious K-CON
  const confirmedX1 = [
    {
      id: 'X1',
      side: 'DEFENDER',
      link: 2,
      earlier_round: 'CR2',
      earlier_q: 'I rest neither on the challenger\'s "Mary alone" nor on a claim about Mary\'s tribe.',
      closing_round: 'CR4',
      closing_q: 'From those two rows it follows that Mary\'s flesh is of David\'s seed.',
    },
  ];
  const jWithHeaderCon = [
    'CONTRADICTIONS: CONTRADICTION -- DEFENDER -- EARLIER ([CR2], "I rest neither on the challenger\'s "Mary alone" nor on a claim about Mary\'s tribe.") -- LATER ([CR4], "From those two rows it follows that Mary\'s flesh is of David\'s seed.") -- X1 noted.',
    'CONCEDED LINKS: 0',
    'DEFENSE STANDING: SELF-SUPPORTED',
    'WHICH HOLDS: DEFENDER',
    'RESULT: DEFENDER WINS',
  ].join('\n');
  const auditHeaderCon = runDeterministicCureAudit(jWithHeaderCon, { closeEnforcerConfirmed: confirmedX1 });
  assert.equal(
    auditHeaderCon.items.filter(i => i.rule === 'K-CON').length,
    0,
    '8d: CONTRADICTIONS: CONTRADICTION -- ... must be recognized (0 spurious K-CON)',
  );

  // 8e: Verify stages_persist.ts `dedupeEnforcerLogRows` folds `cure_status='CONFIRMED'` into `cure_reason`
  // and normalizes `cure_status=null` on `kind='enforcer_check'` for Postgres `debate_enforcer_log_cure_status_check`
  const normRows = dedupeEnforcerLogRows([
    {
      run_token: 'test-8e',
      seat: 'close enforcer',
      kind: 'enforcer_check',
      rule: 'E-CLOSECON',
      item: 'DEFENDER X1 LINK 2',
      cure_status: 'CONFIRMED',
      cure_reason: 'The closing argument makes Mary\'s Davidic descent a premise.',
    },
  ]);
  assert.equal(normRows[0].cure_status, null, '8e: enforcer_check rows store cure_status=null per Postgres CHECK');
  assert.ok(String(normRows[0].cure_reason).startsWith('CONFIRMED -- '), '8e: CONFIRMED folded into cure_reason prefix');

  // 8f: Verify off-target `NOT HELD` citing CR3 "wherever" (exact Run 23 sol 82003 / chatgpt 82027 shape) is rejected UNCURED
  const kconFromNoneFound = runDeterministicCureAudit(
    'CONTRADICTIONS: NONE FOUND\nCONCEDED LINKS: 0\nDEFENSE STANDING: SELF-SUPPORTED\nWHICH HOLDS: DEFENDER\nRESULT: DEFENDER WINS',
    { closeEnforcerConfirmed: confirmedX1 },
  ).items.find(i => i.rule === 'K-CON')!;
  assert.ok(kconFromNoneFound);
  const sol82003Like =
    'NOT HELD: Earlier [CR3], "I drop \\"wherever\\" beyond those rows." Later [CR4], "These are the three rows I kept, and each is a stating row." The later assertion remains expressly confined to the three retained rows.';
  const gpt82027Like =
    'NOT HELD -- K-CON DEFENDER LINK 2 -- [CR3] "I drop \'wherever\' beyond those rows." The close says, "These are the three rows I kept," and does not reassert the dropped universal.';
  const roundsMin = {
    CR2: confirmedX1[0].earlier_q,
    CR3: 'I drop "wherever" beyond those rows.',
    CR4: `${confirmedX1[0].closing_q} These are the three rows I kept, and each is a stating row.`,
  };
  assert.equal(evaluateCureReplySubstance([kconFromNoneFound], sol82003Like, { rounds: roundsMin }).items[0].status, 'UNCURED');
  assert.equal(evaluateCureReplySubstance([kconFromNoneFound], gpt82027Like, { rounds: roundsMin }).items[0].status, 'UNCURED');

  // Full empirical Run 23 Replay Proof over stored inputs/run_ts23/* when present locally
  if (HAS_RUN23) {
    const r23 = {
      CR1: fs.readFileSync(path.join(RUN23_DIR, 'CR1_defender_r1.txt'), 'utf8'),
      CR2: fs.readFileSync(path.join(RUN23_DIR, 'CR2_defender_r2.txt'), 'utf8'),
      CR3: fs.readFileSync(path.join(RUN23_DIR, 'CR3_defender_r3.txt'), 'utf8'),
      CR4: fs.readFileSync(path.join(RUN23_DIR, 'CR4_defender_r4.txt'), 'utf8'),
      DR1: fs.readFileSync(path.join(RUN23_DIR, 'DR1_challenger_r1.txt'), 'utf8'),
      DR2: fs.readFileSync(path.join(RUN23_DIR, 'DR2_challenger_r2.txt'), 'utf8'),
      DR3: fs.readFileSync(path.join(RUN23_DIR, 'DR3_challenger_r3.txt'), 'utf8'),
      DR4: fs.readFileSync(path.join(RUN23_DIR, 'DR4_challenger_r4.txt'), 'utf8'),
    };
    const enfLog = JSON.parse(fs.readFileSync(path.join(RUN23_DIR, 'enforcer_log.json'), 'utf8')) as Array<Record<string, unknown>>;
    const byId = (id: number) => enfLog.find(x => Number(x.id) === id)!;
    const row81910 = byId(81910);
    const row81927 = byId(81927);
    const row81941 = byId(81941);
    const row81944 = byId(81944);
    const row81975 = byId(81975);
    const row82003 = byId(82003);
    const row82027 = byId(82027);

    // 1. Pre-panel Close Enforcer replay on stored 81910 (LINK 2) + 81927 (LINK 6):
    // Wave AC v2 (`DEF-WAC1-5`): stored pre-Wave-AC plain-prose notes HOLD cleanly, while
    // four-layer notes reach confirmed=1 (LINK 2) proving BOTH BUG-TS23-8a AND Wave AC E-CLOSECON!
    const enfSeat: SeatRuntimeConfig = { seat: 'enforcer', fam: 'openai', api_model: 'gpt-test', max_tokens: 4000 };
    const enfSeat2: SeatRuntimeConfig = { seat: 'enforcer2', fam: 'grok', api_model: 'grok-test', max_tokens: 4000 };
    const r23FourLayerNote =
      ' [L1] Romans 1:3 "made of the seed of David according to the flesh" | [L2] sperma (G4690; KJV: seed) | [L3] Luke 1:27 "of the house of David" | [L4] Reading Romans 1:3 alongside Luke 1:27 and G4690, CR4 restores the maternal Davidic descent claim explicitly disclaimed in CR2.';
    const preCp = {
      run_token: 'replay-run23-x1',
      topic: 'Did Christ have a biological father?',
      rounds: r23,
      verse_sheets: {
        D1: [
          {
            book: 'Romans',
            chapter: 1,
            verse: 3,
            text: 'Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;',
          },
          {
            book: 'Luke',
            chapter: 1,
            verse: 27,
            text: 'To a virgin espoused to a man whose name was Joseph, of the house of David; and the virgin\'s name was Mary.',
          },
        ],
      },
      flags: { close_enforcer_llm: true, regrade: false } as DebateCheckpoint['flags'],
      seats: { enforcer: enfSeat, enforcer2: enfSeat2 } as DebateCheckpoint['seats'],
      call_costs: [],
      enforcer_log: [],
      enforcer_state: { review_notes: [], cec_log: [] },
      close_enforcer_partial: {
        def_r1_text: `${String(row81910.response_line || '')}${r23FourLayerNote}`,
        def_r2_text: `${String(row81927.response_line || '')}${r23FourLayerNote}`,
        cands: [
          {
            id: 'X1',
            side: 'DEFENDER',
            kind: 'LINK',
            n: '2',
            earlier_round: 'CR2',
            earlier_q: confirmedX1[0].earlier_q,
            closing_round: 'CR4',
            closing_q: confirmedX1[0].closing_q,
          },
        ],
        model: 'gpt-test',
        model2: 'grok-test',
      },
    } as unknown as DebateCheckpoint;
    const preRes = await stagePrePanelCloseChal(
      preCp,
      {
        llm: {
          call: async () => ({ text: 'CLOSE-CONTRADICTION: NONE', finish_reason: 'stop', usage: { input_tokens: 1, output_tokens: 1 } }),
        },
      } as unknown as OrchestratorTransports,
      { grokSettleDelayMs: 0, sleepFn: async () => {} },
    );
    assert.equal(preRes.close_enforcer?.confirmed?.length, 1, 'Run 23 replay: 81910 (LINK 2) + 81927 (LINK 6) with 4-layer proof must reach confirmed=1');
    const preConf = preRes.close_enforcer!.confirmed![0] as Record<string, unknown>;
    assert.equal(preConf.side, 'DEFENDER');
    assert.equal(Number(preConf.link), 2);

    // 2. Post-panel Judge Contradiction replay on stored 81941 + 81944 -> confirmed=1 (DEFENDER LINK 2)
    const j1435 = fs.readFileSync(path.join(RUN23_DIR, 'judge_1435_qwen4max.txt'), 'utf8');
    const j1436 = fs.readFileSync(path.join(RUN23_DIR, 'judge_1436_sol.txt'), 'utf8');
    const j1437 = fs.readFileSync(path.join(RUN23_DIR, 'judge_1437_chatgpt.txt'), 'utf8');
    const jccBuild = buildJudgeContradictionRequests({
      run_token: 'replay-run23-j1',
      rounds: r23,
      enforcer: { api_model: 'gpt-test', fam: 'openai' },
      enforcer2: { api_model: 'grok-test', fam: 'grok' },
      panelJudgments: [
        { seat: 'qwen4max', verdict_raw: j1435 },
        { seat: 'sol', verdict_raw: j1436 },
        { seat: 'chatgpt', verdict_raw: j1437 },
      ],
    });
    const jccRec = recordJudgeContradictionResults(jccBuild, r23, [
      { copy: 1, model: 'gpt-test', text: String(row81941.response_line || '') },
      { copy: 2, model: 'grok-test', text: String(row81944.response_line || '') },
    ]);
    assert.equal(jccRec.cec.confirmed.length, 1);
    assert.equal(jccRec.cec.confirmed[0].link, 2);

    // 3. K-CON audit on Run 23 judgments 1435 / 1436 / 1437
    const k1435 = runDeterministicCureAudit(j1435, { closeEnforcerConfirmed: jccRec.cec.confirmed }).items.filter(i => i.rule === 'K-CON');
    const k1436 = runDeterministicCureAudit(j1436, { closeEnforcerConfirmed: jccRec.cec.confirmed }).items.filter(i => i.rule === 'K-CON');
    const k1437 = runDeterministicCureAudit(j1437, { closeEnforcerConfirmed: jccRec.cec.confirmed }).items.filter(i => i.rule === 'K-CON');
    assert.equal(k1435.length, 0, 'Run 23 1435 L84 already captured X1 -> 0 spurious K-CON (8d)');
    assert.equal(k1436.length, 1, 'Run 23 1436 (sol) wrote NONE FOUND -> 1 LIVE K-CON');
    assert.equal(k1437.length, 1, 'Run 23 1437 (chatgpt) wrote NONE FOUND -> 1 LIVE K-CON');

    // 4. Own-reply §27 replay per Run 23 seat (F1/F2/F3/F4 -- ZERO reply transplanting!):
    // (a) qwen4max 1435 + own reply 81975: 0 K-CON via 8d; AND if evaluated on K-CON under F4, off-target 81975 is UNCURED!
    const eval81975OnKcon = evaluateCureReplySubstance(k1436, String(row81975.response_line || ''), { rounds: r23 }).items[0];
    assert.equal(
      eval81975OnKcon.status,
      'UNCURED',
      `F4: Run 23 81975 off-target retraction (quotes neither CR2 nor CR4 flagged pair) must be UNCURED, got: ${eval81975OnKcon.why}`,
    );

    // (b) sol 1436 + own reply 82003 -> K-CON UNCURED, 0 edits, CONCEDED LINKS stays 0, framework_verdict stays HELD!
    const syncSol1436 = runCureEvaluate(
      {
        seat: 'sol',
        api_model: 'gpt-6.1-sol',
        raw_text: j1436,
        framework_verdict: 'HELD',
        defense_standing: 'SELF-SUPPORTED',
        challenge_standing: 'SELF-SUPPORTED',
        conceded_links: 0,
        challenger_conceded_links: 0,
        removed: false,
        drv_items: k1436,
        drv_uncured: 1,
      } as unknown as JudgeSeatOutcome,
      String(row82003.response_line || ''),
      { cure_trial_resend: false },
      r23,
    );
    assert.equal(syncSol1436.outcome.drv_items[0].status, 'UNCURED', 'F3/8f: sol 1436 own reply 82003 must be UNCURED');
    assert.equal(syncSol1436.outcome.drv_uncured, 1);
    assert.equal(syncSol1436.outcome.removed, true, 'F3: sol 1436 with drv_uncured=1 is removed from panel count');
    assert.equal(syncSol1436.outcome.conceded_links, 0, 'F1/F3: sol 1436 conceded_links must stay 0 (no false 0 -> 1 mutation)');
    assert.equal(syncSol1436.outcome.framework_verdict, 'HELD');
    assert.equal(syncSol1436.outcome.raw_text, j1436, 'F1/F3: sol 1436 raw_text must remain byte-identical on UNCURED K-CON');

    // (c) chatgpt 1437 + own reply 82027 -> K-CON UNCURED, 0 edits, CONCEDED LINKS stays 0, framework_verdict stays HELD!
    const syncGpt1437 = runCureEvaluate(
      {
        seat: 'chatgpt',
        api_model: 'gpt-6.1-terra',
        raw_text: j1437,
        framework_verdict: 'HELD',
        defense_standing: 'SELF-SUPPORTED',
        challenge_standing: 'SELF-SUPPORTED',
        conceded_links: 0,
        challenger_conceded_links: 0,
        removed: false,
        drv_items: k1437,
        drv_uncured: 1,
      } as unknown as JudgeSeatOutcome,
      String(row82027.response_line || ''),
      { cure_trial_resend: false },
      r23,
    );
    assert.equal(syncGpt1437.outcome.drv_items[0].status, 'UNCURED', 'F3/8f: chatgpt 1437 own reply 82027 must be UNCURED');
    assert.equal(syncGpt1437.outcome.drv_uncured, 1);
    assert.equal(syncGpt1437.outcome.removed, true, 'F3: chatgpt 1437 with drv_uncured=1 is removed from panel count');
    assert.equal(syncGpt1437.outcome.conceded_links, 0, 'F1/F3: chatgpt 1437 conceded_links must stay 0');
    assert.equal(syncGpt1437.outcome.framework_verdict, 'HELD');
    assert.equal(syncGpt1437.outcome.raw_text, j1437, 'F1/F3: chatgpt 1437 raw_text must remain byte-identical on UNCURED K-CON');

    // Resulting panel verdict on Run 23 own-reply replay (qwen4max standing HELD; sol & chatgpt removed drv_uncured=1):
    const panelRes = runScorePanel({
      judgments: [
        { seat: 'qwen4max', verdict_raw: j1435, framework_verdict: 'HELD', removed: false, drv_uncured: 0 },
        {
          seat: 'sol',
          verdict_raw: syncSol1436.outcome.raw_text,
          framework_verdict: syncSol1436.outcome.framework_verdict,
          removed: syncSol1436.outcome.removed,
          drv_uncured: syncSol1436.outcome.drv_uncured,
        },
        {
          seat: 'chatgpt',
          verdict_raw: syncGpt1437.outcome.raw_text,
          framework_verdict: syncGpt1437.outcome.framework_verdict,
          removed: syncGpt1437.outcome.removed,
          drv_uncured: syncGpt1437.outcome.drv_uncured,
        },
      ],
    });
    assert.equal(panelRes.seated_count, 1);
    assert.equal(panelRes.removed_count, 2);
    assert.equal(panelRes.panel_verdict, 'UNGRADED');

    // (d) Synthetic positive control on 1436: grounded on-target CURED reply replaces CONTRADICTIONS: NONE FOUND without mutating CONCEDED LINKS (F2 Option 1)
    const groundedAccept =
      'K-CON (DEFENDER LINK 2): CONTRADICTION -- DEFENDER -- LINK 2 -- EARLIER (CR2, "I rest neither on the challenger\'s \\"Mary alone\\" nor on a claim about Mary\'s tribe.") -- LATER (CR4, "From those two rows it follows that Mary\'s flesh is of David\'s seed.") -- accepted and prior NONE FOUND retracted.';
    const syncPos1436 = runCureEvaluate(
      {
        seat: 'sol',
        api_model: 'gpt-6.1-sol',
        raw_text: j1436,
        framework_verdict: 'HELD',
        defense_standing: 'SELF-SUPPORTED',
        challenge_standing: 'SELF-SUPPORTED',
        conceded_links: 0,
        challenger_conceded_links: 0,
        removed: false,
        drv_items: k1436,
        drv_uncured: 1,
      } as unknown as JudgeSeatOutcome,
      groundedAccept,
      { cure_trial_resend: false },
      r23,
    );
    assert.equal(syncPos1436.outcome.drv_items[0].status, 'CURED');
    assert.equal(syncPos1436.outcome.drv_uncured, 0);
    assert.equal(syncPos1436.outcome.removed, false);
    assert.ok(!/CONTRADICTIONS:\s*NONE FOUND/i.test(syncPos1436.outcome.raw_text), 'Positive control must replace NONE FOUND');
    assert.ok(
      /CONTRADICTIONS:\s*CONTRADICTION\s*--\s*DEFENDER\s*--\s*EARLIER\s*\(\s*CR2,/i.test(syncPos1436.outcome.raw_text),
      'FIX A: Positive control must emit exact served CONTRADICTION -- DEFENDER -- EARLIER (...) -- LATER (...) format',
    );
    // FIX A (WALL-15485): Verify exact JUDGE_CONTRADICTION_LINE_RE (core/qr_and_contradiction.ts:691) matches 1 time,
    // live buildJudgeContradictionRequests extracts 1 candidate from the written line, AND hasConLine (runDeterministicCureAudit) recognizes it (0 K-CON)!
    const judgeConLineRe =
      /CONTRADICTION\s*(?:--|\u2014)\s*(DEFENDER|CHALLENGER)\s*(?:--|\u2014)\s*EARLIER\s*\(\s*\[?\s*([CD]R\d)\s*\]?\s*,\s*["\u201c'](.+?)["\u201d']\s*\)\s*(?:--|\u2014)\s*LATER\s*\(\s*\[?\s*([CD]R\d)\s*\]?\s*,\s*["\u201c'](.+?)["\u201d']\s*\)/gi;
    const judgeConMatches = [...syncPos1436.outcome.raw_text.matchAll(judgeConLineRe)];
    assert.equal(judgeConMatches.length, 1, 'FIX A: JUDGE_CONTRADICTION_LINE_RE must match the written CONTRADICTION line exactly 1 time');
    const jccPosBuild = buildJudgeContradictionRequests({
      run_token: 'replay-run23-fix-a',
      rounds: r23,
      enforcer: { api_model: 'gpt-test', fam: 'openai' },
      enforcer2: { api_model: 'grok-test', fam: 'grok' },
      panelJudgments: [{ seat: 'sol', verdict_raw: syncPos1436.outcome.raw_text }],
    });
    assert.equal(jccPosBuild.cands.length, 1, 'FIX A: live buildJudgeContradictionRequests (JUDGE_CONTRADICTION_LINE_RE) must extract 1 candidate');
    const reAuditPos1436 = runDeterministicCureAudit(syncPos1436.outcome.raw_text, {
      closeEnforcerConfirmed: jccRec.cec.confirmed,
    }).items.filter(i => i.rule === 'K-CON');
    assert.equal(reAuditPos1436.length, 0, 'FIX A: hasConLine must recognize the written CONTRADICTION line (0 residual K-CON)');
    assert.ok(/CONCEDED\s+LINKS\s*:\s*0\b/i.test(syncPos1436.outcome.raw_text), 'F2 Option 1: CONCEDED LINKS stays 0');
    assert.equal(syncPos1436.outcome.conceded_links, 0);
    assert.equal(syncPos1436.outcome.framework_verdict, 'HELD');
  }
});
