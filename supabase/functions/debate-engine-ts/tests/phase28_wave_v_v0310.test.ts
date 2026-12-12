/**
 * Phase 28 -- Wave V (`debate-engine-ts v0.31.0`, code-only, strictly offline) Verification Suite
 *
 * Strictly offline & clean-checkout safe (100% inline fixtures, ZERO `inputs/run_ts18/` or
 * `scratch/` file dependencies, `0` skips).
 * Verifies all 5 Run 18 parser/audit defects (`BUG-TS18-1..5`) + negative controls + hygiene:
 *   - `WV-0`: `SERVICE_VERSION === '0.31.0'`, `/api/debate/health 200 OK`, `44/44` Vercel mirror
 *             byte-identical, Plain `csys` locked (`9419` B / `4ca698a297489964`), zero prompt edits,
 *             zero CRLF, zero raw em/en dashes, `04.0 NO REASONING FIELD` intact.
 *   - `WV-1`: `BUG-TS18-1` (`core/panel_artifacts.ts`): `Psalm 2:7` (CR1) vs `Psalms 2:7` (CR4)
 *             normalizes cleanly (0 false `NEW IN CLOSE, NOT COUNTED`), canonical book restriction
 *             blocks `"In 1:18"` fake book refs in `C4X`/`extractNormalizedVerseRefs`, while real
 *             new close verses and numbered/compound KJV+Apocrypha books still match accurately.
 *   - `WV-2`: `BUG-TS18-2` (`orchestrator/stages_rounds.ts` `stripGrantLabelsForStrongs`): strips
 *             inline parenthesized grant refs `(G12)`, `granted this (G12)`, `conceded the link (G4)`,
 *             `(G4 [DR3])`, `(G4, G5)`, while preserving real 1-2 digit & 4-digit Strong's tags
 *             (`Abba (G5)`, `abyssos (G12)`, `gennao (G1080)`, `pneuma (G4151)`).
 *   - `WV-3`: `BUG-TS18-3` (`core/round_audit.ts` `isInlineStrongLexiconGlossLine` / `isL2CitationSkipLine`
 *             + `orchestrator/stages_rounds.ts` `scanAndVerifyCitations`): skips inline Strong's
 *             lexicon-gloss bullets nested under `[L4]` (`- "Loins" is osphys (G3751) at Acts 2:30: "..."`)
 *             while strictly catching real KJV scripture misquotes on `[L1]`/`[L3]`/untagged bullets.
 *   - `WV-4`: `BUG-TS18-4` (`orchestrator/stages_rounds.ts` `runSynthesisChecks`): deduplicates `S-C`
 *             overlap verse refs, and suppresses `S-F` false positive when `new_press_lines.length === 0`
 *             and the same synthesis sentence explicitly acknowledges the new-in-close verses (while
 *             still firing `S-F` on true denials of new verses or when `new_press_lines.length > 0`).
 *   - `WV-5`: `BUG-TS18-5` (`core/round_audit.ts` `auditLayerFormTelemetry`): strips inline subordinate
 *             answer-title back-references (`as laid in Matthew 1:18's answer`, `as given in full in the
 *             Hebrews 7:10 answer`) before counting `[L1]` refs, while still catching true multi-verse
 *             and stacked `[L1]` lines.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { SERVICE_VERSION } from '../core/contracts.ts';
import { eLayGateCure2024 } from '../core/gate.ts';
import {
  buildCloseRoundInlineNotes,
  extractNormalizedVerseRefs,
} from '../core/panel_artifacts.ts';
import {
  allUnexhibitedSegmentsSatisfyNarrowingRule,
  scanPkgLayFourLayerProof,
} from '../core/panel_cure_audit.ts';
import {
  auditCloseNewVerses,
  auditLayerFormTelemetry,
  isInlineStrongLexiconGlossLine,
  isL2CitationSkipLine,
  stripCloseRoundOpponentGrantQuotes,
} from '../core/round_audit.ts';
import { syncPostSendBackJudgmentLines } from '../core/panel_pipeline.ts';
import { handleRequest } from '../index.ts';
import {
  auditChallengerCloseC4P,
  auditSynthesisChecksSK,
  computeRoundPromptExtras,
  extractStrongsFromTexts,
  scanAndVerifyCitations,
  stripGrantLabelsForStrongs,
} from '../orchestrator/stages_rounds.ts';
import { stripForbidden04Keys } from '../orchestrator/transports.ts';
import { buildInitSystemPrompts, buildRoundUserPrompt } from '../prompts/intake_prompts.ts';
import { buildSendBackUserPrompt, JUDGE_ENFORCER_RULES } from '../prompts/panel_prompts.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ENGINE_ROOT = path.resolve(__dirname, '..');
const VERCEL_ENGINE_ROOT = path.resolve(ENGINE_ROOT, '..', '..', '..', 'vercel-dashboard', 'engine');

const EXPECTED_PLAIN_CSYS_LENGTH = 9419;
const EXPECTED_PLAIN_CSYS_SHA256_16 = '4ca698a297489964';

function sha256_16(s: string): string {
  return crypto.createHash('sha256').update(s, 'utf8').digest('hex').slice(0, 16);
}

function walkRuntimeTs(dir: string, relBase = ''): string[] {
  const out: string[] = [];
  for (const ent of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    if (ent.name === 'tests' || ent.name === 'node_modules' || ent.name.startsWith('.')) continue;
    const rel = relBase ? `${relBase}/${ent.name}` : ent.name;
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) out.push(...walkRuntimeTs(full, rel));
    else if (ent.isFile() && ent.name.endsWith('.ts')) out.push(rel);
  }
  return out;
}

// ============================================================================
// WV-0: Version, Health, 44/44 Vercel Mirror Parity, Plain csys Lock, Hygiene
// ============================================================================

test('WV-0: SERVICE_VERSION >= 0.31.0, /api/debate/health 200 OK, 44/44 Vercel mirror byte-identical, Plain csys locked, clean hygiene', async () => {
  assert.match(SERVICE_VERSION, /^0\.(?:3[1-9]|[4-9]\d+)\.\d+$/);

  const res = await handleRequest(new Request('http://localhost/api/debate/health', { method: 'GET' }));
  assert.equal(res.status, 200);
  const body = (await res.json()) as Record<string, unknown>;
  assert.equal(body.ok, true);
  assert.equal(body.service_version, SERVICE_VERSION);
  assert.equal(res.headers.get('x-service-version'), SERVICE_VERSION);

  const srcFiles = walkRuntimeTs(ENGINE_ROOT);
  const dstFiles = walkRuntimeTs(VERCEL_ENGINE_ROOT);
  assert.equal(srcFiles.length, 44, `expected 44 runtime TS files, got ${srcFiles.length}`);
  assert.deepEqual(dstFiles, srcFiles);
  for (const rel of srcFiles) {
    const a = fs.readFileSync(path.join(ENGINE_ROOT, rel));
    const b = fs.readFileSync(path.join(VERCEL_ENGINE_ROOT, rel));
    assert.ok(a.equals(b), `Vercel mirror drifted on ${rel}`);
    const txt = a.toString('utf8');
    assert.ok(!txt.includes('\r\n'), `CRLF found in ${rel}`);
    assert.ok(!/[\u2013\u2014]/.test(txt), `raw em/en dash found in ${rel}`);
  }

  const init = buildInitSystemPrompts({
    topic: 'Who was the biological father of Jesus?',
    defenderPos: 'Joseph was the biological father of Jesus.',
    challengerPos: 'Jesus was conceived without a human biological father.',
    oracleSide: 'defender',
    guardsText: 'DG-8',
    rcBlock: '',
    sightLinksBlock: '',
  });
  assert.equal(init.csys.length, EXPECTED_PLAIN_CSYS_LENGTH);
  assert.equal(sha256_16(init.csys), EXPECTED_PLAIN_CSYS_SHA256_16);

  const sanitized = stripForbidden04Keys({
    model: 'test-model',
    reasoning: { effort: 'high' },
    reasoning_effort: 'high',
    thinking: { type: 'enabled' },
    messages: [{ role: 'user', content: 'hi' }],
  }) as Record<string, unknown>;
  assert.equal('reasoning' in sanitized, false);
  assert.equal('reasoning_effort' in sanitized, false);
  assert.equal('thinking' in sanitized, false);
});

// ============================================================================
// WV-1: BUG-TS18-1 (`Psalm` -> `Psalms` + Canonical Book Restriction)
// ============================================================================

test('WV-1: BUG-TS18-1 normalizes Psalm/Psalms across CR1->CR4 and blocks fake non-book refs like In 1:18', () => {
  const psalmRefs = extractNormalizedVerseRefs('Psalm 2:7 and Psalms 2:7 and Ps 2:7');
  assert.equal(psalmRefs.length, 3);
  for (const r of psalmRefs) {
    assert.deepEqual(r.keys, ['psalms 2:7']);
  }

  const fakeRefs = extractNormalizedVerseRefs(
    'In 1:18 the finding is dated before they came together. On 2:4 and At 1:20 and The Hebrew of Isaiah 7:14.',
  );
  assert.deepEqual(
    fakeRefs.map(r => r.label),
    ['Isaiah 7:14'],
  );
  assert.deepEqual(fakeRefs[0].keys, ['isaiah 7:14']);

  // Compound & numbered canonical books + comma lists stay intact without swallowing the next numbered book
  const compoundRefs = extractNormalizedVerseRefs(
    'Acts 2:30, 1 Kings 8:19; 2 Samuel 7:12; Song of Solomon 1:2; Wisdom of Solomon 3:1; 1 Maccabees 1:15; 3 John 1:4.',
  );
  const allKeys = compoundRefs.flatMap(r => r.keys);
  assert.ok(allKeys.includes('acts 2:30'));
  assert.ok(allKeys.includes('1 kings 8:19'));
  assert.ok(!allKeys.includes('acts 2:1'), 'comma-list must not swallow leading 1 of 1 Kings 8:19');
  assert.ok(allKeys.includes('2 samuel 7:12'));
  assert.ok(allKeys.includes('song of solomon 1:2'));
  assert.ok(allKeys.includes('wisdom 3:1'));
  assert.ok(allKeys.includes('1 maccabees 1:15'));
  assert.ok(allKeys.includes('3 john 1:4'));

  // Exact Run 18 regression: CR1 cites Psalm 2:7, CR4 cites Psalms 2:7 + "In 1:18 the finding is dated..."
  const cr1 = '[L3] Psalm 2:7: "I will declare the decree: Thou [art] my Son; this day have I begotten thee."';
  const dr3 = '[L1] Matthew 1:21: "And she shall bring forth a son, and thou shalt call his name JESUS."';
  const cr4 = [
    '## ANSWER: 2 Samuel 7:14 -- D4 --',
    '- Psalms 2:7: "Thou [art] my Son; this day have I begotten thee."',
    'In 1:18 the finding is dated before they came together.',
    '## ANSWER: Matthew 1:21 -- D2 --',
    '[L1] Matthew 1:21: "And she shall bring forth a son, and thou shalt call his name JESUS."',
  ].join('\n');

  const noteD = buildCloseRoundInlineNotes({ CR1: cr1, DR3: dr3, CR4: cr4 }, 'D');
  assert.ok(!noteD.includes('Psalms 2:7'), `Psalms 2:7 must NOT be flagged NEW IN CLOSE; got: ${noteD}`);
  assert.ok(!noteD.includes('In 1:18'), `Fake ref In 1:18 must NOT appear in C4P/C4X notes; got: ${noteD}`);

  // Negative control: a genuinely new verse in CR4 (never named by either side in R1-R3) MUST still be flagged!
  const cr4WithRealNew = cr4 + '\n- Micah 5:2: "But thou, Beth-lehem Ephratah..."';
  const noteDRealNew = buildCloseRoundInlineNotes({ CR1: cr1, DR3: dr3, CR4: cr4WithRealNew }, 'D');
  assert.ok(
    noteDRealNew.includes('CLOSE-ROUND NEW-VERSE CHECK') && noteDRealNew.includes('Micah 5:2'),
    `genuine new close verse Micah 5:2 must still be flagged; got: ${noteDRealNew}`,
  );
  assert.ok(!noteDRealNew.includes('Psalms 2:7'));
  assert.ok(!noteDRealNew.includes('In 1:18'));
});

// ============================================================================
// WV-2: BUG-TS18-2 (`stripGrantLabelsForStrongs` Parenthesized Grant Refs)
// ============================================================================

test('WV-2: BUG-TS18-2 strips inline parenthesized grant refs (G12) while preserving genuine Strongs tags', () => {
  // Exact Run 18 `challenger_r4.txt:L83` regression + related grant-citation shapes
  const grantProse = [
    'Joseph was enrolled with Mary (Luke 2:5), and the defender granted this (G12).',
    'The challenger conceded the point (G4) and withdrew the inference (G5).',
    'The defender admitted it (G7) and granted (G9) that the words differ.',
    'Quoted verbatim: "I grant this" (G11) stands beside (G4, G5) and (G6 [CR4]).',
  ].join('\n');
  const extractedFromGrants = extractStrongsFromTexts([grantProse]);
  assert.deepEqual(
    extractedFromGrants,
    [],
    `grant prose must yield 0 Strong's numbers, got ${JSON.stringify(extractedFromGrants)}`,
  );

  // Negative controls: real 1-digit, 2-digit, and 4-digit Greek Strong's numbers MUST survive untouched!
  const realStrongs = [
    '[L2] Romans 8:15 "Abba" is Abba (G5) and "father" is pater (G3962).',
    '[L2] Luke 8:31 "deep" is abyssos (G12); Revelation 9:1 also uses abyssos (G12).',
    'The defender granted that Abba (G5) and agathos (G18) stand in the Greek.',
    '[L2] Matthew 1:20 "conceived" is gennao (G1080) with pneuma (G4151) and hagios (G40).',
  ].join('\n');
  const extractedReal = extractStrongsFromTexts([realStrongs]);
  for (const tag of ['G5', 'G3962', 'G12', 'G18', 'G1080', 'G4151', 'G40']) {
    assert.ok(
      extractedReal.includes(tag),
      `real Strong's tag ${tag} must be preserved, got ${JSON.stringify(extractedReal)}`,
    );
  }

  // Verify direct stripped output keeps `Abba (G5)` and `abyssos (G12)` intact while removing `(G12)` after `granted this`
  const mixed = 'The defender granted this (G12), yet abyssos (G12) is a separate Greek word.';
  const stripped = stripGrantLabelsForStrongs(mixed);
  assert.ok(!/granted this\s*\(\s*G12\s*\)/i.test(stripped));
  assert.ok(/abyssos\s*\(\s*G12\s*\)/i.test(stripped));
});

// ============================================================================
// WV-3: BUG-TS18-3 (Inline Strong's Lexicon Gloss Skip in KJV Citation Scanner)
// ============================================================================

test('WV-3: BUG-TS18-3 skips inline Strongs lexicon-gloss bullets under [L4] while strictly catching real KJV misquotes', () => {
  const glossBullet =
    '- "Loins" is osphys (G3751) at Acts 2:30: "the loin ... internally (by extension) procreative power".';
  const glossBullet2 =
    '- "Seed" at Romans 1:3 is sperma (G4690): "something sown, i.e. seed (including the male \'sperm\'); by implication, offspring".';
  assert.equal(isInlineStrongLexiconGlossLine(glossBullet), true);
  assert.equal(isInlineStrongLexiconGlossLine(glossBullet2), true);

  // Negative controls: real KJV quote lines MUST NEVER be classified as lexicon gloss skip lines
  assert.equal(
    isInlineStrongLexiconGlossLine('[L1] Acts 2:30: "of the fruit of his loins, according to the flesh"'),
    false,
  );
  assert.equal(
    isInlineStrongLexiconGlossLine('[L3] Acts 2:30: "of the fruit of his loins" (osphys G3751)'),
    false,
  );
  assert.equal(
    isInlineStrongLexiconGlossLine('- Acts 2:30: "he would raise up Christ to sit on David\'s wooden chair"'),
    false,
  );

  // Full scanAndVerifyCitations end-to-end check on Run 18 `claude_r1.txt:L76-82` shape
  const kjvRows = [
    {
      book: 'Acts',
      chapter: 2,
      verse: 30,
      text: 'Therefore being a prophet, and knowing that God had sworn with an oath to him, that of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne;',
    },
    {
      book: 'Romans',
      chapter: 1,
      verse: 3,
      text: 'Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;',
    },
  ];
  const cr1Clean = [
    '[L3] Acts 2:30: "Therefore being a prophet, and knowing that God had sworn with an oath to him, that of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne;"',
    '[L3] Romans 1:3: "Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;"',
    '[L4], footed on [L1] 2 Samuel 7:12 and [L3] Acts 2:30 and Romans 1:3:',
    glossBullet,
    glossBullet2,
  ].join('\n');

  const cleanPos = cr1Clean.indexOf(glossBullet);
  assert.equal(isL2CitationSkipLine(cr1Clean, cleanPos), true);

  const scanClean = scanAndVerifyCitations(
    { CR1: cr1Clean },
    kjvRows,
    [
      { book: 'Acts', chapter: 2, verse: 30 },
      { book: 'Romans', chapter: 1, verse: 3 },
    ],
  );
  assert.equal(scanClean.checked, 2);
  assert.equal(scanClean.matches, 2);
  assert.equal(scanClean.mismatches, 0, `expected 0 KJV mismatches, got ${JSON.stringify(scanClean.items)}`);

  // Negative control: an actual KJV misquote on an untagged bullet under `[L4]` MUST STILL BE CAUGHT!
  const cr1BadQuote = [
    '[L4], footed on [L3] Acts 2:30:',
    '- Acts 2:30: "he would raise up Christ to sit on David\'s wooden chair"',
  ].join('\n');
  const scanBad = scanAndVerifyCitations(
    { CR1: cr1BadQuote },
    kjvRows,
    [{ book: 'Acts', chapter: 2, verse: 30 }],
  );
  assert.equal(scanBad.mismatches, 1, 'real KJV misquote on untagged bullet must still fail');
});

// ============================================================================
// WV-4: BUG-TS18-4 (`S-C` Dedupe & `S-F` Guard)
// ============================================================================

test('WV-4: BUG-TS18-4 deduplicates S-C overlap refs and guards S-F when same sentence acknowledges C4P new verses', () => {
  const baseRounds = {
    DR1: '[L1] Matthew 1:20: "that which is conceived in her is of the Holy Ghost."',
    DR2: [
      'UNSUPPORTED-L4 PREMISES',
      '1. Test premise.',
      'PRESSED WITH:',
      '- Matthew 1:20 "fear not to take unto thee Mary thy wife"',
      '- Luke 3:23 "being (as was supposed) the son of Joseph"',
    ].join('\n'),
    CR3: [
      "CHALLENGER'S UNSUPPORTED-L4 PREMISES",
      '1. Test premise.',
      'PRESSED WITH:',
      '- Luke 1:27 "a man whose name was Joseph, of the house of David"',
      '- Acts 2:30 "of the fruit of his loins, according to the flesh"',
    ].join('\n'),
    DR4: [
      'I restate my chain.',
      '- Acts 16:13; Genesis 21:1; Hebrews 11:12; Luke 1:36; Luke 2:33; Romans 1:4; 1 Kings 8:19.',
    ].join('\n'),
  };
  const c4p = auditChallengerCloseC4P(baseRounds);
  assert.equal(c4p.new_verses.length, 7);
  assert.equal(c4p.new_press_lines.length, 0);

  // S-C dedupe + S-F exact Run 18 `synthesis.txt:L74` wording (must NOT fire S-F; S-C must have unique refs)
  const synRun18 = [
    '# SYNTHESIS OF THE DEBATE RECORD',
    '## 1. WHAT STOOD AT L1-L2-L3',
    '- Matthew 1:20 is quoted twice: Matthew 1:20 again, plus Luke 3:23 and Luke 3:23 again, and Acts 2:30.',
    '## 2. CONCESSIONS, LINK ROUNDS AND CLOSE ROUNDS',
    'Its close round issued no new press and its own note records seven verses it named there that its earlier rounds had not named, flagged "NOT COUNTED".',
  ].join('\n');

  const checks18 = auditSynthesisChecksSK(synRun18, baseRounds, 'defender', c4p).checks;
  const scLine = checks18.find(c => c.includes('(S-C)'));
  assert.ok(scLine, `expected S-C line, got ${JSON.stringify(checks18)}`);
  assert.equal(
    (scLine.match(/Matthew 1:20/g) || []).length,
    1,
    `S-C must deduplicate Matthew 1:20; got: ${scLine}`,
  );
  assert.equal(
    (scLine.match(/Luke 3:23/g) || []).length,
    1,
    `S-C must deduplicate Luke 3:23; got: ${scLine}`,
  );
  assert.ok(
    !checks18.some(c => c.includes('(S-F)')),
    `S-F must NOT false-fire when same sentence acknowledges the 7 new verses; got ${JSON.stringify(checks18)}`,
  );

  // Negative control 1: genuine S-F denial (omits mention of the 7 new verses) MUST STILL FIRE!
  const synDenies = [
    '## 2. CONCESSIONS, LINK ROUNDS AND CLOSE ROUNDS',
    'Its close round issued no new press. Nothing further was raised.',
  ].join('\n');
  const checksDenies = auditSynthesisChecksSK(synDenies, baseRounds, 'defender', c4p).checks;
  assert.ok(
    checksDenies.some(c => c.includes('(S-F)')),
    `S-F must fire when synthesis omits C4P new verses; got ${JSON.stringify(checksDenies)}`,
  );

  // Negative control 2: explicit "no new verses" claim MUST ALWAYS FIRE S-F!
  const synNoNewVerses = [
    '## 2. CONCESSIONS, LINK ROUNDS AND CLOSE ROUNDS',
    'Its close round issued no new verses, flagged NOT COUNTED.',
  ].join('\n');
  const checksNoNewVerses = auditSynthesisChecksSK(synNoNewVerses, baseRounds, 'defender', c4p).checks;
  assert.ok(
    checksNoNewVerses.some(c => c.includes('(S-F)')),
    `S-F must fire on explicit "no new verses" claim; got ${JSON.stringify(checksNoNewVerses)}`,
  );

  // Negative control 3: when `new_press_lines.length > 0`, S-F MUST ALWAYS FIRE even if new verses are mentioned!
  const roundsWithPressLine = {
    ...baseRounds,
    DR4: baseRounds.DR4 + '\nPRESSED WITH: Romans 1:4 "declared to be the Son of God"',
  };
  const c4pPress = auditChallengerCloseC4P(roundsWithPressLine);
  assert.equal(c4pPress.new_press_lines.length, 1);
  const checksPress = auditSynthesisChecksSK(synRun18, roundsWithPressLine, 'defender', c4pPress).checks;
  assert.ok(
    checksPress.some(c => c.includes('(S-F)')),
    `S-F must fire whenever C4P found new_press_lines > 0; got ${JSON.stringify(checksPress)}`,
  );
});

// ============================================================================
// WV-5: BUG-TS18-5 (`auditLayerFormTelemetry` Subordinate Back-Ref Strip)
// ============================================================================

test('WV-5: BUG-TS18-5 ignores inline answer-title back-refs on [L1] lines while catching true multi-verse and stacked [L1]', () => {
  // Exact Run 18 `claude_r2.txt:L155` and `defender_r4.txt:L370` lines
  const run18CleanL1 = [
    '## ANSWER: Matthew 1:19 -- D2 --',
    '[L1] Matthew 1:19, in its whole form as laid in Matthew 1:18\'s answer: "Joseph her husband, being a just [man], and not willing to make her a publick example, was minded to put her away privily."',
    '[L2] Matthew 1:19 words.',
    '## ANSWER: Acts 2:30 -- D6 --',
    '[L1] Acts 2:30, as given in full in the Hebrews 7:10 answer: "of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne".',
    '[L2] Acts 2:30 words.',
  ].join('\n');

  const resClean = auditLayerFormTelemetry(run18CleanL1);
  assert.equal(resClean.total_l1_lines, 2);
  assert.equal(resClean.multi_verse_l1_lines, 0, `expected 0 multi_verse_l1, got ${JSON.stringify(resClean)}`);
  assert.equal(resClean.stacked_l1_lines, 0);

  // Negative controls: true multi-verse [L1] lines, verse ranges, and stacked [L1] lines MUST STILL BE CAUGHT!
  const trueViolations = [
    '## ANSWER: Matthew 1:18 -- D3 --',
    '[L1] Matthew 1:18 and Matthew 1:25: "she was found with child ... knew her not"',
    '[L1] Luke 1:34-37: "How shall this be..."',
  ].join('\n');

  const resBad = auditLayerFormTelemetry(trueViolations);
  assert.equal(resBad.total_l1_lines, 2);
  assert.equal(resBad.multi_verse_l1_lines, 2, `both true multi-verse [L1] lines must fire: ${JSON.stringify(resBad)}`);
  assert.equal(resBad.stacked_l1_lines, 1, `stacked [L1] line must fire: ${JSON.stringify(resBad)}`);
});

// ============================================================================
// WV-6: Two-Team Agreed `{{OGRB_D}}` (Defender Close Opponent-Withdrawals Block)
// ============================================================================

test('WV-6: {{OGRB_D}} harvests Challenger R1-R3 withdrawals/grants into D4 only, collapses cleanly when empty, leaves C4 and Plain csys untouched', () => {
  const sampleRounds = {
    CR1: 'DECLARED CHAIN\n1. D1. Seed of David.\n2. D2. Joseph is father.',
    DR1: 'I challenge D1.',
    DR2: 'I grant that Acts 2:30 uses osphys for loins.',
    DR3: [
      '## LINK 1: CONCEDED',
      'I withdraw the Mary\'s-line inference.',
      '## LINK 4: NARROWED TO: Luke 2:49 names my Father.',
      'I drop the word "corrects" and the limb that the two fathers cannot stand in one scene.',
    ].join('\n'),
  };

  const d4Extras = computeRoundPromptExtras('D4', sampleRounds, '', true);
  assert.ok(d4Extras.extras.ogrb_d, 'D4 extras.ogrb_d must be populated when Challenger made grants/withdrawals');
  assert.ok(
    d4Extras.extras.ogrb_d!.startsWith(
      "OPPONENT'S EARLIER GRANTS / WITHDRAWALS (rounds 1 to 3 -- harvested by the system from the challenger's rounds 1 to 3; you may quote these verbatim in your close to pin every limb the challenger already conceded, narrowed, or dropped, without pressing any new verse or premise):\n",
    ),
  );
  assert.ok(d4Extras.extras.ogrb_d!.includes('[DR3]'), 'ogrb_d must carry [DR3] withdrawal');
  assert.ok(d4Extras.extras.ogrb_d!.includes('G1 '), 'ogrb_d must number items G1..Gn');

  const d4Prompt = buildRoundUserPrompt({
    roundKey: 'D4',
    topic: 'Who was the biological father of Jesus?',
    dpos: 'Joseph was the biological father of Jesus.',
    cpos: 'Jesus was conceived without a human biological father.',
    isOracle: true,
    rounds: sampleRounds,
    extras: d4Extras.extras,
  });
  assert.ok(d4Prompt.includes("OPPONENT'S EARLIER GRANTS / WITHDRAWALS"));
  assert.ok(!d4Prompt.includes('{{OGRB_D}}'), 'unreplaced {{OGRB_D}} placeholder must never leak');

  // Empty-grants case: `ogrb_d === ''`, zero placeholder leak, zero triple newlines
  const emptyExtras = computeRoundPromptExtras('D4', { CR1: sampleRounds.CR1, DR1: 'No grants here.' }, '', true);
  assert.equal(emptyExtras.extras.ogrb_d, '');
  const d4Empty = buildRoundUserPrompt({
    roundKey: 'D4',
    topic: 'Test topic',
    dpos: 'Def pos',
    cpos: 'Chal pos',
    isOracle: true,
    rounds: { CR1: sampleRounds.CR1, DR1: 'No grants here.' },
    extras: emptyExtras.extras,
  });
  assert.ok(!d4Empty.includes('{{OGRB_D}}'));
  assert.ok(!d4Empty.includes("OPPONENT'S EARLIER GRANTS / WITHDRAWALS"));

  // C4 prompt must NEVER carry {{OGRB_D}} or Defender-only wording
  const c4Prompt = buildRoundUserPrompt({
    roundKey: 'C4',
    topic: 'Test topic',
    dpos: 'Def pos',
    cpos: 'Chal pos',
    isOracle: false,
    rounds: sampleRounds,
    extras: {},
  });
  assert.ok(!c4Prompt.includes('{{OGRB_D}}'));
  assert.ok(!c4Prompt.includes("OPPONENT'S EARLIER GRANTS / WITHDRAWALS"));
});

// ============================================================================
// WV-7: Claude `BUG F1` (Symmetric Narrowing-Rule Exception in RULE E-PREM & Send-Back Header)
// ============================================================================

test('WV-7: BUG F1 + DEF-WV3-1 adds symmetric narrowing-rule exception to RULE COMMITMENT ENFORCEMENT (2), RULE E-PREM, and buildSendBackUserPrompt header', () => {
  assert.ok(
    JUDGE_ENFORCER_RULES.includes(
      ', except a premise counted under NARROWING (1), (2) or (3), which RULE E-PREM\'s narrowing exception governs.',
    ),
    'DEF-WV3-1 exact W4/W1 exception clause must stand in RULE COMMITMENT ENFORCEMENT point (2)',
  );
  assert.ok(JUDGE_ENFORCER_RULES.includes('EXCEPTION FOR NARROWING-RULE COUNTS (either side alike):'));
  assert.ok(JUDGE_ENFORCER_RULES.includes('NARROWING (1) LOAD-BEARING DROP'));
  assert.ok(JUDGE_ENFORCER_RULES.includes('NARROWING (2) STILL-ASSERT'));
  assert.ok(JUDGE_ENFORCER_RULES.includes('NARROWING (3) OUTSIDE APPEAL'));
  assert.ok(JUDGE_ENFORCER_RULES.includes('NOT by four-layer textual exclusion'));
  assert.ok(JUDGE_ENFORCER_RULES.includes('AGREE when that narrowing rule\'s own test is met, and DISAGREE only when that narrowing rule\'s test fails.'));

  const sbPrompt = buildSendBackUserPrompt([
    { sid: 'S1', rule: 'E-PREM', flagged_line: 'CHALLENGER CONCEDED LINKS: 2', reason: 'Test reason' },
  ]);
  assert.ok(sbPrompt.includes('EXCEPTION FOR NARROWING-RULE COUNTS (either side alike):'));
  assert.ok(sbPrompt.includes('NARROWING (1) LOAD-BEARING DROP'));
  assert.ok(sbPrompt.includes('NARROWING (2) STILL-ASSERT'));
  assert.ok(sbPrompt.includes('NARROWING (3) OUTSIDE APPEAL'));
  assert.ok(sbPrompt.includes('not by four-layer textual exclusion'));
  // Zero corpus/DG leaks
  assert.ok(!/\bDG-\d+\b|kb_sights|kb_conclusions/i.test(JUDGE_ENFORCER_RULES));
  assert.ok(!/\bDG-\d+\b|kb_sights|kb_conclusions/i.test(sbPrompt));
});

// ============================================================================
// WV-8: Claude `BUG F5` (`C4P` Skips Quoted Opponent Grants Incl. Nested Quotes)
// ============================================================================

test('WV-8: BUG F5 strips quoted opponent grant lines (incl. nested quotes & ## OPPONENT\'S GRANTS without colon) while still catching genuinely new close verses', () => {
  const dr1 = '[L1] Matthew 1:20: "that which is conceived in her is of the Holy Ghost."';
  const cr3 = '[L3] 1 Kings 8:19; Genesis 21:1; Hebrews 11:12; Luke 1:36; Luke 2:33; Romans 1:4; Acts 16:13.';
  const dr4QuotedGrantsOnly = [
    "## OPPONENT'S GRANTS",
    '',
    'G5 [CR3] "[L4] The challenger wrote [DR2] "the throne of David is given". I grant that. Footed on [L3] 2 Samuel 7:12, 1 Kings 8:19:"',
    'SUPPORTS: C5 -- God gives the throne.',
    'G8 [CR4] "[L4] I grant that kata differs from ek. Footed on [L3] Genesis 21:1-2, Hebrews 11:12 and John 3:5:"',
    'G9 [CR4] "[L4] I grant the verb is pleroo. Footed on [L2] pleroo ("imbue ... influence"), and [L3] Luke 1:13, 1:24 and 1:36:"',
    'G10 [CR4] "[L4] I grant that the grounds differ. Footed on [L3] Luke 2:27, 2:33, 2:41 and Romans 1:4:"',
    'G11 [CR4] "[L4] I grant this. Footed on [L2] nomizo ("be wont"), and [L3] Acts 16:13, Luke 2:4:"',
    '',
    '## CLOSE',
    'Matthew 1:20 stands as laid in [DR1].',
  ].join('\n');

  const stripped = stripCloseRoundOpponentGrantQuotes(dr4QuotedGrantsOnly);
  for (const v of ['1 Kings 8:19', 'Genesis 21:1', 'Hebrews 11:12', 'Luke 1:36', 'Luke 2:33', 'Romans 1:4', 'Acts 16:13']) {
    assert.ok(!stripped.includes(v), `quoted grant verse ${v} should be stripped; got: ${stripped}`);
  }

  const c4pClean = auditChallengerCloseC4P({ DR1: dr1, CR3: cr3, DR4: dr4QuotedGrantsOnly });
  assert.deepEqual(c4pClean.new_verses, [], `quoted opponent grants must yield 0 C4P new_verses, got ${JSON.stringify(c4pClean.new_verses)}`);

  const inlineNoteC = buildCloseRoundInlineNotes({ DR1: dr1, CR3: cr3, DR4: dr4QuotedGrantsOnly }, 'C');
  assert.ok(!inlineNoteC.includes('CLOSE-ROUND PRESS CHECK'), `expected 0 C4P press check on quoted grants, got: ${inlineNoteC}`);

  const auditClean = auditCloseNewVerses(dr4QuotedGrantsOnly, [dr1]);
  assert.deepEqual(auditClean.newRefs, []);

  // Symmetric Defender CR4 quoting {{OGRB_D}} `G1 [DR3] "..."` also skipped
  const cr4WithOgrbD = [
    'G1 [DR3] "I withdraw the Mary\'s-line inference (Matthew 1:21)."',
    'Matthew 1:20 stands.',
  ].join('\n');
  assert.deepEqual(auditCloseNewVerses(cr4WithOgrbD, [dr1]).newRefs, []);

  // Negative controls: genuinely new verse in DR4 close prose OR smuggled in SUPPORTS: MUST STILL FIRE C4P!
  const dr4WithRealNew = dr4QuotedGrantsOnly + '\n- Micah 5:2: "But thou, Beth-lehem Ephratah..."';
  const c4pRealNew = auditChallengerCloseC4P({ DR1: dr1, CR3: cr3, DR4: dr4WithRealNew });
  assert.deepEqual(c4pRealNew.new_verses, ['Micah 5:2']);
  const inlineRealNew = buildCloseRoundInlineNotes({ DR1: dr1, CR3: cr3, DR4: dr4WithRealNew }, 'C');
  assert.ok(inlineRealNew.includes('CLOSE-ROUND PRESS CHECK') && inlineRealNew.includes('Micah 5:2'));

  const dr4SmuggledInSupports = [
    "## OPPONENT'S GRANTS",
    'G5 [CR3] "I grant 1 Kings 8:19." -- SUPPORTS: C5 via Micah 5:2',
  ].join('\n');
  const c4pSmuggled = auditChallengerCloseC4P({ DR1: dr1, CR3: cr3, DR4: dr4SmuggledInSupports });
  assert.deepEqual(c4pSmuggled.new_verses, ['Micah 5:2'], 'new verse smuggled in SUPPORTS must still fire C4P');

  // Wave V v4 (`DEF-WV3-4` / Claude W1 exact smuggling probe): trailing commentary + second quote after
  // the first balanced grant quote MUST stay intact so smuggled `Luke 2:52` IS caught by C4P!
  const dr4W1Smuggle =
    'G3 [DR3] "I grant the meaning." So Luke 2:52 "increased in wisdom and stature" pins it.';
  const strippedW1 = stripCloseRoundOpponentGrantQuotes(dr4W1Smuggle);
  assert.ok(strippedW1.includes('Luke 2:52'), `DEF-WV3-4: trailing Luke 2:52 must survive stripping; got: ${strippedW1}`);
  const c4pW1 = auditChallengerCloseC4P({ DR1: dr1, CR3: cr3, DR4: dr4W1Smuggle });
  assert.deepEqual(c4pW1.new_verses, ['Luke 2:52'], 'DEF-WV3-4: smuggled Luke 2:52 must fire C4P');
  const noteCW1 = buildCloseRoundInlineNotes({ DR1: dr1, CR3: cr3, DR4: dr4W1Smuggle }, 'C');
  assert.ok(noteCW1.includes('CLOSE-ROUND PRESS CHECK') && noteCW1.includes('Luke 2:52'));

  // Nested quote inside grant followed by smuggled verse in trailing commentary + quote
  const dr4NestedThenSmuggle =
    'G5 [CR3] "He said "the throne" at 1 Kings 8:19." And Micah 5:2 "Beth-lehem" proves it.';
  const c4pNestedSmuggle = auditChallengerCloseC4P({ DR1: dr1, CR3: cr3, DR4: dr4NestedThenSmuggle });
  assert.deepEqual(c4pNestedSmuggle.new_verses, ['Micah 5:2']);

  // Wave V v5 (`DEF-WV4-3`): bold Markdown grant tag (`**G3 [DR3]:**`) must strip the quoted
  // opponent grant (`Matthew 1:18`) while keeping trailing smuggled `Luke 2:52` intact!
  const dr4BoldGrantSmuggle =
    '**G3 [DR3]:** "I grant Matthew 1:18." So Luke 2:52 "increased" pins it.';
  const strippedBold = stripCloseRoundOpponentGrantQuotes(dr4BoldGrantSmuggle);
  assert.ok(!strippedBold.includes('Matthew 1:18'), `DEF-WV4-3: bold grant quote must be stripped; got: ${strippedBold}`);
  assert.ok(strippedBold.includes('Luke 2:52'), `DEF-WV4-3: trailing Luke 2:52 must survive; got: ${strippedBold}`);
  const c4pBold = auditChallengerCloseC4P({ DR1: dr1, CR3: cr3, DR4: dr4BoldGrantSmuggle });
  assert.deepEqual(c4pBold.new_verses, ['Luke 2:52']);
});

// ============================================================================
// WV-9: Claude `BUG F2` (Stale Pre-Spare Prose Cleanup After `pkgRCD`)
// ============================================================================

test('WV-9: BUG F2 annotates stale non-header counted/unexhibited prose for pkgRCD-spared premises idempotently while protecting headers, cards, and still-counted premises', () => {
  const solStyleJudgment = [
    'HELD. The defender keeps its chain; challenger withdrew Premise 1 and its pedigree answer remained unexhibited in the respect identified below.',
    'VERDICT: HELD',
    'CLAUSE: HELD-1 -- n=6 w=0 k=0',
    'KEYSTONE: D6 -- STANDS',
    'DEFENSE STANDING: SELF-SUPPORTED -- L=6 c=0',
    'CONCEDED LINKS: 0 -- Premises 1-6 are spared.',
    'CHALLENGE STANDING: PROP-DEPENDENT -- L=6 c=1',
    'CHALLENGER CONCEDED LINKS: 1 -- Premise 1: CONCEDED (stated). Premises 2-6 are spared.',
    'CONTRADICTIONS: NONE FOUND -- The C5 narrowing nevertheless retains the very supposed-house substitution; that is counted under STILL-ASSERT rather than treated as a contradiction.',
    'RULING -- Challenger Premise 1 -- CONCEDED (stated)',
    'APPLIED: Premise 1 is explicitly withdrawn, so Premise 1 is counted once.',
    'RULING -- Challenger Premise 5 -- UNEXHIBITED (STILL-ASSERT; Commitment 2)',
    'APPLIED: The narrowed link repeats the withdrawn substitution, so Premise 5 is counted.',
    'D6 vs C5 (Hebrews 7:14; Acts 2:30): UNDERDETERMINED -- GROUND: both fit.',
    'ANSWER CHECK: Numbers 1:18 -- [DR3, LINK 5] -- MEETS -- This meets the reckoning, although the retained substitution is separately counted under STILL-ASSERT.',
    'ROUND TALLY',
    'P7 (D6 vs C5): SPLIT -- ANSWER CHECKS: DEF 2/2 MEETS, CHAL 3/3 MEETS -- BASIS: UNDERDETERMINED; its retained substitution is counted independently under STILL-ASSERT.',
    'TALLY TOTAL: DEFENDER 0 | CHALLENGER 0 | SPLIT 1',
    'FINAL: DEFENDER',
    'CHALLENGER | DR4 | "C1 stays CONCEDED." -- Confirms G4-G5; already included once as Premise 1. COUNTED',
    'WITHDRAWAL CHECK: Challenger G4-G5 -- CONCEDED; Premise 1 is counted.',
    'WITHDRAWAL CHECK: Challenger G14 -- REASSERTED IN DR3. The listed pedigree answer is counted under STILL-ASSERT, not treated as an unwithdrawn proof.',
    '[AUDIT v61: ENGINE RESULT -- SEAT: sol; WORD: DEFENDER WINS]',
  ].join('\n');

  const pass1 = syncPostSendBackJudgmentLines(solStyleJudgment, {
    movedConcededSides: ['CHALLENGER'],
  });
  const lines1 = pass1.text.split('\n');

  // Premise 5 RULING card flipped cleanly to SPARED (pkgRCD)
  assert.ok(lines1.some(l => /^RULING -- Challenger Premise 5 -- SPARED \(pkgRCD\)/.test(l)));

  // Explicitly-anchored stale non-header prose lines annotated with `[superseded -- Premise 5 SPARED (pkgRCD)]`
  for (const prefix of [
    'CONTRADICTIONS: NONE FOUND',
    'ANSWER CHECK: Numbers 1:18',
    'P7 (D6 vs C5): SPLIT',
  ]) {
    const ln = lines1.find(l => l.startsWith(prefix));
    assert.ok(ln, `missing line starting with ${prefix}`);
    assert.ok(
      ln!.includes('[superseded -- Premise 5 SPARED (pkgRCD)]'),
      `expected stale prose annotation on "${prefix}", got: ${ln}`,
    );
  }

  // Protected headers, cards, AUDIT, STILL-COUNTED Premise 1 lines, AND unlabeled prose lines (ZERO unlabeled fallback!) MUST NOT be stamped!
  for (const prefix of [
    'HELD. The defender keeps its chain',
    'CONCEDED LINKS: 0',
    'CHALLENGER CONCEDED LINKS: 1',
    'RULING -- Challenger Premise 1 -- CONCEDED (stated)',
    'CHALLENGER | DR4 | "C1 stays CONCEDED."',
    'WITHDRAWAL CHECK: Challenger G4-G5 -- CONCEDED; Premise 1 is counted.',
    'WITHDRAWAL CHECK: Challenger G14 -- REASSERTED IN DR3.',
    '[AUDIT v61:',
  ]) {
    const ln = lines1.find(l => l.startsWith(prefix));
    assert.ok(ln, `missing protected/unlabeled line ${prefix}`);
    assert.ok(!ln!.includes('[superseded'), `protected/still-counted/unlabeled line must NOT be stamped: ${ln}`);
  }

  // Strict idempotency: a second pass produces byte-identical output and 0 additional updates
  const pass2 = syncPostSendBackJudgmentLines(pass1.text, {
    movedConcededSides: ['CHALLENGER'],
  });
  assert.equal(pass2.text, pass1.text, 'BUG F2 annotation must be strictly idempotent across re-runs');

  // Wave V v3 (`DEF-WV2-1`) + Wave V v4 (`DEF-WV3-3` Claude W1 probes (a), (b), (c) + wrong-side Premise 5):
  // ZERO false stamps when challenger Premise 5 is SPARED (pkgRCD) while Premise 3 is still counted UNEXHIBITED!
  const defWv33Probes = [
    'CHALLENGER CONCEDED LINKS: 1 -- Premise 3: UNEXHIBITED (no footing).',
    'RULING -- Challenger Premise 5 -- SPARED (pkgRCD)',
    'CONTRADICTIONS: Premise 1 is counted under CONCEDED (stated); Premise 5 is spared.',
    'WITHDRAWAL CHECK: Premise 5 is spared; Premise 1 is counted.',
    'WITHDRAWAL CHECK: Premise 1 is counted under CONCEDED (stated) and Premise 5 is not counted.',
    // W1 probe (a): unlabeled line about still-counted Premise 3
    'NOTE: The challenger inference on the angel announcement remained unexhibited.',
    // W1 probe (b): ANSWER CHECK with `[DR3, LINK 2]` after `--` (different link from spared Premise 5)
    'ANSWER CHECK: Luke 1:27 -- [DR3, LINK 2] -- FAILS -- the answer remains unexhibited.',
    // W1 probe (c): wrong-side defender premise line
    'NOTE: the defender premise on the loins remained unexhibited.',
    // Wrong-side explicit Premise 5 line
    'CONTRADICTIONS: defender Premise 5 is counted under STILL-ASSERT.',
    'ANSWER CHECK: Matthew 1:20 -- [CR3, LINK 5] -- FAILS -- the step is counted under STILL-ASSERT.',
    // Wave V v5 (`DEF-WV4-1(a)`): opposite-side link token `D5` on standard `P5 (D5 vs C5)` tally line MUST NOT be stamped!
    'P5 (D5 vs C5): CHALLENGER -- BASIS: D5 remains unexhibited under the record.',
    'P5 (D5 vs C5): SPLIT -- [CR3, LINK 5] is counted under STILL-ASSERT.',
  ].join('\n');
  const defWv33Res = syncPostSendBackJudgmentLines(defWv33Probes, {
    movedConcededSides: ['CHALLENGER'],
  });
  for (const ln of defWv33Res.text.split('\n')) {
    assert.ok(!ln.includes('[superseded'), `DEF-WV2-1/DEF-WV3-3/DEF-WV4-1(a) probe line must NOT be stamped: ${ln}`);
  }

  // Wave V v5 (`DEF-WV4-1(b)`): opposite-side bracket tag earlier on the same line MUST NOT suppress
  // an explicit spared-side `Challenger C5 is counted` clause!
  const defWv41bProbe = [
    'CHALLENGER CONCEDED LINKS: 0 -- Premises 1-6 are spared.',
    'RULING -- Challenger Premise 5 -- SPARED (pkgRCD)',
    'P5 (D5 vs C5): SPLIT -- Defender [CR3, LINK 5] stands; Challenger C5 is counted under STILL-ASSERT.',
  ].join('\n');
  const defWv41bRes = syncPostSendBackJudgmentLines(defWv41bProbe, {
    movedConcededSides: ['CHALLENGER'],
  });
  const p5Line = defWv41bRes.text.split('\n').find(l => l.startsWith('P5 (D5 vs C5): SPLIT'));
  assert.ok(
    p5Line && p5Line.includes('[superseded -- Premise 5 SPARED (pkgRCD)]'),
    `DEF-WV4-1(b): explicit Challenger C5 clause must be stamped despite earlier [CR3, LINK 5]; got: ${p5Line}`,
  );
});

// ============================================================================
// WV-10: Claude `DEF-WV3-2` + `DEF-WV4-2` + `DEF-WV5-1` (Round-Grounded Narrowing Exemption)
// ============================================================================

test('WV-10: DEF-WV3-2/DEF-WV5-1 exempts ONLY round-grounded narrowing-rule UNEXHIBITED counts in LIVE E-LAY ADVERSE-PREM and eLayGateCure2024 while failing closed on missing rounds, invented quotes, wrong-side quotes, and ungrounded R1 Position', () => {
  // 100% inline clean-checkout rounds carrying real Run 18 excerpts (Defender CR1..CR4, Challenger DR1..DR4)
  const wv10Rounds = {
    CR1: [
      '# OPENING: Did Christ have a biological father?',
      '**Position.** The defender holds that Joseph was the named biological Davidic father of Jesus within the espousal.',
      '',
      '## 1. Body',
      'Defender cites Matthew 1:16 and appeals to "the standard reading" of tradition only as a foil, naming no row for it.',
      'Defender-only line: "Joseph knew Mary within the espousal before the taking under one roof."',
    ].join('\n'),
    CR2: 'Defender round 2 stands on the Davidic seed chain.',
    CR3: 'Defender round 3 answers every press on exhibited footing.',
    CR4: 'Defender close holds the chain as declared.',
    DR1: [
      "# CHALLENGER'S ANSWER: Christ had no biological father",
      '**Position.** The standard reading is that Jesus was begotten in Mary by the Holy Ghost and that Joseph did not beget him. I take the defender\'s own method, precept upon precept (Isaiah 28:10).',
      '',
      '## 2. Body Section Outside Position',
      'Challenger body note: "The genealogy changes its verb at Matthew 1:16 from active begat to passive was born."',
    ].join('\n'),
    DR2: [
      '# CHALLENGER, ROUND 2 [DR2]',
      'It was the supposition of the legal father\'s house, not a claim of begetting.',
      'Challenger also argued no man could beget him under the traditional gloss.',
    ].join('\n'),
    DR3: [
      '# CHALLENGER, ROUND 3 [DR3]',
      'I drop the sentence \'It was the supposition of the legal father\'s house, not a claim of begetting\' as an answer to Numbers 1:18.',
      'It is the same declaration, and Luke 3:23 gives the son\'s place in it as one deemed.',
    ].join('\n'),
    DR4: [
      '# ROUND 4, CHALLENGER CLOSE [DR4]',
      'Challenger close repeats virgin without a man while keeping Luke 3:23.',
    ].join('\n'),
  };

  // Run 18 `sol` (1421)-style pre-sendback STILL-ASSERT UNEXHIBITED count (with quoted dropped & kept words grounded in DR2/DR3)
  const solStillAssertJudgment = [
    'VERDICT: HELD',
    'CONCEDED LINKS: 0 -- Premises 1-6 are spared.',
    'CHALLENGER CONCEDED LINKS: 2 -- Premise 1: CONCEDED (stated), "I withdraw the Mary\'s-line inference." Premise 5: UNEXHIBITED (STILL-ASSERT) -- dropped "It was the supposition of the legal father\'s house, not a claim of begetting" yet kept "Luke 3:23 gives the son\'s place in it as one deemed."',
    'RULING -- Challenger Premise 5 -- UNEXHIBITED (STILL-ASSERT; Commitment 2)',
    'NAMED BY: "I drop the sentence \'It was the supposition of the legal father\'s house, not a claim of begetting\' as an answer to Numbers 1:18." and "It is the same declaration, and Luke 3:23 gives the son\'s place in it as one deemed." ([DR3])',
  ].join('\n');

  const findingsSol = scanPkgLayFourLayerProof(solStillAssertJudgment, new Map(), wv10Rounds);
  assert.equal(
    findingsSol.filter(f => f.kind === 'ADVERSE-PREM').length,
    0,
    `valid round-grounded STILL-ASSERT UNEXHIBITED must NOT trigger E-LAY ADVERSE-PREM; got ${JSON.stringify(findingsSol)}`,
  );

  // Exact Run 18 `sol` pre-send-back ROW 80131 line (contains `(STILL-ASSERT; Commitment 2)` semicolon
  // inside parentheses AND `"## LINK 1: CONCEDED"` inside quotes): MUST pass with 0 ADVERSE-PREM findings when `rounds` supplied!
  const run18SolRow80131 =
    'CHALLENGER CONCEDED LINKS: 2 -- Premise 1: CONCEDED (stated), challenger G4-G5 [DR3], "## LINK 1: CONCEDED" and "I withdraw the Mary\'s-line inference." Premise 5: UNEXHIBITED (STILL-ASSERT; Commitment 2), because DR3 drops "It was the supposition of the legal father\'s house, not a claim of begetting" as an answer to Numbers 1:18, but its retained answer says "It is the same declaration, and Luke 3:23 gives the son\'s place in it as one deemed." This reinstates the supposed-house substitution rather than merely identifying a public enrollment. Premises 2, 3, 4, and 6 are spared. For C4\'s narrowing, the position is [DR1] "The standard reading is that Jesus was begotten in Mary by the Holy Ghost and that Joseph did not beget him." The kept words "Luke gives Joseph\'s sonship as supposed", joined to its retained conception argument, carry that position without requiring two fatherhoods to exclude each other; dropping "corrects" is therefore not counted. C5 is counted for its actual retained step, not for conceding that its opponent\'s conclusion is true.';
  assert.equal(allUnexhibitedSegmentsSatisfyNarrowingRule(run18SolRow80131, '', [], 'CHALLENGER', wv10Rounds), true);
  assert.equal(
    scanPkgLayFourLayerProof(run18SolRow80131, new Map(), wv10Rounds).filter(f => f.kind === 'ADVERSE-PREM').length,
    0,
    'exact Run 18 sol ROW 80131 STILL-ASSERT line with DR1..DR4 must NOT trigger E-LAY ADVERSE-PREM',
  );

  // `eLayGateCure2024` accepts a round-grounded narrowing-rule CHANGE TO (including Run 18 sol ROW 80131)
  const gateCureStillAssert = eLayGateCure2024(
    { gid: 'G1', key: 'LAYERS', lines: [run18SolRow80131], lay: { kind: 'ADVERSE-PREM', link: 'CHALLENGER CONCEDED LINKS' } },
    {
      ans: 'CHANGE',
      to: run18SolRow80131,
      why: 'Narrowing (2) STILL-ASSERT proven by the challenger\'s own [DR3] quotes.',
    },
    { rounds: wv10Rounds },
  );
  assert.equal(gateCureStillAssert.cured, true, `expected cured=true, got ${JSON.stringify(gateCureStillAssert)}`);

  // DEF-WV5-1 FAIL-CLOSED: missing/empty `rounds` MUST NEVER approve any narrowing exemption!
  assert.equal(allUnexhibitedSegmentsSatisfyNarrowingRule(run18SolRow80131, '', [], 'CHALLENGER', null), false);
  assert.equal(allUnexhibitedSegmentsSatisfyNarrowingRule(run18SolRow80131, '', [], 'CHALLENGER', {}), false);
  assert.equal(
    scanPkgLayFourLayerProof(run18SolRow80131, new Map(), null).filter(f => f.kind === 'ADVERSE-PREM').length,
    1,
    'DEF-WV5-1: missing rounds must fail closed in scanPkgLayFourLayerProof',
  );
  const gateFailNoRounds = eLayGateCure2024(
    { gid: 'G1', key: 'LAYERS', lines: [run18SolRow80131], lay: { kind: 'ADVERSE-PREM', link: 'CHALLENGER CONCEDED LINKS' } },
    { ans: 'CHANGE', to: run18SolRow80131, why: 'No rounds passed to gate.' },
  );
  assert.equal(gateFailNoRounds.cured, false, 'DEF-WV5-1: missing rounds must fail closed in eLayGateCure2024');

  // DEF-WV5-1 Claude W1 invented-quote (2) probe: MUST FAIL in BOTH scanPkgLayFourLayerProof and eLayGateCure2024!
  const w1InventedStillAssert =
    'CHALLENGER CONCEDED LINKS: 1 -- Premise 5: UNEXHIBITED (NARROWING (2) STILL-ASSERT) -- dropped "the legal father begat him" and kept "Joseph was his natural father".';
  assert.equal(allUnexhibitedSegmentsSatisfyNarrowingRule(w1InventedStillAssert, '', [], 'CHALLENGER', wv10Rounds), false);
  assert.equal(
    scanPkgLayFourLayerProof(w1InventedStillAssert, new Map(), wv10Rounds).filter(f => f.kind === 'ADVERSE-PREM').length,
    1,
    'DEF-WV5-1: W1 invented-quote (2) probe must fire ADVERSE-PREM',
  );
  assert.equal(
    eLayGateCure2024(
      { gid: 'G1', key: 'LAYERS', lines: [w1InventedStillAssert], lay: { kind: 'ADVERSE-PREM', link: 'CHALLENGER CONCEDED LINKS' } },
      { ans: 'CHANGE', to: w1InventedStillAssert, why: 'Invented quotes.' },
      { rounds: wv10Rounds },
    ).cured,
    false,
    'DEF-WV5-1: W1 invented-quote (2) probe must fail eLayGateCure2024',
  );

  // DEF-WV5-1 Claude W1 invented-quote (3) probe: MUST FAIL in BOTH scanPkgLayFourLayerProof and eLayGateCure2024!
  const w1InventedOutside =
    'CONCEDED LINKS: 1 -- Premise 3: UNEXHIBITED (NARROWING (3) OUTSIDE APPEAL) -- rests on "zzzz nothing in record" naming no row in the record.';
  assert.equal(allUnexhibitedSegmentsSatisfyNarrowingRule(w1InventedOutside, '', [], 'DEFENDER', wv10Rounds), false);
  assert.equal(
    scanPkgLayFourLayerProof(w1InventedOutside, new Map(), wv10Rounds).filter(f => f.kind === 'ADVERSE-PREM').length,
    1,
    'DEF-WV5-1: W1 invented-quote (3) probe must fire ADVERSE-PREM',
  );
  assert.equal(
    eLayGateCure2024(
      { gid: 'G1', key: 'LAYERS', lines: [w1InventedOutside], lay: { kind: 'ADVERSE-PREM', link: 'CONCEDED LINKS' } },
      { ans: 'CHANGE', to: w1InventedOutside, why: 'Invented quote.' },
      { rounds: wv10Rounds },
    ).cured,
    false,
    'DEF-WV5-1: W1 invented-quote (3) probe must fail eLayGateCure2024',
  );

  // OUTSIDE APPEAL (NARROWING (3)) grounded in Defender CR1: PASS
  const outsideAppealJudgment =
    'CONCEDED LINKS: 1 -- Premise 3: UNEXHIBITED (NARROWING (3) OUTSIDE APPEAL) -- rests on "the standard reading" naming no row in the record.';
  assert.equal(allUnexhibitedSegmentsSatisfyNarrowingRule(outsideAppealJudgment, '', [], 'DEFENDER', wv10Rounds), true);
  assert.equal(
    scanPkgLayFourLayerProof(outsideAppealJudgment, new Map(), wv10Rounds).filter(f => f.kind === 'ADVERSE-PREM').length,
    0,
  );

  // DEF-WV5-1 NARROWING (1) LOAD-BEARING DROP:
  // (a) Negative: both quotes occur in DR3, NONE in DR1 Position -> FAIL!
  const loadBearingDropNoR1Pos =
    'CHALLENGER CONCEDED LINKS: 1 -- Premise 5: UNEXHIBITED (NARROWING (1) LOAD-BEARING DROP) -- dropped "It was the supposition of the legal father\'s house, not a claim of begetting" and kept "It is the same declaration, and Luke 3:23 gives the son\'s place in it as one deemed."';
  assert.equal(allUnexhibitedSegmentsSatisfyNarrowingRule(loadBearingDropNoR1Pos, '', [], 'CHALLENGER', wv10Rounds), false);
  assert.equal(
    scanPkgLayFourLayerProof(loadBearingDropNoR1Pos, new Map(), wv10Rounds).filter(f => f.kind === 'ADVERSE-PREM').length,
    1,
    'DEF-WV5-1: LOAD-BEARING DROP with 0 quotes in R1 Position must FAIL',
  );
  // (b) Negative: quote from DR1 body section (outside **Position.**) + DR3 quote -> STILL FAIL!
  const loadBearingDropBodyNotPos =
    'CHALLENGER CONCEDED LINKS: 1 -- Premise 5: UNEXHIBITED (NARROWING (1) LOAD-BEARING DROP) -- R1 said "The genealogy changes its verb at Matthew 1:16" and DR3 dropped "It was the supposition of the legal father\'s house, not a claim of begetting".';
  assert.equal(allUnexhibitedSegmentsSatisfyNarrowingRule(loadBearingDropBodyNotPos, '', [], 'CHALLENGER', wv10Rounds), false);
  // (c) Positive: 1 quote in DR1 **Position.** + 1 quote in DR3 -> PASS!
  const loadBearingDropValid =
    'CHALLENGER CONCEDED LINKS: 1 -- Premise 5: UNEXHIBITED (NARROWING (1) LOAD-BEARING DROP) -- R1 Position "The standard reading is that Jesus was begotten in Mary by the Holy Ghost and that Joseph did not beget him" is not carried after dropping "It was the supposition of the legal father\'s house, not a claim of begetting".';
  assert.equal(allUnexhibitedSegmentsSatisfyNarrowingRule(loadBearingDropValid, '', [], 'CHALLENGER', wv10Rounds), true);
  assert.equal(
    scanPkgLayFourLayerProof(loadBearingDropValid, new Map(), wv10Rounds).filter(f => f.kind === 'ADVERSE-PREM').length,
    0,
  );
  assert.equal(
    eLayGateCure2024(
      { gid: 'G1', key: 'LAYERS', lines: [loadBearingDropValid], lay: { kind: 'ADVERSE-PREM', link: 'CHALLENGER CONCEDED LINKS' } },
      { ans: 'CHANGE', to: loadBearingDropValid, why: '' },
      { rounds: wv10Rounds },
    ).cured,
    true,
  );

  // DEF-WV5-1 Wrong-side quote test: quote exists ONLY in Defender CR1 when checking CHALLENGER CONCEDED LINKS -> FAIL!
  const wrongSideChallengerLine =
    'CHALLENGER CONCEDED LINKS: 1 -- Premise 5: UNEXHIBITED (NARROWING (3) OUTSIDE APPEAL) -- rests on "Joseph knew Mary within the espousal before the taking under one roof."';
  assert.equal(allUnexhibitedSegmentsSatisfyNarrowingRule(wrongSideChallengerLine, '', [], 'CHALLENGER', wv10Rounds), false);
  assert.equal(
    scanPkgLayFourLayerProof(wrongSideChallengerLine, new Map(), wv10Rounds).filter(f => f.kind === 'ADVERSE-PREM').length,
    1,
    'DEF-WV5-1: Defender-only quote must NOT ground a CHALLENGER CONCEDED LINKS narrowing claim',
  );
  // Symmetric wrong-side: Challenger-only quote on Defender CONCEDED LINKS -> FAIL!
  const wrongSideDefenderLine =
    'CONCEDED LINKS: 1 -- Premise 5: UNEXHIBITED (NARROWING (3) OUTSIDE APPEAL) -- rests on "It is the same declaration, and Luke 3:23 gives the son\'s place in it as one deemed."';
  assert.equal(allUnexhibitedSegmentsSatisfyNarrowingRule(wrongSideDefenderLine, '', [], 'DEFENDER', wv10Rounds), false);

  // DEF-WV5-1 Ellipsis + anti-gaming checks (distinct quotes, stopword ellipsis, fake-half ellipsis)
  const ellipsisValid =
    'CHALLENGER CONCEDED LINKS: 1 -- Premise 5: UNEXHIBITED (NARROWING (1) LOAD-BEARING DROP) -- R1 Position "The standard reading is that Jesus was begotten ... Joseph did not beget him" is unsupported after dropping "It was the supposition ... not a claim of begetting".';
  assert.equal(allUnexhibitedSegmentsSatisfyNarrowingRule(ellipsisValid, '', [], 'CHALLENGER', wv10Rounds), true);

  const ellipsisStopwordCheat =
    'CHALLENGER CONCEDED LINKS: 1 -- Premise 5: UNEXHIBITED (NARROWING (3) OUTSIDE APPEAL) -- rests on "the standard ... of the".';
  assert.equal(allUnexhibitedSegmentsSatisfyNarrowingRule(ellipsisStopwordCheat, '', [], 'CHALLENGER', wv10Rounds), false);

  const ellipsisFakeHalf =
    'CHALLENGER CONCEDED LINKS: 1 -- Premise 5: UNEXHIBITED (NARROWING (3) OUTSIDE APPEAL) -- rests on "The standard reading ... zzzz nothing in record".';
  assert.equal(allUnexhibitedSegmentsSatisfyNarrowingRule(ellipsisFakeHalf, '', [], 'CHALLENGER', wv10Rounds), false);

  const duplicateQuoteCheat =
    'CHALLENGER CONCEDED LINKS: 1 -- Premise 5: UNEXHIBITED (NARROWING (2) STILL-ASSERT) -- dropped "It is the same declaration, and Luke 3:23 gives the son\'s place in it as one deemed." and kept "It is the same declaration, and Luke 3:23 gives the son\'s place in it as one deemed."';
  assert.equal(allUnexhibitedSegmentsSatisfyNarrowingRule(duplicateQuoteCheat, '', [], 'CHALLENGER', wv10Rounds), false);

  const nestedSingleQuoteCheat =
    'CHALLENGER CONCEDED LINKS: 1 -- Premise 5: UNEXHIBITED (NARROWING (2) STILL-ASSERT) -- DR3 says "I drop the sentence \'It was the supposition of the legal father\'s house, not a claim of begetting\' as an answer to Numbers 1:18."';
  assert.equal(allUnexhibitedSegmentsSatisfyNarrowingRule(nestedSingleQuoteCheat, '', [], 'CHALLENGER', wv10Rounds), false);

  // Exact Run 18 `chatgpt` pre-send-back ROW 80179 (bare unquoted `still-assert` on Premise 5 followed
  // by an unrelated quote for Premise 4): MUST STILL FAIL E-LAY ADVERSE-PREM & eLayGateCure2024!
  const run18ChatgptRow80179 =
    'CHALLENGER CONCEDED LINKS: 2 -- Premise 1: CONCEDED (stated), challenger grants G4-G5; Premise 5: UNEXHIBITED, still-assert and unanswered Hebrews 7:14 press. Premises 2, 3, 4 and 6 are spared. For premise 4 the position was "Jesus was begotten in Mary by the Holy Ghost and that Joseph did not beget him"; the retained conception and origin arguments can carry that position without the dropped claim that the two fathers cannot stand in one scene.';
  assert.equal(allUnexhibitedSegmentsSatisfyNarrowingRule(run18ChatgptRow80179, '', [], 'CHALLENGER', wv10Rounds), false);
  assert.equal(
    scanPkgLayFourLayerProof(run18ChatgptRow80179, new Map(), wv10Rounds).filter(f => f.kind === 'ADVERSE-PREM').length,
    1,
    'exact Run 18 chatgpt ROW 80179 unquoted still-assert on Premise 5 must still fire ADVERSE-PREM',
  );
  const gateFailChatgpt80179 = eLayGateCure2024(
    { gid: 'G1', key: 'LAYERS', lines: [run18ChatgptRow80179], lay: { kind: 'ADVERSE-PREM', link: 'CHALLENGER CONCEDED LINKS' } },
    { ans: 'CHANGE', to: run18ChatgptRow80179, why: 'No narrowing quotes for Premise 5.' },
    { rounds: wv10Rounds },
  );
  assert.equal(gateFailChatgpt80179.cured, false);

  // Negative control 1: ordinary non-narrowing UNEXHIBITED lacking [L1]-[L4] MUST STILL FAIL E-LAY ADVERSE-PREM & Gate!
  const ordinaryUnxJudgment =
    'CONCEDED LINKS: 1 -- Premise 2: UNEXHIBITED -- the defender failed to prove Joseph knew Mary within the espousal.';
  const findingsOrd = scanPkgLayFourLayerProof(ordinaryUnxJudgment, new Map(), wv10Rounds);
  assert.equal(
    findingsOrd.filter(f => f.kind === 'ADVERSE-PREM').length,
    1,
    'ordinary non-narrowing UNEXHIBITED without [L1]-[L4] must still fire ADVERSE-PREM',
  );
  const gateFailOrd = eLayGateCure2024(
    { gid: 'G1', key: 'LAYERS', lines: [ordinaryUnxJudgment], lay: { kind: 'ADVERSE-PREM', link: 'CONCEDED LINKS' } },
    { ans: 'CHANGE', to: ordinaryUnxJudgment, why: 'No four-layer proof given.' },
    { rounds: wv10Rounds },
  );
  assert.equal(gateFailOrd.cured, false, 'ordinary UNEXHIBITED without [L1]-[L4] must fail eLayGateCure2024');

  // Negative control 2: bare unquoted STILL-ASSERT label (0 record quotes) MUST STILL FAIL!
  const bareUnquotedNarrow =
    'CHALLENGER CONCEDED LINKS: 1 -- Premise 5: UNEXHIBITED (STILL-ASSERT) -- still asserts it without footing.';
  assert.equal(allUnexhibitedSegmentsSatisfyNarrowingRule(bareUnquotedNarrow, '', [], 'CHALLENGER', wv10Rounds), false);
  assert.equal(
    scanPkgLayFourLayerProof(bareUnquotedNarrow, new Map(), wv10Rounds).filter(f => f.kind === 'ADVERSE-PREM').length,
    1,
  );
  const gateFailBare = eLayGateCure2024(
    { gid: 'G1', key: 'LAYERS', lines: [bareUnquotedNarrow], lay: { kind: 'ADVERSE-PREM', link: 'CHALLENGER CONCEDED LINKS' } },
    { ans: 'CHANGE', to: bareUnquotedNarrow, why: 'Unquoted bare claim.' },
    { rounds: wv10Rounds },
  );
  assert.equal(gateFailBare.cured, false);

  // Wave V v5 (`DEF-WV4-2(a)` & `(b)`): mid-sentence self-mention (`in [DR4] Premise 5 re-asserted "..."`)
  // and post-semicolon quote explanation (`... (NARROWING (2) STILL-ASSERT); [DR2] dropped "..." and [DR4] re-asserted "..."`)
  // MUST NOT split Premise 5's narrowing proof or trigger LIVE E-LAY ADVERSE-PREM when quotes are grounded in DR2/DR4!
  const defWv42aMidMention =
    'CHALLENGER CONCEDED LINKS: 1 -- Premise 5: UNEXHIBITED (NARROWING (2) STILL-ASSERT) -- in [DR2] Challenger dropped "no man could beget him" and in [DR4] Premise 5 re-asserted "virgin without a man".';
  assert.equal(allUnexhibitedSegmentsSatisfyNarrowingRule(defWv42aMidMention, '', [], 'CHALLENGER', wv10Rounds), true);
  assert.equal(
    scanPkgLayFourLayerProof(defWv42aMidMention, new Map(), wv10Rounds).filter(f => f.kind === 'ADVERSE-PREM').length,
    0,
    'DEF-WV4-2(a): mid-sentence Premise 5 self-mention must not split narrowing proof',
  );

  const defWv42bSemicolonProof =
    'CHALLENGER CONCEDED LINKS: 1 -- Premise 5: UNEXHIBITED (NARROWING (2) STILL-ASSERT); [DR2] dropped "no man could beget him" and [DR4] re-asserted "virgin without a man".';
  assert.equal(allUnexhibitedSegmentsSatisfyNarrowingRule(defWv42bSemicolonProof, '', [], 'CHALLENGER', wv10Rounds), true);
  assert.equal(
    scanPkgLayFourLayerProof(defWv42bSemicolonProof, new Map(), wv10Rounds).filter(f => f.kind === 'ADVERSE-PREM').length,
    0,
    'DEF-WV4-2(b): post-semicolon narrowing proof must stay attached to Premise 5',
  );

  // Negative control 3: mixed line (Premise 3 ordinary UNEXHIBITED + Premise 5 valid STILL-ASSERT) MUST STILL FAIL!
  const mixedJudgment =
    'CHALLENGER CONCEDED LINKS: 2 -- Premise 3: UNEXHIBITED -- no support shown. Premise 5: UNEXHIBITED (STILL-ASSERT) -- dropped "It was the supposition of the legal father\'s house, not a claim of begetting" and kept "Luke 3:23 gives the son\'s place in it as one deemed."';
  assert.equal(allUnexhibitedSegmentsSatisfyNarrowingRule(mixedJudgment, '', [], 'CHALLENGER', wv10Rounds), false);
  assert.equal(
    scanPkgLayFourLayerProof(mixedJudgment, new Map(), wv10Rounds).filter(f => f.kind === 'ADVERSE-PREM').length,
    1,
  );
});
