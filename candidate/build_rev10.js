#!/usr/bin/env node
'use strict';
// build_rev10.js — Builds Revision 10 (REV10-43379) candidate package cleanly
// on top of live_snapshots/wf_main_rev9_readback.json (5124203d / libSha16 5238c96ced243b62)
// and live_snapshots/wf_child_rev7_readback.json (ff37b161).
// Scope: Shared Library ONLY (Fixes 10.1a, 10.1b, 10.2, 10.3, 10.4).
// ZERO live workflow edits, ZERO database writes.

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const CAND = __dirname;
const C = require(path.join(ROOT, 'tools', 'libcore'));

const BASE_MAIN = path.join(ROOT, 'live_snapshots', 'wf_main_rev9_readback.json');
const BASE_CHILD = path.join(ROOT, 'live_snapshots', 'wf_child_rev7_readback.json');
const PATCH_PATH = path.join(CAND, 'patch_rev10.json');
const OUT_MAIN = path.join(CAND, 'wf_main_rev10_candidate.json');
const OUT_CHILD = path.join(CAND, 'wf_child_rev10_candidate.json');
const OUT_REVERT = path.join(CAND, 'revert_rev10.json');

const toAsciiJson = obj => JSON.stringify(obj).replace(/[^\x00-\x7f]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));
const sha256 = b => crypto.createHash('sha256').update(b).digest('hex');
const md5 = b => crypto.createHash('md5').update(b).digest('hex');

const baseMainRaw = fs.readFileSync(BASE_MAIN, 'utf8');
const baseChildRaw = fs.readFileSync(BASE_CHILD, 'utf8');
const baseMainObj = JSON.parse(baseMainRaw);
const baseChildObj = JSON.parse(baseChildRaw);
const mainParts = C.splitLib(baseMainObj.nodes.find(n => n.name === 'Shared Library').parameters.jsCode);

// Locate exact MAP p_index for ABSM guard inside *Send Back Record entries dynamically
function findMapIdx(key, substr) {
  const entry = mainParts.map[key];
  if (!entry) throw new Error('Missing MAP key: ' + key);
  const idx = entry.p.findIndex(el => Array.isArray(el) && typeof el[0] === 'string' && el[0].includes(substr));
  if (idx < 0) throw new Error('Could not find inline snippet "' + substr + '" in MAP[' + key + ']');
  return idx;
}

const sbrIdx = findMapIdx('Send Back Record', 'Object.keys(ABSM).length');
const asbrIdx = findMapIdx('Alt Send Back Record', 'Object.keys(ABSM).length');
const r2asbrIdx = findMapIdx('R2 Alt Send Back Record', 'Object.keys(ABSM).length');

const isAdvRKDef = [
  ' const isAdvRK=s=>{',
  "  const h=String(s||'').replace(/[*_`]+/g,'').trim();",
  '  if(RES.test(h)){const rm=h.match(/^[\\s>*_-]*RESULT\\s*:\\s*(?:\\([^)]*\\)\\s*)?(DEFENDER\\s+WINS|CHALLENGER\\s+WINS|UNDERDETERMINED|HELD|BROKEN|PARTIAL)\\b/i);return rm?ADV_RK.test(rm[1]):ADV_RK.test(h.split(/\\s+(?:--|\\u2014|\\u2013)\\s+/)[0]);}',
  '  if(KEY.test(h)){const km=h.match(/^[\\s>*_-]*KEYSTONE\\s*:?\\s*D\\d+\\b\\s*(?:\\([^)]*\\)\\s*)?(?:--|\\u2014|\\u2013|-|:)?\\s*(STANDS|BROKEN|WITHDRAWN|DEFENDER\\s+LINK\\s+BROKEN|PARTIAL)\\b/i);return km?ADV_RK.test(km[1]):ADV_RK.test(h.split(/\\s+(?:--|\\u2014|\\u2013)\\s+/)[0]);}',
  '  return ADV_RK.test(h.split(/\\s+(?:--|\\u2014|\\u2013)\\s+/)[0]);};'
].join('\n');

const patchSpec = {
  package: 'REV10-43379',
  description: 'Revision 10 (Shared Library ONLY) on top of live Rev 9 (5124203d / ff37b161): 10.1a un-nest LAYF from ABSM in *Send Back Record + expose lay_counted; 10.1b scope LAY ADV_RK check on KEYSTONE/RESULT to header grade token; 10.2 unxLack negation awareness for negated lack phrases (e.g. "not missing [L2]"); 10.3 pkgGKV reject verse refs inside enclosing quotes / closing quote punctuation at 0-space ref boundary; 10.4 deduplicate 6.4e-1b Premise RULING sids.',
  expect_base_versionId: baseMainObj.versionId,
  expect_lib_sha16: C.libSha16(mainParts.lines),
  build_idx: true,
  ops: [
    // (10.1a) BUG-43379-1a: Un-nest LAYF from ABSM across all 3 *Send Back Record MAP entries & return lay_counted
    {
      id: 'REV10-10.1a-SBR-MAP-GUARD',
      target: 'map_edit',
      key: 'Send Back Record',
      p_index: sbrIdx,
      find: "if(Object.keys(ABSM).length){bodies=(bodies||(Array.isArray(PASS.bodies)?PASS.bodies:$('Panel Cure Check').first().json.bodies)).slice();",
      replace: "if(Object.keys(LAYF).length||Object.keys(ABSM).length){bodies=(bodies||(Array.isArray(PASS.bodies)?PASS.bodies:$('Panel Cure Check').first().json.bodies)).slice();",
      count: 1,
    },
    {
      id: 'REV10-10.1a-ASBR-MAP-GUARD',
      target: 'map_edit',
      key: 'Alt Send Back Record',
      p_index: asbrIdx,
      find: "if(Object.keys(ABSM).length){bodies=(bodies||(Array.isArray(PASS.bodies)?PASS.bodies:$('Alt Seated').first().json.bodies)).slice();",
      replace: "if(Object.keys(LAYF).length||Object.keys(ABSM).length){bodies=(bodies||(Array.isArray(PASS.bodies)?PASS.bodies:$('Alt Seated').first().json.bodies)).slice();",
      count: 1,
    },
    {
      id: 'REV10-10.1a-R2ASBR-MAP-GUARD',
      target: 'map_edit',
      key: 'R2 Alt Send Back Record',
      p_index: r2asbrIdx,
      find: "if(Object.keys(ABSM).length){bodies=(bodies||(Array.isArray(PASS.bodies)?PASS.bodies:$('R2 Alt Seated').first().json.bodies)).slice();",
      replace: "if(Object.keys(LAYF).length||Object.keys(ABSM).length){bodies=(bodies||(Array.isArray(PASS.bodies)?PASS.bodies:$('R2 Alt Seated').first().json.bodies)).slice();",
      count: 1,
    },
    {
      id: 'REV10-10.1a-LIB2822-UNNEST-LAYF',
      target: 'lib',
      lib_index: 2822,
      find: " for(const [seat,its] of Object.entries(LAYF)){const i=bodies.findIndex(x=>__seatOf(x)===seat);if(i<0)continue;const bb=JSON.parse(bodies[i]);const p=bb.payload;\n  p.drv_uncured=(p.drv_uncured||0)+its.length;anySil=true;lay_counted.push({seat,items:its});\n  p.verdict_raw=p.verdict_raw+'\\n[AUDIT v58: LAYERS UNCURED (pkgLAY, Commitment 13) -- SEAT: '+seat+'; ITEMS: '+its.join('; ')+'; counted in drv_uncured. REVIEW THIS ROW.]';bodies[i]=JSON.stringify(bb);}\n for(const [seat,its] of Object.entries(ABSM)){",
      replace: " if(Object.keys(LAYF).length){for(const [seat,its] of Object.entries(LAYF)){const i=bodies.findIndex(x=>__seatOf(x)===seat);if(i<0)continue;const bb=JSON.parse(bodies[i]);const p=bb.payload;\n  p.drv_uncured=(p.drv_uncured||0)+its.length;anySil=true;lay_counted.push({seat,items:its});\n  p.verdict_raw=p.verdict_raw+'\\n[AUDIT v58: LAYERS UNCURED (pkgLAY, Commitment 13) -- SEAT: '+seat+'; ITEMS: '+its.join('; ')+'; counted in drv_uncured. REVIEW THIS ROW.]';bodies[i]=JSON.stringify(bb);}}\n if(Object.keys(ABSM).length){for(const [seat,its] of Object.entries(ABSM)){",
      count: 1,
    },
    {
      id: 'REV10-10.1a-LIB2824-CLOSE-BRACE',
      target: 'lib',
      lib_index: 2824,
      find: 'bodies[i]=JSON.stringify(bb);}}',
      replace: 'bodies[i]=JSON.stringify(bb);}}}',
      count: 1,
    },
    {
      id: 'REV10-10.1a-LIB2844-EXPOSE-LAY-COUNTED',
      target: 'lib',
      lib_index: 2844,
      find: 'abs_counted,pab_counted,',
      replace: 'abs_counted,lay_counted,pab_counted,',
      count: 1,
    },
    // (10.1b) BUG-43379-1b: Scope ADV_RK test on KEYSTONE/RESULT to header grade token in LAY.scan & LAY.cure
    {
      id: 'REV10-10.1b-LAY-ISADVRK-DEF',
      target: 'lib',
      lib_index: 3497,
      find: ' const ADV_RK=/\\b(?:DEFENDER\\s+WINS|CHALLENGER\\s+WINS|BROKEN|PARTIAL)\\b/i;',
      replace: ' const ADV_RK=/\\b(?:DEFENDER\\s+WINS|CHALLENGER\\s+WINS|BROKEN|PARTIAL)\\b/i;\n' + isAdvRKDef,
      count: 1,
    },
    {
      id: 'REV10-10.1b-LAY-SCAN-ISADVRK',
      target: 'lib',
      lib_index: 3497,
      find: 'const isAdv=ADV_RK.test(lc);',
      replace: 'const isAdv=isAdvRK(lc);',
      count: 1,
    },
    {
      id: 'REV10-10.1b-LAY-CURE-ISADVRK',
      target: 'lib',
      lib_index: 3497,
      find: 'if(ADV_RK.test(to)){const r4=lyr4(t,ctx,true,null);',
      replace: 'if(isAdvRK(to)){const r4=lyr4(t,ctx,true,null);',
      count: 1,
    },
    // (10.2) BUG-43379-2: K-UNX unxLack negation awareness
    {
      id: 'REV10-10.2-UNXLACK-NEGATION',
      target: 'lib',
      lib_index: 429,
      find: '  if(/\\b(?:no|not|nothing|lacks?|lacking|without|missing|absent|never|nor|neither|fails?)\\b[^\\[]*$/i.test(pre)||/^\\s*[\\])]*\\s*(?:(?!(?:L[1-4]|but|and|or|though|although|despite)\\b)[A-Za-z-]+\\s+){0,2}(?:layer\\s+)?(?:(?:is|are)\\s+)?(?:missing|absent|lacking|not\\s+(?:exhibited|shown|given|present|there))\\b/i.test(post)||/^[^\\[]{0,30}?\\b(?:does|do|did|is|are)\\s+not\\b|^[^\\[]{0,30}?\\bfails?\\b/i.test(post))named.push(m[1]);}',
      replace: '  const preC=pre.replace(/\\b(?:no|not|never|nor|neither|without)\\s+(?:(?:is|are|was|were|be|been|a|an|any|the|for|from|because\\s+of|of)\\s+){0,3}(?:lack(?:s|ed|ing)?|missing|absent|without|absence(?:\\s+of)?)\\b|\\b(?:does|do|did|has|have|had)\\s+(?:not|never)\\s+(?:(?:a|an|any)\\s+)?(?:lack(?:s|ed|ing)?|missing|absent|without)\\b/gi,\' \');\n  const postNeg=/^\\s*[\\])]*\\s*(?:(?!(?:L[1-4]|but|and|or|though|although|despite)\\b)[A-Za-z-]+\\s+){0,2}(?:layer\\s+)?(?:(?:is|are|was|were)\\s+)?\\b(?:not|no|never)\\s+(?:a\\s+|an\\s+)?(?:missing|absent|lacked|lacking)\\b/i.test(post);\n  if(/\\b(?:no|not|nothing|lacks?|lacking|without|missing|absent|never|nor|neither|fails?)\\b[^\\[]*$/i.test(preC)||(!postNeg&&(/^\\s*[\\])]*\\s*(?:(?!(?:L[1-4]|but|and|or|though|although|despite)\\b)[A-Za-z-]+\\s+){0,2}(?:layer\\s+)?(?:(?:is|are)\\s+)?(?:missing|absent|lacking|not\\s+(?:exhibited|shown|given|present|there))\\b/i.test(post)||/^[^\\[]{0,30}?\\b(?:does|do|did|is|are)\\s+not\\b|^[^\\[]{0,30}?\\bfails?\\b/i.test(post))))named.push(m[1]);}',
      count: 1,
    },
    // (10.3) BUG-43379-3: pkgGKV skip closing quotes immediately following verse refs inside quoted text
    {
      id: 'REV10-10.3-PKGGKV-QUOTE-SPAN',
      target: 'lib',
      lib_index: 1448,
      find: 'const bad=[];for(const seg of g[1].split(/\\s\\|\\s/)){const re=/((?:[1-3] )?[A-Z][a-z]+(?: of [A-Z][a-z]+)?) (\\d{1,3}):(\\d{1,3})(?:[-–](\\d{1,3}))?[\\s,:]{0,4}(?:[“"]([^“”"]{4,600})[”"]|‘((?:[^’\\n]|’(?=[a-z]))*?)’(?![a-z])|\'((?:[^\'\\n]|\'(?=[a-z]))*?)\'(?![a-z]))/g;let m;while((m=re.exec(seg))){m[5]=m[5]||m[6]||m[7];if(!m[5]||m[5].length<4)continue;',
      replace: 'const bad=[];for(const seg of g[1].split(/\\s\\|\\s/)){const dq=[],sq=[];for(const qm of seg.matchAll(/"[^"\\n]*"|\\u201c[^\\u201d\\n]*\\u201d/g))dq.push([qm.index,qm.index+qm[0].length]);for(const qm of seg.matchAll(/\\u2018(?:[^\\u2019\\n]|\\u2019(?=[a-z]))*?\\u2019(?![a-z])|(?<![a-zA-Z])\'(?:[^\'\\n]|\'(?=[a-z]))*?\'(?![a-z])/g))sq.push([qm.index,qm.index+qm[0].length]);const re=/((?:[1-3] )?[A-Z][a-z]+(?: of [A-Z][a-z]+)?) (\\d{1,3}):(\\d{1,3})(?:[-–](\\d{1,3}))?[\\s,:]{0,4}(?:[“"]([^“”"]{4,600})[”"]|‘((?:[^’\\n]|’(?=[a-z]))*?)’(?![a-z])|\'((?:[^\'\\n]|\'(?=[a-z]))*?)\'(?![a-z]))/g;let m;while((m=re.exec(seg))){const isDq=m[5]!=null;m[5]=m[5]||m[6]||m[7];if(!m[5]||m[5].length<4)continue;if((isDq?dq:sq).some(q=>m.index>q[0]&&m.index<q[1])){re.lastIndex=m.index+m[1].length;continue;}const qp=m.index+m[0].length-m[5].length-2;if(qp>m.index&&!/[\\s,:]/.test(seg[qp-1]||\'\')&&/^[,;.)\\]]/.test(seg.slice(qp+1).trimStart())){re.lastIndex=m.index+m[1].length;continue;}',
      count: 1,
    },
    // (10.4) BUG-43379-4: Deduplicate sids in 6.4e-1b (flatten any comma-joined sids & use 'RULING (derived)' on premise RULING map entry so APPLIED does not repeat S4, S14 twice)
    {
      id: 'REV10-10.4-64E1-FLATTEN-SIDS',
      target: 'lib',
      lib_index: 1477,
      find: "const sids=[...new Set([...map].filter(([o,c])=>__rk(c.to).includes(lk)||(__pm&&__rk(o).includes(lk))).map(([o,c])=>c.sid))];",
      replace: "const sids=[...new Set([...map].filter(([o,c])=>__rk(c.to).includes(lk)||(__pm&&__rk(o).includes(lk))).flatMap(([o,c])=>String(c.sid||'').split(/\\s*,\\s*/)).filter(Boolean))];",
      count: 1,
    },
    {
      id: 'REV10-10.4-64E1B-KEY-FLATTEN-SIDS',
      target: 'lib',
      lib_index: 1477,
      find: "const sids=[...new Set([...map].filter(([o,c])=>!c.derived&&c.sid!=='RULING (derived)'&&(__allL.some(lk=>__rk(c.to).includes(lk)||__rk(o).includes(lk))||/\\bKEYSTONE\\b/i.test(c.to))).map(([o,c])=>c.sid))];",
      replace: "const sids=[...new Set([...map].filter(([o,c])=>!c.derived&&c.sid!=='RULING (derived)'&&(__allL.some(lk=>__rk(c.to).includes(lk)||__rk(o).includes(lk))||/\\bKEYSTONE\\b/i.test(c.to))).flatMap(([o,c])=>String(c.sid||'').split(/\\s*,\\s*/)).filter(Boolean))];",
      count: 1,
    },
    {
      id: 'REV10-10.4-64E1B-PREM-FLATTEN-AND-SID',
      target: 'lib',
      lib_index: 1477,
      find: "     const sids=[...new Set([...map].filter(([o,c])=>!c.derived&&c.sid!=='RULING (derived)'&&(__hdRx[S].test(nrm(o))||__rk(c.to).includes(lp+' VS'))).map(([o,c])=>c.sid))];\n     const hasC5=/\\bUNEXHIBITED\\b\\s*\\(\\s*Commitments?\\s+5\\s*\\)/i.test(l);\n     const rep=l.replace(/\\bUNEXHIBITED\\b(?:\\s*\\(\\s*Commitments?\\s+5\\s*\\))?/i,'SPARED'+(hasC5?' (Commitment 5)':'')+' (derived by the engine from the updated count after '+(sids.join(', ')||'the send-back')+'; pkgRCD)');\n     if(rep!==l)map.set(l,{sid:sids.join(', ')||'RULING (derived)',to:rep,over:[],derived:true});",
      replace: "     const sids=[...new Set([...map].filter(([o,c])=>!c.derived&&c.sid!=='RULING (derived)'&&(__hdRx[S].test(nrm(o))||__rk(c.to).includes(lp+' VS'))).flatMap(([o,c])=>String(c.sid||'').split(/\\s*,\\s*/)).filter(Boolean))];\n     const hasC5=/\\bUNEXHIBITED\\b\\s*\\(\\s*Commitments?\\s+5\\s*\\)/i.test(l);\n     const rep=l.replace(/\\bUNEXHIBITED\\b(?:\\s*\\(\\s*Commitments?\\s+5\\s*\\))?/i,'SPARED'+(hasC5?' (Commitment 5)':'')+' (derived by the engine from the updated count after '+(sids.join(', ')||'the send-back')+'; pkgRCD)');\n     if(rep!==l)map.set(l,{sid:'RULING (derived)',to:rep,over:[],derived:true});",
      count: 1,
    },
  ],
};

// Write pure-ASCII patch_rev10.json
fs.writeFileSync(PATCH_PATH, JSON.stringify(patchSpec, null, 2).replace(/[^\x00-\x7f]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0')) + '\n', 'utf8');

// Invoke tools/repack_lib.js for deterministic repack + V1..V5 verification
const repOut = execFileSync('node', [
  path.join(ROOT, 'tools', 'repack_lib.js'),
  '--base', BASE_MAIN,
  '--patch', PATCH_PATH,
  '--out', OUT_MAIN,
  '--child', BASE_CHILD,
  '--child-out', OUT_CHILD,
], { encoding: 'utf8' });

const repJson = JSON.parse(repOut);
if (!repJson.ok) {
  console.error(repOut);
  process.exit(1);
}
const candMainObj = JSON.parse(fs.readFileSync(OUT_MAIN, 'utf8'));
fs.writeFileSync(OUT_MAIN, toAsciiJson(candMainObj), 'utf8');

if (!repJson.child_changed) {
  fs.writeFileSync(OUT_CHILD, baseChildRaw, 'utf8');
} else {
  throw new Error('Unexpected child modification in Shared-Library-only Rev 10 build');
}

// Build revert_rev10.json (Shared Library ONLY)
const bn = baseMainObj.nodes.find(n => n.name === 'Shared Library');
const cn = candMainObj.nodes.find(n => n.name === 'Shared Library');
const bCode = bn.parameters.jsCode;
const cCode = cn.parameters.jsCode;
if (bCode === cCode) throw new Error('Expected code diff on Shared Library');

const revertNodes = [{
  node: 'Shared Library',
  id: bn.id,
  base_sha256: sha256(Buffer.from(bCode, 'utf8')),
  cand_sha256: sha256(Buffer.from(cCode, 'utf8')),
  base_len: bCode.length,
  cand_len: cCode.length,
  base_jsCode: bCode,
  cand_jsCode: cCode,
}];

const outMainBytes = fs.readFileSync(OUT_MAIN);
const outChildBytes = fs.readFileSync(OUT_CHILD);

const revertSpec = {
  package: 'REV10-43379',
  note: 'REV10-43379 revert: restore base_jsCode on Main Shared Library (5124203d); zero other Main nodes changed; Child MqQHRl7mQQ0z8QdT (ff37b161) has zero modified nodes and inherits dynamically from Main.',
  main: {
    workflow: baseMainObj.id,
    name: baseMainObj.name,
    versionId: baseMainObj.versionId,
    base_file: BASE_MAIN,
    base_file_sha256: sha256(fs.readFileSync(BASE_MAIN)),
    cand_file: OUT_MAIN,
    cand_file_sha256: sha256(outMainBytes),
    http_batching_nodes: [],
    nodes: revertNodes,
  },
  child: {
    workflow: baseChildObj.id,
    name: baseChildObj.name,
    versionId: baseChildObj.versionId,
    base_file: BASE_CHILD,
    base_file_sha256: sha256(fs.readFileSync(BASE_CHILD)),
    cand_file: OUT_CHILD,
    cand_file_sha256: sha256(outChildBytes),
    nodes: [],
  },
};
fs.writeFileSync(OUT_REVERT, toAsciiJson(revertSpec), 'utf8');

const summary = {
  ok: true,
  package: 'REV10-43379',
  base_lib_sha16: repJson.base_lib_sha16,
  new_lib_sha16: repJson.new_lib_sha16,
  base_map_sha16_engine: repJson.base_map_sha16_engine,
  new_map_sha16_engine: repJson.new_map_sha16_engine,
  lib_lines_changed: repJson.lib_lines_changed,
  map_n_changed: repJson.map_n_changed,
  nodes_changed: revertNodes.map(n => n.node),
  child_changed: repJson.child_changed,
  files: [
    ['candidate/patch_rev10.json', fs.readFileSync(PATCH_PATH)],
    ['candidate/wf_main_rev10_candidate.json', outMainBytes],
    ['candidate/wf_child_rev10_candidate.json', outChildBytes],
    ['candidate/revert_rev10.json', fs.readFileSync(OUT_REVERT)],
  ].map(([f, b]) => ({ file: f, bytes: b.length, md5: md5(b), sha256: sha256(b) })),
};
console.log(JSON.stringify(summary, null, 2));
