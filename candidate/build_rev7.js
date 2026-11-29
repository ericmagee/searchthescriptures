#!/usr/bin/env node
'use strict';
/**
 * candidate/build_rev7.js
 *
 * Builds local staging package REV7-43296-ITEM7A on top of clean live Rev 6 / Child readbacks:
 *   1. ITEM-7A-PARALLEL (PASS #182):
 *      - 7a-1: Remove options.batching (batchSize:1, batchInterval:0) on 7 Main + 3 Child HTTP v4.3 nodes.
 *      - 7a-2: In-place same-route D+C Question Round concurrent batching across 8 inline QR Code nodes.
 *   2. Run 43296 Surgical Shared Library Fixes (via tools/repack_lib.js):
 *      - Fix 7.1: LIB[1024] kvSegments + LIB[1158-1159] K-V restated cure (sol id=56728).
 *      - Fix 7.2: LIB[1682] pkgVP1B best-match MEANS window scoring + LIB[1405,1408,1413,1450] sbApply2024 __prevTo (chatgpt G5/G6, qwen4max G3).
 *      - Fix 7.3: LIB[3564] J2C.reason whole-line cure prompt (sol62 S29..S35 E-L2G).
 *      - Fix 7.4: LIB[1477] 6.4e-6 APPLIED: tail sync allowing Premise/Link prefix (qwen4max G2 id=57096).
 *
 * Strictly local staging only: writes ONLY candidate/ rev7 files + scratch_tmp/ build files.
 * Zero edits to frozen Rev 6 / item7a / phase3_4layer files; zero live n8n or Supabase DB writes.
 */

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
const C = require(path.join(ROOT, 'tools', 'libcore'));
const { unpack } = require(path.join(ROOT, 'tools', 'unpack_lib'));

const BASE_MAIN = path.join(ROOT, 'live_snapshots', 'wf_main_rev6_readback.json');
const BASE_CHILD = path.join(ROOT, 'live_snapshots', 'wf_child_pkgB_readback.json');
const CAND_MAIN = path.join(ROOT, 'candidate', 'wf_main_rev7_candidate.json');
const CAND_CHILD = path.join(ROOT, 'candidate', 'wf_child_rev7_candidate.json');
const REVERT_OUT = path.join(ROOT, 'candidate', 'revert_rev7.json');

const TMP_DIR = path.join(ROOT, 'scratch_tmp', 'rev7_build');
const TMP_MAIN_UNBATCHED = path.join(TMP_DIR, 'wf_main_unbatched.json');
const TMP_CHILD_UNBATCHED = path.join(TMP_DIR, 'wf_child_unbatched.json');
const TMP_PATCH = path.join(TMP_DIR, 'patch_rev7.json');
const TMP_MAIN_REPACKED = path.join(TMP_DIR, 'wf_main_repacked.json');
const TMP_CHILD_REPACKED = path.join(TMP_DIR, 'wf_child_repacked.json');
const TMP_UNPACK_MAIN = path.join(TMP_DIR, 'unpack_main');
const TMP_UNPACK_CHILD = path.join(TMP_DIR, 'unpack_child');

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

function assertOnce(haystack, needle, label) {
  const c = countOcc(haystack, needle);
  if (c !== 1) throw new Error(label + ': expected 1 occurrence, got ' + c + ' for: ' + needle.slice(0, 120));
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

function toAsciiJson(obj) {
  return JSON.stringify(obj).replace(/[\u0080-\uffff]/g, ch => '\\u' + ch.charCodeAt(0).toString(16).padStart(4, '0'));
}

function main() {
  fs.mkdirSync(TMP_DIR, { recursive: true });

  const baseMainRaw = fs.readFileSync(BASE_MAIN, 'utf8');
  const baseChildRaw = fs.readFileSync(BASE_CHILD, 'utf8');
  const baseMainObj = C.loadWorkflow(baseMainRaw);
  const unbatchedMainObj = C.loadWorkflow(baseMainRaw);
  const baseChildObj = C.loadWorkflow(baseChildRaw);
  const unbatchedChildObj = C.loadWorkflow(baseChildRaw);

  const baseMainWf = baseMainObj.wf;
  const unbatchedMainWf = unbatchedMainObj.wf;
  const baseChildWf = baseChildObj.wf;
  const unbatchedChildWf = unbatchedChildObj.wf;

  if (baseMainWf.nodes.length !== 431) throw new Error('Expected 431 Main nodes, got ' + baseMainWf.nodes.length);
  if (baseChildWf.nodes.length !== 155) throw new Error('Expected 155 Child nodes, got ' + baseChildWf.nodes.length);

  // Step 1: 7a-1 strip HTTP batching on 7 Main + 3 Child HTTP v4.3 nodes
  const mainHttpLedger = stripBatching(unbatchedMainWf, HTTP_BATCH_TARGETS_MAIN, 'Main');
  const childHttpLedger = stripBatching(unbatchedChildWf, HTTP_BATCH_TARGETS_CHILD, 'Child');

  fs.writeFileSync(TMP_MAIN_UNBATCHED, JSON.stringify(unbatchedMainObj.wrapper ? { ...unbatchedMainObj.wrapper, workflow: unbatchedMainWf } : unbatchedMainWf));
  fs.writeFileSync(TMP_CHILD_UNBATCHED, JSON.stringify(unbatchedChildObj.wrapper ? { ...unbatchedChildObj.wrapper, workflow: unbatchedChildWf } : unbatchedChildWf));

  // Step 2: Declarative patch ops for repack_lib.js (Fixes 7.1-7.4 + 7a-2 QR Code ops)
  const sp = C.splitLib(unbatchedMainWf.nodes.find(n => n.name === 'Shared Library').parameters.jsCode);
  const L = sp.lines;
  const ops = [];

  // Fix 7.1a: LIB[1024] kvSegments negated VOID stripping (port ASK 361 + no longer ... VOID)
  const F_71_1024 = '(?:\\b(?:not|never)\\s+(?:be\\s+|been\\s+|ruled\\s+)?VOID\\b)';
  const R_71_1024 = '(?:\\b(?:(?:not|never)\\s+(?:be\\s+|been\\s+|ruled\\s+|(?:(?!(?:only|merely|just|simply|solely|because|since|but|yet|even|if|unless|whether)\\b)[\\w\'\\u2019-]+\\s+)?(?:as|[\\w\'\\u2019-]+(?:ed|en)|held|found|shown|made|kept|left|read)\\s+(?:as\\s+)?)?|no\\s+longer\\s+(?:be\\s+|been\\s+)?(?:(?:as|[\\w\'\\u2019-]+(?:ed|en)|held|found|shown|made|kept|left|read)\\s+)?(?:as\\s+)?)VOID\\b(?!\\s+of\\b))';
  assertOnce(L[1024], F_71_1024, 'LIB[1024] 7.1a');
  ops.push({ id: 'REV7-7.1a-KVS-NEGVOID', target: 'lib', lib_index: 1024, find: F_71_1024, replace: R_71_1024, count: 1 });

  // Fix 7.1b: LIB[1158-1159] K-V cure on o.restated -- support PW_SEG ranges (Premises 1-6), T12-T14 non-bleed/negated-CONCEDED, + explicit negated VOID withdrawal
  const F_71_1158 = "if(!sg){const T=rc[0].text;const re=new RegExp('\\\\bpremises?\\\\s+(?:\\\\d+\\\\s*(?:,|and|&)\\\\s*)*'+x.premise+'\\\\b[^.;]{0,160}','i');const m=T.match(re);const seg=m?m[0]:'';";
  const R_71_1158 = "if(!sg){const T=rc[0].text;const segs=[];{const __ms=[];let __wm;PW_SEG.lastIndex=0;while((__wm=PW_SEG.exec(T)))__ms.push({i:__wm.index+__wm[1].length,own:pwOwn2024(__wm[2]),ns:pwNums2024(__wm[3])});__ms.forEach((__z,__k)=>{if((!__z.own||__z.own===x.side)&&__z.ns.includes(x.premise))segs.push(T.slice(__z.i,__k+1<__ms.length?__ms[__k+1].i:T.length).split(/[.!?]/)[0].trim());});}if(!segs.length){const re=new RegExp('\\\\bpremises?\\\\s+(?:\\\\d+\\\\s*(?:,|and|&)\\\\s*)*'+x.premise+'\\\\b[^.;]{0,160}','i');const m=T.match(re);if(m&&m[0])segs.push(m[0]);}const __uc=s=>/\\b(?:UNEXHIBITED|CONCEDED)\\b/.test(String(s).replace(/\\b(?:not|never|no\\s+longer|none|neither|no|0|zero)\\s+(?:be\\s+|been\\s+|ruled\\s+|counted\\s+as\\s+)?(?:(?:UNEXHIBITED|CONCEDED)(?:\\s+(?:or|nor|\\/)\\s+(?:UNEXHIBITED|CONCEDED))*)\\b/gi,' '));const seg=segs.find(__uc)||segs.find(s=>/\\b(?:SUPPORTED|NARROWED|SPARED|STANDS)\\b/i.test(s)&&!__uc(s))||segs.find(s=>/\\b(?:not|never|no\\s+longer)\\s+(?:(?:be|been)\\s+)?(?:(?:(?!(?:only|merely|just|simply|solely|because|since|but|yet|even|if|unless|whether)\\b)[\\w'\\u2019-]+\\s+)?(?:as|[\\w'\\u2019-]+(?:ed|en)|held|found|shown|made|kept|left|read)\\s+)?(?:as\\s+)?VOID\\b(?!\\s+of\\b)/i.test(s)&&!__uc(s))||segs[0]||'';";
  assertOnce(L[1158], F_71_1158, 'LIB[1158] 7.1b');
  ops.push({ id: 'REV7-7.1b-RESTATED-SEG', target: 'lib', lib_index: 1158, find: F_71_1158, replace: R_71_1158, count: 1 });

  const F_71_1159 = "if(/\\b(?:SUPPORTED|NARROWED|SPARED|STANDS)\\b/i.test(seg)&&!/\\b(?:UNEXHIBITED|CONCEDED)\\b/.test(seg))return res('CURED','regraded in the restated count: '+seg.slice(0,120),[rc[0].line]);";
  const R_71_1159 = "if((/\\b(?:SUPPORTED|NARROWED|SPARED|STANDS)\\b/i.test(seg)||/\\b(?:not|never|no\\s+longer)\\s+(?:(?:be|been)\\s+)?(?:(?:(?!(?:only|merely|just|simply|solely|because|since|but|yet|even|if|unless|whether)\\b)[\\w'\\u2019-]+\\s+)?(?:as|[\\w'\\u2019-]+(?:ed|en)|held|found|shown|made|kept|left|read)\\s+)?(?:as\\s+)?VOID\\b(?!\\s+of\\b)/i.test(seg))&&!__uc(seg))return res('CURED','regraded in the restated count: '+seg.slice(0,120),[rc[0].line]);";
  assertOnce(L[1159], F_71_1159, 'LIB[1159] 7.1b');
  ops.push({ id: 'REV7-7.1b-RESTATED-CURE', target: 'lib', lib_index: 1159, find: F_71_1159, replace: R_71_1159, count: 1 });

  // Fix 7.2a: LIB[1682] pkgVP1B max-window MEANS overlap scoring (exact match first, then max 6-word hits, tie/fallback keeps all)
  const F_72_1682 = "const hit=links.filter(n=>L.some(p=>p.link===n&&String(p.seg||'').split('\\n').some(x=>{let kx;try{kx=ciKeys(x.split(/--|\\u2014/)[0]);}catch(e){return false;}const t=' '+nz((x.match(/MEANS\\s*:\\s*(.*?)(?:\\s+(?:--|\\u2014)\\s+|\\s*\\|\\s*PROVEN\\b|$)/i)||[])[1])+' ';return [...K].some(k=>kx.has(k))&&rn.some(r=>t.includes(' '+r+' '));})));if(hit.length)links=hit;";
  const R_72_1682 = "const sc=links.map(n=>{let best=0;for(const p of L){if(p.link!==n)continue;for(const x of String(p.seg||'').split('\\n')){let kx;try{kx=ciKeys(x.split(/--|\\u2014/)[0]);}catch(e){continue;}if(![...K].some(k=>kx.has(k)))continue;const em=nz((x.match(/MEANS\\s*:\\s*(.*?)(?:\\s+(?:--|\\u2014)\\s+|\\s*\\|\\s*PROVEN\\b|$)/i)||[])[1]);if(!em)continue;const t=' '+em+' ';const s=em===mm?(w.length+1000):rn.filter(r=>t.includes(' '+r+' ')).length;if(s>best)best=s;}}return {n,best};});const mx=Math.max(0,...sc.map(z=>z.best));if(mx>0)links=sc.filter(z=>z.best===mx).map(z=>z.n);";
  assertOnce(L[1682], F_72_1682, 'LIB[1682] 7.2a');
  ops.push({ id: 'REV7-7.2a-VP1B-SCORE', target: 'lib', lib_index: 1682, find: F_72_1682, replace: R_72_1682, count: 1 });

  // Fix 7.2b: LIB[1405,1408,1413,1450] sbApply2024 __prevTo tracking so multi-gate targets on rewritten active lines resolve
  const F_72_1405 = 'const items=[];const map=new Map();let resTo=null;';
  const R_72_1405 = 'const items=[];const map=new Map();const __prevTo=new Map();let resTo=null;';
  assertOnce(L[1405], F_72_1405, 'LIB[1405] 7.2b');
  ops.push({ id: 'REV7-7.2b-PREVTO-INIT', target: 'lib', lib_index: 1405, find: F_72_1405, replace: R_72_1405, count: 1 });

  const F_72_1408 = 'let o=find(x.line);if(!o){const n=nrm(x.line);for(const [o2,c2] of map){if(n&&nrm(c2.to)===n){o=o2;break;}}}';
  const R_72_1408 = "let o=find(x.line);if(!o){const n=nrm(x.line);for(const [o2,c2] of map){if(n&&nrm(c2.to)===n){o=o2;break;}}if(!o&&n){const po=__prevTo.get(n);if(po&&map.has(po)&&nrm(map.get(po).to)!=='')o=po;}}";
  assertOnce(L[1408], F_72_1408, 'LIB[1408] 7.2b');
  ops.push({ id: 'REV7-7.2b-PREVTO-FORCED', target: 'lib', lib_index: 1408, find: F_72_1408, replace: R_72_1408, count: 1 });

  assertOnce(L[1413], F_72_1408, 'LIB[1413] 7.2b');
  ops.push({ id: 'REV7-7.2b-PREVTO-FIND', target: 'lib', lib_index: 1413, find: F_72_1408, replace: R_72_1408, count: 1 });

  const F_72_1450 = "for(const o2 of [...new Set([o].concat(same))]){const p=map.get(o2);map.set(o2,{sid:x.sid,to:(__fk&&o2===o)?'':to,over:p&&p.sid!==x.sid?(p.over||[]).concat(p.sid):(p?p.over:[])});}";
  const R_72_1450 = "for(const o2 of [...new Set([o].concat(same))]){const p=map.get(o2);if(p&&p.to&&nrm(p.to)!=='')__prevTo.set(nrm(p.to),o2);map.set(o2,{sid:x.sid,to:(__fk&&o2===o)?'':to,over:p&&p.sid!==x.sid?(p.over||[]).concat(p.sid):(p?p.over:[])});}";
  assertOnce(L[1450], F_72_1450, 'LIB[1450] 7.2b');
  ops.push({ id: 'REV7-7.2b-PREVTO-SET', target: 'lib', lib_index: 1450, find: F_72_1450, replace: R_72_1450, count: 1 });

  // Fix 7.3: LIB[3564] J2C.reason whole collision (or FORCED) line instruction
  const F_73_3564 = 'Write the entry as [L2] <word> (<Strong\\\'s number>): "<the gloss as a side quoted it, word for word>" [<round>]. CHANGE the entry, or KEEP your line and give the quoted gloss and its round.';
  const R_73_3564 = 'CHANGE the whole collision (or FORCED) line with its [L2] entry written as [L2] <word> (<Strong\\\'s number>): "<the gloss as a side quoted it, word for word>" [<round>], or KEEP your line and give the quoted gloss and its round.';
  assertOnce(L[3564], F_73_3564, 'LIB[3564] 7.3');
  ops.push({ id: 'REV7-7.3-J2C-REASON', target: 'lib', lib_index: 3564, find: F_73_3564, replace: R_73_3564, count: 1 });

  // Fix 7.4: LIB[1477] 6.4e-6 APPLIED: tail sync allowing Premise/Link N is/are/was/were/remains/stands prefix
  const F_74_1477 = '/;\\s*so\\s+(?:UNEXHIBITED|CONCEDED|WITHDRAWN|VOID|SPARED|SUPPORTED|DEFENDER LINK BROKEN|CHALLENGER LINK BROKEN|UNDERDETERMINED|STANDS)\\b[^.]*\\.?$/i';
  const R_74_1477 = '/;\\s*so\\s+(?:(?:Premise|Link)\\s+\\d+\\s+(?:is|are|was|were|remains?|stands?)\\s+)?(?:UNEXHIBITED|CONCEDED|WITHDRAWN|VOID|SPARED|SUPPORTED|DEFENDER LINK BROKEN|CHALLENGER LINK BROKEN|UNDERDETERMINED|STANDS)\\b[^.]*\\.?$/i';
  assertOnce(L[1477], F_74_1477, 'LIB[1477] 7.4');
  ops.push({ id: 'REV7-7.4-APPLIED-TAIL', target: 'lib', lib_index: 1477, find: F_74_1477, replace: R_74_1477, count: 1 });

  // 7a-2: Add exact 8 inline QR Code node ops
  for (const spec of QR_PASS_SPECS) {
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
      const n = unbatchedMainWf.nodes.find(x => x.name === e.node);
      if (!n || n.type !== 'n8n-nodes-base.code') throw new Error('missing QR Code node: ' + e.node);
      if (C.isStub(n.parameters.jsCode)) throw new Error('unexpected stub on QR node: ' + e.node);
      assertOnce(n.parameters.jsCode, e.find, 'QR/' + e.node);
      ops.push({ id: 'REV7-7A2-' + e.node.replace(/\s+/g, '_'), target: 'node', workflow: 'main', node: e.node, find: e.find, replace: e.repl, count: 1 });
    }
  }

  const patchObj = {
    package: 'REV7-43296-ITEM7A',
    expect_base_versionId: baseMainWf.versionId,
    expect_lib_sha16: '1962e6068cf1a507',
    ops,
  };
  fs.writeFileSync(TMP_PATCH, JSON.stringify(patchObj, null, 2));

  // Step 3: Run tools/repack_lib.js
  const repStdout = execFileSync('node', [
    path.join(ROOT, 'tools', 'repack_lib.js'),
    '--base', TMP_MAIN_UNBATCHED,
    '--patch', TMP_PATCH,
    '--out', TMP_MAIN_REPACKED,
    '--child', TMP_CHILD_UNBATCHED,
    '--child-out', TMP_CHILD_REPACKED,
  ], { encoding: 'utf8' });

  const repMainRaw = fs.readFileSync(TMP_MAIN_REPACKED, 'utf8');
  const repChildRaw = fs.readFileSync(TMP_CHILD_REPACKED, 'utf8');
  const candMainObj = C.loadWorkflow(repMainRaw);
  const candChildObj = C.loadWorkflow(repChildRaw);
  const candMainWf = candMainObj.wf;
  const candChildWf = candChildObj.wf;

  if (JSON.stringify(baseMainWf.connections) !== JSON.stringify(candMainWf.connections)) {
    throw new Error('Main connections unexpectedly modified');
  }
  if (JSON.stringify(baseChildWf.connections) !== JSON.stringify(candChildWf.connections)) {
    throw new Error('Child connections unexpectedly modified');
  }

  // Write final candidate workflows using ASCII-safe JSON encoding (crlf=0, em_dash=0)
  const candMainText = toAsciiJson(candMainObj.wrapper ? { ...candMainObj.wrapper, workflow: candMainWf } : candMainWf);
  const candChildText = toAsciiJson(candChildObj.wrapper ? { ...candChildObj.wrapper, workflow: candChildWf } : candChildWf);
  if (/\r|\u2014/.test(candMainText) || /\r|\u2014/.test(candChildText)) {
    throw new Error('Forbidden CR or raw em-dash detected in candidate output JSON');
  }
  fs.writeFileSync(CAND_MAIN, candMainText);
  fs.writeFileSync(CAND_CHILD, candChildText);

  // Step 4: Final unpack_lib V1..V5 verification
  fs.rmSync(TMP_UNPACK_MAIN, { recursive: true, force: true });
  fs.rmSync(TMP_UNPACK_CHILD, { recursive: true, force: true });
  const vmUnpack = unpack(CAND_MAIN, TMP_UNPACK_MAIN);
  const vcUnpack = unpack(CAND_CHILD, TMP_UNPACK_CHILD, { libFrom: CAND_MAIN });
  if (!vmUnpack.report.ok) throw new Error('Main unpack check failed: ' + JSON.stringify(vmUnpack.report.failures));
  if (!vcUnpack.report.ok) throw new Error('Child unpack check failed: ' + JSON.stringify(vcUnpack.report.failures));

  // Step 5: Build ASK 445 revert bundle (exact SHA parity on loaded workflows)
  const finalMainWf = C.loadWorkflow(fs.readFileSync(CAND_MAIN, 'utf8')).wf;
  const finalChildWf = C.loadWorkflow(fs.readFileSync(CAND_CHILD, 'utf8')).wf;
  const collectCodeDiffs = (bWf, cWf) => {
    const out = [];
    for (const bn of bWf.nodes) {
      const cn = cWf.nodes.find(x => x.name === bn.name);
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
  };
  const mainCodeLedger = collectCodeDiffs(baseMainWf, finalMainWf);
  const childCodeLedger = collectCodeDiffs(baseChildWf, finalChildWf);
  if (mainCodeLedger.length !== 9) throw new Error('Expected 9 changed Main Code nodes (Shared Library + 8 QR), got ' + mainCodeLedger.length);
  if (childCodeLedger.length !== 0) throw new Error('Expected 0 changed Child Code nodes, got ' + childCodeLedger.length);

  const revertObj = {
    package: 'REV7-43296-ITEM7A',
    note: 'ASK 445 revert: restore base_options (with options.batching) on 7 Main + 3 Child HTTP nodes and restore base_jsCode on Shared Library + 8 Main QR Code nodes in one write per workflow.',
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
  const revertText = toAsciiJson(revertObj);
  if (/\r|\u2014/.test(revertText)) throw new Error('Forbidden CR or raw em-dash detected in revert_rev7.json');
  fs.writeFileSync(REVERT_OUT, revertText);

  const repReport = JSON.parse(fs.readFileSync(TMP_MAIN_REPACKED.replace(/\.json$/, '') + '.report.json', 'utf8'));
  console.log(JSON.stringify({
    ok: true,
    package: 'REV7-43296-ITEM7A',
    repack_ok: JSON.parse(repStdout).ok,
    base_lib_sha16: repReport.base_lib_sha16,
    new_lib_sha16: repReport.new_lib_sha16,
    base_map_sha16_engine: repReport.base_map_sha16_engine,
    new_map_sha16_engine: repReport.new_map_sha16_engine,
    lib_lines_changed: repReport.lib_lines_changed.map(x => ({ lib_index: x.lib_index, users_count: x.users.length })),
    map_n_changed_count: Object.keys(repReport.map_n_changed || {}).length,
    main_http_unbatched: mainHttpLedger.map(x => x.node),
    child_http_unbatched: childHttpLedger.map(x => x.node),
    main_code_changed: mainCodeLedger.map(x => x.node),
    child_code_changed: childCodeLedger.map(x => x.node),
    main_checks: vmUnpack.report.checks,
    child_checks: vcUnpack.report.checks,
  }, null, 2));
}

main();
