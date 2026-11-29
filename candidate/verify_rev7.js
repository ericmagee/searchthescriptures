#!/usr/bin/env node
'use strict';
/**
 * candidate/verify_rev7.js
 *
 * Independent verification & offline replay suite for REV7-43296-ITEM7A:
 *   (A) Packaging, diff & structural integrity (Main 431, Child 155, repack V1..V5, 3-way LIB sha,
 *       verify_manual_pointers.py 0 findings, ASK 445 revert parity, crlf=0 / em_dash=0 hygiene)
 *   (B) ITEM-7A-PARALLEL 7a-1 positional alignment & HTTP error parity (Main + Child)
 *   (C) ITEM-7A-PARALLEL 7a-2 all 10 QR regimes + C3a + ASK 632 Panel/Salvage Tokens parity
 *   (D) Run 43296 Fixes 7.1-7.4 full replay & positive/negative/null controls (Main + Child pass.lib)
 *   (E) Carried non-regression across Runs 43279, 43262, 43236, and 43103 (ODV1-43103-gkg7el4e)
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
const CAND_MAIN = path.join(ROOT, 'candidate', 'wf_main_rev7_candidate.json');
const CAND_CHILD = path.join(ROOT, 'candidate', 'wf_child_rev7_candidate.json');
const REVERT_PATH = path.join(ROOT, 'candidate', 'revert_rev7.json');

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

function makeEnv(nodeMap = {}, inputList = [{}], shCode = '') {
  const mkNode = (name) => {
    const rec = nodeMap[name];
    if (!rec) {
      if (name === 'Shared Library' && shCode) {
        return { isExecuted: false, params: { jsCode: shCode }, all: () => [], first: () => ({ json: {} }) };
      }
      return {
        isExecuted: false,
        params: name === 'Shared Library' && shCode ? { jsCode: shCode } : undefined,
        all: () => { throw new Error('Node ' + name + ' not executed'); },
        first: () => { throw new Error('Node ' + name + ' not executed'); },
      };
    }
    const rawItems = Array.isArray(rec) ? rec : (rec.items || []);
    const items = rawItems.map(j => ({ json: j }));
    const isEx = Array.isArray(rec) ? true : !!rec.isExecuted;
    return {
      isExecuted: isEx,
      params: (rec && rec.params) || (name === 'Shared Library' && shCode ? { jsCode: shCode } : undefined),
      all: () => isEx ? items : (() => { throw new Error('Node ' + name + ' not executed'); })(),
      first: () => isEx && items.length ? items[0] : (() => { throw new Error('Node ' + name + ' empty'); })(),
    };
  };
  const $ = name => mkNode(name);
  const $input = {
    all: () => (Array.isArray(inputList) ? inputList : [inputList]).map(j => ({ json: j })),
    first: () => {
      const a = Array.isArray(inputList) ? inputList : [inputList];
      return a.length ? { json: a[0] } : undefined;
    },
  };
  return { $, $input, $execution: { id: 'verify_rev7', customData: { set() {}, get() { return null; } } } };
}

function runCodeNodeSync(jsCode, { $nodes = {}, input = [{}], shCode = '' } = {}) {
  const { $, $input, $execution } = makeEnv($nodes, input, shCode);
  return new Function('$', '$input', '$execution', jsCode)($, $input, $execution);
}

function runCodeNodeAsync(jsCode, { $nodes = {}, input = [], shCode = '' } = {}) {
  const { $, $input, $execution } = makeEnv($nodes, input, shCode);
  return new Function('$', '$input', '$execution', 'return (async () => {\n' + jsCode + '\n})();')($, $input, $execution);
}

function extractNodeHelpers(libParts, mapKey, driverPrefix, tailPrefix, exportsExpr, nodeMap = {}, shCode = '') {
  const full = C.rebuild(libParts.lines, libParts.map[mapKey]);
  const lines = full.split('\n');
  const dIdx = lines.findIndex(l => l.startsWith(driverPrefix));
  if (dIdx < 0) throw new Error(mapKey + ': driverPrefix not found: ' + driverPrefix);
  const tIdx = tailPrefix ? lines.findIndex(l => l.startsWith(tailPrefix)) : lines.length;
  const src = lines.slice(0, dIdx).join('\n') + '\n' + (tIdx >= 0 ? lines.slice(tIdx).join('\n') : '') + '\nreturn (' + exportsExpr + ');';
  const { $, $input } = makeEnv(nodeMap, [{}], shCode);
  return new Function('$', '$input', src)($, $input);
}

function loadRebuiltHelpers(libParts, mapKey, stopMarker, exportsExpr, nodeMap = {}, includeMarker = false) {
  const full = C.rebuild(libParts.lines, libParts.map[mapKey]);
  const idx = full.indexOf(stopMarker);
  if (idx < 0) throw new Error(mapKey + ': stopMarker not found: ' + stopMarker);
  const cut = includeMarker === 'iife_end' ? full.indexOf('})();', idx) + 5 : (includeMarker ? idx + stopMarker.length : idx);
  const tailFns = full.slice(cut).split('\n').filter(l => l.startsWith('function wnOff390(')).join('\n');
  const prefix = full.slice(0, cut) + '\n' + tailFns + '\nreturn (' + exportsExpr + ');';
  const { $, $input } = makeEnv(nodeMap, [{}]);
  return new Function('$', '$input', prefix)($, $input);
}

function switchOutputFor(wf, switchName, json) {
  const n = wf.nodes.find(x => x.name === switchName);
  const inner = String(n.parameters.output || '').replace(/^=\{\{/, '').replace(/\}\}$/, '').trim();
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
    const bOut = (await runCodeNodeAsync(codeOf(buildName), { $nodes, input: prevInput })).map(x => x.json);
    $nodes[buildName] = { isExecuted: true, items: bOut };
    const idx0 = switchOutputFor(wf, switchName, bOut[0] || {});
    if (!bOut.every(x => switchOutputFor(wf, switchName, x) === idx0)) throw new Error(buildName + ' heterogeneous routes');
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
    const dOut = (await runCodeNodeAsync(codeOf(doneName), { $nodes, input: doneIn })).map(x => x.json);
    $nodes[doneName] = { isExecuted: true, items: dOut };
    return { bOut, dOut };
  }
  const d1 = await runLeg('QR Answer D Build', 'QR Answer D Route', ['QR Answer D anthropic', 'QR Answer'], 'QR Answer D Done', Q);
  const c1 = await runLeg('QR Answer C Build', 'QR Answer C Route', ['QR Answer C anthropic', 'QR Answer C openrouter'], 'QR Answer C Done', d1.dOut);
  let followBuild = null, d2 = null, c2 = null;
  if (Q2 !== null) {
    followBuild = (await runCodeNodeAsync(codeOf('QR Follow Build'), { $nodes, input: c1.dOut })).map(x => x.json);
    $nodes['QR Follow Build'] = { isExecuted: true, items: followBuild };
    $nodes['QR Follow Final'] = { isExecuted: true, items: Q2 };
    d2 = await runLeg('QR Follow D Build', 'QR Follow D Route', ['QR Follow D anthropic', 'QR Follow D openrouter'], 'QR Follow D Done', Q2);
    c2 = await runLeg('QR Follow C Build', 'QR Follow C Route', ['QR Follow C anthropic', 'QR Follow C openrouter'], 'QR Follow C Done', d2.dOut);
  }
  const merge = (await runCodeNodeAsync(codeOf('QR Merge'), { $nodes, input: c2 ? c2.dOut : c1.dOut })).map(x => x.json);
  $nodes['QR Merge'] = { isExecuted: true, items: merge };
  const record = (await runCodeNodeAsync(codeOf('QR Record Build'), { $nodes, input: merge })).map(x => x.json);
  return { d1Build: d1.bOut, d1Done: d1.dOut[0], c1Build: c1.bOut, c1Done: c1.dOut[0], followBuild, d2Build: d2 && d2.bOut, d2Done: d2 && d2.dOut[0], c2Build: c2 && c2.bOut, c2Done: c2 && c2.dOut[0], merge: merge[0], record: record[0], httpCalls, $nodes };
}

function stableCallsSignature(calls) {
  return calls.map(c => JSON.stringify({ m: c.m, f: c.f, i: c.i, o: c.o, cr: c.cr, w5: c.w5 || 0, w1: c.w1 || 0, b: c.b || 0, ov: c.ov || 0 })).sort();
}

function parseGateLine(s) {
  const parts = String(s || '').replace(/\\"/g, '"').split(/\s*\|\|\s*/);
  const gm = parts[0] && parts[0].match(/GATE\s*:\s*(G\d+)\s*$/i);
  if (!gm || !parts[1]) return null;
  const isCh = /^CHANGE\s+TO/i.test(parts[1].trim());
  return {
    gid: gm[1].toUpperCase(),
    ans: isCh ? 'CHANGE' : 'KEEP',
    to: isCh ? parts[1].replace(/^CHANGE\s+TO\s*:?\s*/i, '').trim() : '',
    why: parts.slice(2).join(' || ').trim(),
  };
}

function parseSenbackLine(line) {
  const m = String(line || '').match(/SENDBACK\s*:\s*(S\d+)\s*\|\|\s*(KEEP|CHANGE\s+TO\s*:?\s*[\s\S]*?)\s*\|\|\s*([\s\S]*)$/i);
  if (!m) return null;
  const isCh = /^CHANGE\s+TO/i.test(m[2]);
  return { sid: m[1].toUpperCase(), ans: isCh ? 'CHANGE' : 'KEEP', to: isCh ? m[2].replace(/^CHANGE\s+TO\s*:?\s*/i, '').trim() : '', why: m[3].trim() };
}

async function main() {
  const baseMainRaw = fs.readFileSync(BASE_MAIN, 'utf8');
  const baseChildRaw = fs.readFileSync(BASE_CHILD, 'utf8');
  const candMainRaw = fs.readFileSync(CAND_MAIN, 'utf8');
  const candChildRaw = fs.readFileSync(CAND_CHILD, 'utf8');
  const revertObj = JSON.parse(fs.readFileSync(REVERT_PATH, 'utf8'));

  const baseMainWf = C.loadWorkflow(baseMainRaw).wf;
  const candMainWf = C.loadWorkflow(candMainRaw).wf;
  const baseChildWf = C.loadWorkflow(baseChildRaw).wf;
  const candChildWf = C.loadWorkflow(candChildRaw).wf;
  const baseSh = baseMainWf.nodes.find(n => n.name === 'Shared Library').parameters.jsCode;
  const candSh = candMainWf.nodes.find(n => n.name === 'Shared Library').parameters.jsCode;
  const baseLib = C.splitLib(baseSh);
  const candLib = C.splitLib(candSh);

  // =========================================================================
  console.log('=== (A) Packaging, Diff, Unpack V1..V5, Pointers, Revert & Hygiene ===');
  // =========================================================================
  check('A1', 'Main node count=431 and Child node count=155',
    candMainWf.nodes.length === 431 && candChildWf.nodes.length === 155,
    'main=' + candMainWf.nodes.length + ' child=' + candChildWf.nodes.length);
  check('A2', 'Main & Child connections 100% unchanged',
    JSON.stringify(baseMainWf.connections) === JSON.stringify(candMainWf.connections) &&
    JSON.stringify(baseChildWf.connections) === JSON.stringify(candChildWf.connections));

  const mainDiffs = [];
  const childDiffs = [];
  let addedReasoningOrEffort = 0;
  function checkScope(bWf, cWf, httpTgt, codeTgt, out) {
    for (let i = 0; i < bWf.nodes.length; i++) {
      const bn = bWf.nodes[i], cn = cWf.nodes[i];
      if (!cn || bn.id !== cn.id || bn.name !== cn.name) throw new Error('Node mismatch ' + i);
      if (JSON.stringify(bn) === JSON.stringify(cn)) continue;
      out.push(bn.name);
      if (httpTgt.has(bn.name)) {
        const bc = JSON.parse(JSON.stringify(bn));
        delete bc.parameters.options.batching;
        if (JSON.stringify(bc) !== JSON.stringify(cn)) throw new Error('Extra diff on HTTP ' + bn.name);
      } else if (codeTgt.has(bn.name)) {
        if (bn.name !== 'Shared Library' && C.compileCheck(cn.parameters.jsCode, bn.name)) {
          throw new Error('Compile error on ' + bn.name);
        }
        if (/reasoning|effort/.test(cn.parameters.jsCode) && !/reasoning|effort/.test(bn.parameters.jsCode)) addedReasoningOrEffort++;
        const bc = JSON.parse(JSON.stringify(bn));
        bc.parameters.jsCode = cn.parameters.jsCode;
        if (JSON.stringify(bc) !== JSON.stringify(cn)) throw new Error('Extra diff on Code ' + bn.name);
      } else {
        throw new Error('Out-of-scope diff: ' + bn.name);
      }
    }
  }
  checkScope(baseMainWf, candMainWf, HTTP_BATCH_MAIN, new Set(['Shared Library', ...QR_CODE_TARGETS]), mainDiffs);
  checkScope(baseChildWf, candChildWf, HTTP_BATCH_CHILD, new Set(), childDiffs);
  const remBatchMain = candMainWf.nodes.filter(n => n.parameters && n.parameters.options && n.parameters.options.batching).length;
  const remBatchChild = candChildWf.nodes.filter(n => n.parameters && n.parameters.options && n.parameters.options.batching).length;
  const changedLibIndices = candLib.lines.map((l, i) => l !== baseLib.lines[i] ? i : -1).filter(i => i >= 0);
  check('A3', 'Exact 16 Main diffs (Shared Library + 7 HTTP + 8 QR) & 3 Child diffs; 0 batching left; exact 10 LIB indices touched; 0 reasoning added',
    mainDiffs.length === 16 && childDiffs.length === 3 && remBatchMain === 0 && remBatchChild === 0 &&
    addedReasoningOrEffort === 0 && JSON.stringify(changedLibIndices) === '[1024,1158,1159,1405,1408,1413,1450,1477,1682,3564]' &&
    baseLib.lines.length === 3946 && candLib.lines.length === 3946,
    JSON.stringify({ mainDiffs: mainDiffs.length, childDiffs: childDiffs.length, changedLibIndices }));

  const vm = unpack(CAND_MAIN, path.join(ROOT, 'scratch_tmp', 'rev7_verify_main'));
  const vc = unpack(CAND_CHILD, path.join(ROOT, 'scratch_tmp', 'rev7_verify_child'), { libFrom: CAND_MAIN });
  check('A4', 'Main & Child unpack_lib V1..V5 all true & 3-way LIB sha16 lockstep',
    vm.report.ok && vc.report.ok && vm.report.lib_sha16 === vm.report.header_sha &&
    vc.report.lib_from_sha16 === vm.report.lib_sha16 && vc.report.lib_from_map_sha16_engine === vm.report.map_sha16_engine,
    'lib=' + vm.report.lib_sha16 + ' map=' + vm.report.map_sha16_engine);

  const ptrJson = JSON.parse(execFileSync('python', [
    path.join(ROOT, 'tools', 'verify_manual_pointers.py'),
    '--opdoc', path.join(ROOT, 'inputs', 'operational_doc_v148.md'),
    '--manual-dir', path.join(ROOT, 'inputs', 'manual_all_v341'),
    '--main-wf', CAND_MAIN,
  ], { encoding: 'utf8' }));
  check('A5', 'verify_manual_pointers.py passes with 0 findings and library_integrity.ok=true',
    ptrJson.ok === true && ptrJson.pointer_findings_count === 0 && ptrJson.library_integrity.ok === true);

  // ASK 445 revert check
  const revM = C.loadWorkflow(candMainRaw);
  const revC = C.loadWorkflow(candChildRaw);
  for (const [sec, w] of [[revertObj.main, revM.wf], [revertObj.child, revC.wf]]) {
    for (const h of sec.http_batching_nodes) {
      const n = w.nodes.find(x => x.name === h.node);
      if (C.sha256hex(JSON.stringify(n.parameters.options)) !== h.cand_options_sha256) throw new Error('revert opt sha ' + h.node);
      n.parameters.options = JSON.parse(JSON.stringify(h.base_options));
    }
    for (const nd of sec.nodes) {
      const n = w.nodes.find(x => x.name === nd.node);
      if (C.sha256hex(n.parameters.jsCode) !== nd.cand_sha256) throw new Error('revert jsCode sha ' + nd.node);
      n.parameters.jsCode = nd.base_jsCode;
    }
  }
  const revOk = JSON.stringify(revM.wrapper ? { ...revM.wrapper, workflow: revM.wf } : revM.wf) === JSON.stringify(JSON.parse(baseMainRaw)) &&
                JSON.stringify(revC.wrapper ? { ...revC.wrapper, workflow: revC.wf } : revC.wf) === JSON.stringify(JSON.parse(baseChildRaw));
  check('A6', 'ASK 445 revert_rev7.json restores 100% canonical JSON parity to live Rev 6 & Child', revOk);

  const deliverables = ['candidate/build_rev7.js', 'candidate/verify_rev7.js', 'candidate/wf_main_rev7_candidate.json', 'candidate/wf_child_rev7_candidate.json', 'candidate/revert_rev7.json'];
  let badHyg = 0;
  const ledger = deliverables.map(rel => {
    const buf = fs.readFileSync(path.join(ROOT, rel));
    const txt = buf.toString('utf8');
    const crlf = (txt.match(/\r/g) || []).length;
    const em_dash = (txt.match(/\u2014/g) || []).length;
    if (crlf !== 0 || em_dash !== 0) badHyg++;
    return { file: rel, bytes: buf.length, crlf, em_dash, sha256: crypto.createHash('sha256').update(buf).digest('hex'), md5: crypto.createHash('md5').update(buf).digest('hex') };
  });
  check('A7', 'All 5 deliverables strictly crlf=0 and em_dash=0', badHyg === 0, 'badFiles=' + badHyg);

  // =========================================================================
  console.log('\n=== (B) ITEM-7A 7a-1 Enforcer Alignment & (C) 7a-2 QR + ASK 632 Parity ===');
  // =========================================================================
  const mkEnfBody = (tag, ids) => ({ model: 'x-ai/enf', messages: [{ role: 'system', content: 'Enf' }, { role: 'user', content: 'H\n\nITEM ' + tag + ' (seat):\nREPLY LINES DUE FOR THIS ITEM: ' + ids.join(', ') }] });
  const enfItems = [
    { id: 'D1', body: mkEnfBody('B1', ['B1.1']), ids: [{ id: 'B1.1', seat: 'hydrogen', rule: 'E-COL', item: 'D1 vs C1', flagged_line: 'D1 vs C1', grade: 'STANDS' }] },
    { id: 'K1', body: mkEnfBody('K1', ['K1.1']), ids: [{ id: 'K1.1', seat: 'spark', rule: 'E-ANS', item: 'ANSWER CHECK Gen 1:1 [CR1]', flagged_line: 'ANSWER CHECK Gen 1:1 [CR1] -- MEETS', grade: 'MEETS' }] },
    { id: 'ERR2', body: mkEnfBody('B2', ['B2.1']), ids: [{ id: 'B2.1', seat: 'forge', rule: 'E-COL', item: 'D2 vs C2', flagged_line: 'D2 vs C2', grade: 'STANDS' }] },
    { id: 'LEN3', body: mkEnfBody('B3', ['B3.1']), ids: [{ id: 'B3.1', seat: 'hydrogen', rule: 'E-COL', item: 'D3 vs C3', flagged_line: 'D3 vs C3', grade: 'STANDS' }] },
    { id: 'OK4', body: mkEnfBody('B4', ['B4.1']), ids: [{ id: 'B4.1', seat: 'spark', rule: 'E-PREM', item: 'Premise 1', flagged_line: 'CONCEDED LINKS: 0', grade: '0' }] },
    { id: 'SHORT5', body: mkEnfBody('B5', ['B5.1', 'B5.2']), ids: [{ id: 'B5.1', seat: 'hydrogen', rule: 'E-COL', item: 'D5 vs C5', flagged_line: 'D5 vs C5', grade: 'STANDS' }, { id: 'B5.2', seat: 'spark', rule: 'E-COL', item: 'D5 vs C5', flagged_line: 'D5 vs C5', grade: 'STANDS' }] },
    { id: 'OK6', body: mkEnfBody('B6', ['B6.1']), ids: [{ id: 'B6.1', seat: 'forge', rule: 'E-COL', item: 'D6 vs C6', flagged_line: 'D6 vs C6', grade: 'STANDS' }] },
  ];
  const enfReplies = [
    { choices: [{ message: { content: 'ENFORCER: B1.1 -- AGREE -- clear' }, finish_reason: 'stop' }] },
    { choices: [{ message: { content: 'ENFORCER: K1.1 -- DISAGREE -- RIGHT: MISSES -- omits' }, finish_reason: 'stop' }] },
    { error: { message: '429 Too Many Requests', code: 429 } },
    { choices: [{ message: { content: '' }, finish_reason: 'length' }] },
    { choices: [{ message: { content: 'ENFORCER: B4.1 -- AGREE -- clean' }, finish_reason: 'stop' }] },
    { choices: [{ message: { content: 'ENFORCER: B5.1 -- AGREE -- one only' }, finish_reason: 'stop' }] },
    { choices: [{ message: { content: 'ENFORCER: B6.1 -- DISAGREE -- RIGHT: BROKEN -- fails' }, finish_reason: 'stop' }] },
  ];
  async function runEnfChain(wf, prefix, seatedName, shCode) {
    const codeOf = nm => wf.nodes.find(n => n.name === nm).parameters.jsCode;
    const nodes = {
      'Init Seats': { isExecuted: true, items: [{ run_token: 'RT7', regrade: false, dry: false }] },
      'Final Output': { isExecuted: true, items: [{ cr1: 'r1', cr2: 'r2', cr3: 'r3', cr4: 'r4', gr1: 'g1', gr2: 'g2', dr3: 'd3', dr4: 'd4' }] },
      'Cited Verses': { isExecuted: true, items: [] },
      'L2 Words': { isExecuted: true, items: [] },
      'Alternate Pass In': { isExecuted: true, items: [{ pass: { lib: shCode } }] },
      [seatedName]: { isExecuted: true, items: [{ judge_seat: 'alternate', judge_model: 'x-ai/alt', bodies: [], pass_rows: [] }] },
      [prefix + 'Build']: { isExecuted: true, items: enfItems },
      [prefix + 'Call openrouter']: { isExecuted: true, items: enfReplies },
    };
    const retryOut = (await runCodeNodeAsync(codeOf(prefix + 'Retry Build'), { $nodes: nodes, input: enfReplies, shCode })).map(x => x.json);
    nodes[prefix + 'Retry Build'] = { isExecuted: true, items: retryOut };
    const retryReplies = retryOut.filter(x => x.esr_retry).map(x => ({ choices: [{ message: { content: (x.ids || []).map(z => 'ENFORCER: ' + z.id + ' -- AGREE -- ok').join('\n') }, finish_reason: 'stop' }] }));
    if (retryReplies.length) nodes[prefix + 'Retry Call openrouter'] = { isExecuted: true, items: retryReplies };
    const resendOut = (await runCodeNodeAsync(codeOf(prefix + 'Resend Build'), { $nodes: nodes, input: retryReplies, shCode })).map(x => x.json);
    nodes[prefix + 'Resend Build'] = { isExecuted: true, items: resendOut };
    const resendReplies = resendOut.filter(x => x.ers_resend).map(x => ({ choices: [{ message: { content: (x.ids || []).map(z => 'ENFORCER: ' + z.id + ' -- DISAGREE -- RIGHT: MISSES -- ok').join('\n') }, finish_reason: 'stop' }] }));
    if (resendReplies.length) nodes[prefix + 'Resend Call openrouter'] = { isExecuted: true, items: resendReplies };
    const recOut = (await runCodeNodeAsync(codeOf(prefix + 'Record'), { $nodes: nodes, input: enfReplies, shCode })).map(x => x.json);
    return { retryOut, resendOut, recOut };
  }
  const stripAt = o => JSON.parse(JSON.stringify(o).replace(/"at":"[^"]+"/g, '"at":"<TS>"'));
  check('B1', 'Child 7-item R2 Alt Judge Enforcer Retry/Resend/Record parity',
    JSON.stringify(stripAt(await runEnfChain(baseChildWf, 'R2 Alt Judge Enforcer ', 'R2 Alt Seated', baseSh))) ===
    JSON.stringify(stripAt(await runEnfChain(candChildWf, 'R2 Alt Judge Enforcer ', 'R2 Alt Seated', candSh))));
  check('B2', 'Main 7-item Alt Judge Enforcer Retry/Resend/Record parity',
    JSON.stringify(stripAt(await runEnfChain(baseMainWf, 'Alt Judge Enforcer ', 'Alt Seated', baseSh))) ===
    JSON.stringify(stripAt(await runEnfChain(candMainWf, 'Alt Judge Enforcer ', 'Alt Seated', candSh))));

  const qrF = { cr1: 'Def John 1:1', cr2: 'Def R2', gr1: 'Chal Gen 1:1', gr2: 'Chal R2' };
  const mkQ = (rD, rC, n = 3, o = {}) => {
    const out = [];
    for (let j = 1; j <= n; j++) {
      const mD = rD === 'anthropic' ? 'claude-opus-4-6' : 'google/gemini-3.1-pro';
      const mC = rC === 'anthropic' ? 'claude-sonnet-4-6' : 'x-ai/grok-4';
      if (!o.skipD) out.push({ judge: 'J' + j, side: 'defender', round: 'CR1', form: 'MEANING', quote: 'Word', question: 'Q?', route: rD, route_why: null, model: mD, body: rD === 'skip' ? null : { model: mD, max_tokens: 16000, messages: [{ role: 'user', content: 'QD' + j + ':' + n }] } });
      if (!o.skipC) out.push({ judge: 'J' + j, side: 'challenger', round: 'DR1', form: 'MEANING', quote: 'God', question: 'Q?', route: rC, route_why: null, model: mC, body: rC === 'skip' ? null : { model: mC, max_tokens: 16000, messages: [{ role: 'user', content: 'QC' + j + ':' + n }] } });
    }
    return out;
  };
  const mockStd = (node, items) => items.map(it => {
    const p = String(it.body && it.body.messages[0].content || '');
    let seed = 0; for (let i = 0; i < p.length; i++) seed = (seed * 31 + p.charCodeAt(i)) % 97;
    const iT = (it.side === 'defender' ? 400 : 700) + seed, oT = (it.side === 'defender' ? 80 : 120) + (seed % 19);
    if (node.includes('anthropic')) return { id: 'm_' + p, model: it.body.model, content: [{ type: 'text', text: 'E ' + p }], stop_reason: 'end_turn', usage: { input_tokens: iT, cache_read_input_tokens: 50, cache_creation_input_tokens: 20, cache_creation: { ephemeral_1h_input_tokens: 0 }, output_tokens: oT } };
    return { id: 'o_' + p, model: it.body.model, choices: [{ message: { content: 'E ' + p }, finish_reason: 'stop' }], usage: { prompt_tokens: iT + 30, completion_tokens: oT, prompt_tokens_details: { cached_tokens: 30, cache_write_tokens: 10 }, cost: Number(((it.side === 'defender' ? 0.0021 : 0.0037) + seed * 0.0001).toFixed(6)) } };
  });
  const assertQr = (lbl, rb, rc, waves) => {
    const eq = JSON.stringify(rb.d1Done) === JSON.stringify(rc.d1Done) && JSON.stringify(rb.c1Done) === JSON.stringify(rc.c1Done) &&
      JSON.stringify(rb.followBuild) === JSON.stringify(rc.followBuild) && JSON.stringify(rb.d2Done) === JSON.stringify(rc.d2Done) &&
      JSON.stringify(rb.c2Done) === JSON.stringify(rc.c2Done) && JSON.stringify(rb.merge) === JSON.stringify(rc.merge) &&
      JSON.stringify(rb.record) === JSON.stringify(rc.record) && JSON.stringify(rc.httpCalls) === JSON.stringify(waves);
    check(lbl, 'QR parity & waves (' + lbl + ')', eq, JSON.stringify(rc.httpCalls));
  };
  const bOR = await runQRFlow(baseMainWf, { Q: mkQ('openrouter', 'openrouter', 3), Q2: mkQ('openrouter', 'openrouter', 2), F: qrF, mockHttp: mockStd });
  const cOR = await runQRFlow(candMainWf, { Q: mkQ('openrouter', 'openrouter', 3), Q2: mkQ('openrouter', 'openrouter', 2), F: qrF, mockHttp: mockStd });
  assertQr('C1-OR+OR', bOR, cOR, { 'QR Answer': [6], 'QR Follow D openrouter': [4] });
  const bAN = await runQRFlow(baseMainWf, { Q: mkQ('anthropic', 'anthropic', 3), Q2: mkQ('anthropic', 'anthropic', 2), F: qrF, mockHttp: mockStd });
  const cAN = await runQRFlow(candMainWf, { Q: mkQ('anthropic', 'anthropic', 3), Q2: mkQ('anthropic', 'anthropic', 2), F: qrF, mockHttp: mockStd });
  assertQr('C2-AN+AN', bAN, cAN, { 'QR Answer D anthropic': [6], 'QR Follow D anthropic': [4] });
  const bMix1 = await runQRFlow(baseMainWf, { Q: mkQ('anthropic', 'openrouter', 3), Q2: mkQ('anthropic', 'openrouter', 2), F: qrF, mockHttp: mockStd });
  const cMix1 = await runQRFlow(candMainWf, { Q: mkQ('anthropic', 'openrouter', 3), Q2: mkQ('anthropic', 'openrouter', 2), F: qrF, mockHttp: mockStd });
  check('C3a-MixNoBatch', 'Mixed route sets batch!==true', !cMix1.d1Build[0].batch && !cMix1.d2Build[0].batch);
  assertQr('C3-MixAN+OR', bMix1, cMix1, { 'QR Answer D anthropic': [3], 'QR Answer C openrouter': [3], 'QR Follow D anthropic': [2], 'QR Follow C openrouter': [2] });
  assertQr('C4-MixOR+AN', await runQRFlow(baseMainWf, { Q: mkQ('openrouter', 'anthropic', 3), Q2: mkQ('openrouter', 'anthropic', 2), F: qrF, mockHttp: mockStd }), await runQRFlow(candMainWf, { Q: mkQ('openrouter', 'anthropic', 3), Q2: mkQ('openrouter', 'anthropic', 2), F: qrF, mockHttp: mockStd }), { 'QR Answer': [3], 'QR Answer C anthropic': [3], 'QR Follow D openrouter': [2], 'QR Follow C anthropic': [2] });
  assertQr('C5-DefOnly', await runQRFlow(baseMainWf, { Q: mkQ('openrouter', 'openrouter', 3, { skipC: true }), Q2: mkQ('openrouter', 'openrouter', 2, { skipC: true }), F: qrF, mockHttp: mockStd }), await runQRFlow(candMainWf, { Q: mkQ('openrouter', 'openrouter', 3, { skipC: true }), Q2: mkQ('openrouter', 'openrouter', 2, { skipC: true }), F: qrF, mockHttp: mockStd }), { 'QR Answer': [3], 'QR Follow D openrouter': [2] });
  assertQr('C6-ChalOnly', await runQRFlow(baseMainWf, { Q: mkQ('openrouter', 'openrouter', 3, { skipD: true }), Q2: mkQ('openrouter', 'openrouter', 2, { skipD: true }), F: qrF, mockHttp: mockStd }), await runQRFlow(candMainWf, { Q: mkQ('openrouter', 'openrouter', 3, { skipD: true }), Q2: mkQ('openrouter', 'openrouter', 2, { skipD: true }), F: qrF, mockHttp: mockStd }), { 'QR Answer C openrouter': [3], 'QR Follow C openrouter': [2] });
  assertQr('C7-BothSkip', await runQRFlow(baseMainWf, { Q: [{ qr_skip: 'none' }], Q2: [{ qr_skip: 'none' }], F: qrF, mockHttp: mockStd }), await runQRFlow(candMainWf, { Q: [{ qr_skip: 'none' }], Q2: [{ qr_skip: 'none' }], F: qrF, mockHttp: mockStd }), {});
  const errMock = (node, items) => mockStd(node, items).map((r, i) => {
    const t = String(items[i].body && items[i].body.messages[0].content || '');
    if (t === 'QD2:3') return { error: { message: '429' } };
    if (t === 'QC3:3') return { id: r.id, model: r.model, choices: [{ message: { content: '' }, finish_reason: 'length' }], usage: r.usage };
    return r;
  });
  assertQr('C8-Error+Length', await runQRFlow(baseMainWf, { Q: mkQ('openrouter', 'openrouter', 3), Q2: mkQ('openrouter', 'openrouter', 2), F: qrF, mockHttp: errMock }), await runQRFlow(candMainWf, { Q: mkQ('openrouter', 'openrouter', 3), Q2: mkQ('openrouter', 'openrouter', 2), F: qrF, mockHttp: errMock }), { 'QR Answer': [6], 'QR Follow D openrouter': [4] });
  const cMis = await runQRFlow(candMainWf, { Q: mkQ('openrouter', 'openrouter', 3), Q2: null, F: qrF, mockHttp: (nd, its) => nd === 'QR Answer' ? mockStd(nd, its).slice(0, 4) : mockStd(nd, its) });
  check('C9-MismatchFallback', 'Length mismatch skips Defender & runs Challenger independently', cMis.d1Done.skip === '4 replies for 6 defender questions' && cMis.c1Done.answers.length === 3 && cMis.httpCalls['QR Answer C openrouter'][0] === 3 && cMis.merge.qr_ok === true);
  const badC = mkQ('openrouter', 'openrouter', 3); badC[badC.length - 1].route = 'anthropic';
  assertQr('C10-ChalErrIsolation', await runQRFlow(baseMainWf, { Q: JSON.parse(JSON.stringify(badC)), Q2: null, F: qrF, mockHttp: mockStd }), await runQRFlow(candMainWf, { Q: JSON.parse(JSON.stringify(badC)), Q2: null, F: qrF, mockHttp: mockStd }), { 'QR Answer': [3] });
  const ptStub = candMainWf.nodes.find(n => n.name === 'Panel Tokens').parameters.jsCode;
  const stStub = candMainWf.nodes.find(n => n.name === 'Salvage Tokens').parameters.jsCode;
  for (const [tag, rb, rc] of [['OR+OR', bOR, cOR], ['AN+AN', bAN, cAN]]) {
    const aug = r => ({ ...r.$nodes, 'Build Save Body': { isExecuted: true, items: [{ saveBody: { input_tokens: 10, output_tokens: 5, cache_write_tokens: 1, cache_read_tokens: 2 } }] } });
    const ptB = (await runCodeNodeAsync(ptStub, { $nodes: aug(rb), shCode: baseSh }))[0].json;
    const ptC = (await runCodeNodeAsync(ptStub, { $nodes: aug(rc), shCode: candSh }))[0].json;
    const stC = (await runCodeNodeAsync(stStub, { $nodes: aug(rc), shCode: candSh }))[0].json;
    check('C11-Tokens-' + tag, 'Panel & Salvage Tokens (ASK 632) exact billing parity',
      ptB.calls.length === 10 && ptC.calls.length === 10 &&
      JSON.stringify(stableCallsSignature(ptB.calls)) === JSON.stringify(stableCallsSignature(ptC.calls)) &&
      JSON.stringify(ptC) === JSON.stringify(stC));
  }

  // =========================================================================
  console.log('\n=== (D) Run 43296 Fixes 7.1-7.4 Replay & Positive/Negative/Null Controls ===');
  // =========================================================================
  const el96 = JSON.parse(fs.readFileSync(path.join(ROOT, 'inputs/audit_43296/enforcer_log.json'), 'utf8'));
  const rm96 = JSON.parse(fs.readFileSync(path.join(ROOT, 'inputs/audit_43296/result_meta.json'), 'utf8'));
  const rounds96 = {
    CR1: rm96.claude_r1 || '',
    DR1: fs.readFileSync(path.join(ROOT, 'inputs/audit_43296/round_01_defender_cr1.md'), 'utf8'),
    CR2: rm96.claude_r2 || '',
    DR2: fs.readFileSync(path.join(ROOT, 'inputs/audit_43296/round_02_defender_cr2.md'), 'utf8'),
    CR3: fs.readFileSync(path.join(ROOT, 'inputs/audit_43296/round_03_defender_cr3.md'), 'utf8'),
    DR3: fs.readFileSync(path.join(ROOT, 'inputs/audit_43296/round_03_challenger_cr3.md'), 'utf8'),
    CR4: rm96.defender_r4 || '',
    DR4: fs.readFileSync(path.join(ROOT, 'inputs/audit_43296/round_04_challenger_cr4.md'), 'utf8'),
  };
  const presses96 = [
    { side: 'CHALLENGER', link: 1, ref: '2 Samuel 7:12', read: 'FOOTED', quote: 'I will set up thy seed after thee, which shall proceed out of thy bowels.' },
    { side: 'CHALLENGER', link: 1, ref: 'Psalms 132:11', read: 'FOOTED', quote: 'Of the fruit of thy body will I set upon thy throne.' },
    { side: 'CHALLENGER', link: 1, ref: 'Acts 2:30', read: 'FOOTED', quote: 'of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne' },
    { side: 'CHALLENGER', link: 6, ref: 'Acts 2:30', read: 'FOOTED', quote: 'of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne' },
  ];
  const mocks96 = {
    'Assume Check Record': [{ acx: { presses: presses96, facts: [] } }],
    'Panel Payloads': [{ bodies: [], summary: [] }],
    'Panel Cure Normalize 1': [{}], 'Panel Cure Normalize 2': [{}], 'Panel Cure Normalize 3': [{}],
    'Final Output': [rounds96],
  };

  // Helper extraction from Base vs Cand (Main + Child pass.lib parity)
  const basePcc = extractNodeHelpers(baseLib, 'Panel Cure Check', "const PP=$('Panel Payloads')", 'function __af330(', '{ kvSegments, cureVerdicts, cureRewrite }', mocks96);
  const candPcc = extractNodeHelpers(candLib, 'Panel Cure Check', "const PP=$('Panel Payloads')", 'function __af330(', '{ kvSegments, cureVerdicts, cureRewrite }', mocks96);
  const childLibParts = C.splitLib(candSh);
  const childR2Pcc = extractNodeHelpers(childLibParts, 'R2 Alternate Cure Normalize', 'return $input.all().map', 'function __af330(', '{ kvSegments, cureVerdicts }', mocks96);

  // D1: Fix 7.1 (sol id=56728 K-V + positive/negative/null controls)
  const r56728 = el96.find(r => r.id === 56728);
  const kvIt56728 = { rule: 'K-V', side: 'CHALLENGER', link: 'CHALLENGER premise 6', premise: 6, conc: 0, st: 'SELF-SUPPORTED', L: 6, line: r56728.flagged_line };
  const kvBase96 = basePcc.cureVerdicts([kvIt56728], { ok: true, text: r56728.full_reply }, null, rounds96);
  const kvCand96 = candPcc.cureVerdicts([kvIt56728], { ok: true, text: r56728.full_reply }, null, rounds96);
  const kvChild96 = childR2Pcc.cureVerdicts([kvIt56728], { ok: true, text: r56728.full_reply }, null, rounds96);
  const mkKvReply = (rest) => ({ ok: true, text: JSON.stringify({ reasoning: 'RESPONSE: K-V CHALLENGER premise 6 | Accepted.\nRESTATED: CHALLENGER CONCEDED LINKS: ' + rest }) });
  const kvPos1 = candPcc.cureVerdicts([kvIt56728], mkKvReply('0 -- Premises 1-5 spared; premise 6 is no longer VOID.'), null, rounds96)[0];
  const kvPos2 = candPcc.cureVerdicts([kvIt56728], mkKvReply('0 -- premise 6 is not excluded as VOID.'), null, rounds96)[0];
  const kvNegVoid = candPcc.cureVerdicts([kvIt56728], mkKvReply('1 -- Premises 1-5 spared; premise 6: VOID (Commitment 6).'), null, rounds96)[0];
  const kvNegUnex = candPcc.cureVerdicts([kvIt56728], mkKvReply('1 -- premise 6 is not VOID, it is UNEXHIBITED.'), null, rounds96)[0];
  const kvNegOnly = candPcc.cureSegments ? null : candPcc.kvSegments('CHALLENGER CONCEDED LINKS: 1 -- premise 6 is not only VOID of error and is ruled VOID.', 'CHALLENGER');
  const kvNegMiss6 = candPcc.cureVerdicts([kvIt56728], mkKvReply('0 -- Premises 1-5 spared.'), null, rounds96)[0];
  const kvNegNull = candPcc.cureVerdicts([kvIt56728], { ok: true, text: JSON.stringify({ reasoning: 'RESPONSE: K-V CHALLENGER premise 6 | Accepted.' }) }, null, rounds96)[0];
  const kvNegT3Main = candPcc.cureVerdicts([kvIt56728], mkKvReply('1 -- Premises 1-6 are SUPPORTED. Premise 6 is UNEXHIBITED.'), null, rounds96)[0];
  const kvNegT3Child = childR2Pcc.cureVerdicts([kvIt56728], mkKvReply('1 -- Premises 1-6 are SUPPORTED. Premise 6 is UNEXHIBITED.'), null, rounds96)[0];
  const kvNegT4Con = candPcc.cureVerdicts([kvIt56728], mkKvReply('1 -- Premise 6 is no longer VOID; it is CONCEDED.'), null, rounds96)[0];
  const kvNegT4Unex = candPcc.cureVerdicts([kvIt56728], mkKvReply('1 -- Premise 6 is no longer VOID; it is UNEXHIBITED.'), null, rounds96)[0];
  const kvNegT4Child = childR2Pcc.cureVerdicts([kvIt56728], mkKvReply('1 -- Premise 6 is no longer VOID; it is CONCEDED.'), null, rounds96)[0];
  const kvPosT4Counted = candPcc.cureVerdicts([kvIt56728], { ok: true, text: JSON.stringify({ reasoning: 'RESPONSE: K-V CHALLENGER premise 6 | Accepted.\nRESTATED: CHALLENGER CONCEDED LINKS: 1 -- Premise 6 is no longer VOID; it is CONCEDED.\nCORRECTED COUNT: CHALLENGER 1\nCORRECTED STANDING: CHALLENGER PROP-DEPENDENT' }) }, null, rounds96)[0];
  const kvPosT12 = candPcc.cureVerdicts([kvIt56728], mkKvReply('1 -- Premise 6 is SUPPORTED; Premise 5 is UNEXHIBITED.'), null, rounds96)[0];
  const kvPosT13 = candPcc.cureVerdicts([kvIt56728], mkKvReply('1 -- Premise 6 is no longer VOID; Premise 5 is CONCEDED.'), null, rounds96)[0];
  const kvPosT14a = candPcc.cureVerdicts([kvIt56728], mkKvReply('0 -- Premise 6 is SUPPORTED; none CONCEDED.'), null, rounds96)[0];
  const kvPosT14b = candPcc.cureVerdicts([kvIt56728], mkKvReply('0 -- Premise 6 is SUPPORTED, not UNEXHIBITED or CONCEDED.'), null, rounds96)[0];
  const kvPosT14c = childR2Pcc.cureVerdicts([kvIt56728], mkKvReply('0 -- Premise 6 is SUPPORTED, neither UNEXHIBITED nor CONCEDED.'), null, rounds96)[0];
  check('D1-Fix7.1-KV', 'Fix 7.1 cures sol 56728 K-V on Main+Child (Base UNCURED -> Cand CURED), passes negated-VOID & T12-T14 controls, rejects VOID/UNEXHIBITED/not-only/missing-6/null & T3/T4 LIB[1160..1163] bypasses',
    kvBase96[0].status === 'UNCURED' && kvCand96[0].status === 'CURED' && kvChild96[0].status === 'CURED' &&
    candPcc.kvSegments('CHALLENGER CONCEDED LINKS: 0 -- premise 6 is no longer excluded as VOID.', 'CHALLENGER').length === 0 &&
    kvPos1.status === 'CURED' && kvPos2.status === 'CURED' &&
    kvNegVoid.status === 'UNCURED' && kvNegUnex.status === 'UNCURED' &&
    kvNegOnly.length === 1 && kvNegOnly[0].ns.includes(6) &&
    kvNegMiss6.status === 'UNCURED' && kvNegMiss6.why.includes('does not grade premise 6') &&
    kvNegNull.status === 'UNCURED' && candPcc.kvSegments(null, 'CHALLENGER').length === 0 &&
    kvNegT3Main.status === 'UNCURED' && kvNegT3Main.why.includes('no single CORRECTED COUNT') && kvNegT3Child.status === 'UNCURED' &&
    kvNegT4Con.status === 'UNCURED' && kvNegT4Con.why.includes('no single CORRECTED COUNT') &&
    kvNegT4Unex.status === 'UNCURED' && kvNegT4Unex.why.includes('no single CORRECTED COUNT') &&
    kvNegT4Child.status === 'UNCURED' &&
    kvPosT4Counted.status === 'CURED' && kvPosT4Counted.why.includes('counted: CHALLENGER COUNT 1') &&
    kvPosT12.status === 'CURED' && kvPosT13.status === 'CURED' &&
    kvPosT14a.status === 'CURED' && kvPosT14b.status === 'CURED' && kvPosT14c.status === 'CURED',
    JSON.stringify({ base: kvBase96[0].status, cand: kvCand96[0].status, negT3: kvNegT3Main.status, negT4C: kvNegT4Con.status, posT12: kvPosT12.status, posT13: kvPosT13.status, posT14a: kvPosT14a.status, posT14b: kvPosT14b.status }));

  // D2: Fix 7.2 (pkgVP1B overlap scoring + sbApply2024 __prevTo)
  const baseAgr = extractNodeHelpers(baseLib, 'Alt Gate Record', 'const PASS=dlu523RR', 'function __oa331(', '{ gateAnsOpen2024, gateRead2024, gateCure2024, sbApply2024, SB_FORM }', mocks96);
  const candAgr = extractNodeHelpers(candLib, 'Alt Gate Record', 'const PASS=dlu523RR', 'function __oa331(', '{ gateAnsOpen2024, gateRead2024, gateCure2024, sbApply2024, SB_FORM }', mocks96);
  const childAgr = extractNodeHelpers(childLibParts, 'R2 Alt Gate Record', 'const PASS=dlu523RR', 'function __oa331(', '{ gateAnsOpen2024, gateRead2024, gateCure2024, sbApply2024, SB_FORM }', mocks96);

  const p1Acts = 'ANSWER CHECK: Acts 2:30 -- [DR3] -- MEANS: "Christ was raised up from the fruit of David\'s loins according to the flesh." -- ANSWER: "raising up according to flesh holds with birth of the woman" -- MISSES (Commitment 8) -- test';
  const p6Acts = 'ANSWER CHECK: Acts 2:30 -- [DR3] -- MEANS: "Christ\'s Davidic descent is explicitly of the fruit of David\'s loins according to the flesh." -- ANSWER: "loins-fruit holds with woman-birth" -- MISSES (Commitment 8) -- test';
  const chatPreGate = 'VERDICT: HELD\nD6 vs C1 (Matthew 1:18): UNDERDETERMINED\nD3 vs C6 (Luke 3:23): UNDERDETERMINED\n' + p1Acts;
  const qwenColState = 'VERDICT: BROKEN\nD6 vs C1 (Matthew 1:18): DEFENDER LINK BROKEN\nD3 vs C6 (Luke 3:23): UNDERDETERMINED\n' + p1Acts;
  const p6OnlyState = 'VERDICT: HELD\nD6 vs C1 (Matthew 1:18): DEFENDER LINK BROKEN\nD3 vs C6 (Luke 3:23): UNDERDETERMINED\n' + p6Acts;
  const zeroOverlapState = 'VERDICT: HELD\nD6 vs C1 (Matthew 1:18): UNDERDETERMINED\nD3 vs C6 (Luke 3:23): UNDERDETERMINED\nANSWER CHECK: Acts 2:30 -- [DR3] -- MEANS: "completely unrelated paraphrase here." -- ANSWER: "x" -- MISSES (Commitment 8)';
  const tieRounds = { CR3: rounds96.CR3.replace("Christ's Davidic descent is explicitly of the fruit of David's loins according to the flesh.", "Christ was raised up from the fruit of David's loins according to the flesh.") };

  const bChatOpen = baseAgr.gateAnsOpen2024(chatPreGate, rounds96);
  const cChatOpen = candAgr.gateAnsOpen2024(chatPreGate, rounds96);
  const cChildChatOpen = childAgr.gateAnsOpen2024(chatPreGate, rounds96);
  const bQwenOpen = baseAgr.gateAnsOpen2024(qwenColState, rounds96);
  const cQwenOpen = candAgr.gateAnsOpen2024(qwenColState, rounds96);
  const cP6Open = candAgr.gateAnsOpen2024(p6OnlyState, rounds96);
  const cZeroOpen = candAgr.gateAnsOpen2024(zeroOverlapState, rounds96);
  const cTieOpen = candAgr.gateAnsOpen2024('VERDICT: HELD\nD6 vs C1: UNDERDETERMINED\nD3 vs C6: UNDERDETERMINED\nANSWER CHECK: Acts 2:30 -- [DR3] -- MEANS: "Identical shared sentence across links." -- ANSWER: "x" -- MISSES', tieRounds);

  // Also test sbApply2024 __prevTo: S4 rewrites orig->s4, then G5 targets s4->g5 AND G6 ALSO targets s4->g6
  const origP1Line = 'ANSWER CHECK: Acts 2:30 -- [DR3] -- MEANS: "Christ was raised up from the fruit of David\'s loins according to the flesh." -- ANSWER: "raising up according to flesh holds with birth of the woman" -- MEETS';
  const r57242 = el96.find(r => r.id === 57242);
  const r57243 = el96.find(r => r.id === 57243);
  const s4Target = p1Acts;
  const g5To = parseGateLine(r57242.response_line).to;
  const g6To = parseGateLine(r57243.response_line).to;
  const dualRaw = 'VERDICT: HELD\nD6 vs C1 (Matthew 1:18): UNDERDETERMINED\nD3 vs C6 (Luke 3:23): UNDERDETERMINED\n' + origP1Line;
  const dualIts = [
    { sid: 'S4', ans: 'CHANGE', line: origP1Line, to: s4Target },
    { sid: 'G5', ans: 'CHANGE', line: s4Target, to: g5To },
    { sid: 'G6', ans: 'CHANGE', line: s4Target, to: g6To },
  ];
  const bDualApp = baseAgr.sbApply2024('chatgpt', dualRaw, {}, dualIts, rounds96);
  const cDualApp = candAgr.sbApply2024('chatgpt', dualRaw, {}, dualIts, rounds96);
  const childDualApp = childAgr.sbApply2024('chatgpt', dualRaw, {}, dualIts, rounds96);
  const negMissing = candAgr.sbApply2024('chatgpt', dualRaw, {}, [{ sid: 'G9', ans: 'CHANGE', line: 'ANSWER CHECK: Romans 9:9 -- [DR3] -- absent line', to: g6To }], rounds96);
  const negNullOpen = candAgr.gateAnsOpen2024(null, null);

  check('D2-Fix7.2-VP1B-PrevTo', 'Fix 7.2 eliminates chatgpt G6 leak & qwen4max G3 C6 leak (pkgVP1B scoring) + resolves sequential __prevTo overwrites (Main+Child); ties/mx=0/missing/null preserved',
    bChatOpen.map(x => x.key).join(',') === 'ANSWER OPEN|ACTS 2:30|DR3|C1,ANSWER OPEN|ACTS 2:30|DR3|C6' &&
    cChatOpen.map(x => x.key).join(',') === 'ANSWER OPEN|ACTS 2:30|DR3|C1' &&
    JSON.stringify(cChildChatOpen.map(x => x.key)) === JSON.stringify(cChatOpen.map(x => x.key)) &&
    bQwenOpen.map(x => x.key).join(',') === 'ANSWER OPEN|ACTS 2:30|DR3|C6' &&
    cQwenOpen.length === 0 &&
    cP6Open.map(x => x.key).join(',') === 'ANSWER OPEN|ACTS 2:30|DR3|C6' &&
    cZeroOpen.length === 2 && cTieOpen.length === 2 &&
    bDualApp.items.some(i => i.sid === 'G6' && i.kind === 'NOT APPLIED') &&
    cDualApp.items.length === 0 && cDualApp.applied.includes('G6') &&
    childDualApp.items.length === 0 &&
    negMissing.items.length === 1 && negMissing.items[0].kind === 'NOT APPLIED' &&
    negNullOpen.length === 0 && candAgr.sbApply2024('chatgpt', null, {}, [], rounds96) === null,
    JSON.stringify({ bChat: bChatOpen.map(x => x.key), cChat: cChatOpen.map(x => x.key), bQwen: bQwenOpen.map(x => x.key), cQwen: cQwenOpen.length, cP6: cP6Open.map(x => x.key), bDualFail: bDualApp.items.length, cDualApplied: cDualApp.applied }));

  // D3: Fix 7.3 (LIB[3564] J2C.reason + SB_FORM parity on Main + Child R2 Alt Send Back Build)
  const baseSbbCode = C.rebuild(baseLib.lines, baseLib.map['Send Back Build']);
  const candSbbCode = C.rebuild(candLib.lines, candLib.map['Send Back Build']);
  const childSbbCode = C.rebuild(childLibParts.lines, childLibParts.map['R2 Alt Send Back Build']);
  const r2ReasonOf = sbbSrc => {
    const idx = sbbSrc.indexOf('function reason(x){return \'ENFORCER DISAGREE: [L2] GLOSS');
    if (idx < 0) throw new Error('J2C reason not found');
    const end = sbbSrc.indexOf('\n', idx);
    return new Function('fault', sbbSrc.slice(idx, end) + '\nreturn reason;')(x => x.fault === 1 ? 'gives no gloss quoted from a round' : 'quotes a gloss');
  };
  const baseJ2cReason = r2ReasonOf(baseSbbCode)({ pair: 'D2 vs C5', num: 'G1904', fault: 1 });
  const candJ2cReason = r2ReasonOf(candSbbCode)({ pair: 'D2 vs C5', num: 'G1904', fault: 1 });
  const childJ2cReason = r2ReasonOf(childSbbCode)({ pair: 'D2 vs C5', num: 'G1904', fault: 1 });
  const sbWholeColOk = candAgr.SB_FORM.test('D2 vs C5 (Luke 1:35): DEFENDER LINK BROKEN (Commitment 7) -- GROUND: [L2] eperchomai (G1904): "to supervene" [DR3]');
  const sbBareL2Bad = candAgr.SB_FORM.test('(L2) eperchomai (G1904): "to supervene" [DR3] -- DECIDES [L4]: "test"');
  check('D3-Fix7.3-J2C', 'Fix 7.3 J2C.reason instructs changing whole collision (or FORCED) line on Main & Child; whole-line passes SB_FORM while bare fragment/empty still rejected',
    baseJ2cReason.includes('Write the entry as [L2]') &&
    candJ2cReason.includes('CHANGE the whole collision (or FORCED) line with its [L2] entry written as [L2]') &&
    candJ2cReason === childJ2cReason &&
    sbWholeColOk === true && sbBareL2Bad === false && candAgr.SB_FORM.test('') === false,
    candJ2cReason.slice(0, 140));

  // D4: Fix 7.4 (qwen4max G2 id=57096 APPLIED: tail sync)
  const r57096 = el96.find(r => r.id === 57096);
  const g2Parsed = parseGateLine(r57096.response_line);
  const r2Line = 'RULING -- Challenger Premise 2 -- UNEXHIBITED';
  const alLine = 'APPLIED: the rule forbids me to supply the descent; the record shows no quoted row naming Mary of David\'s house while the link asserts Davidic seed through her; so Premise 2 is UNEXHIBITED and counted.';
  const raw74 = r2Line + '\nCLAIM: x\nNAMED BY: "x"\nRULE: Commitment 2 -- "x"\n' + alLine + '\n' +
    'RULING -- Challenger Premise 3 -- UNEXHIBITED\nCLAIM: y\nAPPLIED: untested; so Premise 3 is UNEXHIBITED and counted.\n' +
    'RULING -- Challenger Premise 4 -- UNDERDETERMINED\nAPPLIED: prose without old grade word; so it stands undecided.';
  const g2Its = [{ sid: 'G2', ans: g2Parsed.ans, line: r2Line, to: g2Parsed.to }];
  const fields74 = { verdict_tag: 'HELD', defense_standing: 'HELD', challenge_standing: 'HELD', conceded_links: 0, challenger_conceded_links: 2 };
  const bApp74 = baseAgr.sbApply2024('qwen4max', raw74, fields74, g2Its, rounds96);
  const cApp74 = candAgr.sbApply2024('qwen4max', raw74, fields74, g2Its, rounds96);
  const childApp74 = childAgr.sbApply2024('qwen4max', raw74, fields74, g2Its, rounds96);
  const raw74Json = JSON.stringify({ ...fields74, reasoning: raw74 }, null, 2);
  const bText74 = basePcc.cureRewrite(raw74Json, true, bApp74, 'qwen4max', {});
  const cText74 = candPcc.cureRewrite(raw74Json, true, cApp74, 'qwen4max', {});
  const jsonReason74 = s => JSON.parse(s.slice(0, s.indexOf('\n[AUDIT') >= 0 ? s.indexOf('\n[AUDIT') : s.length)).reasoning;
  const bRsn74 = jsonReason74(bText74);
  const cRsn74 = jsonReason74(cText74);
  check('D4-Fix7.4-AppliedSync', 'Fix 7.4 syncs qwen4max G2 APPLIED: tail ("so Premise 2 is UNEXHIBITED and counted" -> "so UNDERDETERMINED...") on Main+Child, leaves untouched cards & non-grade tails unchanged',
    bRsn74.includes('; so Premise 2 is UNEXHIBITED and counted.') &&
    !cRsn74.includes('; so Premise 2 is UNEXHIBITED and counted.') &&
    cRsn74.includes('; so UNDERDETERMINED at its collision D1 vs C2, not counted.') &&
    cRsn74.includes('APPLIED: untested; so Premise 3 is UNEXHIBITED and counted.') &&
    cRsn74.includes('so it stands undecided.') &&
    cText74.includes('[AUDIT v27: SUPERSEDED LINE') &&
    childApp74.rp.length === cApp74.rp.length,
    JSON.stringify({ baseRp: bApp74.rp.length, candRp: cApp74.rp.length }));

  // =========================================================================
  console.log('\n=== (E) Carried Multi-Run Non-Regression (43279, 43262, 43236, 43103) ===');
  // =========================================================================
  // 43279
  const ad79 = path.join(ROOT, 'inputs/audit_43279');
  const el79 = JSON.parse(fs.readFileSync(path.join(ad79, 'enforcer_log.json'), 'utf8'));
  const jQwen79 = fs.readFileSync(path.join(ad79, 'judge_1287_qwen4max.md'), 'utf8');
  const jSol79 = fs.readFileSync(path.join(ad79, 'judge_1288_sol.md'), 'utf8');
  const jSol62_79 = fs.readFileSync(path.join(ad79, 'judge_1289_sol62.md'), 'utf8');
  const syn79 = fs.readFileSync(path.join(ad79, 'synthesis.md'), 'utf8');
  const r79 = {
    CR1: fs.readFileSync(path.join(ad79, 'round_01_defender_cr1.md'), 'utf8'),
    DR1: fs.readFileSync(path.join(ad79, 'round_01_challenger_dr1.md'), 'utf8'),
    CR2: fs.readFileSync(path.join(ad79, 'round_02_defender_cr2.md'), 'utf8'),
    DR2: fs.readFileSync(path.join(ad79, 'round_02_challenger_dr2.md'), 'utf8'),
    CR3: fs.readFileSync(path.join(ad79, 'round_03_defender_link_engine_r3.md'), 'utf8'),
    DR3: fs.readFileSync(path.join(ad79, 'round_03_challenger_link_challenger_r3.md'), 'utf8'),
    CR4: fs.readFileSync(path.join(ad79, 'round_04_defender_dr4.md'), 'utf8'),
    DR4: fs.readFileSync(path.join(ad79, 'round_04_challenger_cr4.md'), 'utf8'),
  };
  const extVQ = rs => { const o = [], rx = /\b(?:[1-3] )?[A-Z][a-z]+(?: of [A-Z][a-z]+)? \d{1,3}:\d{1,3}[^"\n]{0,25}"([^"\n]{6,400})"/g; for (const t of rs) { let m; while ((m = rx.exec(t))) o.push(m[1]); } return o; };
  const m79 = {
    'Cited Verses': [
      { book: 'Genesis', chapter: 4, verse: 25, text: 'And Adam knew his wife again; and she bare a son, and called his name Seth: For God, [said she], hath appointed me another seed instead of Abel, whom Cain slew.' },
      { book: 'Romans', chapter: 1, verse: 3, text: 'Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;' },
      { book: 'Galatians', chapter: 4, verse: 4, text: 'But when the fulness of the time was come, God sent forth his Son, made of a woman, made under the law,' },
      { book: 'Matthew', chapter: 1, verse: 18, text: 'Now the birth of Jesus Christ was on this wise: When as his mother Mary was espoused to Joseph, before they came together, she was found with child of the Holy Ghost.' },
      { book: 'Luke', chapter: 1, verse: 27, text: 'To a virgin espoused to a man whose name was Joseph, of the house of David; and the virgin\'s name was Mary.' },
      { book: 'Luke', chapter: 1, verse: 35, text: 'And the angel answered and said unto her, The Holy Ghost shall come upon thee, and the power of the Highest shall overshadow thee: therefore also that holy thing which shall be born of thee shall be called the Son of God.' },
      { book: 'Luke', chapter: 3, verse: 23, text: 'And Jesus himself began to be about thirty years of age, being (as was supposed) the son of Joseph, which was the son of Heli,' },
    ],
    'L2 Words': [
      { book: 'Romans', chapter: 1, verse: 3, word: 'sperma', strongs_number: 'G4690' },
      { book: 'Luke', chapter: 1, verse: 35, word: 'eperchomai', strongs_number: 'G1904' },
    ],
    'L2 Lexicon': [
      { strongs_number: 'G4690', kjv_definition: 'seed', strongs_definition: 'something sown, i.e. seed (including the male "sperm"); by implication, offspring', word: 'sperma' },
      { strongs_number: 'G1904', kjv_definition: 'come upon', strongs_definition: 'to supervene, i.e. arrive, occur, impend, attack, (figuratively) influence', word: 'eperchomai' },
    ],
    'Assume Check Record': [{ acx: { m524: true, vq: { DEFENDER: extVQ([r79.CR1, r79.CR2, r79.CR3, r79.CR4]), CHALLENGER: extVQ([r79.DR1, r79.DR2, r79.DR3, r79.DR4]) }, facts: [{ side: 'CHALLENGER', n: 1, k: 3, fact: 'Mary was the source of Davidic sperma', both_not_stated: true, r2: false }] } }],
    'Init Seats': [{ run_token: 'ODV1-43279', dry: false }],
    'Panel Build': [{ judges: [] }],
    'Panel Cure Check': [{ bodies: [], alt_needed: false }],
    'Send Back Record': [{ bodies: [], alt_needed: false, sb_items: [] }],
    'R2 Alt Send Back Record': [{ bodies: [], alt_needed: false, sb_items: [] }],
    'R2 Alt Seated': [{}],
    'R2 Alt Gate Build': [{ gate_skip: false, items: [], idx: 0, seat: 's1', msg: '' }],
    'Gate Build': [{ gate_skip: false, items: [], idx: 0, seat: 's1', msg: '' }],
    'Gate Call openrouter': [{ choices: [{ message: { content: '' } }] }],
    'Regrade Load': [{}],
    'Panel Payloads': [{ bodies: [], summary: [] }],
    'Reserve Build': [{ bodies: [] }],
    'QR Merge': [{ qr_ok: true, answers: [] }],
    'L2 Count Plan': [{}],
    'Enforcer Record': [{}],
    'Judge Enforcer Build': [{}],
    'Panel Judge 1 openrouter': [{}],
    'Panel Judge 2 openrouter': [{}],
    'Panel Judge 3 openrouter': [{}],
    'Panel Reserve openrouter': [{}],
    'Panel Cure Call 1 openrouter': [{}],
    'Panel Cure Call 2 openrouter': [{}],
    'Panel Cure Call 3 openrouter': [{}],
    'Final Output': [{}],
  };
  const cGate79 = loadRebuiltHelpers(candLib, 'Gate Record', 'const ANS359_STOP=', '{__RL,kfLines,sbApply2024,gateCure2024,acx531Cure,lyr2024,UND,ECL}', m79);
  const cChildGate79 = loadRebuiltHelpers(childLibParts, 'R2 Alt Gate Record', 'const ANS359_STOP=', '{__RL,kfLines,acx531Cure}', m79);

  // 6.1 pkgGCC on qwen4max & sol62 (2->0), 6.2 sol S15, 6.3 sonnet R2, 6.5 64/64, 6.6 Build Save Body (S-D)
  const runGcc = (lp, mk) => {
    const f = C.rebuild(lp.lines, lp.map[mk]);
    const gub = f.slice(f.indexOf('const __gub='), f.indexOf('\n', f.indexOf('const __gub=')));
    const gcc = f.slice(f.indexOf('const __offR=res.filter'), f.indexOf('/* pkgGCC rev 3'));
    return new Function('PASS', 'g', 'p', 'res', 'C', 'LG', gub + '\nconst u=C?Math.max(0,C.uncured-(LG?LG.off:0)):0;if(u>0){p.drv_uncured=(p.drv_uncured||0)+u;} ' + gcc + '\nreturn p.drv_uncured;').bind(null, { sb_items: [] });
  };
  const rowSolS15 = el79.find(e => e.seat === 'sol' && e.rule === 'E-ASSUME' && e.item.includes('FACT 3') && e.response_line);
  const acx79 = cGate79.acx531Cure({ sid: 'S15', rule: 'E-ASSUME', item: rowSolS15.item, line: rowSolS15.flagged_line, acx: { side: 'CHALLENGER', n: 1, k: 3, fact: 'Mary was the source of Davidic sperma', r2: false } }, parseSenbackLine(rowSolS15.response_line));
  const sonKf79 = [56514, 56515, 56516].map(id => cChildGate79.kfLines(parseGateLine(el79.find(e => e.id === id).response_line).why, r79).items.length);
  const sol64 = String(JSON.parse(jSol79.slice(jSol79.indexOf('{'), jSol79.lastIndexOf('}') + 1)).reasoning || '').split('\n').map(l => l.trim()).filter(l => /^ANSWER CHECK:/.test(l) && !/--\s*NOT A COUNTED WITNESS\b/i.test(l));
  const jebFull = C.rebuild(candLib.lines, candLib.map['Judge Enforcer Build']);
  const ac79 = new Function('RegExp', jebFull.slice(jebFull.indexOf('const AC='), jebFull.indexOf('return m;};') + 'return m;};'.length) + '\nreturn {AC,__ac2};')(RegExp);
  const bsbLines79 = candMainWf.nodes.find(n => n.name === 'Build Save Body').parameters.jsCode.split('\n');
  const sdIdx = bsbLines79.findIndex(l => l.includes('the synthesis says the guards bind both seats'));
  if (sdIdx < 0) throw new Error('Build Save Body (S-D) block not found');
  const sdLines = bsbLines79.slice(sdIdx, sdIdx + 2).join('\n');
  const sdFn = new Function('RegExp', 'return (txt)=>{const SL=String(txt||"").split("\\n");const SX=[];const cut=x=>String(x).slice(0,80);' + sdLines + 'return SX;};')(RegExp);
  check('E1-43279-Reg', 'Run 43279 Rev 6 non-regression (pkgGCC 2->0, acx S15 CURED, sonnet Child R2 quoteAt 0 errs, AC 64/64, Build Save Body (S-D) 0 on syn)',
    runGcc(candLib, 'Gate Record')({ seat: 'qwen4max' }, { verdict_raw: jQwen79, drv_uncured: 2 }, [{ gid: 'G1', cured: true, ans: 'CHANGE', why: 'the gate change was applied', src: 'E-APPLY S20' }, { gid: 'G2', cured: true, ans: 'CHANGE', why: 'the gate change was applied', src: 'E-APPLY S21' }], { uncured: 0 }, null) === 0 &&
    runGcc(childLibParts, 'R2 Alt Gate Record')({ seat: 'sol62' }, { verdict_raw: jSol62_79, drv_uncured: 2 }, [{ gid: 'G2', cured: true, ans: 'CHANGE', why: 'the gate change was applied', src: 'E-APPLY S19' }, { gid: 'G3', cured: true, ans: 'CHANGE', why: 'the gate change was applied', src: 'E-APPLY S20' }], { uncured: 0 }, null) === 0 &&
    acx79.status === 'CURED' && sonKf79.every(n => n === 0) &&
    sol64.filter(l => l.match(ac79.AC) || ac79.__ac2(l)).length === 64 &&
    sdFn(syn79).length === 0);

  // 43262 & 43236 & 43103
  const sb36 = JSON.parse(fs.readFileSync(path.join(ROOT, 'inputs/audit_43236/enforcer_disagrees_and_sendbacks.json'), 'utf8'));
  const r55654 = sb36.find(r => r.id === 55654);
  const cSB = { ...cGate79, ...loadRebuiltHelpers(candLib, 'Send Back Build', 'return {rounds,pressed,graded,missing,undOk', '{LAY,L2C,ECL}', m79, 'iife_end') };
  const c55654 = cSB.UND.cure({ rule: 'E-HOLD', item: 'COLLISION D1 vs C1', line: r55654.flagged_line }, parseSenbackLine(r55654.response_line), { rows: m79['Cited Verses'], ow: m79['L2 Words'], lex: m79['L2 Lexicon'], R: { CR3: '[CR3] "the Davidic promise requires Christ\'s flesh to proceed as biological seed"', DR3: '[DR3] "locating the promise in David\'s line ... and holds with seed made of the woman"' } });
  const cStand62 = cSB.sbApply2024('sol62', 'D1 vs C1 (Romans 1:3): STANDS\nCONCEDED LINKS: 5 -- Premise 1 is spared\nDEFENSE STANDING: COLLAPSED -- L=6 c=5', { verdict_tag: 'BROKEN', defense_standing: 'COLLAPSED', conceded_links: 5, challenge_standing: 'PROP-DEPENDENT', challenger_conceded_links: 3 }, [{ sid: 'S1', ans: 'CHANGE', line: 'CONCEDED LINKS: 5 -- Premise 1 is spared', to: 'CONCEDED LINKS: 3 -- Premises 1, 2 and 5 are spared' }], {});
  const saCand = runCodeNodeSync(candMainWf.nodes.find(n => n.name === 'Second Alternate?').parameters.jsCode, {
    $nodes: {
      'Gate Record': [{ bodies: [], alt_needed: true }],
      'Init Seats': [{ dry: false, run_token: 'ODV1-42528-dqwbcshc' }],
      'Resolve Seats': [{ debaters: [{ model: 'google/gemini', family: 'google' }], alternates: [{ seat: 'glm', api_model: 'z-ai/glm-5.3', family: 'zai' }] }],
    },
    input: [{ alternates_seated: [], alternates_tried: [{ removed_seat: 'qwen4max', alternate: 'glm', api_model: 'z-ai/glm-5.3', result: 'NOT SEATED', why: 'finish_reason length; seat "glm" returned no JSON' }], __a379: { passes: [] } }],
    shCode: candSh,
  })[0].json.a2r;

  const r5j = JSON.parse(fs.readFileSync(path.join(ROOT, 'inputs/runs_5_judgments.json'), 'utf8')).filter(r => r.run_token === 'ODV1-43103-gkg7el4e');
  const r5e = JSON.parse(fs.readFileSync(path.join(ROOT, 'inputs/runs_5_enforcer_log.json'), 'utf8')).filter(r => r.run_token === 'ODV1-43103-gkg7el4e');
  let eclErr43103 = 0;
  for (const er of r5e.filter(r => r.kind === 'send_back' && r.flagged_line)) {
    try { cSB.ECL.check(er.flagged_line, { rows: [], ow: [], lex: [] }); } catch (e) { eclErr43103++; }
  }
  const bodies43103 = r5j.map(r => JSON.stringify({ payload: { judge_seat: r.judge_seat, verdict_raw: String(r.verdict_raw || '').split('\n').filter(l => !/^\[AUDIT v59:/i.test(l.trim())).join('\n'), drv_uncured: r.drv_uncured || 0 } }));
  const drv43103 = Object.fromEntries((cGate79.lyr2024(bodies43103, [], null, { rows: [], ow: [], lex: [] }) || []).map(x => { const p = JSON.parse(x).payload; return [p.judge_seat, p.drv_uncured]; }));

  check('E2-43262-43236-43103-Reg', '43236 (55654 CURED), 43262 (2*n>L PROP-DEPENDENT & Second Alternate? length skip), 43103 (0/401 ECL err, lyr2024 drv untouched) parity',
    c55654.status === 'CURED' && cStand62.fields.defense_standing === 'PROP-DEPENDENT' && saCand.retry.length === 0 &&
    r5j.length === 3 && r5e.length === 401 && eclErr43103 === 0 &&
    r5j.every(r => drv43103[r.judge_seat] === undefined || drv43103[r.judge_seat] === r.drv_uncured),
    JSON.stringify({ c55654: c55654.status, cStand62: cStand62.fields.defense_standing, saRetry: saCand.retry.length, eclErr43103 }));

  console.log('\nArtifact ledger:', JSON.stringify(ledger, null, 2));
  console.log('\nSUMMARY: passed=' + passed + ' failed=' + failed);
  if (failed > 0) process.exit(1);
}

main().catch(e => { console.error(e); process.exit(1); });
