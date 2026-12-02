#!/usr/bin/env node
'use strict';
/**
 * candidate/rev17_bugs/build_rev17_bugs.js
 * Deterministic local staging builder & verifier for REV17-43866-BUGS (Track 1).
 * Builds cleanly off live_snapshots/wf_main_rev16_readback.json.
 * ZERO live n8n edits and ZERO Supabase writes.
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execFileSync } = require('child_process');
const C = require('../../tools/libcore');

const ROOT = path.resolve(__dirname, '../..');
const DIR = __dirname;
const SNAP = path.join(ROOT, 'live_snapshots');
const TOOLS = path.join(ROOT, 'tools');

const BASE_MAIN = path.join(SNAP, 'wf_main_rev16_readback.json');
const PATCH_PATH = path.join(DIR, 'patch_rev17_bugs.json');
const OUT_MAIN = path.join(DIR, 'wf_main_rev17_bugs_candidate.json');
const UNPACK_MAIN = path.join(DIR, 'unpacked_wf_main_rev17_bugs_candidate');
const REVERT_PATH = path.join(DIR, 'revert_rev17_bugs.json');
const REPORT_PATH = path.join(DIR, 'wf_main_rev17_bugs_candidate.report.json');

const EXPECT_MAIN_VERSION = '1bf4ef91-7efc-4bb8-b34e-8356d66eb7d6';
const EXPECT_LIB_SHA16 = 'e0a246fcc73fe39a';

function sha256(s) {
  return crypto.createHash('sha256').update(s, 'utf8').digest('hex');
}

function runNode(script, args) {
  try {
    return execFileSync(process.execPath, [script, ...args], {
      cwd: ROOT,
      encoding: 'utf8',
      maxBuffer: 32 * 1024 * 1024,
    });
  } catch (e) {
    throw new Error(`node ${path.basename(script)} failed (code ${e.status}):\n${e.stdout || ''}\n${e.stderr || ''}`);
  }
}

function runPython(script, args) {
  const bins = ['python', 'python3', 'py'];
  let lastErr = null;
  for (const b of bins) {
    try {
      return execFileSync(b, [script, ...args], {
        cwd: ROOT,
        encoding: 'utf8',
        maxBuffer: 16 * 1024 * 1024,
      });
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr;
}

function main() {
  // 1. Patch hygiene: zero raw CR and zero raw U+2014 in any replace string
  const patchRaw = fs.readFileSync(PATCH_PATH, 'utf8');
  if (/\r/.test(patchRaw)) throw new Error('patch_rev17_bugs.json contains raw CR');
  const patch = JSON.parse(patchRaw);
  for (const op of patch.ops || []) {
    if (typeof op.replace === 'string' && (/\r/.test(op.replace) || /\u2014/.test(op.replace))) {
      throw new Error(`op ${op.id} replace string contains raw CR or raw U+2014`);
    }
  }

  // 2. Verify baseline
  const baseMainRaw = fs.readFileSync(BASE_MAIN, 'utf8');
  const baseMain = C.loadWorkflow(baseMainRaw);
  if (baseMain.wf.versionId !== EXPECT_MAIN_VERSION) {
    throw new Error(`Main baseline versionId mismatch: ${baseMain.wf.versionId} != ${EXPECT_MAIN_VERSION}`);
  }

  // 3. Clean stale unpacked candidate dir
  if (fs.existsSync(UNPACK_MAIN)) fs.rmSync(UNPACK_MAIN, { recursive: true, force: true });

  // 4. Repack main candidate via tools/repack_lib.js
  runNode(path.join(TOOLS, 'repack_lib.js'), [
    '--base', BASE_MAIN,
    '--patch', PATCH_PATH,
    '--out', OUT_MAIN,
  ]);
  const repackLedger = JSON.parse(fs.readFileSync(REPORT_PATH, 'utf8'));
  if (!repackLedger.ok) throw new Error('repack_lib.js reported ok=false');
  if (repackLedger.base_lib_sha16 !== EXPECT_LIB_SHA16) {
    throw new Error(`base_lib_sha16 mismatch: ${repackLedger.base_lib_sha16} != ${EXPECT_LIB_SHA16}`);
  }

  // Normalize LF
  const outRaw = fs.readFileSync(OUT_MAIN, 'utf8').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  fs.writeFileSync(OUT_MAIN, outRaw, 'utf8');

  const candMain = C.loadWorkflow(outRaw);
  const baseMainMap = Object.fromEntries(baseMain.wf.nodes.map(n => [n.name, n]));
  const changedMainNodes = [];
  for (const n of candMain.wf.nodes) {
    const b = baseMainMap[n.name];
    if (!b || JSON.stringify(b) !== JSON.stringify(n)) {
      changedMainNodes.push(n.name);
      const code = (n.parameters && n.parameters.jsCode) || '';
      if (/\r/.test(code)) throw new Error(`Changed node ${n.name} jsCode contains raw CR`);
    }
  }
  if (JSON.stringify(changedMainNodes) !== JSON.stringify(['Shared Library'])) {
    throw new Error(`Expected only ['Shared Library'] to change, got: ${JSON.stringify(changedMainNodes)}`);
  }

  // Verify patched LIB lines contain zero raw CR and zero newly introduced raw U+2014
  const candLib = C.splitLib(candMain.wf.nodes.find(n => n.name === 'Shared Library').parameters.jsCode);
  const baseLib = C.splitLib(baseMain.wf.nodes.find(n => n.name === 'Shared Library').parameters.jsCode);
  for (const ch of repackLedger.lib_lines_changed || []) {
    const lineText = candLib.lines[ch.lib_index];
    const baseText = baseLib.lines[ch.lib_index];
    if (/\r/.test(lineText)) throw new Error(`Changed LIB[${ch.lib_index}] contains raw CR`);
    const cand2014 = (lineText.match(/\u2014/g) || []).length;
    const base2014 = (baseText.match(/\u2014/g) || []).length;
    if (cand2014 > base2014) {
      throw new Error(`Changed LIB[${ch.lib_index}] introduced raw U+2014 (${cand2014} > ${base2014})`);
    }
  }

  // Verify L[452] and L[3461] signatures intact and sharing L[453..460]
  if (!/function unxaCheck/.test(candLib.lines[452]) || !/function unxaCheck/.test(candLib.lines[3461])) {
    throw new Error('unxaCheck signature missing at L452 or L3461');
  }

  // 5. Explicit unpack_lib.js verification
  const unpackMainOut = JSON.parse(runNode(path.join(TOOLS, 'unpack_lib.js'), [OUT_MAIN, UNPACK_MAIN]));
  if (!unpackMainOut.ok) throw new Error('unpack_lib main failed');

  // 6. Generate revert snapshot & verify exact reverse round-trip back to baseline
  runNode(path.join(TOOLS, 'make_revert.js'), [
    '--package', 'REV17-43866-BUGS',
    '--base', BASE_MAIN,
    '--cand', OUT_MAIN,
    '--out', REVERT_PATH,
  ]);
  const revRaw = fs.readFileSync(REVERT_PATH, 'utf8').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  fs.writeFileSync(REVERT_PATH, revRaw, 'utf8');
  const revObj = JSON.parse(revRaw);
  const rw = JSON.parse(JSON.stringify(candMain.wf));
  const snapMap = Object.fromEntries((revObj.main.nodes || []).map(x => [x.node, x.base_jsCode]));
  for (const n of rw.nodes) {
    if (Object.prototype.hasOwnProperty.call(snapMap, n.name)) {
      n.parameters.jsCode = snapMap[n.name];
    }
  }
  const rSha = sha256(JSON.stringify(rw));
  const bSha = sha256(JSON.stringify(baseMain.wf));
  if (rSha !== bSha) throw new Error(`main revert round-trip SHA-256 mismatch: ${rSha} != ${bSha}`);

  // 7. Run verify_canon_md5.py & verify_manual_pointers.py
  const canonPyOut = runPython(path.join(TOOLS, 'verify_canon_md5.py'), [BASE_MAIN, OUT_MAIN]);
  const ptrPyOut = JSON.parse(runPython(path.join(TOOLS, 'verify_manual_pointers.py'), [
    '--opdoc', path.join(ROOT, 'inputs', 'operational_doc_live.md'),
    '--manual-dir', path.join(ROOT, 'inputs', 'manual_all_v341'),
    '--main-wf', OUT_MAIN,
  ]));
  if (!ptrPyOut.ok) throw new Error('verify_manual_pointers.py failed');

  // 8. Check Build Save Body L290 untouched (conceded_split per #493) & zero drift_guard leak in changed LIB lines
  const baseBsb = baseMain.wf.nodes.find(n => n.name === 'Build Save Body').parameters.jsCode.split('\n');
  const candBsb = candMain.wf.nodes.find(n => n.name === 'Build Save Body').parameters.jsCode.split('\n');
  if (baseBsb[289] !== candBsb[289] || !/conceded_split:__CSP/.test(candBsb[289])) {
    throw new Error('Build Save Body L290 (conceded_split) was unexpectedly modified!');
  }
  for (const ch of repackLedger.lib_lines_changed || []) {
    if (/drift_guard|DG-\d+/i.test(candLib.lines[ch.lib_index])) {
      throw new Error(`Changed LIB[${ch.lib_index}] contains prohibited drift_guard/DG- text`);
    }
  }

  console.log(JSON.stringify({
    ok: true,
    package: 'REV17-43866-BUGS',
    base_main_versionId: EXPECT_MAIN_VERSION,
    base_lib_sha16: repackLedger.base_lib_sha16,
    new_lib_sha16: repackLedger.new_lib_sha16,
    lib_lines_total: unpackMainOut.lib_lines,
    lib_lines_changed: repackLedger.lib_lines_changed.map(x => x.lib_index),
    changed_main_nodes: changedMainNodes,
    main_checks: unpackMainOut.checks,
    verify_rest_of_json_identical: repackLedger.verify_rest_of_json_identical,
    verify_no_new_computed_dollar: repackLedger.verify_no_new_computed_dollar,
    revert_roundtrip_main_sha256: rSha,
    canon_md5_output: canonPyOut.trim().split('\n'),
    manual_pointer_findings: ptrPyOut.pointer_findings_count,
    conceded_split_untouched: true,
  }, null, 2));
}

try {
  main();
} catch (err) {
  console.error('BUILD_REV17_BUGS FAILED:', err && err.stack ? err.stack : err);
  process.exit(1);
}
