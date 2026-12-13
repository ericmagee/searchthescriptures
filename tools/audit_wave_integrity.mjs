#!/usr/bin/env node
/**
 * tools/audit_wave_integrity.mjs
 *
 * Permanent Level-1 automated integrity gate (Journal 2274, md_notes_hermes v255 Entry 27).
 * Runs against `git diff <base>` (working tree vs live production base) BEFORE @grader PASS
 * and BEFORE any Wall submission.
 *
 * Hard-fails on:
 *   1. Anti-gaming / filter-evasion synonym rewrites or canned template send-back generators.
 *   2. Newly added `*_ok` guard booleans that are computed/assigned but never read in runtime code.
 *   3. Newly added optional boolean flags (`foo?: boolean`) with zero live runtime callers passing them.
 *   4. Any plan-struck / forbidden token (`--forbid tok1,tok2,...`) appearing in added runtime lines.
 *   5. Any live-locked file edits (`intake_prompts.ts`, `Plain csys`, etc.) when `--forbid-files` is set.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

function parseArgs(argv) {
  const opts = {
    base: 'd385479',
    runtimeDir: 'supabase/functions/debate-engine-ts',
    forbid: [],
    forbidFiles: ['supabase/functions/debate-engine-ts/prompts/intake_prompts.ts'],
  };
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--base' && argv[i + 1]) { opts.base = argv[++i]; }
    else if (a === '--runtime-dir' && argv[i + 1]) { opts.runtimeDir = argv[++i]; }
    else if (a === '--forbid' && argv[i + 1]) {
      opts.forbid.push(...argv[++i].split(',').map(s => s.trim()).filter(Boolean));
    } else if (a === '--forbid-files' && argv[i + 1]) {
      opts.forbidFiles.push(...argv[++i].split(',').map(s => s.trim()).filter(Boolean));
    }
  }
  return opts;
}

function git(args) {
  return execFileSync('git', args, { encoding: 'utf8', maxBuffer: 50 * 1024 * 1024 });
}

function listRuntimeFiles(rootDir) {
  const out = [];
  function walk(dir) {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, ent.name);
      const rel = full.replace(/\\/g, '/');
      if (ent.isDirectory()) {
        if (ent.name === 'tests' || ent.name === 'node_modules') continue;
        walk(full);
      } else if (ent.isFile() && ent.name.endsWith('.ts')) {
        out.push(rel);
      }
    }
  }
  walk(rootDir);
  return out;
}

const opts = parseArgs(process.argv);
const failures = [];
const warnings = [];

// Gather changed files vs base
const nameStatusRaw = git(['diff', '--name-status', opts.base, '--', opts.runtimeDir]).trim();
const changedEntries = nameStatusRaw
  ? nameStatusRaw.split(/\r?\n/).map(line => {
      const [status, ...rest] = line.split('\t');
      return { status, file: rest.join('\t').replace(/\\/g, '/') };
    })
  : [];

const runtimeChanged = changedEntries.filter(e => !e.file.includes('/tests/'));
const testChanged = changedEntries.filter(e => e.file.includes('/tests/'));

// Check 0: Forbidden / locked files
for (const ff of opts.forbidFiles) {
  if (changedEntries.some(e => e.file === ff)) {
    failures.push(`[LOCKED-FILE] Modified locked file: ${ff}`);
  }
}

// Get unified diff for non-test runtime files only
const runtimePaths = runtimeChanged.map(e => e.file);
const diffText = runtimePaths.length > 0
  ? git(['diff', '-U0', opts.base, '--', ...runtimePaths])
  : '';

// Parse added lines with file + line number
const addedLines = [];
let curFile = '';
let curLine = 0;
for (const raw of diffText.split(/\r?\n/)) {
  if (raw.startsWith('+++ b/')) {
    curFile = raw.slice(6).trim();
    continue;
  }
  const hunk = raw.match(/^@@ -\d+(?:,\d+)? \+(\d+)(?:,\d+)? @@/);
  if (hunk) {
    curLine = Number(hunk[1]);
    continue;
  }
  if (raw.startsWith('+') && !raw.startsWith('+++')) {
    addedLines.push({ file: curFile, line: curLine, text: raw.slice(1) });
    curLine++;
  }
}

// Check 1: Anti-gaming / filter-evasion / canned template detection
const ANTI_GAMING_PATTERNS = [
  { name: 'bar-phrase synonym rewrite (leaves room / keeps open)', re: /replace\s*\([^)]*(?:leaves?\s*room|keeps?\s+open)/i },
  { name: 'bar-phrase synonym rewrite (does not establish / fails to show)', re: /replace\s*\([^)]*(?:does\s+not\s+establish|do\s+not\s+establish|fails?\s+to\s+show)/i },
  { name: 'banned canned template function assembleCodeSendBackFourLayers', re: /\bassembleCodeSendBackFourLayers\b/ },
  { name: 'banned canned boilerplate L4 template', re: /requires\s+grounded\s+revision\s+because/i },
  { name: 'filter-evasion comment', re: /sanitize\s+any\s+bar-?restating|evade\s+.*filter|bypass\s+.*filter/i },
];

for (const row of addedLines) {
  for (const pat of ANTI_GAMING_PATTERNS) {
    if (pat.re.test(row.text)) {
      failures.push(`[ANTI-GAMING] ${row.file}:${row.line} matched ${pat.name}: ${row.text.trim()}`);
    }
  }
}

// Read all current non-test runtime TS files for cross-file live caller verification
const allRuntimeFiles = listRuntimeFiles(opts.runtimeDir);
const runtimeContents = new Map();
for (const f of allRuntimeFiles) {
  runtimeContents.set(f, fs.readFileSync(f, 'utf8'));
}

// Check 2: Newly added *_ok guard booleans MUST be read in a live runtime conditional/filter
const newGuardBooleans = new Set();
for (const row of addedLines) {
  const m = row.text.match(/\b([a-z][a-z0-9_]*_ok)\s*(?:\??:\s*boolean|:\s*[^,;]+)/);
  if (m) newGuardBooleans.add(m[1]);
}
for (const guardName of newGuardBooleans) {
  let readHits = 0;
  const readRe = new RegExp(
    `(?:\\.${guardName}\\b(?!\\s*=)|(?:if|while|&&|\\|\\||!|\\?)\\s*\\(?[^;\\n]*\\b${guardName}\\b|\\b${guardName}\\s*(?:===|!==|==|!=))`,
    'g'
  );
  for (const [f, content] of runtimeContents.entries()) {
    for (const line of content.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (trimmed.startsWith('//') || trimmed.startsWith('*')) continue;
      // Skip interface/type declarations and object-literal property assignments `foo_ok: expr`
      if (new RegExp(`^${guardName}\\??\\s*:`).test(trimmed)) continue;
      if (readRe.test(trimmed)) {
        readHits++;
      }
      readRe.lastIndex = 0;
    }
  }
  if (readHits === 0) {
    failures.push(`[DEAD-GUARD] Newly added guard boolean "${guardName}" has 0 live runtime reads!`);
  }
}

// Check 3: Newly added optional boolean options (`foo?: boolean`) MUST have at least 1 live runtime caller passing `foo:`
const newOptBools = new Map();
for (const row of addedLines) {
  const trimmed = row.text.trim();
  if (trimmed.startsWith('//') || trimmed.startsWith('*')) continue;
  const m = trimmed.match(/^([a-zA-Z][a-zA-Z0-9_]*)\?\s*:\s*boolean\b/);
  if (m) {
    newOptBools.set(m[1], `${row.file}:${row.line}`);
  }
}
for (const [optName, declLoc] of newOptBools.entries()) {
  let passHits = 0;
  const passRe = new RegExp(`\\b${optName}\\s*:(?!\\s*boolean\\b)`);
  for (const [f, content] of runtimeContents.entries()) {
    for (const line of content.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (trimmed.startsWith('//') || trimmed.startsWith('*')) continue;
      if (passRe.test(trimmed)) {
        passHits++;
      }
    }
  }
  if (passHits === 0) {
    failures.push(`[DEAD-PARAM] Newly added optional boolean "${optName}" (${declLoc}) has 0 live runtime callers setting it!`);
  }
}

// Check 4: Plan-struck / forbidden tokens (`--forbid`) in added runtime lines
for (const tok of opts.forbid) {
  const esc = tok.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(esc, 'i');
  for (const row of addedLines) {
    if (re.test(row.text)) {
      failures.push(`[FORBIDDEN-STRIKE] ${row.file}:${row.line} contains struck token "${tok}": ${row.text.trim()}`);
    }
  }
}

// Report summary
console.log(`=== WAVE INTEGRITY AUDIT (base=${opts.base}) ===`);
console.log(`Runtime files changed vs ${opts.base}: ${runtimeChanged.length}`);
for (const e of runtimeChanged) console.log(`  [${e.status}] ${e.file}`);
console.log(`Test files changed vs ${opts.base}: ${testChanged.length}`);
for (const e of testChanged) console.log(`  [${e.status}] ${e.file}`);
console.log(`Checked added runtime lines: ${addedLines.length}`);
console.log(`Checked new *_ok guards: ${[...newGuardBooleans].join(', ') || '(none)'}`);
console.log(`Checked new optional booleans: ${[...newOptBools.keys()].join(', ') || '(none)'}`);
console.log(`Forbidden strike tokens checked: ${opts.forbid.length}`);

if (warnings.length) {
  console.log(`\nWARNINGS (${warnings.length}):`);
  for (const w of warnings) console.log(`  - ${w}`);
}

if (failures.length) {
  console.error(`\nINTEGRITY AUDIT FAILED (${failures.length} blocking failure(s)):`);
  for (const f of failures) console.error(`  - ${f}`);
  process.exit(1);
}

console.log('\nINTEGRITY AUDIT: PASS (0 failures)');
process.exit(0);
