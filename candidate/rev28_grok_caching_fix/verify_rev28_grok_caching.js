#!/usr/bin/env node
'use strict';
/**
 * Independent offline verification harness for Revision 28 (REV28-GROK-CACHING-FIX, #833).
 * Supports default mode (reading live_snapshots/ when present), --force-revert-fallback,
 * and isolated clean-worktree execution (zero reliance on scratch/ or DB/network).
 */
const assert = require('assert');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const OUT_DIR = __dirname;
const ROOT = path.resolve(__dirname, '..', '..');
const FORCE_REVERT = process.argv.includes('--force-revert-fallback');
const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;

function sha256hex(v) {
  return crypto.createHash('sha256').update(Buffer.isBuffer(v) ? v : Buffer.from(String(v), 'utf8')).digest('hex');
}
function sha256_16(v) {
  return sha256hex(v).slice(0, 16);
}
function pyJsonDumps(val) {
  if (val === null) return 'null';
  const t = typeof val;
  if (t === 'boolean' || t === 'number' || t === 'string') return JSON.stringify(val);
  if (Array.isArray(val)) return '[' + val.map(pyJsonDumps).join(', ') + ']';
  const keys = Object.keys(val).sort();
  return '{' + keys.map(k => JSON.stringify(k) + ': ' + pyJsonDumps(val[k])).join(', ') + '}';
}
function canonMd5(wfObj) {
  const wf = wfObj.workflow || wfObj;
  const nodes = (wf.nodes || []).map(n => [
    n.name,
    n.type !== undefined ? n.type : null,
    (n.parameters && n.parameters.jsCode !== undefined) ? n.parameters.jsCode : '',
  ]);
  nodes.sort((a, b) => {
    for (let i = 0; i < 3; i++) {
      if (a[i] < b[i]) return -1;
      if (a[i] > b[i]) return 1;
    }
    return 0;
  });
  const payload = pyJsonDumps({ connections: wf.connections || {}, nodes });
  return {
    md5: crypto.createHash('md5').update(payload, 'utf8').digest('hex'),
    bytes: Buffer.byteLength(payload, 'utf8'),
  };
}

// Self-contained Shared Library helpers (including buildIdx so clean-worktree patch apply works standalone)
const libcore = fs.existsSync(path.join(ROOT, 'tools', 'libcore.js'))
  ? require(path.join(ROOT, 'tools', 'libcore.js'))
  : (() => {
      function splitLib(code) {
        const a = code.indexOf('\n/*LIB*/'), b = code.lastIndexOf('\n/*MAP*/'), c = code.lastIndexOf('\n/*END*/');
        if (a < 0 || b < a || c < b) throw new Error('Shared Library markers missing');
        return {
          header: code.slice(0, a),
          libJson: code.slice(a + 8, b),
          mapJson: code.slice(b + 8, c),
          tail: code.slice(c + 8),
          lines: JSON.parse(code.slice(a + 8, b)),
          map: JSON.parse(code.slice(b + 8, c)),
        };
      }
      function joinLib(parts) {
        return parts.header + '\n/*LIB*/' + JSON.stringify(parts.lines) + '\n/*MAP*/' + JSON.stringify(parts.map) + '\n/*END*/' + parts.tail;
      }
      function rebuild(lines, entry) {
        return entry.p.map(e => typeof e === 'number' ? lines[e] : typeof e[0] === 'string' ? e[0] : lines.slice(e[0], e[1] + 1).join('\n')).join('\n');
      }
      function libSha16(lines) { return sha256hex(JSON.stringify(lines)).slice(0, 16); }
      function b36p6(n) { return n.toString(36).padStart(6, '0'); }
      function buildIdx(lines, map) {
        const libJson = JSON.stringify(lines);
        let lOff = 1, lidx = '';
        for (let i = 0; i < lines.length; i++) {
          const tok = JSON.stringify(lines[i]);
          const s = lOff, e = s + tok.length;
          assert.strictEqual(libJson.slice(s, e), tok);
          lidx += b36p6(s) + b36p6(e);
          lOff = e + 1;
        }
        const mapJson = JSON.stringify(map);
        const mRows = [];
        let mOff = 1;
        for (const k of Object.keys(map)) {
          const ktok = JSON.stringify(k), vtok = JSON.stringify(map[k]);
          const ms = mOff + ktok.length + 1, me = ms + vtok.length;
          assert.strictEqual(mapJson.slice(ms, me), vtok);
          mRows.push({ k, line: k + '\t' + ms.toString(36) + '\t' + me.toString(36) });
          mOff = me + 1;
        }
        mRows.sort((a, b) => (a.k < b.k ? -1 : a.k > b.k ? 1 : 0));
        return { libJson, mapJson, tail: '\n/*MIDX*/\n' + mRows.map(r => r.line).join('\n') + '\n/*LIDX*/' + lidx + '\n' };
      }
      function verifyIdx(parts) {
        const code = joinLib(parts);
        const a = code.indexOf('\n/*LIB*/') + 8, b = code.lastIndexOf('\n/*MAP*/'), c = code.lastIndexOf('\n/*END*/');
        const mi = code.indexOf('\n/*MIDX*/\n', c), li = code.indexOf('\n/*LIDX*/', c), le = li >= 0 ? code.indexOf('\n', li + 9) : -1;
        if (a < 8 || b <= a || c <= b || mi < c || li <= mi || le <= li) return { ok: false, error: 'missing markers' };
        for (const k of Object.keys(parts.map)) {
          const p = code.indexOf('\n' + k + '\t', mi + 9);
          if (p < 0 || p >= li) return { ok: false, error: 'missing key ' + k };
        }
        if ((le - (li + 9)) !== parts.lines.length * 12) return { ok: false, error: 'LIDX len mismatch' };
        return { ok: true };
      }
      function isStub(code) { return code.includes("$('Shared Library').params.jsCode") || /\$\('Alternate Pass In'\)\.first\(\)\.json\.pass\.lib/.test(code); }
      function stubKeys(code) {
        const keys = new Set();
        for (const m of code.matchAll(/\bconst __K=("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'),a=T\.indexOf\('\\n\/\*LIB\*\/'\)\+8/g)) {
          keys.add(m[1][0] === '"' ? JSON.parse(m[1]) : m[1].slice(1, -1).replace(/\\'/g, "'"));
        }
        return [...keys];
      }
      function compileCheck(body) {
        try { new AsyncFunction(body); return null; } catch (e) { return String(e && e.message || e); }
      }
      function compileStubSource(S) {
        try { new vm.Script('(function($,$input){return (async()=>{\n' + S + '\n})();})'); return null; } catch (e) { return String(e && e.message || e); }
      }
      return { splitLib, joinLib, rebuild, libSha16, buildIdx, verifyIdx, isStub, stubKeys, compileCheck, compileStubSource };
    })();

function reconstructBase(candWf, revDoc) {
  const w = JSON.parse(JSON.stringify(candWf));
  const addedSet = new Set(revDoc.added_nodes || []);
  if (addedSet.size) w.nodes = w.nodes.filter(n => !addedSet.has(n.name));
  for (const [ck, cv] of Object.entries(revDoc.connections || {})) {
    if (cv === null) delete w.connections[ck];
    else w.connections[ck] = JSON.parse(JSON.stringify(cv));
  }
  for (const rn of (revDoc.nodes || [])) {
    const nd = w.nodes.find(x => x.name === rn.name);
    assert(nd, 'Missing revert node ' + rn.name);
    assert.strictEqual(sha256hex(nd.parameters.jsCode), rn.after_sha256, 'after_sha256 mismatch on ' + rn.name);
    nd.parameters.jsCode = rn.jsCode;
    assert.strictEqual(sha256hex(nd.parameters.jsCode), rn.before_sha256, 'before_sha256 mismatch on ' + rn.name);
  }
  for (const pr of (revDoc.params || [])) {
    const nd = w.nodes.find(x => x.name === pr.name);
    assert(nd, 'Missing revert param node ' + pr.name);
    if (pr.path === 'numberOutputs') {
      assert.strictEqual(nd.parameters.numberOutputs, pr.after);
      nd.parameters.numberOutputs = pr.before;
    } else if (pr.path.startsWith('headerParameters.parameters.')) {
      const hName = pr.path.slice('headerParameters.parameters.'.length);
      const entry = nd.parameters.headerParameters.parameters.find(p => p && p.name === hName);
      assert(entry && entry.value === pr.after);
      entry.value = pr.before;
    } else {
      throw new Error('Unknown param revert path ' + pr.path);
    }
  }
  return w;
}

function applyPatch(baseWf, patchDoc) {
  const w = JSON.parse(JSON.stringify(baseWf));
  const libOps = (patchDoc.ops || []).filter(o => o.target === 'lib');
  if (libOps.length) {
    const slNode = w.nodes.find(n => n.name === 'Shared Library');
    const parts = libcore.splitLib(slNode.parameters.jsCode);
    for (const op of libOps) {
      const idx = parts.lines[op.lib_index].indexOf(op.find);
      assert(idx >= 0, 'lib op missing: ' + op.id);
      parts.lines[op.lib_index] = parts.lines[op.lib_index].slice(0, idx) + op.replace + parts.lines[op.lib_index].slice(idx + op.find.length);
    }
    for (const k of Object.keys(parts.map)) {
      parts.map[k].n = libcore.rebuild(parts.lines, parts.map[k]).length;
    }
    parts.header = parts.header.replace(/library sha [0-9a-f]{16}, \d+ lines/, 'library sha ' + libcore.libSha16(parts.lines) + ', ' + parts.lines.length + ' lines');
    parts.tail = libcore.buildIdx(parts.lines, parts.map).tail;
    slNode.parameters.jsCode = libcore.joinLib(parts);
  }
  for (const op of (patchDoc.ops || [])) {
    if (op.target === 'node') {
      const nd = w.nodes.find(n => n.name === op.node);
      assert(nd, 'Missing op node ' + op.node);
      const idx = nd.parameters.jsCode.indexOf(op.target_text);
      assert(idx >= 0, 'Node target missing: ' + op.id);
      assert.strictEqual(nd.parameters.jsCode.indexOf(op.target_text, idx + 1), -1);
      nd.parameters.jsCode = nd.parameters.jsCode.slice(0, idx) + op.replacement + nd.parameters.jsCode.slice(idx + op.target_text.length);
    } else if (op.target === 'switch_numberOutputs') {
      const nd = w.nodes.find(n => n.name === op.node);
      assert.strictEqual(nd.parameters.numberOutputs, op.before);
      nd.parameters.numberOutputs = op.after;
    } else if (op.target === 'header_param') {
      const nd = w.nodes.find(n => n.name === op.node);
      const entry = nd.parameters.headerParameters.parameters.find(p => p && p.name === op.header_name);
      assert(entry && entry.value === op.before);
      entry.value = op.after;
    } else if (op.target === 'add_http_node_and_conn') {
      w.nodes.push(JSON.parse(JSON.stringify(op.node_def)));
      w.connections[op.route_node].main.push([{ node: op.node, type: 'main', index: 0 }]);
      w.connections[op.node] = { main: [[{ node: op.merge_node, type: 'main', index: 0 }]] };
    }
  }
  return w;
}

function evalN8nExpr(expr, scope) {
  if (typeof expr !== 'string') return expr;
  const s = expr.trim();
  if (!s.startsWith('={{') || !s.endsWith('}}')) return expr;
  const code = s.slice(3, -2).trim();
  const fn = new Function('$json', '$', '$runIndex', '$execution', '$input', 'return (' + code + ');');
  return fn(
    scope.$json || {},
    scope.$ || (() => ({ isExecuted: false, first: () => ({ json: {} }), all: () => [] })),
    scope.$runIndex || 0,
    scope.$execution || { id: 'exec-r28' },
    scope.$input || { first: () => ({ json: scope.$json || {} }), all: () => [{ json: scope.$json || {} }] }
  );
}

function runCodeNode(wf, nodeName, items, nodeMap) {
  const nd = wf.nodes.find(n => n.name === nodeName);
  assert(nd, 'Missing code node: ' + nodeName);
  const $ = name => {
    const val = nodeMap && nodeMap[name];
    if (typeof val === 'function') return val();
    if (val && typeof val === 'object') return val;
    if (name === 'Shared Library') {
      const sl = wf.nodes.find(x => x.name === 'Shared Library');
      return { params: { jsCode: sl ? sl.parameters.jsCode : '' } };
    }
    return { isExecuted: false, first: () => ({ json: {} }), all: () => [], item: { json: {} } };
  };
  const normItems = (items || []).map(x => (x && x.json !== undefined ? x : { json: x }));
  const $input = {
    all: () => normItems,
    first: () => normItems[0] || { json: {} },
    item: normItems[0] || { json: {} },
  };
  const ctx = vm.createContext({
    $, $input, $json: (normItems[0] && normItems[0].json) || {},
    $runIndex: 0, $execution: { id: 'exec-r28-test' },
    console: { log: () => {}, warn: () => {}, error: () => {} },
    Buffer, URL, URLSearchParams,
  });
  const res = vm.runInContext('(function(){\n' + nd.parameters.jsCode + '\n})', ctx)();
  return JSON.parse(JSON.stringify(res));
}

async function runStubNode(wf, slWf, nodeName, items, nodeMap) {
  const nd = wf.nodes.find(n => n.name === nodeName);
  assert(nd, 'Missing stub node: ' + nodeName);
  const slText = slWf.nodes.find(n => n.name === 'Shared Library').parameters.jsCode;
  const $ = name => {
    const val = nodeMap && nodeMap[name];
    if (typeof val === 'function') return val();
    if (val && typeof val === 'object') return val;
    if (name === 'Shared Library') return { params: { jsCode: slText } };
    return { isExecuted: false, first: () => ({ json: {} }), all: () => [] };
  };
  const normItems = (items || []).map(x => (x && x.json !== undefined ? x : { json: x }));
  const $input = { all: () => normItems, first: () => normItems[0] || { json: {} }, item: normItems[0] || { json: {} } };
  const fn = new AsyncFunction('$', '$input', '$json', '$execution', nd.parameters.jsCode);
  const res = await fn($, $input, (normItems[0] && normItems[0].json) || {}, { id: 'exec-r28' });
  return JSON.parse(JSON.stringify(res));
}

// ---------------------------------------------------------------------------
// Load package artifacts & reconstruct/resolve bases
// ---------------------------------------------------------------------------
const manifest = JSON.parse(fs.readFileSync(path.join(OUT_DIR, 'manifest_rev28_grok_caching.json'), 'utf8'));
const wfMeta = {
  main: { cand: 'wf_main_rev28_candidate.json', patch: 'patch_rev28_main.json', rev: 'revert_main_rev28.json' },
  ppj: { cand: 'wf_ppj_rev28_candidate.json', patch: 'patch_rev28_ppj.json', rev: 'revert_ppj_rev28.json' },
  direct: { cand: 'wf_direct_rev28_candidate.json', patch: 'patch_rev28_direct.json', rev: 'revert_direct_rev28.json' },
  early_alt: { cand: 'wf_early_alt_rev28_candidate.json', patch: 'patch_rev28_early_alt.json', rev: 'revert_early_alt_rev28.json' },
  cure: { cand: 'wf_cure_rev28_candidate.json', patch: 'patch_rev28_cure.json', rev: 'revert_cure_rev28.json' },
};

const cands = {}, patches = {}, revs = {}, bases = {}, baseModes = {};
for (const [k, m] of Object.entries(wfMeta)) {
  cands[k] = JSON.parse(fs.readFileSync(path.join(OUT_DIR, m.cand), 'utf8'));
  patches[k] = JSON.parse(fs.readFileSync(path.join(OUT_DIR, m.patch), 'utf8'));
  revs[k] = JSON.parse(fs.readFileSync(path.join(OUT_DIR, m.rev), 'utf8'));
  const snapPath = path.join(ROOT, manifest.workflows[k].base_path);
  if (!FORCE_REVERT && fs.existsSync(snapPath)) {
    bases[k] = JSON.parse(fs.readFileSync(snapPath, 'utf8'));
    baseModes[k] = 'live_snapshot';
  } else {
    bases[k] = reconstructBase(cands[k], revs[k]);
    baseModes[k] = 'revert_fallback';
  }
}

const results = {};
function recordTest(name, fn) {
  return Promise.resolve().then(fn).then(
    info => {
      results[name] = { status: 'PASS', ...(info || {}) };
      console.log('[PASS] ' + name);
    },
    err => {
      results[name] = { status: 'FAIL', error: err && err.stack ? err.stack : String(err) };
      console.error('[FAIL] ' + name + ': ' + (err && err.stack ? err.stack : err));
      throw err;
    }
  );
}

(async () => {
  // T1: Exact Canon Hashes, Per-Node Parameter Hashes, Connections, & Zero Collateral Edits
  await recordTest('T1: Exact Canon Hashes, Canonical Per-Node Parameter Hashes, Connections, & Zero Collateral Edits (Main + 4 Siblings)', () => {
    for (const k of Object.keys(wfMeta)) {
      const mw = manifest.workflows[k];
      const bc = canonMd5(bases[k]);
      const cc = canonMd5(cands[k]);
      assert.strictEqual(bc.md5, mw.base_canon_md5, k + ' base canon_md5 mismatch');
      assert.strictEqual(bc.bytes, mw.base_canon_bytes, k + ' base canon_bytes mismatch');
      assert.strictEqual(cc.md5, mw.cand_canon_md5, k + ' cand canon_md5 mismatch');
      assert.strictEqual(cc.bytes, mw.cand_canon_bytes, k + ' cand canon_bytes mismatch');

      const touchedSet = new Set(mw.nodes_modified);
      const addedSet = new Set(mw.nodes_added || []);
      for (const cn of cands[k].nodes) {
        const bn = bases[k].nodes.find(x => x.name === cn.name);
        if (touchedSet.has(cn.name)) {
          const nh = mw.node_hashes && mw.node_hashes[cn.name];
          assert(nh, 'Missing manifest.node_hashes for ' + k + ':' + cn.name);
          assert.strictEqual(nh.id, cn.id);
          assert.strictEqual(nh.type, cn.type);
          assert.strictEqual(Boolean(nh.added), !bn);
          assert.strictEqual(nh.after_sha256, sha256hex(pyJsonDumps(cn.parameters)), 'after_sha256 mismatch on ' + cn.name);
          if (bn) {
            assert.strictEqual(nh.before_sha256, sha256hex(pyJsonDumps(bn.parameters)), 'before_sha256 mismatch on ' + cn.name);
            assert.notStrictEqual(nh.before_sha256, nh.after_sha256, 'Unchanged parameters on modified node ' + cn.name);
          } else {
            assert.strictEqual(nh.before_sha256, null);
          }
          if (cn.parameters.jsCode !== undefined && bn) {
            assert.strictEqual(nh.before_js_sha256, sha256hex(bn.parameters.jsCode));
            assert.strictEqual(nh.after_js_sha256, sha256hex(cn.parameters.jsCode));
          }
        } else {
          assert(bn, 'Unexpected untracked added node ' + k + ':' + cn.name);
          assert.strictEqual(pyJsonDumps(cn), pyJsonDumps(bn), 'Collateral edit detected in ' + k + ':' + cn.name);
        }
      }
      assert.strictEqual(cands[k].nodes.length, bases[k].nodes.length + addedSet.size);

      const allowedConnKeys = new Set(k === 'main' ? ['Enforcer Batch Rest Route', 'Close Batch Rest Route', 'Enforcer Batch Rest Direct grok', 'Close Batch Rest Direct grok'] : []);
      const allConnKeys = new Set([...Object.keys(bases[k].connections || {}), ...Object.keys(cands[k].connections || {})]);
      for (const ck of allConnKeys) {
        if (!allowedConnKeys.has(ck)) {
          assert.strictEqual(pyJsonDumps(cands[k].connections[ck] || null), pyJsonDumps(bases[k].connections[ck] || null), 'Collateral connection edit on ' + k + ':' + ck);
        }
      }
      if (k === 'main') {
        assert.deepStrictEqual(cands.main.connections['Enforcer Batch Rest Route'].main[2], [{ node: 'Enforcer Batch Rest Direct grok', type: 'main', index: 0 }]);
        assert.deepStrictEqual(cands.main.connections['Enforcer Batch Rest Direct grok'].main[0], [{ node: 'Enforcer Group Batch Call openrouter', type: 'main', index: 0 }]);
        assert.deepStrictEqual(cands.main.connections['Close Batch Rest Route'].main[2], [{ node: 'Close Batch Rest Direct grok', type: 'main', index: 0 }]);
        assert.deepStrictEqual(cands.main.connections['Close Batch Rest Direct grok'].main[0], [{ node: 'Close Group Batch Call openrouter', type: 'main', index: 0 }]);
      }
    }
    return {
      mainNodes: manifest.workflows.main.nodes_modified.length,
      mainAdded: manifest.workflows.main.nodes_added.length,
      ppjNodes: manifest.workflows.ppj.nodes_modified.length,
      directNodes: manifest.workflows.direct.nodes_modified.length,
      earlyAltNodes: manifest.workflows.early_alt.nodes_modified.length,
      cureNodes: manifest.workflows.cure.nodes_modified.length,
    };
  });

  // T2: Byte-Exact Revert & Forward Patch Round-Trips
  await recordTest('T2: 100% Byte-Exact Revert Round-Trips & Forward Patch Equivalence (All 5 Workflows)', () => {
    for (const k of Object.keys(wfMeta)) {
      const mw = manifest.workflows[k];
      const rev = reconstructBase(cands[k], revs[k]);
      const rc = canonMd5(rev);
      assert.strictEqual(rc.md5, mw.base_canon_md5, k + ' revert canon_md5 mismatch');
      assert.strictEqual(rc.bytes, mw.base_canon_bytes, k + ' revert canon_bytes mismatch');
      assert.strictEqual(pyJsonDumps(rev), pyJsonDumps(bases[k]), k + ' full revert canonical object mismatch');

      const patched = applyPatch(bases[k], patches[k]);
      const pc = canonMd5(patched);
      assert.strictEqual(pc.md5, mw.cand_canon_md5, k + ' patch canon_md5 mismatch');
      assert.strictEqual(pc.bytes, mw.cand_canon_bytes, k + ' patch canon_bytes mismatch');
      assert.strictEqual(pyJsonDumps(patched), pyJsonDumps(cands[k]), k + ' full patch canonical object mismatch');
    }
  });

  // T3: Shared Library V1..V5, Stub Compile/Rebuild, Guardrails, Sibling Helper Parity & Manifest Integrity
  await recordTest('T3: Shared Library V1..V5, Token Stub Rebuild, Guardrails, Sibling Helper Parity & Manifest Integrity', () => {
    const slNode = cands.main.nodes.find(n => n.name === 'Shared Library');
    const parts = libcore.splitLib(slNode.parameters.jsCode);
    assert.strictEqual(libcore.joinLib(parts), slNode.parameters.jsCode, 'SL round-trip mismatch');
    assert.strictEqual(libcore.verifyIdx(parts).ok, true, 'MIDX/LIDX verifyIdx failed');
    const slSha = libcore.libSha16(parts.lines);
    assert.strictEqual(slSha, manifest.shared_library.new_sha16);
    const hm = parts.header.match(/library sha ([0-9a-f]{16}), (\d+) lines/);
    assert(hm && hm[1] === slSha && Number(hm[2]) === parts.lines.length, 'SL header mismatch');

    for (const mk of Object.keys(parts.map)) {
      const rebuilt = libcore.rebuild(parts.lines, parts.map[mk]);
      assert.strictEqual(rebuilt.length, parts.map[mk].n, 'MAP size mismatch for ' + mk);
      assert.strictEqual(libcore.compileStubSource(rebuilt, mk), null, 'MAP compile failed for ' + mk);
    }

    let mainCode = 0, stubs = 0;
    for (const k of Object.keys(wfMeta)) {
      for (const n of cands[k].nodes) {
        if (n.name === 'Shared Library') continue;
        if (n.parameters && typeof n.parameters.jsCode === 'string') {
          if (k === 'main') mainCode++;
          assert.strictEqual(libcore.compileCheck(n.parameters.jsCode), null, 'Compile error in ' + k + ':' + n.name);
          if (k === 'main' && libcore.isStub(n.parameters.jsCode)) {
            stubs++;
            const ks = libcore.stubKeys(n.parameters.jsCode);
            if (!ks.length && /\.p\.map\(/.test(n.parameters.jsCode)) assert.fail('Stub rebuilds without MAP key: ' + n.name);
            assert(ks.every(key => parts.map[key]), 'Bad stub keys on ' + n.name);
          }
        }
      }
    }

    // Sibling helper parity
    const prepNames = {
      ppj: 'Prepare PPJ Request',
      direct: 'Prepare Direct Request',
      early_alt: 'Prepare Early Alt Request',
      cure: 'Prepare Cure Request',
    };
    const helpers = Object.entries(prepNames).map(([k, nm]) => {
      const code = cands[k].nodes.find(n => n.name === nm).parameters.jsCode;
      const idx = code.search(/\nconst (?:PPJ_ORDER|ORDER|EA_ORDER|CURE_MAP)\b/);
      assert(idx > 0);
      return code.slice(0, idx);
    });
    for (let i = 1; i < helpers.length; i++) assert.strictEqual(helpers[i], helpers[0]);
    assert.strictEqual(sha256hex(helpers[0]), manifest.sibling_helper.sha256);

    for (const [fRel, meta] of Object.entries(manifest.files)) {
      const p = path.join(OUT_DIR, fRel);
      assert(fs.existsSync(p), 'Missing manifest file ' + fRel);
      const buf = fs.readFileSync(p);
      assert.strictEqual(buf.length, meta.bytes, 'Byte size mismatch ' + fRel);
      assert.strictEqual(sha256_16(buf), meta.sha256_16, 'sha256_16 mismatch ' + fRel);
    }
    return { slLines: parts.lines.length, mapEntries: Object.keys(parts.map).length, mainCode, stubs };
  });

  // T4: Bug G1 -- Enforcer Batch & Close Batch Direct Grok Rest Routing, Prefix Parity, Reassembly & Token Accounting
  await recordTest('T4: Bug G1 -- Enforcer & Close Batch Direct Grok Rest Routing, Prefix Parity, Index Reassembly & Panel/Salvage Tokens', async () => {
    // 4a. Check HTTP node specs for Enforcer Batch Rest Direct grok & Close Batch Rest Direct grok
    for (const nm of ['Enforcer Batch Rest Direct grok', 'Close Batch Rest Direct grok']) {
      const nd = cands.main.nodes.find(n => n.name === nm);
      assert(nd && nd.type === 'n8n-nodes-base.httpRequest' && nd.typeVersion === 4.3);
      assert.strictEqual(nd.onError, 'continueRegularOutput');
      assert.strictEqual(nd.parameters.url, 'https://api.x.ai/v1/chat/completions');
      assert.deepStrictEqual(nd.credentials, { httpHeaderAuth: { id: '2bQmRJpPY4najNac', name: 'Grok API Key' } });
      assert.strictEqual(nd.parameters.options && nd.parameters.options.batching, undefined);
      assert.strictEqual(nd.parameters.options && nd.parameters.options.timeout, 900000);
      assert.strictEqual(nd.parameters.jsonBody, '={{ $json.req_body }}');
      assert.strictEqual(nd.parameters.sendHeaders, true);
      const hdr = (nd.parameters.headerParameters && nd.parameters.headerParameters.parameters || []).find(p => p.name === 'x-grok-conv-id');
      assert(hdr && hdr.value === '={{ $json.cache_key || ("odv1-" + $execution.id) }}', 'Unexpected x-grok-conv-id expr on ' + nm);
      assert.strictEqual(
        evalN8nExpr(hdr.value, { $json: { cache_key: 'rt1:enforcer' }, $execution: { id: '999' } }),
        'rt1:enforcer'
      );
      assert.strictEqual(
        evalN8nExpr(hdr.value, { $json: {}, $execution: { id: '999' } }),
        'odv1-999'
      );
    }

    // 4b. Enforcer Batch with RS.enforcer.fam === 'grok' and model='x-ai/grok-4.7': [E, J0, J1]
    const makeEnfBody = (sys, usr, m = 'x-ai/grok-4.7') => ({
      model: m,
      messages: [
        { role: 'system', content: sys },
        { role: 'user', content: usr },
      ],
      max_tokens: 16000,
      temperature: 0,
    });
    const enfBatchBuild = [
      { json: { bt: 'E', k: 0, body: makeEnfBody('E-SYS', 'E-Q') } },
      { json: { bt: 'J', k: 0, body: makeEnfBody('J-SYS', 'ROUND-PREFIX\nJ0-Q') } },
      { json: { bt: 'J', k: 1, body: makeEnfBody('J-SYS', 'ROUND-PREFIX\nJ1-Q') } },
    ];
    const rsGrok = { run_token: 'R28G', enforcer: { fam: 'grok', api_model: 'x-ai/grok-4.7' } };

    const enfSplit = runCodeNode(cands.main, 'Enforcer Batch Split', enfBatchBuild, {
      'Resolve Seats': { isExecuted: true, first: () => ({ json: rsGrok }) },
      'Init Seats': { isExecuted: true, first: () => ({ json: { run_token: 'R28G' } }) },
    });
    assert.strictEqual(enfSplit.length, 1);
    assert.strictEqual(enfSplit[0].json.idx, 1);
    assert.strictEqual(enfSplit[0].json.fam, 'grok');
    assert.strictEqual(enfSplit[0].json.cache_key, 'R28G:enforcer');

    // Run J0 primer through Prepare Direct Request and verify exact body + header parity with J1 Rest Prep
    const j0Direct = runCodeNode(cands.direct, 'Prepare Direct Request', [{
      json: {
        fam: enfSplit[0].json.fam,
        model: enfSplit[0].json.model,
        body: enfSplit[0].json.body,
        cache_key: enfSplit[0].json.cache_key,
        conv_id: 'odv1-exec1',
        stage: 'enforcer_primer',
      },
    }]);
    assert.strictEqual(j0Direct[0].json.fam, 'grok');
    assert.strictEqual(j0Direct[0].json.route_idx, 3);
    assert.strictEqual(j0Direct[0].json.conv_id, 'R28G:enforcer');
    assert.strictEqual(j0Direct[0].json.req_body.model, 'grok-4.7');

    const enfRest = runCodeNode(cands.main, 'Enforcer Batch Rest Prep', [{ json: { ok: true } }], {
      'Enforcer Group Batch Build': { isExecuted: true, all: () => enfBatchBuild },
      'Resolve Seats': { isExecuted: true, first: () => ({ json: rsGrok }) },
      'Init Seats': { isExecuted: true, first: () => ({ json: { run_token: 'R28G' } }) },
    });
    assert.strictEqual(enfRest.length, 2);
    // E item at idx 0
    assert.strictEqual(enfRest[0].json.idx, 0);
    assert.strictEqual(enfRest[0].json.route_idx, 2);
    assert.strictEqual(enfRest[0].json.fam, 'grok');
    assert.strictEqual(enfRest[0].json.cache_key, 'R28G:enf_e');
    assert.strictEqual(enfRest[0].json.req_body.model, 'grok-4.7');
    assert.strictEqual(enfRest[0].json.req_body.temperature, 0);
    assert.strictEqual(enfRest[0].json.req_body.max_tokens, 16000);
    // J1 item at idx 2
    assert.strictEqual(enfRest[1].json.idx, 2);
    assert.strictEqual(enfRest[1].json.route_idx, 2);
    assert.strictEqual(enfRest[1].json.fam, 'grok');
    assert.strictEqual(enfRest[1].json.cache_key, 'R28G:enforcer');
    assert.deepStrictEqual(enfRest[1].json.req_body.model, j0Direct[0].json.req_body.model);
    assert.deepStrictEqual(enfRest[1].json.req_body.messages[0], j0Direct[0].json.req_body.messages[0]);
    assert.strictEqual(enfRest[1].json.req_body.max_tokens, j0Direct[0].json.req_body.max_tokens);
    assert.strictEqual(enfRest[1].json.req_body.temperature, j0Direct[0].json.req_body.temperature);
    // Prefix header parity: Primer x-grok-conv-id === Rest J1 x-grok-conv-id !== Rest E x-grok-conv-id
    const directGrokHdr = cands.direct.nodes.find(n => n.name === 'Direct Call grok').parameters.headerParameters.parameters[0].value;
    const restGrokHdr = cands.main.nodes.find(n => n.name === 'Enforcer Batch Rest Direct grok').parameters.headerParameters.parameters[0].value;
    assert.strictEqual(
      evalN8nExpr(directGrokHdr, { $json: j0Direct[0].json }),
      evalN8nExpr(restGrokHdr, { $json: enfRest[1].json })
    );
    assert.notStrictEqual(
      evalN8nExpr(directGrokHdr, { $json: j0Direct[0].json }),
      evalN8nExpr(restGrokHdr, { $json: enfRest[0].json })
    );

    // Merge back via Enforcer Group Batch Call openrouter -> [E, J0, J1]
    const enfMerged = runCodeNode(cands.main, 'Enforcer Group Batch Call openrouter', [{ json: { done: true } }], {
      'Enforcer Batch Primer': { isExecuted: true, all: () => [{ json: { tag: 'J0-direct-grok', choices: [] } }] },
      'Enforcer Batch Split': { isExecuted: true, first: () => enfSplit[0] },
      'Enforcer Batch Rest Prep': { isExecuted: true, all: () => enfRest },
      'Enforcer Batch Rest Direct openai': { isExecuted: false, all: () => [] },
      'Enforcer Batch Rest Call openrouter': { isExecuted: false, all: () => [] },
      'Enforcer Batch Rest Direct grok': {
        isExecuted: true,
        all: () => [{ json: { tag: 'E-rest-grok' } }, { json: { tag: 'J1-rest-grok' } }],
      },
    });
    assert.deepStrictEqual(enfMerged.map(x => x.json.tag), ['E-rest-grok', 'J0-direct-grok', 'J1-rest-grok']);

    // 4c. Close Batch with RS.enforcer.fam === 'grok' on [D1, D2, C1, C2, S]
    const closeBuilds = [
      { json: { side: 'DEFENDER', copy: 1, body: makeEnfBody('CLOSE-SYS', 'D-TRANSCRIPT', 'grok-4.7') } },
      { json: { side: 'DEFENDER', copy: 2 } },
      { json: { side: 'CHALLENGER', copy: 1, body: makeEnfBody('CLOSE-SYS', 'C-TRANSCRIPT', 'grok-4.7') } },
      { json: { side: 'CHALLENGER', copy: 2 } },
    ];
    const acxBuilds = [
      { json: { side: 'ACX', body: { model: 'grok-4.7', messages: [{ role: 'system', content: 'ACX-SYS' }, { role: 'user', content: 'ACX-Q' }], max_completion_tokens: 8000, temperature: 0 } } },
    ];
    const closeGroupBuild = [
      { json: { bt: 'C', k: 0 } },
      { json: { bt: 'C', k: 1 } },
      { json: { bt: 'C', k: 2 } },
      { json: { bt: 'C', k: 3 } },
      { json: { bt: 'S', k: 0 } },
    ];
    const closeSplit = runCodeNode(cands.main, 'Close Batch Split', closeGroupBuild, {
      'Close Enforcer Build': { isExecuted: true, all: () => closeBuilds },
      'Assume Check Build': { isExecuted: true, all: () => acxBuilds },
      'Resolve Seats': { isExecuted: true, first: () => ({ json: rsGrok }) },
      'Init Seats': { isExecuted: true, first: () => ({ json: { run_token: 'R28G' } }) },
    });
    assert.strictEqual(closeSplit.length, 2);
    assert.deepStrictEqual(closeSplit.map(x => [x.json.idx, x.json.fam, x.json.cache_key]), [
      [0, 'grok', 'R28G:close_d'],
      [2, 'grok', 'R28G:close_c'],
    ]);
    const closeRest = runCodeNode(cands.main, 'Close Batch Rest Prep', [{ json: { ok: true } }], {
      'Close Group Batch Build': { isExecuted: true, all: () => closeGroupBuild },
      'Close Batch Split': { isExecuted: true, all: () => closeSplit },
      'Close Enforcer Build': { isExecuted: true, all: () => closeBuilds },
      'Assume Check Build': { isExecuted: true, all: () => acxBuilds },
      'Resolve Seats': { isExecuted: true, first: () => ({ json: rsGrok }) },
      'Init Seats': { isExecuted: true, first: () => ({ json: { run_token: 'R28G' } }) },
    });
    assert.deepStrictEqual(closeRest.map(x => [x.json.idx, x.json.route_idx, x.json.fam, x.json.cache_key]), [
      [1, 2, 'grok', 'R28G:close_d'],
      [3, 2, 'grok', 'R28G:close_c'],
      [4, 2, 'grok', 'R28G:acx'],
    ]);
    assert.strictEqual(closeRest[2].json.req_body.max_tokens, 8000);
    assert.strictEqual(closeRest[2].json.req_body.max_completion_tokens, undefined);

    const closeMerged = runCodeNode(cands.main, 'Close Group Batch Call openrouter', [{ json: { done: true } }], {
      'Close Group Batch Build': { isExecuted: true, all: () => closeGroupBuild },
      'Close Batch Split': { isExecuted: true, all: () => closeSplit },
      'Close Batch Rest Prep': { isExecuted: true, all: () => closeRest },
      'Close Batch Primer': { isExecuted: true, all: () => [{ json: { tag: 'D1' } }, { json: { tag: 'C1' } }] },
      'Close Batch Rest Direct openai': { isExecuted: false, all: () => [] },
      'Close Batch Rest Call openrouter': { isExecuted: false, all: () => [] },
      'Close Batch Rest Direct grok': {
        isExecuted: true,
        all: () => [{ json: { tag: 'D2' } }, { json: { tag: 'C2' } }, { json: { tag: 'S' } }],
      },
    });
    assert.deepStrictEqual(closeMerged.map(x => x.json.tag), ['D1', 'D2', 'C1', 'C2', 'S']);

    // 4d. Zero regressions for OpenAI (route_idx=0) and OpenRouter (including x-ai/grok-4.7 when RS.enforcer.fam==='openrouter' -> route_idx=1)
    const rsOpenAi = { run_token: 'R28O', enforcer: { fam: 'openai', api_model: 'gpt-6.1-sol' } };
    const enfRestOa = runCodeNode(cands.main, 'Enforcer Batch Rest Prep', [{ json: { ok: true } }], {
      'Enforcer Group Batch Build': { isExecuted: true, all: () => enfBatchBuild },
      'Resolve Seats': { isExecuted: true, first: () => ({ json: rsOpenAi }) },
      'Init Seats': { isExecuted: true, first: () => ({ json: { run_token: 'R28O' } }) },
    });
    assert(enfRestOa.every(x => x.json.route_idx === 0 && x.json.req_body.prompt_cache_retention === '24h'));

    const rsOrGrok = { run_token: 'R28OR', enforcer: { fam: 'openrouter', api_model: 'x-ai/grok-4.7' } };
    const enfRestOr = runCodeNode(cands.main, 'Enforcer Batch Rest Prep', [{ json: { ok: true } }], {
      'Enforcer Group Batch Build': { isExecuted: true, all: () => enfBatchBuild },
      'Resolve Seats': { isExecuted: true, first: () => ({ json: rsOrGrok }) },
      'Init Seats': { isExecuted: true, first: () => ({ json: { run_token: 'R28OR' } }) },
    });
    assert(enfRestOr.every(x => x.json.route_idx === 1 && x.json.fam === 'openrouter'));

    // Sparse mock fallback (no RS.enforcer) still identifies grok-* -> 'grok' route_idx=2 & z-ai/* -> 'openrouter' route_idx=1
    const enfSplitFallback = runCodeNode(cands.main, 'Enforcer Batch Split', enfBatchBuild, {
      'Resolve Seats': { isExecuted: true, first: () => ({ json: { run_token: 'R28FB' } }) },
      'Init Seats': { isExecuted: true, first: () => ({ json: { run_token: 'R28FB' } }) },
    });
    assert.strictEqual(enfSplitFallback[0].json.fam, 'grok');

    // 4e. Verify Panel Tokens & Salvage Tokens account Enforcer Batch Rest Direct grok & Close Batch Rest Direct grok calls
    for (const tokNode of ['Panel Tokens', 'Salvage Tokens']) {
      const tokRes = await runStubNode(cands.main, cands.main, tokNode, [{ json: {} }], {
        'Init Seats': { isExecuted: true, first: () => ({ json: { run_token: 'R28G' } }) },
        'Build Save Body': { isExecuted: true, first: () => ({ json: { saveBody: { input_tokens: 100, output_tokens: 10, cache_write_tokens: 0, cache_read_tokens: 0 } } }) },
        'Enforcer Batch Rest Direct grok': {
          isExecuted: true,
          all: () => [{
            json: {
              id: 'grok-enf-rest-1',
              model: 'grok-4.7',
              usage: {
                prompt_tokens: 1000,
                completion_tokens: 50,
                total_tokens: 1080,
                prompt_tokens_details: { cached_tokens: 800 },
                completion_tokens_details: { reasoning_tokens: 30 },
              },
            },
          }],
        },
        'Close Batch Rest Direct grok': {
          isExecuted: true,
          all: () => [{
            json: {
              id: 'grok-close-rest-1',
              model: 'grok-4.7',
              usage: {
                prompt_tokens: 2000,
                completion_tokens: 100,
                total_tokens: 2100,
                cached_tokens: 1500,
              },
            },
          }],
        },
      });
      assert.strictEqual(tokRes[0].json.go, true);
      assert.deepStrictEqual(tokRes[0].json.calls.map(c => c.n), ['Enforcer Batch Rest Direct grok', 'Close Batch Rest Direct grok']);
      assert.strictEqual(tokRes[0].json.p_cache_read, 2300);
      assert.strictEqual(tokRes[0].json.p_input, 700);
      assert.strictEqual(tokRes[0].json.p_output, 180);
    }
  });

  // T5: Bug G2 -- Per-Seat/Role `x-grok-conv-id` on Direct Grok Across All 4 Siblings + PPJ Call grok Header Precedence
  await recordTest('T5: Bug G2 -- Per-Seat/Role x-grok-conv-id Across PPJ, Direct, Early Alt, Cure & PPJ Call grok Precedence', () => {
    const sampleMsgs = (extra) => [
      { role: 'system', content: 'SYS-TEXT' },
      { role: 'assistant', content: 'PRIOR-TURN', ...(extra || {}) },
      { role: 'user', content: 'QUESTION-TEXT' },
    ];

    // 5a. PPJ: Call grok header precedence & Prepare PPJ Request scoped conv_id
    const ppjCallGrok = cands.ppj.nodes.find(n => n.name === 'Call grok');
    const ppjGrokHdrExpr = ppjCallGrok.parameters.headerParameters.parameters.find(p => p.name === 'x-grok-conv-id').value;
    assert.strictEqual(ppjGrokHdrExpr, "={{ $json.conv_id || $('Panel Judge Call').first().json.body.conv_id || '' }}");

    const ppjOut = runCodeNode(cands.ppj, 'Prepare PPJ Request', [
      {
        json: {
          body: {
            ppj_provider: 'xai',
            ppj_slot: 2,
            ppj_nonce: 'nonce-1',
            seat: 'grok',
            api_model: 'x-ai/grok-4.7',
            run_token: 'ODV1-999',
            conv_id: 'odv1-777',
            body: { model: 'x-ai/grok-4.7', max_tokens: 12000, reasoning_effort: 'high', messages: sampleMsgs({ reasoning_details: [{ type: 'reasoning.text', text: 'x' }] }) },
          },
        },
      },
      {
        json: {
          body: {
            ppj_provider: 'openrouter',
            ppj_slot: 1,
            ppj_nonce: 'nonce-1',
            seat: 'opus',
            api_model: 'x-ai/grok-4.7',
            run_token: 'ODV1-999',
            conv_id: 'odv1-777',
            body: { model: 'x-ai/grok-4.7', max_tokens: 12000, messages: sampleMsgs({ reasoning_details: [{ type: 'reasoning.text', text: 'or-keep' }] }) },
          },
        },
      },
    ]);
    // Grok slot gets scoped key & overrides parent Panel Judge Call conv_id in HTTP header expression
    assert.strictEqual(ppjOut[0].json.fam, 'grok');
    assert.strictEqual(ppjOut[0].json.conv_id, 'ODV1-999:judge:grok');
    assert.strictEqual(ppjOut[0].json.req_body.model, 'grok-4.7');
    assert.strictEqual(ppjOut[0].json.req_body.prompt_cache_key, undefined);
    assert.strictEqual(ppjOut[0].json.req_body.reasoning_effort, undefined);
    assert.deepStrictEqual(ppjOut[0].json.req_body.messages[1], { role: 'assistant', content: 'PRIOR-TURN' });
    assert.strictEqual(
      evalN8nExpr(ppjGrokHdrExpr, {
        $json: ppjOut[0].json,
        $: nm => (nm === 'Panel Judge Call' ? { first: () => ({ json: { body: { conv_id: 'odv1-777' } } }) } : null),
      }),
      'ODV1-999:judge:grok'
    );
    // OpenRouter negative control retains global conv_id AND forwards reasoning_details
    assert.strictEqual(ppjOut[1].json.fam, 'openrouter');
    assert.strictEqual(ppjOut[1].json.conv_id, 'odv1-777');
    assert.deepStrictEqual(ppjOut[1].json.req_body.messages[1].reasoning_details, [{ type: 'reasoning.text', text: 'or-keep' }]);

    // 5b. Direct: scoped conv_id per cache_key, raw fallback when absent, non-Grok keeps odv1-*
    const directOut = runCodeNode(cands.direct, 'Prepare Direct Request', [
      { json: { fam: 'x-ai', model: 'x-ai/grok-4.7', cache_key: 'ODV1-999:close_d', conv_id: 'odv1-777', stage: 'close_primer', body: { model: 'x-ai/grok-4.7', messages: sampleMsgs({ reasoning_details: [{ type: 'r' }] }) } } },
      { json: { fam: 'grok', model: 'grok-4.7', cache_key: 'ODV1-999:alt_eak', conv_id: 'odv1-777', stage: 'alt_je', body: { model: 'grok-4.7', messages: sampleMsgs() } } },
      { json: { fam: 'grok', model: 'grok-4.7', conv_id: 'odv1-777', stage: 'fallback', body: { model: 'grok-4.7', messages: sampleMsgs() } } },
      { json: { fam: 'openai', model: 'openai/gpt-6.1-sol', cache_key: 'ODV1-999:judge:neon', conv_id: 'odv1-777', stage: 'send_back', body: { model: 'openai/gpt-6.1-sol', messages: sampleMsgs() } } },
    ]);
    assert.strictEqual(directOut[0].json.conv_id, 'ODV1-999:close_d');
    assert.deepStrictEqual(directOut[0].json.req_body.messages[1], { role: 'assistant', content: 'PRIOR-TURN' });
    assert.strictEqual(directOut[1].json.conv_id, 'ODV1-999:alt_eak');
    assert.strictEqual(directOut[2].json.conv_id, 'odv1-777');
    assert.strictEqual(directOut[3].json.conv_id, 'odv1-777');
    assert.strictEqual(directOut[3].json.req_body.prompt_cache_retention, '24h');

    // 5c. Early Alt: pool_seat sticky x-grok-conv-id matches Cure/Send Back (:judge:<pool_seat>), non-Grok keeps odv1-*
    const eaOut = runCodeNode(cands.early_alt, 'Prepare Early Alt Request', [
      { json: { alt: { fam: 'grok', pool_seat: 'grok', api_model: 'x-ai/grok-4.7', body: { model: 'x-ai/grok-4.7', messages: sampleMsgs({ reasoning_details: [{ type: 'r' }] }) } }, early: { exec: '777', run_token: 'ODV1-999' } } },
      { json: { alt: { fam: 'openrouter', pool_seat: 'or_grok', api_model: 'x-ai/grok-4.7', body: { model: 'x-ai/grok-4.7', messages: sampleMsgs({ reasoning_details: [{ type: 'r' }] }) } }, early: { exec: '777', run_token: 'ODV1-999' } } },
    ]);
    assert.strictEqual(eaOut[0].json.fam, 'grok');
    assert.strictEqual(eaOut[0].json.conv_id, 'ODV1-999:judge:grok');
    assert.deepStrictEqual(eaOut[0].json.req_body.messages[1], { role: 'assistant', content: 'PRIOR-TURN' });
    assert.strictEqual(eaOut[1].json.fam, 'openrouter');
    assert.strictEqual(eaOut[1].json.conv_id, 'odv1-777');
    assert.deepStrictEqual(eaOut[1].json.req_body.messages[1].reasoning_details, [{ type: 'r' }]);

    // 5d. Cure: Panel/Alt uses :judge:<pool_seat>, Single uses :single:<pool_seat>, non-Grok keeps odv1-*
    const cureOut = runCodeNode(cands.cure, 'Prepare Cure Request', [
      { json: { route: 3, parent_exec: '777', item: { run_token: 'ODV1-999', cure: { pool_seat: 'grok', who: 'alternate' } }, body: { model: 'x-ai/grok-4.7', messages: sampleMsgs() } } },
      { json: { route: 3, parent_exec: '777', item: { run_token: 'ODV1-999', cure: { seat: 'grok', who: 'single' } }, body: { model: 'grok-4.7', messages: sampleMsgs() } } },
      { json: { route: 1, parent_exec: '777', item: { run_token: 'ODV1-999', cure: { pool_seat: 'neon', who: 'panel' } }, body: { model: 'openai/gpt-6.1-sol', messages: sampleMsgs() } } },
    ]);
    assert.strictEqual(cureOut[0].json.conv_id, 'ODV1-999:judge:grok');
    assert.strictEqual(cureOut[0].json.conv_id, eaOut[0].json.conv_id, 'Early Alt & Alternate Cure MUST share identical x-grok-conv-id!');
    assert.strictEqual(cureOut[1].json.conv_id, 'ODV1-999:single:grok');
    assert.strictEqual(cureOut[2].json.conv_id, 'odv1-777');
    assert.strictEqual(cureOut[2].json.req_body.prompt_cache_key, 'ODV1-999:judge:neon');
  });

  console.log(JSON.stringify({
    ok: true,
    pass: Object.values(results).filter(r => r.status === 'PASS').length,
    fail: Object.values(results).filter(r => r.status === 'FAIL').length,
    mode: FORCE_REVERT ? 'force_revert_fallback' : 'default',
    baseModes,
    results,
  }, null, 2));
})().catch(e => {
  console.error(JSON.stringify({ ok: false, error: String(e && e.message || e), results }, null, 2));
  process.exit(1);
});
