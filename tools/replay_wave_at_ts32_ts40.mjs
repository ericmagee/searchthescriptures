#!/usr/bin/env node
/**
 * Wave AT (`debate-engine-ts v0.56.0`, Ruling 122 Option 1, WALL-15831/15835/15841/15849/15851)
 * Standalone Clean-Checkout Replay across ALL 27 Stored Judgments (`TS32..TS40`, rows `1464..1490`)
 * plus Synthetic Edge-Case Verification (`G1`, `G2`, `C1(a)`, `R2`, `R3`, `N1`).
 *
 * Reads ONLY the git-tracked fixture `supabase/functions/debate-engine-ts/tests/fixtures/wave_at_ts32_ts40_judgments.json`
 * (zero dependency on untracked `inputs/`).
 *
 * SQL Parity Note (`C1(a)`, `WALL-15849`, `WALL-15851`, `WALL-15857 F1/N2`):
 *   Parity on NEW Wave AT runs rests on the `[AUDIT v61 ... WORD: ...]` line written by the Wave AT
 *   engine (`public.judgment_result_word` reads that stored v61 word, so historical pre-Wave-AT rows
 *   keep their old stored v61 words, while new runs match TS/SQL 1:1 on all non-empty seats). When
 *   `verdict_raw` / `raw_text` is empty, `null`, or omitted (`undefined`), TS (`ert386` and
 *   `runScorePanel`) fails closed to `'UNDERDETERMINED'` in BOTH collapsed and non-collapsed cases,
 *   whereas live SQL `public.judgment_result_word('', seat, 'COLLAPSED')` returns `NULL` (uncounted;
 *   `0/869` stored `debate_judgments` rows carry empty `verdict_raw`).
 *
 * Usage:
 *   node --experimental-strip-types tools/replay_wave_at_ts32_ts40.mjs
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { evaluateOption1ChainSurvival } from '../supabase/functions/debate-engine-ts/core/contracts.ts';
import { runDeterministicCureAudit } from '../supabase/functions/debate-engine-ts/core/panel_cure_audit.ts';
import { ert386, rd386 } from '../supabase/functions/debate-engine-ts/core/panel_pipeline.ts';
import { runScorePanel } from '../supabase/functions/debate-engine-ts/handlers/score_panel.ts';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(HERE, '..');
const FIXTURE_PATH = path.join(
  REPO_ROOT,
  'supabase',
  'functions',
  'debate-engine-ts',
  'tests',
  'fixtures',
  'wave_at_ts32_ts40_judgments.json',
);

const allRows = JSON.parse(fs.readFileSync(FIXTURE_PATH, 'utf8'));
assert.equal(allRows.length, 27, 'Expected exact 27 stored judgment rows across TS32..TS40 (ids 1464..1490)');

// Exact run ordering & TS32..TS40 labels derived from row id ranges (3 rows per run)
const RUN_LABELS = [
  ['TS32', [1464, 1465, 1466]],
  ['TS33', [1467, 1468, 1469]],
  ['TS34', [1470, 1471, 1472]],
  ['TS35', [1473, 1474, 1475]],
  ['TS36', [1476, 1477, 1478]],
  ['TS37', [1479, 1480, 1481]],
  ['TS38', [1482, 1483, 1484]],
  ['TS39', [1485, 1486, 1487]],
  ['TS40', [1488, 1489, 1490]],
];

// Known removed seats from stored runs (drv_uncured > 0 or truncated: TS33 1468/1469, TS34 1472)
const REMOVED_IDS = new Set([1468, 1469, 1472]);

function hasCommitment15SweepStamp(raw) {
  return /superseded\s+original\s+STANDS\s+under\s+Commitment\s+15/i.test(String(raw || ''));
}

function reconstructPreC15(row) {
  const raw = String(row.verdict_raw || '');
  if (!hasCommitment15SweepStamp(raw)) {
    return { raw, vt: String(row.verdict_tag || ''), swept: false };
  }
  const origSummaryM = raw.match(/VERDICT\s+SUMMARY:\s*BROKEN\s*\(superseded\s+original\s+(held|partial)\s+summary/i);
  const origVt = origSummaryM ? origSummaryM[1].toUpperCase() : 'PARTIAL';
  const restored = raw
    .replace(
      /^KEYSTONE:\s*(D\d+)\s*--\s*BROKEN\s*--\s*\[superseded\s+original\s+STANDS\s+under\s+Commitment\s+15[^\n]*/im,
      'KEYSTONE: $1 -- STANDS -- pre-Commitment-15 judge grade restored',
    )
    .replace(/^CLAUSE:\s*BROKEN-2\b([^\n]*)/im, `CLAUSE: ${origVt === 'HELD' ? 'HELD-1' : 'PARTIAL-1'}$1`)
    .replace(
      /^RESULT:\s*CHALLENGER\s+WINS\s*\[superseded\s+original\s+UNDERDETERMINED[^\n]*/im,
      'RESULT: UNDERDETERMINED -- pre-Commitment-15 judge result restored',
    )
    .replace(/^VERDICT\s+SUMMARY:\s*BROKEN[^\n]*/im, `VERDICT SUMMARY: ${origVt}`);
  return { raw: restored, vt: origVt, swept: true };
}

function simulatePostKscCureToStands(row) {
  const raw = String(row.verdict_raw || '');
  const ksc = runDeterministicCureAudit(raw, {}).items.filter(i => i.rule === 'K-SC');
  if (ksc.length === 0) return { raw, vt: String(row.verdict_tag || ''), cured: false };
  const curedRaw = raw
    .replace(/^KEYSTONE:\s*(D\d+)\s*--\s*(?:BROKEN|WITHDRAWN)\b[^\n]*/im, 'KEYSTONE: $1 -- STANDS -- cured under K-SC')
    .replace(/^CLAUSE:\s*BROKEN-\d\b([^\n]*)/im, 'CLAUSE: PARTIAL-2$1');
  return { raw: curedRaw, vt: 'PARTIAL', cured: true };
}

const byId = new Map(allRows.map(r => [Number(r.id), r]));
const storedWordsById = new Map();
const preC15WordsById = new Map();
const postKscWordsById = new Map();

console.log('=== PART 1: WAVE AT OPTION 1 REPLAY (TS32..TS40, 27 STORED ROWS, ZERO inputs/ DEP) ===');
for (const [runKey, ids] of RUN_LABELS) {
  const rows = ids.map(id => byId.get(id)).filter(Boolean);
  assert.equal(rows.length, 3, `${runKey} must have 3 rows`);
  console.log(`\n-- ${runKey} (${rows[0].run_token}; stored_outcome=${rows[0].stored_outcome}) --`);
  const storedPanelInputs = [];
  const prePanelInputs = [];
  const postKscPanelInputs = [];

  for (const row of rows) {
    const removed = REMOVED_IDS.has(Number(row.id));
    const raw = String(row.verdict_raw || '');
    const ertStored = ert386(raw, row.judge_seat, {
      verdict_tag: row.verdict_tag,
      defense_standing: row.defense_standing,
      challenge_standing: row.challenge_standing,
      conceded_links: row.conceded_links,
      challenger_conceded_links: row.challenger_conceded_links,
    });
    const pre = reconstructPreC15(row);
    const ertPre = ert386(pre.raw, row.judge_seat, {
      verdict_tag: pre.vt,
      defense_standing: row.defense_standing,
      challenge_standing: row.challenge_standing,
      conceded_links: row.conceded_links,
      challenger_conceded_links: row.challenger_conceded_links,
    });
    const postKsc = simulatePostKscCureToStands(row);
    const ertPostKsc = ert386(postKsc.raw, row.judge_seat, {
      verdict_tag: postKsc.vt,
      defense_standing: row.defense_standing,
      challenge_standing: row.challenge_standing,
      conceded_links: row.conceded_links,
      challenger_conceded_links: row.challenger_conceded_links,
    });

    storedWordsById.set(Number(row.id), ertStored.word);
    preC15WordsById.set(Number(row.id), ertPre.word);
    postKscWordsById.set(Number(row.id), ertPostKsc.word);

    console.log(
      `  id=${row.id} seat=${row.judge_seat.padEnd(8)} vt=${String(row.verdict_tag).padEnd(7)} ` +
        `dst=${String(row.defense_standing)}(c=${row.conceded_links}) cst=${String(row.challenge_standing)}(c=${row.challenger_conceded_links}) ` +
        `rem=${removed} | Option1(stored)=${ertStored.word} | preC15=${ertPre.word} | postKSC=${ertPostKsc.word}`,
    );

    storedPanelInputs.push({
      seat: row.judge_seat,
      framework_verdict: row.verdict_tag,
      defense_standing: row.defense_standing,
      challenge_standing: row.challenge_standing,
      conceded_links: row.conceded_links,
      challenger_conceded_links: row.challenger_conceded_links,
      engine_result_word: ertStored.word,
      raw_text: ertStored.updatedRaw,
      removed,
    });
    prePanelInputs.push({
      seat: row.judge_seat,
      framework_verdict: pre.vt,
      defense_standing: row.defense_standing,
      challenge_standing: row.challenge_standing,
      conceded_links: row.conceded_links,
      challenger_conceded_links: row.challenger_conceded_links,
      engine_result_word: ertPre.word,
      raw_text: ertPre.updatedRaw,
      removed,
    });
    postKscPanelInputs.push({
      seat: row.judge_seat,
      framework_verdict: postKsc.vt,
      defense_standing: row.defense_standing,
      challenge_standing: row.challenge_standing,
      conceded_links: row.conceded_links,
      challenger_conceded_links: row.challenger_conceded_links,
      engine_result_word: ertPostKsc.word,
      raw_text: ertPostKsc.updatedRaw,
      removed,
    });
  }

  const spStored = runScorePanel({ judgments: storedPanelInputs });
  const spStoredRawOnly = runScorePanel({
    judgments: storedPanelInputs.map(({ engine_result_word: _ignore, ...rest }) => rest),
  });
  assert.equal(spStoredRawOnly.outcome, spStored.outcome, `${runKey}: raw-only runScorePanel must match ew path`);

  const spPre = runScorePanel({ judgments: prePanelInputs });
  const spPostKsc = runScorePanel({ judgments: postKscPanelInputs });
  console.log(
    `  => PANEL Option1 stored: ${spStored.outcome} (${spStored.panel_verdict}, ${spStored.panel_split}) | ` +
      `pre-C15: ${spPre.outcome} (${spPre.panel_verdict}, ${spPre.panel_split}) | ` +
      `post-KSC: ${spPostKsc.outcome} (${spPostKsc.panel_verdict}, ${spPostKsc.panel_split})`,
  );

  // R1 per-run panel assertions
  if (runKey === 'TS32') assert.equal(spStored.outcome, 'DEFENDER PREVAILS');
  if (runKey === 'TS33') assert.equal(spStored.panel_verdict, 'UNGRADED');
  if (runKey === 'TS34') assert.equal(spStored.outcome, 'DEFENDER PREVAILS');
  if (runKey === 'TS35') assert.equal(spStored.outcome, 'DEFENDER PREVAILS');
  if (runKey === 'TS36') assert.equal(spStored.outcome, 'DEFENDER PREVAILS');
  if (runKey === 'TS37') {
    assert.equal(spStored.outcome, 'UNDERDETERMINED');
    assert.equal(spPre.outcome, 'DEFENDER PREVAILS');
  }
  if (runKey === 'TS38') {
    assert.equal(spStored.outcome, 'CHALLENGER PREVAILS', 'R1: TS38 stored -> 2-1 CHALLENGER PREVAILS');
    assert.equal(spPostKsc.outcome, 'CHALLENGER PREVAILS', 'R1: TS38 post-K-SC-cure -> 2-1 CHALLENGER PREVAILS');
  }
  if (runKey === 'TS39') {
    assert.equal(spStored.outcome, 'CHALLENGER PREVAILS');
    assert.equal(spPre.outcome, 'DEFENDER PREVAILS', 'R1: TS39 pre-C15 -> 2-1 DEFENDER PREVAILS');
    assert.equal(spPre.panel_split, '2-1');
  }
  if (runKey === 'TS40') {
    assert.equal(spStored.outcome, 'CHALLENGER PREVAILS', 'R1: TS40 -> 3-0 CHALLENGER PREVAILS');
    assert.equal(spStored.panel_verdict, 'PARTIAL');
    assert.equal(spStored.panel_split, '3-0');
  }
}

// Explicit R1 per-row assertions
assert.equal(storedWordsById.get(1479), 'DEFENDER WINS', 'R1: 1479 -> DEFENDER WINS');
assert.equal(storedWordsById.get(1467), 'UNDERDETERMINED', 'R1: 1467 -> UNDERDETERMINED');
assert.equal(storedWordsById.get(1481), 'UNDERDETERMINED', 'R1: 1481 -> UNDERDETERMINED');
assert.equal(storedWordsById.get(1482), 'UNDERDETERMINED', 'R1: 1482 -> UNDERDETERMINED');
assert.equal(storedWordsById.get(1466), 'CHALLENGER WINS', 'R1: 1466 -> CHALLENGER WINS');
assert.equal(storedWordsById.get(1472), 'CHALLENGER WINS', 'R1: 1472 -> CHALLENGER WINS');
assert.equal(storedWordsById.get(1478), 'CHALLENGER WINS', 'R1: 1478 -> CHALLENGER WINS');
assert.equal(postKscWordsById.get(1483), 'CHALLENGER WINS', 'R1: 1483 post-K-SC -> CHALLENGER WINS');
assert.equal(postKscWordsById.get(1484), 'CHALLENGER WINS', 'R1: 1484 post-K-SC -> CHALLENGER WINS');
assert.equal(preC15WordsById.get(1486), 'CHALLENGER WINS', 'R1: 1486 pre-C15 -> CHALLENGER WINS');
assert.equal(storedWordsById.get(1488), 'CHALLENGER WINS', 'R1: 1488 -> CHALLENGER WINS');
assert.equal(storedWordsById.get(1489), 'CHALLENGER WINS', 'R1: 1489 -> CHALLENGER WINS');
assert.equal(storedWordsById.get(1490), 'CHALLENGER WINS', 'R1: 1490 -> CHALLENGER WINS');

console.log('\n=== PART 2: SYNTHETIC EDGE CASES (G1, G2, C1(a), R2, R3, N1) ===');
// G1: PARTIAL + COLLAPSED + surviving Challenger -> CHALLENGER WINS (ew and fallback)
const g1Panel = runScorePanel({
  judgments: [
    { seat: 's1', framework_verdict: 'PARTIAL', defense_standing: 'COLLAPSED', conceded_links: 2, challenge_standing: 'SELF-SUPPORTED', challenger_conceded_links: 0, engine_result_word: 'CHALLENGER WINS', raw_text: 'PARTIAL\nKEYSTONE: D6 -- STANDS' },
    { seat: 's2', framework_verdict: 'PARTIAL', defense_standing: 'COLLAPSED', conceded_links: 3, challenge_standing: 'PROP-DEPENDENT', challenger_conceded_links: 1, raw_text: 'PARTIAL\nKEYSTONE: D6 -- STANDS' },
  ],
});
assert.equal(g1Panel.outcome, 'CHALLENGER PREVAILS', 'G1: PARTIAL COLLAPSED -> CHALLENGER PREVAILS');

// G2: Tag-agnostic across BROKEN/HELD/PARTIAL (BROKEN + KEYSTONE STANDS + non-collapsed -> DEFENDER WINS; HELD + COLLAPSED -> CHALLENGER WINS)
const g2BrokenDefWin = runScorePanel({
  judgments: [
    { seat: 's1', framework_verdict: 'BROKEN', defense_standing: 'PROP-DEPENDENT', conceded_links: 1, challenge_standing: 'SELF-SUPPORTED', challenger_conceded_links: 0, engine_result_word: 'DEFENDER WINS', raw_text: 'BROKEN\nKEYSTONE: D6 -- STANDS' },
    { seat: 's2', framework_verdict: 'BROKEN', defense_standing: 'SELF-SUPPORTED', conceded_links: 0, challenge_standing: 'SELF-SUPPORTED', challenger_conceded_links: 0, raw_text: 'BROKEN\nKEYSTONE: D6 -- STANDS' },
  ],
});
assert.equal(g2BrokenDefWin.outcome, 'DEFENDER PREVAILS', 'G2: tag-agnostic BROKEN with KEYSTONE STANDS + non-collapsed -> DEFENDER PREVAILS');

const g2HeldChalWin = rd386({
  verdict: 'HELD',
  dst: 'COLLAPSED',
  cd: 2,
  cst: 'SELF-SUPPORTED',
  cc: 0,
  key: 'KEYSTONE: D6 -- STANDS',
  col: [],
});
assert.equal(g2HeldChalWin.word, 'CHALLENGER WINS', 'G2: tag-agnostic HELD with COLLAPSED defense + surviving challenger -> CHALLENGER WINS');

// C1(a): Empty verdict_raw returns UNDERDETERMINED in TS in BOTH collapsed and non-collapsed cases
// (Live SQL judgment_result_word('', seat, 'COLLAPSED') returns NULL / uncounted; 0/869 stored rows empty.)
const c1aErtCollapsed = ert386('', 'sol', {
  verdict_tag: 'PARTIAL',
  defense_standing: 'COLLAPSED',
  conceded_links: 2,
  challenge_standing: 'SELF-SUPPORTED',
  challenger_conceded_links: 0,
});
assert.equal(c1aErtCollapsed.word, 'UNDERDETERMINED', 'C1(a): ert386 empty raw + COLLAPSED -> UNDERDETERMINED');
const c1aErtNonCollapsed = ert386('', 'sol', {
  verdict_tag: 'HELD',
  defense_standing: 'SELF-SUPPORTED',
  conceded_links: 0,
  challenge_standing: 'SELF-SUPPORTED',
  challenger_conceded_links: 0,
});
assert.equal(c1aErtNonCollapsed.word, 'UNDERDETERMINED', 'C1(a): ert386 empty raw + non-collapsed -> UNDERDETERMINED');
const c1aScoreCollapsed = runScorePanel({
  judgments: [
    { seat: 's1', framework_verdict: 'PARTIAL', defense_standing: 'COLLAPSED', conceded_links: 2, challenge_standing: 'SELF-SUPPORTED', challenger_conceded_links: 0, raw_text: '' },
    { seat: 's2', framework_verdict: 'PARTIAL', defense_standing: 'COLLAPSED', conceded_links: 3, challenge_standing: 'SELF-SUPPORTED', challenger_conceded_links: 0, raw_text: null },
  ],
});
assert.equal(c1aScoreCollapsed.outcome, 'UNDERDETERMINED', 'C1(a): runScorePanel empty/null raw_text + COLLAPSED -> UNDERDETERMINED');
const c1aScoreNonCollapsed = runScorePanel({
  judgments: [
    { seat: 's1', framework_verdict: 'HELD', defense_standing: 'SELF-SUPPORTED', conceded_links: 0, challenge_standing: 'SELF-SUPPORTED', challenger_conceded_links: 0, raw_text: '' },
    { seat: 's2', framework_verdict: 'HELD', defense_standing: 'SELF-SUPPORTED', conceded_links: 0, challenge_standing: 'SELF-SUPPORTED', challenger_conceded_links: 0, raw_text: null },
  ],
});
assert.equal(c1aScoreNonCollapsed.outcome, 'UNDERDETERMINED', 'C1(a): runScorePanel empty/null raw_text + non-collapsed -> UNDERDETERMINED');

// WALL-15857 F1: raw_text: undefined across BROKEN, HELD, PARTIAL ALL return UNDERDETERMINED
for (const vt of ['BROKEN', 'HELD', 'PARTIAL']) {
  const f1UndefPanel = runScorePanel({
    judgments: [
      { seat: 's1', framework_verdict: vt, defense_standing: 'COLLAPSED', conceded_links: 2, challenge_standing: 'SELF-SUPPORTED', challenger_conceded_links: 0 },
      { seat: 's2', framework_verdict: vt, defense_standing: 'SELF-SUPPORTED', conceded_links: 0, challenge_standing: 'SELF-SUPPORTED', challenger_conceded_links: 0 },
    ],
  });
  assert.equal(f1UndefPanel.outcome, 'UNDERDETERMINED', `WALL-15857 F1: raw_text: undefined (${vt}) -> UNDERDETERMINED`);
}

// R2: Non-empty verdict_raw with missing KEYSTONE: line (keyState = null)
const r2Collapsed = ert386('PARTIAL\nDEFENSE STANDING: COLLAPSED\nCHALLENGE STANDING: SELF-SUPPORTED\n', 'sol', {
  verdict_tag: 'PARTIAL',
  defense_standing: 'COLLAPSED',
  conceded_links: 2,
  challenge_standing: 'SELF-SUPPORTED',
  challenger_conceded_links: 0,
});
assert.equal(r2Collapsed.word, 'CHALLENGER WINS', 'R2: non-empty raw missing KEYSTONE + defCollapsed + chalSurvives -> CHALLENGER WINS');
const r2NonCollapsed = ert386('HELD\nDEFENSE STANDING: SELF-SUPPORTED\nCHALLENGE STANDING: SELF-SUPPORTED\n', 'sol', {
  verdict_tag: 'HELD',
  defense_standing: 'SELF-SUPPORTED',
  conceded_links: 0,
  challenge_standing: 'SELF-SUPPORTED',
  challenger_conceded_links: 0,
});
assert.equal(r2NonCollapsed.word, 'UNDERDETERMINED', 'R2: non-empty raw missing KEYSTONE + !defCollapsed -> UNDERDETERMINED');

// R3: Null/undefined counts never coerced to 0 (standing label COLLAPSED still governs)
const r3NullCount = evaluateOption1ChainSurvival({
  verdict: 'PARTIAL',
  defenseStanding: 'COLLAPSED',
  defenderConceded: null,
  challengeStanding: 'SELF-SUPPORTED',
  challengerConceded: null,
  defenderBrokenLinks: 0,
  challengerBrokenLinks: 0,
  keyState: 'STANDS',
});
assert.equal(r3NullCount.word, 'CHALLENGER WINS', 'R3: null counts + COLLAPSED label -> CHALLENGER WINS');
const r3NullChalBoth = evaluateOption1ChainSurvival({
  verdict: 'PARTIAL',
  defenseStanding: 'COLLAPSED',
  defenderConceded: 2,
  challengeStanding: null,
  challengerConceded: null,
  defenderBrokenLinks: 0,
  challengerBrokenLinks: 0,
  keyState: 'STANDS',
});
assert.equal(r3NullChalBoth.word, 'UNDERDETERMINED', 'R3: null challengeStanding + null challengerConceded -> UNDERDETERMINED (never coerced to 0)');

// N1: Numeric count c >= 2 governs even when standing text is stale SELF-SUPPORTED
const n1NumericWins = evaluateOption1ChainSurvival({
  verdict: 'PARTIAL',
  defenseStanding: 'SELF-SUPPORTED',
  defenderConceded: 2,
  challengeStanding: 'PROP-DEPENDENT',
  challengerConceded: 1,
  defenderBrokenLinks: 0,
  challengerBrokenLinks: 0,
  keyState: 'STANDS',
});
assert.equal(n1NumericWins.word, 'CHALLENGER WINS', 'N1: numeric defenderConceded=2 collapses stale SELF-SUPPORTED -> CHALLENGER WINS');

console.log('  G1, G2, C1(a), R2, R3, N1: ALL PASS');
console.log('\nWAVE AT TS32..TS40 27-ROW + SYNTHETIC REPLAY: ALL ASSERTIONS PASSED');
