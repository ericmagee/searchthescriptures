#!/usr/bin/env node
'use strict';
// build_patch3.js â€” writes candidate/patch_phase3.json: the Phase 3A deterministic-code package, stacked on
// PHASE2-CANDIDATE rev 2 (candidate/wf_main_candidate.json + candidate/wf_child_candidate.json; Shared Library sha
// 05af59128eb40a64). Prompt text sent to any model is NOT changed by any op here (checked by tools/replay_phase3.js).
// Library targets use the 0-based /*LIB*/ array index (LIB[i]).
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const C = require(path.join(ROOT, 'tools', 'libcore'));
const base = C.loadWorkflow(fs.readFileSync(path.join(ROOT, 'candidate', 'wf_main_candidate.json'), 'utf8')).wf;
const child = C.loadWorkflow(fs.readFileSync(path.join(ROOT, 'candidate', 'wf_child_candidate.json'), 'utf8')).wf;
const lib = C.splitLib(base.nodes.find(n => n.name === 'Shared Library').parameters.jsCode);
const node = (w, n) => w.nodes.find(x => x.name === n).parameters.jsCode;
const ops = [];
const countOcc = (h, s) => { let c = 0, i = -1; while ((i = h.indexOf(s, i + 1)) >= 0) c++; return c; };
const once = (hay, find, label) => { const c = countOcc(hay, find); if (c !== 1) throw new Error(label + ': find text occurs ' + c + ' times'); };

// =============================================================================================
// A1. Reread Build (main), Alt Reread Build (main), R2 Alt Reread Build (child): carry the first reading's
//     flagged line as `from` in the item metadata (ids). body.messages (the prompt) is not touched.
// =============================================================================================
const A1_FIND_IT = "const it={id:y.id,seat:x.seat,sid:x.sid,rule:x.rule,item:x.item||null,to:String(x.to),reason:String(x.reason||''),text};";
const A1_REPL_IT = "const it={id:y.id,seat:x.seat,sid:x.sid,rule:x.rule,item:x.item||null,to:String(x.to),from:String(y.flagged_line==null?'':y.flagged_line),reason:String(x.reason||''),text};";
const A1_FIND_IDS = "ids:c.map(x=>({id:x.id,seat:x.seat,sid:x.sid,rule:x.rule,item:x.item,to:x.to,reason:x.reason}))";
const A1_REPL_IDS = "ids:c.map(x=>({id:x.id,seat:x.seat,sid:x.sid,rule:x.rule,item:x.item,to:x.to,from:x.from,reason:x.reason}))";
for (const [w, wn, n] of [[base, 'main', 'Reread Build'], [base, 'main', 'Alt Reread Build'], [child, 'child', 'R2 Alt Reread Build']]) {
  const t = node(w, n); once(t, A1_FIND_IT, n); once(t, A1_FIND_IDS, n);
  ops.push({ id: 'P3-A1-from-' + n.replace(/ /g, ''), target: 'node', workflow: wn, node: n, find: A1_FIND_IT, replace: A1_REPL_IT, count: 1 });
  ops.push({ id: 'P3-A1-ids-' + n.replace(/ /g, ''), target: 'node', workflow: wn, node: n, find: A1_FIND_IDS, replace: A1_REPL_IDS, count: 1 });
}

// =============================================================================================
// A2. Reread Record (main), Alt Reread Record (main), R2 Alt Reread Record (child): three deterministic checks on a
//     second-reading DISAGREE, and pkgDLU counts only when none fires (and C2 __fr does not):
//     T1 FIRST READING NOT CONFIRMED  â€” the second reading's right grade differs from the first reading's right grade.
//     T2 GROUND CHANGED BY THE REPLACEMENT â€” same right grade, and the replaced line already carries that grade
//        (not E-RES: its RESULT words and FOLLOWS/DOES NOT FOLLOW are different vocabularies).
//     T3 NEW DEFECT IN REPLACED TEXT (E-RES, E-KEY) â€” a quotation the second reading objects to stands in the replaced
//        line and not in the line first read (needs `from`, A1).
//     The row text says "counted in drv_uncured" exactly when the item is pushed to rr_dlu (log matches count);
//     a DISAGREE that is not counted says NOT COUNTED and why. dlu523RR (LIB[3562]) and rr_dlu_skipped are unchanged.
// =============================================================================================
const A2_FIND_HEAD = "const B=$('";
const A2_HELPERS = "const __wd=(rule,to,item)=>{const t=String(to==null?'':to).replace(/[*_`]+/g,'').replace(/^\\s*RESTATED\\s*:\\s*/i,'').trim();let m;"
  + "if(rule==='E-ANS'){m=t.match(/--\\s*(MEETS|MISSES|FAILS)\\b/);return m?(m[1]==='FAILS'?'MISSES':m[1]):'';}"
  + "if(rule==='E-COL'||rule==='E-HOLD'){if(/^FORCED\\b/.test(t))return 'BROKEN';m=t.match(/^D\\d+\\s+vs\\.?\\s+C\\d+\\b(?:\\s*\\([^)\\n]*\\))?[^:\\n(]*:\\s*(DEFENDER LINK BROKEN|CHALLENGER LINK BROKEN|UNDERDETERMINED|STANDS|WITHDRAWN)\\b/);return m?(/BROKEN$/.test(m[1])?'BROKEN':m[1]):'';}"
  + "if(rule==='E-PREM'){const n=(String(item==null?'':item).match(/(\\d+)\\s*$/)||[])[1];if(!n)return '';const sg=t.split(/(?=\\bPremises?\\s+\\d)/i).find(s=>new RegExp('^Premises?\\\\s+(?:\\\\d+\\\\s*(?:,|and|&)\\\\s*)*'+n+'\\\\b','i').test(s));m=sg&&sg.match(/\\b(UNEXHIBITED|CONCEDED|COUNTED|SPARED|NOT VOID|VOID)\\b/);return m?(/^(?:UNEXHIBITED|CONCEDED)$/.test(m[1])?'COUNTED':m[1]):'';}"
  + "if(rule==='E-KEY'){m=t.match(/^KEYSTONE\\s*:\\s*D\\d+\\s*(?:--|\\u2014|\\u2013|-|:)\\s*(STANDS|BROKEN|WITHDRAWN)\\b/);return m?m[1]:'';}return '';};\n"
  + "const __rv=(x,v,st)=>{try{if(st!=='DISAGREE')return null;const U=s=>String(s==null?'':s).replace(/[*_`]+/g,'').trim().toUpperCase();const r1=U((String((x&&x.reason)||'').match(/\\(right:\\s*([A-Za-z ]+?)\\)/i)||[])[1]);const r2=U(v&&v.right);"
  + "if(r1&&r2&&r1!==r2)return 'T1: FIRST READING NOT CONFIRMED';const g=__wd(x.rule,x.to,x.item);if(r1&&r2===r1&&g&&g===r1&&x.rule!=='E-RES')return 'T2: GROUND CHANGED BY THE REPLACEMENT';"
  + "if((x.rule==='E-RES'||x.rule==='E-KEY')&&String(x.from==null?'':x.from).trim()){const N=s=>String(s==null?'':s).replace(/\\\\+\"/g,'\"').replace(/[\\u201c\\u201d]/g,'\"').replace(/[,.;:]+/g,' ').replace(/\\s+/g,' ').trim().toLowerCase();const T=N(x.to),F=N(x.from);"
  + "for(const q0 of String((v&&v.why)||'').matchAll(/[\"\\u201c]([^\"\\u201d\\n]{3,})[\"\\u201d]/g)){const q=N(q0[1]);if(q&&T.includes(q)&&!F.includes(q))return 'T3: NEW DEFECT IN REPLACED TEXT';}}return null;}catch(e){return null;}}; /* Phase 3A (pkgRRV): second-reading checks T1, T2, T3 */\n";
const A2_FIND_ST = "const v=V[String(x.id).toUpperCase()]||null;const st=v?v.v:'NO VERDICT';tally[st]=(tally[st]||0)+1;";
const A2_REPL_ST = "const v=V[String(x.id).toUpperCase()]||null;const st=v?v.v:'NO VERDICT';tally[st]=(tally[st]||0)+1;const __vd=__rv(x,v,st);const __dr=st==='DISAGREE'&&(x.rule==='E-RES'||x.rule==='E-KEY');const __dl=__dr&&!__fr(x)&&!__vd;";
const A2_FIND_CR = "(st==='DISAGREE'&&(x.rule==='E-RES'||x.rule==='E-KEY')&&!__fr(x)?'DECIDING LINE, pkgDLU, ASK 523: counted in drv_uncured unless the same item is already counted at the send-back or asked at the gate (rr_dlu_skipped)':'RECORD-ONLY: nothing is sent back, nothing is counted, no seat is removed')";
const A2_REPL_CR = "(__dl?'DECIDING LINE, pkgDLU, ASK 523: counted in drv_uncured unless the same item is already counted at the send-back or asked at the gate (rr_dlu_skipped)':'RECORD-ONLY: nothing is sent back, nothing is counted, no seat is removed'+(__vd?'; NOT COUNTED ('+__vd+')':__dr?'; NOT COUNTED (C2: the changed line carries the first reading\\'s own grade)':''))";
const A2_FIND_PUSH = "if(st==='DISAGREE'&&(x.rule==='E-RES'||x.rule==='E-KEY')&&!__fr(x))DLU.push(";
const A2_REPL_PUSH = "if(__dl)DLU.push(";
for (const [w, wn, n, bn] of [[base, 'main', 'Reread Record', 'Reread Build'], [base, 'main', 'Alt Reread Record', 'Alt Reread Build'], [child, 'child', 'R2 Alt Reread Record', 'R2 Alt Reread Build']]) {
  const t = node(w, n); const head = A2_FIND_HEAD + bn + "').all()"; once(t, head, n); once(t, A2_FIND_ST, n); once(t, A2_FIND_CR, n); once(t, A2_FIND_PUSH, n);
  ops.push({ id: 'P3-A2-helpers-' + n.replace(/ /g, ''), target: 'node', workflow: wn, node: n, find: head, replace: A2_HELPERS + head, count: 1 });
  ops.push({ id: 'P3-A2-checks-' + n.replace(/ /g, ''), target: 'node', workflow: wn, node: n, find: A2_FIND_ST, replace: A2_REPL_ST, count: 1 });
  ops.push({ id: 'P3-A2-label-' + n.replace(/ /g, ''), target: 'node', workflow: wn, node: n, find: A2_FIND_CR, replace: A2_REPL_CR, count: 1 });
  ops.push({ id: 'P3-A2-count-' + n.replace(/ /g, ''), target: 'node', workflow: wn, node: n, find: A2_FIND_PUSH, replace: A2_REPL_PUSH, count: 1 });
}

// =============================================================================================
// A3. Shared Library LIB[2775] + LIB[2788] (users: Send Back Record, Alt Send Back Record, R2 Alt Send Back Record):
//     pkgPTR â€” an E-COL or E-HOLD CHANGE TO that is not a line of the rule's form (a collision line with its grade and
//     GROUND, a FORCED line with MEANS, ANSWER and FAILS, or RETRACTED/WITHDRAWN) is read as KEEP, and the row says
//     "NO REPLACEMENT LINE" with the text given. Such a pointer ("remains as corrected above") is never sent to the
//     second reading as if it were a line.
// =============================================================================================
const A3_FIND = " (b.items||[]).forEach((it,k)=>{const a=A[it.sid];const ans=a?a.ans:'NO ANSWER';tally[ans]++;";
if (lib.lines[2775].indexOf(A3_FIND) !== 0) throw new Error('LIB[2775] shape');
const A3_REPL = " const __ptrOK=to=>{const t=String(to==null?'':to).replace(/\\\\+/g,'').replace(/[*_`]+/g,'').trim();return /^(?:RETRACTED|WITHDRAWN)\\b/i.test(t)||/^(?:RESTATED\\s*:\\s*)?D\\d+\\s+vs\\.?\\s+C\\d+\\b(?:\\s*\\([^)\\n]*\\))?[^:\\n(]*:\\s*(?:DEFENDER LINK BROKEN|CHALLENGER LINK BROKEN|UNDERDETERMINED|STANDS|WITHDRAWN)\\b[\\s\\S]*\\bGROUND\\s*:/i.test(t)||/^FORCED\\s*(?:\\(\\s*[^)]*\\))?\\s*:\\s*D\\d+\\s+vs\\.?\\s+C\\d+\\b[\\s\\S]*\\bMEANS\\b[\\s\\S]*\\bANSWER\\b[\\s\\S]*\\bFAILS\\b/i.test(t);}; /* Phase 3A (pkgPTR) */\n"
  + " (b.items||[]).forEach((it,k)=>{let a=A[it.sid];if(a&&a.ans==='CHANGE'&&(it.rule==='E-COL'||it.rule==='E-HOLD')&&!__ptrOK(a.to))a={...a,ans:'KEEP',to:'',ptr_rejected:String(a.to==null?'':a.to).slice(0,300)};const ans=a?a.ans:'NO ANSWER';tally[ans]++;";
ops.push({ id: 'P3-A3-pkgPTR-read', target: 'lib', lib_index: 2775, find: A3_FIND, replace: A3_REPL, count: 1 });
const A3B_FIND = "' (ruling 428; the judge keeps the decision)'+(silent?";
once(lib.lines[2788], A3B_FIND, 'LIB[2788]');
ops.push({ id: 'P3-A3-pkgPTR-row', target: 'lib', lib_index: 2788, find: A3B_FIND, replace: "' (ruling 428; the judge keeps the decision)'+(a&&a.ptr_rejected?' | NO REPLACEMENT LINE (pkgPTR): the CHANGE TO \"'+a.ptr_rejected+'\" is not a line of the rule\\'s form; read as KEEP':'')+(silent?", count: 1 });
// DECLINED after replay (see candidate/README_phase3.md): on the stored passes pkgPTR as specified also fires on
// row 52557 (41822 sol S9, a pointer the live cure reading CURED; KEEP would lose that cure) and on row 54047
// (42373 chatgpt alternate S9, "D6: STANDS -- GROUND: ...", a LINK STATE line the engine's reader accepts), so it
// would regress the clean run. The two A3 ops are therefore removed from the package; the harness keeps the evidence.
ops.splice(ops.findIndex(o => o.id === 'P3-A3-pkgPTR-read'), 2);

// =============================================================================================
// B1. Panel Check L23, L24, L40: read OpenRouter's error.code. An HTTP status is a whole number 100..599, else null;
//     a string code such as ETIMEDOUT classifies as timeout. (The child's Panel Check is a pass-through, unchanged.)
// =============================================================================================
const pc = node(base, 'Panel Check');
const B1a_FIND = "const code=(e&&typeof e==='object'&&(e.httpCode||e.status||e.statusCode))||null;";
const B1a_REPL = "const code=(e&&typeof e==='object'&&(e.httpCode||e.status||e.statusCode||e.code))||null;";
const B1b_FIND = "const kind=/timeout|timed out|ETIMEDOUT|ECONNABORTED/i.test(m)?'timeout':";
const B1b_REPL = "const kind=/timeout|timed out|ETIMEDOUT|ECONNABORTED/i.test(m+' '+(code||''))?'timeout':";
const B1c_FIND = "const st=(j.error&&typeof j.error==='object'&&(j.error.httpCode||j.error.status||j.error.statusCode))||null;";
const B1c_REPL = "const st=(()=>{const e=j.error;const rc=(e&&typeof e==='object')?[e.httpCode,e.status,e.statusCode,e.code].find(x=>x!=null&&x!==''):null;const rn=Number(rc);return rc!=null&&Number.isInteger(rn)&&rn>=100&&rn<600?rn:null;})();";
for (const [f, r, id] of [[B1a_FIND, B1a_REPL, 'P3-B1a-PanelCheck-code'], [B1b_FIND, B1b_REPL, 'P3-B1b-PanelCheck-timeout'], [B1c_FIND, B1c_REPL, 'P3-B1c-PanelCheck-http_status']]) { once(pc, f, 'Panel Check'); ops.push({ id, target: 'node', workflow: 'main', node: 'Panel Check', find: f, replace: r, count: 1 }); }

const patch = { id: 'PHASE3-CANDIDATE (3A, deterministic code only)', stacked_on: 'PHASE2-CANDIDATE rev 2', note: 'Generated by candidate/build_patch3.js from candidate/wf_main_candidate.json and candidate/wf_child_candidate.json. Library index = 0-based /*LIB*/ array index. No op changes text sent to a model.', expect_base_versionId: base.versionId, expect_lib_sha16: C.libSha16(lib.lines), ops };
fs.writeFileSync(path.join(ROOT, 'candidate', 'patch_phase3.json'), JSON.stringify(patch, null, 1));
console.log('wrote candidate/patch_phase3.json with ' + ops.length + ' ops (base lib sha ' + patch.expect_lib_sha16 + ')');
