#!/usr/bin/env node
'use strict';
// unpack_lib.js <workflow.json> <outdir>
// Unpacks the Shared Library (/*LIB*/, /*MAP*/) of an n8n workflow export and VERIFIES:
//  V1 round-trip: header + JSON.stringify(lines) + JSON.stringify(map) reproduces the node's jsCode byte-for-byte
//  V2 header sha == libSha16(lines) (the Library Check / ASK 422a computation)
//  V3 every MAP entry rebuilds to exactly n chars
//  V4 every rebuilt MAP source compiles (stub wrapper), every Code node body compiles
//  V5 every stub node's referenced MAP key exists and rebuilds cleanly
// Exit code 0 only if all checks pass. Writes nothing outside <outdir>.
const fs = require('fs');
const path = require('path');
const C = require('./libcore');

function unpack(wfPath, outDir, opts = {}) {
  const raw = fs.readFileSync(wfPath, 'utf8');
  const { wf } = C.loadWorkflow(raw);
  const libNode = wf.nodes.find(n => n.name === 'Shared Library');
  const report = { workflow: wf.id, name: wf.name, versionId: wf.versionId, file: path.resolve(wfPath), file_sha256: C.sha256hex(raw), checks: {}, failures: [] };
  const fail = (k, m) => { report.failures.push(k + ': ' + m); };
  if (outDir) for (const d of ['library', 'sources', 'nodes']) fs.mkdirSync(path.join(outDir, d), { recursive: true });

  let parts = null;
  if (libNode) {
    const code = libNode.parameters.jsCode;
    parts = C.splitLib(code);
    const rt = C.joinLib(parts);
    report.checks.V1_roundtrip_bytes_identical = rt === code;
    if (rt !== code) fail('V1', 'repack differs from live jsCode');
    if (C.hasIdx(parts.tail)) {
      const iv = C.verifyIdx(parts);
      report.checks.V1b_idx_matches_exact_offsets = iv.ok;
      report.idx_stats = iv;
      if (!iv.ok) fail('V1b', iv.error);
    }
    report.lib_jsCode_sha256 = C.sha256hex(code);
    report.lib_lines = parts.lines.length;
    const hm = parts.header.match(/library sha ([0-9a-f]{16}), (\d+) lines/);
    report.header_sha = hm ? hm[1] : null; report.header_lines = hm ? +hm[2] : null;
    report.lib_sha16 = C.libSha16(parts.lines);
    report.map_sha16_engine = C.mapSha16(parts.map, 'engine');
    report.map_sha16_all = C.mapSha16(parts.map, 'all');
    report.checks.V2_header_sha_matches = report.header_sha === report.lib_sha16;
    if (!report.checks.V2_header_sha_matches) fail('V2', 'header ' + report.header_sha + ' vs computed ' + report.lib_sha16);
    report.checks.V2b_header_linecount_matches = report.header_lines === parts.lines.length;
    if (!report.checks.V2b_header_linecount_matches) fail('V2b', 'header lines ' + report.header_lines + ' vs ' + parts.lines.length);
    let bad3 = 0, bad4 = 0; report.map_entries = {};
    for (const k of Object.keys(parts.map)) {
      const S = C.rebuild(parts.lines, parts.map[k]);
      const okN = S.length === parts.map[k].n; if (!okN) { bad3++; fail('V3', k + ' rebuilt ' + S.length + ' != n ' + parts.map[k].n); }
      const ce = C.compileStubSource(S, k); if (ce) { bad4++; fail('V4', 'MAP ' + k + ': ' + ce); }
      report.map_entries[k] = { n: parts.map[k].n, sha256: C.sha256hex(S), compiles: !ce };
      if (outDir) fs.writeFileSync(path.join(outDir, 'sources', C.safeName(k) + '.js'), S);
    }
    report.checks.V3_all_map_entries_rebuild_to_n = bad3 === 0;
    report.checks.V4a_all_map_sources_compile = bad4 === 0;
    if (outDir) {
      fs.writeFileSync(path.join(outDir, 'library', 'header.txt'), parts.header);
      fs.writeFileSync(path.join(outDir, 'library', 'lines.json'), JSON.stringify(parts.lines, null, 0));
      fs.writeFileSync(path.join(outDir, 'library', 'map.json'), JSON.stringify(parts.map));
      // Human-readable view: "#<index>\t<line>" (embedded newlines kept, continuation lines prefixed with "  |")
      fs.writeFileSync(path.join(outDir, 'library', 'lines_numbered.txt'), parts.lines.map((l, i) => '#' + i + '\t' + l.split('\n').join('\n  |\t')).join('\n') + '\n');
    }
  } else {
    report.no_shared_library = true;
    // ASK 578: the child has no Shared Library node; its stubs rebuild from the engine library passed in the call.
    if (opts.libFrom) {
      const eng = C.loadWorkflow(fs.readFileSync(opts.libFrom, 'utf8')).wf;
      const en = eng.nodes.find(n => n.name === 'Shared Library');
      parts = C.splitLib(en.parameters.jsCode);
      report.lib_from = path.resolve(opts.libFrom);
    report.lib_from_sha16 = C.libSha16(parts.lines);
      report.lib_from_map_sha16_engine = C.mapSha16(parts.map, 'engine');
      report.lib_from_raw = en.parameters.jsCode;
    }
  }

  // Every Code node
  let bad4b = 0, bad5 = 0; report.nodes = {}; report.stubs = {};
  const libRawText = libNode ? libNode.parameters.jsCode : (report.lib_from_raw || null);
  const libHasIdx = parts && C.hasIdx(parts.tail);
  for (const n of wf.nodes) {
    const code = n.parameters && typeof n.parameters.jsCode === 'string' ? n.parameters.jsCode : null;
    if (code === null) continue;
    // The Shared Library node is a data carrier: `return [];` then /*LIB*/ JSON /*MAP*/ JSON. It is never wired and never
    // runs, and its body is not valid JS after the return (live is the same). It is verified by V1-V3 instead.
    const isData = n.name === 'Shared Library';
    const ce = isData ? null : C.compileCheck(code, n.name); if (ce) { bad4b++; fail('V4b', 'node ' + n.name + ': ' + ce); }
    report.nodes[n.name] = { sha256: C.sha256hex(code), len: code.length, compiles: isData ? 'n/a (data node)' : !ce };
    if (outDir) fs.writeFileSync(path.join(outDir, 'nodes', C.safeName(n.name) + '.js'), code);
    if (n.name !== 'Shared Library' && C.isStub(code)) {
      const keys = C.stubKeys(code);
      report.stubs[n.name] = keys;
      if (!keys.length && /\.p\.map\(/.test(code)) { bad5++; fail('V5', 'stub ' + n.name + ' rebuilds a MAP entry but names no MAP key'); }
      if (!keys.length) report.stubs[n.name] = '(library reader: sha/header only, rebuilds no entry)';
      for (const k of keys) {
        if (!parts || !parts.map[k]) { bad5++; fail('V5', 'stub ' + n.name + ' references missing MAP key ' + k); continue; }
        const S = C.rebuild(parts.lines, parts.map[k]);
        if (S.length !== parts.map[k].n) { bad5++; fail('V5', 'stub ' + n.name + ' key ' + k + ' length mismatch'); }
        if (code.includes('/*MIDX*/')) {
          if (!libHasIdx || !libRawText) { bad5++; fail('V5', 'stub ' + n.name + ' requires /*MIDX*//*LIDX*/ but Shared Library lacks them'); continue; }
          try {
            const rIdx = C.rebuildIndexed(libRawText, k);
            if (rIdx.S !== S) { bad5++; fail('V5', 'stub ' + n.name + ' key ' + k + ' indexed rebuild mismatch'); }
          } catch (e) { bad5++; fail('V5', 'stub ' + n.name + ' key ' + k + ': ' + e.message); }
        }
      }
    }
  }
  report.checks.V4b_all_code_nodes_compile = bad4b === 0;
  report.checks.V5_all_stubs_rebuild = bad5 === 0;
  report.code_nodes = Object.keys(report.nodes).length;
  report.stub_nodes = Object.keys(report.stubs).length;
  report.ok = report.failures.length === 0;
  if (outDir) fs.writeFileSync(path.join(outDir, 'unpack_report.json'), JSON.stringify(report, null, 1));
  return { report, parts, wf };
}

if (require.main === module) {
  const argv = process.argv.slice(2);
  const li = argv.indexOf('--lib'); let libFrom = null;
  if (li >= 0) { libFrom = argv[li + 1]; argv.splice(li, 2); }
  const [wfPath, outDir] = argv;
  if (!wfPath) { console.error('usage: node unpack_lib.js <workflow.json> [outdir] [--lib <engine workflow.json>]'); process.exit(2); }
  const { report } = unpack(wfPath, outDir, { libFrom });
  const s = { workflow: report.workflow, versionId: report.versionId, lib_lines: report.lib_lines, header_sha: report.header_sha, lib_sha16: report.lib_sha16 || report.lib_from_sha16, map_sha16_engine: report.map_sha16_engine || report.lib_from_map_sha16_engine, map_sha16_all: report.map_sha16_all, lib_from: report.lib_from, code_nodes: report.code_nodes, stub_nodes: report.stub_nodes, map_entries: report.map_entries ? Object.keys(report.map_entries).length : 0, checks: report.checks, failures: report.failures.slice(0, 20), ok: report.ok };
  console.log(JSON.stringify(s, null, 1));
  process.exit(report.ok ? 0 : 1);
}
module.exports = { unpack };
