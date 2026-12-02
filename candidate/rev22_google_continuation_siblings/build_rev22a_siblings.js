#!/usr/bin/env node
'use strict';
/**
 * Build Revision 22A-Siblings (REV22A-GOOGLE-CONTINUATION-SIBLINGS) strictly offline:
 *   1. WALL-2024 Early Alternate (SX4ZWtgHNs96uBOo) <- live_snapshots/wf_early_alt_rev14_readback.json
 *   2. ODV1 Cure Call (c7366RPLb8vdMQg6)            <- live_snapshots/wf_cure_rev19_readback.json
 *
 * Adds the EXACT SAME bounded Google Gemini continuationToken multi-hop loop
 * (MAX_HOPS = 4, MAX_OUT_TOKENS = 262144) as Rev 22A (PPJ & Direct LLM Call), plus
 * FIX 1 ((frRaw === 'MAX_TOKENS' || frRaw === 'CONTINUATION') ? 'length') and entry-level
 * delete rawIt._gem_continue cleanup in Normalize Early Alt Response / Normalize Cure Response.
 *
 * Strictly zero modifications to candidate/rev22_google_continuation/, zero live n8n/Supabase/git
 * mutations, zero 04.0 reasoning keys, zero S3 model literals in added nodes, zero CR/em-dash.
 */
const assert = require('assert');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const C = require('../../tools/libcore');

const ROOT = path.resolve(__dirname, '../..');
const OUT_DIR = __dirname;

const BASE_EARLY_ALT = path.join(ROOT, 'live_snapshots/wf_early_alt_rev14_readback.json');
const BASE_CURE = path.join(ROOT, 'live_snapshots/wf_cure_rev19_readback.json');
const REV22A_MANIFEST = path.join(ROOT, 'candidate/rev22_google_continuation/manifest_rev22_google_continuation.json');
const REV22A_FIXTURE = path.join(ROOT, 'candidate/rev22_google_continuation/replay_data/rev22a_continuation_fixture.json');

const CAND_EARLY_ALT = path.join(OUT_DIR, 'wf_early_alt_rev22a_candidate.json');
const CAND_CURE = path.join(OUT_DIR, 'wf_cure_rev22a_candidate.json');
const REVERT_EARLY_ALT = path.join(OUT_DIR, 'revert_early_alt_rev22a.json');
const REVERT_CURE = path.join(OUT_DIR, 'revert_cure_rev22a.json');
const DIFF_MD = path.join(OUT_DIR, 's1_verbatim_diffs.md');
const MANIFEST_PATH = path.join(OUT_DIR, 'manifest_rev22a_siblings.json');
const FIXTURE_OUT = path.join(OUT_DIR, 'replay_data/siblings_continuation_fixture.json');

const sha256 = (s) => crypto.createHash('sha256').update(Buffer.from(String(s), 'utf8')).digest('hex');

const GEMINI_HOP_PREP_CODE = [
  "const rawIn = $input.all();",
  "const items = rawIn.map((it) => (it && it.json) || {});",
  "if (!items.length) return [];",
  "if (items[0]._gem_loop === true && items[0]._gem_slotState) {",
  "  return rawIn.map((it, idx) => ({",
  "    json: (it && it.json) || {},",
  "    pairedItem: (it && it.pairedItem !== undefined) ? it.pairedItem : { item: idx }",
  "  }));",
  "}",
  "const slots = items.map((it, idx) => ({",
  "  idx,",
  "  baseModel: it.model || (it.req_body && it.req_body.model) || '',",
  "  baseReqBody: it.req_body,",
  "  hops: 0,",
  "  textParts: [],",
  "  lastGoodModel: null,",
  "  lastGoodModelVersion: null,",
  "  lastGoodResponseId: null,",
  "  promptTokenCount: 0,",
  "  candidatesTokenCount: 0,",
  "  thoughtsTokenCount: 0,",
  "  cachedContentTokenCount: 0,",
  "  totalTokenCount: 0,",
  "  hasCached: false,",
  "  hasThoughts: false,",
  "  hasUsage: false,",
  "  serviceTier: null,",
  "  costSum: 0,",
  "  hasCost: false,",
  "  done: false,",
  "  result: null",
  "}));",
  "return rawIn.map((it, idx) => ({",
  "  json: {",
  "    model: slots[idx].baseModel,",
  "    req_body: (it && it.json && it.json.req_body),",
  "    _gem_loop: true,",
  "    _gem_orig_idx: idx,",
  "    _gem_slotState: idx === 0 ? slots : null",
  "  },",
  "  pairedItem: (it && it.pairedItem !== undefined) ? it.pairedItem : { item: idx }",
  "}));"
].join('\n');

const GEMINI_HOP_COLLECT_CODE = [
  "const MAX_HOPS = 4;",
  "const MAX_OUT_TOKENS = 262144;",
  "",
  "const runIdx = typeof $runIndex === 'number' ? $runIndex : 0;",
  "let prepItems = [];",
  "try {",
  "  prepItems = $('Gemini Hop Prep').all(0, runIdx).map((it) => (it && it.json) || {});",
  "} catch (e) {",
  "  prepItems = $('Gemini Hop Prep').all().map((it) => (it && it.json) || {});",
  "}",
  "const resps = $input.all().map((it) => (it && it.json) || {});",
  "const holder = prepItems.find((p) => Array.isArray(p && p._gem_slotState)) || {};",
  "const slots = JSON.parse(JSON.stringify(holder._gem_slotState || []));",
  "",
  "if (!slots.length) {",
  "  return resps.map((r, idx) => ({ json: Object.assign({}, r, { _gem_continue: false }), pairedItem: { item: idx } }));",
  "}",
  "",
  "const buildUsage = (s) => {",
  "  const accUsage = {",
  "    promptTokenCount: s.promptTokenCount,",
  "    candidatesTokenCount: s.candidatesTokenCount,",
  "    totalTokenCount: s.totalTokenCount || (s.promptTokenCount + s.candidatesTokenCount + s.thoughtsTokenCount)",
  "  };",
  "  if (s.hasThoughts) accUsage.thoughtsTokenCount = s.thoughtsTokenCount;",
  "  if (s.hasCached) accUsage.cachedContentTokenCount = s.cachedContentTokenCount;",
  "  if (s.serviceTier) accUsage.serviceTier = s.serviceTier;",
  "  return accUsage;",
  "};",
  "",
  "for (let i = 0; i < resps.length; i++) {",
  "  const resp = resps[i] || {};",
  "  const prep = prepItems[i] || {};",
  "  const slotIdx = typeof prep._gem_orig_idx === 'number' ? prep._gem_orig_idx : i;",
  "  const s = slots[slotIdx];",
  "  if (!s) continue;",
  "",
  "  s.hops += 1;",
  "",
  "  const um = resp.usageMetadata && typeof resp.usageMetadata === 'object' ? resp.usageMetadata : null;",
  "  if (um) {",
  "    s.promptTokenCount += Number(um.promptTokenCount) || 0;",
  "    s.candidatesTokenCount += Number(um.candidatesTokenCount) || 0;",
  "    if (um.thoughtsTokenCount != null) {",
  "      s.thoughtsTokenCount += Number(um.thoughtsTokenCount) || 0;",
  "      s.hasThoughts = true;",
  "    }",
  "    if (um.cachedContentTokenCount != null) {",
  "      s.cachedContentTokenCount += Number(um.cachedContentTokenCount) || 0;",
  "      s.hasCached = true;",
  "    }",
  "    s.totalTokenCount += Number(um.totalTokenCount) || ((Number(um.promptTokenCount) || 0) + (Number(um.candidatesTokenCount) || 0) + (Number(um.thoughtsTokenCount) || 0));",
  "    if (um.serviceTier) s.serviceTier = um.serviceTier;",
  "    s.hasUsage = true;",
  "  }",
  "",
  "  if (resp.cost_usd != null && resp.cost_usd !== '' && Number.isFinite(Number(resp.cost_usd))) {",
  "    s.costSum += Number(resp.cost_usd);",
  "    s.hasCost = true;",
  "  }",
  "",
  "  if (resp.error) {",
  "    const combinedErrText = s.textParts.join('');",
  "    const rawErr = resp.error;",
  "    const errMsg = typeof rawErr === 'string'",
  "      ? rawErr",
  "      : String((rawErr && (rawErr.message || rawErr.description || rawErr.status || rawErr.statusCode || rawErr.code)) || JSON.stringify(rawErr));",
  "    const errCode = rawErr && typeof rawErr === 'object' ? (rawErr.statusCode || rawErr.status || rawErr.code || null) : null;",
  "    const shortHopErr = (((errCode && !errMsg.includes(String(errCode))) ? (String(errCode) + ': ') : '') + errMsg).slice(0, 200);",
  "    if (s.hops > 1 || combinedErrText.length > 0) {",
  "      const cutOut = {",
  "        candidates: [{",
  "          content: { role: 'model', parts: [{ text: combinedErrText }] },",
  "          finishReason: 'MAX_TOKENS',",
  "          index: 0",
  "        }],",
  "        long_decode: {",
  "          hops: s.hops,",
  "          hop_cap: MAX_HOPS,",
  "          token_cap: MAX_OUT_TOKENS,",
  "          truncated_by_hop_cap: false,",
  "          truncated_by_token_cap: false,",
  "          truncated_by_hop_error: true,",
  "          error_on_hop: s.hops,",
  "          partial_text_len: combinedErrText.length,",
  "          hop_error: shortHopErr,",
  "          final_finish_reason: 'MAX_TOKENS'",
  "        }",
  "      };",
  "      if (s.lastGoodModel) cutOut.model = s.lastGoodModel;",
  "      else if (s.baseModel) cutOut.model = s.baseModel;",
  "      if (s.lastGoodModelVersion) cutOut.modelVersion = s.lastGoodModelVersion;",
  "      if (s.lastGoodResponseId) cutOut.responseId = s.lastGoodResponseId;",
  "      if (s.hasUsage) cutOut.usageMetadata = buildUsage(s);",
  "      if (s.hasCost) cutOut.cost_usd = Number(s.costSum.toFixed(10));",
  "      s.done = true;",
  "      s.baseReqBody = null;",
  "      s.pendingToken = null;",
  "      s.result = cutOut;",
  "      continue;",
  "    }",
  "    const errOut = Object.assign({}, resp);",
  "    if (s.hasUsage) errOut.usageMetadata = buildUsage(s);",
  "    if (s.hasCost) errOut.cost_usd = Number(s.costSum.toFixed(10));",
  "    if (!errOut.model && s.baseModel) errOut.model = s.baseModel;",
  "    s.done = true;",
  "    s.baseReqBody = null;",
  "    s.pendingToken = null;",
  "    s.result = errOut;",
  "    continue;",
  "  }",
  "",
  "  if (resp.model) s.lastGoodModel = resp.model;",
  "  if (resp.modelVersion) s.lastGoodModelVersion = resp.modelVersion;",
  "  if (resp.responseId) s.lastGoodResponseId = resp.responseId;",
  "",
  "  const cands = Array.isArray(resp.candidates) ? resp.candidates : [];",
  "  const c0 = cands[0] || null;",
  "  const parts = c0 && c0.content && Array.isArray(c0.content.parts) ? c0.content.parts : [];",
  "  const visibleHopText = parts",
  "    .filter((p) => p && !p.thought && typeof p.text === 'string')",
  "    .map((p) => p.text)",
  "    .join('');",
  "  if (visibleHopText) s.textParts.push(visibleHopText);",
  "",
  "  const frRaw = c0 && c0.finishReason != null ? String(c0.finishReason).toUpperCase() : '';",
  "  const tok = c0 && typeof c0.continuationToken === 'string' ? c0.continuationToken : '';",
  "  const accOutTokens = s.candidatesTokenCount + s.thoughtsTokenCount;",
  "",
  "  const wantsContinue = frRaw === 'CONTINUATION' && tok.length > 0;",
  "  const hitHopCap = wantsContinue && s.hops >= MAX_HOPS;",
  "  const hitTokenCap = wantsContinue && accOutTokens >= MAX_OUT_TOKENS;",
  "",
  "  if (wantsContinue && !hitHopCap && !hitTokenCap) {",
  "    s.pendingToken = tok;",
  "    continue;",
  "  }",
  "",
  "  const merged = Object.assign({}, resp);",
  "  delete merged.continuationToken;",
  "  const combinedText = s.textParts.join('');",
  "  if (cands.length) {",
  "    const finalCand = Object.assign({}, c0, {",
  "      content: Object.assign({}, (c0 && c0.content) || { role: 'model' }, {",
  "        parts: [{ text: combinedText }]",
  "      }),",
  "      finishReason: (c0 && c0.finishReason) || 'STOP'",
  "    });",
  "    delete finalCand.continuationToken;",
  "    merged.candidates = [finalCand].concat(cands.slice(1));",
  "  }",
  "  if (s.hasUsage) merged.usageMetadata = buildUsage(s);",
  "  if (s.hasCost) merged.cost_usd = Number(s.costSum.toFixed(10));",
  "  if (!merged.model && !merged.modelVersion && s.baseModel) merged.model = s.baseModel;",
  "  if (s.hops > 1 || hitHopCap || hitTokenCap) {",
  "    merged.long_decode = {",
  "      hops: s.hops,",
  "      hop_cap: MAX_HOPS,",
  "      token_cap: MAX_OUT_TOKENS,",
  "      truncated_by_hop_cap: Boolean(hitHopCap),",
  "      truncated_by_token_cap: Boolean(hitTokenCap),",
  "      final_finish_reason: frRaw || 'STOP'",
  "    };",
  "  }",
  "  s.done = true;",
  "  s.baseReqBody = null;",
  "  s.pendingToken = null;",
  "  s.result = merged;",
  "}",
  "",
  "const pending = slots.filter((s) => !s.done);",
  "if (pending.length) {",
  "  return pending.map((s, k) => {",
  "    const nextReq = JSON.parse(JSON.stringify(s.baseReqBody || {}));",
  "    nextReq.continuationToken = s.pendingToken;",
  "    return {",
  "      json: {",
  "        model: s.baseModel,",
  "        req_body: nextReq,",
  "        _gem_loop: true,",
  "        _gem_continue: true,",
  "        _gem_orig_idx: s.idx,",
  "        _gem_slotState: k === 0 ? slots : null",
  "      },",
  "      pairedItem: { item: k }",
  "    };",
  "  });",
  "}",
  "",
  "return slots.map((s, idx) => ({",
  "  json: Object.assign({}, s.result || { error: { message: 'Gemini continuation loop exited cleanly without result' } }, {",
  "    _gem_continue: false",
  "  }),",
  "  pairedItem: { item: typeof s.idx === 'number' ? s.idx : idx }",
  "}));"
].join('\n');

function checkHygiene(code, label) {
  assert(!/\r/.test(code), `CR found in ${label}`);
  assert(!/\u2014/.test(code), `Em-dash U+2014 found in ${label}`);
  assert(!/(?:gpt-|claude-|grok-|qwen-|deepseek-|gemini-|mistral-|llama-|mimo-|muse-spark)/i.test(code), `S3 model literal in ${label}`);
  assert(!/\b(?:reasoning_effort|thinking_level|budget_tokens|thinkingBudget|thinkingConfig)\b/i.test(code), `04.0 key in ${label}`);
}

for (const [label, src] of [['Gemini Hop Prep', GEMINI_HOP_PREP_CODE], ['Gemini Hop Collect', GEMINI_HOP_COLLECT_CODE]]) {
  assert.strictEqual(C.compileCheck(src, label), null, `${label} failed compileCheck`);
  checkHygiene(src, label);
}

// Enforce 4-workflow hash parity against Rev 22A manifest (read-only)
const rev22aManifest = JSON.parse(fs.readFileSync(REV22A_MANIFEST, 'utf8'));
assert.strictEqual(sha256(GEMINI_HOP_PREP_CODE), rev22aManifest.shared_added_nodes['Gemini Hop Prep'].sha256, 'Gemini Hop Prep SHA differs from Rev 22A');
assert.strictEqual(sha256(GEMINI_HOP_COLLECT_CODE), rev22aManifest.shared_added_nodes['Gemini Hop Collect'].sha256, 'Gemini Hop Collect SHA differs from Rev 22A');

function buildSibling(opts) {
  const raw = fs.readFileSync(opts.basePath, 'utf8');
  const loaded = C.loadWorkflow(raw);
  const wf = loaded.wf;
  const baseWfCopy = JSON.parse(JSON.stringify(wf));

  const routeNode = wf.nodes.find((n) => n.name === opts.routeNodeName);
  const gemHttpNode = wf.nodes.find((n) => n.name === opts.geminiHttpNodeName);
  const outNode = wf.nodes.find((n) => n.name === opts.outNodeName);
  assert(routeNode && gemHttpNode && outNode, `Missing expected nodes in ${wf.name}`);
  assert.strictEqual(wf.connections[opts.routeNodeName].main[2][0].node, opts.geminiHttpNodeName, `Expected route output 2 -> ${opts.geminiHttpNodeName}`);
  assert.strictEqual(wf.connections[opts.geminiHttpNodeName].main[0][0].node, opts.outNodeName, `Expected ${opts.geminiHttpNodeName} -> ${opts.outNodeName}`);

  // Patch outNode: FIX 1 (CONTINUATION -> 'length') + entry-level delete rawIt._gem_continue
  const oldOutCode = outNode.parameters.jsCode;
  const fix1Target = "      const fr = frRaw === 'STOP' ? 'stop' : (frRaw === 'MAX_TOKENS' ? 'length' : frRaw.toLowerCase());";
  const fix1Repl = "      const fr = frRaw === 'STOP' ? 'stop' : ((frRaw === 'MAX_TOKENS' || frRaw === 'CONTINUATION') ? 'length' : frRaw.toLowerCase());";
  assert(oldOutCode.includes(fix1Target), `Missing FIX 1 target in ${opts.outNodeName}`);
  assert.strictEqual(oldOutCode.indexOf(fix1Target), oldOutCode.lastIndexOf(fix1Target), `Non-unique FIX 1 target in ${opts.outNodeName}`);

  let newOutCode = oldOutCode.replace(fix1Target, fix1Repl);
  assert(newOutCode.includes(opts.cleanupTarget), `Missing cleanup target in ${opts.outNodeName}`);
  assert.strictEqual(newOutCode.indexOf(opts.cleanupTarget), newOutCode.lastIndexOf(opts.cleanupTarget), `Non-unique cleanup target in ${opts.outNodeName}`);
  newOutCode = newOutCode.replace(opts.cleanupTarget, opts.cleanupRepl);

  assert.strictEqual(C.compileCheck(newOutCode, opts.outNodeName), null);
  checkHygiene(newOutCode, opts.outNodeName);
  outNode.parameters.jsCode = newOutCode;

  const existingIds = new Set(wf.nodes.map((n) => n.id));
  for (const name of ['Gemini Hop Prep', 'Gemini Hop Collect', 'Gemini Continue?']) {
    assert(!wf.nodes.some((n) => n.name === name), `Node ${name} already exists in ${wf.name}`);
  }
  for (const nid of [opts.ids.prep, opts.ids.collect, opts.ids.ifNode]) {
    assert(!existingIds.has(nid), `Duplicate node id ${nid} in ${wf.name}`);
  }

  const prepNode = {
    id: opts.ids.prep,
    name: 'Gemini Hop Prep',
    type: 'n8n-nodes-base.code',
    typeVersion: 2,
    position: opts.positions.prep,
    parameters: { jsCode: GEMINI_HOP_PREP_CODE }
  };

  const collectNode = {
    id: opts.ids.collect,
    name: 'Gemini Hop Collect',
    type: 'n8n-nodes-base.code',
    typeVersion: 2,
    position: opts.positions.collect,
    parameters: { jsCode: GEMINI_HOP_COLLECT_CODE }
  };

  const ifNode = {
    id: opts.ids.ifNode,
    name: 'Gemini Continue?',
    type: 'n8n-nodes-base.if',
    typeVersion: 2.2,
    position: opts.positions.ifNode,
    parameters: {
      conditions: {
        combinator: 'and',
        conditions: [
          {
            id: opts.ids.condId,
            leftValue: '={{ Boolean($json._gem_continue) && $runIndex < 4 }}',
            operator: {
              operation: 'true',
              singleValue: true,
              type: 'boolean'
            },
            rightValue: ''
          }
        ],
        options: {
          caseSensitive: true,
          leftValue: '',
          typeValidation: 'loose',
          version: 1
        }
      },
      options: {}
    }
  };

  wf.nodes.push(prepNode, collectNode, ifNode);

  // Rewire Gemini route[2] cleanly through bounded continuation loop
  wf.connections[opts.routeNodeName].main[2] = [{ node: 'Gemini Hop Prep', type: 'main', index: 0 }];
  wf.connections['Gemini Hop Prep'] = { main: [[{ node: opts.geminiHttpNodeName, type: 'main', index: 0 }]] };
  wf.connections[opts.geminiHttpNodeName].main[0] = [{ node: 'Gemini Hop Collect', type: 'main', index: 0 }];
  wf.connections['Gemini Hop Collect'] = { main: [[{ node: 'Gemini Continue?', type: 'main', index: 0 }]] };
  wf.connections['Gemini Continue?'] = {
    main: [
      [{ node: 'Gemini Hop Prep', type: 'main', index: 0 }],
      [{ node: opts.outNodeName, type: 'main', index: 0 }]
    ]
  };

  // Validate zero orphaned connections or missing node targets
  const nodeSet = new Set(wf.nodes.map((n) => n.name));
  for (const [src, conn] of Object.entries(wf.connections)) {
    assert(nodeSet.has(src), `Orphan connection source ${src}`);
    for (const branch of (conn.main || [])) {
      for (const edge of (branch || [])) {
        assert(nodeSet.has(edge.node), `Dangling connection target ${src} -> ${edge.node}`);
      }
    }
  }

  const outObj = loaded.wrapper ? { ...loaded.wrapper, workflow: wf } : wf;
  const candText = JSON.stringify(outObj, null, 0);
  fs.writeFileSync(opts.candPath, candText);

  const revertDoc = {
    package: 'rev22_google_continuation_siblings',
    note: 'Revert = restore exact baseline nodes (deleting the 3 added loop nodes and restoring FIX 1 + cleanup node) and exact baseline connections.',
    workflow: baseWfCopy.id,
    name: baseWfCopy.name,
    versionId: baseWfCopy.versionId,
    base_file: path.relative(ROOT, opts.basePath).replace(/\\/g, '/'),
    base_file_sha256: sha256(raw),
    cand_file: path.relative(ROOT, opts.candPath).replace(/\\/g, '/'),
    cand_file_sha256: sha256(candText),
    added_nodes: ['Gemini Hop Prep', 'Gemini Hop Collect', 'Gemini Continue?'],
    modified_nodes: [
      {
        node: opts.outNodeName,
        id: outNode.id,
        base_sha256: sha256(oldOutCode),
        cand_sha256: sha256(newOutCode),
        base_jsCode: oldOutCode
      }
    ],
    modified_connections: {
      [opts.routeNodeName]: baseWfCopy.connections[opts.routeNodeName],
      [opts.geminiHttpNodeName]: baseWfCopy.connections[opts.geminiHttpNodeName]
    },
    base_nodes: baseWfCopy.nodes,
    base_connections: baseWfCopy.connections
  };
  fs.writeFileSync(opts.revertPath, JSON.stringify(revertDoc, null, 1) + '\n');

  return {
    wfId: wf.id,
    wfName: wf.name,
    versionId: wf.versionId,
    baseNodesCount: baseWfCopy.nodes.length,
    candNodesCount: wf.nodes.length,
    outNode: opts.outNodeName,
    oldOutSha256: sha256(oldOutCode),
    newOutSha256: sha256(newOutCode),
    prepSha256: sha256(GEMINI_HOP_PREP_CODE),
    collectSha256: sha256(GEMINI_HOP_COLLECT_CODE)
  };
}

const earlyAltRes = buildSibling({
  basePath: BASE_EARLY_ALT,
  candPath: CAND_EARLY_ALT,
  revertPath: REVERT_EARLY_ALT,
  routeNodeName: 'Early Alt Route',
  geminiHttpNodeName: 'Early Alt Call gemini',
  outNodeName: 'Normalize Early Alt Response',
  cleanupTarget: '  const out = normalizeEnvelope((it && it.json) || {}, req && req.model);',
  cleanupRepl: '  const rawIt = Object.assign({}, (it && it.json) || {});\n  delete rawIt._gem_continue;\n  const out = normalizeEnvelope(rawIt, req && req.model);',
  ids: {
    prep: '22a00003-0001-4000-8000-000000000001',
    collect: '22a00003-0002-4000-8000-000000000002',
    ifNode: '22a00003-0003-4000-8000-000000000003',
    condId: '22a00003-0004-4000-8000-000000000004'
  },
  positions: {
    prep: [500, -140],
    collect: [740, -180],
    ifNode: [740, -60]
  }
});

const cureRes = buildSibling({
  basePath: BASE_CURE,
  candPath: CAND_CURE,
  revertPath: REVERT_CURE,
  routeNodeName: 'Cure Call Route',
  geminiHttpNodeName: 'Cure Call gemini',
  outNodeName: 'Normalize Cure Response',
  cleanupTarget: '  return { json: normalizeEnvelope((it && it.json) || {}, req && req.model) };',
  cleanupRepl: '  const rawIt = Object.assign({}, (it && it.json) || {});\n  delete rawIt._gem_continue;\n  return { json: normalizeEnvelope(rawIt, req && req.model) };',
  ids: {
    prep: '22a00004-0001-4000-8000-000000000001',
    collect: '22a00004-0002-4000-8000-000000000002',
    ifNode: '22a00004-0003-4000-8000-000000000003',
    condId: '22a00004-0004-4000-8000-000000000004'
  },
  positions: {
    prep: [460, -140],
    collect: [720, -180],
    ifNode: [720, -60]
  }
});

// Create self-contained replay fixture excerpt from Rev 22A Run 44407 fixture (read-only source)
const srcFx = JSON.parse(fs.readFileSync(REV22A_FIXTURE, 'utf8'));
const sibFx = {
  description: 'Self-contained Run 44407 fixture excerpt for Rev 22A-Siblings (ppj_308 STOP, ppj_309 CONTINUATION, ppj_310 OpenRouter passthrough).',
  ppj_308_gemini_stop: srcFx.ppj_308_gemini_stop,
  ppj_309_gemini_hop1_continuation: srcFx.ppj_309_gemini_hop1_continuation,
  ppj_310_qwen4max_openai_passthrough: srcFx.ppj_310_qwen4max_openai_passthrough,
  ppj_309_expected_hop1_text_len: srcFx.ppj_309_expected_hop1_text_len
};
fs.mkdirSync(path.dirname(FIXTURE_OUT), { recursive: true });
fs.writeFileSync(FIXTURE_OUT, JSON.stringify(sibFx, null, 2) + '\n');

const canonOut = execFileSync(
  'python',
  [path.join(ROOT, 'tools/verify_canon_md5.py'), BASE_EARLY_ALT, CAND_EARLY_ALT, BASE_CURE, CAND_CURE],
  { encoding: 'utf8' }
).trim().split(/\r?\n/);

const parseCanon = (line) => {
  const m = line.match(/canon_md5=([0-9a-f]+)\s+canon_bytes=(\d+)/);
  assert(m, `Could not parse verify_canon_md5 line: ${line}`);
  return { canon_md5: m[1], canon_bytes: Number(m[2]) };
};

const canon = {
  base_early_alt: parseCanon(canonOut[0]),
  cand_early_alt: parseCanon(canonOut[1]),
  base_cure: parseCanon(canonOut[2]),
  cand_cure: parseCanon(canonOut[3])
};

const diffMd = [
  '# Revision 22A-Siblings (`REV22A-GOOGLE-CONTINUATION-SIBLINGS`) Verbatim Diffs (`s1_verbatim_diffs`)',
  '',
  `- **Base Early Alternate (Rev 14):** \`live_snapshots/wf_early_alt_rev14_readback.json\` (\`id=${earlyAltRes.wfId}\`, \`versionId=${earlyAltRes.versionId}\`, \`nodes=${earlyAltRes.baseNodesCount}\`, \`canon_md5=${canon.base_early_alt.canon_md5}\`, \`canon_bytes=${canon.base_early_alt.canon_bytes}\`)`,
  `- **Candidate Early Alternate (Rev 22A):** \`candidate/rev22_google_continuation_siblings/wf_early_alt_rev22a_candidate.json\` (\`nodes=${earlyAltRes.candNodesCount}\`, \`canon_md5=${canon.cand_early_alt.canon_md5}\`, \`canon_bytes=${canon.cand_early_alt.canon_bytes}\`)`,
  `- **Base ODV1 Cure Call (Rev 19):** \`live_snapshots/wf_cure_rev19_readback.json\` (\`id=${cureRes.wfId}\`, \`versionId=${cureRes.versionId}\`, \`nodes=${cureRes.baseNodesCount}\`, \`canon_md5=${canon.base_cure.canon_md5}\`, \`canon_bytes=${canon.base_cure.canon_bytes}\`)`,
  `- **Candidate ODV1 Cure Call (Rev 22A):** \`candidate/rev22_google_continuation_siblings/wf_cure_rev22a_candidate.json\` (\`nodes=${cureRes.candNodesCount}\`, \`canon_md5=${canon.cand_cure.canon_md5}\`, \`canon_bytes=${canon.cand_cure.canon_bytes}\`)`,
  '',
  '## 1. Graph Topology Change (4-Workflow Parity with PPJ & Direct LLM Call)',
  '',
  '```diff',
  '- Route[2] -> Early Alt Call gemini / Cure Call gemini -> Normalize Early Alt Response / Normalize Cure Response',
  '+ Route[2] -> Gemini Hop Prep -> Early Alt Call gemini / Cure Call gemini -> Gemini Hop Collect -> Gemini Continue? (IF v2.2)',
  '+   Gemini Continue? [true:  Boolean($json._gem_continue) && $runIndex < 4] -> Gemini Hop Prep',
  '+   Gemini Continue? [false] -> Normalize Early Alt Response / Normalize Cure Response',
  '```',
  '',
  '- Loop limits (`MAX_HOPS = 4`, `MAX_OUT_TOKENS = 262144` generated `candidatesTokenCount + thoughtsTokenCount`) and `Gemini Hop Prep` / `Gemini Hop Collect` code are 100% byte-identical across all 4 Google-calling sub-workflows (`Panel Judge Call`, `Direct LLM Call`, `WALL-2024 Early Alternate`, `ODV1 Cure Call`).',
  '',
  '## 2. Shared Added Nodes (`Gemini Hop Prep` & `Gemini Hop Collect`)',
  '',
  `- **\`Gemini Hop Prep\` jsCode sha256 (4-workflow identical):** \`${earlyAltRes.prepSha256}\``,
  `- **\`Gemini Hop Collect\` jsCode sha256 (4-workflow identical):** \`${earlyAltRes.collectSha256}\``,
  '',
  '```javascript',
  GEMINI_HOP_PREP_CODE,
  '```',
  '',
  '```javascript',
  GEMINI_HOP_COLLECT_CODE,
  '```',
  '',
  '## 3. Verbatim Diffs in `Normalize Early Alt Response` and `Normalize Cure Response`',
  '',
  '```diff',
  '--- a/WALL-2024 Early Alternate :: Normalize Early Alt Response',
  '+++ b/WALL-2024 Early Alternate :: Normalize Early Alt Response',
  "-      const fr = frRaw === 'STOP' ? 'stop' : (frRaw === 'MAX_TOKENS' ? 'length' : frRaw.toLowerCase());",
  "+      const fr = frRaw === 'STOP' ? 'stop' : ((frRaw === 'MAX_TOKENS' || frRaw === 'CONTINUATION') ? 'length' : frRaw.toLowerCase());",
  '-  const out = normalizeEnvelope((it && it.json) || {}, req && req.model);',
  '+  const rawIt = Object.assign({}, (it && it.json) || {});',
  '+  delete rawIt._gem_continue;',
  '+  const out = normalizeEnvelope(rawIt, req && req.model);',
  '--- a/ODV1 Cure Call :: Normalize Cure Response',
  '+++ b/ODV1 Cure Call :: Normalize Cure Response',
  "-      const fr = frRaw === 'STOP' ? 'stop' : (frRaw === 'MAX_TOKENS' ? 'length' : frRaw.toLowerCase());",
  "+      const fr = frRaw === 'STOP' ? 'stop' : ((frRaw === 'MAX_TOKENS' || frRaw === 'CONTINUATION') ? 'length' : frRaw.toLowerCase());",
  '-  return { json: normalizeEnvelope((it && it.json) || {}, req && req.model) };',
  '+  const rawIt = Object.assign({}, (it && it.json) || {});',
  '+  delete rawIt._gem_continue;',
  '+  return { json: normalizeEnvelope(rawIt, req && req.model) };',
  '```',
  '',
  `- **Early Alternate \`Normalize Early Alt Response\` jsCode sha256:** \`${earlyAltRes.oldOutSha256}\` -> \`${earlyAltRes.newOutSha256}\``,
  `- **Cure Call \`Normalize Cure Response\` jsCode sha256:** \`${cureRes.oldOutSha256}\` -> \`${cureRes.newOutSha256}\``,
  '- Preserves `if (req && req.__early) out.__early = req.__early;` in `Normalize Early Alt Response` via `prepList[i]` fallback per `#747`.'
].join('\n') + '\n';
fs.writeFileSync(DIFF_MD, diffMd);

const manifest = {
  package: 'REVISION 22A-SIBLINGS (REV22A-GOOGLE-CONTINUATION-SIBLINGS)',
  strictly_offline: true,
  base_early_alt: { path: 'live_snapshots/wf_early_alt_rev14_readback.json', id: earlyAltRes.wfId, versionId: earlyAltRes.versionId, nodes: earlyAltRes.baseNodesCount, ...canon.base_early_alt },
  base_cure: { path: 'live_snapshots/wf_cure_rev19_readback.json', id: cureRes.wfId, versionId: cureRes.versionId, nodes: cureRes.baseNodesCount, ...canon.base_cure },
  cand_early_alt: { path: 'candidate/rev22_google_continuation_siblings/wf_early_alt_rev22a_candidate.json', id: earlyAltRes.wfId, nodes: earlyAltRes.candNodesCount, ...canon.cand_early_alt, norm_old_sha256: earlyAltRes.oldOutSha256, norm_new_sha256: earlyAltRes.newOutSha256 },
  cand_cure: { path: 'candidate/rev22_google_continuation_siblings/wf_cure_rev22a_candidate.json', id: cureRes.wfId, nodes: cureRes.candNodesCount, ...canon.cand_cure, norm_old_sha256: cureRes.oldOutSha256, norm_new_sha256: cureRes.newOutSha256 },
  loop_limits: { max_hops: 4, max_out_tokens: 262144 },
  shared_added_nodes: {
    'Gemini Hop Prep': { sha256: earlyAltRes.prepSha256 },
    'Gemini Hop Collect': { sha256: earlyAltRes.collectSha256 },
    'Gemini Continue?': { type: 'n8n-nodes-base.if', typeVersion: 2.2 }
  },
  files: {
    early_alt_candidate: 'candidate/rev22_google_continuation_siblings/wf_early_alt_rev22a_candidate.json',
    cure_candidate: 'candidate/rev22_google_continuation_siblings/wf_cure_rev22a_candidate.json',
    revert_early_alt: 'candidate/rev22_google_continuation_siblings/revert_early_alt_rev22a.json',
    revert_cure: 'candidate/rev22_google_continuation_siblings/revert_cure_rev22a.json',
    diffs: 'candidate/rev22_google_continuation_siblings/s1_verbatim_diffs.md',
    fixture: 'candidate/rev22_google_continuation_siblings/replay_data/siblings_continuation_fixture.json',
    verifier: 'candidate/rev22_google_continuation_siblings/verify_rev22a_siblings.js'
  }
};
fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2) + '\n');
console.log(JSON.stringify({ ok: true, manifest_canon: { cand_early_alt: canon.cand_early_alt, cand_cure: canon.cand_cure } }, null, 2));
