'use strict';
/**
 * Build Revision 34 (REV34-RULING411-AND-N4):
 *   Module 1 (item2_ruling411): Symmetric Ruling 372 vs Ruling 411 boundary in
 *     Panel Build, Build Independent Verdict, and Shared Library LIB[452]/LIB[3460].
 *   Module 2 (n4_lbfoot_consts): Open Item N4 (WALL-13890/13904) inserting
 *     LIB[522, 525, 750, 752] (DRV_SRC, DRV_TL_STOP, LB_REF, LB_TL) into
 *     Send Back Record, Alt Send Back Record, and R2 Alt Send Back Record MAPs.
 *
 * Strictly OFFLINE. Zero live n8n or Supabase writes.
 * Usage:
 *   node candidate/rev34_ruling411_and_n4/build_rev34.js [--base <path>] [--out-dir <path>] [--only item2|n4]
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execFileSync } = require('child_process');
const C = require('../../tools/libcore.js');

const ROOT = path.resolve(__dirname, '..', '..');
const DEFAULT_BASE = path.join(ROOT, 'live_snapshots', 'wf_main_rev31_readback.json');
const DEFAULT_OUT = __dirname;
const PATCH_FILE = path.join(__dirname, 'patch_rev34_main.json');

function parseArgs(argv) {
  const args = { base: DEFAULT_BASE, outDir: DEFAULT_OUT, only: null };
  for (let i = 2; i < argv.length; i++) {
    if (argv[i] === '--base' && argv[i + 1]) args.base = path.resolve(argv[++i]);
    else if (argv[i] === '--out-dir' && argv[i + 1]) args.outDir = path.resolve(argv[++i]);
    else if (argv[i] === '--only' && argv[i + 1]) args.only = argv[++i];
  }
  return args;
}

function sha256(str) {
  return crypto.createHash('sha256').update(str, 'utf8').digest('hex');
}

function loadPatchOps(only) {
  const full = JSON.parse(fs.readFileSync(PATCH_FILE, 'utf8'));
  if (!only) return full;
  const want = only === 'item2' ? 'item2_ruling411' : only === 'n4' ? 'n4_lbfoot_consts' : null;
  if (!want) throw new Error('Invalid --only value (expected item2 or n4): ' + only);
  return { ...full, ops: full.ops.filter(o => o.module === want) };
}

function main() {
  const args = parseArgs(process.argv);
  fs.mkdirSync(args.outDir, { recursive: true });

  const patchObj = loadPatchOps(args.only);
  const activePatchPath = args.only
    ? path.join(args.outDir, 'patch_rev34_' + args.only + '.json')
    : PATCH_FILE;
  if (args.only) fs.writeFileSync(activePatchPath, JSON.stringify(patchObj, null, 2) + '\n', 'utf8');

  const candPath = path.join(args.outDir, 'wf_main_rev34_candidate.json');
  const repackScript = path.join(ROOT, 'tools', 'repack_lib.js');

  console.log('[rev34] Running repack_lib.js on base:', args.base);
  const repackOut = execFileSync(process.execPath, [
    repackScript,
    '--base', args.base,
    '--patch', activePatchPath,
    '--out', candPath,
    '--report', candPath + '.report.json',
  ], { cwd: ROOT, encoding: 'utf8' });
  process.stdout.write(repackOut);

  const baseRaw = fs.readFileSync(args.base, 'utf8');
  const candRaw = fs.readFileSync(candPath, 'utf8');
  const { wf: baseWf } = C.loadWorkflow(baseRaw);
  const { wf: candWf } = C.loadWorkflow(candRaw);
  const summary = JSON.parse(repackOut);
  const report = fs.existsSync(candPath + '.report.json')
    ? JSON.parse(fs.readFileSync(candPath + '.report.json', 'utf8'))
    : summary;
  if (!fs.existsSync(candPath + '.report.json')) {
    fs.writeFileSync(candPath + '.report.json', JSON.stringify(summary, null, 2) + '\n', 'utf8');
  }

  // Compile-check all changed nodes and all changed MAP consumers
  const changedNames = (report.nodes_changed || summary.nodes_changed).map(x =>
    typeof x === 'string' ? x.split(':').slice(1).join(':') : x.node
  ).sort();
  for (const name of changedNames) {
    const n = candWf.nodes.find(x => x.name === name);
    if (!n) throw new Error('Changed node missing from candidate: ' + name);
    if (name === 'Shared Library') continue; // verified by repack_lib V1..V5 + rebuilt MAP compileCheck below
    const err = C.compileCheck(n.parameters.jsCode, name);
    if (err) throw new Error('Syntax error in node ' + name + ': ' + err);
  }

  const candLibNode = candWf.nodes.find(n => n.name === 'Shared Library');
  const { lines: candLines, map: candMap } = C.splitLib(candLibNode.parameters.jsCode);
  const mapEntriesChanged = report.map_sources_changed
    ? report.map_sources_changed.map(ch => ({ entry: ch.entry, old_n: ch.old_n, new_n: ch.new_n }))
    : Object.keys(summary.map_n_changed || {}).map(k => ({
        entry: k,
        old_n: summary.map_n_changed[k].old,
        new_n: summary.map_n_changed[k].new,
      }));
  const rebuiltCompiled = [];
  for (const ch of mapEntriesChanged) {
    const src = C.rebuild(candLines, candMap[ch.entry]);
    const err = C.compileCheck(src);
    if (err) throw new Error('Syntax error in rebuilt MAP[' + ch.entry + ']: ' + err);
    rebuiltCompiled.push({
      entry: ch.entry,
      old_n: ch.old_n,
      new_n: ch.new_n,
      sha256: sha256(src),
    });
  }

  // Emit update_workflow_ops_rev34.json and revert_rev34.json
  const updateOps = [];
  const revertOps = [];
  const nodeHashes = {};

  for (const name of changedNames) {
    const bNode = baseWf.nodes.find(x => x.name === name);
    const cNode = candWf.nodes.find(x => x.name === name);
    updateOps.push({
      type: 'updateNode',
      nodeId: cNode.id,
      updates: { parameters: { jsCode: cNode.parameters.jsCode } },
    });
    revertOps.push({
      type: 'updateNode',
      nodeId: bNode.id,
      updates: { parameters: { jsCode: bNode.parameters.jsCode } },
    });
    nodeHashes[name] = {
      id: cNode.id,
      base_sha256: sha256(bNode.parameters.jsCode),
      cand_sha256: sha256(cNode.parameters.jsCode),
      base_len: bNode.parameters.jsCode.length,
      cand_len: cNode.parameters.jsCode.length,
      delta_chars: cNode.parameters.jsCode.length - bNode.parameters.jsCode.length,
    };
  }

  const opsPath = path.join(args.outDir, 'update_workflow_ops_rev34.json');
  const revertPath = path.join(args.outDir, 'revert_rev34.json');
  const manifestPath = path.join(args.outDir, 'manifest.json');

  fs.writeFileSync(opsPath, JSON.stringify({
    workflowId: candWf.id,
    package: patchObj.name,
    base_version_id: baseWf.versionId || null,
    operations: updateOps,
  }, null, 2) + '\n', 'utf8');

  fs.writeFileSync(revertPath, JSON.stringify({
    workflowId: baseWf.id,
    package: patchObj.name + '_REVERT',
    target_version_id: baseWf.versionId || null,
    operations: revertOps,
  }, null, 2) + '\n', 'utf8');

  const manifest = {
    package: patchObj.name,
    workflow_id: candWf.id,
    base_file: path.relative(ROOT, args.base).replace(/\\/g, '/'),
    base_version_id: baseWf.versionId || null,
    base_lib_sha16: report.base_lib_sha16,
    new_lib_sha16: report.new_lib_sha16,
    base_map_sha16_engine: report.base_map_sha16_engine,
    new_map_sha16_engine: report.new_map_sha16_engine,
    candidate_file: path.relative(ROOT, candPath).replace(/\\/g, '/'),
    candidate_sha256: sha256(candRaw),
    nodes_changed_count: changedNames.length,
    nodes_changed: changedNames,
    node_hashes: nodeHashes,
    map_sources_changed_count: rebuiltCompiled.length,
    map_sources_changed: rebuiltCompiled,
    ops_file: path.relative(ROOT, opsPath).replace(/\\/g, '/'),
    revert_file: path.relative(ROOT, revertPath).replace(/\\/g, '/'),
  };
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n', 'utf8');

  console.log('[rev34] Built successfully:');
  console.log('  nodes_changed (' + changedNames.length + '):', changedNames.join(', '));
  console.log('  map_sources_changed (' + rebuiltCompiled.length + '):', rebuiltCompiled.map(x => x.entry).join(', '));
  console.log('  base_lib_sha16 -> new_lib_sha16:', report.base_lib_sha16, '->', report.new_lib_sha16);
  console.log('  candidate_sha256:', manifest.candidate_sha256);
}

main();
