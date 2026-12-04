'use strict';
/**
 * Build Revision 39 Main (REV39-ENGINE-AND-ORACLE-PROMPT) strictly OFFLINE
 * stacked on candidate/rev38_sol62_enforcer_and_cache/wf_main_rev38.json (500 nodes).
 * Zero live n8n, Supabase, or git writes.
 *
 * Usage:
 *   node candidate/rev39_engine_and_oracle_prompt/build_rev39_main.js [--base <path>] [--out-dir <path>]
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const assert = require('assert');
const { execFileSync } = require('child_process');
const C = require('../../tools/libcore.js');

const ROOT = path.resolve(__dirname, '..', '..');
const DEFAULT_BASE = path.join(ROOT, 'candidate', 'rev38_sol62_enforcer_and_cache', 'wf_main_rev38.json');
const DEFAULT_OUT = __dirname;
const PATCH_FILE = path.join(__dirname, 'patch_rev39_main.json');
const REPACK_SCRIPT = path.join(ROOT, 'tools', 'repack_lib.js');
const UNPACK_SCRIPT = path.join(ROOT, 'tools', 'unpack_lib.js');
const PACKAGE_NAME = 'REV39-ENGINE-AND-ORACLE-PROMPT';

function parseArgs(argv) {
  const args = { base: DEFAULT_BASE, outDir: DEFAULT_OUT };
  for (let i = 2; i < argv.length; i++) {
    if (argv[i] === '--base' && argv[i + 1]) args.base = path.resolve(argv[++i]);
    else if (argv[i] === '--out-dir' && argv[i + 1]) args.outDir = path.resolve(argv[++i]);
  }
  return args;
}

const sha256 = (s) => crypto.createHash('sha256').update(s, 'utf8').digest('hex');

function countOcc(h, n) {
  let c = 0, i = -1;
  while ((i = h.indexOf(n, i + 1)) >= 0) c++;
  return c;
}

function getByDotPath(obj, dotPath) {
  return dotPath.split('.').reduce((acc, k) => (acc == null ? undefined : acc[k]), obj);
}

function setByDotPath(obj, dotPath, val) {
  const parts = dotPath.split('.');
  let cur = obj;
  for (let i = 0; i < parts.length - 1; i++) {
    if (cur[parts[i]] == null || typeof cur[parts[i]] !== 'object') {
      throw new Error('Missing object at path segment ' + parts[i]);
    }
    cur = cur[parts[i]];
  }
  cur[parts[parts.length - 1]] = val;
}

function main() {
  const args = parseArgs(process.argv);
  fs.mkdirSync(args.outDir, { recursive: true });

  const patch = JSON.parse(fs.readFileSync(PATCH_FILE, 'utf8'));
  const codeOps = patch.ops.filter(o => o.target !== 'node_param');
  const paramOps = patch.ops.filter(o => o.target === 'node_param');

  const tmpCodePatch = path.join(args.outDir, '_tmp_patch_rev39_code.json');
  const tmpRepacked = path.join(args.outDir, '_tmp_repacked_rev39.json');
  const candPath = path.join(args.outDir, 'wf_main_rev39.json');

  fs.writeFileSync(tmpCodePatch, JSON.stringify({
    name: patch.name,
    ...(patch.expect_base_versionId ? { expect_base_versionId: patch.expect_base_versionId } : {}),
    ...(patch.expect_lib_sha16 ? { expect_lib_sha16: patch.expect_lib_sha16 } : {}),
    ops: codeOps,
  }, null, 2) + '\n', 'utf8');

  let summary;
  try {
    console.log('[rev39] Running repack_lib.js on base:', args.base);
    const repackOut = execFileSync(process.execPath, [
      REPACK_SCRIPT,
      '--base', args.base,
      '--patch', tmpCodePatch,
      '--out', tmpRepacked,
    ], { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
    process.stdout.write(repackOut);
    summary = JSON.parse(repackOut);
    assert.strictEqual(summary.ok, true, 'repack_lib failed');

    const tmpReport = JSON.parse(fs.readFileSync(tmpRepacked.replace(/\.json$/, '.report.json'), 'utf8'));
    const baseRaw = fs.readFileSync(args.base, 'utf8');
    const repackedRaw = fs.readFileSync(tmpRepacked, 'utf8');
    const { wf: baseWf } = C.loadWorkflow(baseRaw);
    const { wrapper, wf: candWf } = C.loadWorkflow(repackedRaw);

    const paramOpsLedger = [];
    const paramNodesChanged = [];
    for (const op of paramOps) {
      const node = candWf.nodes.find(x => x.name === op.node);
      assert(node, 'Missing target node: ' + op.node);
      const oldJson = JSON.stringify(node.parameters);
      const curVal = getByDotPath(node.parameters, op.param_path);
      assert.strictEqual(typeof curVal, 'string', op.id + ': expected string at ' + op.param_path);
      const want = op.count == null ? 1 : op.count;
      const got = countOcc(curVal, op.find);
      assert.strictEqual(got, want, op.id + ': find count ' + got + ' != ' + want);
      const nextVal = curVal.split(op.find).join(op.replace);
      setByDotPath(node.parameters, op.param_path, nextVal);
      const newJson = JSON.stringify(node.parameters);
      paramNodesChanged.push(op.node);
      paramOpsLedger.push({
        id: op.id,
        occurrences: got,
        delta_chars: nextVal.length - curVal.length,
        target: op.node + '.' + op.param_path,
        old_sha256: sha256(oldJson),
        new_sha256: sha256(newJson),
      });
    }

    const codeChangedNames = summary.nodes_changed.map(x =>
      typeof x === 'string' ? x.split(':').slice(1).join(':') : x.node
    );
    const changedNames = [...new Set([...codeChangedNames, ...paramNodesChanged])].sort();
    assert.deepStrictEqual(
      changedNames,
      ['Assume Check Record', 'Fetch Drift Guards', 'Init with Guards', 'Resolve Seats', 'Shared Library'],
      'Expected exact 5 modified nodes, got: ' + JSON.stringify(changedNames)
    );

    // Compile-check all modified executable Code nodes (Shared Library is a /*LIB*//*MAP*/ container compiled via V4a)
    assert.strictEqual(summary.verify_main.checks.V4a_all_map_sources_compile, true);
    assert.strictEqual(summary.verify_main.checks.V4b_all_code_nodes_compile, true);
    for (const name of codeChangedNames) {
      if (name === 'Shared Library') continue;
      const n = candWf.nodes.find(x => x.name === name);
      const err = C.compileCheck(n.parameters.jsCode, name);
      if (err) throw new Error('Syntax error in node ' + name + ': ' + err);
    }

    // Confirm connections remain byte-identical to base
    assert.strictEqual(JSON.stringify(candWf.connections), JSON.stringify(baseWf.connections), 'Connections must be untouched');

    // Confirm all remaining 495 nodes are byte-identical to base
    const changedSet = new Set(changedNames);
    for (let i = 0; i < baseWf.nodes.length; i++) {
      const bn = baseWf.nodes[i];
      const cn = candWf.nodes[i];
      assert.strictEqual(bn.id, cn.id);
      assert.strictEqual(bn.name, cn.name);
      if (!changedSet.has(bn.name)) {
        assert.strictEqual(JSON.stringify(cn), JSON.stringify(bn), 'Untouched node drifted: ' + bn.name);
      }
    }

    const finalObj = wrapper ? { ...wrapper, workflow: candWf } : candWf;
    const candRaw = JSON.stringify(finalObj, null, 0);
    fs.writeFileSync(candPath, candRaw, 'utf8');

    // Verify final candidate via unpack_lib
    const unpackOut = execFileSync(process.execPath, [UNPACK_SCRIPT, candPath], {
      cwd: ROOT,
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
    });
    const unpackReport = JSON.parse(unpackOut);
    assert.strictEqual(unpackReport.ok, true, 'unpack_lib check failed on final wf_main_rev39.json');

    const fullReport = {
      package: PACKAGE_NAME,
      base: path.resolve(args.base),
      base_sha256: sha256(baseRaw),
      base_versionId: baseWf.versionId || null,
      patch: path.resolve(PATCH_FILE),
      patch_sha256: sha256(fs.readFileSync(PATCH_FILE, 'utf8')),
      base_lib_sha16: summary.base_lib_sha16,
      new_lib_sha16: summary.new_lib_sha16,
      base_map_sha16_engine: summary.base_map_sha16_engine,
      new_map_sha16_engine: summary.new_map_sha16_engine,
      lib_lines_changed: tmpReport.lib_lines_changed,
      map_n_changed: summary.map_n_changed,
      map_sources_changed: tmpReport.map_sources_changed,
      nodes_changed: changedNames.map(n => {
        const bn = baseWf.nodes.find(x => x.name === n);
        const cn = candWf.nodes.find(x => x.name === n);
        const isCode = bn.parameters && typeof bn.parameters.jsCode === 'string';
        const bs = isCode ? bn.parameters.jsCode : JSON.stringify(bn.parameters);
        const cs = isCode ? cn.parameters.jsCode : JSON.stringify(cn.parameters);
        return {
          workflow: candWf.id,
          node: n,
          type: cn.type,
          old_sha256: sha256(bs),
          new_sha256: sha256(cs),
          old_len: bs.length,
          new_len: cs.length,
        };
      }),
      ops: [...summary.ops, ...paramOpsLedger],
      verify_main: unpackReport,
      verify_no_new_computed_dollar: summary.verify_no_new_computed_dollar,
      out: path.resolve(candPath),
      out_sha256: sha256(candRaw),
    };
    const reportPath = candPath + '.report.json';
    fs.writeFileSync(reportPath, JSON.stringify(fullReport, null, 2) + '\n', 'utf8');

    const updateOps = [];
    const revertOps = [];
    const nodeHashes = {};
    for (const name of changedNames) {
      const bNode = baseWf.nodes.find(x => x.name === name);
      const cNode = candWf.nodes.find(x => x.name === name);
      const isCode = bNode.parameters && typeof bNode.parameters.jsCode === 'string';
      const bStr = isCode ? bNode.parameters.jsCode : JSON.stringify(bNode.parameters);
      const cStr = isCode ? cNode.parameters.jsCode : JSON.stringify(cNode.parameters);
      updateOps.push({
        type: 'updateNode',
        nodeId: cNode.id,
        nodeName: name,
        updates: { parameters: JSON.parse(JSON.stringify(cNode.parameters)) },
      });
      revertOps.push({
        type: 'updateNode',
        nodeId: bNode.id,
        nodeName: name,
        updates: { parameters: JSON.parse(JSON.stringify(bNode.parameters)) },
      });
      nodeHashes[name] = {
        id: cNode.id,
        node_type: cNode.type,
        base_sha256: sha256(bStr),
        cand_sha256: sha256(cStr),
        base_len: bStr.length,
        cand_len: cStr.length,
        delta_chars: cStr.length - bStr.length,
      };
    }

    const opsPath = path.join(args.outDir, 'update_workflow_ops_rev39_main.json');
    const revertPath = path.join(args.outDir, 'revert_rev39_main.json');
    const manifestPath = path.join(args.outDir, 'manifest.json');

    fs.writeFileSync(opsPath, JSON.stringify({
      workflowId: candWf.id,
      package: PACKAGE_NAME,
      base_version_id: baseWf.versionId || null,
      operations: updateOps,
    }, null, 2) + '\n', 'utf8');

    fs.writeFileSync(revertPath, JSON.stringify({
      workflowId: baseWf.id,
      package: PACKAGE_NAME + '_REVERT',
      target_version_id: baseWf.versionId || null,
      operations: revertOps,
    }, null, 2) + '\n', 'utf8');

    const manifest = {
      package: PACKAGE_NAME,
      workflow_id: candWf.id,
      base_file: path.relative(ROOT, args.base).replace(/\\/g, '/'),
      base_sha256: sha256(baseRaw),
      base_version_id: baseWf.versionId || null,
      base_lib_sha16: summary.base_lib_sha16,
      new_lib_sha16: summary.new_lib_sha16,
      base_map_sha16_engine: summary.base_map_sha16_engine,
      new_map_sha16_engine: summary.new_map_sha16_engine,
      candidate_file: path.relative(ROOT, candPath).replace(/\\/g, '/'),
      candidate_sha256: sha256(candRaw),
      report_file: path.relative(ROOT, reportPath).replace(/\\/g, '/'),
      nodes_total: candWf.nodes.length,
      nodes_changed_count: changedNames.length,
      nodes_changed: changedNames,
      node_hashes: nodeHashes,
      lib_lines_changed: tmpReport.lib_lines_changed.map(x => ({
        lib_index: x.lib_index,
        users_count: x.users.length,
        users: x.users,
        old_len: x.old_len,
        new_len: x.new_len,
      })),
      map_sources_changed_count: tmpReport.map_sources_changed.length,
      map_sources_changed: tmpReport.map_sources_changed.map(x => x.entry),
      ops_file: path.relative(ROOT, opsPath).replace(/\\/g, '/'),
      revert_file: path.relative(ROOT, revertPath).replace(/\\/g, '/'),
      sql_files: [],
    };
    fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n', 'utf8');

    console.log('[rev39] Built successfully:');
    console.log('  nodes_changed (' + changedNames.length + '):', changedNames.join(', '));
    console.log('  lib_lines_changed:', tmpReport.lib_lines_changed.map(x => x.lib_index + '(' + x.users.length + ')').join(', '));
    console.log('  map_sources_changed_count:', manifest.map_sources_changed_count);
    console.log('  lib_sha16:', summary.base_lib_sha16, '->', summary.new_lib_sha16);
    console.log('  map_sha16_engine:', summary.base_map_sha16_engine, '->', summary.new_map_sha16_engine);
    console.log('  candidate_sha256:', manifest.candidate_sha256);
  } finally {
    const cleanPaths = [
      tmpCodePatch,
      tmpRepacked,
      tmpRepacked + '.report.json',
      tmpRepacked.replace(/\.json$/, '.report.json'),
      path.join(args.outDir, 'unpacked_' + path.basename(tmpRepacked, '.json')),
      path.join(args.outDir, 'unpacked_' + path.basename(candPath, '.json')),
    ];
    for (const p of cleanPaths) {
      if (fs.existsSync(p)) fs.rmSync(p, { recursive: true, force: true });
    }
  }
}

main();
