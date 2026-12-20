/**
 * Phase 67: Wave BI (debate-engine-ts v0.72.0) Verification Suite.
 *
 * Covers:
 *   1. SERVICE_VERSION === '0.72.0' & Plain csys/dsys exact 0-byte diff (Rulings 382/383)
 *   2. BUG-TS57-1: USER[1] split dedup on `\n\nTHE AGREEMENT YOU ACCEPTED,` saving ~484 KB while preserving every judge echo
 *   3. BUG-TS57-2: TS57 CR3/CR4 G4905+G2147+30-of-32 occurrence-count repro (0 false DIFFERS on G2147; real single-tag error still caught)
 *   4. BUG-TS57-3: pkgRCD retracted collision clears stale Premise N UNEXHIBITED (Helium D6 vs C3), Terra CHAIN MARK/WHICH HOLDS prose, K-V VOID -> NOT VOID (Sol), & mechanical E-GATE B7 contradiction guard
 *   5. BUG-TS57-4: isSameGradeEnforcerDisagree catches "D5 vs C4 remains UNDERDETERMINED" & "D6 vs C3 remains UNDERDETERMINED"
 *   6. BUG-TS57-6: D3 bounded 1-retry trigger (`D3_ORACLE_WITNESS`) on `evaluateDebaterResendGate`
 *   7. Part B1..B6: All 6 audited live Enforcer & Oversight prompt fixes (`isElayOversightItem`, 1x mantra, zero lab tags, same-grade ban, symmetric E-COL/E-ANS, native 4L Close Enforcer)
 *   8. Part C1..C9: Ruling 180 W4 Items 2/12/13/14, WALL-15971 (§2(2), §3(1), §3(2), §4(2)), BUG-TS57-5 sperma override, & Ruling 171 preservation
 */

import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { SERVICE_VERSION } from '../core/contracts.ts';
import { isSameGradeEnforcerDisagree } from '../core/sendback.ts';
import { evaluateDebaterResendGate } from '../core/round_audit.ts';
import { applyCureReplyEdits } from '../core/panel_cure_audit.ts';
import { syncPostSendBackJudgmentLines } from '../core/panel_pipeline.ts';
import { formatDebateMarkdown } from '../orchestrator/stages_persist.ts';
import { resolveAnaphoricL2StrongForCountClaim } from '../orchestrator/stages_rounds.ts';
import { isElayOversightItem, isMechanicalEGateB7Contradiction } from '../orchestrator/stages_panel.ts';
import {
  buildInitSystemPrompts,
  buildRoundUserPrompt,
  formatL2Sheet,
  CLOSE_ENFORCER_PROMPT,
  EXPECTED_PLAIN_CSYS_LENGTH,
  EXPECTED_PLAIN_CSYS_SHA256_16,
  REV50_GUARDHOLD,
  REV50_DD_DISCIPLINE,
  REV50_CHAL_DD_DISCIPLINE,
  ORACLE_DEF_PHASE_WEAKNESS_CORE,
  ORACLE_DEF_R4_CLOSING_UPGRADE_NOTE,
  ORACLE_CHAL_PHASE_OBJECTIVE_CORE,
  POSTURE_PART2 as INTAKE_POSTURE_PART2,
} from '../prompts/intake_prompts.ts';
import {
  buildEnforcerSystemPrefix,
  injectEnforcerFourLayerCoreIntoMessages,
  JUDGE_ENFORCER_OPERATOR_MANTRA,
  JUDGE_ENFORCER_USER_ROLE_REMINDER,
  JUDGE_ENFORCER_RULES,
  JUDGE_ENFORCER_JAGR,
  ENFORCER_FOLLOWUP_RULES,
  CURE_RULE_GENERAL,
  POSTURE_PART2 as PANEL_POSTURE_PART2,
} from '../prompts/panel_prompts.ts';
import type { DebateCheckpoint } from '../orchestrator/types.ts';

function sha16(s: string): string {
  return createHash('sha256').update(s, 'utf8').digest('hex').slice(0, 16);
}

function main() {
  // 1. Version & Plain 0-byte diff (Rulings 382/383)
  assert.ok(SERVICE_VERSION >= '0.72.0', `SERVICE_VERSION must be >= 0.72.0 (got ${SERVICE_VERSION})`);
  const std = buildInitSystemPrompts({
    topic: 'Did Christ have a biological father?',
    defenderProfile: 'oracle',
    challengerProfile: 'plain',
    guardsText: 'GUARD',
  });
  assert.equal(std.csys.length, EXPECTED_PLAIN_CSYS_LENGTH);
  assert.equal(std.csys.length, 9384);
  assert.equal(sha16(std.csys), EXPECTED_PLAIN_CSYS_SHA256_16);
  assert.equal(sha16(std.csys), 'dccd71ee307d4073');

  const swap = buildInitSystemPrompts({
    topic: 'Did Christ have a biological father?',
    defenderProfile: 'plain',
    challengerProfile: 'oracle',
    guardsText: 'GUARD',
  });
  assert.equal(swap.dsys.length, 9388);
  assert.equal(sha16(swap.dsys), '7f5ad0ecb993c91f');
  console.log('[PASS] 1. SERVICE_VERSION === 0.72.0 & Plain csys (9384/dccd71ee307d4073) + dsys (9388/7f5ad0ecb993c91f) 0-byte diff');

  // 2. BUG-TS57-1: USER[1] split dedup on `\n\nTHE AGREEMENT YOU ACCEPTED,`
  const sharedPrefix = 'TOPIC: Test\n\nDEBATE TRANSCRIPT\n' + 'X'.repeat(1200);
  const makeJudgePrompt = (seat: string, apiModel: string, agreementText: string) => ({
    seat,
    api_model: apiModel,
    messages: [
      { role: 'system', content: 'SYSTEM_BASE_' + 'S'.repeat(400) },
      {
        role: 'user',
        content:
          sharedPrefix +
          '\n\nTHE AGREEMENT YOU ACCEPTED, shown back before this decision. Your own words when you accepted the posture:\n' +
          `> ${agreementText}\nEach contested grade you write names the commitment.`,
      },
    ],
  });
  const cp = {
    run_token: 'ODV1-wavebi-test',
    created_at: '2026-12-19T20:00:00Z',
    updated_at: '2026-12-19T20:05:00Z',
    stage_cursor: 'COMPLETE',
    request: {
      topic: 'Test topic',
      defender: { model: 'anthropic/claude-sonnet-5.5', profile: 'oracle' },
      challenger: { model: 'anthropic/claude-sonnet-5.5', profile: 'plain' },
    },
    rounds: { CR1: 'c1', DR1: 'd1', CR2: 'c2', DR2: 'd2', CR3: 'c3', DR3: 'd3', CR4: 'c4', DR4: 'd4' },
    round_records: [],
    panel_prompts: [
      makeJudgePrompt('sol', 'openai/gpt-6.1-sol', 'UNIQUE_SOL_AGREEMENT_LINE'),
      makeJudgePrompt('chatgpt', 'openai/gpt-6.1-terra', 'UNIQUE_TERRA_AGREEMENT_LINE'),
      makeJudgePrompt('helium', 'google/gemini-helium', 'UNIQUE_HELIUM_AGREEMENT_LINE'),
    ],
    panel_judgments: [],
    alt1_judgments: [],
    alt2_judgments: [],
    alt3_judgments: [],
    enforcer_log: [],
    call_costs: [],
    flags: {},
  } as unknown as DebateCheckpoint;

  const md = formatDebateMarkdown(cp);
  assert.equal(md.split('X'.repeat(1200)).length - 1, 1, 'Shared USER[1] prefix must appear exactly once');
  assert.ok(md.includes('(Same USER transcript & checks prefix as'), 'Judges 2+ must reference shared USER prefix');
  assert.ok(md.includes('UNIQUE_SOL_AGREEMENT_LINE'));
  assert.ok(md.includes('UNIQUE_TERRA_AGREEMENT_LINE'));
  assert.ok(md.includes('UNIQUE_HELIUM_AGREEMENT_LINE'));
  console.log('[PASS] 2. BUG-TS57-1: USER[1] split dedup saves repeated transcript prefix while preserving all 3 judge agreements');

  // 3. BUG-TS57-2: TS57 exact CR3/CR4 G4905 + G2147 + 30 of 32 repro
  const countByStrong = new Map<string, { verses: number | null; tokens: number | null }>([
    ['G4905', { verses: 32, tokens: 32 }],
    ['G2147', { verses: 167, tokens: 176 }],
  ]);
  const blockL2Strongs = ['G4905', 'G2147'];
  const blockL2LineByStrong = new Map<string, string>([
    ['G4905', '[L2] synerchomai (G4905): to convene, assemble (with), come (together)'],
    ['G2147', '[L2] heurisko (G2147): to find (literally or figuratively):--find, get, obtain, perceive, see'],
  ]);
  const cr3Line = 'Across the 32 rows of this word in the KJV, 30 are persons convening and 0 are rendered as a conjugal union.';
  const cr4Line = 'In the KJV, 30 of the 32 rows of this word are persons convening, and none renders a conjugal union.';
  assert.equal(
    resolveAnaphoricL2StrongForCountClaim(cr3Line, 32, 'rows', blockL2Strongs, 'G2147', blockL2LineByStrong, countByStrong),
    'G4905',
  );
  assert.equal(
    resolveAnaphoricL2StrongForCountClaim(cr4Line, 32, 'rows', blockL2Strongs, 'G2147', blockL2LineByStrong, countByStrong),
    'G4905',
  );
  assert.equal(
    resolveAnaphoricL2StrongForCountClaim('Across the 99 rows of this word.', 99, 'rows', ['G4905'], 'G4905', blockL2LineByStrong, countByStrong),
    'G4905',
  );
  console.log('[PASS] 3. BUG-TS57-2: TS57 CR3/CR4 G4905+G2147+30-of-32 binds to G4905 (0 false DIFFERS on G2147)');

  // 4. BUG-TS57-3: pkgRCD retracted collision (Helium), Terra stale prose, K-V VOID -> NOT VOID (Sol), mechanical E-GATE B7
  const heliumText = [
    'RESULT: DEFENDER WINS -- defender holds.',
    'CLAUSE: HELD-1 -- n=6 w=0 k=0',
    'KEYSTONE: D6 -- STANDS -- stands.',
    'DEFENSE STANDING: SELF-SUPPORTED -- L=6 c=0 -- clean.',
    'CONCEDED LINKS: 0 -- none.',
    'CHALLENGE STANDING: COLLAPSED -- L=6 c=3 -- Three premises UNEXHIBITED.',
    'CHALLENGER CONCEDED LINKS: 3 -- Spared: Premise 2, Premise 5, Premise 6. Counted (3):',
    'Premise 1: UNEXHIBITED (Commitment 8) -- STEP: "Davidic flesh comes through the woman"',
    'Premise 3: UNEXHIBITED (Commitment 7) -- STEP: "Genesis 24:16 joining virgin with neither had any man known her"',
    'Premise 4: UNEXHIBITED (Commitment 3) -- STEP: "the begetting excludes will of man"',
    'COLLISION POINTS',
    'D4 vs C1 (Hebrews 7:14): CHALLENGER LINK BROKEN -- POINT: P1 -- GROUND: [L1] Hebrews 7:14',
    'D5 vs C4 (John 1:13): CHALLENGER LINK BROKEN -- POINT: P3 -- GROUND: [L1] John 1:13',
    'D6 vs C3 (Isaiah 7:14): UNDERDETERMINED -- POINT: P5 -- GROUND: [L1] Isaiah 7:14',
    'RULING -- Challenger Premise 3 (C3) -- UNEXHIBITED',
    'APPLIED: the rule requires footing; so UNEXHIBITED.',
  ].join('\n');

  const resH = syncPostSendBackJudgmentLines(heliumText, {
    movedPairs: [{ pair: 'D6 vs C3', old_grade: 'CHALLENGER LINK BROKEN', new_grade: 'UNDERDETERMINED', sid: 'S1' }],
    hadSendBack: true,
  });
  assert.ok(resH.text.includes('Premise 3: SPARED (pkgRCD; superseded original UNEXHIBITED after retracted C3 collision)'));
  assert.ok(resH.text.includes('CHALLENGER CONCEDED LINKS: 2 [superseded original 3 after send-back recompute (pkgRCD)]'));
  assert.ok(resH.text.includes('CHALLENGE STANDING: COLLAPSED -- L=6 c=2'));
  assert.ok(resH.text.includes('RULING -- Challenger Premise 3 (C3) -- SPARED (pkgRCD)'));
  // Untouched broken-collision premises MUST stay UNEXHIBITED
  assert.ok(resH.text.includes('Premise 1: UNEXHIBITED (Commitment 8)'));
  assert.ok(resH.text.includes('Premise 4: UNEXHIBITED (Commitment 3)'));

  // DEF-WBI-2 edge case: already-decremented header (c=2 with 3 bullets incl. stale Premise 3) must stay c=2, NOT double-decrement to c=1
  const alreadyDecText = [
    'RESULT: DEFENDER WINS -- defender holds.',
    'CLAUSE: HELD-1 -- n=6 w=0 k=0',
    'KEYSTONE: D6 -- STANDS -- stands.',
    'DEFENSE STANDING: SELF-SUPPORTED -- L=6 c=0 -- clean.',
    'CONCEDED LINKS: 0 -- none.',
    'CHALLENGE STANDING: COLLAPSED -- L=6 c=2 -- Two premises UNEXHIBITED.',
    'CHALLENGER CONCEDED LINKS: 2 -- Counted (2):',
    'Premise 1: UNEXHIBITED (Commitment 8) -- STEP: "Davidic flesh comes through the woman"',
    'Premise 3: UNEXHIBITED (Commitment 7) -- STEP: "Genesis 24:16 joining virgin"',
    'Premise 4: UNEXHIBITED (Commitment 3) -- STEP: "the begetting excludes will of man"',
    'COLLISION POINTS',
    'D4 vs C1 (Hebrews 7:14): CHALLENGER LINK BROKEN -- POINT: P1 -- GROUND: [L1] Hebrews 7:14',
    'D5 vs C4 (John 1:13): CHALLENGER LINK BROKEN -- POINT: P3 -- GROUND: [L1] John 1:13',
    'D6 vs C3 (Isaiah 7:14): UNDERDETERMINED -- POINT: P5 -- GROUND: [L1] Isaiah 7:14',
    'RULING -- Challenger Premise 3 (C3) -- UNEXHIBITED',
    'APPLIED: the rule requires footing; so UNEXHIBITED.',
  ].join('\n');
  const resAlreadyDec = syncPostSendBackJudgmentLines(alreadyDecText, {
    movedPairs: [{ pair: 'D6 vs C3', old_grade: 'CHALLENGER LINK BROKEN', new_grade: 'UNDERDETERMINED', sid: 'S1' }],
    hadSendBack: true,
  });
  assert.ok(resAlreadyDec.text.includes('Premise 3: SPARED (pkgRCD; superseded original UNEXHIBITED after retracted C3 collision)'));
  assert.ok(resAlreadyDec.text.includes('CHALLENGER CONCEDED LINKS: 2 -- Counted (2):'), 'Already-decremented c=2 header must stay 2 (not double-decremented to 1)');
  assert.ok(resAlreadyDec.text.includes('CHALLENGE STANDING: COLLAPSED -- L=6 c=2'), 'Standing must remain COLLAPSED c=2');

  const terraText = [
    'POINTS AT ISSUE',
    'P6: D6 vs C6 -- DEFENDER: "a" -- CHALLENGER: "b" -- AT ISSUE: "c"',
    'WHOLE POSITIONS',
    'WHICH HOLDS: CHALLENGER -- DECIDES [L4]: "The angel\'s answer does not fit the proposed intervening knowing." -- WHY IT FAILS: The answer substitutes an inferred act.',
    'RESULT: CHALLENGER WINS -- broken.',
    'CLAUSE: BROKEN-1 -- n=6 w=0 k=1',
    'KEYSTONE: D6 -- BROKEN -- broken.',
    'DEFENSE STANDING: SELF-SUPPORTED -- L=6 c=0 -- ok.',
    'CONCEDED LINKS: 0 -- none.',
    'CHALLENGE STANDING: PROP-DEPENDENT -- L=6 c=1 -- ok.',
    'CHALLENGER CONCEDED LINKS: 1 -- Premise 4: UNEXHIBITED.',
    'COLLISION POINTS',
    'D6 vs C6: UNDERDETERMINED -- POINT: P6 -- GROUND: [L1] Luke 1:35',
    'DEFENDER CHAIN MARK: FOOTED -- D6 exhibits multiple prior layers, although its reading fails at P6.',
  ].join('\n');
  const resT = syncPostSendBackJudgmentLines(terraText, {
    movedPairs: [{ pair: 'D6 vs C6', old_grade: 'DEFENDER LINK BROKEN', new_grade: 'UNDERDETERMINED', sid: 'S1' }],
    hadSendBack: true,
  });
  assert.ok(resT.text.includes('WHICH HOLDS: DEFENDER -- [superseded original CHALLENGER after send-back recompute (pkgRCD)]'));
  assert.ok(resT.text.includes('[superseded prior CHALLENGER rationale after send-back recompute (pkgRCD)]'));
  assert.ok(
    resT.text.includes('although its reading fails at P6. [superseded after send-back recompute (pkgRCD): D6 is now UNDERDETERMINED; prior failure note no longer stands]'),
  );

  const solRaw = 'CONCEDED LINKS: 0 -- Premise 1: SUPPORTED. Premise 4: VOID (Commitment 6). Premise 5: SUPPORTED.';
  const cureReply = 'K-V (Premise 4): CORRECTED: NOT VOID (Commitment 6). The charge stays within the quote.';
  const edited = applyCureReplyEdits(solRaw, cureReply, [
    { rule: 'K-V', link: 'Premise 4', line: solRaw, why: 'Premise 4 ruled VOID without quote/kind', status: 'CURED', response_line: cureReply },
  ]);
  assert.ok(edited.applied_count >= 1);
  assert.ok(edited.text.includes('Premise 4: NOT VOID (cured K-V; superseded original VOID)'));
  const second = applyCureReplyEdits(edited.text, cureReply, [
    { rule: 'K-V', link: 'Premise 4', line: edited.text, why: 'Premise 4', status: 'CURED', response_line: cureReply },
  ]);
  assert.equal(second.text, edited.text, 'K-V update must be idempotent');

  assert.equal(
    isMechanicalEGateB7Contradiction({
      rule: 'E-GATE B7',
      flagged_line: 'CHALLENGER CONCEDED LINKS: 1 -- Premise 4: UNEXHIBITED',
      paired_lines: ['ANSWER CHECK: John 1:13 -- [DR3] -- MEETS -- challenger premise 4 is spared.'],
      detector_note: 'E-GATE B7: CHALLENGER CONCEDED LINKS counts Premise 4 UNEXHIBITED while ANSWER CHECK says MEETS/spared',
    }),
    true,
  );
  // DEF-WBI-1 dynamic M/M MEETS (non-hardcoded, e.g. 48/48 MEETS) returns true
  assert.equal(
    isMechanicalEGateB7Contradiction({
      rule: 'E-GATE B7',
      flagged_line: 'CHALLENGER CONCEDED LINKS: 1 -- Premise 4: UNEXHIBITED',
      paired_lines: ['TALLY TOTAL: CHAL 48/48 MEETS (0 MISSES, 0 FAILS)'],
      detector_note: '',
    }),
    true,
  );
  // DEF-WBI-1 negative test: ordinary flagged_line with "Premises 1, 2, 3, 5, 6 are spared" and empty paired_lines/detector_note MUST return false
  assert.equal(
    isMechanicalEGateB7Contradiction({
      rule: 'E-GATE B7',
      flagged_line: 'CHALLENGER CONCEDED LINKS: 1 -- Premise 4: UNEXHIBITED (John 1:13 unanswered). Premises 1, 2, 3, 5, 6 are spared.',
      paired_lines: [],
      detector_note: '',
    }),
    false,
  );
  assert.equal(isMechanicalEGateB7Contradiction({ rule: 'E-COL', flagged_line: 'D6 vs C3: CHALLENGER LINK BROKEN', detector_note: 'substantive' }), false);
  console.log('[PASS] 4. BUG-TS57-3: pkgRCD Helium C3 + Terra CHAIN MARK/WHICH HOLDS + Sol K-V NOT VOID + E-GATE B7 guard');

  // 5. BUG-TS57-4: same-grade DISAGREE catches "remains UNDERDETERMINED"
  const sg1 = isSameGradeEnforcerDisagree('E-COL', '', 'D5 vs C4 remains UNDERDETERMINED -- POINT: P3 -- GROUND: [L1] Matthew 1:20', 'UNDERDETERMINED');
  assert.equal(sg1.suppress, true);
  assert.equal(sg1.norm_judge, 'UNDERDETERMINED');
  const sg2 = isSameGradeEnforcerDisagree('E-COL', '', 'D6 vs C3 remains UNDERDETERMINED -- POINT: P6 -- GROUND: [L1] Isaiah 7:14', 'UNDERDETERMINED');
  assert.equal(sg2.suppress, true);
  const sgDiff = isSameGradeEnforcerDisagree('E-COL', '', 'D5 vs C4 remains UNDERDETERMINED -- POINT: P3', 'CHALLENGER LINK BROKEN');
  assert.equal(sgDiff.suppress, false);
  console.log('[PASS] 5. BUG-TS57-4: isSameGradeEnforcerDisagree catches "D5 vs C4 remains UNDERDETERMINED" & "D6 vs C3 remains UNDERDETERMINED"');

  // 6. BUG-TS57-6: D3 bounded 1-retry trigger (`D3_ORACLE_WITNESS`)
  const d3Hit = evaluateDebaterResendGate({ bar_pass: true, lay_flagged: false, d3_oracle_witness_missing: true });
  assert.equal(d3Hit.resend, true);
  assert.ok(d3Hit.reasons.includes('D3_ORACLE_WITNESS'));
  const d3Clean = evaluateDebaterResendGate({ bar_pass: true, lay_flagged: false, d3_oracle_witness_missing: false });
  assert.equal(d3Clean.resend, false);
  console.log('[PASS] 6. BUG-TS57-6: D3 bounded 1-retry trigger (`D3_ORACLE_WITNESS`) verified');

  // 7. Part B1..B6: All 6 audited live Enforcer & Oversight prompt fixes
  assert.equal(isElayOversightItem({ rule: 'E-LAY', right: 'RE-EVALUATE' }), true);
  assert.equal(isElayOversightItem({ rule: 'E-DSS', right: 'RE-EVALUATE' }), false);
  assert.equal(isElayOversightItem({ rule: 'E-GATE B7', right: 'RE-EVALUATE' }), false);

  const prefix = buildEnforcerSystemPrefix({ CR1: 'c1', DR1: 'd1' });
  assert.equal(prefix.split(JUDGE_ENFORCER_OPERATOR_MANTRA).length - 1, 1, 'Operator mantra must appear exactly 1x in buildEnforcerSystemPrefix');

  const enforcerPrompts = [CURE_RULE_GENERAL, ENFORCER_FOLLOWUP_RULES, JUDGE_ENFORCER_JAGR, JUDGE_ENFORCER_RULES].join('\n');
  for (const tag of ['(pkgEKN)', '(pkgEKG)', '(pkgEKL)', '(pkgKWI)', '(ruling 421)', '(ASK 506)', '(Ruling 138)', '(md_notes_rulings 392, 398)']) {
    assert.ok(!enforcerPrompts.includes(tag), `Enforcer prompts must not contain internal lab tag ${tag}`);
  }
  assert.ok(JUDGE_ENFORCER_USER_ROLE_REMINDER.includes('NEVER write DISAGREE when your RIGHT: grade is the SAME grade the judge already wrote (write AGREE instead).'));
  assert.ok(JUDGE_ENFORCER_RULES.includes('NEVER write DISAGREE when your RIGHT: grade is the SAME grade the judge already wrote (write AGREE instead).'));
  assert.ok(JUDGE_ENFORCER_RULES.includes('BEFORE the [L1] | [L2] | [L3] | [L4] proof; never end the line on OPEN.'));
  assert.ok(JUDGE_ENFORCER_RULES.includes('UPHOLD (AGREE) a DEFENDER LINK BROKEN or CHALLENGER LINK BROKEN grade'));
  assert.ok(JUDGE_ENFORCER_RULES.includes('DISAGREE with RIGHT: MISSES when an answer relies on an assumption flagged NOT STATED'));

  assert.ok(CLOSE_ENFORCER_PROMPT.includes('[L1] <one Book Ch:V>'));
  assert.ok(!CLOSE_ENFORCER_PROMPT.includes('<one sentence: why both cannot be true, or why they can>'));
  const wrapped = injectEnforcerFourLayerCoreIntoMessages([{ role: 'system', content: CLOSE_ENFORCER_PROMPT }]);
  const wrappedAgain = injectEnforcerFourLayerCoreIntoMessages(wrapped);
  assert.equal(wrappedAgain[0].content, wrapped[0].content, 'injectEnforcerFourLayerCoreIntoMessages must remain idempotent');
  console.log('[PASS] 7. Part B1..B6: All 6 audited live Enforcer & Oversight prompt fixes verified');

  // 8. Part C1..C9: Ruling 180 Items 2/12/13/14, WALL-15971, BUG-TS57-5, Commitment 14, & Ruling 171 locks
  const sheet = formatL2Sheet(
    [{ book: 'Matthew', chapter: 1, verse: 18, strongs_number: 'G4905', transliteration: 'synerchomai' }],
    [
      { strongs_number: 'G4905', transliteration: 'synerchomai', anchor_gloss: 'to   convene,  come (together).   [source: MetaV Strongs.csv <- openscriptures/strongs CC BY-SA]' },
      { strongs_number: 'G1080', transliteration: 'gennao', anchor_gloss: 'to procreate;  to regenerate. [source: MetaV Strongs.csv <- openscriptures/strongs CC BY-SA]' },
    ],
    ['G4905', 'G1080'],
    180,
  );
  assert.equal(sheet.split('[source: MetaV Strongs.csv <- openscriptures/strongs CC BY-SA]').length - 1, 1, 'Source tag must appear exactly 1x in header');
  assert.ok(!sheet.includes('LEFT OFF:'), 'Bare unserved LEFT OFF: Strong bloat must be omitted');
  assert.ok(!sheet.includes('to   convene'), 'Stray whitespace must be collapsed');
  assert.ok(sheet.includes('to convene, come (together).'));

  const oracleD3 = buildRoundUserPrompt({
    roundKey: 'D3',
    topic: 'Did Christ have a biological father?',
    dpos: "the record's reading",
    cpos: 'the standard reading',
    isOracle: true,
    rounds: { DR2: 'dr2' },
  });
  const oracleBundle = [std.dsys, oracleD3, REV50_DD_DISCIPLINE, REV50_CHAL_DD_DISCIPLINE].join('\n');
  for (const tag of ['protocol_debate_engine', 'judge_fix8', 'DG-29', 'md_notes_rulings 397 to 400', '(ruling 400)', '(operator ruling 392)', '(operator ruling 393)', '(COMMITMENT 6)']) {
    assert.ok(!oracleBundle.includes(tag), `Oracle prompt bundle must not contain internal lab tag ${tag}`);
  }
  assert.ok(!REV50_GUARDHOLD.includes('preferred from CR1 through CR4'));
  assert.ok(REV50_GUARDHOLD.includes('SIGHT-RESTRICTED GLOSS OVERRIDE'));
  assert.ok(REV50_GUARDHOLD.includes('eperchomai G1904 and episkiazo G1982 strictly under [L1] Luke 1:35'));
  assert.ok(REV50_GUARDHOLD.includes('NO INTERNAL SERVING PHRASES'));
  assert.ok(!oracleD3.includes('the served rows for that press are exhausted'));

  assert.ok(PANEL_POSTURE_PART2.includes('canon-wide census closing statement'));
  assert.ok(INTAKE_POSTURE_PART2.includes('canon-wide census closing statement'));
  assert.ok(JUDGE_ENFORCER_JAGR.includes('canon-wide census closing statement'));

  // Ruling 171 locks intact
  assert.ok(ORACLE_DEF_PHASE_WEAKNESS_CORE.includes('DEFENDER OBJECTIVE AND WEAKNESS-EXPLOITATION RULE'));
  assert.ok(ORACLE_DEF_R4_CLOSING_UPGRADE_NOTE.includes('CLOSING REMINDER TO THE PANEL'));
  assert.ok(ORACLE_CHAL_PHASE_OBJECTIVE_CORE.includes('CHALLENGER OBJECTIVE AND WEAKNESS-EXPLOITATION RULE'));
  console.log('[PASS] 8. Part C1..C9: Ruling 180 Items 2/12/13/14, WALL-15971, BUG-TS57-5, Commitment 14, & Ruling 171 intact');

  console.log('=== PHASE 67 WAVE BI (v0.72.0): ALL 8/8 CHECKS PASS ===');
}

main();
