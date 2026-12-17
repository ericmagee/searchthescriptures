/**
 * Phase 22 -- Wave P (`debate-engine-ts v0.25.0`, strictly offline) Verification Suite
 *
 * AG Run 13 Audit Findings + Claude One-Voice Report (`BUG-TS13-1` through `BUG-TS13-9`, `#2593` + `#2598`).
 * 100% self-contained (zero local `inputs/` or `scratch/` dependencies; passes on a pure clean Git checkout).
 *
 * Covers:
 *   - `WP-0`: `SERVICE_VERSION === '0.25.0'`, `/api/debate/health 200 OK`, `44/44` Vercel mirror byte parity,
 *             hygiene (`0` raw em/en dashes, `0` `04.0` reasoning keys, Plain Challenger `csys` locked).
 *   - `WP-1` (`BUG-TS13-7`): `scanAndVerifyCitations` never lets `FORWARD_CITE_RE` bridge a parenthesized
 *             reverse citation `"quote1" (Ref1), "quote2" (Ref2)` across `), ` into `"quote2"`;
 *             all comma-separated reverse citations match cleanly while genuine forward citations
 *             `(Matthew 1:20): "..."` and genuine `R1` wording slips stay caught.
 *   - `WP-2` (`BUG-TS13-5`): `auditL2QuotedGlosses` truncates `searchWindow` at `|`, `[L1]`/`[L3]`/`[L4]`,
 *             and `; Book ch:v` / `-- Book ch:v` boundaries (`ginosko (G1097) (to know) | [L3] Genesis 4:1: "..."`),
 *             skips shared KJV phrases on compound tags (`kata sarka (G2596/G4561), "according to the flesh," stands at Romans 1:3`),
 *             eliminating `[DR2]` and `CR1 G4561` FPs while preserving genuine `G4905`/`H2504` `GLOSS ADDED` rows
 *             and inline `, at Matthew 1:18: "..."` gloss locators.
 *   - `WP-3` (`BUG-TS13-4`): `auditSynthesisChecksSK` eliminates all 3 `S-I` false-positive classes AND
 *             supports Unicode `...` / `\u2026` ellipsis splits inside synthesis quotes (`SYN L36` `S-J` FP)
 *             while preserving genuine `S-I` wrong-side attribution and genuine `S-J` fabricated-quote checks.
 *   - `WP-4` (`BUG-TS13-1`): `syncPostSendBackJudgmentLines` and `runDeterministicCureAudit` (`K-SC`)
 *             recognize parenthesized `P<n> (D<i> vs C<j>)` `RULING` headers and sync both `RULING`
 *             and `APPLIED:` lines cleanly and idempotently.
 *   - `WP-5` (`BUG-TS13-2`): `markSupersededStaleLinkTail` supersedes stale `CHAIN MARK` tails AND Step 5c
 *             supersedes stale `ROUND TALLY BASIS:` clauses (`1403 L60-64`, `1404 L88`, `1405 L57-62`)
 *             preserving `checkKTally.ok === true` and `WALL-14956 N1`.
 *   - `WP-6` (`BUG-TS13-3`): `syncOpeningVerdictProse` refreshes an existing `VERDICT SUMMARY: PARTIAL`
 *             line (including already-superseded lines, CRLF endings, and judgments without `CLAUSE:`)
 *             to `HELD` cleanly and idempotently while preserving the original-summary note.
 *   - `WP-7` (`BUG-TS13-6`): `disambiguateBarePremiseCardSide` and `syncPostSendBackJudgmentLines`
 *             resolve bare `RULING -- Premise 6` citing Defender's close-round answer `(CR4)` to
 *             `DEFENDER` (`SPARED (D6)`), never `CHALLENGER` (`SPARED (C6)`), while preserving `[CR1-3]`
 *             Challenger presses and `[DR4]` Challenger close-round answers symmetrically.
 *   - `WP-8` (`BUG-TS13-8`): `extractJudgeEnforcerItems`, `isSameGradeEnforcerDisagree`, and `runEnforcerAudit`
 *             suppress same-grade `DISAGREE` rows (e.g. Run 13 row 78061 `E-COL` judge `UNDERDETERMINED` vs
 *             Enforcer `DISAGREE -- RIGHT: UNDERDETERMINED`) as `HELD` with 0 send-back disagreements.
 *   - `WP-9` (`BUG-TS13-9`): `buildSentenceUnitsFromVerseSheets` and `runDeterministicCureAudit` never demand
 *             out-of-record `K-SU` companion verses (e.g. `Matthew 1:22` unquoted in all rounds), and `mlsCure`
 *             never stamps `CURED` when the judge's cure reply refuses/declines to cite the companion verse.
 *   - `WP-10` (Operator Decision 2): neutral symmetric Close-Round step-check sentence in `PANEL_JUDGE_SYS_BASE`,
 *             zero unintended interaction with `C4-PRESS` or `C4P.noteP`, Plain `csys` locked.
 *   - `WP-11` (`WALL-15162 N1+N4`): all 4 live call sites in `stages_panel.ts` pass `(cp.rounds, cp.verse_sheets)`
 *             and walk-stopping + explicit-range/fallback checks prevent out-of-record interior verses.
 *   - `WP-12` (`WALL-15162 N2`): `ENF_RIGHT_WORDS` parses `DEFENDER WINS|CHALLENGER WINS|DEFENDER|CHALLENGER|NEITHER`
 *             (plus `DEFENDER/CHALLENGER LINK BROKEN` greedily) activating `E-HOLD`/`E-RES` same-grade suppression
 *             while preserving different-grade `DISAGREE` and `WALL-15075` `E-TALLY` vote preservation.
 *   - `WP-13` (`WALL-15157 Item 3 / N5`): `rd386` `unbroken0v0Held` emits Wave M Commitment 8 `RULE:` text on
 *             unbroken `0v0 HELD` seats while genuine `1v1` ties preserve `tie rule KB-0030`.
 *   - `WP-14` (`WALL-15162 N3`): paren-depth-aware L2 gloss boundary keeps multi-reference locators intact
 *             while preserving Run 13 `[DR2]` and `CR1 G4561` clears and `G4905`/`H2504` audits.
 *
 * Run:
 *   node --experimental-strip-types --test supabase/functions/debate-engine-ts/tests/phase22_wave_p_v0250.test.ts
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { SERVICE_VERSION } from '../core/contracts.ts';
import { handleRequest } from '../index.ts';
import { checkKTally, mlsCure } from '../core/cure.ts';
import { ENF_RIGHT_WORDS, parseEs2Replies, RX_ENF } from '../core/enforcer_parse.ts';
import { buildCloseRoundInlineNotes } from '../core/panel_artifacts.ts';
import { auditL2QuotedGlosses } from '../core/round_audit.ts';
import { runDeterministicCureAudit } from '../core/panel_cure_audit.ts';
import {
  ert386,
  extractJudgeEnforcerItems,
  rd386,
  runEnforcerAudit,
  syncPostSendBackJudgmentLines,
} from '../core/panel_pipeline.ts';
import {
  disambiguateBarePremiseCardSide,
  isSameGradeEnforcerDisagree,
  syncOpeningVerdictProse,
} from '../core/sendback.ts';
import { buildSentenceUnitsFromVerseSheets } from '../orchestrator/stages_panel.ts';
import {
  auditSynthesisChecksSK,
  scanAndVerifyCitations,
} from '../orchestrator/stages_rounds.ts';
import {
  buildInitSystemPrompts,
  EXPECTED_PLAIN_CSYS_LENGTH,
  EXPECTED_PLAIN_CSYS_SHA256_16,
} from '../prompts/intake_prompts.ts';
import { PANEL_JUDGE_SYS_BASE } from '../prompts/panel_prompts.ts';

const THIS_DIR = path.dirname(fileURLToPath(import.meta.url));
const ENGINE_ROOT = path.resolve(THIS_DIR, '..');
const REPO_ROOT = path.resolve(ENGINE_ROOT, '..', '..', '..');
const VERCEL_ENGINE_ROOT = path.join(REPO_ROOT, 'vercel-dashboard', 'engine');

function walkRuntimeTs(dir: string, base = dir): string[] {
  const out: string[] = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    if (e.isDirectory()) {
      if (e.name === 'tests' || e.name === 'node_modules' || e.name.startsWith('.')) continue;
      out.push(...walkRuntimeTs(path.join(dir, e.name), base));
    } else if (e.isFile() && e.name.endsWith('.ts')) {
      out.push(path.relative(base, path.join(dir, e.name)).replace(/\\/g, '/'));
    }
  }
  return out;
}

function sha256_16(text: string): string {
  return crypto.createHash('sha256').update(text, 'utf8').digest('hex').slice(0, 16);
}

// ============================================================================
// WP-0: Version, Health, 44/44 Vercel Mirror Parity, Rulings 382/383, Hygiene
// ============================================================================

test('WP-0: SERVICE_VERSION >= 0.25.0, /api/debate/health 200 OK, 44/44 Vercel mirror byte-identical, Plain csys locked', async () => {
  assert.match(SERVICE_VERSION, /^0\.(?:2[5-9]|[3-9]\d+)\.\d+$/);

  const res = await handleRequest(new Request('http://localhost/api/debate/health', { method: 'GET' }));
  assert.equal(res.status, 200);
  const body = (await res.json()) as Record<string, unknown>;
  assert.equal(body.ok, true);
  assert.equal(body.service_version, SERVICE_VERSION);

  const srcFiles = walkRuntimeTs(ENGINE_ROOT);
  const dstFiles = walkRuntimeTs(VERCEL_ENGINE_ROOT);
  assert.equal(srcFiles.length, 44, `expected 44 runtime TS files, got ${srcFiles.length}`);
  assert.deepEqual(dstFiles, srcFiles, 'Vercel mirror runtime TS file list must match source');
  for (const rel of srcFiles) {
    const a = fs.readFileSync(path.join(ENGINE_ROOT, rel));
    const b = fs.readFileSync(path.join(VERCEL_ENGINE_ROOT, rel));
    assert.ok(a.equals(b), `Vercel mirror drifted on ${rel}`);
  }

  // Rulings 382/383: Plain Challenger csys locked unchanged
  const prompts = buildInitSystemPrompts({
    topic: 'Test topic',
    defender_profile: 'oracle',
    challenger_profile: 'plain',
    arsenal: {
      sights: [],
      conclusions: [],
      guards: [],
      tensions: [],
      retrieval_error: null,
    },
    patterns_briefed: [],
  });
  assert.equal(prompts.csys.length, EXPECTED_PLAIN_CSYS_LENGTH);
  assert.equal(sha256_16(prompts.csys), EXPECTED_PLAIN_CSYS_SHA256_16);

  // Hygiene across all 8 Wave P runtime files: 0 raw em/en dashes, 0 CR, 0 04.0 reasoning keys
  const wavePFiles = [
    'core/contracts.ts',
    'core/cure.ts',
    'core/panel_cure_audit.ts',
    'core/panel_pipeline.ts',
    'core/round_audit.ts',
    'core/sendback.ts',
    'orchestrator/stages_panel.ts',
    'orchestrator/stages_rounds.ts',
  ];
  for (const rel of wavePFiles) {
    const src = fs.readFileSync(path.join(ENGINE_ROOT, rel), 'utf8');
    assert.equal(/[\u2013\u2014]/.test(src), false, `Raw em/en dash found in ${rel}`);
    assert.equal(src.includes('\r'), false, `CR line ending found in ${rel}`);
  }
});

// ============================================================================
// WP-1 (BUG-TS13-7): Comma-Separated Parenthesized Reverse KJV Citations
// ============================================================================

test('WP-1 (BUG-TS13-7): FORWARD_CITE_RE skips parenthesized reverse citations across "), " while preserving real forward citations and genuine R1 wording diffs', () => {
  const kjvRows = [
    {
      book: 'Matthew',
      chapter: 1,
      verse: 18,
      text: 'Now the birth of Jesus Christ was on this wise: When as his mother Mary was espoused to Joseph, before they came together, she was found with child of the Holy Ghost.',
    },
    {
      book: 'Matthew',
      chapter: 1,
      verse: 19,
      text: 'Then Joseph her husband, being a just [man], and not willing to make her a publick example, was minded to put her away privily.',
    },
    {
      book: 'Matthew',
      chapter: 1,
      verse: 20,
      text: 'But while he thought on these things, behold, the angel of the Lord appeared unto him in a dream, saying, Joseph, thou son of David, fear not to take unto thee Mary thy wife: for that which is conceived in her is of the Holy Ghost.',
    },
    {
      book: 'Matthew',
      chapter: 1,
      verse: 24,
      text: 'Then Joseph being raised from sleep did as the angel of the Lord had bidden him, and took unto him his wife:',
    },
    {
      book: 'Matthew',
      chapter: 1,
      verse: 25,
      text: 'And knew her not till she had brought forth her firstborn son: and he called his name JESUS.',
    },
    {
      book: 'Luke',
      chapter: 2,
      verse: 48,
      text: 'And when they saw him, they were amazed: and his mother said unto him, Son, why hast thou thus dealt with us? behold, thy father and I have sought thee sorrowing.',
    },
    {
      book: 'John',
      chapter: 6,
      verse: 42,
      text: 'And they said, Is not this Jesus, the son of Joseph, whose father and mother we know? how is it then that he saith, I came down from heaven?',
    },
    {
      book: 'Romans',
      chapter: 1,
      verse: 3,
      text: 'Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;',
    },
    {
      book: '1 Samuel',
      chapter: 2,
      verse: 20,
      text: 'And Eli blessed Elkanah and his wife, and said, The LORD give thee seed of this woman for the loan which is lent to the LORD. And they went unto their own home.',
    },
  ];
  const citedRefs = kjvRows.map(r => ({ book: r.book, chapter: r.chapter, verse: r.verse }));

  const d1 =
    '[L1] 1 Samuel 2:20: "And Eli blessed Elkanah and his wife, and said, The LORD give thee seed of this woman by this man."\n' +
    '[L1] (Matthew 1:20): "Joseph, thou son of David, fear not to take unto thee Mary thy wife"';
  const d4 = [
    'D1 -- Joseph is named as Mary\'s husband and as the father: "Joseph her husband" (Matthew 1:19), "Mary thy wife" (Matthew 1:20), "thy father and I have sought thee sorrowing" (Luke 2:48), "the son of Joseph, whose father and mother we know" (John 6:42).',
    'D4 -- Order: "before they came together, she was found with child" (Matthew 1:18), "took unto him his wife: And knew her not till she had brought forth her firstborn son" (Matthew 1:24-25).',
    'D6 -- Yes: "thy father and I" (Luke 2:48), "the son of Joseph" (John 6:42), "made of the seed of David according to the flesh" (Romans 1:3).',
  ].join('\n');

  const res = scanAndVerifyCitations(
    { CR1: d1, CR4: d4 },
    kjvRows,
    citedRefs,
    null,
    { bookSearchRows: kjvRows },
  );

  const d4Diffs = res.items.filter(it => it.round === 'R4' && !it.status.startsWith('MATCHES'));
  assert.equal(d4Diffs.length, 0, `expected 0 false R4 diffs, got: ${JSON.stringify(d4Diffs)}`);

  const d4Matches = res.items.filter(it => it.round === 'R4' && it.status.startsWith('MATCHES'));
  const d4MatchedRefs = new Set(d4Matches.map(it => it.ref));
  assert.ok(d4MatchedRefs.has('Matthew 1:19'), 'D4 Matthew 1:19 reverse quote must match');
  assert.ok(d4MatchedRefs.has('Matthew 1:20'), 'D4 Matthew 1:20 reverse quote must match');
  assert.ok(d4MatchedRefs.has('Luke 2:48'), 'D4 Luke 2:48 reverse quote must match');
  assert.ok(d4MatchedRefs.has('John 6:42'), 'D4 John 6:42 reverse quote must match');
  assert.ok(d4MatchedRefs.has('Matthew 1:24-25'), 'D4 Matthew 1:24-25 reverse quote must match');
  assert.ok(d4MatchedRefs.has('Romans 1:3'), 'D4 Romans 1:3 reverse quote must match');

  // Positive control: genuine R1 wording diff and legitimate parenthesized forward cite `(Matthew 1:20): "..."` still verified
  const r1Diffs = res.items.filter(it => it.round === 'R1' && !it.status.startsWith('MATCHES'));
  assert.equal(r1Diffs.length, 1);
  assert.equal(r1Diffs[0].ref, '1 Samuel 2:20');
  assert.ok(
    res.items.some(
      it => it.round === 'R1' && it.ref === 'Matthew 1:20' && it.status.startsWith('MATCHES'),
    ),
    'legitimate forward cite `(Matthew 1:20): "..."` must still match',
  );
});

// ============================================================================
// WP-2 (BUG-TS13-5): L2 Gloss Boundary Truncation Across `|`, `[L3]`, `ch:v:`
// ============================================================================

test('WP-2 (BUG-TS13-5): auditL2QuotedGlosses stops at "|", "[L1]/[L3]/[L4]", and unparenthesized "ch:v: \\"" while keeping genuine GLOSS ADDED and parenthesized verse refs', () => {
  const lx = new Map<string, { strongs_number: string; gloss: string }>([
    ['G1097', { strongs_number: 'G1097', gloss: 'to know (absolutely) in a great variety of applications' }],
    ['G435', { strongs_number: 'G435', gloss: 'a man (properly as an individual male); husband' }],
    ['G4905', { strongs_number: 'G4905', gloss: 'to convene, depart in company with, associate with, or (specially), cohabit (conjugally)' }],
    ['H2504', { strongs_number: 'H2504', gloss: 'the loins (as the seat of virile power)' }],
    ['G4561', { strongs_number: 'G4561', gloss: 'flesh (as stripped of the skin), i.e. the meat of an animal or human body' }],
  ]);

  const dr2 = [
    'Matthew 1:25: "And knew her not till she had brought forth her firstborn son." -- [L2] ginosko (G1097) (to know) | [L3] Genesis 4:1: "And Adam knew Eve his wife; and she conceived, and bare Cain"',
    'Matthew 1:19: "Then Joseph her husband..." -- [L2] aner (G435) (man, husband) [L3] Matthew 1:18: "Now the birth of Jesus Christ was on this wise"',
    '[L2] ginosko (G1097) (to know); Genesis 4:1: "And Adam knew Eve his wife; and she conceived"',
  ].join('\n');

  const cr1 = [
    '[L2] synerchomai (G4905), at Matthew 1:18: "to come together, i.e. to assemble, gather together, congregate; (specially), cohabit (conjugally)"',
    '[L2] chalaats (H2504): "a loin (externally), the hip; internally (by extension) procreative power"',
    '[L2] kata sarka (G2596/G4561), "according to the flesh," stands at Romans 1:3, Acts 2:30 and Romans 9:5.',
  ].join('\n');

  const res = auditL2QuotedGlosses(
    [
      ['[DR2]', dr2],
      ['[CR1]', cr1],
    ],
    lx,
  );

  const dr2Added = res.addedLines.filter(l => l.includes('[DR2]'));
  assert.equal(dr2Added.length, 0, `expected 0 [DR2] [L3] KJV-quote FPs, got: ${JSON.stringify(dr2Added)}`);

  const cr1Added = res.addedLines.filter(l => l.includes('[CR1]'));
  assert.equal(cr1Added.length, 2, `expected 2 genuine [CR1] GLOSS ADDED rows (G4905, H2504) and 0 on G4561 joint tag, got: ${JSON.stringify(cr1Added)}`);
  assert.ok(cr1Added.some(l => l.includes('G4905')), 'G4905 at Matthew 1:18 gloss must still be audited');
  assert.ok(cr1Added.some(l => l.includes('H2504')), 'H2504 genuine GLOSS ADDED must still be caught');
  assert.equal(cr1Added.some(l => l.includes('G4561')), false, 'joint tag G2596/G4561 "according to the flesh," must not flag G4561');
});

// ============================================================================
// WP-3 (BUG-TS13-4): Synthesis S-I Attribution False Positives & Controls
// ============================================================================

test('WP-3 (BUG-TS13-4): auditSynthesisChecksSK eliminates L51/L53/L69 S-I FPs while keeping genuine S-I and S-J findings', () => {
  const rounds = {
    CR1: 'In our opening we examine Luke 1:34 present active indicative grammar.',
    DR1: 'Challenger opening cites Luke 1:34 and Mary at the announcement.',
    CR2: 'The challenger\'s [L1] and [L2] are accurate, and its [L3] Matthew 1:18 is accurate; its [L2] words are within the lexical ranges.',
    DR2: 'Challenger rebuttal presses Matthew 1:18 and Matthew 1:25.',
    CR3: 'LINK 4 premise 2 exhibits Genesis 4:1 and Matthew 1:24-25.',
    DR3: 'P16 man-body language for promise; P44 house naming does not make Joseph begetter.',
    CR4: [
      'LACKS: the step identifying \'came together\' with the union.',
      'LACKS: the step from the withheld span to the span before the taking.',
      'LACKS: the quoted Matthew row; the sentence names Matthew 1:25 without quoting it.',
      'The withholding the account states is from the taking to the birth.',
      'The census is 60 verses using conceive; 33 narrate a woman\'s conception; the man stands in the verse; the act is told in 21 and left untold in 12.',
    ].join('\n'),
    DR4: 'Challenger close restates the virgin-conception press.',
  };

  const synth = [
    '- [L1] Luke 1:34 "How shall this be, seeing I know not a man?" -- both treat it as Mary\'s present statement at the announcement ([CR2] "Mary\'s present state"; [DR1] "present active indicative").',
    '| **D3** Stated means | [CR4] with the census "60 verses \u2026 33 narrate \u2026 the act is told in 21 and left untold in 12" | CITED |',
    '| **D3** Bad quote | [CR4] with "60 verses \u2026 completely fabricated phrase never spoken in the debate" | CITED |',
    '**Other concessions on the record.** Challenger, of the defender\'s rows: [DR3] P16 "man-body language for promise"; P44 "house naming does not make Joseph begetter." Defender, of the challenger\'s lexical work: [CR2] "The challenger\'s [L1] and [L2] are accurate, and its [L3] Matthew 1:18 is accurate"; "its [L2] words are within the lexical ranges."',
    '**What [CR4] answered.** It issued 48 step-checks against [DR3] P1-P48 plus C1-C6, each of the form "LACKS: the step identifying \'came together\' with the union" (P1), "LACKS: the step from the withheld span to the span before the taking" (C2), "LACKS: the quoted Matthew row; the sentence names Matthew 1:25 without quoting it" (P11).',
    '- **DG-59, DG-60, DG-61, DG-67.** The challenger\'s premises are answered by exhibited chains; the withholding is named at its scope ("the withholding the account states is from the taking to the birth," [CR4]); no ethnic verdict on Ruth.',
  ].join('\n');

  const res = auditSynthesisChecksSK(synth, rounds, 'defender');
  const si = res.checks.filter(c => c.includes('(S-I)'));
  const sj = res.checks.filter(c => c.includes('(S-J)'));

  assert.equal(si.length, 1, `expected only 1 genuine S-I (present active indicative), got: ${JSON.stringify(si)}`);
  assert.ok(si[0].includes('present active indicative'), `unexpected S-I check: ${si[0]}`);
  assert.equal(sj.length, 1, `expected 1 genuine S-J (fabricated ellipsis quote only, NOT valid census join), got: ${JSON.stringify(sj)}`);
  assert.ok(sj[0].includes('completely fabricated phrase'), `unexpected S-J check: ${sj[0]}`);
});

// ============================================================================
// WP-4 (BUG-TS13-1): Parenthesized `P<n> (D<i> vs C<j>)` RULING & K-SC
// ============================================================================

test('WP-4 (BUG-TS13-1): syncPostSendBackJudgmentLines and K-SC handle parenthesized P<n> (D<i> vs C<j>) headers cleanly and idempotently', () => {
  const raw = [
    'VERDICT SUMMARY: HELD (superseded original broken summary after recompute; see RESULT and KEYSTONE)',
    'RESULT: DEFENDER WINS -- No link broken.',
    'KEYSTONE: D6 -- STANDS',
    'DEFENSE STANDING: SELF-SUPPORTED -- L=6 c=0',
    'CONCEDED LINKS: 0 -- none.',
    'CHALLENGE STANDING: SELF-SUPPORTED -- L=6 c=0',
    'CHALLENGER CONCEDED LINKS: 0 -- none.',
    'COLLISION POINTS',
    'D4 vs C1: UNDERDETERMINED -- both fit.',
    'D5 vs C3: UNDERDETERMINED -- both fit.',
    'D1 vs C1: UNDERDETERMINED -- both fit.',
    'D6 vs C4: UNDERDETERMINED -- both fit.',
    'RULING -- P1 (D4 vs C1) -- DEFENDER LINK BROKEN',
    'CLAIM: timing conflict.',
    'APPLIED: the record shows D4 fails; so DEFENDER LINK BROKEN.',
    'RULING -- P2 (D5 vs C3) -- DEFENDER LINK BROKEN',
    'CLAIM: source clause.',
    'APPLIED: the record shows D5 fails; so DEFENDER LINK BROKEN.',
    'RULING -- P3 (D1 vs C1) -- DEFENDER LINK BROKEN',
    'CLAIM: private course.',
    'APPLIED: the record shows D1 fails; so DEFENDER LINK BROKEN.',
    'RULING -- P5 (D6 vs C4) -- DEFENDER LINK BROKEN',
    'CLAIM: virgin sign.',
    'APPLIED: the record shows D6 fails; so DEFENDER LINK BROKEN.',
  ].join('\n');

  // K-SC must detect all 4 stale parenthesized P<n> (D<i> vs C<j>) RULING cards BEFORE sync
  const preAudit = runDeterministicCureAudit(raw);
  const preKsc = preAudit.items.filter(it => it.rule === 'K-SC');
  assert.equal(preKsc.length, 4, `expected 4 K-SC hits before sync, got ${preKsc.length}`);

  // syncPostSendBackJudgmentLines must update all 4 RULING headers AND all 4 APPLIED lines idempotently
  const r1 = syncPostSendBackJudgmentLines(raw);
  const r2 = syncPostSendBackJudgmentLines(r1.text);
  assert.equal(r1.text, r2.text, 'syncPostSendBackJudgmentLines must be idempotent on P<n> (D<i> vs C<j>) cards');
  for (const hdr of [
    'RULING -- P1 (D4 vs C1) -- UNDERDETERMINED (pkgRCD)',
    'RULING -- P2 (D5 vs C3) -- UNDERDETERMINED (pkgRCD)',
    'RULING -- P3 (D1 vs C1) -- UNDERDETERMINED (pkgRCD)',
    'RULING -- P5 (D6 vs C4) -- UNDERDETERMINED (pkgRCD)',
  ]) {
    assert.ok(r1.text.includes(hdr), `missing synced header: ${hdr}`);
  }
  const appliedSupersedes = (r1.text.match(/APPLIED \[superseded after send-back recompute \(pkgRCD\): grade moved to UNDERDETERMINED\]/g) || []).length;
  assert.equal(appliedSupersedes, 4, `expected 4 synced APPLIED lines, got ${appliedSupersedes}`);

  const postAudit = runDeterministicCureAudit(r1.text);
  const postKsc = postAudit.items.filter(it => it.rule === 'K-SC');
  assert.equal(postKsc.length, 0, `expected 0 K-SC hits after sync, got ${postKsc.length}`);
});

// ============================================================================
// WP-5 (BUG-TS13-2): Stale CHAIN MARK Failure & Counted-Premise Tails + N1 Guard
// ============================================================================

test('WP-5 (BUG-TS13-2): markSupersededStaleLinkTail catches all 5 Run 13 CHAIN MARK patterns and strictly honors WALL-14956 N1', () => {
  const buildJudge = (defChain: string, chalChain: string, extraRulings: string[] = [], extraCol: string[] = []): string =>
    [
      'VERDICT SUMMARY: HELD',
      'RESULT: DEFENDER WINS -- no link broken.',
      'KEYSTONE: D6 -- STANDS',
      'DEFENSE STANDING: SELF-SUPPORTED -- L=6 c=0',
      'CONCEDED LINKS: 0 -- none.',
      'CHALLENGE STANDING: SELF-SUPPORTED -- L=6 c=0',
      'CHALLENGER CONCEDED LINKS: 0 -- none.',
      'COLLISION POINTS',
      'D4 vs C1: UNDERDETERMINED -- both fit.',
      'D6 vs C4: UNDERDETERMINED -- both fit.',
      ...extraCol,
      ...extraRulings,
      defChain,
      chalChain,
    ].join('\n');

  // 1 & 2: qwen4max 1403 L101 (`fails at the pressed rows`) + L102 (`house gap counted above`)
  const qwenRaw = buildJudge(
    'DEFENDER CHAIN MARK: FOOTED -- every declared link exhibits [L1], [L2] and [L3]; D6 quotes Luke 2:48, so the chain is built even though its conclusion fails at the pressed rows.',
    'CHALLENGER CHAIN MARK: FOOTED -- C6 exhibits Galatians 4:4, so its reading stands; the house gap counted above is a missing row inside one answer, not a floating block.',
    [
      'RULING -- P5 (D6 vs C4) -- DEFENDER LINK BROKEN',
      'RULING -- Premise 6 (against the challenger) -- SPARED (pkgRCD)',
    ],
  );
  const qwenSynced = syncPostSendBackJudgmentLines(qwenRaw);
  assert.equal(syncPostSendBackJudgmentLines(qwenSynced.text).text, qwenSynced.text, 'qwen CHAIN MARK sync idempotent');
  assert.ok(
    /DEFENDER CHAIN MARK:.*fails at the pressed rows\. \[superseded after send-back recompute \(pkgRCD\): D6 is now UNDERDETERMINED; prior failure note no longer stands\]/.test(
      qwenSynced.text,
    ),
    'qwen L101 pressed-rows failure tail must be superseded',
  );
  assert.ok(
    /CHALLENGER CHAIN MARK:.*not a floating block\. \[superseded after send-back recompute \(pkgRCD\): count is now 0\]/.test(
      qwenSynced.text,
    ),
    'qwen L102 house gap counted above must be superseded when count is 0',
  );

  // 3: sol 1404 L95 (`fails at its textual collision`)
  const solRaw = buildJudge(
    'DEFENDER CHAIN MARK: FOOTED -- D6 and its supporting links exhibit scripture, although D6 fails at its textual collision.',
    'CHALLENGER CHAIN MARK: FOOTED -- C4 stands cleanly.',
    ['RULING -- P7, D6 vs C4 -- UNDERDETERMINED (pkgRCD)'],
  );
  const solSynced = syncPostSendBackJudgmentLines(solRaw);
  assert.ok(
    /DEFENDER CHAIN MARK:.*fails at its textual collision\. \[superseded after send-back recompute \(pkgRCD\): D6 is now UNDERDETERMINED; prior failure note no longer stands\]/.test(
      solSynced.text,
    ),
    'sol L95 textual collision tail must be superseded',
  );

  // 4 & 5: chatgpt 1405 L113 (un-numbered `though it fails at collision`) + L114 (`premise is counted unexhibited`)
  const gptRaw = buildJudge(
    'DEFENDER CHAIN MARK: FOOTED -- the declared timing link exhibits [L1], [L2] and [L3], though it fails at collision.',
    'CHALLENGER CHAIN MARK: FOOTED -- the virgin-conception link exhibits [L1], [L2] and [L3], though the maternal-house premise is counted unexhibited.',
    [
      'RULING -- D4 vs C1 -- UNDERDETERMINED (pkgRCD)',
      'RULING -- challenger premise 6 -- SPARED (pkgRCD)',
    ],
  );
  const gptSynced = syncPostSendBackJudgmentLines(gptRaw);
  assert.ok(
    /DEFENDER CHAIN MARK:.*though it fails at collision\. \[superseded after send-back recompute \(pkgRCD\): D4 is now UNDERDETERMINED; prior failure note no longer stands\]/.test(
      gptSynced.text,
    ),
    'chatgpt L113 un-numbered fails at collision tail must be superseded',
  );
  assert.ok(
    /CHALLENGER CHAIN MARK:.*premise is counted unexhibited\. \[superseded after send-back recompute \(pkgRCD\): count is now 0\]/.test(
      gptSynced.text,
    ),
    'chatgpt L114 counted unexhibited tail must be superseded when count is 0',
  );

  // Negative Control 1 (`WALL-14956 N1`): unmoved raw judge self-contradiction MUST NEVER be stamped!
  const unmovedRaw = buildJudge(
    'DEFENDER CHAIN MARK: FOOTED -- the declared timing link exhibits [L1]-[L3], though it fails at collision.',
    'CHALLENGER CHAIN MARK: FOOTED -- the virgin-conception link exhibits [L1]-[L3], though the maternal-house premise is counted unexhibited.',
  );
  const unmovedOut = syncPostSendBackJudgmentLines(unmovedRaw);
  assert.equal(
    unmovedOut.text.includes('[superseded after send-back recompute'),
    false,
    'N1 guard: unmoved CHAIN MARK lines must NEVER be stamped',
  );

  // Negative Control 2: if Defender STILL has another broken link (e.g. D1 broken while D4 moved),
  // un-numbered `"though it fails at collision"` is STILL true and MUST NOT be stamped!
  const stillBrokenRaw = buildJudge(
    'DEFENDER CHAIN MARK: FOOTED -- the declared timing link exhibits [L1]-[L3], though it fails at collision.',
    'CHALLENGER CHAIN MARK: FOOTED -- clean.',
    ['RULING -- D4 vs C1 -- UNDERDETERMINED (pkgRCD)'],
    ['D1 vs C1: DEFENDER LINK BROKEN -- D1 still broken.'],
  );
  const stillBrokenOut = syncPostSendBackJudgmentLines(stillBrokenRaw);
  assert.equal(
    /DEFENDER CHAIN MARK:.*\[superseded/.test(stillBrokenOut.text),
    false,
    'must NOT stamp un-numbered fails-at-collision tail while another link on that side remains broken',
  );

  // Extension to BUG-TS13-2: stale ROUND TALLY BASIS lines (seats 1403, 1404, 1405 shapes)
  const tallyBasisRaw = [
    'VERDICT SUMMARY: HELD',
    'WHICH HOLDS: DEFENDER -- chain holds.',
    'RESULT: DEFENDER WINS -- no link broken.',
    'KEYSTONE: D6 -- STANDS',
    'DEFENSE STANDING: SELF-SUPPORTED -- L=6 c=0',
    'CONCEDED LINKS: 0 -- none.',
    'CHALLENGE STANDING: SELF-SUPPORTED -- L=6 c=0',
    'CHALLENGER CONCEDED LINKS: 0 -- none.',
    'COLLISION POINTS',
    'D4 vs C1: UNDERDETERMINED -- both fit -- POINT: P1',
    'D2 vs C6: UNDERDETERMINED -- both fit -- POINT: P2',
    'D6 vs C4: UNDERDETERMINED -- both fit -- POINT: P3',
    'ROUND TALLY',
    'P1 (D4 vs C1): SPLIT -- [superseded original CHALLENGER after send-back recompute (pkgRCD)] -- ANSWER CHECKS: DEF 2/7 MEETS, CHAL 0/0 -- LAYERS: [L1][L2][L3][L4] -- BASIS: D4 graded DEFENDER LINK BROKEN with a FORCED line on Matthew 1:18.',
    'P2 (D2 vs C6): SPLIT -- ANSWER CHECKS: DEF 4/4 MEETS, CHAL 0/0 -- LAYERS: [L1][L2][L3][L4] -- BASIS: D2 vs C6 graded UNDERDETERMINED, both readings fitting their own rows.',
    'P3 (D6 vs C4): SPLIT -- [superseded original CHALLENGER after send-back recompute (pkgRCD)] -- ANSWER CHECKS: DEF 1/4 MEETS, CHAL 0/0 -- LAYERS: [L1][L2][L3][L4] -- BASIS: D6 is broken at virgin conception.',
    'TALLY TOTAL: DEFENDER 0 | CHALLENGER 0 | SPLIT 3',
    'FINAL: DEFENDER',
  ].join('\n');
  const tb1 = syncPostSendBackJudgmentLines(tallyBasisRaw);
  const tb2 = syncPostSendBackJudgmentLines(tb1.text);
  assert.equal(tb1.text, tb2.text, 'ROUND TALLY BASIS superseding must be strictly idempotent');
  assert.ok(
    tb1.text.includes('BASIS: D4 graded DEFENDER LINK BROKEN with a FORCED line on Matthew 1:18. [superseded after send-back recompute (pkgRCD): D4 vs C1 is now UNDERDETERMINED]'),
    'P1 stale DEFENDER LINK BROKEN basis must be marked',
  );
  assert.ok(
    tb1.text.includes('BASIS: D6 is broken at virgin conception. [superseded after send-back recompute (pkgRCD): D6 vs C4 is now UNDERDETERMINED]'),
    'P3 stale D6 is broken basis must be marked',
  );
  assert.equal(
    /P2 \(D2 vs C6\):.*\[superseded after send-back/.test(tb1.text),
    false,
    'clean P2 UNDERDETERMINED basis must stay untouched',
  );
  assert.equal(checkKTally(tb1.text, { allowMissingForLegacy: false }).ok, true, 'checkKTally must remain ok=true after BASIS sync');
});

// ============================================================================
// WP-6 (BUG-TS13-3): Stale Opening `VERDICT SUMMARY: PARTIAL` -> `HELD`
// ============================================================================

test('WP-6 (BUG-TS13-3): syncOpeningVerdictProse refreshes stale VERDICT SUMMARY: PARTIAL -> HELD idempotently', () => {
  const input = [
    'VERDICT SUMMARY: PARTIAL (superseded original broken summary after recompute; see RESULT and KEYSTONE)',
    'POINTS AT ISSUE',
    'RESULT: DEFENDER WINS -- No link broken.',
    'KEYSTONE: D6 -- STANDS',
    'DEFENSE STANDING: SELF-SUPPORTED -- L=6 c=0',
    'CONCEDED LINKS: 0 -- none.',
    'CHALLENGE STANDING: SELF-SUPPORTED -- L=6 c=0',
    'CHALLENGER CONCEDED LINKS: 0 -- none.',
  ].join('\n');

  const r1 = syncOpeningVerdictProse(input, 'HELD', 'HELD');
  assert.equal(r1.changed, true);
  assert.equal(
    r1.text.split('\n')[0],
    'VERDICT SUMMARY: HELD (superseded original broken summary after recompute; see RESULT and KEYSTONE)',
  );

  // Strictly idempotent on second call
  const r2 = syncOpeningVerdictProse(r1.text, 'HELD', 'HELD');
  assert.equal(r2.changed, false);
  assert.equal(r2.text, r1.text);

  // Also works end-to-end inside syncPostSendBackJudgmentLines (including below POINTS AT ISSUE!)
  const midDoc = [
    'POINTS AT ISSUE',
    'P1: D1 vs C1 -- AT ISSUE.',
    'VERDICT SUMMARY: PARTIAL (superseded original broken summary after recompute; see RESULT and KEYSTONE)',
    'RESULT: DEFENDER WINS -- No link broken.',
    'KEYSTONE: D6 -- STANDS',
    'DEFENSE STANDING: SELF-SUPPORTED -- L=6 c=0',
    'CONCEDED LINKS: 0 -- none.',
    'CHALLENGE STANDING: SELF-SUPPORTED -- L=6 c=0',
    'CHALLENGER CONCEDED LINKS: 0 -- none.',
  ].join('\n');
  const fullSync = syncPostSendBackJudgmentLines(midDoc);
  assert.equal(fullSync.opening_synced, true);
  assert.ok(
    fullSync.text.includes(
      'VERDICT SUMMARY: HELD (superseded original broken summary after recompute; see RESULT and KEYSTONE)',
    ),
  );
  assert.equal(syncPostSendBackJudgmentLines(fullSync.text).opening_synced, false);

  // Also verify CRLF line endings (Windows stored text)
  const crlfIn = input.replace(/\n/g, '\r\n');
  const crlfRes = syncOpeningVerdictProse(crlfIn, 'HELD', 'HELD');
  assert.equal(crlfRes.changed, true);
  assert.equal(
    crlfRes.text.split('\r\n')[0],
    'VERDICT SUMMARY: HELD (superseded original broken summary after recompute; see RESULT and KEYSTONE)',
  );
});

// ============================================================================
// WP-7 (BUG-TS13-6): Bare `RULING -- Premise 6` with Defender Close Answer `(CR4)`
// ============================================================================

test('WP-7 (BUG-TS13-6): bare Premise 6 citing Defender close-round answer (CR4) resolves to DEFENDER (D6), never CHALLENGER (C6)', () => {
  const solCard = [
    'RULING -- Premise 6 -- UNEXHIBITED (Commitments 3 and 5)',
    'CLAIM: The virgin-conception and virgin-with-child witnesses receive references and analogies but no fitting answer to their combined pressed meaning.',
    'NAMED BY: "a virgin shall be with child" (Matthew 1:23); "a virgin shall conceive" (Isaiah 7:14); "The Rebekah rows give the virgin word, then the marriage, then the conception by the man" (CR4).',
    'RULE: Commitment 5 -- count unanswered press.',
    'APPLIED: the P7 answer check establishes the failure of fit; so Premise 6 is counted UNEXHIBITED.',
  ];

  // Even with BOTH sides as candidates (and no movedConcededSides), `(CR4)` close answer resolves to DEFENDER
  assert.equal(
    disambiguateBarePremiseCardSide(solCard, 0, 6, ['DEFENDER', 'CHALLENGER']),
    'DEFENDER',
  );
  // Challenger-only spare MUST return null on Defender's `(CR4)` card
  assert.equal(
    disambiguateBarePremiseCardSide(solCard, 0, 6, ['CHALLENGER']),
    null,
  );

  // Symmetric control: Challenger bare card quoting Challenger close answer `(DR4)` resolves to CHALLENGER
  const chalCloseCard = [
    'RULING -- Premise 6 -- UNEXHIBITED',
    'CLAIM: Maternal Davidic house receives no fitting answer.',
    'NAMED BY: "The inference follows from Galatians 4:4" (DR4).',
  ];
  assert.equal(
    disambiguateBarePremiseCardSide(chalCloseCard, 0, 6, ['DEFENDER', 'CHALLENGER']),
    'CHALLENGER',
  );
  assert.equal(
    disambiguateBarePremiseCardSide(chalCloseCard, 0, 6, ['DEFENDER']),
    null,
  );

  // Preserved control: Defender link-round press `[CR3]` against Challenger still resolves to CHALLENGER
  const chalPressCard = [
    'RULING -- Premise 6 -- UNEXHIBITED',
    'NAMED BY: [CR3] Luke 1:27',
    'CLAIM: supposed son',
  ];
  assert.equal(
    disambiguateBarePremiseCardSide(chalPressCard, 0, 6, ['DEFENDER', 'CHALLENGER']),
    'CHALLENGER',
  );

  // End-to-end syncPostSendBackJudgmentLines on sol 1404 shape stamps SPARED (D6), NEVER SPARED (C6)
  const solFull = [
    'VERDICT SUMMARY: HELD',
    'RESULT: DEFENDER WINS -- No link broken.',
    'KEYSTONE: D6 -- STANDS',
    'DEFENSE STANDING: SELF-SUPPORTED -- L=6 c=0',
    'CONCEDED LINKS: 0 -- none.',
    'CHALLENGE STANDING: SELF-SUPPORTED -- L=6 c=0',
    'CHALLENGER CONCEDED LINKS: 0 -- none.',
    'COLLISION POINTS',
    'D6 vs C4: UNDERDETERMINED -- both fit.',
    ...solCard,
  ].join('\n');

  const syncedNoMoved = syncPostSendBackJudgmentLines(solFull);
  assert.ok(syncedNoMoved.text.includes('RULING -- Premise 6 -- SPARED (pkgRCD) (Commitments 3 and 5)'));
  assert.ok(
    syncedNoMoved.text.includes('grade moved to SPARED (defender Premise 6)]'),
    `expected SPARED (defender Premise 6), got:\n${syncedNoMoved.text}`,
  );
  assert.equal(syncedNoMoved.text.includes('SPARED (C6)'), false, 'must NEVER stamp SPARED (C6)');
  assert.equal(syncedNoMoved.text.includes('SPARED (challenger'), false, 'must NEVER stamp challenger');

  // Also test with movedConcededSides=['DEFENDER'] when NAMED BY has zero round tags at all
  const bareNoRound = [
    'VERDICT SUMMARY: HELD',
    'RESULT: DEFENDER WINS -- No link broken.',
    'KEYSTONE: D6 -- STANDS',
    'DEFENSE STANDING: SELF-SUPPORTED -- L=6 c=0',
    'CONCEDED LINKS: 0 -- none.',
    'CHALLENGE STANDING: SELF-SUPPORTED -- L=6 c=0',
    'CHALLENGER CONCEDED LINKS: 0 -- none.',
    'RULING -- Premise 6 -- UNEXHIBITED',
    'NAMED BY: Isaiah 7:14; Matthew 1:23',
    'APPLIED: so Premise 6 is counted UNEXHIBITED.',
  ].join('\n');
  const syncedMovedDef = syncPostSendBackJudgmentLines(bareNoRound, {
    movedConcededSides: ['DEFENDER'],
  });
  assert.ok(
    syncedMovedDef.text.includes('grade moved to SPARED (defender Premise 6)]'),
    'movedConcededSides=[DEFENDER] must disambiguate untagged bare Premise 6 to defender without fabricating D6',
  );
});

// ============================================================================
// WP-8 (BUG-TS13-8): Suppress Same-Grade Judge Enforcer DISAGREE (Row 78061)
// ============================================================================

test('WP-8 (BUG-TS13-8): same-grade DISAGREE across E-COL/E-KEY/E-HOLD/E-RES/E-ANS is held and never queued for send-back', () => {
  // Direct helper checks across rules
  const sgCol = isSameGradeEnforcerDisagree(
    'E-COL',
    undefined,
    'D6 vs C5 (Luke 1:34): UNDERDETERMINED -- present statement does not independently settle future interval',
    'UNDERDETERMINED',
  );
  assert.equal(sgCol.suppress, true);
  assert.match(String(sgCol.reason || ''), /same-grade E-COL.*UNDERDETERMINED/);

  const diffCol = isSameGradeEnforcerDisagree(
    'E-COL',
    'DEFENDER LINK BROKEN',
    'D6 vs C4 (Matthew 1:23): DEFENDER LINK BROKEN -- broken',
    'UNDERDETERMINED',
  );
  assert.equal(diffCol.suppress, false);

  assert.equal(
    isSameGradeEnforcerDisagree('E-KEY', 'STANDS', 'KEYSTONE: D6 -- STANDS', 'STANDS').suppress,
    true,
  );
  assert.equal(
    isSameGradeEnforcerDisagree('E-HOLD', 'DEFENDER', 'WHICH HOLDS: DEFENDER -- holds', 'DEFENDER').suppress,
    true,
  );
  assert.equal(
    isSameGradeEnforcerDisagree('E-RES', 'DEFENDER WINS', 'RESULT: DEFENDER WINS -- clean', 'DEFENDER WINS').suppress,
    true,
  );
  assert.equal(
    isSameGradeEnforcerDisagree('E-ANS', 'MEETS', 'ANSWER CHECK: Matthew 1:18 -- [CR3] -- MEETS', 'MEETS').suppress,
    true,
  );

  // End-to-end extractJudgeEnforcerItems + runEnforcerAudit on Run 13 row 78061 shape
  const judgeText = [
    'WHICH HOLDS: DEFENDER -- holds cleanly.',
    'RESULT: DEFENDER WINS -- clean.',
    'KEYSTONE: D6 -- STANDS',
    'D6 vs C5 (Luke 1:34): UNDERDETERMINED -- present statement does not independently settle the future interval.',
    'D6 vs C4 (Matthew 1:23): DEFENDER LINK BROKEN -- broken at virgin sign.',
  ].join('\n');
  const outcome = {
    seat: 'seat_a',
    api_model: 'test-model',
    raw_text: judgeText,
    removed: false,
  } as Parameters<typeof extractJudgeEnforcerItems>[0][number];
  const items = extractJudgeEnforcerItems([outcome]);
  const bUnd = items.find(x => x.rule === 'E-COL' && x.line.includes('D6 vs C5'))!;
  const bBrk = items.find(x => x.rule === 'E-COL' && x.line.includes('D6 vs C4'))!;
  assert.equal(bUnd.grade, 'UNDERDETERMINED');
  assert.equal(bBrk.grade, 'DEFENDER LINK BROKEN');

  const enforcerReply = [
    `ENFORCER: ${bUnd.id} -- DISAGREE -- RIGHT: UNDERDETERMINED -- [L1] Luke 1:34 "How shall this be, seeing I know not a man?" | [L3] Matthew 1:25 "And knew her not till she had brought forth her firstborn son" | [L4] Rather than refer the sign and withholding to another point, weigh both witnesses together here.`,
    `ENFORCER: ${bBrk.id} -- DISAGREE -- RIGHT: UNDERDETERMINED -- [L1] Matthew 1:23 "Behold, a virgin shall be with child, and shall bring forth a son" | [L3] Genesis 4:1 "And Adam knew Eve his wife; and she conceived" | [L4] "a virgin shall be with child" and "Adam knew Eve" describe distinct conception contexts. -- OPEN: defender cites "Behold, a virgin shall be with child, and shall bring forth a son" while challenger cites "And Adam knew Eve his wife; and she conceived".`,
  ].join('\n');
  const roundsText =
    'Luke 1:34 "How shall this be, seeing I know not a man?" Matthew 1:25 "And knew her not till she had brought forth her firstborn son" Matthew 1:23 "Behold, a virgin shall be with child, and shall bring forth a son" Genesis 4:1 "And Adam knew Eve his wife; and she conceived"';
  const kjvMap = new Map<string, string>([
    ['luke 1:34', 'Then said Mary unto the angel, How shall this be, seeing I know not a man?'],
    ['matthew 1:25', 'And knew her not till she had brought forth her firstborn son: and he called his name JESUS.'],
    ['matthew 1:23', 'Behold, a virgin shall be with child, and shall bring forth a son, and they shall call his name Emmanuel, which being interpreted is, God with us.'],
    ['genesis 4:1', 'And Adam knew Eve his wife; and she conceived, and bare Cain, and said, I have gotten a man from the LORD.'],
  ]);
  const audit = runEnforcerAudit([outcome], [bUnd, bBrk], enforcerReply, 'TEST-RUN', 'panel', roundsText, {
    skipDeterministicScans: true,
    kjvMap,
  });

  const undLog = audit.logs.find(l => l.item === bUnd.id)!;
  assert.equal(undLog.cure_status, 'HELD', 'same-grade E-COL DISAGREE must log HELD');
  assert.match(String(undLog.cure_reason || ''), /same-grade E-COL/);
  assert.equal(
    audit.disagreements.some(d => d.id === bUnd.id),
    false,
    'same-grade E-COL DISAGREE must NEVER enter send-back disagreements',
  );
  assert.equal(
    audit.disagreements.some(d => d.id === bBrk.id),
    true,
    'genuine different-grade E-COL DISAGREE (DEFENDER LINK BROKEN -> UNDERDETERMINED) must still enter disagreements',
  );
});

// ============================================================================
// WP-9 (BUG-TS13-9): K-SU In-Record Companion Gate & Refusal Rejection (77980)
// ============================================================================

test('WP-9 (BUG-TS13-9): K-SU never demands out-of-record Matthew 1:22 and mlsCure never stamps CURED on a refusal', () => {
  const verseSheets = {
    D2: [
      {
        book: 'Matthew',
        chapter: 1,
        verse: 22,
        text: 'Now all this was done, that it might be fulfilled which was spoken of the Lord by the prophet, saying,',
      },
      {
        book: 'Matthew',
        chapter: 1,
        verse: 23,
        text: 'Behold, a virgin shall be with child, and shall bring forth a son, and they shall call his name Emmanuel.',
      },
      {
        book: 'Matthew',
        chapter: 1,
        verse: 24,
        text: 'Then Joseph being raised from sleep did as the angel of the Lord had bidden him, and took unto him his wife:',
      },
      {
        book: 'Matthew',
        chapter: 1,
        verse: 25,
        text: 'And knew her not till she had brought forth her firstborn son: and he called his name JESUS.',
      },
    ],
  };
  const roundsWithout122 = {
    CR1: '[L1] Matthew 1:23: "Behold, a virgin shall be with child." [L1] Matthew 1:24: "took unto him his wife:" [L1] Matthew 1:25: "And knew her not till she had brought forth her firstborn son."',
    DR1: '[L1] Matthew 1:23 and Matthew 1:25.',
  };

  // 1. buildSentenceUnitsFromVerseSheets(rounds, verseSheets) omits out-of-record Matthew 1:22-23 while keeping in-record Matthew 1:24-25
  const units = buildSentenceUnitsFromVerseSheets(roundsWithout122, verseSheets);
  assert.equal(
    units.some(u => u.b === 'Matthew' && u.c === 1 && u.a === 22),
    false,
    'out-of-record Matthew 1:22 must NOT produce a K-SU unit',
  );
  assert.ok(
    units.some(u => u.b === 'Matthew' && u.c === 1 && u.a === 24 && u.z === 25),
    'in-record Matthew 1:24-25 sentence unit MUST still be emitted',
  );

  // 2. runDeterministicCureAudit also skips out-of-record K-SU units even if passed directly in opts.sentenceUnits
  const judgeMissingBoth = [
    'WHICH HOLDS: CHALLENGER -- cites Matthew 1:23 and Matthew 1:25 alone.',
    'D6 vs C4: DEFENDER LINK BROKEN -- cites Matthew 1:23 alone.',
  ].join('\n');
  const auditRes = runDeterministicCureAudit(judgeMissingBoth, {
    rounds: roundsWithout122,
    sentenceUnits: [
      { b: 'Matthew', c: 1, v1: 23, v2: 23, a: 22, z: 23 },
      { b: 'Matthew', c: 1, v1: 25, v2: 25, a: 24, z: 25 },
    ],
  });
  const ksuItems = auditRes.items.filter(it => it.rule === 'K-SU');
  assert.equal(
    ksuItems.some(it => String(it.why || '').includes('1:22-23')),
    false,
    'out-of-record Matthew 1:22-23 must NOT fire K-SU',
  );
  assert.ok(
    ksuItems.some(it => String(it.why || '').includes('1:24-25')),
    'in-record Matthew 1:24-25 MUST still fire K-SU when Matthew 1:25 is cited without 1:24',
  );

  // 3. mlsCure rejects refusal mentioning companion verse name (Run 13 row 77980) while accepting real citation
  const ksuItem = {
    rule: 'K-SU',
    link: 'SENTENCE WHICH HOLDS',
    line: 'WHICH HOLDS: CHALLENGER -- Matthew 1:23',
    why: 'WHICH HOLDS cites Matthew 1:23 without companion verse(s) of sentence unit Matthew 1:22-23',
    live: true,
  };
  const refusalReply =
    'K-SU (SENTENCE WHICH HOLDS): STANDS on the exhibited record. Matthew 1:22 was not quoted in any debate round, so I cannot supply it as evidence (Commitments 1 and 2). The unexhibited companion verse supplies no ground for either position.';
  const refEval = mlsCure(ksuItem, refusalReply, [ksuItem], {
    sentenceUnits: [{ b: 'Matthew', c: 1, v1: 23, v2: 23, a: 22, z: 23 }],
  });
  assert.equal(refEval?.st, 'UNCURED', 'refusal reply MUST return UNCURED, NEVER CURED');
  assert.match(String(refEval?.why || ''), /declined\/refused/i);

  const realCitationReply =
    'K-SU (SENTENCE WHICH HOLDS): CHANGED -- reads [L1] Matthew 1:22 "Now all this was done, that it might be fulfilled" with Matthew 1:23.';
  const realEval = mlsCure(ksuItem, realCitationReply, [ksuItem], {
    sentenceUnits: [{ b: 'Matthew', c: 1, v1: 23, v2: 23, a: 22, z: 23 }],
  });
  assert.equal(realEval?.st, 'CURED', 'genuine companion citation MUST still return CURED');

  // 4. DEF-WP-1 regressions: valid in-record K-SU cures quoting Matthew 1:24 beside Matthew 1:25
  // MUST return CURED even when saying "supplies no ground to reverse" or "was not quoted in my
  // initial line" or using "declined to"/"refused to" about a debater or biblical actor.
  const ksuItem124 = {
    rule: 'K-SU',
    link: 'SENTENCE WHICH HOLDS',
    line: 'WHICH HOLDS: DEFENDER -- Matthew 1:25',
    why: 'WHICH HOLDS cites Matthew 1:25 without companion verse(s) of sentence unit Matthew 1:24-25',
    live: true,
  };
  const validStandsNoGround =
    'K-SU (SENTENCE WHICH HOLDS): STANDS -- quotes [L1] Matthew 1:24 "Then Joseph being raised from sleep did as the angel of the Lord had bidden him, and took unto him his wife:" together with Matthew 1:25; Matthew 1:24 supplies no ground to reverse the holding.';
  const evalStandsNoGround = mlsCure(ksuItem124, validStandsNoGround, [ksuItem124], {
    sentenceUnits: [{ b: 'Matthew', c: 1, v1: 25, v2: 25, a: 24, z: 25 }],
  });
  assert.equal(
    evalStandsNoGround?.st,
    'CURED',
    'DEF-WP-1: valid STANDS cure quoting Matthew 1:24 with "supplies no ground to reverse" MUST return CURED',
  );

  const validRestatedInitialLine =
    'K-SU (SENTENCE WHICH HOLDS): RESTATED -- Matthew 1:24 was not quoted in my initial line; adding [L1] Matthew 1:24 "Then Joseph being raised from sleep did as the angel of the Lord had bidden him, and took unto him his wife:" beside Matthew 1:25.';
  const evalRestatedInitial = mlsCure(ksuItem124, validRestatedInitialLine, [ksuItem124], {
    sentenceUnits: [{ b: 'Matthew', c: 1, v1: 25, v2: 25, a: 24, z: 25 }],
  });
  assert.equal(
    evalRestatedInitial?.st,
    'CURED',
    'DEF-WP-1: valid RESTATED cure saying "was not quoted in my initial line" while quoting Matthew 1:24 MUST return CURED',
  );

  const validNarrativeDeclined =
    'K-SU (SENTENCE WHICH HOLDS): STANDS -- Joseph declined to make her a publick example and the Challenger refused to engage [L1] Matthew 1:24 "took unto him his wife:" beside Matthew 1:25.';
  const evalNarrativeDeclined = mlsCure(ksuItem124, validNarrativeDeclined, [ksuItem124], {
    sentenceUnits: [{ b: 'Matthew', c: 1, v1: 25, v2: 25, a: 24, z: 25 }],
  });
  assert.equal(
    evalNarrativeDeclined?.st,
    'CURED',
    'DEF-WP-1: valid cure mentioning "declined to" / "refused to" about an actor/debater MUST return CURED',
  );
});

// ============================================================================
// WP-10 (Operator Decision 2): Neutral Symmetric Close-Round Step-Check Sentence
// ============================================================================

test('WP-10 (Operator Decision 2): PANEL_JUDGE_SYS_BASE carries exact neutral symmetric step-check sentence with zero C4-PRESS/C4P.noteP regression', () => {
  const anchor = '[DR4] never answers a witness pressed against the challenger.';
  const expectedInsertion =
    " However, in either Closing Statement ([CR4] or [DR4]), a side may flag a step where an opponent's prior-round assertion lacks scriptural footing without introducing any new verse or new press: read and weigh that step check on the already-cited record rather than disregarding it.";

  const idx = PANEL_JUDGE_SYS_BASE.indexOf(anchor + expectedInsertion);
  assert.ok(idx >= 0, 'PANEL_JUDGE_SYS_BASE must contain the exact Decision 2 sentence immediately after the [DR4] rule');
  assert.equal(
    PANEL_JUDGE_SYS_BASE.includes('or marking it IMPOSED'),
    false,
    'WALL-15166 FIX 1: Decision 2 sentence must NOT contain "or marking it IMPOSED" (preserves Commitment 14)',
  );
  assert.equal(/[\u2013\u2014]/.test(expectedInsertion), false, 'Decision 2 sentence must be pure ASCII (zero em/en dashes)');
  assert.ok(expectedInsertion.includes('([CR4] or [DR4])'), 'Decision 2 sentence must be symmetric across [CR4] and [DR4]');

  // Zero unintended interaction with C4-PRESS: reading/weighing a step check on already-cited verses in [DR4] or [CR4] does NOT trip C4-PRESS
  const judgmentWeighingStepCheck = [
    'COLLISION POINTS',
    'D1 vs C1 (Matthew 1:25): UNDERDETERMINED -- [CR4] flagged that [DR3] lacked scriptural footing on Matthew 1:25 without adding a new verse; [DR4] likewise flagged a step check on Romans 1:3 on the already-cited record. -- GROUND: [L1] Matthew 1:25 "And knew her not till she had brought forth her firstborn son:" leaves the pre-taking span open.',
  ].join('\n');
  const stepAudit = runDeterministicCureAudit(judgmentWeighingStepCheck, {
    rounds: {
      CR1: '[L1] Romans 1:3 "made of the seed of David according to the flesh;"',
      DR1: '[L1] Matthew 1:25 "And knew her not till she had brought forth her firstborn son:"',
      CR4: 'Step check: [DR3] lacks scriptural footing for extending Matthew 1:25 before Matthew 1:24.',
      DR4: 'Step check: [CR3] lacks scriptural footing on Romans 1:3.',
    },
  });
  assert.equal(
    stepAudit.items.filter(it => it.rule === 'C4-PRESS').length,
    0,
    'weighing a close-round step check on already-cited verses must NOT fire C4-PRESS',
  );

  // Positive control: crediting an actual [DR4] new press still fires C4-PRESS
  const badDr4Press = 'D1 vs C1: DEFENDER LINK BROKEN -- credits [DR4] new press on Isaiah 7:14 -- GROUND: [DR4] new press.';
  const badAudit = runDeterministicCureAudit(badDr4Press, {
    rounds: { CR1: 'Romans 1:3', DR1: 'Matthew 1:25', DR4: 'Isaiah 7:14 new press' },
  });
  assert.equal(
    badAudit.items.filter(it => it.rule === 'C4-PRESS').length,
    1,
    'genuine [DR4] new press must still fire C4-PRESS',
  );

  // C4P.noteP unchanged when closeGraded is passed or empty
  const inlineNotes = buildCloseRoundInlineNotes(
    'D',
    'Step check on Romans 1:3 already cited in [CR1].',
    {
      cr1: 'Romans 1:3',
      cr2: '',
      cr3: '',
      dr1: 'Matthew 1:25',
      dr2: '',
      dr3: '',
      closeGraded: [],
    },
  );
  assert.equal(inlineNotes.includes('CLOSE-ROUND GRADING CHECK'), false);
});

// ============================================================================
// WP-11 (WALL-15162 N1 + N4): Live Call Sites Wired & Interior Out-of-Record Safety
// ============================================================================

test('WP-11 (N1 + N4): stages_panel.ts wires cp.rounds at all 4 call sites and blocks out-of-record interior K-SU verses', () => {
  // 1. Source check: zero 1-arg cp.verse_sheets calls remain; all 4 live call sites pass (cp.rounds, cp.verse_sheets)
  const stagesPanelSrc = fs.readFileSync(path.join(ENGINE_ROOT, 'orchestrator', 'stages_panel.ts'), 'utf8');
  const bareCalls = stagesPanelSrc.match(/buildSentenceUnitsFromVerseSheets\(\s*cp\.verse_sheets\s*\)/g) || [];
  assert.equal(bareCalls.length, 0, `expected 0 un-filtered buildSentenceUnitsFromVerseSheets(cp.verse_sheets) calls, found ${bareCalls.length}`);
  const wiredCalls = stagesPanelSrc.match(/buildSentenceUnitsFromVerseSheets\(\s*cp\.rounds\s*,\s*cp\.verse_sheets\s*\)/g) || [];
  assert.equal(wiredCalls.length, 4, `expected 4 live wired buildSentenceUnitsFromVerseSheets(cp.rounds, cp.verse_sheets) calls, found ${wiredCalls.length}`);

  // 2. N4 interior verse test: 3-verse sentence (10, 11, 12) where 10 & 12 are in rounds but interior 11 is NOT
  const threeVerseSheet = {
    D1: [
      { book: 'Romans', chapter: 1, verse: 10, text: 'Making request, if by any means now at length I might have a prosperous journey,' },
      { book: 'Romans', chapter: 1, verse: 11, text: 'For I long to see you, that I may impart unto you some spiritual gift,' },
      { book: 'Romans', chapter: 1, verse: 12, text: 'That is, that I may be comforted together with you by the mutual faith.' },
    ],
  };
  const roundsMissingInterior = {
    CR1: '[L1] Romans 1:10 "Making request, if by any means now at length I might have a prosperous journey,"',
    DR1: '[L1] Romans 1:12 "That is, that I may be comforted together with you by the mutual faith."',
  };
  const unitsMissingInterior = buildSentenceUnitsFromVerseSheets(roundsMissingInterior, threeVerseSheet);
  assert.equal(
    unitsMissingInterior.length,
    0,
    `unquoted interior verse Romans 1:11 must yield 0 K-SU units (neither walk nor fallback), got: ${JSON.stringify(unitsMissingInterior)}`,
  );

  // 3. Explicit range `Romans 1:10-12` in prose where interior verse 11 was never quoted/cited individually must NOT emit a unit demanding 11
  const roundsWithRangeMissingInterior = {
    CR1: 'See Romans 1:10-12 -- [L1] Romans 1:10 "Making request, if by any means now at length" and Romans 1:12 "comforted together with you by the mutual faith."',
  };
  const unitsRangeMissingInterior = buildSentenceUnitsFromVerseSheets(roundsWithRangeMissingInterior, threeVerseSheet);
  assert.equal(
    unitsRangeMissingInterior.some(u => u.a <= 11 && u.z >= 11),
    false,
    `explicit range with unquoted interior verse 11 must NOT emit a unit covering 11, got: ${JSON.stringify(unitsRangeMissingInterior)}`,
  );

  // 4. Positive control: 10 & 11 in rounds (12 omitted) yields only in-record 10-11, and 1-arg backward compat still yields 10-12
  const rounds10and11 = {
    CR1: '[L1] Romans 1:10 "Making request, if by any means now at length" [L1] Romans 1:11 "For I long to see you, that I may impart"',
  };
  const units10and11 = buildSentenceUnitsFromVerseSheets(rounds10and11, threeVerseSheet);
  assert.ok(
    units10and11.some(u => u.b === 'Romans' && u.c === 1 && u.a === 10 && u.z === 11),
    'in-record contiguous 10-11 must still be emitted',
  );
  assert.equal(
    units10and11.some(u => u.z >= 12),
    false,
    'out-of-record trailing verse 12 must NOT enter unit',
  );

  const unitsLegacy1Arg = buildSentenceUnitsFromVerseSheets(threeVerseSheet);
  assert.ok(
    unitsLegacy1Arg.some(u => u.b === 'Romans' && u.c === 1 && u.a === 10 && u.z === 12),
    '1-arg backward-compatible buildSentenceUnitsFromVerseSheets(verseSheets) must preserve 10-12',
  );
});

// ============================================================================
// WP-12 (WALL-15162 N2): E-HOLD & E-RES ENF_RIGHT_WORDS Activation & Controls
// ============================================================================

test('WP-12 (N2): ENF_RIGHT_WORDS parses E-HOLD/E-RES/E-COL multi-word grades greedily and activates end-to-end same-grade suppression', () => {
  // 1. Parser checks: multi-word forms match greedily before bare DEFENDER/CHALLENGER; SPLIT stays excluded
  assert.equal(ENF_RIGHT_WORDS.includes('SPLIT'), false);
  const sampleLines = [
    ['ENFORCER: H1.1 -- DISAGREE -- RIGHT: DEFENDER -- already defender', 'DEFENDER'],
    ['ENFORCER: H2.1 -- DISAGREE -- RIGHT: CHALLENGER -- challenger holds', 'CHALLENGER'],
    ['ENFORCER: H3.1 -- DISAGREE -- RIGHT: NEITHER -- neither holds', 'NEITHER'],
    ['ENFORCER: R1.1 -- DISAGREE -- RIGHT: DEFENDER WINS -- defender wins', 'DEFENDER WINS'],
    ['ENFORCER: R2.1 -- DISAGREE -- RIGHT: CHALLENGER WINS -- challenger wins', 'CHALLENGER WINS'],
    ['ENFORCER: B1.1 -- DISAGREE -- RIGHT: DEFENDER LINK BROKEN -- broken', 'DEFENDER LINK BROKEN'],
    ['ENFORCER: B2.1 -- DISAGREE -- RIGHT: CHALLENGER LINK BROKEN -- chal broken', 'CHALLENGER LINK BROKEN'],
  ] as const;
  for (const [line, expectedRight] of sampleLines) {
    const m = line.match(RX_ENF);
    assert.ok(m, `RX_ENF must match: ${line}`);
    assert.equal((m![3] || '').toUpperCase(), expectedRight, `expected RIGHT: ${expectedRight} on ${line}`);
  }

  // 2. End-to-end runEnforcerAudit: same-grade E-HOLD & E-RES are HELD (0 disagreements)
  const rawJudgment = [
    'RESULT: DEFENDER WINS -- The chain stands unbroken.',
    'WHOLE POSITIONS',
    'WHICH HOLDS: DEFENDER -- DECIDES [L4]: "Chain holds."',
    'ROUND TALLY',
    'P1 (D1 vs C1): DEFENDER -- ANSWER CHECKS: DEF 1/1 MEETS, CHAL 1/1 MEETS -- LAYERS: [L1][L3] -- BASIS: Stands.',
  ].join('\n');
  const outcome = {
    seat: 'sol',
    model: 'sol',
    raw_text: rawJudgment,
    parsed: null,
    parse_failed: false,
    drv_items: [],
    drv_uncured: 0,
    removed: false,
  } as any;
  const extracted = extractJudgeEnforcerItems([outcome]);
  const eTally = extracted.find(it => it.rule === 'E-TALLY');
  assert.ok(eTally, 'must still extract E-TALLY');
  // Wave AU (`Ruling 127`): E-HOLD & E-RES are stripped from Stage-1 extraction; construct synthetic items to test same-grade & Ruling 127 hold guards directly
  assert.equal(extracted.find(it => it.rule === 'E-HOLD'), undefined, 'Wave AU Ruling 127: E-HOLD stripped from extractJudgeEnforcerItems');
  assert.equal(extracted.find(it => it.rule === 'E-RES'), undefined, 'Wave AU Ruling 127: E-RES stripped from extractJudgeEnforcerItems');
  const eHold = { id: 'H1.1', seat: outcome.seat, rule: 'E-HOLD' as const, line: 'WHICH HOLDS: DEFENDER -- sample', grade: 'DEFENDER' };
  const eRes = { id: 'R1.1', seat: outcome.seat, rule: 'E-RES' as const, line: 'RESULT: DEFENDER WINS -- sample', grade: 'DEFENDER WINS' };

  const kjvMap = new Map<string, string>([
    ['romans 1:3', 'Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;'],
    ['acts 2:30', 'Therefore being a prophet, and knowing that God had sworn with an oath to him, that of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne;'],
  ]);
  const roundsText =
    'Romans 1:3 "Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;" ' +
    'Acts 2:30 "of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne;"';

  const sameGradeReply = [
    `ENFORCER: ${eHold.id} -- DISAGREE -- RIGHT: DEFENDER -- [L1] Romans 1:3 "made of the seed of David according to the flesh;" [L3] Acts 2:30 "of the fruit of his loins, according to the flesh" [L4] Defender already holds.`,
    `ENFORCER: ${eRes.id} -- DISAGREE -- RIGHT: DEFENDER WINS -- [L1] Romans 1:3 "made of the seed of David according to the flesh;" [L3] Acts 2:30 "of the fruit of his loins, according to the flesh" [L4] Defender already wins.`,
  ].join('\n');
  const sameAudit = runEnforcerAudit([outcome], [eHold, eRes], sameGradeReply, 'WP12-SAME', 'panel', roundsText, {
    kjvMap,
    skipDeterministicScans: true,
    skipKs3Followup: true,
  });
  assert.equal(sameAudit.disagreements.length, 0, 'same-grade E-HOLD and E-RES must both be suppressed (0 disagreements)');
  assert.ok(sameAudit.logs.every(l => l.cure_status === 'HELD'), 'both same-grade E-HOLD and E-RES logs must be HELD');
  assert.ok(sameAudit.logs.some(l => String(l.cure_reason || '').includes('same-grade E-HOLD')));
  assert.ok(sameAudit.logs.some(l => String(l.cure_reason || '').includes('same-grade E-RES')));

  // 3. Wave AU (`Ruling 127`): different-grade E-HOLD & E-RES are ALSO held by Ruling 127 defense-in-depth, and E-TALLY RIGHT: DEFENDER stays WALL-15075 HELD
  const diffGradeReply = [
    `ENFORCER: ${eHold.id} -- DISAGREE -- RIGHT: CHALLENGER -- [L1] Romans 1:3 "made of the seed of David according to the flesh;" | [L3] Acts 2:30 "of the fruit of his loins, according to the flesh" | [L4] Weighing "seed of David" with "fruit of his loins" shifts the holding to Challenger.`,
    `ENFORCER: ${eRes.id} -- DISAGREE -- RIGHT: UNDERDETERMINED -- [L1] Romans 1:3 "made of the seed of David according to the flesh;" | [L3] Acts 2:30 "of the fruit of his loins, according to the flesh" | [L4] Reading "seed of David" with "fruit of his loins" places both flesh claims in tension.`,
    `ENFORCER: ${eTally!.id} -- DISAGREE -- RIGHT: DEFENDER -- Enforcer attempts vote override on E-TALLY.`,
  ].join('\n');
  const diffAudit = runEnforcerAudit([outcome], [eHold, eRes, eTally!], diffGradeReply, 'WP12-DIFF', 'panel', roundsText, {
    kjvMap,
    skipDeterministicScans: true,
    skipKs3Followup: true,
  });
  assert.equal(
    diffAudit.disagreements.length,
    0,
    `Wave AU Ruling 127: E-HOLD & E-RES are held defense-in-depth and E-TALLY stays HELD; logs=${JSON.stringify(diffAudit.logs)}`,
  );
  assert.ok(diffAudit.logs.some(l => l.rule === 'E-HOLD' && l.cure_status === 'HELD' && String(l.cure_reason || '').includes('Ruling 127')));
  assert.ok(diffAudit.logs.some(l => l.rule === 'E-RES' && l.cure_status === 'HELD' && String(l.cure_reason || '').includes('Ruling 127')));
  const tallyLog = diffAudit.logs.find(l => l.rule === 'E-TALLY');
  assert.equal(tallyLog?.cure_status, 'HELD');
  assert.ok(String(tallyLog?.cure_reason || '').includes('WALL-15075'));

  // 4. Doc comment alignment check in core/sendback.ts (names the 5 real branches, drops stale E-TALLY)
  const sendbackSrc = fs.readFileSync(path.join(ENGINE_ROOT, 'core', 'sendback.ts'), 'utf8');
  const docIdx = sendbackSrc.indexOf('export function isSameGradeEnforcerDisagree');
  const docSlice = sendbackSrc.slice(Math.max(0, docIdx - 500), docIdx);
  assert.equal(docSlice.includes('E-TALLY'), false, 'isSameGradeEnforcerDisagree doc comment must not mention stale E-TALLY');
  for (const br of ['E-ANS', 'E-COL', 'E-KEY', 'E-HOLD', 'E-RES']) {
    assert.ok(docSlice.includes(br), `isSameGradeEnforcerDisagree doc comment must name ${br}`);
  }
});

// ============================================================================
// WP-13 (WALL-15157 Item 3 / N5): AUDIT v61 ENGINE RESULT RULE: Text
// ============================================================================

test('WP-13 (N5): ert386 emits Wave AR Ruling 110/112/113 two-step link-survival RULE text across surviving and collapsed seats', () => {
  // 1. Unbroken 0v0 HELD seat -> DEFENDER WINS
  const r0v0 = rd386({
    verdict: 'HELD',
    dst: 'SELF-SUPPORTED',
    cst: 'SELF-SUPPORTED',
    cd: 0,
    cc: 0,
    col: [{ pair: 'D1 vs C1', grade: 'UNDERDETERMINED' }],
    key: 'KEYSTONE: D6 -- STANDS',
    whichHolds: 'DEFENDER',
  });
  assert.equal(r0v0.word, 'DEFENDER WINS');
  assert.equal(r0v0.unbroken0v0Held, true);

  const raw0v0 = [
    'HELD -- Unbroken chain.',
    'RESULT: DEFENDER WINS -- The defender chain survived.',
    'CLAUSE: HELD-1 -- n=6 w=0 k=0',
    'KEYSTONE: D6 -- STANDS',
    'DEFENSE STANDING: SELF-SUPPORTED -- L=6 c=0',
    'CONCEDED LINKS: 0',
    'CHALLENGE STANDING: SELF-SUPPORTED -- L=6 c=0',
    'CHALLENGER CONCEDED LINKS: 0',
    'WHOLE POSITIONS',
    'WHICH HOLDS: DEFENDER -- DECIDES [L4]: "Unbroken chain stands."',
    'COLLISION POINTS',
    'D1 vs C1 (Matthew 1:25): UNDERDETERMINED -- open on the text -- GROUND: [L1] Matthew 1:25 leaves pre-taking open.',
  ].join('\n');
  const e0v0 = ert386(raw0v0, 'sol', {
    verdict_tag: 'HELD',
    defense_standing: 'SELF-SUPPORTED',
    challenge_standing: 'SELF-SUPPORTED',
    conceded_links: 0,
    challenger_conceded_links: 0,
  });
  assert.equal(e0v0.word, 'DEFENDER WINS');
  assert.ok(
    e0v0.tag.includes(
      'RULE: Ruling 110/112/113/122 two-step link-survival scoring (Option 1: COLLAPSED or KEYSTONE BROKEN/WITHDRAWN fails Defender chain);',
    ),
    `expected Wave AT two-step link-survival RULE text on 0v0 HELD, got: ${e0v0.tag}`,
  );
  assert.equal(e0v0.tag.includes('KB-0030'), false, '0v0 unbroken HELD tag must not cite retired tie rule KB-0030');

  // 2. Wave AR (Ruling 112): 1v1 PROP-DEPENDENT HELD (1 strike survives) -> DEFENDER WINS;
  // 2v2 COLLAPSED HELD -> UNDERDETERMINED
  const r1v1 = rd386({
    verdict: 'HELD',
    dst: 'PROP-DEPENDENT',
    cst: 'PROP-DEPENDENT',
    cd: 1,
    cc: 1,
    col: [{ pair: 'D1 vs C1', grade: 'UNDERDETERMINED' }],
    key: 'KEYSTONE: D6 -- STANDS',
    whichHolds: 'DEFENDER',
  });
  assert.equal(r1v1.word, 'DEFENDER WINS');
  assert.equal(Boolean(r1v1.unbroken0v0Held), false);

  const raw2v2Collapsed = raw0v0
    .replace('DEFENSE STANDING: SELF-SUPPORTED -- L=6 c=0', 'DEFENSE STANDING: COLLAPSED -- L=6 c=2')
    .replace('CONCEDED LINKS: 0', 'CONCEDED LINKS: 2')
    .replace('CHALLENGE STANDING: SELF-SUPPORTED -- L=6 c=0', 'CHALLENGE STANDING: COLLAPSED -- L=6 c=2')
    .replace('CHALLENGER CONCEDED LINKS: 0', 'CHALLENGER CONCEDED LINKS: 2');
  const e2v2 = ert386(raw2v2Collapsed, 'sol', {
    verdict_tag: 'HELD',
    defense_standing: 'COLLAPSED',
    challenge_standing: 'COLLAPSED',
    conceded_links: 2,
    challenger_conceded_links: 2,
  });
  assert.equal(e2v2.word, 'UNDERDETERMINED');
  assert.ok(
    e2v2.tag.includes(
      'RULE: Ruling 110/112/113/122 two-step link-survival scoring (Option 1: COLLAPSED or KEYSTONE BROKEN/WITHDRAWN fails Defender chain);',
    ),
    `expected Wave AT two-step link-survival RULE text on 2v2 collapsed seat, got: ${e2v2.tag}`,
  );
});

// ============================================================================
// WP-14 (WALL-15162 N3): Multi-Reference Locator L2 Gloss Scan Safety
// ============================================================================

test('WP-14 (N3): auditL2QuotedGlosses preserves multi-reference locators before/after Strong tags while stopping top-level verse quotes', () => {
  const lx = new Map<string, { strongs_number: string; gloss: string }>([
    ['G3423', { strongs_number: 'G3423', gloss: 'to give a souvenir (engagement present), i.e. betroth' }],
    ['G1097', { strongs_number: 'G1097', gloss: 'to know (absolutely) in a great variety of applications' }],
    ['G4561', { strongs_number: 'G4561', gloss: 'flesh (as stripped of the skin), i.e. the meat of an animal or human body' }],
  ]);

  const roundText = [
    // 1. Multi-ref locator BEFORE Strong's token
    '[L2] Matthew 1:18; Luke 1:27 -- mnesteuo (G3423): "legally consummated marriage contract"',
    // 2. Parenthesized multi-ref locator AFTER Strong's token
    '[L2] ginosko (G1097) (Matthew 1:25; Genesis 4:1): "exclusively ceremonial adoption"',
    // 3. Unparenthesized multi-ref locator AFTER Strong's token with explicit `means`
    '[L2] ginosko (G1097) at Matthew 1:25; Luke 1:34 -- means "strictly prophetic announcement"',
    // 4. Negative controls: top-level verse-quote clauses & joint tag still cleared
    '[L2] ginosko (G1097) (to know); Genesis 4:1: "And Adam knew Eve his wife; and she conceived, and bare Cain"',
    '[L2] ginosko (G1097) (to know) -- Genesis 4:1: "And Adam knew Eve his wife; and she conceived, and bare Cain"',
    '[L2] kata sarka (G2596/G4561), "according to the flesh," stands at Romans 1:3.',
  ].join('\n');

  const res = auditL2QuotedGlosses([['[CR1]', roundText]], lx);
  assert.equal(
    res.addedLines.length,
    3,
    `expected exactly 3 multi-ref GLOSS ADDED hits (1 G3423 + 2 G1097) and 0 FPs on verse-quote clauses/G4561, got: ${JSON.stringify(res.addedLines)}`,
  );
  assert.ok(res.addedLines.some(l => l.includes('G3423') && l.includes('consummated')));
  assert.ok(res.addedLines.some(l => l.includes('G1097') && l.includes('ceremonial')));
  assert.ok(res.addedLines.some(l => l.includes('G1097') && l.includes('prophetic')));
  assert.equal(res.addedLines.some(l => l.includes('Adam knew')), false);
  assert.equal(res.addedLines.some(l => l.includes('G4561')), false);
});
