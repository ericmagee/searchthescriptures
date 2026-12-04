'use strict';
/**
 * Builds Revision 38 4-Sub-Workflow Cache Fix (REV38-SUBWORKFLOWS-CACHE: GAP-1 & GAP-2)
 * offline on fresh copies of all 4 active Rev 28 sub-workflow snapshots in live_snapshots/:
 *   - wf_direct_rev28_readback.json    (4mskYC013vUJARaE -> wf_direct_rev38.json)
 *   - wf_ppj_rev28_readback.json       (Y1VIsNB6KBrs1znP -> wf_ppj_rev38.json)
 *   - wf_cure_rev28_readback.json      (c7366RPLb8vdMQg6 -> wf_cure_rev38.json)
 *   - wf_early_alt_rev28_readback.json (SX4ZWtgHNs96uBOo -> wf_early_alt_rev38.json)
 *
 * Emits 4 candidate workflow JSONs, 4 update_workflow ops JSONs, 4 byte-exact revert JSONs,
 * and manifest.json. Zero live writes; live_snapshots/ untouched.
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const assert = require('assert');
const C = require('../../tools/libcore.js');

const ROOT = path.resolve(__dirname, '..', '..');
const sha256 = (s) => crypto.createHash('sha256').update(s, 'utf8').digest('hex');

const TARGETS = [
  {
    key: 'direct',
    workflow_id: '4mskYC013vUJARaE',
    base_file: 'live_snapshots/wf_direct_rev28_readback.json',
    out_file: 'wf_direct_rev38.json',
    ops_file: 'update_workflow_ops_direct_rev38.json',
    revert_file: 'revert_direct_rev38.json',
    node_name: 'Prepare Direct Request',
  },
  {
    key: 'ppj',
    workflow_id: 'Y1VIsNB6KBrs1znP',
    base_file: 'live_snapshots/wf_ppj_rev28_readback.json',
    out_file: 'wf_ppj_rev38.json',
    ops_file: 'update_workflow_ops_ppj_rev38.json',
    revert_file: 'revert_ppj_rev38.json',
    node_name: 'Prepare PPJ Request',
  },
  {
    key: 'cure',
    workflow_id: 'c7366RPLb8vdMQg6',
    base_file: 'live_snapshots/wf_cure_rev28_readback.json',
    out_file: 'wf_cure_rev38.json',
    ops_file: 'update_workflow_ops_cure_rev38.json',
    revert_file: 'revert_cure_rev38.json',
    node_name: 'Prepare Cure Request',
  },
  {
    key: 'early_alt',
    workflow_id: 'SX4ZWtgHNs96uBOo',
    base_file: 'live_snapshots/wf_early_alt_rev28_readback.json',
    out_file: 'wf_early_alt_rev38.json',
    ops_file: 'update_workflow_ops_early_alt_rev38.json',
    revert_file: 'revert_early_alt_rev38.json',
    node_name: 'Prepare Early Alt Request',
  },
];

const FIND_BLOCK = [
  '  if (!req.session_id && convId) req.session_id = convId.slice(0, 64);',
  '  if (/^z-ai\\//.test(directModel)) {',
  "    req.provider = { order: ['z-ai'], allow_fallbacks: false };",
  '  }',
].join('\n');

const REPLACE_BLOCK = [
  "  if (!req.session_id) { const sk = String(input.cache_key || convId || ''); if (sk) req.session_id = sk.slice(0, 64); }",
  '  if (/^z-ai\\//.test(directModel)) {',
  "    req.provider = { order: ['z-ai'], allow_fallbacks: false };",
  "  } else if (req.model === 'openai/gpt-6.2-sol' && !req.provider) {",
  "    req.provider = { ignore: ['azure'] };",
  '  }',
].join('\n');

function countOcc(h, n) {
  let c = 0, i = -1;
  while ((i = h.indexOf(n, i + 1)) >= 0) c++;
  return c;
}

function main() {
  const manifestEntries = {};

  for (const t of TARGETS) {
    const basePath = path.join(ROOT, t.base_file);
    assert(fs.existsSync(basePath), 'Missing base snapshot: ' + basePath);
    const baseRaw = fs.readFileSync(basePath, 'utf8');
    const { wrapper, wf } = C.loadWorkflow(baseRaw);
    assert.strictEqual(wf.id, t.workflow_id, 'Workflow ID mismatch for ' + t.key);

    const node = wf.nodes.find(n => n.name === t.node_name);
    assert(node && node.parameters && typeof node.parameters.jsCode === 'string', 'Missing node ' + t.node_name);

    const oldCode = node.parameters.jsCode;
    assert.strictEqual(countOcc(oldCode, FIND_BLOCK), 1, t.node_name + ': expected exactly 1 occurrence of FIND_BLOCK');
    const newCode = oldCode.split(FIND_BLOCK).join(REPLACE_BLOCK);
    assert.notStrictEqual(oldCode, newCode);

    const err = C.compileCheck(newCode, t.node_name);
    if (err) throw new Error('Syntax error in ' + t.node_name + ': ' + err);

    node.parameters.jsCode = newCode;

    const finalObj = wrapper ? { ...wrapper, data: wf } : wf;
    const finalRaw = JSON.stringify(finalObj, null, 2);
    const outPath = path.join(__dirname, t.out_file);
    fs.writeFileSync(outPath, finalRaw, 'utf8');

    const updateOps = {
      workflowId: t.workflow_id,
      package: 'REV38-SUBWORKFLOWS-CACHE',
      base_version_id: wf.versionId,
      operations: [{
        type: 'updateNode',
        nodeId: node.id,
        nodeName: t.node_name,
        updates: { parameters: { ...node.parameters, jsCode: newCode } },
      }],
    };
    const revertOps = {
      workflowId: t.workflow_id,
      package: 'REV38-SUBWORKFLOWS-CACHE',
      reverts_to_version_id: wf.versionId,
      operations: [{
        type: 'updateNode',
        nodeId: node.id,
        nodeName: t.node_name,
        updates: { parameters: { ...node.parameters, jsCode: oldCode } },
      }],
    };
    fs.writeFileSync(path.join(__dirname, t.ops_file), JSON.stringify(updateOps, null, 2) + '\n', 'utf8');
    fs.writeFileSync(path.join(__dirname, t.revert_file), JSON.stringify(revertOps, null, 2) + '\n', 'utf8');

    manifestEntries[t.key] = {
      workflow_id: t.workflow_id,
      base_file: t.base_file,
      base_version_id: wf.versionId,
      node_name: t.node_name,
      node_id: node.id,
      nodes_count: wf.nodes.length,
      base_node_sha256: sha256(oldCode),
      cand_node_sha256: sha256(newCode),
      delta_chars: newCode.length - oldCode.length,
      candidate_file: 'candidate/rev38_subworkflows_cache/' + t.out_file,
      candidate_sha256: sha256(finalRaw),
      ops_file: 'candidate/rev38_subworkflows_cache/' + t.ops_file,
      revert_file: 'candidate/rev38_subworkflows_cache/' + t.revert_file,
    };
    console.log(`[rev38-subs] Built ${t.out_file} (${t.workflow_id}, node=${t.node_name}, delta=+${newCode.length - oldCode.length}c, sha256=${manifestEntries[t.key].candidate_sha256})`);
  }

  const manifest = {
    package: 'REV38-SUBWORKFLOWS-CACHE',
    description: 'Revision 38 4-Sub-Workflow Cache Fix: GAP-1 (OpenRouter session_id prefers input.cache_key before convId for MiniMax M4 & GLM 5.4 multi-turn prefix continuity) + GAP-2 (OpenRouter openai/gpt-6.2-sol provider.ignore=[azure] parity).',
    workflows: manifestEntries,
  };
  fs.writeFileSync(path.join(__dirname, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n', 'utf8');
}

main();
