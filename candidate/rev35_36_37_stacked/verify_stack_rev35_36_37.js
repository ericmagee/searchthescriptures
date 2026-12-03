'use strict';
/**
 * Comprehensive offline verification suite for the ASK 445 Combined 3-Package Stack
 * (Rev 35 v2 + Rev 36 + Rev 37 -> wf_main_rev35_36_37_stacked.json):
 *   S1: Exact 22 modified + 1 added node (499 -> 500), wiring, hashes, byte-exact full revert,
 *       AND all 3 ASK 445 per-package revert files cleanly peel off their package with 8/8 unpack_lib PASS
 *   S2: Full Rev 35 v2 behavioral test suite (T2..T6) executed directly against wf_main_rev35_36_37_stacked.json
 *   S3: Full Rev 36 behavioral test suite (T2..T7) executed directly against wf_main_rev35_36_37_stacked.json
 *   S4: Full Rev 37 behavioral test suite (T2..T6) executed directly against wf_main_rev35_36_37_stacked.json
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const assert = require('assert');
const { execFileSync } = require('child_process');
const C = require('../../tools/libcore.js');

const ROOT = path.resolve(__dirname, '..', '..');
const BASE_PATH = path.join(ROOT, 'live_snapshots', 'wf_main_rev33_34_readback.json');
const STACK_PATH = path.join(__dirname, 'wf_main_rev35_36_37_stacked.json');
const MANIFEST_PATH = path.join(__dirname, 'manifest.json');
const REVERT_PATH = path.join(__dirname, 'revert_rev35_36_37.json');
const UNPACK_SCRIPT = path.join(ROOT, 'tools', 'unpack_lib.js');

const sha256 = (s) => crypto.createHash('sha256').update(s, 'utf8').digest('hex');

function applyOps(wf, ops) {
  const clone = JSON.parse(JSON.stringify(wf));
  for (const op of ops) {
    if (op.type === 'updateNode') {
      clone.nodes.find(x => x.id === op.nodeId).parameters.jsCode = op.updates.parameters.jsCode;
    } else if (op.type === 'removeNode') {
      clone.nodes = clone.nodes.filter(x => x.id !== op.nodeId);
      delete clone.connections[op.nodeName];
    } else if (op.type === 'removeConnection') {
      const br = clone.connections[op.source] && clone.connections[op.source][op.sourceOutput];
      if (br && br[op.sourceIndex]) br[op.sourceIndex] = br[op.sourceIndex].filter(e => e.node !== op.target);
    } else if (op.type === 'addConnection') {
      clone.connections[op.source][op.sourceOutput][op.sourceIndex].push({ node: op.target, type: op.targetInput, index: op.targetIndex });
    }
  }
  return clone;
}

function runPackageBehavioralSuite(label, scriptPath, candConstPattern, t1StartMarker, t2StartMarker) {
  console.log('\n=== ' + label + ' (against wf_main_rev35_36_37_stacked.json) ===');
  let src = fs.readFileSync(scriptPath, 'utf8');
  assert(candConstPattern.test(src), label + ': CAND_PATH pattern not found');
  src = src.replace(candConstPattern, "const CAND_PATH = " + JSON.stringify(STACK_PATH) + ";");
  src = src.replace(/const manifest = JSON\.parse\(fs\.readFileSync\(MANIFEST_PATH, 'utf8'\)\);/, "const manifest = {};");
  const i1 = src.indexOf(t1StartMarker);
  const i2 = src.indexOf(t2StartMarker);
  assert(i1 >= 0 && i2 > i1, label + ': T1/T2 markers not found');
  src = src.slice(0, i1) + '  // [T1 replaced by stack S1 check]\n  const baseByName = Object.fromEntries(baseWf.nodes.map(n => [n.name, n]));\n  const candByName = Object.fromEntries(candWf.nodes.map(n => [n.name, n]));\n  ' + src.slice(i2);
  const tmpRun = path.join(path.dirname(scriptPath), '_tmp_stack_verify_' + label.replace(/[^a-z0-9]/gi, '_') + '.js');
  fs.writeFileSync(tmpRun, src, 'utf8');
  try {
    const out = execFileSync(process.execPath, [tmpRun], { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
    console.log(out.trim());
  } finally {
    if (fs.existsSync(tmpRun)) fs.unlinkSync(tmpRun);
  }
}

function main() {
  const { wf: baseWf } = C.loadWorkflow(fs.readFileSync(BASE_PATH, 'utf8'));
  const { wf: stackWf } = C.loadWorkflow(fs.readFileSync(STACK_PATH, 'utf8'));
  const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));

  console.log('--- S1: Exact 22 modified + 1 added node (499 -> 500), hashes, full & per-package reverts ---');
  assert.strictEqual(baseWf.nodes.length, 499);
  assert.strictEqual(stackWf.nodes.length, 500);
  const baseByName = Object.fromEntries(baseWf.nodes.map(n => [n.name, n]));
  const stackByName = Object.fromEntries(stackWf.nodes.map(n => [n.name, n]));
  const modified = baseWf.nodes.filter(n => JSON.stringify(n) !== JSON.stringify(stackByName[n.name])).map(n => n.name).sort();
  assert.deepStrictEqual(modified, manifest.nodes_modified.slice().sort());
  assert.strictEqual(modified.length, 22);
  const added = stackWf.nodes.filter(n => !baseByName[n.name]).map(n => n.name);
  assert.deepStrictEqual(added, ['Get Early Alternate Save']);

  for (const name of modified) {
    assert.strictEqual(manifest.node_hashes[name].base_sha256, sha256(baseByName[name].parameters.jsCode));
    assert.strictEqual(manifest.node_hashes[name].cand_sha256, sha256(stackByName[name].parameters.jsCode));
  }

  // Full stack byte-exact revert
  const revFull = JSON.parse(fs.readFileSync(REVERT_PATH, 'utf8'));
  assert.strictEqual(JSON.stringify(applyOps(stackWf, revFull.operations)), JSON.stringify(baseWf), 'Full stack revert roundtrip failed');

  // ASK 445 per-package reverts: each must yield a valid 8/8 unpack_lib workflow
  for (const [revFile, expectedNodes] of [
    ['revert_pkg_rev35_from_stack.json', 500],
    ['revert_pkg_rev36_from_stack.json', 500],
    ['revert_pkg_rev37_from_stack.json', 499],
  ]) {
    const r = JSON.parse(fs.readFileSync(path.join(__dirname, revFile), 'utf8'));
    const peeled = applyOps(stackWf, r.operations);
    assert.strictEqual(peeled.nodes.length, expectedNodes, revFile + ' node count mismatch');
    const tmpWf = path.join(__dirname, '_tmp_peeled_' + revFile);
    fs.writeFileSync(tmpWf, JSON.stringify(peeled, null, 2), 'utf8');
    try {
      const checkOut = JSON.parse(execFileSync(process.execPath, [UNPACK_SCRIPT, tmpWf, '--check'], { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 }));
      assert.strictEqual(checkOut.ok, true, revFile + ' unpack_lib failed');
    } finally {
      if (fs.existsSync(tmpWf)) fs.unlinkSync(tmpWf);
    }
  }
  console.log('PASS S1: 22 modified + 1 added node, hashes, full byte-exact revert, and all 3 ASK 445 per-package reverts PASS 8/8 unpack_lib');

  // S2: Full Rev 35 v2 behavioral suite
  runPackageBehavioralSuite(
    'S2_REV35_V2',
    path.join(ROOT, 'candidate', 'rev35_gemini_sendback_and_stand', 'verify_rev35.js'),
    /const CAND_PATH = path\.join\(__dirname, 'wf_main_rev35\.json'\);/,
    '// T1: Exact 16/499 diff',
    '// T2: Fix 1'
  );

  // S3: Full Rev 36 behavioral suite
  runPackageBehavioralSuite(
    'S3_REV36',
    path.join(ROOT, 'candidate', 'rev36_gate_b7_and_cure_fp', 'verify_rev36.js'),
    /const CAND_PATH = path\.join\(__dirname, 'wf_main_rev36\.json'\);/,
    '// T1: Exact 2/499 diff',
    '// T2: Fix 1A'
  );

  // S4: Full Rev 37 behavioral suite
  runPackageBehavioralSuite(
    'S4_REV37',
    path.join(ROOT, 'candidate', 'rev37_cost_capture_complete', 'verify_rev37.js'),
    /const CAND_PATH = path\.join\(__dirname, 'wf_main_rev37\.json'\);/,
    '// T1: Exact diff',
    '// T2: Known-bad 1'
  );

  console.log('\nALL COMBINED STACK (REV 35 V2 + REV 36 + REV 37) VERIFICATION SUITES PASSED (4/4).');
}

main();
