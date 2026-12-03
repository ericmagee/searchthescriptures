'use strict';
/**
 * ASK 445 clean 2-package stack (v2):
 *   Revision 33 v2 (REV33-CLOSE-ROUND-NUMBERING-AND-D4N3, F1 + W4 + N3)
 *   + Revision 34 v2 (REV34-V2-N4-ONLY, N4 lbFoot constants only; Item 2 dropped per WALL-13921)
 * on base live 00895e8e.
 * Strictly OFFLINE. Zero live n8n, Supabase, or git writes.
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const assert = require('assert');
const { execFileSync } = require('child_process');
const C = require('../../tools/libcore.js');

const ROOT = path.resolve(__dirname, '..', '..');
const LIVE_BASE = path.join(ROOT, 'live_snapshots', 'wf_main_rev31_readback.json');
const REV33_CAND = path.join(ROOT, 'candidate', 'rev33_close_numbering', 'wf_main_rev33_candidate.json');
const BUILD_REV34_N4 = path.join(ROOT, 'candidate', 'rev34_n4_only', 'build_rev34_n4.js');
const OUT_DIR = __dirname;

const sha256 = (s) => crypto.createHash('sha256').update(s, 'utf8').digest('hex');

function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });

  // Clean any prior stacked artifacts in OUT_DIR (keep scripts)
  for (const f of fs.readdirSync(OUT_DIR)) {
    if (f.endsWith('.json')) fs.unlinkSync(path.join(OUT_DIR, f));
  }

  // 1. Apply Rev 34 v2 (N4 only) cleanly onto Rev 33 v2
  console.log('[stack-v2] Applying Rev 34 v2 (N4 only) onto Rev 33 v2...');
  const out = execFileSync(process.execPath, [
    BUILD_REV34_N4,
    '--base', REV33_CAND,
    '--out-dir', OUT_DIR,
  ], { cwd: ROOT, encoding: 'utf8' });
  process.stdout.write(out);

  const tmpCand = path.join(OUT_DIR, 'wf_main_rev34_n4_candidate.json');
  const stackedPath = path.join(OUT_DIR, 'wf_main_rev33_34_stacked.json');
  fs.renameSync(tmpCand, stackedPath);
  if (fs.existsSync(tmpCand + '.report.json')) {
    fs.renameSync(tmpCand + '.report.json', stackedPath + '.report.json');
  }
  const rev34FromStackedPath = path.join(OUT_DIR, 'revert_rev34_from_stacked.json');
  if (fs.existsSync(path.join(OUT_DIR, 'revert_rev34_n4.json'))) {
    fs.renameSync(path.join(OUT_DIR, 'revert_rev34_n4.json'), rev34FromStackedPath);
  }
  for (const f of ['update_workflow_ops_rev34_n4.json', 'manifest.json']) {
    const p = path.join(OUT_DIR, f);
    if (fs.existsSync(p)) fs.unlinkSync(p);
  }

  // 2. Compute exact union diff against live 00895e8e
  const liveRaw = fs.readFileSync(LIVE_BASE, 'utf8');
  const stackedRaw = fs.readFileSync(stackedPath, 'utf8');
  const { wf: liveWf } = C.loadWorkflow(liveRaw);
  const { wf: stackedWf } = C.loadWorkflow(stackedRaw);

  const changedNames = [];
  const updateOps = [];
  const revertOps = [];
  const nodeHashes = {};

  for (let i = 0; i < liveWf.nodes.length; i++) {
    const b = liveWf.nodes[i], c = stackedWf.nodes[i];
    assert.strictEqual(b.id, c.id);
    assert.strictEqual(b.name, c.name);
    if (JSON.stringify(b) !== JSON.stringify(c)) {
      changedNames.push(b.name);
      const bNoJs = { ...b, parameters: { ...b.parameters, jsCode: '<M>' } };
      const cNoJs = { ...c, parameters: { ...c.parameters, jsCode: '<M>' } };
      assert.strictEqual(JSON.stringify(bNoJs), JSON.stringify(cNoJs), 'Non-jsCode diff in ' + b.name);
      updateOps.push({
        type: 'updateNode',
        nodeId: c.id,
        updates: { parameters: { jsCode: c.parameters.jsCode } },
      });
      revertOps.push({
        type: 'updateNode',
        nodeId: b.id,
        updates: { parameters: { jsCode: b.parameters.jsCode } },
      });
      nodeHashes[b.name] = {
        id: c.id,
        base_sha256: sha256(b.parameters.jsCode),
        stacked_sha256: sha256(c.parameters.jsCode),
        base_len: b.parameters.jsCode.length,
        stacked_len: c.parameters.jsCode.length,
        delta_chars: c.parameters.jsCode.length - b.parameters.jsCode.length,
      };
    }
  }
  changedNames.sort();
  assert.strictEqual(changedNames.length, 10, 'Expected exact 10-node union, got ' + changedNames.length);
  assert.strictEqual(JSON.stringify(liveWf.connections), JSON.stringify(stackedWf.connections), 'Connections changed');

  // Compute all rebuilt MAP entries changed vs live 00895e8e (3 Rev 33 v2 + 3 Rev 34 v2 N4 = 6)
  const liveLib = C.splitLib(liveWf.nodes.find(n => n.name === 'Shared Library').parameters.jsCode);
  const stackedLib = C.splitLib(stackedWf.nodes.find(n => n.name === 'Shared Library').parameters.jsCode);
  const mapChanged = [];
  for (const k of Object.keys(stackedLib.map)) {
    const sLive = C.rebuild(liveLib.lines, liveLib.map[k]);
    const sStack = C.rebuild(stackedLib.lines, stackedLib.map[k]);
    if (sLive !== sStack) {
      mapChanged.push({
        entry: k,
        old_n: liveLib.map[k].n,
        new_n: stackedLib.map[k].n,
        sha256: sha256(sStack),
      });
    }
  }
  assert.strictEqual(mapChanged.length, 6, 'Expected 6 rebuilt MAP entries (3 Rev33 v2 + 3 Rev34 v2 N4), got ' + mapChanged.length);

  // Compute canon_md5 via verify_canon_md5.py
  const md5Out = execFileSync('python', [path.join(ROOT, 'tools', 'verify_canon_md5.py'), stackedPath], { cwd: ROOT, encoding: 'utf8' }).trim();
  const mMd5 = md5Out.match(/canon_md5=([0-9a-f]+)\s+canon_bytes=(\d+)/);
  assert(mMd5, 'Unexpected verify_canon_md5.py output: ' + md5Out);

  const opsPath = path.join(OUT_DIR, 'update_workflow_ops_rev33_34.json');
  const revertPath = path.join(OUT_DIR, 'revert_rev33_34.json');
  const manifestPath = path.join(OUT_DIR, 'manifest_stacked.json');

  fs.writeFileSync(opsPath, JSON.stringify({
    workflowId: stackedWf.id,
    package: 'REV33-V2-PLUS-REV34-V2-N4-STACKED',
    packages_included: ['REV33-CLOSE-ROUND-NUMBERING-AND-D4N3 (v2)', 'REV34-V2-N4-ONLY'],
    base_version_id: liveWf.versionId || null,
    operations: updateOps,
  }, null, 2) + '\n', 'utf8');

  fs.writeFileSync(revertPath, JSON.stringify({
    workflowId: liveWf.id,
    package: 'REV33-V2-PLUS-REV34-V2-N4-STACKED_REVERT',
    target_version_id: liveWf.versionId || null,
    operations: revertOps,
  }, null, 2) + '\n', 'utf8');

  const manifest = {
    package: 'REV33-V2-PLUS-REV34-V2-N4-STACKED',
    packages_included: ['REV33-CLOSE-ROUND-NUMBERING-AND-D4N3 (v2)', 'REV34-V2-N4-ONLY'],
    workflow_id: stackedWf.id,
    base_file: 'live_snapshots/wf_main_rev31_readback.json',
    base_version_id: liveWf.versionId || null,
    base_lib_sha16: C.libSha16(liveLib.lines),
    stacked_lib_sha16: C.libSha16(stackedLib.lines),
    base_map_sha16_engine: C.mapSha16(liveLib.map, 'engine'),
    stacked_map_sha16_engine: C.mapSha16(stackedLib.map, 'engine'),
    stacked_file: 'candidate/rev33_34_stacked/wf_main_rev33_34_stacked.json',
    stacked_sha256: sha256(stackedRaw),
    canon_md5: mMd5[1],
    canon_bytes: Number(mMd5[2]),
    nodes_changed_count: changedNames.length,
    nodes_changed: changedNames,
    node_hashes: nodeHashes,
    map_sources_changed_count: mapChanged.length,
    map_sources_changed: mapChanged,
    ops_file: 'candidate/rev33_34_stacked/update_workflow_ops_rev33_34.json',
    revert_file_full: 'candidate/rev33_34_stacked/revert_rev33_34.json',
    per_package_reverts_ask445: {
      rev34_v2_from_stacked_to_rev33_v2: 'candidate/rev33_34_stacked/revert_rev34_from_stacked.json',
      rev33_v2_standalone: 'candidate/rev33_close_numbering/revert_rev33.json',
      rev34_v2_standalone: 'candidate/rev34_n4_only/revert_rev34_n4.json',
    },
  };
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n', 'utf8');

  console.log('\n[stack-v2] Stacked package built successfully:');
  console.log('  nodes_changed (10):', changedNames.join(', '));
  console.log('  map_sources_changed (6):', mapChanged.map(x => x.entry).join(', '));
  console.log('  lib_sha16:', manifest.base_lib_sha16, '->', manifest.stacked_lib_sha16);
  console.log('  map_sha16_engine:', manifest.base_map_sha16_engine, '->', manifest.stacked_map_sha16_engine);
  console.log('  canon_md5:', manifest.canon_md5, 'canon_bytes:', manifest.canon_bytes);
}

main();
