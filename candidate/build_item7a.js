#!/usr/bin/env node
'use strict';
/**
 * candidate/build_item7a.js
 *
 * Local staging build for ITEM-7A-PARALLEL on top of live Rev 6 / Child:
 *   7a-1: Remove options.batching (batchSize:1, batchInterval:0) on 7 Main + 3 Child Enforcer HTTP nodes.
 *   7a-2: Same-route concurrent D+C Question Round batching across the 8 inline QR Answer/Follow Build/Done nodes,
 *         with automatic legacy sequential fallback when routes differ or edge mismatches occur.
 *
 * Strictly local staging only: writes ONLY candidate/ Item 7a artifacts and scratch_tmp/ unpack dirs.
 * Zero Shared Library changes, zero new/deleted nodes, zero connection changes, zero live n8n/DB writes.
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const C = require(path.join(ROOT, 'tools', 'libcore'));
const { unpack } = require(path.join(ROOT, 'tools', 'unpack_lib'));

const BASE_MAIN = path.join(ROOT, 'live_snapshots', 'wf_main_rev6_readback.json');
const BASE_CHILD = path.join(ROOT, 'live_snapshots', 'wf_child_pkgB_readback.json');
const CAND_MAIN = path.join(ROOT, 'candidate', 'wf_main_item7a_candidate.json');
const CAND_CHILD = path.join(ROOT, 'candidate', 'wf_child_item7a_candidate.json');
const REVERT_OUT = path.join(ROOT, 'candidate', 'revert_item7a.json');
const TMP_UNPACK_MAIN = path.join(ROOT, 'scratch_tmp', 'unpack_main_item7a');
const TMP_UNPACK_CHILD = path.join(ROOT, 'scratch_tmp', 'unpack_child_item7a');

const HTTP_BATCH_TARGETS_MAIN = [
  'Alt Judge Enforcer Call openrouter',
  'Judge Enforcer Retry Call openrouter',
  'Alt Judge Enforcer Retry Call openrouter',
  'Enforcer Retry Call openrouter',
  'Enforcer Resend Call openrouter',
  'Judge Enforcer Resend Call openrouter',
  'Alt Judge Enforcer Resend Call openrouter',
];

const HTTP_BATCH_TARGETS_CHILD = [
  'R2 Alt Judge Enforcer Call openrouter',
  'R2 Alt Judge Enforcer Retry Call openrouter',
  'R2 Alt Judge Enforcer Resend Call openrouter',
];

const QR_PASS_SPECS = [
  {
    name: 'Answer',
    src: 'QR Final',
    dBuild: 'QR Answer D Build',
    dOr: 'QR Answer',
    dAn: 'QR Answer D anthropic',
    dDone: 'QR Answer D Done',
    cBuild: 'QR Answer C Build',
    cDone: 'QR Answer C Done',
  },
  {
    name: 'Follow',
    src: 'QR Follow Final',
    dBuild: 'QR Follow D Build',
    dOr: 'QR Follow D openrouter',
    dAn: 'QR Follow D anthropic',
    dDone: 'QR Follow D Done',
    cBuild: 'QR Follow C Build',
    cDone: 'QR Follow C Done',
  },
];

function countOcc(haystack, needle) {
  let c = 0;
  let i = -1;
  while ((i = haystack.indexOf(needle, i + 1)) >= 0) c++;
  return c;
}

function replaceOnce(str, find, repl, label) {
  const c = countOcc(str, find);
  if (c !== 1) throw new Error(label + ': expected 1 occurrence, got ' + c + ' for: ' + find.slice(0, 100));
  return str.replace(find, repl);
}

function stripBatching(wf, expectedNames, label) {
  const actual = wf.nodes
    .filter(n => n.parameters && n.parameters.options && n.parameters.options.batching)
    .map(n => n.name)
    .sort();
  const expected = expectedNames.slice().sort();
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    throw new Error(label + ' batching node set mismatch: actual=' + JSON.stringify(actual) + ' expected=' + JSON.stringify(expected));
  }
  const ledger = [];
  for (const name of expectedNames) {
    const n = wf.nodes.find(x => x.name === name);
    if (!n || n.type !== 'n8n-nodes-base.httpRequest') {
      throw new Error(label + ': target is not httpRequest: ' + name);
    }
    const baseOpts = JSON.parse(JSON.stringify(n.parameters.options));
    const batchingStr = JSON.stringify(baseOpts.batching);
    if (batchingStr !== '{"batch":{"batchSize":1,"batchInterval":0}}') {
      throw new Error(label + ': unexpected batching on ' + name + ': ' + batchingStr);
    }
    delete n.parameters.options.batching;
    ledger.push({
      node: n.name,
      id: n.id,
      base_options_sha256: C.sha256hex(JSON.stringify(baseOpts)),
      cand_options_sha256: C.sha256hex(JSON.stringify(n.parameters.options)),
      base_batching: baseOpts.batching,
      base_options: baseOpts,
      cand_options: JSON.parse(JSON.stringify(n.parameters.options)),
    });
  }
  return ledger;
}

function patchQrPass(wf, spec) {
  const edits = [
    {
      node: spec.dBuild,
      find: "return D.map(x=>({json:{route:r,side:'defender',k:x.k,body:x.q.body}}));",
      repl: "const C=[];Q.forEach((q,k)=>{if(q.side==='challenger')C.push({q,k});});const rc=C.length?C[0].q.route:null;const batch=C.length>0&&rc===r&&!C.some(x=>x.q.route!==rc);const dItems=D.map(x=>({json:{route:r,side:'defender',k:x.k,...(batch?{batch:true}:{}),body:x.q.body}}));return batch?dItems.concat(C.map(x=>({json:{route:r,side:'challenger',k:x.k,batch:true,body:x.q.body}}))):dItems;",
    },
    {
      node: spec.dDone,
      find: "return [{json:{side:'defender',route:B[0].route,answers:B.map((b,i)=>({k:b.k,raw:R[i]||null}))}}];",
      repl: "if(B[0].batch===true)return [{json:{side:'defender',route:B[0].route,answers:B.reduce((a,b,i)=>{if(b.side!=='challenger')a.push({k:b.k,raw:R[i]||null});return a;},[])}}];return [{json:{side:'defender',route:B[0].route,answers:B.map((b,i)=>({k:b.k,raw:R[i]||null}))}}];",
    },
    {
      node: spec.cBuild,
      find: "const Q=$('" + spec.src + "').all().map(x=>x.json);const sk=qrSkipOf(Q);if(sk)return [{json:{route:'skip',side:'challenger',why:sk}}];",
      repl: "let __DB=[];try{__DB=$('" + spec.dBuild + "').all().map(x=>x.json);}catch(e){__DB=[];}if(__DB.length&&__DB[0].batch===true&&(__DB[0].route==='openrouter'||__DB[0].route==='anthropic')){let __R=null;try{const __hn=__DB[0].route==='openrouter'?$('" + spec.dOr + "'):$('" + spec.dAn + "');if(__hn&&__hn.isExecuted)__R=__hn.all().map(x=>x.json);}catch(e){__R=null;}if(Array.isArray(__R)&&__R.length===__DB.length){const __ca=__DB.reduce((a,b,i)=>{if(b.side==='challenger')a.push({k:b.k,raw:__R[i]||null});return a;},[]);return [{json:{route:'skip',side:'challenger',why:'batched in " + spec.dBuild + "',precomputed:true,c_route:__DB[0].route,answers:__ca}}];}}const Q=$('" + spec.src + "').all().map(x=>x.json);const sk=qrSkipOf(Q);if(sk)return [{json:{route:'skip',side:'challenger',why:sk}}];",
    },
    {
      node: spec.cDone,
      find: "if(!B.length||B[0].route==='skip')return [{json:{side:'challenger',answers:[],skip:(B[0]&&B[0].why)||'skipped'}}];",
      repl: "if(B.length===1&&B[0].precomputed===true&&Array.isArray(B[0].answers))return [{json:{side:'challenger',route:B[0].c_route,answers:B[0].answers}}];if(!B.length||B[0].route==='skip')return [{json:{side:'challenger',answers:[],skip:(B[0]&&B[0].why)||'skipped'}}];",
    },
  ];
  for (const e of edits) {
    const n = wf.nodes.find(x => x.name === e.node);
    if (!n || n.type !== 'n8n-nodes-base.code') throw new Error('missing QR Code node: ' + e.node);
    if (C.isStub(n.parameters.jsCode)) throw new Error('unexpected stub on QR node: ' + e.node);
    const updated = replaceOnce(n.parameters.jsCode, e.find, e.repl, spec.name + '/' + e.node);
    const compileErr = C.compileCheck(updated, e.node);
    if (compileErr) throw new Error('compileCheck failed on ' + e.node + ': ' + compileErr);
    if (/\r|\u2014/.test(e.repl)) throw new Error('forbidden char in replacement for ' + e.node);
    n.parameters.jsCode = updated;
  }
}

function collectCodeDiffs(baseWf, candWf) {
  const out = [];
  for (const bn of baseWf.nodes) {
    const cn = candWf.nodes.find(x => x.name === bn.name);
    const bj = bn.parameters && bn.parameters.jsCode;
    const cj = cn && cn.parameters && cn.parameters.jsCode;
    if (bj !== cj) {
      out.push({
        node: bn.name,
        id: bn.id,
        base_sha256: C.sha256hex(bj || ''),
        cand_sha256: C.sha256hex(cj || ''),
        base_len: (bj || '').length,
        cand_len: (cj || '').length,
        base_jsCode: bj,
        cand_jsCode: cj,
      });
    }
  }
  return out;
}

function main() {
  const baseMainRaw = fs.readFileSync(BASE_MAIN, 'utf8');
  const baseChildRaw = fs.readFileSync(BASE_CHILD, 'utf8');
  const baseMainObj = C.loadWorkflow(baseMainRaw);
  const candMainObj = C.loadWorkflow(baseMainRaw);
  const baseChildObj = C.loadWorkflow(baseChildRaw);
  const candChildObj = C.loadWorkflow(baseChildRaw);

  const baseMainWf = baseMainObj.wf;
  const candMainWf = candMainObj.wf;
  const baseChildWf = baseChildObj.wf;
  const candChildWf = candChildObj.wf;

  if (baseMainWf.nodes.length !== 431) throw new Error('Expected 431 Main nodes, got ' + baseMainWf.nodes.length);
  if (baseChildWf.nodes.length !== 155) throw new Error('Expected 155 Child nodes, got ' + baseChildWf.nodes.length);

  // 1. 7a-1: Strip options.batching on 7 Main + 3 Child Enforcer HTTP nodes
  const mainHttpLedger = stripBatching(candMainWf, HTTP_BATCH_TARGETS_MAIN, 'Main');
  const childHttpLedger = stripBatching(candChildWf, HTTP_BATCH_TARGETS_CHILD, 'Child');

  // 2. 7a-2: Patch the 8 inline QR Answer/Follow D/C Build/Done nodes
  for (const spec of QR_PASS_SPECS) patchQrPass(candMainWf, spec);

  // 3. Structural invariants before writing
  const baseLib = C.splitLib(baseMainWf.nodes.find(n => n.name === 'Shared Library').parameters.jsCode);
  const candLib = C.splitLib(candMainWf.nodes.find(n => n.name === 'Shared Library').parameters.jsCode);
  if (C.libSha16(candLib.lines) !== '1962e6068cf1a507' || C.mapSha16(candLib.map, 'engine') !== 'd7189ab53c76b069') {
    throw new Error('Shared Library hash mismatch after Item 7a build');
  }
  if (C.sha256hex(JSON.stringify(baseLib)) !== C.sha256hex(JSON.stringify(candLib))) {
    throw new Error('Shared Library unexpectedly modified');
  }
  if (JSON.stringify(baseMainWf.connections) !== JSON.stringify(candMainWf.connections)) {
    throw new Error('Main connections unexpectedly modified');
  }
  if (JSON.stringify(baseChildWf.connections) !== JSON.stringify(candChildWf.connections)) {
    throw new Error('Child connections unexpectedly modified');
  }

  // Write candidate workflow files (preserve wrapper + ASCII-safe compact single-line JSON matching n8n readback format)
  const toAsciiJson = obj => JSON.stringify(obj).replace(/[\u0080-\uffff]/g, ch => '\\u' + ch.charCodeAt(0).toString(16).padStart(4, '0'));
  const candMainPayload = candMainObj.wrapper ? { ...candMainObj.wrapper, workflow: candMainWf } : candMainWf;
  const candChildPayload = candChildObj.wrapper ? { ...candChildObj.wrapper, workflow: candChildWf } : candChildWf;
  const candMainText = toAsciiJson(candMainPayload);
  const candChildText = toAsciiJson(candChildPayload);
  fs.writeFileSync(CAND_MAIN, candMainText);
  fs.writeFileSync(CAND_CHILD, candChildText);

  // Unpack verification (V1..V5)
  fs.rmSync(TMP_UNPACK_MAIN, { recursive: true, force: true });
  fs.rmSync(TMP_UNPACK_CHILD, { recursive: true, force: true });
  const vmUnpack = unpack(CAND_MAIN, TMP_UNPACK_MAIN);
  const vcUnpack = unpack(CAND_CHILD, TMP_UNPACK_CHILD, { libFrom: CAND_MAIN });
  if (!vmUnpack.report.ok) throw new Error('Main unpack check failed: ' + JSON.stringify(vmUnpack.report.failures));
  if (!vcUnpack.report.ok) throw new Error('Child unpack check failed: ' + JSON.stringify(vcUnpack.report.failures));
  for (const [label, rep] of [['Main', vmUnpack.report], ['Child', vcUnpack.report]]) {
    for (const [k, v] of Object.entries(rep.checks || {})) {
      if (!v) throw new Error(label + ' unpack check false: ' + k);
    }
  }

  const mainCodeLedger = collectCodeDiffs(baseMainWf, candMainWf);
  const childCodeLedger = collectCodeDiffs(baseChildWf, candChildWf);
  if (mainCodeLedger.length !== 8) throw new Error('Expected 8 changed Main Code nodes, got ' + mainCodeLedger.length);
  if (childCodeLedger.length !== 0) throw new Error('Expected 0 changed Child Code nodes, got ' + childCodeLedger.length);

  // ASK 445 revert bundle (restores both Code jsCode and HTTP options.batching)
  const revertObj = {
    package: 'ITEM-7A-PARALLEL',
    note: 'ASK 445 revert: restore base_options (with options.batching) on 7 Main HTTP nodes + 3 Child HTTP nodes and restore base_jsCode on 8 Main QR Code nodes in one write per workflow. Verify sha256 matches base_sha256.',
    main: {
      workflow: baseMainWf.id,
      name: baseMainWf.name,
      versionId: baseMainWf.versionId,
      base_file: path.resolve(BASE_MAIN),
      base_file_sha256: C.sha256hex(baseMainRaw),
      cand_file: path.resolve(CAND_MAIN),
      cand_file_sha256: C.sha256hex(candMainText),
      http_batching_nodes: mainHttpLedger,
      nodes: mainCodeLedger,
      added_nodes_to_remove: [],
      connections: [],
    },
    child: {
      workflow: baseChildWf.id,
      name: baseChildWf.name,
      versionId: baseChildWf.versionId,
      base_file: path.resolve(BASE_CHILD),
      base_file_sha256: C.sha256hex(baseChildRaw),
      cand_file: path.resolve(CAND_CHILD),
      cand_file_sha256: C.sha256hex(candChildText),
      http_batching_nodes: childHttpLedger,
      nodes: childCodeLedger,
      added_nodes_to_remove: [],
      connections: [],
    },
  };
  const revertText = JSON.stringify(revertObj, null, 1);
  if (/\r|\u2014/.test(revertText)) throw new Error('forbidden char in revert_item7a.json');
  fs.writeFileSync(REVERT_OUT, revertText);

  console.log(JSON.stringify({
    ok: true,
    package: 'ITEM-7A-PARALLEL',
    cand_main: CAND_MAIN,
    cand_child: CAND_CHILD,
    revert: REVERT_OUT,
    main_nodes: candMainWf.nodes.length,
    child_nodes: candChildWf.nodes.length,
    main_lib_sha16: vmUnpack.report.lib_sha16,
    main_map_sha16_engine: vmUnpack.report.map_sha16_engine,
    child_lib_from_sha16: vcUnpack.report.lib_from_sha16,
    child_map_sha16_engine: vcUnpack.report.lib_from_map_sha16_engine,
    main_http_unbatched: mainHttpLedger.map(x => x.node),
    child_http_unbatched: childHttpLedger.map(x => x.node),
    main_changed_qr_nodes: mainCodeLedger.map(x => x.node),
    main_checks: vmUnpack.report.checks,
    child_checks: vcUnpack.report.checks,
  }, null, 2));
}

main();
