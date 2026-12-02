#!/usr/bin/env node
'use strict';
/**
 * Standalone verification suite for Revision 22A-Siblings (WALL-2024 Early Alternate & ODV1 Cure Call).
 * Runs strictly offline with ZERO scratch/ runtime reads, supporting:
 *   - default mode (verifies against live_snapshots/ baselines if present, or revert fallback)
 *   - --force-revert-fallback (reconstructs baselines strictly from revert_*_rev22a.json)
 *   - clean-worktree isolation (temp dir containing ONLY tools/libcore.js + candidate/rev22_google_continuation_siblings/)
 */
const assert = require('assert');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const C = require('../../tools/libcore');

const FORCE_REVERT = process.argv.includes('--force-revert-fallback');
const DIR = __dirname;
const ROOT = path.resolve(DIR, '../..');

const sha256 = (s) => crypto.createHash('sha256').update(Buffer.from(String(s), 'utf8')).digest('hex');

const results = [];
function check(id, desc, fn) {
  try {
    const info = fn();
    results.push({ id, desc, pass: true, info: info || 'OK' });
    console.log(`[PASS] ${id}: ${desc}${info ? ' -- ' + info : ''}`);
  } catch (err) {
    results.push({ id, desc, pass: false, error: err && err.stack ? err.stack : String(err) });
    console.error(`[FAIL] ${id}: ${desc}\n${err && err.stack ? err.stack : err}`);
  }
}

function evalN8nExpr(rawVal, ctx) {
  if (typeof rawVal !== 'string' || !rawVal.startsWith('={{') || !rawVal.endsWith('}}')) {
    return rawVal;
  }
  const inner = rawVal.slice(3, -2).trim();
  const fn = new Function('$json', '$runIndex', '$', `return (${inner});`);
  return fn(ctx.$json, ctx.$runIndex, ctx.$);
}

function executeWorkflowGraph(wf, { entryNodeName, terminalStopNodes = [], inputItems, httpMock }) {
  const nodeMap = new Map(wf.nodes.map((n) => [n.name, n]));
  const runCounts = new Map();
  const nodeOutputs = new Map();
  const recordedCalls = [];
  const terminalOutputs = {};

  const makeAccessor = (currentItems = []) => (nodeName) => ({
    first() {
      const runs = nodeOutputs.get(nodeName);
      if (!runs || !runs.length || !runs[0] || !runs[0][0] || !runs[0][0].length) {
        throw new Error(`$('${nodeName}').first() has no output`);
      }
      return runs[0][0][0];
    },
    all(port = 0, runIndex = undefined) {
      const runs = nodeOutputs.get(nodeName);
      if (!runs || !runs.length) {
        throw new Error(`$('${nodeName}').all() has no runs`);
      }
      const rIdx = typeof runIndex === 'number' ? runIndex : (runs.length - 1);
      const runPorts = runs[rIdx];
      if (!runPorts) {
        throw new Error(`$('${nodeName}').all(${port}, ${rIdx}) run index missing`);
      }
      return runPorts[port] || [];
    },
    itemMatching(i) {
      const runs = nodeOutputs.get(nodeName);
      if (!runs || !runs.length) throw new Error(`No paired item for ${nodeName}[${i}]`);
      const arr = runs[runs.length - 1][0] || [];
      const cur = currentItems[i];
      const pi = cur && cur.pairedItem && typeof cur.pairedItem.item === 'number' ? cur.pairedItem.item : null;
      if (pi !== null) {
        if (!arr[pi]) throw new Error(`Invalid pairedItem ${pi} for ${nodeName}`);
        return arr[pi];
      }
      if (arr.length > 1) {
        throw new Error(`Multiple items in ${nodeName} without explicit pairedItem link`);
      }
      if (!arr[i]) throw new Error(`Missing item ${i} in ${nodeName}`);
      return arr[i];
    }
  });

  const queue = [{ nodeName: entryNodeName, items: inputItems }];
  let steps = 0;
  const MAX_STEPS = 50;

  while (queue.length > 0) {
    steps += 1;
    assert(steps <= MAX_STEPS, `Workflow graph exceeded ${MAX_STEPS} execution steps`);
    const task = queue.shift();
    const node = nodeMap.get(task.nodeName);
    assert(node, `Unknown node in graph: ${task.nodeName}`);

    if (terminalStopNodes.includes(node.name)) {
      terminalOutputs[node.name] = terminalOutputs[node.name] || [];
      terminalOutputs[node.name].push(task.items);
      continue;
    }

    const runIdx = runCounts.get(node.name) || 0;
    runCounts.set(node.name, runIdx + 1);

    let outPorts = [[]];
    const accessorForTask = makeAccessor(task.items);

    if (node.type === 'n8n-nodes-base.webhook' || node.type === 'n8n-nodes-base.executeWorkflowTrigger') {
      outPorts = [task.items];
    } else if (node.type === 'n8n-nodes-base.code') {
      const fn = new Function('$input', '$json', '$', '$runIndex', node.parameters.jsCode);
      const $input = { all: () => task.items };
      const $json = task.items[0] ? task.items[0].json : undefined;
      const res = fn($input, $json, accessorForTask, runIdx);
      const normRes = Array.isArray(res) ? res : (res ? [res] : []);
      outPorts = [normRes.map((x) => (x && typeof x === 'object' && 'json' in x ? x : { json: x }))];
    } else if (node.type === 'n8n-nodes-base.switch') {
      const numOut = Number(node.parameters.numberOutputs || 1);
      const hasExtra = node.parameters.fallbackOutput === 'extra';
      const totalPorts = numOut + (hasExtra ? 1 : 0);
      outPorts = Array.from({ length: totalPorts }, () => []);
      for (const it of task.items) {
        const idx = evalN8nExpr(node.parameters.output, {
          $json: it.json || {},
          $runIndex: runIdx,
          $: accessorForTask
        });
        const n = Number(idx);
        if (Number.isInteger(n) && n >= 0 && n < numOut) {
          outPorts[n].push(it);
        } else if (hasExtra) {
          outPorts[numOut].push(it);
        }
      }
    } else if (node.type === 'n8n-nodes-base.if') {
      const trueItems = [];
      const falseItems = [];
      const conds = (node.parameters.conditions && node.parameters.conditions.conditions) || [];
      const combinator = (node.parameters.conditions && node.parameters.conditions.combinator) || 'and';
      for (const it of task.items) {
        const evals = conds.map((c) => {
          const left = evalN8nExpr(c.leftValue, {
            $json: it.json || {},
            $runIndex: runIdx,
            $: accessorForTask
          });
          const op = c.operator && c.operator.operation;
          if (op === 'true') return Boolean(left) === true;
          if (op === 'false') return Boolean(left) === false;
          throw new Error(`Unsupported IF op: ${op}`);
        });
        const pass = combinator === 'and' ? evals.every(Boolean) : evals.some(Boolean);
        (pass ? trueItems : falseItems).push(it);
      }
      outPorts = [trueItems, falseItems];
    } else if (node.type === 'n8n-nodes-base.httpRequest') {
      const outItems = [];
      for (let i = 0; i < task.items.length; i++) {
        const it = task.items[i];
        const url = evalN8nExpr(node.parameters.url, { $json: it.json || {}, $runIndex: runIdx, $: accessorForTask });
        const body = evalN8nExpr(node.parameters.jsonBody, { $json: it.json || {}, $runIndex: runIdx, $: accessorForTask });
        const callRec = { nodeName: node.name, runIdx, itemIdx: i, url, body: JSON.parse(JSON.stringify(body)), itemJson: it.json };
        recordedCalls.push(callRec);
        const resp = httpMock(callRec);
        outItems.push({ json: resp, ...(it.pairedItem !== undefined ? { pairedItem: it.pairedItem } : {}) });
      }
      outPorts = [outItems];
    } else {
      throw new Error(`Unsupported node type: ${node.type}`);
    }

    if (!nodeOutputs.has(node.name)) nodeOutputs.set(node.name, []);
    nodeOutputs.get(node.name).push(outPorts);

    const conn = (wf.connections[node.name] && wf.connections[node.name].main) || [];
    for (let p = 0; p < outPorts.length; p++) {
      const itemsOnPort = outPorts[p];
      if (!itemsOnPort || !itemsOnPort.length) continue;
      const targets = conn[p] || [];
      for (const edge of targets) {
        queue.push({ nodeName: edge.node, items: itemsOnPort });
      }
    }
  }

  return { runCounts, nodeOutputs, recordedCalls, terminalOutputs };
}

function reconstructBaseFromRevert(candWf, revertDoc) {
  const w = JSON.parse(JSON.stringify(candWf));
  const addedSet = new Set(revertDoc.added_nodes || []);
  w.nodes = w.nodes.filter((n) => !addedSet.has(n.name));
  for (const mod of (revertDoc.modified_nodes || [])) {
    const nd = w.nodes.find((n) => n.name === mod.node);
    assert(nd, `Revert missing modified node ${mod.node}`);
    assert.strictEqual(sha256(nd.parameters.jsCode), mod.cand_sha256, `Cand jsCode sha256 mismatch on ${mod.node}`);
    nd.parameters.jsCode = mod.base_jsCode;
    assert.strictEqual(sha256(nd.parameters.jsCode), mod.base_sha256, `Restored jsCode sha256 mismatch on ${mod.node}`);
  }
  for (const added of addedSet) {
    delete w.connections[added];
  }
  for (const [nodeName, connObj] of Object.entries(revertDoc.modified_connections || {})) {
    w.connections[nodeName] = JSON.parse(JSON.stringify(connObj));
  }
  return w;
}

const manifest = JSON.parse(fs.readFileSync(path.join(DIR, 'manifest_rev22a_siblings.json'), 'utf8'));
const eaRaw = fs.readFileSync(path.join(DIR, 'wf_early_alt_rev22a_candidate.json'), 'utf8');
const cureRaw = fs.readFileSync(path.join(DIR, 'wf_cure_rev22a_candidate.json'), 'utf8');
const eaCand = C.loadWorkflow(eaRaw).wf;
const cureCand = C.loadWorkflow(cureRaw).wf;
const revertEa = JSON.parse(fs.readFileSync(path.join(DIR, 'revert_early_alt_rev22a.json'), 'utf8'));
const revertCure = JSON.parse(fs.readFileSync(path.join(DIR, 'revert_cure_rev22a.json'), 'utf8'));
const fixture = JSON.parse(fs.readFileSync(path.join(DIR, 'replay_data/siblings_continuation_fixture.json'), 'utf8'));

function loadBaseWorkflow(diskRelPath, candWf, revertDoc) {
  const full = path.join(ROOT, diskRelPath);
  if (!FORCE_REVERT && fs.existsSync(full)) {
    const raw = fs.readFileSync(full, 'utf8');
    assert.strictEqual(sha256(raw), revertDoc.base_file_sha256, `Base file sha256 mismatch on ${diskRelPath}`);
    return { mode: 'disk', wf: C.loadWorkflow(raw).wf };
  }
  const reconstructed = reconstructBaseFromRevert(candWf, revertDoc);
  assert.deepStrictEqual(reconstructed.nodes, revertDoc.base_nodes, `Revert nodes mismatch for ${candWf.name}`);
  assert.deepStrictEqual(reconstructed.connections, revertDoc.base_connections, `Revert connections mismatch for ${candWf.name}`);
  return { mode: 'revert_fallback', wf: reconstructed };
}

const eaBaseInfo = loadBaseWorkflow('live_snapshots/wf_early_alt_rev14_readback.json', eaCand, revertEa);
const cureBaseInfo = loadBaseWorkflow('live_snapshots/wf_cure_rev19_readback.json', cureCand, revertCure);
const eaBase = eaBaseInfo.wf;
const cureBase = cureBaseInfo.wf;

function assertZero04Keys(obj, pathStr = 'req_body') {
  if (!obj || typeof obj !== 'object') return;
  const bad = new Set(['reasoning', 'effort', 'reasoning_effort', 'thinking', 'thinkingConfig', 'thinkingBudget', 'thinking_budget', 'budget_tokens']);
  for (const [k, v] of Object.entries(obj)) {
    assert(!bad.has(k), `Forbidden 04.0 key "${k}" leaked at ${pathStr}`);
    if (v && typeof v === 'object') assertZero04Keys(v, `${pathStr}.${k}`);
  }
}

// ==================== T0.1 ====================
check('T0.1', 'Artifacts, SHAs, 04.0/S3/CR/em-dash hygiene, AST compile & byte-exact revert reconstruction', () => {
  assert.strictEqual(manifest.strictly_offline, true);
  assert.deepStrictEqual(manifest.loop_limits, { max_hops: 4, max_out_tokens: 262144 });

  const diffText = fs.readFileSync(path.join(DIR, 's1_verbatim_diffs.md'), 'utf8');
  assert(!/\r/.test(diffText) && !/\u2014/.test(diffText), 'CR or U+2014 in s1_verbatim_diffs.md');
  assert(diffText.includes("frRaw === 'CONTINUATION'") && diffText.includes('delete rawIt._gem_continue;'));

  assert.strictEqual(sha256(eaRaw), revertEa.cand_file_sha256, 'Early Alternate candidate sha256 mismatch');
  assert.strictEqual(sha256(cureRaw), revertCure.cand_file_sha256, 'Cure Call candidate sha256 mismatch');

  // Verify shared added node SHAs match manifest & are identical across both workflows
  const eaPrep = eaCand.nodes.find((n) => n.name === 'Gemini Hop Prep').parameters.jsCode;
  const curePrep = cureCand.nodes.find((n) => n.name === 'Gemini Hop Prep').parameters.jsCode;
  const eaCollect = eaCand.nodes.find((n) => n.name === 'Gemini Hop Collect').parameters.jsCode;
  const cureCollect = cureCand.nodes.find((n) => n.name === 'Gemini Hop Collect').parameters.jsCode;
  assert.strictEqual(eaPrep, curePrep);
  assert.strictEqual(eaCollect, cureCollect);
  assert.strictEqual(sha256(eaPrep), manifest.shared_added_nodes['Gemini Hop Prep'].sha256);
  assert.strictEqual(sha256(eaCollect), manifest.shared_added_nodes['Gemini Hop Collect'].sha256);

  // Verify byte-exact revert round-trip
  const revEa = reconstructBaseFromRevert(eaCand, revertEa);
  const revCure = reconstructBaseFromRevert(cureCand, revertCure);
  assert.deepStrictEqual(revEa.nodes, revertEa.base_nodes);
  assert.deepStrictEqual(revEa.connections, revertEa.base_connections);
  assert.deepStrictEqual(revCure.nodes, revertCure.base_nodes);
  assert.deepStrictEqual(revCure.connections, revertCure.base_connections);
  if (eaBaseInfo.mode === 'disk') {
    assert.deepStrictEqual(revEa.nodes, eaBase.nodes);
    assert.deepStrictEqual(revEa.connections, eaBase.connections);
    assert.deepStrictEqual(revCure.nodes, cureBase.nodes);
    assert.deepStrictEqual(revCure.connections, cureBase.connections);
  }

  const modelLiteralRe = /(?:gpt-|claude-|grok-|qwen-|deepseek-|gemini-|mistral-|llama-|mimo-|muse-spark)/i;
  const key04Re = /\b(?:reasoning_effort|thinking_level|budget_tokens|thinkingBudget|thinkingConfig)\b/i;
  for (const [label, wf] of [['EarlyAlt', eaCand], ['CureCall', cureCand]]) {
    for (const nd of wf.nodes) {
      if (nd.type === 'n8n-nodes-base.code') {
        const src = nd.parameters.jsCode || '';
        assert(!/\r/.test(src), `CR in ${label}:${nd.name}`);
        assert(!/\u2014/.test(src), `U+2014 in ${label}:${nd.name}`);
        assert.strictEqual(C.compileCheck(src, `${label}:${nd.name}`), null, `Compile error in ${label}:${nd.name}`);
        if (nd.name === 'Gemini Hop Prep' || nd.name === 'Gemini Hop Collect') {
          assert(!modelLiteralRe.test(src), `S3 model literal violation in ${label}:${nd.name}`);
          assert(!key04Re.test(src), `04.0 key in ${label}:${nd.name}`);
        }
      }
    }
  }
  return `base_mode=${eaBaseInfo.mode}/${cureBaseInfo.mode} revert_exact=true`;
});

// ==================== T0.2 ====================
check('T0.2', 'Graph wiring, Switch/IF/HTTP configs, preserved Call gemini credentials & unchanged non-Gemini nodes', () => {
  for (const [label, cand, base, httpName, routeName, outName] of [
    ['EarlyAlt', eaCand, eaBase, 'Early Alt Call gemini', 'Early Alt Route', 'Normalize Early Alt Response'],
    ['CureCall', cureCand, cureBase, 'Cure Call gemini', 'Cure Call Route', 'Normalize Cure Response']
  ]) {
    assert.strictEqual(cand.nodes.length, base.nodes.length + 3);
    const idSet = new Set(cand.nodes.map((n) => n.id));
    assert.strictEqual(idSet.size, cand.nodes.length, `${label} duplicate node IDs`);

    const nodeSet = new Set(cand.nodes.map((n) => n.name));
    for (const [src, conn] of Object.entries(cand.connections)) {
      assert(nodeSet.has(src), `${label} orphan source ${src}`);
      for (const br of (conn.main || [])) {
        for (const e of (br || [])) assert(nodeSet.has(e.node), `${label} dangling edge ${src} -> ${e.node}`);
      }
    }

    assert.strictEqual(cand.connections[routeName].main[2][0].node, 'Gemini Hop Prep');
    assert.strictEqual(cand.connections['Gemini Hop Prep'].main[0][0].node, httpName);
    assert.strictEqual(cand.connections[httpName].main[0][0].node, 'Gemini Hop Collect');
    assert.strictEqual(cand.connections['Gemini Hop Collect'].main[0][0].node, 'Gemini Continue?');
    assert.strictEqual(cand.connections['Gemini Continue?'].main[0][0].node, 'Gemini Hop Prep');
    assert.strictEqual(cand.connections['Gemini Continue?'].main[1][0].node, outName);

    const candHttp = cand.nodes.find((n) => n.name === httpName);
    const baseHttp = base.nodes.find((n) => n.name === httpName);
    assert.deepStrictEqual(candHttp, baseHttp, `${label} ${httpName} mutated`);
  }
  // Early Alternate Shape & Cure Skip/ProviderRemoved untouched
  assert.deepStrictEqual(
    eaCand.nodes.find((n) => n.name === 'Early Alternate Shape'),
    eaBase.nodes.find((n) => n.name === 'Early Alternate Shape')
  );
  assert.deepStrictEqual(
    cureCand.nodes.find((n) => n.name === 'Skip Return'),
    cureBase.nodes.find((n) => n.name === 'Skip Return')
  );
  assert.deepStrictEqual(
    cureCand.nodes.find((n) => n.name === 'Provider Removed Stop'),
    cureBase.nodes.find((n) => n.name === 'Provider Removed Stop')
  );
  return 'EarlyAlt=15->18 CureCall=15->18 untouched_nodes_verified=true';
});

function makeEarlyAltInput(overrides = {}) {
  return [{
    json: {
      alt: {
        fam: overrides.fam || 'google',
        api_model: overrides.model || 'gemini-2.5-pro',
        pool_seat: overrides.alt_seat || 'neon',
        body_sent: overrides.body_sent || {
          systemInstruction: { parts: [{ text: 'Evaluate the debate record and output strict JSON.' }] },
          contents: [{ role: 'user', parts: [{ text: overrides.promptText || 'Judge all links.' }] }],
          generationConfig: {
            maxOutputTokens: 131072,
            responseMimeType: 'application/json',
            // Inject forbidden 04.0 key to test Prepare Early Alt Request stripping before Hop 1
            thinkingConfig: { thinkingBudget: 8192 }
          }
        }
      },
      early: {
        run_token: overrides.run_token || 'ODV1-44407-ea',
        seat_for: overrides.seat_for || 'neon',
        alt_seat: overrides.alt_seat || 'neon_alt',
        api_model: overrides.model || 'gemini-2.5-pro',
        payload_sha: overrides.payload_sha || 'sha-ea-001',
        exec: overrides.exec || '99100'
      }
    }
  }];
}

function makeCureInput(overrides = {}) {
  return [{
    json: {
      route: overrides.route != null ? overrides.route : 2,
      parent_exec: overrides.parent_exec || '99200',
      body: overrides.body || {
        systemInstruction: { parts: [{ text: 'Cure missing citations.' }] },
        contents: [{ role: 'user', parts: [{ text: overrides.promptText || 'Respond with corrected lines.' }] }],
        generationConfig: {
          maxOutputTokens: 131072,
          thinkingConfig: { thinkingBudget: 4096 }
        }
      },
      item: overrides.item || {
        run_token: 'ODV1-44407-cure',
        seat: 'neon',
        api_model: overrides.model || 'gemini-2.5-pro',
        cure: { seat: 'neon', run_token: 'ODV1-44407-cure', api_model: overrides.model || 'gemini-2.5-pro' }
      }
    }
  }];
}

// ==================== T1.1 ====================
check('T1.1', 'Early Alternate BEFORE/AFTER Run 44407 ppj_309 2-hop recovery + req.__early & Record Early Alternate shape', () => {
  const hop1 = JSON.parse(JSON.stringify(fixture.ppj_309_gemini_hop1_continuation));
  hop1.cost_usd = 0.025;
  const hop2Suffix = ' ... completed early alternate judgment."}';
  const hop2 = {
    candidates: [{
      content: { role: 'model', parts: [{ thought: true, text: 'Internal hop2.' }, { text: hop2Suffix }] },
      finishReason: 'STOP',
      index: 0
    }],
    usageMetadata: {
      promptTokenCount: 80759,
      candidatesTokenCount: 420,
      thoughtsTokenCount: 900,
      cachedContentTokenCount: 40000,
      totalTokenCount: 82079
    },
    cost_usd: 0.015,
    modelVersion: hop1.modelVersion,
    model: hop1.model
  };

  // BEFORE (Rev 14): 1 hop truncates at 29348 AND mislabels finish_reason='continuation'
  const beforeRun = executeWorkflowGraph(eaBase, {
    entryNodeName: 'Early Alternate In',
    terminalStopNodes: ['Record Early Alternate'],
    inputItems: makeEarlyAltInput(),
    httpMock: () => hop1
  });
  const beforeRec = beforeRun.terminalOutputs['Record Early Alternate'][0][0].json;
  assert.strictEqual(beforeRun.recordedCalls.length, 1);
  assert.strictEqual(beforeRec.p_reply.choices[0].message.content.length, 29348);
  assert.strictEqual(beforeRec.p_reply.choices[0].finish_reason, 'continuation');

  // AFTER (Rev 22A): 2 hops recover full response, preserve __early -> p_run_token/p_seat_for/etc.
  const afterRun = executeWorkflowGraph(eaCand, {
    entryNodeName: 'Early Alternate In',
    terminalStopNodes: ['Record Early Alternate'],
    inputItems: makeEarlyAltInput(),
    httpMock: ({ runIdx }) => (runIdx === 0 ? hop1 : hop2)
  });
  assert.strictEqual(afterRun.recordedCalls.length, 2);
  const [req1, req2] = afterRun.recordedCalls;
  assertZero04Keys(req1.body, 'ea.hop1');
  assertZero04Keys(req2.body, 'ea.hop2');
  assert.deepStrictEqual(req2.body.contents, req1.body.contents);
  assert.deepStrictEqual(req2.body.generationConfig, req1.body.generationConfig);
  assert.strictEqual(req2.body.continuationToken, hop1.candidates[0].continuationToken);

  const afterRec = afterRun.terminalOutputs['Record Early Alternate'][0][0].json;
  assert.strictEqual(afterRec.p_run_token, 'ODV1-44407-ea');
  assert.strictEqual(afterRec.p_seat_for, 'neon');
  assert.strictEqual(afterRec.p_alt_seat, 'neon_alt');
  assert.strictEqual(afterRec.p_api_model, 'gemini-2.5-pro');
  assert.strictEqual(afterRec.p_payload_sha, 'sha-ea-001');
  assert.strictEqual(afterRec.p_error, null);
  assert(!('_gem_continue' in afterRec.p_reply), '_gem_continue leaked into Early Alternate p_reply');
  assert(!('__early' in afterRec.p_reply), '__early leaked into p_reply');
  assert.strictEqual(afterRec.p_reply.choices[0].finish_reason, 'stop');
  assert.strictEqual(afterRec.p_reply.choices[0].message.content.length, 29348 + hop2Suffix.length);
  assert.strictEqual(afterRec.p_reply.usageMetadata.candidatesTokenCount, 8197 + 420);
  assert.strictEqual(afterRec.p_reply.usageMetadata.thoughtsTokenCount, 57339 + 900);
  assert.strictEqual(afterRec.p_reply.cost_usd, 0.04);
  assert.strictEqual(afterRec.p_reply.long_decode.hops, 2);
  return `before=29348(continuation) -> after=${afterRec.p_reply.choices[0].message.content.length}(stop) hops=2 cost=0.04`;
});

// ==================== T1.2 ====================
check('T1.2', 'Early Alternate 3-item multi-hop Gemini batch (__early prepList[i] order) + caps + FIX 1 + err + ppj_310 passthrough', () => {
  const batchInputs = [
    makeEarlyAltInput({ promptText: 'EA0', run_token: 'rt0', alt_seat: 'alt0', payload_sha: 'sha0' })[0],
    makeEarlyAltInput({ promptText: 'EA1', run_token: 'rt1', alt_seat: 'alt1', payload_sha: 'sha1' })[0],
    makeEarlyAltInput({ promptText: 'EA2', run_token: 'rt2', alt_seat: 'alt2', payload_sha: 'sha2' })[0]
  ];
  const batchRun = executeWorkflowGraph(eaCand, {
    entryNodeName: 'Early Alternate In',
    terminalStopNodes: ['Record Early Alternate'],
    inputItems: batchInputs,
    httpMock: ({ body }) => {
      const p = body.contents[0].parts[0].text;
      const tok = body.continuationToken || '';
      if (p === 'EA0') {
        return { candidates: [{ content: { role: 'model', parts: [{ text: '{"i":0}' }] }, finishReason: 'STOP' }], usageMetadata: { promptTokenCount: 10, candidatesTokenCount: 5, totalTokenCount: 15 } };
      }
      if (p === 'EA1') {
        return tok === ''
          ? { candidates: [{ content: { role: 'model', parts: [{ text: '{"i":' }] }, finishReason: 'CONTINUATION', continuationToken: 'ea-t1' }], usageMetadata: { promptTokenCount: 20, candidatesTokenCount: 10, totalTokenCount: 30 } }
          : { candidates: [{ content: { role: 'model', parts: [{ text: '1}' }] }, finishReason: 'STOP' }], usageMetadata: { promptTokenCount: 20, candidatesTokenCount: 15, totalTokenCount: 35 } };
      }
      if (p === 'EA2') {
        if (!tok) return { candidates: [{ content: { role: 'model', parts: [{ text: '{"' }] }, finishReason: 'CONTINUATION', continuationToken: 'ea-t2a' }], usageMetadata: { promptTokenCount: 30, candidatesTokenCount: 10, totalTokenCount: 40 } };
        if (tok === 'ea-t2a') return { candidates: [{ content: { role: 'model', parts: [{ text: 'i":' }] }, finishReason: 'CONTINUATION', continuationToken: 'ea-t2b' }], usageMetadata: { promptTokenCount: 30, candidatesTokenCount: 20, totalTokenCount: 50 } };
        return { candidates: [{ content: { role: 'model', parts: [{ text: '2}' }] }, finishReason: 'STOP' }], usageMetadata: { promptTokenCount: 30, candidatesTokenCount: 30, totalTokenCount: 60 } };
      }
      throw new Error(`Unexpected prompt ${p}`);
    }
  });
  assert.strictEqual(batchRun.recordedCalls.length, 6);
  const collectRunsEa = batchRun.nodeOutputs.get('Gemini Hop Collect');
  const collectFinalEa = collectRunsEa[collectRunsEa.length - 1][0];
  collectFinalEa.forEach((it, idx) => {
    assert.deepStrictEqual(it.pairedItem, { item: idx }, 'Missing explicit pairedItem on Early Alternate Gemini Hop Collect');
  });
  const recs = batchRun.terminalOutputs['Record Early Alternate'][0].map((x) => x.json);
  assert.strictEqual(recs.length, 3);
  for (let idx = 0; idx < 3; idx++) {
    assert.strictEqual(recs[idx].p_run_token, `rt${idx}`);
    assert.strictEqual(recs[idx].p_alt_seat, `alt${idx}`);
    assert.strictEqual(recs[idx].p_payload_sha, `sha${idx}`);
    assert.deepStrictEqual(JSON.parse(recs[idx].p_reply.choices[0].message.content), { i: idx });
    assert(!('_gem_continue' in recs[idx].p_reply));
  }
  assert.strictEqual(recs[1].p_reply.long_decode.hops, 2);
  assert.strictEqual(recs[2].p_reply.long_decode.hops, 3);

  // Single-hop CONTINUATION without continuationToken -> FIX 1 maps to 'length'
  const noTokRun = executeWorkflowGraph(eaCand, {
    entryNodeName: 'Early Alternate In',
    terminalStopNodes: ['Record Early Alternate'],
    inputItems: makeEarlyAltInput(),
    httpMock: () => ({
      candidates: [{ content: { role: 'model', parts: [{ text: 'partial' }] }, finishReason: 'CONTINUATION' }],
      usageMetadata: { promptTokenCount: 100, candidatesTokenCount: 50, totalTokenCount: 150 }
    })
  });
  assert.strictEqual(noTokRun.recordedCalls.length, 1);
  assert.strictEqual(noTokRun.terminalOutputs['Record Early Alternate'][0][0].json.p_reply.choices[0].finish_reason, 'length');

  // MAX_HOPS=4 cutoff
  const hopCapRun = executeWorkflowGraph(eaCand, {
    entryNodeName: 'Early Alternate In',
    terminalStopNodes: ['Record Early Alternate'],
    inputItems: makeEarlyAltInput(),
    httpMock: ({ runIdx }) => ({
      candidates: [{ content: { role: 'model', parts: [{ text: `h${runIdx + 1}` }] }, finishReason: 'CONTINUATION', continuationToken: `t${runIdx + 1}` }],
      usageMetadata: { promptTokenCount: 10, candidatesTokenCount: 10, totalTokenCount: 20 }
    })
  });
  assert.strictEqual(hopCapRun.recordedCalls.length, 4);
  const hopCapRec = hopCapRun.terminalOutputs['Record Early Alternate'][0][0].json;
  assert.strictEqual(hopCapRec.p_reply.choices[0].finish_reason, 'length');
  assert.strictEqual(hopCapRec.p_reply.long_decode.truncated_by_hop_cap, true);

  // Hop-1 error -> p_reply: null, p_error set, __early intact, _gem_continue deleted
  const errHop1Run = executeWorkflowGraph(eaCand, {
    entryNodeName: 'Early Alternate In',
    terminalStopNodes: ['Record Early Alternate'],
    inputItems: makeEarlyAltInput(),
    httpMock: () => ({ error: { message: 'early alt hop1 429', status: 429 } })
  });
  const errHop1Norm = errHop1Run.nodeOutputs.get('Normalize Early Alt Response')[0][0][0].json;
  assert(!('_gem_continue' in errHop1Norm));
  const errHop1Rec = errHop1Run.terminalOutputs['Record Early Alternate'][0][0].json;
  assert.strictEqual(errHop1Rec.p_reply, null);
  assert.strictEqual(errHop1Rec.p_error, 'early alt hop1 429');
  assert.strictEqual(errHop1Rec.p_alt_seat, 'neon_alt');

  // Hop-2 error (WALL-13766) -> preserves Hop-1 partial text as MAX_TOKENS/length + p_error=null + __early intact + _gem_continue deleted
  const errRun = executeWorkflowGraph(eaCand, {
    entryNodeName: 'Early Alternate In',
    terminalStopNodes: ['Record Early Alternate'],
    inputItems: makeEarlyAltInput(),
    httpMock: ({ runIdx }) => (runIdx === 0
      ? { candidates: [{ content: { role: 'model', parts: [{ text: 'ok-' }] }, finishReason: 'CONTINUATION', continuationToken: 'e1' }], usageMetadata: { promptTokenCount: 10, candidatesTokenCount: 5, totalTokenCount: 15 } }
      : { error: { message: 'early alt 429', status: 429 } })
  });
  const errNorm = errRun.nodeOutputs.get('Normalize Early Alt Response')[0][0][0].json;
  assert(!('_gem_continue' in errNorm));
  const errRec = errRun.terminalOutputs['Record Early Alternate'][0][0].json;
  assert.strictEqual(errRec.p_error, null);
  assert.strictEqual(errRec.p_reply.choices[0].message.content, 'ok-');
  assert.strictEqual(errRec.p_reply.choices[0].finish_reason, 'length');
  assert.strictEqual(errRec.p_reply.long_decode.truncated_by_hop_error, true);
  assert.strictEqual(errRec.p_reply.long_decode.error_on_hop, 2);
  assert.strictEqual(errRec.p_reply.long_decode.hop_error, 'early alt 429');
  assert.strictEqual(errRec.p_alt_seat, 'neon_alt');

  // ppj_310 OpenRouter pass-through identical to Rev 14 base
  const orInput = makeEarlyAltInput({
    fam: 'openrouter',
    model: 'qwen/qwen3-max-preview',
    body_sent: { messages: [{ role: 'user', content: 'OpenRouter EA' }], max_tokens: 16000 }
  });
  const orCand = executeWorkflowGraph(eaCand, {
    entryNodeName: 'Early Alternate In',
    terminalStopNodes: ['Record Early Alternate'],
    inputItems: orInput,
    httpMock: () => JSON.parse(JSON.stringify(fixture.ppj_310_qwen4max_openai_passthrough))
  });
  const orBase = executeWorkflowGraph(eaBase, {
    entryNodeName: 'Early Alternate In',
    terminalStopNodes: ['Record Early Alternate'],
    inputItems: orInput,
    httpMock: () => JSON.parse(JSON.stringify(fixture.ppj_310_qwen4max_openai_passthrough))
  });
  assert.strictEqual(orCand.runCounts.get('Gemini Hop Prep') || 0, 0);
  assert.strictEqual(orCand.recordedCalls[0].nodeName, 'Early Alternate Call openrouter');
  assert.deepStrictEqual(orCand.terminalOutputs['Record Early Alternate'], orBase.terminalOutputs['Record Early Alternate']);

  return 'batch3_early_ordered=true pairedItem=ok fix1_no_tok=length hop_cap=4 hop2_err=partial_length hop1_err=null ppj_310_identical=true';
});

// ==================== T2.1 ====================
check('T2.1', 'ODV1 Cure Call BEFORE/AFTER 2-hop recovery + FIX 1 + caps + err + Skip Return + Provider Removed + ppj_310', () => {
  // BEFORE (Rev 19): single CONTINUATION hop returns finish_reason='continuation'
  const cureBefore = executeWorkflowGraph(cureBase, {
    entryNodeName: 'Cure Call In',
    inputItems: makeCureInput(),
    httpMock: () => JSON.parse(JSON.stringify(fixture.ppj_309_gemini_hop1_continuation))
  });
  const cureBeforeOut = cureBefore.nodeOutputs.get('Normalize Cure Response')[0][0][0].json;
  assert.strictEqual(cureBefore.recordedCalls.length, 1);
  assert.strictEqual(cureBeforeOut.choices[0].finish_reason, 'continuation');

  // AFTER (Rev 22A): 2-hop recovery preserves RESPONSE lines & strips _gem_continue
  const cureAfter = executeWorkflowGraph(cureCand, {
    entryNodeName: 'Cure Call In',
    inputItems: makeCureInput(),
    httpMock: ({ runIdx }) => (runIdx === 0
      ? { candidates: [{ content: { role: 'model', parts: [{ thought: true, text: 't1' }, { text: 'RESPONSE: Q1 ok\n' }] }, finishReason: 'CONTINUATION', continuationToken: 'cure-tok1' }], usageMetadata: { promptTokenCount: 5000, candidatesTokenCount: 200, thoughtsTokenCount: 65000, totalTokenCount: 70200 }, cost_usd: 0.02 }
      : { candidates: [{ content: { role: 'model', parts: [{ text: 'RESPONSE: Q2 ok' }] }, finishReason: 'STOP' }], usageMetadata: { promptTokenCount: 5000, candidatesTokenCount: 100, thoughtsTokenCount: 300, totalTokenCount: 5400 }, cost_usd: 0.01 })
  });
  assert.strictEqual(cureAfter.recordedCalls.length, 2);
  assertZero04Keys(cureAfter.recordedCalls[0].body, 'cure.hop1');
  assertZero04Keys(cureAfter.recordedCalls[1].body, 'cure.hop2');
  assert.strictEqual(cureAfter.recordedCalls[1].body.continuationToken, 'cure-tok1');
  assert.deepStrictEqual(cureAfter.recordedCalls[1].body.contents, cureAfter.recordedCalls[0].body.contents);
  const cureOut = cureAfter.nodeOutputs.get('Normalize Cure Response')[0][0][0].json;
  assert(!('_gem_continue' in cureOut));
  assert.strictEqual(cureOut.choices[0].message.content, 'RESPONSE: Q1 ok\nRESPONSE: Q2 ok');
  assert.strictEqual(cureOut.choices[0].finish_reason, 'stop');
  assert.strictEqual(cureOut.usageMetadata.thoughtsTokenCount, 65300);
  assert.strictEqual(cureOut.cost_usd, 0.03);
  assert.strictEqual(cureOut.long_decode.hops, 2);

  // FIX 1 single-hop CONTINUATION missing token -> 'length'
  const cureNoTok = executeWorkflowGraph(cureCand, {
    entryNodeName: 'Cure Call In',
    inputItems: makeCureInput(),
    httpMock: () => ({
      candidates: [{ content: { role: 'model', parts: [{ text: 'half-cure' }] }, finishReason: 'CONTINUATION' }],
      usageMetadata: { promptTokenCount: 500, candidatesTokenCount: 200, totalTokenCount: 700 }
    })
  });
  assert.strictEqual(cureNoTok.nodeOutputs.get('Normalize Cure Response')[0][0][0].json.choices[0].finish_reason, 'length');

  // Token-cap 262144 cutoff below MAX_HOPS=4
  const cureTokCap = executeWorkflowGraph(cureCand, {
    entryNodeName: 'Cure Call In',
    inputItems: makeCureInput(),
    httpMock: ({ runIdx }) => ({
      candidates: [{ content: { role: 'model', parts: [{ text: `c${runIdx}` }] }, finishReason: 'CONTINUATION', continuationToken: `ct${runIdx}` }],
      usageMetadata: { promptTokenCount: 1000, candidatesTokenCount: 65000, thoughtsTokenCount: 67000, totalTokenCount: 133000 }
    })
  });
  assert.strictEqual(cureTokCap.recordedCalls.length, 2);
  const cureTokOut = cureTokCap.nodeOutputs.get('Normalize Cure Response')[0][0][0].json;
  assert.strictEqual(cureTokOut.choices[0].finish_reason, 'length');
  assert.strictEqual(cureTokOut.long_decode.truncated_by_token_cap, true);

  // Hop-1 error -> emits { error } cleanly & strips _gem_continue
  const cureHop1Err = executeWorkflowGraph(cureCand, {
    entryNodeName: 'Cure Call In',
    inputItems: makeCureInput(),
    httpMock: () => ({ error: { message: 'cure auth 401', statusCode: 401 } })
  });
  const cureHop1ErrOut = cureHop1Err.nodeOutputs.get('Normalize Cure Response')[0][0][0].json;
  assert(!('_gem_continue' in cureHop1ErrOut));
  assert.strictEqual(cureHop1ErrOut.error.message, 'cure auth 401');

  // Hop-2 error (WALL-13766) -> preserves Hop-1 partial RESPONSE text as MAX_TOKENS/length + usage/cost + strips _gem_continue
  const cureErr = executeWorkflowGraph(cureCand, {
    entryNodeName: 'Cure Call In',
    inputItems: makeCureInput(),
    httpMock: ({ runIdx }) => (runIdx === 0
      ? { candidates: [{ content: { role: 'model', parts: [{ text: 'part1' }] }, finishReason: 'CONTINUATION', continuationToken: 'ce1' }], usageMetadata: { promptTokenCount: 200, candidatesTokenCount: 50, thoughtsTokenCount: 100, totalTokenCount: 350 }, cost_usd: 0.01 }
      : { error: { message: 'cure timeout', statusCode: 504 } })
  });
  const cureErrOut = cureErr.nodeOutputs.get('Normalize Cure Response')[0][0][0].json;
  assert(!('_gem_continue' in cureErrOut));
  assert.strictEqual(cureErrOut.error, undefined);
  assert.strictEqual(cureErrOut.choices[0].message.content, 'part1');
  assert.strictEqual(cureErrOut.choices[0].finish_reason, 'length');
  assert.strictEqual(cureErrOut.usageMetadata.candidatesTokenCount, 50);
  assert.strictEqual(cureErrOut.cost_usd, 0.01);
  assert.strictEqual(cureErrOut.long_decode.truncated_by_hop_error, true);
  assert.strictEqual(cureErrOut.long_decode.error_on_hop, 2);
  assert.strictEqual(cureErrOut.long_decode.hop_error, '504: cure timeout');

  // route=6 Skip Return untouched
  const skipItem = { route: 6, parent_exec: '99201', item: { keep_me: 'skip-ok', idx: 7 } };
  const skipRun = executeWorkflowGraph(cureCand, { entryNodeName: 'Cure Call In', inputItems: [{ json: skipItem }], httpMock: () => ({}) });
  assert.strictEqual(skipRun.recordedCalls.length, 0);
  assert.strictEqual(skipRun.runCounts.get('Gemini Hop Prep') || 0, 0);
  assert.deepStrictEqual(skipRun.nodeOutputs.get('Skip Return')[0][0][0].json, skipItem.item);

  // route=99 fallback -> Provider Removed Stop throws fail-closed
  assert.throws(
    () => executeWorkflowGraph(cureCand, { entryNodeName: 'Cure Call In', inputItems: [{ json: { route: 99, item: { fam: 'unknown' } } }], httpMock: () => ({}) }),
    /FAIL-CLOSED \(REV13\): invalid cure route in ODV1 Cure Call/
  );

  // route=5 OpenRouter ppj_310 pass-through identical to Rev 19
  const cureOrIn = makeCureInput({
    route: 5,
    body: { model: 'qwen/qwen3-max-preview', messages: [{ role: 'user', content: 'Cure OR' }], max_tokens: 16000 },
    model: 'qwen/qwen3-max-preview'
  });
  const cureOrCand = executeWorkflowGraph(cureCand, {
    entryNodeName: 'Cure Call In',
    inputItems: cureOrIn,
    httpMock: () => JSON.parse(JSON.stringify(fixture.ppj_310_qwen4max_openai_passthrough))
  });
  const cureOrBase = executeWorkflowGraph(cureBase, {
    entryNodeName: 'Cure Call In',
    inputItems: cureOrIn,
    httpMock: () => JSON.parse(JSON.stringify(fixture.ppj_310_qwen4max_openai_passthrough))
  });
  assert.strictEqual(cureOrCand.runCounts.get('Gemini Hop Prep') || 0, 0);
  assert.strictEqual(cureOrCand.recordedCalls[0].nodeName, 'Cure Call openrouter');
  assert.deepStrictEqual(cureOrCand.nodeOutputs.get('Normalize Cure Response'), cureOrBase.nodeOutputs.get('Normalize Cure Response'));

  return 'cure_2hop=stop fix1_no_tok=length tok_cap=262144 mid_err=clean skip=ok fail_closed=ok ppj_310_identical=true';
});

const failed = results.filter((r) => !r.pass);
console.log(`\nSUMMARY: ${results.length - failed.length}/${results.length} passed`);
if (failed.length > 0) process.exit(1);
