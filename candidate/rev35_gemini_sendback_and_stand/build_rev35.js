'use strict';
/**
 * Build Revision 35 v3 (REV35-V3-GEMINI-SENDBACK-KG7-SE-C4P) on base live 03f82822.
 * Strictly OFFLINE. Zero live n8n, Supabase, or git writes.
 * Usage:
 *   node candidate/rev35_gemini_sendback_and_stand/build_rev35.js [--base <path>] [--out-dir <path>]
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const assert = require('assert');
const { execFileSync } = require('child_process');
const C = require('../../tools/libcore.js');

const ROOT = path.resolve(__dirname, '..', '..');
const DEFAULT_BASE = path.join(ROOT, 'live_snapshots', 'wf_main_rev33_34_readback.json');
const DEFAULT_OUT = __dirname;
const PATCH_FILE = path.join(__dirname, 'patch_rev35_main.json');

function parseArgs(argv) {
  const args = { base: DEFAULT_BASE, outDir: DEFAULT_OUT };
  for (let i = 2; i < argv.length; i++) {
    if (argv[i] === '--base' && argv[i + 1]) args.base = path.resolve(argv[++i]);
    else if (argv[i] === '--out-dir' && argv[i + 1]) args.outDir = path.resolve(argv[++i]);
  }
  return args;
}

const sha256 = (s) => crypto.createHash('sha256').update(s, 'utf8').digest('hex');

function main() {
  const args = parseArgs(process.argv);
  fs.mkdirSync(args.outDir, { recursive: true });

  const candPath = path.join(args.outDir, 'wf_main_rev35.json');
  const repackScript = path.join(ROOT, 'tools', 'repack_lib.js');

  console.log('[rev35] Running repack_lib.js on base:', args.base);
  const repackOut = execFileSync(process.execPath, [
    repackScript,
    '--base', args.base,
    '--patch', PATCH_FILE,
    '--out', candPath,
    '--report', candPath + '.report.json',
  ], { cwd: ROOT, encoding: 'utf8' });
  process.stdout.write(repackOut);

  const summary = JSON.parse(repackOut);
  fs.writeFileSync(candPath + '.report.json', JSON.stringify(summary, null, 2) + '\n', 'utf8');
  const unpackedTmp = path.join(args.outDir, 'unpacked_' + path.basename(candPath, '.json'));
  if (fs.existsSync(unpackedTmp)) {
    fs.rmSync(unpackedTmp, { recursive: true, force: true });
  }
  const legacyRep = path.join(args.outDir, 'wf_main_rev35.report.json');
  if (fs.existsSync(legacyRep)) {
    fs.rmSync(legacyRep, { force: true });
  }

  const baseRaw = fs.readFileSync(args.base, 'utf8');
  const candRaw = fs.readFileSync(candPath, 'utf8');
  const { wf: baseWf } = C.loadWorkflow(baseRaw);
  const { wf: candWf } = C.loadWorkflow(candRaw);

  const changedNames = summary.nodes_changed.map(x =>
    typeof x === 'string' ? x.split(':').slice(1).join(':') : x.node
  ).sort();
  assert.strictEqual(changedNames.length, 16, 'Expected 16 changed nodes, got ' + changedNames.length);

  for (const name of changedNames) {
    if (name === 'Shared Library') continue;
    const n = candWf.nodes.find(x => x.name === name);
    const err = C.compileCheck(n.parameters.jsCode, name);
    if (err) throw new Error('Syntax error in node ' + name + ': ' + err);
  }

  const candLib = C.splitLib(candWf.nodes.find(n => n.name === 'Shared Library').parameters.jsCode);
  const mapChanged = Object.keys(summary.map_n_changed || {}).sort();
  const rebuiltCompiled = [];
  for (const k of mapChanged) {
    const src = C.rebuild(candLib.lines, candLib.map[k]);
    const err = C.compileCheck(src, k);
    if (err) throw new Error('Syntax error in rebuilt MAP[' + k + ']: ' + err);
    rebuiltCompiled.push({
      entry: k,
      old_n: summary.map_n_changed[k].old,
      new_n: summary.map_n_changed[k].new,
      sha256: sha256(src),
    });
  }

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

  const opsPath = path.join(args.outDir, 'update_workflow_ops_rev35.json');
  const revertPath = path.join(args.outDir, 'revert_rev35.json');
  const manifestPath = path.join(args.outDir, 'manifest.json');

  fs.writeFileSync(opsPath, JSON.stringify({
    workflowId: candWf.id,
    package: 'REV35-V3-GEMINI-SENDBACK-KG7-SE-C4P',
    base_version_id: baseWf.versionId || null,
    operations: updateOps,
  }, null, 2) + '\n', 'utf8');

  fs.writeFileSync(revertPath, JSON.stringify({
    workflowId: baseWf.id,
    package: 'REV35-V3-GEMINI-SENDBACK-KG7-SE-C4P_REVERT',
    target_version_id: baseWf.versionId || null,
    operations: revertOps,
  }, null, 2) + '\n', 'utf8');

  const manifest = {
    package: 'REV35-V3-GEMINI-SENDBACK-KG7-SE-C4P',
    workflow_id: candWf.id,
    base_file: path.relative(ROOT, args.base).replace(/\\/g, '/'),
    base_version_id: baseWf.versionId || null,
    base_lib_sha16: summary.base_lib_sha16,
    new_lib_sha16: summary.new_lib_sha16,
    base_map_sha16_engine: summary.base_map_sha16_engine,
    new_map_sha16_engine: summary.new_map_sha16_engine,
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

  console.log('[rev35] Built successfully:');
  console.log('  nodes_changed (' + changedNames.length + '):', changedNames.join(', '));
  console.log('  map_sources_changed (' + rebuiltCompiled.length + ')');
  console.log('  lib_sha16:', summary.base_lib_sha16, '->', summary.new_lib_sha16);
  console.log('  map_sha16_engine:', summary.base_map_sha16_engine, '->', summary.new_map_sha16_engine);
  console.log('  candidate_sha256:', manifest.candidate_sha256);
}

main();
