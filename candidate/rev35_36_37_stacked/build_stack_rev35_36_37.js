'use strict';
/**
 * Builds the ASK 445 Combined 3-Package Stack (Rev 35 v2 + Rev 36 + Rev 37) offline
 * on a fresh copy of live_snapshots/wf_main_rev33_34_readback.json (03f82822).
 *
 * Outputs:
 *   - patch_stack_rev35_36_37.json
 *   - wf_main_rev35_36_37_stacked.json (+ .report.json)
 *   - update_workflow_ops_rev35_36_37.json
 *   - revert_rev35_36_37.json (full stack byte-exact revert to 03f82822)
 *   - revert_pkg_rev35_from_stack.json (ASK 445 per-package revert)
 *   - revert_pkg_rev36_from_stack.json (ASK 445 per-package revert)
 *   - revert_pkg_rev37_from_stack.json (ASK 445 per-package revert)
 *   - manifest.json
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const assert = require('assert');
const { execFileSync } = require('child_process');
const C = require('../../tools/libcore.js');

const ROOT = path.resolve(__dirname, '..', '..');
const BASE_PATH = path.join(ROOT, 'live_snapshots', 'wf_main_rev33_34_readback.json');
const P35_PATH = path.join(ROOT, 'candidate', 'rev35_gemini_sendback_and_stand', 'patch_rev35_main.json');
const P36_PATH = path.join(ROOT, 'candidate', 'rev36_gate_b7_and_cure_fp', 'patch_rev36_main.json');
const P37_PATH = path.join(ROOT, 'candidate', 'rev37_cost_capture_complete', 'patch_rev37_main.json');
const REPACK_SCRIPT = path.join(ROOT, 'tools', 'repack_lib.js');

const PATCH_STACK_PATH = path.join(__dirname, 'patch_stack_rev35_36_37.json');
const TMP_REPACK_PATH = path.join(__dirname, '_wf_main_stack_repacked.json');
const OUT_PATH = path.join(__dirname, 'wf_main_rev35_36_37_stacked.json');
const OPS_PATH = path.join(__dirname, 'update_workflow_ops_rev35_36_37.json');
const REVERT_PATH = path.join(__dirname, 'revert_rev35_36_37.json');
const MANIFEST_PATH = path.join(__dirname, 'manifest.json');

const EA_SAVE_ID = 'a37ea5a0-3737-4e37-9a37-ea5a00000037';
const EA_SAVE_NAME = 'Get Early Alternate Save';

const sha256 = (s) => crypto.createHash('sha256').update(s, 'utf8').digest('hex');

function assertZeroCollisions(p35, p36, p37) {
  const keysOf = (p) => {
    const lib = new Set(), map = new Set(), nodes = new Set();
    for (const o of p.ops) {
      if (o.target === 'lib') lib.add(o.lib_index);
      else if (o.target === 'map_edit') map.add(o.key + '@' + o.p_index);
      else if (o.node) nodes.add(o.node);
    }
    return { lib, map, nodes };
  };
  const k35 = keysOf(p35), k36 = keysOf(p36), k37 = keysOf(p37);
  const inter = (a, b) => [...a].filter(x => b.has(x));
  for (const [label, arr] of [
    ['LIB 35x36', inter(k35.lib, k36.lib)],
    ['LIB 35x37', inter(k35.lib, k37.lib)],
    ['LIB 36x37', inter(k36.lib, k37.lib)],
    ['MAP 35x36', inter(k35.map, k36.map)],
    ['MAP 35x37', inter(k35.map, k37.map)],
    ['MAP 36x37', inter(k36.map, k37.map)],
    ['Node 35x36', inter(k35.nodes, k36.nodes)],
    ['Node 35x37', inter(k35.nodes, k37.nodes)],
    ['Node 36x37', inter(k36.nodes, k37.nodes)],
  ]) {
    assert.strictEqual(arr.length, 0, 'Collision detected on ' + label + ': ' + JSON.stringify(arr));
  }
}

function buildPartialStack(label, opsList, includeEaSave) {
  const tmpPatch = path.join(__dirname, '_tmp_patch_' + label + '.json');
  const tmpOut = path.join(__dirname, '_tmp_out_' + label + '.json');
  fs.writeFileSync(tmpPatch, JSON.stringify({
    name: 'PARTIAL-' + label,
    base_version_id: '03f82822-58c8-48ef-b844-00b8f8ba948a',
    ops: opsList,
  }, null, 2), 'utf8');
  execFileSync(process.execPath, [REPACK_SCRIPT, '--base', BASE_PATH, '--patch', tmpPatch, '--out', tmpOut], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  const { wf } = C.loadWorkflow(fs.readFileSync(tmpOut, 'utf8'));
  if (includeEaSave) {
    const getEA = wf.nodes.find(n => n.name === 'Get Early Alternate');
    const eaSaveNode = JSON.parse(JSON.stringify(getEA));
    eaSaveNode.id = EA_SAVE_ID;
    eaSaveNode.name = EA_SAVE_NAME;
    eaSaveNode.position = [12456, 0];
    eaSaveNode.alwaysOutputData = true;
    eaSaveNode.onError = 'continueRegularOutput';
    wf.nodes.push(eaSaveNode);
    wf.connections['Derive Outcome'].main[0] = [{ node: EA_SAVE_NAME, type: 'main', index: 0 }];
    wf.connections[EA_SAVE_NAME] = { main: [[{ node: 'Panel Done', type: 'main', index: 0 }]] };
  }
  for (const f of [tmpPatch, tmpOut, tmpOut + '.report.json', tmpOut.replace(/\.json$/, '.report.json')]) {
    if (fs.existsSync(f)) fs.unlinkSync(f);
  }
  const unpackedPartial = path.join(__dirname, 'unpacked_' + path.basename(tmpOut, '.json'));
  if (fs.existsSync(unpackedPartial)) fs.rmSync(unpackedPartial, { recursive: true, force: true });
  return wf;
}

function diffToOps(fromWf, toWf, pkgLabel) {
  const fromByName = Object.fromEntries(fromWf.nodes.map(n => [n.name, n]));
  const toByName = Object.fromEntries(toWf.nodes.map(n => [n.name, n]));
  const ops = [];
  for (const n of toWf.nodes) {
    const f = fromByName[n.name];
    if (f && f.parameters && n.parameters && f.parameters.jsCode !== n.parameters.jsCode) {
      ops.push({
        type: 'updateNode',
        nodeId: n.id,
        nodeName: n.name,
        updates: { parameters: { ...n.parameters, jsCode: n.parameters.jsCode } },
      });
    }
  }
  if (fromByName[EA_SAVE_NAME] && !toByName[EA_SAVE_NAME]) {
    ops.push({ type: 'removeConnection', source: 'Derive Outcome', target: EA_SAVE_NAME, sourceOutput: 'main', sourceIndex: 0, targetInput: 'main', targetIndex: 0 });
    ops.push({ type: 'removeConnection', source: EA_SAVE_NAME, target: 'Panel Done', sourceOutput: 'main', sourceIndex: 0, targetInput: 'main', targetIndex: 0 });
    ops.push({ type: 'addConnection', source: 'Derive Outcome', target: 'Panel Done', sourceOutput: 'main', sourceIndex: 0, targetInput: 'main', targetIndex: 0 });
    ops.push({ type: 'removeNode', nodeId: EA_SAVE_ID, nodeName: EA_SAVE_NAME });
  }
  return {
    workflowId: 'moMxiV4Irg1uRBZN',
    package: pkgLabel,
    operations: ops,
  };
}

function main() {
  const p35 = JSON.parse(fs.readFileSync(P35_PATH, 'utf8'));
  const p36 = JSON.parse(fs.readFileSync(P36_PATH, 'utf8'));
  const p37 = JSON.parse(fs.readFileSync(P37_PATH, 'utf8'));
  assertZeroCollisions(p35, p36, p37);

  const combinedPatch = {
    name: 'REV35V3-36-37V2-STACKED',
    description: 'ASK 445 Combined 3-Package Stack v2: Rev 35 v3 (Gemini body.contents + LIB[2094] K-G7 standing FORCED + S-E + DECLARED CHAIN/i; ASK 517 stand() untouched) + Rev 36 (E-GATE B7 + drvStripQ + Cure/K-G7 + Assume Check Build) + Rev 37 v2 (Cure/FUM __cc_carried + multi-pass R2 __a379_passes + Get Early Alternate Save + WALL-13989 payload_sha dedupe).',
    base_version_id: '03f82822-58c8-48ef-b844-00b8f8ba948a',
    ops: [...p35.ops, ...p36.ops, ...p37.ops],
  };
  fs.writeFileSync(PATCH_STACK_PATH, JSON.stringify(combinedPatch, null, 2) + '\n', 'utf8');

  console.log('[stack] Running repack_lib.js with ' + combinedPatch.ops.length + ' combined ops...');
  const out = execFileSync(process.execPath, [
    REPACK_SCRIPT,
    '--base', BASE_PATH,
    '--patch', PATCH_STACK_PATH,
    '--out', TMP_REPACK_PATH,
  ], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  console.log(out.trim());
  const summary = JSON.parse(out);
  assert.strictEqual(summary.ok, true);

  const baseRaw = fs.readFileSync(BASE_PATH, 'utf8');
  const repackedRaw = fs.readFileSync(TMP_REPACK_PATH, 'utf8');
  const { wf: baseWf } = C.loadWorkflow(baseRaw);
  const { wrapper, wf: candWf } = C.loadWorkflow(repackedRaw);

  const changedNames = summary.nodes_changed.map(x =>
    typeof x === 'string' ? x.split(':').slice(1).join(':') : x.node
  ).sort();
  assert.strictEqual(changedNames.length, 22, 'Expected 22 modified code nodes, got ' + changedNames.length);

  // Add Get Early Alternate Save (from Rev 37)
  const getEA = candWf.nodes.find(n => n.name === 'Get Early Alternate');
  const eaSaveNode = JSON.parse(JSON.stringify(getEA));
  eaSaveNode.id = EA_SAVE_ID;
  eaSaveNode.name = EA_SAVE_NAME;
  eaSaveNode.position = [12456, 0];
  eaSaveNode.alwaysOutputData = true;
  eaSaveNode.onError = 'continueRegularOutput';
  candWf.nodes.push(eaSaveNode);
  candWf.connections['Derive Outcome'].main[0] = [{ node: EA_SAVE_NAME, type: 'main', index: 0 }];
  candWf.connections[EA_SAVE_NAME] = { main: [[{ node: 'Panel Done', type: 'main', index: 0 }]] };

  const finalObj = wrapper ? { ...wrapper, data: candWf } : candWf;
  const finalRaw = JSON.stringify(finalObj, null, 2);
  fs.writeFileSync(OUT_PATH, finalRaw, 'utf8');
  if (fs.existsSync(TMP_REPACK_PATH + '.report.json')) {
    fs.renameSync(TMP_REPACK_PATH + '.report.json', OUT_PATH + '.report.json');
  }
  const altRepackRep = TMP_REPACK_PATH.replace(/\.json$/, '.report.json');
  if (fs.existsSync(altRepackRep)) {
    fs.renameSync(altRepackRep, OUT_PATH + '.report.json');
  }
  if (fs.existsSync(TMP_REPACK_PATH)) fs.unlinkSync(TMP_REPACK_PATH);
  const unpackedMain = path.join(__dirname, 'unpacked_' + path.basename(TMP_REPACK_PATH, '.json'));
  if (fs.existsSync(unpackedMain)) fs.rmSync(unpackedMain, { recursive: true, force: true });

  // Build full forward ops + full revert ops
  const updateOps = [];
  const revertOps = [];
  const nodeHashes = {};
  for (const name of changedNames) {
    const bNode = baseWf.nodes.find(x => x.name === name);
    const cNode = candWf.nodes.find(x => x.name === name);
    nodeHashes[name] = {
      id: cNode.id,
      base_sha256: sha256(bNode.parameters.jsCode),
      cand_sha256: sha256(cNode.parameters.jsCode),
      base_len: bNode.parameters.jsCode.length,
      cand_len: cNode.parameters.jsCode.length,
      delta_chars: cNode.parameters.jsCode.length - bNode.parameters.jsCode.length,
    };
    updateOps.push({ type: 'updateNode', nodeId: cNode.id, nodeName: name, updates: { parameters: { ...cNode.parameters, jsCode: cNode.parameters.jsCode } } });
    revertOps.push({ type: 'updateNode', nodeId: bNode.id, nodeName: name, updates: { parameters: { ...bNode.parameters, jsCode: bNode.parameters.jsCode } } });
  }
  updateOps.push({ type: 'addNode', node: eaSaveNode });
  updateOps.push({ type: 'removeConnection', source: 'Derive Outcome', target: 'Panel Done', sourceOutput: 'main', sourceIndex: 0, targetInput: 'main', targetIndex: 0 });
  updateOps.push({ type: 'addConnection', source: 'Derive Outcome', target: EA_SAVE_NAME, sourceOutput: 'main', sourceIndex: 0, targetInput: 'main', targetIndex: 0 });
  updateOps.push({ type: 'addConnection', source: EA_SAVE_NAME, target: 'Panel Done', sourceOutput: 'main', sourceIndex: 0, targetInput: 'main', targetIndex: 0 });

  revertOps.push({ type: 'removeConnection', source: 'Derive Outcome', target: EA_SAVE_NAME, sourceOutput: 'main', sourceIndex: 0, targetInput: 'main', targetIndex: 0 });
  revertOps.push({ type: 'removeConnection', source: EA_SAVE_NAME, target: 'Panel Done', sourceOutput: 'main', sourceIndex: 0, targetInput: 'main', targetIndex: 0 });
  revertOps.push({ type: 'addConnection', source: 'Derive Outcome', target: 'Panel Done', sourceOutput: 'main', sourceIndex: 0, targetInput: 'main', targetIndex: 0 });
  revertOps.push({ type: 'removeNode', nodeId: EA_SAVE_ID, nodeName: EA_SAVE_NAME });

  fs.writeFileSync(OPS_PATH, JSON.stringify({ workflowId: 'moMxiV4Irg1uRBZN', package: 'REV35-36-37-STACKED', base_version_id: baseWf.versionId, operations: updateOps }, null, 2) + '\n', 'utf8');
  fs.writeFileSync(REVERT_PATH, JSON.stringify({ workflowId: 'moMxiV4Irg1uRBZN', package: 'REV35-36-37-STACKED', reverts_to_version_id: baseWf.versionId, operations: revertOps }, null, 2) + '\n', 'utf8');

  // ASK 445 per-package revert files (peel off each package cleanly while keeping the other 2)
  const wf36_37 = buildPartialStack('without_rev35', [...p36.ops, ...p37.ops], true);
  const wf35_37 = buildPartialStack('without_rev36', [...p35.ops, ...p37.ops], true);
  const wf35_36 = buildPartialStack('without_rev37', [...p35.ops, ...p36.ops], false);

  fs.writeFileSync(path.join(__dirname, 'revert_pkg_rev35_from_stack.json'), JSON.stringify(diffToOps(candWf, wf36_37, 'REVERT-REV35-FROM-STACK'), null, 2) + '\n', 'utf8');
  fs.writeFileSync(path.join(__dirname, 'revert_pkg_rev36_from_stack.json'), JSON.stringify(diffToOps(candWf, wf35_37, 'REVERT-REV36-FROM-STACK'), null, 2) + '\n', 'utf8');
  fs.writeFileSync(path.join(__dirname, 'revert_pkg_rev37_from_stack.json'), JSON.stringify(diffToOps(candWf, wf35_36, 'REVERT-REV37-FROM-STACK'), null, 2) + '\n', 'utf8');

  const manifest = {
    package: 'REV35V3-36-37V2-STACKED',
    packages_included: ['REV35-V3-GEMINI-SENDBACK-KG7-SE-C4P', 'REV36-GATE-B7-CURE-FP-AND-PRESS', 'REV37-V2-COST-CAPTURE-COMPLETE'],
    workflow_id: 'moMxiV4Irg1uRBZN',
    base_file: 'live_snapshots/wf_main_rev33_34_readback.json',
    base_version_id: baseWf.versionId,
    base_lib_sha16: summary.base_lib_sha16,
    new_lib_sha16: summary.new_lib_sha16,
    base_map_sha16_engine: summary.base_map_sha16_engine,
    new_map_sha16_engine: summary.new_map_sha16_engine,
    candidate_file: 'candidate/rev35_36_37_stacked/wf_main_rev35_36_37_stacked.json',
    candidate_sha256: sha256(finalRaw),
    base_nodes_count: baseWf.nodes.length,
    cand_nodes_count: candWf.nodes.length,
    nodes_modified_count: changedNames.length,
    nodes_modified: changedNames,
    nodes_added: [EA_SAVE_NAME],
    map_sources_changed_count: Object.keys(summary.map_n_changed || {}).length,
    node_hashes: nodeHashes,
    ops_file: 'candidate/rev35_36_37_stacked/update_workflow_ops_rev35_36_37.json',
    revert_file: 'candidate/rev35_36_37_stacked/revert_rev35_36_37.json',
    per_package_reverts: [
      'candidate/rev35_36_37_stacked/revert_pkg_rev35_from_stack.json',
      'candidate/rev35_36_37_stacked/revert_pkg_rev36_from_stack.json',
      'candidate/rev35_36_37_stacked/revert_pkg_rev37_from_stack.json',
    ],
  };
  fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2) + '\n', 'utf8');

  console.log('[stack] Built successfully:');
  console.log('  nodes_modified (' + changedNames.length + '):', changedNames.join(', '));
  console.log('  nodes_added (1):', EA_SAVE_NAME);
  console.log('  map_sources_changed (' + manifest.map_sources_changed_count + ')');
  console.log('  lib_sha16:', summary.base_lib_sha16, '->', summary.new_lib_sha16);
  console.log('  map_sha16_engine:', summary.base_map_sha16_engine, '->', summary.new_map_sha16_engine);
  console.log('  candidate_sha256:', manifest.candidate_sha256);
}

main();
