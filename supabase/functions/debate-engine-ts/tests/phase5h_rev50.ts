/**
 * Phase 5h -- Offline TypeScript v0.8.8 Revision 50 Parity & Run 45808 Regression Suite.
 *
 * Covers:
 * - P5h-0: SERVICE_VERSION === '0.8.8' & SUPPORTED_HANDLERS === 20
 * - P5h-1: REV50-1a/1b unquoted [L1]/[L3] extraction in vp4Quotes & vp524Verses (Run 45808 DR3 + negatives)
 * - P5h-2: REV50-1c/1d/1e bnsRefuse fact-check, dedupNotAppliedGateItems, & GATE KEEP pkgBNS closure
 * - P5h-3: REV50-2 B7.parseAc / b7ChkTo negative lookahead (?!\s*:) on -- MEETS: / -- FAILS:
 * - P5h-4: REV50-3 dual-side pkgRCD disambiguateBarePremiseCardSide (grok 1352 Premise 6 #71689 + negatives)
 * - P5h-5: REV50-4 extractUnquotedLayerFooting (Run 45808 CR3+DR3 12/12 + negatives) & BB-7417 K-LB live gate
 * - P5h-6: REV50-5 synthetic retraction -- POINT: P<n>, WHICH HOLDS sync, opening prose sync, APPLIED sync, ASCII L2
 * - P5h-7: Run 45808 4/4 runParseJudgment shadow parity & L2C 0-unbound parity
 */

import fs from 'node:fs';
import { SERVICE_VERSION, SUPPORTED_HANDLERS } from '../core/contracts.ts';
import {
  b7Cure,
  b7Scan,
  buildSyntheticRetractionLine,
  isCureItemBlockingCorrectedCount,
  syncWhichHoldsAfterCure,
} from '../core/cure.ts';
import {
  bnsRefuse,
  dedupNotAppliedGateItems,
  gateEvaluateReply,
  type BnsFactSpec,
  type GateItemSpec,
} from '../core/gate.ts';
import {
  auditL2VerseBinding,
  extractL2AsciiTransliterations,
  extractUnquotedLayerFooting,
} from '../core/round_audit.ts';
import {
  disambiguateBarePremiseCardSide,
  syncAppliedPairMentions,
  syncOpeningVerdictProse,
} from '../core/sendback.ts';
import { vp4Block, vp4Quotes, vp524Verses } from '../handlers/assume_check_build.ts';
import { runParseJudgment } from '../handlers/parse_judgment.ts';

let passed = 0;
let failed = 0;

function check(name: string, cond: boolean, detail = ''): void {
  if (cond) {
    passed++;
    console.log(`  [PASS] ${name}${detail ? ` -- ${detail}` : ''}`);
  } else {
    failed++;
    console.error(`  [FAIL] ${name}${detail ? ` -- ${detail}` : ''}`);
  }
}

console.log('=== Phase 5h: Offline TS v0.8.8 Revision 50 Parity & Run 45808 Regression ===');

// P5h-0: Version & handler count
check('P5h-0a SERVICE_VERSION is >= 0.8.8', /^0\.(?:8\.[89]|9\.\d+|[1-9]\d+\.\d+)$/.test(SERVICE_VERSION), SERVICE_VERSION);
check('P5h-0b SUPPORTED_HANDLERS count stays 20', SUPPORTED_HANDLERS.length === 20, `${SUPPORTED_HANDLERS.length}`);

// Load Run 45808 fixtures
const resPath = 'inputs/run_45808_result.json';
const judPath = 'inputs/run_45808_judgments.json';
const res45808 = JSON.parse(fs.readFileSync(resPath, 'utf8'));
const juds45808 = JSON.parse(fs.readFileSync(judPath, 'utf8'));
const dr1 = String(res45808.claude_r1 || '');
const dr2 = String(res45808.claude_r2 || '');
const dr3 = String(res45808.challenger_r3 || '');
const cr3 = String(res45808.engine_r3 || '');
const cr4 = String(res45808.defender_r4 || '');
const dr4 = String(res45808.challenger_r4 || '');

// P5h-1: REV50-1a/1b unquoted [L1]/[L3] extraction
const dr3Counts = [1, 2, 3, 4, 5, 6].map(k => vp4Quotes(vp4Block(dr3, k, k)).length);
check(
  'P5h-1a vp4Quotes extracts unquoted verses on all 6/6 Run 45808 DR3 links',
  dr3Counts.every(n => n >= 8),
  `counts=${JSON.stringify(dr3Counts)}`,
);
const dr3Link3Quotes = vp4Quotes(vp4Block(dr3, 3, 3)).join(' ');
check(
  'P5h-1b DR3 LINK 3 extracted verses contain Mary and Joseph',
  /\bMary\b/.test(dr3Link3Quotes) && /\bJoseph\b/.test(dr3Link3Quotes),
  `len=${dr3Link3Quotes.length}`,
);
const chVerses = vp524Verses([dr1, dr2, dr3]);
check(
  'P5h-1c vp524Verses extracts 132 unique Challenger verses across claude_r1/r2 + challenger_r3 (exact n8n R50-1d parity)',
  chVerses.length === 132,
  `count=${chVerses.length}`,
);
const negUnquoted = [
  '[L1] Matthew 1:18',
  '[L1] Matthew 1:18 short text',
  '[L1] Matthew 1:18 proves that no man was involved in the conception at all',
  '[L3] Luke 1:34 says that Mary did not know a man at that hour',
  '[L3] Romans 1:3 shows the bodily line of David according to the flesh',
  '[L4] Matthew 1:25 And knew her not till she had brought forth her firstborn son',
].join('\n');
check(
  'P5h-1d negative controls reject bare refs, short fragments, commentary verbs, and [L4]',
  vp4Quotes(negUnquoted).length === 0 && vp524Verses([negUnquoted]).length === 0,
  `vp4=${vp4Quotes(negUnquoted).length} vp524=${vp524Verses([negUnquoted]).length}`,
);

// P5h-2: REV50-1c/1d/1e bnsRefuse, dedupNotAppliedGateItems, GATE KEEP pkgBNS closure
const bnsFacts: BnsFactSpec[] = [
  {
    side: 'CHALLENGER',
    n: 3,
    fact: "Mary's present-state words cover the begetting",
    names: ['Mary'],
  },
  {
    side: 'DEFENDER',
    n: 2,
    link: 2,
    fact: 'Joseph knew Mary before the taking',
    names: ['Joseph', 'Mary'],
  },
];
const strippedChange =
  'D3 vs C3 (Matthew 1:25): DEFENDER LINK BROKEN -- the child is found with child of the Holy Ghost before the coming together, so a knowing by Joseph before the taking cannot stand -- POINT: P3';
const citingChange =
  "D3 vs C3 (Matthew 1:25): DEFENDER LINK BROKEN -- Mary's present-state words in Luke 1:34 cover the begetting and rule out union -- POINT: P3";
const disclaimerChange =
  "D3 vs C3 (Matthew 1:25): DEFENDER LINK BROKEN -- without assuming Mary's present-state words cover the begetting, Matthew 1:18 and 1:25 still stand -- POINT: P3";
const defStandsCiting =
  'D2 vs C6 (Matthew 1:16): STANDS -- Joseph knew Mary before the taking as shown in the narrative -- POINT: P2';
const defStandsStripped =
  'D2 vs C6 (Matthew 1:16): STANDS -- the naming of the husband and father stands in four registers -- POINT: P2';

check('P5h-2a bnsRefuse allows genuinely stripped DEFENDER LINK BROKEN', bnsRefuse(strippedChange, bnsFacts) === null);
check('P5h-2b bnsRefuse blocks DEFENDER LINK BROKEN still citing unstated fact', bnsRefuse(citingChange, bnsFacts) !== null);
check('P5h-2c bnsRefuse allows explicit disclaimer stripping unstated fact', bnsRefuse(disclaimerChange, bnsFacts) === null);
check('P5h-2d bnsRefuse blocks DEFENDER STANDS citing unstated fact and allows stripped', bnsRefuse(defStandsCiting, bnsFacts) !== null && bnsRefuse(defStandsStripped, bnsFacts) === null);

const deduped = dedupNotAppliedGateItems([
  { kind: 'NOT APPLIED', sid: 'S2', why: 'pkgBNS', lines: [citingChange], bns: true },
  { kind: 'NOT APPLIED', sid: 'S16', why: 'pkgBNS', lines: [citingChange], bns: true },
  { kind: 'NOT APPLIED', sid: 'S5', why: 'other', lines: ['D6 vs C3 (Matthew 1:25): DEFENDER LINK BROKEN'] },
]);
check(
  'P5h-2e dedupNotAppliedGateItems collapses duplicate NOT APPLIED lines and merges src',
  deduped.length === 2 && deduped[0].src === 'E-APPLY S2, S16' && deduped[0].bns === true,
  `len=${deduped.length} src=${deduped[0]?.src}`,
);

const bnsGateItems: GateItemSpec[] = [
  { gid: 'G1', kind: 'NOT APPLIED', src: 'E-APPLY S2, S16', key: 'NOT APPLIED|S2', lines: [citingChange], live: true, bns: true },
  { gid: 'G2', kind: 'NOT APPLIED', src: 'E-APPLY S7', key: 'NOT APPLIED|S7', lines: ['D1 vs C5 (Romans 1:3): UNDERDETERMINED -- both sides quote Romans 1:3'], live: true, bns: true },
];
const gateRes = gateEvaluateReply(
  `${citingChange}\nD1 vs C5 (Romans 1:3): UNDERDETERMINED -- both sides quote Romans 1:3`,
  bnsGateItems,
  'GATE: G1 || KEEP || keeping original\nGATE: G2 || KEEP || keeping clean original',
  {},
  bnsFacts,
);
check(
  'P5h-2f GATE KEEP fails on pkgBNS when retained line still cites unstated fact, passes on clean line',
  gateRes.res[0].cured === false && /pkgBNS/.test(gateRes.res[0].why) && gateRes.res[1].cured === true,
  `G1=${gateRes.res[0].cured} G2=${gateRes.res[1].cured}`,
);
const meetsGroundBns =
  "D3 vs C3 (Matthew 1:25): DEFENDER LINK BROKEN -- MEETS: [CR3] \"quote\" -- GROUND: Mary's present-state words cover the begetting -- POINT: P3";
const meetsPointGroundBns =
  "D3 vs C3 (Matthew 1:25): DEFENDER LINK BROKEN -- MEETS: [CR3] \"quote\" -- POINT: P3 -- GROUND: Mary's present-state words cover the begetting";
check(
  'P5h-2g adversarial (grader #1640 Defect #2): -- MEETS: terminates before -- GROUND:/-- POINT: so unstated fact is still caught',
  bnsRefuse(meetsGroundBns, bnsFacts) !== null && bnsRefuse(meetsPointGroundBns, bnsFacts) !== null,
);

// P5h-3: REV50-2 B7.parseAc / b7ChkTo negative lookahead (?!\s*:)
const b7Meta = {
  side: 'DEFENDER' as const,
  n: 3,
  round: 'CR3',
  verses: 'Matthew 1:25',
  refs: ['matthew 1:25'],
};
const acWithMeetsLabel =
  'ANSWER CHECK: Matthew 1:25 -- [CR3] -- MEANS: "knew her not till" -- ANSWER: "abstinence after taking" -- MISSES -- fails to answer -- MEETS: [CR3] "quoted snippet"';
const acGenuineMeets =
  'ANSWER CHECK: Matthew 1:25 -- [CR3] -- MEANS: "knew her not till" -- ANSWER: "abstinence after taking" -- MEETS -- answers the verse';
const c1 = b7Cure({ gid: 'G2', b7: b7Meta }, { ans: 'CHANGE', to: acWithMeetsLabel, why: 'fix' });
const c2 = b7Cure({ gid: 'G2', b7: b7Meta }, { ans: 'CHANGE', to: acGenuineMeets, why: 'fix' });
check(
  'P5h-3a b7Cure ignores -- MEETS: layer label and grades MISSES cleanly (CURED)',
  c1.status === 'CURED',
  `status=${c1.status} why=${c1.why}`,
);
check(
  'P5h-3b negative control: genuine -- MEETS (without colon) still fails b7Cure (UNCURED)',
  c2.status === 'UNCURED',
  `status=${c2.status} why=${c2.why}`,
);
const b7ScanQuotedMid =
  'CONCEDED LINKS: 1 -- Premise 3: UNEXHIBITED (Matthew 1:25)\nANSWER CHECK: Matthew 1:25 -- [CR3] -- MEANS: "knew her not till" -- ANSWER: "abstinence" -- MISSES -- fails to answer "knew her not" -- MEETS: [CR3] "quoted snippet"';
const b7ScanGenuine =
  'CONCEDED LINKS: 1 -- Premise 3: UNEXHIBITED (Matthew 1:25)\nANSWER CHECK: Matthew 1:25 -- [CR3] -- MEANS: "knew her not till" -- ANSWER: "abstinence" -- MEETS -- answers the verse';
check(
  'P5h-3c adversarial (grader #1643 Defect #1): b7Scan returns 0 hits when quoted text sits between -- MISSES and -- MEETS:, and 1 hit on genuine -- MEETS',
  b7Scan(b7ScanQuotedMid).length === 0 && b7Scan(b7ScanGenuine).length === 1,
  `quotedMid=${b7Scan(b7ScanQuotedMid).length} genuine=${b7Scan(b7ScanGenuine).length}`,
);

// P5h-4: REV50-3 / Wave H (`BUG-TS7-PKGRCD-1`) dual-side pkgRCD disambiguateBarePremiseCardSide
// In live ODV1 RULING cards, `NAMED BY: [DR*]` (Challenger round) presses a premise against the DEFENDER,
// while `NAMED BY: [CR*]` (Defender round) presses a premise against the CHALLENGER.
const rcdLines = [
  'RULING -- Premise 6 -- UNEXHIBITED',
  'NAMED BY: [DR2] Matthew 1:18',
  'CLAIM: Davidic house through Joseph',
  'RULING -- Challenger Premise 6 -- SPARED',
];
check(
  'P5h-4a dual-side spare with [DR2] and sibling Challenger Premise 6 resolves bare card to DEFENDER',
  disambiguateBarePremiseCardSide(rcdLines, 0, 6, ['DEFENDER', 'CHALLENGER']) === 'DEFENDER',
);
const rcdChOnlyLines = [
  'RULING -- Premise 6 -- UNEXHIBITED',
  'NAMED BY: [CR3] Luke 1:27',
  'CLAIM: supposed son',
];
check(
  'P5h-4b dual-side spare with [CR3] and no sibling Challenger card resolves bare card to CHALLENGER',
  disambiguateBarePremiseCardSide(rcdChOnlyLines, 0, 6, ['DEFENDER', 'CHALLENGER']) === 'CHALLENGER',
);
check(
  'P5h-4c negative control: Challenger-only spare with sibling Challenger card does NOT spare Defender bare card',
  disambiguateBarePremiseCardSide(rcdLines, 0, 6, ['CHALLENGER']) === null,
);
const rcdBareDefNoSibling = [
  'RULING -- Premise 6 -- UNEXHIBITED',
  'NAMED BY: [DR2] Matthew 1:18',
  'CLAIM: Davidic house through Joseph',
];
check(
  'P5h-4d adversarial (grader #1640 Defect #3 + Wave H): Challenger-only spare without sibling card does NOT spare bare [DR2] card (and symmetric [CR3])',
  disambiguateBarePremiseCardSide(rcdBareDefNoSibling, 0, 6, ['CHALLENGER']) === null &&
    disambiguateBarePremiseCardSide(rcdChOnlyLines, 0, 6, ['DEFENDER']) === null,
);

// P5h-5: REV50-4 extractUnquotedLayerFooting & BB-7417 K-LB live gate
const cr3Foot = [1, 2, 3, 4, 5, 6].map(k => extractUnquotedLayerFooting(vp4Block(cr3, k, k)));
const dr3Foot = [1, 2, 3, 4, 5, 6].map(k => extractUnquotedLayerFooting(vp4Block(dr3, k, k)));
check(
  'P5h-5a Run 45808 CR3 6/6 and DR3 6/6 all yield [L1, L3] unquoted footing',
  cr3Foot.every(a => a.includes('L1') && a.includes('L3')) &&
    dr3Foot.every(a => a.includes('L1') && a.includes('L3')),
  `cr3=${cr3Foot.filter(a => a.length >= 2).length}/6 dr3=${dr3Foot.filter(a => a.length >= 2).length}/6`,
);
const negFootSingle = '[L1] Matthew 1:18 Now the birth of Jesus Christ was on this wise';
const negFootProse =
  '[L1] Matthew 1:18 proves that the conception preceded union\n[L3] Luke 1:34 shows that Mary knew no man';
check(
  'P5h-5b negative controls: single [L1] and commentary-verb prose stay < 2 layers',
  extractUnquotedLayerFooting(negFootSingle).length === 1 && extractUnquotedLayerFooting(negFootProse).length === 0,
);
check(
  'P5h-5c BB-7417 matches live LIB[1270]/LIB[1282] (K-G1..G10 + K-P w/ premise + LIVE K-LB only; TRIAL K-LB & null-premise K-P exempt)',
  isCureItemBlockingCorrectedCount({ rule: 'K-LB', live: false, status: 'UNCURED' }) === false &&
    isCureItemBlockingCorrectedCount({ rule: 'K-LB', live: true, status: 'UNCURED' }) === true &&
    isCureItemBlockingCorrectedCount({ rule: 'K-G1', live: true, status: 'UNCURED' }) === true &&
    isCureItemBlockingCorrectedCount({ rule: 'K-G10', live: true, status: 'UNCURED' }) === true &&
    isCureItemBlockingCorrectedCount({ rule: 'K-P', live: true, status: 'UNCURED', premise: 3 }) === true &&
    isCureItemBlockingCorrectedCount({ rule: 'K-P', live: true, status: 'UNCURED', premise: null }) === false &&
    isCureItemBlockingCorrectedCount({ rule: 'K-C', live: true, status: 'UNCURED' }) === false &&
    isCureItemBlockingCorrectedCount({ rule: 'K-G1', live: true, status: 'CURED' }) === false,
);
const mixedCaseSameVerse = [
  '[L1] Matthew 1:18 Now the birth of Jesus Christ was on this wise',
  '[L3] MATTHEW 1:18 When as his mother Mary was espoused to Joseph',
].join('\n');
const paraphraseVerbsFoot = [
  '[L1] Matthew 1:18 says that Mary was espoused to Joseph before coming together',
  '[L3] Luke 1:34 gives the question Mary asked the angel Gabriel',
].join('\n');
check(
  'P5h-5d adversarial (grader #1640 Fix #4): mixed-case same verse stays [L1] only, and says/gives/states/reads/writes rejected',
  extractUnquotedLayerFooting(mixedCaseSameVerse).join(',') === 'L1' &&
    extractUnquotedLayerFooting(paraphraseVerbsFoot).length === 0,
);

// P5h-6: REV50-5 housekeeping
const origP3 = 'D3 vs C3 (Matthew 1:25): DEFENDER LINK BROKEN -- test reason -- POINT: P3';
const synRet = buildSyntheticRetractionLine(origP3, 'D3 vs C3', 'UNDERDETERMINED', { reason: 'withdrawn' });
check(
  'P5h-6a buildSyntheticRetractionLine preserves -- POINT: P3 without duplicating',
  /--\s*POINT:\s*P3\b/.test(synRet) &&
    (buildSyntheticRetractionLine(origP3, 'D3 vs C3', 'UNDERDETERMINED', { restatedText: 'D3 vs C3: UNDERDETERMINED -- POINT: P3' }).match(/POINT:\s*P3/g) || []).length === 1,
  synRet,
);
const whSync = syncWhichHoldsAfterCure('WHICH HOLDS: CHALLENGER -- DECIDES [L4]: "old"', 'HELD', 'DEFENDER WINS', false);
check(
  'P5h-6b syncWhichHoldsAfterCure flips stale CHALLENGER -> DEFENDER on HELD',
  whSync.changed === true && whSync.want_side === 'DEFENDER' && /WHICH HOLDS: DEFENDER/.test(whSync.new_line || ''),
);
const openSync = syncOpeningVerdictProse('BROKEN -- original broken opening\nRESULT: DEFENDER WINS', 'HELD', 'HELD');
check(
  'P5h-6c syncOpeningVerdictProse supersedes stale BROKEN line 1 even when origVerdict === newVerdict',
  openSync.changed === true && openSync.text.startsWith('VERDICT SUMMARY: HELD'),
);
const appSync = syncAppliedPairMentions(
  ['RULING -- D6 -- STANDS', 'APPLIED: D6 vs C1 is underdetermined in the panel.'],
  [{ pair: 'D6 VS C1', old_grade: 'underdetermined', new_grade: 'CHALLENGER LINK BROKEN', sid: 'G2' }],
);
check(
  'P5h-6d syncAppliedPairMentions updates stale pair grade in untouched RULING APPLIED line',
  appSync.updated_count === 1 && /D6 vs C1 is CHALLENGER LINK BROKEN \(updated after G2; pkgRCD\)/.test(appSync.lines[1]),
);
check(
  'P5h-6e extractL2AsciiTransliterations extracts explicit lexical-noun Greek/Hebrew terms and ignores plain English prose',
  extractL2AsciiTransliterations('Greek word synerchomai and Hebrew term almah').join(',') === 'synerchomai,almah' &&
    extractL2AsciiTransliterations('The plain English sentence has no tagged term here.').length === 0,
);
const openSyncContradictions = syncOpeningVerdictProse(
  'CONTRADICTIONS: NONE FOUND\nBROKEN -- original broken opening\nPOINTS AT ISSUE\nRESULT: DEFENDER WINS',
  'HELD',
  'HELD',
);
check(
  'P5h-6f adversarial (grader #1640 Fix #5): CONTRADICTIONS: NONE FOUND before opening BROKEN still supersedes cleanly',
  openSyncContradictions.changed === true && /VERDICT SUMMARY: HELD/.test(openSyncContradictions.text),
);
check(
  'P5h-6g adversarial (grader #1640 Defect #1): quoted Greek/Hebrew wins first; Hebrew wording / Greek house / Greek text yield 0 false positives',
  extractL2AsciiTransliterations('[L2] The Greek text uses "synerchomai" for coming together').join(',') === 'synerchomai' &&
    extractL2AsciiTransliterations('[L2] The Hebrew scripture uses "almah" here').join(',') === 'almah' &&
    extractL2AsciiTransliterations('Hebrew wording, Greek house, Greek passage, Greek translation, Greek syntax, Hebrew grammar').length === 0,
);

// P5h-7: Run 45808 4/4 runParseJudgment shadow parity & L2C 0-unbound parity
let parseMatches = 0;
for (const j of juds45808) {
  const out = runParseJudgment({ raw_payload: String(j.verdict_raw || ''), seat: String(j.judge_seat || '') });
  const g = out.summary;
  if (
    g.verdict_tag === j.verdict_tag &&
    g.defense_standing === j.defense_standing &&
    Number(g.conceded_links) === Number(j.conceded_links) &&
    g.challenge_standing === j.challenge_standing &&
    Number(g.challenger_conceded_links) === Number(j.challenger_conceded_links)
  ) {
    parseMatches++;
  }
}
for (const r of (res45808.drv_removed || [])) {
  const out = runParseJudgment({ raw_payload: String(r.verdict_raw || ''), seat: String(r.seat || '') });
  const g = out.summary;
  if (g.verdict_tag === r.verdict_tag && g.defense_standing === r.defense_standing && g.challenge_standing === r.challenge_standing) {
    parseMatches++;
  }
}
check('P5h-7a Run 45808 4/4 runParseJudgment exact shadow parity', parseMatches === 4, `${parseMatches}/4`);
const l2Cr4 = auditL2VerseBinding(cr4);
const l2Dr4 = auditL2VerseBinding(dr4);
check(
  'P5h-7b Run 45808 L2C 0 unbound tags across CR4 (117/117) and DR4 (22/22)',
  l2Cr4.unbound_count === 0 && l2Cr4.total_l2_tags === 117 && l2Dr4.unbound_count === 0 && l2Dr4.total_l2_tags === 22,
  `CR4=${l2Cr4.bound_count}/${l2Cr4.total_l2_tags} DR4=${l2Dr4.bound_count}/${l2Dr4.total_l2_tags}`,
);

console.log(`\nPhase 5h Summary: ${passed} PASS, ${failed} FAIL`);
if (failed > 0) process.exit(1);
