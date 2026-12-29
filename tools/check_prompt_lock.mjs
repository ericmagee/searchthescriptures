#!/usr/bin/env node
/**
 * node tools/check_prompt_lock.mjs --base <commit>
 * A stored sum of a debater's prompt (prompts/prompt_sums.ts) that differs from the base, or is gone from it, needs an
 * `order` of its own: the operator's words in quotation marks with their date and time, other than those of the base.
 * It exits 1 and names each sum that was renewed without one, and says which seats' files the commit moves.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FILE = 'supabase/functions/debate-engine-ts/prompts/prompt_sums.ts';
const base = process.argv[process.argv.indexOf('--base') + 1];
if (!process.argv.includes('--base') || !base) { console.error('use: --base <commit>'); process.exit(2); }

const load = async source => {
  const { stripTypeScriptTypes } = await import('node:module');
  const mod = await import('data:text/javascript;base64,' + Buffer.from(stripTypeScriptTypes(source)).toString('base64'));
  return new Map(mod.PROMPT_SUMS.map(s => [`${s.file} ${s.name}`, s]));
};
const git = args => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1 << 26 });
git(['rev-parse', '--verify', `${base}^{commit}`]);
const had = git(['ls-tree', '--name-only', base, FILE]).trim() ? await load(git(['show', `${base}:${FILE}`])) : new Map();
const has = await load(fs.readFileSync(path.join(ROOT, FILE), 'utf8'));

const ORDER = /\d{4}-\d{2}-\d{2} \d{2}:\d{2} C[SD]T: "[^"]{10,}"/;
const faults = [];
const moved = new Set();
for (const [key, now] of has) {
  const was = had.get(key);
  if (!was || was.sha256 === now.sha256) continue;
  moved.add(now.file);
  if (now.order === was.order || !ORDER.test(now.order)) faults.push(`${key}: the sum was renewed without the operator's order for it`);
}
for (const [key, was] of had) if (!has.has(key)) { moved.add(was.file); faults.push(`${key}: the sum is gone`); }
for (const f of faults) console.log(`FAIL  ${f}`);
console.log(`${had.size} sums at ${base.slice(0, 12)}, ${has.size} now; files with a renewed sum: ${[...moved].join(', ') || 'none'}`);
console.log(faults.length ? 'PROMPT LOCK CHECK: FAIL' : 'PROMPT LOCK CHECK: PASS');
process.exit(faults.length ? 1 : 0);
