'use strict';
/**
 * Build Revision 34 v2 (REV34-V2-N4-ONLY):
 *   Open Item N4 (WALL-13890/13904/13920): Insert LIB[522, 525, 750, 752]
 *   (DRV_SRC, DRV_TL_STOP, LB_REF, LB_TL) at to_index 0 into Send Back Record,
 *   Alt Send Back Record, and R2 Alt Send Back Record MAP entries in Shared Library.
 *   Item 2 dropped per operator ruling (WALL-13921): Panel Build, Build Independent
 *   Verdict, and LIB[452]/LIB[3460] remain 100% untouched byte-for-byte.
 *
 * Strictly OFFLINE. Zero live n8n or Supabase writes.
 * Usage:
 *   node candidate/rev34_n4_only/build_rev34_n4.js [--base <path>] [--out-dir <path>]
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const assert = require('assert');
const { execFileSync } = require('child_process');
const C = require('../../tools/libcore.js');

const ROOT = path.resolve(__dirname, '..', '..');
const DEFAULT_BASE = path.join(ROOT, 'live_snapshots', 'wf_main_rev31_readback.json');
const DEFAULT_OUT = __dirname;
const PATCH_FILE = path.join(__dirname, 'patch_rev34_n4_main.json');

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

  const candPath = path.join(args.outDir, 'wf_main_rev34_n4_candidate.json');
  const repackScript = path.join(ROOT, 'tools', 'repack_lib.js');

  console.log('[rev34-v2] Running repack_lib.js on base:', args.base);
  const repackOut = execFileSync(process.execPath, [
    repackScript,
    '--base', args.base,
    '--patch', PATCH_FILE,
    '--out', candPath,
    '--report', candPath + '.report.json',
  ], { cwd: ROOT, encoding: 'utf8' });
  process.stdout.write(repackOut);

  const summary = JSON.parse(repackOut);
  if (!fs.existsSync(candPath + '.report.json')) {
    fs.writeFileSync(candPath + '.report.json', JSON.stringify(summary, null, 2) + '\n', 'utf8');
  }

  const baseRaw = fs.readFileSync(args.base, 'utf8');
  const candRaw = fs.readFileSync(candPath, 'utf8');
  const { wf: baseWf } = C.loadWorkflow(baseRaw);
  const { wf: candWf } = C.loadWorkflow(candRaw);

  const changedNames = summary.nodes_changed.map(x =>
    typeof x === 'string' ? x.split(':').slice(1).join(':') : x.node
  ).sort();
  assert.deepStrictEqual(changedNames, ['Shared Library'], 'Expected ONLY Shared Library changed');

  const candLib = C.splitLib(candWf.nodes.find(n => n.name === 'Shared Library').parameters.jsCode);
  const mapEntries = Object.keys(summary.map_n_changed || {}).sort();
  assert.deepStrictEqual(mapEntries, ['Alt Send Back Record', 'R2 Alt Send Back Record', 'Send Back Record']);

  const rebuiltCompiled = [];
  for (const k of mapEntries) {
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

  const bNode = baseWf.nodes.find(x => x.name === 'Shared Library');
  const cNode = candWf.nodes.find(x => x.name === 'Shared Library');
  const opsPath = path.join(args.outDir, 'update_workflow_ops_rev34_n4.json');
  const revertPath = path.join(args.outDir, 'revert_rev34_n4.json');
  const manifestPath = path.join(args.outDir, 'manifest.json');

  fs.writeFileSync(opsPath, JSON.stringify({
    workflowId: candWf.id,
    package: 'REV34-V2-N4-ONLY',
    base_version_id: baseWf.versionId || null,
    operations: [{
      type: 'updateNode',
      nodeId: cNode.id,
      updates: { parameters: { jsCode: cNode.parameters.jsCode } },
    }],
  }, null, 2) + '\n', 'utf8');

  fs.writeFileSync(revertPath, JSON.stringify({
    workflowId: baseWf.id,
    package: 'REV34-V2-N4-ONLY_REVERT',
    target_version_id: baseWf.versionId || null,
    operations: [{
      type: 'updateNode',
      nodeId: bNode.id,
      updates: { parameters: { jsCode: bNode.parameters.jsCode } },
    }],
  }, null, 2) + '\n', 'utf8');

  const manifest = {
    package: 'REV34-V2-N4-ONLY',
    workflow_id: candWf.id,
    base_file: path.relative(ROOT, args.base).replace(/\\/g, '/'),
    base_version_id: baseWf.versionId || null,
    base_lib_sha16: summary.base_lib_sha16,
    new_lib_sha16: summary.new_lib_sha16,
    base_map_sha16_engine: summary.base_map_sha16_engine,
    new_map_sha16_engine: summary.new_map_sha16_engine,
    candidate_file: path.relative(ROOT, candPath).replace(/\\/g, '/'),
    candidate_sha256: sha256(candRaw),
    nodes_changed_count: 1,
    nodes_changed: ['Shared Library'],
    node_hashes: {
      'Shared Library': {
        id: cNode.id,
        base_sha256: sha256(bNode.parameters.jsCode),
        cand_sha256: sha256(cNode.parameters.jsCode),
        base_len: bNode.parameters.jsCode.length,
        cand_len: cNode.parameters.jsCode.length,
        delta_chars: cNode.parameters.jsCode.length - bNode.parameters.jsCode.length,
      },
    },
    map_sources_changed_count: rebuiltCompiled.length,
    map_sources_changed: rebuiltCompiled,
    ops_file: path.relative(ROOT, opsPath).replace(/\\/g, '/'),
    revert_file: path.relative(ROOT, revertPath).replace(/\\/g, '/'),
  };
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n', 'utf8');

  console.log('[rev34-v2] Built successfully:');
  console.log('  nodes_changed (1): Shared Library');
  console.log('  map_sources_changed (3):', mapEntries.join(', '));
  console.log('  lib_sha16 (unchanged):', summary.base_lib_sha16, '->', summary.new_lib_sha16);
  console.log('  map_sha16_engine:', summary.base_map_sha16_engine, '->', summary.new_map_sha16_engine);
  console.log('  candidate_sha256:', manifest.candidate_sha256);
}

main();
