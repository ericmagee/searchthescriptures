#!/usr/bin/env node
'use strict';
// build_patch_phase3b.js — builds candidate/patch_phase3b_prompts.json (Package B: 1A + 1B + bidirectional 1C),
// cleanly stacked on Package A (candidate/wf_main_phase4_eff_candidate.json + wf_child_phase4_eff_candidate.json).
// Strictly symmetric across Defender and Challenger; zero DG/corpus/sight/conclusion/doctrine text (Rulings 382/383).
// Zero reasoning parameter edits. REQUIRES section 27 dry regrade before live deployment.
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const C = require(path.join(ROOT, 'tools', 'libcore'));

const basePath = path.join(ROOT, 'candidate', 'wf_main_phase4_eff_candidate.json');
const childPath = path.join(ROOT, 'candidate', 'wf_child_phase4_eff_candidate.json');
const baseWf = C.loadWorkflow(fs.readFileSync(basePath, 'utf8')).wf;
const childWf = C.loadWorkflow(fs.readFileSync(childPath, 'utf8')).wf;
const lib = C.splitLib(baseWf.nodes.find(n => n.name === 'Shared Library').parameters.jsCode);

const getCode = (wf, n) => { const x = wf.nodes.find(y => y.name === n); if (!x) throw new Error('missing node ' + n); return x.parameters.jsCode; };
const countOcc = (h, s) => { let c = 0, i = -1; while ((i = h.indexOf(s, i + 1)) >= 0) c++; return c; };
const once = (h, f, l) => { const c = countOcc(h, f); if (c !== 1) throw new Error(l + ': expected 1 match, got ' + c + ' for: ' + f.slice(0, 80)); };

const ops = [];

// =================================================================================================
// 1A. RULE E-ANS Commitment 8 Fact Test (LIB[3192] + LIB[3206] ESR_BASE)
// Users: Judge Enforcer Build, Alt Judge Enforcer Build, R2 Alt Judge Enforcer Build
// =================================================================================================
const F_1A_RULE = "Decide FIRST what the right grade is: MEETS only when the answer shows, in its own words, how the verse fits the answering side\\'s case, or why the stated meaning does not follow from what the verse says. ";
const A_1A_INSERT = "By Commitment 8 (Isaiah 28:10), an answer whose fit rests on a fact that the quoted rows, read together, do not give does not meet the press (one verse read alone does not give a contested fact): when a judge grades an answer MISSES and names a fact the quoted rows do not give, DISAGREE with RIGHT: MEETS only if you quote in your reason the rows in the item that state or give that fact; if the quoted rows do not give that fact, AGREE with RIGHT: MISSES. ";
if (A_1A_INSERT.length !== 458 || /['"]/.test(A_1A_INSERT)) throw new Error('1A sentence contract mismatch');
once(lib.lines[3192], F_1A_RULE, 'LIB[3192]');
ops.push({ id: 'P3B-1A-RULE-EANS', target: 'lib', lib_index: 3192, find: F_1A_RULE, replace: F_1A_RULE + A_1A_INSERT, count: 1 });

const F_1A_ESR = 'ESR_BASE=8834,';
const R_1A_ESR = 'ESR_BASE=9292,';
once(lib.lines[3206], F_1A_ESR, 'LIB[3206]');
ops.push({ id: 'P3B-1A-ESR-BASE', target: 'lib', lib_index: 3206, find: F_1A_ESR, replace: R_1A_ESR, count: 1 });

// =================================================================================================
// 1B. Reread Build Prompt Hygiene (riding on Package A 2B stubs: LIB[3916, 3917, 3918, 3923, 3928, 3929])
// Users: Reread Build, Alt Reread Build, R2 Alt Reread Build
// =================================================================================================
const F_1B_L9 = "const RULES=U0.slice(0,at);";
const R_1B_L9 = "const RULES0=U0.slice(0,at);const piAt=RULES0.indexOf('\\n\\nTHE JUDGES\\' OWN POINTS AT ISSUE ENTRIES FOR THE PAIRS IN THIS CALL');const RULES=piAt>=0?RULES0.slice(0,piAt):RULES0;";
once(lib.lines[3916], F_1B_L9, 'LIB[3916]');
ops.push({ id: 'P3B-1B-strip-jb0-points', target: 'lib', lib_index: 3916, find: F_1B_L9, replace: R_1B_L9, count: 1 });

const F_1B_L10 = "const blocks={};const ids=[];for(const j of JB){for(const p of String(j.body.messages[1].content||'').split(/\\n\\n(?=ITEM [A-Z]+\\d+ \\()/)){const m=p.match(/^ITEM ([A-Z]+\\d+) \\(/);if(m&&!(m[1] in blocks))blocks[m[1]]=p;}for(const x of j.ids)ids.push(x);}";
const R_1B_L10 = "const blocks={};const ids=[];const piById={};for(const j of JB){const u=String(j.body.messages[1].content||'');const ia=u.search(/\\n\\nITEM [A-Z]+\\d+ \\(/);const hd=ia>=0?u.slice(0,ia):u;const pm=hd.indexOf('\\n\\nTHE JUDGES\\' OWN POINTS AT ISSUE ENTRIES FOR THE PAIRS IN THIS CALL');if(pm>=0){const bp=hd.slice(pm+2).replace(/^[^\\n]*\\n?/,'');for(const ln of bp.split(/\\n(?=- for )/)){const m=ln.match(/^- for ([^()]+?) \\((.+? vs .+?, the judge's own P\\d+)\\): ([\\s\\S]*)$/);if(!m)continue;for(const id of m[1].split(/\\s*,\\s*/)){const k=id.trim();if(k)(piById[k]=piById[k]||[]).push({meta:m[2],e:m[3]});}}}for(const p of u.split(/\\n\\n(?=ITEM [A-Z]+\\d+ \\()/)){const m=p.match(/^ITEM ([A-Z]+\\d+) \\(/);if(m&&!(m[1] in blocks))blocks[m[1]]=p;}for(const x of j.ids)ids.push(x);}";
once(lib.lines[3917], F_1B_L10, 'LIB[3917]');
ops.push({ id: 'P3B-1B-harvest-points', target: 'lib', lib_index: 3917, find: F_1B_L10, replace: R_1B_L10, count: 1 });

const F_1B_L11 = "const HEAD='SECOND READING. Each ITEM below is shown as it was first read. After that reading one judge was sent the enforcer\\'s reason and replaced its line; the replaced line is given under the ITEM. Read only the replaced line, under the same rule and beside the same record, as the line of the id named. A replaced line is judged as it now stands: its grade, its ground and its quotations. Reply with exactly one ENFORCER line for each REPLY LINE DUE, in the form above, and nothing else.';";
const R_1B_L11 = "const HEAD='SECOND READING. Each ITEM below is shown as it was first read. After that reading one judge was sent the enforcer\\'s first-reading reason and replaced its line; both the first-reading reason and the replaced line are given under the ITEM. Read only the replaced line, under the same rule and beside the same record, as the line of the id named, checking whether the replaced line cures the defect named in the first reading and stands under the rule: its grade, its ground and its quotations. Reply with exactly one ENFORCER line for each REPLY LINE DUE, in the form above, and nothing else.';";
once(lib.lines[3918], F_1B_L11, 'LIB[3918]');
ops.push({ id: 'P3B-1B-head-reason', target: 'lib', lib_index: 3918, find: F_1B_L11, replace: R_1B_L11, count: 1 });

const F_1B_L16 = " const text=blk.replace(/\\nREPLY LINES DUE FOR THIS ITEM:[^\\n]*/,'')+'\\nTHE REPLACED LINE of '+y.id+', written after the send-back in place of its line above:\\n'+String(x.to).trim()+'\\nREPLY LINE DUE: '+y.id;";
const R_1B_L16 = " const r1Txt=String(x.reason==null?'':x.reason).trim();const text=blk.replace(/\\nREPLY LINES DUE FOR THIS ITEM:[^\\n]*/,'')+(r1Txt?'\\nTHE FIRST READING OF '+y.id+' (sent to the judge at the send-back):\\n'+r1Txt:'')+'\\nTHE REPLACED LINE of '+y.id+', written after the send-back in place of its line above:\\n'+String(x.to).trim()+'\\nREPLY LINE DUE: '+y.id;";
once(lib.lines[3923], F_1B_L16, 'LIB[3923]');
ops.push({ id: 'P3B-1B-show-first-reason', target: 'lib', lib_index: 3923, find: F_1B_L16, replace: R_1B_L16, count: 1 });

const F_1B_L21_22 = "return C.map((c,ci)=>({json:{rr_skip:false,call:ci+1,calls:C.length,model,run_token,not_checked:ci===0?not_checked:[],ids:c.map(x=>({id:x.id,seat:x.seat,sid:x.sid,rule:x.rule,item:x.item,to:x.to,from:x.from,reason:x.reason})),\n body:{model,max_tokens:Math.max(Number(JB[0].body.max_tokens)||0,8000),temperature:0,messages:[{role:'system',content:SYS},{role:'user',content:RULES+'\\n\\n'+HEAD+'\\n\\n'+c.map(x=>x.text).join('\\n\\n')}]}}}));";
const R_1B_L21_22 = "return C.map((c,ci)=>{const PE=[];for(const x of c)for(const q of (piById[x.id]||[])){const o=PE.find(y=>y.meta===q.meta&&y.e===q.e);if(o){if(!o.ids.includes(x.id))o.ids.push(x.id);}else PE.push({ids:[x.id],meta:q.meta,e:q.e});}const PS=PE.length?'\\n\\nTHE JUDGES\\' OWN POINTS AT ISSUE ENTRIES FOR THE PAIRS IN THIS CALL (pkgREC, ASK 515; for a line that names no POINT, matched by its pair; read each with the LINE ids it names):\\n'+PE.map(y=>'- for '+y.ids.join(', ')+' ('+y.meta+'): '+y.e).join('\\n'):'';return {json:{rr_skip:false,call:ci+1,calls:C.length,model,run_token,not_checked:ci===0?not_checked:[],ids:c.map(x=>({id:x.id,seat:x.seat,sid:x.sid,rule:x.rule,item:x.item,to:x.to,from:x.from,reason:x.reason})),\n body:{model,max_tokens:Math.max(Number(JB[0].body.max_tokens)||0,8000),temperature:0,messages:[{role:'system',content:SYS},{role:'user',content:RULES+PS+'\\n\\n'+HEAD+'\\n\\n'+c.map(x=>x.text).join('\\n\\n')}]}}};});";
once(lib.lines[3928] + '\n' + lib.lines[3929], F_1B_L21_22, 'LIB[3928..3929]');
const F_1B_L21 = "return C.map((c,ci)=>({json:{rr_skip:false,call:ci+1,calls:C.length,model,run_token,not_checked:ci===0?not_checked:[],ids:c.map(x=>({id:x.id,seat:x.seat,sid:x.sid,rule:x.rule,item:x.item,to:x.to,from:x.from,reason:x.reason})),";
const R_1B_L21 = "return C.map((c,ci)=>{const PE=[];for(const x of c)for(const q of (piById[x.id]||[])){const o=PE.find(y=>y.meta===q.meta&&y.e===q.e);if(o){if(!o.ids.includes(x.id))o.ids.push(x.id);}else PE.push({ids:[x.id],meta:q.meta,e:q.e});}const PS=PE.length?'\\n\\nTHE JUDGES\\' OWN POINTS AT ISSUE ENTRIES FOR THE PAIRS IN THIS CALL (pkgREC, ASK 515; for a line that names no POINT, matched by its pair; read each with the LINE ids it names):\\n'+PE.map(y=>'- for '+y.ids.join(', ')+' ('+y.meta+'): '+y.e).join('\\n'):'';return {json:{rr_skip:false,call:ci+1,calls:C.length,model,run_token,not_checked:ci===0?not_checked:[],ids:c.map(x=>({id:x.id,seat:x.seat,sid:x.sid,rule:x.rule,item:x.item,to:x.to,from:x.from,reason:x.reason})),";
const F_1B_L22 = " body:{model,max_tokens:Math.max(Number(JB[0].body.max_tokens)||0,8000),temperature:0,messages:[{role:'system',content:SYS},{role:'user',content:RULES+'\\n\\n'+HEAD+'\\n\\n'+c.map(x=>x.text).join('\\n\\n')}]}}}));";
const R_1B_L22 = " body:{model,max_tokens:Math.max(Number(JB[0].body.max_tokens)||0,8000),temperature:0,messages:[{role:'system',content:SYS},{role:'user',content:RULES+PS+'\\n\\n'+HEAD+'\\n\\n'+c.map(x=>x.text).join('\\n\\n')}]}}};});";
once(lib.lines[3928], F_1B_L21, 'LIB[3928]');
once(lib.lines[3929], F_1B_L22, 'LIB[3929]');
ops.push({ id: 'P3B-1B-collect-points', target: 'lib', lib_index: 3928, find: F_1B_L21, replace: R_1B_L21, count: 1 });
ops.push({ id: 'P3B-1B-attach-points', target: 'lib', lib_index: 3929, find: F_1B_L22, replace: R_1B_L22, count: 1 });

// =================================================================================================
// 1C. Bidirectional Two-Sample Enforcer Check on E-ANS MISSES <-> MEETS Send-Backs (pkgES2)
// =================================================================================================
// 1C.1 Wire Branch 1 of * Judge Enforcer Retry Needed? -> * Judge Enforcer Resend Build
ops.push({ id: 'P3B-1C-wire-main', target: 'connection', workflow: 'main', from_node: 'Judge Enforcer Retry Needed?', branch: 1, expect_to: 'Judge Enforcer Record', new_to: 'Judge Enforcer Resend Build', replace: '' });
ops.push({ id: 'P3B-1C-wire-alt', target: 'connection', workflow: 'main', from_node: 'Alt Judge Enforcer Retry Needed?', branch: 1, expect_to: 'Alt Judge Enforcer Record', new_to: 'Alt Judge Enforcer Resend Build', replace: '' });
ops.push({ id: 'P3B-1C-wire-r2', target: 'connection', workflow: 'child', from_node: 'R2 Alt Judge Enforcer Retry Needed?', branch: 1, expect_to: 'R2 Alt Judge Enforcer Record', new_to: 'R2 Alt Judge Enforcer Resend Build', replace: '' });

// 1C.2 Update * Judge Enforcer Resend Build (main, alt, child R2 alt)
function buildResendCode(prefix) {
  const JE_B = prefix + 'Judge Enforcer Build';
  const JE_C = prefix + 'Judge Enforcer Call openrouter';
  const RB_N = prefix + 'Judge Enforcer Retry Build';
  const RC_N = prefix + 'Judge Enforcer Retry Call openrouter';
  return [
    `if(false){$("${JE_B}");$("${JE_C}");$("${RB_N}");$("${RC_N}");}`,
    `const RB=$('${RB_N}').all().map(x=>x.json),out=[];`,
    `let RR=[];try{if($('${RC_N}').isExecuted)RR=$('${RC_N}').all().map(x=>x.json);}catch(e){RR=[];}`,
    `if(RR.length)RB.forEach((h,k)=>{const r=RR[k];const c=r&&Array.isArray(r.choices)&&r.choices[0];const w=!c?'no choices':!String((c.message&&c.message.content)||'').trim()?(c.finish_reason==='length'?'empty content (finish_reason length)':'empty content'):null;if(h&&h.esr_retry===true&&h.body&&w)out.push({json:{ers_resend:true,ers_k:k,ers_why:w,body:h.body,model:h.model,run_token:h.run_token}});});`,
    `try{`,
    ` let B=[];try{B=$('${JE_B}').all().map(x=>x.json);}catch(e){B=[];}`,
    ` let R0=[];try{if($('${JE_C}').isExecuted)R0=$('${JE_C}').all().map(x=>x.json);}catch(e){R0=[];}`,
    ` const first=B[0]||{};`,
    ` if(!first.je_skip&&B.length&&R0.length){`,
    `  let nb=B.slice(),nr=R0.slice();`,
    `  if(RR.length){const nbx=[],nrx=[];B.forEach((b,i)=>{const hs=RB.map((h,k)=>({h,r:RR[k]})).filter(z=>z.h&&z.h.esr_retry===true&&z.h.esr_of===i);if(!hs.length){nbx.push(b);nrx.push(R0[i]);return;}for(const z of hs){nbx.push({...b,ids:z.h.ids,body:z.h.body});nrx.push(z.r||{});}});nb=nbx;nr=nrx;}`,
    `  const V1={};const RX=/^ENFORCER\\s*:\\s*(?:(?:ITEM|ANSWER|ID)\\s+)?([BVKYHZPRS]\\d+(?:\\.\\d+)?)(?:\\s*(?:\\(\\s*[A-Za-z][\\w.-]*\\s*\\)|,\\s*[A-Za-z][\\w.-]*))?\\s*(?:--|—|–|-)\\s*(AGREE|DISAGREE|NO ANSWER)\\s*(?:--|—|–|-)?\\s*(?:RIGHT\\s*:\\s*(MEETS|MISSES|NOT VOID|VOID|BROKEN|STANDS|UNDERDETERMINED|COUNTED|SPARED|DOES NOT FOLLOW|FOLLOWS|TRUE|OVERSTATED|SAME GROUND|DIFFERENT GROUND)\\s*(?:--|—|–|-)?)?\\s*(.*)$/i;`,
    `  const __eplSame=ids=>{if(!Array.isArray(ids)||ids.length<2||ids.some(x=>x.rule!==ids[0].rule))return false;const a=ids.map(x=>String(x.grade||'')+'|'+String(x.flagged_line||''));return a.every(y=>y===a[0]);};`,
    `  nr.forEach((r,i)=>{let txt='';try{txt=String(r.choices[0].message.content||'');}catch(e){return;}if(!txt.trim())return;const __sk=[];`,
    `   for(const l of txt.split('\\n')){let __t=l.replace(/[*_\`]+/g,'').trim();{const __sf=__t.match(/^ENFORCER\\s*:\\s*(?:(?:JUDGE|SEAT)\\s+)?([A-Za-z][\\w.-]*)\\s*\\(\\s*(?:(?:ITEM|ANSWER|ID)\\s+)?([BVKYHZPRS]\\d+(?:\\.\\d+)?)\\s*\\)\\s*((?:--|—|–|-)[\\s\\S]*)$/i);if(__sf&&!/^[BVKYHZPRS]\\d/i.test(__sf[1]))__t='ENFORCER: '+__sf[2]+' ('+__sf[1]+') '+__sf[3];}const m=__t.match(RX);`,
    `    if(m&&!/\\./.test(m[1])){const __c=((nb[i]||{}).ids||[]).filter(x=>String(x.id).toUpperCase().startsWith(m[1].toUpperCase()+'.'));if(__c.length>1&&__eplSame(__c)){for(const x of __c){const id=String(x.id).toUpperCase();if(!V1[id])V1[id]={v:m[2].toUpperCase(),right:(m[3]||'').toUpperCase()};}continue;}if(__c.length!==1)continue;m[1]=__c[0].id;}`,
    `    if(m){V1[m[1].toUpperCase()]={v:m[2].toUpperCase(),right:(m[3]||'').toUpperCase()};continue;}`,
    `    const s=__t.match(/^ENFORCER\\s*:\\s*(?:(?:JUDGE|SEAT)\\s+)?([A-Za-z][\\w.-]*)\\s*(?:--|—|–|-)\\s*(AGREE|DISAGREE|NO ANSWER)\\s*(?:--|—|–|-)?\\s*(?:RIGHT\\s*:\\s*(MEETS|MISSES|NOT VOID|VOID|BROKEN|STANDS|UNDERDETERMINED|COUNTED|SPARED|DOES NOT FOLLOW|FOLLOWS|TRUE|OVERSTATED|SAME GROUND|DIFFERENT GROUND)\\s*(?:--|—|–|-)?)?\\s*(.*)$/i);if(s&&!/^[BVKYHZPRS]\\d/i.test(s[1]))__sk.push(s);}`,
    `   if(__sk.length){const ids=((nb[i]||{}).ids||[]);if(ids.length===__sk.length&&__sk.map(s=>s[1].toLowerCase()).join('|')===ids.map(x=>String(x.seat||'').toLowerCase()).join('|'))ids.forEach((x,k)=>{const id=String(x.id).toUpperCase();if(!V1[id]){const s=__sk[k];V1[id]={v:s[2].toUpperCase(),right:(s[3]||'').toUpperCase()};}});}`,
    `  });`,
    `  const byBlk=new Map();let sys0=null,hdr0=null;`,
    `  nb.forEach((b,i)=>{if(!b||!Array.isArray(b.ids)||!b.body||!Array.isArray(b.body.messages)||b.body.messages.length<2)return;`,
    `   if(sys0==null)sys0=String(b.body.messages[0].content||'');`,
    `   const u=String(b.body.messages[1].content||'');const at=u.search(/\\n\\nITEM [A-Z]+\\d+ \\(/);`,
    `   if(hdr0==null&&at>=0){const h0=u.slice(0,at);const pi=h0.indexOf('\\n\\nTHE JUDGES\\' OWN POINTS AT ISSUE ENTRIES FOR THE PAIRS IN THIS CALL');hdr0=pi>=0?h0.slice(0,pi):h0;}`,
    `   const blks={};for(const p of u.split(/\\n\\n(?=ITEM [A-Z]+\\d+ \\()/)){const m=p.match(/^ITEM ([A-Z]+\\d+) \\(/);if(m)blks[m[1]]=p;}`,
    `   for(const x of b.ids){if(!x||x.rule!=='E-ANS')continue;const id=String(x.id||'').toUpperCase();const v=V1[id];if(!v||v.v!=='DISAGREE')continue;`,
    `    const g0=String(x.grade||'').toUpperCase();const g=g0==='FAILS'?'MISSES':g0;`,
    `    if(!((g==='MEETS'&&v.right==='MISSES')||(g==='MISSES'&&v.right==='MEETS')))continue;`,
    `    const bk=id.split('.')[0];const blk=blks[bk];if(!blk)continue;`,
    `    if(!byBlk.has(bk))byBlk.set(bk,{bk,blk,ids:[]});const gEnt=byBlk.get(bk);if(!gEnt.ids.some(z=>String(z.id).toUpperCase()===id))gEnt.ids.push({...x,id});`,
    `   }`,
    `  });`,
    `  if(byBlk.size&&sys0!=null&&hdr0!=null){`,
    `   const CALL_CHARS=40000;const batches=[[]];let used=0;`,
    `   for(const gEnt of byBlk.values()){`,
    `    const rline=gEnt.ids.length>1?'\\nREPLY LINES DUE FOR THIS ITEM: '+gEnt.ids.map(y=>y.id).join(', ')+' (one ENFORCER line for each; the ITEM id alone is not a label)':'\\nREPLY LINE DUE FOR THIS ITEM: '+gEnt.ids[0].id;`,
    `    const txt=gEnt.blk.replace(/\\nREPLY LINES DUE FOR THIS ITEM:[^\\n]*/,'')+rline;`,
    `    const sz=txt.length+2;`,
    `    if(used+sz>CALL_CHARS&&batches[batches.length-1].length){batches.push([]);used=0;}`,
    `    batches[batches.length-1].push({bk:gEnt.bk,ids:gEnt.ids,txt});used+=sz;`,
    `   }`,
    `   const b0=nb.find(x=>x&&x.body)||first;const mt=Math.max(Number(b0.body&&b0.body.max_tokens)||0,16000);`,
    `   batches.forEach((c,ci)=>{if(!c.length)return;const body={model:b0.model,max_tokens:mt,temperature:0,messages:[{role:'system',content:sys0},{role:'user',content:hdr0+'\\n\\n'+c.map(z=>z.txt).join('\\n\\n')}]};`,
    `    out.push({json:{ers_resend:true,ers_s2:true,s2_call:ci+1,s2_calls:batches.length,ids:c.flatMap(z=>z.ids),body,model:b0.model,run_token:b0.run_token||first.run_token||null}});});`,
    `  }`,
    ` }`,
    `}catch(__e){if(out.length)out[0].json.s2_build_error=String(__e&&__e.message||__e).slice(0,200);}`,
    `return out.length?out:[{json:{ers_resend:false}}];`
  ].join('\n');
}

for (const [wfName, wfObj, prefix, nodeName] of [
  ['main', baseWf, '', 'Judge Enforcer Resend Build'],
  ['main', baseWf, 'Alt ', 'Alt Judge Enforcer Resend Build'],
  ['child', childWf, 'R2 Alt ', 'R2 Alt Judge Enforcer Resend Build'],
]) {
  const orig = getCode(wfObj, nodeName);
  const repl = buildResendCode(prefix);
  const ce = C.compileCheck(repl, wfName + ':' + nodeName);
  if (ce) throw new Error('Resend Build compile error on ' + nodeName + ': ' + ce);
  ops.push({ id: 'P3B-1C-resend-build-' + nodeName.replace(/ /g, ''), target: 'node', workflow: wfName, node: nodeName, find: orig, replace: repl, count: 1 });
}

// 1C.3 Update MAP inline strings (p[7]) of * Judge Enforcer Record to also collect __s2B/__s2R independently of Retry Call
for (const [mapKey, prefix] of [
  ['Judge Enforcer Record', ''],
  ['Alt Judge Enforcer Record', 'Alt '],
  ['R2 Alt Judge Enforcer Record', 'R2 Alt '],
]) {
  const curInline = lib.map[mapKey].p[7][0];
  const f1 = "SB.forEach((s,j)=>{if(s&&s.ers_resend===true&&SR[j]){RR[s.ers_k]=SR[j];__esr.resent=(__esr.resent||0)+1;}});";
  const r1 = "SB.forEach((s,j)=>{if(s&&s.ers_resend===true&&!s.ers_s2&&s.ers_k!==undefined&&SR[j]){RR[s.ers_k]=SR[j];__esr.resent=(__esr.resent||0)+1;}});";
  once(curInline, f1, 'MAP[' + mapKey + '].p[7] ers_s2 guard');
  const s2Decl = `const __s2B=[],__s2R=[];let __s2Err=null;try{if($('${prefix}Judge Enforcer Resend Call openrouter').isExecuted){const SB=$('${prefix}Judge Enforcer Resend Build').all().map(x=>x.json),SR=$('${prefix}Judge Enforcer Resend Call openrouter').all().map(x=>x.json);SB.forEach((s,j)=>{if(s&&s.ers_resend===true&&s.ers_s2===true){__s2B.push(s);__s2R.push(SR[j]||{});}});}}catch(e){__s2Err=String(e&&e.message||e).slice(0,160);}\n`;
  ops.push({
    id: 'P3B-1C-map-s2load-' + mapKey.replace(/ /g, ''),
    target: 'map_edit',
    key: mapKey,
    p_index: 7,
    find: curInline,
    replace: s2Decl + curInline.replace(f1, r1),
    count: 1,
  });
}

// 1C.4 Add pkgES2 adjudication in LIB[3456] and expose es2 on enf428 in LIB[3458]
const F_1C_LIB3456 = "r.cure_reason=EAX_STATUS==='LIVE'?r.cure_reason.replace(/^ENFORCER DISAGREE/,'ENFORCER HELD (pkgEAX, not sent; W1 2904: '+note+')'):r.cure_reason+' (TRIAL pkgEAX: would not be sent: '+note+')';}}";
const R_1C_PKG_ES2 = "\nconst __es2={calls:(__s2B&&__s2B.length)||0,asked:0,confirmed:0,held:0,fallback:0,errors:[],...(typeof __s2Err==='string'&&__s2Err?{load_error:__s2Err}:{})};if(__es2.calls){const __V2={};const __s2ErrAt={};const __RX2=/^ENFORCER\\s*:\\s*(?:(?:ITEM|ANSWER|ID)\\s+)?([BVKYHZPRS]\\d+(?:\\.\\d+)?)(?:\\s*(?:\\(\\s*[A-Za-z][\\w.-]*\\s*\\)|,\\s*[A-Za-z][\\w.-]*))?\\s*(?:--|—|–|-)\\s*(AGREE|DISAGREE|NO ANSWER)\\s*(?:--|—|–|-)?\\s*(?:RIGHT\\s*:\\s*(MEETS|MISSES|NOT VOID|VOID|BROKEN|STANDS|UNDERDETERMINED|COUNTED|SPARED|DOES NOT FOLLOW|FOLLOWS|TRUE|OVERSTATED|SAME GROUND|DIFFERENT GROUND)\\s*(?:--|—|–|-)?)?\\s*(.*)$/i;__s2R.forEach((r,ci)=>{let t='';try{t=String(r.choices[0].message.content||'');}catch(e){const w='s2 call '+(ci+1)+': no reply ('+String(r&&r.error&&(r.error.message||JSON.stringify(r.error))||r&&r.message||'empty').slice(0,160)+')';__s2ErrAt[ci]=w;__es2.errors.push(w);return;}if(!t.trim()){const w='s2 call '+(ci+1)+': empty content'+(r.choices[0].finish_reason?' (finish_reason '+r.choices[0].finish_reason+')':'');__s2ErrAt[ci]=w;__es2.errors.push(w);return;}const __sk=[];for(const l of t.split('\\n')){let __t=l.replace(/[*_\`]+/g,'').trim();{const __sf=__t.match(/^ENFORCER\\s*:\\s*(?:(?:JUDGE|SEAT)\\s+)?([A-Za-z][\\w.-]*)\\s*\\(\\s*(?:(?:ITEM|ANSWER|ID)\\s+)?([BVKYHZPRS]\\d+(?:\\.\\d+)?)\\s*\\)\\s*((?:--|—|–|-)[\\s\\S]*)$/i);if(__sf&&!/^[BVKYHZPRS]\\d/i.test(__sf[1]))__t='ENFORCER: '+__sf[2]+' ('+__sf[1]+') '+__sf[3];}const m=__t.match(__RX2);if(m&&!/\\./.test(m[1])){const __c=((__s2B[ci]||{}).ids||[]).filter(x=>String(x.id).toUpperCase().startsWith(m[1].toUpperCase()+'.'));if(__c.length>1&&__eplOK(__c)){for(const x of __c){const id=String(x.id).toUpperCase();if(!__V2[id])__V2[id]={v:m[2].toUpperCase(),right:(m[3]||'').toUpperCase(),why:m[4].trim()};}continue;}if(__c.length!==1)continue;m[1]=__c[0].id;}if(m){__V2[m[1].toUpperCase()]={v:m[2].toUpperCase(),right:(m[3]||'').toUpperCase(),why:m[4].trim()};continue;}const s=__t.match(/^ENFORCER\\s*:\\s*(?:(?:JUDGE|SEAT)\\s+)?([A-Za-z][\\w.-]*)\\s*(?:--|—|–|-)\\s*(AGREE|DISAGREE|NO ANSWER)\\s*(?:--|—|–|-)?\\s*(?:RIGHT\\s*:\\s*(MEETS|MISSES|NOT VOID|VOID|BROKEN|STANDS|UNDERDETERMINED|COUNTED|SPARED|DOES NOT FOLLOW|FOLLOWS|TRUE|OVERSTATED|SAME GROUND|DIFFERENT GROUND)\\s*(?:--|—|–|-)?)?\\s*(.*)$/i);if(s&&!/^[BVKYHZPRS]\\d/i.test(s[1]))__sk.push(s);}if(__sk.length){const ids=((__s2B[ci]||{}).ids||[]);if(ids.length===__sk.length&&__sk.map(s=>s[1].toLowerCase()).join('|')===ids.map(x=>String(x.seat||'').toLowerCase()).join('|'))ids.forEach((x,k)=>{const id=String(x.id).toUpperCase();if(!__V2[id]){const s=__sk[k];__V2[id]={v:s[2].toUpperCase(),right:(s[3]||'').toUpperCase(),why:s[4].trim()};}});}});const __s2Ask=new Map();__s2B.forEach((s,ci)=>(s.ids||[]).forEach(x=>{const key=String(x.seat)+'|'+String(x.item)+'|'+String(x.flagged_line);if(!__s2Ask.has(key))__s2Ask.set(key,{id:String(x.id).toUpperCase(),ci});}));__es2.asked=__s2Ask.size;for(const r of rows){if(r.rule!=='E-ANS')continue;const ask=__s2Ask.get(String(r.seat)+'|'+String(r.item)+'|'+String(r.flagged_line));if(!ask)continue;const rm=String(r.cure_reason||'').match(/^ENFORCER DISAGREE \\(right: (MEETS|MISSES)\\): ([\\s\\S]*?) \\(judge wrote /);if(!rm)continue;const r1Right=rm[1],v2=__V2[ask.id];if(!v2){__es2.fallback++;const ew=(__s2ErrAt[ask.ci]||'no ENFORCER line for '+ask.id).replace(/[()]/g,' ').slice(0,200);r.cure_reason=r.cure_reason.replace(/ \\(judge wrote /,' [pkgES2 second sample unavailable: '+ew+'; sample 1 stands] (judge wrote ');continue;}if(v2.v==='DISAGREE'&&v2.right===r1Right){__es2.confirmed++;const n2=String(v2.why||'').replace(/[()]/g,' ').slice(0,300);r.cure_reason=r.cure_reason.replace(/ \\(judge wrote /,' [pkgES2 second sample confirmed DISAGREE (right: '+r1Right+'): '+n2+'] (judge wrote ');continue;}__es2.held++;const n2=(v2.v+(v2.right?' right: '+v2.right:'')+(v2.why?': '+String(v2.why).slice(0,300):'')).replace(/[()]/g,' ');r.cure_reason=r.cure_reason.replace(/^ENFORCER DISAGREE/,'ENFORCER HELD (pkgES2, RECORD-ONLY, not sent: second sample read '+n2+')');}}";
once(lib.lines[3456], F_1C_LIB3456, 'LIB[3456]');
ops.push({ id: 'P3B-1C-record-pkgES2', target: 'lib', lib_index: 3456, find: F_1C_LIB3456, replace: F_1C_LIB3456 + R_1C_PKG_ES2, count: 1 });

const F_1C_LIB3458 = 'eid:__eid,esr:__esr,ecw:__ecw}';
const R_1C_LIB3458 = 'eid:__eid,esr:__esr,ecw:__ecw,es2:__es2}';
once(lib.lines[3458], F_1C_LIB3458, 'LIB[3458]');
ops.push({ id: 'P3B-1C-enf428-es2', target: 'lib', lib_index: 3458, find: F_1C_LIB3458, replace: R_1C_LIB3458, count: 1 });

const patch = {
  package: 'PHASE3B-PROMPTS',
  description: 'Package B (1A + 1B + bidirectional 1C) stacked on Package A (PHASE4-EFFICIENCY). Model-facing prompt/call edits: REQUIRES section 27 dry regrade before live deployment.',
  expect_base_versionId: baseWf.versionId,
  expect_lib_sha16: C.libSha16(lib.lines),
  ops,
};

const outFile = path.join(ROOT, 'candidate', 'patch_phase3b_prompts.json');
fs.writeFileSync(outFile, JSON.stringify(patch, null, 1));
console.log(JSON.stringify({ ok: true, outFile, ops: ops.length, ids: ops.map(o => o.id) }, null, 1));
