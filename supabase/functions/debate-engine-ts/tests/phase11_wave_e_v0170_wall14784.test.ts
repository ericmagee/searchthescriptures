/**
 * Phase 11 Wave E v3 (v0.17.0) WALL-14784 + WALL-14792 P1..P5 Prompts & Round-Audit Suite.
 *
 * Self-contained inline fixtures (ZERO untracked local paths). Covers:
 * - WE-W1: P1 + WALL-14792 Item 1 (W3 S1) Matt 1:24-25 joined sentence + Sight 1822 untold-act footing & 2 closing sentences in both sites
 * - WE-W2: P2 + WALL-14792 W3 S2 Matt 1:19 GUARD HOLD rewrite (Sight 32 + Sight 266 coordinate grounds, G1342/G3361/G2309/G3856/G2977/G435, explicit [L4] tradition)
 * - WE-W3: P3 + WALL-14792 Item 2 (W3 S3) close-only fallback + restored "quoted with its reference" in D4 + auditCloseNewVerses
 * - WE-W4: P4 Gospel-internal orders separated + cross-Gospel Luke 1:39 placement explicitly [L4] in both sites
 * - WE-W5: P5/B1 + WALL-14792 Item 5 + Note (d) auditL2QuotedGlosses (Run 6 CR1:29 G4905/H3045/G3880/G1097 GLOSS ADDED, H3610 etymology lead & H2030 (Hosea 14:1) 0 false TRIMMED, addedLines/trimmedLines split, 0 dead kjv_definition)
 * - WE-W6: P5/B5 + WALL-14792 Item 3 (W3 S4) strict in-block checkSight1826Luke134 (no sibling credit; Run 6 sibling split flags Luke 1:13,Luke 1:31)
 * - WE-W7: Rulings 382/383 isolation (plain Challenger csys byte-identical, neutral panel) & 04.0 zero reasoning keys
 * - WE-W8: Static hygiene across owned runtime files + this suite (0 CR, 0 em/en dashes, 0 node:* in runtime, 0 untracked paths)
 * - WE-W9: WALL-14795 Item 8 formatL2Sheet (>26,000-char Run-6-sized input keeps all 6 Matt 1:19 Strong's; oversized input emits explicit LEFT OFF: line naming every omitted Strong's)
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
  formatL2Sheet,
  L2_SHEET_CAP_C,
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
  console.log('=== Phase 11 Wave E v3 (v0.17.0) WALL-14784 + WALL-14792 P1..P5 Suite ===\n');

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
  // WE-W1: P1 + WALL-14792 Item 1 (W3 S1) Matt 1:24-25 + Sight 1822 untold-act & 2 closing sentences
  // -------------------------------------------------------------------------
  console.log('1. P1 + W3 S1: Matthew 1:24-25 Joined Clause, Untold-Act Footing & Sight 1822 Closing Sentences');
  {
    const requiredP1 = [
      'Matthew 1:24-25 ("took unto him his wife: And knew her not till she had brought forth her firstborn son")',
      'showing the withholding Matthew tells begins at the taking',
      'Whenever Matthew 1:18 or Matthew 1:25 is pressed in rounds 2 through 4',
      'Genesis 21:1-2, 1 Samuel 2:20-21, Luke 1:23-24, Luke 1:36, and Hebrews 11:11-12 beside Genesis 4:1 and 1 Samuel 1:19',
      'laying representative rows in CR1 and CR3 so zero new verses enter CR4',
      'verses only, never sight numbers',
      'stating explicitly at [L4] footed on those rows that where Scripture tells a conception with God\'s part and leaves the act untold, the husband named in the row or its chain is still the man of the conception.',
      'Matthew 1:18 to 1:20 tells God\'s part ("of the Holy Ghost"), names the husband ("Joseph her husband", 1:19; "Mary thy wife", 1:20), and leaves the act untold, as those rows do.',
      '"An untold act is not a withheld one: the only withholding the account states is from the taking to the birth (1:24-25)."',
    ];
    const missRev49 = requiredP1.filter(s => !REV49_ORACLE_HARDENING_DIRECTIVE.includes(s));
    const missGuardhold = requiredP1.filter(s => !REV50_GUARDHOLD.includes(s));
    const missDsys = requiredP1.filter(s => !liveBuiltInit.dsys.includes(s));
    // Wave AR (Ruling 114): internal sight pointers with explicit "cite verses only, never a sight"
    // live in REV50_GUARDHOLD for corpus-twin tracking; REV49_ORACLE_HARDENING_DIRECTIVE stays label-free.
    const noSight1822NumLeak =
      !REV49_ORACLE_HARDENING_DIRECTIVE.includes('Sight 1822') &&
      REV50_GUARDHOLD.includes('cite verses only, never a sight');

    check(
      'WE-W1: P1 + W3 S1 joined Matt 1:24-25 clause, untold-act footing, and both Sight 1822 sentences synchronized in REV49_ORACLE_HARDENING_DIRECTIVE, REV50_GUARDHOLD, and live dsys (0 Sight 1822 label leaks)',
      missRev49.length === 0 && missGuardhold.length === 0 && missDsys.length === 0 && noSight1822NumLeak,
      `missRev49=${missRev49.length} missGH=${missGuardhold.length} missDsys=${missDsys.length} noNumLeak=${noSight1822NumLeak}`,
    );
  }

  // -------------------------------------------------------------------------
  // WE-W2: P2 + WALL-14792 W3 S2 Matthew 1:19 GUARD HOLD rewrite (Sight 32 + Sight 266)
  // -------------------------------------------------------------------------
  console.log('\n2. P2 + W3 S2: Matthew 1:19 GUARD HOLD Rewrite (All 6 Strong\'s Numbers + Explicit [L4] Tradition)');
  {
    const requiredP2 = [
      "MATTHEW 1:19: lead at [L1] and [L2] with Matthew 1:19's stated intent and coordinate grounds",
      'dikaios (G1342, "being just") and me thelon (G3361/G2309, "not willing") are coordinate participles joined by kai',
      'paradeigmatizo (G3856, "make her a publick example", with [L3] Hebrews 6:6 "put [him] to an open shame")',
      'lathra (G2977, "privily")',
      'aner (G435, "Joseph her husband")',
      'State explicitly that Matthew 1:19 names no sin and no sentence of law.',
      "Then state, as an explicitly labeled [L4] reading footed on those rows, on Hebrews 6:6 ('put [him] to an open shame'), on Matthew 1:18 ('before they came together') and on Matthew 1:24 ('took unto him his wife'), that it can be derived that Joseph wanted to put her away to spare her the social shame of being with child before they became one household (Sight 32, Sight 266, Sight 1822; cite verses only, never a sight).",
      'Do not frame Matthew 1:19 by Deuteronomy 24:1, Deuteronomy 22:23-24 or Numbers 5, nor by any Septuagint reading.',
    ];
    const oldP2Removed = !REV50_GUARDHOLD.includes('quote the rows that state it: Mark 7:7');
    const missP2 = requiredP2.filter(s => !REV50_GUARDHOLD.includes(s));

    check(
      'WE-W2: P2 + W3 S2 + Wave U (WALL-15332) Matthew 1:19 GUARD HOLD leads with [L1]/[L2] coordinate grounds (G1342, G3361/G2309, G3856, G2977, G435), marks tradition-scorn strictly [L4], bans L1 locate/state claim, and keeps Deut/Num/LXX bar',
      oldP2Removed && missP2.length === 0,
      `oldRemoved=${oldP2Removed} miss=${missP2.join('|') || 'none'}`,
    );
  }

  // -------------------------------------------------------------------------
  // WE-W3: P3 + WALL-14792 Item 2 (W3 S3) Close-Only Fallback, Restored "quoted with its reference", & auditCloseNewVerses
  // -------------------------------------------------------------------------
  console.log('\n3. P3 + W3 S3: Close-Only Second [L1] Slot, Restored "quoted with its reference", & auditCloseNewVerses');
  {
    const formCloseOnlyClause =
      "one [L1] line quotes the single pressed verse ONLY with its reference (never stack multiple verses under [L1]); an [L2] line carries the Strong's number and meaning of the pressed word(s) from that single [L1] verse; [L3] line(s) quote supporting scripture(s) (another verse of the same chapter or another passage; in the close, only from rounds 1 to 3)";
    const d4RestoredClause =
      '[L3] supporting scripture(s) -- any other verse of the same chapter or any other passage (from rounds 1 to 3), quoted with its reference';
    const d4User = buildRoundUserPrompt({
      roundKey: 'D4',
      topic: 'Did Jesus Christ have a biological father?',
      dpos: 'YES',
      cpos: 'NO',
      isOracle: true,
      rounds: { DR3: 'Challenger link round.' },
    });
    const inGuardhold = REV50_GUARDHOLD.includes(formCloseOnlyClause);
    const inD4Template = d4User.includes(d4RestoredClause);

    // Verbatim Run 6 CR4 Luke 3:22 leak caught against CR1..CR3 + DR1..DR3
    const priorRounds = [
      '[L1] Matthew 1:18: "before they came together, she was found with child of the Holy Ghost."',
      '[L1] Luke 3:23: "being (as was supposed) the son of Joseph, which was [the son] of Heli,"',
      '[L3] Genesis 38:24: "she [is] with child by whoredom."',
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

    const cleanClose = [
      '## ANSWER: Luke 3:23 -- D3 -- (answers C5)',
      '[L1] Luke 3:23: \u201cbeing (as was supposed) the son of Joseph, which was [the son] of Heli,\u201d',
      '[L1] (No other verse of Luke 3 stands in rounds 1 to 3.)',
      '[L2] hareh (H2030), at Genesis 38:24: "or chariy (Hosea 14:1), from H2029; pregnant:--with child."',
      '[L3] Acts 16:13: \u201cwhere prayer was wont to be made\u201d',
    ].join('\n');
    const cleanRes = auditCloseNewVerses(cleanClose, priorRounds);

    const multiNew = auditCloseNewVerses(
      '[L1] Luke 24:49 and Acts 10:37 and Luke 24:49 again.',
      priorRounds,
    );
    const emptyRes = auditCloseNewVerses('', priorRounds);

    check(
      'WE-W3: P3 + W3 S3 FORM. restricts fallback strictly to close; D4 restores "quoted with its reference"; auditCloseNewVerses catches Run 6 Luke 3:22, strips (Hosea 14:1), honors DR1..DR3, sorts/dedups multi-new',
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
      'within Luke ([L1] for the single primary verse; [L3] for all supporting span verses)',
      'within Matthew ([L1] for the single pressed verse; [L3] for the supporting order verses)',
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
  // WE-W5: P5/B1 + WALL-14792 Item 5 + Note (d) auditL2QuotedGlosses
  // -------------------------------------------------------------------------
  console.log('\n5. P5/B1 + Item 5 + Note (d): auditL2QuotedGlosses (H3610/H2030 Clean, Run 6 G4905/H3045/G3880/G1097 Added, addedLines/trimmedLines Split)');
  {
    const lxByStrong = new Map<string, { strongs_number: string; anchor_gloss?: string; gloss?: string }>([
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
        'G3880',
        {
          strongs_number: 'G3880',
          anchor_gloss:
            'from \u03c0\u03b1\u03c1\u03ac and \u03bb\u03b1\u03bc\u03b2\u03ac\u03bd\u03c9; to receive near, i.e. associate with oneself (in any familiar or intimate act or relation); by analogy, to assume an office; figuratively, to learn:--receive, take (unto, with).',
        },
      ],
      [
        'H3045',
        {
          strongs_number: 'H3045',
          anchor_gloss:
            'a primitive root; to know (properly, to ascertain by seeing); used in a great variety of senses, figuratively, literally, euphemistically and inferentially.',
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
      // WALL-14792 Item 5 real Run 6 witnesses: H3610 etymology lead & H2030 (Hosea 14:1)
      [
        'H3610',
        {
          strongs_number: 'H3610',
          anchor_gloss:
            'dual of \u05db\u05bc\u05b6\u05dc\u05b6\u05d0 in the original sense of separation; two heterogeneities; divers seeds (-e kinds), mingled (seed).',
        },
      ],
      [
        'H2030',
        {
          strongs_number: 'H2030',
          anchor_gloss:
            'or \u05d4\u05b8\u05e8\u05b4\u05d9; (Hosea 14:1), from \u05d4\u05b8\u05e8\u05b8\u05d4; pregnant; (be, woman) with child, conceive, [idiom] great.',
        },
      ],
    ]);

    // 1. Verbatim Run 6 R1 memory paraphrases -> ALL 4 caught in addedLines (GLOSS ADDED)
    const run6Cr1Paraphrases = [
      '[L2] yada (H3045), at Genesis 4:1: \u201cto know (properly, by perception)...\u201d',
      '[L2] synerchomai (G4905), at Matthew 1:18: \u201cto come together, i.e. to convene (join in assembly); by implication, to cohabit (conjugally):--accompany, assemble (with), come (together), come (company, go) with, resort.\u201d',
      '[L2] paralambano (G3880), at Matthew 1:20 and Matthew 1:24: \u201cto take along, i.e. to carry with oneself (literally or figuratively); to take to oneself, i.e. to receive...\u201d',
      '[L2] ginosko (G1097), at Matthew 1:25: \u201cto learn, to come to know, to know...\u201d',
    ].join('\n');
    const r6Added = auditL2QuotedGlosses([['CR1', run6Cr1Paraphrases]], lxByStrong);

    // 2. WALL-14792 Item 5: H3610 etymology lead ("dual of ...") and H2030 "(Hosea 14:1), from ..."
    //    must NEVER be counted as left out!
    const run6H3610AndH2030 = [
      '[L2] kil\'ayim (H3610), at Leviticus 19:19: \u201ctwo heterogeneities; divers seeds (-e kinds), mingled (seed).\u201d',
      '[L2] harah (H2030), at Genesis 38:24: \u201cpregnant; (be, woman) with child, conceive, [idiom] great.\u201d',
      // Also verify H2030 partial quote without (Hosea 14:1) never mentions Hosea in `missing`
      '[L2] harah (H2030), at Genesis 38:25: \u201cpregnant; (be, woman) with child.\u201d',
    ].join('\n');
    const h3610H2030Res = auditL2QuotedGlosses([['CR1', run6H3610AndH2030]], lxByStrong);
    const h3610Row = h3610H2030Res.glossRows[0];
    const h2030FullRow = h3610H2030Res.glossRows[1];
    const h2030PartRow = h3610H2030Res.glossRows[2];
    const noHoseaInMissing = !/hosea/i.test(String(h2030PartRow?.missing || ''));

    // 3. Verbatim WHOLE quotes + multi-tag + inner "sperm"/"know" + prefix before :--
    const wholeRound = [
      '[L2] synerchomai (G4905), at Matthew 1:18: \u201cfrom \u03c3\u03cd\u03bd and \u1f14\u03c1\u03c7\u03bf\u03bc\u03b1\u03b9; to convene, depart in company with, associate with, or (specially), cohabit (conjugally):--accompany, assemble (with), come (together), come (company, go) with, resort.\u201d',
      '[L2] paradeigmatizo (G3856), at Matthew 1:19: \u201cfrom \u03c0\u03b1\u03c1\u03ac and \u03b4\u03b5\u03b9\u03b3\u03bc\u03b1\u03c4\u03af\u03b6\u03c9; to show alongside (the public), i.e. expose to infamy:--make a public example, put to an open shame.\u201d lathra (G2977), at Matthew 1:19: \u201cadverb from \u03bb\u03b1\u03bd\u03b8\u03ac\u03bd\u03c9; privately:--privily, secretly.\u201d',
      '[L2] sperma (G4690), at Romans 1:3: \u201cfrom \u03c3\u03c0\u03b5\u03af\u03c1\u03c9; something sown, i.e. seed (including the male "sperm"); by implication, offspring; specially, a remnant (figuratively, as if kept over for planting):--issue, seed.\u201d',
      '[L2] ginosko (G1097), at Matthew 1:25: "a prolonged form of a primary verb; to "know" (absolutely) in a great variety of applications and with many implications (as follow, with others not thus clearly expressed):--allow, be aware (of), feel, (have) know(-ledge), perceived, be resolved, can speak, be sure, understand."',
      '[L2] ek (G1537), at Matthew 1:18: \u201ca primary preposition denoting origin (the point whence action or motion proceeds), from, out (of place, time, or cause; literal or figurative; direct or remote)...\u201d',
    ].join('\n');
    const wholeRes = auditL2QuotedGlosses([['CR4', wholeRound]], lxByStrong);

    // 4. Separate addedLines vs trimmedLines, with GLOSS ADDED sorted FIRST in discrepancyLines
    const mixedRound = [
      '[L2] synerchomai (G4905), at Matthew 1:18: "come (together)"',
      '[L2] synerchomai (G4905), at Matthew 1:18: "to convene, depart in company with, associate with"',
      '[L2] lathra (G2977), at Matthew 1:19: "privately, secretly, merely quietly"',
    ].join('\n');
    const mixedRes = auditL2QuotedGlosses([['CR2', mixedRound]], lxByStrong);
    const addedBeforeTrimmed =
      mixedRes.addedLines.length === 1 &&
      mixedRes.trimmedLines.length === 1 &&
      mixedRes.discrepancyLines.length === 2 &&
      mixedRes.discrepancyLines[0].includes('GLOSS ADDED') &&
      mixedRes.discrepancyLines[1].includes('GLOSS TRIMMED');

    // 5. Note (d): ZERO dead kjv_definition references in core/round_audit.ts + Map<string, Record<string, unknown>> compatibility
    const roundAuditSrc = fs.readFileSync(path.join(ENGINE_ROOT, 'core/round_audit.ts'), 'utf8');
    const noDeadKjvDef = !roundAuditSrc.includes('kjv_definition');
    const genericMap = new Map<string, Record<string, unknown>>([
      ['G2977', { strongs_number: 'G2977', gloss: 'privately:--privily, secretly.' }],
    ]);
    const fallbackRes = auditL2QuotedGlosses(
      [['CR3', '[L2] lathra (G2977): "privately:--privily, secretly."']],
      genericMap,
    );
    const emptyGlossRes = auditL2QuotedGlosses([], lxByStrong);

    const noGlossCheckInOracle =
      !REV49_ORACLE_HARDENING_DIRECTIVE.includes('GLOSS CHECK') &&
      !REV50_ORACLE_HARDENING_DIRECTIVE.includes('GLOSS CHECK') &&
      !REV50_GUARDHOLD.includes('GLOSS CHECK') &&
      !liveBuiltInit.dsys.includes('GLOSS CHECK');

    check(
      'WE-W5: auditL2QuotedGlosses catches Run 6 R1 G4905/H3045/G3880/G1097 as GLOSS ADDED; H3610 etymology & H2030 (Hosea 14:1) yield 0 false TRIMMED; addedLines/trimmedLines split with ADDED first; 0 dead kjv_definition; 0 GLOSS CHECK in dsys',
      r6Added.addedLines.length === 4 &&
        r6Added.trimmedLines.length === 0 &&
        r6Added.glossRows.every(r => r.status === 'GLOSS ADDED') &&
        r6Added.glossRows.some(r => r.strong === 'G4905' && Boolean(r.added?.includes('join'))) &&
        h3610Row?.status === 'WHOLE' &&
        h2030FullRow?.status === 'WHOLE' &&
        noHoseaInMissing &&
        wholeRes.glossRows.length === 6 &&
        wholeRes.glossRows.every(r => r.status === 'WHOLE') &&
        wholeRes.discrepancyLines.length === 0 &&
        mixedRes.glossRows[0]?.status === 'PART' &&
        addedBeforeTrimmed &&
        noDeadKjvDef &&
        fallbackRes.glossRows.length === 1 &&
        fallbackRes.glossRows[0].status === 'WHOLE' &&
        emptyGlossRes.glossRows.length === 0 &&
        noGlossCheckInOracle,
      `r6Added=${r6Added.addedLines.length} h3610=${h3610Row?.status} h2030=${h2030FullRow?.status} noHosea=${noHoseaInMissing} addedFirst=${addedBeforeTrimmed} noKjvDef=${noDeadKjvDef}`,
    );
  }

  // -------------------------------------------------------------------------
  // WE-W6: P5/B5 + WALL-14792 Item 3 (W3 S4) Strict In-Block checkSight1826Luke134
  // -------------------------------------------------------------------------
  console.log('\n6. P5/B5 + W3 S4: Strict In-Block checkSight1826Luke134 (Zero Cross-Block Sibling Credit)');
  {
    // Verbatim Run 6 defender_r4.txt structure: sibling ANSWER: Luke 1:31 carries Luke 1:31 & Luke 1:13,
    // while ANSWER: Luke 1:34; Luke 1:35 omits Luke 1:13 & Luke 1:31 -> MUST STILL FLAG!
    const run6SiblingSplitBlocks = [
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
    const r6StrictFlag = checkSight1826Luke134(run6SiblingSplitBlocks, [32, 1826, 1829]);

    // Self-contained compliant block carrying all 7 Sight 1826 refs inline -> 0 findings!
    const selfContainedCompliant = [
      '## ANSWER: Luke 1:34; Luke 1:35 -- D4/D5 --',
      '[L1] Luke 1:34: "How shall this be, seeing I know not a man?" Luke 1:35: "The Holy Ghost shall come upon thee" Luke 1:36: "she hath also conceived" Luke 1:37: "with God nothing shall be impossible."',
      '[L3] Genesis 18:14; Judges 13:3; 2 Kings 4:16; Luke 1:13; Luke 1:31.',
      '[L4] Promised-son reading footed on [L1] and [L3].',
    ].join('\n');
    const compliantPass = checkSight1826Luke134(selfContainedCompliant, [1826]);

    // Non-Sight-1826 topic -> []
    const wiNotServed = checkSight1826Luke134(run6SiblingSplitBlocks, [32, 1822]);

    check(
      'WE-W6: Strict checkSight1826Luke134 still flags Run 6 sibling-split Luke 1:34; 1:35 (missing Luke 1:13,Luke 1:31); self-contained 7-ref block returns 0; non-Sight-1826 returns []',
      r6StrictFlag.length === 1 &&
        r6StrictFlag[0].paired_luke134_135 === true &&
        r6StrictFlag[0].missing_refs.join(',') === 'Luke 1:13,Luke 1:31' &&
        compliantPass.length === 0 &&
        wiNotServed.length === 0,
      `r6Strict="${r6StrictFlag[0]?.missing_refs.join(',')}" compliant=${compliantPass.length} non1826=${wiNotServed.length}`,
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
      'WE-W8: All 3 owned Wave E v3 runtime files & phase11_wave_e_v0170_wall14784.test.ts pass static hygiene (0 CR, 0 em/en, 0 node:* in runtime, 0 DG leaks outside intake_prompts, 0 Spirit-origin, 0 untracked paths)',
      badRuntime.length === 0 && selfClean,
      `badRuntime=${badRuntime.join(',') || 'none'} selfClean=${selfClean}`,
    );
  }

  // -------------------------------------------------------------------------
  // WE-W9: WALL-14795 Item 8 formatL2Sheet (>26,000-char Run-6-sized input & explicit LEFT OFF:)
  // -------------------------------------------------------------------------
  console.log('\n9. WALL-14795 Item 8: formatL2Sheet Budget, Function-Word Filter & Explicit LEFT OFF: Line');
  {
    // (a) Large Run-6-sized input (>26,000 raw chars across alphabetical books before Matthew)
    //     containing Matthew 1:19 MUST serve ALL SIX G1342, G3361, G2309, G435, G3856, G2977!
    const owRows: Array<Record<string, unknown>> = [];
    const lxRows: Array<Record<string, unknown>> = [];
    const booksBeforeMatt = [
      '1 Chronicles', '1 Corinthians', '1 Kings', '1 Samuel', '2 Kings', '2 Samuel',
      'Acts', 'Colossians', 'Exodus', 'Galatians', 'Genesis', 'Hebrews', 'Isaiah', 'John', 'Luke', 'Mark',
    ];
    // Seed 70 noisy function words + 95 earlier-book content words (~31,000+ raw chars before Matthew!)
    for (let i = 1; i <= 70; i++) {
      const bk = booksBeforeMatt[i % booksBeforeMatt.length];
      const sn = `G${8000 + i}`;
      owRows.push({
        book: bk,
        chapter: 1,
        verse: (i % 15) + 1,
        transliteration: `funcword${i}`,
        strongs_number: sn,
        morph: i % 3 === 0 ? 'CONJ' : i % 3 === 1 ? 'T-NSM' : 'PREP',
      });
      lxRows.push({
        strongs_number: sn,
        transliteration: `funcword${i}`,
        anchor_gloss: `function word filler entry ${i} with extended lexicographical notes for budgeting verification across long debate transcripts.`,
      });
    }
    for (let i = 1; i <= 95; i++) {
      const bk = booksBeforeMatt[i % booksBeforeMatt.length];
      const sn = `H${7000 + i}`;
      owRows.push({
        book: bk,
        chapter: 2,
        verse: (i % 20) + 1,
        transliteration: `contentword${i}`,
        strongs_number: sn,
        morph: 'HNcmsa',
      });
      lxRows.push({
        strongs_number: sn,
        transliteration: `contentword${i}`,
        anchor_gloss: `substantive earlier-book word ${i} with realistic full Strong's gloss length around two hundred characters so raw input easily exceeds the legacy 26000 character cap before Matthew arrives.`,
      });
    }
    // Append Matthew 1:19 at the very end (exact alphabetical position in Postgres original_words!)
    const matt119Words: Array<{ sn: string; tr: string; morph: string; gloss: string }> = [
      { sn: 'G1161', tr: 'de', morph: 'CONJ', gloss: 'a primary particle (adversative or continuative):--also, and, but.' },
      { sn: 'G435', tr: 'aner', morph: 'N-NSM', gloss: 'a primary word; a man (properly as an individual male):--fellow, husband, man, sir.' },
      { sn: 'G1342', tr: 'dikaios', morph: 'A-NSM', gloss: 'from dike; equitable (in character or act); by implication, innocent, holy:--just, meet, right(-eous).' },
      { sn: 'G3361', tr: 'me', morph: 'PRT-N', gloss: 'a primary particle of qualified negation:--any but (that), not, lest.' },
      { sn: 'G2309', tr: 'thelo', morph: 'V-PAP-NSM', gloss: 'to determine (as an active option from subjective impulse); to choose or prefer:--desire, intend, mean, be minded, willing.' },
      { sn: 'G3856', tr: 'paradeigmatizo', morph: 'V-AAN', gloss: 'to show alongside (the public), i.e. expose to infamy:--make a public example, put to an open shame.' },
      { sn: 'G2977', tr: 'lathra', morph: 'ADV', gloss: 'privately:--privily, secretly.' },
    ];
    for (const w of matt119Words) {
      owRows.push({
        book: 'Matthew',
        chapter: 1,
        verse: 19,
        transliteration: w.tr,
        strongs_number: w.sn,
        morph: w.morph,
      });
      lxRows.push({
        strongs_number: w.sn,
        transliteration: w.tr,
        anchor_gloss: w.gloss,
      });
    }

    const rawUnfilteredBytes = lxRows.reduce((acc, r) => acc + String(r.anchor_gloss || '').length + 35, 0);
    // Notice keepStrongs ONLY names G3856 & G2977 (simulating Run 6 R1 where G1342/G3361/G2309/G435 were NOT named in R1 prose!)
    const run6SizedSheet = formatL2Sheet(owRows, lxRows, ['G3856', 'G2977']);
    const requiredMatt119 = ['G1342', 'G3361', 'G2309', 'G435', 'G3856', 'G2977'];
    const missingMatt119 = requiredMatt119.filter(sn => !new RegExp(`\\b${sn}\\b`).test(run6SizedSheet));
    const funcWordsSkipped = !/\bG8001\b/.test(run6SizedSheet) && !/\bG1161\b/.test(run6SizedSheet);

    // (b) Oversized input past L2_SHEET_CAP_C MUST emit an explicit `LEFT OFF:` line naming EVERY omitted Strong's!
    const overOw: Array<Record<string, unknown>> = [];
    const overLx: Array<Record<string, unknown>> = [];
    for (let i = 1; i <= 260; i++) {
      const sn = `G${5000 + i}`;
      overOw.push({
        book: 'Genesis',
        chapter: 1,
        verse: (i % 31) + 1,
        transliteration: `bigword${i}`,
        strongs_number: sn,
        morph: 'N-NSM',
      });
      overLx.push({
        strongs_number: sn,
        transliteration: `bigword${i}`,
        anchor_gloss: `oversized substantive lexicon entry number ${i} padded with realistic multi-clause Strong's definition and rendering list to deliberately overflow the ${L2_SHEET_CAP_C}-character L2 sheet budget cleanly.`,
      });
    }
    const oversizedSheet = formatL2Sheet(overOw, overLx, []);
    const leftOffMatch = oversizedSheet.match(/\nLEFT OFF:([^\n]+)$/);
    const leftOffLine = leftOffMatch ? leftOffMatch[1] : '';
    // Every Strong's from G5001..G5260 must appear EITHER in the sheet body OR on the LEFT OFF: line (0 silent drops!)
    const bodyPart = leftOffMatch ? oversizedSheet.slice(0, leftOffMatch.index) : oversizedSheet;
    let silentDrops = 0;
    let omittedCount = 0;
    for (let i = 1; i <= 260; i++) {
      const sn = `G${5000 + i}`;
      const re = new RegExp(`\\b${sn}\\b`);
      const inBody = re.test(bodyPart);
      const inLeft = re.test(leftOffLine);
      if (!inBody && !inLeft) silentDrops++;
      if (!inBody && inLeft) omittedCount++;
    }

    check(
      'WE-W9: formatL2Sheet (>26,000 raw chars before Matt 1:19) filters function words and serves all 6 Matt 1:19 Strong\'s (G1342, G3361, G2309, G435, G3856, G2977); oversized input (>cap) emits explicit LEFT OFF: naming every omitted Strong\'s with 0 silent drops',
      rawUnfilteredBytes > 26000 &&
        missingMatt119.length === 0 &&
        funcWordsSkipped &&
        !run6SizedSheet.includes('LEFT OFF:') &&
        Boolean(leftOffMatch) &&
        omittedCount > 0 &&
        silentDrops === 0,
      `rawBytes=${rawUnfilteredBytes} sheetLen=${run6SizedSheet.length} missMatt119=${missingMatt119.join(',') || 'none'} funcSkipped=${funcWordsSkipped} omitted=${omittedCount} silentDrops=${silentDrops}`,
    );
  }

  console.log(`\nSUMMARY: ${passed} passed, ${failed} failed (total ${passed + failed})`);
  if (failed > 0) process.exit(1);
}

main().catch(err => {
  console.error('FATAL:', err);
  process.exit(1);
});
