#!/usr/bin/env node
'use strict';
// make_revert.js --package <id> --base <wf.json> --cand <wf.json> [--base-child <wf.json> --cand-child <wf.json>] --out <revert.json>
// ASK 445 revert file: for every Code node whose jsCode differs between base and candidate (main and child), keep the
// base jsCode verbatim with both sha256s, so the package can be reverted node by node by writing the base text back.
// Also refuses if anything other than jsCode differs (node set, order, parameters, connections, settings).
const fs = require('fs');
const path = require('path');
const C = require('./libcore');
const arg = (n, d) => { const i = process.argv.indexOf(n); return i >= 0 ? process.argv[i + 1] : d; };

function diffWf(bp, cp) {
  const b = C.loadWorkflow(fs.readFileSync(bp, 'utf8')).wf, c = C.loadWorkflow(fs.readFileSync(cp, 'utf8')).wf;
  if (b.nodes.length !== c.nodes.length || b.nodes.some((n, i) => n.name !== c.nodes[i].name)) throw new Error('node set or order differs: ' + bp + ' vs ' + cp);
  const nodes = [];
  b.nodes.forEach((n, i) => { const m = c.nodes[i]; const bj = n.parameters && n.parameters.jsCode, cj = m.parameters && m.parameters.jsCode; if (bj !== cj) nodes.push({ node: n.name, id: n.id, base_sha256: C.sha256hex(bj || ''), cand_sha256: C.sha256hex(cj || ''), base_len: (bj || '').length, cand_len: (cj || '').length, base_jsCode: bj }); });
  const connections = [];
  const allFrom = new Set([...Object.keys(b.connections || {}), ...Object.keys(c.connections || {})]);
  for (const k of allFrom) {
    const bv = (b.connections || {})[k], cv = (c.connections || {})[k];
    if (JSON.stringify(bv) !== JSON.stringify(cv)) connections.push({ from_node: k, base_sha256: C.sha256hex(JSON.stringify(bv)), cand_sha256: C.sha256hex(JSON.stringify(cv)), base_connection: bv });
  }
  const strip = w => JSON.stringify({ ...w, connections: undefined, nodes: w.nodes.map(n => ({ ...n, parameters: { ...n.parameters, jsCode: undefined } })) });
  if (strip(b) !== strip(c)) throw new Error('something other than jsCode/connections differs: ' + bp + ' vs ' + cp);
  return { workflow: b.id, name: b.name, versionId: b.versionId, base_file: path.resolve(bp), base_file_sha256: C.sha256hex(fs.readFileSync(bp, 'utf8')), cand_file: path.resolve(cp), cand_file_sha256: C.sha256hex(fs.readFileSync(cp, 'utf8')), nodes, ...(connections.length ? { connections } : {}) };
}
if (require.main === module) {
  const pkg = arg('--package'), out = arg('--out');
  if (!pkg || !out || !arg('--base') || !arg('--cand')) { console.error('usage: node make_revert.js --package <id> --base <wf> --cand <wf> [--base-child <wf> --cand-child <wf>] --out <file>'); process.exit(2); }
  const R = { package: pkg, note: 'Revert = write each base_jsCode (and any base_connection) back to its node/connection by name and id in one write per workflow, then fetch back and compare sha256 to base_sha256. Nothing else differs between base and candidate.', main: diffWf(arg('--base'), arg('--cand')) };
  if (arg('--base-child')) R.child = diffWf(arg('--base-child'), arg('--cand-child'));
  fs.writeFileSync(out, JSON.stringify(R, null, 1));
  console.log(JSON.stringify({ package: pkg, main_nodes: R.main.nodes.map(n => n.node), main_connections: (R.main.connections || []).map(x => x.from_node), child_nodes: R.child ? R.child.nodes.map(n => n.node) : null, child_connections: R.child && R.child.connections ? R.child.connections.map(x => x.from_node) : null, out }, null, 1));
}
module.exports = { diffWf };
