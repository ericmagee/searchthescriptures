/**
 * Phase 11 Wave E v2 (v0.17.0) WALL-14784 P1..P5 Prompts & Round-Audit Suite.
 *
 * Self-contained inline fixtures (ZERO untracked local paths). Covers:
 * - WE-W1: P1 Matt 1:24-25 joined sentence + Sight 1822 untold-act footing in both synchronized prompt sites
 * - WE-W2: P2 Matt 1:19 GUARD HOLD rewrite (Sight 32 + Sight 266 coordinate grounds + explicit [L4] tradition)
 * - WE-W3: P3 close-template second [L1] slot in both sites + auditCloseNewVerses (Run 6 Luke 3:22, Hosea 14:1 strip)
 * - WE-W4: P4 Gospel-internal orders separated + cross-Gospel Luke 1:39 placement explicitly [L4] in both sites
 * - WE-W5: P5/B1 auditL2QuotedGlosses (Run 6 CR1:29 G4905 GLOSS ADDED, WHOLE, PART, GLOSS TRIMMED, multi-tag, inner quotes)
 * - WE-W6: P5/B5 checkSight1826Luke134 sibling ANSWER: Luke 1:31/1:13 credit (Run 6 1 -> 0) + Wrong-If controls
 * - WE-W7: Rulings 382/383 isolation (plain Challenger csys byte-identical, neutral panel) & 04.0 zero reasoning keys
 * - WE-W8: Static hygiene across owned runtime files + this suite (0 CR, 0 em/en dashes, 0 node:* in runtime, 0 untracked paths)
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
  auditCloseNewVerses,
  auditL2QuotedGlosses,
  checkSight1826Luke134,
} from '../core/round_audit.ts';
import {
  buildInitSystemPrompts,
  buildRoundUserPrompt,
  EXPECTED_PLAIN_CSYS_LENGTH,
  EXPECTED_PLAIN_CSYS_SHA256_16,
  REV50_GUARDHOLD,
} from '../prompts/intake_prompts.ts';
import { PANEL_JUDGE_SYS_BASE } from '../prompts/panel_prompts.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ENGINE_ROOT = path.resolve(__dirname, '..');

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

async function main(): Promise<void> {
  console.log('=== Phase 11 Wave E v2 (v0.17.0) WALL-14784 P1..P5 Suite ===\n');

  const liveBuiltInit = buildInitSystemPrompts({
    defenderProfile: 'oracle',
    challengerProfile: 'plain',
    arsenal: {
      oracle_side: 'defender',
      guards: [{ rule_num: 8, subject: 'Biological Father', priority: 'CRITICAL', rule: 'Joseph named.' }],
      conclusions: [],
      sights: [],
      tensions: [],
      rc_count: 0,
      rc_raw_count: 0,
      rc_dropped_labels: [],
      rc_rpc_error: null,
    },
    includeRev49SummaryTag: true,
  });

  // -------------------------------------------------------------------------
  // WE-W1: P1 Matt 1:24-25 joined sentence + Sight 1822 untold-act footing
  // -------------------------------------------------------------------------
  console.log('1. P1: Matthew 1:24-25 Joined Clause & Untold-Act Footing (Both Synchronized Sites)');
  {
    const requiredP1 = [
      'Matthew 1:24-25 ("took unto him his wife: And knew her not till she had brought forth her firstborn son")',
      'showing the withholding Matthew tells begins at the taking',
      'Whenever Matthew 1:18 or Matthew 1:25 is pressed in rounds 2 through 4',
      'Genesis 21:1-2, 1 Samuel 2:20-21, Luke 1:23-24, Luke 1:36, and Hebrews 11:11-12 beside Genesis 4:1 and 1 Samuel 1:19',
      'laying representative rows in CR1 and CR3 so zero new verses enter CR4',
      'verses only, never sight numbers',
      'stating explicitly at [L4] footed on those rows that where Scripture tells a conception with God\'s part and leaves the act untold, the husband named in the row or its chain is still the man of the conception',
    ];
    const missRev49 = requiredP1.filter(s => !REV49_ORACLE_HARDENING_DIRECTIVE.includes(s));
    const missGuardhold = requiredP1.filter(s => !REV50_GUARDHOLD.includes(s));
    const missDsys = requiredP1.filter(s => !liveBuiltInit.dsys.includes(s));
    const noSight1822NumLeak =
      !REV49_ORACLE_HARDENING_DIRECTIVE.includes('Sight 1822') &&
      !REV50_GUARDHOLD.includes('Sight 1822');

    check(
      'WE-W1: P1 joined Matt 1:24-25 clause & untold-act footing synchronized in REV49_ORACLE_HARDENING_DIRECTIVE, REV50_GUARDHOLD, and live dsys (0 Sight 1822 label leaks)',
      missRev49.length === 0 && missGuardhold.length === 0 && missDsys.length === 0 && noSight1822NumLeak,
      `missRev49=${missRev49.length} missGH=${missGuardhold.length} missDsys=${missDsys.length} noNumLeak=${noSight1822NumLeak}`,
    );
  }

  // -------------------------------------------------------------------------
  // WE-W2: P2 Matthew 1:19 GUARD HOLD rewrite (Sight 32 + Sight 266)
  // -------------------------------------------------------------------------
  console.log('\n2. P2: Matthew 1:19 GUARD HOLD Rewrite (Coordinate Grounds + Explicit [L4] Tradition)');
  {
    const requiredP2 = [
      "MATTHEW 1:19: lead at [L1] and [L2] with Matthew 1:19's stated intent and coordinate grounds",
      'dikaios (G1342, "being just") and me thelon ("not willing") are coordinate participles joined by kai',
      'paradeigmatizo (G3856, "make her a publick example", with [L3] Hebrews 6:6 "put [him] to an open shame")',
      'lathra (G2977, "privily")',
      'aner ("Joseph her husband")',
      'Matthew 1:19 names no sin and no sentence of law, and no row states the ground of the intent in its own words',
      'stigma of the broken tradition of waiting for the ceremony strictly as an explicitly labeled [L4] reading footed on those rows',
      'Mark 7:7-9, 13',
      'Mark 7:13',
      'Colossians 2:8',
      'never writing that Mark 7 or Colossians 2 "locate" or "state" a marriage-timing tradition at [L1]',
      'Do not frame Matthew 1:19 by Deuteronomy 24:1, Deuteronomy 22:23-24 or Numbers 5, nor by any Septuagint reading.',
    ];
    const oldP2Removed = !REV50_GUARDHOLD.includes('quote the rows that state it: Mark 7:7');
    const missP2 = requiredP2.filter(s => !REV50_GUARDHOLD.includes(s));

    check(
      'WE-W2: P2 Matthew 1:19 GUARD HOLD leads with [L1]/[L2] coordinate grounds, marks ceremony-tradition strictly [L4], bans L1 locate/state claim, and keeps Deut/Num/LXX bar',
      oldP2Removed && missP2.length === 0,
      `oldRemoved=${oldP2Removed} miss=${missP2.join('|') || 'none'}`,
    );
  }

  // -------------------------------------------------------------------------
  // WE-W3: P3 Close Template Slot (Both Sites) & auditCloseNewVerses
  // -------------------------------------------------------------------------
  console.log('\n3. P3: Close Template Second [L1] Slot & auditCloseNewVerses');
  {
    const exactP3Slot =
      "another verse of its chapter (from rounds 1 to 3), or write 'no other verse of this chapter stands in rounds 1 to 3' rather than introducing a new verse";
    const d4User = buildRoundUserPrompt({
      roundKey: 'D4',
      topic: 'Did Jesus Christ have a biological father?',
      dpos: 'YES',
      cpos: 'NO',
      isOracle: true,
      rounds: { DR3: 'Challenger link round.' },
    });
    const inGuardhold = REV50_GUARDHOLD.includes(exactP3Slot);
    const inD4Template = d4User.includes(exactP3Slot);

    // Verbatim Run 6 CR4 Luke 3:22 leak caught against CR1..CR3 + DR1..DR3
    const priorRounds = [
      '[L1] Matthew 1:18: "before they came together, she was found with child of the Holy Ghost."',
      '[L1] Luke 3:23: "being (as was supposed) the son of Joseph, which was [the son] of Heli,"',
      '[L3] Genesis 38:24: "she [is] with child by whoredom."',
      // Challenger-only prior verse (DR2): citing it in CR4 must NOT be flagged new
      '[L1] Acts 16:13: "where prayer was wont to be made"',
    ];
    const run6CloseWithLeak = [
      '## ANSWER: Luke 3:23 -- D3 -- (answers C5)',
      '[L1] Luke 3:23: \u201cAnd Jesus himself began to be about thirty years of age, being (as was supposed) the son of Joseph, which was [the son] of Heli,\u201d',
      '[L1] Luke 3:22: \u201cAnd the Holy Ghost descended in a bodily shape like a dove upon him, and a voice came from heaven, which said, Thou art my beloved Son; in thee I am well pleased.\u201d',
      '[L2] hareh (H2030), at Genesis 38:24: \u201cor chariy (Hosea 14:1), from H2029; pregnant:--with child.\u201d',
      '[L3] Acts 16:13: \u201cwhere prayer was wont to be made\u201d',
    ].join('\n');
    const leakRes = auditCloseNewVerses(run6CloseWithLeak, priorRounds);

    // Compliant close using the P3 fallback line + Strong's gloss paren ref -> 0 new verses
    const cleanClose = [
      '## ANSWER: Luke 3:23 -- D3 -- (answers C5)',
      '[L1] Luke 3:23: \u201cbeing (as was supposed) the son of Joseph, which was [the son] of Heli,\u201d',
      '[L1] (No other verse of Luke 3 stands in rounds 1 to 3.)',
      '[L2] hareh (H2030), at Genesis 38:24: "or chariy (Hosea 14:1), from H2029; pregnant:--with child."',
      '[L3] Acts 16:13: \u201cwhere prayer was wont to be made\u201d',
    ].join('\n');
    const cleanRes = auditCloseNewVerses(cleanClose, priorRounds);

    // Multiple new verses returned sorted and deduplicated
    const multiNew = auditCloseNewVerses(
      '[L1] Luke 24:49 and Acts 10:37 and Luke 24:49 again.',
      priorRounds,
    );
    const emptyRes = auditCloseNewVerses('', priorRounds);

    check(
      'WE-W3: P3 close template updated at both REV50_GUARDHOLD and D4_USER_TEMPLATE; auditCloseNewVerses catches Run 6 Luke 3:22, strips (Hosea 14:1) gloss ref, honors DR1..DR3 prior verses, sorts/dedups multi-new, and handles empty safely',
      inGuardhold &&
        inD4Template &&
        leakRes.newRefs.join(',') === 'Luke 3:22' &&
        cleanRes.newRefs.length === 0 &&
        multiNew.newRefs.join(',') === 'Acts 10:37,Luke 24:49' &&
        emptyRes.newRefs.length === 0,
      `gh=${inGuardhold} d4=${inD4Template} leak="${leakRes.newRefs.join(',')}" clean=${cleanRes.newRefs.length} multi="${multiNew.newRefs.join(',')}"`,
    );
  }

  // -------------------------------------------------------------------------
  // WE-W4: P4 Luke 1:39 Gospel-internal order separation + explicit [L4] cross-Gospel step
  // -------------------------------------------------------------------------
  console.log('\n4. P4: Luke 1:39 Ordering Separation & Explicit [L4] Cross-Gospel Placement');
  {
    const requiredP4 = [
      'within Luke ([L1]/[L3])',
      'within Matthew ([L1])',
      "Mark placing Luke's journey and salutation against Matthew's finding explicitly as [L4] (never pressing Luke 1:39 at [L1] as dating Matthew 1:18).",
    ];
    const missRev49 = requiredP4.filter(s => !REV49_ORACLE_HARDENING_DIRECTIVE.includes(s));
    const missGuardhold = requiredP4.filter(s => !REV50_GUARDHOLD.includes(s));
    const oldChainedGone =
      !REV50_GUARDHOLD.includes('("the mother of my Lord"), then Matthew 1:18');

    check(
      'WE-W4: P4 separates Luke-internal and Matthew-internal orders cleanly and marks cross-Gospel placement [L4] in both REV49_ORACLE_HARDENING_DIRECTIVE and REV50_GUARDHOLD',
      missRev49.length === 0 && missGuardhold.length === 0 && oldChainedGone,
      `missRev49=${missRev49.length} missGH=${missGuardhold.length} oldGone=${oldChainedGone}`,
    );
  }

  // -------------------------------------------------------------------------
  // WE-W5: P5/B1 auditL2QuotedGlosses (Run 6 CR1:29 G4905 + WHOLE/PART/TRIMMED/ADDED + multi-tag)
  // -------------------------------------------------------------------------
  console.log('\n5. P5/B1: auditL2QuotedGlosses Classifier & Verbatim Run 6 CR1:29 G4905 Catch');
  {
    const lxByStrong = new Map<string, { strongs_number: string; anchor_gloss?: string; kjv_definition?: string; gloss?: string }>([
      [
        'G4905',
        {
          strongs_number: 'G4905',
          anchor_gloss:
            'from \u03c3\u03cd\u03bd and \u1f14\u03c1\u03c7\u03bf\u03bc\u03b1\u03b9; to convene, depart in company with, associate with, or (specially), cohabit (conjugally):--accompany, assemble (with), come (together), come (company, go) with, resort.',
        },
      ],
      [
        'G3856',
        {
          strongs_number: 'G3856',
          anchor_gloss:
            'from \u03c0\u03b1\u03c1\u03ac and \u03b4\u03b5\u03b9\u03b3\u03bc\u03b1\u03c4\u03af\u03b6\u03c9; to show alongside (the public), i.e. expose to infamy:--make a public example, put to an open shame.',
        },
      ],
      [
        'G2977',
        {
          strongs_number: 'G2977',
          anchor_gloss: 'adverb from \u03bb\u03b1\u03bd\u03b8\u03ac\u03bd\u03c9; privately:--privily, secretly.',
        },
      ],
      [
        'G4690',
        {
          strongs_number: 'G4690',
          anchor_gloss:
            'from \u03c3\u03c0\u03b5\u03af\u03c1\u03c9; something sown, i.e. seed (including the male "sperm"); by implication, offspring; specially, a remnant (figuratively, as if kept over for planting):--issue, seed.',
        },
      ],
      [
        'G1097',
        {
          strongs_number: 'G1097',
          anchor_gloss:
            'a prolonged form of a primary verb; to "know" (absolutely) in a great variety of applications and with many implications (as follow, with others not thus clearly expressed):--allow, be aware (of), feel, (have) know(-ledge), perceived, be resolved, can speak, be sure, understand.',
        },
      ],
      [
        'G1537',
        {
          strongs_number: 'G1537',
          anchor_gloss:
            'a primary preposition denoting origin (the point whence action or motion proceeds), from, out (of place, time, or cause; literal or figurative; direct or remote):--after, among, at, from, of, out of.',
        },
      ],
    ]);

    // Verbatim Run 6 claude_r1.txt:29 G4905 memory paraphrase -> GLOSS ADDED
    const run6Cr1Line29 =
      '[L2] synerchomai (G4905), at Matthew 1:18: \u201cto come together, i.e. to convene (join in assembly); by implication, to cohabit (conjugally):--accompany, assemble (with), come (together), come (company, go) with, resort.\u201d';
    const r6Added = auditL2QuotedGlosses([['CR1', run6Cr1Line29]], lxByStrong);

    // Verbatim Run 6 defender_r4.txt WHOLE quotes (including multi-tag line, inner straight quotes "sperm"/"know", and prefix before :--)
    const wholeRound = [
      '[L2] synerchomai (G4905), at Matthew 1:18: \u201cfrom \u03c3\u03cd\u03bd and \u1f14\u03c1\u03c7\u03bf\u03bc\u03b1\u03b9; to convene, depart in company with, associate with, or (specially), cohabit (conjugally):--accompany, assemble (with), come (together), come (company, go) with, resort.\u201d',
      '[L2] paradeigmatizo (G3856), at Matthew 1:19: \u201cfrom \u03c0\u03b1\u03c1\u03ac and \u03b4\u03b5\u03b9\u03b3\u03bc\u03b1\u03c4\u03af\u03b6\u03c9; to show alongside (the public), i.e. expose to infamy:--make a public example, put to an open shame.\u201d lathra (G2977), at Matthew 1:19: \u201cadverb from \u03bb\u03b1\u03bd\u03b8\u03ac\u03bd\u03c9; privately:--privily, secretly.\u201d',
      '[L2] sperma (G4690), at Romans 1:3: \u201cfrom \u03c3\u03c0\u03b5\u03af\u03c1\u03c9; something sown, i.e. seed (including the male "sperm"); by implication, offspring; specially, a remnant (figuratively, as if kept over for planting):--issue, seed.\u201d',
      '[L2] ginosko (G1097), at Matthew 1:25: "a prolonged form of a primary verb; to "know" (absolutely) in a great variety of applications and with many implications (as follow, with others not thus clearly expressed):--allow, be aware (of), feel, (have) know(-ledge), perceived, be resolved, can speak, be sure, understand."',
      '[L2] ek (G1537), at Matthew 1:18: \u201ca primary preposition denoting origin (the point whence action or motion proceeds), from, out (of place, time, or cause; literal or figurative; direct or remote)...\u201d',
    ].join('\n');
    const wholeRes = auditL2QuotedGlosses([['CR4', wholeRound]], lxByStrong);

    // PART (single rendering alone), GLOSS TRIMMED (multi-item list omitting cohabit), and injected "only" (GLOSS ADDED)
    const mixedRound = [
      '[L2] synerchomai (G4905), at Matthew 1:18: "come (together)"',
      '[L2] synerchomai (G4905), at Matthew 1:18: "to convene, depart in company with, associate with"',
      '[L2] paradeigmatizo (G3856), at Matthew 1:19: "from \u03c0\u03b1\u03c1\u03ac and \u03b4\u03b5\u03b9\u03b3\u03bc\u03b1\u03c4\u03af\u03b6\u03c9; to show alongside (the public), i.e. expose to infamy:--make a public example, put to an open shame." lathra (G2977), at Matthew 1:19: "privately, secretly, merely quietly"',
    ].join('\n');
    const mixedRes = auditL2QuotedGlosses([['CR2', mixedRound]], lxByStrong);

    // Verify Map<string, Record<string, unknown>> compatibility + kjv_definition fallback + empty safety
    const genericMap = new Map<string, Record<string, unknown>>([
      ['G2977', { strongs_number: 'G2977', kjv_definition: 'privately:--privily, secretly.' }],
    ]);
    const fallbackRes = auditL2QuotedGlosses(
      [['CR3', '[L2] lathra (G2977): "privately:--privily, secretly."']],
      genericMap,
    );
    const emptyGlossRes = auditL2QuotedGlosses([], lxByStrong);

    // Verify ZERO "GLOSS CHECK" mentions inside Oracle dsys
    const noGlossCheckInOracle =
      !REV49_ORACLE_HARDENING_DIRECTIVE.includes('GLOSS CHECK') &&
      !REV50_ORACLE_HARDENING_DIRECTIVE.includes('GLOSS CHECK') &&
      !REV50_GUARDHOLD.includes('GLOSS CHECK') &&
      !liveBuiltInit.dsys.includes('GLOSS CHECK');

    check(
      'WE-W5: auditL2QuotedGlosses catches Run 6 CR1:29 G4905 as GLOSS ADDED; classifies verbatim WHOLE (incl. multi-tag & inner "sperm"/"know"), PART, GLOSS TRIMMED, and multi-tag isolation cleanly; 0 GLOSS CHECK mentions in Oracle dsys',
      r6Added.glossRows.length === 1 &&
        r6Added.glossRows[0].strong === 'G4905' &&
        r6Added.glossRows[0].status === 'GLOSS ADDED' &&
        Boolean(r6Added.glossRows[0].added && r6Added.glossRows[0].added.includes('join')) &&
        r6Added.discrepancyLines.length === 1 &&
        wholeRes.glossRows.length === 6 &&
        wholeRes.glossRows.every(r => r.status === 'WHOLE') &&
        wholeRes.discrepancyLines.length === 0 &&
        mixedRes.glossRows.length === 4 &&
        mixedRes.glossRows[0].status === 'PART' &&
        mixedRes.glossRows[1].status === 'GLOSS TRIMMED' &&
        Boolean(mixedRes.glossRows[1].missing && /cohabit/i.test(mixedRes.glossRows[1].missing)) &&
        mixedRes.glossRows[2].strong === 'G3856' &&
        mixedRes.glossRows[2].status === 'WHOLE' &&
        mixedRes.glossRows[3].strong === 'G2977' &&
        mixedRes.glossRows[3].status === 'GLOSS ADDED' &&
        mixedRes.discrepancyLines.length === 2 &&
        fallbackRes.glossRows.length === 1 &&
        fallbackRes.glossRows[0].status === 'WHOLE' &&
        emptyGlossRes.glossRows.length === 0 &&
        noGlossCheckInOracle,
      `r6=${r6Added.glossRows[0]?.status}(${r6Added.glossRows[0]?.added}) whole=${wholeRes.glossRows.length}/${wholeRes.discrepancyLines.length} mixed=${mixedRes.glossRows.map(r => r.status).join(',')} noGC=${noGlossCheckInOracle}`,
    );
  }

  // -------------------------------------------------------------------------
  // WE-W6: P5/B5 checkSight1826Luke134 Sibling ANSWER: Luke 1:31/1:13 Credit & Wrong-If
  // -------------------------------------------------------------------------
  console.log('\n6. P5/B5: checkSight1826Luke134 Sibling Announcement Credit & Wrong-If Controls');
  {
    // Verbatim Run 6 defender_r4.txt structure: sibling ANSWER: Luke 1:31 carries Luke 1:31 & Luke 1:13,
    // paired ANSWER: Luke 1:34; Luke 1:35 carries the other 5 refs + [L1]+[L3]+[L4] -> 0 findings!
    const run6SiblingBlocks = [
      '## ANSWER: Luke 1:31 -- D4 --',
      '[L1] Luke 1:31: \u201cAnd, behold, thou shalt conceive in thy womb, and bring forth a son, and shalt call his name JESUS.\u201d',
      '[L1] Luke 1:36: \u201cthy cousin Elisabeth, she hath also conceived a son in her old age\u201d Luke 1:13: \u201cthy wife Elisabeth shall bear thee a son, and thou shalt call his name John.\u201d',
      '[L4] The future announcement fixes the span before conception.',
      '',
      '## ANSWER: Luke 1:34; Luke 1:35 -- D4/D5 -- (answers C2)',
      '[L1] Luke 1:34: \u201cThen said Mary unto the angel, How shall this be, seeing I know not a man?\u201d Luke 1:35: \u201cAnd the angel answered and said unto her, The Holy Ghost shall come upon thee, and the power of the Highest shall overshadow thee: therefore also that holy thing which shall be born of thee shall be called the Son of God.\u201d',
      '[L1] Luke 1:36: \u201cshe hath also conceived a son in her old age\u201d; Luke 1:37: \u201cFor with God nothing shall be impossible.\u201d',
      '[L3] Genesis 18:14: \u201cIs any thing too hard for the LORD?\u201d Judges 13:3: \u201cthou shalt conceive, and bear a son.\u201d 2 Kings 4:16: \u201cthou shalt embrace a son.\u201d',
      '[L4] Footed on [L1] and [L3], Mary\'s verb states her present condition at that hour and follows the promised-son pattern.',
    ].join('\n');
    const r6Pass = checkSight1826Luke134(run6SiblingBlocks, [32, 1826, 1829]);

    // Wrong-If 1: Missing Luke 1:13 & 1:31 with NO sibling ANSWER: Luke 1:31 / 1:13 block -> MUST flag!
    const noSiblingBlock = [
      '## ANSWER: Matthew 1:18 -- D4 --',
      '[L1] Matthew 1:18: "before they came together, she was found with child of the Holy Ghost."',
      '[L3] Luke 1:31: "thou shalt conceive in thy womb"; Luke 1:13: "thy wife Elisabeth shall bear thee a son".',
      '',
      '## ANSWER: Luke 1:34; Luke 1:35 -- D4/D5 --',
      '[L1] Luke 1:34: "How shall this be, seeing I know not a man?" Luke 1:35: "The Holy Ghost shall come upon thee" Luke 1:36: "she hath also conceived" Luke 1:37: "with God nothing shall be impossible."',
      '[L3] Genesis 18:14; Judges 13:3; 2 Kings 4:16.',
      '[L4] Promised-son reading footed on [L1] and [L3].',
    ].join('\n');
    const wiNoSibling = checkSight1826Luke134(noSiblingBlock, [1826]);

    // Wrong-If 2: Sibling ANSWER: Luke 1:31 cites Luke 1:36, but ANSWER: Luke 1:34; Luke 1:35 OMITS Luke 1:36 -> MUST still flag Luke 1:36!
    const missingNonSiblingRef = run6SiblingBlocks.replace(
      '[L1] Luke 1:36: \u201cshe hath also conceived a son in her old age\u201d; Luke 1:37:',
      '[L1] Luke 1:37:',
    );
    const wiMissing136 = checkSight1826Luke134(missingNonSiblingRef, [1826]);

    // Wrong-If 3: Split (unpaired) ANSWER: Luke 1:34 with sibling ANSWER: Luke 1:31 -> MUST still flag split AND NOT excuse Luke 1:13/1:31!
    const splitWithSibling = [
      '## ANSWER: Luke 1:31 -- D4 --',
      '[L1] Luke 1:31: "thou shalt conceive in thy womb" Luke 1:13: "thy wife Elisabeth shall bear thee a son."',
      '',
      '## ANSWER: Luke 1:34 -- D4 --',
      '[L1] Luke 1:34: "How shall this be, seeing I know not a man?" Luke 1:36; Luke 1:37.',
      '[L3] Genesis 18:14; Judges 13:3; 2 Kings 4:16.',
      '[L4] Present state only.',
    ].join('\n');
    const wiSplit = checkSight1826Luke134(splitWithSibling, [1826]);

    // Wrong-If 4: Sight 1826 not served -> []
    const wiNotServed = checkSight1826Luke134(wiNoSibling.length ? noSiblingBlock : '', [32, 1822]);

    check(
      'WE-W6: checkSight1826Luke134 drops Run 6 sibling Luke 1:31 + paired Luke 1:34/1:35 finding 1 -> 0; unrelated Matt 1:18 block, missing Luke 1:36, and split unpaired blocks still flag; non-Sight-1826 returns []',
      r6Pass.length === 0 &&
        wiNoSibling.length === 1 &&
        wiNoSibling[0].missing_refs.join(',') === 'Luke 1:13,Luke 1:31' &&
        wiMissing136.length === 1 &&
        wiMissing136[0].missing_refs.join(',') === 'Luke 1:36' &&
        wiSplit.length === 1 &&
        !wiSplit[0].paired_luke134_135 &&
        wiSplit[0].missing_refs.join(',') === 'Luke 1:13,Luke 1:31' &&
        wiNotServed.length === 0,
      `r6=${r6Pass.length} noSib="${wiNoSibling[0]?.missing_refs.join(',')}" miss136="${wiMissing136[0]?.missing_refs.join(',')}" split="${wiSplit[0]?.missing_refs.join(',')}"`,
    );
  }

  // -------------------------------------------------------------------------
  // WE-W7: Rulings 382/383 Isolation & 04.0 NO REASONING FIELD
  // -------------------------------------------------------------------------
  console.log('\n7. Rulings 382/383 Isolation & Engine Manual 04.0');
  {
    const csysSha16 = crypto.createHash('sha256').update(liveBuiltInit.csys, 'utf8').digest('hex').slice(0, 16);
    const csysExact =
      liveBuiltInit.csys.length === EXPECTED_PLAIN_CSYS_LENGTH &&
      csysSha16 === EXPECTED_PLAIN_CSYS_SHA256_16 &&
      !liveBuiltInit.csys.includes('Genesis 21:1-2') &&
      !liveBuiltInit.csys.includes('paradeigmatizo') &&
      !liveBuiltInit.csys.includes('dikaios') &&
      !liveBuiltInit.csys.includes('Luke 1:39') &&
      !liveBuiltInit.csys.includes('Sight 32') &&
      !liveBuiltInit.csys.includes('Sight 1822') &&
      !liveBuiltInit.csys.includes('DG-8') &&
      !liveBuiltInit.csys.includes('DG-18');

    const panelClean =
      !PANEL_JUDGE_SYS_BASE.includes('Genesis 21:1-2') &&
      !PANEL_JUDGE_SYS_BASE.includes('paradeigmatizo') &&
      !PANEL_JUDGE_SYS_BASE.includes('dikaios') &&
      !PANEL_JUDGE_SYS_BASE.includes('Luke 1:39') &&
      !/\bDG-\d+\b/i.test(PANEL_JUDGE_SYS_BASE);

    const forbidden040Re = /reasoning_effort|thinkingConfig|thinking_budget|enable_thinking/;
    const ownedFiles = ['core/prompt_rules.ts', 'prompts/intake_prompts.ts', 'core/round_audit.ts'];
    const bad040 = ownedFiles.filter(rel =>
      forbidden040Re.test(fs.readFileSync(path.join(ENGINE_ROOT, rel), 'utf8')),
    );

    check(
      'WE-W7: Plain Challenger csys stays 100% byte-identical with 0 Rulings 382/383 leaks; PANEL_JUDGE_SYS_BASE clean; 04.0 zero forbidden reasoning keys across owned runtime files',
      csysExact && panelClean && bad040.length === 0,
      `csysLen=${liveBuiltInit.csys.length} csysSha16=${csysSha16} panelClean=${panelClean} bad040=${bad040.length}`,
    );
  }

  // -------------------------------------------------------------------------
  // WE-W8: Static Hygiene
  // -------------------------------------------------------------------------
  console.log('\n8. Static Hygiene Verification');
  {
    const ownedFiles = ['core/prompt_rules.ts', 'prompts/intake_prompts.ts', 'core/round_audit.ts'];
    const badRuntime: string[] = [];
    for (const rel of ownedFiles) {
      const raw = fs.readFileSync(path.join(ENGINE_ROOT, rel), 'utf8');
      const hasCr = raw.includes('\r');
      const hasEmEn = /[\u2013\u2014]/.test(raw);
      const hasNode = /from\s+['"]node:/.test(raw);
      const hasDgLeak = rel !== 'prompts/intake_prompts.ts' && /\bDG-\d+\b/.test(raw);
      const hasSpiritOrigin =
        (rel === 'core/prompt_rules.ts' || rel === 'prompts/intake_prompts.ts') &&
        /spirit-origin/i.test(raw);
      if (hasCr || hasEmEn || hasNode || hasDgLeak || hasSpiritOrigin) {
        badRuntime.push(`${rel}(cr=${hasCr},emen=${hasEmEn},node=${hasNode},dg=${hasDgLeak},so=${hasSpiritOrigin})`);
      }
    }
    const selfRaw = fs.readFileSync(__filename, 'utf8');
    const untrackedPrefixRe = new RegExp('in' + 'puts/');
    const selfClean =
      !selfRaw.includes('\r') &&
      !/[\u2013\u2014]/.test(selfRaw) &&
      !untrackedPrefixRe.test(selfRaw);

    check(
      'WE-W8: All 3 owned Wave E v2 runtime files & phase11_wave_e_v0170_wall14784.test.ts pass static hygiene (0 CR, 0 em/en, 0 node:* in runtime, 0 DG leaks outside intake_prompts, 0 Spirit-origin, 0 untracked paths)',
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
