#!/usr/bin/env node
/**
 * Wave AS (`debate-engine-ts v0.55.0`, Rulings 116, 118, 120) Standalone Clean-Checkout Replay
 *
 * Reads ONLY the git-tracked fixture `supabase/functions/debate-engine-ts/tests/fixtures/wave_as_ts32_ts39_replay.json`
 * (zero dependency on untracked `inputs/`), and verifies:
 *  1. Full 24-row `operational_doc s27` stored-row replay across Live TS32..TS39 (`1464..1487`),
 *     including Run 33 (`1467..1469`), Run 37 (`1480` pre-sweep), Run 38 (`1482..1484` `K-SC` audit),
 *     and Run 39 (`1485..1487` stored vs pre-Commitment-15 reconstruction), with explicit
 *     Wave AR vs Wave AS attribution on every moved seat.
 *  2. `[F1]` Item 2 verification across ALL 4 exact stored Run 39 enforcer rows (`90586`, `90650`,
 *     `90725`, `90730`) via `parseFourLayerWhy`, `isRuleOrCountOnlyL4` (with AND without layers),
 *     and `checkSubstantiveL4Inference`.
 *  3. `[F2]` + Run 39 forensics: TS38 `1482` (`P5: D6 vs C1`) = `0` false `K-SC`, TS38 `1483`/`1484`
 *     = `1` `K-SC` each, TS33 `1469` = `1` `K-SC`, TS39 `deepseek 90752` = `1` `K-SC`, TS39 `qwen4max
 *     msg[8]` `E-4L PASS`, and TS39 `deepseek msg[10]` Gate `G3` 1-to-N OOR `COUNTED -> TOUCHES NO LINK`.
 *
 * Usage:
 *   node --experimental-strip-types tools/replay_wave_as_ts32_ts39.mjs
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { parseFourLayerWhy } from '../supabase/functions/debate-engine-ts/core/enforcer_parse.ts';
import { gateEvaluateReply } from '../supabase/functions/debate-engine-ts/core/gate.ts';
import {
  checkSubstantiveL4Inference,
  isRuleOrCountOnlyL4,
  runDeterministicCureAudit,
} from '../supabase/functions/debate-engine-ts/core/panel_cure_audit.ts';
import { ert386 } from '../supabase/functions/debate-engine-ts/core/panel_pipeline.ts';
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
  'wave_as_ts32_ts39_replay.json',
);

const fixture = JSON.parse(fs.readFileSync(FIXTURE_PATH, 'utf8'));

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

function attributeSeatChange(row, storedWord, waveAsStoredWord, preSweepWord, kscCount, swept) {
  if (swept) {
    return `Wave AS (retires C15 sweep + Ruling 118: ${storedWord} -> ${preSweepWord})`;
  }
  if (kscCount > 0 && /\b(?:BROKEN|WITHDRAWN)\b/i.test(String(row.verdict_raw || '').match(/^KEYSTONE:[^\n]*/im)?.[0] || '')) {
    return `Wave AS (K-SC flags count-only keystone; cure to STANDS -> ${row.defense_standing === 'COLLAPSED' ? 'UNDERDETERMINED' : 'DEFENDER WINS'})`;
  }
  if (storedWord !== waveAsStoredWord) {
    if (String(row.verdict_tag || '').toUpperCase() === 'PARTIAL' && waveAsStoredWord === 'DEFENDER WINS') {
      return 'Wave AS (Ruling 118 PARTIAL non-collapsed -> DEFENDER WINS)';
    }
    return 'Wave AR (Rulings 110/112/113 systematic link-survival scoring)';
  }
  return 'unchanged';
}

console.log('=== PART 1: operational_doc s27 STORED-ROW REPLAY (TS32..TS39, 24 ROWS, ZERO inputs/ DEP) ===');
let totalRows = 0;
for (const runKey of ['TS32', 'TS33', 'TS34', 'TS35', 'TS36', 'TS37', 'TS38', 'TS39']) {
  const rows = fixture.runs[runKey] || [];
  totalRows += rows.length;
  console.log(`\n-- ${runKey} (${rows.length} rows) --`);
  const storedPanelInputs = [];
  const preSweepPanelInputs = [];
  for (const row of rows) {
    const raw = String(row.verdict_raw || '');
    const storedResultLine = (raw.match(/^RESULT:\s*(DEFENDER WINS|CHALLENGER WINS|UNDERDETERMINED)\b/im)?.[1] || 'MISSING').toUpperCase();
    const removed = Number(row.drv_uncured || 0) > 0 || Boolean(row.truncated);
    const ertStored = ert386(raw, row.judge_seat, {
      verdict_tag: row.verdict_tag,
      defense_standing: row.defense_standing,
      challenge_standing: row.challenge_standing,
      conceded_links: row.conceded_links,
      challenger_conceded_links: row.challenger_conceded_links,
    });
    const kscHits = runDeterministicCureAudit(raw, {}).items.filter(i => i.rule === 'K-SC');
    const pre = reconstructPreC15(row);
    const ertPre = ert386(pre.raw, row.judge_seat, {
      verdict_tag: pre.vt,
      defense_standing: row.defense_standing,
      challenge_standing: row.challenge_standing,
      conceded_links: row.conceded_links,
      challenger_conceded_links: row.challenger_conceded_links,
    });
    const attr = attributeSeatChange(row, storedResultLine, ertStored.word, ertPre.word, kscHits.length, pre.swept);
    console.log(
      `  id=${row.id} seat=${row.judge_seat.padEnd(8)} vt=${String(row.verdict_tag).padEnd(7)} ` +
        `dst=${String(row.defense_standing)}(c=${row.conceded_links}) cst=${String(row.challenge_standing)}(c=${row.challenger_conceded_links}) ` +
        `rem=${removed} | stored=${storedResultLine} | WaveAS(stored)=${ertStored.word} | preC15=${ertPre.word} | K-SC=${kscHits.length} | attr=${attr}`,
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
    preSweepPanelInputs.push({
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
  }
  const spStored = runScorePanel({ judgments: storedPanelInputs });
  const spPre = runScorePanel({ judgments: preSweepPanelInputs });
  console.log(
    `  => PANEL stored: ${spStored.outcome} (${spStored.panel_verdict}, ${spStored.panel_split}) | ` +
      `pre-C15 Wave AS: ${spPre.outcome} (${spPre.panel_verdict}, ${spPre.panel_split})`,
  );

  // Hard assertions on the key Wave AS replay invariants
  if (runKey === 'TS33') {
    assert.equal(spStored.panel_verdict, 'UNGRADED', 'TS33 has 2 removed seats (1468, 1469) -> UNGRADED');
    assert.equal(spPre.panel_verdict, 'UNGRADED', 'TS33 pre-C15 remains UNGRADED (only 1 seated seat 1467)');
    assert.equal(storedPanelInputs.find(x => x.seat === 'chatgpt').engine_result_word, 'CHALLENGER WINS');
    assert.equal(preSweepPanelInputs.find(x => x.seat === 'chatgpt').engine_result_word, 'DEFENDER WINS');
  }
  if (runKey === 'TS37') {
    assert.equal(spStored.outcome, 'UNDERDETERMINED');
    assert.equal(spPre.outcome, 'DEFENDER PREVAILS', 'TS37 pre-C15 (1480 restored) -> 2-0-1 DEFENDER PREVAILS');
  }
  if (runKey === 'TS38') {
    assert.equal(spStored.outcome, 'CHALLENGER PREVAILS');
    const k1482 = runDeterministicCureAudit(rows.find(r => r.id === 1482).verdict_raw, {}).items.filter(i => i.rule === 'K-SC');
    const k1483 = runDeterministicCureAudit(rows.find(r => r.id === 1483).verdict_raw, {}).items.filter(i => i.rule === 'K-SC');
    const k1484 = runDeterministicCureAudit(rows.find(r => r.id === 1484).verdict_raw, {}).items.filter(i => i.rule === 'K-SC');
    assert.equal(k1482.length, 0, 'F2: TS38 1482 (P5: D6 vs C1 DEFENDER LINK BROKEN) must have 0 false K-SC');
    assert.equal(k1483.length, 1, 'TS38 1483 count-only KEYSTONE D6 BROKEN must trigger 1 K-SC');
    assert.equal(k1484.length, 1, 'TS38 1484 count-only KEYSTONE D6 WITHDRAWN must trigger 1 K-SC');
  }
  if (runKey === 'TS39') {
    assert.equal(spPre.outcome, 'DEFENDER PREVAILS', 'TS39 pre-C15 Wave AS -> DEFENDER PREVAILS 2-1');
    assert.equal(spPre.panel_split, '2-1');
  }
}
assert.equal(totalRows, 24, 'Expected exact 24 judgment rows across TS32..TS39');

console.log('\n=== PART 2: [F1] EXACT STORED RUN 39 ENFORCER ROWS (90586, 90650, 90725, 90730) ===');
for (const row of fixture.r39_enforcer_rows) {
  const parsed = parseFourLayerWhy(row.response_line);
  const noL = isRuleOrCountOnlyL4(parsed.l4);
  const withL = isRuleOrCountOnlyL4(parsed.l4, parsed);
  const subNoL = checkSubstantiveL4Inference(parsed.l4, 2);
  const subWithL = checkSubstantiveL4Inference(parsed.l4, 2, parsed);
  console.log(`  id=${row.id} (${row.seat} ${row.rule}): noL=${noL.matched}/${subNoL.ok} withL=${withL.matched}/${subWithL.ok}`);
  assert.equal(noL.matched, true, `F1 row ${row.id} must match isRuleOrCountOnlyL4 (no layers)`);
  assert.equal(withL.matched, true, `F1 row ${row.id} must match isRuleOrCountOnlyL4 (with layers)`);
  assert.equal(subNoL.ok, false, `F1 row ${row.id} must fail checkSubstantiveL4Inference (no layers)`);
  assert.equal(subWithL.ok, false, `F1 row ${row.id} must fail checkSubstantiveL4Inference (with layers)`);
}

console.log('\n=== PART 3: RUN 39 FORENSICS (qwen4max msg[8], deepseek G3 + 90752 K-SC) ===');
const qParsed = parseFourLayerWhy(fixture.r39_forensics.qwen4max_msg8);
assert.equal(qParsed.l4Blocks.length, 1);
assert.equal(qParsed.l4.length, 100);
assert.equal(checkSubstantiveL4Inference(qParsed.l4, 2, qParsed).ok, true);
console.log(`  qwen4max msg[8]: l4Blocks=1 len=${qParsed.l4.length} E-4L=PASS`);

const dsKsc = runDeterministicCureAudit(fixture.r39_forensics.deepseek_raw_text, {}).items.filter(i => i.rule === 'K-SC');
assert.equal(dsKsc.length, 1);
console.log(`  deepseek 90752 K-SC: hits=${dsKsc.length} PASS`);

const gEval = gateEvaluateReply(
  fixture.r39_forensics.deepseek_raw_text,
  fixture.r39_forensics.deepseek_gate_items,
  fixture.r39_forensics.deepseek_msg10,
  {},
);
const g3 = gEval.res.find(r => r.gid === 'G3');
assert.equal(g3?.cured, true);
const remCounted = String(gEval.T1 || '').split('\n').filter(l => /^\s*DEFENDER\s*\|\s*\[?CR4\]?\s*\|.*COUNTED/i.test(l));
assert.equal(remCounted.length, 0);
console.log(`  deepseek Gate G3: cured=${g3?.cured} remaining_OOR_COUNTED=${remCounted.length} PASS`);

console.log('\nALL WAVE AS TS32..TS39 REPLAY ASSERTIONS PASSED (0 inputs/ dependency).');
