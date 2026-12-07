#!/usr/bin/env node
/**
 * Standalone Offline 4-Run Replay & Control Harness for WALL-14520 / v0.12.1 r2 (F4).
 *
 * Loads ONLY committed stored round fixtures from:
 *   supabase/functions/debate-engine-ts/tests/fixtures/wall14520_4runs/
 *
 * Exercises:
 *   1. Four stored debate runs (45685, 45808, TS1, TS2) across live-audited D3..D4
 *      and full Oracle D1..D4 using checkPlyRequiredVerses, checkSynerchomai4b,
 *      isMatt118SpiritOriginBlock, and evaluateOracleRequiredVerseResend.
 *   2. Control 1 (F1): All 30 compaction guards INCLUDING Guard 8 paired with
 *      non-DG-8 served sights [140, 1579] -> MUST yield 0 rules and 0 4a/4b/4c leaks.
 *   3. Control 2 (F2): Volunteered ANSWER: 1 Corinthians 7:5 when opponent never
 *      pressed 1 Corinthians 7:5 -> MUST yield 0 findings on 4b while
 *      checkSynerchomai4b flags 4b-1cor75; pressing 1 Corinthians 7:5 fires 4b.
 *   4. Control 3 (Rulings 382/383): oracle: false across all 4 runs (D3/D4/C3/C4)
 *      -> MUST yield 0 findings, 0 synerchomai_4b flags, and resend: false.
 *
 * Strictly offline: zero network calls, zero DB writes, zero untracked paths.
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  WALL_14431_REQ_2C,
  WALL_14431_REQ_3C,
  buildWall14520RequiredVerseRules,
  checkPlyRequiredVerses,
  checkSynerchomai4b,
  evaluateOracleRequiredVerseResend,
  isMatt118SpiritOriginBlock,
  parsePlyAnswerBlocks,
} from '../supabase/functions/debate-engine-ts/core/round_audit.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');
const FIXTURE_DIR = path.join(
  REPO_ROOT,
  'supabase/functions/debate-engine-ts/tests/fixtures/wall14520_4runs',
);

const ALL_30_COMPACTION_GUARDS = [
  1, 2, 3, 5, 6, 8, 12, 14, 15, 16,
  17, 18, 19, 20, 21, 22, 51, 56, 57, 59,
  60, 61, 67, 68, 70, 71, 72, 73, 74, 77,
];

const NON_DG8_SIGHT_IDS = [140, 1579];

const RUN_SPECS = [
  {
    label: '45685',
    file: 'run_45685_rounds.json',
    expectedD34: { blocks: 84, '3c': 2, '4a': 0, '4b': 0, '4c': 4, syn: 4 },
    expectedD14Blocks: 95,
  },
  {
    label: '45808',
    file: 'run_45808_rounds.json',
    expectedD34: { blocks: 12, '3c': 0, '4a': 0, '4b': 0, '4c': 2, syn: 2 },
    expectedD14Blocks: 19,
  },
  {
    label: 'TS1',
    file: 'run_ts1_rounds.json',
    expectedD34: { blocks: 68, '3c': 3, '4a': 3, '4b': 0, '4c': 3, syn: 2 },
    expectedD14Blocks: 75,
  },
  {
    label: 'TS2',
    file: 'run_ts2_rounds.json',
    expectedD34: { blocks: 48, '3c': 1, '4a': 1, '4b': 1, '4c': 2, syn: 0 },
    expectedD14Blocks: 55,
  },
];

const failures = [];

function assertEq(name, actual, expected) {
  if (actual !== expected) {
    failures.push(`${name}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
  }
}

function assertTrue(name, cond, detail = '') {
  if (!cond) {
    failures.push(`${name}: assertion failed${detail ? ` (${detail})` : ''}`);
  }
}

function countByRule(findings) {
  const counts = { '2c': 0, '3c': 0, '4a': 0, '4b': 0, '4c': 0 };
  for (const f of findings) {
    if (Object.prototype.hasOwnProperty.call(counts, f.rule)) {
      counts[f.rule] += 1;
    }
  }
  return counts;
}

function sha256_16(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex').slice(0, 16);
}

console.log('# WALL-14520 4-Run Stored Replay & Control Receipt (v0.12.1 r2)\n');

const loadedRuns = [];
for (const spec of RUN_SPECS) {
  const fullPath = path.join(FIXTURE_DIR, spec.file);
  const rawBuf = fs.readFileSync(fullPath);
  const data = JSON.parse(rawBuf.toString('utf8'));
  loadedRuns.push({
    spec,
    data,
    bytes: rawBuf.length,
    sha16: sha256_16(rawBuf),
  });
}

console.log('## 1. Committed Fixtures Loaded\n');
console.log('| Run | Fixture File | Token | Bytes | sha256_16 | Served Sights |');
console.log('| --- | --- | --- | ---: | --- | ---: |');
for (const item of loadedRuns) {
  console.log(
    `| ${item.spec.label} | ${item.spec.file} | ${item.data.run_token} | ${item.bytes} | ${item.sha16} | ${(item.data.served_sight_ids || []).length} |`,
  );
}
console.log('');

console.log('## 2. Four-Run Replay Matrix (D3..D4 Live-Audited & D1..D4 All Oracle Rounds)\n');
console.log('| Run | Scope | Blocks | M1:18 Spirit | 2c | 3c | 4a | 4b | 4c | syn4b | Resend |');
console.log('| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |');

const hitDetails = [];

for (const { spec, data } of loadedRuns) {
  const sights = data.served_sight_ids || [];
  // Matches orchestrator/stages_rounds.ts:870 (D3 and D4 both pass [DR1, DR2, DR3] = Challenger R1..R3)
  const oppForD34 = [data.challenger_r1, data.challenger_r2, data.challenger_r3];

  // Live-audited D3 + D4 via evaluateOracleRequiredVerseResend
  const resD3 = evaluateOracleRequiredVerseResend(data.defender_r3, {
    round: 'D3',
    oracle: true,
    oppRounds: oppForD34,
    servedGuardNums: ALL_30_COMPACTION_GUARDS,
    servedSightIds: sights,
  });
  const resD4 = evaluateOracleRequiredVerseResend(data.defender_r4, {
    round: 'D4',
    oracle: true,
    oppRounds: oppForD34,
    servedGuardNums: ALL_30_COMPACTION_GUARDS,
    servedSightIds: sights,
  });

  assertEq(`${spec.label} D3 resend default`, resD3.resend, false);
  assertEq(`${spec.label} D3 list_only default`, resD3.list_only, true);
  assertEq(`${spec.label} D4 resend default`, resD4.resend, false);
  assertEq(`${spec.label} D4 list_only default`, resD4.list_only, true);

  const d3Blocks = parsePlyAnswerBlocks(data.defender_r3);
  const d4Blocks = parsePlyAnswerBlocks(data.defender_r4);
  const d34Blocks = [...d3Blocks, ...d4Blocks];
  const d34Spirit = d34Blocks.filter(
    b => b.ref === 'Matthew 1:18' && isMatt118SpiritOriginBlock(b),
  ).length;
  const d34Findings = [
    ...resD3.findings.map(f => ({ ...f, round: 'D3' })),
    ...resD4.findings.map(f => ({ ...f, round: 'D4' })),
  ];
  const d34Syn = [
    ...resD3.synerchomai_4b.map(s => ({ ...s, round: 'D3' })),
    ...resD4.synerchomai_4b.map(s => ({ ...s, round: 'D4' })),
  ];
  const d34Counts = countByRule(d34Findings);

  assertEq(`${spec.label} D3..D4 blocks`, d34Blocks.length, spec.expectedD34.blocks);
  assertEq(`${spec.label} D3..D4 3c`, d34Counts['3c'], spec.expectedD34['3c']);
  assertEq(`${spec.label} D3..D4 4a`, d34Counts['4a'], spec.expectedD34['4a']);
  assertEq(`${spec.label} D3..D4 4b`, d34Counts['4b'], spec.expectedD34['4b']);
  assertEq(`${spec.label} D3..D4 4c`, d34Counts['4c'], spec.expectedD34['4c']);
  assertEq(`${spec.label} D3..D4 syn4b`, d34Syn.length, spec.expectedD34.syn);

  console.log(
    `| ${spec.label} | D3..D4 | ${d34Blocks.length} | ${d34Spirit} | ${d34Counts['2c']} | ${d34Counts['3c']} | ${d34Counts['4a']} | ${d34Counts['4b']} | ${d34Counts['4c']} | ${d34Syn.length} | ${resD3.resend || resD4.resend} |`,
  );

  // Full Oracle D1..D4 sweep using direct checkPlyRequiredVerses + checkSynerchomai4b
  const dRounds = [
    { round: 'D1', text: data.defender_r1, opp: [], base: [WALL_14431_REQ_3C] },
    { round: 'D2', text: data.defender_r2, opp: [data.challenger_r1], base: [WALL_14431_REQ_3C] },
    { round: 'D3', text: data.defender_r3, opp: oppForD34, base: [WALL_14431_REQ_3C] },
    { round: 'D4', text: data.defender_r4, opp: oppForD34, base: [WALL_14431_REQ_2C, WALL_14431_REQ_3C] },
  ];
  let d14BlockCount = 0;
  let d14Spirit = 0;
  const d14Findings = [];
  const d14Syn = [];
  for (const r of dRounds) {
    const blks = parsePlyAnswerBlocks(r.text);
    d14BlockCount += blks.length;
    d14Spirit += blks.filter(
      b => b.ref === 'Matthew 1:18' && isMatt118SpiritOriginBlock(b),
    ).length;
    const wRules = buildWall14520RequiredVerseRules({
      servedGuardNums: ALL_30_COMPACTION_GUARDS,
      servedSightIds: sights,
      oppRounds: r.opp,
    });
    const fnds = checkPlyRequiredVerses(r.text, [...r.base, ...wRules]);
    const syns = checkSynerchomai4b(r.text, r.opp);
    for (const f of fnds) d14Findings.push({ ...f, round: r.round });
    for (const s of syns) d14Syn.push({ ...s, round: r.round });
  }
  const d14Counts = countByRule(d14Findings);
  assertEq(`${spec.label} D1..D4 blocks`, d14BlockCount, spec.expectedD14Blocks);

  console.log(
    `| ${spec.label} | D1..D4 | ${d14BlockCount} | ${d14Spirit} | ${d14Counts['2c']} | ${d14Counts['3c']} | ${d14Counts['4a']} | ${d14Counts['4b']} | ${d14Counts['4c']} | ${d14Syn.length} | false |`,
  );

  for (const f of d34Findings) {
    hitDetails.push(
      `- ${spec.label} ${f.round} [${f.rule}] ${f.ref}: missing [${(f.missing || []).join(', ')}]`,
    );
  }
  for (const s of d34Syn) {
    const extra = s.missing && s.missing.length > 0 ? `missing [${s.missing.join(', ')}]` : s.detail;
    hitDetails.push(`- ${spec.label} ${s.round} [${s.rule}] ${s.ref}: ${extra}`);
  }
}

console.log('\n## 3. D3..D4 Itemized Findings\n');
for (const line of hitDetails) {
  console.log(line);
}

// ============================================================================
// Control 1 (F1): All 30 Compaction Guards (incl. Guard 8) + Non-DG-8 Sights
// ============================================================================
const ctrl1Rules = buildWall14520RequiredVerseRules({
  servedGuardNums: ALL_30_COMPACTION_GUARDS,
  servedSightIds: NON_DG8_SIGHT_IDS,
  oppRounds: ['PRESSED WITH: Matthew 1:25 and 1 Corinthians 7:5.'],
});
assertEq('Control 1 (F1) rule count with 30 compaction guards + non-DG-8 sights [140, 1579]', ctrl1Rules.length, 0);

let ctrl1Wall14520Leaks = 0;
for (const { spec, data } of loadedRuns) {
  const oppForD34 = [data.challenger_r1, data.challenger_r2, data.challenger_r3];
  const r3 = evaluateOracleRequiredVerseResend(data.defender_r3, {
    round: 'D3',
    oracle: true,
    oppRounds: oppForD34,
    servedGuardNums: ALL_30_COMPACTION_GUARDS,
    servedSightIds: NON_DG8_SIGHT_IDS,
  });
  const r4 = evaluateOracleRequiredVerseResend(data.defender_r4, {
    round: 'D4',
    oracle: true,
    oppRounds: oppForD34,
    servedGuardNums: ALL_30_COMPACTION_GUARDS,
    servedSightIds: NON_DG8_SIGHT_IDS,
  });
  const leaked = [...r3.findings, ...r4.findings].filter(
    f => f.rule === '4a' || f.rule === '4b' || f.rule === '4c',
  );
  ctrl1Wall14520Leaks += leaked.length;
  assertEq(`Control 1 (F1) ${spec.label} 4a/4b/4c leaks`, leaked.length, 0);
}

// ============================================================================
// Control 2 (F2): Volunteered 1 Corinthians 7:5 Without Opponent Press
// ============================================================================
const volunteered1Cor75Text = [
  'ANSWER: 1 Corinthians 7:5 -- D4',
  '[L1] 1 Corinthians 7:5: "Defraud ye not one the other, except it be with consent for a time, that ye may give yourselves to fasting and prayer; and come together again, that Satan tempt you not for your incontinency."',
  '[L2] The Greek verb synerchomai (G4905) means to convene; compare Acts 11:12, Acts 21:22, 1 Corinthians 11:34, and 1 Corinthians 14:26.',
  '[L4] Therefore come together again in 1 Corinthians 7:5 is reunion after a consented time apart.',
].join('\n');

const dg8CoreSights = [32, 519, 1822, 1829];

const ctrl2Unpressed = evaluateOracleRequiredVerseResend(volunteered1Cor75Text, {
  round: 'D4',
  oracle: true,
  oppRounds: ['PRESSED WITH: Matthew 1:18 and Matthew 1:25 only.'],
  servedGuardNums: ALL_30_COMPACTION_GUARDS,
  servedSightIds: dg8CoreSights,
});
const ctrl2Unpressed4b = ctrl2Unpressed.findings.filter(f => f.rule === '4b');
const ctrl2VolunteeredSyn = ctrl2Unpressed.synerchomai_4b.filter(s => s.rule === '4b-1cor75');
assertEq('Control 2 (F2) unpressed 1 Cor 7:5 4b findings', ctrl2Unpressed4b.length, 0);
assertTrue(
  'Control 2 (F2) checkSynerchomai4b flags volunteered 4b-1cor75',
  ctrl2VolunteeredSyn.length >= 1,
  `got ${ctrl2VolunteeredSyn.length}`,
);

const ctrl2Pressed = evaluateOracleRequiredVerseResend(volunteered1Cor75Text, {
  round: 'D4',
  oracle: true,
  oppRounds: ['PRESSED WITH: 1 Corinthians 7:5 -- come together again.'],
  servedGuardNums: ALL_30_COMPACTION_GUARDS,
  servedSightIds: dg8CoreSights,
});
const ctrl2Pressed4b = ctrl2Pressed.findings.filter(f => f.rule === '4b');
const ctrl2PressedVolSyn = ctrl2Pressed.synerchomai_4b.filter(s => s.rule === '4b-1cor75');
assertEq('Control 2 (F2) pressed 1 Cor 7:5 4b findings', ctrl2Pressed4b.length, 1);
assertTrue(
  'Control 2 (F2) pressed 1 Cor 7:5 flags missing Mark 3:20',
  ctrl2Pressed4b.length === 1 && ctrl2Pressed4b[0].missing.includes('Mark 3:20'),
  `missing=${JSON.stringify(ctrl2Pressed4b[0]?.missing)}`,
);
assertEq('Control 2 (F2) pressed 1 Cor 7:5 has 0 volunteered 4b-1cor75 flags', ctrl2PressedVolSyn.length, 0);

// ============================================================================
// Control 3 (Rulings 382/383): Plain Challenger Control (oracle: false)
// ============================================================================
let ctrl3Leaks = 0;
let ctrl3Checks = 0;
for (const { spec, data } of loadedRuns) {
  const sights = data.served_sight_ids || [];
  const oppForD34 = [data.challenger_r1, data.challenger_r2, data.challenger_r3];
  const defR13 = [data.defender_r1, data.defender_r2, data.defender_r3];
  const targets = [
    { label: 'D3', round: 'D3', text: data.defender_r3, opp: oppForD34 },
    { label: 'D4', round: 'D4', text: data.defender_r4, opp: oppForD34 },
    { label: 'C3', round: 'D3', text: data.challenger_r3, opp: defR13 },
    { label: 'C4', round: 'D4', text: data.challenger_r4, opp: [...defR13, data.defender_r4] },
  ];
  for (const t of targets) {
    ctrl3Checks += 1;
    const res = evaluateOracleRequiredVerseResend(t.text, {
      round: t.round,
      oracle: false,
      oppRounds: t.opp,
      servedGuardNums: ALL_30_COMPACTION_GUARDS,
      servedSightIds: sights,
    });
    const leaks = res.findings.length + res.req_list.length + res.synerchomai_4b.length + (res.resend ? 1 : 0);
    ctrl3Leaks += leaks;
    assertEq(`Control 3 (382/383) ${spec.label} ${t.label} oracle:false leaks`, leaks, 0);
  }
}

console.log('\n## 4. Mandatory Controls\n');
console.log('| Control | Measured Result | Status |');
console.log('| --- | --- | --- |');
console.log(
  `| F1 (30 compaction guards incl. Guard 8 + non-DG-8 sights [140, 1579]) | rules=${ctrl1Rules.length}, 4a/4b/4c leaks=${ctrl1Wall14520Leaks} across 4 runs | ${ctrl1Rules.length === 0 && ctrl1Wall14520Leaks === 0 ? 'PASS' : 'FAIL'} |`,
);
console.log(
  `| F2 (volunteered 1 Cor 7:5 unpressed vs pressed) | unpressed 4b=${ctrl2Unpressed4b.length} (syn4b-1cor75=${ctrl2VolunteeredSyn.length}); pressed 4b=${ctrl2Pressed4b.length} (missing=${(ctrl2Pressed4b[0]?.missing || []).join(',')}) | ${ctrl2Unpressed4b.length === 0 && ctrl2VolunteeredSyn.length >= 1 && ctrl2Pressed4b.length === 1 && ctrl2PressedVolSyn.length === 0 ? 'PASS' : 'FAIL'} |`,
);
console.log(
  `| Rulings 382/383 (oracle: false across 4 runs D3/D4/C3/C4) | checks=${ctrl3Checks}, leaks=${ctrl3Leaks} | ${ctrl3Leaks === 0 ? 'PASS' : 'FAIL'} |`,
);
console.log('');

if (failures.length > 0) {
  console.error(`OVERALL REPLAY STATUS: FAIL (${failures.length} failure(s))`);
  for (const f of failures) {
    console.error(`  FAIL: ${f}`);
  }
  process.exit(1);
}

console.log('OVERALL REPLAY STATUS: PASS (4/4 runs verified, 3/3 controls verified, 0 leaks)');
process.exit(0);
