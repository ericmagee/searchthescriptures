#!/usr/bin/env node
'use strict';
/**
 * candidate/build_rev8.js
 *
 * Builds local staging package REV8-V4A-KUNX on top of live Rev 7 Main (04d665da) and Child (ff37b161):
 *   - Keeps full Phase 3 4-layer E-LAY enforcement (V4a, zero ADVERSE-* TRIAL revert).
 *   - Fix 8.1: K-V Cure parser + prompt clarification (LIB[818], LIB[926,929], LIB[1157..1166]).
 *   - Fix 8.2: Send Back Record bare RETRACTED: parser (LIB[312..313], LIB[2770..2773]).
 *   - Fix 8.3: sga3Append2024 en-dash range expansion + case-insensitive split (LIB[1397,1399,1428]).
 *   - Fix 8.4a: Alternate Merge Seat post-Gate E-APPLY RECORD-ONLY logging (LIB[1641]).
 *   - Fix 8.4b: 6.4e-6 APPLIED tail sync for D<n>/C<n> and BROKEN preserving trailing clauses (LIB[1477]).
 *   - Fix 8.5: K-UNX symmetric answer-block [L1] scoping + pre-ASSUMES quote support (LIB[448,454], per @forensics-code #222).
 *   - Child workflow (MqQHRl7mQQ0z8QdT): verified zero edits needed (inherits Main Shared Library dynamically via ASK 578).
 *
 * Writes ONLY staging files in candidate/ and scratch_tmp/rev8_build/. Zero live n8n or DB writes.
 */

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
const C = require(path.join(ROOT, 'tools', 'libcore'));
const { unpack } = require(path.join(ROOT, 'tools', 'unpack_lib'));

const BASE_MAIN = path.join(ROOT, 'live_snapshots', 'wf_main_rev7_readback.json');
const BASE_CHILD = path.join(ROOT, 'live_snapshots', 'wf_child_rev7_readback.json');
const PATCH_OUT = path.join(ROOT, 'candidate', 'patch_rev8.json');
const CAND_MAIN = path.join(ROOT, 'candidate', 'wf_main_rev8_candidate.json');
const CAND_CHILD = path.join(ROOT, 'candidate', 'wf_child_rev8_candidate.json');
const REVERT_OUT = path.join(ROOT, 'candidate', 'revert_rev8.json');

const TMP_DIR = path.join(ROOT, 'scratch_tmp', 'rev8_build');
const TMP_MAIN_REPACKED = path.join(TMP_DIR, 'wf_main_repacked.json');
const TMP_CHILD_REPACKED = path.join(TMP_DIR, 'wf_child_repacked.json');
const TMP_UNPACK_MAIN = path.join(TMP_DIR, 'unpack_main');
const TMP_UNPACK_CHILD = path.join(TMP_DIR, 'unpack_child');

function countOcc(haystack, needle) {
  let c = 0;
  let i = -1;
  while ((i = haystack.indexOf(needle, i + 1)) >= 0) c++;
  return c;
}

function assertOnce(haystack, needle, label) {
  const c = countOcc(haystack, needle);
  if (c !== 1) throw new Error(label + ': expected 1 occurrence, got ' + c + ' for: ' + needle.slice(0, 140));
}

function toAsciiJson(obj) {
  return JSON.stringify(obj).replace(/[\u0080-\uffff]/g, ch => '\\u' + ch.charCodeAt(0).toString(16).padStart(4, '0'));
}

function main() {
  fs.mkdirSync(TMP_DIR, { recursive: true });

  const baseMainRaw = fs.readFileSync(BASE_MAIN, 'utf8');
  const baseChildRaw = fs.readFileSync(BASE_CHILD, 'utf8');
  const baseMainObj = C.loadWorkflow(baseMainRaw);
  const baseChildObj = C.loadWorkflow(baseChildRaw);
  const baseMainWf = baseMainObj.wf;
  const baseChildWf = baseChildObj.wf;

  if (baseMainWf.nodes.length !== 431) throw new Error('Expected 431 Main nodes, got ' + baseMainWf.nodes.length);
  if (baseChildWf.nodes.length !== 155) throw new Error('Expected 155 Child nodes, got ' + baseChildWf.nodes.length);

  const sp = C.splitLib(baseMainWf.nodes.find(n => n.name === 'Shared Library').parameters.jsCode);
  const L = sp.lines;
  const baseSha16 = C.libSha16(L);
  if (baseSha16 !== '6ee24e98a2a1d7ac') throw new Error('Unexpected base Rev 7 libSha16: ' + baseSha16);

  const ops = [];
  const pushOp = (id, lib_index, find, replace) => {
    assertOnce(L[lib_index], find, id + ' LIB[' + lib_index + ']');
    ops.push({ id, target: 'lib', lib_index, find, replace, count: 1 });
  };

  // --- Fix 8.1: K-V Cure parser + prompt clarification ---
  pushOp(
    'REV8-8.1a-KV-PROMPT',
    818,
    'or by regrading the premise in one RESTATED line for that count (SUPPORTED or NARROWED; or counted UNEXHIBITED or CONCEDED, with CORRECTED COUNT and the CORRECTED STANDING that count makes true)',
    'or by regrading the premise in a RESTATED line for that count (e.g. RESTATED: CONCEDED LINKS: Premise <n> is SUPPORTED ..., or RESTATED: CONCEDED LINKS: <count> -- Premise <n> is SUPPORTED or NARROWED; or counted UNEXHIBITED or CONCEDED, with CORRECTED COUNT and the CORRECTED STANDING that count makes true)'
  );
  pushOp(
    'REV8-8.1b-CURELINES-CONCEDED-TRY',
    926,
    "if(k[1]==='RESTATED'&&((R.form&&f.restated)||(R.form==null&&R.tried==='RESTATED'))){",
    "if(k[1]==='RESTATED'&&((R.form&&f.restated)||(R.form==null&&(R.tried==='RESTATED'||R.tried==='CONCEDED')))){"
  );
  pushOp(
    'REV8-8.1c-CURELINES-NOCOUNT-LAB',
    929,
    "if((m=r.match(LAB))){o.restated.push({link:m[1].toUpperCase(),grade:null,text:r.slice(m[0].length),line:l});continue;}",
    "if((m=r.match(/^((?:CHALLENGER\\s+)?CONCEDED\\s+LINKS)\\s*:/i))||(m=r.match(LAB))){o.restated.push({link:m[1].replace(/\\s+/g,' ').toUpperCase(),grade:null,text:r.slice(m[0].length),line:l});continue;}"
  );

  // Fix 8.1d: Multi-line rc loop + en-dash range expansion + STILL_VOID guard + non-RESTATED fallback (LIB[1157..1166])
  const r1157 = "   const __kvRegraded=(txt,lineRef)=>{const __t=String(txt||'');const sg=kvSegments(lab+': '+__t,x.side).find(z=>z.ns.includes(x.premise));";
  const r1158 = "    if(!sg){const T=__t.replace(/\\bPremises?\\s+(\\d+)\\s*[\\u2013\\u2014-]\\s*(\\d+)\\b/gi,(_,a,b)=>{const o=[];for(let k=+a;k<=+b;k++)o.push(k);return 'Premises '+o.join(', ');});const segs=[];{const __ms=[];let __wm;PW_SEG.lastIndex=0;while((__wm=PW_SEG.exec(T)))__ms.push({i:__wm.index+__wm[1].length,own:pwOwn2024(__wm[2]),ns:pwNums2024(__wm[3])});__ms.forEach((__z,__k)=>{if((!__z.own||__z.own===x.side)&&__z.ns.includes(x.premise))segs.push(T.slice(__z.i,__k+1<__ms.length?__ms[__k+1].i:T.length).split(/[.!?]/)[0].trim());});}if(!segs.length){const re=new RegExp('\\\\bpremises?\\\\s+(?:\\\\d+\\\\s*(?:,|and|&)\\\\s*)*'+x.premise+'\\\\b[^.;]{0,160}','i');const m=T.match(re);if(m&&m[0])segs.push(m[0]);}const __uc=s=>/\\b(?:UNEXHIBITED|CONCEDED)\\b/.test(String(s).replace(/\\b(?:not|never|no\\s+longer|none|neither|no|0|zero)\\s+(?:be\\s+|been\\s+|ruled\\s+|counted\\s+as\\s+)?(?:(?:UNEXHIBITED|CONCEDED)(?:\\s+(?:or|nor|\\/)\\s+(?:UNEXHIBITED|CONCEDED))*)\\b/gi,' '));const seg=segs.find(__uc)||segs.find(s=>/\\b(?:SUPPORTED|NARROWED|SPARED|STANDS)\\b/i.test(s)&&!__uc(s))||segs.find(s=>/\\b(?:not|never|no\\s+longer)\\s+(?:(?:be|been)\\s+)?(?:(?:(?!(?:only|merely|just|simply|solely|because|since|but|yet|even|if|unless|whether)\\b)[\\w'\\u2019-]+\\s+)?(?:as|[\\w'\\u2019-]+(?:ed|en)|held|found|shown|made|kept|left|read)\\s+)?(?:as\\s+)?VOID\\b(?!\\s+of\\b)/i.test(s)&&!__uc(s))||segs[0]||'';";
  const r1159 = "     if((/\\b(?:SUPPORTED|NARROWED|SPARED|STANDS)\\b/i.test(seg)||/\\b(?:not|never|no\\s+longer)\\s+(?:(?:be|been)\\s+)?(?:(?:(?!(?:only|merely|just|simply|solely|because|since|but|yet|even|if|unless|whether)\\b)[\\w'\\u2019-]+\\s+)?(?:as|[\\w'\\u2019-]+(?:ed|en)|held|found|shown|made|kept|left|read)\\s+)?(?:as\\s+)?VOID\\b(?!\\s+of\\b)/i.test(seg))&&!__uc(seg))return res('CURED','regraded in the restated count: '+seg.slice(0,120),[lineRef]);";
  const r1160 = "     if(/\\b(?:UNEXHIBITED|CONCEDED)\\b/.test(seg)){const cs=o.count.filter(c=>c.side===x.side);const ns=[...new Set(cs.map(c=>c.n))];const ss=o.standing.filter(s=>s.side===x.side);const sv=[...new Set(ss.map(s=>s.st))];const ls=[lineRef].concat(cs.map(c=>c.line),ss.map(s=>s.line));";
  const r1161 = "      if(ns.length!==1||ns[0]<=(x.conc||0))return res('UNCURED','the restated count counts premise '+x.premise+' but no single CORRECTED COUNT above '+(x.conc||0)+' for '+x.side,ls);";
  const r1162 = "      const want=(sv.length===1&&(sv[0]==='COLLAPSED'||sv[0]==='PROP-DEPENDENT'))?sv[0]:((x.st==='COLLAPSED'||x.st==='PROP-DEPENDENT')?x.st:'PROP-DEPENDENT');  const got=sv.length===1?sv[0]:(x.st||null);if(got!==want)return res('UNCURED','count '+ns[0]+' of '+(x.L||'?')+' makes the '+x.side+' standing '+want+'; it reads '+(got||'none'),ls);";
  const r1163 = "      return res('CURED','counted: '+x.side+' COUNT '+ns[0]+', STANDING '+want,ls);}";
  const r1164 = "     if(/\\bVOID\\b(?!\\s+of\\b)/i.test(seg))return {status:'STILL_VOID',why:'the restated count still rules premise '+x.premise+' VOID without the charge words and the kind',line:lineRef};return null;}";
  const r1165 = "    const v=kvRulingOk(sg.seg,x.premise,CH,UNI,R,x.side);if(v.ok)return res('CURED','the restated VOID ruling quotes the charge words ('+(v.q||v.why)+') and names the kind',[lineRef]);return {status:'STILL_VOID',why:'the restated count still rules premise '+x.premise+' VOID without the charge words and the kind',line:lineRef};};";
  const r1166 = "   let __kvLastUnc=null;for(const __rc of rc){const __r=__kvRegraded(__rc.text,__rc.line);if(__r){if(__r.status==='STILL_VOID'){__kvLastUnc=res('UNCURED',__r.why,[__r.line]);continue;}return __r;}}if(__kvLastUnc)return __kvLastUnc;{const __kvRp=respOf(x);if(__kvRp&&!/^\\s*NOT\\s+HELD\\b/i.test(__kvRp)&&/\\b(?:withdraw(?:s|n|ing)?|remov(?:e|ed|ing)|retract(?:s|ed|ing)|no\\s+longer|not\\s+(?:ruled\\s+|counted\\s+as\\s+)?void|regraded\\s+(?:SUPPORTED|SPARED|NARROWED|STANDS))\\b[\\s\\S]{0,60}\\bVOID\\b|\\bVOID\\b[\\s\\S]{0,60}\\b(?:withdraw(?:s|n|ing)?|remov(?:e|ed|ing)|retract(?:s|ed|ing)|spared|supported)\\b|\\bformer\\s+VOID\\s+ruling\\s+is\\s+removed\\b/i.test(__kvRp)){const __uw=String(cureUnwrap(reply&&reply.ok?reply.text:''));const __clRx=new RegExp('^\\\\s*(?:[-*\\\\u2022>]\\\\s*)?\\\\**\\\\s*(?:RESTATED\\\\s*:\\\\s*)?'+lab+'\\\\s*:\\\\s*(.*)$','im');const __clLines=__uw.split('\\n').filter(l=>__clRx.test(l.replace(/[*_`]+/g,'')));for(const __cl of __clLines){const __m=__cl.replace(/[*_`]+/g,'').match(__clRx);const __r=__kvRegraded(__m[1],__cl);if(__r&&__r.status==='CURED')return __r;}}}";

  const replKV = [r1157, r1158, r1159, r1160, r1161, r1162, r1163, r1164, r1165, r1166];
  for (let k = 0; k < 10; k++) {
    const idx = 1157 + k;
    if (L[idx] !== replKV[k]) pushOp('REV8-8.1d-KV-' + idx, idx, L[idx], replKV[k]);
  }

  // --- Fix 8.2: Send Back Record bare || RETRACTED: parser ---
  pushOp(
    'REV8-8.2a-PREPLY-HEAD',
    312,
    'P.REPLY=s=>{const m=s.match(/^(?:(SENDBACK|GATE)\\s*:?\\s*)?(?:ITEM\\s*)?#?\\s*([SG])\\s*(\\d+)\\s*:?\\s*\\|\\|\\s*(KEEP|CHANGE\\s+TO\\s*:?([\\s\\S]*?))\\s*(?:\\|\\|\\s*(.*))?$/i);if(!m)return null;',
    'P.REPLY=s=>{const m=s.match(/^(?:(SENDBACK|GATE)\\s*:?\\s*)?(?:ITEM\\s*)?#?\\s*([SG])\\s*(\\d+)\\s*:?\\s*\\|\\|\\s*(KEEP|(?:CHANGE\\s+TO\\s*:?|RETRACTED\\s*:)([\\s\\S]*?))\\s*(?:\\|\\|\\s*(.*))?$/i);if(!m)return null;'
  );
  pushOp(
    'REV8-8.2b-PREPLY-BODY',
    313,
    "const to=m[5]!=null?m[5].trim():null;return {kind:(m[1]||(m[2].toUpperCase()==='G'?'GATE':'SENDBACK')).toUpperCase(),id:m[2].toUpperCase()+m[3],answer:/^KEEP$/i.test(m[4])?'KEEP':'CHANGE',to,toRow:to?readLine(to.replace(/^[\"\\u201c]([\\s\\S]*)[\"\\u201d]$/,'$1')):null,sentence:(m[6]||'').trim()};};",
    "const __rawA=m[4].trim();const __isRet=/^RETRACTED\\s*:/i.test(__rawA);const to=__isRet?'RETRACTED: '+String(m[5]||'').trim():(m[5]!=null?m[5].trim():null);return {kind:(m[1]||(m[2].toUpperCase()==='G'?'GATE':'SENDBACK')).toUpperCase(),id:m[2].toUpperCase()+m[3],answer:/^KEEP$/i.test(__rawA)?'KEEP':'CHANGE',to,toRow:to?readLine(to.replace(/^[\"\\u201c]([\\s\\S]*)[\"\\u201d]$/,'$1')):null,sentence:(m[6]||'').trim()};};"
  );
  pushOp(
    'REV8-8.2c-SBR-2770',
    2770,
    "const m0=l.match(/SENDBACK\\s*:?\\s*(?:ITEM\\s*)?#?\\s*(S\\s*\\d+)\\s*:?\\s*\\|\\|\\s*(KEEP|CHANGE\\s+TO\\s*:?([\\s\\S]*?))\\s*(?:\\|\\|\\s*(.*))?$/i);const same=m0&&m0[1].replace(/\\s+/g,'').toUpperCase()===id&&(/^KEEP$/i.test(m0[2].trim())?'KEEP':'CHANGE')===r.f.answer;",
    "const m0=l.match(/SENDBACK\\s*:?\\s*(?:ITEM\\s*)?#?\\s*(S\\s*\\d+)\\s*:?\\s*\\|\\|\\s*(KEEP|CHANGE\\s+TO\\s*:?([\\s\\S]*?)|RETRACTED\\s*:?([\\s\\S]*?))\\s*(?:\\|\\|\\s*(.*))?$/i);const same=m0&&m0[1].replace(/\\s+/g,'').toUpperCase()===id&&(/^KEEP$/i.test(m0[2].trim())?'KEEP':'CHANGE')===r.f.answer;const __m0to=m0&&m0[4]!=null?('RETRACTED: '+m0[4].trim()):(m0?m0[3]||'':'');const __m0why=m0?(m0[5]||''):'';"
  );
  pushOp(
    'REV8-8.2d-SBR-2771',
    2771,
    "if(!A[id])A[id]=same?{ans:r.f.answer,to:(m0[3]||'').trim(),why:(J?String(m0[4]||'').replace(/\"\\s*,?\\s*[}\\]]*\\s*$/,''):String(m0[4]||'')).trim(),line:l}:{ans:r.f.answer,to:String(r.f.to||'').trim(),why:(J?String(r.f.sentence||'').replace(/\"\\s*,?\\s*[}\\]]*\\s*$/,''):String(r.f.sentence||'')).trim(),line:l};continue;}}",
    "if(!A[id])A[id]=same?{ans:r.f.answer,to:String(__m0to).trim(),why:(J?String(__m0why).replace(/\"\\s*,?\\s*[}\\]]*\\s*$/,''):String(__m0why)).trim(),line:l}:{ans:r.f.answer,to:String(r.f.to||'').trim(),why:(J?String(r.f.sentence||'').replace(/\"\\s*,?\\s*[}\\]]*\\s*$/,''):String(r.f.sentence||'')).trim(),line:l};continue;}}"
  );
  pushOp(
    'REV8-8.2e-SBR-2772',
    2772,
    "const m=l.match(/SENDBACK\\s*:?\\s*(?:ITEM\\s*)?#?\\s*(S\\s*\\d+)\\s*:?\\s*\\|\\|\\s*(KEEP|CHANGE\\s+TO\\s*:?([\\s\\S]*?))\\s*(?:\\|\\|\\s*(.*))?$/i);if(m){m[1]=m[1].replace(/\\s+/g,'');m[4]=m[4]||'';}",
    "const m=l.match(/SENDBACK\\s*:?\\s*(?:ITEM\\s*)?#?\\s*(S\\s*\\d+)\\s*:?\\s*\\|\\|\\s*(KEEP|CHANGE\\s+TO\\s*:?([\\s\\S]*?)|RETRACTED\\s*:?([\\s\\S]*?))\\s*(?:\\|\\|\\s*(.*))?$/i);if(m){m[1]=m[1].replace(/\\s+/g,'');m[5]=m[5]||'';}"
  );
  pushOp(
    'REV8-8.2f-SBR-2773-HEAD',
    2773,
    "if(m&&!A[m[1].toUpperCase()])A[m[1].toUpperCase()]={ans:/^KEEP$/i.test(m[2].trim())?'KEEP':'CHANGE',to:(m[3]||'').trim(),why:(J?m[4].replace(/\"\\s*,?\\s*[}\\]]*\\s*$/,''):m[4]).trim(),line:l};}",
    "if(m&&!A[m[1].toUpperCase()])A[m[1].toUpperCase()]={ans:/^KEEP$/i.test(m[2].trim())?'KEEP':'CHANGE',to:(m[4]!=null?'RETRACTED: '+m[4].trim():(m[3]||'').trim()),why:(J?m[5].replace(/\"\\s*,?\\s*[}\\]]*\\s*$/,''):m[5]).trim(),line:l};}"
  );

  // --- Fix 8.3: sga3Append2024 range expansion + case-insensitive split ---
  pushOp(
    'REV8-8.3a-SGA3-RANGE',
    1397,
    "if(pn in P0.g){if(P0.g[pn]==='COUNTED')return null;const J=/\\b(Premises\\s+)((?:\\d+\\s*(?:,\\s*(?:and\\s+)?|and\\s+|&\\s*))+\\d+)(\\s+)(are|were)\\b/gi;const hs=[...c.matchAll(J)].filter(m=>(m[2].match(/\\d+/g)||[]).map(Number).includes(+pn));if(hs.length!==1)return null;",
    "if(pn in P0.g){if(P0.g[pn]==='COUNTED')return null;const __exp=c.replace(/\\b(Premises\\s+)(\\d+)\\s*[\\u2013\\u2014-]\\s*(\\d+)(\\s+(?:are|were)\\b)/gi,(_,a,d1,d2,b)=>{const o=[];for(let k=+d1;k<=+d2;k++)o.push(k);if(o.length<=1)return _;return a+(o.length===2?o[0]+' and '+o[1]:o.slice(0,-1).join(', ')+' and '+o[o.length-1])+b;});const J=/\\b(Premises\\s+)((?:\\d+\\s*(?:,\\s*(?:and\\s+)?|and\\s+|&\\s*))+\\d+)(\\s+)(are|were)\\b/gi;const hs=[...__exp.matchAll(J)].filter(m=>(m[2].match(/\\d+/g)||[]).map(Number).includes(+pn));if(hs.length!==1)return null;"
  );
  pushOp(
    'REV8-8.3b-SGA3-SLICE',
    1399,
    "c1=c.slice(0,m.index)+(rest.length===1?'Premise ':m[1])+lst+m[3]+(rest.length===1?(/^were$/i.test(m[4])?'was':'is'):m[4])+c.slice(m.index+m[0].length);}",
    "c1=__exp.slice(0,m.index)+(rest.length===1?'Premise ':m[1])+lst+m[3]+(rest.length===1?(/^were$/i.test(m[4])?'was':'is'):m[4])+__exp.slice(m.index+m[0].length);}"
  );
  pushOp(
    'REV8-8.3c-SGA3-SPLIT-CASE',
    1428,
    "const __ss=__c.split(/(?:(?<=[.;])|(?<=--))\\s+(?=Premises?\\s+\\d)/);",
    "const __ss=__c.split(/(?:(?<=[.;])|(?<=--))\\s+(?=Premises?\\s+\\d)/i);"
  );

  // --- Fix 8.4a: LIB[1641] post-Gate E-APPLY RECORD-ONLY suppression ---
  pushOp(
    'REV8-8.4a-EAPPLY-POSTGATE',
    1641,
    "a.items.forEach(z=>enforcer_log.push({run_token:S.run_token,seat:a.seat,seat_role:'panel',judge_model:null,kind:'send_back',rule:'E-APPLY',item:z.sid+' '+z.kind,flagged_line:String(z.to||''),prompt_sent:null,full_reply:null,reply_error:null,response_line:null,cure_status:'UNCURED',cure_reason:'not counted on this row; it goes to the E-GATE (pkgVP1), and if left uncured there it is counted in drv_uncured: '+z.why,at:__T}));});}",
    "const __gRows=(()=>{try{return $('Gate Record').isExecuted?($('Gate Record').first().json.gate_rows||[]):[];}catch(e){return [];}})();a.items.forEach(z=>{const __gHit=__gRows.find(r=>r&&r.seat===a.seat&&String(r.item||'').includes('(E-APPLY '+z.sid+')'));const __gDone=__gHit&&(__gHit.cure_status==='CURED'||/RECORD-ONLY/.test(String(__gHit.cure_reason||'')));if(__gDone){enforcer_log.push({run_token:S.run_token,seat:a.seat,seat_role:'panel',judge_model:null,kind:'send_back',rule:'E-APPLY',item:z.sid+' '+z.kind,flagged_line:String(z.to||''),prompt_sent:null,full_reply:null,reply_error:null,response_line:null,cure_status:'RECORD-ONLY',cure_reason:'resolved at E-GATE ('+__gHit.item+', '+__gHit.cure_status+'): '+z.why,at:__T});return;}enforcer_log.push({run_token:S.run_token,seat:a.seat,seat_role:'panel',judge_model:null,kind:'send_back',rule:'E-APPLY',item:z.sid+' '+z.kind,flagged_line:String(z.to||''),prompt_sent:null,full_reply:null,reply_error:null,response_line:null,cure_status:'UNCURED',cure_reason:'not counted on this row; it goes to the E-GATE (pkgVP1), and if left uncured there it is counted in drv_uncured: '+z.why,at:__T});});});}"
  );

  // --- Fix 8.4b: LIB[1477] 6.4e-6 D/C + BROKEN tail sync preserving trailing clauses ---
  pushOp(
    'REV8-8.4b-64E6-TAIL',
    1477,
    "(?:(?:Premise|Link)\\s+\\d+\\s+(?:is|are|was|were|remains?|stands?)\\s+)?(?:UNEXHIBITED|CONCEDED|WITHDRAWN|VOID|SPARED|SUPPORTED|DEFENDER LINK BROKEN|CHALLENGER LINK BROKEN|UNDERDETERMINED|STANDS)\\b[^.]*\\.?$/i,'; so '+__gt+'.'",
    "(?:(?:(?:Premise|Link)\\s+\\d+|[DC]\\d+)\\s+(?:is|are|was|were|remains?|stands?)\\s+)?(?:UNEXHIBITED|CONCEDED|WITHDRAWN|VOID|SPARED|SUPPORTED|DEFENDER LINK BROKEN|CHALLENGER LINK BROKEN|UNDERDETERMINED|STANDS|BROKEN)\\b[^.,;]*([,;.].*)?$/i,(_,__tl)=>'; so '+__gt+(__tl||'.')"
  );

  // --- Fix 8.5: K-UNX symmetric answer-block [L1] scoping + pre-ASSUMES quote support (per @forensics-code #222) ---
  pushOp(
    'REV8-8.5a-UNXA-L1S',
    448,
    "  if(r)return {ref:r.k,q:m[0].slice(1,-1)};}return null;}",
    "  if(r)return {ref:r.k,q:m[0].slice(1,-1)};}return null;}function unxaL1s(blk){const out=[];const seen=new Set();const push=(r,q)=>{if(!r||!q||seen.has(q))return;seen.add(q);out.push({ref:r,q});};const p0=unxaL1(blk);if(p0)push(p0.ref,p0.q);const ls=String(blk==null?'':blk).split('\\n').filter(l=>!/^\\s*[*_]*(?:\\[L[24]\\]|MEANS\\b)/i.test(l)).join('\\n').replace(/\\*\\*/g,'').replace(/__/g,'');const R=[...ls.matchAll(LB_REF)].map(m=>({k:m[0].replace(/\\.\\s/,' '),a:m.index,b:m.index+m[0].length}));for(const m of ls.matchAll(/[\"\\u201c][^\"\\u201d\\n]{4,}?[\"\\u201d]|(?<=^|[\\s(:])['\\u2018][^'\\u2019\\n]{4,}?['\\u2019](?=$|[\\s.,;:)\\]])/g)){const a=m.index,b=a+m[0].length;const aft=R.find(r=>r.a>=b&&r.a-b<=4&&/^[\\s(]*$/.test(ls.slice(b,r.a)));const bef=R.filter(r=>r.b<=a&&a-r.b<=80).pop();const r=aft||bef;const q=m[0].slice(1,-1);if(r&&UNX_MW(q).split(' ').filter(Boolean).length>=6)push(r.k,q);}return out;}"
  );
  pushOp(
    'REV8-8.5b-UNXA-CHECK',
    454,
    " if(A.length){const cl=A.map(z=>z.seg.slice(z.seg.search(UNXA_ASM))).join(' ');const asm=unxaAct(cl);const l1=k.includes('L1')?unxaL1(blk):null;const ua=!!(l1&&!UNX_MRUN(cl,l1.q,6));let __af=null;if(ua&&!asm){try{__af=__af330(A.map(z=>z.seg).join(' '),unxaCheck.__side,unxaCheck.__R);}catch(e){__af=null;}if(__af&&__af.ok)unxaCheck.__afok=__af;} /* pkgAFF ASK 330 */",
    " if(A.length){const cl=A.map(z=>z.seg.slice(z.seg.search(UNXA_ASM))).join(' ');const asm=unxaAct(cl);const l1=k.includes('L1')?unxaL1(blk):null;const l1s=l1?unxaL1s(blk):[];const segTxt=all.map(z=>z.seg).join(' ');const ua=!!(l1&&!l1s.some(v=>UNX_MRUN(segTxt,v.q,6)));let __af=null;if(ua&&!asm){try{__af=__af330(A.map(z=>z.seg).join(' '),unxaCheck.__side,unxaCheck.__R);}catch(e){__af=null;}if(__af&&__af.ok)unxaCheck.__afok=__af;} /* pkgAFF ASK 330 */"
  );

  const patchObj = {
    package: 'REV8-V4A-KUNX',
    description: 'Revision 8 on top of live Rev 7 (04d665da / ff37b161): Fixes 8.1 (K-V cure parser + prompt), 8.2 (Send Back RETRACTED:), 8.3 (sga3Append2024 range/case), 8.4a (LIB[1641] post-gate RECORD-ONLY), 8.4b (6.4e-6 D/C + BROKEN tail sync), and 8.5 (K-UNX symmetric answer-block [L1] scoping). Keeps Phase 3 4-layer E-LAY enforced.',
    expect_base_versionId: baseMainWf.versionId,
    expect_lib_sha16: baseSha16,
    build_idx: true,
    ops,
  };
  fs.writeFileSync(PATCH_OUT, JSON.stringify(patchObj, null, 2));

  // Repack via tools/repack_lib.js
  const repStdout = execFileSync('node', [
    path.join(ROOT, 'tools', 'repack_lib.js'),
    '--base', BASE_MAIN,
    '--patch', PATCH_OUT,
    '--out', TMP_MAIN_REPACKED,
    '--child', BASE_CHILD,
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

  const candMainText = toAsciiJson(candMainObj.wrapper ? { ...candMainObj.wrapper, workflow: candMainWf } : candMainWf);
  const candChildText = toAsciiJson(candChildObj.wrapper ? { ...candChildObj.wrapper, workflow: candChildWf } : candChildWf);
  if (/\r|\u2014/.test(candMainText) || /\r|\u2014/.test(candChildText)) {
    throw new Error('Forbidden CR or raw em-dash detected in candidate output JSON');
  }
  fs.writeFileSync(CAND_MAIN, candMainText);
  fs.writeFileSync(CAND_CHILD, candChildText);

  fs.rmSync(TMP_UNPACK_MAIN, { recursive: true, force: true });
  fs.rmSync(TMP_UNPACK_CHILD, { recursive: true, force: true });
  const vmUnpack = unpack(CAND_MAIN, TMP_UNPACK_MAIN);
  const vcUnpack = unpack(CAND_CHILD, TMP_UNPACK_CHILD, { libFrom: CAND_MAIN });
  if (!vmUnpack.report.ok) throw new Error('Main unpack check failed: ' + JSON.stringify(vmUnpack.report.failures));
  if (!vcUnpack.report.ok) throw new Error('Child unpack check failed: ' + JSON.stringify(vcUnpack.report.failures));

  // Build ASK 445 revert bundle (exact base_jsCode + cand_jsCode SHA parity back to live Rev 7)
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
  if (mainCodeLedger.length !== 1 || mainCodeLedger[0].node !== 'Shared Library') {
    throw new Error('Expected ONLY Shared Library changed on Main, got: ' + JSON.stringify(mainCodeLedger.map(x => x.node)));
  }
  if (childCodeLedger.length !== 0) {
    throw new Error('Expected 0 changed Child Code nodes, got: ' + JSON.stringify(childCodeLedger.map(x => x.node)));
  }

  const revertObj = {
    package: 'REV8-V4A-KUNX',
    note: 'ASK 445 revert: restore base_jsCode on Main Shared Library (04d665da); Child MqQHRl7mQQ0z8QdT (ff37b161) has zero modified nodes and inherits dynamically from Main.',
    main: {
      workflow: baseMainWf.id,
      name: baseMainWf.name,
      versionId: baseMainWf.versionId,
      base_file: path.resolve(BASE_MAIN),
      base_file_sha256: C.sha256hex(baseMainRaw),
      cand_file: path.resolve(CAND_MAIN),
      cand_file_sha256: C.sha256hex(candMainText),
      http_batching_nodes: [],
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
      http_batching_nodes: [],
      nodes: childCodeLedger,
      added_nodes_to_remove: [],
      connections: [],
    },
  };
  const revertText = toAsciiJson(revertObj);
  if (/\r|\u2014/.test(revertText)) throw new Error('Forbidden CR or raw em-dash detected in revert_rev8.json');
  fs.writeFileSync(REVERT_OUT, revertText);

  const repReport = JSON.parse(fs.readFileSync(TMP_MAIN_REPACKED.replace(/\.json$/, '') + '.report.json', 'utf8'));
  console.log(JSON.stringify({
    ok: true,
    package: 'REV8-V4A-KUNX',
    repack_ok: JSON.parse(repStdout).ok,
    base_versionId_main: baseMainWf.versionId,
    base_versionId_child: baseChildWf.versionId,
    base_lib_sha16: repReport.base_lib_sha16,
    new_lib_sha16: repReport.new_lib_sha16,
    base_map_sha16_engine: repReport.base_map_sha16_engine,
    new_map_sha16_engine: repReport.new_map_sha16_engine,
    lib_lines_total: vmUnpack.report.lib_lines,
    lib_lines_changed: repReport.lib_lines_changed.map(x => ({ lib_index: x.lib_index, users_count: x.users.length })),
    map_n_changed_count: Object.keys(repReport.map_n_changed || {}).length,
    main_code_changed: mainCodeLedger.map(x => x.node),
    child_code_changed: childCodeLedger.map(x => x.node),
    file_sha256: {
      patch_rev8: C.sha256hex(fs.readFileSync(PATCH_OUT, 'utf8')),
      wf_main_rev8_candidate: C.sha256hex(candMainText),
      wf_child_rev8_candidate: C.sha256hex(candChildText),
      revert_rev8: C.sha256hex(revertText),
    },
    main_checks: vmUnpack.report.checks,
    child_checks: vcUnpack.report.checks,
  }, null, 2));
}

main();
