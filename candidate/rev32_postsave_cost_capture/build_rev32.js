'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = path.resolve(__dirname, '..', '..');
const OUT_DIR = __dirname;

function argVal(flag, defVal) {
  const i = process.argv.indexOf(flag);
  return (i >= 0 && i + 1 < process.argv.length) ? process.argv[i + 1] : defVal;
}

const BASE_PATH = path.resolve(ROOT, argVal('--base', 'live_snapshots/wf_main_rev29_readback.json'));
const OUT_WF_NAME = argVal('--out-wf', 'wf_main_rev32_candidate.json');
const OUT_MANIFEST_NAME = argVal('--out-manifest', 'manifest.json');
const IS_STACKED = OUT_WF_NAME !== 'wf_main_rev32_candidate.json';

function sha256(str) {
  return crypto.createHash('sha256').update(str, 'utf8').digest('hex');
}

function md5(str) {
  return crypto.createHash('md5').update(str, 'utf8').digest('hex');
}

function pyJsonDumps(val) {
  if (val === null) return 'null';
  const t = typeof val;
  if (t === 'boolean') return val ? 'true' : 'false';
  if (t === 'number') return Number.isFinite(val) ? String(val) : 'null';
  if (t === 'string') return JSON.stringify(val);
  if (Array.isArray(val)) return '[' + val.map(pyJsonDumps).join(', ') + ']';
  if (t === 'object') {
    const keys = Object.keys(val).sort();
    return '{' + keys.map(k => JSON.stringify(k) + ': ' + pyJsonDumps(val[k])).join(', ') + '}';
  }
  return 'null';
}

function canonicalWorkflow(wf) {
  const nodes = wf.nodes
    .map(n => [n.name || '', n.type || '', (n.parameters && n.parameters.jsCode) || ''])
    .sort((a, b) => {
      for (let i = 0; i < 3; i++) {
        if (a[i] < b[i]) return -1;
        if (a[i] > b[i]) return 1;
      }
      return 0;
    });
  return pyJsonDumps({ connections: wf.connections || {}, nodes });
}

// Exact 30 post-Check Save critical-path cure/merge nodes (6 Shared Library consumers + 24 adjacent cure/FUM/alternate merge nodes)
const TARGET_NODES = [
  // Group 1: Post-Check Save Shared Library cure/merge consumers (6)
  'Panel Cure Normalize 1',
  'Panel Cure Normalize 2',
  'Panel Cure Normalize 3',
  'Panel Cure Check',
  'Alternate Cure Normalize',
  'Alternate Merge Seat',
  // Group 2: Adjacent post-Check Save cure/FUM/alternate merge critical-path nodes (24)
  'Panel Cure Build 1',
  'Panel Cure Build 2',
  'Panel Cure Build 3',
  'Panel Cure Call 1 openrouter',
  'Panel Cure Call 2 openrouter',
  'Panel Cure Call 3 openrouter',
  'Alternate Cure Build',
  'Alternate Cure Call openrouter',
  'FUM Call Panel 1 openrouter',
  'FUM Call Panel 2 openrouter',
  'FUM Call Panel 3 openrouter',
  'FUM Call Alternate openrouter',
  'FUM Merge Panel 1',
  'FUM Merge Panel 2',
  'FUM Merge Panel 3',
  'FUM Merge Alternate',
  'Alternate Build',
  'Alternate Payloads',
  'Alt Seated',
  'Alternate Merge 1',
  'Alternate Merge',
  'Second Alternate?',
  'Library Sha (ASK 422a)',
  'Pass Accumulate'
];

// Hard exclusions that MUST NEVER be touched
const HARD_EXCLUSIONS = new Set([
  'Cure Check',
  'Cure Normalize',
  'Cure Build',
  'Cure Call openrouter',
  'Provider Removed Stop',
  'Panel Failure Note',
  'Dry Failed?',
  'Dry Failure Stop',
  'Panel Tokens',
  'Write Tokens?',
  'Write Tokens',
  'Get Row',
  'Get Judgments',
  'Get Verse',
  'Get Guards',
  'Format Markdown',
  'Plain Rule Lines',
  'Save to Drive',
  'Raise If Incomplete',
  'Failure Salvage',
  'Salvage Save',
  'Salvage Tokens',
  'Salvage Write Tokens',
  'Save Incomplete to Drive',
  'Salvage Stop'
]);

const ALLOWED_TYPES = new Set(['n8n-nodes-base.code', 'n8n-nodes-base.executeWorkflow']);
const SINK_NODE = 'Panel Failure Note';

function bfsFrom(connections, start) {
  const seen = new Set([start]);
  const q = [start];
  while (q.length) {
    const cur = q.shift();
    const c = connections[cur];
    if (!c || !c.main) continue;
    for (const out of c.main) {
      for (const e of (out || [])) {
        if (e && e.node && !seen.has(e.node)) {
          seen.add(e.node);
          q.push(e.node);
        }
      }
    }
  }
  return seen;
}

function main() {
  const baseRaw = fs.readFileSync(BASE_PATH, 'utf8');
  const baseWf = JSON.parse(baseRaw);
  const candWf = JSON.parse(baseRaw);

  const baseCanonStr = canonicalWorkflow(baseWf);
  const baseCanonMd5 = md5(baseCanonStr);
  const baseCanonBytes = Buffer.byteLength(baseCanonStr, 'utf8');

  const reachable = bfsFrom(baseWf.connections || {}, 'Check Save');
  if (!baseWf.nodes.some(n => n.name === SINK_NODE)) {
    throw new Error('Sink node missing: ' + SINK_NODE);
  }

  // Assert Cure Check and Cure Normalize are NOT reachable from Check Save
  if (reachable.has('Cure Check') || reachable.has('Cure Normalize')) {
    throw new Error('Unexpected reachability of pre-Save Cure Check / Cure Normalize');
  }

  const ops = [];
  const revertOps = [];
  const nodeHashes = {};

  for (const name of TARGET_NODES) {
    if (HARD_EXCLUSIONS.has(name)) throw new Error('Target is in HARD_EXCLUSIONS: ' + name);
    if (!reachable.has(name)) throw new Error('Target is not reachable from Check Save: ' + name);

    const baseNode = baseWf.nodes.find(n => n.name === name);
    const candNode = candWf.nodes.find(n => n.name === name);
    if (!baseNode || !candNode) throw new Error('Target node missing: ' + name);
    if (!ALLOWED_TYPES.has(baseNode.type)) {
      throw new Error('Unexpected node type on ' + name + ': ' + baseNode.type);
    }
    if (baseNode.onError) {
      throw new Error('Target node already has onError=' + baseNode.onError + ': ' + name);
    }
    const baseConn = baseWf.connections[name];
    const candConn = candWf.connections[name];
    if (!baseConn || !Array.isArray(baseConn.main) || baseConn.main.length !== 1) {
      throw new Error('Expected main.length === 1 on ' + name);
    }

    const beforeState = pyJsonDumps({ onError: baseNode.onError || null, main: baseConn.main });

    // Apply onError + main[1] error edge to Panel Failure Note (zero parameters/jsCode edits)
    candNode.onError = 'continueErrorOutput';
    candConn.main.push([{ node: SINK_NODE, type: 'main', index: 0 }]);

    const afterState = pyJsonDumps({ onError: candNode.onError || null, main: candConn.main });

    nodeHashes[name] = {
      id: candNode.id,
      type: candNode.type,
      before_state_sha256: sha256(beforeState),
      after_state_sha256: sha256(afterState),
      parameters_sha256: sha256(pyJsonDumps(candNode.parameters || {}))
    };

    ops.push({
      type: 'setNodeSettings',
      nodeName: name,
      nodeId: candNode.id,
      settings: { onError: 'continueErrorOutput' }
    });
    ops.push({
      type: 'addConnection',
      source: name,
      target: SINK_NODE,
      sourceOutput: 'main',
      sourceIndex: 1,
      targetInput: 'main',
      targetIndex: 0
    });

    revertOps.push({
      type: 'removeConnection',
      source: name,
      target: SINK_NODE,
      sourceOutput: 'main',
      sourceIndex: 1,
      targetInput: 'main',
      targetIndex: 0
    });
    revertOps.push({
      type: 'setNodeSettings',
      nodeName: name,
      nodeId: candNode.id,
      settings: { onError: null }
    });
  }

  // Assert ZERO parameters/jsCode changes across all 499 nodes
  let paramDiffs = 0;
  for (let i = 0; i < baseWf.nodes.length; i++) {
    if (pyJsonDumps(baseWf.nodes[i].parameters || {}) !== pyJsonDumps(candWf.nodes[i].parameters || {})) {
      paramDiffs++;
    }
  }
  if (paramDiffs !== 0) throw new Error('Unexpected parameters change on ' + paramDiffs + ' nodes');

  const candCanonStr = canonicalWorkflow(candWf);
  const candCanonMd5 = md5(candCanonStr);
  const candCanonBytes = Buffer.byteLength(candCanonStr, 'utf8');

  const candPath = path.join(OUT_DIR, OUT_WF_NAME);
  fs.writeFileSync(
    candPath,
    JSON.stringify(candWf, null, 2) + '\n',
    'utf8'
  );
  if (!IS_STACKED) {
    fs.writeFileSync(
      path.join(OUT_DIR, 'update_workflow_ops_rev32.json'),
      JSON.stringify({ workflowId: candWf.id, baseVersionId: baseWf.versionId, operations: ops }, null, 2) + '\n',
      'utf8'
    );
    fs.writeFileSync(
      path.join(OUT_DIR, 'revert_rev32.json'),
      JSON.stringify({ workflowId: baseWf.id, restoreVersionId: baseWf.versionId, operations: revertOps }, null, 2) + '\n',
      'utf8'
    );
  }

  const manifest = {
    package: IS_STACKED ? 'REV30-31-32-STACKED' : 'REV32-POSTSAVE-COST-CAPTURE',
    workflow_id: candWf.id,
    workflow_name: candWf.name,
    base_snapshot: path.relative(ROOT, BASE_PATH).replace(/\\/g, '/'),
    base_version_id: baseWf.versionId,
    base_canon_md5: baseCanonMd5,
    base_canon_bytes: baseCanonBytes,
    candidate_file: path.relative(ROOT, candPath).replace(/\\/g, '/'),
    candidate_canon_md5: candCanonMd5,
    candidate_canon_bytes: candCanonBytes,
    shared_library_changed: false,
    child_changed: false,
    parameters_changed_count: 0,
    wired_node_count: TARGET_NODES.length,
    wired_nodes: TARGET_NODES,
    sink_node: SINK_NODE,
    node_hashes: nodeHashes
  };
  fs.writeFileSync(
    path.join(OUT_DIR, OUT_MANIFEST_NAME),
    JSON.stringify(manifest, null, 2) + '\n',
    'utf8'
  );

  console.log(JSON.stringify(manifest, null, 2));
}

main();
