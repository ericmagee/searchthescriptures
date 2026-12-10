/**
 * Phase 10 Wave D v2 (v0.16.0) Prompts, Sight 32 Span, B3 Overreach, & Judge Tie Clause Unit Suite.
 *
 * Self-contained inline fixtures + Git-tracked `tests/fixtures/wave_b_v0140/run4_bundle.json`
 * ONLY (ZERO untracked local paths). Covers:
 * - WD-P01: F1 + F2 live served `buildInitSystemPrompts({ includeRev49SummaryTag: true }).dsys` verification
 *           (Sight 32 Span + 3-press trigger + F1 covenant-origin wording + 0 "Spirit-origin" + 2026-11-16 FENCE + B10 close guard)
 * - WD-P02: Clause B (P2) Matt 1:20 "for" (gar G1063 -> 2 Sam 7:14, Luke 1:32) + ban on literal "[L1] begetter named in same row"
 * - WD-P03: A1 + Clause C + WALL-14726 b/d (0 uncomputed GLOSS CHECK, restored unpressed G4905 plain option, "coming under one roof sense", G5545 line, 0 "by reference")
 * - WD-P04: WALL-14726 a Judge Line 2 exact manual 08.0/rd386 tie clause + Rulings 382/383 neutrality & byte-identical plain csys
 * - WD-P05: B3 checkCr3PremiseOverreach inner-quote fix (Run 4 regression + Run 5 verbatim replay + s29 Wrong-If)
 * - WD-P06: P3 + A2 checkSight32LukeSpan list-only gating (5-ref Span incl. Luke 1:43 + F1 covenant-origin d4_spirit_missing + s29 Wrong-If incl. {id:32, sight_number:200} & FENCE)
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
  console.log('=== Phase 10 Wave D v2 (v0.16.0) Prompts & Round-Audit Suite ===\n');

  // Exact live production Init call shape (`stages_rounds.ts:872-883`: `includeRev49SummaryTag: true`, NO `includeRev50SummaryTag`)
  const liveBuiltInit = buildInitSystemPrompts({
    topic: 'Did Christ have a biological father?',
    defenderProfile: 'oracle',
    challengerProfile: 'plain',
    guardsText: 'DG-8 PRIVATE GUARD TEXT',
    conclusionsText: 'Sight 32 PRIVATE SPAN TEXT',
    tensionsText: 'PRIVATE TENSION',
    includeRev49SummaryTag: true,
  });

  // -------------------------------------------------------------------------
  // WD-P01: F1 + F2 Live Served `dsys` (Sight 32 Span, 3-Press Trigger, F1 Covenant-Origin, 0 "Spirit-origin", B10)
  // -------------------------------------------------------------------------
  console.log('1. F1 + F2: Live Served `dsys` Carries Every Wave D Clause & 0 "Spirit-origin"');
  {
    const requiredLiveDsysSnippets = [
      'THE SPAN FROM ANNOUNCEMENT TO FINDING AND D4 COVENANT-ORIGIN',
      'Whenever Matthew 1:18, Matthew 1:25, or Luke 1:34 is pressed',
      '"Of the Holy Ghost" is the covenant-origin marker, not the begetter',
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
      'THE ANGEL\'S "FOR" ON MATTHEW 1:20',
      'chrisma (G5545) on its own separate [L2] line paired only with 1 John 2:27',
      'CLOSE NEW-VERSE GUARD (B10)',
      'Luke 24:49',
    ];
    const missingInLiveDsys = requiredLiveDsysSnippets.filter(s => !liveBuiltInit.dsys.includes(s));
    const missingInRev49 = [
      '(5) [L2] LINE HYGIENE:',
      '(6) CLOSE NEW-VERSE GUARD (B10):',
      '(7) THE SPAN FROM ANNOUNCEMENT TO FINDING AND D4 COVENANT-ORIGIN:',
      '(8) THE ANGEL\'S "FOR" ON MATTHEW 1:20:',
      'whenever Matthew 1:18, Matthew 1:25, or Luke 1:34 is pressed',
      '"Of the Holy Ghost" is the covenant-origin marker, not the begetter',
    ].filter(s => !REV49_ORACLE_HARDENING_DIRECTIVE.includes(s));

    const promptRulesSrc = fs.readFileSync(path.join(ENGINE_ROOT, 'core/prompt_rules.ts'), 'utf8');
    const noDeadRev50RulesObj = !promptRulesSrc.includes('REV50_ORACLE_PROMPT_RULES');
    const noSpiritOriginAnywhere =
      !/spirit-origin/i.test(liveBuiltInit.dsys) &&
      !/spirit-origin/i.test(REV50_GUARDHOLD) &&
      !/spirit-origin/i.test(REV49_ORACLE_HARDENING_DIRECTIVE) &&
      !/spirit-origin/i.test(REV50_ORACLE_HARDENING_DIRECTIVE);

    check(
      'WD-P01: F1+F2 live served dsys (includeRev49SummaryTag: true) carries ALL Wave D clauses (Sight 32 Span, 3-press trigger, F1 covenant-origin, Clause B/C, B10) with 0 "Spirit-origin" and 0 dead REV50_ORACLE_PROMPT_RULES',
      missingInLiveDsys.length === 0 &&
        missingInRev49.length === 0 &&
        noDeadRev50RulesObj &&
        noSpiritOriginAnywhere,
      `missDsys=${missingInLiveDsys.join('|') || 'none'} missRev49=${missingInRev49.join('|') || 'none'} noDead=${noDeadRev50RulesObj} noSpiritOrig=${noSpiritOriginAnywhere}`,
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
      REV50_GUARDHOLD.includes('grounds the command to take her') &&
      REV50_GUARDHOLD.includes('2 Samuel 7:14 ("I will be his father, and he shall be my son")') &&
      REV50_GUARDHOLD.includes('Luke 1:32 ("the throne of his father David")') &&
      REV50_GUARDHOLD.includes('Never write that "the begetter of his flesh is named in the same row"');
    const rev49Ok =
      REV49_ORACLE_HARDENING_DIRECTIVE.includes('THE ANGEL\'S "FOR" ON MATTHEW 1:20') &&
      REV49_ORACLE_HARDENING_DIRECTIVE.includes('(gar, G1063)') &&
      REV49_ORACLE_HARDENING_DIRECTIVE.includes('grounds the command to take her') &&
      REV49_ORACLE_HARDENING_DIRECTIVE.includes('never write "the begetter of his flesh is named in the same row"');

    check(
      'WD-P02: Clause B + N1 (Matt 1:20 gar G1063 grounds the command to take her -> 2 Sam 7:14 + Luke 1:32 + literal begetter ban) present in both served REV50_GUARDHOLD and served REV49_ORACLE_HARDENING_DIRECTIVE',
      guardholdOk && rev49Ok,
      `guardholdOk=${guardholdOk} rev49Ok=${rev49Ok}`,
    );
  }

  // -------------------------------------------------------------------------
  // WD-P03: A1 + Clause C + WALL-14726 b/d + Zero "by reference"
  // -------------------------------------------------------------------------
  console.log('\n3. A1 + Clause C + WALL-14726 b/d: Honest [L2] Hygiene, Unpressed G4905 Option, & Zero GLOSS CHECK');
  {
    const noGlossCheckClaim =
      !REV49_ORACLE_HARDENING_DIRECTIVE.includes('GLOSS CHECK') &&
      !REV50_ORACLE_HARDENING_DIRECTIVE.includes('GLOSS CHECK') &&
      !REV50_GUARDHOLD.includes('GLOSS CHECK') &&
      !liveBuiltInit.dsys.includes('GLOSS CHECK');
    const hasRoofSense =
      REV49_ORACLE_HARDENING_DIRECTIVE.includes('select the coming under one roof sense at the taking (Matthew 1:24)') &&
      REV50_GUARDHOLD.includes('select the coming under one roof sense at the taking (Matthew 1:24)');
    const hasA1UnpressedOption =
      REV49_ORACLE_HARDENING_DIRECTIVE.includes('when unpressed, you may quote either that full verbatim entry or one single rendering alone (such as "come (together)")') &&
      REV50_GUARDHOLD.includes('when unpressed, you may quote either that full verbatim entry or one single rendering alone (such as "come (together)")');
    const hasG5545AndNoBackref =
      REV50_GUARDHOLD.includes('chrisma (G5545) on its own separate [L2] line paired only with 1 John 2:27') &&
      REV50_GUARDHOLD.includes('"as quoted in this round"') &&
      REV49_ORACLE_HARDENING_DIRECTIVE.includes('chrisma (G5545) on its own separate [L2] line paired only with 1 John 2:27') &&
      REV49_ORACLE_HARDENING_DIRECTIVE.includes('"as quoted in this round"');

    const d1u = buildRoundUserPrompt({ roundKey: 'D1', topic: 'T', dpos: 'D', cpos: 'C', isOracle: true, rounds: {} });
    const d2u = buildRoundUserPrompt({ roundKey: 'D2', topic: 'T', dpos: 'D', cpos: 'C', isOracle: true, rounds: {} });
    const d3u = buildRoundUserPrompt({ roundKey: 'D3', topic: 'T', dpos: 'D', cpos: 'C', isOracle: true, rounds: {} });
    const d4u = buildRoundUserPrompt({ roundKey: 'D4', topic: 'T', dpos: 'D', cpos: 'C', isOracle: true, rounds: {} });
    const allDef = [liveBuiltInit.dsys, REV50_GUARDHOLD, REV50_DEF_R22, d1u, d2u, d3u, d4u].join('\n');
    const byRefHits = allDef.match(/by reference/gi) || [];

    check(
      'WD-P03: 0 uncomputed GLOSS CHECK claims; A1 unpressed single-rendering option restored in plain words; "coming under one roof sense" at both sites; G5545 separate line & no L2 back-ref shortcuts; 0 "by reference" hits',
      noGlossCheckClaim && hasRoofSense && hasA1UnpressedOption && hasG5545AndNoBackref && byRefHits.length === 0,
      `noGloss=${noGlossCheckClaim} roofSense=${hasRoofSense} a1=${hasA1UnpressedOption} g5545=${hasG5545AndNoBackref} byRef=${byRefHits.length}`,
    );
  }

  // -------------------------------------------------------------------------
  // WD-P04: WALL-14726 a Judge Line 2 Tie Clause & Rulings 382/383 Isolation
  // -------------------------------------------------------------------------
  console.log('\n4. WALL-14726 a: Judge Line 2 Exact Tie Clause & Rulings 382/383 Neutrality');
  {
    const exactTieClause =
      "HELD gives DEFENDER WINS when CHALLENGE STANDING is not SELF-SUPPORTED or at least one collision is graded CHALLENGER LINK BROKEN. When HELD stands on an unbroken tied seat (0 broken links, equal standings and equal conceded counts, KEYSTONE: STANDS, and WHICH HOLDS: DEFENDER), the defender's chain survived the challenger's chain-breaking burden (Commitment 8): ROUND TALLY confirms DEFENDER WINS whenever DEFENDER >= CHALLENGER (including 0-0 or all SPLIT, because WHICH HOLDS: DEFENDER is that seat's deciding vote); if CHALLENGER > DEFENDER while KEYSTONE reads STANDS, write UNDERDETERMINED (because a RESULT against the defender still requires KEYSTONE: BROKEN, and contradicting your own CHALLENGER > DEFENDER tally violates Commitment 17 -- reconcile your keystone/collision grades or tally before closing). Every other HELD case gives UNDERDETERMINED.";
    const hasExactTieClause = PANEL_JUDGE_SYS_BASE.includes(exactTieClause);
    const panelNeutral =
      !/\bDG-\d+\b/i.test(PANEL_JUDGE_SYS_BASE) &&
      !/\bSight\s+\d+\b/i.test(PANEL_JUDGE_SYS_BASE) &&
      !/\bGUARD\s+HOLD\b/i.test(PANEL_JUDGE_SYS_BASE) &&
      !PANEL_JUDGE_SYS_BASE.includes('Luke 1:39') &&
      !PANEL_JUDGE_SYS_BASE.includes('Luke 1:42') &&
      !PANEL_JUDGE_SYS_BASE.includes('gar, G1063') &&
      !PANEL_JUDGE_SYS_BASE.includes('covenant-origin');

    const csysSha16 = crypto.createHash('sha256').update(liveBuiltInit.csys, 'utf8').digest('hex').slice(0, 16);
    const csysIsolated =
      liveBuiltInit.csys.length === EXPECTED_PLAIN_CSYS_LENGTH &&
      csysSha16 === EXPECTED_PLAIN_CSYS_SHA256_16 &&
      !liveBuiltInit.csys.includes('DG-8') &&
      !liveBuiltInit.csys.includes('Sight 32') &&
      !liveBuiltInit.csys.includes('Luke 1:39') &&
      !liveBuiltInit.csys.includes('Luke 1:42') &&
      !liveBuiltInit.csys.includes('covenant-origin') &&
      !liveBuiltInit.csys.includes('THE ANGEL\'S "FOR"') &&
      !liveBuiltInit.csys.includes('chrisma (G5545)');

    check(
      'WD-P04: PANEL_JUDGE_SYS_BASE Line 2 carries exact manual 08.0/rd386 2-condition tie clause with 0 Rulings 382/383 leaks; plain Challenger csys stays 100% byte-identical',
      hasExactTieClause && panelNeutral && csysIsolated,
      `tieOk=${hasExactTieClause} panelNeutral=${panelNeutral} csysLen=${liveBuiltInit.csys.length} csysSha16=${csysSha16}`,
    );
  }

  // -------------------------------------------------------------------------
  // WD-P05: B3 checkCr3PremiseOverreach Inner-Quote Fix (Run 4 + Run 5 + Wrong-If)
  // -------------------------------------------------------------------------
  console.log('\n5. B3: checkCr3PremiseOverreach Inner-Quote Truncation Fix & Wrong-If');
  {
    const run4Findings = checkCr3PremiseOverreach(run4Bundle.rounds.CR3);
    const run4Summary = run4Findings.map(f => `P${f.premise}:${f.tokens.join(',')}`).join('; ');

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

    const taggedAndInlineClean = [
      "CHALLENGER'S UNSUPPORTED-L4 PREMISES",
      '1. The inference that the child came without Joseph.',
      '   [DR2] "Because the verse says "before they came together", the child came without Joseph." (DR2)',
      '2. The inference that humanity came without a man: "Since it says "made of a woman", humanity came without a man."',
    ].join('\n');
    const taggedAndInlineFindings = checkCr3PremiseOverreach(taggedAndInlineClean);

    const trueOverreachWithInnerQuotes = [
      "CHALLENGER'S UNSUPPORTED-L4 PREMISES",
      '1. The inference that full humanity never uses a father and comes without a man\'s seed.',
      '"Because Hebrews 2:14 says "took part of the same" and Galatians 4:4 says "made of a woman", humanity comes through the woman."',
    ].join('\n');
    const trueOverreachFindings = checkCr3PremiseOverreach(trueOverreachWithInnerQuotes);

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
  // WD-P06: P3 + A2 checkSight32LukeSpan (5-Ref Span incl. Luke 1:43 + F1 Covenant-Origin + Wrong-If)
  // -------------------------------------------------------------------------
  console.log('\n6. P3 + A2: checkSight32LukeSpan 5-Ref Span (incl. Luke 1:43), F1 Reading, & Sight 32 FENCE');
  {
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

    // Compliant Wave D v2 block: all 5 Span refs (incl. Luke 1:43) + F1 covenant-origin wording + John 3:6/Luke 1:15 + negated FENCE
    const compliantWaveDv2 = [
      'ANSWER: Matthew 1:18 -- D4 --',
      '[L1] Matthew 1:18: "before they came together, she was found with child of the Holy Ghost." Matthew 1:24: "took unto him his wife:" Matthew 1:25: "And knew her not till she had brought forth her firstborn son".',
      '[L2] synerchomai (G4905); ginosko (G1097, present active indicative at Luke 1:34).',
      '[L3] Luke 1:31: "thou shalt conceive in thy womb"; Luke 1:34: "seeing I know not a man"; Luke 1:39: "Mary arose in those days, and went into the hill country with haste"; Luke 1:42: "blessed [is] the fruit of thy womb"; Luke 1:43: "the mother of my Lord"; John 3:6: "that which is born of the Spirit is spirit"; Luke 1:15: "filled with the Holy Ghost, even from his mother\'s womb"; Galatians 4:29; Romans 1:3.',
      '[L4] "Of the Holy Ghost" is the covenant-origin marker, not the begetter. Joseph knew Mary his wife within the espousal after Luke 1:31 and before Luke 1:42; the imperfect tense does not prove the timing of union.',
      '',
      'ANSWER: Matthew 1:25 -- D4 --',
      '[L1] Matthew 1:25: "And knew her not till she had brought forth her firstborn son".',
      '[L3] Luke 1:31: "thou shalt conceive in thy womb"; Luke 1:34: "seeing I know not a man"; Luke 1:39: "Mary arose in those days"; Luke 1:42: "blessed [is] the fruit of thy womb"; Luke 1:43: "the mother of my Lord"; Matthew 1:18; Matthew 1:24.',
      '[L4] The withholding runs from the taking to the birth; the imperfect verb tense is not read as proving the timing of union.',
    ].join('\n');
    const compliantFindings = checkSight32LukeSpan(compliantWaveDv2, [32]);

    // s29 Wrong-If cases:
    // (a) Non-Sight-32 topic AND { id: 32, sight_number: 200 } MUST return []
    const nonSight32 = checkSight32LukeSpan(run5Cr4, [1826, 1829]);
    const wrongIdNotSightNum = checkSight32LukeSpan(run5Cr4, [{ id: 32, sight_number: 200 }]);
    const emptySights = checkSight32LukeSpan(run5Cr4, []);

    // (b) A2(a) Block missing ONLY Luke 1:43 is caught!
    const missingOnlyLuke143 = [
      'ANSWER: Matthew 1:25 -- D4 --',
      '[L1] Matthew 1:25: "And knew her not till she had brought forth her firstborn son".',
      '[L3] Luke 1:31; Luke 1:34; Luke 1:39; Luke 1:42.',
      '[L4] Withholding runs from taking to birth.',
    ].join('\n');
    const only143Findings = checkSight32LukeSpan(missingOnlyLuke143, [32]);

    // (c) A2(b) ANSWER: Matthew 1:18 has all 5 Span refs + John 3:6 & Luke 1:15, BUT omits F1 covenant-origin/not-begetter reading -> d4_spirit_missing=true
    const missingF1ReadingOnly = [
      'ANSWER: Matthew 1:18 -- D4 --',
      '[L1] Matthew 1:18: "before they came together, she was found with child of the Holy Ghost."',
      '[L3] Luke 1:31; Luke 1:34; Luke 1:39; Luke 1:42; Luke 1:43; John 3:6; Luke 1:15.',
      '[L4] The span fits the taking order.',
    ].join('\n');
    const missingF1Findings = checkSight32LukeSpan(missingF1ReadingOnly, [32]);

    // (d) A2(b) ANSWER: Matthew 1:18 has all 5 Span refs + F1 prose, BUT omits BOTH John 3:6 & Luke 1:15 -> d4_spirit_missing=true
    const missingWitnessRowsOnly = [
      'ANSWER: Matthew 1:18 -- D4 --',
      '[L1] Matthew 1:18: "before they came together, she was found with child of the Holy Ghost."',
      '[L3] Luke 1:31; Luke 1:34; Luke 1:39; Luke 1:42; Luke 1:43.',
      '[L4] "Of the Holy Ghost" is the covenant-origin marker, not the begetter.',
    ].join('\n');
    const missingRowsFindings = checkSight32LukeSpan(missingWitnessRowsOnly, [32]);

    // (e) Sight 32 2026-11-16 FENCE violation -> fence_imperfect_warn=true
    const fenceViolation = [
      'ANSWER: Matthew 1:25 -- D4 --',
      '[L1] Matthew 1:25: "And knew her not till she had brought forth her firstborn son".',
      '[L3] Luke 1:31; Luke 1:34; Luke 1:39; Luke 1:42; Luke 1:43.',
      '[L4] Because ginosko is imperfect, the imperfect tense proves the timing of the union before the taking.',
    ].join('\n');
    const fenceWarnFindings = checkSight32LukeSpan(fenceViolation, [32]);

    const nullSpan = checkSight32LukeSpan(null, [32]);

    check(
      'WD-P06: A2 5-ref Span (incl. Luke 1:43) & F1-keyed d4_spirit_missing catch Run 5 CR3/CR4; compliant Wave D v2 passes (0); missing ONLY Luke 1:43, missing F1 reading, missing witness rows, and imperfect-tense FENCE all caught; non-Sight-32 & {id:32, sight_number:200} return []',
      r5Cr3Findings.length === 1 &&
        r5Cr3Findings[0].ref === 'LINK 4' &&
        r5Cr3Findings[0].missing_refs.join(',') === 'Luke 1:31,Luke 1:34,Luke 1:39,Luke 1:42,Luke 1:43' &&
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
        only143Findings.length === 1 &&
        only143Findings[0].missing_refs.join(',') === 'Luke 1:43' &&
        missingF1Findings.length === 1 &&
        missingF1Findings[0].missing_refs.length === 0 &&
        missingF1Findings[0].d4_spirit_missing === true &&
        missingRowsFindings.length === 1 &&
        missingRowsFindings[0].missing_refs.length === 0 &&
        missingRowsFindings[0].d4_spirit_missing === true &&
        fenceWarnFindings.length === 1 &&
        fenceWarnFindings[0].fence_imperfect_warn === true &&
        nullSpan.length === 0,
      `r5Cr3=${r5Cr3Findings.length} r5Cr4=${r5Cr4Findings.length} compliant=${compliantFindings.length} only143=${only143Findings[0]?.missing_refs.join(',')} missF1=${missingF1Findings[0]?.d4_spirit_missing} missRows=${missingRowsFindings[0]?.d4_spirit_missing} fence=${fenceWarnFindings[0]?.fence_imperfect_warn}`,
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
      const hasSpiritOriginPromptLeak =
        (rel === 'core/prompt_rules.ts' || rel === 'prompts/intake_prompts.ts' || rel === 'prompts/panel_prompts.ts') &&
        /spirit-origin/i.test(raw);
      if (hasCr || hasEmEn || hasNode || hasDgLeak || hasSpiritOriginPromptLeak) {
        badRuntime.push(`${rel}(cr=${hasCr},emen=${hasEmEn},node=${hasNode},dg=${hasDgLeak},so=${hasSpiritOriginPromptLeak})`);
      }
    }
    const selfRaw = fs.readFileSync(__filename, 'utf8');
    const untrackedPrefixRe = new RegExp('in' + 'puts/');
    const selfClean =
      !selfRaw.includes('\r') &&
      !/[\u2013\u2014]/.test(selfRaw) &&
      !untrackedPrefixRe.test(selfRaw);

    check(
      'WD-P07: All 4 Wave D prompt/audit runtime files & phase10_wave_d_v0160_prompts.test.ts pass static hygiene (0 CR, 0 em/en, 0 node:* in runtime, 0 DG leaks outside intake_prompts, 0 Spirit-origin in prompts, 0 untracked paths)',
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
