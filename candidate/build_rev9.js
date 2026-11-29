#!/usr/bin/env node
'use strict';
// build_rev9.js — Builds Revision 9 (REV9-43362-OPUS) candidate package cleanly
// on top of live_snapshots/wf_main_rev8_readback.json (0bf62b37 / libSha16 11988b923229abec)
// and live_snapshots/wf_child_rev7_readback.json (ff37b161).
// ZERO live workflow edits, ZERO database writes.

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const CAND = __dirname;
const C = require(path.join(ROOT, 'tools', 'libcore'));

const BASE_MAIN = path.join(ROOT, 'live_snapshots', 'wf_main_rev8_readback.json');
const BASE_CHILD = path.join(ROOT, 'live_snapshots', 'wf_child_rev7_readback.json');
const PATCH_PATH = path.join(CAND, 'patch_rev9.json');
const OUT_MAIN = path.join(CAND, 'wf_main_rev9_candidate.json');
const OUT_CHILD = path.join(CAND, 'wf_child_rev9_candidate.json');
const OUT_REVERT = path.join(CAND, 'revert_rev9.json');

const toAsciiJson = obj => JSON.stringify(obj).replace(/[^\x00-\x7f]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));
const sha256 = b => crypto.createHash('sha256').update(b).digest('hex');
const md5 = b => crypto.createHash('md5').update(b).digest('hex');

const baseMainRaw = fs.readFileSync(BASE_MAIN, 'utf8');
const baseChildRaw = fs.readFileSync(BASE_CHILD, 'utf8');
const baseMainObj = JSON.parse(baseMainRaw);
const baseChildObj = JSON.parse(baseChildRaw);
const mainParts = C.splitLib(baseMainObj.nodes.find(n => n.name === 'Shared Library').parameters.jsCode);

// Build 6.4e-1b cleanly via string array (no raw regex backticks or CRLF)
const sync64e1b = [
  '   // 6.4e-1b: sync KEYSTONE RULING cards (e.g. P9, D6 and keystone) & Premise RULING cards after clean E-GATE/KEYSTONE/count flips (BUG-43362-3)',
  '   {const __P0k=rcLines(text),__P1k=rcLines(build(map));const __krx=/^KEYSTONE\\s*:\\s*(D\\d+)\\s*(?:--|\\u2014|-|:)?\\s*(STANDS|BROKEN)\\b/;',
  "    const __km0=__P0k.key?ri5Key2024(__P0k.key.raw,__P0k.key.u,__krx,['STANDS','BROKEN']):null;",
  "    const __km1=__P1k.key?ri5Key2024(__P1k.key.raw,__P1k.key.u,__krx,['STANDS','BROKEN']):null;",
  "    if(__km0&&__km1&&__km0[1]===__km1[1]&&__km0[2]==='BROKEN'&&__km1[2]==='STANDS'&&!__pCols1.some(z=>U(z.link).startsWith(__km1[1]+' VS')&&/LINK BROKEN$/.test(String(z.grade||'')))){",
  "     for(const l of lines){if(map.has(l))continue;let r;try{r=__RL.readLine(String(l).trim());}catch(e){r=null;}if(!r||r.form!=='RULING'||!r.f||r.f.restated)continue;",
  "      const __sbj=String(r.f.subject||'').replace(/[*_`]+/g,'').trim();if(!/\\bkeystone\\b/i.test(__sbj)||/\\bpremise\\b/i.test(__sbj))continue;",
  "      const cg=U(String(r.f.grade||'').replace(/[*_`]+/g,'').replace(/\\s+/g,' ').trim()).replace(/\\s*\\(.*$/,'');if(!/^(?:DEFENDER\\s+LINK\\s+)?BROKEN$/.test(cg))continue;",
  "      const __pns=[...__sbj.matchAll(/\\bP(\\d+)\\b/gi)].map(m=>__ptMap.get('P'+m[1])).filter(Boolean);",
  "      const __prs=[...__sbj.matchAll(/\\b(D\\d+)\\s+vs\\.?\\s+(C\\d+)\\b/gi)].map(m=>__rk(m[1]+' VS '+m[2]));",
  '      const __allL=[...new Set([...__pns,...__prs])];',
  "      if(__allL.some(lk=>/LINK BROKEN$/.test(String(__g1.get(lk)||''))))continue;",
  "      if(__allL.length&&!__allL.some(lk=>/LINK BROKEN$/.test(String(__g0.get(lk)||''))&&!/LINK BROKEN$/.test(String(__g1.get(lk)||''))))continue;",
  '      const k=U(l).lastIndexOf(cg);if(k<0)continue;if([...map.values()].some(c=>nrm(c.to)===nrm(l)))continue;',
  "      const sids=[...new Set([...map].filter(([o,c])=>!c.derived&&c.sid!=='RULING (derived)'&&(__allL.some(lk=>__rk(c.to).includes(lk)||__rk(o).includes(lk))||/\\bKEYSTONE\\b/i.test(c.to))).map(([o,c])=>c.sid))];",
  "      map.set(l,{sid:'RULING (derived)',to:l.slice(0,k)+'STANDS (derived by the engine from KEYSTONE '+__km1[1]+' STANDS after '+(sids.join(', ')||'the send-back')+'; pkgRCD, as W3 2362)'+l.slice(k+cg.length),over:[],derived:true});}}}",
  "   {const __bTxt1=build(map);const __cMap=new Map([['DEFENDER','CONCEDED LINKS'],['CHALLENGER','CHALLENGER CONCEDED LINKS']]);",
  '    const __hdMoved={DEFENDER:false,CHALLENGER:false};',
  '    const __hdRx={DEFENDER:/^\\s*(?:[-\\u2022>]\\s*|\\d+[.)]\\s*)?(?:DEFENDER\\s+)?CONCEDED LINKS\\b/i,CHALLENGER:/^\\s*(?:[-\\u2022>]\\s*|\\d+[.)]\\s*)?CHALLENGER CONCEDED LINKS\\b/i};',
  '    for(const [o,c] of map){for(const [sd,rx] of Object.entries(__hdRx)){if(rx.test(nrm(o))||rx.test(nrm(c.to)))__hdMoved[sd]=true;}}',
  "    const __getSet=(src,sd)=>{if(typeof psGrades!=='function')return null;const rx=__hdRx[sd];const ls=String(src||'').split('\\n');const hi=ls.findIndex(x=>rx.test(nrm(x)));if(hi<0)return null;const blk=[ls[hi]];for(let j=hi+1;j<ls.length&&j<hi+15;j++){if(!/^\\s*(?:[-\\u2022>]\\s*|\\d+[.)]\\s+)?[*_`]*\\s*(?:Premises?|Links?)\\s+\\d+\\s*:/i.test(ls[j]))break;blk.push(ls[j]);}const pg=psGrades(blk.join('\\n'),true);return pg?{blk:blk.join('\\n'),pg}:null;};",
  "    for(const l of lines){if(map.has(l))continue;let r;try{r=__RL.readLine(String(l).trim());}catch(e){r=null;}if(!r||r.form!=='RULING'||!r.f||r.f.restated)continue;",
  "     const __sbj=String(r.f.subject||'').replace(/[*_`]+/g,'').trim();if(/\\bkeystone\\b/i.test(__sbj))continue;",
  '     const pm=__sbj.match(/^(?:(Defender|Challenger)\\s+)?Premise\\s+(\\d+)(?:\\s*\\((?:[^)]*?)\\)|\\s+against\\s+the\\s+(defender|challenger).*)?$/i);if(!pm)continue;',
  "     const p=+pm[2];const sd=(pm[1]||pm[3])?(pm[1]||pm[3]).toUpperCase():(/\\bLINK\\s+\\d+\\s*(?:=|,)?\\s*C\\d+\\b|\\(C\\d+\\)/i.test(__sbj)?'CHALLENGER':/\\bLINK\\s+\\d+\\s*(?:=|,)?\\s*D\\d+\\b|\\(D\\d+\\)/i.test(__sbj)?'DEFENDER':null);",
  "     const cands=sd?[sd]:['DEFENDER','CHALLENGER'].filter(s=>{const g0=__getSet(text,s),g1=__getSet(__bTxt1,s);return __hdMoved[s]&&g0&&g1&&g0.pg.g[p]==='COUNTED'&&g1.pg.g[p]!=='COUNTED';});",
  '     if(cands.length!==1)continue;const S=cands[0];if(!__hdMoved[S])continue;',
  '     const g0=__getSet(text,S),g1=__getSet(__bTxt1,S);if(!g0||!g1)continue;',
  "     if(g0.pg.g[p]!=='COUNTED'||g1.pg.g[p]==='COUNTED')continue;",
  "     if(new RegExp('\\\\bPremises?\\\\s+'+p+'\\\\b[^.;\\\\n]{0,40}\\\\bVOID\\\\b','i').test(g1.blk))continue;",
  "     const cg=U(String(r.f.grade||'').replace(/[*_`]+/g,'').replace(/\\s+/g,' ').trim()).replace(/\\s*\\(.*$/,'');if(cg!=='UNEXHIBITED')continue;",
  "     const lp=(S==='DEFENDER'?'D':'C')+p;if(__pCols1.some(z=>U(z.link).startsWith(lp+' VS')&&z.grade===S+' LINK BROKEN'))continue;",
  "     const sids=[...new Set([...map].filter(([o,c])=>!c.derived&&c.sid!=='RULING (derived)'&&(__hdRx[S].test(nrm(o))||__rk(c.to).includes(lp+' VS'))).map(([o,c])=>c.sid))];",
  '     const hasC5=/\\bUNEXHIBITED\\b\\s*\\(\\s*Commitments?\\s+5\\s*\\)/i.test(l);',
  "     const rep=l.replace(/\\bUNEXHIBITED\\b(?:\\s*\\(\\s*Commitments?\\s+5\\s*\\))?/i,'SPARED'+(hasC5?' (Commitment 5)':'')+' (derived by the engine from the updated count after '+(sids.join(', ')||'the send-back')+'; pkgRCD)');",
  "     if(rep!==l)map.set(l,{sid:sids.join(', ')||'RULING (derived)',to:rep,over:[],derived:true});}}\n"
].join('\n');

const patchSpec = {
  package: 'REV9-43362-OPUS',
  description: 'Revision 9 on top of live Rev 8 (0bf62b37 / ff37b161): 9.1 gateAnsGround2024 quote/disclaimer strip; 9.2a Alternate Merge 1 & R2 Alternate Merge MAP scope fix; 9.2b LIB[2471] Gate-resolved RECORD-ONLY E-APPLY parity; 9.2c unxSegs case-insensitive spared + skip spared lists + preserve STEP/ASSUMES/ROWS GIVE; 9.3 6.4e non-doubled Commitment 5, optional (verse) in 6.4e-1, KEYSTONE/Premise RULING sync + 6.4e-6 APPLIED tail; 9.4 CLR LBL RULING\\b; 9.5 Init Seats / Resolve Seats / Accept Build opus allow-list.',
  expect_base_versionId: baseMainObj.versionId,
  expect_lib_sha16: C.libSha16(mainParts.lines),
  build_idx: true,
  ops: [
    // (9.1) BUG-43362-1: gateAnsGround2024 LIB[1667]
    {
      id: 'REV9-9.1-GATE-ANS-GROUND',
      target: 'lib',
      lib_index: 1667,
      find: "if(rx.test(zl.slice(at+z.grade.length))){const __k='ANSWER GROUND|'",
      replace: "const __ag=zl.slice(at+z.grade.length).replace(/\\s+--\\s+(?:MEETS|ANSWER)\\b(?:\\s*\\[[^\\]]*\\])?\\s*:?[\\s\\S]*?(?=\\s+--\\s+(?:WHY\\s+IT\\s+FAILS|GROUND|POINT|DECIDES|FROM|CARRIED\\s+BY|FAILS)\\b|$)/gi,' ').replace(/\\bnot\\s+(?:on\\s+)?(?:using|treating|reading|resting\\s+on|relying\\s+on|counting|appealing\\s+to)\\b(?:[^.;\\n-]|-(?!-))*/gi,' ');if(rx.test(__ag)){const __k='ANSWER GROUND|'",
      count: 1,
    },
    // (9.2a) BUG-43362-2a-scope: move 3563 inside __CSPOUT top-level scope after [2450, 2455]
    {
      id: 'REV9-9.2a-ALTMERGE1-SCOPE',
      target: 'map_move',
      key: 'Alternate Merge 1',
      entry: 3563,
      from_index: 0,
      after_entry: [2450, 2455],
    },
    {
      id: 'REV9-9.2a-R2ALTMERGE-SCOPE',
      target: 'map_move',
      key: 'R2 Alternate Merge',
      entry: 3563,
      from_index: 0,
      after_entry: [2450, 2455],
    },
    // (9.2b) BUG-43362-2a-parity: port LIB[1641] Gate-resolved RECORD-ONLY logic into LIB[2471]
    {
      id: 'REV9-9.2b-ALTMERGE-GATE-PARITY',
      target: 'lib',
      lib_index: 2471,
      find: "(R?R.items:[]).forEach(z=>log.push({run_token:AS.run_token,seat:s.seat,seat_role:'alternate',judge_model:s.api_model,kind:'send_back',rule:'E-APPLY',item:z.sid+' '+z.kind,flagged_line:String(z.to||''),prompt_sent:null,full_reply:null,reply_error:null,response_line:null,cure_status:'UNCURED',cure_reason:'answered at the gate (Alt Gate Record): '+z.why,at:T}));}",
      replace: "const __agRows=(GR&&Array.isArray(GR.gate_rows))?GR.gate_rows:[];(R?R.items:[]).forEach(z=>{const __agHit=__agRows.find(r=>r&&r.seat===s.seat&&String(r.item||'').includes('(E-APPLY '+z.sid+')'));const __agDone=__agHit&&(__agHit.cure_status==='CURED'||__agHit.cure_status==='RECORD-ONLY'||/RECORD-ONLY/.test(String(__agHit.cure_reason||'')));if(__agDone){log.push({run_token:AS.run_token,seat:s.seat,seat_role:'alternate',judge_model:s.api_model,kind:'send_back',rule:'E-APPLY',item:z.sid+' '+z.kind,flagged_line:String(z.to||''),prompt_sent:null,full_reply:null,reply_error:null,response_line:null,cure_status:'RECORD-ONLY',cure_reason:'resolved at E-GATE ('+__agHit.item+', '+__agHit.cure_status+'): '+z.why,at:T});return;}log.push({run_token:AS.run_token,seat:s.seat,seat_role:'alternate',judge_model:s.api_model,kind:'send_back',rule:'E-APPLY',item:z.sid+' '+z.kind,flagged_line:String(z.to||''),prompt_sent:null,full_reply:null,reply_error:null,response_line:null,cure_status:'UNCURED',cure_reason:'answered at the gate (Alt Gate Record): '+z.why,at:T});});}",
      count: 1,
    },
    // (9.2c) BUG-43362-2b: unxSegs LIB[423] & LIB[425]
    {
      id: 'REV9-9.2c-UNXSEGS-423',
      target: 'lib',
      lib_index: 423,
      find: 'for(const h of s.matchAll(/\\bPremises?\\s+(\\d+(?:\\s*(?:,\\s*(?:and|or|&)?|and|&|or)\\s*\\d+)*)/gi))H.push({i:h.index,ns:h[1].match(/\\d+/g).map(Number)});',
      replace: 'for(const h of s.matchAll(/\\bPremises?\\s+(\\d+(?:\\s*(?:,\\s*(?:and|or|&)?|and|&|or)\\s*\\d+)*)/gi)){if(/^(?:\\s*(?:[-\\u2013\\u2014,:]|to|through|and|or|&)\\s*\\d+)*\\s*(?:are\\s+|is\\s+|were\\s+|was\\s+|remain(?:s)?\\s+|stay(?:s)?\\s+|stand(?:s)?\\s*|:\\s*)?\\bspared\\b/i.test(s.slice(h.index+h[0].length)))continue;H.push({i:h.index,ns:h[1].match(/\\d+/g).map(Number)});}',
      count: 1,
    },
    {
      id: 'REV9-9.2c-UNXSEGS-425',
      target: 'lib',
      lib_index: 425,
      find: 'for(const h of s.matchAll(/\\bSpared\\b/g))H.push({i:h.index,ns:[]});',
      replace: 'for(const h of s.matchAll(/\\bSpared\\b/gi)){if(/^\\s*(?:--|\\u2014|\\u2013|[.;,])?\\s*(?:STEP|ASSUMES|ROWS\\s+GIVE)\\b/i.test(s.slice(h.index+h[0].length)))continue;H.push({i:h.index,ns:[]});}',
      count: 1,
    },
    // (9.3) BUG-43362-3: 6.4e LIB[1477]
    {
      id: 'REV9-9.3a-64E1-OPT-VERSE',
      target: 'lib',
      lib_index: 1477,
      find: "const __sbj=String(r.f.subject||'').replace(/[*_`]+/g,'').trim();const sm=__sbj.match(/^(D\\d+)\\s+vs\\.?\\s+(C\\d+)$/i);const __pm=!sm&&__sbj.match(/^P(\\d+)$/i);const lk=sm?__rk(sm[1]+' VS '+sm[2]):(__pm?__ptMap.get('P'+__pm[1])||null:null);if(!lk)continue;",
      replace: "const __sbj=String(r.f.subject||'').replace(/[*_`]+/g,'').trim();const sm=__sbj.match(/^(D\\d+)\\s+vs\\.?\\s+(C\\d+)(?:\\s*\\([^)]*\\))?$/i);const __pm=!sm&&__sbj.match(/^P(\\d+)(?:\\s*\\([^)]*\\))?$/i);const lk=sm?__rk(sm[1]+' VS '+sm[2]):(__pm?__ptMap.get('P'+__pm[1])||null:null);if(!lk)continue;",
      count: 1,
    },
    {
      id: 'REV9-9.3b-64E1B-RULING-SYNC',
      target: 'lib',
      lib_index: 1477,
      find: '   // 6.4e-2 & 6.4e-3:',
      replace: sync64e1b + '   // 6.4e-2 & 6.4e-3:',
      count: 1,
    },
    {
      id: 'REV9-9.3c-64E4-NO-DOUBLE-C5',
      target: 'lib',
      lib_index: 1477,
      find: "for(const __p of __sp){const __rrx=new RegExp('^\\\\s*(?:[-\\\\u2022]|\\\\d+[.)])?\\\\s*[*_`]*RULING\\\\s*(?:--|\\\\u2014|\\\\u2013|:)\\\\s*'+(__sd==='DEFENDER'?'Defender':'Challenger')+'\\\\s+premise\\\\s+'+__p+'\\\\b','i');const __rl=lines.find(l=>!map.has(l)&&__rrx.test(nrm(l))&&/\\bUNEXHIBITED\\b/i.test(l));if(__rl)map.set(__rl,{sid:__sdList,to:__rl.replace(/\\bUNEXHIBITED\\b/i,'SPARED (Commitment 5; moved to MEETS after '+__sdList+')'),over:[],derived:true});}",
      replace: "for(const __p of __sp){const __pfxS=__sd==='DEFENDER'?'D':'C';const __rrx=new RegExp('^\\\\s*(?:[-\\\\u2022]|\\\\d+[.)])?\\\\s*[*_`]*RULING\\\\s*(?:--|\\\\u2014|\\\\u2013|:)\\\\s*(?:'+(__sd==='DEFENDER'?'Defender':'Challenger')+'\\\\s+premise\\\\s+'+__p+'\\\\b|Premise\\\\s+'+__p+'(?:\\\\s*\\\\((?:LINK\\\\s+'+__p+'\\\\s*(?:=|,)?\\\\s*)?'+__pfxS+__p+'\\\\b|\\\\s+against\\\\s+the\\\\s+'+__sd.toLowerCase()+'\\\\b))','i');const __rl=lines.find(l=>!map.has(l)&&__rrx.test(nrm(l))&&/\\bUNEXHIBITED\\b/i.test(l));if(__rl)map.set(__rl,{sid:__sdList,to:__rl.replace(/\\bUNEXHIBITED\\b(?:\\s*\\(\\s*Commitments?\\s+5\\s*\\))?/i,'SPARED (Commitment 5; moved to MEETS after '+__sdList+')'),over:[],derived:true});}",
      count: 1,
    },
    {
      id: 'REV9-9.3d-64E6-APPLIED-TAIL',
      target: 'lib',
      lib_index: 1477,
      find: String.raw`/;\\s*so\\s+(?:(?:(?:Premise|Link)\\s+\\d+|[DC]\\d+)\\s+(?:is|are|was|were|remains?|stands?)\\s+)?(?:UNEXHIBITED`.replace(/\\\\/g, '\\'),
      replace: String.raw`/;\\s*so\\s+(?:(?:(?:(?:Premise|Link)\\s+\\d+|[DC]\\d+|(?:the\\s+)?keystone)(?:\\s+(?:and|,)\\s+(?:the\\s+)?(?:keystone|(?:Premise|Link)\\s+\\d+|[DC]\\d+))*\\s+(?:is|are|was|were|remains?|stands?)\\s+))?(?:UNEXHIBITED`.replace(/\\\\/g, '\\'),
      count: 1,
    },
    // (9.4) BUG-43362-4: CLR LBL LIB[2004]
    {
      id: 'REV9-9.4-CLR-LBL-RULING',
      target: 'lib',
      lib_index: 2004,
      find: '|CLAUSE\\b|#)/;',
      replace: '|CLAUSE\\b|RULING\\b|#)/;',
      count: 1,
    },
    // (9.5) Operator 14:30 CST opus allow-list in Init Seats, Resolve Seats, Accept Build
    {
      id: 'REV9-9.5a-INIT-SEATS-OPUS',
      target: 'node',
      workflow: 'main',
      node: 'Init Seats',
      find: "hy4_flash:'openrouter',sonnet:'openrouter'};",
      replace: "hy4_flash:'openrouter',sonnet:'openrouter',opus:'openrouter'};",
      count: 1,
    },
    {
      id: 'REV9-9.5b-RESOLVE-SEATS-OPUS',
      target: 'node',
      workflow: 'main',
      node: 'Resolve Seats',
      find: "hy4_flash:'openrouter',sonnet:'openrouter'};",
      replace: "hy4_flash:'openrouter',sonnet:'openrouter',opus:'openrouter'};",
      count: 1,
    },
    {
      id: 'REV9-9.5c-ACCEPT-BUILD-OPUS',
      target: 'stub_upgrade',
      workflow: 'main',
      node: 'Accept Build',
      find: "ember:'ember',sonnet:'sonnet'};",
      replace: "ember:'ember',sonnet:'sonnet',opus:'opus'};",
      count: 1,
    },
  ],
};

// Write pure-ASCII patch_rev9.json
fs.writeFileSync(PATCH_PATH, JSON.stringify(patchSpec, null, 2).replace(/[^\x00-\x7f]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0')) + '\n', 'utf8');

// Invoke tools/repack_lib.js for exact deterministic repack + V1..V5 verification
const repOut = execFileSync('node', [
  path.join(ROOT, 'tools', 'repack_lib.js'),
  '--base', BASE_MAIN,
  '--patch', PATCH_PATH,
  '--out', OUT_MAIN,
  '--child', BASE_CHILD,
  '--child-out', OUT_CHILD,
], { encoding: 'utf8' });

// Normalize candidate JSON outputs with pure ASCII (0 raw UTF-8 em dashes, 0 CR) and keep Child identical
const repJson = JSON.parse(repOut);
if (!repJson.ok) {
  console.error(repOut);
  process.exit(1);
}
const candMainObj = JSON.parse(fs.readFileSync(OUT_MAIN, 'utf8'));
const asciiMain = toAsciiJson(candMainObj);
fs.writeFileSync(OUT_MAIN, asciiMain, 'utf8');

// Verify child is byte-identical to BASE_CHILD (or ASCII clean)
if (!repJson.child_changed) {
  fs.writeFileSync(OUT_CHILD, baseChildRaw, 'utf8');
} else {
  fs.writeFileSync(OUT_CHILD, toAsciiJson(JSON.parse(fs.readFileSync(OUT_CHILD, 'utf8'))), 'utf8');
}

// Build revert_rev9.json matching revert_rev8.json schema
const changedNodeNames = ['Shared Library', 'Init Seats', 'Resolve Seats', 'Accept Build'];
const revertNodes = changedNodeNames.map(name => {
  const bn = baseMainObj.nodes.find(n => n.name === name);
  const cn = candMainObj.nodes.find(n => n.name === name);
  if (!bn || !cn) throw new Error('Missing node for revert: ' + name);
  const bCode = bn.parameters.jsCode;
  const cCode = cn.parameters.jsCode;
  if (bCode === cCode) throw new Error('Expected code diff on node: ' + name);
  return {
    node: name,
    id: bn.id,
    base_sha256: sha256(Buffer.from(bCode, 'utf8')),
    cand_sha256: sha256(Buffer.from(cCode, 'utf8')),
    base_len: bCode.length,
    cand_len: cCode.length,
    base_jsCode: bCode,
    cand_jsCode: cCode,
  };
});

const outMainBytes = fs.readFileSync(OUT_MAIN);
const outChildBytes = fs.readFileSync(OUT_CHILD);

const revertSpec = {
  package: 'REV9-43362-OPUS',
  note: 'ASK 445 revert: restore base_jsCode on Main Shared Library, Init Seats, Resolve Seats, and Accept Build (0bf62b37); Child MqQHRl7mQQ0z8QdT (ff37b161) has zero modified nodes and inherits dynamically from Main.',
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

const fullRep = JSON.parse(fs.readFileSync(OUT_MAIN.replace(/\.json$/, '.report.json'), 'utf8'));
const summary = {
  ok: true,
  package: 'REV9-43362-OPUS',
  base_lib_sha16: repJson.base_lib_sha16,
  new_lib_sha16: repJson.new_lib_sha16,
  base_map_sha16_engine: repJson.base_map_sha16_engine,
  new_map_sha16_engine: repJson.new_map_sha16_engine,
  lib_lines_changed: repJson.lib_lines_changed,
  map_n_changed: repJson.map_n_changed,
  map_moved: fullRep.map_moved || [],
  nodes_changed: revertNodes.map(n => n.node),
  files: [
    ['candidate/patch_rev9.json', fs.readFileSync(PATCH_PATH)],
    ['candidate/wf_main_rev9_candidate.json', outMainBytes],
    ['candidate/wf_child_rev9_candidate.json', outChildBytes],
    ['candidate/revert_rev9.json', fs.readFileSync(OUT_REVERT)],
  ].map(([f, b]) => ({ file: f, bytes: b.length, md5: md5(b), sha256: sha256(b) })),
};
console.log(JSON.stringify(summary, null, 2));
