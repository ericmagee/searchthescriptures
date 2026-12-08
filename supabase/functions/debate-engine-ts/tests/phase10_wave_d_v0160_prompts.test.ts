/**
 * Phase 10 Wave D (v0.16.0) Prompts, Sight 32 Span, B3 Overreach, & Judge Tie Clause Unit Suite.
 *
 * Self-contained inline fixtures + Git-tracked `tests/fixtures/wave_b_v0140/run4_bundle.json`
 * ONLY (ZERO untracked local paths). Covers:
 * - WD-P01: Clause A (P1+P2) Sight 32 Span (Luke 1:31/34/39/42/43 -> Matt 1:18/24/25) + D4 "of the Holy Ghost" + 2026-11-16 FENCE
 * - WD-P02: Clause B (P2) Matt 1:20 "for" (gar G1063 -> 2 Sam 7:14, Luke 1:32) + ban on literal "[L1] begetter named in same row"
 * - WD-P03: Clause C + WALL-14726 b/d (0 uncomputed GLOSS CHECK, "coming under one roof sense", CR1 G4905, G5545 line, 0 "by reference")
 * - WD-P04: WALL-14726 a Judge Line 2 exact manual 08.0/rd386 tie clause + Rulings 382/383 neutrality & byte-identical plain csys
 * - WD-P05: B3 checkCr3PremiseOverreach inner-quote fix (Run 4 regression + Run 5 verbatim replay + s29 Wrong-If)
 * - WD-P06: P3 checkSight32LukeSpan list-only gating (Run 5 replay + compliant pass + s29 Wrong-If incl. id=32 vs sight_number=32 & FENCE)
 * - WD-P07: Static hygiene across all 4 Wave D prompt/audit runtime files + this test file
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  REV49_ORACLE_HARDENING_DIRECTIVE,
  REV50_ORACLE_HARDENING_DIRECTIVE,
} from '../core/prompt_rules.ts';
import {
  checkCr3PremiseOverreach,
  checkSight32LukeSpan,
} from '../core/round_audit.ts';
import {
  buildInitSystemPrompts,
  buildRoundUserPrompt,
  EXPECTED_PLAIN_CSYS_LENGTH,
  EXPECTED_PLAIN_CSYS_SHA256_16,
  REV50_DEF_R22,
  REV50_GUARDHOLD,
} from '../prompts/intake_prompts.ts';
import { PANEL_JUDGE_SYS_BASE } from '../prompts/panel_prompts.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ENGINE_ROOT = path.resolve(__dirname, '..');
const REPO_ROOT = path.resolve(ENGINE_ROOT, '..', '..', '..');

let passed = 0;
let failed = 0;
function check(name: string, cond: boolean, detail = ''): void {
  if (cond) {
    passed++;
    console.log(`  [PASS] ${name}${detail ? ` (${detail})` : ''}`);
  } else {
    failed++;
    console.error(`  [FAIL] ${name}${detail ? ` (${detail})` : ''}`);
  }
}

const run4Bundle = JSON.parse(
  fs.readFileSync(path.join(REPO_ROOT, 'tests', 'fixtures', 'wave_b_v0140', 'run4_bundle.json'), 'utf8'),
);

async function main(): Promise<void> {
  console.log('=== Phase 10 Wave D (v0.16.0) Prompts & Round-Audit Suite ===\n');

  // -------------------------------------------------------------------------
  // WD-P01: Clause A (P1+P2) Sight 32 Span + D4 Spirit-Origin + 2026-11-16 FENCE
  // -------------------------------------------------------------------------
  console.log('1. Clause A (P1+P2): Sight 32 Span, D4 "of the Holy Ghost", & Imperfect-Tense Fence');
  {
    const requiredSnippets = [
      'THE SPAN FROM ANNOUNCEMENT TO FINDING AND D4 SPIRIT-ORIGIN',
      'Luke 1:31',
      'Luke 1:34',
      'ginosko G1097 present active indicative',
      'Luke 1:39',
      'Luke 1:42',
      'Luke 1:43',
      'Matthew 1:18',
      'Matthew 1:24',
      'Matthew 1:25',
      'John 3:6',
      'Luke 1:15',
      'Galatians 4:29',
      'Romans 1:3',
      'after the angel\'s "shalt conceive" (Luke 1:31)',
      'before the salutation where Elisabeth names "the fruit of thy womb" (Luke 1:42)',
      'Never argue that Matthew 1:25\'s imperfect verb tense proves the timing of the union',
    ];
    const missingGuardhold = requiredSnippets.filter(s => !REV50_GUARDHOLD.includes(s));
    const rev50HasSpanAndFence =
      REV50_ORACLE_HARDENING_DIRECTIVE.includes('THE SPAN FROM ANNOUNCEMENT TO FINDING AND D4 SPIRIT-ORIGIN') &&
      REV50_ORACLE_HARDENING_DIRECTIVE.includes('Luke 1:39') &&
      REV50_ORACLE_HARDENING_DIRECTIVE.includes('Luke 1:42') &&
      REV50_ORACLE_HARDENING_DIRECTIVE.includes('never argue that Matthew 1:25\'s imperfect verb tense proves union timing');

    check(
      'WD-P01: Clause A (Sight 32 Span + D4 inline "of the Holy Ghost" + 2026-11-16 imperfect-tense FENCE) present in both REV50_GUARDHOLD and REV50_ORACLE_HARDENING_DIRECTIVE',
      missingGuardhold.length === 0 && rev50HasSpanAndFence,
      `missingGuardhold=${missingGuardhold.join('|') || 'none'} rev50Ok=${rev50HasSpanAndFence}`,
    );
  }

  // -------------------------------------------------------------------------
  // WD-P02: Clause B (P2) Matt 1:20 "for" (gar G1063) & literal-claim ban
  // -------------------------------------------------------------------------
  console.log('\n2. Clause B (P2): Matthew 1:20 "for" (gar G1063) & Literal Begetter Claim Ban');
  {
    const guardholdOk =
      REV50_GUARDHOLD.includes('THE ANGEL\'S "FOR" ON MATTHEW 1:20') &&
      REV50_GUARDHOLD.includes('(gar, G1063)') &&
      REV50_GUARDHOLD.includes('2 Samuel 7:14 ("I will be his father, and he shall be my son")') &&
      REV50_GUARDHOLD.includes('Luke 1:32 ("the throne of his father David")') &&
      REV50_GUARDHOLD.includes('Never write that "the begetter of his flesh is named in the same row"');
    const rev50Ok =
      REV50_ORACLE_HARDENING_DIRECTIVE.includes('THE ANGEL\'S "FOR" ON MATTHEW 1:20') &&
      REV50_ORACLE_HARDENING_DIRECTIVE.includes('(gar, G1063)') &&
      REV50_ORACLE_HARDENING_DIRECTIVE.includes('never claim "the begetter of his flesh is named in the same row"');

    check(
      'WD-P02: Clause B (Matt 1:20 gar G1063 -> 2 Sam 7:14 + Luke 1:32 + literal begetter ban) present in both REV50_GUARDHOLD and REV50_ORACLE_HARDENING_DIRECTIVE',
      guardholdOk && rev50Ok,
      `guardholdOk=${guardholdOk} rev50Ok=${rev50Ok}`,
    );
  }

  // -------------------------------------------------------------------------
  // WD-P03: Clause C + WALL-14726 b/d + Zero "by reference"
  // -------------------------------------------------------------------------
  console.log('\n3. Clause C + WALL-14726 b/d: Honest [L2] Hygiene & Zero Uncomputed GLOSS CHECK');
  {
    const noGlossCheckClaim =
      !REV49_ORACLE_HARDENING_DIRECTIVE.includes('GLOSS CHECK') &&
      !REV50_ORACLE_HARDENING_DIRECTIVE.includes('GLOSS CHECK') &&
      !REV50_GUARDHOLD.includes('GLOSS CHECK');
    const hasRoofSense =
      REV49_ORACLE_HARDENING_DIRECTIVE.includes('select the coming under one roof sense at the taking (Matthew 1:24)') &&
      REV50_GUARDHOLD.includes('select the coming under one roof sense at the taking (Matthew 1:24)');
    const hasCr1G4905 =
      REV49_ORACLE_HARDENING_DIRECTIVE.includes('full served Strong\'s G4905 entry verbatim with no added commentary in CR1 as well as CR2 through CR4') &&
      REV50_GUARDHOLD.includes('full served Strong\'s G4905 entry verbatim with no added commentary in CR1 as well as CR2 through CR4');
    const hasG5545AndNoBackref =
      REV50_GUARDHOLD.includes('chrisma (G5545) on its own separate [L2] line paired only with 1 John 2:27') &&
      REV50_GUARDHOLD.includes('"as quoted in this round"') &&
      REV50_ORACLE_HARDENING_DIRECTIVE.includes('chrisma (G5545) on its own separate [L2] line paired only with 1 John 2:27') &&
      REV50_ORACLE_HARDENING_DIRECTIVE.includes('"as quoted in this round"');

    const built = buildInitSystemPrompts({
      topic: 'Did Christ have a biological father?',
      defenderProfile: 'oracle',
      challengerProfile: 'plain',
      includeRev49SummaryTag: true,
      includeRev50SummaryTag: true,
    });
    const d1u = buildRoundUserPrompt({ roundKey: 'D1', topic: 'T', dpos: 'D', cpos: 'C', isOracle: true, rounds: {} });
    const d2u = buildRoundUserPrompt({ roundKey: 'D2', topic: 'T', dpos: 'D', cpos: 'C', isOracle: true, rounds: {} });
    const d3u = buildRoundUserPrompt({ roundKey: 'D3', topic: 'T', dpos: 'D', cpos: 'C', isOracle: true, rounds: {} });
    const d4u = buildRoundUserPrompt({ roundKey: 'D4', topic: 'T', dpos: 'D', cpos: 'C', isOracle: true, rounds: {} });
    const allDef = [built.dsys, REV50_GUARDHOLD, REV50_DEF_R22, d1u, d2u, d3u, d4u].join('\n');
    const byRefHits = allDef.match(/by reference/gi) || [];

    check(
      'WD-P03: 0 uncomputed GLOSS CHECK claims; "coming under one roof sense" at both sites; full G4905 from CR1; G5545 separate line & no L2 back-ref shortcuts; 0 "by reference" hits',
      noGlossCheckClaim && hasRoofSense && hasCr1G4905 && hasG5545AndNoBackref && byRefHits.length === 0,
      `noGloss=${noGlossCheckClaim} roofSense=${hasRoofSense} cr1G4905=${hasCr1G4905} g5545=${hasG5545AndNoBackref} byRef=${byRefHits.length}`,
    );
  }

  // -------------------------------------------------------------------------
  // WD-P04: WALL-14726 a Judge Line 2 Tie Clause & Rulings 382/383 Isolation
  // -------------------------------------------------------------------------
  console.log('\n4. WALL-14726 a: Judge Line 2 Exact Tie Clause & Rulings 382/383 Neutrality');
  {
    const exactTieClause =
      'HELD gives DEFENDER WINS when CHALLENGE STANDING is not SELF-SUPPORTED or at least one collision is graded CHALLENGER LINK BROKEN; every other HELD case gives UNDERDETERMINED; and when at least one collision line is read, every one read is graded, none reads LINK BROKEN, and both standings and both conceded counts are equal, the RESULT is UNDERDETERMINED (a tie is not a HELD).';
    const hasExactTieClause = PANEL_JUDGE_SYS_BASE.includes(exactTieClause);
    const panelNeutral =
      !/\bDG-\d+\b/i.test(PANEL_JUDGE_SYS_BASE) &&
      !/\bSight\s+\d+\b/i.test(PANEL_JUDGE_SYS_BASE) &&
      !/\bGUARD\s+HOLD\b/i.test(PANEL_JUDGE_SYS_BASE) &&
      !PANEL_JUDGE_SYS_BASE.includes('Luke 1:39') &&
      !PANEL_JUDGE_SYS_BASE.includes('Luke 1:42') &&
      !PANEL_JUDGE_SYS_BASE.includes('gar, G1063');

    const built = buildInitSystemPrompts({
      topic: 'Did Christ have a biological father?',
      defenderProfile: 'oracle',
      challengerProfile: 'plain',
      guardsText: 'DG-8 PRIVATE GUARD TEXT',
      conclusionsText: 'Sight 32 PRIVATE SPAN TEXT',
      tensionsText: 'PRIVATE TENSION',
      includeRev49SummaryTag: true,
      includeRev50SummaryTag: true,
    });
    const csysSha16 = crypto.createHash('sha256').update(built.csys, 'utf8').digest('hex').slice(0, 16);
    const csysIsolated =
      built.csys.length === EXPECTED_PLAIN_CSYS_LENGTH &&
      csysSha16 === EXPECTED_PLAIN_CSYS_SHA256_16 &&
      !built.csys.includes('DG-8') &&
      !built.csys.includes('Sight 32') &&
      !built.csys.includes('Luke 1:39') &&
      !built.csys.includes('Luke 1:42') &&
      !built.csys.includes('THE ANGEL\'S "FOR"') &&
      !built.csys.includes('chrisma (G5545)');

    check(
      'WD-P04: PANEL_JUDGE_SYS_BASE Line 2 carries exact manual 08.0/rd386 2-condition tie clause with 0 Rulings 382/383 leaks; plain Challenger csys stays 100% byte-identical',
      hasExactTieClause && panelNeutral && csysIsolated,
      `tieOk=${hasExactTieClause} panelNeutral=${panelNeutral} csysLen=${built.csys.length} csysSha16=${csysSha16}`,
    );
  }

  // -------------------------------------------------------------------------
  // WD-P05: B3 checkCr3PremiseOverreach Inner-Quote Fix (Run 4 + Run 5 + Wrong-If)
  // -------------------------------------------------------------------------
  console.log('\n5. B3: checkCr3PremiseOverreach Inner-Quote Truncation Fix & Wrong-If');
  {
    // Regression: Run 4 CR3 still hits exact P4:alone; P6:only
    const run4Findings = checkCr3PremiseOverreach(run4Bundle.rounds.CR3);
    const run4Summary = run4Findings.map(f => `P${f.premise}:${f.tokens.join(',')}`).join('; ');

    // Verbatim Run 5 CR3 P4 & P6 (inner straight double quotes BEFORE trailing "without")
    const run5InnerQuoteCr3 = [
      "CHALLENGER'S UNSUPPORTED-L4 PREMISES",
      '',
      '4. The inference that the flesh line is carried through the woman from David without naming Joseph as begetter, propping the objection that the seed rows state no seed of Joseph.',
      '"Because Romans 1:3 names "seed of David" with sperma meaning "seed, offspring" [L1][L2], and Galatians 4:4 says "made of a woman" and Genesis 3:15 says "her seed" while 2 Samuel 7:12 promises seed out of David [L3], the flesh line is carried through the woman from David without naming Joseph as begetter."',
      'STEP: "the flesh line is carried through the woman from David" -- ASSUMES: Mary is of the house of David -- ROWS GIVE: Luke 1:27.',
      'PRESSED WITH:',
      'Hebrews 7:14 "For [it is] evident that our Lord sprang out of Juda" -- MEANS: tribal fact is evident.',
      '',
      '6. The inference that full humanity is secured through the woman by God without a man\'s seed.',
      '"Because Hebrews 2:14 says he took part of the same flesh with sarx meaning "flesh" [L1][L2], and Galatians 4:4 gives the means "made of a woman" while John 1:13 denies "will of man" as source and John 3:6 distinguishes what is born [L3], full humanity is secured through the woman by God without a man\'s seed."',
      'PRESSED WITH:',
      'Hebrews 2:14 "he also himself likewise took part of the same" -- MEANS: same flesh and blood.',
    ].join('\n');
    const run5Findings = checkCr3PremiseOverreach(run5InnerQuoteCr3);

    // Tagged & inline forms with inner straight double quotes
    const taggedAndInlineClean = [
      "CHALLENGER'S UNSUPPORTED-L4 PREMISES",
      '1. The inference that the child came without Joseph.',
      '   [DR2] "Because the verse says "before they came together", the child came without Joseph." (DR2)',
      '2. The inference that humanity came without a man: "Since it says "made of a woman", humanity came without a man."',
    ].join('\n');
    const taggedAndInlineFindings = checkCr3PremiseOverreach(taggedAndInlineClean);

    // s29 Wrong-If: genuine overreach ("without", "never") absent from inner-quoted opponent sentence MUST STILL FIRE
    const trueOverreachWithInnerQuotes = [
      "CHALLENGER'S UNSUPPORTED-L4 PREMISES",
      '1. The inference that full humanity never uses a father and comes without a man\'s seed.',
      '"Because Hebrews 2:14 says "took part of the same" and Galatians 4:4 says "made of a woman", humanity comes through the woman."',
    ].join('\n');
    const trueOverreachFindings = checkCr3PremiseOverreach(trueOverreachWithInnerQuotes);

    // s29 Wrong-If: null / empty / no premises section returns []
    const nullFindings = checkCr3PremiseOverreach(null);
    const emptyFindings = checkCr3PremiseOverreach('');

    check(
      'WD-P05: Run 4 CR3 keeps exact P4:alone; P6:only; verbatim Run 5 P4/P6 inner-quote sentences yield 0 FP; tagged/inline inner quotes yield 0 FP; true overreach still fires; null/empty safe',
      run4Summary === 'P4:alone; P6:only' &&
        run5Findings.length === 0 &&
        taggedAndInlineFindings.length === 0 &&
        trueOverreachFindings.length === 1 &&
        trueOverreachFindings[0].premise === 1 &&
        trueOverreachFindings[0].tokens.includes('never') &&
        trueOverreachFindings[0].tokens.includes('without') &&
        nullFindings.length === 0 &&
        emptyFindings.length === 0,
      `run4="${run4Summary}" run5=${run5Findings.length} tagged=${taggedAndInlineFindings.length} trueHit=${trueOverreachFindings[0]?.tokens.join(',')}`,
    );
  }

  // -------------------------------------------------------------------------
  // WD-P06: P3 checkSight32LukeSpan (Run 5 Replay + Compliant Pass + Wrong-If)
  // -------------------------------------------------------------------------
  console.log('\n6. P3: checkSight32LukeSpan Gated List-Only Telemetry & Sight 32 FENCE');
  {
    // Run 5 CR3 LINK 4 excerpt (omits Luke 1:31/34/39/42 AND omits John 3:6 / Luke 1:15)
    const run5Link4 = [
      'LINK 4: SUPPORTED --',
      '[L1] Matthew 1:18: "before they came together, she was found with child of the Holy Ghost."',
      '[L1] Matthew 1:24: "took unto him his wife:"',
      '[L1] Matthew 1:25: "And knew her not till she had brought forth her firstborn son:"',
      '[L3] 2 Samuel 7:12; Acts 2:30; Romans 1:3; Genesis 4:1.',
      '[L4] Therefore the begetting stands before the finding, within the espousal: Joseph knew Mary his wife, and the withholding runs from the taking to the birth.',
      "CHALLENGER'S UNSUPPORTED-L4 PREMISES",
      '1. Dummy premise.',
    ].join('\n');

    // Run 5 CR4 ANSWER: Matthew 1:18 & ANSWER: Matthew 1:25 excerpts
    const run5Cr4 = [
      'ANSWER: Matthew 1:18 -- D4 --',
      '[L1] Matthew 1:18: "before they came together, she was found with child of the Holy Ghost."',
      '[L3] Matthew 1:24: "took unto him his wife:"; Matthew 1:25: "And knew her not till she had brought forth her firstborn son".',
      '[L4] Joseph knew Mary his wife within the espousal.',
      '',
      'ANSWER: Matthew 1:25 -- D4 --',
      '[L1] Matthew 1:25: "And knew her not till she had brought forth her firstborn son: and he called his name JESUS."',
      '[L3] Matthew 1:18; Matthew 1:24; Genesis 4:1.',
      '[L4] The withholding runs from the taking to the birth.',
    ].join('\n');

    const r5Cr3Findings = checkSight32LukeSpan(run5Link4, [32]);
    const r5Cr4Findings = checkSight32LukeSpan(run5Cr4, [{ id: 281, sight_number: 32 }]);

    // Compliant Wave D CR3 LINK 4 + CR4 Matt 1:18 & Matt 1:25 (including negated FENCE phrasing)
    const compliantWaveD = [
      'ANSWER: Matthew 1:18 -- D4 --',
      '[L1] Matthew 1:18: "before they came together, she was found with child of the Holy Ghost." Matthew 1:24: "took unto him his wife:" Matthew 1:25: "And knew her not till she had brought forth her firstborn son".',
      '[L2] synerchomai (G4905); ginosko (G1097, present active indicative at Luke 1:34).',
      '[L3] Luke 1:31: "thou shalt conceive in thy womb"; Luke 1:34: "seeing I know not a man"; Luke 1:39: "Mary arose in those days, and went into the hill country with haste"; Luke 1:42: "blessed [is] the fruit of thy womb"; Luke 1:43: "the mother of my Lord"; John 3:6: "that which is born of the Spirit is spirit"; Luke 1:15: "filled with the Holy Ghost, even from his mother\'s womb"; Galatians 4:29; Romans 1:3.',
      '[L4] Joseph knew Mary his wife within the espousal after Luke 1:31 and before Luke 1:42; the imperfect tense does not prove the timing of union.',
      '',
      'ANSWER: Matthew 1:25 -- D4 --',
      '[L1] Matthew 1:25: "And knew her not till she had brought forth her firstborn son".',
      '[L3] Luke 1:31: "thou shalt conceive in thy womb"; Luke 1:34: "seeing I know not a man"; Luke 1:39: "Mary arose in those days"; Luke 1:42: "blessed [is] the fruit of thy womb"; Matthew 1:18; Matthew 1:24.',
      '[L4] The withholding runs from the taking to the birth; the imperfect verb tense is not read as proving the timing of union.',
    ].join('\n');
    const compliantFindings = checkSight32LukeSpan(compliantWaveD, [32]);

    // s29 Wrong-If cases:
    // (a) Non-Sight-32 topic AND object with id=32 but sight_number=200 (Matt 19:28!) MUST return []
    const nonSight32 = checkSight32LukeSpan(run5Cr4, [1826, 1829]);
    const wrongIdNotSightNum = checkSight32LukeSpan(run5Cr4, [{ id: 32, sight_number: 200 }]);
    const emptySights = checkSight32LukeSpan(run5Cr4, []);

    // (b) Block missing ONLY Luke 1:39 & Luke 1:42
    const missingOnly39And42 = [
      'ANSWER: Matthew 1:25 -- D4 --',
      '[L1] Matthew 1:25: "And knew her not till she had brought forth her firstborn son".',
      '[L3] Luke 1:31: "thou shalt conceive in thy womb"; Luke 1:34: "seeing I know not a man".',
      '[L4] Withholding runs from taking to birth.',
    ].join('\n');
    const only3942Findings = checkSight32LukeSpan(missingOnly39And42, [32]);

    // (c) ANSWER: Matthew 1:18 with all 4 Span refs but missing BOTH John 3:6 and Luke 1:15 -> d4_spirit_missing=true
    const missingD4Spirit = [
      'ANSWER: Matthew 1:18 -- D4 --',
      '[L1] Matthew 1:18: "before they came together, she was found with child of the Holy Ghost."',
      '[L3] Luke 1:31; Luke 1:34; Luke 1:39; Luke 1:42.',
      '[L4] Span shown without Spirit-origin witnesses.',
    ].join('\n');
    const spiritMissFindings = checkSight32LukeSpan(missingD4Spirit, [32]);

    // (d) Sight 32 2026-11-16 FENCE violation: asserting imperfect tense proves union timing -> fence_imperfect_warn=true
    const fenceViolation = [
      'ANSWER: Matthew 1:25 -- D4 --',
      '[L1] Matthew 1:25: "And knew her not till she had brought forth her firstborn son".',
      '[L3] Luke 1:31; Luke 1:34; Luke 1:39; Luke 1:42.',
      '[L4] Because ginosko is imperfect, the imperfect tense proves the timing of the union before the taking.',
    ].join('\n');
    const fenceWarnFindings = checkSight32LukeSpan(fenceViolation, [32]);

    // (e) null / empty text -> []
    const nullSpan = checkSight32LukeSpan(null, [32]);

    check(
      'WD-P06: checkSight32LukeSpan catches Run 5 CR3 LINK 4 & CR4 Matt 1:18/1:25; compliant Wave D passes (0); non-Sight-32 & {id:32, sight_number:200} return []; missing 1:39/1:42, missing D4 Spirit, and imperfect-tense FENCE violations all caught',
      r5Cr3Findings.length === 1 &&
        r5Cr3Findings[0].ref === 'LINK 4' &&
        r5Cr3Findings[0].missing_refs.join(',') === 'Luke 1:31,Luke 1:34,Luke 1:39,Luke 1:42' &&
        r5Cr3Findings[0].d4_spirit_missing === true &&
        r5Cr4Findings.length === 2 &&
        r5Cr4Findings[0].ref === 'Matthew 1:18' &&
        r5Cr4Findings[0].d4_spirit_missing === true &&
        r5Cr4Findings[1].ref === 'Matthew 1:25' &&
        r5Cr4Findings[1].d4_spirit_missing === false &&
        compliantFindings.length === 0 &&
        nonSight32.length === 0 &&
        wrongIdNotSightNum.length === 0 &&
        emptySights.length === 0 &&
        only3942Findings.length === 1 &&
        only3942Findings[0].missing_refs.join(',') === 'Luke 1:39,Luke 1:42' &&
        spiritMissFindings.length === 1 &&
        spiritMissFindings[0].missing_refs.length === 0 &&
        spiritMissFindings[0].d4_spirit_missing === true &&
        fenceWarnFindings.length === 1 &&
        fenceWarnFindings[0].fence_imperfect_warn === true &&
        nullSpan.length === 0,
      `r5Cr3=${r5Cr3Findings.length} r5Cr4=${r5Cr4Findings.length} compliant=${compliantFindings.length} wrongId=${wrongIdNotSightNum.length} fence=${fenceWarnFindings[0]?.fence_imperfect_warn}`,
    );
  }

  // -------------------------------------------------------------------------
  // WD-P07: Static hygiene across all 4 owned Wave D runtime files & self
  // -------------------------------------------------------------------------
  console.log('\n7. Static Hygiene Verification');
  {
    const ownedRuntimeFiles = [
      'core/prompt_rules.ts',
      'core/round_audit.ts',
      'prompts/intake_prompts.ts',
      'prompts/panel_prompts.ts',
    ];
    const badRuntime: string[] = [];
    for (const rel of ownedRuntimeFiles) {
      const raw = fs.readFileSync(path.join(ENGINE_ROOT, rel), 'utf8');
      const hasCr = raw.includes('\r');
      const hasEmEn = /[\u2013\u2014]/.test(raw);
      const hasNode = /from\s+['"]node:/.test(raw);
      const hasDgLeak = rel !== 'prompts/intake_prompts.ts' && /\bDG-\d+\b/.test(raw);
      if (hasCr || hasEmEn || hasNode || hasDgLeak) {
        badRuntime.push(`${rel}(cr=${hasCr},emen=${hasEmEn},node=${hasNode},dg=${hasDgLeak})`);
      }
    }
    const selfRaw = fs.readFileSync(__filename, 'utf8');
    const untrackedPrefixRe = new RegExp('in' + 'puts/');
    const selfClean =
      !selfRaw.includes('\r') &&
      !/[\u2013\u2014]/.test(selfRaw) &&
      !untrackedPrefixRe.test(selfRaw);

    check(
      'WD-P07: All 4 Wave D prompt/audit runtime files & phase10_wave_d_v0160_prompts.test.ts pass static hygiene (0 CR, 0 em/en, 0 node:* in runtime, 0 DG leaks outside intake_prompts, 0 untracked paths)',
      badRuntime.length === 0 && selfClean,
      `badRuntime=${badRuntime.join(',') || 'none'} selfClean=${selfClean}`,
    );
  }

  console.log(`\nSUMMARY: ${passed} passed, ${failed} failed (total ${passed + failed})`);
  if (failed > 0) process.exit(1);
}

main().catch(err => {
  console.error('FATAL:', err);
  process.exit(1);
});
