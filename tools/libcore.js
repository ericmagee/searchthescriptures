'use strict';
// libcore.js — shared, deterministic helpers for the pkgLIB Shared Library format.
// Format of the Shared Library node's jsCode (verified against live moMxiV4Irg1uRBZN, sha fb8658437cad8fbf):
//   <header lines ...>\n/*LIB*/<JSON array of library lines>\n/*MAP*/<JSON object: name -> {n, p}>\n/*END*/\n
//   p entries: number = one LIB line; [a,b] = LIB lines a..b joined by '\n'; [string] = inline text.
// A stub node rebuilds its source as p.map(...).join('\n'), checks length === n, then runs it.
// Pure functions; no I/O, no network.
const crypto = require('crypto');
const vm = require('vm');

function loadWorkflow(text) {
  const j = JSON.parse(String(text).replace(/^\uFEFF/, ''));
  if (j && j.workflow && Array.isArray(j.workflow.nodes)) return { wrapper: j, wf: j.workflow };
  if (j && Array.isArray(j.nodes)) return { wrapper: null, wf: j };
  throw new Error('not a workflow JSON (no nodes array)');
}

function splitLib(code) {
  const a = code.indexOf('\n/*LIB*/');
  const b = code.lastIndexOf('\n/*MAP*/');
  const c = code.lastIndexOf('\n/*END*/');
  if (a < 0 || b < a || c < b) throw new Error('Shared Library markers missing or out of order');
  return {
    header: code.slice(0, a),
    libJson: code.slice(a + 8, b),
    mapJson: code.slice(b + 8, c),
    tail: code.slice(c + 8), // text after /*END*/ (live: "\n")
    lines: JSON.parse(code.slice(a + 8, b)),
    map: JSON.parse(code.slice(b + 8, c)),
  };
}

// Byte-exact re-serialisation. JSON.stringify of the parsed arrays must reproduce the stored text.
function joinLib(parts) {
  return parts.header + '\n/*LIB*/' + JSON.stringify(parts.lines) + '\n/*MAP*/' + JSON.stringify(parts.map) + '\n/*END*/' + parts.tail;
}

function rebuild(lines, entry) {
  return entry.p.map(e => typeof e === 'number' ? lines[e] : typeof e[0] === 'string' ? e[0] : lines.slice(e[0], e[1] + 1).join('\n')).join('\n');
}

// Same as the engine's __SHA422: SHA-256 over UTF-8 (lone surrogates -> U+FFFD, which Node's utf8 encoder also does).
function sha256hex(s) { return crypto.createHash('sha256').update(Buffer.from(String(s), 'utf8')).digest('hex'); }
function libSha16(lines) { return sha256hex(JSON.stringify(lines)).slice(0, 16); }
const MAPEXTRA422 = ['REFP', 'Alternate Merge CPD'];
function mapSha16(map, side) {
  let k = Object.keys(map);
  if (side === 'engine') { if (!MAPEXTRA422.every(x => k.includes(x))) return null; k = k.filter(x => !MAPEXTRA422.includes(x)); }
  return sha256hex(JSON.stringify(k.sort().map(x => [x, map[x]]))).slice(0, 16);
}

// Compile (never execute) a Code-node body the way n8n wraps it: an async function body.
// n8n globals ($, $input, items, ...) are free identifiers resolved at run time, so no parameters are declared
// (declaring them would reject legal node code such as `const items = ...`).
function compileCheck(body, label) {
  try { new vm.Script('(async function(){\n' + body + '\n})', { filename: label || 'node.js' }); return null; }
  catch (e) { return String(e && e.message || e); }
}
// Compile a rebuilt library source the way the stub runs it: new Function('$','$input','return (async()=>{\n'+S+'\n})();')
function compileStubSource(S, label) {
  try { new vm.Script('(function($,$input){return (async()=>{\n' + S + '\n})();})', { filename: label || 'lib.js' }); return null; }
  catch (e) { return String(e && e.message || e); }
}

// Which MAP keys a node's jsCode pulls from the Shared Library.
// Engine stubs read $('Shared Library').params.jsCode; child stubs (ASK 578) read $('Alternate Pass In').first().json.pass.lib.
function isStub(code) { return code.includes("$('Shared Library').params.jsCode") || /\$\('Alternate Pass In'\)\.first\(\)\.json\.pass\.lib/.test(code); }
function b36p6(n) {
  if (!Number.isInteger(n) || n < 0 || n >= 2176782336) throw new Error('base36 offset out of 6-char range: ' + n);
  return n.toString(36).padStart(6, '0');
}
function hasIdx(tail) {
  return typeof tail === 'string' && tail.includes('\n/*MIDX*/\n') && tail.includes('\n/*LIDX*/');
}
function buildIdx(lines, map) {
  const libJson = JSON.stringify(lines);
  let lOff = 1, lidx = '';
  if (lines.length) {
    for (let i = 0; i < lines.length; i++) {
      const tok = JSON.stringify(lines[i]);
      const s = lOff, e = s + tok.length;
      if (libJson.slice(s, e) !== tok) throw new Error('buildIdx: lib offset mismatch at ' + i);
      lidx += b36p6(s) + b36p6(e);
      lOff = e + 1;
    }
    if (lOff !== libJson.length) throw new Error('buildIdx: libJson length mismatch ' + lOff + ' != ' + libJson.length);
  }
  const mapJson = JSON.stringify(map);
  const mRows = [];
  let mOff = 1;
  const keys = Object.keys(map);
  if (keys.length) {
    for (const k of keys) {
      if (/[\t\r\n]/.test(k)) throw new Error('buildIdx: invalid MAP key chars: ' + JSON.stringify(k));
      const ktok = JSON.stringify(k), vtok = JSON.stringify(map[k]);
      const ms = mOff + ktok.length + 1, me = ms + vtok.length;
      if (mapJson.slice(ms, me) !== vtok) throw new Error('buildIdx: map offset mismatch at ' + k);
      mRows.push({ k, line: k + '\t' + ms.toString(36) + '\t' + me.toString(36) });
      mOff = me + 1;
    }
    if (mOff !== mapJson.length) throw new Error('buildIdx: mapJson length mismatch ' + mOff + ' != ' + mapJson.length);
  }
  mRows.sort((a, b) => (a.k < b.k ? -1 : a.k > b.k ? 1 : 0));
  return { libJson, mapJson, tail: '\n/*MIDX*/\n' + mRows.map(r => r.line).join('\n') + '\n/*LIDX*/' + lidx + '\n' };
}
function verifyIdx(parts) {
  const code = joinLib(parts);
  const a = code.indexOf('\n/*LIB*/') + 8, b = code.lastIndexOf('\n/*MAP*/'), c = code.lastIndexOf('\n/*END*/');
  const mi = code.indexOf('\n/*MIDX*/\n', c), li = code.indexOf('\n/*LIDX*/', c), le = li >= 0 ? code.indexOf('\n', li + 9) : -1;
  if (a < 8 || b <= a || c <= b || mi < c || li <= mi || le <= li) return { ok: false, error: 'missing or malformed /*MIDX*/ / /*LIDX*/ markers' };
  const mapKeys = Object.keys(parts.map);
  const midxText = code.slice(mi + 10, li);
  const rows = midxText ? midxText.split('\n') : [];
  if (rows.length !== mapKeys.length) return { ok: false, error: 'MIDX count ' + rows.length + ' != MAP keys ' + mapKeys.length };
  for (const k of mapKeys) {
    const p = code.indexOf('\n' + k + '\t', mi + 9);
    if (p < 0 || p >= li) return { ok: false, error: 'MIDX missing key ' + k };
    const q = p + k.length + 2, e = code.indexOf('\n', q), t = code.indexOf('\t', q);
    if (!(t > q && t < e && e <= li)) return { ok: false, error: 'MIDX malformed row for ' + k };
    const ms = parseInt(code.slice(q, t), 36), me = parseInt(code.slice(t + 1, e), 36);
    if (code.slice(b + 8 + ms, b + 8 + me) !== JSON.stringify(parts.map[k])) return { ok: false, error: 'MIDX slice mismatch for ' + k };
  }
  const lidxLen = le - (li + 9);
  if (lidxLen !== parts.lines.length * 12) return { ok: false, error: 'LIDX len ' + lidxLen + ' != ' + (parts.lines.length * 12) };
  for (let i = 0; i < parts.lines.length; i++) {
    const x = li + 9 + i * 12;
    const s = parseInt(code.slice(x, x + 6), 36), t = parseInt(code.slice(x + 6, x + 12), 36);
    if (!(s >= 0 && t > s && a + t <= b)) return { ok: false, error: 'LIDX out of range at ' + i };
    if (code.slice(a + s, a + t) !== JSON.stringify(parts.lines[i])) return { ok: false, error: 'LIDX slice mismatch at ' + i };
  }
  return { ok: true, midx_keys: mapKeys.length, lidx_lines: parts.lines.length, midx_bytes: li - mi, lidx_bytes: le - li + 1 };
}
function rebuildIndexed(T, key) {
  const a = T.indexOf('\n/*LIB*/') + 8, b = T.lastIndexOf('\n/*MAP*/'), c = T.lastIndexOf('\n/*END*/');
  const mi = T.indexOf('\n/*MIDX*/\n', c), li = T.indexOf('\n/*LIDX*/', c), le = T.indexOf('\n', li + 9);
  let M = null;
  if (a >= 8 && b > a && c > b && mi >= c && li > mi && le > li) {
    const p = T.indexOf('\n' + key + '\t', mi + 9);
    if (p >= 0 && p < li) {
      const q = p + key.length + 2, e = T.indexOf('\n', q), t = T.indexOf('\t', q);
      if (t > q && t < e && e <= li) M = JSON.parse(T.slice(b + 8 + parseInt(T.slice(q, t), 36), b + 8 + parseInt(T.slice(t + 1, e), 36)));
    }
  }
  if (!M) throw new Error('pkgLIB: no MIDX entry for ' + key);
  const U = [], G = {};
  for (const x of M.p) {
    if (typeof x === 'number') { if (G[x] == null) { G[x] = U.length; U.push(x); } }
    else if (typeof x[0] === 'number') for (let j = x[0]; j <= x[1]; j++) if (G[j] == null) { G[j] = U.length; U.push(j); }
  }
  const mapSliceBytes = T.slice(b + 8 + parseInt(T.slice(T.indexOf('\n' + key + '\t', mi + 9) + key.length + 2, T.indexOf('\t', T.indexOf('\n' + key + '\t', mi + 9) + key.length + 2)), 36), b + 8 + parseInt(T.slice(T.indexOf('\t', T.indexOf('\n' + key + '\t', mi + 9) + key.length + 2) + 1, T.indexOf('\n', T.indexOf('\n' + key + '\t', mi + 9) + key.length + 2)), 36)).length;
  const lineSlices = U.map(k => {
    const x = li + 9 + k * 12, s = parseInt(T.slice(x, x + 6), 36), t = parseInt(T.slice(x + 6, x + 12), 36);
    if (k < 0 || x + 12 > le || !(s >= 0 && t > s && a + t <= b)) throw new Error('pkgLIB: bad slice ' + k);
    return T.slice(a + s, a + t);
  });
  const libArrJson = '[' + lineSlices.join(',') + ']';
  const L = U.length ? JSON.parse(libArrJson) : [];
  const S = M.p.map(e => typeof e === 'number' ? L[G[e]] : typeof e[0] === 'string' ? e[0] : Array.from({ length: Math.max(0, e[1] - e[0] + 1) }, (_, j) => L[G[e[0] + j]]).join('\n')).join('\n');
  if (S.length !== M.n) throw new Error('pkgLIB: rebuilt source is ' + S.length + ' bytes, expected ' + M.n);
  return { S, mapSliceBytes, libSliceBytes: libArrJson.length, uniqueLines: U.length };
}

function stubKeys(code) {
  const keys = new Set();
  for (const m of code.matchAll(/lastIndexOf\('\\n\/\*END\*\/'\)\)\)\[("(?:[^"\\]|\\.)*")\]/g)) keys.add(JSON.parse(m[1]));
  for (const m of code.matchAll(/lastIndexOf\('\\n\/\*END\*\/'\)\)\)\['((?:[^'\\]|\\.)*)'\]/g)) keys.add(m[1]);
  for (const m of code.matchAll(/lastIndexOf\('\\n\/\*END\*\/'\)\)\)\.([A-Za-z_$][\w$]*)/g)) keys.add(m[1]);
  for (const m of code.matchAll(/\bconst __K=("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'),a=T\.indexOf\('\\n\/\*LIB\*\/'\)\+8/g)) {
    keys.add(m[1][0] === '"' ? JSON.parse(m[1]) : m[1].slice(1, -1).replace(/\\'/g, "'"));
  }
  return [...keys];
}

function usersOfLine(map, i) {
  return Object.keys(map).filter(k => map[k].p.some(e => typeof e === 'number' ? e === i : (typeof e[0] === 'number' && e[0] <= i && i <= e[1])));
}

function safeName(n) { return n.replace(/[^A-Za-z0-9 ._()-]+/g, '_').replace(/\s+/g, '_'); }

module.exports = { loadWorkflow, splitLib, joinLib, rebuild, rebuildIndexed, buildIdx, verifyIdx, hasIdx, sha256hex, libSha16, mapSha16, compileCheck, compileStubSource, isStub, stubKeys, usersOfLine, safeName, MAPEXTRA422 };
