/**
 * Phase 81 Verification Suite: Wave BJ Hotfix 14 (`v0.73.16`, Strictly Code-Only -- ZERO Prompt Edits)
 *
 * Covers all 7 Hotfix 14 items against real stored Run 73 (`inputs/ts73/checkpoint.json`,
 * `inputs/ts73/debate_enforcer_log.json`), 19 stored fixture runs (`inputs/hf13_k1_n1_fixtures.json`),
 * and symmetric Challenger/Defender unit tests:
 *  - T1 (W1 Bug 1): `buildGrantsLists` + `harvestSideGrants` capture `"I hold this."` / `"I hold that."`
 *    strictly inside `MEANS [CRn]` / `MEANS [DRn]` blocks (quoted opponent line + hold phrase ONLY,
 *    stripping trailing own-thesis sentences; symmetric; 0 false positives outside `MEANS` blocks).
 *  - T2 (W1 Bug 2): `extractCanonicalChecklist` / `extractSubstantiveClaim` treats wholly parenthetical
 *    headings (`/^\([^()\n]{2,}\)\.?$/`) as labels and resolves all 6 TS73 `C1..C6` to `[L4]` claims
 *    with 0 regressions across all 19 stored fixture runs (`125` Challenger links).
 *  - T3 (W1 Bug 4): `extractSynthesisGiveGroundClaims` uses shared `MEANS`-scoped hold grants +
 *    quoted-bullet lookup under standalone grant headings so TS73 `Y1.1..Y5.1` resolve cleanly while
 *    fabricated prose concession claims still return `(none found)` for `S-E`.
 *  - T4 (W1 Bug 5 / `BUG-TS73-1`): `runAssumeCheckBuild` preserves `-- [L2] ...` on `PRESS:` lines
 *    and attaches matched `[L2]` lexicon entries from `cp.l2_sheets` (delivering `G2597 katabaínō`
 *    for TS73 Defender P3 `Luke 3:22` with 0 prompt rule changes).
 *  - T5 (W1 Bug 6): `harvestCloseEnforcerCandidates` (`cecRev`) drops identical verse-quote pairs and
 *    pure verse-quote substring duplicates (eliminating TS73's `11/12` `cecRev` duplicates -> `2` total
 *    candidates) while keeping genuine non-identical close-vs-earlier contradictions.
 *  - T6 (`BUG-TS73-3`): `Ruling 176` alarm wording aligned to `0 vs 0 (DEFENSE SELF-SUPPORTED / CHALLENGE UNPROVEN)`
 *    across ledger markdown, `score_panel`, `stages_panel`, and `stages_persist` without altering
 *    Hotfix 4 `CHALLENGE STANDING: UNPROVEN (0)` or `dual_self_supported_alarm`.
 *  - T7 (W1 Bug 3 code guard): `filterUnbackedMidDebateReassertions` drops `after_r3` `REASSERTION`
 *    entries when no prior `WITHDRAWAL` / `NARROWING` / `CONCESSION` exists for that side in `after_r2`,
 *    and keeps backed reassertions when a prior `WITHDRAWAL` / `NARROWING` / `CONCESSION` exists.
 *  - T8 (Hard Locks): `SERVICE_VERSION === '0.73.16'`, Plain `csys`/`dsys` 0-byte locked, 0 `DG-`/`Sight`
 *    in plain prompts.
 */

import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { SERVICE_VERSION } from '../core/contracts.ts';
import {
  buildGrantsLists,
  extractMeansHeaderQuote,
  matchMeansHoldGrant,
} from '../core/panel_artifacts.ts';
import {
  deriveSeatOutcome,
  extractCanonicalChecklist,
  renderLedgerMarkdown,
  type VerdictLedger,
} from '../core/verdict_ledger.ts';
import { runAssumeCheckBuild } from '../handlers/assume_check_build.ts';
import { runScorePanel } from '../handlers/score_panel.ts';
import { formatDebateMarkdown } from '../orchestrator/stages_persist.ts';
import {
  checkC4Grants,
  extractSynthesisGiveGroundClaims,
  filterUnbackedMidDebateReassertions,
  harvestCloseEnforcerCandidates,
  harvestSideGrants,
} from '../orchestrator/stages_rounds.ts';
import type { DebateCheckpoint, JudgeSeatOutcome, MidDebateGrantEntry } from '../orchestrator/types.ts';
import { buildInitSystemPrompts } from '../prompts/intake_prompts.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..', '..', '..', '..');
const TS73_CP_PATH = path.join(REPO_ROOT, 'inputs', 'ts73', 'checkpoint.json');
const TS73_ENF_PATH = path.join(REPO_ROOT, 'inputs', 'ts73', 'debate_enforcer_log.json');
const HF13_FIXTURES_PATH = path.join(REPO_ROOT, 'inputs', 'hf13_k1_n1_fixtures.json');

const sha16 = (s: string): string =>
  crypto.createHash('sha256').update(s, 'utf8').digest('hex').slice(0, 16);

let passed = 0;
let failed = 0;

async function test(name: string, fn: () => void | Promise<void>): Promise<void> {
  try {
    await fn();
    passed++;
    console.log(`  [PASS] ${name}`);
  } catch (err) {
    failed++;
    console.error(`  [FAIL] ${name}`);
    console.error('        ', err instanceof Error ? err.stack || err.message : err);
  }
}

console.log('=== Phase 81: Wave BJ Hotfix 14 Rev 2 (v0.73.16, Code-Only) ===\n');

// W1 WALL-16458: fail loudly if Run 73 fixture inputs are missing (never skip in silence)
assert.ok(fs.existsSync(TS73_CP_PATH), `Required TS73 checkpoint missing: ${TS73_CP_PATH}`);
assert.ok(fs.existsSync(TS73_ENF_PATH), `Required TS73 enforcer log missing: ${TS73_ENF_PATH}`);
const ts73Cp = JSON.parse(fs.readFileSync(TS73_CP_PATH, 'utf8')) as DebateCheckpoint;

await test('T1 (W1 Bug 1): MEANS-scoped "I hold this/that" captured cleanly without trailing own-thesis on TS73 + symmetric Defender/Challenger', () => {
  // Unit checks for helpers
  assert.equal(
    extractMeansHeaderQuote('MEANS [CR3] P2: "Israel is reckoned by the father\'s house."', 'CHALLENGER'),
    "Israel is reckoned by the father's house.",
  );
  assert.equal(
    extractMeansHeaderQuote('MEANS [DR2] P1: "The child is found ahead of the coming together."', 'DEFENDER'),
    'The child is found ahead of the coming together.',
  );
  // Wrong-side MEANS header must NOT match
  assert.equal(
    extractMeansHeaderQuote('MEANS [CR3] P2: "Israel is reckoned by the father\'s house."', 'DEFENDER'),
    null,
  );
  // Negated, unattached, subordinating ("I hold that <clause>"), noun-headed ("I hold this claim false"),
  // conditional ("If I hold this, ..."), and interrogative ("Should I hold that?") forms MUST NOT match
  assert.equal(matchMeansHoldGrant('I do not hold this.', 'Some quote.'), null);
  assert.equal(matchMeansHoldGrant('Nor do I hold that.', 'Some quote.'), null);
  assert.equal(matchMeansHoldGrant('I hold this.', null), null);
  assert.equal(
    matchMeansHoldGrant('I hold that Joseph was NOT the biological father.', 'Joseph is the biological father.'),
    null,
    'subordinating "I hold that <clause>" must NEVER match as a grant',
  );
  assert.equal(
    matchMeansHoldGrant('I hold that Mary is of David.', 'Mary has no Davidic line.'),
    null,
    'subordinating "I hold that Mary ..." must NEVER match as a grant',
  );
  assert.equal(
    matchMeansHoldGrant('I hold this reading to be unfooted.', 'Quote A'),
    null,
    'noun-headed "I hold this reading ..." must NEVER match as a grant',
  );
  assert.equal(
    matchMeansHoldGrant('I hold this claim false.', 'Quote A'),
    null,
    'noun-headed "I hold this claim false." must NEVER match as a grant',
  );
  assert.equal(
    matchMeansHoldGrant('If I hold this, then the chain breaks.', 'Quote A'),
    null,
    'conditional "If I hold this, ..." must NEVER match as a grant',
  );
  assert.equal(
    matchMeansHoldGrant('Should I hold that? No.', 'Quote A'),
    null,
    'interrogative "Should I hold that?" must NEVER match as a grant',
  );
  assert.equal(
    matchMeansHoldGrant('I hold that?', 'Quote A'),
    null,
    'bare interrogative "I hold that?" must NEVER match as a grant',
  );
  // Trailing own-thesis sentence MUST be stripped
  assert.equal(
    matchMeansHoldGrant(
      'I hold this. A descendant through a daughter of the line is David\'s fruit in the flesh.',
      "The Christ is fruit of David's loins in the flesh.",
    ),
    '"The Christ is fruit of David\'s loins in the flesh." I hold this.',
  );

  // W1 WALL-16458 1(a)-(d) + W4 WALL-16456 F2 checks:
  // (a) Period or comma only (reject colon and semicolon)
  assert.equal(matchMeansHoldGrant('I hold this: no man begat him.', 'Quote A'), null, '1(a) colon rejected');
  assert.equal(matchMeansHoldGrant('I hold this; no man begat him.', 'Quote A'), null, '1(a) semicolon rejected');
  assert.equal(matchMeansHoldGrant('I hold that: Mary carried the line.', 'Quote A'), null, '1(a) colon on that rejected');
  // (b) Intervening finished debater sentence before hold phrase rejected; Run 73 single-sentence comma form passes
  assert.equal(
    matchMeansHoldGrant('Christ had no biological father. I hold this.', 'Quote A'),
    null,
    '1(b) prior finished own sentence on same line rejected',
  );
  assert.equal(
    matchMeansHoldGrant("The house in 1:27 is Joseph's, and I hold that. The virgin herself then hears.", "The stated house of David beside Mary is her husband's."),
    '"The stated house of David beside Mary is her husband\'s." The house in 1:27 is Joseph\'s, and I hold that.',
    '1(b)/(c) Run 73 P4 single hold sentence kept whole to period and trailing 2nd sentence stripped',
  );
  // (c) Comma-continued limited/qualified grant kept WHOLE to its period
  assert.equal(
    matchMeansHoldGrant('I hold this, but only of Mary. Next sentence is stripped.', 'Quote A'),
    '"Quote A" I hold this, but only of Mary.',
    '1(c) limited comma grant kept whole to its period',
  );
  assert.equal(
    matchMeansHoldGrant('I hold that, and it gives the child public standing in that house. Extra sentence.', 'Quote A'),
    '"Quote A" I hold that, and it gives the child public standing in that house.',
    '1(c) W4 stored CR3 comma grant kept whole to its period',
  );
  // (d) Attribution, falsity, cannot, and trailing denial refused on BOTH sides
  assert.equal(matchMeansHoldGrant('The Defender says I hold this. I do not.', 'Quote A'), null, '1(d) Defender attribution + denial rejected');
  assert.equal(matchMeansHoldGrant('The Challenger says I hold this. I do not.', 'Quote A'), null, '1(d) Challenger attribution + denial rejected');
  assert.equal(matchMeansHoldGrant('It is false that I hold this.', 'Quote A'), null, '1(d) falsity rejected');
  assert.equal(matchMeansHoldGrant('I cannot say that I hold this.', 'Quote A'), null, '1(d) cannot say rejected');

  // Symmetric Defender + Challenger round test (W1 WALL-16446 Point 2 + WALL-16458 1(a)-(d): opponent-form AND own-form for BOTH sides)
  const symRounds: Record<string, string> = {
    CR1: 'I hold this. Outside any MEANS block this is a bare thesis sentence and must NOT be harvested.',
    CR3: [
      '### LINK 1 presses',
      'MEANS [DR2] P1: "A betrothed virgin is already called wife."',
      '[L1] Deuteronomy 22:24 "because he hath humbled his neighbour\'s wife"',
      '[L4] I hold this. That confirms my espousal thesis completely.',
      '',
      'MEANS [DR2] P2: "Mary had no human husband at conception."',
      '[L4] I hold that Joseph was the biological father, and I hold this claim false. If I hold this, the seed oath collapses.',
      '',
      'MEANS [DR2] P3: "A colon or prior sentence must fail."',
      '[L4] I hold this: no man begat him.',
      '',
      'MEANS [DR2] P4: "Intervening own line before hold."',
      'Christ had a biological father in Joseph.',
      '[L4] I hold this.',
      '',
      'MEANS [DR2] P5: "Attribution or cannot must fail."',
      '[L4] The Challenger says I hold this. I do not.',
      '',
      'MEANS [CR3] P99: "Opponent-form header using own tag inside CR3 must NOT match Defender."',
      '[L4] I hold this. Must not be captured.',
      '',
      '### DECLARED CHAIN',
      'I hold this. After a new section heading, active MEANS must be reset.',
    ].join('\n'),
    CR4: '- D1: [DR3] "I hold this. A descendant through a daughter of the line is David\'s fruit in the flesh."',
    DR3: [
      '### LINK 2 presses',
      'MEANS [CR3] P7: "The Christ is fruit of David\'s loins in the flesh."',
      '[L4] I hold this. A descendant through a daughter of the line is David\'s fruit in the flesh.',
      '',
      'MEANS [CR3] P4: "The stated house of David beside Mary is her husband\'s."',
      '[L4] The house in 1:27 is Joseph\'s, and I hold that. The virgin herself then hears David is father.',
      '',
      'MEANS [CR3] P5: "Mary has no Davidic lineage."',
      '[L4] I hold that Mary is of David. Should I hold that? No, I hold this reading to be unfooted.',
      '',
      'MEANS [CR3] P6: "Prior finished sentence on same line must fail."',
      '[L4] Christ had no biological father. I hold this.',
      '',
      'MEANS [CR3] P8: "It is false / cannot say must fail."',
      '[L4] I cannot say that I hold this.',
      '',
      'MEANS [DR2] P99: "Opponent-form header using own tag inside DR3 must NOT match Challenger."',
      '[L4] I hold that. Must not be captured.',
    ].join('\n'),
    DR4: '- C1: [CR3] "I hold this. That confirms my espousal thesis completely."',
  };
  const symGl = buildGrantsLists(symRounds);
  assert.equal(symGl.defenderGrants.length, 1, `expected 1 Defender grant, got ${JSON.stringify(symGl.defenderGrants)}`);
  assert.equal(symGl.defenderGrants[0].sentence, '"A betrothed virgin is already called wife." I hold this.');
  assert.ok(!symGl.defenderGrants[0].sentence.includes('espousal thesis'), 'trailing own thesis stripped for Defender');
  assert.equal(symGl.challengerGrants.length, 2, `expected 2 Challenger grants, got ${JSON.stringify(symGl.challengerGrants)}`);
  assert.equal(symGl.challengerGrants[0].sentence, '"The Christ is fruit of David\'s loins in the flesh." I hold this.');
  assert.equal(
    symGl.challengerGrants[1].sentence,
    '"The stated house of David beside Mary is her husband\'s." The house in 1:27 is Joseph\'s, and I hold that.',
  );
  assert.ok(!symGl.challengerGrants[0].sentence.includes('daughter'), 'trailing own thesis stripped for Challenger');
  assert.ok(!symGl.challengerGrants[1].sentence.includes('virgin herself'), 'trailing own thesis stripped on P4');

  const symHDef = harvestSideGrants([['CR1', symRounds.CR1], ['CR3', symRounds.CR3], ['CR4', symRounds.CR4]]);
  assert.equal(symHDef.length, 1);
  assert.equal(symHDef[0].text, '"A betrothed virgin is already called wife." I hold this.');
  const symHChal = harvestSideGrants([['DR3', symRounds.DR3], ['DR4', symRounds.DR4]]);
  assert.equal(symHChal.length, 2);

  // Real Run 73 replay + W4 WALL-16445 3(a): P7 & P9 listed cleanly without trailing thesis and do NOT cause CK CONCEDED
  const gl = buildGrantsLists(ts73Cp.rounds);
  assert.equal(gl.defenderGrants.length, 0, 'TS73 Defender grants stays clean (0 false own-thesis captures)');
  assert.equal(gl.challengerGrants.length, 4, `TS73 Challenger grants must capture exact 4 MEANS holds, got ${gl.challengerGrants.length}`);
  const p7Grant = gl.challengerGrants.find(g => g.sentence.includes("fruit of David's loins in the flesh"));
  const p9Grant = gl.challengerGrants.find(g => g.sentence.includes("His flesh is of David's seed"));
  assert.ok(p7Grant, 'W4 3(a): Run 73 DR3 P7 must be listed in Challenger grants');
  assert.ok(p9Grant, 'W4 3(a): Run 73 DR3 P9 must be listed in Challenger grants');
  assert.equal(p7Grant!.sentence, '"The Christ is fruit of David\'s loins in the flesh." I hold this.');
  assert.equal(p9Grant!.sentence, '"His flesh is of David\'s seed." I hold this.');
  for (const g of gl.challengerGrants) {
    assert.equal(g.round, 'DR3');
    assert.ok(/I hold (?:this|that)\.$/.test(g.sentence), `must end cleanly at hold phrase: ${g.sentence}`);
    assert.ok(!g.sentence.includes('daughter'), `must strip P7 trailing maternal thesis: ${g.sentence}`);
    assert.ok(!g.sentence.includes('received of a woman'), `must strip P9 trailing maternal thesis: ${g.sentence}`);
  }
  // W4 3(a) + WALL-19997 C: DR1 declared chain keystone (C5) holds "He is David's seed according to the flesh"; P7/P9 grants do NOT concede it
  const canon73 = extractCanonicalChecklist(ts73Cp.rounds);
  const ck = canon73.challenger_links.find(l => l.is_keystone);
  assert.ok(ck && ck.claim.includes("David's seed according to the flesh"), 'TS73 Challenger keystone already holds Davidic seed according to the flesh');
  const ckOutcome = deriveSeatOutcome({
    links: [
      { id: 'D1', side: 'DEFENDER', status: 'SUPPORTED', is_keystone: true, reason: 'Stands' },
      { id: 'C1', side: 'CHALLENGER', status: 'SUPPORTED', is_keystone: false, reason: 'Stands' },
      { id: 'CK', side: 'CHALLENGER', status: 'SUPPORTED', is_keystone: true, reason: 'P7/P9 grants agree with DR1 C5 seed statement; CK stands' },
    ],
    answer_checks: [],
    collisions: [],
  });
  assert.notEqual(ckOutcome.challenge_standing, 'COLLAPSED', 'W4 3(a): P7/P9 grants must NOT cause CK to collapse/be graded CONCEDED');
  const hDef = harvestSideGrants([['CR1', ts73Cp.rounds.CR1], ['CR2', ts73Cp.rounds.CR2], ['CR3', ts73Cp.rounds.CR3]]);
  const hChal = harvestSideGrants([['DR1', ts73Cp.rounds.DR1], ['DR2', ts73Cp.rounds.DR2], ['DR3', ts73Cp.rounds.DR3]]);
  assert.equal(hDef.length, 0);
  assert.equal(hChal.length, 4);
});

await test('T1e (W4 WALL-16456 F1 / W1 WALL-16458 1(e)): checkC4Grants verifies MEANS hold entries as two ordered pieces', () => {
  // 1. With [L4] between MEANS quote and hold phrase
  const cr3WithL4 = [
    'MEANS [DR2] P1: "Israel is reckoned by the father\'s house."',
    '[L1] Numbers 1:2 "after their families, by the house of their fathers"',
    '[L4] I hold this. Reckoning gives him the house.',
  ].join('\n');
  const gWithL4 = harvestSideGrants([['CR3', cr3WithL4]]);
  assert.equal(gWithL4.length, 1);
  const c4WithL4 = `## OPPONENT'S GRANTS\n- G1 [CR3] "${gWithL4[0].text}" -- SUPPORTS: Link 1`;
  const resWithL4 = checkC4Grants(c4WithL4, gWithL4, { CR3: cr3WithL4 });
  assert.equal(resWithL4.pass, true, `with [L4] must PASS, got: ${JSON.stringify(resWithL4)}`);

  // 2. Without [L4] (direct hold line)
  const cr3NoL4 = 'MEANS [DR2] P1: "A betrothed virgin is called wife."\nI hold this. It fits my premise.';
  const gNoL4 = harvestSideGrants([['CR3', cr3NoL4]]);
  assert.equal(gNoL4.length, 1);
  const c4NoL4 = `## OPPONENT'S GRANTS\n- G1 [CR3] "${gNoL4[0].text}" -- SUPPORTS: Link 1`;
  const resNoL4 = checkC4Grants(c4NoL4, gNoL4, { CR3: cr3NoL4 });
  assert.equal(resNoL4.pass, true, `without [L4] must PASS, got: ${JSON.stringify(resNoL4)}`);

  // 3. With an own clause before the hold phrase ("The house in 1:27 is Joseph's, and I hold that.")
  const cr3OwnClause = [
    'MEANS [DR2] P4: "The stated house of David beside Mary is her husband\'s."',
    '[L1] Luke 1:27 "of the house of David"',
    "[L4] The house in 1:27 is Joseph's, and I hold that. Extra sentence.",
  ].join('\n');
  const gOwnClause = harvestSideGrants([['CR3', cr3OwnClause]]);
  assert.equal(gOwnClause.length, 1);
  const c4OwnClause = `## OPPONENT'S GRANTS\n- G1 [CR3] "${gOwnClause[0].text}" -- SUPPORTS: Link 2`;
  const resOwnClause = checkC4Grants(c4OwnClause, gOwnClause, { CR3: cr3OwnClause });
  assert.equal(resOwnClause.pass, true, `with own clause before phrase must PASS, got: ${JSON.stringify(resOwnClause)}`);

  // 4. Full Run 73 [DR3] wording placed in [CR3], all 4 G lines copied verbatim into [C4] -> 4/4 PASS!
  const cr3FromTs73Dr3 = String(ts73Cp.rounds.DR3 || '').replace(/MEANS\s+\[CR3\]/g, 'MEANS [DR2]');
  const gTs73 = harvestSideGrants([['CR3', cr3FromTs73Dr3]]);
  assert.equal(gTs73.length, 4, 'Run 73 DR3 wording in CR3 yields 4 harvested grants');
  const c4Ts73 = [
    "## OPPONENT'S GRANTS",
    ...gTs73.map(h => `- G${h.g} [${h.round}] "${h.text}" -- SUPPORTS: Link 1`),
  ].join('\n');
  const resTs73 = checkC4Grants(c4Ts73, gTs73, { CR3: cr3FromTs73Dr3 });
  assert.equal(resTs73.pass, true, `TS73 4/4 copied G lines must PASS: ${JSON.stringify(resTs73)}`);
  assert.deepEqual(resTs73.ok, ['G1', 'G2', 'G3', 'G4']);

  // 5. Negative: wrong order (hold phrase BEFORE quoted line) or altered hold wording MUST FAIL
  const cr3Reversed = 'I hold this.\nMEANS [DR2] P1: "A betrothed virgin is called wife."';
  const resRev = checkC4Grants(c4NoL4, gNoL4, { CR3: cr3Reversed });
  assert.equal(resRev.pass, false, 'wrong order (hold before quoted line) MUST FAIL');
  const c4Altered = `## OPPONENT'S GRANTS\n- G1 [CR3] "\\"A betrothed virgin is called wife.\\" I hold this completely." -- SUPPORTS: Link 1`;
  const resAlt = checkC4Grants(c4Altered, gNoL4, { CR3: cr3NoL4 });
  assert.equal(resAlt.pass, false, 'altered hold wording MUST FAIL');
});

await test('T2 (W1 Bug 2): Parenthetical C1..C6 headings fall through to [L4] on TS73, symmetric Defender/Challenger, and 0 regressions across 19 stored runs', () => {
  // Symmetric Defender (CR3 fallback) and Challenger (DR3) parenthetical vs substantive header test
  const symCanon = extractCanonicalChecklist({
    CR1: '',
    CR3: [
      '## LINK 1: SUPPORTED (Joseph as named father)',
      '[L4] Joseph is explicitly named father in Luke 2:48 and John 6:42.',
      '## LINK 2: SUPPORTED -- David\'s seed proceeds out of his loins according to the flesh.',
      '[L4] Secondary detail line.',
    ].join('\n'),
    DR1: 'Conclusion: Christ had no human biological father.',
    DR3: [
      '## LINK 1: SUPPORTED (Mary as a daughter of David)',
      '[L4] Mary carries Davidic descent through maternal lineage.',
      '## LINK 2: SUPPORTED -- The angel declares the Holy Ghost as the direct source.',
      '[L4] Secondary detail line.',
    ].join('\n'),
  });
  assert.equal(symCanon.defender_links[0].claim, 'Joseph is explicitly named father in Luke 2:48 and John 6:42.');
  assert.equal(symCanon.defender_links[1].claim, "David's seed proceeds out of his loins according to the flesh.");
  assert.equal(symCanon.challenger_links[0].claim, 'Mary carries Davidic descent through maternal lineage.');
  assert.equal(symCanon.challenger_links[1].claim, 'The angel declares the Holy Ghost as the direct source.');

  if (ts73Cp) {
    // WALL-19974 C / 19997 C: With full TS73 rounds (DR1 declares a chain), Challenger links come symmetrically from DR1.
    const canonFull = extractCanonicalChecklist(ts73Cp.rounds);
    assert.ok(canonFull.challenger_links.length >= 5, 'TS73 DR1 declared chain must extract Challenger links');
    assert.equal(canonFull.challenger_links[canonFull.challenger_links.length - 1].is_keystone, true);
    // When DR1 declares no chain, DR3 parenthetical C1..C6 headings still fall through cleanly to substantive [L4] claims.
    const canonDr3Fallback = extractCanonicalChecklist({
      ...ts73Cp.rounds,
      DR1: 'Conclusion: Christ had no human biological father.',
    });
    const cLinks = canonDr3Fallback.challenger_links.filter(l => /^C\d+$/.test(l.id));
    assert.equal(cLinks.length, 6, 'TS73 DR3 fallback must extract C1..C6');
    for (const l of cLinks) {
      assert.ok(!/^\([^()\n]{2,}\)\.?$/.test(l.claim), `${l.id} must NOT be bare parenthetical label: ${l.claim}`);
      assert.ok(l.claim.length >= 60, `${l.id} must resolve to substantive [L4] claim, got: ${l.claim}`);
    }
    assert.ok(cLinks[0].claim.includes("His flesh is of David's seed"), 'C1 resolves to DR3 Link 1 [L4]');
    assert.ok(cLinks[5].claim.includes('mark a belief that differs'), 'C6 resolves to DR3 Link 6 [L4]');
  }

  if (fs.existsSync(HF13_FIXTURES_PATH)) {
    const fix = JSON.parse(fs.readFileSync(HF13_FIXTURES_PATH, 'utf8')) as Record<string, { rounds?: Record<string, string> }>;
    const runs = Object.values(fix);
    assert.ok(runs.length >= 19, `expected >=19 fixture runs, got ${runs.length}`);
    let totalChalLinks = 0;
    for (const r of runs) {
      if (!r?.rounds) continue;
      const cl = extractCanonicalChecklist(r.rounds);
      totalChalLinks += cl.challenger_links.length;
      for (const l of cl.challenger_links) {
        assert.ok(l.claim.trim().length > 0, `empty claim on ${l.id}`);
        assert.ok(!/^\([^()\n]{2,}\)\.?$/.test(l.claim), `bare parenthetical claim on ${l.id}: ${l.claim}`);
      }
    }
    assert.ok(totalChalLinks >= 100, `checked ${totalChalLinks} stored Challenger links`);
  }
});

await test('T3 (W1 Bug 4): extractSynthesisGiveGroundClaims resolves TS73 grant headings while preserving S-E false-claim detection', () => {
  if (ts73Cp) {
    const synClaims = extractSynthesisGiveGroundClaims(ts73Cp.synthesis, ts73Cp.rounds);
    // Draft 11 Slice (d) W4/W1 agreed E-SYN fix (`WALL-16913`/`16914`): emit one Y<n>.1 item per listed bullet
    // under grants/narrowings/withdrawals headings instead of bundling all bullets into one heading item.
    assert.ok(synClaims.length >= 6, `TS73 synthesis must extract per-bullet grant/narrowing items (>= 6), got ${synClaims.length}`);
    for (const item of synClaims) {
      assert.notEqual(
        item.own_give_ground,
        '(none found)',
        `${item.id} (${item.side}) must resolve actual round grants, not (none found)`,
      );
    }
    const chalItems = synClaims.filter(x => x.side === 'CHALLENGER');
    assert.ok(chalItems.length >= 5, `expected >= 5 Challenger items, got ${chalItems.length}`);
    assert.ok(
      chalItems.some(x => x.own_give_ground.includes('I hold this.') || x.own_give_ground.includes('[DR1]')),
      'Challenger synthesis items must surface real DR1..DR3 quotes/holds',
    );
  }

  // Negative check: fabricated prose concession still returns '(none found)' so S-E still fires!
  const fakeSyn = 'The Defender conceded Link 3 in CR3 and withdrew the Davidic oath.';
  const cleanRounds = {
    CR1: 'LINK 1: Davidic seed is stated in Romans 1:3.',
    CR2: 'The oath stands unbroken.',
    CR3: 'LINK 3: SUPPORTED -- Romans 1:3 stands.',
    CR4: 'No link is surrendered.',
    DR1: 'Challenger constructive line about maternal line.',
    DR2: 'Challenger rebuttal line.',
    DR3: 'MEANS [CR3] P1: "The oath stands unbroken."\n[L4] I hold this.',
    DR4: 'Challenger close.',
  };
  const fakeClaims = extractSynthesisGiveGroundClaims(fakeSyn, cleanRounds);
  assert.equal(fakeClaims.length, 1);
  assert.equal(fakeClaims[0].own_give_ground, '(none found)', 'fabricated prose concession must stay (none found)');

  // W1 symmetric own-form vs opponent-form test for synthesis grant headings (BOTH sides)
  const symSyn = [
    '**Defender grants concerning the wife title**',
    '- [CR2] "An espoused woman is truly called wife before going in."',
    '',
    '**Challenger grants concerning the Davidic oath**',
    '- [DR3] "I hold this."',
    '',
    '**Defender grants concerning maternal line**',
    '- [DR1] "Challenger constructive line about maternal line."',
    '',
    '**Challenger grants concerning Link 3**',
    '- [CR3] "LINK 3: SUPPORTED -- Romans 1:3 stands."',
  ].join('\n');
  const symSynRounds = {
    ...cleanRounds,
    CR2: 'An espoused woman is truly called wife before going in.',
    DR3: 'MEANS [CR3] P1: "The oath stands unbroken."\n[L4] I hold this.',
  };
  const symSynClaims = extractSynthesisGiveGroundClaims(symSyn, symSynRounds);
  assert.equal(symSynClaims.length, 4);
  assert.ok(symSynClaims[0].own_give_ground.includes('[CR2]'), 'Defender own-form heading resolves CR2 bullet');
  assert.ok(symSynClaims[1].own_give_ground.includes('[DR3]'), 'Challenger own-form heading resolves DR3 MEANS hold');
  assert.equal(
    symSynClaims[2].own_give_ground,
    '(none found)',
    'Defender heading quoting Challenger DR1 text must NOT leak DR1 into Defender own_give_ground',
  );
  assert.ok(
    !symSynClaims[3].own_give_ground.includes('[CR3]'),
    'Challenger heading quoting Defender CR3 text must NOT leak CR3 into Challenger own_give_ground',
  );
});

await test('T4 (W1 Bug 5 / BUG-TS73-1): runAssumeCheckBuild preserves -- [L2] on presses and attaches G2597 from l2_sheets', () => {
  if (ts73Cp) {
    const out = runAssumeCheckBuild({
      init_seats: { run_token: ts73Cp.run_token },
      resolve_seats: { enforcer: { api_model: 'ember-1.1', max_tokens: 16000 } },
      rounds: {
        gr1: ts73Cp.rounds.DR1,
        gr2: ts73Cp.rounds.DR2,
        dr3: ts73Cp.rounds.DR3,
        cr1: ts73Cp.rounds.CR1,
        cr2: ts73Cp.rounds.CR2,
        cr3: ts73Cp.rounds.CR3,
      },
      l2_sheets: ts73Cp.l2_sheets,
    })[0];
    assert.equal(out.acx_skip, false);
    if (!out.acx_skip) {
      const pLuke = out.presses.find(p => p.ref.includes('Luke 3:22'));
      assert.ok(pLuke, 'TS73 Defender P3 Luke 3:22 press found');
      assert.ok(pLuke!.l2?.includes('G2597'), `Luke 3:22 press must preserve G2597 in p.l2, got: ${pLuke!.l2}`);
      const userPrompt = out.body.messages[1].content;
      assert.ok(
        userPrompt.includes('Luke 3:22') && userPrompt.includes('-- [L2] katabaino (G2597, "to come down")'),
        'PRESS line must carry -- [L2] katabaino (G2597, "to come down")',
      );
      assert.ok(
        userPrompt.includes('######## [L2] LEXICAL ENTRIES FROM THE RECORD'),
        'user payload must attach matched [L2] lexical entries section',
      );
      assert.ok(
        userPrompt.includes('G2597 katabaínō:'),
        'matched [L2] lexical entries must contain full G2597 katabaínō gloss from cp.l2_sheets',
      );
      // Symmetric Challenger press check (from CR3 PRESSED WITH)
      const pHeb = out.presses.find(p => p.side === 'CHALLENGER' && p.ref.includes('Hebrews 7:14'));
      assert.ok(pHeb && pHeb.l2?.includes('G4271'), `Challenger Hebrews 7:14 press must preserve G4271, got: ${pHeb?.l2}`);
      assert.ok(userPrompt.includes('G4271'), 'Challenger G4271 lexical entry preserved in ASSUME_CHECK payload');
    }
  }
});

await test('T5 (W1 Bug 6 + W4 3(b) + WALL-16458 Item 5 + HF15 WALL-16495/16499): cecRev skips ONLY pure verse-words-alone pairs AFTER [L4] attachment and keeps trailing meaning sentences on same line or next line', () => {
  const cands = harvestCloseEnforcerCandidates(ts73Cp.rounds);
  // Note (Wave BJ Hotfix 15 `WALL-16495`/`WALL-16499`): Hotfix 14 dropped 11 TS73 4-layer blocks
  // because `[L4]` was not yet attached (`HF14 L4` limit). Hotfix 15 attaches each block's `[L4]`
  // BEFORE the pure-verse drop filter, so TS73's 4-layer blocks now stay WITH their `[L4]` readings,
  // while pure verse-words-alone pairs (without `[L4]`) still drop 100% cleanly.
  const cecRevCands = cands.filter(c => c.by.includes('cecRev'));
  assert.ok(cecRevCands.length >= 1, 'TS73 cecRev retains non-pure-verse reading pairs');
  assert.ok(cecRevCands.some(c => c.n === 'Romans 1:3'), 'TS73 cecRev retains Romans 1:3');
  assert.equal(
    cecRevCands.filter(c => c.side === 'DEFENDER').length,
    0,
    'TS73 Defender verse-only closing blocks (F3) must all drop cleanly',
  );
  const pureVerseCheckRe =
    /^(?:[1-3]\s?)?[A-Z][a-z]+(?:\s+of\s+[A-Z][a-z]+)?\.?\s+\d{1,3}:\d{1,3}(?:\s*[-\u2013]\s*\d{1,3})?\s*(?:margin\s*)?[,:]?\s*(?:(?:--|\u2014|\u2013)\s*)?["\u201c]([^"\u201d]+)["\u201d]\s*\.?\s*$/;
  for (const c of cecRevCands) {
    const cClean = c.closing_q.replace(/[*_`]+/g, '').replace(/^[-*\u2022>\s]*(?:\[L[1-4]\]\s*)?/i, '').trim();
    assert.ok(
      !pureVerseCheckRe.test(cClean),
      `TS73 retained cecRev pair ${c.id} (${c.side} ${c.n}) must NOT have a verse-words-only close: ${c.closing_q}`,
    );
  }
  const pureVerseOnlyRounds = {
    CR1: '',
    CR2: '',
    CR3: '[L1] Matthew 1:25: "And knew her not till she had brought forth her firstborn son: and he called his name JESUS."',
    CR4: '[L1] Matthew 1:25: "And knew her not till she had brought forth her firstborn son: and he called his name JESUS."',
    DR1: '',
    DR2: '',
    DR3: '[L1] Romans 1:3: "Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;"',
    DR4: '[L1] Romans 1:3: "Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;"',
  };
  assert.equal(
    harvestCloseEnforcerCandidates(pureVerseOnlyRounds).filter(c => c.by.includes('cecRev')).length,
    0,
    'pure verse-words-alone pairs without [L4] must drop cleanly on both sides',
  );

  const enfLogs = JSON.parse(fs.readFileSync(TS73_ENF_PATH, 'utf8')) as Array<{ rule?: string }>;
  const priorCloseChecks = enfLogs.filter(e => e.rule === 'E-CLOSECON').length;
  assert.equal(priorCloseChecks, 26, 'Run 73 previously emitted 26 E-CLOSECON rows (13 x 2 seats)');

  // W1 WALL-16458 Item 5 exact unit test (both sides): meaning in 2nd sentence on same line AND next line in block MUST STAY!
  const w1SecondSentenceRounds = {
    CR1: 'Matthew 1:20 "for that which is conceived in her is of the Holy Ghost." This names the Holy Ghost as the begetter.',
    CR2: '',
    CR3: 'Matthew 1:20 "for that which is conceived in her is of the Holy Ghost." This names the Holy Ghost as the begetter.',
    CR4: 'Matthew 1:20 "for that which is conceived in her is of the Holy Ghost." This does not name a begetter.',
    DR1: '1 Corinthians 7:5 "Defraud ye not one the other, except [it be] with consent for a time."\nIt is the same verb said of husband and wife.',
    DR2: '',
    DR3: '1 Corinthians 7:5 "Defraud ye not one the other, except [it be] with consent for a time." It is the same verb said of husband and wife.',
    DR4: '1 Corinthians 7:5 "Defraud ye not one the other, except [it be] with consent for a time." This does not name marital union.',
  };
  const keptSecondSent = harvestCloseEnforcerCandidates(w1SecondSentenceRounds).filter(c => c.by.includes('cecRev'));
  assert.ok(
    keptSecondSent.some(c => c.side === 'DEFENDER' && c.n === 'Matthew 1:20' && c.earlier_q.includes('names the Holy Ghost')),
    'W1 Item 5: Defender same-line 2nd sentence meaning MUST STAY and stay intact in earlier_q',
  );
  assert.ok(
    keptSecondSent.some(c => c.side === 'CHALLENGER' && c.n === '1 Corinthians 7:5' && c.earlier_q.includes('same verb said of husband and wife')),
    'W1 Item 5 / Run 67 pattern: Challenger same-line 2nd sentence meaning MUST STAY',
  );

  // Next-line untagged prose inside same block MUST STAY too
  const nextLineProseRounds = {
    CR1: '',
    CR2: '',
    CR3: '[L1] Matthew 1:20 "for that which is conceived in her is of the Holy Ghost."\nThis names the Holy Ghost as the begetter.',
    CR4: '[L1] Matthew 1:20 "for that which is conceived in her is of the Holy Ghost."\nThis does not name a begetter.',
    DR1: '',
    DR2: '',
    DR3: '[L1] Romans 1:3 "made of the seed of David according to the flesh;"\nThis reaches Christ through Mary.',
    DR4: '[L1] Romans 1:3 "made of the seed of David according to the flesh;"\nThis does not run through Mary.',
  };
  const keptNextLine = harvestCloseEnforcerCandidates(nextLineProseRounds).filter(c => c.by.includes('cecRev'));
  assert.equal(keptNextLine.length, 2, 'next-line untagged prose in same block MUST STAY on both Defender and Challenger');

  // W4 WALL-16466 F4 required long-line test (>600 chars) on BOTH sides:
  // nine Luke verses followed on the same long line by Matthew 1:20 + "This names the Holy Ghost as the begetter.",
  // against a close reading "This does not name a begetter." -> pair STAYS AND snippet holds BOTH Matthew 1:20 AND the reading!
  const nineLukeVerses = [
    'Luke 1:26 "And in the sixth month the angel Gabriel was sent from God unto a city of Galilee, named Nazareth."',
    'Luke 1:27 "To a virgin espoused to a man whose name was Joseph, of the house of David; and the virgin\'s name was Mary."',
    'Luke 1:28 "And the angel came in unto her, and said, Hail, thou that art highly favoured, the Lord is with thee."',
    'Luke 1:29 "And when she saw him, she was troubled at his saying, and cast in her mind what manner of salutation this should be."',
    'Luke 1:30 "And the angel said unto her, Fear not, Mary: for thou hast found favour with God."',
    'Luke 1:31 "And, behold, thou shalt conceive in thy womb, and bring forth a son, and shalt call his name JESUS."',
    'Luke 1:32 "He shall be great, and shall be called the Son of the Highest: and the Lord God shall give unto him the throne of his father David."',
    'Luke 1:33 "And he shall reign over the house of Jacob for ever; and of his kingdom there shall be no end."',
    'Luke 1:34 "Then said Mary unto the angel, How shall this be, seeing I know not a man?"',
  ].join(' ');
  const longEarlierLine =
    `${nineLukeVerses} Matthew 1:20 "for that which is conceived in her is of the Holy Ghost." This names the Holy Ghost as the begetter.`;
  assert.ok(longEarlierLine.length > 900, `long line must exceed 600 chars (got ${longEarlierLine.length})`);
  const f4LongLineRounds = {
    CR1: '',
    CR2: '',
    CR3: longEarlierLine,
    CR4: 'Matthew 1:20 "for that which is conceived in her is of the Holy Ghost." This does not name a begetter.',
    DR1: '',
    DR2: '',
    DR3: longEarlierLine,
    DR4: 'Matthew 1:20 "for that which is conceived in her is of the Holy Ghost." This does not name a begetter.',
  };
  const f4Cands = harvestCloseEnforcerCandidates(f4LongLineRounds).filter(
    c => c.by.includes('cecRev') && c.n === 'Matthew 1:20',
  );
  assert.equal(f4Cands.length, 2, `W4 F4 long-line test must keep Matthew 1:20 on BOTH sides, got ${f4Cands.length}`);
  for (const c of f4Cands) {
    assert.ok(c.earlier_q.includes('Matthew 1:20'), `${c.side} F4 earlier_q must hold Matthew 1:20: ${c.earlier_q}`);
    assert.ok(
      c.earlier_q.includes('This names the Holy Ghost as the begetter.'),
      `${c.side} F4 earlier_q must hold the reading: ${c.earlier_q}`,
    );
    assert.ok(
      c.closing_q.includes('Matthew 1:20') && c.closing_q.includes('This does not name a begetter.'),
      `${c.side} F4 closing_q must hold Matthew 1:20 and close reading: ${c.closing_q}`,
    );
  }

  // F4(a) uncut verse-words-alone check BEFORE 600-char slice:
  // A long (>600 char) line whose trailing prose sits AFTER char 600 must NOT be dropped as pure verse words alone;
  // and a long (>600 char) close line with Matthew 1:20 late in the line (after >700 chars of close prose) must ALSO keep Matthew 1:20 in closing_q.
  const longCloseLeadIn =
    'In closing review of the record, we summarize the sequence of arguments across the whole opening and rebuttal chain. '.repeat(7);
  assert.ok(longCloseLeadIn.length > 700, 'close lead-in must exceed 600 chars');
  const longCloseLine =
    `${longCloseLeadIn}Matthew 1:20 "for that which is conceived in her is of the Holy Ghost." This does not name a begetter.`;
  const f4BothLongRounds = {
    CR1: '',
    CR2: '',
    CR3: longEarlierLine,
    CR4: longCloseLine,
    DR1: '',
    DR2: '',
    DR3: longEarlierLine,
    DR4: longCloseLine,
  };
  const f4BothLongCands = harvestCloseEnforcerCandidates(f4BothLongRounds).filter(
    c => c.by.includes('cecRev') && c.n === 'Matthew 1:20',
  );
  assert.equal(f4BothLongCands.length, 2, `F4 both-long lines must keep Matthew 1:20 on BOTH sides, got ${f4BothLongCands.length}`);
  for (const c of f4BothLongCands) {
    assert.ok(
      c.earlier_q.includes('Matthew 1:20') && c.earlier_q.includes('This names the Holy Ghost as the begetter.'),
      `${c.side} F4 both-long earlier_q must hold Matthew 1:20 and reading`,
    );
    assert.ok(
      c.closing_q.includes('Matthew 1:20') && c.closing_q.includes('This does not name a begetter.'),
      `${c.side} F4 both-long closing_q must hold Matthew 1:20 and reading`,
    );
  }
  const longPureQuoteWords =
    'And in the sixth month the angel Gabriel was sent from God unto a city of Galilee, named Nazareth, to a virgin espoused to a man whose name was Joseph, of the house of David; and the virgin\'s name was Mary. And the angel came in unto her, and said, Hail, thou that art highly favoured, the Lord is with thee: blessed art thou among women. And when she saw him, she was troubled at his saying, and cast in her mind what manner of salutation this should be. And the angel said unto her, Fear not, Mary: for thou hast found favour with God. And, behold, thou shalt conceive in thy womb, and bring forth a son, and shalt call his name JESUS.';
  assert.ok(longPureQuoteWords.length > 600, 'fixture quote must exceed 600 chars');
  const f4UncutPureVsProse = {
    CR1: '',
    CR2: '',
    CR3: `Luke 1:26 "${longPureQuoteWords}" This proves physical lineage through Mary.`,
    CR4: `Luke 1:26 "${longPureQuoteWords}" This does not prove physical lineage through Mary.`,
    DR1: '',
    DR2: '',
    DR3: `Luke 1:26 "${longPureQuoteWords}"`,
    DR4: `Luke 1:26 "${longPureQuoteWords}"`,
  };
  const f4UncutCands = harvestCloseEnforcerCandidates(f4UncutPureVsProse).filter(
    c => c.by.includes('cecRev') && c.n === 'Luke 1:26',
  );
  assert.equal(
    f4UncutCands.filter(c => c.side === 'DEFENDER').length,
    1,
    'F4(a) Defender (CR): >600-char line with trailing prose AFTER char 600 must NOT be dropped as verse words alone',
  );
  assert.equal(
    f4UncutCands.filter(c => c.side === 'CHALLENGER').length,
    0,
    'F4(a) Challenger (DR): >600-char identical pure verse quote alone on BOTH sides must be dropped using uncut fullText',
  );
  const f4UncutFlipped = harvestCloseEnforcerCandidates({
    CR1: '',
    CR2: '',
    CR3: `Luke 1:26 "${longPureQuoteWords}"`,
    CR4: `Luke 1:26 "${longPureQuoteWords}"`,
    DR1: '',
    DR2: '',
    DR3: `Luke 1:26 "${longPureQuoteWords}" This proves physical lineage through Mary.`,
    DR4: `Luke 1:26 "${longPureQuoteWords}" This does not prove physical lineage through Mary.`,
  }).filter(c => c.by.includes('cecRev') && c.n === 'Luke 1:26');
  assert.equal(
    f4UncutFlipped.filter(c => c.side === 'CHALLENGER').length,
    1,
    'F4(a) Challenger (DR) symmetric: >600-char line with trailing prose AFTER char 600 must NOT be dropped',
  );
  assert.equal(
    f4UncutFlipped.filter(c => c.side === 'DEFENDER').length,
    0,
    'F4(a) Defender (CR) symmetric: >600-char identical pure verse quote alone on BOTH sides must be dropped',
  );

  // WALL-16458 stored-pair patterns (1 Corinthians 7:5, 2 Samuel 7:12, Romans 1:3, Matthew 1:2 with trailing meaning) stay kept with target verse present
  const wall16458Patterns = {
    CR1: '',
    CR2: '',
    CR3: 'Matthew 1:2 "Abraham begat Isaac; and Isaac begat Jacob." The active verb marks biological paternity across the chain.\n\n1 Corinthians 7:5 "Defraud ye not one the other, except it be with consent for a time" Marriage implies normal conjugal union.',
    CR4: 'Matthew 1:2 "Abraham begat Isaac; and Isaac begat Jacob." Legal reckoning can stand behind begat.\n\n1 Corinthians 7:5 "Defraud ye not one the other, except it be with consent for a time" Mutual abstinence is permitted.',
    DR1: '2 Samuel 7:12 "which shall proceed out of thy bowels" This promises seed through David\'s line including daughters.',
    DR2: '',
    DR3: 'Romans 1:3 "made of the seed of David according to the flesh;" This comes through Mary alone.',
    DR4: '2 Samuel 7:12 "which shall proceed out of thy bowels" Only a male line satisfies the bowels promise.\n\nRomans 1:3 "made of the seed of David according to the flesh;" Both parents supply flesh.',
  };
  const kept16458 = harvestCloseEnforcerCandidates(wall16458Patterns).filter(c => c.by.includes('cecRev'));
  assert.ok(
    kept16458.some(c => c.side === 'DEFENDER' && c.n === 'Matthew 1:2' && c.earlier_q.includes('Matthew 1:2')),
    'WALL-16458 Matthew 1:2 pattern kept with target verse',
  );
  assert.ok(
    kept16458.some(c => c.side === 'DEFENDER' && c.n === '1 Corinthians 7:5' && c.earlier_q.includes('1 Corinthians 7:5')),
    'WALL-16458 1 Corinthians 7:5 pattern kept with target verse',
  );
  assert.ok(
    kept16458.some(c => c.side === 'CHALLENGER' && c.n === '2 Samuel 7:12' && c.earlier_q.includes('2 Samuel 7:12')),
    'WALL-16458 2 Samuel 7:12 pattern kept with target verse',
  );
  assert.ok(
    kept16458.some(c => c.side === 'CHALLENGER' && c.n === 'Romans 1:3' && c.earlier_q.includes('Romans 1:3')),
    'WALL-16458 Romans 1:3 pattern kept with target verse',
  );

  // HF15 Rev 2 (W4 WALL-16540 F3 superseding W4 3(b) both-sides-only check):
  // Drop when the closing turn is pure verse words alone (cPure -> break), and skip pure-verse earlier turns (ePure -> continue)
  // so a real earlier prose turn (DR1) still pairs with closing prose (DR4), while a pure-verse close (CR4) is dropped.
  const proseEarlierPureClose = {
    CR1: 'Romans 1:3 "made of the seed of David according to the flesh" means Joseph begat Jesus.',
    CR2: 'Defender rebuttal.',
    CR3: 'Romans 1:3 "made of the seed of David according to the flesh" means Joseph begat Jesus.',
    CR4: '- Romans 1:3 "made of the seed of David according to the flesh"',
    DR1: 'Luke 1:35 "shall come upon thee" establishes divine origination.',
    DR2: 'Challenger rebuttal.',
    DR3: '[L1] Luke 1:35 "The Holy Ghost shall come upon thee"',
    DR4: 'Luke 1:35 "The Holy Ghost shall come upon thee" shows no human father was involved.',
  };
  const keptProse = harvestCloseEnforcerCandidates(proseEarlierPureClose).filter(c => c.by.includes('cecRev'));
  assert.ok(
    !keptProse.some(c => c.side === 'DEFENDER' && c.n === 'Romans 1:3'),
    'WALL-16540 F3: Defender pair with pure verse quote alone in CR4 MUST BE DROPPED',
  );
  assert.ok(
    keptProse.some(c => c.side === 'CHALLENGER' && c.n === 'Luke 1:35' && c.earlier_q.includes('divine origination')),
    'WALL-16540 F3: Challenger skips pure-quote DR3 and pairs prose DR1 with prose DR4',
  );

  // Symmetric pure-verse-words-alone pair on BOTH sides MUST BE DROPPED
  const pureBothSides = {
    CR1: '[L1] Romans 1:3 "Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;"',
    CR2: '',
    CR3: '[L1] Romans 1:3 "Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;"',
    CR4: '- Romans 1:3 "made of the seed of David according to the flesh;"',
    DR1: '[L1] Luke 1:35 "The Holy Ghost shall come upon thee, and the power of the Highest shall overshadow thee"',
    DR2: '',
    DR3: '[L1] Luke 1:35 "The Holy Ghost shall come upon thee, and the power of the Highest shall overshadow thee"',
    DR4: '[L3] Luke 1:35 "The Holy Ghost shall come upon thee"',
  };
  const droppedPure = harvestCloseEnforcerCandidates(pureBothSides).filter(c => c.by.includes('cecRev'));
  assert.equal(droppedPure.length, 0, 'pure verse-words-alone pairs on both Defender and Challenger MUST be dropped');

  // Genuine close contradiction with prose on BOTH sides MUST STAY!
  const genuineContradictionRounds = {
    CR1: 'Romans 1:3 "made of the seed of David according to the flesh" requires Joseph to be the biological father.',
    CR2: 'Romans 1:3 requires biological paternity through Joseph.',
    CR3: 'LINK 1: SUPPORTED\n[L1] Romans 1:3 "made of the seed of David according to the flesh" establishes that Joseph begat Jesus.',
    CR4: 'Romans 1:3 "made of the seed of David according to the flesh" does not require Joseph to be the biological father at all.',
    DR1: 'Challenger constructive.',
    DR2: 'Challenger rebuttal.',
    DR3: 'Challenger link round.',
    DR4: 'Challenger close.',
  };
  const kept = harvestCloseEnforcerCandidates(genuineContradictionRounds).filter(c => c.by.includes('cecRev'));
  assert.equal(kept.length, 1, 'genuine close-vs-earlier contradiction on Romans 1:3 MUST be kept');
  assert.equal(kept[0].n, 'Romans 1:3');
});

await test('T6 (BUG-TS73-3): Ruling 176 display wording aligned (0 vs 0 symmetric standings) without breaking dual alarm semantics', () => {
  const ledger: VerdictLedger = {
    links: [
      { id: 'D1', side: 'DEFENDER', status: 'SUPPORTED', is_keystone: true, reason: 'Stands' },
      { id: 'C1', side: 'CHALLENGER', status: 'SUPPORTED', is_keystone: false, reason: 'Stands' },
    ],
    answer_checks: [],
    collisions: [
      { id: 'P1', def_link: null, chal_link: 'C1', verse: 'Romans 1:3', grade: 'UNDERDETERMINED' },
    ],
  };
  const derived = deriveSeatOutcome(ledger);
  assert.equal(derived.defense_standing, 'SELF-SUPPORTED');
  assert.equal(derived.challenge_standing, 'UNBROKEN');
  assert.equal(derived.dual_self_supported_alarm, true);
  assert.equal(derived.result_word, 'DEFENDER WINS');

  const md = renderLedgerMarkdown('sol', ledger, derived);
  assert.ok(md.includes('CHALLENGE STANDING: UNBROKEN, 1/1 LINKS SUSTAINED: no link broken, but a judge left at least one challenge undecided. -- 0 FAILED; 1 LINK OPEN: C1;'));
  assert.ok(md.includes('ALARM: RULING 176 -- 0 vs 0 (DEFENSE SELF-SUPPORTED / CHALLENGE UNBROKEN)'));
  assert.ok(!md.includes('BOTH SIDES SELF-SUPPORTED'), 'ledger markdown must never print contradictory BOTH SIDES SELF-SUPPORTED beside UNBROKEN');

  const seatObj: JudgeSeatOutcome = {
    seat: 'sol',
    pool_seat: 'sol',
    fam: 'openai',
    api_model: 'gpt-6.2-sol',
    role: 'panel',
    raw_text: md,
    verdict_tag: derived.verdict_tag,
    framework_verdict: derived.verdict_tag,
    defense_standing: derived.defense_standing,
    challenge_standing: derived.challenge_standing,
    conceded_links: 0,
    challenger_conceded_links: 0,
    engine_result_word: derived.result_word,
    finish_reason: 'stop',
    drv_items: [],
    drv_uncured: 0,
    cure_skipped_trial_only: false,
    cure_llm_called: false,
    fum_called: false,
    removed: false,
    removed_reason: null,
    audit_marks: [],
    verdict_raw_before_cure: md,
    conversation_messages: [],
  };
  const seat2 = { ...seatObj, seat: 'chatgpt', pool_seat: 'chatgpt' };
  const scored = runScorePanel({ judgments: [seatObj, seat2] });
  assert.ok(
    scored.consistency_flags.every(f => !f.issue.includes('BOTH SIDES SELF-SUPPORTED')),
    'score_panel consistency_flags must not print BOTH SIDES SELF-SUPPORTED',
  );
  assert.ok(
    scored.consistency_flags.some(f => f.seat === 'panel' && f.issue.includes('PANEL 0 vs 0 (0 FAILED vs 0 FAILED)')),
    'score_panel keeps panel RULING-176 alarm with aligned wording',
  );

  const mockCp = {
    run_token: 'ODV1-hf14-test',
    request: {
      topic: 'Did Christ have a biological father?',
      defender: { engine: 'sonnet', profile: 'oracle', api_model: 'claude-sonnet-5-6' },
      challenger: { engine: 'sonnet', profile: 'plain', api_model: 'claude-sonnet-5-6' },
    },
    rounds: { CR1: 'd1', DR1: 'c1', CR2: 'd2', DR2: 'c2', CR3: 'd3', DR3: 'c3', CR4: 'd4', DR4: 'c4' },
    panel_judgments: [seatObj, seat2],
    alt1_judgments: [],
    alt2_judgments: [],
    alt3_judgments: [],
    enforcer_log: [],
    score_result: scored,
    grounding_summary: { citations_found: 0, l2_words_checked: 0 },
  } as unknown as DebateCheckpoint;
  const transcript = formatDebateMarkdown(mockCp);
  assert.ok(!transcript.includes('BOTH SIDES SELF-SUPPORTED'), 'transcript must not print BOTH SIDES SELF-SUPPORTED beside UNPROVEN');
  assert.ok(transcript.includes('> **[ALARM -- RULING 176] 0 vs 0 (0 FAILED vs 0 FAILED):**'));
  assert.ok(transcript.includes('| Standing Alarm | ACTIVE (Ruling 176: 0 vs 0 -- 0 FAILED vs 0 FAILED --'));
});

await test('T7 (W1 Bug 3 + W4 WALL-16445 3(c) code guard): filterUnbackedMidDebateReassertions honors all 5 prior triggers (GRANT, DROPPED/limb drop, WITHDRAWAL, NARROWING, CONCESSION) vs empty prior, symmetrically', () => {
  const sampleR3: MidDebateGrantEntry[] = [
    { side: 'DEFENDER', round: 'CR3', kind: 'GRANT', quote: 'A valid grant.' },
    { side: 'DEFENDER', round: 'CR3', kind: 'REASSERTION', quote: 'So Joseph knew Mary his wife within the espousal.' },
    { side: 'CHALLENGER', round: 'DR3', kind: 'REASSERTION', quote: "So David's flesh reaches him through her." },
  ];

  // W4 WALL-16456 F3: missing/null/undefined R2 ledger (no R2 ledger to compare against) -> KEEP all REASSERTIONs!
  const keptOnNull = filterUnbackedMidDebateReassertions(sampleR3, null);
  assert.equal(keptOnNull.length, 3, 'W4 F3: null R2 ledger must keep all REASSERTION entries intact');
  const keptOnUndef = filterUnbackedMidDebateReassertions(sampleR3, undefined);
  assert.equal(keptOnUndef.length, 3, 'W4 F3: undefined R2 ledger must keep all REASSERTION entries intact');

  // Negative: empty [] R2 ledger (ran with zero prior grants/withdrawals/drops) -> drop ALL reassertions for BOTH sides
  const filteredEmpty = filterUnbackedMidDebateReassertions(sampleR3, []);
  assert.equal(filteredEmpty.length, 1);
  assert.equal(filteredEmpty[0].kind, 'GRANT');

  // Positive: all 4 standard prior kinds (GRANT, WITHDRAWAL, NARROWING, CONCESSION) back ONLY that side (symmetric!)
  for (const kind of ['GRANT', 'WITHDRAWAL', 'NARROWING', 'CONCESSION'] as const) {
    const defOnly = filterUnbackedMidDebateReassertions(sampleR3, [
      { side: 'DEFENDER', round: 'CR2', kind, quote: `Defender ${kind} entry.` },
    ]);
    assert.ok(
      defOnly.some(e => e.side === 'DEFENDER' && e.kind === 'REASSERTION'),
      `DEFENDER prior ${kind} must preserve DEFENDER REASSERTION`,
    );
    assert.ok(
      !defOnly.some(e => e.side === 'CHALLENGER' && e.kind === 'REASSERTION'),
      `DEFENDER prior ${kind} must NOT back CHALLENGER REASSERTION`,
    );

    const chalOnly = filterUnbackedMidDebateReassertions(sampleR3, [
      { side: 'CHALLENGER', round: 'DR2', kind, quote: `Challenger ${kind} entry.` },
    ]);
    assert.ok(
      chalOnly.some(e => e.side === 'CHALLENGER' && e.kind === 'REASSERTION'),
      `CHALLENGER prior ${kind} must preserve CHALLENGER REASSERTION`,
    );
    assert.ok(
      !chalOnly.some(e => e.side === 'DEFENDER' && e.kind === 'REASSERTION'),
      `CHALLENGER prior ${kind} must NOT back DEFENDER REASSERTION`,
    );
  }

  // Positive trigger #5 (W4 3(c)): prior dropped limb (via R1/R2 round `Limb dropped:` OR `DROPPED`/drop wording)
  const defDroppedLimb = filterUnbackedMidDebateReassertions(sampleR3, [], {
    CR2: 'Limb dropped: I drop the secondary chronological limb.',
    DR2: 'No drops here.',
  });
  assert.ok(defDroppedLimb.some(e => e.side === 'DEFENDER' && e.kind === 'REASSERTION'), 'CR2 Limb dropped backs DEFENDER REASSERTION');
  assert.ok(!defDroppedLimb.some(e => e.side === 'CHALLENGER' && e.kind === 'REASSERTION'), 'CR2 Limb dropped does NOT back CHALLENGER');

  const chalDroppedLimb = filterUnbackedMidDebateReassertions(sampleR3, [], {
    CR2: 'No drops here.',
    DR2: 'Limb dropped: I drop the census limb.',
  });
  assert.ok(chalDroppedLimb.some(e => e.side === 'CHALLENGER' && e.kind === 'REASSERTION'), 'DR2 Limb dropped backs CHALLENGER REASSERTION');
  assert.ok(!chalDroppedLimb.some(e => e.side === 'DEFENDER' && e.kind === 'REASSERTION'), 'DR2 Limb dropped does NOT back DEFENDER');

  // Dropped-limb wording variants inside after_r2 entries ("dropped a limb" / "dropped the chronological limb")
  const defDroppedPhrase = filterUnbackedMidDebateReassertions(sampleR3, [
    { side: 'DEFENDER', round: 'CR2', kind: 'REASSERTION', quote: 'I dropped a limb in CR2.', detail: 'dropped the chronological limb' },
  ]);
  assert.ok(defDroppedPhrase.some(e => e.side === 'DEFENDER' && e.kind === 'REASSERTION'), 'dropped a limb / dropped the <adj> limb wording backs REASSERTION');

  // Real TS73 mid_debate_grants check
  if (ts73Cp?.mid_debate_grants?.after_r3?.entries) {
    const r3 = ts73Cp.mid_debate_grants.after_r3.entries;
    const r2 = ts73Cp.mid_debate_grants.after_r2?.entries || [];
    const droppedWhenEmpty = filterUnbackedMidDebateReassertions(r3, []);
    assert.equal(droppedWhenEmpty.filter(e => e.kind === 'REASSERTION').length, 0, 'all 3 TS73 reassertions dropped when prior is empty');
    const keptWhenBacked = filterUnbackedMidDebateReassertions(r3, r2, ts73Cp.rounds);
    assert.equal(keptWhenBacked.filter(e => e.kind === 'REASSERTION').length, 3, 'reassertions preserved when prior r2 holds GRANT/NARROWING');
  }
});

await test('T8 (Hard Locks & Ruling 77): SERVICE_VERSION=0.73.16 & Plain csys/dsys 0-byte locked with 0 DG/Sight tokens', () => {
  assert.equal(SERVICE_VERSION, '0.73.17');
  const oracleDefPlainChal = buildInitSystemPrompts({
    defenderProfile: 'oracle',
    challengerProfile: 'plain',
  });
  const plainDefOracleChal = buildInitSystemPrompts({
    defenderProfile: 'plain',
    challengerProfile: 'oracle',
  });
  assert.equal(Buffer.byteLength(oracleDefPlainChal.csys, 'utf8'), 9407, 'Plain csys byte length locked');
  assert.equal(sha16(oracleDefPlainChal.csys), 'e351ff95d1994608', 'Plain csys sha256_16 locked');
  assert.equal(Buffer.byteLength(plainDefOracleChal.dsys, 'utf8'), 9411, 'Plain dsys byte length locked');
  assert.equal(sha16(plainDefOracleChal.dsys), '7fcbf7d1e80532be', 'Plain dsys sha256_16 locked');
  assert.ok(!/\bDG-\d+|\bSight\s+\d+|\bS-\d+/i.test(oracleDefPlainChal.csys), 'Plain csys has 0 DG/Sight tokens');
  assert.ok(!/\bDG-\d+|\bSight\s+\d+|\bS-\d+/i.test(plainDefOracleChal.dsys), 'Plain dsys has 0 DG/Sight tokens');
});

console.log(`\n=== Phase 81 Summary: ${passed} passed, ${failed} failed ===`);
if (failed > 0) process.exit(1);
