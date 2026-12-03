'use strict';
/**
 * Builds Revision 37 (REV37-COST-CAPTURE-COMPLETE) offline on a copy of
 * live_snapshots/wf_main_rev33_34_readback.json (03f82822-58c8-48ef-b844-00b8f8ba948a).
 *
 * Step 1: Applies patch_rev37_main.json via tools/repack_lib.js (6 modified code nodes + Shared Library).
 * Step 2: Adds save-time HTTP Request node "Get Early Alternate Save" (clone of Get Early Alternate)
 *         wired Derive Outcome[main[0]] -> Get Early Alternate Save -> Panel Done
 *         (preserving Derive Outcome[main[1]] -> Panel Failure Note and Panel Done -> Panel Tokens & Shadow Gate?).
 * Step 3: Writes update_workflow_ops_rev37.json, byte-exact revert_rev37.json, and manifest.json.
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const assert = require('assert');
const { execFileSync } = require('child_process');
const C = require('../../tools/libcore.js');

const ROOT = path.resolve(__dirname, '..', '..');
const BASE_PATH = path.join(ROOT, 'live_snapshots', 'wf_main_rev33_34_readback.json');
const PATCH_PATH = path.join(__dirname, 'patch_rev37_main.json');
const TMP_REPACK_PATH = path.join(__dirname, '_wf_main_rev37_repacked.json');
const OUT_PATH = path.join(__dirname, 'wf_main_rev37.json');
const OPS_PATH = path.join(__dirname, 'update_workflow_ops_rev37.json');
const REVERT_PATH = path.join(__dirname, 'revert_rev37.json');
const MANIFEST_PATH = path.join(__dirname, 'manifest.json');
const REPACK_SCRIPT = path.join(ROOT, 'tools', 'repack_lib.js');

const EA_SAVE_ID = 'a37ea5a0-3737-4e37-9a37-ea5a00000037';
const EA_SAVE_NAME = 'Get Early Alternate Save';

const sha256 = (s) => crypto.createHash('sha256').update(s, 'utf8').digest('hex');

function main() {
  assert(fs.existsSync(BASE_PATH), 'Missing base snapshot: ' + BASE_PATH);
  assert(fs.existsSync(PATCH_PATH), 'Missing patch spec: ' + PATCH_PATH);

  console.log('[rev37] Running repack_lib.js on base:', BASE_PATH);
  const out = execFileSync(process.execPath, [
    REPACK_SCRIPT,
    '--base', BASE_PATH,
    '--patch', PATCH_PATH,
    '--out', TMP_REPACK_PATH,
  ], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  console.log(out.trim());

  const summary = JSON.parse(out);
  assert.strictEqual(summary.ok, true, 'repack_lib.js did not return ok=true');

  const baseRaw = fs.readFileSync(BASE_PATH, 'utf8');
  const repackedRaw = fs.readFileSync(TMP_REPACK_PATH, 'utf8');
  const { wf: baseWf } = C.loadWorkflow(baseRaw);
  const { wrapper, wf: candWf } = C.loadWorkflow(repackedRaw);

  const changedNames = summary.nodes_changed.map(x =>
    typeof x === 'string' ? x.split(':').slice(1).join(':') : x.node
  ).sort();
  assert.strictEqual(changedNames.length, 6, 'Expected 6 code nodes changed by repack, got ' + changedNames.length);

  for (const name of changedNames) {
    if (name === 'Shared Library') continue;
    const n = candWf.nodes.find(x => x.name === name);
    const err = C.compileCheck(n.parameters.jsCode, name);
    if (err) throw new Error('Syntax error in node ' + name + ': ' + err);
  }

  // Add Get Early Alternate Save (exact clone of Get Early Alternate)
  assert(!candWf.nodes.some(n => n.name === EA_SAVE_NAME), EA_SAVE_NAME + ' already exists');
  const getEA = candWf.nodes.find(n => n.name === 'Get Early Alternate');
  assert(getEA, 'Missing Get Early Alternate template node');
  const eaSaveNode = JSON.parse(JSON.stringify(getEA));
  eaSaveNode.id = EA_SAVE_ID;
  eaSaveNode.name = EA_SAVE_NAME;
  eaSaveNode.position = [12456, 0];
  eaSaveNode.alwaysOutputData = true;
  eaSaveNode.onError = 'continueRegularOutput';
  candWf.nodes.push(eaSaveNode);

  // Wire Derive Outcome[main[0]] -> Get Early Alternate Save -> Panel Done
  // Preserving Derive Outcome[main[1]] -> Panel Failure Note and Panel Done -> Panel Tokens + Shadow Gate?
  assert(
    candWf.connections['Derive Outcome'] &&
    Array.isArray(candWf.connections['Derive Outcome'].main) &&
    candWf.connections['Derive Outcome'].main[0] &&
    candWf.connections['Derive Outcome'].main[0].length === 1 &&
    candWf.connections['Derive Outcome'].main[0][0].node === 'Panel Done',
    'Unexpected Derive Outcome main[0] wiring'
  );
  candWf.connections['Derive Outcome'].main[0] = [{ node: EA_SAVE_NAME, type: 'main', index: 0 }];
  candWf.connections[EA_SAVE_NAME] = { main: [[{ node: 'Panel Done', type: 'main', index: 0 }]] };

  // Write final candidate workflow JSON
  const finalObj = wrapper ? { ...wrapper, data: candWf } : candWf;
  const finalRaw = JSON.stringify(finalObj, null, 2);
  fs.writeFileSync(OUT_PATH, finalRaw, 'utf8');
  // Preserve repack report alongside final candidate and remove temp file
  if (fs.existsSync(TMP_REPACK_PATH + '.report.json')) {
    fs.renameSync(TMP_REPACK_PATH + '.report.json', OUT_PATH + '.report.json');
  }
  if (fs.existsSync(TMP_REPACK_PATH)) fs.unlinkSync(TMP_REPACK_PATH);
  const unpackedTmpDir = path.join(__dirname, 'unpacked_' + path.basename(TMP_REPACK_PATH, '.json'));
  if (fs.existsSync(unpackedTmpDir)) fs.rmSync(unpackedTmpDir, { recursive: true, force: true });

  // Build update_workflow ops + byte-exact revert ops
  const updateOps = [];
  const revertOps = [];
  const nodeHashes = {};

  for (const name of changedNames) {
    const bNode = baseWf.nodes.find(x => x.name === name);
    const cNode = candWf.nodes.find(x => x.name === name);
    assert(bNode && cNode && bNode.id === cNode.id, 'Node mismatch for ' + name);
    const bCode = bNode.parameters.jsCode;
    const cCode = cNode.parameters.jsCode;
    assert.notStrictEqual(bCode, cCode, 'Unchanged jsCode for ' + name);
    nodeHashes[name] = {
      id: cNode.id,
      base_sha256: sha256(bCode),
      cand_sha256: sha256(cCode),
      base_len: bCode.length,
      cand_len: cCode.length,
      delta_chars: cCode.length - bCode.length,
    };
    updateOps.push({
      type: 'updateNode',
      nodeId: cNode.id,
      nodeName: name,
      updates: { parameters: { ...cNode.parameters, jsCode: cCode } },
    });
    revertOps.push({
      type: 'updateNode',
      nodeId: bNode.id,
      nodeName: name,
      updates: { parameters: { ...bNode.parameters, jsCode: bCode } },
    });
  }

  updateOps.push({ type: 'addNode', node: eaSaveNode });
  updateOps.push({ type: 'removeConnection', source: 'Derive Outcome', target: 'Panel Done', sourceOutput: 'main', sourceIndex: 0, targetInput: 'main', targetIndex: 0 });
  updateOps.push({ type: 'addConnection', source: 'Derive Outcome', target: EA_SAVE_NAME, sourceOutput: 'main', sourceIndex: 0, targetInput: 'main', targetIndex: 0 });
  updateOps.push({ type: 'addConnection', source: EA_SAVE_NAME, target: 'Panel Done', sourceOutput: 'main', sourceIndex: 0, targetInput: 'main', targetIndex: 0 });

  revertOps.push({ type: 'removeConnection', source: 'Derive Outcome', target: EA_SAVE_NAME, sourceOutput: 'main', sourceIndex: 0, targetInput: 'main', targetIndex: 0 });
  revertOps.push({ type: 'removeConnection', source: EA_SAVE_NAME, target: 'Panel Done', sourceOutput: 'main', sourceIndex: 0, targetInput: 'main', targetIndex: 0 });
  revertOps.push({ type: 'addConnection', source: 'Derive Outcome', target: 'Panel Done', sourceOutput: 'main', sourceIndex: 0, targetInput: 'main', targetIndex: 0 });
  revertOps.push({ type: 'removeNode', nodeId: EA_SAVE_ID, nodeName: EA_SAVE_NAME });

  fs.writeFileSync(OPS_PATH, JSON.stringify({
    workflowId: 'moMxiV4Irg1uRBZN',
    package: 'REV37-V2-COST-CAPTURE-COMPLETE',
    base_version_id: baseWf.versionId,
    operations: updateOps,
  }, null, 2) + '\n', 'utf8');

  fs.writeFileSync(REVERT_PATH, JSON.stringify({
    workflowId: 'moMxiV4Irg1uRBZN',
    package: 'REV37-V2-COST-CAPTURE-COMPLETE',
    reverts_to_version_id: baseWf.versionId,
    operations: revertOps,
  }, null, 2) + '\n', 'utf8');

  const candParts = C.splitLib(candWf.nodes.find(n => n.name === 'Shared Library').parameters.jsCode);
  const mapChanged = Object.keys(summary.map_n_changed || {}).sort().map(k => ({
    entry: k,
    old_n: summary.map_n_changed[k].old,
    new_n: summary.map_n_changed[k].new,
    sha256: sha256(C.rebuild(candParts.lines, candParts.map[k])),
  }));

  const manifest = {
    package: 'REV37-V2-COST-CAPTURE-COMPLETE',
    workflow_id: 'moMxiV4Irg1uRBZN',
    base_file: 'live_snapshots/wf_main_rev33_34_readback.json',
    base_version_id: baseWf.versionId,
    base_lib_sha16: summary.base_lib_sha16,
    new_lib_sha16: summary.new_lib_sha16,
    base_map_sha16_engine: summary.base_map_sha16_engine,
    new_map_sha16_engine: summary.new_map_sha16_engine,
    candidate_file: 'candidate/rev37_cost_capture_complete/wf_main_rev37.json',
    candidate_sha256: sha256(finalRaw),
    base_nodes_count: baseWf.nodes.length,
    cand_nodes_count: candWf.nodes.length,
    nodes_modified_count: changedNames.length,
    nodes_modified: changedNames,
    nodes_added: [EA_SAVE_NAME],
    node_hashes: nodeHashes,
    map_sources_changed_count: mapChanged.length,
    map_sources_changed: mapChanged,
    ops_file: 'candidate/rev37_cost_capture_complete/update_workflow_ops_rev37.json',
    revert_file: 'candidate/rev37_cost_capture_complete/revert_rev37.json',
  };
  fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2) + '\n', 'utf8');

  console.log('[rev37] Built successfully:');
  console.log('  nodes_modified (' + changedNames.length + '):', changedNames.join(', '));
  console.log('  nodes_added (1):', EA_SAVE_NAME);
  console.log('  map_sources_changed (' + mapChanged.length + ')');
  console.log('  lib_sha16:', summary.base_lib_sha16, '->', summary.new_lib_sha16);
  console.log('  map_sha16_engine:', summary.base_map_sha16_engine, '->', summary.new_map_sha16_engine);
  console.log('  candidate_sha256:', manifest.candidate_sha256);
}

main();
