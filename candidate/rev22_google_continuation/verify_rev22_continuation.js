#!/usr/bin/env node
'use strict';
/**
 * Standalone verification suite for Revision 22A (REV22A-GOOGLE-CONTINUATION).
 * Runs strictly offline with ZERO scratch/ runtime reads, supporting:
 *   - default mode (verifies against Rev 21 base files if present, or revert fallback)
 *   - --force-revert-fallback (forces base reconstruction strictly from revert_ppj/direct_rev22a.json)
 *   - clean-worktree isolation (only tools/libcore.js + candidate/rev22_google_continuation/ present)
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

// Safe expression evaluator mirroring n8n single-expression strings `={{ ... }}`
function evalN8nExpr(rawVal, ctx) {
  if (typeof rawVal !== 'string' || !rawVal.startsWith('={{') || !rawVal.endsWith('}}')) {
    return rawVal;
  }
  const inner = rawVal.slice(3, -2).trim();
  const fn = new Function('$json', '$runIndex', '$', `return (${inner});`);
  return fn(ctx.$json, ctx.$runIndex, ctx.$);
}

/**
 * Execute an n8n workflow JSON starting from entryNodeName with inputItems ([{json: ...}]).
 * Exercises the EXACT jsCode, switch, if, and httpRequest node definitions and connections.
 */
function executeWorkflowGraph(wf, { entryNodeName, terminalStopNodes = [], inputItems, httpMock }) {
  const nodeMap = new Map(wf.nodes.map((n) => [n.name, n]));
  const runCounts = new Map();
  const nodeOutputs = new Map(); // name -> Array<Array<Array<item>>> (indexed [runIndex][outputPort])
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
    assert(steps <= MAX_STEPS, `Workflow graph exceeded ${MAX_STEPS} execution steps (possible infinite loop)`);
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

    let outPorts = [[]]; // default 1 output port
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
      throw new Error(`Unsupported node type in simulator: ${node.type}`);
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

const manifest = JSON.parse(fs.readFileSync(path.join(DIR, 'manifest_rev22_google_continuation.json'), 'utf8'));
const ppjRaw = fs.readFileSync(path.join(DIR, 'wf_ppj_rev22a_candidate.json'), 'utf8');
const directRaw = fs.readFileSync(path.join(DIR, 'wf_direct_rev22a_candidate.json'), 'utf8');
const ppjCand = C.loadWorkflow(ppjRaw).wf;
const directCand = C.loadWorkflow(directRaw).wf;
const revertPpj = JSON.parse(fs.readFileSync(path.join(DIR, 'revert_ppj_rev22a.json'), 'utf8'));
const revertDirect = JSON.parse(fs.readFileSync(path.join(DIR, 'revert_direct_rev22a.json'), 'utf8'));
const fixture = JSON.parse(fs.readFileSync(path.join(DIR, 'replay_data/rev22a_continuation_fixture.json'), 'utf8'));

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

const ppjBaseInfo = loadBaseWorkflow('candidate/rev21_44407_fixes/wf_ppj_rev21_candidate.json', ppjCand, revertPpj);
const directBaseInfo = loadBaseWorkflow('candidate/rev21_44407_fixes/wf_direct_rev21_candidate.json', directCand, revertDirect);
const ppjBase = ppjBaseInfo.wf;
const directBase = directBaseInfo.wf;

// ==================== T0.1 ====================
check('T0.1', 'Package artifacts, SQL 21 guardrails, 04.0/S3/CR/em-dash hygiene, compile & byte-exact revert', () => {
  assert.strictEqual(manifest.strictly_offline, true);
  assert.deepStrictEqual(manifest.loop_limits, { max_hops: 4, max_out_tokens: 262144 });

  // SQL file checks
  const sqlText = fs.readFileSync(path.join(DIR, 'sql_neon_max_tokens_131072.sql'), 'utf8');
  assert(!/\r/.test(sqlText), 'CR found in SQL');
  assert(!/\u2014/.test(sqlText), 'Em-dash U+2014 found in SQL');
  assert(sqlText.includes('BEGIN;'), 'SQL missing BEGIN');
  assert(sqlText.includes("SET LOCAL truth.session_id = 'Anti_Neon_C1';"), 'SQL missing session_id');
  assert(sqlText.includes('64000') && sqlText.includes('131072'), 'SQL missing 64000->131072');
  assert(sqlText.includes('COMMIT;'), 'SQL missing COMMIT');
  assert(!/\b(execute_sql|curl|http)\b/i.test(sqlText), 'SQL unexpected side effects');
  let doCount = 0;
  for (const m of sqlText.matchAll(/DO \$\$([\s\S]*?)END \$\$;/g)) {
    doCount++;
    const open = (m[1].match(/\(/g) || []).length;
    const close = (m[1].match(/\)/g) || []).length;
    assert.strictEqual(open, close, `Unbalanced parens in SQL DO block ${doCount}`);
  }
  assert.strictEqual(doCount, 2, 'Expected pre-check and post-check DO blocks in SQL');

  // Diffs file checks
  const diffText = fs.readFileSync(path.join(DIR, 's1_verbatim_diffs.md'), 'utf8');
  assert(!/\r/.test(diffText), 'CR found in s1_verbatim_diffs.md');
  assert(!/\u2014/.test(diffText), 'Em-dash found in s1_verbatim_diffs.md');
  assert(diffText.includes('delete j._gem_continue;') && diffText.includes('delete rawIt._gem_continue;'), 'Diffs doc missing updated entry-level _gem_continue cleanup');

  // Candidate SHA checks against revert files
  assert.strictEqual(sha256(ppjRaw), revertPpj.cand_file_sha256, 'PPJ candidate sha256 mismatch');
  assert.strictEqual(sha256(directRaw), revertDirect.cand_file_sha256, 'Direct candidate sha256 mismatch');

  // Verify revert round-trip explicitly regardless of load mode
  const revPpj = reconstructBaseFromRevert(ppjCand, revertPpj);
  const revDirect = reconstructBaseFromRevert(directCand, revertDirect);
  assert.deepStrictEqual(revPpj.nodes, revertPpj.base_nodes, 'PPJ revert node round-trip failed');
  assert.deepStrictEqual(revPpj.connections, revertPpj.base_connections, 'PPJ revert conn round-trip failed');
  assert.deepStrictEqual(revDirect.nodes, revertDirect.base_nodes, 'Direct revert node round-trip failed');
  assert.deepStrictEqual(revDirect.connections, revertDirect.base_connections, 'Direct revert conn round-trip failed');
  if (ppjBaseInfo.mode === 'disk') {
    assert.deepStrictEqual(revPpj.nodes, ppjBase.nodes, 'PPJ revert != Rev 21 disk nodes');
    assert.deepStrictEqual(revPpj.connections, ppjBase.connections, 'PPJ revert != Rev 21 disk connections');
    assert.deepStrictEqual(revDirect.nodes, directBase.nodes, 'Direct revert != Rev 21 disk nodes');
    assert.deepStrictEqual(revDirect.connections, directBase.connections, 'Direct revert != Rev 21 disk connections');
  }

  // Compile & hygiene across ALL Code nodes in both candidate workflows
  const modelLiteralRe = /(?:gpt-|claude-|grok-|qwen-|deepseek-|gemini-|mistral-|llama-|mimo-|muse-spark)/i;
  const key04Re = /\b(?:reasoning_effort|thinking_level|budget_tokens|thinkingBudget|thinkingConfig)\b/i;
  for (const [label, wf] of [['PPJ', ppjCand], ['Direct', directCand]]) {
    for (const nd of wf.nodes) {
      if (nd.type === 'n8n-nodes-base.code') {
        const src = nd.parameters.jsCode || '';
        assert(!/\r/.test(src), `CR in ${label}:${nd.name}`);
        assert(!/\u2014/.test(src), `U+2014 in ${label}:${nd.name}`);
        assert.strictEqual(C.compileCheck(src, `${label}:${nd.name}`), null, `Compile error in ${label}:${nd.name}`);
        if (nd.name === 'Gemini Hop Prep' || nd.name === 'Gemini Hop Collect') {
          assert(!modelLiteralRe.test(src), `S3 model literal violation in ${label}:${nd.name}`);
          assert(!key04Re.test(src), `04.0 forbidden key in ${label}:${nd.name}`);
        }
      }
    }
  }
  return `base_mode=${ppjBaseInfo.mode}/${directBaseInfo.mode} sql_do_blocks=${doCount} sha_ok=true`;
});

// ==================== T0.2 ====================
check('T0.2', 'Graph topology, Switch/IF/HTTP configs, preserved Call gemini credentials/URL & zero orphan edges', () => {
  for (const [label, cand, base, httpName, routeName, outName] of [
    ['PPJ', ppjCand, ppjBase, 'Call gemini', 'Provider Route', 'Wrap'],
    ['Direct', directCand, directBase, 'Direct Call gemini', 'Direct Route', 'Normalize Direct Response']
  ]) {
    assert.strictEqual(cand.nodes.length, base.nodes.length + 3, `${label} node count delta`);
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
    assert.deepStrictEqual(candHttp, baseHttp, `${label} ${httpName} mutated unexpectedly`);

    const ifNd = cand.nodes.find((n) => n.name === 'Gemini Continue?');
    assert.strictEqual(ifNd.type, 'n8n-nodes-base.if');
    assert.strictEqual(ifNd.typeVersion, 2.2);
    assert.strictEqual(ifNd.parameters.conditions.conditions[0].leftValue, '={{ Boolean($json._gem_continue) && $runIndex < 4 }}');
  }
  return 'PPJ=15->18 Direct=13->16 CallGemini=unchanged';
});

function makePpjGoogleInput(overrides = {}) {
  return [{
    json: {
      body: {
        ppj_nonce: overrides.nonce || 'nonce-22a',
        ppj_slot: overrides.slot != null ? overrides.slot : 309,
        ppj_provider: overrides.provider || 'google',
        seat: overrides.seat || 'neon',
        conv_id: overrides.conv_id || 'ODV1-44407-test',
        body: {
          model: overrides.model || 'gemini-2.5-pro',
          system: 'System prompt for judging.',
          messages: [
            { role: 'system', content: 'Follow rubric.' },
            { role: 'user', content: overrides.userText || 'Evaluate the final debate transcript and return strict JSON.' }
          ],
          max_tokens: overrides.max_tokens || 65536,
          temperature: 0.2,
          // Deliberately inject a forbidden 04.0 key to verify Prepare PPJ Request strips it before Hop 1 & Hop 2+
          reasoning_effort: 'high',
          thinkingConfig: { thinkingBudget: 8192 }
        }
      }
    }
  }];
}

function assertZero04Keys(obj, pathStr = 'req_body') {
  if (!obj || typeof obj !== 'object') return;
  const bad = new Set(['reasoning', 'effort', 'reasoning_effort', 'thinking', 'thinkingConfig', 'thinkingBudget', 'thinking_budget', 'budget_tokens']);
  for (const [k, v] of Object.entries(obj)) {
    assert(!bad.has(k), `Forbidden 04.0 key "${k}" leaked at ${pathStr}`);
    if (v && typeof v === 'object') assertZero04Keys(v, `${pathStr}.${k}`);
  }
}

// Replicate Shared Library LIB[3873] usage extraction (__CU) to prove Postgres record_debate_row_tokens stays coherent
function simulateSharedLibUsageExtract(resp) {
  const j = resp;
  const u = (j && typeof j === 'object') ? (j.usage || j.usageMetadata || {}) : {};
  const inTok = u.prompt_tokens ?? u.input_tokens ?? u.promptTokenCount ?? 0;
  const outTok = u.completion_tokens ?? u.output_tokens ?? u.candidatesTokenCount ?? 0;
  const thTok = u.thoughtsTokenCount ?? u.reasoning_tokens ?? (u.completion_tokens_details && u.completion_tokens_details.reasoning_tokens) ?? 0;
  const caTok = u.cachedContentTokenCount ?? u.cache_read_input_tokens ?? (u.prompt_tokens_details && u.prompt_tokens_details.cached_tokens) ?? 0;
  return { inTok, outTok, thTok, caTok };
}

// ==================== T1.1 ====================
check('T1.1', 'Run 44407 ppj_309 2-hop recovery + BEFORE/AFTER diff + usageMetadata/cost + LIB[3873]', () => {
  const hop1 = JSON.parse(JSON.stringify(fixture.ppj_309_gemini_hop1_continuation));
  const hop1VisibleText = hop1.candidates[0].content.parts.filter((p) => !p.thought).map((p) => p.text).join('');
  assert.strictEqual(hop1VisibleText.length, fixture.ppj_309_expected_hop1_text_len, 'Fixture hop1 visible len mismatch');
  assert.strictEqual(hop1.candidates[0].finishReason, 'CONTINUATION');
  assert.strictEqual(hop1.usageMetadata.promptTokenCount, 80759);
  assert.strictEqual(hop1.usageMetadata.candidatesTokenCount, 8197);
  assert.strictEqual(hop1.usageMetadata.thoughtsTokenCount, 57339);

  // Attach numeric hop cost_usd on test copy to verify exact summation
  hop1.cost_usd = 0.025;
  const hop2Suffix = ' ... completed final critique clauses reliably."}';
  const hop2 = {
    candidates: [{
      content: { role: 'model', parts: [{ thought: true, text: 'Internal hop2 wrap-up.' }, { text: hop2Suffix }] },
      finishReason: 'STOP',
      index: 0
    }],
    usageMetadata: {
      promptTokenCount: 80759,
      candidatesTokenCount: 450,
      thoughtsTokenCount: 1200,
      cachedContentTokenCount: 50000,
      totalTokenCount: 82409
    },
    cost_usd: 0.015,
    modelVersion: hop1.modelVersion,
    model: hop1.model
  };

  // BEFORE (Rev 21): single hop truncates at 29,348 chars with finish_reason 'length'
  const beforeRun = executeWorkflowGraph(ppjBase, {
    entryNodeName: 'Panel Judge Call',
    terminalStopNodes: ['Store Reply'],
    inputItems: makePpjGoogleInput(),
    httpMock: () => hop1
  });
  const beforeStored = beforeRun.terminalOutputs['Store Reply'][0][0].json.payload;
  const beforeResp = JSON.parse(beforeStored.response_text);
  assert.strictEqual(beforeRun.recordedCalls.length, 1);
  assert.strictEqual(beforeResp.choices[0].message.content.length, 29348);
  assert.strictEqual(beforeResp.choices[0].finish_reason, 'length');

  // AFTER (Rev 22A): 2 hops recover full response with finish_reason 'stop'
  const afterRun = executeWorkflowGraph(ppjCand, {
    entryNodeName: 'Panel Judge Call',
    terminalStopNodes: ['Store Reply'],
    inputItems: makePpjGoogleInput(),
    httpMock: ({ runIdx }) => (runIdx === 0 ? hop1 : hop2)
  });
  assert.strictEqual(afterRun.recordedCalls.length, 2, 'Expected 2 Gemini HTTP calls');
  const [req1, req2] = afterRun.recordedCalls;
  assert.strictEqual(req1.url.includes(':generateContent'), true);
  assert.strictEqual(req1.body.continuationToken, undefined, 'Hop 1 must not send continuationToken');
  assertZero04Keys(req1.body, 'hop1.req_body');
  assertZero04Keys(req2.body, 'hop2.req_body');
  assert.deepStrictEqual(req2.body.contents, req1.body.contents, 'Hop 2 must keep identical contents (never append partial text)');
  assert.deepStrictEqual(req2.body.systemInstruction, req1.body.systemInstruction, 'Hop 2 must keep identical systemInstruction');
  assert.deepStrictEqual(req2.body.generationConfig, req1.body.generationConfig, 'Hop 2 must keep identical generationConfig');
  assert.strictEqual(req2.body.continuationToken, hop1.candidates[0].continuationToken, 'Hop 2 must send exact hop 1 continuationToken at top level');

  const afterStored = afterRun.terminalOutputs['Store Reply'][0][0].json.payload;
  const afterResp = JSON.parse(afterStored.response_text);
  assert(!('_gem_continue' in afterResp), '_gem_continue leaked into wrapped PPJ response');
  assert.strictEqual(afterResp.choices[0].finish_reason, 'stop');
  assert.strictEqual(afterResp.choices[0].message.content, hop1VisibleText + hop2Suffix);
  assert.strictEqual(afterResp.choices[0].message.content.length, 29348 + hop2Suffix.length);
  assert.strictEqual(afterResp.usageMetadata.promptTokenCount, 80759 + 80759);
  assert.strictEqual(afterResp.usageMetadata.candidatesTokenCount, 8197 + 450);
  assert.strictEqual(afterResp.usageMetadata.thoughtsTokenCount, 57339 + 1200);
  assert.strictEqual(afterResp.usageMetadata.cachedContentTokenCount, (hop1.usageMetadata.cachedContentTokenCount || 0) + 50000);
  assert.strictEqual(afterResp.cost_usd, 0.04);
  assert.deepStrictEqual(afterResp.long_decode, {
    hops: 2,
    hop_cap: 4,
    token_cap: 262144,
    truncated_by_hop_cap: false,
    truncated_by_token_cap: false,
    final_finish_reason: 'STOP'
  });

  // Verify Shared Library LIB[3873] token extractor sees full summed counts
  const cu = simulateSharedLibUsageExtract(afterResp);
  assert.strictEqual(cu.inTok, 161518);
  assert.strictEqual(cu.outTok, 8647);
  assert.strictEqual(cu.thTok, 58539);

  // WALL-13766 Note (1): Exact Run 44407 gemini-4-hydrogen 2-hop USD calculation (model_prices: in=$1.50/1M, cr=$0.075/1M, out=$7.50/1M) using Postgres-exact integer billionths round-half-up
  const priceHyd = (inTot, cr, outTot) => Math.round(((inTot - cr) * 1500 + cr * 75 + outTot * 7500) / 1000) / 1e6;
  const usdHop1 = priceHyd(80759, 0, 8197 + 57339); // $0.612659 (exact Run 44407 call_costs[8])
  const usd2HopUncached = priceHyd(80759 * 2, 0, 8197 + 57339 + 450 + 1200);
  const usd2HopCached50k = priceHyd(80759 * 2, 50000, 8197 + 57339 + 450 + 1200);
  const usd2HopMax131k = priceHyd(80759 * 2, 0, 131072);
  assert.strictEqual(usdHop1, 0.612659);
  assert.strictEqual(usd2HopUncached, 0.746172);
  assert.strictEqual(usd2HopCached50k, 0.674922);
  assert.strictEqual(usd2HopMax131k, 1.225317);
  return `before_len=${beforeResp.choices[0].message.content.length}(length) -> after_len=${afterResp.choices[0].message.content.length}(stop) hops=2 hyd_2hop_usd=${usd2HopUncached}(uncached)/${usd2HopCached50k}(cr50k)/max131k=${usd2HopMax131k}`;
});

// ==================== T1.2 ====================
check('T1.2', '3-hop recovery with thought-only Hop 1 + multi-part Hop 2 -> valid JSON output', () => {
  const mkResp = (parts, fr, tok, um) => ({
    candidates: [{ content: { role: 'model', parts }, finishReason: fr, ...(tok ? { continuationToken: tok } : {}) }],
    usageMetadata: um,
    modelVersion: 'gemini-3.1-pro'
  });
  const hops = [
    mkResp([{ thought: true, text: 'Long silent reasoning...' }], 'CONTINUATION', 'tok-hop-1', { promptTokenCount: 10000, candidatesTokenCount: 0, thoughtsTokenCount: 65534, totalTokenCount: 75534 }),
    mkResp([{ thought: true, text: 'More thinking' }, { text: '{"verdict":"' }, { text: 'valid_part2' }], 'CONTINUATION', 'tok-hop-2', { promptTokenCount: 10000, candidatesTokenCount: 120, thoughtsTokenCount: 500, totalTokenCount: 10620 }),
    mkResp([{ text: '","score":91}' }], 'STOP', null, { promptTokenCount: 10000, candidatesTokenCount: 80, thoughtsTokenCount: 0, totalTokenCount: 10080 })
  ];
  const run = executeWorkflowGraph(ppjCand, {
    entryNodeName: 'Panel Judge Call',
    terminalStopNodes: ['Store Reply'],
    inputItems: makePpjGoogleInput(),
    httpMock: ({ runIdx }) => hops[runIdx]
  });
  assert.strictEqual(run.recordedCalls.length, 3);
  assert.strictEqual(run.recordedCalls[1].body.continuationToken, 'tok-hop-1');
  assert.strictEqual(run.recordedCalls[2].body.continuationToken, 'tok-hop-2');
  assert.deepStrictEqual(run.recordedCalls[2].body.contents, run.recordedCalls[0].body.contents);

  const resp = JSON.parse(run.terminalOutputs['Store Reply'][0][0].json.payload.response_text);
  assert.strictEqual(resp.choices[0].finish_reason, 'stop');
  const parsedJson = JSON.parse(resp.choices[0].message.content);
  assert.deepStrictEqual(parsedJson, { verdict: 'valid_part2', score: 91 });
  assert.strictEqual(resp.usageMetadata.thoughtsTokenCount, 66034);
  assert.strictEqual(resp.usageMetadata.candidatesTokenCount, 200);
  assert.strictEqual(resp.long_decode.hops, 3);
  assert(!('_gem_continue' in resp));
  return 'hops=3 thought_only_hop1_ok json_valid=true';
});

// ==================== T1.3 ====================
check('T1.3', 'Hop-cap cutoff at MAX_HOPS = 4 stops loop cleanly and marks finish_reason=length', () => {
  const run = executeWorkflowGraph(ppjCand, {
    entryNodeName: 'Panel Judge Call',
    terminalStopNodes: ['Store Reply'],
    inputItems: makePpjGoogleInput(),
    httpMock: ({ runIdx }) => ({
      candidates: [{
        content: { role: 'model', parts: [{ text: `[chunk${runIdx + 1}]` }] },
        finishReason: 'CONTINUATION',
        continuationToken: `tok-${runIdx + 1}`
      }],
      usageMetadata: { promptTokenCount: 1000, candidatesTokenCount: 500, thoughtsTokenCount: 100, totalTokenCount: 1600 }
    })
  });
  assert.strictEqual(run.recordedCalls.length, 4, 'Must execute exactly MAX_HOPS=4 calls');
  const resp = JSON.parse(run.terminalOutputs['Store Reply'][0][0].json.payload.response_text);
  assert.strictEqual(resp.choices[0].message.content, '[chunk1][chunk2][chunk3][chunk4]');
  assert.strictEqual(resp.choices[0].finish_reason, 'length');
  assert.strictEqual(resp.usageMetadata.candidatesTokenCount, 2000);
  assert.deepStrictEqual(resp.long_decode, {
    hops: 4,
    hop_cap: 4,
    token_cap: 262144,
    truncated_by_hop_cap: true,
    truncated_by_token_cap: false,
    final_finish_reason: 'CONTINUATION'
  });
  return 'calls=4 finish_reason=length truncated_by_hop_cap=true';
});

// ==================== T1.4 ====================
check('T1.4', 'Generated output+thoughts token-cap cutoff at 262144 stops below MAX_HOPS=4', () => {
  const hops = [
    {
      candidates: [{ content: { role: 'model', parts: [{ text: 'part1-' }] }, finishReason: 'CONTINUATION', continuationToken: 't1' }],
      usageMetadata: { promptTokenCount: 5000, candidatesTokenCount: 65000, thoughtsTokenCount: 65000, totalTokenCount: 135000 }
    },
    {
      candidates: [{ content: { role: 'model', parts: [{ text: 'part2' }] }, finishReason: 'CONTINUATION', continuationToken: 't2' }],
      usageMetadata: { promptTokenCount: 5000, candidatesTokenCount: 65000, thoughtsTokenCount: 68000, totalTokenCount: 138000 }
    }
  ];
  const run = executeWorkflowGraph(ppjCand, {
    entryNodeName: 'Panel Judge Call',
    terminalStopNodes: ['Store Reply'],
    inputItems: makePpjGoogleInput(),
    httpMock: ({ runIdx }) => hops[runIdx]
  });
  assert.strictEqual(run.recordedCalls.length, 2, 'Must stop after hop 2 because 263000 >= 262144');
  const resp = JSON.parse(run.terminalOutputs['Store Reply'][0][0].json.payload.response_text);
  assert.strictEqual(resp.choices[0].message.content, 'part1-part2');
  assert.strictEqual(resp.choices[0].finish_reason, 'length');
  assert.strictEqual(resp.usageMetadata.candidatesTokenCount + resp.usageMetadata.thoughtsTokenCount, 263000);
  assert.deepStrictEqual(resp.long_decode, {
    hops: 2,
    hop_cap: 4,
    token_cap: 262144,
    truncated_by_hop_cap: false,
    truncated_by_token_cap: true,
    final_finish_reason: 'CONTINUATION'
  });
  return 'calls=2 acc_out=263000>=262144 truncated_by_token_cap=true';
});

// ==================== T1.5 ====================
check('T1.5', 'Single-hop controls (ppj_308 STOP, MAX_TOKENS, missing token, SAFETY) & Hop-2 HTTP error', () => {
  // T1.5a: ppj_308 STOP
  const r308 = executeWorkflowGraph(ppjCand, {
    entryNodeName: 'Panel Judge Call',
    terminalStopNodes: ['Store Reply'],
    inputItems: makePpjGoogleInput({ slot: 308 }),
    httpMock: () => JSON.parse(JSON.stringify(fixture.ppj_308_gemini_stop))
  });
  assert.strictEqual(r308.recordedCalls.length, 1);
  const o308 = JSON.parse(r308.terminalOutputs['Store Reply'][0][0].json.payload.response_text);
  assert.strictEqual(o308.choices[0].finish_reason, 'stop');
  assert.strictEqual(o308.long_decode, undefined);
  assert(!('_gem_continue' in o308));

  // T1.5b: MAX_TOKENS
  const rMaxTok = executeWorkflowGraph(ppjCand, {
    entryNodeName: 'Panel Judge Call',
    terminalStopNodes: ['Store Reply'],
    inputItems: makePpjGoogleInput(),
    httpMock: () => ({
      candidates: [{ content: { role: 'model', parts: [{ text: 'maxed out' }] }, finishReason: 'MAX_TOKENS' }],
      usageMetadata: { promptTokenCount: 100, candidatesTokenCount: 64000, totalTokenCount: 64100 }
    })
  });
  assert.strictEqual(rMaxTok.recordedCalls.length, 1);
  assert.strictEqual(JSON.parse(rMaxTok.terminalOutputs['Store Reply'][0][0].json.payload.response_text).choices[0].finish_reason, 'length');

  // T1.5c: CONTINUATION with missing continuationToken -> fails closed to single hop + length
  const rNoTok = executeWorkflowGraph(ppjCand, {
    entryNodeName: 'Panel Judge Call',
    terminalStopNodes: ['Store Reply'],
    inputItems: makePpjGoogleInput(),
    httpMock: () => ({
      candidates: [{ content: { role: 'model', parts: [{ text: 'no token' }] }, finishReason: 'CONTINUATION' }],
      usageMetadata: { promptTokenCount: 100, candidatesTokenCount: 200, totalTokenCount: 300 }
    })
  });
  assert.strictEqual(rNoTok.recordedCalls.length, 1);
  assert.strictEqual(JSON.parse(rNoTok.terminalOutputs['Store Reply'][0][0].json.payload.response_text).choices[0].finish_reason, 'length');

  // T1.5d: SAFETY
  const rSafe = executeWorkflowGraph(ppjCand, {
    entryNodeName: 'Panel Judge Call',
    terminalStopNodes: ['Store Reply'],
    inputItems: makePpjGoogleInput(),
    httpMock: () => ({
      candidates: [{ content: { role: 'model', parts: [{ text: '' }] }, finishReason: 'SAFETY' }],
      usageMetadata: { promptTokenCount: 100, candidatesTokenCount: 0, totalTokenCount: 100 }
    })
  });
  assert.strictEqual(rSafe.recordedCalls.length, 1);
  assert.strictEqual(JSON.parse(rSafe.terminalOutputs['Store Reply'][0][0].json.payload.response_text).choices[0].finish_reason, 'safety');

  // T1.5e (WALL-13766): Mid-loop Hop 2 HTTP/API error preserves Hop 1 partial text as MAX_TOKENS/length + usage/cost + long_decode
  const rErr = executeWorkflowGraph(ppjCand, {
    entryNodeName: 'Panel Judge Call',
    terminalStopNodes: ['Store Reply'],
    inputItems: makePpjGoogleInput(),
    httpMock: ({ runIdx }) => (runIdx === 0
      ? {
        candidates: [{ content: { role: 'model', parts: [{ text: 'partial-' }] }, finishReason: 'CONTINUATION', continuationToken: 'tok-e' }],
        usageMetadata: { promptTokenCount: 4000, candidatesTokenCount: 15000, thoughtsTokenCount: 5000, totalTokenCount: 24000 },
        cost_usd: 0.03,
        modelVersion: 'gemini-2.5-pro',
        responseId: 'resp-hop1'
      }
      : { error: { message: 'rate limit exceeded', statusCode: 429 } })
  });
  assert.strictEqual(rErr.recordedCalls.length, 2);
  const oErr = JSON.parse(rErr.terminalOutputs['Store Reply'][0][0].json.payload.response_text);
  assert(!('_gem_continue' in oErr), '_gem_continue leaked into hop2-error cut payload');
  assert.strictEqual(oErr.error, undefined, 'Hop >= 2 error with prior text must not return {error}');
  assert.strictEqual(oErr.choices[0].message.content, 'partial-');
  assert.strictEqual(oErr.choices[0].finish_reason, 'length');
  assert.strictEqual(oErr.usageMetadata.candidatesTokenCount, 15000);
  assert.strictEqual(oErr.usageMetadata.thoughtsTokenCount, 5000);
  assert.strictEqual(oErr.cost_usd, 0.03);
  assert.deepStrictEqual(oErr.long_decode, {
    hops: 2,
    hop_cap: 4,
    token_cap: 262144,
    truncated_by_hop_cap: false,
    truncated_by_token_cap: false,
    truncated_by_hop_error: true,
    error_on_hop: 2,
    partial_text_len: 8,
    hop_error: '429: rate limit exceeded',
    final_finish_reason: 'MAX_TOKENS'
  });

  // T1.5f: Hop 1 error (zero prior successful hops) continues to emit { error } & strips _gem_continue
  const rHop1Err = executeWorkflowGraph(ppjCand, {
    entryNodeName: 'Panel Judge Call',
    terminalStopNodes: ['Store Reply'],
    inputItems: makePpjGoogleInput(),
    httpMock: () => ({ error: { message: 'bad api key', statusCode: 401 } })
  });
  assert.strictEqual(rHop1Err.recordedCalls.length, 1);
  const oHop1Err = JSON.parse(rHop1Err.terminalOutputs['Store Reply'][0][0].json.payload.response_text);
  assert(!('_gem_continue' in oHop1Err));
  assert.strictEqual(oHop1Err.error.message, 'bad api key');
  assert.strictEqual(oHop1Err.error.statusCode, 401);
  return 'ppj_308=stop MAX_TOKENS=length missing_tok=length SAFETY=safety hop2_err=partial_length hop1_err=error_clean';
});

// ==================== T2.1 ====================
check('T2.1', 'Direct LLM Call 3-item multi-hop Gemini batch + error cleanup + ppj_310 OpenRouter pass-through', () => {
  // T2.1a: 3-item batch entering Direct LLM Call simultaneously:
  //   item 0 -> finishes in 1 hop (STOP)
  //   item 1 -> finishes in 2 hops (CONTINUATION -> STOP)
  //   item 2 -> finishes in 3 hops (CONTINUATION -> CONTINUATION -> STOP)
  const batchInputs = [
    { json: { fam: 'google', model: 'gemini-2.5-pro', conv_id: 'c0', stage: 's0', body: { messages: [{ role: 'user', content: 'Item0 prompt' }], max_tokens: 32000 } } },
    { json: { fam: 'google', model: 'gemini-2.5-pro', conv_id: 'c1', stage: 's1', body: { messages: [{ role: 'user', content: 'Item1 prompt' }], max_tokens: 32000 } } },
    { json: { fam: 'google', model: 'gemini-3.1-pro', conv_id: 'c2', stage: 's2', body: { messages: [{ role: 'user', content: 'Item2 prompt' }], max_tokens: 32000 } } }
  ];
  const directRun = executeWorkflowGraph(directCand, {
    entryNodeName: 'Direct LLM In',
    inputItems: batchInputs,
    httpMock: ({ body }) => {
      const prompt = body.contents[0].parts[0].text;
      const tok = body.continuationToken || '';
      if (prompt === 'Item0 prompt') {
        return {
          candidates: [{ content: { role: 'model', parts: [{ text: 'R0-done' }] }, finishReason: 'STOP' }],
          usageMetadata: { promptTokenCount: 100, candidatesTokenCount: 10, totalTokenCount: 110 }
        };
      }
      if (prompt === 'Item1 prompt') {
        if (!tok) {
          return {
            candidates: [{ content: { role: 'model', parts: [{ text: 'R1-a+' }] }, finishReason: 'CONTINUATION', continuationToken: 't1-1' }],
            usageMetadata: { promptTokenCount: 200, candidatesTokenCount: 20, thoughtsTokenCount: 5, totalTokenCount: 225 }
          };
        }
        assert.strictEqual(tok, 't1-1');
        return {
          candidates: [{ content: { role: 'model', parts: [{ text: 'R1-b' }] }, finishReason: 'STOP' }],
          usageMetadata: { promptTokenCount: 200, candidatesTokenCount: 30, totalTokenCount: 230 }
        };
      }
      if (prompt === 'Item2 prompt') {
        if (!tok) {
          return {
            candidates: [{ content: { role: 'model', parts: [{ text: 'R2-a+' }] }, finishReason: 'CONTINUATION', continuationToken: 't2-1' }],
            usageMetadata: { promptTokenCount: 300, candidatesTokenCount: 40, totalTokenCount: 340 }
          };
        }
        if (tok === 't2-1') {
          return {
            candidates: [{ content: { role: 'model', parts: [{ text: 'R2-b+' }] }, finishReason: 'CONTINUATION', continuationToken: 't2-2' }],
            usageMetadata: { promptTokenCount: 300, candidatesTokenCount: 50, totalTokenCount: 350 }
          };
        }
        assert.strictEqual(tok, 't2-2');
        return {
          candidates: [{ content: { role: 'model', parts: [{ text: 'R2-c' }] }, finishReason: 'STOP' }],
          usageMetadata: { promptTokenCount: 300, candidatesTokenCount: 60, totalTokenCount: 360 }
        };
      }
      throw new Error(`Unexpected prompt in Direct batch test: ${prompt}`);
    }
  });
  // Round 1 called 3 items, Round 2 called 2 pending items, Round 3 called 1 pending item = 6 HTTP calls total
  assert.strictEqual(directRun.recordedCalls.length, 6, 'Expected 3+2+1=6 HTTP calls in staggered batch');
  assert.strictEqual(directRun.runCounts.get('Normalize Direct Response'), 1, 'Normalize Direct Response must execute ONCE when all slots finish');
  const collectRunsDir = directRun.nodeOutputs.get('Gemini Hop Collect');
  const collectFinalDir = collectRunsDir[collectRunsDir.length - 1][0];
  collectFinalDir.forEach((it, idx) => {
    assert.deepStrictEqual(it.pairedItem, { item: idx }, 'Missing explicit pairedItem on Direct Gemini Hop Collect');
  });
  const outRuns = directRun.nodeOutputs.get('Normalize Direct Response');
  const normItems = outRuns[0][0].map((x) => x.json);
  assert.strictEqual(normItems.length, 3);
  assert.strictEqual(normItems[0].choices[0].message.content, 'R0-done');
  assert.strictEqual(normItems[1].choices[0].message.content, 'R1-a+R1-b');
  assert.strictEqual(normItems[2].choices[0].message.content, 'R2-a+R2-b+R2-c');
  assert.strictEqual(normItems[0].long_decode, undefined);
  assert.strictEqual(normItems[1].long_decode.hops, 2);
  assert.strictEqual(normItems[2].long_decode.hops, 3);
  assert.strictEqual(normItems[1].usageMetadata.candidatesTokenCount, 50);
  assert.strictEqual(normItems[2].usageMetadata.candidatesTokenCount, 150);
  for (const ni of normItems) assert(!('_gem_continue' in ni), '_gem_continue leaked in Direct normalized output');

  // T2.1b: Direct Hop-1 error preserves { error } and strips _gem_continue
  const directErrRun = executeWorkflowGraph(directCand, {
    entryNodeName: 'Direct LLM In',
    inputItems: [batchInputs[0]],
    httpMock: () => ({ error: { message: 'direct boom', status: 503 } })
  });
  const directErrOut = directErrRun.nodeOutputs.get('Normalize Direct Response')[0][0][0].json;
  assert(!('_gem_continue' in directErrOut), '_gem_continue leaked in Direct error output');
  assert.strictEqual(directErrOut.error.message, 'direct boom');

  // T2.1d: Direct staggered 3-item batch where item 1 hits Hop-2 503 error (WALL-13766 preserves Hop-1 partial text cleanly)
  const batchErrRun = executeWorkflowGraph(directCand, {
    entryNodeName: 'Direct LLM In',
    inputItems: batchInputs,
    httpMock: ({ body }) => {
      const prompt = body.contents[0].parts[0].text;
      const tok = body.continuationToken || '';
      if (prompt === 'Item0 prompt') {
        return { candidates: [{ content: { role: 'model', parts: [{ text: 'B0-ok' }] }, finishReason: 'STOP' }], usageMetadata: { promptTokenCount: 100, candidatesTokenCount: 10, totalTokenCount: 110 } };
      }
      if (prompt === 'Item1 prompt') {
        if (!tok) return { candidates: [{ content: { role: 'model', parts: [{ text: 'B1-partial' }] }, finishReason: 'CONTINUATION', continuationToken: 'b1-t' }], usageMetadata: { promptTokenCount: 200, candidatesTokenCount: 20, totalTokenCount: 220 }, cost_usd: 0.02 };
        return { error: { message: 'upstream 503', statusCode: 503 } };
      }
      if (prompt === 'Item2 prompt') {
        if (!tok) return { candidates: [{ content: { role: 'model', parts: [{ text: 'B2-a+' }] }, finishReason: 'CONTINUATION', continuationToken: 'b2-t' }], usageMetadata: { promptTokenCount: 300, candidatesTokenCount: 30, totalTokenCount: 330 } };
        return { candidates: [{ content: { role: 'model', parts: [{ text: 'B2-b' }] }, finishReason: 'STOP' }], usageMetadata: { promptTokenCount: 300, candidatesTokenCount: 40, totalTokenCount: 340 } };
      }
      throw new Error(`Unexpected prompt: ${prompt}`);
    }
  });
  const bErrItems = batchErrRun.nodeOutputs.get('Normalize Direct Response')[0][0].map((x) => x.json);
  assert.strictEqual(bErrItems.length, 3);
  assert.strictEqual(bErrItems[0].choices[0].message.content, 'B0-ok');
  assert.strictEqual(bErrItems[0].choices[0].finish_reason, 'stop');
  assert.strictEqual(bErrItems[1].error, undefined);
  assert.strictEqual(bErrItems[1].choices[0].message.content, 'B1-partial');
  assert.strictEqual(bErrItems[1].choices[0].finish_reason, 'length');
  assert.strictEqual(bErrItems[1].long_decode.truncated_by_hop_error, true);
  assert.strictEqual(bErrItems[1].long_decode.error_on_hop, 2);
  assert.strictEqual(bErrItems[1].cost_usd, 0.02);
  assert.strictEqual(bErrItems[2].choices[0].message.content, 'B2-a+B2-b');
  assert.strictEqual(bErrItems[2].choices[0].finish_reason, 'stop');
  for (const bi of bErrItems) assert(!('_gem_continue' in bi));

  // T2.1c: Non-Google pass-through (ppj_310 OpenRouter) bypasses Gemini loop completely in BOTH workflows
  const ppj310Input = makePpjGoogleInput({
    slot: 310,
    provider: 'openrouter',
    model: 'qwen/qwen3-max-preview',
    seat: 'openrouter'
  });
  const ppj310CandRun = executeWorkflowGraph(ppjCand, {
    entryNodeName: 'Panel Judge Call',
    terminalStopNodes: ['Store Reply'],
    inputItems: ppj310Input,
    httpMock: () => JSON.parse(JSON.stringify(fixture.ppj_310_qwen4max_openai_passthrough))
  });
  const ppj310BaseRun = executeWorkflowGraph(ppjBase, {
    entryNodeName: 'Panel Judge Call',
    terminalStopNodes: ['Store Reply'],
    inputItems: ppj310Input,
    httpMock: () => JSON.parse(JSON.stringify(fixture.ppj_310_qwen4max_openai_passthrough))
  });
  assert.strictEqual(ppj310CandRun.runCounts.get('Gemini Hop Prep') || 0, 0, 'OpenRouter must bypass Gemini Hop Prep');
  assert.strictEqual(ppj310CandRun.runCounts.get('Gemini Hop Collect') || 0, 0, 'OpenRouter must bypass Gemini Hop Collect');
  assert.strictEqual(ppj310CandRun.recordedCalls[0].nodeName, 'Call openrouter');
  assert.deepStrictEqual(
    ppj310CandRun.terminalOutputs['Store Reply'],
    ppj310BaseRun.terminalOutputs['Store Reply'],
    'ppj_310 Store Reply payload changed vs Rev 21'
  );

  const dirOrInput = [{ json: { fam: 'openrouter', model: 'qwen/qwen3-max-preview', conv_id: 'c-or', stage: 's-or', body: { messages: [{ role: 'user', content: 'OpenRouter test' }], max_tokens: 16000 } } }];
  const dirOrRun = executeWorkflowGraph(directCand, {
    entryNodeName: 'Direct LLM In',
    inputItems: dirOrInput,
    httpMock: () => JSON.parse(JSON.stringify(fixture.ppj_310_qwen4max_openai_passthrough))
  });
  assert.strictEqual(dirOrRun.runCounts.get('Gemini Hop Prep') || 0, 0);
  assert.strictEqual(dirOrRun.recordedCalls[0].nodeName, 'Direct Call openrouter');
  return 'direct_batch_3=[1,2,3]hops_ordered=true direct_err_clean=true ppj_310_bypass=identical_to_rev21';
});

const failed = results.filter((r) => !r.pass);
console.log(`\nSUMMARY: ${results.length - failed.length}/${results.length} passed`);
if (failed.length > 0) process.exit(1);
