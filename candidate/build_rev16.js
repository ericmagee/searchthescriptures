#!/usr/bin/env node
'use strict';
/**
 * candidate/build_rev16.js
 * Deterministic local staging builder & verifier for PACKAGE: REV16-43759.
 * Builds off:
 *   - live_snapshots/wf_main_rev15_readback.json (versionId bcf72b8c-fc8d-435d-8f31-ec7ac84a38e8)
 *   - live_snapshots/wf_child_rev14_readback.json (versionId d5608c72-db3c-4487-affa-ec6ee9481b86)
 * ZERO live n8n edits and ZERO Supabase writes.
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execFileSync } = require('child_process');
const C = require('../tools/libcore');

const ROOT = path.resolve(__dirname, '..');
const CAND = path.join(ROOT, 'candidate');
const SNAP = path.join(ROOT, 'live_snapshots');
const TOOLS = path.join(ROOT, 'tools');

const BASE_MAIN = path.join(SNAP, 'wf_main_rev15_readback.json');
const BASE_CHILD = path.join(SNAP, 'wf_child_rev14_readback.json');
const PATCH_PATH = path.join(CAND, 'patch_rev16.json');
const OUT_MAIN = path.join(CAND, 'wf_main_rev16_candidate.json');
const OUT_CHILD = path.join(CAND, 'wf_child_rev16_candidate.json');
const UNPACK_MAIN = path.join(CAND, 'unpacked_wf_main_rev16_candidate');
const UNPACK_CHILD = path.join(CAND, 'unpacked_wf_child_rev16_candidate');
const REVERT_PATH = path.join(CAND, 'revert_rev16.json');
const REPORT_PATH = path.join(CAND, 'wf_main_rev16_candidate.report.json');

const EXPECT_MAIN_VERSION = 'bcf72b8c-fc8d-435d-8f31-ec7ac84a38e8';
const EXPECT_CHILD_VERSION = 'd5608c72-db3c-4487-affa-ec6ee9481b86';
const EXPECT_LIB_SHA16 = 'fda71cc32f9fd391';

function sha256(s) {
  return crypto.createHash('sha256').update(s, 'utf8').digest('hex');
}

function canonStr(doc) {
  const w = (doc && doc.workflow) ? doc.workflow : doc;
  const nodes = (w.nodes || [])
    .map(n => [n.name, n.type || null, (n.parameters && n.parameters.jsCode) || ''])
    .sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
  return JSON.stringify({ nodes, connections: w.connections || {} });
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
  // 1. Validate patch hygiene: zero raw CR and zero raw U+2014 in any replace string
  const patchRaw = fs.readFileSync(PATCH_PATH, 'utf8');
  if (/\r/.test(patchRaw)) throw new Error('patch_rev16.json contains raw CR');
  const patch = JSON.parse(patchRaw);
  for (const op of patch.ops || []) {
    if (typeof op.replace === 'string' && (/\r/.test(op.replace) || /\u2014/.test(op.replace))) {
      throw new Error(`op ${op.id} replace string contains raw CR or raw U+2014`);
    }
  }

  // 2. Verify baselines
  const baseMainRaw = fs.readFileSync(BASE_MAIN, 'utf8');
  const baseChildRaw = fs.readFileSync(BASE_CHILD, 'utf8');
  const baseMain = C.loadWorkflow(baseMainRaw);
  const baseChild = C.loadWorkflow(baseChildRaw);
  if (baseMain.wf.versionId !== EXPECT_MAIN_VERSION) {
    throw new Error(`Main baseline versionId mismatch: ${baseMain.wf.versionId} != ${EXPECT_MAIN_VERSION}`);
  }
  if (baseChild.wf.versionId !== EXPECT_CHILD_VERSION) {
    throw new Error(`Child baseline versionId mismatch: ${baseChild.wf.versionId} != ${EXPECT_CHILD_VERSION}`);
  }
  if (baseChild.wf.nodes.some(n => n.name === 'Shared Library')) {
    throw new Error('Expected child workflow to have no Shared Library node (ASK 578)');
  }

  // 3. Clean stale unpacked candidate dirs so no old files remain
  for (const d of [UNPACK_MAIN, UNPACK_CHILD]) {
    if (fs.existsSync(d)) fs.rmSync(d, { recursive: true, force: true });
  }

  // 4. Repack main + child candidates via tools/repack_lib.js
  const repackOut = runNode(path.join(TOOLS, 'repack_lib.js'), [
    '--base', BASE_MAIN,
    '--patch', PATCH_PATH,
    '--out', OUT_MAIN,
    '--child', BASE_CHILD,
    '--child-out', OUT_CHILD,
  ]);
  const repackLedger = JSON.parse(fs.readFileSync(REPORT_PATH, 'utf8'));
  if (!repackLedger.ok) throw new Error('repack_lib.js reported ok=false');
  if (repackLedger.base_lib_sha16 !== EXPECT_LIB_SHA16) {
    throw new Error(`base_lib_sha16 mismatch: ${repackLedger.base_lib_sha16} != ${EXPECT_LIB_SHA16}`);
  }

  // Normalize LF line endings on output JSONs if needed (repack_lib uses single-line JSON.stringify)
  for (const p of [OUT_MAIN, OUT_CHILD]) {
    const raw = fs.readFileSync(p, 'utf8').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
    if (/\r/.test(raw)) throw new Error(`${p} still has raw CR`);
    fs.writeFileSync(p, raw, 'utf8');
  }

  // Verify every changed node has zero raw \r or raw \u2014 in its replace delta / new jsCode (for nodes we touched)
  const candMain = C.loadWorkflow(fs.readFileSync(OUT_MAIN, 'utf8'));
  const candChild = C.loadWorkflow(fs.readFileSync(OUT_CHILD, 'utf8'));
  const baseMainMap = Object.fromEntries(baseMain.wf.nodes.map(n => [n.name, n]));
  const changedMainNodes = [];
  for (const n of candMain.wf.nodes) {
    const b = baseMainMap[n.name];
    if (!b || JSON.stringify(b) !== JSON.stringify(n)) {
      changedMainNodes.push(n.name);
      const code = (n.parameters && n.parameters.jsCode) || '';
      if (/\r/.test(code)) throw new Error(`Changed node ${n.name} jsCode contains raw CR`);
      if (n.name === 'Assume Check Record' && /\u2014/.test(code)) {
        // Only check line 61 / newly added lines; none of our modified lines may hold raw U+2014
        const ls = code.split('\n');
        ls.forEach((l, i) => {
          if ((i + 1 === 61 || i + 1 === 104 || /__pftSrc|through\|thru/.test(l)) && /\u2014/.test(l)) {
            throw new Error(`Assume Check Record L${i + 1} still contains raw U+2014`);
          }
        });
      }
    }
  }
  const expectedChanged = [
    'Assume Check Record',
    'Build Save Body',
    'C1 Extract', 'C2 Extract', 'C3 Extract', 'C4 Extract',
    'D1 Extract', 'D2 Extract', 'D3 Extract', 'D4 Extract',
    'Shared Library',
  ].sort();
  if (JSON.stringify(changedMainNodes.slice().sort()) !== JSON.stringify(expectedChanged)) {
    throw new Error(`Unexpected changed nodes: ${JSON.stringify(changedMainNodes)} vs ${JSON.stringify(expectedChanged)}`);
  }

  // Verify patched LIB lines contain zero raw CR and introduced zero raw U+2014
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

  // 5. Explicit unpack_lib.js verification for both main and child (--lib main)
  const unpackMainOut = JSON.parse(runNode(path.join(TOOLS, 'unpack_lib.js'), [OUT_MAIN, UNPACK_MAIN]));
  if (!unpackMainOut.ok) throw new Error('unpack_lib main failed');
  const unpackChildOut = JSON.parse(runNode(path.join(TOOLS, 'unpack_lib.js'), [OUT_CHILD, UNPACK_CHILD, '--lib', OUT_MAIN]));
  if (!unpackChildOut.ok) throw new Error('unpack_lib child failed');

  // 6. Generate revert snapshot & verify exact reverse round-trip back to baselines
  runNode(path.join(TOOLS, 'make_revert.js'), [
    '--package', 'REV16-43759',
    '--base', BASE_MAIN,
    '--cand', OUT_MAIN,
    '--base-child', BASE_CHILD,
    '--cand-child', OUT_CHILD,
    '--out', REVERT_PATH,
  ]);
  const revRaw = fs.readFileSync(REVERT_PATH, 'utf8').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  fs.writeFileSync(REVERT_PATH, revRaw, 'utf8');
  const revObj = JSON.parse(revRaw);
  const restoreCheck = (candDoc, baseDoc, revSection, label) => {
    const rw = JSON.parse(JSON.stringify(candDoc.wf));
    const snapMap = Object.fromEntries((revSection.nodes || []).map(x => [x.node, x.base_jsCode]));
    for (const n of rw.nodes) {
      if (Object.prototype.hasOwnProperty.call(snapMap, n.name)) {
        n.parameters.jsCode = snapMap[n.name];
      }
    }
    const rSha = sha256(JSON.stringify(rw));
    const bSha = sha256(JSON.stringify(baseDoc.wf));
    if (rSha !== bSha) throw new Error(`${label} revert round-trip SHA-256 mismatch: ${rSha} != ${bSha}`);
    return rSha;
  };
  const restoredMainSha = restoreCheck(candMain, baseMain, revObj.main, 'main');
  const restoredChildSha = restoreCheck(candChild, baseChild, revObj.child, 'child');

  // 7. Run verify_canon_md5.py & verify_manual_pointers.py
  const canonPyOut = runPython(path.join(TOOLS, 'verify_canon_md5.py'), [
    BASE_MAIN, OUT_MAIN, BASE_CHILD, OUT_CHILD,
  ]);
  const ptrPyOut = JSON.parse(runPython(path.join(TOOLS, 'verify_manual_pointers.py'), [
    '--opdoc', path.join(ROOT, 'inputs', 'operational_doc_v148.md'),
    '--manual-dir', path.join(ROOT, 'inputs', 'manual_all_v341'),
    '--main-wf', OUT_MAIN,
  ]));
  if (!ptrPyOut.ok) throw new Error('verify_manual_pointers.py failed');

  // 8. Check Build Save Body L290 untouched (conceded_split skipped per #493)
  const baseBsb = baseMain.wf.nodes.find(n => n.name === 'Build Save Body').parameters.jsCode.split('\n');
  const candBsb = candMain.wf.nodes.find(n => n.name === 'Build Save Body').parameters.jsCode.split('\n');
  if (baseBsb[289] !== candBsb[289] || !/conceded_split:__CSP/.test(candBsb[289])) {
    throw new Error('Build Save Body L290 (conceded_split) was unexpectedly modified!');
  }

  console.log(JSON.stringify({
    ok: true,
    package: 'REV16-43759',
    base_main_versionId: EXPECT_MAIN_VERSION,
    base_child_versionId: EXPECT_CHILD_VERSION,
    base_lib_sha16: repackLedger.base_lib_sha16,
    new_lib_sha16: repackLedger.new_lib_sha16,
    lib_lines_total: unpackMainOut.lib_lines,
    lib_lines_changed: repackLedger.lib_lines_changed.map(x => x.lib_index),
    changed_main_nodes: changedMainNodes,
    child_changed: repackLedger.child_changed,
    child_stubs_verified: unpackChildOut.stub_nodes,
    main_checks: unpackMainOut.checks,
    child_checks: unpackChildOut.checks,
    verify_rest_of_json_identical: repackLedger.verify_rest_of_json_identical,
    verify_child_rest_of_json_identical: repackLedger.verify_child_rest_of_json_identical,
    verify_no_new_computed_dollar: repackLedger.verify_no_new_computed_dollar,
    revert_roundtrip_main_sha256: restoredMainSha,
    revert_roundtrip_child_sha256: restoredChildSha,
    canon_md5_output: canonPyOut.trim().split('\n'),
    manual_pointer_findings: ptrPyOut.pointer_findings_count,
    conceded_split_untouched: true,
  }, null, 2));
}

try {
  main();
} catch (err) {
  console.error('BUILD_REV16 FAILED:', err && err.stack ? err.stack : err);
  process.exit(1);
}
