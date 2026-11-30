#!/usr/bin/env node
'use strict';
// build_rev11.js — Builds Revision 11 (REV11-43390) candidate package locally
// on top of live Rev 10 (live_snapshots/wf_main_rev10_readback.json, 9264394b-ae88-4bf8-aea0-52d56b3adb16)
// and live_snapshots/wf_child_rev7_readback.json (ff37b161).
// Scope:
//   11.1 (BUG-43390-1): pkgPAB (LIB[2613], LIB[2621]) split before . Spared: / Spared: & accept negated unanswered denials
//   11.2 (BUG-43390-2): SCK624 in *Gate Build before gate_skip, *Gate Record (incl. first.gate_skip + skipped seats), & *Late Gate Build non-dup
//   11.3 (BUG-43390-3): 6.4e-1b (LIB[1477]) sync KEYSTONE RULING cards even when collision retracted in Cure before Send-Back
//   11.4 (BUG-43390-4): 6.4e-4 (LIB[1477]) scan entire Premise segment (not only before " -- ") for ANSWER CHECK verses
//   11.5 (BUG-43390-5): *B Build (C1B, D2B, C2B, D3B, C3B, D4B, C4B) + C3G/C4G Build [TRUNCATED: guard
//   11.6 (POLICY-43390-1(a)): E-LAY Option-A Gate 1-retry (Send Back Record -> Gate Build -> gateCure2024 -> pkgOPA excl -> drv_uncured)
// ZERO live workflow edits, ZERO database writes, ZERO IF-node or connection edits.

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const CAND = __dirname;
const C = require(path.join(ROOT, 'tools', 'libcore'));

const BASE_MAIN = path.join(ROOT, 'live_snapshots', 'wf_main_rev10_readback.json');
const BASE_CHILD = path.join(ROOT, 'live_snapshots', 'wf_child_rev7_readback.json');
const PATCH_PATH = path.join(CAND, 'patch_rev11.json');
const OUT_MAIN = path.join(CAND, 'wf_main_rev11_candidate.json');
const OUT_CHILD = path.join(CAND, 'wf_child_rev11_candidate.json');
const OUT_REVERT = path.join(CAND, 'revert_rev11.json');

const toAsciiJson = obj => JSON.stringify(obj).replace(/[^\x00-\x7f]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));
const sha256 = b => crypto.createHash('sha256').update(b).digest('hex');
const md5 = b => crypto.createHash('md5').update(b).digest('hex');

const baseMainRaw = fs.readFileSync(BASE_MAIN, 'utf8');
const baseChildRaw = fs.readFileSync(BASE_CHILD, 'utf8');
const baseMainObj = JSON.parse(baseMainRaw);
const baseChildObj = JSON.parse(baseChildRaw);
const mainParts = C.splitLib(baseMainObj.nodes.find(n => n.name === 'Shared Library').parameters.jsCode);

const APPEND_START = mainParts.lines.length; // expected 3946

// New shared helper lines appended to Shared Library (indices APPEND_START..APPEND_START+6):
// 0: sckAddRead2024 — extract E-SCK CHANGE TO edits using sbLabel0 line resolution
// 1: sckEval2024 — shared E-SCK evaluator (late gate + first gate in *Gate Record)
// 2: sckRowsAudit2024 — shared E-SCK AUDIT v60 + send_back row builder
// 3: sckRecAppend2024 & sckRecBody2024 — record-only / fault SCK624 runner for skipped gates & skipped seats
// 4: gbEmit2024 — *Gate Build emitter for E-LAY retries (11.6) and sendable E-SCK items (11.2)
// 5: eLayGateCure2024 — LAY.cure + apply check for E-LAY gate items inside gateCure2024 (using live Cited Verses/L2 ctx)
// 6: eLayGateCtx2024 — builds live {rows, ow, lex} context for Gate nodes where ECL.ctxLive is not in scope
const helperLines = [
  // +0: sckAddRead2024
  [
    'function sckAddRead2024(sckItems,reply,seat){',
    ' const A=gateRead2024(reply||\'\');const add=[];',
    ' for(const x of (sckItems||[])){const a=A[x.gid];if(a&&a.ans===\'CHANGE\'&&a.to){const lb=sbLabel0(a.to);const old=(x.lines||[]).find(l=>lb&&sbLabel0(l)===lb)||(x.lines||[])[(x.lines||[]).length-1]||\'\';add.push({seat,sid:x.gid,rule:\'E-GATE\',item:x.kind,line:old,ans:\'CHANGE\',to:a.to,why:a.why});}}',
    ' return {A,add};}',
  ].join('\n'),
  // +1: sckEval2024
  [
    'function sckEval2024(seat,raw,F,baseIts,sckItems,reply,ctx,err){',
    ' const S=sckItems||[];if(!S.length)return {sck:[],sckAdd:[],err:null,uncured:0};',
    ' const rd=err?{A:{},add:[]}:sckAddRead2024(S,reply||\'\',seat);const A=rd.A,sckAdd=rd.add;',
    ' let R=null,rw=\'\',sckErr=null;',
    ' try{R=sbApply2024(seat,raw,F,(baseIts||[]).concat(sckAdd),ctx&&ctx.R);rw=String((R&&R.fields&&R.fields.verdict_tag)||(R&&R.tag)||(F&&F.verdict_tag)||\'\').toUpperCase().replace(/[^A-Z].*$/,\'\');}catch(e){R=null;sckErr=String(e&&e.message||e).slice(0,300);}',
    ' const sck=[];',
    ' for(const x of S){const a=A[x.gid];const ans=err?\'NO REPLY\':a?a.ans:\'NOT READ\';const still=!R||!rw?true:SCK624.open(R.text,rw,x.key);const cured=ans===\'CHANGE\'&&!still;',
    '  sck.push({gid:x.gid,kind:x.kind,key:x.key,lines:x.lines,ans,to:a&&a.to||\'\',reason:a&&a.why||\'\',line:a&&a.line||null,cured,why:cured?\'the change was applied and the re-check no longer finds the disagreement\':ans===\'KEEP\'?\'KEEP: the disagreement stays (a KEEP does not cure this item)\':ans===\'CHANGE\'?(R?\'the change was applied and the re-check still finds the disagreement\':\'the change could not be applied for the re-check: \'+(sckErr||\'no verdict word after the re-check\')):\'no answer to this item\'});}',
    ' return {sck,sckAdd,err:sckErr,uncured:sck.filter(z=>!z.cured).length};}',
  ].join('\n'),
  // +2: sckRowsAudit2024
  [
    'function sckRowsAudit2024(sck,srcItems,seat,seatRole,runToken,apiModel,msg,txt,replyErr,at,firstRowMedia,safeFn){',
    ' const audits=(sck||[]).map(r=>\'[AUDIT v60: SELF-CHECK (ASK 624.5) -- SEAT: \'+seat+\'; \'+r.gid+\' \'+r.kind+\'; ANSWER: \'+r.ans+\'; \'+(r.cured?\'CURED\':\'UNCURED, counted in drv_uncured\')+\': \'+safeFn(r.why)+\'. REVIEW THIS ROW.]\');',
    ' const rows=(sck||[]).map((r,k)=>({run_token:runToken,seat,seat_role:seatRole,judge_model:apiModel,kind:\'send_back\',rule:\'E-SCK\',item:\'SELF-CHECK \'+r.gid+\' \'+r.kind,flagged_line:String((((srcItems||[]).find(x=>x.gid===r.gid)||{}).lines||[]).join(\'\\n\'))||null,prompt_sent:(firstRowMedia&&k===0)?msg:null,full_reply:(firstRowMedia&&k===0)?(txt||null):null,reply_error:replyErr||null,response_line:(firstRowMedia&&r.line)?String(r.line).slice(0,1500):null,cure_status:r.cured?\'CURED\':\'UNCURED\',cure_reason:\'SELF-CHECK \'+r.ans+(r.to?\' TO: \'+String(r.to).slice(0,600):\'\')+(r.reason?\' -- \'+String(r.reason).slice(0,400):\'\')+\' | \'+r.why+(r.cured?\'\':\' (counted in drv_uncured)\')+\' (ASK 624.5)\',at}));',
    ' return {audits,rows};}',
  ].join('\n'),
  // +3: sckRecAppend2024 & sckRecBody2024
  [
    'function sckRecAppend2024(raw,seat,R1,tagFallback,safeFn){',
    ' const s0=String(raw||\'\');if(s0.includes(\'[AUDIT v60: SELF-CHECK RECORD ONLY\')||s0.includes(\'[AUDIT v60: SELF-CHECK FAULT\'))return null;',
    ' let r=[],e=null;try{const _t=(R1&&typeof R1.text===\'string\')?R1.text:cureJText(raw,true);const _w=String((R1&&R1.fields&&R1.fields.verdict_tag)||(R1&&R1.tag)||tagFallback||\'\').toUpperCase().replace(/[^A-Z].*$/,\'\');if(_t&&_w)r=SCK624.items(_t,_w).filter(x=>!x.send);}catch(ex){e=String(ex&&ex.message||ex).slice(0,300);}',
    ' let add=\'\';if(e)add+=\'\\n[AUDIT v60: SELF-CHECK FAULT (ASK 624.5) -- SEAT: \'+seat+\'; the self-check threw and was not run: \'+safeFn(e)+\'. REVIEW THIS ROW.]\';',
    ' for(const x of r)add+=\'\\n[AUDIT v60: SELF-CHECK RECORD ONLY (ASK 624.5) -- SEAT: \'+seat+\'; \'+x.kind+\': \'+safeFn(x.text).slice(0,900)+(x.kind===\'SELF-CHECK FAULT\'?\' The WHICH HOLDS check was not run.]\':\' NOT SENT: no apply path for this line.]\');',
    ' return add||null;}',
    'function sckRecBody2024(B,sbi,PB0,skipSeats,safeFn){',
    ' if(!Array.isArray(B)||typeof SCK624!==\'object\')return null;let ch=0;',
    ' const o=B.map(s=>{let b;try{b=JSON.parse(s);}catch(e){return s;}const p=b.payload||{};if(!p.judge_seat||(skipSeats&&skipSeats.has(p.judge_seat)))return s;',
    '  const raw=String(p.verdict_raw||\'\');const its=(sbi||[]).filter(x=>x&&x.seat===p.judge_seat);',
    '  const F0={verdict_tag:p.verdict_tag,defense_standing:p.defense_standing,conceded_links:p.conceded_links,challenge_standing:p.challenge_standing,challenger_conceded_links:p.challenger_conceded_links};',
    '  const j=PB0&&(PB0.judges||[]).find(q=>q&&q.seat===p.judge_seat);const PT=j?gatePromptText2024(j.body):\'\';const R0=PT?ciRounds(PT):null;',
    '  let R1=null;try{R1=sbApply2024(p.judge_seat,raw,F0,its,R0);}catch(e){R1=null;}',
    '  const app=sckRecAppend2024(raw,p.judge_seat,R1,p.verdict_tag,safeFn);if(!app)return s;p.verdict_raw=raw+app;ch++;return JSON.stringify(b);});',
    ' return ch?o:null;}',
  ].join('\n'),
  // +4: gbEmit2024
  [
    'function gbEmit2024(G,seat,raw,F,its){',
    ' if(!G||!Array.isArray(G.items))return G;',
    ' const t1=String((G.R1&&typeof G.R1.text===\'string\'&&G.R1.text)||G.T1||cureJText(raw,true)||\'\');const ls=t1.split(\'\\n\');',
    ' const one=s=>String(s==null?\'\':s).replace(/\\+/g,\'\').replace(/[*_`]+/g,\'\').replace(/\\s+/g,\' \').trim();',
    ' for(const it of (its||[])){if(!it||!it.lay_gate)continue;',
    '  const target=it.lay_gate.line||it.to||it.line||\'\';const tn=one(target);const tl=sbLabel(target);',
    '  const cur=ls.find(l=>tn&&one(l)===tn)||(tl?ls.find(l=>sbLabel(l)===tl):null)||target;',
    '  G.items.push({kind:\'LAYERS\',src:\'E-LAY\',sid:it.sid,key:\'E-LAY|\'+it.sid,why:\'your send-back answer \'+it.sid+\' kept the same grade and count (Option A) and was applied to your judgment, but Commitment 13 (pkgLAY) requires all four layers ([L1] verse quote, [L2] Hebrew/Greek word, [L3] cross-reference quote, [L4] deciding step) on every adverse line (\'+String(it.lay_gate.why||\'missing layer\')+\'). Write CHANGE TO the complete corrected line carrying every required layer; Option A does not waive missing layers.\',lines:[cur],lay:it.lay_gate.lay,live:true});}',
    ' if(t1&&typeof SCK624===\'object\'){',
    '  const w=String((G.R1&&G.R1.fields&&G.R1.fields.verdict_tag)||(G.R1&&G.R1.tag)||(F&&F.verdict_tag)||\'\').toUpperCase().replace(/[^A-Z].*$/,\'\');',
    '  if(w)for(const z of SCK624.items(t1,w))if(z&&z.send)G.items.push({kind:z.kind,src:\'E-SCK\',key:z.key,lines:z.lines,text:z.text,why:z.text,live:true});}',
    ' G.items.forEach((x,i)=>{x.gid=\'G\'+(i+1);});',
    ' return G;}',
  ].join('\n'),
  // +5: eLayGateCtx2024
  [
    'function eLayGateCtx2024(ctx){',
    ' const r=(fn)=>{try{return typeof $===\'function\'&&fn().isExecuted?fn().all().map(i=>i.json):[];}catch(e){return [];}};',
    ' const b=(ctx&&typeof ctx===\'object\')?ctx:{};',
    ' return {...b,rows:(b.rows&&b.rows.length)?b.rows:r(()=>$(\'Cited Verses\')).filter(x=>x&&x.book),ow:(b.ow&&b.ow.length)?b.ow:r(()=>$(\'L2 Words\')).filter(x=>x&&x.book),lex:(b.lex&&b.lex.length)?b.lex:r(()=>$(\'L2 Lexicon\')).filter(x=>x&&x.strongs_number)};}',
  ].join('\n'),
  // +6: eLayGateCure2024
  [
    'function eLayGateCure2024(x,a,aEff,chApplied,R2,ctx){',
    ' if(!a||a.ans!==\'CHANGE\'||!a.to)return {cured:false,why:(a&&a.ans===\'KEEP\'?\'KEEP\':\'no CHANGE TO\')+\' does not cure an E-LAY item: write CHANGE TO the full line with all four required layers ([L1]+[L2]+[L3]+[L4])\'};',
    ' let ly;try{ly=LAY.cure({rule:\'E-LAY\',line:(x.lines&&x.lines[0])||\'\',lay:x.lay},aEff,eLayGateCtx2024(ctx),(ctx&&ctx.R)||{});}catch(e){ly={status:\'UNREAD\',why:\'layers check error: \'+String(e&&e.message||e).slice(0,160)};}',
    ' if(!chApplied){const rr=(((R2&&R2.R1&&R2.R1.items)||[]).find(z=>z&&z.sid===x.gid)||{}).why||\'the gate change was not applied\';return {cured:false,why:\'the gate change was not applied (\'+rr+\'); \'+ly.why};}',
    ' return {cured:ly.status===\'CURED\',why:ly.status===\'CURED\'?\'the gate change was applied and cured the layer defect: \'+ly.why:\'the gate change was applied, but \'+ly.why};}',
  ].join('\n'),
];

const IDX_SCK_ADD = APPEND_START;
const IDX_SCK_EVAL = APPEND_START + 1;
const IDX_SCK_ROWS = APPEND_START + 2;
const IDX_SCK_REC = APPEND_START + 3;
const IDX_GB_EMIT = APPEND_START + 4;
const IDX_LAY_CTX = APPEND_START + 5;
const IDX_LAY_CURE = APPEND_START + 6;
const HELPER_RANGE = [APPEND_START, APPEND_START + helperLines.length - 1];

// 9 map keys needing updated helper wiring (panel, Alt, R2 Alt identically!)
const GATE_BUILD_KEYS = ['Gate Build', 'Alt Gate Build', 'R2 Alt Gate Build'];
const LATE_GATE_BUILD_KEYS = ['Late Gate Build', 'Alt Late Gate Build', 'R2 Alt Late Gate Build'];
const GATE_RECORD_KEYS = ['Gate Record', 'Alt Gate Record', 'R2 Alt Gate Record'];

const mapInsertOps = [];
for (const key of GATE_BUILD_KEYS) {
  mapInsertOps.push({
    id: 'REV11-11.2-MAP-' + key.replace(/\s+/g, '_') + '-SCK',
    target: 'map_insert',
    key,
    after_entry: 3563,
    entries: [3559, 3858], // WHL507, SCK624
  });
  mapInsertOps.push({
    id: 'REV11-11.2-MAP-' + key.replace(/\s+/g, '_') + '-GBEMIT',
    target: 'map_insert',
    key,
    after_entry: 1846,
    entries: [IDX_GB_EMIT], // gbEmit2024
  });
}
for (const key of LATE_GATE_BUILD_KEYS) {
  mapInsertOps.push({
    id: 'REV11-11.2-MAP-' + key.replace(/\s+/g, '_') + '-LAY-HELPERS',
    target: 'map_insert',
    key,
    after_entry: [1901, 1918],
    entries: [3497, HELPER_RANGE], // LAY + shared Rev 11 helpers (gateCure2024 uses eLayGateCure2024)
  });
}
for (const key of GATE_RECORD_KEYS) {
  mapInsertOps.push({
    id: 'REV11-11.2-MAP-' + key.replace(/\s+/g, '_') + '-LAY-HELPERS',
    target: 'map_insert',
    key,
    after_entry: [1901, 1918],
    entries: [3497, HELPER_RANGE], // LAY + shared Rev 11 helpers
  });
}

// Fix 11.5: [TRUNCATED: re-call guard across all 7 *B Build + 2 *G Build nodes
const TRUNC_B_FIND = "if(!B||!B.body)return pass('no call to continue',c);";
const TRUNC_B_REPLACE = "if(/\\[TRUNCATED:/i.test(String(X.raw||'')))return pass('first round truncated at token limit; skipping re-call',c);\n" + TRUNC_B_FIND;
const bBuildNodes = ['C1B Build', 'D2B Build', 'C2B Build', 'D3B Build', 'C3B Build', 'D4B Build', 'C4B Build'].map(node => ({
  id: 'REV11-11.5-' + node.replace(/\s+/g, '_'),
  target: 'stub_upgrade',
  workflow: 'main',
  node,
  find: TRUNC_B_FIND,
  replace: TRUNC_B_REPLACE,
  count: 1,
}));
const gBuildNodes = [
  {
    id: 'REV11-11.5-C3G_Build',
    target: 'node',
    workflow: 'main',
    node: 'C3G Build',
    find: "if(!pc||pc.error||!pc.applies||pc.pass)return pass(!pc?'no check':pc.error?'check error: '+pc.error:!pc.applies?'no press harvested':'every press is answered');",
    replace: "if(!pc||pc.error||!pc.applies||pc.pass)return pass(!pc?'no check':pc.error?'check error: '+pc.error:!pc.applies?'no press harvested':'every press is answered');\nif(/\\[TRUNCATED:/i.test(String(X.raw||'')))return pass('first round truncated at token limit; skipping re-call');",
    count: 1,
  },
  {
    id: 'REV11-11.5-C4G_Build',
    target: 'node',
    workflow: 'main',
    node: 'C4G Build',
    find: "if(!gc||gc.error||!gc.applies||gc.pass)return pass(!gc?'no check':gc.error?'check error: '+gc.error:!gc.applies?'no grant harvested':'the section passed');",
    replace: "if(!gc||gc.error||!gc.applies||gc.pass)return pass(!gc?'no check':gc.error?'check error: '+gc.error:!gc.applies?'no grant harvested':'the section passed');\nif(/\\[TRUNCATED:/i.test(String(X.raw||'')))return pass('first round truncated at token limit; skipping re-call');",
    count: 1,
  },
];

const patchSpec = {
  package: 'REV11-43390',
  description: 'Revision 11 on top of live Rev 10 (9264394b / ff37b161): 11.1 pkgPAB Spared split & negated denial cure; 11.2 SCK624 in *Gate Build + *Gate Record + gate_skip + *Late Gate Build; 11.3 6.4e-1b Cure-retracted KEYSTONE RULING sync; 11.4 6.4e-4 full-premise verse scan; 11.5 *B/*G Build [TRUNCATED: guard; 11.6 POLICY-43390-1(a) E-LAY Option-A 1-shot Gate retry + pkgOPA exclusion.',
  expect_base_versionId: baseMainObj.versionId,
  expect_lib_sha16: C.libSha16(mainParts.lines),
  build_idx: true,
  ops: [
    // Append shared Rev 11 helpers cleanly at end of LIB (no existing indices shifted)
    {
      id: 'REV11-HELPERS-APPEND',
      target: 'lib_append',
      expect_index: APPEND_START,
      lines: helperLines,
    },
    ...mapInsertOps,

    // (11.1) BUG-43390-1: pkgPAB LIB[2613] split before Spared:/spared clauses & skip spared clauses; LIB[2621] accept negated unanswered denials
    {
      id: 'REV11-11.1-LIB2613-PAB-CHARGES-SPARED',
      target: 'lib',
      lib_index: 2613,
      find: "   if(/^(?:DEFENDER\\s+|CHALLENGER\\s+)?CONCEDED LINKS\\s*:/i.test(l)){for(const c of l.split(/;\\s*|\\.\\s+(?=Premises?\\s+\\d)/)){if(!/\\b(?:UNEXHIBITED|CONCEDED)\\b/.test(c)||!UN.test(c))continue;const pm=c.match(/\\bPremise\\s+(\\d+)/i);out.push({kind:'CONCESSION',label:(pm?'premise '+pm[1]:'concession')+(/^CHALLENGER/i.test(l)?' (challenger)':' (defender)'),line:l,clause:c.trim(),refs:refs(c)});}}",
      replace: "   if(/^(?:DEFENDER\\s+|CHALLENGER\\s+)?CONCEDED LINKS\\s*:/i.test(l)){for(const c of l.split(/;\\s*|\\.\\s+(?=(?:Premises?\\s+\\d|Spared\\s*:|No\\s+(?:other\\s+)?(?:premise|link)\\b|All\\s+(?:\\d+\\s+|other\\s+)?(?:premises?|links?)\\b|VOID\\s*:))|,\\s*(?=Spared\\s*:)|\\s+(?=--\\s*Spared\\s*:)/i)){if(/^\\s*(?:--\\s*)?Spared\\s*:/i.test(c)||/^(?:Premises?\\s+\\d+(?:\\s*[-\\u2013,]\\s*\\d+)*\\s*(?:\\([^)]*\\))?\\s+(?:is|are|were)\\s+spared|All\\s+(?:\\d+\\s+|other\\s+)?(?:premises?|links?)\\s+(?:are|were\\s+)?spared|No\\s+link\\s+is\\s+(?:CONCEDED|UNEXHIBITED))\\b/i.test(c.trim()))continue;if(!/\\b(?:UNEXHIBITED|CONCEDED)\\b/.test(c)||!UN.test(c))continue;const pm=c.match(/\\bPremise\\s+(\\d+)/i);out.push({kind:'CONCESSION',label:(pm?'premise '+pm[1]:'concession')+(/^CHALLENGER/i.test(l)?' (challenger)':' (defender)'),line:l,clause:c.trim(),refs:refs(c)});}}",
      count: 1,
    },
    {
      id: 'REV11-11.1-LIB2621-PAB-CURE-UNNEG',
      target: 'lib',
      lib_index: 2621,
      find: "  if(a.ans==='CHANGE'&&to&&!(refs(to).includes(p.ref)&&UN.test(to)))return R(true,'CHANGE TO a line that no longer charges '+p.ref+' as unanswered (pkgPAB)');",
      replace: "  if(a.ans==='CHANGE'&&to){const __unneg=s=>String(s||'').replace(/(?:\\b(?:is|are|was|were|remains?|stands?)\\s+)?\\b(?:not|no\\s+longer|never)\\s+(?:charged|counted|held|graded|treated|ruled|conceded|taken)(?:\\s+as)?\\s+(?:unanswered|not answered|no answer|never answered|not named|unexhibited|Commitment\\s+5)\\b/gi,' ').replace(/(?:\\b(?:is|are|was|were|remains?)\\s+)?\\b(?:not|no\\s+longer|never|neither)\\s+(?:left\\s+)?unanswered\\b/gi,' ').replace(/\\b(?:does|do|did)\\s+not\\s+(?:charge|count|hold|leave|grade|treat)\\b[^.;\\n]{0,60}?\\b(?:unanswered|not answered|no answer|never answered|not named|Commitment\\s+5)\\b/gi,' ');const __still=to.split(/;\\s*|\\.\\s+(?=(?:Premises?\\s+\\d|Spared\\s*:|No\\s+(?:other\\s+)?(?:premise|link)\\b|All\\s+(?:\\d+\\s+|other\\s+)?(?:premises?|links?)\\b|VOID\\s*:))|,\\s*(?=Spared\\s*:)|\\s+(?=--\\s*Spared\\s*:)/i).some(cl=>!/^\\s*(?:--\\s*)?Spared\\s*:/i.test(cl)&&refs(cl).includes(p.ref)&&UN.test(__unneg(cl))&&!(/\\b(?:spared|not\\s+charged)\\b/i.test(cl)&&!/\\b(?:UNEXHIBITED|CONCEDED|LINK BROKEN)\\b/.test(cl)));if(!__still)return R(true,'CHANGE TO a line that no longer charges '+p.ref+' as unanswered (pkgPAB)');}",
      count: 1,
    },

    // (11.3) BUG-43390-3: 6.4e-1b LIB[1477] allow KEYSTONE RULING sync when collision already retracted before Send-Back
    {
      id: 'REV11-11.3-LIB1477-64E1B',
      target: 'lib',
      lib_index: 1477,
      find: "      if(__allL.some(lk=>/LINK BROKEN$/.test(String(__g1.get(lk)||''))))continue;\n      if(__allL.length&&!__allL.some(lk=>/LINK BROKEN$/.test(String(__g0.get(lk)||''))&&!/LINK BROKEN$/.test(String(__g1.get(lk)||''))))continue;",
      replace: "      const __kdm=__sbj.match(/\\bkeystone\\s+(D\\d+)\\b/i);if(__kdm&&__kdm[1].toUpperCase()!==__km1[1])continue;\n      if(__allL.some(lk=>/LINK BROKEN$/.test(String(__g1.get(lk)||''))))continue;",
      count: 1,
    },

    // (11.4) BUG-43390-4: 6.4e-4 LIB[1477] scan entire Premise segment (not only before " -- ") for ANSWER CHECK verses
    {
      id: 'REV11-11.4-LIB1477-64E4',
      target: 'lib',
      lib_index: 1477,
      find: "const __vs=__vAll(__bd.split(/\\s+--\\s+/)[0]);if(!__vs.length)continue;",
      replace: "const __vs=[...new Set(__vAll(__bd))];if(!__vs.length)continue;",
      count: 1,
    },
    {
      id: 'REV11-11.4-LIB1477-64E4-NOBADPAREN',
      target: 'lib',
      lib_index: 1477,
      find: "map.set(__sb.l,{sid:__mvList,to:__sb.l.replace(/UNEXHIBITED\\s*\\([^)]*\\)/i,'SPARED (Commitment 5; '+__vs.join(', ')+' ANSWER CHECK moved to MEETS after '+__mvList+')'),over:[],derived:true});",
      replace: "map.set(__sb.l,{sid:__mvList,to:__sb.l.replace(/UNEXHIBITED(?:\\s*\\([^)]*\\))?/i,'SPARED (Commitment 5; '+__vs.join(', ')+' ANSWER CHECK moved to MEETS after '+__mvList+')'),over:[],derived:true});",
      count: 1,
    },

    // (11.5) BUG-43390-5: [TRUNCATED: re-call guard across *B Build & C3G/C4G Build nodes
    ...bBuildNodes,
    ...gBuildNodes,

    // (11.6) POLICY-43390-1(a): Send Back Record attaches lay_gate on Option-A E-LAY instead of silent waiver
    {
      id: 'REV11-11.6-LIB2785-SHOWN-REF',
      target: 'lib',
      lib_index: 2785,
      find: "  shown.push({seat:b.seat,sid:it.sid,rule:it.rule,item:it.item,line:it.line,reason:it.reason,ans,to:a?a.to:'',why:a?a.why:(err?'no reply: '+err:'no SENDBACK line for this item'),...(it.acx?{acx:it.acx}:{})});",
      replace: "  const __sh={seat:b.seat,sid:it.sid,rule:it.rule,item:it.item,line:it.line,reason:it.reason,ans,to:a?a.to:'',why:a?a.why:(err?'no reply: '+err:'no SENDBACK line for this item'),...(it.acx?{acx:it.acx}:{})};shown.push(__sh);",
      count: 1,
    },
    {
      id: 'REV11-11.6-LIB2796-ELAY-GATE-RETRY',
      target: 'lib',
      lib_index: 2796,
      find: "   if(!it.lay.trial&&__y.status==='UNCURED'&&!silent&&!err){if(__r.cure_status!=='UNCURED'&&!__oaSkip(it,a,__r,b.seat))(LAYF[b.seat]=LAYF[b.seat]||[]).push(it.sid+' ('+it.rule+' '+String(it.item||'').slice(0,60)+': '+String(__y.why).slice(0,160)+')');__r.cure_status='UNCURED';}",
      replace: "   if(!it.lay.trial&&__y.status==='UNCURED'&&!silent&&!err){if(__r.cure_status!=='UNCURED'){if(__oaSkip(it,a,__r,b.seat)){__sh.lay_gate={line:(a&&a.to)||it.line,lay:it.lay,why:String(__y.why||'missing layer(s)')};__r.cure_reason+=' | GATE RETRY (POLICY-43390-1a): Option A waives grade/count disagreement only; layer defect sent once to Gate';}else{(LAYF[b.seat]=LAYF[b.seat]||[]).push(it.sid+' ('+it.rule+' '+String(it.item||'').slice(0,60)+': '+String(__y.why).slice(0,160)+')');}}__r.cure_status='UNCURED';}",
      count: 1,
    },
    // (11.6) gateCure2024 evaluates E-LAY items via eLayGateCure2024 BEFORE KEEP-other-change fallback, & excludes E-LAY from pkgOPA
    {
      id: 'REV11-11.6-LIB1831-GATE-CURE-ELAY',
      target: 'lib',
      lib_index: 1831,
      find: "  else if(x.kind==='RULE K-G4'&&gateForced2024(x,a,ctx)){const g=gateForced2024(x,a,ctx);cured=g.cured;why=g.why;}",
      replace: "  else if(x.kind==='RULE K-G4'&&gateForced2024(x,a,ctx)){const g=gateForced2024(x,a,ctx);cured=g.cured;why=g.why;}\n  else if(x.src==='E-LAY'){const __sw=a.ans==='CHANGE'&&!applied.has(x.gid)&&supBy.has(x.gid)&&applied.has(supBy.get(x.gid));const __st=!applied.has(x.gid)&&a.ans==='CHANGE'&&!((R2.R1&&R2.R1.items)||[]).some(z=>z&&z.sid===x.gid&&/drops the collision/.test(String(z.why||'')))&&gateStands2024(a.to,R2.T1);const __aEff=__sw?{ans:'CHANGE',to:__gsuTo(supBy.get(x.gid)),why:a.why}:a;const __ge=eLayGateCure2024(x,a,__aEff,applied.has(x.gid)||__st||__sw,R2,ctx);cured=__ge.cured;why=__ge.why;}",
      count: 1,
    },
    {
      id: 'REV11-11.6-LIB3462-OPA-SKIP-ELAY',
      target: 'lib',
      lib_index: 3462,
      find: "if(r.cured||!r.live||r.ans!=='CHANGE'||!applied.has(r.gid)||r.src==='K re-read')continue;",
      replace: "if(r.cured||!r.live||r.ans!=='CHANGE'||!applied.has(r.gid)||r.src==='K re-read'||r.src==='E-LAY')continue;",
      count: 1,
    },

    // (11.2 + 11.6) *Gate Build: evaluate every seat (even 0 SB items / all-KEEP) for SCK624 via gbEmit2024; j.body fallback when no SB call occurred; render E-SCK cleanly
    {
      id: 'REV11-11.2-LIB2385-NO-EARLY-SB-SKIP',
      target: 'lib',
      lib_index: 2385,
      find: "if(!Array.isArray(PASS.sb_items)||!PASS.sb_items.length)return skip('no send-back answer was recorded');",
      replace: "const __sbIts=Array.isArray(PASS.sb_items)?PASS.sb_items:[];",
      count: 1,
    },
    {
      id: 'REV11-11.2-LIB2388-NO-SEAT-SB-SKIP',
      target: 'lib',
      lib_index: 2388,
      find: "BODIES.forEach((s,i)=>{let b;try{b=JSON.parse(s);}catch(e){return;}const p=b.payload||{};const seat=p.judge_seat;const its=PASS.sb_items.filter(x=>x.seat===seat);if(!its.length)return;",
      replace: "BODIES.forEach((s,i)=>{let b;try{b=JSON.parse(s);}catch(e){return;}const p=b.payload||{};const seat=p.judge_seat;const its=__sbIts.filter(x=>x.seat===seat);",
      count: 1,
    },
    {
      id: 'REV11-11.2-11.6-LIB2389-GBEMIT',
      target: 'lib',
      lib_index: 2389,
      find: " let G;try{G=gateItems2024(seat,p.verdict_raw,F,its,ctx);}catch(e){report.push({seat,error:String(e&&e.message||e).slice(0,300)});return;}",
      replace: " let G;try{G=gbEmit2024(gateItems2024(seat,p.verdict_raw,F,its,ctx),seat,p.verdict_raw,F,its);}catch(e){report.push({seat,error:String(e&&e.message||e).slice(0,300)});return;}",
      count: 1,
    },
    {
      id: 'REV11-11.2-LIB2394-GB-BODY-FALLBACK',
      target: 'lib',
      lib_index: 2394,
      find: " if(!sb||!sb.body||!Array.isArray(sb.body.messages)||sbTxt==null){rp.not_sent='the send-back conversation could not be read; the items are recorded only';return;}",
      replace: " const __sbOk=!!(sb&&sb.body&&Array.isArray(sb.body.messages)&&sbTxt!=null);const __fbOk=!__sbOk&&(!its.length||G.items.every(x=>x.src==='E-SCK'||x.src==='E-GATE RUD'))&&!!(j&&j.body&&Array.isArray(j.body.messages));if(!__sbOk&&!__fbOk){rp.not_sent='the send-back conversation could not be read; the items are recorded only';return;}",
      count: 1,
    },
    {
      id: 'REV11-11.2-LIB2395-GB-MSG-INTRO',
      target: 'lib',
      lib_index: 2395,
      find: " const msg='The engine applied your send-back answers to your judgment and read the corrected judgment again. It cannot accept the items below as they stand. You keep the decision, under the same rules. For each item, CHANGE one of its lines or KEEP, and give one sentence that quotes the debate\\'s own words that decide it. Bring nothing from outside the record.\\n'",
      replace: " const msg=(its.length?'The engine applied your send-back answers to your judgment and read the corrected judgment again.':'The engine read your judgment again.')+' It cannot accept the items below as they stand. You keep the decision, under the same rules. For each item, CHANGE one of its lines or KEEP, and give one sentence that quotes the debate\\'s own words that decide it. Bring nothing from outside the record.\\n'",
      count: 1,
    },
    {
      id: 'REV11-11.2-LIB2397-GB-RENDER-ESCK',
      target: 'lib',
      lib_index: 2397,
      find: "  +G.items.map(x=>'ITEM '+x.gid+' ('+x.kind+'; '+x.src+'):\\nTHE ENGINE: '+cut(x.why,900)+(x.lines&&x.lines.length?x.lines.map(l=>'\\nLINE: '+String(l||'')).join(''):'')+(x.to?'\\nYOUR SEND-BACK ANSWER: CHANGE TO: '+cut(x.to,1500):'')).join('\\n\\n')",
      replace: "  +G.items.map(x=>x.src==='E-SCK'?'ITEM '+x.gid+' (SELF-CHECK; '+x.kind+'):\\n'+x.text:'ITEM '+x.gid+' ('+x.kind+'; '+x.src+'):\\nTHE ENGINE: '+cut(x.why,900)+(x.lines&&x.lines.length?x.lines.map(l=>'\\nLINE: '+String(l||'')).join(''):'')+(x.to?'\\nYOUR SEND-BACK ANSWER: CHANGE TO: '+cut(x.to,1500):'')).join('\\n\\n')",
      count: 1,
    },
    {
      id: 'REV11-11.2-LIB2401-GB-FALLBACK-MSGS',
      target: 'lib',
      lib_index: 2401,
      find: " const body={...sb.body,messages:[...sb.body.messages,{role:'assistant',content:sbTxt},{role:'user',content:msg+__agrTail(sb.body.messages)}]};",
      replace: " const __b0=__sbOk?sb.body:j.body;const __a0=__sbOk?sbTxt:cureJText(p.verdict_raw,true);const body={...__b0,messages:[...__b0.messages,{role:'assistant',content:__a0},{role:'user',content:msg+__agrTail(__b0.messages)}]};",
      count: 1,
    },
    {
      id: 'REV11-11.2-LIB2402-GB-FALLBACK-META',
      target: 'lib',
      lib_index: 2402,
      find: " out.push({json:{gate_skip:false,seat,idx:i,api_model:sb.api_model||null,run_token:sb.run_token||null,F,items:G.items,msg,body}});});",
      replace: " out.push({json:{gate_skip:false,seat,idx:i,api_model:(sb&&sb.api_model)||(j&&j.api_model)||(j&&j.body&&j.body.model)||null,run_token:(sb&&sb.run_token)||(PB0&&PB0.run_token)||PASS.run_token||null,F,items:G.items,msg,body}});});",
      count: 1,
    },

    // (11.2) *Late Gate Build: include first-gate E-SCK changes in its, filter E-SCK from gateCure2024, avoid double-raising already-sent E-SCK keys
    {
      id: 'REV11-11.2-LIB3481-LGB-ESCK',
      target: 'lib',
      lib_index: 3481,
      find: " let C;try{C=gateCure2024(g.seat,p.verdict_raw,g.F,its,g.items,txt,ctx);}catch(e){return;}",
      replace: " const __sck1=g.items.filter(x=>x.src==='E-SCK');const __sck1Add=__sck1.length?sckAddRead2024(__sck1,txt,g.seat).add:[];let C;try{C=gateCure2024(g.seat,p.verdict_raw,g.F,its.concat(__sck1Add),g.items.filter(x=>x.src!=='E-SCK'),txt,ctx);}catch(e){return;}",
      count: 1,
    },
    {
      id: 'REV11-11.2-LIB3482-LGB-NODUP',
      target: 'lib',
      lib_index: 3482,
      find: "return w?SCK624.items(R1.text,w).filter(x=>x.send):[];",
      replace: "const __sentK=new Set(__sck1.map(x=>x.key));return w?SCK624.items(R1.text,w).filter(x=>x.send&&!__sentK.has(x.key)):[];",
      count: 1,
    },

    // (11.2) *Gate Record:
    //  a) On first.gate_skip (LIB[1921]), run sckRecBody2024 on bodies so skipped runs/seats still run SCK624 record-only + faults!
    {
      id: 'REV11-11.2-LIB1921-GATESKIP-SCK',
      target: 'lib',
      lib_index: 1921,
      find: "if(first.gate_skip){const __g0=gcp2024(PASS.bodies,PASS.sb_items,PB0);let __g=__g0;try{__g=lyr2024(__g0||PASS.bodies,PASS.sb_items,PB0)||__g0;}catch(e){__g=__g0;}",
      replace: "if(first.gate_skip){const __safe0=s=>String(s==null?'':s).replace(/\\\\+/g,'').replace(/\\s+/g,' ').trim();const __g0=gcp2024(PASS.bodies,PASS.sb_items,PB0);let __g=__g0;try{__g=sckRecBody2024(__g0||PASS.bodies,PASS.sb_items,PB0,null,__safe0)||__g0;}catch(e){__g=__g0;}try{__g=lyr2024(__g||PASS.bodies,PASS.sb_items,PB0)||__g;}catch(e){__g=__g||__g0;}",
      count: 1,
    },
    //  b) On !first.gate_skip in *Gate Record: evaluate First-Gate E-SCK via sckAddRead2024 + sckEval2024 + sckRowsAudit2024 (unified with Late Gate!)
    {
      id: 'REV11-11.2-LIB1926-GR-FIRST-ESCK',
      target: 'lib',
      lib_index: 1926,
      find: " let C=null,cerr=null;if(!err){try{C=gateCure2024(g.seat,p.verdict_raw,g.F,its,g.items,txt,ctx);}catch(e){cerr=String(e&&e.message||e).slice(0,300);}}",
      replace: " const __reg=g.items.filter(x=>x.src!=='E-SCK'),__sck1Items=g.items.filter(x=>x.src==='E-SCK');const __sck1Add=__sck1Items.length&&!err?sckAddRead2024(__sck1Items,txt,g.seat).add:[];\n let C=null,cerr=null;if(!err){try{C=gateCure2024(g.seat,p.verdict_raw,g.F,its.concat(__sck1Add),__reg,txt,ctx);}catch(e){cerr=String(e&&e.message||e).slice(0,300);}}",
      count: 1,
    },
    {
      id: 'REV11-11.2-LIB1927-GR-REG-FALLBACK',
      target: 'lib',
      lib_index: 1927,
      find: " const res=C?C.res:g.items.map(x=>({gid:x.gid,kind:x.kind,src:x.src,live:x.live,ans:err?'NO REPLY':'NOT READ',to:'',reason:'',line:null,cured:false,why:err?'the gate call failed: '+err:'the gate answers could not be read: '+cerr}));",
      replace: " const res=C?C.res:__reg.map(x=>({gid:x.gid,kind:x.kind,src:x.src,live:x.live,ans:err?'NO REPLY':'NOT READ',to:'',reason:'',line:null,cured:false,why:err?'the gate call failed: '+err:'the gate answers could not be read: '+cerr}));\n const __F1={...g.F,verdict_tag:(g.F&&g.F.verdict_tag)||p.verdict_tag};const __sck1=__sck1Items.length?sckEval2024(g.seat,p.verdict_raw,__F1,its.concat(C?C.add:[]),__sck1Items,txt,ctx,err):null;",
      count: 1,
    },
    {
      id: 'REV11-11.2-LIB3467-LGS-KEEP-SCK1',
      target: 'lib',
      lib_index: 3467,
      find: "C2=gateCure2024(g.seat,p.verdict_raw,g.F,its.concat(C.add),L.items.filter(x=>x.src!=='E-SCK')/* ASK 624.5: E-SCK items are cured by the re-check below */,lt,ctx);",
      replace: "C2=gateCure2024(g.seat,p.verdict_raw,g.F,its.concat(__sck1Add,C.add),L.items.filter(x=>x.src!=='E-SCK')/* ASK 624.5: E-SCK items are cured by the re-check below */,lt,ctx);",
      count: 1,
    },
    {
      id: 'REV11-11.2-LIB3471-USE-SCKEVAL',
      target: 'lib',
      lib_index: 3471,
      find: "  {const __S=L.items.filter(x=>x.src==='E-SCK');LG.sck=[];LG.sckAdd=[];if(__S.length){const A=le?{}:gateRead2024(lt||'');for(const x of __S){const a=A[x.gid];if(a&&a.ans==='CHANGE'&&a.to){const lb=sbLabel0(a.to);const old=x.lines.find(l=>lb&&sbLabel0(l)===lb)||x.lines[x.lines.length-1];LG.sckAdd.push({seat:g.seat,sid:x.gid,rule:'E-GATE',item:x.kind,line:old,ans:'CHANGE',to:a.to,why:a.why});}}\n   let R=null,rw='';try{R=sbApply2024(g.seat,p.verdict_raw,g.F,its.concat(C.add,(C2&&C2.add)||[],LG.sckAdd),ctx.R);rw=String((R&&R.fields&&R.fields.verdict_tag)||(R&&R.tag)||p.verdict_tag||'').toUpperCase().replace(/[^A-Z].*$/,'');}catch(e){R=null;LG.sckErr=String(e&&e.message||e).slice(0,300);}\n   for(const x of __S){const a=A[x.gid];const ans=le?'NO REPLY':a?a.ans:'NOT READ';const still=!R||!rw?true:SCK624.open(R.text,rw,x.key);const cured=ans==='CHANGE'&&!still;LG.sck.push({gid:x.gid,kind:x.kind,key:x.key,lines:x.lines,ans,to:a&&a.to||'',reason:a&&a.why||'',cured,why:cured?'the change was applied and the re-check no longer finds the disagreement':ans==='KEEP'?'KEEP: the disagreement stays (a KEEP does not cure this item)':ans==='CHANGE'?(R?'the change was applied and the re-check still finds the disagreement':'the change could not be applied for the re-check: '+(LG.sckErr||'no verdict word after the re-check')):'no answer to this item'});}\n   const u2=LG.sck.filter(z=>!z.cured).length;if(u2>0){p.drv_uncured=(p.drv_uncured||0)+u2;any=true;}}} /* ASK 624.5 (operator 19:08 CST 11-24: a KEEP is uncured) */}}",
      replace: "  {const __S=L.items.filter(x=>x.src==='E-SCK');const __ev=sckEval2024(g.seat,p.verdict_raw,{...g.F,verdict_tag:(g.F&&g.F.verdict_tag)||p.verdict_tag},its.concat(__sck1Add,C.add,(C2&&C2.add)||[]),__S,lt,ctx,le);LG.sck=__ev.sck;LG.sckAdd=__ev.sckAdd;if(__ev.err)LG.sckErr=__ev.err;if(__ev.uncured>0){p.drv_uncured=(p.drv_uncured||0)+__ev.uncured;any=true;}} /* ASK 624.5 (operator 19:08 CST 11-24: a KEEP is uncured) */}}",
      count: 1,
    },
    {
      id: 'REV11-11.2-LIB3472-COUNT-SCK1',
      target: 'lib',
      lib_index: 3472,
      find: " const u=C?Math.max(0,C.uncured-(LG?LG.off:0)):0;if(u>0){p.drv_uncured=(p.drv_uncured||0)+u;any=true;}",
      replace: " const __u1=__sck1?__sck1.uncured:0;const u=C?Math.max(0,C.uncured-(LG?LG.off:0)):0;if(u+__u1>0){p.drv_uncured=(p.drv_uncured||0)+u+__u1;any=true;}",
      count: 1,
    },
    {
      id: 'REV11-11.2-LIB3474-AUDIT-SCK1-SHARED',
      target: 'lib',
      lib_index: 3474,
      find: " {let __r=[],__e=null;try{const R1=C&&C.R2&&C.R2.R1;if(R1&&typeof R1.text==='string'){const w=String((R1.fields&&R1.fields.verdict_tag)||R1.tag||p.verdict_tag||'').toUpperCase().replace(/[^A-Z].*$/,'');if(w)__r=SCK624.items(R1.text,w).filter(x=>!x.send);}}catch(e){__e=String(e&&e.message||e).slice(0,300);}if(__e)p.verdict_raw+='\\n[AUDIT v60: SELF-CHECK FAULT (ASK 624.5) -- SEAT: '+g.seat+'; the self-check threw and was not run: '+safe(__e)+'. REVIEW THIS ROW.]';for(const x of __r)p.verdict_raw+='\\n[AUDIT v60: SELF-CHECK RECORD ONLY (ASK 624.5) -- SEAT: '+g.seat+'; '+x.kind+': '+safe(x.text).slice(0,900)+(x.kind==='SELF-CHECK FAULT'?' The WHICH HOLDS check was not run.]':' NOT SENT: no apply path for this line.]');} /* ASK 624.5: faults and record-only items are written on every path */if(LG&&LG.sck&&LG.sck.length)p.verdict_raw+='\\n'+LG.sck.map(r=>'[AUDIT v60: SELF-CHECK (ASK 624.5) -- SEAT: '+g.seat+'; '+r.gid+' '+r.kind+'; ANSWER: '+r.ans+'; '+(r.cured?'CURED':'UNCURED, counted in drv_uncured')+': '+safe(r.why)+'. REVIEW THIS ROW.]').join('\\n'); /* ASK 624.5 */",
      replace: " {const R1=(C&&C.R2&&C.R2.R1)||(()=>{try{return sbApply2024(g.seat,p.verdict_raw,g.F,its.concat(__sck1Add),ctx.R);}catch(e){return null;}})();const __ra=sckRecAppend2024(p.verdict_raw,g.seat,R1,p.verdict_tag,safe);if(__ra)p.verdict_raw+=__ra;} const __sr1=__sck1?sckRowsAudit2024(__sck1.sck,__sck1Items,g.seat,__LRL,g.run_token,g.api_model,g.msg,txt,err||cerr,T,!res.length,safe):null;if(__sr1&&__sr1.audits.length)p.verdict_raw+='\\n'+__sr1.audits.join('\\n');const __srL=(LG&&LG.sck&&LG.sck.length)?sckRowsAudit2024(LG.sck,LG.L.items,g.seat,__LRL,g.run_token,g.api_model,null,null,LG.le,T,false,safe):null;if(__srL&&__srL.audits.length)p.verdict_raw+='\\n'+__srL.audits.join('\\n');",
      count: 1,
    },
    {
      id: 'REV11-11.2-LIB3475-ADD-SCK1',
      target: 'lib',
      lib_index: 3475,
      find: " bodies[g.idx]=JSON.stringify(b);if(C)C.add.forEach(x=>add.push(x));if(LG&&LG.C2)LG.C2.add.forEach(x=>add.push(x));if(LG&&LG.sckAdd)LG.sckAdd.forEach(x=>add.push(x)); /* ASK 624.5 */",
      replace: " bodies[g.idx]=JSON.stringify(b);if(C)C.add.forEach(x=>add.push(x));if(__sck1&&__sck1.sckAdd)__sck1.sckAdd.forEach(x=>add.push(x));if(LG&&LG.C2)LG.C2.add.forEach(x=>add.push(x));if(LG&&LG.sckAdd)LG.sckAdd.forEach(x=>add.push(x)); /* ASK 624.5 */",
      count: 1,
    },
    {
      id: 'REV11-11.2-LIB3476-SEATS-SCK1',
      target: 'lib',
      lib_index: 3476,
      find: " seats.push({seat:g.seat,items:res.length,cured:res.filter(r=>r.cured).length,uncured_counted:u,fresh:C?C.fresh.length:0,error:err||cerr||null,...(LG?{late:{items:LG.L.items.length,cured_changes:LG.off,error:LG.le||null}}:{})});",
      replace: " seats.push({seat:g.seat,items:res.length+(__sck1?__sck1.sck.length:0),cured:res.filter(r=>r.cured).length+(__sck1?__sck1.sck.filter(r=>r.cured).length:0),uncured_counted:u+__u1,fresh:C?C.fresh.length:0,error:err||cerr||null,...(LG?{late:{items:LG.L.items.length,cured_changes:LG.off,error:LG.le||null}}:{})});",
      count: 1,
    },
    {
      id: 'REV11-11.2-LIB3478-ROWS-SCK1-SHARED',
      target: 'lib',
      lib_index: 3478,
      find: " if(LG&&LG.sck)LG.sck.forEach(r=>rows.push({run_token:g.run_token,seat:g.seat,seat_role:__LRL,judge_model:g.api_model,kind:'send_back',rule:'E-SCK',item:'SELF-CHECK '+r.gid+' '+r.kind,flagged_line:String(((LG.L.items.find(x=>x.gid===r.gid)||{}).lines||[]).join('\\n'))||null,prompt_sent:null,full_reply:null,reply_error:LG.le,response_line:null,cure_status:r.cured?'CURED':'UNCURED',cure_reason:'SELF-CHECK '+r.ans+(r.to?' TO: '+String(r.to).slice(0,600):'')+(r.reason?' -- '+String(r.reason).slice(0,400):'')+' | '+r.why+(r.cured?'':' (counted in drv_uncured)')+' (ASK 624.5)',at:T}));});",
      replace: " if(__sr1&&__sr1.rows.length)rows.push(...__sr1.rows);if(__srL&&__srL.rows.length)rows.push(...__srL.rows);});",
      count: 1,
    },
    {
      id: 'REV11-11.2-LIB1932-NON-GB-SCK-REC',
      target: 'lib',
      lib_index: 1932,
      find: "{const __g=gcp2024(bodies,(PASS.sb_items||[]).concat(add),PB0);if(__g)__g.forEach((x,i)=>bodies[i]=x);}",
      replace: "{const __g=gcp2024(bodies,(PASS.sb_items||[]).concat(add),PB0);if(__g)__g.forEach((x,i)=>bodies[i]=x);}{const __sr=sckRecBody2024(bodies,(PASS.sb_items||[]).concat(add),PB0,new Set(GB.map(x=>x.seat)),safe);if(__sr)__sr.forEach((x,i)=>bodies[i]=x);}",
      count: 1,
    },
  ],
};

fs.writeFileSync(PATCH_PATH, toAsciiJson(patchSpec), 'utf8');

const repackOut = execFileSync(
  'node',
  [path.join(ROOT, 'tools', 'repack_lib.js'), '--base', BASE_MAIN, '--patch', PATCH_PATH, '--out', OUT_MAIN, '--child', BASE_CHILD, '--child-out', OUT_CHILD],
  { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }
);
const repJson = JSON.parse(repackOut);
if (!repJson.ok) throw new Error('repack_lib reported ok=false:\n' + repackOut);

const candMainObj = JSON.parse(fs.readFileSync(OUT_MAIN, 'utf8'));
fs.writeFileSync(OUT_MAIN, toAsciiJson(candMainObj), 'utf8');
if (!repJson.child_changed) {
  fs.writeFileSync(OUT_CHILD, baseChildRaw, 'utf8');
} else {
  fs.writeFileSync(OUT_CHILD, toAsciiJson(JSON.parse(fs.readFileSync(OUT_CHILD, 'utf8'))), 'utf8');
}
const revertedNodes = repJson.nodes_changed.map(spec => {
  const name = spec.split(':')[1];
  const bn = baseMainObj.nodes.find(n => n.name === name);
  const cn = candMainObj.nodes.find(n => n.name === name);
  const bCode = bn.parameters.jsCode;
  const cCode = cn.parameters.jsCode;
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
const fullRep = JSON.parse(fs.readFileSync(OUT_MAIN.replace(/\.json$/, '.report.json'), 'utf8'));

const revertSpec = {
  package: 'REV11-43390',
  note: 'REV11-43390 revert: restore base_jsCode on Main Shared Library and 9 *B/*G Build nodes (0 IF-node/connection changes); Child MqQHRl7mQQ0z8QdT (ff37b161) has zero modified nodes and inherits dynamically from Main.',
  main: {
    workflow: baseMainObj.id,
    name: baseMainObj.name,
    versionId: baseMainObj.versionId,
    base_file: BASE_MAIN,
    base_file_sha256: sha256(fs.readFileSync(BASE_MAIN)),
    cand_file: OUT_MAIN,
    cand_file_sha256: sha256(outMainBytes),
    http_batching_nodes: [],
    nodes: revertedNodes,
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
  package: 'REV11-43390',
  base_lib_sha16: repJson.base_lib_sha16,
  new_lib_sha16: repJson.new_lib_sha16,
  base_map_sha16_engine: repJson.base_map_sha16_engine,
  new_map_sha16_engine: repJson.new_map_sha16_engine,
  lib_lines_changed: repJson.lib_lines_changed,
  lib_lines_appended: fullRep.lib_lines_appended,
  map_inserted: fullRep.map_inserted,
  map_n_changed: repJson.map_n_changed,
  nodes_changed: revertedNodes.map(n => n.node),
  child_changed: repJson.child_changed,
  verify_rest_of_json_identical: repJson.verify_rest_of_json_identical,
  verify_no_new_computed_dollar: repJson.verify_no_new_computed_dollar,
  files: [
    ['candidate/patch_rev11.json', fs.readFileSync(PATCH_PATH)],
    ['candidate/wf_main_rev11_candidate.json', outMainBytes],
    ['candidate/wf_child_rev11_candidate.json', outChildBytes],
    ['candidate/revert_rev11.json', fs.readFileSync(OUT_REVERT)],
  ].map(([f, b]) => ({ file: f, bytes: b.length, md5: md5(b), sha256: sha256(b) })),
};
console.log(JSON.stringify(summary, null, 2));
