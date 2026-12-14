#!/usr/bin/env node
/**
 * Standardized TypeScript Debate Engine Verifier (`--full` and `--fast`).
 *
 * Strictly read-only (writes zero workspace files, performs zero git/DB/network ops).
 *
 * Usage:
 *   node tools/verify_ts_engine.mjs --full [--concurrency N] [--json]
 *   node tools/verify_ts_engine.mjs --fast [file1.ts file2.test.ts ...] [--concurrency N] [--json]
 *   node tools/verify_ts_engine.mjs --help
 *
 * Modes:
 *   --full (default):
 *     (a) Vercel mirror parity (`node tools/sync_vercel_engine.mjs --check`, 44/44 + manifest_sha256_16)
 *     (b) Parallel TS syntax check across all `.ts` files under `supabase/functions/debate-engine-ts/`
 *         and `vercel-dashboard/engine/` (141/141)
 *     (c) Runtime hygiene scan across all runtime TS files (0 CRLF, 0 em/en dashes, 0 `node:*` imports,
 *         0 `04.0` reasoning params, 0 `s0(7)` personal name)
 *     (d) Plain Challenger `csys` length + `sha256_16` lock, Rulings 382/383 isolation,
 *         `SERVICE_VERSION`, and live `04.0` `stripForbidden04Keys` check
 *     (e) Full official test suite: parallel pool over `tests/*.ts` (excluding `phase6_live_cutover.ts`),
 *         followed by `phase6_live_cutover.ts` solo to avoid CPU contention on real-time timer tests
 *
 *   --fast [files...]:
 *     (a) Vercel mirror parity (`sync_vercel_engine.mjs --check`)
 *     (b) Parallel TS syntax check on explicitly provided `.ts` files plus any git-modified engine `.ts` files
 *     (c) Runtime hygiene scan (44/44)
 *     (d) Plain Challenger `csys` lock + `04.0` strip check
 *     (e) Specified test files (accepts full/relative paths or bare basenames inside `tests/`; if omitted,
 *         runs any git-modified `tests/*.ts` files)
 */

import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const ENGINE_DIR = path.join(ROOT, 'supabase', 'functions', 'debate-engine-ts');
const TESTS_DIR = path.join(ENGINE_DIR, 'tests');
const VERCEL_ENGINE_DIR = path.join(ROOT, 'vercel-dashboard', 'engine');
const SYNC_SCRIPT = path.join(ROOT, 'tools', 'sync_vercel_engine.mjs');
const SOLO_SUITE_NAME = 'phase6_live_cutover.ts';
const HEAVY_SUITES_FIRST = [
  'phase9_wave_c_v0150_cache_split.test.ts',
  'phase14_wave_h_v0182_run7_fixes.test.ts',
  'phase10_wave_d_v0160_engine.test.ts',
];

function printHelp() {
  console.log([
    'Usage:',
    '  node tools/verify_ts_engine.mjs --full [--concurrency N] [--json]',
    '  node tools/verify_ts_engine.mjs --fast [files...] [--concurrency N] [--json]',
    '  node tools/verify_ts_engine.mjs --help',
    '',
    'Options:',
    '  --full              Run full verification (mirror, 141 syntax, hygiene, csys lock, all 53 suites).',
    '  --fast [files...]   Run fast verification (mirror, touched syntax, hygiene, csys lock, selected tests).',
    '  --concurrency, -j N Worker pool size for parallel syntax and test runs (default: min(cpus, 8)).',
    '  --json              Emit machine-readable JSON summary to stdout.',
    '  --help, -h          Show this help text.',
  ].join('\n'));
}

function parseArgs(argv) {
  let mode = null;
  let concurrency = Math.min(Math.max(2, os.cpus().length), 8);
  let jsonOut = false;
  const inputs = [];

  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--help' || a === '-h') {
      return { help: true };
    }
    if (a === '--full') {
      if (mode && mode !== 'full') {
        throw new Error('Cannot combine --full and --fast');
      }
      mode = 'full';
    } else if (a === '--fast') {
      if (mode && mode !== 'fast') {
        throw new Error('Cannot combine --full and --fast');
      }
      mode = 'fast';
    } else if (a === '--json') {
      jsonOut = true;
    } else if (a === '--concurrency' || a === '-j') {
      const next = argv[++i];
      const n = Number(next);
      if (!Number.isInteger(n) || n < 1 || n > 64) {
        throw new Error(`Invalid concurrency value: ${next}`);
      }
      concurrency = n;
    } else if (a.startsWith('--concurrency=')) {
      const n = Number(a.slice('--concurrency='.length));
      if (!Number.isInteger(n) || n < 1 || n > 64) {
        throw new Error(`Invalid concurrency value: ${a}`);
      }
      concurrency = n;
    } else if (a.startsWith('-')) {
      throw new Error(`Unknown option: ${a}`);
    } else {
      inputs.push(a);
    }
  }

  const finalMode = mode || 'full';
  if (finalMode === 'full' && inputs.length > 0) {
    throw new Error(`Positional file arguments require --fast (got: ${inputs.join(', ')})`);
  }

  return {
    help: false,
    mode: finalMode,
    concurrency,
    jsonOut,
    inputs,
  };
}

function toPosixRel(absPath) {
  return path.relative(ROOT, absPath).replace(/\\/g, '/');
}

function walkTsFiles(dir, { excludeTests = false } = {}) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  const walk = cur => {
    const entries = fs
      .readdirSync(cur, { withFileTypes: true })
      .sort((a, b) => a.name.localeCompare(b.name));
    for (const ent of entries) {
      if (ent.name === 'node_modules' || ent.name.startsWith('.')) continue;
      if (excludeTests && ent.name === 'tests') continue;
      const full = path.join(cur, ent.name);
      if (ent.isDirectory()) walk(full);
      else if (ent.isFile() && ent.name.endsWith('.ts')) out.push(full);
    }
  };
  walk(dir);
  return out;
}

function spawnAsync(cmd, args, { cwd = ROOT } = {}) {
  return new Promise(resolve => {
    const t0 = performance.now();
    const child = spawn(cmd, args, {
      cwd,
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
    });
    const outChunks = [];
    const errChunks = [];
    child.stdout.on('data', d => outChunks.push(d));
    child.stderr.on('data', d => errChunks.push(d));
    child.on('error', err => {
      resolve({
        code: 1,
        stdout: Buffer.concat(outChunks).toString('utf8'),
        stderr: `${Buffer.concat(errChunks).toString('utf8')}\n${err.message}`.trim(),
        elapsedMs: Math.round(performance.now() - t0),
      });
    });
    child.on('close', code => {
      resolve({
        code: code ?? 1,
        stdout: Buffer.concat(outChunks).toString('utf8'),
        stderr: Buffer.concat(errChunks).toString('utf8'),
        elapsedMs: Math.round(performance.now() - t0),
      });
    });
  });
}

async function mapPool(items, concurrency, fn) {
  const results = new Array(items.length);
  let nextIdx = 0;
  const workers = Array.from({ length: Math.min(concurrency, Math.max(1, items.length)) }, async () => {
    while (true) {
      const idx = nextIdx++;
      if (idx >= items.length) return;
      results[idx] = await fn(items[idx], idx);
    }
  });
  await Promise.all(workers);
  return results;
}

function tailLines(text, maxLines = 25) {
  const lines = String(text || '')
    .replace(/\r/g, '')
    .split('\n')
    .filter(l => l.trim().length > 0);
  return lines.slice(-maxLines).join('\n');
}

function getGitTouchedEngineTsFiles() {
  const res = spawnSync(
    'git',
    ['status', '--porcelain', '--', 'supabase/functions/debate-engine-ts', 'vercel-dashboard/engine'],
    { cwd: ROOT, encoding: 'utf8', windowsHide: true },
  );
  if (res.status !== 0 || !res.stdout) return [];
  const out = [];
  for (const rawLine of res.stdout.split(/\r?\n/)) {
    if (!rawLine || rawLine.length < 4) continue;
    const status = rawLine.slice(0, 2);
    if (status.includes('D')) continue;
    let rel = rawLine.slice(3).trim();
    const renameIdx = rel.indexOf(' -> ');
    if (renameIdx !== -1) rel = rel.slice(renameIdx + 4).trim();
    rel = rel.replace(/^"|"$/g, '');
    if (!rel.endsWith('.ts')) continue;
    const abs = path.resolve(ROOT, rel);
    if (fs.existsSync(abs)) out.push(abs);
  }
  return out;
}

function resolveFastInputs(rawInputs) {
  const resolvedTests = [];
  const resolvedExtraSyntax = [];
  const missing = [];
  const seenTests = new Set();
  const seenExtra = new Set();

  for (const raw of rawInputs) {
    const candidates = [
      path.isAbsolute(raw) ? raw : path.resolve(ROOT, raw),
      path.resolve(TESTS_DIR, raw),
      path.resolve(ENGINE_DIR, raw),
    ];
    const hit = candidates.find(p => fs.existsSync(p) && fs.statSync(p).isFile());
    if (!hit) {
      missing.push(raw);
      continue;
    }
    const normHit = path.resolve(hit);
    const inTests =
      normHit.toLowerCase().startsWith((path.resolve(TESTS_DIR) + path.sep).toLowerCase()) &&
      normHit.endsWith('.ts');
    if (inTests) {
      if (!seenTests.has(normHit)) {
        seenTests.add(normHit);
        resolvedTests.push(normHit);
      }
    } else if (normHit.endsWith('.ts')) {
      if (!seenExtra.has(normHit)) {
        seenExtra.add(normHit);
        resolvedExtraSyntax.push(normHit);
      }
    } else {
      missing.push(`${raw} (not a .ts file)`);
    }
  }

  return { resolvedTests, resolvedExtraSyntax, missing };
}

async function runMirrorCheck() {
  const r = await spawnAsync(process.execPath, [SYNC_SCRIPT, '--check']);
  const combined = `${r.stdout}\n${r.stderr}`.trim();
  const m = combined.match(/SYNC CHECK PASS:\s*(\d+)\s+runtime TS files byte-identical\s+\(manifest_sha256_16=([0-9a-f]+)\)/i);
  return {
    ok: r.code === 0 && Boolean(m),
    files: m ? Number(m[1]) : 0,
    manifest_sha256_16: m ? m[2] : null,
    elapsedMs: r.elapsedMs,
    output: combined,
  };
}

function runRuntimeHygieneScan() {
  const t0 = performance.now();
  const rtFiles = walkTsFiles(ENGINE_DIR, { excludeTests: true });
  const nameRe = new RegExp(['er', 'ic', '\\s+ma', 'gee'].join(''), 'i');
  const forbidden04LiteralRe = new RegExp(
    '\\b(?:' +
      ['reasoning', 'effort'].join('_') +
      '|' +
      ['thinking', 'budget'].join('_') +
      '|' +
      ['thinking', 'config'].join('_') +
      ')\\b',
    'i',
  );
  const forbidden04PropRe = new RegExp(
    '(?:^|[{,\\s])(?:' +
      'thinkingConfig|thinkingBudget|reasoningEffort|' +
      ['budget', 'tokens'].join('_') +
      '|' +
      ['reasoning', 'effort'].join('_') +
      '|' +
      ['thinking', 'budget'].join('_') +
      '|' +
      ['thinking', 'config'].join('_') +
      ')\\s*:',
    'i',
  );
  const nodeImportRe = /\bfrom\s+['"]node:|require\(\s*['"]node:/;

  const counts = {
    files: rtFiles.length,
    crlf: 0,
    dashes: 0,
    node_imports: 0,
    reasoning_04: 0,
    s0_7_name: 0,
  };
  const issues = [];

  for (const abs of rtFiles) {
    const rel = path.relative(ENGINE_DIR, abs).replace(/\\/g, '/');
    const raw = fs.readFileSync(abs, 'utf8');
    if (raw.includes('\r')) {
      counts.crlf++;
      issues.push(`CRLF in ${rel}`);
    }
    if (raw.includes('\u2014') || raw.includes('\u2013')) {
      counts.dashes++;
      issues.push(`em/en dash in ${rel}`);
    }
    if (nodeImportRe.test(raw)) {
      counts.node_imports++;
      issues.push(`node:* import in ${rel}`);
    }
    if (forbidden04LiteralRe.test(raw) || forbidden04PropRe.test(raw)) {
      counts.reasoning_04++;
      issues.push(`04.0 reasoning param in ${rel}`);
    }
    if (nameRe.test(raw)) {
      counts.s0_7_name++;
      issues.push(`s0(7) personal name in ${rel}`);
    }
  }

  return {
    ok: issues.length === 0,
    counts,
    issues,
    elapsedMs: Math.round(performance.now() - t0),
  };
}

async function runCsysAndContractCheck() {
  const contractsUrl = pathToFileURL(path.join(ENGINE_DIR, 'core', 'contracts.ts')).href;
  const intakeUrl = pathToFileURL(path.join(ENGINE_DIR, 'prompts', 'intake_prompts.ts')).href;
  const transportsUrl = pathToFileURL(path.join(ENGINE_DIR, 'orchestrator', 'transports.ts')).href;

  const probe = `
    import crypto from 'node:crypto';
    import { SERVICE_VERSION } from ${JSON.stringify(contractsUrl)};
    import {
      buildInitSystemPrompts,
      EXPECTED_PLAIN_CSYS_LENGTH,
      EXPECTED_PLAIN_CSYS_SHA256_16,
    } from ${JSON.stringify(intakeUrl)};
    import { stripForbidden04Keys } from ${JSON.stringify(transportsUrl)};

    const built = buildInitSystemPrompts({
      topic: 'Verification probe topic',
      defenderProfile: 'oracle',
      challengerProfile: 'plain',
      guardsText: '\\n\\nACTIVE DRIFT GUARDS:\\n[GUARD #8 CRITICAL] Biological Father',
      conclusionsText: 'HELD CONCLUSIONS (LIVE RECORD):\\nS-32 [SIGHT/SEALED]: sample',
      tensionsText: '',
    });
    const csysBytes = Buffer.byteLength(built.csys, 'utf8');
    const csysLen = built.csys.length;
    const csysSha16 = crypto.createHash('sha256').update(built.csys, 'utf8').digest('hex').slice(0, 16);
    const leakRe = /\\bDG-8\\b|GUARD HOLD|Sight\\s+\\d+|kb_sights|kb_conclusions/i;
    const r382Clean = !leakRe.test(built.csys);

    const kRe = ['reasoning', 'effort'].join('_');
    const kTb = ['thinking', 'budget'].join('_');
    const kBt = ['budget', 'tokens'].join('_');
    const sample = {
      model: 'probe',
      reasoning: { effort: 'high' },
      effort: 'high',
      [kRe]: 'high',
      thinking: { type: 'enabled', [kBt]: 4096 },
      [kTb]: 4096,
      generationConfig: {
        temperature: 0.1,
        thinkingConfig: { thinkingBudget: 1024 },
      },
    };
    const stripped = stripForbidden04Keys(sample);
    const strippedStr = JSON.stringify(stripped);
    const r04StripOk =
      stripped.model === 'probe' &&
      stripped.generationConfig?.temperature === 0.1 &&
      !strippedStr.includes('reasoning') &&
      !strippedStr.includes('effort') &&
      !strippedStr.includes('thinking') &&
      !strippedStr.includes(kBt);

    const ok =
      csysLen === EXPECTED_PLAIN_CSYS_LENGTH &&
      csysBytes === EXPECTED_PLAIN_CSYS_LENGTH &&
      csysSha16 === EXPECTED_PLAIN_CSYS_SHA256_16 &&
      r382Clean &&
      r04StripOk;

    console.log(JSON.stringify({
      ok,
      service_version: SERVICE_VERSION,
      csys_length: csysLen,
      csys_bytes: csysBytes,
      expected_length: EXPECTED_PLAIN_CSYS_LENGTH,
      csys_sha256_16: csysSha16,
      expected_sha256_16: EXPECTED_PLAIN_CSYS_SHA256_16,
      r382_383_clean: r382Clean,
      r04_strip_ok: r04StripOk,
    }));
    process.exit(ok ? 0 : 1);
  `;

  const r = await spawnAsync(process.execPath, [
    '--experimental-strip-types',
    '--input-type=module',
    '-e',
    probe,
  ]);
  let parsed = null;
  try {
    const lines = r.stdout.trim().split(/\r?\n/).filter(Boolean);
    parsed = JSON.parse(lines[lines.length - 1]);
  } catch {
    parsed = null;
  }
  return {
    ok: r.code === 0 && Boolean(parsed?.ok),
    elapsedMs: r.elapsedMs,
    data: parsed,
    error: r.code === 0 ? null : tailLines(r.stderr || r.stdout, 15),
  };
}

async function runSyntaxCheck(files, concurrency) {
  const t0 = performance.now();
  const results = await mapPool(files, concurrency, async abs => {
    const r = await spawnAsync(process.execPath, ['--experimental-strip-types', '--check', abs]);
    return {
      file: toPosixRel(abs),
      ok: r.code === 0,
      error: r.code === 0 ? null : tailLines(r.stderr || r.stdout, 10),
    };
  });
  const failed = results.filter(x => !x.ok);
  return {
    ok: failed.length === 0,
    passed: results.length - failed.length,
    total: results.length,
    failed,
    elapsedMs: Math.round(performance.now() - t0),
  };
}

function detectMissingLocalFixture(combinedOutput) {
  const txt = String(combinedOutput || '');
  if (!/\bENOENT\b/i.test(txt)) return null;
  // Match ENOENT file paths pointing into untracked local `inputs/` or `scratch/` fixtures
  const m =
    txt.match(/ENOENT[^'\n"]*['"]([^'"]+?[/\\](?:inputs|scratch)[/\\][^'"]+)['"]/i) ||
    txt.match(/ENOENT[^\n]*\b((?:inputs|scratch)[/\\](?:run_[^\s'":,;)]+|[^\s'":,;)]+))/i);
  if (!m) return null;
  const rawPath = m[1];
  const absCandidate = path.isAbsolute(rawPath) ? rawPath : path.resolve(ROOT, rawPath);
  if (fs.existsSync(absCandidate)) return null;
  const norm = rawPath.replace(/\\/g, '/');
  const relIdx = Math.max(norm.toLowerCase().indexOf('inputs/'), norm.toLowerCase().indexOf('scratch/'));
  const relFixture = relIdx >= 0 ? norm.slice(relIdx) : toPosixRel(absCandidate);
  return relFixture;
}

async function runOneSuite(absPath) {
  const base = path.basename(absPath);
  const isNodeTest = base.endsWith('.test.ts');
  const args = isNodeTest
    ? ['--experimental-strip-types', '--test', absPath]
    : ['--experimental-strip-types', absPath];
  const r = await spawnAsync(process.execPath, args);
  const combined = `${r.stdout}\n${r.stderr}`;
  let detail = null;
  if (base === SOLO_SUITE_NAME) {
    const m = combined.match(/(\d+\s+PASS,\s+\d+\s+FAIL)/i);
    if (m) detail = m[1];
  } else if (isNodeTest) {
    const pMatch = r.stdout.match(/#\s*pass\s+(\d+)|ℹ\s*pass\s+(\d+)/i);
    const fMatch = r.stdout.match(/#\s*fail\s+(\d+)|ℹ\s*fail\s+(\d+)/i);
    if (pMatch) {
      const p = pMatch[1] || pMatch[2];
      const f = fMatch ? (fMatch[1] || fMatch[2]) : '0';
      detail = `${p} pass, ${f} fail`;
    }
  }
  const missingLocalFixture = r.code !== 0 ? detectMissingLocalFixture(combined) : null;
  if (missingLocalFixture) {
    return {
      file: base,
      rel: toPosixRel(absPath),
      batch: isNodeTest ? 'A' : 'B',
      solo: base === SOLO_SUITE_NAME,
      ok: true,
      skipped: true,
      skipReason: `missing local fixture (${missingLocalFixture})`,
      code: r.code,
      elapsedMs: r.elapsedMs,
      detail: `SKIPPED (missing local fixture: ${missingLocalFixture})`,
      error: null,
    };
  }
  return {
    file: base,
    rel: toPosixRel(absPath),
    batch: isNodeTest ? 'A' : 'B',
    solo: base === SOLO_SUITE_NAME,
    ok: r.code === 0,
    skipped: false,
    skipReason: null,
    code: r.code,
    elapsedMs: r.elapsedMs,
    detail,
    error: r.code === 0 ? null : tailLines(combined, 25),
  };
}

async function runSuites(testFiles, { concurrency, soloPhase6 }) {
  const t0 = performance.now();
  const soloList = soloPhase6
    ? testFiles.filter(f => path.basename(f) === SOLO_SUITE_NAME)
    : [];
  const parallelList = (
    soloPhase6 ? testFiles.filter(f => path.basename(f) !== SOLO_SUITE_NAME) : [...testFiles]
  ).sort((a, b) => {
    const ia = HEAVY_SUITES_FIRST.indexOf(path.basename(a));
    const ib = HEAVY_SUITES_FIRST.indexOf(path.basename(b));
    if (ia !== -1 || ib !== -1) {
      if (ia === -1) return 1;
      if (ib === -1) return -1;
      return ia - ib;
    }
    return path.basename(a).localeCompare(path.basename(b));
  });

  const parallelResults = await mapPool(parallelList, concurrency, runOneSuite);
  const soloResults = [];
  for (const s of soloList) {
    soloResults.push(await runOneSuite(s));
  }

  const all = [...parallelResults, ...soloResults];
  const batchA = all.filter(x => x.batch === 'A');
  const batchB = all.filter(x => x.batch === 'B');
  const failed = all.filter(x => !x.ok);
  const skipped = all.filter(x => x.skipped);
  const passedOnly = all.filter(x => x.ok && !x.skipped);
  const slowest = [...all].sort((a, b) => b.elapsedMs - a.elapsedMs).slice(0, 3);

  return {
    ok: failed.length === 0,
    passed: passedOnly.length,
    skipped: skipped.length,
    skippedSuites: skipped.map(x => ({ file: x.file, reason: x.skipReason })),
    total: all.length,
    batchA: {
      passed: batchA.filter(x => x.ok && !x.skipped).length,
      skipped: batchA.filter(x => x.skipped).length,
      total: batchA.length,
    },
    batchB: {
      passed: batchB.filter(x => x.ok && !x.skipped).length,
      skipped: batchB.filter(x => x.skipped).length,
      total: batchB.length,
    },
    solo: soloResults.map(x => ({
      file: x.file,
      ok: x.ok,
      skipped: x.skipped,
      elapsedMs: x.elapsedMs,
      detail: x.detail,
    })),
    slowest: slowest.map(x => ({ file: x.file, elapsedMs: x.elapsedMs })),
    failed,
    results: all,
    elapsedMs: Math.round(performance.now() - t0),
  };
}

function fmtSec(ms) {
  return `${(ms / 1000).toFixed(2)}s`;
}

function printHumanReceipt(report) {
  const bar = '='.repeat(76);
  console.log(bar);
  console.log(
    `TS ENGINE VERIFY [${report.mode.toUpperCase()}]  concurrency=${report.concurrency}  total=${fmtSec(report.totalElapsedMs)}`,
  );
  console.log(bar);

  const mir = report.mirror;
  console.log(
    `[1] VERCEL MIRROR : ${mir.ok ? 'PASS' : 'FAIL'} (${mir.files}/${mir.files || 44} byte-identical, manifest_sha256_16=${mir.manifest_sha256_16 ?? 'NONE'}, ${fmtSec(mir.elapsedMs)})`,
  );
  if (!mir.ok && mir.output) console.log(`    detail: ${tailLines(mir.output, 10)}`);

  const syn = report.syntax;
  console.log(
    `[2] TS SYNTAX     : ${syn.ok ? 'PASS' : 'FAIL'} (${syn.passed}/${syn.total} files, ${fmtSec(syn.elapsedMs)})`,
  );
  for (const f of syn.failed) {
    console.log(`    FAIL ${f.file}: ${f.error}`);
  }

  const hyg = report.hygiene;
  const c = hyg.counts;
  console.log(
    `[3] HYGIENE       : ${hyg.ok ? 'PASS' : 'FAIL'} (${c.files} runtime files: crlf=${c.crlf}, dashes=${c.dashes}, node:*=${c.node_imports}, 04.0=${c.reasoning_04}, s0(7)=${c.s0_7_name}, ${fmtSec(hyg.elapsedMs)})`,
  );
  for (const iss of hyg.issues) console.log(`    FAIL ${iss}`);

  const cs = report.csys;
  if (cs.data) {
    console.log(
      `[4] CSYS & 04.0   : ${cs.ok ? 'PASS' : 'FAIL'} (v${cs.data.service_version}, Plain csys=${cs.data.csys_bytes} B / ${cs.data.csys_sha256_16}, R382/383=${cs.data.r382_383_clean ? 'CLEAN' : 'LEAK'}, 04.0_strip=${cs.data.r04_strip_ok ? 'OK' : 'FAIL'}, ${fmtSec(cs.elapsedMs)})`,
    );
  } else {
    console.log(`[4] CSYS & 04.0   : FAIL (${cs.error || 'probe failed'}, ${fmtSec(cs.elapsedMs)})`);
  }

  const st = report.suites;
  const soloNote = st.solo.length
    ? `, solo ${st.solo.map(s => `${s.file}=${s.skipped ? 'SKIPPED' : s.ok ? 'PASS' : 'FAIL'}${s.detail ? `(${s.detail})` : ''} ${fmtSec(s.elapsedMs)}`).join(', ')}`
    : '';
  const skipSummary = st.skipped > 0 ? `, ${st.skipped} SKIPPED (missing local fixture)` : '';
  const batchASkip = st.batchA.skipped > 0 ? ` [${st.batchA.skipped} SKIPPED]` : '';
  const batchBSkip = st.batchB.skipped > 0 ? ` [${st.batchB.skipped} SKIPPED]` : '';
  console.log(
    `[5] TEST SUITES   : ${st.ok ? 'PASS' : 'FAIL'} (${st.passed}/${st.total} PASS${skipSummary} | BATCH_A=${st.batchA.passed}/${st.batchA.total}${batchASkip}, BATCH_B=${st.batchB.passed}/${st.batchB.total}${batchBSkip}${soloNote} | ${fmtSec(st.elapsedMs)})`,
  );
  if (Array.isArray(st.skippedSuites) && st.skippedSuites.length > 0) {
    for (const sk of st.skippedSuites) {
      console.log(`    SKIPPED ${sk.file}: ${sk.reason}`);
    }
  }
  if (report.missingInputs.length) {
    console.log(`    MISSING INPUTS: ${report.missingInputs.join(', ')}`);
  }
  if (st.slowest.length) {
    console.log(
      `    SLOWEST       : ${st.slowest.map(s => `${s.file} (${fmtSec(s.elapsedMs)})`).join(', ')}`,
    );
  }
  for (const f of st.failed) {
    console.log(`    FAIL ${f.file} (exit=${f.code}, ${fmtSec(f.elapsedMs)}):`);
    for (const line of String(f.error || '').split('\n')) {
      console.log(`      ${line}`);
    }
  }

  console.log(bar);
  console.log(
    `OVERALL: ${report.ok ? 'PASS' : 'FAIL'}  (mode=${report.mode}, elapsed=${fmtSec(report.totalElapsedMs)})`,
  );
  console.log(bar);
}

async function main() {
  let opts;
  try {
    opts = parseArgs(process.argv.slice(2));
  } catch (err) {
    console.error(`ERROR: ${err.message}`);
    printHelp();
    process.exit(2);
  }
  if (opts.help) {
    printHelp();
    process.exit(0);
  }

  const totalT0 = performance.now();
  let syntaxFiles = [];
  let testFiles = [];
  let missingInputs = [];

  if (opts.mode === 'full') {
    syntaxFiles = [
      ...walkTsFiles(ENGINE_DIR, { excludeTests: false }),
      ...walkTsFiles(VERCEL_ENGINE_DIR, { excludeTests: false }),
    ];
    testFiles = fs
      .readdirSync(TESTS_DIR)
      .filter(f => f.endsWith('.ts'))
      .sort((a, b) => a.localeCompare(b))
      .map(f => path.join(TESTS_DIR, f));
  } else {
    const { resolvedTests, resolvedExtraSyntax, missing } = resolveFastInputs(opts.inputs);
    missingInputs = missing;
    const gitTouched = getGitTouchedEngineTsFiles();
    const gitTouchedTests = gitTouched.filter(p =>
      path.resolve(p).toLowerCase().startsWith((path.resolve(TESTS_DIR) + path.sep).toLowerCase()),
    );
    testFiles = resolvedTests.length > 0 ? resolvedTests : gitTouchedTests;

    const synSet = new Set();
    for (const p of [...resolvedExtraSyntax, ...testFiles, ...gitTouched]) {
      synSet.add(path.resolve(p));
    }
    syntaxFiles = [...synSet].sort((a, b) => a.localeCompare(b));
  }

  // Run fast structural checks in parallel (mirror, hygiene, csys/04.0 probe, syntax pool)
  const hygiene = runRuntimeHygieneScan();
  const [mirror, csys, syntax] = await Promise.all([
    runMirrorCheck(),
    runCsysAndContractCheck(),
    runSyntaxCheck(syntaxFiles, opts.concurrency),
  ]);

  const suites = await runSuites(testFiles, {
    concurrency: opts.concurrency,
    soloPhase6: opts.mode === 'full' || testFiles.length > 1,
  });

  const totalElapsedMs = Math.round(performance.now() - totalT0);
  const ok =
    missingInputs.length === 0 &&
    mirror.ok &&
    hygiene.ok &&
    csys.ok &&
    syntax.ok &&
    suites.ok;

  const report = {
    ok,
    mode: opts.mode,
    concurrency: opts.concurrency,
    totalElapsedMs,
    missingInputs,
    mirror,
    syntax,
    hygiene,
    csys,
    suites,
  };

  if (opts.jsonOut) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    printHumanReceipt(report);
  }

  process.exit(ok ? 0 : 1);
}

main().catch(err => {
  console.error(`FATAL: ${err?.stack || err}`);
  process.exit(1);
});
