#!/usr/bin/env node
'use strict';
// repack_lib.js --base <live workflow.json> --patch <patch.json> --out <candidate workflow.json> [--child <child.json> --child-out <file>]
//
// Applies a line-exact patch to the Shared Library (/*LIB*/ lines, 0-based array index) and/or to named
// non-library Code nodes, then repacks deterministically:
//   * LIB keeps its length (no line inserted or removed), so every MAP index stays valid; a patched entry may
//     hold embedded '\n' (46 live entries already do).
//   * every MAP entry's n is recomputed from the rebuilt source; MAP keys and p lists are untouched.
//   * the header line "library sha <16 hex>, <n> lines" is set to the new body (ASK 661).
//   * nothing else in the workflow JSON changes (stubs, connections, headerParameters, other nodes).
// Each op must match its `find` text exactly `count` times (default 1) in the named line/node or the run fails.
// Verification after repack (exit 1 on any failure): round-trip identity of the new jsCode, header sha/lines,
// every MAP entry rebuilds to n, every rebuilt source + every Code node compiles, engine + child stubs rebuild,
// no new computed $() call, and an exact change ledger (which LIB lines, which MAP n, which nodes changed).
// Writes only --out / --child-out and <out>.report.json. No network, no n8n, no database.
const fs = require('fs');
const path = require('path');
const C = require('./libcore');
const { unpack } = require('./unpack_lib');

function arg(name, def) { const i = process.argv.indexOf(name); return i >= 0 ? process.argv[i + 1] : def; }

function countOcc(h, n) { let c = 0, i = -1; while ((i = h.indexOf(n, i + 1)) >= 0) c++; return c; }

// $( with a first argument that is not a plain string literal. Counted per text; a candidate may not add any.
function computedDollar(code) {
  const out = [];
  for (const m of code.matchAll(/(?<![\w$.])\$\(\s*([^)\s][^)]{0,120})/g)) { const a = m[1]; if (!/^(['"`])[^'"`$]*\1\s*$/.test(a.split(')')[0].trim()) && !/^(['"])(?:[^'"\\]|\\.)*\1/.test(a.trim())) out.push(a.slice(0, 40)); }
  return out;
}

function applyOps(text, ops, label) {
  let t = text; const done = [];
  for (const op of ops) {
    const want = op.count == null ? 1 : op.count;
    const got = countOcc(t, op.find);
    if (got !== want) throw new Error(op.id + ' on ' + label + ': find text occurs ' + got + ' times, expected ' + want);
    t = t.split(op.find).join(op.replace);
    done.push({ id: op.id, occurrences: got, delta_chars: (op.replace.length - op.find.length) * got });
  }
  return { text: t, done };
}

function repack(basePath, patchPath, outPath, childPath, childOut) {
  const baseRaw = fs.readFileSync(basePath, 'utf8');
  const { wrapper, wf } = C.loadWorkflow(baseRaw);
  const patch = JSON.parse(fs.readFileSync(patchPath, 'utf8'));
  const ledger = { base: path.resolve(basePath), base_versionId: wf.versionId, patch: path.resolve(patchPath), patch_sha256: C.sha256hex(fs.readFileSync(patchPath, 'utf8')), lib_lines_changed: [], map_n_changed: {}, nodes_changed: [], ops: [] };
  if (patch.expect_base_versionId && patch.expect_base_versionId !== wf.versionId) throw new Error('stale base: versionId ' + wf.versionId + ' != expected ' + patch.expect_base_versionId);

  const libNode = wf.nodes.find(n => n.name === 'Shared Library');
  const parts = C.splitLib(libNode.parameters.jsCode);
  if (patch.expect_lib_sha16 && C.libSha16(parts.lines) !== patch.expect_lib_sha16) throw new Error('stale base library sha');
  const baseLines = parts.lines.slice();
  const baseMap = JSON.parse(JSON.stringify(parts.map));
  const baseSrc = {}; for (const k of Object.keys(parts.map)) baseSrc[k] = C.rebuild(baseLines, parts.map[k]);
  ledger.lib_lines_appended = []; ledger.map_added = []; ledger.map_inserted = [];

  // 1. library line ops
  const byLine = {};
  for (const op of (patch.ops || []).filter(o => o.target === 'lib')) (byLine[op.lib_index] = byLine[op.lib_index] || []).push(op);
  for (const i of Object.keys(byLine).map(Number).sort((a, b) => a - b)) {
    if (!(i >= 0 && i < parts.lines.length)) throw new Error('lib_index out of range ' + i);
    const r = applyOps(parts.lines[i], byLine[i], 'LIB[' + i + ']');
    parts.lines[i] = r.text; ledger.lib_lines_changed.push({ lib_index: i, users: C.usersOfLine(parts.map, i), old_sha256: C.sha256hex(baseLines[i]), new_sha256: C.sha256hex(r.text), old_len: baseLines[i].length, new_len: r.text.length });
    ledger.ops.push(...r.done.map(d => ({ ...d, target: 'LIB[' + i + ']' })));
  }
  // 1b. library append ops (adds lines at end so existing indices never shift)
  for (const op of (patch.ops || []).filter(o => o.target === 'lib_append')) {
    if (op.expect_index != null && parts.lines.length !== op.expect_index) throw new Error(op.id + ': LIB len ' + parts.lines.length + ' != expect_index ' + op.expect_index);
    if (!Array.isArray(op.lines) || !op.lines.every(x => typeof x === 'string')) throw new Error(op.id + ': invalid lib_append lines');
    const startIdx = parts.lines.length;
    parts.lines.push(...op.lines);
    ledger.lib_lines_appended.push({ id: op.id, start: startIdx, count: op.lines.length, end: parts.lines.length - 1 });
    ledger.ops.push({ id: op.id, occurrences: op.lines.length, delta_chars: op.lines.reduce((a, s) => a + s.length, 0), target: 'LIB[' + startIdx + '..' + (parts.lines.length - 1) + ']' });
  }
  // 1c. MAP add ops
  for (const op of (patch.ops || []).filter(o => o.target === 'map_add')) {
    if (parts.map[op.key]) throw new Error(op.id + ': MAP key already exists: ' + op.key);
    if (!Array.isArray(op.p)) throw new Error(op.id + ': map_add missing p array');
    const entry = { n: 0, p: op.p };
    const S = C.rebuild(parts.lines, entry);
    if (op.expect_n != null && S.length !== op.expect_n) throw new Error(op.id + ': rebuilt len ' + S.length + ' != expect_n ' + op.expect_n);
    entry.n = S.length;
    parts.map[op.key] = entry;
    ledger.map_added.push({ id: op.id, key: op.key, n: entry.n });
    ledger.ops.push({ id: op.id, occurrences: 1, delta_chars: S.length, target: 'MAP[' + op.key + ']' });
  }
  // 1d. MAP inline-string edit ops
  ledger.map_edits = [];
  for (const op of (patch.ops || []).filter(o => o.target === 'map_edit')) {
    const entry = parts.map[op.key];
    if (!entry) throw new Error(op.id + ': MAP key not found: ' + op.key);
    const el = entry.p[op.p_index];
    if (!Array.isArray(el) || typeof el[0] !== 'string') throw new Error(op.id + ': MAP[' + op.key + '].p[' + op.p_index + '] is not an inline string');
    const r = applyOps(el[0], [op], 'MAP[' + op.key + '].p[' + op.p_index + ']');
    el[0] = r.text;
    ledger.map_edits.push({ id: op.id, key: op.key, p_index: op.p_index });
    ledger.ops.push(...r.done.map(d => ({ ...d, target: 'MAP[' + op.key + '].p[' + op.p_index + ']' })));
  }
  // 1e. MAP element move ops
  ledger.map_moved = [];
  for (const op of (patch.ops || []).filter(o => o.target === 'map_move')) {
    const entry = parts.map[op.key];
    if (!entry || !Array.isArray(entry.p)) throw new Error(op.id + ': MAP key not found: ' + op.key);
    const sameEl = (a, b) => JSON.stringify(a) === JSON.stringify(b);
    const fromIdx = op.from_index != null ? op.from_index : entry.p.findIndex(x => sameEl(x, op.entry));
    if (fromIdx < 0 || fromIdx >= entry.p.length || !sameEl(entry.p[fromIdx], op.entry)) {
      throw new Error(op.id + ': MAP[' + op.key + '].p[' + fromIdx + '] does not match expected entry ' + JSON.stringify(op.entry));
    }
    const [moved] = entry.p.splice(fromIdx, 1);
    const afterIdx = op.after_entry !== undefined ? entry.p.findIndex(x => sameEl(x, op.after_entry)) : -1;
    if (op.after_entry !== undefined && afterIdx < 0) {
      throw new Error(op.id + ': MAP[' + op.key + '] after_entry not found: ' + JSON.stringify(op.after_entry));
    }
    const toIdx = op.after_entry !== undefined ? afterIdx + 1 : op.to_index;
    if (!Number.isInteger(toIdx) || toIdx < 0 || toIdx > entry.p.length) {
      throw new Error(op.id + ': invalid to_index for MAP[' + op.key + ']: ' + toIdx);
    }
    entry.p.splice(toIdx, 0, moved);
    ledger.map_moved.push({ id: op.id, key: op.key, entry: op.entry, from_index: fromIdx, to_index: toIdx });
    ledger.ops.push({ id: op.id, target: 'MAP[' + op.key + ']', count: 1, sha_before: null, sha_after: null });
  }
  // 1f. MAP element insert ops
  for (const op of (patch.ops || []).filter(o => o.target === 'map_insert')) {
    const entry = parts.map[op.key];
    if (!entry || !Array.isArray(entry.p)) throw new Error(op.id + ': MAP key not found: ' + op.key);
    if (!Array.isArray(op.entries) || !op.entries.length) throw new Error(op.id + ': map_insert requires non-empty entries array');
    const sameEl = (a, b) => JSON.stringify(a) === JSON.stringify(b);
    let toIdx;
    if (op.before_entry !== undefined) {
      toIdx = entry.p.findIndex(x => sameEl(x, op.before_entry));
      if (toIdx < 0) throw new Error(op.id + ': MAP[' + op.key + '] before_entry not found: ' + JSON.stringify(op.before_entry));
    } else if (op.after_entry !== undefined) {
      const ai = entry.p.findIndex(x => sameEl(x, op.after_entry));
      if (ai < 0) throw new Error(op.id + ': MAP[' + op.key + '] after_entry not found: ' + JSON.stringify(op.after_entry));
      toIdx = ai + 1;
    } else {
      toIdx = op.to_index;
    }
    if (!Number.isInteger(toIdx) || toIdx < 0 || toIdx > entry.p.length) {
      throw new Error(op.id + ': invalid to_index for MAP[' + op.key + ']: ' + toIdx);
    }
    entry.p.splice(toIdx, 0, ...op.entries);
    ledger.map_inserted.push({ id: op.id, key: op.key, entries: op.entries, to_index: toIdx });
    ledger.ops.push({ id: op.id, target: 'MAP[' + op.key + ']', occurrences: op.entries.length, delta_chars: C.rebuild(parts.lines, { p: op.entries }).length });
  }
  // 2. MAP n recompute
  for (const k of Object.keys(parts.map)) { const S = C.rebuild(parts.lines, parts.map[k]); if (baseMap[k] && S.length !== parts.map[k].n) { ledger.map_n_changed[k] = { old: parts.map[k].n, new: S.length }; parts.map[k].n = S.length; } }
  // 3. header (ASK 661) and /*MIDX*//*LIDX*/ tail if already indexed or requested
  const sha = C.libSha16(parts.lines);
  const hdrRe = /library sha [0-9a-f]{16}, \d+ lines/;
  if (!hdrRe.test(parts.header)) throw new Error('Shared Library header line missing');
  parts.header = parts.header.replace(hdrRe, 'library sha ' + sha + ', ' + parts.lines.length + ' lines');
  if (C.hasIdx(parts.tail) || patch.build_idx === true) {
    parts.tail = C.buildIdx(parts.lines, parts.map).tail;
    ledger.idx_built = true;
  }
  const newLibCode = C.joinLib(parts);
  if (newLibCode !== libNode.parameters.jsCode) ledger.nodes_changed.push({ workflow: wf.id, node: 'Shared Library', old_sha256: C.sha256hex(libNode.parameters.jsCode), new_sha256: C.sha256hex(newLibCode), old_len: libNode.parameters.jsCode.length, new_len: newLibCode.length });
  libNode.parameters.jsCode = newLibCode;
  ledger.new_lib_sha16 = sha; ledger.base_lib_sha16 = C.libSha16(baseLines);
  ledger.new_map_sha16_engine = C.mapSha16(parts.map, 'engine'); ledger.base_map_sha16_engine = C.mapSha16(baseMap, 'engine');

  // 4. non-library node ops (engine) — stub_upgrade requires explicit target==='stub_upgrade'
  const nodeOps = (patch.ops || []).filter(o => (o.target === 'node' || o.target === 'stub_upgrade') && (o.workflow || 'main') === 'main');
  const byNode = {}; for (const op of nodeOps) (byNode[op.node] = byNode[op.node] || []).push(op);
  for (const name of Object.keys(byNode)) {
    const n = wf.nodes.find(x => x.name === name); if (!n) throw new Error('node not found: ' + name);
    const hasPlainNodeOp = byNode[name].some(op => op.target === 'node');
    if (hasPlainNodeOp && C.isStub(n.parameters.jsCode)) throw new Error('refusing to patch stub node ' + name + ' directly; patch the library line');
    const old = n.parameters.jsCode; const r = applyOps(old, byNode[name], name);
    n.parameters.jsCode = r.text; ledger.ops.push(...r.done.map(d => ({ ...d, target: name })));
    ledger.nodes_changed.push({ workflow: wf.id, node: name, old_sha256: C.sha256hex(old), new_sha256: C.sha256hex(r.text), old_len: old.length, new_len: r.text.length, new_computed_dollar: computedDollar(r.text).length - computedDollar(old).length });
  }
  // 4b. connection ops (main + child)
  ledger.connections_changed = [];
  const applyConnOps = (targetWf, wfLabel) => {
    for (const op of (patch.ops || []).filter(o => o.target === 'connection' && (o.workflow || 'main') === wfLabel)) {
      const c = targetWf.connections && targetWf.connections[op.from_node] && targetWf.connections[op.from_node].main && targetWf.connections[op.from_node].main[op.branch];
      if (!Array.isArray(c) || c.length !== 1 || c[0].node !== op.expect_to) throw new Error(op.id + ': connection ' + wfLabel + ':' + op.from_node + '[' + op.branch + '] expected ' + op.expect_to + ', got ' + JSON.stringify(c));
      const oldEdge = JSON.parse(JSON.stringify(c[0]));
      c[0].node = op.new_to;
      ledger.connections_changed.push({ workflow: targetWf.id, wfLabel, from_node: op.from_node, branch: op.branch, old_to: oldEdge.node, new_to: op.new_to });
      ledger.ops.push({ id: op.id, occurrences: 1, delta_chars: 0, target: wfLabel + ':conn:' + op.from_node + '[' + op.branch + ']' });
    }
  };
  applyConnOps(wf, 'main');
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  const outText = JSON.stringify(wrapper ? { ...wrapper, workflow: wf } : wf, null, 0);
  fs.writeFileSync(outPath, outText);
  ledger.out = path.resolve(outPath); ledger.out_sha256 = C.sha256hex(outText);

  // 5. child (ASK 578: reads the engine library from the call; patched only if the patch names child nodes or connections)
  if (childPath) {
    const craw = fs.readFileSync(childPath, 'utf8'); const cw = C.loadWorkflow(craw); const corig = JSON.stringify(cw.wrapper ? cw.wrapper : cw.wf);
    const cops = (patch.ops || []).filter(o => (o.target === 'node' || o.target === 'stub_upgrade') && o.workflow === 'child');
    const byC = {}; for (const op of cops) (byC[op.node] = byC[op.node] || []).push(op);
    for (const name of Object.keys(byC)) { const n = cw.wf.nodes.find(x => x.name === name); if (!n) throw new Error('child node not found: ' + name); if (byC[name].some(op => op.target === 'node') && C.isStub(n.parameters.jsCode)) throw new Error('refusing to patch child stub ' + name); const old = n.parameters.jsCode; const r = applyOps(old, byC[name], 'child:' + name); n.parameters.jsCode = r.text; ledger.ops.push(...r.done.map(d => ({ ...d, target: 'child:' + name }))); ledger.nodes_changed.push({ workflow: cw.wf.id, node: name, old_sha256: C.sha256hex(old), new_sha256: C.sha256hex(r.text), old_len: old.length, new_len: r.text.length, new_computed_dollar: computedDollar(r.text).length - computedDollar(old).length }); }
    applyConnOps(cw.wf, 'child');
    const ctext = JSON.stringify(cw.wrapper ? { ...cw.wrapper, workflow: cw.wf } : cw.wf, null, 0);
    if (childOut) { fs.writeFileSync(childOut, ctext); ledger.child_out = path.resolve(childOut); ledger.child_out_sha256 = C.sha256hex(ctext); ledger.child_changed = ctext !== corig; }
  }

  // 6. MAP sources changed (by text) and new computed $() in any changed/added source
  ledger.map_sources_changed = [];
  for (const k of Object.keys(parts.map)) { const S = C.rebuild(parts.lines, parts.map[k]); if (S !== baseSrc[k]) { const oldDol = baseSrc[k] != null ? computedDollar(baseSrc[k]).length : 0; ledger.map_sources_changed.push({ entry: k, added: !baseMap[k], old_n: baseMap[k] ? baseMap[k].n : null, new_n: parts.map[k].n, new_computed_dollar: computedDollar(S).length - oldDol }); } }
  return ledger;
}

function verifyWorkflowJsonUntouched(basePath, outPath, ledger) {
  // Everything except changed nodes' jsCode and listed connection edges must be identical.
  const a = C.loadWorkflow(fs.readFileSync(basePath, 'utf8')).wf, b = C.loadWorkflow(fs.readFileSync(outPath, 'utf8')).wf;
  const changed = new Set(ledger.nodes_changed.filter(x => x.workflow === a.id).map(x => x.node));
  const cEdges = new Set((ledger.connections_changed || []).filter(x => x.workflow === a.id).map(x => x.from_node + '|' + x.branch));
  const maskConn = (conns) => {
    const out = {};
    for (const k of Object.keys(conns || {})) {
      out[k] = {
        ...conns[k],
        ...(Array.isArray((conns[k] || {}).main) ? { main: conns[k].main.map((arr, bi) => cEdges.has(k + '|' + bi) ? '<changed>' : arr) } : {}),
      };
    }
    return out;
  };
  const strip = (w) => JSON.stringify({ ...w, connections: maskConn(w.connections), nodes: w.nodes.map(n => changed.has(n.name) ? { ...n, parameters: { ...n.parameters, jsCode: '<changed>' } } : n) });
  return strip(a) === strip(b);
}

if (require.main === module) {
  const base = arg('--base'), patchP = arg('--patch'), out = arg('--out'), child = arg('--child'), childOut = arg('--child-out');
  if (!base || !patchP || !out) { console.error('usage: node repack_lib.js --base <wf.json> --patch <patch.json> --out <cand.json> [--child <child.json> --child-out <cand_child.json>]'); process.exit(2); }
  let ledger;
  try { ledger = repack(base, patchP, out, child, childOut); } catch (e) { console.error('REPACK FAILED: ' + e.message); process.exit(1); }
  const v = unpack(out, path.join(path.dirname(out), 'unpacked_' + path.basename(out, '.json')));
  ledger.verify_main = { checks: v.report.checks, failures: v.report.failures, lib_sha16: v.report.lib_sha16, header_sha: v.report.header_sha, map_sha16_engine: v.report.map_sha16_engine };
  if (childOut) { const vc = unpack(childOut, path.join(path.dirname(out), 'unpacked_' + path.basename(childOut, '.json')), { libFrom: out }); ledger.verify_child = { checks: vc.report.checks, failures: vc.report.failures, stub_nodes: vc.report.stub_nodes }; ledger.verify_child_rest_of_json_identical = verifyWorkflowJsonUntouched(child, childOut, ledger); }
  ledger.verify_rest_of_json_identical = verifyWorkflowJsonUntouched(base, out, ledger);
  const newDollar = ledger.nodes_changed.some(x => x.new_computed_dollar > 0) || ledger.map_sources_changed.some(x => x.new_computed_dollar > 0);
  ledger.verify_no_new_computed_dollar = !newDollar;
  ledger.ok = v.report.ok && (!ledger.verify_child || (ledger.verify_child.failures.length === 0 && ledger.verify_child_rest_of_json_identical)) && ledger.verify_rest_of_json_identical && !newDollar;
  fs.writeFileSync(out.replace(/\.json$/, '') + '.report.json', JSON.stringify(ledger, null, 1));
  console.log(JSON.stringify({ ok: ledger.ok, base_lib_sha16: ledger.base_lib_sha16, new_lib_sha16: ledger.new_lib_sha16, base_map_sha16_engine: ledger.base_map_sha16_engine, new_map_sha16_engine: ledger.new_map_sha16_engine, lib_lines_changed: ledger.lib_lines_changed.map(x => x.lib_index + ' (' + x.users.length + ' users)'), map_n_changed: ledger.map_n_changed, nodes_changed: ledger.nodes_changed.map(x => x.workflow + ':' + x.node), ops: ledger.ops, verify_main: ledger.verify_main, verify_child: ledger.verify_child, verify_rest_of_json_identical: ledger.verify_rest_of_json_identical, verify_no_new_computed_dollar: ledger.verify_no_new_computed_dollar }, null, 1));
  process.exit(ledger.ok ? 0 : 1);
}
module.exports = { repack };
