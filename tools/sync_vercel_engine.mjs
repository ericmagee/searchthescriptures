#!/usr/bin/env node
/**
 * Deterministic engine sync tool (`supabase/functions/debate-engine-ts/` -> `vercel-dashboard/engine/`).
 *
 * - Copies all runtime `.ts` files (excluding `tests/`) from the single source of truth
 *   `supabase/functions/debate-engine-ts/` into `vercel-dashboard/engine/`.
 * - Removes stale files from `vercel-dashboard/engine/` that no longer exist in source.
 * - `--check` mode: verifies 100% byte-for-byte SHA-256 parity and zero extra files without
 *   modifying anything; exits 0 iff identical, non-zero otherwise.
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const SRC_DIR = path.join(ROOT, 'supabase', 'functions', 'debate-engine-ts');
const DST_DIR = path.join(ROOT, 'vercel-dashboard', 'engine');

function walkRuntimeTsFiles(dir, baseDir = dir) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    if (entry.isDirectory()) {
      if (entry.name === 'tests' || entry.name === 'node_modules' || entry.name.startsWith('.')) continue;
      out.push(...walkRuntimeTsFiles(path.join(dir, entry.name), baseDir));
    } else if (entry.isFile() && entry.name.endsWith('.ts')) {
      const full = path.join(dir, entry.name);
      out.push(path.relative(baseDir, full).replace(/\\/g, '/'));
    }
  }
  return out;
}

function sha256Hex(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

function runCheck() {
  const srcFiles = walkRuntimeTsFiles(SRC_DIR);
  const dstFiles = walkRuntimeTsFiles(DST_DIR);
  const srcSet = new Set(srcFiles);
  const mismatches = [];

  for (const rel of srcFiles) {
    const sp = path.join(SRC_DIR, rel);
    const dp = path.join(DST_DIR, rel);
    if (!fs.existsSync(dp)) {
      mismatches.push(`MISSING in dst: ${rel}`);
      continue;
    }
    const sb = fs.readFileSync(sp);
    const db = fs.readFileSync(dp);
    if (sha256Hex(sb) !== sha256Hex(db)) {
      mismatches.push(`HASH_MISMATCH: ${rel}`);
    }
  }
  for (const rel of dstFiles) {
    if (!srcSet.has(rel)) {
      mismatches.push(`EXTRA in dst: ${rel}`);
    }
  }

  if (mismatches.length > 0) {
    console.error(`SYNC CHECK FAILED (${mismatches.length} issue(s)):`);
    for (const m of mismatches) console.error('  - ' + m);
    process.exit(1);
  }
  const combinedHash = sha256Hex(
    Buffer.concat(srcFiles.map(rel => Buffer.from(rel + ':' + sha256Hex(fs.readFileSync(path.join(SRC_DIR, rel))) + '\n'))),
  );
  console.log(`SYNC CHECK PASS: ${srcFiles.length} runtime TS files byte-identical (manifest_sha256_16=${combinedHash.slice(0, 16)})`);
}

function runSync() {
  const srcFiles = walkRuntimeTsFiles(SRC_DIR);
  const srcSet = new Set(srcFiles);
  let copied = 0;
  let unchanged = 0;
  let removed = 0;

  for (const rel of srcFiles) {
    const sp = path.join(SRC_DIR, rel);
    const dp = path.join(DST_DIR, rel);
    const sb = fs.readFileSync(sp);
    if (fs.existsSync(dp) && sha256Hex(fs.readFileSync(dp)) === sha256Hex(sb)) {
      unchanged++;
      continue;
    }
    fs.mkdirSync(path.dirname(dp), { recursive: true });
    fs.writeFileSync(dp, sb);
    copied++;
  }

  const dstFiles = walkRuntimeTsFiles(DST_DIR);
  for (const rel of dstFiles) {
    if (!srcSet.has(rel)) {
      fs.unlinkSync(path.join(DST_DIR, rel));
      removed++;
    }
  }

  console.log(`SYNC COMPLETE: total=${srcFiles.length} copied=${copied} unchanged=${unchanged} removed=${removed}`);
  runCheck();
}

if (process.argv.includes('--check')) {
  runCheck();
} else {
  runSync();
}
