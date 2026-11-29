#!/usr/bin/env node
'use strict';
/**
 * candidate/build_phase3_4layer.js (Rev 6)
 *
 * Builds the combined PHASE3-4LAYER-WS4-WS5 rev 6 candidate on live Package B:
 *   A1. candidate/audit_43236_phase3_enforcer.md   (Fixes 4A, 4B, 4C, 4D)
 *   A2. candidate/phase3_judge_4layer_spec.md      (Items 1, 2, 3 -- E-LAY ENFORCED + CW IMP + Symmetric Non-Exclusion)
 *   B.  candidate/workstream4_diagnostics_spec.md  (Items 1 & 2)
 *   C.  engine_service/PHASE1_SHADOW_PLAN.md       (Fail-open terminal shadow branch)
 *   E.  Rev 4/5 Fixes 4.1-4.5 (from 43262 dry-regrade & 43236; unused DeepSeek routing stripped)
 *   F.  Rev 6 Fixes 6.1-6.6 (from Run 43279 + Child 43289 audit)
 *
 * Strictly local staging only: writes ONLY to candidate/ and scratch_tmp/.
 * Zero live DB/n8n writes; zero edits to inputs/, live_snapshots/, engine_service/, or tools/.
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execFileSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
const C = require(path.join(ROOT, 'tools', 'libcore'));
const { unpack } = require(path.join(ROOT, 'tools', 'unpack_lib'));

const BASE_MAIN = path.join(ROOT, 'live_snapshots', 'wf_main_pkgB_readback.json');
const BASE_CHILD = path.join(ROOT, 'live_snapshots', 'wf_child_pkgB_readback.json');
const PATCH_OUT = path.join(ROOT, 'candidate', 'patch_phase3_4layer.json');
const TMP_MAIN_REPACKED = path.join(ROOT, 'scratch_tmp', 'wf_main_phase3_4layer_repacked.json');
const CAND_MAIN = path.join(ROOT, 'candidate', 'wf_main_phase3_4layer_candidate.json');
const CAND_CHILD = path.join(ROOT, 'candidate', 'wf_child_phase3_4layer_candidate.json');
const REVERT_OUT = path.join(ROOT, 'candidate', 'revert_phase3_4layer.json');

const baseMainRaw = fs.readFileSync(BASE_MAIN, 'utf8');
const baseChildRaw = fs.readFileSync(BASE_CHILD, 'utf8');
const baseWf = C.loadWorkflow(baseMainRaw).wf;
const childWf = C.loadWorkflow(baseChildRaw).wf;
const lib = C.splitLib(baseWf.nodes.find(n => n.name === 'Shared Library').parameters.jsCode);

const getNode = (wf, name) => {
  const n = wf.nodes.find(x => x.name === name);
  if (!n) throw new Error('missing node ' + name);
  return n;
};
const countOcc = (h, s) => {
  let c = 0, i = -1;
  while ((i = h.indexOf(s, i + 1)) >= 0) c++;
  return c;
};
const assertOnce = (h, f, label) => {
  const c = countOcc(h, f);
  if (c !== 1) throw new Error(label + ': expected 1 occurrence, got ' + c + ' for: ' + f.slice(0, 120));
};

const ops = [];

// =================================================================================================
// PART A1: Workstream 2 Fixes 4A, 4B, 4C, 4D (excluding ESR_BASE & 3201 combined below)
// =================================================================================================

// Fix 4A (part 1): LIB[3192] remove ", a RESULT reason" (-17 runtime chars)
const F_4A_3192 = 'a keystone, a premise ruling, a RESULT reason) is not right';
const R_4A_3192 = 'a keystone, a premise ruling) is not right';
assertOnce(lib.lines[3192], F_4A_3192, 'LIB[3192] 4A');
ops.push({ id: 'A1-4A-RULE-ONE-VERSE', target: 'lib', lib_index: 3192, find: F_4A_3192, replace: R_4A_3192, count: 1 });

// Fix 4B: LIB[1902] UND.cure FIT distance cap {0,60}->{0,240} & post-quote tag
const F_4B_1902 = 'const FIT=/\\[(?:CR|DR)[1-4]\\][^"“\\n]{0,60}["“][^"”]{6,}["”]|\\bANSWER\\b[^"“\\n]{0,40}["“][^"”]{6,}["”]/;';
const R_4B_1902 = 'const FIT=/\\[(?:CR|DR)[1-4]\\][^"“\\n]{0,240}["“][^"”]{6,}["”]|["“][^"”]{6,}["”][^"“\\n]{0,60}\\[(?:CR|DR)[1-4]\\]|\\bANSWER\\b[^"“\\n]{0,160}["“][^"”]{6,}["”]/;';
assertOnce(lib.lines[1902], F_4B_1902, 'LIB[1902] 4B');
ops.push({ id: 'A1-4B-UND-FIT', target: 'lib', lib_index: 1902, find: F_4B_1902, replace: R_4B_1902, count: 1 });

// Fix 4C (part 1) + Rev 4 Fix 4.3b: LIB[1426] idempotent duplicate RETRACTED where last change x.sid wins (p.sid pushed to over)
const F_4C_1426 = '{const __rt=ri5Rt2024(nrm(to),/^RETRACTED\\s*:\\s*(D\\d+)\\s+VS\\.?\\s+(C\\d+)\\s*\\.?$/i); /* pkgRI5B */const __fo=ri5Pair2024(nrm(map.has(o)?map.get(o).to:o),/^\\s*(?:[-\\u2022]|\\d+[.)])?\\s*FORCED(?:\\s*\\(\\s*Commitment\\s+\\d+\\s*\\))?\\s*:\\s*(D\\d+)\\s+VS\\.?\\s+(C\\d+)\\b/i,[\'FORCED\']); /* pkgRI5B */  if(__rt&&__fo&&(__rt[1]+\' VS \'+__rt[2]).toUpperCase()===(__fo[1]+\' VS \'+__fo[2]).toUpperCase()){const p=map.get(o);map.set(o,{sid:x.sid,to:\'\',over:p&&p.sid!==x.sid?(p.over||[]).concat(p.sid):(p?p.over:[]),rfl:(__fo[1]+\' VS \'+__fo[2]).toUpperCase()});continue;}}';
const R_4C_1426 = '{const __rt=ri5Rt2024(nrm(to),/^RETRACTED\\s*:\\s*(D\\d+)\\s+VS\\.?\\s+(C\\d+)\\s*\\.?$/i); /* pkgRI5B */if(__rt&&map.has(o)&&map.get(o).rfl===(__rt[1]+\' VS \'+__rt[2]).toUpperCase()){const p=map.get(o);map.set(o,{sid:x.sid,to:\'\',over:p.sid!==x.sid?(p.over||[]).concat(p.sid):(p.over||[]),rfl:p.rfl});continue;}const __fo=ri5Pair2024(nrm(map.has(o)?map.get(o).to:o),/^\\s*(?:[-\\u2022]|\\d+[.)])?\\s*FORCED(?:\\s*\\(\\s*Commitment\\s+\\d+\\s*\\))?\\s*:\\s*(D\\d+)\\s+VS\\.?\\s+(C\\d+)\\b/i,[\'FORCED\']); /* pkgRI5B */  if(__rt&&__fo&&(__rt[1]+\' VS \'+__rt[2]).toUpperCase()===(__fo[1]+\' VS \'+__fo[2]).toUpperCase()){const p=map.get(o);map.set(o,{sid:x.sid,to:\'\',over:p&&p.sid!==x.sid?(p.over||[]).concat(p.sid):(p?p.over:[]),rfl:(__fo[1]+\' VS \'+__fo[2]).toUpperCase()});continue;}}';
assertOnce(lib.lines[1426], F_4C_1426, 'LIB[1426] 4C');
ops.push({ id: 'A1-4C-RETRACTED-IDEMP', target: 'lib', lib_index: 1426, find: F_4C_1426, replace: R_4C_1426, count: 1 });

// Fix 4C (part 2): LIB[1584] exclude "not counted on this row" from UNREAD COUNTED LINE
const F_4C_1584 = 'if(!/counted in drv_uncured/.test(l)||/not counted in drv_uncured/.test(l))continue;';
const R_4C_1584 = 'if(!/counted in drv_uncured/.test(l)||/not counted (?:in drv_uncured|on this row)/.test(l))continue;';
assertOnce(lib.lines[1584], F_4C_1584, 'LIB[1584] 4C');
ops.push({ id: 'A1-4C-RMR-FILTER', target: 'lib', lib_index: 1584, find: F_4C_1584, replace: R_4C_1584, count: 1 });

// Fix 4D merged cleanly with WS4 Item 2: LIB[3933] smart single-quotes, escaped newlines, markdown, dashes
const F_4D_3933 = 'const N=s=>String(s==null?\'\':s).replace(/\\\\+"/g,\'"\').replace(/[\\u201c\\u201d]/g,\'"\').replace(/[,.;:]+/g,\' \').replace(/\\s+/g,\' \').trim().toLowerCase();';
const R_4D_3933 = 'const N=s=>String(s==null?\'\':s).replace(/\\\\+"/g,\'"\').replace(/\\\\n/g,\' \').replace(/[*_`]+/g,\'\').replace(/[\\u201c\\u201d]/g,\'"\').replace(/[\\u2018\\u2019\\u02bc]/g,"\'").replace(/[\\u2013\\u2014]/g,\'-\').replace(/[,.;:]+/g,\' \').replace(/\\s+/g,\' \').trim().toLowerCase();';
assertOnce(lib.lines[3933], F_4D_3933, 'LIB[3933] 4D+WS4');
ops.push({ id: 'A1-4D-WS4-RRV-NORM', target: 'lib', lib_index: 3933, find: F_4D_3933, replace: R_4D_3933, count: 1 });

// =================================================================================================
// PART A2: Phase 3 Judge 4-Layer Enforcement (Item 1), Symmetric Non-Exclusion (Item 2), IMPOSED CW (Item 3)
// =================================================================================================

// --- Item 2: RULE E-COL (LIB[3194]), RULE E-HOLD (LIB[3196]), RULE E-RES (LIB[3201] stacked on 4A), ESR_BASE (LIB[3206]) ---
const F_2A_3194 = "or on a demand for a stating verse. A line\\'s layers after GROUND ([L1], [L2], [L3]; Commitment 13) are counted in code, not by you: read";
const A_2A_INSERT = 'Textual exclusion rule (either side alike): an adverse grade (LINK BROKEN or FORCED) must prove textual exclusion across [L1], [L2], [L3] and [L4] from the debate\\\'s quoted words; bare assertions from convention ("cannot be reassigned", "cannot mean", or bare silence claims) without quoted textual exclusion across those four layers are not a break: DISAGREE (with RIGHT: UNDERDETERMINED, or RIGHT: STANDS with a CARRIED BY row) and name the missing layer or unproved exclusion.';
const R_2A_3194 = "or on a demand for a stating verse. " + A_2A_INSERT + " A line\\'s layers after GROUND ([L1], [L2], [L3]; Commitment 13) are counted in code, not by you: read";
assertOnce(lib.lines[3194], F_2A_3194, 'LIB[3194] 2A');
ops.push({ id: 'A2-2A-RULE-ECOL', target: 'lib', lib_index: 3194, find: F_2A_3194, replace: R_2A_3194, count: 1 });

const F_2B_3196 = "ext does not narrate it), or on the judge\\'s own reading rather than the debate\\'s words, is not a ground. Each ANSWER CHECK line given you is labelled with whose answer it gr";
const A_2B_INSERT = 'Either side alike, an adverse RIGHT: BROKEN or push against STANDS or UNDERDETERMINED requires proved textual exclusion across [L1], [L2], [L3] and [L4] from the quoted rows, never a bare assertion from convention ("cannot be reassigned", "cannot mean", or bare silence); where textual exclusion across all four layers is not proved from the record\\\'s rows, the link is not BROKEN (AGREE with STANDS or UNDERDETERMINED).';
const R_2B_3196 = "ext does not narrate it), or on the judge\\'s own reading rather than the debate\\'s words, is not a ground. " + A_2B_INSERT + " Each ANSWER CHECK line given you is labelled with whose answer it gr";
assertOnce(lib.lines[3196], F_2B_3196, 'LIB[3196] 2B');
ops.push({ id: 'A2-2B-RULE-EHOLD', target: 'lib', lib_index: 3196, find: F_2B_3196, replace: R_2B_3196, count: 1 });

const F_2C_3201 = " +'RULE E-RES (a judge\\'s RESULT line). Its arithmetic is checked in code. Read only its reason sentence: by the judges\\' Commitment 1 (the record is the only evidence) and Commitment 3 (ruling 405), a reason that rests on an absence (no verse states it, the text does not narrate it) or on the judge\\'s own doctrine rather than the debate\\'s words is not a reason. FOLLOWS when the reason rests on the debate\\'s words; DOES NOT FOLLOW when it does not, quoting the words that show it. AGREE when FOLLOWS; DISAGREE when DOES NOT FOLLOW.\\n'";
const R_2C_3201 = " +'RULE E-RES (a judge\\'s RESULT line). Its arithmetic is checked in code. Read only its reason sentence: by the judges\\' Commitment 1 (the record is the only evidence) and Commitment 3 (ruling 405), a reason that rests on an absence (no verse states it, the text does not narrate it) or on the judge\\'s own doctrine rather than the debate\\'s words is not a reason. A RESULT reason that summarizes a collision break or an UNEXHIBITED premise (including saying that no quoted row in a side\\'s block gives the fact its step assumes, or citing only the deciding verses of its named collisions) rests on the debate\\'s words and is not an absence claim or an unweighed-row fault: rule it FOLLOWS. An adverse RESULT (DEFENDER WINS or CHALLENGER WINS) must rest on collision breaks or counts supported by quoted textual exclusion across [L1], [L2], [L3] and [L4], never on bare assertions (\"cannot be reassigned\", \"cannot mean\") or bare silence claims without proved textual exclusion; if it rests on an unproved assertion, rule DOES NOT FOLLOW and DISAGREE. FOLLOWS when the reason rests on the debate\\'s words; DOES NOT FOLLOW when it does not, quoting the words that show it. AGREE when FOLLOWS; DISAGREE when DOES NOT FOLLOW.\\n'";
assertOnce(lib.lines[3201], F_2C_3201, 'LIB[3201] 4A+2C');
ops.push({ id: 'A2-2C-4A-RULE-ERES', target: 'lib', lib_index: 3201, find: F_2C_3201, replace: R_2C_3201, count: 1 });

// Verify exact runtime character delta before setting ESR_BASE=10858!
const evalStr = s => new Function('return ' + String(s).replace(/^\s*\+/, '').replace(/;\s*$/, ''))();
const base3192 = evalStr(lib.lines[3192].replace(/^const RULES=/, ''));
const cand3192 = evalStr(lib.lines[3192].replace(F_4A_3192, R_4A_3192).replace(/^const RULES=/, ''));
const base3194 = evalStr(lib.lines[3194]);
const cand3194 = evalStr(lib.lines[3194].replace(F_2A_3194, R_2A_3194));
const base3196 = evalStr(lib.lines[3196]);
const cand3196 = evalStr(lib.lines[3196].replace(F_2B_3196, R_2B_3196));
const base3201 = evalStr(lib.lines[3201]);
const cand3201 = evalStr(R_2C_3201);
const deltaRuntime = (cand3192.length - base3192.length) + (cand3194.length - base3194.length) + (cand3196.length - base3196.length) + (cand3201.length - base3201.length);
if (deltaRuntime !== 1566) throw new Error('Expected stacked runtime delta +1566 (-17+324+479+420+360), got ' + deltaRuntime);
const newEsrBase = 9292 + deltaRuntime; // 10858
if (newEsrBase !== 10858) throw new Error('Expected ESR_BASE 10858, got ' + newEsrBase);
assertOnce(lib.lines[3206], 'ESR_BASE=9292,', 'LIB[3206] ESR_BASE');
ops.push({ id: 'A2-2D-ESR-BASE', target: 'lib', lib_index: 3206, find: 'ESR_BASE=9292,', replace: 'ESR_BASE=10858,', count: 1 });

// --- Item 2E & Item 3A: POSTURE.PART2 Commitments 13 & 14 across all 5 targets ---
const C13_FIND = 'A bare reason, such as \\"cannot overcome\\" or \\"directly contradicts\\", is not a ground.';
const C13_APPEND = ' Every adverse grade (DEFENDER LINK BROKEN, CHALLENGER LINK BROKEN, FORCED, MISSES, FAILS, UNEXHIBITED, or an adverse RESULT or KEYSTONE) must prove textual exclusion across all four layers ([L1] + [L2] + [L3] + [L4]) from the debate\'s quoted rows; bare assertions from convention (\\"cannot be reassigned\\", \\"cannot mean\\", or bare silence) without proved textual exclusion across those four layers are not grounds, for either side alike.';

const C14_FIND_LINE = 'IMPOSED: [<round>] \\"<the sentence, quoted>\\" -- asks <verse> to <what it is asked to state> -- NO ROW SETS IT';
const C14_REPL_LINE = 'IMPOSED: [<round>] \\"<the sentence, quoted>\\" -- asks <verse> to <what it is asked to state> -- NO ROW SETS IT -- COUNTER-WITNESS: [L1] <reference> \\"<KJV words>\\" | [L2|L3|L4] <supporting layer> (or -- COUNTER-WITNESS: NONE PRODUCED)';
const C14_FIND_BODY = 'the KJV words of SET BY are counted;';
const C14_REPL_BODY = 'the KJV words of SET BY are counted; a judge dismissing a canonical or factual claim under IMPOSED (NO ROW SETS IT) must either quote a KJV counter-verse ([L1]) with supporting layer(s) under -- COUNTER-WITNESS: or explicitly write -- COUNTER-WITNESS: NONE PRODUCED rather than silently stripping weight;';

for (const idx of [2962, 3270]) {
  assertOnce(lib.lines[idx], C13_FIND, 'LIB[' + idx + '] C13');
  assertOnce(lib.lines[idx], C14_FIND_LINE, 'LIB[' + idx + '] C14L');
  assertOnce(lib.lines[idx], C14_FIND_BODY, 'LIB[' + idx + '] C14B');
  ops.push({ id: 'A2-2E-C13-LIB' + idx, target: 'lib', lib_index: idx, find: C13_FIND, replace: C13_FIND + C13_APPEND, count: 1 });
  ops.push({ id: 'A2-3A-C14L-LIB' + idx, target: 'lib', lib_index: idx, find: C14_FIND_LINE, replace: C14_REPL_LINE, count: 1 });
  ops.push({ id: 'A2-3A-C14B-LIB' + idx, target: 'lib', lib_index: idx, find: C14_FIND_BODY, replace: C14_REPL_BODY, count: 1 });
}
for (const nm of ['Panel Build', 'Reserve Build', 'Enforcer Build']) {
  const code = getNode(baseWf, nm).parameters.jsCode;
  assertOnce(code, C13_FIND, nm + ' C13');
  assertOnce(code, C14_FIND_LINE, nm + ' C14L');
  assertOnce(code, C14_FIND_BODY, nm + ' C14B');
  const tag = nm.replace(/\s+/g, '');
  const tgt = nm === 'Reserve Build' ? 'node' : 'stub_upgrade';
  ops.push({ id: 'A2-2E-C13-' + tag, target: tgt, workflow: 'main', node: nm, find: C13_FIND, replace: C13_FIND + C13_APPEND, count: 1 });
  ops.push({ id: 'A2-3A-C14L-' + tag, target: tgt, workflow: 'main', node: nm, find: C14_FIND_LINE, replace: C14_REPL_LINE, count: 1 });
  ops.push({ id: 'A2-3A-C14B-' + tag, target: tgt, workflow: 'main', node: nm, find: C14_FIND_BODY, replace: C14_REPL_BODY, count: 1 });
}

// --- Item 3B: Shared Library IMP (LIB[2578], LIB[2580], LIB[2591], LIB[2593..2601]) ---
const F_3B_2578 = 'const LINE=/^[\\s>*_\\-•]*IMPOSED\\s*:\\s*\\[\\s*((?:CR|DR)[1-4])\\s*\\]\\s*["“]([\\s\\S]+?)["”]\\s*--\\s*(?:asks\\s+([\\s\\S]+?)\\s+to\\s+([\\s\\S]+?)\\s*--\\s*(NO ROW SETS IT|SET BY\\b\\s*([\\s\\S]*))|(NOT A REQUIREMENT)\\s*--\\s*rebuts\\s*\\[\\s*((?:CR|DR)[1-4])\\s*\\]\\s*["“]([\\s\\S]+?)["”])\\s*$/i;';
const R_3B_2578 = 'const LINE=/^[\\s>*_\\-•]*IMPOSED\\s*:\\s*\\[\\s*((?:CR|DR)[1-4])\\s*\\]\\s*["“]([\\s\\S]+?)["”]\\s*--\\s*(?:asks\\s+([\\s\\S]+?)\\s+to\\s+([\\s\\S]+?)\\s*--\\s*(NO ROW SETS IT|SET BY\\b\\s*([\\s\\S]*?))|(NOT A REQUIREMENT)\\s*--\\s*rebuts\\s*\\[\\s*((?:CR|DR)[1-4])\\s*\\]\\s*["“]([\\s\\S]+?)["”])(?:\\s*--\\s*COUNTER-WITNESS\\s*:\\s*([\\s\\S]*))?\\s*$/i;';
assertOnce(lib.lines[2578], F_3B_2578, 'LIB[2578]');
ops.push({ id: 'A2-3B-IMP-LINE', target: 'lib', lib_index: 2578, find: F_3B_2578, replace: R_3B_2578, count: 1 });

const F_3B_2580 = "else o.push({raw:l.trim(),round:m[1].toUpperCase(),quote:m[2],verse:m[3],req:m[4],no:/^NO ROW/i.test(m[5]),set:m[6]||null});}return o;}";
const R_3B_2580 = "else o.push({raw:l.trim(),round:m[1].toUpperCase(),quote:m[2],verse:m[3],req:m[4],no:/^NO ROW/i.test(m[5]),set:m[6]||null,cw:m[10]?{none:/^\\s*NONE\\s+PRODUCED\\b/i.test(m[10]),text:m[10].trim()}:null});}return o;}";
assertOnce(lib.lines[2580], F_3B_2580, 'LIB[2580]');
ops.push({ id: 'A2-3B-IMP-LINES-CW', target: 'lib', lib_index: 2580, find: F_3B_2580, replace: R_3B_2580, count: 1 });

const F_3B_2591 = "if(f)out.push({kind:'CONTRADICTION',id:'AC '+m[1].trim()+' ['+m[2].toUpperCase()+']',round:m[2].toUpperCase(),line:l.trim(),imposed:f.raw,ref:m[1].trim()});}";
const R_3B_2591 = "if(f)out.push({kind:'CONTRADICTION',id:'AC '+m[1].trim()+' ['+m[2].toUpperCase()+']',round:m[2].toUpperCase(),line:l.trim(),imposed:f.raw,ref:m[1].trim()});}\n  for(const l of L)if(l.no&&!l.cw)out.push({kind:'COUNTER_WITNESS',id:'CW '+l.round+' '+(out.length+1),round:l.round,side:l.round[0]==='C'?'DEFENDER':'CHALLENGER',line:l.raw,quote:l.quote,verse:l.verse});";
assertOnce(lib.lines[2591], F_3B_2591, 'LIB[2591]');
ops.push({ id: 'A2-3B-IMP-ITEMS-CW', target: 'lib', lib_index: 2591, find: F_3B_2591, replace: R_3B_2591, count: 1 });

const F_3B_2593 = "function cure(it,a,ctx){const R=(c,w)=>({status:c?'CURED':'UNCURED',why:w+' (pkgIMP, Commitment 14)'});const p=it.imp||{};";
const R_3B_2593 = "function cwOk(cw,ctx){if(!cw)return {ok:false,why:'NO ROW SETS IT has no -- COUNTER-WITNESS: field; either quote a KJV counter-verse [L1] with supporting layer(s) [L2]/[L3]/[L4], or write -- COUNTER-WITNESS: NONE PRODUCED'};if(cw.none)return {ok:true,why:'flagged NO ROW SETS IT; explicitly notes -- COUNTER-WITNESS: NONE PRODUCED'};const s=setOk(cw.text,ctx);const sup=/\\[L[2-4]\\]\\s*[^\\n|\\[]+/i.test(cw.text);return s.ok&&sup?{ok:true,why:'counted [L1] counter-witness with supporting layer'}:{ok:false,why:'COUNTER-WITNESS lacks '+(s.ok?'supporting [L2]/[L3]/[L4] layer':'a counted [L1] KJV quote ([L1] '+s.l1+')')};}\n function cure(it,a,ctx){const R=(c,w)=>({status:c?'CURED':'UNCURED',why:w+' (pkgIMP, Commitment 14)'});const p=it.imp||{};";
assertOnce(lib.lines[2593], F_3B_2593, 'LIB[2593]');
ops.push({ id: 'A2-3B-IMP-CWOK', target: 'lib', lib_index: 2593, find: F_3B_2593, replace: R_3B_2593, count: 1 });

const F_3B_2599 = "if(!has(l.quote,p.sentence,8))return R(false,'the IMPOSED line does not quote the sentence (8 words in a row, or all of it)');";
const R_3B_2599 = "if(!has(l.quote,p.sentence||p.quote,8))return R(false,'the IMPOSED line does not quote the sentence (8 words in a row, or all of it)');";
assertOnce(lib.lines[2599], F_3B_2599, 'LIB[2599]');
ops.push({ id: 'A2-3B-IMP-CURE-QUOTE', target: 'lib', lib_index: 2599, find: F_3B_2599, replace: R_3B_2599, count: 1 });

const F_3B_2600 = "if(l.nar){const v=rebutOk(l,p.round,ctx&&ctx.R);return R(v.ok,v.ok?'NOT A REQUIREMENT: '+v.why:'NOT A REQUIREMENT not verified: '+v.why);}";
const R_3B_2600 = "if(l.nar){const v=rebutOk(l,p.round,ctx&&ctx.R);return R(v.ok,v.ok?'NOT A REQUIREMENT: '+v.why:'NOT A REQUIREMENT not verified: '+v.why);}\n  if(p.kind==='COUNTER_WITNESS'){if(l.no){const c=cwOk(l.cw,ctx);return R(c.ok,c.why);}const s=setOk(l.set,ctx);return s.ok?R(true,'SET BY a counted [L1]'):R(false,'SET BY gives no counted [L1] ([L1] '+s.l1+')');}";
assertOnce(lib.lines[2600], F_3B_2600, 'LIB[2600]');
ops.push({ id: 'A2-3B-IMP-CURE-CW', target: 'lib', lib_index: 2600, find: F_3B_2600, replace: R_3B_2600, count: 1 });

const F_3B_2601 = "if(l.no)return R(true,'flagged: NO ROW SETS IT');const s=setOk(l.set,ctx);return s.ok?R(true,'SET BY a counted [L1]'):R(false,'SET BY gives no counted [L1] ([L1] '+s.l1+'); write NO ROW SETS IT, or quote the KJV row that sets it under [L1]');}";
const R_3B_2601 = "if(l.no){const c=cwOk(l.cw,ctx);return R(c.ok,c.why);}const s=setOk(l.set,ctx);return s.ok?R(true,'SET BY a counted [L1]'):R(false,'SET BY gives no counted [L1] ([L1] '+s.l1+'); write NO ROW SETS IT with -- COUNTER-WITNESS:, or quote the KJV row that sets it under [L1]');}";
assertOnce(lib.lines[2601], F_3B_2601, 'LIB[2601]');
ops.push({ id: 'A2-3B-IMP-CURE-NO-ROW', target: 'lib', lib_index: 2601, find: F_3B_2601, replace: R_3B_2601, count: 1 });

// --- Item 3C: LIB[2911] (Alt & R2 Alt Send Back Build) + MAP['Send Back Build'].p[152] (Panel Send Back Build) + LIB[2947] (__impR) ---
const F_3C_2911 = "   else dis.push({seat:__p.judge_seat,seat_role:'alternate',rule:'E-IMP',item:'CONTRADICTION '+__c.id,flagged_line:__c.line,response_line:__c.line,cure_reason:'ENFORCER DISAGREE: IMPOSED REQUIREMENT CONTRADICTION (pkgIMP, Commitment 14): this ANSWER CHECK is graded MEETS on an answer your own line flags NO ROW SETS IT: '+__c.imposed,imp:{kind:'CONTRADICTION',id:__c.id,round:__c.round,ref:__c.ref,imposed:__c.imposed}});}}}catch(e){}";
const R_3C_2911 = "   else if(__c.kind==='COUNTER_WITNESS')dis.push({seat:__p.judge_seat,seat_role:'alternate',rule:'E-IMP',item:'IMPOSED COUNTER-WITNESS '+__c.id,flagged_line:__c.line,response_line:__c.line,cure_reason:'ENFORCER DISAGREE: IMPOSED COUNTER-WITNESS (pkgIMP, Commitment 14): your IMPOSED line flags NO ROW SETS IT without quoting a KJV counter-verse [L1] with supporting layer(s) or explicitly noting COUNTER-WITNESS: NONE PRODUCED',imp:{kind:'COUNTER_WITNESS',id:__c.id,round:__c.round,line:__c.line,quote:__c.quote}});\n" + F_3C_2911;
assertOnce(lib.lines[2911], F_3C_2911, 'LIB[2911]');
ops.push({ id: 'A2-3C-IMP-ALT-SB', target: 'lib', lib_index: 2911, find: F_3C_2911, replace: R_3C_2911, count: 1 });

const panelP152 = lib.map['Send Back Build'].p[152][0];
const F_3C_P152 = "   else dis.push({seat:__p.judge_seat,seat_role:'panel',rule:'E-IMP',item:'CONTRADICTION '+__c.id,flagged_line:__c.line,response_line:__c.line,cure_reason:'ENFORCER DISAGREE: IMPOSED REQUIREMENT CONTRADICTION (pkgIMP, Commitment 14): this ANSWER CHECK is graded MEETS on an answer your own line flags NO ROW SETS IT: '+__c.imposed,imp:{kind:'CONTRADICTION',id:__c.id,round:__c.round,ref:__c.ref,imposed:__c.imposed}});}}}catch(e){}";
const R_3C_P152 = "   else if(__c.kind==='COUNTER_WITNESS')dis.push({seat:__p.judge_seat,seat_role:'panel',rule:'E-IMP',item:'IMPOSED COUNTER-WITNESS '+__c.id,flagged_line:__c.line,response_line:__c.line,cure_reason:'ENFORCER DISAGREE: IMPOSED COUNTER-WITNESS (pkgIMP, Commitment 14): your IMPOSED line flags NO ROW SETS IT without quoting a KJV counter-verse [L1] with supporting layer(s) or explicitly noting COUNTER-WITNESS: NONE PRODUCED',imp:{kind:'COUNTER_WITNESS',id:__c.id,round:__c.round,line:__c.line,quote:__c.quote}});\n" + F_3C_P152;
assertOnce(panelP152, F_3C_P152, 'MAP[Send Back Build].p[152]');
ops.push({ id: 'A2-3C-IMP-PANEL-SB', target: 'map_edit', key: 'Send Back Build', p_index: 152, find: F_3C_P152, replace: R_3C_P152, count: 1 });

const F_3C_2947 = 'const __impR=i=>!i.imp?\'\':(i.imp.kind===\'CONTRADICTION\'?\'\\nTHE IMPOSED REQUIREMENT RULE (E-IMP, ENFORCED, pkgIMP; Commitment 14): you grade MEETS an answer your own IMPOSED line flags NO ROW SETS IT. A requirement no row sets is not an answer. CHANGE TO this ANSWER CHECK graded MISSES or FAILS, or CHANGE TO the IMPOSED line SET BY [L1] <reference> "<the KJV words that set it>". A KEEP does not cure this item.\':\'\\nTHE IMPOSED REQUIREMENT RULE (E-IMP, ENFORCED, pkgIMP; Commitment 14): the sentence above rests an answer on a verse not stating something ("\'+i.imp.phrase+\'"). That asks the verse to hold a requirement; it is an answer only when a row of scripture sets that requirement. CHANGE TO one line: IMPOSED: [\'+i.imp.round+\'] "<the sentence, quoted>" -- asks <verse> to <what it is asked to state> -- NO ROW SETS IT, or SET BY [L1] <reference> "<the KJV words that set it>". The KJV words are counted. A KEEP does not cure this item.\');';
const R_3C_2947 = 'const __impR=i=>!i.imp?\'\':(i.imp.kind===\'CONTRADICTION\'?\'\\nTHE IMPOSED REQUIREMENT RULE (E-IMP, ENFORCED, pkgIMP; Commitment 14): you grade MEETS an answer your own IMPOSED line flags NO ROW SETS IT. A requirement no row sets is not an answer. CHANGE TO this ANSWER CHECK graded MISSES or FAILS, or CHANGE TO the IMPOSED line SET BY [L1] <reference> "<the KJV words that set it>". A KEEP does not cure this item.\':i.imp.kind===\'COUNTER_WITNESS\'?\'\\nTHE IMPOSED COUNTER-WITNESS RULE (E-IMP, ENFORCED, pkgIMP; Commitment 14): your IMPOSED line flags NO ROW SETS IT without a -- COUNTER-WITNESS: field. Dismissing a canonical or factual claim under IMPOSED requires either quoting a KJV counter-verse ([L1]) with supporting layer(s) ([L2]/[L3]/[L4]) or explicitly noting -- COUNTER-WITNESS: NONE PRODUCED. CHANGE TO the IMPOSED line adding -- COUNTER-WITNESS: [L1] <ref> "<KJV words>" | [L2|L3|L4] <supporting layer> (or -- COUNTER-WITNESS: NONE PRODUCED), or CHANGE TO SET BY [L1] <ref> "<KJV words>". A KEEP does not cure this item.\':\'\\nTHE IMPOSED REQUIREMENT RULE (E-IMP, ENFORCED, pkgIMP; Commitment 14): the sentence above rests an answer on a verse not stating something ("\'+i.imp.phrase+\'"). That asks the verse to hold a requirement; it is an answer only when a row of scripture sets that requirement. CHANGE TO one line: IMPOSED: [\'+i.imp.round+\'] "<the sentence, quoted>" -- asks <verse> to <what it is asked to state> -- NO ROW SETS IT -- COUNTER-WITNESS: [L1] <ref> "<KJV words>" | [L2|L3|L4] <supporting layer> (or -- COUNTER-WITNESS: NONE PRODUCED), or SET BY [L1] <reference> "<the KJV words that set it>". The KJV words are counted. A KEEP does not cure this item.\');';
assertOnce(lib.lines[2947], F_3C_2947, 'LIB[2947]');
ops.push({ id: 'A2-3C-IMP-PROMPT', target: 'lib', lib_index: 2947, find: F_3C_2947, replace: R_3C_2947, count: 1 });

// --- Item 1A: Shared Library LIB[3497] (LAY promoted for adverse 4-layer enforcement) ---
const NEW_3497 = [
  "const LAY=(()=>{ /* pkgLAY (ASK 346 + Phase 3 K-LYR Promotion): STANDS-L1 LIVE; RESULT/KEYSTONE live; ADVERSE-COL, ADVERSE-AC (MISSES/FAILS), ADVERSE-PREM (UNEXHIBITED), and adverse RESULT/KEYSTONE enforce [L1]+[L2]+[L3]+[L4] with cure or downgrade */",
  " const N=s=>String(s==null?'':wnOff390(s)).toLowerCase().replace(/\\\\+\"/g,'\"').replace(/[‘’ʼ`]/g,\"'\").replace(/\\[(?:l[1-4]|[cd]r[1-4])\\]/g,' ').replace(/[\\[\\]]/g,'').replace(/'/g,'').replace(/[^a-z0-9Ͱ-Ͽἀ-῿֐-׿]+/g,' ').replace(/\\s+/g,' ').trim();",
  " const QR=/\"[^\"\\n]{8,}?\"|“[^”\\n]{8,}?”/g;",
  " const own=t=>N(String(t||'').replace(/[*_`]+/g,'').replace(QR,' | '));",
  " const LBL=/\\bD\\d+\\s+vs\\.?\\s+C\\d+\\b/i;",
  " const COL={[Symbol.match]:l=>ri6Col2024(l,/(?!)/,['STANDS','UNDERDETERMINED'])};",
  " const ACOL={[Symbol.match]:l=>ri6Col2024(l,/(?!)/,['DEFENDER LINK BROKEN','CHALLENGER LINK BROKEN'])};",
  " const FCOL=/^\\s*(?:[-•]|\\d+[.)])?\\s*FORCED(?:\\s*\\(\\s*Commitment\\s+\\d+\\s*\\))?\\s*:\\s*(D\\d+)\\s+vs\\.?\\s+(C\\d+)\\b/i;",
  " const ACLN=/^[\\s>*_\\-•]*ANSWER CHECK\\s*:\\s*(.+?)\\s*(?:--|—)\\s*\\[((?:CR|DR)[1-4][^\\]]*)\\][\\s\\S]*?(?:--|—)\\s*(MISSES|FAILS)\\b/i;",
  " const CLNK=/^[\\s>*_\\-•]*(?:(DEFENDER|CHALLENGER)\\s+)?CONCEDED LINKS\\s*:(.*)$/i;",
  " const RES=/^[\\s>*_-]*\\**\\s*RESULT\\s*:/i,KEY=/^[\\s>*_-]*\\**\\s*KEYSTONE\\s*:\\s*\\**\\s*(D\\d+)\\b/i;",
  " const ADV_RK=/\\b(?:DEFENDER\\s+WINS|CHALLENGER\\s+WINS|BROKEN|PARTIAL)\\b/i;",
  " const DERIVED=/derived by the engine|derived after the send-back|\\brecomputed\\b|recomputed after the cure|BROKEN BY A CONFIRMED CLOSING CONTRADICTION/i;",
  " const UNANS=/\\b(?:unanswered|not answered|no answer|never answered|not named)\\b|\\(\\s*Commitment\\s+5\\s*\\)/i;",
  " const ECBF=/\\bno\\s+footing\\b|\\bfails?\\s+(?:the\\s+)?footing\\b|\\bfooting\\s+(?:is\\s+)?(?:missing|borrowed|unexhibited|absent)\\b|\\(pkgECB\\)/i;",
  " const REF='((?:[1-3] )?[A-Z][a-z]+(?: of [A-Z][a-z]+)? \\\\d{1,3}:\\\\d{1,3})';",
  " const l1=(t,ctx)=>{let c;try{c=ECL.check('FORCED: X -- GROUND: '+String(t||''),ctx||{});}catch(e){return {ok:true,s:'UNREAD'};}return {ok:c.l1==='COUNTED'||c.l1==='UNVERIFIABLE',s:c.l1};};",
  " const tags=(l,n)=>{const o=[];const re=new RegExp('[\\\\[(]L'+n+'[\\\\])]\\\\s*'+REF,'g');let m;while((m=re.exec(l)))o.push(m[1].replace(/\\s+/g,' '));const seg=String(l||'').split(new RegExp('[\\\\[(]L'+n+'[\\\\])]','i')).slice(1);for(const s of seg){const h=s.split(/\\[(?:L[1-4])\\]|\\(\\s*L[1-4]\\s*\\)|--\\s*(?:DECIDES|FROM|MEETS|ANSWER|FAILS|WHY IT FAILS|POINT|CARRIED BY|(?:DEFENDER|CHALLENGER)\\s+WORDS)\\b|\\n/i)[0];let r;const rr=new RegExp(REF,'g');while((r=rr.exec(h)))o.push(r[1].replace(/\\s+/g,' '));}if(n===1){const b=new RegExp(REF+'(?:\\\\s*[,:;)]?\\\\s*(?:\"[^\"\\\\n]{4,500}\"|\u201c[^\u201d\\\\n]{4,500}\u201d))?\\\\s*[\\\\[(]L1[\\\\])]','g');let mb;while((mb=b.exec(l))){const pre=l.slice(Math.max(0,mb.index-8),mb.index);if(!/[\\[(]L[2-4][\\])]\\s*$/i.test(pre))o.push(mb[1].replace(/\\s+/g,' '));}}return [...new Set(o)];};",
  " const has=(l,n)=>new RegExp('[\\\\[(]L'+n+'[\\\\])]','i').test(l);",
  " const l3HasQuote=l=>{const segs=String(l||'').split(/(?=[\\[(]L3[\\])])/i).slice(1);return segs.some(s=>{const h=s.split(/\\[L[124]\\]|\\(\\s*L[124]\\s*\\)|--\\s*DECIDES/i)[0];return /[\"“][^\"”\\n]{4,}[\"”]/.test(h);});};",
  " const l2Check=(l,ctx)=>{if(!has(l,2))return {ok:false,why:'no [L2]'};let tg=[];try{if(typeof L2C!=='undefined'&&L2C&&L2C.tags)tg=L2C.tags([['JUDGE','J',String(l)]]);}catch(e){tg=[];}if(!tg.length||!tg.some(t=>Array.isArray(t.words)&&t.words.length>0))return {ok:false,why:'its [L2] names no Hebrew or Greek word'};if(ctx&&Array.isArray(ctx.ow)&&ctx.ow.length&&Array.isArray(ctx.lex)&&ctx.lex.length&&typeof L2C!=='undefined'&&L2C&&L2C.check){let rs=[];try{rs=L2C.check(tg,ctx.ow,ctx.lex).filter(t=>t.status!=='IGNORED');}catch(e){rs=[];}if(!rs.length)return {ok:false,why:'its [L2] names no Hebrew or Greek word'};if(rs.some(t=>t.status==='NOT COUNTED')||!rs.some(t=>t.status==='COUNTED'||t.status==='UNVERIFIABLE'))return {ok:false,why:'no counted [L2]'};}return {ok:true};};",
  " const l4Ok=l=>/--\\s*DECIDES\\s*\\[L4\\]\\s*:|[\\[(]L4[\\])]\\s*[^\\[\\n]{8,}/i.test(String(l||''));",
  " const gMap=text=>{const G={};for(const raw of String(text||'').split('\\n')){const l=raw.replace(/[*_`]+/g,'').trim();if(!l||/^\\[(?:AUDIT|EXTRACTOR)\\b/.test(l))continue;const m=l.match(/^[\\s>-]*(?:\\d+[.)]\\s*)?(?:FORCED(?:\\s*\\(\\s*Commitment\\s+\\d+\\s*\\))?\\s*:\\s*)?(D\\d+)\\s+vs\\.?\\s+(C\\d+)\\b/i);const gi=l.search(/GROUND\\s*:/i);if(!m||gi<0)continue;const k=(m[1]+' VS '+m[2]).toUpperCase();G[k]=(G[k]||'')+' '+l.slice(gi).replace(/\\s+/g,' ');}return G;};",
  " const rulCards=(text,side)=>{const L=String(text||'').replace(/\\\\n/g,'\\n').replace(/\\\\\"/g,'\"').split('\\n');const out=[];let cur=null;for(const r of L){const t=r.replace(/[*_`]+/g,'').trim();if(/^RULING\\s*(?:--|:)/i.test(t)){if(cur)out.push(cur);cur=t;}else if(cur){if(!t||/^\\[?(?:COLLISION|KEYSTONE|RESULT|CHALLENGER|DEFENDER)\\b/i.test(t)){out.push(cur);cur=null;}else cur+=' '+t;}}if(cur)out.push(cur);return out.filter(c=>/\\bUNEXHIBITED\\b/i.test(c)&&(side==='CHALLENGER'?/CHALLENGER/i.test(c):!/CHALLENGER/i.test(c)));};",
  " function lyr4(l,ctx,isRK,G){const f=[];const a1=l1(l,ctx);if(!a1.ok)f.push(a1.s==='NOT COUNTED'?'no counted [L1]':'no [L1] with verse quotation');const c2=l2Check(l,ctx);if(!c2.ok)f.push(c2.why);const a=tags(l,1),c3=tags(l,3).filter(r=>!a.includes(r));if(!c3.length)f.push('no [L3] cross-reference distinct from [L1]');else if(!l3HasQuote(l))f.push('its [L3] carries no KJV quotation');if(isRK&&G){const labs=[...new Set([...String(l||'').matchAll(/\\b(D\\d+)\\s+vs\\.?\\s+(C\\d+)\\b/gi)].map(m=>(m[1]+' VS '+m[2]).toUpperCase()))];const gr=labs.map(x=>G[x]||'').join(' ');if(labs.length&&c3.length){const hasRef=(g,r)=>new RegExp('(?:^|[^A-Za-z0-9])'+r.replace(/[.*+?^$(){}|[\\]\\\\]/g,'\\\\$&').replace(/ /g,'\\\\s+')+'(?![0-9]|:\\\\d)').test(g);const ms=c3.filter(r=>!hasRef(gr,r));if(ms.length)f.push('[L3] '+ms.join(', ')+' stands in no GROUND of '+labs.join(', '));}}if(!l4Ok(l))f.push('no [L4] step');return {ok:!f.length,why:f.join('; '),l1:a1};}",
  " const run6=(line,txt)=>{const T=' '+txt+' ';const qs=[];String(line||'').replace(/\\\\+\"/g,'\"').replace(QR,m=>{qs.push(m.slice(1,-1));return m;});for(const q of qs){const w=N(q).split(' ').filter(Boolean);for(let i=0;i+6<=w.length;i++){const r=w.slice(i,i+6).join(' ');if(T.includes(' '+r+' '))return r;}}return null;};",
  " const sides=R=>{const k=s=>Object.keys(R||{}).filter(x=>new RegExp('^'+s+'R[1-4]$').test(x)).map(x=>own(R[x])).join(' | ');return {C:k('C'),D:k('D')};};",
  " function scan(text,R,ctx){const out=[];const S=sides(R);const G=gMap(text);",
  "  for(const raw of String(text||'').split('\\n')){const l=raw.trim();if(!l||/^\\s*\\[(?:AUDIT|EXTRACTOR)\\b/.test(l))continue;",
  "   const lc=l.replace(/[*_`]+/g,'');",
  "   const m=lc.match(COL);",
  "   if(m){const lab=m[2]?m[1].toUpperCase()+' vs '+m[2].toUpperCase():m[1].toUpperCase();const g=m[3].toUpperCase();",
  "    if(g==='STANDS'){const a=l1(l,ctx);if(!a.ok){out.push({kind:'STANDS-L1',trial:false,label:lab,line:l,why:'a STANDS line with no counted [L1] (Commitment 13: every grade carries [L1], the verse words quoted as the record holds them)'+(a.s==='NOT COUNTED'?'; its [L1] words do not stand in the verse named':'')});continue;}",
  "     const f=run6(l,S.C+' | '+S.D);if(!f)out.push({kind:'STANDS-FIT',trial:true,label:lab,line:l,why:'a STANDS line that quotes no 6 words in a row of the answer that fit (Commitment 13)'});continue;}",
  "    const c=run6(l,S.C),d=run6(l,S.D);if(!c||!d)out.push({kind:'UND-SIDES',trial:true,label:lab,line:l,why:'an UNDERDETERMINED line that does not quote 6 words in a row from each side ('+(!c&&!d?'neither side':!c?'not the defender':'not the challenger')+') (Commitment 13)'});continue;}",
  "   {const __r=ri5Rd2024(lc);if(__r&&__r.form==='LINK STATE'&&/^D\\d+$/i.test(String(__r.f.link||''))&&__r.f.grade==='STANDS'&&!run6(l,S.C+' | '+S.D))out.push({kind:'STANDS-FIT',trial:true,ls397:true,label:String(__r.f.link).toUpperCase(),line:l,why:'a LINK STATE STANDS line that quotes no 6 words in a row of the answer that fit (Commitment 13)'});}",
  "   if(DERIVED.test(lc))continue;",
  "   const am=lc.match(ACOL),fm=lc.match(FCOL);",
  "   if(am||fm){if(UNANS.test(lc)||ECBF.test(lc))continue;const lab=am?(am[2]?am[1].toUpperCase()+' vs '+am[2].toUpperCase():am[1].toUpperCase()):(fm[1].toUpperCase()+' vs '+fm[2].toUpperCase());const r4=lyr4(lc,ctx,false,G);if(!r4.ok)out.push({kind:'ADVERSE-COL',forced:!!fm,trial:false,label:lab,line:l,why:'an adverse collision grade missing required layer(s): '+r4.why+' (Commitment 13, K-LYR)'});continue;}",
  "   const acm=lc.match(ACLN);",
  "   if(acm){if(/(?:--|—)\\s*ANSWER\\s*:\\s*NONE\\b/i.test(lc)||/\\bUNPROVEN\\b/i.test(lc))continue;const r4=lyr4(lc,ctx,false,G);if(!r4.ok)out.push({kind:'ADVERSE-AC',trial:false,label:acm[1].replace(/\\s+/g,' ').trim()+' ['+acm[2].toUpperCase()+']',line:l,why:'an adverse ANSWER CHECK ('+acm[3].toUpperCase()+') missing required layer(s): '+r4.why+' (Commitment 13, K-LYR)'});continue;}",
  "   const cm=lc.match(CLNK);",
  "   if(cm&&/\\bUNEXHIBITED\\b/i.test(cm[2])){const sd=cm[1]?cm[1].toUpperCase():'DEFENDER';const cards=rulCards(text,sd);const r4=lyr4(lc+(cards.length?' | '+cards.join(' | '):''),ctx,false,G);if(!r4.ok)out.push({kind:'ADVERSE-PREM',trial:false,side:sd,label:sd+' CONCEDED LINKS',line:l,why:'an UNEXHIBITED count missing required layer(s): '+r4.why+' (Commitment 13, K-LYR)'});continue;}",
  "   const k=lc.match(KEY);const isR=RES.test(lc);if(!k&&!isR)continue;if(k&&/^\\s*KEYSTONE\\s*:\\s*D\\d+\\s*(?:--|—|-|:)?\\s*WITHDRAWN\\b/i.test(lc))continue;",
  "   const __nc=!!k&&!String(text||'').split('\\n').some(x=>new RegExp('^\\\\s*(?:FORCED(?:\\\\s*\\\\(\\\\s*Commitment\\\\s+\\\\d+\\\\s*\\\\))?\\\\s*:\\\\s*)?'+k[1]+'\\\\s+vs\\\\.?\\\\s+C\\\\d+\\\\b','i').test(x.replace(/[*_`]+/g,'')));const lb=k&&__nc?/(?:)/:k?new RegExp('\\\\b'+k[1]+'\\\\s+vs\\\\.?\\\\s+C\\\\d+\\\\b','i'):LBL;",
  "   const isAdv=ADV_RK.test(lc);",
  "   if(isAdv){const r4=lyr4(lc,ctx,true,G);const f=[];if(!lb.test(l))f.push(k?'names no collision line of '+k[1].toUpperCase()+' by its label (for example \"'+k[1].toUpperCase()+' vs C<m>\")':'names no deciding collision line by its label (for example \"D6 vs C6\")');if(!r4.ok)f.push('lacks '+r4.why);if(f.length)out.push({kind:k?'KEYSTONE':'RESULT',nocol:__nc,adv:true,trial:false,label:k?k[1].toUpperCase():'RESULT',line:l,why:'an adverse '+(k?'KEYSTONE':'RESULT')+' line that '+f.join(' and ')+' (Commitment 13, K-LYR)'});}",
  "   else{const f=[];if(!lb.test(l))f.push(k?'names no collision line of '+k[1].toUpperCase()+' by its label (for example \"'+k[1].toUpperCase()+' vs C<m>\")':'names no deciding collision line by its label (for example \"D6 vs C6\")');const a=l1(l,ctx);if(!a.ok)f.push('carries no counted [L1]');if(f.length)out.push({kind:k?'KEYSTONE':'RESULT',nocol:__nc,adv:false,trial:false,label:k?k[1].toUpperCase():'RESULT',line:l,why:'a '+(k?'KEYSTONE':'RESULT')+' line that '+f.join(' and ')+' (Commitment 13)'});}}",
  "  return out;}",
  " function rule(i){if(!i||!i.lay)return '';const y=i.lay;const st=y.trial?'TRIAL for one run, pkgLAY: answer it; it removes no seat':'ENFORCED, pkgLAY';",
  "  const what=y.kind==='STANDS-L1'?'a STANDS line carries after GROUND: [L1] <reference> \"<the verse words the answer fits, as the record holds them>\"':y.kind==='STANDS-FIT'?'a STANDS line quotes at least 6 words in a row of the answer that fit, and the verse words they fit':y.kind==='UND-SIDES'?'an UNDERDETERMINED line quotes at least 6 words in a row from each side, and the verse words that leave the point open':y.kind==='ADVERSE-COL'?'an adverse collision grade (LINK BROKEN or FORCED) must carry all four layers [L1] <ref> \"<KJV words>\", [L2] <word> (<Strong\\'s>), [L3] <other-ref> \"<KJV words>\", and [L4] (-- DECIDES [L4]: ...). Cure by CHANGE TO the line with all missing layers, OR downgrade to UNDERDETERMINED with a counted [L1] and what the record leaves open'+(y.forced?' (or CHANGE TO: RETRACTED: <pair>)':''):y.kind==='ADVERSE-AC'?'an adverse ANSWER CHECK (MISSES or FAILS) must carry [L1], [L2], [L3] and [L4]. Cure by CHANGE TO the ANSWER CHECK line adding the missing layers, OR downgrade to MEETS quoting >=6 words of the round\\'s fitting answer with [L1]':y.kind==='ADVERSE-PREM'?'a CONCEDED LINKS count of UNEXHIBITED must carry [L1], [L2], [L3] and [L4] (on the line or its RULING card). Cure by CHANGE TO the line adding the four layers, OR spare the unlayered premise (removing it from UNEXHIBITED and updating the count consistently)':y.kind==='KEYSTONE'?'your KEYSTONE line names, by its full label, the collision line or lines of that link that decide it (for example \"D6 vs C6\"), and carries '+(y.adv?'all four layers [L1], [L2], [L3], and [L4] (or downgrade KEYSTONE to STANDS with [L1])':'an [L1] <reference> \"<verse words>\"'):'your RESULT line names, by label, the collision lines that decide it (for example \"D6 vs C6\"), and carries '+(y.adv?'all four layers [L1], [L2], [L3], and [L4] (or downgrade RESULT to UNDERDETERMINED with counted [L1])':'an [L1] <reference> \"<verse words>\"');",
  "  return '\\nTHE LAYERS RULE (Commitment 13, '+st+'): '+what+(y.kind.startsWith('ADVERSE-')?'':'. Cure it with CHANGE TO the line in that form, or RETRACTED for a collision line; a KEEP cures it only when its sentence gives what the line lacks')+'.';}",
  " function cure(it,a,ctx,R){const y=it&&it.lay;const res=(c,why)=>({status:c?'CURED':'UNCURED',why});if(!y)return res(false,'not a pkgLAY item');if(!a||a.ans==='NO ANSWER')return res(false,'no answer to the send-back');",
  "  const to=String(a.ans==='CHANGE'?a.to:it.line||'').replace(/\\\\+\"/g,'\"'),w=String(a.why||'').replace(/\\\\+\"/g,'\"');",
  "  if(a.ans==='CHANGE'&&/^\\s*RETRACTED\\b/i.test(to)&&y.kind!=='RESULT'&&y.kind!=='KEYSTONE'&&y.kind!=='ADVERSE-AC'&&y.kind!=='ADVERSE-PREM')return res(true,'CHANGE TO RETRACTED');",
  "  const t=to+' '+w;const S=sides(R);",
  "  if(y.kind==='STANDS-L1'){if(a.ans==='CHANGE'&&!/\\bSTANDS\\b/.test(to)&&/\\bvs\\b/i.test(to)){const c=l1(t,ctx);return res(c.ok,c.ok?'CHANGE TO a regraded line with a counted [L1]':'CHANGE TO a regraded line with no counted [L1]');}const c=l1(t,ctx);return res(c.ok,c.ok?'[L1] '+c.s:'still no counted [L1]');}",
  "  if(y.kind==='STANDS-FIT'){const f=run6(t,S.C+' | '+S.D);return res(!!f,f?'quotes the answer (\"'+f+'\")':'still quotes no 6 words in a row of the answer');}",
  "  if(y.kind==='UND-SIDES'){if(a.ans==='CHANGE'&&!/\\bUNDERDETERMINED\\b/.test(to))return res(true,'CHANGE TO a line not graded UNDERDETERMINED');const c=run6(t,S.C),d=run6(t,S.D);return res(!!(c&&d),c&&d?'quotes the defender (\"'+c+'\") and the challenger (\"'+d+'\")':'still does not quote 6 words in a row from '+(!c&&!d?'either side':!c?'the defender':'the challenger'));}",
  "  if(y.kind==='ADVERSE-COL'){if(a.ans==='CHANGE'&&/\\bUNDERDETERMINED\\b/i.test(to)&&!/\\bLINK BROKEN\\b/i.test(to)){const u=UND.undOk(to,ctx,w);return res(u.ok,'downgraded to UNDERDETERMINED; '+u.why);}if(a.ans==='CHANGE'&&/\\bSTANDS\\b/i.test(to)&&!/\\bLINK BROKEN\\b/i.test(to)){const c=l1(to,ctx);const f=run6(t,S.C+' | '+S.D);return res(c.ok&&!!f,c.ok&&f?'downgraded to STANDS with [L1] and answer quote':'STANDS downgrade lacks '+(c.ok?'answer fit quote':'counted [L1]'));}const r4=lyr4(t,ctx,false,null);return res(r4.ok,r4.ok?'all four layers present [L1]+[L2]+[L3]+[L4]':'still missing: '+r4.why);}",
  "  if(y.kind==='ADVERSE-AC'){if(a.ans==='CHANGE'&&/--\\s*MEETS\\b/i.test(to)){const c=l1(t,ctx);const f=run6(t,S.C+' | '+S.D);return res(c.ok&&!!f,c.ok&&f?'downgraded to MEETS with [L1] and answer quote':'MEETS downgrade lacks '+(c.ok?'>=6 words from answer':'counted [L1]'));}if(!/--\\s*(?:MISSES|FAILS)\\b/i.test(to))return res(false,'not graded MISSES, FAILS, or MEETS');const r4=lyr4(t,ctx,false,null);return res(r4.ok,r4.ok?'all four layers present [L1]+[L2]+[L3]+[L4]':'still missing: '+r4.why);}",
  "  if(y.kind==='ADVERSE-PREM'){if(a.ans==='CHANGE'&&!/\\bUNEXHIBITED\\b/i.test(to))return res(true,'spared unlayered UNEXHIBITED premise(s)');const r4=lyr4(t,ctx,false,null);return res(r4.ok,r4.ok?'all four layers present [L1]+[L2]+[L3]+[L4]':'still missing: '+r4.why);}",
  "  const lb=y.kind==='KEYSTONE'&&y.nocol?/(?:)/:y.kind==='KEYSTONE'?new RegExp('\\\\b'+y.label+'\\\\s+vs\\\\.?\\\\s+C\\\\d+\\\\b','i'):LBL;",
  "  if(ADV_RK.test(to)){const r4=lyr4(t,ctx,true,null);const ok=lb.test(t)&&r4.ok;return res(ok,ok?'names the label and carries [L1]+[L2]+[L3]+[L4]':(!lb.test(t)?'still names no collision label':'still missing: '+r4.why));}",
  "  const c=l1(t,ctx);const ok=lb.test(t)&&c.ok;return res(ok,ok?'names the label and carries a counted [L1]':(!lb.test(t)?'still names no collision label':'still carries no counted [L1]'));}",
  " return {scan,rule,cure,l1,LBL,lyr4,rulCards,gMap};})();"
].join('\n');

const compileLay = C.compileStubSource('const ECL={check:()=>({l1:"COUNTED"})},UND={undOk:()=>({ok:true,why:""})},L2C={tags:()=>[],check:()=>[]},ri6Col2024=()=>null,ri5Rd2024=()=>null,wnOff390=s=>s;\n' + NEW_3497, 'LAY');
if (compileLay) throw new Error('NEW_3497 compile error: ' + compileLay);
ops.push({ id: 'A2-1A-LAY-PROMOTE', target: 'lib', lib_index: 3497, find: lib.lines[3497], replace: NEW_3497, count: 1 });

// LIB[2912]: ensure seat_role reflects panel vs alternate accurately
const F_1A_2912 = "dis.push({seat:__p.judge_seat,seat_role:'alternate',rule:'E-LAY',item:'LAYERS '+__y.kind+' '+__y.label,flagged_line:__y.line,response_line:__y.line,cure_reason:'ENFORCER DISAGREE: '+__why,lay:__lay});";
const R_1A_2912 = "dis.push({seat:__p.judge_seat,seat_role:(E428.find(q=>q&&q.seat===__p.judge_seat)||{}).seat_role||'panel',rule:'E-LAY',item:'LAYERS '+__y.kind+' '+__y.label,flagged_line:__y.line,response_line:__y.line,cure_reason:'ENFORCER DISAGREE: '+__why,lay:__lay});";
assertOnce(lib.lines[2912], F_1A_2912, 'LIB[2912]');
ops.push({ id: 'A2-1A-SB-SEATROLE', target: 'lib', lib_index: 2912, find: F_1A_2912, replace: R_1A_2912, count: 1 });

// --- Item 1B: Gate Record LIB[1921] + LIB[1932] authoritative post-apply lyr2024, and delete Alternate Merge L57-L63 ---
const F_1B_1921_HEAD = "if(first.gate_skip){const __g0=gcp2024(PASS.bodies,PASS.sb_items,PB0);let __g=__g0;try{__g=lyr2024(__g0||PASS.bodies)||__g0;}catch(e){__g=__g0;}try{let __cv=[];try{__cv=$('Cited Verses').all().map(i=>i.json).filter(r=>r&&r.book&&r.text);}catch(e){__cv=[];}__g=ans359(__g||PASS.bodies,__cv)||__g;}catch(e){} /* ASK 359: TRIAL record only */ /* ASK 363: K-LYR, TRIAL record only */return [{json:{...__trm(PASS),...(__g?{bodies:__g}:{}),gate:{skipped:true,why:first.gate_why||'',report:first.gate_report||[]},gate_rows:rudRows2024(first.gate_report)}}];} function lyr2024(B){/* ASK 363 (K-LYR; plan Wall 7616; reads W1 7618, W2 7619): on each judge's final text, every RESULT and KEYSTONE line is read for the verses read together through the layers (Commitment 13; Isaiah 28:10; single verse doctrine is prohibited): (a) an [L1] with its reference; (b) an [L3] whose reference is not one of the line's [L1]; (c) an [L4] step, on a line that holds both (a) and (b); (d) every [L3] reference stands in the GROUND of a collision line the verdict line names. TRIAL, record only: an AUDIT v59 line; no send-back call; it counts nothing, removes no seat and moves no grade (Rulings 383, 428). */";
const F_1B_1921_TAIL = "if(!labs.length)f.push('(d) names no collision line to read its [L3] against');else{const hasRef=(g,r)=>new RegExp('(?:^|[^A-Za-z0-9])'+r.replace(/[.*+?^$(){}|[\\]\\\\]/g,'\\\\$&').replace(/ /g,'\\\\s+')+'(?![0-9]|:\\\\d)').test(g);const miss=c3.filter(r=>!hasRef(gr,r)); /* rev 2 (W1 7623): the whole reference, so Romans 1:3 does not match Romans 1:30 */if(miss.length)f.push('(d) [L3] '+miss.join(', ')+' stands in no GROUND of '+labs.join(', '));if(!/[\\[(]L3[\\])]/.test(gr))f.push('the GROUNDs of '+labs.join(', ')+' name no [L3]');}  if(f.length)rec.push((k?'KEYSTONE '+k[1].toUpperCase():'RESULT')+': '+f.join('; '));} const U=[...new Set(rec)];if(!U.length)return s;p.verdict_raw=raw+U.map(x=>'\\n[AUDIT v59: LAYERS READ TOGETHER (K-LYR, ASK 363, TRIAL) -- SEAT: '+p.judge_seat+'; LINE: '+x+'; record-only, not counted in drv_uncured; it removes no seat and moves no grade]').join('');ch++;return JSON.stringify(b);});return ch?o:null;}";

const R_1B_1921_HEAD = "if(first.gate_skip){const __g0=gcp2024(PASS.bodies,PASS.sb_items,PB0);let __g=__g0;try{__g=lyr2024(__g0||PASS.bodies,PASS.sb_items,PB0)||__g0;}catch(e){__g=__g0;}try{let __cv=[];try{__cv=$('Cited Verses').all().map(i=>i.json).filter(r=>r&&r.book&&r.text);}catch(e){__cv=[];}__g=ans359(__g||PASS.bodies,__cv)||__g;}catch(e){} /* ASK 359: TRIAL record only */ /* ASK 363: K-LYR, TRIAL record only */return [{json:{...__trm(PASS),...(__g?{bodies:__g}:{}),gate:{skipped:true,why:first.gate_why||'',report:first.gate_report||[]},gate_rows:rudRows2024(first.gate_report)}}];} function lyr2024(B,sbi,PB0,ctx0){const LIVE=false;/* ASK 363 (K-LYR; TRIAL record only): post-apply safety-net check on T_eff across RESULT, KEYSTONE, ADVERSE-COL, ADVERSE-AC, ADVERSE-PREM, and FORCED rows; LIVE:false adds no drv_uncured (Rulings 383, 428). */";

const R_1B_1921_LOOP_AND_TAIL = [
  "if(!Array.isArray(B))return null;let ch=0;const REF='((?:[1-3] )?[A-Z][a-z]+(?: of [A-Z][a-z]+)? \\\\d{1,3}:\\\\d{1,3})';",
  "const _q=n=>{try{return n.isExecuted?n.all().map(i=>i.json):[];}catch(e){return [];}};",
  "const ctx=ctx0||{rows:_q(typeof $==='function'?$('Cited Verses'):null).filter(r=>r&&r.book),ow:_q(typeof $==='function'?$('L2 Words'):null).filter(r=>r&&r.book),lex:_q(typeof $==='function'?$('L2 Lexicon'):null).filter(r=>r&&r.strongs_number)};",
  "const tags=(l,n)=>{const o=[];const re=new RegExp('[\\\\[(]L'+n+'[\\\\])]\\\\s*'+REF,'g');let m;while((m=re.exec(l)))o.push(m[1].replace(/\\s+/g,' '));const seg=String(l||'').split(new RegExp('[\\\\[(]L'+n+'[\\\\])]','i')).slice(1);for(const s of seg){const h=s.split(/\\[(?:L[1-4])\\]|\\(\\s*L[1-4]\\s*\\)|--\\s*(?:DECIDES|FROM|MEETS|ANSWER|FAILS|WHY IT FAILS|POINT|CARRIED BY|(?:DEFENDER|CHALLENGER)\\s+WORDS)\\b|\\n/i)[0];let r;const rr=new RegExp(REF,'g');while((r=rr.exec(h)))o.push(r[1].replace(/\\s+/g,' '));}if(n===1){const b=new RegExp(REF+'(?:\\\\s*[,:;)]?\\\\s*(?:\"[^\"\\\\n]{4,500}\"|\u201c[^\u201d\\\\n]{4,500}\u201d))?\\\\s*[\\\\[(]L1[\\\\])]','g');let mb;while((mb=b.exec(l))){const pre=l.slice(Math.max(0,mb.index-8),mb.index);if(!/[\\[(]L[2-4][\\])]\\s*$/i.test(pre))o.push(mb[1].replace(/\\s+/g,' '));}}return [...new Set(o)];};const has=(l,n)=>new RegExp('[\\\\[(]L'+n+'[\\\\])]','i').test(l);",
  "const RES=/^[\\s>-]*RESULT\\s*:\\s*(?!CURED\\b|UNCURED\\b)/i,KEY=/^[\\s>-]*KEYSTONE\\s*:\\s*(D\\d+)\\b/i,DERIVED=/derived by the engine|derived after the send-back|\\brecomputed\\b|recomputed after the cure|BROKEN BY A CONFIRMED CLOSING CONTRADICTION/i,COL=/^[\\s>-]*(?:\\d+[.)]\\s*)?(D\\d+)\\s+vs\\.?\\s+(C\\d+)\\b/i;",
  "const UNANS=/\\b(?:unanswered|not answered|no answer|never answered|not named)\\b|\\(\\s*Commitment\\s+5\\s*\\)/i,ECBF=/\\bno\\s+footing\\b|\\bfails?\\s+(?:the\\s+)?footing\\b|\\bfooting\\s+(?:is\\s+)?(?:missing|borrowed|unexhibited|absent)\\b|\\(pkgECB\\)/i;",
  "const ADV=/\\b(?:DEFENDER\\s+WINS|CHALLENGER\\s+WINS|BROKEN|PARTIAL)\\b/i,ACLN=/^[\\s>*_\\-•]*ANSWER CHECK\\s*:\\s*(.+?)\\s*(?:--|—)\\s*\\[((?:CR|DR)[1-4][^\\]]*)\\][\\s\\S]*?(?:--|—)\\s*(MISSES|FAILS)\\b/i,CLNK=/^[\\s>*_\\-•]*(?:(DEFENDER|CHALLENGER)\\s+)?CONCEDED LINKS\\s*:(.*)$/i;",
  "const ACOL=/DEFENDER LINK BROKEN|CHALLENGER LINK BROKEN/i,FCOL=/^\\s*(?:[-•]|\\d+[.)])?\\s*FORCED(?:\\s*\\(\\s*Commitment\\s+\\d+\\s*\\))?\\s*:\\s*(D\\d+)\\s+vs\\.?\\s+(C\\d+)\\b/i;",
  "const hasL2=(l)=>{if(!has(l,2))return false;if(typeof L2C!=='undefined'&&L2C&&L2C.tags){const tg=L2C.tags([['JUDGE','J',l]]);if(!tg.length||!tg.some(t=>Array.isArray(t.words)&&t.words.length>0))return false;if(ctx.ow.length&&ctx.lex.length&&L2C.check){const rs=L2C.check(tg,ctx.ow,ctx.lex).filter(t=>t.status!=='IGNORED');if(!rs.length||rs.some(t=>t.status==='NOT COUNTED')||!rs.some(t=>t.status==='COUNTED'||t.status==='UNVERIFIABLE'))return false;}}return true;};",
  "const o=B.map(s=>{let b;try{b=JSON.parse(s);}catch(e){return s;}const p=b.payload||{};const raw=String(p.verdict_raw||'');if(!p.judge_seat||raw.includes('[AUDIT v59:'))return s;",
  " let evalTxt=raw;const its=(sbi||[]).filter(x=>x&&x.seat===p.judge_seat);if(its.length&&typeof sbApply2024==='function'){try{const F0={verdict_tag:p.verdict_tag,defense_standing:p.defense_standing,conceded_links:p.conceded_links,challenge_standing:p.challenge_standing,challenger_conceded_links:p.challenger_conceded_links};const j0=PB0&&(PB0.judges||[]).find(q=>q&&q.seat===p.judge_seat);const PT=j0&&typeof gatePromptText2024==='function'?gatePromptText2024(j0.body):'';const R0=PT&&typeof ciRounds==='function'?ciRounds(PT):null;const app=sbApply2024(p.judge_seat,raw,F0,its,R0);if(app&&app.text){evalTxt=app.text;for(const [__ro,__rn] of (app.rp||[]))if(__ro&&__rn&&__ro!==__rn)evalTxt=evalTxt.split(__ro).join(__rn);}}catch(e){}}",
  " const L=evalTxt.replace(/\\\\n/g,'\\n').replace(/\\\\+\"/g,'\"').replace(/[*_`]+/g,'').split('\\n').map(x=>x.trim()).filter(x=>x&&!/^\\[(?:AUDIT|EXTRACTOR)\\b/.test(x)); const G={};for(const l of L){const m=l.match(COL);const gi=l.search(/GROUND\\s*:/i);if(!m||gi<0)continue;const k=(m[1]+' VS '+m[2]).toUpperCase();G[k]=(G[k]||'')+' '+l.slice(gi).replace(/\\s+/g,' ');} const rec=[];",
  " const rul=sd=>{const rc=[];let c=null;for(const l of L){if(/^RULING\\s*(?:--|:)/i.test(l)){if(c)rc.push(c);c=l;}else if(c){if(/^(?:COLLISION|KEYSTONE|RESULT|CHALLENGER|DEFENDER)\\b/i.test(l)){rc.push(c);c=null;}else c+=' '+l;}}if(c)rc.push(c);return rc.filter(x=>/\\bUNEXHIBITED\\b/i.test(x)&&(sd==='CHALLENGER'?/CHALLENGER/i.test(x):!/CHALLENGER/i.test(x)));};",
  " const chk4=(l,reqL2,f)=>{const a=tags(l,1),c3=tags(l,3).filter(r=>!a.includes(r));if(!a.length)f.push('(a) no [L1] with its reference');if(reqL2&&!hasL2(l))f.push('(L2) no counted [L2]');if(!c3.length)f.push('(b) no [L3] with a reference other than its [L1]');if(!has(l,4))f.push('(c) no [L4] step');else if(!a.length||!c3.length)f.push('(c) its [L4] stands on a line without both an [L1] and an [L3]');return {a,c3};};",
  " for(const l of L){if(DERIVED.test(l))continue;",
  "  const am=ACOL.test(l)?l.match(COL):null,fm=l.match(FCOL);",
  "  if(am||fm){if(UNANS.test(l)||ECBF.test(l))continue;const f=[];chk4(l,true,f);if(f.length){const lb=am?(am[1]+' vs '+am[2]):(fm[1]+' vs '+fm[2]);rec.push((fm?'FORCED ':'COL ')+lb.toUpperCase()+': '+f.join(', '));}continue;}",
  "  const ac=l.match(ACLN);if(ac){if(/(?:--|—)\\s*ANSWER\\s*:\\s*NONE\\b/i.test(l)||/\\bUNPROVEN\\b/i.test(l))continue;const f=[];chk4(l,true,f);if(f.length)rec.push('AC '+ac[1].trim()+' ['+ac[2].toUpperCase()+']: '+f.join(', '));continue;}",
  "  const cl=l.match(CLNK);if(cl&&/\\bUNEXHIBITED\\b/i.test(cl[2])){const sd=cl[1]?cl[1].toUpperCase():'DEFENDER';const f=[];chk4(l+' | '+rul(sd).join(' | '),true,f);if(f.length)rec.push(sd+' CONCEDED LINKS: '+f.join(', '));continue;}",
  "  const k=l.match(KEY);if(!k&&!RES.test(l))continue;if(k&&/^[\\s>-]*KEYSTONE\\s*:\\s*D\\d+\\s*(?:--|—|-|:)?\\s*WITHDRAWN\\b/i.test(l))continue;const f=[];const labs=[...new Set([...l.matchAll(/\\b(D\\d+)\\s+vs\\.?\\s+(C\\d+)\\b/gi)].map(m=>(m[1]+' VS '+m[2]).toUpperCase()))];if(ADV.test(l)){const {c3}=chk4(l,true,f);const gr=labs.map(x=>G[x]||'').join(' ');if(!labs.length)f.push('(d) names no collision line to read its [L3] against');else{const hasRef=(g,r)=>new RegExp('(?:^|[^A-Za-z0-9])'+r.replace(/[.*+?^$(){}|[\\]\\\\]/g,'\\\\$&').replace(/ /g,'\\\\s+')+'(?![0-9]|:\\\\d)').test(g);const miss=c3.filter(r=>!hasRef(gr,r));if(miss.length)f.push('(d) [L3] '+miss.join(', ')+' stands in no GROUND of '+labs.join(', '));if(!/[\\[(]L3[\\])]/.test(gr))f.push('the GROUNDs of '+labs.join(', ')+' name no [L3]');}}else{if(!tags(l,1).length)f.push('(a) no [L1] with its reference');if(!labs.length)f.push('(d) names no collision line by its label');}if(f.length)rec.push((k?'KEYSTONE '+k[1].toUpperCase():'RESULT')+': '+f.join(', '));}",
  " const U=[...new Set(rec)].map(x=>x.replace(/;/g,','));if(!U.length)return s;p.verdict_raw=raw+'\\n[AUDIT v59: LAYERS READ TOGETHER (K-LYR, ASK 363, '+(LIVE?'ENFORCED':'TRIAL')+') -- SEAT: '+p.judge_seat+'; ITEMS: '+U.join('; ')+'; '+(LIVE?'counted in drv_uncured. REVIEW THIS ROW.]':'record-only, not counted in drv_uncured; it removes no seat and moves no grade]');if(LIVE&&!raw.includes('[AUDIT v58: LAYERS UNCURED'))p.drv_uncured=(p.drv_uncured||0)+U.length;ch++;return JSON.stringify(b);});return ch?o:null;}"
].join('\n');

const orig1921Block = F_1B_1921_HEAD + '\n' + lib.lines[1921].slice(lib.lines[1921].indexOf('\n') + 1, lib.lines[1921].indexOf(F_1B_1921_TAIL) + F_1B_1921_TAIL.length);
assertOnce(lib.lines[1921], orig1921Block, 'LIB[1921]');
const repl1921Block = R_1B_1921_HEAD + '\n' + R_1B_1921_LOOP_AND_TAIL;
const compile1921 = C.compileStubSource('const first={},PASS={bodies:[],sb_items:[]},PB0=null,__trm=x=>x,gcp2024=b=>b,ans359=b=>b,rudRows2024=()=>[],L2C={tags:()=>[],check:()=>[]},REF="((?:[1-3] )?[A-Z][a-z]+(?: of [A-Z][a-z]+)? \\\\d{1,3}:\\\\d{1,3})";\n' + repl1921Block, 'Gate Record lyr2024');
if (compile1921) throw new Error('repl1921Block compile error: ' + compile1921);
ops.push({ id: 'A2-1B-KLYR-TRIAL-FIXED', target: 'lib', lib_index: 1921, find: orig1921Block, replace: repl1921Block, count: 1 });

const F_1B_1932 = '__y=lyr2024(bodies);';
const R_1B_1932 = '__y=lyr2024(bodies,(PASS.sb_items||[]).concat(add),PB0);';
assertOnce(lib.lines[1932], F_1B_1932, 'LIB[1932]');
assertOnce(lib.lines[1932], '/* ASK 363: K-LYR, TRIAL record only */', 'LIB[1932] comment');
ops.push({ id: 'A2-1B-GATE-PASS-SBI', target: 'lib', lib_index: 1932, find: F_1B_1932, replace: R_1B_1932, count: 1 });

// Alternate Merge: remove duplicate strip-and-rerun lyr2024 block (L57-L63)
const altMergeCode = getNode(baseWf, 'Alternate Merge').parameters.jsCode;
const amLines = altMergeCode.split('\n');
const F_ALT_MERGE_LYR = amLines.slice(56, 63).join('\n');
if (!F_ALT_MERGE_LYR.startsWith('try{const __lyr=(()=>{function lyr2024(B){') || !F_ALT_MERGE_LYR.includes('o.bodies=__lyr(B)||B;')) {
  throw new Error('Alternate Merge L57-L63 anchor mismatch');
}
ops.push({ id: 'A2-1B-DEL-ALT-MERGE-LYR', target: 'stub_upgrade', workflow: 'main', node: 'Alternate Merge', find: F_ALT_MERGE_LYR + '\n', replace: '', count: 1 });

// =================================================================================================
// PART B: Workstream 4 Item 1 — Nested choices[0].error + httpCode: 0 Diagnostics
// =================================================================================================

// B1. Panel Check (main): extract pickErr helper, handle choices[0].error and httpCode: 0 in envelope, classify, g4
const pcCode = getNode(baseWf, 'Panel Check').parameters.jsCode;
const F_PC_ENV = " {const c0=j&&Array.isArray(j.choices)?j.choices[0]:null;if(c0&&c0.message&&typeof c0.message.content!=='string'){const u=j.usage||{};const v=x=>(x===undefined||x===null)?'not given':Number(x).toLocaleString('en-US');throw new Error('FAIL-CLOSED: seat \"'+seat+'\" returned no text: finish_reason '+(c0.finish_reason==null?'not given':c0.finish_reason)+'; output tokens '+v(u.completion_tokens)+' (reasoning '+v(u.completion_tokens_details&&u.completion_tokens_details.reasoning_tokens)+'); prompt tokens '+v(u.prompt_tokens)+'. NO ROW IS WRITTEN.'+RT);}} /* ASK 629 */";
const R_PC_ENV = " const c0=j&&Array.isArray(j.choices)?j.choices[0]:null;\n if(c0&&c0.error){const ce=c0.error;const rc=(ce&&typeof ce==='object')?[ce.httpCode,ce.status,ce.statusCode,ce.code].find(x=>x!=null&&x!==''):null;const rn=rc==null?NaN:Number(rc);const cd=(Number.isInteger(rn)&&(rn===0||(rn>=100&&rn<600)))?rn:(rc!=null&&rc!==''?rc:null);const et=(ce&&typeof ce==='object'&&ce.error_type)?String(ce.error_type)+': ':'';const mp=(ce&&typeof ce==='object'&&ce.metadata&&ce.metadata.provider_name)?' ['+ce.metadata.provider_name+']':'';const em=String((typeof ce==='string')?ce:((ce&&(ce.message||ce.description))||JSON.stringify(ce))).slice(0,300);throw new Error('FAIL-CLOSED: seat \"'+seat+'\" provider error'+(cd!=null?' (status '+cd+')':'')+mp+': '+et+em+'. NO ROW IS WRITTEN.'+RT);}\n if(c0&&c0.message&&typeof c0.message.content!=='string'){const u=j.usage||{};const v=x=>(x===undefined||x===null)?'not given':Number(x).toLocaleString('en-US');throw new Error('FAIL-CLOSED: seat \"'+seat+'\" returned no text: finish_reason '+(c0.finish_reason==null?'not given':c0.finish_reason)+'; output tokens '+v(u.completion_tokens)+' (reasoning '+v(u.completion_tokens_details&&u.completion_tokens_details.reasoning_tokens)+'); prompt tokens '+v(u.prompt_tokens)+'. NO ROW IS WRITTEN.'+RT);} /* ASK 629 */";
assertOnce(pcCode, F_PC_ENV, 'Panel Check envelope');
ops.push({ id: 'B1-PC-ENVELOPE', target: 'node', workflow: 'main', node: 'Panel Check', find: F_PC_ENV, replace: R_PC_ENV, count: 1 });

const F_PC_CLS = "function classify(seat,raw){\n if(raw&&raw.error){const e=raw.error;const m=String((typeof e==='string')?e:((e&&(e.message||e.description))||JSON.stringify(e))).slice(0,300);const code=(e&&typeof e==='object'&&(e.httpCode||e.status||e.statusCode||e.code))||null;\n  const kind=/timeout|timed out|ETIMEDOUT|ECONNABORTED/i.test(m+' '+(code||''))?'timeout':(/\\b40[13]\\b|refus|safety|blocked|content.?policy/i.test(m+' '+(code||''))?'refused':'error');\n  const det=(code?'status '+code+': ':'')+m;return {ok:false,kind,detail:det,msg:'FAIL-CLOSED: seat \"'+seat+'\" judge call failed ('+kind+'): '+det+RT};}";
const R_PC_CLS = "const pickErr=raw=>(raw&&(raw.error||(Array.isArray(raw.choices)&&raw.choices[0]&&raw.choices[0].error)))||null;\nfunction classify(seat,raw){\n const e=pickErr(raw);\n if(e){const rc=(e&&typeof e==='object')?[e.httpCode,e.status,e.statusCode,e.code].find(x=>x!=null&&x!==''):null;const rn=rc==null?NaN:Number(rc);const code=(Number.isInteger(rn)&&(rn===0||(rn>=100&&rn<600)))?rn:(rc!=null&&rc!==''?rc:null);const et=(e&&typeof e==='object'&&e.error_type)?String(e.error_type)+': ':'';const mp=(e&&typeof e==='object'&&e.metadata&&e.metadata.provider_name)?'['+e.metadata.provider_name+'] ':'';const m=(mp+et+String((typeof e==='string')?e:((e&&(e.message||e.description))||JSON.stringify(e)))).slice(0,300);\n  const cs=code!=null?String(code):'';const kind=/timeout|timed out|ETIMEDOUT|ECONNABORTED/i.test(m+' '+cs)?'timeout':(/\\b40[13]\\b|refus|safety|blocked|content.?policy/i.test(m+' '+cs)?'refused':'error');\n  const det=(code!=null?'status '+code+': ':'')+m;return {ok:false,kind,detail:det,msg:'FAIL-CLOSED: seat \"'+seat+'\" judge call failed ('+kind+'): '+det+RT};}";
assertOnce(pcCode, F_PC_CLS, 'Panel Check classify');
ops.push({ id: 'B1-PC-CLASSIFY', target: 'node', workflow: 'main', node: 'Panel Check', find: F_PC_CLS, replace: R_PC_CLS, count: 1 });

const F_PC_G4 = "  const empty=!j.error&&(Object.keys(j).length===0||(ch&&!(ch.message&&typeof ch.message.content==='string'&&ch.message.content.trim()))||(typeof j.data==='string'&&!j.data.trim())||(t0!=null&&!String(t0).trim()));\n  const st=(()=>{const e=j.error;const rc=(e&&typeof e==='object')?[e.httpCode,e.status,e.statusCode,e.code].find(x=>x!=null&&x!==''):null;const rn=Number(rc);return rc!=null&&Number.isInteger(rn)&&rn>=100&&rn<600?rn:null;})();";
const R_PC_G4 = "  const eObj=pickErr(j);const empty=!eObj&&(Object.keys(j).length===0||(ch&&!(ch.message&&typeof ch.message.content==='string'&&ch.message.content.trim()))||(typeof j.data==='string'&&!j.data.trim())||(t0!=null&&!String(t0).trim()));\n  const st=(()=>{const rc=(eObj&&typeof eObj==='object')?[eObj.httpCode,eObj.status,eObj.statusCode,eObj.code].find(x=>x!=null&&x!==''):null;const rn=rc==null?NaN:Number(rc);return rc!=null&&rc!==''&&Number.isInteger(rn)&&(rn===0||(rn>=100&&rn<600))?rn:null;})();";
assertOnce(pcCode, F_PC_G4, 'Panel Check g4');
ops.push({ id: 'B1-PC-G4-HTTP0', target: 'node', workflow: 'main', node: 'Panel Check', find: F_PC_G4, replace: R_PC_G4, count: 1 });

// B2. Shared Library LIB[2304] (envelope shared by Panel/Alternate/R2 Alternate Payloads) + LIB[2408] (Alternate/R2 Alternate Payloads)
const F_B2_2304 = " throw new Error('FAIL-CLOSED: seat \"'+seat+'\" returned an envelope this parser does not recognise. Top-level keys: ['+Object.keys(j||{}).join(',')+']. NO ROW IS WRITTEN.'+RT);}";
const R_B2_2304 = " {const c0=j&&Array.isArray(j.choices)?j.choices[0]:null;const ce=c0&&c0.error;if(ce){const rc=(ce&&typeof ce==='object')?[ce.httpCode,ce.status,ce.statusCode,ce.code].find(x=>x!=null&&x!==''):null;const et=(ce&&typeof ce==='object'&&ce.error_type)?String(ce.error_type)+': ':'';const mp=(ce&&typeof ce==='object'&&ce.metadata&&ce.metadata.provider_name)?' ['+ce.metadata.provider_name+']':'';const em=String((typeof ce==='string')?ce:((ce&&(ce.message||ce.description))||JSON.stringify(ce))).slice(0,300);throw new Error('FAIL-CLOSED: seat \"'+seat+'\" provider error'+(rc!=null&&rc!==''?' (status '+rc+')':'')+mp+': '+et+em+'. NO ROW IS WRITTEN.'+RT);}}\n throw new Error('FAIL-CLOSED: seat \"'+seat+'\" returned an envelope this parser does not recognise. Top-level keys: ['+Object.keys(j||{}).join(',')+']. NO ROW IS WRITTEN.'+RT);}";
assertOnce(lib.lines[2304], F_B2_2304, 'LIB[2304]');
ops.push({ id: 'B2-LIB-ENVELOPE', target: 'lib', lib_index: 2304, find: F_B2_2304, replace: R_B2_2304, count: 1 });

const F_B2_2408 = " try{if(!raw)throw new Error('no call output');if(raw.error){const e=raw.error;throw new Error('call failed: '+String((typeof e==='string')?e:((e&&(e.message||e.description))||JSON.stringify(e))).slice(0,200));}";
const R_B2_2408 = " try{if(!raw)throw new Error('no call output');const __ae=raw.error||(Array.isArray(raw.choices)&&raw.choices[0]&&raw.choices[0].error)||null;if(__ae){const rc=(__ae&&typeof __ae==='object')?[__ae.httpCode,__ae.status,__ae.statusCode,__ae.code].find(x=>x!=null&&x!==''):null;const et=(__ae&&typeof __ae==='object'&&__ae.error_type)?String(__ae.error_type)+': ':'';const mp=(__ae&&typeof __ae==='object'&&__ae.metadata&&__ae.metadata.provider_name)?'['+__ae.metadata.provider_name+'] ':'';throw new Error('call failed'+(rc!=null&&rc!==''?' (status '+rc+')':'')+': '+(mp+et+String((typeof __ae==='string')?__ae:((__ae&&(__ae.message||__ae.description))||JSON.stringify(__ae)))).slice(0,240));}";
assertOnce(lib.lines[2408], F_B2_2408, 'LIB[2408]');
ops.push({ id: 'B2-LIB-ALTPAY-ERR', target: 'lib', lib_index: 2408, find: F_B2_2408, replace: R_B2_2408, count: 1 });

// B3. MAP['Panel Payloads'].p[37] (g4Line: refused + httpCode: 0) and p[223] (reserve error check)
const ppP37 = lib.map['Panel Payloads'].p[37][0];
const F_B3_P37 = "if(why==='empty reply'||why==='error')ex.push(sb.http_status!=null?'HTTP status '+sb.http_status:'HTTP status not exposed by the node');";
const R_B3_P37 = "if(why==='empty reply'||why==='error'||why==='refused')ex.push(sb.http_status===0?'HTTP status 0 (transport/network failure)':sb.http_status!=null?'HTTP status '+sb.http_status:'HTTP status not exposed by the node');";
assertOnce(ppP37, F_B3_P37, 'MAP[Panel Payloads].p[37]');
ops.push({ id: 'B3-G4LINE-HTTP0', target: 'map_edit', key: 'Panel Payloads', p_index: 37, find: F_B3_P37, replace: R_B3_P37, count: 1 });

const ppP223 = lib.map['Panel Payloads'].p[223][0];
const F_B3_P223 = " if(isSub&&raw&&raw.error){const e=raw.error;throw new Error('FAIL-CLOSED: reserve seat \"'+jd.seat+'\" judge call failed: '+String((typeof e==='string')?e:((e&&(e.message||e.description))||JSON.stringify(e))).slice(0,300)+RT);}";
const R_B3_P223 = " {const __re=isSub&&raw&&(raw.error||(Array.isArray(raw.choices)&&raw.choices[0]&&raw.choices[0].error))||null;if(__re){const rc=(__re&&typeof __re==='object')?[__re.httpCode,__re.status,__re.statusCode,__re.code].find(x=>x!=null&&x!==''):null;const et=(__re&&typeof __re==='object'&&__re.error_type)?String(__re.error_type)+': ':'';throw new Error('FAIL-CLOSED: reserve seat \"'+jd.seat+'\" judge call failed'+(rc!=null&&rc!==''?' (status '+rc+')':'')+': '+(et+String((typeof __re==='string')?__re:((__re&&(__re.message||__re.description))||JSON.stringify(__re)))).slice(0,300)+RT);}}";
assertOnce(ppP223, F_B3_P223, 'MAP[Panel Payloads].p[223]');
ops.push({ id: 'B3-RES-ERR', target: 'map_edit', key: 'Panel Payloads', p_index: 223, find: F_B3_P223, replace: R_B3_P223, count: 1 });

// =================================================================================================
// PART C1 (Code Node Op via repack_lib): Init Seats passes optional shadow_dual_run flag (default false)
// =================================================================================================
const initCode = getNode(baseWf, 'Init Seats').parameters.jsCode;
const F_INIT_BOOL = "['posture','accept_probe'].forEach(k=>{if(b[k]!==undefined&&b[k]!==null&&typeof b[k]!=='boolean')fail(k+' must be true or false.');});";
const R_INIT_BOOL = "['posture','accept_probe','shadow_dual_run'].forEach(k=>{if(b[k]!==undefined&&b[k]!==null&&typeof b[k]!=='boolean')fail(k+' must be true or false.');});";
assertOnce(initCode, F_INIT_BOOL, 'Init Seats bool check');
ops.push({ id: 'C1-INIT-SHADOW-BOOL', target: 'node', workflow: 'main', node: 'Init Seats', find: F_INIT_BOOL, replace: R_INIT_BOOL, count: 1 });

const F_INIT_RET = "sd:new Date().toISOString().split('T')[0],t0:new Date().toISOString()}}];";
const R_INIT_RET = "...(b.shadow_dual_run===true?{shadow_dual_run:true}:{}),...(b.shadow_log_ok===true?{shadow_log_ok:true}:{}),...(typeof b.engine_service_url==='string'&&b.engine_service_url.trim()?{engine_service_url:b.engine_service_url.trim()}:{}),sd:new Date().toISOString().split('T')[0],t0:new Date().toISOString()}}];";
assertOnce(initCode, F_INIT_RET, 'Init Seats return shadow fields');
ops.push({ id: 'C1-INIT-SHADOW-OUT', target: 'node', workflow: 'main', node: 'Init Seats', find: F_INIT_RET, replace: R_INIT_RET, count: 1 });

// =================================================================================================
// PART E (Rev 4 Fixes 4.2-4.5; unused Rev 3 DeepSeek OpenRouter routing D1-D4 stripped cleanly)
// =================================================================================================

// Fix 4.2: pkgECL LIB[1868] + LIB[1875] -- exempt FORCED lines from collision DECIDES [L4] form
const F_E42_1868 = "const forced=/^\\s*FORCED\\b/i.test(L);";
const R_E42_1868 = "const forced=/^\\s*(?:[-\\u2022*]|\\d+[.)])?\\s*\\**\\s*FORCED\\b/i.test(L);";
assertOnce(lib.lines[1868], F_E42_1868, 'LIB[1868] forced');
ops.push({ id: 'E-42-ECL-FORCED-PAT', target: 'lib', lib_index: 1868, find: F_E42_1868, replace: R_E42_1868, count: 1 });

const F_E42_1875 = "const dec=dec504(L,g);if(!dec.ok)faults.push(dec.why); /* ASK 504 */if(!forced&&typeof PTS506!=='undefined'){const __p6=PTS506.line(L,ctx);if(__p6)faults.push(__p6);} /* ASK 506 */return {applies:true,forced,l1:s1,l2:s2,meaning,faults,dec,why:faults.length?faults.join(' | '):'layers counted: [L1] '+s1+(meaning?'; [L2] '+s2:'')+'; '+dec.why};}";
const R_E42_1875 = "const dec=forced?{ok:true,why:'FORCED line (no DECIDES [L4] form required)'}:dec504(L,g);if(!dec.ok)faults.push(dec.why); /* ASK 504 */if(!forced&&typeof PTS506!=='undefined'){const __p6=PTS506.line(L,ctx);if(__p6)faults.push(__p6);} /* ASK 506 */return {applies:true,forced,l1:s1,l2:s2,meaning,faults,dec,why:faults.length?faults.join(' | '):'layers counted: [L1] '+s1+(meaning?'; [L2] '+s2:'')+(forced?'':'; '+dec.why)};}";
assertOnce(lib.lines[1875], F_E42_1875, 'LIB[1875] dec504');
ops.push({ id: 'E-42-ECL-FORCED-EXEMPT', target: 'lib', lib_index: 1875, find: F_E42_1875, replace: R_E42_1875, count: 1 });

// Fix 4.3a: pkgGKV LIB[1448] -- stop GROUND scan before DEFENDER/CHALLENGER WORDS, WHY IT FAILS, DECIDES, ANSWER, RULE, LINE, STATEMENT delimiters
const F_E43_1448 = "const g=s.match(/GROUND\\s*:\\s*([\\s\\S]*)$/i);";
const R_E43_1448 = "const g=s.match(/GROUND\\s*:\\s*([\\s\\S]*?)(?=--\\s*(?:(?:DEFENDER|CHALLENGER)\\s+WORDS\\b|DECIDES\\b|POINT\\s*:|FROM\\s*:|MEETS\\s*:|WHY IT FAILS\\s*:|CARRIED BY\\s*:|FAILS\\s*:|ANSWER(?:\\s*\\[[^\\]]*\\])?\\s*:|RULE\\s*:|LINE\\s*:|STATEMENT\\s*:)|$)/i);";
assertOnce(lib.lines[1448], F_E43_1448, 'LIB[1448] pkgGKV');
ops.push({ id: 'E-43-GKV-BOUNDARIES', target: 'lib', lib_index: 1448, find: F_E43_1448, replace: R_E43_1448, count: 1 });

// Fix 4.3b (complement to LIB[1426] p.sid win): LIB[1822] pkgGSU __gsuKey matches RETRACTED: D<n> vs C<m>
const F_E43_1822 = "const m=u.match(/^(?:RESTATED\\s*:\\s*)?(?:FORCED(?:\\s*\\(\\s*Commitment\\s+\\d+\\s*\\))?\\s*:\\s*)?(D\\d+)\\s+vs\\.?\\s+(C\\d+)\\b/i);";
const R_E43_1822 = "const m=u.match(/^(?:RESTATED\\s*:\\s*)?(?:(?:FORCED(?:\\s*\\(\\s*Commitment\\s+\\d+\\s*\\))?|RETRACTED)\\s*:\\s*)?(D\\d+)\\s+vs\\.?\\s+(C\\d+)\\b/i);";
assertOnce(lib.lines[1822], F_E43_1822, 'LIB[1822] __gsuKey');
ops.push({ id: 'E-43-GSU-RETRACTED-KEY', target: 'lib', lib_index: 1822, find: F_E43_1822, replace: R_E43_1822, count: 1 });

// Fix 4.4: LIB[1488] sbApply2024 stand() AND twin LIB[1346] cureRecompute stand() -- recompute 2*n > L when L > 0 (never keep stale COLLAPSED)
const F_E44_1346 = "  if(n>=1)return (orig==='COLLAPSED'||orig==='PROP-DEPENDENT')?orig:'PROP-DEPENDENT';return unk.length?orig:'SELF-SUPPORTED';  };";
const R_E44_1346 = "  if(n>=1)return (typeof L==='number'&&L>0)?((2*n>L)?'COLLAPSED':'PROP-DEPENDENT'):((orig==='COLLAPSED'||orig==='PROP-DEPENDENT')?orig:'PROP-DEPENDENT');return unk.length?orig:'SELF-SUPPORTED';  };";
assertOnce(lib.lines[1346], F_E44_1346, 'LIB[1346] cureRecompute stand');
ops.push({ id: 'E-44-CURE-STAND', target: 'lib', lib_index: 1346, find: F_E44_1346, replace: R_E44_1346, count: 1 });

const F_E44_1488 = " const stand=(sd,k,orig)=>{const x=P.st[k];if(x&&/FORFEIT/.test(x.u))return orig;const n=c[sd];if(typeof n!=='number')return orig;if(n>=1)return (orig==='COLLAPSED'||orig==='PROP-DEPENDENT')?orig:'PROP-DEPENDENT';return unk.length?orig:'SELF-SUPPORTED';};";
const R_E44_1488 = " const stand=(sd,k,orig)=>{const x=P.st[k];if(x&&/FORFEIT/.test(x.u))return orig;const L=Lof(k),n=c[sd];if(typeof n!=='number')return orig;if(n>=1)return (typeof L==='number'&&L>0)?((2*n>L)?'COLLAPSED':'PROP-DEPENDENT'):((orig==='COLLAPSED'||orig==='PROP-DEPENDENT')?orig:'PROP-DEPENDENT');return unk.length?orig:'SELF-SUPPORTED';};";
assertOnce(lib.lines[1488], F_E44_1488, 'LIB[1488] sbApply2024 stand');
ops.push({ id: 'E-44-SB-STAND', target: 'lib', lib_index: 1488, find: F_E44_1488, replace: R_E44_1488, count: 1 });

// Fix 4.5: pkgA2R -- LIB[2409] put finish_reason before 300-char slice truncation + Second Alternate? skips finish_reason: length retries
const F_E45_2409 = "try{v=verdict(a.seat,env.text);}catch(e){throw new Error(String(e&&e.message||e)+' (finish_reason '+(env.finish||'none')+')');}";
const R_E45_2409 = "try{v=verdict(a.seat,env.text);}catch(e){throw new Error('FAIL-CLOSED: '+(env.finish?'finish_reason '+env.finish+'; ':'')+String(e&&e.message||e).replace(/^FAIL-CLOSED:\\s*/,''));}";
assertOnce(lib.lines[2409], F_E45_2409, 'LIB[2409] alt finish_reason');
ops.push({ id: 'E-45-ALTPAY-FINISH-POS', target: 'lib', lib_index: 2409, find: F_E45_2409, replace: R_E45_2409, count: 1 });

const saCode = getNode(baseWf, 'Second Alternate?').parameters.jsCode;
const F_E45_SA = "a2r.retry=[...new Set(T.filter(x=>x.result==='NOT SEATED'&&!filled.has(x.removed_seat)&&/returned content null|returned no JSON object|JSON did not parse/.test(x.why)&&T.filter(y=>y.api_model===x.api_model).length===1).map(x=>x.api_model))];";
const R_E45_SA = "a2r.retry=[...new Set(T.filter(x=>x.result==='NOT SEATED'&&!filled.has(x.removed_seat)&&/returned content null|returned no JSON object|JSON did not parse/.test(String(x.why||''))&&!/\\bfinish_reason\\s*:?\\s*(?:length|max_tokens|model_context_window_exceeded)\\b|\\(finish_reason\\s+l$/i.test(String(x.why||''))&&!/^(?:length|max_tokens|model_context_window_exceeded)$/i.test(String(x.finish_reason||''))&&T.filter(y=>y.api_model===x.api_model).length===1).map(x=>x.api_model))];";
assertOnce(saCode, F_E45_SA, 'Second Alternate? a2r.retry');
ops.push({ id: 'E-45-A2R-NO-LENGTH-RETRY', target: 'node', workflow: 'main', node: 'Second Alternate?', find: F_E45_SA, replace: R_E45_SA, count: 1 });

// =================================================================================================
// PART F: Rev 6 Fixes 6.1-6.6 (Run 43279 + Child 43289 surgical fixes)
// =================================================================================================

// Fix 6.1: pkgGCC LIB[3472] -- match v64/v65 AUDIT ASSUMPTION UNCURED lines in drv_uncured offset
const F_61_3472 = "/^\\[AUDIT v(?:4\\d|51): .*counted in drv_uncured/";
const R_61_3472 = "/^\\[AUDIT v(?:4\\d|51|6[45]): .*counted in drv_uncured/";
assertOnce(lib.lines[3472], F_61_3472, 'LIB[3472] Fix 6.1');
ops.push({ id: 'F-61-PKG-GCC-V64-V65', target: 'lib', lib_index: 3472, find: F_61_3472, replace: R_61_3472, count: 1 });

// Fix 6.2: acx531Cure LIB[3563] -- strip [L1]..[L4] inline layer tags & check 4+ contiguous KJV words inside KEEP quotes
const F_62_3563 = "const hit=qs.find(q=>{const n=acx531Norm(q);return n.split(' ').length>=4&&V.includes(' '+n+' ');});";
const R_62_3563 = "const hit=qs.find(q=>{const ws=acx531Norm(String(q).replace(/\\[L[1-4]\\]/gi,' ')).split(' ').filter(Boolean);for(let i=0;i<=ws.length-4;i++){if(V.includes(' '+ws.slice(i,i+4).join(' ')+' '))return true;}return false;});";
assertOnce(lib.lines[3563], F_62_3563, 'LIB[3563] Fix 6.2');
ops.push({ id: 'F-62-ACX-KEEP-4WORD', target: 'lib', lib_index: 3563, find: F_62_3563, replace: R_62_3563, count: 1 });

// Fix 6.3: P.FORCED quoteAt LIB[256] -- when next is omitted on FAILS:/cure lines, stop closing quote before (Commitment N) / [,.;] / because / $ with even inner-quote parity
const F_63_256 = "let sep=-1;if(next){const k=body.search(new RegExp('\\\\s'+SEP+'\\\\s*'+next+'\\\\b','i'));if(k>=0)sep=k;}if(sep<0)sep=body.search(new RegExp('\\\\s'+SEP+'\\\\s'));const seg=sep<0?body:body.slice(0,sep);const close=Math.max(seg.lastIndexOf('\"'),seg.lastIndexOf('\\u201d'),m[1]===\"'\"?seg.lastIndexOf(\"'\"):-1);";
const R_63_256 = "let sep=-1;if(next){const k=body.search(new RegExp('\\\\s'+SEP+'\\\\s*'+next+'\\\\b','i'));if(k>=0)sep=k;}if(sep<0)sep=body.search(new RegExp('\\\\s'+SEP+'\\\\s'));const seg=sep<0?body:body.slice(0,sep);let close=-1;if(!next){const re=m[1]===\"'\"?/'/g:/[\"\\u201d]/g;const qRe=m[1]===\"'\"?/'/g:/[\"\\u201c\\u201d]/g;const bnd=/^(?:\\s*\\(\\s*Commitment\\s+\\d+\\s*\\))?\\s*(?:[,.;]|because\\b|$)/i;let mm;while((mm=re.exec(seg))){const i=mm.index;if(!bnd.test(seg.slice(i+1)))continue;if((seg.slice(0,i).match(qRe)||[]).length%2===0){close=i;break;}}}if(close<0)close=Math.max(seg.lastIndexOf('\"'),seg.lastIndexOf('\\u201d'),m[1]===\"'\"?seg.lastIndexOf(\"'\"):-1);";
assertOnce(lib.lines[256], F_63_256, 'LIB[256] Fix 6.3');
ops.push({ id: 'F-63-QUOTEAT-BOUND', target: 'lib', lib_index: 256, find: F_63_256, replace: R_63_256, count: 1 });

// Fix 6.4a: cureRecompute LIB[1358] -- coalesce stale Premise/Link sub-lines when resetting CONCEDED LINKS to 0 or updating to counted/spared header
const F_64_1358 = "const y=P.cn[lab[sd]];const yc=y?(ri5Fd2024(y.raw,'CONCEDED','n')!=null?ri5Fd2024(y.raw,'CONCEDED','n'):(y.u.match(/^(?:CHALLENGER CONCEDED LINKS|CONCEDED LINKS)\\s*:\\s*(\\d+)/)||[])[1]):null; /* pkgRI5C */if(y&&(cnew[sd]||(yc!=null&&+yc!==c[sd])))rp.push([y.raw,lab[sd]+': '+c[sd]+' -- '+why+(cnew[sd]&&cnew[sd].from?' -- '+cnew[sd].from.replace(/^\\s*\\d+\\s*(?:--|—|-|:)?\\s*/,''):(c[sd]>0?__crg(sd,y,c[sd],yc):''))+'.']);}";
const R_64_1358 = "const y=P.cn[lab[sd]];const yc=y?(ri5Fd2024(y.raw,'CONCEDED','n')!=null?ri5Fd2024(y.raw,'CONCEDED','n'):(y.u.match(/^(?:CHALLENGER CONCEDED LINKS|CONCEDED LINKS)\\s*:\\s*(\\d+)/)||[])[1]):null; /* pkgRI5C */if(y&&(cnew[sd]||(yc!=null&&+yc!==c[sd]))){const __ny=lab[sd]+': '+c[sd]+' -- '+why+(cnew[sd]&&cnew[sd].from?' -- '+cnew[sd].from.replace(/^\\s*\\d+\\s*(?:--|—|-|:)?\\s*/,''):(c[sd]>0?__crg(sd,y,c[sd],yc):''))+'.';const __ls=String(text||'').split('\\n'),__hi=__ls.indexOf(y.raw),__sub=[];if(__hi>=0){for(let __j=__hi+1;__j<__ls.length&&__j<__hi+15;__j++){if(!/^\\s*(?:[-\\u2022>]\\s*|\\d+[.)]\\s+)?[*_\`]*\\s*(?:Premises?|Links?)\\s+\\d+\\s*:/i.test(__ls[__j]))break;__sub.push(__ls[__j]);}}const __pg1=typeof psGrades==='function'?psGrades(__ny):null;const __drp=__sub.length&&(c[sd]===0||(__pg1&&((__pg1.n!=null&&Object.values(__pg1.g).filter(v=>v==='COUNTED').length===__pg1.n)||__sub.some(sl=>{const sm=sl.match(/\\b(?:Premise|Link)\\s+(\\d+)\\b/i);return sm&&__pg1.g&&(__pg1.g[sm[1]]==='SPARED'||__pg1.g[sm[1]]==='SUPPORTED'||__pg1.g[sm[1]]==='VOID');}))));rp.push([__drp?[y.raw].concat(__sub).join('\\n'):y.raw,__ny]);}}";
assertOnce(lib.lines[1358], F_64_1358, 'LIB[1358] Fix 6.4a');
ops.push({ id: 'F-64-CUREREC-CL-BLOCK', target: 'lib', lib_index: 1358, find: F_64_1358, replace: R_64_1358, count: 1 });

// Fix 6.4b: cureRecompute LIB[1359] -- update CLAUSE k= even when tag stays unchanged
const F_64_1359 = "if(!held&&P.clause&&!new RegExp('^CLAUSE\\\\s*:\\\\s*'+tag+'\\\\b').test(P.clause.u))rp.push([P.clause.raw,P.clause.raw.replace(/^(\\s*[*_]*CLAUSE[*_]*\\s*:\\s*[*_]*)(?:[A-Z]+-\\d)?/i,'$1'+tag+' ').replace(/\\bk\\s*=\\s*\\d+/i,'k='+k)]);";
const R_64_1359 = "if(!held&&P.clause){const __ck=(P.clause.u.match(/\\bk\\s*=\\s*(\\d+)/i)||[])[1];if(!new RegExp('^CLAUSE\\\\s*:\\\\s*'+tag+'\\\\b').test(P.clause.u)||(__ck!=null&&+__ck!==k))rp.push([P.clause.raw,P.clause.raw.replace(/^(\\s*[*_]*CLAUSE[*_]*\\s*:\\s*[*_]*)(?:[A-Z]+-\\d)?/i,'$1'+tag+' ').replace(/\\bk\\s*=\\s*\\d+/i,'k='+k)]);}";
assertOnce(lib.lines[1359], F_64_1359, 'LIB[1359] Fix 6.4b');
ops.push({ id: 'F-64-CUREREC-CLAUSE-K', target: 'lib', lib_index: 1359, find: F_64_1359, replace: R_64_1359, count: 1 });

// Fix 6.4c: sbApply2024 LIB[1405] & LIB[1410] -- run non-forced_add before forced_add; skip forced_add if a FORCED line for lk already stands
const F_64_1405 = "const ch=(its||[]).filter(x=>x&&x.ans==='CHANGE');const items=[];const map=new Map();let resTo=null;";
const R_64_1405 = "const __ch0=(its||[]).filter(x=>x&&x.ans==='CHANGE');const ch=[...__ch0.filter(x=>!x.forced_add),...__ch0.filter(x=>x.forced_add)];const items=[];const map=new Map();let resTo=null;";
assertOnce(lib.lines[1405], F_64_1405, 'LIB[1405] Fix 6.4c');
ops.push({ id: 'F-64-SB-ORDER-FORCED', target: 'lib', lib_index: 1405, find: F_64_1405, replace: R_64_1405, count: 1 });

const F_64_1410 = "const c0=cur(o);if(nrm(c0).includes(nrm(toF)))continue;const pre=(String(o).match(/^\\s*(?:[-\\u2022]\\s+|\\d+[.)]\\s+)?/)||[''])[0];const p=map.get(o);map.set(o,{sid:p?p.sid:x.sid,to:c0+'\\n'+pre+toF,over:p?p.over:[],forced:((p&&p.forced)||[]).concat(x.sid)});continue;}";
const R_64_1410 = "const __fPr=s=>{const m=nrm(s).match(/^\\s*(?:[-\\u2022]|\\d+[.)])?\\s*FORCED(?:\\s*\\(\\s*Commitment\\s+\\d+\\s*\\))?\\s*:\\s*(D\\d+)\\s+VS\\.?\\s+(C\\d+)\\b/i);return m?(m[1]+' VS '+m[2]).toUpperCase():null;};const __hasF=lk&&lines.some(l=>String(cur(l)).split('\\n').some(s=>__fPr(s)===lk));if(__hasF){if(o&&!nrm(cur(o)).includes(nrm(toF))){const p=map.get(o);if(p)map.set(o,{...p,forced:((p&&p.forced)||[]).concat(x.sid)});}continue;}const c0=cur(o);if(nrm(c0).includes(nrm(toF)))continue;const pre=(String(o).match(/^\\s*(?:[-\\u2022]\\s+|\\d+[.)]\\s+)?/)||[''])[0];const p=map.get(o);map.set(o,{sid:p?p.sid:x.sid,to:c0+'\\n'+pre+toF,over:p?p.over:[],forced:((p&&p.forced)||[]).concat(x.sid)});continue;}";
assertOnce(lib.lines[1410], F_64_1410, 'LIB[1410] Fix 6.4c');
ops.push({ id: 'F-64-SB-DEDUP-FORCED-ADD', target: 'lib', lib_index: 1410, find: F_64_1410, replace: R_64_1410, count: 1 });

// Fix 6.4d: sbApply2024 LIB[1451] -- declare dropIdx Set and make build(M) honor dropIdx / dropLine
const F_64_1451 = "const build=M=>text.split('\\n').map(l=>M.has(l)?M.get(l).to:l).join('\\n');";
const R_64_1451 = "const __dropIdx=new Set();const build=M=>text.split('\\n').flatMap((l,__i)=>{if(__dropIdx.has(__i))return [];if(!M.has(l))return [l];const __v=M.get(l);return __v.dropLine?[]:[__v.to];}).join('\\n');";
assertOnce(lib.lines[1451], F_64_1451, 'LIB[1451] Fix 6.4d');
ops.push({ id: 'F-64-SB-BUILD-DROP', target: 'lib', lib_index: 1451, find: F_64_1451, replace: R_64_1451, count: 1 });

// Fix 6.4e: sbApply2024 LIB[1470..1477] -- (1) extend pkgRCD to P<n> when unique collision link matches; (2) retract orphan FORCED on non-broken link; (3) dedup duplicate FORCED pairs; (4) auto-spare CONCEDED LINKS Commitment 5 premise on MISSES->MEETS; (5) strip stale CONCEDED LINKS sub-lines; (6) sync RULING APPLIED: ...; so <GRADE> tail
const F_64_1470_SEG = lib.lines.slice(1470, 1478).join('\n');
const __r1470 = [
  "   const __rk=s=>U(s).replace(/[*_`]+/g,'').replace(/\\s+VS\\.?\\s+/,' VS ').trim();const __CG=/^(DEFENDER LINK BROKEN|CHALLENGER LINK BROKEN|UNDERDETERMINED)$/;const __pCols0=rcLines(text).col,__pCols1=rcLines(build(map)).col;",
  "   const __ptSet=new Map();for(const z of __pCols0){const pm=String(z.raw||'').match(/--\\s*POINT\\s*:\\s*P(\\d+)\\b/i);if(pm){const pk='P'+pm[1];if(!__ptSet.has(pk))__ptSet.set(pk,new Set());__ptSet.get(pk).add(__rk(z.link));}}const __ptMap=new Map();for(const [pk,s0] of __ptSet){if(s0.size===1)__ptMap.set(pk,[...s0][0]);}",
  "   const __g0=new Map(__pCols0.map(z=>[__rk(z.link),z.grade])),__g1=new Map(__pCols1.map(z=>[__rk(z.link),z.grade]));",
  "   for(const l of lines){if(map.has(l))continue;let r;try{r=__RL.readLine(String(l).trim());}catch(e){r=null;}if(!r||r.form!=='RULING'||!r.f||r.f.restated)continue;",
  "    const __sbj=String(r.f.subject||'').replace(/[*_`]+/g,'').trim();const sm=__sbj.match(/^(D\\d+)\\s+vs\\.?\\s+(C\\d+)$/i);const __pm=!sm&&__sbj.match(/^P(\\d+)$/i);const lk=sm?__rk(sm[1]+' VS '+sm[2]):(__pm?__ptMap.get('P'+__pm[1])||null:null);if(!lk)continue;",
  "    const cg=U(String(r.f.grade||'').replace(/[*_`]+/g,'').replace(/\\s+/g,' ').trim()).replace(/\\s*\\(.*$/,'');if(!__CG.test(cg))continue;",
  "    const a=__g0.get(lk),b=__g1.get(lk);if(!a||!b||a===b||cg!==a||!__CG.test(b))continue;if([...map.values()].some(c=>nrm(c.to)===nrm(l)))continue;",
  "    const k=U(l).lastIndexOf(cg);if(k<0)continue;const sids=[...new Set([...map].filter(([o,c])=>__rk(c.to).includes(lk)||(__pm&&__rk(o).includes(lk))).map(([o,c])=>c.sid))];const __lb=sm?(sm[1]+' vs '+sm[2]):lk.replace(' VS ',' vs ');",
  "    map.set(l,{sid:'RULING (derived)',to:l.slice(0,k)+b+' (derived by the engine from the collision grade of '+__lb+' after the change of '+(sids.join(', ')||'the send-back')+'; pkgRCD, as W3 2362)'+l.slice(k+cg.length),over:[],derived:true});}",
  "   // 6.4e-2 & 6.4e-3: retract orphan FORCED lines on non-broken collisions & deduplicate identical/duplicate FORCED pair lines",
  "   const __fPr2=s=>{const m=nrm(s).match(/^\\s*(?:[-\\u2022]|\\d+[.)])?\\s*FORCED(?:\\s*\\(\\s*Commitment\\s+\\d+\\s*\\))?\\s*:\\s*(D\\d+)\\s+VS\\.?\\s+(C\\d+)\\b/i);return m?(m[1]+' VS '+m[2]).toUpperCase():null;};",
  "   const __seenFP=new Set();for(let __i=0;__i<lines.length;__i++){const __l=lines[__i];const __cur=map.has(__l)?map.get(__l):null;if(__cur&&__cur.dropLine)continue;const __txt=__cur?__cur.to:__l;const __fp=__fPr2(__txt);if(!__fp)continue;",
  "    if(!__cur&&/LINK BROKEN$/.test(String(__g0.get(__fp)||''))&&__pCols1.some(z=>__rk(z.link)===__fp&&!/LINK BROKEN$/.test(String(z.grade||'')))&&!__pCols1.some(z=>__rk(z.link)===__fp&&/LINK BROKEN$/.test(String(z.grade||'')))){__dropIdx.add(__i);continue;}",
  "    if(__seenFP.has(__fp)){__dropIdx.add(__i);continue;}__seenFP.add(__fp);}",
  "   // 6.4e-4: auto-spare untouched Commitment 5 premise whose cited ANSWER CHECK verse moved MISSES/FAILS -> MEETS cleanly",
  "   const __acP=l=>{const __u=nrm(l).replace(/^(?:[-\\u2022]\\s*)?/,'');const m=__u.match(/^ANSWER CHECK\\s*:\\s*(.+?)\\s+--\\s*\\[((?:CR|DR)[1-4][^\\]]*)\\][\\s\\S]*--\\s*(MEETS|MISSES|FAILS)\\b/);if(!m)return null;const vm=m[1].match(/^((?:[1-3]\\s+)?(?:Song of Solomon|[A-Z][a-z]+))\\s+(\\d+:\\d+)/);const sd=/CR/i.test(m[2])?'DEFENDER':'CHALLENGER';return vm?{v:vm[1].replace(/\\s+/g,' ')+' '+vm[2],sd,g:m[3]}:null;};",
  "   const __mvM={DEFENDER:new Map(),CHALLENGER:new Map()},__badV={DEFENDER:new Set(),CHALLENGER:new Set()};",
  "   for(const [__o,__c] of map){const a0=__acP(__o),a1=__acP(__c.to);if(a0&&a1&&(a0.g==='MISSES'||a0.g==='FAILS')&&a1.g==='MEETS')__mvM[a1.sd].set(a1.v,(__mvM[a1.sd].get(a1.v)||[]).concat(__c.sid));}",
  "   const __bLines=build(map).split('\\n');for(const __bl of __bLines){const __a=__acP(__bl);if(__a&&(__a.g==='MISSES'||__a.g==='FAILS')&&!/UNPROVEN\\s+press/i.test(__bl))__badV[__a.sd].add(__a.v);}",
  "   const __pCols2=rcLines(__bLines.join('\\n')).col;",
  "   const __vAll=s=>[...String(s||'').matchAll(/\\b((?:[1-3]\\s+)?(?:Song of Solomon|[A-Z][a-z]+))\\s+(\\d+:\\d+)\\b/g)].map(m=>m[1].replace(/\\s+/g,' ')+' '+m[2]);",
  "   for(const [__sd,__hdrRe] of [['DEFENDER',/^\\s*(?:[-\\u2022>]\\s*)?\\**\\s*CONCEDED LINKS\\**\\s*:\\s*(\\d+)?/i],['CHALLENGER',/^\\s*(?:[-\\u2022>]\\s*)?\\**\\s*CHALLENGER CONCEDED LINKS\\**\\s*:\\s*(\\d+)?/i]]){",
  "    if(!__mvM[__sd].size)continue;const __hi=lines.findIndex(l=>__hdrRe.test(nrm(l)));if(__hi<0||map.has(lines[__hi]))continue;",
  "    const __bCols=__pCols2.filter(z=>z.grade===__sd+' LINK BROKEN');const __subL=[];",
  "    for(let __j=__hi+1;__j<lines.length&&__j<__hi+15;__j++){if(__dropIdx.has(__j)||!/^\\s*(?:[-\\u2022>]\\s*|\\d+[.)]\\s+)?[*_\`]*\\s*(?:Premises?|Links?)\\s+\\d+\\s*:/i.test(lines[__j]))break;__subL.push({i:__j,l:lines[__j]});}",
  "    const __sp=[],__spSids=new Set(),__spVs=new Set();",
  "    for(const __sb of __subL){if(map.has(__sb.l))continue;const __sm=nrm(__sb.l).match(/^Premise\\s+(\\d+)\\s*:\\s*UNEXHIBITED\\b([\\s\\S]*)/i);if(!__sm)continue;const __p=+__sm[1],__bd=__sm[2];if(!/(?:Commitment\\s+5|left\\s+unanswered)/i.test(__bd))continue;const __vs=__vAll(__bd.split(/\\s+--\\s+/)[0]);if(!__vs.length)continue;",
  "     if(!__vs.every(v=>__mvM[__sd].has(v)&&!__badV[__sd].has(v)))continue;",
  "     const __pfx=__sd==='DEFENDER'?'D':'C';const __brkHit=__bCols.some(z=>new RegExp('^'+__pfx+__p+'\\\\b','i').test(z.link)||__vs.some(v=>String(z.raw||'').slice(0,120).includes(v)));if(__brkHit)continue;",
  "     __sp.push(__p);__vs.forEach(v=>{__spVs.add(v);(__mvM[__sd].get(v)||[]).forEach(s=>__spSids.add(s));});",
  "     const __mvList=[...new Set(__spSids)].join(', ')||'send-back';map.set(__sb.l,{sid:__mvList,to:__sb.l.replace(/UNEXHIBITED\\s*\\([^)]*\\)/i,'SPARED (Commitment 5; '+__vs.join(', ')+' ANSWER CHECK moved to MEETS after '+__mvList+')'),over:[],derived:true});}",
  "    if(__sp.length){const __hl=lines[__hi],__blk=[__hl].concat(__subL.map(x=>map.has(x.l)?map.get(x.l).to:x.l)).join('\\n'),__pg=typeof psGrades==='function'?psGrades(__blk):null;const __curCnt=__pg&&__pg.n!=null?__pg.n:((nrm(__hl).match(__hdrRe)||[])[1]!=null?+(nrm(__hl).match(__hdrRe)[1]):__sp.length);const __newCnt=Math.max(0,__curCnt-__sp.length);",
  "     const __rem=[],__spr=[];if(__pg&&__pg.g){for(const [__k,__v] of Object.entries(__pg.g).sort((a,b)=>+a[0]-+b[0])){if(__sp.includes(+__k))__spr.push(+__k);else if(__v==='COUNTED')__rem.push(+__k);else __spr.push(+__k);}}else __spr.push(...__sp);",
  "     __sp.forEach(p=>{if(!__spr.includes(p))__spr.push(p);});__spr.sort((a,b)=>a-b);",
  "     const __pfxL=__sd==='DEFENDER'?'CONCEDED LINKS':'CHALLENGER CONCEDED LINKS';const __sdList=[...__spSids].join(', ')||'send-back';",
  "     map.set(__hl,{sid:__sdList,to:__pfxL+': '+__newCnt+' -- '+(__rem.length?'Counted '+__rem.join(', '):'none counted')+(__spr.length?'; spared '+__spr.join(', '):'')+' -- derived after '+__sdList+' moved '+[...__spVs].join(', ')+' to MEETS.',over:[],derived:true,autoSpared:true});",
  "     for(const __p of __sp){const __rrx=new RegExp('^\\\\s*(?:[-\\\\u2022]|\\\\d+[.)])?\\\\s*[*_\`]*RULING\\\\s*(?:--|\\\\u2014|\\\\u2013|:)\\\\s*'+(__sd==='DEFENDER'?'Defender':'Challenger')+'\\\\s+premise\\\\s+'+__p+'\\\\b','i');const __rl=lines.find(l=>!map.has(l)&&__rrx.test(nrm(l))&&/\\bUNEXHIBITED\\b/i.test(l));if(__rl)map.set(__rl,{sid:__sdList,to:__rl.replace(/\\bUNEXHIBITED\\b/i,'SPARED (Commitment 5; moved to MEETS after '+__sdList+')'),over:[],derived:true});}}}",
  "   // 6.4e-5: strip stale untouched Premise/Link sub-lines directly below rewritten CONCEDED LINKS headers",
  "   for(let __hi=0;__hi<lines.length;__hi++){const __hl=lines[__hi];if(!map.has(__hl))continue;const __hz=map.get(__hl);if(__hz.dropLine||__hz.autoSpared)continue;if(!/^\\s*(?:[-\\u2022>]\\s*)?\\**\\s*(?:DEFENDER\\s+|CHALLENGER\\s+)?CONCEDED LINKS\\**\\s*:/i.test(nrm(__hl)))continue;",
  "    const __nt=nrm(__hz.to),__nm=(__nt.match(/^(?:CHALLENGER CONCEDED LINKS|CONCEDED LINKS)\\s*:\\s*(\\d+)/i)||[])[1];const __nCnt=__nm!=null?+__nm:null;const __pg=typeof psGrades==='function'?psGrades(__hz.to):null;const __cntG=__pg&&__pg.g?Object.values(__pg.g).filter(v=>v==='COUNTED').length:0;",
  "    for(let __j=__hi+1;__j<lines.length&&__j<__hi+15;__j++){if(__dropIdx.has(__j))continue;const __sl=lines[__j];if(!/^\\s*(?:[-\\u2022>]\\s*|\\d+[.)]\\s+)?[*_\`]*\\s*(?:Premises?|Links?)\\s+\\d+\\s*:/i.test(__sl))break;if(map.has(__sl))continue;",
  "     const __sm=__sl.match(/\\b(?:Premise|Link)\\s+(\\d+)\\b/i);const __spn=__sm?__sm[1]:null;const __badSub=/\\b(?:UNEXHIBITED|CONCEDED|WITHDRAWN)\\b/i.test(__sl);",
  "     const __drop=(__nCnt===0)||(__badSub&&__pg&&((__nCnt!=null&&__cntG===__nCnt)||(__spn&&__pg.g&&(__pg.g[__spn]||'').toUpperCase()!=='COUNTED')));if(__drop)__dropIdx.add(__j);}}",
  "   // 6.4e-6: sync APPLIED: ...; so <OLD_GRADE>... directly under single-line edited RULING headers",
  "   for(let __ri=0;__ri<lines.length;__ri++){const __rl=lines[__ri];if(!map.has(__rl))continue;const __rz=map.get(__rl);if(__rz.dropLine||/\\nAPPLIED\\s*:/i.test(__rz.to))continue;if(!/^\\s*(?:[-\\u2022]|\\d+[.)])?\\s*[*_\`]*RULING\\s*(?:--|—|–|:)/i.test(nrm(__rl)))continue;",
  "    const __first=String(__rz.to).split('\\n')[0];const __pts=__first.split(/\\s+(?:--|\\u2014|\\u2013)\\s+/);if(__pts.length<2)continue;const __gt=__pts[__pts.length-1].replace(/\\s*\\(derived by the engine[^)]*\\)\\s*/gi,' ').replace(/\\s+/g,' ').trim().replace(/\\.$/,'');",
  "    if(!/^(?:MEETS|MISSES|FAILS|SPARED|SUPPORTED|VOID|UNEXHIBITED|CONCEDED|WITHDRAWN|DEFENDER LINK BROKEN|CHALLENGER LINK BROKEN|UNDERDETERMINED|STANDS)\\b/i.test(__gt))continue;",
  "    for(let __j=__ri+1;__j<lines.length&&__j<=__ri+8;__j++){const __al=lines[__j];if(!__al.trim()||/^\\s*(?:[-\\u2022]|\\d+[.)])?\\s*[*_\`]*RULING\\b/i.test(nrm(__al))||/^\\[AUDIT\\b/.test(__al))break;",
  "     if(!map.has(__al)&&/^\\s*APPLIED\\s*:/i.test(nrm(__al))){const __nw=__al.replace(/;\\s*so\\s+(?:UNEXHIBITED|CONCEDED|WITHDRAWN|VOID|SPARED|SUPPORTED|DEFENDER LINK BROKEN|CHALLENGER LINK BROKEN|UNDERDETERMINED|STANDS)\\b[^.]*\\.?$/i,'; so '+__gt+'.');if(__nw!==__al)map.set(__al,{sid:__rz.sid,to:__nw,over:[],derived:true});break;}}}}"
].join('\n');
assertOnce(lib.lines.slice(1470, 1478).join('\n'), F_64_1470_SEG, 'LIB[1470-1477] Fix 6.4e');
// Apply op per LIB[1470..1477] line cleanly: replace 1470..1476 with '' and 1477 with __r1470
ops.push({ id: 'F-64-SB-1470-CLEAR', target: 'lib', lib_index: 1470, find: lib.lines[1470], replace: '', count: 1 });
ops.push({ id: 'F-64-SB-1471-CLEAR', target: 'lib', lib_index: 1471, find: lib.lines[1471], replace: '', count: 1 });
ops.push({ id: 'F-64-SB-1472-CLEAR', target: 'lib', lib_index: 1472, find: lib.lines[1472], replace: '', count: 1 });
ops.push({ id: 'F-64-SB-1473-CLEAR', target: 'lib', lib_index: 1473, find: lib.lines[1473], replace: '', count: 1 });
ops.push({ id: 'F-64-SB-1474-CLEAR', target: 'lib', lib_index: 1474, find: lib.lines[1474], replace: '', count: 1 });
ops.push({ id: 'F-64-SB-1475-CLEAR', target: 'lib', lib_index: 1475, find: lib.lines[1475], replace: '', count: 1 });
ops.push({ id: 'F-64-SB-1476-CLEAR', target: 'lib', lib_index: 1476, find: lib.lines[1476], replace: '', count: 1 });
ops.push({ id: 'F-64-SB-RCD-AND-CLEANUP', target: 'lib', lib_index: 1477, find: lib.lines[1477], replace: __r1470, count: 1 });

// Fix 6.4f: sbApply2024 LIB[1493..1497] -- mid-gate RESULT DIFFERS shift, index-aware block/dedup rp, derived RESULT emit, CLAUSE k= sync
const F_64_1493 = "let __rsOK=false;  if(resTo&&res){const rw=(ri5Res2024(resTo.to,null)||U(resTo.to).match(/^RESULT\\s*:\\s*(DEFENDER WINS|CHALLENGER WINS|UNDERDETERMINED)/)||[])[1]||null; /* pkgRI5B */if(rw!==res)items.push({sid:resTo.sid,kind:'RESULT DIFFERS',why:'the judge wrote '+(rw?'RESULT: '+rw:'a RESULT line the engine cannot read')+'; the result derived from its corrected lines is '+res,to:resTo.to});else __rsOK=true;}";
const R_64_1493 = "let __rsOK=false,__rsShift=false;  if(resTo&&res){const rw=(ri5Res2024(resTo.to,null)||U(resTo.to).match(/^RESULT\\s*:\\s*(DEFENDER WINS|CHALLENGER WINS|UNDERDETERMINED)/)||[])[1]||null; /* pkgRI5B */if(rw!==res){const __isG=(resTo.rule==='E-GATE'||/^G\\d+$/i.test(String(resTo.sid||'')))&&rw&&ch.some(z=>z.sid!==resTo.sid&&(z.rule==='E-GATE'||/^G\\d+$/i.test(String(z.sid||''))));const __ng=(its||[]).filter(z=>z&&z.rule!=='E-GATE'&&!/^G\\d+$/i.test(String(z.sid||'')));const __preG=(__isG&&__ng.length)?sbApply2024(seat,raw,F,__ng,RD):null;const __preW=__isG?((__preG&&__preG.result)||rd386({verdict:word,cst:F.challenge_standing,dst:F.defense_standing,cd:cnt.DEFENDER,cc:cnt.CHALLENGER,col:ap399(rcLines(text).col.concat(P.ls||[]),__R399).concat(Array.from({length:__cecX.CHALLENGER||0},()=>({link:'CLOSE-CONTRADICTION (no collision line names it)',grade:'CHALLENGER LINK BROKEN'}))),retracted:__R399,key:P.key?P.key.raw:null}).word):null;if(__preW&&__preW!==res&&rw===__preW){__rsShift=true;}else items.push({sid:resTo.sid,kind:'RESULT DIFFERS',why:'the judge wrote '+(rw?'RESULT: '+rw:'a RESULT line the engine cannot read')+'; the result derived from its corrected lines is '+res,to:resTo.to});}else __rsOK=true;}";
assertOnce(lib.lines[1493], F_64_1493, 'LIB[1493] Fix 6.4f');
ops.push({ id: 'F-64-SB-RES-SHIFT', target: 'lib', lib_index: 1493, find: F_64_1493, replace: R_64_1493, count: 1 });

const F_64_1494 = "const sids=[...new Set([...map.values()].flatMap(z=>[z.sid].concat(z.forced||[])).concat(__rsOK?[resTo.sid]:[]))];const why='derived after the send-back from the judge\\'s own changed lines ('+(sids.length?sids.join(', '):'none applied')+(trig.length?'; '+trig.join('; '):'')+')';";
const R_64_1494 = "const sids=[...new Set([...map.values()].flatMap(z=>[z.sid].concat(z.forced||[])).concat((__rsOK||__rsShift)?[resTo.sid]:[]))];const why='derived after the send-back from the judge\\'s own changed lines ('+(sids.length?sids.join(', '):'none applied')+(trig.length?'; '+trig.join('; '):'')+')';";
assertOnce(lib.lines[1494], F_64_1494, 'LIB[1494] Fix 6.4f');
ops.push({ id: 'F-64-SB-SIDS-RSSHIFT', target: 'lib', lib_index: 1494, find: F_64_1494, replace: R_64_1494, count: 1 });

const F_64_1495 = "const rp=[];for(const [o,z] of map){const k=Math.max(1,text.split(o).length-1);for(let i=0;i<k;i++)rp.push([o,z.to,z.sid]);}";
const R_64_1495 = "const rp=[];{const __dIdx=new Set(),__dStr=new Set();for(let __i=0;__i<lines.length;__i++){if(__dIdx.has(__i))continue;const __l=lines[__i],__hasNxt=(__i+1<lines.length&&__dropIdx.has(__i+1));if(!map.has(__l)&&!__hasNxt)continue;if(__hasNxt){let __j=__i+1;while(__j+1<lines.length&&__dropIdx.has(__j+1))__j++;const __oldB=lines.slice(__i,__j+1).join('\\n'),__newB=map.has(__l)?map.get(__l).to:__l;if(text.split(__oldB).length===2){for(let __t=__i;__t<=__j;__t++)__dIdx.add(__t);if(map.has(__l))__dStr.add(__l);rp.push([__oldB,__newB,map.has(__l)?map.get(__l).sid:'cleanup']);__i=__j;continue;}}}for(const [o,z] of map){if(__dStr.has(o)||z.dropLine)continue;const k=Math.max(1,text.split(o).length-1);for(let i=0;i<k;i++)rp.push([o,z.to,z.sid]);}for(const __i of [...__dropIdx].sort((a,b)=>a-b)){if(__dIdx.has(__i))continue;const __l=lines[__i];if(__i+1<lines.length&&!__dropIdx.has(__i+1)){const __nxt=lines[__i+1],__oldB=__l+'\\n'+__nxt;if(text.split(__oldB).length===2){rp.push([__oldB,map.has(__nxt)?map.get(__nxt).to:__nxt,'cleanup']);continue;}}rp.push([__l,'','cleanup']);}}";
assertOnce(lib.lines[1495], F_64_1495, 'LIB[1495] Fix 6.4f');
ops.push({ id: 'F-64-SB-RP-COALESCE', target: 'lib', lib_index: 1495, find: F_64_1495, replace: R_64_1495, count: 1 });

const F_64_1496 = "if(P.result&&res&&(res!==res0||__rsOK))rp.push([P.result.raw,__rsOK?resTo.to:";
const R_64_1496 = "if(P.result&&res&&(res!==res0||__rsOK||__rsShift))rp.push([P.result.raw,__rsOK?resTo.to:";
assertOnce(lib.lines[1496], F_64_1496, 'LIB[1496] Fix 6.4f');
ops.push({ id: 'F-64-SB-RES-EMIT', target: 'lib', lib_index: 1496, find: F_64_1496, replace: R_64_1496, count: 1 });

const F_64_1497 = "for(const [sd,k2,st,st0] of [['DEFENDER','DEFENSE',dst,F.defense_standing],['CHALLENGER','CHALLENGE',cst,F.challenge_standing]]){const x=P.st[k2];if(x&&(st!==st0||c[sd]!==cnt[sd]))rp.push([x.raw,k2+' STANDING: '+st+' -- L='+(Lof(k2)!=null?Lof(k2):'?')+' c='+c[sd]+' -- '+why+'.']);}";
const R_64_1497 = "for(const [sd,k2,st,st0] of [['DEFENDER','DEFENSE',dst,F.defense_standing],['CHALLENGER','CHALLENGE',cst,F.challenge_standing]]){const x=P.st[k2];if(x&&(st!==st0||c[sd]!==cnt[sd]))rp.push([x.raw,k2+' STANDING: '+st+' -- L='+(Lof(k2)!=null?Lof(k2):'?')+' c='+c[sd]+' -- '+why+'.']);}if(!held&&P.clause){const __ck=(P.clause.u.match(/\\bk\\s*=\\s*(\\d+)/i)||[])[1];if(!new RegExp('^CLAUSE\\\\s*:\\\\s*'+tag+'\\\\b').test(P.clause.u)||(__ck!=null&&+__ck!==k))rp.push([P.clause.raw,P.clause.raw.replace(/^(\\s*[*_]*CLAUSE[*_]*\\s*:\\s*[*_]*)(?:[A-Z]+-\\d)?/i,'$1'+tag+' ').replace(/\\bk\\s*=\\s*\\d+/i,'k='+k)]);}";
assertOnce(lib.lines[1497], F_64_1497, 'LIB[1497] Fix 6.4f');
ops.push({ id: 'F-64-SB-CLAUSE-K', target: 'lib', lib_index: 1497, find: F_64_1497, replace: R_64_1497, count: 1 });

// Fix 6.5: Judge Enforcer Build LIB[2973] + Send Back Record LIB[2648] + AC fallback LIB[705] -- allow semicolon prose inside [CRn; ...] brackets
const F_65_2973 = "const AC=/^ANSWER CHECK:\\s*(.+?)\\s*--\\s*\\[((?:CR|DR)[1-4](?:\\s*[;,]\\s*(?:CR|DR)[1-4])*)\\]\\s*--\\s*MEANS:\\s*[\"'\\u201c\\u2018]([\\s\\S]*?)[\"'\\u201d\\u2019]\\s*--\\s*ANSWER:\\s*[\"'\\u201c\\u2018]([\\s\\S]*)[\"'\\u201d\\u2019]\\s*--\\s*(MEETS|MISSES|FAILS)\\b\\s*(?:\\([^)]*\\)\\s*)?\\s*(?:--\\s*([\\s\\S]*))?$/;const __AC2=/^ANSWER CHECK:\\s*(.+?)\\s*--\\s*\\[((?:CR|DR)[1-4](?:\\s*[;,]\\s*(?:CR|DR)[1-4])*)(?:\\s*,[^\\]\\n]*)?\\]\\s*--\\s*MEANS:";
const R_65_2973 = "const AC=/^ANSWER CHECK:\\s*(.+?)\\s*--\\s*\\[((?:CR|DR)[1-4](?:\\s*[;,]\\s*(?:CR|DR)[1-4])*)(?:\\s*[;,][^\\]\\n]*)?\\]\\s*--\\s*MEANS:\\s*[\"'\\u201c\\u2018]([\\s\\S]*?)[\"'\\u201d\\u2019]\\s*--\\s*ANSWER:\\s*[\"'\\u201c\\u2018]([\\s\\S]*)[\"'\\u201d\\u2019]\\s*--\\s*(MEETS|MISSES|FAILS)\\b\\s*(?:\\([^)]*\\)\\s*)?\\s*(?:--\\s*([\\s\\S]*))?$/;const __AC2=/^ANSWER CHECK:\\s*(.+?)\\s*--\\s*\\[((?:CR|DR)[1-4](?:\\s*[;,]\\s*(?:CR|DR)[1-4])*)(?:\\s*[;,][^\\]\\n]*)?\\]\\s*--\\s*MEANS:";
assertOnce(lib.lines[2973], F_65_2973, 'LIB[2973] Fix 6.5');
ops.push({ id: 'F-65-JEB-AC-SEMICOLON', target: 'lib', lib_index: 2973, find: F_65_2973, replace: R_65_2973, count: 1 });

const F_65_2648 = "\\[((?:CR|DR)[1-4](?:\\s*[;,]\\s*(?:CR|DR)[1-4])*)\\]\\s*--\\s*MEANS:";
const R_65_2648 = "\\[((?:CR|DR)[1-4](?:\\s*[;,]\\s*(?:CR|DR)[1-4])*)(?:\\s*[;,][^\\]\\n]*)?\\]\\s*--\\s*MEANS:";
assertOnce(lib.lines[2648], F_65_2648, 'LIB[2648] Fix 6.5');
ops.push({ id: 'F-65-SBR-AC-SEMICOLON', target: 'lib', lib_index: 2648, find: F_65_2648, replace: R_65_2648, count: 1 });

const F_65_705 = "\\[\\s*(CR|DR)\\d\\s*\\]";
const R_65_705 = "\\[\\s*(CR|DR)\\d(?:\\s*[;,][^\\]\\n]*)?\\s*\\]";
assertOnce(lib.lines[705], F_65_705, 'LIB[705] Fix 6.5');
ops.push({ id: 'F-65-FALLBACK-AC-SEMICOLON', target: 'lib', lib_index: 705, find: F_65_705, replace: R_65_705, count: 1 });

// Fix 6.6: Main Build Save Body L211 -- require guards? in (S-D) clause (eliminate bare binds both seats false positive on synthesis L90)
const bsbCode = getNode(baseWf, 'Build Save Body').parameters.jsCode;
const F_66_BSB = "|\\bbinds?\\s+both\\s+seats\\b|\\bboth\\s+seats\\b";
const R_66_BSB = "|\\bboth\\s+(?:seats|sides)\\b";
assertOnce(bsbCode, F_66_BSB, 'Main Build Save Body S-D Fix 6.6');
ops.push({ id: 'F-66-BSB-SD-NARROW', target: 'stub_upgrade', workflow: 'main', node: 'Build Save Body', find: F_66_BSB, replace: R_66_BSB, count: 1 });

const patch = {
  package: 'PHASE3-4LAYER-WS4-WS5-REV6-STAGE1',
  description: 'Rev 6 (replacing Rev 5 #151/#168) rebased on live Package B: adds Run 43279 fixes 6.1-6.6 (pkgGCC v64/v65, acx531Cure KEEP [L1]-[L4] + 4-word KJV scan, quoteAt FAILS closing bound, sbApply2024/cureRecompute mid-gate RESULT shift + sol62 Class 2 multi-line/FORCED/CLAUSE/auto-spare/RULING-APPLIED cleanup, AC [CRn; ...] semicolon prose in 2973/2648/705, Build Save Body S-D narrow) while retaining 100% of passing Rev 5.',
  expect_base_versionId: baseWf.versionId,
  expect_lib_sha16: C.libSha16(lib.lines),
  build_idx: true,
  ops,
};

fs.mkdirSync(path.dirname(TMP_MAIN_REPACKED), { recursive: true });
fs.writeFileSync(PATCH_OUT, JSON.stringify(patch, null, 1));
console.log('Stage 1 patch written: ' + PATCH_OUT + ' (' + ops.length + ' ops)');

// Run official tools/repack_lib.js for deterministic LIB/MAP/MIDX/LIDX packing & verification
execFileSync(process.execPath, [
  path.join(ROOT, 'tools', 'repack_lib.js'),
  '--base', BASE_MAIN,
  '--patch', PATCH_OUT,
  '--out', TMP_MAIN_REPACKED,
  '--child', BASE_CHILD,
  '--child-out', CAND_CHILD,
], { stdio: 'inherit' });

// =================================================================================================
// PART C2: Attach Fail-Open Phase 1 Terminal Shadow Branch onto Repacked Main Workflow
// =================================================================================================
const repackedObj = JSON.parse(fs.readFileSync(TMP_MAIN_REPACKED, 'utf8'));
const candWf = repackedObj.workflow || repackedObj;

const shadowCollectCode = [
  'if(false){$("Init Seats");$("Panel Build");$("QR Merge");$("Resolve Seats");$("Panel Judge 1 openrouter");$("Panel Judge 2 openrouter");$("Panel Judge 3 openrouter");$("Panel Check");$("Assume Check Build");$("Regrade Load");$("Final Output");$("Send Back Record");$("Alt Send Back Record");$("Judge Enforcer Build");$("Alt Judge Enforcer Build");$("Judge Enforcer Resend Build");$("Alt Judge Enforcer Resend Build");$("Judge Enforcer Retry Build");$("Alt Judge Enforcer Retry Build");$("Judge Enforcer Retry Call openrouter");$("Alt Judge Enforcer Retry Call openrouter");$("Judge Enforcer Call openrouter");$("Alt Judge Enforcer Call openrouter");$("Judge Enforcer Resend Call openrouter");$("Alt Judge Enforcer Resend Call openrouter");$("Judge Enforcer Record");$("Alt Judge Enforcer Record");$("Reread Build");$("Alt Reread Build");$("Reread Call openrouter");$("Alt Reread Call openrouter");$("Reread Record");$("Alt Reread Record");$("Send Back Build");$("Alt Send Back Build");$("Enforcer Record");$("Panel Cure Check");}',
  "const __L={\"Init Seats\":()=>$('Init Seats'),\"Panel Build\":()=>$('Panel Build'),\"QR Merge\":()=>$('QR Merge'),\"Resolve Seats\":()=>$('Resolve Seats'),\"Panel Judge 1 openrouter\":()=>$('Panel Judge 1 openrouter'),\"Panel Judge 2 openrouter\":()=>$('Panel Judge 2 openrouter'),\"Panel Judge 3 openrouter\":()=>$('Panel Judge 3 openrouter'),\"Panel Check\":()=>$('Panel Check'),\"Assume Check Build\":()=>$('Assume Check Build'),\"Regrade Load\":()=>$('Regrade Load'),\"Final Output\":()=>$('Final Output'),\"Send Back Record\":()=>$('Send Back Record'),\"Alt Send Back Record\":()=>$('Alt Send Back Record'),\"Judge Enforcer Build\":()=>$('Judge Enforcer Build'),\"Alt Judge Enforcer Build\":()=>$('Alt Judge Enforcer Build'),\"Judge Enforcer Resend Build\":()=>$('Judge Enforcer Resend Build'),\"Alt Judge Enforcer Resend Build\":()=>$('Alt Judge Enforcer Resend Build'),\"Judge Enforcer Retry Build\":()=>$('Judge Enforcer Retry Build'),\"Alt Judge Enforcer Retry Build\":()=>$('Alt Judge Enforcer Retry Build'),\"Judge Enforcer Retry Call openrouter\":()=>$('Judge Enforcer Retry Call openrouter'),\"Alt Judge Enforcer Retry Call openrouter\":()=>$('Alt Judge Enforcer Retry Call openrouter'),\"Judge Enforcer Call openrouter\":()=>$('Judge Enforcer Call openrouter'),\"Alt Judge Enforcer Call openrouter\":()=>$('Alt Judge Enforcer Call openrouter'),\"Judge Enforcer Resend Call openrouter\":()=>$('Judge Enforcer Resend Call openrouter'),\"Alt Judge Enforcer Resend Call openrouter\":()=>$('Alt Judge Enforcer Resend Call openrouter'),\"Judge Enforcer Record\":()=>$('Judge Enforcer Record'),\"Alt Judge Enforcer Record\":()=>$('Alt Judge Enforcer Record'),\"Reread Build\":()=>$('Reread Build'),\"Alt Reread Build\":()=>$('Alt Reread Build'),\"Reread Call openrouter\":()=>$('Reread Call openrouter'),\"Alt Reread Call openrouter\":()=>$('Alt Reread Call openrouter'),\"Reread Record\":()=>$('Reread Record'),\"Alt Reread Record\":()=>$('Alt Reread Record'),\"Send Back Build\":()=>$('Send Back Build'),\"Alt Send Back Build\":()=>$('Alt Send Back Build'),\"Enforcer Record\":()=>$('Enforcer Record'),\"Panel Cure Check\":()=>$('Panel Cure Check')};",
  "const isEx=n=>{try{return !!(__L[n]&&__L[n]().isExecuted);}catch(e){return false;}};",
  "const allJ=n=>{try{return isEx(n)?__L[n]().all().map(i=>i.json):[];}catch(e){return [];}};",
  "const firstJ=n=>{const a=allJ(n);return a.length?a[0]:null;};",
  "const calls=[];",
  "try{",
  " const S=firstJ('Init Seats')||{};const tok=S.run_token||'';const baseUrl=String(S.engine_service_url||'http://127.0.0.1:8787').replace(/\\/+$/,'');",
  " if(S.shadow_dual_run===true){",
  "  if(isEx('Panel Check')){const exps=allJ('Panel Check');const exp0=exps[0]||{};const slots=['Panel Judge 1 openrouter','Panel Judge 2 openrouter','Panel Judge 3 openrouter'].map(n=>isEx(n)?allJ(n):{executed:false,items:[]});calls.push({handler:'panel-check',scope:'panel',url:baseUrl+'/v1/execute/panel-check',run_token:tok,body:{schema_version:'2026-11-28.phase0.v1',input:{init_seats:S,panel_build:firstJ('Panel Build'),qr_merge:isEx('QR Merge')?{...(firstJ('QR Merge')||{}),executed:true}:{executed:false},resolve_seats:firstJ('Resolve Seats'),slots,now_iso:exp0&&exp0.sub?exp0.sub.at:undefined}},expected:exps});}",
  "  if(isEx('Assume Check Build')){calls.push({handler:'assume-check-build',scope:'panel',url:baseUrl+'/v1/execute/assume-check-build',run_token:tok,body:{schema_version:'2026-11-28.phase0.v1',input:{init_seats:S,resolve_seats:firstJ('Resolve Seats'),regrade_load_executed:isEx('Regrade Load'),regrade_load:isEx('Regrade Load')?firstJ('Regrade Load'):null,final_output:firstJ('Final Output')}},expected:allJ('Assume Check Build')});}",
  "  for(const [sc,sbr,jeb,rrb,rrc,rrr,sbb] of [['panel','Send Back Record','Judge Enforcer Build','Reread Build','Reread Call openrouter','Reread Record','Send Back Build'],['alternate','Alt Send Back Record','Alt Judge Enforcer Build','Alt Reread Build','Alt Reread Call openrouter','Alt Reread Record','Alt Send Back Build']]){",
  "   if(isEx(rrb))calls.push({handler:'reread-build',scope:sc,url:baseUrl+'/v1/execute/reread-build',run_token:tok,body:{schema_version:'2026-11-28.phase0.v1',input:{scope:sc,send_back_record:firstJ(sbr),judge_enforcer_build:allJ(jeb)}},expected:allJ(rrb)});",
  "   if(isEx(rrr)){const exp=firstJ(rrr);calls.push({handler:'reread-record',scope:sc,url:baseUrl+'/v1/execute/reread-record',run_token:tok,body:{schema_version:'2026-11-28.phase0.v1',input:{scope:sc,reread_build:allJ(rrb),reread_responses:isEx(rrc)?allJ(rrc):[],send_back_build:allJ(sbb),now_iso:exp&&Array.isArray(exp.rr_rows)&&exp.rr_rows[0]?exp.rr_rows[0].at:undefined}},expected:exp});}",
  "  }",
  "  for(const [sc,rsb,rb,rc,eb,ec,rsc,rec] of [['panel','Judge Enforcer Resend Build','Judge Enforcer Retry Build','Judge Enforcer Retry Call openrouter','Judge Enforcer Build','Judge Enforcer Call openrouter','Judge Enforcer Resend Call openrouter','Judge Enforcer Record'],['alternate','Alt Judge Enforcer Resend Build','Alt Judge Enforcer Retry Build','Alt Judge Enforcer Retry Call openrouter','Alt Judge Enforcer Build','Alt Judge Enforcer Call openrouter','Alt Judge Enforcer Resend Call openrouter','Alt Judge Enforcer Record']]){",
  "   if(isEx(rsb))calls.push({handler:'resend-build',scope:sc,url:baseUrl+'/v1/execute/resend-build',run_token:tok,body:{schema_version:'2026-11-28.phase0.v1',input:{scope:sc,retry_build:allJ(rb),retry_call_executed:isEx(rc),retry_responses:isEx(rc)?allJ(rc):[],enforcer_build:allJ(eb),enforcer_call_executed:isEx(ec),enforcer_responses:isEx(ec)?allJ(ec):[]}},expected:allJ(rsb)});",
  "   if(isEx(rec)){const jrec=firstJ(rec)||{};const rsbs=allJ(rsb).filter(x=>x&&x.ers_s2===true);const mutated=(jrec.enf428_rows||[]).some(r=>String(r&&r.cure_reason||'').includes('pkgES2'));if(!mutated)calls.push({handler:'es2-adjudicate',scope:sc,url:baseUrl+'/v1/execute/es2-adjudicate',run_token:tok,body:{schema_version:'2026-11-28.phase0.v1',input:{scope:sc,s2_build:rsbs,s2_responses:isEx(rsc)?allJ(rsc):[],rows:jrec.enf428_rows||[]}},expected:jrec.enf428&&jrec.enf428.es2?jrec.enf428.es2:null});}",
  "  }",
  "  if(isEx('Send Back Build')){const e421=(firstJ('Enforcer Record')||{}).enf421_rows||[];const e428=(firstJ('Judge Enforcer Record')||{}).enf428_rows||[];const sbb=firstJ('Send Back Build')||{};const sbKnown=new Set(e421.concat(e428).map(x=>x&&x.rule).filter(Boolean));const expCount=Array.isArray(sbb.sb_items)&&sbb.sb_items.length<60&&(!Array.isArray(sbb.sb_not_sent)||!sbb.sb_not_sent.some(n=>n&&sbKnown.has(n.rule)))?sbb.sb_items.filter(it=>it&&sbKnown.has(it.rule)).length:null;calls.push({handler:'sendback-extract',scope:'panel',url:baseUrl+'/v1/execute/sendback-extract',run_token:tok,body:{schema_version:'2026-11-28.phase0.v1',input:{operation:'filter_disagreements',scope:'panel',e421_rows:e421,e428_rows:e428}},expected:expCount});}",
  " }",
  "}catch(e){return [];}",
  "return calls.length?calls.map(c=>({json:c})):[];"
].join('\n');

const shadowCompareCode = [
  'if(false){$("Init Seats");$("Shadow Collect Phase 1");}',
  "try{",
  " const S=$('Init Seats').first().json||{};const tok=S.run_token||'';const logOk=S.shadow_log_ok===true;",
  " const sc=$('Shadow Collect Phase 1');if(!sc||!sc.isExecuted)return [];",
  " const reqs=sc.all().map(x=>x.json);",
  " const resps=$input.all().map(x=>x.json);",
  " if(!reqs.length||reqs[0].shadow_skip===true)return [];",
  " const canon=v=>{if(v===null||typeof v!=='object')return JSON.stringify(v);if(Array.isArray(v))return '['+v.map(canon).join(',')+']';return '{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canon(v[k])).join(',')+'}';};",
  " const mismatches=[];let checked=0;",
  " for(let i=0;i<reqs.length;i++){",
  "  const q=reqs[i]||{};const r=resps[i]||{};if(q.shadow_skip)continue;checked++;",
  "  const st=r.statusCode!=null?r.statusCode:null;const body=(r.body&&typeof r.body==='object')?r.body:r;",
  "  const hdrs=r.headers||{};const sv=hdrs['x-schema-version']||(body&&body.schema_version)||null;",
  "  if(r.error||(st!=null&&(st<200||st>=300))||sv!=='2026-11-28.phase0.v1'||!body||body.ok!==true){mismatches.push({handler:q.handler,scope:q.scope,kind:'transport_or_contract',status:st,schema:sv,err:String((r.error&&(r.error.message||r.error))||(body&&body.error)||'invalid response').slice(0,160)});continue;}",
  "  if(q.handler==='sendback-extract'){if(!body.data||!Array.isArray(body.data.dis)||typeof body.data.count!=='number'){mismatches.push({handler:q.handler,scope:q.scope,kind:'contract_shape'});continue;}if(typeof q.expected==='number'&&body.data.count!==q.expected)mismatches.push({handler:q.handler,scope:q.scope,kind:'parity_mismatch'});continue;}",
  "  const got=q.handler==='es2-adjudicate'?(body.data&&body.data.es2?body.data.es2:null):body.data;",
  "  if(canon(got)!==canon(q.expected))mismatches.push({handler:q.handler,scope:q.scope,kind:'parity_mismatch'});",
  " }",
  " if(!mismatches.length&&!logOk)return [];",
  " return [{json:{p_event:'PHASE1_SHADOW_COMPARE',p_note:JSON.stringify({run_token:tok,checked,mismatch_count:mismatches.length,mismatches:mismatches.slice(0,10),fail_open:true})}}];",
  "}catch(e){return [{json:{p_event:'PHASE1_SHADOW_COMPARE',p_note:JSON.stringify({fail_open:true,compare_error:String(e&&e.message||e).slice(0,160)})}}];}"
].join('\n');

if (C.compileCheck(shadowCollectCode, 'Shadow Collect Phase 1')) throw new Error('Shadow Collect compile failed');
if (C.compileCheck(shadowCompareCode, 'Shadow Compare & Audit Filter')) throw new Error('Shadow Compare compile failed');

const shadowNodes = [
  {
    id: 'ph3-shadow-gate-if',
    name: 'Shadow Gate?',
    type: 'n8n-nodes-base.if',
    typeVersion: 2.2,
    position: [12768, -192],
    parameters: {
      conditions: {
        combinator: 'and',
        conditions: [{
          id: 'shadow-dual-run',
          leftValue: "={{ $('Init Seats').first().json.shadow_dual_run === true }}",
          operator: { operation: 'true', singleValue: true, type: 'boolean' },
          rightValue: '',
        }],
        options: { caseSensitive: true, leftValue: '', typeValidation: 'loose', version: 1 },
      },
      options: {},
    },
  },
  {
    id: 'ph3-shadow-collect-code',
    name: 'Shadow Collect Phase 1',
    type: 'n8n-nodes-base.code',
    typeVersion: 2,
    position: [12976, -192],
    onError: 'continueRegularOutput',
    parameters: { jsCode: shadowCollectCode },
  },
  {
    id: 'ph3-shadow-http-exec',
    name: 'Shadow HTTP Execute',
    type: 'n8n-nodes-base.httpRequest',
    typeVersion: 4.3,
    retryOnFail: false,
    onError: 'continueRegularOutput',
    alwaysOutputData: true,
    position: [13184, -192],
    parameters: {
      method: 'POST',
      url: '={{ $json.url }}',
      sendHeaders: true,
      headerParameters: {
        parameters: [
          { name: 'x-schema-version', value: '2026-11-28.phase0.v1' },
        ],
      },
      sendBody: true,
      specifyBody: 'json',
      jsonBody: '={{ JSON.stringify($json.body || {}) }}',
      options: {
        timeout: 5000,
        response: { response: { fullResponse: true, neverError: true, responseFormat: 'json' } },
      },
    },
  },
  {
    id: 'ph3-shadow-compare-code',
    name: 'Shadow Compare & Audit Filter',
    type: 'n8n-nodes-base.code',
    typeVersion: 2,
    position: [13392, -192],
    onError: 'continueRegularOutput',
    parameters: { jsCode: shadowCompareCode },
  },
  {
    id: 'ph3-shadow-audit-log',
    name: 'Shadow Audit Log',
    type: 'n8n-nodes-base.httpRequest',
    typeVersion: 4.3,
    retryOnFail: false,
    onError: 'continueRegularOutput',
    position: [13600, -192],
    parameters: {
      method: 'POST',
      url: 'https://bhffmkginddovmdcpnty.supabase.co/rest/v1/rpc/log_audit_event',
      authentication: 'predefinedCredentialType',
      nodeCredentialType: 'supabaseApi',
      sendBody: true,
      specifyBody: 'json',
      jsonBody: '={{ JSON.stringify($json) }}',
      options: { timeout: 5000 },
    },
    credentials: { supabaseApi: { id: '0Ap4HeISSH05ZS9s', name: 'Supabase account' } },
  },
];

for (const sn of shadowNodes) {
  if (candWf.nodes.some(n => n.name === sn.name)) throw new Error('Shadow node already exists: ' + sn.name);
  candWf.nodes.push(sn);
}

// Connect Panel Done[0] and Replay Done[0] -> Shadow Gate? (0ms verdict-path latency, secondary fan-out)
const pdConn = candWf.connections['Panel Done'].main;
pdConn[0].push({ node: 'Shadow Gate?', type: 'main', index: 0 });
candWf.connections['Replay Done'] = { main: [[{ node: 'Shadow Gate?', type: 'main', index: 0 }]] };
candWf.connections['Shadow Gate?'] = { main: [[{ node: 'Shadow Collect Phase 1', type: 'main', index: 0 }], []] };
candWf.connections['Shadow Collect Phase 1'] = { main: [[{ node: 'Shadow HTTP Execute', type: 'main', index: 0 }]] };
candWf.connections['Shadow HTTP Execute'] = { main: [[{ node: 'Shadow Compare & Audit Filter', type: 'main', index: 0 }]] };
candWf.connections['Shadow Compare & Audit Filter'] = { main: [[{ node: 'Shadow Audit Log', type: 'main', index: 0 }]] };

const candOutText = JSON.stringify(repackedObj.wrapper ? { ...repackedObj.wrapper, workflow: candWf } : candWf, null, 0);
fs.writeFileSync(CAND_MAIN, candOutText);

// =================================================================================================
// Verify Final Candidate Main + Child via tools/unpack_lib.js & Generate ASK 445 Revert JSON
// =================================================================================================
const vmUnpack = unpack(CAND_MAIN, path.join(ROOT, 'scratch_tmp', 'unpacked_cand_main'));
const vcUnpack = unpack(CAND_CHILD, path.join(ROOT, 'scratch_tmp', 'unpacked_cand_child'), { libFrom: CAND_MAIN });
if (!vmUnpack.report.ok || !vcUnpack.report.ok) {
  throw new Error('Post-shadow unpack verification failed: main=' + JSON.stringify(vmUnpack.report.failures) + ' child=' + JSON.stringify(vcUnpack.report.failures));
}

// Compute ASK 445 revert file (restoring base_jsCode + base_connections + deleting added shadow nodes)
const baseNodeNames = new Set(baseWf.nodes.map(n => n.name));
const addedShadowNames = shadowNodes.map(n => n.name);
const mainChangedNodes = [];
for (const bn of baseWf.nodes) {
  const cn = candWf.nodes.find(x => x.name === bn.name);
  const bj = bn.parameters && bn.parameters.jsCode;
  const cj = cn.parameters && cn.parameters.jsCode;
  if (bj !== cj) {
    mainChangedNodes.push({
      node: bn.name,
      id: bn.id,
      base_sha256: C.sha256hex(bj || ''),
      cand_sha256: C.sha256hex(cj || ''),
      base_len: (bj || '').length,
      cand_len: (cj || '').length,
      base_jsCode: bj,
    });
  }
}
const mainChangedConns = [];
const allFromConns = new Set([...Object.keys(baseWf.connections || {}), ...Object.keys(candWf.connections || {})]);
for (const fk of allFromConns) {
  const bv = (baseWf.connections || {})[fk];
  const cv = (candWf.connections || {})[fk];
  if (JSON.stringify(bv) !== JSON.stringify(cv)) {
    mainChangedConns.push({
      from_node: fk,
      had_in_base: Object.prototype.hasOwnProperty.call(baseWf.connections || {}, fk),
      base_sha256: bv === undefined ? null : C.sha256hex(JSON.stringify(bv)),
      cand_sha256: cv === undefined ? null : C.sha256hex(JSON.stringify(cv)),
      base_connection: bv === undefined ? null : bv,
    });
  }
}

const candChildObj = C.loadWorkflow(fs.readFileSync(CAND_CHILD, 'utf8'));
const candChildWf = candChildObj.wf;
const childChangedNodes = [];
for (const bn of childWf.nodes) {
  const cn = candChildWf.nodes.find(x => x.name === bn.name);
  const bj = bn.parameters && bn.parameters.jsCode;
  const cj = cn && cn.parameters && cn.parameters.jsCode;
  if (bj !== cj) {
    childChangedNodes.push({
      node: bn.name,
      id: bn.id,
      base_sha256: C.sha256hex(bj || ''),
      cand_sha256: C.sha256hex(cj || ''),
      base_len: (bj || '').length,
      cand_len: (cj || '').length,
      base_jsCode: bj,
    });
  }
}

const revertObj = {
  package: 'PHASE3-4LAYER-WS4-WS5-REV6',
  note: 'ASK 445 revert: restore every modified Code node base_jsCode, restore Panel Done / remove Replay Done & Shadow* connection keys in base_connections, and remove added_nodes_to_remove in one write per workflow. Verify sha256 matches base_sha256.',
  main: {
    workflow: baseWf.id,
    name: baseWf.name,
    versionId: baseWf.versionId,
    base_file: path.resolve(BASE_MAIN),
    base_file_sha256: C.sha256hex(baseMainRaw),
    cand_file: path.resolve(CAND_MAIN),
    cand_file_sha256: C.sha256hex(candOutText),
    nodes: mainChangedNodes,
    added_nodes_to_remove: addedShadowNames,
    connections: mainChangedConns,
  },
  child: {
    workflow: childWf.id,
    name: childWf.name,
    versionId: childWf.versionId,
    base_file: path.resolve(BASE_CHILD),
    base_file_sha256: C.sha256hex(baseChildRaw),
    cand_file: path.resolve(CAND_CHILD),
    cand_file_sha256: C.sha256hex(fs.readFileSync(CAND_CHILD, 'utf8')),
    byte_identical_to_base: fs.readFileSync(CAND_CHILD, 'utf8') === baseChildRaw,
    nodes: childChangedNodes,
  },
};
fs.writeFileSync(REVERT_OUT, JSON.stringify(revertObj, null, 1));

console.log(JSON.stringify({
  ok: true,
  package: 'PHASE3-4LAYER-WS4-WS5-REV6',
  cand_main: CAND_MAIN,
  cand_child: CAND_CHILD,
  revert: REVERT_OUT,
  main_lib_sha16: vmUnpack.report.lib_sha16,
  main_header_sha: vmUnpack.report.header_sha,
  main_map_sha16_engine: vmUnpack.report.map_sha16_engine,
  child_lib_from_sha16: vcUnpack.report.lib_from_sha16,
  child_map_sha16_engine: vcUnpack.report.lib_from_map_sha16_engine,
  main_changed_js_nodes: mainChangedNodes.map(x => x.node),
  child_changed_js_nodes: childChangedNodes.map(x => x.node),
  main_added_nodes: addedShadowNames,
  main_changed_conns: mainChangedConns.map(x => x.from_node),
  main_checks: vmUnpack.report.checks,
  child_checks: vcUnpack.report.checks,
  esr_base: newEsrBase,
}, null, 2));
