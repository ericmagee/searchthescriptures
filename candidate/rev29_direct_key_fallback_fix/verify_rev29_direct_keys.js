#!/usr/bin/env node
'use strict';
/**
 * Independent offline verification harness for Revision 29 (REV29-DIRECT-KEY-FALLBACK-FIX, #838).
 * Supports default mode (reading live_snapshots/wf_main_rev28_readback.json when present),
 * --force-revert-fallback, and isolated clean-worktree execution.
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

const libcore = fs.existsSync(path.join(ROOT, 'tools', 'libcore.js'))
  ? require(path.join(ROOT, 'tools', 'libcore.js'))
  : (() => {
      function splitLib(code) {
        const a = code.indexOf('\n/*LIB*/'), b = code.lastIndexOf('\n/*MAP*/'), c = code.lastIndexOf('\n/*END*/');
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
          lidx += b36p6(s) + b36p6(e);
          lOff = e + 1;
        }
        const mapJson = JSON.stringify(map);
        const mRows = [];
        let mOff = 1;
        for (const k of Object.keys(map)) {
          const ktok = JSON.stringify(k), vtok = JSON.stringify(map[k]);
          const ms = mOff + ktok.length + 1, me = ms + vtok.length;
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
      function isStub(code) { return code.includes("$('Shared Library').params.jsCode"); }
      function stubKeys(code) {
        const keys = new Set();
        for (const m of code.matchAll(/\bconst __K=("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'),a=T\.indexOf\('\\n\/\*LIB\*\/'\)\+8/g)) {
          keys.add(m[1][0] === '"' ? JSON.parse(m[1]) : m[1].slice(1, -1).replace(/\\'/g, "'"));
        }
        return [...keys];
      }
      function compileCheck(body) { try { new AsyncFunction(body); return null; } catch (e) { return String(e && e.message || e); } }
      function compileStubSource(S) { try { new vm.Script('(function($,$input){return (async()=>{\n' + S + '\n})();})'); return null; } catch (e) { return String(e && e.message || e); } }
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
    assert(nd);
    assert.strictEqual(sha256hex(nd.parameters.jsCode), rn.after_sha256);
    nd.parameters.jsCode = rn.jsCode;
    assert.strictEqual(sha256hex(nd.parameters.jsCode), rn.before_sha256);
  }
  for (const pr of (revDoc.params || [])) {
    const nd = w.nodes.find(x => x.name === pr.name);
    assert(nd && pr.path === 'numberOutputs' && nd.parameters.numberOutputs === pr.after);
    nd.parameters.numberOutputs = pr.before;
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
    for (const k of Object.keys(parts.map)) parts.map[k].n = libcore.rebuild(parts.lines, parts.map[k]).length;
    parts.header = parts.header.replace(/library sha [0-9a-f]{16}, \d+ lines/, 'library sha ' + libcore.libSha16(parts.lines) + ', ' + parts.lines.length + ' lines');
    parts.tail = libcore.buildIdx(parts.lines, parts.map).tail;
    slNode.parameters.jsCode = libcore.joinLib(parts);
  }
  for (const op of (patchDoc.ops || [])) {
    if (op.target === 'node') {
      const nd = w.nodes.find(n => n.name === op.node);
      const idx = nd.parameters.jsCode.indexOf(op.target_text);
      assert(idx >= 0 && nd.parameters.jsCode.indexOf(op.target_text, idx + 1) < 0);
      nd.parameters.jsCode = nd.parameters.jsCode.slice(0, idx) + op.replacement + nd.parameters.jsCode.slice(idx + op.target_text.length);
    } else if (op.target === 'switch_numberOutputs') {
      const nd = w.nodes.find(n => n.name === op.node);
      assert.strictEqual(nd.parameters.numberOutputs, op.before);
      nd.parameters.numberOutputs = op.after;
    } else if (op.target === 'add_http_node_and_conn') {
      w.nodes.push(JSON.parse(JSON.stringify(op.node_def)));
      w.connections[op.route_node].main.push([{ node: op.node, type: 'main', index: 0 }]);
      w.connections[op.node] = { main: [[{ node: op.merge_node, type: 'main', index: 0 }]] };
    }
  }
  return w;
}

function evalN8nExpr(expr, scope) {
  const s = String(expr || '').trim();
  const code = s.slice(3, -2).trim();
  return (new Function('$json', '$', '$execution', 'return (' + code + ');'))(
    scope.$json || {},
    scope.$ || (() => ({ isExecuted: false, first: () => ({ json: {} }), all: () => [] })),
    scope.$execution || { id: 'exec-r29' }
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
  const $input = { all: () => normItems, first: () => normItems[0] || { json: {} }, item: normItems[0] || { json: {} } };
  const ctx = vm.createContext({
    $, $input, $json: (normItems[0] && normItems[0].json) || {},
    $runIndex: 0, $execution: { id: 'exec-r29-test' },
    console: { log: () => {}, warn: () => {}, error: () => {} },
    Buffer, URL, URLSearchParams,
  });
  return JSON.parse(JSON.stringify(vm.runInContext('(function(){\n' + nd.parameters.jsCode + '\n})', ctx)()));
}

async function runStubNode(wf, nodeName, items, nodeMap) {
  const nd = wf.nodes.find(n => n.name === nodeName);
  const slText = wf.nodes.find(n => n.name === 'Shared Library').parameters.jsCode;
  const $ = name => {
    const val = nodeMap && nodeMap[name];
    if (typeof val === 'function') return val();
    if (val && typeof val === 'object') return val;
    if (name === 'Shared Library') return { params: { jsCode: slText } };
    return { isExecuted: false, first: () => ({ json: {} }), all: () => [] };
  };
  const normItems = (items || []).map(x => (x && x.json !== undefined ? x : { json: x }));
  const $input = { all: () => normItems, first: () => normItems[0] || { json: {} }, item: normItems[0] || { json: {} } };
  const res = await (new AsyncFunction('$', '$input', '$json', '$execution', nd.parameters.jsCode))($, $input, (normItems[0] && normItems[0].json) || {}, { id: 'exec-r29' });
  return JSON.parse(JSON.stringify(res));
}

const manifest = JSON.parse(fs.readFileSync(path.join(OUT_DIR, 'manifest_rev29_direct_keys.json'), 'utf8'));
const candMain = JSON.parse(fs.readFileSync(path.join(OUT_DIR, 'wf_main_rev29_candidate.json'), 'utf8'));
const patchMain = JSON.parse(fs.readFileSync(path.join(OUT_DIR, 'patch_rev29_main.json'), 'utf8'));
const revMain = JSON.parse(fs.readFileSync(path.join(OUT_DIR, 'revert_main_rev29.json'), 'utf8'));
const snapPath = path.join(ROOT, manifest.workflows.main.base_path);
let baseMain, baseMode;
if (!FORCE_REVERT && fs.existsSync(snapPath)) {
  baseMain = JSON.parse(fs.readFileSync(snapPath, 'utf8'));
  baseMode = 'live_snapshot';
} else {
  baseMain = reconstructBase(candMain, revMain);
  baseMode = 'revert_fallback';
}

const results = {};
function recordTest(name, fn) {
  return Promise.resolve().then(fn).then(
    info => { results[name] = { status: 'PASS', ...(info || {}) }; console.log('[PASS] ' + name); },
    err => { results[name] = { status: 'FAIL', error: err && err.stack ? err.stack : String(err) }; console.error('[FAIL] ' + name + ': ' + (err && err.stack ? err.stack : err)); throw err; }
  );
}

(async () => {
  await recordTest('T1: Exact Canon Hashes, Canonical Parameter Hashes (NOTE 1), Connections, & Zero Collateral Edits', () => {
    const mw = manifest.workflows.main;
    const bc = canonMd5(baseMain), cc = canonMd5(candMain);
    assert.strictEqual(bc.md5, mw.base_canon_md5);
    assert.strictEqual(bc.bytes, mw.base_canon_bytes);
    assert.strictEqual(cc.md5, mw.cand_canon_md5);
    assert.strictEqual(cc.bytes, mw.cand_canon_bytes);

    const touchedSet = new Set(mw.nodes_modified);
    for (const cn of candMain.nodes) {
      const bn = baseMain.nodes.find(x => x.name === cn.name);
      if (touchedSet.has(cn.name)) {
        const nh = mw.node_hashes[cn.name];
        assert(nh && nh.id === cn.id && nh.type === cn.type && Boolean(nh.added) === !bn);
        assert.strictEqual(nh.after_sha256, sha256hex(pyJsonDumps(cn.parameters)));
        if (bn) {
          assert.strictEqual(nh.before_sha256, sha256hex(pyJsonDumps(bn.parameters)));
          assert.notStrictEqual(nh.before_sha256, nh.after_sha256);
        } else {
          assert.strictEqual(nh.before_sha256, null);
        }
        if (cn.parameters.jsCode !== undefined && bn) {
          assert.strictEqual(nh.before_js_sha256, sha256hex(bn.parameters.jsCode));
          assert.strictEqual(nh.after_js_sha256, sha256hex(cn.parameters.jsCode));
        }
      } else {
        assert(bn && pyJsonDumps(cn) === pyJsonDumps(bn), 'Collateral edit in ' + cn.name);
      }
    }
    assert.strictEqual(candMain.nodes.length, baseMain.nodes.length + mw.nodes_added.length);
    const allowedConn = new Set(['Enforcer Batch Rest Route', 'Close Batch Rest Route', 'Enforcer Batch Rest Direct gemini', 'Close Batch Rest Direct gemini']);
    for (const ck of new Set([...Object.keys(baseMain.connections), ...Object.keys(candMain.connections)])) {
      if (!allowedConn.has(ck)) assert.strictEqual(pyJsonDumps(candMain.connections[ck] || null), pyJsonDumps(baseMain.connections[ck] || null));
    }
    assert.deepStrictEqual(candMain.connections['Enforcer Batch Rest Route'].main[3], [{ node: 'Enforcer Batch Rest Direct gemini', type: 'main', index: 0 }]);
    assert.deepStrictEqual(candMain.connections['Enforcer Batch Rest Direct gemini'].main[0], [{ node: 'Enforcer Group Batch Call openrouter', type: 'main', index: 0 }]);
    assert.deepStrictEqual(candMain.connections['Close Batch Rest Route'].main[3], [{ node: 'Close Batch Rest Direct gemini', type: 'main', index: 0 }]);
    assert.deepStrictEqual(candMain.connections['Close Batch Rest Direct gemini'].main[0], [{ node: 'Close Group Batch Call openrouter', type: 'main', index: 0 }]);
    return { mainNodes: mw.nodes_modified.length, mainAdded: mw.nodes_added.length };
  });

  await recordTest('T2: 100% Byte-Exact Revert & Forward Patch Round-Trip Parity', () => {
    const rev = reconstructBase(candMain, revMain);
    assert.strictEqual(pyJsonDumps(rev), pyJsonDumps(baseMain));
    const patched = applyPatch(baseMain, patchMain);
    assert.strictEqual(pyJsonDumps(patched), pyJsonDumps(candMain));
  });

  await recordTest('T3: Shared Library V1..V5, Stub Compile/Rebuild, QR Shared Header, & Manifest Integrity', () => {
    const parts = libcore.splitLib(candMain.nodes.find(n => n.name === 'Shared Library').parameters.jsCode);
    assert.strictEqual(libcore.verifyIdx(parts).ok, true);
    const sha = libcore.libSha16(parts.lines);
    assert.strictEqual(sha, manifest.shared_library.new_sha16);
    for (const mk of Object.keys(parts.map)) {
      const s = libcore.rebuild(parts.lines, parts.map[mk]);
      assert.strictEqual(s.length, parts.map[mk].n);
      assert.strictEqual(libcore.compileStubSource(s, mk), null);
    }
    let codeCount = 0, stubs = 0;
    for (const n of candMain.nodes) {
      if (n.name === 'Shared Library') continue;
      if (n.parameters && typeof n.parameters.jsCode === 'string') {
        codeCount++;
        assert.strictEqual(libcore.compileCheck(n.parameters.jsCode), null);
        if (libcore.isStub(n.parameters.jsCode)) {
          stubs++;
          const ks = libcore.stubKeys(n.parameters.jsCode);
          if (!ks.length && /\.p\.map\(/.test(n.parameters.jsCode)) assert.fail('Missing stub key: ' + n.name);
          assert(ks.every(k => parts.map[k]));
        }
      }
    }
    const qHeaders = ['QR Merge', 'QR Follow Build', 'QR Follow Final'].map(nm =>
      candMain.nodes.find(n => n.name === nm).parameters.jsCode.split('\n').slice(0, 66).join('\n')
    );
    assert.strictEqual(qHeaders[0], qHeaders[1]);
    assert.strictEqual(qHeaders[0], qHeaders[2]);
    assert.strictEqual(sha256hex(qHeaders[0]), manifest.qr_shared_header.sha256);

    for (const [fRel, meta] of Object.entries(manifest.files)) {
      const buf = fs.readFileSync(path.join(OUT_DIR, fRel));
      assert.strictEqual(buf.length, meta.bytes);
      assert.strictEqual(sha256_16(buf), meta.sha256_16);
    }
    return { slLines: parts.lines.length, codeCount, stubs };
  });

  await recordTest('T4: Gap R1 -- Enforcer & Close Batch Direct Gemini Rest Routing, Body Parity, Normalization & Token Accounting', async () => {
    for (const nm of ['Enforcer Batch Rest Direct gemini', 'Close Batch Rest Direct gemini']) {
      const nd = candMain.nodes.find(n => n.name === nm);
      assert(nd && nd.type === 'n8n-nodes-base.httpRequest' && nd.typeVersion === 4.3);
      assert.strictEqual(nd.onError, 'continueRegularOutput');
      assert.deepStrictEqual(nd.credentials, { httpHeaderAuth: { id: '81PQ7Yd7S5c2ezLr', name: 'Gemini API Key' } });
      assert.strictEqual(nd.parameters.options && nd.parameters.options.batching, undefined);
      assert.strictEqual(nd.parameters.options && nd.parameters.options.timeout, 900000);
      assert.strictEqual(
        evalN8nExpr(nd.parameters.url, { $json: { direct_model: 'gemini-4-neon' } }),
        'https://generativelanguage.googleapis.com/v1beta/models/gemini-4-neon:generateContent'
      );
      assert.strictEqual(
        evalN8nExpr(nd.parameters.url, { $json: { direct_model: 'models/gemini-3.8-flash' } }),
        'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent'
      );
    }

    const enfBuild = [
      { json: { bt: 'E', k: 0, body: { model: 'google/gemini-3.8-flash', max_tokens: 16000, temperature: 0, messages: [{ role: 'system', content: 'E-SYS' }, { role: 'user', content: 'E-Q' }] } } },
      { json: { bt: 'J', k: 0, body: { model: 'google/gemini-3.8-flash', max_tokens: 16000, temperature: 0, messages: [{ role: 'system', content: 'J-SYS' }, { role: 'user', content: 'J0-Q' }] } } },
      { json: { bt: 'J', k: 1, body: { model: 'google/gemini-3.8-flash', max_tokens: 16000, temperature: 0, messages: [{ role: 'system', content: 'J-SYS' }, { role: 'user', content: 'J1-Q' }] } } },
    ];
    const rsGem = { run_token: 'R29G', enforcer: { fam: 'gemini', api_model: 'google/gemini-3.8-flash' } };

    const enfSplit = runCodeNode(candMain, 'Enforcer Batch Split', enfBuild, {
      'Resolve Seats': { isExecuted: true, first: () => ({ json: rsGem }) },
      'Init Seats': { isExecuted: true, first: () => ({ json: { run_token: 'R29G' } }) },
    });
    assert.strictEqual(enfSplit[0].json.idx, 1);
    assert.strictEqual(enfSplit[0].json.fam, 'gemini');

    const enfRest = runCodeNode(candMain, 'Enforcer Batch Rest Prep', [{ json: { ok: true } }], {
      'Enforcer Group Batch Build': { isExecuted: true, all: () => enfBuild },
      'Resolve Seats': { isExecuted: true, first: () => ({ json: rsGem }) },
      'Init Seats': { isExecuted: true, first: () => ({ json: { run_token: 'R29G' } }) },
    });
    assert.strictEqual(enfRest.length, 2);
    for (const r of enfRest) {
      assert.strictEqual(r.json.route_idx, 3);
      assert.strictEqual(r.json.fam, 'gemini');
      assert.strictEqual(r.json.direct_model, 'gemini-3.8-flash');
      assert.strictEqual(r.json.req_body.messages, undefined);
      assert.deepStrictEqual(r.json.req_body.systemInstruction, { parts: [{ text: r.json.bt === 'E' ? 'E-SYS' : 'J-SYS' }] });
      assert.deepStrictEqual(r.json.req_body.contents, [{ role: 'user', parts: [{ text: r.json.bt === 'E' ? 'E-Q' : 'J1-Q' }] }]);
      assert.deepStrictEqual(r.json.req_body.generationConfig, { temperature: 0, maxOutputTokens: 16000 });
    }

    // Response normalization (skipping thought parts, preserving usageMetadata & cachedContentTokenCount) & index reassembly
    const enfMerged = runCodeNode(candMain, 'Enforcer Group Batch Call openrouter', [{ json: { done: true } }], {
      'Enforcer Batch Primer': { isExecuted: true, all: () => [{ json: { choices: [{ index: 0, message: { role: 'assistant', content: 'J0-OK' }, finish_reason: 'stop' }] } }] },
      'Enforcer Batch Split': { isExecuted: true, first: () => enfSplit[0] },
      'Enforcer Batch Rest Prep': { isExecuted: true, all: () => enfRest },
      'Enforcer Batch Rest Direct gemini': {
        isExecuted: true,
        all: () => [
          {
            json: {
              candidates: [{ content: { role: 'model', parts: [{ thought: true, text: 'INTERNAL' }, { text: 'E-OK' }] }, finishReason: 'STOP' }],
              usageMetadata: { promptTokenCount: 5000, candidatesTokenCount: 40, thoughtsTokenCount: 10, cachedContentTokenCount: 4200 },
              modelVersion: 'gemini-3.8-flash',
            },
          },
          {
            json: {
              candidates: [{ content: { role: 'model', parts: [{ text: 'J1-OK' }] }, finishReason: 'MAX_TOKENS' }],
              usageMetadata: { promptTokenCount: 6000, candidatesTokenCount: 100, cachedContentTokenCount: 5000 },
            },
          },
        ],
      },
    });
    assert.strictEqual(enfMerged.length, 3);
    assert.strictEqual(enfMerged[0].json.choices[0].message.content, 'E-OK');
    assert.strictEqual(enfMerged[0].json.model, 'gemini-3.8-flash');
    assert.strictEqual(enfMerged[0].json.usageMetadata.cachedContentTokenCount, 4200);
    assert.strictEqual(enfMerged[1].json.choices[0].message.content, 'J0-OK');
    assert.strictEqual(enfMerged[2].json.choices[0].message.content, 'J1-OK');
    assert.strictEqual(enfMerged[2].json.choices[0].finish_reason, 'length');
    assert.strictEqual(enfMerged[2].json.model, 'gemini-3.8-flash');

    // Close Batch with Gemini [D1, D2, C1, C2, S]
    const closeBuilds = [
      { json: { side: 'DEFENDER', copy: 1, body: { model: 'models/gemini-4-neon', max_tokens: 16000, temperature: 0, messages: [{ role: 'system', content: 'CL-SYS' }, { role: 'user', content: 'D1' }] } } },
      { json: { side: 'DEFENDER', copy: 2 } },
      { json: { side: 'CHALLENGER', copy: 1, body: { model: 'models/gemini-4-neon', max_tokens: 16000, temperature: 0, messages: [{ role: 'system', content: 'CL-SYS' }, { role: 'user', content: 'C1' }] } } },
      { json: { side: 'CHALLENGER', copy: 2 } },
    ];
    const acxBuilds = [
      { json: { side: 'ACX', body: { model: 'models/gemini-4-neon', max_tokens: 8000, temperature: 0, messages: [{ role: 'system', content: 'ACX-SYS' }, { role: 'user', content: 'ACX' }] } } },
    ];
    const closeGroupBuild = [{ json: { bt: 'C', k: 0 } }, { json: { bt: 'C', k: 1 } }, { json: { bt: 'C', k: 2 } }, { json: { bt: 'C', k: 3 } }, { json: { bt: 'S', k: 0 } }];
    const closeSplit = runCodeNode(candMain, 'Close Batch Split', closeGroupBuild, {
      'Close Enforcer Build': { isExecuted: true, all: () => closeBuilds },
      'Assume Check Build': { isExecuted: true, all: () => acxBuilds },
      'Resolve Seats': { isExecuted: true, first: () => ({ json: rsGem }) },
      'Init Seats': { isExecuted: true, first: () => ({ json: { run_token: 'R29G' } }) },
    });
    assert.deepStrictEqual(closeSplit.map(x => [x.json.idx, x.json.fam, x.json.cache_key]), [[0, 'gemini', 'R29G:close_d'], [2, 'gemini', 'R29G:close_c']]);

    const closeRest = runCodeNode(candMain, 'Close Batch Rest Prep', [{ json: { ok: true } }], {
      'Close Group Batch Build': { isExecuted: true, all: () => closeGroupBuild },
      'Close Batch Split': { isExecuted: true, all: () => closeSplit },
      'Close Enforcer Build': { isExecuted: true, all: () => closeBuilds },
      'Assume Check Build': { isExecuted: true, all: () => acxBuilds },
      'Resolve Seats': { isExecuted: true, first: () => ({ json: rsGem }) },
      'Init Seats': { isExecuted: true, first: () => ({ json: { run_token: 'R29G' } }) },
    });
    assert.deepStrictEqual(closeRest.map(x => [x.json.idx, x.json.route_idx, x.json.direct_model]), [
      [1, 3, 'gemini-4-neon'],
      [3, 3, 'gemini-4-neon'],
      [4, 3, 'gemini-4-neon'],
    ]);

    const closeMerged = runCodeNode(candMain, 'Close Group Batch Call openrouter', [{ json: { ok: true } }], {
      'Close Group Batch Build': { isExecuted: true, all: () => closeGroupBuild },
      'Close Batch Split': { isExecuted: true, all: () => closeSplit },
      'Close Batch Rest Prep': { isExecuted: true, all: () => closeRest },
      'Close Batch Primer': { isExecuted: true, all: () => [{ json: { choices: [{ index: 0, message: { content: 'D1' } }] } }, { json: { choices: [{ index: 0, message: { content: 'C1' } }] } }] },
      'Close Batch Rest Direct gemini': {
        isExecuted: true,
        all: () => [
          { json: { candidates: [{ content: { parts: [{ text: 'D2' }] }, finishReason: 'STOP' }] } },
          { json: { error: { statusCode: 429, message: 'rate limit' } } },
          { json: { candidates: [{ content: { parts: [{ text: 'S' }] }, finishReason: 'STOP' }] } },
        ],
      },
    });
    assert.strictEqual(closeMerged[0].json.choices[0].message.content, 'D1');
    assert.strictEqual(closeMerged[1].json.choices[0].message.content, 'D2');
    assert.strictEqual(closeMerged[2].json.choices[0].message.content, 'C1');
    assert.strictEqual(closeMerged[3].json.error.statusCode, 429);
    assert.strictEqual(closeMerged[4].json.choices[0].message.content, 'S');

    // Non-Gemini regressions preserved: OpenAI=0, OpenRouter=1, Grok=2; fallback without RS.enforcer detects gemini-* -> 3
    for (const [fam, expIdx] of [['openai', 0], ['openrouter', 1], ['grok', 2]]) {
      const rr = runCodeNode(candMain, 'Enforcer Batch Rest Prep', [{ json: { ok: true } }], {
        'Enforcer Group Batch Build': { isExecuted: true, all: () => enfBuild },
        'Resolve Seats': { isExecuted: true, first: () => ({ json: { run_token: 'R29X', enforcer: { fam } } }) },
        'Init Seats': { isExecuted: true, first: () => ({ json: { run_token: 'R29X' } }) },
      });
      assert(rr.every(x => x.json.route_idx === expIdx));
    }
    const enfFb = runCodeNode(candMain, 'Enforcer Batch Split', enfBuild, {
      'Resolve Seats': { isExecuted: true, first: () => ({ json: { run_token: 'R29FB' } }) },
      'Init Seats': { isExecuted: true, first: () => ({ json: { run_token: 'R29FB' } }) },
    });
    assert.strictEqual(enfFb[0].json.fam, 'gemini');

    // Panel Tokens & Salvage Tokens account Direct gemini nodes via usageMetadata (including cachedContentTokenCount)
    for (const tn of ['Panel Tokens', 'Salvage Tokens']) {
      const tr = await runStubNode(candMain, tn, [{ json: {} }], {
        'Init Seats': { isExecuted: true, first: () => ({ json: { run_token: 'R29G' } }) },
        'Build Save Body': { isExecuted: true, first: () => ({ json: { saveBody: { input_tokens: 1, output_tokens: 1, cache_write_tokens: 0, cache_read_tokens: 0 } } }) },
        'Enforcer Batch Rest Direct gemini': {
          isExecuted: true,
          all: () => [{ json: { responseId: 'g1', usageMetadata: { promptTokenCount: 5000, candidatesTokenCount: 40, thoughtsTokenCount: 10, cachedContentTokenCount: 4200 } } }],
        },
        'Close Batch Rest Direct gemini': {
          isExecuted: true,
          all: () => [{ json: { responseId: 'g2', usageMetadata: { promptTokenCount: 6000, candidatesTokenCount: 100, cachedContentTokenCount: 5000 } } }],
        },
      });
      assert.deepStrictEqual(tr[0].json.calls.map(c => [c.n, c.f, c.i, c.o, c.cr]), [
        ['Enforcer Batch Rest Direct gemini', 'gemini', 800, 50, 4200],
        ['Close Batch Rest Direct gemini', 'gemini', 1000, 100, 5000],
      ]);
    }
  });

  await recordTest('T5: Gap R2 -- QR Final, QR Merge, QR Follow Build & QR Follow Final Regrade Direct Routing Parity (8 Direct + OpenRouter Fallback)', () => {
    const fObj = {
      cr1: '[L1] Genesis 1:1 In the beginning God created the heaven and the earth.',
      cr2: '[L1] John 1:1 In the beginning was the Word.',
      cr3: '',
      cr4: '',
      gr1: '[L1] Exodus 3:14 I AM THAT I AM.',
      gr2: '',
      dr3: '',
      dr4: '',
    };
    const cases = [
      ['anthropic/claude-opus-4.5', 'anthropic', 'claude-opus-4-5'],
      ['claude-sonnet-4.5', 'anthropic', 'claude-sonnet-4-5'],
      ['openai/gpt-6.2-sol', 'openai', 'openai/gpt-6.2-sol'],
      ['gpt-5.2-chat', 'openai', 'gpt-5.2-chat'],
      ['google/gemini-3.8-flash', 'gemini', 'google/gemini-3.8-flash'],
      ['models/gemini-4-neon', 'gemini', 'models/gemini-4-neon'],
      ['gemini-4-pro', 'gemini', 'gemini-4-pro'],
      ['x-ai/grok-4.7', 'grok', 'x-ai/grok-4.7'],
      ['grok-4.7', 'grok', 'grok-4.7'],
      ['xiaomi/mimo-v2', 'mimo', 'xiaomi/mimo-v2'],
      ['deepseek/deepseek-chat', 'deepseek', 'deepseek/deepseek-chat'],
      ['deepseek-flash', 'deepseek', 'deepseek-flash'],
      ['qwen/qwen4-max', 'qwen', 'qwen/qwen4-max'],
      ['meta/muse-spark-70b', 'meta', 'meta/muse-spark-70b'],
      // OpenRouter-only negative controls MUST remain 'openrouter'!
      ['z-ai/glm-5', 'openrouter', 'z-ai/glm-5'],
      ['minimax/minimax-m2', 'openrouter', 'minimax/minimax-m2'],
      ['tencent/hy4-pro', 'openrouter', 'tencent/hy4-pro'],
      ['qwen/qwen-3.8-max', 'openrouter', 'qwen/qwen-3.8-max'],
      ['meta/muse-ember-70b', 'openrouter', 'meta/muse-ember-70b'],
    ];
    const qrAnswerDRouteExpr = candMain.nodes.find(n => n.name === 'QR Answer D Route').parameters.output;

    for (let i = 0; i < cases.length; i += 2) {
      const [defM, defExpRoute, defExpModel] = cases[i];
      const [chM, chExpRoute, chExpModel] = cases[i + 1] || cases[i];
      const qrCheckOut = [{
        json: {
          seat: 'panel_1',
          qs: {
            defender: { round: 'CR1', form: 'MEANING', term: 'beginning', quote: 'In the beginning God created the heaven and the earth.' },
            challenger: { round: 'DR1', form: 'MEANING', term: 'I AM', quote: 'I AM THAT I AM.' },
          },
          faults: { defender: [], challenger: [] },
          retry: false,
        },
      }];
      const nodeMap = {
        'QR Check': { isExecuted: true, all: () => qrCheckOut },
        'Regrade Load': { isExecuted: true, first: () => ({ json: { f: fObj } }) },
        'Regrade Row': { isExecuted: true, first: () => ({ json: { defender_model: defM, challenger_model: chM } }) },
      };

      const qrFinalOut = runCodeNode(candMain, 'QR Final', [{ json: {} }], nodeMap);
      assert.strictEqual(qrFinalOut.length, 2);
      assert.strictEqual(qrFinalOut[0].json.route, defExpRoute, 'QR Final def route mismatch for ' + defM);
      assert.strictEqual(qrFinalOut[0].json.model, defExpModel, 'QR Final def model mismatch for ' + defM);
      assert.strictEqual(qrFinalOut[1].json.route, chExpRoute, 'QR Final ch route mismatch for ' + chM);
      assert.strictEqual(qrFinalOut[1].json.model, chExpModel, 'QR Final ch model mismatch for ' + chM);

      // Verify QR Answer D Route maps anthropic->0, openrouter->1, all other 7 direct families->2
      const expSwitchOut = defExpRoute === 'anthropic' ? 0 : (defExpRoute === 'openrouter' ? 1 : 2);
      assert.strictEqual(evalN8nExpr(qrAnswerDRouteExpr, { $json: qrFinalOut[0].json }), expSwitchOut);

      // Also test QR Follow Final follow-up regrade routing via qrRoutes()
      const qffOut = runCodeNode(candMain, 'QR Follow Final', [{ json: { choices: [{ message: { content: JSON.stringify({ defender: { q: 'Q1', open: 'In the beginning' }, challenger: { q: 'Q2', open: 'I AM THAT I AM.' } }) } }] } }], {
        ...nodeMap,
        'QR Follow Build': { isExecuted: true, all: () => [{ json: { seat: 'panel_2' } }] },
        'QR Final': { isExecuted: true, all: () => qrFinalOut },
        'QR Answer D Done': { isExecuted: true, first: () => ({ json: { answers: [{ k: 0, raw: { choices: [{ message: { content: 'Def ans' } }] } }] } }) },
        'QR Answer C Done': { isExecuted: true, first: () => ({ json: { answers: [{ k: 1, raw: { choices: [{ message: { content: 'Ch ans' } }] } }] } }) },
      });
      assert.strictEqual(qffOut.length, 2);
      assert.strictEqual(qffOut[0].json.route, defExpRoute, 'QR Follow Final def route mismatch for ' + defM);
      assert.strictEqual(qffOut[0].json.model, defExpModel);
      assert.strictEqual(qffOut[1].json.route, chExpRoute, 'QR Follow Final ch route mismatch for ' + chM);
      assert.strictEqual(qffOut[1].json.model, chExpModel);
    }
  });

  console.log(JSON.stringify({
    ok: true,
    pass: Object.values(results).filter(r => r.status === 'PASS').length,
    fail: Object.values(results).filter(r => r.status === 'FAIL').length,
    mode: FORCE_REVERT ? 'force_revert_fallback' : 'default',
    baseMode,
    results,
  }, null, 2));
})().catch(e => {
  console.error(JSON.stringify({ ok: false, error: String(e && e.message || e), results }, null, 2));
  process.exit(1);
});
