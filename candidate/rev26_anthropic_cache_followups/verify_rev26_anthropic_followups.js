'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const vm = require('vm');
const assert = require('assert');

const OUT_DIR = __dirname;
const ROOT = path.resolve(__dirname, '..', '..');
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

  const seq = refs.slice();
  if (body.cache_control) seq.push({ kind: 'top_level', rank: topRank, cc: body.cache_control });
  for (let i = 1; i < seq.length; i++) {
    assert(seq[i - 1].rank >= seq[i].rank,
      label + ': TTL inversion at ' + seq[i - 1].kind + ' (' + JSON.stringify(seq[i - 1].cc) + ') -> ' + seq[i].kind + ' (' + JSON.stringify(seq[i].cc) + ')');
  }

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
    scope.$execution || { id: 'exec-rev26-test', customData: { get: () => undefined, set: () => {} } },
    scope.$input || { first: () => ({ json: scope.$json || {} }), all: () => [{ json: scope.$json || {} }] }
  );
}

function runCodeNode(wf, nodeName, items, nodeMap) {
  const nd = wf.nodes.find(n => n.name === nodeName);
  assert(nd, 'Missing code node: ' + nodeName);
  const $ = name => {
    const val = nodeMap && nodeMap[name];
    if (typeof val === 'function') return val();
    if (val && typeof val === 'object' && ('params' in val || 'first' in val || 'all' in val || 'isExecuted' in val)) return val;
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
    $,
    $input,
    $json: (normItems[0] && normItems[0].json) || {},
    $runIndex: 0,
    $execution: { id: 'exec-rev26-test', customData: { get: () => undefined, set: () => {} } },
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

const CURE_ROUTE_IDX = { deepseek: 0, openai: 1, gemini: 2, grok: 3, mimo: 4, openrouter: 5, anthropic: 7, qwen: 8, meta: 9 };

function buildSiblingEnvelope(sibKey, { fam, model, stage, body, conv_id, run_token, isFum }) {
  const tok = run_token || 'ODV1-R26';
  const cid = conv_id || 'odv1-r26';
  const bodyWithModel = { model: model || 'claude-opus-4-6', ...body };
  if (sibKey === 'ppj') {
    return {
      body: { ppj_provider: fam || 'anthropic', ppj_slot: 1, seat: 'j1', conv_id: cid, run_token: tok, body: bodyWithModel },
    };
  }
  if (sibKey === 'direct') {
    return { fam: fam || 'anthropic', model: model || 'claude-opus-4-6', stage: stage || 'panel', conv_id: cid, cache_key: tok + ':j1', body: bodyWithModel };
  }
  if (sibKey === 'early_alt') {
    return {
      alt: { fam: fam || 'anthropic', api_model: model || 'claude-opus-4-6', seat: 'alt1', body: bodyWithModel },
      early: { run_token: tok, exec: 'ex-r26', alt_seat: 'alt1' },
    };
  }
  if (sibKey === 'cure') {
    const r = CURE_ROUTE_IDX[fam || 'anthropic'];
    assert(r !== undefined, 'Unknown cure route fam: ' + fam);
    const kindKey = isFum ? 'fum' : 'cure';
    return {
      route: r,
      body: bodyWithModel,
      parent_exec: 'ex-r26',
      item: {
        run_token: tok,
        seat: 'j1',
        api_model: model || 'claude-opus-4-6',
        [kindKey]: { fam: fam || 'anthropic', seat: 'j1', model: model || 'claude-opus-4-6' },
      },
    };
  }
  throw new Error('Unknown sibKey: ' + sibKey);
}

function runSiblingGraph(wf, inPayload, httpMock) {
  const trigger = wf.nodes.find(n => n.type === 'n8n-nodes-base.webhook' || n.type === 'n8n-nodes-base.executeWorkflowTrigger');
  assert(trigger, 'Missing trigger in ' + wf.name);
  const queue = [{ nodeName: trigger.name, items: [{ json: inPayload }] }];
  const nodeOutputs = new Map();
  const recordedCalls = [];
  let guard = 0;

  const mkAccessor = () => name => {
    const runs = nodeOutputs.get(name);
    if (!runs || !runs.length) return { isExecuted: false, first: () => ({ json: {} }), all: () => [] };
    const latest = runs[runs.length - 1].flat();
    return { isExecuted: true, first: () => latest[0] || { json: {} }, all: () => latest, item: latest[0] || { json: {} } };
  };

  while (queue.length) {
    assert(++guard < 100, 'Graph loop guard exceeded in ' + wf.name);
    const task = queue.shift();
    const node = wf.nodes.find(n => n.name === task.nodeName);
    assert(node, 'Unknown node: ' + task.nodeName);
    let outPorts = [];

    if (node.type === 'n8n-nodes-base.webhook' || node.type === 'n8n-nodes-base.executeWorkflowTrigger') {
      outPorts = [task.items];
    } else if (node.type === 'n8n-nodes-base.code') {
      const accessor = mkAccessor();
      const $input = { all: () => task.items, first: () => task.items[0] || { json: {} }, item: task.items[0] || { json: {} } };
      const ctx = vm.createContext({
        $: accessor, $input, $json: (task.items[0] && task.items[0].json) || {},
        $runIndex: 0, $execution: { id: 'exec-r26-graph' },
        console: { log: () => {}, warn: () => {}, error: () => {} },
        Buffer, URL, URLSearchParams,
      });
      const res = vm.runInContext('(function(){\n' + node.parameters.jsCode + '\n})', ctx)();
      outPorts = [res.map(x => (x && x.json !== undefined ? x : { json: x }))];
    } else if (node.type === 'n8n-nodes-base.switch') {
      const accessor = mkAccessor();
      const rules = (node.parameters.rules && node.parameters.rules.values) || [];
      const numOut = Number(node.parameters.numberOutputs || rules.length || 10);
      const hasExtra = node.parameters.fallbackOutput === 'extra' || (node.parameters.options && node.parameters.options.fallbackOutput === 'extra');
      if (node.parameters.mode === 'expression' || node.parameters.output !== undefined) {
        outPorts = Array.from({ length: numOut + (hasExtra ? 1 : 0) }, () => []);
        for (const it of task.items) {
          const idx = Number(evalN8nExpr(node.parameters.output, { $json: it.json || {}, $: accessor }));
          if (Number.isInteger(idx) && idx >= 0 && idx < numOut) outPorts[idx].push(it);
          else if (hasExtra) outPorts[numOut].push(it);
        }
      } else {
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
            if (comb === 'and' ? evals.every(Boolean) : evals.some(Boolean)) {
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
      throw new Error('Unsupported node type: ' + node.type);
    }

    if (!nodeOutputs.has(node.name)) nodeOutputs.set(node.name, []);
    nodeOutputs.get(node.name).push(outPorts);
    const conn = (wf.connections[node.name] && wf.connections[node.name].main) || [];
    for (let p = 0; p < outPorts.length; p++) {
      if (!outPorts[p] || !outPorts[p].length) continue;
      for (const edge of (conn[p] || [])) queue.push({ nodeName: edge.node, items: outPorts[p] });
    }
  }
  return { nodeOutputs, recordedCalls };
}

const manifest = JSON.parse(fs.readFileSync(path.join(OUT_DIR, 'manifest_rev26_anthropic_followups.json'), 'utf8'));
const CAND_FILES = { ppj: 'wf_ppj_rev26_candidate.json', direct: 'wf_direct_rev26_candidate.json', early_alt: 'wf_early_alt_rev26_candidate.json', cure: 'wf_cure_rev26_candidate.json' };
const PATCH_FILES = { ppj: 'patch_rev26_ppj.json', direct: 'patch_rev26_direct.json', early_alt: 'patch_rev26_early_alt.json', cure: 'patch_rev26_cure.json' };
const REVERT_FILES = { ppj: 'revert_ppj_rev26.json', direct: 'revert_direct_rev26.json', early_alt: 'revert_early_alt_rev26.json', cure: 'revert_cure_rev26.json' };
const PREP_NAMES = { ppj: 'Prepare PPJ Request', direct: 'Prepare Direct Request', early_alt: 'Prepare Early Alt Request', cure: 'Prepare Cure Request' };

const candWfs = {};
const baseWfs = {};
const patches = {};
const reverts = {};
const baseModes = {};

for (const k of Object.keys(CAND_FILES)) {
  const parsedCand = JSON.parse(fs.readFileSync(path.join(OUT_DIR, CAND_FILES[k]), 'utf8'));
  candWfs[k] = parsedCand.workflow || parsedCand;
  patches[k] = JSON.parse(fs.readFileSync(path.join(OUT_DIR, PATCH_FILES[k]), 'utf8'));
  reverts[k] = JSON.parse(fs.readFileSync(path.join(OUT_DIR, REVERT_FILES[k]), 'utf8'));
  const liveRel = reverts[k].reverts_to && reverts[k].reverts_to.path;
  const liveAbs = liveRel ? path.join(ROOT, liveRel) : null;
  if (!FORCE_REVERT && liveAbs && fs.existsSync(liveAbs)) {
    const lr = JSON.parse(fs.readFileSync(liveAbs, 'utf8'));
    baseWfs[k] = lr.workflow || lr;
    baseModes[k] = 'live_rev25_snapshot';
  } else {
    baseWfs[k] = reconstructBaseFromRevert(candWfs[k], reverts[k]);
    baseModes[k] = 'revert_fallback';
  }
}

let pass = 0, fail = 0;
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
  assert(idx > 0, 'Missing order marker');
  return jsCode.slice(0, idx);
}

test('T1: Sibling Hashes, Helper Byte-Parity across All 4 Workflows, and Exact Scope Isolation', () => {
  for (const [k, mw] of Object.entries(manifest.workflows)) {
    const bc = canonMd5(baseWfs[k]);
    const cc = canonMd5(candWfs[k]);
    assert.strictEqual(bc.md5, mw.base_canon_md5, k + ' base md5 mismatch');
    assert.strictEqual(bc.bytes, mw.base_canon_bytes, k + ' base bytes mismatch');
    assert.strictEqual(cc.md5, mw.cand_canon_md5, k + ' cand md5 mismatch');
    assert.strictEqual(cc.bytes, mw.cand_canon_bytes, k + ' cand bytes mismatch');
    assert.deepStrictEqual(candWfs[k].connections, baseWfs[k].connections, k + ' connections drifted');
    assert.deepStrictEqual(candWfs[k].settings, baseWfs[k].settings, k + ' settings drifted');
    const changed = candWfs[k].nodes.filter(cn => JSON.stringify(cn) !== JSON.stringify(baseWfs[k].nodes.find(x => x.name === cn.name))).map(x => x.name);
    assert.deepStrictEqual(changed, mw.nodes_modified, k + ' modified node mismatch');
  }
  const helpers = Object.keys(CAND_FILES).map(k => ({ k, h: getHelperPrefix(candWfs[k].nodes.find(n => n.name === PREP_NAMES[k]).parameters.jsCode) }));
  for (const { k, h } of helpers) {
    assert.strictEqual(h.length, manifest.sibling_helper_parity.helper_len, k + ' helper len');
    assert.strictEqual(sha256hex(h), manifest.sibling_helper_parity.helper_sha256, k + ' helper sha256');
  }
  return { helperLen: helpers[0].h.length };
});

test('T2: Reversible Revert Round-Trips & Forward Patch Equivalence Across All 4 Siblings', () => {
  for (const [k, mw] of Object.entries(manifest.workflows)) {
    const revWf = reconstructBaseFromRevert(candWfs[k], reverts[k]);
    assert.strictEqual(canonMd5(revWf).md5, mw.base_canon_md5, k + ' revert md5');
    assert.strictEqual(canonMd5(revWf).bytes, mw.base_canon_bytes, k + ' revert bytes');
    const fwdWf = applyPatchOps(revWf, patches[k]);
    assert.strictEqual(canonMd5(fwdWf).md5, mw.cand_canon_md5, k + ' fwd md5');
    assert.strictEqual(canonMd5(fwdWf).bytes, mw.cand_canon_bytes, k + ' fwd bytes');
  }
});

test('T3: Guardrails, Syntax Compile Check across All Sibling Code Nodes, and Manifest Integrity', () => {
  const s1Diff = fs.readFileSync(path.join(OUT_DIR, 's1_verbatim_diffs.md'), 'utf8');
  assert.strictEqual((s1Diff.match(/\u2014/g) || []).length, 0);
  assert.strictEqual((s1Diff.match(/\r/g) || []).length, 0);
  for (const [k, pDoc] of Object.entries(patches)) {
    const txt = pDoc.ops.map(op => op.replacement).join('\n');
    assert.strictEqual((txt.match(/\u2014/g) || []).length, 0, k + ' emDash');
    assert.strictEqual((txt.match(/\r/g) || []).length, 0, k + ' cr');
    assert.strictEqual((txt.match(/\b(reasoning_effort|thinking_budget|thinkingBudget|reasoningEffort|budget_tokens|thinkingConfig)\b/gi) || []).length, 0, k + ' 04.0');
  }
  for (const [fname, meta] of Object.entries(manifest.files)) {
    const buf = fs.readFileSync(path.join(OUT_DIR, fname));
    assert.strictEqual(buf.length, meta.bytes, fname + ' bytes');
    assert.strictEqual(sha256_16(buf.toString('utf8')), meta.sha256_16, fname + ' sha256_16');
  }
  let compiled = 0;
  for (const wf of Object.values(candWfs)) {
    for (const nd of wf.nodes) {
      if (nd.type === 'n8n-nodes-base.code' && nd.parameters && typeof nd.parameters.jsCode === 'string') {
        new AsyncFunction('$input', '$json', '$', '$runIndex', '$execution', nd.parameters.jsCode);
        compiled++;
      }
    }
  }
  return { compiledCodeNodes: compiled };
});

test('T4: Follow-up 1 -- One-Shot vs Terminal Tail vs Multi-Turn Matrix + Prepare Cure Request fum Split', () => {
  const oneShotStages = [
    'synthesis', 'diagnostic', 'accept', 'accept_return',
    'lazy_accept_reserve', 'lazy_accept_early_alt', 'lazy_accept_alt', 'lazy_accept_sj', 'r2_lazy_accept_alt',
    'judge_contradiction', 'close_retry',
  ];
  const terminalTailStages = [
    'late_gate', 'alt_late_gate', 'r2_alt_late_gate', 'fum', 'sj_reask',
    'qr_follow_ask', 'qr_retry_ask', 'qr_answer_d', 'qr_answer_c', 'qr_follow_d', 'qr_follow_c',
    'reread', 'alt_reread', 'r2_alt_reread',
    'je_retry', 'je_resend', 'alt_je', 'alt_je_retry', 'alt_je_resend', 'r2_alt_je', 'r2_alt_je_retry', 'r2_alt_je_resend',
    'enf_retry', 'enf_resend',
  ];
  const multiTurnStages = [
    'd1', 'c1b', 'c3g', 'd4', 'panel', 'panel_reserve', 'early_alt', 'alternate', 'r2_alt:sonnet',
    'single_verdict', 'cure', 'send_back', 'alt_send_back', 'r2_alt_sb', 'gate', 'alt_gate', 'r2_alt_gate', 'qr_ask',
    'enforcer_primer', 'close_primer',
  ];

  // 4a. One-Shot: strips ALL cache_control across direct Anthropic & OpenRouter anthropic/
  for (const st of oneShotStages) {
    const dOut = runSiblingPrep(candWfs.direct, PREP_NAMES.direct, {
      fam: 'anthropic', model: 'claude-opus-4-6', stage: st, conv_id: 'c-1s',
      body: {
        model: 'claude-opus-4-6',
        cache_control: { type: 'ephemeral', ttl: '1h' },
        tools: [{ name: 't', description: 'd', input_schema: { type: 'object' }, cache_control: { type: 'ephemeral', ttl: '1h' } }],
        system: [{ type: 'text', text: 'One-shot SYS', cache_control: { type: 'ephemeral', ttl: '1h' } }],
        messages: [{ role: 'user', content: [{ type: 'text', text: 'U1', cache_control: { type: 'ephemeral', ttl: '1h' } }] }],
      },
    });
    assert.strictEqual(dOut.req_body.cache_control, undefined, st + ': one-shot must omit topCc');
    assert.strictEqual(collectCacheRefs(dOut.req_body).length, 0, st + ': one-shot must have 0 explicit marks');

    const orOut = runSiblingPrep(candWfs.direct, PREP_NAMES.direct, {
      fam: 'openrouter', model: 'anthropic/claude-opus-4.6', stage: st, conv_id: 'c-1s',
      body: {
        model: 'anthropic/claude-opus-4.6',
        cache_control: { type: 'ephemeral', ttl: '1h' },
        system: [{ type: 'text', text: 'One-shot OR SYS', cache_control: { type: 'ephemeral', ttl: '1h' } }],
        messages: [
          { role: 'system', content: 'OR sys string' },
          { role: 'user', content: [{ type: 'text', text: 'U1', cache_control: { type: 'ephemeral' } }] },
        ],
      },
    });
    assert.strictEqual(orOut.req_body.cache_control, undefined, st + ' OR: one-shot must omit topCc');
    assert.strictEqual(collectCacheRefs(orOut.req_body).length, 0, st + ' OR: one-shot must have 0 explicit marks');
  }

  // 4b. Terminal Tail: omits top-level cache_control (no 2x write on tail) while PRESERVING upstream explicit breakpoints (full cache READ hit)
  for (const st of terminalTailStages) {
    const dOut = runSiblingPrep(candWfs.direct, PREP_NAMES.direct, {
      fam: 'anthropic', model: 'claude-opus-4-6', stage: st, conv_id: 'c-tt',
      body: {
        model: 'claude-opus-4-6',
        system: [{ type: 'text', text: 'Judge SYS', cache_control: { type: 'ephemeral', ttl: '1h' } }],
        messages: [
          { role: 'user', content: [{ type: 'text', text: 'DEBATE TRANSCRIPT ...', cache_control: { type: 'ephemeral', ttl: '1h' } }] },
          { role: 'assistant', content: 'Prior turn' },
          { role: 'user', content: 'Final terminal question / gate check.' },
        ],
      },
    });
    assert.strictEqual(dOut.req_body.cache_control, undefined, st + ': terminal tail must omit top-level cache_control');
    assert.deepStrictEqual(dOut.req_body.system[0].cache_control, { type: 'ephemeral', ttl: '1h' }, st + ': must preserve upstream sys 1h');
    assert.deepStrictEqual(dOut.req_body.messages[0].content[0].cache_control, { type: 'ephemeral', ttl: '1h' }, st + ': must preserve upstream u0 1h');
    assert.strictEqual(typeof dOut.req_body.messages[2].content, 'string', st + ': must not add breakpoint to terminal user msg');
    assertValidAnthropicRequest(dOut.req_body, 'T4b:direct:' + st);

    const orOut = runSiblingPrep(candWfs.direct, PREP_NAMES.direct, {
      fam: 'openrouter', model: 'anthropic/claude-opus-4.6', stage: st, conv_id: 'c-tt',
      body: {
        model: 'anthropic/claude-opus-4.6',
        cache_control: { type: 'ephemeral', ttl: '1h' }, // stale upstream top-level MUST be stripped on terminal tail
        messages: [
          { role: 'system', content: [{ type: 'text', text: 'OR Judge SYS', cache_control: { type: 'ephemeral', ttl: '1h' } }] },
          { role: 'user', content: [{ type: 'text', text: 'DEBATE TRANSCRIPT ...', cache_control: { type: 'ephemeral', ttl: '1h' } }] },
          { role: 'assistant', content: 'Prior turn' },
          { role: 'user', content: 'Final terminal turn string '.repeat(30) },
        ],
      },
    });
    assert.strictEqual(orOut.req_body.cache_control, undefined, st + ' OR: terminal tail must delete inherited topCc');
    assert.deepStrictEqual(orOut.req_body.messages[0].content[0].cache_control, { type: 'ephemeral', ttl: '1h' });
    assert.deepStrictEqual(orOut.req_body.messages[1].content[0].cache_control, { type: 'ephemeral', ttl: '1h' });
    assert.strictEqual(typeof orOut.req_body.messages[3].content, 'string', st + ' OR: terminal tail must not stamp new trailing user mark');
    assertValidAnthropicRequest(orOut.req_body, 'T4b:or:' + st);
  }

  // 4b2. Terminal Tail on uncached plain string system/user (WALL-13829 FIX 2: reread / enf_retry without upstream marks) places 1h on last system block while keeping topCc undefined
  const uncachedTt = runSiblingPrep(candWfs.direct, PREP_NAMES.direct, {
    fam: 'anthropic', model: 'claude-opus-4-6', stage: 'reread', conv_id: 'c-rr',
    body: {
      model: 'claude-opus-4-6',
      messages: [{ role: 'system', content: 'Fresh system' }, { role: 'user', content: 'Read this line' }],
    },
  });
  assert.strictEqual(uncachedTt.req_body.cache_control, undefined, 'uncached terminal tail must still omit topCc');
  assert.strictEqual(collectCacheRefs(uncachedTt.req_body).length, 1, 'uncached terminal tail must place 1h on last system block');
  assert.deepStrictEqual(uncachedTt.req_body.system[0].cache_control, { type: 'ephemeral', ttl: '1h' });
  assertValidAnthropicRequest(uncachedTt.req_body, 'T4b2:uncached_tt');

  // 4c. Multi-turn stages retain 1h auto-cache + <= 3 explicit
  for (const st of multiTurnStages) {
    const mOut = runSiblingPrep(candWfs.direct, PREP_NAMES.direct, {
      fam: 'anthropic', model: 'claude-opus-4-6', stage: st, conv_id: 'c-mt',
      body: { model: 'claude-opus-4-6', system: 'Multi SYS', messages: [{ role: 'user', content: 'Multi U' }] },
    });
    assert.deepStrictEqual(mOut.req_body.cache_control, { type: 'ephemeral', ttl: '1h' }, st + ': multi-turn requires topCc 1h');
    assertValidAnthropicRequest(mOut.req_body, 'T4c:' + st);
  }

  // 4d. Prepare Cure Request itemObj.fum -> 'fum' (terminal tail) vs itemObj.cure -> 'cure' (multi-turn)
  for (const [fam, model] of [['anthropic', 'claude-opus-4-6'], ['openrouter', 'anthropic/claude-opus-4.6']]) {
    const sharedCureBody = fam === 'anthropic'
      ? {
          system: [{ type: 'text', text: 'Judge SYS', cache_control: { type: 'ephemeral', ttl: '1h' } }],
          messages: [
            { role: 'user', content: [{ type: 'text', text: 'DEBATE TRANSCRIPT', cache_control: { type: 'ephemeral', ttl: '1h' } }] },
            { role: 'assistant', content: 'Cure answer...' },
            { role: 'user', content: 'FUM follow-up ask.' },
          ],
        }
      : {
          messages: [
            { role: 'system', content: [{ type: 'text', text: 'Judge SYS', cache_control: { type: 'ephemeral', ttl: '1h' } }] },
            { role: 'user', content: [{ type: 'text', text: 'DEBATE TRANSCRIPT', cache_control: { type: 'ephemeral', ttl: '1h' } }] },
            { role: 'assistant', content: 'Cure answer...' },
            { role: 'user', content: 'FUM follow-up ask.' },
          ],
        };
    const cureOut = runSiblingPrep(candWfs.cure, PREP_NAMES.cure, buildSiblingEnvelope('cure', { fam, model, isFum: false, body: sharedCureBody }));
    const fumOut = runSiblingPrep(candWfs.cure, PREP_NAMES.cure, buildSiblingEnvelope('cure', { fam, model, isFum: true, body: sharedCureBody }));
    assert.deepStrictEqual(cureOut.req_body.cache_control, { type: 'ephemeral', ttl: '1h' }, fam + ': item.cure must stay multi-turn 1h auto-cache');
    assert.strictEqual(fumOut.req_body.cache_control, undefined, fam + ': item.fum must route as terminal tail (no topCc)');
    assert.strictEqual(collectCacheRefs(fumOut.req_body).length, 2, fam + ': item.fum must preserve SYS + u0 breakpoints for full READ hit');
    assertValidAnthropicRequest(cureOut.req_body, 'T4d:cure:' + fam);
    assertValidAnthropicRequest(fumOut.req_body, 'T4d:fum:' + fam);
  }
  return { oneShot: oneShotStages.length, terminalTail: terminalTailStages.length, multiTurn: multiTurnStages.length };
});

test('T5: Follow-up 2 -- OpenRouter anthropic/ Top-Level req.system Array & String Normalization Across All 4 Siblings (WALL-13819 Repro)', () => {
  for (const sibKey of ['ppj', 'direct', 'early_alt', 'cure']) {
    const wf = candWfs[sibKey];
    const prep = PREP_NAMES[sibKey];

    // 5a. W1 WALL-13819 exact repro: array o.system with two 5m marks + 4 message 5m marks + inherited cache_control
    const w1Input = {
      cache_control: { type: 'ephemeral', ttl: '1h' },
      system: [
        { type: 'text', text: 'SYS part 1', cache_control: { type: 'ephemeral' } },
        { type: 'text', text: 'SYS part 2', cache_control: { type: 'ephemeral' } },
      ],
      messages: [
        { role: 'user', content: [
          { type: 'text', text: 'B1', cache_control: { type: 'ephemeral' } },
          { type: 'text', text: 'B2', cache_control: { type: 'ephemeral' } },
          { type: 'text', text: 'B3', cache_control: { type: 'ephemeral' } },
          { type: 'text', text: 'B4', cache_control: { type: 'ephemeral' } },
        ] },
      ],
    };
    const r5a = runSiblingPrep(wf, prep, buildSiblingEnvelope(sibKey, {
      fam: 'openrouter', model: 'anthropic/claude-opus-4.6', stage: 'panel', body: w1Input,
    }));
    const v5a = assertValidAnthropicRequest(r5a.req_body, sibKey + ':5a');
    assert.strictEqual(v5a.explicitCount, 3, sibKey + ':5a explicit trimmed to 3 across system+messages');
    assert.strictEqual(v5a.totalBreakpoints, 4, sibKey + ':5a total must be <= 4');
    assert.deepStrictEqual(r5a.req_body.cache_control, { type: 'ephemeral', ttl: '1h' });
    assert(v5a.refs.every(r => r.rank === 2), sibKey + ':5a all kept system & message marks must be promoted to 1h');
    assert.deepStrictEqual(w1Input.system[0].cache_control, { type: 'ephemeral' }, sibKey + ':5a must not mutate caller system');

    // 5b. Plain string o.system on multi-turn OpenRouter anthropic/ -> wrapped to 1h array + counted in marks
    const r5b = runSiblingPrep(wf, prep, buildSiblingEnvelope(sibKey, {
      fam: 'openrouter', model: 'anthropic/claude-opus-4.6', stage: 'panel',
      body: { system: 'Top-level OR system string', messages: [{ role: 'user', content: 'Long message '.repeat(25) }] },
    }));
    const v5b = assertValidAnthropicRequest(r5b.req_body, sibKey + ':5b');
    assert(Array.isArray(r5b.req_body.system) && r5b.req_body.system.length === 1);
    assert.deepStrictEqual(r5b.req_body.system[0].cache_control, { type: 'ephemeral', ttl: '1h' });
    assert.deepStrictEqual(r5b.req_body.cache_control, { type: 'ephemeral', ttl: '1h' });
    assert.strictEqual(v5b.totalBreakpoints, 3);
  }
});

test('T6: Follow-up 3 -- QR Ask -> QR Retry Ask -> QR Follow Ask Share Exact Panel req.system Prefix', () => {
  const PANEL_SYS = 'DEBATE PANEL SYSTEM PROMPT\n\nCommitment 1..8 ... '.repeat(20);
  const PANEL_U0 = 'DEBATE TRANSCRIPT\n\n[CR1]\n...\n[DR4]\n...'.repeat(25);
  const panelJudgeBody = {
    model: 'claude-opus-4-6',
    system: [{ type: 'text', text: PANEL_SYS, cache_control: { type: 'ephemeral', ttl: '1h' } }],
    messages: [{ role: 'user', content: [{ type: 'text', text: PANEL_U0, cache_control: { type: 'ephemeral', ttl: '1h' } }] }],
  };

  // Obtain Panel Judge prepared system
  const panelPrep = runSiblingPrep(candWfs.ppj, PREP_NAMES.ppj, buildSiblingEnvelope('ppj', {
    fam: 'anthropic', model: 'claude-opus-4-6', body: panelJudgeBody,
  }));

  // Build QR Ask body matching QR Ask Build L47 (or live Main QR Ask Build when available)
  let qrAskRawBody = null;
  let qrFollowRawBody = null;
  let usedLiveMain = false;
  const mainRev25Path = path.join(ROOT, 'live_snapshots', 'wf_main_rev25_readback.json');
  if (!FORCE_REVERT && fs.existsSync(mainRev25Path)) {
    const mainWf = JSON.parse(fs.readFileSync(mainRev25Path, 'utf8'));
    const mockF = {
      run_token: 'ODV1-R26-QR', cr1: 'Defender CR1 logos Psalm 23.', cr2: 'CR2', cr3: 'CR3', cr4: 'CR4',
      gr1: 'Challenger DR1 Luke 1:35.', gr2: 'DR2', gr3: 'DR3', dr3: 'DR3', dr4: 'DR4',
    };
    const qrFinalMocks = [
      { json: { judge: 'j1', side: 'defender', round: 'CR1', form: 'MEANING', quote: 'Defender CR1 logos Psalm 23.', question: 'What does "logos" mean?', route: 'anthropic', model: 'claude-opus-4-6' } },
    ];
    const mocks = {
      'Init Seats': () => ({ isExecuted: true, first: () => ({ json: { run_token: 'ODV1-R26-QR', question_trial: true, qr_follow: true } }) }),
      'Regrade Load': () => ({ isExecuted: false, first: () => ({ json: {} }) }),
      'Regrade Row': () => ({ isExecuted: false, first: () => ({ json: {} }) }),
      'Final Output': () => ({ isExecuted: true, first: () => ({ json: mockF }) }),
      'Panel Build': () => ({ isExecuted: true, first: () => ({ json: { run_token: 'ODV1-R26-QR', judges: [
        { seat: 'j1', fam: 'anthropic', api_model: 'claude-opus-4-6', body: JSON.parse(JSON.stringify(panelJudgeBody)) },
        { seat: 'j2', fam: 'anthropic', api_model: 'claude-sonnet-4-6', body: JSON.parse(JSON.stringify(panelJudgeBody)) },
        { seat: 'j3', fam: 'openrouter', api_model: 'google/gemini-2.5-pro', body: { model: 'google/gemini-2.5-pro', messages: [{ role: 'system', content: PANEL_SYS }, { role: 'user', content: PANEL_U0 }] } },
      ] } }) }),
      'QR Final': () => ({ isExecuted: true, all: () => qrFinalMocks, first: () => qrFinalMocks[0] }),
      'QR Answer D Done': () => ({ isExecuted: true, first: () => ({ json: { answers: [{ k: 0, raw: { content: [{ type: 'text', text: 'Answer' }] } }] } }) }),
      'QR Answer C Done': () => ({ isExecuted: true, first: () => ({ json: { answers: [] } }) }),
    };
    const askOut = runCodeNode(mainWf, 'QR Ask Build', [{ json: {} }], mocks);
    const folOut = runCodeNode(mainWf, 'QR Follow Build', [{ json: {} }], mocks);
    assert(!askOut[0].json.qr_skip && !folOut[0].json.qr_skip, 'Live Main QR Ask/Follow Build skipped');
    qrAskRawBody = askOut[0].json.body;
    qrFollowRawBody = folOut[0].json.body;
    usedLiveMain = true;
  } else {
    qrAskRawBody = {
      model: 'claude-opus-4-6',
      system: JSON.parse(JSON.stringify(panelJudgeBody.system)),
      messages: [
        JSON.parse(JSON.stringify(panelJudgeBody.messages[0])),
        { role: 'assistant', content: 'I will not judge yet. I will first put one question to each debater.' },
        { role: 'user', content: '=== QUESTION ROUND - BEFORE YOU JUDGE ===\n...' },
        { role: 'system', content: 'QUESTION ROUND: this reply is only the JSON of two questions. Do not write a judgment.' },
      ],
    };
    qrFollowRawBody = {
      model: 'claude-opus-4-6',
      system: JSON.parse(JSON.stringify(panelJudgeBody.system)),
      messages: [
        { role: 'user', content: [{ type: 'text', text: PANEL_U0 + '\n\n=== QUESTION ROUND ===\n...', cache_control: { type: 'ephemeral', ttl: '1h' } }] },
        { role: 'assistant', content: 'I will not judge yet. I will first decide whether any answer needs a follow-up.' },
        { role: 'user', content: '=== FOLLOW-UP - BEFORE YOU JUDGE ===\n...' },
        { role: 'system', content: 'FOLLOW-UP: this reply is only the JSON of at most two follow-ups. Do not write a judgment.' },
      ],
    };
  }

  // Run QR Ask through Rev 26 Prepare Direct Request
  const qrAskPrep = runSiblingPrep(candWfs.direct, PREP_NAMES.direct, buildSiblingEnvelope('direct', {
    fam: 'anthropic', model: 'claude-opus-4-6', stage: 'qr_ask', body: qrAskRawBody,
  }));
  assert.deepStrictEqual(qrAskPrep.req_body.system, panelPrep.req_body.system, 'QR Ask req.system must be 100% byte-identical to Panel Judges!');
  assert.strictEqual(qrAskPrep.req_body.system.length, 1);
  assert.deepStrictEqual(qrAskPrep.req_body.cache_control, { type: 'ephemeral', ttl: '1h' });
  // Reminder lives in trailing user message block 1 without breaking user[0] cache
  assert.deepStrictEqual(qrAskPrep.req_body.messages[0], panelPrep.req_body.messages[0], 'QR Ask user[0] must preserve Panel u0 1h cache cleanly');
  const askUserContent = qrAskPrep.req_body.messages[2].content;
  assert(Array.isArray(askUserContent) && askUserContent.some(b => b.text.includes('QUESTION ROUND: this reply is only')), 'QR Ask reminder must live in trailing user block');
  assertValidAnthropicRequest(qrAskPrep.req_body, 'T6:qr_ask');

  // Run QR Retry Ask (appends assistant fault + user retry onto qrAskRawBody)
  const qrRetryBody = JSON.parse(JSON.stringify(qrAskRawBody));
  qrRetryBody.messages.push({ role: 'assistant', content: '{"invalid":true}' }, { role: 'user', content: 'Please fix the fault in your question.' });
  const qrRetryPrep = runSiblingPrep(candWfs.direct, PREP_NAMES.direct, buildSiblingEnvelope('direct', {
    fam: 'anthropic', model: 'claude-opus-4-6', stage: 'qr_retry_ask', body: qrRetryBody,
  }));
  assert.strictEqual(qrRetryPrep.req_body.cache_control, undefined, 'qr_retry_ask (terminal tail) must omit topCc');
  assert.deepStrictEqual(qrRetryPrep.req_body.system, panelPrep.req_body.system, 'qr_retry_ask req.system must stay identical to Panel Judges!');
  // Notice reminder stayed attached to messages[2] (same turn as QR Ask!) so messages[0..2] match QR Ask byte-for-byte!
  assert.deepStrictEqual(qrRetryPrep.req_body.messages[0], qrAskPrep.req_body.messages[0]);
  assert.deepStrictEqual(qrRetryPrep.req_body.messages[2], qrAskPrep.req_body.messages[2], 'qr_retry_ask must preserve exact messages[2] (ASK + reminder) prefix from QR Ask');
  assertValidAnthropicRequest(qrRetryPrep.req_body, 'T6:qr_retry_ask');

  // Run QR Follow Ask (isTerminalTail)
  const qrFollowPrep = runSiblingPrep(candWfs.direct, PREP_NAMES.direct, buildSiblingEnvelope('direct', {
    fam: 'anthropic', model: 'claude-opus-4-6', stage: 'qr_follow_ask', body: qrFollowRawBody,
  }));
  assert.strictEqual(qrFollowPrep.req_body.cache_control, undefined, 'qr_follow_ask (terminal tail) must omit topCc');
  assert.deepStrictEqual(qrFollowPrep.req_body.system, panelPrep.req_body.system, 'qr_follow_ask req.system must be 100% byte-identical to Panel Judges!');
  assert.deepStrictEqual(qrFollowPrep.req_body.messages[0].content[0].cache_control, { type: 'ephemeral', ttl: '1h' });
  const folUserContent = qrFollowPrep.req_body.messages[2].content;
  assert(Array.isArray(folUserContent) && folUserContent.some(b => b.text.includes('FOLLOW-UP: this reply is only')), 'QR Follow reminder must live in trailing user block');
  assertValidAnthropicRequest(qrFollowPrep.req_body, 'T6:qr_follow_ask');

  // Edge case: hadBaseSys + trailing assistant (no user at tail) => appends new user message containing extraSys
  const asstEnd = runSiblingPrep(candWfs.direct, PREP_NAMES.direct, buildSiblingEnvelope('direct', {
    fam: 'anthropic', model: 'claude-opus-4-6', stage: 'qr_ask',
    body: { system: 'Base SYS', messages: [{ role: 'user', content: 'Hello' }, { role: 'assistant', content: 'Hi' }, { role: 'system', content: 'Reminder' }] },
  }));
  assert.deepStrictEqual(asstEnd.req_body.system, [{ type: 'text', text: 'Base SYS', cache_control: { type: 'ephemeral', ttl: '1h' } }]);
  assert.strictEqual(asstEnd.req_body.messages[2].role, 'user');
  assert.strictEqual(asstEnd.req_body.messages[2].content, 'Reminder');

  // Edge case: leading role:'system' BEFORE any user when o.system is ALSO set => deferred after user so u0 prefix isn't altered
  const leadSys = runSiblingPrep(candWfs.direct, PREP_NAMES.direct, buildSiblingEnvelope('direct', {
    fam: 'anthropic', model: 'claude-opus-4-6', stage: 'panel',
    body: {
      system: JSON.parse(JSON.stringify(panelJudgeBody.system)),
      messages: [{ role: 'system', content: 'Late note' }, JSON.parse(JSON.stringify(panelJudgeBody.messages[0]))],
    },
  }));
  assert.deepStrictEqual(leadSys.req_body.messages[0].content[0], panelJudgeBody.messages[0].content[0], 'Leading extra system must not mutate user[0] cached block');
  assert.strictEqual(leadSys.req_body.messages[0].content[1].text, 'Late note');
  return { usedLiveMain };
});

test('T7: End-to-End Sibling Graph Replay & Non-Anthropic Zero-Regression Parity vs Rev 25', () => {
  const mkResp = rec => {
    if (rec.nodeName.includes('anthropic')) return { id: 'msg_r26', content: [{ type: 'text', text: '{"ok":true}' }] };
    if (rec.nodeName.includes('gemini')) return { candidates: [{ content: { parts: [{ text: '{"ok":true}' }] }, finishReason: 'STOP' }] };
    return { choices: [{ message: { content: '{"ok":true}' } }] };
  };

  // Non-Anthropic regression check vs Rev 25 base across ALL 4 workflows
  for (const [k, env] of [
    ['ppj', buildSiblingEnvelope('ppj', { fam: 'openai', model: 'gpt-5.4', body: { messages: [{ role: 'system', content: 'S' }, { role: 'user', content: 'U' }] } })],
    ['ppj', buildSiblingEnvelope('ppj', { fam: 'gemini', model: 'gemini-3.1-pro-preview', body: { messages: [{ role: 'system', content: 'S' }, { role: 'user', content: 'U' }] } })],
    ['direct', buildSiblingEnvelope('direct', { fam: 'grok', model: 'grok-4', stage: 'panel', body: { messages: [{ role: 'system', content: 'S' }, { role: 'user', content: 'U' }] } })],
    ['direct', buildSiblingEnvelope('direct', { fam: 'openrouter', model: 'google/gemini-2.5-pro', stage: 'panel', body: { messages: [{ role: 'system', content: 'S' }, { role: 'user', content: 'Long '.repeat(30) }] } })],
    ['early_alt', buildSiblingEnvelope('early_alt', { fam: 'deepseek', model: 'deepseek-chat', body: { messages: [{ role: 'user', content: 'U' }] } })],
    ['cure', buildSiblingEnvelope('cure', { fam: 'openai', model: 'gpt-5.4', isFum: true, body: { messages: [{ role: 'user', content: 'U' }] } })],
  ]) {
    const bOut = runSiblingPrep(baseWfs[k], PREP_NAMES[k], env);
    const cOut = runSiblingPrep(candWfs[k], PREP_NAMES[k], env);
    assert.deepStrictEqual(cOut, bOut, 'Non-Anthropic parity drifted on ' + k + ':' + env.fam);
  }

  // End-to-end graph execution: cure (FUM terminal tail) + direct (late_gate terminal tail & panel multi-turn) + ppj + early_alt
  const gFum = runSiblingGraph(candWfs.cure, buildSiblingEnvelope('cure', {
    fam: 'anthropic', model: 'claude-opus-4-6', isFum: true,
    body: {
      system: [{ type: 'text', text: 'Judge SYS', cache_control: { type: 'ephemeral', ttl: '1h' } }],
      messages: [
        { role: 'user', content: [{ type: 'text', text: 'TRANSCRIPT', cache_control: { type: 'ephemeral', ttl: '1h' } }] },
        { role: 'assistant', content: 'Cure answer' },
        { role: 'user', content: 'FUM ask' },
      ],
    },
  }), mkResp);
  const fumCall = gFum.recordedCalls.find(c => c.nodeName === 'Cure Call anthropic');
  assert(fumCall && fumCall.body.cache_control === undefined, 'cure graph FUM call must omit topCc');
  assertValidAnthropicRequest(fumCall.body, 'T7:graph:fum');

  const gLg = runSiblingGraph(candWfs.direct, buildSiblingEnvelope('direct', {
    fam: 'anthropic', model: 'claude-opus-4-6', stage: 'late_gate',
    body: {
      system: [{ type: 'text', text: 'Judge SYS', cache_control: { type: 'ephemeral', ttl: '1h' } }],
      messages: [
        { role: 'user', content: [{ type: 'text', text: 'TRANSCRIPT', cache_control: { type: 'ephemeral', ttl: '1h' } }] },
        { role: 'assistant', content: 'Gate reply' },
        { role: 'user', content: 'Late gate msg' },
      ],
    },
  }), mkResp);
  const lgCall = gLg.recordedCalls.find(c => c.nodeName === 'Direct Call anthropic');
  assert(lgCall && lgCall.body.cache_control === undefined && collectCacheRefs(lgCall.body).length === 2);

  const gPpj = runSiblingGraph(candWfs.ppj, buildSiblingEnvelope('ppj', {
    fam: 'openrouter', model: 'anthropic/claude-opus-4.6',
    body: {
      system: [{ type: 'text', text: 'SYS array', cache_control: { type: 'ephemeral' } }],
      messages: [{ role: 'user', content: 'Long PPJ '.repeat(30) }],
    },
  }), mkResp);
  const ppjCall = gPpj.recordedCalls.find(c => c.nodeName === 'Call openrouter');
  assert(ppjCall && ppjCall.body.cache_control && ppjCall.body.cache_control.ttl === '1h');
  assertValidAnthropicRequest(ppjCall.body, 'T7:graph:ppj_or');

  const gEa = runSiblingGraph(candWfs.early_alt, buildSiblingEnvelope('early_alt', {
    fam: 'anthropic', model: 'claude-opus-4-6',
    body: { system: 'EA SYS', messages: [{ role: 'user', content: 'Early alt' }] },
  }), mkResp);
  const eaCall = gEa.recordedCalls.find(c => c.nodeName === 'Early Alt Call anthropic');
  assert(eaCall && eaCall.body.cache_control && eaCall.body.cache_control.ttl === '1h');
  assertValidAnthropicRequest(eaCall.body, 'T7:graph:early_alt');

  const gEnfPrimer = runSiblingGraph(candWfs.direct, buildSiblingEnvelope('direct', {
    fam: 'anthropic', model: 'claude-opus-4-6', stage: 'enforcer_primer',
    body: { messages: [{ role: 'system', content: 'EnforcerPrimer SYS' }, { role: 'user', content: 'Item 1 transcript' }] },
  }), mkResp);
  const enfPrimerCall = gEnfPrimer.recordedCalls.find(c => c.nodeName === 'Direct Call anthropic');
  assert(enfPrimerCall && enfPrimerCall.body.cache_control && enfPrimerCall.body.cache_control.ttl === '1h', 'enforcer_primer graph call must carry topCc 1h');
  assertValidAnthropicRequest(enfPrimerCall.body, 'T7:graph:enforcer_primer');

  const gReread = runSiblingGraph(candWfs.direct, buildSiblingEnvelope('direct', {
    fam: 'anthropic', model: 'claude-opus-4-6', stage: 'reread',
    body: { messages: [{ role: 'system', content: 'Reread SYS' }, { role: 'user', content: 'Reread user' }] },
  }), mkResp);
  const rereadCall = gReread.recordedCalls.find(c => c.nodeName === 'Direct Call anthropic');
  assert(rereadCall && rereadCall.body.cache_control === undefined && rereadCall.body.system[0].cache_control.ttl === '1h', 'reread graph call must mark system 1h and omit topCc');
  assertValidAnthropicRequest(rereadCall.body, 'T7:graph:reread');
});

test('T8: WALL-13829 FIX 1 (enforcer_primer/close_primer Multi-Turn 1h) & FIX 2 (Unmarked Terminal Tail 1h System Marker Across All Shapes & Siblings)', () => {
  // 8a. FIX 1: enforcer_primer & close_primer write 1h cache across Direct Anthropic & OpenRouter anthropic/ while judge_contradiction & close_retry remain one-shot
  for (const sibKey of ['direct', 'ppj', 'early_alt', 'cure']) {
    const primerStages = sibKey === 'direct' ? ['enforcer_primer', 'close_primer'] : ['panel'];
    for (const st of primerStages) {
      const antRes = runSiblingPrep(candWfs[sibKey], PREP_NAMES[sibKey], buildSiblingEnvelope(sibKey, {
        fam: 'anthropic', model: 'claude-opus-4-6', stage: st,
        body: {
          messages: [
            { role: 'system', content: 'Enforcer System Prompt' },
            { role: 'user', content: [{ type: 'text', text: 'Rounds prefix', cache_control: { type: 'ephemeral', ttl: '1h' } }] },
          ],
        },
      }));
      assert.deepStrictEqual(antRes.req_body.cache_control, { type: 'ephemeral', ttl: '1h' }, sibKey + ':' + st + ': direct primer must carry topCc 1h');
      assert.deepStrictEqual(antRes.req_body.system[0].cache_control, { type: 'ephemeral', ttl: '1h' }, sibKey + ':' + st + ': direct primer must mark system 1h');
      assert.strictEqual(collectCacheRefs(antRes.req_body).length, 2, sibKey + ':' + st + ': direct primer must keep sys + u0 explicit marks');
      assertValidAnthropicRequest(antRes.req_body, 'T8a:direct:' + sibKey + ':' + st);

      const orRes = runSiblingPrep(candWfs[sibKey], PREP_NAMES[sibKey], buildSiblingEnvelope(sibKey, {
        fam: 'openrouter', model: 'anthropic/claude-opus-4.6', stage: st,
        body: {
          messages: [
            { role: 'system', content: 'OR Enforcer System Prompt' },
            { role: 'user', content: 'Long rounds prefix '.repeat(25) },
          ],
        },
      }));
      assert.deepStrictEqual(orRes.req_body.cache_control, { type: 'ephemeral', ttl: '1h' }, sibKey + ':' + st + ': OR primer must carry topCc 1h');
      assert.deepStrictEqual(orRes.req_body.messages[0].content[0].cache_control, { type: 'ephemeral', ttl: '1h' });
      assertValidAnthropicRequest(orRes.req_body, 'T8a:or:' + sibKey + ':' + st);
    }
  }
  for (const osSt of ['judge_contradiction', 'close_retry']) {
    const res = runSiblingPrep(candWfs.direct, PREP_NAMES.direct, buildSiblingEnvelope('direct', {
      fam: 'anthropic', model: 'claude-opus-4-6', stage: osSt,
      body: { system: [{ type: 'text', text: 'OS Sys', cache_control: { type: 'ephemeral', ttl: '1h' } }], messages: [{ role: 'user', content: 'U' }] },
    }));
    assert.strictEqual(res.req_body.cache_control, undefined);
    assert.strictEqual(collectCacheRefs(res.req_body).length, 0, osSt + ' must remain one-shot');
  }

  // 8b. FIX 2: Unmarked enforcer-shape terminal tails get exactly ONE 1h marker on last system block/message + topCc === undefined across Direct Anthropic & OpenRouter anthropic/
  const unmarkedTtStages = ['reread', 'alt_reread', 'r2_alt_reread', 'je', 'je_retry', 'je_resend', 'alt_je', 'alt_je_retry', 'alt_je_resend', 'r2_alt_je', 'r2_alt_je_retry', 'r2_alt_je_resend', 'enf_retry', 'enf_resend'];
  for (const st of unmarkedTtStages) {
    // Shape 1: OpenAI-style { messages: [{role:'system', content:'...'}, {role:'user', content:'...'}] } (Enforcer/JE/Reread builder output)
    const d1 = runSiblingPrep(candWfs.direct, PREP_NAMES.direct, buildSiblingEnvelope('direct', {
      fam: 'anthropic', model: 'claude-opus-4-6', stage: st,
      body: { messages: [{ role: 'system', content: 'Enforcer/JE SYS' }, { role: 'user', content: 'Rounds + Judge Output' }] },
    }));
    assert.strictEqual(d1.req_body.cache_control, undefined, st + ' direct Shape1: no topCc');
    assert.strictEqual(collectCacheRefs(d1.req_body).length, 1, st + ' direct Shape1: exactly 1 explicit mark');
    assert.deepStrictEqual(d1.req_body.system, [{ type: 'text', text: 'Enforcer/JE SYS', cache_control: { type: 'ephemeral', ttl: '1h' } }]);
    assert.strictEqual(typeof d1.req_body.messages[0].content, 'string', st + ' direct Shape1: user must remain unmarked string');
    assertValidAnthropicRequest(d1.req_body, 'T8b:d1:' + st);

    const or1 = runSiblingPrep(candWfs.direct, PREP_NAMES.direct, buildSiblingEnvelope('direct', {
      fam: 'openrouter', model: 'anthropic/claude-opus-4.6', stage: st,
      body: {
        cache_control: { type: 'ephemeral', ttl: '1h' }, // stale top-level must be stripped AND must not block FIX 2 system mark
        messages: [{ role: 'system', content: 'Enforcer/JE SYS' }, { role: 'user', content: 'Rounds + Judge Output '.repeat(25) }],
      },
    }));
    assert.strictEqual(or1.req_body.cache_control, undefined, st + ' OR Shape1: no topCc');
    assert.strictEqual(collectCacheRefs(or1.req_body).length, 1, st + ' OR Shape1: exactly 1 explicit mark');
    assert.deepStrictEqual(or1.req_body.messages[0], { role: 'system', content: [{ type: 'text', text: 'Enforcer/JE SYS', cache_control: { type: 'ephemeral', ttl: '1h' } }] });
    assert.strictEqual(typeof or1.req_body.messages[1].content, 'string', st + ' OR Shape1: user must remain unmarked string');
    assertValidAnthropicRequest(or1.req_body, 'T8b:or1:' + st);
  }

  // Shape 2 & Shape 3: Plain-string o.system, multi-block o.system array, multi role:'system' messages on OpenRouter, and empty-system graceful fallback
  for (const famCfg of [{ fam: 'anthropic', model: 'claude-opus-4-6' }, { fam: 'openrouter', model: 'anthropic/claude-opus-4.6' }]) {
    const strSys = runSiblingPrep(candWfs.direct, PREP_NAMES.direct, buildSiblingEnvelope('direct', {
      ...famCfg, stage: 'je_retry',
      body: { system: 'Plain string JE SYS', messages: [{ role: 'user', content: 'JE prompt' }] },
    }));
    assert.strictEqual(strSys.req_body.cache_control, undefined);
    assert.strictEqual(collectCacheRefs(strSys.req_body).length, 1);
    assert.deepStrictEqual(strSys.req_body.system, [{ type: 'text', text: 'Plain string JE SYS', cache_control: { type: 'ephemeral', ttl: '1h' } }]);
    assertValidAnthropicRequest(strSys.req_body, 'T8b:strSys:' + famCfg.fam);

    const arrInput = {
      system: [{ type: 'text', text: 'Block 1' }, { type: 'text', text: 'Block 2' }],
      messages: [{ role: 'user', content: 'Unmarked user' }],
    };
    const arrSys = runSiblingPrep(candWfs.direct, PREP_NAMES.direct, buildSiblingEnvelope('direct', {
      ...famCfg, stage: 'enf_resend', body: arrInput,
    }));
    assert.strictEqual(arrSys.req_body.cache_control, undefined);
    assert.strictEqual(collectCacheRefs(arrSys.req_body).length, 1);
    assert.strictEqual(arrSys.req_body.system[0].cache_control, undefined);
    assert.deepStrictEqual(arrSys.req_body.system[1].cache_control, { type: 'ephemeral', ttl: '1h' });
    assert.strictEqual(arrInput.system[1].cache_control, undefined, 'must not mutate caller system array');
    assertValidAnthropicRequest(arrSys.req_body, 'T8b:arrSys:' + famCfg.fam);

    // No system anywhere on terminal tail -> leaves 0 marks cleanly and no topCc
    const noSys = runSiblingPrep(candWfs.direct, PREP_NAMES.direct, buildSiblingEnvelope('direct', {
      ...famCfg, stage: 'reread',
      body: { messages: [{ role: 'user', content: 'User-only reread' }] },
    }));
    assert.strictEqual(noSys.req_body.cache_control, undefined);
    assert.strictEqual(collectCacheRefs(noSys.req_body).length, 0);
    assertValidAnthropicRequest(noSys.req_body, 'T8b:noSys:' + famCfg.fam);
  }

  // Shape 4 (OpenRouter only): Multiple {role:'system'} messages -> marks ONLY the LAST {role:'system'} message
  const orMultiSys = runSiblingPrep(candWfs.direct, PREP_NAMES.direct, buildSiblingEnvelope('direct', {
    fam: 'openrouter', model: 'anthropic/claude-opus-4.6', stage: 'alt_reread',
    body: {
      messages: [
        { role: 'system', content: 'Base Sys 1' },
        { role: 'system', content: [{ type: 'text', text: 'Sys 2A' }, { type: 'text', text: 'Sys 2B' }] },
        { role: 'user', content: 'Reread item' },
      ],
    },
  }));
  assert.strictEqual(orMultiSys.req_body.cache_control, undefined);
  assert.strictEqual(collectCacheRefs(orMultiSys.req_body).length, 1);
  assert.strictEqual(typeof orMultiSys.req_body.messages[0].content, 'string');
  assert.strictEqual(orMultiSys.req_body.messages[1].content[0].cache_control, undefined);
  assert.deepStrictEqual(orMultiSys.req_body.messages[1].content[1].cache_control, { type: 'ephemeral', ttl: '1h' });
  assertValidAnthropicRequest(orMultiSys.req_body, 'T8b:orMultiSys');

  // 8c. Negative controls: terminal tails that ALREADY have ANY upstream mark (even 5m on tools/messages/earlier system) add ZERO extra marks
  const markedCases = [
    // qr_answer_d with plain-string system + 5m on messages[0] -> must keep system UNMARKED
    buildSiblingEnvelope('direct', {
      fam: 'anthropic', model: 'claude-opus-4-6', stage: 'qr_answer_d',
      body: { system: 'Debater SYS', messages: [{ role: 'user', content: [{ type: 'text', text: 'roundsHead', cache_control: { type: 'ephemeral' } }] }, { role: 'user', content: 'Q1' }] },
    }),
    // late_gate with 2-block system where sys[0] has 1h and u0 has 1h -> must NOT mark sys[1]
    buildSiblingEnvelope('direct', {
      fam: 'anthropic', model: 'claude-opus-4-6', stage: 'late_gate',
      body: { system: [{ type: 'text', text: 'S0', cache_control: { type: 'ephemeral', ttl: '1h' } }, { type: 'text', text: 'S1' }], messages: [{ role: 'user', content: [{ type: 'text', text: 'U0', cache_control: { type: 'ephemeral', ttl: '1h' } }] }] },
    }),
    // OR late_gate with 1 upstream mark in tools + plain string system -> must NOT mark system
    buildSiblingEnvelope('direct', {
      fam: 'openrouter', model: 'anthropic/claude-opus-4.6', stage: 'alt_late_gate',
      body: {
        system: 'Judge SYS',
        tools: [{ name: 't', description: 'd', input_schema: { type: 'object' }, cache_control: { type: 'ephemeral' } }],
        messages: [{ role: 'user', content: 'Late gate user' }],
      },
    }),
  ];
  for (let idx = 0; idx < markedCases.length; idx++) {
    const res = runSiblingPrep(candWfs.direct, PREP_NAMES.direct, markedCases[idx]);
    assert.strictEqual(res.req_body.cache_control, undefined, 'T8c negative #' + idx + ': topCc must stay undefined');
    const refs = collectCacheRefs(res.req_body);
    assert.strictEqual(refs.length, idx === 1 ? 2 : 1, 'T8c negative #' + idx + ': must not add extra system mark');
    assertValidAnthropicRequest(res.req_body, 'T8c:neg:' + idx);
  }
});

console.log(JSON.stringify({ ok: fail === 0, pass, fail, mode: FORCE_REVERT ? 'force_revert_fallback' : 'default', baseModes, results }, null, 2));
if (fail > 0) process.exit(1);
