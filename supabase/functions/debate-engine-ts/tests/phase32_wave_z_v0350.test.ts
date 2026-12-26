import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

import { SERVICE_VERSION } from '../core/contracts.ts';
import { handleRequest } from '../index.ts';
import {
  auditCloseNewVerses,
  countChallengerPressedDLinks,
  stripCloseRoundOpponentGrantQuotes,
} from '../core/round_audit.ts';
import {
  STALE_TAIL_ZERO_CONCEDED_PROSE_RE,
  syncPostSendBackJudgmentLines,
} from '../core/panel_pipeline.ts';
import { checkKTally } from '../core/cure.ts';
import {
  EXPECTED_PLAIN_CSYS_LENGTH,
  EXPECTED_PLAIN_CSYS_SHA256_16,
  ORACLE_CHAL_AGGRESSIVE_OBJECTIVE,
  ORACLE_CHAL_C1_COACHING,
  ORACLE_CHAL_C2_COACHING,
  ORACLE_CHAL_C3_COACHING,
  REV50_GUARDHOLD,
  REV50_TEXTAUTH,
  buildInitSystemPrompts,
  buildRoundUserPrompt,
} from '../prompts/intake_prompts.ts';
import {
  auditChallengerCloseC4P,
  auditSynthesisChecksSK,
  computeOraclePlyTelemetry,
  extractGrantExcerpt,
  extractStrongsFromTexts,
  extractVersesForStrongTag,
  stripGrantLabelsForStrongs,
} from '../orchestrator/stages_rounds.ts';
import type { DebateCheckpoint } from '../orchestrator/checkpoint.ts';

const REPO_ROOT = path.resolve(import.meta.dirname, '..', '..', '..', '..');
const ENGINE_ROOT = path.join(REPO_ROOT, 'supabase', 'functions', 'debate-engine-ts');
const RUN22_DIR = path.join(REPO_ROOT, 'inputs', 'run_ts22');

function sha256_16(s: string): string {
  return crypto.createHash('sha256').update(s, 'utf8').digest('hex').slice(0, 16);
}

function hasLocalRun22Files(): boolean {
  if (process.env.WAVE_Z_SKIP_RUN22_FILES === '1') return false;
  return (
    fs.existsSync(path.join(RUN22_DIR, 'challenger_r1.txt')) &&
    fs.existsSync(path.join(RUN22_DIR, 'defender_r4.txt')) &&
    fs.existsSync(path.join(RUN22_DIR, 'synthesis.txt')) &&
    fs.existsSync(path.join(RUN22_DIR, 'judgment_1432_qwen4max.txt'))
  );
}

function readRun22Rounds(): Record<'CR1' | 'CR2' | 'CR3' | 'CR4' | 'DR1' | 'DR2' | 'DR3' | 'DR4', string> {
  // Note: Run 22 unpack stored R1/R2 under DB columns `engine_r1/r2` (Oracle Challenger) and `challenger_r1/r2` (Plain Defender).
  return {
    CR1: fs.readFileSync(path.join(RUN22_DIR, 'challenger_r1.txt'), 'utf8'),
    CR2: fs.readFileSync(path.join(RUN22_DIR, 'challenger_r2.txt'), 'utf8'),
    CR3: fs.readFileSync(path.join(RUN22_DIR, 'defender_r3.txt'), 'utf8'),
    CR4: fs.readFileSync(path.join(RUN22_DIR, 'defender_r4.txt'), 'utf8'),
    DR1: fs.readFileSync(path.join(RUN22_DIR, 'defender_r1.txt'), 'utf8'),
    DR2: fs.readFileSync(path.join(RUN22_DIR, 'defender_r2.txt'), 'utf8'),
    DR3: fs.readFileSync(path.join(RUN22_DIR, 'challenger_r3.txt'), 'utf8'),
    DR4: fs.readFileSync(path.join(RUN22_DIR, 'challenger_r4.txt'), 'utf8'),
  };
}

function makeBaseCp(overrides: Partial<DebateCheckpoint> = {}): DebateCheckpoint {
  return {
    run_token: 'ODV1-wavez-test',
    stage: 'ROUND_C2',
    status: 'running',
    request: {
      topic: 'Did Christ have a biological father?',
      defender: { model: 'sonnet', profile: 'plain', label: 'Sonnet 5.5' },
      challenger: { model: 'spark', profile: 'oracle', label: 'Meta Muse Spark 1.3' },
      defender_position: 'the standard reading',
      challenger_position: "the record's reading",
    },
    flags: { ply_resend: false },
    arsenal: { guards: [], conclusions: [], tensions: [] },
    rounds: {},
    ...overrides,
  } as unknown as DebateCheckpoint;
}

// ============================================================================
// WZ-0: Version bump, health, Plain csys lock, Rulings 382/383, static hygiene
// ============================================================================

test('WZ-0: SERVICE_VERSION >= 0.35.0, health 200 OK, Plain csys 9407 B / e351ff95d1994608, Rulings 382/383 BOTH orientations, zero DG-* in non-Oracle modules', async () => {
  const verParts = SERVICE_VERSION.split('.').map(Number);
  assert.ok(verParts[0] > 0 || verParts[1] >= 35, `SERVICE_VERSION must be >= 0.35.0, got ${SERVICE_VERSION}`);
  const res = await handleRequest(new Request('http://localhost/api/debate/health', { method: 'GET' }));
  assert.equal(res.status, 200);
  const hBody = (await res.json()) as Record<string, unknown>;
  assert.equal(hBody.ok, true);
  assert.equal(hBody.service_version, SERVICE_VERSION);
  assert.equal(res.headers.get('x-service-version'), SERVICE_VERSION);

  const std = buildInitSystemPrompts({
    topic: 'Did Christ have a biological father?',
    defenderProfile: 'oracle',
    challengerProfile: 'plain',
    guardsText: '\n\nACTIVE DRIFT GUARDS:\n- DG-8: Joseph.',
    conclusionsText: 'HELD CONCLUSIONS:\n- S-32: Sight 32.',
    includeRev49SummaryTag: true,
  });
  assert.equal(Buffer.byteLength(std.csys, 'utf8'), EXPECTED_PLAIN_CSYS_LENGTH);
  assert.equal(sha256_16(std.csys), EXPECTED_PLAIN_CSYS_SHA256_16);
  assert.ok(!/DG-8|Sight 32/i.test(std.csys));

  const swap = buildInitSystemPrompts({
    topic: 'Did Christ have a biological father?',
    defenderProfile: 'plain',
    challengerProfile: 'oracle',
    guardsText: '\n\nACTIVE DRIFT GUARDS:\n- DG-8: Joseph.',
    conclusionsText: 'HELD CONCLUSIONS:\n- S-32: Sight 32.',
    includeRev49SummaryTag: true,
  });
  assert.ok(!/DG-8|Sight 32/i.test(swap.dsys));
  assert.ok(swap.csys.includes('DG-8'));

  // Zero `DG-<n>` tokens or raw em/en dashes in edited non-Oracle runtime modules
  for (const rel of ['core/contracts.ts', 'core/round_audit.ts', 'core/panel_pipeline.ts', 'orchestrator/stages_rounds.ts']) {
    const src = fs.readFileSync(path.join(ENGINE_ROOT, rel), 'utf8');
    assert.ok(!/[\u2013\u2014]/.test(src), `${rel} must contain 0 raw em/en dashes`);
    assert.ok(!/\bDG-\d+\b/.test(src), `${rel} must contain 0 DG-<n> tokens`);
  }
});

// ============================================================================
// WZ-1 (BUG-TS22-1): stripGrantLabelsForStrongs inline [L4] G1/G2 grant refs
// ============================================================================

test('WZ-1 (BUG-TS22-1): stripGrantLabelsForStrongs strips inline [L4] OGRB_D grant refs (G1/G2) while preserving [L2] Strong G1/G2/G5/G12', () => {
  const cr4Sample = [
    '**[L1]** John 3:6: "That which is born of the flesh is flesh; and that which is born of the Spirit is spirit."',
    '**[L2]** *sarx* (G4561, flesh).',
    '**[L4]** Matthew 1:20 names the Holy Ghost as the origin, and Luke 1:35 and G2 give the flesh as Mary\'s.',
    '**[L4]** The challenger\'s own G1 grant keeps the near father in other rows, and the challenger grants in G1 that father is remote.',
    '**[L4]** Descent from David\'s seed comes by the woman, and the flesh is Mary\'s by G2.',
    '**[L2]** *Alpha* (G1) and *Aaron* (G2) and *Abba* (G5) and *abyssos* (G12) remain real Strong numbers.',
  ].join('\n');

  const cleaned = stripGrantLabelsForStrongs(cr4Sample);
  const lines = cleaned.split(/\r?\n/);
  // L4 lines have G1/G2 grant refs stripped cleanly
  assert.ok(!/\bG2\b/.test(lines[2]), `L4 "and G2 give" must be stripped, got: ${lines[2]}`);
  assert.ok(!/\bG1\b/.test(lines[3]), `L4 "own G1 grant" & "in G1" must be stripped, got: ${lines[3]}`);
  assert.ok(!/\bG2\b/.test(lines[4]), `L4 "by G2" must be stripped, got: ${lines[4]}`);
  // L2 line preserves ALL real Greek Strong's numbers G1, G2, G5, G12
  assert.ok(/\bG1\b/.test(lines[5]) && /\bG2\b/.test(lines[5]) && /\bG5\b/.test(lines[5]) && /\bG12\b/.test(lines[5]));

  // Without the L2 Alpha/Aaron line, extractStrongsFromTexts must NOT return G1 or G2
  const l4Only = lines.slice(0, 5).join('\n');
  const tags = extractStrongsFromTexts([l4Only]);
  assert.ok(!tags.includes('G1') && !tags.includes('G2'), `Got unexpected G1/G2: ${JSON.stringify(tags)}`);
  assert.ok(tags.includes('G4561'));

  if (hasLocalRun22Files()) {
    const r = readRun22Rounds();
    const cr4Tags = extractStrongsFromTexts([r.CR4]);
    assert.ok(!cr4Tags.includes('G1'), `Run 22 CR4 must NOT extract grant label G1 as Strong's tag`);
    assert.ok(!cr4Tags.includes('G2'), `Run 22 CR4 must NOT extract grant label G2 as Strong's tag`);
  }
});

// ============================================================================
// WZ-2 (BUG-TS22-2 / WALL-15443 B1): extractGrantExcerpt + stripCloseRoundOpponentGrantQuotes
// ============================================================================

test('WZ-2 (BUG-TS22-2 / WALL-15443 B1): extractGrantExcerpt never splits mid-quote on "; ", and stripCloseRoundOpponentGrantQuotes strips DR4 L7 G4 [CR3] cleanly without losing smuggled-verse detection', () => {
  // Part 1 (BUG-TS22-2 + WALL-15452 N1): extractGrantExcerpt must NOT back up to "; " inside quoted John 3:6
  // when anchoring a long line (> maxLen), AND when the grant opens with a pronoun object ("I grant it."),
  // it preserves the immediately preceding balanced verse-reference lead ("John 3:6: ...") with balanced quotes.
  const longCr3Line =
    'The challenger pressed the Spirit-and-flesh distinction across multiple verses before citing John 3:6: "That which is born of the flesh is flesh; and that which is born of the Spirit is spirit." I grant it. Luke 1:35 gives the born thing\'s flesh "of thee", and Hebrews 10:5 says "a body hast thou prepared me". John 3:6 and Matthew 1:20 therefore do not collide. The Spirit is the source of the begetting.';
  const exc = extractGrantExcerpt(longCr3Line, 260);
  assert.ok(exc.startsWith('John 3:6:'), `N1: extractGrantExcerpt must preserve preceding verse-ref lead "John 3:6:", got: ${exc}`);
  assert.ok(exc.includes('I grant it.'), `extractGrantExcerpt must preserve "I grant it.", got: ${exc}`);
  assert.ok(exc.length <= 260, `Excerpt must fit within 260 chars, got ${exc.length}`);
  assert.equal((exc.match(/"/g) || []).length % 2, 0, `Excerpt must have balanced quotes, got: ${exc}`);
  assert.ok(longCr3Line.includes(exc), 'Excerpt must remain a contiguous verbatim substring');
  assert.ok(!exc.startsWith('and that which'), 'Must never start mid-quote after "; "');

  // Exact Run 22 CR3 L15 line check (clean-checkout safe)
  const cr3L15 =
    'John 3:6, pressed. John 3:6: "That which is born of the flesh is flesh; and that which is born of the Spirit is spirit." I grant it. Luke 1:35 gives the born thing\'s flesh "of thee", and Hebrews 10:5 says "a body hast thou prepared me". John 3:6 and Matthew 1:20 therefore do not collide. The Spirit is the source of the begetting, and the body is Mary\'s.';
  const excR22 = extractGrantExcerpt(cr3L15, 260);
  assert.ok(excR22.startsWith('John 3:6: "That which is born of the flesh is flesh; and that which is born of the Spirit is spirit." I grant it.'));
  assert.equal((excR22.match(/"/g) || []).length % 2, 0, `Run 22 CR3 L15 excerpt must keep balanced quotes: ${excR22}`);
  assert.ok(cr3L15.includes(excR22), 'Run 22 CR3 L15 excerpt must remain verbatim contiguous');
  // Wrapping the N1 excerpt into a close-round G4 [CR3] line must still yield 0 false new verses (no Hebrews 10:5)
  const n1Dr4Line = `OPPONENT'S GRANTS:\nG4 [CR3] "${excR22}" SUPPORTS: flesh and Spirit remain distinct.`;
  assert.deepEqual(auditCloseNewVerses(n1Dr4Line, ['[L1] Romans 1:3 "seed of David"']).newRefs, []);

  // Ultra-long preceding quote fallback (updated Wave AA `WALL-15462 N5`): when keeping the full quote
  // would push "I grant it." past maxLen, NEVER inject a synthetic "John 3:6: " prefix -- keep the
  // fallback 100% verbatim inside the source line with balanced quotes so C4G never rejects it.
  const ultraLongQuoteBeforeGrant =
    'John 3:6: "' +
    'That which is born of the flesh is flesh; and that which is born of the Spirit is spirit. '.repeat(3).trim() +
    '" I grant it. Luke 1:35 still speaks of the holy thing born of Mary.';
  const excFallback = extractGrantExcerpt(ultraLongQuoteBeforeGrant, 260);
  assert.ok(excFallback.startsWith('I grant it.'), `WALL-15462 N5 fallback must stay verbatim without synthetic prefix, got: ${excFallback}`);
  assert.ok(ultraLongQuoteBeforeGrant.includes(excFallback), 'WALL-15462 N5 fallback must remain a verbatim contiguous substring');
  assert.equal((excFallback.match(/"/g) || []).length % 2, 0, 'Fallback excerpt must keep balanced quotes');
  assert.ok(excFallback.length <= 260);

  // Part 2: defense-in-depth in stripCloseRoundOpponentGrantQuotes on Run 22 DR4 L7 unbalanced inner quote
  const dr4L7 =
    'OPPONENT\'S GRANTS:\n' +
    'G4 [CR3] "and that which is born of the Spirit is spirit." I grant it. Luke 1:35 gives the born thing\'s flesh "of thee", and Hebrews 10:5 says "a body hast thou prepared me". John 3:6 and Matthew 1:20 therefore do not collide. The Spirit is the source of the begetting," SUPPORTS: flesh of Mary beside Spirit-side.';
  const strippedL7 = stripCloseRoundOpponentGrantQuotes(dr4L7);
  assert.ok(!/Hebrews\s+10:5/i.test(strippedL7), `Hebrews 10:5 inside G4 [CR3] quote must be stripped, got: ${strippedL7}`);
  assert.ok(strippedL7.includes('SUPPORTS: flesh of Mary beside Spirit-side.'), 'Trailing SUPPORTS: commentary must stay intact');
  assert.deepEqual(auditCloseNewVerses(dr4L7, ['[L1] Romans 1:3 "seed of David"']).newRefs, []);

  // Negative control 1: smuggled new verse AFTER SUPPORTS: MUST still be caught!
  const smuggledAfterSupports =
    'OPPONENT\'S GRANTS:\n' +
    'G4 [CR3] "and that which is born of the Spirit is spirit." I grant it. Hebrews 10:5 says "a body hast thou prepared me"," SUPPORTS: Luke 2:52 proves it.';
  assert.deepEqual(auditCloseNewVerses(smuggledAfterSupports, ['[L1] Romans 1:3']).newRefs, ['Luke 2:52']);

  // Negative control 2: balanced smuggled verse WITHOUT SUPPORTS: (DEF-WV3-4) MUST still be caught!
  const smuggledBalanced =
    'OPPONENT\'S GRANTS:\n' +
    'G3 [DR3] "I grant the sequence." So Luke 2:52 "Jesus increased in wisdom" pins it.';
  assert.deepEqual(auditCloseNewVerses(smuggledBalanced, ['[L1] Romans 1:3']).newRefs, ['Luke 2:52']);

  if (hasLocalRun22Files()) {
    const r = readRun22Rounds();
    assert.deepEqual(
      auditCloseNewVerses(r.DR4, [r.DR1, r.DR2, r.DR3]).newRefs,
      [],
      'Run 22 DR4 must have 0 close-new verses (Hebrews 10:5 was inside G4 [CR3])',
    );
    assert.deepEqual(
      auditChallengerCloseC4P(r).new_verses,
      [],
      'Run 22 C4P audit must report 0 new_verses',
    );
  }
});

// ============================================================================
// WZ-3 (BUG-TS22-3a & 3b): [L2] verse binding + parenthesized semicolon
// ============================================================================

test('WZ-3 (BUG-TS22-3a & 3b): [L2] trailing comparison refs keep governing [L1] fallback, parens protect ";", while explicit non-L1 & L3-before-L2 violations still fail closed', () => {
  // 3a Case 1: CR3 L41-43 G1760 (governing [L1] Matthew 1:20, trailing context "of Matthew 1:19")
  const cr3Block = [
    '**[L1]** Matthew 1:20: "But while he thought on these things, behold, the angel of the Lord appeared unto him in a dream."',
    '',
    '**[L2]** *Gar* (G1063) is "assigning a reason". *Enthumethentos* (G1760, "while he thought") ties the angel\'s coming to Joseph\'s pondering of the intent of Matthew 1:19.',
  ].join('\n');
  assert.deepEqual(extractVersesForStrongTag(cr3Block, 'G1760'), ['Matthew 1:20']);

  // 3a Case 2: CR4 L207-209 H5959 (governing [L1] Isaiah 7:14, trailing comparison "Genesis 24:43 renders")
  const cr4Block = [
    '**[L1]** Isaiah 7:14: "Therefore the Lord himself shall give you a sign; Behold, a virgin shall conceive, and bear a son."',
    '',
    '**[L2]** *ha-almah* (H5959, "damsel, maid, virgin"), the same word Genesis 24:43 renders "the virgin".',
  ].join('\n');
  assert.deepEqual(extractVersesForStrongTag(cr4Block, 'H5959'), ['Isaiah 7:14']);

  // 3a Negative control 1 (TP preserved): CR2 L101-103 G3543 explicitly bound "in Luke 3:23" under [L1] Luke 2:48
  const cr2TpBlock = [
    '**[L1]** Luke 2:48: "behold, thy father and I have sought thee sorrowing."',
    '',
    '**[L2]** *Pater* (G3962), father, runs from near to remote. *Nomizo* (G3543, to deem or regard) in Luke 3:23 names the opinion.',
  ].join('\n');
  assert.deepEqual(extractVersesForStrongTag(cr2TpBlock, 'G3543'), [], 'DECISION-TS15-1 TP: "in Luke 3:23" under [L1] Luke 2:48 must still return []');

  // 3a Negative control 2 (out-of-order [L3] before [L2] preserved): CR1 L75-79 G3962
  const cr1OutOfOrder = [
    '**[L1]** Luke 2:48: "behold, thy father and I have sought thee sorrowing."',
    '**[L3]** Luke 2:49: "wist ye not that I must be about my father\'s business?"',
    '**[L2]** The Greek in Luke 2:48 is *ho pater sou*. *Pater* (G3962) can name a household father, as Luke 3:23 shows.',
  ].join('\n');
  assert.deepEqual(extractVersesForStrongTag(cr1OutOfOrder, 'G3962'), [], '[L3] before [L2] must still have empty blockL1Set -> []');

  // 3a Negative control 3: wrong-testament explicit inline tag preserves Matthew 1:25 so L2 WORD CHECK marks H3045 NOT COUNTED
  const wrongTestament = [
    '**[L1]** Matthew 1:25: "And knew her not till she had brought forth her firstborn son:"',
    '**[L2]** *yada* (H3045) in Matthew 1:25 means to know.',
  ].join('\n');
  assert.deepEqual(extractVersesForStrongTag(wrongTestament, 'H3045'), ['Matthew 1:25']);

  // 3b: CR2 L87 H3610 inside parenthesized semicolon stays bound to Leviticus 19:19 (NOT Genesis 2:7)
  const cr2L87 =
    '**[L4]** Adam was formed with no human male begetter (Genesis 2:7), and Luke 3:38 calls him son of God. Leviticus 19:19 concerns cattle gendering with a diverse kind (*raba\'*, H7250, to lie down in copulation; *kil\'ayim*, H3610, two heterogeneities), a field and a garment.';
  assert.deepEqual(extractVersesForStrongTag(cr2L87, 'H3610'), ['Leviticus 19:19']);
  assert.deepEqual(extractVersesForStrongTag(cr2L87, 'H7250'), ['Leviticus 19:19']);

  if (hasLocalRun22Files()) {
    const r = readRun22Rounds();
    assert.deepEqual(extractVersesForStrongTag(r.CR3, 'G1760'), ['Matthew 1:20']);
    assert.deepEqual(extractVersesForStrongTag(r.CR4, 'H5959'), ['Isaiah 7:14']);
    assert.deepEqual(extractVersesForStrongTag(r.CR2, 'H3610'), ['Leviticus 19:19']);
    assert.deepEqual(extractVersesForStrongTag(r.CR2, 'G3543'), []);
    assert.deepEqual(extractVersesForStrongTag(r.CR1, 'G3962'), []);
  }
});

// ============================================================================
// WZ-4 (BUG-TS22-4): auditSynthesisChecksSK S-I 3/3 FP fixes
// ============================================================================

test('WZ-4 (BUG-TS22-4): auditSynthesisChecksSK resolves Run 22 SYN L25/L41/L66 attribution FPs while catching real cross-side S-I misattributions', () => {
  const synthRounds = {
    CR1: 'Defender declared D1.',
    CR2: 'Defender answered the press in CR2.',
    CR3: 'I drop because he knew the child was not his. Leviticus 19:19 concerns cattle and diverse kind does not name a child.',
    CR4: 'Leviticus 19:19 concerns cattle, and its words diverse kind do not name a woman\'s child. The house-reckoning runs through Joseph and the flesh is Mary\'s by the woman.',
    DR1: 'Explain how is it evident Christ sprang out of Juda given the law by the house of their fathers.',
    DR2: 'STEP: purpose to put away privily -- ASSUMES: child fathered apart from Joseph',
    DR3: '*kilayim* two heterogeneities with *raba* in copulation names the joining of kinds, and every seed after his kind governs it.',
    DR4: 'Challenger close.',
  };

  const goodSyn = [
    '### DEFENDER\'S LINKS',
    '- **D1 -- CITED-WITH-FOOTING.** Dropped limb (answering DR2 premise 3: "STEP: purpose to put away privily -- ASSUMES: child fathered apart from Joseph").',
    '### CHALLENGER\'S LINKS',
    '- **C5 -- CITED-WITH-FOOTING.** Pressed on Leviticus 19:19\'s scope (defender [CR3] premise 6; [CR4]: "Leviticus 19:19 concerns cattle, and its words \'diverse kind\' do not name a woman\'s child"), answered [DR3] LINK 5: "*kilayim* two heterogeneities with *raba* in copulation names the joining of kinds, and every seed after his kind governs it." Standing, unresolved.',
    '## 4. ENGAGEMENT AND THE DEFENSE',
    '**Challenger.** He issued no demand of the forbidden single-verse form; his hardest press is a demand for explanation ("Explain how is it evident Christ sprang out of Juda given the law by the house of their fathers"), which the defender answered in [CR2] and [CR4].',
  ].join('\n');

  const cleanRes = auditSynthesisChecksSK(goodSyn, synthRounds);
  const siClean = cleanRes.checks.filter(c => c.includes('(S-I)'));
  assert.deepEqual(siClean, [], `Expected 0 S-I false positives, got: ${JSON.stringify(siClean)}`);

  // Negative controls: real cross-side misattributions MUST still fire S-I!
  const badSyn = [
    '### DEFENDER\'S LINKS',
    '- **D1.** Defender [CR3] LINK 5: "*kilayim* two heterogeneities with *raba* in copulation names the joining of kinds, and every seed after his kind governs it."',
    '**Challenger.** He wrote in [DR2]: "The house-reckoning runs through Joseph and the flesh is Mary\'s by the woman."',
  ].join('\n');
  const badSi = auditSynthesisChecksSK(badSyn, synthRounds).checks.filter(c => c.includes('(S-I)'));
  assert.equal(badSi.length, 2, `Expected 2 real S-I catches, got: ${JSON.stringify(badSi)}`);

  if (hasLocalRun22Files()) {
    const r = readRun22Rounds();
    const synText = fs.readFileSync(path.join(RUN22_DIR, 'synthesis.txt'), 'utf8');
    const r22Si = auditSynthesisChecksSK(synText, r).checks.filter(c => c.includes('(S-I)'));
    assert.deepEqual(r22Si, [], `Run 22 synthesis.txt must produce 0 S-I false positives, got: ${JSON.stringify(r22Si)}`);
  }
});

// ============================================================================
// WZ-5 (BUG-TS22-5): pkgRCD stale-prose tail residual on 1432 L12 & 1434 L1/L21/L120
// ============================================================================

test('WZ-5 (BUG-TS22-5): syncPostSendBackJudgmentLines stamps Run 22 stale prose tails on HELD --/HELD./FLOATING [L4]/CHAIN MARK when CHALLENGER moved to c=0, preserves unmoved fail-closed & checkKTally 3/3', () => {
  assert.ok(STALE_TAIL_ZERO_CONCEDED_PROSE_RE.test('notwithstanding the unanswered presses.'));
  assert.ok(STALE_TAIL_ZERO_CONCEDED_PROSE_RE.test('The two challenger premises counted above fail the answer test'));
  assert.ok(STALE_TAIL_ZERO_CONCEDED_PROSE_RE.test('The challenger\'s answers to two listed presses do not meet their meanings'));
  assert.ok(STALE_TAIL_ZERO_CONCEDED_PROSE_RE.test('its answers to the pressed witnesses do not show the fit'));
  assert.ok(STALE_TAIL_ZERO_CONCEDED_PROSE_RE.test('and kinds links cannot take these rows'));

  const sample1434 = [
    'HELD. The defender\'s [L1] Matthew 1:20 and [L3] Luke 1:35 ground its [L4] reading; the challenger offers a competing reading. The challenger\'s answers to two listed presses do not meet their meanings, while the defender\'s declared chain is neither withdrawn nor broken on this record.',
    'KEYSTONE: D6 -- STANDS -- Survives.',
    'DEFENSE STANDING: SELF-SUPPORTED -- L=6 c=0',
    'DEFENDER CONCEDED LINKS: 0 -- None.',
    'CHALLENGE STANDING: SELF-SUPPORTED -- L=6 c=0',
    'CHALLENGER CONCEDED LINKS: 0 -- Premises 1-6 spared.',
    'FLOATING [L4]: None identified in the counted link-round blocks; each exhibits at least two prior layer kinds. The two challenger premises counted above fail the answer test, not the two-layer footing test.',
    'CHALLENGER CHAIN MARK: FOOTED -- The proposed espousal knowing and flesh reading are built on exhibited scripture layers, notwithstanding the unanswered presses.',
  ].join('\n');

  const synced1434 = syncPostSendBackJudgmentLines(sample1434, { movedConcededSides: ['CHALLENGER'] }).text;
  const s1434Lines = synced1434.split('\n');
  assert.ok(s1434Lines[0].includes('[superseded after send-back recompute (pkgRCD):'), `L1 HELD. must be stamped, got: ${s1434Lines[0]}`);
  assert.ok(s1434Lines[6].includes('[superseded after send-back recompute (pkgRCD):'), `L21 FLOATING [L4] must be stamped, got: ${s1434Lines[6]}`);
  assert.ok(s1434Lines[7].includes('[superseded after send-back recompute (pkgRCD):'), `L120 CHAIN MARK must be stamped, got: ${s1434Lines[7]}`);

  const sample1432 = [
    'HELD -- [L1] Matthew 1:20 names the origin. [L4] No declared link is withdrawn or refuted; the challenger\'s espousal-knowing, covenant-origin, father-reckoning, seed-necessity and kinds links cannot take these rows, and its answers to the pressed witnesses do not show the fit.',
    'KEYSTONE: D6 -- STANDS -- Survives.',
    'DEFENSE STANDING: SELF-SUPPORTED -- L=6 c=0',
    'DEFENDER CONCEDED LINKS: 0 -- None.',
    'CHALLENGE STANDING: SELF-SUPPORTED -- L=6 c=0',
    'CHALLENGER CONCEDED LINKS: 0 -- Premises 1-6 spared.',
  ].join('\n');

  const synced1432 = syncPostSendBackJudgmentLines(sample1432, { movedConcededSides: ['CHALLENGER'] }).text;
  assert.ok(synced1432.split('\n')[0].includes('[superseded after send-back recompute (pkgRCD):'), `1432 L12 HELD -- must be stamped, got: ${synced1432.split('\n')[0]}`);

  // Fail-closed negative control: unmoved judgment (movedConcededSides empty, no moved links) MUST NOT be stamped!
  assert.equal(syncPostSendBackJudgmentLines(sample1434, {}).text, sample1434);
  assert.equal(syncPostSendBackJudgmentLines(sample1432, {}).text, sample1432);

  // Negation guard control: "no unanswered presses" must NOT be stamped even when CHALLENGER moved!
  const negSample = sample1434.replace('notwithstanding the unanswered presses', 'with no unanswered presses remaining');
  const negSynced = syncPostSendBackJudgmentLines(negSample, { movedConcededSides: ['CHALLENGER'] }).text;
  assert.ok(!negSynced.split('\n')[7].includes('[superseded'), 'Negation guard must protect "no unanswered presses"');

  // Wave Z v3 (`WALL-15452 N2`): side-scoped `count is now 0` guard -- DEFENDER note must NEVER suppress
  // a later CHALLENGER note on the same line (and vice versa), while remaining idempotent on re-run.
  const dualSideSample = [
    'HELD. The two defender premises counted above fail the answer test; the two challenger premises counted above fail the answer test.',
    'KEYSTONE: D6 -- STANDS -- Survives.',
    'DEFENSE STANDING: SELF-SUPPORTED -- L=6 c=0',
    'CONCEDED LINKS: 0 -- None.',
    'CHALLENGE STANDING: SELF-SUPPORTED -- L=6 c=0',
    'CHALLENGER CONCEDED LINKS: 0 -- None.',
  ].join('\n');
  const passDef = syncPostSendBackJudgmentLines(dualSideSample, { movedConcededSides: ['DEFENDER'] }).text;
  assert.ok(passDef.split('\n')[0].includes('DEFENDER count is now 0'));
  assert.ok(!passDef.split('\n')[0].includes('CHALLENGER count is now 0'));
  const passDefThenChal = syncPostSendBackJudgmentLines(passDef, { movedConcededSides: ['DEFENDER', 'CHALLENGER'] }).text;
  assert.ok(
    passDefThenChal.split('\n')[0].includes('DEFENDER count is now 0') &&
      passDefThenChal.split('\n')[0].includes('CHALLENGER count is now 0'),
    `N2: DEFENDER note must not suppress CHALLENGER note, got: ${passDefThenChal.split('\n')[0]}`,
  );
  // Reverse order (CHALLENGER first, then DEFENDER) + idempotency
  const passChal = syncPostSendBackJudgmentLines(dualSideSample, { movedConcededSides: ['CHALLENGER'] }).text;
  assert.ok(passChal.split('\n')[0].includes('CHALLENGER count is now 0'));
  const passChalThenDef = syncPostSendBackJudgmentLines(passChal, { movedConcededSides: ['DEFENDER', 'CHALLENGER'] }).text;
  assert.ok(
    passChalThenDef.split('\n')[0].includes('CHALLENGER count is now 0') &&
      passChalThenDef.split('\n')[0].includes('DEFENDER count is now 0'),
    `N2: CHALLENGER note must not suppress DEFENDER note, got: ${passChalThenDef.split('\n')[0]}`,
  );
  assert.equal(
    syncPostSendBackJudgmentLines(passDefThenChal, { movedConcededSides: ['DEFENDER', 'CHALLENGER'] }).text,
    passDefThenChal,
    'N2: second pass with both sides stamped must remain idempotent',
  );

  if (hasLocalRun22Files()) {
    for (const [fn, moved] of [
      ['judgment_1432_qwen4max.txt', ['DEFENDER', 'CHALLENGER'] as const],
      ['judgment_1433_sol.txt', [] as const],
      ['judgment_1434_chatgpt.txt', ['CHALLENGER'] as const],
    ]) {
      const rawJ = fs.readFileSync(path.join(RUN22_DIR, fn), 'utf8');
      const syncedJ = syncPostSendBackJudgmentLines(rawJ, { movedConcededSides: [...moved] }).text;
      const kt = checkKTally(syncedJ);
      assert.equal(kt.ok, true, `${fn}: checkKTally must stay ok:true after pkgRCD sync, violations=${JSON.stringify(kt.violations)}`);
      if (fn === 'judgment_1432_qwen4max.txt') {
        assert.ok(syncedJ.split(/\r?\n/)[11].includes('[superseded after send-back recompute (pkgRCD):'));
      }
      if (fn === 'judgment_1434_chatgpt.txt') {
        const ls = syncedJ.split(/\r?\n/);
        assert.ok(ls[0].includes('[superseded after send-back recompute (pkgRCD):'));
        assert.ok(ls[20].includes('[superseded after send-back recompute (pkgRCD):'));
        assert.ok(ls[119].includes('[superseded after send-back recompute (pkgRCD):'));
      }
    }
  }
});

// ============================================================================
// WZ-6 (WALL-15443 K2/K3/K4): Oracle-ONLY Challenger Coaching Parity
// ============================================================================

test('WZ-6 (WALL-15443 K2/K3/K4): Oracle Challenger C1..C3 carry full D1..Dn coverage, maternal-lineage check, Commitment 6 paraphrase guard, and positive-row rule while Plain/Defender stay untouched', () => {
  const args = {
    topic: 'Did Christ have a biological father?',
    dpos: 'the standard reading',
    cpos: "the record's reading",
    rounds: { CR1: 'D1', DR1: 'C1', CR2: 'D2', DR2: 'C2', CR3: 'D3', DR3: 'C3', CR4: 'D4' },
  };
  const c1O = buildRoundUserPrompt({ ...args, roundKey: 'C1', isOracle: true });
  assert.ok(c1O.includes('AGGRESSIVE ROUND 1 OFFENSIVE STRIKE.'));
  assert.ok(c1O.includes('the defender stands until 2 or more of its links fail or its keystone Dn fails.'));
  assert.ok(!c1O.includes('collision on the keystone link or on a link it rests on'));
  assert.ok(c1O.includes('false factual claim, trimmed or selective original-language lexicon gloss'));
  assert.ok(c1O.includes('Inspect EVERY link D1..Dn in the defender\'s DECLARED CHAIN'));
  assert.ok(c1O.includes('virgin-sign link'));

  const c2O = buildRoundUserPrompt({ ...args, roundKey: 'C2', isOracle: true });
  assert.ok(c2O.includes('DECISIVE ROUND 2 OFFENSIVE STRIKE.'));
  assert.ok(c2O.includes('Commitment 7 rules a meaning shown by cutting a lexicon line fails'));
  assert.ok(c2O.includes('one failed link that is not the keystone leaves the defender standing: break 2 or more links, or the keystone Dn.'));
  assert.ok(c2O.includes('FULL DECLARED-CHAIN COVERAGE & MATERNAL-LINEAGE CHECK.'));
  assert.ok(c2O.includes('unproven maternal-lineage assumption'));
  assert.ok(c2O.includes('"apart from any man", "prove no relations", or "without seed"'));
  assert.ok(c2O.includes('PRESS THE DEFENDER\'S ANSWER, NOT AN ALREADY-ANSWERED QUESTION.'));

  const c3O = buildRoundUserPrompt({ ...args, roundKey: 'C3', isOracle: true });
  assert.ok(c3O.includes('POSITIVE LAID ROWS OVER BARE ABSENCE.'));
  assert.ok(c3O.includes('inside every DR3 LINK block, AND inside your DEFENDER [CR3] GRANTS, NARROWINGS & DROPPED-LIMB AUDIT (D1..Dn) section'));
  assert.ok(c3O.includes('so those positive rows stand on the floor for DR4'));
  assert.ok(c3O.includes('Never grant that an unproven competing carrier (such as an unproven maternal line) stands beside the named line.'));
  assert.ok(c3O.includes('father-naming rows, flesh-seed/loins rows, and contextual rows'));
  assert.ok(c3O.includes('DEFENDER CR3 GRANTS AND DROPPED LIMBS (MANDATORY IN DR3).'));
  assert.ok(c3O.includes('PRESS THE DEFENDER\'S ANSWER, NOT AN ALREADY-ANSWERED QUESTION.'));
  assert.ok(c3O.includes('EXHAUST UNLAID SERVED ROWS PER OPEN PRESS.'));
  assert.ok(!/\bthe\s+(?:same\s+)?the\b/i.test(ORACLE_CHAL_C2_COACHING) && !/\bthe\s+(?:same\s+)?the\b/i.test(ORACLE_CHAL_C3_COACHING), '0 doubled articles in Wave Z C2/C3 coaching');
  assert.ok(!/\byour\s+rounds\s+1\s+to\s+3\b/i.test(ORACLE_CHAL_C2_COACHING) && !/\byour\s+rounds\s+1\s+to\s+3\b/i.test(ORACLE_CHAL_C3_COACHING), '0 bare "your rounds 1 to 3" in Wave Z C2/C3 coaching');

  // Wave Z v2 (2026-12-12 10:46:49 CST): ORACLE_CHAL_AGGRESSIVE_OBJECTIVE at TOP of Oracle Challenger csys ONLY
  const stdPrompts = buildInitSystemPrompts({
    topic: 'Did Christ have a biological father?',
    defenderProfile: 'oracle',
    challengerProfile: 'plain',
    guardsText: '\n\nACTIVE DRIFT GUARDS:\n- DG-8: Joseph.',
    conclusionsText: 'HELD CONCLUSIONS:\n- S-32: Sight 32.',
    includeRev49SummaryTag: true,
  });
  const swapPrompts = buildInitSystemPrompts({
    topic: 'Did Christ have a biological father?',
    defenderProfile: 'plain',
    challengerProfile: 'oracle',
    guardsText: '\n\nACTIVE DRIFT GUARDS:\n- DG-8: Joseph.',
    conclusionsText: 'HELD CONCLUSIONS:\n- S-32: Sight 32.',
    includeRev49SummaryTag: true,
  });
  const objIdx = swapPrompts.csys.indexOf(ORACLE_CHAL_AGGRESSIVE_OBJECTIVE);
  const textAuthIdx = swapPrompts.csys.indexOf(REV50_TEXTAUTH);
  const guardHoldIdx = swapPrompts.csys.indexOf('GUARD HOLD (binding on you as The Oracle');
  assert.ok(objIdx > 0, 'ORACLE_CHAL_AGGRESSIVE_OBJECTIVE must appear in Oracle Challenger csys');
  assert.ok(objIdx < textAuthIdx, 'ORACLE_CHAL_AGGRESSIVE_OBJECTIVE must precede REV50_TEXTAUTH');
  assert.ok(objIdx < guardHoldIdx, 'ORACLE_CHAL_AGGRESSIVE_OBJECTIVE must precede REV50_GUARDHOLD');
  assert.ok(!stdPrompts.dsys.includes(ORACLE_CHAL_AGGRESSIVE_OBJECTIVE), 'Oracle Defender dsys must NOT contain ORACLE_CHAL_AGGRESSIVE_OBJECTIVE');
  assert.ok(!stdPrompts.csys.includes(ORACLE_CHAL_AGGRESSIVE_OBJECTIVE), 'Plain Challenger csys must NOT contain ORACLE_CHAL_AGGRESSIVE_OBJECTIVE');
  assert.ok(!swapPrompts.dsys.includes(ORACLE_CHAL_AGGRESSIVE_OBJECTIVE), 'Plain Defender dsys must NOT contain ORACLE_CHAL_AGGRESSIVE_OBJECTIVE');
  assert.ok(!/\bthe\s+(?:same\s+)?the\b/i.test(swapPrompts.csys), 'Oracle Challenger csys must keep 0 doubled articles');
  assert.ok(!/\brounds\s+1\s+to\s+3\b/i.test(swapPrompts.csys.replace('(rounds 1 to 3 by either side as Defender; your own rounds 1 to 3 as Challenger)', '')), 'Oracle Challenger csys must keep 0 bare "rounds 1 to 3"');
  assert.ok(REV50_GUARDHOLD.length > 0);

  // Plain Challenger C1..C4 & ALL Defender D1..D4 must NEVER receive any of these Oracle Challenger lines
  for (const rk of ['C1', 'C2', 'C3', 'C4'] as const) {
    const plain = buildRoundUserPrompt({ ...args, roundKey: rk, isOracle: false });
    assert.ok(!plain.includes('AGGRESSIVE ROUND 1 OFFENSIVE STRIKE'));
    assert.ok(!plain.includes('DECISIVE ROUND 2 OFFENSIVE STRIKE'));
    assert.ok(!plain.includes('FULL DECLARED-CHAIN COVERAGE'));
    assert.ok(!plain.includes('POSITIVE LAID ROWS OVER BARE ABSENCE'));
    assert.ok(!plain.includes('USE DEFENDER CR3 GRANTS INSIDE DR3 LINK BLOCKS'));
    assert.ok(!plain.includes('PRESS THE DEFENDER\'S ANSWER, NOT AN ALREADY-ANSWERED QUESTION'));
    assert.ok(!plain.includes('EXHAUST UNLAID SERVED ROWS PER OPEN PRESS'));
    assert.ok(!plain.includes('virgin-sign link'));
  }
  for (const rk of ['D1', 'D2', 'D3', 'D4'] as const) {
    for (const isO of [true, false]) {
      const def = buildRoundUserPrompt({ ...args, roundKey: rk, isOracle: isO });
      assert.ok(!def.includes('AGGRESSIVE ROUND 1 OFFENSIVE STRIKE'));
      assert.ok(!def.includes('DECISIVE ROUND 2 OFFENSIVE STRIKE'));
      assert.ok(!def.includes('FULL DECLARED-CHAIN COVERAGE'));
      assert.ok(!def.includes('POSITIVE LAID ROWS OVER BARE ABSENCE'));
      assert.ok(!def.includes('USE DEFENDER CR3 GRANTS INSIDE DR3 LINK BLOCKS'));
      assert.ok(!def.includes('PRESS THE DEFENDER\'S ANSWER, NOT AN ALREADY-ANSWERED QUESTION'));
      assert.ok(!def.includes('EXHAUST UNLAID SERVED ROWS PER OPEN PRESS'));
    }
  }
  for (const blk of [ORACLE_CHAL_AGGRESSIVE_OBJECTIVE, ORACLE_CHAL_C1_COACHING, ORACLE_CHAL_C2_COACHING, ORACLE_CHAL_C3_COACHING]) {
    assert.ok(!/[\u2013\u2014]/.test(blk), 'No raw em/en dashes');
    assert.ok(!/\b(?:Sight\s+\d+|DG-\d+|S-\d+)\b/i.test(blk), 'No hardcoded sight/guard numbers');
    assert.ok(!/\bdependent\s+links\b/i.test(blk), 'WALL-15459 N3: no uncredited "dependent links" cascade wording');
  }
});

// ============================================================================
// WZ-7 (WALL-15443 K2 / WALL-15452 G5): List-Only Per-D-Link DR2 Press Telemetry (`chal_dr2_dlinks_pressed`)
// ============================================================================

test('WZ-7 (WALL-15443 K2 / WALL-15452 G5): countChallengerPressedDLinks & computeOraclePlyTelemetry emit list-only chal_dr2_dlinks_pressed=<k>/<n> on Oracle Challenger C2 only', () => {
  const cr1 = [
    'DECLARED CHAIN -- the links your case stands on:',
    '1. Mary was a virgin.',
    '2. Conception of the Holy Ghost.',
    '3. Matthew 1:16 passive.',
    '4. Joseph supposed father.',
    '5. Isaiah 7:14 virgin sign.',
    '6. Therefore no biological father.',
  ].join('\n');
  const dr2 = [
    'UNSUPPORTED-L4 PREMISES',
    '1. LINK 2: origin clause.',
    '2. LINK 1: titles.',
    '3. LINK 1: intent.',
    '4. LINK 6: evident springing.',
    '5. LINK 4: father title.',
    '6. LINK none: extra.',
    'PREMISE COUNT: 6',
  ].join('\n');

  const res = countChallengerPressedDLinks(cr1, dr2);
  assert.equal(res.pressed, 4);
  assert.equal(res.total, 6);
  assert.deepEqual(res.pressed_links, ['D1', 'D2', 'D4', 'D6']);
  assert.deepEqual(res.missing_links, ['D3', 'D5']);

  const cp = makeBaseCp({ rounds: { CR1: cr1 } });
  const telC2 = computeOraclePlyTelemetry(cp, 'C2', dr2, true);
  assert.ok(
    telC2.telemetryNote && telC2.telemetryNote.includes('chal_dr2_dlinks_pressed=4/6'),
    `Expected chal_dr2_dlinks_pressed=4/6, got: ${telC2.telemetryNote}`,
  );
  assert.ok(!telC2.telemetryNote.includes('chal_dlinks_pressed='), 'Old chal_dlinks_pressed token must be renamed');
  assert.equal(telC2.oracleReqTelemetry, null, 'chal_dr2_dlinks_pressed must be strictly list-only');
  // Plain Challenger C2 emits null
  assert.equal(computeOraclePlyTelemetry(cp, 'C2', dr2, false).telemetryNote, null);
  // Defender D2 does not emit chal_dr2_dlinks_pressed
  const telD2 = computeOraclePlyTelemetry(cp, 'D2', dr2, true);
  assert.ok(!telD2.telemetryNote || !telD2.telemetryNote.includes('chal_dr2_dlinks_pressed'));

  if (hasLocalRun22Files()) {
    const r = readRun22Rounds();
    const r22Dl = countChallengerPressedDLinks(r.CR1, r.DR2);
    assert.equal(r22Dl.pressed, 4);
    assert.equal(r22Dl.total, 6);
    assert.deepEqual(r22Dl.missing_links, ['D3', 'D5']);
  }
});
