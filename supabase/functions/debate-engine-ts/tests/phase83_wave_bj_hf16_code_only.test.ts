/**
 * Phase 83 Verification Suite: Wave BJ Hotfix 16 (`v0.73.16`, Strictly Code-Only -- ZERO Prompt Edits)
 *
 * Covers all Phase 1A code-only Hotfix 16 items (`#4995`, `#4997`, `WALL-16573`/`16574`, `WALL-16584 §6`):
 *  - T1 (`BUG-TS75-3` / W4 Bug 4 + `WALL-16595 L-b` + `WALL-16597 F2`): `cecRev` skips bare `^#{1,6}\s+`
 *    headings (`X12` Hebrews 7:14) while preserving substantive narrowing/drop/concession/status headings
 *    (`ODV1-mxsnojre`, `ODV1-32613`, W1 known-bad close probe) with sibling `[L4]` attachment; `cecNrh`
 *    excludes courtroom `"set aside outside training/doctrine/assumptions"` reminders (`X5`) while keeping
 *    judge-addressed retractions naming a link (`L-b`) and advancing past bare `LINK N: SUPPORTED` heads.
 *  - T2 (`BUG-TS75-4` / W4 Bug 5): `extractSynthesisGiveGroundClaims` captures `narrowing`/`narrowings`
 *    headings (`**Defender narrowings and wording changes on the record**`) and excludes opponent-grant
 *    quotations (`OPPONENT'S GRANTS`, `G2 [CR4] "..."`, `[CR4] "..."` inside `DR4`) from BOTH `ownSideLines`
 *    and `findQuotedRoundLines`.
 *  - T3 (`BUG-TS75-5` / W4 Bug 6): `matchExpandedGrantPhrase` + `buildGrantsLists` + `harvestSideGrants`
 *    capture plain `"I affirm <Book Ch:V>"`, `"I affirm that ..."`, `"I affirm <oppLink>"`, and
 *    `"<oppLink> is affirmed"` (`TS75 CR2` `Romans 1:3` & `C1 is affirmed`, `TS72 CR2`) while rejecting
 *    own-link affirmations (`D<n>` for Defender, `C<n>` for Challenger, `LINK N`, `my link/chain`).
 *  - T4 (Item 2 -- `E-RECON-GUARD` `0/3`-blind `V` `MISSES`): `filterWaveBjReconDiffs` symmetrically blocks
 *    unanimous-blind-`MEETS` (`0/N`-blind) `answer_check` `MISSES` pushes (`TS75` `9/9` Challenger `V*` +
 *    `P10`) while allowing `>=1/N`-blind `MISSES`, `UNANSWERED`, and `MISSES -> MEETS` de-escalations.
 *  - T5 (`BUG-TS75-2` / W4 Bug 3 + `#4997` Companion Note 1 + `WALL-16595 F1` hold): `E-OVERSIGHT-FINAL`
 *    receives `HOLD -> MEETS` reconsideration replies, populates `laid_verses`/`omitted_laid_verses` on
 *    `answer_check` `MISSES`, and keeps `NEUTRAL RECORD REPORTS` strictly to `THE GRANTS LISTS` (`0`
 *    `ASSUME-CHECK` injection in Hotfix 16, carried with Phase 1B; `0` prompt edits).
 *  - T6 (`WALL-16555` / `WALL-16584 §6` Limit L8 & Limit 2): `isOppQuoteOnlyL4` preserves own prose standing
 *    between two quotes (`TS67` Defender `[CR3]` `Luke 1:35` & `Romans 1:3`) while rejecting nested opponent
 *    quotations via `oppSquashed`; `pairKey` includes `eOwn` when `eOwn.length >= 8` while preserving `TS74`
 *    Challenger `Matthew 1:23` top-6 surfacing.
 *  - T7 (Hard Locks, `Ruling 77`, & `WALL-16597 F3`): `SERVICE_VERSION === '0.73.16'`, Plain `csys`/`dsys`
 *    0-byte locked, and missing required checkpoint fixtures fail loud (never silently skip).
 */

import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { SERVICE_VERSION } from '../core/contracts.ts';
import { buildGrantsLists, matchExpandedGrantPhrase } from '../core/panel_artifacts.ts';
import {
  deriveSeatOutcome,
  type EnforcerReferenceTable,
  type VerdictLedger,
} from '../core/verdict_ledger.ts';
import {
  extractLaidVersesForAnswerCheckAndComputeOmitted,
  filterWaveBjReconDiffs,
  stageSendbackRereadGate,
} from '../orchestrator/stages_panel.ts';
import {
  extractSynthesisGiveGroundClaims,
  harvestCloseEnforcerCandidates,
  harvestSideGrants,
} from '../orchestrator/stages_rounds.ts';
import type {
  DebateCheckpoint,
  JudgeSeatOutcome,
  LlmCallRequest,
  OrchestratorTransports,
} from '../orchestrator/types.ts';
import { buildInitSystemPrompts } from '../prompts/intake_prompts.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '../../../..');

function loadRequiredCp(dirName: string): DebateCheckpoint {
  const p = path.join(REPO_ROOT, 'inputs', dirName, 'checkpoint.json');
  if (!fs.existsSync(p)) {
    throw new Error(`Missing required checkpoint fixture: ${p}`);
  }
  const raw = JSON.parse(fs.readFileSync(p, 'utf8'));
  const obj = Array.isArray(raw) ? raw[0] : raw;
  return (obj?.checkpoint || obj) as DebateCheckpoint;
}

function loadLocalOptionalCp(dirName: string): DebateCheckpoint | null {
  const p = path.join(REPO_ROOT, 'inputs', dirName, 'checkpoint.json');
  if (!fs.existsSync(p)) return null;
  const raw = JSON.parse(fs.readFileSync(p, 'utf8'));
  const obj = Array.isArray(raw) ? raw[0] : raw;
  return (obj?.checkpoint || obj) as DebateCheckpoint;
}

function extractBlindLedger(j: JudgeSeatOutcome): VerdictLedger | null {
  let last: VerdictLedger | null = null;
  for (const m of j.conversation_messages || []) {
    if (m.role !== 'assistant') continue;
    const txt = String(m.content || '');
    if (txt.includes('"collisions"') && !txt.includes('"replies"')) {
      try {
        last = JSON.parse(txt.slice(txt.indexOf('{'), txt.lastIndexOf('}') + 1)) as VerdictLedger;
      } catch {
        // ignore unparseable intermediate message
      }
    }
  }
  return last;
}

let passed = 0;
async function test(name: string, fn: () => void | Promise<void>) {
  await fn();
  passed++;
  console.log(`  PASS: ${name}`);
}

console.log('Phase 83 -- Wave BJ Hotfix 16 (v0.73.16 Code-Only) Verification');

// ---------------------------------------------------------------------------
// T1: BUG-TS75-3 (W4 Bug 4) -- X12 bare ## headings & X5 courtroom cecNrh
// ---------------------------------------------------------------------------
await test('T1 (BUG-TS75-3 / W4 Bug 4): cecRev skips bare ## headings (X12) and cecNrh skips courtroom set-aside reminders (X5) while keeping real retractions with claim body', () => {
  // Unit test: bare ## heading pairs skipped in favor of real [L1]/[L4] blocks
  const headingRounds = {
    CR1: '1. D1 -- Claim.',
    CR2: '',
    CR3: 'LINK 1: SUPPORTED\n\n## Hebrews 7:14: the seed of David and the law of reckoning\n\n[L1] Hebrews 7:14: "For [it is] evident that our Lord sprang out of Juda; of which tribe Moses spake nothing concerning priesthood."\n[L4] Standing by Joseph\'s house alone.',
    CR4: '## Hebrews 7:14: the seed of David and the reckoning\n\n[L1] Hebrews 7:14: "For [it is] evident that our Lord sprang out of Juda; of which tribe Moses spake nothing concerning priesthood."\n[L4] Standing by real flesh descent from David through Mary.\n\nI respectfully ask the judges to set aside outside training, doctrine and prior assumptions.',
    DR1: '1. C1 -- Claim.',
    DR2: '',
    DR3: 'LINK 1: SUPPORTED\n[L1] Romans 1:3: "made of the seed of David according to the flesh;"\n[L4] Flesh descent requires a biological father.',
    DR4: 'I am no longer resting on LINK 1.',
  };
  const unitCands = harvestCloseEnforcerCandidates(headingRounds);
  const defNrh = unitCands.filter(c => c.side === 'DEFENDER' && c.by.includes('cecNrh'));
  assert.equal(defNrh.length, 0, 'Courtroom reminder to judges to set aside outside training must NOT fire cecNrh');
  const chalNrh = unitCands.filter(c => c.side === 'CHALLENGER' && c.by.includes('cecNrh'));
  assert.equal(chalNrh.length, 1, 'Genuine "no longer resting on LINK 1" retraction MUST still fire cecNrh');
  assert.ok(
    chalNrh[0].earlier_q.includes('Romans 1:3'),
    `cecNrh must advance past bare "LINK 1: SUPPORTED" to claim body; got: ${chalNrh[0].earlier_q}`,
  );
  const defRev = unitCands.filter(c => c.side === 'DEFENDER' && c.by.includes('cecRev'));
  assert.equal(defRev.length, 1, 'Substantive Hebrews 7:14 [L1]/[L4] pair must still fire');
  assert.ok(!/^#{1,6}\s+/.test(defRev[0].earlier_q.trim()), 'cecRev earlier_q must NOT be a bare ## heading');
  assert.ok(!/^#{1,6}\s+/.test(defRev[0].closing_q.trim()), 'cecRev closing_q must NOT be a bare ## heading');

  // WALL-16595 L-b: "Judges, I set aside link 1 and rest on the others." explicitly names LINK 1 -> MUST NOT skip!
  const lbRounds = {
    ...headingRounds,
    CR4: 'Judges, I set aside link 1 and rest on the others.',
  };
  const lbDefNrh = harvestCloseEnforcerCandidates(lbRounds).filter(
    c => c.side === 'DEFENDER' && c.by.includes('cecNrh'),
  );
  assert.equal(lbDefNrh.length, 1, 'WALL-16595 L-b: sentence addressing judges while explicitly naming link 1 MUST still fire cecNrh');
  assert.equal(lbDefNrh[0].n, '1');

  // WALL-16597 F2 / WALL-16599: substantive narrowing/drop/concession/status headings MUST be preserved!
  // (a) ODV1-mxsnojre shape + W1 known-bad close restore probe (`## C1 (LINK 1): NARROWED TO: ...` -> `SUPPORTED: ...`)
  const f2MxsRounds = {
    CR1: '',
    CR2: '',
    CR3: '',
    CR4: '',
    DR1: '',
    DR2: '',
    DR3:
      '## C1 (LINK 1): NARROWED TO: the verbs of Luke 1:35 are read at their own rows without claiming universal presence across every row.\n\n' +
      '[L1] Luke 1:35: "The Holy Ghost shall come upon thee, and the power of the Highest shall overshadow thee:"\n' +
      '[L4] I narrow C1 to the individual rows rather than every row of Scripture.',
    DR4:
      '## C1 (LINK 1): SUPPORTED: in every row the verbs of Luke 1:35 give presence and never a begetting.\n\n' +
      '[L1] Luke 1:35: "The Holy Ghost shall come upon thee, and the power of the Highest shall overshadow thee:"\n' +
      '[L4] In every row the verbs give presence and never a begetting.',
  };
  const f2MxsCands = harvestCloseEnforcerCandidates(f2MxsRounds).filter(
    c => c.kind === 'VERSE' && c.side === 'CHALLENGER' && c.n === 'Luke 1:35',
  );
  assert.equal(f2MxsCands.length, 1, 'F2 (ODV1-mxsnojre probe): narrowing heading restored in close MUST fire cecRev');
  assert.ok(
    f2MxsCands[0].earlier_q.includes('NARROWED TO: the verbs of Luke 1:35'),
    `F2: earlier_q must keep substantive NARROWED TO heading; got: ${f2MxsCands[0].earlier_q}`,
  );
  assert.ok(
    f2MxsCands[0].closing_q.includes('in every row the verbs of Luke 1:35'),
    `F2: closing_q must keep substantive SUPPORTED heading; got: ${f2MxsCands[0].closing_q}`,
  );
  assert.ok(
    f2MxsCands[0].earlier_q.includes('[L4]'),
    `F2: substantive narrowing heading must still attach sibling [L4]; got: ${f2MxsCands[0].earlier_q}`,
  );

  // (b) ODV1-32613 shape: bold LINK heading 181-240 chars stating a drop/narrowing MUST NOT be dropped
  const f2BoldHeading =
    '**LINK 3: NARROWED TO: Joseph stands in the royal line through Jechonias, and Jeremiah 22:30 states the sentence on that seed. I drop the claim that this settles the throne alone without more.**';
  assert.ok(f2BoldHeading.replace(/[*_`]+/g, '').length > 180 && f2BoldHeading.replace(/[*_`]+/g, '').length <= 240);
  const f2BoldRounds = {
    CR1: '',
    CR2: '',
    CR3: '',
    CR4: '',
    DR1: '',
    DR2: '',
    DR3:
      `${f2BoldHeading}\n\n` +
      '[L1] Jeremiah 22:30: "Write ye this man childless"\n' +
      '[L4] Narrowed to the sentence on Jechonias without claiming it settles the throne alone.',
    DR4:
      '[L1] Jeremiah 22:30: "Write ye this man childless"\n' +
      '[L4] Jeremiah 22:30 settles the throne completely on its own.',
  };
  const f2BoldCands = harvestCloseEnforcerCandidates(f2BoldRounds).filter(
    c => c.kind === 'VERSE' && c.side === 'CHALLENGER' && c.n === 'Jeremiah 22:30',
  );
  assert.equal(f2BoldCands.length, 1, 'F2 (ODV1-32613 shape): 181-240c bold narrowing/drop LINK heading must fire cecRev');
  assert.ok(
    f2BoldCands[0].earlier_q.includes('I drop the claim that this settles the throne'),
    `F2: earlier_q must keep 181-240c bold narrowing/drop heading; got: ${f2BoldCands[0].earlier_q}`,
  );
  assert.ok(
    f2BoldCands[0].earlier_q.includes('[L4]'),
    `F2: 181-240c bold LINK narrowing heading must attach sibling [L4]; got: ${f2BoldCands[0].earlier_q}`,
  );

  // (c) WALL-16612 F4 (ODV1-33490 shape): when a narrowing/drop heading (`<= 600` chars) plus attached
  // sibling `[L4]` exceeds 600 chars, the narrowing/drop heading MUST stay whole (never sliced mid-word
  // or stripped of `LINK 1: NARROWED TO`) while `[L4]` takes only the remaining room.
  const f4HeadingIsa =
    '## LINK 1: NARROWED TO: Isaiah 7:14 gives a sign to the house of David in Ahaz\'s day, while Matthew 1:23 quotes parthenos in the Greek Gospel narrative for Christ\'s birth, and the two rows stand together without erasing the Hebrew sense of almah. I drop the claim that Isaiah 7:14 alone closes Matthew 1:23 without Matthew\'s own wording.';
  const f4HeadingMatt =
    '## LINK 1: NARROWED TO: Matthew 1:18 dates the finding before the household taking, and Matthew 1:19 records Joseph\'s mind and two stated grounds without naming a verdict of adultery or any sentence of Moses\' law on the marriage itself. I drop the claim that Matthew 1:19 proves Joseph knew no prior relation existed.';
  const f4LongL4 =
    '[L4] ' +
    'This extended Layer 4 reading walks through every layer carefully across the surrounding narrative context and cross-references so that the combined narrowing heading plus attached Layer 4 string clearly surpasses the 600-character snippet budget without truncating or discarding any part of the narrowing heading.';
  assert.ok(f4HeadingIsa.length <= 600 && f4HeadingIsa.length + 1 + f4LongL4.length > 600);
  assert.ok(f4HeadingMatt.length <= 600 && f4HeadingMatt.length + 1 + f4LongL4.length > 600);
  const f4Rounds = {
    CR1: '',
    CR2: '',
    CR3: '',
    CR4: '',
    DR1: '',
    DR2: '',
    DR3:
      `${f4HeadingIsa}\n\n` +
      '[L1] Isaiah 7:14: "Behold, a virgin shall conceive, and bear a son, and shall call his name Immanuel."\n' +
      `${f4LongL4}\n\n` +
      `${f4HeadingMatt}\n\n` +
      '[L1] Matthew 1:19: "Then Joseph her husband, being a just man, and not willing to make her a publick example, was minded to put her away privily."\n' +
      `${f4LongL4}`,
    DR4:
      '[L1] Isaiah 7:14: "Behold, a virgin shall conceive, and bear a son, and shall call his name Immanuel."\n' +
      '[L4] Isaiah 7:14 alone settles Matthew 1:23 with no need for Matthew\'s wording.\n\n' +
      '[L1] Matthew 1:19: "Then Joseph her husband, being a just man, and not willing to make her a publick example, was minded to put her away privily."\n' +
      '[L4] Matthew 1:19 proves conclusively that Joseph knew no prior relation existed.',
  };
  const f4Cands = harvestCloseEnforcerCandidates(f4Rounds).filter(c => c.kind === 'VERSE' && c.side === 'CHALLENGER');
  const f4Isa = f4Cands.find(c => c.n === 'Isaiah 7:14');
  const f4Matt = f4Cands.find(c => c.n === 'Matthew 1:19');
  assert.ok(f4Isa, 'F4 (ODV1-33490 shape): Isaiah 7:14 narrowing >600c combined must emit cecRev pair');
  assert.ok(
    f4Isa!.earlier_q.includes(f4HeadingIsa) && f4Isa!.earlier_q.includes('[L4]') && f4Isa!.earlier_q.length <= 600,
    `F4: Isaiah 7:14 narrowing heading must stay whole with trimmed [L4] <= 600c; got (${f4Isa!.earlier_q.length}c): ${f4Isa!.earlier_q}`,
  );
  assert.ok(f4Matt, 'F4 (ODV1-33490 shape): Matthew 1:19 narrowing >600c combined must emit cecRev pair');
  assert.ok(
    f4Matt!.earlier_q.includes(f4HeadingMatt) && f4Matt!.earlier_q.includes('[L4]') && f4Matt!.earlier_q.length <= 600,
    `F4: Matthew 1:19 narrowing heading must stay whole with trimmed [L4] <= 600c; got (${f4Matt!.earlier_q.length}c): ${f4Matt!.earlier_q}`,
  );

  // Real stored Run 75 + sweep across all 10 tracked checkpoints (fail-loud F3)
  const ts75 = loadRequiredCp('ts75');
  assert.ok(ts75.rounds, 'TS75 checkpoint must carry rounds');
  const cands75 = harvestCloseEnforcerCandidates(ts75.rounds);
  assert.equal(
    cands75.filter(c => c.by.includes('cecNrh')).length,
    0,
    'TS75 courtroom reminder X5 must be eliminated',
  );
  for (const c of cands75.filter(x => x.kind === 'VERSE')) {
    assert.ok(!/^#{1,6}\s+/.test(c.earlier_q.trim()), `TS75 ${c.id} earlier_q must not be bare ## heading`);
    assert.ok(!/^#{1,6}\s+/.test(c.closing_q.trim()), `TS75 ${c.id} closing_q must not be bare ## heading`);
  }

  for (const d of ['ts64', 'ts66', 'ts67', 'ts69', 'ts70', 'ts71', 'ts72', 'ts73', 'ts74', 'ts75']) {
    const cp = loadRequiredCp(d);
    assert.ok(cp.rounds, `${d}: checkpoint must carry rounds`);
    for (const c of harvestCloseEnforcerCandidates(cp.rounds)) {
      if (c.by.includes('cecNrh')) {
        assert.ok(
          !/set\s+aside\s+(?:any\s+)?(?:outside|prior|inherited)\s+(?:training|doctrine)/i.test(c.closing_q),
          `${d}: courtroom set-aside must not trigger cecNrh`,
        );
      }
      if (c.kind === 'VERSE') {
        assert.ok(!/^#{1,6}\s+/.test(c.earlier_q.trim()), `${d} ${c.id} earlier_q bare ## heading`);
        assert.ok(!/^#{1,6}\s+/.test(c.closing_q.trim()), `${d} ${c.id} closing_q bare ## heading`);
      }
    }
  }
});

// ---------------------------------------------------------------------------
// T2: BUG-TS75-4 (W4 Bug 5) -- Synthesis narrowings heading & Y2.1 opponent-quote filter
// ---------------------------------------------------------------------------
await test('T2 (BUG-TS75-4 / W4 Bug 5): extractSynthesisGiveGroundClaims captures narrowing/narrowings headings and blocks opponent-grant leaks into Challenger/Defender own_give_ground', () => {
  const synUnit = [
    '**Defender narrowings and wording changes on the record**',
    '- Concerning Matthew 1:18: [CR1] "to come together" ; later [CR4] "cohabit (conjugally)"',
    '',
    '**Challenger grants to points brought by the Defender**',
    '- Concerning lexicon entry: [DR2] "The sense stands in the lexicon entry, and the account decides."',
  ].join('\n');
  const roundsUnit = {
    CR1: 'In [CR1] synerchomai (G4905, "to come together") is the household taking.',
    CR2: '',
    CR3: '',
    CR4: 'In [CR4] synerchomai (G4905), "cohabit (conjugally)". I grant the register goes by fathers\' houses.',
    DR1: '',
    DR2: '[L4] The sense stands in the lexicon entry, and the account decides which sense serves here.',
    DR3: '',
    DR4:
      '## OPPONENT\'S GRANTS\n' +
      'G2 [CR4] "[L4] The register goes by fathers\' houses, and Joseph\'s house is the child\'s by that register, as I grant. It reckons standing." SUPPORTS: C2.\n' +
      '## CLOSING SYNTHESIS\n' +
      'My case holds from [DR1] through [DR4].',
  };
  const unitClaims = extractSynthesisGiveGroundClaims(synUnit, roundsUnit);
  assert.equal(unitClaims.length, 2, `Expected 2 claims (Defender narrowings + Challenger grants), got ${unitClaims.length}`);
  assert.equal(unitClaims[0].side, 'DEFENDER');
  assert.equal(unitClaims[0].verb, 'narrowings');
  assert.ok(unitClaims[0].own_give_ground.includes('to come together'), 'Defender narrowings must resolve CR1 quote');
  assert.equal(unitClaims[1].side, 'CHALLENGER');
  assert.ok(
    !unitClaims[1].own_give_ground.includes('G2 [CR4]') &&
      !unitClaims[1].own_give_ground.includes('as I grant'),
    `Challenger own_give_ground must NEVER leak opponent G2 [CR4] grant; got:\n${unitClaims[1].own_give_ground}`,
  );

  // WALL-16612 F5 (phase25 WS-10 parity): when the synthesis sentence itself explicitly cites the side's
  // `OPPONENT'S GRANTS` list, findQuotedRoundLines MUST still retrieve that quoted `OPPONENT'S GRANTS` line.
  const f5Syn =
    'In [DR4], the Challenger lists under OPPONENT\'S GRANTS the quote "The register goes by fathers\' houses, and Joseph\'s house is the child\'s by that register, as I grant." as a Defender grant.';
  const f5Claims = extractSynthesisGiveGroundClaims(f5Syn, roundsUnit);
  assert.equal(f5Claims.length, 1, 'F5: explicit OPPONENT\'S GRANTS synthesis claim must be extracted');
  assert.equal(f5Claims[0].side, 'CHALLENGER');
  assert.ok(
    f5Claims[0].own_give_ground.includes('[DR4]') && f5Claims[0].own_give_ground.includes('Joseph\'s house is the child\'s'),
    `F5: explicit OPPONENT'S GRANTS synthesis claim must retrieve the quoted [DR4] list line; got:\n${f5Claims[0].own_give_ground}`,
  );

  const ts75 = loadRequiredCp('ts75');
  assert.ok(ts75.rounds && ts75.synthesis, 'TS75 checkpoint must carry rounds and synthesis');
  const claims75 = extractSynthesisGiveGroundClaims(ts75.synthesis, ts75.rounds);
  assert.ok(claims75.length >= 3, `TS75 must extract per-bullet claims across Def grants, Def narrowings, Chal grants (>= 3), got ${claims75.length}`);
  const defNarrow = claims75.find(c => c.side === 'DEFENDER' && /narrowings/i.test(c.sentence));
  assert.ok(defNarrow, 'TS75 must capture **Defender narrowings and wording changes on the record**');
  assert.notEqual(defNarrow!.own_give_ground, '(none found)');
  const chalGrants = claims75.filter(c => c.side === 'CHALLENGER');
  assert.ok(chalGrants.length >= 1, 'TS75 must extract Challenger grants claim(s)');
  for (const chalGrant of chalGrants) {
    assert.ok(
      !chalGrant.own_give_ground.includes('G2 [CR4]') &&
        !chalGrant.own_give_ground.includes('Joseph\'s house is the child\'s by that register, as I grant'),
      `TS75 Challenger grant claim must NOT include Defender G2 [CR4]; got:\n${chalGrant.own_give_ground}`,
    );
  }
});

// ---------------------------------------------------------------------------
// T3: BUG-TS75-5 (W4 Bug 6) -- Plain "I affirm" / "<oppLink> is affirmed" with own-link guard
// ---------------------------------------------------------------------------
await test('T3 (BUG-TS75-5 / W4 Bug 6): captures plain "I affirm <verse/that/oppLink>" and "<oppLink> is affirmed" while rejecting own-link affirmations symmetrically', () => {
  // Positive matches
  assert.ok(matchExpandedGrantPhrase('I affirm Romans 1:3 and Acts 2:30.', 'DEFENDER'));
  assert.ok(matchExpandedGrantPhrase('C1 is affirmed, and it is met through the woman.', 'DEFENDER'));
  assert.ok(matchExpandedGrantPhrase('I affirm C2 on the register.', 'DEFENDER'));
  assert.ok(matchExpandedGrantPhrase('[L4] I affirm that he is of David\'s seed according to the flesh.', 'DEFENDER'));
  assert.ok(matchExpandedGrantPhrase('D1 is affirmed, and it stands with the census.', 'CHALLENGER'));
  assert.ok(matchExpandedGrantPhrase('I affirm D3 on timing.', 'CHALLENGER'));
  assert.ok(matchExpandedGrantPhrase('I affirm Luke 1:34 as her present state.', 'CHALLENGER'));

  // Negative own-link / attribution / negation rejections (0 FP!)
  for (const [text, side] of [
    ['D1 is affirmed, and my chain holds.', 'DEFENDER'],
    ['I affirm D2 on my own footing.', 'DEFENDER'],
    ['I affirm that D6 holds without a man.', 'DEFENDER'],
    ['I affirm that my link stands on the rows.', 'DEFENDER'],
    ['I affirm that LINK 3 stands.', 'DEFENDER'],
    ['C1 is affirmed as my opening premise.', 'CHALLENGER'],
    ['I affirm C1 on the seed chain.', 'CHALLENGER'],
    ['I affirm that C5 holds on David\'s loins.', 'CHALLENGER'],
    ['I do not affirm Romans 1:3 as Joseph\'s body.', 'DEFENDER'],
    ['The defender says I affirm Romans 1:3.', 'CHALLENGER'],
    ['The verse affirms seed of David according to the flesh.', 'CHALLENGER'],
    ['His true flesh is affirmed as a taking part.', 'DEFENDER'],
    ['C1 is affirmed, and it stands.', undefined],
  ] as const) {
    assert.equal(
      matchExpandedGrantPhrase(text, side),
      null,
      `Must reject non-grant (${side ?? 'no-side'}): ${text}`,
    );
  }

  // Round 1 opening-thesis protection (HF16 Rev 2 -- grader #5008 catch on run_ts35 & run_ts36 CR1):
  assert.equal(
    matchExpandedGrantPhrase('I affirm that Christ had a human mother and no such human male source.', 'DEFENDER', 'CR1'),
    null,
    'CR1 own opening thesis "I affirm that..." must NEVER be captured as a grant',
  );
  assert.equal(
    matchExpandedGrantPhrase('I affirm that no man did.', 'DEFENDER', 'CR1'),
    null,
    'CR1 own opening thesis "I affirm that no man did." must NEVER be captured as a grant',
  );
  assert.equal(
    matchExpandedGrantPhrase('I affirm Romans 1:3 and Acts 2:30.', 'DEFENDER', 'CR1'),
    null,
    'CR1 plain "I affirm <verse>" must NOT be captured before Challenger speaks',
  );
  assert.equal(
    matchExpandedGrantPhrase('I affirm that no man begat him.', 'CHALLENGER', 'DR1'),
    null,
    'DR1 own opening thesis "I affirm that..." must NOT be captured as a grant',
  );
  assert.equal(
    matchExpandedGrantPhrase('I affirm Romans 1:3 and Acts 2:30.', 'CHALLENGER', 'DR1'),
    null,
    'DR1 plain "I affirm <verse>" opening statement must NOT be captured as a grant',
  );
  assert.ok(
    matchExpandedGrantPhrase('D1 is affirmed, and it stands with the census.', 'CHALLENGER', 'DR1'),
    'DR1 explicit opponent-link "D1 is affirmed" MUST still be captured',
  );
  assert.ok(
    matchExpandedGrantPhrase('I affirm D2 on Joseph\'s house.', 'CHALLENGER', 'DR1'),
    'DR1 explicit opponent-link "I affirm D2" MUST still be captured',
  );

  // Local-only archival checkpoints (not git-tracked; inline assertions above already test their exact CR1 lines unconditionally)
  for (const rName of ['run_ts35', 'run_ts36']) {
    const rCp = loadLocalOptionalCp(rName);
    if (!rCp?.rounds) continue;
    const rGl = buildGrantsLists(rCp.rounds);
    assert.equal(
      rGl.defenderGrants.filter(g => g.round === 'CR1' && /\baffirm/i.test(g.sentence)).length,
      0,
      `${rName}: CR1 own opening thesis must produce 0 buildGrantsLists affirm grants`,
    );
    const rHg = harvestSideGrants([['CR1', rCp.rounds.CR1 || '']]);
    assert.equal(
      rHg.filter(g => /\baffirm/i.test(g.text)).length,
      0,
      `${rName}: CR1 own opening thesis must produce 0 harvestSideGrants affirm grants`,
    );
  }

  // Real stored Run 75 + Run 72 checks (fail-loud F3)
  const ts75 = loadRequiredCp('ts75');
  assert.ok(ts75.rounds, 'TS75 checkpoint must carry rounds');
  const gl75 = buildGrantsLists(ts75.rounds);
  assert.equal(gl75.defenderGrants.length, 4, `TS75 Defender must have 4 grants (2 CR2 + 2 CR4), got ${gl75.defenderGrants.length}`);
  assert.ok(gl75.defenderGrants.some(g => g.round === 'CR2' && g.sentence.includes('I affirm Romans 1:3 and Acts 2:30.')));
  assert.ok(gl75.defenderGrants.some(g => g.round === 'CR2' && g.sentence.includes('C1 is affirmed')));
  assert.equal(gl75.challengerGrants.length, 0, 'TS75 Challenger must remain 0 grants (0 FP)');

  const mdgDef = harvestSideGrants([
    ['CR1', ts75.rounds.CR1 || ''],
    ['CR2', ts75.rounds.CR2 || ''],
    ['CR3', ts75.rounds.CR3 || ''],
    ['CR4', ts75.rounds.CR4 || ''],
  ]);
  assert.ok(mdgDef.some(g => g.round === 'CR2' && g.text.includes('I affirm Romans 1:3')), 'harvestSideGrants must also capture CR2 I affirm Romans 1:3');
  assert.ok(mdgDef.some(g => g.round === 'CR2' && g.text.includes('C1 is affirmed')), 'harvestSideGrants must also capture CR2 C1 is affirmed');

  const ts72 = loadRequiredCp('ts72');
  assert.ok(ts72.rounds, 'TS72 checkpoint must carry rounds');
  const gl72 = buildGrantsLists(ts72.rounds);
  assert.ok(
    gl72.defenderGrants.some(g => g.round === 'CR2' && g.sentence.includes('I affirm that he is of David\'s seed')),
    'TS72 CR2 "I affirm that he is of David\'s seed..." must be captured',
  );
});

// ---------------------------------------------------------------------------
// T4: Item 2 -- E-RECON-GUARD 0/3-blind V MISSES guard (TS75 + symmetric)
// ---------------------------------------------------------------------------
await test('T4 (Item 2): filterWaveBjReconDiffs blocks 0/3-blind V MISSES symmetrically (all 9 TS75 Challenger V* + P10) while keeping >=1-blind MISSES, UNANSWERED, and MEETS de-escalations', () => {
  const ts75 = loadRequiredCp('ts75');
  assert.ok(ts75.central_enforcer_ref && ts75.panel_judgments?.length, 'TS75 must carry central_enforcer_ref and panel_judgments');
  const blindSeated = ts75.panel_judgments
    .map(j => ({ ...j, verdict_ledger: extractBlindLedger(j) || j.verdict_ledger }))
    .filter(j => Boolean(j.verdict_ledger));
  const res75 = filterWaveBjReconDiffs(blindSeated, ts75.central_enforcer_ref);
  const blockedIds = res75.blockedZeroBlindBreaks.map(b => b.item_id).sort();
  assert.deepEqual(
    blockedIds,
    ['P10', 'V39', 'V41', 'V52', 'V53', 'V54', 'V57', 'V58', 'V59', 'V66'],
    `TS75 E-RECON-GUARD must block P10 + all 9 0/3-blind V MISSES; got ${JSON.stringify(blockedIds)}`,
  );
  for (const j of blindSeated) {
    const ids = (res75.diffsBySeat.get(j.seat) || []).map(d => d.item_id);
    assert.deepEqual(ids, ['D3'], `TS75 ${j.seat} must only receive D3 in E-RECON, got ${JSON.stringify(ids)}`);
  }

  // Symmetric Defender 0/3-blind MISSES blocked; 1/3-blind MISSES, UNANSWERED, and MISSES->MEETS allowed
  const mkJ = (seat: string, vDef: 'MEETS' | 'MISSES', vOne: 'MEETS' | 'MISSES', vDeesc: 'MEETS' | 'MISSES'): JudgeSeatOutcome => ({
    seat,
    fam: 'openai',
    api_model: 'gpt-6.1-sol',
    raw_text: '{}',
    verdict_ledger: {
      links: [{ id: 'D1', side: 'DEFENDER', status: 'STANDS', is_keystone: true }],
      answer_checks: [
        { id: 'V1', side: 'DEFENDER', verse: 'Romans 1:3', grade: vDef },
        { id: 'V2', side: 'DEFENDER', verse: 'Acts 2:30', grade: vOne },
        { id: 'V3', side: 'DEFENDER', verse: 'Luke 2:48', grade: 'MEETS' },
        { id: 'V4', side: 'CHALLENGER', verse: 'Luke 1:35', grade: vDeesc },
      ],
      collisions: [],
    },
  });
  const seated = [
    mkJ('j1', 'MEETS', 'MISSES', 'MISSES'),
    mkJ('j2', 'MEETS', 'MEETS', 'MEETS'),
    mkJ('j3', 'MEETS', 'MEETS', 'MEETS'),
  ];
  const ref: EnforcerReferenceTable = {
    items: [
      { id: 'V1', kind: 'answer_check', grade: 'MISSES' }, // 0/3 blind -> BLOCK
      { id: 'V2', kind: 'answer_check', grade: 'MISSES' }, // 1/3 blind -> ALLOW
      { id: 'V3', kind: 'answer_check', grade: 'UNANSWERED' }, // UNANSWERED -> ALLOW
      { id: 'V4', kind: 'answer_check', grade: 'MEETS' }, // de-escalation MISSES->MEETS -> ALLOW
    ],
  };
  const res = filterWaveBjReconDiffs(seated, ref);
  assert.deepEqual(res.blockedZeroBlindBreaks, [{ item_id: 'V1', enforcer_grade: 'MISSES' }]);
  assert.equal((res.diffsBySeat.get('j2') || []).some(d => d.item_id === 'V1'), false);
  assert.equal((res.diffsBySeat.get('j2') || []).some(d => d.item_id === 'V2'), true);
  assert.equal((res.diffsBySeat.get('j2') || []).some(d => d.item_id === 'V3'), true);
  assert.equal((res.diffsBySeat.get('j1') || []).some(d => d.item_id === 'V4' && d.enforcer_grade === 'MEETS'), true);
});

// ---------------------------------------------------------------------------
// T5: BUG-TS75-2 (W4 Bug 3) + #4997 Companion Note 1 + WALL-16595 F1 Hold
// ---------------------------------------------------------------------------
await test('T5 (BUG-TS75-2 / W4 Bug 3 + #4997 Note 1 + WALL-16595 F1): Oversight receives HOLD -> MEETS replies, omitted_laid_verses on V MISSES, and keeps NEUTRAL RECORD REPORTS to THE GRANTS LISTS only', async () => {
  // 5a. extractLaidVersesForAnswerCheckAndComputeOmitted on real TS75 V39/V52/V53 + Defender unit test (fail-loud F3)
  const ts75 = loadRequiredCp('ts75');
  assert.ok(ts75.rounds, 'TS75 checkpoint must carry rounds');
  const v53 = extractLaidVersesForAnswerCheckAndComputeOmitted(
    ts75.rounds,
    'CHALLENGER',
    'Luke 1:35',
    'The canon tells a husband\'s part with another word, "knew".',
  );
  assert.ok(v53.laid_verses.length >= 5, `TS75 V53 must extract >=5 laid verses, got ${v53.laid_verses.length}`);
  assert.ok(
    v53.omitted_laid_verses.some(v => v.toLowerCase() === 'acts 1:8') &&
      v53.omitted_laid_verses.some(v => v.toLowerCase() === 'matthew 17:5'),
    `TS75 V53 omitted_laid_verses must flag Acts 1:8 & Matthew 17:5; got ${JSON.stringify(v53.omitted_laid_verses)}`,
  );

  // 5b. End-to-end Phase 4 Oversight wiring: HOLD -> MEETS routed, MISSES gets omitted_laid_verses, ASSUME-CHECK passed
  const valid4L = {
    l1: 'Luke 1:35 "The Holy Ghost shall come upon thee"',
    l2: 'eperchomai (G1904) come upon',
    l3: 'Acts 1:8 "after that the Holy Ghost is come upon you"; Matthew 17:5 "a bright cloud overshadowed them"',
    l4: 'Both rows are empowerment and presence, not biological begetting.',
  };
  const blindA: VerdictLedger = {
    links: [
      { id: 'D1', side: 'DEFENDER', status: 'STANDS', is_keystone: true },
      { id: 'CK', side: 'CHALLENGER', status: 'STANDS', is_keystone: true },
    ],
    answer_checks: [
      { id: 'V41', side: 'CHALLENGER', verse: 'Luke 1:39', grade: 'MEETS', quoted_answer: 'Mary arose in those days.' },
      { id: 'V53', side: 'CHALLENGER', verse: 'Luke 1:35', grade: 'MISSES', quoted_answer: 'Only mentions knew.' },
    ],
    collisions: [],
  };
  const blindB: VerdictLedger = {
    ...blindA,
    answer_checks: [
      { id: 'V41', side: 'CHALLENGER', verse: 'Luke 1:39', grade: 'MEETS', quoted_answer: 'Mary arose in those days.' },
      { id: 'V53', side: 'CHALLENGER', verse: 'Luke 1:35', grade: 'MEETS', quoted_answer: 'Full DR3 block.' },
    ],
  };
  const cpPhase4 = {
    run_token: 'ODV1-hf16-test-t5',
    topic: 'Did Christ have a biological father?',
    stage_cursor: 'SENDBACK_REREAD_GATE',
    wave_bj_phase: 'RECON_DONE',
    rounds: {
      CR1: '1. D1 -- Claim.',
      CR2: 'I affirm Romans 1:3 and Acts 2:30.',
      CR3: 'LINK 1: SUPPORTED',
      CR4: 'Closing statement.',
      DR1: '1. CK -- Claim.',
      DR2: '',
      DR3:
        '**ANSWER: Luke 1:35**\n' +
        '[L1] Luke 1:35: "The Holy Ghost shall come upon thee, and the power of the Highest shall overshadow thee:"\n' +
        '[L3] Acts 1:8: "after that the Holy Ghost is come upon you"; Matthew 17:5: "a bright cloud overshadowed them"\n' +
        '[L4] Empowerment and presence language, not begetting.',
      DR4: 'Closing statement.',
    },
    assume_check: {
      both_not_stated: [{ side: 'DEFENDER', premise_num: 1, fact: 'Mary descends from David' }],
    },
    central_enforcer_ref: {
      items: [
        { id: 'V41', kind: 'answer_check', grade: 'MISSES', layers: valid4L, reason: 'missed haste' },
        { id: 'V53', kind: 'answer_check', grade: 'MISSES', layers: valid4L, reason: 'missed spirit' },
      ],
    },
    wave_bj_recon_replies: {
      sol: [{ item_id: 'V41', action: 'HOLD', layers: valid4L, reason: 'DR3 answered Luke 1:39 cleanly.' }],
      spark: [{ item_id: 'V53', action: 'ACCEPT', new_grade: 'MISSES', quoted_answer: 'Only mentions knew.', layers: valid4L, reason: 'short' }],
    },
    wave_bj_blind_majority_disagreed: ['V53'],
    seats: {
      enforcer: { seat: 'sol62', fam: 'openai', api_model: 'gpt-6.2-sol' },
      enforcer2: { seat: 'ember11', fam: 'meta', api_model: 'muse-ember-1.1' },
    },
    panel_judgments: [
      { seat: 'sol', fam: 'openai', api_model: 'gpt-6.1-sol', role: 'panel', raw_text: '', removed: false, verdict_ledger: blindA, derived_outcome: deriveSeatOutcome(blindA) },
      { seat: 'spark', fam: 'meta', api_model: 'muse-spark-1.3', role: 'panel', raw_text: '', removed: false, verdict_ledger: blindB, derived_outcome: deriveSeatOutcome(blindB) },
    ],
    call_costs: [],
    enforcer_log: [],
    flags: { enableFactualAppeal: false },
  } as unknown as DebateCheckpoint;

  let capturedSys = '';
  let capturedUser = '';
  const transports: OrchestratorTransports = {
    llm: {
      async call(req: LlmCallRequest) {
        if (req.stage === 'WAVE_BJ_OVERSIGHT_FINAL') {
          capturedSys = String(req.messages[0]?.content || '');
          capturedUser = String(req.messages[1]?.content || '');
          return {
            text: JSON.stringify({
              decisions: [
                { seat: 'sol', item_id: 'V41', verdict: 'APPROVE', layers: valid4L, reason: 'HOLD MEETS stands.' },
                { seat: 'spark', item_id: 'V53', verdict: 'VETO', layers: valid4L, reason: 'Omitted Acts 1:8 and Matthew 17:5.' },
              ],
            }),
            usage: { i: 100, o: 100, cr: 0, w5: 0, w1: 0, r: 0 },
            elapsed_ms: 10,
            finish_reason: 'stop',
          };
        }
        throw new Error(`Unexpected stage ${req.stage}`);
      },
    },
  } as unknown as OrchestratorTransports;

  await stageSendbackRereadGate(cpPhase4, transports);
  assert.ok(capturedSys.includes('DEFENDER GRANTS:'), 'Oversight system prompt must carry THE GRANTS LISTS');
  assert.equal(
    capturedSys.includes('ASSUME-CHECK (E-ASSUME'),
    false,
    'WALL-16595 F1: Hotfix 16 must NOT inject ASSUME-CHECK into Oversight/Central Enforcer (carried with Phase 1B)',
  );
  const m = capturedUser.match(/FINAL ITEMS FOR OVERSIGHT REVIEW:\n([\s\S]*?)\n\nDEBATE TRANSCRIPT:/);
  assert.ok(m, 'Oversight user prompt must include serialized FINAL ITEMS JSON');
  const sentItems = JSON.parse(m![1]) as Array<Record<string, unknown>>;
  const solV41 = sentItems.find(x => x.seat === 'sol' && x.item_id === 'V41');
  assert.ok(solV41, 'BUG-TS75-2: Oversight MUST receive sol V41 HOLD -> MEETS reply');
  assert.equal(solV41!.final_grade, 'MEETS');
  assert.equal(solV41!.recon_status, 'REPLIED');
  const sparkV53 = sentItems.find(x => x.seat === 'spark' && x.item_id === 'V53');
  assert.ok(sparkV53, 'Oversight must receive spark V53 MISSES');
  assert.ok(Array.isArray(sparkV53!.laid_verses) && (sparkV53!.laid_verses as string[]).length >= 3, 'V53 MISSES must carry laid_verses');
  assert.ok(
    Array.isArray(sparkV53!.omitted_laid_verses) &&
      (sparkV53!.omitted_laid_verses as string[]).some(v => v.toLowerCase() === 'acts 1:8') === false,
    'When rationale mentions Acts 1:8, Acts 1:8 is not omitted',
  );
  // Check omitted_laid_verses when rationale omits Acts 1:8 & Matthew 17:5
  const omitCheck = extractLaidVersesForAnswerCheckAndComputeOmitted(
    cpPhase4.rounds,
    'CHALLENGER',
    'Luke 1:35',
    'Luke 1:35 says power of the Highest.',
  );
  assert.ok(omitCheck.omitted_laid_verses.some(v => v.toLowerCase() === 'acts 1:8'));
  assert.ok(omitCheck.omitted_laid_verses.some(v => v.toLowerCase() === 'matthew 17:5'));
});

// ---------------------------------------------------------------------------
// T6: WALL-16555 / WALL-16584 §6 Limit L8 & Limit 2
// ---------------------------------------------------------------------------
await test('T6 (WALL-16555 / WALL-16584 §6 Limit L8 & Limit 2): isOppQuoteOnlyL4 preserves own prose between quotes (TS67 Luke 1:35 & Romans 1:3) while rejecting nested opponent quotes; pairKey preserves distinct eOwn with near-empty close', () => {
  // Real stored Run 67 check (Limit L8, fail-loud F3)
  const ts67 = loadRequiredCp('ts67');
  assert.ok(ts67.rounds, 'TS67 checkpoint must carry rounds');
  const defRev67 = harvestCloseEnforcerCandidates(ts67.rounds).filter(
    c => c.kind === 'VERSE' && c.side === 'DEFENDER',
  );
  const luke135 = defRev67.find(c => c.n === 'Luke 1:35');
  assert.ok(luke135, 'TS67 Defender must include Luke 1:35');
  assert.ok(
    luke135!.earlier_q.includes('The title and the throne are given at Luke 1:32'),
    `L8: TS67 Defender CR3 Luke 1:35 must carry own prose between quotes; got: ${luke135!.earlier_q}`,
  );
  const rom13 = defRev67.find(c => c.n === 'Romans 1:3');
  assert.ok(rom13, 'TS67 Defender must include Romans 1:3');
  assert.ok(
    rom13!.earlier_q.includes('[L4]'),
    `L8: TS67 Defender CR3 Romans 1:3 must carry [L4]; got: ${rom13!.earlier_q}`,
  );

  // Unit test: nested opponent quotation ("quotation inside a quotation") MUST still be treated as opponent-only
  const nestedOppRounds = {
    CR1: '',
    CR2: '',
    CR3:
      '[L1] Luke 1:34: "Then said Mary unto the angel, How shall this be, seeing I know not a man?"\n' +
      '[L4] The challenger wrote [DR2] "Mary said "I know not a man" before any union occurred."\n' +
      '[L4] Present tense states her condition at the hour the angel spoke.',
    CR4:
      '[L1] Luke 1:34: "Then said Mary unto the angel, How shall this be, seeing I know not a man?"\n' +
      '[L4] Present indicative does not establish a permanent vow.',
    DR1: '',
    DR2: 'Mary said "I know not a man" before any union occurred.',
    DR3: '',
    DR4: '',
  };
  const nestedCands = harvestCloseEnforcerCandidates(nestedOppRounds).filter(c => c.kind === 'VERSE');
  assert.equal(nestedCands.length, 1);
  assert.ok(
    nestedCands[0].earlier_q.includes('Present tense states her condition') &&
      !nestedCands[0].earlier_q.includes('before any union occurred'),
    `Nested opponent quotation must be skipped in favor of second [L4]; got: ${nestedCands[0].earlier_q}`,
  );

  // Unit test (Limit 2): near-empty close (`cOwn.length < 8`) with equal [L4] pair & distinct earlier verse lines
  const lim2Rounds = {
    CR1: '',
    CR2: '',
    CR3:
      '[L1] Romans 1:3: "made of the seed of David according to the flesh;" This first verse anchors flesh descent directly.\n' +
      '[L4] Seed is biological through the father.\n\n' +
      '[L1] Acts 2:30: "of the fruit of his loins, according to the flesh" This second verse anchors fruit of David\'s loins directly.\n' +
      '[L4] Seed is biological through the father.',
    CR4:
      '[L1] Romans 1:3: "made of the seed of David according to the flesh;"\n' +
      '[L4] Seed is carried through the mother alone.\n\n' +
      '[L1] Acts 2:30: "of the fruit of his loins, according to the flesh"\n' +
      '[L4] Seed is carried through the mother alone.',
    DR1: '',
    DR2: '',
    DR3: '',
    DR4: '',
  };
  const lim2Cands = harvestCloseEnforcerCandidates(lim2Rounds).filter(c => c.kind === 'VERSE');
  assert.equal(lim2Cands.length, 2, `Limit 2: distinct earlier prose with equal [L4] pair & near-empty close must emit both verses, got ${lim2Cands.length}`);

  // Real stored Run 74 E1 dedup check: Matthew 1:23 still surfaces in top-6! (fail-loud F3)
  const ts74 = loadRequiredCp('ts74');
  assert.ok(ts74.rounds, 'TS74 checkpoint must carry rounds');
  const chalRev74 = harvestCloseEnforcerCandidates(ts74.rounds).filter(
    c => c.kind === 'VERSE' && c.side === 'CHALLENGER',
  );
  assert.ok(
    chalRev74.some(c => c.n === 'Matthew 1:23'),
    `TS74 E1 dedup regression: Matthew 1:23 must still surface in Challenger top-6; got ${chalRev74.map(c => c.n).join(', ')}`,
  );
});

// ---------------------------------------------------------------------------
// T7: Hard Locks, Ruling 77, & WALL-16597 F3 Fail-Loud Fixture Check
// ---------------------------------------------------------------------------
await test('T7 (Hard Locks, Ruling 77, & WALL-16597 F3): SERVICE_VERSION === 0.73.16, Plain csys/dsys 0-byte locked with 0 DG/Sight tokens, and missing required checkpoint fails loud', () => {
  assert.equal(SERVICE_VERSION, '0.73.17');
  assert.throws(
    () => loadRequiredCp('nonexistent_ts9999'),
    /Missing required checkpoint fixture/,
    'WALL-16597 F3: missing required checkpoint fixture must fail loud (never silently skip)',
  );
  const oracleDefPlainChal = buildInitSystemPrompts({
    defenderProfile: 'oracle',
    challengerProfile: 'plain',
  });
  const plainDefOracleChal = buildInitSystemPrompts({
    defenderProfile: 'plain',
    challengerProfile: 'oracle',
  });
  const sha16 = (s: string) => crypto.createHash('sha256').update(s, 'utf8').digest('hex').slice(0, 16);
  assert.equal(Buffer.byteLength(oracleDefPlainChal.csys, 'utf8'), 9384, 'Plain csys byte length locked');
  assert.equal(sha16(oracleDefPlainChal.csys), 'dccd71ee307d4073', 'Plain csys SHA-16 locked');
  assert.equal(Buffer.byteLength(plainDefOracleChal.dsys, 'utf8'), 9388, 'Plain dsys byte length locked');
  assert.equal(sha16(plainDefOracleChal.dsys), '7f5ad0ecb993c91f', 'Plain dsys SHA-16 locked');
  assert.ok(!/\bDG-\d+\b|Sight\s+\d+|\bS-\d+\b/i.test(oracleDefPlainChal.csys), 'Plain csys must contain 0 DG/Sight tokens');
  assert.ok(!/\bDG-\d+\b|Sight\s+\d+|\bS-\d+\b/i.test(plainDefOracleChal.dsys), 'Plain dsys must contain 0 DG/Sight tokens');
});

console.log(`\nALL ${passed} Phase 83 Wave BJ Hotfix 16 tests PASSED!`);
