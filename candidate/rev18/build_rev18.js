#!/usr/bin/env node
'use strict';
/**
 * Build Revision 18 candidate (OBJ-18A, OBJ-18B, OBJ-18C, OBJ-18D, G1, G2) from locked snapshots:
 *   Base Main : live_snapshots/wf_main_rev17_readback.json  (id: moMxiV4Irg1uRBZN)
 *   Base Child: live_snapshots/wf_child_rev14_readback.json (id: MqQHRl7mQQ0z8QdT)
 *
 * Strictly offline local staging only. Zero live n8n or Supabase writes.
 * Per #621 (WALL-13358): builds ONLY the 6 agreed items (18A..18D + G1 + G2); OBJ-18E excluded.
 */
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const C = require('../../tools/libcore');
const { repack } = require('../../tools/repack_lib');
const { unpack } = require('../../tools/unpack_lib');
const { diffWf } = require('../../tools/make_revert');

const ROOT = path.resolve(__dirname, '../..');
const OUT_DIR = __dirname;
const SCRATCH_DIR = path.join(ROOT, 'scratch', 'rev18_unpack');

const BASE_MAIN = path.join(ROOT, 'live_snapshots/wf_main_rev17_readback.json');
const BASE_CHILD = path.join(ROOT, 'live_snapshots/wf_child_rev14_readback.json');

const baseMainRaw = fs.readFileSync(BASE_MAIN, 'utf8');
const baseChildRaw = fs.readFileSync(BASE_CHILD, 'utf8');
const baseMainWf = C.loadWorkflow(baseMainRaw).wf;
const baseChildWf = C.loadWorkflow(baseChildRaw).wf;
const baseLib = C.splitLib(baseMainWf.nodes.find(n => n.name === 'Shared Library').parameters.jsCode);
const baseLibSha16 = C.libSha16(baseLib.lines);

// Exact 18A..18D + G1 + G2 patch operations on live_snapshots/wf_main_rev17_readback.json (0-based LIB indices)
const coreOps = [];

// ---------------------------------------------------------------------------
// G2: krulText (LIB[624]) calls cureUnwrap (LIB[903]) first; sync LIB[2967]
// ---------------------------------------------------------------------------
coreOps.push({
  id: 'G2-624',
  target: 'lib',
  lib_index: 624,
  find: "function krulText(text){let T=String(text||'');let J=null;const s=T.trim();if(s[0]==='{'){const i=s.lastIndexOf('}');try{J=JSON.parse(s.slice(0,i+1));if(J&&typeof J.reasoning==='string')T=J.reasoning;}catch(e){J=null;}}return {T:T.replace(/\\n\\n\\[AUDIT v[\\s\\S]*$/,''),J};}",
  replace: "function krulText(text){const raw=String(text||'');const s=raw.trim().replace(/^```(?:json)?\\s*|\\s*```$/g,'');let J=null,jEnd=-1;if(s[0]==='{'){let d=0,q=false,e=false;for(let k=0;k<s.length;k++){const c=s[k];if(e){e=false;continue;}if(c==='\\\\'&&q){e=true;continue;}if(c==='\"'){q=!q;continue;}if(!q){if(c==='{')d++;else if(c==='}'&&--d===0){jEnd=k;break;}}}const slice=jEnd>0?s.slice(0,jEnd+1):(s.lastIndexOf('}')>0?s.slice(0,s.lastIndexOf('}')+1):'');if(slice){try{J=JSON.parse(slice);}catch(err){J=null;}}}const src=J?s.slice(0,jEnd>0?jEnd+1:s.lastIndexOf('}')+1):raw;let T=typeof cureUnwrap==='function'?String(cureUnwrap(src)||''):raw;if(J&&T===src&&typeof J.reasoning==='string')T=J.reasoning;return {T:T.replace(/\\n\\n\\[AUDIT v[\\s\\S]*$/,''),J};}"
});

// Sync Judge Enforcer Build's inline cureUnwrap (LIB[2967]) with LIB[903..904] loose-JSON fallback
coreOps.push({
  id: 'G2-2967',
  target: 'lib',
  lib_index: 2967,
  find: "const cureUnwrap=t=>{try{const j=JSON.parse(String(t).trim().replace(/^```(?:json)?\\s*|\\s*```$/g,''));if(j&&typeof j==='object'){for(const k of ['reasoning','reason','answer'])if(typeof j[k]==='string')return j[k];}}catch(e){}return t;};",
  replace: "const cureUnwrap=t=>{const z=String(t==null?'':t).trim().replace(/^```(?:json)?\\s*|\\s*```$/g,'');try{const j=JSON.parse(z);if(j&&typeof j==='object'){for(const k of ['reasoning','reason','answer'])if(typeof j[k]==='string')return j[k];}}catch(e){}if(z[0]==='{'&&/\\\\n/.test(z)){const m=z.match(/\"(?:reasoning|reason|answer)\"\\s*:\\s*\"/);if(m)return z.slice(m.index+m[0].length).replace(/\"\\s*\\}\\s*$/,'').replace(/\\\\n/g,'\\n').replace(/\\\\\"/g,'\"');}return t;};"
});

// Insert [903, 905] (cureUnwrap + cjrLoose2024) right before [622, 624] into the 4 MAP entries calling krulText without 903
for (const k of ['Panel Payloads', 'Extract Independent Verdict', 'Alternate Payloads', 'R2 Alternate Payloads']) {
  coreOps.push({
    id: 'G2-MAP-' + k.replace(/\s+/g, '_'),
    target: 'map_insert',
    key: k,
    before_entry: [622, 624],
    entries: [[903, 905]]
  });
}

// ---------------------------------------------------------------------------
// OBJ-18A: gateForced2024 & gateForcedM2024 sentence-start FORCED: outside quotes
// ---------------------------------------------------------------------------
coreOps.push({
  id: '18A-1687',
  target: 'lib',
  lib_index: 1687,
  find: "function gateForcedM2024(x,a,ctx){if(!x||x.src!=='E-GATE M'||!a||a.ans!=='CHANGE'||!a.to)return null;const id=String(x.key||'').split('|')[3]||'';const sd=id.charAt(0)==='D'?'DEFENDER':id.charAt(0)==='C'?'CHALLENGER':null;if(!sd)return null;",
  replace: "function gateForcedSegs2024(arr){const re=/^FORCED(?:\\s*\\(\\s*Commitment\\s+\\d+\\s*\\))?\\s*:/i;const out=[];for(const raw of (arr||[])){const s=String(raw||'').replace(/\\\\+\"/g,'\"').replace(/[*_`]+/g,'').trim();if(!s)continue;if(ri4IsF2024(s,re)){out.push(s);continue;}let q=false,qc=0;for(let i=0;i<s.length;i++){const ch=s[i];if(ch==='\\n'){q=false;qc=0;continue;}if(ch==='\"')q=!q;else if(ch==='\\u201c')qc++;else if(ch==='\\u201d'){if(qc>0)qc--;}else if(!q&&qc===0&&(ch==='f'||ch==='F')&&i>0&&/(?:\\n[ \\t]*|[.?!][\"'\\u201d\\u2019)\\]]*[ \\t]+)$/.test(s.slice(Math.max(0,i-16),i))){const nl=s.indexOf('\\n',i);const c=(nl>=0?s.slice(i,nl):s.slice(i)).trim();if(re.test(c)&&ri4IsF2024(c,re)){out.push(c);if(nl<0)break;}}}}return out;}\nfunction gateForcedM2024(x,a,ctx){if(!x||x.src!=='E-GATE M'||!a||a.ans!=='CHANGE'||!a.to)return null;const id=String(x.key||'').split('|')[3]||'';const sd=id.charAt(0)==='D'?'DEFENDER':id.charAt(0)==='C'?'CHALLENGER':null;if(!sd)return null;"
});
coreOps.push({
  id: '18A-1690',
  target: 'lib',
  lib_index: 1690,
  find: "const segs=[a.why,a.fz].concat(String(a.line||'').split('||')).map(s=>String(s||'').replace(/\\\\+\"/g,'\"').replace(/[*_`]+/g,'').trim()).filter(s=>ri4IsF2024(s,/^FORCED(?:\\s*\\(\\s*Commitment\\s+\\d+\\s*\\))?\\s*:/i));",
  replace: "const segs=gateForcedSegs2024([a.why,a.fz].concat(String(a.line||'').split('||')));"
});
coreOps.push({
  id: '18A-1777',
  target: 'lib',
  lib_index: 1777,
  find: "const segs=[a.to,a.why,a.fz].concat(String(a.line||'').split('||')).map(s=>String(s||'').replace(/\\\\+\"/g,'\"').replace(/[*_`]+/g,'').trim()).filter(s=>ri4IsF2024(s,/^FORCED(?:\\s*\\(\\s*Commitment\\s+\\d+\\s*\\))?\\s*:/i));",
  replace: "const segs=gateForcedSegs2024([a.to,a.why,a.fz].concat(String(a.line||'').split('||')));"
});

// ---------------------------------------------------------------------------
// OBJ-18B: ECL.ground (LIB[1854]) strips "-- MEANS [<round>]:" and "-- MEANS:" up to next "--" segment
// ---------------------------------------------------------------------------
coreOps.push({
  id: '18B-1854',
  target: 'lib',
  lib_index: 1854,
  find: "const ground=l=>String(l||'').replace(/\\\\+\"/g,'\"').replace(/--\\s*ANSWER\\s*\\[[^\\]]*\\]\\s*:[\\s\\S]*?(?=--\\s*(?:MEETS(?!\\s*:)|MISSES(?!\\s*:)|FAILS(?!\\s*:)|GROUND)\\b|$)/gi,' ').replace(/--\\s*ANSWER\\s*:[\\s\\S]*?(?=--\\s*(?:MEETS(?!\\s*:)|MISSES(?!\\s*:)|FAILS(?!\\s*:)|GROUND)\\b|$)/gi,' ').replace(/--\\s*DECIDES\\b[\\s\\S]*?(?=--\\s*GROUND\\s*:|$)/i,' ');",
  replace: "const ground=l=>String(l||'').replace(/\\\\+\"/g,'\"').replace(/--\\s*MEANS\\s*\\[[^\\]]*\\]\\s*:[\\s\\S]*?(?=--\\s*(?:ANSWER(?:\\s*\\[[^\\]]*\\])?\\s*:|(?:MEETS|MISSES|FAILS)(?!\\s*:)|FAILS\\s*:|(?:GROUND|CARRIED\\s+BY|DECIDES|FROM|WHY\\s+IT\\s+FAILS|POINT|MEANS)\\b|[\"'\\u201c\\u2018]?\\[L[1-4]\\])|$)/gi,' ').replace(/--\\s*MEANS\\s*:[\\s\\S]*?(?=--\\s*(?:ANSWER(?:\\s*\\[[^\\]]*\\])?\\s*:|(?:MEETS|MISSES|FAILS)(?!\\s*:)|FAILS\\s*:|(?:GROUND|CARRIED\\s+BY|DECIDES|FROM|WHY\\s+IT\\s+FAILS|POINT|MEANS)\\b|[\"'\\u201c\\u2018]?\\[L[1-4]\\])|$)/gi,' ').replace(/--\\s*ANSWER\\s*\\[[^\\]]*\\]\\s*:[\\s\\S]*?(?=--\\s*(?:MEETS(?!\\s*:)|MISSES(?!\\s*:)|FAILS(?!\\s*:)|GROUND)\\b|$)/gi,' ').replace(/--\\s*ANSWER\\s*:[\\s\\S]*?(?=--\\s*(?:MEETS(?!\\s*:)|MISSES(?!\\s*:)|FAILS(?!\\s*:)|GROUND)\\b|$)/gi,' ').replace(/--\\s*DECIDES\\b[\\s\\S]*?(?=--\\s*GROUND\\s*:|$)/i,' ');"
});

// ---------------------------------------------------------------------------
// OBJ-18C: Propagate run_token into Panel Cure Build 1..3, Alternate Cure Build, Child R2 Alternate Cure Build, and Cure Build
// ---------------------------------------------------------------------------
coreOps.push({
  id: '18C-2407',
  target: 'lib',
  lib_index: 2407,
  find: "const res={alt:a,ok:false,why:null,body:null,summary:null,drv:[]};",
  replace: "const res={alt:a,run_token:TOK,ok:false,why:null,body:null,summary:null,drv:[]};"
});
coreOps.push({
  id: '18C-3332',
  target: 'lib',
  lib_index: 3332,
  find: "const PP=$('Panel Payloads').first().json;",
  replace: "const PP=$('Panel Payloads').first().json;const __rt=(PP&&PP.run_token)||(()=>{try{return $('Init Seats').first().json.run_token||null;}catch(e){return null;}})();"
});
coreOps.push({
  id: '18C-3339',
  target: 'lib',
  lib_index: 3339,
  find: "return [{json:{cure:{who:'panel',idx:i,seat:s.seat,fam:jd.fam,jidx,model:jd.api_model,items,broken:cureBroken(wt),rounds:cureRounds(jd.body),body:cureBody(jd.fam,jd.body,answer,cureAsk(items,cureBroken(wt))+POSTURE.quote(items,jd.posture))}}}];",
  replace: "const __rt0=__rt||(P&&P.run_token)||null;return [{json:{...(__rt0?{run_token:__rt0}:{}),cure:{...(__rt0?{run_token:__rt0}:{}),who:'panel',idx:i,seat:s.seat,fam:jd.fam,jidx,model:jd.api_model,items,broken:cureBroken(wt),rounds:cureRounds(jd.body),body:cureBody(jd.fam,jd.body,answer,cureAsk(items,cureBroken(wt))+POSTURE.quote(items,jd.posture))}}}];"
});
coreOps.push({
  id: '18C-3344',
  target: 'lib',
  lib_index: 3344,
  find: "const __afam=a.fam||'openrouter';const __ajidx=CURE_FAMS.indexOf(__afam)>=0?CURE_FAMS.indexOf(__afam):5;out.push({json:{cure:{who:'alternate',k,idx:a.idx,seat:a.seat,fam:__afam,jidx:__ajidx,model:a.api_model,items:r.drv,broken:cureBroken(wt),rounds:cureRounds(a.body),body:cureBody(__afam,a.body,answer,cureAsk(r.drv,cureBroken(wt))+POSTURE.quote(r.drv,a.posture))}}});",
  replace: "const __afam=a.fam||'openrouter';const __ajidx=CURE_FAMS.indexOf(__afam)>=0?CURE_FAMS.indexOf(__afam):5;const __art=r.run_token||a.run_token||(String((a&&a.body&&a.body.prompt_cache_key)||'').split(':')[0]||null);out.push({json:{...(__art?{run_token:__art}:{}),cure:{...(__art?{run_token:__art}:{}),who:'alternate',k,idx:a.idx,seat:a.seat,fam:__afam,jidx:__ajidx,model:a.api_model,items:r.drv,broken:cureBroken(wt),rounds:cureRounds(a.body),body:cureBody(__afam,a.body,answer,cureAsk(r.drv,cureBroken(wt))+POSTURE.quote(r.drv,a.posture))}}});"
});
coreOps.push({
  id: '18C-CureBuild-MAP',
  target: 'map_edit',
  key: 'Cure Build',
  p_index: 334,
  find: "return [{json:{cure:{who:'single',seat:B.judge_model,fam,jidx:__cjidx,model:B.judge_model,items,broken:cureBroken(answer),rounds:cureRounds(B.verdictBody),body:cureBody(fam,B.verdictBody,answer,cureAsk(items,cureBroken(answer))+__sjQuote(items))}}}];",
  replace: "const __srt=(()=>{try{return (B&&B.run_token)||$('Init Seats').first().json.run_token||null;}catch(e){return null;}})();return [{json:{...(__srt?{run_token:__srt}:{}),cure:{...(__srt?{run_token:__srt}:{}),who:'single',seat:B.judge_model,fam,jidx:__cjidx,model:B.judge_model,items,broken:cureBroken(answer),rounds:cureRounds(B.verdictBody),body:cureBody(fam,B.verdictBody,answer,cureAsk(items,cureBroken(answer))+__sjQuote(items))}}}];"
});

// ---------------------------------------------------------------------------
// G1 + OBJ-18D:
//   - Upgrade B7 (LIB[2495..2508]) with:
//       * G1: chkTo() + same-reply other applied answers (third arg `others`) so a same-reply regrade removing the contradiction cures E-B7
//       * 18D: B7.scan(T, R, opts) + B7.diff(T0, T1, R) implementing exact E-B7 rule post-sendback & post-gate
//   - Pass other applied CHANGE answers into B7.cure at LIB[2775, 2779]
//   - Insert [2491, 2508] into Judge Enforcer Build x3 & Gate Build/Record/Late Gate x9
//   - Reuse B7.scan at LIB[3175..3189], hook B7.diff at LIB[1752], route via NK (LIB[1824]) + B7.cure (LIB[1831])
//   - Add conditional instructions at LIB[2396] (Gate Build) & LIB[3486] (Late Gate Build)
// ---------------------------------------------------------------------------
const oldB7Body = baseLib.lines.slice(2495, 2509).join('\n');
if (!oldB7Body.startsWith(' function cure(it,a){') || !oldB7Body.endsWith(' return {LIVE,cure};})();')) {
  throw new Error('Unexpected B7 lines 2495..2508: ' + oldB7Body.slice(0, 160));
}
// Edit LIB[2495..2507] for chkTo + others, and put scan/diff on LIB[2508] preserving total LIB length
coreOps.push({
  id: 'G1-2495',
  target: 'lib',
  lib_index: 2495,
  find: " function cure(it,a){const p=it.b7||{};if(!a||a.ans==='NO ANSWER')return R(false,'no answer to the send-back');",
  replace: " function chkTo(p,rawTo){const to=String(rawTo||'').replace(/\\\\+\"/g,'\"').replace(/[*_`]+/g,'').trim().replace(/^(?:[-\\u2022>]\\s*|\\d+[.)]\\s+)/,'');const h=to.match(/^(CHALLENGER CONCEDED LINKS|CONCEDED LINKS)\\s*:(.*)$/i);if(h){const sd=/^CHALLENGER/i.test(h[1])?'CHALLENGER':'DEFENDER';if(sd!==p.side)return {ok:false,kind:'CL',why:'the CHANGE TO is the other side\\'s CONCEDED LINKS line'};const still=h[2].split(/(?=\\bpremises?\\s+\\d+)/i).some(s=>{const m=s.match(/^premises?\\s+(\\d+)/i);return m&&+m[1]===+p.n&&/\\bUNEXHIBITED\\b/i.test(s);});return {ok:!still,kind:'CL',why:still?'the CHANGE TO still counts premise '+p.n+' UNEXHIBITED':'the CHANGE TO no longer counts premise '+p.n+' UNEXHIBITED'};}const m=to.match(/^ANSWER CHECK:\\s*(.+?)\\s*--\\s*\\[\\s*([CD])R(?:\\d(?:\\s*[;,]\\s*(?:CR|DR)\\d)*)?/);if(m){const on=[...refs(m[1])].some(r=>(p.refs||[]).includes(r));const g=[...to.matchAll(/--\\s*(MEETS|MISSES|FAILS)\\b/g)].map(x=>x[1].toUpperCase()).pop();if(!on)return {ok:false,kind:'AC',why:'the CHANGE TO is an ANSWER CHECK on another verse than '+(p.verses||'the one sent')};if(String(p.round||'')[0]!==m[2].toUpperCase())return {ok:false,kind:'AC',why:'the CHANGE TO grades the other side\\'s answer'};return {ok:g==='MISSES'||g==='FAILS',kind:'AC',why:'the CHANGE TO grades the answer '+(g||'with no grade')};}return {ok:false,kind:null,why:'the CHANGE TO is neither the CONCEDED LINKS line nor an ANSWER CHECK line on '+(p.verses||'the verse')};}\n const chKey=rawTo=>{const to=String(rawTo||'').replace(/\\\\+\"/g,'\"').replace(/[*_`]+/g,'').trim().replace(/^(?:[-\\u2022>]\\s*|\\d+[.)]\\s+)/,'');const h=to.match(/^(CHALLENGER CONCEDED LINKS|CONCEDED LINKS)\\s*:/i);if(h)return 'CL|'+(/^CHALLENGER/i.test(h[1])?'C':'D');const m=to.match(/^ANSWER CHECK:\\s*(.+?)\\s*--\\s*\\[\\s*((?:CR|DR)[1-4])/i);if(m){const rs=[...refs(m[1])].sort().join(',');return rs?'AC|'+rs+'|'+m[2].toUpperCase():null;}return null;};\n function cure(it,a,others){const p=it.b7||{};if(!a||a.ans==='NO ANSWER')return R(false,'no answer to the send-back');"
});
coreOps.push({
  id: 'G1-2496',
  target: 'lib',
  lib_index: 2496,
  find: "  if(a.ans==='KEEP'){const q1=six(a.why,p.entry||''),q2=(p.means||[]).map(m=>six(a.why,m)).find(Boolean);",
  replace: "  let __failWhy=null;if(a.ans==='KEEP'){const q1=six(a.why,p.entry||''),q2=(p.means||[]).map(m=>six(a.why,m)).find(Boolean);"
});
coreOps.push({
  id: 'G1-2497',
  target: 'lib',
  lib_index: 2497,
  find: "   return R(!!(q1&&q2),q1&&q2?'KEEP quoting the premise (\"'+q1+'\") and the press MEANS (\"'+q2+'\")':'KEEP whose sentence does not quote both 6 words in a row of the premise entry and 6 words in a row of a MEANS'+(q1?' (premise quoted, no MEANS)':q2?' (MEANS quoted, no premise)':''));}",
  replace: "   if(q1&&q2)return R(true,'KEEP quoting the premise (\"'+q1+'\") and the press MEANS (\"'+q2+'\")');__failWhy='KEEP whose sentence does not quote both 6 words in a row of the premise entry and 6 words in a row of a MEANS'+(q1?' (premise quoted, no MEANS)':q2?' (MEANS quoted, no premise)':'');}"
});
coreOps.push({
  id: 'G1-2498',
  target: 'lib',
  lib_index: 2498,
  find: "  const to=String(a.to||'').replace(/\\\\+\"/g,'\"').replace(/[*_`]+/g,'').trim().replace(/^(?:[-•>]\\s*|\\d+[.)]\\s+)/,'');",
  replace: "  if(a.ans==='CHANGE'){const c=chkTo(p,a.to);if(c.ok)return R(true,c.why);__failWhy=c.why;}"
});
coreOps.push({
  id: 'G1-2499',
  target: 'lib',
  lib_index: 2499,
  find: "  const h=to.match(/^(CHALLENGER CONCEDED LINKS|CONCEDED LINKS)\\s*:(.*)$/i);",
  replace: "  if(Array.isArray(others)&&others.length){const __me=it.sid||it.gid||'self';const __ord=x=>{const m=String((x&&x.sid)||'').match(/(\\d+)/);return m?+m[1]:1e9;};const eff=new Map();const seq=(a.ans==='CHANGE'&&a.to?[{sid:__me,to:a.to}]:[]).concat(others).slice().sort((x,y)=>__ord(x)-__ord(y));for(const o of seq){if(!o||!o.to)continue;const k=chKey(o.to);if(k)eff.set(k,o);}for(const o of eff.values()){if(o.sid===__me)continue;const c=chkTo(p,o.to);if(c.ok)return R(true,'cured by same-reply change '+(o.sid||'')+': '+c.why);}}"
});
for (const idx of [2500, 2501, 2502, 2503, 2504, 2505, 2506]) {
  coreOps.push({
    id: 'G1-del-' + idx,
    target: 'lib',
    lib_index: idx,
    find: baseLib.lines[idx],
    replace: ''
  });
}
coreOps.push({
  id: 'G1-2507',
  target: 'lib',
  lib_index: 2507,
  find: "  return R(false,'the CHANGE TO is neither the CONCEDED LINKS line nor an ANSWER CHECK line on '+(p.verses||'the verse'));}",
  replace: "  return R(false,__failWhy||('the CHANGE TO is neither the CONCEDED LINKS line nor an ANSWER CHECK line on '+(p.verses||'the verse')));} /* pkgG1 */"
});
coreOps.push({
  id: '18D-2508',
  target: 'lib',
  lib_index: 2508,
  find: " return {LIVE,cure};})();",
  replace: "  const __AC=/^ANSWER CHECK:\\s*(.+?)\\s*--\\s*\\[((?:CR|DR)[1-4](?:\\s*[;,]\\s*(?:CR|DR)[1-4])*)(?:\\s*[;,][^\\]\\n]*)?\\]\\s*--\\s*MEANS:\\s*[\"'\\u201c\\u2018]([\\s\\S]*?)[\"'\\u201d\\u2019]\\s*--\\s*ANSWER:\\s*[\"'\\u201c\\u2018]([\\s\\S]*)[\"'\\u201d\\u2019]\\s*--\\s*(MEETS|MISSES|FAILS)\\b/i;\n  const entryFor=(R,sd,n)=>{const lastAfter=(t,re)=>{t=String(t||'');let i=-1;for(const m of t.matchAll(re))i=m.index;return i<0?'':t.slice(i);};const txt=sd==='D'?lastAfter(R&&R.DR2,/UNSUPPORTED-?\\s*\\[?L4\\]?\\s*PREMISES/gi):lastAfter(R&&R.CR3,/CHALLENGER.{0,2}S\\s+UNSUPPORTED-?\\s*\\[?L4\\]?\\s*PREMISES/gi);if(!txt)return null;const parts=txt.split(/\\n(?=\\s*(?:\\*\\*)?\\s*\\d{1,2}[.)]\\s)/);for(const p of parts){const m=p.match(/^\\s*(?:\\*\\*)?\\s*(\\d{1,2})[.)]\\s/);if(m&&+m[1]===n)return p.trim();}return null;};\n  const parseAc=(a,ri11)=>{if(typeof ri11==='function'){const r=ri11(a);if(r&&r.f&&r.f.rounds&&r.f.rounds.length){const am=String(a).match(__AC);return {v:r.f.verse,rl:r.f.rounds[0][0].toUpperCase(),g:/^(MEETS|MISSES|FAILS)$/.test(r.f.grade)?r.f.grade:null,m:am?am[3]:((String(a).match(/MEANS\\s*:\\s*[\"'\\u201c\\u2018]([^\"'\\u201d\\u2019]*)/i)||[])[1]||'')};}}if(typeof __acRead==='function'){const r=__acRead(a);if(r&&Array.isArray(r.rounds)&&r.rounds.length&&r.verse){const gg=[...String(a).matchAll(/--\\s*(MEETS|MISSES|FAILS)\\b/g)];return {v:r.verse,rl:String(r.rounds[0])[0].toUpperCase(),g:gg.length?gg[gg.length-1][1].toUpperCase():(r.grade||null),m:r.means||''};}}const m=String(a).match(/^ANSWER CHECK:\\s*(.+?)\\s*--\\s*\\[\\s*([CD])R/);if(!m)return null;const am=String(a).match(__AC);const gg=[...String(a).matchAll(/--\\s*(MEETS|MISSES|FAILS)\\b/g)];return {v:m[1],rl:m[2].toUpperCase(),g:am?am[5].toUpperCase():(gg.length?gg[gg.length-1][1].toUpperCase():null),m:am?am[3]:((String(a).match(/MEANS\\s*:\\s*[\"'\\u201c\\u2018]([^\"'\\u201d\\u2019]*)/i)||[])[1]||'')};};\n  function scan(T,R,opts){const ri11=opts&&opts.ri11;const ls=String(T||'').split('\\n').map(l0=>l0.replace(/^[\\s*\\u2022\\-]+/,'').replace(/[*_`]+/g,'')).filter(l=>l&&!/^\\[(?:AUDIT|EXTRACTOR)\\b/.test(l));const acs=ls.filter(l=>/^ANSWER CHECK:/.test(l)).map(a=>({a,p:parseAc(a,ri11)})).filter(x=>x.p);const out=[];const seen=new Set();\n   for(const l of ls){const h=l.match(/^(CHALLENGER CONCEDED LINKS|CONCEDED LINKS)\\s*:(.*)$/i);if(!h)continue;const sd=/^CHALLENGER/i.test(h[1])?'C':'D';const rl=sd==='D'?'C':'D';\n    for(const seg of h[2].split(/(?=\\bpremises?\\s+\\d+)/i)){const pm=seg.match(/^premises?\\s+(\\d+)/i);if(!pm||!/\\bUNEXHIBITED\\b/i.test(seg))continue;const n=+pm[1];const hit=[],own=[],byRef={};\n     for(const r of refs(seg)){const o=acs.filter(x=>x.p.rl===rl&&refs(x.p.v).has(r));if(o.length&&o.every(x=>x.p.g==='MEETS')){hit.push(r);byRef[r]=o.map(x=>({l:x.a,m:x.p.m}));for(const x of o)if(!own.includes(x.a))own.push(x.a);}}\n     if(!hit.length)continue;const key=sd+'|'+n;if(seen.has(key))continue;seen.add(key);const V=hit.map(r=>r.replace(/\\b[a-z]/g,c=>c.toUpperCase())).join(', ');const e=entryFor(R,sd,n)||'';const means=own.map(a=>(acs.find(x=>x.a===a)||{}).p).map(z=>z?z.m:'').filter(Boolean);\n     out.push({sd,n,key:'E-B7|'+sd+'|'+n,refs:hit,byRef,verses:V,side:sd==='D'?'DEFENDER':'CHALLENGER',sideW:sd==='D'?'defender':'challenger',round:rl+'R',line:l,seg:seg.trim(),entry:e,means,ac:own});}}return out;}\n  function diff(T0,T1,R){const s0=scan(T0,R),s1=scan(T1,R);const m0=new Map(s0.map(x=>[x.key,new Set(x.refs)]));const out=[];const cut=(s,n)=>{s=String(s||'');return s.length>n?s.slice(0,n)+' [...]':s;};\n   for(const c of s1){const p0=m0.get(c.key);const nr=p0?c.refs.filter(r=>!p0.has(r)):c.refs;if(!nr.length)continue;const own=[],means=[];for(const r of nr)for(const z of (c.byRef[r]||[])){if(!own.includes(z.l))own.push(z.l);if(z.m&&!means.includes(z.m))means.push(z.m);}const V=nr.map(r=>r.replace(/\\b[a-z]/g,x=>x.toUpperCase())).join(', ');const S=c.side==='CHALLENGER'?'CHALLENGER ':'';\n    out.push({kind:'SELF-CONTRADICTION',src:'E-GATE B7',key:c.key,lines:[c.line].concat(own),live:LIVE,why:'THE SELF-CONTRADICTION RULE (E-B7, pkgEB7; ruling 421): your '+S+'CONCEDED LINKS line counts premise '+c.n+' UNEXHIBITED on '+V+', while every ANSWER CHECK line on '+V+' for the '+c.sideW+'\\'s answer now reads MEETS. The rule treats them as the same ground; both cannot stand. PREMISE '+c.n+': '+(c.entry?cut(c.entry,600):'(list entry not read)')+'. CHANGE TO your '+S+'CONCEDED LINKS line without premise '+c.n+' counted UNEXHIBITED, or CHANGE TO the ANSWER CHECK line graded MISSES or FAILS; or KEEP quoting >=6 words of the premise entry and >=6 words of the MEANS ('+(means[0]?cut(means[0],220):'given above')+') and saying how the two grounds differ.',b7:{side:c.side,n:c.n,refs:nr,verses:V,round:c.round,entry:String(c.entry||'').slice(0,1500),seg:c.seg.slice(0,600),means:means.map(x=>x.slice(0,600)),ac:own.map(a=>a.slice(0,900))}});}return out;}\n  return {LIVE,cure,scan,diff};})();"
});

// Send Back Record LIB[2775, 2779]: build same-reply applied CHANGE list and pass to B7.cure
coreOps.push({
  id: 'G1-2775',
  target: 'lib',
  lib_index: 2775,
  find: "(b.items||[]).forEach((it,k)=>{const a=A[it.sid];const ans=a?a.ans:'NO ANSWER';tally[ans]++;",
  replace: "const __b7All=(b.items||[]).filter(y=>y&&A[y.sid]&&A[y.sid].ans==='CHANGE'&&A[y.sid].to).map(y=>({sid:y.sid,rule:y.rule,to:A[y.sid].to,why:A[y.sid].why}));(b.items||[]).forEach((it,k)=>{const a=A[it.sid];const ans=a?a.ans:'NO ANSWER';tally[ans]++;"
});
coreOps.push({
  id: 'G1-2779',
  target: 'lib',
  lib_index: 2779,
  find: "if(it.b7){try{__ec=B7.cure(it,a||{ans:'NO ANSWER'});}catch(e){__ec={status:'UNREAD',why:'self-contradiction cure reading error: '+String(e&&e.message||e).slice(0,160)};}}",
  replace: "if(it.b7){try{const __b7O=__b7All.filter(o=>o.sid!==it.sid);__ec=B7.cure(it,a||{ans:'NO ANSWER'},__b7O);}catch(e){__ec={status:'UNREAD',why:'self-contradiction cure reading error: '+String(e&&e.message||e).slice(0,160)};}}"
});

// Unify Judge Enforcer Build LIB[3175..3189] onto B7.scan(j.t, R, {ri11})
const oldJeB7 = baseLib.lines.slice(3175, 3190).join('\n');
if (!oldJeB7.includes('__acG') || !oldJeB7.includes("rule:'E-B7'")) {
  throw new Error('Unexpected Judge Enforcer B7 lines 3175..3189');
}
coreOps.push({
  id: '18D-3175',
  target: 'lib',
  lib_index: 3175,
  find: baseLib.lines[3175],
  replace: "{const __seen=new Set();let __si=0;for(const j of judges){for(const c of B7.scan(j.t,R,{ri11:typeof __ri11==='function'?__ri11:null})){const key=j.seat+'|'+c.sd+'|'+c.n;if(__seen.has(key))continue;__seen.add(key);__si++;const id='S'+__si+'.1';items.push({ids:[{id,rule:'E-B7',seat:j.seat,grade:'DIFFERENT GROUND',item:'SELF-CONTRADICTION '+c.sideW+' premise '+c.n+' on '+c.verses,flagged_line:c.line,response_line:c.ac.join('\\n').slice(0,700),b7:{side:c.side,n:c.n,refs:c.refs,verses:c.verses,round:c.round,entry:c.entry.slice(0,1500),seg:c.seg.slice(0,600),means:c.means.map(x=>x.slice(0,600)),ac:c.ac.map(a=>a.slice(0,900))}}],text:'ITEM S'+__si+' (E-B7, a premise this judge counts UNEXHIBITED on '+c.verses+', where its own ANSWER CHECK lines on the '+c.sideW+'\\'s answers read MEETS):\\nTHE PREMISE (number '+c.n+', listed against the '+c.sideW+'): '+(c.entry?cut(c.entry,1200):'(the list entry was not found)')+'\\nTHIS JUDGE\\'S COUNT ('+id+', '+__jl(j.seat)+'): '+cut(c.seg,600)+'\\nTHIS JUDGE\\'S ANSWER CHECK LINES ON '+c.verses+' (each MEETS):\\n'+c.ac.map(a=>'- '+cut(a,900)).join('\\n')});}}}"
});
for (let idx = 3176; idx <= 3189; idx++) {
  coreOps.push({
    id: '18D-del-' + idx,
    target: 'lib',
    lib_index: idx,
    find: baseLib.lines[idx],
    replace: ''
  });
}

// Insert B7 ([2491, 2508]) into Judge Enforcer Build x3 and Gate Build/Record/Late Gate x9 MAP entries
for (const k of ['Judge Enforcer Build', 'Alt Judge Enforcer Build', 'R2 Alt Judge Enforcer Build']) {
  coreOps.push({
    id: '18D-MAP-' + k.replace(/\s+/g, '_'),
    target: 'map_insert',
    key: k,
    before_entry: [2973, 3028],
    entries: [[2491, 2508]]
  });
}
for (const k of ['Gate Build', 'Alt Gate Build', 'R2 Alt Gate Build', 'Gate Record', 'Alt Gate Record', 'R2 Alt Gate Record', 'Late Gate Build', 'Alt Late Gate Build', 'R2 Alt Late Gate Build']) {
  coreOps.push({
    id: '18D-MAP-' + k.replace(/\s+/g, '_'),
    target: 'map_insert',
    key: k,
    before_entry: [1747, 1753],
    entries: [[2491, 2508]]
  });
}

// Hook B7.diff into gateItems2024 (LIB[1752]), NK (LIB[1824]), and gateCure2024 (LIB[1831])
coreOps.push({
  id: '18D-1752',
  target: 'lib',
  lib_index: 1752,
  find: "for(const x of rudPair2024(T1))items.push({kind:'RULE K-RUD',src:'E-GATE RUD',key:x.key,why:x.why,lines:x.lines,live:false}); /* ASK 356: after pkgVNV, so earlier gate ids keep their numbers; TRIAL, record only */",
  replace: "for(const x of rudPair2024(T1))items.push({kind:'RULE K-RUD',src:'E-GATE RUD',key:x.key,why:x.why,lines:x.lines,live:false}); /* ASK 356: after pkgVNV, so earlier gate ids keep their numbers; TRIAL, record only */ for(const x of (typeof B7==='object'&&B7.diff?B7.diff(T0,T1,ctx&&ctx.R):[]))items.push(x);"
});
coreOps.push({
  id: '18D-1824',
  target: 'lib',
  lib_index: 1824,
  find: "const NK=(R2.items||[]).filter(z=>!keysG.has(z.key)&&(z.src==='K re-read'||z.src==='E-GATE B'||z.src==='E-GATE M'||z.kind==='RESULT DIFFERS')&&z.live);",
  replace: "const NK=(R2.items||[]).filter(z=>!keysG.has(z.key)&&(z.src==='K re-read'||z.src==='E-GATE B'||z.src==='E-GATE M'||z.src==='E-GATE B7'||z.kind==='RESULT DIFFERS')&&z.live);"
});
coreOps.push({
  id: '18D-1831',
  target: 'lib',
  lib_index: 1831,
  find: "else if(x.src==='E-LAY'){",
  replace: "else if(x.b7){const __bo=Object.keys(A).filter(k=>k!==x.gid&&A[k]&&A[k].ans==='CHANGE'&&A[k].to&&(applied.has(k)||supBy.has(k))).map(k=>({sid:k,to:A[k].to,why:A[k].why}));const __bc=B7.cure(x,a,__bo);const __chgOk=a.ans!=='CHANGE'||applied.has(x.gid)||supBy.has(x.gid)||gateStands2024(a.to,R2.T1);if(a.ans==='CHANGE'&&!__chgOk){cured=false;why='the gate change was not applied ('+__bc.why+')';}else if(a.ans==='CHANGE'&&__bc.status==='CURED'&&now.has(x.key)){cured=false;why='the gate change did not clear the self-contradiction on the corrected text ('+__bc.why+')';}else{cured=__bc.status==='CURED';why=__bc.why;}}\n  else if(x.src==='E-LAY'){"
});

// Gate Build & Late Gate Build instructions when an E-B7 item is sent
coreOps.push({
  id: '18D-2396',
  target: 'lib',
  lib_index: 2396,
  find: "+(G.items.some(x=>x.kind==='RESULT DIFFERS')?' A KEEP also answers a RESULT DIFFERS item: your written RESULT stays in your text and this item does not count against you; the panel counts the result derived from the corrected lines.':'')",
  replace: "+(G.items.some(x=>x.kind==='RESULT DIFFERS')?' A KEEP also answers a RESULT DIFFERS item: your written RESULT stays in your text and this item does not count against you; the panel counts the result derived from the corrected lines.':'')+(G.items.some(x=>x.b7)?' A KEEP also answers a SELF-CONTRADICTION (E-GATE B7) item ONLY when your reason quotes >=6 words in a row of the premise entry AND >=6 words in a row of the press MEANS and says how the two grounds differ; otherwise CHANGE TO one of its lines.':'')"
});
coreOps.push({
  id: '18D-3486',
  target: 'lib',
  lib_index: 3486,
  find: "+(items.some(x=>x.kind==='RESULT DIFFERS')?'A KEEP also answers a RESULT DIFFERS item: your written RESULT stays in your text and this item does not count against you; the panel counts the result derived from the corrected lines. ':'')",
  replace: "+(items.some(x=>x.kind==='RESULT DIFFERS')?'A KEEP also answers a RESULT DIFFERS item: your written RESULT stays in your text and this item does not count against you; the panel counts the result derived from the corrected lines. ':'')+(items.some(x=>x.b7)?'A KEEP also answers a SELF-CONTRADICTION (E-GATE B7) item ONLY when your reason quotes >=6 words in a row of the premise entry AND >=6 words in a row of the press MEANS and says how the two grounds differ; otherwise CHANGE TO one of its lines. ':'')"
});

function checkHygiene(mainPath, childPath, baseM, baseC, ledger) {
  const mw = C.loadWorkflow(fs.readFileSync(mainPath, 'utf8')).wf;
  const cw = C.loadWorkflow(fs.readFileSync(childPath, 'utf8')).wf;
  const ml = C.splitLib(mw.nodes.find(n => n.name === 'Shared Library').parameters.jsCode);
  const bl = C.splitLib(baseM.nodes.find(n => n.name === 'Shared Library').parameters.jsCode);
  const issues = [];

  const countChar = (s, re) => (String(s || '').match(re) || []).length;
  const baseEmLib = bl.lines.reduce((a, l) => a + countChar(l, /\u2014/g), 0);
  const newEmLib = ml.lines.reduce((a, l) => a + countChar(l, /\u2014/g), 0);
  if (newEmLib > baseEmLib) issues.push('introduced U+2014 in LIB: ' + baseEmLib + ' -> ' + newEmLib);

  for (const ch of (ledger.lib_lines_changed || [])) {
    const line = ml.lines[ch.lib_index];
    if (/\r/.test(line)) issues.push('raw CR in LIB[' + ch.lib_index + ']');
    if (/(?:gpt-|claude-|grok-|qwen-|deepseek-|gemini-|mistral-|llama-)/i.test(line)) {
      issues.push('model name literal in LIB[' + ch.lib_index + ']');
    }
    if (/reasoning_effort|thinking_level|budget_tokens/.test(line)) {
      issues.push('reasoning/effort key in LIB[' + ch.lib_index + ']');
    }
  }
  for (const wPair of [['main', mw, baseM], ['child', cw, baseC]]) {
    const [lbl, wf, bwf] = wPair;
    for (const n of wf.nodes) {
      const code = n.parameters && n.parameters.jsCode;
      if (typeof code !== 'string') continue;
      const bn = bwf.nodes.find(x => x.name === n.name);
      const bcode = bn && bn.parameters ? bn.parameters.jsCode : '';
      if (code === bcode) continue;
      if (n.name !== 'Shared Library') {
        if (/\r/.test(code)) issues.push('raw CR in ' + lbl + ':' + n.name);
        if (countChar(code, /\u2014/g) > countChar(bcode, /\u2014/g)) issues.push('introduced U+2014 in ' + lbl + ':' + n.name);
        if (/reasoning_effort|thinking_level|budget_tokens/.test(code) && !/reasoning_effort|thinking_level|budget_tokens/.test(bcode)) {
          issues.push('reasoning/effort key in ' + lbl + ':' + n.name);
        }
      }
    }
  }
  if (issues.length) throw new Error('hygiene failure: ' + issues.join('; '));
}

function writeVerbatimDiffs(ledger, outMdPath, outMainWf, outChildWf) {
  const lines = [];
  lines.push('# Revision 18 (REV18-44109) — Verbatim Diffs (`s1_verbatim_diffs`)');
  lines.push('');
  lines.push('- **Base Main:** `' + path.relative(ROOT, BASE_MAIN).replace(/\\/g, '/') + '` (`versionId=' + baseMainWf.versionId + '`, `lib_sha16=' + ledger.base_lib_sha16 + '`)');
  lines.push('- **Base Child:** `' + path.relative(ROOT, BASE_CHILD).replace(/\\/g, '/') + '` (`versionId=' + baseChildWf.versionId + '`)');
  lines.push('- **Candidate Main:** `' + path.relative(ROOT, outMainWf).replace(/\\/g, '/') + '` (`lib_sha16=' + ledger.new_lib_sha16 + '`, `map_sha16_engine=' + ledger.new_map_sha16_engine + '`)');
  lines.push('- **Candidate Child:** `' + path.relative(ROOT, outChildWf).replace(/\\/g, '/') + '` (`child_changed=' + ledger.child_changed + '`)');
  lines.push('');
  const patchObj = JSON.parse(fs.readFileSync(ledger.patch, 'utf8'));
  lines.push('## Patch Operations (' + (patchObj.ops || []).length + ')');
  lines.push('');
  for (const op of (patchObj.ops || [])) {
    lines.push('### `' + op.id + '` (`' + op.target + (op.lib_index != null ? ' LIB[' + op.lib_index + ']' : op.key ? ' MAP[' + op.key + ']' : op.node ? ' ' + op.workflow + ':' + op.node : '') + '`)');
    if (op.target === 'map_insert') {
      lines.push('- `before_entry`: `' + JSON.stringify(op.before_entry) + '`, `entries`: `' + JSON.stringify(op.entries) + '`');
    } else {
      lines.push('```diff');
      lines.push('- ' + String(op.find || '').split('\n').join('\n- '));
      lines.push('+ ' + String(op.replace || '').split('\n').join('\n+ '));
      lines.push('```');
    }
    lines.push('');
  }
  lines.push('## Changed Nodes (`' + ledger.nodes_changed.length + '`)');
  lines.push('');
  for (const nc of ledger.nodes_changed) {
    lines.push('- `' + nc.workflow + ':' + nc.node + '` (`sha256` `' + nc.old_sha256.slice(0, 16) + '` -> `' + nc.new_sha256.slice(0, 16) + '`, len `' + nc.old_len + '` -> `' + nc.new_len + '`)');
  }
  fs.writeFileSync(outMdPath, lines.join('\n') + '\n');
}

const patchPath = path.join(OUT_DIR, 'patch_rev18.json');
const outMain = path.join(OUT_DIR, 'wf_main_rev18_candidate.json');
const outChild = path.join(OUT_DIR, 'wf_child_rev18_candidate.json');
const outRevert = path.join(OUT_DIR, 'revert_rev18.json');
const outDiffMd = path.join(OUT_DIR, 's1_verbatim_diffs.md');

const patchDoc = {
  package: 'rev18',
  description: 'Revision 18 (REV18-44109): OBJ-18A, OBJ-18B, OBJ-18C, OBJ-18D, G1, G2 (excludes OBJ-18E per #621)',
  expect_base_versionId: baseMainWf.versionId,
  expect_lib_sha16: baseLibSha16,
  ops: coreOps
};
fs.writeFileSync(patchPath, JSON.stringify(patchDoc, null, 2));

const ledger = repack(BASE_MAIN, patchPath, outMain, BASE_CHILD, outChild);
const vm = unpack(outMain, path.join(SCRATCH_DIR, 'main'));
const vc = unpack(outChild, path.join(SCRATCH_DIR, 'child'), { libFrom: outMain });
if (!vm.report.ok) throw new Error('Main unpack failed: ' + JSON.stringify(vm.report.failures));
if (!vc.report.ok) throw new Error('Child unpack failed: ' + JSON.stringify(vc.report.failures));

checkHygiene(outMain, outChild, baseMainWf, baseChildWf, ledger);

const R = {
  package: 'rev18',
  note: 'Revert = write each base_jsCode back by node name and id, then verify sha256 matches base_sha256.',
  main: diffWf(BASE_MAIN, outMain),
  child: diffWf(BASE_CHILD, outChild)
};
fs.writeFileSync(outRevert, JSON.stringify(R, null, 1));
writeVerbatimDiffs(ledger, outDiffMd, outMain, outChild);

const canonPy = execFileSync('python', [path.join(ROOT, 'tools/verify_canon_md5.py'), outMain, outChild], { encoding: 'utf8' });

const manifest = {
  package: 'REVISION 18 (REV18-44109)',
  base_main: { path: 'live_snapshots/wf_main_rev17_readback.json', id: baseMainWf.id, versionId: baseMainWf.versionId, lib_sha16: baseLibSha16 },
  base_child: { path: 'live_snapshots/wf_child_rev14_readback.json', id: baseChildWf.id, versionId: baseChildWf.versionId },
  items: ['OBJ-18A', 'OBJ-18B', 'OBJ-18C', 'OBJ-18D', 'G1', 'G2'],
  excluded_per_621: ['OBJ-18E'],
  ops_count: coreOps.length,
  base_lib_sha16: ledger.base_lib_sha16,
  new_lib_sha16: ledger.new_lib_sha16,
  new_map_sha16_engine: ledger.new_map_sha16_engine,
  lib_lines_changed: ledger.lib_lines_changed.length,
  map_n_changed: Object.keys(ledger.map_n_changed).length,
  nodes_changed: ledger.nodes_changed.map(x => x.workflow + ':' + x.node),
  child_changed: ledger.child_changed,
  main_unpack_ok: vm.report.ok,
  main_code_nodes: vm.report.code_nodes,
  main_stub_nodes: vm.report.stub_nodes,
  child_unpack_ok: vc.report.ok,
  child_code_nodes: vc.report.code_nodes,
  child_stub_nodes: vc.report.stub_nodes,
  verify_rest_of_json_identical: true,
  canon_md5_output: canonPy.trim().split(/\r?\n/),
  files: {
    patch: path.relative(ROOT, patchPath).replace(/\\/g, '/'),
    main: path.relative(ROOT, outMain).replace(/\\/g, '/'),
    child: path.relative(ROOT, outChild).replace(/\\/g, '/'),
    revert: path.relative(ROOT, outRevert).replace(/\\/g, '/'),
    diffs: path.relative(ROOT, outDiffMd).replace(/\\/g, '/')
  }
};
fs.writeFileSync(path.join(OUT_DIR, 'manifest_rev18.json'), JSON.stringify(manifest, null, 2) + '\n');
console.log(JSON.stringify(manifest, null, 2));
