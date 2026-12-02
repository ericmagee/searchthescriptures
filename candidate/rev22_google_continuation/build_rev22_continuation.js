#!/usr/bin/env node
'use strict';
/**
 * Build Revision 22A (REV22A-GOOGLE-CONTINUATION) strictly offline:
 *   1. Panel Judge Call (Y1VIsNB6KBrs1znP) <- candidate/rev21_44407_fixes/wf_ppj_rev21_candidate.json
 *   2. Direct LLM Call (4mskYC013vUJARaE)  <- candidate/rev21_44407_fixes/wf_direct_rev21_candidate.json
 *
 * Adds documented Google Gemini API long-decode multi-hop continuationToken loop
 * (MAX_HOPS = 4, MAX_OUT_TOKENS = 262144):
 *   Route[2] -> Gemini Hop Prep -> Call gemini / Direct Call gemini -> Gemini Hop Collect -> Gemini Continue?
 *     |-- true  -> Gemini Hop Prep (sends identical base req_body + top-level continuationToken)
 *     |-- false -> Wrap / Normalize Direct Response
 *
 * Strictly zero 04.0 reasoning/thinking parameters, zero S3 model literals in added code,
 * zero CR/em-dash, zero live n8n/Supabase/git mutations.
 */
const assert = require('assert');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const C = require('../../tools/libcore');

const ROOT = path.resolve(__dirname, '../..');
const OUT_DIR = __dirname;

const BASE_PPJ = path.join(ROOT, 'candidate/rev21_44407_fixes/wf_ppj_rev21_candidate.json');
const BASE_DIRECT = path.join(ROOT, 'candidate/rev21_44407_fixes/wf_direct_rev21_candidate.json');

const CAND_PPJ = path.join(OUT_DIR, 'wf_ppj_rev22a_candidate.json');
const CAND_DIRECT = path.join(OUT_DIR, 'wf_direct_rev22a_candidate.json');
const REVERT_PPJ = path.join(OUT_DIR, 'revert_ppj_rev22a.json');
const REVERT_DIRECT = path.join(OUT_DIR, 'revert_direct_rev22a.json');
const DIFF_MD = path.join(OUT_DIR, 's1_verbatim_diffs.md');
const MANIFEST_PATH = path.join(OUT_DIR, 'manifest_rev22_google_continuation.json');
const SQL_PATH = path.join(OUT_DIR, 'sql_neon_max_tokens_131072.sql');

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

function buildWorkflow(opts) {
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

  // Clean internal _gem_continue flag inside Wrap / Normalize Direct Response on ALL paths (success + error)
  const oldOutCode = outNode.parameters.jsCode;
  assert(oldOutCode.includes(opts.cleanupTarget), `Missing cleanup target in ${opts.outNodeName}`);
  const firstIdx = oldOutCode.indexOf(opts.cleanupTarget);
  assert.strictEqual(firstIdx, oldOutCode.lastIndexOf(opts.cleanupTarget), `Multiple cleanup targets in ${opts.outNodeName}`);
  const newOutCode = oldOutCode.replace(opts.cleanupTarget, opts.cleanupRepl);
  assert.strictEqual(C.compileCheck(newOutCode, opts.outNodeName), null);
  checkHygiene(newOutCode, opts.outNodeName);
  outNode.parameters.jsCode = newOutCode;

  // Guard against duplicate node names
  for (const name of ['Gemini Hop Prep', 'Gemini Hop Collect', 'Gemini Continue?']) {
    assert(!wf.nodes.some((n) => n.name === name), `Node ${name} already exists in ${wf.name}`);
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

  // Rewire Gemini route cleanly through bounded continuation loop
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
    package: 'rev22_google_continuation',
    note: 'Revert = restore exact Rev 21 nodes (deleting the 3 added loop nodes) and exact Rev 21 connections, then verify sha256.',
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

const ppjRes = buildWorkflow({
  basePath: BASE_PPJ,
  candPath: CAND_PPJ,
  revertPath: REVERT_PPJ,
  routeNodeName: 'Provider Route',
  geminiHttpNodeName: 'Call gemini',
  outNodeName: 'Wrap',
  cleanupTarget: 'const j = $json || {};',
  cleanupRepl: 'const j = Object.assign({}, $json || {});\ndelete j._gem_continue;',
  ids: {
    prep: '22a00001-0001-4000-8000-000000000001',
    collect: '22a00001-0002-4000-8000-000000000002',
    ifNode: '22a00001-0003-4000-8000-000000000003',
    condId: '22a00001-0004-4000-8000-000000000004'
  },
  positions: {
    prep: [660, 170],
    collect: [900, 140],
    ifNode: [900, 220]
  }
});

const directRes = buildWorkflow({
  basePath: BASE_DIRECT,
  candPath: CAND_DIRECT,
  revertPath: REVERT_DIRECT,
  routeNodeName: 'Direct Route',
  geminiHttpNodeName: 'Direct Call gemini',
  outNodeName: 'Normalize Direct Response',
  cleanupTarget: '  return { json: normalizeEnvelope((it && it.json) || {}, req && req.model) };',
  cleanupRepl: '  const rawIt = Object.assign({}, (it && it.json) || {});\n  delete rawIt._gem_continue;\n  return { json: normalizeEnvelope(rawIt, req && req.model) };',
  ids: {
    prep: '22a00002-0001-4000-8000-000000000001',
    collect: '22a00002-0002-4000-8000-000000000002',
    ifNode: '22a00002-0003-4000-8000-000000000003',
    condId: '22a00002-0004-4000-8000-000000000004'
  },
  positions: {
    prep: [660, 280],
    collect: [940, 240],
    ifNode: [940, 320]
  }
});

// Check SQL hygiene + paren balance
const sqlText = fs.readFileSync(SQL_PATH, 'utf8');
assert(!/\r/.test(sqlText) && !/\u2014/.test(sqlText), 'CR or U+2014 in SQL');
for (const m of sqlText.matchAll(/DO \$\$([\s\S]*?)END \$\$;/g)) {
  const open = (m[1].match(/\(/g) || []).length;
  const close = (m[1].match(/\)/g) || []).length;
  assert.strictEqual(open, close, `Unbalanced parens in SQL DO block: ${open} != ${close}`);
}

const canonOut = execFileSync(
  'python',
  [path.join(ROOT, 'tools/verify_canon_md5.py'), BASE_PPJ, CAND_PPJ, BASE_DIRECT, CAND_DIRECT],
  { encoding: 'utf8' }
).trim().split(/\r?\n/);

const parseCanon = (line) => {
  const m = line.match(/canon_md5=([0-9a-f]+)\s+canon_bytes=(\d+)/);
  assert(m, `Could not parse verify_canon_md5 line: ${line}`);
  return { canon_md5: m[1], canon_bytes: Number(m[2]) };
};

const canon = {
  base_ppj: parseCanon(canonOut[0]),
  cand_ppj: parseCanon(canonOut[1]),
  base_direct: parseCanon(canonOut[2]),
  cand_direct: parseCanon(canonOut[3])
};

const diffMd = [
  '# Revision 22A (`REV22A-GOOGLE-CONTINUATION`) Verbatim Diffs (`s1_verbatim_diffs`)',
  '',
  `- **Base PPJ (Rev 21):** \`candidate/rev21_44407_fixes/wf_ppj_rev21_candidate.json\` (\`id=${ppjRes.wfId}\`, \`versionId=${ppjRes.versionId}\`, \`nodes=${ppjRes.baseNodesCount}\`, \`canon_md5=${canon.base_ppj.canon_md5}\`)`,
  `- **Candidate PPJ (Rev 22A):** \`candidate/rev22_google_continuation/wf_ppj_rev22a_candidate.json\` (\`nodes=${ppjRes.candNodesCount}\`, \`canon_md5=${canon.cand_ppj.canon_md5}\`, \`canon_bytes=${canon.cand_ppj.canon_bytes}\`)`,
  `- **Base Direct LLM Call (Rev 21):** \`candidate/rev21_44407_fixes/wf_direct_rev21_candidate.json\` (\`id=${directRes.wfId}\`, \`versionId=${directRes.versionId}\`, \`nodes=${directRes.baseNodesCount}\`, \`canon_md5=${canon.base_direct.canon_md5}\`)`,
  `- **Candidate Direct LLM Call (Rev 22A):** \`candidate/rev22_google_continuation/wf_direct_rev22a_candidate.json\` (\`nodes=${directRes.candNodesCount}\`, \`canon_md5=${canon.cand_direct.canon_md5}\`, \`canon_bytes=${canon.cand_direct.canon_bytes}\`)`,
  `- **Companion SQL:** \`candidate/rev22_google_continuation/sql_neon_max_tokens_131072.sql\` (OFFLINE ONLY; NOT executed live)`,
  '',
  '## 1. Graph Topology Change (Identical Loop Subgraph in Both PPJ & Direct LLM Call)',
  '',
  '```diff',
  '- Route[2] -> Call gemini -> Wrap / Normalize Direct Response',
  '+ Route[2] -> Gemini Hop Prep -> Call gemini -> Gemini Hop Collect -> Gemini Continue? (IF v2.2)',
  '+   Gemini Continue? [true:  Boolean($json._gem_continue) && $runIndex < 4] -> Gemini Hop Prep',
  '+   Gemini Continue? [false] -> Wrap / Normalize Direct Response',
  '```',
  '',
  '- Loop constants in `Gemini Hop Collect`: `MAX_HOPS = 4`, `MAX_OUT_TOKENS = 262144` (`candidatesTokenCount + thoughtsTokenCount`).',
  '- Continuation request protocol (`generativelanguage.googleapis.com/v1beta`): resends exact initial `req_body` (`contents`, `systemInstruction`, `generationConfig`, zero `04.0` reasoning keys) with top-level `continuationToken` set to `candidates[0].continuationToken` (never appends partial text to `contents`).',
  '',
  '## 2. Added Node `Gemini Hop Prep` (`n8n-nodes-base.code` v2)',
  '',
  `- **jsCode sha256 (identical in PPJ & Direct):** \`${ppjRes.prepSha256}\``,
  '',
  '```javascript',
  GEMINI_HOP_PREP_CODE,
  '```',
  '',
  '## 3. Added Node `Gemini Hop Collect` (`n8n-nodes-base.code` v2)',
  '',
  `- **jsCode sha256 (identical in PPJ & Direct):** \`${ppjRes.collectSha256}\``,
  '',
  '```javascript',
  GEMINI_HOP_COLLECT_CODE,
  '```',
  '',
  '## 4. Cleanup Edit in `Wrap` (PPJ) and `Normalize Direct Response` (Direct)',
  '',
  '```diff',
  '--- a/Panel Judge Call :: Wrap',
  '+++ b/Panel Judge Call :: Wrap',
  '-const j = $json || {};',
  '+const j = Object.assign({}, $json || {});',
  '+delete j._gem_continue;',
  '--- a/Direct LLM Call :: Normalize Direct Response',
  '+++ b/Direct LLM Call :: Normalize Direct Response',
  '-  return { json: normalizeEnvelope((it && it.json) || {}, req && req.model) };',
  '+  const rawIt = Object.assign({}, (it && it.json) || {});',
  '+  delete rawIt._gem_continue;',
  '+  return { json: normalizeEnvelope(rawIt, req && req.model) };',
  '```',
  '',
  `- **PPJ \`Wrap\` jsCode sha256:** \`${ppjRes.oldOutSha256}\` -> \`${ppjRes.newOutSha256}\``,
  `- **Direct \`Normalize Direct Response\` jsCode sha256:** \`${directRes.oldOutSha256}\` -> \`${directRes.newOutSha256}\``,
  '',
  '## 5. Offline Companion SQL (`sql_neon_max_tokens_131072.sql`)',
  '',
  '```sql',
  sqlText.trimEnd(),
  '```'
].join('\n') + '\n';
fs.writeFileSync(DIFF_MD, diffMd);

const manifest = {
  package: 'REVISION 22A (REV22A-GOOGLE-CONTINUATION)',
  strictly_offline: true,
  base_ppj: { path: 'candidate/rev21_44407_fixes/wf_ppj_rev21_candidate.json', id: ppjRes.wfId, versionId: ppjRes.versionId, nodes: ppjRes.baseNodesCount, ...canon.base_ppj },
  base_direct: { path: 'candidate/rev21_44407_fixes/wf_direct_rev21_candidate.json', id: directRes.wfId, versionId: directRes.versionId, nodes: directRes.baseNodesCount, ...canon.base_direct },
  cand_ppj: { path: 'candidate/rev22_google_continuation/wf_ppj_rev22a_candidate.json', id: ppjRes.wfId, nodes: ppjRes.candNodesCount, ...canon.cand_ppj, wrap_old_sha256: ppjRes.oldOutSha256, wrap_new_sha256: ppjRes.newOutSha256 },
  cand_direct: { path: 'candidate/rev22_google_continuation/wf_direct_rev22a_candidate.json', id: directRes.wfId, nodes: directRes.candNodesCount, ...canon.cand_direct, norm_old_sha256: directRes.oldOutSha256, norm_new_sha256: directRes.newOutSha256 },
  loop_limits: { max_hops: 4, max_out_tokens: 262144 },
  shared_added_nodes: {
    'Gemini Hop Prep': { sha256: ppjRes.prepSha256 },
    'Gemini Hop Collect': { sha256: ppjRes.collectSha256 },
    'Gemini Continue?': { type: 'n8n-nodes-base.if', typeVersion: 2.2 }
  },
  files: {
    ppj_candidate: 'candidate/rev22_google_continuation/wf_ppj_rev22a_candidate.json',
    direct_candidate: 'candidate/rev22_google_continuation/wf_direct_rev22a_candidate.json',
    revert_ppj: 'candidate/rev22_google_continuation/revert_ppj_rev22a.json',
    revert_direct: 'candidate/rev22_google_continuation/revert_direct_rev22a.json',
    sql_neon: 'candidate/rev22_google_continuation/sql_neon_max_tokens_131072.sql',
    diffs: 'candidate/rev22_google_continuation/s1_verbatim_diffs.md',
    fixture: 'candidate/rev22_google_continuation/replay_data/rev22a_continuation_fixture.json',
    verifier: 'candidate/rev22_google_continuation/verify_rev22_continuation.js'
  }
};
fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2) + '\n');
console.log(JSON.stringify({ ok: true, manifest_canon: { cand_ppj: canon.cand_ppj, cand_direct: canon.cand_direct } }, null, 2));
