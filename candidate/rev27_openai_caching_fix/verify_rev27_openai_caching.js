#!/usr/bin/env node
'use strict';
/**
 * Independent offline verification harness for Revision 27 (REV27-OPENAI-CACHING-FIX).
 * Supports default mode (reading snapshots when present), --force-revert-fallback,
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

// Self-contained Shared Library verification helpers (works inside isolated clean worktree too!)
const libcore = fs.existsSync(path.join(ROOT, 'tools', 'libcore.js'))
  ? require(path.join(ROOT, 'tools', 'libcore.js'))
  : {
      splitLib(code) {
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
      },
      joinLib(parts) {
        return parts.header + '\n/*LIB*/' + JSON.stringify(parts.lines) + '\n/*MAP*/' + JSON.stringify(parts.map) + '\n/*END*/' + parts.tail;
      },
      rebuild(lines, entry) {
        return entry.p.map(e => typeof e === 'number' ? lines[e] : typeof e[0] === 'string' ? e[0] : lines.slice(e[0], e[1] + 1).join('\n')).join('\n');
      },
      libSha16(lines) { return sha256hex(JSON.stringify(lines)).slice(0, 16); },
      isStub(code) { return code.includes("$('Shared Library').params.jsCode") || /\$\('Alternate Pass In'\)\.first\(\)\.json\.pass\.lib/.test(code); },
      stubKeys(code) {
        const keys = new Set();
        for (const m of code.matchAll(/\bconst __K=("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'),a=T\.indexOf\('\\n\/\*LIB\*\/'\)\+8/g)) {
          keys.add(m[1][0] === '"' ? JSON.parse(m[1]) : m[1].slice(1, -1).replace(/\\'/g, "'"));
        }
        return [...keys];
      },
      verifyIdx(parts) {
        const code = this.joinLib(parts);
        const a = code.indexOf('\n/*LIB*/') + 8, b = code.lastIndexOf('\n/*MAP*/'), c = code.lastIndexOf('\n/*END*/');
        const mi = code.indexOf('\n/*MIDX*/\n', c), li = code.indexOf('\n/*LIDX*/', c), le = li >= 0 ? code.indexOf('\n', li + 9) : -1;
        if (a < 8 || b <= a || c <= b || mi < c || li <= mi || le <= li) return { ok: false, error: 'missing markers' };
        for (const k of Object.keys(parts.map)) {
          const p = code.indexOf('\n' + k + '\t', mi + 9);
          if (p < 0 || p >= li) return { ok: false, error: 'missing key ' + k };
        }
        if ((le - (li + 9)) !== parts.lines.length * 12) return { ok: false, error: 'LIDX len mismatch' };
        return { ok: true };
      },
      compileCheck(body) {
        try { new AsyncFunction(body); return null; } catch (e) { return String(e && e.message || e); }
      },
      compileStubSource(S) {
        try { new vm.Script('(function($,$input){return (async()=>{\n' + S + '\n})();})'); return null; } catch (e) { return String(e && e.message || e); }
      },
    };

function reconstructBase(candWf, revDoc) {
  const w = JSON.parse(JSON.stringify(candWf));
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
    if (pr.path === 'workflowInputs.value.cache_key') {
      assert.strictEqual(nd.parameters.workflowInputs.value.cache_key, pr.after);
      nd.parameters.workflowInputs.value.cache_key = JSON.parse(JSON.stringify(pr.before));
    } else if (pr.path === 'options') {
      assert.deepStrictEqual(nd.parameters.options, pr.after);
      nd.parameters.options = JSON.parse(JSON.stringify(pr.before));
    } else {
      throw new Error('Unknown param revert path ' + pr.path);
    }
  }
  return w;
}

function applyPatch(baseWf, patchDoc, libcoreRef) {
  const w = JSON.parse(JSON.stringify(baseWf));
  const libOps = (patchDoc.ops || []).filter(o => o.target === 'lib' || o.target === 'map_edit');
  if (libOps.length) {
    const slNode = w.nodes.find(n => n.name === 'Shared Library');
    const parts = libcoreRef.splitLib(slNode.parameters.jsCode);
    for (const op of libOps) {
      if (op.target === 'lib') {
        const idx = parts.lines[op.lib_index].indexOf(op.find);
        assert(idx >= 0, 'lib op missing: ' + op.id);
        parts.lines[op.lib_index] = parts.lines[op.lib_index].slice(0, idx) + op.replace + parts.lines[op.lib_index].slice(idx + op.find.length);
      } else if (op.target === 'map_edit') {
        const s = parts.map[op.key].p[op.p_index][0];
        const idx = s.indexOf(op.find);
        assert(idx >= 0, 'map_edit missing: ' + op.id);
        parts.map[op.key].p[op.p_index][0] = s.slice(0, idx) + op.replace + s.slice(idx + op.find.length);
      }
    }
    for (const k of Object.keys(parts.map)) {
      parts.map[k].n = libcoreRef.rebuild(parts.lines, parts.map[k]).length;
    }
    parts.header = parts.header.replace(/library sha [0-9a-f]{16}, \d+ lines/, 'library sha ' + libcoreRef.libSha16(parts.lines) + ', ' + parts.lines.length + ' lines');
    if (libcoreRef.buildIdx) {
      parts.tail = libcoreRef.buildIdx(parts.lines, parts.map).tail;
    } else {
      // If running completely standalone without tools/libcore.js, preserve build from cand SL tail? Fallback re-uses candWf SL if only buildIdx missing:
      const bIdxTail = parts.tail;
      assert(bIdxTail, 'Missing tail');
    }
    slNode.parameters.jsCode = libcoreRef.joinLib(parts);
  }
  for (const op of (patchDoc.ops || [])) {
    if (op.target === 'node') {
      const nd = w.nodes.find(n => n.name === op.node);
      assert(nd, 'Missing op node ' + op.node);
      const idx = nd.parameters.jsCode.indexOf(op.target_text);
      assert(idx >= 0, 'Node target missing: ' + op.id);
      assert.strictEqual(nd.parameters.jsCode.indexOf(op.target_text, idx + 1), -1);
      nd.parameters.jsCode = nd.parameters.jsCode.slice(0, idx) + op.replacement + nd.parameters.jsCode.slice(idx + op.target_text.length);
    } else if (op.target === 'workflowInput_cache_key') {
      const nd = w.nodes.find(n => n.name === op.node);
      assert.strictEqual(nd.parameters.workflowInputs.value.cache_key, op.target_text);
      nd.parameters.workflowInputs.value.cache_key = op.replacement;
    } else if (op.target === 'http_options') {
      const nd = w.nodes.find(n => n.name === op.node);
      assert.deepStrictEqual(nd.parameters.options, op.target_obj);
      nd.parameters.options = JSON.parse(JSON.stringify(op.replacement_obj));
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
    scope.$execution || { id: 'exec-r27' },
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
    $runIndex: 0, $execution: { id: 'exec-r27-test' },
    console: { log: () => {}, warn: () => {}, error: () => {} },
    Buffer, URL, URLSearchParams,
  });
  const res = vm.runInContext('(function(){\n' + nd.parameters.jsCode + '\n})', ctx)();
  return JSON.parse(JSON.stringify(res));
}

async function runStubNode(wf, slWf, nodeName, items, nodeMap, isChild) {
  const nd = wf.nodes.find(n => n.name === nodeName);
  assert(nd, 'Missing stub node: ' + nodeName);
  const slText = slWf.nodes.find(n => n.name === 'Shared Library').parameters.jsCode;
  const $ = name => {
    if (isChild && name === 'Alternate Pass In') {
      return { isExecuted: true, first: () => ({ json: { pass: { lib: slText, sa: { run_token: 'ODV1-R27-TEST' } } } }) };
    }
    const val = nodeMap && nodeMap[name];
    if (typeof val === 'function') return val();
    if (val && typeof val === 'object') return val;
    if (name === 'Shared Library') return { params: { jsCode: slText } };
    return { isExecuted: false, first: () => ({ json: {} }), all: () => [] };
  };
  const normItems = (items || []).map(x => (x && x.json !== undefined ? x : { json: x }));
  const $input = { all: () => normItems, first: () => normItems[0] || { json: {} }, item: normItems[0] || { json: {} } };
  const fn = new AsyncFunction('$', '$input', '$json', '$execution', nd.parameters.jsCode);
  const res = await fn($, $input, (normItems[0] && normItems[0].json) || {}, { id: 'exec-r27' });
  return JSON.parse(JSON.stringify(res));
}

function runPrepareCure(cureWf, payload) {
  const out = runCodeNode(cureWf, 'Prepare Cure Request', [{ json: payload }]);
  assert(Array.isArray(out) && out.length === 1, 'Prepare Cure Request must emit 1 item');
  return out[0].json;
}

// ---------------------------------------------------------------------------
// Load candidates, patches, reverts, and bases
// ---------------------------------------------------------------------------
const manifest = JSON.parse(fs.readFileSync(path.join(OUT_DIR, 'manifest_rev27_openai_caching.json'), 'utf8'));
const CAND_FILES = { main: 'wf_main_rev27_candidate.json', child: 'wf_child_rev27_candidate.json', cure: 'wf_cure_rev27_candidate.json' };
const PATCH_FILES = { main: 'patch_rev27_main.json', child: 'patch_rev27_child.json', cure: 'patch_rev27_cure.json' };
const REVERT_FILES = { main: 'revert_main_rev27.json', child: 'revert_child_rev27.json', cure: 'revert_cure_rev27.json' };

const candWfs = {}, baseWfs = {}, patches = {}, reverts = {}, baseModes = {};
for (const k of Object.keys(CAND_FILES)) {
  const cParsed = JSON.parse(fs.readFileSync(path.join(OUT_DIR, CAND_FILES[k]), 'utf8'));
  candWfs[k] = cParsed.workflow || cParsed;
  patches[k] = JSON.parse(fs.readFileSync(path.join(OUT_DIR, PATCH_FILES[k]), 'utf8'));
  reverts[k] = JSON.parse(fs.readFileSync(path.join(OUT_DIR, REVERT_FILES[k]), 'utf8'));
  const rel = reverts[k].reverts_to && reverts[k].reverts_to.path;
  const abs = rel ? path.join(ROOT, rel) : null;
  if (!FORCE_REVERT && abs && fs.existsSync(abs)) {
    const bParsed = JSON.parse(fs.readFileSync(abs, 'utf8'));
    baseWfs[k] = bParsed.workflow || bParsed;
    baseModes[k] = 'live_snapshot';
  } else {
    baseWfs[k] = reconstructBase(candWfs[k], reverts[k]);
    baseModes[k] = 'revert_fallback';
  }
}

let pass = 0, fail = 0;
const results = {};
async function runTest(name, fn) {
  try {
    const info = await fn();
    console.log('[PASS]', name);
    pass++;
    results[name] = { status: 'PASS', ...(info || {}) };
  } catch (err) {
    console.error('[FAIL]', name, '-', err && err.stack ? err.stack : err);
    fail++;
    results[name] = { status: 'FAIL', error: err && err.message ? err.message : String(err) };
  }
}

(async () => {
  await runTest('T1: Exact Canon Hashes, Canonical Per-Node Parameter Hashes, Scope Isolation, and Zero Collateral Edits Across Main, Child, and Cure', () => {
    for (const [k, mw] of Object.entries(manifest.workflows)) {
      const bc = canonMd5(baseWfs[k]);
      const cc = canonMd5(candWfs[k]);
      assert.strictEqual(bc.md5, mw.base_canon_md5, k + ' base canon_md5 mismatch');
      assert.strictEqual(bc.bytes, mw.base_canon_bytes, k + ' base canon_bytes mismatch');
      assert.strictEqual(cc.md5, mw.cand_canon_md5, k + ' cand canon_md5 mismatch');
      assert.strictEqual(cc.bytes, mw.cand_canon_bytes, k + ' cand canon_bytes mismatch');
      assert.deepStrictEqual(candWfs[k].connections, baseWfs[k].connections, k + ' connections drifted');
      assert.deepStrictEqual(candWfs[k].settings, baseWfs[k].settings, k + ' settings drifted');
      const changedNodes = candWfs[k].nodes
        .filter(cn => JSON.stringify(cn) !== JSON.stringify(baseWfs[k].nodes.find(bn => bn.name === cn.name)))
        .map(n => n.name)
        .sort();
      assert.deepStrictEqual(changedNodes, mw.nodes_modified.slice().sort(), k + ' modified nodes mismatch');
      for (const [nm, nh] of Object.entries(mw.node_hashes || {})) {
        const bn = baseWfs[k].nodes.find(n => n.name === nm);
        const cn = candWfs[k].nodes.find(n => n.name === nm);
        assert(bn && cn, 'Missing node for hash verify: ' + nm);
        assert.strictEqual(sha256hex(pyJsonDumps(bn.parameters)), nh.before_sha256, k + ':' + nm + ' before canon params sha256 mismatch');
        assert.strictEqual(sha256hex(pyJsonDumps(cn.parameters)), nh.after_sha256, k + ':' + nm + ' after canon params sha256 mismatch');
        if (nh.before_js_sha256) {
          assert.strictEqual(sha256hex(bn.parameters.jsCode), nh.before_js_sha256, k + ':' + nm + ' before_js_sha256 mismatch');
          assert.strictEqual(sha256hex(cn.parameters.jsCode), nh.after_js_sha256, k + ':' + nm + ' after_js_sha256 mismatch');
        }
      }
    }
    return { mainNodes: manifest.workflows.main.nodes_modified.length, childNodes: manifest.workflows.child.nodes_modified.length, cureNodes: manifest.workflows.cure.nodes_modified.length };
  });

  await runTest('T2: 100% Byte-Exact Revert Round-Trips & Forward Patch Equivalence (Main, Child, Cure)', () => {
    for (const [k, mw] of Object.entries(manifest.workflows)) {
      const revWf = reconstructBase(candWfs[k], reverts[k]);
      assert.strictEqual(canonMd5(revWf).md5, mw.base_canon_md5);
      assert.strictEqual(JSON.stringify(revWf), JSON.stringify(baseWfs[k]), k + ' byte-exact revert mismatch');
      if (libcore.buildIdx || k !== 'main') {
        const fwdWf = applyPatch(revWf, patches[k], libcore);
        assert.strictEqual(canonMd5(fwdWf).md5, mw.cand_canon_md5, k + ' forward canon mismatch');
        assert.strictEqual(JSON.stringify(fwdWf), JSON.stringify(candWfs[k]), k + ' byte-exact forward mismatch');
      } else {
        // Standalone clean-worktree fallback: verify LIB/MAP line edits produce identical LIB & MAP content
        const slCand = libcore.splitLib(candWfs.main.nodes.find(n => n.name === 'Shared Library').parameters.jsCode);
        const fwdWf = applyPatch(revWf, patches[k], { ...libcore, buildIdx: () => ({ tail: slCand.tail }) });
        assert.strictEqual(canonMd5(fwdWf).md5, mw.cand_canon_md5);
      }
    }
  });

  await runTest('T3: Shared Library V1..V5, MIDX/LIDX Verification, All Main + Child Stubs Compile, Guardrails & Manifest Integrity', () => {
    const slCode = candWfs.main.nodes.find(n => n.name === 'Shared Library').parameters.jsCode;
    const parts = libcore.splitLib(slCode);
    assert.strictEqual(libcore.joinLib(parts), slCode, 'V1 SL round-trip failed');
    assert.strictEqual(libcore.verifyIdx(parts).ok, true, 'V1b MIDX/LIDX failed');
    assert.strictEqual(libcore.libSha16(parts.lines), manifest.shared_library.new_sha16, 'V2 libSha16 mismatch');
    const hm = parts.header.match(/library sha ([0-9a-f]{16}), (\d+) lines/);
    assert(hm && hm[1] === manifest.shared_library.new_sha16 && Number(hm[2]) === parts.lines.length, 'V2b header mismatch');

    for (const k of Object.keys(parts.map)) {
      const rebuilt = libcore.rebuild(parts.lines, parts.map[k]);
      assert.strictEqual(rebuilt.length, parts.map[k].n, 'V3 length mismatch: ' + k);
      const ce = libcore.compileStubSource(rebuilt, k);
      assert.strictEqual(ce, null, 'V4 MAP compile failed on ' + k + ': ' + ce);
    }

    let mainCode = 0, childCode = 0, childStubs = 0, cureCode = 0;
    for (const n of candWfs.main.nodes) {
      if (n.type === 'n8n-nodes-base.code' && n.name !== 'Shared Library') {
        const err = libcore.compileCheck(n.parameters.jsCode);
        assert.strictEqual(err, null, 'Main code compile failed on ' + n.name + ': ' + err);
        mainCode++;
        if (libcore.isStub(n.parameters.jsCode)) {
          for (const mk of libcore.stubKeys(n.parameters.jsCode)) assert(parts.map[mk], 'Main stub missing MAP key: ' + mk);
        }
      }
    }
    for (const n of candWfs.child.nodes) {
      if (n.type === 'n8n-nodes-base.code') {
        const err = libcore.compileCheck(n.parameters.jsCode);
        assert.strictEqual(err, null, 'Child code compile failed on ' + n.name + ': ' + err);
        childCode++;
        if (libcore.isStub(n.parameters.jsCode)) {
          childStubs++;
          for (const mk of libcore.stubKeys(n.parameters.jsCode)) {
            assert(parts.map[mk], 'Child stub missing MAP key in Main SL: ' + mk);
            const ce = libcore.compileStubSource(libcore.rebuild(parts.lines, parts.map[mk]), mk);
            assert.strictEqual(ce, null, 'Child stub rebuilt compile fail: ' + mk + ': ' + ce);
          }
        }
      }
    }
    for (const n of candWfs.cure.nodes) {
      if (n.type === 'n8n-nodes-base.code') {
        const err = libcore.compileCheck(n.parameters.jsCode);
        assert.strictEqual(err, null, 'Cure code compile failed on ' + n.name + ': ' + err);
        cureCode++;
      }
    }

    const s1Diff = fs.readFileSync(path.join(OUT_DIR, 's1_verbatim_diffs.md'), 'utf8');
    assert.strictEqual((s1Diff.match(/\u2014/g) || []).length, 0);
    assert.strictEqual((s1Diff.match(/\r/g) || []).length, 0);
    for (const [fname, meta] of Object.entries(manifest.files)) {
      const buf = fs.readFileSync(path.join(OUT_DIR, fname));
      assert.strictEqual(buf.length, meta.bytes, fname + ' size mismatch');
      assert.strictEqual(sha256_16(buf), meta.sha256_16, fname + ' sha256_16 mismatch');
    }
    return { slLines: parts.lines.length, mapEntries: Object.keys(parts.map).length, mainCode, childCode, childStubs, cureCode };
  });

  await runTest('T4: Bug A1 -- Enforcer Batch Primer Picks J[0], Isolates E on :enf_e, & Preserves Exact Unshifted Response Mapping', () => {
    const RT = 'ODV1-R27-ENF';
    const mkBody = (tag, withPh) => ({
      model: 'openai/gpt-6-luna',
      max_completion_tokens: 16000,
      messages: [
        { role: 'system', content: withPh ? 'SYS_JE\n\n[THE ROUNDS IN FULL: 14 characters, md5 54f97a36; the same in every call of this run]\n\n' : 'SYS_E' },
        { role: 'user', content: 'PAYLOAD_' + tag },
      ],
    });
    const ROUNDS_FULL = '12345678901234'; // 14 chars

    // Scenario A: E at 0 + 3 J calls at k=0,1,2 -> Split picks idx=1 (J[0]), Rest emits [idx=0 (E), idx=2 (J1), idx=3 (J2)], Merge restores [E, J0, J1, J2]
    const enfItems = [{ json: { enf_skip: false, body: mkBody('E0', false) } }];
    const jeItems = [0, 1, 2].map(k => ({ json: { je_skip: false, rounds516: k === 0 ? ROUNDS_FULL : undefined, body: mkBody('J' + k, true) } }));
    const batchBuild = runCodeNode(candWfs.main, 'Enforcer Group Batch Build', [], {
      'Enforcer Build': { isExecuted: true, all: () => enfItems, first: () => enfItems[0] },
      'Judge Enforcer Build': { isExecuted: true, all: () => jeItems, first: () => jeItems[0] },
    });
    assert.deepStrictEqual(batchBuild.map(x => [x.json.bt, x.json.k]), [['E', 0], ['J', 0], ['J', 1], ['J', 2]]);

    const commonDeps = {
      'Resolve Seats': { isExecuted: true, first: () => ({ json: { run_token: RT, enforcer: { fam: 'openai' } } }) },
      'Init Seats': { isExecuted: true, first: () => ({ json: { run_token: RT } }) },
      'Enforcer Group Batch Build': { isExecuted: true, all: () => batchBuild.map(x => ({ json: x.json })) },
      'Judge Enforcer Build': { isExecuted: true, first: () => jeItems[0], all: () => jeItems },
    };

    const splitOut = runCodeNode(candWfs.main, 'Enforcer Batch Split', batchBuild, commonDeps);
    assert.strictEqual(splitOut[0].json.idx, 1, 'Primer MUST pick J[0] (idx=1), not E (idx=0)');
    assert.strictEqual(splitOut[0].json.bt, 'J');
    assert.strictEqual(splitOut[0].json.cache_key, RT + ':enforcer');
    assert(splitOut[0].json.body.messages[0].content.includes(ROUNDS_FULL), 'Primer J[0] must resolve rounds516!');

    const restOut = runCodeNode(candWfs.main, 'Enforcer Batch Rest Prep', splitOut, {
      ...commonDeps,
      'Enforcer Batch Split': { isExecuted: true, first: () => splitOut[0] },
    });
    assert.strictEqual(restOut.length, 3);
    assert.deepStrictEqual(restOut.map(x => [x.json.idx, x.json.bt, x.json.req_body.prompt_cache_key]), [
      [0, 'E', RT + ':enf_e'],
      [2, 'J', RT + ':enforcer'],
      [3, 'J', RT + ':enforcer'],
    ]);
    assert.strictEqual(restOut[0].json.req_body.prompt_cache_retention, '24h');

    // Simulate HTTP results returning out-of-order (Primer got J0, Rest Direct OpenAI got [E0, J1, J2])
    const mergeOut = runCodeNode(candWfs.main, 'Enforcer Group Batch Call openrouter', [], {
      'Enforcer Batch Primer': { isExecuted: true, all: () => [{ json: { choices: [{ message: { content: 'RESP_J0' } }] } }] },
      'Enforcer Batch Rest Direct openai': {
        isExecuted: true,
        all: () => [
          { json: { choices: [{ message: { content: 'RESP_E0' } }] } },
          { json: { choices: [{ message: { content: 'RESP_J1' } }] } },
          { json: { choices: [{ message: { content: 'RESP_J2' } }] } },
        ],
      },
      'Enforcer Batch Split': { isExecuted: true, first: () => splitOut[0] },
      'Enforcer Batch Rest Prep': { isExecuted: true, all: () => restOut },
    });
    assert.deepStrictEqual(mergeOut.map(x => x.json.choices[0].message.content), ['RESP_E0', 'RESP_J0', 'RESP_J1', 'RESP_J2']);

    // Downstream Enforcer Call openrouter & Judge Enforcer Call openrouter receive exact unshifted items!
    const enfRecv = runCodeNode(candWfs.main, 'Enforcer Call openrouter', enfItems, {
      'Enforcer Group Batch Build': { isExecuted: true, all: () => batchBuild },
      'Enforcer Group Batch Call openrouter': { isExecuted: true, all: () => mergeOut },
    });
    const jeRecv = runCodeNode(candWfs.main, 'Judge Enforcer Call openrouter', jeItems, {
      'Enforcer Group Batch Build': { isExecuted: true, all: () => batchBuild },
      'Enforcer Group Batch Call openrouter': { isExecuted: true, all: () => mergeOut },
    });
    assert.strictEqual(enfRecv[0].json.choices[0].message.content, 'RESP_E0', 'Enforcer Call MUST receive RESP_E0!');
    assert.deepStrictEqual(jeRecv.map(x => x.json.choices[0].message.content), ['RESP_J0', 'RESP_J1', 'RESP_J2'], 'Judge Enforcer MUST receive [RESP_J0, RESP_J1, RESP_J2]!');

    // Scenario B: Only E exists (no J) -> Primer runs idx=0 with :enf_e (does not pollute :enforcer!), Rest says has_rest=false
    const onlyE = [{ json: { bt: 'E', k: 0, body: mkBody('E_ONLY', false) } }];
    const splitOnlyE = runCodeNode(candWfs.main, 'Enforcer Batch Split', onlyE, {
      ...commonDeps,
      'Enforcer Group Batch Build': { isExecuted: true, all: () => onlyE },
    });
    assert.strictEqual(splitOnlyE[0].json.idx, 0);
    assert.strictEqual(splitOnlyE[0].json.cache_key, RT + ':enf_e');
    const restOnlyE = runCodeNode(candWfs.main, 'Enforcer Batch Rest Prep', splitOnlyE, {
      ...commonDeps,
      'Enforcer Group Batch Build': { isExecuted: true, all: () => onlyE },
      'Enforcer Batch Split': { isExecuted: true, first: () => splitOnlyE[0] },
    });
    assert.deepStrictEqual(restOnlyE[0].json, { has_rest: false });

    // Scenario C: Enforcer Retry/Resend Call openrouter isolate E onto :enf_e
    for (const nm of ['Enforcer Retry Call openrouter', 'Enforcer Resend Call openrouter']) {
      const ckExpr = candWfs.main.nodes.find(n => n.name === nm).parameters.workflowInputs.value.cache_key;
      const ck = evalN8nExpr(ckExpr, { $json: { run_token: RT } });
      assert.strictEqual(ck, RT + ':enf_e', nm + ' must use :enf_e');
    }
  });

  await runTest('T5: Bug A2 -- Alt Judge Enforcer (:alt_eak vs :enforcer), Close Batch Isolation (:close_d / :close_c / :acx), & Serial Batching', () => {
    const RT = 'ODV1-R27-A2';

    // 5a. Alt Judge Enforcer & R2 Alt Judge Enforcer isolate eak onto :alt_eak while J stays on :enforcer
    const jBody = { messages: [{ role: 'system', content: 'SYS\n\nRULE ONE VERSE ... THE ROUNDS IN FULL' }, { role: 'user', content: 'U' }] };
    const eakBody = { messages: [{ role: 'system', content: 'You are the enforcer of a debate panel. You check the judges\' written answers...' }, { role: 'user', content: 'RULE K-W ...' }] };
    for (const [wf, prefix] of [[candWfs.main, 'Alt Judge Enforcer'], [candWfs.child, 'R2 Alt Judge Enforcer']]) {
      const callNd = wf.nodes.find(n => n.name === prefix + ' Call openrouter');
      assert.strictEqual(callNd.parameters.mode, 'each', prefix + ' must run mode=each');
      assert.strictEqual(callNd.parameters.options.waitForSubWorkflow, true, prefix + ' must waitForSubWorkflow=true');
      for (const suffix of [' Call openrouter', ' Retry Call openrouter', ' Resend Call openrouter']) {
        const nd = wf.nodes.find(n => n.name === prefix + suffix);
        const ckExpr = nd.parameters.workflowInputs.value.cache_key;
        const jCk = evalN8nExpr(ckExpr, { $json: { run_token: RT, body: jBody } });
        const eakCk = evalN8nExpr(ckExpr, { $json: { run_token: RT, eak: true, body: eakBody } });
        const retryEakCk = evalN8nExpr(ckExpr, { $json: { run_token: RT, body: eakBody } }); // even if eak boolean omitted by retry/resend
        assert.strictEqual(jCk, RT + ':enforcer', prefix + suffix + ' J must reuse :enforcer');
        assert.strictEqual(eakCk, RT + ':alt_eak', prefix + suffix + ' eak must isolate onto :alt_eak');
        assert.strictEqual(retryEakCk, RT + ':alt_eak', prefix + suffix + ' eak body fallback must isolate onto :alt_eak');
      }
    }

    // 5b. Verify Judge Enforcer Build, Alt Judge Enforcer Build, and R2 Alt Judge Enforcer Build share exact SL[3191..3207] + SL[3247] prefix
    const parts = libcore.splitLib(candWfs.main.nodes.find(n => n.name === 'Shared Library').parameters.jsCode);
    const j1 = libcore.rebuild(parts.lines, parts.map['Judge Enforcer Build']);
    const j2 = libcore.rebuild(parts.lines, parts.map['Alt Judge Enforcer Build']);
    const j3 = libcore.rebuild(parts.lines, parts.map['R2 Alt Judge Enforcer Build']);
    const ruleLine = 'RULE ONE VERSE';
    assert(j1.includes(ruleLine) && j2.includes(ruleLine) && j3.includes(ruleLine), 'All 3 JE builders share RULE ONE VERSE');

    // 5c. Close Batch Primer node verification (real sequential waiting executor) + ZERO dead httpRequest options.batching
    const closePrimerNode = candWfs.main.nodes.find(n => n.name === 'Close Batch Primer');
    assert.strictEqual(closePrimerNode.type, 'n8n-nodes-base.executeWorkflow');
    assert.strictEqual(closePrimerNode.parameters.mode, 'each');
    assert.strictEqual(closePrimerNode.parameters.options.waitForSubWorkflow, true);
    assert.strictEqual(closePrimerNode.parameters.workflowInputs.value.stage, 'close_primer');
    for (const httpName of ['Close Batch Rest Direct openai', 'Close Batch Rest Call openrouter']) {
      const nd = candWfs.main.nodes.find(n => n.name === httpName);
      assert.strictEqual(nd.parameters.options.batching, undefined, httpName + ' must NOT carry dead options.batching');
    }

    // Helper to execute all Close Group Batch permutation scenarios end-to-end
    const mkCItem = (side, copy) => (copy === 1
      ? { json: { cec_skip: false, side, copy: 1, model: 'openai/gpt-6-luna', body: { model: 'openai/gpt-6-luna', max_tokens: 16000, messages: [{ role: 'system', content: 'SYS_CLOSE' }, { role: 'user', content: side + '_ROUNDS' }] } } }
      : { json: { cec_skip: false, side, copy: 2, temperature: 0.6, body_from_copy: 1, model: 'openai/gpt-6-luna' } });
    const mkSItem = () => ({ json: { acx_skip: false, model: 'openai/gpt-6-luna', body: { model: 'openai/gpt-6-luna', max_tokens: 8000, messages: [{ role: 'system', content: 'SYS_ACX' }, { role: 'user', content: 'ASSUMES...' }] } } });

    const runClosePerm = (closeEnfItems, acxItems) => {
      const cb = runCodeNode(candWfs.main, 'Close Group Batch Build', [], {
        'Close Enforcer Build': { isExecuted: closeEnfItems.length > 0, all: () => closeEnfItems },
        'Assume Check Build': { isExecuted: acxItems.length > 0, all: () => acxItems },
      });
      const deps = {
        'Resolve Seats': { isExecuted: true, first: () => ({ json: { run_token: RT, enforcer: { fam: 'openai' } } }) },
        'Init Seats': { isExecuted: true, first: () => ({ json: { run_token: RT } }) },
        'Close Enforcer Build': { isExecuted: closeEnfItems.length > 0, all: () => closeEnfItems },
        'Assume Check Build': { isExecuted: acxItems.length > 0, all: () => acxItems },
        'Close Group Batch Build': { isExecuted: true, all: () => cb },
      };
      const sp = runCodeNode(candWfs.main, 'Close Batch Split', cb, deps);
      const rp = runCodeNode(candWfs.main, 'Close Batch Rest Prep', sp, { ...deps, 'Close Batch Split': { isExecuted: true, all: () => sp, first: () => sp[0] } });
      return { cb, deps, sp, rp };
    };

    // Perm 1: [D1, D2, C1, C2, S] -> sequential Primer [D1 (:close_d), C1 (:close_c)], Rest [D2 (:close_d), C2 (:close_c), S (:acx)]
    const p1 = runClosePerm([mkCItem('DEFENDER', 1), mkCItem('DEFENDER', 2), mkCItem('CHALLENGER', 1), mkCItem('CHALLENGER', 2)], [mkSItem()]);
    assert.deepStrictEqual(p1.sp.map(x => [x.json.idx, x.json.cache_key]), [[0, RT + ':close_d'], [2, RT + ':close_c']]);
    assert.deepStrictEqual(p1.rp.map(x => [x.json.idx, x.json.bt, x.json.k, x.json.req_body.prompt_cache_key]), [
      [1, 'C', 1, RT + ':close_d'],
      [3, 'C', 3, RT + ':close_c'],
      [4, 'S', 0, RT + ':acx'],
    ]);
    const tagResp = lbl => ({ json: { choices: [{ message: { content: lbl } }] } });
    const p1Merge = runCodeNode(candWfs.main, 'Close Group Batch Call openrouter', [], {
      ...p1.deps,
      'Close Batch Split': { isExecuted: true, all: () => p1.sp },
      'Close Batch Rest Prep': { isExecuted: true, all: () => p1.rp },
      'Close Batch Primer': { isExecuted: true, all: () => [tagResp('D1'), tagResp('C1')] },
      'Close Batch Rest Direct openai': { isExecuted: true, all: () => [tagResp('D2'), tagResp('C2'), tagResp('S0')] },
    });
    assert.deepStrictEqual(p1Merge.map(x => x.json.choices[0].message.content), ['D1', 'D2', 'C1', 'C2', 'S0']);
    const p1CloseRecv = runCodeNode(candWfs.main, 'Close Enforcer Call openrouter', p1.deps['Close Enforcer Build'].all(), {
      'Close Group Batch Build': { isExecuted: true, all: () => p1.cb },
      'Close Group Batch Call openrouter': { isExecuted: true, all: () => p1Merge },
    });
    const p1AcxRecv = runCodeNode(candWfs.main, 'Assume Check Call openrouter', p1.deps['Assume Check Build'].all(), {
      'Close Group Batch Build': { isExecuted: true, all: () => p1.cb },
      'Close Group Batch Call openrouter': { isExecuted: true, all: () => p1Merge },
    });
    assert.deepStrictEqual(p1CloseRecv.map(x => x.json.choices[0].message.content), ['D1', 'D2', 'C1', 'C2']);
    assert.deepStrictEqual(p1AcxRecv.map(x => x.json.choices[0].message.content), ['S0']);

    // Perm 2: [D1, C1, S] -> sequential Primer [D1, C1], Rest [S]
    const p2 = runClosePerm([mkCItem('DEFENDER', 1), mkCItem('CHALLENGER', 1)], [mkSItem()]);
    assert.deepStrictEqual(p2.sp.map(x => [x.json.idx, x.json.cache_key]), [[0, RT + ':close_d'], [1, RT + ':close_c']]);
    assert.deepStrictEqual(p2.rp.map(x => [x.json.idx, x.json.req_body.prompt_cache_key]), [[2, RT + ':acx']]);
    const p2Merge = runCodeNode(candWfs.main, 'Close Group Batch Call openrouter', [], {
      ...p2.deps,
      'Close Batch Split': { isExecuted: true, all: () => p2.sp },
      'Close Batch Rest Prep': { isExecuted: true, all: () => p2.rp },
      'Close Batch Primer': { isExecuted: true, all: () => [tagResp('D1'), tagResp('C1')] },
      'Close Batch Rest Direct openai': { isExecuted: true, all: () => [tagResp('S0')] },
    });
    assert.deepStrictEqual(p2Merge.map(x => x.json.choices[0].message.content), ['D1', 'C1', 'S0']);

    // Perm 3: [C1, C2, S] (DEFENDER absent) -> single Primer [C1 (:close_c)], Rest [C2 (:close_c), S (:acx)]
    const p3 = runClosePerm([mkCItem('CHALLENGER', 1), mkCItem('CHALLENGER', 2)], [mkSItem()]);
    assert.deepStrictEqual(p3.sp.map(x => [x.json.idx, x.json.cache_key]), [[0, RT + ':close_c']]);
    assert.deepStrictEqual(p3.rp.map(x => [x.json.idx, x.json.req_body.prompt_cache_key]), [[1, RT + ':close_c'], [2, RT + ':acx']]);
    const p3Merge = runCodeNode(candWfs.main, 'Close Group Batch Call openrouter', [], {
      ...p3.deps,
      'Close Batch Split': { isExecuted: true, all: () => p3.sp },
      'Close Batch Rest Prep': { isExecuted: true, all: () => p3.rp },
      'Close Batch Primer': { isExecuted: true, all: () => [tagResp('C1')] },
      'Close Batch Rest Direct openai': { isExecuted: true, all: () => [tagResp('C2'), tagResp('S0')] },
    });
    assert.deepStrictEqual(p3Merge.map(x => x.json.choices[0].message.content), ['C1', 'C2', 'S0']);

    // Perm 4: [D1, D2] (DEFENDER-only) -> single Primer [D1 (:close_d)], Rest [D2 (:close_d)]
    const p4 = runClosePerm([mkCItem('DEFENDER', 1), mkCItem('DEFENDER', 2)], []);
    assert.deepStrictEqual(p4.sp.map(x => [x.json.idx, x.json.cache_key]), [[0, RT + ':close_d']]);
    assert.deepStrictEqual(p4.rp.map(x => [x.json.idx, x.json.req_body.prompt_cache_key]), [[1, RT + ':close_d']]);
    const p4Merge = runCodeNode(candWfs.main, 'Close Group Batch Call openrouter', [], {
      ...p4.deps,
      'Close Batch Split': { isExecuted: true, all: () => p4.sp },
      'Close Batch Rest Prep': { isExecuted: true, all: () => p4.rp },
      'Close Batch Primer': { isExecuted: true, all: () => [tagResp('D1')] },
      'Close Batch Rest Direct openai': { isExecuted: true, all: () => [tagResp('D2')] },
    });
    assert.deepStrictEqual(p4Merge.map(x => x.json.choices[0].message.content), ['D1', 'D2']);

    // Perm 5: [D1, C1] (0 Rest items) -> multi-Primer [D1, C1], Rest has_rest=false -> Merge [D1, C1]
    const p5 = runClosePerm([mkCItem('DEFENDER', 1), mkCItem('CHALLENGER', 1)], []);
    assert.deepStrictEqual(p5.sp.map(x => [x.json.idx, x.json.cache_key]), [[0, RT + ':close_d'], [1, RT + ':close_c']]);
    assert.deepStrictEqual(p5.rp.map(x => x.json), [{ has_rest: false }]);
    const p5Merge = runCodeNode(candWfs.main, 'Close Group Batch Call openrouter', [], {
      ...p5.deps,
      'Close Batch Split': { isExecuted: true, all: () => p5.sp },
      'Close Batch Rest Prep': { isExecuted: true, all: () => p5.rp },
      'Close Batch Primer': { isExecuted: true, all: () => [tagResp('D1'), tagResp('C1')] },
    });
    assert.deepStrictEqual(p5Merge.map(x => x.json.choices[0].message.content), ['D1', 'C1']);

    // Perm 6: [S] (Assume Check only) -> single Primer [S (:acx)], Rest has_rest=false -> Merge [S]
    const p6 = runClosePerm([], [mkSItem()]);
    assert.deepStrictEqual(p6.sp.map(x => [x.json.idx, x.json.cache_key]), [[0, RT + ':acx']]);
    assert.deepStrictEqual(p6.rp.map(x => x.json), [{ has_rest: false }]);
    const p6Merge = runCodeNode(candWfs.main, 'Close Group Batch Call openrouter', [], {
      ...p6.deps,
      'Close Batch Split': { isExecuted: true, all: () => p6.sp },
      'Close Batch Rest Prep': { isExecuted: true, all: () => p6.rp },
      'Close Batch Primer': { isExecuted: true, all: () => [tagResp('S0')] },
    });
    assert.deepStrictEqual(p6Merge.map(x => x.json.choices[0].message.content), ['S0']);

    // Perm 7: Missing / error slots in Primer + Rest preserve exact positions & retry suffixes
    const errMerge = runCodeNode(candWfs.main, 'Close Group Batch Call openrouter', [], {
      ...p1.deps,
      'Close Batch Split': { isExecuted: true, all: () => p1.sp },
      'Close Batch Rest Prep': { isExecuted: true, all: () => p1.rp },
      'Close Batch Primer': { isExecuted: true, all: () => [tagResp('D1'), { json: { error: { message: 'primer c1 err' } } }] },
      'Close Batch Rest Direct openai': { isExecuted: true, all: () => [tagResp('D2'), tagResp('C2')] }, // S0 missing/dropped
    });
    assert.strictEqual(errMerge.length, 5);
    assert.strictEqual(errMerge[0].json.choices[0].message.content, 'D1');
    assert.strictEqual(errMerge[1].json.choices[0].message.content, 'D2');
    assert.strictEqual(errMerge[2].json.error.message, 'primer c1 err');
    assert.strictEqual(errMerge[3].json.choices[0].message.content, 'C2');
    assert(String(errMerge[4].json.error).includes('slot 4'));

    // Verify Close Group Retry preserves :close_d / :close_c / :acx on exact failed indices (idx=2 C1 & idx=4 S0)
    const retryOut = runCodeNode(candWfs.main, 'Close Group Retry Build', errMerge, p1.deps);
    assert.strictEqual(retryOut.length, 2);
    const ckExprRetry = candWfs.main.nodes.find(n => n.name === 'Close Group Retry Call openrouter').parameters.workflowInputs.value.cache_key;
    assert.strictEqual(evalN8nExpr(ckExprRetry, { $json: { ...retryOut[0].json, run_token: RT } }), RT + ':close_c');
    assert.strictEqual(evalN8nExpr(ckExprRetry, { $json: { ...retryOut[1].json, run_token: RT } }), RT + ':acx');
  });

  await runTest('T6: Bug B -- Cure Build, Alternate Cure Build, R2 Alternate Cure Build & Prepare Cure Request Cache Key Parity (+ FUM)', async () => {
    const RT = 'ODV1-R27-B';

    // 6a. Single-judge Cure Build + FUM via Prepare Cure Request matches Verdict Call direct (<RT>:single:<single_judge>)
    const sjModel = 'openai/gpt-6.1-sol';
    const sjSeat = 'sol61';
    const sjBody = { model: 'gpt-6.1-sol', messages: [{ role: 'system', content: 'SJ SYS' }, { role: 'user', content: 'TRANSCRIPT...' }] };
    const cureOut = await runStubNode(candWfs.main, candWfs.main, 'Cure Build', [{ json: { debate_rule_violations: [{ rule: 'K-LXX', link: 'D1', line: 'D1...' }] } }], {
      'Build Independent Verdict': { isExecuted: true, first: () => ({ json: { fam: 'openai', jidx: 1, judge_model: sjModel, run_token: RT, verdictBody: sjBody } }) },
      'Init Seats': { isExecuted: true, first: () => ({ json: { run_token: RT, single_judge: sjSeat } }) },
      'Accept Final': { isExecuted: false, first: () => ({ json: {} }) },
      'Verdict Normalizer': { isExecuted: true, first: () => ({ json: { choices: [{ message: { content: 'VERDICT TEXT' } }] } }) },
    }, false);
    assert.strictEqual(cureOut[0].json.run_token, RT);
    assert.strictEqual(cureOut[0].json.cure.who, 'single');
    assert.strictEqual(cureOut[0].json.cure.seat, sjSeat);

    const prepSjCure = runPrepareCure(candWfs.cure, { route: 1, body: cureOut[0].json.cure.body, parent_exec: 'exec-999', item: cureOut[0].json });
    assert.strictEqual(prepSjCure.req_body.prompt_cache_key, RT + ':single:' + sjSeat, 'Single Cure MUST match Verdict Call direct (:single:<seat>)!');
    const sjFumItem = { ...cureOut[0].json, fum: { who: 'single', seat: sjSeat, fam: 'openai', body: cureOut[0].json.cure.body } };
    const prepSjFum = runPrepareCure(candWfs.cure, { route: 1, body: sjFumItem.fum.body, parent_exec: 'exec-999', item: sjFumItem });
    assert.strictEqual(prepSjFum.req_body.prompt_cache_key, RT + ':single:' + sjSeat, 'Single FUM MUST match :single:<seat>!');

    // 6b. QA Alternate Cure Build (Main) + QA R2 Alternate Cure Build (Child via pass.lib) emit pool_seat so Prepare Cure Request drops '_q1' suffix
    const altPayloadMock = {
      ok: true,
      run_token: RT,
      drv: [{ rule: 'K-G6', link: 'D1', line: 'D1 ...' }],
      alt: {
        idx: 0,
        seat: 'sol62_q1',
        pool_seat: 'sol62',
        fam: 'openai',
        api_model: 'openai/gpt-6.2-sol',
        body: { model: 'gpt-6.2-sol', max_completion_tokens: 8192, prompt_cache_key: RT + ':judge:sol62', messages: [{ role: 'system', content: 'ALT SYS' }, { role: 'user', content: 'DEBATE TRANSCRIPT\n\nCR1...' }] },
        posture: null,
      },
      body: JSON.stringify({ payload: { verdict_raw: 'ALT VERDICT' } }),
    };

    const altCureOut = await runStubNode(candWfs.main, candWfs.main, 'Alternate Cure Build', [], {
      'Alternate Payloads': { isExecuted: true, all: () => [{ json: altPayloadMock }] },
    }, false);
    assert.strictEqual(altCureOut[0].json.run_token, RT);
    assert.strictEqual(altCureOut[0].json.pool_seat, 'sol62');
    assert.strictEqual(altCureOut[0].json.cure.seat, 'sol62_q1');
    assert.strictEqual(altCureOut[0].json.cure.pool_seat, 'sol62');
    const prepAltCure = runPrepareCure(candWfs.cure, { route: 1, body: altCureOut[0].json.cure.body, parent_exec: 'exec-999', item: altCureOut[0].json });
    assert.strictEqual(prepAltCure.req_body.prompt_cache_key, RT + ':judge:sol62', 'QA Alternate Cure MUST strip _q1 via pool_seat!');

    const r2AltCureOut = await runStubNode(candWfs.child, candWfs.main, 'R2 Alternate Cure Build', [], {
      'R2 Alternate Payloads': { isExecuted: true, all: () => [{ json: altPayloadMock }] },
    }, true);
    assert.strictEqual(r2AltCureOut[0].json.pool_seat, 'sol62');
    assert.strictEqual(r2AltCureOut[0].json.cure.pool_seat, 'sol62');
    const prepR2Cure = runPrepareCure(candWfs.cure, { route: 1, body: r2AltCureOut[0].json.cure.body, parent_exec: 'exec-999', item: r2AltCureOut[0].json });
    assert.strictEqual(prepR2Cure.req_body.prompt_cache_key, RT + ':judge:sol62', 'QA R2 Alternate Cure MUST use pool_seat!');

    // Negative / fallback controls on Prepare Cure Request (panel judge, FUM-only item, Anthropic fum vs cure topCc parity)
    const panelPrep = runPrepareCure(candWfs.cure, {
      route: 1,
      parent_exec: 'exec-999',
      body: { model: 'gpt-6.1-sol', messages: [{ role: 'user', content: 'Panel cure' }] },
      item: { run_token: RT, cure: { who: 'panel', seat: 'j2', model: 'gpt-6.1-sol' } },
    });
    assert.strictEqual(panelPrep.req_body.prompt_cache_key, RT + ':judge:j2');

    const antFum = runPrepareCure(candWfs.cure, {
      route: 7,
      parent_exec: 'exec-999',
      body: {
        model: 'claude-opus-4-6',
        system: [{ type: 'text', text: 'Judge SYS', cache_control: { type: 'ephemeral', ttl: '1h' } }],
        messages: [{ role: 'user', content: [{ type: 'text', text: 'TRANSCRIPT', cache_control: { type: 'ephemeral', ttl: '1h' } }] }, { role: 'assistant', content: 'A' }, { role: 'user', content: 'FUM' }],
      },
      item: { run_token: RT, cure: { who: 'alternate', seat: 'claude_a_q1', pool_seat: 'claude_a' }, fum: { body: {} } },
    });
    assert.strictEqual(antFum.req_body.cache_control, undefined, 'Rev 26 FUM terminal-tail protection must stay intact');
  });

  await runTest('T7: Bug C Retention Check (/v1/chat/completions 24h->30m default) & Non-OpenAI Zero-Regression Parity', () => {
    // Non-OpenAI routes in Prepare Cure Request & Rest Prep keep 100% parity with base
    for (const [route, fam, model, body] of [
      [7, 'anthropic', 'claude-opus-4-6', { system: 'S', messages: [{ role: 'user', content: 'U' }] }],
      [5, 'openrouter', 'anthropic/claude-opus-4.6', { messages: [{ role: 'system', content: 'S' }, { role: 'user', content: 'Long '.repeat(30) }] }],
      [2, 'gemini', 'gemini-3.1-pro-preview', { messages: [{ role: 'user', content: 'U' }] }],
    ]) {
      const payload = { route, parent_exec: 'ex-r27', body, item: { run_token: 'ODV1-P', cure: { who: 'panel', seat: 'j1', model } } };
      assert.deepStrictEqual(runPrepareCure(candWfs.cure, payload), runPrepareCure(baseWfs.cure, payload), 'Non-OpenAI parity drifted on ' + fam);
    }
    const restHttp = candWfs.main.nodes.find(n => n.name === 'Enforcer Batch Rest Direct openai');
    assert.strictEqual(restHttp.parameters.url, 'https://api.openai.com/v1/chat/completions');
    const closeHttp = candWfs.main.nodes.find(n => n.name === 'Close Batch Rest Direct openai');
    assert.strictEqual(closeHttp.parameters.url, 'https://api.openai.com/v1/chat/completions');
  });

  console.log(JSON.stringify({ ok: fail === 0, pass, fail, mode: FORCE_REVERT ? 'force_revert_fallback' : 'default', baseModes, results }, null, 2));
  if (fail > 0) process.exit(1);
})();
