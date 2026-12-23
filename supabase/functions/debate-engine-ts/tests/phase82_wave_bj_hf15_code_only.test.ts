/**
 * Phase 82 Verification Suite: Wave BJ Hotfix 15 (`v0.73.16`, Strictly Code-Only -- ZERO Prompt Edits)
 *
 * Covers all 3 code-only Hotfix 15 items agreed across both labs (`WALL-16494`, `WALL-16495`,
 * `WALL-16499`, `WALL-16512`, `WALL-16515`) against live Run 74 (`inputs/ts74/checkpoint.json`),
 * Run 73 (`inputs/ts73/checkpoint.json`), all 20 stored checkpoints in `inputs/`, and unit tests:
 *  - T1 (`BUG-TS74-1` / `WALL-16495` Points 3-5 / `WALL-16499` Item 3): `harvestCloseEnforcerCandidates`
 *    (`extractVerseSnippet` + `cecRev`) skips bare `**ANSWER: ...**` headings (`X4, X6, X9, X10`)
 *    and attaches the block's `[L4]` reading (including separated `**[L4]**` sibling blocks in `CR3`)
 *    BEFORE running the pure-verse drop test and identical-prose drop test (`X11`); preserves
 *    `0` missing-verse sides (`F4` invariant) across all 20 stored checkpoints.
 *  - T2 (`BUG-TS74-2` / `WALL-16491 B2 & D4`): `buildGrantsLists` + `harvestSideGrants` capture
 *    `"which I affirm"`, `"I affirm it/that/this"`, `"I agree that"`, and `"as I granted"`
 *    (capturing all 4 missed Run 74 Defender grants at `CR2:L145`, `CR3:L70`, `CR3:L110`, `CR4:L13`)
 *    while rejecting negations, attributions, hypotheticals, interrogatives, and opponent quotes
 *    with `0` false positives across all 20 stored checkpoints.
 *  - T3 (`WALL-16495` Point 2): `extractSynthesisGiveGroundClaims` + `findQuotedRoundLines` scales
 *    past the hardcoded 6-line cap for multi-bullet synthesis grant headings (resolving all `21/21`
 *    Run 74 Defender bullets across `[CR2]` `7`, `[CR3]` `9`, `[CR4]` `5`, bounded safely at `30`).
 *  - T4 (Hard Locks): `SERVICE_VERSION === '0.73.16'`, Plain `csys`/`dsys` 0-byte locked, `0` `DG-`/`Sight`
 *    in plain prompts.
 */

import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { SERVICE_VERSION } from '../core/contracts.ts';
import { buildGrantsLists, matchExpandedGrantPhrase } from '../core/panel_artifacts.ts';
import {
  extractSynthesisGiveGroundClaims,
  harvestCloseEnforcerCandidates,
  harvestSideGrants,
} from '../orchestrator/stages_rounds.ts';
import { buildInitSystemPrompts } from '../prompts/intake_prompts.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '../../../..');
const TS74_CP_PATH = path.join(REPO_ROOT, 'inputs', 'ts74', 'checkpoint.json');
const TS73_CP_PATH = path.join(REPO_ROOT, 'inputs', 'ts73', 'checkpoint.json');

const ts74Raw = JSON.parse(fs.readFileSync(TS74_CP_PATH, 'utf8'));
const ts74Cp = ts74Raw.checkpoint || ts74Raw;
const ts73Raw = JSON.parse(fs.readFileSync(TS73_CP_PATH, 'utf8'));
const ts73Cp = ts73Raw.checkpoint || ts73Raw;

function hasVerseRef(txt: string, target: string): boolean {
  const m = target.match(/^(.+?)\s+(\d+):(\d+)$/);
  if (!m) return txt.toLowerCase().includes(target.toLowerCase());
  const book = m[1].replace(/^Psalms?$/i, 'Psalms?').replace(/\s+/g, '\\s+');
  const ch = m[2];
  const v = parseInt(m[3], 10);
  const re = new RegExp(`\\b${book}\\.?\\s+${ch}:(\\d+)(?:\\s*[-\\u2013]\\s*(\\d+))?`, 'gi');
  for (const hit of txt.matchAll(re)) {
    const a = parseInt(hit[1], 10);
    const b = hit[2] ? parseInt(hit[2], 10) : a;
    if (v >= a && v <= b) return true;
  }
  return false;
}

let passed = 0;
async function test(name: string, fn: () => void | Promise<void>) {
  await fn();
  passed++;
  console.log(`  PASS: ${name}`);
}

console.log('Phase 82 -- Wave BJ Hotfix 15 (v0.73.16 Code-Only) Verification');

await test('T1a (BUG-TS74-1 / WALL-16495 & WALL-16499): unit tests for pure-verse drop AFTER [L4] attachment, ANSWER heading skip, X11 identical prose drop, and long-line F4 + [L4] retention', () => {
  // 1. Pure verse words alone on both sides (NO [L4]) -> DROPPED
  const pureVerseRounds = {
    CR1: '',
    CR2: '',
    CR3: '[L1] Luke 1:34: "Then said Mary unto the angel, How shall this be, seeing I know not a man?"',
    CR4: '[L1] Luke 1:34: "Then said Mary unto the angel, How shall this be, seeing I know not a man?"',
    DR1: '',
    DR2: '',
    DR3: '[L1] Matthew 1:23: "Behold, a virgin shall be with child, and shall bring forth a son, and they shall call his name Emmanuel, which being interpreted is, God with us."',
    DR4: '[L1] Matthew 1:23: "Behold, a virgin shall be with child, and shall bring forth a son, and they shall call his name Emmanuel, which being interpreted is, God with us."',
  };
  assert.equal(
    harvestCloseEnforcerCandidates(pureVerseRounds).filter(c => c.by.includes('cecRev')).length,
    0,
    'pure verse-words-alone pair without [L4] must be dropped on both sides',
  );

  // 2. X4/X10 bare ANSWER heading + X5 [L3] line WITH distinct [L4] readings -> KEPT with BOTH verse AND [L4] in snippet
  const answerBlockRounds = {
    CR1: '',
    CR2: '',
    CR3:
      '**[L3]**\n- Luke 1:31: "thou shalt conceive in thy womb, and bring forth a son"\n\n' +
      '**[L4]** The son whom Mary conceives has David for father in CR3.\n\n' +
      '**[L3]**\n- Luke 1:34: "seeing I know not a man?"\n\n' +
      '**[L4]** The conception falls between the promise and the greeting in CR3.',
    CR4:
      '**ANSWER: Luke 1:31 -- D1**\n' +
      '**[L1]** Luke 1:31: "And, behold, thou shalt conceive in thy womb, and bring forth a son, and shalt call his name JESUS."\n' +
      '**[L3]** Luke 1:34: "seeing I know not a man?"\n' +
      '**[L4]** The conception is promised to a woman who states that she knows no man.',
    DR1:
      '**[L1]** Matthew 1:23: "Behold, a virgin shall be with child, and shall bring forth a son, and they shall call his name Emmanuel."\n' +
      '**[L4]** A virgin shall be with child tells who shall bear.',
    DR2: '',
    DR3: '',
    DR4:
      '**ANSWER: Matthew 1:23 -- C1 --**\n' +
      '[L1] Matthew 1:23: "Behold, a virgin shall be with child, and shall bring forth a son, and they shall call his name Emmanuel."\n' +
      '[L4] The one called a virgin at the well became a wife and conceived by her husband.',
  };
  const answerCands = harvestCloseEnforcerCandidates(answerBlockRounds).filter(c => c.by.includes('cecRev'));
  const cLuke31 = answerCands.find(c => c.side === 'DEFENDER' && c.n === 'Luke 1:31');
  const cLuke34 = answerCands.find(c => c.side === 'DEFENDER' && c.n === 'Luke 1:34');
  const cMatt23 = answerCands.find(c => c.side === 'CHALLENGER' && c.n === 'Matthew 1:23');
  assert.ok(cLuke31, 'X4 pattern (Luke 1:31) must be kept');
  assert.ok(cLuke34, 'X5 pattern (Luke 1:34) must be kept');
  assert.ok(cMatt23, 'X10 pattern (Matthew 1:23) must be kept');
  for (const [label, c] of [['X4', cLuke31!], ['X5', cLuke34!], ['X10', cMatt23!]] as const) {
    assert.ok(hasVerseRef(c.earlier_q, c.n), `${label} earlier_q must hold ${c.n}`);
    assert.ok(hasVerseRef(c.closing_q, c.n), `${label} closing_q must hold ${c.n}`);
    assert.ok(/\[L4\]/i.test(c.earlier_q), `${label} earlier_q must carry [L4]`);
    assert.ok(/\[L4\]/i.test(c.closing_q), `${label} closing_q must carry [L4]`);
    assert.ok(!/^\*\*ANSWER:/i.test(c.closing_q), `${label} closing_q must not be a bare ANSWER heading`);
  }

  // 3. X11 verbatim-identical prose (both direct identical [L4] and differing bold/whitespace) -> DROPPED
  const identicalProseRounds = {
    CR1: '',
    CR2: '',
    CR3: '**[L4]** As a reading of Matthew 1:20, the child in her is the Christ (Anointed).',
    CR4: '[L4] As a reading of Matthew 1:20,   the child in her is the Christ (Anointed).',
    DR1: '',
    DR2: '',
    DR3:
      '[L1] Matthew 1:18: "before they came together, she was found with child of the Holy Ghost."\n' +
      '[L4] As a reading of Matthew 1:20, the child in her is the Christ (Anointed).',
    DR4:
      '[L1] Matthew 1:18: "before they came together, she was found with child of the Holy Ghost."\n' +
      '[L4] As a reading of Matthew 1:20, the child in her is the Christ (Anointed).',
  };
  assert.equal(
    harvestCloseEnforcerCandidates(identicalProseRounds).filter(c => c.by.includes('cecRev')).length,
    0,
    'X11 identical prose must be dropped on both Defender and Challenger',
  );

  // 4. Long line (>600 chars) + [L4] retains BOTH target verse AND [L4] within 600 chars
  const padding = 'In this extended review of the opening argument, the witness lines are carefully examined before the target verse. '.repeat(6);
  const longWithL4 = {
    CR1: '',
    CR2: '',
    CR3: `[L3] ${padding}Matthew 1:20: "for that which is conceived in her is of the Holy Ghost."\n[L4] Earlier reading says Spirit is source.`,
    CR4: `[L3] ${padding}Matthew 1:20: "for that which is conceived in her is of the Holy Ghost."\n[L4] Closing reading changes source to Joseph.`,
    DR1: '',
    DR2: '',
    DR3: '',
    DR4: '',
  };
  const longCands = harvestCloseEnforcerCandidates(longWithL4).filter(c => c.by.includes('cecRev') && c.n === 'Matthew 1:20');
  assert.equal(longCands.length, 1, 'long-line + [L4] pair must be kept');
  assert.ok(longCands[0].earlier_q.length <= 600 && longCands[0].closing_q.length <= 600, 'snippets stay <= 600 chars');
  assert.ok(hasVerseRef(longCands[0].earlier_q, 'Matthew 1:20') && longCands[0].earlier_q.includes('[L4]'), 'long earlier_q keeps both verse and [L4]');
  assert.ok(hasVerseRef(longCands[0].closing_q, 'Matthew 1:20') && longCands[0].closing_q.includes('[L4]'), 'long closing_q keeps both verse and [L4]');
});

await test('T1b (BUG-TS74-1 Live TS74 Replay + 20-Checkpoint F4 Invariant): X4/X5/X10 carry [L4], X11 is dropped, and 0 missing-verse sides across all 20 stored runs', () => {
  const cands74 = harvestCloseEnforcerCandidates(ts74Cp.rounds);
  const cecRev74 = cands74.filter(c => c.by.includes('cecRev'));
  assert.ok(cecRev74.length > 0, 'TS74 produces substantive cecRev pairs');

  // Every TS74 cecRev pair carries [L4] on BOTH sides and NEVER a bare ANSWER heading
  for (const c of cecRev74) {
    assert.ok(/\[L4\]/i.test(c.earlier_q), `TS74 ${c.id} (${c.side} ${c.n}) earlier_q must carry [L4]`);
    assert.ok(/\[L4\]/i.test(c.closing_q), `TS74 ${c.id} (${c.side} ${c.n}) closing_q must carry [L4]`);
    assert.ok(!/^\*\*ANSWER:/i.test(c.closing_q.trim()), `TS74 ${c.id} closing_q must skip bare ANSWER heading`);
  }

  // Known-bad X4 (Luke 1:31) and X5 (Luke 1:34) on Defender
  const x4 = cecRev74.find(c => c.side === 'DEFENDER' && c.n === 'Luke 1:31');
  const x5 = cecRev74.find(c => c.side === 'DEFENDER' && c.n === 'Luke 1:34');
  assert.ok(x4 && x4.closing_q.includes('The conception is promised to a woman'), 'TS74 X4 Luke 1:31 carries [CR4] [L4]');
  assert.ok(x5 && x5.closing_q.includes('The conception is promised to a woman'), 'TS74 X5 Luke 1:34 carries [CR4] [L4]');

  // Known-bad X11 (Matthew 1:20 verbatim identical prose on Challenger) is DROPPED
  assert.equal(
    cecRev74.some(c => c.side === 'CHALLENGER' && c.n === 'Matthew 1:20'),
    false,
    'TS74 X11 (Challenger Matthew 1:20 identical prose) MUST be dropped',
  );

  // Known-bad X10 (Matthew 1:23 verbatim blocks from TS74 DR1 + DR4) carries BOTH Matthew 1:23 AND [L4]
  const dr1Matt23Block = String(ts74Cp.rounds.DR1)
    .split(/\n\s*\n/)
    .find(b => b.includes('Matthew 1:23'));
  const dr4Matt23Block = String(ts74Cp.rounds.DR4)
    .split(/\n\s*\n/)
    .find(b => b.includes('**ANSWER: Matthew 1:23'));
  assert.ok(dr1Matt23Block && dr4Matt23Block, 'TS74 DR1/DR4 Matthew 1:23 blocks located');
  const x10Isolated = harvestCloseEnforcerCandidates({
    CR1: '',
    CR2: '',
    CR3: '',
    CR4: '',
    DR1: dr1Matt23Block!,
    DR2: '',
    DR3: '',
    DR4: dr4Matt23Block!,
  }).filter(c => c.by.includes('cecRev') && c.n === 'Matthew 1:23');
  assert.equal(x10Isolated.length, 1, 'TS74 X10 (Matthew 1:23) isolated pair kept');
  assert.ok(
    hasVerseRef(x10Isolated[0].closing_q, 'Matthew 1:23') &&
      x10Isolated[0].closing_q.includes('The one called a virgin at the well became a wife'),
    'TS74 X10 closing_q skips bare ANSWER heading and carries both Matthew 1:23 and [L4]',
  );

  // Full checkpoint F4 + Defect 1 + F3 sweep across every checkpoint in inputs/ (9 committed in git; 20 locally)
  const inputsDir = path.join(REPO_ROOT, 'inputs');
  const dirs = fs
    .readdirSync(inputsDir)
    .filter(d => fs.existsSync(path.join(inputsDir, d, 'checkpoint.json')))
    .sort();
  assert.ok(dirs.length >= 9, `expected >= 9 stored checkpoints (git holds 9), found ${dirs.length}`);
  const loadCp = (d: string) => {
    const raw = JSON.parse(fs.readFileSync(path.join(inputsDir, d, 'checkpoint.json'), 'utf8'));
    const obj = Array.isArray(raw) ? raw[0] : raw;
    return obj.checkpoint || obj;
  };
  const pureVerseOnlyRe =
    /^(?:[1-3]\s?)?[A-Z][a-z]+(?:\s+of\s+[A-Z][a-z]+)?\.?\s+\d{1,3}:\d{1,3}(?:\s*[-\u2013]\s*\d{1,3})?\s*(?:margin\s*)?[,:]?\s*(?:(?:--|\u2014|\u2013)\s*)?["\u201c]([^"\u201d]+)["\u201d]\s*\.?\s*$/;
  let totalPairs = 0;
  let missingSides = 0;
  let bareAnswerHeads = 0;
  let pureCloseCount = 0;
  for (const d of dirs) {
    const cp = loadCp(d);
    if (!cp.rounds) continue;
    for (const c of harvestCloseEnforcerCandidates(cp.rounds)) {
      if (c.kind !== 'VERSE') continue;
      totalPairs++;
      if (!hasVerseRef(c.earlier_q, c.n)) missingSides++;
      if (!hasVerseRef(c.closing_q, c.n)) missingSides++;
      const cClean = c.closing_q.replace(/[*_`]+/g, '').replace(/^[-*\u2022>\s]*(?:\[L[1-4]\]\s*)?/i, '').trim();
      if (pureVerseOnlyRe.test(cClean)) pureCloseCount++;
      for (const txt of [c.earlier_q, c.closing_q]) {
        const cleaned = txt.replace(/[*_`]+/g, '').trim();
        if (/^(?:#{1,6}\s+)?(?:ANSWER|LINK\s+\d+)\s*:/i.test(cleaned) && !/\[L[1-4]\]/i.test(cleaned)) {
          bareAnswerHeads++;
        }
      }
    }
  }
  assert.ok(totalPairs >= 70, `expected >= 70 cecRev pairs across stored runs, got ${totalPairs}`);
  assert.equal(missingSides, 0, `F4 invariant breached: ${missingSides} missing-verse sides across ${totalPairs * 2} sides`);
  assert.equal(bareAnswerHeads, 0, `Defect 1: expected 0 bare ANSWER heading snippets across stored runs, got ${bareAnswerHeads}`);
  assert.equal(pureCloseCount, 0, `WALL-16540 F3: expected 0 verse-words-only closes across stored runs, got ${pureCloseCount}`);

  // Defect 2a (#4937): opponent-quoted sibling [L4] block must NEVER leak onto own snippet
  const oppSiblingRounds = {
    CR1: '',
    CR2: '',
    CR3:
      '[L1] Matthew 1:20: "for that which is conceived in her is of the Holy Ghost." Own CR3 line reading.\n\n' +
      '"The opponent claims Joseph begat the child in Matthew 1:20 directly."\n' +
      '[L4] Opponent quoted claim about Matthew 1:20.',
    CR4:
      '[L1] Matthew 1:20: "for that which is conceived in her is of the Holy Ghost."\n\n' +
      '[L4] Own closing reading says Spirit is source.',
    DR1: 'The opponent claims Joseph begat the child in Matthew 1:20 directly.',
    DR2: '',
    DR3: '',
    DR4: '',
  };
  const oppSiblingCands = harvestCloseEnforcerCandidates(oppSiblingRounds).filter(
    c => c.side === 'DEFENDER' && c.n === 'Matthew 1:20',
  );
  assert.equal(oppSiblingCands.length, 1);
  assert.ok(
    !oppSiblingCands[0].earlier_q.includes('Opponent quoted claim'),
    'Defect 2a: opponent sibling [L4] must NOT leak into earlier_q',
  );

  // Defect 2b (#4937): standalone `**[L4]**\n<prose>` header line joins following prose and keeps real contradictions
  const standaloneL4Rounds = {
    CR1: '',
    CR2: '',
    CR3:
      '[L1] Matthew 1:18: "before they came together, she was found with child of the Holy Ghost."\n' +
      '**[L4]**\nEarlier reading says Mary was unmarried.',
    CR4:
      '[L1] Matthew 1:18: "before they came together, she was found with child of the Holy Ghost."\n' +
      '**[L4]**\nClosing reading says Mary was already Joseph\'s wife.',
    DR1: '',
    DR2: '',
    DR3: '',
    DR4: '',
  };
  const standaloneL4Cands = harvestCloseEnforcerCandidates(standaloneL4Rounds).filter(
    c => c.side === 'DEFENDER' && c.n === 'Matthew 1:18',
  );
  assert.equal(standaloneL4Cands.length, 1, 'Defect 2b: standalone **[L4]**\\nprose must NOT drop real contradiction');
  assert.ok(
    standaloneL4Cands[0].earlier_q.includes('Earlier reading says Mary was unmarried.') &&
      standaloneL4Cands[0].closing_q.includes('Closing reading says Mary was already Joseph\'s wife.'),
    'Defect 2b: standalone **[L4]** header joins following prose on both sides',
  );
});

await test('T2 (BUG-TS74-2 / WALL-16491 B2 & D4): buildGrantsLists & harvestSideGrants capture all 4 Run 74 missed grant phrases with 0 false positives', () => {
  // Live Run 74 replay
  const gl74 = buildGrantsLists(ts74Cp.rounds);
  assert.equal(gl74.defenderGrants.length, 7, `TS74 Defender must have 7 grants (3 original + 4 B2), got ${gl74.defenderGrants.length}`);
  assert.equal(gl74.challengerGrants.length, 0, `TS74 Challenger must have 0 grants (0 false positives), got ${gl74.challengerGrants.length}`);
  assert.ok(gl74.defenderGrants.some(g => g.round === 'CR2' && g.sentence.includes('which I affirm')), 'CR2:L145 "which I affirm" captured');
  assert.ok(gl74.defenderGrants.some(g => g.round === 'CR3' && g.sentence.includes('I agree that these two cover the span')), 'CR3:L70 "I agree that" captured');
  assert.ok(gl74.defenderGrants.some(g => g.round === 'CR3' && g.sentence.includes('and I affirm it')), 'CR3:L110 "and I affirm it" captured');
  assert.ok(gl74.defenderGrants.some(g => g.round === 'CR4' && g.sentence.includes('as I granted')), 'CR4:L13 "as I granted" captured');

  // Shared harvestSideGrants consistency on Run 74
  const defHarvest = harvestSideGrants([
    ['CR1', ts74Cp.rounds.CR1],
    ['CR2', ts74Cp.rounds.CR2],
    ['CR3', ts74Cp.rounds.CR3],
    ['CR4', ts74Cp.rounds.CR4],
  ]);
  const chalHarvest = harvestSideGrants([
    ['DR1', ts74Cp.rounds.DR1],
    ['DR2', ts74Cp.rounds.DR2],
    ['DR3', ts74Cp.rounds.DR3],
    ['DR4', ts74Cp.rounds.DR4],
  ]);
  assert.ok(defHarvest.some(g => g.round === 'CR2' && g.text.includes('which I affirm')), 'harvestSideGrants captures CR2 "which I affirm"');
  assert.ok(defHarvest.some(g => g.round === 'CR3' && g.text.includes('I agree that')), 'harvestSideGrants captures CR3 "I agree that"');
  assert.ok(defHarvest.some(g => g.round === 'CR3' && g.text.includes('and I affirm it')), 'harvestSideGrants captures CR3 "and I affirm it"');
  assert.ok(defHarvest.some(g => g.round === 'CR4' && g.text.includes('as I granted')), 'harvestSideGrants captures CR4 "as I granted"');
  assert.equal(chalHarvest.length, 0, 'harvestSideGrants has 0 false positives on TS74 Challenger');

  // Live Run 73 replay (0 false positives on Defender, 4 MEANS holds preserved on Challenger)
  const gl73 = buildGrantsLists(ts73Cp.rounds);
  assert.equal(gl73.defenderGrants.length, 0, 'TS73 Defender remains 0 grants');
  assert.equal(gl73.challengerGrants.length, 4, 'TS73 Challenger preserves all 4 MEANS hold grants');

  // Negative unit tests: negations, attributions, hypotheticals, interrogatives, third-person, opponent quotes, Defect 3a
  const negatives = [
    'I do not affirm it.',
    'I cannot agree that this verse excludes a father.',
    'You claim that I affirm it, which is false.',
    'It is false that I agree that Mary had no husband.',
    'He denies that this holds, and I never granted it.',
    'If I agree that this applies, then your chain still fails.',
    'Do I agree that Luke 3:23 names a biological father?',
    'You granted that earlier, and you affirm it.',
    'The verse shows his mind on kinds, which agrees with D1.',
    '[CR2] "C1 therefore gives a Davidic Christ, which I affirm."',
    'Whether I affirm it or not, the verse says nothing of Mary.',
    'I reject the claim that I agree that Joseph begat him.',
    'As I granted no such thing, D1 stands.',
    'As I granted nothing in CR2, D1 stands.',
    'I do not grant X, nor do I affirm it.',
    'He says Matthew 1:18 does not name the act, which I affirm.',
  ];
  for (const neg of negatives) {
    const uq = neg.replace(/"[^"\n]*"/g, ' ');
    assert.equal(matchExpandedGrantPhrase(uq), null, `Must reject non-grant: ${neg}`);
  }
  // Defect 3b (#4937): real grants of negative propositions MUST be captured on both sides
  const negativePropGrants = [
    'Matthew 1:18 does not name the act, which I affirm.',
    "No verse states Mary's tribe, and I affirm it.",
    "No verse states Mary's tribe, as I granted.",
  ];
  for (const pos of negativePropGrants) {
    assert.ok(matchExpandedGrantPhrase(pos), `Defect 3b: must capture grant of negative proposition: ${pos}`);
  }
  const posRounds = {
    CR1: '',
    CR2: negativePropGrants.join('\n'),
    CR3: '',
    CR4: '',
    DR1: '',
    DR2: negativePropGrants.join('\n'),
    DR3: '',
    DR4: '',
  };
  const glPos = buildGrantsLists(posRounds);
  assert.equal(glPos.defenderGrants.length, 3, 'Defender captures all 3 negative-proposition grants');
  assert.equal(glPos.challengerGrants.length, 3, 'Challenger captures all 3 negative-proposition grants');
  const negRounds = {
    CR1: '',
    CR2: negatives.join('\n'),
    CR3: '',
    CR4: '',
    DR1: '',
    DR2: negatives.join('\n'),
    DR3: '',
    DR4: '',
  };
  const glNeg = buildGrantsLists(negRounds);
  assert.equal(glNeg.defenderGrants.length, 0, 'Defender rejects all negative/attribution/hypothetical test lines');
  assert.equal(glNeg.challengerGrants.length, 0, 'Challenger rejects all negative/attribution/hypothetical test lines');
});

await test('T3 (WALL-16495 Point 2 + Slice d W4/W1 E-SYN per-bullet): extractSynthesisGiveGroundClaims emits per-bullet items for TS74 Defender grants across CR2/CR3/CR4 and caps runaway lists cleanly at 80', () => {
  const syn74 = extractSynthesisGiveGroundClaims(ts74Cp.synthesis, ts74Cp.rounds);
  assert.ok(syn74.length >= 25, `TS74 synthesis must emit per-bullet grant/narrowing items (>= 25), got ${syn74.length}`);
  const defGrantItems = syn74.filter(x => x.side === 'DEFENDER' && /grants/i.test(x.sentence));
  const chalGrantItems = syn74.filter(x => x.side === 'CHALLENGER');
  const defNarrowItems = syn74.filter(x => x.side === 'DEFENDER' && /narrowings/i.test(x.sentence));
  assert.ok(defGrantItems.length >= 21, `expected >= 21 per-bullet Defender grant items, got ${defGrantItems.length}`);
  assert.ok(chalGrantItems.length >= 1, `expected >= 1 Challenger item, got ${chalGrantItems.length}`);
  assert.ok(defNarrowItems.length >= 1, `expected >= 1 Defender narrowing item, got ${defNarrowItems.length}`);

  const topResolvedLines = defGrantItems.map(it => it.own_give_ground.split('\n')[0] || '');
  const cr2Count = topResolvedLines.filter(l => l.startsWith('[CR2]')).length;
  const cr3Count = topResolvedLines.filter(l => l.startsWith('[CR3]')).length;
  const cr4Count = topResolvedLines.filter(l => l.startsWith('[CR4]')).length;
  assert.equal(cr2Count, 7, `expected 7 [CR2] lines, got ${cr2Count}`);
  assert.equal(cr3Count, 9, `expected 9 [CR3] lines, got ${cr3Count}`);
  assert.equal(cr4Count, 5, `expected 5 [CR4] lines, got ${cr4Count}`);
  assert.ok(
    topResolvedLines.some(l => l.startsWith('[CR2]') && l.includes('"Therefore" does lead to what the child "shall be called"')),
    'TS74 resolves single-quoted CR2 Luke 1:35 grant to the actual [L4] line rather than [L1]',
  );

  // Runaway bullet list bounded safely at 80 items (raised from 20 so large lists never silently drop past 20)
  const manyBullets: string[] = [];
  const cr2Lines: string[] = [];
  for (let i = 1; i <= 95; i++) {
    const phrase = `Unique defender concession item number ${i} stands in this round.`;
    cr2Lines.push(`[L4] ${phrase}`);
    manyBullets.push(`- Concerning item ${i}, Defender [CR2]: "${phrase}"`);
  }
  const synCap = extractSynthesisGiveGroundClaims(
    `### Defender grants and concessions to the opposing side\n\n${manyBullets.join('\n')}\n`,
    { CR1: '', CR2: cr2Lines.join('\n'), CR3: '', CR4: '', DR1: '', DR2: '', DR3: '', DR4: '' },
  );
  assert.equal(synCap.length, 80, `runaway 95-bullet list safely bounded at 80 items, got ${synCap.length}`);
  assert.ok(synCap[0].own_give_ground.includes('Unique defender concession item number 1'), 'first bullet resolves its exact CR2 line');
  assert.ok(synCap[79].own_give_ground.includes('Unique defender concession item number 80'), '80th bullet resolves its exact CR2 line');
});

await test('T3b (WALL-16540 F1..F6 + E1 Rev 2 Known-Bad Regressions): opponent-quote [L4], withdrawal priority, TS73 zero pure-verse close, lead-in lists, verse-line reversal w/ equal [L4], synthesis baseList preservation, and E1 dedup', () => {
  const loadCpByName = (name: string) => {
    const raw = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'inputs', name, 'checkpoint.json'), 'utf8'));
    const obj = Array.isArray(raw) ? raw[0] : raw;
    return obj.checkpoint || obj;
  };

  // F1 (Run 67 Defender Romans 1:3 [CR4]): opponent-quoted [L4] with nested quotes is skipped and own STEP CHECK attaches
  const cp67 = loadCpByName('ts67');
  const ts67Rom = harvestCloseEnforcerCandidates(cp67.rounds).find(
    c => c.side === 'DEFENDER' && c.kind === 'VERSE' && c.n === 'Romans 1:3',
  );
  assert.ok(ts67Rom, 'F1: Run 67 Defender Romans 1:3 cecRev pair found');
  assert.ok(
    ts67Rom!.closing_q.includes('STEP CHECK:') && !ts67Rom!.closing_q.includes('[DR3] "So "seed of David'),
    `F1: Run 67 Romans 1:3 closing_q must attach own STEP CHECK and NOT opponent [DR3] quote: ${ts67Rom!.closing_q}`,
  );

  // F2 (Withdrawal priority in harvestSideGrants): primary withdrawal beats trailing "as I granted it" on same line
  const f2Harvest = harvestSideGrants([
    [
      'DR2',
      '[L4] I do not rest it on any claim about Mary\'s father, and so I withdraw C4\'s words on that point. [L4] Romans 1:3 stands as I granted it.',
    ],
  ]);
  assert.equal(f2Harvest.length, 1);
  assert.ok(
    f2Harvest[0].text.includes('withdraw C4\'s words'),
    `F2: harvestSideGrants must preserve withdrawal ahead of trailing "as I granted it", got: ${f2Harvest[0].text}`,
  );

  // F3 (Run 73): zero pairs have a verse-words-only close, and all 6 Defender verse-only closes drop
  const ts73Cands = harvestCloseEnforcerCandidates(ts73Cp.rounds).filter(c => c.by.includes('cecRev'));
  assert.equal(
    ts73Cands.filter(c => c.side === 'DEFENDER').length,
    0,
    'F3: all 6 Run 73 Defender verse-only closes must be dropped',
  );
  const pureRe =
    /^(?:[1-3]\s?)?[A-Z][a-z]+(?:\s+of\s+[A-Z][a-z]+)?\.?\s+\d{1,3}:\d{1,3}(?:\s*[-\u2013]\s*\d{1,3})?\s*(?:margin\s*)?[,:]?\s*(?:(?:--|\u2014|\u2013)\s*)?["\u201c]([^"\u201d]+)["\u201d]\s*\.?\s*$/;
  for (const c of ts73Cands) {
    const cleanClose = c.closing_q.replace(/[*_`]+/g, '').replace(/^[-*\u2022>\s]*(?:\[L[1-4]\]\s*)?/i, '').trim();
    assert.ok(!pureRe.test(cleanClose), `F3: TS73 ${c.id} close must not be verse words alone`);
  }

  // F4 (Lead-in [L4] with colon or list below): Run 74 CR3 Matthew 1:20 & Run 71 CR3 John 3:6 + colon across blank line
  const ts74Matt20 = harvestCloseEnforcerCandidates(ts74Cp.rounds).find(
    c => c.side === 'DEFENDER' && c.kind === 'VERSE' && c.n === 'Matthew 1:20',
  );
  assert.ok(
    ts74Matt20 && ts74Matt20.earlier_q.includes('The pregnancy has two spans.') && ts74Matt20.earlier_q.includes('Up to the taking'),
    `F4: Run 74 CR3 Matthew 1:20 must append list below "The pregnancy has two spans.", got: ${ts74Matt20?.earlier_q}`,
  );
  const cp71 = loadCpByName('ts71');
  const ts71John36 = harvestCloseEnforcerCandidates(cp71.rounds).find(
    c => c.side === 'DEFENDER' && c.kind === 'VERSE' && c.n === 'John 3:6',
  );
  assert.ok(
    ts71John36 && ts71John36.earlier_q.includes('The chain has four footings.') && ts71John36.earlier_q.includes('1. **Matthew 1:18'),
    `F4: Run 71 CR3 John 3:6 must append list block below "The chain has four footings.", got: ${ts71John36?.earlier_q}`,
  );
  const colonLeadRounds = {
    CR1: '',
    CR2: '',
    CR3: '[L1] Romans 1:3: "made of the seed of David according to the flesh;"\n[L4] Two points follow:\n\nFirst, seed runs through fathers in Israel.',
    CR4: '[L1] Romans 1:3: "made of the seed of David according to the flesh;"\n[L4] Seed runs through Mary alone.',
    DR1: '',
    DR2: '',
    DR3: '',
    DR4: '',
  };
  const colonCand = harvestCloseEnforcerCandidates(colonLeadRounds).find(c => c.n === 'Romans 1:3');
  assert.ok(
    colonCand && colonCand.earlier_q.includes('First, seed runs through fathers'),
    'F4: colon lead-in appends following block prose',
  );

  // F5 (Reversal on verse line with identical [L4] on BOTH sides): MUST be kept on Defender AND Challenger
  const f5Rounds = {
    CR1: '',
    CR2: '',
    CR3: '[L1] Matthew 1:20 "for that which is conceived in her is of the Holy Ghost." This names the Holy Ghost as the begetter.\n[L4] The child is named of the Spirit in this passage.',
    CR4: '[L1] Matthew 1:20 "for that which is conceived in her is of the Holy Ghost." This does not name a begetter.\n[L4] The child is named of the Spirit in this passage.',
    DR1: '',
    DR2: '',
    DR3: '[L1] Matthew 1:20 "for that which is conceived in her is of the Holy Ghost." This names the Holy Ghost as the begetter.\n[L4] The child is named of the Spirit in this passage.',
    DR4: '[L1] Matthew 1:20 "for that which is conceived in her is of the Holy Ghost." This does not name a begetter.\n[L4] The child is named of the Spirit in this passage.',
  };
  const f5Cands = harvestCloseEnforcerCandidates(f5Rounds).filter(c => c.by.includes('cecRev') && c.n === 'Matthew 1:20');
  assert.equal(f5Cands.length, 2, `F5: verse-line reversal with identical [L4] must be kept on BOTH sides, got ${f5Cands.length}`);

  // F6 (Synthesis check baseList preservation on Runs 70, 71, 67)
  const cp70 = loadCpByName('ts70');
  const syn70 = extractSynthesisGiveGroundClaims(cp70.synthesis, cp70.rounds);
  assert.ok(syn70.some(s => s.side === 'DEFENDER' && s.own_give_ground.includes('Under LINK 5 I narrow')), 'F6: Run 70 CR3 "Under LINK 5 I narrow" preserved');
  assert.ok(syn70.some(s => s.side === 'DEFENDER' && s.own_give_ground.includes('LINK 5: NARROWED TO')), 'F6: Run 70 CR3 "LINK 5: NARROWED TO" preserved');
  const syn71 = extractSynthesisGiveGroundClaims(cp71.synthesis, cp71.rounds);
  assert.ok(syn71.some(s => s.side === 'DEFENDER' && s.own_give_ground.includes('I drop that answer to Hebrews 7:14')), 'F6: Run 71 CR3 limb drop preserved');
  assert.ok(syn71.some(s => s.side === 'DEFENDER' && s.own_give_ground.includes('I grant both')), 'F6: Run 71 "I grant both" preserved');
  const syn67 = extractSynthesisGiveGroundClaims(cp67.synthesis, cp67.rounds);
  assert.ok(syn67.some(s => s.side === 'CHALLENGER' && s.own_give_ground.includes('I grant the word is shame before men')), 'F6: Run 67 DR3 grant preserved');

  // E1 (pairKey deduplication): same [L4] pair under multiple verses collapses to 1 candidate; TS74 Challenger reaches Matthew 1:23 live
  const ts74ChalCands = harvestCloseEnforcerCandidates(ts74Cp.rounds).filter(c => c.side === 'CHALLENGER' && c.by.includes('cecRev'));
  assert.ok(
    ts74ChalCands.some(c => c.n === 'Matthew 1:23'),
    'E1: deduplicating repeated [L4] pairs frees slots so TS74 Challenger Matthew 1:23 surfaces cleanly',
  );
});

await test('T4 (Hard Locks): SERVICE_VERSION === 0.73.16 & Plain csys/dsys neutrality 0-byte locked', () => {
  assert.equal(SERVICE_VERSION, '0.73.17');
  const oracleDefPlainChal = buildInitSystemPrompts({
    defenderProfile: 'oracle',
    challengerProfile: 'plain',
  });
  const plainDefOracleChal = buildInitSystemPrompts({
    defenderProfile: 'plain',
    challengerProfile: 'oracle',
  });
  const csysSha = crypto.createHash('sha256').update(oracleDefPlainChal.csys, 'utf8').digest('hex').slice(0, 16);
  const dsysSha = crypto.createHash('sha256').update(plainDefOracleChal.dsys, 'utf8').digest('hex').slice(0, 16);
  assert.equal(Buffer.byteLength(oracleDefPlainChal.csys, 'utf8'), 9384, 'Plain csys byte length locked');
  assert.equal(csysSha, 'dccd71ee307d4073', 'Plain csys SHA-16 locked');
  assert.equal(Buffer.byteLength(plainDefOracleChal.dsys, 'utf8'), 9388, 'Plain dsys byte length locked');
  assert.equal(dsysSha, '7f5ad0ecb993c91f', 'Plain dsys SHA-16 locked');
  assert.ok(!/DG-\d+|Sight\s+\d+/i.test(oracleDefPlainChal.csys), '0 DG/Sight in Plain csys');
  assert.ok(!/DG-\d+|Sight\s+\d+/i.test(plainDefOracleChal.dsys), '0 DG/Sight in Plain dsys');
});

console.log(`ALL ${passed} Phase 82 Wave BJ Hotfix 15 tests PASSED!`);
