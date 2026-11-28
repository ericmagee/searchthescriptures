#!/usr/bin/env node
'use strict';
// build_patch_phase4_eff.js — builds candidate/patch_phase4_efficiency.json (Package A: 2A, 2B, 2C).
// Base: live_snapshots/wf_main_live_draft_90b28664.json + live_snapshots/wf_child_live_draft_90938225.json
// Zero behavior/prompt/model/reasoning changes; Rulings 382/383 untouched.
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const C = require(path.join(ROOT, 'tools', 'libcore'));

const basePath = path.join(ROOT, 'live_snapshots', 'wf_main_live_draft_90b28664.json');
const childPath = path.join(ROOT, 'live_snapshots', 'wf_child_live_draft_90938225.json');
const baseWf = C.loadWorkflow(fs.readFileSync(basePath, 'utf8')).wf;
const childWf = C.loadWorkflow(fs.readFileSync(childPath, 'utf8')).wf;
const baseLib = C.splitLib(baseWf.nodes.find(n => n.name === 'Shared Library').parameters.jsCode);

const getCode = (wf, name) => {
  const n = wf.nodes.find(x => x.name === name);
  if (!n) throw new Error('missing node ' + name);
  return n.parameters.jsCode;
};
const countOcc = (h, s) => { let c = 0, i = -1; while ((i = h.indexOf(s, i + 1)) >= 0) c++; return c; };
const once = (hay, find, label) => {
  const c = countOcc(hay, find);
  if (c !== 1) throw new Error(label + ': expected 1 occurrence, got ' + c + ' for: ' + find.slice(0, 80));
};

function makeIndexedBody(keyLit, err1, err2) {
  return `const __K=${keyLit},a=T.indexOf('\\n/*LIB*/')+8,b=T.lastIndexOf('\\n/*MAP*/'),c=T.lastIndexOf('\\n/*END*/'),mi=T.indexOf('\\n/*MIDX*/\\n',c),li=T.indexOf('\\n/*LIDX*/',c),le=T.indexOf('\\n',li+9);let M=null;if(a>=8&&b>a&&c>b&&mi>=c&&li>mi&&le>li){const p=T.indexOf('\\n'+__K+'\\t',mi+9);if(p>=0&&p<li){const q=p+__K.length+2,e=T.indexOf('\\n',q),t=T.indexOf('\\t',q);if(t>q&&t<e&&e<=li)M=JSON.parse(T.slice(b+8+parseInt(T.slice(q,t),36),b+8+parseInt(T.slice(t+1,e),36)));}}if(!M)throw new Error(${err1});const U=[],G={};for(const x of M.p){if(typeof x==='number'){if(G[x]==null){G[x]=U.length;U.push(x);}}else if(typeof x[0]==='number')for(let j=x[0];j<=x[1];j++)if(G[j]==null){G[j]=U.length;U.push(j);}}const L=U.length?JSON.parse('['+U.map(k=>{const x=li+9+k*12,s=parseInt(T.slice(x,x+6),36),t=parseInt(T.slice(x+6,x+12),36);if(k<0||x+12>le||!(s>=0&&t>s&&a+t<=b))throw new Error('pkgLIB: bad slice '+k);return T.slice(a+s,a+t);}).join(',')+']'):[];const S=M.p.map(e=>typeof e==='number'?L[G[e]]:typeof e[0]==='string'?e[0]:Array.from({length:Math.max(0,e[1]-e[0]+1)},(_,j)=>L[G[e[0]+j]]).join('\\n')).join('\\n');if(S.length!==M.n)throw new Error(${err2});`;
}

function keyAccessToLit(ka) {
  if (ka.startsWith('.')) return JSON.stringify(ka.slice(1));
  return ka.slice(1, -1);
}

const ops = [];

// =================================================================================================
// 2C. Assume Check Build — single-pass transcript parsing (vp4Round caches per-round split/regex)
// =================================================================================================
const acb = getCode(baseWf, 'Assume Check Build');
const F_2C_1 = `const vp4List=(t,side)=>{t=String(t||"");const i=t.search(/UNSUPPORTED-L4 PREMISES/i);if(i<0)return [];let body=t.slice(t.indexOf("\\n",i)+1);const e=body.search(/\\n[ \\t]*(?:#{1,3}\\s(?![ \\t]*\\**[ \\t]*\\d+[.)])|---[ \\t]*\\n|\\*\\*[A-Z][A-Z\\x27 -]{4,}\\*\\*)/);if(e>=0)body=body.slice(0,e);const out=[]; /* ASK 626 */
 for(const p of body.split(/\\n(?=[ \\t]*(?:#{1,6}[ \\t]*)?\\**[ \\t]*\\d+[.)]\\**\\s)/).reduce((a,x,i,A)=>{const H=y=>/^\\s*(?:#{1,6}\\s*)?\\**\\s*\\d+[.)]\\**\\s/.test(y)&&(a.f===null||a.f===/^\\s*#/.test(y));if(a.f===null&&H(x))a.f=/^\\s*#/.test(x);if(H(x))a.p.push(x);else if(a.p.length&&!(/^\\s*$/.test(x)&&i+1<A.length&&H(A[i+1])))a.p[a.p.length-1]+='\\n'+x;return a;},{p:[],f:null}).p){const m=p.match(/^\\s*(?:#{1,6}\\s*)?\\**\\s*(\\d+)[.)]\\**\\s+([\\s\\S]*)$/);if(!m)continue;const txt=m[2]; /* ASK 626 */
  const a=txt.match(/ASSUMES\\s*:\\s*([\\s\\S]*?)\\s*(?:ROWS GIVE\\s*:|\\nPRESSED WITH|$)/i);if(!a)continue;const r=txt.match(/ROWS GIVE\\s*:\\s*([\\s\\S]*?)\\s*(?:\\nPRESSED WITH|$)/i);const lk=txt.match(/^\\s*\\**\\s*LINK\\s+(\\d+)/i);
  out.push({side,n:+m[1],link:lk?+lk[1]:+m[1],assumes:a[1].replace(/\\s+/g," ").trim(),rows_give:r?r[1].replace(/\\s+/g," ").trim():""});}
 return out;};`;
const R_2C_1 = `const vp4List=(t,side)=>{const r=vp4Round(t);if(!r.bySide[side])r.bySide[side]=r.assumesList.map(x=>({side,...x}));return r.bySide[side].slice();}; /* ASK 626: single-pass via vp4Round */`;

const F_2C_2 = `const vp4All=t=>{t=String(t||'');const i=t.search(/UNSUPPORTED-L4 PREMISES/i);if(i<0)return [];let body=t.slice(t.indexOf('\\n',i)+1);const e=body.search(/\\n[ \\t]*(?:#{1,3}\\s(?![ \\t]*\\**[ \\t]*\\d+[.)])|---[ \\t]*\\n|\\*\\*[A-Z][A-Z\\x27 -]{4,}\\*\\*)/);if(e>=0)body=body.slice(0,e);const out=[];for(const p of body.split(/\\n(?=[ \\t]*(?:#{1,6}[ \\t]*)?\\**[ \\t]*\\d+[.)]\\**\\s)/).reduce((a,x,i,A)=>{const H=y=>/^\\s*(?:#{1,6}\\s*)?\\**\\s*\\d+[.)]\\**\\s/.test(y)&&(a.f===null||a.f===/^\\s*#/.test(y));if(a.f===null&&H(x))a.f=/^\\s*#/.test(x);if(H(x))a.p.push(x);else if(a.p.length&&!(/^\\s*$/.test(x)&&i+1<A.length&&H(A[i+1])))a.p[a.p.length-1]+='\\n'+x;return a;},{p:[],f:null}).p){const m=p.match(/^\\s*(?:#{1,6}\\s*)?\\**\\s*(\\d+)[.)]\\**\\s+([\\s\\S]*)$/);if(!m)continue;const lk=m[2].match(/^\\s*\\**\\s*LINK\\s+(\\d+)/i);out.push({n:+m[1],link:lk?+lk[1]:+m[1],has:/ASSUMES\\s*:/i.test(m[2]),q:vp4Q1(m[2]),txt:m[2]});}return out;}; /* ASK 626 */`;
const R_2C_2 = `const __vp4RC=new Map();const vp4Round=t=>{t=String(t||'');if(__vp4RC.has(t))return __vp4RC.get(t);const i=t.search(/UNSUPPORTED-L4 PREMISES/i);if(i<0){const z={all:[],assumesList:[],bySide:{}};__vp4RC.set(t,z);return z;}let body=t.slice(t.indexOf('\\n',i)+1);const e=body.search(/\\n[ \\t]*(?:#{1,3}\\s(?![ \\t]*\\**[ \\t]*\\d+[.)])|---[ \\t]*\\n|\\*\\*[A-Z][A-Z\\x27 -]{4,}\\*\\*)/);if(e>=0)body=body.slice(0,e);const all=[],assumesList=[];for(const p of body.split(/\\n(?=[ \\t]*(?:#{1,6}[ \\t]*)?\\**[ \\t]*\\d+[.)]\\**\\s)/).reduce((a,x,idx,A)=>{const H=y=>/^\\s*(?:#{1,6}\\s*)?\\**\\s*\\d+[.)]\\**\\s/.test(y)&&(a.f===null||a.f===/^\\s*#/.test(y));if(a.f===null&&H(x))a.f=/^\\s*#/.test(x);if(H(x))a.p.push(x);else if(a.p.length&&!(/^\\s*$/.test(x)&&idx+1<A.length&&H(A[idx+1])))a.p[a.p.length-1]+='\\n'+x;return a;},{p:[],f:null}).p){const m=p.match(/^\\s*(?:#{1,6}\\s*)?\\**\\s*(\\d+)[.)]\\**\\s+([\\s\\S]*)$/);if(!m)continue;const txt=m[2];const lk=txt.match(/^\\s*\\**\\s*LINK\\s+(\\d+)/i);const link=lk?+lk[1]:+m[1];all.push({n:+m[1],link,has:/ASSUMES\\s*:/i.test(txt),q:vp4Q1(txt),txt});const a=txt.match(/ASSUMES\\s*:\\s*([\\s\\S]*?)\\s*(?:ROWS GIVE\\s*:|\\nPRESSED WITH|$)/i);if(!a)continue;const r=txt.match(/ROWS GIVE\\s*:\\s*([\\s\\S]*?)\\s*(?:\\nPRESSED WITH|$)/i);assumesList.push({n:+m[1],link,assumes:a[1].replace(/\\s+/g,' ').trim(),rows_give:r?r[1].replace(/\\s+/g,' ').trim():''});}const z={all,assumesList,bySide:{}};__vp4RC.set(t,z);return z;};
const vp4All=t=>vp4Round(t).all; /* ASK 626 single-pass */`;
const F_2C_3 = `vp4List(g1.slice(0),`;
const R_2C_3 = `vp4List(g1,`;

once(acb, F_2C_1, 'Assume Check Build F_2C_1');
once(acb, F_2C_2, 'Assume Check Build F_2C_2');
once(acb, F_2C_3, 'Assume Check Build F_2C_3');
ops.push({ id: 'P4A-2C-vp4List', target: 'node', workflow: 'main', node: 'Assume Check Build', find: F_2C_1, replace: R_2C_1, count: 1 });
ops.push({ id: 'P4A-2C-vp4Round', target: 'node', workflow: 'main', node: 'Assume Check Build', find: F_2C_2, replace: R_2C_2, count: 1 });
ops.push({ id: 'P4A-2C-vp4G1-no-slice', target: 'node', workflow: 'main', node: 'Assume Check Build', find: F_2C_3, replace: R_2C_3, count: 1 });

// =================================================================================================
// 2B. Consolidate 6 standalone Reread Build/Record nodes into Shared Library /*MAP*/ stubs
// =================================================================================================
const rbMain = getCode(baseWf, 'Reread Build').split('\n');
const rbAlt = getCode(baseWf, 'Alt Reread Build').split('\n');
const rbR2 = getCode(childWf, 'R2 Alt Reread Build').split('\n');
if (rbMain.length !== 22 || rbAlt.length !== 22 || rbR2.length !== 22) throw new Error('unexpected Reread Build line counts');
for (let i = 0; i < 22; i++) {
  if (i !== 0 && i !== 4 && (rbMain[i] !== rbAlt[i] || rbMain[i] !== rbR2[i])) throw new Error('Reread Build unexpected diff at L' + (i + 1));
}
const rrMain = getCode(baseWf, 'Reread Record').split('\n');
const rrAlt = getCode(baseWf, 'Alt Reread Record').split('\n');
const rrR2 = getCode(childWf, 'R2 Alt Reread Record').split('\n');
if (rrMain.length !== 20 || rrAlt.length !== 20 || rrR2.length !== 20) throw new Error('unexpected Reread Record line counts');
for (let i = 0; i < 20; i++) {
  if (![4, 5, 8, 14].includes(i) && (rrMain[i] !== rrAlt[i] || rrMain[i] !== rrR2[i])) throw new Error('Reread Record unexpected diff at L' + (i + 1));
}

const baseLibIdx = baseLib.lines.length; // 3910
const rbAppend = rbMain.slice(1, 4).concat(rbMain.slice(5, 22)); // 20 lines -> LIB[3910..3929]
const rrAppend = rrMain.slice(0, 4).concat(rrMain.slice(6, 8), rrMain.slice(9, 14), rrMain.slice(15, 20)); // 16 lines -> LIB[3930..3945]
const allAppend = rbAppend.concat(rrAppend); // 36 lines
ops.push({ id: 'P4A-2B-lib-append-reread', target: 'lib_append', expect_index: baseLibIdx, lines: allAppend, replace: allAppend.join('\n') });

const rStart = baseLibIdx; // 3910
const rrStart = rStart + 20; // 3930
const tmpLines = baseLib.lines.concat(allAppend);

const rereadMapDefs = [
  ['Reread Build', rbMain, [[rbMain[0]], [rStart, rStart + 2], [rbMain[4]], [rStart + 3, rStart + 19]]],
  ['Alt Reread Build', rbAlt, [[rbAlt[0]], [rStart, rStart + 2], [rbAlt[4]], [rStart + 3, rStart + 19]]],
  ['R2 Alt Reread Build', rbR2, [[rbR2[0]], [rStart, rStart + 2], [rbR2[4]], [rStart + 3, rStart + 19]]],
  ['Reread Record', rrMain, [[rrStart, rrStart + 3], [rrMain[4]], [rrMain[5]], [rrStart + 4, rrStart + 5], [rrMain[8]], [rrStart + 6, rrStart + 10], [rrMain[14]], [rrStart + 11, rrStart + 15]]],
  ['Alt Reread Record', rrAlt, [[rrStart, rrStart + 3], [rrAlt[4]], [rrAlt[5]], [rrStart + 4, rrStart + 5], [rrAlt[8]], [rrStart + 6, rrStart + 10], [rrAlt[14]], [rrStart + 11, rrStart + 15]]],
  ['R2 Alt Reread Record', rrR2, [[rrStart, rrStart + 3], [rrR2[4]], [rrR2[5]], [rrStart + 4, rrStart + 5], [rrR2[8]], [rrStart + 6, rrStart + 10], [rrR2[14]], [rrStart + 11, rrStart + 15]]],
];
for (const [key, origLines, p] of rereadMapDefs) {
  const rebuilt = C.rebuild(tmpLines, { p });
  const expected = origLines.join('\n');
  if (rebuilt !== expected) throw new Error('2B MAP rebuild mismatch on ' + key);
  ops.push({ id: 'P4A-2B-map-add-' + key.replace(/ /g, ''), target: 'map_add', key, p, expect_n: expected.length, replace: '' });
}

function makeForm3IndexedStub(ask456Nodes, key, srcExpr) {
  const decl = 'if(false){' + ask456Nodes.map(n => '$("' + n + '");').join('') + '}';
  const loader = 'const __S=(T=>{' + makeIndexedBody(JSON.stringify(key), JSON.stringify('pkgLIB: the Shared Library holds no entry for ' + key), "'pkgLIB: rebuilt source is '+S.length+' bytes, expected '+M.n+' (Shared Library does not match this stub)'") + 'return S;})(' + srcExpr + ');';
  const exec = "return await new Function('$','$input','return (async()=>{\\n'+__S+'\\n})();')($,$input);";
  return decl + '\n' + loader + '\n' + exec;
}

const rereadStubTargets = [
  ['main', 'Reread Build', ['Send Back Record', 'Judge Enforcer Build'], "$('Shared Library').params.jsCode"],
  ['main', 'Alt Reread Build', ['Alt Send Back Record', 'Alt Judge Enforcer Build'], "$('Shared Library').params.jsCode"],
  ['child', 'R2 Alt Reread Build', ['R2 Alt Send Back Record', 'R2 Alt Judge Enforcer Build', 'Alternate Pass In'], "$('Alternate Pass In').first().json.pass.lib/* ASK 578: the engine library text, passed in the call */"],
  ['main', 'Reread Record', ['Reread Build', 'Send Back Build'], "$('Shared Library').params.jsCode"],
  ['main', 'Alt Reread Record', ['Alt Reread Build', 'Alt Send Back Build'], "$('Shared Library').params.jsCode"],
  ['child', 'R2 Alt Reread Record', ['R2 Alt Reread Build', 'R2 Alt Send Back Build', 'Alternate Pass In'], "$('Alternate Pass In').first().json.pass.lib/* ASK 578: the engine library text, passed in the call */"],
];
for (const [wfName, nodeName, ask456, srcExpr] of rereadStubTargets) {
  const wf = wfName === 'main' ? baseWf : childWf;
  const orig = getCode(wf, nodeName);
  const stub = makeForm3IndexedStub(ask456, nodeName, srcExpr);
  const ce = C.compileCheck(stub, wfName + ':' + nodeName);
  if (ce) throw new Error('stub compile failed on ' + nodeName + ': ' + ce);
  ops.push({ id: 'P4A-2B-stub-' + nodeName.replace(/ /g, ''), target: 'node', workflow: wfName, node: nodeName, find: orig, replace: stub, count: 1 });
}

// =================================================================================================
// 2A. Upgrade all 130 main + 14 child pre-existing loader sites to /*MIDX*/ + /*LIDX*/ selective slicing
// =================================================================================================
const SRC_RE = String.raw`\$\('Shared Library'\)\.params\.jsCode|\$\('Alternate Pass In'\)\.first\(\)\.json\.pass\.lib(?:\/\*[^*]*\*\/)?`;
const KEY_RE = String.raw`\.[A-Za-z_$][\w$]*|\[(?:"[^"]+"|'[^']+')\]`;
const RX_EXPR = new RegExp(
  String.raw`\(T=>\{const L=JSON\.parse\(T\.slice\(T\.indexOf\('\\n\/\*LIB\*\/'\)\+8,T\.lastIndexOf\('\\n\/\*MAP\*\/'\)\)\);const M=JSON\.parse\(T\.slice\(T\.lastIndexOf\('\\n\/\*MAP\*\/'\)\+8,T\.lastIndexOf\('\\n\/\*END\*\/'\)\)\)(` + KEY_RE + String.raw`);if\(!M\)throw new Error\(([^\n;]+)\);const S=M\.p\.map\(e=>typeof e==='number'\?L\[e\]:typeof e\[0\]==='string'\?e\[0\]:L\.slice\(e\[0\],e\[1\]\+1\)\.join\('\\n'\)\)\.join\('\\n'\);if\(S\.length!==M\.n\)throw new Error\(([^\n;]+)\);return (.+?);\}\)\((` + SRC_RE + String.raw`)\)`,
  'g'
);
const RX_STMT = new RegExp(
  String.raw`([ \t]*)const __LT=(` + SRC_RE + String.raw`);const __L=JSON\.parse\(__LT\.slice\(__LT\.indexOf\('\\n\/\*LIB\*\/'\)\+8,__LT\.lastIndexOf\('\\n\/\*MAP\*\/'\)\)\);const __M=JSON\.parse\(__LT\.slice\(__LT\.lastIndexOf\('\\n\/\*MAP\*\/'\)\+8,__LT\.lastIndexOf\('\\n\/\*END\*\/'\)\)\)(` + KEY_RE + String.raw`);if\(!__M\)throw new Error\(([^\n;]+)\);\r?\n[ \t]*(?:const __N=__M\.n,__P=__M\.p;\r?\n[ \t]*)?const __S=(?:__P|__M\.p)\.map\(e=>typeof e==='number'\?__L\[e\]:typeof e\[0\]==='string'\?e\[0\]:__L\.slice\(e\[0\],e\[1\]\+1\)\.join\('\\n'\)\)\.join\('\\n'\);(?:\r?\n[ \t]*|\s*)if\(__S\.length!==(?:__N|__M\.n)\)throw new Error\(([^\n;]+)\);`,
  'g'
);

let totalUpgrades = 0;
for (const [wfName, wfObj] of [['main', baseWf], ['child', childWf]]) {
  for (const n of wfObj.nodes) {
    if (n.name === 'Shared Library' || n.name === 'Library Check' || n.name === 'Library Sha (ASK 422a)' || n.name === 'Library Check (ASK 422a)') continue;
    const orig = n.parameters && n.parameters.jsCode;
    if (typeof orig !== 'string' || (!orig.includes('/*LIB*/') && !orig.includes('/*MAP*/'))) continue;
    let siteIdx = 0;
    const seenInNode = new Map();
    for (const m of orig.matchAll(RX_EXPR)) {
      const [full, ka, e1, e2, ret, src] = m;
      const repl = `(T=>{${makeIndexedBody(keyAccessToLit(ka), e1, e2)}return ${ret};})(${src})`;
      const k = full + '\u0000' + repl;
      if (!seenInNode.has(k)) seenInNode.set(k, { find: full, replace: repl, count: 0 });
      seenInNode.get(k).count++;
    }
    for (const m of orig.matchAll(RX_STMT)) {
      const [full, indent, src, ka, e1, e2] = m;
      const e2Fixed = e2.replace(/\b__S\b/g, 'S').replace(/\b__N\b/g, 'M.n').replace(/\b__M\b/g, 'M');
      const repl = `${indent}const __S=(T=>{${makeIndexedBody(keyAccessToLit(ka), e1.replace(/\b__M\b/g, 'M'), e2Fixed)}return S;})(${src});`;
      const k = full + '\u0000' + repl;
      if (!seenInNode.has(k)) seenInNode.set(k, { find: full, replace: repl, count: 0 });
      seenInNode.get(k).count++;
    }
    if (!seenInNode.size) throw new Error('unexpected unmatched loader in ' + wfName + ':' + n.name);
    for (const { find, replace, count } of seenInNode.values()) {
      const actual = countOcc(orig, find);
      if (actual !== count) throw new Error('occurrence mismatch on ' + wfName + ':' + n.name + ' got ' + actual + ' expected ' + count);
      ops.push({ id: 'P4A-2A-' + wfName + '-' + n.name.replace(/[^A-Za-z0-9]+/g, '_') + '-' + (++siteIdx), target: 'stub_upgrade', workflow: wfName, node: n.name, find, replace, count });
      totalUpgrades += count;
    }
  }
}

const patch = {
  package: 'PHASE4-EFFICIENCY',
  description: 'Package A (2A + 2B + 2C): Selective /*MIDX*//*LIDX*/ stub loading (-94.9% parsed JSON), consolidate 6 Reread Build/Record nodes into Shared Library /*MAP*/ stubs, and single-pass Assume Check Build round parsing.',
  expect_base_versionId: baseWf.versionId,
  expect_lib_sha16: C.libSha16(baseLib.lines),
  build_idx: true,
  ops,
};

const outFile = path.join(ROOT, 'candidate', 'patch_phase4_efficiency.json');
fs.writeFileSync(outFile, JSON.stringify(patch, null, 1));
console.log(JSON.stringify({ ok: true, outFile, ops: ops.length, totalUpgrades, appendLines: allAppend.length, newMapEntries: rereadMapDefs.length }, null, 1));
