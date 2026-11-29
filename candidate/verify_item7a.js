#!/usr/bin/env node
'use strict';
/**
 * candidate/verify_item7a.js
 *
 * Independent verification harness for ITEM-7A-PARALLEL candidate artifacts:
 *   - Diff & structural integrity (Main 431, Child 155, Shared Library untouched, 0 added reasoning/effort)
 *   - 7a-1 positional alignment & HTTP error handling across Child R2 & Main Alt Judge Enforcer chains
 *   - 7a-2 Question Round execution parity across all regimes (openrouter+openrouter, anthropic+anthropic,
 *     mixed sequential fallback, defender-only, challenger-only, both skip, error+length replies,
 *     length-mismatch fallback, challenger internal route error isolation)
 *   - ASK 632 real Panel Tokens & Salvage Tokens billing parity
 *   - ASK 445 revert bundle round-trip parity to live Rev 6 / Child
 *   - tools/unpack_lib.js V1..V5 + tools/verify_manual_pointers.py + file hygiene (crlf/em_dash)
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execFileSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
const C = require(path.join(ROOT, 'tools', 'libcore'));
const { unpack } = require(path.join(ROOT, 'tools', 'unpack_lib'));

const BASE_MAIN = path.join(ROOT, 'live_snapshots', 'wf_main_rev6_readback.json');
const BASE_CHILD = path.join(ROOT, 'live_snapshots', 'wf_child_pkgB_readback.json');
const CAND_MAIN = path.join(ROOT, 'candidate', 'wf_main_item7a_candidate.json');
const CAND_CHILD = path.join(ROOT, 'candidate', 'wf_child_item7a_candidate.json');
const REVERT_PATH = path.join(ROOT, 'candidate', 'revert_item7a.json');

const HTTP_BATCH_MAIN = new Set([
  'Alt Judge Enforcer Call openrouter',
  'Judge Enforcer Retry Call openrouter',
  'Alt Judge Enforcer Retry Call openrouter',
  'Enforcer Retry Call openrouter',
  'Enforcer Resend Call openrouter',
  'Judge Enforcer Resend Call openrouter',
  'Alt Judge Enforcer Resend Call openrouter',
]);

const HTTP_BATCH_CHILD = new Set([
  'R2 Alt Judge Enforcer Call openrouter',
  'R2 Alt Judge Enforcer Retry Call openrouter',
  'R2 Alt Judge Enforcer Resend Call openrouter',
]);

const QR_CODE_TARGETS = new Set([
  'QR Answer D Build',
  'QR Answer D Done',
  'QR Answer C Build',
  'QR Answer C Done',
  'QR Follow D Build',
  'QR Follow D Done',
  'QR Follow C Build',
  'QR Follow C Done',
]);

let passed = 0;
let failed = 0;
function check(id, desc, cond, detail) {
  const ok = !!cond;
  if (ok) passed++; else failed++;
  console.log((ok ? 'PASS ' : 'FAIL ') + '[' + id + '] ' + desc + (detail ? ' :: ' + detail : ''));
}

function runCodeNode(jsCode, { $nodes = {}, input = [], shCode = '' } = {}) {
  const mkNode = (name) => {
    if (name === 'Shared Library' && !$nodes[name]) {
      return { isExecuted: false, params: { jsCode: shCode }, all: () => [], first: () => ({ json: {} }) };
    }
    const rec = $nodes[name];
    if (!rec) {
      return {
        isExecuted: false,
        params: name === 'Shared Library' ? { jsCode: shCode } : undefined,
        all: () => { throw new Error('Node ' + name + ' not executed'); },
        first: () => { throw new Error('Node ' + name + ' not executed'); },
      };
    }
    const items = (rec.items || []).map(j => ({ json: j }));
    return {
      isExecuted: !!rec.isExecuted,
      params: rec.params || (name === 'Shared Library' ? { jsCode: shCode } : undefined),
      all: () => rec.isExecuted ? items : (() => { throw new Error('Node ' + name + ' not executed'); })(),
      first: () => rec.isExecuted && items.length ? items[0] : (() => { throw new Error('Node ' + name + ' empty'); })(),
    };
  };
  const $ = (name) => mkNode(name);
  const $input = {
    all: () => input.map(j => ({ json: j })),
    first: () => (input.length ? { json: input[0] } : undefined),
  };
  const fn = new Function('$', '$input', 'return (async () => {\n' + jsCode + '\n})();');
  return fn($, $input);
}

function switchOutputFor(wf, switchName, json) {
  const n = wf.nodes.find(x => x.name === switchName);
  const expr = String(n && n.parameters && n.parameters.output || '');
  const inner = expr.replace(/^=\{\{/, '').replace(/\}\}$/, '').trim();
  return new Function('$json', 'return (' + inner + ');')(json);
}

async function runQRFlow(wf, { Q, Q2 = null, F = {}, S = { run_token: 'RT7A', qr_follow: true }, mockHttp }) {
  const codeOf = nm => wf.nodes.find(n => n.name === nm).parameters.jsCode;
  const httpCalls = {};
  const $nodes = {
    'Init Seats': { isExecuted: true, items: [S] },
    'Final Output': { isExecuted: true, items: [F] },
    'Panel Build': {
      isExecuted: true,
      items: [{
        judges: [
          { seat: 'hydrogen', api_model: 'google/gemini-3.1-pro', fam: 'openrouter', body: { model: 'google/gemini-3.1-pro', messages: [{ role: 'user', content: 'DEBATE TRANSCRIPT\n\n=== [CR1]' }] } },
          { seat: 'spark', api_model: 'openai/gpt-5', fam: 'openrouter', body: { model: 'openai/gpt-5', messages: [{ role: 'user', content: 'DEBATE TRANSCRIPT\n\n=== [CR1]' }] } },
          { seat: 'forge', api_model: 'x-ai/grok-4', fam: 'openrouter', body: { model: 'x-ai/grok-4', messages: [{ role: 'user', content: 'DEBATE TRANSCRIPT\n\n=== [CR1]' }] } },
        ],
      }],
    },
    'Resolve Seats': { isExecuted: true, items: [{ defender: { fam: 'openrouter', model: 'm-def' }, challenger: { fam: 'openrouter', model: 'm-chal' } }] },
    'QR Check': { isExecuted: true, items: [{ qr_ok: true }] },
    'QR Final': { isExecuted: true, items: Q },
  };

  async function runLeg(buildName, switchName, outNodes, doneName, prevInput) {
    const bOut = (await runCodeNode(codeOf(buildName), { $nodes, input: prevInput })).map(x => x.json);
    $nodes[buildName] = { isExecuted: true, items: bOut };
    const idx0 = switchOutputFor(wf, switchName, bOut[0] || {});
    if (!bOut.every(x => switchOutputFor(wf, switchName, x) === idx0)) {
      throw new Error(buildName + ' emitted heterogeneous routes for single Switch execution');
    }
    let doneIn;
    if (idx0 === 0 || idx0 === 1) {
      const target = outNodes[idx0];
      const resp = mockHttp(target, bOut);
      $nodes[target] = { isExecuted: true, items: resp };
      httpCalls[target] = (httpCalls[target] || []).concat([resp.length]);
      doneIn = resp;
    } else {
      doneIn = bOut;
    }
    const dOut = (await runCodeNode(codeOf(doneName), { $nodes, input: doneIn })).map(x => x.json);
    $nodes[doneName] = { isExecuted: true, items: dOut };
    return { bOut, dOut };
  }

  const d1 = await runLeg('QR Answer D Build', 'QR Answer D Route', ['QR Answer D anthropic', 'QR Answer'], 'QR Answer D Done', Q);
  const c1 = await runLeg('QR Answer C Build', 'QR Answer C Route', ['QR Answer C anthropic', 'QR Answer C openrouter'], 'QR Answer C Done', d1.dOut);

  let followBuild = null, d2 = null, c2 = null;
  if (Q2 !== null) {
    followBuild = (await runCodeNode(codeOf('QR Follow Build'), { $nodes, input: c1.dOut })).map(x => x.json);
    $nodes['QR Follow Build'] = { isExecuted: true, items: followBuild };
    $nodes['QR Follow Final'] = { isExecuted: true, items: Q2 };
    d2 = await runLeg('QR Follow D Build', 'QR Follow D Route', ['QR Follow D anthropic', 'QR Follow D openrouter'], 'QR Follow D Done', Q2);
    c2 = await runLeg('QR Follow C Build', 'QR Follow C Route', ['QR Follow C anthropic', 'QR Follow C openrouter'], 'QR Follow C Done', d2.dOut);
  }

  const merge = (await runCodeNode(codeOf('QR Merge'), { $nodes, input: c2 ? c2.dOut : c1.dOut })).map(x => x.json);
  $nodes['QR Merge'] = { isExecuted: true, items: merge };
  const record = (await runCodeNode(codeOf('QR Record Build'), { $nodes, input: merge })).map(x => x.json);
  return {
    d1Build: d1.bOut, d1Done: d1.dOut[0],
    c1Build: c1.bOut, c1Done: c1.dOut[0],
    followBuild,
    d2Build: d2 && d2.bOut, d2Done: d2 && d2.dOut[0],
    c2Build: c2 && c2.bOut, c2Done: c2 && c2.dOut[0],
    merge: merge[0], record: record[0], httpCalls, $nodes,
  };
}

function stableCallsSignature(calls) {
  return calls.map(c => JSON.stringify({
    m: c.m, f: c.f, i: c.i, o: c.o, cr: c.cr, w5: c.w5 || 0, w1: c.w1 || 0, b: c.b || 0, ov: c.ov || 0,
  })).sort();
}

async function main() {
  const baseMainRaw = fs.readFileSync(BASE_MAIN, 'utf8');
  const baseChildRaw = fs.readFileSync(BASE_CHILD, 'utf8');
  const candMainRaw = fs.readFileSync(CAND_MAIN, 'utf8');
  const candChildRaw = fs.readFileSync(CAND_CHILD, 'utf8');
  const revertRaw = fs.readFileSync(REVERT_PATH, 'utf8');

  const baseMainWf = C.loadWorkflow(baseMainRaw).wf;
  const candMainWf = C.loadWorkflow(candMainRaw).wf;
  const baseChildWf = C.loadWorkflow(baseChildRaw).wf;
  const candChildWf = C.loadWorkflow(candChildRaw).wf;
  const revertObj = JSON.parse(revertRaw);

  console.log('=== (A) Diff & Packaging Integrity ===');
  check('A1', 'Main node count unchanged (431) and Child node count unchanged (155)',
    candMainWf.nodes.length === 431 && candChildWf.nodes.length === 155,
    'main=' + candMainWf.nodes.length + ' child=' + candChildWf.nodes.length);

  check('A2', 'Main & Child connections 100% identical to Rev 6 / Child baselines',
    JSON.stringify(baseMainWf.connections) === JSON.stringify(candMainWf.connections) &&
    JSON.stringify(baseChildWf.connections) === JSON.stringify(candChildWf.connections));

  const baseSh = baseMainWf.nodes.find(n => n.name === 'Shared Library').parameters.jsCode;
  const candSh = candMainWf.nodes.find(n => n.name === 'Shared Library').parameters.jsCode;
  const candLib = C.splitLib(candSh);
  check('A3', 'Main Shared Library byte-identical with expected sha16 hashes',
    baseSh === candSh && C.libSha16(candLib.lines) === '1962e6068cf1a507' && C.mapSha16(candLib.map, 'engine') === 'd7189ab53c76b069',
    'lib=' + C.libSha16(candLib.lines) + ' map=' + C.mapSha16(candLib.map, 'engine'));

  // Exhaustive node-by-node diff Main & Child
  const mainDiffs = [];
  const childDiffs = [];
  let addedReasoningOrEffort = 0;
  function inspectDiffs(bWf, cWf, httpTargets, qrTargets, listOut) {
    for (let i = 0; i < bWf.nodes.length; i++) {
      const bn = bWf.nodes[i], cn = cWf.nodes[i];
      if (!cn || bn.id !== cn.id || bn.name !== cn.name) throw new Error('Node slot mismatch at ' + i);
      if (JSON.stringify(bn) === JSON.stringify(cn)) continue;
      listOut.push(bn.name);
      if (httpTargets.has(bn.name)) {
        const bClone = JSON.parse(JSON.stringify(bn));
        const cClone = JSON.parse(JSON.stringify(cn));
        if (!bClone.parameters.options.batching || cClone.parameters.options.batching !== undefined) {
          throw new Error('HTTP target batching state invalid on ' + bn.name);
        }
        delete bClone.parameters.options.batching;
        if (JSON.stringify(bClone) !== JSON.stringify(cClone)) {
          throw new Error('Unexpected non-batching diff on HTTP node ' + bn.name);
        }
      } else if (qrTargets.has(bn.name)) {
        const bClone = JSON.parse(JSON.stringify(bn));
        const cClone = JSON.parse(JSON.stringify(cn));
        const ce = C.compileCheck(cClone.parameters.jsCode, bn.name);
        if (ce) throw new Error('Compile error on ' + bn.name + ': ' + ce);
        if (/reasoning|effort/.test(cClone.parameters.jsCode) && !/reasoning|effort/.test(bClone.parameters.jsCode)) {
          addedReasoningOrEffort++;
        }
        bClone.parameters.jsCode = cClone.parameters.jsCode;
        if (JSON.stringify(bClone) !== JSON.stringify(cClone)) {
          throw new Error('Unexpected non-jsCode diff on QR node ' + bn.name);
        }
      } else {
        throw new Error('Out-of-scope node modified: ' + bn.name);
      }
    }
  }
  inspectDiffs(baseMainWf, candMainWf, HTTP_BATCH_MAIN, QR_CODE_TARGETS, mainDiffs);
  inspectDiffs(baseChildWf, candChildWf, HTTP_BATCH_CHILD, new Set(), childDiffs);

  const mainRemainingBatching = candMainWf.nodes.filter(n => n.parameters && n.parameters.options && n.parameters.options.batching).length;
  const childRemainingBatching = candChildWf.nodes.filter(n => n.parameters && n.parameters.options && n.parameters.options.batching).length;
  check('A4', 'Exact 15 Main targets (7 HTTP + 8 QR) & 3 Child HTTP targets modified; 0 remaining batching; 0 other diffs',
    mainDiffs.length === 15 && childDiffs.length === 3 && mainRemainingBatching === 0 && childRemainingBatching === 0 && addedReasoningOrEffort === 0,
    'mainDiffs=' + mainDiffs.length + ' childDiffs=' + childDiffs.length + ' remBatch=' + (mainRemainingBatching + childRemainingBatching));

  console.log('\n=== (B) 7a-1 Positional Alignment & HTTP Error Item Tests ===');
  const mkEnfBody = (itemTag, idList) => ({
    model: 'x-ai/enf',
    messages: [
      { role: 'system', content: 'Enforcer system prompt' },
      { role: 'user', content: 'Header text\n\nITEM ' + itemTag + ' (seat):\nBody\nREPLY LINES DUE FOR THIS ITEM: ' + idList.join(', ') },
    ],
  });
  const enforcerItems = [
    { id: 'D1', body: mkEnfBody('B1', ['B1.1']), ids: [{ id: 'B1.1', seat: 'hydrogen', rule: 'E-COL', item: 'D1 vs C1', flagged_line: 'D1 vs C1', grade: 'STANDS' }] },
    { id: 'K1', body: mkEnfBody('K1', ['K1.1']), ids: [{ id: 'K1.1', seat: 'spark', rule: 'E-ANS', item: 'ANSWER CHECK Gen 1:1 [CR1]', flagged_line: 'ANSWER CHECK Gen 1:1 [CR1] -- MEETS', grade: 'MEETS' }] },
    { id: 'ERR2', body: mkEnfBody('B2', ['B2.1']), ids: [{ id: 'B2.1', seat: 'forge', rule: 'E-COL', item: 'D2 vs C2', flagged_line: 'D2 vs C2', grade: 'STANDS' }] },
    { id: 'LEN3', body: mkEnfBody('B3', ['B3.1']), ids: [{ id: 'B3.1', seat: 'hydrogen', rule: 'E-COL', item: 'D3 vs C3', flagged_line: 'D3 vs C3', grade: 'STANDS' }] },
    { id: 'OK4', body: mkEnfBody('B4', ['B4.1']), ids: [{ id: 'B4.1', seat: 'spark', rule: 'E-PREM', item: 'Premise 1', flagged_line: 'CONCEDED LINKS: 0', grade: '0' }] },
    { id: 'SHORT5', body: mkEnfBody('B5', ['B5.1', 'B5.2']), ids: [{ id: 'B5.1', seat: 'hydrogen', rule: 'E-COL', item: 'D5 vs C5', flagged_line: 'D5 vs C5', grade: 'STANDS' }, { id: 'B5.2', seat: 'spark', rule: 'E-COL', item: 'D5 vs C5', flagged_line: 'D5 vs C5', grade: 'STANDS' }] },
    { id: 'OK6', body: mkEnfBody('B6', ['B6.1']), ids: [{ id: 'B6.1', seat: 'forge', rule: 'E-COL', item: 'D6 vs C6', flagged_line: 'D6 vs C6', grade: 'STANDS' }] },
  ];
  const enforcerReplies = [
    { choices: [{ message: { content: 'ENFORCER: B1.1 -- AGREE -- clear' }, finish_reason: 'stop' }] },
    { choices: [{ message: { content: 'ENFORCER: K1.1 -- DISAGREE -- RIGHT: MISSES -- omits verse' }, finish_reason: 'stop' }] },
    { error: { message: '429 Too Many Requests', code: 429 } },
    { choices: [{ message: { content: '' }, finish_reason: 'length' }] },
    { choices: [{ message: { content: 'ENFORCER: B4.1 -- AGREE -- clean' }, finish_reason: 'stop' }] },
    { choices: [{ message: { content: 'ENFORCER: B5.1 -- AGREE -- one only' }, finish_reason: 'stop' }] },
    { choices: [{ message: { content: 'ENFORCER: B6.1 -- DISAGREE -- RIGHT: BROKEN -- fails layer' }, finish_reason: 'stop' }] },
  ];

  async function runEnforcerChain(wf, prefix, seatedName) {
    const codeOf = nm => wf.nodes.find(n => n.name === nm).parameters.jsCode;
    const nodes = {
      'Init Seats': { isExecuted: true, items: [{ run_token: 'RT7A', regrade: false, dry: false }] },
      'Final Output': { isExecuted: true, items: [{ cr1: 'r1', cr2: 'r2', cr3: 'r3', cr4: 'r4', gr1: 'g1', gr2: 'g2', dr3: 'd3', dr4: 'd4' }] },
      'Cited Verses': { isExecuted: true, items: [] },
      'L2 Words': { isExecuted: true, items: [] },
      'Alternate Pass In': { isExecuted: true, items: [{ pass: { lib: candSh } }] },
      [seatedName]: { isExecuted: true, items: [{ judge_seat: 'alternate', judge_model: 'x-ai/alt', bodies: [], pass_rows: [] }] },
      [prefix + 'Build']: { isExecuted: true, items: enforcerItems },
      [prefix + 'Call openrouter']: { isExecuted: true, items: enforcerReplies },
    };
    const retryOut = (await runCodeNode(codeOf(prefix + 'Retry Build'), { $nodes: nodes, input: enforcerReplies, shCode: candSh })).map(x => x.json);
    nodes[prefix + 'Retry Build'] = { isExecuted: true, items: retryOut };
    const retryReplies = retryOut.filter(x => x.esr_retry).map(x => ({ choices: [{ message: { content: (x.ids || []).map(z => 'ENFORCER: ' + z.id + ' -- AGREE -- retried').join('\n') }, finish_reason: 'stop' }] }));
    if (retryReplies.length) nodes[prefix + 'Retry Call openrouter'] = { isExecuted: true, items: retryReplies };
    const resendOut = (await runCodeNode(codeOf(prefix + 'Resend Build'), { $nodes: nodes, input: retryReplies, shCode: candSh })).map(x => x.json);
    nodes[prefix + 'Resend Build'] = { isExecuted: true, items: resendOut };
    const resendReplies = resendOut.filter(x => x.ers_resend).map(x => ({ choices: [{ message: { content: (x.ids || []).map(z => 'ENFORCER: ' + z.id + ' -- DISAGREE -- RIGHT: MISSES -- confirmed').join('\n') }, finish_reason: 'stop' }] }));
    if (resendReplies.length) nodes[prefix + 'Resend Call openrouter'] = { isExecuted: true, items: resendReplies };
    const recOut = (await runCodeNode(codeOf(prefix + 'Record'), { $nodes: nodes, input: enforcerReplies, shCode: candSh })).map(x => x.json);
    return { retryOut, resendOut, recOut };
  }

  const stripVolatileAt = obj => JSON.parse(JSON.stringify(obj).replace(/"at":"[^"]+"/g, '"at":"<TS>"'));
  const childBaseRes = await runEnforcerChain(baseChildWf, 'R2 Alt Judge Enforcer ', 'R2 Alt Seated');
  const childCandRes = await runEnforcerChain(candChildWf, 'R2 Alt Judge Enforcer ', 'R2 Alt Seated');
  check('B1', 'Child 7-item R2 Alt Judge Enforcer Retry/Resend/Record positional & error parity (cand == base)',
    JSON.stringify(stripVolatileAt(childBaseRes)) === JSON.stringify(stripVolatileAt(childCandRes)),
    'retryItems=' + childCandRes.retryOut.length + ' rows=' + (childCandRes.recOut[0].enf428_rows || []).length);

  const mainBaseRes = await runEnforcerChain(baseMainWf, 'Alt Judge Enforcer ', 'Alt Seated');
  const mainCandRes = await runEnforcerChain(candMainWf, 'Alt Judge Enforcer ', 'Alt Seated');
  check('B2', 'Main 7-item Alt Judge Enforcer Retry/Resend/Record positional & error parity (cand == base)',
    JSON.stringify(stripVolatileAt(mainBaseRes)) === JSON.stringify(stripVolatileAt(mainCandRes)),
    'retryItems=' + mainCandRes.retryOut.length + ' rows=' + (mainCandRes.recOut[0].enf428_rows || []).length);

  console.log('\n=== (C) 7a-2 Question Round Regimes + ASK 632 Billing Parity ===');
  const F = {
    cr1: 'Defender cites John 1:1 in the beginning was the Word and it implies eternal existence.',
    cr2: 'Defender expands John 1:1 in round 2 with clear textual steps.',
    gr1: 'Challenger cites Genesis 1:1 in the beginning God created the heaven and the earth.',
    gr2: 'Challenger expands Genesis 1:1 in round 2 with clear lexical support.',
  };
  const mkQ = (rD, rC, nPerSide = 3, opts = {}) => {
    const out = [];
    for (let j = 1; j <= nPerSide; j++) {
      const mD = opts.defModel || (rD === 'anthropic' ? 'claude-opus-4-6' : 'google/gemini-3.1-pro');
      const mC = opts.chalModel || (rC === 'anthropic' ? 'claude-sonnet-4-6' : 'x-ai/grok-4');
      if (!opts.skipD) {
        out.push({
          judge: 'J' + j, side: 'defender', round: 'CR1', form: 'MEANING',
          quote: 'in the beginning was the Word', question: 'What does Word mean?',
          route: rD, route_why: rD === 'skip' ? 'def skip' : null, model: mD,
          body: rD === 'skip' ? null : { model: mD, max_tokens: 16000, messages: [{ role: 'user', content: 'QD' + j + ':' + nPerSide }] },
        });
      }
      if (!opts.skipC) {
        out.push({
          judge: 'J' + j, side: 'challenger', round: 'DR1', form: 'MEANING',
          quote: 'in the beginning God created', question: 'What does created mean?',
          route: rC, route_why: rC === 'skip' ? 'chal skip' : null, model: mC,
          body: rC === 'skip' ? null : { model: mC, max_tokens: 16000, messages: [{ role: 'user', content: 'QC' + j + ':' + nPerSide }] },
        });
      }
    }
    return out;
  };

  const makeMockHttp = (overrides = {}) => (node, items) => {
    if (overrides[node]) return overrides[node](items);
    return items.map((it) => {
      const prompt = String(it.body && it.body.messages && it.body.messages[0] && it.body.messages[0].content || '');
      let seed = 0;
      for (let c = 0; c < prompt.length; c++) seed = (seed * 31 + prompt.charCodeAt(c)) % 97;
      const isAn = node.includes('anthropic');
      const costBase = it.side === 'defender' ? 0.0021 : 0.0037;
      const inTok = (it.side === 'defender' ? 400 : 700) + seed;
      const outTok = (it.side === 'defender' ? 80 : 120) + (seed % 19);
      if (isAn) {
        return {
          id: 'msg_' + prompt,
          model: it.body.model,
          content: [{ type: 'text', text: 'Explanation for ' + prompt }],
          stop_reason: 'end_turn',
          usage: { input_tokens: inTok, cache_read_input_tokens: 50, cache_creation_input_tokens: 20, cache_creation: { ephemeral_1h_input_tokens: 0 }, output_tokens: outTok },
        };
      }
      return {
        id: 'or_' + prompt,
        model: it.body.model,
        choices: [{ message: { content: 'Explanation for ' + prompt }, finish_reason: 'stop' }],
        usage: {
          prompt_tokens: inTok + 30,
          completion_tokens: outTok,
          prompt_tokens_details: { cached_tokens: 30, cache_write_tokens: 10 },
          cost: Number((costBase + seed * 0.0001).toFixed(6)),
        },
      };
    });
  };

  const assertParity = (label, resBase, resCand, expCandWaves) => {
    const eq =
      JSON.stringify(resBase.d1Done) === JSON.stringify(resCand.d1Done) &&
      JSON.stringify(resBase.c1Done) === JSON.stringify(resCand.c1Done) &&
      JSON.stringify(resBase.followBuild) === JSON.stringify(resCand.followBuild) &&
      JSON.stringify(resBase.d2Done) === JSON.stringify(resCand.d2Done) &&
      JSON.stringify(resBase.c2Done) === JSON.stringify(resCand.c2Done) &&
      JSON.stringify(resBase.merge) === JSON.stringify(resCand.merge) &&
      JSON.stringify(resBase.record) === JSON.stringify(resCand.record) &&
      JSON.stringify(resCand.httpCalls) === JSON.stringify(expCandWaves);
    check(label, 'Candidate vs Base parity & exact HTTP waves (' + label + ')', eq,
      'candCalls=' + JSON.stringify(resCand.httpCalls));
  };

  const mockStd = makeMockHttp();
  // C1: openrouter + openrouter (1 wave Answer [6], 1 wave Follow [4])
  const baseOR = await runQRFlow(baseMainWf, { Q: mkQ('openrouter', 'openrouter', 3), Q2: mkQ('openrouter', 'openrouter', 2), F, mockHttp: mockStd });
  const candOR = await runQRFlow(candMainWf, { Q: mkQ('openrouter', 'openrouter', 3), Q2: mkQ('openrouter', 'openrouter', 2), F, mockHttp: mockStd });
  assertParity('C1-OR+OR', baseOR, candOR, { 'QR Answer': [6], 'QR Follow D openrouter': [4] });

  // C2: anthropic + anthropic (distinct models, 1 wave Answer [6], 1 wave Follow [4])
  const baseAN = await runQRFlow(baseMainWf, { Q: mkQ('anthropic', 'anthropic', 3), Q2: mkQ('anthropic', 'anthropic', 2), F, mockHttp: mockStd });
  const candAN = await runQRFlow(candMainWf, { Q: mkQ('anthropic', 'anthropic', 3), Q2: mkQ('anthropic', 'anthropic', 2), F, mockHttp: mockStd });
  assertParity('C2-AN+AN', baseAN, candAN, { 'QR Answer D anthropic': [6], 'QR Follow D anthropic': [4] });

  // C3: mixed anthropic + openrouter (sequential fallback, 0 batching)
  const baseMix1 = await runQRFlow(baseMainWf, { Q: mkQ('anthropic', 'openrouter', 3), Q2: mkQ('anthropic', 'openrouter', 2), F, mockHttp: mockStd });
  const candMix1 = await runQRFlow(candMainWf, { Q: mkQ('anthropic', 'openrouter', 3), Q2: mkQ('anthropic', 'openrouter', 2), F, mockHttp: mockStd });
  check('C3a-MixNoBatch', 'Mixed anthropic+openrouter sets batch!==true', !candMix1.d1Build[0].batch && !candMix1.d2Build[0].batch);
  assertParity('C3-MixAN+OR', baseMix1, candMix1, { 'QR Answer D anthropic': [3], 'QR Answer C openrouter': [3], 'QR Follow D anthropic': [2], 'QR Follow C openrouter': [2] });

  // C4: mixed openrouter + anthropic (sequential fallback)
  const baseMix2 = await runQRFlow(baseMainWf, { Q: mkQ('openrouter', 'anthropic', 3), Q2: mkQ('openrouter', 'anthropic', 2), F, mockHttp: mockStd });
  const candMix2 = await runQRFlow(candMainWf, { Q: mkQ('openrouter', 'anthropic', 3), Q2: mkQ('openrouter', 'anthropic', 2), F, mockHttp: mockStd });
  assertParity('C4-MixOR+AN', baseMix2, candMix2, { 'QR Answer': [3], 'QR Answer C anthropic': [3], 'QR Follow D openrouter': [2], 'QR Follow C anthropic': [2] });

  // C5: defender-only active
  const baseDefOnly = await runQRFlow(baseMainWf, { Q: mkQ('openrouter', 'openrouter', 3, { skipC: true }), Q2: mkQ('openrouter', 'openrouter', 2, { skipC: true }), F, mockHttp: mockStd });
  const candDefOnly = await runQRFlow(candMainWf, { Q: mkQ('openrouter', 'openrouter', 3, { skipC: true }), Q2: mkQ('openrouter', 'openrouter', 2, { skipC: true }), F, mockHttp: mockStd });
  assertParity('C5-DefOnly', baseDefOnly, candDefOnly, { 'QR Answer': [3], 'QR Follow D openrouter': [2] });

  // C6: challenger-only active
  const baseChalOnly = await runQRFlow(baseMainWf, { Q: mkQ('openrouter', 'openrouter', 3, { skipD: true }), Q2: mkQ('openrouter', 'openrouter', 2, { skipD: true }), F, mockHttp: mockStd });
  const candChalOnly = await runQRFlow(candMainWf, { Q: mkQ('openrouter', 'openrouter', 3, { skipD: true }), Q2: mkQ('openrouter', 'openrouter', 2, { skipD: true }), F, mockHttp: mockStd });
  assertParity('C6-ChalOnly', baseChalOnly, candChalOnly, { 'QR Answer C openrouter': [3], 'QR Follow C openrouter': [2] });

  // C7: global qr_skip / both skip
  const baseSkip = await runQRFlow(baseMainWf, { Q: [{ qr_skip: 'QR Final: none' }], Q2: [{ qr_skip: 'QR Follow Final: none' }], F, mockHttp: mockStd });
  const candSkip = await runQRFlow(candMainWf, { Q: [{ qr_skip: 'QR Final: none' }], Q2: [{ qr_skip: 'QR Follow Final: none' }], F, mockHttp: mockStd });
  assertParity('C7-BothSkip', baseSkip, candSkip, {});

  // C8: mixed error + finish_reason length inside same-route batch
  const errMock = makeMockHttp({
    'QR Answer': (items) => makeMockHttp()( 'QR Answer', items ).map((r, i, arr) => {
      const it = items[i];
      if (it && it.side === 'defender' && i === 1) return { error: { message: '429 rate limit' } };
      if (it && it.side === 'challenger' && i === arr.length - 1) return { id: r.id, model: r.model, choices: [{ message: { content: '' }, finish_reason: 'length' }], usage: r.usage };
      return r;
    }),
    'QR Answer C openrouter': (items) => makeMockHttp()('QR Answer C openrouter', items).map((r, i) => {
      if (i === items.length - 1) return { id: r.id, model: r.model, choices: [{ message: { content: '' }, finish_reason: 'length' }], usage: r.usage };
      return r;
    }),
  });
  // For Base, defender's item i===1 is index 1; we also match prompt-based deterministic errors!
  const deterministicErrMock = (node, items) => makeMockHttp()(node, items).map((r, i) => {
    const txt = String(items[i].body && items[i].body.messages[0].content || '');
    if (txt === 'QD2:3') return { error: { message: '429 rate limit' } };
    if (txt === 'QC3:3') return { id: r.id, model: r.model, choices: [{ message: { content: '' }, finish_reason: 'length' }], usage: r.usage };
    return r;
  });
  const baseErr = await runQRFlow(baseMainWf, { Q: mkQ('openrouter', 'openrouter', 3), Q2: mkQ('openrouter', 'openrouter', 2), F, mockHttp: deterministicErrMock });
  const candErr = await runQRFlow(candMainWf, { Q: mkQ('openrouter', 'openrouter', 3), Q2: mkQ('openrouter', 'openrouter', 2), F, mockHttp: deterministicErrMock });
  assertParity('C8-Error+Length', baseErr, candErr, { 'QR Answer': [6], 'QR Follow D openrouter': [4] });

  // C9: length mismatch fallback on batched wave (QR Answer returns 4 items for 6 -> C falls back cleanly!)
  const mismatchMock = (node, items) => {
    const full = mockStd(node, items);
    return node === 'QR Answer' ? full.slice(0, 4) : full;
  };
  const candMismatch = await runQRFlow(candMainWf, { Q: mkQ('openrouter', 'openrouter', 3), Q2: null, F, mockHttp: mismatchMock });
  check('C9-MismatchFallback', 'Batched length mismatch skips Defender safely and falls back to run Challenger independently',
    candMismatch.d1Done.skip === '4 replies for 6 defender questions' &&
    candMismatch.c1Done.answers.length === 3 &&
    candMismatch.httpCalls['QR Answer C openrouter'][0] === 3 &&
    candMismatch.merge.qr_ok === true,
    'dSkip=' + candMismatch.d1Done.skip + ' cAns=' + candMismatch.c1Done.answers.length);

  // C10: Challenger internal mixed-route corruption does NOT break Defender!
  const badC = mkQ('openrouter', 'openrouter', 3);
  badC[badC.length - 1].route = 'anthropic';
  const baseBadC = await runQRFlow(baseMainWf, { Q: JSON.parse(JSON.stringify(badC)), Q2: null, F, mockHttp: mockStd });
  const candBadC = await runQRFlow(candMainWf, { Q: JSON.parse(JSON.stringify(badC)), Q2: null, F, mockHttp: mockStd });
  assertParity('C10-ChalErrIsolation', baseBadC, candBadC, { 'QR Answer': [3] });

  // C11: Real Panel Tokens & Salvage Tokens (ASK 632) billing parity on OR+OR and AN+AN
  const ptStub = candMainWf.nodes.find(n => n.name === 'Panel Tokens').parameters.jsCode;
  const stStub = candMainWf.nodes.find(n => n.name === 'Salvage Tokens').parameters.jsCode;
  for (const [tag, bRun, cRun] of [['OR+OR', baseOR, candOR], ['AN+AN', baseAN, candAN]]) {
    const augment = (run) => ({
      ...run.$nodes,
      'Build Save Body': { isExecuted: true, items: [{ saveBody: { input_tokens: 10, output_tokens: 5, cache_write_tokens: 1, cache_read_tokens: 2 } }] },
    });
    const ptB = (await runCodeNode(ptStub, { $nodes: augment(bRun), shCode: baseSh }))[0].json;
    const ptC = (await runCodeNode(ptStub, { $nodes: augment(cRun), shCode: candSh }))[0].json;
    const stB = (await runCodeNode(stStub, { $nodes: augment(bRun), shCode: baseSh }))[0].json;
    const stC = (await runCodeNode(stStub, { $nodes: augment(cRun), shCode: candSh }))[0].json;
    const sumCost = arr => Number(arr.reduce((s, x) => s + (x.b || 0), 0).toFixed(10));
    const sigB = stableCallsSignature(ptB.calls);
    const sigC = stableCallsSignature(ptC.calls);
    check('C11-Tokens-' + tag, 'Panel Tokens & Salvage Tokens (ASK 632) exact item count, models, tokens & cost parity',
      ptB.calls.length === 10 && ptC.calls.length === 10 &&
      JSON.stringify(sigB) === JSON.stringify(sigC) &&
      sumCost(ptB.calls) === sumCost(ptC.calls) &&
      JSON.stringify(ptC) === JSON.stringify(stC) &&
      JSON.stringify({ ...ptB, calls: undefined }) === JSON.stringify({ ...ptC, calls: undefined }),
      'calls=' + ptC.calls.length + ' totalCost=' + sumCost(ptC.calls));
  }

  console.log('\n=== (D) ASK 445 Revert, Unpack V1..V5, Manual Pointers & Hygiene ===');
  // D1: Apply revert bundle in memory to both Candidate JSONs and verify 100% JSON parity to live Rev 6 / Child
  const revMainObj = C.loadWorkflow(candMainRaw);
  const revChildObj = C.loadWorkflow(candChildRaw);
  for (const [label, rSec, wf] of [['main', revertObj.main, revMainObj.wf], ['child', revertObj.child, revChildObj.wf]]) {
    for (const h of (rSec.http_batching_nodes || [])) {
      const n = wf.nodes.find(x => x.name === h.node);
      if (C.sha256hex(JSON.stringify(n.parameters.options)) !== h.cand_options_sha256) {
        throw new Error(label + ' cand_options_sha256 mismatch on ' + h.node);
      }
      n.parameters.options = JSON.parse(JSON.stringify(h.base_options));
      if (C.sha256hex(JSON.stringify(n.parameters.options)) !== h.base_options_sha256) {
        throw new Error(label + ' base_options_sha256 mismatch on ' + h.node);
      }
    }
    for (const nd of (rSec.nodes || [])) {
      const n = wf.nodes.find(x => x.name === nd.node);
      if (C.sha256hex(n.parameters.jsCode) !== nd.cand_sha256) {
        throw new Error(label + ' cand_sha256 mismatch on ' + nd.node);
      }
      n.parameters.jsCode = nd.base_jsCode;
      if (C.sha256hex(n.parameters.jsCode) !== nd.base_sha256) {
        throw new Error(label + ' base_sha256 mismatch on ' + nd.node);
      }
    }
  }
  const restMain = JSON.stringify(revMainObj.wrapper ? { ...revMainObj.wrapper, workflow: revMainObj.wf } : revMainObj.wf);
  const restChild = JSON.stringify(revChildObj.wrapper ? { ...revChildObj.wrapper, workflow: revChildObj.wf } : revChildObj.wf);
  const canonMain = JSON.stringify(JSON.parse(baseMainRaw));
  const canonChild = JSON.stringify(JSON.parse(baseChildRaw));
  check('D1-Revert', 'ASK 445 revert restores 100% canonical JSON parity on Main & Child',
    restMain === canonMain && restChild === canonChild,
    'mainMatch=' + (restMain === canonMain) + ' childMatch=' + (restChild === canonChild));

  // D2: Unpack V1..V5 & Manual Pointers
  const vm = unpack(CAND_MAIN, path.join(ROOT, 'scratch_tmp', 'verify_main_item7a'));
  const vc = unpack(CAND_CHILD, path.join(ROOT, 'scratch_tmp', 'verify_child_item7a'), { libFrom: CAND_MAIN });
  check('D2-Unpack', 'Main & Child unpack_lib V1..V5 all true & 0 failures',
    vm.report.ok && vc.report.ok && vm.report.lib_sha16 === '1962e6068cf1a507' && vc.report.lib_from_sha16 === '1962e6068cf1a507',
    'mainOk=' + vm.report.ok + ' childOk=' + vc.report.ok);

  const ptrRaw = execFileSync('python', [
    path.join(ROOT, 'tools', 'verify_manual_pointers.py'),
    '--opdoc', path.join(ROOT, 'inputs', 'operational_doc_v148.md'),
    '--manual-dir', path.join(ROOT, 'inputs', 'manual_all_v341'),
    '--main-wf', CAND_MAIN,
  ], { encoding: 'utf8' });
  const ptrJson = JSON.parse(ptrRaw);
  check('D3-Pointers', 'verify_manual_pointers.py passes with 0 findings and library_integrity.ok=true',
    ptrJson.ok === true && ptrJson.pointer_findings_count === 0 && ptrJson.library_integrity.ok === true,
    'findings=' + ptrJson.pointer_findings_count);

  // D4: Hygiene & SHA-256 / MD5 ledger (all 5 deliverables strictly crlf=0 & em_dash=0)
  const files = [
    'candidate/build_item7a.js',
    'candidate/verify_item7a.js',
    'candidate/wf_main_item7a_candidate.json',
    'candidate/wf_child_item7a_candidate.json',
    'candidate/revert_item7a.json',
  ];
  let badHyg = 0;
  const ledger = files.map(rel => {
    const buf = fs.readFileSync(path.join(ROOT, rel));
    const txt = buf.toString('utf8');
    const crlf = (txt.match(/\r/g) || []).length;
    const em = (txt.match(/\u2014/g) || []).length;
    if (crlf !== 0 || em !== 0) badHyg++;
    return {
      file: rel,
      bytes: buf.length,
      crlf,
      em_dash: em,
      sha256: crypto.createHash('sha256').update(buf).digest('hex'),
      md5: crypto.createHash('md5').update(buf).digest('hex'),
    };
  });
  check('D4-Hygiene', 'All 5 deliverables strictly crlf=0 and em_dash=0',
    badHyg === 0,
    'badFiles=' + badHyg);

  console.log('\nArtifact ledger:', JSON.stringify(ledger, null, 2));
  console.log('\nSUMMARY: passed=' + passed + ' failed=' + failed);
  if (failed > 0) process.exit(1);
}

main().catch(e => { console.error(e); process.exit(1); });
