'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const vm = require('vm');
const assert = require('assert');

const OUT_DIR = __dirname;
const ROOT = path.resolve(__dirname, '..', '..');
const libcore = require(path.join(ROOT, 'tools', 'libcore.js'));
const FORCE_REVERT = process.argv.includes('--force-revert-fallback');
const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;

function sha256hex(v) {
  return crypto.createHash('sha256').update(String(v), 'utf8').digest('hex');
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

function reconstructBaseFromRevert(candWf, revertDoc) {
  const w = JSON.parse(JSON.stringify(candWf));
  for (const rn of (revertDoc.nodes || [])) {
    const nd = (w.nodes || []).find(x => x.name === rn.name);
    assert(nd, 'Revert missing node ' + rn.name);
    assert.strictEqual(sha256hex(nd.parameters.jsCode), rn.after_sha256, 'Cand sha256 mismatch on ' + rn.name);
    nd.parameters.jsCode = rn.jsCode;
    assert.strictEqual(sha256hex(nd.parameters.jsCode), rn.before_sha256, 'Base sha256 mismatch on ' + rn.name);
  }
  return w;
}

function applyPatchOps(baseWf, patchDoc) {
  const w = JSON.parse(JSON.stringify(baseWf));
  for (const op of (patchDoc.ops || [])) {
    const nd = (w.nodes || []).find(x => x.name === op.node);
    assert(nd, 'Patch missing node ' + op.node);
    const code = nd.parameters.jsCode;
    const idx = code.indexOf(op.target);
    assert(idx >= 0, 'Target not found for ' + op.id + ' in ' + op.node);
    assert.strictEqual(code.indexOf(op.target, idx + 1), -1, 'Target not unique for ' + op.id + ' in ' + op.node);
    nd.parameters.jsCode = code.slice(0, idx) + op.replacement + code.slice(idx + op.target.length);
  }
  return w;
}

function ttlRank(cc) {
  assert(cc && typeof cc === 'object', 'cache_control must be an object');
  assert.strictEqual(cc.type, 'ephemeral', 'cache_control.type must be ephemeral, got ' + cc.type);
  if (cc.ttl === undefined) return 1;
  assert(cc.ttl === '5m' || cc.ttl === '1h', 'Unsupported cache_control.ttl: ' + cc.ttl);
  return cc.ttl === '1h' ? 2 : 1;
}

const FORBIDDEN_04_RE = /\b(reasoning|effort|reasoning_effort|thinking|thinkingConfig|thinkingBudget|thinking_budget|budget_tokens)\b/;

function collectCacheRefs(body) {
  const refs = [];
  if (Array.isArray(body.tools)) {
    body.tools.forEach((b, i) => {
      if (b && typeof b === 'object' && b.cache_control) refs.push({ kind: 'tools', idx: i, rank: ttlRank(b.cache_control), cc: b.cache_control });
    });
  }
  if (Array.isArray(body.system)) {
    body.system.forEach((b, i) => {
      if (b && typeof b === 'object' && b.cache_control) refs.push({ kind: 'system', idx: i, rank: ttlRank(b.cache_control), cc: b.cache_control });
    });
  }
  if (Array.isArray(body.messages)) {
    body.messages.forEach((m, mi) => {
      if (m && Array.isArray(m.content)) {
        m.content.forEach((b, bi) => {
          if (b && typeof b === 'object' && b.cache_control) refs.push({ kind: 'messages', mi, bi, rank: ttlRank(b.cache_control), cc: b.cache_control });
        });
      }
    });
  }
  return refs;
}

function assertValidAnthropicRequest(body, label) {
  assert(body && typeof body === 'object', label + ': body must be an object');
  const rawJson = JSON.stringify(body);
  assert(!FORBIDDEN_04_RE.test(rawJson.replace(/"text":"[^"]*"/g, '"text":""')), label + ': contains forbidden 04.0 key');

  const refs = collectCacheRefs(body);
  const topRank = body.cache_control ? ttlRank(body.cache_control) : 0;
  const totalBreakpoints = refs.length + (body.cache_control ? 1 : 0);

  if (body.cache_control) {
    assert(refs.length <= 3, label + ': top-level cache_control requires <= 3 explicit breakpoints, got ' + refs.length);
  }
  assert(totalBreakpoints <= 4, label + ': Anthropic max 4 total breakpoints exceeded, got ' + totalBreakpoints);

  // Rule 2: Monotonic descending TTL order: tools -> system -> messages -> top-level auto (1h must NEVER follow 5m)
  const seq = refs.slice();
  if (body.cache_control) seq.push({ kind: 'top_level', rank: topRank, cc: body.cache_control });
  for (let i = 1; i < seq.length; i++) {
    assert(seq[i - 1].rank >= seq[i].rank,
      label + ': TTL inversion at ' + seq[i - 1].kind + ' (' + JSON.stringify(seq[i - 1].cc) + ') -> ' + seq[i].kind + ' (' + JSON.stringify(seq[i].cc) + ')');
  }

  // Rule 3: Last-block TTL mismatch against top-level auto-caching
  if (body.cache_control && Array.isArray(body.messages) && body.messages.length) {
    const lastMsg = body.messages[body.messages.length - 1];
    if (lastMsg && Array.isArray(lastMsg.content)) {
      let finalB = null;
      for (let bi = lastMsg.content.length - 1; bi >= 0; bi--) {
        const blk = lastMsg.content[bi];
        if (blk && typeof blk === 'object' && (blk.text === undefined || String(blk.text).length > 0)) {
          finalB = blk;
          break;
        }
      }
      if (finalB && finalB.cache_control) {
        assert.strictEqual(ttlRank(finalB.cache_control), topRank,
          label + ': final block TTL ' + JSON.stringify(finalB.cache_control) + ' mismatches top-level ' + JSON.stringify(body.cache_control));
      }
    }
  }
  return { explicitCount: refs.length, totalBreakpoints, topRank, refs };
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
    scope.$execution || { id: 'exec-rev25-test', customData: { get: () => undefined, set: () => {} } },
    scope.$input || { first: () => ({ json: scope.$json || {} }), all: () => [{ json: scope.$json || {} }] }
  );
}

function runCodeNode(wf, nodeName, items, nodeMap, customDataMap) {
  const nd = wf.nodes.find(n => n.name === nodeName);
  assert(nd, 'Missing code node: ' + nodeName);
  const customData = customDataMap || new Map();
  const $ = name => {
    const val = nodeMap && nodeMap[name];
    if (typeof val === 'function') return val();
    if (val && typeof val === 'object' && ('params' in val || 'first' in val || 'all' in val || 'isExecuted' in val)) return val;
    if (name === 'Shared Library') {
      const sl = wf.nodes.find(x => x.name === 'Shared Library');
      return { params: { jsCode: sl ? sl.parameters.jsCode : '' } };
    }
    return {
      isExecuted: false,
      first: () => ({ json: {} }),
      all: () => [],
      item: { json: {} },
    };
  };
  const normItems = (items || []).map(x => (x && x.json !== undefined ? x : { json: x }));
  const $input = {
    all: () => normItems,
    first: () => normItems[0] || { json: {} },
    item: normItems[0] || { json: {} },
  };
  const $json = (normItems[0] && normItems[0].json) || {};
  const ctx = vm.createContext({
    $,
    $input,
    $json,
    $runIndex: 0,
    $execution: {
      id: 'exec-rev25-test',
      customData: { get: k => customData.get(k), set: (k, v) => customData.set(k, v) },
    },
    console: { log: () => {}, warn: () => {}, error: () => {} },
    Buffer,
    URL,
    URLSearchParams,
  });
  const out = vm.runInContext('(function(){\n' + nd.parameters.jsCode + '\n})', ctx)();
  return JSON.parse(JSON.stringify(out));
}

function runSiblingPrep(wf, prepNodeName, payload) {
  const out = runCodeNode(wf, prepNodeName, [{ json: payload }]);
  assert(Array.isArray(out) && out.length === 1, prepNodeName + ' must return 1 item');
  return out[0].json;
}

const CURE_ROUTE_IDX = {
  deepseek: 0,
  openai: 1,
  gemini: 2,
  grok: 3,
  mimo: 4,
  openrouter: 5,
  anthropic: 7,
  qwen: 8,
  meta: 9,
};

function buildSiblingEnvelope(sibKey, { fam, model, stage, body, conv_id, run_token }) {
  const tok = run_token || 'ODV1-SIB';
  const cid = conv_id || 'odv1-sib';
  const bodyWithModel = { model: model || 'claude-opus-4-6', ...body };
  if (sibKey === 'ppj') {
    return {
      body: {
        ppj_provider: fam || 'anthropic',
        ppj_slot: 1,
        seat: 'j1',
        conv_id: cid,
        run_token: tok,
        body: bodyWithModel,
      },
    };
  }
  if (sibKey === 'direct') {
    return {
      fam: fam || 'anthropic',
      model: model || 'claude-opus-4-6',
      stage: stage || 'panel',
      conv_id: cid,
      cache_key: tok + ':j1',
      body: bodyWithModel,
    };
  }
  if (sibKey === 'early_alt') {
    return {
      alt: {
        fam: fam || 'anthropic',
        api_model: model || 'claude-opus-4-6',
        seat: 'alt1',
        body: bodyWithModel,
      },
      early: {
        run_token: tok,
        exec: 'ex-sib',
        alt_seat: 'alt1',
      },
    };
  }
  if (sibKey === 'cure') {
    const r = CURE_ROUTE_IDX[fam || 'anthropic'];
    assert(r !== undefined, 'Unknown cure route fam: ' + fam);
    return {
      route: r,
      body: bodyWithModel,
      parent_exec: 'ex-sib',
      item: {
        run_token: tok,
        seat: 'j1',
        api_model: model || 'claude-opus-4-6',
        cure: { fam: fam || 'anthropic', model: model || 'claude-opus-4-6' },
      },
    };
  }
  throw new Error('Unknown sibKey: ' + sibKey);
}

const manifest = JSON.parse(fs.readFileSync(path.join(OUT_DIR, 'manifest_rev25_anthropic_caching.json'), 'utf8'));
const CAND_FILES = {
  main: 'wf_main_rev25_candidate.json',
  ppj: 'wf_ppj_rev25_candidate.json',
  direct: 'wf_direct_rev25_candidate.json',
  early_alt: 'wf_early_alt_rev25_candidate.json',
  cure: 'wf_cure_rev25_candidate.json',
};
const PATCH_FILES = {
  main: 'patch_rev25_main.json',
  ppj: 'patch_rev25_ppj.json',
  direct: 'patch_rev25_direct.json',
  early_alt: 'patch_rev25_early_alt.json',
  cure: 'patch_rev25_cure.json',
};
const REVERT_FILES = {
  main: 'revert_main_rev25.json',
  ppj: 'revert_ppj_rev25.json',
  direct: 'revert_direct_rev25.json',
  early_alt: 'revert_early_alt_rev25.json',
  cure: 'revert_cure_rev25.json',
};
const PREP_NAMES = {
  ppj: 'Prepare PPJ Request',
  direct: 'Prepare Direct Request',
  early_alt: 'Prepare Early Alt Request',
  cure: 'Prepare Cure Request',
};

const candWfs = {};
const baseWfs = {};
const patches = {};
const reverts = {};
const baseModes = {};

for (const k of Object.keys(CAND_FILES)) {
  const candRaw = fs.readFileSync(path.join(OUT_DIR, CAND_FILES[k]), 'utf8');
  const parsedCand = JSON.parse(candRaw);
  candWfs[k] = parsedCand.workflow || parsedCand;
  patches[k] = JSON.parse(fs.readFileSync(path.join(OUT_DIR, PATCH_FILES[k]), 'utf8'));
  reverts[k] = JSON.parse(fs.readFileSync(path.join(OUT_DIR, REVERT_FILES[k]), 'utf8'));
  const liveRel = reverts[k].reverts_to && reverts[k].reverts_to.path;
  const liveAbs = liveRel ? path.join(ROOT, liveRel) : null;
  if (!FORCE_REVERT && liveAbs && fs.existsSync(liveAbs)) {
    const lr = JSON.parse(fs.readFileSync(liveAbs, 'utf8'));
    baseWfs[k] = lr.workflow || lr;
    baseModes[k] = 'live_snapshot';
  } else {
    baseWfs[k] = reconstructBaseFromRevert(candWfs[k], reverts[k]);
    baseModes[k] = 'revert_fallback';
  }
}

const candLibCode = candWfs.main.nodes.find(n => n.name === 'Shared Library').parameters.jsCode;
const baseLibCode = baseWfs.main.nodes.find(n => n.name === 'Shared Library').parameters.jsCode;
const libParsed = libcore.splitLib(candLibCode);

function runSiblingGraph(wf, inPayload, httpMock) {
  const trigger = wf.nodes.find(n => n.type === 'n8n-nodes-base.webhook' || n.type === 'n8n-nodes-base.executeWorkflowTrigger');
  assert(trigger, 'Missing trigger in sibling workflow ' + wf.name);
  const queue = [{ nodeName: trigger.name, items: [{ json: inPayload }] }];
  const nodeOutputs = new Map();
  const recordedCalls = [];
  let guard = 0;

  const mkAccessor = () => name => {
    const runs = nodeOutputs.get(name);
    if (!runs || !runs.length) return { isExecuted: false, first: () => ({ json: {} }), all: () => [] };
    const latest = runs[runs.length - 1].flat();
    return {
      isExecuted: true,
      first: () => latest[0] || { json: {} },
      all: () => latest,
      item: latest[0] || { json: {} },
    };
  };

  while (queue.length) {
    assert(++guard < 100, 'Graph loop guard exceeded in ' + wf.name);
    const task = queue.shift();
    const node = wf.nodes.find(n => n.name === task.nodeName);
    assert(node, 'Unknown node in graph: ' + task.nodeName);
    let outPorts = [];

    if (node.type === 'n8n-nodes-base.webhook' || node.type === 'n8n-nodes-base.executeWorkflowTrigger') {
      outPorts = [task.items];
    } else if (node.type === 'n8n-nodes-base.code') {
      const accessor = mkAccessor();
      const $input = {
        all: () => task.items,
        first: () => task.items[0] || { json: {} },
        item: task.items[0] || { json: {} },
      };
      const ctx = vm.createContext({
        $: accessor,
        $input,
        $json: (task.items[0] && task.items[0].json) || {},
        $runIndex: 0,
        $execution: { id: 'exec-sib-graph' },
        console: { log: () => {}, warn: () => {}, error: () => {} },
        Buffer,
        URL,
        URLSearchParams,
      });
      const res = vm.runInContext('(function(){\n' + node.parameters.jsCode + '\n})', ctx)();
      outPorts = [res.map(x => (x && x.json !== undefined ? x : { json: x }))];
    } else if (node.type === 'n8n-nodes-base.switch') {
      const accessor = mkAccessor();
      const rules = (node.parameters.rules && node.parameters.rules.values) || [];
      if (node.parameters.mode === 'expression' || node.parameters.output !== undefined) {
        const numOut = Number(node.parameters.numberOutputs || rules.length || 10);
        const hasExtra = node.parameters.fallbackOutput === 'extra';
        outPorts = Array.from({ length: numOut + (hasExtra ? 1 : 0) }, () => []);
        for (const it of task.items) {
          const idx = Number(evalN8nExpr(node.parameters.output, { $json: it.json || {}, $: accessor }));
          if (Number.isInteger(idx) && idx >= 0 && idx < numOut) outPorts[idx].push(it);
          else if (hasExtra) outPorts[numOut].push(it);
        }
      } else {
        const hasExtra = node.parameters.options && node.parameters.options.fallbackOutput === 'extra';
        outPorts = Array.from({ length: rules.length + (hasExtra ? 1 : 0) }, () => []);
        for (const it of task.items) {
          let matched = false;
          for (let ri = 0; ri < rules.length; ri++) {
            const conds = (rules[ri].conditions && rules[ri].conditions.conditions) || [];
            const comb = (rules[ri].conditions && rules[ri].conditions.combinator) || 'and';
            const evals = conds.map(c => {
              const lv = evalN8nExpr(c.leftValue, { $json: it.json || {}, $: accessor });
              const rv = evalN8nExpr(c.rightValue, { $json: it.json || {}, $: accessor });
              const op = c.operator && c.operator.operation;
              if (op === 'equals') return lv === rv;
              if (op === 'notEquals') return lv !== rv;
              throw new Error('Unsupported switch rule op: ' + op);
            });
            const pass = comb === 'and' ? evals.every(Boolean) : evals.some(Boolean);
            if (pass) {
              outPorts[ri].push(it);
              matched = true;
              break;
            }
          }
          if (!matched && hasExtra) outPorts[rules.length].push(it);
        }
      }
    } else if (node.type === 'n8n-nodes-base.httpRequest') {
      const accessor = mkAccessor();
      const outItems = [];
      for (const it of task.items) {
        const url = evalN8nExpr(node.parameters.url, { $json: it.json || {}, $: accessor });
        const body = evalN8nExpr(node.parameters.jsonBody, { $json: it.json || {}, $: accessor });
        const headers = ((node.parameters.headerParameters && node.parameters.headerParameters.parameters) || []).map(h => ({
          name: h.name,
          value: evalN8nExpr(h.value, { $json: it.json || {}, $: accessor }),
        }));
        const rec = { nodeName: node.name, url, headers, body: JSON.parse(JSON.stringify(body)), itemJson: it.json };
        recordedCalls.push(rec);
        outItems.push({ json: httpMock ? httpMock(rec) : { ok: true } });
      }
      outPorts = [outItems];
    } else if (node.type === 'n8n-nodes-base.if') {
      outPorts = [task.items, []];
    } else {
      throw new Error('Unsupported node type in graph runner: ' + node.type);
    }

    if (!nodeOutputs.has(node.name)) nodeOutputs.set(node.name, []);
    nodeOutputs.get(node.name).push(outPorts);

    const conn = (wf.connections[node.name] && wf.connections[node.name].main) || [];
    for (let p = 0; p < outPorts.length; p++) {
      if (!outPorts[p] || !outPorts[p].length) continue;
      for (const edge of (conn[p] || [])) {
        queue.push({ nodeName: edge.node, items: outPorts[p] });
      }
    }
  }
  return { nodeOutputs, recordedCalls };
}

let pass = 0;
let fail = 0;
const results = {};

function test(name, fn) {
  try {
    const info = fn();
    console.log('[PASS]', name);
    pass++;
    results[name] = { status: 'PASS', ...(info || {}) };
  } catch (err) {
    console.error('[FAIL]', name, '-', err && err.stack ? err.stack : err);
    fail++;
    results[name] = { status: 'FAIL', error: err && err.message ? err.message : String(err) };
  }
}

function getHelperPrefix(jsCode) {
  const idx = jsCode.search(/\nconst (?:PPJ_ORDER|ORDER|EA_ORDER|CURE_MAP)\b/);
  assert(idx > 0, 'Missing sibling order marker');
  return jsCode.slice(0, idx);
}

test('T1: Hashes, Sibling Helper Parity, Scope Isolation, Shared Library & Child R2 Alternate Build Parity', () => {
  assert.strictEqual(candLibCode, baseLibCode, 'Shared Library must be byte-identical to Rev 24');
  assert.strictEqual(libcore.libSha16(libParsed.lines), manifest.lib_sha16);

  const keys = Object.keys(libParsed.map);
  assert(keys.length >= 10, 'Expected Shared Library map entries');
  for (const k of keys) {
    const entry = libParsed.map[k];
    const rebuilt = libcore.rebuild(libParsed.lines, entry);
    assert.strictEqual(rebuilt.length, entry.n, 'Length mismatch rebuilding ' + k);
    assert.strictEqual(libcore.compileStubSource(rebuilt, k), null, 'Syntax error rebuilding ' + k);
  }
  const r2AltKey = libParsed.map['R2 Alternate Build'] ? 'R2 Alternate Build' : 'Alternate Build';
  const r2AltEntry = libParsed.map[r2AltKey];
  assert(r2AltEntry, 'Missing Alternate / R2 Alternate Build entry in Shared Library');
  const r2AltSrc = libcore.rebuild(libParsed.lines, r2AltEntry);
  assert(r2AltSrc.includes("ttl:'1h'") || r2AltSrc.includes('ttl: "1h"') || r2AltSrc.includes("ttl: '1h'"),
    'Shared Library ' + r2AltKey + ' must already use 1h TTL');

  const childPath = path.join(ROOT, manifest.base_child.path);
  let childChecked = false;
  if (!FORCE_REVERT && fs.existsSync(childPath)) {
    const childRaw = JSON.parse(fs.readFileSync(childPath, 'utf8'));
    const childWf = childRaw.workflow || childRaw;
    const cm = canonMd5(childWf);
    assert.strictEqual(cm.md5, manifest.base_child.canon_md5);
    assert.strictEqual(cm.bytes, manifest.base_child.canon_bytes);
    const stubs = childWf.nodes.filter(n => n.type === 'n8n-nodes-base.code' && libcore.isStub(n.parameters.jsCode));
    assert.strictEqual(stubs.length, 16);
    for (const sn of stubs) {
      for (const k of libcore.stubKeys(sn.parameters.jsCode)) {
        const entry = libParsed.map[k];
        const rebuilt = libcore.rebuild(libParsed.lines, entry);
        assert.strictEqual(rebuilt.length, entry.n);
        assert.strictEqual(libcore.compileStubSource(rebuilt, k), null);
      }
    }
    childChecked = true;
  }

  for (const [k, mw] of Object.entries(manifest.workflows)) {
    const bc = canonMd5(baseWfs[k]);
    const cc = canonMd5(candWfs[k]);
    assert.strictEqual(bc.md5, mw.base_canon_md5, k + ' base md5 mismatch');
    assert.strictEqual(bc.bytes, mw.base_canon_bytes, k + ' base bytes mismatch');
    assert.strictEqual(cc.md5, mw.cand_canon_md5, k + ' cand md5 mismatch');
    assert.strictEqual(cc.bytes, mw.cand_canon_bytes, k + ' cand bytes mismatch');
    assert.deepStrictEqual(candWfs[k].connections, baseWfs[k].connections, k + ' connections drifted');
    assert.deepStrictEqual(candWfs[k].settings, baseWfs[k].settings, k + ' settings drifted');
    const changed = [];
    for (const cn of candWfs[k].nodes) {
      const bn = baseWfs[k].nodes.find(x => x.name === cn.name);
      if (JSON.stringify(cn) !== JSON.stringify(bn)) changed.push(cn.name);
    }
    assert.deepStrictEqual(changed.slice().sort(), mw.nodes_modified.slice().sort(), k + ' modified node set mismatch');
  }

  const helpers = {
    ppj: getHelperPrefix(candWfs.ppj.nodes.find(n => n.name === PREP_NAMES.ppj).parameters.jsCode),
    direct: getHelperPrefix(candWfs.direct.nodes.find(n => n.name === PREP_NAMES.direct).parameters.jsCode),
    early_alt: getHelperPrefix(candWfs.early_alt.nodes.find(n => n.name === PREP_NAMES.early_alt).parameters.jsCode),
    cure: getHelperPrefix(candWfs.cure.nodes.find(n => n.name === PREP_NAMES.cure).parameters.jsCode),
  };
  for (const [k, h] of Object.entries(helpers)) {
    assert.strictEqual(h.length, manifest.sibling_helper_parity.helper_len, k + ' helper len mismatch');
    assert.strictEqual(sha256hex(h), manifest.sibling_helper_parity.helper_sha256, k + ' helper sha256 mismatch');
  }
  return { childChecked, libKeys: keys.length, helperLen: helpers.ppj.length };
});

test('T2: Exact Reversible Revert and Forward Patch Equivalence Across All 5 Workflows', () => {
  for (const [k, mw] of Object.entries(manifest.workflows)) {
    const revWf = reconstructBaseFromRevert(candWfs[k], reverts[k]);
    const rc = canonMd5(revWf);
    assert.strictEqual(rc.md5, mw.base_canon_md5, k + ' revert canon_md5 mismatch');
    assert.strictEqual(rc.bytes, mw.base_canon_bytes, k + ' revert canon_bytes mismatch');

    const fwdWf = applyPatchOps(revWf, patches[k]);
    const fc = canonMd5(fwdWf);
    assert.strictEqual(fc.md5, mw.cand_canon_md5, k + ' forward patch canon_md5 mismatch');
    assert.strictEqual(fc.bytes, mw.cand_canon_bytes, k + ' forward patch canon_bytes mismatch');
  }
});

test('T3: Guardrails, Async/Sync Syntax Compile Check across All Candidate Code Nodes, and Manifest File Integrity', () => {
  const s1Diff = fs.readFileSync(path.join(OUT_DIR, 's1_verbatim_diffs.md'), 'utf8');
  assert.strictEqual((s1Diff.match(/\u2014/g) || []).length, 0, 'emDash in s1_verbatim_diffs.md');
  assert.strictEqual((s1Diff.match(/\r/g) || []).length, 0, 'CR in s1_verbatim_diffs.md');

  for (const [k, pDoc] of Object.entries(patches)) {
    const txt = pDoc.ops.map(op => op.replacement).join('\n');
    assert.strictEqual((txt.match(/\u2014/g) || []).length, 0, k + ' patch has emDash');
    assert.strictEqual((txt.match(/\r/g) || []).length, 0, k + ' patch has CR');
    assert.strictEqual((txt.match(/\b(reasoning_effort|thinking_budget|thinkingBudget|reasoningEffort|budget_tokens|thinkingConfig)\b/gi) || []).length, 0, k + ' patch has 04.0 key');
  }

  for (const [fname, meta] of Object.entries(manifest.files)) {
    const fpath = path.join(OUT_DIR, fname);
    assert(fs.existsSync(fpath), 'Missing manifest file ' + fname);
    const buf = fs.readFileSync(fpath);
    assert.strictEqual(buf.length, meta.bytes, fname + ' byte count mismatch');
    assert.strictEqual(sha256_16(buf.toString('utf8')), meta.sha256_16, fname + ' sha256_16 mismatch');
  }

  let compiled = 0;
  for (const [, wf] of Object.entries(candWfs)) {
    for (const nd of wf.nodes) {
      if (nd.type === 'n8n-nodes-base.code' && nd.name !== 'Shared Library' && nd.parameters && typeof nd.parameters.jsCode === 'string') {
        new AsyncFunction('$input', '$json', '$', '$runIndex', '$execution', nd.parameters.jsCode);
        compiled++;
      }
    }
  }
  return { compiledCodeNodes: compiled };
});

test('T4: All 3 Anthropic 400-Error Invariants Across 4 Siblings (Plain System, >3 Cap + Tools, TTL Ordering, Last-Block Mismatch, OpenRouter anthropic/)', () => {
  for (const sibKey of ['ppj', 'direct', 'early_alt', 'cure']) {
    const wf = candWfs[sibKey];
    const prep = PREP_NAMES[sibKey];

    // 4a. Plain string o.system wrapped to 1h array + top-level cache_control
    const out1 = runSiblingPrep(wf, prep, buildSiblingEnvelope(sibKey, {
      fam: 'anthropic', model: 'claude-opus-4-6', stage: 'panel',
      body: { system: 'You are a judge.', messages: [{ role: 'user', content: 'Evaluate the rounds.' }], max_tokens: 4096 },
    }));
    const v1 = assertValidAnthropicRequest(out1.req_body, sibKey + ':4a');
    assert(Array.isArray(out1.req_body.system), sibKey + ': plain o.system must be wrapped');
    assert.deepStrictEqual(out1.req_body.system[0].cache_control, { type: 'ephemeral', ttl: '1h' });
    assert.deepStrictEqual(out1.req_body.cache_control, { type: 'ephemeral', ttl: '1h' });
    assert.strictEqual(v1.explicitCount, 1);
    assert.strictEqual(v1.totalBreakpoints, 2);

    // 4b. Rule 1: 1 tool + 2 system + 2 message breakpoints + topCc => pruned to <= 3 explicit, total <= 4
    const out2 = runSiblingPrep(wf, prep, buildSiblingEnvelope(sibKey, {
      fam: 'anthropic', model: 'claude-opus-4-6', stage: 'panel',
      body: {
        tools: [{ name: 'cite_check', description: 'check', input_schema: { type: 'object' }, cache_control: { type: 'ephemeral', ttl: '1h' } }],
        system: [
          { type: 'text', text: 'S1', cache_control: { type: 'ephemeral', ttl: '1h' } },
          { type: 'text', text: 'S2', cache_control: { type: 'ephemeral', ttl: '1h' } },
        ],
        messages: [
          { role: 'user', content: [{ type: 'text', text: 'M1', cache_control: { type: 'ephemeral', ttl: '1h' } }] },
          { role: 'assistant', content: 'A1' },
          { role: 'user', content: [{ type: 'text', text: 'M2', cache_control: { type: 'ephemeral', ttl: '1h' } }] },
        ],
      },
    }));
    const v2 = assertValidAnthropicRequest(out2.req_body, sibKey + ':4b');
    assert(v2.explicitCount <= 3 && v2.totalBreakpoints <= 4, sibKey + ':4b exceeded cap');

    // 4c. Rule 2 & Rule 3: Earlier 5m on tool/sys/earlier msg AND final 5m block when topCc=1h => promoted to 1h
    const out3 = runSiblingPrep(wf, prep, buildSiblingEnvelope(sibKey, {
      fam: 'anthropic', model: 'claude-opus-4-6', stage: 'panel',
      body: {
        tools: [{ name: 't1', description: 't1', input_schema: { type: 'object' }, cache_control: { type: 'ephemeral' } }],
        system: [{ type: 'text', text: 'Sys 5m', cache_control: { type: 'ephemeral' } }],
        messages: [
          { role: 'user', content: [{ type: 'text', text: 'Old 5m', cache_control: { type: 'ephemeral' } }] },
          { role: 'assistant', content: 'Prev reply' },
          { role: 'user', content: [{ type: 'text', text: 'Tail 5m', cache_control: { type: 'ephemeral' } }] },
        ],
      },
    }));
    const v3 = assertValidAnthropicRequest(out3.req_body, sibKey + ':4c');
    assert(v3.refs.every(r => r.rank === 2), sibKey + ':4c all surviving explicit marks must be 1h when preceding top-level 1h');

    // 4d. OpenRouter anthropic/ fallback
    const out4 = runSiblingPrep(wf, prep, buildSiblingEnvelope(sibKey, {
      fam: 'openrouter', model: 'anthropic/claude-opus-4.6', stage: 'panel',
      body: {
        messages: [
          { role: 'system', content: 'OR System prompt' },
          { role: 'user', content: 'Short follow up' },
          { role: 'user', content: 'Longer context payload '.repeat(30) },
        ],
      },
    }));
    assert.strictEqual(out4.fam, 'openrouter');
    assert.deepStrictEqual(out4.req_body.cache_control, { type: 'ephemeral', ttl: '1h' });
    assert.deepStrictEqual(out4.req_body.messages[0].content[0].cache_control, { type: 'ephemeral', ttl: '1h' });
    assert.deepStrictEqual(out4.req_body.messages[2].content[0].cache_control, { type: 'ephemeral', ttl: '1h' });

    // 4e (ADV-1 / ADV-2): OpenRouter anthropic/ enforces <=3 explicit + 1 top-level (<=4 total) even with inherited cache_control or 4-5 pre-existing marks
    const adv1Body = {
      cache_control: { type: 'ephemeral', ttl: '1h' },
      messages: [
        { role: 'user', content: [
          { type: 'text', text: 'B1', cache_control: { type: 'ephemeral' } },
          { type: 'text', text: 'B2', cache_control: { type: 'ephemeral' } },
          { type: 'text', text: 'B3', cache_control: { type: 'ephemeral' } },
          { type: 'text', text: 'B4', cache_control: { type: 'ephemeral' } },
        ] },
      ],
    };
    const out5 = runSiblingPrep(wf, prep, buildSiblingEnvelope(sibKey, {
      fam: 'openrouter', model: 'anthropic/claude-opus-4.6', stage: 'panel',
      body: adv1Body,
    }));
    const v5 = assertValidAnthropicRequest(out5.req_body, sibKey + ':4e:ADV-1');
    assert.strictEqual(v5.explicitCount, 3, sibKey + ':ADV-1 must trim 4 explicit marks to 3 when top-level cache_control is set');
    assert.strictEqual(v5.totalBreakpoints, 4);
    assert.deepStrictEqual(out5.req_body.cache_control, { type: 'ephemeral', ttl: '1h' });
    assert.deepStrictEqual(adv1Body.messages[0].content[0].cache_control, { type: 'ephemeral' }, sibKey + ':ADV-1 must not mutate caller input');

    // ADV-2: 5 pre-existing mixed-TTL marks without top-level cache_control => trimmed to <=3 explicit + 1h top-level (<=4 total)
    const out6 = runSiblingPrep(wf, prep, buildSiblingEnvelope(sibKey, {
      fam: 'openrouter', model: 'anthropic/claude-opus-4.6', stage: 'panel',
      body: {
        messages: [
          { role: 'system', content: [{ type: 'text', text: 'OR-SYS', cache_control: { type: 'ephemeral' } }] },
          { role: 'user', content: [
            { type: 'text', text: 'M1', cache_control: { type: 'ephemeral' } },
            { type: 'text', text: 'M2', cache_control: { type: 'ephemeral', ttl: '1h' } },
            { type: 'text', text: 'M3', cache_control: { type: 'ephemeral' } },
            { type: 'text', text: 'M4', cache_control: { type: 'ephemeral', ttl: '1h' } },
          ] },
        ],
      },
    }));
    const v6 = assertValidAnthropicRequest(out6.req_body, sibKey + ':4e:ADV-2');
    assert.strictEqual(v6.explicitCount, 3, sibKey + ':ADV-2 must prune 5 explicit marks down to 3');
    assert.strictEqual(v6.totalBreakpoints, 4);
    assert.deepStrictEqual(out6.req_body.cache_control, { type: 'ephemeral', ttl: '1h' });
    assert(v6.refs.every(r => r.rank === 2), sibKey + ':ADV-2 all kept explicit marks must be 1h');
  }
});

test('T5: QR Ask Build & QR Follow Build System-Message Drop Fix (+ QR Retry Ask Prefix Parity)', () => {
  const mockPanelText = 'DEFENDER PROFILE\n...\nJUDGE SYSTEM PREFIX '.repeat(40);
  const judgeBody = () => ({
    model: 'claude-opus-4-6',
    system: [{ type: 'text', text: mockPanelText, cache_control: { type: 'ephemeral', ttl: '1h' } }],
    messages: [{ role: 'user', content: 'DEBATE TRANSCRIPT\n\n[CR1]\nDefender CR1...\nJudge the debate transcript.' }],
  });
  const judges3 = [
    { seat: 'j1', fam: 'anthropic', api_model: 'claude-opus-4-6', body: judgeBody() },
    { seat: 'j2', fam: 'anthropic', api_model: 'claude-sonnet-4-6', body: judgeBody() },
    { seat: 'j3', fam: 'openrouter', api_model: 'anthropic/claude-opus-4.6', body: { model: 'anthropic/claude-opus-4.6', messages: [{ role: 'system', content: mockPanelText }, { role: 'user', content: 'DEBATE TRANSCRIPT\n\n[CR1]\nDefender CR1...\nJudge debate' }] } },
  ];
  const F = {
    run_token: 'ODV1-TEST-QR',
    cr1: 'Defender CR1 asserts shepherd John 1:1 logos text word for word.',
    cr2: 'Defender CR2 continues.',
    cr3: 'Defender CR3 adds Psalm 23.',
    cr4: 'Defender CR4 closes.',
    gr1: 'Challenger DR1 asserts Luke 1:35 text clearly.',
    gr2: 'Challenger DR2 continues.',
    gr3: 'Challenger DR3 expands.',
    dr3: 'Challenger DR3 alias.',
    dr4: 'Challenger DR4 closes.',
  };
  const qrFinalMockItems = [
    { json: { judge: 'j1', side: 'defender', round: 'CR1', form: 'MEANING', quote: 'shepherd John 1:1 logos text', earlier_round: null, earlier_quote: null, question: 'What does "logos" in this passage mean?', route: 'anthropic', model: 'claude-opus-4-6' } },
    { json: { judge: 'j1', side: 'challenger', round: 'DR1', form: 'FIT', quote: 'asserts Luke 1:35 text clearly', earlier_round: null, earlier_quote: null, question: 'How does this passage fit Luke 1:35?', route: 'anthropic', model: 'claude-opus-4-6' } },
  ];
  const baseNodeMocks = {
    'Init Seats': () => ({ isExecuted: true, first: () => ({ json: { run_token: 'ODV1-TEST-QR', question_trial: true, qr_follow: true } }) }),
    'Regrade Load': () => ({ isExecuted: false, first: () => ({ json: {} }), all: () => [] }),
    'Regrade Row': () => ({ isExecuted: false, first: () => ({ json: {} }), all: () => [] }),
    'Final Output': () => ({ isExecuted: true, first: () => ({ json: F }) }),
    'Panel Build': () => ({ isExecuted: true, first: () => ({ json: { run_token: 'ODV1-TEST-QR', judges: judges3 } }) }),
    'QR Final': () => ({ isExecuted: true, all: () => qrFinalMockItems, first: () => qrFinalMockItems[0] }),
    'QR Answer D Done': () => ({ isExecuted: true, first: () => ({ json: { answers: [{ k: 0, raw: { content: [{ type: 'text', text: 'Logos means divine Word here.' }] } }] } }) }),
    'QR Answer C Done': () => ({ isExecuted: true, first: () => ({ json: { answers: [{ k: 1, raw: { content: [{ type: 'text', text: 'Luke 1:35 fits directly.' }] } }] } }) }),
  };

  // Run REAL QR Ask Build & QR Follow Build
  const qrAskItems = runCodeNode(candWfs.main, 'QR Ask Build', [{ json: {} }], baseNodeMocks);
  assert.strictEqual(qrAskItems.length, 3, 'QR Ask Build must return 3 judge asks');
  assert(!qrAskItems[0].json.qr_skip, 'QR Ask Build returned qr_skip: ' + qrAskItems[0].json.qr_skip);
  const qrAskBody = qrAskItems[0].json.body;
  assert(Array.isArray(qrAskBody.system) && qrAskBody.system.length === 1, 'QR Ask Build o.system shape unexpected');
  assert(qrAskBody.messages.some(m => m.role === 'system' && String(m.content).includes('QUESTION ROUND')), 'QR Ask Build missing role:system QUESTION ROUND');

  const qrFollowItems = runCodeNode(candWfs.main, 'QR Follow Build', [{ json: {} }], baseNodeMocks);
  assert.strictEqual(qrFollowItems.length, 3, 'QR Follow Build must return 3 judge follow asks');
  assert(!qrFollowItems[0].json.qr_skip, 'QR Follow Build returned qr_skip: ' + qrFollowItems[0].json.qr_skip);
  const qrFollowBody = qrFollowItems[0].json.body;
  assert(qrFollowBody.messages.some(m => m.role === 'system' && String(m.content).includes('FOLLOW-UP')), 'QR Follow Build missing role:system FOLLOW-UP');

  // Compare Base Prepare Direct Request (drops role:system) vs Candidate (preserves o.system[0]+1h and appends QUESTION ROUND / FOLLOW-UP)
  const baseAskOut = runSiblingPrep(baseWfs.direct, PREP_NAMES.direct, { fam: 'anthropic', model: 'claude-opus-4-6', stage: 'qr_ask', conv_id: 'c-qr', body: qrAskBody });
  const candAskOut = runSiblingPrep(candWfs.direct, PREP_NAMES.direct, { fam: 'anthropic', model: 'claude-opus-4-6', stage: 'qr_ask', conv_id: 'c-qr', body: qrAskBody });
  assert.strictEqual(baseAskOut.req_body.system.length, 1, 'Base should exhibit the system-drop bug (len 1)');
  assert(!JSON.stringify(baseAskOut.req_body.system).includes('QUESTION ROUND'), 'Base unexpectedly retained QUESTION ROUND');
  assert.strictEqual(candAskOut.req_body.system.length, 2, 'Candidate must preserve o.system[0] + append QUESTION ROUND block');
  assert.strictEqual(candAskOut.req_body.system[0].text, mockPanelText);
  assert.deepStrictEqual(candAskOut.req_body.system[0].cache_control, { type: 'ephemeral', ttl: '1h' });
  assert(candAskOut.req_body.system[1].text.includes('QUESTION ROUND'), 'Candidate system[1] must hold QUESTION ROUND instructions');
  assert.deepStrictEqual(candAskOut.req_body.cache_control, { type: 'ephemeral', ttl: '1h' });
  assertValidAnthropicRequest(candAskOut.req_body, 'T5:qr_ask');

  const baseFollowOut = runSiblingPrep(baseWfs.direct, PREP_NAMES.direct, { fam: 'anthropic', model: 'claude-opus-4-6', stage: 'qr_follow', conv_id: 'c-qr', body: qrFollowBody });
  const candFollowOut = runSiblingPrep(candWfs.direct, PREP_NAMES.direct, { fam: 'anthropic', model: 'claude-opus-4-6', stage: 'qr_follow', conv_id: 'c-qr', body: qrFollowBody });
  assert(!JSON.stringify(baseFollowOut.req_body.system).includes('FOLLOW-UP'), 'Base unexpectedly retained FOLLOW-UP');
  assert.strictEqual(candFollowOut.req_body.system.length, 2);
  assert(candFollowOut.req_body.system[1].text.includes('FOLLOW-UP'), 'Candidate system[1] must hold FOLLOW-UP instructions');
  assertValidAnthropicRequest(candFollowOut.req_body, 'T5:qr_follow');

  // Verify QR Retry Ask stage matches exact same o.system[0] prefix block
  const candRetryOut = runSiblingPrep(candWfs.direct, PREP_NAMES.direct, { fam: 'anthropic', model: 'claude-opus-4-6', stage: 'qr_retry_ask', conv_id: 'c-qr', body: qrAskBody });
  assert.strictEqual(candRetryOut.req_body.system[0].text, candAskOut.req_body.system[0].text);
  assert.deepStrictEqual(candRetryOut.req_body.system[0].cache_control, candAskOut.req_body.system[0].cache_control);
});

test('T6: One-Shot Stage Exclusion vs Multi-Turn 1h Caching & Accept Build Parity', () => {
  const oneShotStages = [
    'synthesis',
    'diagnostic',
    'accept',
    'accept_return',
    'lazy_accept_reserve',
    'lazy_accept_early_alt',
    'lazy_accept_alt',
    'lazy_accept_sj',
    'r2_lazy_accept_alt',
  ];
  for (const st of oneShotStages) {
    const dOut = runSiblingPrep(candWfs.direct, PREP_NAMES.direct, {
      fam: 'anthropic',
      model: 'claude-opus-4-6',
      stage: st,
      conv_id: 'c-1s',
      body: {
        model: 'claude-opus-4-6',
        system: [{ type: 'text', text: 'One-shot system prompt', cache_control: { type: 'ephemeral', ttl: '1h' } }],
        messages: [
          { role: 'system', content: 'Extra sys rule' },
          { role: 'user', content: [{ type: 'text', text: 'One-shot payload', cache_control: { type: 'ephemeral', ttl: '1h' } }] },
        ],
      },
    });
    assert.strictEqual(dOut.req_body.cache_control, undefined, st + ': must not set top-level cache_control');
    assert.strictEqual(collectCacheRefs(dOut.req_body).length, 0, st + ': must strip all cache_control blocks');

    const orOut = runSiblingPrep(candWfs.direct, PREP_NAMES.direct, {
      fam: 'openrouter',
      model: 'anthropic/claude-opus-4.6',
      stage: st,
      conv_id: 'c-1s',
      body: {
        model: 'anthropic/claude-opus-4.6',
        messages: [
          { role: 'system', content: 'OR one-shot sys' },
          { role: 'user', content: 'OR one-shot user '.repeat(50) },
        ],
      },
    });
    assert.strictEqual(orOut.req_body.cache_control, undefined, st + ' OR: must not set top-level cache_control');
    assert.strictEqual(collectCacheRefs(orOut.req_body).length, 0, st + ' OR: must have 0 cache_control blocks');
  }

  // Real Accept Build (reads Debate Start, Judge Order Read, $input model rows) -> Prepare Direct Request stage='accept'
  const acceptMocks = {
    'Debate Start': () => ({ isExecuted: true, first: () => ({ json: { defender: { engine: 'claude' }, challenger: { engine: 'chatgpt' } } }) }),
    'Dry Run Config': () => ({ isExecuted: false, first: () => ({ json: {} }) }),
    'Judge Order Read': () => ({ isExecuted: true, first: () => ({ json: { panel: ['sonnet', 'gemini', 'grok'], alternate: ['opus'] } }) }),
  };
  const acceptRows = [
    { json: { seat: 'claude_synthesis', family: 'anthropic', provider: 'anthropic', api_model: 'claude-opus-4-6', max_tokens: 16000 } },
    { json: { seat: 'chatgpt', family: 'openai', provider: 'openai', api_model: 'gpt-5.4', max_tokens: 16000 } },
    { json: { seat: 'sonnet', family: 'anthropic', provider: 'openrouter', api_model: 'anthropic/claude-sonnet-4.6', max_tokens: 16000 } },
    { json: { seat: 'gemini', family: 'gemini', provider: 'gemini', api_model: 'gemini-3.1-pro-preview', max_tokens: 16000 } },
    { json: { seat: 'grok', family: 'grok', provider: 'xai', api_model: 'grok-4', max_tokens: 16000 } },
    { json: { seat: 'opus', family: 'anthropic', provider: 'anthropic', api_model: 'claude-opus-4-6', max_tokens: 16000 } },
  ];
  const acceptItems = runCodeNode(candWfs.main, 'Accept Build', acceptRows, acceptMocks);
  assert(acceptItems.length >= 1, 'Accept Build emitted no items');
  for (const it of acceptItems) {
    assert.strictEqual(it.json.acc.body.system, undefined, 'Accept Build must have no separate body.system');
    const accPrepared = runSiblingPrep(candWfs.direct, PREP_NAMES.direct, {
      fam: it.json.acc.fam,
      model: it.json.acc.api_model,
      stage: 'accept',
      conv_id: 'c-acc',
      body: it.json.acc.body,
    });
    assert.strictEqual(accPrepared.req_body.cache_control, undefined, 'Accept stage must never set cache_control');
    assert.strictEqual(collectCacheRefs(accPrepared.req_body).length, 0, 'Accept stage must have 0 explicit breakpoints');
  }

  // Multi-turn judge stages MUST receive top-level 1h + system 1h
  for (const st of ['panel', 'reserve', 'alternate', 'r2_alternate', 'independent_verdict', 'cure', 'send_back', 'gate', 'late_gate', 'sj_reask']) {
    const mOut = runSiblingPrep(candWfs.direct, PREP_NAMES.direct, {
      fam: 'anthropic',
      model: 'claude-opus-4-6',
      stage: st,
      conv_id: 'c-mt',
      body: {
        model: 'claude-opus-4-6',
        system: [{ type: 'text', text: 'Judge system', cache_control: { type: 'ephemeral', ttl: '1h' } }],
        messages: [{ role: 'user', content: 'Transcript body' }],
      },
    });
    assert.deepStrictEqual(mOut.req_body.cache_control, { type: 'ephemeral', ttl: '1h' }, st + ': multi-turn needs top-level 1h');
    assertValidAnthropicRequest(mOut.req_body, 'T6:' + st);
  }
});

test('T7: Real Debater R1->R4 + G/B Retries Replay (Direct Anthropic, OpenRouter anthropic/, Non-Anthropic Parity)', () => {
  const evalDebaterSide = (seatCfg) => {
    const sc = { tok: 16000, max_tokens: 16000, provider: seatCfg.fam, ...seatCfg };
    const seatsObj = {
      d1: sc, d2: sc, d3: sc, d4: sc,
      c1: { ...sc, seat: 'c1' }, c2: { ...sc, seat: 'c2' }, c3: { ...sc, seat: 'c3' }, c4: { ...sc, seat: 'c4' },
    };
    const initSeatsJson = {
      run_token: 'ODV1-DEB-TEST',
      topic: 'Did Christ have a biological father?',
      dpos: 'affirmative',
      cpos: 'opposing',
      sd: '2026-12-02',
      seats: seatsObj,
      defender: { ...sc, profile: 'standard' },
      challenger: { ...sc, profile: 'standard' },
    };
    const baseResults = {}, candResults = {};
    const mkState = (resStore) => ({
      'Init Seats': () => ({ isExecuted: true, first: () => ({ json: initSeatsJson }) }),
      'Init with Guards': () => ({ isExecuted: true, first: () => ({ json: { ...initSeatsJson, dsys: 'DEFENDER SYSTEM PROMPT.', csys: 'CHALLENGER SYSTEM PROMPT.', fref: '', lab: '', posline: 'Affirmative vs Opposing', rc_labels: [], rc_count: 0, gl: 0, sheet_req: [], sheet_off_url: [], sheet_req_c1: [], sheet_off_url_c1: [], system_addendum: '', guards: [] } }) }),
      'Resolve Seats': () => ({ isExecuted: true, first: () => ({ json: { ...seatsObj, defender: sc, challenger: { ...sc }, gt: '', tt: '', gl: 0 } }) }),
      'L2 Count Plan': () => ({ isExecuted: true, first: () => ({ json: { l2_plan: { defender: 2, challenger: 2 }, def_words: 900, ch_words: 900 } }) }),
      'D1 Verse Sheet': () => ({ isExecuted: false, first: () => ({ json: { sheet: '' } }) }),
      'C1 Verse Sheet': () => ({ isExecuted: false, first: () => ({ json: { sheet: '' } }) }),
      'D2 Verse Sheet': () => ({ isExecuted: true, first: () => ({ json: { sheet: '[DEFENSE VERSE SHEET D2]' } }) }),
      'D2 Words Sheet': () => ({ isExecuted: true, first: () => ({ json: { sheet: '[WORDS SHEET D2]' } }) }),
      'D2 Lexicon Sheet': () => ({ isExecuted: true, first: () => ({ json: { sheet: '[LEXICON SHEET D2]' } }) }),
      'C2 Verse Sheet': () => ({ isExecuted: true, first: () => ({ json: { sheet: '[CHALLENGER VERSE SHEET C2]' } }) }),
      'C2 Words Sheet': () => ({ isExecuted: true, first: () => ({ json: { sheet: '[WORDS SHEET C2]' } }) }),
      'C2 Lexicon Sheet': () => ({ isExecuted: true, first: () => ({ json: { sheet: '[LEXICON SHEET C2]' } }) }),
      'D3 Verse Sheet': () => ({ isExecuted: true, first: () => ({ json: { sheet: '[DEFENSE VERSE SHEET D3]' } }) }),
      'D3 Words Sheet': () => ({ isExecuted: true, first: () => ({ json: { sheet: '[WORDS SHEET D3]' } }) }),
      'D3 Lexicon Sheet': () => ({ isExecuted: true, first: () => ({ json: { sheet: '[LEXICON SHEET D3]' } }) }),
      'C3 Verse Sheet': () => ({ isExecuted: true, first: () => ({ json: { sheet: '[CHALLENGER VERSE SHEET C3]' } }) }),
      'C3 Words Sheet': () => ({ isExecuted: true, first: () => ({ json: { sheet: '[WORDS SHEET C3]' } }) }),
      'C3 Lexicon Sheet': () => ({ isExecuted: true, first: () => ({ json: { sheet: '[LEXICON SHEET C3]' } }) }),
      'D4 Verse Sheet': () => ({ isExecuted: true, first: () => ({ json: { sheet: '[DEFENSE VERSE SHEET D4]' } }) }),
      'D4 Words Sheet': () => ({ isExecuted: true, first: () => ({ json: { sheet: '[WORDS SHEET D4]' } }) }),
      'D4 Lexicon Sheet': () => ({ isExecuted: true, first: () => ({ json: { sheet: '[LEXICON SHEET D4]' } }) }),
      'C4 Verse Sheet': () => ({ isExecuted: true, first: () => ({ json: { sheet: '[CHALLENGER VERSE SHEET C4]' } }) }),
      'C4 Words Sheet': () => ({ isExecuted: true, first: () => ({ json: { sheet: '[WORDS SHEET C4]' } }) }),
      'C4 Lexicon Sheet': () => ({ isExecuted: true, first: () => ({ json: { sheet: '[LEXICON SHEET C4]' } }) }),
      'D1 Call anthropic': () => ({ isExecuted: Boolean(resStore['D1 Call']), first: () => ({ json: resStore['D1 Call'] || {} }) }),
      'C1 Call anthropic': () => ({ isExecuted: Boolean(resStore['C1 Call']), first: () => ({ json: resStore['C1 Call'] || {} }) }),
      'D2 Call anthropic': () => ({ isExecuted: Boolean(resStore['D2 Call']), first: () => ({ json: resStore['D2 Call'] || {} }) }),
      'C2 Call anthropic': () => ({ isExecuted: Boolean(resStore['C2 Call']), first: () => ({ json: resStore['C2 Call'] || {} }) }),
      'D3 Call anthropic': () => ({ isExecuted: Boolean(resStore['D3 Call']), first: () => ({ json: resStore['D3 Call'] || {} }) }),
      'C3 Call anthropic': () => ({ isExecuted: Boolean(resStore['C3 Call']), first: () => ({ json: resStore['C3 Call'] || {} }) }),
      'D4 Call anthropic': () => ({ isExecuted: Boolean(resStore['D4 Call']), first: () => ({ json: resStore['D4 Call'] || {} }) }),
      'C4 Call anthropic': () => ({ isExecuted: Boolean(resStore['C4 Call']), first: () => ({ json: resStore['C4 Call'] || {} }) }),
      'D1 Build': () => ({ isExecuted: Boolean(resStore['D1 Build']), first: () => ({ json: resStore['D1 Build'] || {} }) }),
      'C1 Build': () => ({ isExecuted: Boolean(resStore['C1 Build']), first: () => ({ json: resStore['C1 Build'] || {} }) }),
      'D2 Build': () => ({ isExecuted: Boolean(resStore['D2 Build']), first: () => ({ json: resStore['D2 Build'] || {} }) }),
      'C2 Build': () => ({ isExecuted: Boolean(resStore['C2 Build']), first: () => ({ json: resStore['C2 Build'] || {} }) }),
      'D3 Build': () => ({ isExecuted: Boolean(resStore['D3 Build']), first: () => ({ json: resStore['D3 Build'] || {} }) }),
      'C3 Build': () => ({ isExecuted: Boolean(resStore['C3 Build']), first: () => ({ json: resStore['C3 Build'] || {} }) }),
      'D4 Build': () => ({ isExecuted: Boolean(resStore['D4 Build']), first: () => ({ json: resStore['D4 Build'] || {} }) }),
      'C4 Build': () => ({ isExecuted: Boolean(resStore['C4 Build']), first: () => ({ json: resStore['C4 Build'] || {} }) }),
      'D1 Extract': () => ({ isExecuted: true, first: () => ({ json: { raw: '[CR1] John 1:1 states the opening case clearly.', text: '[CR1] John 1:1 states the opening case clearly.', clean: '[CR1] John 1:1 states the opening case clearly.' } }) }),
      'C1 Extract': () => ({ isExecuted: true, first: () => ({ json: { run_token: 'ODV1-DEB-TEST', raw: 'LINK 1: The passage establishes the point firmly.\n\n[L4] Therefore the conclusion stands cleanly without further verses.', text: 'LINK 1: The passage establishes the point firmly.\n\n[L4] Therefore the conclusion stands cleanly without further verses.' } }) }),
      'C1B Extract': () => ({ isExecuted: true, first: () => ({ json: { run_token: 'ODV1-DEB-TEST', raw: '[DR1] C1B final round reply.', text: '[DR1] C1B final round reply.' } }) }),
      'D2 Extract': () => ({ isExecuted: true, first: () => ({ json: { run_token: 'ODV1-DEB-TEST', raw: 'LINK 1: The passage establishes the point firmly.\n\n[L4] Therefore the conclusion stands cleanly without further verses.', text: 'LINK 1: The passage establishes the point firmly.\n\n[L4] Therefore the conclusion stands cleanly without further verses.' } }) }),
      'D2B Extract': () => ({ isExecuted: true, first: () => ({ json: { run_token: 'ODV1-DEB-TEST', raw: '[CR2] D2B final round reply.', text: '[CR2] D2B final round reply.' } }) }),
      'C2 Extract': () => ({ isExecuted: true, first: () => ({ json: { run_token: 'ODV1-DEB-TEST', raw: 'LINK 1: The passage establishes the point firmly.\n\n[L4] Therefore the conclusion stands cleanly without further verses.', text: 'LINK 1: The passage establishes the point firmly.\n\n[L4] Therefore the conclusion stands cleanly without further verses.' } }) }),
      'C2B Extract': () => ({ isExecuted: true, first: () => ({ json: { run_token: 'ODV1-DEB-TEST', raw: '[DR2] C2B final round reply.', text: '[DR2] C2B final round reply.' } }) }),
      'D3 Extract': () => ({ isExecuted: true, first: () => ({ json: { run_token: 'ODV1-DEB-TEST', raw: 'LINK 1: The passage establishes the point firmly.\n\n[L4] Therefore the conclusion stands cleanly without further verses.', text: 'LINK 1: The passage establishes the point firmly.\n\n[L4] Therefore the conclusion stands cleanly without further verses.' } }) }),
      'D3B Extract': () => ({ isExecuted: true, first: () => ({ json: { run_token: 'ODV1-DEB-TEST', raw: '[CR3] D3B final round reply.', text: '[CR3] D3B final round reply.' } }) }),
      'C3 Extract': () => ({ isExecuted: true, first: () => ({ json: { run_token: 'ODV1-DEB-TEST', raw: 'LINK 1: The passage establishes the point firmly.\n\n[L4] Therefore the conclusion stands cleanly without further verses.', text: 'LINK 1: The passage establishes the point firmly.\n\n[L4] Therefore the conclusion stands cleanly without further verses.', press_check: { applies: true, pass: false, missing: ['P1'], unanswered: [] }, presses: [{ id: 'P1', n: 1, ref: 'John 1:1', means: 'pre-existence' }] } }) }),
      'C3G Build': () => ({ isExecuted: Boolean(resStore['C3G Build']), first: () => ({ json: resStore['C3G Build'] || {} }) }),
      'C3G Extract': () => ({ isExecuted: true, first: () => ({ json: { run_token: 'ODV1-DEB-TEST', raw: 'LINK 1: The passage establishes the point firmly.\n\n[L4] Therefore the conclusion stands cleanly without further verses.', text: 'LINK 1: The passage establishes the point firmly.\n\n[L4] Therefore the conclusion stands cleanly without further verses.' } }) }),
      'C3B Extract': () => ({ isExecuted: true, first: () => ({ json: { run_token: 'ODV1-DEB-TEST', raw: '[DR3] C3B final round reply.', text: '[DR3] C3B final round reply.' } }) }),
      'D4 Extract': () => ({ isExecuted: true, first: () => ({ json: { run_token: 'ODV1-DEB-TEST', raw: 'LINK 1: The passage establishes the point firmly.\n\n[L4] Therefore the conclusion stands cleanly without further verses.', text: 'LINK 1: The passage establishes the point firmly.\n\n[L4] Therefore the conclusion stands cleanly without further verses.' } }) }),
      'D4B Extract': () => ({ isExecuted: true, first: () => ({ json: { run_token: 'ODV1-DEB-TEST', raw: '[CR4] D4B final round reply.', text: '[CR4] D4B final round reply.' } }) }),
      'C4 Extract': () => ({ isExecuted: true, first: () => ({ json: { run_token: 'ODV1-DEB-TEST', raw: 'LINK 1: The passage establishes the point firmly.\n\n[L4] Therefore the conclusion stands cleanly without further verses.', text: 'LINK 1: The passage establishes the point firmly.\n\n[L4] Therefore the conclusion stands cleanly without further verses.', grants_check: { applies: true, pass: false, section: false, missing: ['G1'], misquoted: [] }, grants: [{ g: 1, round: 'CR1', text: 'Granted claim text.' }] } }) }),
      'C4G Build': () => ({ isExecuted: Boolean(resStore['C4G Build']), first: () => ({ json: resStore['C4G Build'] || {} }) }),
      'C4G Extract': () => ({ isExecuted: true, first: () => ({ json: { run_token: 'ODV1-DEB-TEST', raw: 'LINK 1: The passage establishes the point firmly.\n\n[L4] Therefore the conclusion stands cleanly without further verses.', text: 'LINK 1: The passage establishes the point firmly.\n\n[L4] Therefore the conclusion stands cleanly without further verses.' } }) }),
      'C4B Extract': () => ({ isExecuted: true, first: () => ({ json: { run_token: 'ODV1-DEB-TEST', raw: '[DR4] C4B final round reply.', text: '[DR4] C4B final round reply.' } }) }),
    });

    const seq = [
      ['D1 Build', 'D1 Call'],
      ['C1 Build', 'C1 Call'],
      ['C1B Build', null],
      ['D2 Build', 'D2 Call'],
      ['D2B Build', null],
      ['C2 Build', 'C2 Call'],
      ['C2B Build', null],
      ['D3 Build', 'D3 Call'],
      ['D3B Build', null],
      ['C3 Build', 'C3 Call'],
      ['C3G Build', null],
      ['C3B Build', null],
      ['D4 Build', 'D4 Call'],
      ['D4B Build', null],
      ['C4 Build', 'C4 Call'],
      ['C4G Build', null],
      ['C4B Build', null],
    ];
    for (const [bWf, resStore] of [[baseWfs.main, baseResults], [candWfs.main, candResults]]) {
      const mocks = mkState(resStore);
      for (const [bName, callKey] of seq) {
        let inputJson = {};
        if (/(G Build|B Build)$/.test(bName)) {
          inputJson = { fail: true, errors: ['Fix citation formatting'] };
        }
        const out = runCodeNode(bWf, bName, [{ json: inputJson }], mocks)[0].json;
        resStore[bName] = out;
        if (callKey) {
          resStore[callKey] = { id: 'msg_' + bName.replace(/\s+/g, '_'), content: [{ type: 'text', text: '[' + bName + ' reply]' }] };
        }
      }
    }
    return { baseResults, candResults };
  };

  // 7A: Direct Anthropic
  const ant = evalDebaterSide({ fam: 'anthropic', model: 'claude-opus-4-6', api_model: 'claude-opus-4-6' });
  for (const nm of ['D1 Build','C1 Build','D2 Build','C2 Build','D3 Build','C3 Build','C3G Build','D3B Build','C3B Build','D4 Build','C4 Build','C4G Build','D4B Build','C4B Build']) {
    const resObj = ant.candResults[nm];
    assert(resObj && resObj.call && resObj.call.body, nm + ' missing call.body: ' + JSON.stringify(resObj));
    const nd = candWfs.main.nodes.find(n => n.name === nm.replace(' Build', ' Call anthropic'));
    const sent = nd ? evalN8nExpr(nd.parameters.jsonBody, { $json: resObj }) : resObj.call.body;
    assert.deepStrictEqual(sent.cache_control, { type: 'ephemeral', ttl: '1h' }, nm + ' must carry top-level 1h cache_control');
    const info = assertValidAnthropicRequest(sent, 'T7A:' + nm);
    assert(sent.system.every(b => b.cache_control && b.cache_control.ttl === '1h'), nm + ' system must use 1h');
    if (/^[DC][1-4] Build$/.test(nm)) {
      const lastMsg = sent.messages[sent.messages.length - 1];
      assert(Array.isArray(lastMsg.content) && lastMsg.content[lastMsg.content.length - 1].cache_control, nm + ' must cache final user message (fixing D4/C4 c.length-2 bug)');
      assert.strictEqual(lastMsg.content[lastMsg.content.length - 1].cache_control.ttl, '1h');
      assert(sent.diagnostics && typeof sent.diagnostics.previous_message_id !== 'undefined', nm + ' must preserve diagnostics');
      assert(info.explicitCount <= 3, nm + ' explicit breakpoints must be <= 3 before auto-cache');
    }
  }
  // Confirm base D4 Build missed marking u4 while Candidate marks u4
  const baseD4Msgs = ant.baseResults['D4 Build'].call.body.messages;
  const candD4Msgs = ant.candResults['D4 Build'].call.body.messages;
  assert.strictEqual(typeof baseD4Msgs[baseD4Msgs.length - 1].content, 'string', 'Base D4 should miss marking final message');
  assert(Array.isArray(candD4Msgs[candD4Msgs.length - 1].content), 'Candidate D4 must mark final message');
  assert(candD4Msgs.some((m, idx) => idx < candD4Msgs.length - 1 && Array.isArray(m.content) && m.content.some(b => b.cache_control)),
    'D4 Build __ZH must retain prior cached message breakpoint from D3 for Anthropic');

  // 7B: OpenRouter anthropic/ + REAL D*/C* Call openrouter jsonBody wrapper
  const orAnt = evalDebaterSide({ fam: 'openrouter', model: 'anthropic/claude-opus-4.6', api_model: 'anthropic/claude-opus-4.6' });
  for (const nm of ['D1 Build','C1 Build','D2 Build','C2 Build','D3 Build','C3 Build','C3G Build','D3B Build','C3B Build','D4 Build','C4 Build','C4G Build','D4B Build','C4B Build']) {
    const callName = nm.replace(' Build', ' Call openrouter');
    const httpNd = candWfs.main.nodes.find(n => n.name === callName);
    const wrapped = httpNd ? evalN8nExpr(httpNd.parameters.jsonBody, { $json: orAnt.candResults[nm] }) : orAnt.candResults[nm].call.body;
    assert.strictEqual(wrapped.cache_control, undefined, nm + ' OR must not set top-level cache_control before D* Call openrouter 5m note');
    const allRefs = [];
    for (const m of wrapped.messages) {
      if (Array.isArray(m.content)) m.content.forEach(b => { if (b && b.cache_control) allRefs.push(ttlRank(b.cache_control)); });
    }
    assert(allRefs.length <= 4, nm + ' OR exceeded 4 total breakpoints (' + allRefs.length + ')');
    for (let i = 1; i < allRefs.length; i++) assert(allRefs[i - 1] >= allRefs[i], nm + ' OR TTL ordering violated: ' + JSON.stringify(allRefs));
  }
  const candC3OrMsgs = orAnt.candResults['C3 Build'].call.body.messages;
  assert(Array.isArray(candC3OrMsgs[candC3OrMsgs.length - 1].content), 'Candidate C3 OR must call __mk(msgs, __sb.length)');

  // 7C: Non-Anthropic parity (OpenAI, Gemini, Grok)
  for (const nonAnt of [
    { fam: 'openai', model: 'gpt-5.4-mini', api_model: 'gpt-5.4-mini' },
    { fam: 'gemini', model: 'gemini-3.1-pro-preview', api_model: 'gemini-3.1-pro-preview' },
    { fam: 'grok', model: 'grok-4', api_model: 'grok-4' },
  ]) {
    const cmp = evalDebaterSide(nonAnt);
    for (const nm of ['D1 Build','C1 Build','D2 Build','C2 Build','D3 Build','C3 Build','D4 Build','C4 Build','C3G Build','D4B Build','C4B Build']) {
      assert.deepStrictEqual(cmp.candResults[nm].call.body, cmp.baseResults[nm].call.body,
        'Non-Anthropic parity drifted for ' + nonAnt.fam + ' at ' + nm);
    }
  }
});

test('T8: Real QR Final & QR Follow Final Caching + Downstream Direct Request Integrity', () => {
  const longPad = 'Supporting textual exposition citing John 1:1 and Psalm 23 and Luke 1:35 clearly in detail. '.repeat(28);
  const F = {
    run_token: 'ODV1-QRF',
    cr1: 'Defender CR1 asserts shepherd John 1:1 logos text word for word. ' + longPad,
    cr2: 'Defender CR2 continues with Psalm 23 shepherd exposition. ' + longPad,
    cr3: 'Defender CR3 expands.',
    cr4: 'Defender CR4 closes.',
    gr1: 'Challenger DR1 asserts Luke 1:35 passage in response clearly. ' + longPad,
    gr2: 'Challenger DR2 continues.',
    gr3: 'Challenger DR3 expands.',
    dr3: 'Challenger DR3 alias.',
    dr4: 'Challenger DR4 closes.',
  };
  const seats = {
    defender: { fam: 'anthropic', provider: 'anthropic', model: 'claude-opus-4-6', direct_model: 'claude-opus-4-6' },
    challenger: { fam: 'openrouter', provider: 'openrouter', model: 'anthropic/claude-opus-4.6' },
  };
  const qrCheckItems = [
    { json: { seat: 'j1', retry: false, faults: { defender: [], challenger: [] }, qs: { defender: { round: 'CR1', form: 'MEANING', term: 'logos', quote: 'shepherd John 1:1 logos text' }, challenger: { round: 'DR1', form: 'FIT', verse: 'Luke 1:35', quote: 'asserts Luke 1:35 passage in response' } } } },
    { json: { seat: 'j2', retry: false, faults: { defender: [], challenger: [] }, qs: { defender: { round: 'CR2', form: 'FIT', verse: 'Psalm 23', quote: 'Psalm 23 shepherd exposition' }, challenger: { round: 'DR1', form: 'FIT', verse: 'Luke 1:35', quote: 'Luke 1:35 passage in response clearly' } } } },
    { json: { seat: 'j3', retry: false, faults: { defender: [], challenger: [] }, qs: { defender: { round: 'CR1', form: 'MEANING', term: 'shepherd', quote: 'Defender CR1 asserts shepherd John 1:1' }, challenger: { round: 'DR1', form: 'MEANING', term: 'response', quote: 'Luke 1:35 passage in response clearly' } } } },
  ];
  const baseQrMocks = {
    'Regrade Load': () => ({ isExecuted: false, first: () => ({ json: {} }) }),
    'Regrade Row': () => ({ isExecuted: false, first: () => ({ json: {} }) }),
    'Resolve Seats': () => ({ isExecuted: true, first: () => ({ json: seats }) }),
    'Panel Build': () => ({ isExecuted: true, first: () => ({ json: { judges: [{ api_model: 'claude-opus-4-6' }] } }) }),
    'Final Output': () => ({ isExecuted: true, first: () => ({ json: F }) }),
    'QR Check': () => ({ isExecuted: true, all: () => qrCheckItems, first: () => qrCheckItems[0] }),
  };

  const baseQrItems = runCodeNode(baseWfs.main, 'QR Final', [{ json: {} }], baseQrMocks);
  const candQrItems = runCodeNode(candWfs.main, 'QR Final', [{ json: {} }], baseQrMocks);
  assert(!candQrItems[0].json.qr_skip, 'QR Final returned qr_skip: ' + candQrItems[0].json.qr_skip);
  assert.strictEqual(candQrItems.length, 6, 'Expected 6 passed QR Final items (3 judges x 2 sides)');
  assert.strictEqual(candQrItems.length, baseQrItems.length);

  for (let i = 0; i < candQrItems.length; i++) {
    const bBody = baseQrItems[i].json.body;
    const cBody = candQrItems[i].json.body;
    const baseU = bBody.messages[bBody.messages.length - 1].content;
    const cContent = cBody.messages[cBody.messages.length - 1].content;
    assert(Array.isArray(cContent) && cContent.length === 2, 'QR Final Anthropic/OR Anthropic must split user content into 2 blocks');
    assert.strictEqual(cContent[0].text + cContent[1].text, baseU, 'roundsHead + qTail must be byte-exact to baseU');
    assert(cContent[0].text.startsWith('YOUR ROUNDS IN THIS DEBATE:\n\n'), 'block[0] must start with YOUR ROUNDS header');
    assert(cContent[0].text.length > 2048, 'block[0] must comfortably clear 512 tokens');
    assert.deepStrictEqual(cContent[0].cache_control, { type: 'ephemeral' });
    assert.strictEqual(cContent[1].cache_control, undefined);

    const sibOut = runSiblingPrep(candWfs.direct, PREP_NAMES.direct, {
      fam: candQrItems[i].json.route,
      model: candQrItems[i].json.model,
      stage: candQrItems[i].json.side === 'defender' ? 'qr_answer_d' : 'qr_answer_c',
      conv_id: 'c-qrf',
      body: cBody,
    });
    assertValidAnthropicRequest(sibOut.req_body, 'T8:downstream_' + i);
  }
  // Identical roundsHead shared across all 3 defender calls & across all 3 challenger calls
  const defHeads = candQrItems.filter(x => x.json.side === 'defender').map(x => x.json.body.messages[0].content[0].text);
  assert.strictEqual(new Set(defHeads).size, 1, 'All 3 defender questions must share identical cached roundsHead prefix');

  // Non-Anthropic QR Final control (OpenAI + OpenRouter google/) must remain plain string === baseU
  const nonAntSeats = {
    defender: { fam: 'openai', provider: 'openai', model: 'gpt-5.4' },
    challenger: { fam: 'openrouter', provider: 'openrouter', model: 'google/gemini-2.5-pro' },
  };
  const nonAntMocks = { ...baseQrMocks, 'Resolve Seats': () => ({ isExecuted: true, first: () => ({ json: nonAntSeats }) }) };
  const bNon = runCodeNode(baseWfs.main, 'QR Final', [{ json: {} }], nonAntMocks);
  const cNon = runCodeNode(candWfs.main, 'QR Final', [{ json: {} }], nonAntMocks);
  assert.deepStrictEqual(cNon, bNon, 'QR Final non-Anthropic output must be 100% identical to base');

  // Real QR Follow Final test (3 judges in A matching 3 replies in $input.all())
  const qrFollowAskItems = [
    { json: { i: 0, seat: 'j1', fam: 'anthropic', api_model: 'claude-opus-4-6' } },
    { json: { i: 1, seat: 'j2', fam: 'anthropic', api_model: 'claude-sonnet-4-6' } },
    { json: { i: 2, seat: 'j3', fam: 'openrouter', api_model: 'anthropic/claude-opus-4.6' } },
  ];
  const followRepliesIn = [
    { json: { content: [{ type: 'text', text: '{"defender":"NONE","challenger":{"q":"Q4","open":"Luke 1:35"}}' }] } },
    { json: { content: [{ type: 'text', text: '{"defender":{"q":"Q1","open":"John 1:1 logos text"},"challenger":"NONE"}' }] } },
    { json: { content: [{ type: 'text', text: '{"defender":"NONE","challenger":"NONE"}' }] } },
  ];
  const followMocks = {
    ...baseQrMocks,
    'QR Final': () => ({ isExecuted: true, all: () => candQrItems, first: () => candQrItems[0] }),
    'QR Answer D Done': () => ({ isExecuted: true, first: () => ({ json: { answers: [
      { k: 0, raw: { content: [{ type: 'text', text: 'Answer to Q1.' }] } },
      { k: 2, raw: { content: [{ type: 'text', text: 'Answer to Q3.' }] } },
      { k: 4, raw: { content: [{ type: 'text', text: 'Answer to Q5.' }] } },
    ] } }) }),
    'QR Answer C Done': () => ({ isExecuted: true, first: () => ({ json: { answers: [
      { k: 1, raw: { content: [{ type: 'text', text: 'Answer to Q2.' }] } },
      { k: 3, raw: { content: [{ type: 'text', text: 'Answer to Q4.' }] } },
      { k: 5, raw: { content: [{ type: 'text', text: 'Answer to Q6.' }] } },
    ] } }) }),
    'QR Follow Build': () => ({ isExecuted: true, all: () => qrFollowAskItems, first: () => qrFollowAskItems[0] }),
  };
  const bFol = runCodeNode(baseWfs.main, 'QR Follow Final', followRepliesIn, followMocks);
  const cFol = runCodeNode(candWfs.main, 'QR Follow Final', followRepliesIn, followMocks);
  assert(!cFol[0].json.qr_skip, 'QR Follow Final returned qr_skip: ' + cFol[0].json.qr_skip);
  assert.strictEqual(cFol.length, 2);
  for (let i = 0; i < cFol.length; i++) {
    const bu = bFol[i].json.body.messages[bFol[i].json.body.messages.length - 1].content;
    const cc = cFol[i].json.body.messages[cFol[i].json.body.messages.length - 1].content;
    assert(Array.isArray(cc) && cc.length === 2);
    assert.strictEqual(cc[0].text + cc[1].text, bu, 'QR Follow Final roundsHead + qTail must be byte-exact to baseU');
    assert.deepStrictEqual(cc[0].cache_control, { type: 'ephemeral' });
  }
});

test('T9: Real Early Alternate Build (__carry 1h) -> wf_early_alt -> Alternate Cure Call (wf_cure) 1h Prefix Continuity', () => {
  const eaNode = candWfs.main.nodes.find(n => n.name === 'Early Alternate Build');
  const eaBaseNode = baseWfs.main.nodes.find(n => n.name === 'Early Alternate Build');
  assert(eaNode && eaBaseNode, 'Missing Early Alternate Build');

  const longTranscript = ('[D1] Transcript...\n[C1] Response...\n').repeat(30);
  const rawOrAntBody = {
    model: 'anthropic/claude-opus-4.6',
    messages: [
      { role: 'system', content: 'POSTURE.PROMPT ' + 'judge posture '.repeat(20) },
      { role: 'user', content: longTranscript },
    ],
  };
  const rawGoogleBody = {
    model: 'google/gemini-2.5-pro',
    messages: [
      { role: 'system', content: 'POSTURE.PROMPT' },
      { role: 'user', content: longTranscript },
    ],
  };

  const runCarrySnippet = (code, rawBody, modelName) => {
    const startIdx = code.indexOf("if(/^anthropic\\//i.test(md)");
    const altIdx = code.indexOf("if(/^(?:google|qwen|openai|anthropic)\\//.test(md)");
    const idx = startIdx >= 0 ? startIdx : altIdx;
    assert(idx >= 0, 'Missing __carry pattern in Early Alternate Build');
    const endMarker = "cache_control:{type:'ephemeral'} }]}:m)});}";
    const endIdx = code.indexOf(endMarker, idx);
    assert(endIdx > idx, 'Missing endMarker in __carry');
    const stmt = code.slice(idx, endIdx + endMarker.length);
    const fn = new Function('o', 'md', stmt + '; return o;');
    return fn(JSON.parse(JSON.stringify(rawBody)), modelName);
  };

  const baseEaBody = runCarrySnippet(eaBaseNode.parameters.jsCode, rawOrAntBody, 'anthropic/claude-opus-4.6');
  const candEaBody = runCarrySnippet(eaNode.parameters.jsCode, rawOrAntBody, 'anthropic/claude-opus-4.6');

  // Verify Base vs Candidate Early Alt through wf_early_alt (alt/early envelope!)
  const baseEaOut = runSiblingPrep(baseWfs.early_alt, PREP_NAMES.early_alt, buildSiblingEnvelope('early_alt', {
    fam: 'openrouter', model: 'anthropic/claude-opus-4.6', body: baseEaBody,
  }));
  const candEaOut = runSiblingPrep(candWfs.early_alt, PREP_NAMES.early_alt, buildSiblingEnvelope('early_alt', {
    fam: 'openrouter', model: 'anthropic/claude-opus-4.6', body: candEaBody,
  }));

  assert.strictEqual(baseEaOut.req_body.cache_control, undefined, 'Base OR lacked top-level auto-caching');
  assert.deepStrictEqual(baseEaOut.req_body.messages[1].content[0].cache_control, { type: 'ephemeral' }, 'Base used 5m');
  assert.deepStrictEqual(candEaOut.req_body.cache_control, { type: 'ephemeral', ttl: '1h' });
  assert.deepStrictEqual(candEaOut.req_body.messages[0].content[0].cache_control, { type: 'ephemeral', ttl: '1h' });
  assert.deepStrictEqual(candEaOut.req_body.messages[1].content[0].cache_control, { type: 'ephemeral', ttl: '1h' });

  // Chain into Alternate Cure Call (wf_cure) with assistant draft + cure user turn
  const cureInputBody = {
    model: 'anthropic/claude-opus-4.6',
    messages: candEaOut.req_body.messages.concat([
      { role: 'assistant', content: 'Incomplete draft judgment...' },
      { role: 'user', content: 'Please fix missing VERDICT header.' },
    ]),
  };
  const candCureOut = runSiblingPrep(candWfs.cure, PREP_NAMES.cure, buildSiblingEnvelope('cure', {
    fam: 'openrouter', model: 'anthropic/claude-opus-4.6', body: cureInputBody,
  }));
  assert.deepStrictEqual(candCureOut.req_body.messages[0], candEaOut.req_body.messages[0], 'System block 1h prefix must match Early Alt identically');
  assert.deepStrictEqual(candCureOut.req_body.messages[1], candEaOut.req_body.messages[1], 'User block 1h prefix must match Early Alt identically');
  assert.deepStrictEqual(candCureOut.req_body.cache_control, { type: 'ephemeral', ttl: '1h' });

  // Negative check: non-Anthropic Google OpenRouter model still uses Base 5m behavior unchanged
  const baseGoog = runCarrySnippet(eaBaseNode.parameters.jsCode, rawGoogleBody, 'google/gemini-2.5-pro');
  const candGoog = runCarrySnippet(eaNode.parameters.jsCode, rawGoogleBody, 'google/gemini-2.5-pro');
  assert.deepStrictEqual(candGoog, baseGoog, 'Early Alt non-Anthropic OpenRouter must stay identical');
});

test('T10: End-to-End Sibling Graph Replay Across All 4 Sub-Workflows (wf_ppj, wf_direct, wf_early_alt, wf_cure)', () => {
  const mkResp = rec => {
    if (rec.nodeName.includes('anthropic')) return { id: 'msg_1', content: [{ type: 'text', text: '{"ok":true}' }], usage: { cache_creation_input_tokens: 2000, cache_read_input_tokens: 0 } };
    if (rec.nodeName.includes('gemini')) return { candidates: [{ content: { parts: [{ text: '{"ok":true}' }] }, finishReason: 'STOP' }] };
    return { choices: [{ message: { content: '{"ok":true}' } }] };
  };

  // ppj graph: Anthropic + OpenAI
  const gPpjAnt = runSiblingGraph(candWfs.ppj, buildSiblingEnvelope('ppj', {
    fam: 'anthropic', model: 'claude-opus-4-6',
    body: { system: 'PPJ Sys', messages: [{ role: 'user', content: 'Grade this' }] },
  }), mkResp);
  assert.strictEqual(gPpjAnt.recordedCalls[0].nodeName, 'Call anthropic');
  assertValidAnthropicRequest(gPpjAnt.recordedCalls[0].body, 'T10:ppj:anthropic');

  const gPpjOai = runSiblingGraph(candWfs.ppj, buildSiblingEnvelope('ppj', {
    fam: 'openai', model: 'gpt-5.4',
    body: { messages: [{ role: 'system', content: 'Sys' }, { role: 'user', content: 'Grade' }] },
  }), mkResp);
  assert.strictEqual(gPpjOai.recordedCalls[0].nodeName, 'Call openai');
  assert.strictEqual(gPpjOai.recordedCalls[0].body.cache_control, undefined);

  // direct graph: multi-turn Anthropic & one-shot Synthesis
  const gDirPanel = runSiblingGraph(candWfs.direct, buildSiblingEnvelope('direct', {
    fam: 'anthropic', model: 'claude-opus-4-6', stage: 'panel',
    body: { system: 'Panel sys', messages: [{ role: 'user', content: 'Panel debate' }] },
  }), mkResp);
  assert.strictEqual(gDirPanel.recordedCalls[0].nodeName, 'Direct Call anthropic');
  assertValidAnthropicRequest(gDirPanel.recordedCalls[0].body, 'T10:direct:panel');

  const gDirSyn = runSiblingGraph(candWfs.direct, buildSiblingEnvelope('direct', {
    fam: 'anthropic', model: 'claude-opus-4-6', stage: 'synthesis',
    body: { system: [{ type: 'text', text: 'Syn sys', cache_control: { type: 'ephemeral', ttl: '1h' } }], messages: [{ role: 'user', content: 'Synthesize' }] },
  }), mkResp);
  assert.strictEqual(gDirSyn.recordedCalls[0].nodeName, 'Direct Call anthropic');
  assert.strictEqual(gDirSyn.recordedCalls[0].body.cache_control, undefined);
  assert.strictEqual(collectCacheRefs(gDirSyn.recordedCalls[0].body).length, 0);

  // early_alt graph: Anthropic + Record Early Alternate HTTP mock
  const gEaAnt = runSiblingGraph(candWfs.early_alt, buildSiblingEnvelope('early_alt', {
    fam: 'anthropic', model: 'claude-opus-4-6',
    body: { system: 'EA sys', messages: [{ role: 'user', content: 'Early alt' }] },
  }), mkResp);
  const eaHttp = gEaAnt.recordedCalls.find(c => c.nodeName === 'Early Alt Call anthropic');
  assert(eaHttp, 'early_alt must hit Early Alt Call anthropic');
  assertValidAnthropicRequest(eaHttp.body, 'T10:early_alt:anthropic');

  // cure graph: Anthropic + DeepSeek
  const gCureAnt = runSiblingGraph(candWfs.cure, buildSiblingEnvelope('cure', {
    fam: 'anthropic', model: 'claude-opus-4-6',
    body: { system: 'Cure sys', messages: [{ role: 'user', content: 'Cure call' }] },
  }), mkResp);
  const cureHttp = gCureAnt.recordedCalls.find(c => c.nodeName === 'Cure Call anthropic');
  assert(cureHttp, 'cure must hit Cure Call anthropic');
  assertValidAnthropicRequest(cureHttp.body, 'T10:cure:anthropic');

  const gCureDs = runSiblingGraph(candWfs.cure, buildSiblingEnvelope('cure', {
    fam: 'deepseek', model: 'deepseek-chat',
    body: { messages: [{ role: 'user', content: 'Cure ds' }] },
  }), mkResp);
  assert.strictEqual(gCureDs.recordedCalls[0].nodeName, 'Cure Call deepseek');
  assert.strictEqual(gCureDs.recordedCalls[0].body.cache_control, undefined);
});

console.log(JSON.stringify({
  ok: fail === 0,
  pass,
  fail,
  mode: FORCE_REVERT ? 'force_revert_fallback' : 'default',
  baseModes,
  results,
}, null, 2));

if (fail > 0) process.exit(1);
