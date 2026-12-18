/**
 * Wave BC (`debate-engine-ts v0.65.0`) Verification Suite (`Ruling 129` fast targeted suite)
 *
 * Covers:
 *  1. `BUG-R51-1` (`core/panel_pipeline.ts`): `sumT === N` permuted `ANSWER CHECK:` alignment
 *     - Real stored TS51 `1518 qwen4max`: recovers `P2 (D2 vs C3) CHAL 2/2` & `P5 (D5 vs C2) CHAL 0/2`,
 *       strips false superseded tags on P2/P5, preserves P1/P4 `2/2` + `DEF 30/31` + `CHAL 10/12`, idempotent.
 *     - Pre-send-back TS51 `1518 qwen4max` reconstruction: updates ONLY P1 (`1/2 -> 2/2`) & P4 (`1/2 -> 2/2`).
 *     - Real stored TS51 `1519 sol`, `1520 chatgpt`, AND TS50 `1515/1516/1517`: 0 regressions.
 *     - Synthetic arbitrary non-link permutation (bitmask DP path) & zero-verse tie fallback to identity slice.
 *  2. `BUG-R51-2` (`core/cure.ts` + `core/panel_cure_audit.ts`): premise/header boundary guards on `[L4]` spans
 *     - Real stored TS51 `1519 sol` pre-cure `L17` (`enforcer_log #95678`): `extractLineL4Spans` stops before
 *       `Premise 4:` (`0` spans > 130c), `runDeterministicCureAudit` emits `0` `K-L4LEN` on `L17`, and
 *       `runRechk2024` emits `0` false `K-RECHK` flags on Premises 4 & 5.
 *     - Synthetic multi-premise `K-L4LEN` cure splice (both direct `raw` and `rawL4SpanRe` curly-quote fallback):
 *       replaces ONLY Premise 3's `[L4]` and preserves Premises 4 & 5 100% intact.
 *     - `; Premise`, `RULING --`, `CONCEDED LINKS:` boundaries + single-premise normal `K-L4LEN` still caught.
 *  3. `BUG-R51-3` (`orchestrator/stages_rounds.ts`): fail-closed timeout/error `call_costs` entry on
 *     `stageMidDebateGrants` (`MID_DEBATE_GRANTS_R2`/`R3`) + `buildDebateRowTokensPayload` `run_cost_usd` safety.
 *  4. `SERVICE_VERSION === '0.65.0'` + `44/44` Vercel mirror byte-parity.
 */

import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { SERVICE_VERSION } from '../core/contracts.ts';
import { extractLineL4Spans, L4_MAX_CHARS, rewriteVerdictSummary } from '../core/cure.ts';
import {
  applyCureReplyEdits,
  auditPostRecomputeContradictions,
  runDeterministicCureAudit,
  runRechk2024,
} from '../core/panel_cure_audit.ts';
import { syncPostSendBackJudgmentLines } from '../core/panel_pipeline.ts';
import { stageMidDebateGrants } from '../orchestrator/stages_rounds.ts';
import { buildDebateRowTokensPayload } from '../orchestrator/transports.ts';
import type { DebateCheckpoint, OrchestratorTransports } from '../orchestrator/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '../../../..');
const ENG = path.join(ROOT, 'supabase', 'functions', 'debate-engine-ts');
const VERCEL_ENG = path.join(ROOT, 'vercel-dashboard', 'engine');

const ts51Dir = path.join(ROOT, 'inputs', 'run_ts51');
const qwen1518 = fs.readFileSync(path.join(ts51Dir, 'judgment_1518_qwen4max.txt'), 'utf8');
const sol1519 = fs.readFileSync(path.join(ts51Dir, 'judgment_1519_sol.txt'), 'utf8');
const terra1520 = fs.readFileSync(path.join(ts51Dir, 'judgment_1520_chatgpt.txt'), 'utf8');
const ts51EnfLog = JSON.parse(fs.readFileSync(path.join(ts51Dir, 'debate_enforcer_log.json'), 'utf8')) as Array<{
  id: number;
  rule: string;
  flagged_line?: string;
  response_line?: string;
}>;
const ts50Judgments = JSON.parse(
  fs.readFileSync(path.join(ROOT, 'inputs', 'run_ts50', 'debate_judgments.json'), 'utf8'),
) as Array<{ id: number; verdict_raw: string; verdict_tag: string }>;

let passed = 0;
async function runTest(name: string, fn: () => void | Promise<void>) {
  await fn();
  passed++;
  console.log(`PASS [${passed}]: ${name}`);
}

await runTest('BC-1 (SERVICE_VERSION >= 0.65.0 + 44/44 byte-identical Vercel mirrors)', () => {
  assert.match(SERVICE_VERSION, /^0\.(?:6[5-9]|[7-9]\d+)\.\d+$/);
  const walkTs = (dir: string, base = dir): string[] => {
    const out: string[] = [];
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) {
        if (ent.name === 'tests' || ent.name === 'node_modules') continue;
        out.push(...walkTs(full, base));
      } else if (ent.name.endsWith('.ts')) {
        out.push(path.relative(base, full).replace(/\\/g, '/'));
      }
    }
    return out.sort();
  };
  const srcFiles = walkTs(ENG);
  const dstFiles = walkTs(VERCEL_ENG);
  assert.equal(srcFiles.length, 44, `Expected 44 runtime TS files, got ${srcFiles.length}`);
  assert.deepEqual(dstFiles, srcFiles, 'Vercel mirror file list must match 1:1');
  for (const rel of srcFiles) {
    const h1 = crypto.createHash('sha256').update(fs.readFileSync(path.join(ENG, rel))).digest('hex');
    const h2 = crypto.createHash('sha256').update(fs.readFileSync(path.join(VERCEL_ENG, rel))).digest('hex');
    assert.equal(h2, h1, `Mirror drift on ${rel}`);
  }
});

await runTest('BC-2 (BUG-R51-1 on REAL TS51 1518 Qwen: recovers P2 CHAL 2/2 & P5 CHAL 0/2, both stored & pre-SB replay)', () => {
  // 2a. Stored TS51 1518 recovery (had corrupted P2 0/2 and P5 2/2 from v0.64.0)
  const synced1 = syncPostSendBackJudgmentLines(qwen1518, {
    origVerdict: 'BROKEN',
    syncStandingAndResult: true,
  });
  const lines1 = synced1.text.split('\n');
  const pLine = (n: number) => lines1.find(l => new RegExp(`^P${n}\\s*\\(`, 'i').test(l.trim())) || '';
  const tt = lines1.find(l => /^TALLY\s+TOTAL:/i.test(l.trim())) || '';

  assert.ok(pLine(1).includes('DEF 4/4 MEETS, CHAL 2/2 MEETS'), `P1 drifted: ${pLine(1)}`);
  assert.ok(pLine(1).includes('[superseded original CHAL 1/2 MEETS after send-back recompute (pkgRCD)]'), `P1 lost legit 1/2 tag: ${pLine(1)}`);
  assert.ok(pLine(2).includes('DEF 4/4 MEETS, CHAL 2/2 MEETS'), `P2 must recover to CHAL 2/2: ${pLine(2)}`);
  assert.ok(!pLine(2).includes('superseded original CHAL'), `P2 false superseded CHAL tag must be stripped: ${pLine(2)}`);
  assert.ok(pLine(3).includes('DEF 4/4 MEETS, CHAL 2/2 MEETS'), `P3 drifted: ${pLine(3)}`);
  assert.ok(pLine(4).includes('DEF 6/6 MEETS, CHAL 2/2 MEETS'), `P4 drifted: ${pLine(4)}`);
  assert.ok(pLine(4).includes('[superseded original CHAL 1/2 MEETS after send-back recompute (pkgRCD)]'), `P4 lost legit 1/2 tag: ${pLine(4)}`);
  assert.ok(pLine(5).includes('DEF 5/5 MEETS, CHAL 0/2 MEETS'), `P5 must recover to CHAL 0/2: ${pLine(5)}`);
  assert.ok(!pLine(5).includes('superseded original CHAL'), `P5 false superseded CHAL tag must be stripped: ${pLine(5)}`);
  assert.ok(pLine(6).includes('DEF 7/8 MEETS, CHAL 2/2 MEETS'), `P6 drifted: ${pLine(6)}`);
  assert.ok(
    tt.includes('DEF 30/31 MEETS (1 MISSES, 0 FAILS) | CHAL 10/12 MEETS (2 MISSES, 0 FAILS)'),
    `TALLY TOTAL drifted: ${tt}`,
  );

  // Strictly idempotent on 2nd pass
  const synced2 = syncPostSendBackJudgmentLines(synced1.text, {
    origVerdict: 'BROKEN',
    syncStandingAndResult: true,
  });
  assert.equal(synced2.text, synced1.text, 'TS51 1518 sync must be idempotent');

  // 2b. Clean pre-send-back reconstruction (P1=1/2, P2=2/2, P4=1/2, P5=0/2, no CHAL superseded tags)
  const preSb = qwen1518
    .replace(
      /^(P1 \(D1 vs C6\):[^\n]*)CHAL 2\/2 MEETS([^\n]*?)\s*\[superseded original CHAL 1\/2 MEETS after send-back recompute \(pkgRCD\)\]/m,
      '$1CHAL 1/2 MEETS$2',
    )
    .replace(
      /^(P2 \(D2 vs C3\):[^\n]*)CHAL 0\/2 MEETS([^\n]*?)\s*\[superseded original CHAL 2\/2 MEETS after send-back recompute \(pkgRCD\)\]/m,
      '$1CHAL 2/2 MEETS$2',
    )
    .replace(
      /^(P4 \(D4 vs C4\):[^\n]*)CHAL 2\/2 MEETS([^\n]*?)\s*\[superseded original CHAL 1\/2 MEETS after send-back recompute \(pkgRCD\)\]/m,
      '$1CHAL 1/2 MEETS$2',
    )
    .replace(
      /^(P5 \(D5 vs C2\):[^\n]*)CHAL 2\/2 MEETS([^\n]*?)\s*\[superseded original CHAL 0\/2 MEETS after send-back recompute \(pkgRCD\)\]/m,
      '$1CHAL 0/2 MEETS$2',
    );
  const preSynced = syncPostSendBackJudgmentLines(preSb, {
    origVerdict: 'BROKEN',
    syncStandingAndResult: true,
  });
  const preLines = preSynced.text.split('\n');
  const preP = (n: number) => preLines.find(l => new RegExp(`^P${n}\\s*\\(`, 'i').test(l.trim())) || '';
  assert.ok(preP(1).includes('CHAL 2/2 MEETS') && preP(1).includes('superseded original CHAL 1/2 MEETS'));
  assert.ok(preP(2).includes('CHAL 2/2 MEETS') && !preP(2).includes('superseded original CHAL'));
  assert.ok(preP(4).includes('CHAL 2/2 MEETS') && preP(4).includes('superseded original CHAL 1/2 MEETS'));
  assert.ok(preP(5).includes('CHAL 0/2 MEETS') && !preP(5).includes('superseded original CHAL'));
});

await runTest('BC-3 (BUG-R51-1 zero regressions on TS51 1519/1520 & TS50 1515/1516/1517 + synthetic DP & tie fallback)', () => {
  // Real TS51 1519 Sol & 1520 Terra
  for (const [label, raw] of [
    ['TS51 1519 sol', sol1519],
    ['TS51 1520 terra', terra1520],
  ] as const) {
    const s1 = syncPostSendBackJudgmentLines(raw, { origVerdict: 'BROKEN', syncStandingAndResult: true });
    const s2 = syncPostSendBackJudgmentLines(s1.text, { origVerdict: 'BROKEN', syncStandingAndResult: true });
    assert.equal(s2.text, s1.text, `${label} must be idempotent`);
    const tt = s1.text.split('\n').find(l => /^TALLY\s+TOTAL:/i.test(l.trim())) || '';
    assert.ok(tt.includes('DEF 31/31 MEETS') && tt.includes('CHAL 12/12 MEETS'), `${label} TALLY TOTAL drifted: ${tt}`);
  }

  // Real TS50 1515/1516/1517
  for (const [id, pRe, expected] of [
    [1515, /^P5\s*\(D6 vs C6\)/i, 'DEF 6/8 MEETS, CHAL 2/2 MEETS'],
    [1516, /^P5\s*\(D6 vs C5\)/i, 'DEF 6/8 MEETS, CHAL 2/2 MEETS'],
    [1517, /^P6\s*\(D6 vs C6\)/i, 'DEF 6/8 MEETS, CHAL 2/2 MEETS'],
  ] as const) {
    const row = ts50Judgments.find(j => j.id === id);
    assert.ok(row, `TS50 ${id} missing`);
    const s = syncPostSendBackJudgmentLines(row.verdict_raw, { origVerdict: row.verdict_tag, syncStandingAndResult: true });
    const pl = s.text.split('\n').find(l => pRe.test(l.trim())) || '';
    const tt = s.text.split('\n').find(l => /^TALLY\s+TOTAL:/i.test(l.trim())) || '';
    assert.ok(pl.includes(expected), `TS50 ${id} point drifted: ${pl}`);
    assert.ok(tt.includes('DEF 28/30 MEETS') && tt.includes('CHAL 12/12 MEETS'), `TS50 ${id} TALLY drifted: ${tt}`);
  }

  // Synthetic arbitrary non-link permutation (DP path with unequal block sizes: 2 and 3, P1=C1, P2=C2 but AC emitted in C2, C1 order)
  const synPerm = [
    'P1: D1 vs C1 -- [L1] John 3:6 -- [L3] Matthew 1:20',
    'P2: D2 vs C2 -- [L1] Hebrews 7:14 -- [L3] Numbers 1:2, Acts 2:30',
    'ANSWER CHECK: Hebrews 7:14 -- [DR3] -- MEANS: "x" -- ANSWER: "y" -- MISSES',
    'ANSWER CHECK: Numbers 1:2 -- [DR3] -- MEANS: "x" -- ANSWER: "y" -- MISSES',
    'ANSWER CHECK: Acts 2:30 -- [DR3] -- MEANS: "x" -- ANSWER: "y" -- MEETS',
    'ANSWER CHECK: John 3:6 -- [DR3] -- MEANS: "x" -- ANSWER: "y" -- MEETS',
    'ANSWER CHECK: Matthew 1:20 -- [DR3] -- MEANS: "x" -- ANSWER: "y" -- MEETS',
    'LINK TALLY',
    'P1 (D1 vs C1): SPLIT -- ANSWER CHECKS: DEF 1/1 MEETS, CHAL 0/2 MEETS -- BASIS: ok',
    'P2 (D2 vs C2): SPLIT -- ANSWER CHECKS: DEF 1/1 MEETS, CHAL 3/3 MEETS -- BASIS: ok',
    'TALLY TOTAL: DEFENDER 0 | CHALLENGER 0 | SPLIT 2 -- ANSWER CHECKS: DEF 2/2 MEETS (0 MISSES, 0 FAILS) | CHAL 3/5 MEETS (2 MISSES, 0 FAILS)',
  ].join('\n');
  const synPermOut = syncPostSendBackJudgmentLines(synPerm, {
    origVerdict: 'PARTIAL',
    syncStandingAndResult: false,
    whichHoldsChanged: true,
  }).text;
  assert.ok(synPermOut.includes('P1 (D1 vs C1): SPLIT -- ANSWER CHECKS: DEF 1/1 MEETS, CHAL 2/2 MEETS'), `DP P1 failed:\n${synPermOut}`);
  assert.ok(synPermOut.includes('P2 (D2 vs C2): SPLIT -- ANSWER CHECKS: DEF 1/1 MEETS, CHAL 1/3 MEETS'), `DP P2 failed:\n${synPermOut}`);

  // Synthetic zero-verse tie fallback -> preserves contiguous identity order
  const synTie = [
    'P1: D1 vs C2 -- alpha',
    'P2: D2 vs C1 -- beta',
    'ANSWER CHECK: Verse A -- [DR3] -- MEANS: "x" -- ANSWER: "y" -- MEETS',
    'ANSWER CHECK: Verse B -- [DR3] -- MEANS: "x" -- ANSWER: "y" -- MISSES',
    'LINK TALLY',
    'P1 (D1 vs C2): SPLIT -- ANSWER CHECKS: DEF 1/1 MEETS, CHAL 0/1 MEETS -- BASIS: ok',
    'P2 (D2 vs C1): SPLIT -- ANSWER CHECKS: DEF 1/1 MEETS, CHAL 1/1 MEETS -- BASIS: ok',
    'TALLY TOTAL: DEFENDER 0 | CHALLENGER 0 | SPLIT 2 -- ANSWER CHECKS: DEF 2/2 MEETS (0 MISSES, 0 FAILS) | CHAL 1/2 MEETS (1 MISSES, 0 FAILS)',
  ].join('\n');
  const synTieOut = syncPostSendBackJudgmentLines(synTie, {
    origVerdict: 'PARTIAL',
    syncStandingAndResult: false,
    whichHoldsChanged: true,
  }).text;
  assert.ok(synTieOut.includes('P1 (D1 vs C2): SPLIT -- ANSWER CHECKS: DEF 1/1 MEETS, CHAL 1/1 MEETS'), `Tie P1 failed:\n${synTieOut}`);
  assert.ok(synTieOut.includes('P2 (D2 vs C1): SPLIT -- ANSWER CHECKS: DEF 1/1 MEETS, CHAL 0/1 MEETS'), `Tie P2 failed:\n${synTieOut}`);
});

await runTest('BC-4 (BUG-R51-2 on REAL TS51 1519 Sol pre-cure L17: 0 cross-premise span, 0 K-L4LEN, 0 false K-RECHK)', () => {
  const row95678 = ts51EnfLog.find(r => r.id === 95678);
  assert.ok(row95678 && row95678.flagged_line, 'enforcer_log #95678 flagged_line must exist');
  const origL17 = row95678.flagged_line;

  const spans = extractLineL4Spans(origL17);
  for (const sp of spans) {
    assert.ok(!sp.raw.includes('Premise 4:'), `Span crossed into Premise 4: ${sp.raw}`);
    assert.ok(!sp.raw.includes('Premise 5:'), `Span crossed into Premise 5: ${sp.raw}`);
    assert.ok(sp.measured.length <= L4_MAX_CHARS, `Pre-cure L17 must not false-fire >130c, got ${sp.measured.length}c: ${sp.measured}`);
  }

  // Reconstruct pre-cure Sol 1519 with original L17 + original Premise 4/5 RULING cards
  const solLines = sol1519.split('\n');
  const l17Idx = solLines.findIndex(l => /^CONCEDED\s+LINKS\s*:\s*3\b/i.test(l.trim()));
  assert.ok(l17Idx >= 0, 'Sol 1519 L17 line must exist');
  solLines[l17Idx] = origL17;
  const reconstructedSol = solLines
    .join('\n')
    .replace(' [superseded -- Premise 4 SPARED (pkgRCD)]', '')
    .replace('RULING -- Defender premise 4 -- SPARED (pkgRCD) (stated)', 'RULING -- Defender premise 4 -- CONCEDED (stated)')
    .replace('RULING -- Defender premise 5 -- SPARED (pkgRCD)', 'RULING -- Defender premise 5 -- UNEXHIBITED');

  const auditRes = runDeterministicCureAudit(reconstructedSol, {});
  const l17L4Len = auditRes.items.filter(
    it => String(it.rule || '').toUpperCase() === 'K-L4LEN' && /CONCEDED\s+LINKS/i.test(String(it.line || '')),
  );
  assert.equal(l17L4Len.length, 0, `Expected 0 K-L4LEN flags on Sol L17, got ${JSON.stringify(l17L4Len)}`);

  const rechk = runRechk2024(reconstructedSol, reconstructedSol);
  const badRechk = rechk.filter(it => /premise\s+[45]\b/i.test(String(it.line || '') + ' ' + String(it.why || '')));
  assert.equal(badRechk.length, 0, `Expected 0 false K-RECHK items on Premises 4/5, got ${JSON.stringify(badRechk)}`);
});

await runTest('BC-5 (BUG-R51-2 synthetic multi-premise K-L4LEN splice preserves Premises 4 & 5 + boundary checks + single-premise)', () => {
  const overlongP3 =
    'the charged exclusion of a human husband is borrowed directly from contested Links 1 and 2 rather than being independently established on its own stated layers here.';
  assert.ok(overlongP3.length > L4_MAX_CHARS);
  const multiLine =
    `CONCEDED LINKS: 3 -- Premise 3: UNEXHIBITED -- [L4] ${overlongP3} Premise 4: CONCEDED (stated), "I drop the legal-register claim." Premise 5: UNEXHIBITED ([L4] footing borrowed), exhibits [L1], [L2], and [L3].`;

  const spans = extractLineL4Spans(multiLine);
  assert.equal(spans.length, 1, `Expected 1 bounded span on Premise 3, got ${JSON.stringify(spans)}`);
  assert.equal(spans[0].measured, overlongP3);
  assert.ok(!spans[0].raw.includes('Premise 4:'));
  assert.ok(!spans[0].raw.includes('Premise 5:'));

  const shortL4 = 'Premise 3 borrows its husband-excluding step from contested Links 1 and 2.';
  assert.ok(shortL4.length <= L4_MAX_CHARS);
  const cureItem = {
    rule: 'K-L4LEN',
    status: 'CURED',
    link: 'CONCEDED LINKS [L4] #1',
    line: multiLine,
    response_line: `K-L4LEN (CONCEDED LINKS [L4] #1): [L4] ${shortL4}`,
  };

  // Path A: direct origSpans[0].raw splice
  const editedA = applyCureReplyEdits(multiLine, cureItem.response_line, [cureItem]);
  assert.equal(editedA.applied_count, 1);
  assert.ok(editedA.text.includes(shortL4), `Tightened L4 missing: ${editedA.text}`);
  assert.ok(editedA.text.includes('Premise 4: CONCEDED (stated), "I drop the legal-register claim."'), `Premise 4 corrupted: ${editedA.text}`);
  assert.ok(editedA.text.includes('Premise 5: UNEXHIBITED ([L4] footing borrowed), exhibits [L1], [L2], and [L3].'), `Premise 5 corrupted: ${editedA.text}`);

  // Path B: rawL4SpanRe fallback splice (targetLine has curly apostrophe so `targetLine.includes(origSpans[0].raw)` is false)
  const curlyMultiLine = multiLine.replace("its own", "its\u2019 own");
  const editedB = applyCureReplyEdits(curlyMultiLine, cureItem.response_line, [cureItem]);
  assert.equal(editedB.applied_count, 1, `rawL4SpanRe fallback must apply cleanly: ${JSON.stringify(editedB)}`);
  assert.ok(editedB.text.includes(shortL4), `Fallback tightened L4 missing: ${editedB.text}`);
  assert.ok(editedB.text.includes('Premise 4: CONCEDED (stated), "I drop the legal-register claim."'), `Fallback corrupted Premise 4: ${editedB.text}`);
  assert.ok(editedB.text.includes('Premise 5: UNEXHIBITED ([L4] footing borrowed), exhibits [L1], [L2], and [L3].'), `Fallback corrupted Premise 5: ${editedB.text}`);

  // Path C (DEF-WBC-1): Markdown-emphasized boundaries + `. OPEN:` via curly-apostrophe rawL4SpanRe fallback
  const curlyP3 = overlongP3.replace("its own", "its\u2019 own");
  const mdCases: Array<[string, string, string[]]> = [
    [
      'bold **Premise 4:** + **Premise 5:**',
      `CONCEDED LINKS: 3 -- Premise 3: UNEXHIBITED -- [L4] ${curlyP3} **Premise 4:** CONCEDED (stated) **Premise 5:** UNEXHIBITED ([L4] footing borrowed), [L1] Luke 2:48.`,
      ['**Premise 4:** CONCEDED (stated)', '**Premise 5:** UNEXHIBITED ([L4] footing borrowed), [L1] Luke 2:48.'],
    ],
    [
      'semicolon + bold `; **Premise 4:**`',
      `CONCEDED LINKS: 3 -- Premise 3: [L4] ${curlyP3}; **Premise 4:** CONCEDED (stated) [L1] Luke 2:48`,
      ['; **Premise 4:** CONCEDED (stated) [L1] Luke 2:48'],
    ],
    [
      'bold `**RULING --**`',
      `[L4] ${curlyP3} **RULING --** Defender premise 4 -- CONCEDED [L1] Luke 2:48`,
      ['**RULING --** Defender premise 4 -- CONCEDED [L1] Luke 2:48'],
    ],
    [
      'bold `**CONCEDED LINKS:**`',
      `[L4] ${curlyP3} **CONCEDED LINKS:** 3 -- Premise 3 [L1] Luke 2:48`,
      ['**CONCEDED LINKS:** 3 -- Premise 3 [L1] Luke 2:48'],
    ],
    [
      'period `. OPEN:` (plain & bold)',
      `D4 vs C4 (Luke 3:23): [L4] ${curlyP3} OPEN: Luke 3:23 remains unresolved [L1] Luke 3:23`,
      ['OPEN: Luke 3:23 remains unresolved [L1] Luke 3:23'],
    ],
  ];
  for (const [label, mdTarget, mustPreserve] of mdCases) {
    const mdItem = {
      rule: 'K-L4LEN',
      status: 'CURED',
      link: 'CONCEDED LINKS [L4] #1',
      line: mdTarget,
      response_line: `K-L4LEN (CONCEDED LINKS [L4] #1): [L4] ${shortL4}`,
    };
    const resMd = applyCureReplyEdits(mdTarget, mdItem.response_line, [mdItem]);
    assert.equal(resMd.applied_count, 1, `DEF-WBC-1 (${label}) failed to apply`);
    assert.ok(resMd.text.includes(shortL4), `DEF-WBC-1 (${label}) tightened L4 missing: ${resMd.text}`);
    for (const keep of mustPreserve) {
      assert.ok(resMd.text.includes(keep), `DEF-WBC-1 (${label}) corrupted "${keep}": ${resMd.text}`);
    }
  }

  // Boundary variants: `; Premise`, `RULING --`, `CONCEDED LINKS:`
  const semiLine = `[L4] Short premise three inference.; Premise 4: CONCEDED (stated) with [L1] Luke 2:48`;
  assert.equal(extractLineL4Spans(semiLine)[0].measured, 'Short premise three inference.');
  const rulLine = `[L4] Short inference before card. RULING -- Defender premise 4 -- CONCEDED (stated)`;
  assert.equal(extractLineL4Spans(rulLine)[0].measured, 'Short inference before card.');
  const concLine = `[L4] Short inference before header. CONCEDED LINKS: 3 -- Premise 3`;
  assert.equal(extractLineL4Spans(concLine)[0].measured, 'Short inference before header.');

  // Single-premise normal >130c [L4] line still caught and tightened cleanly
  const singleLine = `D1 vs C1 (Matthew 1:20): UNDERDETERMINED -- [L1] Matthew 1:20 -- [L4] ${overlongP3}`;
  assert.equal(extractLineL4Spans(singleLine).length, 1);
  assert.ok(extractLineL4Spans(singleLine)[0].measured.length > L4_MAX_CHARS);
  const singleEdit = applyCureReplyEdits(
    singleLine,
    `K-L4LEN (D1 vs C1): [L4] ${shortL4}`,
    [{ rule: 'K-L4LEN', status: 'CURED', link: 'D1 vs C1', line: singleLine, response_line: `K-L4LEN (D1 vs C1): [L4] ${shortL4}` }],
  );
  assert.equal(singleEdit.applied_count, 1);
  assert.ok(singleEdit.text.includes(`[L4] ${shortL4}`));
});

await runTest('BC-6 (BUG-R51-3: stageMidDebateGrants timeout & error emit fail-closed call_costs entry + safe payload build)', async () => {
  const baseCp = {
    run_token: 'ODV1-TEST-BC3',
    stage_cursor: 'MID_DEBATE_GRANTS_R3',
    request: { topic: 'Did Christ have a biological father?' },
    seats: {
      enforcer: { seat: 'sol62', fam: 'openai', api_model: 'openai/gpt-6.2-sol', max_tokens: 16000 },
      enforcer2: { seat: 'deepseek', fam: 'deepseek', api_model: 'deepseek/deepseek-v4.1-flash-1214', max_tokens: 384000 },
    },
    rounds: {
      CR1: 'CR1 text',
      DR1: 'DR1 text',
      CR2: 'CR2 text',
      DR2: 'DR2 text',
      CR3: 'CR3 text',
      DR3: 'DR3 text',
    },
    call_costs: [
      {
        stage: 'ROUND_D1',
        seat: 'sonnet',
        model: 'anthropic/claude-sonnet-5.5',
        prompt_tokens: 1000,
        completion_tokens: 500,
        cost_usd: 0.015,
        n: 'ROUND_D1',
        k: 0,
        m: 'anthropic/claude-sonnet-5.5',
        f: 'anthropic',
        i: 1000,
        o: 500,
        cr: 0,
        w5: 0,
        b: 0.015,
        response_id: 'resp_d1_1',
        finish_reason: 'stop',
      },
    ],
    enforcer_state: { review_notes: [] },
  } as unknown as DebateCheckpoint;

  // 6a. Timeout race (Promise.race timer fires after 60ms)
  let pendingResolve: (() => void) | null = null;
  const hangingTransports = {
    llm: {
      call: () => new Promise<never>(() => { pendingResolve = () => {}; }),
    },
    db: {},
  } as unknown as OrchestratorTransports;
  const timedOutCp = await stageMidDebateGrants(baseCp, hangingTransports, 'R3', { timeoutMs: 60 });
  void pendingResolve;
  assert.equal(timedOutCp.stage_cursor, 'ROUND_D4');
  assert.equal(timedOutCp.mid_debate_grants?.after_r3?.skipped, true);
  assert.equal(timedOutCp.call_costs.length, 2, 'Timeout must append 1 fail-closed call_costs entry');
  const toEntry = timedOutCp.call_costs[1];
  assert.equal(toEntry.stage, 'MID_DEBATE_GRANTS_R3');
  assert.equal(toEntry.seat, 'deepseek');
  assert.equal(toEntry.model, 'deepseek/deepseek-v4.1-flash-1214');
  assert.equal(toEntry.cost_usd, null);
  assert.equal(toEntry.priced, false);
  assert.equal(toEntry.b, null);
  assert.equal(toEntry.f, 'none');
  assert.equal(toEntry.finish_reason, 'timeout');
  assert.ok(typeof toEntry.elapsed_ms === 'number' && toEntry.elapsed_ms >= 40, `Unexpected elapsed_ms=${toEntry.elapsed_ms}`);
  assert.match(String(toEntry.error || ''), /timed out/i);

  // Verify buildDebateRowTokensPayload preserves fail-closed timeout entry without corrupting priced calls
  const payload = buildDebateRowTokensPayload('ODV1-TEST-BC3', timedOutCp.call_costs);
  assert.equal(payload.p_input, 1000);
  assert.equal(payload.p_output, 500);
  assert.ok(Array.isArray(payload.p_calls) && payload.p_calls.length === 2);
  const pTo = payload.p_calls.find(c => c.n === 'MID_DEBATE_GRANTS_R3') as Record<string, unknown>;
  assert.ok(pTo, 'MID_DEBATE_GRANTS_R3 must appear in p_calls');
  assert.equal(pTo.b, null);
  assert.equal(pTo.priced, false);
  assert.equal(pTo.f, 'none');
  assert.equal(pTo.finish_reason, 'timeout');
  assert.ok(typeof pTo.elapsed_ms === 'number' && (pTo.elapsed_ms as number) >= 40);

  // 6b. Immediate step_deadline_exceeded error -> finish_reason: 'timeout', priced: false
  const deadlineTransports = {
    llm: {
      call: async () => { throw new Error('step_deadline_exceeded (119998ms)'); },
    },
    db: {},
  } as unknown as OrchestratorTransports;
  const deadlineCp = await stageMidDebateGrants(baseCp, deadlineTransports, 'R3', { timeoutMs: 500 });
  assert.equal(deadlineCp.call_costs.length, 2);
  assert.equal(deadlineCp.call_costs[1].finish_reason, 'timeout');
  assert.equal(deadlineCp.call_costs[1].priced, false);
  assert.equal(deadlineCp.call_costs[1].cost_usd, null);

  // 6c. Non-timeout provider error -> finish_reason: 'error', priced: false
  const errTransports = {
    llm: {
      call: async () => { throw new Error('HTTP 502 bad gateway'); },
    },
    db: {},
  } as unknown as OrchestratorTransports;
  const errCp = await stageMidDebateGrants(baseCp, errTransports, 'R2', { timeoutMs: 500 });
  assert.equal(errCp.call_costs.length, 2);
  assert.equal(errCp.call_costs[1].stage, 'MID_DEBATE_GRANTS_R2');
  assert.equal(errCp.call_costs[1].finish_reason, 'error');
  assert.equal(errCp.call_costs[1].priced, false);
  assert.equal(errCp.call_costs[1].cost_usd, null);
});

await runTest('BC-7 (WALL-15923 1(b): fail-closed when CONCEDED LINKS parsed premises < declared N; normal recounts still work)', () => {
  // 7a. Truncated/corrupted CONCEDED LINKS: 3 that only parses Premise 3 (1 < 3) -- exact TS51 1519 Sol failure shape
  const truncatedJudgment = [
    'DEFENSE STANDING: COLLAPSED -- L=6 c=3',
    'CONCEDED LINKS: 3 -- Premise 3: UNEXHIBITED ([L4] footing borrowed from contested Links 1 and 2).',
    'PREMISES SPARED: Premise 1, Premise 2, Premise 6 (legal-register limb is separately counted under premise 4).',
    'RULING -- Defender premise 4 -- CONCEDED (stated)',
    'CLAIM: The legal-register assertion is expressly dropped.',
    'APPLIED: Premise 4 is counted under the narrowing rule.',
    'RULING -- Defender premise 5 -- UNEXHIBITED',
    'CLAIM: D5 borrows its exclusion from D1.',
    'APPLIED: Premise 5 is counted under Commitment 2.',
  ].join('\n');

  const syncedTrunc = syncPostSendBackJudgmentLines(truncatedJudgment, {
    origVerdict: 'BROKEN',
    syncStandingAndResult: true,
    hadSendBack: false,
  });
  assert.ok(!syncedTrunc.text.includes('SPARED (pkgRCD)'), `1(b) must fail closed on 1 < 3; got:\n${syncedTrunc.text}`);
  assert.ok(syncedTrunc.text.includes('RULING -- Defender premise 4 -- CONCEDED (stated)'), 'Premise 4 card must stay intact');
  assert.ok(syncedTrunc.text.includes('RULING -- Defender premise 5 -- UNEXHIBITED'), 'Premise 5 card must stay intact');
  assert.ok(!syncedTrunc.text.includes('[superseded -- Premise 4 SPARED (pkgRCD)]'), 'PREMISES SPARED must not be falsely stamped');

  // Sibling K-SC / K-RECHK guard must also fail closed when 1 < 3
  const auditTrunc = runDeterministicCureAudit(truncatedJudgment, {});
  const falseKsc = auditTrunc.items.filter(
    it => String(it.rule || '').toUpperCase() === 'K-SC' && /spares\s+Premise\s+[45]\b/i.test(String(it.why || '')),
  );
  assert.equal(falseKsc.length, 0, `K-SC must fail closed on 1 < 3; got ${JSON.stringify(falseKsc)}`);

  // 7b. Positive control: normal complete recount (CONCEDED LINKS: 2 lists Premise 3 & Premise 5 -> 2 === 2) still spares Premise 4
  const validRecount = truncatedJudgment.replace(
    'CONCEDED LINKS: 3 -- Premise 3: UNEXHIBITED ([L4] footing borrowed from contested Links 1 and 2).',
    'CONCEDED LINKS: 2 -- Premise 3: UNEXHIBITED. Premise 5: UNEXHIBITED.',
  );
  const syncedValid = syncPostSendBackJudgmentLines(validRecount, {
    origVerdict: 'BROKEN',
    syncStandingAndResult: true,
    hadSendBack: true,
  });
  assert.ok(
    syncedValid.text.includes('RULING -- Defender premise 4 -- SPARED (pkgRCD)'),
    `Normal complete recount (2 === 2) must still spare Premise 4; got:\n${syncedValid.text}`,
  );
  assert.ok(syncedValid.text.includes('RULING -- Defender premise 5 -- UNEXHIBITED'), 'Counted Premise 5 must stay UNEXHIBITED');

  // 7c. CONCEDED LINKS: 0 (0 === 0) still spares cards cleanly
  const zeroConc = truncatedJudgment.replace(
    'CONCEDED LINKS: 3 -- Premise 3: UNEXHIBITED ([L4] footing borrowed from contested Links 1 and 2).',
    'CONCEDED LINKS: 0 -- None.',
  );
  const syncedZero = syncPostSendBackJudgmentLines(zeroConc, {
    origVerdict: 'PARTIAL',
    syncStandingAndResult: true,
    hadSendBack: true,
  });
  assert.ok(syncedZero.text.includes('RULING -- Defender premise 4 -- SPARED (pkgRCD)'));
  assert.ok(syncedZero.text.includes('RULING -- Defender premise 5 -- SPARED (pkgRCD)'));
});

await runTest('BC-8 (WALL-15923 1(c): "after send-back recompute" emitted ONLY when hadSendBack=true; neutral & idempotent when false)', () => {
  const sampleJudgment = [
    'RESULT: DEFENDER WINS -- Defender holds.',
    'KEYSTONE: D1 -- STANDS',
    'DEFENSE STANDING: COLLAPSED -- L=6 c=2',
    'CONCEDED LINKS: 1 -- Premise 3: UNEXHIBITED.',
    'CHALLENGE STANDING: SELF-SUPPORTED -- L=6 c=0',
    'CHALLENGER CONCEDED LINKS: 0 -- None.',
    'RULING -- Defender premise 4 -- CONCEDED (stated)',
    'CLAIM: Premise 4 dropped at Luke 2:48.',
    'APPLIED: Premise 4 is counted.',
    'ANSWER CHECK: Luke 2:48 -- [CR3] -- MEANS: "father" -- ANSWER: "legal register" -- MISSES -- Premise 4 fails.',
    'RULING -- KEYSTONE D1 -- BROKEN',
    'CLAIM: D1 broken.',
    'APPLIED: D1 broke at collision.',
    'WHICH HOLDS: DEFENDER',
    'LINK TALLY',
    'P1 (D1 vs C1): DEFENDER -- ANSWER CHECKS: DEF 1/1 MEETS, CHAL 1/1 MEETS -- BASIS: D1 vs C1 is DEFENDER LINK BROKEN.',
    'TALLY TOTAL: DEFENDER 1 | CHALLENGER 0 | SPLIT 0 -- ANSWER CHECKS: DEF 1/1 MEETS (0 MISSES, 0 FAILS) | CHAL 1/1 MEETS (0 MISSES, 0 FAILS)',
    'FINAL: DEFENDER',
    'D1 vs C1 (Matthew 1:20): UNDERDETERMINED -- POINT: P1',
  ].join('\n');

  // 8a. Zero send-backs (`hadSendBack: false`) -> ZERO "after send-back" strings anywhere, neutral `recompute (pkgRCD)` stamps, idempotent
  const noSb1 = syncPostSendBackJudgmentLines(sampleJudgment, {
    origVerdict: 'BROKEN',
    syncStandingAndResult: true,
    hadSendBack: false,
    movedPairs: [{ pair: 'D1 vs C1', old_grade: 'CHALLENGER LINK BROKEN', new_grade: 'UNDERDETERMINED', sid: 'C1' }],
  });
  assert.ok(!/after\s+send-back/i.test(noSb1.text), `hadSendBack=false must emit 0 "after send-back" strings:\n${noSb1.text}`);
  assert.ok(noSb1.text.includes('APPLIED [superseded recompute (pkgRCD): grade moved to SPARED'), `Expected neutral APPLIED stamp:\n${noSb1.text}`);
  assert.ok(noSb1.text.includes('APPLIED [superseded recompute (pkgRCD): grade moved to STANDS]: D1 broke at collision.'), `Expected neutral Keystone APPLIED stamp:\n${noSb1.text}`);
  assert.ok(noSb1.text.includes('[superseded original COLLAPSED (c=2) recompute (pkgRCD)]'), `Expected neutral STANDING stamp:\n${noSb1.text}`);
  assert.ok(noSb1.text.includes('[superseded original DEFENDER recompute (pkgRCD)]'), `Expected neutral P1 stamp:\n${noSb1.text}`);
  assert.ok(
    noSb1.text.includes('[NOTE (pkgRCD): linked Defender Premise 4 (D4) was spared/retracted on recompute; ANSWER CHECK grade left unchanged]'),
    `DEF-WBC-2: spared ANSWER CHECK note under hadSendBack=false must use "on recompute":\n${noSb1.text}`,
  );

  // Idempotent on 2nd pass with hadSendBack=false
  const noSb2 = syncPostSendBackJudgmentLines(noSb1.text, {
    origVerdict: 'BROKEN',
    syncStandingAndResult: true,
    hadSendBack: false,
  });
  assert.equal(noSb2.text, noSb1.text, 'hadSendBack=false sync must be strictly idempotent');

  // auditPostRecomputeContradictions recognizes neutral `[superseded recompute (pkgRCD): ...]`
  const postAudit = auditPostRecomputeContradictions(noSb1.text);
  assert.equal(postAudit.contradictions.length, 0, `Neutral recompute APPLIED stamp must pass auditPostRecomputeContradictions: ${JSON.stringify(postAudit)}`);

  // 8b. Real send-back (`hadSendBack: true`) -> emits "after send-back recompute (pkgRCD)" cleanly & idempotently
  const withSb1 = syncPostSendBackJudgmentLines(sampleJudgment, {
    origVerdict: 'BROKEN',
    syncStandingAndResult: true,
    hadSendBack: true,
    movedPairs: [{ pair: 'D1 vs C1', old_grade: 'CHALLENGER LINK BROKEN', new_grade: 'UNDERDETERMINED', sid: 'S1' }],
  });
  assert.ok(withSb1.text.includes('APPLIED [superseded after send-back recompute (pkgRCD): grade moved to SPARED'), `Expected send-back APPLIED stamp:\n${withSb1.text}`);
  assert.ok(withSb1.text.includes('APPLIED [superseded after send-back recompute (pkgRCD): grade moved to STANDS]: D1 broke at collision.'));
  assert.ok(withSb1.text.includes('[superseded original COLLAPSED (c=2) after send-back recompute (pkgRCD)]'));
  assert.ok(
    withSb1.text.includes('[NOTE (pkgRCD): linked Defender Premise 4 (D4) was spared/retracted after send-back; ANSWER CHECK grade left unchanged]'),
    `DEF-WBC-2: spared ANSWER CHECK note under hadSendBack=true must preserve "after send-back":\n${withSb1.text}`,
  );
  const withSb2 = syncPostSendBackJudgmentLines(withSb1.text, {
    origVerdict: 'BROKEN',
    syncStandingAndResult: true,
    hadSendBack: true,
  });
  assert.equal(withSb2.text, withSb1.text, 'hadSendBack=true sync must be strictly idempotent');

  // 8c (DEF-WBC-2): rewriteVerdictSummary gates "after send-back" vs "on recompute"
  const rwNoSb = rewriteVerdictSummary('BROKEN -- Defender chain failed.', 'BROKEN', 'PARTIAL', false);
  assert.equal(rwNoSb.changed, true);
  assert.ok(!/after\s+send-back/i.test(rwNoSb.text), `rewriteVerdictSummary(false) must emit 0 "after send-back": ${rwNoSb.text}`);
  assert.ok(rwNoSb.text.includes('(superseded original broken summary on recompute; see RESULT and KEYSTONE)'));
  const rwWithSb = rewriteVerdictSummary('BROKEN -- Defender chain failed.', 'BROKEN', 'PARTIAL', true);
  assert.equal(rwWithSb.changed, true);
  assert.ok(rwWithSb.text.includes('(superseded original broken summary after send-back; see RESULT and KEYSTONE)'));
});

console.log(`\nALL ${passed} WAVE BC (v0.65.0) TESTS PASSED.`);
